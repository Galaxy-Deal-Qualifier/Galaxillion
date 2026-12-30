// Today's board, kept in one shared table that anyone with the link can read and add to. Scores can't be changed or removed from here.
const BOARD = (() => {
  const API = 'https://ovrgezgfwfmrgjbpqcew.supabase.co/rest/v1/scores', KEY = 'sb_publishable_8awmfEDine-mC7Z0-4HEgA_WvVWNWh9'; // a public key: the table's own rules decide what it may do
  let mem, save, changed = () => {}, shared = {}, old = {}, top = null, look = null, state = 'wait', busy = false;
  const key = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  const good = e => e && typeof e.name === 'string' && e.name.trim() && Array.isArray(e.t) && e.t.length === 7 && e.t.every(t => Number.isInteger(t) && t >= -1 && t <= 5);
  const pts = e => e.t.reduce((n, t) => n + (t < 0 ? 0 : TIERS[t].pts), 0);
  const tidy = s => s.replace(/[^\p{L}\p{N} .'’-]/gu, '').replace(/\s+/g, ' ').replace(/^[^\p{L}\p{N}]+/u, '').slice(0, 16).trim();
  const call = (path, o = {}) => fetch(API + path, { ...o, headers: { apikey: KEY, 'Content-Type': 'application/json', ...o.headers }, signal: AbortSignal.timeout(9000) });
  const dummy = name => /^test[-\d]*$/.test(key(name)); // "Test" and "Test 2" are us trying the game out, so they never show on a board
  const rank = list => { const out = list.filter(e => !dummy(e.name)); out.forEach(e => e.pts = pts(e)); out.sort((a, b) => b.pts - a.pts || (a.at || 0) - (b.at || 0)); out.forEach((e, i) => e.rank = i && out[i - 1].pts === e.pts ? out[i - 1].rank : i + 1); return out; };
  function rows(n) {
    const own = mem.board[n] || {}, out = (shared[n] || old[n] || []).filter(good).map(e => ({ ...e, k: key(e.name), mine: !!own[key(e.name)] })), seen = new Set(out.map(e => e.k));
    for (const [k, e] of Object.entries(own)) if (!seen.has(k) && good(e)) out.push({ ...e, k, mine: true });
    return rank(out);
  }
  // every dive anyone has put a name to, up to day `last`. The table sends the best 300, which always leaves 100 to show
  function all(last) {
    const seen = new Set(), out = [];
    for (const e of top || []) if (good(e)) { const k = key(e.name); seen.add(e.day + k); out.push({ ...e, k, mine: !!mem.board[e.day]?.[k] }); }
    for (const [n, l] of Object.entries(mem.board)) for (const [k, e] of Object.entries(l)) if (!seen.has(n + k) && good(e)) out.push({ ...e, k, day: +n, mine: true });
    return rank(out.filter(e => e.day >= 1 && e.day <= last)).slice(0, 100);
  }
  async function best() {
    try { const r = await call('?select=day,name,t,created_at&day=gte.1&order=pts.desc,created_at&limit=300'); if (!r.ok) throw 0; top = (await r.json()).map(e => ({ day: e.day, name: String(e.name), t: e.t, at: Date.parse(e.created_at) })); state = 'live'; } catch { state = 'slow'; }
    changed();
  }
  async function read() {
    const n = DAY.now();
    try {
      const r = await call(`?select=day,name,t,created_at&day=gte.${n - 1}&day=lte.${n}&order=created_at&limit=500`); if (!r.ok) throw 0;
      const l = await r.json(); old = { ...old, ...shared }; shared = { [n - 1]: [], [n]: [] }; for (const e of l) (shared[e.day] ??= []).push({ name: String(e.name), t: e.t, at: Date.parse(e.created_at) }); state = 'live';
    } catch { state = 'slow'; }
    changed();
  }
  // the final board of an earlier day, fetched once when someone looks at it
  async function open(n) {
    if (shared[n] || old[n]) return;
    try { const r = await call(`?select=name,t,created_at&day=eq.${+n}&order=created_at&limit=500`); if (!r.ok) throw 0; old[n] = (await r.json()).map(e => ({ name: String(e.name), t: e.t, at: Date.parse(e.created_at) })); state = 'live'; } catch { state = 'slow'; }
    changed();
  }
  // 'ok', 'taken', 'later' (try again) or 'no' (the table refused it)
  async function send(n, e) {
    try {
      const r = await call('', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ day: +n, name: e.name, t: e.t }) });
      if (r.ok) return 'ok';
      if (r.status === 409) { await read(); const x = (shared[n] || []).find(x => key(x.name) === key(e.name)); return x && x.name === e.name && String(x.t) === String(e.t) ? 'ok' : 'taken'; } // our own first try may have got through
      return r.status >= 500 || r.status === 429 ? 'later' : 'no';
    } catch { return 'later'; }
  }
  async function retry() {
    if (busy) return; busy = true;
    for (const [n, l] of Object.entries(mem.board)) for (const [k, e] of Object.entries(l)) if (!e.sent) {
      const r = dummy(e.name) ? 'no' : await send(n, e); if (r === 'later') continue;
      if (r === 'taken') { delete l[k]; if (mem.me[n] === e.name) delete mem.me[n]; } else e.sent = r; save();
    }
    busy = false;
  }
  const turn = async () => { if (document.hidden) return; await retry(); await read(); if (look === 'all') await best(); else if (look) await open(look); };
  return {
    hint: 'First name or nickname. Anyone with the link can see the board.',
    start(m, s, cb) { mem = m; save = s; changed = cb; turn(); setInterval(turn, 20000); document.addEventListener('visibilitychange', turn); }, rows, tidy, open, all,
    // what the leaderboard has on screen: 'all', a day, or null once it is closed
    look(x) { if (x === look) return; look = x; if (x === 'all') best(); else if (x) open(x); },
    loaded: x => x === 'all' ? !!top : !!(shared[x] || old[x]),
    taken: (n, name) => rows(n).some(e => e.k === key(name)), ok: name => !!key(name),
    async add(n, name, log) {
      const e = { name, t: log.map(x => x.t), at: Date.now() }, r = dummy(name) ? 'no' : await send(n, e); if (r === 'taken') return r;
      if (r !== 'later') e.sent = r; (mem.board[n] ??= {})[key(name)] = e; save(); if (r === 'ok') read();
    },
    note: () => state === 'slow' ? 'Can’t reach the shared board right now. Your score is safe here and will be sent when it answers.' : '',
  };
})();
