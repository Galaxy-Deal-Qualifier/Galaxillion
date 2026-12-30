// Questions and answers come from a Google Sheet, so an edit there reaches the game without a new version of the page.
// If the sheet can't be read, the last copy this browser saw is used, and failing that the one in prompts.js.
const SHEET = (() => {
  const URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRYa1doPp4Df8E-T9vObZ5p9GOx34PcxysAwvy-cekFZb3ZCGEzBSAL9xowtpLkg3JesWQLcztvpFnf/pub?gid=777&single=true&output=csv', KEEP = 'galaxillion-sheet';
  // the first set of questions, in the fixed order the daily dive is dealt from
  const BASE = new Map([["A series", "a-series"], ["Accessories", "accessory"], ["Galaxy AI", "ai"], ["Android nicknames", "android"], ["Home appliances", "appliance"], ["Samsung apps", "apps"], ["Bixby", "bixby"], ["Broken phones", "break"], ["Earbuds", "buds"], ["Camera modes", "camera"], ["Repair emails", "chain"], ["Price drops", "cheaper"], ["Closing jobs", "closing"], ["Team-ups", "collab"], ["Phone colours", "colour"], ["Computers", "computer"], ["Customer questions", "customerq"], ["Back room", "desk"], ["Team dreads", "dread"], ["End-of-day report", "eod"], ["Store calendar", "events"], ["Late excuses", "excuse"], ["Store floor", "floor"], ["Foldables", "fold"], ["Lost features", "gone"], ["Good Lock", "goodlock"], ["Samsung empire", "group"], ["Abbreviations", "jargon"], ["Centre memos", "memo"], ["Milkrun", "milkrun"], ["Not a phone", "not-phone"], ["Galaxy Note", "note"], ["Officeworks order", "officeworks"], ["Other phones", "oldphone"], ["Software versions", "oneui"], ["Ways to pay", "payment"], ["Galaxy over iPhone", "pitch"], ["Price comparisons", "pricecheck"], ["Trade-in brands", "rivals"], ["Retail jobs", "roles"], ["S series", "s-series"], ["Settings menu", "settings"], ["Spec sheet", "spec"], ["S Pen", "spen"], ["Stocktake", "stocktake"], ["Samsung stores", "stores"], ["Tablets", "tab"], ["Watch tracking", "track"], ["TVs", "tvs"], ["Walk-in reasons", "walkin"], ["Watches", "watch"]]);
  const OPENED = ['buds', 'memo', 'payment', 'spen', 'eod', 'walkin', 'apps', 'desk', 'cheaper', 'bixby', 'gone', 'collab', 'watch', 'note']; // dealt to dives 1 and 2
  const PTS = [10, 15, 30, 60, 85, 100], first = { P: [...PROMPTS], E: { ...EXTRA } }, from = {};
  let free = () => true, got = 0, job = null;
  function csv(s) {
    const rows = [[]]; let c = '', q = false;
    for (let i = 0; i < s.length; i++) {
      const x = s[i]; if (q) { if (x !== '"') c += x; else if (s[i + 1] === '"') { c += x; i++; } else q = false; continue; }
      if (x === '"') q = true; else if (x === ',') { rows.at(-1).push(c); c = ''; } else if (x === '\n') { rows.at(-1).push(c); c = ''; rows.push([]); } else if (x !== '\r') c += x;
    }
    rows.at(-1).push(c); return rows.map(r => r.map(v => v.replace(/\u00a0/g, ' ').trim()));
  }
  const dive = s => { let m = s.match(/^(\d{4})-(\d\d?)-(\d\d?)$/), d = m && [m[1], m[2], m[3]]; if (!d && (m = s.match(/^(\d\d?)\/(\d\d?)\/(\d{4})$/))) d = [m[3], m[2], m[1]]; return d ? Math.round((Date.UTC(d[0], d[1] - 1, d[2]) - Date.UTC(2026, 11, 30)) / 864e5) + 1 : null; };
  function read(text) {
    const [h, ...rows] = csv(text); if (h?.[0] !== 'Question' || h[1] !== 'Points' || h[2] !== 'Answer' || h[5] !== 'Short name') return null;
    const by = new Map(), P = [], E = {}, F = {}, used = new Set();
    for (const r of rows) { const t = PTS.indexOf(+r[1]); if (r[0] && r[2] && t >= 0) (by.get(r[0]) || by.set(r[0], []).get(r[0])).push({ t, names: [r[2], ...(r[3] || '').split(',').map(x => x.trim()).filter(Boolean)] }); }
    for (const r of rows) {
      const [name, q, group, hint, fact, skip, date] = r.slice(5); if (!name || used.has(name)) continue; used.add(name);
      const id = BASE.get(name) || 'new-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), seen = new Set(), l = (by.get(name) || []).filter(a => !seen.has(a.names[0]) && seen.add(a.names[0]));
      F[id] = BASE.has(name) ? (date ? 1 : null) : dive(date || '');
      if (!q || l.length < 7) { const p = first.P.find(p => p.id === id); if (p) { P.push(p); E[id] = first.E[id]; } continue; } // half written: keep the built-in one
      let gem = null; const t = [[], [], [], [], []], clever = [];
      for (const a of l) { if (a.t === 5 && !gem) { gem = a.names[0]; t[4].push(a.names); } else { if (a.t === 1) clever.push(a.names[0]); t[[0, 1, 1, 2, 3, 3][a.t]].push(a.names); } }
      P.push({ id, pack: Object.keys(PACKS).find(k => PACKS[k] === group) || 'store', q, hint, strip: skip ? skip.toLowerCase().split(/[\s,]+/).filter(Boolean) : undefined, t }); E[id] = { clever, gem: [gem, fact || ''] };
    }
    return P.length >= 7 ? { P, E, F } : null;
  }
  function use(x) { PROMPTS.splice(0, PROMPTS.length, ...x.P); for (const o of [EXTRA, cache, from]) for (const k in o) delete o[k]; Object.assign(EXTRA, x.E); Object.assign(from, x.F); }
  BASE.forEach(id => from[id] = 1);
  let old = null; try { old = localStorage.getItem(KEEP); const x = URL && old && read(old); if (x) use(x); } catch {}
  function load() {
    if (!URL || job || Date.now() - got < 18e4) return;
    job = (async () => {
      try {
        const r = await fetch(URL, { signal: AbortSignal.timeout(8000), cache: 'no-cache' }), s = r.ok ? await r.text() : '', x = read(s); if (!x) return;
        got = Date.now(); if (s === old) return; try { localStorage.setItem(KEEP, s); } catch {}
        if (free()) { use(x); old = s; } // never swap questions during a dive
      } catch {} finally { job = null; }
    })();
  }
  const inDaily = (id, n) => from[id] != null && from[id] <= n && PROMPTS.some(p => p.id === id);
  return {
    read, load, start(f) { free = f; load(); }, busy: () => !!job, wait: () => Promise.race([job, new Promise(r => setTimeout(r, 3500))]),
    due: id => from[id] != null, // it has a place in the daily dives, now or later
    pool: n => [...BASE.values(), ...Object.keys(from).filter(id => id.startsWith('new-') && inDaily(id, n)).sort()],
    // mix is the week's shuffle. From dive 3 on, every dive has all four groups in it; dives 1 and 2 keep the plain deal they opened with
    fit(mix, at, start, n) {
      const ok = id => inDaily(id, n), fresh = n === start ? [] : Object.keys(from).filter(id => id.startsWith('new-') && from[id] === n && ok(id)).sort().slice(0, 7), more = l => mix.filter(id => ok(id) && !l.includes(id) && !fresh.includes(id));
      if (n < 3) { const left = mix.slice(49).filter(ok), out = mix.slice(0, 49).map(id => ok(id) ? id : left.shift()).slice(at, at + 7), m = more(out); return [...out.map(id => id || m.shift()).filter(Boolean).slice(0, 7 - fresh.length), ...fresh]; }
      const group = id => (PROMPTS.find(p => p.id === id) || first.P.find(p => p.id === id))?.pack, days = start === 1 ? 5 : 7, day = start === 1 ? n - 3 : n - start, count = {};
      // Each group gets one seat a day before anything else is seated. Laid out group by group and dealt round the days, each day then gets some of each
      const left = mix.filter(id => group(id) && !(start === 1 && OPENED.includes(id))), extra = new Set(left.filter(id => (count[group(id)] = (count[group(id)] || 0) + 1) > days));
      const seats = [...left.filter(id => !extra.has(id)), ...extra].slice(0, days * 7), packs = Object.keys(PACKS), rank = id => packs.indexOf(group(id)) * 1e3 + mix.indexOf(id);
      const grid = [...seats].sort((a, b) => rank(a) - rank(b)), spare = left.filter(id => !seats.includes(id) && ok(id));
      // a question taken out midweek leaves its seat to a spare from the same group, and nobody else moves
      const swap = new Map(); for (const id of grid) if (!ok(id)) { const i = spare.findIndex(x => group(x) === group(id)); swap.set(id, i < 0 ? null : spare.splice(i, 1)[0]); }
      const mine = grid.filter((_, i) => i % days === day).sort((a, b) => mix.indexOf(a) - mix.indexOf(b)).map(id => swap.has(id) ? swap.get(id) : id), m = more([...grid, ...swap.values()]);
      let out = mine.map(id => id || m.shift()).filter(Boolean); if (out.length < 7) out.push(...more(out).slice(0, 7 - out.length));
      // a question that starts partway through a week takes a place on its start day from a group that can spare one
      const has = new Set(fresh.map(group)), twice = new Set(out.filter(id => has.has(group(id)) || !has.add(group(id)))), keep = new Set([...out.filter(id => !twice.has(id)), ...twice].slice(0, 7 - fresh.length));
      return [...out.filter(id => keep.has(id)), ...fresh];
    },
  };
})();
