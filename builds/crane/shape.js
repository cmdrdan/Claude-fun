/* Shape: the place of every point of the sheet for fold k (0 to 8) and part u of the way. */
(() => {
  'use strict';
  const node = typeof module !== 'undefined', Mv = node ? require('./moves.js') : globalThis.Moves, B = node ? require('./bends.js') : globalThis.Bends, { V, tris, of, pair, steps } = B, { F, K, put, THICK } = Mv, n = V.length, on = V.map(() => []); tris.forEach((t, i) => t.forEach(v => { if (!on[v].includes(of[i])) on[v].push(of[i]); }));
  const bendy = {}; for (const k of [5, 6, 7, 9]) { const b = B.bends[k], row = new Int32Array(n).fill(-1); b.points.forEach((p, i) => { row[p] = i; }); bendy[k] = { way: b.way, front: row }; }
  /* points on the hinge of a leg go with the part that turns */
  const hinge = {}; for (const k of [5, 6, 7]) hinge[k] = on.map(l => { const q = l.filter(f => Mv.BENDS[k].far[f]); return q.length ? q : l; });
  const lifts = new Float32Array(F.length); /* lifts: how far each field lies off the middle, on its coloured side */
  const at = (k, u, out = new Float32Array(n * 3)) => { const b = bendy[k], part = !b ? 0 : k === 9 ? u : Math.min(1, Math.max(0, Mv.bendAt(k, u).open / Mv.BENDS[k].angle)), puff = 1 + (k === 9 ? 0.8 : 1.6) * part; const fr = F.map((f, i) => { const q = Mv.frame(i, k, u), h = K[i][k] + (K[i][Math.min(9, k + 1)] - K[i][k]) * u; lifts[i] = h * THICK * puff; return q; }), w = part * steps, j = Math.min(steps - 1, Math.floor(w)), t = w - j;
    for (let i = 0; i < n; i++) { let x = 0, y = 0, z = 0; const l = hinge[k] ? hinge[k][i] : on[i]; for (const f of l) { const q = put(fr[f], V[i]); x += q[0]; y += q[1]; z += q[2]; } const m = l.length; x /= m; y /= m; z /= m; if (b) { let r = b.front[i], s = 1; if (r < 0) { r = b.front[pair[i]]; s = -1; } if (r >= 0) { const A = b.way[j], Z = b.way[j + 1], g = v => (A[r * 3 + v] + (Z[r * 3 + v] - A[r * 3 + v]) * t) / 1e4; x += g(0); y += g(1); z += s * g(2); } } out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = z; }
    return out; };
  const api = { at, lifts, n, V, tris, of, on }; if (node) module.exports = api; else globalThis.Shape = api;
})();
