/* Paper that folds flat, exactly. No drawing here.
   A sheet is a stack of leaves, bottom first. A leaf is a flat piece of paper: `p` is its outline on the unfolded sheet,
   and `m` says where that piece lies on the table now. m = [a, b, c, d, e, f]: (x, y) goes to (a x + c y + e, b x + d y + f). */
(function (root) {
'use strict';
const EPS = 1e-6;
const at = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const then = (n, m) => [n[0] * m[0] + n[2] * m[1], n[1] * m[0] + n[3] * m[1], n[0] * m[2] + n[2] * m[3], n[1] * m[2] + n[3] * m[3], n[0] * m[4] + n[2] * m[5] + n[4], n[1] * m[4] + n[3] * m[5] + n[5]];
const back = m => { const k = m[0] * m[3] - m[1] * m[2]; return [m[3] / k, -m[1] / k, -m[2] / k, m[0] / k, (m[2] * m[5] - m[3] * m[4]) / k, (m[1] * m[4] - m[0] * m[5]) / k]; };
const SAME = [1, 0, 0, 1, 0, 0];
const flipped = m => m[0] * m[3] - m[1] * m[2] < 0;

/* a line is [nx, ny, k]: the points where nx x + ny y = k, with (nx, ny) of length 1 */
const line = ([ax, ay], [bx, by]) => { const l = Math.hypot(bx - ax, by - ay), nx = (by - ay) / l, ny = (ax - bx) / l; return [nx, ny, nx * ax + ny * ay]; };
const side = (l, p) => l[0] * p[0] + l[1] * p[1] - l[2];
const mirror = ([x, y, k]) => [1 - 2 * x * x, -2 * x * y, -2 * x * y, 1 - 2 * y * y, 2 * k * x, 2 * k * y];
/* the crease that brings p onto q */
const between = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (q[0] - p[0]) / l, ny = (q[1] - p[1]) / l; return [nx, ny, nx * (p[0] + q[0]) / 2 + ny * (p[1] + q[1]) / 2]; };
const tidy = ([x, y, k]) => x < -EPS || (Math.abs(x) <= EPS && y < 0) ? [-x, -y, -k] : [x, y, k];
const sameLine = (a, b, e = 1e-5) => { const u = tidy(a), v = tidy(b); return Math.abs(u[0] - v[0]) < e && Math.abs(u[1] - v[1]) < e && Math.abs(u[2] - v[2]) < e || Math.abs(u[0] + v[0]) < e && Math.abs(u[1] + v[1]) < e && Math.abs(u[2] + v[2]) < e; };
const area = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - a[1] * b[0]; } return s / 2; };

/* the part of an outline where the line's side is negative; `f` tells which side a corner is on */
function half(p, f) {
  const out = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], u = f(a), v = f(b);
    if (u <= EPS) out.push(a);
    if ((u < -EPS && v > EPS) || (u > EPS && v < -EPS)) { const t = u / (u - v); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out.length > 2 && Math.abs(area(out)) > 1e-7 ? out : null;
}
const sheet = p => [{ p, m: SAME }];
const lies = leaf => leaf.p.map(q => at(leaf.m, q));

/* fold everything on the positive side of the line over, on top of the rest. `g` on a leaf says which fold moved it last. */
function fold(stack, l) {
  const g = 1 + Math.max(...stack.map(x => x.g || 0));
  const stay = [], over = [], r = mirror(l);
  for (const leaf of stack) {
    const f = q => side(l, at(leaf.m, q)), a = half(leaf.p, f), b = half(leaf.p, q => -f(q));
    if (a) stay.push({ p: a, m: leaf.m, g: leaf.g || 0 });
    if (b) over.push({ p: b, m: then(r, leaf.m), g });
  }
  if (!stay.length || !over.length) return null;
  return stay.concat(over.reverse());
}
/* two edges that lie along each other on the sheet, for longer than a point */
function touch(a, b, c, d) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < EPS) return false;
  const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], off = p => Math.abs((p[0] - a[0]) * u[1] - (p[1] - a[1]) * u[0]);
  if (off(c) > 1e-5 || off(d) > 1e-5) return false;
  const t = p => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1], lo = Math.max(0, Math.min(t(c), t(d))), hi = Math.min(l, Math.max(t(c), t(d)));
  return hi - lo > 1e-5;
}
/* one straight snip through every layer. Gives the pieces, each a list of flat bits on the unfolded sheet, and the cut lines. */
function snip(stack, l) {
  const bits = [], cuts = []; let through = 0;
  for (const leaf of stack) {
    const f = q => side(l, at(leaf.m, q)), a = half(leaf.p, f), b = half(leaf.p, q => -f(q));
    if (a && b) through++;
    for (const p of [a, b]) if (p) {
      const edges = p.map((q, i) => { const w = p[(i + 1) % p.length], on = Math.abs(f(q)) < 1e-5 && Math.abs(f(w)) < 1e-5;
        /* scissors that run right along a folded edge cut the fold open; along the rim of the sheet they cut nothing */
        const cut = on && ((a && b) || stack.some(o => o !== leaf && o.p.some((c, k) => touch(q, w, c, o.p[(k + 1) % o.p.length])))); if (cut) cuts.push([q, w]); return { q, w, cut }; });
      bits.push({ p, edges, near: p === a, group: bits.length });
    }
  }
  if (!through) return null;
  const find = i => { while (bits[i].group !== i) i = bits[i].group; return i; };
  for (let i = 0; i < bits.length; i++) for (let j = i + 1; j < bits.length; j++) {
    if (find(i) === find(j)) continue;
    if (bits[i].edges.some(e => !e.cut && bits[j].edges.some(g => !g.cut && touch(e.q, e.w, g.q, g.w)))) bits[find(j)].group = find(i);
  }
  const groups = new Map(); bits.forEach((b, i) => { const g = find(i); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(b.p); });
  const pieces = [...groups.values()].map(ps => ({ bits: ps, area: ps.reduce((s, p) => s + Math.abs(area(p)), 0) })).sort((x, y) => y.area - x.area);
  return { pieces, cuts: joinUp(cuts) };
}
/* run cut lines together where they carry straight on */
function joinUp(segs) {
  const out = segs.map(s => [s[0], s[1]]); let again = true;
  const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-5;
  while (again) {
    again = false;
    outer: for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
      const [a, b] = out[i], [c, d] = out[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], off = p => Math.abs((p[0] - a[0]) * u[1] - (p[1] - a[1]) * u[0]);
      if (off(c) > 1e-5 || off(d) > 1e-5) continue;
      const t = p => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1], lo = Math.min(t(c), t(d)), hi = Math.max(t(c), t(d));
      if (lo > l + 1e-5 || hi < -1e-5) continue;
      const s = Math.min(0, lo), e = Math.max(l, hi); out[i] = [[a[0] + u[0] * s, a[1] + u[1] * s], [a[0] + u[0] * e, a[1] + u[1] * e]]; out.splice(j, 1); again = true; break outer;
    }
  }
  return out.filter(([a, b]) => !near(a, b));
}
const inside = (p, [x, y]) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const distance = (p, [a, b]) => { const l2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l2)); return Math.hypot(p[0] - a[0] - (b[0] - a[0]) * t, p[1] - a[1] - (b[1] - a[1]) * t); };
/* do two sets of lines cover the same ground? */
function sameLines(a, b, e = 2e-3) {
  const cover = (xs, ys) => xs.every(([p, q]) => { const n = Math.max(2, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / .02)); for (let i = 0; i <= n; i++) { const t = i / n, r = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; if (!ys.some(s => distance(r, s) < e)) return false; } return true; });
  return cover(a, b) && cover(b, a);
}
/* where the drawn lines lie on the table now, leaf by leaf */
function laid(stack, segs) {
  const out = [];
  stack.forEach((leaf, k) => { for (const s of segs) { const c = clip(s, leaf.p); if (c) out.push({ s: c.map(q => at(leaf.m, q)), leaf: k }); } });
  return out;
}
/* the part of a line that is inside an outline whose corners all bulge outwards */
function clip([a, b], p) {
  let lo = 0, hi = 1; const w = Math.sign(area(p)), d = [b[0] - a[0], b[1] - a[1]];
  for (let i = 0; i < p.length; i++) {
    const c = p[i], e = p[(i + 1) % p.length], n = [(e[1] - c[1]) * w, -(e[0] - c[0]) * w], u = n[0] * (a[0] - c[0]) + n[1] * (a[1] - c[1]), v = n[0] * d[0] + n[1] * d[1], z = 1e-9;
    if (Math.abs(v) < 1e-12) { if (u > 1e-7) return null; continue; }
    const t = -u / v; if (v > 0) hi = Math.min(hi, t + z); else lo = Math.max(lo, t - z);
  }
  if ((hi - lo) * Math.hypot(d[0], d[1]) < 1e-5) return null;
  return [[a[0] + d[0] * lo, a[1] + d[1] * lo], [a[0] + d[0] * hi, a[1] + d[1] * hi]];
}
/* the different straight lines that the drawing lies along. One line means: ready to snip. */
function lines(stack, segs) { const out = []; for (const { s } of laid(stack, segs)) { const l = tidy(line(s[0], s[1])); if (!out.some(k => sameLine(k, l, 1e-4))) out.push(l); } return out; }

/* the creases that lay one line on another */
function bisect(a, b) {
  const cross = a[0] * b[1] - a[1] * b[0];
  if (Math.abs(cross) < 1e-7) { const s = Math.sign(a[0] * b[0] + a[1] * b[1]); return [[a[0], a[1], (a[2] + s * b[2]) / 2]]; }
  return [1, -1].map(s => { const n = [a[0] + s * b[0], a[1] + s * b[1]], l = Math.hypot(...n); return [n[0] / l, n[1] / l, (a[2] + s * b[2]) / l]; });
}
const code = stack => stack.map(x => x.m.map(v => Math.round(v * 500)).join() + ':' + x.p.map(q => q.map(v => Math.round(v * 500)).join()).sort().join(' ')).sort().join('|');
/* creases worth trying: those that lay one drawn line on another */
function creases(stack, segs) {
  const ls = lines(stack, segs), out = [];
  for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) for (const c of bisect(ls[i], ls[j])) { const t = tidy(c); if (!out.some(k => sameLine(k, t))) out.push(t); }
  /* upright and level creases first, then those through the middle: that is what a person would try */
  const odd = l => (Math.abs(l[0]) > .999 ? 0 : Math.abs(l[1]) > .999 ? 1 : 2) + (Math.abs(side(l, [4, 4])) < 1e-6 ? 0 : 4);
  return out.sort((a, b) => odd(a) - odd(b));
}
/* turn a crease so that folding along it moves the smaller side */
function gentle(stack, l) { let a = 0, b = 0; for (const x of stack) { const q = lies(x), u = half(q, p => side(l, p)), v = half(q, p => -side(l, p)); if (u) a += Math.abs(area(u)); if (v) b += Math.abs(area(v)); } return b <= a + 1e-6 ? l : [-l[0], -l[1], -l[2]]; }
/* is every drawn line on one line, with nothing else in the way? Then this is where to snip. */
function ready(stack, segs) { const ls = lines(stack, segs); if (ls.length !== 1) return null; const cut = snip(stack, ls[0]); return cut && sameLines(cut.cuts, segs) ? ls[0] : null; }
/* Finds folds that bring every drawn line onto one line, starting from any folded sheet. `keen` only follows folds that leave
   fewer lines than before: quick, and nearly always enough. */
function solve(stack, segs, most, { keen = true, limit = 60000 } = {}) {
  let layer = [{ stack, folds: [], n: lines(stack, segs).length }], tried = 0; const seen = new Set();
  for (let d = 0; ; d++) {
    for (const s of layer) if (s.n === 1) { const cut = ready(s.stack, segs); if (cut) return { folds: s.folds, cut, tried }; }
    if (d === most) return null;
    const next = [];
    for (const s of layer) for (const c of creases(s.stack, segs)) {
      if (++tried > limit) return null;
      const f = fold(s.stack, c); if (!f) continue;
      const n = lines(f, segs).length; if ((keen && n >= s.n) || n > 2 ** (most - d - 1)) continue;
      const k = code(f); if (seen.has(k)) continue; seen.add(k); next.push({ stack: f, folds: [...s.folds, c], n });
    }
    layer = next; if (!layer.length) return null;
  }
}
const api = { at, then, back, SAME, flipped, line, side, mirror, between, tidy, sameLine, area, half, sheet, lies, fold, snip, inside, distance, sameLines, laid, clip, lines, bisect, creases, gentle, ready, code, solve };
root.Paper = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
