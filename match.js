// Turns what the player typed into an answer, forgiving spelling but never the numbers.
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/\+/g, ' plus ').replace(/['’‘`."]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const FILLER = ['samsung', 'galaxy', 'the', 'a', 'an', 'my'];
function spellings(p, s) {
  // a slip in "samsung" or "galaxy" still counts as filler
  const w = norm(s).split(' ').map(x => ['samsung', 'galaxy'].find(f => dist(x, f, 1) <= 1) || x), out = [w.join('')];
  // only ever drop filler when something is left over
  const drop = (from, list) => { const r = from.filter((x, i) => !(list.includes(x) && !(x === 'a' && i))); return r.length ? r : from; };
  const a = drop(w, FILLER); out.push(a.join(''));
  if (p.strip) {
    out.push(drop(a, p.strip).join(''));
    // "watch9" and "buds4" typed as one word
    for (const x of p.strip) if (x.length > 2) { const j = a.join(''); if (j.startsWith(x) && j.length > x.length) out.push(j.slice(x.length)); }
  }
  return [...new Set(out)].filter(Boolean);
}
const cache = {};
function build(p) {
  if (cache[p.id]) return cache[p.id];
  const list = [], keys = new Map(), clash = [];
  p.t.forEach((l, tier) => (Array.isArray(l) ? l : l.split(/,\s+/).filter(Boolean).map(e => e.trim().split('=').map(x => x.trim()))).forEach(names => list.push({ name: names[0], names, tier })));
  // full spellings claim their key before shortened ones do
  const all = list.map(a => a.names.map(n => spellings(p, n)));
  for (let level = 0; level < 5; level++) list.forEach((a, i) => all[i].forEach((sp, j) => {
    const k = sp[level]; if (!k) return;
    if (!keys.has(k)) keys.set(k, a); else if (level === 0 && keys.get(k) !== a) clash.push(a.names[j] + ' / ' + keys.get(k).name);
  }));
  // points: 10, 30, 60, 85, 85, then the hand-picked ones
  const x = EXTRA[p.id], at = n => list.find(a => a.name === n) || clash.push('missing ' + n);
  list.forEach(a => a.tier = [0, 2, 3, 4, 4][a.tier]);
  x.clever.forEach(n => { at(n).tier = 1; }); Object.assign(at(x.gem[0]), { tier: 5, fact: x.gem[1] });
  return cache[p.id] = { list, keys, clash };
}
function dist(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return 99;
  let q = null, r = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const s = [i];
    for (let j = 1; j <= b.length; j++) {
      s[j] = Math.min(r[j] + 1, s[j - 1] + 1, r[j - 1] + (a[i - 1] !== b[j - 1]));
      if (q && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) s[j] = Math.min(s[j], q[j - 2] + 1);
    }
    q = r; r = s;
  }
  return r[b.length];
}
const singular = k => k.endsWith('ies') ? k.slice(0, -3) + 'y' : k.endsWith('es') ? k.slice(0, -2) : k.endsWith('s') ? k.slice(0, -1) : k;
// model numbers typed or listed as their own word: S24, A05s, 10e
const codes = s => norm(s).split(' ').filter(w => /^[a-z]?\d+[a-z]?$/.test(w));
const letters = k => [...k].sort().join('');
// Clear typos are fixed on the spot (sure, fixed). Shakier guesses come back with sure: false, for the player to confirm.
function find(p, text) {
  const { keys } = build(p), sp = spellings(p, text);
  for (const k of sp) if (keys.has(k)) return { a: keys.get(k), sure: true };
  for (const k of sp) for (const v of [singular(k), k + 's', k.endsWith('s') ? k.slice(0, -1) : k]) if (v.length > 2 && keys.has(v)) return { a: keys.get(v), sure: true };
  const nums = s => (s.match(/\d+/g) || []).join('-');
  let best = null, score = 99, tie = false, sure = false;
  for (const k of sp) for (const [key, a] of keys) {
    const L = Math.min(k.length, key.length), max = L >= 9 ? 2 : L >= 4 ? 1 : 0;
    if (!max || nums(k) !== nums(key) || (L === 4 && /\d/.test(k))) continue;
    // right letters, wrong order: ranks behind a single slip but ahead of two
    const mixed = L >= 5 && letters(k) === letters(key), d = dist(k, key, mixed ? 2 : max), rank = mixed && d === 2 ? 1.5 : d;
    if (d > (mixed ? 2 : max)) continue;
    if (rank < score) {
      best = a; score = rank; tie = false;
      // one letter out in a four-letter word is often another real word, and a different model number is never a typo
      sure = (mixed || d === 1 && (L >= 5 || letters(k) === letters(key))) && codes(text).every(c => key.includes(c)) && a.names.flatMap(codes).every(c => !key.includes(c) || k.includes(c));
    } else if (rank === score && best !== a) tie = true;
  }
  return tie || !best ? null : { a: best, sure, fixed: sure };
}
