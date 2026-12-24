// Only stone: the drawing. Everything is drawn in metres, y up; the chalk is laid on afterwards.
(function (root) {
  'use strict';
  const S = root.Stone, ch = root.ch, TAU = Math.PI * 2, mix = S.mix, clamp = S.clamp;
  const rng = seed => { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const path = (g, p, open) => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); if (!open) g.closePath(); };

  // Where things are on the page: scale (page pixels in a metre) and the place of x = 0, y = 0.
  function view(w, h, q, room) {
    const tall = h > w * 1.15, side = tall ? 1.7 : Math.max(5.2, q.gap * 0.36), wide = q.gap + 2 * side, free = h - room.top - room.bottom, high = Math.max(...q.road.map(p => p[1])) + 2.9;
    const k = Math.min(w / wide, free * 0.80 / high), level = room.top + free * (tall ? 0.66 : 0.76);
    return { k, x: w / 2, y: Math.min(level, h - room.bottom - 26), w, h };
  }

  // --- what never moves: sky, hills, banks -------------------------------------
  function backdrop(g, v, dpr, q, seed) {
    const r = rng(seed * 7919 + 13), W = v.w, H = v.h, L = v.y, k = v.k;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    // sky: darker toward the top, with a few big clouds
    const sky = g.createLinearGradient(0, 0, 0, L); sky.addColorStop(0, ch(0, 0.16)); sky.addColorStop(0.55, ch(0, 0.03)); sky.addColorStop(1, ch(0.14, 0)); g.fillStyle = sky; g.fillRect(0, 0, W, L);
    const unit = Math.min(W, 900) / 10;
    for (let c = 0; c < 3; c++) { const cx = W * (0.12 + 0.36 * c + (r() - 0.5) * 0.16), cy = L * (0.16 + r() * 0.2), s = unit * (0.6 + r() * 0.5); cloud(g, r, cx, cy, s); }
    // hills, far to near
    const up = Math.max(...q.road.map(p => p[1])) * k;              // the far hills look over the banks
    for (let n = 0; n < 3; n++) {
      const base = L + 2, amp = [up * 1.12 + 1.5 * k, up * 0.9 + 0.3 * k, up * 0.30][n], a = r() * 9, b = r() * 9, f = (n * 0.7 + 1.5) / Math.max(700, W), y = x => base - amp * (0.70 + 0.20 * Math.sin(x * f * 4.2 + a) + 0.10 * Math.sin(x * f * 9.7 + b) + 0.03 * Math.sin(x * f * 23 + a));
      g.beginPath(); g.moveTo(0, L + 2); for (let x = 0; x <= W; x += 6) g.lineTo(x, y(x)); g.lineTo(W, L + 2); g.closePath();
      const s = g.createLinearGradient(0, base - amp, 0, L); s.addColorStop(0, ch([0.16, 0.12, 0.06][n], [0.10, 0.17, 0.30][n])); s.addColorStop(1, ch([0.42, 0.30, 0.14][n], [0, 0.03, 0.14][n])); g.fillStyle = s; g.fill();
      g.beginPath(); for (let x = 0; x <= W; x += 6) x ? g.lineTo(x, y(x)) : g.moveTo(x, y(x)); g.strokeStyle = ch(0, [0.42, 0.55, 0.75][n]); g.lineWidth = [0.8, 1, 1.3][n]; g.stroke();
      for (let i = 0; i < [16, 12, 0][n]; i++) { const x = r() * W, z = y(x), d = amp * (0.1 + 0.25 * r()); g.beginPath(); g.moveTo(x, z + 1); g.quadraticCurveTo(x + d * 0.25, z + d * 0.4, x + d * (0.2 + 0.5 * r()), z + d); g.strokeStyle = ch(0, 0.32); g.lineWidth = 1; g.stroke(); }
      if (n === 1) town(g, r, v.x + (r() - 0.5) * q.gap * 0.5 * k, y, unit * 0.3);
      if (n === 2) for (let i = 0; i < 16; i++) { const x = r() * W; tree(g, r, x, y(x) + 2, unit * 0.34 * (0.6 + r() * 0.6), r() < 0.45); }
      if (n === 1) for (let i = 0; i < 9; i++) { const x = r() * W; tree(g, r, x, y(x) + 1, unit * 0.13 * (0.7 + r() * 0.5), r() < 0.4); }
    }
    // the river: a hole in the paint; the chalk painter fills it with water and a reflection
    g.clearRect(0, L, W, H - L);
    g.setTransform(dpr * k, 0, 0, -dpr * k, dpr * v.x, dpr * v.y);
    const far = W / k + 4, deep = -(H - L) / k - 1;
    for (const s of [-1, 1]) bank(g, r, q, s, far, deep, k);
  }
  function cloud(g, r, x, y, s) { for (let i = 0; i < 16; i++) { const a = i / 15 * 2 - 1, d = (1 - a * a), R = s * (0.25 + d * (0.42 + r() * 0.3)), px = x + a * s * 2.2, py = y - d * s * 0.32 * r(); const e = g.createRadialGradient(px, py - R * 0.25, 0, px, py, R); e.addColorStop(0, 'rgba(190,0,0,.42)'); e.addColorStop(0.7, 'rgba(120,0,0,.20)'); e.addColorStop(1, 'rgba(60,0,0,0)'); g.fillStyle = e; g.beginPath(); g.arc(px, py, R, 0, TAU); g.fill(); } }
  function tree(g, r, x, y, s, slim) {
    g.fillStyle = ch(0.05, 0.62); g.strokeStyle = ch(0, 0.9); g.lineWidth = Math.max(0.7, s * 0.05); g.beginPath();
    if (slim) { g.moveTo(x - s * 0.17, y); g.quadraticCurveTo(x - s * 0.26, y - s * 1.1, x, y - s * 2); g.quadraticCurveTo(x + s * 0.26, y - s * 1.1, x + s * 0.17, y); g.closePath(); g.fill(); g.stroke(); return; }
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, R = s * (0.52 + 0.12 * r()); i ? g.lineTo(x + Math.cos(a) * R, y - s * 0.95 + Math.sin(a) * R * 0.85) : g.moveTo(x + R, y - s * 0.95); } g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - s * 0.6); g.lineWidth *= 2; g.stroke();
    g.fillStyle = ch(0.45, 0.12); g.beginPath(); g.ellipse(x - s * 0.16, y - s * 1.12, s * 0.22, s * 0.15, -0.5, 0, TAU); g.fill();
  }
  function town(g, r, x, y, s) { g.lineWidth = 0.9; for (let i = 0; i < 9; i++) { const px = x + (i - 4) * s * 0.42, w = s * (0.3 + r() * 0.2), h = s * (i === 4 ? 1.8 : i === 6 ? 1.2 : 0.35 + r() * 0.4), b = y(px) + 3; g.fillStyle = ch(0.62, 0.02); g.strokeStyle = ch(0, 0.55); g.beginPath(); g.moveTo(px - w / 2, b); g.lineTo(px - w / 2, b - h); g.lineTo(px, b - h - w * (i === 4 ? 1.1 : 0.45)); g.lineTo(px + w / 2, b - h); g.lineTo(px + w / 2, b); g.fill(); g.stroke(); } }

  // A bank: rock up to the feet of the arch, earth and grass up to the road.
  function bank(g, r, q, s, far, deep, k) {
    const e = s * q.gap / 2, foot = q.foot[s < 0 ? 0 : 1], soft = q.soft, line = 1 / k, road = x => S.along(q.road, x), p = [];
    // outline, from the water up
    p.push([e + s * 0.1, deep], [e - s * 0.25, -0.35], [e - s * 0.12, 0.05]);
    if (!soft) p.push([e, foot], [e + s * 0.02, foot]); else p.push([e + s * 0.1, soft.foot], [e + s * 0.3, soft.foot + 0.1]);
    for (let i = 0; i <= 40; i++) { const x = e + s * (i / 40) * (far - Math.abs(e)); p.push([x, road(x) - 0.06 + (i ? Math.sin(x * 2.1) * 0.02 : 0)]); }
    p.push([s * far, deep]);
    const wide = Math.min(far - Math.abs(e), Math.max(5, q.gap * 0.42)), shade = g.createLinearGradient(e, 0, e + s * wide, 0); shade.addColorStop(0, soft ? ch(0.08, 0.40) : ch(0.10, 0.46)); shade.addColorStop(0.35, ch(0.08, 0.30)); shade.addColorStop(1, ch(0.02, 0.13));
    path(g, p); g.fillStyle = shade; g.fill(); g.save(); g.clip();
    // living rock near the water: rough blocks in leaning layers, fewer and fewer away from the river
    const lean = s * 0.10, lay = 0.52; if (!soft) for (let y = deep, j = 0; y < 14; y += lay * (0.75 + r() * 0.5), j++) {
      let x = -0.1 - r() * 0.5; while (x < wide) { const w = 0.5 + r() * 1.3, fade = clamp(1 - x / wide, 0, 1), X = e + s * x, Z = e + s * (x + w), h = lay * (0.62 + r() * 0.3), o = () => (r() - 0.5) * 0.12, up = X * lean * s; if (r() < fade * 1.25 && y + h < road(X) - 0.35) { const P = [[X + o(), y + up + o()], [Z + o(), y + up + (Z - X) * lean * s + o()], [Z + o(), y + h + up + o()], [X + o(), y + h + up + o()]]; path(g, P); const f = r(); g.fillStyle = f < 0.3 ? ch(0.42 * fade + 0.05, 0.08) : f < 0.55 ? ch(0.02, 0.30 + 0.34 * fade) : ch(0.18 * fade, 0.24); g.fill(); g.strokeStyle = ch(0, 0.45 + 0.5 * fade); g.lineWidth = (0.8 + 0.6 * fade) * line; g.lineJoin = 'round'; g.stroke(); } x += w + 0.05; }
    }
    else { for (let i = 0; i < 80; i++) { const x = e + s * r() * wide * 1.3, y = mix(deep * 0.5, road(x) - 0.3, r()), w = 0.1 + r() * 0.3; g.beginPath(); g.ellipse(x, y, w, w * 0.55, r(), 0, TAU); g.fillStyle = r() < 0.4 ? ch(0.4, 0.05) : ch(0.04, 0.5); g.fill(); g.strokeStyle = ch(0, 0.7); g.lineWidth = line; g.stroke(); } for (let i = 0; i < 60; i++) { const x = e + s * r() * wide * 1.4, y = road(x) - 0.3 - r() * 0.9; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 0.3, y - 0.25, x + (r() - 0.5) * 0.5, y - 0.4 - r() * 0.5); g.strokeStyle = ch(0, 0.6); g.lineWidth = line; g.stroke(); } }
    g.beginPath(); for (let i = 0; i <= 40; i++) { const x = e + s * (i / 40) * (far - Math.abs(e)); i ? g.lineTo(x, road(x) - 0.12) : g.moveTo(x, road(x) - 0.12); } g.strokeStyle = ch(0.12, 0.55); g.lineWidth = 0.34; g.stroke(); g.strokeStyle = ch(0.75, 0); g.lineWidth = 0.09; g.stroke();
    g.restore(); path(g, p.slice(0, -1), true); g.strokeStyle = ch(0, 1); g.lineWidth = 1.7 * line; g.lineJoin = 'round'; g.stroke();
    for (let i = 0; i < 46; i++) { const x = e + s * (0.2 + r() * Math.min(far, 14)), y = road(x) - 0.05, h = 0.1 + r() * 0.16; g.beginPath(); g.moveTo(x - 0.05, y); g.lineTo(x - 0.09, y + h); g.moveTo(x, y); g.lineTo(x + 0.01, y + h * 1.3); g.moveTo(x + 0.05, y); g.lineTo(x + 0.1, y + h * 0.8); g.strokeStyle = ch(0, 0.85); g.lineWidth = 1.1 * line; g.stroke(); }
  }

  // --- stones -------------------------------------------------------------------
  function stone(g, poly, i, line, heavy) {
    const u = Math.sin(i * 12.9898 + 4.1) * 43758.5453, f = u - Math.floor(u), c = S.area(poly); path(g, poly); g.fillStyle = ch(0.66 + f * 0.26, 0.0); g.fill();
    // the side away from the light
    g.save(); g.clip(); g.beginPath(); poly.forEach((p, n) => { const x = c.x + (p[0] - c.x) - 0.10 * Math.abs(p[0] - c.x) - 0.035, y = p[1] + 0.055; n ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.rect(-99, -99, 198, 198); g.fillStyle = ch(0.18, 0.26); g.fill('evenodd'); g.restore();
    path(g, poly); g.strokeStyle = ch(0, 1); g.lineWidth = (heavy || 1.7) * line; g.lineJoin = 'round'; g.stroke();
  }
  // The rubble between arch and road: many small rough pieces, always the same ones for the same bridge.
  function rubble(b, laid, seed, cell) {
    const r = rng(seed * 31 + 5), out = [], x0 = laid.arches[0].joints[0].b[0], A = laid.arches[laid.arches.length - 1], x1 = A.joints[A.n].b[0], line = [];
    laid.arches.forEach(a => a.joints.forEach(j => line.push(j.b))); const lo = x => { let y = -1e9; for (let i = 1; i < line.length; i++) { const p = line[i - 1], q = line[i]; if ((p[0] <= x && x <= q[0]) || (q[0] <= x && x <= p[0])) y = Math.max(y, mix(p[1], q[1], (x - p[0]) / (q[0] - p[0] || 1))); } return y < -1e8 ? 1e9 : y; };
    cell = cell || 0.36; let n = 0;
    for (let y = 0; y < 12; y += cell * 0.86, n++) for (let x = x0 + (n % 2) * cell / 2; x < x1; x += cell) {
      const cx = x + (r() - 0.5) * cell * 0.24, cy = y + (r() - 0.5) * cell * 0.2, R = cell * 0.5, up = S.along(b.road, cx) - 0.12;
      if (cy + R * 0.7 > up || cy - R * 0.75 < Math.max(lo(cx), lo(cx - R * 0.8), lo(cx + R * 0.8)) || (b.holes || []).some(o => Math.hypot(cx - o.x, cy - o.y) < o.r + R + 0.08)) { r(); continue; }
      const k = 5 + Math.floor(r() * 3), a0 = r() * TAU, p = []; for (let i = 0; i < k; i++) { const a = a0 - i / k * TAU, d = R * (0.84 + r() * 0.2); p.push([cx + Math.cos(a) * d * 1.06, cy + Math.sin(a) * d * 0.9]); } out.push(p);
    }
    return out;
  }
  function fill(g, b, laid, bits, line) {
    laid.arches.forEach((a, n) => { const J = a.joints, p = J.map(j => j.b), l = p[0], r = p[p.length - 1]; for (let i = 0; i <= 24; i++) { const x = mix(r[0], l[0], i / 24); p.push([x, S.along(b.road, x) - 0.05]); } path(g, p); g.fillStyle = ch(0.05, 0.36); g.fill(); });
    for (const p of bits) pebble(g, p, line);
    for (const o of b.holes || []) { ring(g, o, line); }
  }
  function pebble(g, p, line) { const c = p[0][0] * 7.7 + p[1][1] * 3.3, f = c - Math.floor(c); path(g, p); g.fillStyle = ch(0.24 + f * 0.26, 0.05 + 0.1 * (1 - f)); g.fill(); g.strokeStyle = ch(0, 0.72); g.lineWidth = 0.9 * line; g.stroke(); }
  function ring(g, o, line) { const n = Math.max(10, Math.round(o.r * 16)); for (let i = 0; i < n; i++) { const a = i / n * TAU, c = (i + 1) / n * TAU, R = o.r + S.RING; stone(g, [[o.x + Math.cos(a) * o.r, o.y + Math.sin(a) * o.r], [o.x + Math.cos(a) * R, o.y + Math.sin(a) * R], [o.x + Math.cos(c) * R, o.y + Math.sin(c) * R], [o.x + Math.cos(c) * o.r, o.y + Math.sin(c) * o.r]], i + 40, line, 1.1); } }
  // The road: a course of flat slabs.
  function road(g, b, from, to, line) { const n = Math.round((to - from) / 0.62); for (let i = 0; i < n; i++) { const a = mix(from, to, i / n), c = mix(from, to, (i + 1) / n), y = S.along(b.road, a), z = S.along(b.road, c); path(g, [[a, y], [c, z], [c, z - 0.12], [a, y - 0.12]]); g.fillStyle = ch(0.8 + 0.15 * Math.sin(i * 5.1), 0); g.fill(); g.strokeStyle = ch(0, 0.95); g.lineWidth = 1.2 * line; g.stroke(); } }

  // --- the wooden frame -----------------------------------------------------------
  function beams(a, foot, size) {
    const P = S.under(a, 60), n = Math.max(4, Math.round((a.r[0] - a.l[0]) / 1.5)), rim = [], out = [], base = Math.max(foot, 0.25); let long = 0; const D = [0]; for (let i = 1; i < P.length; i++) { long += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); D.push(long); }
    for (let i = 0, k = 0; i <= n * 2; i++) { while (k < D.length - 1 && D[k] < long * i / (n * 2)) k++; const p = P[k], q = P[Math.max(0, k - 1)], z = P[Math.min(P.length - 1, k + 1)], dx = z[0] - q[0], dy = z[1] - q[1], d = Math.hypot(dx, dy) || 1; rim.push([p[0] + dy / d * 0.12, p[1] - dx / d * 0.12]); }
    const w = 0.15, L = [a.l[0] + 0.12, base], R = [a.r[0] - 0.12, base]; for (let i = 0; i < rim.length - 1; i++) out.push([rim[i], rim[i + 1], w]);
    const mid = [a.at, Math.min(base, a.top - 0.6)]; out.push([L, R, w * 1.15]);
    for (let i = 1; i < n; i++) { const p = rim[i * 2], u = i / n, f = [mix(L[0], R[0], 0.5 + (u - 0.5) * 0.7), base]; if (p[1] - base > 0.35) out.push([f, p, w * 0.9]); if (i < n - 1 && p[1] - base > 0.7) { const z = [mix(L[0], R[0], 0.5 + ((i + 1) / n - 0.5) * 0.7), base]; out.push([z, p, w * 0.6]); } }
    const posts = Math.max(2, Math.round((R[0] - L[0]) / 2.6)); for (let i = 0; i <= posts; i++) { const x = mix(L[0] + 0.25, R[0] - 0.25, i / posts); out.push([[x, base], [x, -1.6], w * 1.15]); }
    return out;
  }
  function beam(g, p, q, w, line, i) { const dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy) || 1, nx = -dy / d * w / 2, ny = dx / d * w / 2; path(g, [[p[0] + nx, p[1] + ny], [q[0] + nx, q[1] + ny], [q[0] - nx, q[1] - ny], [p[0] - nx, p[1] - ny]]); g.fillStyle = ch(0.1 + 0.12 * ((i * 0.37) % 1), 0.02, 0.62); g.fill(); g.strokeStyle = ch(0, 0.9, 0.2); g.lineWidth = 1.2 * line; g.stroke(); }

  // --- the push: a band of red chalk as wide as it needs to be ----------------------
  function band(g, paths, line, laid) {
    paths.forEach((P, i) => { const up = [], down = [], J = laid.arches[i].joints; P.forEach((q, n) => { const w = Math.max(q.wide / 2, 1.1 * line), p = q.p, m = q.m; up.push([p[0] + m[0] * w, p[1] + m[1] * w]); down.push([p[0] - m[0] * w, p[1] - m[1] * w]); }); path(g, up.concat(down.reverse())); g.fillStyle = ch(0.0, 0.0, 0.92); g.fill(); g.strokeStyle = ch(0, 0.25, 1); g.lineWidth = 1.2 * line; g.stroke(); });
  }
  root.Scene = { view, backdrop, stone, rubble, fill, road, beams, beam, band, path, rng, pebble, cloud };
})(window);
