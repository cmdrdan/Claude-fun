/* Across the street: parcels on your table, a clock, and the house opposite. */
(function () {
'use strict';
const $ = s => document.querySelector(s), E = Evening, W = StreetWords, make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const calm = matchMedia('(prefers-reduced-motion: reduce)'), slim = matchMedia('(max-width: 859px), (max-height: 500px)'), NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen'], cap = s => s[0].toUpperCase() + s.slice(1), first = n => n.split(' ')[0];
const DAYS = [
  { id: 'mon', name: 'Monday', seed: 1, size: 'Four parcels', text: 'The post van was in a hurry. Four parcels for the house across the street are on your kitchen table. They have names on them, but nobody wrote down which window is whose. Luckily, nobody over there ever closes the curtains.', tip: 'Read a parcel, then watch the windows. Nobody does the same thing all evening, so move the clock.' },
  { id: 'tue', name: 'Tuesday', seed: 9, size: 'Six parcels', text: 'The van has been again. Six parcels, and not all of them say what is inside.', tip: 'New today: some people tell you when they are home. A dark window means that nobody is in, or that somebody is asleep.' },
  { id: 'wed', name: 'Wednesday', seed: 10, size: 'Six parcels', text: 'Word has got round. People have started to write on their parcels where to leave them.', tip: 'New today: neighbours. “Right below me” means the window straight below. “Next door” means the window beside, on the same floor.' },
  { id: 'thu', name: 'Thursday', seed: 1, size: 'Nine parcels', text: 'There are three more windows tonight: the people on the top floor are back from their holidays.', tip: 'New today: what people hear through the ceiling. “Upstairs” means the window straight above. And from now on two people may do the same thing.' },
  { id: 'fri', name: 'Friday', seed: 1, size: 'Nine parcels', text: 'Friday is for visiting. If you hurry, you can work out who is invited.', tip: 'New today: supper guests. A guest’s own window goes dark, and the guest turns up in another window. Look at the clothes and the hair.' },
  { id: 'sat', name: 'Saturday', seed: 2, size: 'Nine parcels', text: 'It is snowing too hard to go out, so everybody is on the telephone.', tip: 'New today: calls. Two people who telephone each other pick up at the same moment. The same goes for two who watch the same programme.' },
  { id: 'sun', name: 'Sunday', seed: 2, size: 'Twelve parcels', text: 'The van does not come on Sundays. It came anyway, with twelve parcels. By now they know you over there: somebody waved.', tip: 'Nothing new today, only everything at once.' },
];
const SIZES = { small: ['Small house', 'six parcels'], middle: ['Middle house', 'nine parcels'], large: ['Large house', 'twelve parcels'] }, DAY = d => DAYS.findIndex(x => x.id === d);

/* ---- what is kept between visits ---- */
const KEY = 'street', fresh = () => ({ gifts: [], done: {}, free: {}, daily: {}, half: {}, now: null });
let store = fresh(); try { store = { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { /* no storage here: the evening still works */ }
/* now: the evening on the table. half: every evening that is begun and not finished, so that a look at another one loses nothing. A finished evening is not kept. */
const touched = s => s.trips > 0 || s.hints > 0 || s.at.some(f => f >= 0), pack = () => P && S && phase !== 'done' ? { ...S, saw: S.saw.join('') } : null;
const keep = () => { if (P && S) { const s = store.now = pack(), k = S.daily ? 'daily' : S.id; if (s && touched(s)) store.half[k] = s; else delete store.half[k]; } try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* as above */ } };
const revive = s => s && E.LEVELS[s.id] && Array.isArray(s.at) && Array.isArray(s.lock) && !s.lock.every(Boolean) ? { ...s, saw: Array.from({ length: 72 }, (_, i) => +(String(s.saw)[i] === '1')) } : null;

const house = new House($('#street')), flats = $('#flats'), list = $('#parcels'), range = $('#slide');
let P = null, S = null, held = -1, near = -1, playing = false, phase = 'home', ring = 0, hint = null, dawn = 0, dawnTo = 0, acts = null, doors = [], cards = [], banner = '', dirty = true, last = 0, drawn = 0, prompt = '', settled = false;

/* ---- names of places ---- */
const floorName = r => { const n = P.world.rows; return r === 0 ? 'top floor' : r === n - 1 ? 'bottom floor' : n === 3 ? 'middle floor' : r === 1 ? 'third floor' : 'second floor'; }, sideName = c => (P.world.cols === 2 ? ['left', 'right'] : ['left', 'middle', 'right'])[c], place = f => `${floorName(Math.floor(f / P.world.cols))}, ${sideName(f % P.world.cols)}`;
const slot = () => Math.min(71, Math.floor(S.t / 5)), doing = f => E.seen(P.world, f, S.t), about = (f, s) => { const d = P.world.flats[f].day[s]; return d === 'dark' ? 'dark' : `somebody in ${W.wears(P.world.flats[f].look)} ${W.seen(d)}${d.startsWith('supper') ? `, who has ${W.wears(P.world.flats[+d.split(':')[1]].look)}` : ''}`; };

/* ---- one evening ---- */
function open(id, seed, back, more) {
  if (P) keep(); P = E.make(id, seed); const n = P.n; S = back && back.at.length === n ? back : { id, seed, at: new Array(n).fill(-1), lock: new Array(n).fill(0), no: new Array(n).fill(0), trips: 0, hints: 0, t: id === 'mon' ? 60 : 40, saw: new Array(72).fill(0), ...more };
  held = near = -1; ring = 0; hint = null; phase = 'evening'; dawn = dawnTo = 0; acts = null; banner = ''; prompt = ''; playing = false; house.low = 0; house.set(P.world); size(); build(); see(); show('table'); draw(); keep();
}
function build() {
  flats.textContent = ''; doors = P.world.flats.map((f, i) => { const b = make('button', 'flat'); b.type = 'button'; b.append(make('span', 'tag'), make('span', 'bubble')); b.addEventListener('click', e => { if (b.dragged) { b.dragged = false; return; } const k = held; tap(i); if (!e.detail && k >= 0 && held < 0) { const j = S.at.findIndex(x => x < 0); (j < 0 ? $('#go') : cards[j]).focus(); } }); b.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -P.world.cols, ArrowDown: P.world.cols }[e.key]; if (d === undefined) return; e.preventDefault(); const j = i + d; if (j < 0 || j >= P.n || (Math.abs(d) === 1 && Math.floor(j / P.world.cols) !== f.row)) return; doors[j].focus(); if (near >= 0) closer(j); }); drag(b, () => S.at.findIndex((x, k) => x === i && !S.lock[k])); flats.append(b); return b; });
  list.textContent = ''; cards = P.names.map((name, k) => { const li = make('li'), b = make('button', 'parcel'); b.type = 'button'; const top = make('span', 'who'); top.append(make('span', 'name', name), stamp(k)); b.append(top); for (const t of P.notes[k]) b.append(make('span', 'note', t)); b.append(make('span', 'no'), make('span', 'at')); /* with the keyboard, on to the windows and back again */ b.addEventListener('click', e => { if (b.dragged) { b.dragged = false; return; } pick(k); if (!e.detail && held === k) doors[S.at[k] >= 0 ? S.at[k] : Math.max(0, doors.findIndex((_, f) => !S.at.includes(f)))].focus(); }); drag(b, () => S.lock[k] ? -1 : k); li.append(b); list.append(li); return b; });
  const know = make('li', 'know'); know.append(make('h3', '', 'Good to know')); for (const t of W.rules(P.clues.flat().map(c => c.kind))) know.append(make('p', '', t)); list.append(know);
  $('#title').textContent = heading(); range.value = S.t; paint();
}
const heading = () => { const d = DAY(S.id); return d >= 0 ? DAYS[d].name : S.daily ? 'Today’s parcels' : SIZES[S.id][0]; };
/* small stamps, for looks only */
const MOTIF = ['<path d="M9 5a7 7 0 1 0 8 11A8 8 0 0 1 9 5z"/>', '<path d="M4 14c4 1 7-1 8-5l4-3-1 4c0 5-5 8-11 4z"/><path d="M16 6l3 1-3 1z"/>', '<path d="M12 4l2 5 5 .5-4 3.500 1.200 5L12 15.500 7.800 18l1.200-5-4-3.500 5-.5z"/>', '<path d="M5 17h14v-6l-7-6-7 6z"/>', '<circle cx="12" cy="9" r="4"/><path d="M11 12h2v7h-2z"/>'], INKS = ['#b52f28', '#24568f', '#3b6e3f', '#7b3672'];
function stamp(k) { const s = make('span', 'stamp'); s.setAttribute('aria-hidden', 'true'); s.style.color = INKS[(k * 3 + S.seed) % 4]; s.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor">${MOTIF[(k * 2 + S.seed) % 5]}</svg>`; return s; }

/* ---- what the page says ---- */
function say(text) { prompt = text; const e = $('#say'); if (e.textContent !== text) e.textContent = text; }
function paint() {
  const n = P.n, left = S.at.filter(x => x < 0).length; tellFlats();
  cards.forEach((b, k) => { const f = S.at[k]; b.classList.toggle('held', held === k); b.classList.toggle('put', f >= 0); b.classList.toggle('home', !!S.lock[k]); b.setAttribute('aria-pressed', held === k); b.disabled = !!S.lock[k]; b.querySelector('.no').textContent = S.lock[k] || !S.no ? '' : P.world.flats.filter(x => S.no[k] >> x.i & 1).map(x => `Not ${place(x.i)}`).join('\n'); b.querySelector('.at').textContent = S.lock[k] ? `Delivered: ${place(f)}` : f >= 0 ? cap(place(f)) : ''; });
  $('#table').classList.toggle('ready', !left && held < 0 && phase === 'evening'); flats.classList.toggle('aim', held >= 0);
  if (!prompt) $('#say').textContent = held >= 0 ? `${P.names[held]}: tap the window you think it is.` : left === n ? 'Pick up a parcel, then tap the window it is for.' : left ? `${cap(NUM[left])} ${left === 1 ? 'parcel' : 'parcels'} still on the table. Tap a window to go up close.` : 'Every parcel has a window.';
  $('#hint').disabled = phase !== 'evening' || document.body.dataset.show !== 'table';
}
function tellFlats() { if (!P) return; const s = slot(); doors.forEach((b, f) => { const k = S.at.indexOf(f); b.who = k < 0 ? '' : near === f ? P.names[k] : first(P.names[k]); b.classList.toggle('full', k >= 0); b.classList.toggle('done', k >= 0 && !!S.lock[k]); b.classList.toggle('here', held >= 0 && S.at[held] === f); const l = `${cap(place(f))}. ${phase === 'evening' ? `${E.clock(s * 5)}: ${about(f, s)}` : ''}${P.world.flats[f].pet && doing(f) !== 'dark' ? `, with ${W.PETS[P.world.flats[f].pet][1]}` : ''}.${k >= 0 ? ` Parcel: ${P.names[k]}${S.lock[k] ? ', delivered' : ''}.` : ''}`; if (b.getAttribute('aria-label') !== l) b.setAttribute('aria-label', l); }); }
/* the clock */
function see() { const s = slot(); S.saw[s] = 1; $('#time').textContent = E.clock(s * 5); if (+range.value !== s * 5) range.value = s * 5; range.setAttribute('aria-valuetext', E.clock(s * 5)); tellFlats(); if (near >= 0) notes(); else Sound.listen(''); dirty = true; }
function clock(t, byHand, past) { const s = slot(); S.t = Math.max(0, Math.min(359.9, t)); if (past) for (let i = Math.min(s, slot()); i <= Math.max(s, slot()); i++) S.saw[i] = 1; if (byHand) play(false); if (slot() !== s || byHand) see(); }
function play(v) { if (v && S.t >= 359) { S.t = 0; see(); } playing = v; $('#play').setAttribute('aria-label', v ? 'Stop the clock' : 'Let the evening run'); $('#play').classList.toggle('on', v); if (!v && P) keep(); }

/* ---- up close to one window ---- */
/* on a phone the notes lie on the table, so that the whole picture is the room */
const under = () => near >= 0 && $('#close').parentNode === $('#stage') ? $('#close').offsetHeight + 8 : 0;
function closer(f) {
  const c = $('#close'), home = slim.matches ? $('#panel') : $('#stage'); if (near < 0 && f >= 0) { if (c.parentNode !== home) home.append(c); $('#panel').style.minHeight = slim.matches ? Math.min($('#panel').offsetHeight, innerHeight * .5) + 'px' : ''; } if (f < 0) $('#panel').style.minHeight = '';
  near = f; c.hidden = f < 0; $('#table').hidden = f >= 0 && c.parentNode === $('#panel'); if (f >= 0) notes(); size(); house.low = under(); house.look(f, calm.matches); dirty = true; paint(); if (f < 0) Sound.listen('');
}
function notes() {
  const f = P.world.flats[near], s = slot(), day = f.day, k = S.at.indexOf(near); $('#where').textContent = cap(place(near)); $('#doing').textContent = `${E.clock(s * 5)}: ${about(near, s)}${f.pet && day[s] !== 'dark' ? `. There is ${W.PETS[f.pet][1]}` : ''}.`;
  const runs = []; for (let i = 0; i < 72; i++) { if (!S.saw[i]) continue; const r = runs[runs.length - 1]; if (r && r.what === day[i] && r.to === i - 1) r.to = i; else runs.push({ what: day[i], from: i, to: i }); }
  const words = {}; for (const r of runs) { if (W.FILLERS[r.what] && !['dark', 'phone', 'tv'].includes(r.what)) continue; (words[r.what] = words[r.what] || []).push(r); }
  const span = r => r.from === 0 && r.to === 71 ? 'all evening' : r.from === 0 ? `until ${E.clock((r.to + 1) * 5)}` : r.to === 71 ? `from ${E.clock(r.from * 5)} on` : `${E.clock(r.from * 5)} to ${E.clock((r.to + 1) * 5)}`, out = Object.entries(words).map(([w, l]) => `${w.startsWith('supper') ? 'has a guest' : w === 'phone' ? 'telephone' : w === 'tv' ? 'television' : W.seen(w)} ${l.map(span).join(' and ')}`);
  $('#log').textContent = out.length ? `Seen so far: ${out.join('; ')}.` : 'Nothing special seen here so far.';
  const c = $('#strip').getContext('2d'); for (let i = 0; i < 72; i++) { const d = day[i]; c.fillStyle = !S.saw[i] ? (i % 2 ? '#5a4a70' : '#4b3d61') : d === 'dark' ? '#10142f' : d === 'tv' ? '#79c3f2' : d === 'phone' ? '#f09ab4' : d.startsWith('supper') ? '#e4703c' : d === f.sign ? '#ffb41f' : '#ffe58a'; c.fillRect(i, 0, 1, 1); } $('#now').style.left = `${(s + .5) / 72 * 100}%`;
  const back = $('#back'); back.hidden = k < 0 || !!S.lock[k] || phase !== 'evening'; if (k >= 0) back.textContent = `Take ${first(P.names[k])}’s parcel back`;
  Sound.listen(phase === 'evening' ? (day[s].startsWith('supper') ? 'phone' : day[s]) : '');
}

/* ---- parcels ---- */
function pick(k) { if (phase !== 'evening' || S.lock[k]) return; prompt = ''; ring = 0; held = held === k ? -1 : k; Sound.play('pick'); paint(); dirty = true; }
function put(k, f) { if (phase !== 'evening') return; const j = S.at.indexOf(f), was = S.at[k]; if (j >= 0 && S.lock[j]) { say(`${P.names[j]} lives there. That parcel is already delivered.`); return; } if (j >= 0 && j !== k) S.at[j] = was; S.at[k] = f; held = -1; ring = 0; prompt = ''; hint = null; Sound.play('put'); paint(); dirty = true; if (near >= 0) notes(); keep(); if (j >= 0 && j !== k && was < 0) say(`${P.names[j]}’s parcel is back on the table.`); }
function away(k) { S.at[k] = -1; held = -1; hint = null; prompt = ''; Sound.play('pick'); paint(); dirty = true; if (near >= 0) notes(); keep(); }
function tap(f) { if (phase !== 'evening') return; if (document.body.dataset.show !== 'table') begin(); if (held >= 0) put(held, f); else { prompt = ''; closer(near === f ? -1 : f); } }
/* dragging does the same as two taps */
function drag(el, who) {
  let id = null, x0 = 0, y0 = 0, k = -1, ghost = null, over = -1; const end = () => { if (ghost) ghost.remove(); ghost = null; id = null; doors.forEach(d => d.classList.remove('over')); };
  el.addEventListener('pointerdown', e => { if (e.button || phase !== 'evening' || document.body.dataset.show !== 'table') return; k = who(); if (k < 0) return; id = e.pointerId; x0 = e.clientX; y0 = e.clientY; el.dragged = false; });
  el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const dx = e.clientX - x0, dy = e.clientY - y0; if (!ghost) { if (Math.hypot(dx, dy) < 9) return; ghost = make('div', 'ghost', P.names[k]); document.body.append(ghost); try { el.setPointerCapture(id); } catch (x) { /* already gone */ } el.dragged = true; held = -1; Sound.play('pick'); } ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`; over = doors.findIndex(d => { const r = d.getBoundingClientRect(); return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom; }); const st = $('#stage').getBoundingClientRect(); if (e.clientX > st.right || e.clientY > st.bottom) over = -1; doors.forEach((d, i) => d.classList.toggle('over', i === over)); });
  el.addEventListener('pointerup', e => { if (e.pointerId !== id) return; const was = ghost, f = over, q = k; end(); if (!was) return; setTimeout(() => { el.dragged = false; }, 60); if (f >= 0) put(q, f); else if (S.at[q] >= 0) away(q); else paint(); });
  el.addEventListener('pointercancel', e => { if (e.pointerId === id) { end(); el.dragged = false; } });
}

/* ---- a hint, in three steps ---- */
function moment(c, k) { /* a time at which the clue can be seen */
  const f = P.world.flats[P.home[k]], cols = P.world.cols, up = P.world.flats[f.i - cols], down = P.world.flats[f.i + cols], when = (g, w) => g ? g.day.findIndex((d, i) => d === w && g.day[i + 1] === w) : -1, link = (kind, a, b) => { const l = P.world.links.find(l => l.kind === kind && ((l.a === a && l.b === b) || (l.a === b && l.b === a) || (l.guest === a && l.host === b) || (l.guest === b && l.host === a))); return l ? l.s + 1 : -1; }, g = c.ok ? P.home[c.who] : -1;
  const s = { sign: () => when(f, f.sign), music: () => when(f, f.sign), pet: () => f.day.findIndex(d => d !== 'dark'), late: () => c.at / 5, early: () => c.at / 5, up: () => 71, first: () => f.off, last: () => f.off - 1, latest: () => f.on - 1, above: () => when(up, c.sign), dogup: () => up.day.findIndex(d => d !== 'dark'), baby: () => when(down, 'baby'), guest: () => link('visit', f.i, g), host: () => link('visit', f.i, g), call: () => link('call', f.i, g), show: () => link('show', f.i, g), miss: () => f.on - 1 }[c.kind]; const v = s ? s() : -1; return v >= 0 ? Math.min(71, v) * 5 : -1;
}
function help() {
  if (phase !== 'evening' || document.body.dataset.show !== 'table') return; held = -1; if ($('#table').hidden) closer(-1); /* on a phone the notes lie over the parcels, and over the hint */ const wrong = S.at.findIndex((f, k) => f >= 0 && f !== P.home[k]);
  if (wrong >= 0) {
    const n = S.at.filter((f, k) => f >= 0 && f !== P.home[k]).length; if (!hint || hint.wrong !== wrong) { hint = { wrong, step: 0 }; S.hints++; }
    if (hint.step === 0) { hint.step = 1; ring = 0; say(`${cap(NUM[n])} of the parcels ${n === 1 ? 'is' : 'are'} at the wrong window. Press Hint again to see ${n === 1 ? 'which' : 'one of them'}.`); }
    else if (hint.step === 1) { hint.step = 2; ring = 1 << S.at[wrong]; if (near >= 0) closer(-1); say(`${P.names[wrong]} does not live on the ${place(S.at[wrong])}. Press Hint again to take that parcel back.`); } else { away(wrong); say(`${P.names[wrong]}’s parcel is back on the table.`); }
    paint(); dirty = true; keep(); return;
  }
  const w = P.why.find(x => S.at[x.k] !== P.home[x.k]); if (!w) { say('Everything is where it should be. Take the parcels across.'); return; } const k = w.k, name = P.names[k];
  if (!hint || hint.k !== k) { hint = { k, step: 0 }; S.hints++; } const own = P.clues[k], c = w.clue && w.clue.kind ? w.clue : own.find(x => x.mask !== undefined), after = w.how === 'link' && w.clue.from !== undefined ? w.clue.from : k;
  if (hint.step === 0) {
    hint.step = 1; ring = 0; const read = l => l.map(x => W.look(x, P.names, name)).join(' ');
    say(w.how === 'own' ? `Read ${name}’s parcel again. ${read(own.filter(x => x.mask !== undefined))}` : w.how === 'link' ? (after === k ? `Read ${name}’s parcel again. ${read([w.clue])}` : `${P.names[after]}’s parcel also tells you where ${name} lives. ${turned(w.clue, after, k)}`) : w.how === 'taken' ? `Think of ${name}. The other windows it could be all belong to somebody else.` : w.how === 'only' ? `Think of ${name}. There is a window that can be nobody else’s.` : `Think of ${name}. ${P.names[w.clue.a]} and ${P.names[w.clue.b]} have two windows between them, so those are not free.`);
  } else if (hint.step === 1) {
    hint.step = 2; if (near >= 0) closer(-1); const place = ['below', 'over', 'next', 'floor'].includes(c && c.kind), t = c && (w.how === 'own' || w.how === 'link') && !place ? moment(c, after) : -1, other = after === k ? c && c.who : after, free = w.before & ~S.at.reduce((a, f, j) => f >= 0 && j !== k ? a | 1 << f : a, 0); if (t >= 0) clock(t, true); let text = t >= 0 ? `Look across now, at ${E.clock(slot() * 5)}. ` : '';
    if (w.how === 'link' && place && other >= 0 && S.at[other] === P.home[other]) { ring = 1 << P.home[other]; text += `The marked window is ${P.names[other]}’s. `; } else if (w.how === 'only') { ring = 1 << P.home[k]; text += 'Nobody else can live at the marked window: the other parcels all rule it out. '; } else if (E.bits(free) === 1 && w.how !== 'own') { ring = free; text += t >= 0 ? '' : 'Only the marked window is left. '; if (t >= 0) ring = 0; } else { const m = w.how === 'own' && c && E.bits(c.mask) > 1 ? c.mask : free, some = E.bits(m) > 1 && E.bits(m) <= Math.max(3, P.n / 2); ring = some ? m : 0; if (some) text += 'It is one of the marked windows. '; }
    if (!ring && t < 0 && place && other >= 0) { const o = P.clues[other].find(x => x.mask !== undefined); text += o ? `${P.names[other]}’s parcel helps too. ${W.look(o, P.names, P.names[other])} ` : `First think about where ${P.names[other]} could live. `; }
    say(`${text}Press Hint again to have ${first(name)}’s parcel put at the right window.`);
  } else { put(k, P.home[k]); ring = 1 << P.home[k]; say(`${name} lives on the ${place(P.home[k])}.`); }
  paint(); dirty = true; keep();
}
/* a clue read from the other person's side */
const turned = (c, a, k) => { const x = P.names[a], y = P.names[k]; return { below: `${y} lives right below ${x}.`, over: `${y} lives right above ${x}.`, next: `They live next door to each other, on the same floor.`, floor: 'They live on the same floor.', guest: `${x} goes to ${y} for supper: look for the guest, and see whose window it is.`, host: `${y} goes to ${x} for supper: see whose light goes out meanwhile.`, call: 'Look for two people on the telephone at the same time.', show: 'Look for two rooms that turn blue from the television at the same time.', miss: `${y}’s light goes out for the night before ${x}’s comes on.` }[c.kind]; };

/* ---- taking them across ---- */
async function across() {
  if (phase !== 'evening' || S.at.some(f => f < 0)) return; play(false); closer(-1); held = -1; ring = 0; phase = 'morning'; S.trips++; const right = S.at.map((f, k) => f === P.home[k]), fresh = S.at.map((f, k) => right[k] && !S.lock[k]); acts = P.world.flats.map(() => 'dark'); show('wait'); say('Next morning you put on your boots.'); paint(); dawnTo = 1; if (calm.matches) dawn = 1; dirty = true; const wait = ms => new Promise(r => setTimeout(r, calm.matches ? Math.min(ms, 60) : ms)), here = P; await wait(1300);
  for (let f = 0; f < P.n; f++) { if (P !== here) return; const k = S.at.indexOf(f); acts[f] = S.lock[k] ? 'wave' : right[k] ? 'thanks' : 'puzzled'; const b = doors[f].lastChild; b.textContent = S.lock[k] ? '' : right[k] ? (house.rect(f).w < 68 ? 'Thanks!' : 'Thank you!') : 'Not mine!'; b.className = 'bubble ' + (S.lock[k] ? '' : right[k] ? 'yes' : 'no'); dirty = true; if (!S.lock[k]) { Sound.play(right[k] ? 'bell' : 'no'); await wait(P.n > 6 ? 240 : 380); } }
  await wait(700); if (P !== here) return; const wrong = right.map((v, k) => v ? -1 : k).filter(k => k >= 0), n = fresh.filter(Boolean).length; S.no = S.no || new Array(P.n).fill(0); right.forEach((v, k) => { S.lock[k] = v ? 1 : 0; if (!v) { S.no[k] |= 1 << S.at[k]; S.at[k] = -1; } });
  if (!wrong.length) win(); else { phase = 'result'; hint = null; const r = $('#result'); r.textContent = ''; r.append(make('h2', '', n ? `${cap(NUM[n])} ${n === 1 ? 'was' : 'were'} right` : 'Not one was right'), make('p', '', wrong.length === 1 ? `${P.names[wrong[0]]}’s parcel came back.` : `${cap(NUM[wrong.length])} parcels came back: ${wrong.map(k => P.names[k]).join(', ').replace(/, ([^,]*)$/, ' and $1')}.`), make('p', '', n ? 'The ones that were right stay where they are. You have the whole evening again for the rest. Each of them now says where it does not belong.' : 'You have the whole evening again. Each parcel now says where it does not belong.')); r.append(button('Back to the evening', 'main', () => { phase = 'evening'; dawnTo = 0; if (calm.matches) dawn = 0; acts = null; prompt = ''; clearBubbles(); show('table'); paint(); see(); })); show('result'); }
  tellFlats(); keep(); dirty = true;
}
const clearBubbles = () => doors.forEach(b => { b.lastChild.textContent = ''; b.lastChild.className = 'bubble'; }), button = (text, cls, fn) => { const b = make('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; };
function win() {
  phase = 'done'; Sound.play('done'); const d = DAY(S.id), id = S.daily ? 'daily' : S.id; if (S.daily) store.daily = { date: S.daily, trips: S.trips }; else if (d >= 0) { const o = store.done[S.id]; if (!o || S.trips < o.trips) store.done[S.id] = { trips: S.trips, hints: S.hints }; } else store.free[S.id] = (store.free[S.id] || 0) + 1;
  const signs = P.home.map((f, k) => [P.world.flats[f].sign, k]), fresh = signs.filter(([s]) => !store.gifts.includes(s)), [sign, k] = (fresh.length ? fresh : signs)[(S.seed * 7 + P.n) % (fresh.length || signs.length)], isNew = fresh.length > 0; if (isNew) store.gifts.push(sign); const finale = S.id === 'sun' && !S.daily && DAYS.every(x => store.done[x.id]);
  acts = P.world.flats.map(() => 'wave'); clearBubbles(); if (finale) banner = 'COME OVER FOR SUPPER';
  const r = $('#result'); r.textContent = ''; const trips = S.trips === 1 ? (S.hints ? 'You went across once.' : 'You went across once, without a hint. Nobody could do better.') : `You went across ${S.trips === 2 ? 'twice' : NUM[S.trips] ? NUM[S.trips] + ' times' : S.trips + ' times'}.`; r.append(make('h2', '', finale ? 'The whole house is waving' : 'Every parcel is home'), make('p', '', trips + (S.hints ? ` You used ${NUM[S.hints] || S.hints} ${S.hints === 1 ? 'hint' : 'hints'}.` : '')));
  const letter = make('div', 'letter'), pic = make('canvas', 'gift'); pic.width = pic.height = 176; pic.setAttribute('aria-hidden', 'true'); letter.append(pic); const t = make('div'); t.append(make('p', 'thanks', W.SIGNS[sign].thanks), make('p', 'from', P.names[k])); letter.append(t); r.append(letter, make('p', '', isNew ? `With the letter came ${W.SIGNS[sign].gift}. It is on your windowsill now.` : 'Your windowsill already has one of these.')); Gifts.gift(pic.getContext('2d'), sign, 88, 146, 4);
  if (finale) r.append(make('p', '', 'Supper is at seven. There is one long table on the ground floor, and a chair with your name on it. Bring only yourself.'));
  if (store.gifts.length === Gifts.KINDS.length && isNew) r.append(make('p', '', 'That was the eighteenth. Your windowsill is full.'));
  const row = make('div', 'row'); if (d >= 0 && d < 6) row.append(button(`On to ${DAYS[d + 1].name}`, 'main', () => day(d + 1))); else if (d < 0 && !S.daily) row.append(button('Another evening', 'main', () => another(S.id))); else row.append(button('Another evening', 'main', () => another('middle'))); row.append(button('The week', 'plain', week)); r.append(row); show('result');
}

/* ---- the week, and what comes after ---- */
function day(d, again) { const h = again ? null : revive(store.half[DAYS[d].id]); open(DAYS[d].id, DAYS[d].seed, h && h.seed === DAYS[d].seed ? h : null); intro(d); }
function begin() { S.met = 1; show('table'); keep(); }
const unread = () => DAY(S.id) >= 0 && !S.met && !touched(S), resume = () => unread() ? intro(DAY(S.id)) : begin();
function intro(d) {
  const i = $('#intro'); i.textContent = ''; i.append(make('h2', '', DAYS[d].name), make('p', '', DAYS[d].text), make('p', 'tip', DAYS[d].tip), button(touched(S) ? 'Back to the parcels' : 'To the parcels', 'main', () => { begin(); (list.querySelector('button:enabled') || $('#go')).focus({ preventScroll: true }); })); const c = make('canvas', 'pile'); c.setAttribute('aria-hidden', 'true'); i.append(c); show('intro'); pile(c, d);
}
/* the parcels as they lie on the table, with a mug of tea */
function pile(c, d) {
  const w = c.clientWidth, h = c.clientHeight; if (!w || h < 90) return; const q = Math.min(2, devicePixelRatio || 1), x = c.getContext('2d'), r = E.chance(d + 5), n = P.n, u = Math.min(w / 460, h / 230), rows = n < 5 ? [3, 1] : n < 7 ? [3, 2, 1] : n < 10 ? [4, 3, 2] : [5, 4, 3], mid = w * .44; c.width = w * q; c.height = h * q; x.scale(q, q);
  let base = h - 14; const bow = s => { for (const e of [-1, 1]) { x.beginPath(); x.ellipse(s + e * 7 * u, 0, 6.5 * u, 3.4 * u, -.4 * e, 0, 7); x.stroke(); } }; x.fillStyle = 'rgba(12,20,50,.28)'; x.beginPath(); x.ellipse(mid, base + 2, (rows[0] * 42 + 14) * u, 8 * u, 0, 0, 7); x.fill();
  rows.forEach((m, j) => { let tall = 0; for (let k = 0; k < m; k++) { const pw = (62 + r() * 18) * u, ph = (46 + r() * 15 - rows.length * 3) * u; x.save(); x.translate(mid + (k - (m - 1) / 2) * 82 * u, base); x.rotate((r() - .5) * .05); x.fillStyle = ['#dfb27c', '#e8c08e', '#cf9d66', '#e4b884'][Math.floor(r() * 4)]; x.fillRect(-pw / 2, -ph, pw, ph); x.fillStyle = 'rgba(90,50,20,.2)'; x.fillRect(-pw / 2, -5 * u, pw, 5 * u); x.fillStyle = '#fff1d6'; x.fillRect(-pw * .2, -ph, 3 * u, ph); x.fillRect(-pw / 2, -ph * .46, pw, 3 * u); x.fillStyle = '#fff4dc'; x.fillRect(pw * .2, -ph + 6 * u, 14 * u, 16 * u); x.fillStyle = INKS[Math.floor(r() * 4)]; x.beginPath(); x.arc(pw * .2 + 7 * u, -ph + 14 * u, 4 * u, 0, 7); x.fill(); if (j === rows.length - 1 || k === 0 || k === m - 1) { x.translate(-pw * .2 + 1.5 * u, -ph - 2 * u); x.strokeStyle = '#d8342c'; x.lineWidth = 2.6 * u; bow(0); } x.restore(); tall = Math.max(tall, ph); } base -= tall - 5 * u; });
  const mx = Math.min(w - 40 * u, mid + (rows[0] * 41 + 58) * u), my = h - 11; x.strokeStyle = x.fillStyle = '#fff4dc'; x.beginPath(); x.roundRect(mx - 22 * u, my - 42 * u, 40 * u, 42 * u, 6 * u); x.fill(); x.lineWidth = 6 * u; x.beginPath(); x.arc(mx + 18 * u, my - 21 * u, 10 * u, -1.5, 1.5); x.stroke(); x.fillStyle = '#d8342c'; x.fillRect(mx - 22 * u, my - 29 * u, 40 * u, 7 * u); x.fillStyle = '#8a4a26'; x.beginPath(); x.ellipse(mx - 2 * u, my - 41 * u, 17 * u, 3.4 * u, 0, 0, 7); x.fill();
}
function another(size) { const h = revive(store.half[size]); if (h) { open(size, h.seed, h); return; } const seed = 100 + (store.free[size] || 0) * 3 + (store.shift = (store.shift || 0) + 1); open(size, seed); }
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
function daily() { const d = new Date(), { level, seed } = E.ofDay(d.getFullYear(), d.getMonth(), d.getDate()), h = revive(store.half.daily); open(level, seed, h && h.seed === seed && h.id === level ? h : null, { daily: today() }); }
/* the same evening from the beginning */
function again() { const d = DAY(S.id); if (d >= 0) day(d, true); else open(S.id, S.seed, null, S.daily ? { daily: S.daily } : null); }
function week() {
  play(false); if (near >= 0) closer(-1); const w = $('#week'); w.textContent = ''; w.append(make('h2', '', 'The week')); const half = k => { const s = revive(store.half[k]); return s && `${s.at.filter(f => f >= 0).length} of ${s.at.length} parcels placed`; };
  const next = DAYS.findIndex(d => !store.done[d.id]); if (phase !== 'done') { const row = make('div', 'row'); row.append(phase === 'evening' ? unread() && next < 0 ? button('Another evening', 'main', () => another('middle')) : button(unread() ? `On to ${heading()}` : 'Back to the parcels', 'main', resume) : button('Back', 'main', () => show('result'))); if (touched(S)) row.append(button('Start this evening again', 'plain', again)); w.append(row); }
  const ol = make('ol', 'days'); DAYS.forEach((d, i) => { const li = make('li'), b = button('', 'day' + (store.done[d.id] ? ' done' : '') + (i === next ? ' next' : ''), () => day(i)); b.append(make('span', 'dn', d.name), make('span', 'ds', half(d.id) || (store.done[d.id] ? (store.done[d.id].trips === 1 ? 'delivered in one trip' : `delivered in ${NUM[store.done[d.id].trips] || store.done[d.id].trips} trips`) : d.size.toLowerCase()))); li.append(b); ol.append(li); }); w.append(ol);
  w.append(make('h2', '', 'More evenings')); const row = make('div', 'more'), t = store.daily.date === today(), h = store.half.daily; const add = (a, b, fn) => { const x = button('', 'day', fn); x.append(make('span', 'dn', a), make('span', 'ds', b)); row.append(x); }; add('Today’s parcels', (h && h.daily === today() && half('daily')) || (t ? 'delivered' : 'the same for everybody'), daily); for (const s in SIZES) add(SIZES[s][0], half(s) || SIZES[s][1], () => another(s)); w.append(row);
  w.append(make('h2', '', 'Your windowsill')); const c = make('canvas', 'sill'); c.setAttribute('role', 'img'); c.setAttribute('aria-label', store.gifts.length ? `On your windowsill: ${store.gifts.map(g => W.SIGNS[g].gift).join(', ')}.` : 'Your windowsill is empty.'); w.append(c, make('p', '', store.gifts.length ? `${cap(NUM[store.gifts.length])} of eighteen presents: ${store.gifts.map(g => W.SIGNS[g].gift).join(', ')}.` : 'Nothing here yet. Every house you finish sends you a present.')); if (slim.matches) { const s = button(Sound.on ? 'Turn the sound off' : 'Turn the sound on', 'plain', () => { $('#sound').click(); s.textContent = Sound.on ? 'Turn the sound off' : 'Turn the sound on'; }); w.append(s); }
  show('week'); sill(c); w.scrollTop = 0;
}
function sill(c) { const wide = c.clientWidth || 300, per = Math.max(6, Math.min(9, Math.floor(wide / 46))), rows = Math.ceil(18 / per), high = rows * 58, d = Math.min(2, devicePixelRatio || 1); c.style.height = high + 'px'; c.width = wide * d; c.height = high * d; const x = c.getContext('2d'); x.scale(d, d); for (let r = 0; r < rows; r++) { x.fillStyle = '#fbf0dc'; x.fillRect(0, r * 58 + 50, wide, 6); x.fillStyle = '#c9b6a4'; x.fillRect(0, r * 58 + 55, wide, 2.5); } Gifts.KINDS.forEach((k, i) => { const X = (i % per + .5) * wide / per, Y = Math.floor(i / per) * 58 + 50; if (store.gifts.includes(k)) Gifts.gift(x, k, X, Y, 1.35); else { x.fillStyle = 'rgba(251,240,220,.22)'; x.beginPath(); x.arc(X, Y - 5, 2.4, 0, 7); x.fill(); } }); }

/* ---- which part of the table is showing ---- */
function show(what) { if (near >= 0 && what !== 'table') closer(-1); document.body.dataset.show = what; for (const id of ['intro', 'result', 'week']) $('#' + id).hidden = id !== what; $('#table').hidden = what !== 'table' && what !== 'wait'; $('#clock').inert = what !== 'table'; const open = what === 'week'; $('#menu').setAttribute('aria-expanded', open); size(); if (P) paint(); const box = $('#' + (what === 'wait' ? 'table' : what)); box.scrollTop = 0; dirty = true; if (settled && what !== 'table' && what !== 'wait') { const h = box.querySelector('h2'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } } }

/* ---- drawing ---- */
function size() { const r = $('#stage').getBoundingClientRect(); if (r.width < 2 || r.height < 2) return; if (house.w !== r.width || house.h !== r.height) { house.low = under(); house.size(r.width, r.height); } dirty = true; }
/* a name has to fit under its window: first in smaller letters, then cut short, and on the smallest screens only its first letter, which nobody shares */
const ruler = document.createElement('canvas').getContext('2d'), widths = new Map(), wide = s => { if (!widths.has(s)) { ruler.font = '100px Allerta, "Trebuchet MS", "Gill Sans", sans-serif'; widths.set(s, ruler.measureText(s).width / 100); } return widths.get(s); };
function label(b, r) { const tag = b.firstChild, room = r.w * 1.09 - 3, most = r.w < 112 ? 12.5 : 15, fit = b.who ? (room - (r.w < 112 ? 9 : 19)) / wide(b.who) : most, one = fit < 11 && room < 46, t = one ? b.who[0] : b.who || '', px = one ? '12px' : Math.max(11, Math.min(most, fit)).toFixed(1) + 'px'; if (tag.textContent !== t) tag.textContent = t; if (tag.style.fontSize !== px) tag.style.fontSize = px; }
function lay() { doors.forEach((b, i) => { const r = house.rect(i); label(b, r);
    const old = b.geometry;
    if (old && old.x === r.x && old.y === r.y && old.w === r.w && old.h === r.h && old.s === r.s) return;
    b.geometry = { ...r };
    b.style.transform = `translate(${r.x.toFixed(1)}px, ${r.y.toFixed(1)}px)`; b.style.width = r.w.toFixed(1) + 'px'; b.style.height = (r.h + 14 * r.s).toFixed(1) + 'px'; b.classList.toggle('small', r.w < 112); b.classList.toggle('snug', r.w < 68); b.classList.toggle('tiny', r.w < 50); }); }
function draw() { if (!P) return; const s = slot(); house.draw({ t: S.t, time: performance.now() / 1000, dawn, acts: acts || P.world.flats.map(f => f.day[s]), ring, tags: S.at.reduce((a, f) => f >= 0 ? a | 1 << f : a, 0), still: calm.matches, banner }); lay(); dirty = false; }
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000); last = now; if (!P) return; let quick = house.step(dt); if (quick) dirty = true; if (dawn !== dawnTo) { dawn += Math.sign(dawnTo - dawn) * Math.min(Math.abs(dawnTo - dawn), dt / 1.1); quick = dirty = true; }
  if (playing && phase === 'evening') { const s = slot(); S.t += dt * 5; if (S.t >= 359.9) { S.t = 359.9; play(false); } if (slot() !== s) see(); }
  if (quick || dirty || (!calm.matches && now - drawn > 66)) { drawn = now; draw(); }
}

/* ---- buttons ---- */
$('#play').addEventListener('click', () => { if (phase === 'evening') play(!playing); }); $('#less').addEventListener('click', () => clock(slot() * 5 - 5, true)); $('#moreT').addEventListener('click', () => clock(slot() * 5 + 5, true));
/* whoever drags the moon sees everything it passes; a tap further along is a jump */
let drags = false; range.addEventListener('pointerdown', () => { drags = null; }); for (const x of ['pointerup', 'pointercancel']) addEventListener(x, () => { drags = false; }); range.addEventListener('input', () => { const t = +range.value, past = drags || (drags === null && Math.abs(t - slot() * 5) <= 15); if (drags === null) drags = true; clock(t, true, past); }); range.addEventListener('change', keep); range.addEventListener('keydown', e => { const d = { PageUp: 30, PageDown: -30 }[e.key]; if (d) { e.preventDefault(); clock(slot() * 5 + d, true); } });
$('#hint').addEventListener('click', help); $('#menu').addEventListener('click', () => { if (document.body.dataset.show === 'week' && P && (phase === 'evening' || phase === 'result' || phase === 'done')) phase === 'evening' ? resume() : show('result'); else if (phase !== 'morning') week(); }); $('#go').addEventListener('click', across);
$('#leave').addEventListener('click', () => { const f = near; closer(-1); doors[f].focus({ preventScroll: true }); }); $('#back').addEventListener('click', () => { const k = S.at.indexOf(near); if (k >= 0) away(k); });
const soundText = () => { $('#sound').setAttribute('aria-pressed', Sound.on); $('#sound').textContent = Sound.on ? 'Sound on' : 'Sound off'; }; $('#sound').addEventListener('click', () => { Sound.turn(!Sound.on); soundText(); if (near >= 0) notes(); keep(); if (Sound.on && near < 0) { Sound.play('bell'); if (phase === 'evening') say('Go up close to a window to hear what goes on inside.'); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (held >= 0) { held = -1; prompt = ''; paint(); } else if (near >= 0) $('#leave').click(); else if (document.body.dataset.show === 'week' && P) { $('#menu').click(); $('#menu').focus(); } } if (e.key === ' ' && e.target === document.body && phase === 'evening' && document.body.dataset.show === 'table') { e.preventDefault(); play(!playing); } });
document.addEventListener('visibilitychange', () => { Sound.hush(document.hidden); if (document.hidden && P && phase === 'evening') keep(); last = performance.now(); }); new ResizeObserver(size).observe($('#stage')); calm.addEventListener('change', () => { dirty = true; });

/* ---- start ---- */
let begun = false;
function start(data) {
  if (begun) return; begun = true; const now = (data && data.now) || store.now; if (data && data.store) store = data.store;
  requestAnimationFrame(frame);
  store = { ...fresh(), ...store }; const s = revive(now), d = s ? DAY(s.id) : -1; if (s) { try { open(s.id, s.seed, s); if (unread()) store.done[s.id] ? week() : intro(d); settled = true; return; } catch (e) { P = null; } }
  const next = DAYS.findIndex(d => !store.done[d.id]); if (next === 0) day(0); else { day(next < 0 ? 0 : next); week(); } settled = true;
}
for (const f of ['Allerta', 'Allerta Stencil']) document.fonts?.load?.(`20px "${f}"`).then(() => { widths.clear(); dirty = true; }).catch(() => {});
self.claude?.hot?.snapshot?.(() => ({ store, now: pack() }));
if (self.claude?.hot?.ready) self.claude.hot.ready(start); else start(self.claude?.hot?.data);
window.Street = { get state() { return { P, S, held, near, phase, playing, ring }; }, open, day, across, clock, help, put };
})();
