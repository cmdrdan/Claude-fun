// Only stone: loose stones that push, slide, tumble and sink. Only used once a bridge has already lost its path of push.
(function (root) {
  'use strict';
  const G = 9.81, STEP = 1 / 120, TURNS = 12, SLOP = 0.004, NEAR = 0.02;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  // poly: corners in the world, any turn. o: { grip, dens (compared with water), fixed, kind, data }
  function body(poly, o) {
    let A = 0, cx = 0, cy = 0, n = poly.length; for (let i = 0; i < n; i++) { const p = poly[i], q = poly[(i + 1) % n], c = p[0] * q[1] - q[0] * p[1]; A += c; cx += (p[0] + q[0]) * c; cy += (p[1] + q[1]) * c; }
    const P = A < 0 ? poly.slice().reverse() : poly; A /= 2; cx /= 6 * A; cy /= 6 * A; A = Math.abs(A); let I = 0, r = 0; const loc = P.map(p => [p[0] - cx, p[1] - cy]);
    for (let i = 0; i < n; i++) { const p = loc[i], q = loc[(i + 1) % n], c = p[0] * q[1] - q[0] * p[1]; I += c * (p[0] * p[0] + p[0] * q[0] + q[0] * q[0] + p[1] * p[1] + p[1] * q[1] + q[1] * q[1]) / 12; r = Math.max(r, Math.hypot(p[0], p[1])); }
    const dens = o.dens || 2.4, m = A * dens, b = Object.assign({ x: cx, y: cy, a: 0, vx: 0, vy: 0, w: 0, loc, r, m, im: o.fixed ? 0 : 1 / m, ii: o.fixed ? 0 : 1 / (I * dens), grip: 0.7, dens, W: P.map(p => [p[0], p[1]]), N: [], still: 0 }, o); norms(b); return b;
  }
  function place(b) { const c = Math.cos(b.a), s = Math.sin(b.a); for (let i = 0; i < b.loc.length; i++) { const p = b.loc[i], q = b.W[i]; q[0] = b.x + p[0] * c - p[1] * s; q[1] = b.y + p[0] * s + p[1] * c; } norms(b); }
  function norms(b) { const W = b.W, n = W.length; for (let i = 0; i < n; i++) { const p = W[i], q = W[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy) || 1, m = b.N[i] || (b.N[i] = [0, 0]); m[0] = dy / d; m[1] = -dx / d; } }

  function deepest(A, B) { let best = -Infinity, at = 0; for (let i = 0; i < A.W.length; i++) { const n = A.N[i], p = A.W[i]; let low = Infinity; for (const q of B.W) { const d = (q[0] - p[0]) * n[0] + (q[1] - p[1]) * n[1]; if (d < low) low = d; } if (low > best) { best = low; at = i; if (best > NEAR) break; } } return [best, at]; }
  // Up to two points where A and B touch.
  function touch(A, B) {
    const [sa, ia] = deepest(A, B); if (sa > NEAR) return null; const [sb, ib] = deepest(B, A); if (sb > NEAR) return null;
    const flip = sb > sa + 0.001, R = flip ? B : A, Q = flip ? A : B, i = flip ? ib : ia, n = R.N[i], p1 = R.W[i], p2 = R.W[(i + 1) % R.W.length];
    let e = 0, low = Infinity; for (let k = 0; k < Q.N.length; k++) { const d = Q.N[k][0] * n[0] + Q.N[k][1] * n[1]; if (d < low) { low = d; e = k; } }
    let c = [Q.W[e], Q.W[(e + 1) % Q.W.length]]; const t = [-n[1], n[0]], lo = p1[0] * t[0] + p1[1] * t[1], hi = p2[0] * t[0] + p2[1] * t[1];
    const cut = (P, s, lim) => { const d0 = s * (P[0][0] * t[0] + P[0][1] * t[1]) - lim, d1 = s * (P[1][0] * t[0] + P[1][1] * t[1]) - lim, o = []; if (d0 <= 0) o.push(P[0]); if (d1 <= 0) o.push(P[1]); if (d0 * d1 < 0) { const u = d0 / (d0 - d1); o.push([P[0][0] + u * (P[1][0] - P[0][0]), P[0][1] + u * (P[1][1] - P[0][1])]); } return o; };
    c = cut(c, 1, Math.max(lo, hi)); if (c.length < 2) return null; c = cut(c, -1, -Math.min(lo, hi)); if (c.length < 2) return null;
    const s = flip ? -1 : 1, out = []; c.forEach((q, k) => { const d = (q[0] - p1[0]) * n[0] + (q[1] - p1[1]) * n[1]; if (d <= NEAR) out.push({ x: q[0], y: q[1], d, id: (flip ? 1000 : 0) + i * 20 + e * 2 + k }); });
    return out.length ? { nx: n[0] * s, ny: n[1] * s, pts: out } : null;
  }

  class Fall {
    constructor(o) { this.list = []; this.pairs = new Map(); this.water = 0; this.t = 0; this.stream = 0.5; Object.assign(this, o); this.id = 0; }
    add(poly, o) { const b = body(poly, o || {}); b.id = ++this.id; this.list.push(b); return b; }
    run(dt) { this.left = Math.min(0.05, (this.left || 0) + dt); while (this.left >= STEP) { this.left -= STEP; this.step(STEP); } }
    step(h) {
      const L = this.list; this.t += h;
      for (const b of L) {
        if (!b.im) { if (b.move) { b.x += b.vx * h; b.y += b.vy * h; b.a += b.w * h; place(b); } continue; }
        b.vy -= G * h; const wet = clamp((this.water - b.y) / (b.r * 1.2) + 0.5, 0, 1);
        if (wet > 0) { if (!b.wet && b.vy < -0.6 && this.splash) this.splash(b); b.wet = true; b.vy += G * h * wet / b.dens; const k = Math.exp(-h * (b.dens < 1 ? 2.2 : 2.6) * wet); b.vx = b.vx * k + (b.dens < 1 ? this.stream : this.stream * 0.04) * (1 - k); b.vy *= k; b.w *= Math.exp(-h * 3 * wet); if (b.kind === 'wood') { b.w -= Math.sin(2 * (b.a + b.lie)) * 5 * h * wet; b.age = (b.age || 0) + h; } }
      }
      // who might touch whom: sweep from left to right
      const S = this.sorted || (this.sorted = []); if (S.length !== L.length) { S.length = 0; S.push(...L); } for (const b of S) { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const p of b.W) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; } b.x0 = x0; b.x1 = x1; b.y0 = y0; b.y1 = y1; }
      for (let i = 1; i < S.length; i++) { const b = S[i]; let j = i - 1; while (j >= 0 && S[j].x0 > b.x0) { S[j + 1] = S[j]; j--; } S[j + 1] = b; }
      const C = [], fresh = new Map();
      for (let i = 0; i < S.length; i++) { const a = S[i]; for (let j = i + 1; j < S.length; j++) { const b = S[j]; if (b.x0 > a.x1 + NEAR) break; if ((!a.im && !b.im) || a.y0 > b.y1 + NEAR || b.y0 > a.y1 + NEAR || a.kind === 'wood' || b.kind === 'wood') continue;
        const A = a.id < b.id ? a : b, B = a.id < b.id ? b : a, t = touch(A, B); if (!t) continue; const key = A.id * 8192 + B.id, old = this.pairs.get(key), now = []; const g = Math.sqrt(A.grip * B.grip);
        for (const p of t.pts) { const was = old && old.find(q => q.id === p.id), c = { id: p.id, A, B, nx: t.nx, ny: t.ny, ax: p.x - A.x, ay: p.y - A.y, bx: p.x - B.x, by: p.y - B.y, d: p.d, g, N: was ? was.N : 0, T: was ? was.T : 0 };
          const an = c.ax * c.ny - c.ay * c.nx, bn = c.bx * c.ny - c.by * c.nx, at = c.ax * c.nx + c.ay * c.ny, bt = c.bx * c.nx + c.by * c.ny, im = A.im + B.im; c.kn = 1 / (im + an * an * A.ii + bn * bn * B.ii); c.kt = 1 / (im + at * at * A.ii + bt * bt * B.ii); c.bias = p.d > 0 ? p.d / h : 0.18 * Math.min(0, p.d + SLOP) / h; now.push(c); C.push(c); }
        fresh.set(key, now); } }
      this.pairs = fresh; let hit = 0;
      const push = (c, px, py) => { const A = c.A, B = c.B; A.vx -= px * A.im; A.vy -= py * A.im; A.w -= (c.ax * py - c.ay * px) * A.ii; B.vx += px * B.im; B.vy += py * B.im; B.w += (c.bx * py - c.by * px) * B.ii; };
      for (const c of C) push(c, c.nx * c.N - c.ny * c.T, c.ny * c.N + c.nx * c.T);
      for (let k = 0; k < TURNS; k++) for (const c of C) {
        const A = c.A, B = c.B; let vx = B.vx - B.w * c.by - A.vx + A.w * c.ay, vy = B.vy + B.w * c.bx - A.vy - A.w * c.ax;
        const T = clamp(c.T - c.kt * (-vx * c.ny + vy * c.nx), -c.g * c.N, c.g * c.N), dT = T - c.T; c.T = T; push(c, -c.ny * dT, c.nx * dT);
        vx = B.vx - B.w * c.by - A.vx + A.w * c.ay; vy = B.vy + B.w * c.bx - A.vy - A.w * c.ax;
        const N = Math.max(0, c.N - c.kn * (vx * c.nx + vy * c.ny + c.bias)), dN = N - c.N; if (!k && dN > hit) hit = dN; c.N = N; push(c, c.nx * dN, c.ny * dN);
      }
      if (this.knock && hit > 0.25) this.knock(hit);
      let calm = 0; for (const b of L) { if (!b.im) continue; const v = Math.hypot(b.vx, b.vy); if (v > 14) { b.vx *= 14 / v; b.vy *= 14 / v; } b.w = clamp(b.w, -12, 12); b.x += b.vx * h; b.y += b.vy * h; b.a += b.w * h; place(b); if (b.kind !== 'wood') calm = Math.max(calm, v + Math.abs(b.w) * b.r); }
      this.calm = calm < 0.12 ? (this.calm || 0) + h : 0;
    }
  }
  root.Fall = Fall; Fall.body = body; Fall.place = place; if (typeof module !== 'undefined') module.exports = Fall;
})(typeof globalThis !== 'undefined' ? globalThis : this);
