/* Atlas of nowhere: the land.
   Plates push up ranges, rain falls on them from a prevailing wind, rivers cut
   them down, the sea rises a little and drowns the lowest valleys into bays. */
(function (root) {
  const factory = function land(A) {
    'use strict';
    const { TAU, sin, cos, exp, clamp, lerp, smooth, dist, rng, noise2, Heap, mesh, groups } = A.core;

    const BIOME = { SEA: 0, LAKE: 1, SNOW: 2, TUNDRA: 3, TAIGA: 4, WOOD: 5, MEADOW: 6, HEATH: 7, MARSH: 8, STEPPE: 9, DESERT: 10, SCRUB: 11, SAVANNA: 12, JUNGLE: 13 };
    const BIOME_NAME = ['sea', 'lake', 'snow', 'bare upland', 'pinewood', 'woodland', 'meadow', 'heath', 'marsh', 'steppe', 'desert', 'dry scrub', 'savanna', 'jungle'];

    const SHAPES = ['one', 'one', 'one', 'long', 'long', 'twins', 'horseshoe', 'scatter', 'scatter'];

    function blobs(kind, r, W, H) {
      const cx = W / 2 + r.range(-40, 40), cy = H / 2 + r.range(-25, 25), out = [];
      const add = (x, y, a, b, t, k) => out.push({ x, y, a, b, c: cos(t), s: sin(t), k: k || 1 });
      if (kind === 'one') { add(cx, cy, r.range(330, 430), r.range(250, 330), r.range(-0.5, 0.5)); add(cx + r.range(-260, 260), cy + r.range(-200, 200), 190, 150, r.range(0, 3)); }
      if (kind === 'long') { const t = r.chance(0.5) ? 0.55 : -0.55; add(cx, cy, 520, 190, t); add(cx + r.range(-120, 120), cy + r.range(-90, 90), 230, 190, r.range(0, 3)); }
      if (kind === 'twins') { const s = r.chance(0.5) ? 1 : -1; add(cx - 270, cy - 90 * s, 270, 250, r.range(-0.6, 0.6)); add(cx + 285, cy + 110 * s, 240, 230, r.range(-0.6, 0.6)); }
      if (kind === 'horseshoe') {
        const a0 = r.range(0, TAU);
        for (let i = 0; i < 7; i++) { const a = a0 + (i / 6) * 4.4; add(cx + cos(a) * 330, cy + sin(a) * 235, 185, 160, r.range(0, 3)); }
      }
      if (kind === 'scatter') { for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + r.range(-0.3, 0.3), q = r.range(0.45, 0.95); add(cx + cos(a) * 420 * q, cy + sin(a) * 300 * q, r.range(110, 210), r.range(100, 170), r.range(0, 3)); } add(cx, cy, 200, 170, 0); }
      // a few outliers, so there is always something offshore to sail to
      const extra = kind === 'scatter' ? 2 : r.irange(2, 5);
      for (let i = 0; i < extra; i++) { const a = r.range(0, TAU), q = r.range(0.86, 1.05); add(W / 2 + cos(a) * 500 * q, H / 2 + sin(a) * 375 * q, r.range(38, 78), r.range(30, 60), r.range(0, 3)); }
      return out;
    }

    function flooder(m) {
      const heap = new Heap(m.n), filled = new Float64Array(m.n), order = new Int32Array(m.n), recv = new Int32Array(m.n), done = new Uint8Array(m.n);
      const EPS = 1e-4;
      // Fill every hollow to its lip, then send each cell to its steepest lower neighbour.
      return function flood(z, isSea) {
        heap.n = 0; done.fill(0); recv.fill(-1);
        let c = 0;
        for (let i = 0; i < m.n; i++) if (isSea[i]) {
          done[i] = 1; filled[i] = z[i] < 0 ? z[i] : 0;
          for (let e = m.off[i]; e < m.off[i + 1]; e++) if (!isSea[m.nbr[e]]) { heap.push(-1e6, i); break; }
        }
        while (heap.n) {
          const i = heap.pop(), h = isSea[i] ? 0 : filled[i];
          if (!isSea[i]) order[c++] = i;
          for (let e = m.off[i]; e < m.off[i + 1]; e++) {
            const j = m.nbr[e]; if (done[j]) continue; done[j] = 1;
            const f = z[j] > h + EPS ? z[j] : h + EPS; filled[j] = f; heap.push(f, j);
          }
        }
        for (let q = 0; q < c; q++) {
          const i = order[q]; let best = -1, bs = 0;
          for (let e = m.off[i]; e < m.off[i + 1]; e++) {
            const j = m.nbr[e], fj = isSea[j] ? 0 : filled[j], s = (filled[i] - fj) / m.len[e];
            if (s > bs) { bs = s; best = j; }
          }
          recv[i] = best;
        }
        return { filled, order, recv, count: c };
      };
    }

    function windOrder(m, wx, wy) {
      const p = new Float64Array(m.n), o = new Array(m.n);
      for (let i = 0; i < m.n; i++) { p[i] = m.x[i] * wx + m.y[i] * wy; o[i] = i; }
      o.sort((a, b) => p[a] - p[b] || a - b);
      return { p, o: Int32Array.from(o) };
    }

    // moist air crosses the map with the wind and drops its rain where the land lifts it
    function rainfall(m, z, isSea, wo, scale, wet, out) {
      const air = rainfall.air && rainfall.air.length === m.n ? rainfall.air : (rainfall.air = new Float64Array(m.n));
      const { p, o } = wo;
      for (let q = 0; q < m.n; q++) {
        const i = o[q]; let sw = 0, sm = 0, sz = 0;
        for (let e = m.off[i]; e < m.off[i + 1]; e++) {
          const j = m.nbr[e], d = p[i] - p[j]; if (d <= 0) continue;
          const w = d * d / m.len[e]; sw += w; sm += w * air[j]; sz += w * (z[j] > 0 && !isSea[j] ? z[j] : 0);
        }
        let a = sw ? sm / sw : 1;
        if (isSea[i]) { a += (1 - a) * 0.075; out[i] = 0.018 * a; } else {
          const rise = sw ? Math.max(0, z[i] - sz / sw) * scale : 0;
          const fall = a * Math.min(0.6, 0.0125 + rise * 0.0011); a -= fall * 0.93; out[i] = fall;
        }
        air[i] = a;
      }
      for (let k = 0; k < 5; k++) blur(m, out);
      let s = 0, c = 0; for (let i = 0; i < m.n; i++) if (!isSea[i]) { s += out[i]; c++; }
      const f = wet / (s / Math.max(1, c));
      for (let i = 0; i < m.n; i++) out[i] = clamp(out[i] * f, 90, 3400);
      return out;
    }
    let tmp = null;
    function blur(m, a, keep) {
      if (!tmp || tmp.length !== m.n) tmp = new Float64Array(m.n);
      for (let i = 0; i < m.n; i++) { let s = a[i], c = 1; for (let e = m.off[i]; e < m.off[i + 1]; e++) { s += a[m.nbr[e]]; c++; } tmp[i] = s / c; }
      for (let i = 0; i < m.n; i++) if (!keep || !keep[i]) a[i] = tmp[i];
    }

    function* build(seed, opt) {
      opt = opt || {};
      const r = rng(seed + '/land'), W = 1300, H = 1000;
      const m = mesh(W, H, 5.6, r), n = m.n, area = m.step * m.rowH;
      const nA = noise2(seed + '/a'), nB = noise2(seed + '/b'), nC = noise2(seed + '/c');
      const kind = r.pick(SHAPES), bl = blobs(kind, r, W, H);
      const windA = r.range(0, TAU), wx = cos(windA), wy = sin(windA);
      const midT = r.range(7, 17), spanT = r.range(9, 15), wet = r.range(620, 1250);
      const peak = r.range(1500, 3300), landShare = r.range(0.29, 0.37);
      const tN = midT - spanT / 2, tS = midT + spanT / 2;

      /* plates */
      const np = r.irange(5, 8), plates = [];
      for (let i = 0; i < np; i++) {
        let bx = 0, by = 0, bd = -1;
        for (let k = 0; k < 8; k++) { // spread them out
          const x = r.range(80, W - 80), y = r.range(60, H - 60); let d = 1e9;
          for (const q of plates) d = Math.min(d, dist(x, y, q.x, q.y));
          if (d > bd) { bd = d; bx = x; by = y; }
        }
        const a = r.range(0, TAU), v = r.range(0.5, 1); plates.push({ x: bx, y: by, vx: cos(a) * v, vy: sin(a) * v });
      }
      const ridge = new Float32Array(n), rift = new Float32Array(n), fault = new Float32Array(n), raw = new Float32Array(n);
      const wide = r.range(34, 52);
      for (let i = 0; i < n; i++) {
        const X = m.x[i], Y = m.y[i];
        const px = X + 95 * nA.fbm(X / 260, Y / 260, 3), py = Y + 95 * nA.fbm(X / 260 + 40, Y / 260 - 30, 3);
        let a = -1, b = -1, da = 1e9, db = 1e9;
        for (let k = 0; k < np; k++) { const d = dist(px, py, plates[k].x, plates[k].y); if (d < da) { db = da; b = a; da = d; a = k; } else if (d < db) { db = d; b = k; } }
        const P = plates[a], Q = plates[b], L = dist(P.x, P.y, Q.x, Q.y), nx = (Q.x - P.x) / L, ny = (Q.y - P.y) / L;
        const gap = (db * db - da * da) / (2 * L);
        const close = (P.vx - Q.vx) * nx + (P.vy - Q.vy) * ny;
        const w = wide * (close > 0 ? 1 : 0.7), g = exp(-(gap * gap) / (w * w));
        if (close > 0) ridge[i] = Math.min(1.25, close) * g; else rift[i] = Math.min(1, -close) * g;
        fault[i] = exp(-gap / 45);
        let s = -1;
        for (const q of bl) { const dx = X - q.x, dy = Y - q.y, u = (dx * q.c + dy * q.s) / q.a, v = (dy * q.c - dx * q.s) / q.b, t = 1 - (u * u + v * v); s = s < t ? t + Math.max(0, s) * 0.35 : s + Math.max(0, t) * 0.35; }
        const edge = Math.min(X, W - X) < Math.min(Y, H - Y) ? Math.min(X, W - X) : Math.min(Y, H - Y);
        raw[i] = clamp(s, -1.4, 1.2) + 0.62 * nB.fbm(X / 210, Y / 210, 5, 0.56) + 0.42 * ridge[i] - 0.5 * rift[i] - 2.2 * (1 - smooth(18, 125, edge));
      }
      // sea level is set so that a fair share of the sheet is land
      const sorted = Float32Array.from(raw).sort(), cut = sorted[Math.floor(n * (1 - landShare))];
      const isSea = new Uint8Array(n), z = new Float64Array(n);
      for (let i = 0; i < n; i++) isSea[i] = raw[i] < cut || m.edge[i] ? 1 : 0;
      // drop specks and fill pinholes before the rivers start work
      for (const g of groups(m, (i) => !isSea[i]).list) if (g.length < 16) for (const i of g) isSea[i] = 1;
      for (const g of groups(m, (i) => isSea[i]).list) if (g.length < 90) for (const i of g) isSea[i] = 0;

      const up = new Float64Array(n), dc = coastDistance(m, isSea);
      for (let i = 0; i < n; i++) {
        const X = m.x[i], Y = m.y[i];
        if (isSea[i]) { z[i] = -1; continue; }
        const hill = clamp(0.5 + nC.fbm(X / 95, Y / 95, 3) * 1.1, 0, 1), rough = 0.55 + 0.9 * clamp(0.5 + nC.fbm(X / 48 + 9, Y / 48, 2), 0, 1);
        const shore = 0.12 + 0.88 * smooth(0, 70, dc[i]);
        up[i] = (0.035 + 0.26 * hill * hill * smooth(8, 90, dc[i]) + 1.05 * ridge[i] * rough) * (0.35 + 0.65 * shore) * (1 - 0.6 * rift[i]);
        z[i] = 0.4 + up[i] * 2 + 1.5 * r.f();
      }
      const wo = windOrder(m, wx, wy), rain = new Float64Array(n), flow = new Float64Array(n), flood = flooder(m);
      yield { stage: 'land', it: 0, of: 1, z, sea: isSea, mesh: m };

      /* rivers cut the land: implicit stream power, the whole network each pass */
      const N = opt.passes || 96, K = 0.075; let f = null;
      const scaleZ = 26;
      for (let it = 0; it < N; it++) {
        if (it % 16 === 0) rainfall(m, z, isSea, wo, scaleZ, wet, rain);
        f = flood(z, isSea);
        const { order, recv, count } = f;
        for (let q = 0; q < count; q++) { const i = order[q]; flow[i] = area * (0.25 + 0.75 * rain[i] / wet); }
        for (let q = count - 1; q >= 0; q--) { const i = order[q], j = recv[i]; if (j >= 0 && !isSea[j]) flow[j] += flow[i]; }
        for (let q = 0; q < count; q++) {
          const i = order[q], j = recv[i]; if (j < 0) continue;
          const zj = isSea[j] ? 0 : z[j], L = Math.max(3, dist(m.x[i], m.y[i], m.x[j], m.y[j]));
          const F = K * Math.sqrt(flow[i]) / L;
          z[i] = (z[i] + up[i] + F * zj) / (1 + F);
        }
        if (it % 3 === 2) creep(m, z, isSea, 0.16);
        if (it % 5 === 4) yield { stage: 'land', it: it + 1, of: N, z, sea: isSea, mesh: m };
      }
      /* true heights, then the sea comes up and drowns the lowest valleys */
      let top = 0; for (let i = 0; i < n; i++) if (!isSea[i] && z[i] > top) top = z[i];
      // small worlds without a strong collision stay low
      let strong = 0; for (let i = 0; i < n; i++) if (!isSea[i] && ridge[i] > 0.6) strong++;
      const peakM = peak * (0.62 + 0.38 * smooth(20, 500, strong));
      const rise = r.range(12, 34);
      for (let i = 0; i < n; i++) if (!isSea[i]) { const t = z[i] / top; z[i] = peakM * (0.72 * t + 0.28 * t * t) - rise + nB(m.x[i] / 23, m.y[i] / 23) * 9; }
      for (let i = 0; i < n; i++) if (isSea[i]) z[i] = -20 - 6 * dc[i] * (1 + 0.5 * nA(m.x[i] / 120, m.y[i] / 120));
      for (let i = 0; i < n; i++) if (!isSea[i] && z[i] < 0) isSea[i] = 1;
      for (const g of groups(m, (i) => !isSea[i]).list) if (g.length < 4) for (const i of g) { isSea[i] = 1; z[i] = -8; }
      for (const g of groups(m, (i) => isSea[i]).list) if (g.length < 120) for (const i of g) { isSea[i] = 0; z[i] = 2; }
      for (let i = 0; i < n; i++) if (isSea[i] && z[i] > -3) z[i] = -3; else if (!isSea[i] && z[i] < 1) z[i] = 1;

      /* a fire mountain, where plates pull apart or grind */
      let volcano = -1;
      if (r.chance(0.55)) {
        let best = -1, bs = 0;
        for (let i = 0; i < n; i++) if (!isSea[i] && dc[i] > 26) { const s = (rift[i] * 1.2 + fault[i] * 0.4 + 0.25) * r.range(0.6, 1); if (s > bs) { bs = s; best = i; } }
        if (best >= 0) {
          volcano = best; const R = r.range(26, 36), hv = Math.max(900, peakM * r.range(0.62, 0.95)), zb = z[best];
          for (let i = 0; i < n; i++) if (!isSea[i]) { const d = dist(m.x[i], m.y[i], m.x[best], m.y[best]); if (d < R) { const t = 1 - d / R; z[i] = Math.max(z[i], zb * 0.7 + (hv - zb * 0.7) * t * t * (0.55 + 0.45 * t)); } }
          z[best] = Math.max(z[best], hv);
        }
      }
      /* hollows dug by ice or dropped by faults: these become lakes */
      const d2 = coastDistance(m, isSea);
      f = flood(z, isSea);
      accumulate(m, f, rain, area, wet, flow, isSea);
      const want = r.irange(2, 5), digs = [];
      for (let k = 0; k < want; k++) {
        let best = -1, bs = 0;
        for (let i = 0; i < n; i++) {
          if (isSea[i] || d2[i] < 48 || z[i] > peakM * 0.42) continue;
          let far = true; for (const d of digs) if (dist(m.x[i], m.y[i], m.x[d.i], m.y[d.i]) < 150) far = false;
          if (!far || (volcano >= 0 && dist(m.x[i], m.y[i], m.x[volcano], m.y[volcano]) < 60)) continue;
          const s = Math.min(1, flow[i] / (9800)) * (0.5 + fault[i]) * (0.4 + r.f());
          if (s > bs) { bs = s; best = i; }
        }
        if (best < 0) break;
        const R = r.range(15, 38), sq = r.range(0.5, 0.95), t = r.range(0, TAU), ct = cos(t), st = sin(t), cells = []; let rim = 1e9;
        for (let i = 0; i < n; i++) {
          const dx = m.x[i] - m.x[best], dy = m.y[i] - m.y[best]; if (Math.abs(dx) > R * 1.6 || Math.abs(dy) > R * 1.6) continue;
          const u = (dx * ct + dy * st) / R, v = (dy * ct - dx * st) / (R * sq), q = Math.sqrt(u * u + v * v) * (1 + 0.34 * nC(m.x[i] / 14, m.y[i] / 14));
          if (q < 1) cells.push([i, q]); else if (q < 1.45) rim = Math.min(rim, z[i]);
        }
        if (rim > 1e8 || rim < 6) { digs.push({ i: best }); continue; }
        for (const [i, q] of cells) { const b = rim - 6 - 70 * (1 - q * q); z[i] = Math.max(1, Math.min(z[i], b + (z[i] > b ? (z[i] - b) * smooth(0.72, 1, q) : 0))); }
        digs.push({ i: best });
      }

      rainfall(m, z, isSea, wo, 1, wet, rain);
      f = flood(z, isSea);
      yield { stage: 'land', it: N, of: N, z, sea: isSea, mesh: m };

      const w = finish(m, { seed, kind, z, isSea, rain, flow, fault, ridge, volcano, wind: { a: windA, x: wx, y: wy }, tN, tS, wet, area, peakM }, f, r);
      return w;
    }

    function creep(m, z, isSea, k) {
      if (!tmp || tmp.length !== m.n) tmp = new Float64Array(m.n);
      for (let i = 0; i < m.n; i++) if (!isSea[i]) { let s = 0, c = 0; for (let e = m.off[i]; e < m.off[i + 1]; e++) { const j = m.nbr[e]; s += isSea[j] ? 0 : z[j]; c++; } tmp[i] = z[i] + k * (s / c - z[i]); }
      for (let i = 0; i < m.n; i++) if (!isSea[i]) z[i] = tmp[i];
    }

    // distance from every cell to the nearest shore, both on land and at sea
    function coastDistance(m, isSea) {
      const d = new Float32Array(m.n).fill(1e9), h = new Heap(m.n);
      for (let i = 0; i < m.n; i++) for (let e = m.off[i]; e < m.off[i + 1]; e++) if (isSea[m.nbr[e]] !== isSea[i]) { d[i] = Math.min(d[i], m.len[e] / 2); }
      for (let i = 0; i < m.n; i++) if (d[i] < 1e9) h.push(d[i], i);
      while (h.n) { const i = h.pop(); if (h.key > d[i] + 1e-6) continue; for (let e = m.off[i]; e < m.off[i + 1]; e++) { const j = m.nbr[e], q = d[i] + m.len[e] * 0.95; if (q < d[j] - 1e-3) { d[j] = q; h.push(d[j], j); } } } // the stored value, not q: it has been rounded
      return d;
    }

    function accumulate(m, f, rain, area, wet, flow, isSea) {
      const { order, recv, count } = f; flow.fill(0);
      for (let q = 0; q < count; q++) { const i = order[q]; flow[i] = area * clamp((rain[i] - 160) / 800, 0.02, 3); }
      for (let q = count - 1; q >= 0; q--) { const i = order[q], j = recv[i]; if (j >= 0) flow[j] += flow[i]; }
    }

    function finish(m, s, f, r) {
      const n = m.n, { z, isSea, rain, flow, area } = s;
      const surf = Float64Array.from(f.filled), recv = Int32Array.from(f.recv), order = f.order.slice(0, f.count);

      /* lakes */
      const wetCell = new Uint8Array(n); for (let i = 0; i < n; i++) if (!isSea[i] && surf[i] - z[i] > 2.5) wetCell[i] = 1;
      const lakeOf = new Int32Array(n).fill(-1), lakes = [];
      for (const g of groups(m, (i) => wetCell[i] === 1).list) {
        if (g.length < 5) continue;
        let lvl = 0; for (const i of g) lvl = Math.max(lvl, surf[i]);
        const id = lakes.length; for (const i of g) lakeOf[i] = id;
        lakes.push({ id, cells: g, level: lvl, outlet: -1, closed: false, inflow: 0 });
      }
      for (let i = 0; i < n; i++) if (!isSea[i] && lakeOf[i] < 0) z[i] = surf[i]; // small hollows silt up
      /* water: rain gathers downhill; a lake in dry country may drink its river whole */
      flow.fill(0);
      for (let q = 0; q < order.length; q++) { const i = order[q]; flow[i] = area * clamp((rain[i] - 160) / 800, 0.02, 3); }
      const temp = new Float32Array(n);
      for (let i = 0; i < n; i++) temp[i] = lerp(s.tN, s.tS, clamp(m.y[i] / m.H, 0, 1)) - 6.2 * Math.max(0, isSea[i] ? 0 : surf[i]) / 1000;
      const cutAt = new Uint8Array(n), drain = new Float32Array(n).fill(area);
      for (let q = order.length - 1; q >= 0; q--) { const i = order[q], j = recv[i]; if (j >= 0 && !isSea[j]) drain[j] += drain[i]; }
      for (let q = order.length - 1; q >= 0; q--) {
        const i = order[q], j = recv[i], L = lakeOf[i];
        if (L >= 0 && (j < 0 || lakeOf[j] !== L)) {
          const lk = lakes[L]; if (flow[i] > lk.inflow) { lk.inflow = flow[i]; lk.outlet = i; }
          const drink = lk.cells.length * area * clamp((temp[i] - 8) / 9, 0, 1.6) * clamp((900 - rain[i]) / 420, 0, 2) * 3;
          if (drink > flow[i]) { lk.closed = true; cutAt[i] = 1; continue; }
        }
        if (j >= 0) flow[j] += flow[i];
      }

      /* river lines: from each mouth, follow the larger water up to its spring */
      const T0 = 980, donors = new Int32Array(n).fill(-1), isRiver = new Uint8Array(n);
      for (let i = 0; i < n; i++) if (!isSea[i] && flow[i] >= T0) isRiver[i] = 1;
      const best = new Float64Array(n);
      for (let i = 0; i < n; i++) { const j = recv[i]; if (!isRiver[i] || j < 0 || isSea[j] || cutAt[i]) continue; if (flow[i] > best[j]) { best[j] = flow[i]; donors[j] = i; } }
      const rivers = [], riverOf = new Int32Array(n).fill(-1);
      for (let q = 0; q < order.length; q++) {
        const i = order[q]; if (!isRiver[i] || riverOf[i] >= 0) continue;
        const j = recv[i];
        // a new line starts here if the water below belongs to someone else
        const cells = [j]; let c = i;
        while (c >= 0) { riverOf[c] = rivers.length; cells.push(c); c = donors[c]; }
        cells.reverse(); // spring first
        let end = isSea[j] ? 'sea' : lakeOf[j] >= 0 ? 'lake' : 'river', into = -1;
        if (end === 'lake') into = lakeOf[j]; if (end === 'river') into = riverOf[j];
        if (cutAt[i]) { end = 'lake'; into = lakeOf[i]; cells.pop(); }
        let len = 0; for (let k = 1; k < cells.length; k++) len += dist(m.x[cells[k]], m.y[cells[k]], m.x[cells[k - 1]], m.y[cells[k - 1]]);
        const mouthCell = cells[cells.length - 2] === undefined ? cells[0] : cells[cells.length - 2];
        const dry = cells.filter((k) => lakeOf[k] < 0 && !isSea[k]).length;
        rivers.push({ id: rivers.length, cells, end, into, len, flow: flow[mouthCell], mouth: mouthCell, spring: cells[0], dry });
      }
      // a line that lies wholly inside a lake is not a river
      for (const v of rivers) v.hidden = v.dry < 2;

      /* land and sea bodies */
      const mass = groups(m, (i) => !isSea[i]); mass.list.forEach((g, k) => { g.k = k; });
      const lands = mass.list.map((g, k) => ({ id: k, cells: g, size: g.length })), landOf = mass.id;
      let main = 0; for (const l of lands) if (l.size > lands[main].size) main = l.id;
      const shore = coastDistance(m, isSea);

      /* growth: biomes from warmth and rain */
      const nF = noise2(s.seed + '/forest'), nG = noise2(s.seed + '/patch');
      const biome = new Uint8Array(n), wood = new Float32Array(n), soil = new Float32Array(n), slope = new Float32Array(n), moist = new Float32Array(n);
      for (let i = 0; i < n; i++) { let g = 0; if (!isSea[i]) for (let e = m.off[i]; e < m.off[i + 1]; e++) { const j = m.nbr[e]; g = Math.max(g, Math.abs(surf[i] - (isSea[j] ? 0 : surf[j])) / m.len[e]); } slope[i] = g; }
      const B = BIOME;
      const nearWater = new Float32Array(n); for (let i = 0; i < n; i++) if (isRiver[i] || lakeOf[i] >= 0) nearWater[i] = Math.min(1, 0.35 + flow[i] / (26000));
      blur(m, nearWater); blur(m, nearWater); blur(m, nearWater);
      for (let i = 0; i < n; i++) {
        if (isSea[i]) { biome[i] = B.SEA; continue; } if (lakeOf[i] >= 0) { biome[i] = B.LAKE; continue; }
        const X = m.x[i], Y = m.y[i], t = temp[i], R = rain[i], pet = 260 + 38 * Math.max(0, t + 4), w = R / pet + nearWater[i] * 0.25; moist[i] = w;
        const patch = nF.fbm(X / 70, Y / 70, 4) * 0.9, dens = clamp(0.35 + (w - 1.0) * 0.55 + patch - (slope[i] > 34 ? 0.25 : 0), 0, 1);
        wood[i] = 0;
        let b;
        if (t < -5.5) b = B.SNOW;
        else if (t < 0.2) b = B.TUNDRA;
        else if (w < 0.29 && t > 7) b = B.DESERT;
        else if (slope[i] < 3.4 && surf[i] < 90 && w > 1.05 && nearWater[i] > 0.14 && nG(X / 38, Y / 38) > -0.05) b = B.MARSH;
        else if (t > 19.5 && w > 1.05 && dens > 0.38) { b = B.JUNGLE; wood[i] = clamp(dens + 0.25, 0, 1); }
        else if (w < 0.54) b = t > 18 ? B.SAVANNA : B.STEPPE;
        else if (dens > 0.5 && t < 5.4) { b = B.TAIGA; wood[i] = dens; }
        else if (dens > 0.5) { b = t > 14.5 && w < 0.95 ? B.SCRUB : B.WOOD; wood[i] = b === B.SCRUB ? dens * 0.4 : dens; }
        else if (t > 14.5 && w < 0.9) b = B.SCRUB;
        else if ((t < 7 && w > 1.0 && nG(X / 60 + 8, Y / 60) > -0.1) || surf[i] > 900) b = B.HEATH;
        else b = B.MEADOW;
        biome[i] = b;
        const base = [0, 0, 0, 0.04, 0.22, 0.55, 0.9, 0.24, 0.3, 0.42, 0.04, 0.5, 0.5, 0.42][b];
        const warm = clamp((t - 1) / 8, 0, 1) * clamp((30 - t) / 6, 0, 1);
        soil[i] = clamp(base * (0.35 + 0.65 * warm) * (1 - 0.75 * smooth(6, 34, slope[i])) + nearWater[i] * 0.55 * warm * (1 - smooth(4, 20, slope[i])), 0, 1.2);
      }

      return {
        seed: s.seed, kind: s.kind, mesh: m, z: Float32Array.from(z), surf, sea: isSea, recv, drain, flow: Float32Array.from(flow), rain: Float32Array.from(rain), temp, biome, wood, soil, slope, moist,
        fault: s.fault, ridge: s.ridge, lakeOf, lakes, rivers, riverOf, lands, landOf, main, shore, wind: s.wind, volcano: s.volcano, tN: s.tN, tS: s.tS, peakM: s.peakM, area, cutAt, T0
      };
    }

    A.land = { build, BIOME, BIOME_NAME, coastDistance, blur };
  };
  (root.ATLAS_PARTS = root.ATLAS_PARTS || []).push(factory);
  factory(root.ATLAS = root.ATLAS || {});
  if (typeof module !== 'undefined') module.exports = root.ATLAS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
