/* How light goes: real glass, real angles, one wavelength at a time. No drawing here.
   The table is 160 units long and 100 wide. Angles are in radians, wavelengths in nanometres. */
(function (root) {
'use strict';
const PI = Math.PI, LO = 400, HI = 700;

/* ---------- what things are made of ----------
   How much a material bends light, from measured constants (Sellmeier's formula, wavelength in micrometres).
   glass: Schott N-BK7; heavy: Schott N-SF11; water: Daimon and Masumura 2007, at 20 degrees; diamond: Peter 1923 */
const sell = (B, C) => nm => { const l = (nm / 1000) ** 2; let s = 1; for (let i = 0; i < B.length; i++) s += B[i] * l / (l - C[i]); return Math.sqrt(s); };
const MATTER = {
  glass: sell([1.03961212, .231792344, 1.01046945], [.00600069867, .0200179144, 103.560653]),
  heavy: sell([1.73759695, .313747346, 1.89878101], [.013188707, .0623068142, 155.23629]),
  water: sell([.5684027565, .1726177391, .02086189578, .1130748688], [.005101829712, .01821153936, .02620722293, 10.69792721]),
  diamond: sell([.3306, 4.3356], [.175 ** 2, .106 ** 2]),
};
const NAMES = Object.keys(MATTER), STEPS = 300, TABLE = NAMES.map(k => Float64Array.from({ length: STEPS + 2 }, (_, i) => MATTER[k](LO + i * (HI - LO) / STEPS)));
const index = (m, nm) => { const x = (nm - LO) * STEPS / (HI - LO), i = x | 0, f = x - i, t = TABLE[m]; return t[i] + (t[i + 1] - t[i]) * f; };

/* how much of the light is thrown back where one material meets another, for light that is not polarised; 1 when it cannot get out at all */
function thrown(n1, n2, c1) { const k = n1 / n2, s2 = k * k * (1 - c1 * c1); if (s2 >= 1) return 1; const c2 = Math.sqrt(1 - s2), a = (n1 * c1 - n2 * c2) / (n1 * c1 + n2 * c2), b = (n1 * c2 - n2 * c1) / (n1 * c2 + n2 * c1); return (a * a + b * b) / 2; }

/* ---------- the shapes of the pieces, around their own middle ----------
   Edges run round the outside: ['s', x1, y1, x2, y2] is straight; ['a', cx, cy, r, from, to, side] is part of a circle, side 1 when the material is inside the circle and -1 when it is outside */
const poly = pts => pts.map((p, i) => ['s', p[0], p[1], pts[(i + 1) % pts.length][0], pts[(i + 1) % pts.length][1]]);
function lens(half, r, thick) { /* bulging: two arcs that meet near the rim */ const sag = r - Math.sqrt(r * r - half * half), e = thick, c = r - sag - e / 2, a = Math.asin(half / r), edge = []; edge.push(['a', -c, 0, r, -a, a, 1], ['a', c, 0, r, PI - a, PI + a, 1]); if (e > .01) edge.push(['s', e / 2, half, -e / 2, half], ['s', -e / 2, -half, e / 2, -half]); return edge; }
function hollow(half, r, mid) { const a = Math.asin(half / r), sag = r - Math.sqrt(r * r - half * half), c = r + mid / 2, x = mid / 2 + sag; return [['a', c, 0, r, PI - a, PI + a, -1], ['a', -c, 0, r, -a, a, -1], ['s', x, half, -x, half], ['s', -x, -half, x, -half]]; }
function rod(r, w, turn) { /* a bent rod: the middle of the bend is at the origin */ const o = r + w / 2, i = r - w / 2, p = (q, a) => [q * Math.cos(a), q * Math.sin(a)]; return [['a', 0, 0, o, 0, turn, 1], ['a', 0, 0, i, 0, turn, -1], ['s', ...p(o, turn), ...p(i, turn)], ['s', ...p(i, 0), ...p(o, 0)]]; }
const GEM = [[-7.5, -6], [7.5, -6], [13, -1.2], [0, 10.6], [-13, -1.2]];
const PIECES = {
  mirror: { name: 'Mirror', does: 'mirror', edges: [['s', 0, -9, 0, 9]] },
  bowl: { name: 'Bowl mirror', does: 'mirror', edges: [['a', -28, 0, 30, -.85, .85, 1]] },
  half: { name: 'Half mirror', does: 'half', edges: [['s', 0, -9, 0, 9]] },
  block: { name: 'Block', does: 'glass', of: 'glass', edges: poly([[-13, -8], [13, -8], [13, 8], [-13, 8]]) },
  prism: { name: 'Prism', does: 'glass', of: 'heavy', edges: poly([[0, -11.547], [10, 5.7735], [-10, 5.7735]]) },
  lens: { name: 'Lens', does: 'glass', of: 'glass', edges: lens(12, 26, .8) },
  bead: { name: 'Small lens', does: 'glass', of: 'glass', edges: lens(6, 11, .6) },
  hollow: { name: 'Hollow lens', does: 'glass', of: 'glass', edges: hollow(9, 26, 1.4) },
  drop: { name: 'Water drop', does: 'glass', of: 'water', edges: [['a', 0, 0, 12, 0, 2 * PI, 1]] },
  rod: { name: 'Bent rod', does: 'glass', of: 'glass', edges: rod(26, 6, PI * .75) },
  gem: { name: 'Diamond', does: 'glass', of: 'diamond', edges: poly(GEM) },
  paste: { name: 'Glass gem', does: 'glass', of: 'glass', edges: poly(GEM) },
};

/* ---------- one wavelength seen by the eye ----------
   The colour-matching curves of 1931, in the short form of Wyman, Sloan and Shirley (2013), turned into red, green and blue for a screen. Some values are below zero: no screen can show a pure colour of the rainbow, only mixtures. */
const bump = (x, m, a, b) => { const t = (x - m) * (x < m ? a : b); return Math.exp(-.5 * t * t); };
function seen(nm) { const X = .362 * bump(nm, 442, .0624, .0374) + 1.056 * bump(nm, 599.8, .0264, .0323) - .065 * bump(nm, 501.1, .0490, .0382), Y = .821 * bump(nm, 568.8, .0213, .0247) + .286 * bump(nm, 530.9, .0613, .0322), Z = 1.217 * bump(nm, 437, .0845, .0278) + .681 * bump(nm, 459, .0385, .0725); return [3.2406 * X - 1.5372 * Y - .4986 * Z, -.9689 * X + 1.8758 * Y + .0415 * Z, .0557 * X - .2040 * Y + 1.0570 * Z]; }
const WHITE = (() => { const s = [0, 0, 0]; for (let i = 0; i <= 300; i++) seen(LO + i).forEach((v, k) => (s[k] += v / 301)); return s; })();
/* scaled so that all the colours together make exactly white */
const colour = nm => seen(nm).map((v, k) => v / WHITE[k]);

/* ---------- plants: which light each one wants ---------- */
const PLANTS = {
  daisy: { name: 'Daisy', wants: 'white', lo: LO, hi: HI }, poppy: { name: 'Poppy', wants: 'red', lo: 618, hi: 700 }, marigold: { name: 'Marigold', wants: 'yellow', lo: 565, hi: 605 },
  clover: { name: 'Clover', wants: 'green', lo: 505, hi: 562 }, cornflower: { name: 'Cornflower', wants: 'blue', lo: 445, hi: 492 }, violet: { name: 'Violet', wants: 'violet', lo: 400, hi: 442 },
}, NEAR = 14, BINS = 30;

/* ---------- a scene, laid out for tracing ----------
   { lamps: [{ x, y, a, w, spread, lo, hi }], pieces: [{ kind, x, y, a }], walls: [[x1, y1, x2, y2]], panes: [{ x1, y1, x2, y2, lo, hi }], plants: [{ kind, x, y, r, need }] } */
const MIRROR = 1, HALF = 2, GLASS = 3, WALL = 4, PLANT = 5, PANE = 6;
function place(edges, x, y, a) { const c = Math.cos(a), s = Math.sin(a), p = (u, v) => [x + u * c - v * s, y + u * s + v * c]; return edges.map(e => { if (e[0] === 's') return ['s', ...p(e[1], e[2]), ...p(e[3], e[4])]; return ['a', ...p(e[1], e[2]), e[3], e[4] + a, e[5] + a, e[6]]; }); }
class Scene {
  constructor(o) {
    this.lamps = o.lamps; this.plants = o.plants || []; this.E = []; this.body = []; this.bit = 0;
    for (const w of o.walls || []) this.add(WALL, 0, [['s', ...w]]);
    for (const p of o.panes || []) this.add(PANE, 0, [['s', p.x1, p.y1, p.x2, p.y2]], { lo: p.lo, hi: p.hi });
    this.plants.forEach((p, i) => this.add(PLANT, i, [['a', p.x, p.y, p.r || 3, 0, 2 * PI, 1]]));
    for (const q of o.pieces || []) { const k = PIECES[q.kind]; this.add({ mirror: MIRROR, half: HALF, glass: GLASS }[k.does], NAMES.indexOf(k.of), place(k.edges, q.x, q.y, q.a || 0)); }
    /* the edge of the table swallows everything */ for (const w of [[-1, -1, 161, -1], [161, -1, 161, 101], [161, 101, -1, 101], [-1, 101, -1, -1]]) this.add(WALL, 0, [['s', ...w]]);
    /* flat numbers, quick to run through: type, body, then six numbers */ const n = this.E.length, T = (this.T = new Uint8Array(n)), B = (this.B = new Uint8Array(n)), D = (this.D = new Float64Array(n * 7)); this.n = n;
    this.E.forEach((e, i) => { B[i] = e.b; const d = i * 7; if (e.e[0] === 's') { const [, x1, y1, x2, y2] = e.e, l = Math.hypot(x2 - x1, y2 - y1); T[i] = 0; D.set([x1, y1, (x2 - x1) / l, (y2 - y1) / l, l, 0, 0], d); } else { const [, x, y, r, a0, a1, side] = e.e, half = (a1 - a0) / 2, m = (a0 + a1) / 2; T[i] = 1; D.set([x, y, r, Math.cos(m), Math.sin(m), half >= PI - 1e-9 ? -2 : Math.cos(half), side], d); } });
    const total = this.lamps.reduce((s, l) => s + (l.power || l.w), 0); let run = 0; this.part = this.lamps.map(l => (run += (l.power || l.w) / total)); this.count = 0; this.got = this.plants.map(() => new Float64Array(BINS)); this.seed = 12345; this.step = 0;
  }
  add(kind, of, edges, more) { const b = this.body.length, q = { kind, of, bit: 0, ...more }; if (kind === GLASS) { /* pieces of glass that overlap: the later one counts */ q.bit = 1 << this.bit++; } this.body.push(q); for (const e of edges) this.E.push({ b, e }); }
  rnd() { let s = this.seed; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.seed = s; return (s >>> 0) / 4294967296; }
  matter(mask, nm) { if (!mask) return 1; const top = 31 - Math.clz32(mask); for (const b of this.body) if (b.bit === 1 << top) return index(b.of, nm); return 1; }
  /* which glass a point lies in, by counting edges on the way out */
  within(x, y) { let mask = 0; for (let b = 0; b < this.body.length; b++) if (this.body[b].kind === GLASS) { let n = 0, px = x, py = y; const ux = .8192, uy = .5736; for (let g = 0; g < 9; g++) { const h = this.hit(px, py, ux, uy, b); if (h < 0) break; n++; px += ux * (this.t + 1e-6); py += uy * (this.t + 1e-6); } if (n & 1) mask |= this.body[b].bit; } return mask; }
  /* the nearest edge that way; leaves the distance in this.t */
  hit(x, y, ux, uy, only = -1) {
    const { T, B, D, n } = this; let best = 1e9, at = -1; for (let i = 0; i < n; i++) { if (only >= 0 && B[i] !== only) continue; const d = i * 7;
      if (T[i] === 0) { const ex = D[d + 2], ey = D[d + 3], det = ux * ey - uy * ex; if (det < 1e-9 && det > -1e-9) continue; const qx = D[d] - x, qy = D[d + 1] - y, t = (qx * ey - qy * ex) / det; if (t < 1e-6 || t >= best) continue; const s = (qx * uy - qy * ux) / det; if (s < 0 || s > D[d + 4]) continue; best = t; at = i; }
      else { const qx = x - D[d], qy = y - D[d + 1], b = qx * ux + qy * uy, r = D[d + 2], c = qx * qx + qy * qy - r * r, q = b * b - c; if (q < 0) continue; const w = Math.sqrt(q), lim = D[d + 5]; let t = -b - w; if (t > 1e-6 && t < best && ((qx + ux * t) * D[d + 3] + (qy + uy * t) * D[d + 4] >= lim * r)) { best = t; at = i; } t = -b + w; if (t > 1e-6 && t < best && ((qx + ux * t) * D[d + 3] + (qy + uy * t) * D[d + 4] >= lim * r)) { best = t; at = i; } } }
    this.t = best; return at;
  }
  /* one ray from start to end. put(x1, y1, x2, y2, nm) is told every straight stretch */
  ray(x, y, ux, uy, nm, put, max = 48) {
    let mask = this.mask0 === undefined ? this.within(x, y) : this.mask0, n1 = this.matter(mask, nm); const { T, B, D } = this;
    for (let k = 0; k < max; k++) {
      const i = this.hit(x, y, ux, uy); if (i < 0) return -1; const t = this.t, hx = x + ux * t, hy = y + uy * t; put && put(x, y, hx, hy, nm); x = hx; y = hy; const b = this.body[B[i]], d = i * 7;
      if (b.kind === WALL) return -1; if (b.kind === PLANT) { this.got[b.of][Math.min(BINS - 1, ((nm - LO) * BINS / (HI - LO)) | 0)]++; return b.of; } if (b.kind === PANE) { if (nm < b.lo || nm > b.hi) return -1; x += ux * 1e-5; y += uy * 1e-5; continue; }
      let nx, ny; if (T[i] === 0) { nx = D[d + 3]; ny = -D[d + 2]; } else { const s = D[d + 6] / D[d + 2]; nx = (x - D[d]) * s; ny = (y - D[d + 1]) * s; }
      let c = ux * nx + uy * ny; const out = c > 0; if (out) { nx = -nx; ny = -ny; } else c = -c; /* now the normal points back at the light */
      let back = b.kind === MIRROR ? true : b.kind === HALF ? this.rnd() < .5 : null, n2 = n1, m2 = mask;
      if (b.kind === GLASS) { m2 = out ? mask & ~b.bit : mask | b.bit; n2 = this.matter(m2, nm); const R = Math.abs(n1 - n2) < 1e-9 ? 0 : thrown(n1, n2, c); back = R >= 1 || (R > 0 && this.rnd() < R); }
      if (back) { ux += 2 * c * nx; uy += 2 * c * ny; } else if (b.kind === GLASS) { const e = n1 / n2, c2 = Math.sqrt(Math.max(0, 1 - e * e * (1 - c * c))), f = e * c - c2; ux = e * ux + f * nx; uy = e * uy + f * ny; mask = m2; n1 = n2; }
      const l = 1 / Math.hypot(ux, uy); ux *= l; uy *= l; x += ux * 1e-6; y += uy * 1e-6;
    } return -1;
  }
  /* many rays, spread evenly over the crack, the angles and the colours */
  shine(rays, put) {
    this.starts = this.lamps.map(l => { const probe = [-1, 0, 1].map(k => this.within(l.x + .01 - Math.sin(l.a || 0) * l.w * .49 * k, l.y + Math.cos(l.a || 0) * l.w * .49 * k)); return probe.every(m => m === probe[0]) ? probe[0] : undefined; });
    for (let q = 0; q < rays; q++) { const i = ++this.step, f = k => { const v = .5 + i * k; return v - Math.floor(v); }, which = f(.38196601125), u = f(.7548776662466927), s = f(.5698402909980532), v = f(.8191725133961645); let k = 0; while (which > this.part[k] && k < this.lamps.length - 1) k++; const l = this.lamps[k], a = l.a || 0, w = (u - .5) * l.w, g = a + (s - .5) * (l.spread === undefined ? .0093 : l.spread), lo = l.lo || LO, hi = l.hi || HI; this.mask0 = this.starts[k]; this.ray(l.x + .01 - Math.sin(a) * w, l.y + Math.cos(a) * w, Math.cos(g), Math.sin(g), lo + v * (hi - lo), put); this.count++; } this.mask0 = undefined;
  }
  /* how far a plant has opened, from 0 to 1, and how clean its light is */
  plant(i) {
    const p = this.plants[i], k = PLANTS[p.kind], g = this.got[i], all = g.reduce((s, v) => s + v, 0), N = Math.max(1, this.count), nm = b => LO + (b + .5) * (HI - LO) / BINS; if (!all) return { open: 0, light: 0, clean: 1 };
    if (p.kind === 'daisy') { const part = [[400, 490], [490, 580], [580, 700]].map(([a, b]) => { let s = 0; for (let q = 0; q < BINS; q++) if (nm(q) >= a && nm(q) < b) s += g[q]; return s / all / ((b - a) / (HI - LO)); }), clean = Math.min(1, Math.min(...part) / .55), light = all / N; return { light, clean, open: Math.min(1, light / p.need) * (clean >= 1 ? 1 : clean * .7) }; }
    let good = 0, bad = 0; for (let q = 0; q < BINS; q++) { const w = nm(q); if (w >= k.lo && w <= k.hi) good += g[q]; else if (w < k.lo - NEAR || w > k.hi + NEAR) bad += g[q]; } const clean = Math.min(1, good / (good + bad || 1) / .62), light = good / N; return { light, clean, open: Math.min(1, light / p.need) * (clean >= 1 ? 1 : clean * .7) };
  }
  reset() { this.count = 0; for (const g of this.got) g.fill(0); }
}
const api = { MATTER, NAMES, index, thrown, PIECES, PLANTS, Scene, place, seen, colour, LO, HI, lens, rod };
root.Light = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
