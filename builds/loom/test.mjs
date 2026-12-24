/* Checks the loom's sums. Nothing here trusts the code it is testing: drawdowns,
   floats, layers and tartan counts are all worked out again in another way. */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const D = require('./draft.js'); globalThis.Draft = D;
const Library = require('./library.js'), Relax = require('./relax.js'), Words = require('./words.js'), Lessons = require('./lessons.js');

let checks = 0, part = ''; const bad = [], tally = {};
const ok = (c, m) => { checks++; tally[part] = (tally[part] || 0) + 1; if (!c && bad.length < 60) bad.push(`${part}: ${m}`); };
const same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: got ${JSON.stringify(a)}, wanted ${JSON.stringify(b)}`);
const mod = (a, n) => ((a % n) + n) % n, gcd = (a, b) => b ? gcd(b, a % b) : a;
let seed = 20261223; const rand = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }, int = n => Math.floor(rand() * n);

/* the slow, plain way to find what is on top: walk from the treadle to the shaft */
function onTop(d, e, p) {
  const shaft = d.threading[mod(e, d.threading.length)], pressed = d.treadling[mod(p, d.treadling.length)];
  for (let t = 0; t < d.treadles; t++) if (Math.floor(pressed / 2 ** t) % 2 === 1 && shaft > 0 && Math.floor(d.tieup[t] / 2 ** (shaft - 1)) % 2 === 1) return 1;
  return 0;
}
const picture = d => Array.from({ length: d.treadling.length }, (_, p) => d.threading.map((_, e) => onTop(d, e, p)));   // [row][warp]
const show = c => Array.from({ length: c.h }, (_, p) => Array.from({ length: c.w }, (_, e) => c.up[p * c.w + e] ? '#' : '.').join(''));
const fromRows = rows => ({ w: rows[0].length, h: rows.length, up: Uint8Array.from(rows.join('').split('').map(x => x === '#' ? 1 : 0)) });

/* floats by reading each thread three times round as a string */
function runsOf(bits) { // [{v, length, start}] round the repeat
  const s = bits.join(''), n = s.length; if (!s.includes('0') || !s.includes('1')) return [{ v: +s[0], length: Infinity, start: 0 }];
  return [...(s + s + s).matchAll(/0+|1+/g)].filter(m => m.index >= n && m.index < 2 * n).map(m => ({ v: +m[0][0], length: m[0].length, start: m.index - n }));
}
const col = (P, e) => P.map(r => r[mod(e, r.length)]), row = (P, p) => P[mod(p, P.length)];
const floatsOf = P => { const out = { warpFace: [], warpBack: [], weftFace: [], weftBack: [] }; for (let e = 0; e < P[0].length; e++) for (const r of runsOf(col(P, e))) (r.v ? out.warpFace : out.warpBack).push(r.length); for (const w of P) for (const r of runsOf(w)) (r.v ? out.weftBack : out.weftFace).push(r.length); return out; };
const kinds = a => [...new Set(a)].sort((x, y) => x - y);

/* ---------------------------------------------------------------- */
part = 'Drawdowns worked by hand';
{
  const mk = (th, tie, tr, shafts) => D.makeDraft({ shafts, treadles: tie.length, threading: th, tieup: tie, treadling: tr.map(t => 1 << (t - 1)), palette: ['#ffffff', '#000000'], warpColors: [0], weftColors: [1] });
  same(show(D.drawdown(mk([1, 2, 1, 2], [[1], [2]], [1, 2], 2))), ['#.#.', '.#.#'], 'plain weave');
  same(show(D.drawdown(mk([1, 2, 3, 4], [[1, 2], [2, 3], [3, 4], [4, 1]], [1, 2, 3, 4], 4))), ['##..', '.##.', '..##', '#..#'], 'two-and-two twill, row 1 first');
  same(show(D.drawdown(mk([1, 2, 3, 4, 3, 2], [[1, 2], [2, 3], [3, 4], [4, 1]], [1, 2, 3, 4], 4))), ['##...#', '.##.##', '..###.', '#..#..'], 'point threading');
  same(show(D.drawdown(mk([1, 1, 3, 2], [[1], [2, 3], [1, 3]], [3, 1, 2], 3))), ['###.', '##..', '..##'], 'three shafts, threads doubled in one place');
  const two = mk([1, 2, 3, 4], [[1], [2], [3], [4]], [1, 2], 4); two.treadling = [0b0101, 0b1010, 0, 0b1111];
  same(show(D.drawdown(two)), ['#.#.', '.#.#', '....', '####'], 'several treadles pressed together');
  for (let k = 0; k < 200; k++) {
    const shafts = 2 + int(15), treadles = 1 + int(16), w = 1 + int(20), h = 1 + int(20);
    const d = D.makeDraft({ shafts, treadles, threading: Array.from({ length: w }, () => 1 + int(shafts)), tieup: Array.from({ length: treadles }, () => int(2 ** shafts)), treadling: Array.from({ length: h }, () => int(2 ** treadles)), palette: ['#ffffff'], warpColors: [0], weftColors: [0] }), c = D.drawdown(d);
    ok(picture(d).every((r, p) => r.every((v, e) => v === c.up[p * c.w + e])), `random draft ${k}`);
  }
}

part = 'The back of the cloth';
{
  const f = fromRows(['##..', '.##.', '..#.']), b = D.reverseSide(f);
  same(show(b), ['##..', '#..#', '#.##'], 'worked by hand');           // each row read backwards, with over and under swapped
  for (const { id } of Library.BOOK) { const c = D.drawdown(Library.get(id)), r = D.reverseSide(c), rr = D.reverseSide(r); let good = r.w === c.w && r.h === c.h; for (let p = 0; p < c.h; p++) for (let e = 0; e < c.w; e++) if (r.up[p * c.w + e] === c.up[p * c.w + c.w - 1 - e]) good = false; ok(good, `${id}: mirror and complement`); ok(rr.up.every((v, i) => v === c.up[i]), `${id}: twice over is where you began`); }
}

part = 'Floats, by a second method';
{
  const compare = (c, m) => {
    const P = Array.from({ length: c.h }, (_, p) => Array.from({ length: c.w }, (_, e) => c.up[p * c.w + e])), F = D.floats(c), mine = [];
    for (let e = 0; e < c.w; e++) for (const r of runsOf(col(P, e))) mine.push(['warp', r.v ? 'face' : 'back', e, r.length === Infinity ? 0 : r.start, String(r.length)].join());
    for (let p = 0; p < c.h; p++) for (const r of runsOf(P[p])) mine.push(['weft', r.v ? 'back' : 'face', p, r.length === Infinity ? 0 : r.start, String(r.length)].join());
    const his = F.all.map(f => [f.kind, f.side, f.thread, f.start, String(f.length)].join()); ok(mine.sort().join('|') === his.sort().join('|'), m);
    const L = floatsOf(P); ok(F.longest === Math.max(...Object.values(L).flat()), m + ', longest');
  };
  for (const { id } of Library.BOOK) compare(D.drawdown(Library.get(id)), id);
  for (let k = 0; k < 300; k++) { const w = 1 + int(12), h = 1 + int(12); compare({ w, h, up: Uint8Array.from({ length: w * h }, () => rand() < 0.5 ? 1 : 0) }, `random ${k}`); }
}

part = 'Does it hold together?';
{
  /* brute force: it falls apart if some set of threads, not none and not all,
     lies wholly over all the rest */
  const brute = c => {
    const n = c.w + c.h; for (let S = 1; S < 2 ** n - 1; S++) {
      let over = true; for (let e = 0; e < c.w && over; e++) for (let p = 0; p < c.h; p++) { const a = S >> e & 1, b = S >> (c.w + p) & 1; if (a !== b && (a ? !c.up[p * c.w + e] : c.up[p * c.w + e])) { over = false; break; } }
      if (over) return false;
    } return true;
  };
  let hold = 0, fall = 0;
  for (let k = 0; k < 700; k++) {
    const w = k % 2 ? 4 + int(3) : 2 + int(5), h = k % 2 ? 4 + int(3) : 2 + int(5), dense = k % 2 ? 0.5 : 0.15 + rand() * 0.7, c = { w, h, up: Uint8Array.from({ length: w * h }, () => rand() < dense ? 1 : 0) }, truth = brute(c); truth ? hold++ : fall++;
    ok(D.clapham(c) === truth, `Clapham’s test, ${show(c).join(' ')}`); const L = D.layers(c); ok(L.holds === truth, `layers, ${show(c).join(' ')}`);
    const at = new Map(); L.groups.forEach((g, i) => { g.warp.forEach(e => at.set('w' + e, i)); g.weft.forEach(p => at.set('f' + p, i)); });
    let order = at.size === w + h; for (let e = 0; e < w; e++) for (let p = 0; p < h; p++) { const a = at.get('w' + e), b = at.get('f' + p); if (a < b && !c.up[p * w + e] || a > b && c.up[p * w + e]) order = false; } ok(order, 'layers are named from the top down');
  }
  ok(hold > 200 && fall > 200, `a fair mix was tried: ${hold} held, ${fall} fell apart`);
  for (const { id } of Library.BOOK) { const c = D.drawdown(Library.get(id)); ok(D.clapham(c) === (id !== 'double'), `${id} holds together as it should`); ok(D.layers(c).holds === D.clapham(c), `${id}: both tests agree`); }
}

/* ---------------------------------------------------------------- */
part = 'The pattern book';
const P = {}, G = {}; for (const { id } of Library.BOOK) { G[id] = Library.get(id); P[id] = picture(G[id]); }
const shiftOf = (a, b) => { const n = a.length, out = []; for (let k = 0; k < n; k++) if (a.every((v, e) => v === b[(e + k) % n])) out.push(k); return out; };
const per = (a, n) => a.every((v, i) => v === a[(i + n) % a.length]);
const cols = P => P[0].map((_, e) => col(P, e));
{
  ok(Library.BOOK.length >= 24, `${Library.BOOK.length} patterns`); ok(new Set(Library.BOOK.map(b => b.name)).size === Library.BOOK.length, 'every name is different');
  for (const b of Library.BOOK) {
    const d = G[b.id]; ok(b.text.length === 3 && b.text.every(t => t.length > 20 && t.length < 260), `${b.id}: three things to say`); ok(d.shafts <= 16 && d.treadles <= 16 && Math.max(...d.threading) <= d.shafts, `${b.id}: fits the loom`);
    ok(new Set(d.threading).size === d.shafts, `${b.id}: uses every shaft`); ok(d.treadling.reduce((m, t) => m | t, 0) === 2 ** d.treadles - 1, `${b.id}: uses every treadle`);
    ok([d.warpColors, d.warpThick].every(a => a.length === d.threading.length) && [d.weftColors, d.weftThick].every(a => a.length === d.treadling.length), `${b.id}: one colour and one thickness for each thread`);
  }
  const every = (Q, f) => Q.every((r, p) => r.every((v, e) => f(v, e, p)));
  const plain = Q => every(Q, (v, e, p) => v !== row(Q, p)[mod(e + 1, Q[0].length)] && v !== row(Q, p + 1)[e]);
  const twill = (Q, k) => Q.every((r, p) => r.every((v, e) => v === row(Q, p + 1)[mod(e + k, r.length)]));

  ok(plain(P.plain), 'plain weave: every neighbour does the opposite');
  { const Q = P.basket, F = floatsOf(Q); ok(Object.values(F).every(a => kinds(a).join() === '2'), 'basket weave: every float is two'); ok(plain(Q.filter((_, p) => p % 2 === 0).map(r => r.filter((_, e) => e % 2 === 0))), 'basket weave: plain weave with threads in pairs'); }
  { // rep: in each thick row the raised warp threads of a block share one colour, and the next block shows the other
    const d = G.rep, W = d.threading.length; let good = true, both = new Set(); d.treadling.forEach((_, p) => { if (d.weftThick[p] < 1) return; for (let b = 0; b < W; b += 12) { const seen = new Set(); for (let e = b; e < b + 12; e++) if (P.rep[p][e]) seen.add(d.warpColors[e]); if (seen.size !== 1) good = false; both.add(`${[...seen][0]}${(b / 12) % 2}`); } });
    ok(good, 'rep: one colour shows in each block'); ok(both.size === 4, 'rep: the blocks change colours'); ok(d.set.warpWide > 1.5, 'rep: warp set close'); ok(d.weftThick.some((t, p) => t < 1 && d.weftThick[(p + 1) % d.weftThick.length] > 1), 'rep: thick and thin rows'); }
  { const d = G.krokbragd, Q = P.krokbragd; same(d.threading.slice(0, 4), [1, 2, 3, 2], 'krokbragd: point threading on three shafts'); let good = true; for (let p = 0; p < Q.length; p += 3) for (let e = 0; e < Q[0].length; e++) if (Q[p][e] + Q[p + 1][e] + Q[p + 2][e] !== 2) good = false; ok(good, 'krokbragd: three rows make one full cover of weft'); ok(d.set.rowGap < 0.4, 'krokbragd: rows beaten close'); }
  { const Q = P.twill; ok(twill(Q, 1), 'twill: each row is the last one moved along by one'); ok(Object.values(floatsOf(Q)).every(a => kinds(a).join() === '2'), 'twill: over two, under two'); }
  { const Q = P.denim, F = floatsOf(Q); ok(twill(Q, 1) || twill(Q, -1), 'denim: a true twill'); same([kinds(F.warpFace), kinds(F.warpBack)], [[3], [1]], 'denim: warp over three, under one'); ok(G.denim.palette[0] !== G.denim.palette[1] && new Set(G.denim.warpColors).size === 1, 'denim: dyed warp, pale weft'); }
  { const Q = P.broken, F = floatsOf(Q), s = [0, 1, 2, 3].map(p => shiftOf(Q[p], Q[p + 1])[0] % 4); same(kinds(F.warpFace), [3], 'broken twill: warp over three'); ok(!twill(Q, 1) && !twill(Q, -1) && s.includes(1) && (s.includes(2) || s.includes(3)), `broken twill: the line is broken (${s})`); }
  { const Q = P.herringbone, dirs = Q[0].map((_, e) => { const a = col(Q, e), b = col(Q, e + 1), n = a.length; return a.every((v, p) => v === b[(p + 1) % n]) ? '/' : a.every((v, p) => v === b[mod(p - 1, n)]) ? '\\' : a.every((v, p) => v !== b[p]) ? '|' : '?'; }).join('');
    ok(/^\/{7}\|\\{7}\|$/.test(dirs), `herringbone: seven steps one way, a clean break, seven the other (${dirs})`); ok(Object.values(floatsOf(Q)).every(a => Math.max(...a) <= 2), 'herringbone: no float longer than two at the turn'); }
  { const t = G.point.threading, peak = t.map((s, i) => s > t[mod(i - 1, t.length)] !== t[mod(i + 1, t.length)] > s && s !== t[mod(i - 1, t.length)]).filter(Boolean).length; ok(peak >= 4 && t.every((s, i) => [1, 3].includes(mod(t[(i + 1) % t.length] - s, 4))), 'point twill: the threading turns on single threads'); ok(floatsOf(P.point).weftFace.includes(3) && Math.max(...Object.values(floatsOf(P.point)).flat()) === 3, 'point twill: floats of three where it turns'); }
  const mirrorAt = Q => { const C = cols(Q), n = C.length; return C.map((_, c) => c).filter(c => C.every((_, k) => C[mod(c + k, n)].join() === C[mod(c - k, n)].join())); };
  for (const id of ['rosepath', 'gooseeye', 'diamond8']) { const Q = P[id], Qt = cols(Q); ok(mirrorAt(Q).length >= 2 && mirrorAt(Qt).length >= 2, `${id}: the same both ways about its centre lines`); same(G[id].threading.map(s => 1 << (s - 1)), G[id].treadling, `${id}: treadled as threaded`); }
  same(G.rosepath.threading.slice(0, 8), [1, 2, 3, 4, 1, 4, 3, 2], 'rosepath threading'); same(G.gooseeye.threading.slice(0, 14).length, 14, 'goose eye repeat'); ok(per(G.gooseeye.threading, 14) && !per(G.gooseeye.threading, 7), 'goose eye repeats after fourteen threads'); ok(G.diamond8.shafts === 8, 'eight shafts');

  { // colours decide these four
    const seen = (id, e, p) => { const d = G[id]; return onTop(d, e, p) ? d.warpColors[mod(e, d.warpColors.length)] : d.weftColors[mod(p, d.weftColors.length)]; };
    const face = [], n = 8; for (let p = 7; p >= 0; p--) face.push(Array.from({ length: 8 }, (_, e) => seen('houndstooth', e, p) ? '#' : '.').join(''));
    same(face, ['#..#....', '..##....', '.##.....', '##......', '####.##.', '######..', '#####..#', '####..##'], 'houndstooth, worked out by hand');
    let dark = 0; for (const r of face) for (const c of r) if (c === '#') dark++; ok(dark === 32, `houndstooth: half dark, half light (${dark} of 64)`);
    // the solid square and its four teeth: 4 by 4 dark, and twill steps in the mixed squares
    let solid = 0, clear = 0; for (let y = 0; y < 8; y += 4) for (let x = 0; x < 8; x += 4) { let k = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) k += seen('houndstooth', x + i, y + j); if (k === 16) solid++; else if (k === 0) clear++; else ok(k === 8, 'houndstooth: mixed squares are half and half'); } ok(solid === 1 && clear === 1, 'houndstooth: one solid square, one clear square, two mixed');
    const counts = a => { const r = []; a.forEach((v, i) => i && v === a[i - 1] ? r[r.length - 1]++ : r.push(1)); return r; };
    ok(counts(G.houndstooth.warpColors).every(x => x === 4) && counts(G.houndstooth.weftColors).every(x => x === 4), 'houndstooth: four and four'); ok(counts(G.shepherd.warpColors).every(x => x === 6) && new Set(G.shepherd.warpColors).size === 2, 'shepherd’s check: six and six'); ok(new Set(G.gunclub.warpColors).size === 3, 'gun club: three colours');
    ok(kinds(counts(G.glen.warpColors)).join() === '2,4', 'Prince of Wales: fours and twos'); for (const id of ['houndstooth', 'shepherd', 'gunclub', 'glen']) { ok(twill(P[id], 1), `${id}: on a two-and-two twill`); same(G[id].warpColors, G[id].weftColors, `${id}: the same colours both ways`); }
    // log cabin: upright lines in one block, level lines in the next
    ok(plain(P.logcabin), 'log cabin: plain weave'); const dir = (x, y) => { let up = 0, along = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const v = seen('logcabin', x + i, y + j); if (v === seen('logcabin', x + i, y + j + 1)) up++; if (v === seen('logcabin', x + i + 1, y + j)) along++; } return up === 16 && along === 0 ? '|' : along === 16 && up === 0 ? '-' : '?'; };
    const all = new Set(); for (let x = 1; x < 32; x += 16) for (const y of [1, 17]) all.add(dir(x, y)); const half = dir(1, 1), other = [2, 4, 6, 8, 10, 12, 16, 18].map(k => dir(1 + k, 1)); ok(half !== '?' && other.some(o => o !== '?' && o !== half), 'log cabin: lines turn at the edge of a block');
    const alt = a => a.every((v, i) => v !== a[(i + 1) % a.length]); ok(alt(G.shadow.warpColors) && alt(G.shadow.weftColors), 'shadow weave: dark and light take turns both ways'); ok(Math.max(...Object.values(floatsOf(P.shadow)).flat()) <= 2 && floatsOf(P.shadow).warpFace.includes(1), 'shadow weave: nearly plain, no float over two');
  }
  { // tartans, counted afresh from the published setts
    const expand = s => { const x = s.split(' ').map(q => [q.replace(/[/\d]/g, ''), +q.replace(/\D/g, '')]), out = []; for (const [c, n] of x) for (let i = 0; i < n; i++) out.push(c); for (const [c, n] of x.slice(1, -1).reverse()) for (let i = 0; i < n; i++) out.push(c); return out; };
    const S = { blackwatch: ['DB/22 K2 DB2 K2 DB2 K16 G16 K2 G16 K16 DB16 K2 DB/2', 208], stewart: ['R/72 B8 K12 Y4 K4 W4 K4 G16 R8 K4 R4 W/4', 212] };
    const look = { R: ([r, g, b]) => r > 120 && r > 2.5 * g && r > 2.5 * b, B: ([r, g, b]) => b > r && b > g, DB: ([r, g, b]) => b > r && b > g, K: c => Math.max(...c) < 60, Y: ([r, g, b]) => r > 150 && g > 120 && b < 100, W: c => Math.min(...c) > 180, G: ([r, g, b]) => g > r && g > b };
    for (const id in S) { const [sett, n] = S[id], L = expand(sett), d = G[id]; ok(L.length === n && d.threading.length === n && d.treadling.length === n, `${id}: ${n} threads each way`); const m = new Map(); let good = true; for (const a of [d.warpColors, d.weftColors]) L.forEach((c, i) => { if (!m.has(c)) m.set(c, a[i]); if (m.get(c) !== a[i]) good = false; }); ok(good && new Set(m.values()).size === m.size, `${id}: the sett is right in warp and weft`); for (const [c, i] of m) ok(look[c](D.hexToRgb(d.palette[i])), `${id}: ${c} is the right colour, ${d.palette[i]}`); ok(twill(P[id], 1), `${id}: two-and-two twill`); }
  }
  for (const [id, n] of [['satin5', 5], ['satin8', 8]]) {
    const Q = P[id].slice(0, n).map(r => r.slice(0, n)), under = Q.map(r => r.map((v, e) => v ? -1 : e).filter(e => e >= 0)); ok(under.every(u => u.length === 1) && new Set(under.map(u => u[0])).size === n, `${id}: one crossing for each thread`);
    const step = mod(under[1][0] - under[0][0], n); ok(under.every((u, p) => mod(under[(p + 1) % n][0] - u[0], n) === step), `${id}: always the same step`); ok(step > 1 && step < n - 1 && gcd(step, n) === 1, `${id}: step ${step} is a legal one`);
    let touch = false; for (let p = 0; p < n; p++) for (let e = 0; e < n; e++) if (!Q[p][e]) for (const [i, j] of [[1, 0], [0, 1], [1, 1], [1, -1]]) if (!Q[mod(p + i, n)][mod(e + j, n)]) touch = true; ok(!touch, `${id}: no two crossings touch, even at a corner`); same(kinds(floatsOf(P[id]).warpFace), [n - 1], `${id}: over ${n - 1}`); }
  { const share = (Q, x, y, n) => { let k = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) k += Q[y + j][x + i]; return k / n / n; }, blocks = (Q, n) => { const s = new Set(); for (let y = 0; y < Q.length; y += n) for (let x = 0; x < Q[0].length; x += n) s.add(share(Q, x, y, n)); return [...s].sort(); };
    same(blocks(P.damask, 5), [0.2, 0.8], 'damask: warp satin and weft satin squares'); ok(G.damask.palette[G.damask.warpColors[0]] === G.damask.palette[G.damask.weftColors[0]], 'damask: one colour'); ok(Math.max(...Object.values(floatsOf(P.damask)).flat()) <= 5, 'damask: floats stay short where squares meet'); same(blocks(P.twillblocks, 4), [0.25, 0.75], 'twill blocks: three-and-one against one-and-three'); }
  { // waffle: floats step down by two from the wall of the cell to its middle
    const longest = a => Math.max(0, ...runsOf(a).filter(r => r.v).map(r => r.length)), under = a => Math.max(0, ...runsOf(a).filter(r => !r.v).map(r => r.length)); const W = cols(P.waffle).slice(0, 10).map(longest), F = P.waffle.slice(0, 10).map(under);
    const steps = a => { const top = a.indexOf(Math.max(...a)); return [0, 1, 2, 3, 4, 5].map(k => a[(top + k) % 10]); }; same(steps(W), [7, 5, 3, 1, 1, 1].map((v, i) => [7, 5, 3, 1][i] ?? steps(W)[i]), 'waffle: warp floats 7, 5, 3, 1'); same(steps(F).slice(0, 4), [9, 7, 5, 3], 'waffle: weft floats 9, 7, 5, 3'); }
  { const F = floatsOf(P.huck); ok(Math.max(...F.weftFace) === 5 && Math.max(...F.warpFace) === 5, 'huck: floats of five, warp and weft side by side'); let a = 0, b = 0, c = 0; for (let y = 0; y < 20; y += 5) for (let x = 0; x < 20; x += 5) { const U = Array.from({ length: 5 }, (_, j) => P.huck[y + j].slice(x, x + 5).join('')); if (U.filter(r => r === '00000').length === 2) a++; else if (U.filter(r => r === '11111').length === 2) b++; else c++; } ok(a === 8 && b === 8 && c === 0, `huck: weft blocks and warp blocks take turns (${a}, ${b}, ${c})`); }
  { const Q = P.mockleno; let good = true; for (let y = 0; y < 18; y += 3) for (let x = 0; x < 18; x += 3) { const mid = Q[y + 1].slice(x, x + 3); if (new Set(mid).size !== 1 || Q[y][x] !== Q[y][x + 2] || Q[y][x] === Q[y][x + 1]) good = false; if (x && Q[y + 1][x] === Q[y + 1][x - 1]) good = false; } ok(good, 'mock leno: threads work in threes and part between'); }
  { const Q = P.mso, block = (x, y) => { const R = Array.from({ length: 16 }, (_, j) => Q[y + j].slice(x, x + 16)); return R.every(r => r.every((v, i) => i === 0 || v !== r[i - 1])) ? 'plain' : R.every(r => /^(0000|1111)+$/.test(r.join(''))) ? 'float' : '?'; }; same([block(0, 0), block(16, 0), block(0, 16), block(16, 16)].sort(), ['float', 'float', 'plain', 'plain'], 'M’s and O’s: two plain blocks, two floating blocks'); ok(block(0, 0) !== block(16, 0) && block(0, 0) !== block(0, 16), 'M’s and O’s: they swap'); }
  { const d = G.honeycomb; let good = 0; d.weftThick.forEach((t, p) => { const r = P.honeycomb[p]; const left = new Set(r.slice(0, 8)).size, right = new Set(r.slice(8)).size; if (t > 1) { if (left !== 2 || right !== 2) good = -99; } else if (left + right === 3) good++; else good = -99; }); ok(good === 16, 'honeycomb: thick rows weave right across, fine rows weave one square and float behind the other'); }
  { const F = floatsOf(P.bedford); ok(Math.max(...F.weftFace) <= 2 && Math.max(...F.weftBack) === 11, 'Bedford cord: every long float is on the back'); ok(per(cols(P.bedford)[0], 2), 'Bedford cord: plain threads between the cords'); }
  { const d = G.summerwinter, F = floatsOf(P.summerwinter); ok(d.threading.every((s, e) => e % 2 ? s > 2 : s === (e % 4 ? 2 : 1)), 'summer and winter: a tie-down thread at every other place, 1 and 2 in turn'); ok(Math.max(...Object.values(F).flat()) === 3, 'summer and winter: no float over three'); let good = true; d.treadling.forEach((_, p) => { if (p % 2) { const r = P.summerwinter[p]; if (!r.every((v, e) => v !== r[(e + 1) % r.length])) good = false; } }); ok(good, 'summer and winter: a plain row after each pattern row'); }
  { const d = G.honeysuckle; same(d.threading.join(''), '43214343232121212323434123', 'honeysuckle: the 26-thread threading'); for (const id of ['honeysuckle', 'monksbelt']) { const e = G[id]; ok(e.threading.every((s, i) => (s + e.threading[(i + 1) % e.threading.length]) % 2 === 1), `${id}: odd and even shafts take turns`); let good = true, tab = 0; e.treadling.forEach((_, p) => { if (e.weftThick[p] < 1) { tab++; const r = P[id][p]; if (!r.every((v, i) => v !== r[(i + 1) % r.length])) good = false; } }); ok(good && tab === e.treadling.length / 2, `${id}: a plain row after each pattern row`); }
    ok(Math.max(...floatsOf(P.honeysuckle).weftFace) <= 7, 'honeysuckle: floats kept short'); const pat = P.monksbelt.filter((_, p) => G.monksbelt.weftThick[p] > 1).map(r => r.join('')), flip = s => s.replace(/[01]/g, c => 1 - c), diff = [...new Set(pat)]; ok(diff.length === 2 && flip(diff[0]) === diff[1], 'monk’s belt: two blocks that are exact opposites'); }
  { const d = G.double, L = D.layers(D.drawdown(d)); ok(L.groups.length === 2, 'double weave: two layers'); for (const g of L.groups) { const Q = g.weft.map(p => g.warp.map(e => P.double[p][e])); ok(plain(Q), 'double weave: each layer is plain weave'); ok(new Set(g.warp.map(e => d.palette[d.warpColors[e]]).concat(g.weft.map(p => d.palette[d.weftColors[p]]))).size === 1, 'double weave: each layer is one colour'); }
    const q = G.doublesquares; let solid = 0; for (let y = 0; y < 32; y += 16) for (let x = 0; x < 32; x += 16) { // the threads that come on top in a square are all of one colour
        const top = new Set(); for (const c of [0, 1]) { let over = 0, n = 0; for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) if (q.warpColors[x + i] === c && q.weftColors[y + j] !== c) { n++; over += P.doublesquares[y + j][x + i]; } if (over === n) top.add(c); else if (over !== 0) top.add('?'); } if (top.size === 1 && !top.has('?')) solid++; } ok(solid === 4, `double weave squares: one cloth lies wholly over the other in each square (${solid})`); ok(D.clapham(D.drawdown(q)), 'double weave squares: joined where they change places'); }
}

/* ---------------------------------------------------------------- */
part = 'WIF text';
{
  const keep = d => ({ s: d.shafts, t: d.treadles, th: d.threading, ti: d.tieup, tr: d.treadling, w: d.warpColors.map(i => d.palette[i].toLowerCase()), f: d.weftColors.map(i => d.palette[i].toLowerCase()), n: d.name });
  for (const { id } of Library.BOOK) { const d = G[id], r = D.fromWIF(D.toWIF(d)); ok(r.draft, `${id}: reads back`); same(keep(r.draft), keep(d), `${id}: nothing lost`); ok(Math.abs(r.draft.perCm - d.perCm) < 0.02 && Math.abs(r.draft.set.rowGap - d.set.rowGap) < 0.03 && Math.abs(r.draft.set.warpWide - d.set.warpWide) < 0.03 && Math.abs(r.draft.set.weftWide - d.set.weftWide) < 0.03, `${id}: spacing kept`); const k = Math.max(...d.weftThick) / Math.min(...d.weftThick), k2 = Math.max(...r.draft.weftThick) / Math.min(...r.draft.weftThick); ok(Math.abs(k - k2) < 0.08 * k, `${id}: thick and thin rows kept`); }
  const show2 = t => { const r = D.fromWIF(t); return r.draft ? show(D.drawdown(r.draft)) : r.problem; }, twill = ['##..', '.##.', '..##', '#..#'];
  const base = '[WIF]\nVersion=1.1\n[WEAVING]\nShafts=4\nTreadles=4\nRising Shed=yes\n[WARP]\nThreads=4\n[WEFT]\nThreads=4\n[THREADING]\n1=1\n2=2\n3=3\n4=4\n[TIEUP]\n1=1,2\n2=2,3\n3=3,4\n4=1,4\n[TREADLING]\n1=1\n2=2\n3=3\n4=4\n';
  same(show2(base), twill, 'a small file'); same(show2(base.replace(/\n/g, '\r\n').toUpperCase()), twill, 'capitals and Windows line ends'); same(show2('\uFEFF' + base.replace(/=/g, ' = ').replace('[TIEUP]', '; a note\n\n[ Tie-Up ]')), twill, 'spaces, notes and a dash');
  const parts = base.split(/(?=\[)/); same(show2([parts[0], ...parts.slice(1).reverse()].join('')), twill, 'parts in another order');
  same(show2(base.replace('Rising Shed=yes', 'Rising Shed=no')), twill.map(r => r.replace(/[#.]/g, c => c === '#' ? '.' : '#')), 'treadles that lower the shafts');
  const plan = base.replace(/\[TIEUP\][^]*$/, '[LIFTPLAN]\n1=1,2\n2=2,3\n3=3,4\n4=4,1\n'); same(show2(plan), twill, 'a lift plan'); ok(D.fromWIF(plan).notes.length > 0, 'and it says so');
  const c = D.fromWIF(base + '[COLOR PALETTE]\nEntries=2\nRange=0,999\n[COLOR TABLE]\n1=999,0,0\n2=0,0,999\n[WARP COLORS]\n1=1\n2=2\n').draft; same([c.palette[c.warpColors[0]], c.palette[c.warpColors[1]]], ['#ff0000', '#0000ff'], 'colours out of 999');
  for (const [t, m] of [['', 'nothing'], ['dear weaver', 'a letter'], ['[WIF]\nVersion=1.1\n[THREADING]\n', 'no threading'], [base.replace(/\[TIEUP\][^]*?(?=\[TREAD)/, ''), 'no tie-up'], [base.replace(/\[TREADLING\][^]*$/, ''), 'no treadling'], [base.replace('4=4\n[TIEUP]', '4=24\n[TIEUP]').replace('Shafts=4', 'Shafts=24'), '24 shafts'], ['\u0000\u0001\u0002[[[===\n=\n[', 'rubbish']]) { const r = D.fromWIF(t); ok(r.problem && /^[A-Z].*\.$/.test(r.problem) && r.problem.length > 20 && !r.draft, `${m}: a kind refusal, got ${JSON.stringify(r).slice(0, 90)}`); }
  for (let k = 0; k < 400; k++) { const a = base.split(''); for (let i = 0; i < 12; i++) a.splice(int(a.length), int(3), String.fromCharCode(32 + int(90))); let r = null; try { r = D.fromWIF(a.join('')); } catch (e) { r = { crash: e.message }; } ok(r && !r.crash && (r.problem || r.draft && r.draft.shafts <= 16 && D.drawdown(r.draft).up.length === r.draft.threading.length * r.draft.treadling.length), `a damaged file never stops it: ${r && r.crash}`); }
}

part = 'Weaving a word';
{
  const five = 'HELLO LOOM WEAVE WOOL ILLINOIS I MMXXVI TWILL 2026 HI! ZEBRA'.split(' ');
  for (const word of five) for (const way of ['across', 'along']) {
    const r = Words.weaveWord(word, { way }); if (!r.ok) { ok(r.problem && r.shaftsNeeded > 16, `${word} ${way}: ${r.problem}`); continue; }
    const d = r.draft; ok(d.shafts === r.shaftsNeeded && Math.max(...d.threading) <= d.shafts && d.shafts <= 16, `${word} ${way}: ${r.shaftsNeeded} shafts, as claimed`); ok(d.treadles <= 16, `${word} ${way}: treadles`);
    const Q = picture(d), F = floatsOf(Q); ok(Math.max(...Object.values(F).flat()) <= 3 && r.longest <= 3, `${word} ${way}: no float over three`); ok(D.clapham(D.drawdown(d)), `${word} ${way}: holds together`);
    // read the word off the cloth: pattern thread over three of every four warp threads, against one of four
    const dark = d.weftColors.map(i => i === d.weftColors[0]), W = Q[0].length / 4, H = Q.length / 6; let good = Number.isInteger(W) && Number.isInteger(H) && H === r.bitmap.length + r.bitmap.length % 2;
    for (let y = 0; y < r.bitmap.length && good; y++) for (let x = 0; x < W; x++) for (let p = 0; p < 6; p++) { const rowNo = (H - 1 - y) * 6 + p; if (!dark[rowNo]) continue; let over = 0; for (let e = x * 4; e < x * 4 + 4; e++) over += 1 - Q[rowNo][e]; if (over !== (r.bitmap[y][x] ? 3 : 1)) good = false; }
    ok(good, `${word} ${way}: the cloth really shows the word`);
    const cols = new Set(r.bitmap[0].map((_, x) => r.bitmap.map(l => l[x]).join(''))); ok(cols.size === r.columns && r.shaftsNeeded === cols.size + 2, `${word} ${way}: shafts counted honestly`);
  }
  const L = Words.letters('LOOM', 'tall').rows.map(r => r.map(v => v ? '#' : '.').join('')); same(L[0], '#.....###...###..#...#', 'the top of LOOM');
  for (const k in Words.PICTURES) { const r = Words.weaveBitmap(Words.picture(k)); ok(r.ok && r.shaftsNeeded <= 16 && r.longest <= 3, `${k} can be woven`); }
  const no = Words.weaveWord('LOOM', { shafts: 6 }); ok(!no.ok && /shafts/.test(no.problem) && no.shaftsNeeded > 6, 'says how many shafts are missing'); ok(!Words.weaveWord('', {}).ok && !Words.weaveWord('é', {}).ok && /É/.test(Words.weaveWord('é', {}).problem), 'refuses what it has no letters for');
  const far = Words.weaveBitmap(Array.from({ length: 16 }, (_, y) => Array.from({ length: 16 }, (_, x) => x === y ? 1 : 0))); ok(!far.ok && /18 shafts/.test(far.problem), 'a picture with 16 different columns needs 18 shafts, and is refused'); ok(!Words.weaveBitmap([[0, 0], [0, 0]]).ok, 'an empty picture is refused');
}

part = 'Changing a draft';
{
  const d = G.twill, set = (k, i, v) => { const c = D.cloneDraft(d); c[k][i] = v; return c; }, W = d.threading.length, H = d.treadling.length;
  const a = D.changedCells(d, set('threading', 3, 1)); ok(a.crossings > 0 && a.cells.every(i => i % W === 3), 'one warp thread: changes stay on that thread'); const b = D.changedCells(d, set('treadling', 5, 8)); ok(b.crossings > 0 && b.cells.every(i => Math.floor(i / W) === 5), 'one row: changes stay in that row');
  const c = D.changedCells(d, set('tieup', 1, d.tieup[1] ^ 1)); same(c.cells, [...Array(W * H).keys()].filter(i => d.threading[i % W] === 1 && d.treadling[Math.floor(i / W)] === 2), 'one tie: it changes exactly where that treadle meets that shaft');
  same(D.editPart(d, 'threading', 'repeat').threading, d.threading.concat(d.threading), 'repeat'); same(D.editPart(D.editPart(d, 'threading', 'left'), 'threading', 'right').threading, d.threading, 'shift left then right'); same(D.mirrored([1, 2, 3, 4]), [1, 2, 3, 4, 3, 2], 'mirror turns on one thread');
  const s = D.editPart(d, 'tieup', 'swap'), x = picture(d), y = picture(s); ok(x.every((r, p) => r.every((v, e) => v !== y[p][e])), 'lifting the others gives the other face');
  const H2 = D.History(d); H2.push(s); ok(H2.undo() === d && H2.redo() === s && !H2.redo(), 'undo and redo'); ok(D.setShafts(d, 3).problem && D.setTreadles(d, 2).problem && D.setShafts(d, 8).draft.shafts === 8, 'cannot take away a shaft in use');
}

part = 'Yarn';
{
  const d = D.makeDraft({ shafts: 2, treadles: 2, threading: [1, 2], tieup: [1, 2], treadling: [1, 2], palette: ['#ffffff', '#000000'], warpColors: [0], weftColors: [1], perCm: 10 });
  const y = D.yarnPlan(d, { width: 50, length: 100, shrink: 0, waste: 50, pieces: 1 }); same([y.ends, y.rows, Math.round(y.warp), Math.round(y.weft)], [500, 1000, 750, 520], '50 by 100 cm at 10 to the centimetre, by hand');
  const z = D.yarnPlan(d, { width: 45, length: 90, shrink: 0.1, waste: 50, pieces: 1 }); same([z.ends, z.rows], [500, 1000], 'a tenth is lost in the wash');
  for (const { id } of Library.BOOK) { const p = D.yarnPlan(G[id], { width: 40, length: 180, shrink: 0.1, waste: 60, pieces: 1 }), sum = p.byColour.reduce((s, c) => s + c.warp + c.weft, 0); ok(Math.abs(sum - p.total) < 1e-6 * p.total, `${id}: colours add up`); }
}

part = 'How the threads settle';
{
  const up = r => { const c = fromRows(r); return { w: c.w, h: c.h, up: c.up }; }, one = n => Array(n).fill(1), go = (id, wash) => { const c = D.drawdown(G[id]), r = Relax.structureRepeat(c, G[id].warpThick, G[id].weftThick), u = new Uint8Array(r.sw * r.sh); for (let p = 0; p < r.sh; p++) for (let e = 0; e < r.sw; e++) u[p * r.sw + e] = c.up[p * c.w + e]; return Relax.settle({ w: r.sw, h: r.sh, up: u }, { warpThick: G[id].warpThick.slice(0, r.sw), weftThick: G[id].weftThick.slice(0, r.sh), set: G[id].set, wash }); };
  const g = Relax.settle(up(['#.#.', '.#.#', '#.#.', '.#.#']), { warpThick: one(4), weftThick: one(4), set: D.SETS.balanced, wash: 1 }); let right = true; for (let i = 0; i < 16; i++) { const u = (Math.floor(i / 4) + i % 4) % 2 === 0; if (g.warp[i * 4 + 1] > g.weft[i * 4 + 1] !== u) right = false; } ok(right, 'whatever the draft puts on top is on top');
  for (const id of ['plain', 'twill', 'waffle', 'honeycomb', 'satin8', 'double']) { const g = go(id, 1); ok(g.warp.every(Number.isFinite) && g.weft.every(Number.isFinite), `${id}: every number is a number`); }
  const swell = g => { let lo = 1e9, hi = -1e9; for (let i = 2; i < g.field.length; i += 4) { lo = Math.min(lo, g.field[i]); hi = Math.max(hi, g.field[i]); } return hi - lo; }; ok(swell(go('waffle', 1)) > 4 * swell(go('plain', 1)) + 0.2, 'waffle makes hills and pits, plain weave lies flat'); ok(swell(go('waffle', 1)) > swell(go('waffle', 0.2)), 'washing raises them');
}

part = 'Lessons';
{
  const L = Lessons.LIST; ok(L.length === 6, 'six of them'); for (const l of L) ok(!l.done({ draft: l.start(), rows: [] }), `${l.title}: not done before you begin`);
  ok(L[0].done({ rows: [1, 2, 1, 2, 1, 2] }) && !L[0].done({ rows: [1, 2, 2, 1, 2, 1] }), 'six rows, taking turns'); let d = L[2].start(); d.tieup[3] = 0b1010; ok(!L[2].done({ draft: d }), 'the wrong two shafts do not pass'); d.tieup[3] = 0b1001; ok(L[2].done({ draft: d }), 'the right two do');
  d = D.editPart(d, 'treadling', 'mirror'); ok(L[3].done({ draft: d }) && !L[4].done({ draft: d }), 'mirror the treadling'); d = D.editPart(d, 'threading', 'mirror'); ok(L[4].done({ draft: d }) && !L[5].done({ draft: d }), 'mirror the threading'); ok(mirrorsBoth(picture(d)), 'and the lines do close into diamonds');
  for (const t of [[1, 2, 4, 8], [7, 14, 13, 11]]) { const c = D.cloneDraft(d); c.tieup = t; ok(L[5].done({ draft: c }), `your own twill, ${t}`); } const c = D.cloneDraft(d); c.tieup = [1, 2, 8, 4]; ok(!L[5].done({ draft: c }), 'a broken rule is noticed');
  function mirrorsBoth(Q) { const at = R => R[0].some((_, c) => R.every(r => r.every((_, k) => r[mod(c + k, r.length)] === r[mod(c - k, r.length)]))); return at(Q) && at(cols(Q)); }
}

part = 'What the lessons show at the end';
{
  // the paper is moved to the place the text talks about, so that place has to be there
  const L = Lessons.LIST; let d = D.editPart(L[3].start(), 'treadling', 'mirror'); let s = L[3].see(d);
  same([s.p, d.treadling[s.p - 1], d.treadling[s.p], d.treadling[s.p + 1]], [15, 4, 8, 4], 'lesson 4 shows the row where the treadles turn round');
  d = D.editPart(d, 'threading', 'mirror'); s = L[4].see(d); const P = picture(d), at = (x, y) => P[mod(s.p + y, P.length)][mod(s.e + x, P[0].length)];
  // in rings round the middle, a crossing depends only on how many steps away it is; count how many agree
  let ring = 0, cross = 0, all = 0; for (let x = -8; x <= 8; x++) for (let y = -8; y <= 8; y++) if (Math.abs(x) + Math.abs(y) <= 8) { all++; if (at(x, y) === at(Math.abs(x) + Math.abs(y), 0)) ring++; if (at(x, y) === at(Math.abs(x) - Math.abs(y), 0)) cross++; }
  ok(ring === all && cross < all, `lesson 5 shows the middle of a closed diamond (${ring} of ${all})`);
  for (const r of [[], [1], [1, 2, 1], [1, 1, 2, 1, 2], [2, 1, 2, 1, 2, 1, 2]]) { let n = r.length ? 1 : 0; while (n < 6 && n < r.length && r[r.length - n] !== r[r.length - n - 1]) n++; same(L[0].sofar({ rows: r }), n, `rows so far in ${r}`); }
  for (const l of L) if (l.place === 'draft') ok(['never', 'before', 'after'].includes(l.tools) && l.need, `${l.title}: says what to do and which buttons it needs`);
}

part = 'What to do next, in words';
{
  same(new Set(D.KEYS).size, D.MAX_TREADLES, 'one key for each treadle');
  same(D.nextRow(7, 1, {}), 'Row 7 is next: press treadle 1. The number keys work too.', 'one treadle'); same(D.nextRow(7, 1, { touch: true }), 'Row 7 is next: press treadle 1.', 'no keys on a phone');
  ok(/The Q key/.test(D.nextRow(7, 1 << 10, {})), 'treadle 11 is on Q'); ok(/treadles 1 and 3 together, or hold the keys 1 and 3/.test(D.nextRow(7, 5, {})), 'two at once');
  ok(/needs 9 treadles at once, so choose Weave the next row/.test(D.nextRow(441, 0b1111111101, {})), 'more than a hand can press'); ok(/needs no treadle/.test(D.nextRow(3, 0, {})), 'none at all');
  ok(/pressed 1 where the draft has 2.*press 3/.test(D.nextRow(9, 4, { own: { pressed: 1, drafted: 2 } })), 'a row of your own is noticed');
  for (const { id } of Library.BOOK) G[id].treadling.forEach((t, i) => { const n = (D.nextRow(1, t, {}).match(/treadles? ([\d, and]+)/) || [])[1]; ok(n && n.match(/\d+/g).reduce((m, x) => m | 1 << x - 1, 0) === t, `${id}: row ${i + 1} is told right`); });
}

part = 'Rows kept between visits';
{
  const d = G.gooseeye, rows = [1, 3, 8].map((t, i) => ({ treadles: t, lift: D.lift(d, t), hex: '#a5301f', thick: 1, mine: i > 0, own: i === 2 }));
  const back = D.readRows(d, JSON.parse(JSON.stringify(D.packRows(d, rows, { dropped: 12, side: 1 })))); same(back, { rows, dropped: 12, side: 1 }, 'they come back as they were');
  same(D.readRows(d, JSON.parse(JSON.stringify(D.packRows(d, [], { dropped: 0, side: -1 })))), { rows: [], dropped: 0, side: -1 }, 'and so does a bare warp');
  const kept = D.packRows(d, rows, { dropped: 0, side: 1 }); ok(!D.readRows(G.houndstooth, kept), 'not on another threading');
  for (const bad of [null, 5, {}, { key: kept.key, rows: 'x' }, { ...kept, rows: [[1, 99, '#a5301f', 1, 0, 0]] }, { ...kept, rows: [[1, 1, 'red', 1, 0, 0]] }, { ...kept, rows: [[1, 1, '#a5301f', -1, 0, 0]] }, { ...kept, rows: [null] }, { ...kept, dropped: -1 }]) ok(D.readRows(d, bad) === null, 'damaged rows are left out');
}

for (const k in tally) console.log(`${String(tally[k]).padStart(5)}  ${k}`);
if (bad.length) { console.log(`\n${bad.length} went wrong:`); for (const b of bad) console.log('  ' + b); process.exit(1); }
console.log(`\nAll ${checks} checks passed.`);
