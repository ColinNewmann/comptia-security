/* 學習紀錄：已讀、測驗成績、錯題、字卡間隔複習、同步。存在 localStorage，不能用時留在記憶體。 */
window.Study = (() => {
  const KEY = 'secplus-study', EXAMS = 'secplus-exams', DAY = 864e5, GAPS = [0, 1, 3, 7, 14, 30];
  const fresh = () => ({ read: {}, quiz: {}, wrong: {}, cards: {}, last: null });
  const obj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
  let s = { ...fresh(), ...obj(load(KEY, null)) };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 只留在記憶體 */ } };
  // 另一個分頁改過時重新讀取，避免互相覆蓋
  addEventListener('storage', e => { if (e.key === KEY) s = { ...fresh(), ...obj(load(KEY, null)) }; });
  const id = (unit, text) => { let h = 5381; for (const c of text) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return unit + ':' + h.toString(36); };

  const num = x => Number.isFinite(x) ? x : 0;
  // 來自連結或檔案的資料只取認得的欄位
  function clean(raw) {
    const r = obj(raw), out = { s: fresh(), e: [] }, src = obj(r.s);
    const map = (m, ok, pick) => Object.fromEntries(Object.entries(obj(m)).filter(([k, v]) => ok.test(k) && v && typeof v === 'object').slice(0, 5000).map(([k, v]) => [k, pick(v)]));
    const unit = /^o\d-\d$/, item = /^\d\.\d:[a-z0-9]{1,8}$/;
    out.s.read = map(src.read, unit, v => ({ t: num(v.t), on: !!v.on }));
    out.s.quiz = map(src.quiz, unit, v => ({ t: num(v.t), best: num(v.best), of: num(v.of) }));
    out.s.wrong = map(src.wrong, item, v => ({ t: num(v.t), on: !!v.on }));
    out.s.cards = map(src.cards, item, v => ({ t: num(v.t), b: Math.max(0, Math.min(5, Math.floor(num(v.b)))) }));
    if (src.last && /^o\d-\d(-s\d+)?$/.test(src.last.h)) out.s.last = { h: src.last.h, t: num(src.last.t) };
    const q = /^[ABC]([1-9]|[1-8]\d|90)$/;
    for (const a of Array.isArray(r.e) ? r.e.slice(0, 500) : []) {
      if (!a || !Number.isSafeInteger(a.id) || !/^[ABC]$/.test(a.exam) || !Array.isArray(a.ids) || !a.ids.length || !a.ids.every(x => q.test(x))) continue;
      const ans = Object.fromEntries(Object.entries(obj(a.ans)).filter(([k, v]) => q.test(k) && Array.isArray(v)).map(([k, v]) => [k, v.slice(0, 20).map(x => String(x ?? '').slice(0, 80))]));
      out.e.push({ id: a.id, exam: a.exam, name: String(a.name).slice(0, 60), ids: a.ids.slice(0, 90), ans, flag: (Array.isArray(a.flag) ? a.flag : []).filter(x => q.test(x)),
        left: a.left === null ? null : num(a.left), used: num(a.used), done: num(a.done), i: Math.max(0, Math.min(a.ids.length - 1, Math.floor(num(a.i)))) });
    }
    return out;
  }
  function merge(raw) {
    const n = clean(raw);
    for (const k of ['read', 'wrong', 'cards']) for (const [i, v] of Object.entries(n.s[k])) if (!s[k][i] || v.t > s[k][i].t) s[k][i] = v;
    for (const [i, v] of Object.entries(n.s.quiz)) if (!s.quiz[i] || v.best > s.quiz[i].best) s.quiz[i] = v;
    if (n.s.last && n.s.last.t > (s.last?.t || 0)) s.last = n.s.last;
    save();
    const mine = new Map(load(EXAMS, []).map(a => [a.id, a]));
    for (const a of n.e) { const m = mine.get(a.id); if (!m || (a.done && !m.done) || (!m.done && a.used > m.used)) mine.set(a.id, a); }
    try { localStorage.setItem(EXAMS, JSON.stringify([...mine.values()].sort((p, q) => q.id - p.id))); } catch { return false; }
    return true;
  }
  const pipe = async (data, t) => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(t)).arrayBuffer());
  const dump = () => ({ s, e: load(EXAMS, []) });
  return {
    id, GAPS, clean, merge, dump,
    get data() { return s; },
    setRead(u, on) { s.read[u] = { t: Date.now(), on }; save(); },
    isRead: u => !!s.read[u]?.on,
    setQuiz(u, best, of) { if (!s.quiz[u] || best >= s.quiz[u].best) { s.quiz[u] = { t: Date.now(), best, of }; save(); } },
    answer(i, ok) { if (!ok) s.wrong[i] = { t: Date.now(), on: true }; else if (s.wrong[i]?.on) s.wrong[i] = { t: Date.now(), on: false }; else return; save(); },
    isWrong: i => !!s.wrong[i]?.on,
    grade(i, ok) { const b = s.cards[i]?.b || 0; s.cards[i] = { t: Date.now(), b: ok ? Math.min(b + 1, 5) : 0 }; save(); },
    due: i => s.cards[i] ? s.cards[i].t + GAPS[s.cards[i].b] * DAY : null,
    setLast(h) { s.last = { h, t: Date.now() }; save(); },
    openExam: () => load(EXAMS, []).find(a => !a.done),
    async pack() {
      const z = await pipe(JSON.stringify(dump()), new CompressionStream('deflate-raw'));
      let b = ''; for (const c of z) b += String.fromCharCode(c);
      return btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    },
    async unpack(t) {
      const b = Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
      return JSON.parse(new TextDecoder().decode(await pipe(b, new DecompressionStream('deflate-raw'))));
    },
  };
})();
