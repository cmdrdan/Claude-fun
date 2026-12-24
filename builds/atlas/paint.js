/* Atlas of nowhere: the parts of the map that change with the year.
   Realms are washed in like hand colouring, then roads, sea lanes, towns and
   names go on top. */
(function (root) {
  const factory = function paint(A) {
    'use strict';
    const { clamp, lerp, h2, TAU } = A.core;
    const INK = '#14263b', CHALK = '#f4f6ea', RED = '#d8432b', ROOF2 = '#b8341f', LEMON = '#f5d547';

    /* ---- borders: one pass over the mesh finds every edge where the holder changes ---- */
    function regions(w, lab, spread) {
      const m = w.mesh, L = Int16Array.from(lab), { nx, pv } = A.art;
      // let each realm run a little out to sea; the coast trims it
      for (let k = 0; k < (spread || 2); k++) { const add = []; for (let i = 0; i < m.n; i++) if (L[i] < 0 && w.sea[i] && w.shore[i] < 13) { for (let e = m.off[i]; e < m.off[i + 1]; e++) if (L[m.nbr[e]] >= 0) { add.push(i, L[m.nbr[e]]); break; } } for (let q = 0; q < add.length; q += 2) L[add[q]] = add[q + 1]; }
      const T = m.tri.length, seen = new Uint8Array(T), out = new Map();
      for (let s = 0; s < T; s++) {
        const a = m.tri[s], R = L[a]; if (R < 0 || seen[s] || L[m.tri[nx(s)]] === R) continue;
        const pts = []; let e = s, guard = 0;
        while (!seen[e] && guard++ < 60000) { seen[e] = 1; const p = m.tri[e], q = m.tri[nx(e)]; pts.push((m.x[p] + m.x[q]) / 2, (m.y[p] + m.y[q]) / 2); const e1 = nx(e), e2 = pv(e), f = L[m.tri[e2]] === R ? e1 : e2, o = m.half[f]; if (o < 0) break; e = o; }
        if (pts.length < 8) continue; if (!out.has(R)) out.set(R, []); out.get(R).push(A.art.relax(A.art.relax(pts, 0.5), 0.5));
      }
      const res = []; for (const [R, loops] of out) { const P = new Path2D(); for (const p of loops) { const n = p.length / 2; P.moveTo((p[0] + p[2 * n - 2]) / 2, (p[1] + p[2 * n - 1]) / 2); for (let i = 0; i < n; i++) { const j = (i + 1) % n; P.quadraticCurveTo(p[2 * i], p[2 * i + 1], (p[2 * i] + p[2 * j]) / 2, (p[2 * i + 1] + p[2 * j + 1]) / 2); } P.closePath(); } res.push({ id: R, path: P, hue: w.history.realms[R].hue }); }
      return res;
    }
    function drawRealms(g, S, regs, v, dpr) { // v: { x, y, s } where x,y is the map point at the canvas corner
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, g.canvas.width, g.canvas.height); if (!regs.length) return;
      const k = v.s * dpr; g.setTransform(k, 0, 0, k, -v.x * k, -v.y * k); g.save(); g.clip(S.landPath, 'evenodd'); g.lineJoin = 'round';
      for (const r of regs) { g.fillStyle = A.art.HUES[r.hue % A.art.HUES.length][0]; g.globalAlpha = 0.14; g.fill(r.path); }
      g.restore();
    }
    // the painted edge: a band of colour just inside each border, then a pen line on it
    function drawEdges(g, S, regs, v) {
      if (!regs.length) return; const u = clamp(Math.pow(v.s, 0.25), 0.7, 1.4) / v.s; g.save(); g.clip(S.landPath, 'evenodd'); g.lineJoin = 'round';
      for (const r of regs) { g.save(); g.clip(r.path); g.strokeStyle = A.art.HUES[r.hue % A.art.HUES.length][0]; g.globalAlpha = 0.3; g.lineWidth = 19 * u; g.stroke(r.path); g.globalAlpha = 0.62; g.lineWidth = 9 * u; g.stroke(r.path); g.restore(); }
      g.globalAlpha = 0.95; for (const r of regs) { g.strokeStyle = A.art.HUES[r.hue % A.art.HUES.length][1]; g.lineWidth = 1.4 * u; g.setLineDash([6 * u, 2.6 * u, 1.3 * u, 2.6 * u]); g.stroke(r.path); }
      g.setLineDash([]); g.restore();
    }

    /* ---- roads and sea lanes: shared stretches share one line ---- */
    function network(w) {
      const m = w.mesh, H = w.history;
      const ease = (list, rounds) => {
        const nb = new Map(), pin = new Set(); for (const r of list) { pin.add(r.cells[0]); pin.add(r.cells[r.cells.length - 1]); for (let i = 1; i < r.cells.length; i++) { const a = r.cells[i - 1], b = r.cells[i]; if (!nb.has(a)) nb.set(a, new Set()); if (!nb.has(b)) nb.set(b, new Set()); nb.get(a).add(b); nb.get(b).add(a); } }
        let P = new Map(); for (const c of nb.keys()) P.set(c, [m.x[c], m.y[c]]);
        for (let k = 0; k < rounds; k++) { const Q = new Map(); for (const [c, set] of nb) { const p = P.get(c); if (pin.has(c)) { Q.set(c, p); continue; } let x = 0, y = 0; for (const b of set) { const q = P.get(b); x += q[0]; y += q[1]; } Q.set(c, [p[0] * 0.45 + x / set.size * 0.55, p[1] * 0.45 + y / set.size * 0.55]); } P = Q; }
        return P;
      };
      const town = (t) => [H.towns[t].x, H.towns[t].y], build = (list, rounds) => { const P = ease(list, rounds); return list.map((r) => { const q = new Path2D(), pts = r.cells.map((c) => P.get(c)); pts[0] = town(r.a); pts[pts.length - 1] = town(r.b); if (Math.abs(m.x[r.cells[0]] - pts[0][0]) + Math.abs(m.y[r.cells[0]] - pts[0][1]) > 12) pts.reverse(); q.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i++) q.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); q.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]); return { r, q, pts }; }); };
      return { roads: build(H.roads, 4), lanes: build(H.lanes, 14) };
    }
    function drawRoads(g, N, y, v, shown) {
      const o = A.when.open, big = (r) => shown.has(r.a) || shown.has(r.b); g.lineCap = g.lineJoin = 'round';
      const P = new Path2D(), Q = new Path2D(), old = new Path2D(); for (const { r, q } of N.roads) { if (r.year > y) continue; if (!o(r, y)) { if (v.s > 1.3) old.addPath(q); } else if (v.s > 0.62 || big(r)) P.addPath(q); }
      for (const { r, q } of N.lanes) if (o(r, y) && (v.s > 0.62 || big(r))) Q.addPath(q);
      const u = clamp(Math.pow(v.s, 0.3), 0.72, 1.5);
      g.strokeStyle = 'rgba(232,246,236,.86)'; g.lineWidth = 1.35 * u / v.s; g.setLineDash([0.1 / v.s, 4.6 * u / v.s]); g.stroke(Q); g.setLineDash([]);
      g.strokeStyle = 'rgba(20,38,59,.45)'; g.lineWidth = 1 / v.s; g.setLineDash([2 / v.s, 4 / v.s]); g.stroke(old); g.setLineDash([]);
      g.strokeStyle = 'rgba(250,248,226,.9)'; g.lineWidth = 3.3 * u / v.s; g.stroke(P); g.strokeStyle = RED; g.lineWidth = 1.45 * u / v.s; g.stroke(P);
    }

    /* ---- little houses ---- */
    function house(g, x, y, W, tone) { // x,y: middle of the foot
      const f = W * 0.44, H = W * 0.42, r = W * 0.42, x0 = x - W / 2, dx = W - f; g.lineWidth = Math.max(0.5, W * 0.075); g.strokeStyle = INK; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(x0 + f, y); g.lineTo(x0 + W, y); g.lineTo(x0 + W, y - H); g.lineTo(x0 + f, y - H); g.closePath(); g.fillStyle = '#cfd6da'; g.fill(); g.stroke();
      g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + f, y); g.lineTo(x0 + f, y - H); g.lineTo(x0 + f / 2, y - H - r); g.lineTo(x0, y - H); g.closePath(); g.fillStyle = '#fffdf2'; g.fill(); g.stroke();
      g.beginPath(); g.moveTo(x0 + f / 2, y - H - r); g.lineTo(x0 + f / 2 + dx, y - H - r); g.lineTo(x0 + W + W * 0.04, y - H); g.lineTo(x0 + f, y - H); g.closePath(); g.fillStyle = tone ? ROOF2 : RED; g.fill(); g.stroke();
    }
    function tower(g, x, y, W, H, col) { g.lineWidth = Math.max(0.55, W * 0.12); g.strokeStyle = INK; g.fillStyle = '#fffdf2'; g.fillRect(x - W / 2, y - H, W, H); g.fillStyle = 'rgba(127,141,176,.75)'; g.fillRect(x + W * 0.08, y - H, W * 0.42, H); g.strokeRect(x - W / 2, y - H, W, H); g.beginPath(); g.moveTo(x - W * 0.66, y - H); g.lineTo(x, y - H - W * 1.5); g.lineTo(x + W * 0.66, y - H); g.closePath(); g.fillStyle = col || '#2f6f8a'; g.fill(); g.stroke(); }
    function dome(g, x, y, W) { g.lineWidth = Math.max(0.55, W * 0.08); g.strokeStyle = INK; g.fillStyle = '#fffdf2'; g.fillRect(x - W / 2, y - W * 0.5, W, W * 0.5); g.strokeRect(x - W / 2, y - W * 0.5, W, W * 0.5); g.beginPath(); g.arc(x, y - W * 0.5, W * 0.42, Math.PI, 0); g.closePath(); g.fillStyle = '#e9b92c'; g.fill(); g.stroke(); g.beginPath(); g.moveTo(x, y - W * 0.92); g.lineTo(x, y - W * 1.25); g.stroke(); }
    function lighthouse(g, x, y, H) { const a = H * 0.17, b = H * 0.1; g.lineWidth = Math.max(0.55, H * 0.045); g.strokeStyle = INK; g.beginPath(); g.moveTo(x - a, y); g.lineTo(x - b, y - H * 0.74); g.lineTo(x + b, y - H * 0.74); g.lineTo(x + a, y); g.closePath(); g.fillStyle = '#fffdf2'; g.fill(); g.save(); g.clip(); g.fillStyle = RED; g.fillRect(x - a, y - H * 0.28, a * 2, H * 0.14); g.fillRect(x - a, y - H * 0.58, a * 2, H * 0.14); g.restore(); g.stroke(); g.fillStyle = LEMON; g.fillRect(x - b, y - H * 0.9, b * 2, H * 0.16); g.strokeRect(x - b, y - H * 0.9, b * 2, H * 0.16); g.beginPath(); g.moveTo(x - b * 1.4, y - H * 0.9); g.lineTo(x, y - H * 1.06); g.lineTo(x + b * 1.4, y - H * 0.9); g.closePath(); g.fillStyle = INK; g.fill(); }
    function boat(g, x, y, u) { g.strokeStyle = INK; g.lineWidth = 0.6 * u; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - 4 * u, y - 1.4 * u); g.quadraticCurveTo(x, y + 2.4 * u, x + 4.4 * u, y - 1.8 * u); g.closePath(); g.fillStyle = '#8a4c22'; g.fill(); g.stroke(); g.beginPath(); g.moveTo(x - 0.2 * u, y - 1.6 * u); g.lineTo(x - 0.2 * u, y - 8.6 * u); g.quadraticCurveTo(x + 4.6 * u, y - 5.4 * u, x + 3.6 * u, y - 2.2 * u); g.closePath(); g.fillStyle = '#fffdf2'; g.fill(); g.stroke(); }
    const flag = (g, x, y, u, hue) => { const c = A.art.HUES[hue % A.art.HUES.length]; g.strokeStyle = INK; g.lineWidth = 0.9 * u; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 13 * u); g.stroke(); g.beginPath(); g.moveTo(x, y - 13 * u); g.lineTo(x + 10 * u, y - 12.2 * u); g.lineTo(x + 7.4 * u, y - 9.8 * u); g.lineTo(x + 10 * u, y - 7.2 * u); g.lineTo(x, y - 6.6 * u); g.closePath(); g.fillStyle = c[1]; g.fill(); g.lineWidth = 0.6 * u; g.stroke(); };

    const cache = new Map();
    /* one town, drawn once for each look it can have */
    function townSprite(make, q, t, y, L, dpr, hue) {
      const has = (k) => t.works.some((x) => x.kind === k && x.year <= y && (x.end === null || x.end === undefined || x.end > y)), walls = has('walls'), temple = has('temple') || has('library'), star = has('tower'), more = L >= 5 ? 2 : L >= 3 ? 1 : 0;
      const key = [t.id, q.k, more, walls, temple, star, q.cap ? hue : -1, q.g.toFixed(2), dpr].join(); if (cache.has(key)) return cache.get(key);
      const g0 = q.g, [rx, ry] = A.labels.ICON[q.k], W = (rx * 2 + 26) * g0, H = (ry * 2 + 44) * g0, c = make(Math.ceil(W * dpr), Math.ceil(H * dpr)), g = c.getContext('2d'), ox = W / 2, oy = H - (ry * 0.6 + 6) * g0; g.setTransform(dpr * g0, 0, 0, dpr * g0, ox * dpr, oy * dpr); g.lineCap = 'round';
      const n = [[1, 3, 6, 10, 15], [2, 5, 10, 17, 26], [4, 9, 17, 28, 42]][more][q.k], hw = [[6.4, 6, 5.6, 5.4, 5.4], [4.6, 4.7, 4.5, 4.4, 4.4], [3.4, 3.6, 3.5, 3.5, 3.5]][more][q.k], P = [];
      g.fillStyle = 'rgba(240,238,200,.62)'; g.beginPath(); g.ellipse(0, -ry * 0.25, rx * 1.1, ry * 0.88, 0, 0, TAU); g.fill();
      for (let i = 0; i < n; i++) { const a = i * 2.39996 + t.id, r = Math.sqrt((i + 0.35) / n); P.push([Math.cos(a) * r * (rx - hw * 0.45), Math.sin(a) * r * ry * 0.62 - ry * 0.1 + hw * 0.3, i]); }
      if (n === 1) { P[0][0] = 0; P[0][1] = hw * 0.35; } const tall = [1, 0.86, 0.72][more]; P.sort((a, b) => a[1] - b[1]);
      if (walls && q.k > 1) { g.strokeStyle = INK; g.lineWidth = 1.1; g.beginPath(); g.ellipse(0, -ry * 0.25, rx * 1.1, ry * 0.9, 0, Math.PI, TAU); g.stroke(); }
      let done = false; for (const [x, yy, i] of P) { if (!done && yy > -ry * 0.1) { done = true; if (temple && q.k > 0) dome(g, rx * 0.34, -ry * 0.05, (rx * 0.5 + 2.4) * tall); if (q.k >= 2) tower(g, -rx * 0.22, -ry * 0.08, (2.6 + q.k * 0.35) * tall, (5 + q.k * 1.7) * tall); if (q.k >= 4) tower(g, rx * 0.06, -ry * 0.16, 3.4 * tall, 13 * tall, RED); if (star) tower(g, rx * 0.66, 0, 2.6, 10, '#6d3fa0'); } house(g, x, yy, hw * (0.92 + 0.2 * h2(t.id, i)), h2(t.id, i + 9) > 0.62); }
      if (walls && q.k > 1) { const st = 11; g.beginPath(); for (let k = 0; k <= st; k++) { const a = k / st * Math.PI, x = Math.cos(a) * rx * 1.1, yy = -ry * 0.25 + Math.sin(a) * ry * 0.9; g[k ? 'lineTo' : 'moveTo'](x, yy); } g.strokeStyle = INK; g.lineWidth = 2.9; g.stroke(); g.strokeStyle = '#d9d6c4'; g.lineWidth = 1.8; g.stroke(); g.fillStyle = INK; for (let k = 1; k < st; k += 1) { const a = k / st * Math.PI; g.fillRect(Math.cos(a) * rx * 1.1 - 0.4, -ry * 0.25 + Math.sin(a) * ry * 0.9 - 1.1, 0.8, 1.2); } }
      if (q.cap) flag(g, -rx * 0.22, -((5 + q.k * 1.7) + 3) * tall, 0.95 * tall, hue);
      const sp = { c, W, H, ox, oy }; cache.set(key, sp); if (cache.size > 900) cache.delete(cache.keys().next().value); return sp;
    }

    /* ---- lettering ---- */
    const STYLE = {
      town: { f: '', ink: INK, halo: 'rgba(245,247,228,.92)', w: 3.2 }, ruin: { f: 'italic ', ink: '#4c5667', halo: 'rgba(245,247,228,.85)', w: 2.8 }, realm: { f: '', ink: INK, halo: 'rgba(247,248,232,.62)', w: 3.4 },
      sea: { f: 'italic ', ink: '#e4f5ec' }, gulf: { f: 'italic ', ink: '#0f3f57', halo: 'rgba(232,242,228,.9)', w: 3 }, bay: { f: 'italic ', ink: '#0f3f57', halo: 'rgba(232,242,228,.9)', w: 3 }, strait: { f: 'italic ', ink: '#0f3f57', halo: 'rgba(232,242,228,.9)', w: 3 },
      cape: { f: 'italic ', ink: INK, halo: 'rgba(245,247,228,.9)', w: 2.8 }, island: { f: 'italic ', ink: INK, halo: 'rgba(245,247,228,.85)', w: 3 }, lake: { f: 'italic ', ink: '#0f3f57', halo: 'rgba(226,240,226,.92)', w: 3 }, river: { f: 'italic ', ink: '#0d4664', halo: 'rgba(238,244,220,.9)', w: 2.8 },
      range: { f: '', ink: '#343763', halo: 'rgba(246,246,232,.88)', w: 3.6 }, peak: { f: 'italic ', ink: '#343763', halo: 'rgba(246,246,232,.92)', w: 3 }, pass: { f: 'italic ', ink: '#343763', halo: 'rgba(246,246,232,.92)', w: 3 }, wood: { f: '', ink: '#1c4027', halo: 'rgba(224,236,192,.9)', w: 3.2 }, desert: { f: '', ink: '#6b3f12', halo: 'rgba(250,232,176,.85)', w: 3 }, steppe: { f: '', ink: '#5a4a10', halo: 'rgba(246,238,190,.85)', w: 3 }, heath: { f: '', ink: '#5b3357', halo: 'rgba(238,230,226,.88)', w: 3 }, marsh: { f: 'italic ', ink: '#14504f', halo: 'rgba(222,238,218,.9)', w: 3 }
    };
    const FONT = 'Fondamento, "Gill Sans", "Gill Sans MT", Optima, "Trebuchet MS", sans-serif';
    function label(g, l) { // in pixels of the zoom step
      const st = STYLE[l.kind], wet = l.wet && (l.kind === 'town' || l.kind === 'bay' || l.kind === 'gulf' || l.kind === 'strait' || l.kind === 'cape' || l.kind === 'island' || l.kind === 'ruin'), ink = wet ? '#eefaf3' : l.kind === 'realm' ? A.art.HUES[l.hue % A.art.HUES.length][2] : st.ink, halo = wet ? 'rgba(24,78,96,.72)' : st.halo; g.font = st.f + l.size.toFixed(2) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.fillStyle = ink; g.strokeStyle = halo || ''; g.lineWidth = st.w || 0;
      if (l.glyphs) { const d = l.size * 0.25; for (let k = halo ? 0 : 1; k < 2; k++) for (const q of l.glyphs) { const c = Math.cos(q.a), s = Math.sin(q.a); g.save(); g.transform(c, s, -s, c, q.x, q.y); if (k) g.fillText(q.c, 0, d); else g.strokeText(q.c, 0, d); g.restore(); } }
      else { if (halo) g.strokeText(l.text, l.x, l.y); g.fillText(l.text, l.x, l.y); }
    }

    // which way the open water lies from a harbour, and how far
    function seaward(S, t) {
      S.quays = S.quays || {}; if (S.quays[t.id] !== undefined) return S.quays[t.id]; const w = S.w, m = w.mesh; let x = 0, y = 0, n = 0, near = 1e9;
      for (let i = 0; i < m.n; i++) if (w.sea[i]) { const dx = m.x[i] - t.x, dy = m.y[i] - t.y, d = dx * dx + dy * dy; if (d < 400) { x += dx; y += dy; n++; if (d < near) near = d; } }
      const r = Math.sqrt(x * x + y * y); return (S.quays[t.id] = n && r ? [x / r, y / r, Math.sqrt(near)] : null);
    }

    /* everything above the colouring, for the part of the map in view */
    function drawOver(g, S, N, plan, y, v, dpr, o) {
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, g.canvas.width, g.canvas.height); const k = v.s * dpr, T = S.w.history.towns, W = g.canvas.width / dpr / v.s, H = g.canvas.height / dpr / v.s;
      g.setTransform(k, 0, 0, k, -v.x * k, -v.y * k); const shown = new Set(plan.icons.map((q) => q.town)); if (o.regs) drawEdges(g, S, o.regs, v); if (o.roads !== false) drawRoads(g, N, y, v, shown);
      const z = v.s / plan.s * dpr; g.setTransform(z, 0, 0, z, -v.x * k, -v.y * k); const x0 = v.x * plan.s, y0 = v.y * plan.s, x1 = x0 + W * plan.s, y1 = y0 + H * plan.s, L = plan.L;
      for (const q of plan.icons.slice().sort((a, b) => a.y - b.y)) {
        if (q.x < x0 - 60 || q.x > x1 + 60 || q.y < y0 - 60 || q.y > y1 + 60) continue; const t = T[q.town];
        if (q.ruin) { ruin(g, q.x, q.y, q.g); continue; }
        const R = A.when.realmOf(t, y), sp = townSprite(S.make, q, t, y, L, Math.min(3, dpr * 1.25), R >= 0 ? S.w.history.realms[R].hue : 0);
        if (L >= 1 && t.harbour && q.k >= 2) { const f = seaward(S, t), d = f && Math.max(f[2] * plan.s + 9, A.labels.ICON[q.k][0] * q.g + 9); if (f && S.isSea((q.x + f[0] * d) / plan.s, (q.y + f[1] * d) / plan.s)) boat(g, q.x + f[0] * d, q.y + f[1] * d + 2, 0.95 * q.g); }
        g.drawImage(sp.c, q.x - sp.ox, q.y - sp.oy, sp.W, sp.H);
        if (q.light) lighthouse(g, q.x + (A.labels.ICON[q.k][0] + 4.5) * q.g, q.y + 3 * q.g, 15 * q.g);
      }
      for (const l of plan.labels) if (l.x1 > x0 && l.x0 < x1 && l.y1 > y0 && l.y0 < y1) label(g, l);
    }
    function ruin(g, x, y, u) { g.strokeStyle = INK; g.fillStyle = '#dfe2da'; g.lineWidth = 0.8 * u; g.beginPath(); g.moveTo(x - 6 * u, y + 2 * u); g.lineTo(x - 6 * u, y - 6 * u); g.lineTo(x - 3.6 * u, y - 7.4 * u); g.lineTo(x - 3.6 * u, y + 2 * u); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x + 2.4 * u, y + 2 * u); g.lineTo(x + 2.4 * u, y - 3.4 * u); g.lineTo(x + 5 * u, y - 2.4 * u); g.lineTo(x + 5 * u, y + 2 * u); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x - 8 * u, y + 2.2 * u); g.lineTo(x + 7 * u, y + 2.2 * u); g.stroke(); }

    /* ---- arms: every realm has a shield, made from its number and its colours ---- */
    function arms(g, R, x, y, W) {
      const H = W * 1.18, c = A.art.HUES[R.hue % A.art.HUES.length], q = (k) => h2(R.id * 7 + R.founded, k), metal = q(1) > 0.5 ? '#f7f3df' : '#f2cc3f', col = c[1], [a, b] = q(2) > 0.5 ? [metal, col] : [col, metal], kind = Math.floor(q(3) * 10);
      const P = new Path2D(); P.moveTo(x, y); P.lineTo(x + W, y); P.lineTo(x + W, y + H * 0.5); P.quadraticCurveTo(x + W, y + H * 0.84, x + W / 2, y + H); P.quadraticCurveTo(x, y + H * 0.84, x, y + H * 0.5); P.closePath();
      g.save(); g.clip(P); g.fillStyle = a; g.fillRect(x, y, W, H); g.fillStyle = b; g.strokeStyle = b; g.lineCap = 'butt'; g.lineJoin = 'miter'; const X = (u) => x + u * W, Y = (u) => y + u * H; g.beginPath();
      if (kind === 0) g.rect(X(0.5), y, W / 2, H); else if (kind === 1) g.rect(x, Y(0.36), W, H * 0.26); else if (kind === 2) { g.moveTo(X(-0.1), Y(0.08)); g.lineTo(X(0.22), Y(-0.1)); g.lineTo(X(1.1), Y(0.72)); g.lineTo(X(0.8), Y(0.95)); } else if (kind === 3) { g.moveTo(X(0.5), Y(0.26)); g.lineTo(X(1.05), Y(0.66)); g.lineTo(X(1.05), Y(0.9)); g.lineTo(X(0.5), Y(0.5)); g.lineTo(X(-0.05), Y(0.9)); g.lineTo(X(-0.05), Y(0.66)); }
      else if (kind === 4) { g.rect(X(0.38), y, W * 0.24, H); g.rect(x, Y(0.3), W, W * 0.24); } else if (kind === 5) { for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) if ((i + j) & 1) g.rect(X(i / 4), Y(j / 4.7), W / 4 + 0.3, H / 4.7 + 0.3); } else if (kind === 6) { g.rect(x, y, W, H * 0.3); } else if (kind === 7) { g.moveTo(X(0.06), y); g.lineTo(X(0.94), y); g.lineTo(X(0.5), Y(0.86)); } else if (kind === 8) for (let i = 0; i < 3; i++) g.rect(X(0.14 + i * 0.29), y, W * 0.14, H); else for (let i = 0; i < 3; i++) g.rect(x, Y(0.12 + i * 0.28), W, H * 0.13);
      g.closePath(); g.fill();
      // a charge, in ink or in the other colour
      const ch = Math.floor(q(4) * 7), cx = X(kind === 6 ? 0.5 : 0.5), cy = Y(kind === 6 ? 0.6 : 0.46), r = W * (kind === 6 ? 0.2 : 0.19), on = kind === 6 ? b : INK; g.fillStyle = on; g.strokeStyle = on;
      const disc = () => { if (kind !== 6) { g.save(); g.fillStyle = metal === '#f7f3df' ? '#f7f3df' : '#fff6cf'; g.beginPath(); g.arc(cx, cy, r * 1.5, 0, TAU); g.fill(); g.strokeStyle = INK; g.lineWidth = W * 0.022; g.stroke(); g.restore(); } };
      if (ch < 6) { disc(); g.beginPath(); if (ch === 0) for (let k = 0; k < 10; k++) { const an = k / 10 * TAU - TAU / 4, z = k & 1 ? r * 0.44 : r * 1.12; g[k ? 'lineTo' : 'moveTo'](cx + Math.cos(an) * z, cy + Math.sin(an) * z); } else if (ch === 1) { g.arc(cx, cy, r, 0.5, TAU - 0.5); g.arc(cx + r * 0.42, cy, r * 0.76, TAU - 0.7, 0.7, true); } else if (ch === 2) { g.rect(cx - r * 0.72, cy - r * 0.5, r * 1.44, r * 1.4); for (let k = 0; k < 3; k++) g.rect(cx - r * 0.72 + k * r * 0.54, cy - r * 0.95, r * 0.36, r * 0.5); } else if (ch === 3) { g.moveTo(cx - r, cy + r * 0.1); g.quadraticCurveTo(cx - r * 0.2, cy - r * 0.9, cx + r * 0.7, cy); g.lineTo(cx + r * 1.15, cy - r * 0.42); g.lineTo(cx + r * 1.15, cy + r * 0.5); g.lineTo(cx + r * 0.7, cy + r * 0.12); g.quadraticCurveTo(cx - r * 0.2, cy + r * 0.95, cx - r, cy + r * 0.1); } else if (ch === 4) { g.moveTo(cx, cy - r * 1.15); g.lineTo(cx + r * 0.85, cy + r * 0.1); g.lineTo(cx + r * 0.2, cy + r * 0.1); g.lineTo(cx + r * 0.2, cy + r); g.lineTo(cx - r * 0.2, cy + r); g.lineTo(cx - r * 0.2, cy + r * 0.1); g.lineTo(cx - r * 0.85, cy + r * 0.1); } else { g.moveTo(cx - r, cy + r * 0.8); g.lineTo(cx - r * 1.05, cy - r * 0.6); g.lineTo(cx - r * 0.45, cy); g.lineTo(cx, cy - r * 0.95); g.lineTo(cx + r * 0.45, cy); g.lineTo(cx + r * 1.05, cy - r * 0.6); g.lineTo(cx + r, cy + r * 0.8); } g.closePath(); g.fill(); }
      g.restore(); g.strokeStyle = INK; g.lineWidth = Math.max(1, W * 0.045); g.stroke(P);
    }

    A.paint = { regions, drawRealms, network, drawOver, arms, label, lighthouse, boat, STYLE, FONT };
  };
  (root.ATLAS_PARTS = root.ATLAS_PARTS || []).push(factory);
  factory(root.ATLAS = root.ATLAS || {});
  if (typeof module !== 'undefined') module.exports = root.ATLAS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
