{
const { domains, objectives, terms } = window.DATA;
const $ = s => document.querySelector(s);
const main = $('#main'), side = $('#side'), shell = $('.shell'), q = $('#q');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const bySlug = Object.fromEntries(objectives.map(o => [o.slug, o]));
const byId = Object.fromEntries(objectives.map(o => [o.id, o]));
const inDomain = n => objectives.filter(o => o.id[0] === String(n));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const newTag = '<span class="tag">PDF 未收錄</span>';

side.innerHTML = domains.map(d => `<details data-d="${d.n}"><summary>${d.n}.0 ${d.zh}</summary>${
  inDomain(d.n).map(o => `<a href="#${o.slug}" data-o="${o.slug}"><b>${o.id}</b><span>${o.zh}</span></a>`).join('')}</details>`).join('');

function home() {
  const total = objectives.reduce((n, o) => n + o.quiz.length, 0), cards = objectives.reduce((n, o) => n + o.cards.length, 0);
  main.innerHTML = `<div class="home">
    <h1>Security+ SY0-801 <span class="nb">中文教學</span></h1>
    <p class="lead">依官方考綱的 5 個 Domain、${objectives.length} 個 objective 查找。說明用中文，專有名詞保留英文。欄位越寬，考試比重越高。</p>
    <div class="map">${domains.map(d => `<section data-d="${d.n}" style="--w:${d.weight}">
      <span class="w">${d.weight}%</span><h2>${d.n}.0 ${d.zh}</h2><p class="en">${d.title}</p>
      <ol>${inDomain(d.n).map(o => `<li><a href="#${o.slug}"><b>${o.id}</b>${o.zh}</a></li>`).join('')}</ol></section>`).join('')}</div>
    <div class="facts">
      <div><h3>考試資訊</h3><p>最多 90 題、90 分鐘，含選擇題與 performance-based questions。通過分數為 750（範圍 100–900），以英文應試。</p></div>
      <div><h3>建議讀法</h3><p>先讀教學，再翻 flashcards，最後做小測驗。答錯時，每個選項的理由都要看懂，因為考試常把這些選項互換。</p></div>
      <div><h3>練習量</h3><p>共 ${total} 題英文小測驗附中文詳解、${cards} 張 <a href="#cards">flashcards</a>，以及 ${terms.length} 筆<a href="#terms">縮寫</a>。</p></div>
      <div><h3>模擬考</h3><p>輸入題庫密碼，就能在<a href="#exam">模擬考</a>計時作答 3 份 90 題的考卷，交卷後看中文詳解與 domain 分析。</p></div>
      <div><h3>「PDF 未收錄」標籤</h3><p>表示在 Professor Messer SY0-701 Course Notes 找不到該主題或名詞，只能從這裡讀。</p></div>
    </div></div>`;
}

function objective(o, view, anchor) {
  const d = domains[o.id[0] - 1], i = objectives.indexOf(o), prev = objectives[i - 1], next = objectives[i + 1];
  const tab = (v, hash, label) => `<a href="#${hash}"${view === v ? ' aria-current="page"' : ''}>${label}</a>`;
  main.innerHTML = `<article data-d="${d.n}">
    <div class="hd"><h1>${o.id} ${o.zh}</h1><p lang="en">${esc(o.title)}</p>
      <p class="meta">屬於 ${d.n}.0 ${d.zh}，占考試 ${d.weight}%。SY0-701 Course Notes 對應頁碼：${esc(o.notes)}</p></div>
    <nav class="tabs" aria-label="學習方式">${tab('read', o.slug, '教學')}${tab('cards', o.slug + '-cards', `Flashcards（${o.cards.length}）`)}${tab('quiz', o.slug + '-quiz', `小測驗（${o.quiz.length}）`)}</nav>
    <div id="view"></div>
    <nav class="pn" aria-label="前後單元">${prev ? `<a href="#${prev.slug}"><small>上一節</small>${prev.id} ${prev.zh}</a>` : ''}${next ? `<a href="#${next.slug}"><small>下一節</small>${next.id} ${next.zh}</a>` : ''}</nav></article>`;
  const el = $('#view');
  if (view === 'cards') deck(el, o.id);
  else if (view === 'quiz') quiz(el, o);
  else {
    const [intro, ...secs] = o.sections;
    el.innerHTML = `<div class="prose">${intro.html}</div>
      <details class="toc"${innerWidth > 860 ? ' open' : ''}><summary>本節主題</summary><ul>${secs.map(s => `<li><a href="#${s.id}">${esc(s.title)}</a></li>`).join('')}</ul></details>
      <div class="prose">${secs.map(s => `<h2 id="${s.id}">${esc(s.title)}${s.isNew ? newTag : ''}</h2>${s.html}`).join('')}
      <p><a class="btn main" style="display:inline-block;text-decoration:none" href="#${o.slug}-quiz">做 ${o.id} 小測驗</a></p></div>`;
  }
  if (anchor) document.getElementById(anchor)?.scrollIntoView(); else scrollTo(0, 0);
}

function quiz(el, o) {
  let done = 0, right = 0;
  const items = shuffle(o.quiz).map(x => ({ ...x, options: shuffle(x.options) }));
  el.innerHTML = items.map((x, i) => `<section class="q" data-i="${i}"><p lang="en">${i + 1}. ${esc(x.q)}</p>${
    x.options.map((a, j) => `<button class="opt" data-j="${j}"><span lang="en">${esc(a.t)}</span></button>`).join('')}</section>`).join('') + '<div class="score" id="score" aria-live="polite"><p>選一個答案，會立即顯示每個選項的中文詳解。</p></div>';
  el.onclick = e => {
    const b = e.target.closest('.opt');
    if (e.target.id === 'again') { quiz(el, o); scrollTo(0, 0); return; }
    if (!b || b.disabled) return;
    const box = b.closest('.q'), x = items[box.dataset.i], pick = +b.dataset.j;
    [...box.querySelectorAll('.opt')].forEach((n, j) => {
      const a = x.options[j]; n.disabled = true;
      const v = a.ok ? (j === pick ? '答對' : '正確答案') : j === pick ? '答錯' : '';
      if (a.ok) n.classList.add('ok'); else if (j === pick) n.classList.add('no');
      n.innerHTML = `${v ? `<span class="v">${v}</span>` : ''}<span lang="en">${esc(a.t)}</span><span class="why">${esc(a.why)}</span>`;
    });
    done++; if (x.options[pick].ok) right++;
    $('#score').innerHTML = done < items.length ? `<p>已作答 ${done} / ${items.length}，答對 ${right} 題。</p>`
      : `<p><b>答對 ${right} / ${items.length} 題。</b>${right === items.length ? '這節可以往下走了。' : '先回教學看答錯的主題，再重做一次。'}</p><button class="btn main" id="again">重做（重新排列）</button> `;
  };
}

function deck(el, scope) {
  const pool = s => objectives.filter(o => s === 'all' || o.id === s || (s.length === 1 && o.id[0] === s)).flatMap(o => o.cards.map(([f, b]) => ({ f, b, o })));
  let list, known, total, back;
  const start = s => { scope = s; list = shuffle(pool(s)); total = list.length; known = 0; back = false; draw(); };
  const opts = `<option value="all">全部</option>` + domains.map(d => `<optgroup label="${d.n}.0 ${d.zh}"><option value="${d.n}">${d.n}.0 整個 Domain</option>${inDomain(d.n).map(o => `<option value="${o.id}">${o.id} ${o.zh}</option>`).join('')}</optgroup>`).join('');
  el.innerHTML = `<div class="deck"><div class="pick"><label for="scope">範圍<select id="scope">${opts}</select></label></div><div id="face"></div></div>`;
  $('#scope').value = scope;
  $('#scope').onchange = e => start(e.target.value);
  function draw(focus) {
    const c = list[0], face = $('#face');
    if (!c) { face.innerHTML = `<div class="score"><p><b>${total} 張都記得了。</b></p><button class="btn main" id="restart">再來一輪</button></div>`; if (focus) $('#restart').focus(); return; }
    face.innerHTML = `<button class="card${back ? ' back' : ''}" id="flip" data-d="${c.o.id[0]}">${back ? `<span><small>${esc(c.f)}</small>${esc(c.b)}</span>` : esc(c.f)}</button>
      <div class="row">${back ? '<button class="btn" id="later">再看一次</button><button class="btn main" id="know">記得了</button>' : '<button class="btn main" id="show">看答案</button>'}
      <span class="grow"></span><span>記得 ${known} / ${total}</span></div><p><a href="#${c.o.slug}">回到 ${c.o.id} ${c.o.zh}</a></p>`;
    if (focus) $(back ? '#know' : '#show').focus({ preventScroll: true });
  }
  el.onclick = e => {
    const id = e.target.closest('button')?.id;
    if (id === 'flip' || id === 'show') { back = !back; draw(true); }
    else if (id === 'know') { list.shift(); known++; back = false; draw(true); }
    else if (id === 'later') { list.push(list.shift()); back = false; draw(true); }
    else if (id === 'restart') start(scope);
  };
  start(scope);
}

function cardsPage() {
  main.innerHTML = '<div class="plain"><h1>Flashcards</h1><p>先自己說出答案再翻面。「再看一次」的卡會排到最後重新出現，關閉頁面後重新計算。</p><div id="view"></div></div>';
  deck($('#view'), 'all'); scrollTo(0, 0);
}

const termRows = (list, re) => list.map(t => `<tr data-d="${t.obj[0]}"><td>${hi(t.abbr, re)}</td><td lang="en">${hi(t.full, re)}</td><td>${hi(t.zh, re)}</td><td><a href="#o${t.obj.replace('.', '-')}">${t.obj}</a></td></tr>`).join('');
function termsPage() {
  main.innerHTML = `<div class="plain"><h1>縮寫表</h1><p>共 ${terms.length} 筆，其中 ${terms.filter(t => t.official).length} 筆列在官方考綱的縮寫表，其餘是教學中會用到的。</p>
    <p class="row"><input class="filter" id="tf" type="search" placeholder="篩選縮寫、全名或中文" aria-label="篩選縮寫表" style="max-width:360px">
    <label><input type="checkbox" id="to"> 只看官方縮寫表</label></p>
    <table class="terms"><thead><tr><th>縮寫</th><th>全名</th><th>說明</th><th>單元</th></tr></thead><tbody id="tb"></tbody></table><p class="empty" id="te" hidden>沒有符合的縮寫。</p></div>`;
  const draw = () => {
    const w = words($('#tf').value), list = terms.filter(t => (!$('#to').checked || t.official) && w.every(x => `${t.abbr} ${t.full} ${t.zh}`.toLowerCase().includes(x)));
    $('#tb').innerHTML = termRows(list, regex(w)); $('#te').hidden = list.length > 0;
  };
  $('#tf').oninput = $('#to').onchange = draw; draw(); scrollTo(0, 0);
}

/* 搜尋：空白分隔的每個詞都要出現；標題符合排在內文符合之前 */
const words = s => s.toLowerCase().trim().split(/\s+/).filter(Boolean);
const regex = w => w.length ? new RegExp('(' + w.map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).sort((a, b) => b.length - a.length).join('|') + ')', 'gi') : null;
const hi = (s, re) => re ? s.split(re).map((p, i) => i % 2 ? `<mark>${esc(p)}</mark>` : esc(p)).join('') : esc(s);
const index = objectives.flatMap(o => o.sections.map(s => ({ o, id: s.id, title: s.title || o.zh, text: (s.title ? '' : o.title + ' ') + s.text })));
function search() {
  const w = words(q.value);
  if (!w.length) { route(); return; }
  const re = regex(w), phrase = q.value.toLowerCase().trim();
  const abbr = terms.filter(t => w.every(x => `${t.abbr} ${t.full} ${t.zh}`.toLowerCase().includes(x)))
    .sort((a, b) => (b.abbr.toLowerCase() === phrase) - (a.abbr.toLowerCase() === phrase)).slice(0, 8);
  const hits = index.map(s => {
    const t = s.title.toLowerCase(), b = s.text.toLowerCase();
    if (!w.every(x => t.includes(x) || b.includes(x))) return null;
    return { s, score: (t.includes(phrase) ? 20 : 0) + w.filter(x => t.includes(x)).length * 6 + Math.min(b.split(phrase).length - 1, 5) };
  }).filter(Boolean).sort((a, b) => b.score - a.score);
  const snip = s => { const at = Math.max(0, Math.min(...w.map(x => { const n = s.toLowerCase().indexOf(x); return n < 0 ? 1e9 : n; })) - 40); return at > 1e8 ? s.slice(0, 120) : (at ? '…' : '') + s.slice(at, at + 150) + (s.length > at + 150 ? '…' : ''); };
  window.Exam.leave(); shown = '';
  shell.classList.remove('with-side');
  main.innerHTML = `<div class="plain"><h1>搜尋「${esc(q.value.trim())}」</h1>${
    abbr.length ? `<h2>縮寫</h2><table class="terms"><tbody>${termRows(abbr, re)}</tbody></table>` : ''}${
    hits.length ? `<h2>教學內容（${hits.length} 個主題）</h2>${hits.slice(0, 50).map(({ s }) => `<a class="hit" data-d="${s.o.id[0]}" href="#${s.id}"><b>${s.o.id}　${hi(s.title, re)}</b><span>${hi(snip(s.text), re)}</span></a>`).join('')}` : ''}${
    !abbr.length && !hits.length ? '<p class="empty">找不到結果。試試較短的關鍵字，或改用英文縮寫。</p>' : ''}</div>`;
  scrollTo(0, 0);
}
q.addEventListener('input', search);
$('#searchform').addEventListener('submit', e => { e.preventDefault(); search(); q.blur(); });
$('#skip').addEventListener('click', e => { e.preventDefault(); main.focus(); });
/* 從搜尋結果點回目前所在的網址時不會觸發 hashchange，所以在點擊時處理 */
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a || a.id === 'skip') return;
  const searching = q.value !== ''; q.value = '';
  if (searching && a.getAttribute('href') === (location.hash || '#home')) { e.preventDefault(); route(); }
});
document.addEventListener('keydown', e => { if (e.key === '/' && !document.body.classList.contains('examining') && !/INPUT|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); q.focus(); } });

let shown = '';
function route() {
  window.Exam.leave();
  const h = location.hash.slice(1) || 'home', m = /^(o\d-\d)(?:-(cards|quiz|s\d+))?$/.exec(h), o = m && bySlug[m[1]];
  const view = m?.[2] === 'cards' || m?.[2] === 'quiz' ? m[2] : 'read';
  shell.classList.toggle('with-side', !!o);
  document.querySelectorAll('.top nav a').forEach(a => a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + (o ? '' : /^exam/.test(h) ? 'exam' : h)));
  if (o) {
    const key = o.slug + view, anchor = m[2]?.[0] === 's' ? h : '';
    if (key === shown && anchor && document.getElementById(anchor)) { document.getElementById(anchor).scrollIntoView(); return; }
    objective(o, view, anchor); shown = key;
    side.querySelectorAll('a').forEach(a => a.dataset.o === o.slug ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    side.querySelectorAll('details').forEach(d => { if (d.dataset.d === o.id[0]) d.open = true; });
    document.title = `${o.id} ${o.zh}｜Security+ SY0-801`;
    return;
  }
  shown = '';
  document.title = 'Security+ SY0-801 中文教學';
  if (/^exam(-|$)/.test(h)) { document.title = '模擬考｜Security+ SY0-801'; window.Exam.render(main, h); return; }
  if (h === 'cards') cardsPage(); else if (h === 'terms') termsPage(); else { home(); scrollTo(0, 0); }
}
addEventListener('hashchange', route);
route();
}
