// Two canvases: a tiny one scaled up for pixel art, and a sharp one for the ruler and the writing in the water.
const NAME = 'Galaxillion'; // the game's name, used everywhere except index.html's <title>
const TIERS = [
  { name: 'Plankton', pts: 10, col: '#bfe3f2', says: 'The answer everyone in the shop blurts out.' },
  { name: 'Too clever', pts: 15, col: '#c79bff', says: 'You thought it was obscure. So did everyone else.' },
  { name: 'Schooler', pts: 30, col: '#45cdf5', says: 'Solid. Swimming with the school.' },
  { name: 'Rare', pts: 60, col: '#ff5f63', says: 'Properly uncommon. Nice one.' },
  { name: 'Deep cut', pts: 85, col: '#ff9a4a', says: 'Hardly anyone goes down this far.' },
  { name: 'One in a ' + NAME, pts: 100, col: '#ffd25a', says: '' },
];
// Pixel sprites. a body, l light, b stripe, w white, k black, y glow.
const SPRITES = [
  ['..a.....a...', '.aaa.a.aaa..', '..a.aaa.a...', '..a..a....a.', '.......a.aaa', '.a..a.aaa.a.', 'aaa....a....', '.a..........'],
  ['........kkk.....', '......kkkkkkk...', '.......aakaa.y..', 'a...aaaaaaaa.y..', 'aa.aaaawwwwww...', 'aaaaaaawkwwkw...', 'aa.aaaawwwwww...', 'a...aaaaaaaa....', '......aaaa......'],
  ['......aaaa......', 'a...aaallaaa....', 'aa.aaaaaaaakaa..', 'aaaaaalalaaaaaa.', 'aa.aaaaaaaaaa...', 'a...aaaaaaaa....', '......aaaa......'],
  ['.....aa.....', '....alaa....', '...alaaaa...', '..aaaaaaaa..', '...aaaaaa...', '....aaaa....', '...awaawa...', '...akaaka...', '...aaaaaa...', '..a.aa.a.a..', '..a.a.a..a..', '.a..a.a.a...', '.a.a..a..a..', '...a...a....'],
  ['......llll......', '.....l....ll....', '....l......yy...', '....aaaaa..yy...', '..aaallaaaa.....', 'a.aaaaaaawkaa...', 'aaaaaaaaakkaaw..', 'aaaaaaaaaaakkk..', 'aaaaaaaaakkkkw..', 'a.aaaaaaawww....', '..aaaaaaaaaaa...', '....aaaaaaa.....'],
  ['..........l...l.', '.......l...l..l.', '........lll.ll..', '....aaaaaaal....', '...aabaabakaa...', '..aabaabaaaaall.', '..abaabaabaa....', '.aab.l.l.l.l....', '.aa..l.l.l......', '.aab............', '..aaa.a.........', '...aabaa........', '.....aa.a.......'],
];
const PAL = c => ({ a: c, l: '#ffffffcc', b: '#1c3bd6', w: '#ffffff', k: '#050b1a', y: '#fff3a8' });
function spriteURL(i, col) { const s = SPRITES[i], n = 16, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), p = PAL(col), ox = (n - s[0].length) >> 1, oy = (n - s.length) >> 1; s.forEach((r, y) => [...r].forEach((ch, x) => { if (p[ch]) { g.fillStyle = p[ch]; g.fillRect(x + ox, y + oy, 1, 1); } })); return c.toDataURL(); }
const ART = TIERS.map((t, i) => spriteURL(i, t.col));

const scene = (() => {
  const a = document.getElementById('px'), b = document.getElementById('tx'), g = a.getContext('2d'), h = b.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches, PPM = 2;
  let W, H, Z, w, hh, t = 0, last = 0, d = 0, from = 0, to = 0, s0 = 0, dur = 0, done = null, tier = -1, lines = false, view = 'home', sea = .55, col = '#fff', puff = [], hit = new Set(), kx = null, ky = 0, flip = 1;
  const rnd = s => { const x = Math.sin(s * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const STOPS = [[0, '#1f6296'], [90, '#1a5487'], [220, '#15406f'], [420, '#0f2c55'], [650, '#0a1d3d'], [1100, '#081630'], [2500, '#060f24'], [7200, '#040a18']].map(([m, c]) => [m, hex(c)]);
  const water = m => { m = Math.max(0, m); let i = STOPS.findIndex(s => s[0] > m); if (i < 0) return `rgb(${STOPS.at(-1)[1]})`; const [m0, c0] = STOPS[i - 1], [m1, c1] = STOPS[i], k = (m - m0) / (m1 - m0); return `rgb(${c0.map((v, j) => Math.round(v + (c1[j] - v) * k))})`; };
  const R = (x, y, ww, he, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(ww), Math.round(he)); };
  function sprite(i, x, y, c, f = 1, stripe) { const p = PAL(c), s = SPRITES[i], n = s[0].length; if (stripe) p.b = stripe; s.forEach((r, yy) => { for (let xx = 0; xx < n; xx++) { const ch = p[r[f > 0 ? xx : n - 1 - xx]]; if (ch) { g.fillStyle = ch; g.fillRect(Math.round(x) + xx, Math.round(y) + yy, 1, 1); } } }); }
  function resize() { const k = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; Z = W < 700 ? 3 : 4; w = Math.ceil(W / Z); hh = Math.ceil(H / Z); a.width = w; a.height = hh; b.width = W * k; b.height = H * k; h.setTransform(k, 0, 0, k, 0, 0); }
  const anchor = () => H * (sea + (view === 'home' ? 0 : .14 * Math.min(1, d / 150)));
  const yOf = m => anchor() + (m - d) * PPM;
  const mid = () => W / 2;

  // Notes in the margins on the way down.
  const NOTES = [
    [12, 'IP68 stopped covering you a while ago'], [58, 'light begins to fade'], [100, 'Galaxy Watch Ultra is rated to about here'], [170, 'one bar of signal'], [240, 'no bars of signal'], [332, 'deepest scuba dive ever, 332m'],
    [430, 'somebody\'s left Bud, just the left one'], [540, 'the stockroom, probably'], [660, 'lost S Pens drift down here'], [828, 'one Burj Khalifa deep. Samsung helped build it'], [1000, 'THE CLEARANCE ZONE'], [1160, 'customers who said they\'d be back tomorrow'], [1340, 'the good roster'],
    [1520, 'a Note 7, still warm'], [1700, 'unread team chat messages'], [1900, 'the missing half of the stocktake'], [2100, 'giant squid territory'], [2300, 'gift cards nobody redeemed'], [2550, 'the charger that used to come in the box'], [2800, 'headphone jacks come here to retire'], [3000, 'THE MIDNIGHT ZONE. all demo units asleep'], [3250, 'it is 2 degrees and utterly black'],
    [3500, 'a trolley from Coles, somehow'], [3800, 'the Titanic rests here, 3,800m'], [4000, 'THE ABYSSAL ZONE'], [4300, 'the one box cutter that still cuts'], [4600, 'Bixby can still hear you'], [4900, 'forgotten Samsung account passwords'], [5200, 'a customer asks if this is the Apple store'], [5500, 'deeper than any return policy'], [5800, 'the pen that was on the counter'], [6000, 'THE HADAL ZONE'], [6300, 'named for Hades. bit like Boxing Day'], [6600, 'the last fingerprint-free display'], [6990, 'the trench floor. a perfect dive ends here'],
  ];
  const blob = [[0, 3, 6, 2], [2, 1, 12, 4], [8, 0, 8, 3], [12, 2, 12, 4], [4, 4, 22, 2]];
  function sky(top) {
    const bands = ['#8fcdea', '#a3d7ef', '#b7e1f3', '#cbeaf6', '#def3f9', '#eef9fb']; bands.forEach((c, i) => R(0, top * i / 6, w, top / 6 + 2, c));
    const sx = w * .84, sy = hh * .07; R(sx - 10, sy - 6, 20, 12, '#ffe08a'); R(sx - 6, sy - 10, 12, 20, '#ffe08a'); R(sx - 8, sy - 8, 16, 16, '#ffe08a'); R(sx - 6, sy - 6, 9, 9, '#fff0b8');
    [[.02, .1, 2], [.3, .02, 1.6], [.6, .13, 2.2], [.86, .24, 1.7]].forEach(([fx, fy, k], i) => { const x = ((fx * w + t * (1 + i * .3)) % (w + 70)) - 55, y = fy * hh - (hh * .55 - top) * .6; blob.forEach(([bx, by, bw, bh]) => { R(x + bx * k, y + by * k + 1.5 * k, bw * k, bh * k, '#c9e2ee'); }); blob.forEach(([bx, by, bw, bh]) => R(x + bx * k, y + by * k, bw * k, bh * k, '#ffffff')); });
  }
  // the shop, on a barge
  function shop(y) {
    const x = Math.round(W < 700 ? w * .5 - 31 : Math.max(8, w * .5 - 145)), b0 = Math.round(y + (still ? 0 : Math.sin(t * 1.3) * 1.2)) - 3;
    R(x - 5, b0, 72, 3, '#3a4a70'); R(x - 3, b0 + 3, 68, 3, '#1b2747'); R(x, b0 + 6, 62, 2, '#121b36');
    R(x, b0 - 27, 62, 27, '#f4f7ff'); R(x + 58, b0 - 27, 4, 27, '#ccd6ec'); R(x - 2, b0 - 36, 66, 11, '#1c3bd6'); R(x - 2, b0 - 26, 66, 1, '#122a9e'); R(x + 60, b0 - 36, 4, 10, '#122a9e');
    R(x + 3, b0 - 22, 24, 18, '#0f1a33'); R(x + 35, b0 - 22, 20, 18, '#0f1a33'); R(x + 4, b0 - 21, 22, 16, '#bfe6f5'); R(x + 36, b0 - 21, 18, 16, '#bfe6f5');
    R(x + 28, b0 - 21, 6, 21, '#0f1a33'); R(x + 29, b0 - 20, 4, 20, '#8fc6dd'); R(x + 32, b0 - 11, 1, 3, '#0f1a33');
    [[6, '#ff5588'], [11, '#4fdcff'], [16, '#ffd25a'], [21, '#c79bff']].forEach(([o, c]) => { R(x + o, b0 - 14, 4, 7, '#050b1a'); R(x + o + 1, b0 - 13, 2, 5, c); }); R(x + 4, b0 - 7, 22, 2, '#b98a5a');
    R(x + 39, b0 - 18, 12, 8, '#050b1a'); R(x + 40, b0 - 17, 10, 6, '#1c3bd6'); R(x + 45, b0 - 16, 3, 3, '#ffd25a'); R(x + 44, b0 - 10, 2, 3, '#050b1a');
    R(x + 52, b0 - 48, 1, 12, '#1b2747'); const f = Math.round(Math.sin(t * 4)); R(x + 45, b0 - 48, 7, 5, '#ff5588'); R(x + 42, b0 - 47 + f, 4, 4, '#ff5588');
    return { x: (x + 31) * Z, y: (b0 - 29) * Z };
  }
  const THINGS = {
    weed: (x, y, c) => { for (let k = 0; k < 4; k++) for (let i = 0; i < 26 - k * 5; i++) R(x + k * 7 + Math.sin(i * .35 + k + t) * 2, y - i, 3, 1, c); },
    phone: (x, y, c) => { R(x, y - 26, 15, 26, c); R(x + 2, y - 23, 11, 20, '#0003'); R(x + 6, y - 25, 3, 1, '#0005'); },
    fridge: (x, y, c) => { R(x, y - 40, 24, 40, c); R(x, y - 24, 24, 1, '#0005'); R(x + 12, y - 40, 1, 16, '#0005'); R(x + 9, y - 34, 2, 7, '#0005'); R(x + 14, y - 34, 2, 7, '#0005'); R(x + 3, y - 14, 18, 1, '#0004'); },
    tv: (x, y, c) => { R(x, y - 26, 40, 22, c); R(x + 2, y - 24, 36, 18, '#0003'); R(x + 14, y - 4, 12, 4, c); },
    wash: (x, y, c) => { R(x, y - 28, 24, 28, c); R(x + 5, y - 19, 14, 14, '#0004'); R(x + 8, y - 16, 8, 8, '#0004'); R(x + 3, y - 26, 8, 3, '#0004'); },
    trolley: (x, y, c) => { R(x, y - 22, 4, 1, c); for (let i = 0; i < 6; i++) R(x + 4 + i * 4, y - 20 + i * .4, 1, 11, c); for (let i = 0; i < 4; i++) R(x + 3, y - 20 + i * 3.5, 24 - i, 1, c); R(x + 7, y - 6, 16, 1, c); R(x + 8, y - 4, 3, 3, c); R(x + 20, y - 4, 3, 3, c); },
    rock: (x, y, c) => { R(x, y - 50, 14, 50, c); R(x + 4, y - 66, 8, 20, c); R(x + 14, y - 34, 9, 34, c); R(x + 23, y - 16, 7, 16, c); R(x - 5, y - 24, 6, 24, c); },
  };
  const KINDS = Object.keys(THINGS);

  function frame(ms) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (ms - last) / 1000 || 0); last = ms; t += still ? dt * .15 : dt;
    sea += ((view === 'home' ? .56 : view === 'end' ? .4 : .24) - sea) * (still ? 1 : 1 - Math.exp(-dt * 4));
    if (dur) { const k = Math.min(1, (ms - s0) / dur), e = 1 - Math.pow(1 - k, 2.4); d = from + (to - from) * e;
      TIERS.forEach((T, i) => { const m = from + T.pts * 10; if (d >= m - 1 && i <= tier && !hit.has(i)) { hit.add(i); for (let j = 0; j < 14; j++) puff.push({ x: mid() / Z + (j - 7) * 2, y: yOf(m) / Z, vx: (j - 7) * 7, vy: -14 - rnd(j) * 22, l: .8, c: T.col }); } });
      if (k === 1) { dur = 0; const f = done; done = null; f?.(); } }
    const top = yOf(0) / Z;
    g.clearRect(0, 0, w, hh);
    // water, in steps
    const y0 = Math.max(0, Math.floor(top)), step = m => Math.floor(m / 45) * 45;
    for (let y = y0; y < hh;) { const m = Math.max(0, d + (y * Z - anchor()) / PPM), nx = step(m) + 45, y1 = Math.min(hh, Math.max(y + 1, Math.ceil(yOf(nx) / Z))); R(0, y, w, y1 - y, water(step(m))); if (y > y0) for (let x = (y & 1); x < w; x += 2) R(x, y - 1, 1, 1, water(step(m))); y = y1; }
    if (top > -hh * .8) for (let i = 0; i < 5; i++) { const x = w * (.12 + i * .2) + Math.sin(t * .3 + i) * 6; g.fillStyle = '#bfe6ff12'; g.beginPath(); g.moveTo(x, top); g.lineTo(x + 14, top); g.lineTo(x + 50, top + hh); g.lineTo(x - 26, top + hh); g.fill(); }
    // things that sank
    for (let i = Math.max(0, Math.floor((d - 400) / 170)); i < Math.min(42, (d + H / PPM) / 170 + 1); i++) { const m = 210 + i * 170, y = yOf(m) / Z; if (y < -5 || y > hh + 70) continue; const left = i % 2, room = Math.max(0, (W - 760) / 2 / Z), x = left ? Math.max(-6, room - 34 - rnd(i) * 26) : w - Math.max(24, room - 4 - rnd(i) * 26); THINGS[KINDS[(i * 5 + (i >> 2)) % KINDS.length]](x, y, m < 500 ? '#0b2348' : '#122446'); }
    for (let i = 0; i < 9; i++) { const dir = i % 2 ? 1 : -1, sp = 5 + rnd(i) * 7, x = ((rnd(i + 3) * (w + 40) + dir * t * sp) % (w + 40) + w + 40) % (w + 40) - 20, y = ((rnd(i + 7) * hh * 1.3 - d * PPM / Z * .6) % (hh * 1.3) + hh * 1.3) % (hh * 1.3); if (y < top + 8) continue; const c = d > 600 ? '#0f2142' : '#0a1f40'; SPRITES[2].forEach((r, yy) => { for (let q = 0; q < 16; q++) if (r[dir > 0 ? q : 15 - q] !== '.') R(x + q, y + yy, 1, 1, c); }); }
    for (let i = 0; i < 60; i++) { const x = (rnd(i) * w + Math.sin(t * .4 + i) * 3), y = ((rnd(i + 90) * hh - d * PPM / Z + t * (still ? 0 : 1.5)) % hh + hh) % hh; if (y > top + 2) R(x, y, 1, 1, i % 4 ? '#ffffff30' : '#ffffff66'); }
    let sign = null;
    if (top > 0) { sky(top); for (let x = 0; x < w; x += 2) { const y = top + Math.round(Math.sin(x * .05 + t * 1.2) * 1.4); R(x, y - 1, 2, 4, '#1f6296'); R(x, y - 1, 2, 1, '#8fd4ee'); } sign = shop(top); }
    if (view !== 'end' && to >= 0) { const f = yOf(7000) / Z; if (f < hh + 10) { R(0, f, w, hh, '#0a1428'); for (let x = 0; x < w; x += 6) R(x, f - rnd(x) * 4, 6, 5, '#0a1428'); } }
    // the krill
    if (view !== 'end') {
      const wide = W >= 700, tx = view === 'home' ? w * (wide ? .5 : .78) + (wide ? 66 : 0) : dur ? w / 2 + 34 : w * .5 - (wide ? 100 : w * .34) + Math.sin(t * .5) * 10;
      const ty = view === 'home' ? top + (wide ? 22 : 12) : dur ? hh * .44 : hh * (wide ? .72 : .84) + Math.sin(t * .8) * 5, ox = kx ?? tx;
      if (kx == null) { kx = tx; ky = ty; } kx += (tx - kx) * (1 - Math.exp(-dt * 3)); ky += (ty - ky) * (1 - Math.exp(-dt * 3)); if (Math.abs(kx - ox) > .12) flip = kx > ox ? 1 : -1;
      sprite(5, kx - 8, ky - 7 + (still ? 0 : Math.round(Math.sin(t * 3))), '#ff6a5c', flip);
      for (let i = 0; i < 3; i++) { const k = (t * .3 + i / 3) % 1; if (ky - 8 - k * 30 > top) R(kx + 6 * flip + Math.sin(t * 2 + i) * 2, ky - 8 - k * 30, 2, 2, '#d8f1ff99'); }
    }
    puff = puff.filter(p => (p.l -= dt) > 0); puff.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; R(p.x, p.y, 2, 2, p.c); });
    words(sign);
  }
  function words(sign) {
    h.clearRect(0, 0, W, H); const F = s => h.font = `${s}px VT323,ui-monospace,monospace`;
    if (sign) { F(W < 700 ? 19 : 25); h.textAlign = 'center'; h.fillStyle = '#fff'; h.fillText('Galaxillion', sign.x, sign.y); }
    if (view === 'home') { const y = H * .56 + 4 - (0.56 - sea) * H; h.fillStyle = '#040a1899'; h.fillRect(0, y + H * .1, W, H); return; }
    if (view === 'end') return;
    const wide = W >= 1000, rx = wide ? W / 2 + 450 : W - 16, S = yOf(0);
    // ruler
    h.strokeStyle = '#7fa0cf88'; h.lineWidth = 2; h.beginPath(); h.moveTo(rx, Math.max(-2, S)); h.lineTo(rx, H); h.stroke(); F(17); h.textAlign = 'right';
    for (let m = Math.max(0, Math.floor((d - H / PPM) / 20) * 20); yOf(m) < H; m += 20) { const y = yOf(m), big = m % 100 === 0; h.beginPath(); h.moveTo(rx, y); h.lineTo(rx - (big ? 14 : 6), y); h.stroke(); if (big && Math.abs(y - anchor()) > 18) { h.fillStyle = '#9db8de'; h.fillText(m.toLocaleString() + 'm', rx - 18, y + 5); } }
    const yy = anchor(); h.fillStyle = '#ff5588'; h.fillRect(rx - 24, yy - 1, 24, 2); h.beginPath(); h.moveTo(rx + 2, yy); h.lineTo(rx + 11, yy - 6); h.lineTo(rx + 11, yy + 6); h.fill(); h.fillText('YOU', rx - 28, yy + 5);
    // margin notes, only where there is a margin or while sinking
    F(20); h.fillStyle = '#a9c3e8b0'; NOTES.forEach(([m, s], i) => { const y = yOf(m); if (y < 110 || y > H - 20) return; if (!dur) return; const L = i % 2 === 0; if (!wide) { h.textAlign = 'center'; h.fillText(s, W / 2, y); return; } h.textAlign = L ? 'left' : 'right'; const x = L ? W / 2 - 440 : rx - 84; h.fillText(s, x, y); });
    // tier lines you fall past
    if (dur || lines) TIERS.forEach((T, i) => { const m = from + T.pts * 10, y = yOf(m); if (y < 100 || y > H + 10 || i > Math.max(tier, 0) + 1) return; const x0 = Math.max(12, W / 2 - 400), x1 = Math.min(rx - 80, W / 2 + 400); h.strokeStyle = h.fillStyle = T.col; h.setLineDash([4, 4]); h.beginPath(); h.moveTo(x0, y); h.lineTo(x1, y); h.stroke(); h.setLineDash([]); F(21); h.textAlign = 'right'; h.fillText(`${T.name.toUpperCase()} · ${T.pts}`, x1, y - 6); });
  }
  addEventListener('resize', resize); resize(); requestAnimationFrame(frame);
  return {
    view(v) { view = v; if (v !== 'dive') { dur = 0; done = null; } },
    at(m) { d = from = to = m; dur = 0; },
    depth: () => d,
    sink(m, T, cb) { from = d; to = m; tier = T; hit = new Set(); done = cb; if (still || document.hidden) { d = m; done = null; cb(); return; } s0 = performance.now(); dur = 1100 + (to - from) * 1.9; },
  };
})();
