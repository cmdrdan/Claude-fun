/* A bird that never tires. It does not know what a moth is: it only compares each patch of wings with the bark round it,
   and goes for the ones that differ most, in colour, in light and dark, and in the grain of the pattern. The one shape it knows is an eye. */
(function (root) {
'use strict';
const N = root.Noise || require('./noise.js'), M = root.Moth || require('./moth.js');
const UNIT = 20;
/* Lay a moth on a wall. wall: from Trees.paint, its `unit` must be UNIT. x, y in moth lengths. Gives a score: 0 would be a perfect match. */
function sees(wall, g, x, y, turn, wings) {
  const m = wings || M.wings(g, UNIT), R = Math.ceil(.82 * UNIT), S = R * 2, ca = Math.cos(turn), sa = Math.sin(turn), X = Math.round(x * UNIT), Y = Math.round(y * UNIT), I = new Float32Array(S * S * 3), kind = new Uint8Array(S * S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const dx = i - R + .5, dy = j - R + .5, k = (j * S + i) * 3, wx = N.clamp(X + i - R, 0, wall.w - 1), wy = N.clamp(Y + j - R, 0, wall.h - 1), q = (wy * wall.w + wx) * 3, mx = Math.floor(dx * ca + dy * sa + m.cx), my = Math.floor(dy * ca - dx * sa + m.cy), z = mx >= 0 && my >= 0 && mx < m.w && my < m.h ? my * m.w + mx : -1, c = z >= 0 ? m.cover[z] : 0;
    for (let n = 0; n < 3; n++) I[k + n] = wall.lab[q + n] * (1 - c) + (c ? m.lab[z * 3 + n] * c : 0); kind[j * S + i] = c > .6 ? 2 : c === 0 && dx * dx + dy * dy < R * R ? 1 : 0;
  }
  const a = part(I, kind, S, 2), b = part(I, kind, S, 1); let score = 0; const n = BINS;
  /* the darkest twelfth of the wings beside the darkest twelfth of the bark, and so on up to the palest: how bright, and what colour */
  for (let i = 0; i < n; i++) score += (Math.abs(a.L[i] - b.L[i]) + 2.6 * Math.hypot(a.a[i] - b.a[i], a.b[i] - b.b[i]) + 1.6 * Math.abs(a.c[i] - b.c[i])) / n;
  for (let i = 0; i < 4; i++) score += Math.abs(a.g[i] - b.g[i]) * .8;
  /* one thing every bird knows: a round eye that looks back */
  const ey = N.clamp(g[M.G.eye] * 1.5 - .4); return score + ey * 16;
}
const BINS = 12;
/* what a patch is like: from its darkest dots to its palest, how bright and what colour they are, how far the colours stray (c), and how quickly things change across and down (g) */
function part(I, kind, S, want) {
  const at = [], g = [0, 0, 0, 0], n = [0, 0]; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = j * S + i; if (kind[k] !== want) continue; at.push(k); for (const [q, s] of [[0, 1], [1, 3]]) if (i + s < S && j + s < S && kind[k + s] === want && kind[k + s * S] === want) { g[q * 2] += Math.abs(I[(k + s) * 3] - I[k * 3]); g[q * 2 + 1] += Math.abs(I[(k + s * S) * 3] - I[k * 3]); n[q]++; } }
  at.sort((p, q) => I[p * 3] - I[q * 3]); const o = { L: [], a: [], b: [], c: [], g: g.map((x, i) => x / Math.max(1, n[i >> 1])) };
  for (let i = 0; i < BINS; i++) { const from = Math.floor(i / BINS * at.length), to = Math.max(from + 1, Math.floor((i + 1) / BINS * at.length)); let L = 0, a = 0, b = 0, c = 0; for (let j = from; j < to; j++) { const k = at[j] * 3; L += I[k]; a += I[k + 1]; b += I[k + 2]; } const m = to - from; a /= m; b /= m; for (let j = from; j < to; j++) { const k = at[j] * 3; c += Math.hypot(I[k + 1] - a, I[k + 2] - b); } o.L.push(L / m); o.a.push(a); o.b.push(b); o.c.push(c / m); } return o;
}
/* One day's hunting by the bird that never tires: which `full` moths of this crowd does it eat? */
function hunt(moths, wall, seats, r, full = 12) { return moths.map((m, i) => [sees(wall, m.g, seats[i].x, seats[i].y, seats[i].turn) * (1 + N.bell(r) * .1), m.id]).sort((a, b) => b[0] - a[0]).slice(0, full).map(x => x[1]); }
const api = { sees, hunt, UNIT };
root.Bird = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
