/* 模擬考：解鎖或匯入題庫、作答、批改、檢討、domain 分析。 */
{
const { domains, objectives, terms } = window.DATA;
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const unitOf = Object.fromEntries(objectives.map(o => [o.id, o]));
const LIMIT = 90 * 60, NEED = { TWO: 2, THREE: 3, FOUR: 4 };
const old701 = { 1: '安全基本概念', 2: '威脅、弱點與緩解', 3: '安全架構', 4: '安全營運', 5: '安全計畫管理與監督' };
let main, bank = null, tick = 0, live = null;

/* ---------- 儲存：題庫放 IndexedDB，作答紀錄放 localStorage；都不能用時留在記憶體 ---------- */
const KEY = 'secplus-exams';
let memory = null;
const attempts = () => { if (memory) return memory; try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
function saveAll(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); memory = null; } catch { memory = list; } }
function save(a) { const l = attempts().filter(x => x.id !== a.id); l.unshift(a); saveAll(l.sort((p, n) => n.id - p.id)); }
const idb = (mode, fn) => new Promise((ok, no) => {
  const r = indexedDB.open('secplus', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('bank');
  r.onerror = () => no(r.error);
  r.onsuccess = () => { const t = r.result.transaction('bank', mode), q = fn(t.objectStore('bank')); t.oncomplete = () => { r.result.close(); ok(q.result); }; t.onerror = () => no(t.error); };
});
async function loadBank() {
  if (!bank) try { bank = await idb('readonly', s => s.get('questions')) || null; } catch { /* 無法使用時每次重新匯入 */ }
  if (bank && bank.ver !== window.BANK_VER) bank = null; // 題庫更新過，重新解鎖
  if (bank && !bank.by) bank.by = Object.fromEntries(bank.list.map(q => [q.id, q]));
  return bank;
}

/* ---------- 評分 ---------- */
const empty = v => !v || !v.some(Boolean);
const norm = s => String(s ?? '').trim().toLowerCase();
// 使用者的第 i 列對應到哪一條正確答案。防火牆規則與 set 相同的欄位不分順序，取相符最多的排法
function ruleMap(q, v = []) {
  const n = q.cols.length, hit = (i, k) => q.rows.slice(k * n, k * n + n).filter((r, j) => norm(r.a) === norm(v[i * n + j])).length;
  // 整條相符的規則優先，其次才比相符的欄位數
  const worth = p => p.reduce((s, k, i) => s + hit(i, k) + (hit(i, k) === n ? 100 : 0), 0);
  return [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]].reduce((best, p) => worth(p) > worth(best) ? p : best);
}
function slotMap(q, v = []) {
  const out = q.rows.map((r, i) => r.set === undefined ? i : -1), used = new Set();
  const free = (r, f) => q.rows.findIndex((s, k) => s.set === r.set && !used.has(k) && f(s));
  q.rows.forEach((r, i) => { if (r.set === undefined) return; const k = free(r, s => s.a === v[i]); if (k >= 0) { out[i] = k; used.add(k); } });
  q.rows.forEach((r, i) => { if (out[i] < 0) { out[i] = free(r, () => true); used.add(out[i]); } });
  return out;
}
// 回傳每個欄位是否正確。set 相同的欄位不分順序；防火牆規則以整條比對，也不分順序
function fields(q, v = []) {
  if (q.cols) { const n = q.cols.length; return ruleMap(q, v).flatMap((k, i) => q.rows.slice(k * n, k * n + n).map((r, j) => norm(v[i * n + j]) === norm(r.a))); }
  return slotMap(q, v).map((k, i) => q.rows[k].a === v[i]);
}
const right = (q, v) => q.type === 'pbq' ? fields(q, v).every(Boolean) : !!v && v.length === q.answer.length && q.answer.every(k => v.includes(k));

/* ---------- 顯示題目 ---------- */
function stem(blocks) {
  let html = '';
  blocks.forEach((b, i) => {
    if (b.t === 'li') html += (blocks[i - 1]?.t === 'li' ? '' : '<ul>') + `<li>${esc(b.s)}</li>` + (blocks[i + 1]?.t === 'li' ? '' : '</ul>');
    else html += b.t === 'code' ? `<pre><code>${esc(b.s)}</code></pre>` : `<p>${esc(b.s)}</p>`;
  });
  return html;
}
const need = q => q.answer.length;
const picture = q => `<img class="pbq" src="${bank.images[q.id]}" alt="${q.id} 的題目圖片，欄位敘述與選項在下方以文字重複列出">`;
const abbr = Object.fromEntries(terms.map(t => [t.abbr, t]));
function abbrs(text) {
  const out = new Set();
  for (const m of text.matchAll(/[A-Za-z][A-Za-z0-9/-]*[A-Za-z0-9]/g)) {
    for (const w of [m[0], m[0].replace(/s$/, ''), ...m[0].split(/[-/]/)]) if (abbr[w] && !/^(IT)$/.test(w)) { out.add(w); break; }
  }
  return [...out];
}
// 同一個縮寫在這幾題是另一個意思
const SENSE = {
  C78: { MAC: { full: 'Media Access Control', zh: '網路卡的實體位址' } }, C56: { MAC: { full: 'Media Access Control', zh: '網路卡的實體位址' } },
  A15: { AV: { full: 'Antivirus', zh: '防毒' } },
};
const abbrLine = (w, id) => { const t = SENSE[id]?.[w] || abbr[w]; return `<span class="ab"><b>${w}</b> <span lang="en">${esc(t.full)}</span>，${esc(t.zh)}</span>`; };

/* ---------- 解鎖：下載加密題庫 bank.enc，用密碼解開後在瀏覽器內讀出題目 ---------- */
let sealed = null, busy = false, progress = '';
async function fetchSealed() {
  if (!sealed) try {
    const r = await fetch('bank.enc?v=' + window.BANK_VER);
    if (r.ok) sealed = new Uint8Array(await r.arrayBuffer());
  } catch { /* 下面顯示重試 */ }
  return sealed;
}
async function unseal(pass) {
  const s = crypto.subtle, raw = new TextEncoder().encode(pass.toLowerCase().replace(/[\s-]/g, ''));
  const key = await s.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sealed.slice(4, 20), iterations: 600000 },
    await s.importKey('raw', raw, 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const plain = await s.decrypt({ name: 'AES-GCM', iv: sealed.slice(20, 32) }, key, sealed.slice(32));
  const n = new DataView(plain).getUint32(0), { exam, pbq } = JSON.parse(new TextDecoder().decode(plain.slice(4, 4 + n)));
  return { exam, pbq, pdf: new Uint8Array(plain.slice(4 + n)) };
}
const say = (t, bad = false) => { const s = $('#status'); if (s) { s.textContent = t; s.classList.toggle('bad', bad); } };
const step = t => say(progress = t);
async function importView() {
  const online = await fetchSealed();
  if (!/^#exam/.test(location.hash)) return;
  main.innerHTML = `<div class="plain exam"><h1>模擬考</h1>
    <p>3 份可以計時作答的考卷，共 270 題，含 15 題 PBQ。</p>
    ${online ? `<form id="unlock"><label for="pass">題庫密碼</label>
      <input id="pass" type="password" autocomplete="current-password" autocapitalize="none" spellcheck="false" required>
      <button class="btn main">解鎖題庫</button></form>
    <p id="status" role="status"></p>
    <p class="note">題庫加密後放在網站上。每個瀏覽器第一次使用時輸入一次密碼；清除網站資料或使用無痕模式時要再輸入。大小寫、空格和連字號不影響。</p>`
    : '<p id="status" role="status" class="bad">題庫下載失敗，請確認網路連線。</p><button class="btn main" id="retry">重新下載</button>'}</div>`;
  if (!online) { $('#retry').onclick = importView; return; }
  if (busy) { $('#unlock button').disabled = true; say(progress); }
  $('#unlock').onsubmit = e => { e.preventDefault(); if (!busy) runImport($('#pass').value); };
}
async function runImport(pass) {
  const lock = v => { const b = $('#unlock button'); if (b) b.disabled = v; };
  busy = true; lock(true); step('正在解鎖題庫…');
  try {
    const { exam, pbq: fieldsOf, pdf } = await unseal(pass);
    const [pdfjs, { importExams }] = await Promise.all([import('./vendor/pdf.min.mjs'), import('./exam-import.js')]);
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('vendor/pdf.worker.min.mjs', document.baseURI).href;
    const doc = await pdfjs.getDocument({ data: pdf, isEvalSupported: false }).promise;
    const list = await importExams(doc, fieldsOf, (n, all) => step(`正在讀取第 ${n} / ${all} 頁`));
    if (list.length !== 270) throw new Error('題數不符');
    const images = {}, pbq = list.filter(x => x.type === 'pbq');
    for (const [i, x] of pbq.entries()) { step(`正在處理 PBQ 圖片 ${i + 1} / ${pbq.length}`); images[x.id] = await crop(doc, x); }
    const data = { list, images, x: exam, ver: window.BANK_VER };
    bank = data;
    let kept = true;
    try { await idb('readwrite', s => s.put(data, 'questions')); } catch { kept = false; }
    await loadBank();
    // 使用者已切到別的頁面時不蓋掉它，回到模擬考就會看到選單
    if ($('#unlock')) menu(kept ? '' : '這個瀏覽器不允許儲存，關閉分頁後要重新解鎖題庫。');
  } catch (e) {
    const wrong = e.name === 'OperationError';
    if (!wrong) console.error(e);
    lock(false);
    say(wrong ? '密碼不對，請再試一次。' : '解鎖失敗，請重新整理頁面再試。', true);
  } finally { busy = false; }
}
async function crop(doc, { page, crop: [x0, y0, x1, y1] }) {
  const p = await doc.getPage(page), k = 2.4, vp = p.getViewport({ scale: k }), H = vp.height;
  const full = document.createElement('canvas'); full.width = vp.width; full.height = H;
  await p.render({ canvas: full, canvasContext: full.getContext('2d'), viewport: vp }).promise;
  const c = document.createElement('canvas'); c.width = (x1 - x0) * k; c.height = (y1 - y0) * k;
  c.getContext('2d').drawImage(full, x0 * k, H - y1 * k, c.width, c.height, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}

/* ---------- 選單 ---------- */
const time = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const when = t => new Date(t).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
const score = a => a.ids.filter(id => right(bank.by[id], a.ans[id])).length;
function menu(msg = '') {
  const list = attempts(), open = list.filter(a => !a.done), done = list.filter(a => a.done);
  main.innerHTML = `<div class="plain exam"><h1>模擬考</h1>${msg ? `<p class="bad">${esc(msg)}</p>` : ''}
    ${open.length ? `<h2>尚未交卷</h2>${open.map(a => `<div class="line"><span><b>${esc(a.name)}</b><small>已答 ${a.ids.filter(id => !empty(a.ans[id])).length} / ${a.ids.length}${a.left === null ? '，不計時' : `，剩餘 ${time(a.left)}`}</small></span>
      <button class="btn main" data-go="${a.id}">繼續作答</button><button class="btn" data-del="${a.id}">刪除</button></div>`).join('')}` : ''}
    <h2>開始新的考試</h2>
    <fieldset class="modes"><legend>計時方式</legend><label><input type="radio" name="timed" value="1" checked> 90 分鐘倒數，與正式考試相同</label><label><input type="radio" name="timed" value="0"> 不計時</label></fieldset>
    ${['A', 'B', 'C'].map(e => { const best = done.filter(a => a.exam === e && a.ids.length === 90).map(score);
      return `<div class="line"><span><b>Practice Exam ${e}</b><small>90 題，前 5 題為 PBQ${best.length ? `。最佳成績 ${Math.max(...best)} / 90` : ''}</small></span><button class="btn main" data-new="${e}">開始 Exam ${e}</button></div>`; }).join('')}
    ${done.length ? `<h2>成績紀錄</h2>${done.map(a => { const s = score(a); return `<div class="line"><span><b>${esc(a.name)}</b><small>${when(a.done)}，${s} / ${a.ids.length}（${Math.round(s / a.ids.length * 100)}%）</small></span>
      <button class="btn" data-see="${a.id}">檢討與分析</button><button class="btn" data-del="${a.id}">刪除</button></div>`; }).join('')}` : ''}
    <h2>題庫</h2><p>已解鎖 ${bank.list.length} 題，成績只存在這個瀏覽器，換裝置前可先<a href="#review-sync">同步</a>。<button class="link" id="drop-bank">移除題庫</button></p></div>`;
  main.firstElementChild.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.new) begin(d.new, `Practice Exam ${d.new}`, bank.list.filter(x => x.id[0] === d.new).map(x => x.id), $('[name=timed]:checked').value === '1');
    else if (d.go) location.hash = 'exam-run-' + d.go;
    else if (d.see) location.hash = 'exam-report-' + d.see;
    else if (d.del) twice(b, () => { saveAll(attempts().filter(a => a.id !== +d.del)); menu(); });
    else if (b.id === 'drop-bank') twice(b, async () => { bank = null; try { await idb('readwrite', s => s.delete('questions')); } catch { /* 沒有存過 */ } importView(); });
  };
  scrollTo(0, 0);
}
// 刪除前要再按一次
function twice(b, fn) { if (b.dataset.sure) return fn(); b.dataset.sure = 1; b.textContent = '再按一次確認刪除'; setTimeout(() => { if (b.isConnected) menu(); }, 4000); }
function begin(exam, name, ids, timed) {
  const a = { id: Date.now(), exam, name, ids, ans: {}, flag: [], left: timed ? LIMIT : null, used: 0, done: 0, i: 0 };
  save(a); location.hash = 'exam-run-' + a.id;
}

/* ---------- 作答 ---------- */
function run(a) {
  live = a; document.body.classList.add('examining');
  main.innerHTML = `<div class="run"><header class="bar"><b>${esc(a.name)}</b><span id="pos"></span><span id="clock" role="timer"></span><button class="btn" id="leave">暫停並離開</button><button class="btn main" id="finish">交卷</button></header>
    <div class="desk"><section id="sheet" tabindex="-1"></section><nav id="grid" aria-label="題號"></nav></div>
    <dialog id="ask"><h2>要交卷嗎？</h2><p id="asked"></p><div class="row"><button class="btn" id="back">繼續作答</button><button class="btn main" id="sure">交卷並批改</button></div></dialog></div>`;
  let last = Date.now(), saved = 0;
  const clock = () => {
    const now = Date.now(), s = (now - last) / 1000; last = now; a.used += s;
    if (a.left !== null) { a.left = Math.max(0, a.left - s); $('#clock').textContent = `剩餘 ${time(a.left)}`; $('#clock').classList.toggle('low', a.left < 300); if (!a.left) return finish(a, true); }
    else $('#clock').textContent = `已用 ${time(a.used)}`;
    if (now - saved > 5000) { save(a); saved = now; }
  };
  clearInterval(tick); tick = setInterval(clock, 1000);
  const grid = () => { $('#grid').innerHTML = a.ids.map((id, i) => `<button data-i="${i}" class="${empty(a.ans[id]) ? '' : 'done'}${a.flag.includes(id) ? ' flag' : ''}"${i === a.i ? ' aria-current="true"' : ''} aria-label="第 ${i + 1} 題${empty(a.ans[id]) ? '，未作答' : '，已作答'}${a.flag.includes(id) ? '，已標記' : ''}">${i + 1}</button>`).join(''); };
  const show = focus => {
    const id = a.ids[a.i], x = bank.by[id], v = a.ans[id] || [], multi = x.type === 'mc' && need(x) > 1;
    $('#pos').textContent = `第 ${a.i + 1} / ${a.ids.length} 題`;
    $('#sheet').innerHTML = `<p class="no">${id}</p><div class="stem" lang="en">${x.type === 'pbq' ? picture(x) : stem(x.stem)}</div>
      ${x.type === 'pbq' ? inputs(x, v) : `<div class="opts" role="${multi ? 'group' : 'radiogroup'}" aria-label="選項">${x.options.map(o => `<label class="pick1"><input type="${multi ? 'checkbox' : 'radio'}" name="o" value="${o.k}"${v.includes(o.k) ? ' checked' : ''}><b>${o.k}.</b><span lang="en">${esc(o.s)}</span></label>`).join('')}</div>`}
      <p class="hint" id="hint"></p>
      <div class="row"><button class="btn" id="prev"${a.i ? '' : ' disabled'}>上一題</button><button class="btn main" id="next"${a.i < a.ids.length - 1 ? '' : ' disabled'}>下一題</button>
      <button class="btn" id="mark" aria-pressed="${a.flag.includes(id)}">${a.flag.includes(id) ? '取消標記' : '標記待查'}</button><button class="btn" id="clear">清除答案</button></div>`;
    limit(); grid(); if (focus) { $('#sheet').focus({ preventScroll: true }); scrollTo(0, 0); }
  };
  const limit = () => {
    const x = bank.by[a.ids[a.i]]; if (x.type !== 'mc' || need(x) < 2) return;
    const on = document.querySelectorAll('.opts input:checked').length;
    document.querySelectorAll('.opts input:not(:checked)').forEach(n => { n.disabled = on >= need(x); });
    $('#hint').textContent = `已選 ${on} / ${need(x)}。要改選時先取消一個。`;
  };
  const go = i => { if (i >= 0 && i < a.ids.length) { a.i = i; save(a); show(true); } };
  $('.run').onchange = $('.run').oninput = e => {
    if (e.type === 'input' && !e.target.matches('.pf input')) return;
    const id = a.ids[a.i], x = bank.by[id];
    a.ans[id] = x.type === 'mc' ? [...document.querySelectorAll('.opts input:checked')].map(n => n.value) : [...document.querySelectorAll('.pf select, .pf input')].map(n => n.value.trim());
    save(a); limit(); grid();
  };
  $('.run').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const id = a.ids[a.i];
    if (b.dataset.i) go(+b.dataset.i);
    else if (b.id === 'prev') go(a.i - 1); else if (b.id === 'next') go(a.i + 1);
    else if (b.id === 'mark') { a.flag = a.flag.includes(id) ? a.flag.filter(f => f !== id) : [...a.flag, id]; save(a); show(); $('#mark').focus(); }
    else if (b.id === 'clear') { delete a.ans[id]; save(a); show(); }
    else if (b.id === 'leave') { save(a); location.hash = 'exam'; }
    else if (b.id === 'finish') { const n = a.ids.filter(k => empty(a.ans[k])).length; $('#asked').textContent = (n ? `還有 ${n} 題沒有作答，會算答錯。` : '全部都作答了。') + (a.flag.length ? `有 ${a.flag.length} 題標記待查。` : ''); $('#ask').showModal(); }
    else if (b.id === 'back') $('#ask').close();
    else if (b.id === 'sure') { $('#ask').close(); finish(a); }
  };
  live.keys = e => {
    if ($('#ask').open || e.ctrlKey || e.metaKey || e.altKey || /SELECT/.test(e.target.tagName) || e.target.matches?.('input[type=text], input[type=radio]') && e.key.startsWith('Arrow')) return;
    if (e.target.matches?.('input[type=text]')) return;
    if (e.key === 'ArrowRight') go(a.i + 1); else if (e.key === 'ArrowLeft') go(a.i - 1);
    else { const n = document.querySelector(`.opts input[value="${/^[a-h]$/i.test(e.key) ? e.key.toUpperCase() : '-'}"]`); if (n && !n.disabled) n.click(); }
  };
  show(true); clock();
}
function inputs(x, v) {
  const ctl = (r, i) => r.input ? `<input type="text" inputmode="numeric" maxlength="5" autocomplete="off" value="${esc(v[i] || '')}" aria-label="${esc(r.label)}">`
    : `<select aria-label="${esc(r.label)}"><option value="">請選擇</option>${(r.choices || x.choices).map(c => `<option${v[i] === c ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select>`;
  if (x.cols) { const n = x.cols.length; return `<div class="scroll pf"><table class="fw"><thead><tr><th>Rule #</th>${x.cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${[0, 1, 2].map(i => `<tr><td>${i + 1}</td>${x.rows.slice(i * n, i * n + n).map((r, j) => `<td>${ctl(r, i * n + j)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; }
  return `<div class="pf">${x.rows.map((r, i) => `<div class="f"><span lang="en">${esc(r.label)}</span>${ctl(r, i)}</div>`).join('')}</div>`;
}
function finish(a) { clearInterval(tick); live = null; delete a.keys; a.done = Date.now(); a.i = 0; save(a); location.hash = 'exam-report-' + a.id; }
function stopRun() {
  document.body.classList.remove('examining'); clearInterval(tick);
  if (live) { delete live.keys; if (!live.done) save(live); live = null; }
}

/* ---------- 成績、domain 分析、檢討 ---------- */
function report(a) {
  const rows = a.ids.map((id, i) => ({ id, i, q: bank.by[id], v: a.ans[id], ok: right(bank.by[id], a.ans[id]), blank: empty(a.ans[id]), u: bank.x[id].u }));
  const n = rows.length, good = rows.filter(r => r.ok).length, pct = Math.round(good / n * 100), blank = rows.filter(r => r.blank).length;
  const rate = good / n, band = rate > .9 ? '已超過 90%，可以準備報名。' : rate >= .85 ? '達到 85%，原書認為可以合理視為及格。' : rate >= .8 ? '超過 80%，再補幾個弱點就會穩定。' : rate >= .7 ? '介於 70% 到 80%，先補下面錯最多的單元。' : '低於 70%，建議先回教學頁讀錯最多的單元，再重考。';
  let basis = '801', filter = 'wrong', unit = '';
  main.innerHTML = `<div class="plain exam report"><h1>${esc(a.name)} 成績</h1>
    <div class="sum"><p class="big">${good}<small> / ${n}</small></p><p><b>${pct}%</b>。${band}<br>答錯 ${n - good - blank} 題，未作答 ${blank} 題，用時 ${time(a.used)}。</p></div>
    <p class="note">每題 1 分，PBQ 要全部欄位都對才得分。正式考試採 100 到 900 的換算分數（750 及格），CompTIA 沒有公開算法，所以這裡只顯示答對率。</p>
    <h2>錯題的 domain 分布</h2>
    <fieldset class="modes"><legend>分類依據</legend><label><input type="radio" name="basis" value="801" checked> SY0-801，你要考的版本</label><label><input type="radio" name="basis" value="701"> SY0-701，PDF 標示的 objective</label></fieldset>
    <div id="bars"></div>
    <h2>優先複習的單元</h2><div id="units"></div>
    <h2 id="review">逐題檢討</h2>
    <div class="chips" role="group" aria-label="篩選題目"></div><div id="items"></div>
    <p class="row"><a class="btn" href="#exam">回模擬考選單</a></p></div>`;
  const dom = r => basis === '801' ? r.u[0] : r.q.obj[0];
  const bars = () => {
    const max = Math.max(...domains.map(d => rows.filter(r => dom(r) === String(d.n)).length));
    $('#bars').innerHTML = domains.map(d => { const all = rows.filter(r => dom(r) === String(d.n)), bad = all.filter(r => !r.ok).length;
      return `<div class="bd" data-d="${d.n}" title="${d.n}.0：共 ${all.length} 題，答錯 ${bad} 題"><span class="nm">${d.n}.0 ${basis === '801' ? d.zh : old701[d.n]}</span><span class="tr"><i style="width:${max ? all.length / max * 100 : 0}%"><i style="width:${all.length ? bad / all.length * 100 : 0}%"></i></i></span><span class="vl">${all.length ? `<b>錯 ${bad}</b> / ${all.length} 題，答對率 ${Math.round((all.length - bad) / all.length * 100)}%` : '沒有題目'}</span></div>`; }).join('')
      + '<p class="note">淺色長度是該 domain 的題數，深色是答錯或未作答的題數。</p>';
  };
  const bad = rows.filter(r => !r.ok), count = {}; bad.forEach(r => { count[r.u] = (count[r.u] || 0) + 1; });
  const total = u => rows.filter(r => r.u === u).length;
  $('#units').innerHTML = bad.length ? Object.entries(count).sort((p, q) => q[1] - p[1] || q[1] / total(q[0]) - p[1] / total(p[0])).slice(0, 8).map(([u, c]) => `<div class="line" data-d="${u[0]}"><span><b>${u} ${unitOf[u].zh}</b><small>錯 ${c} / ${total(u)} 題</small></span><button class="btn" data-unit="${u}">看錯題</button><a class="btn" href="#${unitOf[u].slug}">讀教學</a></div>`).join('')
    + `<p class="row"><button class="btn main" id="redo">只重做這 ${bad.length} 題</button></p>` : '<p>全部答對，沒有需要補的單元。</p>';
  const sets = { wrong: ['答錯與未作答', r => !r.ok], all: ['全部', () => true], ok: ['答對', r => r.ok], flag: ['標記待查', r => a.flag.includes(r.id)] };
  if (!bad.length) filter = 'all';
  const items = () => {
    const list = rows.filter(r => unit ? r.u === unit && !r.ok : sets[filter][1](r));
    $('.chips').innerHTML = Object.entries(sets).map(([k, [t, f]]) => `<button class="btn" data-f="${k}" aria-pressed="${!unit && filter === k}">${t}（${rows.filter(f).length}）</button>`).join('') + (unit ? `<button class="btn" data-f="wrong" aria-pressed="true">${unit} 的錯題（${list.length}），取消篩選</button>` : '');
    $('#items').innerHTML = list.map(r => item(r, a)).join('') || '<p class="empty">這個分類沒有題目。</p>';
  };
  bars(); items();
  main.firstElementChild.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.f) { filter = b.dataset.f; unit = ''; items(); }
    else if (b.dataset.unit) { unit = b.dataset.unit; items(); $('#review').scrollIntoView(); }
    else if (b.id === 'redo') begin(a.exam, `${a.name.replace(/（.*/, '')}（錯題 ${bad.length} 題）`, bad.map(r => r.id), false);
  };
  main.firstElementChild.onchange = e => { if (e.target.name === 'basis') { basis = e.target.value; bars(); } };
  scrollTo(0, 0);
}
function item({ id, i, q, v = [], ok, blank, u }, a) {
  const e = bank.x[id];
  let body = '', shown = [];
  if (q.type === 'mc') {
    body = q.options.map(o => {
      const good = q.answer.includes(o.k), mine = v.includes(o.k), ab = abbrs(o.s); shown.push(...ab);
      return `<div class="ro${good ? ' ok' : mine ? ' miss' : ''}"><p><b>${o.k}.</b> <span lang="en">${esc(o.s)}</span>${mine ? `<em class="${good ? 'g' : 'b'}">你的選擇</em>` : ''}${good ? '<em class="g">正確答案</em>' : ''}</p>${ab.map(w => abbrLine(w, id)).join('')}<p class="why">${tick2(e.x[o.k])}</p></div>`;
    }).join('');
  } else {
    const f = fields(q, v), n = q.cols?.length;
    if (q.cols) body = ruleMap(q, v).map((r0, k) => `<div class="ro ${f.slice(k * n, k * n + n).every(Boolean) ? 'ok' : 'miss'}"><p><b>Rule ${k + 1}</b></p><p class="ru">你的答案：${q.cols.map((c, j) => esc(v[k * n + j] || '未填')).join('，')}</p><p class="ru"><b>正確答案：${q.rows.slice(r0 * n, r0 * n + n).map(r => esc(r.a)).join('，')}</b></p><p class="why">${tick2(e.x[r0 + 1])}</p></div>`).join('');
    else {
      const m = slotMap(q, v);
      body = q.rows.map((r, j) => { const want = q.rows[m[j]].a, ab = abbrs(want); shown.push(...ab);
        return `<div class="ro ${f[j] ? 'ok' : 'miss'}"><p><span lang="en">${esc(r.label)}</span></p><p><em class="${f[j] ? 'g' : 'b'}">你的答案：${esc(v[j] || '未作答')}</em>${f[j] ? '' : `<em class="g">正確答案：${esc(want)}</em>`}</p>${ab.map(w => abbrLine(w, id)).join('')}<p class="why">${tick2(e.x[m[j] + 1])}</p></div>`; }).join('');
      const spare = Object.keys(e.x).filter(k => k[0] === '-').map(k => k.slice(1).replace(/_/g, ' '));
      if (spare.length) body += `<h4>沒有用到的選項</h4>` + spare.map(o => { const ab = abbrs(o); shown.push(...ab); return `<div class="ro"><p><b lang="en">${esc(o)}</b></p>${ab.map(w => abbrLine(w, id)).join('')}<p class="why">${tick2(e.x['-' + o.replace(/ /g, '_')])}</p></div>`; }).join('');
    }
  }
  const more = abbrs((q.stem || []).filter(b => b.t !== 'code').map(b => b.s).join(' ') + ' ' + (q.choices || []).join(' ') + ' ' + e.key + ' ' + Object.values(e.x).join(' ')).filter(w => !shown.includes(w));
  return `<article class="it" data-d="${u[0]}"><h3>第 ${i + 1} 題（${id}）<em class="${ok ? 'g' : 'b'}">${ok ? '答對' : blank ? '未作答' : '答錯'}</em>${a.flag.includes(id) ? '<em>標記待查</em>' : ''}</h3>
    <div class="stem" lang="en">${q.type === 'pbq' ? picture(q) : stem(q.stem)}</div>
    <aside class="exam"><b class="kind">解題關鍵</b><p>${tick2(e.key)}</p></aside>${body}
    ${more.length ? `<details><summary>題目與詳解中的其他縮寫（${more.length}）</summary>${more.map(w => abbrLine(w, id)).join('')}</details>` : ''}
    ${q.book?.length ? `<details><summary>PDF 原文解析</summary><div lang="en">${q.book.map(b => b.t === 'h' ? `<p><b>${esc(b.s)}</b></p>` : b.t === 'code' ? `<pre>${esc(b.s)}</pre>` : `<p>${esc(b.s)}</p>`).join('')}</div></details>` : ''}
    <p class="src">SY0-801 單元：<a href="#${unitOf[u].slug}">${u} ${unitOf[u].zh}</a>。PDF 標示：SY0-701 ${esc(q.topic)}</p></article>`;
}
const tick2 = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');

/* ---------- 對外 ---------- */
window.Exam = {
  async render(el, hash) {
    main = el; stopRun();
    el.innerHTML = '<p class="empty">正在載入題庫…</p>';
    await loadBank();
    if (location.hash.slice(1) !== hash) return; // 載入期間已換頁
    if (!bank) return importView();
    const m = /^exam-(run|report)-(\d+)$/.exec(hash), a = m && attempts().find(x => x.id === +m[2]);
    if (!a) return menu();
    if (a.done || m[1] === 'report' && a.done) report(a); else run(a);
  },
  leave: stopRun,
};
addEventListener('pagehide', () => { if (live && !live.done) save(live); });
document.addEventListener('keydown', e => live?.keys?.(e));
}
