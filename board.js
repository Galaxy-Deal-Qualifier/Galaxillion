// Today's board, kept in one shared table that anyone with the link can read and add to. Scores can't be changed or removed from here.
const BOARD = (() => {
  const API = 'https://ovrgezgfwfmrgjbpqcew.supabase.co/rest/v1/scores', KEY = 'sb_publishable_8awmfEDine-mC7Z0-4HEgA_WvVWNWh9'; // a public key: the table's own rules decide what it may do
  let mem, save, changed = () => {}, shared = {}, state = 'wait', busy = false;
  const key = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  const good = e => e && typeof e.name === 'string' && e.name.trim() && Array.isArray(e.t) && e.t.length === 7 && e.t.every(t => Number.isInteger(t) && t >= -1 && t <= 5);
  const pts = e => e.t.reduce((n, t) => n + (t < 0 ? 0 : TIERS[t].pts), 0);
  const tidy = s => s.replace(/[^\p{L}\p{N} .'’-]/gu, '').replace(/\s+/g, ' ').replace(/^[^\p{L}\p{N}]+/u, '').slice(0, 16).trim();
  const today = () => Math.round((Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()) - Date.UTC(2026, 11, 30)) / 864e5) + 1;
  const call = (path, o = {}) => fetch(API + path, { ...o, headers: { apikey: KEY, 'Content-Type': 'application/json', ...o.headers }, signal: AbortSignal.timeout(9000) });
  function rows(n) {
    const own = mem.board[n] || {}, out = (shared[n] || []).filter(good).map(e => ({ ...e, k: key(e.name), mine: !!own[key(e.name)] })), seen = new Set(out.map(e => e.k));
    for (const [k, e] of Object.entries(own)) if (!seen.has(k) && good(e)) out.push({ ...e, k, mine: true });
    out.forEach(e => e.pts = pts(e)); out.sort((a, b) => b.pts - a.pts || a.at - b.at);
    out.forEach((e, i) => e.rank = i && out[i - 1].pts === e.pts ? out[i - 1].rank : i + 1);
    return out;
  }
  async function read() {
    const n = today();
    try {
      const r = await call(`?select=day,name,t,created_at&day=gte.${n - 1}&day=lte.${n}&order=created_at&limit=500`); if (!r.ok) throw 0;
      const l = await r.json(); shared = { [n - 1]: [], [n]: [] }; for (const e of l) (shared[e.day] ??= []).push({ name: String(e.name), t: e.t, at: Date.parse(e.created_at) }); state = 'live';
    } catch { state = 'slow'; }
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
      const r = await send(n, e); if (r === 'later') continue;
      if (r === 'taken') { delete l[k]; if (mem.me[n] === e.name) delete mem.me[n]; } else e.sent = r; save();
    }
    busy = false;
  }
  const turn = async () => { if (document.hidden) return; await retry(); await read(); };
  return {
    hint: 'First name or nickname. Anyone with the link can see the board.',
    start(m, s, cb) { mem = m; save = s; changed = cb; turn(); setInterval(turn, 20000); document.addEventListener('visibilitychange', turn); }, rows, tidy,
    taken: (n, name) => rows(n).some(e => e.k === key(name)), ok: name => !!key(name),
    async add(n, name, log) {
      const e = { name, t: log.map(x => x.t), at: Date.now() }, r = await send(n, e); if (r === 'taken') return r;
      if (r !== 'later') e.sent = r; (mem.board[n] ??= {})[key(name)] = e; for (const k of Object.keys(mem.board)) if (n - k > 30) delete mem.board[k]; save(); if (r === 'ok') read();
    },
    note: () => state === 'slow' ? 'Can’t reach the shared board right now. Your score is safe here and will be sent when it answers.' : '',
  };
})();
