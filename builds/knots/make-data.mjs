/* Makes data.js. Not needed to use or test the page.
 *
 *   pip download --no-deps database_knotinfo==2026.12.16   (then unzip it)
 *   node make-data.mjs path/to/knotinfo_data_complete.csv
 *
 * From KnotInfo it takes only the name, the planar diagram code, whether the
 * knot equals its mirror image, and the unknotting number, for every prime knot
 * of up to ten crossings. The polynomials are worked out here by core.js, not
 * copied, and then compared with the published ones: it stops if any differ.
 * The drawer's shapes are relaxed here by rope.js.
 */
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url), here = dirname(fileURLToPath(import.meta.url));
const K = require('./core.js'), R = require('./rope.js');

const lines = readFileSync(process.argv[2], 'utf8').split('\n');
const head = lines[0].split('|'), col = (n) => head.indexOf(n);
const want = ['name', 'crossing_number', 'pd_notation', 'symmetry_type', 'unknotting_number', 'jones_polynomial', 'alexander_polynomial'].map(col);
const rows = lines.slice(2).map((l) => l.split('|')).filter((r) => +r[want[1]] >= 3 && +r[want[1]] <= 10).map((r) => want.map((i) => r[i]));

export function parsePoly(s) { // "t^(-2) - 3*t + 1"  ->  {power: coefficient}
  const m = {}; s = s.replace(/\s/g, '').replace(/\^\((-?\d+)\)/g, '^$1');
  for (const x of s.matchAll(/([+-]?)(\d*)\*?(t(?:\^(-?\d+))?)?/g)) { if (!x[0]) continue; const c = (x[1] === '-' ? -1 : 1) * (x[2] ? +x[2] : 1), e = x[3] ? (x[4] !== undefined ? +x[4] : 1) : 0; m[e] = (m[e] || 0) + c; }
  return m;
}
const listOf = (m) => { const k = Object.keys(m).map(Number).filter((e) => m[e]).sort((a, b) => a - b), c = []; for (let e = k[0]; e <= k[k.length - 1]; e++) c.push(m[e] || 0); return { lo: k[0], c }; };
const same = (a, b) => a.lo === b.lo && a.c.join() === b.c.join();

const knots = [], shapes = {}, published = [];
for (const [name, n, pdText, sym, un, jt, at] of rows) {
  const pd = JSON.parse(pdText), d = K.fromPD(pd), j = K.jones(d), a = K.alexander(d), pj = listOf(parsePoly(jt)), pa = listOf(parsePoly(at));
  if (pa.c.reduce((s, x) => s + x, 0) < 0) pa.c = pa.c.map((x) => -x);
  if (!K.isPlanarKnot(d) || pd.length !== +n || !same(j, pj) || a.join() !== pa.c.join()) throw new Error('does not match the published values: ' + name);
  published.push(name);
  knots.push([name, pd.map((x) => x.map((e) => e.toString(36)).join('')).join(''), /amphi/.test(sym) ? 1 : 0, un.replace(/[^\d,]/g, '').replace(',', '-'), j.lo, j.c.join(' '), a.join(' ')]);
}
console.log(published.length, 'knots, every Jones and Alexander polynomial as published');

K.useTable(knots.map((k) => ({ name: k[0], n: k[1].length / 4, twoSided: !!k[2], jones: { lo: k[4], c: k[5].split(' ').map(Number) }, alex: k[6].split(' ').map(Number) })));
const pack = (P) => P.map((p) => p.map((x) => Math.round((x + 30) * 21.6).toString(36).padStart(2, '0')).join('')).join('');
/* How handsome is a rope lying like this? Every gap between the strands should be
 * open and none tiny, the whole should be about as wide as it is high, and it should
 * look the same after part of a turn if it can. */
function looks(P, r, n) {
  const x0 = Math.min(...P.map((p) => p[0])), x1 = Math.max(...P.map((p) => p[0])), y0 = Math.min(...P.map((p) => p[1])), y1 = Math.max(...P.map((p) => p[1]));
  const cell = Math.max(x1 - x0, y1 - y0) / 90, w = Math.ceil((x1 - x0) / cell) + 8, h = Math.ceil((y1 - y0) / cell) + 8, g = new Uint8Array(w * h), Q = R.refit(P, 300), k = Math.ceil(r / cell);
  for (const p of Q) { const i = (p[0] - x0) / cell + 4, j = (p[1] - y0) / cell + 4; for (let a = -k; a <= k; a++) for (let b = -k; b <= k; b++) if (Math.hypot(a, b) * cell <= r) { const u = Math.round(i + a), v = Math.round(j + b); if (u >= 0 && v >= 0 && u < w && v < h) g[v * w + u] = 1; } }
  const holes = []; for (let s = 0; s < w * h; s++) { if (g[s]) continue; const q = [s]; g[s] = 1; let area = 0; while (q.length) { const t = q.pop(), u = t % w; area++; for (const e of [u && t - 1, u < w - 1 && t + 1, t - w, t + w]) if (e > 0 && e < w * h && !g[e]) { g[e] = 1; q.push(e); } } holes.push(area); }
  holes.shift(); const open = holes.filter((x) => x > 6), fair = (x1 - x0) * (y1 - y0) / cell / cell / (3 * (n + 1));
  const size = Math.max(x1 - x0, y1 - y0), aspect = Math.min(x1 - x0, y1 - y0) / size, m = [0, 1].map((q) => Q.reduce((s, p) => s + p[q], 0) / Q.length);
  let turnsInto = 0; for (const t of [2, 3, 4, 5, 6, 7, 8]) { const c = Math.cos(2 * Math.PI / t), s = Math.sin(2 * Math.PI / t); let d = 0, z = 0; for (let i = 0; i < Q.length; i += 5) { const x = Q[i][0] - m[0], y = Q[i][1] - m[1], u = c * x - s * y + m[0], v = s * x + c * y + m[1]; let b = 1e9; for (const p of Q) b = Math.min(b, Math.hypot(p[0] - u, p[1] - v)); d += b; z++; } turnsInto = Math.max(turnsInto, 1 - d / z / size / 0.04); }
  return 2 * open.length / (n + 1) + 1.3 * Math.min(1, Math.min(...open) / fair) * (open.length > n ? 1 : 0.4) + 1.1 * Math.min(1, aspect * 1.15) + 1.1 * Math.max(0, turnsInto);
}
const only = process.argv[3] ? process.argv[3].split(',') : null, keep = only ? require('./data.js') : null; // a few names: remake only those
for (const [name, pd] of knots) {
  const n = pd.length / 4; if (n > 8) continue;
  if (only && !only.includes(name)) { shapes[name] = pack(keep.shape(name)); continue; }
  const first = K.fromPD(pd.match(/..../g).map((x) => [...x].map((e) => parseInt(e, 36))));
  // The same knot can have several pictures with no crossing to spare. Find a few.
  const pictures = [first], known = new Set([K.canonical(first)]), rand = K.rng(3);
  for (let x = first, i = 0; i < 90 && pictures.length < (only ? 9 : 2); i++) { const st = K.strands(x, i % 2), run = st[Math.floor(rand() * st.length)], a = Math.floor(rand() * run.length), m = K.relay(x, rand() < 0.5 ? run : run.slice(a, a + 1), rand); if (!m || m.d.n !== n) continue; x = m.d; const c = K.canonical(x); if (!known.has(c)) { known.add(c); pictures.push(x); } }
  let best = null;
  const starts = pictures.flatMap((d) => { const f = K.faces(d).list; return [...f.map((x, i) => i).filter((i) => f[i].length > 2).sort((a, b) => f[b].length - f[a].length).slice(0, only ? 3 : 5), 'air'].map((mode) => ({ d, mode })); });
  for (const { d, mode } of starts) {
    const g = mode === 'air' ? R.drawDiagram(d) : R.drawRound(d, 0, mode); if (g.X.length !== n) continue;
    const rope = R.ropeFrom(g, g.top);
    if (mode === 'air') { for (let i = 0; i < 350; i++) rope.loosen(); const s = R.bestSide(rope.points(), 200, 200); if (s.crossings > n) continue; rope.set(R.turned(rope.points(), R.turnUp(s.dir))); }
    let c = rope.height();
    for (let i = 0; i < 520; i++) {
      rope.loosen(c, 0.5); c = Math.max(4.3 * rope.r, c * 0.96);
      if (i < 40 || i % 24) continue;
      if (rope.diagram().n !== n) { if (i > 200 && mode !== 'air') break; continue; }
      const gap = Math.min(...rope.clearance()) / rope.r; if (gap < 1.7) continue;
      const score = looks(rope.points(), rope.r, n) + 0.6 * Math.min(gap, 1.9) - 0.008 * rope.bare;
      if (!best || score > best.score) best = { score, gap, mode, i, P: rope.points(), r: rope.r };
    }
  }
  const P = R.refit(best.P, n < 6 ? 110 : 150), low = Math.min(...P.map((p) => p[2])), mid = [0, 1].map((k) => (Math.min(...P.map((p) => p[k])) + Math.max(...P.map((p) => p[k]))) / 2);
  shapes[name] = pack(P.map((p) => [p[0] - mid[0], p[1] - mid[1], p[2] - low]));
  const id = K.identify(K.fromVisits(K.readRope(P)));
  if (id.status !== 'named' || id.options[0].map((q) => q.name).join() !== name) throw new Error('shape lost its knot: ' + name);
  console.log(name, 'looks', best.score.toFixed(2), 'gap', best.gap.toFixed(2), 'from', best.mode, 'at', best.i);
}
writeFileSync(join(here, 'data.js'), `/* The knot bench: the list of knots. Made by make-data.mjs; do not edit by hand.
 *
 * Every prime knot that can be drawn with ten crossings or fewer: ${knots.length} of them.
 * Names, planar diagram codes, mirror symmetry and unknotting numbers come from
 *   KnotInfo: Table of Knot Invariants, C. Livingston and A. H. Moore,
 *   https://knotinfo.org , by way of the Python package database_knotinfo
 *   (S. Oehms, version 2026.12.16, licensed GPL).
 * The polynomials and the shapes were worked out by core.js and rope.js here, and
 * the polynomials checked against the published ones.
 *
 * Each row: name, diagram code (four base-36 digits a crossing), 1 if it equals
 * its mirror image, unknotting number ("2-3" where it is not known exactly),
 * lowest power and coefficients of the Jones polynomial, coefficients of the
 * Alexander polynomial.
 */
(function () {
  'use strict';
  const rows = ${JSON.stringify(knots).replace(/\],\[/g, '],\n    [')};
  // Shapes for the drawer: points of the rope at rest, two base-36 digits a number.
  const shapes = ${JSON.stringify(shapes).replace(/,"/g, ',\n    "')};
  const knots = rows.map((k) => ({ name: k[0], n: k[1].length / 4, pd: k[1].match(/..../g).map((x) => [...x].map((e) => parseInt(e, 36))), twoSided: !!k[2], undo: k[3], jones: { lo: k[4], c: k[5].split(' ').map(Number) }, alex: k[6].split(' ').map(Number) }));
  const shape = (name) => { const s = shapes[name]; if (!s) return null; const v = s.match(/../g).map((x) => parseInt(x, 36) / 21.6 - 30), out = []; for (let i = 0; i < v.length; i += 3) out.push([v[i], v[i + 1], v[i + 2]]); return out; };
  const api = { knots, shape, shaped: Object.keys(shapes) };
  if (typeof window !== 'undefined') window.KnotData = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
`);
