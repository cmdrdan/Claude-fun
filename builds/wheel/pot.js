/* The clay on the wheel. All lengths in centimetres, volumes in cubic centimetres.
   The wall is a row of rings. Each ring owns a fixed amount of clay (v), so the thickness follows by itself:
   stretch a ring or make it wider and it gets thinner, squeeze it together and it gets thicker. No clay ever comes or goes. */
(function () {
  'use strict';
  const N = 110, TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), soft = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }, mixN = (a, b, t) => a + (b - a) * t, THIN = 0.31, BEND = 0.5, WET = 1.9; // WET: grams to a cubic centimetre
  // a freshly opened lump: a low thick ring of clay with a floor
  function lump(grams) {
    const V = grams / WET, k = Math.cbrt(V / 420), R = 5.1 * k, f = 0.75 * k, x = new Float64Array(N), y = new Float64Array(N), v = new Float64Array(N), floor = Math.PI * R * R * f, H = 5.2 * k;
    for (let i = 0; i < N; i++) { const u = i / (N - 1); x[i] = R - 0.9 * k * u + 0.25 * k * Math.sin(u * Math.PI); y[i] = u * H; v[i] = 1; } const p = { x, y, v, floor, V, base: R, cut: false }; const w = span(p); let s = 0; for (let i = 0; i < N; i++) s += w[i] * x[i] * (1.15 - 0.3 * i / N); for (let i = 0; i < N; i++) v[i] = (V - floor) * w[i] * x[i] * (1.15 - 0.3 * i / N) / s; return p;
  }
  // how much of the wall belongs to each ring
  function span(p, out = new Float64Array(N)) { const { x, y } = p; let last = 0; for (let i = 0; i < N - 1; i++) { const d = Math.hypot(x[i + 1] - x[i], y[i + 1] - y[i]); out[i] = (last + d) / 2; last = d; } out[N - 1] = last / 2; return out; }
  function thick(p, w = span(p)) { const t = new Float64Array(N); for (let i = 0; i < N; i++) t[i] = p.v[i] / (TAU * p.x[i] * Math.max(1e-4, w[i])); t[0] = t[1]; t[N - 1] = Math.min(t[N - 2], t[N - 1]); for (let k = 0; k < 2; k++) for (let i = 1; i < N - 1; i++) t[i] = (t[i - 1] + 2 * t[i] + t[i + 1]) / 4; return t; }
  const floorOf = p => p.floor / (Math.PI * p.x[0] * p.x[0]);
  const volume = p => { let s = p.floor; for (const a of p.v) s += a; return s; };
  const height = p => { let m = 0; for (const a of p.y) if (a > m) m = a; return m; }, widest = p => { let m = 0; for (const a of p.x) if (a > m) m = a; return m; };

  /* A hand at ring i that moves by dx (away from the middle) and dy (up). wide: how much of the wall it touches, in centimetres. */
  function push(p, i, dx, dy, wide, lean = 1) {
    const w = span(p), t = thick(p, w), s = new Float64Array(N); for (let j = 1; j < N; j++) s[j] = s[j - 1] + (w[j] + w[j - 1]) / 2; const at = s[i];
    // the thinner the wall, the less it gives
    let give = 1; for (let j = 0; j < N; j++) if (Math.abs(s[j] - at) < wide) give = Math.min(give, (t[j] - THIN) / 0.12); give = clamp(give, 0, 1); if (dx > 0) dx *= 0.25 + 0.75 * give; if (dx < 0) { let open = 9; for (let j = 1; j < N; j++) if (Math.abs(s[j] - at) < wide * 1.6) open = Math.min(open, p.x[j] - t[j] / 2); dx *= clamp((open - 0.58) / 0.6, 0, 1); }
    // sideways: the foot sticks to the wheel, and low down the wall leans out only so far; a wall that is pushed out leans, so the rim comes down; a wall that is pressed together also grows a little taller
    const X = p.x.slice(), Y = p.y.slice(), far = Math.min(at, wide * 3) || 1, room = j => clamp((0.8 + 2.4 * soft(s[j] / s[N - 1]) - (X[j] - X[0]) / Math.max(0.3, Y[j])) * 3, 0, 1), free1 = room(i), free = dx > 0 ? lean * soft(1 - (s[N - 1] - at) / wide) : 0; for (let j = 0; j < N; j++) { const d = (s[j] - at) / wide, u = Math.max(0, 1 + (s[j] - at) / far), arc = u < 1 ? u * u * (3 - u) / 2 : 1.5 * u - 0.5; p.x[j] = clamp(X[j] + dx * mixN(Math.exp(-d * d / 2), arc, free) * (0.1 + 0.9 * soft(s[j] / 2.4)) * (dx > 0 ? Math.min(free1, room(j)) : 1), 0.8, 15); }
    for (let j = 1; j < N; j++) { const l0 = Math.hypot(X[j] - X[j - 1], Y[j] - Y[j - 1]), l = l0 * Math.pow((X[j] + X[j - 1]) / (p.x[j] + p.x[j - 1]), 0.45), h = clamp(p.x[j] - p.x[j - 1], -0.998 * l, 0.998 * l); p.x[j] = p.x[j - 1] + h; p.y[j] = p.y[j - 1] + Math.sqrt(Math.max(0.003 * l * l, l * l - h * h)); }
    // up or down: everything above the hand rides along, and the thick places give first
    if (dy) { const top = 1 + Math.exp(-(s[N - 1] - at) / wide * 2.6); let up = 0, was = 0; for (let j = 1; j < N; j++) { const f = Math.min(1, s[j] / (wide * 0.8)) / (1 + Math.exp((at - s[j]) / wide * 2.6)); up += (f - was) * (dy > 0 ? clamp((Math.min(t[j], t[j - 1]) - THIN) / 0.12, 0, 1) : 1); was = f; p.y[j] += dy * top * up; } }
    settle(p);
  }
  // smooth with a flat piece of wood
  function rib(p, i, wide, k = 0.5) { const w = span(p), s = new Float64Array(N); for (let j = 1; j < N; j++) s[j] = s[j - 1] + (w[j] + w[j - 1]) / 2; for (let n = 0; n < 3; n++) { const X = p.x.slice(), Y = p.y.slice(); for (let j = 1; j < N - 1; j++) { const d = (s[j] - s[i]) / wide, b = k * Math.exp(-d * d / 2); p.x[j] += b * ((X[j - 1] + X[j + 1]) / 2 - X[j]); p.y[j] += b * ((Y[j - 1] + Y[j + 1]) / 2 - Y[j]); } } settle(p); }
  // keep the shape possible, and share the rings out evenly again without losing clay
  function settle(p) {
    const { x, y } = p; y[0] = 0; for (let j = 0; j < N; j++) { x[j] = clamp(x[j], 0.8, 15); } x[0] = clamp(x[0], 2.2, 12); for (let j = 1; j < N; j++) { const d = Math.hypot(x[j] - x[j - 1], y[j] - y[j - 1]); if (y[j] < y[j - 1] + 0.05 * d) y[j] = y[j - 1] + 0.05 * d; } for (let j = 1; j < N - 1; j++) { x[j] += 0.04 * (x[j - 1] + x[j + 1] - 2 * x[j]); y[j] += 0.04 * (y[j - 1] + y[j + 1] - 2 * y[j]); }
    const S = new Float64Array(N), C = new Float64Array(N + 1), X = x.slice(), Y = y.slice(); for (let j = 1; j < N; j++) S[j] = S[j - 1] + Math.hypot(X[j] - X[j - 1], Y[j] - Y[j - 1]); const all = S[N - 1]; for (let j = 0; j < N; j++) C[j + 1] = C[j] + p.v[j]; // C: clay up to the border below ring j
    const edge = j => (j <= 0 ? 0 : j >= N ? all : (S[j - 1] + S[j]) / 2); let k = 0, m = 0, before = 0; for (let j = 0; j < N; j++) { const g = all * j / (N - 1); while (k < N - 2 && S[k + 1] < g) k++; const u = clamp((g - S[k]) / Math.max(1e-9, S[k + 1] - S[k]), 0, 1); x[j] = X[k] + (X[k + 1] - X[k]) * u; y[j] = Y[k] + (Y[k + 1] - Y[k]) * u; const e = j === N - 1 ? all : all * (j + 0.5) / (N - 1); while (m < N - 1 && edge(m + 1) < e) m++; const q = clamp((e - edge(m)) / Math.max(1e-9, edge(m + 1) - edge(m)), 0, 1), c = j === N - 1 ? C[N] : C[m] + (C[m + 1] - C[m]) * q; p.v[j] = Math.max(1e-6, c - before); before = c; } y[0] = 0;
    // the hole in the middle never closes: as thick as the wall gets, a finger still fits in
    const g = all / (N - 1); for (let j = 1; j < N; j++) { const c = p.v[j] / (j === N - 1 ? g / 2 : g) / (4 * Math.PI), m = 0.25 + Math.sqrt(0.0625 + c); if (x[j] < m) x[j] = m; }
  }
  /* Wet clay is weak. Where much weight hangs far out over a thin wall it sinks, slowly. Returns how bad it is: above 1 the wall gives way. */
  function sag(p, dt) {
    const w = span(p), t = thick(p, w), { x, y, v } = p; let load = 0, lean = 0, worst = 0, at = 0; for (let j = N - 1; j > 2; j--) { load += v[j]; lean += v[j] * x[j]; const out = Math.max(0, lean / load - x[j]), flat = Math.hypot(x[j] - x[j - 1], y[j] - y[j - 1]) || 1, sl = Math.max(0, (x[j] - x[j - 1]) / flat), bend = load * (out * 0.9 + sl * 0.5) / (TAU * x[j] * t[j] * t[j]) / 78 * Math.min(1.15, 0.45 + x[j] / 10) + load / (TAU * x[j] * t[j]) / 90; if (bend > worst) { worst = bend; at = j; } }
    if (worst > 1 && dt) { const k = Math.min(0.5, (worst - 1) * 1.6 + 0.08) * dt; const X = x.slice(), Y = y.slice(); // it bends over and keeps its length: what leans falls faster, and no clay is squeezed into the rim
      for (let j = at + 1; j < N; j++) { const ex = X[j] - X[j - 1], ey = Y[j] - Y[j - 1], a = k * BEND * Math.min(1, (j - at) / 12) * (0.12 + Math.max(0, ex / (Math.hypot(ex, ey) || 1))), l = Math.pow(X[j] / x[j - 1], 0.45) || 1, g = Math.min(1, l); x[j] = x[j - 1] + (ex * Math.cos(a) + ey * Math.sin(a)) * g; y[j] = y[j - 1] + (ey * Math.cos(a) - ex * Math.sin(a)) * g; } settle(p); } return { worst, at };
  }

  // what it holds, filled to the brim, in cubic centimetres
  function holds(p) { const o = outline(p), rim = height(p); let V = 0, last = null; for (let i = o.length - 1; i >= 0 && o[i][2] === 3; i--) { const [r, h] = o[i]; if (last) V += Math.PI * (r * r + r * last[0] + last[0] * last[0]) / 3 * (h - last[1]); last = o[i]; } return V + Math.PI * last[0] * last[0] * Math.max(0, rim - last[1]); }

  /* The whole outline as a drawn line, from the middle of the underside, round the foot, up the outside, over the rim, down the inside to the middle of the floor.
     Each point: r, y, and which part it is: 0 underside, 1 outside, 2 rim, 3 inside. */
  const PART = { under: 0, out: 1, rim: 2, in: 3 }, OUT = N, M = 24 + N + 10 + N + 12;
  function outline(p) {
    const t = thick(p), f = floorOf(p), { x, y } = p, o = [], add = (r, h, k) => o.push([Math.max(0, r), h, k]), nx = i => { const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1), dx = x[b] - x[a], dy = y[b] - y[a], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; };
    // a finished pot was turned upside down and trimmed: no thick edge at the bottom, and a ring to stand on
    const low = 1.7, ring = (() => { for (let i = 0; i < N; i++) { const [a, b] = nx(i); if (y[i] + b * t[i] / 2 >= low) return x[i] + a * t[i] / 2; } return x[0]; })(), slim = h => ring - 0.42 * (1 - Math.min(1, h / low)) ** 1.6;
    const R = p.cut ? Math.min(x[0] + t[0] / 2, slim(0.57)) : x[0] + t[0] / 2, foot = p.cut ? { r: R * 0.8, w: Math.max(0.45, R * 0.11), h: Math.min(0.55, f * 0.75), up: 0.45 } : null;
    if (foot) { const a = foot.r - foot.w; for (let k = 0; k < 10; k++) add(a * k / 9.6, foot.h * (k < 9 ? 1 : 0.8), 0); add(a + 0.03, 0.06, 0); add(a + 0.1, 0, 0); add(foot.r - 0.1, 0, 0); add(foot.r - 0.02, 0.05, 0); for (let k = 0; k < 10; k++) { const u = k / 9; add(foot.r + (R - foot.r) * u * u * 0.98, 0.12 + foot.up * u, u < 0.35 ? 0 : 1); } } else { for (let k = 0; k < 22; k++) add((R - 0.12) * k / 21, 0, 0); add(R - 0.04, 0.03, 0); add(R, 0.12, 1); }
    const lift = foot ? foot.up + 0.12 : 0.12, side = i => y[i] + nx(i)[1] * t[i] / 2; let first = 1; while (first < N - 1 && side(first) < lift + 0.35) first++; const from = side(first); for (let i = 0; i < N; i++) { const [a, b] = nx(i), h = y[i] + b * t[i] / 2; const H = i < first && (foot || h < lift) ? lift + (from - lift) * i / first : Math.max(h, i ? o[o.length - 1][1] * (foot ? 1 : 0) : 0); add(foot && H < low ? Math.min(x[i] + a * t[i] / 2, slim(H)) : x[i] + a * t[i] / 2, H, 1); }
    { const i = N - 1, [a, b] = nx(i), T = t[i] / 2; for (let k = 1; k <= 10; k++) { const g = Math.PI * k / 11, c = Math.cos(g), s = Math.sin(g); add(x[i] + a * T * c - b * T * s, y[i] + b * T * c + a * T * s, 2); } }
    let stop = false; const r0 = x[0] - t[0] / 2; for (let i = N - 1; i >= 0; i--) { const [a, b] = nx(i); let r = x[i] - a * t[i] / 2, h = y[i] - b * t[i] / 2; const c = 0.55, over = h - f; if (over < c) { const u = clamp(over / c, 0, 1); r -= (1 - u) * (1 - u) * c * 0.75; h = Math.max(h, f + 0.02 + u * u * c * 0.5); } add(r, h, 3); } void stop; void r0;
    const e = o[o.length - 1]; for (let k = 1; k <= 12; k++) add(e[0] * (1 - k / 12), f + (e[1] - f) * (1 - k / 12) ** 2, 3); return o;
  }
  // everything gets smaller by the same share: water leaves, then the clay itself draws together
  function shrink(p, k) { return { ...p, x: p.x.map(a => a * k), y: p.y.map(a => a * k), v: p.v.map(a => a * k * k * k), floor: p.floor * k * k * k, V: p.V * k * k * k, base: p.base * k }; }
  const copy = p => ({ ...p, x: p.x.slice(), y: p.y.slice(), v: p.v.slice() });
  const api = { N, M, OUT, PART, THIN, WET, lump, thick, span, volume, height, widest, floorOf, push, rib, sag, settle, holds, outline, shrink, copy }; if (typeof module !== 'undefined') module.exports = api; else globalThis.Pot = api;
})();
