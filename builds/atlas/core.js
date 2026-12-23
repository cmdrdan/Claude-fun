/* Atlas of nowhere: shared tools.
   Every logic file is one factory function. The page runs it directly, and also
   turns it back into text to start a Web Worker, which works from file:// too.

   Same word, same world, on every machine: Math.sin, Math.exp and friends may
   differ in the last digit between browsers, and a last digit can move a river.
   So the logic uses only + - * / and Math.sqrt, which are exact by standard,
   and the small functions below. */
(function (root) {
  const factory = function core(A) {
    'use strict';
    const PI = 3.141592653589793, TAU = PI * 2, LN2 = 0.6931471805599453;

    function sin(x) {
      x -= Math.floor(x / TAU + 0.5) * TAU;
      if (x > PI / 2) x = PI - x; else if (x < -PI / 2) x = -PI - x;
      const q = x * x;
      return x * (1 - q / 6 * (1 - q / 20 * (1 - q / 42 * (1 - q / 72 * (1 - q / 110 * (1 - q / 156))))));
    }
    const cos = (x) => sin(x + PI / 2);
    function exp(x) {
      if (x < -60) return 0;
      if (x > 60) x = 60;
      let k = Math.floor(x / LN2 + 0.5);
      const r = x - k * LN2;
      let v = 1 + r * (1 + r / 2 * (1 + r / 3 * (1 + r / 4 * (1 + r / 5 * (1 + r / 6 * (1 + r / 7 * (1 + r / 8)))))));
      while (k > 0) { v *= 2; k--; }
      while (k < 0) { v *= 0.5; k++; }
      return v;
    }
    function log(x) {
      if (!(x > 0)) return -60;
      let k = 0;
      while (x > 1.5) { x *= 0.5; k++; }
      while (x < 0.75) { x *= 2; k--; }
      const t = (x - 1) / (x + 1), q = t * t;
      return k * LN2 + 2 * t * (1 + q * (1 / 3 + q * (1 / 5 + q * (1 / 7 + q * (1 / 9 + q * (1 / 11 + q / 13))))));
    }
    const pow = (a, b) => (a <= 0 ? 0 : exp(b * log(a)));
    function atan2(y, x) {
      if (x === 0 && y === 0) return 0;
      const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y;
      const swap = ay > ax, t = swap ? ax / ay : ay / ax;
      // one halving step keeps the series short
      const u = t / (1 + Math.sqrt(1 + t * t)), q = u * u;
      let a = 2 * u * (1 - q * (1 / 3 - q * (1 / 5 - q * (1 / 7 - q * (1 / 9 - q * (1 / 11 - q * (1 / 13 - q / 15)))))));
      if (swap) a = PI / 2 - a;
      if (x < 0) a = PI - a;
      return y < 0 ? -a : a;
    }
    const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
    const lerp = (a, b, t) => a + (b - a) * t;
    const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const dist = (ax, ay, bx, by) => { const x = ax - bx, y = ay - by; return Math.sqrt(x * x + y * y); };

    /* ---- seeded chance ---- */
    function hash4(str) {
      let a = 1779033703, b = 3144134277, c = 1013904242, d = 2773480762;
      for (let i = 0; i < str.length; i++) {
        const k = str.charCodeAt(i);
        a = b ^ Math.imul(a ^ k, 597399067);
        b = c ^ Math.imul(b ^ k, 2869860233);
        c = d ^ Math.imul(c ^ k, 951274213);
        d = a ^ Math.imul(d ^ k, 2716044179);
      }
      a = Math.imul(c ^ (a >>> 18), 597399067);
      b = Math.imul(d ^ (b >>> 22), 2869860233);
      c = Math.imul(a ^ (c >>> 17), 951274213);
      d = Math.imul(b ^ (d >>> 19), 2716044179);
      return [(a ^ b ^ c ^ d) >>> 0, (b ^ a) >>> 0, (c ^ a) >>> 0, (d ^ a) >>> 0];
    }
    function rng(str) {
      let [a, b, c, d] = hash4(String(str));
      const f = () => {
        const t = (((a + b) | 0) + d) | 0;
        d = (d + 1) | 0;
        a = b ^ (b >>> 9);
        b = (c + (c << 3)) | 0;
        c = (c << 21) | (c >>> 11);
        c = (c + t) | 0;
        return (t >>> 0) / 4294967296;
      };
      for (let i = 0; i < 12; i++) f();
      const r = {
        f,
        int: (n) => Math.floor(f() * n),
        range: (lo, hi) => lo + (hi - lo) * f(),
        irange: (lo, hi) => lo + Math.floor(f() * (hi - lo + 1)),
        chance: (p) => f() < p,
        pick: (arr) => arr[Math.floor(f() * arr.length)],
        gauss: () => (f() + f() + f() + f() + f() + f() - 3) * 1.4142,
        shuffle: (arr) => {
          for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
          return arr;
        },
        weighted: (arr, w) => {
          let s = 0; for (const it of arr) s += Math.max(0, w(it));
          if (s <= 0) return arr[0];
          let t = f() * s;
          for (const it of arr) { t -= Math.max(0, w(it)); if (t <= 0) return it; }
          return arr[arr.length - 1];
        }
      };
      return r;
    }
    // cheap repeatable hash of integers to 0..1, for drawing wobble
    function h2(a, b) {
      let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    }

    /* ---- gradient noise ---- */
    function noise2(seedStr) {
      const r = rng(seedStr), P = new Uint8Array(512), p = [];
      for (let i = 0; i < 256; i++) p.push(i);
      r.shuffle(p);
      for (let i = 0; i < 512; i++) P[i] = p[i & 255];
      const GX = [1, 0.9239, 0.7071, 0.3827, 0, -0.3827, -0.7071, -0.9239, -1, -0.9239, -0.7071, -0.3827, 0, 0.3827, 0.7071, 0.9239];
      const GY = [0, 0.3827, 0.7071, 0.9239, 1, 0.9239, 0.7071, 0.3827, 0, -0.3827, -0.7071, -0.9239, -1, -0.9239, -0.7071, -0.3827];
      const n = (x, y) => {
        const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, X = x0 & 255, Y = y0 & 255;
        const g = (h, dx, dy) => GX[h & 15] * dx + GY[h & 15] * dy;
        const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
        const a = g(P[P[X] + Y], fx, fy), b = g(P[P[X + 1] + Y], fx - 1, fy);
        const c = g(P[P[X] + Y + 1], fx, fy - 1), d = g(P[P[X + 1] + Y + 1], fx - 1, fy - 1);
        return 1.5 * (a + u * (b - a) + v * (c - a + u * (a - b - c + d)));
      };
      n.fbm = (x, y, oct, gain) => {
        let s = 0, a = 1, t = 0; gain = gain || 0.5;
        for (let i = 0; i < oct; i++) { s += a * n(x, y); t += a; a *= gain; x = x * 2.03 + 17.3; y = y * 2.03 - 9.1; }
        return s / t;
      };
      return n;
    }

    /* ---- binary heap of (key, id) ---- */
    function Heap(cap) {
      this.k = new Float64Array(cap + 1); this.v = new Int32Array(cap + 1); this.n = 0;
    }
    Heap.prototype.push = function (key, id) {
      let n = ++this.n;
      if (n >= this.k.length) { const k = new Float64Array(n * 2), v = new Int32Array(n * 2); k.set(this.k); v.set(this.v); this.k = k; this.v = v; }
      const k = this.k, v = this.v;
      while (n > 1) { const p = n >> 1; if (k[p] <= key) break; k[n] = k[p]; v[n] = v[p]; n = p; }
      k[n] = key; v[n] = id;
    };
    Heap.prototype.pop = function () { // returns id, key left in .key
      const k = this.k, v = this.v, top = v[1]; this.key = k[1];
      const key = k[this.n], id = v[this.n]; const n = --this.n;
      let i = 1;
      for (;;) {
        let c = i * 2; if (c > n) break;
        if (c < n && k[c + 1] < k[c]) c++;
        if (k[c] >= key) break;
        k[i] = k[c]; v[i] = v[c]; i = c;
      }
      k[i] = key; v[i] = id;
      return top;
    };

    /* ---- irregular mesh: jittered triangular lattice, then edge flips until
       every triangle is Delaunay ---- */
    function mesh(W, H, step, r) {
      const rowH = step * 0.8660254, cols = Math.ceil(W / step) + 2, rows = Math.ceil(H / rowH) + 2, n = cols * rows;
      const x = new Float32Array(n), y = new Float32Array(n);
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const k = j * cols + i, a = r.f() * TAU, d = step * 0.36 * Math.sqrt(r.f());
        x[k] = (i - 0.5 + (j & 1) * 0.5) * step + cos(a) * d; y[k] = (j - 0.5) * rowH + sin(a) * d;
      }
      const T = (cols - 1) * (rows - 1) * 2, tri = new Int32Array(T * 3), half = new Int32Array(T * 3).fill(-1);
      let t = 0;
      for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
        const a = j * cols + i, b = a + 1, c = a + cols, d = c + 1;
        if (j & 1) { tri.set([a, b, d, a, d, c], t); } else { tri.set([a, b, c, b, d, c], t); }
        t += 6;
      }
      const seen = new Map();
      for (let e = 0; e < T * 3; e++) {
        const a = tri[e], b = tri[e % 3 === 2 ? e - 2 : e + 1], key = a < b ? a * n + b : b * n + a, o = seen.get(key);
        if (o === undefined) seen.set(key, e); else { half[e] = o; half[o] = e; }
      }
      const nx = (e) => (e % 3 === 2 ? e - 2 : e + 1), pv = (e) => (e % 3 === 0 ? e + 2 : e - 1);
      const stack = []; for (let e = 0; e < T * 3; e++) if (half[e] > e) stack.push(e);
      let guard = T * 40;
      while (stack.length && guard-- > 0) {
        const e = stack.pop(), o = half[e]; if (o < 0) continue;
        const a = tri[e], b = tri[nx(e)], c = tri[pv(e)], d = tri[pv(o)];
        const ax = x[a] - x[d], ay = y[a] - y[d], bx = x[b] - x[d], by = y[b] - y[d], cx = x[c] - x[d], cy = y[c] - y[d];
        const det = (ax * ax + ay * ay) * (bx * cy - cx * by) - (bx * bx + by * by) * (ax * cy - cx * ay) + (cx * cx + cy * cy) * (ax * by - bx * ay);
        if (det <= 1e-3) continue;
        // flip edge ab to cd
        const en = nx(e), ep = pv(e), on = nx(o), op = pv(o), hen = half[en], hon = half[on];
        // triangle e: (a,b,c) -> (a,d,c); triangle o: (b,a,d) -> (b,c,d)
        tri[nx(e)] = d; tri[nx(o)] = c;
        // e slot a->d takes the partner of o's next (a->d); en slot d->c is the new inner edge
        half[e] = hon; if (hon >= 0) half[hon] = e;
        half[o] = hen; if (hen >= 0) half[hen] = o;
        half[en] = on; half[on] = en;
        stack.push(e, ep, o, op);
      }
      // neighbour lists
      const deg = new Int32Array(n + 1), put = (a, b) => { deg[a + 1]++; deg[b + 1]++; };
      for (let e = 0; e < T * 3; e++) if (half[e] < e) put(tri[e], tri[nx(e)]);
      for (let i = 0; i < n; i++) deg[i + 1] += deg[i];
      const nbr = new Int32Array(deg[n]), len = new Float32Array(deg[n]), at = deg.slice();
      for (let e = 0; e < T * 3; e++) if (half[e] < e) {
        const a = tri[e], b = tri[nx(e)], l = dist(x[a], y[a], x[b], y[b]);
        len[at[a]] = l; nbr[at[a]++] = b; len[at[b]] = l; nbr[at[b]++] = a;
      }
      const edge = new Uint8Array(n);
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (i < 1 || j < 1 || i >= cols - 1 || j >= rows - 1) edge[j * cols + i] = 1;
      return { W, H, step, cols, rows, rowH, n, x, y, tri, half, off: deg, nbr, len, edge };
    }
    // nearest mesh point to (px,py)
    function nearest(m, px, py) {
      const j = clamp(Math.round(py / m.rowH + 0.5), 0, m.rows - 1), i = clamp(Math.round(px / m.step + 0.5 - (j & 1) * 0.5), 0, m.cols - 1);
      let best = -1, bd = 1e18;
      for (let v = j - 2; v <= j + 2; v++) for (let u = i - 2; u <= i + 2; u++) {
        if (u < 0 || v < 0 || u >= m.cols || v >= m.rows) continue;
        const k = v * m.cols + u, dx = m.x[k] - px, dy = m.y[k] - py, d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = k; }
      }
      return best;
    }

    // connected groups of cells for which test(i) is true
    function groups(m, test) {
      const id = new Int32Array(m.n).fill(-1), out = [], st = [];
      for (let s = 0; s < m.n; s++) {
        if (id[s] >= 0 || !test(s)) continue;
        const g = [], k = out.length; id[s] = k; st.push(s);
        while (st.length) {
          const i = st.pop(); g.push(i);
          for (let e = m.off[i]; e < m.off[i + 1]; e++) { const j = m.nbr[e]; if (id[j] < 0 && test(j)) { id[j] = k; st.push(j); } }
        }
        out.push(g);
      }
      return { id, list: out };
    }

    A.core = { PI, TAU, sin, cos, exp, log, pow, atan2, clamp, lerp, smooth, dist, rng, h2, noise2, Heap, mesh, nearest, groups };
  };
  (root.ATLAS_PARTS = root.ATLAS_PARTS || []).push(factory);
  factory(root.ATLAS = root.ATLAS || {});
  if (typeof module !== 'undefined') module.exports = root.ATLAS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
