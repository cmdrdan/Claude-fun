/* Board: a compass and a ruler without numbers. Every new point is a place where two lines cross; nothing is measured. */
(() => {
  'use strict';
  const EPS = 1e-6, same = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-5;
  const sameLine = (l, m) => { const dx = l.b[0] - l.a[0], dy = l.b[1] - l.a[1], n = Math.hypot(dx, dy), off = p => Math.abs((p[0] - l.a[0]) * dy - (p[1] - l.a[1]) * dx) / n; return off(m.a) < 1e-5 && off(m.b) < 1e-5; };
  const alike = (s, t) => s.kind === t.kind && (s.kind === 'circle' ? same(s.c, t.c) && Math.abs(s.r - t.r) < 1e-5 : sameLine(s, t));
  /* where two drawn things cross: none, one or two points */
  const cross = (s, t) => { if (s.kind === 'line' && t.kind === 'line') { const ax = s.b[0] - s.a[0], ay = s.b[1] - s.a[1], bx = t.b[0] - t.a[0], by = t.b[1] - t.a[1], d = ax * by - ay * bx; if (Math.abs(d) < 1e-9) return []; const u = ((t.a[0] - s.a[0]) * by - (t.a[1] - s.a[1]) * bx) / d; return [[s.a[0] + ax * u, s.a[1] + ay * u]]; }
    if (s.kind === 'circle' && t.kind === 'circle') { const dx = t.c[0] - s.c[0], dy = t.c[1] - s.c[1], d = Math.hypot(dx, dy); if (d < EPS || d > s.r + t.r + EPS || d < Math.abs(s.r - t.r) - EPS) return []; const a = (d * d + s.r * s.r - t.r * t.r) / (2 * d), h = Math.sqrt(Math.max(0, s.r * s.r - a * a)), x = s.c[0] + dx * a / d, y = s.c[1] + dy * a / d; return h < 1e-5 ? [[x, y]] : [[x - dy * h / d, y + dx * h / d], [x + dy * h / d, y - dx * h / d]]; }
    if (s.kind === 'circle') return cross(t, s); const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], n = dx * dx + dy * dy, u = ((t.c[0] - s.a[0]) * dx + (t.c[1] - s.a[1]) * dy) / n, x = s.a[0] + dx * u, y = s.a[1] + dy * u, q = t.r * t.r - (x - t.c[0]) ** 2 - (y - t.c[1]) ** 2; if (q < -EPS) return []; const h = Math.sqrt(Math.max(0, q) / n); return h * Math.sqrt(n) < 1e-5 ? [[x, y]] : [[x + dx * h, y + dy * h], [x - dx * h, y - dy * h]]; };
  class Board {
    constructor(points = [], drawn = []) { this.first = points.map(p => p.slice()); this.points = []; this.drawn = []; this.opening = 0; for (const p of points) this.point(p); for (const d of drawn) this.add(d, true); }
    point(p) { const q = this.points.find(o => same(o, p)); if (q) return q; const n = [p[0], p[1]]; this.points.push(n); return n; }
    has(s) { return this.drawn.some(d => alike(d, s)); }
    add(s, given = false) { if (this.has(s)) return null; const d = { ...s, given }; for (const o of this.drawn) for (const p of cross(d, o)) if (Math.hypot(...p) < 6) this.point(p); this.drawn.push(d); if (d.kind === 'circle') { this.point(d.c); this.opening = d.r; } else { this.point(d.a); this.point(d.b); } return d; }
    circle(c, r) { return r > 1e-4 ? this.add({ kind: 'circle', c: c.slice(), r }) : null; }
    line(a, b) { return same(a, b) ? null : this.add({ kind: 'line', a: a.slice(), b: b.slice() }); }
    /* take the last thing away again; points that hang on it go too */
    back() { let i = this.drawn.length - 1; if (i < 0 || this.drawn[i].given) return false; const keep = this.drawn.slice(0, i); this.points = []; this.drawn = []; this.opening = 0; for (const p of this.first) this.point(p); for (const d of keep) this.add(d, d.given); return true; }
    near(x, y, reach) { let b = null, l = reach; for (const p of this.points) { const d = Math.hypot(p[0] - x, p[1] - y); if (d < l) { l = d; b = p; } } return b; }
    missing(goal) { return goal.filter(g => !this.has(g)); }
  }
  const circle = (c, r) => ({ kind: 'circle', c, r }), line = (a, b) => ({ kind: 'line', a, b });
  const api = { Board, cross, alike, same, circle, line }; if (typeof module !== 'undefined') module.exports = api; else globalThis.Boards = api;
})();
