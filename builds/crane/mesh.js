/* Mesh: every field of the crane cut into small triangles, so that the paper can bend. Neighbouring fields share their points. */
(() => {
  'use strict';
  /* triangles for a cloud of points that fills a convex field (Bowyer and Watson) */
  const delaunay = P => { const n = P.length, pts = P.concat([[-50, -40], [50, -40], [0, 60]]); let T = [[n, n + 1, n + 2]]; const area = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const inside = (t, p) => { const [a, b, c] = t.map(i => pts[i]), ax = a[0] - p[0], ay = a[1] - p[1], bx = b[0] - p[0], by = b[1] - p[1], cx = c[0] - p[0], cy = c[1] - p[1]; return (ax * ax + ay * ay) * (bx * cy - cx * by) - (bx * bx + by * by) * (ax * cy - cx * ay) + (cx * cx + cy * cy) * (ax * by - bx * ay) > 1e-13; };
    for (let i = 0; i < n; i++) { const edge = new Map(), keep = []; for (const t of T) { if (!inside(t, pts[i])) { keep.push(t); continue; } for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], back = b + ',' + a; if (edge.has(back)) edge.delete(back); else edge.set(a + ',' + b, [a, b]); } } T = keep; for (const [a, b] of edge.values()) T.push([a, b, i]); }
    return T.filter(t => t.every(i => i < n) && area(...t.map(i => P[i])) > 1e-7); };
  const make = (fields, step = 0.075, whole = false) => { const V = [], find = new Map(), put = p => { const k = Math.round(p[0] * 1e6) + ',' + Math.round(p[1] * 1e6); if (!find.has(k)) { find.set(k, V.length); V.push(p); } return find.get(k); }, tris = [], of = [];
    const mid = f => f.p.reduce((m, q) => [m[0] + q[0] / f.p.length, m[1] + q[1] / f.p.length], [0, 0]), half = [], twin = fields.map(f => { const m = mid(f); return fields.findIndex(g => { const q = mid(g); return Math.hypot(q[0] - m[0], q[1] + m[1]) < 1e-7; }); });
    fields.forEach((f, fi) => { if (!whole && mid(f)[1] > 0) return; let p = f.p, s = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; s += a[0] * b[1] - a[1] * b[0]; }); if (s < 0) p = p.slice().reverse(); const cloud = [], n = p.length;
      for (let i = 0; i < n; i++) { let a = p[i], b = p[(i + 1) % n]; const turn = a[0] > b[0] + 1e-9 || (Math.abs(a[0] - b[0]) < 1e-9 && a[1] > b[1]); if (turn) [a, b] = [b, a]; const m = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)), row = []; for (let k = 0; k <= m; k++) row.push([a[0] + (b[0] - a[0]) * k / m, a[1] + (b[1] - a[1]) * k / m]); if (turn) row.reverse(); row.pop(); cloud.push(...row); }
      const far = q => { let d = 1e9; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); d = Math.min(d, ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) / l); } return d; }, rows = step * 0.866;
      for (let j = Math.floor(-1.1 / rows); j * rows < 1.1; j++) for (let i = -40; i < 40; i++) { const q = [(i + (j & 1 ? 0.5 : 0)) * step + 0.0113, j * rows + 0.0071]; if (Math.abs(q[0]) < 1.1 && far(q) > step * 0.42) cloud.push(q); }
      const idx = cloud.map(put); for (const t of delaunay(cloud)) half.push([t.map(i => idx[i]), fi]); });
    if (whole) return { V, tris: half.map(h => h[0]), of: half.map(h => h[1]) };
    /* the other half is the mirror image, point for point */
    const pair = []; const n0 = V.length; for (let i = 0; i < n0; i++) { const j = put([V[i][0], -V[i][1]]); pair[i] = j; pair[j] = i; }
    for (const [t, fi] of half) { tris.push(t); of.push(fi); tris.push([pair[t[0]], pair[t[2]], pair[t[1]]]); of.push(twin[fi]); }
    const on = V.map(() => new Set()); tris.forEach((t, i) => t.forEach(v => on[v].add(of[i]))); return { V, tris, of, pair, on: on.map(s => [...s]) }; };
  const api = { make, delaunay }; if (typeof module !== 'undefined') module.exports = api; else globalThis.Mesh = api;
})();
