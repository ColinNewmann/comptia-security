{
const { domains, objectives, terms } = window.DATA, Study = window.Study;
const $ = s => document.querySelector(s);
const main = $('#main'), side = $('#side'), shell = $('.shell'), q = $('#q');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const bySlug = Object.fromEntries(objectives.map(o => [o.slug, o]));
const byId = Object.fromEntries(objectives.map(o => [o.id, o]));
const inDomain = n => objectives.filter(o => o.id[0] === String(n));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const newTag = '<span class="tag">PDF 未收錄</span>';

const allQuiz = objectives.flatMap(o => o.quiz.map(x => ({ ...x, o, id: Study.id(o.id, x.q) })));
const allCards = objectives.flatMap(o => o.cards.map(([f, b]) => ({ f, b, o, id: Study.id(o.id, f) })));
const wrongs = () => allQuiz.filter(x => Study.isWrong(x.id));
const dues = () => { const now = Date.now(); return allCards.filter(c => { const d = Study.due(c.id); return d !== null && d <= now; }); };
const readCount = list => list.filter(o => Study.isRead(o.slug)).length;
const tick = o => Study.isRead(o.slug) ? '<i class="tick" title="已讀">✓<span class="sr">已讀</span></i>' : '';

/* 單元選單：桌面固定在左側，手機由底部「單元」打開。目前單元底下列出本節主題 */
function drawSide(o) {
  side.innerHTML = domains.map(d => `<details data-d="${d.n}"${o?.id[0] === String(d.n) ? ' open' : ''}><summary>${d.n}.0 ${d.zh}<small>${readCount(inDomain(d.n))}/${inDomain(d.n).length}</small></summary>${
    inDomain(d.n).map(x => `<a href="#${x.slug}"${x === o ? ' aria-current="page"' : ''}><b>${x.id}</b><span>${x.zh}${tick(x)}</span></a>${
      x === o ? `<ul>${x.sections.slice(1).map(s => `<li><a href="#${s.id}" data-s="${s.id}">${esc(s.title)}</a></li>`).join('')}</ul>` : ''}`).join('')}</details>`).join('');
}
const menu = open => { document.body.classList.toggle('menu', open); $('#unitbtn').setAttribute('aria-expanded', open); if (open) { if (!side.innerHTML || !shown) drawSide(null); side.querySelector('[aria-current], summary')?.focus(); } };
$('#unitbtn').onclick = () => menu(!document.body.classList.contains('menu'));
$('#shade').onclick = () => menu(false);

/* 捲動時標出目前主題，並記住讀到哪裡 */
let spyWait = 0;
function spy() {
  spyWait = 0;
  const heads = [...document.querySelectorAll('.prose h2[id]')]; if (!heads.length) return;
  const at = heads.filter(h => h.getBoundingClientRect().top < 160).pop();
  side.querySelectorAll('[data-s]').forEach(a => {
    const on = a.dataset.s === at?.id; if (on === a.classList.contains('on')) return;
    a.classList.toggle('on', on);
    if (on && innerWidth >= 1040) { const r = a.getBoundingClientRect(), b = side.getBoundingClientRect(); if (r.top < b.top + 40 || r.bottom > b.bottom - 40) side.scrollTop += r.top - b.top - 160; }
  });
  const h = at?.id || heads[0].id.replace(/-s\d+$/, ''); if (Study.data.last?.h !== h) Study.setLast(h);
}
addEventListener('scroll', () => { if (!spyWait) spyWait = setTimeout(spy, 150); }, { passive: true });

function home() {
  const last = Study.data.last, lo = last && bySlug[last.h.slice(0, 4)], sec = lo?.sections.find(x => x.id === last.h && x.title), n = readCount(objectives), w = wrongs().length, d = dues().length, ex = Study.openExam();
  const todo = [ex && `<a href="#exam-run-${ex.id}">繼續模擬考 ${esc(ex.name.replace('Practice ', ''))}</a>`, d && `<a href="#review-cards">${d} 張字卡到期</a>`, w && `<a href="#review-wrong">${w} 題錯題待重做</a>`].filter(Boolean);
  main.innerHTML = `<div class="home">
    <h1>Security+ SY0-801 <span class="nb">中文教學</span></h1>
    <div class="now">${lo ? `<a class="btn main" href="#${last.h}">繼續讀 ${lo.id} ${lo.zh}</a>${sec ? `<span class="soft">上次讀到「${esc(sec.title)}」</span>` : ''}` : '<a class="btn main" href="#o1-1">從 1.1 開始讀</a><span class="soft">讀完、測驗與字卡的進度會自動記住。</span>'}</div>
    ${lo || todo.length ? `<p class="todo"><span>已讀 ${n} / ${objectives.length} 單元</span>${todo.join('')}</p>` : ''}
    <div class="map">${domains.map(d => `<section data-d="${d.n}" style="--w:${d.weight}">
      <span class="w">${d.weight}%</span><h2>${d.n}.0 ${d.zh}</h2><p class="en">${d.title}</p>
      <ol>${inDomain(d.n).map(o => { const z = Study.data.quiz[o.slug]; return `<li><a href="#${o.slug}"><b>${o.id}${tick(o)}${z ? `<small>測驗 ${z.best}/${z.of}</small>` : ''}</b>${o.zh}</a></li>`; }).join('')}</ol></section>`).join('')}</div>
    <p class="soft cap">欄位越寬，考試比重越高。</p>
    <div class="facts">
      <div><h3>考試資訊</h3><p>最多 90 題、90 分鐘，含選擇題與 performance-based questions。通過分數為 750（範圍 100–900），以英文應試。</p></div>
      <div><h3>建議讀法</h3><p>讀教學，做小測驗，再到<a href="#review">複習</a>清掉錯題與到期字卡。讀完一輪後做<a href="#exam">模擬考</a>，依 domain 分析補弱點。</p></div>
      <div><h3>縮寫看不懂</h3><p>教學中有點狀底線的縮寫，點一下就會顯示全名與中文。也可以查<a href="#terms">縮寫表</a>。</p></div>
      <div><h3>換裝置繼續</h3><p>在<a href="#review-sync">同步</a>產生連結，用另一台裝置打開，進度與模擬考成績就會合併過去。</p></div>
      <div><h3>「PDF 未收錄」標籤</h3><p>表示在 Professor Messer SY0-701 Course Notes 找不到該主題或名詞，只能從這裡讀。</p></div>
    </div></div>`;
}

function objective(o, view, anchor) {
  const d = domains[o.id[0] - 1], i = objectives.indexOf(o), prev = objectives[i - 1], next = objectives[i + 1];
  const tab = (v, hash, label) => `<a href="#${hash}"${view === v ? ' aria-current="page"' : ''}>${label}</a>`;
  main.innerHTML = `<article data-d="${d.n}">
    <div class="hd"><h1>${o.id} ${o.zh}</h1><p lang="en">${esc(o.title)}</p>
      <p class="meta">屬於 ${d.n}.0 ${d.zh}，占考試 ${d.weight}%。閱讀約 ${Math.max(3, Math.round(o.sections.reduce((n, s) => n + s.text.length, 0) / 420))} 分鐘。SY0-701 Course Notes 對應頁碼：${esc(o.notes)}</p></div>
    <nav class="tabs" aria-label="學習方式">${tab('read', o.slug, '教學')}${tab('cards', o.slug + '-cards', `Flashcards（${o.cards.length}）`)}${tab('quiz', o.slug + '-quiz', `小測驗（${o.quiz.length}）`)}</nav>
    <div id="view"></div>
    <nav class="pn" aria-label="前後單元">${prev ? `<a href="#${prev.slug}"><small>上一節</small>${prev.id} ${prev.zh}</a>` : ''}${next ? `<a href="#${next.slug}"><small>下一節</small>${next.id} ${next.zh}</a>` : ''}</nav></article>`;
  const el = $('#view');
  if (view === 'cards') deck(el, o.id);
  else if (view === 'quiz') quiz(el, allQuiz.filter(x => x.o === o), { unit: o, next });
  else {
    const [intro, ...secs] = o.sections;
    el.innerHTML = `<div class="prose">${intro.html}</div>
      <details class="toc"><summary>本節主題（${secs.length}）</summary><ul>${secs.map(s => `<li><a href="#${s.id}">${esc(s.title)}</a></li>`).join('')}</ul></details>
      <div class="prose">${secs.map(s => `<h2 id="${s.id}">${esc(s.title)}${s.isNew ? newTag : ''}</h2>${s.html}`).join('')}</div>
      <div class="end"><a class="btn main" href="#${o.slug}-quiz">做 ${o.id} 小測驗</a><button class="btn" id="read"></button></div>`;
    const b = $('#read'), label = () => { b.textContent = Study.isRead(o.slug) ? '已讀 ✓（按一下取消）' : '標記為已讀'; b.setAttribute('aria-pressed', Study.isRead(o.slug)); };
    b.onclick = () => { Study.setRead(o.slug, !Study.isRead(o.slug)); label(); drawSide(o); spy(); }; label();
    markAbbr(el); hideAnswers(el);
  }
  if (anchor) document.getElementById(anchor)?.scrollIntoView(); else scrollTo(0, 0);
}

/* 教學內文的縮寫：每個主題第一次出現時可點，顯示全名與中文 */
const senses = {}; terms.forEach(t => { (senses[t.abbr] ||= []).push(t); });
const abbrRe = new RegExp('(?<![A-Za-z0-9.-])(' + Object.keys(senses).filter(a => a.length > 1 && !/^(IT|AI|ID)$/.test(a)).sort((a, b) => b.length - a.length).map(a => a.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('|') + ')(?![A-Za-z0-9])', 'g');
function markAbbr(root) {
  let seen = new Set();
  const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, { acceptNode: n => n.nodeType === 1 && /^(A|CODE|PRE|MATH|BUTTON|DETAILS|H1)$/i.test(n.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  const jobs = [];
  while (w.nextNode()) {
    const n = w.currentNode;
    if (n.nodeType === 1) { if (n.nodeName === 'H2') seen = new Set(); continue; }
    if (n.parentNode.nodeName === 'H2') continue;
    const cuts = [...n.data.matchAll(abbrRe)].filter(m => !seen.has(m[1]) && seen.add(m[1]));
    if (cuts.length) jobs.push([n, cuts]);
  }
  for (const [n, cuts] of jobs) {
    const f = document.createDocumentFragment(); let at = 0;
    for (const m of cuts) { f.append(n.data.slice(at, m.index)); const b = document.createElement('span'); b.className = 'ab1'; b.textContent = m[1]; f.append(b); at = m.index + m[1].length; }
    f.append(n.data.slice(at)); n.replaceWith(f);
  }
}
/* 「看題目線索選答案」：答案先遮住，點了才顯示 */
function hideAnswers(root) {
  const h = [...root.querySelectorAll('h2')].find(x => x.textContent.startsWith('看題目線索')), t = h && root.querySelector(`#${h.id} ~ .scroll table`); if (!t) return;
  const cells = [...t.querySelectorAll('tbody td:last-child')], all = document.createElement('button');
  cells.forEach(c => { const b = document.createElement('button'); b.className = 'peek'; b.textContent = '看答案'; const v = document.createElement('span'); v.append(...c.childNodes); v.hidden = true; c.append(b, v); b.onclick = () => { b.remove(); v.hidden = false; }; });
  all.className = 'btn'; all.textContent = '全部顯示'; all.onclick = () => { cells.forEach(c => c.querySelector('.peek')?.click()); all.remove(); };
  t.parentNode.after(all);
}
const tip = $('#tip');
document.addEventListener('click', e => {
  const a = e.target.closest('.ab1');
  if (!a) { if (!e.target.closest('#tip')) tip.hidden = true; return; }
  tip.innerHTML = senses[a.textContent].map(t => `<p><b>${esc(t.abbr)}</b> <span lang="en">${esc(t.full)}</span><br>${esc(t.zh)}　<a href="#o${t.obj.replace('.', '-')}">${t.obj}</a></p>`).join('');
  tip.hidden = false;
  const r = a.getBoundingClientRect(), t = tip.getBoundingClientRect(), under = r.bottom + 8 + t.height < innerHeight - 70;
  tip.style.left = Math.max(12, Math.min(r.left, innerWidth - t.width - 12)) + 'px';
  tip.style.top = (under ? r.bottom + 8 : r.top - t.height - 8) + 'px';
});
addEventListener('scroll', () => { tip.hidden = true; }, { passive: true });

/* 測驗。unit：單元小測驗，記錄最佳成績；其他來源只更新錯題 */
function quiz(el, list, { unit, next, again } = {}) {
  let done = 0; const missed = [];
  const items = shuffle(list).map(x => ({ ...x, options: shuffle(x.options) }));
  el.innerHTML = items.map((x, i) => `<section class="q" data-i="${i}"><p lang="en">${i + 1}. ${esc(x.q)}</p>${
    x.options.map((a, j) => `<button class="opt" data-j="${j}"><span lang="en">${esc(a.t)}</span></button>`).join('')}<p class="src" hidden>單元：<a href="#${x.o.slug}">${x.o.id} ${x.o.zh}</a></p></section>`).join('') + '<div class="score" id="score" aria-live="polite"><p>選一個答案，會立即顯示每個選項的中文詳解。答錯的題目會收進「複習」。</p></div>';
  el.onclick = e => {
    const b = e.target.closest('.opt');
    if (e.target.id === 'again') { (again || (() => quiz(el, list, { unit, next })))(); scrollTo(0, 0); return; }
    if (!b || b.disabled) return;
    const box = b.closest('.q'), x = items[box.dataset.i], pick = +b.dataset.j, ok = x.options[pick].ok;
    [...box.querySelectorAll('.opt')].forEach((n, j) => {
      const a = x.options[j]; n.disabled = true;
      const v = a.ok ? (j === pick ? '答對' : '正確答案') : j === pick ? '答錯' : '';
      if (a.ok) n.classList.add('ok'); else if (j === pick) n.classList.add('no');
      n.innerHTML = `${v ? `<span class="v">${v}</span>` : ''}<span lang="en">${esc(a.t)}</span><span class="why">${esc(a.why)}</span>`;
    });
    if (!unit) box.querySelector('.src').hidden = false;
    Study.answer(x.id, ok); done++; if (!ok) missed.push(x);
    const right = done - missed.length, all = done === items.length;
    if (all && unit) { Study.setQuiz(unit.slug, right, items.length); }
    $('#score').innerHTML = !all ? `<p>已作答 ${done} / ${items.length}，答對 ${right} 題。</p>`
      : `<p><b>答對 ${right} / ${items.length} 題。</b>${missed.length ? '錯題已收進「複習」，答對後會自動移除。' : unit ? '這節可以往下走了。' : '這一輪全部答對。'}</p>
        <p class="row">${unit && next && !missed.length ? `<a class="btn main" href="#${next.slug}">下一節 ${next.id}</a>` : ''}${unit && missed.length ? `<a class="btn main" href="#${unit.slug}">回 ${unit.id} 教學</a>` : ''}<button class="btn${unit ? '' : ' main'}" id="again">${unit ? '重做' : '再來一輪'}</button>${unit ? '' : '<a class="btn" href="#review">回複習</a>'}</p>`;
  };
}

/* 字卡：每輪最多 20 張，先出到期的，再出沒看過的。記得的卡隔 1、3、7、14、30 天再出現 */
let flip = false;
function deck(el, scope) {
  const SIZE = 20, pool = s => s === 'due' ? dues() : allCards.filter(c => s === 'all' || c.o.id === s || (s.length === 1 && c.o.id[0] === s));
  let list, known, total, back;
  const start = s => {
    scope = s;
    const now = Date.now(), p = shuffle(pool(s)), d = c => Study.due(c.id);
    const late = p.filter(c => d(c) !== null && d(c) <= now), fresh = p.filter(c => d(c) === null), rest = p.filter(c => d(c) > now).sort((a, b) => d(a) - d(b));
    list = [...late, ...fresh]; if (!list.length) list = rest;
    list = shuffle(list.slice(0, SIZE)); total = list.length; known = 0; back = false; draw();
  };
  const opts = `<option value="due">今天到期的</option><option value="all">全部</option>` + domains.map(d => `<optgroup label="${d.n}.0 ${d.zh}"><option value="${d.n}">${d.n}.0 整個 Domain</option>${inDomain(d.n).map(o => `<option value="${o.id}">${o.id} ${o.zh}</option>`).join('')}</optgroup>`).join('');
  el.innerHTML = `<div class="deck"><div class="pick"><label for="scope">範圍<select id="scope">${opts}</select></label><label for="dir">正面顯示<select id="dir"><option value="0">名詞，想意思</option><option value="1">意思，想名詞</option></select></label></div><div id="face"></div></div>`;
  $('#scope').value = scope; $('#dir').value = +flip;
  $('#scope').onchange = e => start(e.target.value);
  $('#dir').onchange = e => { flip = e.target.value === '1'; back = false; draw(); };
  function draw(focus) {
    const c = list[0], face = $('#face'), p = pool(scope), unseen = p.filter(x => Study.due(x.id) === null).length;
    if (!c) { face.innerHTML = `<div class="score"><p><b>${total ? `這一輪 ${total} 張完成了。` : '目前沒有到期的字卡。'}</b>${unseen ? `這個範圍還有 ${unseen} 張沒看過。` : ''}</p><p class="row"><button class="btn main" id="restart">${scope === 'due' ? '練習全部範圍' : '再來一輪'}</button></p></div>`; if (focus) $('#restart').focus(); return; }
    const [a, b] = flip ? [c.b, c.f] : [c.f, c.b];
    face.innerHTML = `<button class="card${back ? ' back' : ''}${flip !== back ? ' long' : ''}" id="flip" data-d="${c.o.id[0]}">${back ? `<span><small>${esc(a)}</small>${esc(b)}</span>` : esc(a)}</button>
      <div class="row">${back ? '<button class="btn" id="later">再看一次</button><button class="btn main" id="know">記得了</button>' : '<button class="btn main" id="show">看答案</button>'}
      <span class="grow"></span><span>這一輪 ${known} / ${total}</span></div><p><a href="#${c.o.slug}">回到 ${c.o.id} ${c.o.zh}</a></p><p class="soft keys">鍵盤：空白鍵翻面，1 再看一次，2 記得了。</p>`;
    if (focus) $('#flip').focus({ preventScroll: true });
  }
  const act = id => {
    if (id === 'flip' || id === 'show') { back = !back; draw(true); }
    else if (id === 'know' && back) { Study.grade(list.shift().id, true); known++; back = false; draw(true); }
    else if (id === 'later' && back) { Study.grade(list[0].id, false); list.push(list.shift()); back = false; draw(true); }
    else if (id === 'restart') { if (scope === 'due') $('#scope').value = 'all'; start($('#scope').value); }
  };
  el.onclick = e => act(e.target.closest('button')?.id);
  deckKey = e => { if (!el.isConnected || !list.length || (e.key === ' ' && document.activeElement.tagName === 'BUTTON')) return; const id = { ' ': 'flip', 1: 'later', 2: 'know' }[e.key]; if (id) { e.preventDefault(); act(id); } };
  start(scope);
}
let deckKey = null;

function cardsPage(scope = 'all') {
  main.innerHTML = '<div class="plain"><h1>Flashcards</h1><p>每輪 20 張。先自己說出答案再翻面；記得的卡會隔 1、3、7、14、30 天再出現。</p><div id="view"></div></div>';
  deck($('#view'), scope); scrollTo(0, 0);
}

/* 複習：進度、錯題、到期字卡、混合測驗、同步 */
function reviewPage() {
  const w = wrongs(), d = dues(), seen = allCards.filter(c => Study.due(c.id) !== null).length;
  const weak = objectives.map(o => ({ o, z: Study.data.quiz[o.slug] })).filter(x => x.z && x.z.best < x.z.of).sort((a, b) => a.z.best / a.z.of - b.z.best / b.z.of).slice(0, 5);
  main.innerHTML = `<div class="plain"><h1>複習</h1>
    <div class="line"><span><b>錯題</b><small>${w.length ? `${w.length} 題，答對後自動移除` : '小測驗答錯的題目會出現在這裡'}</small></span>${w.length ? '<a class="btn main" href="#review-wrong">重做錯題</a>' : ''}</div>
    <div class="line"><span><b>到期字卡</b><small>${d.length ? `${d.length} 張今天該複習` : '目前沒有到期的字卡'}，已看過 ${seen} / ${allCards.length} 張</small></span><a class="btn${d.length ? ' main' : ''}" href="#${d.length ? 'review-cards' : 'cards'}">${d.length ? '複習字卡' : '看新字卡'}</a></div>
    <div class="line"><span><b>混合測驗</b><small>隨機抽 10 題，不分單元，較接近考試</small></span><label class="sr" for="mix">範圍</label><select id="mix"><option value="0">全部 Domain</option>${domains.map(d => `<option value="${d.n}">${d.n}.0 ${d.zh}</option>`).join('')}</select><button class="btn" id="mixgo">開始</button></div>
    <h2>各 Domain 進度</h2>
    ${domains.map(d => { const os = inDomain(d.n), r = readCount(os), q = os.map(o => Study.data.quiz[o.slug]).filter(Boolean), g = q.reduce((n, z) => n + z.best, 0), f = q.reduce((n, z) => n + z.of, 0);
      return `<div class="bd" data-d="${d.n}"><span>${d.n}.0 ${d.zh}</span><span class="tr"><i style="width:100%"><i style="width:${r / os.length * 100}%"></i></i></span><span>已讀 ${r} / ${os.length}${f ? `，測驗答對 ${Math.round(g / f * 100)}%` : ''}</span></div>`; }).join('')}
    ${weak.length ? `<h2>小測驗還沒滿分的單元</h2>${weak.map(({ o, z }) => `<div class="line" data-d="${o.id[0]}"><span><b>${o.id} ${o.zh}</b><small>最佳 ${z.best} / ${z.of}</small></span><a class="btn" href="#${o.slug}">讀教學</a><a class="btn" href="#${o.slug}-quiz">重做測驗</a></div>`).join('')}` : ''}
    <h2 id="sync">同步到另一台裝置</h2>
    <p class="note">連結裡包含已讀、測驗、字卡與模擬考的作答紀錄，不含題目。在另一台裝置打開後會與那邊的紀錄合併，不會互相覆蓋。有新進度時要再產生一次。</p>
    <p class="row"><button class="btn main" id="mk">產生同步連結</button><button class="btn" id="dl">下載備份檔</button><button class="btn" id="up">匯入備份檔</button><input type="file" id="file" accept=".json,application/json" hidden></p>
    <p id="msg" role="status"></p></div>`;
  const say = t => { $('#msg').textContent = t; };
  $('#mixgo').onclick = () => mixPage($('#mix').value);
  $('#mk').onclick = async () => {
    let url; try { url = location.href.split('#')[0] + '#sync-' + await Study.pack(); } catch { say('這個瀏覽器太舊，無法產生連結，請改用備份檔。'); return; }
    if (matchMedia('(pointer: coarse)').matches && navigator.share) try { await navigator.share({ title: 'Security+ 學習進度', url }); say('已開啟分享。傳給自己，在另一台裝置打開即可。'); return; } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); say(`已複製連結（${url.length.toLocaleString()} 個字元）。貼到另一台裝置的瀏覽器打開。`); }
    catch { $('#msg').innerHTML = '<label for="lk">瀏覽器不允許自動複製，請手動複製：</label><input class="filter" id="lk" readonly>'; $('#lk').value = url; $('#lk').select(); }
  };
  $('#dl').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(Study.dump())], { type: 'application/json' })); a.download = 'secplus-progress.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  $('#up').onclick = () => $('#file').click();
  $('#file').onchange = async e => { try { const ok = Study.merge(JSON.parse(await e.target.files[0].text())); reviewPage(); $('#msg').textContent = ok ? '已合併備份檔的進度。' : '已合併學習進度，但儲存空間不足，模擬考紀錄沒有存下。'; } catch { say('讀不出這個檔案，請選擇從這裡下載的備份檔。'); } };
}
function mixPage(n) {
  main.innerHTML = `<div class="plain"><h1>混合測驗</h1><p>${n === '0' ? '全部 Domain' : `${n}.0 ${domains[n - 1].zh}`}，隨機 10 題。</p><div id="view"></div></div>`;
  quiz($('#view'), shuffle(allQuiz.filter(x => n === '0' || x.o.id[0] === n)).slice(0, 10), { again: () => mixPage(n) }); scrollTo(0, 0);
}
function wrongPage() {
  const w = wrongs(); if (!w.length) { location.replace('#review'); return; }
  main.innerHTML = `<div class="plain"><h1>重做錯題</h1><p>${w.length > 20 ? `共 ${w.length} 題，這一輪先做 20 題。` : `共 ${w.length} 題。`}答對就會移出錯題。</p><div id="view"></div></div>`;
  quiz($('#view'), shuffle(w).slice(0, 20), { again: () => { if (wrongs().length) wrongPage(); else location.hash = 'review'; } }); scrollTo(0, 0);
}
async function syncPage(code) {
  main.innerHTML = '<div class="plain"><h1>同步進度</h1><div id="view"><p>正在讀取連結…</p></div></div>';
  let raw, c; try { raw = await Study.unpack(code); c = Study.clean(raw); } catch { $('#view').innerHTML = '<p>連結不完整，可能在傳送時被截斷。請在原本的裝置重新產生，或改用備份檔。</p><p><a class="btn" href="#review-sync">回同步</a></p>'; return; }
  const on = m => Object.values(m).filter(x => x.on).length;
  $('#view').innerHTML = `<p>連結裡有：已讀 ${on(c.s.read)} 個單元、${Object.keys(c.s.quiz).length} 個單元的測驗成績、${on(c.s.wrong)} 題錯題、${Object.keys(c.s.cards).length} 張字卡、${c.e.length} 次模擬考。</p><p>會與這台裝置的紀錄合併，不會刪除任何紀錄。</p><p class="row"><button class="btn main" id="ok">合併到這台裝置</button><a class="btn" href="#home">不要合併</a></p>`;
  $('#ok').onclick = () => { const ok = Study.merge(raw); history.replaceState(null, '', '#review'); route(); $('#msg').textContent = ok ? '同步完成。' : '已合併學習進度，但儲存空間不足，模擬考紀錄沒有存下。'; if (!ok) $('#msg').scrollIntoView(); };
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
  shell.classList.remove('with-side'); menu(false);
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
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { tip.hidden = true; if (document.body.classList.contains('menu')) { menu(false); $('#unitbtn').focus(); } else if (document.activeElement === q && q.value) { q.value = ''; route(); } return; }
  if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) || $('#look').open) return;
  if (document.querySelector('.deck') && deckKey) deckKey(e);
});
/* 顯示設定 */
const look = $('#look'), prefs = () => { try { return JSON.parse(localStorage.getItem('secplus-look')) || {}; } catch { return {}; } };
$('#lookbtn').onclick = () => { const v = prefs(); look.querySelectorAll('input').forEach(i => { i.checked = (v[i.name] || (i.name === 'z' ? '1' : '')) === i.value; }); look.showModal(); };
look.onchange = e => { const v = { ...prefs(), [e.target.name]: e.target.value }; try { localStorage.setItem('secplus-look', JSON.stringify(v)); } catch { /* 這次仍會套用 */ } window.applyLook(v); };
look.onclick = e => { if (e.target === look) look.close(); };
document.addEventListener('keydown', e => { if (e.key === '/' && !document.body.classList.contains('examining') && !/INPUT|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); q.focus(); } });

let shown = '';
function route() {
  window.Exam.leave(); menu(false); tip.hidden = true; clearTimeout(spyWait); spyWait = 0;
  const h = location.hash.slice(1) || 'home', m = /^(o\d-\d)(?:-(cards|quiz|s\d+))?$/.exec(h), o = m && bySlug[m[1]];
  const view = m?.[2] === 'cards' || m?.[2] === 'quiz' ? m[2] : 'read';
  shell.classList.toggle('with-side', !!o);
  document.querySelectorAll('.top nav a').forEach(a => a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + (o ? '' : /^exam/.test(h) ? 'exam' : /^(review|sync)/.test(h) ? 'review' : h)));
  if (o) {
    const key = o.slug + view, anchor = m[2]?.[0] === 's' ? h : '';
    if (key === shown && anchor && document.getElementById(anchor)) { document.getElementById(anchor).scrollIntoView(); return; }
    drawSide(o); objective(o, view, anchor); shown = key; spy();
    document.title = `${o.id} ${o.zh}｜Security+ SY0-801`;
    return;
  }
  shown = '';
  document.title = 'Security+ SY0-801 中文教學';
  if (/^exam(-|$)/.test(h)) { document.title = '模擬考｜Security+ SY0-801'; window.Exam.render(main, h); return; }
  if (/^review|^sync-/.test(h)) document.title = '複習｜Security+ SY0-801';
  if (h === 'review' || h === 'review-sync') { reviewPage(); if (h === 'review') scrollTo(0, 0); else $('#sync').scrollIntoView(); }
  else if (h === 'review-wrong') wrongPage(); else if (h === 'review-cards') cardsPage('due'); else if (h.startsWith('sync-')) syncPage(h.slice(5));
  else if (h === 'cards') cardsPage(); else if (h === 'terms') termsPage(); else { home(); scrollTo(0, 0); }
}
addEventListener('hashchange', route);
route();
}
