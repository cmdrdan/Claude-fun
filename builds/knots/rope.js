/* The knot bench: the rope itself.
 *
 * A rope is a closed chain of points in space. x and y lie along the table, z is
 * height above it. The whole rope always has length LENGTH, so shapes compare.
 *
 * THE ONE RULE is in `advance`: however a movement was thought of (loosening,
 * pulling, lifting, dropping), it is only carried out as far as it cannot
 * possibly take one piece of rope through another. For two straight pieces that
 * are a distance d apart, no point of one can reach the other unless some pair
 * of their ends moves by at least d relative to one another. So we look at every
 * pair of pieces, and shrink the movement until that relative motion is under
 * nine tenths of the gap. The knot you drew is the knot you still have.
 */
(function () {
  'use strict';
  const Core = typeof window !== 'undefined' && window.KnotCore ? window.KnotCore : require('./core.js');
  const LENGTH = 100;
  const SAFE = 0.9;

  // Rope radius that suits a tangle of c crossings: more crossings, thinner rope.
  const radiusFor = (c) => LENGTH / (62 + 12.5 * Math.max(3, c));
  const pointsFor = (c) => Math.max(120, Math.min(300, Math.round(LENGTH / (radiusFor(c) * 0.85) / 4) * 4));

  // ---------------------------------------------------------------- geometry
  const st = { u: 0, v: 0 }; // where on the two pieces the nearest points are
  // Squared distance between two straight pieces in space (after Ericson).
  function gap2(X, a, b, c, d) {
    a *= 3; b *= 3; c *= 3; d *= 3;
    const ux = X[b] - X[a], uy = X[b + 1] - X[a + 1], uz = X[b + 2] - X[a + 2];
    const vx = X[d] - X[c], vy = X[d + 1] - X[c + 1], vz = X[d + 2] - X[c + 2];
    const rx = X[a] - X[c], ry = X[a + 1] - X[c + 1], rz = X[a + 2] - X[c + 2];
    const A = ux * ux + uy * uy + uz * uz, E = vx * vx + vy * vy + vz * vz, F = vx * rx + vy * ry + vz * rz;
    const C = ux * rx + uy * ry + uz * rz, B = ux * vx + uy * vy + uz * vz, den = A * E - B * B;
    let s = den > 1e-12 ? (B * F - C * E) / den : 0;
    s = s < 0 ? 0 : s > 1 ? 1 : s;
    let t = E > 1e-18 ? (B * s + F) / E : 0;
    if (t < 0) { t = 0; s = A > 1e-18 ? -C / A : 0; s = s < 0 ? 0 : s > 1 ? 1 : s; } else if (t > 1) { t = 1; s = A > 1e-18 ? (B - C) / A : 0; s = s < 0 ? 0 : s > 1 ? 1 : s; }
    st.u = s; st.v = t;
    const dx = rx + s * ux - t * vx, dy = ry + s * uy - t * vy, dz = rz + s * uz - t * vz;
    return dx * dx + dy * dy + dz * dz;
  }

  class Rope {
    constructor(points, radius) { // points: [[x,y,z],...]
      this.set(points);
      this.r = radius || 1;
      this.tau = 0;
      this.energy = Infinity;
      this.steps = 0;
      this.held = null;
    }
    set(points) {
      const n = this.n = points.length;
      this.X = new Float64Array(3 * n);
      points.forEach((p, i) => { this.X[3 * i] = p[0]; this.X[3 * i + 1] = p[1]; this.X[3 * i + 2] = p[2] || 0; });
      this.D = new Float64Array(3 * n);
      this.G = new Float64Array(3 * n);
      this.S = new Float64Array(3 * n);
      this.kernel = null; this.energy = Infinity;
      this.mid = new Float64Array(3 * n); this.half = new Float64Array(n);
      this.T = new Float64Array(3 * n);
    }
    points() { const out = []; for (let i = 0; i < this.n; i++) out.push([this.X[3 * i], this.X[3 * i + 1], this.X[3 * i + 2]]); return out; }
    length() { let s = 0; const X = this.X, n = this.n; for (let i = 0; i < n; i++) { const a = 3 * i, b = 3 * ((i + 1) % n); s += Math.hypot(X[b] - X[a], X[b + 1] - X[a + 1], X[b + 2] - X[a + 2]); } return s; }
    diagram() { return Core.readRope(this.points()); }

    measure() { // middles, half lengths and directions of the pieces
      const { X, n, mid, half, T } = this;
      for (let i = 0; i < n; i++) {
        const a = 3 * i, b = 3 * ((i + 1) % n);
        const dx = X[b] - X[a], dy = X[b + 1] - X[a + 1], dz = X[b + 2] - X[a + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9;
        mid[a] = (X[a] + X[b]) / 2; mid[a + 1] = (X[a + 1] + X[b + 1]) / 2; mid[a + 2] = (X[a + 2] + X[b + 2]) / 2;
        half[i] = l / 2; T[a] = dx / l; T[a + 1] = dy / l; T[a + 2] = dz / l;
      }
    }

    /* Carry out the movement D, or as much of it as is certainly safe.
     * Returns the fraction of it that was done. */
    advance() {
      const { X, D, n } = this;
      let big = 0;
      for (let i = 0; i < n; i++) { const m = D[3 * i] * D[3 * i] + D[3 * i + 1] * D[3 * i + 1] + D[3 * i + 2] * D[3 * i + 2]; if (m > big) big = m; }
      big = Math.sqrt(big);
      if (!(big > 0) || !isFinite(big)) return 0;
      this.measure();
      const { mid, half } = this, reach = 2 * big / SAFE;
      let scale = 1;
      // Two rounds of slowing down only the pieces concerned, then one for all.
      for (let round = 0; round < 3; round++) {
        let worst = 0;
        for (let i = 0; i < n - 2; i++) {
          const a = 3 * i, a2 = 3 * ((i + 1) % n), ax = mid[a], ay = mid[a + 1], az = mid[a + 2], hi = half[i];
          for (let j = i + 2; j < n; j++) {
            if (i === 0 && j === n - 1) continue;
            const c = 3 * j, dx = mid[c] - ax, dy = mid[c + 1] - ay, dz = mid[c + 2] - az, w = reach + hi + half[j];
            if (dx * dx + dy * dy + dz * dz > w * w) continue;
            const c2 = 3 * ((j + 1) % n);
            let rel = 0;
            for (const p of [a, a2]) for (const q of [c, c2]) {
              const ex = D[p] - D[q], ey = D[p + 1] - D[q + 1], ez = D[p + 2] - D[q + 2], e = ex * ex + ey * ey + ez * ez;
              if (e > rel) rel = e;
            }
            if (rel < 1e-24) continue;
            rel = Math.sqrt(rel);
            const g = Math.sqrt(gap2(X, i, (i + 1) % n, j, (j + 1) % n)), ratio = rel / (SAFE * g + 1e-30);
            if (ratio <= 1) continue;
            if (round < 2) { // these four ends share out their movement
              const k = 1 - 0.98 / ratio;
              for (let q = 0; q < 3; q++) {
                const m = (D[a + q] + D[a2 + q] + D[c + q] + D[c2 + q]) / 4;
                D[a + q] += (m - D[a + q]) * k; D[a2 + q] += (m - D[a2 + q]) * k; D[c + q] += (m - D[c + q]) * k; D[c2 + q] += (m - D[c2 + q]) * k;
              }
            }
            if (ratio > worst) worst = ratio;
          }
        }
        if (worst <= 1) break;
        if (round === 2) scale = 1 / worst;
      }
      for (let i = 0; i < 3 * n; i++) X[i] += D[i] * scale;
      // Neighbouring pieces share an end; they can only meet by folding flat back.
      this.steps++;
      if (this.watch) this.watch(this, scale);
      return scale;
    }

    /* The gap to the nearest other strand, for each point, ignoring rope that
     * is only near because it is the same strand carrying on. */
    clearance(limit) {
      const { X, n } = this, out = new Float64Array(n).fill(limit === undefined ? 1e9 : limit);
      this.measure();
      const { mid, half, T } = this, lim = limit === undefined ? 1e9 : limit;
      const arc = new Float64Array(n + 1);
      for (let i = 0; i < n; i++) arc[i + 1] = arc[i] + 2 * half[i];
      const L = arc[n];
      for (let i = 0; i < n - 2; i++) {
        const a = 3 * i;
        for (let j = i + 2; j < n; j++) {
          const c = 3 * j, dx = mid[c] - mid[a], dy = mid[c + 1] - mid[a + 1], dz = mid[c + 2] - mid[a + 2], w = lim + half[i] + half[j], q = dx * dx + dy * dy + dz * dz;
          if (q > w * w) continue;
          let along = arc[j] - arc[i]; along = Math.min(along, L - along);
          if (along < 1.8 * Math.sqrt(q) && along < 12) continue; // same strand, gently bending
          if (along < 3 * half[i] + 3 * half[j]) continue;
          const g = Math.sqrt(gap2(X, i, (i + 1) % n, j, (j + 1) % n));
          const i2 = (i + 1) % n, j2 = (j + 1) % n;
          if (g < out[i]) out[i] = g; if (g < out[i2]) out[i2] = g; if (g < out[j]) out[j] = g; if (g < out[j2]) out[j2] = g;
        }
      }
      return out;
    }

    // ------------------------------------------------------------ loosening
    /* Every bit of rope pushes every other bit away, by the tangent-point
     * energy  |T x d|^3 / |d|^6 : it is huge when two strands come close and
     * small for rope that merely carries on. We go downhill in the smoothed
     * way that Yu, Schumacher and Crane describe in "Repulsive Curves" (2021):
     * long slow bends are allowed to move much faster than short sharp ones. */
    repulsion() {
      const { n, mid, half, T, G } = this;
      this.measure();
      G.fill(0);
      let E = 0;
      const gm = this.gm || (this.gm = new Float64Array(3 * n)), gt = this.gt || (this.gt = new Float64Array(3 * n));
      if (gm.length !== 3 * n) { this.gm = new Float64Array(3 * n); this.gt = new Float64Array(3 * n); return this.repulsion(); }
      gm.fill(0); gt.fill(0);
      for (let i = 0; i < n; i++) {
        const a = 3 * i, x = mid[a], y = mid[a + 1], z = mid[a + 2], tx = T[a], ty = T[a + 1], tz = T[a + 2], li = 2 * half[i];
        let gx = 0, gy = 0, gz = 0, hx = 0, hy = 0, hz = 0;
        for (let j = i + 2 - n; j < i - 1; j++) {
          const c = 3 * (j < 0 ? j + n : j);
          const dx = mid[c] - x, dy = mid[c + 1] - y, dz = mid[c + 2] - z;
          const r2 = dx * dx + dy * dy + dz * dz, td = tx * dx + ty * dy + tz * dz;
          const c2 = r2 - td * td;
          if (c2 <= 1e-12 * r2) continue;
          const c1 = Math.sqrt(c2), w = li * 2 * half[c / 3], i2 = 1 / r2, i6 = i2 * i2 * i2;
          E += w * c1 * c2 * i6;
          const p = 3 * c1 * i6 * w, q = -6 * c1 * c2 * i6 * i2 * w;
          const s = p + q, u = -p * td;
          const fx = s * dx + u * tx, fy = s * dy + u * ty, fz = s * dz + u * tz; // slope in d
          gm[c] += fx; gm[c + 1] += fy; gm[c + 2] += fz;
          gx -= fx; gy -= fy; gz -= fz;
          const k = -p * td; hx += k * dx; hy += k * dy; hz += k * dz;       // slope in T
        }
        gm[a] += gx; gm[a + 1] += gy; gm[a + 2] += gz;
        const k = hx * tx + hy * ty + hz * tz;
        gt[a] = (hx - k * tx) / li; gt[a + 1] = (hy - k * ty) / li; gt[a + 2] = (hz - k * tz) / li;
      }
      for (let i = 0; i < n; i++) {
        const a = 3 * i, b = 3 * ((i + 1) % n);
        for (let q = 0; q < 3; q++) { G[a + q] += gm[a + q] / 2 - gt[a + q]; G[b + q] += gm[a + q] / 2 + gt[a + q]; }
      }
      return E;
    }
    smooth(V, out) { // apply the smoothing: a fixed bell-shaped weight round the loop
      const n = this.n;
      if (!this.kernel || this.kernel.length !== n) {
        const K = this.kernel = new Float64Array(n);
        for (let m = 0; m < n; m++) { let s = 0; for (let k = 1; k <= n / 2; k++) s += Math.cos(2 * Math.PI * k * m / n) / (0.35 + Math.pow(k, 10 / 3)); K[m] = 2 * s / n; }
      }
      const K = this.kernel;
      for (let i = 0; i < n; i++) {
        let x = 0, y = 0, z = 0;
        for (let j = 0; j < n; j++) { const w = K[i >= j ? i - j : i - j + n], c = 3 * j; x += w * V[c]; y += w * V[c + 1]; z += w * V[c + 2]; }
        out[3 * i] = x; out[3 * i + 1] = y; out[3 * i + 2] = z;
      }
    }

    /* One step of loosening. `flat` (0 to 1) is how strongly the rope is also
     * asked to lie down on the table. Returns how far things moved. */
    loosen(flat, most) {
      const { n, X, D, G, S } = this;
      const E0 = this.repulsion();
      const h = LENGTH / n;
      // Lying down: a gentle pull towards the middle height.
      let zc = 0; for (let i = 0; i < n; i++) zc += X[3 * i + 2]; zc /= n;
      let Ez = 0; const kz = flat * 0.02 * E0 / LENGTH;
      if (flat) for (let i = 0; i < n; i++) { const z = X[3 * i + 2] - zc; Ez += kz * h * z * z / 2; G[3 * i + 2] += kz * h * z; }
      const E = E0 + Ez;
      if (!this.tau || this.flat !== flat) { this.flat = flat; if (!this.tau) this.tau = 1; } else if (E > this.energy * 1.0005) this.tau *= 0.6; else this.tau *= 1.08;
      this.energy = E; this.bare = E0;
      this.smooth(G, S);
      // Do not try to change the total length.
      const { T } = this, C = this.C && this.C.length === 3 * n ? this.C : (this.C = new Float64Array(3 * n)), CS = this.CS && this.CS.length === 3 * n ? this.CS : (this.CS = new Float64Array(3 * n));
      for (let i = 0; i < n; i++) { const p = 3 * ((i + n - 1) % n), a = 3 * i; for (let q = 0; q < 3; q++) C[a + q] = T[p + q] - T[a + q]; }
      this.smooth(C, CS);
      let cs = 0, cc = 0; for (let i = 0; i < 3 * n; i++) { cs += C[i] * S[i]; cc += C[i] * CS[i]; }
      const mu = cc > 1e-12 ? cs / cc : 0;
      let big = 0;
      for (let i = 0; i < 3 * n; i++) { S[i] -= mu * CS[i]; if (Math.abs(S[i]) > big) big = Math.abs(S[i]); }
      if (!(big > 0)) return 0;
      const cap = (most || 0.6) * h * 1.6;
      let tau = this.tau * LENGTH * LENGTH / 300;
      if (tau * big > cap) { tau = cap / big; this.tau = Math.min(this.tau, 3 * tau * 300 / LENGTH / LENGTH); }
      for (let i = 0; i < 3 * n; i++) D[i] = -tau * S[i];
      this.evenOut(3);
      const f = this.advance();
      if (f < 0.3) this.tau *= 0.7;
      return tau * big * f;
    }

    // Adjust the movement D so that every piece ends up near its proper length.
    evenOut(rounds, soft) {
      const { X, D, n } = this, h = LENGTH / n, k = soft || 0.5;
      for (let r = 0; r < rounds; r++) for (let i0 = 0; i0 < n; i0++) {
        const i = r & 1 ? n - 1 - i0 : i0, a = 3 * i, b = 3 * ((i + 1) % n);
        const dx = X[b] + D[b] - X[a] - D[a], dy = X[b + 1] + D[b + 1] - X[a + 1] - D[a + 1], dz = X[b + 2] + D[b + 2] - X[a + 2] - D[a + 2];
        const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9, c = k * (l - h) / l;
        D[a] += c * dx; D[a + 1] += c * dy; D[a + 2] += c * dz; D[b] -= c * dx; D[b + 1] -= c * dy; D[b + 2] -= c * dz;
      }
    }
  }

  // ---------------------------------------------------------------- laying out
  /* Give a flat closed line its heights: a strand that passes on top at a
   * crossing is up there, one that passes below is down. */
  function lay(pts, X, top, r) {
    const v = Core.visitsOf(pts, X, top), n = pts.length, M = v.s.length;
    if (!M) return pts.map((p) => [p[0], p[1], r]);
    const at = (s) => { const i = Math.floor(s) % n, u = s - Math.floor(s), a = pts[i], b = pts[(i + 1) % n]; return [a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1])]; };
    const out = [];
    const len = [0]; for (let i = 0; i < n; i++) len.push(len[i] + Math.hypot(pts[(i + 1) % n][0] - pts[i][0], pts[(i + 1) % n][1] - pts[i][1]));
    const L = len[n], arc = (s) => len[Math.floor(s) % n] + (s - Math.floor(s)) * (len[Math.floor(s) % n + 1] - len[Math.floor(s) % n]);
    const as = v.s.map(arc), zs = v.over.map((o) => (o ? 3 * r : r));
    const height = (a) => { // smooth between one crossing and the next
      let k = 0; while (k < M && as[k] <= a) k++;
      const j = (k + M - 1) % M; k %= M;
      let span = as[k] - as[j]; if (span <= 0) span += L;
      let u = (a - as[j]); if (u < 0) u += L; u = Math.max(0, Math.min(1, u / span));
      const w = Math.max(0, Math.min(1, (u - 0.18) / 0.64)), e = w * w * (3 - 2 * w);
      return zs[j] + (zs[k] - zs[j]) * e;
    };
    // The points of the line, plus a short level piece round every crossing.
    const marks = [];
    for (let i = 0; i < n; i++) marks.push({ s: i, a: len[i] });
    for (let k = 0; k < M; k++) {
      const s = v.s[k], i = Math.floor(s), prev = (as[k] - as[(k + M - 1) % M] + L) % L || L, next = (as[(k + 1) % M] - as[k] + L) % L || L;
      const seg = len[i + 1] - len[i], f = s - i;
      const back = Math.min(f * seg * 0.6, prev * 0.16, r), fwd = Math.min((1 - f) * seg * 0.6, next * 0.16, r);
      marks.push({ s: s - back / seg, a: as[k] - back, z: zs[k] }, { s: s + fwd / seg, a: as[k] + fwd, z: zs[k] });
    }
    marks.sort((p, q) => p.s - q.s);
    for (const m of marks) { const p = at(m.s); out.push([p[0], p[1], m.z === undefined ? height(m.a) : m.z]); }
    return out;
  }

  /* Change how many points a rope has without changing its knot. Cutting a
   * piece in half is always safe. Dropping a point is safe when the little
   * triangle it leaves behind has nothing near enough to be caught in it. */
  function refit(points, want) {
    let P = points.map((p) => p.slice());
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    let L = 0; P.forEach((p, i) => { L += dist(p, P[(i + 1) % P.length]); });
    const h = L / want;
    for (let again = true; again;) { // split long pieces
      again = false;
      const out = [];
      P.forEach((p, i) => { const q = P[(i + 1) % P.length]; out.push(p); if (dist(p, q) > 1.35 * h) { out.push([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2]); again = true; } });
      P = out;
    }
    const stuck = new Set();
    while (P.length > want) {
      const n = P.length;
      let best = -1, bestCost = Infinity;
      for (let i = 0; i < n; i++) {
        if (stuck.has(P[i])) continue;
        const a = P[(i + n - 1) % n], b = P[(i + 1) % n], c = dist(a, P[i]) + dist(P[i], b);
        if (c < bestCost) { bestCost = c; best = i; }
      }
      if (best < 0 || bestCost > 2.6 * h) break;
      const i = best, a = P[(i + n - 1) % n], b = P[(i + 1) % n], p = P[i];
      const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2;
      let t = l2 ? ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1] + (p[2] - a[2]) * ab[2]) / l2 : 0; t = Math.max(0, Math.min(1, t));
      const sweep = Math.hypot(p[0] - a[0] - t * ab[0], p[1] - a[1] - t * ab[1], p[2] - a[2] - t * ab[2]);
      let ok = true;
      if (sweep > 1e-9) {
        const need = (sweep / SAFE) ** 2, box = sweep / SAFE + Math.max(dist(a, p), dist(p, b));
        for (let j = 0; j < n && ok; j++) {
          const k = (j + 1) % n;
          if (j === i || k === i || k === (i + n - 1) % n || j === (i + 1) % n) continue;
          const c = P[j], d = P[k];
          if (Math.min(c[0], d[0]) - p[0] > box || p[0] - Math.max(c[0], d[0]) > box || Math.min(c[1], d[1]) - p[1] > box || p[1] - Math.max(c[1], d[1]) > box) continue;
          const Q = [...a, ...p, ...b, ...c, ...d];
          if (gap2(Q, 0, 1, 3, 4) <= need || gap2(Q, 1, 2, 3, 4) <= need) ok = false;
        }
      }
      if (ok) P.splice(i, 1); else stuck.add(P[i]);
    }
    return P;
  }

  const api = { refit, LENGTH, Rope, lay, gap2, near: st, radiusFor, pointsFor };
  if (typeof window !== 'undefined') window.KnotRope = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
