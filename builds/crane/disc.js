/* Disc: a round paper with four creases that meet in the middle. Four stiff parts, one free movement. It stops when two parts lie on each other. */
(() => {
  'use strict';
  const { spin, dot, cross, len } = typeof module !== 'undefined' ? require('./moves.js') : globalThis.Moves, O = [0, 0, 0], ray = t => [Math.cos(t), Math.sin(t), 0], TAU = 2 * Math.PI;
  /* the fold angle at crease c between the parts that hold p (before) and q (after): 0 is flat */
  const fold = (p, c, q) => { const u = cross(c, p), v = cross(c, q), k = Math.max(-1, Math.min(1, -dot(u, v) / len(u) / len(v))); return Math.acos(k) * Math.sign(dot(cross(u, v), c) || 1); };
  /* creases: four directions, in turning order. t: how far crease 1 is folded, 0 to PI. Gives the four directions in space, or null when it cannot go on. */
  const pose = (dirs, t, way = 0) => { const [a, b, c, d] = dirs, c1 = ray(a), c2 = ray(b), c3 = spin(ray(c), O, c2, t), need = Math.cos(d - c), start = ray(d), p = dot(start, c1), side = [start[0] - c1[0] * p, start[1] - c1[1] * p, 0], up = cross(c1, start), A = dot(side, c3), B = dot(up, c3), D = need - p * dot(c1, c3), R = Math.hypot(A, B); if (R < 1e-9 || Math.abs(D) > R + 1e-7) return null; const m = Math.atan2(B, A), h = Math.acos(Math.max(-1, Math.min(1, D / R))), pick = [m + h, m - h].map(w => Math.atan2(Math.sin(w), Math.cos(w))); const w = pick.sort((x, y) => x - y)[way]; const c4 = spin(start, O, c1, w), r = [c1, c2, c3, c4], folds = r.map((_, i) => fold(r[(i + 3) % 4], r[i], r[(i + 1) % 4])); return { rays: r, folds }; };
  /* go on until a crease is shut. Gives the last t and how far the crease that is least shut still stands open. */
  const one = (dirs, way) => { let t = 0, last = pose(dirs, 0.001, way), stop = 0; for (let i = 1; i <= 720; i++) { const x = i / 720 * Math.PI, p = pose(dirs, x, way); if (!p) break; if (last && i > 2 && p.folds.some((v, k) => Math.abs(v) < Math.abs(last.folds[k]) - 0.08)) break; last = p; stop = x; t = x; if (p.folds.some(v => Math.abs(v) > Math.PI - 0.006)) break; } return { t: stop || t, open: last ? Math.max(...last.folds.map(v => Math.PI - Math.abs(v))) : Math.PI, folds: last?.folds || [0, 0, 0, 0], way }; };
  /* there are two ways to begin; take the one that gets flatter */
  const press = dirs => [0, 1].map(w => one(dirs, w)).sort((a, b) => a.open - b.open)[0];
  const angles = dirs => dirs.map((d, i) => ((dirs[(i + 1) % 4] - d + TAU) % TAU) * 180 / Math.PI), sums = dirs => { const a = angles(dirs); return [a[0] + a[2], a[1] + a[3]]; };
  const api = { pose, press, angles, sums, ray }; if (typeof module !== 'undefined') module.exports = api; else globalThis.Disc = api;
})();
