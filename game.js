{
const LEN = 7, TIME = 25, LEAD = 3, KEY = 'galaxillion-1', app = document.getElementById('app'), $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const m = n => n.toLocaleString() + 'm', P = id => PROMPTS.find(p => p.id === id);
let mem = { days: {}, live: null, dives: 0, total: 0, best: 0, queue: {}, mute: false, board: {}, me: {}, past: {} };
try { mem = { ...mem, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
if (mem.me[1] === 'Test' && mem.days[1]?.[0]?.a === 'a') { delete mem.me[1]; delete mem.days[1]; } // a setup check left this behind, it was never a real dive
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch {} };
// day 1 was reset the morning it opened: everyone gets another go at it, once
if (mem.reset !== 1) { for (const k of ['days', 'me', 'board']) delete mem[k][1]; if (mem.live?.n === 1) mem.live = null; mem.reset = 1; save(); }

// ---- days: see day.js. Everyone gets the same seven
const dayNo = DAY.now;
const seeded = s => () => { s = s + 0x6D2B79F5 | 0; let x = Math.imul(s ^ s >>> 15, 1 | s); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
function shuffle(a, r = Math.random) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// each week (seven dives) deals from one shuffle, fixed on its first day, so nothing comes up twice in a week
const LIVE = typeof SHEET === 'undefined' ? null : SHEET; // the public copy reads its questions from a sheet
function daily(n) {
  const slot = n === 1 || n === 7 ? 8 - n : n; // the reset swapped the first and seventh days, so day 1 got new questions
  const first = n - (n - 1) % 7, at = (slot - 1) % 7 * LEN, all = LIVE ? LIVE.pool(first) : PROMPTS.map(p => p.id).sort(), mix = shuffle(all, seeded((7000 + (first - 1) / 7) * 7919 + 13));
  return LIVE ? LIVE.fit(mix, at, first, n) : mix.slice(at, at + LEN);
}
// what Unlimited may ask: questions a daily dive has already used. Today's join once you have finished today's dive.
// A question that is never due in a daily dive has nothing to give away, so it is in from the start
function unlocked(pack) {
  const due = new Set(PROMPTS.map(p => p.id).filter(id => !LIVE || LIVE.due(id))), held = new Set(due), n = dayNo();
  for (let k = mem.days[n] ? n : n - 1; k > 0 && held.size; k--) daily(k).forEach(id => held.delete(id));
  return PROMPTS.filter(p => !held.has(p.id) && (!pack || p.pack === pack)).map(p => p.id);
}
// Unlimited opens for everyone at once, when this daily dive opens, however many each player has done
const NEED = 5, locked = () => dayNo() < NEED, opens = () => DAY.date(NEED).replace(/^\w+,? /, '');
const unl = (open = 'Unlimited ∞') => `<button class="sm" id="unl"${locked() ? ` aria-label="Unlimited, locked until ${opens()}"` : ''}>${locked() ? `Unlimited ${opens()}` : open}</button>`;
function endless(pack) { const pool = unlocked(pack), k = pack || 'all'; let q = (mem.queue[k] || []).filter(id => pool.includes(id)); const out = q.splice(0, LEN); if (out.length < LEN) { q = shuffle(pool.filter(id => !out.includes(id))); out.push(...q.splice(0, LEN - out.length)); } mem.queue[k] = q; return out; }

let S = { phase: 'home', mode: 'daily' }, ends = 0, tick = 0, timer = 0, settled = 0, pend = null;
const score = l => l.reduce((n, x) => n + (x.t < 0 ? 0 : TIERS[x.t].pts), 0);

// ---- sound
let ac;
function tone(type, ...notes) { if (mem.mute) return; try { ac ??= new AudioContext(); ac.resume(); notes.forEach(([f, at, len, f2]) => { const o = ac.createOscillator(), v = ac.createGain(), s = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, s); if (f2) o.frequency.exponentialRampToValueAtTime(f2, s + len); v.gain.setValueAtTime(.0001, s); v.gain.exponentialRampToValueAtTime(type === 'square' ? .05 : .14, s + .015); v.gain.exponentialRampToValueAtTime(.0001, s + len); o.connect(v).connect(ac.destination); o.start(s); o.stop(s + len + .05); }); } catch {} }

// ---- the dive
function begin(mode, pack = null, again = false) {
  if (mode === 'endless' && (locked() || unlocked(pack).length < LEN)) return home('endless');
  const n = mode === 'daily' ? dayNo() : mem.dives + 1;
  if (mode === 'daily' && mem.days[n] && !again && mem.live?.n !== n) { S = { phase: 'end', mode, n, log: mem.days[n], ids: mem.days[n].map(x => x.id) }; return draw(); }
  const live = mode === 'daily' && mem.live?.n === n && mem.live.ids.every(P) ? mem.live : null; // a reload does not buy a second chance
  S = { phase: 'ready', mode, pack, n, ids: live ? live.ids : mode === 'daily' ? daily(n) : endless(pack), log: live ? live.log : [] };
  if (mode === 'daily') mem.live = { n, ids: S.ids, log: S.log }; save();
  scene.at(score(S.log) * 10); S.log.length >= LEN ? finish() : ready();
}
// a dive from an earlier day. It never touches that day's board, your streak or today's dive
function past(n) {
  const was = mem.days[n]?.map(x => x.id), ids = was?.length === LEN && was.every(P) ? was : daily(n);
  S = { phase: 'ready', mode: 'past', n, ids, log: [] }; scene.at(0); ready();
}
function result(n) { S = { phase: 'end', mode: 'daily', n, log: mem.days[n], ids: mem.days[n].map(x => x.id) }; BOARD.open(n); draw(); }
function ready() { S.phase = 'ready'; pend = null; ends = performance.now() + LEAD * 1000; draw(); }
function ask() { S.phase = 'ask'; ends = performance.now() + TIME * 1000; tick = 0; draw(); tone('square', [660, 0, .1]); }
function answer(text) {
  text = text.trim(); if (!text || S.phase !== 'ask') return;
  if (pend && pend.text === text) return settle(pend.a);
  const r = find(P(S.ids[S.log.length]), text), box = $('msg'); pend = null;
  if (!r) { box.className = 'no'; box.textContent = `“${text.slice(0, 32)}”: no signal. Try again`; $('say').select(); const f = $('dock'); f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); scene.no(); return tone('square', [150, 0, .14]); }
  if (r.sure) return settle(r.a, r.fixed ? text : '');
  pend = { text, a: r.a }; box.className = ''; box.innerHTML = `<span>“${esc(text.slice(0, 32))}” → “${esc(r.a.name)}”</span><small>Submit again to confirm, or edit it</small>`; tone('square', [520, 0, .08]);
}
function settle(a, typo = '') {
  const id = S.ids[S.log.length], t = a ? a.tier : -1; pend = null; S.typo = typo; // what was typed, when a typo was fixed
  S.log.push({ id, a: a ? a.name : null, t }); if (S.mode === 'daily') mem.live = { n: S.n, ids: S.ids, log: S.log }; save();
  S.phase = 'sink'; draw(); const to = score(S.log) * 10;
  const land = () => { if (S.phase !== 'sink') return; S.phase = 'show'; settled = performance.now(); draw(); if (t >= 0) { count(app.querySelector('.gauge:last-child b'), score(S.log) - TIERS[t].pts, score(S.log)); count($('won'), 0, TIERS[t].pts); }
    if (t === 5) tone('triangle', [523, 0, .16], [659, .1, .16], [784, .2, .16], [1047, .3, .5]); else if (t >= 0) tone('triangle', [330 + t * 60, 0, .14], [440 + t * 90, .1, .24]); else tone('triangle', [220, 0, .2], [150, .16, .4]); };
  if (a) { tone('sine', [420, 0, 1, 90]); scene.sink(to, t, land, i => tone('sine', [300 + i * 80, 0, .07])); } else land();
}
function finish() {
  const s = score(S.log); S.phase = 'end';
  if (S.mode === 'daily') { mem.days[S.n] = S.log; delete mem.me[S.n]; mem.live = null; } else if (S.mode === 'past') { mem.past[S.n] = Math.max(mem.past[S.n] || 0, s); BOARD.open(S.n); } else { mem.dives++; mem.total += s; mem.best = Math.max(mem.best, s); }
  save(); draw(); count($('tot'), 0, s, 900);
}
// numbers that run up to their value. The real one is already on the page, so nothing depends on this
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
function count(e, a, b, ms = 520) { if (!e || calm || document.hidden) return; const t0 = performance.now(), f = now => { if (!e.isConnected) return; const k = Math.min(1, (now - t0) / ms); e.textContent = Math.round(a + (b - a) * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); }; e.textContent = a; requestAnimationFrame(f); }

// ---- screens
const label = () => S.mode === 'daily' ? `Dive #${S.n}` : S.mode === 'past' ? `Dive #${S.n}, archive` : S.pack ? `${PACKS[S.pack]}, dive #${S.n}` : `Endless dive #${S.n}`;
const pop = s => { let i = 0; return s.split(' ').map(w => `<span>${[...w].map(c => `<i style="--i:${i++}">${c}</i>`).join('')}</span>`).join(' '); };
const spr = t => `<img class="spr" src="${ART[t]}" alt="">`;
const hud = () => { const k = S.log.length, now = Math.min(k + (S.phase === 'show' && k < LEN ? 0 : 0), LEN - 1), live = S.phase === 'ready' || S.phase === 'ask';
  return `<div id="hud"><div class="gauge"><span class="lab">DEPTH</span><b id="deep">${m(Math.round(scene.depth()))}</b></div><div id="pips"><div>${S.ids.map((_, i) => `<i style="background:${S.log[i] ? (S.log[i].t < 0 ? '#3a4868' : TIERS[S.log[i].t].col) : i === now && live ? '#ff5588' : ''}"></i>`).join('')}</div><span class="lab" style="font-size:17px;color:#d5e4fb;text-shadow:0 0 5px #140a38,0 0 3px #140a38">${live ? k + 1 : k} OF ${LEN}</span></div><div class="gauge"><span class="lab">SCORE</span><b>${score(S.phase === 'sink' ? S.log.slice(0, -1) : S.log)}</b></div></div>`; };
const VIEW = {
  home() {
    const e = S.mode === 'endless', n = dayNo(), done = mem.days[n], going = mem.live?.n === n && (mem.live.log.length || done), pool = e ? unlocked().length : 0, few = e && locked(), shut = few || e && pool < LEN;
    return `<div id="home"><header><h1><small>Samsung trivia</small>${NAME.toUpperCase()}</h1><p class="sub">${e ? (S.pack ? PACKS[S.pack].toUpperCase() : 'UNLIMITED') : 'THE DAILY DIVE'}</p><p>${e ? (few ? `opens for everyone with dive #${NEED}<br>${DAY.date(NEED)}, 9am Melbourne time` : shut ? 'opens once you finish today’s dive' : pool < PROMPTS.length ? `${pool} of ${PROMPTS.length} questions so far · each daily dive adds more` : 'dive after dive · rarer answers sink deeper') : 'one dive a day · same 7 for everyone'}</p>${e ? '' : '<p id="count"></p>'}</header>
<div id="deck">${S.how ? `<ul id="how"><li>7 prompts a dive. 25 seconds to name one thing.</li><li>Rare answers score big. Obvious ones float.</li><li>The pick that feels clever? Everyone else thought of it too.</li><li>Every point sinks you 10 metres. 700 is the black hole.</li><li>The daily is the same for everyone. One go each, then put your name on the board. A new one opens at 9am Melbourne time.</li><li>Yesterday’s dive moves to Past dives. Play those as often as you like. They don’t change the board.</li><li>The leaderboard has the best dives of all time, and a ladder for every daily dive.</li><li>${locked() ? `Unlimited opens for everyone with dive #${NEED}, on ${opens()}.` : 'Unlimited never ends.'} Questions join it once they have been in a daily dive.</li></ul>` : ''}${S.packs && !few ? `<div class="row" style="justify-content:flex-start"><button class="sm" data-pack="" aria-pressed="${!S.pack}">Everything</button>${Object.entries(PACKS).map(([k, v]) => `<button class="sm" data-pack="${k}" aria-pressed="${S.pack === k}"${unlocked(k).length < LEN ? ' disabled' : ''}>${v}</button>`).join('')}</div>${Object.keys(PACKS).some(k => unlocked(k).length < LEN) ? `<p class="fine">A pack opens once ${LEN} of its questions have been in a daily dive.</p>` : ''}` : ''}
${shut ? '<button class="big" id="today">▼ GO TO TODAY’S DIVE ▼</button>' : `<button class="big" id="go1">▼ ${!e && going ? 'KEEP DESCENDING' : !e && done ? 'SEE TODAY’S BOARD' : 'BEGIN DESCENT'} ▼</button>`}
<div class="row"><span class="lab">${e ? `DIVE #${mem.dives + 1}` : `DIVE #${n}`}</span><div class="row"><button class="sm" id="how1" aria-expanded="${!!S.how}">How to play</button>${e ? `${few ? '' : `<button class="sm" id="packs" aria-expanded="${!!S.packs}">Themed packs</button>`}${shut ? '' : '<button class="sm" id="today">Today’s dive</button>'}` : '<button class="sm" id="ranks">Leaderboard</button><button class="sm" id="list">Past dives</button>' + unl()}</div></div>
<p class="fine" style="padding-right:50px">A fan game for the team, inspired by Krillion. Not made by Samsung or Krillion.</p></div></div>`;
  },
  archive() {
    const n = dayNo(), all = Array.from({ length: n - 1 }, (_, i) => n - 1 - i);
    return `<div id="end"><div><section><div class="top"><h2>Past dives</h2><span class="lab">${all.length ? `${all.length} SO FAR` : ''}</span></div><p class="fine" style="margin-top:12px;font-size:19px">${all.length ? 'Play any of them, as often as you like. They don’t change the board or your streak.' : 'Nothing here yet. Today’s dive moves in when the next one opens, at 9am Melbourne time.'}</p></section>
${all.length ? `<ul id="past">${all.map(k => { const d = mem.days[k], b = mem.past[k]; return `<li><div><b>Dive #${k}</b><small>${DAY.date(k)}</small><small>${d ? `You got ${score(d)}` : b == null ? 'Not played' : ''}${b == null ? '' : `${d ? ' · r' : 'R'}eplay best ${b}`}</small></div>${d ? `<button class="sm" data-see="${k}" aria-label="Results for dive ${k}">Results</button>` : ''}<button class="sm go" data-play="${k}" aria-label="Play dive ${k}">${d || b != null ? 'Replay' : 'Play'}</button></li>`; }).join('')}</ul>` : ''}
<div class="row"><button class="sm" id="today">Today’s dive</button><button class="sm" id="ranks">Leaderboard</button>${unl()}</div><p class="lab" id="wait" style="margin:0"></p></div></div>`;
  },
  ladder() {
    const n = dayNo(), all = S.tab === 'all';
    return `<div id="end"><div><section><div class="top"><h2>Leaderboard</h2><span class="lab">${all ? 'ALL TIME' : `DIVE #${S.n}`}</span></div>
<div class="row" style="margin-top:16px"><button class="sm" data-tab="all" aria-pressed="${all}">All time</button><button class="sm" data-tab="day" aria-pressed="${!all}">Each daily dive</button></div></section>
<section>${all ? '' : `<div id="pick"><button class="sm" id="older" aria-label="Earlier dive"${S.n <= 1 ? ' disabled' : ''}>◄</button><select id="which" class="sm" aria-label="Which dive">${Array.from({ length: n }, (_, i) => n - i).map(k => `<option value="${k}"${k === S.n ? ' selected' : ''}>Dive #${k} · ${k === n ? 'today' : DAY.date(k)}</option>`).join('')}</select><button class="sm" id="newer" aria-label="Later dive"${S.n >= n ? ' disabled' : ''}>►</button></div>`}
<div id="lhead" class="lab${all ? ' all4' : ''}"><span>#</span><span>NAME</span>${all ? '<span>DIVE</span>' : '<span></span>'}<span>SCORE</span></div><ol id="ladder"${all ? ' class="all4"' : ''}></ol><p class="fine" id="lnote" role="status"></p></section>
<div class="row"><button class="sm" id="today">Today’s dive</button><button class="sm" id="list">Past dives</button>${unl()}</div></div></div>`;
  },
  ready: () => card(`<div id="dock"><p id="msg" role="status">${from()}clock starts in ${LEAD}</p><div style="height:73px"></div></div>`),
  ask: () => card(`<div id="dock"><p id="msg" role="status"></p><form id="f"><div id="sonar" role="timer">${TIME}</div><input id="say" type="text" aria-label="Your answer" placeholder="type one answer…" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" maxlength="60"><button id="go">DIVE</button></form><div id="bar"><i></i></div></div>`),
  sink: () => { const x = S.log.at(-1); return `<div id="dive">${hud()}<div id="mid" class="ask">${x.a ? ask1(S.log.length, P(x.id), ' id="left"') : ''}</div>${x.a ? `<div class="chip" id="chip" style="color:${TIERS[x.t].col}">“${esc(x.a)}” ▼</div>` : ''}</div>`; },
  show() {
    const x = S.log.at(-1), T = TIERS[x.t], a = T && build(P(x.id)).list.find(z => z.name === x.a);
    return `<div id="dive">${hud()}<div id="mid" class="show t${x.t}">${T ? `${spr(x.t)}<p class="tier" style="color:${T.col}" aria-label="${T.name}">${pop(T.name.toUpperCase())}</p><p class="ans">“${esc(x.a)}”</p>${S.typo ? `<p class="fine">fixed from “${esc(S.typo.slice(0, 32))}”</p>` : ''}<p class="pts"><span style="color:${T.col}">+<span id="won">${T.pts}</span> PTS</span> · sink ${m(T.pts * 10)}</p><p class="say">${esc(a?.fact || T.says)}</p>` : `<p class="tier" style="color:#b8cbed">NOTHING LANDED</p><p class="pts">+0 PTS</p><p class="say">The clock beat you to it.</p>`}</div><div id="dock" class="next"><button class="big" id="next">${S.log.length < LEN ? 'DESCEND ▼' : 'BACK TO BASE ▲'}</button></div></div>`;
  },
  end() {
    const s = score(S.log), B = [[150, 0, 'Plankton. Plenty of space left out there.'], [250, 2, 'Schooler. Flying with the fleet.'], [350, 3, 'Rare. The shop is a dot from here.'], [449, 4, 'Deep cut. Give this person a raise.'], [700, 5, `One in a ${NAME}. Past the event horizon.`]], me = B.findIndex(b => s <= b[0]), lo = ['0–150', '151–250', '251–350', '351–449', '450+'];
    const scores = Object.values(mem.days).map(score); let streak = 0; for (let n = mem.days[dayNo()] ? dayNo() : dayNo() - 1; mem.days[n]; n--) streak++;
    const fresh = !S.seen, over = S.n < dayNo(), old = S.mode === 'past'; S.seen = true;
    return `<div id="end"${fresh ? ' class="fresh"' : ''}><div>
<section><div class="top"><h2>${NAME}</h2><span class="lab">${esc(label()).toUpperCase()}</span></div><div class="score"><b id="tot">${s}</b><span>-${m(s * 10)}</span>${spr(B[me][1])}</div></section>
${S.mode !== 'endless' ? `<section><h3>${over ? `DIVE #${S.n} BOARD` : 'TODAY’S BOARD'}</h3>${old || mem.me[S.n] || S.n < dayNo() - 1 ? '' : `<form id="sign"><label for="who">Put your name on the board</label><div><input id="who" type="text" maxlength="16" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="your name"><button class="sm">Add me</button></div><p id="oops" role="alert"></p>${BOARD.hint ? `<p class="fine" style="margin-top:8px">${BOARD.hint}</p>` : ''}</form>`}<ol id="board"></ol><p class="fine" id="bnote"></p>${mem.me[S.n] && S.n === dayNo() ? '<div class="row" style="margin-top:14px;align-items:center"><button class="sm" id="turn">Next diver</button><span class="fine" style="flex:1 1 200px">Someone else on this device? Same 7 prompts, their own name.</span></div>' : ''}</section>` : ''}
<section><h3>DIVE LOG</h3><div id="chart" style="margin-bottom:26px">${[0, 25, 50, 75, 100].map(v => `<u style="top:${v * .88 + 2}%"></u><s style="top:${v * .88 + 2}%">${v ? -v : '0m'}</s>`).join('')}${S.log.map((x, i) => { const v = x.t < 0 ? 0 : TIERS[x.t].pts, y = v * .88 + 2; return `<div style="grid-column:${i + 2};--i:${i};--y:${y}%">${v ? `<i style="height:${y}%;background:${TIERS[x.t].col}66"></i><img src="${ART[x.t]}" alt="${TIERS[x.t].name}" style="top:calc(${y}% - 16px)">` : ''}<em>${i + 1}</em></div>`; }).join('')}</div></section>
<div class="row">${S.mode === 'daily' ? '' : old ? '<button class="big" id="list" style="flex-basis:100%">PAST DIVES</button>' : '<button class="big" id="again" style="flex-basis:100%">KEEP DIVING ∞</button>'}<button class="sm" id="copy">Copy result</button><button class="sm" id="ranks">Leaderboard</button>${S.mode === 'daily' ? '<button class="sm" id="list">Past dives</button>' + unl('Keep diving ∞') : '<button class="sm" id="today">Today’s dive</button>'}<button class="sm" id="surface">Back to the shop</button></div>
<section><h3>THE BEARING</h3><div class="bear">${B.map((b, i) => `<p class="${i === me ? 'me' : ''}"><span>${lo[i]}</span>${b[2]}</p>`).join('')}</div></section>
<section><h3>THE CATCH</h3><p class="fine" style="margin:-4px 0 10px;font-size:18px">Tap a round for every answer. What counts as rare is our own judgement.</p>${S.log.map((x, i) => `<details data-i="${i}"><summary><span class="lab">${i + 1}</span><span><small>${esc(P(x.id)?.q || '')}</small>${x.a ? esc(x.a) : '—'}</span><b style="color:${x.t < 0 ? '#8fa6cc' : TIERS[x.t].col}">${x.t < 0 ? 0 : TIERS[x.t].pts}</b></summary><div class="all"></div></details>`).join('')}</section>
<section><h3>LOGBOOK</h3>${S.mode === 'daily' ? `Streak ${streak} · Played ${scores.length} · Avg ${Math.round(scores.reduce((a, b) => a + b, 0) / (scores.length || 1))} · Best ${Math.max(0, ...scores)}<br><span class="lab" id="wait"></span>` : old ? `${mem.days[S.n] ? `On the day ${score(mem.days[S.n])} · ` : ''}Replay best ${mem.past[S.n]}` : `Endless dives ${mem.dives} · Avg ${Math.round(mem.total / (mem.dives || 1))} · Best ${mem.best}`}</section>
</div></div>`;
  },
};
const ask1 = (n, p, x = '') => `<div class="card"${x}><span class="lab">PROMPT ${n} OF ${LEN}</span><h2>${esc(p.q)}</h2><p>${esc(p.hint || '▼ rarer answers sink deeper ▼')}</p></div>`;
const card = dock => { const p = P(S.ids[S.log.length]); return `<div id="dive">${hud()}<div id="mid" class="ask">${ask1(S.log.length + 1, p, S.phase === 'ready' ? ' data-in' : '')}</div>${dock}</div>`; };
function every(i) { const x = S.log[i]; if (!P(x.id)) return ''; const l = [...build(P(x.id)).list].sort((a, b) => b.tier - a.tier || a.name.localeCompare(b.name)), c = [0, 0, 0, 0, 0, 0]; l.forEach(a => c[a.tier]++);
  return `<div class="row"><span>All ${l.length}</span>${[5, 4, 3, 2, 1, 0].map(t => `<span style="color:${TIERS[t].col}">${t === 5 ? NAME : TIERS[t].name} ${c[t]}</span>`).join('')}</div><ul tabindex="0" aria-label="Every answer">${l.map(a => `<li><span>${a.name === x.a ? '► ' : ''}${esc(a.name)}${a.fact ? `<small>${esc(a.fact)}</small>` : ''}</span><span style="color:${TIERS[a.tier].col}">+${TIERS[a.tier].pts}</span></li>`).join('')}</ul>`; }
const share = () => `${NAME} ${S.mode === 'daily' ? '#' + S.n : S.mode === 'past' ? `#${S.n} (archive)` : '∞'} 🌌\n${S.mode === 'daily' && mem.me[S.n] ? mem.me[S.n] + ': ' : ''}${score(S.log)}\n\n${S.log.map(x => x.t < 0 ? '⬛' : ['✨', '🤓', '🚀', '🦑', '🛸', '🌟'][x.t]).join('')}`;

let shown = 0; // the day on screen
const FLAT = new Set(['end', 'archive', 'ladder']);
function draw() {
  scene.view(S.phase === 'home' ? 'home' : FLAT.has(S.phase) ? 'end' : 'dive'); if (S.phase === 'home' || FLAT.has(S.phase)) scene.at(0);
  shown = dayNo();
  app.innerHTML = VIEW[S.phase]();
  if (S.phase === 'ask') $('say').focus({ preventScroll: true }); if (S.phase === 'show') $('next').focus({ preventScroll: true });
  BOARD.look(S.phase !== 'ladder' ? null : S.tab === 'all' ? 'all' : S.n); paint(); clock();
}
// only the board and its note change when someone else's score arrives, never a box being typed in
function paint() {
  if (S.phase === 'ladder') return rungs();
  const n = S.phase === 'end' ? S.n : dayNo(), l = BOARD.rows(n), who = mem.me[n], over = n < dayNo();
  if ($('count')) $('count').textContent = l.length ? `${l.length} ${l.length === 1 ? 'diver' : 'divers'} on today’s board${mem.days[n] ? '' : '. Dive to see it'}` : '';
  if ($('board')) { $('board').innerHTML = who || over ? l.map(e => `<li class="${e.mine && e.name === who ? 'me' : ''}"><span>${e.rank}</span><b>${esc(e.name)}</b><i aria-hidden="true">${e.t.map(t => `<u style="background:${t < 0 ? '#3a4868' : TIERS[t].col}"></u>`).join('')}</i><em>${e.pts}</em></li>`).join('') : ''; $('bnote').textContent = over ? BOARD.note() || (l.length ? 'That day’s final board.' : 'Nobody put their name on this one.') : who ? BOARD.note() : l.length ? `${l.length} ${l.length === 1 ? "diver" : "divers"} already on it. Add your name to see the scores.` : 'Nobody is on it yet. Be the first.'; }
}
// Today's scores stay hidden until your own name is on today's board, here as on the board itself
function rungs() {
  const n = dayNo(), all = S.tab === 'all', shut = !mem.me[n], hide = !all && S.n === n && shut, l = hide ? [] : all ? BOARD.all(shut ? n - 1 : n) : BOARD.rows(S.n);
  const today = BOARD.rows(n).length, wait = !BOARD.loaded(all ? 'all' : S.n) && !BOARD.note();
  $('ladder').innerHTML = l.map(e => { const k = all ? e.day : S.n; return `<li class="${e.mine && e.name === mem.me[k] ? 'me' : ''}"><span>${e.rank}</span><b>${esc(e.name)}</b>${all ? `<button data-dive="${k}" aria-label="Ladder for dive ${k}">#${k}</button>` : `<i aria-hidden="true">${e.t.map(t => `<u style="background:${t < 0 ? '#3a4868' : TIERS[t].col}"></u>`).join('')}</i>`}<em>${e.pts}</em></li>`; }).join('');
  $('lhead').hidden = !l.length;
  $('lnote').textContent = [wait ? 'Loading the scores.' : BOARD.note(), hide ? `${today ? `${today} ${today === 1 ? 'diver' : 'divers'} on it so far. ` : ''}Finish today’s dive and add your name to see the scores.` : !l.length && BOARD.loaded(all ? 'all' : S.n) ? (all ? 'No scores yet.' : 'Nobody put their name on this one.') : '', all && shut && !wait ? 'Today’s scores show here once your name is on today’s board.' : ''].filter(Boolean).join(' ');
}
function rank(tab, n = dayNo()) { S = { phase: 'ladder', mode: 'daily', tab, n: Math.min(dayNo(), Math.max(1, n)) }; draw(); }
async function sign(name) {
  name = BOARD.tidy(name); const bad = !BOARD.ok(name) ? 'Type a name first.' : BOARD.taken(S.n, name) ? `${name} is already on this board. Add an initial?` : '';
  if (bad) { $('oops').textContent = bad; return $('who').focus(); }
  const at = S, go = app.querySelector('#sign button'); go.disabled = true; const r = await BOARD.add(S.n, name, S.log);
  if (r === 'taken') { if (S === at && $('oops')) { go.disabled = false; $('oops').textContent = `${name} is already on this board. Add an initial?`; $('who').focus(); } return; }
  mem.me[at.n] = name; save(); if (S !== at) return; draw(); app.querySelector('#board .me')?.classList.add('land'); $('board').scrollIntoView({ block: 'nearest' }); tone('triangle', [523, 0, .14], [784, .1, .3]);
}
const from = () => S.log.length && score(S.log) ? `from ${m(score(S.log) * 10)} · ` : 'the ';
function clock() {
  const now = performance.now(), left = (ends - now) / 1000;
  if (shown && dayNo() !== shown && (S.phase === 'home' || S.phase === 'archive' || S.phase === 'ladder')) return draw(); // 9am came around with the page open
  if (S.phase === 'ready') { if (left <= 0) return ask(); $('msg').textContent = `${from()}clock starts in ${Math.ceil(left)}`; }
  if (S.phase === 'ask') {
    if (left <= 0) return settle(pend?.a || null); // a spelling waiting to be confirmed still counts
    const n = Math.ceil(left), e = $('sonar'); if (e.textContent !== String(n)) { e.textContent = n; e.classList.toggle('hot', n <= 5); if (n <= 5) tone('square', [n === 1 ? 900 : 700, 0, .05]); }
    app.querySelector('#bar i').style.transform = `scaleX(${left / TIME})`;
  }
  if (S.phase === 'sink') $('deep').textContent = m(Math.round(scene.depth()));
  if ($('wait')) { const s = Math.max(0, Math.floor((DAY.next() - Date.now()) / 1000)); $('wait').textContent = `NEXT DIVE IN ${[s / 3600, s / 60 % 60, s % 60].map(v => String(Math.floor(v)).padStart(2, '0')).join(':')}`; }
}
setInterval(clock, 50);

const home = (mode, x = {}) => { S = { phase: 'home', mode, ...x }; draw(); LIVE?.load(); };
const DO = {
  go1: async () => { const at = S; if (LIVE?.busy()) { $('go1').textContent = 'ONE MOMENT'; $('go1').disabled = true; await LIVE.wait(); } if (S === at) begin(S.mode, S.pack); }, today: () => home('daily'), list: () => { S = { phase: 'archive', mode: 'daily' }; draw(); LIVE?.load(); }, ranks: () => rank('all'), older: () => { rank('day', S.n - 1); ($('older').disabled ? $('newer') : $('older')).focus(); }, newer: () => { rank('day', S.n + 1); ($('newer').disabled ? $('older') : $('newer')).focus(); }, unl: () => home('endless'), surface: () => home(S.mode, { pack: S.pack }),
  how1: () => { S.how = !S.how; S.packs = false; draw(); $('how1').focus(); }, packs: () => { S.packs = !S.packs; S.how = false; draw(); $('packs').focus(); },
  next: () => { if (performance.now() - settled > 300) S.log.length < LEN ? ready() : finish(); }, again: () => begin('endless', S.pack), turn: () => begin('daily', null, true),
  copy: async () => { try { await navigator.clipboard.writeText(share()); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = 'Copy was blocked'; } },
};
async function replay(b) { const at = S; if (LIVE?.busy()) { b.disabled = true; b.textContent = 'Wait'; await LIVE.wait(); } if (S === at) past(+b.dataset.play); }
app.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.pack != null) { S.pack = b.dataset.pack || null; return draw(); } if (b.dataset.tab) { rank(b.dataset.tab); return app.querySelector(`[data-tab=${b.dataset.tab}]`).focus(); } if (b.dataset.dive) { rank('day', +b.dataset.dive); return $('which').focus(); } if (b.dataset.see) return result(+b.dataset.see); if (b.dataset.play) return replay(b); DO[b.id]?.(); });
app.addEventListener('change', e => { if (e.target.id === 'which') { rank('day', +e.target.value); $('which').focus(); } });
app.addEventListener('submit', e => { e.preventDefault(); e.target.id === 'sign' ? sign($('who').value) : answer($('say').value); });
app.addEventListener('input', e => { if (e.target.id === 'say' && pend && e.target.value.trim() !== pend.text) { pend = null; $('msg').textContent = ''; } });
app.addEventListener('toggle', e => { const d = e.target; if (d.open && d.dataset.i) { const box = d.querySelector('.all'); if (!box.innerHTML) box.innerHTML = every(+d.dataset.i); } }, true);
const vol = () => { $('wave').style.display = mem.mute ? 'none' : ''; $('mute').setAttribute('aria-label', mem.mute ? 'Turn sound on' : 'Turn sound off'); };
$('mute').onclick = () => { mem.mute = !mem.mute; save(); vol(); }; vol();

// If the page updates mid-dive, pick up at the same prompt.
window.claude?.hot?.snapshot?.(() => ({ S }));
const boot = d => { if (d?.S && VIEW[d.S.phase]) S = d.S; if (S.ids && S.phase !== 'end') scene.at(score(S.log) * 10); if (S.phase === 'ready' || S.phase === 'ask') ready(); else { if (S.phase === 'sink') S.phase = 'show'; draw(); } };
LIVE?.start(() => S.phase === 'home' || S.phase === 'archive');
BOARD.start(mem, save, () => {
  const n = dayNo(), mine = BOARD.rows(n).filter(e => e.mine).sort((a, b) => b.at - a.at)[0]; // played today on another device
  if (mine && !mem.days[n] && mem.live?.n !== n && S.phase === 'home') { const ids = daily(n); mem.days[n] = ids.map((id, i) => ({ id, a: mine.a?.[i] ?? null, t: mine.t[i] })); mem.me[n] = mine.name; save(); draw(); } else paint();
});
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
}
