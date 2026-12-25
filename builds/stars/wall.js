/* Wall: patterns that go on for ever. A pattern is a set of straight pieces in one field, and two steps (a, b) to the next fields. */
(() => {
  'use strict';
  const F = typeof module !== 'undefined' ? require('./faces.js') : globalThis.Faces, R3 = Math.sqrt(3), R2 = Math.SQRT2, TAU = Math.PI * 2, TRI = Math.PI / 2;
  const ngon = (n, x, y, r, turn = 0) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(turn + TAU * i / n), y + r * Math.sin(turn + TAU * i / n)]);
  const ring = p => p.map((q, i) => { const s = p[(i + 1) % p.length]; return [q[0], q[1], s[0], s[1]]; });
  const round = (x, y, r, from = 0, to = TAU, n = 60) => { const o = []; for (let i = 0; i < n; i++) { const a = from + (to - from) * i / n, b = from + (to - from) * (i + 1) / n; o.push([x + r * Math.cos(a), y + r * Math.sin(a), x + r * Math.cos(b), y + r * Math.sin(b)]); } return o; };
  /* Fields of regular polygons that fill the plane. Side length 1. */
  const NETS = {
    squares: () => ({ a: [1, 0], b: [0, 1], polys: [ngon(4, 0, 0, R2 / 2, Math.PI / 4)] }),
    hexagons: () => ({ a: [R3, 0], b: [R3 / 2, 1.5], polys: [ngon(6, 0, 0, 1, Math.PI / 6)] }),
    triangles: () => { const a = [2, 0], b = [1, R3]; return { a, b, polys: [ngon(6, 0, 0, 1, 0), ngon(3, 1, 1 / R3, 1 / R3, -TRI), ngon(3, 0, 2 / R3, 1 / R3, TRI)] }; },
    octagons: () => { const w = 1 + R2, r = 0.5 / Math.sin(Math.PI / 8); return { a: [w, 0], b: [0, w], polys: [ngon(8, 0, 0, r, Math.PI / 8), ngon(4, w / 2, w / 2, R2 / 2, 0)] }; },
    twelve: () => { const w = 2 + R3, r = 0.5 / Math.sin(Math.PI / 12); return { a: [w, 0], b: [w / 2, w * R3 / 2], polys: [ngon(12, 0, 0, r, Math.PI / 12), ngon(3, w / 2, w / (2 * R3), 1 / R3, -TRI), ngon(3, 0, w / R3, 1 / R3, TRI)] }; },
    mixed: () => { const w = 3 + R3, r = 0.5 / Math.sin(Math.PI / 12), b = [w / 2, w * R3 / 2]; const sq = (x, y, t) => ngon(4, x, y, R2 / 2, t + Math.PI / 4); return { a: [w, 0], b, polys: [ngon(12, 0, 0, r, Math.PI / 12), ngon(6, w / 2, w / (2 * R3), 1, 0), ngon(6, 0, w / R3, 1, 0), sq(w / 2, 0, 0), sq(w / 4, w * R3 / 4, Math.PI / 3), sq(-w / 4, w * R3 / 4, -Math.PI / 3)] }; } };
  /* fields with n sides, laid round one point as far as they fit. Side length 1 */
  const around = n => { const c = Math.PI - TAU / n, many = Math.floor(TAU / c + 1e-9), r = 0.5 / Math.sin(Math.PI / n), o = []; for (let i = 0; i < many; i++) { const t = c * i + c / 2 + Math.PI / 2; o.push(ngon(n, r * Math.cos(t), r * Math.sin(t), r, t + Math.PI)); } return { polys: o, many, corner: c, left: TAU - many * c }; };
  /* below this angle the two lines of the smallest field no longer meet */
  const LEAST = { squares: 45, hexagons: 30, triangles: 60, octagons: 45, twelve: 60, mixed: 45 };
  /* Two lines leave the middle of every side at the same angle and run until they meet the next ones. */
  const contact = (poly, deg, deep = 1) => { const n = poly.length, c = [0, 0]; for (const p of poly) { c[0] += p[0] / n; c[1] += p[1] / n; } const t = deg * Math.PI / 180, o = [], ray = (i, s) => { const p = poly[i], q = poly[(i + 1) % n], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], l = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / l * s, uy = (q[1] - p[1]) / l * s, nx = c[0] - m[0], ny = c[1] - m[1], k = Math.hypot(nx, ny); return [m, [ux * Math.cos(t) + nx / k * Math.sin(t), uy * Math.cos(t) + ny / k * Math.sin(t)]]; };
    /* deep 1: stop at the first meeting. deep 2: run on to the second one, if the field is large enough */
    for (let i = 0; i < n; i++) { const g = n >= 8 ? deep : 1, [m, d] = ray(i, 1), [w, e] = ray((i + g) % n, -1), q = d[0] * e[1] - d[1] * e[0], x = w[0] - m[0], y = w[1] - m[1], k = Math.abs(q) < 1e-7 ? Math.hypot(x, y) / 2 : (x * e[1] - y * e[0]) / q, h = [m[0] + d[0] * k, m[1] + d[1] * k]; o.push([m[0], m[1], h[0], h[1]], [w[0], w[1], h[0], h[1]]); } return o; };
  const PATTERNS = {
    petals: () => ({ a: [1, 0], b: [0.5, R3 / 2], segs: round(0, 0, 1) }),
    sixes: () => { const p = ngon(6, 0, 0, 1, Math.PI / 6); return { a: [R3, 0], b: [R3 / 2, 1.5], segs: [...ring([p[0], p[2], p[4]]), ...ring([p[1], p[3], p[5]])] }; },
    inside: () => { const s = (r, t) => ring(ngon(4, 0, 0, r, t)); return { a: [2, 0], b: [0, 2], segs: [...s(R2, Math.PI / 4), ...s(1, 0), ...s(R2 / 2, Math.PI / 4), ...s(0.5, 0)] }; },
    cross: () => { const q = []; for (let i = 0; i < 16; i++) { const r = i % 2 ? Math.cos(Math.PI / 4) / Math.cos(Math.PI / 8) : 1; q.push([r * Math.cos(i * Math.PI / 8), r * Math.sin(i * Math.PI / 8)]); } return { a: [2, 0], b: [0, 2], segs: ring(q) }; },
    /* fields only, without lines: they are the tiles */
    fields: name => { const n = NETS[name](); return { a: n.a, b: n.b, segs: n.polys.flatMap(ring), polys: n.polys }; },
    net: (name, deg, deep = 1) => { const n = NETS[name](); return { a: n.a, b: n.b, segs: n.polys.flatMap(p => contact(p, deg, deep)), polys: n.polys }; } };
  /* the fields of one step of the pattern, each with its kind; repeating them along a and b covers the wall */
  const tiles = pat => { const { a, b, segs } = pat, all = []; const D = a[0] * b[1] - a[1] * b[0], N = 2; for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) { const x = a[0] * i + b[0] * j, y = a[1] * i + b[1] * j; for (const s of segs) all.push([s[0] + x, s[1] + y, s[2] + x, s[3] + y]); } const list = []; for (const p of F.faces(all)) { const m = F.middle(p), u = (m[0] * b[1] - m[1] * b[0]) / D, v = (a[0] * m[1] - a[1] * m[0]) / D; if (u < -0.5 + 1e-5 || u >= 0.5 + 1e-5 || v < -0.5 + 1e-5 || v >= 0.5 + 1e-5) continue; const q = F.corners(p); list.push({ p: q.length > 2 ? q : p, m, area: F.area(p), n: q.length }); }
    /* tiles in the middle of a field come first, the largest field before the smaller ones; the others follow by size. So a kind keeps its glaze while the angle moves */
    const heart = t => { if (!pat.polys) return 0; for (const p of pat.polys) { const c = [0, 0]; for (const q of p) { c[0] += q[0] / p.length; c[1] += q[1] / p.length; } const x = t.m[0] - c[0], y = t.m[1] - c[1], u = (x * b[1] - y * b[0]) / D, v = (a[0] * y - a[1] * x) / D; if (Math.hypot(u - Math.round(u), v - Math.round(v)) < 1e-4) return p.length; } return 0; }; for (const t of list) t.heart = heart(t);
    const kinds = []; for (const t of list.sort((x, y) => y.heart - x.heart || y.area - x.area || y.n - x.n)) { let k = kinds.findIndex(q => q.heart === t.heart && Math.abs(q.area - t.area) < 1e-4 * D && q.n === t.n); if (k < 0) { kinds.push({ area: t.area, n: t.n, heart: t.heart, many: 0 }); k = kinds.length - 1; } kinds[k].many++; t.kind = k; } return { a, b, tiles: list, kinds, cell: Math.abs(D) }; };
  const api = { around, NETS, LEAST, PATTERNS, tiles, contact, ngon, ring, round }; if (typeof module !== 'undefined') module.exports = api; else globalThis.Wall = api;
})();
