// 將 content/ 轉成 site/data.js。用法：npm run build
import fs from 'node:fs';
import { marked } from 'marked';
import katex from 'katex';

process.chdir(new URL('..', import.meta.url).pathname);

const TAG = '<span class="tag">PDF 未收錄</span>';
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const tex = (s, displayMode) => katex.renderToString(s, { output: 'mathml', displayMode, throwOnError: true, strict: false });
const callouts = { 考點: 'exam', 混淆: 'mix', 例子: 'eg' };
const calloutNames = { 考點: '考點', 混淆: '容易混淆', 例子: '例子' };

marked.use({
  extensions: [
    { name: 'blockmath', level: 'block', start: s => s.indexOf('$$'),
      tokenizer(s) { const m = /^\$\$([\s\S]+?)\$\$/.exec(s); if (m) return { type: 'blockmath', raw: m[0], text: m[1].trim() }; },
      renderer: t => `<div class="math scroll">${tex(t.text, true)}</div>` },
    { name: 'math', level: 'inline', start: s => s.indexOf('$'),
      tokenizer(s) { const m = /^\$([^$\n]+?)\$/.exec(s); if (m) return { type: 'math', raw: m[0], text: m[1] }; },
      renderer: t => tex(t.text, false) },
  ],
  renderer: {
    table(t) {
      const row = (cells, tag) => '<tr>' + cells.map(c => `<${tag}>${this.parser.parseInline(c.tokens)}</${tag}>`).join('') + '</tr>';
      const heads = t.header.map(h => strip(this.parser.parseInline(h.tokens)).replace(/"/g, '&quot;'));
      const body = t.rows.map(r => '<tr>' + r.map((c, i) => `<td data-h="${heads[i]}">${this.parser.parseInline(c.tokens)}</td>`).join('') + '</tr>').join('');
      return `<div class="scroll"><table class="c${t.header.length}"><thead>${row(t.header, 'th')}</thead><tbody>${body}</tbody></table></div>`;
    },
    blockquote(t) {
      const html = this.parser.parse(t.tokens);
      const m = /^<p>\[!(考點|混淆|例子)\]\s*/.exec(html);
      if (!m) return `<blockquote>${html}</blockquote>`;
      const body = ('<p>' + html.slice(m[0].length)).replace(/^<p><\/p>\s*/, '');
      return `<aside class="${callouts[m[1]]}"><b class="kind">${calloutNames[m[1]]}</b>${body}</aside>`;
    },
  },
});

const strip = h => h.replace(/<math[\s\S]*?<annotation[^>]*>([\s\S]*?)<\/annotation>[\s\S]*?<\/math>/g, ' ')
  .replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const tagged = h => h.replace(/（PDF 未收錄）/g, TAG).replace(/，PDF 未收錄）/g, '）' + TAG);
const problems = [];

const objectives = fs.readdirSync('content').filter(f => /^\d\.\d\.md$/.test(f)).sort().map(f => {
  const src = fs.readFileSync('content/' + f, 'utf8').replace(/\r/g, '');
  const [, head, rest] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(src);
  const meta = Object.fromEntries(head.split('\n').map(l => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()]));
  const [body, cardSrc, quizSrc] = rest.split(/^===(?:cards|quiz)\n/m);
  const slug = 'o' + meta.id.replace('.', '-');

  const parts = body.split(/^(?=## )/m);
  const sections = parts.map((p, i) => {
    if (i === 0) return { id: slug, title: '', isNew: false, html: tagged(marked.parse(p)) };
    const nl = p.indexOf('\n');
    const raw = p.slice(3, nl).trim();
    const isNew = raw.endsWith('{new}');
    return { id: `${slug}-s${i}`, title: raw.replace(/\s*\{new\}$/, ''), isNew, html: tagged(marked.parse(p.slice(nl + 1))) };
  }).map(s => ({ ...s, text: strip(s.html) }));

  const cards = cardSrc.trim().split('\n').map(l => l.split(' :: '));
  cards.forEach(c => c.length === 2 || problems.push(`${f} card: ${c.join(' | ')}`));

  const quiz = quizSrc.trim().split(/\n\n+/).map(b => {
    const [q, ...opts] = b.split('\n');
    const options = opts.map(o => { const [t, why] = o.slice(2).split(' :: '); return { t, why, ok: o[0] === '+' }; });
    if (!q.startsWith('Q: ') || options.length !== 4 || options.filter(o => o.ok).length !== 1 || options.some(o => !o.why)) problems.push(`${f} quiz: ${q}`);
    return { q: q.slice(3), options };
  });
  return { id: meta.id, slug, title: meta.title, zh: meta.zh, notes: meta.notes, sections, cards, quiz };
});

const slugs = new Set(objectives.map(o => o.slug));
for (const o of objectives) for (const s of o.sections) {
  for (const m of s.html.matchAll(/href="#([^"]+)"/g)) if (!slugs.has(m[1])) problems.push(`${o.id} link #${m[1]}`);
  if (/\*\*|\{new\}|\[!/.test(s.text)) problems.push(`${o.id} markdown 未轉換：${s.title} … ${/.{20}(\*\*|\{new\}|\[!).{20}/.exec(s.text)?.[0]}`);
}

const terms = fs.readFileSync('content/glossary.txt', 'utf8').split('\n').filter(l => l && l[0] !== '#').map(l => {
  const [abbr, full, zh, obj, official] = l.split('|').map(x => x.trim());
  if (!slugs.has('o' + obj.replace('.', '-'))) problems.push('glossary: ' + l);
  return { abbr, full, zh, obj, official: official === 'y' };
}).sort((a, b) => a.abbr.localeCompare(b.abbr, 'en', { sensitivity: 'base' }));

// 模擬考詳解。原始檔在 private/，不進 repo，沒有時略過；見 encrypt.mjs --restore
const exam = {};
const hasExam = fs.existsSync('private/exam-a.txt');
for (const f of hasExam ? ['exam-pbq', 'exam-a', 'exam-b', 'exam-c'] : []) {
  for (const b of fs.readFileSync(`private/${f}.txt`, 'utf8').trim().split(/\n\n+/)) {
    const [h, key, ...rows] = b.split('\n'), [id, unit] = h.split(' ');
    const x = Object.fromEntries(rows.map(r => [r.slice(0, r.indexOf(' ')), r.slice(r.indexOf(' ') + 1)]));
    if (exam[id] || !/^[ABC]\d+$/.test(id) || !slugs.has('o' + unit?.replace('.', '-')) || !key.startsWith('* ') || rows.length < 3) problems.push(`${f}: ${h}`);
    exam[id] = { u: unit, key: key.slice(2), x };
  }
}
if (hasExam) for (const e of 'ABC') for (let i = 1; i <= 90; i++) if (!exam[e + i]) problems.push(`缺少詳解 ${e}${i}`);
if (hasExam) fs.writeFileSync('private/exam-data.js', '// 由 build.mjs 產生，請改 private/exam-*.txt 後重新執行 npm run build\nwindow.EXAM = ' + JSON.stringify(exam, null, 1).replace(/</g, '\\u003c') + ';\n');

if (problems.length) { console.error(problems.join('\n')); process.exit(1); }

const domains = [
  { n: 1, title: 'General Security Concepts', zh: '安全基本概念', weight: 16 },
  { n: 2, title: 'Threats, Vulnerabilities, and Attacks', zh: '威脅、弱點與攻擊', weight: 24 },
  { n: 3, title: 'Security Architecture', zh: '安全架構', weight: 19 },
  { n: 4, title: 'Security Operations', zh: '安全營運', weight: 27 },
  { n: 5, title: 'Security Program Management and Oversight', zh: '安全計畫管理與監督', weight: 14 },
];
fs.writeFileSync('site/data.js', '// 由 build.mjs 產生，請改 content/ 後重新執行 npm run build\nwindow.DATA = ' +
  JSON.stringify({ domains, objectives, terms }, null, 1).replace(/</g, '\\u003c') + ';\n');
const sum = k => objectives.reduce((a, o) => a + o[k].length, 0);
console.log(`${objectives.length} objectives, ${sum('sections') - objectives.length} sections, ${sum('cards')} cards, ${sum('quiz')} questions, ${terms.length} terms, ${Object.keys(exam).length} exam explanations`);
