// Two canvases: a tiny one scaled up for pixel art, and a sharp one for the ruler and the writing in the water.
const NAME = 'Galaxillion'; // the game's name, used everywhere except index.html's <title>
const TIERS = [
  { name: 'Plankton', pts: 10, col: '#bfe3f2', says: 'The answer everyone in the shop blurts out.' },
  { name: 'Too clever', pts: 15, col: '#ff9a4a', says: 'You thought it was obscure. So did everyone else.' },
  { name: 'Schooler', pts: 30, col: '#45cdf5', says: 'Solid. Swimming with the school.' },
  { name: 'Rare', pts: 60, col: '#ff5f63', says: 'Properly uncommon. Nice one.' },
  { name: 'Deep cut', pts: 85, col: '#c79bff', says: 'Hardly anyone goes down this far.' },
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
  let W, H, Z, w, hh, t = 0, last = 0, d = 0, from = 0, to = 0, s0 = 0, dur = 0, done = null, tier = -1, lines = false, view = 'home', sea = .55, col = '#fff', puff = [], rings = [], hit = new Set(), kx = null, ky = 0, flip = 1, vel = 0, was = 0, ang = 0, jolt = 0, joltAt = 0, quake = 0, flash = 0, guest = null, huh = 0, tock = null, dropY = 0;
  const rnd = s => { const x = Math.sin(s * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const STOPS = [[0, '#1f6296'], [90, '#1a5487'], [220, '#15406f'], [420, '#0f2c55'], [650, '#0a1d3d'], [1100, '#081630'], [2500, '#060f24'], [7200, '#040a18']].map(([m, c]) => [m, hex(c)]);
  const water = m => { m = Math.max(0, m); let i = STOPS.findIndex(s => s[0] > m); if (i < 0) return `rgb(${STOPS.at(-1)[1]})`; const [m0, c0] = STOPS[i - 1], [m1, c1] = STOPS[i], k = (m - m0) / (m1 - m0); return `rgb(${c0.map((v, j) => Math.round(v + (c1[j] - v) * k))})`; };
  const R = (x, y, ww, he, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(ww), Math.round(he)); };
  function sprite(i, x, y, c, f = 1, stripe) { const p = PAL(c), s = SPRITES[i], n = s[0].length; if (stripe) p.b = stripe; s.forEach((r, yy) => { for (let xx = 0; xx < n; xx++) { const ch = p[r[f > 0 ? xx : n - 1 - xx]]; if (ch) { g.fillStyle = ch; g.fillRect(Math.round(x) + xx, Math.round(y) + yy, 1, 1); } } }); }
  // one fish, bending from the tail: drawn a column at a time
  function swim(i, x, y, c, f = 1, k = 1, amp = 1.2, rate = 6) { const S = SPRITES[i], n = S[0].length; g.fillStyle = c; for (let q = 0; q < n; q++) { const o = still ? 0 : Math.sin(t * rate + q * .55) * amp * (1 - q / n) * k, X = Math.round(x + (f > 0 ? q : n - 1 - q) * k); for (let yy = 0; yy < S.length; yy++) if (S[yy][q] !== '.') g.fillRect(X, Math.round(y + yy * k + o), k, k); } }
  // the shrimp has its own little canvas, so it can turn to dive and stay blocky
  const kc = document.createElement('canvas'), kg = kc.getContext('2d'); kc.width = kc.height = 20;
  function shrimp(x, y, c, f, a, fast, k = 1, alpha = 1) {
    const p = PAL(c); kg.clearRect(0, 0, 20, 20);
    SPRITES[5].forEach((row, yy) => [...row].forEach((ch, xx) => { if (!p[ch]) return; let o = 0; if (!still) { if (ch === 'l' && yy >= 7) o = (Math.floor(t * (fast ? 18 : 7)) + (xx >> 1)) % 2; else if (yy >= 9) o = Math.round(Math.sin(t * (fast ? 16 : 4)) * (yy - 8) * .45); else if (ch === 'l' && yy < 3) o = Math.round(Math.sin(t * 3 + yy) * .8); } kg.fillStyle = p[ch]; kg.fillRect(2 + xx + o, 3 + yy, 1, 1); }));
    g.save(); g.imageSmoothingEnabled = false; g.globalAlpha = alpha; g.translate(Math.round(x), Math.round(y)); g.scale(f, 1); g.rotate(a); g.drawImage(kc, -10 * k, -10 * k, 20 * k, 20 * k); g.restore();
  }
  const spray = (n, x, y, c, sp, up, o = {}) => { for (let j = 0; j < n; j++) { const q = Math.random() * 6.283, v = sp * (.35 + Math.random() * .65); puff.push({ x, y, vx: Math.cos(q) * v, vy: Math.sin(q) * v - up, l: .5 + Math.random() * .7, c, s: Math.random() < .35 ? 1 : 2, ...o }); } };
  const ring = (x, y, c, v = 90, l = .7) => rings.push({ x, y, r: 3, v, l, L: l, c });
  function resize() { const k = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; Z = W < 700 ? 3 : 4; w = Math.ceil(W / Z); hh = Math.ceil(H / Z); a.width = w; a.height = hh; b.width = W * k; b.height = H * k; h.setTransform(k, 0, 0, k, 0, 0); }
  const spring = () => { const q = (performance.now() - joltAt) / 1000; return jolt && q < 1.4 ? jolt * Math.exp(-4.2 * q) * Math.sin(11 * q) : 0; };
  const anchor = () => H * (sea + (view === 'home' ? 0 : .14 * Math.min(1, d / 150))) - spring();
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
    [[.2, .3, 9], [.27, .34, 7]].forEach(([fx, fy, sp], i) => { const x = (fx * w + t * sp) % (w + 30) - 12, y = top * fy + Math.sin(t * .9 + i * 2) * 3, up = Math.sin(t * 7 + i * 2) > 0 ? -1 : 1; R(x, y, 2, 1, '#5b7fa6'); R(x - 2, y + up, 2, 1, '#5b7fa6'); R(x + 2, y + up, 2, 1, '#5b7fa6'); if (up < 0) { R(x - 3, y - 2, 1, 1, '#5b7fa6'); R(x + 4, y - 2, 1, 1, '#5b7fa6'); } });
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

  // the answer drops out from under its prompt and rides the depth line down. The prompt stays behind at the depth it was asked
  let gap = null;
  function fall(k) {
    const chip = document.getElementById('chip'), card = document.getElementById('left'); if (!chip) return;
    if (gap == null) gap = card ? Math.max(0, card.getBoundingClientRect().bottom + 34 - anchor()) : 0;
    const q = Math.min(1, k / .45), y = anchor() + gap * (1 - q * q * (3 - 2 * q));
    chip.style.transform = `translate(-50%,-50%) translate(${Math.sin(t * 2.2) * 7}px,${y}px) rotate(${Math.sin(t * 2.8) * 3}deg)`; dropY = y / Z;
    if (card) { card.style.transform = `translateY(${-(d - from) * PPM}px)`; card.style.opacity = Math.max(0, 1 - (d - from) / 110); }
  }
  // reaching the bottom of a sink: the rarer the catch, the harder it lands
  function land() {
    const T = TIERS[tier]; if (!T) return; jolt = 10 + tier * 7; joltAt = performance.now(); quake = tier >= 3 ? .12 + tier * .06 : 0;
    const x = mid() / Z, y = anchor() / Z; ring(x, y, T.col, 60 + tier * 26, .55 + tier * .09); if (tier >= 3) ring(x, y, '#ffffff', 40 + tier * 20, .5); spray(10 + tier * 12, x, y, T.col, 40 + tier * 16, 10, { g: 26 });
    if (tier >= 4) guest = { at: t, i: tier, c: T.col, f: Math.random() < .5 ? 1 : -1 };
    if (tier === 5) { flash = 1; for (let j = 0; j < 70; j++) puff.push({ x: Math.random() * w, y: -Math.random() * hh * .7, vx: (Math.random() - .5) * 8, vy: 34 + Math.random() * 40, l: 2 + Math.random() * 1.6, c: j % 3 ? '#ffd25a' : '#fff3a8', s: j % 4 ? 1 : 2, z: 1 }); }
  }
  function frame(ms) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (ms - last) / 1000 || 0); last = ms; t += still ? dt * .15 : dt;
    sea += ((view === 'home' ? .56 : view === 'end' ? .4 : .24) - sea) * (still ? 1 : 1 - Math.exp(-dt * 4));
    if (dur) { const k = Math.max(0, Math.min(1, (ms - s0) / dur)), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2; d = from + (to - from) * e; fall(k);
      TIERS.forEach((T, i) => { const m = from + T.pts * 10; if (d >= m - 1 && i <= tier && !hit.has(i)) { hit.add(i); const y = yOf(m) / Z; for (let j = 0; j < 22; j++) puff.push({ x: mid() / Z + (j - 10.5) * 3, y, vx: (j - 10.5) * 6, vy: -10 - rnd(j) * 26, l: .5 + rnd(j + 5) * .5, c: T.col, s: 2, w: 1 }); ring(kx, y, T.col, 70, .5); if (i < tier) tock?.(i); } });
      if (Math.random() < dt * 45) puff.push({ x: kx + (Math.random() - .5) * 8, y: ky - 8, vx: (Math.random() - .5) * 10, vy: -12, l: .9, c: '#d8f1ffaa', s: Math.random() < .5 ? 1 : 2, w: .55 });
      if (k === 1) { dur = 0; land(); const f = done; done = null; f?.(); } }
    vel += ((dt ? Math.max(0, d - was) / dt : 0) - vel) * (1 - Math.exp(-dt * 14)); was = d;
    const top = yOf(0) / Z;
    g.clearRect(0, 0, w, hh);
    // water, in steps
    const y0 = Math.max(0, Math.floor(top)), step = m => Math.floor(m / 45) * 45;
    for (let y = y0; y < hh;) { const m = Math.max(0, d + (y * Z - anchor()) / PPM), nx = step(m) + 45, y1 = Math.min(hh, Math.max(y + 1, Math.ceil(yOf(nx) / Z))); R(0, y, w, y1 - y, water(step(m))); if (y > y0) for (let x = (y & 1); x < w; x += 2) R(x, y - 1, 1, 1, water(step(m))); y = y1; }
    if (top > -hh * .8) for (let i = 0; i < 5; i++) { const x = w * (.12 + i * .2) + Math.sin(t * .3 + i) * 6; g.fillStyle = `rgba(191,230,255,${.06 + Math.sin(t * .7 + i * 1.9) * .025})`; g.beginPath(); g.moveTo(x, top); g.lineTo(x + 14, top); g.lineTo(x + 50, top + hh); g.lineTo(x - 26, top + hh); g.fill(); }
    // things that sank
    for (let i = Math.max(0, Math.floor((d - 400) / 170)); i < Math.min(42, (d + H / PPM) / 170 + 1); i++) { const m = 210 + i * 170, y = yOf(m) / Z; if (y < -5 || y > hh + 70) continue; const left = i % 2, room = Math.max(0, (W - 760) / 2 / Z), x = left ? Math.max(-6, room - 34 - rnd(i) * 26) : w - Math.max(24, room - 4 - rnd(i) * 26); THINGS[KINDS[(i * 5 + (i >> 2)) % KINDS.length]](x, y, m < 500 ? '#0b2348' : '#122446'); }
    // little shoals, then bigger things further down
    for (let i = 0; i < 5; i++) { const dir = i % 2 ? 1 : -1, sp = 6 + rnd(i) * 7, span = w + 90, X = ((rnd(i + 3) * span + dir * t * sp) % span + span) % span - 50, Y = ((rnd(i + 7) * hh * 1.3 - d * PPM / Z * .6) % (hh * 1.3) + hh * 1.3) % (hh * 1.3), c = d > 600 ? '#10244a' : '#0a1f40'; for (let q = 0; q < 1 + i % 3; q++) { const y = Y + (q % 2 ? 9 : 0) + q * 3 + Math.sin(t * .9 + i + q) * 2; if (y > top + 10) swim(2, X - dir * q * 17, y, c, dir, 1, 1.4, 7 + rnd(i + q) * 3); } }
    for (let i = 0; i < 15; i++) { const m = 640 + i * 430, y = yOf(m) / Z; if (y < -40 || y > hh + 40) continue; const dir = i % 2 ? 1 : -1, span = w + 80, x = ((rnd(i + 31) * span + dir * t * (3 + rnd(i) * 3)) % span + span) % span - 40; if (i % 3 === 1) swim(3, x, y + Math.sin(t * 1.1 + i) * 5, '#142a54', dir, 2, .6, 3); else { swim(4, x, y + Math.sin(t * .8 + i) * 3, '#13274e', dir, 2, 1, 3); const lx = x + (dir > 0 ? 22 : 8), ly = y + 4 + Math.sin(t * .8 + i) * 3, on = .5 + Math.sin(t * 2.3 + i * 2) * .3; g.fillStyle = `rgba(255,243,168,${on * .09})`; [[5, 2], [4, 4], [2, 5]].forEach(([p, q]) => g.fillRect(Math.round(lx) + 1 - p, Math.round(ly) + 1 - q, p * 2 + 1, q * 2 + 1)); g.fillStyle = `rgba(255,243,168,${on})`; g.fillRect(Math.round(lx), Math.round(ly), 3, 3); } }
    for (let i = 0; i < 60; i++) { const x = (rnd(i) * w + Math.sin(t * .4 + i) * 3), y = ((rnd(i + 90) * hh - d * PPM / Z + t * (still ? 0 : 1.5)) % hh + hh) % hh; if (y > top + 2) { const glow = d > 900 && i % 6 === 0; R(x, y, 1, 1 + Math.min(16, vel * .022 * (1 + i % 3 * .4)), glow ? `rgba(79,220,255,${.35 + Math.sin(t * 1.7 + i) * .35})` : i % 4 ? '#ffffff30' : '#ffffff66'); } }
    if (vel > 60) for (let i = 0; i < 18; i++) { const L = Math.min(38, vel * .05) * (.5 + rnd(i + 40)), span = hh + 60, y = ((rnd(i + 60) * span - d * PPM / Z * 1.7) % span + span) % span - 40; if (y > top + 2) R(rnd(i + 20) * w, y, 1, L, `rgba(191,230,255,${Math.min(.3, vel / 2400)})`); }
    let sign = null;
    if (top > 0) { sky(top); for (let x = 0; x < w; x += 2) { const y = top + Math.round(Math.sin(x * .05 + t * 1.2) * 1.4); R(x, y - 1, 2, 4, '#1f6296'); R(x, y - 1, 2, 1, Math.sin(x * .21 - t * 2.1) > .55 ? '#ffffff' : '#8fd4ee'); if (Math.sin(x * .13 + t * 1.6) > .8) R(x, y + 4 + Math.round(Math.sin(x * .3 + t)), 2, 1, '#4f97c0'); } sign = shop(top); }
    if (view !== 'end' && to >= 0) { const f = yOf(7000) / Z; if (f < hh + 10) { R(0, f, w, hh, '#0a1428'); for (let x = 0; x < w; x += 6) R(x, f - rnd(x) * 4, 6, 5, '#0a1428'); } }
    // the krill
    if (view !== 'end') {
      const wide = W >= 700, tx = view === 'home' ? w * (wide ? .5 : .78) + (wide ? 66 : 0) : dur ? w / 2 + Math.cos(t * 1.7) * (wide ? 38 : 30) : w * .5 - (wide ? 100 : w * .34) + Math.sin(t * .5) * 10;
      const ty = view === 'home' ? top + (wide ? 22 : 12) : dur ? dropY - 15 + Math.sin(t * 3.4) * 4 : hh * (wide ? .72 : .84) + Math.sin(t * .8) * 5, ox = kx ?? tx;
      if (kx == null) { kx = tx; ky = ty; } kx += (tx - kx) * (1 - Math.exp(-dt * 3)); ky += (ty - ky) * (1 - Math.exp(-dt * 3)); if (Math.abs(kx - ox) > .12) flip = kx > ox ? 1 : -1;
      ang += ((dur ? 1.45 : Math.max(-.5, Math.min(.5, (ty - ky) * .02))) - ang) * (1 - Math.exp(-dt * 8)); huh = Math.max(0, huh - dt);
      shrimp(kx + (huh ? Math.sin(huh * 55) * 3 : 0), ky + (still ? 0 : Math.sin(t * 3)), '#ff6a5c', flip, ang, dur || huh);
      for (let i = 0; i < 3; i++) { const k = (t * .3 + i / 3) % 1; if (ky - 8 - k * 30 > top) R(kx + 6 * flip + Math.sin(t * 2 + i) * 2, ky - 8 - k * 30, 2, 2, '#d8f1ff99'); }
    }
    if (guest) { const q = (t - guest.at) / 5.5, x = guest.f > 0 ? -50 + q * (w + 100) : w + 50 - q * (w + 100), y = hh * .83 + Math.sin(t * 1.4) * 4; if (q > 1 || view !== 'dive') guest = null; else if (guest.i === 5) shrimp(x, y, '#ffd25a', guest.f, Math.sin(t * 2) * .12, false, 3, .45); else { g.globalAlpha = .35; swim(4, x - 24, y - 18, guest.c, guest.f, 3, 1, 5); g.globalAlpha = 1; } }
    const lift = vel * PPM / Z;
    puff = puff.filter(p => (p.l -= dt) > 0).slice(-260); puff.forEach(p => { p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += (p.vy - (p.w ? lift * p.w : 0)) * dt; if (p.z && Math.sin(t * 9 + p.x) < -.4) return; g.globalAlpha = Math.min(1, p.l * 2.5); R(p.x, p.y, p.s || 2, p.s || 2, p.c); });
    rings = rings.filter(p => (p.l -= dt) > 0); rings.forEach(p => { p.r += p.v * dt * (p.l / p.L + .2); p.y -= lift * dt * .5; g.globalAlpha = p.l / p.L; const n = Math.min(72, 14 + Math.round(p.r)); for (let i = 0; i < n; i++) R(p.x + Math.cos(i / n * 6.283) * p.r, p.y + Math.sin(i / n * 6.283) * p.r * .62, 2, 2, p.c); }); g.globalAlpha = 1;
    if (flash) { flash = Math.max(0, flash - dt * 1.8); g.globalCompositeOperation = 'lighter'; R(0, 0, w, hh, `rgba(190,140,30,${flash * .75})`); g.globalCompositeOperation = 'source-over'; }
    if (quake || a.style.transform) { quake = Math.max(0, quake - dt); a.style.transform = b.style.transform = quake ? `translate(${Math.round(Math.sin(t * 71) * quake * 16)}px,${Math.round(Math.cos(t * 83) * quake * 12)}px)` : ''; }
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
    F(20); h.fillStyle = '#a9c3e8b0'; NOTES.forEach(([m, s], i) => { const y = yOf(m); if (y < 110 || y > H - 20) return; if (!dur) return; if (!wide && TIERS.some(T => Math.abs(yOf(from + T.pts * 10) - y - 4) < 26) || (!wide && Math.abs(y - dropY * Z) < 46)) return; const L = i % 2 === 0; if (!wide) { h.textAlign = 'center'; h.fillText(s, W / 2, y); return; } h.textAlign = L ? 'left' : 'right'; const x = L ? W / 2 - 440 : rx - 84; h.fillText(s, x, y); });
    // tier lines you fall past
    if (dur || lines) {
      const x0 = Math.max(12, W / 2 - 400), x1 = Math.min(rx - 80, W / 2 + 400), sy = yOf(from);
      if (from > 0 && sy > 90) { h.fillStyle = h.strokeStyle = '#ff5588'; h.globalAlpha = Math.max(0, Math.min(1, (sy - 90) / 60)) * .85; h.beginPath(); h.moveTo(x0, sy); h.lineTo(x1, sy); h.stroke(); F(19); h.textAlign = 'left'; h.fillText(`STARTED FROM ${from.toLocaleString()}m`, x0, sy - 6); }
      TIERS.forEach((T, i) => { const m = from + T.pts * 10, y = yOf(m), past = hit.has(i); if (y < 100 || y > H + 10) return; h.globalAlpha = past ? 1 : .5; h.strokeStyle = h.fillStyle = past ? T.col : '#a9c3e8'; h.lineWidth = past ? 3 : 2; h.setLineDash([4, 4]); h.beginPath(); h.moveTo(x0, y); h.lineTo(x1, y); h.stroke(); h.setLineDash([]); h.lineWidth = 2; F(21); h.textAlign = 'right'; h.fillText(`${T.name.toUpperCase()} · ${T.pts}`, x1, y - 6); }); h.globalAlpha = 1;
    }
  }
  addEventListener('resize', resize); resize(); requestAnimationFrame(frame);
  return {
    view(v) {
      if (view === 'home' && v === 'dive' && !still && kx != null) { const y = yOf(0) / Z; spray(34, kx, y, '#d8f1ff', 46, 42, { g: 120 }); ring(kx, y + 2, '#ffffff', 60, .6); jolt = 14; joltAt = performance.now(); }
      view = v; if (v !== 'dive') { dur = 0; done = null; }
    },
    no() { if (!still) huh = .35; },
    at(m) { d = from = to = was = m; dur = 0; },
    depth: () => d,
    sink(m, T, cb, tick) { tock = tick; from = d; to = m; tier = T; hit = new Set(); done = cb; if (still || document.hidden) { d = m; done = null; cb(); return; } s0 = performance.now(); dur = 2000 + (to - from) * 1.1; gap = null; },
  };
})();
