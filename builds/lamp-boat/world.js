/* The islands, the lamps and the stream between them. Metres; x runs east, z runs south, so north is up on the chart. No drawing here. */
(function (root) {
'use strict';
const S = root.Sail || require('./sail.js'), { noise, smooth, clamp } = S;
const HALF = 640; /* the chart reaches this far from the middle, each way */

/* x, z, how far it reaches each way, turned by, how high, how broken its shore is, what grows on it */
const ISLES = [
  { id: 'home', x: 40, z: 446, rx: 190, rz: 84, turn: -.05, high: 30, rough: 15, grow: 'pine', trees: 60 },
  { id: 'near', x: 156, z: 226, rx: 15, rz: 10, turn: .4, high: 3.4, rough: 3, grow: '' },
  { id: 'sheep', x: -262, z: 158, rx: 128, rz: 74, turn: .12, high: 36, rough: 16, grow: 'grass', trees: 5 },
  { id: 'long', x: -250, z: -56, rx: 150, rz: 44, turn: -.06, high: 12, rough: 13, grow: 'pine', trees: 44 },
  { id: 'steeple', x: 262, z: -34, rx: 27, rz: 22, turn: .3, high: 46, rough: 4, steep: 1, grow: '' },
  { id: 'steeple2', x: 292, z: -70, rx: 13, rz: 10, turn: .8, high: 22, rough: 3, steep: 1, grow: '' },
  { id: 'bird', x: 36, z: -216, rx: 104, rz: 56, turn: .1, high: 52, rough: 13, steep: .6, grow: 'grass', trees: 0 },
  { id: 'farm', x: 462, z: 176, rx: 92, rz: 120, turn: .1, high: 17, rough: 14, grow: 'field', trees: 16 },
  { id: 'far', x: -36, z: -486, rx: 17, rz: 13, turn: 0, high: 5, rough: 4, grow: '' },
  { id: 'tooth1', x: 352, z: -262, rx: 13, rz: 7, turn: .5, high: 2.2, rough: 3, grow: '' },
  { id: 'tooth2', x: 392, z: -232, rx: 9, rz: 6, turn: -.4, high: 1.3, rough: 2, grow: '' },
  { id: 'tooth3', x: 318, z: -296, rx: 8, rz: 5, turn: .2, high: 1, rough: 2, grow: '' },
  { id: 'tooth4', x: 436, z: -262, rx: 11, rz: 7, turn: .9, high: 1.8, rough: 3, grow: '' },
  { id: 'tooth5', x: 372, z: -314, rx: 7, rz: 6, turn: 0, high: -.35, rough: 2, grow: '' }, /* just under the water */
  { id: 'teeth', x: 414, z: -356, rx: 26, rz: 17, turn: .2, high: 7, rough: 4, grow: '' },
  { id: 'west', x: -452, z: 66, rx: 22, rz: 16, turn: .3, high: 6, rough: 4, grow: '', trees: 1 },
];
ISLES.forEach((o, i) => { o.c = Math.cos(o.turn); o.s = Math.sin(o.turn); o.n = i; o.reach = Math.max(o.rx, o.rz) + o.rough + 46; o.small = Math.min(o.rx, o.rz); });

/* how high the ground stands above the water here (below it: less than nothing, down to -12) */
function high(x, z) {
  let h = -12;
  for (const o of ISLES) {
    const dx = x - o.x, dz = z - o.z; if (dx > o.reach || dx < -o.reach || dz > o.reach || dz < -o.reach) continue;
    const a = dx * o.c + dz * o.s, b = -dx * o.s + dz * o.c, d = Math.hypot(a / o.rx, b / o.rz), k = Math.hypot(a, b) || 1e-6, edge = d > 1e-6 ? k / d : o.small; /* how far the shore lies in this direction */
    const w = 1 / Math.max(7, o.small * .42), n = (noise(x * w + o.n * 17, z * w + 5) - .5) * 1.5 + (noise(x * w * 2.7 + 3, z * w * 2.7 + o.n * 9) - .5) * .7; const big = o.small > 30 ? (noise(x / 74 + o.n * 3.7, z / 74 + 11) - .5) * o.small * .95 : 0, off = k - edge + n * o.rough + big; let v;
    if (off > 0) v = -off * (o.steep ? .5 : .27); else { const q = -off / o.small, st = o.steep || 0, r = smooth(0, 1, q * (1.15 + st * 1.6)) * (1 - st * .25) + Math.min(1, q) * (.0 + st * .25); v = Math.max(0, o.high) * (r * .86 + .14 * r * noise(x * .05 + 80, z * .05 + o.n)) + Math.min(1.1, -off * .5) + (o.high < 0 ? 0 : (noise(x * .16, z * .16 + 40) - .5) * Math.min(2.2, o.high * .16) * Math.min(1, -off * .2)); if (o.high < 0) v = Math.min(v, o.high); }
    if (o.high < 0) v = Math.min(v, o.high); if (v > h) h = v;
  }
  /* the harbour at home is dug out in front of the quay */ const q = Math.hypot((x - 2) / 46, (z - 352) / 26); if (q < 1.4) h = Math.min(h, -3.2 * (1 - smooth(.8, 1.4, q)) + h * smooth(.8, 1.4, q));
  return h;
}
/* for the boat: how deep it is, and which way it gets deeper */
function ground(x, z) { const h = high(x, z); if (h < -2.5) return [-h, 0, 0]; const e = 1.6, gx = high(x - e, z) - high(x + e, z), gz = high(x, z - e) - high(x, z + e), k = Math.hypot(gx, gz) || 1; return [-h, gx / k, gz / k]; }

/* ---------- a picture of the whole sea in numbers, so that looking things up is quick ---------- */
const N = 512, CELL = HALF * 2 / N; let heights = null;
function bake() { if (heights) return heights; heights = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) heights[j * N + i] = high((i + .5) * CELL - HALF, (j + .5) * CELL - HALF); return heights; }
function look(grid, n, x, z) { const u = clamp((x + HALF) / (HALF * 2) * n - .5, 0, n - 1.001), v = clamp((z + HALF) / (HALF * 2) * n - .5, 0, n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i; return (grid[k] * (1 - a) + grid[k + 1] * a) * (1 - b) + (grid[k + n] * (1 - a) + grid[k + n + 1] * a) * b; }
/* the wind shadow: behind a hill the wind is weak for about six times its height */
const M = 160;
function shelter(from) {
  const H = bake(), g = new Float32Array(M * M), sx = Math.sin(from), sz = -Math.cos(from), far = [7, 14, 24, 38, 56, 78, 104, 136, 172, 214, 262, 320];
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const x = (i + .5) * HALF * 2 / M - HALF, z = (j + .5) * HALF * 2 / M - HALF; let most = 0; for (const d of far) { const X = x + sx * d, Z = z + sz * d; if (Math.abs(X) > HALF || Math.abs(Z) > HALF) break; let h = look(H, N, X, Z); if (h > .5) most = Math.max(most, (h - 1) / (d * .15 + 2.5)); } g[j * M + i] = 1 - .78 * smooth(.35, 1.25, most); }
  return { grid: g, n: M, at: (x, z) => look(g, M, x, z) };
}

/* ---------- the stream: it runs through the Narrows between Sheep Island and Long Island ---------- */
const NARROWS = { x: -256, z: 42 };
/* speed: metres a second in the middle; above 0 it runs east */
const stream = speed => (x, z) => { const a = Math.exp(-(((z - NARROWS.z) / 44) ** 2)), b = smooth(330, 150, Math.abs(x - NARROWS.x)), out = Math.exp(-(((z - NARROWS.z) / 120) ** 2)) * .28; return [speed * b * Math.max(a, out), 0]; };

/* ---------- the lamps ----------
   x, z: where you have to come. post: where the lamp itself stands. flash: seconds of light and dark in turn; every lamp has its own. note: what it sounds like when it catches. */
const LAMPS = [
  { id: 'home', name: 'Home', x: 0, z: 348, flash: [1], note: 0 },
  { id: 'near', name: 'Near Rock', flash: [2, 2], note: 1 },
  { id: 'farm', name: 'Farm Island', flash: [1, 1, 1, 3], note: 2 },
  { id: 'steeple', name: 'The Steeple', flash: [.8, 4.2], note: 3 },
  { id: 'sheep', name: 'Sheep Island', flash: [4, 1], note: 4 },
  { id: 'bird', name: 'Bird Island', flash: [.6, .9, .6, .9, .6, 3.4], note: 5 },
  { id: 'west', name: 'The Narrows', flash: [2, 4], note: 6 },
  { id: 'teeth', name: 'The Teeth', flash: [3, 1.5], note: 7, sectors: true },
  { id: 'far', name: 'Far Rock', flash: [.7, .7, .7, 6], note: 8 },
];
/* walk out from the island towards a point until the water is deep enough, and put the lamp on the last dry rock */
const ASHORE = { near: [156, 226, 130, 262], farm: [440, 170, 300, 176], steeple: [262, -34, 236, 40], sheep: [-230, 170, -90, 206], bird: [36, -216, 60, -100], west: [-452, 66, -400, 40], teeth: [414, -356, 400, -300], far: [-36, -486, -30, -440] };
for (const l of LAMPS) { const w = ASHORE[l.id]; if (!w) { l.post = [7, 356.5]; l.y = 4.6; continue; } const [ax, az, bx, bz] = w, L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L; let d = 0; while (d < L + 200 && high(ax + ux * d, az + uz * d) > .7) d += .5; l.post = [ax + ux * (d - 1.5), az + uz * (d - 1.5)]; l.ground = high(l.post[0], l.post[1]); l.y = Math.max(1, l.ground) + 4.4; while (high(ax + ux * d, az + uz * d) > -1.5) d += .5; l.x = ax + ux * (d + 5); l.z = az + uz * (d + 5); l.dir = [ux, uz]; }
/* the lamp on the Teeth shows white only along the safe way in, red over the rocks on one side and green over those on the other */
const TEETH = { white: [2.98, 3.2] };
/* what colour a lamp shows from here: 0 white, 1 red, 2 green */
function colourFrom(l, x, z) { if (!l.sectors) return 0; const a = Math.atan2(x - l.post[0], -(z - l.post[1])), [p, q] = TEETH.white, m = (p + q) / 2, d = S.wrap(a - m); return Math.abs(d) <= (q - p) / 2 ? 0 : d > 0 ? 1 : 2; }
const lit = (l, t) => { let sum = 0; for (const f of l.flash) sum += f; if (l.flash.length < 2) return true; t %= sum; for (let i = 0; i < l.flash.length; i++) { if (t < l.flash[i]) return i % 2 === 0; t -= l.flash[i]; } return true; };
/* ---------- a way by water from one place to another ---------- */
const RN = 160, RC = HALF * 2 / RN; let cost = null;
function deepMap() { if (cost) return cost; const H = bake(), c = new Float32Array(RN * RN), at = (x, z) => look(H, N, x, z); for (let j = 0; j < RN; j++) for (let i = 0; i < RN; i++) { const x = (i + .5) * RC - HALF, z = (j + .5) * RC - HALF; let k = 1; if (at(x, z) > -1.4) k = 0; else for (const [d, w] of [[9, 7], [17, 2.2], [28, .5]]) for (let a = 0; a < 8; a++) if (at(x + Math.sin(a * .785) * d, z + Math.cos(a * .785) * d) > -1.4) { k += w; break; } if (i < 2 || j < 2 || i > RN - 3 || j > RN - 3) k = 0; c[j * RN + i] = k; } return cost = c; }
/* is the straight line free, with a little room on both sides? */
function clear(a, b, room = 9) { const H = bake(), L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 4), ux = (b[0] - a[0]) / (L || 1), uz = (b[1] - a[1]) / (L || 1); for (let i = 0; i <= n; i++) { const f = i / (n || 1) * L, e = Math.min(room, Math.min(f, L - f) * .6 + 1.5); for (const o of [-e, 0, e]) if (look(H, N, a[0] + ux * f - uz * o, a[1] + uz * f + ux * o) > -1.3) return false; } return true; }
function route(a, b) {
  if (clear(a, b)) return [b]; const C = deepMap(), cell = v => clamp(Math.floor((v + HALF) / RC), 0, RN - 1), near = (x, z) => { let best = 0, bd = 1e9; const ci = cell(x), cj = cell(z); for (let j = -4; j < 5; j++) for (let i = -4; i < 5; i++) { const I = ci + i, J = cj + j; if (I < 0 || J < 0 || I >= RN || J >= RN) continue; const k = J * RN + I; if (C[k] && i * i + j * j < bd) { bd = i * i + j * j; best = k; } } return best; };
  const s = near(a[0], a[1]), e = near(b[0], b[1]), G = new Float32Array(RN * RN).fill(1e9), from = new Int32Array(RN * RN).fill(-1), heap = [[0, s]], done = new Uint8Array(RN * RN); G[s] = 0; const ei = e % RN, ej = (e / RN) | 0, push = q => { heap.push(q); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
  while (heap.length) { const [, k] = pop(); if (k === e) break; if (done[k]) continue; done[k] = 1; const i = k % RN, j = (k / RN) | 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { if (!x && !y) continue; const q = (j + y) * RN + i + x; if (j + y < 0 || j + y >= RN || i + x < 0 || i + x >= RN || !C[q]) continue; const g = G[k] + (x && y ? 1.4142 : 1) * C[q]; if (g < G[q]) { G[q] = g; from[q] = k; push([g + Math.hypot(i + x - ei, j + y - ej), q]); } } }
  if (from[e] < 0) return [b]; let path = []; for (let k = e; k >= 0; k = from[k]) path.push([(k % RN + .5) * RC - HALF, (((k / RN) | 0) + .5) * RC - HALF]); path.reverse(); path[0] = a; path.push(b);
  /* pull the string tight */ const out = []; let i = 0; while (i < path.length - 1) { let j = path.length - 1; while (j > i + 1 && !clear(path[i], path[j], 11)) j--; out.push(path[j]); i = j; } return out;
}
const lamp = id => LAMPS.find(l => l.id === id);

const api = { HALF, ISLES, LAMPS, TEETH, NARROWS, N, M, high, ground, bake, look, shelter, stream, colourFrom, lit, lamp, route, clear };
root.World = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
