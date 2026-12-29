// Two canvases: a tiny one scaled up for pixel art, and a sharp one for the ruler and the writing on the way down.
const NAME = 'Galaxillion'; // the game's name, used everywhere except index.html's <title>
const TIERS = [
  { name: 'Plankton', pts: 10, col: '#bfe3f2', says: 'The answer everyone in the shop blurts out.' },
  { name: 'Too clever', pts: 15, col: '#ff9a4a', says: 'You thought it was obscure. So did everyone else.' },
  { name: 'Schooler', pts: 30, col: '#45cdf5', says: 'Solid. Flying with the fleet.' },
  { name: 'Rare', pts: 60, col: '#ff5f63', says: 'Properly uncommon. Nice one.' },
  { name: 'Deep cut', pts: 85, col: '#c79bff', says: 'Hardly anyone drifts out this far.' },
  { name: 'One in a ' + NAME, pts: 100, col: '#ffd25a', says: '' },
];
// Pixel sprites. a body, l light, b stripe, w white, k black, y glow.
const SPRITES = [
  ['..a.....a...', '.aaa.a.aaa..', '..a.aaa.a...', '..a..a....a.', '.......a.aaa', '.a..a.aaa.a.', 'aaa....a....', '.a..........'],
  ['.......bbb......', '....bbbbbbbbby..', '......bbbbb..y..', '....aaaaaaaa.y..', '...aaaaaaaaaa...', '...wwwwaawwww...', '...wkkwwwwkkw...', '...wwwwaawwww...', '....aaaaaaaa....', '.....aakkaa.....', '......aaaa......', '....a..aa..a....', '....aaaaaaaa....', '......aaaa......'],
  ['....aaa.........', '...aaaa.........', '.y..aaaaaaaa....', 'yyy.aaaaaaaaaa..', '.yyaaaaaawwaaaa.', 'yyyaaaaaawkaaaaa', '.yyaaaaaawwaaaa.', 'yyy.aaaaaaaaaa..', '.y..aaaaaaaa....', '...aaaa.........', '....aaa.........'],
  ['.....aa.....', '....alaa....', '...alaaaa...', '..aaaaaaaa..', '...aaaaaa...', '....aaaa....', '...awaawa...', '...akaaka...', '...aaaaaa...', '..a.aa.a.a..', '..a.a.a..a..', '.a..a.a.a...', '.a.a..a..a..', '...a...a....'],
  ['......llll......', '.....lwwwwl.....', '....lwakkawl....', '....lwaaaawl....', '..aaaaaaaaaaaa..', '.aaaaaaaaaaaaaa.', 'aayaaayaayaaayaa', '.aaaaaaaaaaaaaa.', '...aaaaaaaaaa...', '.....y.yy.y.....', '....y..yy..y....', '...y...yy...y...'],
  // the krill in its spacesuit: s suit, d its shadow, g and G the backpack, h and v the helmet, j legs
  ['..............a..a', '.............a..a.', '..........hhhhh...', '.........hvvvvwh..', '...ggg..hvaaavvwh.', '..gGGgsshvaaakavh.', '..gGGsbsshvaaaavh.', '..gGssbssbhvaavh..', '..gssbssbssdhhh...', '...sbssbs.j.j.....', '..ssbsdj.j.j......', '..sbsd............', '..ssbs............', '...ssbsdaa........', '.....sssdaaa......', '.......d..aa......'],
  // only seen drifting past: a space whale, a small ship, a satellite
  ['......aaaaaaaa......', 'a...aaaaaaaaaaaaa...', 'aa.aaaaaaaaaaaaaaaa.', '.aaaaaaaaaaaaaaakaaa', 'aa.aaaaaaaaaaaaaaaaa', 'a...aaaaaaaaaaaaaaa.', '......aa.aa.aa.aa...', '.......aaaa.........', '........aa..........'],
  ['.aaa......', '..aaaaa...', 'aaaaakkaa.', '..aaaaa...', '.aaa......'],
  ['aaa..aa..aaa', 'a.a.aaaa.a.a', 'aaaaaakaaaaa', 'a.a.aaaa.a.a', 'aaa..aa..aaa', '......a.....', '.....aaa....'],
];
const PAL = c => ({ a: c, l: '#ffffffcc', b: '#1c3bd6', w: '#ffffff', k: '#050b1a', y: '#fff3a8', j: c, s: c === '#ffd25a' ? '#fff0bd' : '#f4f7ff', d: c === '#ffd25a' ? '#d9ac3f' : '#aeb9d8', g: '#8b96b8', G: '#5d6889', h: '#dff4ff', v: '#7fd0ff44' });
function spriteURL(i, col) { const s = SPRITES[i], n = Math.max(16, s[0].length), c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), p = PAL(col), ox = (n - s[0].length) >> 1, oy = (n - s.length) >> 1; s.forEach((r, y) => [...r].forEach((ch, x) => { if (p[ch]) { g.fillStyle = p[ch]; g.fillRect(x + ox, y + oy, 1, 1); } })); return c.toDataURL(); }
const ART = TIERS.map((t, i) => spriteURL(i, t.col));

const scene = (() => {
  const a = document.getElementById('px'), b = document.getElementById('tx'), g = a.getContext('2d'), h = b.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches, PPM = 2;
  let W, H, Z, w, hh, t = 0, last = 0, d = 0, from = 0, to = 0, s0 = 0, dur = 0, done = null, tier = -1, lines = false, view = 'home', sea = .55, col = '#fff', puff = [], rings = [], hit = new Set(), kx = null, ky = 0, flip = 1, vel = 0, was = 0, ang = 0, jolt = 0, joltAt = 0, quake = 0, flash = 0, guest = null, huh = 0, tock = null, dropY = 0;
  const rnd = s => { const x = Math.sin(s * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const STOPS = [[0, '#1b1146'], [120, '#211353'], [300, '#241658'], [600, '#181a54'], [1000, '#0e1f4a'], [1600, '#0b1d42'], [2200, '#1b1040'], [2900, '#2a0d38'], [3700, '#1f0b2e'], [4700, '#0f0a24'], [5800, '#080616'], [7200, '#030208']].map(([m, c]) => [m, hex(c)]);
  const space = m => { m = Math.max(0, m); let i = STOPS.findIndex(s => s[0] > m); if (i < 0) return `rgb(${STOPS.at(-1)[1]})`; const [m0, c0] = STOPS[i - 1], [m1, c1] = STOPS[i], k = (m - m0) / (m1 - m0); return `rgb(${c0.map((v, j) => Math.round(v + (c1[j] - v) * k))})`; };
  const R = (x, y, ww, he, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(ww), Math.round(he)); };
  function sprite(i, x, y, c, f = 1, k = 1) { const p = PAL(c), s = SPRITES[i], n = s[0].length; s.forEach((r, yy) => { for (let xx = 0; xx < n; xx++) { const ch = p[r[f > 0 ? xx : n - 1 - xx]]; if (ch) { g.fillStyle = ch; g.fillRect(Math.round(x) + xx * k, Math.round(y) + yy * k, k, k); } } }); }
  // one creature, bending from the tail: drawn a column at a time
  function swim(i, x, y, c, f = 1, k = 1, amp = 1.2, rate = 6) { const S = SPRITES[i], n = S[0].length; g.fillStyle = c; for (let q = 0; q < n; q++) { const o = still ? 0 : Math.sin(t * rate + q * .55) * amp * (1 - q / n) * k, X = Math.round(x + (f > 0 ? q : n - 1 - q) * k); for (let yy = 0; yy < S.length; yy++) if (S[yy][q] !== '.' && S[yy][q] !== 'k') g.fillRect(X, Math.round(y + yy * k + o), k, k); } }
  // the krill has its own little canvas, so it can turn to dive and stay blocky. Its jet fires out of the backpack
  const kc = document.createElement('canvas'), kg = kc.getContext('2d'); kc.width = kc.height = 32;
  function krill(x, y, c, f, a, fast, k = 1, alpha = 1) {
    const p = PAL(c); kg.clearRect(0, 0, 32, 32);
    for (let i = 0; i < 4; i++) { const l = (fast ? 7 : 2.4) + (still ? 0 : Math.sin(t * 31 + i * 2.1) * (fast ? 2.4 : 1.2)) - Math.abs(i - 1.5) * (fast ? 1.6 : .8); for (let q = 0; q < l; q++) { kg.fillStyle = q < l * .35 ? '#ffffff' : q < l * .7 ? '#ffd25a' : '#ff7a3a'; kg.fillRect(8 - q, 12 + i, 1, 1); } }
    SPRITES[5].forEach((row, yy) => [...row].forEach((ch, xx) => { if (!p[ch]) return; let o = 0; if (!still) { if (ch === 'j') o = (Math.floor(t * (fast ? 18 : 7)) + (xx >> 1)) % 2; else if (yy >= 11) o = Math.round(Math.sin(t * (fast ? 16 : 4)) * (yy - 10) * .4); else if (yy < 2) o = Math.round(Math.sin(t * 3 + yy) * .8); } kg.fillStyle = p[ch]; kg.fillRect(7 + xx + o, 7 + yy, 1, 1); }));
    g.save(); g.imageSmoothingEnabled = false; g.globalAlpha = alpha; g.translate(Math.round(x), Math.round(y)); g.scale(f, 1); g.rotate(a); g.drawImage(kc, -16 * k, -15 * k, 32 * k, 32 * k); g.restore();
  }
  const spray = (n, x, y, c, sp, up, o = {}) => { for (let j = 0; j < n; j++) { const q = Math.random() * 6.283, v = sp * (.35 + Math.random() * .65); puff.push({ x, y, vx: Math.cos(q) * v, vy: Math.sin(q) * v - up, l: .5 + Math.random() * .7, c, s: Math.random() < .35 ? 1 : 2, ...o }); } };
  const ring = (x, y, c, v = 90, l = .7) => rings.push({ x, y, r: 3, v, l, L: l, c });
  // ---- things painted once and reused: clouds of gas, planets, and the galaxy itself
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], dith = (x, y) => BAYER[(y & 3) * 4 + (x & 3)] / 16 - .5, paint = (ww, he, f) => { const c = document.createElement('canvas'); c.width = ww; c.height = he; f(c.getContext('2d')); return c; };
  const shade = (c, k) => `rgb(${hex(c).map(v => Math.min(255, Math.round(v * k)))})`;
  function noise(x, y, n, seed) { const u = x * n, v = y * n, i = Math.floor(u), j = Math.floor(v), e = q => q * q * (3 - 2 * q), a = e(u - i), b = e(v - j), q = (p, o) => rnd((p % n) + (o % n) * 57 + seed); return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }
  const NEB = [[3, '#c2389b', '#5b3ae0', 0, 900], [41, '#2f7fe0', '#1fb5a8', 1500, 1100], [77, '#d8423f', '#a02fb8', 3300, 1500]].map(([seed, c1, c2, at, wide]) => ({ at, wide, c: paint(128, 128, q => { for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const X = x / 128, Y = y / 128, v = noise(X, Y, 3, seed) * .5 + noise(X, Y, 7, seed + 9) * .3 + noise(X, Y, 15, seed + 21) * .2, L = (v - .46) / .3 + dith(x, y) * .3, a = L > .72 ? .5 : L > .42 ? .32 : L > .14 ? .16 : 0; if (a) { q.globalAlpha = a; q.fillStyle = noise(X, Y, 4, seed + 50) + dith(x, y) * .3 > .5 ? c1 : c2; q.fillRect(x, y, 1, 1); } } }) }));
  function orb(r, c1, c2, seed, belt) {
    const n = belt ? Math.ceil(r * 4.4) : r * 2 + 1, ox = n / 2, o = c => shade(c, 1);
    return paint(n, r * 2 + 1, q => { for (let y = 0; y <= r * 2; y++) for (let x = 0; x < n; x++) {
      const X = (x - ox + .5) / r, Y = (y - r) / r, e = X * X + Y * Y, ring = belt && Math.hypot(X, (Y - X * .12) / .26);
      if (ring > 1.42 && ring < 2.12 && !(ring > 1.7 && ring < 1.78) && (Y - X * .12 > 0 || e > 1)) { q.fillStyle = shade(belt, (ring > 1.78 ? .75 : 1) * (dith(x, y) > .3 ? .8 : 1)); q.fillRect(x, y, 1, 1); continue; }
      if (e > 1) continue; const L = -X * .55 - Y * .5 + Math.sqrt(1 - e) * .62 + dith(x, y) * .28, st = Math.sin(Y * 8 + Math.sin(X * 3 + seed) * .9 + seed) + (noise((X + 1) / 2.1, (Y + 1) / 2.1, 6, seed) - .5) * 2.4 > .25;
      q.fillStyle = shade(st ? c2 : c1, L > .82 ? 1.22 : L > .42 ? 1 : L > .1 ? .62 : .32); q.fillRect(x, y, 1, 1); } });
  }
  // depth, side, size, two colours, pattern, ring
  const WORLDS = [[330, 1, 22, '#b9bfd6', '#8c93b3', 2], [760, -1, 30, '#d9714c', '#a8452f', 5], [1330, 1, 27, '#e8c98a', '#c79a5c', 8, '#d9c39a'], [1980, -1, 38, '#4fa3e8', '#2f63c9', 12], [2700, 1, 24, '#7de0c8', '#3aa598', 15], [3400, -1, 33, '#c86be0', '#7a3bb5', 19, '#f0a8d8'], [4150, 1, 40, '#e0574a', '#8f2436', 23], [4950, -1, 25, '#dfe9ff', '#9fb4e6', 27], [5700, 1, 34, '#6a6f9c', '#444a78', 31, '#8f95c9']].map(([m, side, r, c1, c2, seed, belt]) => ({ m, side, r, c: orb(r, c1, c2, seed, belt) }));
  const SKYBALL = orb(9, '#ffcf8a', '#ef8f5a', 4, '#ffe6b8');
  const GAL = paint(220, 220, q => { for (let i = 0; i < 9000; i++) { const u = rnd(i), arm = i % 4, k = Math.pow(u, .72), R0 = 6 + k * 100, th = arm * 1.5708 + Math.log(R0 / 5) * 2.05 + (rnd(i + .3) - .5) * (1.15 - k * .55) + (rnd(i + .7) - .5) * .5, x = 110 + Math.cos(th) * R0, y = 110 + Math.sin(th) * R0, z = rnd(i + .9); q.globalAlpha = Math.max(.08, (1 - k * .72)) * (.35 + z * .6); q.fillStyle = k < .16 ? '#fff0c9' : z > .93 ? '#ffffff' : k < .4 ? (z > .5 ? '#ffb3dc' : '#e08cff') : z > .55 ? '#8f7bff' : z > .25 ? '#5fa8ff' : '#ff7ac0'; const b = z > .97 && k > .3 ? 2 : 1; q.fillRect(Math.round(x), Math.round(y), b, b); } for (let y = -16; y <= 16; y++) for (let x = -16; x <= 16; x++) { const e = Math.hypot(x, y) / 16 + dith(x & 63, y & 63) * .4; if (e < 1) { q.globalAlpha = e < .35 ? 1 : e < .65 ? .75 : .4; q.fillStyle = e < .35 ? '#fffbe8' : e < .65 ? '#ffe3a8' : '#ffb98f'; q.fillRect(110 + x, 110 + y, 1, 1); } } });
  function resize() { const k = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; Z = W < 700 ? 3 : 4; w = Math.ceil(W / Z); hh = Math.ceil(H / Z); a.width = w; a.height = hh; b.width = W * k; b.height = H * k; h.setTransform(k, 0, 0, k, 0, 0); }
  const spring = () => { const q = (performance.now() - joltAt) / 1000; return jolt && q < 1.4 ? jolt * Math.exp(-4.2 * q) * Math.sin(11 * q) : 0; };
  const anchor = () => H * (sea + (view === 'home' ? 0 : .14 * Math.min(1, d / 150))) - spring();
  const yOf = m => anchor() + (m - d) * PPM;
  const mid = () => W / 2;

  // Notes in the margins on the way down.
  const NOTES = [
    [12, 'gravity stopped covering you a while ago'], [58, 'the shop lights fade'], [100, 'your Watch asks if you are okay'], [170, 'one bar of signal'], [240, 'no bars of signal'], [332, 'moon photos at 100x zoom start here'],
    [430, 'somebody\'s left Bud, in orbit'], [540, 'the stockroom, probably'], [660, 'lost S Pens drift past here'], [828, 'one Burj Khalifa down. Samsung helped build it'], [1000, 'THE CLEARANCE ZONE'], [1160, 'customers who said they\'d be back tomorrow'], [1340, 'the good roster'],
    [1520, 'a Note 7, still warm'], [1700, 'unread team chat messages'], [1900, 'the missing half of the stocktake'], [2100, 'space squid territory'], [2300, 'gift cards nobody redeemed'], [2550, 'the charger that used to come in the box'], [2800, 'headphone jacks come here to retire'], [3000, 'THE DARK SIDE. all demo units asleep'], [3250, 'it is minus 270 degrees and utterly black'],
    [3500, 'a trolley from Coles, in orbit'], [3800, 'Samsung sent an S10 up by balloon once. It landed in Michigan'], [4000, 'DEEP SPACE'], [4300, 'the one box cutter that still cuts'], [4600, 'Bixby can still hear you'], [4900, 'forgotten Samsung account passwords'], [5200, 'an alien asks if this is the Apple store'], [5500, 'further than any return policy'], [5800, 'the pen that was on the counter'], [6000, 'THE EVENT HORIZON'], [6300, 'time slows down here. bit like Boxing Day'], [6600, 'the last fingerprint-free display'], [6990, 'the black hole. a perfect dive ends here'],
  ];
  // everything far away: gas clouds, the galaxy, planets, stars. Each sits at its own distance, so they slide past at different speeds
  function heavens(top) {
    const px = d * PPM / Z;
    NEB.forEach((n, i) => { const k = Math.max(0, 1 - Math.abs(d - n.at) / n.wide) || (i === 0 && d < n.at ? 1 : 0); if (k <= 0) return; g.globalAlpha = Math.min(1, k * 1.4) * (view === 'home' ? .8 : .9); const X = -((t * (1.2 + i * .5) + i * 70) % 256), Y = -((px * .3 + i * 40) % 256); for (let y = Y; y < hh; y += 256) for (let x = X; x < w; x += 256) g.drawImage(n.c, Math.round(x), Math.round(y), 256, 256); }); g.globalAlpha = 1;
    const wide = W >= 700, gs = wide ? Math.min(1.75, w * .72 / 220 * 1.25) : w * 1.5 / 220, gy = hh * (wide ? .47 : .15) + (top - hh * .56) * .55;
    if (gy > -110 * gs) { g.save(); g.imageSmoothingEnabled = false; g.globalAlpha = .82; g.translate(w * .5, gy); g.rotate(-.3); g.scale(gs, gs * .46); g.rotate(t * .045); g.drawImage(GAL, -110, -110); g.restore(); }
    if (top > -20) g.drawImage(SKYBALL, Math.round(w * .86 - 20), Math.round(hh * .1 + (top - hh * .56) * .7 + Math.sin(t * .5) * 1.5));
    WORLDS.forEach(p => { const y = hh * .46 + (p.m - d) * PPM / Z * .6; if (y < -p.r * 2 || y > hh + p.r * 2) return; if (view === 'home') return; const off = wide ? Math.min(w * .5 - p.r * .4, 128 + p.r * .4) : w * .5 - p.r * .15; g.globalAlpha = wide ? .95 : .6; g.drawImage(p.c, Math.round(w / 2 + p.side * off - p.c.width / 2), Math.round(y - p.r)); g.globalAlpha = 1; });
    for (let i = 0; i < 130; i++) { const far = i % 3, sp = [.18, .45, 1][far], x = rnd(i) * w, y = ((rnd(i + 90) * hh - px * sp) % hh + hh) % hh, tw = .55 + Math.sin(t * (1 + rnd(i + 5) * 2.4) + i) * .45, L = 1 + Math.min(26, vel * .024 * sp * (1 + i % 4 * .3)); g.globalAlpha = [.45, .7, 1][far] * (L > 3 ? .8 : .35 + tw * .65); R(x, y, 1, L, ['#ffffff', '#bcd4ff', '#ffd9f2', '#fff0b8'][i % 4]); if (far === 2 && i % 9 === 2 && L < 3 && tw > .8) { R(x - 1, y, 3, 1, '#ffffff88'); R(x, y - 1, 1, 3, '#ffffff88'); } } g.globalAlpha = 1;
    // a shooting star now and then
    const n = Math.floor(t / 4.2), k = (t - n * 4.2) / .75; if (!still && k < 1) { const x = rnd(n + 2) * w * .8 + k * 46, y = rnd(n + 6) * hh * .5 + k * 20; for (let i = 0; i < 16; i++) { g.globalAlpha = (1 - i / 16) * (1 - k * .5); R(x - i * 2, y - i * .87, 2, 1, i < 3 ? '#ffffff' : '#a9d4ff'); } g.globalAlpha = 1; }
  }
  // the shop, on an asteroid
  function shop(y) {
    const x = Math.round(W < 700 ? w * .5 - 31 : Math.max(8, w * .5 - 145)), b0 = Math.round(y + (still ? 0 : Math.sin(t * 1.3) * 1.2)) - 3;
    for (let i = 0; i < 17; i++) { const hw = Math.round(38 * Math.sqrt(1 - (i / 17.5) ** 2) + rnd(i + 3) * 4 - (i ? 1 : 3)); R(x + 31 - hw, b0 + i, hw * 2, 1, i < 2 ? '#a89cc9' : i < 6 ? '#75699c' : i < 11 ? '#54497a' : '#3a3160'); R(x + 31 - hw, b0 + i, hw * .5, 1, i < 2 ? '#c4b9e0' : i < 8 ? '#8d80b5' : '#5f5488'); }
    [[4, 6, 7, 3], [40, 4, 9, 3], [24, 9, 8, 3], [50, 9, 4, 2]].forEach(([cx, cy, cw, ch]) => { R(x + cx, b0 + cy, cw, ch, '#3d3363'); R(x + cx + 1, b0 + cy + ch, cw - 2, 1, '#9488bb'); });
    for (let i = 0; i < 7; i++) { const l = 5 + Math.sin(t * 17 + i * 2) * 2.4 - Math.abs(i - 3); if (l > 0) R(x + 28 + i, b0 + 17, 1, l, i > 1 && i < 5 ? '#d8f6ff' : '#4fb8ff'); }
    R(x, b0 - 27, 62, 27, '#f4f1ff'); R(x + 58, b0 - 27, 4, 27, '#ccd6ec'); R(x - 2, b0 - 36, 66, 11, '#1c3bd6'); R(x - 2, b0 - 26, 66, 1, '#122a9e'); R(x + 60, b0 - 36, 4, 10, '#122a9e');
    R(x + 3, b0 - 22, 24, 18, '#0f1a33'); R(x + 35, b0 - 22, 20, 18, '#0f1a33'); R(x + 4, b0 - 21, 22, 16, '#ffe9b0'); R(x + 36, b0 - 21, 18, 16, '#ffe9b0');
    R(x + 28, b0 - 21, 6, 21, '#0f1a33'); R(x + 29, b0 - 20, 4, 20, '#8fc6dd'); R(x + 32, b0 - 11, 1, 3, '#0f1a33');
    [[6, '#ff5588'], [11, '#4fdcff'], [16, '#ffd25a'], [21, '#c79bff']].forEach(([o, c]) => { R(x + o, b0 - 14, 4, 7, '#050b1a'); R(x + o + 1, b0 - 13, 2, 5, c); }); R(x + 4, b0 - 7, 22, 2, '#b98a5a');
    R(x + 39, b0 - 18, 12, 8, '#050b1a'); R(x + 40, b0 - 17, 10, 6, '#1c3bd6'); R(x + 45, b0 - 16, 3, 3, '#ffd25a'); R(x + 44, b0 - 10, 2, 3, '#050b1a');
    R(x + 52, b0 - 48, 1, 12, '#b9c4e0'); const f = Math.round(Math.sin(t * 4)); R(x + 45, b0 - 48, 7, 5, '#ff5588'); R(x + 42, b0 - 47 + f, 4, 4, '#ff5588');
    return { x: (x + 31) * Z, y: (b0 - 29) * Z };
  }
  const THINGS = {
    dish: (x, y, c) => { R(x, y - 18, 24, 3, c); R(x + 2, y - 15, 20, 3, c); R(x + 6, y - 12, 12, 2, c); R(x + 11, y - 26, 2, 8, c); R(x + 10, y - 28, 4, 3, c); R(x + 10, y - 10, 4, 10, c); R(x + 4, y, 16, 2, c); },
    phone: (x, y, c) => { R(x, y - 26, 15, 26, c); R(x + 2, y - 23, 11, 20, '#0003'); R(x + 6, y - 25, 3, 1, '#0005'); },
    fridge: (x, y, c) => { R(x, y - 40, 24, 40, c); R(x, y - 24, 24, 1, '#0005'); R(x + 12, y - 40, 1, 16, '#0005'); R(x + 9, y - 34, 2, 7, '#0005'); R(x + 14, y - 34, 2, 7, '#0005'); R(x + 3, y - 14, 18, 1, '#0004'); },
    tv: (x, y, c) => { R(x, y - 26, 40, 22, c); R(x + 2, y - 24, 36, 18, '#0003'); R(x + 14, y - 4, 12, 4, c); },
    wash: (x, y, c) => { R(x, y - 28, 24, 28, c); R(x + 5, y - 19, 14, 14, '#0004'); R(x + 8, y - 16, 8, 8, '#0004'); R(x + 3, y - 26, 8, 3, '#0004'); },
    trolley: (x, y, c) => { R(x, y - 22, 4, 1, c); for (let i = 0; i < 6; i++) R(x + 4 + i * 4, y - 20 + i * .4, 1, 11, c); for (let i = 0; i < 4; i++) R(x + 3, y - 20 + i * 3.5, 24 - i, 1, c); R(x + 7, y - 6, 16, 1, c); R(x + 8, y - 4, 3, 3, c); R(x + 20, y - 4, 3, 3, c); },
    rock: (x, y, c) => { [[8, 0, 14], [4, 3, 22], [1, 7, 28], [0, 12, 30], [3, 18, 25], [7, 23, 16]].forEach(([a, o, l]) => R(x + a, y - 30 + o, l, 6, c)); R(x + 7, y - 22, 6, 4, '#0004'); R(x + 18, y - 14, 7, 5, '#0004'); R(x + 14, y - 27, 4, 2, '#0004'); },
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
      if (Math.random() < dt * 45) puff.push({ x: kx + (Math.random() - .5) * 8, y: ky - 13, vx: (Math.random() - .5) * 10, vy: -12, l: .9, c: Math.random() < .4 ? '#fff3a8' : Math.random() < .5 ? '#ff9a4a' : '#ff5588', s: Math.random() < .5 ? 1 : 2, w: .55 });
      if (k === 1) { dur = 0; land(); const f = done; done = null; f?.(); } }
    vel += ((dt ? Math.max(0, d - was) / dt : 0) - vel) * (1 - Math.exp(-dt * 14)); was = d;
    const top = yOf(0) / Z;
    g.clearRect(0, 0, w, hh);
    // the dark, shading from one colour to the next as you go
    const step = m => Math.floor(m / 45) * 45;
    for (let y = 0; y < hh;) { const nx = step(Math.max(0, d + (y * Z - anchor()) / PPM)) + 45, y1 = Math.min(hh, Math.max(y + 1, Math.ceil(yOf(nx) / Z))), c = space(nx - 45); R(0, y, w, y1 - y, c); if (y) for (let q = 1; q < 6; q++) for (let x = (q * 3) % (q + 1); x < w; x += q + 1) R(x, y - q, 1, 1, c); y = y1; }
    heavens(top);
    // things that floated off
    for (let i = Math.max(0, Math.floor((d - 400) / 170)); i < Math.min(42, (d + H / PPM) / 170 + 1); i++) { const m = 210 + i * 170, y = yOf(m) / Z + (still ? 0 : Math.sin(t * .7 + i * 2) * 4); if (y < -5 || y > hh + 70) continue; const left = i % 2, room = Math.max(0, (W - 760) / 2 / Z), x = (left ? Math.max(-6, room - 34 - rnd(i) * 26) : w - Math.max(24, room - 4 - rnd(i) * 26)) + Math.sin(t * .4 + i) * 3; THINGS[KINDS[(i * 5 + (i >> 2)) % KINDS.length]](x, y, m < 1200 ? '#3a3080' : m < 2400 ? '#2b3a78' : '#47265f'); }
    // small ships in convoy and the odd satellite, then bigger things further out
    if (view !== 'home') for (let i = 0; i < 5; i++) { const dir = i % 2 ? 1 : -1, sp = 9 + rnd(i) * 9, span = w + 90, X = ((rnd(i + 3) * span + dir * t * sp) % span + span) % span - 50, Y = ((rnd(i + 7) * hh * 1.3 - d * PPM / Z * .6) % (hh * 1.3) + hh * 1.3) % (hh * 1.3), c = d < 1200 ? '#5347a8' : d < 2400 ? '#3c5299' : '#6a3a82'; if (i === 2) { swim(8, X, Y + Math.sin(t * .6) * 3, c, dir, 1, 0); if (Math.sin(t * 5) > .3) R(X + 6, Y + 2, 1, 1, '#ff5588'); continue; } for (let q = 0; q < 1 + i % 3; q++) { const x = X - dir * q * 15, y = Y + (q % 2 ? 8 : 0) + q * 2 + Math.sin(t * .9 + i + q) * 1.5; swim(7, x, y, c, dir, 1, 0); const l = 2 + Math.floor((t * 14 + q) % 3); R(dir > 0 ? x - l : x + 10, y + 2, l, 1, '#ffb45a'); } }
    for (let i = 0; i < 15; i++) { const m = 640 + i * 430, y = yOf(m) / Z; if (y < -40 || y > hh + 40) continue; const dir = i % 2 ? 1 : -1, span = w + 110, x = ((rnd(i + 31) * span + dir * t * (4 + rnd(i) * 4)) % span + span) % span - 55, c = m < 1200 ? '#4a3f9e' : m < 2400 ? '#33508f' : '#6b2f78'; if (i % 3 === 1) swim(3, x, y + Math.sin(t * 1.1 + i) * 5, c, dir, 2, .6, 3); else if (i % 3 === 2) swim(6, x, y + Math.sin(t * .8 + i) * 4, c, dir, 2, 1.1, 2.4); else { const Y = y + Math.sin(t * 1.3 + i) * 4; swim(4, x, Y, c, 1, 2, 0); g.fillStyle = `rgba(255,243,168,${.05 + Math.sin(t * 2.3 + i) * .03})`; for (let q = 0; q < 26; q++) g.fillRect(Math.round(x + 16 - 6 - q * .5), Math.round(Y + 18 + q), 12 + q, 1); } }
    if (vel > 60) for (let i = 0; i < 24; i++) { const L = Math.min(46, vel * .06) * (.5 + rnd(i + 40)), span = hh + 60, y = ((rnd(i + 60) * span - d * PPM / Z * 1.7) % span + span) % span - 40; g.globalAlpha = Math.min(.42, vel / 1900); R(rnd(i + 20) * w, y, 1, L, ['#bfe6ff', '#e3c6ff', '#ffd1ec'][i % 3]); } g.globalAlpha = 1;
    let sign = null; if (top > -30) sign = shop(top);
    // the black hole at the very bottom
    if (view !== 'end') { const f = yOf(7000) / Z, r = 150; if (f < hh + 60) { const cy = f - 38 + r, half = up => { for (let j = 0; j < 7; j++) { const q = r * (1.12 + j * .11); for (let i = 0; i < 150; i++) { const o = i / 150 * 6.283 + t * (.5 - j * .04); if ((Math.sin(o) < 0) !== up) continue; g.globalAlpha = .9 - j * .1; R(w / 2 + Math.cos(o) * q, cy - r * .1 + Math.sin(o) * q * .3, 2, 1, ['#fff3c4', '#ffd25a', '#ff9a4a', '#ff5f63', '#c2389b', '#7a3bb5', '#4a2b9e'][j]); } } g.globalAlpha = 1; }; half(true); g.fillStyle = '#ffd9a0'; g.beginPath(); g.arc(w / 2, cy, r + 2, 0, 6.3); g.fill(); g.fillStyle = '#010003'; g.beginPath(); g.arc(w / 2, cy, r, 0, 6.3); g.fill(); half(false); } }
    // the krill
    if (view !== 'end') {
      const wide = W >= 700, tx = view === 'home' ? w * (wide ? .5 : .78) + (wide ? 66 : 0) : dur ? w / 2 + Math.cos(t * 1.7) * (wide ? 38 : 30) : w * .5 - (wide ? 100 : w * .34) + Math.sin(t * .5) * 10;
      const ty = view === 'home' ? top + (wide ? 22 : 24) : dur ? dropY - 14 - (document.getElementById('chip')?.offsetHeight || 66) / 2 / Z + Math.sin(t * 3.4) * 2 : hh * (wide ? .72 : .84) + Math.sin(t * .8) * 5, ox = kx ?? tx;
      if (kx == null) { kx = tx; ky = ty; } kx += (tx - kx) * (1 - Math.exp(-dt * 3)); ky += (ty - ky) * (1 - Math.exp(-dt * 3)); if (Math.abs(kx - ox) > .12) flip = kx > ox ? 1 : -1;
      ang += ((dur ? 1.45 : Math.max(-.5, Math.min(.5, (ty - ky) * .02))) - ang) * (1 - Math.exp(-dt * 8)); huh = Math.max(0, huh - dt);
      krill(kx + (huh ? Math.sin(huh * 55) * 3 : 0), ky + (still ? 0 : Math.sin(t * 3)), '#ff6a5c', flip, ang, dur || huh);
      for (let i = 0; i < 3; i++) { const k = (t * .3 + i / 3) % 1; g.globalAlpha = 1 - k; R(kx - 11 * flip - k * 13 * flip, ky - 1 + k * 7 + Math.sin(t * 9 + i) * 1.5, k < .5 ? 2 : 1, k < .5 ? 2 : 1, i % 2 ? '#ffd25a' : '#ff9a4a'); g.globalAlpha = 1; }
    }
    if (guest) { const q = (t - guest.at) / 5.5, x = guest.f > 0 ? -50 + q * (w + 100) : w + 50 - q * (w + 100), y = hh * .83 + Math.sin(t * 1.4) * 4; if (q > 1 || view !== 'dive') guest = null; else if (guest.i === 5) krill(x, y, '#ffd25a', guest.f, Math.sin(t * 2) * .12, false, 3, .45); else { g.globalAlpha = .4; sprite(4, x - 24, y - 18, guest.c, guest.f, 3); g.globalAlpha = 1; } }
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
    if (view === 'home') { const y = H * .56 + 4 - (0.56 - sea) * H; const v = h.createLinearGradient(0, y, 0, y + H * .24); v.addColorStop(0, '#07041a00'); v.addColorStop(1, '#07041ad0'); h.fillStyle = v; h.fillRect(0, y, W, H); return; }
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
      if (view === 'home' && v === 'dive' && !still && kx != null) { const y = yOf(0) / Z; spray(20, kx, y, '#ffd25a', 60, 10); spray(20, kx, y, '#c79bff', 70, 10); ring(kx, y + 2, '#ffffff', 80, .7); ring(kx, y + 2, '#c79bff', 50, .8); jolt = 14; joltAt = performance.now(); }
      view = v; if (v !== 'dive') { dur = 0; done = null; }
    },
    no() { if (!still) huh = .35; },
    at(m) { d = from = to = was = m; dur = 0; },
    depth: () => d,
    sink(m, T, cb, tick) { tock = tick; from = d; to = m; tier = T; hit = new Set(); done = cb; if (still || document.hidden) { d = m; done = null; cb(); return; } s0 = performance.now(); dur = 2000 + (to - from) * 1.1; gap = null; },
  };
})();
