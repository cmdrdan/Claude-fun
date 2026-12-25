/* Roll: marbles that roll, fall, bounce and knock into each other. Metres, seconds, y points down. Nothing here knows about the screen. */
(() => {
  'use strict';
  const G = 9.81, R = 0.015, H = 0.004; // gravity; radius of a marble; half the thickness of the wood
  const DRAG = 0.0015; // what rolling on wood takes away, as a share of the weight
  const WOOD = 0.32, BAR = 0.72, GLASS = 0.9, GRIP = 0.22, SOFT = 0.1, QUIET = 0.22; // how well things bounce; how well glass grips; slower than SOFT a marble stays down; slower than QUIET a bar does not ring
  const DT = 1 / 1000;
  const REST = 2.5, ROUNDS = 2, MANY = 150; // a marble that lies still for so many seconds, or is still on the wall after so many rounds, is taken away; more than MANY are never on one wall

  /* the fastest line from one point to a lower one is a piece of a cycloid: x = q(f - sin f), y = q(1 - cos f). Find q and the last angle f */
  const cycloid = (dx, dy) => { let lo = 1e-4, hi = 2 * Math.PI - 1e-4; const want = dx / dy, at = f => (f - Math.sin(f)) / (1 - Math.cos(f)); for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (at(m) < want) lo = m; else hi = m; } const f = (lo + hi) / 2; return { f, q: dy / (1 - Math.cos(f)) }; };
  /* the way of a marble's middle along a rail from a to b. bend 0: straight; bend 1: the fastest line */
  const line = (a, b, bend = 0) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], sgn = dx >= 0 ? 1 : -1, pts = []; if (!bend || dy < 0.01 || Math.abs(dx) < 0.01) pts.push([a[0], a[1]], [b[0], b[1]]); else { const c = cycloid(Math.abs(dx), dy), n = 160; for (let i = 0; i <= n; i++) { const f = c.f * i / n, x = c.q * (f - Math.sin(f)), y = c.q * (1 - Math.cos(f)), l = Math.sqrt(x * x + y * y), u = (x * Math.abs(dx) + y * dy) / (dx * dx + dy * dy); pts.push([a[0] + sgn * (u * Math.abs(dx) + (x - u * Math.abs(dx)) * bend), a[1] + u * dy + (y - u * dy) * bend, l]); } }
    const n = pts.length, len = [0]; for (let i = 1; i < n; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const L = len[n - 1];
    /* the direction at every point, from its neighbours, and how strongly the line bends there */
    const tan = pts.map((p, i) => { const A = pts[Math.max(0, i - 1)], B = pts[Math.min(n - 1, i + 1)], d = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; return [(B[0] - A[0]) / d, (B[1] - A[1]) / d]; }), wood = pts.map((p, i) => [p[0] - sgn * tan[i][1] * (R + H), p[1] + sgn * tan[i][0] * (R + H)]);
    const find = s => { if (n === 2) return [0, L ? s / L : 0]; let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (len[m] <= s) lo = m; else hi = m; } return [lo, (s - len[lo]) / (len[lo + 1] - len[lo])]; };
    const at = s => { const [i, f] = find(s), A = pts[i], B = pts[i + 1], p = tan[i], q = tan[i + 1]; let tx = p[0] + (q[0] - p[0]) * f, ty = p[1] + (q[1] - p[1]) * f; const d = Math.hypot(tx, ty) || 1; tx /= d; ty /= d; return { x: A[0] + (B[0] - A[0]) * f, y: A[1] + (B[1] - A[1]) * f, tx, ty, k: n === 2 ? 0 : (p[0] * q[1] - p[1] * q[0]) / (len[i + 1] - len[i]) }; };
    const xs = wood.map(p => p[0]), ys = wood.map(p => p[1]); return { a, b, bend, sgn, pts, wood, tan, len, L, at, box: [Math.min(...xs) - R - H, Math.min(...ys) - R - H, Math.max(...xs) + R + H, Math.max(...ys) + R + H] };
  };
  /* a bar: a short piece of metal around its middle, at a tilt (degrees, positive: the right end is lower) */
  const barLine = p => { const l = (p.len || 0.12) / 2, a = (p.tilt || 0) * Math.PI / 180, c = Math.cos(a) * l, s = Math.sin(a) * l, o = R + H; return line([p.x - c + Math.sin(a) * o, p.y - s - Math.cos(a) * o], [p.x + c + Math.sin(a) * o, p.y + s - Math.cos(a) * o]); };
  /* a rocker: a plate that tips from one side to the other, with a fin that leans the way it is tipped */
  const TIP = 27, ARM = 0.062, FIN = 0.046, TURN = 0.09, rockerLine = (p, deg) => barLine({ x: p.x, y: p.y, tilt: deg, len: ARM * 2 }), finOf = (p, deg) => { const a = deg * Math.PI / 180; return [[p.x, p.y], [p.x + Math.sin(a) * FIN, p.y - Math.cos(a) * FIN]]; };

  /* turn the far end of a rail around the near one; the wood keeps its length */
  const swing = (a, len, deg) => [a[0] + Math.cos(deg * Math.PI / 180) * len, a[1] + Math.sin(deg * Math.PI / 180) * len];

  /* put a wall together: every part gets its line, bells know their rail */
  const build = parts => { const M = { parts, solid: [], bells: new Map(), hoppers: [], by: {}, rockers: [] }; for (const p of parts) { M.by[p.id] = p; if (p.kind === 'rail') M.solid.push({ p, l: line(p.a, p.b, p.bend || 0), e: WOOD }); else if (p.kind === 'bar') M.solid.push({ p, l: barLine(p), e: BAR, rings: true }); else if (p.kind === 'rocker') { const r = { p, side: p.side || 1, turn: 1, l: null, e: 0.1, rocker: true }; r.l = rockerLine(p, TIP * r.side); M.solid.push(r); M.rockers.push(r); } } M.solid.forEach((q, i) => { q.i = i; q.bells = parts.filter(b => b.kind === 'bell' && b.on === q.p.id).map(b => ({ b, s: b.s * q.l.L })).sort((x, y) => x.s - y.s); M.by[q.p.id].solid = undefined; }); M.lineOf = id => M.solid.find(q => q.p.id === id); M.hoppers = parts.filter(p => p.kind === 'hopper'); return M; };

  /* a wall in motion. turn: seconds for one round of all hoppers; beats: how many beats it has */
  const start = (wall, state = {}) => ({ wall, M: build(wall.parts), t: 0, n: 0, marbles: [], hits: [], knocks: [], next: 0, out: 0, floor: wall.floor || 1.2, ...state });
  const edit = W => { const old = W.M; W.M = build(W.wall.parts); for (const r of W.M.rockers) { const o = old.rockers.find(q => q.p.id === r.p.id); if (o) { r.side = o.side; r.turn = o.turn; r.l = rockerLine(r.p, angle(r)); } } for (const m of W.marbles) if (m.on !== null) { const was = old.solid[m.on], is = W.M.solid.find(q => q.p.id === was.p.id); if (!is) { free(old, m); continue; } m.s *= is.l.L / was.l.L; m.on = is.i; } };
  const angle = r => TIP * (r.turn >= 1 ? r.side : -r.side + 2 * r.side * (r.turn * r.turn * (3 - 2 * r.turn)));
  const place = (M, m) => { if (m.on !== null) { const c = M.solid[m.on].l.at(m.s); m.x = c.x; m.y = c.y; } return m; };
  /* a marble leaves its rail and flies */
  const free = (M, m) => { const l = M.solid[m.on].l, c = l.at(Math.max(0, Math.min(l.L, m.s))); m.x = c.x; m.y = c.y; m.vx = c.tx * m.v; m.vy = c.ty * m.v; m.w = l.sgn * m.v / R; m.last = m.on; m.on = null; };
  const drop = (W, h) => { if (W.marbles.length >= MANY) return null; const m = { id: W.n++, hop: h.id, born: W.t, x: h.x, y: h.y, vx: 0, vy: 0, w: 0, on: null, s: 0, v: 0, roll: 0, ax: 9, ay: 9, at: W.t, left: REST, last: -1, look: h.hue ?? W.M.hoppers.indexOf(h) }; if (h.on) { const q = W.M.lineOf(h.on); m.on = q.i; m.s = (h.s || 0) * q.l.L; place(W.M, m); } W.marbles.push(m); return m; };

  /* rolling for a time dt. Returns the time left if the marble rolled off the end */
  const ride = (W, m, dt) => {
    const q = W.M.solid[m.on], l = q.l, pull = (s, v) => { const c = l.at(Math.max(0, Math.min(l.L, s))), press = Math.abs(G * Math.abs(c.tx) - v * v * c.k * l.sgn), f = DRAG * press; let a = G * c.ty; if (v > 1e-6) a -= f; else if (v < -1e-6) a += f; else a = Math.abs(a) <= f ? 0 : a - Math.sign(a) * f; return a * 5 / 7; };
    const a1 = pull(m.s, m.v), vm = m.v + a1 * dt / 2, a = l.pts.length === 2 ? a1 : pull(m.s + m.v * dt / 2, vm), s0 = m.s, v0 = m.v; let s1 = s0 + v0 * dt + a * dt * dt / 2, v1 = v0 + a * dt, used = dt; if (v0 && Math.sign(v1) !== Math.sign(v0) && Math.abs(G * l.at(s0).ty) <= DRAG * G) { v1 = 0; s1 = s0; }
    if (s1 < 0 || s1 > l.L) { const end = s1 < 0 ? 0 : l.L, d = end - s0; /* when exactly does it reach the end? */ const D = v0 * v0 + 2 * a * d; used = Math.abs(a) < 1e-9 ? d / v0 : (() => { const r = Math.sqrt(Math.max(0, D)), t1 = (-v0 + r) / a, t2 = (-v0 - r) / a; return [t1, t2].filter(t => t >= -1e-12).sort((x, y) => x - y)[0] ?? dt; })(); used = Math.max(0, Math.min(dt, used)); s1 = end; v1 = v0 + a * used; }
    for (const b of q.bells) if ((s0 < b.s && s1 >= b.s) || (s0 > b.s && s1 <= b.s)) { const d = b.s - s0, r = Math.sqrt(Math.max(0, v0 * v0 + 2 * a * d)) * Math.sign(d), t = Math.abs(v0 + r) < 1e-9 ? used : 2 * d / (v0 + r); W.hits.push({ id: b.b.id, t: W.t + Math.max(0, Math.min(dt, t)), v: Math.abs(r), m: m.id }); }
    m.s = s1; m.v = v1; m.roll += l.sgn * (s1 - s0) / R;
    if (s1 === 0 || s1 === l.L) if ((s1 === 0 && v1 <= 0 && (v1 < 0 || G * l.at(0).ty < 0)) || (s1 === l.L && v1 > 0)) { free(W.M, m); return dt - used; } const c = l.at(m.s); /* on a hump a fast marble takes off */ if (l.sgn * c.k > 0 && m.v * m.v * Math.abs(c.k) > G * Math.abs(c.tx) + 0.5) { free(W.M, m); } return 0;
  };
  /* the point of a line that is nearest to (x, y) */
  const near = (wood, x, y) => { let best = 1e9, bi = 0, bf = 0, bx = 0, by = 0, from = 1, to = wood.length; if (to > 40) { /* a bent rail has many pieces: first find the right part of it */ let far = 1e9, k = 0; for (let i = 0; i < to; i += 8) { const dx = x - wood[i][0], dy = y - wood[i][1], d = dx * dx + dy * dy; if (d < far) { far = d; k = i; } } from = Math.max(1, k - 8); to = Math.min(to, k + 10); } for (let i = from; i < to; i++) { const A = wood[i - 1], B = wood[i], dx = B[0] - A[0], dy = B[1] - A[1], f = Math.max(0, Math.min(1, ((x - A[0]) * dx + (y - A[1]) * dy) / (dx * dx + dy * dy || 1))), px = A[0] + dx * f, py = A[1] + dy * f, d = (x - px) * (x - px) + (y - py) * (y - py); if (d < best) { best = d; bi = i - 1; bf = f; bx = px; by = py; } } return { d: Math.sqrt(best), i: bi, f: bf, x: bx, y: by }; };
  /* a flying marble meets something hard: nx, ny points from the thing to the marble */
  const bounce = (m, nx, ny, e) => { const tx = -ny, ty = nx, vn = m.vx * nx + m.vy * ny, vt = m.vx * tx + m.vy * ty, jn = -(1 + e) * vn, slip = vt - m.w * R, J = Math.max(-GRIP * jn, Math.min(GRIP * jn, -2 * slip / 7)), n1 = vn + jn, t1 = vt + J; m.vx = nx * n1 + tx * t1; m.vy = ny * n1 + ty * t1; m.w -= 2.5 * J / R; return -vn; };
  const fly = (W, m, dt) => {
    m.x += m.vx * dt; m.y += m.vy * dt + G * dt * dt / 2; m.vy += G * dt; m.roll += m.w * dt; const M = W.M;
    for (const q of M.solid) {
      const l = q.l, b = l.box; if (m.x < b[0] - 0.002 || m.x > b[2] + 0.002 || m.y < b[1] - (q.rocker ? 0.05 : 0.002) || m.y > b[3] + 0.002) continue;
      if (q.rocker && q.turn >= 1) { const f = near(finOf(q.p, TIP * q.side), m.x, m.y); if (f.d < R + 0.002 && f.d > 1e-6) { const nx = (m.x - f.x) / f.d, ny = (m.y - f.y) / f.d; if (m.vx * nx + m.vy * ny < 0) { bounce(m, nx, ny, 0.1); m.x = f.x + nx * (R + 0.002); m.y = f.y + ny * (R + 0.002); } } }
      const p = near(l.wood, m.x, m.y); if (p.d >= R + H || p.d < 1e-9) continue; const nx = (m.x - p.x) / p.d, ny = (m.y - p.y) / p.d, vn = m.vx * nx + m.vy * ny; if (vn >= 0) continue;
      const back = Math.min(dt, (R + H - p.d) / -vn), t = W.t + dt - back, s = l.len[p.i] + p.f * (l.len[p.i + 1] - l.len[p.i]), c = l.at(s), top = nx * (l.sgn * c.ty) + ny * (-l.sgn * c.tx) > 0.985;
      if (q.rings && -vn > QUIET) W.hits.push({ id: q.p.id, t, v: -vn, m: m.id }); else if (-vn > 0.25) W.knocks.push({ t, v: -vn, x: m.x, y: m.y });
      m.x += nx * (R + H - p.d); m.y += ny * (R + H - p.d); bounce(m, nx, ny, -vn < SOFT ? 0 : q.e); const n1 = m.vx * nx + m.vy * ny;
      if (top && (n1 < SOFT * 0.5 || q.rocker)) { const tx = -ny, ty = nx, vt = m.vx * tx + m.vy * ty; m.v = l.sgn * (5 * vt + 2 * m.w * R) / 7; m.s = Math.max(0, Math.min(l.L, s)); m.on = q.i; if (q.rocker && q.turn >= 1 && (m.s - l.L / 2) * q.side < 0) { q.side = -q.side; q.turn = 0; W.knocks.push({ t, v: 0.5, x: m.x, y: m.y, tip: true }); } return; }
    }
  };
  /* a rolling marble runs into wood or metal that stands across its rail: it bounces off, like a flying one */
  const bump = (W, m) => { const M = W.M, own = M.solid[m.on]; let c = null; for (const q of M.solid) { const b = q.l.box; if (q === own || m.x < b[0] || m.x > b[2] || m.y < b[1] || m.y > b[3]) continue; const p = near(q.l.wood, m.x, m.y); if (p.d >= R + H - 1e-4 || p.d < 1e-9) continue; c = c || own.l.at(m.s); const nx = (m.x - p.x) / p.d, ny = (m.y - p.y) / p.d, vn = m.v * (c.tx * nx + c.ty * ny); if (vn > -0.01) continue; free(M, m); m.x += nx * (R + H - p.d); m.y += ny * (R + H - p.d); bounce(m, nx, ny, -vn < SOFT ? 0 : q.e); if (q.rings && -vn > QUIET) W.hits.push({ id: q.p.id, t: W.t, v: -vn, m: m.id }); else if (-vn > 0.25) W.knocks.push({ t: W.t, v: -vn, x: m.x, y: m.y }); return; } };
  /* two marbles meet. On the same rail they push along it, otherwise both are free for a moment */
  const meet = (W, a, b) => { const M = W.M; if (a.on !== null && a.on === b.on) { const [p, q] = a.s < b.s ? [a, b] : [b, a], gap = Math.hypot(a.x - b.x, a.y - b.y); if (gap >= 2 * R) return; const u = p.v - q.v; if (u > 0) { const j = (1 + GLASS) / 2 * u; p.v -= j; q.v += j; if (u > 0.15) W.knocks.push({ t: W.t, v: u * 0.6, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, glass: true }); } const push = (2 * R - gap) / 2; p.s = Math.max(0, p.s - push); q.s = Math.min(M.solid[q.on].l.L, q.s + push); return; }
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= 2 * R || d < 1e-9) return; const vel = m => { if (m.on === null) return [m.vx, m.vy]; const c = M.solid[m.on].l.at(m.s); return [c.tx * m.v, c.ty * m.v]; }, va = vel(a), vb = vel(b), nx = dx / d, ny = dy / d, u = (va[0] - vb[0]) * nx + (va[1] - vb[1]) * ny; if (u <= 0) return; if (a.on !== null) free(M, a); if (b.on !== null) free(M, b); const j = (1 + GLASS) / 2 * u, push = (2 * R - d) / 2; a.vx -= nx * j; a.vy -= ny * j; b.vx += nx * j; b.vy += ny * j; a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push; if (u > 0.15) W.knocks.push({ t: W.t, v: u * 0.6, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, glass: true }); };
  /* one thousandth of a second */
  const tick = W => {
    const { wall, M } = W, beat = wall.turn / wall.beats, dt = DT; while (W.next * beat / 4 <= W.t + 1e-9) { const k = W.next / 4 % wall.beats; for (const h of M.hoppers) if (h.beats.includes(k)) drop(W, h); W.next++; }
    for (const r of M.rockers) if (r.turn < 1) { r.turn = Math.min(1, r.turn + dt / TURN); r.l = rockerLine(r.p, angle(r)); }
    for (const m of W.marbles) { if (m.on !== null) { const left = ride(W, m, dt); if (left > 1e-7 && m.on === null) fly(W, m, left); } else fly(W, m, dt); place(M, m); if (m.on !== null) bump(W, m); }
    const L = W.marbles; for (let i = 1; i < L.length; i++) for (let j = 0; j < i; j++) if (Math.abs(L[i].x - L[j].x) < 2 * R && Math.abs(L[i].y - L[j].y) < 2 * R) { meet(W, L[j], L[i]); place(M, L[i]); place(M, L[j]); }
    for (let i = L.length - 1; i >= 0; i--) { const m = L[i]; if (Math.abs(m.x - m.ax) + Math.abs(m.y - m.ay) > 0.006) { m.ax = m.x; m.ay = m.y; m.at = W.t; } m.left = Math.min(m.at + REST, m.born + ROUNDS * wall.turn) - W.t; if (m.y > W.floor + R || m.left <= 0 || Math.abs(m.x) > 5) { L.splice(i, 1); W.out++; } } W.t += dt;
  };
  const run = (W, seconds) => { const n = Math.round(seconds / DT); for (let i = 0; i < n; i++) tick(W); return W; };
  /* what will this wall play? Runs it for some rounds and takes the last one. Gives the hits, their time counted from the start of the round, and the ways of the marbles. go(ms) works for so many milliseconds and says whether it is done, so that a full wall does not stop the picture */
  const foretell = (wall, rounds = 3, ways = true) => {
    const W = start(wall), T = wall.turn, from = (rounds - 1) * T, trail = new Map(), n = Math.round(rounds * T / DT); let i = 0;
    return {
      go(ms) { const end = ms ? performance.now() + ms : Infinity; while (i < n) { tick(W); if (ways) for (const m of W.marbles) if (m.born < T - 1e-6 && Math.round((W.t - m.born) / DT) % 14 === 0) { let q = trail.get(m.id); if (!q) trail.set(m.id, q = []); if (m.on === null) q.push([m.x, m.y]); } i++; if (!(i & 31) && performance.now() > end) break; } return i >= n; },
      get: () => ({ hits: W.hits.filter(h => h.t >= from - 1e-6 && h.t < from + T - 1e-6).map(h => ({ ...h, t: h.t - from })).sort((a, b) => a.t - b.t), ways: [...trail.values()], busy: W.marbles.length }),
    };
  };
  const foresee = (wall, rounds, ways) => { const f = foretell(wall, rounds, ways); f.go(); return f.get(); };
  const energy = (W, m) => { if (m.on !== null) { const c = W.M.solid[m.on].l.at(m.s); return 0.7 * m.v * m.v - G * c.y; } return 0.5 * (m.vx * m.vx + m.vy * m.vy) + 0.2 * m.w * m.w * R * R - G * m.y; };
  const api = { G, R, H, DRAG, DT, TIP, ARM, FIN, WOOD, BAR, GLASS, cycloid, swing, line, barLine, rockerLine, finOf, angle, build, start, edit, drop, tick, run, foretell, foresee, energy, REST, ROUNDS, MANY }; if (typeof module !== 'undefined') module.exports = api; else globalThis.Roll = api;
})();
