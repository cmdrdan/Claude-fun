/* Checks every clue the way a crossword editor would, as far as a program can. */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), C = require('./clues.js');
const bad = []; let checks = 0;
const ok = (c, m) => { checks++; if (!c) bad.push(m); };
const sorted = s => [...s].sort().join('');
const GLUE = new Set('a and are as at be but by for getting has have having in is made from no of on providing s that that’s to was what’s with the'.split(' '));

function clue(k, where) {
  const id = `${where} ${k.a}`, parts = C.parse(k.c), text = C.plain(k.c);
  ok(/^[A-Z]+$/.test(k.a), `${id}: answer not in capitals`);
  /* fairness: nothing unexplained in the clue */
  for (const p of parts.filter(p => !p.k)) for (const w of p.t.toLowerCase().replace(/[^a-z’ ]/g, ' ').split(' ').map(w => w.replace(/^’/, '')).filter(Boolean)) ok(GLUE.has(w), `${id}: "${w}" does no work`);
  const dd = k.s[0] === 'dd', cd = k.s[0] === 'cd', def = parts.filter(p => p.k === 'd');
  if (dd) ok(def.length === 0 && parts.filter(p => p.k).length === 2, `${id}: two meanings needs two parts`);
  else {
    ok(def.length === 1, `${id}: needs exactly one definition`);
    const real = parts.filter(p => p.k); ok(real[0].k === 'd' || real[real.length - 1].k === 'd', `${id}: definition is not at either end`);
  }
  const words = text.toUpperCase().replace(/[^A-Z ]/g, ' ').split(' ');
  ok(!words.includes(k.a), `${id}: the answer is printed in the clue`);
  if (dd || cd) return;
  /* walk the steps */
  const bench = [], used = new Set(); let needSignal = false;
  for (const str of k.s) {
    const { op, r, out } = C.step(str), src = /^\d$/.test(r[0]) ? C.letters(C.part(k.c, r[0])) : null;
    if (src !== null) { ok(!used.has(r[0]), `${id}: part ${r[0]} used twice`); used.add(r[0]); }
    const take = x => { const i = bench.indexOf(x); ok(i >= 0, `${id}: ${x} is not on the bench`); if (i >= 0) bench.splice(i, 1); };
    if (op === 'lit') ok(src === out, `${id}: ${src} is not ${out}`);
    else if (op === 'syn' || op === 'abbr') ok(src !== out, `${id}: ${out} should be marked lit`);
    else if (op === 'ana') { ok(sorted(src) === sorted(out) && src !== out, `${id}: ${src} does not stir to ${out}`); needSignal = true; }
    else if (op === 'hid') { ok(src.includes(out) && src !== out, `${id}: ${out} not hidden in ${src}`); needSignal = true; }
    else if (op === 'init') { ok(C.part(k.c, r[0]).split(/\s+/).map(w => C.letters(w)[0]).join('') === out, `${id}: first letters`); needSignal = true; }
    else if (op === 'half') { ok(src.slice(src.length / 2) === out && src.length % 2 === 0, `${id}: half`); needSignal = true; }
    else if (op === 'rev') { take(r[0]); ok([...r[0]].reverse().join('') === out, `${id}: reversal`); needSignal = true; }
    else if (op === 'in') { take(r[0]); take(r[1]); let hit = 0; for (let i = 1; i < r[1].length; i++) if (r[1].slice(0, i) + r[0] + r[1].slice(i) === out) hit++; ok(hit > 0, `${id}: ${r[0]} inside ${r[1]} is not ${out}`); needSignal = true; }
    else if (op === 'join') { const xs = r[0].split('+'); xs.forEach(take); ok(xs.join('') === out, `${id}: join`); ok(bench.length === 0 || out !== k.a, `${id}: pieces left over`); }
    else if (op === 'cut') { take(r[0]); let hit = false; for (let i = 0; i < r[0].length; i++) if (r[0].slice(0, i) + r[0].slice(i + 1) === out) hit = true; ok(hit, `${id}: ${r[0]} minus one letter is not ${out}`); needSignal = true; }
    else if (op === 'move') { take(r[0]); ok(r[0].slice(1) + r[0][0] === out, `${id}: move`); needSignal = true; }
    else if (op === 'snd') { take(r[0]); ok(r[0] !== out, `${id}: sound`); needSignal = true; }
    else ok(false, `${id}: unknown step ${op}`);
    bench.push(out);
    ok(C.tell(k, str).includes(out), `${id}: step has no explanation`);
  }
  ok(bench.length === 1 && bench[0] === k.a, `${id}: working ends with ${bench} not ${k.a}`);
  ok(used.size === parts.filter(p => /\d/.test(p.k)).length, `${id}: a wordplay part is never used`);
  if (needSignal) ok(C.signal(k.c), `${id}: no signal`);
}
const all = [C.HERO]; clue(C.HERO, 'hero');
for (const l of C.LESSONS) { clue(l.show, l.id); clue(l.turn, l.id); all.push(l.show, l.turn); ok(l.show.after && l.turn.after, `${l.id}: missing remark`); }
for (const p of C.PUZZLES) {
  const g = C.layout(p); let white = 0;
  ok(p.grid.every(r => r.length === g.W), `${p.id}: ragged grid`);
  for (let r = 0; r < g.H; r++) for (let c = 0; c < g.W; c++) { if (g.on(r, c)) white++; ok(g.on(r, c) === g.on(g.H - 1 - r, g.W - 1 - c), `${p.id}: grid is not symmetrical at ${r},${c}`); }
  for (const e of [...g.across, ...g.down]) ok(e.clue, `${p.id}: no clue for ${e.word}`);
  for (const [name, list, slots] of [['across', p.across, g.across], ['down', p.down, g.down]]) { ok(list.length === slots.length, `${p.id}: ${name} count`); list.forEach(k => { ok(slots.some(x => x.word === k.a), `${p.id}: ${k.a} is not ${name} in the grid`); clue(k, p.id); all.push(k); }); }
  for (const e of [...g.across, ...g.down]) { const x = e.cells.filter(([r, c]) => e.dir === 'across' ? g.on(r - 1, c) || g.on(r + 1, c) : g.on(r, c - 1) || g.on(r, c + 1)).length; ok(x * 2 >= e.cells.length - 1, `${p.id}: ${e.word} has too few crossing letters`); }
}
/* the bench: every tile must come from somewhere, and the last picture must spell the answer */
const B = require('./bench.js'), W = require('./words.js');
for (const k of all) {
  const f = B.frames(k), last = f[f.length - 1], id = `bench ${k.a}`;
  ok(last.groups.length === 1 && last.groups[0].tiles.map(t => t.ch).join('') === k.a, `${id}: ends with ${last.groups.map(g => g.tiles.map(t => t.ch).join(''))}`);
  const known = new Map(); for (const fr of f) { const now = new Set(); for (const g of fr.groups) for (const t of g.tiles) { ok(!now.has(t.id), `${id}: a tile is in two places`); now.add(t.id); ok(known.has(t.id) ? known.get(t.id) === t.ch : !!t.from, `${id}: tile ${t.ch} came from nowhere`); known.set(t.id, t.ch); } if (!fr.early) for (const g of fr.groups) ok(g.tiles.map(t => t.ch).join('') === g.word, `${id}: group says ${g.word}`); }
  ok(new Set(f.map(x => x.step)).size === k.s.length, `${id}: a step has no picture`);
  const w = B.words(k), j = B.joins(k); ok(w.map(x => x.runs.map(r => r.t).join('')).join(' ') === C.plain(k.c), `${id}: words lost on the strip`);
  if (k.s[0] !== 'cd') { ok(j.ok.length > 0 && j.ok.includes(j.at) && j.ok.every(i => i >= 0 && i < w.length - 1), `${id}: no place to cut`);
    const side = (a, b) => w.slice(a, b).map(x => x.k), l = side(0, j.at + 1), r = side(j.at + 1), dk = k.s[0] === 'dd' ? '1' : 'd'; ok(l.includes(dk) !== r.includes(dk), `${id}: the cut goes through the definition`); }
  ok(C.tellCut(k), `${id}: no words for the cut`);
}
/* the finder must never offer something that does not work */
let offers = 0; const pool = W.common.filter(w => w.length > 3);
for (let i = 0; i < pool.length; i += 7) for (const way of B.ways(pool[i], W)) { offers++; ok(B.makes(way, pool[i]), `finder: ${way.kind} ${way.parts} is not ${pool[i]}`); }
console.log(`finder: ${offers} ways offered for ${Math.ceil(pool.length / 7)} words`);
const seen = {}; for (const k of all) { ok(!seen[k.a], `${k.a} is an answer twice`); seen[k.a] = 1; }
const kinds = {}; for (const k of all) for (const s of k.s) { const o = C.step(s).op; kinds[o] = (kinds[o] || 0) + 1; }
console.log(`${all.length} clues, ${checks} checks. Steps used:`, kinds);
if (bad.length) { console.log(bad.join('\n')); console.log(bad.length + ' problems'); process.exit(1); }
console.log('All good.');
