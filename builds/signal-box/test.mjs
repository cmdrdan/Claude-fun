// node test.mjs : checks the rules of Signal box. No browser needed.
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const need = createRequire(import.meta.url), here = path.dirname(fileURLToPath(import.meta.url)), Frame = need('./frame.js'), Bells = need('./bells.js'), Boxes = need('./boxes.js'), Line = need('./line.js');
let n = 0; const bad = [], ok = (c, t) => { n++; if (!c) bad.push(t); }, t0 = Date.now(), eq = (a, b, t) => ok(JSON.stringify(a) === JSON.stringify(b), `${t}: ${JSON.stringify(a)} is not ${JSON.stringify(b)}`);

/* 1. The locking. Every position a lever frame can be brought into is gone through. For each one the routes that its signals allow are worked out from the track plan alone, without looking at the locking,
      and no two of them may touch the same rails, no train may find the points wrong or unlocked, and no signal may lead over open gates. */
const PIECES = { // which rails a signal lets a train use, written down from the track plan: [rails, points that must lie so, points that must be locked]
  honeyfield: { 2: ['e1'], 3: ['e2'], 5: ['w2'], 6: ['w1'] },
  gullcliff: { 2: ['e1', 'e2'], 3: ['e1', 'loop'], 7: ['loop-out', 'e3'], 8: ['e3'], 9: ['w2'], 10: ['w1'] },
  fell: { 2: ['e1', 'e2'], 3: ['e1', 'branch'], 6: ['e3'], 7: ['b3'], 8: ['b3', 'branch'], 9: ['e1', 'w2'], 11: ['w2'], 12: ['w1'] },
};
const POINTS = { honeyfield: {}, gullcliff: { 2: { 5: false }, 3: { 5: true }, 7: { 6: true }, 8: { 6: false } }, fell: { 2: { 5: false, 10: false }, 3: { 5: true, 10: false }, 9: { 10: true }, 11: { 10: false } } }, FACING = { gullcliff: { 2: 4, 3: 4 }, fell: { 2: 4, 3: 4 }, honeyfield: {} };
for (const box of Boxes.BOXES) {
  const all = Frame.every(box), P = PIECES[box.id], stops = box.levers.filter(l => l.kind === 'stop').map(l => l.n), used = new Set(); ok(all.length > 20, `${box.name}: only ${all.length} positions`); eq(stops, Object.keys(P).map(Number), `${box.name}: every stop signal is in the plan`);
  for (const s of all) {
    const out = k => !!(s >> k & 1), up = stops.filter(out); up.forEach(k => used.add(k));
    for (let i = 0; i < up.length; i++) for (let j = i + 1; j < up.length; j++) ok(!P[up[i]].some(r => P[up[j]].includes(r)), `${box.name}: signals ${up[i]} and ${up[j]} are off together`);
    for (const k of up) { for (const [q, pos] of Object.entries(POINTS[box.id][k] || {})) ok(out(+q) === pos, `${box.name}: signal ${k} is off with points ${q} wrong`); if (FACING[box.id][k]) ok(out(FACING[box.id][k]), `${box.name}: signal ${k} is off over unlocked points`); if (box.gates && box.levers.find(l => l.n === k).gate) ok(out(box.gates.lever), `${box.name}: signal ${k} is off with the gates open`); }
    for (const l of box.levers) if (l.kind === 'far' && out(l.n)) { ok(l.all.every(out), `${box.name}: distant ${l.n} is off, but not all signals behind it`); used.add(l.n); }
  }
  for (const l of box.levers) if (l.kind === 'stop' || l.kind === 'far') ok(used.has(l.n), `${box.name}: lever ${l.n} can never be pulled`);
  // locking works both ways: whatever lets lever a move out must hold while a is out
  const f = Frame.make(box); for (const s of all) for (const l of box.levers) { for (let k = 1; k <= f.top; k++) f.out[k] = !!(s >> k & 1); if (f.out[l.n]) ok(f.needs[l.n].every(m => f.out[m]) && f.bars[l.n].every(m => !f.out[m]), `${box.name}: lever ${l.n} is out without what it needs`); }
}

/* 2. The bells. Every code is read back from its own rhythm, tapped fast and slowly, evenly and unevenly. */
let q0 = 12345; const rnd = () => { q0 = (Math.imul(q0, 1103515245) + 12345) >>> 0; return (q0 >>> 8) / 16777216; };
for (const code of Object.keys(Bells.CODES)) for (let i = 0; i < 400; i++) {
  const beat = 0.13 + rnd() * 0.22, rest = beat * (2.1 + rnd() * 1.5); let t = 5; const at = []; for (const g of Bells.groups(code)) { for (let k = 0; k < g; k++) { at.push(t); t += beat * (0.84 + rnd() * 0.32); } t += rest - beat; }
  eq(Bells.read(at), code, `tapped ${code}`);
}
ok(Bells.read([0, 0.2, 0.4, 0.6, 0.8]) !== '9', 'five beats'); eq(Bells.read([0]), null, 'one beat'); eq(Bells.groups('3-1-1'), [3, 1, 1], 'groups'); eq(Bells.say('4-5'), 'four, pause, five', 'say');
for (const k of Object.values(Boxes.KIND)) ok(Bells.CODES[k.code] && Bells.CODES[k.code][0] === 'offer' && Boxes.KIND[Bells.CODES[k.code][1]] === k, `code of ${k.name}`);

/* 3. Whole shifts, worked by a good signalman and by clumsy ones. In every tenth of a second: no two trains touch, nobody runs over open gates, no points move under a train, one train in a section. */
function watch(S, was, name) {
  const T = S.trains.filter(Line.about);
  for (const a of T) for (const b of T) if (a.id < b.id) for (const [id] of [['east'], ['west'], ['loop'], ['branch'], ['cin'], ['cout'], ['cb']]) {
    const span = t => { let lo = Infinity, hi = -Infinity; t.path.forEach((p, i) => { if (p[1] !== id) return; const from = p[0], to = i + 1 < t.path.length ? t.path[i + 1][0] : t.x, e = Line.tail(t), x0 = t.dir > 0 ? Math.max(from, e) : to, x1 = t.dir > 0 ? to : Math.min(from, e); if (x1 > x0) { lo = Math.min(lo, x0); hi = Math.max(hi, x1); } }); return [lo, hi]; }, p = span(a), q = span(b); if (p[0] < q[1] && q[0] < p[1]) bad.push(`${name}: ${a.id} and ${b.id} touch on ${id} at ${S.t.toFixed(1)}`);
  }
  const box = S.box; if (box.gates && S.gate.pos < 1 && Line.over(S, [['east', box.gates.x0, box.gates.x1], ['west', box.gates.x0, box.gates.x1]])) bad.push(`${name}: a train runs over open gates at ${S.t.toFixed(1)}`);
  if (box.gates && S.gate.pos > 0.05 && S.road.some(c => c.u > 0.352 && c.u < 0.485)) bad.push(`${name}: somebody is shut in between the gates at ${S.t.toFixed(1)}`);
  for (const l of box.levers) if (l.kind === 'point' && was && was[l.n] !== S.f.out[l.n] && Line.over(S, l.zone)) bad.push(`${name}: points ${l.n} move under a train`);
  for (const s in S.near) if (S.trains.filter(t => t.from === s && t.at === 'in' && !t.home).length > 1) bad.push(`${name}: two trains in the section from ${s}`);
  for (const a of S.trains) if (a.start && a.at !== 'gone' && a.to === 'N' && S.trains.some(b => b.from === 'N' && b.at === 'in' && !b.home)) bad.push(`${name}: two trains meet on the branch`);
  n += 4; return S.f.out.slice();
}
function work(shift, seed, clumsy, most = 1500) {
  const S = Line.make(shift, seed), codes = Object.keys(Bells.CODES), name = `${shift.name}${clumsy ? `, clumsy ${seed}` : ''}`; let next = 1, k = 0, was = null;
  while (!S.over && S.t < most) {
    Line.step(S, 1 / 30); S.events.length = 0; if (k++ % 3 === 0) was = watch(S, was, name); if (S.t < next) continue;
    if (clumsy && rnd() < clumsy) { next = S.t + 0.3 + rnd() * 2; if (rnd() < 0.75) Line.pull(S, 1 + Math.floor(rnd() * S.f.top)); else { const side = Object.keys(S.near)[Math.floor(rnd() * Object.keys(S.near).length)]; const c = codes[Math.floor(rnd() * codes.length)]; if (!(c === '2-1' && S.near[side].in.train && S.near[side].in.train.missing)) Line.ring(S, side, c); } continue; }
    const a = Line.advise(S); if (!a) continue; const lever = a.lever; next = S.t + (lever ? 0.55 : 1.1); const did = lever ? Line.pull(S, a.lever) : Line.ring(S, a.side, a.code); if (!did) { bad.push(`${name}: the advice was refused: ${JSON.stringify([a.lever, a.pull, a.side, a.code, a.why])} at ${S.t.toFixed(1)}`); break; }
  }
  return S;
}
const pars = [];
Boxes.SHIFTS.forEach((s, i) => {
  const S = work(s, 1), r = Line.sum(S); eq(S.end, 'done', `${s.name}: a good signalman gets everything through`); pars.push([s.name, +r.lost.toFixed(2), r.road.toFixed(1), Math.round(S.t)]); ok(r.notes.filter(q => !/^Obstruction/.test(q.text)).length === 0, `${s.name}: notes ${JSON.stringify(r.notes)}`);
  eq(s.trains.map(t => t.id), 'abcdefgh'.slice(0, s.trains.length).split(''), `${s.name}: train letters`); ok(S.trains.every(t => !t.missed), `${s.name}: a connection was missed`);
});
const PART = +(process.argv[2] || 1); let stuck = 0, runs = 0;
for (let i = 0; i < 40 * PART; i++) { const s = i % 4 ? Boxes.SHIFTS[i % 9] : Boxes.another(i), S = work(s, i + 2, 0.15 + rnd() * 0.45); runs++; if (S.end !== 'done') { stuck++; bad.push(`${s.name} with clumsy hands ${i}: stuck, seed ${i + 2} clumsy, ${S.trains.filter(t => t.at !== 'gone').map(t => `${t.id} ${t.at} ${Math.round(t.x)}`).join(', ')}`); } }
let worst = 0; for (let i = 1; i <= 24 * PART; i++) { const s = Boxes.another(i), S = work(s, i), r = Line.sum(S); eq(S.end, 'done', `day ${i}`); worst = Math.max(worst, r.lost); eq(JSON.stringify(Boxes.another(i)), JSON.stringify(s), `day ${i} is always the same`); }

/* a slow hand: somebody who does what the advice says, but takes three, six or nine seconds for everything. Nothing gets stuck, and the advice never sets points to and fro */
for (const pace of [3, 6, 9]) for (const s of [...Boxes.SHIFTS, ...Array.from({ length: 12 * PART }, (_, i) => Boxes.another(i + 1))]) { const S = Line.make(s, 1), last = {}; let next = 1, flips = 0; while (!S.over && S.t < 3600) { Line.step(S, 1 / 20); S.events.length = 0; if (S.t < next) continue; const a = Line.advise(S); if (!a) continue; next = S.t + pace * (a.lever ? 0.7 : 1.3); if (a.lever) { if (S.lever[a.lever].kind === 'point') { if (last[a.lever] && S.t - last[a.lever] < pace * 2.5) flips++; last[a.lever] = S.t; } Line.pull(S, a.lever); } else Line.ring(S, a.side, a.code); } eq(S.end, 'done', `${s.name} with a slow hand (${pace} s)`); ok(flips < 3, `${s.name}, slow hand (${pace} s): points set to and fro ${flips} times`); }

/* 4. The words: every piece of advice in every shift is a whole sentence, names the right thing, and the code in it is the code that has to be rung. */
const Words = need('./words.js'); eq(Words.NEW.length, Boxes.SHIFTS.length, 'every shift has its words'); const kinds = new Set();
for (const s of [...Boxes.SHIFTS, Boxes.another(3), Boxes.another(8)]) { const S = Line.make(s, 1); let next = 1; while (!S.over && S.t < 900) { Line.step(S, 1 / 20); for (const e of S.events.splice(0)) if (e.text) ok(!/undefined|NaN|null/.test(e.text), `odd words: ${e.text}`); for (const t of S.trains) ok(!/undefined/.test(Words.state(S, t)), 'odd state'); if (S.t < next) continue; const q = Line.advise(S); if (!q) continue; next = S.t + 0.9; const text = Words.advice(S, q); kinds.add(q.side ? q.why : S.lever[q.lever].kind + q.pull); ok(text && /^[A-Z].*\.$/.test(text) && !/undefined|NaN|null/.test(text), `odd advice: ${text} ${JSON.stringify([q.lever, q.side, q.why])}`); ok(q.side ? text.includes(Words.beats(q.code)) && text.includes(Words.where(q.side)) : text.includes(`lever ${q.lever}`), `advice names the wrong thing: ${text}`); q.lever ? Line.pull(S, q.lever) : Line.ring(S, q.side, q.code); } eq(S.end, 'done', `${s.name}: the advice alone is enough`); }
ok(kinds.size >= 18, `only ${kinds.size} kinds of advice were met: ${[...kinds]}`); eq([0, 0.5, 1, 1.5, 7, 7.4].map(Words.half).join('; '), 'no time; half a minute; 1 minute; one and a half minutes; 7 minutes; 7 and a half minutes', 'minutes in words');
/* the opening scene: the express leaves by itself, and the people at the gates get across before the first train is offered, if the levers are put back */
{ const S = Line.make(Boxes.SHIFTS[0], 1), first = S.road.map(c => c.id); let next = 5.5; while (S.t < 27) { Line.step(S, 1 / 30); if (S.t > next) { const q = Line.advise(S); if (q && q.lever) { Line.pull(S, q.lever); next = S.t + 1.5; } else if (q) { Line.ring(S, q.side, q.code); next = S.t + 3; } } } ok(S.trains[0].extra && S.trains[0].at !== 'here', 'the express is gone'); ok(first.length === 4 && S.road.filter(c => first.includes(c.id) && c.wait > 0 && Math.abs(c.u - 0.42) < 0.02).length === 0, 'nobody is left on the crossing'); eq(Line.sum(S).late.length, 2, 'the express does not count'); }

/* 5. The page: every script it names is there, nothing foreign but the typeface, nothing that an artifact forbids. */
const html = fs.readFileSync(path.join(here, 'index.html'), 'utf8'), scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]); eq(scripts.length, 10, 'scripts'); for (const f of scripts) { ok(fs.existsSync(path.join(here, f)), `missing ${f}`); const text = fs.readFileSync(path.join(here, f), 'utf8'); ok(!/https?:\/\/(?!www\.w3\.org)/.test(text), `${f} links to somewhere`); ok(!/\b(alert|confirm|prompt|eval|fetch)\(/.test(text), `${f} uses something that is not allowed`); }
for (const m of html.matchAll(/https?:\/\/([^/"]+)/g)) ok(/^fonts\.(googleapis|gstatic)\.com$/.test(m[1]), `foreign address ${m[1]}`); ok(html.match(/claude:search" content="([^"]+)"/)[1].length < 600, 'description too long');
console.log(pars.map(p => p.join(' ')).join('\n')); console.log(`worst day loses ${worst.toFixed(1)} minutes`);
if (bad.length) { console.log(`${bad.length} of ${n} checks fail`); console.log([...new Set(bad)].slice(0, 25).join('\n')); process.exit(1); } else console.log(`All ${n} checks hold (${Math.round((Date.now() - t0) / 1000)} s)`);
