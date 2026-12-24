// Checks for Three shadows. Run: node builds/three-shadows/test.mjs
// Everything the page claims about shapes, counts and printing is proven here
// again, by a second method wherever there is one.
import { createRequire } from 'module';
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url), here = dirname(fileURLToPath(import.meta.url));
const Glyphs = require('./glyphs.js'), Solid = require('./solid.js'), Solver = require('./solver.js'), Levels = require('./levels.js');

let failed = 0, passed = 0;
function ok(name, good, note) { if (good) { passed++; console.log('ok    ' + name + (note ? '  (' + note + ')' : '')); } else { failed++; console.log('FAIL  ' + name + (note ? '  (' + note + ')' : '')); } }
const N = Glyphs.size, seconds = () => performance.now() / 1000;
const same = Solid.sameShadow, count = Solid.count;

// --- the order the walls are read in ----------------------------------------
// A word goes to the side, the front and then above: left, right, floor.
const spread = list => [0, 1, 2].map(i => list[Solid.READ.indexOf(i)]);
{
  const page = {}; new Function('window', readFileSync(join(here, 'stage.js'), 'utf8'))(page); const { camera, project } = page.Stage;
  const [az, el, open] = readFileSync(join(here, 'app.js'), 'utf8').match(/corner: \[([^\]]+)\]/)[1].split(',').map(Number), a = az * Math.PI / 180, e = el * Math.PI / 180;
  const cam = camera({ from: [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], up: [-Math.sin(a) * Math.sin(e), Math.cos(e), -Math.cos(a) * Math.sin(e)], lens: open, far: 50, at: [0, 0, 0] }, 1);
  // The middle of each wall of the room in carve.js: the front shadow lands on the back wall, the side shadow on the left one, the one from above on the floor.
  const spot = { front: project(cam, [0, 0, -13]), side: project(cam, [-13, 0, 0]), above: project(cam, [0, -13, 0]) }, names = ['front', 'side', 'above'], first = Solid.READ.map(i => names[i]);
  ok('from the corner, the three shadows of a word read left, right, floor', spot[first[0]][0] < spot[first[2]][0] && spot[first[2]][0] < spot[first[1]][0] && spot[first[2]][1] < Math.min(spot[first[0]][1], spot[first[1]][1]), first.join(', '));
}

// --- letters ---------------------------------------------------------------
const AZ = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'], all = [];
for (const set of ['medium', 'thick', 'pictures']) for (const k of Object.keys(Glyphs[set])) all.push({ name: k + ' ' + set, text: Glyphs[set][k], shape: Solid.parse(Glyphs[set][k]) });
ok('every letter, number and picture is a 10 by 10 grid', all.every(g => /^([#.]{10}\/){9}[#.]{10}$/.test(g.text)), all.length + ' shapes');
ok('letters and numbers exist in both thicknesses', [...AZ, ...'0123456789'].every(k => Glyphs.medium[k] && Glyphs.thick[k]));
ok('every shape touches all four sides of its square', all.every(g => { const s = g.shape; let t = 0, b = 0, l = 0, r = 0; for (let i = 0; i < N; i++) { t |= s[i]; b |= s[(N - 1) * N + i]; l |= s[i * N]; r |= s[i * N + N - 1]; } return t && b && l && r; }));
{ const seen = new Set(all.filter(g => !/pictures/.test(g.name)).map(g => g.text)); ok('no two letters look the same', seen.size === all.filter(g => !/pictures/.test(g.name)).length); }
{ const s = Solid.parse(Glyphs.medium.F); let q = s; for (let i = 0; i < 4; i++) q = Solid.turn(q, 1, false); const m = Solid.turn(Solid.turn(s, 0, true), 0, true); ok('four quarter turns, or two mirrors, bring a letter back', same(q, s) && same(m, s) && !same(Solid.turn(s, 1, false), s)); }

// --- shadows worked out a slow, independent way ----------------------------
// March along each light through the block, from the drawing alone.
function slowShadow(cells, n, which) {
  const out = new Uint8Array(n * n);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) for (let k = 0; k < n; k++) {
    const p = which === 'front' ? [c, n - 1 - r, k] : which === 'side' ? [k, n - 1 - r, n - 1 - c] : [c, k, r];
    if (cells[p[0] + n * (p[1] + n * p[2])]) out[r * n + c] = 1;
  }
  return out;
}
const SIDES = ['front', 'side', 'above'];
function throws(cells, want) { return SIDES.every((s, i) => same(slowShadow(cells, N, s), want[i])); }

// The page's verdict on three shapes, tested against what the biggest possible
// solid really throws. If any solid works, that one does, because a solid that
// spoils no shadow never holds a cell outside it.
function verdictIsRight(t) {
  const c = Solid.check(...t), whole = Solid.carve(...t), real = throws(whole, t);
  if (c.possible !== real || Solid.possible(...t) !== real) return false;
  return SIDES.every((s, i) => { const got = slowShadow(whole, N, s); for (let k = 0; k < N * N; k++) if ((t[i][k] && !got[k] ? 1 : 0) !== c.missing[s][k] || (got[k] && !t[i][k])) return false; return true; });
}
{
  const M = AZ.map(k => Solid.parse(Glyphs.medium[k])), T = AZ.map(k => Solid.parse(Glyphs.thick[k])), rnd = Solid.random(2026);
  let pairs = 0, wrong = 0; // every pair of letters on the walls, with several letters above
  for (let a = 0; a < 26; a++) for (let b = 0; b < 26; b++) for (let k = 0; k < 4; k++) { pairs++; if (!verdictIsRight([M[a], M[b], M[(a * 7 + b * 3 + k * 9) % 26]])) wrong++; }
  ok('all 676 letter pairs on the walls, four letters above each: verdict matches the real shadows', wrong === 0, pairs + ' triples');
  let n = 0; wrong = 0; const pool = all.map(g => g.shape);
  for (let i = 0; i < 4000; i++) { n++; const t = [0, 1, 2].map(() => Solid.turn(pool[Math.floor(rnd() * pool.length)], Math.floor(rnd() * 4), rnd() < 0.5)); if (!verdictIsRight(t)) wrong++; }
  ok('random triples of letters, numbers and pictures, turned and mirrored: verdict matches', wrong === 0, n + ' triples');
  n = 0; wrong = 0;
  for (let i = 0; i < 1500; i++) { n++; const d = 0.15 + rnd() * 0.8, t = [0, 1, 2].map(() => Uint8Array.from({ length: N * N }, () => rnd() < d ? 1 : 0)); if (!verdictIsRight(t)) wrong++; }
  ok('random drawings: verdict matches', wrong === 0, n + ' triples');
  const tally = L => { let k = 0; for (const a of L) for (const b of L) for (const c of L) if (Solid.possible(a, b, c)) k++; return k; };
  const m = tally(M), t = tally(T);
  ok('the numbers quoted on the page are right', m === Glyphs.facts.medium && t === Glyphs.facts.thick && 26 ** 3 === Glyphs.facts.triples, `${m} medium and ${t} thick of ${26 ** 3}`);
}
{
  // "Impossible" checked with no theory at all: on a 2-cell cube, try all 256 solids.
  let wrong = 0, impossible = 0; const every = Array.from({ length: 256 }, (_, m) => Uint8Array.from({ length: 8 }, (_, i) => m >> i & 1)), can = new Set(every.map(c => { const s = Solid.shadows(c); return SIDES.map(k => s[k].join('')).join(); }));
  for (let m = 1; m < 4096; m++) { const t = [0, 4, 8].map(k => Uint8Array.from({ length: 4 }, (_, i) => m >> (k + i) & 1)), real = can.has(t.map(s => s.join('')).join()); if (!real) impossible++; if (Solid.check(...t).total === 0 !== real) wrong++; }
  ok('2 by 2 by 2: possible exactly when one of all 256 solids does it', wrong === 0, impossible + ' of 4095 shadow sets are impossible');
}
{
  let wrong = 0, n = 0; const t = [...'TOY'].map(k => Solid.parse(Glyphs.medium[k])), c = Solid.check(...t);
  for (const s of SIDES) for (let k = 0; k < N * N; k++) { const w = t[SIDES.indexOf(s)]; if (!w[k]) continue; n++; const l = Solid.line(s, k, ...t); if (l.length !== N || l.every(q => q.cut) !== !!c.missing[s][k]) wrong++; }
  ok('"Show me why": a spot is red exactly when all ten cells on its line are cut away', wrong === 0 && c.total === 19, n + ' spots of T, O, Y');
}

// --- fixes -------------------------------------------------------------------
{
  const rnd = Solid.random(8), src = Object.fromEntries(AZ.map(k => [k, { medium: Solid.parse(Glyphs.medium[k]), thick: Solid.parse(Glyphs.thick[k]) }]));
  let tried = 0, offered = 0, bad = 0, withFix = 0, fillBad = 0, thickCan = 0, thickLate = 0;
  while (tried < 400) {
    const w = [0, 1, 2].map(() => AZ[Math.floor(rnd() * 26)]), slots = w.map(k => ({ ...src[k], weight: 'medium', quarters: 0, mirror: false })), t = slots.map(s => s.medium);
    if (Solid.possible(...t)) continue; tried++;
    const f = Solid.fixes(slots, 3); if (f.length) withFix++;
    for (const x of f) { offered++; const shapes = x.order.map((k, i) => Solid.turn(slots[k][x.picks[i].weight], x.picks[i].quarters, x.picks[i].mirror)); if (!throws(Solid.carve(...shapes), shapes)) bad++; }
    // The first change offered keeps the word as it was, whenever thicker letters alone can do it.
    const can = [1, 2, 3, 4, 5, 6, 7].some(m => { const g = slots.map((s, i) => m >> i & 1 ? s.thick : s.medium); return throws(Solid.carve(...g), g); });
    if (can) { thickCan++; if (!f.length || !f[0].moves.every(q => q.kind === 'thickness')) thickLate++; }
    const a = Solid.addSpots(...t), after = [a.front, a.side, a.above];
    if (!throws(Solid.carve(...after), after) || !t.every((s, i) => s.every((v, k) => !v || after[i][k])) || a.added.length !== after.reduce((n, s) => n + count(s), 0) - t.reduce((n, s) => n + count(s), 0)) fillBad++;
  }
  ok('every fix offered really works', bad === 0, `${offered} fixes for ${tried} impossible words, ${withFix} of them have one without filling in`);
  ok('filling in spots always works and only ever adds', fillBad === 0);
  ok('the first change offered leaves the letters where they are and the right way up, if thicker ones are enough', thickLate === 0 && thickCan > 50, `${thickCan} of ${tried} words`);
}

// --- the carving film ----------------------------------------------------------
{
  let bad = 0;
  for (const w of ['ABC', 'TOY', 'GEB', 'EGG']) for (const order of [undefined, Solid.READ]) {
    const t = [...w].map(k => Solid.parse(Glyphs.medium[k])), cuts = Solid.cuts(...t, order); let now = new Uint8Array(N ** 3).fill(1);
    for (const c of cuts) { for (const chunk of c.chunks) { if (Solid.pieces(chunk).sizes.length !== 1) bad++; for (let i = 0; i < now.length; i++) if (chunk[i]) { if (!now[i]) bad++; now[i] = 0; } } if (!same(now, c.after)) bad++; }
    if (!same(now, Solid.carve(...t)) || cuts.map(c => c.name).join() !== (order ? 'side,front,above' : 'front,side,above')) bad++;
  }
  ok('the falling pieces add up: block minus three cuts is the carved solid', bad === 0);
}

// --- the lightest block -----------------------------------------------------------
{
  const words = ['ABC', 'CUB', 'LOG', 'GEB', 'OWL', 'EGG', 'BOB', 'SEA'], rows = []; let bad = 0;
  const run = (name, t) => {
    const whole = Solid.carve(...t), one = Solid.onePiece(whole); if (!one) return; const low = Solid.floorFor(...t), h = Solid.whittle(one, 3); h.step(1500); const s = h.cells(), n = count(s);
    if (!throws(s, t) || Solid.pieces(s).sizes.length !== 1 || s.some((v, i) => v && !whole[i]) || n < low.best || n !== h.size) bad++;
    // Nothing left to take: each cell is needed for a shadow or to hold the rest together.
    let spare = 0; for (let i = 0; i < s.length; i++) if (s[i]) { s[i] = 0; if (throws(s, t) && Solid.pieces(s).sizes.length === 1) spare++; s[i] = 1; } if (spare) bad++;
    if (name) rows.push(`${name} ${count(whole)} to ${n}, floor ${low.best}`);
  };
  for (const w of words) run(w, [...w].map(k => Solid.parse(Glyphs.medium[k])));
  const rnd = Solid.random(77), letters = AZ.map(k => Solid.parse(Glyphs.medium[k])); let n = 0;
  while (n < 25) { const t = [0, 1, 2].map(() => letters[Math.floor(rnd() * 26)]); if (Solid.possible(...t)) { run('', t); n++; } }
  ok('the lightest block keeps all three shadows, is one piece, and has no cell to spare', bad === 0, rows.slice(0, 4).join('; ') + `; and ${n + 4} more`);
  const a = Solid.whittle(Solid.onePiece(Solid.carve(...[...'ABC'].map(k => letters[AZ.indexOf(k)]))), 6), b = Solid.whittle(Solid.onePiece(Solid.carve(...[...'ABC'].map(k => letters[AZ.indexOf(k)]))), 6); a.step(400); for (let i = 0; i < 40; i++) b.step(10); ok('whittling is repeatable', same(a.cells(), b.cells()));
}
{
  // The two floors, checked against the exact solver on small cubes.
  const rnd = Solid.random(12); let bad = 0, n = 0;
  while (n < 120) {
    const cells = Uint8Array.from({ length: 27 }, () => rnd() < 0.45 ? 1 : 0); if (!count(cells)) continue; const s = Solid.shadows(cells), t = [s.front, s.side, s.above], low = Solid.floorFor(...t), f = x => Solid.format(x);
    const p = { size: [3, 3, 3], front: f(t[0]), side: f(t[1]), above: f(t[2]) }, free = Solver.fewest(p), joined = Solver.fewest({ ...p, joined: true }); n++;
    if (free.fewest < low.layers || (joined.fewest && joined.fewest < low.best)) bad++;
    if (!!joined.fewest !== !!Solid.onePiece(Solid.carve(...t))) bad++;
  }
  ok('"no block could use fewer than" is never above the true fewest, and one-piece is possible exactly when claimed', bad === 0, n + ' small solids solved exactly');
}

// --- puzzles ------------------------------------------------------------------------
function brute(p) { // every subset of the allowed cells
  const pr = Solver.prepare(p), n = pr.cells.length, total = p.size[0] * p.size[1] * p.size[2]; if (n > 17) return null;
  let best = 99, ways = 0; const X = new Uint8Array(total);
  for (let m = 1; m < 1 << n; m++) { let c = 0; for (let v = m; v; v &= v - 1) c++; if (c > best) continue; X.fill(0); for (let i = 0; i < n; i++) if (m >> i & 1) X[pr.cells[i]] = 1; if (goodSlow(p, X)) { if (c < best) { best = c; ways = 0; } ways++; } }
  return { best: best === 99 ? null : best, ways };
}
// The rules of a puzzle, written a second time from the plain words.
function goodSlow(p, X) {
  const [w, h, d] = p.size, at = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < w && y < h && z < d && X[x + w * (y + h * z)];
  const lit = (rows, look) => rows === undefined || rows.split('/').every((r, j) => [...r].every((ch, i) => (ch === '#') === look(i, j)));
  const any = (n, f) => { for (let k = 0; k < n; k++) if (f(k)) return true; return false; };
  if (!lit(p.front, (i, j) => any(d, k => at(i, h - 1 - j, k)))) return false;
  if (!lit(p.side, (i, j) => any(w, k => at(k, h - 1 - j, d - 1 - i)))) return false;
  if (!lit(p.above, (i, j) => any(h, k => at(i, k, j)))) return false;
  const list = []; for (let z = 0; z < d; z++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y, z)) list.push([x, y, z]);
  if (p.falls && list.some(([x, y, z]) => y > 0 && !at(x, y - 1, z))) return false;
  if (p.joined) { const seen = new Set([list[0].join()]), st = [list[0]]; while (st.length) { const [x, y, z] = st.pop(); for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const q = [x + a, y + b, z + c]; if (at(...q) && !seen.has(q.join())) { seen.add(q.join()); st.push(q); } } } if (seen.size !== list.length) return false; }
  return true;
}
// Falling cubes, two or three shadows: a third method. Columns rest on the floor, so a
// solid is a map of heights. Give every wanted floor spot one cube, then raise columns until each
// row and each file reaches its height; one column can serve both when they match.
function fallsByMatching(p) {
  const [w, h, d] = p.size, F = p.front.split('/'), S = p.side && p.side.split('/'), A = p.above && p.above.split('/'); if (!S || !A) return null;
  const tall = (rows, i) => rows.reduce((n, r) => n + (r[i] === '#' ? 1 : 0), 0), fx = Array.from({ length: w }, (_, x) => tall(F, x)), sz = Array.from({ length: d }, (_, z) => tall(S, d - 1 - z));
  let base = 0, need = 0; for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) if (A[z][x] === '#') base++;
  for (const v of [...fx, ...sz]) need += Math.max(0, v - 1);
  let best = 0; // the most height that can be shared, over all ways to pair rows with files
  (function go(x, used, sum) { if (x === w) { best = Math.max(best, sum); return; } go(x + 1, used, sum); for (let z = 0; z < d; z++) if (!(used >> z & 1) && A[z][x] === '#' && fx[x] === sz[z] && fx[x] > 1) go(x + 1, used | 1 << z, sum + fx[x] - 1); })(0, 0, 0);
  return base + need - best;
}
{
  const L = Levels.levels; ok('there are at least 30 levels', L.length >= 30, L.length + ' levels in ' + Levels.groups.length + ' groups');
  let bad = [], slowest = 0, bruteN = 0, matchN = 0, waysN = 0; const t0 = seconds();
  for (const l of L) {
    const t = seconds(), f = Solver.fewest(l), took = seconds() - t; if (took > slowest) slowest = took;
    if (f.fewest !== l.fewest || (l.box !== undefined && l.box !== l.fewest)) bad.push(l.number + ' fewest');
    for (const a of l.answers) { const X = new Uint8Array(l.size[0] * l.size[1] * l.size[2]), cells = a.split(' ').map(Number); for (const i of cells) X[i] = 1; if (cells.length !== l.fewest || new Set(cells).size !== cells.length || !goodSlow(l, X) || !Solver.judge(l, X).solved) bad.push(l.number + ' answer'); }
    if (l.answers.length < Math.min(8, l.ways)) bad.push(l.number + ' answers');
    const b = brute(l); if (b) { bruteN++; if (b.best !== l.fewest || b.ways !== l.ways) bad.push(l.number + ' brute force'); }
    if (l.falls) { const m = fallsByMatching(l); if (m !== null) { matchN++; if (m !== l.fewest) bad.push(l.number + ' heights ' + m); } }
    if (l.ways < 1000) { waysN++; let n = 0; const r = Solver.search(l, l.fewest, () => ++n > 1000); if (n !== l.ways || !r.complete) bad.push(l.number + ' ways ' + n); }
  }
  ok('every level has an answer, and its fewest number is proven again from nothing', bad.length === 0, bad.join(', ') || `${L.length} levels in ${(seconds() - t0).toFixed(1)} s, slowest ${slowest.toFixed(1)} s`);
  ok('of those, brute force over every solid agrees', bruteN >= 12, bruteN + ' levels'); ok('of those, the separate method for stacked cubes agrees', matchN >= 8, matchN + ' levels'); ok('the number of ways is counted again', waysN > 30, waysN + ' levels');
  ok('nothing on a level is already solved, and no two levels are the same', L.every(l => l.fewest > 0) && new Set(L.map(l => JSON.stringify([l.size, l.front, l.side, l.above, l.falls, l.joined]))).size === L.length);
}
{
  // A word, or a name that lists three shapes, is read off the walls in the same order as in Carve.
  const seen = new Map(); let bad = [], words = 0, lists = 0;
  for (const l of Levels.levels) {
    const parts = /^[A-Z]{3}$/.test(l.name) ? [...l.name] : l.name.split(', ').map(s => s.toLowerCase()); if (parts.length !== 3) continue; if (/^[A-Z]{3}$/.test(l.name)) words++; else lists++;
    parts.forEach((p, i) => { const key = p.toLowerCase() + ' ' + l.size[0], look = [l.side, l.front, l.above][i]; if (seen.has(key) && seen.get(key) !== look) bad.push(`${l.name}: ${p}`); seen.set(key, look); });
  }
  ok('the names of the levels match their walls: the same letter or thing has the same shape everywhere', bad.length === 0 && words === 7 && lists >= 8 && new Set([...seen].map(([k, v]) => k.split(' ').pop() + v)).size === seen.size, bad.join('; ') || `${words} words and ${lists} lists, ${seen.size} shapes`);
}
{
  const rnd = Solid.random(99); let n = 0, wrong = 0;
  while (n < 260) {
    const size = [2 + Math.floor(rnd() * 2), 2 + Math.floor(rnd() * 2), 2 + Math.floor(rnd() * 2)], [w, h, d] = size, X = Uint8Array.from({ length: w * h * d }, () => rnd() < 0.42 ? 1 : 0), falls = rnd() < 0.4, joined = rnd() < 0.5;
    if (falls) for (let i = 0; i < X.length; i++) if (Math.floor(i / w) % h > 0 && !X[i - w]) X[i] = 0; if (!count(X)) continue;
    const s = Solver.shadowsOf(size, X), text = (a, c) => { const r = []; for (let i = 0; i < a.length; i += c) r.push([...a.slice(i, i + c)].map(v => v ? '#' : '.').join('')); return r.join('/'); };
    const p = { size, front: text(s.front, w), side: text(s.side, d), falls, joined }; if (rnd() < 0.8) p.above = text(s.above, w);
    const b = brute(p); if (!b) continue; n++; const f = Solver.fewest(p); let ways = 0; if (f.fewest) Solver.search(p, f.fewest, () => { ways++; return false; }); if (f.fewest !== b.best || ways !== b.ways) wrong++;
  }
  ok('the solver agrees with brute force on random small puzzles, in number and in ways', wrong === 0, n + ' puzzles');
  const full = Solver.fewest({ size: [3, 3, 3], front: '###/###/###', side: '###/###/###', above: '###/###/###' }), glued = Solver.fewest({ size: [3, 3, 3], front: '###/###/###', side: '###/###/###', above: '###/###/###', joined: true });
  ok('three full 3 by 3 squares: 9 cubes loose, 13 in one piece', full.fewest === 9 && glued.fewest === 13);
  const c = Solver.closest(Levels.levels[23], 16, [0, 21, 42, 63], 20000); ok('a hint keeps good cubes where they are', c && [0, 21, 42, 63].every(i => c[i]));
}

// --- the file for printing ------------------------------------------------------------
function readSTL(text) {
  const lines = text.trim().split('\n'), tris = []; if (!/^solid /.test(lines[0]) || !/^endsolid /.test(lines[lines.length - 1])) return null;
  for (let i = 1; i < lines.length - 1; i += 7) { const n = lines[i].split(' ').slice(2).map(Number), v = [2, 3, 4].map(k => { const p = lines[i + k].split(' '); return p[0] === 'vertex' ? p.slice(1).map(Number) : [NaN, NaN, NaN]; }); if (!/^facet normal/.test(lines[i]) || lines[i + 1] !== 'outer loop' || lines[i + 5] !== 'endloop' || lines[i + 6] !== 'endfacet') return null; tris.push({ n, v }); }
  return tris;
}
function closed(tris) { // every edge used once in each direction, volume, and normals that point outward
  const edges = new Map(); let volume = 0, normals = 0, flat = 0;
  for (const { n, v } of tris) {
    const k = v.map(p => p.join(' ')); for (let i = 0; i < 3; i++) { const e = k[i] + '|' + k[(i + 1) % 3]; edges.set(e, (edges.get(e) || 0) + 1); }
    const [a, b, c] = v, cross = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
    const len = Math.hypot(...cross); if (len < 1e-6) flat++; else if ((cross[0] * n[0] + cross[1] * n[1] + cross[2] * n[2]) / len < 0.99) normals++;
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  let loose = 0; for (const [e, n] of edges) { const [a, b] = e.split('|'); if (n !== 1 || edges.get(b + '|' + a) !== 1) loose++; }
  return { loose, volume, normals, flat };
}
{
  const rnd = Solid.random(5), jobs = [], pinched = new Uint8Array(1000), corner = new Uint8Array(1000), cube = new Uint8Array(1000).fill(1);
  for (const [x, y] of [[4, 4], [5, 5]]) pinched[x + 10 * (y + 10 * 4)] = 1; corner[444] = 1; corner[555] = 1; jobs.push(['a plain cube', cube, 5], ['two cells touching along an edge', pinched, 5], ['two cells touching at a corner', corner, 5]);
  const ring = new Uint8Array(1000); for (const [x, y, z] of [[4, 4, 4], [5, 5, 4], [4, 4, 5], [5, 4, 5], [5, 5, 5], [4, 4, 3], [4, 5, 3], [5, 5, 3]]) ring[x + 10 * (y + 10 * z)] = 1; jobs.push(['an edge pinched in the middle, joined at both ends', ring, 10]);
  for (const w of ['ABC', 'TOY', 'GEB', 'CUB', 'XYZ']) { const t = [...w].map(k => Solid.parse(Glyphs.medium[k])), whole = Solid.carve(...t); jobs.push([w, whole, 10]); const one = Solid.onePiece(whole); if (one && Solid.possible(...t)) { const h = Solid.whittle(one, 3); h.step(500); jobs.push([w + ' lightest', h.cells(), 3]); } }
  for (let i = 0; i < 12; i++) jobs.push(['noise', Uint8Array.from({ length: 1000 }, () => rnd() < 0.1 + i * 0.07 ? 1 : 0), 5]);
  let bad = [], tris = 0, worst = 0;
  for (const [name, cells, mm] of jobs) {
    const list = readSTL(Solid.stl(cells, mm)); if (!list) { bad.push(name + ' unreadable'); continue; } tris += list.length;
    const c = closed(list), want = count(cells) * mm ** 3, off = Math.abs(c.volume - want) / want; worst = Math.max(worst, off);
    // The hair of space only shaves; take the space away and the volume is exact.
    const m = Solid.mesh(cells, mm, 1e-7); let v = 0; for (let i = 0; i < m.tris.length; i += 3) { const [a, b, d] = [0, 1, 2].map(k => m.verts.slice(m.tris[i + k] * 3, m.tris[i + k] * 3 + 3)); v += (a[0] * (b[1] * d[2] - b[2] * d[1]) + a[1] * (b[2] * d[0] - b[0] * d[2]) + a[2] * (b[0] * d[1] - b[1] * d[0])) / 6; }
    if (Math.abs(v - want) / want > 1e-6 || c.volume > want * (1 + 1e-9)) bad.push(name + ' volume');
    if (c.loose || c.normals || c.flat || c.volume <= 0 || off > 0.06) bad.push(`${name}: ${c.loose} loose edges, ${c.normals} normals, ${c.flat} flat, volume ${c.volume.toFixed(1)} of ${want}`);
  }
  ok('STL: closed, every edge in exactly two triangles that agree on which way is out, right volume', bad.length === 0, bad.slice(0, 4).join('; ') || `${jobs.length} solids, ${tris} triangles, volume exact before the 0.15 mm hair of space where cells touch only at an edge, which shaves off ${(worst * 100).toFixed(1)}% at most`);
  const p = closed(readSTL(Solid.stl(cube, 5))); ok('STL: a plain cube comes out exact', Math.abs(p.volume - 125000) < 1e-6);
  const top = readSTL(Solid.stl(Solid.carve(...[...'ABC'].map(k => Solid.parse(Glyphs.medium[k]))), 5)).flatMap(t => t.v); ok('STL: stands upright, 5 cm tall, all in the positive corner', Math.max(...top.map(v => v[2])) === 50 && Math.min(...top.flat()) === 0);
}

// --- the page itself -----------------------------------------------------------------------
{
  const html = readFileSync(join(here, 'index.html'), 'utf8'), src = f => readFileSync(join(here, f), 'utf8'), code = ['app.js', 'carve.js', 'puzzle.js', 'stage.js', 'sound.js', 'solid.js', 'solver.js', 'levels.js', 'glyphs.js'].map(src).join('\n');
  const search = html.match(/<meta name="claude:search" content="([^"]+)">/);
  ok('the head is in the agreed order', /^<!DOCTYPE html>\s*<html lang="en">\s*<head>\s*<meta charset="utf-8">\s*<title>Three shadows<\/title>\s*<meta name="claude:search"[^>]*>\s*<meta name="viewport" content="width=device-width/.test(html) && search && search[1].length < 600, search && search[1].length + ' characters');
  ok('plain scripts only, no modules, no fetch, nothing the frame blocks', !/type="module"/.test(html) && !/\b(fetch|alert|confirm|prompt)\(|window\.(open|print)|clipboard\.read|\.download\b/.test(code));
  const words = src('carve.js').match(/const WORDS = '([^']+)'/)[1].split(' '), good = words.filter(w => { const t = spread([...w]).map(c => Solid.parse(Glyphs.medium[c])); return throws(Solid.carve(...t), t); });
  ok('Surprise me has plenty of words that work, and no word twice', good.length >= 40 && new Set(words).size === words.length, `${good.length} of ${words.length} words can be carved`);
  { const t = spread([...'ABC']).map(c => Solid.parse(Glyphs.medium[c])); ok('the page opens on A, B, C, and one block really throws all three', /spread\(\['A', 'B', 'C'\]\)/.test(src('carve.js')) && throws(Solid.carve(...t), t)); }
  { const list = [...html.matchAll(/data-look="([a-z]+)"/g)].map(m => m[1]).join(); ok('the look buttons stand in the order the walls are read', list === 'corner,side,front,above', list); }
  const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map(m => m[1])), used = [...code.matchAll(/\$\('([a-z-]+)'\)/g)].map(m => m[1]).filter(i => !['why-line'].includes(i)).concat(['mend', 'walk', 'lineup', 'banner', 'to-verdict']); ok('every element the code asks for exists', used.every(i => ids.has(i)), used.filter(i => !ids.has(i)).join());
}

console.log(`\n${passed} passed, ${failed} failed, ${seconds().toFixed(0)} s`);
process.exit(failed ? 1 : 0);
