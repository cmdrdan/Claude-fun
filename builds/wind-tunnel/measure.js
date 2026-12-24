// Turning the simulation's forces into the numbers on the page, and deciding when they can be trusted.
//
// Drag and lift are shown on a scale where the coin (a round thing 0.14 tunnel-widths wide) has a
// drag of 100 in the normal wind. Time is counted in "lengths": how long the normal wind takes to
// travel one tunnel-width.
(function () {
'use strict';
const L = typeof module !== 'undefined' ? require('./lbm.js') : window.LBM;
const S = typeof module !== 'undefined' ? require('./shapes.js') : window.SHAPES;
const SPEED = 0.08;       // normal wind, cells per step
const THICK = 1500;       // Reynolds number of the whole tunnel in the normal wind; the coin's is 210
const COINPUSH = 1.62;    // drag coefficient of the coin in this tunnel at that number (measured; test.mjs checks it)
const SHORTEST = 1.6;     // on short screens the air goes on past the edge of the picture, so that it has room to swirl
const SETTLE = 2;         // lengths to wait after a change before measuring
const WATCH = 3;          // lengths to measure for
const PATIENCE = 9;       // after this many lengths, take the number even if the wind is still changing

// everything the air needs to know for a tunnel n cells wide and `long` widths long
function plan(n, long, wind = 1) {
  const pad = Math.round(L.PAD * n);
  return { nx: Math.round(Math.max(long, SHORTEST) * n) + pad, ny: n, pad, u: SPEED * wind, nu: SPEED * n / THICK };
}
const stepsPerLength = (n) => n / SPEED;
const perCoin = (n) => 100 / (0.5 * SPEED * SPEED * S.COIN * n * COINPUSH);   // force in cells -> number on the page

// Keeps a running account of the numbers for each shape, and of the wind at one spot.
class Meter {
  constructor(count) { this.count = count; this.reset(); }
  // something changed: start again
  reset(count = this.count) {
    this.count = count; this.age = 0; this.log = [];
    this.now = Array.from({ length: count }, () => ({ drag: 0, lift: 0 }));
  }
  // forces: [[along, across], ...] already on the page's scale; spot: wind speed at the candle, 1 = free wind
  add(dt, forces, spot = 0) {
    this.age += dt;
    const keep = this.log;
    keep.push({ t: this.age, dt, f: forces, spot });
    while (keep.length && keep[0].t < this.age - WATCH) keep.shift();
    const a = Math.min(1, dt / 0.35);
    forces.forEach((f, i) => { const n = this.now[i]; if (n) { n.drag += a * (f[0] - n.drag); n.lift += a * (f[1] - n.lift); } });
  }
  get waiting() { return this.age < SETTLE; }
  get done() { return Math.max(0, Math.min(1, (this.age - SETTLE) / WATCH)); }
  // Has the wind stopped changing? A new wake can take a while to begin swinging, and a number taken before that
  // would be wrong. So compare the first half of what was measured with the second half.
  get steady() {
    const half = this.age - WATCH / 2, all = this.count ? this.log : [], sum = (f, i) => f.reduce((a, b) => a + b[i], 0);
    let l = 0, n = 0; for (const r of all) { l += r.dt * sum(r.f, 1); n += r.dt; } l /= n || 1;
    const part = (rows) => { let t = 0, d = 0, w = 0, s = 0; for (const r of rows) { t += r.dt; d += r.dt * sum(r.f, 0); w += r.dt * r.spot; s += r.dt * (sum(r.f, 1) - l) ** 2; } t = t || 1; return [d / t, Math.sqrt(s / t), w / t]; };
    const a = part(all.filter((r) => r.t < half)), b = part(all.filter((r) => r.t >= half));
    return Math.abs(a[0] - b[0]) < 5 + 0.07 * Math.abs(b[0]) && b[1] < 2 + 1.35 * a[1] && Math.abs(a[2] - b[2]) < 0.02 + 0.07 * b[2];
  }
  get ready() { return this.done >= 1 && (this.age > PATIENCE || this.steady); }
  // averages over everything measured since the wind settled (at most the last WATCH lengths)
  read() {
    const from = Math.min(SETTLE, Math.max(0, this.age - 0.5));
    const rows = this.log.filter((r) => r.t >= from), out = [];
    let time = 0, spot = 0;
    for (const r of rows) { time += r.dt; spot += r.dt * r.spot; }
    for (let i = 0; i < this.count; i++) {
      let d = 0, l = 0, s = 0;
      for (const r of rows) if (r.f[i]) { d += r.dt * r.f[i][0]; l += r.dt * r.f[i][1]; }
      d /= time || 1; l /= time || 1;
      for (const r of rows) if (r.f[i]) s += r.dt * (r.f[i][1] - l) ** 2;
      out.push({ drag: d, lift: l, swing: Math.sqrt(s / (time || 1)) });
    }
    const sum = (k) => out.reduce((a, b) => a + b[k], 0);
    let swing = 0; const lift = sum('lift');
    for (const r of rows) swing += r.dt * (r.f.reduce((a, b) => a + b[1], 0) - lift) ** 2;
    return { each: out, drag: sum('drag'), lift, swing: Math.sqrt(swing / (time || 1)), spot: spot / (time || 1), time };
  }
}

// Wind speed over a small round patch, from arrays of speeds on the grid (1 = free normal wind)
function spotWind(ux, uy, w, n, x, y, r) {
  let s = 0, c = 0;
  const X = x * n + 0.5, Y = y * n + 0.5, R = r * n;
  for (let j = Math.ceil(Y - R); j <= Y + R; j++) for (let i = Math.ceil(X - R); i <= X + R; i++) {
    if ((i - X) ** 2 + (j - Y) ** 2 > R * R) continue;
    const k = j * w + i; s += Math.hypot(ux[k], uy[k]); c++;
  }
  return c ? s / c / SPEED : 0;
}

// Run a whole measurement with the plain JavaScript air. Used by the tests and to make start.js.
function trial(shapes, opts = {}) {
  const n = opts.n || 96, long = opts.long || 1.6, wind = opts.wind || 1;
  const p = plan(n, long, wind), air = new L.Air(p), g = S.raster(shapes, n, p.nx);
  air.shape(g.dist, g.id, shapes.length);
  // begin with a wavy wind, so a perfectly even shape does not take ages to begin shedding
  const kick = opts.kick ?? 0.5;
  air.set((x, y) => (g.dist[y * air.w + x] <= 0 ? [0, 0, 0] : [0, p.u, kick * p.u * Math.sin(x / n * 9) * Math.sin(Math.PI * (y - 0.5) / n)]));
  const meter = new Meter(shapes.length), per = Math.round(n / 9), k = perCoin(n), dt = per / stepsPerLength(n);
  const until = opts.settle === undefined && opts.watch === undefined ? null : (opts.settle ?? SETTLE) + (opts.watch ?? WATCH);
  while (until ? meter.age < until : !meter.ready) {
    const f = shapes.map(() => [0, 0]);
    for (let i = 0; i < per; i++) { air.once(); air.force.forEach((q, j) => { f[j][0] += q[0] * k / per; f[j][1] -= q[1] * k / per; }); }
    const c = opts.candle;
    meter.add(dt, f, c ? spotWind(air.ux, air.uy, air.w, n, c.x, c.y, c.r) : 0);
    if (opts.each) opts.each(meter, air);
  }
  return Object.assign(meter.read(), { air, meter });
}

const api = { SPEED, THICK, COINPUSH, SETTLE, WATCH, PATIENCE, plan, stepsPerLength, perCoin, Meter, spotWind, trial };
if (typeof module !== 'undefined') module.exports = api;
if (typeof window !== 'undefined') window.MEASURE = api;
})();
