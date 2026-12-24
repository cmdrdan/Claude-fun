/* parts.js: where every part of the clock sits, how the wheels are cut so that their teeth fit, and
   how far each one has turned. Metres, y up, the hinge of the pendulum at 0,0. No drawing in here. */
(function (root) {
'use strict';
const M = root.Mech || (typeof require !== 'undefined' ? require('./mech.js') : null);
const TAU = Math.PI * 2, SMALL = 8, GREAT = 96, MOD = 0.0026, MOD2 = 0.0015;
const DIAL = [0, -0.28], RING = { inner: 0.302, outer: 0.372, hoop: 0.392 }, FLOOR = -1.22, SHELF = -0.735, DRUM = 0.033, KEEP = 0.75;
const THREAD = 0.0007;       /* one turn of the nut moves the bob this far */

/* ---- how the wheels follow the tick wheel ---- */
/* turns of the tick wheel for one turn of the hour arbor (the minute hand), and of the great wheel */
const slower = q => (q.a / SMALL) * (q.b / SMALL), slowest = q => slower(q) * GREAT / SMALL;
/* turns of the minute hand for one of the hour hand: a small wheel (120 - big) drives each big one */
const twelve = q => (q.c / (120 - q.c)) * (q.d / (120 - q.d));
/* the machine's numbers for a set of parts. The slow end carries the great wheel and its drum. */
function machine(q) {
  const slow = q.slow, r = slow ? DRUM : 0.01;
  return { N: q.N, L: q.L - (q.nut || 0) * THREAD, mass: q.mass, drum: r, down: slow ? slowest(q) : 1, keep: slow ? KEEP : 1, air: q.air || M.DEFAULT.air, rub: q.rub || M.DEFAULT.rub, g: q.g || M.G };
}

/* ---- wheels ---- */
/* half the shape of one tooth of a big wheel: how far out, and how wide on each side (as an angle) */
function bigTooth(n, mod) {
  const r = n * mod / 2, half = TAU / n * 0.235, out = 1.05 * mod, deep = 1.25 * mod, p = [[r - deep, half * 1.12], [r, half]];
  for (let i = 1; i <= 7; i++) { const t = i / 7; p.push([r + out * Math.sin(t * Math.PI / 2 * 0.96), half * Math.sqrt(1 - t * t * 0.97) * (1 - 0.12 * t)]); }
  return p;
}
/* the small wheel that fits it: roll the big wheel past, and leave only what its teeth never touch */
function smallTooth(nb, ns, mod) {
  const T = bigTooth(nb, mod), rb = nb * mod / 2, rs = ns * mod / 2, d = rb + rs, lo = rs - 1.25 * mod, hi = rs + 0.95 * mod, bins = 26, wide = new Float64Array(bins).fill(0);
  const pts = []; for (let i = 0; i < T.length - 1; i++) for (let k = 0; k < 6; k++) { const t = k / 6; pts.push([T[i][0] + (T[i + 1][0] - T[i][0]) * t, T[i][1] + (T[i + 1][1] - T[i][1]) * t]); } pts.push(T[T.length - 1]);
  for (let u = -1.6; u <= 1.6; u += 0.01) { const ab = u * TAU / nb, as = -u * TAU / ns;
    for (const [r, h] of pts) for (const s of [-1, 1]) {
      const a = ab + s * h, x = d - r * Math.cos(a), y = r * Math.sin(a), q = Math.hypot(x, y); if (q > hi + mod * 0.05) continue;
      /* seen from the small wheel, the gap that belongs to this tooth lies at angle -as */
      let g = Math.atan2(y, x) + as; g = Math.abs(g); const b = Math.max(0, Math.min(bins - 1, Math.round((q - lo) / (hi - lo) * (bins - 1)))); if (g > wide[b]) wide[b] = g;
    } }
  for (let b = bins - 2; b >= 0; b--) if (wide[b] === 0) wide[b] = b ? wide[b + 1] : wide[b + 1];
  const half = TAU / ns / 2, slack = 0.05 * TAU / ns, p = []; for (let b = 0; b < bins; b++) { const w = half - wide[b] - slack; if (w <= 0.012 * TAU / ns) break; p.push([lo + (hi - lo) * b / (bins - 1), Math.min(w, half * 0.8)]); }
  return p;
}
/* the whole outline, tooth 0 pointing right */
function outline(n, tooth) {
  const pts = []; for (let k = 0; k < n; k++) { const m = k / n * TAU; for (let i = 0; i < tooth.length; i++) pts.push(polar(tooth[i][0], m - tooth[i][1])); for (let i = tooth.length - 1; i >= 0; i--) pts.push(polar(tooth[i][0], m + tooth[i][1])); }
  return pts;
}
const polar = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
const big = (n, mod) => ({ n, mod, r: n * mod / 2, foot: n * mod / 2 - 1.25 * mod, pts: outline(n, bigTooth(n, mod)) });
const small = (nb, ns, mod) => ({ n: ns, mod, r: ns * mod / 2, foot: ns * mod / 2 - 1.25 * mod, pts: outline(ns, smallTooth(nb, ns, mod)) });

/* ---- places ---- */
function plan(q) {
  const e = M.escapement(q.N), C = [0, -e.D], O = DIAL, d = C[1] - O[1];
  const mod = Math.max(MOD, (d + 0.003) * 2 / (q.a + q.b + 2 * SMALL)), r1 = (q.a + SMALL) / 2 * mod, r2 = (q.b + SMALL) / 2 * mod, u = (d * d + r1 * r1 - r2 * r2) / (2 * d), T = [Math.sqrt(Math.max(0, r1 * r1 - u * u)), C[1] - u];
  const r3 = (GREAT + SMALL) / 2 * mod, W = [O[0] - r3 * Math.cos(0.262), O[1] - r3 * Math.sin(0.262)], r4 = 60 * MOD2, Q = [O[0] + r4 * Math.cos(-1.15), O[1] + r4 * Math.sin(-1.15)];
  return { e, mod, C, O, T, W, Q, key: [q.N, q.a, q.b].join() };
}
/* Set tooth into gap: the turn that gear 2 needs so that it meshes with gear 1 across the line between them. */
function mesh(p1, a1, n1, p2, n2) { const b = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]), f1 = (b - a1) * n1 / TAU, f2 = 0.5 - f1; return b + Math.PI - f2 * TAU / n2; }

const api = { SMALL, GREAT, MOD, MOD2, DIAL, RING, FLOOR, SHELF, DRUM, KEEP, THREAD, slower, slowest, twelve, machine, bigTooth, smallTooth, outline, big, small, plan, mesh, polar };
if (typeof module !== 'undefined') module.exports = api; root.Parts = api;
})(typeof self !== 'undefined' ? self : globalThis);
