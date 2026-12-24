/* Atlas of nowhere: the drawing.
   The still parts of the map (sea, land, coast, rivers, mountains, trees) are
   drawn into square tiles, a few per frame. Symbols keep about the same size on
   screen, so closer views have more of them. Mountains are not stamps: each is
   drawn from the height of the land under it. */
(function (root) {
  const factory = function art(A) {
    'use strict';
    const { clamp, lerp, smooth, h2, noise2, TAU } = A.core;

    const INK = '#14263b', SEA = [28, 92, 112], SHOAL = [98, 172, 172], LINE = '214,238,226';
    const TINT = [[0, 0, 0], [122, 186, 186], [250, 251, 248], [226, 228, 218], [190, 209, 172], [194, 214, 150], [221, 229, 172], [216, 203, 208], [184, 214, 190], [235, 223, 156], [244, 211, 134], [220, 212, 144], [234, 214, 134], [168, 205, 142]];
    const HUES = [ // hand colouring for realms: wash, edge, lettering
      ['#e8607a', '#c02f50', '#7d1330'], ['#f2c22e', '#b98405', '#5e4200'], ['#5fa8dc', '#1f6aa8', '#123f6b'], ['#f08a3c', '#c25a10', '#74320a'], ['#a579cf', '#6d3fa0', '#43206b'], ['#4fb58a', '#14794f', '#0a4a30'], ['#d987b8', '#a63f82', '#66204d'], ['#9bb53a', '#5f7a0c', '#3a4c05'], ['#8d98ad', '#4b5a72', '#2b374b']
    ];

    /* ---- turning the mesh into lines ---- */
    const nx = (e) => (e % 3 === 2 ? e - 2 : e + 1), pv = (e) => (e % 3 === 0 ? e + 2 : e - 1);

    // outline of the cells for which inside(i) holds; cut(a,b) places the crossing on edge a(in)-b(out)
    function outline(m, inside, cut) {
      const T = m.tri.length, seen = new Uint8Array(T), loops = [];
      for (let s = 0; s < T; s++) {
        if (seen[s]) continue; const a = m.tri[s], b = m.tri[nx(s)]; if (!(inside(a) && !inside(b))) continue;
        // walk with the inside on the left
        const pts = [], who = []; let e = s, guard = 0;
        while (!seen[e] && guard++ < 200000) {
          seen[e] = 1; const p = m.tri[e], q = m.tri[nx(e)], t = cut ? cut(p, q) : 0.5;
          pts.push(m.x[p] + (m.x[q] - m.x[p]) * t, m.y[p] + (m.y[q] - m.y[p]) * t); who.push(p, q);
          // leave the triangle by the other edge that crosses from out to in, then step over
          const e1 = nx(e), e2 = pv(e), c = m.tri[e2], f = inside(c) ? e1 : e2, o = m.half[f];
          if (o < 0) break; e = o;
        }
        if (pts.length >= 6) loops.push({ pts, who });
      }
      return loops;
    }

    function relax(p, k) { // soften a closed loop
      const n = p.length / 2, o = new Float32Array(p.length);
      for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, b = (i + 1) % n; o[2 * i] = p[2 * i] * (1 - k) + (p[2 * a] + p[2 * b]) * k / 2; o[2 * i + 1] = p[2 * i + 1] * (1 - k) + (p[2 * a + 1] + p[2 * b + 1]) * k / 2; }
      return o;
    }

    /* a closed shore, kept in chunks so a tile only details the part it shows */
    function shoreline(loop, rough, salt) {
      let p = relax(loop.pts, 0.34); const n = p.length / 2, C = 24, chunks = [];
      for (let i = 0; i < n; i += C) {
        const e = Math.min(n, i + C); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (let k = i; k <= e; k++) { const q = k % n; x0 = Math.min(x0, p[2 * q]); x1 = Math.max(x1, p[2 * q]); y0 = Math.min(y0, p[2 * q + 1]); y1 = Math.max(y1, p[2 * q + 1]); }
        chunks.push({ a: i, b: e, x0: x0 - 3, y0: y0 - 3, x1: x1 + 3, y1: y1 + 3, d: {} });
      }
      return { p, n, chunks, rough, salt };
    }
    function detail(S, c, depth) { // midpoint wobble, always the same for the same shore
      if (c.d[depth]) return c.d[depth];
      let q = []; for (let k = c.a; k <= c.b; k++) { const i = k % S.n; q.push(S.p[2 * i], S.p[2 * i + 1]); }
      for (let d = 0; d < depth; d++) {
        const o = [q[0], q[1]], m = q.length / 2;
        for (let i = 0; i < m - 1; i++) {
          const ax = q[2 * i], ay = q[2 * i + 1], bx = q[2 * i + 2], by = q[2 * i + 3], dx = bx - ax, dy = by - ay;
          const w = (h2(S.salt + c.a * 131 + i * 7 + d * 7919, d * 31 + 5) - 0.5) * S.rough * (d === 0 ? 0.8 : 0.62);
          // curve through neighbours first, then roughen
          const px = i > 0 ? q[2 * i - 2] : ax - dx, py = i > 0 ? q[2 * i - 1] : ay - dy, rx = i < m - 2 ? q[2 * i + 4] : bx + dx, ry = i < m - 2 ? q[2 * i + 5] : by + dy;
          const cx = (9 * (ax + bx) - px - rx) / 16, cy = (9 * (ay + by) - py - ry) / 16;
          o.push(cx - dy * w, cy + dx * w, bx, by);
        }
        q = o;
      }
      return (c.d[depth] = Float32Array.from(q));
    }

    /* rivers: through the cells they really drain, eased into curves */
    function riverLine(w, v, moved) {
      const m = w.mesh, P = []; const cs = v.cells;
      for (let k = 0; k < cs.length; k++) {
        const c = cs[k]; if (c < 0) continue; let x = m.x[c], y = m.y[c]; const lake = w.lakeOf[c] >= 0, sea = !!w.sea[c];
        if (k === cs.length - 1 && k > 0) { const b = cs[k - 1]; if (sea || lake) { x = lerp(m.x[b], x, sea ? 0.8 : 0.9); y = lerp(m.y[b], y, sea ? 0.8 : 0.9); } }
        if (k === cs.length - 1 && k > 0 && moved.has(c)) { const q = moved.get(c); x = q[0]; y = q[1]; }
        P.push({ x, y, c, f: k === cs.length - 1 && k > 0 ? w.flow[cs[k - 1]] : w.flow[c], lake, sea, s: w.slope[c] });
      }
      for (let it = 0; it < 7; it++) { let px = P[0].x, py = P[0].y; for (let i = 1; i < P.length - 1; i++) { const p = P[i], b = P[i + 1], ox = p.x, oy = p.y; if (!p.lake) { p.x = p.x * 0.5 + (px + b.x) * 0.25; p.y = p.y * 0.5 + (py + b.y) * 0.25; } px = ox; py = oy; } }
      for (let i = 0; i < P.length - (v.end === 'river' ? 1 : 0); i++) if (!moved.has(P[i].c)) moved.set(P[i].c, [P[i].x, P[i].y]);
      const parts = []; let run = [];
      const flush = () => { if (run.length > 1) parts.push(run); run = []; };
      for (let i = 0; i < P.length; i++) { // skip stretches under lakes, but touch both shores
        const p = P[i], nxt = P[i + 1], prv = P[i - 1];
        if (p.lake && (!prv || prv.lake) && (!nxt || nxt.lake)) { flush(); continue; }
        run.push(p); if (p.lake && prv && !prv.lake && nxt) { flush(); if (nxt && !nxt.lake) run.push(p); }
      }
      flush();
      return parts.map((q) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; q.forEach((p) => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }); return { q, x0: x0 - 6, y0: y0 - 6, x1: x1 + 6, y1: y1 + 6, id: v.id, max: v.flow }; });
    }
    function curve(q, depth, salt) { // smooth an open line of points, with a little wander on flat ground
      let P = q.map((p) => [p.x, p.y, p.f, p.s || 0]);
      for (let d = 0; d < depth; d++) {
        const o = [P[0]];
        for (let i = 0; i < P.length - 1; i++) {
          const a = P[i], b = P[i + 1], p = P[Math.max(0, i - 1)], r = P[Math.min(P.length - 1, i + 2)];
          const dx = b[0] - a[0], dy = b[1] - a[1], w = d < 3 ? (h2(salt + i * 13, d * 17 + 3) - 0.5) * (d === 0 ? 0.62 : 0.4) * (1 - 0.75 * smooth(4, 26, a[3])) : 0;
          o.push([(9 * (a[0] + b[0]) - p[0] - r[0]) / 16 - dy * w, (9 * (a[1] + b[1]) - p[1] - r[1]) / 16 + dx * w, (a[2] + b[2]) / 2, (a[3] + b[3]) / 2], b);
        }
        P = o;
      }
      return P;
    }

    /* ---- a grid over the mesh: which triangle lies under each pixel ---- */
    function rasterMap(m, R) {
      const W = Math.round(m.W * R), H = Math.round(m.H * R), T = new Int32Array(W * H).fill(-1), b1 = new Float32Array(W * H), b2 = new Float32Array(W * H);
      for (let t = 0; t < m.tri.length; t += 3) {
        const a = m.tri[t], b = m.tri[t + 1], c = m.tri[t + 2], x0 = m.x[a] * R - 0.5, y0 = m.y[a] * R - 0.5, x1 = m.x[b] * R - 0.5, y1 = m.y[b] * R - 0.5, x2 = m.x[c] * R - 0.5, y2 = m.y[c] * R - 0.5;
        const d = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (!d) continue;
        const ix0 = Math.max(0, Math.ceil(Math.min(x0, x1, x2))), ix1 = Math.min(W - 1, Math.floor(Math.max(x0, x1, x2))), iy0 = Math.max(0, Math.ceil(Math.min(y0, y1, y2))), iy1 = Math.min(H - 1, Math.floor(Math.max(y0, y1, y2)));
        for (let j = iy0; j <= iy1; j++) for (let i = ix0; i <= ix1; i++) { const u = ((i - x0) * (y2 - y0) - (x2 - x0) * (j - y0)) / d, v = ((x1 - x0) * (j - y0) - (i - x0) * (y1 - y0)) / d; if (u < -1e-5 || v < -1e-5 || u + v > 1.00001) continue; const k = j * W + i; T[k] = t; b1[k] = u; b2[k] = v; }
      }
      return { W, H, R, T, b1, b2 };
    }
    function heights(m, g, z, sea, out) {
      out = out || new Float32Array(g.W * g.H);
      for (let k = 0; k < out.length; k++) { const t = g.T[k]; if (t < 0) { out[k] = -100; continue; } const a = m.tri[t], b = m.tri[t + 1], c = m.tri[t + 2], u = g.b1[k], v = g.b2[k]; out[k] = (sea && sea[a] ? Math.min(z[a], -4) : z[a]) * (1 - u - v) + (sea && sea[b] ? Math.min(z[b], -4) : z[b]) * u + (sea && sea[c] ? Math.min(z[c], -4) : z[c]) * v; }
      return out;
    }

    /* the land while it is still forming: plain relief, drawn quickly */
    function formingPicture(m, g, z, sea, H, img, hiK) {
      heights(m, g, z, sea, H); const d = img.data, W = g.W;
      let top = 1; for (let i = 0; i < m.n; i++) if (!sea[i] && z[i] > top) top = z[i];
      const k1 = 1 / top;
      for (let j = 0; j < g.H; j++) for (let i = 0; i < W; i++) {
        const k = j * W + i, h = H[k], q = k * 4;
        if (h < 0) { const t = clamp(1 + h * (hiK || 0.02), 0, 1) * Math.min(1, Math.min(i, W - 1 - i, j, g.H - 1 - j) / (W * 0.09)); // fades out before the edge of the sheet
          d[q] = lerp(SEA[0], SHOAL[0], t * 0.6); d[q + 1] = lerp(SEA[1], SHOAL[1], t * 0.6); d[q + 2] = lerp(SEA[2], SHOAL[2], t * 0.6); d[q + 3] = 255; continue; }
        const r = i < W - 1 ? H[k + 1] : h, b = j < g.H - 1 ? H[k + W] : h, s = clamp(1 + ((h - (r < 0 ? h : r)) * -1 + (h - (b < 0 ? h : b)) * -1) * -5.2 * k1 * 2.4, 0.42, 1.35), t = Math.min(1, h * k1);
        const R = t < 0.35 ? lerp(214, 236, t / 0.35) : lerp(236, 250, (t - 0.35) / 0.65), G = t < 0.35 ? lerp(226, 222, t / 0.35) : lerp(222, 248, (t - 0.35) / 0.65), B = t < 0.35 ? lerp(168, 170, t / 0.35) : lerp(170, 240, (t - 0.35) / 0.65);
        const c = s < 1 ? 1 - s : 0; d[q] = Math.min(255, R * s + 60 * c); d[q + 1] = Math.min(255, G * s + 66 * c); d[q + 2] = Math.min(255, B * s + 120 * c); d[q + 3] = 255;
      }
      return img;
    }

    /* ---- everything the tiles need, made once per world ---- */
    function* prepare(w, makeCanvas, grid) {
      const m = w.mesh, g = grid || rasterMap(m, 0.5), zz = new Float32Array(m.n); yield;
      for (let i = 0; i < m.n; i++) zz[i] = w.sea[i] ? w.z[i] : w.surf[i];
      const H = heights(m, g, zz, w.sea), S = { w, g, H, levels: {}, make: makeCanvas };
      S.hAt = (x, y) => { const X = clamp(x * g.R - 0.5, 0, g.W - 1.001), Y = clamp(y * g.R - 0.5, 0, g.H - 1.001), i = X | 0, j = Y | 0, u = X - i, v = Y - j, k = j * g.W + i; return lerp(lerp(H[k], H[k + 1], u), lerp(H[k + g.W], H[k + g.W + 1], u), v); };
      yield; const cutSea = (a, b) => clamp((w.surf[a] + 6) / (w.surf[a] + 6 - w.z[b] * 0.7), 0.3, 0.72);
      S.coast = outline(m, (i) => !w.sea[i], cutSea).map((l, k) => { // steep shores are ragged, flat ones are smooth
        let s = 0, c = 0; for (let i = 0; i < l.who.length; i += 2) { s += w.slope[l.who[i]]; c++; } return shoreline(l, clamp(0.42 + s / c / 45, 0.42, 0.95), k * 9973 + 17);
      });
      yield; S.lakes = w.lakes.map((L) => ({ lake: L, shores: outline(m, (i) => w.lakeOf[i] === L.id, () => 0.5).map((l, k) => shoreline(l, 0.4, L.id * 7919 + k * 31 + 3)) }));
      yield; S.moved = new Map(); S.rivers = []; for (const v of w.rivers) if (!v.hidden) S.rivers.push(...riverLine(w, v, S.moved));
      S.rivers.sort((a, b) => a.max - b.max);
      yield; S.wash = yield* landWash(w, S, makeCanvas); yield; S.sea = seaWash(w, S, makeCanvas);
      S.isSea = (x, y) => { if (x < 1 || y < 1 || x > m.W - 1 || y > m.H - 1) return true; return S.hAt(x, y) < -2; };
      const lp = new Path2D(); for (const c of [...S.coast, ...S.lakes.flatMap((q) => q.shores)]) { let first = true; for (const k of c.chunks) { const q = detail(c, k, 2); if (first) lp.moveTo(q[0], q[1]); first = false; for (let i = 2; i < q.length; i += 2) lp.lineTo(q[i], q[i + 1]); } lp.closePath(); } S.landPath = lp;
      S.sites = [];
      return S;
    }

    // watercolour under everything: biome tints, bled into one another, with a little relief
    function* landWash(w, S, make) {
      const g = S.g, m = w.mesh, c = make(g.W, g.H), x = c.getContext('2d'), img = x.createImageData(g.W, g.H), d = img.data, n = noise2(w.seed + '/paint'), H = S.H;
      const col = new Float32Array(m.n * 3);
      for (let i = 0; i < m.n; i++) {
        let b = w.biome[i]; if (b < 2) { b = 6; for (let e = m.off[i]; e < m.off[i + 1]; e++) if (w.biome[m.nbr[e]] > 1) { b = w.biome[m.nbr[e]]; break; } }
        const t = TINT[b]; col[3 * i] = t[0]; col[3 * i + 1] = t[1]; col[3 * i + 2] = t[2];
      }
      // bleed the tints
      const q = new Float32Array(col.length);
      for (let k = 0; k < 3; k++) { for (let i = 0; i < m.n; i++) for (let c3 = 0; c3 < 3; c3++) { let s = col[3 * i + c3] * 2, cc = 2; for (let e = m.off[i]; e < m.off[i + 1]; e++) { s += col[3 * m.nbr[e] + c3]; cc++; } q[3 * i + c3] = s / cc; } col.set(q); }
      yield; for (let j = 0; j < g.H; j++) { if (j % 100 === 99) yield; for (let i = 0; i < g.W; i++) {
        const k = j * g.W + i, t = g.T[k], p = k * 4; if (t < 0) { d[p + 3] = 0; continue; } const a = m.tri[t], b = m.tri[t + 1], c2 = m.tri[t + 2], u = g.b1[k], v = g.b2[k], o = 1 - u - v;
        const hx = H[Math.min(H.length - 1, k + 2)] - H[Math.max(0, k - 2)], hy = H[Math.min(H.length - 1, k + 2 * g.W)] - H[Math.max(0, k - 2 * g.W)]; const lit = clamp((hx + hy) * -0.00042, -0.2, 0.12), gr = 1 + 0.045 * n(i / 17, j / 17) + 0.02 * n(i / 4, j / 4);
        for (let z = 0; z < 3; z++) { let q1 = (col[3 * a + z] * o + col[3 * b + z] * u + col[3 * c2 + z] * v) * gr; q1 = lit > 0 ? q1 + (255 - q1) * lit * -0 + 0 : q1; const sh = lit < 0 ? -lit : 0; q1 = lit > 0 ? q1 * (1 - lit * 0) + (255 - q1) * lit * 1.4 : lerp(q1, [128, 122, 168][z], sh * 1.5); d[p + z] = clamp(q1, 0, 255); }
        d[p + 3] = 255;
      } }
      x.putImageData(img, 0, 0); return c;
    }
    function seaWash(w, S, make) {
      const g = S.g, m = w.mesh, W = g.W >> 1, H = g.H >> 1, c = make(W, H), x = c.getContext('2d'), img = x.createImageData(W, H), d = img.data, n = noise2(w.seed + '/deep');
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const k = (j * 2) * g.W + i * 2, t = g.T[k], p = (j * W + i) * 4; let s = 200; if (t >= 0) s = w.shore[m.tri[t]] * (1 - g.b1[k] - g.b2[k]) + w.shore[m.tri[t + 1]] * g.b1[k] + w.shore[m.tri[t + 2]] * g.b2[k];
        const e = Math.min(i, W - 1 - i, j, H - 1 - j) / 14, q = clamp((1 - smooth(0, 78, s + 16 * n(i / 13, j / 13))) * Math.min(1, e), 0, 1), v = 1 + 0.03 * n(i / 9, j / 9) * Math.min(1, e);
        for (let z = 0; z < 3; z++) d[p + z] = lerp(SEA[z], SHOAL[z], q * 0.72) * v; d[p + 3] = 255;
      }
      x.putImageData(img, 0, 0); return c;
    }

    /* ---- where the symbols go at one scale (screen pixels per map unit) ---- */
    const run = (g) => { let r; do r = g.next(); while (!r.done); return r.value; };
    const level = (S, L) => run(levelSteps(S, L));
    function* levelSteps(S, L) {
      if (S.levels[L]) return S.levels[L]; let work = 0;
      const w = S.w, m = w.mesh, s = Math.pow(2, L / 2), out = [], hi = Math.max(420, w.peakM * 0.3), K = Math.pow(s, 0.36), cell = 48 / s, G = new Map();
      const near = (x, y, rx, ry, list) => { const a = Math.floor((x - rx) / cell), b = Math.floor((x + rx) / cell), c = Math.floor((y - ry) / cell), e = Math.floor((y + ry) / cell); for (let i = a; i <= b; i++) for (let j = c; j <= e; j++) { const q = list.get(i * 4096 + j); if (q) for (const o of q) { const dx = (o.x - x) / Math.max(rx, o.rx), dy = (o.y - y) / Math.max(ry, o.ry); if (dx * dx + dy * dy < 1) return true; } } return false; };
      const put = (o, list) => { const k = Math.floor(o.x / cell) * 4096 + Math.floor(o.y / cell); if (!list.has(k)) list.set(k, []); list.get(k).push(o); };
      const clear = (x, y, r) => { for (const t of S.sites) { const dx = t.x - x, dy = (t.y - y); if (dx > -r && dx < r && dy > -r && dy < r * 1.1) return false; } return true; };
      const land = []; for (let i = 0; i < m.n; i++) if (!w.sea[i] && w.lakeOf[i] < 0 && w.surf[i] > 110) land.push(i);
      land.sort((a, b) => w.surf[b] - w.surf[a] || a - b);
      for (const i of land) {
        if (++work % 2500 === 0) yield; const h = w.surf[i], x = m.x[i], y = m.y[i], mt = h > hi, r = h / w.peakM; if (!mt && w.slope[i] < 8.5) continue; if (w.shore[i] < (mt ? 7 : 9) / s) continue;
        const W = (mt ? lerp(19, 46, smooth(0.25, 0.98, r)) : lerp(10, 15, smooth(110, hi, h))) * K * (0.86 + 0.28 * h2(i, 3)), rx = W * (mt ? 0.6 : 1.12) / s, ry = W * (mt ? 0.3 : 0.7) / s;
        if (near(x, y, rx, ry, G) || !clear(x, y, (mt ? 9 : 8) / s + W * 0.3 / s)) continue; if (!mt && h2(i, 11) < (w.biome[i] === 10 ? 0.62 : 0.4)) continue;
        const o = { x, y, rx, ry, W, t: mt ? 0 : 1, i, h: W * (mt ? lerp(0.5, 0.8, smooth(0.25, 1, r)) : 0.36) }; put(o, G);
        if (mt) shape(S, o, s, W / s); o.hot = w.biome[i] === 10 || w.biome[i] === 9 || w.biome[i] === 12; o.snow = w.temp[i] < -3.2 ? clamp((-3.2 - w.temp[i]) / 7 + 0.34, 0, 0.8) : 0; o.fire = i === w.volcano || (w.volcano >= 0 && (m.x[w.volcano] - x) * (m.x[w.volcano] - x) + (m.y[w.volcano] - y) * (m.y[w.volcano] - y) < 30); out.push(o);
      }
      const glade = noise2(w.seed + '/glade');
      /* plants: a jittered lattice, thinned by how thick the growth is */
      const kind = [0, 0, 0, 0, 3, 2, 0, 5, 6, 7, 8, 9, 10, 4], step = 6.1 * Math.pow(s, 0.26) / s, rowH = step * 0.8, g = S.g;
      for (let j = 0; j * rowH < m.H; j++) { if ((work += m.W / step) > 9000) { work = 0; yield; } for (let k = 0; k * step < m.W; k++) {
        const a = h2(k * 3 + 1, j * 5 + L * 97), b = h2(k * 7 + 2, j * 11 + L * 57), x = (k + (j & 1) * 0.5 + (a - 0.5) * 0.8) * step, y = (j + (b - 0.5) * 0.8) * rowH;
        const t = g.T[Math.min(g.H - 1, (y * g.R) | 0) * g.W + Math.min(g.W - 1, (x * g.R) | 0)]; if (t < 0) continue; const u = g.b1[Math.min(g.H - 1, (y * g.R) | 0) * g.W + Math.min(g.W - 1, (x * g.R) | 0)], v = g.b2[Math.min(g.H - 1, (y * g.R) | 0) * g.W + Math.min(g.W - 1, (x * g.R) | 0)];
        const i = m.tri[t + (u > 0.5 ? 1 : v > 0.5 ? 2 : 0)], bi = w.biome[i]; if (bi < 3 || w.sea[m.tri[t]] || w.sea[m.tri[t + 1]] || w.sea[m.tri[t + 2]] || w.lakeOf[i] >= 0) continue;
        const kd = kind[bi], q = h2(k * 13 + L, j * 17); let ok = false; const cl = glade(x / 26, y / 26) * 0.5 + (s > 2.4 ? glade(x / 8 + 40, y / 8) * 0.75 * Math.min(1, (s - 2.4) / 4) : 0);
        if (kd === 2 || kd === 3 || kd === 4) ok = q < smooth(0.3, 0.72, w.wood[i] + cl) * lerp(1.02, 0.8, clamp((s - 1.5) / 6, 0, 1)); else if (kd === 5) ok = q < 0.1; else if (kd === 6) ok = q < 0.2; else if (kd === 7) ok = q < 0.05; else if (kd === 8) ok = q < 0.06; else if (kd === 9) ok = q < 0.15; else if (kd === 10) ok = q < 0.075; else if (bi === 6) ok = q < 0.028;
        if (!ok) continue; if (w.surf[i] > hi * 1.02 && q > 0.5) continue; if (near(x, y - 1.5 / s, 2 / s, 1 / s, G)) continue;
        const fr = w.riverOf[i] >= 0 && w.flow[i] > 6000 ? 0.4 : 1; if (h2(k, j * 3 + 1) > fr) continue; if (!clear(x, y, 9.5 / s * Math.min(1.5, K))) continue;
        out.push({ x, y, t: bi === 6 ? 11 : kd, v: (h2(k * 5, j * 9) * 6) | 0, W: 9 * K, h: 11 * K, q: 0.78 + 0.5 * h2(k * 9, j * 13) });
      } }
      yield;
      out.sort((a, b) => a.y - b.y || a.x - b.x);
      // index by rows of tiles
      const T = 256 / s, idx = new Map(); out.forEach((o, n) => { const k = Math.floor(o.y / T); if (!idx.has(k)) idx.set(k, []); idx.get(k).push(n); });
      return (S.levels[L] = { s, K, list: out, idx, T });
    }
    // read the outline of a mountain off the land itself
    function shape(S, o, s, W) {
      const N = 8, p = []; let lo = 1e9; for (let k = 0; k <= N; k++) { const x = o.x + (k / N - 0.5) * W * 1.25; let h = 0; for (let q = -1; q <= 1; q++) h = Math.max(h, S.hAt(x, o.y + q * W * 0.18)); p.push(h); if (h < lo) lo = h; }
      const pk = Math.max(S.w.surf[o.i], lo + 60); o.p = p.map((h, k) => { const u = Math.abs(k / N - 0.5) * 2, tri = 1 - Math.pow(u, 0.86); return clamp(lerp(tri, clamp((h - lo) / (pk - lo), 0, 1) * (1 - u * u * u), 0.42), 0, 1); }); o.p[0] = o.p[N] = 0; o.p[4] = 1;
      let best = 0, bh = -1e9; for (let k = -4; k <= 4; k++) { const a = k * 0.17, h = S.hAt(o.x + Math.sin(a) * W * 0.6, o.y + Math.cos(a) * W * 0.6); if (h > bh) { bh = h; best = a; } } o.spur = Math.sin(best) * 0.55 + 0.06;
    }

    /* ---- pen work ---- */
    function mountain(g, X, Y, o) {
      const W = o.W, H = o.h, N = 8, p = o.p, j = (k, a) => (h2(o.i, k) - 0.5) * a, px = [], py = [];
      for (let k = 0; k <= N; k++) { px.push(X + (k / N - 0.5) * W + j(k, W * 0.05)); py.push(Y - H * p[k] + (k && k < N ? j(k + 20, H * 0.07) : 0)); }
      const c = 4, fx = X + o.spur * W * 0.62, fy = Y + H * 0.05, lit = o.hot ? '#fbe3a8' : o.fire ? '#e9d9d2' : '#f6f1da', dark = o.hot ? '#c9905c' : o.fire ? '#7a6275' : '#8f97ba';
      g.beginPath(); g.moveTo(px[0], py[0]); for (let k = 1; k <= N; k++) g.lineTo(px[k], py[k]); g.quadraticCurveTo(X, Y + H * 0.1, px[0], py[0]); g.fillStyle = lit; g.fill();
      // the shaded face: right of the spur that runs down towards the reader
      const r1x = lerp(px[c], fx, 0.34) + j(31, W * 0.12), r1y = lerp(py[c], fy, 0.34), r2x = lerp(px[c], fx, 0.68) + j(32, W * 0.12), r2y = lerp(py[c], fy, 0.68);
      g.beginPath(); g.moveTo(px[c], py[c]); for (let k = c + 1; k <= N; k++) g.lineTo(px[k], py[k]); g.quadraticCurveTo((fx + px[N]) / 2, Y + H * 0.08, fx, fy); g.lineTo(r2x, r2y); g.lineTo(r1x, r1y); g.closePath(); g.fillStyle = dark; g.fill();
      if (o.snow) { // snow lies to a ragged line
        const q = o.snow; g.beginPath(); g.moveTo(px[c], py[c]); let n = 0; const a = [], b = []; for (let k = c - 1; k >= 0; k--) if (p[k] > 1 - q) a.push(k); for (let k = c + 1; k <= N; k++) if (p[k] > 1 - q) b.push(k);
        const lx = lerp(px[c], px[Math.max(0, c - 2)], q * 0.9), ly = lerp(py[c], Y, q * 0.62), rx = lerp(px[c], px[N], q * 0.62), ry = lerp(py[c], Y, q * 0.62);
        for (const k of b) g.lineTo(px[k], py[k]); g.lineTo(rx, ry); for (let k = 1; k < 5; k++) g.lineTo(lerp(rx, lx, k / 5), lerp(ry, ly, k / 5) + (k & 1 ? H * 0.13 : -H * 0.05)); g.lineTo(lx, ly); for (let k = a.length - 1; k >= 0; k--) g.lineTo(px[a[k]], py[a[k]]); g.closePath(); g.fillStyle = 'rgba(255,255,255,.93)'; g.fill();
      }
      const u = Math.max(0.55, W / 34); g.strokeStyle = INK; g.lineCap = 'round'; g.lineJoin = 'round';
      g.lineWidth = 0.62 * u; g.beginPath(); // shading strokes follow the fall of the slope
      const nH = W > 30 ? 7 : W > 20 ? 5 : 3; for (let k = 1; k <= nH; k++) { const t = k / (nH + 1), ax = lerp(px[c], px[N], t * 0.9), i0 = c + t * 0.9 * (N - c), i = Math.min(N - 1, i0 | 0), ay = lerp(py[i], py[i + 1], i0 - i), len = H * (0.34 + 0.3 * h2(o.i, k + 40)) * (1 - t * 0.55); g.moveTo(ax - W * 0.015, ay + H * 0.06); g.lineTo(ax - W * 0.05 + (fx - X) * 0.12 * t, ay + H * 0.06 + len); }
      if (W > 24) for (let k = 1; k <= 2; k++) { const t = 0.35 + k * 0.17, i = Math.max(0, Math.round(c - t * c)); g.moveTo(px[i] + W * 0.05, py[i] + H * 0.12); g.lineTo(px[i] + W * 0.02, py[i] + H * (0.3 + 0.06 * k)); }
      g.stroke();
      g.lineWidth = 0.75 * u; g.beginPath(); g.moveTo(px[c], py[c]); g.lineTo(r1x, r1y); g.lineTo(r2x, r2y); g.stroke();
      g.lineWidth = 0.95 * u; g.beginPath(); g.moveTo(px[0], py[0]); for (let k = 1; k <= c; k++) g.lineTo(px[k], py[k]); g.stroke();
      g.lineWidth = 1.45 * u; g.beginPath(); g.moveTo(px[c], py[c]); for (let k = c + 1; k <= N; k++) g.lineTo(px[k], py[k]); g.stroke();
      if (o.fire) { g.lineWidth = 0.9 * u; g.strokeStyle = '#d8432b'; g.beginPath(); g.moveTo(px[c] - W * 0.05, py[c]); g.lineTo(px[c] + W * 0.06, py[c] + 1); g.stroke(); }
    }
    function hill(g, X, Y, o, land) {
      const W = o.W, H = o.h, a = (h2(o.i, 1) - 0.5) * W * 0.2, u = Math.max(0.5, W / 26);
      g.beginPath(); g.moveTo(X - W / 2, Y); g.quadraticCurveTo(X - W * 0.2 + a, Y - H * 1.75, X + W / 2, Y); g.closePath(); g.fillStyle = o.hot ? 'rgba(246,222,158,.9)' : 'rgba(232,234,192,.85)'; g.fill();
      g.beginPath(); g.moveTo(X + W * 0.02 + a * 0.4, Y - H * 0.86); g.quadraticCurveTo(X + W * 0.3, Y - H * 0.75, X + W / 2, Y); g.lineTo(X + W * 0.12, Y); g.closePath(); g.fillStyle = o.hot ? 'rgba(201,144,92,.55)' : 'rgba(126,142,150,.5)'; g.fill();
      g.strokeStyle = INK; g.lineWidth = 0.8 * u; g.lineCap = 'round'; g.beginPath(); g.moveTo(X - W / 2, Y); g.quadraticCurveTo(X - W * 0.2 + a, Y - H * 1.75, X + W / 2, Y);
      for (let k = 0; k < 3; k++) { const t = 0.16 + k * 0.11; g.moveTo(X + W * t, Y - H * (0.62 - k * 0.17)); g.lineTo(X + W * (t + 0.02), Y - H * (0.3 - k * 0.1)); } g.stroke();
    }
    /* plants are small enough to stamp: a few hand-made variants of each, per scale */
    function stamps(S, K, dpr) {
      const key = K.toFixed(3) + '@' + dpr; S.stamps = S.stamps || {}; if (S.stamps[key]) return S.stamps[key];
      const B = 16 * K, c = S.make(Math.ceil(B * 6 * dpr), Math.ceil(B * 12 * dpr)), g = c.getContext('2d'); g.scale(dpr, dpr); g.lineJoin = g.lineCap = 'round';
      const at = (v, t) => [(v + 0.5) * B, (t + 0.82) * B], r = (v, t, k) => h2(v * 31 + t * 7, k);
      for (let v = 0; v < 6; v++) {
        { const [x, y] = at(v, 2), R = K * (2.7 + r(v, 2, 1) * 0.8), h = K * (3.6 + r(v, 2, 2)); g.strokeStyle = INK; g.lineWidth = 0.55 * K; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h * 0.7); g.stroke(); // broadleaf
          g.beginPath(); for (let k = 0; k <= 8; k++) { const a = k / 8 * TAU, q = R * (1 + (r(v, 2, k % 8 + 5) - 0.5) * 0.36); g[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y - h - Math.sin(a) * q * 0.92); } g.closePath(); g.fillStyle = v % 3 ? '#8fb65f' : '#a4c069'; g.fill(); g.save(); g.clip(); g.fillStyle = '#4d7f4a'; g.beginPath(); g.arc(x + R * 0.55, y - h + R * 0.42, R * 0.95, 0, TAU); g.fill(); g.restore(); g.lineWidth = 0.5 * K; g.stroke(); }
        { const [x, y] = at(v, 3), h = K * (6.6 + r(v, 3, 1) * 1.8), b = K * (1.9 + r(v, 3, 2) * 0.5); g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + b, y - K * 0.7); g.lineTo(x - b, y - K * 0.7); g.closePath(); g.fillStyle = '#7ba583'; g.fill(); g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + b, y - K * 0.7); g.lineTo(x + b * 0.05, y - K * 0.7); g.closePath(); g.fillStyle = '#33604f'; g.fill(); g.strokeStyle = INK; g.lineWidth = 0.5 * K; g.beginPath(); g.moveTo(x - b, y - K * 0.7); g.lineTo(x, y - h); g.lineTo(x + b, y - K * 0.7); g.moveTo(x, y); g.lineTo(x, y - K); g.stroke(); }
        { const [x, y] = at(v, 4), h = K * (5.4 + r(v, 4, 1) * 1.6); g.strokeStyle = INK; g.lineWidth = 0.6 * K; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + K * 0.5, y - h * 0.5, x + (r(v, 4, 2) - 0.5) * K, y - h); g.stroke(); const tx = x + (r(v, 4, 2) - 0.5) * K, ty = y - h; g.fillStyle = v & 1 ? '#3f8f5b' : '#5aa35f'; g.lineWidth = 0.45 * K; for (let k = 0; k < 5; k++) { const a = -0.3 - k * 0.62; g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx + Math.cos(a) * K * 2.2, ty + Math.sin(a) * K * 2.4 - K * 0.4, tx + Math.cos(a) * K * 3.3, ty + Math.sin(a) * K * 1.5 + K * 1.1); g.quadraticCurveTo(tx + Math.cos(a) * K * 1.6, ty + Math.sin(a) * K, tx, ty); g.fill(); g.stroke(); } }
        { const [x, y] = at(v, 5); g.strokeStyle = '#8a5f86'; g.lineWidth = 0.7 * K; g.beginPath(); for (let k = -1; k <= 1; k++) { g.moveTo(x + k * K * 1.1, y); g.lineTo(x + k * K * 1.7, y - K * (2.2 - Math.abs(k) * 0.6)); } g.stroke(); g.fillStyle = '#b07aa4'; for (let k = -1; k <= 1; k++) { g.beginPath(); g.arc(x + k * K * 1.7, y - K * (2.4 - Math.abs(k) * 0.6), K * 0.55, 0, TAU); g.fill(); } } // heather
        { const [x, y] = at(v, 6); g.strokeStyle = '#1f6472'; g.lineWidth = 0.6 * K; g.beginPath(); g.moveTo(x - K * 3.4, y); g.lineTo(x + K * 3.4, y); g.moveTo(x - K * 1.6, y + K * 1.4); g.lineTo(x + K * 2.4, y + K * 1.4); g.stroke(); g.strokeStyle = '#3d6b3c'; g.beginPath(); for (let k = -2; k <= 2; k++) { g.moveTo(x + k * K * 0.6, y); g.lineTo(x + k * K * 1.05, y - K * (3.1 - Math.abs(k) * 0.7)); } g.stroke(); }
        { const [x, y] = at(v, 7); g.strokeStyle = '#a08a2e'; g.lineWidth = 0.6 * K; g.beginPath(); for (let k = -1; k <= 1; k++) { g.moveTo(x + k * K * 0.4, y); g.lineTo(x + k * K * 1.3, y - K * (2.2 - Math.abs(k) * 0.7)); } g.stroke(); }
        { const [x, y] = at(v, 8), b = K * (3.2 + r(v, 8, 1) * 1.6); g.strokeStyle = '#b5762e'; g.lineWidth = 0.65 * K; g.beginPath(); g.moveTo(x - b, y); g.quadraticCurveTo(x - b * 0.1, y - K * 2.6, x + b * 0.35, y - K * 0.7); g.quadraticCurveTo(x + b * 0.7, y - K * 0.1, x + b, y - K * 0.1); g.stroke(); g.fillStyle = '#b5762e'; for (let k = 0; k < 4; k++) g.fillRect(x + b * (0.05 + k * 0.2), y - K * (0.2 + 0.4 * r(v, 8, k + 3)) + K * 0.6, 0.6 * K, 0.6 * K); }
        { const [x, y] = at(v, 9), R = K * (1.3 + r(v, 9, 1) * 0.6); g.fillStyle = '#9da653'; g.strokeStyle = INK; g.lineWidth = 0.42 * K; g.beginPath(); g.arc(x, y - R * 0.8, R, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#6d7f3e'; g.beginPath(); g.arc(x + R * 0.35, y - R * 0.6, R * 0.6, 0, TAU); g.fill(); }
        { const [x, y] = at(v, 10), R = K * (2.4 + r(v, 10, 1) * 0.8), h = K * 3.6; g.strokeStyle = INK; g.lineWidth = 0.55 * K; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h); g.moveTo(x, y - h * 0.6); g.lineTo(x + R * 0.6, y - h); g.stroke(); g.fillStyle = '#93a24a'; g.beginPath(); g.ellipse(x + K * 0.2, y - h - K * 0.5, R * 1.25, R * 0.5, 0, 0, TAU); g.fill(); g.lineWidth = 0.45 * K; g.stroke(); }
        { const [x, y] = at(v, 11); g.strokeStyle = '#7f9a4a'; g.lineWidth = 0.55 * K; g.beginPath(); for (let k = 0; k < 2; k++) { g.moveTo(x + (k - 0.5) * K, y); g.lineTo(x + (k - 0.5) * K * 1.8, y - K * 1.5); } g.stroke(); }
      }
      return (S.stamps[key] = { c, B, dpr });
    }

    /* a shore path for one tile; far chunks are cut to a chord */
    function shorePath(S0, box, depth, X, Y, s) {
      const P = new Path2D();
      for (const S of S0) {
        let first = true;
        for (const c of S.chunks) {
          const see = c.x1 > box.x0 && c.x0 < box.x1 && c.y1 > box.y0 && c.y0 < box.y1;
          if (!see) { const i = c.a, k = c.b % S.n; if (first) { P.moveTo((S.p[2 * i] - X) * s, (S.p[2 * i + 1] - Y) * s); first = false; } P.lineTo((S.p[2 * k] - X) * s, (S.p[2 * k + 1] - Y) * s); continue; }
          const q = detail(S, c, depth); if (first) { P.moveTo((q[0] - X) * s, (q[1] - Y) * s); first = false; } for (let i = 2; i < q.length; i += 2) P.lineTo((q[i] - X) * s, (q[i + 1] - Y) * s);
        }
        P.closePath();
      }
      return P;
    }
    function shoreNear(S0, box, depth, X, Y, s) { // only the visible chunks, as open lines
      const P = new Path2D(); let any = false;
      for (const S of S0) { let on = false; for (const c of S.chunks) { if (!(c.x1 > box.x0 && c.x0 < box.x1 && c.y1 > box.y0 && c.y0 < box.y1)) { on = false; continue; } any = true; const q = detail(S, c, depth); if (!on) P.moveTo((q[0] - X) * s, (q[1] - Y) * s); on = true; for (let i = 2; i < q.length; i += 2) P.lineTo((q[i] - X) * s, (q[i + 1] - Y) * s); } }
      return any ? P : null;
    }
    const depthFor = (s) => clamp(Math.round(Math.log2(s * 5.6 / 3.2)) + 1, 1, 5);

    /* ---- one tile ---- */
    function drawTile(S, g, L, tx, ty, size, dpr, aux) {
      const w = S.w, m = w.mesh, s = Math.pow(2, L / 2), X = tx * size / s, Y = ty * size / s, span = size / s, dep = depthFor(s), pad = 46 / s, box = { x0: X - pad, y0: Y - pad, x1: X + span + pad, y1: Y + span + pad };
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.fillStyle = `rgb(${SEA})`; g.fillRect(0, 0, size, size);
      g.drawImage(S.sea, -X * s, -Y * s, m.W * s, m.H * s);
      waves(S, g, L, s, X, Y, size);
      /* water lining: parallel lines that open out and fade as they leave the shore */
      const near = shoreNear(S.coast, box, dep, X, Y, s);
      if (near) {
        const a = aux.getContext('2d'); a.setTransform(dpr, 0, 0, dpr, 0, 0); a.globalCompositeOperation = 'source-over'; a.clearRect(0, 0, size, size); a.lineJoin = a.lineCap = 'round';
        const D = [2.6, 5.6, 9.2, 13.4, 18.2, 23.6, 29.6], k = Math.min(1.25, Math.max(0.72, Math.pow(s, 0.2)));
        for (let q = D.length - 1; q >= 0; q--) { const d = D[q] * k, lw = lerp(1.05, 0.55, q / 6); a.globalCompositeOperation = 'source-over'; a.strokeStyle = `rgba(${LINE},${lerp(0.95, 0.16, q / 6)})`; a.lineWidth = 2 * d + lw; a.stroke(near); a.globalCompositeOperation = 'destination-out'; a.strokeStyle = '#000'; a.lineWidth = 2 * d - lw; a.stroke(near); }
        g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(aux, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      /* land */
      const inBox = (o) => o.x1 > box.x0 && o.x0 < box.x1 && o.y1 > box.y0 && o.y0 < box.y1;
      const land = shorePath(S.coast, box, dep, X, Y, s);
      g.save(); g.clip(land); g.fillStyle = '#dde5ac'; g.fillRect(0, 0, size, size); g.drawImage(S.wash, -X * s, -Y * s, m.W * s, m.H * s); g.restore();
      if (near) { g.lineJoin = g.lineCap = 'round'; g.strokeStyle = INK; g.save(); g.translate(0.5, 0.6); g.lineWidth = 1.25; g.stroke(near); g.restore(); g.lineWidth = 0.9; g.stroke(near); }
      /* rivers: ink banks, then water laid over them, so a mouth opens into the sea */
      const T1 = 980 * Math.pow(clamp(1.7 / s, 0.1, 12), 1.35), lines = [];
      for (const v of S.rivers) { if (v.max < T1 || !inBox(v)) continue; const q = curve(v.q, Math.min(3, dep), v.id * 977); lines.push(q); }
      const width = (f) => clamp(0.34 + 0.0072 * Math.sqrt(Math.max(0, f - T1 * 0.4)) * Math.pow(s, 0.42), 0.35, 9);
      const pass = (extra, col, cut) => { g.strokeStyle = col; g.lineCap = 'round'; for (const q of lines) { let i = 0; while (i < q.length - 1) { const w0 = width(q[i][2]); let e = i + 1; while (e < q.length - 1 && e - i < 14 && Math.abs(width(q[e][2]) - w0) < 0.28) e++; if (q[i][2] > T1 * 0.35 && (!cut || w0 > cut)) { g.lineWidth = Math.max(0.3, w0 + extra); g.beginPath(); g.moveTo((q[i][0] - X) * s, (q[i][1] - Y) * s); for (let k = i + 1; k <= e; k++) g.lineTo((q[k][0] - X) * s, (q[k][1] - Y) * s); g.stroke(); } i = e; } } };
      g.save(); g.clip(land); pass(0.95, '#164763', 0); g.restore(); pass(-0.35, '#62aebb', 1.15);
      /* lakes */
      for (const L2 of S.lakes) { const sh = L2.shores.filter((q) => q.chunks.some(inBox)); if (!sh.length) continue; const P = shorePath(sh, box, dep, X, Y, s); g.save(); g.clip(P, 'evenodd'); g.fillStyle = L2.lake.closed ? '#9cc7bd' : '#5fabb6'; g.fillRect(0, 0, size, size); g.lineJoin = 'round'; for (const [d, al] of [[9, 0.35], [5.2, 0.6], [2.2, 0.9]]) { g.strokeStyle = `rgba(${LINE},${al})`; g.lineWidth = 2 * d + 0.8; g.stroke(P); g.strokeStyle = L2.lake.closed ? '#9cc7bd' : '#5fabb6'; g.lineWidth = 2 * d - 0.8; g.stroke(P); } g.restore(); g.strokeStyle = INK; g.lineWidth = 0.95; g.stroke(P); }
      /* symbols, from the back of the scene to the front */
      const V = level(S, L), st = stamps(S, V.K, dpr), r0 = Math.floor((Y - 6 / s) / V.T), r1 = Math.floor((Y + span + 60 * V.K / s) / V.T);
      for (let r = r0; r <= r1; r++) for (const n of V.idx.get(r) || []) {
        const o = V.list[n], px = (o.x - X) * s, py = (o.y - Y) * s; if (px < -o.W || px > size + o.W || py < -4 || py > size + o.h + 8) continue;
        if (o.t === 0) mountain(g, px, py + o.h * 0.42, o); else if (o.t === 1) hill(g, px, py + o.h * 0.4, o); else g.drawImage(st.c, o.v * st.B * dpr, o.t * st.B * dpr, st.B * dpr, st.B * dpr, px - st.B * o.q / 2, py - st.B * o.q * 0.82, st.B * o.q, st.B * o.q);
      }
    }
    /* little waves on open water, the poster-painter's way */
    function waves(S, g, L, s, X, Y, size) {
      const w = S.w, m = w.mesh, gx = 46, gy = 21, i0 = Math.floor(X * s / gx) - 1, i1 = Math.floor((X * s + size) / gx) + 1, j0 = Math.floor(Y * s / gy) - 1, j1 = Math.floor((Y * s + size) / gy) + 1, K = 1;
      g.strokeStyle = `rgba(${LINE},.34)`; g.lineWidth = 0.9; g.lineCap = 'round'; g.beginPath();
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const q = h2(i + 911, j * 3 + L * 71); if (q > 0.3) continue; const px = (i + 0.5 + (h2(i, j) - 0.5) * 0.7) * gx, py = (j + 0.5 + (h2(i + 5, j) - 0.5) * 0.7) * gy, wx = px / s, wy = py / s;
        if (wx > 3 && wy > 3 && wx < m.W - 3 && wy < m.H - 3) { const t = S.g.T[((wy * S.g.R) | 0) * S.g.W + ((wx * S.g.R) | 0)]; if (t >= 0 && (!w.sea[m.tri[t]] || w.shore[m.tri[t]] * s < 40)) continue; }
        const x = px - X * s, y = py - Y * s, n = 2 + ((q * 97) | 0) % 2; for (let k = 0; k < n; k++) { g.moveTo(x + k * 6.5 * K, y); g.quadraticCurveTo(x + (k * 6.5 + 1.6) * K, y - 3.4 * K, x + (k * 6.5 + 4.2) * K, y - 2.4 * K); g.quadraticCurveTo(x + (k * 6.5 + 5.6) * K, y - 1.2 * K, x + (k * 6.5 + 4.1) * K, y - 0.8 * K); }
      }
      g.stroke();
    }

    A.art = { INK, SEA, HUES, outline, nx, pv, run, prepare, drawTile, level, levelSteps, rasterMap, heights, formingPicture, shorePath, depthFor, relax };
  };
  (root.ATLAS_PARTS = root.ATLAS_PARTS || []).push(factory);
  factory(root.ATLAS = root.ATLAS || {});
  if (typeof module !== 'undefined') module.exports = root.ATLAS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
