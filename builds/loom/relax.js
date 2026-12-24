/* How the threads settle. The drawdown says only over or under; this works out
   where each thread lies: how high it rides, how far it slides sideways, how
   much it spreads. Threads are pulled straight by tension and pushed apart
   where they cross. Nothing here knows the name of any weave, so ridges,
   pits, holes and waves come only from the draft.

   Lengths are in widths of the space one warp thread has. */
(function (root) {
  'use strict';
  const mod = (a, n) => ((a % n) + n) % n;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  /* Smallest block that repeats, counting thread thickness too. */
  function structureRepeat(c, warpThick, weftThick) {
    const { w, h, up } = c;
    const fits = (n, N, same) => { if (N % n) return false; for (let i = n; i < N; i++) if (!same(i, i - n)) return false; return true; };
    const col = (a, b) => { if (warpThick[a] !== warpThick[b]) return false; for (let p = 0; p < h; p++) if (up[p * w + a] !== up[p * w + b]) return false; return true; };
    const row = (a, b) => { if (weftThick[a] !== weftThick[b]) return false; for (let e = 0; e < w; e++) if (up[a * w + e] !== up[b * w + e]) return false; return true; };
    let sw = w, sh = h;
    for (let n = 1; n < w; n++) if (fits(n, w, col)) { sw = n; break; }
    for (let n = 1; n < h; n++) if (fits(n, h, row)) { sh = n; break; }
    return { sw, sh };
  }

  /* c: {w,h,up}; o: {warpThick, weftThick, set, wash 0..1, wrapX, wrapY, from}
     level: false keeps heights as they are, for a strip that joins others.
     Returns typed arrays of 4 numbers for each crossing.
       warp: sideways shift, height, spread, slope
       weft: same for the weft
       field: smooth shift x, smooth shift y, height of the cloth, hollow */
  function settle(c, o) {
    const { w, h, up } = c, N = w * h;
    const wrapX = o.wrapX !== false, wrapY = o.wrapY !== false;
    const set = o.set, wash = o.wash == null ? 1 : o.wash;
    const X = i => wrapX ? (i < 0 ? i + w : i >= w ? i - w : i) : (i < 0 ? 0 : i >= w ? w - 1 : i);
    const Y = i => wrapY ? (i < 0 ? i + h : i >= h ? i - h : i) : (i < 0 ? 0 : i >= h ? h - 1 : i);
    const xl = new Int32Array(w), xr = new Int32Array(w), yd = new Int32Array(h), yu = new Int32Array(h);
    for (let e = 0; e < w; e++) { xl[e] = X(e - 1); xr[e] = X(e + 1); }
    for (let p = 0; p < h; p++) { yd[p] = Y(p - 1) * w; yu[p] = Y(p + 1) * w; }

    // room, half width and half height of each thread
    const sx = Float32Array.from(o.warpThick), sy = Float32Array.from(o.weftThick, t => t * set.rowGap);
    const hwW = Float32Array.from(o.warpThick, t => 0.48 * set.warpWide * t), hwF = Float32Array.from(o.weftThick, t => 0.48 * set.weftWide * t);
    // packed threads are flattened by their neighbours
    const flat = v => v < 0.5 ? v * 0.62 : 0.31 * Math.sqrt(v / 0.5), hrW = hwW.map(flat), hrF = hwF.map(flat);
    const meanSy = sy.reduce((a, b) => a + b, 0) / h, meanSx = sx.reduce((a, b) => a + b, 0) / w;

    /* float lengths at each crossing, for warp and weft */
    const LW = new Float32Array(N), LF = new Float32Array(N), midW = new Float32Array(N), midF = new Float32Array(N);
    const runs = (n, wrap, at, put) => {
      let s = 0;
      if (wrap) { s = -1; for (let i = 0; i < n; i++) if (up[at(i)] !== up[at(i ? i - 1 : n - 1)]) { s = i; break; } if (s < 0) { for (let i = 0; i < n; i++) put(at(i), 24, 0.5); return; } }
      let i = 0;
      while (i < n) {
        const v = up[at((s + i) % n)]; let L = 1;
        while (i + L < n && up[at((s + i + L) % n)] === v) L++;
        for (let k = 0; k < L; k++) put(at((s + i + k) % n), L, (k + 0.5) / L);
        i += L;
      }
    };
    for (let e = 0; e < w; e++) runs(h, wrapY, p => p * w + e, (i, L, t) => { LW[i] = L; midW[i] = Math.sin(Math.PI * t); });
    for (let p = 0; p < h; p++) runs(w, wrapX, e => p * w + e, (i, L, t) => { LF[i] = L; midF[i] = Math.sin(Math.PI * t); });

    /* --- heights --- */
    let zw = new Float32Array(N), zf = new Float32Array(N), tw = new Float32Array(N), tf = new Float32Array(N);
    // a thread bends less easily the closer its crossings are
    const easyW = new Float32Array(h), easyF = new Float32Array(w);
    for (let p = 0; p < h; p++) easyW[p] = Math.pow(sy[p] * 0.5 + meanSy * 0.5, 1.6) / Math.pow(set.warpWide, 0.7);
    for (let e = 0; e < w; e++) easyF[e] = Math.pow(sx[e] * 0.5 + meanSx * 0.5, 1.6) / Math.pow(set.weftWide, 0.7);
    for (let i = 0; i < N; i++) { const s = up[i] ? 1 : -1; zw[i] = s * 0.2; zf[i] = -s * 0.2; }
    const rounds = o.rounds || 46;
    for (let it = 0; it < rounds; it++) {
      const pull = it < rounds * 0.75 ? 0.42 : 0.12;
      for (let p = 0; p < h; p++) {
        const r = p * w, a = yd[p], b = yu[p];
        for (let e = 0; e < w; e++) {
          const i = r + e;
          tw[i] = zw[i] + pull * ((zw[a + e] + zw[b + e]) * 0.5 - zw[i]);
          tf[i] = zf[i] + pull * ((zf[r + xl[e]] + zf[r + xr[e]]) * 0.5 - zf[i]);
        }
      }
      for (let p = 0; p < h; p++) for (let e = 0; e < w; e++) {
        const i = p * w + e, s = up[i] ? 1 : -1, need = (hrW[e] + hrF[p]) * 0.94, gap = need - s * (tw[i] - tf[i]);
        if (gap > 0) { const k = easyW[p] / (easyW[p] + easyF[e]); tw[i] += s * gap * k; tf[i] -= s * gap * (1 - k); }
        else { tw[i] += s * gap * 0.06; tf[i] -= s * gap * 0.06; }   // slack is taken up slowly
      }
      let t = zw; zw = tw; tw = t; t = zf; zf = tf; tf = t;
    }

    /* --- the lie of the whole cloth: where both threads ride high it swells --- */
    const M = new Float32Array(N), B = new Float32Array(N);
    let mean = 0;
    for (let i = 0; i < N; i++) { M[i] = (zw[i] + zf[i]) * 0.5; mean += M[i]; }
    mean = o.level === false ? 0 : mean / N;
    for (let i = 0; i < N; i++) M[i] -= mean;
    blur(M, B, 2);
    const amp = 1 + 2.4 * wash;
    const lift = Float32Array.from(M, v => softClamp(v * amp, 1.6));

    /* --- sideways: floats draw in, crossings push apart --- */
    // threads slide more easily where there is room between them
    const room = 1 + 2.6 * clamp(1 - (set.warpWide + set.weftWide / set.rowGap) / 2, 0, 0.4);
    const A = 0.36 * (0.35 + 0.65 * wash) * room;
    let xw = new Float32Array(N), yf = new Float32Array(N), t1 = new Float32Array(N);
    const wantX = new Float32Array(N), wantY = new Float32Array(N);
    for (let p = 0; p < h; p++) for (let e = 0; e < w; e++) {
      const i = p * w + e, j = p * w + xr[e], k = yu[p] + e;
      wantX[i] = up[i] !== up[j] ? 1 : -0.14 * Math.min(LF[i], 9);
      wantY[i] = up[i] !== up[k] ? 1 : -0.14 * Math.min(LW[i], 9);
    }
    const even = Math.min(meanSx, meanSy * 1.4), even2 = Math.min(meanSy, meanSx * 1.4);
    for (let it = 0; it < 60; it++) {
      // push neighbours towards the gap they want
      t1.fill(0);
      for (let p = 0; p < h; p++) for (let e = 0; e < w; e++) {
        const i = p * w + e, j = p * w + xr[e]; if (!wrapX && e === w - 1) continue;
        const err = (xw[j] - xw[i]) - wantX[i] * A * even; t1[i] += err * 0.24; t1[j] -= err * 0.24;
      }
      for (let i = 0; i < N; i++) xw[i] += t1[i];
      for (let p = 0; p < h; p++) { const a = yd[p], b = yu[p], r = p * w; for (let e = 0; e < w; e++) t1[r + e] = (xw[r + e] * 0.5 + (xw[a + e] + xw[b + e]) * 0.25) * 0.992; }
      { const t = xw; xw = t1; t1 = t; }
      t1.fill(0);
      for (let p = 0; p < h; p++) { if (!wrapY && p === h - 1) continue; const b = yu[p], r = p * w; for (let e = 0; e < w; e++) { const err = (yf[b + e] - yf[r + e]) - wantY[r + e] * A * even2; t1[r + e] += err * 0.24; t1[b + e] -= err * 0.24; } }
      for (let i = 0; i < N; i++) yf[i] += t1[i];
      for (let p = 0; p < h; p++) { const r = p * w; for (let e = 0; e < w; e++) t1[r + e] = (yf[r + e] * 0.5 + (yf[r + xl[e]] + yf[r + xr[e]]) * 0.25) * 0.992; }
      { const t = yf; yf = t1; t1 = t; }
    }
    if (o.level !== false) { removeMean(xw); removeMean(yf); }

    // split each shift into a smooth part, which bends the whole cloth, and what is left
    const fx = Float32Array.from(xw), fy = Float32Array.from(yf);
    blur(fx, B, 2); blur(fy, B, 2);
    const warp = new Float32Array(N * 4), weft = new Float32Array(N * 4), field = new Float32Array(N * 4);
    const hollow = Float32Array.from(lift); blur(hollow, B, 5);
    for (let p = 0; p < h; p++) for (let e = 0; e < w; e++) {
      const i = p * w + e, q = i * 4, lx = 0.42 * sx[e], ly = 0.42 * sy[p];
      const smX = clamp(fx[i], -1.7, 1.7), smY = clamp(fy[i], -1.7, 1.7);
      const bw = Math.min(LW[i] - 1, 5) / 5 * midW[i], bf = Math.min(LF[i] - 1, 5) / 5 * midF[i];
      const s = up[i] ? 1 : -1;
      warp[q] = clamp(xw[i] - smX, -lx, lx);
      warp[q + 1] = zw[i] - mean + s * bw * 0.14 * hrW[e];
      warp[q + 2] = 0.94 + 0.13 * bw;
      weft[q] = clamp(yf[i] - smY, -ly, ly);
      weft[q + 1] = zf[i] - mean - s * bf * 0.14 * hrF[p];
      weft[q + 2] = 0.94 + 0.13 * bf;
      field[q] = smX; field[q + 1] = smY; field[q + 2] = lift[i]; field[q + 3] = lift[i] - hollow[i];
    }
    // slope of each thread at each crossing, so that it can be drawn as one smooth curve
    for (let p = 0; p < h; p++) for (let e = 0; e < w; e++) {
      const i = p * w + e, a = yd[p] + e, b = yu[p] + e, l = p * w + xl[e], r = p * w + xr[e];
      warp[i * 4 + 3] = slope(warp[a * 4 + 1], warp[i * 4 + 1], warp[b * 4 + 1], (sy[p] + sy[(yd[p] / w)]) / 2, (sy[p] + sy[(yu[p] / w)]) / 2);
      weft[i * 4 + 3] = slope(weft[l * 4 + 1], weft[i * 4 + 1], weft[r * 4 + 1], (sx[e] + sx[xl[e]]) / 2, (sx[e] + sx[xr[e]]) / 2);
    }
    return { w, h, warp, weft, field, sx, sy, hwW, hwF, hrW, hrF, wrapX, wrapY, tileX: sum(sx), tileY: sum(sy) };

    function blur(a, tmp, times) {
      for (let n = 0; n < times; n++) {
        for (let p = 0; p < h; p++) { const r = p * w; for (let e = 0; e < w; e++) tmp[r + e] = a[r + e] * 0.5 + (a[r + xl[e]] + a[r + xr[e]]) * 0.25; }
        for (let p = 0; p < h; p++) { const r = p * w, d = yd[p], u = yu[p]; for (let e = 0; e < w; e++) a[r + e] = tmp[r + e] * 0.5 + (tmp[d + e] + tmp[u + e]) * 0.25; }
      }
    }
    function removeMean(a) { let m = 0; for (let i = 0; i < N; i++) m += a[i]; m /= N; for (let i = 0; i < N; i++) a[i] -= m; }
  }
  /* Slope through the neighbours, a little eased. */
  function slope(a, b, c, d1, d2) { return 0.86 * (((b - a) / d1) * d2 + ((c - b) / d2) * d1) / (d1 + d2); }
  const sum = a => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s; };
  const softClamp = (v, m) => m * Math.tanh(v / m);

  /* Which thread is seen at a point, worked out the slow way on the CPU. Used
     for the simple picture when there is no WebGL, and by the tests. */
  function topAt(g, x, y, side) {
    const W = g.w, H = g.h, tx = Math.floor(x / g.tileX), ty = Math.floor(y / g.tileY);
    let qx = x - tx * g.tileX, qy = y - ty * g.tileY;
    if (!g.cx) { g.cx = centres(g.sx); g.cy = centres(g.sy); }
    const find = (c, s, v) => { let a = 0, b = c.length - 1; while (a < b) { const m = (a + b) >> 1; if (v > c[m] + s[m] * 0.5) a = m + 1; else b = m; } return a; };
    for (let k = 0; k < 2; k++) {
      const X = x - tx * g.tileX, Y0 = y - ty * g.tileY;
      const f = bilinear(g, qx, qy); qx = X - f[0]; qy = Y0 - f[1];
    }
    const ex = find(g.cx, g.sx, mod(qx, g.tileX)) + Math.floor(qx / g.tileX) * W, py = find(g.cy, g.sy, mod(qy, g.tileY)) + Math.floor(qy / g.tileY) * H;
    const cX = i => g.cx[mod(i, W)] + Math.floor(i / W) * g.tileX, cY = i => g.cy[mod(i, H)] + Math.floor(i / H) * g.tileY;
    let best = -1e9, hit = null;
    const p0 = qy < cY(py) ? py - 1 : py, e0 = qx < cX(ex) ? ex - 1 : ex;
    const sm = t => t * t * (3 - 2 * t), tyy = sm(clamp((qy - cY(p0)) / (cY(p0 + 1) - cY(p0)), 0, 1)), txx = sm(clamp((qx - cX(e0)) / (cX(e0 + 1) - cX(e0)), 0, 1));
    for (let j = -1; j <= 1; j++) {
      const e = ex + j, em = mod(e, W), a = (mod(p0, H) * W + em) * 4, b = (mod(p0 + 1, H) * W + em) * 4, m = k => g.warp[a + k] * (1 - tyy) + g.warp[b + k] * tyy;
      const u = (qx - cX(e) - m(0)) / (g.hwW[em] * m(2));
      if (Math.abs(u) < 1) { const hgt = side * m(1) + g.hrW[em] * Math.sqrt(1 - u * u); if (hgt > best) { best = hgt; hit = { kind: 'warp', thread: em, rep: Math.floor(e / W) + tx, u, h: hgt }; } }
    }
    for (let j = -1; j <= 1; j++) {
      const p = py + j, pm = mod(p, H), a = (pm * W + mod(e0, W)) * 4, b = (pm * W + mod(e0 + 1, W)) * 4, m = k => g.weft[a + k] * (1 - txx) + g.weft[b + k] * txx;
      const u = (qy - cY(p) - m(0)) / (g.hwF[pm] * m(2));
      if (Math.abs(u) < 1) { const hgt = side * m(1) + g.hrF[pm] * Math.sqrt(1 - u * u); if (hgt > best) { best = hgt; hit = { kind: 'weft', thread: pm, rep: Math.floor(p / H) + ty, u, h: hgt }; } }
    }
    return hit;
  }
  function centres(s) { const c = new Float64Array(s.length); let a = 0; for (let i = 0; i < s.length; i++) { c[i] = a + s[i] / 2; a += s[i]; } return c; }
  function bilinear(g, x, y) {
    const fx = mod(x, g.tileX) / g.tileX * g.w - 0.5, fy = mod(y, g.tileY) / g.tileY * g.h - 0.5;
    const x0 = Math.floor(fx), y0 = Math.floor(fy), a = fx - x0, b = fy - y0, f = g.field;
    const at = (i, j, k) => f[(mod(j, g.h) * g.w + mod(i, g.w)) * 4 + k];
    return [0, 1].map(k => (at(x0, y0, k) * (1 - a) + at(x0 + 1, y0, k) * a) * (1 - b) + (at(x0, y0 + 1, k) * (1 - a) + at(x0 + 1, y0 + 1, k) * a) * b);
  }

  /* How much of a side is warp, weft, or open space. */
  function faceShare(g, side, n) {
    n = n || 4; let a = 0, b = 0, o = 0;
    for (let j = 0; j < g.h * n; j++) for (let i = 0; i < g.w * n; i++) {
      const t = topAt(g, (i + 0.5) / (g.w * n) * g.tileX, (j + 0.5) / (g.h * n) * g.tileY, side || 1);
      if (!t) o++; else if (t.kind === 'warp') a++; else b++;
    }
    const s = a + b + o; return { warp: a / s, weft: b / s, open: o / s };
  }

  const api = { settle, structureRepeat, topAt, faceShare, centres };
  root.Relax = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
