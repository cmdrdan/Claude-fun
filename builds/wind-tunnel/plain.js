// The same tunnel without the graphics card: the air from lbm.js, and ink lines drawn as curves.
// The page uses it when WebGL2 is missing. make-start.mjs uses the ink map to prepare the opening picture.
(function () {
'use strict';
const inNode = typeof module !== 'undefined';
const L = inNode ? require('./lbm.js') : window.LBM, M = inNode ? require('./measure.js') : window.MEASURE;

// How far the wind has carried each speck of air from where an empty tunnel would have put it.
class InkMap {
  constructor(w, h) { this.w = w; this.h = h; this.x = new Float32Array(w * h); this.y = new Float32Array(w * h); this.x2 = new Float32Array(w * h); this.y2 = new Float32Array(w * h); }
  // ux, uy: wind in cells per step, on a grid aw cells wide (rim included) with n cells per tunnel-width
  carry(ux, uy, aw, n, dt, wind) {
    const { w, h, x: X, y: Y, x2, y2 } = this, k = n / h, s = dt * h / M.SPEED, lose = Math.exp(-0.12 * dt);
    const ah = n + 2;
    let vx = 0, vy = 0;
    const look = (px, py) => {   // wind at an ink-map position, in map cells for this time step
      let ax = (px + 0.5) * k + 0.5, ay = (py + 0.5) * k + 0.5;
      ax = ax < 0 ? 0 : ax > aw - 1.001 ? aw - 1.001 : ax; ay = ay < 0 ? 0 : ay > ah - 1.001 ? ah - 1.001 : ay;
      const i = ax | 0, j = ay | 0, u = ax - i, v = ay - j, q = j * aw + i;
      const a = (1 - u) * (1 - v), b = u * (1 - v), c = (1 - u) * v, d = u * v;
      vx = s * (a * ux[q] + b * ux[q + 1] + c * ux[q + aw] + d * ux[q + aw + 1]);
      vy = s * (a * uy[q] + b * uy[q + 1] + c * uy[q + aw] + d * uy[q + aw + 1]);
    };
    for (let j = 0, q = 0; j < h; j++) for (let i = 0; i < w; i++, q++) {
      look(i, j); look(i - vx / 2, j - vy / 2);
      let px = i - vx, py = j - vy, a = 0, b = 0;
      if (px > -0.5) {
        px = px < 0 ? 0 : px > w - 1.001 ? w - 1.001 : px; const cy = py < 0 ? 0 : py > h - 1.001 ? h - 1.001 : py;
        const I = px | 0, J = cy | 0, f = px - I, g = cy - J;
        // Catmull-Rom, which keeps lines sharp
        const f0 = f * (-0.5 + f * (1 - 0.5 * f)), f1 = 1 + f * f * (-2.5 + 1.5 * f), f2 = f * (0.5 + f * (2 - 1.5 * f)), f3 = f * f * (-0.5 + 0.5 * f);
        const g0 = g * (-0.5 + g * (1 - 0.5 * g)), g1 = 1 + g * g * (-2.5 + 1.5 * g), g2 = g * (0.5 + g * (2 - 1.5 * g)), g3 = g * g * (-0.5 + 0.5 * g);
        const i0 = I > 0 ? I - 1 : 0, i2 = I + 1, i3 = I + 2 < w ? I + 2 : w - 1;
        for (let r = 0; r < 4; r++) {
          const wy = r === 0 ? g0 : r === 1 ? g1 : r === 2 ? g2 : g3; let row = J + r - 1; row = row < 0 ? 0 : row > h - 1 ? h - 1 : row; row *= w;
          a += wy * (f0 * X[row + i0] + f1 * X[row + I] + f2 * X[row + i2] + f3 * X[row + i3]);
          b += wy * (f0 * Y[row + i0] + f1 * Y[row + I] + f2 * Y[row + i2] + f3 * Y[row + i3]);
        }
      }
      a = (a + vx / h - dt * wind) * lose; b += vy / h;
      x2[q] = a < -8 ? -8 : a > 8 ? 8 : a; y2[q] = b < -1 ? -1 : b > 1 ? 1 : b;
    }
    this.x = x2; this.x2 = X; this.y = y2; this.y2 = Y;
  }
}

class PlainFlow {
  constructor(canvas) { this.canvas = canvas; this.ctx = canvas.getContext('2d', { alpha: false }); this.plain = true; this.answers = []; this.travel = 0; this.stamp = 0; }
  air(n, long) {
    const p = M.plan(n, long), old = this.a, was = this.n;
    this.n = n; this.long = long; this.nx = p.nx; this.w = p.nx + 2; this.h = n + 2; this.a = new L.Air(p); this.count = 0;
    if (old) this.from(old.w, old.h, (q) => [old.rho[q], old.ux[q], old.uy[q]]);
  }
  get fan() { return this.a.fan; }
  beginFrom(d, w, h) {
    this.from(w, h, (q) => [d[4 * q + 1], d[4 * q + 2], d[4 * q + 3]]);
  }
  // start from another grid, w by h with its rim; past its end the wind is undisturbed
  from(w, h, get) {
    const k = (h - 2) / this.n;
    this.a.set((x, y) => {
      const s = get(Math.max(0, Math.min(h - 1, Math.round((y - 0.5) * k + 0.5))) * w + Math.max(0, Math.min(w - 1, Math.round((x - 0.5) * k + 0.5))));
      const o = Math.max(0, Math.min(1, ((x - 0.5) / this.n - (w - 2) / (h - 2)) / 0.6)), f = o * o * (3 - 2 * o);
      return [s[0] * (1 - f), s[1] + (M.SPEED - s[1]) * f, s[2] * (1 - f)];
    });
  }
  shape(g, count, moves, probes) {
    const { w, h } = this, wx = new Float64Array(w * h), wy = new Float64Array(w * h);
    if (moves) for (let k = 0; k < w * h; k++) if (g.dist[k] <= 0) {
      const m = moves[g.id[k]]; if (!m) continue;
      let u = m.vx - m.spin * (((k / w) | 0) - m.cy), v = m.vy + m.spin * ((k % w) - m.cx); const s = Math.hypot(u, v);
      if (s > L.MAXWALL) { u *= L.MAXWALL / s; v *= L.MAXWALL / s; } wx[k] = u; wy[k] = v;
    }
    this.a.shape(g.dist, g.id, count, wx, wy); this.count = count; this.probes = probes || []; this.stamp++;
  }
  step(count, wind) {
    const a = this.a, f = Array.from({ length: this.count }, () => [0, 0]);
    a.u = M.SPEED * wind;
    for (let i = 0; i < count; i++) { a.once(); a.force.forEach((p, j) => { f[j][0] += p[0] / count; f[j][1] += p[1] / count; }); }
    this.last = { forces: f, steps: count };
  }
  ask(info) {
    let s = 0, vx = 0, vy = 0; const a = this.a, n = this.probes.length;
    for (const [x, y] of this.probes) { const k = Math.min(this.h - 1, y) * this.w + Math.min(this.w - 1, x); s += Math.hypot(a.ux[k], a.uy[k]); vx += a.ux[k]; vy += a.uy[k]; }
    this.answers.push({ ...this.last, wind: n ? s / n / M.SPEED : 0, dir: n ? [vx / n / M.SPEED, vy / n / M.SPEED] : [1, 0], bad: false, info, stamp: this.stamp });
  }
  collect() { return this.answers.splice(0); }
  inkMap(w, h, long, data) {
    const old = this.ink, k = this.ink = new InkMap(w, h), src = data ? { w: data.w, h: data.h, long: data.long, x: (q) => data.d[2 * q], y: (q) => data.d[2 * q + 1] } : old ? { w: old.w, h: old.h, long: old.long, x: (q) => old.x[q], y: (q) => old.y[q] } : null;
    k.long = long;
    if (src) for (let j = 0, q = 0; j < h; j++) for (let i = 0; i < w; i++, q++) {
      // past the end of the old map its swirls go on as in a mirror and die down to undisturbed lines
      const at = (i + 0.5) * long / src.long / w, o = Math.max(0, Math.min(1, (at - 1) * src.long)), keep = 1 - o * o * (3 - 2 * o);
      const px = Math.max(0, Math.min(src.w - 1.001, (1 - Math.abs(1 - at)) * src.w - 0.5)), py = Math.max(0, Math.min(src.h - 1.001, (j + 0.5) * src.h / h - 0.5));
      const a = px | 0, b = py | 0, u = px - a, v = py - b, r = b * src.w + a;
      const mix = (f) => (1 - v) * ((1 - u) * f(r) + u * f(r + 1)) + v * ((1 - u) * f(r + src.w) + u * f(r + src.w + 1));
      k.x[q] = keep * mix(src.x); k.y[q] = keep * mix(src.y);
    }
  }
  carry(dt, wind) { this.ink.carry(this.a.ux, this.a.uy, this.w, this.n, dt, wind); this.travel += dt * wind; }
  // Draw each ink line as a curve through the map: the places where the air's starting line is a whole number.
  paint(look) {
    const c = this.ctx, k = this.ink, { w, h } = k, C = this.canvas, css = (v) => `rgb(${v.map((q) => Math.round(q * 255)).join()})`;
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = css(look.water); c.fillRect(0, 0, C.width, C.height);
    const S = (look.tall ? C.width : C.height) / h;
    if (look.tall) c.setTransform(0, S, -S, 0, C.width - S / 2, S / 2); else c.setTransform(S, 0, 0, S, S / 2, S / 2);
    const n = look.lines, F = this.F && this.F.length === w * h ? this.F : (this.F = new Float32Array(w * h));
    for (let j = 0, q = 0; j < h; j++) for (let i = 0; i < w; i++, q++) { const y = (j + 0.5) / h - k.y[q], x = (i + 0.5) / h - this.travel - k.x[q]; F[q] = n * y + 0.22 * Math.sin(x * 7 + y * 31) + 0.18 * Math.sin(y * 57 + 1); }
    const p = [new Path2D(), new Path2D(), new Path2D()], band = new Path2D();
    for (let j = 0; j < h - 1; j++) for (let i = 0, q = j * w; i < w - 1; i++, q++) {
      const a = F[q], b = F[q + 1], d = F[q + w], e = F[q + w + 1];
      let lo = a < b ? a : b, hi = a < b ? b : a; if (d < lo) lo = d; if (d > hi) hi = d; if (e < lo) lo = e; if (e > hi) hi = e;
      const from = Math.ceil(lo), to = Math.floor(hi);
      if (to - from > 1) { band.rect(i - 0.03, j - 0.03, 1.06, 1.06); continue; }   // too tight to tell apart: let the inks run together
      for (let v = from; v <= to; v++) {
        const t = p[((v * 7919) % 11 + 11) % 11 < 3 ? 1 : v & 1 ? 0 : 2]; let m = 0;
        const add = (x, y) => { if (m++ & 1) t.lineTo(x, y); else t.moveTo(x, y); };
        if ((a < v) !== (b < v)) add(i + (v - a) / (b - a), j);
        if ((b < v) !== (e < v)) add(i + 1, j + (v - b) / (e - b));
        if ((d < v) !== (e < v)) add(i + (v - d) / (e - d), j + 1);
        if ((a < v) !== (d < v)) add(i, j + (v - a) / (d - a));
      }
    }
    c.lineCap = 'round'; c.fillStyle = css(look.water.map((v, i) => 0.14 * v + 0.86 * (0.74 * look.sumi[i] + 0.26 * look.second[i]))); c.fill(band);
    [[p[0], look.sumi, 1.3], [p[2], look.sumi, 0.8], [p[1], look.second, 1.1]].forEach(([q, col, t]) => { c.strokeStyle = css(col); c.lineWidth = t * look.scale / S; c.stroke(q); });
  }
  finish() {}
}

const api = { InkMap, PlainFlow };
if (inNode) module.exports = api; else window.PLAIN = api;
})();
