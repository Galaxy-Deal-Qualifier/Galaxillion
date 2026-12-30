// Which dive it is. A new one opens at 9am in Melbourne, wherever the player is. Dive 1 was 30 December 2026.
const DAY = (() => {
  const OPEN = 9, ZERO = Date.UTC(2026, 11, 30), HOUR = 36e5, FULL = 864e5;
  const f = new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Melbourne', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric' });
  const wall = t => Object.fromEntries(f.formatToParts(t).map(p => [p.type, +p.value])); // the clock on a Melbourne wall
  const at = t => { const w = wall(t); return Math.round((Date.UTC(w.year, w.month - 1, w.day) - ZERO) / FULL) + (w.hour < OPEN ? 0 : 1); };
  const opens = n => { const t = ZERO + (n - 1) * FULL + OPEN * HOUR; return t - (wall(t - 11 * HOUR).hour === OPEN ? 11 : 10) * HOUR; }; // 11 hours ahead of UTC in summer, 10 in winter
  let n = 1, from = 0, until = 0;
  const now = () => { const t = Date.now(); if (t < from || t >= until) { n = Math.max(1, at(t)); from = opens(n); until = opens(n + 1); } return n; };
  return { now, at, opens, next: () => opens(now() + 1), date: n => new Date(ZERO + (n - 1) * FULL).toLocaleDateString('en-AU', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }) };
})();
