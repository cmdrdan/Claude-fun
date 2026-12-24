// The air. A two-dimensional lattice Boltzmann simulation (D2Q9) in plain JavaScript.
// gpu.js does the same sums on the graphics card. This copy is used by the tests,
// and by the page itself on browsers without WebGL2.
//
// Units inside: one cell, one step. The tunnel is N cells wide (across the wind) and is
// always called width 1 outside this file, so a coin 0.15 wide is 0.15*N cells.
//
// Method, briefly:
//  * every cell holds nine numbers: how much air is moving in each of nine directions,
//    stored as the difference from still air, which keeps rounding errors tiny
//  * equilibrium: He & Luo, J. Stat. Phys. 88 (1997), the incompressible form
//  * collision: two relaxation times (Ginzburg), which stays steady where the simplest rule does
//    not; a third rate for squeezing, which hushes sound; and a small Smagorinsky term for swirls
//    too fine for the grid
//  * the shape's edge: interpolated bounce-back (Bouzidi, Firdaouss & Lallemand,
//    Phys. Fluids 13, 2001), so a curved edge is a curve and not a staircase
//  * push on the shape: momentum exchange (Ladd 1994; Mei et al., Phys. Rev. E 65, 2002)
//  * side walls are frictionless mirrors; the way out has a soft zone, off the picture,
//    that swallows whirlpools and sound
(function () {
'use strict';
const CX = [0, 1, 0, -1, 0, 1, -1, -1, 1];
const CY = [0, 0, 1, 0, -1, 1, 1, -1, -1];
const W = [4 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 36, 1 / 36, 1 / 36, 1 / 36];
const OPP = [0, 3, 4, 1, 2, 7, 8, 5, 6];
const FLIP = [0, 1, 4, 3, 2, 8, 7, 6, 5];
const MAGIC = 0.004;        // links the two relaxation times. 3/16 makes flat walls exact; a small value stops ripples too fine for the grid
const SMAG = 0.17;         // Smagorinsky constant
const HUSH = 0.2;          // how gently squeezing and stretching settle: low, so that sound dies away quickly
const FAN = 0.002;         // how fast the fan answers, per step
const FANMAX = 0.025;      // the hardest the fan can push. Block the tunnel and the wind drops, as in a real one
const CALM = 8;            // first cells after the way in, where ripples of the method itself are smoothed out
const SOFT = 8;            // strength of the soft zone at the way out
const PAD = 0.22;          // hidden length after the picture, in tunnel widths
const MAXWALL = 0.12;      // fastest a dragged shape may push the air, cells per step

function eq(i, r, u, v) {
  const c = 3 * (CX[i] * u + CY[i] * v);
  return W[i] * (r + c + 0.5 * c * c - 1.5 * (u * u + v * v));
}

class Air {
  // opts: nx, ny = cells inside; u = wind speed; nu = viscosity; walls: 'slip' | 'stick';
  //       ends: 'tunnel' | 'loop'; push = steady body force along the wind (loop only)
  constructor(opts) {
    const o = Object.assign({ walls: 'slip', ends: 'tunnel', push: 0, smag: SMAG, magic: MAGIC, hush: HUSH, pad: 0 }, opts);
    Object.assign(this, o);
    this.w = o.nx + 2; this.h = o.ny + 2;
    const n = this.w * this.h;
    this.f = []; this.g = [];
    for (let i = 0; i < 9; i++) { this.f.push(new Float64Array(n)); this.g.push(new Float64Array(n)); }
    this.rho = new Float64Array(n); this.ux = new Float64Array(n); this.uy = new Float64Array(n);
    this.dist = new Float64Array(n).fill(99);  // distance to the nearest shape edge, in cells, minus inside
    this.kind = new Int16Array(n);             // 0 open air, 1 air beside a shape, -(k+1) inside shape k
    this.wx = new Float64Array(n); this.wy = new Float64Array(n);
    this.force = []; this.near = new Int32Array(0); this.steps = 0; this.mended = 0; this.head = 0; this.load = 0; this.fan = 1;
    this.soft = new Float64Array(this.w);
    for (let x = 0; x < this.w; x++) {
      const s = o.pad > 0 ? (x - (o.nx - o.pad)) / o.pad : 0;
      this.soft[x] = s > 0 ? SOFT / o.ny * s * s : 0;
    }
    this.still(o.ends === 'tunnel' ? this.u : 0);
  }
  still(u) {
    this.set(() => [0, u, 0]);
  }
  // fill the tunnel: fn(x, y) in cells gives [pressure-ish density difference, u, v]
  set(fn) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const k = y * this.w + x, s = fn(x, y);
      this.rho[k] = s[0]; this.ux[k] = s[1]; this.uy[k] = s[2];
      for (let i = 0; i < 9; i++) this.f[i][k] = eq(i, s[0], s[1], s[2]);
    }
  }
  // Tell the air where the shapes are. dist and id are arrays of size w*h.
  shape(dist, id, count, wx, wy) {
    const { w, h } = this, near = [];
    this.dist.set(dist);
    if (wx) { this.wx.set(wx); this.wy.set(wy); }
    this.kind.fill(0);
    for (let k = 0; k < w * h; k++) if (dist[k] <= 0) this.kind[k] = -(id[k] + 1);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const k = y * w + x;
      if (this.kind[k] < 0) continue;
      for (let i = 1; i < 9; i++) if (this.kind[k + CX[i] + CY[i] * w] < 0) { this.kind[k] = 1; near.push(k); break; }
    }
    this.near = near;
    this.force = Array.from({ length: count }, () => [0, 0]);
  }
  // what arrives at air cell k in direction i when the neighbour it would come from is solid
  bounce(k, i) {
    const w = this.w, f = this.f, o = OPP[i], step = CX[i] + CY[i] * w, s = k - step;
    let q = this.dist[k] / (this.dist[k] - this.dist[s]);
    if (!(q > 0.02)) q = 0.02;
    const cu = 3 * W[i] * (CX[i] * this.wx[s] + CY[i] * this.wy[s]);
    if (q < 0.5) {
      const n = k + step, nx = n % w;
      if (this.kind[n] < 0 || nx < 1 || nx > w - 2) return f[o][k] + 2 * cu;
      return 2 * q * f[o][k] + (1 - 2 * q) * f[o][n] + 2 * cu;
    }
    return (f[o][k] + (2 * q - 1) * f[i][k]) / (2 * q) + cu / q;
  }
  step(count = 1) { for (let n = 0; n < count; n++) this.once(); }
  once() {
    const { w, h, f, g, kind, rho, ux, uy, soft } = this, tunnel = this.ends === "tunnel";
    const f0 = f[0], f1 = f[1], f2 = f[2], f3 = f[3], f4 = f[4], f5 = f[5], f6 = f[6], f7 = f[7], f8 = f[8];
    const g0 = g[0], g1 = g[1], g2 = g[2], g3 = g[3], g4 = g[4], g5 = g[5], g6 = g[6], g7 = g[7], g8 = g[8];
    const tau0 = 0.5 + 3 * this.nu, sm = 18 * Math.SQRT2 * this.smag * this.smag, U = this.u * this.fan, push = this.push, magic = this.magic;
    for (const p of this.force) { p[0] = 0; p[1] = 0; }
    for (let y = 1; y < h - 1; y++) for (let x = 1, k = y * w + 1; x < w - 1; x++, k++) {
      const t = kind[k];
      if (t < 0) { this.inside(k); continue; }
      let a0 = f0[k], a1, a2, a3, a4, a5, a6, a7, a8;
      if (t === 0) {
        a1 = f1[k - 1]; a2 = f2[k - w]; a3 = f3[k + 1]; a4 = f4[k + w];
        a5 = f5[k - 1 - w]; a6 = f6[k + 1 - w]; a7 = f7[k + 1 + w]; a8 = f8[k - 1 + w];
      } else {
        const a = this.gather(k);
        a1 = a[1]; a2 = a[2]; a3 = a[3]; a4 = a[4]; a5 = a[5]; a6 = a[6]; a7 = a[7]; a8 = a[8];
      }
      let r = a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8;
      let u = a1 - a3 + a5 - a6 - a7 + a8 + 0.5 * push;
      let v = a2 - a4 + a5 + a6 - a7 - a8;
      if (!(r > -0.5 && r < 0.5 && u * u + v * v < 0.12)) {   // a bad cell: put sensible air back
        this.mended++;
        if (!(r > -9 && r < 9 && u > -9 && u < 9 && v > -9 && v < 9)) { r = 0; u = U; v = 0; }
        r = Math.max(-0.2, Math.min(0.2, r));
        const m = Math.hypot(u, v), c = m > 0.3 ? 0.3 / m : 1; u *= c; v *= c;
        a0 = eq(0, r, u, v); a1 = eq(1, r, u, v); a2 = eq(2, r, u, v); a3 = eq(3, r, u, v); a4 = eq(4, r, u, v);
        a5 = eq(5, r, u, v); a6 = eq(6, r, u, v); a7 = eq(7, r, u, v); a8 = eq(8, r, u, v);
      }
      const uu = 1.5 * (u * u + v * v), p = r - uu, d1 = u + v, d2 = v - u;
      // equilibrium, split into the part that is the same both ways and the part that is not
      const e0 = (4 / 9) * p, e1 = (1 / 9) * (p + 4.5 * u * u), e2 = (1 / 9) * (p + 4.5 * v * v),
        e5 = (1 / 36) * (p + 4.5 * d1 * d1), e6 = (1 / 36) * (p + 4.5 * d2 * d2);
      const n1 = 0.5 * (a1 + a3) - e1, n2 = 0.5 * (a2 + a4) - e2, n5 = 0.5 * (a5 + a7) - e5, n6 = 0.5 * (a6 + a8) - e6;
      // stirring too fine for the grid acts like extra stickiness
      const xx = 2 * (n1 + n5 + n6), yy = 2 * (n2 + n5 + n6), xy = 2 * (n5 - n6);
      const tau = 0.5 * (tau0 + Math.sqrt(tau0 * tau0 + sm * Math.sqrt(xx * xx + yy * yy + 2 * xy * xy)));
      const wp = 1 / tau, wm = x < CALM && tunnel ? 1 : 1 / (0.5 + magic / (tau - 0.5));
      const m1 = wm * (0.5 * (a1 - a3) - u / 3), m2 = wm * (0.5 * (a2 - a4) - v / 3),
        m5 = wm * (0.5 * (a5 - a7) - d1 / 12), m6 = wm * (0.5 * (a6 - a8) - d2 / 12);
      a0 -= wp * (a0 - e0);
      a1 -= wp * n1 + m1; a3 -= wp * n1 - m1; a2 -= wp * n2 + m2; a4 -= wp * n2 - m2;
      a5 -= wp * n5 + m5; a7 -= wp * n5 - m5; a6 -= wp * n6 + m6; a8 -= wp * n6 - m6;
      const z = (this.hush - wp) * (xx + yy) / 12;
      a0 += 8 * z; a1 -= z; a2 -= z; a3 -= z; a4 -= z; a5 -= z; a6 -= z; a7 -= z; a8 -= z;
      if (push) { const s = push * (1 - 0.5 * wm); a1 += s / 3; a3 -= s / 3; a5 += s / 12; a7 -= s / 12; a8 += s / 12; a6 -= s / 12; }
      const s = soft[x];
      if (s > 0) {
        a0 += s * (eq(0, 0, U, 0) - a0); a1 += s * (eq(1, 0, U, 0) - a1); a2 += s * (eq(2, 0, U, 0) - a2);
        a3 += s * (eq(3, 0, U, 0) - a3); a4 += s * (eq(4, 0, U, 0) - a4); a5 += s * (eq(5, 0, U, 0) - a5);
        a6 += s * (eq(6, 0, U, 0) - a6); a7 += s * (eq(7, 0, U, 0) - a7); a8 += s * (eq(8, 0, U, 0) - a8);
      }
      g0[k] = a0; g1[k] = a1; g2[k] = a2; g3[k] = a3; g4[k] = a4; g5[k] = a5; g6[k] = a6; g7[k] = a7; g8[k] = a8;
      rho[k] = r; ux[k] = u; uy[k] = v;
    }
    let all = 0;
    for (const p of this.force) all += p[0];
    this.blow(all, 1);
    // The rim of cells round the outside. Ends first, then the side walls (which also fill the corners).
    for (let y = 1; y < h - 1; y++) {
      const a = y * w, b = a + w - 1;
      if (this.ends === 'loop') {
        for (let i = 0; i < 9; i++) { g[i][a] = g[i][b - 1]; g[i][b] = g[i][a + 1]; }
      } else {
        // way in: fixed speed and pressure, which lets sound out again
        const r = this.head;
        rho[a] = r; ux[a] = U; uy[a] = 0;
        rho[b] = 0; ux[b] = ux[b - 1]; uy[b] = uy[b - 1];
        for (let i = 0; i < 9; i++) { g[i][a] = eq(i, r, U, 0); g[i][b] = eq(i, 0, ux[b], uy[b]); }
      }
    }
    for (let x = 0; x < w; x++) {
      const a = x, b = (h - 1) * w + x;
      if (this.walls === 'slip') for (let i = 0; i < 9; i++) { g[i][a] = g[FLIP[i]][a + w]; g[i][b] = g[FLIP[i]][b - w]; }
      ux[a] = ux[a + w]; ux[b] = ux[b - w]; uy[a] = uy[b] = 0; rho[a] = rho[a + w]; rho[b] = rho[b - w];
    }
    this.f = g; this.g = f; this.steps++;
  }
  // The fan pushes just hard enough to make up for the drag of everything in the tunnel, up to a limit.
  blow(drag, steps) {
    const a = 1 - Math.pow(1 - FAN, steps);
    this.load += a * (3 * drag / this.ny - this.load);
    this.head = Math.max(-FANMAX, Math.min(FANMAX, this.load));
    const want = this.fan * Math.sqrt(FANMAX / Math.max(this.load, 1e-9));
    this.fan += a * (Math.max(0.05, Math.min(1, want)) - this.fan);
  }
  // arrivals at a cell beside a shape; also adds up the push on that shape
  gather(k) {
    const { w, f, kind, force } = this, a = this._a || (this._a = new Float64Array(9));
    for (let i = 1; i < 9; i++) {
      const s = k - CX[i] - CY[i] * w, t = kind[s];
      if (t < 0) {
        const o = OPP[i], v = this.bounce(k, i), m = v + f[o][k], p = force[-t - 1];
        a[i] = v; p[0] -= m * CX[i]; p[1] -= m * CY[i];
      } else a[i] = f[i][s];
    }
    return a;
  }
  // Cells inside a shape carry air moving with the shape, ready for when it moves away.
  inside(k) {
    const { w, kind, rho, g } = this;
    let n = 0, r = 0;
    for (let i = 1; i < 9; i++) { const s = k + CX[i] + CY[i] * w; if (kind[s] >= 0) { n++; r += rho[s]; } }
    r = n ? r / n : 0;
    if (!(r > -0.3 && r < 0.3)) r = 0;
    const u = this.wx[k], v = this.wy[k];
    for (let i = 0; i < 9; i++) g[i][k] = eq(i, r, u, v);
    rho[k] = r; this.ux[k] = u; this.uy[k] = v;
  }
}

const api = { Air, eq, CX, CY, W, OPP, FLIP, MAGIC, SMAG, HUSH, FAN, FANMAX, CALM, SOFT, PAD, MAXWALL };
if (typeof module !== 'undefined') module.exports = api;
if (typeof window !== 'undefined') window.LBM = api;
})();
