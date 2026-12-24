/* Checks for the knot bench. Run: node builds/knots/test.mjs
 * Prints what was checked and how long it took; leaves with 1 if anything failed. */
import { createRequire } from 'node:module';
import published from './published.mjs';
const require = createRequire(import.meta.url);
const K = require('./core.js'), R = require('./rope.js'), D = require('./data.js'), Z = require('./puzzles.js'), W = require('./words.js');
const book = K.useTable(D.knots);

let bad = 0, section = '', from = performance.now();
const begun = from;
function part(name) { if (section) console.log('     ' + ((performance.now() - from) / 1000).toFixed(1) + ' s'); section = name; from = performance.now(); console.log(name); }
function ok(good, text) { if (!good) { bad++; console.log('  FAIL  ' + text); } else console.log('  ok    ' + text); }
// The same answer; or one of the two says "one of these" and the other says which.
const agree = (a, b) => { if (K.jonesKey(a.jones) !== K.jonesKey(b.jones) || a.alex.join() !== b.alex.join()) return false; const p = key(a).split(' or '), q = key(b).split(' or '); return p.every((x) => q.includes(x)) || q.every((x) => p.includes(x)); };
const key = (id) => (id.status === 'ring' ? 'ring' : id.options.map((o) => K.partsKey(o)).join(' or '));
const diagram = (name) => K.fromPD(book.byName.get(name).pd);
const primes = D.knots.map((k) => k.name);

// ------------------------------------------------------------------
part('The table against the published values');
{
  let j = 0, a = 0, det = 0, planar = 0, stored = 0, cross = 0;
  for (const line of published) {
    const [name, pj, pa, pd] = line.split('|'), k = book.byName.get(name), d = diagram(name), J = K.jones(d), A = K.alexander(d), [lo, c] = pj.split(':');
    if (K.isPlanarKnot(d) && d.n === +name.split('_')[0]) planar++;
    if (J.lo === +lo && J.c.join(' ') === c) j++;
    if (A.join(' ') === pa || A.map((x) => -x).join(' ') === pa) a++;
    if (K.determinant(A) === +pd && Math.abs(J.c.reduce((s, x, i) => s + ((J.lo + i) % 2 ? -x : x), 0)) === +pd) det++;
    if (K.jonesKey(J) === K.jonesKey(k.jones) && A.join() === k.alex.join()) stored++;
    // Lickorish and Millett: the size of the Jones polynomial at a sixth of a turn counts the three-colourings.
    let x = 0, y = 0; J.c.forEach((q, i) => { const t = (J.lo + i) * Math.PI / 3; x += q * Math.cos(t); y += q * Math.sin(t); });
    if (Math.abs(3 * (x * x + y * y) - K.colourings(d, 3).count) < 1e-6) cross++;
  }
  const n = published.length;
  ok(n === 249 && D.knots.length === 249, '249 prime knots, in both lists');
  const per = {}; for (const k of D.knots) per[k.n] = (per[k.n] || 0) + 1;
  ok(Object.keys(per).every((c) => per[c] === W.HOW_MANY[c]), 'as many for each number of crossings as are known to exist: ' + Object.values(per).join(', '));
  ok(planar === n, planar + ' diagram codes describe one closed line drawn flat, with the right number of crossings');
  ok(j === n, j + ' Jones polynomials as published');
  ok(a === n, a + ' Alexander polynomials as published');
  ok(det === n, det + ' determinants as published, from either polynomial');
  ok(cross === n, cross + ' counts of three-colourings agree with the Jones polynomial, which is worked out quite separately');
  ok(stored === n, 'what the page has stored is what it works out');
}

part('Names');
{
  let right = 0, mirrored = 0, two = 0; const missed = [];
  for (const k of D.knots) {
    const d = diagram(k.name), id = K.identify(d), im = K.identify(K.mirror(d));
    if (id.status === 'named' && id.options[0].length === 1 && id.options[0][0].name === k.name && id.options[0][0].hand >= 0 && id.n === k.n && id.exact) right++; else missed.push(k.name);
    if (im.status === 'named' && im.options[0][0].name === k.name) { mirrored++; if (k.twoSided ? im.options[0][0].hand === 0 : im.options[0][0].hand === -1) two++; }
  }
  ok(right === 249, right + ' of 249 named from their own picture ' + missed.join(' '));
  ok(mirrored === 249 && two === 249, mirrored + ' of 249 named in the mirror, and told apart from the original where they differ');
  let sums = 0, all = 0; const small = primes.filter((n) => +n.split('_')[0] <= 5);
  for (const p of small) for (const q of small) { if (+p.split('_')[0] + +q.split('_')[0] > 10) continue; all++; const id = K.identify(K.sum(diagram(p), K.mirror(diagram(q)), 1, 3)); if (id.status === 'named' && id.options[0].map((x) => x.name).sort().join() === [p, q].sort().join()) sums++; }
  ok(sums === all, sums + ' of ' + all + ' pairs of small knots on one rope named as both');
}

{ // Thirteen knots share all their tests with another knot or with their own mirror image.
  const r = K.rng(5), pair = D.knots.filter((k) => K.identify(diagram(k.name)).parts[0].byPicture).map((k) => k.name); let n = 0, wrong = 0, open = 0;
  for (const name of pair) for (let q = 0; q < 6; q++) {
    let d = diagram(name); if (q % 2) d = K.mirror(d);
    for (let i = 0; i < 25; i++) { const m = K.randomMove(d, r), x = m && (m.d || m); if (x && x.n && x.n <= 16) d = x; }
    const id = K.identify(d), mine = name + (q % 2 ? '-' : '+'); n++;
    if (!key(id).split(' or ').some((x) => x === name || x === mine)) wrong++; else if (id.status === 'shared') open++;
  }
  ok(wrong === 0 && open <= 0.15 * n, pair.length + ' knots cannot be told by their numbers alone (' + pair.join(', ') + '). Scrambled ' + n + ' times and compared by picture: ' + (n - open) + ' settled, ' + open + ' left as "one of these", ' + wrong + ' wrong');
}

part('Moving the rope never changes the answer');
{
  const r = K.rng(20); let moves = 0, drift = 0, flat = 0, names = 0, tried = 0, most = 0;
  for (let q = 0; q < 34; q++) {
    const k = D.knots[Math.floor(r() * (q < 20 ? 84 : 249))]; let d = r() < 0.5 ? diagram(k.name) : K.mirror(diagram(k.name));
    const J = K.jonesKey(K.jones(d)), A = K.alexander(d).join(), C = K.colourings(d, 3).count, name = key(K.identify(d));
    for (let m = 0; m < 40; m++) {
      const e = K.randomMove(d, r, m < 26 ? 0.7 : 0.4); if (!e || !(e.n >= 0) || e.n > 22) continue; d = e; moves++; most = Math.max(most, d.n);
      if (!K.isPlanarKnot(d)) flat++;
      if (K.jonesKey(K.jones(d)) !== J || K.alexander(d).join() !== A || K.colourings(d, 3).count !== C) drift++;
    }
    tried++; if (key(K.identify(d)) === name) names++;
  }
  ok(flat === 0 && moves > 800, moves + ' random Reidemeister moves, up to ' + most + ' crossings: every picture still a true one');
  ok(drift === 0, 'Jones, Alexander and the three-colourings the same after every single one');
  ok(names === tried, names + ' of ' + tried + ' still given the same name at the end');
}

part('Hard plain rings');
{
  const hard = [
  '15 20 17 16 18 35 30 37 29 28 27 38 19 36 21 0 3 2 4 12 1 14 39 32 31 34 33 10 9 8 6 24 23 26 25 5 13 7 11 22',
  '14 30 29 33 11 31 13 26 25 24 22 4 39 6 0 36 35 38 37 32 34 28 10 27 9 8 7 23 21 2 1 5 19 3 20 16 15 18 17 12',
  '28 14 13 16 24 15 22 9 33 7 21 34 27 2 1 5 3 26 36 29 38 10 6 31 4 32 17 12 0 19 39 23 25 8 11 37 18 35 20 30',
  '9 19 29 21 31 17 35 15 33 0 20 38 26 22 28 7 32 5 30 1 10 3 13 39 37 36 12 34 14 2 18 4 16 8 27 6 25 24 11 23',
  '10 18 12 32 23 34 24 38 36 19 0 21 2 28 31 26 39 29 1 9 37 11 35 4 6 33 15 30 13 17 27 14 3 25 5 22 8 20 7 16',
  '6 37 14 11 30 38 0 10 13 19 7 3 16 8 2 34 12 23 31 9 33 32 26 17 29 28 22 39 25 24 4 18 21 20 15 36 35 1 5 27',
  '5 26 25 28 27 0 22 38 21 20 19 39 30 37 33 32 35 34 36 10 9 8 6 31 29 2 1 4 3 24 12 23 15 14 17 16 18 13 7 11',
  '39 18 27 26 34 13 38 11 37 36 35 7 19 5 21 30 29 28 1 12 31 14 33 24 23 32 3 2 17 16 15 20 25 22 4 10 9 8 6 0',
  '19 22 21 31 29 32 16 30 18 25 36 23 34 38 37 24 6 26 8 0 39 2 1 11 15 9 17 35 33 4 7 3 5 28 12 27 10 14 13 20',
  '21 24 39 22 37 17 33 14 35 26 29 28 31 30 7 32 34 5 36 27 25 0 3 38 1 20 9 19 11 10 13 12 15 6 16 8 18 4 23 2',
  '32 10 30 14 21 12 18 26 39 24 1 35 5 33 3 29 31 27 6 28 34 4 37 36 9 38 7 17 19 15 2 16 0 13 20 11 23 22 25 8',
  '8 13 4 18 2 12 25 19 0 34 15 14 5 1 11 10 24 21 3 7 37 17 27 29 16 6 30 22 38 23 26 33 39 31 9 36 35 20 28 32',
  '31 35 21 24 12 26 23 18 14 16 36 28 4 17 8 27 9 13 7 37 25 2 34 6 3 20 5 15 11 39 32 0 30 38 22 1 10 19 33 29',
  '16 26 29 28 31 14 21 17 23 35 27 37 25 33 5 30 0 7 39 38 36 6 32 8 34 12 1 10 3 2 15 4 22 13 24 9 20 11 19 18',
  '8 13 7 19 12 24 16 2 0 34 15 14 4 1 11 10 6 27 20 3 18 26 29 37 5 30 21 17 38 22 25 33 39 31 9 36 35 23 28 32',
  '16 26 14 29 18 31 21 39 37 23 33 25 35 30 2 32 0 28 4 27 36 6 34 9 38 11 1 19 17 3 13 5 15 10 22 12 20 8 24 7',
  '16 12 15 34 33 32 31 30 18 28 20 24 1 26 38 2 0 29 8 27 10 35 37 36 11 39 13 19 9 17 7 6 5 4 3 21 23 22 14 25',
  '19 26 25 29 27 33 15 31 36 13 35 34 32 9 20 6 22 38 37 0 14 39 16 28 30 2 1 4 23 3 24 7 12 5 11 10 8 18 17 21',
  '16 26 15 30 18 28 20 39 25 37 22 34 33 32 31 2 0 29 4 27 6 35 10 36 38 8 1 19 5 17 3 14 13 12 11 21 23 9 24 7',
  '21 9 19 29 31 17 32 14 34 1 20 38 22 28 7 26 33 5 30 2 10 0 12 39 37 36 15 35 13 3 18 4 6 16 8 27 25 24 11 23',
  '8 13 27 7 26 39 17 3 0 16 15 14 29 1 11 10 9 6 38 22 33 30 19 37 34 36 4 2 35 12 21 32 31 20 24 28 25 23 18 5',
  '23 22 11 39 17 13 33 27 25 24 32 2 34 5 16 37 14 4 31 30 38 29 1 0 9 8 28 7 26 21 19 18 10 6 12 36 35 15 20 3',
  '17 13 5 11 32 2 26 21 35 39 18 3 27 1 29 28 30 0 10 38 33 7 25 37 31 22 6 12 15 14 16 24 4 20 36 8 34 23 19 9',
  '20 11 18 35 33 25 37 22 39 38 19 1 17 28 31 27 29 12 2 10 0 34 7 36 30 5 32 15 13 16 24 14 26 4 21 3 23 6 9 8'];
  let no = 0, done = 0, opened = 0, tried = 0;
  for (const s of hard) {
    const adj = Int32Array.from(s.split(' ').map(Number)), d = { n: adj.length / 4, adj }, f = K.faces(d).list;
    if (!f.some((x) => x.length === 1 || (x.length === 2 && (x[0] & 1) === (d.adj[x[0]] & 1)))) no++;
    const id = K.identify(d); if (id.status === 'ring' && id.n === 0) done++;
    if (tried < 8) { tried++; const g = R.drawDiagram(d), rope = R.ropeFrom(g, g.top); if (loosen(rope, 0) === 'done' && rope.diagram().n === 0) opened++; }
  }
  ok(no === hard.length, hard.length + ' tangles of ten crossings where no single twist or overlap can be undone first');
  ok(done === hard.length, done + ' undone completely by moves on the picture');
  ok(opened === tried, opened + ' of ' + tried + ' also fell open as rope, by pulling alone');
}

function loosen(rope, target, o) { // as the page does it
  const L = new R.Loosener(rope, target, o);
  for (let k = 0; k < 2600 && L.phase !== 'done' && L.phase !== 'stuck'; k++) { const was = L.phase; L.tick(); if (was === 'turn' && L.phase === 'settle') { const c = L.side.crossings; rope.r = R.radiusFor(c); rope.set(R.refit(rope.points(), R.pointsFor(c))); } }
  return L.phase;
}
// Waves on waves: a closed scribble, as a finger might draw it, in screen pixels.
function scribble(r, wild, size, count) {
  const a = []; for (let k = 1; k <= wild; k++) { const s = 1 / Math.pow(k, 0.55); a.push([k, (r() - 0.5) * s, (r() - 0.5) * s, (r() - 0.5) * s, (r() - 0.5) * s]); }
  const o = []; for (let i = 0; i < count; i++) { const t = 2 * Math.PI * i / count; let x = 0, y = 0; for (const [k, p, q, u, v] of a) { x += p * Math.cos(k * t) + q * Math.sin(k * t); y += u * Math.cos(k * t) + v * Math.sin(k * t); } o.push([x, y]); }
  const xs = o.map((p) => p[0]), ys = o.map((p) => p[1]), w = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)), x0 = Math.min(...xs), y0 = Math.min(...ys);
  return o.map((p) => [(p[0] - x0) / w * size + 20, (p[1] - y0) / w * size + 80]);
}

part('Every knot, drawn as a line and read back as a visitor\u2019s drawing is');
{
  const r = K.rng(8); let right = 0, near = 0; const missed = [];
  for (const k of D.knots) {
    const g = R.drawDiagram(diagram(k.name)), xs = g.pts.map((p) => p[0]), ys = g.pts.map((p) => p[1]), x0 = Math.min(...xs), y1 = Math.max(...ys), s = 330 / Math.max(Math.max(...xs) - x0, y1 - Math.min(...ys));
    // Points a few pixels apart with a slightly shaky hand, y downwards, whole pixels, ends not quite meeting.
    const px = []; let last = null; g.pts.forEach((p) => { const q = [(p[0] - x0) * s + 30, (y1 - p[1]) * s + 90]; if (!last || Math.hypot(q[0] - last[0], q[1] - last[1]) > 2.5) { px.push([Math.round(q[0] + (r() - 0.5) * 0.8), Math.round(q[1] + (r() - 0.5) * 0.8)]); last = q; } }); px.pop();
    const read = K.readStroke(px); if (!read || read.X.length !== g.X.length) { missed.push(k.name); continue; }
    near++;
    // Swap crossings until each has the strand on top that the picture has: find the
    // same place in the picture, and see which of its two strands runs the way ours does.
    const way = (P, i) => { const a = P[i], b = P[(i + 1) % P.length]; return Math.atan2(b[1] - a[1], b[0] - a[0]); }, off = (a, b) => 1 - Math.cos(a - b);
    const top = read.X.map((x) => { let o = null, m = Infinity, c = 0; g.X.forEach((q, i) => { const e = Math.hypot((q.x - x0) * s + 30 - x.x, (y1 - q.y) * s + 90 + x.y); if (e < m) { m = e; o = q; c = i; } }); const w = way(read.pts, x.i); return off(w, way(g.pts, o.i)) < off(w, way(g.pts, o.j)) ? g.top[c] : 1 - g.top[c]; });
    const id = K.identify(K.diagramOf(read, top)); if (id.status === 'named' && id.options[0].map((p) => p.name).join() === k.name && id.options[0][0].hand >= 0) right++; else missed.push(k.name + '!');
  }
  ok(right === 249, right + ' of 249 recognised (' + near + ' with every crossing found) ' + missed.slice(0, 9).join(' '));
}

part('A hurried finger');
{
  const ring = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * 2 * Math.PI));
  const three = (t) => [200 + 55 * (Math.sin(t) + 2 * Math.sin(2 * t)), 300 + 55 * (Math.cos(t) - 2 * Math.cos(2 * t))];
  const full = ring(160, three);
  const name = (pts) => { const q = K.readStroke(pts); return q ? q.X.length + ' ' + key(K.identify(K.diagramOf(q))) : 'nothing'; };
  ok(/^3 3_1/.test(name(full)), 'a trefoil in one line');
  ok(name(full.slice(0, 152)) === name(full), 'the same with the ends not quite meeting');
  ok(name(full.concat(full.slice(0, 7))) === name(full), 'the same with the ends running past each other');
  { const p = full.slice(); const [x, y] = p[40]; p.splice(40, 1, [x, y], [x + 4, y + 3], [x + 6, y - 1], [x + 2, y - 3], [x - 1, y + 1]); ok(/^3 3_1/.test(name(p)), 'a tremble no bigger than a fingertip is not taken for a loop'); }
  { const p = full.slice(), [x, y] = p[40]; for (let i = 1; i < 24; i++) p.splice(40 + i, 0, [x + 16 - 16 * Math.cos(i / 24 * 2 * Math.PI), y + 16 * Math.sin(i / 24 * 2 * Math.PI)]); ok(K.readStroke(p).X.length === 4, 'a small loop that can be seen is kept'); }
  { const eight = (gap) => ring(200, (t) => (t < Math.PI ? [60 + 90 * t, 300 + 60 * Math.sin(t)] : [60 + 90 * (2 * Math.PI - t), 300 + 60 * Math.sin(2 * Math.PI - t) - gap * Math.sin(t - Math.PI) - 0.01])); ok(K.readStroke(eight(6)).X.length === 0, 'two passes six pixels apart stay apart'); }
  ok(K.readStroke([[10, 10]]) === null && K.readStroke([[10, 10], [11, 11], [12, 10]]) === null, 'a touch is not a drawing');
}

part('Hundreds of tangles');
{
  const r = K.rng(31), seen = {}; let n = 0, wrong = 0, big = 0, worst = 0, same = 0, words = 0;
  while (n < 420) {
    const read = K.readStroke(scribble(r, 3 + Math.floor(r() * 9), 320, 300)); if (!read || read.X.length > K.MAX_CROSSINGS) continue;
    const top = n % 3 ? read.top.map((t) => (r() < 0.5 ? 1 : 0)) : read.top, d = K.diagramOf(read, top); n++; big = Math.max(big, d.n);
    const t = performance.now(), id = K.identify(d); worst = Math.max(worst, performance.now() - t); seen[id.status] = (seen[id.status] || 0) + 1;
    if (id.status === 'lost' || !K.isPlanarKnot(d) || (id.status === 'ring') !== (id.n === 0)) wrong++;
    if (d.n <= 26) { const a = K.jones(d); if (K.jonesKey(a) === K.jonesKey(id.jones) && K.alexander(d).join() === id.alex.join()) same++; else wrong++; }
    const text = [W.title(id), W.verdict(id), ...W.proofSteps(W.proofFor(K, id), id, K).map((s) => s.h + s.t), ...W.numbers(id, K, book).map((f) => f.k + f.v + f.t)].join(' '); if (/undefined|NaN|null|\[object/.test(text) || !text) words++;
  }
  ok(wrong === 0, n + ' random tangles of up to ' + big + ' crossings, all given an answer: ' + Object.entries(seen).map(([a, b]) => b + ' ' + a).join(', '));
  ok(same > 200, same + ' of them have the same two polynomials before and after tidying');
  ok(words === 0, 'and something sensible to say about each');
  ok(worst < 1500, 'the slowest took ' + worst.toFixed(0) + ' ms');
}

// ------------------------------------------------------------------
part('The rope never passes through itself');
{
  /* A second opinion on `advance`, worked out another way. While the four ends of
   * two pieces move in straight lines, the pieces can only pass through each other
   * at a moment when all four ends lie in one plane. That moment is a root of a
   * cubic. Find the roots by looking for changes of sign, and at each see whether
   * the pieces really cross. */
  let passes = 0, looked = 0, steps = 0;
  const p = new Float64Array(12);
  function watch(rope) {
    const { X, D, n } = rope, f = rope.lastScale; steps++;
    const at = (i, t, k) => { for (let q = 0; q < 3; q++) p[3 * k + q] = X[3 * i + q] - (1 - t) * f * D[3 * i + q]; }; // X has already moved
    const vol = (t, a, b, c, d) => { at(a, t, 0); at(b, t, 1); at(c, t, 2); at(d, t, 3); const ux = p[3] - p[0], uy = p[4] - p[1], uz = p[5] - p[2], vx = p[6] - p[0], vy = p[7] - p[1], vz = p[8] - p[2], wx = p[9] - p[0], wy = p[10] - p[1], wz = p[11] - p[2]; return ux * (vy * wz - vz * wy) - uy * (vx * wz - vz * wx) + uz * (vx * wy - vy * wx); };
    let far = 0; for (let i = 0; i < n; i++) far = Math.max(far, Math.hypot(D[3 * i], D[3 * i + 1], D[3 * i + 2]) * f);
    for (let a = 0; a < n; a++) { const b = (a + 1) % n; for (let c = a + 2; c < n; c++) {
      const d = (c + 1) % n; if (d === a) continue;
      const mx = (X[3 * a] + X[3 * b] - X[3 * c] - X[3 * d]) / 2, my = (X[3 * a + 1] + X[3 * b + 1] - X[3 * c + 1] - X[3 * d + 1]) / 2, mz = (X[3 * a + 2] + X[3 * b + 2] - X[3 * c + 2] - X[3 * d + 2]) / 2, reach = 2.2 * rope.piece * 1.8 + 2 * far; if (mx * mx + my * my + mz * mz > reach * reach) continue;
      looked++; let t0 = 0, v0 = vol(0, a, b, c, d);
      for (let s = 1; s <= 6; s++) {
        const t1 = s / 6, v1 = vol(t1, a, b, c, d);
        if (v0 * v1 <= 0) { let lo = t0, hi = t1, vl = v0; for (let z = 0; z < 40; z++) { const m = (lo + hi) / 2, vm = vol(m, a, b, c, d); if (vl * vm <= 0) hi = m; else { lo = m; vl = vm; } } vol((lo + hi) / 2, a, b, c, d); if (R.gap2(p, 0, 1, 2, 3) < 1e-10) passes++; }
        t0 = t1; v0 = v1;
      }
    } }
  }
  // `advance` tells watchers how much of the movement was carried out.
  const hook = (rope) => { rope.watch = (me, scale) => { me.lastScale = scale; watch(me); }; };
  { // first, does this second opinion notice a rope that does pass through itself?
    const g = R.drawDiagram(diagram('4_1')), rope = R.ropeFrom(g, g.top), v = rope.diagram(), i = v.X[0].i; const was = passes;
    rope.D.fill(0); const over = v.top[0] ? v.X[0].i : v.X[0].j; for (let k = -6; k <= 6; k++) rope.D[3 * ((over + k + rope.n) % rope.n) + 2] = -3; for (let q = 0; q < 3 * rope.n; q++) rope.X[q] += rope.D[q]; rope.lastScale = 1; watch(rope); const caught = passes > was; passes = was; steps = 0; looked = 0; void i;
    ok(caught, 'the checker does notice when a strand is forced through on purpose');
  }
  const r = K.rng(77); let same = 0, tried = 0, stuck = 0;
  for (let q = 0; q < 10; q++) { // loosening and rough handling, every step looked at
    let read; do read = K.readStroke(scribble(r, 3 + (q % 4), 320, 220)); while (!read || read.X.length < 5 || read.X.length > 14);
    const top = read.top.map((t) => (r() < 0.4 ? 1 - t : t)), name = K.identify(K.diagramOf(read, top)), rope = R.ropeFrom(read, top); hook(rope);
    for (let k = 0; k < 3; k++) { // grab one strand at a crossing and yank it straight at the other
      const v = rope.diagram(); if (!v.n) break; const x = v.X[Math.floor(r() * v.n)], i = r() < 0.5 ? x.i : x.j, o = i === x.i ? x.j : x.i, P = rope.points(), dz = Math.sign(P[o][2] - P[i][2]) || 1;
      for (let m = 0; m < 45; m++) rope.handle(m < 38 ? { i, x: P[o][0] + 9 * (r() - 0.5), y: P[o][1] + 9 * (r() - 0.5), z: P[o][2] + dz * 14 } : null, 0);
    }
    for (let m = 0; m < 120; m++) rope.loosen(); let c = rope.height(); for (let m = 0; m < 60; m++) { rope.loosen(c); c = Math.max(4.3 * rope.r, c * 0.93); }
    tried++; if (agree(name, K.identify(K.fromVisits(rope.diagram())))) same++;
  }
  ok(passes === 0, steps + ' steps of pulling, shaking and pressing flat, ' + looked + ' close pairs looked at one by one: no strand went through another');
  ok(same === tried, 'and all ' + tried + ' were still the knot they started as');
  let right = 0, n = 0, falls = 0, rings = 0;
  for (let q = 0; q < 26; q++) {
    let read; do read = K.readStroke(scribble(r, 3 + (q % 5), 320, 220)); while (!read || read.X.length < 4 || read.X.length > 16);
    const top = read.top.map((t) => (r() < 0.35 ? 1 - t : t)), id = K.identify(K.diagramOf(read, top)), rope = R.ropeFrom(read, top), end = loosen(rope, id.n); n++;
    if (end === 'stuck') stuck++; const now = K.identify(K.fromVisits(rope.diagram())); if (agree(id, now)) right++;
    if (id.status === 'ring') { rings++; if (rope.diagram().n === 0) falls++; }
  }
  ok(right === n, right + ' of ' + n + ' tangles loosened from start to finish are the same knot at the end');
  ok(falls === rings, falls + ' of ' + rings + ' plain rings among them fell open by pulling alone');
  ok(stuck <= 3, (n - stuck) + ' of ' + n + ' came down to their fewest crossings by pulling alone; the page says so when one does not');
}

part('Big tangles, tidied under a board');
{
  const r = K.rng(8); let n = 0, few = 0, same = 0, jump = 0;
  while (n < 8) {
    const read = K.readStroke(scribble(r, 7 + n % 4, 320, 420)); if (!read || read.X.length < 13 || read.X.length > 30) continue;
    const id = K.identify(K.diagramOf(read)); if (!(id.n > 10)) continue; n++;
    const g = R.drawDiagram(id.d), rope = R.ropeFrom(g, g.top), want = K.jonesKey(K.jones(id.d)), S = new R.Smoother(rope, id.n); let last;
    do last = rope.points(); while (S.tick());
    const v = rope.diagram(); if (v.n <= id.n) few++; if (K.jonesKey(K.jones(K.fromVisits(v))) === want) same++;
    rope.points().forEach((p, i) => { jump = Math.max(jump, Math.hypot(p[0] - last[i][0], p[1] - last[i][1], p[2] - last[i][2]) / rope.r); });
  }
  ok(few === n && same === n, n + ' tangles of eleven crossings and more: no crossing added, the Jones polynomial unchanged');
  ok(jump < 2, 'and no visible jump at the end (at most ' + jump.toFixed(1) + ' of half the rope’s thickness)');
}

part('Swapping a crossing');
{
  const r = K.rng(5); let right = 0, n = 0;
  for (let q = 0; q < 60; q++) {
    let read; do read = K.readStroke(scribble(r, 3 + (q % 4), 320, 200)); while (!read || read.X.length < 3 || read.X.length > 20);
    const rope = R.ropeFrom(read, read.top), v = rope.diagram(), c = Math.floor(r() * v.n), s = R.restack(rope.points(), [c], rope.r * 0.8), P = R.refit(s.to, Math.round(R.pointsFor(v.n) * 1.4)); n++;
    if (K.canonical(K.fromVisits(K.readRope(s.from))) === K.canonical(K.fromVisits(v)) && K.canonical(K.fromVisits(K.readRope(P))) === K.canonical(K.swapCrossing(K.fromVisits(v), c))) right++;
  }
  ok(right === n, right + ' of ' + n + ' swaps changed the crossing asked for and no other');
}

part('Paint');
{
  let kept = 0, can = 0, proofs = {}, none = 0;
  for (const k of D.knots) {
    const d = diagram(k.name), id = K.identify(d), pr = W.proofFor(K, id); if (!pr) { none++; continue; } proofs[pr.kind + (pr.p || '')] = (proofs[pr.kind + (pr.p || '')] || 0) + 1;
    if (pr.kind !== 'paint') continue; can++; const per = K.painting(d, pr.p); if (per && new Set(per).size > 1 && K.checkPainting(d, per, pr.p).length === 0) kept++;
  }
  ok(none === 0, 'every one of the 249 has a proof that it cannot open');
  ok(kept === can, can + ' of them by paint, and every painting keeps the rule at every crossing with more than one colour (' + Object.entries(proofs).filter(([a]) => /paint/.test(a)).slice(0, 5).map(([a, b]) => b + ' with ' + a.slice(5)).join(', ') + ' ...)');
  // Paint a rope, then pull it about: the paint must go on fitting.
  const r = K.rng(14); let checks = 0, broken = 0, least = 1, changes = 0;
  for (const name of ['3_1', '6_1', '7_7', '4_1', '5_2']) {
    const rope = new R.Rope(D.shape(name), R.radiusFor(+name[0])), v0 = rope.diagram(), id = K.identify(K.fromVisits(v0)), p = W.proofFor(K, id).p, per = K.painting(v0, p), st = K.stretches(v0); let was = Array.from({ length: rope.n }, (_, i) => per[K.stretchAt(v0, st, i)]), n0 = v0.n;
    for (let q = 0; q < 3; q++) { const i = Math.floor(r() * rope.n), P = rope.points()[i], a = r() * 6.28; for (let m = 0; m < 80; m++) { rope.handle(m < 60 ? { i, x: P[0] + 15 * Math.cos(a), y: P[1] + 15 * Math.sin(a), z: P[2] + 4.5 * rope.r } : null, 0); const v = rope.diagram(), f = K.followPaint(v, p, was); checks++; if (v.n !== n0) { changes++; n0 = v.n; } if (K.checkPainting(v, f.per, p).length || new Set(f.points).size < 2) broken++; least = Math.min(least, f.same); was = f.points; } }
  }
  ok(broken === 0, checks + ' moments while painted ropes were pulled about (' + changes + ' changes in the number of crossings): the paint always fitted');
  ok(least > 0.7, 'and at least ' + Math.round(100 * least) + '% of the rope kept its colour from one moment to the next');
}

part('The drawer');
{
  let right = 0, gap = 9, ends = 0;
  for (const name of D.shaped) { const P = D.shape(name), n = +name.split('_')[0], v = K.readRope(P), id = K.identify(K.fromVisits(v)); if (v.n === n && id.status === 'named' && id.options[0].map((p) => p.name).join() === name && id.options[0][0].hand >= 0) right++; gap = Math.min(gap, Math.min(...new R.Rope(P, R.radiusFor(n)).clearance()) / R.radiusFor(n)); ends++; }
  ok(ends === 35 && primes.filter((n) => +n.split('_')[0] <= 8).every((n) => D.shaped.includes(n)), 'a shape for all 35 knots of up to eight crossings');
  ok(right === 35, right + ' of them are the knot on the label, with no crossing to spare');
  ok(gap > 1.5, 'where strands press on each other their middles are never closer than ' + (gap / 2).toFixed(2) + ' of the rope\u2019s thickness (it is drawn that much thinner there)');
}

part('Draw one for me');
{ // every loop, turned twelve ways and mirrored, on the smallest stage the page has
  let n = 0, good = 0, near = 1e9; const S = 200;
  for (const seed of Z.loops) for (let q = 0; q < 12; q++) {
    const o = Z.loop(K, seed, q * Math.PI / 6 + 0.1, q % 2), xs = o.map((p) => p[0]), ys = o.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), s = S / Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0), read = K.readStroke(o.map((p) => [(p[0] - x0) * s, (p[1] - y0) * s])); n++;
    if (read && read.X.length >= 5 && read.X.length <= 10) good++; read.X.forEach((a, i) => read.X.forEach((b, j) => { if (j > i) near = Math.min(near, Math.hypot(a.x - b.x, a.y - b.y)); }));
  }
  ok(good === n, good + ' of ' + n + ' loops the page may draw have five to ten crossings, even ' + S + ' pixels wide; the closest two are ' + near.toFixed(0) + ' pixels apart');
}

part('The puzzles');
{
  const name = (p) => '"' + p.name + '": ', get = (k) => Z.list.find((p) => p.key === k);
  ok(Z.list.length === 10 && new Set(Z.list.map((p) => p.key)).size === 10, 'ten of them');
  const swapped = (o, list) => { let d = K.fromVisits(Z.ropeOf(o, K, R, D).diagram()); for (const c of list) d = K.swapCrossing(d, c); return K.identify(d); };
  { const p = get('one-swap'); ok([0, 1, 2].every((c) => p.done(swapped(p.lay, [c]))) && !p.done(swapped(p.lay, [])) && p.answer.length <= p.limit, name(p) + 'any of the three crossings does it, as the page says'); }
  { const p = get('two-swaps'); ok([0, 1, 2, 3, 4].every((c) => !p.done(swapped(p.lay, [c]))) && p.done(swapped(p.lay, p.answer)) && p.answer.length === 2, name(p) + 'no single swap works, the answer does'); }
  { const p = get('mirror'), one = [[0], [1], [2], [0, 1], [0, 2], [1, 2]]; ok(one.every((l) => !p.done(swapped(p.lay, l))) && p.done(swapped(p.lay, p.answer)), name(p) + 'all three crossings, and no fewer'); }
  for (const k of ['one-stroke', 'no-three', 'two-knots']) {
    const p = get(k), a = p.answer, d = a.knot ? diagram(a.knot) : K.sum(diagram(a.sum[0]), diagram(a.sum[1]), 0, 0), g = R.drawDiagram(d), id = K.identify(K.fromVisits(R.ropeFrom(g, g.top).diagram()));
    ok(p.done(id) && !p.done(K.identify(diagram('6_1'))) && !p.done(K.identify({ n: 0, adj: new Int32Array(0) })), name(p) + key(id) + ' is accepted; a plain ring and a stevedore knot are not');
  }
  { const p = get('paint'), v = Z.ropeOf(p.lay, K, R, D).diagram(), per = K.painting(v, 3); ok(per && new Set(per).size === 3 && !K.checkPainting(v, per, 3).length, name(p) + 'it can be painted, with all three colours'); }
  { const p = get('pull-open'), rope = Z.ropeOf(p.lay, K, R, D), start = rope.diagram().n, id = K.identify(K.fromVisits(rope.diagram())); let after = []; for (const a of p.answer) { const m = {}; for (let k = 0; Z.playPull(rope, a, k, m); k++); after.push(rope.diagram().n); } ok(start === 8 && id.status === 'ring' && after[2] === 0 && p.answer.length === p.best, name(p) + 'eight crossings, then ' + after.join(', then ') + ', in three pulls'); }
  const same = (a, b) => a.status === b.status && key(a) === key(b);
  for (const k of ['which-ring', 'two-alike']) { const p = get(k), ids = p.cards.map((c) => K.identify(Z.pictureOf(c, K, D))), picks = p.pick === 1 ? [[0], [1], [2]] : [[0, 1], [0, 2], [1, 2]], good = picks.filter((s) => p.done(s.map((i) => ids[i]), same)); ok(good.length === 1 && good[0].join() === p.answer.join(), name(p) + 'exactly one right answer (' + ids.map(key).join(', ') + ')'); }
  { const g = R.drawDiagram(Z.pictureOf(Z.opening, K, D)), rope = R.ropeFrom(g, g.top), n = rope.diagram().n, end = loosen(rope, 3, { first: 50, settle: 170 }); ok(n === 6 && end === 'done' && key(K.identify(K.fromVisits(rope.diagram()))) === '3_1+', 'the rope on the bench at the start: six crossings, coming down to a trefoil'); }
}
part('');
console.log(bad ? bad + ' failed' : 'All good', 'in ' + ((performance.now() - begun) / 1000).toFixed(0) + ' s');
process.exit(bad ? 1 : 0);
