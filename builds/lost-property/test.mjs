import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const S = require('./story.js'), L = require('./logic.js'), A = require('./art.js');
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
ok(L.sill(p).length === Object.keys(S.GIFTS).length && L.sill(p).every(g => S.GIFTS[g]), 'perfect week misses a gift: ' + L.sill(p));
ok(p.who.umbGreen === 'nurse', 'the green umbrella should reach the nurse');

/* 5b. Small promises, each one broken once and mended. */
{
  /* everybody whose name can go in the book has a clerk's note, and no two notes are the same */
  const notes = S.VISITORS.filter(v => (v.want || v.later) && !v.kindNo && !v.ifPresent && v.id !== 'trumpet').map(v => { ok(v.note, `${v.id} has no note for the book`); return v.note; });
  ok(new Set(notes).size === notes.length, 'two notes in the book are the same');
  /* nobody says a line that somebody else has said */
  const said = new Map(), quote = /“([^”]{18,})”/g;
  for (const v of S.VISITORS) { const mine = new Set(); for (const t of [v.open, v.right, v.no, v.none, v.taken, v.reply, typeof v.card === 'string' ? v.card : '', ...v.asks.map(a => a.a), ...Object.values(v.wrong || {})]) for (const m of (t || '').matchAll(quote)) mine.add(m[1]); for (const m of mine) { ok(!said.has(m), `${v.id} and ${said.get(m)} both say “${m}”`); said.set(m, v.id); } }
  for (const v of S.VISITORS) { const own = Object.values(v.wrong || {}); ok(new Set(own).size === own.length, `${v.id} answers two different things with the same words`); }
  const until = (stop, tweak = {}) => { let s = L.fresh(); while (!stop(s)) { if (s.phase === 'intro') s = L.openNight(s); else if (s.phase === 'visit') s = (tweak.visit || L.nothing)(s); else if (s.phase === 'served') s = L.next(s); else if (s.phase === 'closing') s = L.nextNight((tweak.closing || (x => x))(s)); else break; } return s; };
  /* Wren gets her own mitten on night 5 if she missed it, and Tom still gets his turn */
  let w = until(s => s.phase === 'visit' && L.now(s).id === 'tom'); ok(w.book.includes('wren'), 'Wren should be in the book');
  w = L.give(w, 'mitDarn'); ok(w.where.mitDarn === 'home' && w.who.mitDarn === 'wren' && !w.book.includes('wren') && w.wrongs === 0 && w.phase === 'visit', 'Wren should take her own mitten on night 5');
  w = L.give(w, 'jar'); ok(w.phase === 'served' && w.said.how === 'right', 'and Tom his jar');
  /* presents that come by post reach the windowsill the next day */
  let g = until(s => s.night === 4 && s.phase === 'intro', { closing: s => s.book.includes('sorley') && L.onShelf(s, 'keyCork') ? L.send(s, 'keyCork', 'sorley') : s }); ok(g.gifts.includes('crab'), 'the crab should arrive by post');
  /* several parcels coming back make one letter, with names that sit properly in a sentence */
  let b = until(s => s.night === 7 && s.phase === 'intro', { closing: s => s.night === 6 ? L.send(L.send(L.send(s, 'jar', 'scarf'), 'hat', 'agnes'), 'lens', 'quill') : s });
  const back = L.letters(b); ok(back.length === 1 && !/ A woman/.test(back[0].text) && back[0].text.includes('Agnes Orme') && back[0].text.includes('larger'), 'returned parcels read badly: ' + back.map(x => x.text));
  /* a thumb is only pricked if the tin was opened */
  let c = until(s => s.phase === 'visit' && L.now(s).id === 'carrow'); ok(!/my thumb/.test(L.give(c, 'tinFlies').said.text), 'pricked by a tin nobody opened'); c.seen.tinFlies = 1; ok(/my thumb/.test(L.give(c, 'tinFlies').said.text), 'the thumb should hurt');
}
/* 5c. Being kind has to show: people who were served write the next day, and leave things on the windowsill. */
{
  const cards = {}; let s = L.fresh();
  const step = f => { s = f(s); };
  for (let k = 0; k < 400 && s.phase !== 'end'; k++) {
    if (s.phase === 'intro') { cards[s.night] = L.letters(s); step(L.openNight); }
    else if (s.phase === 'visit') { const v = L.now(s), w = L.truth(s, v); step(x => v.kindNo || !w ? L.nothing(x) : L.give(x, w)); }
    else if (s.phase === 'served') step(L.next);
    else if (s.phase === 'closing') step(L.nextNight);
    else step(x => L.finish(x, 'go'));
  }
  for (let n = 2; n <= L.NIGHT_COUNT; n++) ok(cards[n].length > 0 && cards[n].length < 4 && cards[n].every(c => c.right && c.text), `night ${n} of a good week should open with one to three cards, not ${cards[n].length}`);
  for (const v of S.VISITORS.filter(v => v.card)) {
    ok(v.want && v.night < L.NIGHT_COUNT, `${v.id} has a card that can never arrive`);
    const words = v.card === true ? v.reply : v.card;
    ok(words && !/received|arrived|parcel|sent/i.test(words), `${v.id} was handed it, so the card should not talk about the post: ${words}`);
  }
  /* nobody writes who went away with nothing, and nobody writes twice about the same thing */
  let none = L.openNight(L.fresh()); while (none.phase !== 'closing') none = none.phase === 'visit' ? L.nothing(none) : L.next(none);
  ok(L.letters(L.nextNight(none)).length === 0, 'a card came from somebody who was not helped');
  const posted = L.nextNight(L.send(none, 'umbDuck', 'hobday')); ok(L.letters(posted).filter(m => m.to[0] === 'hobday').length === 1, 'Mr Hobday should write once');
  /* sending things on is offered only where it helps, until it has been explained on the third night */
  ok(L.canSend(none) && L.waitingFor(none).length === 2, 'the duck and the mitten could be sent on from the first night');
  let good = L.give(L.openNight(L.fresh()), 'umbDuck'); good = L.give(L.next(good), 'mitDarn'); good = L.next(L.nothing(L.next(good)));
  ok(good.phase === 'closing' && good.book.length === 1 && !L.canSend(good), 'sending on is offered before it has been explained');
  good.night = 3; ok(L.canSend(good), 'sending on should be there from the third night');
  /* the windowsill: everything on it has a name, some words and a picture, and Mr Pike always leaves the pie */
  for (const g in S.GIFTS) ok(S.GIFTS[g].name && S.GIFTS[g].look && A.GIFTS[g], `${g} on the windowsill is not finished`);
  ok(L.sill({ ...L.fresh(), night: 7 }).join() === 'pie', 'even the worst week should end with a pie');
  ok(S.GIFTS.pie.tag.text.split(' ').every(w => S.NIGHTS[6].text[0].includes(w)), 'the tag on the pie is not the tag in the story');
}
/* 5d. The picture agrees with the words. */
{
  for (const v of S.VISITORS) {
    const before = A.hatch(v, [20, 10], ''), empty = A.hatch(null, [20, 10], '');
    ok(!before.includes('class="given'), `${v.id} has something in their hands before it is given`);
    if (v.want) ok(/class="given/.test(A.hatch(v, [20, 10], '', { thing: v.want })), `${v.id} takes ${v.want} and the picture does not show it`);
    ok(A.hatch(v, [20, 10], '', { gone: true }).length < before.length && Math.abs(A.hatch(v, [20, 10], '', { gone: true }).length - empty.length) < 40, `${v.id} is still there after leaving`);
  }
  const sky = S.NIGHTS.map(n => n.sky); ok(sky.every(k => A.hatch(null, [20, 10], '', { sky: k }).includes(`class="fall ${k}"`)), 'a night with no weather in the window');
  /* what people say about the weather is what is outside the window */
  for (const v of S.VISITORS) { const w = [v.open, v.right, v.none].join(' '); if (/sleet/.test(w)) ok(sky[v.night - 1] === 'sleet', `${v.id} talks of sleet on a night of ${sky[v.night - 1]}`); if (/coming down like stairs/.test(w)) ok(sky[v.night - 1] === 'rain', `${v.id} talks of rain on a night of ${sky[v.night - 1]}`); }
  ok(S.NOTES.length === 2, 'the notes for the clerk are missing');
  ok(/nineteen years/.test(S.FINALE.go.after) && /nineteen years/.test(S.FINALE.go.book), 'the book and the story disagree about the tin she claimed');
  ok(/fill in the date and leave the rest/.test(S.FINALE.leave.after) && S.FINALE.leave.book === S.NIGHTS[6].day + '.', 'the line for the tin she left should be the date and nothing else');
}
/* 6. Random weeks: 6,000 careless clerks. Nothing is lost, doubled or stuck. */
let seed = 7; const rnd = n => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) % n; };
const endings = {}; let watchReturned = 0, best = 0, worst = 99;
for (let g = 0; g < 6000; g++) {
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
checks += 6000;
console.log(`${checks} checks. 6,000 random weeks: ${worst} to ${best} of 27 things got home; the watch came back ${watchReturned} times; endings`, endings);
if (bad.length) { console.log(bad.slice(0, 40).join('\n')); console.log(bad.length + ' problems'); process.exit(1); }
console.log('All good.');
