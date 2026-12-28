/* Nib: a pen with a broad edge. A path says where the middle of the edge goes; the ink is what the edge sweeps over. All lengths are in widths of the pen, y goes up from the line. */
(() => {
  'use strict';
  const R = Math.PI / 180, THIN = 0.075; // how thick the edge itself is
  /* a path is a short text: M x y, L x y, C x1 y1 x2 y2 x y, E cx cy rx ry from to (degrees, against the clock if it grows) */
  const points = (d, step = 0.07) => { const t = d.match(/[MLCE]|-?\d*\.?\d+(?:e-?\d+)?/g), out = []; let i = 0, x = 0, y = 0, cmd = 'M'; const num = () => Number(t[i++]), put = (a, b) => { const l = out[out.length - 1]; if (!l || Math.hypot(a - l[0], b - l[1]) > 1e-4) out.push([a, b]); x = a; y = b; };
    while (i < t.length) { if (/[MLCE]/.test(t[i])) cmd = t[i++]; if (cmd === 'M') put(num(), num()); else if (cmd === 'L') { const a = num(), b = num(), n = Math.max(1, Math.ceil(Math.hypot(a - x, b - y) / step)), x0 = x, y0 = y; for (let k = 1; k <= n; k++) put(x0 + (a - x0) * k / n, y0 + (b - y0) * k / n); } else if (cmd === 'C') { const p = [x, y, num(), num(), num(), num(), num(), num()], n = Math.max(3, Math.ceil((Math.hypot(p[2] - p[0], p[3] - p[1]) + Math.hypot(p[4] - p[2], p[5] - p[3]) + Math.hypot(p[6] - p[4], p[7] - p[5])) / step)); for (let k = 1; k <= n; k++) { const u = k / n, v = 1 - u, a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, e = u * u * u; put(a * p[0] + b * p[2] + c * p[4] + e * p[6], a * p[1] + b * p[3] + c * p[5] + e * p[7]); } } else { const cx = num(), cy = num(), rx = num(), ry = num(), a = num() * R, b = num() * R, n = Math.max(3, Math.ceil(Math.abs(b - a) * Math.max(rx, ry) / step)); for (let k = 0; k <= n; k++) { const q = a + (b - a) * k / n; put(cx + rx * Math.cos(q), cy + ry * Math.sin(q)); } } }
    return out; };
  /* the four corners of the edge at a place, for an edge that points at so many degrees */
  const corners = (angle, thin = THIN) => { const c = Math.cos(angle * R) / 2, s = Math.sin(angle * R) / 2, a = -s * thin, b = c * thin; return [[-c - a, -s - b], [c - a, s - b], [c + a, s + b], [-c + a, -s + b]]; };
  /* what the edge covers on its way from p to q: always a convex piece with four to six corners */
  const sweep = (p, q, angle, thin) => { const k = corners(angle, thin), pts = [...k.map(c => [p[0] + c[0], p[1] + c[1]]), ...k.map(c => [q[0] + c[0], q[1] + c[1]])]; return hull(pts); };
  const hull = pts => { const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = l => { const h = []; for (const q of l) { while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (q[1] - h[h.length - 2][1]) - (h[h.length - 1][1] - h[h.length - 2][1]) * (q[0] - h[h.length - 2][0]) <= 1e-12) h.pop(); h.push(q); } h.pop(); return h; }; return [...half(p), ...half(p.reverse())]; };
  /* how thick a line is that goes in this direction: the edge seen from the side */
  const thick = (direction, angle) => Math.abs(Math.sin((direction - angle) * R));
  const length = pts => { let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return l; };
  /* a path you can walk along: at(s) says where you are after the length s */
  const way = pts => { const d = [0]; for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const L = d[d.length - 1]; const at = s => { if (s <= 0) return pts[0]; if (s >= L) return pts[pts.length - 1]; let a = 0, b = d.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (d[m] <= s) a = m; else b = m; } const u = (s - d[a]) / (d[b] - d[a] || 1); return [pts[a][0] + (pts[b][0] - pts[a][0]) * u, pts[a][1] + (pts[b][1] - pts[a][1]) * u]; };
    /* the nearest place on the way, looked for only between two lengths */
    const near = (p, from = 0, to = L) => { let best = 1e9, s = from; const n = Math.max(2, Math.ceil((to - from) / 0.05)); for (let i = 0; i <= n; i++) { const q = Math.min(L, from + (to - from) * i / n), a = at(q), e = Math.hypot(a[0] - p[0], a[1] - p[1]); if (e < best - 1e-9) { best = e; s = q; } } return { s, far: best }; };
    return { pts, L, at, near }; };
  /* where a hand is on a way it has followed up to s. It may run ahead a little; a hand that began beside the mark (hold) may stay beside; further than `leave` is off the way */
  const follow = (w, s, p, hold, ahead, leave) => { let q = p, n = w.near(p, s, s + ahead); if (hold) { const b = [p[0] - hold[0], p[1] - hold[1]], m = w.near(b, s, s + ahead); if (m.far < n.far) { q = b; n = m; } } return { p: q, s: n.s, far: n.far, off: n.far > leave }; };
  const api = { points, corners, sweep, hull, thick, length, way, follow, THIN, R }; if (typeof module !== 'undefined') module.exports = api; else globalThis.Nib = api;
})();
