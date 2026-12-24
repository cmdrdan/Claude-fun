/* The map of orders. Every order is a corner, every single swap an edge. Three bells make a hexagon; four bells make a solid with 24 corners
   (six squares and eight hexagons: a truncated octahedron). Swapping both pairs at once is a short cut across a square. */
(function (root) {
'use strict';
const O = root.Orders, INK = '#1f2a5c', WOOL = '#fff3ea', RED = '#b51f3a', WALL = '#e9b3a6';
const B4 = [[1, 1, -1, -1], [1, -1, 1, -1], [1, -1, -1, 1]].map(v => v.map(x => x / 2)), B3 = [[1, 0, -1].map(x => x / Math.SQRT2), [1, -2, 1].map(x => x / Math.sqrt(6))];
function corner(o) { const n = o.length, at = O.rounds(n).map(b => o.indexOf(b) - (n - 1) / 2), dot = v => v.reduce((a, x, i) => a + x * at[i], 0); return n === 4 ? B4.map(dot) : [...B3.map(dot), 0]; }
class OrderMap {
  constructor(canvas) { this.cv = canvas; this.g = canvas.getContext('2d'); this.yaw = .5; this.pitch = -.42; this.vy = 0; this.n = 0; }
  size(w, h) { const d = Math.min(2.5, window.devicePixelRatio || 1); this.w = w; this.h = h; this.d = d; this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d); }
  set(n) {
    if (this.n === n) return; this.n = n; this.nodes = new Map(); this.roads = []; const all = []; const go = (o, rest) => rest.length ? rest.forEach((b, i) => go([...o, b], rest.filter((_, j) => j !== i))) : all.push(o); go([], O.rounds(n));
    for (const o of all) this.nodes.set(O.key(o), { o, p: corner(o) });
    for (const o of all) for (const sw of O.allSwaps(n)) { const q = O.apply(o, sw), a = O.key(o), b = O.key(q); if (a < b) this.roads.push({ a, b, both: sw.length > 1 }); }
  }
  project(p) {
    if (this.n === 3) { const s = Math.min(this.w * .27, this.h * .31); return { x: this.w / 2 + p[0] * s, y: this.h / 2 + p[1] * s, z: 0 }; }
    const s = Math.min(this.w * .92, this.h * 1.02) * .2, [a, b] = [Math.cos(this.yaw), Math.sin(this.yaw)], [c, e] = [Math.cos(this.pitch), Math.sin(this.pitch)], x = p[0] * a + p[2] * b, z = -p[0] * b + p[2] * a, y = p[1] * c - z * e, zz = p[1] * e + z * c, k = 7 / (7 - zz); return { x: this.w / 2 + x * s * k, y: this.h / 2 + y * s * k, z: zz };
  }
  /* path: list of orders; open: Set of keys that can be reached next */
  draw(path, open, home) {
    const g = this.g, { w, h, d } = this; if (!w) return; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); const at = new Map(); for (const [k, v] of this.nodes) at.set(k, this.project(v.p)); this.at = at;
    const seen = new Map(path.map((o, i) => [O.key(o), i])), here = O.key(home ? path[0] : path[path.length - 1]), fade = z => this.n === 3 ? 1 : Math.max(.25, Math.min(1, .62 + z * .22));
    g.lineCap = 'round'; for (const r of this.roads) { const a = at.get(r.a), b = at.get(r.b), can = (r.a === here && open.has(r.b)) || (r.b === here && open.has(r.a)); g.globalAlpha = fade((a.z + b.z) / 2) * (can ? 1 : .75); g.strokeStyle = WOOL; g.lineWidth = can ? 4 : r.both ? 1 : 2; g.setLineDash(r.both && !can ? [3, 5] : []); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
    g.setLineDash([]); const walk = home ? [...path, path[0]] : path; for (let i = 1; i < walk.length; i++) { const a = at.get(O.key(walk[i - 1])), b = at.get(O.key(walk[i])); g.globalAlpha = fade((a.z + b.z) / 2); g.strokeStyle = INK; g.lineWidth = 5.5; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
    const list = [...at].sort((a, b) => a[1].z - b[1].z), big = this.n === 3, f = big ? 19 : Math.max(11, Math.min(15, Math.min(w, h) * .034)), tight = !big && Math.min(w, h) < 330;
    for (const [k, p] of list) {
      const rung = seen.has(k), now = k === here, can = open.has(k), rw = f * (big ? 1.35 : 1.42), rh = f * .86; if (tight && p.z < -.25 && !rung && !now && !can) { /* no room for the far labels */ g.globalAlpha = .55; g.fillStyle = WOOL; g.beginPath(); g.arc(p.x, p.y, 3, 0, 7); g.fill(); continue; } g.globalAlpha = 1; g.beginPath(); g.ellipse(p.x, p.y, rw, rh, 0, 0, 7); g.fillStyle = WALL; g.fill(); g.globalAlpha = now || can ? 1 : fade(p.z); g.fillStyle = rung ? INK : can ? WOOL : '#efc6bb'; g.fill(); if (now || can) { g.lineWidth = now ? 4 : 2; g.strokeStyle = now ? RED : INK; g.stroke(); }
      g.font = `600 ${f}px Laila, Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = rung ? '#fff' : INK; g.fillText(k, p.x, p.y + f * .07);
    } g.globalAlpha = 1;
  }
  hit(x, y, open) { let best = null, D = 30; for (const k of open) { const p = this.at && this.at.get(k); if (!p) continue; const q = Math.hypot(p.x - x, (p.y - y) * 1.2); if (q < D) { D = q; best = k; } } return best; }
}
root.OrderMap = OrderMap;
})(typeof globalThis !== 'undefined' ? globalThis : this);
