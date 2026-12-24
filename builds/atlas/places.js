/* Atlas of nowhere: the peoples and the names they give.
   First the map is read for its features (ranges, woods, bays, capes, straits).
   Then each people names what it finds, and a name may only claim what is true
   there: facts() lists what may be said of a place, and nothing else is used. */
(function (root) {
  const factory = function places(A) {
    'use strict';
    const { TAU, sin, cos, clamp, lerp, smooth, dist, rng, Heap, nearest, groups } = A.core;
    const { BIOME: B } = A.land;

    /* how hard it is to walk from cell i to its neighbour across edge e */
    const ROUGH = [9, 9, 3.2, 1.6, 1.35, 1.2, 1, 1.12, 2.1, 1.02, 1.5, 1.15, 1.08, 1.75];
    function walk(w, i, e) {
      const m = w.mesh, j = m.nbr[e], L = m.len[e];
      if (w.sea[j] || w.lakeOf[j] >= 0) return -1;
      const s = Math.abs(w.surf[i] - w.surf[j]) / L;
      let c = L * (0.5 * (ROUGH[w.biome[i]] + ROUGH[w.biome[j]])) * (1 + s / 11 + (s / 26) * (s / 26));
      const ri = w.riverOf[i], rj = w.riverOf[j];
      if (rj >= 0 && ri !== rj && w.flow[j] > 2600) c += 3.2 * Math.sqrt(w.flow[j] / 9000);
      return c;
    }

    function makeFeatures(w) {
      const m = w.mesh, n = m.n, F = [], X = m.x, Y = m.y;
      const add = (f) => { f.id = F.length; F.push(f); return f; };
      const centre = (cells) => { let x = 0, y = 0; for (const i of cells) { x += X[i]; y += Y[i]; } x /= cells.length; y /= cells.length; let b = cells[0], bd = 1e18; for (const i of cells) { const d = (X[i] - x) * (X[i] - x) + (Y[i] - y) * (Y[i] - y); if (d < bd) { bd = d; b = i; } } return b; };
      // long axis of a group of cells, then a gentle curve through it for the lettering
      const spine = (cells, wt) => {
        let s = 0, mx = 0, my = 0; for (const i of cells) { const q = wt ? wt(i) : 1; s += q; mx += X[i] * q; my += Y[i] * q; } mx /= s; my /= s;
        let a = 0, b = 0, c = 0; for (const i of cells) { const q = wt ? wt(i) : 1, dx = X[i] - mx, dy = Y[i] - my; a += dx * dx * q; b += dx * dy * q; c += dy * dy * q; }
        const T = (a - c) / 2, D = Math.sqrt(T * T + b * b), l1 = (a + c) / 2 + D; let ux = b, uy = l1 - a; if (Math.abs(ux) + Math.abs(uy) < 1e-6) { ux = a >= c ? 1 : 0; uy = a >= c ? 0 : 1; }
        const L = Math.sqrt(ux * ux + uy * uy); ux /= L; uy /= L; if (ux < 0) { ux = -ux; uy = -uy; }
        let lo = 1e9, hi = -1e9, S0 = 0, S1 = 0, S2 = 0, S3 = 0, S4 = 0, V0 = 0, V1 = 0, V2 = 0; const sc = Math.sqrt(l1 / s) || 1;
        for (const i of cells) { const q = wt ? wt(i) : 1, dx = X[i] - mx, dy = Y[i] - my, t = (dx * ux + dy * uy), v = dy * ux - dx * uy, k = t / sc; if (t < lo) lo = t; if (t > hi) hi = t; S0 += q; S1 += q * k; S2 += q * k * k; S3 += q * k * k * k; S4 += q * k * k * k * k; V0 += q * v; V1 += q * v * k; V2 += q * v * k * k; }
        // quadratic fit v = A + Bk + Ck^2
        const M = [[S0, S1, S2, V0], [S1, S2, S3, V1], [S2, S3, S4 + S0 * 0.15, V2]];
        for (let p = 0; p < 3; p++) { let r = p; for (let q = p + 1; q < 3; q++) if (Math.abs(M[q][p]) > Math.abs(M[r][p])) r = q; const tt = M[p]; M[p] = M[r]; M[r] = tt; if (Math.abs(M[p][p]) < 1e-9) return null; for (let q = 0; q < 3; q++) if (q !== p) { const k = M[q][p] / M[p][p]; for (let z = p; z < 4; z++) M[q][z] -= k * M[p][z]; } }
        const A0 = M[0][3] / M[0][0], B0 = M[1][3] / M[1][1], C0 = M[2][3] / M[2][2], pts = [];
        for (let q = 0; q <= 12; q++) { const t = lerp(lo, hi, 0.04 + 0.92 * q / 12), k = t / sc, v = A0 + B0 * k + C0 * k * k; pts.push([mx + ux * t - uy * v, my + uy * t + ux * v]); }
        return { pts, len: hi - lo, ux, uy, mx, my, wide: Math.sqrt(Math.max(0, (a + c) / 2 - D) / s) };
      };
      w.spineOf = null;

      /* ranges and peaks */
      const hi = Math.max(420, w.peakM * 0.3);
      const parts = [];
      const cut = (cells, depth) => {
        const s = spine(cells); if (!s) return;
        if (depth < 3 && s.len > 330) { const L = [], R = []; for (const i of cells) ((X[i] - s.mx) * s.ux + (Y[i] - s.my) * s.uy < 0 ? L : R).push(i); cut(L, depth + 1); cut(R, depth + 1); return; }
        if (cells.length >= 55) parts.push(cells);
      };
      for (const g of groups(m, (i) => !w.sea[i] && w.surf[i] > hi && w.lakeOf[i] < 0).list) if (g.length >= 55) cut(g, 0);
      parts.sort((a, b) => b.length - a.length);
      for (const g of parts.slice(0, 9)) { let t = g[0]; for (const i of g) if (w.surf[i] > w.surf[t]) t = i; const f = add({ kind: 'range', cells: g, cell: centre(g), size: g.length, top: t, spine: spine(g, (i) => w.surf[i] - hi + 50) }); f.high = Math.round(w.surf[t]); }
      const peaks = []; if (w.volcano >= 0) peaks.push(w.volcano);
      const tops = []; for (let i = 0; i < n; i++) if (!w.sea[i] && w.surf[i] > hi * 1.25) { let ok = true; for (let e = m.off[i]; e < m.off[i + 1]; e++) if (w.surf[m.nbr[e]] > w.surf[i]) { ok = false; break; } if (ok) tops.push(i); }
      tops.sort((a, b) => w.surf[b] - w.surf[a] || a - b);
      for (const i of tops) { if (peaks.length >= 9) break; if (peaks.every((p) => dist(X[p], Y[p], X[i], Y[i]) > 95)) peaks.push(i); }
      for (const i of peaks) add({ kind: 'peak', cells: [i], cell: i, size: 1, high: Math.round(w.surf[i] / 10) * 10, fire: i === w.volcano });

      /* water */
      for (const l of w.lakes) add({ kind: 'lake', cells: l.cells, cell: centre(l.cells), size: l.cells.length, lake: l.id, spine: spine(l.cells) });
      const rv = w.rivers.filter((r) => !r.hidden && r.len > 58).sort((a, b) => b.len * Math.sqrt(b.flow) - a.len * Math.sqrt(a.flow)).slice(0, 34);
      for (const r of rv) { const f = add({ kind: 'river', cells: r.cells, cell: r.cells[r.cells.length >> 1], size: r.len, river: r.id }); r.feature = f.id; }

      /* growth */
      const big = (kind, test, min, max) => { const L = groups(m, test).list.filter((g) => g.length >= min).sort((a, b) => b.length - a.length).slice(0, max); for (const g of L) add({ kind, cells: g, cell: centre(g), size: g.length, spine: spine(g) }); };
      big('wood', (i) => w.wood[i] > 0.42, 130, 11);
      big('desert', (i) => w.biome[i] === B.DESERT, 90, 3);
      big('steppe', (i) => w.biome[i] === B.STEPPE || w.biome[i] === B.SAVANNA, 190, 4);
      big('heath', (i) => w.biome[i] === B.HEATH, 90, 3);
      big('marsh', (i) => w.biome[i] === B.MARSH, 16, 5);

      /* the coast: sheltered water makes bays, exposed land makes capes */
      const RAY = 16, cs = [], sn = []; for (let k = 0; k < RAY; k++) { cs.push(cos(k / RAY * TAU)); sn.push(sin(k / RAY * TAU)); }
      const gw = Math.ceil(m.W / 5), gh = Math.ceil(m.H / 5), grid = new Int16Array(gw * gh);
      for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const c = nearest(m, i * 5 + 2.5, j * 5 + 2.5); grid[j * gw + i] = w.sea[c] ? -1 : w.landOf[c]; }
      const at = (x, y) => { const i = Math.floor(x / 5), j = Math.floor(y / 5); return i < 0 || j < 0 || i >= gw || j >= gh ? -1 : grid[j * gw + i]; };
      const shut = new Float32Array(n), lee = new Float32Array(n);
      for (let i = 0; i < n; i++) if (w.sea[i] && w.shore[i] < 95) {
        let c = 0, near = 0; for (let k = 0; k < RAY; k++) for (let q = 5; q < 170; q += 6) if (at(X[i] + cs[k] * q, Y[i] + sn[k] * q) >= 0) { c++; if (q < 45) near++; break; }
        shut[i] = c / RAY; lee[i] = near / RAY;
      }
      w.shut = shut; w.lee = lee;
      const bays = groups(m, (i) => w.sea[i] && shut[i] >= 0.6).list.filter((g) => g.length >= 42).sort((a, b) => b.length - a.length).slice(0, 8);
      for (const g of bays) { let c = g[0]; for (const i of g) if (w.shore[i] > w.shore[c]) c = i; add({ kind: g.length > 620 ? 'gulf' : 'bay', cells: g, cell: c, size: g.length, spine: spine(g, (i) => w.shore[i]) }); }
      const capes = [];
      for (let i = 0; i < n; i++) if (!w.sea[i] && w.shore[i] < 7 && w.lands[w.landOf[i]].size > 260) {
        let c = 0; for (let k = 0; k < RAY; k++) { let wetRay = true; for (let q = 9; q <= 48; q += 6) if (at(X[i] + cs[k] * q, Y[i] + sn[k] * q) >= 0) { wetRay = false; break; } if (wetRay) c++; }
        if (c >= 11) capes.push([c + w.shore[i] * 0.01, i]);
      }
      capes.sort((a, b) => b[0] - a[0] || a[1] - b[1]); const kept = [];
      for (const [, i] of capes) if (kept.length < 9 && kept.every((k) => dist(X[k], Y[k], X[i], Y[i]) > 105)) kept.push(i);
      for (const i of kept) { let sx = 0, sy = 0; for (let k = 0; k < RAY; k++) { let q = 9; while (q < 80 && at(X[i] + cs[k] * q, Y[i] + sn[k] * q) < 0) q += 6; if (q >= 48) { sx += cs[k]; sy += sn[k]; } } add({ kind: 'cape', cells: [i], cell: i, size: 1, out: [sx, sy] }); }
      /* straits: two coasts that nearly touch */
      const lab = new Int32Array(n).fill(-1), ld = new Float32Array(n).fill(1e9), H = new Heap(n);
      for (let i = 0; i < n; i++) if (!w.sea[i]) { lab[i] = w.landOf[i]; ld[i] = 0; H.push(0, i); }
      while (H.n) { const i = H.pop(); if (H.key > ld[i] + 1e-3) continue; for (let e = m.off[i]; e < m.off[i + 1]; e++) { const j = m.nbr[e], q = ld[i] + m.len[e]; if (w.sea[j] && q < ld[j]) { ld[j] = q; lab[j] = lab[i]; H.push(q, j); } } }
      w.seaNear = lab;
      const st = []; for (let i = 0; i < n; i++) if (w.sea[i] && ld[i] < 26) for (let e = m.off[i]; e < m.off[i + 1]; e++) { const j = m.nbr[e]; if (w.sea[j] && lab[j] !== lab[i] && Math.min(w.lands[lab[i]].size, w.lands[lab[j]].size) > 90) st.push([ld[i] + ld[j], i]); }
      st.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const sk = [];
      for (const [, i] of st) if (sk.length < 3 && sk.every((k) => dist(X[k], Y[k], X[i], Y[i]) > 160)) sk.push(i);
      for (const i of sk) add({ kind: 'strait', cells: [i], cell: i, size: 1 });
      /* islands other than the main land */
      const isl = w.lands.filter((l) => l.id !== w.main).sort((a, b) => b.size - a.size).slice(0, 12);
      for (const l of isl) { const f = add({ kind: 'island', cells: l.cells, cell: centre(l.cells), size: l.size, land: l.id, spine: l.size > 60 ? spine(l.cells) : null }); l.feature = f.id; }
      /* open seas: the widest water on each side of the sheet */
      const seas = [];
      const boxes = [[0.24, 0.13], [0.76, 0.13], [0.13, 0.5], [0.87, 0.5], [0.24, 0.87], [0.76, 0.87], [0.5, 0.1], [0.5, 0.9]];
      const cand = []; for (let i = 0; i < n; i++) if (w.sea[i] && X[i] > 90 && X[i] < m.W - 90 && Y[i] > 55 && Y[i] < m.H - 55) cand.push([Math.min(w.shore[i], X[i] * 0.9, (m.W - X[i]) * 0.9, Y[i] * 1.5, (m.H - Y[i]) * 1.5), i]);
      cand.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
      for (const [d, i] of cand) { if (seas.length >= 4 || d < 62) break; if (seas.every((k) => dist(X[k], Y[k], X[i], Y[i]) > 430)) { seas.push(i); add({ kind: 'sea', cells: [i], cell: i, size: d, room: d }); } }
      return F;
    }

    /* metal and salt in the ground: metal by faults and ranges, salt by dry shores and shut lakes */
    function deposits(w, r) {
      const m = w.mesh, out = [], n = m.n, want = r.irange(9, 14);
      const cand = []; for (let i = 0; i < n; i++) if (!w.sea[i] && w.lakeOf[i] < 0 && w.surf[i] < w.peakM * 0.72) { const s = w.fault[i] * 0.7 + smooth(150, 900, w.surf[i]) * 0.6; if (s > 0.35) cand.push([s * r.f(), i]); }
      cand.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
      const kinds = r.shuffle(['iron', 'iron', 'tin', 'copper', 'silver', 'gold', 'iron', 'copper', 'silver', 'tin', 'iron']); let k = 0;
      for (const [, i] of cand) { if (out.length >= want - 3) break; if (out.every((d) => dist(m.x[d.cell], m.y[d.cell], m.x[i], m.y[i]) > 78)) out.push({ kind: kinds[k++ % kinds.length], cell: i }); }
      const salt = []; for (let i = 0; i < n; i++) if (!w.sea[i] && w.lakeOf[i] < 0) { let s = 0; if (w.shore[i] < 9 && w.rain[i] < 640 && w.temp[i] > 9) s = 1; for (const l of w.lakes) if (l.closed && dist(m.x[l.cells[0]], m.y[l.cells[0]], m.x[i], m.y[i]) < 60) s = 1.4; if (s) salt.push([s * r.f(), i]); }
      salt.sort((a, b) => b[0] - a[0] || a[1] - b[1]); let c = 0;
      for (const [, i] of salt) { if (c >= 3) break; if (out.every((d) => dist(m.x[d.cell], m.y[d.cell], m.x[i], m.y[i]) > 90)) { out.push({ kind: 'salt', cell: i }); c++; } }
      out.forEach((d, i) => { d.id = i; });
      return out;
    }

    /* everything that may truly be said of a spot */
    function facts(w, c, kind, extra) {
      const m = w.mesh, x = m.x[c], y = m.y[c], S = new Set(), t = w.temp[c], R = w.rain[c], b = w.biome[c], h = w.sea[c] ? 0 : w.surf[c];
      const near = (rad, test) => { const st = [c], seen = new Set(st); while (st.length) { const i = st.pop(); if (test(i)) return true; for (let e = m.off[i]; e < m.off[i + 1]; e++) { const j = m.nbr[e]; if (!seen.has(j) && dist(m.x[j], m.y[j], x, y) < rad) { seen.add(j); st.push(j); } } } return false; };
      const has = (rad, bs) => near(rad, (i) => bs.includes(w.biome[i]));
      const water = kind === 'river' ? extra.river : null;
      const cold = water ? w.temp[water.spring] < 1.5 || t < 5 : t < 5; if (cold) S.add('cold'); if (t > 17) S.add('warm');
      if (has(30, [B.SNOW])) { S.add('white'); S.add('snow'); if (t < 1) S.add('ice'); }
      if (has(16, [B.TAIGA, B.JUNGLE]) || (w.volcano >= 0 && dist(x, y, m.x[w.volcano], m.y[w.volcano]) < 60)) S.add('black');
      if (has(18, [B.DESERT, B.SAVANNA])) S.add('red');
      if (R > 950 && has(14, [B.MEADOW, B.WOOD])) S.add('green');
      if (has(14, [B.HEATH, B.TUNDRA])) S.add('grey');
      if (R > 1500) S.add('rain'); if (R < 460) S.add('dry'); if (R < 560 && t > 12) S.add('sun');
      if (w.sea[c] ? false : h > Math.max(500, w.peakM * 0.3)) S.add('high'); if (!w.sea[c] && h < 45) S.add('low');
      if (w.volcano >= 0 && dist(x, y, m.x[w.volcano], m.y[w.volcano]) < 105) { S.add('fire'); S.add('smoke'); }
      const windy = w.shore[c] < 22 && upwindSea(w, c); if (windy) S.add('wind'); if (w.shore[c] < 26 && t < 9 && R > 700) S.add('mist');
      const fx = x / m.W, fy = y / m.H; if (fy < 0.3) S.add('north'); if (fy > 0.7) S.add('south'); if (fx < 0.27) S.add('west'); if (fx > 0.73) S.add('east');
      if (w.lakes.some((l) => l.closed && l.cells.some((i) => dist(m.x[i], m.y[i], x, y) < 30))) { S.add('bitter'); S.add('salt'); }
      for (const d of w.deposits || []) if (dist(m.x[d.cell], m.y[d.cell], x, y) < 24) S.add(d.kind);
      const wild = [['wolf', [B.TAIGA, B.WOOD, B.HEATH], -9, 13], ['bear', [B.TAIGA, B.WOOD], -9, 12], ['deer', [B.WOOD, B.HEATH, B.MEADOW], -2, 18], ['goat', [B.TUNDRA, B.SCRUB, B.HEATH], -4, 24], ['eagle', [B.TUNDRA, B.SNOW, B.HEATH, B.STEPPE], -9, 22], ['ox', [B.MEADOW, B.SAVANNA], 3, 26], ['boar', [B.WOOD, B.SCRUB], 3, 22], ['hare', [B.MEADOW, B.STEPPE, B.HEATH], -3, 20], ['bee', [B.MEADOW, B.HEATH, B.SCRUB], 5, 24], ['horse', [B.STEPPE, B.SAVANNA], 0, 26], ['snake', [B.DESERT, B.SAVANNA, B.JUNGLE, B.SCRUB], 12, 32], ['heron', [B.MARSH], -2, 28], ['crane', [B.MARSH, B.STEPPE], -2, 26], ['otter', [B.MARSH, B.WOOD], 0, 16],
        ['oak', [B.WOOD], 5, 16], ['pine', [B.TAIGA], -9, 7], ['birch', [B.TAIGA, B.WOOD, B.HEATH], -5, 9], ['willow', [B.MARSH], 2, 18], ['palm', [B.JUNGLE, B.SAVANNA, B.DESERT], 18, 34], ['olive', [B.SCRUB], 12, 24], ['vine', [B.SCRUB, B.MEADOW], 11, 21], ['reed', [B.MARSH], 0, 30], ['heather', [B.HEATH], -5, 12], ['barley', [B.MEADOW], 3, 17], ['apple', [B.MEADOW, B.WOOD], 6, 15], ['thorn', [B.SCRUB, B.STEPPE, B.SAVANNA], 4, 30]];
      const rad = kind === 'river' ? 18 : 13;
      for (const [k, bs, lo, up] of wild) if (t >= lo && t <= up && has(rad, bs)) S.add(k);
      const atSea = w.sea[c] || w.shore[c] < 14;
      if (atSea) { S.add('gull'); if (t < 10) S.add('seal'); if (t < 13) S.add('whale'); }
      if ((kind === 'river' || (w.riverOf[c] >= 0 && w.flow[c] > 4000)) && t < 12 && t > -4) S.add('salmon');
      return S;
    }
    function upwindSea(w, c) { // is there open water within a short sail straight upwind?
      const m = w.mesh; for (let q = 8; q <= 32; q += 6) { const i = nearest(m, m.x[c] - w.wind.x * q, m.y[c] - w.wind.y * q); if (w.sea[i]) return true; } return false;
    }

    /* peoples: hearths on good ground, far apart; the land near each speaks its tongue */
    function peoples(w, r, seed) {
      const m = w.mesh, n = m.n, land = w.lands.reduce((s, l) => s + l.size, 0), k = clamp(Math.round(land / 4200) + r.irange(0, 1), 3, 5);
      const near = Float32Array.from(w.soil); for (let q = 0; q < 6; q++) A.land.blur(m, near);
      const score = (i) => near[i] * 1.6 + (w.riverOf[i] >= 0 ? 0.35 + Math.min(0.5, w.flow[i] / 60000) : 0) + (w.shore[i] < 12 ? 0.25 : 0);
      const picks = [];
      for (let q = 0; q < k; q++) { let b = -1, bs = -1e9; for (let i = 0; i < n; i += 3) { if (w.sea[i] || w.lakeOf[i] >= 0 || w.lands[w.landOf[i]].size < 500) continue; let d = 1e9; for (const p of picks) d = Math.min(d, dist(m.x[i], m.y[i], m.x[p], m.y[p])); const s = score(i) + Math.min(1.9, d / 210) * 1.1 + r.f() * 0.25; if (s > bs && d > 130) { bs = s; b = i; } } if (b >= 0) picks.push(b); }
      const tongues = A.tongue.family(seed, picks.length);
      // travel cost from each hearth, with the sea slow but passable
      const own = new Int8Array(n).fill(-1), cost = new Float32Array(n).fill(1e9), H = new Heap(n);
      picks.forEach((c, i) => { cost[c] = 0; own[c] = i; H.push(0, c); });
      while (H.n) { const i = H.pop(), c0 = H.key; if (c0 > cost[i] + 1e-3) continue; for (let e = m.off[i]; e < m.off[i + 1]; e++) { const j = m.nbr[e]; let c = walk(w, i, e); if (c < 0) c = m.len[e] * 1.15 + (w.sea[i] !== w.sea[j] ? 9 : 0); if (c0 + c < cost[j]) { cost[j] = c0 + c; own[j] = own[i]; H.push(c0 + c, j); } } }
      const out = picks.map((c, i) => {
        const horse = countNear(w, c, 60, (q) => w.biome[q] === B.STEPPE || w.biome[q] === B.SAVANNA) > 0.45, wood = countNear(w, c, 60, (q) => w.wood[q] > 0.42) > 0.4;
        const way = w.shore[c] < 28 ? 'sea' : horse ? 'horse' : w.surf[c] > 350 ? 'hill' : wood ? 'wood' : 'river';
        return { id: i, hearth: c, tongue: tongues[i], way };
      });
      w.peopleOf = own;
      return out;
    }
    function countNear(w, c, rad, test) { const m = w.mesh; let a = 0, b = 0; for (let i = 0; i < m.n; i++) { const dx = m.x[i] - m.x[c]; if (dx > rad || dx < -rad) continue; const dy = m.y[i] - m.y[c]; if (dx * dx + dy * dy > rad * rad || w.sea[i]) continue; b++; if (test(i)) a++; } return b ? a / b : 0; }

    const HEAD = { range: ['ridge', 'mountain'], peak: ['peak', 'mountain'], lake: ['lake'], river: ['river'], wood: ['wood'], desert: ['plain', 'land'], steppe: ['plain'], heath: ['heath'], marsh: ['marsh'], bay: ['bay'], gulf: ['bay'], cape: ['cape'], strait: ['gate'], island: ['island'], sea: ['sea'], pass: ['pass'] };
    const TASTE = { // some descriptions suit some things better
      river: { cold: 3, salmon: 2.4, swift: 2, otter: 2, willow: 2, reed: 1.6, black: 1.4, white: 1.6, low: 0, high: 0, wind: 0, mist: 1, gull: 0.2, ox: 0.6, barley: 0.4, sun: 0.4, smoke: 0.5, long: 6, great: 5, bitter: 0.4, iron: 1.2 },
      peak: { white: 4, eagle: 3, fire: 9, smoke: 9, high: 2, goat: 2, grey: 2, bee: 0, barley: 0, ox: 0, gull: 0, great: 6, wolf: 1.2 },
      range: { white: 3, high: 2.4, eagle: 2, goat: 2, wolf: 2, grey: 2, bee: 0, barley: 0, ox: 0, pine: 1.6, great: 5 },
      wood: { bear: 3, wolf: 3, oak: 3, pine: 3, birch: 2.5, boar: 2, black: 2, deer: 2, bee: 1, gull: 0, salmon: 0, ox: 0, barley: 0, great: 5, horse: 0, eagle: 0.3, iron: 0.5, low: 0.4 },
      sea: { cold: 4, warm: 4, whale: 3, gull: 1, wind: 2, seal: 1.5, north: 3, south: 3, east: 3, west: 3, mist: 2 },
      desert: { red: 5, sun: 4, snake: 3, dry: 1, great: 3 }, steppe: { horse: 5, crane: 2, hare: 2, thorn: 1.4, wind: 1.5, great: 3, long: 0 }, heath: { grey: 3, heather: 4, hare: 2, wind: 2, bee: 2, wolf: 1.4 }, marsh: { heron: 4, crane: 3, willow: 2, reed: 4, mist: 2, otter: 2, black: 1, ox: 0, barley: 0 }
    };

    /* choose words that are true here, in this people's tongue, not yet used anywhere */
    function coin(w, r, reg, L, truth, heads, taste, opt) {
      opt = opt || {}; const max = opt.max || 10, tries = [];
      for (let g = 0; g < 90; g++) {
        const h = r.pick(heads), mods = [...truth].filter((k) => k !== h && (!taste || taste[k] !== 0)); let keys;
        if (opt.fixed && g < opt.fixed.length) keys = opt.fixed[g].slice();
        else if (!mods.length || (opt.loose && g > 60)) keys = [h]; else {
          const a = r.weighted(mods, (k) => ((taste && taste[k]) || 1) * (w.wordUse[k + L.id] ? 0.35 / w.wordUse[k + L.id] : 1)); keys = [a, h];
          if (g > 34) { const b = r.pick(mods); if (b !== a && !clash(a, b)) keys = [a, b, h]; }
        }
        const text = L.compound(keys, opt.plain);
        if (text.length > max + (g > 60 ? 3 : 0) || !reg.ok(text, opt.loose)) continue;
        tries.push({ text, keys, s: text.length + r.f() * 3 + g * 0.2 + reg.alike(text) * 2.2 - (opt.fixed && g < opt.fixed.length ? 5 : 0) });
        if (tries.length >= 5) break;
      }
      if (!tries.length) return null;
      tries.sort((a, b) => a.s - b.s); const t = tries[0]; reg.add(t.text);
      for (const k of t.keys) w.wordUse[k + L.id] = (w.wordUse[k + L.id] || 0) + 1;
      return { text: t.text, keys: t.keys, gloss: gloss(t.keys), tongue: L.id };
    }
    const COL = ['white', 'black', 'red', 'green', 'grey'], DIR = ['north', 'south', 'east', 'west'];
    const clash = (a, b) => (COL.includes(a) && COL.includes(b)) || (DIR.includes(a) && DIR.includes(b)) || (a === 'cold' && b === 'warm') || (a === 'warm' && b === 'cold') || (a === 'dry' && b === 'rain') || (a === 'rain' && b === 'dry');
    const gloss = (k) => { const s = k.join('-'); return s.charAt(0).toUpperCase() + s.slice(1); };

    function nameFeatures(w, r, reg) {
      w.wordUse = {};
      const m = w.mesh, by = {};
      for (const f of w.features) (by[f.kind] = by[f.kind] || []).push(f);
      const rank = {}; for (const k in by) { by[k].sort((a, b) => b.size - a.size || a.id - b.id); by[k].forEach((f, i) => { f.rank = i; }); rank[k] = by[k].length; }
      const order = ['range', 'river', 'lake', 'sea', 'gulf', 'bay', 'island', 'peak', 'wood', 'cape', 'strait', 'marsh', 'desert', 'steppe', 'heath'];
      for (const kind of order) for (const f of by[kind] || []) {
        const c = f.kind === 'range' ? f.top : f.cell; let p = w.peopleOf[c]; if (p < 0) p = 0; f.people = p;
        const L = w.peoples[p].tongue, T = facts(w, kind === 'river' ? riverPlace(w, f) : c, kind, kind === 'river' ? { river: w.rivers[f.river] } : null);
        T.delete('low'); if (kind !== 'range' && kind !== 'peak') T.delete('high');
        if (kind === 'river') { const v = w.rivers[f.river]; if (f.rank === 0) T.add('long'); const drop = (w.surf[v.spring] - 0) / v.len; if (drop > 4.5) T.add('swift'); }
        if (f.rank === 0 && rank[kind] > 1 && kind !== 'river') T.add('great');
        if (kind === 'peak' && !f.fire) { T.delete('fire'); T.delete('smoke'); }
        if (kind === 'lake') { if (!w.lakes[f.lake].closed) { T.delete('bitter'); T.delete('salt'); T.add('still'); } if (f.size > 45) T.add('deep'); }
        for (const k of ['iron', 'tin', 'copper', 'silver', 'gold']) if (['sea', 'gulf', 'bay', 'cape', 'strait', 'steppe', 'desert', 'marsh'].includes(kind)) T.delete(k);
        f.name = coin(w, r, reg, L, T, HEAD[kind], TASTE[kind], { max: kind === 'river' ? 9 : 11, plain: kind === 'river' }) || coin(w, r, reg, w.peoples[(p + 1) % w.peoples.length].tongue, T, HEAD[kind], null, { max: 13, plain: true });
        if (!f.name && kind === 'river') { const at = riverPlace(w, f), gx = m.x[at] / m.W - 0.5, fy = m.y[at] / m.H - 0.5; T.add(Math.abs(gx) > Math.abs(fy) ? (gx < 0 ? 'west' : 'east') : fy < 0 ? 'north' : 'south'); } // nothing else to say of it: say which half of the map it is in
        for (let q = 0; !f.name && q < w.peoples.length; q++) f.name = coin(w, r, reg, w.peoples[(p + q) % w.peoples.length].tongue, T, HEAD[kind], null, { max: 16, plain: true, loose: true });
        if (!f.name) { f.name = { text: '', keys: [], gloss: '', tongue: p }; f.nameless = true; }
        f.label = full(kind, f.name.text, r, f);
      }
      w.features.forEach((f) => { f.x = m.x[f.cell]; f.y = m.y[f.cell]; });
    }
    const riverPlace = (w, f) => { const v = w.rivers[f.river]; return v.cells[Math.floor(v.cells.length * 0.6)]; };

    // how the map writes it in the common tongue
    function full(kind, t, r, f) {
      return { range: `${t} Range`, peak: `Mount ${t}`, lake: `Lake ${t}`, river: `River ${t}`, wood: `${t} Wood`, desert: `${t} Waste`, steppe: `${t} Plain`, heath: `${t} Moor`, marsh: `${t} Fen`, bay: `${t} Bay`, gulf: `Gulf of ${t}`, cape: `Cape ${t}`, strait: `Strait of ${t}`, island: `${t} Isle`, sea: `${t} Sea`, pass: `${t} Pass` }[kind];
    }

    A.places = { walk, makeFeatures, deposits, facts, peoples, coin, gloss, nameFeatures, full, countNear, HEAD, TASTE };
  };
  (root.ATLAS_PARTS = root.ATLAS_PARTS || []).push(factory);
  factory(root.ATLAS = root.ATLAS || {});
  if (typeof module !== 'undefined') module.exports = root.ATLAS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
