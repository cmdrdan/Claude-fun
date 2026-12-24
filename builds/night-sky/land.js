/* The hill you stand on and the country round it. Invented, but the same every time for the same place:
   the shapes come from the place's name. Heights are in degrees above the true horizon, all the way round. */
(function (root) {
  'use strict';
  const W = 4096;
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function random(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // smooth noise that joins up after a full turn; n is bumps per turn
  function wave(rnd, n) {
    const v = new Float32Array(n); for (let i = 0; i < n; i++) v[i] = rnd() * 2 - 1;
    return (x) => { const p = x * n, i = Math.floor(p), f = p - i, u = f * f * f * (f * (f * 6 - 15) + 10); return v[((i % n) + n) % n] * (1 - u) + v[(((i + 1) % n) + n) % n] * u; };
  }
  function hills(rnd, first, octaves, gain, ridged) {
    const w = []; for (let o = 0; o < octaves; o++) w.push(wave(rnd, Math.round(first * Math.pow(2.07, o))));
    return (x) => { let a = 1, s = 0, t = 0; for (const f of w) { const v = f(x); s += a * (ridged ? 1 - 2 * Math.abs(v) : v); t += a; a *= gain; } return s / t; };
  }

  // kinds of country: how high each line of hills stands, what grows there, colours in daylight (linear light)
  const KIND = {
    green: { far: [0.55, 0.65, 7, 0.42, false], mid: [0.15, 0.75, 9, 0.45, false], near: [-0.55, 0.6, 11, 0.4, false], trees: ['round', 'round', 'tall'], woods: 0.34, grass: [0.075, 0.125, 0.028], field: [[0.12, 0.17, 0.045], [0.20, 0.19, 0.075], [0.085, 0.14, 0.035]], wood: [0.028, 0.052, 0.018], rock: [0.10, 0.12, 0.10] },
    fir: { far: [1.7, 2.3, 7, 0.5, true], mid: [0.5, 1.15, 9, 0.48, false], near: [-0.45, 0.75, 11, 0.45, false], trees: ['fir', 'fir', 'round'], woods: 0.7, grass: [0.07, 0.10, 0.030], field: [[0.09, 0.12, 0.04], [0.13, 0.13, 0.06], [0.05, 0.08, 0.03]], wood: [0.016, 0.034, 0.018], rock: [0.13, 0.14, 0.15] },
    palm: { far: [1.0, 1.7, 6, 0.4, false], mid: [0.4, 1.0, 10, 0.45, false], near: [-0.5, 0.65, 12, 0.45, false], trees: ['palm', 'palm', 'round'], woods: 0.66, grass: [0.065, 0.135, 0.025], field: [[0.09, 0.16, 0.035], [0.14, 0.18, 0.05], [0.06, 0.12, 0.03]], wood: [0.018, 0.050, 0.014], rock: [0.08, 0.11, 0.08] },
    dry: { far: [0.9, 1.4, 7, 0.46, true], mid: [0.25, 0.9, 9, 0.45, false], near: [-0.5, 0.6, 10, 0.42, false], trees: ['pine', 'cypress', 'round'], woods: 0.16, grass: [0.19, 0.155, 0.065], field: [[0.24, 0.19, 0.09], [0.17, 0.16, 0.07], [0.28, 0.22, 0.12]], wood: [0.040, 0.055, 0.025], rock: [0.17, 0.14, 0.11] },
    desert: { far: [0.8, 1.6, 6, 0.4, true], mid: [0.1, 0.8, 8, 0.3, false], near: [-0.75, 0.55, 7, 0.22, false], trees: ['palm', 'thorn', 'thorn'], woods: 0.02, grass: [0.30, 0.215, 0.115], field: [[0.34, 0.25, 0.14], [0.31, 0.22, 0.12], [0.37, 0.27, 0.16]], wood: [0.06, 0.07, 0.03], rock: [0.24, 0.16, 0.11] },
    ice: { far: [1.6, 2.2, 7, 0.52, true], mid: [0.5, 1.1, 8, 0.45, true], near: [-0.7, 0.55, 8, 0.3, false], trees: [], woods: 0, grass: [0.62, 0.66, 0.72], field: [[0.66, 0.70, 0.76], [0.60, 0.65, 0.72], [0.70, 0.73, 0.78]], wood: [0.12, 0.13, 0.15], rock: [0.20, 0.20, 0.22] }
  };

  // the same northern country in its short summer: moss and stone, snow only on the heights
  const THAW = Object.assign({}, KIND.ice, { grass: [0.095, 0.115, 0.042], field: [[0.12, 0.13, 0.055], [0.15, 0.14, 0.075], [0.10, 0.12, 0.05]], wood: [0.055, 0.065, 0.032], rock: [0.13, 0.13, 0.14] });

  const WHITE = Object.assign({}, KIND.fir, { grass: [0.52, 0.56, 0.62], field: [[0.56, 0.60, 0.66], [0.50, 0.55, 0.62], [0.60, 0.63, 0.68]] });   // fir country under snow

  function build(place) {
    const seed = hash(place.name + place.land), rnd = random(seed), K = KIND[place.land] || KIND.green;
    const line = (o, oct) => { const f = hills(rnd, o[2], oct, o[3], o[4]); return (x) => o[0] + o[1] * f(x); };
    const far = line(K.far, 6), mid = line(K.mid, 5), near = line(K.near, 4), wood = hills(rnd, 22, 3, 0.6, false), tuft = hills(rnd, 420, 3, 0.8, false), hillA = wave(rnd, 3), hillB = wave(rnd, 7), hillC = hills(rnd, 60, 4, 0.55, false);
    const H = new Float32Array(W * 4), woodAt = new Float32Array(W);
    for (let i = 0; i < W; i++) {
      const x = i / W, w = Math.max(0, Math.min(1, (wood(x) - (0.35 - K.woods)) * 4));
      let f = Math.max(0.12, far(x)), m = Math.max(0, mid(x)), n = near(x);
      if (place.land === 'desert') { const q = Math.round(f / 0.55) * 0.55; f = f * 0.35 + q * 0.65; }
      const fuzz = Math.abs(tuft(x));
      n += w * (0.10 + 0.34 * fuzz); m += w * 0.10 * (0.4 + fuzz);
      H[i * 4] = f; H[i * 4 + 1] = m; H[i * 4 + 2] = n; woodAt[i] = w;
      H[i * 4 + 3] = -5.4 + 1.1 * hillA(x) + 0.5 * hillB(x) + 0.12 * hillC(x);
    }
    const at = (layer, az) => { const p = ((az / (2 * Math.PI)) % 1 + 1) % 1 * W, i = p | 0, f = p - i; return H[i * 4 + layer] * (1 - f) + H[((i + 1) % W) * 4 + layer] * f; };
    // the top of everything solid except trees
    const skyline = (az) => Math.max(at(0, az), at(1, az), at(2, az), at(3, az));

    // trees on the near hill. The largest stands a little to one side of the direction the planets take.
    const side = place.lat >= 0 ? Math.PI : 0, trees = [], kinds = K.trees;
    const put = (az, tall, kind) => { trees.push({ az, tall, kind, flip: rnd() < 0.5, look: (rnd() * 3) | 0, base: at(3, az) - 0.25 - tall * 0.012 }); };
    if (kinds.length) {
      put(side + (rnd() < 0.5 ? -1 : 1) * (0.62 + rnd() * 0.1), 15 + rnd() * 3, kinds[0]);
      put(side + Math.PI * (0.92 + rnd() * 0.16), 11 + rnd() * 3, kinds[1]);
      const n = place.land === 'desert' ? 5 : 13;
      for (let i = 0; i < n; i++) { const a = rnd() * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a - side), Math.cos(a - side))) < 0.42) continue; put(a, 3 + rnd() * rnd() * 7, kinds[(rnd() * kinds.length) | 0]); }
    }
    // the town in the valley: a direction, and lights scattered around it
    const townAz = side + (rnd() < 0.5 ? -1 : 1) * (0.35 + rnd() * 0.5), lights = [];
    for (let i = 0; i < 700; i++) {
      const lone = i % 9 === 0, g = Math.sqrt(-2 * Math.log(rnd() + 1e-6)) * Math.cos(6.283 * rnd());
      const az = lone ? rnd() * Math.PI * 2 : townAz + g * (0.05 + 0.0007 * i), alt = -0.35 - 2.4 * Math.pow(rnd(), 1.6), k = rnd();
      lights.push({ az, alt: Math.min(alt, at(2, az) - 0.08), size: 0.5 + rnd() * 0.8, warm: rnd(), off: k < 0.28 ? 99 : 21.3 + rnd() * 3.6, on: 5.2 + rnd() * 2.2, start: rnd() });
    }
    return { place, kind: K, land: place.land, heights: H, width: W, at, skyline, trees, townAz, lights, seed };
  }

  // ---------- trees, painted once each on a small canvas. Red: light and shade. Alpha: shape. ----------
  // A generator, so that a big tree can be painted over several frames; paintTree does it in one go.
  function* growTree(kind, leaf, look, size) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'), rnd = random(hash(kind + look) + 17), S = size;
    g.lineCap = 'round'; g.lineJoin = 'round';
    const ink = (v) => { const k = Math.round(255 * Math.max(0, Math.min(1, v))); return 'rgb(' + k + ',' + k + ',' + k + ')'; };
    const dabs = [], twigs = [];
    function branch(x, y, a, l, w, depth, max, spread, droop) { // grown first, painted once its size is known
      const n = 5; let px = x, py = y;
      for (let i = 1; i <= n; i++) {
        a += (rnd() - 0.5) * 0.16 + droop * (Math.cos(a) > 0 ? 1 : -1) * 0.03;
        const nx = px + Math.cos(a) * l / n, ny = py + Math.sin(a) * l / n;
        twigs.push([px, py, nx, ny, w * (1 - 0.38 * i / n), 0.28 + 0.12 * rnd()]); px = nx; py = ny;
        if (depth > 1 && depth < max && rnd() < 0.42) branch(px, py, a + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.4), l * 0.55, w * 0.42, depth + 1, max, spread, droop);
      }
      if (depth >= max - 1) dabs.push([px, py, depth]);
      if (depth >= max) return;
      const k = depth < 2 ? 3 : 2;
      for (let i = 0; i < k; i++) { const t = (i - (k - 1) / 2) * spread * (1.1 - 0.05 * depth) + (rnd() - 0.5) * 0.34; branch(px, py, a + t, l * (0.70 + rnd() * 0.16), w * (k === 3 ? 0.62 : 0.66), depth + 1, max, spread, droop); }
    }
    function* fit(room) { // scale the grown tree to the canvas, foot at the bottom middle
      let x0 = 0, x1 = 0, y0 = 0; for (const t of twigs) { x0 = Math.min(x0, t[2]); x1 = Math.max(x1, t[2]); y0 = Math.min(y0, t[3]); }
      const k = Math.min(S * (0.985 - room) / -y0, S * (0.5 - room) / Math.max(x1, -x0));
      for (const t of twigs) { t[0] = S / 2 + t[0] * k; t[2] = S / 2 + t[2] * k; t[1] = S * 0.985 + t[1] * k; t[3] = S * 0.985 + t[3] * k; t[4] *= k; }
      for (const d of dabs) { d[0] = S / 2 + d[0] * k; d[1] = S * 0.985 + d[1] * k; }
      let n = 0; for (const t of twigs) { g.strokeStyle = ink(t[5]); g.lineWidth = Math.max(0.6, t[4]); g.beginPath(); g.moveTo(t[0], t[1]); g.lineTo(t[2], t[3]); g.stroke(); if (++n % 150 === 0) yield; }
    }
    const foliage = (list, r0, r1, n, lo, hi) => {
      const pts = []; for (const d of list) for (let i = 0; i < n; i++) { const a = rnd() * 6.283, q = Math.sqrt(rnd()) * r1 * 1.5; pts.push([d[0] + Math.cos(a) * q, d[1] + Math.sin(a) * q * 0.8]); }
      let y0 = 1e9, y1 = -1e9; for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
      pts.sort((p, q) => q[1] - p[1]);
      for (const p of pts) { const t = 1 - (p[1] - y0) / (y1 - y0 + 1); g.fillStyle = ink(lo + (hi - lo) * t * (0.55 + 0.45 * rnd())); g.beginPath(); g.ellipse(p[0], p[1], r0 + rnd() * (r1 - r0), (r0 + rnd() * (r1 - r0)) * 0.7, rnd() * 3, 0, 6.283); g.fill(); }
    };
    if (kind === 'round' || kind === 'tall') {
      const tall = kind === 'tall';
      branch(0, 0, -Math.PI / 2 + (rnd() - 0.5) * 0.08, tall ? 0.30 : 0.22, tall ? 0.030 : 0.036, 0, 7, tall ? 0.40 : 0.60, tall ? -0.25 : 0.12);
      yield; yield* fit(leaf > 0 ? 0.045 : 0.015);
      if (leaf > 0) { // masses of leaves: dark ones low in each clump, lit ones on its upper left
        const clumps = dabs.filter((d, i) => i % 4 === 0), R = S * 0.030, pts = [];
        for (const c0 of clumps) for (let i = 0; i < 15; i++) { const a = rnd() * 6.283, q = Math.sqrt(rnd()), dx = Math.cos(a) * q, dy = Math.sin(a) * q; pts.push([c0[0] + dx * R * 1.35, c0[1] + dy * R, 0.5 - 0.32 * dy - 0.22 * dx, c0[1]]); }
        let y0 = 1e9, y1 = 0; for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
        pts.sort((p, q) => (q[3] - p[3]) || (p[2] - q[2]));
        yield; let n = 0; for (const p of pts) { if (++n % 150 === 0) yield; const h = 1 - (p[1] - y0) / (y1 - y0); g.fillStyle = ink((0.24 + 0.72 * p[2]) * (0.6 + 0.4 * h) + 0.1 * (rnd() - 0.5)); g.beginPath(); g.ellipse(p[0], p[1], S * (0.005 + 0.007 * rnd()), S * (0.004 + 0.004 * rnd()), rnd() * 3, 0, 6.283); g.fill(); }
      }
    } else if (kind === 'fir') {
      const cx = S * 0.5, top = S * 0.03, bot = S * 0.93;
      g.strokeStyle = ink(0.3); g.lineWidth = S * 0.018; g.beginPath(); g.moveTo(cx, S * 0.985); g.lineTo(cx, S * 0.2); g.stroke(); g.lineWidth = S * 0.006; g.beginPath(); g.moveTo(cx, S * 0.3); g.lineTo(cx, top); g.stroke();
      for (let i = 0; i < 46; i++) { const t = i / 45, y = top + S * 0.02 + (bot - top) * Math.pow(t, 0.92), w = S * (0.012 + 0.215 * Math.pow(t, 0.85)) * (0.72 + rnd() * 0.42) * (1 - 0.35 * Math.max(0, t - 0.9) * 10 * 0.6);
        for (const s of [-1, 1]) { const w2 = w * (0.8 + rnd() * 0.35); for (let k = 0; k < 9; k++) { const u = k / 8, x = cx + s * w2 * u, yy = y + S * 0.028 * u * u * (1 + t) + S * 0.004; g.strokeStyle = ink(0.32 + 0.5 * (1 - u * 0.5) * rnd()); g.lineWidth = Math.max(0.7, S * 0.0045); g.beginPath(); g.moveTo(x, yy); g.lineTo(x + s * S * 0.012 * (0.4 + rnd()), yy + S * (0.012 + 0.014 * rnd())); g.stroke(); g.beginPath(); g.moveTo(x, yy); g.lineTo(x + s * w2 / 8, yy + S * 0.004); g.stroke(); } } }
    } else if (kind === 'palm') {
      const lean = (rnd() - 0.5) * 0.22; let x = S * 0.5, y = S * 0.985; const pts = [[x, y]];
      for (let i = 0; i < 14; i++) { const t = i / 13; x += S * lean * 0.09 * (0.4 + t); y -= S * 0.051; pts.push([x, y]); }
      for (let i = 0; i < 14; i++) { g.strokeStyle = ink(0.34 + 0.2 * (i % 2)); g.lineWidth = S * (0.024 - 0.009 * i / 14); g.beginPath(); g.moveTo(pts[i][0], pts[i][1]); g.lineTo(pts[i + 1][0], pts[i + 1][1]); g.stroke(); }
      const n = 17; for (let i = 0; i < n; i++) { let a = -Math.PI / 2 + (i / (n - 1) - 0.5) * 4.1 + (rnd() - 0.5) * 0.2, px = x, py = y; const l = S * (0.23 + rnd() * 0.07), m = 24; for (let k = 0; k < m; k++) { a += (Math.cos(a) >= 0 ? 1 : -1) * 0.052 * (0.6 + k / m); const nx = px + Math.cos(a) * l / m, ny = py + Math.sin(a) * l / m; g.strokeStyle = ink(0.42); g.lineWidth = S * 0.0045; g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke(); const q = S * 0.052 * Math.sin(Math.PI * Math.min(1, 0.12 + k / m)); for (const s of [-1, 1]) { const b = a + s * (0.75 + 0.25 * rnd()); g.strokeStyle = ink(0.40 + 0.55 * rnd()); g.lineWidth = S * 0.0032; g.beginPath(); g.moveTo(nx, ny); g.lineTo(nx + Math.cos(b) * q, ny + Math.sin(b) * q + S * 0.006); g.stroke(); } px = nx; py = ny; } }
    } else if (kind === 'cypress') {
      const pts = []; for (let i = 0; i < 1500; i++) { const t = Math.pow(rnd(), 0.8), w = S * 0.062 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.05 + t * 0.92)), 0.6); pts.push([S * 0.5 + (rnd() * 2 - 1) * w * (0.8 + 0.3 * Math.sin(t * 31)), S * (0.03 + t * 0.93), 0]); }
      g.strokeStyle = ink(0.3); g.lineWidth = S * 0.014; g.beginPath(); g.moveTo(S * 0.5, S * 0.985); g.lineTo(S * 0.5, S * 0.6); g.stroke();
      for (const p of pts) { g.strokeStyle = ink(0.28 + 0.6 * rnd() * (p[0] < S * 0.5 ? 1 : 0.65)); g.lineWidth = S * 0.005; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] + (rnd() - 0.5) * S * 0.012, p[1] - S * 0.026); g.stroke(); }
    } else if (kind === 'pine') {
      const heads = []; g.strokeStyle = ink(0.33);
      const trunk = (x, y, a, l, w, d) => { const nx = x + Math.cos(a) * l, ny = y + Math.sin(a) * l; g.lineWidth = w; g.strokeStyle = ink(0.33); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + S * 0.01, y + Math.sin(a) * l * 0.5, nx, ny); g.stroke(); if (d === 0) { heads.push([nx, ny]); return; } const k = d === 3 ? 2 : 3; for (let i = 0; i < k; i++) trunk(nx, ny, a + (i - (k - 1) / 2) * 0.55 + (rnd() - 0.5) * 0.25, l * (d === 3 ? 0.42 : 0.62), w * 0.6, d - 1); };
      trunk(S * 0.5, S * 0.985, -Math.PI / 2 + (rnd() - 0.5) * 0.14, S * 0.44, S * 0.026, 3);
      const cy = heads.reduce((s, h) => s + h[1], 0) / heads.length; foliage(heads.map((h) => [h[0] + (h[0] - S * 0.5) * 0.45, cy + (h[1] - cy) * 0.45]), S * 0.008, S * 0.021, 34, 0.28, 1);
    } else { // thorn: a flat-topped acacia
      const heads = []; const limb = (x, y, a, l, w, d) => { const nx = x + Math.cos(a) * l, ny = y + Math.sin(a) * l; g.strokeStyle = ink(0.33); g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); if (!d) { heads.push([nx, ny]); return; } for (let i = 0; i < 3; i++) limb(nx, ny, a + (i - 1) * 0.5 + (rnd() - 0.5) * 0.3, l * 0.72, w * 0.62, d - 1); };
      limb(S * 0.5, S * 0.985, -Math.PI / 2 + (rnd() - 0.5) * 0.2, S * 0.25, S * 0.022, 3);
      let t = 1e9; for (const h of heads) t = Math.min(t, h[1]); foliage(heads.map((h) => [h[0], t + (h[1] - t) * 0.35 + S * 0.03]), S * 0.004, S * 0.012, 13, 0.3, 1);
    }
    return c;
  }
  function paintTree(kind, leaf, look, size) { const g = growTree(kind, leaf, look, size); let r = g.next(); while (!r.done) r = g.next(); return r.value; }

  const api = { build, growTree, paintTree, KIND, THAW, WHITE, hash, random, W };
  root.Land = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
