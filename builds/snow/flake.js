/* A snowflake grown from water vapour, one small step at a time, on a grid of six-sided cells.
   The rules are those of Janko Gravner and David Griffeath, "Modeling snow crystal growth II" (Physica D, 2008):
   vapour spreads; at the edge some of it freezes; a cell joins the ice when it has gathered enough; a little always melts back.
   A flake has six equal arms and each arm has two equal sides, so only a twelfth of it is worked out here. */
(function (root) {
'use strict';
/* the twelfth: cells (q, r) with q >= r >= 0 and q + r <= R; every other cell folds onto one of these */
const maps = {};
function fold(q, r) { for (let i = 0; i < 6 && !(q >= 0 && r >= 0); i++) { const t = -r; r = q + r; q = t; } return q >= r ? [q, r] : [r, q]; }
function map(R) {
  if (maps[R]) return maps[R]; const id = new Int32Array((R + 1) * (R + 1)).fill(-1), Q = [], S = [];
  for (let s = 0; s <= R; s++) for (let r = 0; r * 2 <= s; r++) { id[(s - r) * (R + 1) + r] = Q.length; Q.push(s - r); S.push(r); }
  const n = Q.length, near = new Int32Array(n * 6), D = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
  for (let i = 0; i < n; i++) { for (let k = 0; k < 6; k++) { const [q, r] = fold(Q[i] + D[k][0], S[i] + D[k][1]); near[i * 6 + k] = q + r > R ? i : id[q * (R + 1) + r]; } }
  const upTo = new Int32Array(R + 1); for (let i = 0; i < n; i++) upTo[Q[i] + S[i]] = i + 1; /* how many cells lie within each distance: they are kept in that order */
  return maps[R] = { R, n, id, upTo, q: Int16Array.from(Q), r: Int16Array.from(S), near };
}
const AIR = 44;              /* how many cells of air around the flake are worked out; further out the air is as damp as the weather */
class Flake {
  constructor(R, w) {
    const m = this.m = map(R + AIR), n = m.n; this.R = R; this.ice = new Uint8Array(n); this.kind = new Uint8Array(n); /* 0 air, 1 air at the edge, 2 ice */
    this.b = new Float32Array(n); this.c = new Float32Array(n); this.d = new Float32Array(n).fill(w.rho); this.e = new Float32Array(n).fill(w.rho); this.edge = new Int32Array(n); this.edges = 0; this.when = new Int32Array(n).fill(-1);
    this.rho = w.rho; this.t = 0; this.size = 0; this.w = w; this.join(0); this.c[0] = 1;
  }
  /* the weather around the flake */
  air(w) { this.w = w; }
  join(i) { const { near } = this.m; this.ice[i] = 1; this.kind[i] = 2; this.c[i] += this.b[i]; this.b[i] = 0; this.d[i] = this.e[i] = 0; this.when[i] = this.t; const s = this.m.q[i] + this.m.r[i]; if (s > this.size) this.size = s; for (let k = 0; k < 6; k++) { const j = near[i * 6 + k]; if (!this.kind[j]) { this.kind[j] = 1; this.edge[this.edges++] = j; } } }
  step() {
    const { m, kind, b, c, w, edge } = this, { near, n } = m, far = m.upTo[Math.min(m.R - 1, this.size + AIR)]; let d = this.d; const e = this.e;
    /* the damp of the weather moves in from outside */
    if (this.rho !== w.rho) { const g = this.rho < w.rho ? Math.min(w.rho, this.rho + .002) : Math.max(w.rho, this.rho - .002), f = g / this.rho; for (let i = 0; i < far; i++) d[i] *= f; for (let i = far; i < n; i++) d[i] = e[i] = g; this.rho = g; }
    /* 1. vapour spreads to its neighbours; ice does not let it through */
    for (let i = 0, o = 0; i < far; i++, o += 6) { const k = kind[i]; if (k === 0) e[i] = (d[i] + d[near[o]] + d[near[o + 1]] + d[near[o + 2]] + d[near[o + 3]] + d[near[o + 4]] + d[near[o + 5]]) / 7; else if (k === 1) { const x = d[i]; let s = x; for (let q = o; q < o + 6; q++) { const j = near[q]; s += kind[j] === 2 ? x : d[j]; } e[i] = s / 7; } }
    this.d = e; this.e = d; d = e;
    /* 2. some of the vapour at the edge freezes */
    const { beta, alpha, theta, kappa, mu, gamma } = w, had = this.edges; let kept = 0; const add = [];
    for (let l = 0; l < had; l++) { const i = edge[l], v = d[i]; b[i] += (1 - kappa) * v; c[i] += kappa * v; d[i] = 0; }
    /* 3. a cell with enough joins the ice, and 4. of the rest a little melts back */
    for (let l = 0; l < had; l++) { const i = edge[l], o = i * 6; let k = 0, s = 0; for (let q = o; q < o + 6; q++) { const y = near[q]; if (kind[y] === 2) k++; else s += d[y]; } if (k > 3 || (k === 3 ? b[i] >= 1 || (s < theta && b[i] >= alpha) : b[i] >= beta)) add.push(i); else edge[kept++] = i; }
    for (let l = 0; l < kept; l++) { const i = edge[l]; d[i] += mu * b[i] + gamma * c[i]; b[i] *= 1 - mu; c[i] *= 1 - gamma; }
    this.edges = kept; this.t++; for (const i of add) this.join(i); return add.length;
  }
}
const api = { Flake, map, fold }; root.Snow = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
