/* A small boat with one sail, worked out from the wind up. No drawing here.
   Metres and seconds. x runs east and z runs south. An angle of 0 points north and grows to the east, as on a compass.
   The wind is named by where it comes from, as sailors do. */
(function (root) {
'use strict';
const PI = Math.PI, TAU = PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), wrap = a => { a = (a + PI) % TAU; return (a < 0 ? a + TAU : a) - PI; }, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

/* ---------- soft noise, always the same for the same place ---------- */
const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; }

/* ---------- the wind ----------
   env: { from, speed, gust, veer, tide: { to, speed }, lee(x, z, from) }
   A gust is a patch of stronger wind some 60 metres across, that travels with the wind and darkens the water. */
function gustAt(env, x, z, t) { if (!env.gust) return 0; const s = Math.sin(env.from), c = Math.cos(env.from), v = env.speed * .9 * t, a = (-x * s + z * c) - v, b = x * c + z * s, n = noise(a / 62 + 40, b / 88 + 7) * .72 + noise(a / 25 + 9, b / 34 + 71) * .28; return smooth(.5, .78, n); }
function windAt(env, x, z, t) { const g = gustAt(env, x, z, t), turn = (env.veer || 0) * (Math.sin(t / 41) * .6 + Math.sin(t / 17.3 + 2) * .4), from = env.from + turn, lee = env.lee ? env.lee(x, z, env.from) : 1, v = env.speed * (1 - .12 * (env.gust || 0) + (env.gust || 0) * g) * lee; return [-Math.sin(from) * v, Math.cos(from) * v, g, v]; }
/* the stream: the sea itself moving, strongest where it is squeezed between two islands */
const tideAt = (env, x, z) => (env.tide ? env.tide(x, z) : [0, 0]);

/* ---------- the boat ---------- */
const HULL = { mass: 300, area: 9, reefed: 5.4, arm: 2.45, long: 4.8, sheetMin: .1, sheetMax: 1.45, tip: 1.02 };
const fresh = (x, z, h) => ({ x, z, h, vx: 0, vz: 0, r: 0, sheet: .8, boom: 0, boomV: 0, heel: 0, heelV: 0, lean: 0, flap: 1, attack: 0, speed: 0, u: 0, v: 0, over: 0, reef: false, rudder: 0, aw: 0, awV: 0, gybed: 0, push: 0, aground: 0 });

/* how hard the sail pulls across the wind and along it, by the angle at which the wind meets it (measured on real sails: strongest near 20 degrees, then it stalls) */
function lift(a) { return a < .36 ? 1.5 * Math.sin(a / .36 * PI / 2) : 1.5 + (1.08 * Math.sin(2 * a) - 1.5) * smooth(.36, .8, a); }
const drag = a => .045 + .07 * lift(a) ** 2 + 1.25 * Math.sin(a) ** 2;

/* ctl: { turn: -1..1 (to the right is positive), pull: -1..1 (1 pulls the rope in), row: 0..1 }
   ground(x, z): how deep the water is, and which way it gets deeper: [depth, dx, dz] */
function step(b, ctl, env, t, dt, ground) {
  const s = Math.sin(b.h), c = Math.cos(b.h), W = windAt(env, b.x, b.z, t), T = tideAt(env, b.x, b.z); b.gust = W[2]; b.wind = W[3];
  if (b.over > 0) { /* she has gone over: a few seconds to get her up and bail her out */ b.over -= dt; b.vx += (T[0] - b.vx) * dt; b.vz += (T[1] - b.vz) * dt; b.heel += ((b.over > 1.6 ? 1.45 * Math.sign(b.heel || 1) : 0) - b.heel) * Math.min(1, dt * 2.4); b.heelV = 0; b.x += b.vx * dt; b.z += b.vz * dt; b.r = 0; b.flap = 1; b.sheet = Math.max(b.sheet, .9); if (b.over <= 0) { b.over = 0; b.heel *= .3; } return b; }
  b.rudder += clamp(ctl.turn - b.rudder, -dt * 5, dt * 5); b.sheet = clamp(b.sheet - (ctl.pull || 0) * dt * .62, HULL.sheetMin, HULL.sheetMax);
  /* the wind as the boat feels it, along her and across her */ const ax = W[0] - b.vx, az = W[1] - b.vz, af = ax * s - az * c, ar = ax * c + az * s, V = Math.hypot(af, ar) || 1e-6; b.awV = V; b.aw = Math.atan2(-ar, -af);
  /* the sail trails in the wind like a flag, until the rope stops it */ let free = Math.atan2(ar, -af); if (Math.abs(free) > PI - .3 && free * b.boom < 0 && Math.abs(b.boom) > .15) free = Math.sign(b.boom) * PI; /* with the wind right behind, the sail stays on its side until the wind gets well behind it */ const want = clamp(free, -b.sheet, b.sheet), before = b.boom; const k = 26, d = 8.5; b.boomV += ((want - b.boom) * k * (.35 + V / 7) - b.boomV * d) * dt; b.boom += b.boomV * dt; if (Math.abs(b.boom) > b.sheet) { b.boom = clamp(b.boom, -b.sheet, b.sheet); b.boomV = 0; } b.gybed = Math.max(0, b.gybed - dt); if (before * b.boom < 0 && Math.abs(b.aw) > 2 && Math.abs(b.boomV) > 1) b.gybed = 1;
  let a = Math.abs(wrap(free - b.boom)); const side = Math.sign(wrap(free - b.boom)) || 1; b.attack = a; b.flap += ((1 - smooth(.03, .12, a)) - b.flap) * Math.min(1, dt * 7);
  const q = .6 * V * V * (b.reef ? HULL.reefed : HULL.area), full = 1 - .85 * (1 - smooth(.03, .12, a)), wf = af / V, wr = ar / V; /* across the wind, towards the side the sail gives way to */
  const lf = wr * side, lr = -wf * side, tilt = Math.cos(b.heel) ** 2, L = q * lift(a) * full * tilt, D = q * drag(a) * tilt; let F = L * lf + D * wf, S = L * lr + D * wr; if (F * 0 !== 0) F = S = 0;
  /* the water: she slips along easily and sideways hardly at all */ const wx = b.vx - T[0], wz = b.vz - T[1], u = wx * s - wz * c, v = wx * c + wz * s; b.u = u; b.v = v; b.speed = Math.hypot(b.vx, b.vz);
  F -= 9 * u + 21 * u * Math.abs(u) * (1 + .5 * b.heel * b.heel) + 34 * Math.sign(u) * (Math.abs(u) / 3.3) ** 7 + Math.abs(b.rudder) * 9 * u * Math.abs(u) + .5 * 1.2 * .55 * -af * V; S -= 130 * v + 700 * v * Math.abs(v) + 400 * Math.abs(u) * v; S += .5 * 1.2 * .9 * ar * V;
  if (ctl.row) F += 105 * ctl.row * (.6 + .4 * Math.sin(t * 3.2)) * (u > 1.4 ? 0 : 1);
  if (b.push) F += b.push;
  /* the ground */ if (ground) { const g = ground(b.x, b.z); b.aground = g[0] < .55 ? 1 - Math.max(0, g[0]) / .55 : 0; if (b.aground) { const p = 520 * b.aground, gf = g[1] * s - g[2] * c, gr = g[1] * c + g[2] * s; F += p * gf - 420 * b.aground * u; S += p * gr - 420 * b.aground * v; } }
  b.vx += (F * s + S * c) / HULL.mass * dt; b.vz += (-F * c + S * s) / HULL.mass * dt; b.x += b.vx * dt; b.z += b.vz * dt;
  /* the tiller works only while water runs past it */ const flow = u > 0 ? .35 * u * u + 1.3 * u : -.35 * u * u, helm = .1 * b.rudder * flow + (ctl.row ? .5 * ctl.turn * (u < 1.5 ? 1 : 0) : 0), pullUp = .055 * clamp(b.heel, -.8, .8) * -1 * Math.min(3, Math.abs(u)); b.r += (helm * 2.1 + pullUp - b.r * (1.1 + .55 * Math.abs(u))) * dt; b.h = wrap(b.h + b.r * dt);
  /* she leans; you lean the other way, but only so far */ const over = S * 0 + (L * lr + D * wr) * HULL.arm; b.lean += (clamp(-over / 1000, -1, 1) - b.lean) * Math.min(1, dt * 1.5); const back = -1450 * Math.sin(b.heel) * Math.cos(b.heel * .8) + b.lean * 760 * Math.cos(b.heel); b.heelV += ((over + back) / 330 - b.heelV * 3.1) * dt; b.heel += b.heelV * dt; if (Math.abs(b.heel) > HULL.tip) { b.over = 6.5; b.heelV = 0; }
  return b;
}

/* ---------- a good hand at the rope, and one at the tiller ---------- */
/* the rope as it should be: out until the sail begins to flap, then in until it just stops */
const trim = b => clamp(Math.abs(b.aw) > 2.4 ? 1.45 : Math.abs(b.aw) - .33, HULL.sheetMin + .02, 1.42);
const rope = (b, ease = 0) => clamp((b.sheet - Math.min(HULL.sheetMax, trim(b) + ease + (Math.abs(b.heel) > .5 ? .35 : 0))) * 5, -1, 1);
/* steer for a place; if it lies too close to where the wind comes from, zigzag. mem keeps which side we are on */
const CLOSE = .82;
function steer(b, to, env, t, mem, wide = 45, deep = null) {
  const T = tideAt(env, b.x, b.z), dx = to[0] - b.x, dz = to[1] - b.z, far = Math.hypot(dx, dz) || 1, bear = Math.atan2(dx, -dz), off = wrap(bear - env.from); let aim = bear;
  if (Math.abs(off) < CLOSE - .02) { /* too close: hold one side until the place can be reached on the other */ if (!mem.side) mem.side = off >= 0 ? 1 : -1; const across = far * Math.sin(off); /* how far we are to the side of the line that runs straight into the wind */ if (mem.side > 0 && across < -Math.min(wide, far * .45)) mem.side = -1; else if (mem.side < 0 && across > Math.min(wide, far * .45)) mem.side = 1; if (deep && t > (mem.wait || 0)) { /* land ahead on this leg: turn early */ const a = env.from + mem.side * CLOSE, bad = d => deep(b.x + Math.sin(a) * d, b.z - Math.cos(a) * d) < 1.6; if (bad(10) || bad(20) || bad(30)) { mem.side = -mem.side; mem.wait = t + 9; } } if (mem.side * across > 0 && Math.abs(off) > CLOSE - .1) aim = bear; else aim = env.from + mem.side * CLOSE; }
  else { mem.side = 0; /* lean into the tide */ const sp = Math.max(1.2, Math.hypot(b.vx - T[0], b.vz - T[1])), cr = T[0] * Math.cos(bear) + T[1] * Math.sin(bear); aim = bear - Math.asin(clamp(cr / sp, -.8, .8)); if (Math.abs(wrap(aim - env.from)) < CLOSE) aim = env.from + Math.sign(wrap(aim - env.from) || 1) * CLOSE; }
  if (deep && b.aground) { let best = -9; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, q = Math.min(4, deep(b.x + Math.sin(a) * 9, b.z - Math.cos(a) * 9)) + .8 * Math.cos(a - b.h); if (q > best) { best = q; aim = a; } } mem.off = t + 2; } else if (t < (mem.off || 0)) aim = b.h;
  const e = wrap(aim - b.h); mem.aim = aim; mem.row = (b.u < .5 && Math.abs(b.aw) < .6) || b.aground || t < (mem.off || 0) ? 1 : 0; /* stuck with her nose in the wind: row her round */ return clamp(e * 2.2 - b.r * 1.1, -1, 1);
}
const api = { fresh, step, windAt, gustAt, tideAt, lift, drag, trim, rope, steer, noise, hash, wrap, clamp, smooth, HULL, CLOSE, PI, TAU };
root.Sail = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
