/* node test.mjs */
import { createRequire } from 'node:module';
const need = createRequire(import.meta.url), P = need('./paper.js'), S = need('./shapes.js');
let ok = 0, bad = 0; const is = (yes, what) => { if (yes) ok++; else { bad++; console.log('NOT RIGHT:', what); } };
const total = st => st.reduce((a, x) => a + Math.abs(P.area(x.p)), 0), sheet = () => P.sheet(S.SHEET);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

is(new Set(S.ALL.map(s => s.id)).size === S.ALL.length, 'every shape has its own name');
for (const s of S.ALL) {
  const lines = P.lines(sheet(), s.cut).length, floor = Math.ceil(Math.log2(lines));
  is(s.best >= floor, `${s.name}: fewer folds than any fold could manage`);
  is(s.ink.flat().every(([x, y]) => x >= 0 && x <= 8 && y >= 0 && y <= 8), `${s.name}: inside the sheet`);
  const r = P.solve(sheet(), s.cut, 5) || P.solve(sheet(), s.cut, 4, { keen: false, limit: 15000 }); is(!!r, `${s.name}: can be done`); if (!r) continue;
  is(r.folds.length === s.best, `${s.name}: best is ${s.best}, the search found ${r.folds.length}`);
  /* fold it, snip it, and see that the lines are the printed ones and no paper is lost */
  let st = sheet(); for (const l of r.folds) { st = P.fold(st, l); is(st && Math.abs(total(st) - 64) < 1e-6, `${s.name}: paper kept while folding`); }
  const go = P.ready(st, s.cut); is(!!go, `${s.name}: ready after the last fold`); const c = P.snip(st, go);
  is(P.sameLines(c.cuts, s.cut), `${s.name}: snipped the printed lines`); is(Math.abs(c.pieces.reduce((a, q) => a + q.area, 0) - 64) < 1e-6, `${s.name}: pieces make a whole sheet`); is(c.pieces.length >= 2, `${s.name}: falls apart`);
  /* the printed shape really is one or more whole pieces */
  const ink = s.nest ? Math.abs(P.area(s.ink[0])) - Math.abs(P.area(s.ink[1])) : null; if (ink) is(c.pieces.some(q => Math.abs(q.area - ink) < 1e-6), `${s.name}: the frame comes away whole`);
  else if (s.ink.length === 1) is(c.pieces.some(q => Math.abs(q.area - Math.abs(P.area(s.ink[0]))) < 1e-6), `${s.name}: the shape comes away whole`);
  /* the lines never fall by more than half in one fold */
  for (const l of P.creases(sheet(), s.cut)) { const f = P.fold(sheet(), l); if (f) is(P.lines(f, s.cut).length >= Math.ceil(lines / 2), `${s.name}: a fold more than halved the lines`); }
}
/* any old folds, then a snip: paper is never lost, and the cut lies where the scissors went */
for (let k = 0; k < 150; k++) {
  let st = sheet(); const n = 1 + Math.floor(rnd() * 5), line = () => { const a = rnd() * Math.PI * 2, x = [2 + rnd() * 4, 2 + rnd() * 4], b = [Math.cos(a), Math.sin(a)]; return [b[0], b[1], b[0] * x[0] + b[1] * x[1]]; };
  for (let i = 0; i < n; i++) st = P.fold(st, line()) || st; is(Math.abs(total(st) - 64) < 1e-6, 'random folding keeps the paper');
  const l = line(), c = P.snip(st, l); if (!c) continue; is(Math.abs(c.pieces.reduce((a, q) => a + q.area, 0) - 64) < 1e-5, 'random snip keeps the paper');
  is(c.cuts.every(([a, b]) => { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; return st.some(x => P.inside(x.p, m) && Math.abs(P.side(l, P.at(x.m, m))) < 1e-6) || st.some(x => Math.abs(P.side(l, P.at(x.m, m))) < 1e-6); }), 'a random cut lies under the scissors');
}
console.log(bad ? `${bad} checks failed, ${ok} passed` : `All ${ok} checks passed`); process.exit(bad ? 1 : 0);
