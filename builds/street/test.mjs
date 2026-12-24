/* Checks for "Across the street". Run: node test.mjs
   Every clue is read again from the raw evening, five minutes at a time, and the answers are counted by trying them out,
   without using the maker's own working. */
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const need = createRequire(import.meta.url), W = need('./words.js'), E = need('./evening.js'), here = new URL('./', import.meta.url);
let checks = 0; const ok = (v, what) => { checks++; if (!v) { console.error('NOT RIGHT: ' + what); process.exitCode = 1; throw new Error(what); } };
const t0 = Date.now(), LOUD = { cello: 1, trumpet: 1, piano: 1 };

/* what can be seen of a flat, from its row of five-minute steps alone */
const lit = f => f.day.map((d, i) => d === 'dark' ? -1 : i).filter(i => i >= 0), home = f => lit(f)[0], bed = f => { const l = lit(f); return l[l.length - 1] + 1; };
/* is this written clue true if person k lives in flat a (and the other person in flat b)? */
function truth(w, c, a, b, sure = 0) {
  const f = w.flats[a], g = w.flats[b], up = w.flats[a - w.cols], down = w.flats[a + w.cols], floor = w.flats.filter(x => x.row === f.row && x !== f), does = (x, s) => !!x && x.day.includes(s);
  switch (c.kind) {
    case 'sign': return does(f, c.sign); case 'music': return Object.keys(LOUD).some(s => does(f, s)); case 'pet': return f.pet === c.pet;
    case 'late': return home(f) >= c.at / 5; case 'early': return bed(f) <= c.at / 5; case 'up': return f.day[71] !== 'dark';
    /* the widest fair reading counts ties; the one it is written for must be plain, by a quarter of an hour */
    case 'first': return floor.every(x => bed(x) >= bed(f) + sure * 3); case 'last': return floor.every(x => bed(x) <= bed(f) - sure * 3); case 'latest': return floor.every(x => home(x) <= home(f) - sure * 3);
    case 'top': return f.row === 0; case 'bottom': return f.row === w.rows - 1; case 'lamp': return f.col === 0; case 'tree': return f.col === w.cols - 1;
    case 'above': return does(up, c.sign); case 'dogup': return !!up && up.pet === 'dog'; case 'baby': return does(down, 'baby');
    case 'below': return b === a + w.cols; case 'over': return b === a - w.cols; case 'next': return f.row === g.row && Math.abs(f.col - g.col) === 1; case 'floor': return f.row === g.row;
    case 'guest': return g.day.includes('supper:' + a); case 'host': return f.day.includes('supper:' + b);
    case 'call': return f.day.some((d, i) => d === 'phone' && g.day[i] === 'phone' && f.day[i - 1] !== 'phone' && g.day[i - 1] !== 'phone'); case 'show': return f.day.some((d, i) => d === 'tv' && g.day[i] === 'tv' && f.day[i - 1] !== 'tv' && g.day[i - 1] !== 'tv');
    case 'miss': return bed(g) + sure * 2 <= home(f);
  } throw new Error('a kind of clue without a check: ' + c.kind);
}
/* all ways to give every person a flat so that every clue is true */
function answers(p) {
  const w = p.world, n = p.n, at = new Array(n).fill(-1), used = new Array(n).fill(false), out = [];
  const single = p.clues.map(l => l.filter(c => c.who === undefined)), can = single.map(l => w.flats.map(f => l.every(c => truth(w, c, f.i)))), pairs = []; p.clues.forEach((l, k) => l.forEach(c => { if (c.who !== undefined) pairs.push([k, c.who, w.flats.map(f => w.flats.map(g => f !== g && truth(w, c, f.i, g.i)))]); }));
  const go = () => { if (out.length > 1) return; let k = -1, best = 99; for (let i = 0; i < n; i++) if (at[i] < 0) { let q = 0; for (let f = 0; f < n; f++) if (!used[f] && can[i][f]) q++; if (q < best) { best = q; k = i; } } if (k < 0) { out.push(at.slice()); return; } for (let f = 0; f < n; f++) if (!used[f] && can[k][f]) { at[k] = f; used[f] = true; if (pairs.every(([a, b, t]) => at[a] < 0 || at[b] < 0 || t[at[a]][at[b]])) go(); at[k] = -1; used[f] = false; } }; go(); return out;
}
const kinds = {}, week = { mon: 1, tue: 9, wed: 10, thu: 1, fri: 1, sat: 2, sun: 2 };
function look(level, seed) {
  const p = E.make(level, seed), id = `${level} ${seed}`; ok(p, id + ' could be made'); const w = p.world;
  ok(new Set(p.names.map(x => x.split(' ')[0])).size === p.n, id + ': first names differ'); ok(new Set(p.names.map(x => x[0])).size === p.n, id + ': no two first letters are the same, since a small screen shows only the letter');
  const said = p.notes.flat().join(' '), known = W.rules(p.clues.flat().map(c => c.kind)).join(' ').toLowerCase(); for (const s of ['next door', 'upstairs', 'downstairs', 'right above', 'right below']) if (said.toLowerCase().includes(s)) ok(known.includes(`“${s}”`), `${id}: "${s}" is explained beside the parcels`);
  ok(new Set(w.flats.map(f => f.look.top)).size === p.n, id + ': no two people wear the same top');
  p.clues.forEach((l, k) => { ok(l.length > 0 && l.length === p.notes[k].length, id + ': every parcel says something'); l.forEach(c => { kinds[c.kind] = (kinds[c.kind] || 0) + 1; ok(truth(w, c, p.home[k], c.who === undefined ? undefined : p.home[c.who], 1), `${id}: "${c.kind}" is true for ${p.names[k]}`); }); });
  const a = answers(p); ok(a.length === 1, `${id}: ${a.length} answers`); ok(a[0].every((f, k) => f === p.home[k]), id + ': the answer is the right one');
  ok(E.work(p.n, p.clues).done, id + ': can be worked out without guessing'); ok(p.why.length === p.n, id + ': the hints lead to every window');
  /* the evening itself makes sense */
  w.flats.forEach(f => { ok(f.day.length === 72 && f.day.every(Boolean), id + ': the evening has no gaps'); ok(f.day.filter(d => d === f.sign).length >= 6, id + ': everybody does what they are known for, for half an hour at least'); f.day.forEach((d, i) => { if (d.startsWith('supper')) { const g = w.flats[+d.split(':')[1]]; ok(g.day[i] === 'dark', id + ': a guest’s own window is dark'); ok(home(g) < i && bed(g) > i, id + ': a guest is home before and after supper'); } }); });
  for (const l of w.links) if (l.kind === 'call' || l.kind === 'show') { const what = l.kind === 'call' ? 'phone' : 'tv'; ok(w.flats.filter(f => f.day[l.s] === what && f.day[l.s - 1] !== what).length === 2, `${id}: only the two who share it pick up at that moment`); }
  return p;
}
for (const d in week) look(d, week[d]);
for (const l of Object.keys(E.LEVELS)) for (let s = 1; s <= 60; s++) look(l, s);
/* the evenings of "More evenings", which count up from 101, and the parcels of four hundred days, as the page chooses them */
for (const l of ['small', 'middle', 'large']) for (let s = 101; s <= 180; s++) look(l, s);
for (let i = 0; i < 400; i++) { const d = new Date(Date.UTC(2026, 11, 20 + i)), t = E.ofDay(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); ok(t.seed === 20807 + i, 'one evening a day'); ok(t.level === ['large', 'small', 'small', 'middle', 'middle', 'middle', 'small'][d.getUTCDay()], 'each weekday has its size'); look(t.level, t.seed); }
{ const a = E.make('large', 77), b = E.make('large', 77); ok(JSON.stringify(a.notes) === JSON.stringify(b.notes) && a.home.join() === b.home.join(), 'the same day gives the same parcels to everybody'); }
ok(Object.keys(kinds).length === 25, `all 25 kinds of clue turn up (${Object.keys(kinds).length})`);

/* words */
/* a guest comes home from a supper, and a dark window may only mean a supper: whoever writes about coming home must mean the first light of the evening, and whoever writes about the night the last one */
for (const r of [() => 0, () => .99]) { const names = ['A B', 'C D'], s = (kind, more) => W.say({ kind, ...more }, r, names); for (const t of [s('late', { at: 120 }), s('latest'), s('miss', { ok: 1, who: 1 })]) ok(/work|never home before/.test(t), 'coming home is not coming back from supper: ' + t); for (const t of [s('early', { at: 180 }), s('first'), s('last'), s('miss', { ok: 1, who: 1 })]) ok(/to bed|in bed|asleep|for the night|Lights out/.test(t), 'going to bed is not going to supper: ' + t); }
for (const s of E.SIGNS) { const x = W.SIGNS[s]; ok(x.inside && x.look && x.seen && x.gift && x.thanks, s + ' has all its words'); }
for (const s of E.LOUD) ok(W.SIGNS[s].noise, s + ' can be heard through the ceiling');
/* every activity has a drawing, every present too */
const R = need('./rooms.js'), G = need('./gifts.js'); for (const a of [...E.SIGNS, ...E.FILL, 'phone', 'tv', 'thanks', 'puzzled', 'wave']) ok(R.ACTS.includes(a), a + ' is drawn'); for (const s of E.SIGNS) ok(G.KINDS.includes(s), 'the present of ' + s + ' is drawn');
/* the files */
const html = readFileSync(new URL('index.html', here), 'utf8'), app = readFileSync(new URL('app.js', here), 'utf8'); for (const m of html.matchAll(/(?:src|href)="([^"]+)"/g)) ok(m[1].startsWith('https://fonts.') || readdirSync(here).includes(m[1]), m[1] + ' is there');
for (const d in week) ok(app.includes(`id: '${d}'`) && new RegExp(`id: '${d}'[^}]*seed: ${week[d]},`).test(app), d + ': the page plays the evening that was checked'); for (const f of readdirSync(here).filter(f => f.endsWith('.js'))) ok(!/\b(fetch|XMLHttpRequest|eval|alert)\s*\(|import\(/.test(readFileSync(new URL(f, here), 'utf8')), f + ' stays on the page');
console.log(`All good: ${checks} checks in ${((Date.now() - t0) / 1000).toFixed(1)} s. Clues met: ${Object.entries(kinds).map(([k, n]) => `${k} ${n}`).join(', ')}.`);
