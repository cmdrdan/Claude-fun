/* draw.js: the picture. It is told where things are and paints them; it never decides anything.
   What you see is what the machine feels: the teeth and claws are drawn from the very corners that touch. */
(function () {
'use strict';
const M = Mech, P = Parts, TAU = Math.PI * 2;
const DAY = { ground: '#dfe3a4', shade: '#c8cd84', ink: '#262b69', paper: '#fdfdf6', soft: '#8f976f', steel: '#d3d9ec', steel2: '#9ca7cd', brass: '#efc258', brass2: '#d49a35', paint: '#6f7ccb', paint2: '#515eb4', hand: '#262b69', red: '#df463c', red2: '#a92c2b', cord: '#6b5a2e', num: '#262b69', faint: '#c3c9a5' };
const NIGHT = { ground: '#20264f', shade: '#181d40', ink: '#e3e8ae', paper: '#2d3468', soft: '#8d95c4', steel: '#7f8bbb', steel2: '#5c679c', brass: '#a98a45', brass2: '#7d642f', paint: '#465099', paint2: '#374081', hand: '#e9efb0', red: '#e8574b', red2: '#a5322e', cord: '#c9bd8a', num: '#e9efb0', faint: '#475090' };
let pal = DAY; const setNight = on => { pal = on ? NIGHT : DAY; };

/* ---- outlines, kept once made ---- */
const kept = new Map(), keep = (key, make) => { let v = kept.get(key); if (!v) { if (kept.size > 80) kept.clear(); kept.set(key, v = make()); } return v; };
const poly = pts => { const p = new Path2D(); pts.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); return p; };
const disc = (r, x = 0, y = 0) => { const p = new Path2D(); p.arc(x, y, r, 0, TAU); return p; };
/* the openings between the arms of a wheel */
function windows(p, r0, r1, arms, w, turn = 0) {
  if (r1 - r0 < 0.004) return;
  for (let k = 0; k < arms; k++) { const m = turn + k / arms * TAU, n = m + TAU / arms, a1 = m + Math.asin(w / 2 / r1), b1 = n - Math.asin(w / 2 / r1), a0 = m + Math.asin(Math.min(1, w * 0.62 / r0)), b0 = n - Math.asin(Math.min(1, w * 0.62 / r0)); if (b0 <= a0) continue; p.moveTo(r1 * Math.cos(a1), r1 * Math.sin(a1)); p.arc(0, 0, r1, a1, b1); p.lineTo(r0 * Math.cos(b0), r0 * Math.sin(b0)); p.arc(0, 0, r0, b0, a0, true); p.closePath(); }
}
const wheelShape = (kind, n, mate, mod, arms) => keep([kind, n, mate, mod.toFixed(6), arms].join(), () => {
  const g = kind === 'big' ? P.big(n, mod) : P.small(mate, n, mod), p = poly(g.pts); if (arms) { const rim = g.foot - Math.max(0.0035, g.r * 0.075); windows(p, Math.max(0.011, g.r * 0.2), rim, arms, Math.max(0.0045, g.r * 0.085)); } return { p, g };
});
/* the tick wheel: tooth 0 at the top, turning clockwise */
const tickShape = e => keep('tick' + e.N, () => {
  const p = new Path2D(), rr = M.R - M.DEEP; let first = true;
  for (let k = 0; k < e.N; k++) { const a = -k * e.pitch, c = Math.cos(a), s = Math.sin(a), T = e.tooth; for (const i of [3, 2, 1, 0]) { const x = T[i][0] * c - T[i][1] * s, y = T[i][0] * s + T[i][1] * c; if (first) p.moveTo(x, y); else p.lineTo(x, y); first = false; } const f = Math.atan2(T[0][1], T[0][0]) + a, t = Math.atan2(T[3][1], T[3][0]) + a - e.pitch; p.arc(0, 0, rr, f, t, true); }
  p.closePath(); windows(p, 0.02, rr - 0.0075, 6, 0.0075, 0.2); return p;
});
const anchorShape = e => keep('anchor' + e.N, () => {
  const p = new Path2D(), L = e.left, R = e.right, hub = 0.0125, mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  /* corners: 0 the end that lets go, 1 behind it, 2 top behind, 3 top in front, 4 the bend of the face */
  p.moveTo(...L[0]); p.lineTo(...L[4]); p.lineTo(...L[3]); p.bezierCurveTo(L[3][0] - 0.012, L[3][1] + 0.022, -0.05, 0.004, -0.02, hub + 0.006); p.quadraticCurveTo(0, hub + 0.013, 0.02, hub + 0.006);
  const out = e.right; p.bezierCurveTo(0.05, 0.004, out[2][0] + 0.012, out[2][1] + 0.022, ...out[2]); p.lineTo(...out[1]); p.lineTo(...out[0]); p.lineTo(...out[4]); p.lineTo(...out[3]);
  const a = mix(out[3], [0.012, -0.012], 0.45), b = mix(L[2], [-0.012, -0.012], 0.45); p.bezierCurveTo(a[0] + 0.006, a[1] + 0.008, 0.03, -0.022, 0, -0.022); p.bezierCurveTo(-0.03, -0.022, b[0] - 0.006, b[1] + 0.008, ...L[2]); p.lineTo(...L[1]); p.closePath(); return p;
});
const weightSize = m => { const r = Math.min(0.062, 0.02 * Math.pow(m / 0.05, 0.155)); return { r, h: r * 2.6 }; };

/* ---- the painter ---- */
let ctx, px, dark = false;
const paint = (path, fill, line = 1.5, rule = 'evenodd', ink) => { if (dark) { ctx.fillStyle = pal.shade; ctx.fill(path, rule); return; } if (fill) { ctx.fillStyle = fill; ctx.fill(path, rule); } if (line) { ctx.lineWidth = line * px; ctx.strokeStyle = ink || pal.ink; ctx.stroke(path); } };
const stroke = (path, w, col, edge = 0) => { ctx.lineCap = 'round'; ctx.lineJoin = 'round'; if (dark) { ctx.strokeStyle = pal.shade; ctx.lineWidth = w; ctx.stroke(path); return; } if (edge) { ctx.strokeStyle = pal.ink; ctx.lineWidth = w + 2 * edge * px; ctx.stroke(path); } ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(path); };
const at = (x, y, a, f) => { ctx.save(); ctx.translate(x, y); if (a) ctx.rotate(a); f(); ctx.restore(); };
const line = (...pts) => { const p = new Path2D(); pts.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); return p; };
const text = (s, x, y, size, col, align = 'center') => { if (dark) return; ctx.save(); ctx.translate(x, y); ctx.scale(size / 100, -size / 100); ctx.font = '100px Federo, "Gill Sans", "Trebuchet MS", sans-serif'; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = col; ctx.fillText(s, 0, 0); if (size > 0.03) { ctx.lineWidth = 1.6; ctx.strokeStyle = col; ctx.strokeText(s, 0, 0); } ctx.restore(); };

function stand(s) {
  const O = P.DIAL, r = P.RING.hoop - 0.004, y0 = P.FLOOR, foot = [0.335, y0 + 0.02], hip = a => [O[0] + r * Math.cos(a), O[1] + r * Math.sin(a)];
  for (const sx of [-1, 1]) { const h = hip(-0.72); const q = new Path2D(); q.moveTo(sx * h[0], h[1]); q.quadraticCurveTo(sx * 0.262, -0.8, sx * foot[0], foot[1]); stroke(q, 0.024, pal.paint, 1.5); if (!dark) { ctx.strokeStyle = pal.paper; ctx.lineWidth = 1.2 * px; ctx.stroke(q); } }
  if (!s.dial) hoop();
  const base = new Path2D(); base.roundRect(-0.4, y0 - 0.05, 0.8, 0.05, 0.008); base.roundRect(-0.375, y0, 0.75, 0.022, 0.006); paint(base, pal.paint, 1.5, 'nonzero'); if (!dark) { ctx.strokeStyle = pal.paper; ctx.lineWidth = 1.2 * px; ctx.stroke(line([-0.385, y0 - 0.025], [0.385, y0 - 0.025])); }
}
function hoop() {
  const O = P.DIAL; const p = new Path2D(); p.arc(O[0], O[1], P.RING.hoop, 0, TAU); p.moveTo(O[0] + P.RING.hoop - 0.026, O[1]); p.arc(O[0], O[1], P.RING.hoop - 0.026, 0, TAU); paint(p, pal.paint);
  if (!dark) { ctx.strokeStyle = pal.paper; ctx.lineWidth = 1.2 * px; ctx.stroke(disc(P.RING.hoop - 0.013, O[0], O[1])); }
}
/* the plate that carries the pins of all the wheels */
function plate(s) {
  const q = s.plan, w = 0.017, pts = [[[0, 0.1], [0, 0]], [[0, 0], q.C]]; if (s.train) pts.push([q.C, q.T], [q.T, q.O], [q.C, q.O]); if (s.great) pts.push([q.O, q.W], [q.W, [P.DIAL[0] - 0.36, q.W[1] - 0.06]], [q.C, q.W]); if (s.motion) pts.push([q.O, q.Q]);
  if (s.train) pts.push([q.O, [0, P.DIAL[1] - 0.378]]);
  const all = new Path2D(); for (const [a, b] of pts) { all.moveTo(a[0], a[1]); all.lineTo(b[0], b[1]); } stroke(all, w, pal.paint, 1.5);
  if (s.pulley) { const a = new Path2D(); const R0 = P.RING.hoop - 0.013, y = s.pulley[1], x = Math.sqrt(R0 * R0 - (y - P.DIAL[1]) ** 2); a.moveTo(s.pulley[0], y); a.lineTo(x, y); stroke(a, 0.012, pal.paint, 1.5); }
}
const pin = (p, r = 0.005) => { if (!dark) paint(disc(r, p[0], p[1]), pal.steel); };
function gear(kind, n, mate, mod, arms, p, a, col) { const g = wheelShape(kind, n, mate, mod, arms); at(p[0], p[1], a, () => { paint(g.p, col, 1.3); if (!dark && arms) { ctx.strokeStyle = pal.ink; ctx.lineWidth = 0.7 * px; ctx.stroke(disc(g.g.foot - g.g.r * 0.018 - 0.0006)); } }); }

function pendulum(s) {
  const L = s.m.p.L, r = s.bob || 0.062;
  at(0, 0, s.m.th, () => {
    const end = -(L + r + 0.052); stroke(line([0, 0.004], [0, end]), 0.0062, pal.steel, 1.2);
    if (!dark) { ctx.lineWidth = 1 * px; ctx.strokeStyle = pal.ink; for (let i = 0; i < 9; i++) { const y = -(L + r + 0.012) - i * 0.0045; ctx.stroke(line([-0.0033, y - 0.001], [0.0033, y + 0.001])); } }
    paint(disc(r, 0, -L), pal.red); if (!dark) { ctx.lineWidth = 1.1 * px; ctx.strokeStyle = pal.ink; ctx.stroke(disc(r * 0.84, 0, -L)); ctx.strokeStyle = pal.paper; ctx.globalAlpha = 0.75; ctx.lineWidth = 2.4 * px; const g = new Path2D(); g.arc(0, -L, r * 0.92, 1.9, 2.75); ctx.stroke(g); ctx.globalAlpha = 1; paint(disc(0.0045, 0, -L), pal.paper, 1); }
    /* the nut under the bob */
    const y = -(L + r + 0.008), n = new Path2D(); n.roundRect(-0.0165, y - 0.013, 0.033, 0.013, 0.003); paint(n, s.nut ? pal.red : pal.steel); if (!dark) { ctx.lineWidth = 0.9 * px; ctx.strokeStyle = pal.ink; const f = s.nutTurn || 0; for (let i = 0; i < 6; i++) { const a = (i / 6 + f) % 1 * Math.PI, x = -Math.cos(a) * 0.0165; ctx.stroke(line([x, y - 0.0115], [x, y - 0.0015])); } }
  });
}
function weight(x, top, m, cordFrom) {
  const w = weightSize(m); if (!dark) { ctx.lineWidth = 1.8 * px; ctx.strokeStyle = pal.cord; ctx.lineCap = 'butt'; ctx.stroke(cordFrom); }
  const h = new Path2D(); h.moveTo(x - 0.004, top); h.lineTo(x - 0.0025, top + 0.012); h.lineTo(x + 0.0025, top + 0.012); h.lineTo(x + 0.004, top); h.closePath(); paint(h, pal.steel, 1.2);
  const b = new Path2D(); b.roundRect(x - w.r, top - w.h, w.r * 2, w.h, w.r * 0.22); paint(b, pal.red);
  const word = m < 1 ? Math.round(m * 1000) + ' g' : +m.toFixed(1) + ' kg'; text(word, x, top - w.h * 0.62, w.r * (word.length > 4 ? 0.62 : 0.74), dark ? pal.shade : '#fff8f0');
}
function anchor(s) { at(0, 0, s.m.th, () => { paint(anchorShape(s.plan.e), pal.steel, 1.6); }); pin([0, 0], 0.006); }

function ring(s) {
  const O = P.DIAL, a = P.RING.inner, b = P.RING.outer, p = keep('ring', () => { const q = new Path2D(); q.arc(O[0], O[1], b, 0, TAU); q.moveTo(O[0] + a, O[1]); q.arc(O[0], O[1], a, 0, TAU); return q; });
  paint(p, pal.paper, 1.6); if (dark) return;
  ctx.strokeStyle = pal.num; ctx.lineWidth = 1 * px; ctx.stroke(disc(b - 0.006, O[0], O[1])); ctx.stroke(disc(b - 0.013, O[0], O[1]));
  const m5 = keep('m5', () => { const q = new Path2D(), r = new Path2D(); for (let i = 0; i < 60; i++) { const t = i / 60 * TAU, c = Math.cos(t), z = Math.sin(t), g = i % 5 ? q : r; g.moveTo(O[0] + c * (b - 0.013), O[1] + z * (b - 0.013)); g.lineTo(O[0] + c * (b - 0.006), O[1] + z * (b - 0.006)); } return [q, r]; }); ctx.lineCap = 'butt'; ctx.stroke(m5[0]); ctx.lineWidth = 0.0042; ctx.stroke(m5[1]);
  for (let h = 1; h <= 12; h++) { const t = Math.PI / 2 - h / 12 * TAU, r = (a + b - 0.013) / 2; text(String(h), O[0] + r * Math.cos(t), O[1] + r * Math.sin(t) - 0.0152, 0.0445, pal.num); }
}
/* clockwise angles from the top */
function handShape(len, w, tail) { return keep('hand' + len + w, () => { const p = new Path2D(); p.moveTo(-w * 0.42, 0); p.lineTo(-w * 0.3, len * 0.62); p.bezierCurveTo(-w * 1.5, len * 0.7, -w * 0.9, len * 0.8, 0, len); p.bezierCurveTo(w * 0.9, len * 0.8, w * 1.5, len * 0.7, w * 0.3, len * 0.62); p.lineTo(w * 0.42, 0); p.lineTo(w * 0.62, -tail); p.quadraticCurveTo(0, -tail - w * 0.6, -w * 0.62, -tail); p.closePath(); return p; }); }
function hands(s) {
  const O = P.DIAL; if (s.hour !== null) at(O[0], O[1], -s.hour, () => { paint(handShape(0.215, 0.021, 0.03), pal.hand, 1.2, 'nonzero', pal.paper); });
  at(O[0], O[1], -s.minute, () => { paint(handShape(0.335, 0.0165, 0.045), pal.hand, 1.2, 'nonzero', pal.paper); if (s.grab) paint(disc(0.0125, 0, 0.262), pal.red, 1.2, 'nonzero', pal.paper); });
  paint(disc(0.014, O[0], O[1]), pal.hand, 1.2, 'nonzero', pal.paper); pin(O, 0.006);
}
function seconds(s) {
  const C = s.plan.C; if (s.small) { const r = 0.047, b = 0.0725; const p = new Path2D(); p.arc(C[0], C[1], b, 0, TAU); p.moveTo(C[0] + r, C[1]); p.arc(C[0], C[1], r, 0, TAU); paint(p, pal.paper, 1.3); if (!dark) { ctx.strokeStyle = pal.num; ctx.lineWidth = 0.9 * px; ctx.lineCap = 'butt'; ctx.stroke(keep('sec' + C[1], () => { const q = new Path2D(); for (let i = 0; i < 60; i++) { const t = i / 60 * TAU, k = i % 5 ? 0.0036 : 0.006; q.moveTo(C[0] + Math.cos(t) * b, C[1] + Math.sin(t) * b); q.lineTo(C[0] + Math.cos(t) * (b - k), C[1] + Math.sin(t) * (b - k)); } return q; })); for (const h of [15, 30, 45, 60]) { const t = Math.PI / 2 - h / 60 * TAU, k = 0.0565; text(String(h), C[0] + k * Math.cos(t), C[1] + k * Math.sin(t) - 0.0046, 0.0135, pal.num); } } }
  at(C[0], C[1], -s.second, () => { const p = new Path2D(); p.moveTo(-0.0022, -0.022); p.lineTo(-0.0009, 0.07); p.lineTo(0.0009, 0.07); p.lineTo(0.0022, -0.022); p.closePath(); paint(p, pal.hand, 0.8, 'nonzero', pal.paper); paint(disc(0.006), pal.hand, 0.8, 'nonzero', pal.paper); });
}
function brake(s) { const C = s.plan.C, on = s.brakeOn, x = C[0] - 0.079; stroke(line([x, C[1]], [x - 0.09, C[1] - 0.035]), 0.009, pal.red, 1.4); const p = new Path2D(); const w = 0.0105 - on * 0.002; p.ellipse(x, C[1], w, 0.02 + on * 0.004, 0, 0, TAU); paint(p, pal.red); }

/* ---- the whole picture ---- */
function scene(c, cam, s, size) {
  ctx = c; px = Math.max(0.5, Math.min(1, cam.k / 460)) / cam.k;     /* a small picture gets finer lines */ const m = s.m, q = s.plan, C = q.C;
  /* how far each wheel has turned (anticlockwise, from tooth 0 pointing right) */
  const tick = -m.ph, a1 = P.mesh(C, tick, P.SMALL, q.T, s.q.a), a2 = P.mesh(q.T, a1, P.SMALL, q.O, s.q.b), a3 = P.mesh(q.O, a2, P.SMALL, q.W, P.GREAT);
  ctx.save(); ctx.translate(size.w / 2, size.h / 2); ctx.scale(cam.k, -cam.k); ctx.translate(-cam.x, -cam.y);
  const direct = s.weight === 'fast', wx = direct ? 0.3 + 0.018 : q.W[0] - P.DRUM, ws = weightSize(m.p.mass), floor = direct ? P.SHELF : P.FLOOR + 0.022, top = floor + ws.h + m.h; s.pulley = direct ? [0.3, C[1] - 0.008] : null; s.weightAt = [wx, top - ws.h / 2, ws.r, ws.h];
  const cord = !s.weight ? null : direct ? (() => { const p = new Path2D(); p.moveTo(C[0], C[1] + 0.01); p.lineTo(0.3, C[1] + 0.01); p.arc(0.3, C[1] - 0.008, 0.018, Math.PI / 2, 0, true); p.lineTo(wx, top + 0.012); return p; })() : line([wx, q.W[1]], [wx, top + 0.012]);
  /* everything is painted twice: first its shadow on the wall, then the thing itself */
  const layers = [], layer = (dx, dy, f) => layers.push([dx, dy, f]);
  const lend = () => ({ paint, stroke, at, line, disc, pin, text, gear, windows, keep, weight, weightSize, pal, dark, px, ctx });
  layer(0.009, -0.012, () => { stand(s); if (s.bell) s.bell.draw(lend(), 'top'); });
  if (direct) layer(0.009, -0.012, () => { const b = new Path2D(); b.roundRect(0.24, P.SHELF - 0.018, 0.13, 0.018, 0.004); paint(b, pal.paint); });
  layer(0.013, -0.017, () => { if (s.pendulum) pendulum(s); });
  const drum = () => at(C[0], C[1], -m.ph, () => { paint(disc(0.0135), pal.brass, 1.2); if (!dark) { ctx.strokeStyle = pal.cord; ctx.lineWidth = 0.003; ctx.stroke(disc(0.0085)); } });
  layer(0.011, -0.014, () => {
    plate(s);
    if (direct) { at(0.3, C[1] - 0.008, -m.ph * 0.01 / 0.018, () => { const p = disc(0.018); windows(p, 0.006, 0.0125, 3, 0.004); paint(p, pal.brass, 1.2); }); pin([0.3, C[1] - 0.008], 0.0035); }
    if (s.great) { gear('big', P.GREAT, 0, q.mod, 6, q.W, a3, pal.brass); at(q.W[0], q.W[1], a3, () => { paint(disc(P.DRUM + 0.003), pal.brass2, 1.3); if (!dark) { ctx.strokeStyle = pal.cord; ctx.lineWidth = 0.004; ctx.stroke(disc(P.DRUM - 0.003)); } }); pin(q.W); }
    if (s.train) { gear('big', s.q.b, 0, q.mod, 5, q.O, a2, pal.brass); }
    if (s.great) gear('small', P.SMALL, P.GREAT, q.mod, 0, q.O, a2, pal.steel);
    if (s.train && direct) drum();
    if (s.wheel) at(C[0], C[1], -m.ph, () => paint(tickShape(q.e), pal.steel, 1.5));
    if (direct && !s.train) drum();
    if (s.train) gear('small', P.SMALL, s.q.a, q.mod, 0, C, tick, pal.steel);
    if (s.train) { gear('big', s.q.a, 0, q.mod, 5, q.T, a1, pal.brass); gear('small', P.SMALL, s.q.b, q.mod, 0, q.T, a1, pal.steel); pin(q.T, 0.0045); pin(q.O); }
    if (s.wheel) pin(C, 0.0045);
    if (s.anchor) anchor(s); else if (s.pendulum) pin([0, 0], 0.007);
    if (s.brake) brake(s);
    if (s.bell) s.bell.draw(lend(), 'works');
    if (s.weight) weight(wx, top, m.p.mass, cord);
  });
  if (s.dial) layer(0.009, -0.012, hoop);
  if (s.motion) layer(0.006, -0.008, () => { const f = P.MOD2, c = 120 - s.q.c, d = 120 - s.q.d, k1 = -s.minute, k2 = P.mesh(q.O, k1, c, q.Q, s.q.c), k3 = P.mesh(q.Q, k2, d, q.O, s.q.d); gear('big', s.q.d, 0, f, 5, q.O, k3, pal.brass); gear('big', s.q.c, 0, f, 5, q.Q, k2, pal.brass); gear('small', d, s.q.d, f, 0, q.Q, k2, pal.steel); gear('small', c, s.q.c, f, 0, q.O, k1, pal.steel); pin(q.Q); });
  if (s.dial) layer(0.006, -0.009, () => ring(s));
  if (s.hand1) layer(0.004, -0.006, () => seconds(s));
  if (s.minute !== null) layer(0.007, -0.01, () => hands(s));
  for (const d of [true, false]) { dark = d; for (const [dx, dy, f] of layers) { ctx.save(); if (d) ctx.translate(dx, dy); f(); ctx.restore(); } }
  if (s.touch) for (const c of m.c.slice(0, m.shown || 0)) if (c.ln > 0) { ctx.fillStyle = pal.paper; ctx.strokeStyle = pal.red; ctx.lineWidth = 2 * px; const d = disc(3.6 * px, c.x, c.y); ctx.fill(d); ctx.stroke(d); }
  ctx.restore();
}

/* a round glass over one place in the picture, joined to it the way a drawing shows a detail */
function glass(c, cam, s, size, g, what) {
  const k = g.r / what.r, sx = size.w / 2 + (what.x - cam.x) * cam.k, sy = size.h / 2 - (what.y - cam.y) * cam.k, sr = what.r * cam.k, a = Math.atan2(g.y - sy, g.x - sx), t = Math.acos(Math.max(-1, Math.min(1, (sr - g.r) / Math.hypot(g.x - sx, g.y - sy))));
  const hx = size.w / 2 + (P.DIAL[0] - cam.x) * cam.k, hy = size.h / 2 - (P.DIAL[1] - cam.y) * cam.k; c.save(); c.save(); c.beginPath(); c.rect(0, 0, size.w, size.h); c.arc(hx, hy, P.RING.hoop * cam.k, 0, TAU); c.clip('evenodd');       /* the joining lines stop at the edge of the clock */
  c.strokeStyle = pal.ink; c.lineWidth = 1.2; c.beginPath(); for (const u of [a + t, a - t]) { c.moveTo(sx + sr * Math.cos(u), sy + sr * Math.sin(u)); c.lineTo(g.x + g.r * Math.cos(u), g.y + g.r * Math.sin(u)); } c.stroke(); c.restore(); c.strokeStyle = pal.ink; c.lineWidth = 1; c.beginPath(); c.arc(sx, sy, sr, 0, TAU); c.stroke();
  c.fillStyle = pal.shade; c.beginPath(); c.arc(g.x + 8, g.y + 11, g.r + 9, 0, TAU); c.fill(); c.fillStyle = pal.ground; c.beginPath(); c.arc(g.x, g.y, g.r, 0, TAU); c.fill(); c.save(); c.clip(); s.touch = true; s.minute = s.hour = null; scene(c, { x: what.x, y: what.y, k }, s, { w: g.x * 2, h: g.y * 2 }); c.restore();
  c.lineWidth = 12; c.strokeStyle = pal.ink; c.beginPath(); c.arc(g.x, g.y, g.r + 4, 0, TAU); c.stroke(); c.lineWidth = 9; c.strokeStyle = pal.steel; c.stroke(); c.restore();
}
/* ---- the paper strip: a pen on the pendulum, and a dot for every tick ---- */
class Strip {
  constructor() { this.clear(1); }
  clear(scale) { this.scale = scale; this.dots = []; this.wave = []; this.phase = undefined; }     /* scale: seconds of paper in one hundred pixels */
  /* min and max of the swing in each pixel's worth of time */
  pen(t, th) { const b = Math.floor(t / this.scale * 100), w = this.wave, z = w[w.length - 1]; if (z && z.b === b) { if (th < z.lo) z.lo = th; if (th > z.hi) z.hi = th; } else { w.push({ b, lo: th, hi: th }); if (w.length > 2600) w.splice(0, 600); } }
  dot(t, kind = 0) { this.dots.push([t, kind]); if (this.dots.length > 900) this.dots.splice(0, 300); }
  draw(c, x, y, w, h, now, o) {
    const s = 100 / this.scale, X = t => x + w - 26 - (now - t) * s, mid = y + h / 2; c.save(); c.fillStyle = pal.ground; c.fillRect(0, y - 9, x * 2 + w, h + 90); c.fillStyle = pal.shade; c.fillRect(x + 3, y + 5, w, h); c.fillStyle = pal.paper; c.fillRect(x, y, w, h); c.beginPath(); c.rect(x, y, w, h); c.clip();
    if (o.lines) { c.strokeStyle = pal.steel2; c.lineWidth = 1; c.beginPath(); const p0 = this.phase || 0; for (let i = Math.ceil((now - w / s - p0) / o.lines); p0 + i * o.lines <= now + 26 / s; i++) { const u = Math.round(X(p0 + i * o.lines)) + 0.5; c.moveTo(u, y); c.lineTo(u, y + h); } c.stroke(); }
    if (o.wave) { const k = (h / 2 - 7) / o.wave; c.strokeStyle = pal.paint2; c.fillStyle = pal.paint; c.lineWidth = 1.6; c.lineJoin = 'round'; c.beginPath(); let go = false, last = null; for (const p of this.wave) { const u = X((p.b + 0.5) / 100 * this.scale); if (u < x - 4) continue; const a = mid - p.hi * k, b = mid - p.lo * k; if (!go) c.moveTo(u, a); go = true; if (last !== null && Math.abs(last - a) > Math.abs(last - b)) { c.lineTo(u, b); c.lineTo(u, a); last = a; } else { c.lineTo(u, a); c.lineTo(u, b); last = b; } } c.stroke(); }
    c.fillStyle = pal.ink; if (!o.nodots) for (const [t, kind] of this.dots) { const u = X(t); if (u < x - 6) continue; c.beginPath(); c.arc(u, o.wave ? y + h - 8 : mid, o.wave ? 3 : 4.2, 0, TAU); c.fill(); }
    c.strokeStyle = pal.ink; c.lineWidth = 2; c.beginPath(); c.moveTo(x + w - 26, y); c.lineTo(x + w - 26, y + h); c.stroke(); c.restore();
  }
}
self.Draw = { scene, glass, Strip, setNight, weightSize, pal: () => pal, DAY, NIGHT };
})();
