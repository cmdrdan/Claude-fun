/* The moths of one wood, day after day. Nothing here looks at the bark: only what gets eaten decides what comes next. */
(function (root) {
'use strict';
const M = root.Moth || require('./moth.js');
const CROWD = 20, FULL = 12;
/* a wood: { place, day, next, moths: [{ id, g, m }], line: { id: [g, m, day] }, log: [] }. m is the mother. */
function start(place, r) { const w = { place, day: 1, next: 1, moths: [], line: {}, log: [], soot: 0, smoke: 0 }; for (let i = 0; i < CROWD; i++) w.moths.push({ id: w.next++, g: M.wild(r), m: 0 }); for (const x of w.moths) w.line[x.id] = [x.g, 0, 1]; return w; }
/* where they sit: not on top of each other, not over the edge. W and H in moth lengths. */
function seats(w, W, H, r) {
  let gap = Math.min(1.5, Math.sqrt(W * H / CROWD) * .8); const out = []; const edge = .72; let tries = 0;
  while (out.length < w.moths.length) { const x = edge + r() * (W - 2 * edge), y = edge + r() * (H - 2 * edge); if (out.every(p => Math.hypot(p.x - x, p.y - y) > gap)) { out.push({ x, y, turn: M.sits(w.moths[out.length].g, r) }); tries = 0; } else if (++tries > 400) { gap *= .93; tries = 0; } } return out;
}
/* The night: the moths that were not eaten have young, and a new crowd of twenty hatches. */
function night(w, eaten, r) {
  const gone = new Set(eaten), live = w.moths.filter(x => !gone.has(x.id)); w.day++; if (w.smoke) w.soot = Math.max(0, Math.min(1, Math.round((w.soot + w.smoke * .125) * 1000) / 1000)); if (w.soot === 0 && w.smoke < 0) w.smoke = 0;
  const next = []; if (!live.length) { for (let i = 0; i < CROWD; i++) next.push({ id: w.next++, g: M.wild(r), m: 0 }); }
  else { const order = live.map(x => [r(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]); for (let i = 0; i < CROWD; i++) { const p = order[i % order.length]; let q = p; if (live.length > 1) while (q === p) q = live[Math.floor(r() * live.length)]; next.push({ id: w.next++, g: M.young(p.g, q.g, r), m: p.id }); } }
  w.moths = next; for (const x of next) w.line[x.id] = [x.g, x.m, w.day];
  /* keep only the mothers of those alive now */
  const keep = {}; for (const x of next) { let id = x.id; while (id && w.line[id] && !keep[id]) { keep[id] = w.line[id]; id = w.line[id][1]; } } w.line = keep; return w;
}
/* a moth, its mother, her mother, and so on back to the first day: oldest first */
function mothers(w, id) { const out = []; while (id && w.line[id]) { const [g, m, day] = w.line[id]; out.push({ id, g, day }); id = m; } return out.reverse(); }
const api = { CROWD, FULL, start, seats, night, mothers };
root.Wood = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
