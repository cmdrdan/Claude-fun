/* River: a tray of sand with water running over it. Metres, seconds. x runs down the tray, y across.
   Water: the shallow flow over a rough bed. Sand: rolls along where the water pulls hard enough, and settles where it does not. Not a grain and not a drop is lost: test.mjs counts them. */
(() => {
  'use strict';
  const G = 9.81, MIN = 2e-5, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /* third roots and seven-thirds powers of a depth, looked up instead of worked out: that is most of the work of a step */
  const N = 4096, SCALE = N / Math.sqrt(0.5), ROOT = new Float32Array(N + 1), POW = new Float32Array(N + 1); for (let i = 0; i <= N; i++) { const h = ((i + 0.5) / SCALE) ** 2; ROOT[i] = 1 / Math.cbrt(h); POW[i] = 1 / (h * h * Math.cbrt(h)); }
  const look = h => { const i = Math.sqrt(h) * SCALE | 0; return i > N ? N : i; };
  class Tray {
    constructor(W = 200, H = 125, L = 0.012) {
      const n = W * H, f = () => new Float32Array(n); Object.assign(this, { W, H, L, n, sand: f(), rock: f(), water: f(), qx: f(), qy: f(), nx: f(), ny: f(), u: f(), v: f(), pull: f(), sx: f(), sy: f(), wet: f(), low: f(), hard: f().fill(9), bend: f(), tmp: f() });
      this.slope = 0.03; this.sea = 0.012; this.tap = { x: 6, y: H / 2, flow: 0.00022, wide: 3, sand: 0 }; this.time = 0; this.speed = 1; this.lost = { sand: 0, water: 0 }; this.come = { sand: 0, water: 0 }; this.rough = 0.017; this.start = 5.5e-4; this.grip = 30; this.fall = 1.3; this.turn = 20; this.rest = 0.62;
    }
    at(x, y) { return y * this.W + x; }
    fill(depth = 0.07, seed = 1) { let s = seed * 48271 % 2147483647 || 1; const r = () => (s = s * 48271 % 2147483647) / 2147483647; for (let i = 0; i < this.n; i++) this.sand[i] = depth + (r() - 0.5) * 0.0006; this.low.set(this.sand); this.water.fill(0); this.qx.fill(0); this.qy.fill(0); this.wet.fill(0); }
    /* the ground with the tilt of the tray */
    ground(i) { return Math.max(this.sand[i], this.rock[i]) + this.slope * (this.W - 1 - i % this.W) * this.L; }
    step(dt = 0.006) {
      const { W, H, L, sand, rock, water: d, qx, qy, nx, ny, u, v, pull, tmp: z, slope } = this, a = L * L, tilt = slope * L; this.time += dt;
      /* the tap */
      const t = this.tap; if (t.flow > 0) { const r = t.wide, x0 = Math.round(t.x), y0 = Math.round(t.y); let c = 0; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + 0.5) c++; const add = t.flow * dt / a / c, grain = add * t.sand; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + 0.5) { const i = clamp(y0 + y, 0, H - 1) * W + clamp(x0 + x, 0, W - 1); d[i] += add; sand[i] += grain; } this.come.water += t.flow * dt; this.come.sand += t.flow * dt * t.sand; }
      for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) z[i] = (sand[i] > rock[i] ? sand[i] : rock[i]) + tilt * (W - 1 - x);
      /* water: how much flows through every edge between two cells. It carries its own push along */
      const gn = G * this.rough * this.rough * dt;
      for (let y = 0; y < H; y++) for (let x = 0; x < W - 1; x++) { const i = y * W + x, j = i + 1, e1 = z[i] + d[i], e2 = z[j] + d[j], h = (e1 > e2 ? e1 : e2) - (z[i] > z[j] ? z[i] : z[j]); if (h < MIN || (d[i] < MIN && d[j] < MIN)) { nx[i] = 0; continue; } const q0 = qx[i], uu = q0 / h, vv = 0.5 * (v[i] + v[j]); let q = q0; if (uu > 0 && x > 0) q -= dt * uu / L * (q0 - qx[i - 1]); else if (uu < 0) q -= dt * uu / L * (qx[j] - q0); if (vv > 0 && y > 0) q -= dt * vv / L * (q0 - qx[i - W]); else if (vv < 0 && y < H - 1) q -= dt * vv / L * (qx[i + W] - q0); q = (q + G * h * dt * (e1 - e2) / L) / (1 + gn * Math.abs(q0) * POW[look(h)]); const m = h * 1.1; nx[i] = q > m ? m : q < -m ? -m : q; }
      for (let y = 0; y < H - 1; y++) for (let x = 0; x < W; x++) { const i = y * W + x, j = i + W, e1 = z[i] + d[i], e2 = z[j] + d[j], h = (e1 > e2 ? e1 : e2) - (z[i] > z[j] ? z[i] : z[j]); if (h < MIN || (d[i] < MIN && d[j] < MIN)) { ny[i] = 0; continue; } const q0 = qy[i], vv = q0 / h, uu = 0.5 * (u[i] + u[j]); let q = q0; if (vv > 0 && y > 0) q -= dt * vv / L * (q0 - qy[i - W]); else if (vv < 0) q -= dt * vv / L * (qy[j] - q0); if (uu > 0 && x > 0) q -= dt * uu / L * (q0 - qy[i - 1]); else if (uu < 0 && x < W - 1) q -= dt * uu / L * (qy[i + 1] - q0); q = (q + G * h * dt * (e1 - e2) / L) / (1 + gn * Math.abs(q0) * POW[look(h)]); const m = h * 1.1; ny[i] = q > m ? m : q < -m ? -m : q; }
      /* no cell can give away more than it has */
      const k = dt / L, give = this.sx; for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { const out = (x < W - 1 && nx[i] > 0 ? nx[i] : 0) + (x > 0 && nx[i - 1] < 0 ? -nx[i - 1] : 0) + (y < H - 1 && ny[i] > 0 ? ny[i] : 0) + (y > 0 && ny[i - W] < 0 ? -ny[i - W] : 0), need = out * k; give[i] = need > d[i] ? d[i] / need : 1; }
      for (let y = 0; y < H; y++) for (let x = 0; x < W - 1; x++) { const i = y * W + x; let q = nx[i]; q *= q > 0 ? give[i] : give[i + 1]; qx[i] = q; } for (let y = 0; y < H - 1; y++) for (let x = 0; x < W; x++) { const i = y * W + x; let q = ny[i]; q *= q > 0 ? give[i] : give[i + W]; qy[i] = q; }
      for (let y = 0; y < H; y++) for (let x = 0; x < W - 1; x++) { const i = y * W + x, m = qx[i] * k; d[i] -= m; d[i + 1] += m; } for (let y = 0; y < H - 1; y++) for (let x = 0; x < W; x++) { const i = y * W + x, m = qy[i] * k; d[i] -= m; d[i + W] += m; }
      /* the far end: what stands higher than the edge of the drain runs off */
      for (let y = 0; y < H; y++) { const i = y * W + W - 1, over = z[i] + d[i] - Math.max(this.sea, z[i]); if (over > 0) { const m = Math.min(d[i], over * 0.35); d[i] -= m; this.lost.water += m * a; } }
      /* speed, and how hard the water pulls at the bed */
      const nn = G * this.rough * this.rough; for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { let h = d[i]; if (h < 0) h = d[i] = 0; if (h < 2e-4) { u[i] = v[i] = pull[i] = 0; continue; } const qa = 0.5 * (qx[i] + (x > 0 ? qx[i - 1] : 0)), qb = 0.5 * (qy[i] + (y > 0 ? qy[i - W] : 0)), a1 = clamp(qa / h, -1, 1), b1 = clamp(qb / h, -1, 1); u[i] = a1; v[i] = b1; pull[i] = nn * (a1 * a1 + b1 * b1) * ROOT[look(h)]; }
      this.move(dt); this.slide();
    }
    /* sand rolls along the bed. In a bend the water near the bed turns towards the inside, and takes the sand there */
    move(dt) {
      const { W, H, L, sand, rock, water: d, u, v, pull, sx, sy, start, bend, hard } = this, K = this.grip * this.speed, k = dt / L; sx.fill(0); sy.fill(0);
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, a = u[i], b = v[i], s2 = a * a + b * b; let c = 0; if (s2 > 1e-3) { c = (a * a * (v[i + 1] - v[i - 1]) - b * b * (u[i + W] - u[i - W]) + a * b * ((v[i + W] - v[i - W]) - (u[i + 1] - u[i - 1]))) / (2 * L * s2 * Math.sqrt(s2)); c = clamp(c, -14, 14); } bend[i] += (c - bend[i]) * 0.06; }
      const z = this.tmp, roll = this.roll || (this.roll = new Float32Array(this.n)); for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { let p = pull[i] * 4, w = 4; if (x > 0) { p += pull[i - 1]; w++; } if (x < W - 1) { p += pull[i + 1]; w++; } if (y > 0) { p += pull[i - W]; w++; } if (y < H - 1) { p += pull[i + W]; w++; } const e = d[i] < 2e-4 ? 0 : p / w - (sand[i] > hard[i] ? start * 7 : start); roll[i] = e > 0 && sand[i] > rock[i] ? Math.min(K * e * Math.sqrt(e) * k, 0.0009) : 0; z[i] = sand[i] > rock[i] ? sand[i] : rock[i]; }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, m = roll[i]; if (m <= 0) continue; const s = Math.hypot(u[i], v[i]); if (s < 1e-4) continue; const dx = u[i] / s, dy = v[i] / s, t = clamp(-this.turn * d[i] * bend[i], -0.9, 0.9); sx[i] = m * (dx + t * dy); sy[i] = m * (dy - t * dx); }
      /* the most a cell can give in one step is what lies on the rock */
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, a = sx[i], b = sy[i]; if (a === 0 && b === 0) continue; const have = Math.max(0, sand[i] - rock[i]), all = Math.abs(a) + Math.abs(b), f = all > have ? have / all : 1; if (a > 0) { sand[i] -= a * f; if (x < W - 1) sand[i + 1] += a * f; else this.lost.sand += a * f * L * L; } else if (a < 0 && x > 0) { sand[i] += a * f; sand[i - 1] -= a * f; } if (b > 0 && y < H - 1) { sand[i] -= b * f; sand[i + W] += b * f; } else if (b < 0 && y > 0) { sand[i] += b * f; sand[i - W] -= b * f; } }
      /* rolling grains fall into every pit beside them */
      const B = this.fall / L, pit = (i, j) => { const m = roll[i] > roll[j] ? roll[i] : roll[j]; if (m <= 0) return; let q = Math.min(0.22, B * m) * (z[i] - z[j]); if (q > 0) { const h = sand[i] - rock[i]; if (q > h * 0.25) q = h > 0 ? h * 0.25 : 0; } else { const h = sand[j] - rock[j]; if (-q > h * 0.25) q = h > 0 ? -h * 0.25 : 0; } sand[i] -= q; sand[j] += q; }; for (let y = 0; y < H; y++) for (let x = 0; x < W - 1; x++) pit(y * W + x, y * W + x + 1); for (let y = 0; y < H - 1; y++) for (let x = 0; x < W; x++) pit(y * W + x, y * W + x + W);
    }
    /* sand that lies too steep slides. A hard layer (all that lies higher than `hard`) stands like a wall until too much is gone from under it */
    slide() {
      const { W, H, L, sand, rock, water: d, wet, hard } = this, near = this.rest * L; const pair = (i, j, soft) => { let lim = soft; const a = sand[i] > rock[i] ? sand[i] : rock[i], b = sand[j] > rock[j] ? sand[j] : rock[j], e = a - b; if (e > soft ? a > hard[i] : e < -soft && b > hard[j]) lim = soft * 4; if (e > lim) { const m = Math.min((e - lim) * 0.3, Math.max(0, sand[i] - rock[i])); sand[i] -= m; sand[j] += m; } else if (e < -lim) { const m = Math.min((-e - lim) * 0.3, Math.max(0, sand[j] - rock[j])); sand[j] -= m; sand[i] += m; } };
      for (let y = 0; y < H; y++) for (let x = 0; x < W - 1; x++) pair(y * W + x, y * W + x + 1, near); for (let y = 0; y < H - 1; y++) for (let x = 0; x < W; x++) pair(y * W + x, y * W + x + W, near);
      /* and slantwise, so that a heap comes out round: one way in every even step, the other way in every odd one */ const odd = this.odd = this.odd ? 0 : 1, far = near * Math.SQRT2; for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) pair(y * W + x + odd, y * W + x + W + 1 - odd, far);
      const low = this.low; for (let i = 0; i < this.n; i++) { if (sand[i] < low[i]) low[i] = sand[i]; wet[i] += d[i] > 3e-4 ? (1 - wet[i]) * 0.1 : -wet[i] * 0.0004; }
    }
    /* a hand: digs (how < 0) or heaps (how > 0) at x, y; what is dug lands beside it */
    hand(x, y, r, how) { const { W, H, sand, rock } = this, R = Math.ceil(r * 1.9); let took = 0, side = 0; const l = []; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const a = Math.round(x) + i, b = Math.round(y) + j; if (a < 0 || b < 0 || a >= W || b >= H) continue; const e = Math.hypot(a - x, b - y) / r, k = b * W + a; if (e < 1) { const m = Math.min(-how * (1 - e * e), Math.max(0, sand[k] - rock[k])); sand[k] -= m; took += m; } else if (e < 1.8) { const w = Math.sin((e - 1) / 0.8 * Math.PI); l.push(k, w); side += w; } } if (side > 0) for (let q = 0; q < l.length; q += 2) sand[l[q]] += took * l[q + 1] / side; else this.lost.sand += took * this.L * this.L; }
    sum() { let s = 0, w = 0; for (let i = 0; i < this.n; i++) { s += this.sand[i]; w += this.water[i]; } const a = this.L * this.L; return { sand: s * a, water: w * a }; }
  }
  if (typeof module !== 'undefined') module.exports = { Tray }; else globalThis.River = { Tray };
})();
