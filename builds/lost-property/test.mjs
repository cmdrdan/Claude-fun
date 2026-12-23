import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const S = require('./story.js'), L = require('./logic.js');
let checks = 0; const bad = [];
const ok = (c, m) => { checks++; if (!c) bad.push(m); };

/* 1. Every fact an object is given is written on the object, word for word. */
for (const i of S.ITEMS) {
  const words = [i.name, i.look, ...i.closer.map(c => c.see), i.tag.text].join('\n');
  for (const k in i.facts) ok(words.includes(i.facts[k][1]), `${i.id}.${k}: "${i.facts[k][1]}" is not in the object's text`);
}
/* 2. Every clue a visitor gives is in what they say. */
for (const v of S.VISITORS) {
  const words = [v.open, ...v.asks.map(a => a.a)].join('\n');
  for (const c of v.clues) ok(words.includes(c.q), `${v.id}: clue "${c.q}" is not in their words`);
  ok(v.none && v.no, `${v.id} has no refusal text`);
  if (v.want) ok(S.ITEMS.some(i => i.id === v.want), `${v.id} wants something that does not exist`);
  for (const w of Object.keys(v.wrong || {})) { ok(S.ITEMS.some(i => i.id === w), `${v.id}: wrong text for unknown ${w}`); ok(w !== v.want, `${v.id}: wrong text for the right thing`); }
}
/* 3. Uniqueness: of everything that could ever be on the shelf that night, exactly the right thing fits all the clues.
      Taken over the largest possible shelf, so it also holds for every smaller one. */
for (const v of S.VISITORS) {
  const could = S.ITEMS.filter(i => i.arrives <= v.night);
  const fits = could.filter(i => { const f = L.facts(i); return v.clues.every(c => { try { return !!c.t(f); } catch { return false; } }); }).map(i => i.id);
  if (v.want) ok(fits.length === 1 && fits[0] === v.want, `${v.id}: clues fit [${fits}], should fit only ${v.want}`);
  else ok(fits.length === 0, `${v.id}: nothing should fit, but [${fits}] does`);
  if (v.want) ok(S.ITEMS.find(i => i.id === v.want).arrives <= v.night, `${v.id} comes before their thing does`);
}
/* 4. Train and day facts agree with the timetable and calendar. */
const times = { Coast: S.TIMETABLE[0].times, Hill: S.TIMETABLE[1].times };
for (const i of S.ITEMS) {
  const f = L.facts(i);
  if (f.train) ok(times[f.line].includes(f.train), `${i.id}: the ${f.train} is not a ${f.line} train`);
  const m = i.tag.text.match(/(Mon|Tue|Wed|Thu|Fri|Sat|Sun) (\d+) Dec/);
  if (m) ok(new Date(Date.UTC(1975, 11, +m[2])).toUTCString().startsWith(m[1]), `${i.id}: ${m[0]} is the wrong weekday for 1975`);
  for (const t of i.tag.text.match(/\d\d\.\d\d/g) || []) ok([...times.Coast, ...times.Hill].includes(t), `${i.id}: no such train as the ${t}`);
  if (i.tag.by === 'P') { /* Mr Pike works days, so a thing found on an evening train is brought in the next day */
    const day = i.tag.text.slice(0, 3), order = ['Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed'], n = order.indexOf(day) + 1;
    const t = (i.tag.text.match(/\d\d\.\d\d/) || [])[0];
    ok(n <= i.arrives, `${i.id}: found ${day} but on the shelf by night ${i.arrives}`);
    if (t && +t >= 18) ok(n < i.arrives, `${i.id}: found on the ${t} on ${day}, after Mr Pike went home`);
  }
}
S.NIGHTS.forEach((n, k) => { const [d, num] = n.day.split(' '); ok(new Date(Date.UTC(1975, 11, +num)).getUTCDay() === ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].indexOf(d), `night ${k + 1} weekday`); });
{ const marks = 6 * 12 + 8, served = 6 * 12 + 9; ok(L.facts(L.item('mirror')).months === marks && served - marks === 1 && 84 - served === 3, 'the mirror sums'); }

/* 5. A perfect week: everything goes home. */
function perfect() {
  let s = L.fresh();
  for (;;) {
    if (s.phase === 'intro') s = L.openNight(s);
    else if (s.phase === 'visit') {
      for (const vid of [...s.book]) { const v = L.visitor(vid), w = v.want || v.later; if (L.onShelf(s, w)) s = L.send(s, w, vid); }
      const v = L.now(s), t = L.truth(s, v);
      s = v.kindNo ? L.nothing(s) : t ? L.give(s, t) : L.nothing(s);
      ok(s.phase === 'served', `${v.id} was not served`);
    } else if (s.phase === 'served') s = L.next(s);
    else if (s.phase === 'closing') s = L.nextNight(s);
    else if (s.phase === 'finale') s = L.finish(s, 'go');
    else return s;
  }
}
const p = perfect(), t = L.tally(p);
ok(t.left.length === 0, 'perfect week leaves: ' + t.left.map(i => i.id));
ok(p.gifts.length === Object.keys(S.GIFTS).length, 'perfect week misses a gift');
ok(p.who.umbGreen === 'nurse', 'the green umbrella should reach the nurse');

/* 6. Random weeks: 20,000 careless clerks. Nothing is lost, doubled or stuck. */
let seed = 7; const rnd = n => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) % n; };
const endings = {}; let watchReturned = 0, best = 0, worst = 99;
for (let g = 0; g < 20000; g++) {
  let s = L.fresh(), steps = 0;
  while (s.phase !== 'end' && steps++ < 500) {
    if (s.phase === 'intro') s = L.openNight(s);
    else if (s.phase === 'visit') {
      const sh = L.shelf(s), r = rnd(10);
      if (r < 2 && s.book.length && sh.length) s = L.send(s, sh[rnd(sh.length)].id, s.book[rnd(s.book.length)]);
      else if (r < 3) s = L.nothing(s);
      else if (r < 6) { const w = L.truth(s, L.now(s)); s = w ? L.give(s, w) : L.nothing(s); }
      else s = L.give(s, sh[rnd(sh.length)].id);
    } else if (s.phase === 'served') { if (!s.said.text) bad.push('silent visitor ' + L.now(s).id); s = L.next(s); }
    else if (s.phase === 'closing') { s = L.nextNight(s); for (const m of L.letters(s)) if (!m.text) bad.push('blank letter from ' + m.to); }
    else if (s.phase === 'finale') { if (!L.onShelf(s, 'tin')) bad.push('the tin went missing'); s = L.finish(s, rnd(2) ? 'go' : 'leave'); }
  }
  if (s.phase !== 'end') { bad.push('stuck in ' + s.phase); break; }
  const tl = L.tally(s); if (tl.home.length + tl.left.length !== 27) { bad.push('things went missing'); break; }
  if (s.watchBack) watchReturned++;
  best = Math.max(best, tl.home.length); worst = Math.min(worst, tl.home.length); endings[s.ending] = (endings[s.ending] || 0) + 1;
}
checks += 20000;
console.log(`${checks} checks. 20,000 random weeks: ${worst} to ${best} of 27 things got home; the watch came back ${watchReturned} times; endings`, endings);
if (bad.length) { console.log(bad.slice(0, 40).join('\n')); console.log(bad.length + ' problems'); process.exit(1); }
console.log('All good.');
