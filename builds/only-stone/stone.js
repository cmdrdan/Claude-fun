// Only stone: what holds and what falls.
// A bridge of loose stones holds if, and only if, some path of push runs from bank to bank without
// ever leaving the stone. Stone can be pushed but not pulled, and a hard push needs a wide path,
// or the stone under it is crushed: the path is a band, one square metre for every sixty tonnes.
// Lengths are metres, x to the right, y up. Weights are tonnes.
(function (root) {
  'use strict';
  const STONE = 2.4, RUBBLE = 1.7, WIDE = 2.4, GRIP = 0.7;       // tonnes per cubic metre, bridge width, friction of stone on stone
  const BEAR = 60, MEADOW = 18;                                   // tonnes that a square metre of stone, or of soft ground, may carry
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;

  // --- the shape of an arch ----------------------------------------------------
  // l, r: the inner corners of the feet. top: height of the underside in the middle. at: where the middle is.
  // fl, fr: how full each shoulder is (0 a parabola, 1 a quarter circle or ellipse, -1 straight as a roof).
  // tc, tf: how thick the arch is at the top and at the feet.
  function half(foot, top, f) {                                  // four points of a curve from foot to top
    const w = foot[0] - top[0], q = f <= 0 ? 0.5 : 0.5 + 0.5 * Math.min(f, 1), k = f < 0 ? 0.6667 * (1 + f) : f <= 1 ? 0.6667 - 0.1144 * f : 0.5523 + (f - 1) * 0.8;
    const Q = [top[0] + w * q * 1, top[1]];
    if (f <= 0) { Q[0] = top[0] + w * 0.5; } else Q[0] = top[0] + w * q;
    return [foot, [foot[0] + k * (Q[0] - foot[0]), foot[1] + k * (Q[1] - foot[1])], [top[0] + k * (Q[0] - top[0]), top[1]], top];
  }
  const bez = (p, t) => { const s = 1 - t, a = s * s * s, b = 3 * s * s * t, c = 3 * s * t * t, d = t * t * t; return [a * p[0][0] + b * p[1][0] + c * p[2][0] + d * p[3][0], a * p[0][1] + b * p[1][1] + c * p[2][1] + d * p[3][1]]; };
  function under(a, n) {                                         // the underside as many short steps, left to right
    const L = half(a.l, [a.at, a.top], a.fl), R = half(a.r, [a.at, a.top], a.fr), out = []; n = n || 120;
    for (let i = 0; i <= n; i++) out.push(bez(L, i / n)); for (let i = n - 1; i >= 0; i--) out.push(bez(R, i / n));
    return out;
  }

  // Cut the arch into an odd number of wedges, so that there is always one in the middle: the keystone.
  function cut(a, size) {
    const P = under(a), D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const long = D[D.length - 1]; let n = Math.max(3, Math.round(long / (size || 0.55))); if (n % 2 === 0) n++;
    if (a.n) n = a.n;
    const J = []; let k = 0;
    for (let j = 0; j <= n; j++) {
      const s = long * j / n; while (k < D.length - 2 && D[k + 1] < s) k++;
      const u = (s - D[k]) / (D[k + 1] - D[k] || 1), p = [mix(P[k][0], P[k + 1][0], u), mix(P[k][1], P[k + 1][1], u)];
      // The direction of the curve, taken over a short stretch so that small corners do not matter.
      const i0 = Math.max(0, k - 1), i1 = Math.min(P.length - 1, k + 2), dx = P[i1][0] - P[i0][0], dy = P[i1][1] - P[i0][1], d = Math.hypot(dx, dy) || 1, t = [dx / d, dy / d], m = [-t[1], t[0]];
      const h = thick(a, j / n);
      J.push({ a: p, b: [p[0] + m[0] * h, p[1] + m[1] * h], t, m, h, mid: [p[0] + m[0] * h / 2, p[1] + m[1] * h / 2] });
    }
    return { joints: J, long, n };
  }
  const thick = (a, u) => mix(a.tc, a.tf, Math.pow(Math.abs(2 * u - 1), 1.6));

  function area(poly) {                                          // area and centre of a polygon
    let A = 0, x = 0, y = 0; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], c = p[0] * q[1] - q[0] * p[1]; A += c; x += (p[0] + q[0]) * c; y += (p[1] + q[1]) * c; }
    A /= 2; return Math.abs(A) < 1e-9 ? { A: 0, x: poly[0][0], y: poly[0][1] } : { A: Math.abs(A), x: x / (6 * A), y: y / (6 * A) };
  }
  const along = (line, x) => { if (x <= line[0][0]) return line[0][1]; for (let i = 1; i < line.length; i++) if (x <= line[i][0]) return mix(line[i - 1][1], line[i][1], (x - line[i - 1][0]) / (line[i][0] - line[i - 1][0] || 1)); return line[line.length - 1][1]; };

  // --- a whole bridge -----------------------------------------------------------
  // b: { arches: [...], road: [[x, y], ...], piers: [{ x, w, foot, top }], ends: [{ soft, w, foot } or null, ...], holes: [...] }
  // Gives every stone its weight and the weight of the rubble it carries.
  function lay(b) {
    const out = { arches: [], piers: [], stone: 0, rubble: 0 };
    for (const a of b.arches) {
      const c = cut(a, b.size), J = c.joints, S = [];
      for (let k = 0; k < c.n; k++) {
        const p = J[k], q = J[k + 1], poly = [p.a, q.a, q.b, p.b], g = area(poly), w = g.A * STONE * WIDE;
        const x0 = Math.min(p.b[0], q.b[0]), x1 = Math.max(p.b[0], q.b[0]), parts = [];
        let fill = 0, fx = 0; const m = b.holes && b.holes.length ? 8 : 4;                         // the rubble standing on this stone
        for (let i = 0; i < m; i++) { const u = (i + 0.5) / m, x = mix(p.b[0], q.b[0], u), y = mix(p.b[1], q.b[1], u), h = Math.max(0, along(b.road, x) - y) - hollow(b, x, y, along(b.road, x)); const v = Math.max(0, h) * (x1 - x0) / m * RUBBLE * WIDE; fill += v; fx += v * x; }
        S.push({ poly, w, x: g.x, y: g.y, fill, fx: fill ? fx / fill : g.x, x0, x1, top: (p.b[1] + q.b[1]) / 2 });
        out.stone += w; out.rubble += fill;
      }
      out.arches.push({ joints: J, stones: S, n: c.n, long: c.long });
    }
    for (const p of b.piers || []) { const g = p.w * (p.top - p.foot) * STONE * WIDE; let f = 0, fx = 0; const m = 12; for (let i = 0; i < m; i++) { const x = p.x + p.w * ((i + 0.5) / m - 0.5), y = Math.max(p.top, 0), v = Math.max(0, along(b.road, x) - y) * p.w / m * RUBBLE * WIDE; f += v; fx += v * x; } out.piers.push({ w: g, x: p.x, y: (p.top + p.foot) / 2, fill: f, fx: f ? fx / f : p.x }); out.stone += g; out.rubble += f; }
    for (const o of b.holes || []) out.stone += Math.PI * ((o.r + RING) ** 2 - o.r * o.r) * STONE * WIDE;
    out.ends = (b.ends || []).map((e, i) => { if (!e) return null; const s = i ? 1 : -1, x = e.x + s * e.w / 2, g = e.w * (e.top - e.foot) * STONE * WIDE, f = Math.max(0, along(b.road, x) - e.top) * e.w * RUBBLE * WIDE; out.stone += g; out.rubble += f; return { w: g, x, y: (e.top + e.foot) / 2, fill: f, fx: x }; });
    return out;
  }
  // How much lighter the rubble between y and the road is at x, told in metres of rubble: round holes, each lined with a ring of cut stone.
  const RING = 0.15;
  function hollow(b, x, y, up) {
    let h = 0; const slice = (o, r) => { const d = Math.abs(x - o.x); if (d >= r) return 0; const v = Math.sqrt(r * r - d * d); return Math.max(0, Math.min(up, o.y + v) - Math.max(y, o.y - v)); };
    for (const o of b.holes || []) { const inner = slice(o, o.r), ring = slice(o, o.r + RING) - inner; h += inner - ring * (STONE / RUBBLE - 1); } return h;
  }

  // Weight on the road reaches the stones through the rubble, which spreads it: half a metre to each side for every metre down.
  function carry(b, laid, loads) {
    const extra = laid.arches.map(a => new Float64Array(a.stones.length)), at = laid.arches.map(a => new Float64Array(a.stones.length)), piers = (b.piers || []).map(() => [0, 0]);
    for (const q of loads || []) {
      const up = along(b.road, q.x), share = []; let sum = 0;
      laid.arches.forEach((a, i) => a.stones.forEach((s, k) => { const d = Math.max(0.1, up - s.top), r = (q.long || 0.3) / 2 + d * 0.5, lo = Math.max(s.x0, q.x - r), hi = Math.min(s.x1, q.x + r); if (hi > lo) { const v = (hi - lo) / (2 * r); share.push([i, k, v, (lo + hi) / 2]); sum += v; } }));
      (b.piers || []).forEach((p, i) => { const d = Math.max(0.1, up - p.top), r = (q.long || 0.3) / 2 + d * 0.5, lo = Math.max(p.x - p.w / 2, q.x - r), hi = Math.min(p.x + p.w / 2, q.x + r); if (hi > lo) { const v = (hi - lo) / (2 * r); share.push([-1, i, v, (lo + hi) / 2]); sum += v; } });
      const k = sum > 1 ? 1 / sum : 1;                              // what is left over stands on the bank
      for (const [i, n, v, x] of share) { if (i < 0) { piers[n][0] += v * k * q.w; piers[n][1] += v * k * q.w * x; } else { extra[i][n] += v * k * q.w; at[i][n] += v * k * q.w * x; } }
    }
    return { extra, at, piers };
  }

  // --- the push ------------------------------------------------------------------
  // For every arch three numbers are free: the sideways push, the upward push at the left foot, and where it starts.
  // Everything else follows from the weights. So each joint gives a few straight rules about those numbers.
  function rules(b, laid, loads) {
    const K = laid.arches.length, d = 3 * K, L = carry(b, laid, loads), R = [], ends = []; let total = 1e-6;
    // A joint: N (squeeze), T (slide) and M (turn) as [three factors for the arch's own numbers..., a constant]
    laid.arches.forEach((a, i) => {
      const J = a.joints, o = J[0].mid, W = a.stones.map((s, k) => s.w + s.fill + L.extra[i][k]), X = a.stones.map((s, k) => (s.w * s.x + s.fill * s.fx + L.at[i][k]) / W[k]); let w = 0, wx = 0;
      a.W = W;
      for (let j = 0; j <= a.n; j++) {
        if (j) { w += W[j - 1]; wx += W[j - 1] * X[j - 1]; }
        const q = J[j], row = (cH, cV, cM, c) => { const v = new Float64Array(d + 1); v[3 * i] = cH; v[3 * i + 1] = cV; v[3 * i + 2] = cM; v[d] = c; return v; };
        const N = row(q.t[0], q.t[1], 0, -w * q.t[1]), T = row(q.m[0], q.m[1], 0, -w * q.m[1]);
        // turn about the middle of the joint: M0 + (o - mid) x S0 - sum of W (x - mid.x)
        const rx = o[0] - q.mid[0], ry = o[1] - q.mid[1], M = row(-ry, rx, 1, -(wx - w * q.mid[0]));
        R.push({ N, T, M, h: q.h, arch: i, j, bear: b.bear });
        if (j === a.n) ends.push({ w, wx, o });
      }
      total += w;
    });
    // Piers and loose ends: the pushes of both sides and the own weight must land inside the foot.
    const foot = (x, y, wide, W, X, left, right, name) => {
      const N = new Float64Array(d + 1), H = new Float64Array(d + 1), M = new Float64Array(d + 1); N[d] = W; M[d] = -W * (X - x);
      if (left >= 0) { const e = ends[left], k = 3 * left; H[k] += 1; N[k + 1] -= 1; N[d] += e.w;           // the arch on the left leans on it: S = (H, V - w)
        M[k + 2] += 1; M[k] += -(e.o[1] - y); M[k + 1] += e.o[0] - x; M[d] += -(e.wx - e.w * x); }
      if (right >= 0) { const o = laid.arches[right].joints[0].mid, k = 3 * right; H[k] -= 1; N[k + 1] += 1; M[k + 2] -= 1; M[k] -= -(o[1] - y); M[k + 1] -= o[0] - x; }
      total += W; R.push(Object.assign({ N, T: H, M, h: wide, foot: true, x, y }, name));
    };
    (b.piers || []).forEach((p, i) => { const q = laid.piers[i], W = q.w + q.fill + L.piers[i][0]; foot(p.x, p.foot, p.w, W, (q.w * q.x + q.fill * q.fx + L.piers[i][1]) / W, i, i + 1, { pier: i }); });
    (b.ends || []).forEach((e, i) => { if (!e) return; const q = laid.ends[i], W = q.w + q.fill; foot(e.x + (i ? 1 : -1) * e.w / 2, e.foot, e.w, W, q.x, i ? K - 1 : -1, i ? -1 : 0, { end: i, bear: e.soft ? MEADOW : BEAR }); });
    return { R, d, total };
  }

  // The best path for a given share s of the thickness: is there one that uses no more than that?
  // near: the squeeze expected at each joint. The band a push N needs is N / (bear * WIDE) wide, and a turn M moves its middle
  // by M / N, so |M| + N * N / (2 * bear * WIDE) <= s * N * h / 2. N * N is replaced by its tangent at the expected N.
  function fits(sys, s, near) {
    const { R, d, total } = sys, A = [], B = [], u = 1 / total;
    for (let n = 0; n < R.length; n++) {
      const r = R[n], v = near ? near[n] / ((r.bear || BEAR) * WIDE) : 0, k = s * r.h / 2 - v, v0 = near ? v * near[n] / 2 : 0, g = r.grip || GRIP, a1 = new Float64Array(d + 1), a2 = new Float64Array(d + 1), a3 = new Float64Array(d + 1), a4 = new Float64Array(d + 1), q = 1 / Math.max(0.3, r.h);
      for (let i = 0; i <= d; i++) { a1[i] = (r.M[i] - k * r.N[i]) * q; a2[i] = (-r.M[i] - k * r.N[i]) * q; a3[i] = (r.T[i] - g * r.N[i]) * 0.5; a4[i] = (-r.T[i] - g * r.N[i]) * 0.5; }
      a1[d] -= v0 * q; a2[d] -= v0 * q;
      for (const a of [a1, a2, a3, a4]) { A.push(a); B.push(-a[d] * u); }     // the free numbers are counted in shares of the total weight
    }
    return best(A, B, d);
  }
  // Largest z with A x + z <= B (and z <= 1): the small linear problem behind it all, solved on its mirror image with few rows.
  function best(A, B, d) {
    const m = A.length, rows = d + 1, cols = m + 1 + d, W = cols + 1, T = new Float64Array((rows + 1) * W), base = new Int32Array(rows), BIG = 1e4;
    for (let i = 0; i < d; i++) { for (let c = 0; c < m; c++) T[i * W + c] = A[c][i]; T[i * W + m + 1 + i] = 1; base[i] = m + 1 + i; }
    for (let c = 0; c <= m; c++) T[d * W + c] = 1; T[d * W + cols] = 1; base[d] = m;
    const z = rows * W; for (let c = 0; c < m; c++) T[z + c] = B[c]; T[z + m] = 1; for (let i = 0; i < d; i++) T[z + m + 1 + i] = BIG;
    for (let i = 0; i < rows; i++) { const f = T[z + base[i]]; if (f) for (let c = 0; c < W; c++) T[z + c] -= f * T[i * W + c]; }
    for (let turn = 0; turn < 400; turn++) {
      let e = -1, low = -1e-9; if (turn < 120) { for (let c = 0; c < cols; c++) if (T[z + c] < low) { low = T[z + c]; e = c; } } else for (let c = 0; c < cols; c++) if (T[z + c] < -1e-9) { e = c; break; }
      if (e < 0) break;
      let r = -1, q = Infinity; for (let i = 0; i < rows; i++) { const v = T[i * W + e]; if (v > 1e-10) { const x = T[i * W + cols] / v; if (x < q - 1e-13 || (x < q + 1e-13 && base[i] < base[r])) { q = x; r = i; } } }
      if (r < 0) return { z: -Infinity, x: null };
      const p = 1 / T[r * W + e]; for (let c = 0; c < W; c++) T[r * W + c] *= p;
      for (let i = 0; i <= rows; i++) if (i !== r) { const f = T[i * W + e]; if (f) for (let c = 0; c < W; c++) T[i * W + c] -= f * T[r * W + c]; }
      base[r] = e;
    }
    const x = new Float64Array(d); for (let i = 0; i < d; i++) x[i] = BIG - T[z + m + 1 + i];
    return { z: -T[z + cols], x };
  }

  // The most central path of push. use: the share of the thickness it needs (1 = it touches the edge, more = it leaves the stone).
  function push(b, laid, loads, before) {
    const sys = rules(b, laid, loads), d = sys.d, val = (v, x) => { let q = v[d]; for (let i = 0; i < d; i++) q += v[i] * x[i]; return q; };
    let near = before && before.near && before.near.length === sys.R.length ? before.near : null, guess = near ? before.use : 0, hi = 0, got = null, x = null;
    for (let turn = 0; turn < 5; turn++) {
      let lo = 0; hi = guess ? guess * 1.02 : 1; let g = fits(sys, hi, near);
      if (guess && g.z >= -1e-7) { const l = fits(sys, guess * 0.98, near); if (l.z < -1e-7) lo = guess * 0.98; else { hi = guess * 0.98; g = l; } }
      if (g.z < -1e-7) { while (hi < 80) { lo = hi; hi *= guess ? 1.1 : 1.6; g = fits(sys, hi, near); if (g.z >= -1e-7) break; } if (g.z < -1e-7) return { holds: false, use: Infinity, paths: [], feet: [], slips: true }; }
      const end = near ? 0.0008 : 0.02; got = g;
      while (hi - lo > end * Math.max(1, hi)) { const m = (lo + hi) / 2; g = fits(sys, m, near); if (g.z >= -1e-7) { hi = m; got = g; } else lo = m; }
      x = Array.from(got.x, v => v * sys.total); const now = sys.R.map(r => Math.max(0, val(r.N, x))); let off = 0; if (near) now.forEach((v, i) => { off = Math.max(off, Math.abs(v - near[i])); }); const was = near; near = now; guess = hi;
      if (was && off < 0.004 * sys.total) break;
    }
    const paths = laid.arches.map(() => []), feet = []; let side = 0, most = 0;
    for (const r of sys.R) {
      const N = val(r.N, x), M = val(r.M, x), T = val(r.T, x), e = N > 1e-9 ? -M / N : 0, wide = Math.max(0, N) / ((r.bear || BEAR) * WIDE), use = (2 * Math.abs(e) + wide) / r.h; most = Math.max(most, use);
      if (r.foot) { feet.push({ N, H: T, e: -e, wide, use, x: r.x - e, y: r.y, pier: r.pier, end: r.end }); continue; }
      const q = laid.arches[r.arch].joints[r.j]; paths[r.arch].push({ p: [q.mid[0] + q.m[0] * e, q.mid[1] + q.m[1] * e], m: q.m, wide, e, N, T, use, j: r.j });
    }
    laid.arches.forEach((a, i) => { side = Math.max(side, x[3 * i]); });
    return { holds: most <= 1.004, use: most, paths, feet, side, total: sys.total, x, near };
  }

  // The shape of a chain hung with these weights, turned upside down: through the middle of both feet and of the keystone.
  function chains(b, laid) {
    return laid.arches.map((a, i) => { const J = a.joints, n = a.n, c = (n - 1) / 2, W = a.stones.map(s => s.w + s.fill), o = J[0].mid, e = J[n].mid, X = a.stones.map(s => clamp((s.w * s.x + s.fill * s.fx) / (s.w + s.fill), o[0], e[0])), k = [(J[c].mid[0] + J[c + 1].mid[0]) / 2, (J[c].mid[1] + J[c + 1].mid[1]) / 2];
      const turn = x => { let m = 0; for (let j = 0; j < n; j++) if (X[j] < x) m += W[j] * (x - X[j]); return m; };   // V (x - ox) - H (y - oy) = turn of the weights on the left
      const a1 = e[0] - o[0], b1 = -(e[1] - o[1]), c1 = turn(e[0]), a2 = k[0] - o[0], b2 = -(k[1] - o[1]), c2 = turn(k[0]), D = a1 * b2 - a2 * b1, V = (c1 * b2 - c2 * b1) / D, H = (a1 * c2 - a2 * c1) / D, P = []; void i;
      const m = 44; for (let j = 0; j <= m; j++) { const x = mix(o[0], e[0], j / m); P.push([x, o[1] + (V * (x - o[0]) - turn(x)) / H]); } return P; });
  }

  // The worst moment while something crosses from left to right. team: [{ dx, w, long }]
  function crossing(b, laid, team, steps) {
    const x0 = b.road[0][0], x1 = b.road[b.road.length - 1][0], long = Math.max(0, ...team.map(q => -q.dx)); let worst = { use: 0, x: x0 }, last = null; steps = steps || 48;
    const lo = laid.arches[0].joints[0].b[0] - 1, la = laid.arches[laid.arches.length - 1], hi = la.joints[la.n].b[0] + 1 + long;
    for (let i = 0; i <= steps; i++) { const x = mix(lo, hi, i / steps), p = push(b, laid, at(team, x, x0, x1), last); last = p.near ? p : null; if (p.use > worst.use) worst = { use: p.use, x, holds: p.holds }; if (!p.holds) return Object.assign(worst, { holds: false }); }
    worst.holds = worst.use <= 1.004; return worst;
  }
  const at = (team, x) => team.map(q => ({ x: x + q.dx, w: q.w, long: q.long }));

  const Stone = { STONE, RUBBLE, WIDE, GRIP, RING, BEAR, MEADOW, under, cut, lay, push, chains, crossing, at, along, area, best, thick, clamp, mix, half, bez };
  root.Stone = Stone; if (typeof module !== 'undefined') module.exports = Stone;
})(typeof globalThis !== 'undefined' ? globalThis : this);
