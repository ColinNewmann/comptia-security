// 從使用者自己的 Practice Exams PDF 擷取題目。只讀取檔案，不會送出任何內容。
// 題目取自「Questions」頁，答案、原書解析與 objective 取自「Detailed Answers」頁。

const Q = /^([ABC])(\d{1,2})\.$/;

// 把一頁的文字依 y 座標排成行；每行保留各段文字、字型與位置
async function readPage(doc, n) {
  const page = await doc.getPage(n), { items, styles } = await page.getTextContent();
  const rows = [];
  for (const i of items) {
    if (!i.str.trim()) continue;
    const x = i.transform[4], y = i.transform[5];
    // 直接從 ligature 還原，避免搜尋與顯示時出現 ﬁ、ﬂ
    const mono = styles[i.fontName].fontFamily === 'monospace';
    const it = { x, y, w: i.width, cw: i.width / i.str.length, h: mono ? 11 : i.height, s: i.str.replace(/[\ufb00-\ufb04]/g, c => c.normalize('NFKC')), mono };
    const row = rows.find(r => Math.abs(r.y - y) < 2.5 && (r.h > 9.5) === (it.h > 9.5));
    // C49 的紀錄在 PDF 中重疊印了兩次
    if (row?.items.some(o => o.s === it.s && Math.abs(o.x - x) < 3)) continue;
    if (row) row.items.push(it); else rows.push({ y, h: it.h, items: [it] });
  }
  for (const r of rows) {
    r.items.sort((a, b) => a.x - b.x);
    r.x = r.items[0].x; r.mono = r.items.every(i => i.mono || i.h < 9.5); // 9pt 的內文只用在系統紀錄
    let end = null; r.s = '';
    for (const i of r.items) {
      if (end !== null) r.s += r.mono ? ' '.repeat(Math.max(0, Math.round((i.x - end) / i.cw))) : i.x - end > 1 && !/\s$/.test(r.s) ? ' ' : '';
      r.s += i.s; end = i.x + i.w;
    }
  }
  return rows.sort((a, b) => b.y - a.y);
}

// 行合併成段落：間距變大、項目符號或等寬字型時換段
function blocks(lines) {
  const out = []; let last = null;
  for (const l of lines) {
    const cur = out[out.length - 1], bullet = /^•/.test(l.s), type = l.mono ? 'code' : bullet ? 'li' : 'p';
    const gap = last ? last.y - l.y : 0;
    if (type === 'code' && cur?.t === 'code') cur.lines.push(l);
    else if (type === 'code') out.push({ t: 'code', lines: [l] });
    else if (bullet) out.push({ t: 'li', s: l.s.replace(/^•\s*/, '') });
    else if (cur && cur.t !== 'code' && gap < 15.6 && !(cur.t === 'li' && l.x < last.x - 1)) cur.s += (/[a-z]-$/.test(cur.s) ? '' : ' ') + l.s;
    else out.push({ t: 'p', s: l.s });
    last = l;
  }
  return out.map(b => {
    if (b.t !== 'code') return b;
    const left = Math.min(...b.lines.map(l => l.x));
    // 紀錄之間的空行（行距明顯大於這段的正常行距）也照原樣保留
    const gaps = b.lines.slice(1).map((l, i) => b.lines[i].y - l.y), usual = Math.min(...gaps);
    return { t: 'code', s: b.lines.map((l, i) => (i && gaps[i - 1] > usual * 1.4 ? '\n' : '') + ' '.repeat(Math.round((l.x - left) / l.items[0].cw)) + l.s).join('\n') };
  });
}

// 原書解析：選項標題自成一段，縮排的續行仍屬於標題
function explanation(lines) {
  const out = []; let body = [], open = false;
  const flush = () => { if (body.length) out.push(...blocks(body)); body = []; };
  for (const l of lines) {
    if (/^(The Answers?:|[A-H]\.\s)/.test(l.s)) { flush(); out.push({ t: 'h', s: l.s, x: l.x }); open = true; }
    else if (open && l.x > out[out.length - 1].x + 5) out[out.length - 1].s += ' ' + l.s;
    else { open = false; body.push(l); }
  }
  flush();
  return out.map(({ t, s }) => ({ t, s }));
}

function splitQuestion(lines) {
  const at = lines.findIndex(l => l.s.startsWith('❍'));
  const stem = lines.slice(0, at), options = [];
  for (const l of lines.slice(at)) {
    const m = /^❍\s*([A-H])\.\s*(.*)$/.exec(l.s);
    if (m) options.push({ k: m[1], s: m[2], y: l.y });
    else { const o = options[options.length - 1]; o.s += (/[a-z]-$/.test(o.s) ? '' : ' ') + l.s; }
  }
  return { stem: blocks(stem), options: options.map(({ k, s }) => ({ k, s: s.trim() })) };
}

export async function importExams(doc, PBQ, onProgress = () => {}) {
  const qLines = {}, aLines = {}, firstPage = [];
  let part = '', cur = null;
  for (let n = 1; n <= doc.numPages; n++) {
    const rows = await readPage(doc, n); firstPage[n] = rows;
    onProgress(n, doc.numPages);
    const text = rows.map(r => r.s).join('\n');
    const head = /Practice Exam ([ABC]) - (Questions|Answers)/.exec(text);
    if (!head) continue;
    if (head[2] !== part) { part = head[2]; cur = null; }
    const into = part === 'Questions' ? qLines : aLines;
    for (const r of rows) {
      if (r.y < 45 || r.h > 12.5 || (r.h < 9.5 && r.x > 290)) continue; // 頁尾、章節標題、側欄的答案頁碼
      const first = Q.exec(r.items[0].s.trim());
      if (first && r.x < 52) {
        cur = first[1] + +first[2];
        r.items.shift(); r.s = r.s.replace(/^[ABC]\d{1,2}\.\s*/, ''); r.x = r.items[0]?.x ?? r.x;
        into[cur] ??= [];
      }
      if (cur && r.s) into[cur].push(r);
    }
  }

  const questions = [];
  for (const exam of 'ABC') for (let i = 1; i <= 90; i++) {
    const id = exam + i;
    if (i <= 5) { questions.push(pbq(id, PBQ[id], firstPage)); continue; }
    if (!qLines[id] || !aLines[id]) throw new Error(`找不到 ${id}`);
    const { stem, options } = splitQuestion(qLines[id]);
    const a = aLines[id], start = a.findIndex(l => /^The Answers?:/.test(l.s));
    const wrong = a.findIndex(l => /^The incorrect answers?:/.test(l.s)), info = a.findIndex(l => /^More information/.test(l.s));
    if (start < 0) throw new Error(`${id} 沒有答案`);
    const head = a.slice(start, wrong > 0 ? wrong : info);
    // 複選題的答案寫成「A. … , E. … , and G. …」，可能跨行；碰到不含選項字母的行就是解析內文
    const answer = [];
    let prev = '';
    for (const l of head) {
      if (prev && !/(^|[\s,])(and\s+)?[A-H]\.\s/.test(l.s) && !/,\s*(and)?\s*$/.test(prev)) break;
      for (const m of l.s.matchAll(/(?:^|[\s,])([A-H])\.(?=\s|$)/g)) if (options.some(o => o.k === m[1]) && !answer.includes(m[1])) answer.push(m[1]);
      prev = l.s;
    }
    const obj = /Objective (\d\.\d)|Section (\d\.\d)/.exec(a.map(l => l.s).join(' '));
    const topic = a.map(l => l.s).find(s => /^SY0-701/.test(s)) ?? '';
    questions.push({ id, type: 'mc', stem, options, answer, obj: obj?.[1] ?? obj?.[2], topic: topic.replace(/^SY0-701,\s*/, ''),
      book: explanation([...head, ...(wrong > 0 ? a.slice(wrong + 1, info > 0 ? info : undefined) : [])]) });
  }
  return questions;
}

function pbq(id, cfg, pages) {
  const inBox = ([x0, y0, x1, y1], n) => pages[n].flatMap(r => r.items).filter(i => i.x >= x0 && i.x < x1 && i.y >= y0 && i.y < y1)
    .sort((a, b) => Math.abs(a.y - b.y) > 2.5 ? b.y - a.y : a.x - b.x).map(i => i.s.trim()).join(' ').replace(/\s+/g, ' ').replace(/^[ABC]\d\.\s*/, '');
  return { id, type: 'pbq', page: cfg.page, crop: cfg.crop, obj: cfg.obj, topic: cfg.topic, cols: cfg.cols,
    rows: cfg.rows.map(r => ({ label: r.label ?? inBox(r.box, cfg.page), a: r.a, set: r.set, choices: r.choices, input: r.input })), choices: cfg.choices };
}
