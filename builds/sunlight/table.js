/* Draws what lies on the table, over the light: walls, pieces, flowers and the turning handle. Also knows what is under a finger. */
(function (root) {
'use strict';
const L = root.Light, W = 160, H = 100, PI = Math.PI, TAU = PI * 2;
/* the outline of each kind of piece as a run of points, for drawing and for touching */
const OUT = {}; for (const [k, p] of Object.entries(L.PIECES)) OUT[k] = outline(p.edges);
function outline(edges) { /* walk the edges end to end */ const runs = edges.map(e => { if (e[0] === 's') return [[e[1], e[2]], [e[3], e[4]]]; const n = Math.max(6, Math.ceil(Math.abs(e[5] - e[4]) * 14)), o = []; for (let i = 0; i <= n; i++) { const a = e[4] + (e[5] - e[4]) * i / n; o.push([e[1] + e[3] * Math.cos(a), e[2] + e[3] * Math.sin(a)]); } return o; }); const out = runs.shift().slice(), near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < .02; while (runs.length) { const end = out[out.length - 1]; let i = runs.findIndex(r => near(r[0], end)); if (i < 0) { i = runs.findIndex(r => near(r[r.length - 1], end)); if (i < 0) break; runs[i].reverse(); } out.push(...runs.splice(i, 1)[0].slice(1)); } return out; }
const size = k => Math.max(...OUT[k].map(p => Math.hypot(p[0], p[1])));
const LOOK = { glass: ['rgba(214,236,232,.10)', 'rgba(226,244,240,.86)'], heavy: ['rgba(240,232,208,.12)', 'rgba(250,240,214,.9)'], water: ['rgba(150,205,240,.13)', 'rgba(178,220,246,.86)'], diamond: ['rgba(255,255,255,.13)', 'rgba(255,255,255,.95)'] };

/* ---------- flowers, seen from above; o runs from 0, a bud, to 1, wide open ---------- */
const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
function ring(c, n, turn, len, wide, o, fill, shape) { for (let i = 0; i < n; i++) { const g = ease(o * 1.5 - .5 * ((i * 7) % n) / n); if (g < .02) continue; c.save(); c.rotate(turn + i * TAU / n); c.scale(.35 + .65 * g, g); c.fillStyle = typeof fill === 'function' ? fill(i) : fill; c.beginPath(); shape(c, len, wide); c.fill(); c.restore(); } }
const slim = (c, l, w) => { c.moveTo(0, 0); c.bezierCurveTo(-w, -l * .3, -w, -l * .96, 0, -l); c.bezierCurveTo(w, -l * .96, w, -l * .3, 0, 0); };
const broad = (c, l, w) => { c.moveTo(0, 0); c.bezierCurveTo(-w * .9, -l * .2, -w * 1.25, -l, -w * .35, -l); c.quadraticCurveTo(0, -l * .9, w * .35, -l); c.bezierCurveTo(w * 1.25, -l, w * .9, -l * .2, 0, 0); };
const heart = (c, l, w) => { c.moveTo(0, 0); c.bezierCurveTo(-w * .5, -l * .3, -w * 1.2, -l * .5, -w * .8, -l * .85); c.bezierCurveTo(-w * .55, -l * 1.05, -w * .1, -l, 0, -l * .82); c.bezierCurveTo(w * .1, -l, w * .55, -l * 1.05, w * .8, -l * .85); c.bezierCurveTo(w * 1.2, -l * .5, w * .5, -l * .3, 0, 0); };
const trumpet = (c, l, w) => { c.moveTo(0, 0); c.quadraticCurveTo(-w * .2, -l * .5, -w, -l * .9); c.lineTo(-w * .5, -l * .84); c.lineTo(-w * .32, -l); c.lineTo(0, -l * .86); c.lineTo(w * .32, -l); c.lineTo(w * .5, -l * .84); c.lineTo(w, -l * .9); c.quadraticCurveTo(w * .2, -l * .5, 0, 0); };
const dot = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const FLOWER = {
  daisy(c, R, o) { ring(c, 17, .1, R, R * .17, o, i => i % 2 ? '#ffffff' : '#ece7f0', slim); dot(c, 0, 0, R * (.16 + .16 * o), '#f5b81f'); dot(c, -R * .05 * o, -R * .06 * o, R * .12 * o, '#ffd95e'); },
  poppy(c, R, o) { ring(c, 2, .5, R, R * .78, o, '#c9221f', broad); ring(c, 2, .5 + PI / 2, R * .94, R * .8, o, '#ea3a2c', broad); dot(c, 0, 0, R * .26 * o, '#2a1026'); if (o > .4) for (let i = 0; i < 12; i++) dot(c, Math.cos(i * TAU / 12) * R * .33 * o, Math.sin(i * TAU / 12) * R * .33 * o, R * .035, '#2a1026'); dot(c, 0, 0, R * .09 * o, '#b7c46a'); },
  marigold(c, R, o) { ring(c, 13, 0, R, R * .3, o, i => i % 2 ? '#f6a21a' : '#ffb52e', broad); ring(c, 11, .2, R * .72, R * .26, o, i => i % 2 ? '#ffc53d' : '#ffb01f', broad); ring(c, 8, .1, R * .44, R * .2, o, '#ffd866', broad); dot(c, 0, 0, R * .12, '#e08a10'); },
  clover(c, R, o, n = 3) { ring(c, n, .3, R, R * (n > 3 ? .62 : .78), o, i => ['#3f9c46', '#4fae52', '#46a54b', '#57b65a'][i], heart); for (let i = 0; i < n; i++) { const g = ease(o * 1.5 - .3); if (g < .1) continue; c.save(); c.rotate(.3 + i * TAU / n); c.strokeStyle = '#a5dd96'; c.lineWidth = R * .06; c.beginPath(); c.moveTo(-R * .34 * g, -R * .5 * g); c.quadraticCurveTo(0, -R * .74 * g, R * .34 * g, -R * .5 * g); c.stroke(); c.restore(); } },
  cornflower(c, R, o) { ring(c, 10, 0, R, R * .32, o, i => i % 2 ? '#3f62e0' : '#5478f2', trumpet); ring(c, 7, .3, R * .55, R * .2, o, '#2f47b8', trumpet); dot(c, 0, 0, R * .17 * (.4 + .6 * o), '#6b3fb0'); },
  violet(c, R, o) { ring(c, 5, PI, R, R * .5, o, i => ['#8a55dc', '#7440c8', '#6a37bd', '#6a37bd', '#7440c8'][i], broad); if (o > .3) for (const a of [-.35, 0, .35]) { c.save(); c.rotate(PI + a); c.strokeStyle = '#2d1360'; c.lineWidth = R * .04; c.beginPath(); c.moveTo(0, -R * .12); c.lineTo(0, -R * .5 * o); c.stroke(); c.restore(); } dot(c, 0, 0, R * .15 * o, '#ffd24a'); },
};
function flower(c, kind, x, y, r, R, o, tint, four) {
  c.save(); c.translate(x, y); dot(c, 0, 0, r * 1.02, tint); dot(c, 0, 0, r * .84, '#3a2430'); /* the bud and its two leaves */
  const b = 1 - ease(o * 2); if (o < .98) { c.save(); c.rotate(.6); for (const a of [0, PI]) { c.save(); c.rotate(a); c.fillStyle = '#5f9c55'; c.beginPath(); slim(c, r * .95, r * .3); c.fill(); c.restore(); } c.restore(); } FLOWER[kind](c, R, o, four ? 4 : 3); if (b > .01) { c.globalAlpha = Math.min(1, b * 1.4); dot(c, 0, 0, r * .36, '#86bd6c'); dot(c, 0, 0, r * .2, tint); c.globalAlpha = 1; } c.restore();
}

/* ---------- one piece, with its middle at the origin; u is the size of one table unit in pixels ---------- */
function piece(c, kind, u, o = {}) {
  const p = L.PIECES[kind], pts = OUT[kind], bold = o.bold || 1; c.lineJoin = c.lineCap = 'round'; const path = () => { c.beginPath(); pts.forEach((q, i) => (i ? c.lineTo(q[0] * u, q[1] * u) : c.moveTo(q[0] * u, q[1] * u))); };
  if (p.does !== 'glass') { path(); if (o.ghost) { c.setLineDash([5, 5]); c.lineWidth = 3; c.strokeStyle = o.ghost; c.stroke(); c.setLineDash([]); return; } c.lineWidth = Math.max(5, .95 * u) * bold; c.strokeStyle = p.does === 'mirror' ? '#8d8797' : 'rgba(150,146,166,.75)'; c.stroke(); c.lineWidth = Math.max(2, .4 * u) * bold; c.strokeStyle = '#f4f2fb'; if (p.does === 'half') { c.lineCap = 'butt'; c.setLineDash([u * 1.2, u * 1.2]); } c.stroke(); c.setLineDash([]); return; }
  path(); c.closePath(); if (o.ghost) { c.setLineDash([5, 5]); c.lineWidth = 2; c.strokeStyle = o.ghost; c.stroke(); c.setLineDash([]); return; } const [f, l] = LOOK[p.of]; c.fillStyle = f; c.fill(); c.lineWidth = Math.max(1.4, .2 * u) * bold; c.strokeStyle = l; c.stroke();
  if (kind === 'gem' || kind === 'paste') { c.lineWidth *= .5; c.globalAlpha = .4; c.beginPath(); for (const [a, b] of [[[-13, -1.2], [13, -1.2]], [[-7.5, -6], [-4.5, -1.2]], [[-4.5, -1.2], [0, 10.6]], [[4.5, -1.2], [0, 10.6]], [[7.5, -6], [4.5, -1.2]], [[0, -6], [-4.5, -1.2]], [[0, -6], [4.5, -1.2]]]) { c.moveTo(a[0] * u, a[1] * u); c.lineTo(b[0] * u, b[1] * u); } c.stroke(); c.globalAlpha = 1; }
  if (kind === 'drop') { c.globalAlpha = .55; c.lineWidth = Math.max(1.5, .35 * u); c.beginPath(); c.arc(0, 0, 9.6 * u, PI * 1.08, PI * 1.36); c.stroke(); c.globalAlpha = 1; }
}

class Table {
  constructor(canvas) { this.canvas = canvas; this.c = canvas.getContext('2d'); }
  size(w, h, dpr, tall) { this.w = w; this.h = h; this.dpr = dpr; this.tall = tall; this.u = (tall ? h : w) / W; this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr); }
  /* the table lies on its side on a tall screen, so the sun comes in from above */
  to(x, y) { const u = this.u; return this.tall ? [(H - y) * u, x * u] : [x * u, y * u]; }
  from(sx, sy) { const u = this.u; return this.tall ? [sy / u, H - sx / u] : [sx / u, sy / u]; }
  /* how a direction on the table looks on the screen */
  get spin() { return this.tall ? PI / 2 : 0; }
  hit(pieces, sx, sy, slack) { let best = slack, at = -1; const [x, y] = this.from(sx, sy); pieces.forEach((p, i) => { if (p.fixed) return; const c = Math.cos(p.a), s = Math.sin(p.a), dx = x - p.x, dy = y - p.y, q = [dx * c + dy * s, -dx * s + dy * c], pts = OUT[p.kind]; let d = 1e9, inside = false; for (let k = 0, j = pts.length - 1; k < pts.length; j = k++) { const a = pts[j], b = pts[k], ex = b[0] - a[0], ey = b[1] - a[1], t = Math.max(0, Math.min(1, ((q[0] - a[0]) * ex + (q[1] - a[1]) * ey) / (ex * ex + ey * ey || 1))); d = Math.min(d, Math.hypot(q[0] - a[0] - ex * t, q[1] - a[1] - ey * t)); if ((a[1] > q[1]) !== (b[1] > q[1]) && q[0] < ex * (q[1] - a[1]) / ey + a[0]) inside = !inside; } d *= this.u; if (inside && L.PIECES[p.kind].does === 'glass') d = Math.min(d, 2); if (d <= best) { best = d; at = i; } }); return at; }
  /* a drop is the same all round, so there is nothing to turn */
  turns(p) { return p.kind !== 'drop'; }
  /* the four places where the turning handle could sit */
  sides(p, reach = 0) { const r = Math.max(reach, size(p.kind) * this.u * (p.kind === 'rod' ? .7 : 1) + 30), [cx, cy] = this.to(p.x, p.y); return [-PI / 2, PI / 2, 0, PI].map(q => { const a = p.a + q + this.spin; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, r]; }); }
  /* where it does sit. It keeps its side as long as there is room; when it has to choose, it takes a side with room and as little light on it as possible (p.lit), so that it does not hide what you are looking at */
  grip(p, reach = 0) {
    const at = this.sides(p, reach), room = ([x, y]) => Math.min(x - 24, y - 24, this.w - 24 - x, this.h - 24 - y, 0); if (p.side === undefined || (!p.held && room(at[p.side]) < -.5)) { let best = -1e9; at.forEach((q, i) => { const v = room(q) * 1000 - (p.lit ? p.lit[i] : 0); if (v > best + .5) { best = v; p.side = i; } }); }
    return at[p.side];
  }
  draw(s) {
    const { c, u, dpr } = this; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, this.w, this.h); const line = (x1, y1, x2, y2) => { const a = this.to(x1, y1), b = this.to(x2, y2); c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); };
    c.lineCap = 'butt'; for (const p of s.panes || []) { const m = (p.lo + p.hi) / 2; c.lineWidth = Math.max(5, 1.1 * u); c.strokeStyle = m > 600 ? '#e23a30' : m < 510 ? '#3c62ec' : '#46a54b'; line(p.x1, p.y1, p.x2, p.y2); }
    /* walls end square, or a small hole between two of them would be painted shut; where two of them meet, the corner is filled */ const ends = (s.walls || []).flatMap(w => [w.slice(0, 2), w.slice(2)]), corners = ends.filter((e, i) => ends.some((q, k) => k < i && q[0] === e[0] && q[1] === e[1])); for (const pass of [['#1a0f1c', 1.9], ['#8a5a72', 1.35], ['#a97890', .5]]) { const l = pass[1] * Math.max(u, 4.4); c.strokeStyle = pass[0]; c.lineWidth = l; for (const w of s.walls || []) line(...w); for (const e of corners) dot(c, ...this.to(...e), l / 2, pass[0]); }
    /* the edge of the shutters, with the crack in it */ const t = Math.max(6, 1.1 * u), cuts = s.lamps.map(l => [l.y - l.w / 2 - .25, l.y + l.w / 2 + .25]).sort((a, b) => a[0] - b[0]); c.lineCap = 'butt'; c.strokeStyle = s.edge || '#b97a12'; c.lineWidth = t * 2; let y = 0; for (const [a, b] of [...cuts, [H, H]]) { if (a > y) line(0, y, 0, a); y = b; } c.strokeStyle = '#fffdf2'; for (const [a, b] of cuts) line(0, a, 0, b);
    for (const g of s.ghosts || []) { const [x, q] = this.to(g.x, g.y); c.save(); c.translate(x, q); c.rotate(g.a + this.spin); piece(c, g.kind, u, { ghost: '#ffd84d' }); c.restore(); }
    s.plants.forEach((p, i) => { const [x, q] = this.to(p.x, p.y), r = (p.r || 3) * u; flower(c, p.kind, x, q, r, Math.max(r * 2, 4.6 * u, 17), s.open[i] || 0, TINT[p.kind], s.four); });
    s.pieces.forEach((p, i) => { const [x, q] = this.to(p.x, p.y); c.save(); c.translate(x, q); c.rotate(p.a + this.spin); piece(c, p.kind, u, { bold: i === s.sel && !s.quiet ? 1.25 : 1 }); if (p.fixed) for (const v of p.kind === 'rod' ? [] : [0]) { dot(c, 0, v, 4, '#b99ab0'); c.strokeStyle = '#3a2430'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-2.6, -1.4); c.lineTo(2.6, 1.4); c.stroke(); } c.restore(); });
    const p = s.pieces[s.sel]; if (p && !s.quiet && this.turns(p)) { const [gx, gy] = this.grip(p, s.reach), [x, q] = this.to(p.x, p.y), l = Math.hypot(gx - x, gy - q) || 1; c.strokeStyle = 'rgba(255,216,77,.75)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, q); c.lineTo(gx - (gx - x) / l * 14, gy - (gy - q) / l * 14); c.stroke(); dot(c, x, q, 3, '#ffd84d'); dot(c, gx, gy, 14, '#ffd84d'); c.strokeStyle = '#2a1428'; c.fillStyle = '#2a1428'; c.lineWidth = 2; c.beginPath(); c.arc(gx, gy, 6.5, -2.5, .9); c.stroke(); c.save(); c.translate(gx + 6.5 * Math.cos(.9), gy + 6.5 * Math.sin(.9)); c.rotate(.9 + PI / 2); c.beginPath(); c.moveTo(-1.5, -4); c.lineTo(5, 0); c.lineTo(-1.5, 4); c.fill(); c.restore(); }
  }
}
const TINT = { daisy: '#f2eef6', poppy: '#e23a30', marigold: '#ffb01f', clover: '#4fae52', cornflower: '#4468ea', violet: '#8450d6' };
root.Table = Table; Object.assign(root.Table, { piece, flower, size, OUT, TINT });
})(typeof globalThis !== 'undefined' ? globalThis : this);
