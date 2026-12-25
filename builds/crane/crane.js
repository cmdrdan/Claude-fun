/* Crane: the crane as pure geometry. The square is cut by its creases into fields. In every flat state each field has a place (a turn, a shift, perhaps mirrored) and a height in the pile. */
(() => {
  'use strict';
  const T8 = Math.tan(Math.PI / 8), P = T8 * Math.SQRT1_2, M = 0.5; /* P: where the creases of the corners meet the middle lines */
  /* places on the sheet: corners N E S W, middle O */
  const id = [1, 0, 0, 0, 1, 0], use = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2], m[3] * p[0] + m[4] * p[1] + m[5]];
  const after = (a, b) => [a[0] * b[0] + a[1] * b[3], a[0] * b[1] + a[1] * b[4], a[0] * b[2] + a[1] * b[5] + a[2], a[3] * b[0] + a[4] * b[3], a[3] * b[1] + a[4] * b[4], a[3] * b[2] + a[4] * b[5] + a[5]];
  /* mirror at the line through p and q */
  const mirror = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], n = dx * dx + dy * dy, c = (dx * dx - dy * dy) / n, s = 2 * dx * dy / n; return [c, s, p[0] - c * p[0] - s * p[1], s, -c, p[1] - s * p[0] + c * p[1]]; };
  const side = (p, q, x) => (q[0] - p[0]) * (x[1] - p[1]) - (q[1] - p[1]) * (x[0] - p[0]);
  const up = m => m[0] * m[4] - m[1] * m[3] > 0;
  /* fields: {name, p: corners on the sheet, at: [place in every state], h: [height in every state]} */
  const build = () => { const s = (x, y) => [x, y]; let F = [];
    const add = (name, ...p) => { F.push({ name, p, at: [id], h: [0] }); };
    const O = s(0, 0), C = { S: s(0, -1), N: s(0, 1), E: s(1, 0), W: s(-1, 0) }, m = { SE: s(M, -M), SW: s(-M, -M), NE: s(M, M), NW: s(-M, M) }, q = { SE: s(P, -P), SW: s(-P, -P), NE: s(P, P), NW: s(-P, P) };
    for (const [a, l, r] of [['S', 'SW', 'SE'], ['N', 'NE', 'NW']]) { add(a + '.hump', O, q[l], q[r]); add(a + '.wing', q[l], C[a], q[r]); add(a + '.' + l, q[l], m[l], C[a]); add(a + '.' + r, q[r], C[a], m[r]); }
    for (const a of ['E', 'W']) for (const b of ['S', 'N']) { const k = b + a; add(a + '.' + b + '.in', O, q[k], C[a]); add(a + '.' + b + '.out', q[k], m[k], C[a]); }
    const next = (place, height) => { for (const f of F) { const i = f.at.length - 1, m = place(f, f.at[i], f.h[i]), h = height(f, f.at[i], f.h[i]); f.at.push(m); f.h.push(h); } };
    const has = (f, ...w) => w.some(x => f.name.split('.').includes(x));
    /* 1  the square base: N, E and W go down to S */
    const fy = mirror([0, 0], [1, 0]), se = mirror(O, m.SE), sw = mirror(O, m.SW), toE = after(id, se), toW = after(id, sw);
    next(f => f.name[0] === 'S' ? id : f.name[0] === 'N' ? fy : f.name[0] === 'E' ? (has(f, 'S') ? toE : after(fy, mirror(O, m.NE))) : (has(f, 'S') ? toW : after(fy, mirror(O, m.NW))), f => ({ S: 4, N: -4 }[f.name[0]] ?? (has(f, 'S') ? 2 : -2)));
    /* 2 and 3  petals: the corner S goes up, then N on the other side */
    const lift = mirror([-P, -P], [P, -P]), B = [0, -1];
    for (const [a, z] of [['S', 1], ['N', -1]]) next((f, o) => { if (f.name === a + '.wing') return after(lift, o); if (f.name[0] === a && !has(f, 'hump')) { const r = f.name.endsWith('E') ? 1 : -1; return after(mirror([r * P, -P], B), after(id, r > 0 ? after(z > 0 ? toE : after(fy, mirror(O, m.NE)), id) : z > 0 ? toW : after(fy, mirror(O, m.NW)))); } if ((f.name[0] === 'E' || f.name[0] === 'W') && has(f, a) && has(f, 'out')) { const r = f.name[0] === 'E' ? 1 : -1; return after(mirror([r * P, -P], B), o); } return o; },
      (f, o, h) => { if (f.name === a + '.wing') return 11 * z; if (f.name === a + '.hump') return 10 * z; if (f.name[0] === a) return 12 * z; if ((f.name[0] === 'E' || f.name[0] === 'W') && has(f, a)) return has(f, 'out') ? 12 * z : 9 * z; return h; });
    /* cut all chosen fields along a line of the present state */
    const cut = (pick, p, q) => { const G = []; for (const f of F) { const now = f.at.at(-1); if (!pick(f)) { G.push(f); continue; } const d = f.p.map(x => { const v = side(p, q, use(now, x)); return Math.abs(v) < 1e-9 ? 0 : v; }); if (d.every(v => v >= 0) || d.every(v => v <= 0)) { G.push(f); continue; } const A = [], Z = []; f.p.forEach((x, i) => { const j = (i + 1) % f.p.length, y = f.p[j]; if (d[i] >= 0) A.push(x); if (d[i] <= 0) Z.push(x); if (d[i] * d[j] < 0) { const t = d[i] / (d[i] - d[j]), c = [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t]; A.push(c); Z.push(c); } }); G.push({ name: f.name, p: A, at: f.at.slice(), h: f.h.slice() }, { name: f.name, p: Z, at: f.at.slice(), h: f.h.slice() }); } F = G; };
    const beyond = (f, p, q) => { const now = f.at.at(-1); let s = 0; for (const x of f.p) s += side(p, q, use(now, x)); return s < 0; };
    /* 4 and 5  narrow the legs: both lower edges go to the middle line, behind, then in front */
    const t = Math.tan(Math.PI / 16), R = [t * 2, 1], L = [-t * 2, 1]; let Q = null;
    for (const z of [-1, 1]) { const mine = f => f.h.at(-1) * z >= 9; cut(mine, R, B); cut(mine, B, L); const mr = mirror(B, R), ml = mirror(B, L), far = f => mine(f) ? beyond(f, B, R) ? 1 : beyond(f, L, B) ? -1 : 0 : 0; next((f, o) => { const k = far(f); return k ? after(k > 0 ? mr : ml, o) : o; }, (f, o, h) => far(f) ? z * (25 - Math.abs(h)) : h); }
    { const a = 1 / t, b = (Math.SQRT2 - 1 + P) / P, x = Math.SQRT2 / (a + b); Q = [x, -1 + a * x]; }
    /* 6, 7 and 8  neck, tail and head: turned inside between the layers */
    const turn = (a, p, q) => { const mine = f => f.name[0] === a; cut(mine, p, q); const r = mirror(p, q), far = f => mine(f) && beyond(f, p, q); next((f, o) => far(f) ? after(r, o) : o, (f, o, h) => far(f) ? Math.sign(h) * (Math.abs(h) > 8.5 ? 8 - (Math.abs(h) - 9) * 0.45 : 4 - (Math.abs(h) - 4.85) * 0.4) : h); };
    const NECK = [[0, -0.315], [1, -0.315 - 0.36]], TAIL = [[-1, -0.315 - 0.42], [0, -0.315]]; turn('E', NECK[0], NECK[1]); turn('W', TAIL[0], TAIL[1]);
    /* the head: a line across the neck, a good way below its tip */
    const nk = mirror(...NECK), tip = use(nk, B), low = use(nk, [0, -0.72]), d = [tip[0] - low[0], tip[1] - low[1]], a1 = Math.atan2(d[1], d[0]) - 1.12, HEAD = [low, [low[0] + Math.cos(a1), low[1] + Math.sin(a1)]]; { const s0 = side(...HEAD, tip); turn('E', ...(s0 < 0 ? HEAD : [HEAD[1], HEAD[0]])); }
    /* 9  the wings come down to the sides; the fold is at the height of Q */
    const wing = f => (f.name[0] === 'S' || f.name[0] === 'N') && !has(f, 'hump'), lineW = [[-1, Q[1]], [1, Q[1]]]; cut(wing, ...lineW); for (const f of F) { f.wing = wing(f) && !beyond(f, ...lineW) ? f.name[0] : ''; f.at.push(f.at.at(-1)); f.h.push(f.h.at(-1)); }
    /* the pile: count only layers that really lie on each other */
    const covers = (A, B) => { for (const [P, R] of [[A, B], [B, A]]) for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], n = [q[1] - p[1], p[0] - q[0]], l = Math.hypot(...n), d = x => (x[0] * n[0] + x[1] * n[1]) / l, a = P.map(d), b = R.map(d); if (Math.min(...a) > Math.max(...b) - 1e-6 || Math.min(...b) > Math.max(...a) - 1e-6) return false; } return true; };
    for (let s = 1; s < F[0].at.length; s++) { const spot = F.map(f => f.p.map(x => use(f.at[s], x))), rank = []; for (const z of [1, -1]) { const L = F.map((_, i) => i).filter(i => F[i].h[s] * z > 0).sort((a, b) => (F[a].h[s] - F[b].h[s]) * z); for (const i of L) { let r = 0; for (const j of L) if (rank[j] !== undefined && F[j].h[s] !== F[i].h[s] && covers(spot[i], spot[j])) r = Math.max(r, Math.abs(rank[j])); rank[i] = z * (r ? r + 1 : 0.5); } } F.forEach((f, i) => { f.h[s] = rank[i] ?? 0; }); }
    return { fields: F, lines: { beak: [d[0] / Math.hypot(...d), d[1] / Math.hypot(...d)], neck: NECK, tail: TAIL, head: HEAD, wing: Q[1], Q }, states: F[0].at.length }; };
  /* all creases: which two fields meet there, and since which fold it is there */
  const creases = F => { const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6, out = []; F.forEach((f, i) => f.p.forEach((a, v) => { const b = f.p[(v + 1) % f.p.length]; for (let j = i + 1; j < F.length; j++) F[j].p.forEach((c, w) => { const d = F[j].p[(w + 1) % F[j].p.length]; if ((near(a, c) && near(b, d)) || (near(a, d) && near(b, c))) { let since = 99; for (let s = F[i].at.length - 1; s > 0; s--) if (up(F[i].at[s]) !== up(F[j].at[s])) since = s; if (F[i].wing !== F[j].wing && since === 99) since = 9; out.push({ a, b, i, j, since }); } }); })); return out; };
  /* the points inside the sheet where creases of the flat crane meet, with the angles between them */
  const crossings = (F, s = 8) => { const L = creases(F).filter(c => up(F[c.i].at[s]) !== up(F[c.j].at[s])), P = []; for (const c of L) for (const [p, q] of [[c.a, c.b], [c.b, c.a]]) { if (Math.abs(p[0]) + Math.abs(p[1]) > 1 - 1e-6) continue; let o = P.find(o => Math.hypot(o.p[0] - p[0], o.p[1] - p[1]) < 1e-6); if (!o) P.push(o = { p, dirs: [] }); o.dirs.push(Math.atan2(q[1] - p[1], q[0] - p[0])); } for (const o of P) { o.dirs.sort((a, b) => a - b); o.angles = o.dirs.map((d, i) => ((o.dirs[(i + 1) % o.dirs.length] - d + 2 * Math.PI) % (2 * Math.PI)) * 180 / Math.PI); o.sums = [0, 1].map(k => o.angles.filter((_, i) => i % 2 === k).reduce((a, b) => a + b, 0)); } return P; };
  const api = { creases, crossings, build, use, mirror, after, side, up }; if (typeof module !== 'undefined') module.exports = api; else globalThis.Crane = api;
})();
