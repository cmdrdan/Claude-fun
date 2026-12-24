/* First plough out: the ground of a village.
   Works out where everything lies in the picture, keeps the snow as a field of
   heights that the blade really moves, and finds room for houses and trees.
   Nothing here draws; it hands numbers and places to print.js and sprites.js. */
(function () {
  'use strict';
  const Core = typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./core.js') : globalThis.PloughCore;

  const ROAD = 0.135, WIDE = 0.25, BLADE = 0.135, BANK = 0.12;   // in village units

  /* ---------- repeatable noise ---------- */
  function lattice(ix, iy, seed) {
    let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function noise(x, y, seed) {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const u = fx * fx * (3 - 2 * fx), w = fy * fy * (3 - 2 * fy);
    const a = lattice(ix, iy, seed), b = lattice(ix + 1, iy, seed), c = lattice(ix, iy + 1, seed), d = lattice(ix + 1, iy + 1, seed);
    return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
  }
  const fbm = (x, y, s) => noise(x, y, s) * 0.55 + noise(x * 2.1, y * 2.1, s + 7) * 0.3 + noise(x * 4.3, y * 4.3, s + 13) * 0.15;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  /* ---------- fitting the village into the picture ---------- */
  function fitView(v, W, H) {
    const tall = H > W * 1.05;
    const k = tall ? 0.86 : 0.75, c = tall ? 0.56 : 0.66;      // how much depth and height show
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const s of v.streets) for (const p of Core.polyline(v, s, 10)) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    if (!(x1 >= x0)) { x0 = 0; x1 = 3; y0 = 0; y1 = 2; }
    const sky = Math.round(clamp(H * (tall ? 0.18 : 0.21), 56, 190));
    const padX = 0.5, padTop = 0.66, padBottom = 0.62;
    const S = Math.min((W - 12) / (x1 - x0 + padX * 2), (H - sky) / ((y1 - y0 + padTop + padBottom) * k), clamp(Math.min(W, H) * 0.32, 96, 168));
    const roomY = H - sky - (y1 - y0 + padTop + padBottom) * k * S;
    return {
      W, H, S, k, c, sky, tall,
      ox: W / 2 - (x0 + x1) / 2 * S,
      oy: sky + (padTop - y0) * k * S + roomY * 0.42,
      box: { x0, x1, y0, y1 },
    };
  }

  /* ---------- the scene ---------- */
  function create(v, W, H, seed, budget) {
    const view = fitView(v, W, H), { S, k, ox, oy } = view;
    const T = Math.max(1, Math.sqrt(W * H / (budget || 460000)));  // size of one snow cell in picture pixels
    const gw = Math.ceil(W / T) + 1, gh = Math.ceil(H / T) + 1, n = gw * gh;
    const wx = i => (i * T - ox) / S, wy = j => (j * T - oy) / (S * k);
    const gi = x => (x * S + ox) / T, gj = y => (y * S * k + oy) / T;

    const lines = v.streets.map(s => Core.polyline(v, s, 14));
    const half = v.streets.map(s => (s.kind === 'wide' ? WIDE : ROAD));

    /* Distance to the edge of the nearest road: negative inside. */
    const road = new Float32Array(n).fill(9), second = new Float32Array(n).fill(9), owner = new Int16Array(n).fill(-1);
    const along = new Float32Array(n), across = new Float32Array(n);
    const PAD = 0.95;
    const each = (x0, y0, x1, y1, fn) => {
      const i0 = clamp(Math.floor(gi(x0)), 0, gw - 1), i1 = clamp(Math.ceil(gi(x1)), 0, gw - 1);
      const j0 = clamp(Math.floor(gj(y0)), 0, gh - 1), j1 = clamp(Math.ceil(gj(y1)), 0, gh - 1);
      for (let j = j0; j <= j1; j++) { const y = wy(j); for (let i = i0; i <= i1; i++) fn(j * gw + i, wx(i), y, i, j); }
      return [i0, j0, i1, j1];
    };
    const offer = (q, d, who, t, l) => {
      if (d < road[q]) {
        if (owner[q] !== who) second[q] = road[q];
        road[q] = d; owner[q] = who; along[q] = t; across[q] = l;
      } else if (owner[q] !== who && d < second[q]) second[q] = d;
    };
    lines.forEach((pts, si) => {
      for (let p = 1; p < pts.length; p++) {
        const a = pts[p - 1], b = pts[p], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy, len = Math.sqrt(l2);
        each(Math.min(a.x, b.x) - PAD, Math.min(a.y, b.y) - PAD, Math.max(a.x, b.x) + PAD, Math.max(a.y, b.y) + PAD, (q, x, y) => {
          const t = clamp(((x - a.x) * dx + (y - a.y) * dy) / l2, 0, 1);
          const ex = x - a.x - dx * t, ey = y - a.y - dy * t;
          offer(q, Math.sqrt(ex * ex + ey * ey) - half[si], si, (p - 1 + t) / (pts.length - 1), (dx * ey - dy * ex) / len);
        });
      }
    });
    const degree = v.nodes.map((_, i) => v.streets.filter(s => s.a === i || s.b === i).length);
    v.nodes.forEach((p, i) => {       // turning places at dead ends, and room to turn at every corner
      const r = degree[i] === 1 ? 0.215 : 0.15;
      each(p.x - PAD, p.y - PAD, p.x + PAD, p.y + PAD, (q, x, y) => { const d = Math.hypot(x - p.x, y - p.y) - r; if (d < road[q]) { road[q] = d; } });
    });
    for (let q = 0; q < n; q++) {     // round off the inside of the corners
      const h = clamp(0.1 - Math.abs(road[q] - second[q]), 0, 0.1);
      if (second[q] < 9) road[q] -= h * h / 0.4;
    }
    const roadAt = (x, y) => {
      const i = gi(x), j = gj(y);
      if (i < 0 || j < 0 || i >= gw - 1 || j >= gh - 1) return 9;
      const a = Math.floor(i), b = Math.floor(j), fx = i - a, fy = j - b, q = b * gw + a;
      return (road[q] * (1 - fx) + road[q + 1] * fx) * (1 - fy) + (road[q + gw] * (1 - fx) + road[q + gw + 1] * fx) * fy;
    };

    /* ---------- frozen streams under the old bridges ---------- */
    const rivers = (v.rivers || []).map(r => ({ pts: r.map(p => ({ x: p[0], y: p[1] })), w: 0.17 })), ponds = [];
    const right = (W - ox) / S, left = -ox / S, topY = (view.sky - oy) / (S * k), botY = (H - oy) / (S * k);
    if (!v.rivers) v.streets.forEach((s, si) => {
      if (s.kind !== 'bridge') return;
      const m = Core.curvePoint(v, s, 0.5), m2 = Core.curvePoint(v, s, 0.52), len = Math.hypot(m2.x - m.x, m2.y - m.y);
      const nx = -(m2.y - m.y) / len, ny = (m2.x - m.x) / len, arms = [];
      for (const side of [1, -1]) {
        let x = m.x, y = m.y, hx = nx * side, hy = ny * side;
        const arm = [{ x, y }];
        for (let step = 0; step < 90; step++) {
          let best = null;
          const ahead = step < 4 ? [0] : [-0.5, -0.25, 0, 0.25, 0.5];
          for (const turn of ahead) {
            const co = Math.cos(turn), si2 = Math.sin(turn), tx = hx * co - hy * si2, ty = hx * si2 + hy * co;
            const room = Math.min(roadAt(x + tx * 0.3, y + ty * 0.3), 0.6), score = room - Math.abs(turn) * 0.12;
            if (!best || score > best.score) best = { score, tx, ty };
          }
          hx = best.tx; hy = best.ty; x += hx * 0.09; y += hy * 0.09;
          if (step > 4 && roadAt(x + hx * 0.12, y + hy * 0.12) < 0.13) break;
          arm.push({ x, y });
          if (x < left - 0.4 || x > right + 0.4 || y > botY + 0.4 || y < topY - 0.1) break;
        }
        const end = arm[arm.length - 1], r = clamp(roadAt(end.x, end.y) * 0.75, 0.12, 0.34);
        if (end.x > left && end.x < right && end.y < botY) ponds.push({ x: end.x, y: end.y, r });
        arms.push(arm);
      }
      rivers.push({ pts: arms[1].reverse().concat(arms[0].slice(1)), w: 0.11, street: si });
    });
    const water = new Float32Array(n).fill(9);
    for (const r of rivers) for (let p = 1; p < r.pts.length; p++) {
      const a = r.pts[p - 1], b = r.pts[p], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1e-9;
      each(Math.min(a.x, b.x) - 0.6, Math.min(a.y, b.y) - 0.6, Math.max(a.x, b.x) + 0.6, Math.max(a.y, b.y) + 0.6, (q, x, y) => {
        const t = clamp(((x - a.x) * dx + (y - a.y) * dy) / l2, 0, 1), d = Math.hypot(x - a.x - dx * t, y - a.y - dy * t);
        water[q] = Math.min(water[q], d - r.w * (0.85 + 0.35 * noise(x * 3, y * 3, seed + 5)));
      });
    }
    for (const p of ponds) each(p.x - 1, p.y - 1, p.x + 1, p.y + 1, (q, x, y) => { water[q] = Math.min(water[q], Math.hypot(x - p.x, y - p.y) - p.r); });
    const waterAt = (x, y) => { const i = Math.round(gi(x)), j = Math.round(gj(y)); return i < 0 || j < 0 || i >= gw || j >= gh ? 9 : water[j * gw + i]; };

    /* ---------- the snow ---------- */
    const h = new Float32Array(n), full = new Float32Array(n);
    const bare = new Uint8Array(n), wet = new Uint8Array(n);      // 0..255: how clear of snow, and how wet
    const hills = v.streets.filter(s => s.kind === 'hill').map(s => { const t = v.nodes[s.b], f = v.nodes[s.a], l = Math.hypot(t.x - f.x, t.y - f.y); return { x: t.x, y: t.y, r: clamp(l * 0.55, 0.5, 0.9) }; });
    for (let j = 0; j < gh; j++) {
      const y = wy(j);
      for (let i = 0; i < gw; i++) {
        const q = j * gw + i, x = wx(i), d = road[q];
        let z = fbm(x * 0.9, y * 0.9, seed) * 0.13 + fbm(x * 3.2, y * 3.2, seed + 3) * 0.02;
        for (const m of hills) { const e = Math.hypot(x - m.x, y - m.y) / m.r; if (e < 1) z += 0.11 * (1 - e * e) * (1 - e * e); }
        const base = z;
        if (d < 0.2) {
          const kerb = Math.exp(-Math.pow((d - 0.05) / 0.05, 2)) * 0.032 * (0.6 + 0.8 * noise(x * 6, y * 6, seed + 9));
          const flat = d < 0 ? 1 : 1 - clamp(d / 0.2, 0, 1);
          z = z * (1 - flat * 0.75) + 0.05 * flat + kerb;
          if (d < 0) z += 0.012 * fbm(x * 5, y * 5, seed + 21);
        }
        if (water[q] < 0.06) z -= 0.09 * clamp((0.06 - water[q]) / 0.1, 0, 1) * (d < 0 ? 0 : 1);
        h[q] = z; full[q] = base;
      }
    }
    const fresh = h.slice();

    /* dirty rectangle, in cells */
    let dirty = null;
    const touch = (i0, j0, i1, j1) => { dirty = dirty ? [Math.min(dirty[0], i0), Math.min(dirty[1], j0), Math.max(dirty[2], i1), Math.max(dirty[3], j1)] : [i0, j0, i1, j1]; };
    const takeDirty = () => { const d = dirty; dirty = null; return d && [Math.max(0, d[0] - 1), Math.max(0, d[1] - 1), Math.min(gw - 1, d[2] + 1), Math.min(gh - 1, d[3] + 1)]; };

    /* The blade goes from p to q (both on the road line), clearing between the
       offsets l0 and l1 to the right of its heading, and throws what it lifts aside. */
    function sweep(p, q, ux, uy, l0, l1, way) {
      const len = Math.max(0, (q.x - p.x) * ux + (q.y - p.y) * uy), R = 0.36;
      const mid = (l0 + l1) / 2;
      const r = each(Math.min(p.x, q.x) - R, Math.min(p.y, q.y) - R, Math.max(p.x, q.x) + R, Math.max(p.y, q.y) + R, (c, x, y) => {
        const rx = x - p.x, ry = y - p.y, a = rx * ux + ry * uy, l = -rx * uy + ry * ux;
        if (a > len + 0.012 || a < -0.32) return;
        const ragged = (noise(x * 14, y * 14, seed + 31) - 0.5) * 0.035;
        if (a > -0.05) {
          if (l > l0 + ragged && l < l1 + ragged && road[c] < 0.03) {
            const left = noise(x * 22, y * 22, seed + 41);
            const low = 0.004 + (left > 0.8 ? 0.012 : 0);
            if (h[c] > low || bare[c] < 200) { h[c] = low; bare[c] = left > 0.86 ? 158 : 217; }
            wet[c] = 255;
          } else {
            const out = l >= l1 + ragged ? l - l1 - ragged : l0 + ragged - l;
            const side = l > mid ? 1 : -1;
            if (out > 0 && out < BANK && road[c] > -0.035) {
              const u = out / BANK, rise = u < 0.3 ? u / 0.3 : 1 - (u - 0.3) / 0.7;
              const lump = 0.45 + 0.95 * noise(x * 11, y * 11, seed + 51);
              const z = 0.05 + full[c] * 0.25 + (way === side || way === 0 ? 0.13 : 0.07) * Math.sqrt(Math.max(0, rise)) * lump;
              if (z > h[c]) h[c] = z;
            }
          }
        }
        if (a < -0.2 && a > -0.32 && bare[c] > 127) {        // tyres, well behind the blade
          const w = Math.abs(Math.abs(l - mid) - 0.052);
          if (w < 0.016) bare[c] = 255;
        }
      });
      touch(...r);
    }

    /* Streets another plough has already done. */
    v.streets.forEach((s, i) => {
      if (s.kind !== 'clear') return;
      const l = lines[i];
      for (let p = 1; p < l.length; p++) {
        const dx = l[p].x - l[p - 1].x, dy = l[p].y - l[p - 1].y, len = Math.hypot(dx, dy), n = Math.max(1, Math.ceil(len / 0.05));
        for (let m = 0; m < n; m++) sweep({ x: l[p - 1].x + dx * m / n, y: l[p - 1].y + dy * m / n }, { x: l[p - 1].x + dx * (m + 1) / n, y: l[p - 1].y + dy * (m + 1) / n }, dx / len, dy / len, -BLADE, BLADE, 1);
      }
    });
    /* Cells of one street, for wind and for drying. */
    const cells = v.streets.map(() => []);
    for (let q = 0; q < n; q++) if (owner[q] >= 0 && road[q] < 0.14) cells[owner[q]].push(q);
    const boxOf = v.streets.map((_, i) => {
      let a = gw, b = gh, c = 0, d = 0;
      for (const q of cells[i]) { const x = q % gw, y = (q / gw) | 0; if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; }
      return [a, b, c, d];
    });
    /* Wind puts snow back: amount 0 is clear, 1 is as deep as before the first pass. */
    function refill(street, amount) {
      for (const q of cells[street]) {
        const x = wx(q % gw), y = wy((q / gw) | 0);
        const patch = noise(x * 5, y * 9, seed + 61) * 0.6 + 0.4 * clamp((across[q] / half[street] + 1) / 2, 0, 1);
        const f = clamp((amount * 1.5 - patch) * 3, 0, 1);
        if (f <= 0) continue;
        h[q] += (fresh[q] - h[q]) * f;
        bare[q] = Math.min(bare[q], 255 * (1 - f));
        wet[q] = wet[q] * (1 - f);
      }
      touch(...boxOf[street]);
    }
    /* Roads dry, and a last thin fall of snow settles on them. */
    function settle(street, amount) {
      for (const q of cells[street]) {
        if (bare[q] <= 0) continue;
        wet[q] = Math.max(40, wet[q] - amount);
      }
      touch(...boxOf[street]);
    }

    /* Paw prints and dents. */
    function dent(x, y, r, depth) {
      const b = each(x - r, y - r, x + r, y + r, (q, px, py) => {
        const d = Math.hypot(px - x, py - y) / r;
        if (d < 1 && bare[q] < 127) h[q] -= depth * (1 - d * d);
      });
      touch(...b);
    }

    function snapshot(box) {
      const [i0, j0, i1, j1] = box, w = i1 - i0 + 1, m = j1 - j0 + 1, a = new Float32Array(w * m), b = new Uint8Array(w * m), c = new Uint8Array(w * m);
      for (let j = 0; j < m; j++) { const from = (j0 + j) * gw + i0; a.set(h.subarray(from, from + w), j * w); b.set(bare.subarray(from, from + w), j * w); c.set(wet.subarray(from, from + w), j * w); }
      return { box, w, m, a, b, c };
    }
    function restore(shot) {
      const [i0, j0] = shot.box;
      for (let j = 0; j < shot.m; j++) { const to = (j0 + j) * gw + i0; h.set(shot.a.subarray(j * shot.w, (j + 1) * shot.w), to); bare.set(shot.b.subarray(j * shot.w, (j + 1) * shot.w), to); wet.set(shot.c.subarray(j * shot.w, (j + 1) * shot.w), to); }
      touch(...shot.box);
    }
    /* Puts back only the snow just in front of a plough that is running backwards. */
    function restoreNear(shot, p, ux, uy) {
      const [i0, j0] = shot.box, R = 0.4;
      const r = each(p.x - R, p.y - R, p.x + R, p.y + R, (q, x, y, i, j) => {
        const a = (x - p.x) * ux + (y - p.y) * uy;
        if (a < 0 || i < i0 || j < j0 || i >= i0 + shot.w || j >= j0 + shot.m) return;
        const s = (j - j0) * shot.w + i - i0;
        h[q] = shot.a[s]; bare[q] = shot.b[s]; wet[q] = shot.c[s];
      });
      touch(...r);
    }
    function boxAround(streets) {
      let a = gw, b = gh, c = 0, d = 0;
      const m = Math.ceil(0.45 * S / T);
      for (const i of streets) { const e = boxOf[i]; a = Math.min(a, e[0]); b = Math.min(b, e[1]); c = Math.max(c, e[2]); d = Math.max(d, e[3]); }
      return [Math.max(0, a - m), Math.max(0, b - m), Math.min(gw - 1, c + m), Math.min(gh - 1, d + m)];
    }

    /* Slopes, bareness and wetness of a rectangle, ready for the graphics card. */
    const slope = S / T;
    function pack(box, out) {
      const [i0, j0, i1, j1] = box;
      let o = 0;
      for (let j = j0; j <= j1; j++) {
        const up = j > 0 ? -gw : 0, dn = j < gh - 1 ? gw : 0, sy = slope * k / ((up ? 1 : 0) + (dn ? 1 : 0));
        for (let i = i0; i <= i1; i++) {
          const q = j * gw + i, lf = i > 0 ? -1 : 0, rt = i < gw - 1 ? 1 : 0;
          const gx = (h[q + rt] - h[q + lf]) * slope / (rt - lf), gy = (h[q + dn] - h[q + up]) * sy;
          out[o++] = clamp(gx * 64 + 128, 0, 255); out[o++] = clamp(gy * 64 + 128, 0, 255);
          out[o++] = bare[q]; out[o++] = wet[q];
        }
      }
      return out;
    }
    /* Road, water and field pattern: these never change. */
    function packMap() {
      const out = new Uint8Array(n * 4);
      for (let q = 0, o = 0; q < n; q++) {
        out[o++] = clamp(128 + road[q] * 300, 0, 255);
        out[o++] = clamp(128 + water[q] * 300, 0, 255);
        out[o++] = clamp((across[q] / 0.3 + 1) * 127, 0, 255);
        out[o++] = clamp(along[q] * 255, 0, 255);
      }
      return out;
    }

    const toScreen = (x, y, z) => ({ x: ox + x * S, y: oy + y * S * k - (z || 0) * S * view.c });
    const toWorld = (px, py) => ({ x: (px - ox) / S, y: (py - oy) / (S * k) });

    return {
      v, view, seed, T, gw, gh, lines, half, rivers, ponds, degree, hills,
      edges: { left, right, top: topY, bottom: botY },
      roadAt, waterAt, toScreen, toWorld, noise: (x, y, s) => noise(x, y, seed + (s || 0)), fbm: (x, y, s) => fbm(x, y, seed + (s || 0)),
      sweep, refill, settle, dent, snapshot, restore, restoreNear, boxAround, boxOf, pack, packMap, takeDirty, touch,
      bareAt: (x, y) => { const i = Math.round(gi(x)), j = Math.round(gj(y)); return i < 0 || j < 0 || i >= gw || j >= gh ? 0 : bare[j * gw + i] / 255; },
      field: { h, bare, wet, road, owner },
    };
  }

  /* ---------- finding room for houses, trees and small things ---------- */
  function furnish(scene, seed) {
    const { v, view, roadAt, waterAt, edges } = scene, rnd = Core.random(seed ^ 0x51ed), rise = view.c / view.k;
    const items = [], taken = [];
    const free = (x, y, r) => taken.every(t => { const dx = t.x - x, dy = (t.y - y); return dx * dx + dy * dy > (t.r + r) * (t.r + r); });
    /* Would a tree here stand in front of a house? */
    const masks = (x, y, tall) => items.some(o => o.r > 0.19 && y > o.y && y - o.y < tall * rise + 0.1 && Math.abs(o.x - x) < o.r + 0.02);
    /* Would something this tall, standing here, cover a road, a corner or a stream? */
    const hides = (x, y, hw, tall) => {
      for (let z = 0; z <= tall; z += 0.09) for (const dx of [-hw, 0, hw]) if (roadAt(x + dx, y - z * rise) < 0.015) return true;
      return false;
    };
    const add = (kind, x, y, r, more) => { const it = Object.assign({ kind, x, y, r, seed: rnd.int(1e9) }, more); items.push(it); if (r) taken.push(it); return it; };

    // the depot: a garage beside its corner, on the side with the most room
    v.depots.forEach((d, di) => {
      const p = v.nodes[d];
      let best = null;
      for (let a = 0; a < 32; a++) for (const dist of [0.46, 0.54, 0.62]) {
        const t = a / 32 * Math.PI * 2, x = p.x + Math.cos(t) * dist, y = p.y + Math.sin(t) * dist;
        let room = 0.2 - dist * 0.35;
        for (const [ex, ey] of [[0.25, 0.1], [-0.25, 0.1], [0.25, -0.12], [-0.25, -0.12], [0, 0.22]]) room -= Math.max(0, 0.05 - roadAt(x + ex, y + ey)) * 3;
        for (const z of [0.15, 0.3, 0.42, 0.52]) for (const ex of [-0.22, 0, 0.22]) room -= Math.max(0, 0.03 - roadAt(x + ex, y - 0.1 - z * rise)) * 3;
        if (waterAt(x, y) < 0.3) room -= 1;
        room -= 4 * (Math.max(0, edges.left + 0.27 - x) + Math.max(0, x - edges.right + 0.27) + Math.max(0, y - edges.bottom + 0.34)) + (y < edges.top + 0.5 ? 1 : 0);
        if (taken.some(o => Math.hypot(o.x - x, o.y - y) < 0.6)) room -= 1;
        room += Math.sin(t) < 0 ? 0.02 : 0;
        if (!best || room > best.room) best = { room, x, y, t };
      }
      add('depot', best.x, best.y, 0.33, { turn: Math.atan2(p.y - best.y, p.x - best.x), node: d, second: di === 1 });
    });

    // houses stand along the streets and face them
    const spots = [];
    v.streets.forEach((s, si) => {
      const line = scene.lines[si], len = [0];
      for (let i = 1; i < line.length; i++) len.push(len[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y));
      const total = len[len.length - 1];
      for (const side of [1, -1]) for (let d = 0.3 + rnd() * 0.2; d < total - 0.2; d += 0.2) {
        let i = 1; while (i < len.length - 1 && len[i] < d) i++;
        const a = line[i - 1], b = line[i], f = (d - len[i - 1]) / (len[i] - len[i - 1]);
        const dx = (b.x - a.x) / (len[i] - len[i - 1]), dy = (b.y - a.y) / (len[i] - len[i - 1]);
        const nx = -dy * side, ny = dx * side;
        for (const gap of [0.32, 0.42, 0.55, 0.7]) {
          const off = scene.half[si] + gap;
          spots.push({ x: a.x + (b.x - a.x) * f + nx * off, y: a.y + (b.y - a.y) * f + ny * off, turn: Math.atan2(-ny, -nx), street: si, gap });
        }
      }
    });
    const special = [];
    v.streets.forEach((s, si) => { if (s.kind === 'bakery') special.push({ kind: 'bakery', street: si }); });
    const busStreets = v.streets.map((s, i) => (s.kind === 'bus' ? i : -1)).filter(i => i >= 0);
    if (busStreets.length) special.push({ kind: 'busstop', street: busStreets[0], small: true });
    const fits = (q, w, tall, r) => free(q.x, q.y, r) && !hides(q.x, q.y, w, tall) && waterAt(q.x, q.y) > r * 0.8
      && [[w, 0.1], [-w, 0.1], [w, -0.12], [-w, -0.12], [0, 0.2], [0, -0.2]].every(([ex, ey]) => roadAt(q.x + ex, q.y + ey) > 0.03)
      && q.x > edges.left + 0.32 && q.x < edges.right - 0.32 && q.y < edges.bottom - 0.2 && q.y - tall * rise > edges.top + 0.1;
    for (const sp of special) {
      const mine = rnd.shuffle(spots.filter(q => q.street === sp.street)).sort((a, b) => a.gap - b.gap);
      const q = sp.small ? mine.find(m => fits(m, 0.12, 0.2, 0.14)) : mine.find(m => fits(m, 0.27, 0.58, 0.3)) || mine.find(m => fits(m, 0.25, 0.46, 0.28));
      const at = q || mine[0];
      if (at) add(sp.kind, at.x, at.y, sp.small ? 0.16 : 0.28, { turn: at.turn, street: sp.street });
    }
    v.streets.forEach((s, si) => {
      if (s.kind !== 'snowman') return;
      const line = scene.lines[si], m = line[Math.floor(line.length / 2)], m2 = line[Math.floor(line.length / 2) + 1] || line[Math.floor(line.length / 2) - 1];
      const l = Math.hypot(m2.x - m.x, m2.y - m.y), nx = -(m2.y - m.y) / l, ny = (m2.x - m.x) / l;
      let best = null;
      for (const side of [1, -1]) { const x = m.x + nx * side * 0.3, y = m.y + ny * side * 0.3, room = roadAt(x, y) - (hides(x, y, 0.06, 0.2) ? 0.3 : 0); if (!best || room > best.room) best = { room, x, y, side }; }
      add('snowman', best.x, best.y, 0.15, { street: si });
    });

    const wanted = Math.round(clamp(v.streets.reduce((a, s) => a + s.cost, 0) * 0.3, 6, 17));
    let built = 0;
    const kinds = rnd.shuffle(['farm', 'shop', 'farm', 'store', 'shop', 'farm', 'bath', 'shop', 'farm', 'store', 'farm', 'shop', 'farm', 'store', 'shop', 'farm', 'farm']);
    for (const q of rnd.shuffle(spots).sort((a, b) => a.gap - b.gap)) {
      if (built >= wanted) break;
      const kind = kinds[built % kinds.length], big = kind === 'farm' ? 0.29 : 0.25;
      if (!fits(q, big + 0.01, 0.6, big + 0.02)) continue;
      add(kind, q.x, q.y, big + 0.05, { turn: q.turn + (rnd() - 0.5) * 0.16, street: q.street });
      built++;
    }
    // where no house fits near a road, let a few stand further back
    for (let t = 0; t < 160 && built < wanted; t++) {
      const q = { x: edges.left + rnd() * (edges.right - edges.left), y: edges.top + rnd() * (edges.bottom - edges.top), turn: Math.PI / 2 + (rnd() - 0.5) * 1.2 };
      if (roadAt(q.x, q.y) > 0.9 || !fits(q, 0.27, 0.5, 0.31)) continue;
      add(kinds[built % kinds.length], q.x, q.y, 0.33, { turn: q.turn }); built++;
    }

    // one landmark, if there is room for it
    const mark = rnd.pick(['shrine', 'tower', 'shrine', 'tower', 'lantern']);
    for (let t = 0; t < 120; t++) {
      const x = edges.left + 0.4 + rnd() * (edges.right - edges.left - 0.8), y = edges.top + 0.7 + rnd() * (edges.bottom - edges.top - 0.9);
      if (roadAt(x, y) < 0.14 || roadAt(x, y) > 0.8 || !free(x, y, 0.2) || hides(x, y, 0.13, mark === 'tower' ? 0.95 : 0.42) || waterAt(x, y) < 0.2) continue;
      add(mark, x, y, 0.2); break;
    }

    // trees: close woods at the edges, a few in the village
    const span = (edges.right - edges.left) * (edges.bottom - edges.top);
    for (let t = 0; t < span * 24; t++) {
      const x = edges.left - 0.1 + rnd() * (edges.right - edges.left + 0.2), y = edges.top + 0.05 + rnd() * (edges.bottom - edges.top + 0.35);
      const d = roadAt(x, y), wood = scene.fbm(x * 0.55 + 9, y * 0.8, 71);
      const far = Math.min(1, Math.max(0, (d - 0.45) / 0.9)), up = Math.min(1, (y - edges.top) / 1.5), side = Math.min(1, Math.max(0, (Math.abs(x - (edges.left + edges.right) / 2) / (edges.right - edges.left) - 0.36) * 9));
      if (wood < 0.60 - far * 0.06 - side * 0.10) continue;
      const roll = rnd();
      const kind = far > 0.15 ? (roll < 0.8 ? 'cedar' : roll < 0.9 ? 'bare' : 'pine') : (roll < 0.3 ? 'cedar' : roll < 0.62 ? 'bare' : roll < 0.8 ? 'kaki' : 'pine');
      const size = (kind === 'cedar' ? 0.6 + rnd() * rnd() * 0.75 : 0.8 + rnd() * 0.35) * (0.55 + 0.45 * up), tall = (kind === 'cedar' ? 1.2 : 0.74) * size, girth = kind === 'cedar' ? 0.10 * size : kind === 'pine' ? 0.15 * size : 0.13 * size;
      if (d < 0.07 || !free(x, y, (0.05 + (1 - far) * 0.09) * (0.5 + 0.5 * up)) || hides(x, y, girth, tall) || waterAt(x, y) < 0.08 || masks(x, y, tall)) continue;
      add(kind, x, y, 0.1 * (0.5 + 0.5 * up), { size });
    }
    // small things
    for (let t = 0; t < span * 5; t++) {
      const x = edges.left + rnd() * (edges.right - edges.left), y = edges.top + 0.3 + rnd() * (edges.bottom - edges.top - 0.4), d = roadAt(x, y);
      if (d < 0.08 || !free(x, y, 0.13) || hides(x, y, 0.06, 0.18) || waterAt(x, y) < 0.1) continue;
      if (rnd() < 0.5) continue;
      const kind = rnd.pick(d > 0.5 ? ['stack', 'stack', 'bush', 'stubble'] : ['bush', 'lantern', 'wood', 'jizo', 'bush', 'hut']);
      if (kind === 'hut' && items.some(i => i.kind === 'hut')) continue;
      if (kind === 'jizo' && items.some(i => i.kind === 'jizo')) continue;
      add(kind, x, y, 0.13, { turn: rnd() * 6.28 });
    }
    items.sort((a, b) => a.y - b.y);
    return items;
  }

  const api = { create, furnish, fitView, noise, fbm, ROAD, WIDE, BLADE };
  if (typeof globalThis !== 'undefined') globalThis.PloughScene = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
