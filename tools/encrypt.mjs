// 題庫加密。所有來自書本的內容（PDF、詳解、PBQ 欄位與答案）只以密文放在 repo。
//   npm run encrypt -- <PDF> <密碼檔>        產生 site/bank.enc 與 site/bank-ver.js
//   npm run encrypt -- --restore <密碼檔>    從 site/bank.enc 還原詳解到 private/
// 密碼檔要放在 repo 外面，不存在時會產生一組隨機密碼。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))), at = f => path.join(root, f);
const SOURCES = ['exam-a.txt', 'exam-b.txt', 'exam-c.txt', 'exam-pbq.txt', 'exam-pbq.js'];
const [input, keyFile] = process.argv.slice(2);
if (!input || !keyFile) throw new Error('用法：npm run encrypt -- <PDF 或 --restore> <密碼檔>');
if (!path.relative(root, path.resolve(keyFile)).startsWith('..')) throw new Error('密碼檔不能放在 repo 裡');
if (!fs.existsSync(keyFile)) {
  if (input === '--restore') throw new Error('找不到密碼檔');
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  const group = () => Array.from({ length: 5 }, () => abc[crypto.randomInt(abc.length)]).join('');
  fs.writeFileSync(keyFile, [group(), group(), group(), group()].join('-') + '\n', { mode: 0o600 });
}
// 與 exam.js 的解密一致：忽略大小寫、空白與連字號
const pass = fs.readFileSync(keyFile, 'utf8').toLowerCase().replace(/[\s-]/g, '');
if (pass.length < 16) throw new Error('密碼太短：bank.enc 是公開檔案，至少要 16 個字元');
const derive = salt => crypto.pbkdf2Sync(pass, salt, 600000, 32, 'sha256');

// 檔案格式：'SPX2' + salt(16) + iv(12) + AES-GCM(JSON 長度(4) + JSON + PDF) + tag(16)
if (input === '--restore') {
  const f = fs.readFileSync(at('site/bank.enc'));
  const d = crypto.createDecipheriv('aes-256-gcm', derive(f.subarray(4, 20)), f.subarray(20, 32));
  d.setAuthTag(f.subarray(-16));
  const plain = Buffer.concat([d.update(f.subarray(32, -16)), d.final()]);
  const { src } = JSON.parse(plain.subarray(4, 4 + plain.readUInt32BE(0)));
  fs.mkdirSync(at('private'), { recursive: true });
  for (const [file, text] of Object.entries(src)) {
    const name = path.basename(file);
    if (SOURCES.includes(name)) fs.writeFileSync(at('private/' + name), text, { flag: 'wx' });
  }
  console.log('已還原詳解原始檔');
} else {
  const exam = JSON.parse(fs.readFileSync(at('private/exam-data.js'), 'utf8').split('window.EXAM = ')[1].trim().replace(/;$/, ''));
  const { PBQ } = await import('../private/exam-pbq.js');
  const src = Object.fromEntries(SOURCES.map(f => [f, fs.readFileSync(at('private/' + f), 'utf8')]));
  const json = Buffer.from(JSON.stringify({ exam, pbq: PBQ, src })), len = Buffer.alloc(4);
  len.writeUInt32BE(json.length);
  const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', derive(salt), iv);
  const body = Buffer.concat([c.update(Buffer.concat([len, json, fs.readFileSync(input)])), c.final(), c.getAuthTag()]);
  fs.writeFileSync(at('site/bank.enc'), Buffer.concat([Buffer.from('SPX2'), salt, iv, body]));
  fs.writeFileSync(at('site/bank-ver.js'), `// 由 encrypt.mjs 產生。版本改變時，各裝置要重新解鎖\nwindow.BANK_VER = '${salt.toString('hex')}';\n`);
  console.log('已寫出 site/bank.enc 與 site/bank-ver.js');
}
