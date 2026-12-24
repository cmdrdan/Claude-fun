// Shapes: what the visitor draws, rubs out, moves, turns and resizes.
//
// Lengths are in tunnel widths. x runs along the wind, y across it.
// A shape is a list of strokes ("ops") plus a place, a turn and a size. From the strokes we keep a
// small map of distances to the shape's edge (negative inside). The same map gives the outline that
// is painted, the area, and the exact place where each line of air meets the edge.
(function () {
'use strict';
const G = 1 / 240;        // spacing of the distance map
const FAR = 0.045;        // distances are only kept this far from an edge
const PEN = 0.0135;       // half the width of a drawn line
const RUB = 0.026;        // half the width of the rubber
const LEAST = 0.00035;    // crumbs smaller than this area are swept away

function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  let t = l > 0 ? ((px - ax) * dx + (py - ay) * dy) / l : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

class Shape {
  constructor(ops = [], at = {}) {
    this.ops = []; this.x = at.x || 0; this.y = at.y || 0; this.turn = at.turn || 0; this.size = at.size || 1;
    this.cx = 0; this.cy = 0; this.name = at.name || ''; this.fixed = !!at.fixed;
    this.ox = 0; this.oy = 0; this.w = 0; this.h = 0; this.d = new Float32Array(0);
    for (const op of ops) this.apply(op);
    this.settle(true);
  }
  // make room in the distance map
  room(x0, y0, x1, y1) {
    const m = FAR + 2 * G;
    let a = Math.floor((x0 - m) / G), b = Math.floor((y0 - m) / G), c = Math.ceil((x1 + m) / G), d = Math.ceil((y1 + m) / G);
    if (this.w) {
      const A = Math.round(this.ox / G), B = Math.round(this.oy / G);
      if (a >= A && b >= B && c < A + this.w && d < B + this.h) return;
      const slack = 12;   // grow a little further than asked, so a moving pen does not copy the map every time
      a = a < A ? a - slack : A; b = b < B ? b - slack : B;
      c = c >= A + this.w ? c + slack : A + this.w - 1; d = d >= B + this.h ? d + slack : B + this.h - 1;
    }
    const w = c - a + 1, h = d - b + 1, n = new Float32Array(w * h).fill(FAR);
    if (this.w) {
      const sx = Math.round(this.ox / G) - a, sy = Math.round(this.oy / G) - b;
      for (let y = 0; y < this.h; y++) n.set(this.d.subarray(y * this.w, (y + 1) * this.w), (y + sy) * w + sx);
    }
    this.ox = a * G; this.oy = b * G; this.w = w; this.h = h; this.d = n;
  }
  box(x0, y0, x1, y1, m, fn) {
    const a = Math.max(0, Math.floor((x0 - m - this.ox) / G)), b = Math.max(0, Math.floor((y0 - m - this.oy) / G));
    const c = Math.min(this.w - 1, Math.ceil((x1 + m - this.ox) / G)), d = Math.min(this.h - 1, Math.ceil((y1 + m - this.oy) / G));
    for (let y = b; y <= d; y++) for (let x = a; x <= c; x++) fn(y * this.w + x, this.ox + x * G, this.oy + y * G);
  }
  // one short piece of a stroke, in the shape's own coordinates
  dab(rub, r, ax, ay, bx, by) {
    const x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), y0 = Math.min(ay, by), y1 = Math.max(ay, by);
    if (!rub) this.room(x0 - r, y0 - r, x1 + r, y1 + r);
    const D = this.d;
    if (rub) this.box(x0, y0, x1, y1, r + FAR, (k, x, y) => { const s = r - segDist(x, y, ax, ay, bx, by); if (s > D[k]) D[k] = Math.min(FAR, s); });
    else this.box(x0, y0, x1, y1, r + FAR, (k, x, y) => { const s = segDist(x, y, ax, ay, bx, by) - r; if (s < D[k]) D[k] = s; });
  }
  apply(op) {
    const [kind, r, ...p] = op;
    this.ops.push(op);
    if (kind === 'line' || kind === 'rub') {
      if (p.length === 2) this.dab(kind === 'rub', r, p[0], p[1], p[0], p[1]);
      for (let i = 0; i + 3 < p.length; i += 2) this.dab(kind === 'rub', r, p[i], p[i + 1], p[i + 2], p[i + 3]);
      this.fill();
    } else if (kind === 'poly') {   // r rounds the corners outwards; 0 keeps them sharp
      let x0 = 9, y0 = 9, x1 = -9, y1 = -9;
      const n = p.length / 2;
      for (let i = 0; i < n; i++) { x0 = Math.min(x0, p[2 * i]); x1 = Math.max(x1, p[2 * i]); y0 = Math.min(y0, p[2 * i + 1]); y1 = Math.max(y1, p[2 * i + 1]); }
      this.room(x0 - r, y0 - r, x1 + r, y1 + r);
      this.box(x0, y0, x1, y1, r + FAR, (k, x, y) => {
        let d = 9, inside = false;
        for (let i = 0, j = n - 1; i < n; j = i++) {
          const ax = p[2 * i], ay = p[2 * i + 1], bx = p[2 * j], by = p[2 * j + 1];
          d = Math.min(d, segDist(x, y, ax, ay, bx, by));
          if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
        }
        const s = (inside ? -d : d) - r;
        if (s < this.d[k]) this.d[k] = s;
      });
    } else if (kind === 'keep') {   // after rubbing right through: keep only the piece at this point
      const { w, h, d } = this, seen = new Uint8Array(w * h);
      const at = Math.round((p[0] - this.oy) / G) * w + Math.round((r - this.ox) / G);
      this.flood([at], (k) => d[k] <= 0, seen, true);
      const grown = seen.slice();
      for (let n = 0; n < 2; n++) { const g = grown.slice(); for (let k = w + 1; k < w * h - w - 1; k++) if (g[k - 1] | g[k + 1] | g[k - w] | g[k + w]) grown[k] = 1; }
      for (let k = 0; k < w * h; k++) if (!seen[k]) { if (d[k] <= 0) d[k] = G; else if (!grown[k]) d[k] = Math.max(d[k], G); }
    }
  }
  flood(stack, ok, seen, corners) {
    const { w, h } = this;
    for (const k of stack) seen[k] = 1;
    const go = (k) => { if (!seen[k] && ok(k)) { seen[k] = 1; stack.push(k); } };
    while (stack.length) {
      const k = stack.pop(), x = k % w, y = (k - x) / w, l = x > 0, r = x < w - 1, u = y > 0, b = y < h - 1;
      if (l) go(k - 1); if (r) go(k + 1); if (u) go(k - w); if (b) go(k + w);
      if (corners) { if (l && u) go(k - w - 1); if (r && u) go(k - w + 1); if (l && b) go(k + w - 1); if (r && b) go(k + w + 1); }
    }
  }
  // A loop is a solid shape: any part of the map the outside air cannot reach is filled in.
  fill() {
    const { w, h, d } = this;
    if (!w) return false;
    const out = new Uint8Array(w * h), rim = [];
    for (let x = 0; x < w; x++) for (const k of [x, (h - 1) * w + x]) if (d[k] > 0) rim.push(k);
    for (let y = 0; y < h; y++) for (const k of [y * w, y * w + w - 1]) if (d[k] > 0) rim.push(k);
    this.flood(rim, (k) => d[k] > 0, out, false);
    let holes = 0;
    for (let k = 0; k < w * h; k++) if (d[k] > 0 && !out[k]) holes++;
    if (!holes) return false;
    // measure the inside again from the outer edge only
    const n = new Float32Array(w * h);
    for (let k = 0; k < w * h; k++) {
      if (out[k]) { n[k] = d[k]; continue; }
      const x = k % w, edge = x > 0 && x < w - 1 && k >= w && k < w * h - w &&
        (out[k - 1] | out[k + 1] | out[k - w] | out[k + w] | out[k - w - 1] | out[k - w + 1] | out[k + w - 1] | out[k + w + 1]);
      n[k] = edge ? Math.min(d[k], -1e-5) : -1;
    }
    const pass = (from, to, by, s) => {
      for (let k = from; k !== to; k += by) {
        if (out[k]) continue;
        for (const [o, l] of [[-by, G], [-by * w, G], [-by * (w + 1), G * Math.SQRT2], [-by * (w - 1), G * Math.SQRT2]]) {
          const j = k + o; if (j >= 0 && j < w * h && !out[j] && n[j] > -1) n[k] = Math.max(n[k], n[j] - l);
        }
      }
    };
    pass(0, w * h, 1); pass(w * h - 1, -1, -1); pass(0, w * h, 1); pass(w * h - 1, -1, -1);
    for (let k = 0; k < w * h; k++) if (!out[k]) d[k] = d[k] > 0 || n[k] < 1.2 * d[k] - G ? Math.max(n[k], -0.5) : d[k];
    return true;
  }
  // new middle and outline after a change; the shape stays where it is on the screen
  settle(fresh) {
    const { w, h, d } = this;
    let a = 0, sx = 0, sy = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = Math.max(0, Math.min(1, 0.5 - d[y * w + x] / G));
      a += c; sx += c * x; sy += c * y;
    }
    this.raw = a * G * G;
    if (a > 0) {
      const cx = this.ox + sx / a * G, cy = this.oy + sy / a * G;
      if (!fresh) { const [X, Y] = this.toTunnel(cx, cy); this.x = X; this.y = Y; }
      this.cx = cx; this.cy = cy;
    }
    this.path = null; this.rings = null; this.version = (this.version || 0) + 1;
  }
  get area() { return this.raw * this.size * this.size; }
  toTunnel(lx, ly) {
    const c = Math.cos(this.turn) * this.size, s = Math.sin(this.turn) * this.size, x = lx - this.cx, y = ly - this.cy;
    return [this.x + c * x - s * y, this.y + s * x + c * y];
  }
  toLocal(X, Y) {
    const c = Math.cos(this.turn) / this.size, s = Math.sin(this.turn) / this.size, x = X - this.x, y = Y - this.y;
    return [this.cx + c * x + s * y, this.cy - s * x + c * y];
  }
  // distance from a point in the tunnel to this shape's edge, negative inside
  distance(X, Y) {
    const [lx, ly] = this.toLocal(X, Y);
    return this.sample((lx - this.ox) / G, (ly - this.oy) / G) * this.size;
  }
  // the same, but true at any range: distance() stops counting at FAR
  away(X, Y) {
    const near = this.distance(X, Y);
    if (near < (FAR - G) * this.size) return near;
    const [x, y] = this.toLocal(X, Y);
    let b = Infinity;
    for (const r of this.outline()) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) b = Math.min(b, segDist(x, y, r[j], r[j + 1], r[i], r[i + 1]));
    return b * this.size;
  }
  sample(fx, fy) {
    const { w, h, d } = this;
    let over = 0;
    const mx = w - 1.001, my = h - 1.001, qx = fx < 0 ? 0 : fx > mx ? mx : fx, qy = fy < 0 ? 0 : fy > my ? my : fy;
    if (qx !== fx || qy !== fy) over = Math.hypot(fx - qx, fy - qy) * G;
    const x = qx | 0, y = qy | 0, u = qx - x, v = qy - y, k = y * w + x;
    return over + (1 - v) * ((1 - u) * d[k] + u * d[k + 1]) + v * ((1 - u) * d[k + w] + u * d[k + w + 1]);
  }
  bounds() {
    let x0 = 9, y0 = 9, x1 = -9, y1 = -9;
    for (const ring of this.outline()) for (let i = 0; i < ring.length; i += 2) {
      const [X, Y] = this.toTunnel(ring[i], ring[i + 1]);
      if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y;
    }
    return { x0, y0, x1, y1 };
  }
  // The outline, as closed rings of points in the shape's own coordinates (marching squares).
  outline() {
    if (this.rings) return this.rings;
    const { w, h, d } = this, next = new Map();
    const lerp = (a, b) => a / (a - b);
    const hx = (k) => [this.ox + ((k % w) + lerp(d[k], d[k + 1])) * G, this.oy + ((k / w) | 0) * G];
    const vy = (k) => [this.ox + (k % w) * G, this.oy + (((k / w) | 0) + lerp(d[k], d[k + w])) * G];
    const pt = (e) => (e % 2 ? vy((e - 1) / 2) : hx(e / 2));
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
      const k = y * w + x, a = d[k] <= 0, b = d[k + 1] <= 0, c = d[k + w + 1] <= 0, e = d[k + w] <= 0;
      const code = a | b << 1 | c << 2 | e << 3;
      if (code === 0 || code === 15) continue;
      const T = 2 * k, B = 2 * (k + w), L = 2 * k + 1, R = 2 * (k + 1) + 1;
      const add = (p, q) => next.set(p, q);
      switch (code) {   // solid kept on the left
        case 1: add(T, L); break; case 2: add(R, T); break; case 3: add(R, L); break;
        case 4: add(B, R); break; case 6: add(B, T); break; case 7: add(B, L); break;
        case 8: add(L, B); break; case 9: add(T, B); break; case 11: add(R, B); break;
        case 12: add(L, R); break; case 13: add(T, R); break; case 14: add(L, T); break;
        case 5: add(T, R); add(B, L); break; case 10: add(R, B); add(L, T); break;
      }
    }
    const rings = [];
    while (next.size) {
      const start = next.keys().next().value, ring = [];
      let e = start;
      while (next.has(e)) { const p = pt(e); ring.push(p[0], p[1]); const n = next.get(e); next.delete(e); e = n; }
      if (ring.length > 6) rings.push(ring);
    }
    return (this.rings = rings);
  }
  // separate pieces left after rubbing out: returns one point inside each
  pieces() {
    const { w, h, d } = this, seen = new Uint8Array(w * h), out = [];
    for (let k = 0; k < w * h; k++) if (d[k] <= 0 && !seen[k]) {
      const before = seen.slice(); this.flood([k], (j) => d[j] <= 0, seen, true);
      let n = 0, deep = k;
      for (let j = 0; j < w * h; j++) if (seen[j] && !before[j]) { n++; if (d[j] < d[deep]) deep = j; }
      out.push({ area: n * G * G * this.size * this.size, x: this.ox + (deep % w) * G, y: this.oy + ((deep / w) | 0) * G });
    }
    return out;
  }
  save() {
    const r = (v) => Math.round(v * 1e4) / 1e4;
    return { ops: this.ops.map((o) => o.map((v) => (typeof v === 'number' ? r(v) : v))), x: r(this.x), y: r(this.y), turn: r(this.turn), size: r(this.size), name: this.name, fixed: this.fixed || undefined };
  }
  static load(s) { return new Shape(s.ops, s); }
}

// Mark shapes on the air's grid. Returns arrays for Air.shape(): distance in cells, and whose it is.
function raster(shapes, N, nx) {
  const w = nx + 2, h = N + 2, dist = new Float32Array(w * h).fill(99), id = new Int16Array(w * h);
  shapes.forEach((s, n) => mark(s, n, N, w, h, dist, id));
  return { w, h, dist, id };
}
function mark(s, n, N, w, h, dist, id) {
  if (!s.w || !(s.raw > 0)) return;
  // corners of the map, in the tunnel, give the patch of grid to visit
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const [X, Y] = s.toTunnel(s.ox + a * (s.w - 1) * G, s.oy + b * (s.h - 1) * G);
    x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y);
  }
  const a = Math.max(0, Math.floor(x0 * N)), b = Math.max(0, Math.floor(y0 * N)), c = Math.min(w - 1, Math.ceil(x1 * N) + 1), d = Math.min(h - 1, Math.ceil(y1 * N) + 1);
  // step through the map in straight lines instead of turning every point
  const co = Math.cos(s.turn) / s.size / N / G, si = Math.sin(s.turn) / s.size / N / G, k = s.size * N;
  for (let y = b; y <= d; y++) {
    const [lx, ly] = s.toLocal((a - 0.5) / N, (y - 0.5) / N);
    let fx = (lx - s.ox) / G, fy = (ly - s.oy) / G;
    for (let x = a, j = y * w + a; x <= c; x++, j++, fx += co, fy -= si) {
      if (fx < -1 || fy < -1 || fx > s.w || fy > s.h) continue;
      const v = s.sample(fx, fy) * k;
      if (v < dist[j]) { dist[j] = v; id[j] = n; }
    }
  }
}

// ---- ready shapes, drawn nose to the wind (the wind comes from the left) ----
// A wing section (the standard NACA four-digit formula): how thick, how bent, how long.
function aerofoil(thick, bend, chord, n = 40, where = 0.4) {
  const top = [], under = [];
  for (let i = 0; i <= n; i++) {
    const x = 0.5 * (1 - Math.cos(Math.PI * i / n));
    const t = 5 * thick * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
    const c = x < where ? bend / where ** 2 * (2 * where * x - x * x) : bend / (1 - where) ** 2 * (1 - 2 * where + 2 * where * x - x * x);
    top.push([x * chord, -(c + t) * chord]);
    if (i > 0 && i < n) under.unshift([x * chord, -(c - t) * chord]);
  }
  return top.concat(under).flat();
}
const COIN = 0.14;                                    // the coin's width, our yardstick
const disc = (r, x = 0, y = 0) => ['line', r, x, y];
const plate = (l, t = 0.022) => ['line', t / 2, 0, -(l - t) / 2, 0, (l - t) / 2];
const FISH = (() => {
  const body = [], back = [];
  // half-width of the body from nose to tail root, then a forked tail
  const half = [[0, 0], [0.012, 0.018], [0.035, 0.034], [0.07, 0.049], [0.11, 0.056], [0.15, 0.053], [0.19, 0.043], [0.23, 0.029], [0.262, 0.018], [0.285, 0.0135], [0.315, 0.026], [0.345, 0.047], [0.352, 0.044], [0.338, 0.016]];
  for (const [x, y] of half) { body.push(x, -y); back.unshift([x, y]); }
  const out = body.slice(); out.push(0.334, 0);
  for (const [x, y] of back) if (y > 0) out.push(x, y);
  return out;
})();
const READY = {
  coin: () => [new Shape([disc(COIN / 2)], { x: 0.42, y: 0.5, name: 'coin' })],
  teardrop: () => [new Shape([['poly', 0.002, ...aerofoil(0.36, 0, 0.36)]], { x: 0.45, y: 0.5, name: 'teardrop' })],
  plate: () => [new Shape([plate(0.24)], { x: 0.42, y: 0.5, name: 'plate' })],
  wing: () => [new Shape([['poly', 0.003, ...aerofoil(0.12, 0.07, 0.34)]], { x: 0.45, y: 0.5, turn: 0.17, name: 'wing' })],
  pair: () => [new Shape([disc(COIN / 2)], { x: 0.34, y: 0.5, name: 'front coin' }), new Shape([disc(COIN / 2)], { x: 0.34 + 1.75 * COIN, y: 0.5, name: 'back coin' })],
  fish: () => [new Shape([['poly', 0.002, ...FISH]], { x: 0.45, y: 0.5, name: 'fish' })],
  bead: () => [new Shape([disc(0.02)], { x: 0.31, y: 0.5, name: 'bead' }), new Shape([['poly', 0.004, -0.066, -0.066, 0.066, -0.066, 0.066, 0.066, -0.066, 0.066]], { x: 0.46, y: 0.5, name: 'block' })],
};

const api = { Shape, raster, mark, aerofoil, disc, plate, READY, COIN, G, FAR, PEN, RUB, LEAST };
if (typeof module !== 'undefined') module.exports = api;
if (typeof window !== 'undefined') window.SHAPES = api;
})();
