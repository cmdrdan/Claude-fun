/* The knot bench: the rope itself.
 *
 * A rope is a closed chain of points in space. x and y lie along the table, z is
 * height above it. The whole rope always has length LENGTH, so shapes compare.
 *
 * THE ONE RULE is in `advance`: however a movement was thought of (loosening,
 * pulling, lifting, dropping), it is only carried out as far as it cannot
 * possibly take one piece of rope through another. Take two straight pieces and
 * the shortest line between them. A wall across that line keeps them apart. If
 * all four ends are still on their own side of the wall when the movement is
 * over, then, because each moved in a straight line, the pieces were apart all
 * the way through. So we look at every pair of pieces near enough to matter, take
 * out whatever would push an end through the wall, and slow the whole movement
 * down if anything is left. The knot you drew is the knot you still have.
 */
(function () {
  'use strict';
  const Core = typeof window !== 'undefined' && window.KnotCore ? window.KnotCore : require('./core.js');
  const LENGTH = 100;
  const SAFE = 0.9; // how much of a gap one step may use up
  const FLOOR = 0.02; // and no step may ever leave a gap narrower than this
  const ENDS = [0, 0], OTHER = [0, 0];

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
      this.plump = 1; // how much of its full thickness the rope insists on just now
      this.steps = 0;
    }
    set(points) {
      const n = this.n = points.length;
      this.X = new Float64Array(3 * n);
      points.forEach((p, i) => { this.X[3 * i] = p[0]; this.X[3 * i + 1] = p[1]; this.X[3 * i + 2] = p[2] || 0; });
      this.D = new Float64Array(3 * n);
      this.G = new Float64Array(3 * n);
      this.S = new Float64Array(3 * n);
      this.piece = this.length() / n; // how long each piece is when nothing pulls at it
      this.kernel = null; this.energy = Infinity; this.old = null; this.tau = 0;
      this.mid = new Float64Array(3 * n); this.half = new Float64Array(n);
      this.T = new Float64Array(3 * n);
    }
    points() { const out = []; for (let i = 0; i < this.n; i++) out.push([this.X[3 * i], this.X[3 * i + 1], this.X[3 * i + 2]]); return out; }
    length() { let s = 0; const X = this.X, n = this.n; for (let i = 0; i < n; i++) { const a = 3 * i, b = 3 * ((i + 1) % n); s += Math.hypot(X[b] - X[a], X[b + 1] - X[a + 1], X[b + 2] - X[a + 2]); } return s; }
    height() { let a = Infinity, b = -Infinity; for (let i = 2; i < 3 * this.n; i += 3) { a = Math.min(a, this.X[i]); b = Math.max(b, this.X[i]); } return b - a; }
    diagram() { return Core.readRope(this.points()); }

    // If the points have bunched up in one place and thinned out in another, share them out again.
    respace() {
      this.measure();
      let a = Infinity, b = 0; for (const x of this.half) { if (x < a) a = x; if (x > b) b = x; }
      const h = LENGTH / this.n / 2;
      if (b < 1.35 * h && a > 0.6 * h) return false;
      const e = this.energy, t = this.tau;
      this.set(refit(this.points(), this.n)); this.energy = e * 1.1; this.steps++; this.keepTau = t;
      return true;
    }
    // Enlarge or shrink the whole picture evenly so the rope keeps its length.
    resize() {
      const { X, n } = this, k = LENGTH / this.length();
      let mx = 0, my = 0, mz = 0; for (let i = 0; i < n; i++) { mx += X[3 * i]; my += X[3 * i + 1]; mz += X[3 * i + 2]; } mx /= n; my /= n; mz /= n;
      for (let i = 0; i < n; i++) { X[3 * i] = mx + k * (X[3 * i] - mx); X[3 * i + 1] = my + k * (X[3 * i + 1] - my); X[3 * i + 2] = mz + k * (X[3 * i + 2] - mz); }
    }
    // Turn the whole rope stiffly about a line through its middle.
    rotate(w, angle) {
      const { X, n } = this, c = Math.cos(angle), s = Math.sin(angle), k = 1 - c, [a, b, e] = w;
      let mx = 0, my = 0, mz = 0; for (let i = 0; i < n; i++) { mx += X[3 * i]; my += X[3 * i + 1]; mz += X[3 * i + 2]; } mx /= n; my /= n; mz /= n;
      for (let i = 0; i < n; i++) {
        const x = X[3 * i] - mx, y = X[3 * i + 1] - my, z = X[3 * i + 2] - mz, d = (a * x + b * y + e * z) * k;
        X[3 * i] = mx + x * c + (b * z - e * y) * s + a * d; X[3 * i + 1] = my + y * c + (e * x - a * z) * s + b * d; X[3 * i + 2] = mz + z * c + (a * y - b * x) * s + e * d;
      }
      this.energy = Infinity; if (this.V) this.V.fill(0);
    }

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
      // Rounds of taking away only the part that brings two pieces together,
      // then a last look that slows the whole movement if anything is left.
      for (let round = 0; round < 5; round++) {
        const last = round === 4;
        let worst = 1, hit = 0;
        for (let i = 0; i < n - 2; i++) {
          const a = 3 * i, i2 = (i + 1) % n, a2 = 3 * i2, ax = mid[a], ay = mid[a + 1], az = mid[a + 2], hi = half[i];
          for (let j = i + 2; j < n; j++) {
            const c = 3 * j, dx = mid[c] - ax, dy = mid[c + 1] - ay, dz = mid[c + 2] - az, w = reach + hi + half[j];
            if (dx * dx + dy * dy + dz * dz > w * w) continue;
            if (i === 0 && j === n - 1) continue;
            const j2 = (j + 1) % n, c2 = 3 * j2;
            const g = Math.sqrt(gap2(X, i, i2, j, j2)) || 1e-15, u = st.u, v = st.v;
            const x = (X[c] + v * (X[c2] - X[c]) - X[a] - u * (X[a2] - X[a])) / g, y = (X[c + 1] + v * (X[c2 + 1] - X[c + 1]) - X[a + 1] - u * (X[a2 + 1] - X[a + 1])) / g, z = (X[c + 2] + v * (X[c2 + 2] - X[c + 2]) - X[a + 2] - u * (X[a2 + 2] - X[a + 2])) / g;
            const keep = g > FLOOR ? Math.max((1 - SAFE) * g, FLOOR) : 0.999 * g;
            ENDS[0] = a; ENDS[1] = a2; OTHER[0] = c; OTHER[1] = c2;
            for (let e = 0; e < 4; e++) {
              const p = ENDS[e >> 1], q = OTHER[e & 1];
              const now = (X[q] - X[p]) * x + (X[q + 1] - X[p + 1]) * y + (X[q + 2] - X[p + 2]) * z - keep;
              const rate = (D[q] - D[p]) * x + (D[q + 1] - D[p + 1]) * y + (D[q + 2] - D[p + 2]) * z;
              if (now + rate >= 0) continue;
              hit++;
              const t = Math.max(0, now) / -rate;
              if (t < worst) worst = t;
              if (!last) { // the two ends give way equally
                const m = -(rate + 0.9 * Math.max(0, now)) / 2;
                D[p] -= m * x; D[p + 1] -= m * y; D[p + 2] -= m * z; D[q] += m * x; D[q + 1] += m * y; D[q + 2] += m * z;
              }
            }
          }
        }
        if (!hit) break;
        if (last) scale = worst;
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
      const soft = 0.36 * (LENGTH / n) * (LENGTH / n); // closer than a piece's length, contact takes over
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
          const c1 = Math.sqrt(c2), w = li * 2 * half[c / 3], i2 = 1 / (r2 + soft), i6 = i2 * i2 * i2;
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

    /* One step of loosening. `ceiling`, if given, is a height the rope may not
     * rise above its lowest point: a board coming down on it, so that it ends up
     * lying on the table. Returns how far things moved. */
    loosen(ceiling, most) {
      if (this.steps % 20 === 19) this.respace();
      const { n, X, D, G, S } = this, h = LENGTH / n;
      const E = this.bare = this.repulsion();
      const fresh = !this.old || this.old.length !== 3 * n;
      if (fresh) { this.old = new Float64Array(3 * n); this.V = new Float64Array(3 * n); this.tau = (this.keepTau || 0) * 0.7; this.keepTau = 0; } else if (E > this.energy * 1.06 && !this.pressed && !this.backed) {
        // That step did not help: go back to where we were and tread more softly.
        X.set(this.old); this.V.fill(0); this.tau *= 0.3; this.backed = 3; return 0;
      }
      if (this.backed) this.backed--;
      this.old.set(X);
      this.smooth(G, S);
      /* The rope's length must not matter, only its shape: so go downhill on
       * energy times length, and put the length right by scaling at the end. */
      const { T } = this, C = this.C && this.C.length === 3 * n ? this.C : (this.C = new Float64Array(3 * n)), CS = this.CS && this.CS.length === 3 * n ? this.CS : (this.CS = new Float64Array(3 * n));
      for (let i = 0; i < n; i++) { const p = 3 * ((i + n - 1) % n), a = 3 * i; for (let q = 0; q < 3; q++) C[a + q] = T[p + q] - T[a + q]; }
      this.smooth(C, CS);
      const mu = -E / LENGTH;
      let big = 0, uphill = 0;
      const V = this.V, roof = 90 / E, scale = LENGTH * LENGTH / 300;
      for (let i = 0; i < 3 * n; i++) { S[i] -= mu * CS[i]; uphill += S[i] * V[i]; }
      const worse = !ceiling && E > this.energy * 1.0002; // under a board the weight does work too, so rising energy means nothing
      this.energy = E;
      // A rolling start: keep some of the last step, unless it now points uphill.
      const keep = uphill > 0 || worse ? 0 : 0.86;
      this.tau = Math.max(roof / 60, Math.min(ceiling ? roof / 6 : roof, !this.tau ? roof / 16 : uphill > 0 ? this.tau * 0.6 : worse ? this.tau * 0.75 : this.tau * 1.07));
      // Creeping for too long means we are caught on something: take a bold step.
      this.creep = !ceiling && this.tau < roof / 20 ? (this.creep || 0) + 1 : 0;
      if (this.creep > 24) { this.tau = roof / 10; this.creep = 0; this.backed = 6; }
      for (let i = 0; i < 3 * n; i++) { V[i] = keep * V[i] - this.tau * scale * S[i]; if (Math.abs(V[i]) > big) big = Math.abs(V[i]); }
      if (!(big > 0)) return 0;
      const cap = (most || 0.6) * h * 1.6, fit = big > cap ? cap / big : 1;
      for (let i = 0; i < 3 * n; i++) { V[i] *= fit; D[i] = V[i]; }
      /* A little stiffness irons out kinks shorter than the slow bends above,
       * and points slide along the rope (never sideways) to stay evenly spaced. */
      const calm = 0.12 * Math.min(1, 0.03 + 4 * this.tau / roof);
      for (let i = 0; i < n; i++) {
        const p = 3 * ((i + n - 1) % n), a = 3 * i, b = 3 * ((i + 1) % n);
        const lx = X[p] + X[b] - 2 * X[a], ly = X[p + 1] + X[b + 1] - 2 * X[a + 1], lz = X[p + 2] + X[b + 2] - 2 * X[a + 2];
        let tx = X[b] - X[p], ty = X[b + 1] - X[p + 1], tz = X[b + 2] - X[p + 2]; const tl = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1e-9; tx /= tl; ty /= tl; tz /= tl;
        const along = lx * tx + ly * ty + lz * tz, slide = 0.3;
        // Rope will not take a sharp corner: past about 25 degrees it springs back.
        const bend = Math.sqrt(Math.max(0, lx * lx + ly * ly + lz * lz - along * along)) / (0.5 * tl), side = calm + 0.3 * Math.max(0, Math.min(1, (bend - 0.42) / 0.4));
        D[a] += side * (lx - along * tx) + slide * along * tx; D[a + 1] += side * (ly - along * ty) + slide * along * ty; D[a + 2] += side * (lz - along * tz) + slide * along * tz;
      }
      const size = 2 * this.r * this.plump;
      this.findTouching(size, size + 2 * cap);
      const rounds = this.touching.length ? 6 : 3;
      let low = Infinity;
      this.pressed = !!ceiling;
      if (ceiling) for (let i = 0; i < n; i++) low = Math.min(low, X[3 * i + 2]);
      if (ceiling) for (let i = 2; i < 3 * n; i += 3) D[i] -= Math.min(0.12 * h, 0.08 * (X[i] - low)); // its own weight
      for (let q = 0; q < rounds; q++) {
        if (ceiling) for (let i = 2; i < 3 * n; i += 3) { const over = X[i] + D[i] - low - ceiling, under = low - X[i] - D[i]; if (over > 0) D[i] -= Math.min(over, 0.5 * h); else if (under > 0) D[i] += under; }
        this.pushApart(size, 0.7);
      }
      let far = 0; for (let i = 0; i < n; i++) far = Math.max(far, D[3 * i] ** 2 + D[3 * i + 1] ** 2 + D[3 * i + 2] ** 2);
      far = Math.sqrt(far); if (far > 2 * cap) for (let i = 0; i < 3 * n; i++) D[i] *= 2 * cap / far;
      const f = this.advance();
      this.resize(); this.piece = h;
      return big * fit * f;
    }

    /* Which strands touch, or nearly: pairs of pieces closer than `reach` that
     * are not simply neighbours along the rope. Remembers the direction from
     * one to the other, so they can be asked to keep `size` apart. */
    findTouching(size, reach) {
      const { X, n } = this;
      this.measure();
      const { mid, half } = this, away = Math.max(2 * size, 2.5 * LENGTH / n); // nearer than this along the rope is just the rope bending
      const list = this.touching = [], arc = this.arc && this.arc.length === n + 1 ? this.arc : (this.arc = new Float64Array(n + 1));
      for (let i = 0; i < n; i++) arc[i + 1] = arc[i] + 2 * half[i];
      const L = arc[n];
      for (let i = 0; i < n; i++) {
        const a = 3 * i;
        for (let j = i + 2; j < n; j++) {
          const run = arc[j] - arc[i + 1]; if (run < away) continue; if (L - arc[j + 1] + arc[i] < away) break;
          const c = 3 * j, dx = mid[c] - mid[a], dy = mid[c + 1] - mid[a + 1], dz = mid[c + 2] - mid[a + 2], w = reach + half[i] + half[j];
          if (dx * dx + dy * dy + dz * dz > w * w) continue;
          const i2 = (i + 1) % n, j2 = (j + 1) % n, g2 = gap2(X, i, i2, j, j2);
          if (g2 > reach * reach) continue;
          const g = Math.sqrt(g2) || 1e-9, u = st.u, v = st.v, a2 = 3 * i2, c2 = 3 * j2;
          list.push({ a, a2, c, c2, u, v, g,
            x: (X[c] + v * (X[c2] - X[c]) - X[a] - u * (X[a2] - X[a])) / g,
            y: (X[c + 1] + v * (X[c2 + 1] - X[c + 1]) - X[a + 1] - u * (X[a2 + 1] - X[a + 1])) / g,
            z: (X[c + 2] + v * (X[c2 + 2] - X[c + 2]) - X[a + 2] - u * (X[a2 + 2] - X[a + 2])) / g });
        }
      }
      return list.length;
    }
    // Adjust the movement D so that touching strands keep `size` between them.
    pushApart(size, k) {
      const { D } = this, step = 0.25 * LENGTH / this.n;
      for (const t of this.touching) {
        const { a, a2, c, c2, u, v, x, y, z } = t, p = 1 - u, q = 1 - v;
        const rel = (q * D[c] + v * D[c2] - p * D[a] - u * D[a2]) * x + (q * D[c + 1] + v * D[c2 + 1] - p * D[a + 1] - u * D[a2 + 1]) * y + (q * D[c + 2] + v * D[c2 + 2] - p * D[a + 2] - u * D[a2 + 2]) * z;
        const lack = Math.min(size, t.g + step) - t.g - rel;
        if (lack <= 0) continue;
        const m = k * lack / (p * p + u * u + q * q + v * v), mx = m * x, my = m * y, mz = m * z;
        D[a] -= p * mx; D[a + 1] -= p * my; D[a + 2] -= p * mz; D[a2] -= u * mx; D[a2 + 1] -= u * my; D[a2 + 2] -= u * mz;
        D[c] += q * mx; D[c + 1] += q * my; D[c + 2] += q * mz; D[c2] += v * mx; D[c2 + 1] += v * my; D[c2 + 2] += v * mz;
      }
    }

    /* One step of handling, with no wish of its own: the rope stays where it lies
     * except where a hand drags it, its own weight lowers it, or another strand
     * is in the way. `hold` = {i, x, y, z} puts point i on its way to x,y,z.
     * The rest follows as a chain does: each point only moves once the piece
     * before it is stretched tight. Returns the largest movement. */
    handle(hold, floor) {
      if (this.steps % 15 === 14 && !hold) this.respace();
      const { n, X, D } = this, h = this.piece, most = 0.85 * h, size = 2 * this.r * this.plump;
      D.fill(0);
      const low = floor || 0;
      for (let i = 0; i < n; i++) { const z = X[3 * i + 2] - low; if (z > 0) D[3 * i + 2] = -Math.min(0.25 * h, z * 0.2); else D[3 * i + 2] = Math.min(-z, 0.5 * h); }
      if (hold) {
        const g = 3 * hold.i, b = 3 * ((hold.i + 1) % n), p = 3 * ((hold.i + n - 1) % n);
        // Already stretched? Then the rope is pulled tight and gives no more.
        const tight = Math.max(Math.hypot(X[b] - X[g], X[b + 1] - X[g + 1], X[b + 2] - X[g + 2]), Math.hypot(X[p] - X[g], X[p + 1] - X[g + 1], X[p + 2] - X[g + 2])) / h;
        const give = Math.max(0, Math.min(1, (1.7 - tight) / 0.5));
        let dx = hold.x - X[g], dy = hold.y - X[g + 1], dz = hold.z - X[g + 2]; const l = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, most / l) * give;
        D[g] = dx * k; D[g + 1] = dy * k; D[g + 2] = dz * k;
        for (const dir of [1, -1]) {
          let q = g;
          for (let m = 1; m < n * 0.75; m++) {
            const c = 3 * ((hold.i + dir * m + n * m) % n);
            const ex = X[c] + D[c] - X[q] - D[q], ey = X[c + 1] + D[c + 1] - X[q + 1] - D[q + 1], ez = X[c + 2] + D[c + 2] - X[q + 2] - D[q + 2], e = Math.hypot(ex, ey, ez) || 1e-9;
            if (e > 1.02 * h) { const w = (e - 1.02 * h) / e; D[c] -= ex * w; D[c + 1] -= ey * w; D[c + 2] -= ez * w; } else if (m > 3) break;
            q = c;
          }
        }
      }
      // Rope is stiff: it will not bend sharply, and pieces keep their length.
      for (let i = 0; i < n; i++) {
        const p = 3 * ((i + n - 1) % n), a = 3 * i, b = 3 * ((i + 1) % n), lx = X[p] + X[b] - 2 * X[a], ly = X[p + 1] + X[b + 1] - 2 * X[a + 1], lz = X[p + 2] + X[b + 2] - 2 * X[a + 2];
        const bend = Math.sqrt(lx * lx + ly * ly + lz * lz) / h, w = 0.02 + 0.3 * Math.max(0, Math.min(1, (bend - 0.4) / 0.4));
        if (hold && hold.i === i) continue;
        D[a] += w * lx; D[a + 1] += w * ly; D[a + 2] += w * lz;
      }
      this.findTouching(size, size + 2 * most);
      for (let q = 0; q < 5; q++) {
        this.evenOut(1, 0.4);
        for (let i = 2; i < 3 * n; i += 3) if (X[i] + D[i] < low) D[i] = Math.max(D[i], Math.min(low - X[i], 0.5 * h));
        this.pushApart(size, 0.6);
      }
      let far = 0;
      for (let i = 0; i < n; i++) { const a = 3 * i, m = Math.hypot(D[a], D[a + 1], D[a + 2]); if (m > 1.6 * most) { const k = 1.6 * most / m; D[a] *= k; D[a + 1] *= k; D[a + 2] *= k; } if (m > far) far = m; }
      const f = this.advance();
      this.energy = Infinity; if (this.V) this.V.fill(0);
      return far * f;
    }

    // Adjust the movement D so that every piece ends up near its proper length.
    evenOut(rounds, soft) {
      const { X, D, n } = this, h = this.piece, k = soft || 0.5;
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
  function lay(pts, X, top, r, keep) {
    const v = Core.visitsOf(pts, X, top), n = pts.length, M = v.s.length;
    if (!M) { if (keep) pts.forEach((p, i) => keep.push(i)); return pts.map((p) => [p[0], p[1], r]); }
    const at = (s) => { const i = Math.floor(s) % n, u = s - Math.floor(s), a = pts[i], b = pts[(i + 1) % n]; return [a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1])]; };
    const out = [];
    const len = [0]; for (let i = 0; i < n; i++) len.push(len[i] + Math.hypot(pts[(i + 1) % n][0] - pts[i][0], pts[(i + 1) % n][1] - pts[i][1]));
    const L = len[n], arc = (s) => len[Math.floor(s) % n] + (s - Math.floor(s)) * (len[Math.floor(s) % n + 1] - len[Math.floor(s) % n]);
    const as = v.s.map(arc);
    // Where crossings crowd together the rope cannot rise and fall so far.
    const room = new Array(X.length).fill(r);
    for (let k = 0; k < M; k++) { const d = (as[(k + 1) % M] - as[k] + L) % L || L; for (const q of [k, (k + 1) % M]) room[v.seq[q]] = Math.min(room[v.seq[q]], 0.45 * d); }
    const zs = v.over.map((o, k) => 2 * r + (o ? 1 : -1) * room[v.seq[k]]);
    const height = (a) => { // smooth between one crossing and the next
      let k = 0; while (k < M && as[k] <= a) k++;
      const j = (k + M - 1) % M; k %= M;
      let span = as[k] - as[j]; if (span <= 0) span += L;
      let u = (a - as[j]); if (u < 0) u += L; u = Math.max(0, Math.min(1, u / span));
      const w = Math.max(0, Math.min(1, (u - 0.18) / 0.64)), e = w * w * (3 - 2 * w), z = zs[j] + (zs[k] - zs[j]) * e;
      // Away from crossings the rope sinks down on to the table.
      const f = Math.max(0, Math.min(1, (Math.min(u, 1 - u) * span / r - 1.5) / 6)), sag = f * f * (3 - 2 * f);
      return z + (Math.min(z, r) - z) * sag;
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
    for (const m of marks) { const p = at(m.s); out.push([p[0], p[1], m.z === undefined ? height(m.a) : m.z]); if (keep) keep.push(m.s); }
    return out;
  }

  /* Change who is on top, crossing by crossing, without moving the rope over the
   * table at all: only heights change. Going from the old heights to the new in
   * one smooth slide, a crossing whose order is the same before and after keeps
   * it all the way; the ones listed in `flip` pass through, which is the cut and
   * splice we were asked for, and nothing else can.
   * Returns {from, to}: two lists of points to slide between. */
  function restack(points, flip, r) {
    const v = Core.readRope(points), top = v.top.map((t, c) => (flip.includes(c) ? 1 - t : t));
    const flat = points.map((p) => [p[0], p[1]]), marks = [], to = lay(flat, v.X, top, r, marks), n = points.length;
    const from = to.map((p, i) => { const s = marks[i], k = Math.floor(s) % n, u = s - Math.floor(s); return [p[0], p[1], points[k][2] + u * (points[(k + 1) % n][2] - points[k][2])]; });
    return { from, to, top, X: v.X };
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
    const stuck = new Set([P[0]]); // the first point stays: the pattern on the rope is measured from it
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

  // Directions spread evenly over half a ball (all we need: from behind is the mirror picture of the same).
  function directions(k) { const out = []; for (let i = 0; i < k; i++) { const z = 1 - (i + 0.5) / k, a = i * 2.399963, r = Math.sqrt(1 - z * z); out.push([r * Math.cos(a), r * Math.sin(a), z]); } return out; }
  // Turn that takes direction d to straight up, as the smallest possible rotation.
  function turnUp(d) {
    const [x, y, z] = d;
    if (z > 0.999999) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
    const k = 1 / (1 + z);
    return [1 - k * x * x, -k * x * y, -x, -k * x * y, 1 - k * y * y, -y, x, y, z];
  }
  const turned = (P, m) => P.map((p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]]);
  /* Look at the rope from `k` sides and find the one from which it crosses
   * itself least (and, among those, from which it is flattest).
   * Can be spread over several calls: pass the last result back in. */
  function bestSide(P, k, upTo, so) {
    const dirs = directions(k), s = so || { i: 0, crossings: Infinity, score: Infinity, dir: [0, 0, 1] };
    let cx = 0, cy = 0, cz = 0; for (const p of P) { cx += p[0]; cy += p[1]; cz += p[2]; } cx /= P.length; cy /= P.length; cz /= P.length;
    for (; s.i < Math.min(k, upTo); s.i++) {
      const d = dirs[s.i], n = Core.crossingsOf(turned(P, turnUp(d))).length;
      let v = 0; for (const p of P) { const t = (p[0] - cx) * d[0] + (p[1] - cy) * d[1] + (p[2] - cz) * d[2]; v += t * t; }
      const score = n * 1000 + Math.sqrt(v / P.length);
      if (score < s.score) { s.score = score; s.crossings = n; s.dir = d; }
    }
    s.done = s.i >= k;
    return s;
  }

  /* Draw a diagram as a smooth closed line with no other crossings. Every
   * crossing, every piece between crossings and every patch of table becomes a
   * coin; coins that belong together touch (Koebe's circle packing). The line
   * then runs from coin to coin.
   * Which patch is left outside is ours to choose: of the few largest, take the one
   * that leaves the smallest coin biggest.
   * Returns {pts, X, top}, ready for `lay`. */
  function drawDiagram(d, perPiece) {
    if (!d.n) return drawRound(d, perPiece, 0);
    const { list } = Core.faces(d), most = Math.max(...list.map((f) => f.length)); let best = null;
    const can = list.map((f, i) => i).filter((i) => list[i].length >= Math.max(3, most - 1)).sort((a, b) => list[b].length - list[a].length || a - b).slice(0, 5);
    for (const outer of can.length ? can : [0]) { const g = drawRound(d, perPiece, outer); if (g.X.length === d.n && (!best || g.fine > best.fine * 1.02)) best = g; }
    return best;
  }
  function drawRound(d, perPiece, outer) { // the same with patch number `outer` left outside
    const n = d.n, V = Core.toVisits(d), { list } = Core.faces(d);
    if (!n) { const pts = []; for (let i = 0; i < 48; i++) pts.push([Math.cos(i * Math.PI / 24), Math.sin(i * Math.PI / 24)]); return { pts, X: [], top: [] }; }
    const SUB = 3; // coins along each piece: enough to keep little loops open
    // names: crossings 0..n-1, pieces, patches
    const id = new Map(), key = (k) => { if (!id.has(k)) id.set(k, id.size); return id.get(k); };
    for (let c = 0; c < n; c++) key('c' + c);
    const along = (e) => { const f = d.adj[e], lo = Math.min(e, f), out = []; for (let i = 0; i < SUB; i++) out.push(key('e' + lo + '.' + (e === lo ? i : SUB - 1 - i))); return out; };
    const rims = list.map((f) => { const r = []; for (const e of f) r.push(e >> 2, ...along(e)); return r; });
    const patch = list.map((f, i) => (i === outer ? -1 : key('f' + i)));
    const N = id.size, tri = [];
    rims.forEach((r, i) => { if (i !== outer) r.forEach((a, k) => tri.push([patch[i], a, r[(k + 1) % r.length]])); });
    const R = new Float64Array(N).fill(1), rim = new Set(rims[outer]), near = Array.from({ length: N }, () => []);
    for (const [a, b, c] of tri) { near[a].push(b, c); near[b].push(c, a); near[c].push(a, b); }
    const corner = (r, p, q) => Math.acos(Math.max(-1, Math.min(1, ((r + p) ** 2 + (r + q) ** 2 - (p + q) ** 2) / (2 * (r + p) * (r + q)))));
    // The rim is asked to be a rounded outline: every rim coin turns by the same amount.
    const turn = 2 * Math.PI / rims[outer].length;
    for (let it = 0; it < 900; it++) {
      let worst = 0;
      for (let v = 0; v < N; v++) {
        let sum = 0; const L = near[v], want = rim.has(v) ? Math.PI - turn : 2 * Math.PI;
        for (let k = 0; k < L.length; k += 2) sum += corner(R[v], R[L[k]], R[L[k + 1]]);
        const m = L.length / 2, b = Math.sin(sum / (2 * m)), t = Math.sin(want / (2 * m)), hat = b / (1 - b) * R[v];
        R[v] = (1 - t) / t * hat;
        worst = Math.max(worst, Math.abs(sum - want));
      }
      if (worst < 1e-5) break;
    }
    const pos = new Array(N), order = [];
    const [a0, b0, c0] = tri[0];
    pos[a0] = [0, 0]; pos[b0] = [R[a0] + R[b0], 0]; order.push(a0, b0);
    const todo = new Set(tri);
    for (let more = true; more && todo.size;) {
      more = false;
      for (const t of todo) for (let k = 0; k < 3; k++) {
        const [a, b, c] = [t[k], t[(k + 1) % 3], t[(k + 2) % 3]];
        if (!pos[a] || !pos[b]) continue;
        if (!pos[c]) { // patches run anticlockwise, so c is on the left of a to b
          const w = Math.atan2(pos[b][1] - pos[a][1], pos[b][0] - pos[a][0]) + corner(R[a], R[b], R[c]), l = R[a] + R[c];
          pos[c] = [pos[a][0] + l * Math.cos(w), pos[a][1] + l * Math.sin(w)];
        }
        todo.delete(t); more = true; break;
      }
    }
    // The line through the coins, rounded off.
    const stops = [];
    for (let k = 0; k < 2 * n; k++) { const e = V.ends[k], out = (e & ~3) | ((e + 2) & 3); stops.push(pos[e >> 2], ...along(out).map((q) => pos[q])); }
    const M = stops.length, m = perPiece || 5, pts = [];
    for (let i = 0; i < M; i++) {
      const [p, q, r, s] = [stops[(i + M - 1) % M], stops[i], stops[(i + 1) % M], stops[(i + 2) % M]];
      for (let j = 0; j < m; j++) { const t = (j + 0.37) / m, t2 = t * t, t3 = t2 * t; pts.push([0, 1].map((x) => 0.5 * (2 * q[x] + (r[x] - p[x]) * t + (2 * p[x] - 5 * q[x] + 4 * r[x] - s[x]) * t2 + (3 * q[x] - p[x] - 3 * r[x] + s[x]) * t3))); }
    }
    const X = Core.crossingsOf(pts), top = X.map((x) => { // which crossing is this, and who is on top there?
      const k = Math.round((x.i + x.u) / (m * (SUB + 1))) % (2 * n); return V.over[k];
    });
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return { pts, X, top, fine: Math.min(...R) / Math.max(x1 - x0, y1 - y0) };
  }

  /* Loosening from start to finish, one small step per tick:
   *   shake   the rope floats and pushes itself open in space, until from some
   *           side it shows no more than `target` crossings
   *   turn    it is turned so that this side faces up
   *   settle  it lies down flat
   *   done    or 'stuck' when shaking alone does not get there */
  class Loosener {
    constructor(rope, target, opts) {
      const o = Object.assign({ patience: 700, settle: 240, first: 60 }, opts || {});
      this.rope = rope; this.target = target; this.o = o;
      this.phase = 'shake'; this.t = 0; this.ticks = 0; this.search = null; this.best = null; this.tries = 0;
    }
    tick() {
      const rope = this.rope;
      this.ticks++; this.t++;
      if (this.phase === 'shake') {
        rope.loosen();
        if (this.t % 20 === 0) { this.gain = this.was ? 1 - rope.bare / this.was : 1; this.was = rope.bare; }
        const restful = this.target === 0 ? rope.bare < 0.6 : this.t >= this.o.first && Math.abs(this.gain) < 0.02;
        if (restful || this.t >= this.o.patience || this.search) {
          if (!this.search) this.search = { P: rope.points(), s: null };
          const s = this.search.s = bestSide(this.search.P, 96, (this.search.s ? this.search.s.i : 0) + 16, this.search.s);
          if (s.done || (this.target === 0 && s.crossings === 0)) {
            this.search = null;
            if (!this.best || s.crossings < this.best.crossings) this.best = s;
            if (s.crossings <= this.target) this.startTurn(s);
            else if (this.t > this.o.patience) this.phase = 'stuck';
          }
        }
      } else if (this.phase === 'turn') {
        const T = 34, f = (x) => x * x * (3 - 2 * x), d = f(this.t / T) - f((this.t - 1) / T), w = this.axis, k = this.angle * d;
        rope.rotate(w, k);
        if (this.t >= T) { this.phase = 'settle'; this.t = 0; this.ceiling = rope.height(); }
      } else if (this.phase === 'settle') {
        const m = rope.loosen(this.ceiling);
        this.ceiling = Math.max(4.3 * rope.r, this.ceiling * 0.95);
        rope.plump = 1;
        this.calm = (this.calm || 0) * 0.9 + m * 0.1;
        if (this.t >= 24 && this.t % 24 === 0) {
          const n = rope.diagram().n;
          this.now = n;
          if (n > this.target && this.t > 120 && this.tries < 3) { this.tries++; this.phase = 'shake'; this.t = 0; this.o.patience = 400; }
        }
        if (this.t >= this.o.settle && (this.calm < 0.02 || this.t > this.o.settle * 2)) { this.phase = rope.diagram().n <= this.target ? 'done' : 'stuck'; }
      }
      return this.phase;
    }
    startTurn(s) {
      const [x, y, z] = s.dir, l = Math.hypot(x, y);
      this.axis = l > 1e-9 ? [y / l, -x / l, 0] : [1, 0, 0]; this.angle = Math.atan2(l, z);
      this.phase = 'turn'; this.t = 0; this.side = s;
    }
  }

  /* Smoothing a rope where it lies, for one that is already as simple as it will
   * get: it loosens under a board, and we keep the last shape that showed no more
   * than `target` crossings. tick() says whether there is more to do. */
  class Smoother {
    constructor(rope, target, most) { this.rope = rope; this.target = target; this.left = most || 240; this.ceiling = rope.height(); this.good = rope.points(); }
    tick() {
      const rope = this.rope; this.left--;
      rope.loosen(this.ceiling, 0.4); this.ceiling = Math.max(4.3 * rope.r, this.ceiling * 0.97);
      if (rope.diagram().n <= this.target) this.good = rope.points(); else this.left = 0; // stop before a new crossing: going back later would show as a jump
      if (this.left > 0) return true;
      rope.set(this.good); return false;
    }
  }

  /* From a flat closed line with its crossings to a rope lying on the table.
   * `read` is {pts, X}; `top[c]` says whether the first pass is on top at c. */
  function ropeFrom(read, top) {
    let L = 0; read.pts.forEach((p, i) => { const q = read.pts[(i + 1) % read.pts.length]; L += Math.hypot(p[0] - q[0], p[1] - q[1]); });
    const flat = read.pts.map((p) => [p[0] * LENGTH / L, p[1] * LENGTH / L]), n = read.X.length, X = Core.crossingsOf(flat), r = radiusFor(n);
    if (X.length !== n) throw new Error('crossings changed');
    const laid = lay(flat, X, top, r * 0.8), before = Core.canonical(Core.fromVisits(Core.readRope(laid)));
    for (const more of [1, 1.4, 2]) { // more points if the first try would have altered the picture
      const P = refit(laid, Math.round(pointsFor(n) * more));
      if (more === 2 || n > 24 || Core.canonical(Core.fromVisits(Core.readRope(P))) === before) return new Rope(P, r);
    }
  }

  const api = { ropeFrom, restack, Loosener, Smoother, directions, turnUp, turned, bestSide, drawDiagram, drawRound, refit, LENGTH, Rope, lay, gap2, near: st, radiusFor, pointsFor };
  if (typeof window !== 'undefined') window.KnotRope = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
