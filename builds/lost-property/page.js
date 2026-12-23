/* Lost property: the page. Turns the state into words and pictures, and clicks into moves. */
{
const S = LostStory, G = LostLogic, A = LostArt, KEY = 'lost-property.v1';
const $ = i => document.getElementById(i);
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const btn = (cls, act, text, arg) => `<button type="button" class="${cls}" data-act="${act}"${arg !== undefined ? ` data-arg="${esc(arg)}"` : ''}>${esc(text)}</button>`;
const para = t => `<p>${esc(t)}</p>`;
let s = G.fresh(), open = null, lastHatch = '';

function load(d) {
  let saved = d && d.v ? d : null;
  if (!saved) try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (e) { saved = null; }
  if (saved && saved.v === 1 && S.NIGHTS[saved.night - 1]) s = { ...G.fresh(), ...saved };
  draw();
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* the game plays on without it */ } };
self.claude?.hot?.snapshot?.(() => s);

const who = v => v.real && (s.phase === 'end' || (G.now(s) || {}).id !== v.id || s.asked['0']) ? v.real : v.name;
const count = (n, one, many) => n === 1 ? one : many;
const words = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const num = n => words[n] || String(n);
const whom = v => who(v).replace(/^A /, 'a '); /* in the middle of a sentence */

function clock() {
  if (s.phase === 'finale' || s.phase === 'end') return [23, 40];
  if (s.phase === 'closing') return [23, 25];
  const v = G.now(s);
  if (v && v.clock) return v.clock;
  const m = 20 * 60 + 10 + (v ? s.turn * 45 : -15);
  return [Math.floor(m / 60), m % 60];
}
function hatchLabel(v) {
  if (!v) return 'The hatch, with nobody at it';
  return v.child ? 'A child looking over the counter in a bobble hat' : v.coat.face ? 'An old woman in glasses and a grey cardigan, bending down to look in through the hatch' : `${who(v)}: a coat, and hands on the counter`;
}

/* something in the book can now be answered from the shelf */
const answerable = () => s.book.some(b => { const v = G.visitor(b); return G.onShelf(s, v.want || v.later); });

function talk() {
  const night = S.NIGHTS[s.night - 1], v = G.now(s);
  if (s.phase === 'intro') {
    const l = G.letters(s), n = G.arrivals(s);
    return `<h2>${esc(night.day)}</h2>` + night.text.map(para).join('') +
      (s.watchBack ? para(S.RETURNED_WATCH) : '') +
      l.map(m => `<div class="card">${para(m.text).replace('<p>', '<p style="margin:0">')}</div>`).join('') +
      (s.night === 1 ? `<div class="said"><p><b style="font:400 18px var(--sign)">Notes for the night clerk</b></p><p>People will come to the hatch. Ask them things.</p><p>Everything lost is on the shelves. Pick a thing up, look at it properly, and read its tag.</p><p>When you’re sure, hand it over. If what they want isn’t here, say so.</p></div>` : '') +
      (n.length ? `<p class="note">New on the shelves: ${esc(n.map(i => i.name.toLowerCase()).join('; '))}.</p>` : '') +
      `<div class="acts">${btn('go', 'open', 'Open the hatch')}</div>`;
  }
  if (v) {
    const all = G.canAsk(s, v), asked = all.filter(q => s.asked[q.n]).sort((a, b) => s.asked[a.n] - s.asked[b.n]), left = all.filter(q => !s.asked[q.n]);
    let h = `<h2>${esc(who(v))}</h2>` + para(v.open) + asked.map(q => `<div class="qa"><b>${esc(q.q)}</b>${q.drawing ? `<div class="sketch">${A.ants()}</div>` : ''}${para(q.a)}</div>`).join('');
    if (s.said) h += `<div class="said" id="said">${s.said.before ? para(s.said.before) + para(s.turn + 1 < G.queue(s.night).length ? 'That was the third thing. It’s late, and there are other people waiting.' : 'That was the third thing, and it’s late.') : ''}${para(s.said.text)}</div>`;
    if (s.phase === 'visit') {
      const more = G.PATIENCE - s.wrongs;
      if (s.wrongs) h += `<p class="note">${esc(`There’s time to try ${num(more)} more ${count(more, 'thing', 'things')}.`)}</p>`;
      h += `<div class="acts">${left.map(q => btn('ask', 'ask', q.q, q.n)).join('')}</div><div class="acts">${btn('no', 'none', v.noneLabel || 'Say it isn’t here')}</div>`;
    } else h += `<div class="acts">${btn('go', 'next', s.turn + 1 < G.queue(s.night).length ? 'Next, please' : 'Shut the hatch')}</div>`;
    return h;
  }
  if (s.phase === 'closing') {
    const names = s.book.map(b => whom(G.visitor(b)));
    const list = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
    return `<h2>That’s everyone for tonight</h2>` + para(G.shelf(s).length - 1 ? `I sweep up. There ${count(G.shelf(s).length, 'is', 'are')} ${num(G.shelf(s).length)} things left on the shelves.` : 'I sweep up. There’s one thing left on the shelves.') +
      (names.length ? para(`Still waiting, in the book: ${list}.`) : para('Nobody is waiting in the book.')) +
      (answerable() ? para('I have a feeling something they want is on the shelves already. If I pick it up, I can send it on.') : '') +
      `<div class="acts">${btn('go', 'night', 'Put the light out')}</div>`;
  }
  if (s.phase === 'finale') {
    const t = G.tally(s);
    return `<h2>Wednesday 31 December, late</h2>` + para(t.left.length ? S.FINALE.some : S.FINALE.empty) +
      (answerable() ? `<p class="note">There’s still time to send things on to people in the book.</p>` : '') +
      `<div class="acts">${btn('go', 'end', S.FINALE.go.label, 'go')}${btn('no', 'end', S.FINALE.leave.label, 'leave')}</div>`;
  }
  return '';
}

function ending() {
  const f = S.FINALE[s.ending], t = G.tally(s), hasBit = s.where.mouthpiece === 'home';
  const row = i => {
    const w = s.where[i.id], v = s.who[i.id] && G.visitor(s.who[i.id]), post = s.mail.find(m => m.item === i.id && m.right);
    return `<li>${A.thing(i.id, '')}<div><b>${esc(i.name)}</b><span>${w === 'home' ? esc((post ? 'Sent on to ' : 'Handed to ') + whom(v)) + '.' : w === 'post' ? 'Posted to the wrong person.' : 'On the van to Central.'}${post && post.night === G.NIGHT_COUNT && G.visitor(post.to).reply ? ' ' + esc(G.visitor(post.to).reply) : ''}</span></div></li>`;
  };
  const line = !t.left.length ? (s.ending === 'go' ? 'Every single thing went home. The van went to Central empty.' : 'Every single thing went home but one, and that one rode in the front.') : `${t.home.length ? num(t.home.length)[0].toUpperCase() + num(t.home.length).slice(1) : 'None'} of the ${t.all.length} things went home.`;
  return `<section class="wide"><div class="frame">${s.ending === 'go' ? A.otherSide(true, 'The hatch seen from the other side: my own hands on the counter, and the open tin') : A.hatch(null, [23, 58], 'The hatch, with nobody at it')}</div><div class="talk"><h2>Wednesday 31 December, late</h2>` +
    f.text.map(para).join('') + (f.card ? `<div class="card A">${esc(f.card)}</div>` : '') + para(f.after) + para(hasBit ? S.FINALE.trumpetYes : S.FINALE.trumpetNo) +
    `<div class="acts" style="margin:0 0 16px">${btn('ask', 'listen', 'Listen to the square')}</div>` + para(S.FINALE.end) +
    `<h2 style="margin-top:34px">What the book says</h2>${para(line)}<ul class="led">${t.home.map(row).join('')}${t.left.map(row).join('')}</ul><button type="button" class="start" data-act="again">Start the week again</button></div></section>`;
}

function shelves() {
  const list = G.shelf(s).slice().sort((a, b) => (b.mine ? 1 : 0) - (a.mine ? 1 : 0));
  $('shelves').innerHTML = list.map(i => `<button type="button" data-act="look" data-arg="${i.id}" class="${i.arrives === s.night && s.night > 1 && !s.seen[i.id] ? 'new' : ''}" aria-label="${esc(i.name)}">${A.thing(i.id, '')}</button>`).join('');
  fill();
  $('sill').hidden = !s.gifts.length;
  $('gifts').innerHTML = s.gifts.map(g => `<figure title="${esc(S.GIFTS[g])}">${A.gift(g, S.GIFTS[g])}</figure>`).join('');
}
/* carry the wood to the end of the last shelf */
function fill() {
  const el = $('shelves'); el.querySelectorAll('i').forEach(i => i.remove());
  const cols = getComputedStyle(el).gridTemplateColumns.split(' ').length, n = el.children.length;
  for (let k = n % cols; k && k < cols; k++) el.insertAdjacentHTML('beforeend', '<i></i>');
}

function draw() {
  $('when').textContent = s.phase === 'end' ? 'The last night' : `${S.NIGHTS[s.night - 1].day}`;
  const end = s.phase === 'end';
  document.querySelector('.wide')?.remove();
  $('desk').hidden = $('store').hidden = end;
  if (end) $('main').insertAdjacentHTML('afterbegin', ending());
  else {
    const v = G.now(s), c = clock(), k = (v ? v.id : '') + c + (s.where.mitDarn === 'home');
    if (k !== lastHatch) { $('hatch').innerHTML = A.hatch(v, c, hatchLabel(v), s.where.mitDarn !== 'home').replace('<svg ', '<svg preserveAspectRatio="xMidYMax slice" '); lastHatch = k; }
    $('talk').innerHTML = talk(); shelves();
  }
  jump();
  save();
}

/* ---- the close look ---- */
function lookAt(id) {
  const i = G.item(id), v = G.now(s), seen = s.seen[id] || 0;
  open = id;
  $('look-t').textContent = i.name;
  const left = i.closer.filter((c, n) => !(seen & (1 << n)));
  let h = `<div class="close"><div class="pic">${A.thing(id, i.name, (id === 'watch' || id === 'mirror') ? seen & (id === 'watch' ? 1 : 2) : seen)}</div><div>${para(i.look)}${i.closer.map((c, n) => seen & (1 << n) ? para(c.see) : '').join('')}<div class="acts">${left.map(c => btn('ask', 'closer', c.do, i.closer.indexOf(c))).join('')}</div></div></div>` +
    `<div class="ticket ${i.tag.by}">${esc(i.tag.text)}</div>`;
  if (i.mine && !(v && v.id === 'agnes')) h += `<p class="note" style="margin-top:16px">${esc(s.night === 6 && s.phase === 'closing' ? S.TIN_AFTER : S.TIN_NIGHTS[s.night])}</p>`;
  else {
    h += '<div class="acts">';
    if (v && s.phase === 'visit') h += btn('go', 'give', `Hand it to ${who(v).replace(/^A /, 'the ')}`, id);
    if (!i.mine && s.book.length) h += btn('no', 'post', 'Send it to somebody in the book', id);
    h += '</div><div id="names"></div>';
  }
  $('look-b').innerHTML = h;
  if (!$('look').open) $('look').showModal();
}
function bookPage() {
  const home = S.ITEMS.filter(i => s.where[i.id] === 'home' && !i.mine);
  $('book-b').innerHTML = (s.book.length ? `<p>Waiting for something:</p><ul class="led">${s.book.map(b => { const v = G.visitor(b); return `<li>${A.hatch(v, [20, 10], '')}<div><b>${esc(who(v))}</b><span>${esc(v.note)}</span></div></li>`; }).join('')}</ul>` : '<p>Nobody is waiting for anything.</p>') +
    (home.length ? `<p style="margin-top:22px">Gone home:</p><ul class="led">${home.map(i => `<li>${A.thing(i.id, '')}<div><b>${esc(i.name)}</b><span>${esc(who(G.visitor(s.who[i.id])))}</span></div></li>`).join('')}</ul>` : '') +
    `<button type="button" class="start" data-act="ask-again">Start the week again</button>`;
}
$('times-b').innerHTML = `<dl style="margin:0">${S.TIMETABLE.map(t => `<dt>${esc(t.line)}</dt><dd>${esc(t.via)}</dd><dd class="t">${esc(t.times.join('   '))}</dd>`).join('')}</dl><p class="note" style="margin-top:18px">Times are arrivals here. No trains on 25 December. The 22.52 does not run on Sundays.</p>`;

function settle(focusSaid) {
  const el = focusSaid && $('said') || $('talk');
  const go = $('talk').querySelector('.go');
  $('live').textContent = s.said ? s.said.text : '';
  /* what was said and the button after it both have to be on the screen */
  const r = el.getBoundingClientRect(), end = (go || el).getBoundingClientRect().bottom + 16, behavior = matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth';
  if (r.top < 0) scrollBy({ top: r.top - 16, behavior }); else if (end > innerHeight) scrollBy({ top: Math.min(end - innerHeight, r.top - 8), behavior });
  if (go) go.focus({ preventScroll: true });
}
const top = () => { const r = $('desk').getBoundingClientRect(); if (r.top < 0 || r.top > innerHeight * .5) $('desk').scrollIntoView({ block: 'start' }); $('talk').querySelector('button')?.focus({ preventScroll: true }); };

const acts = {
  open() { s = G.openNight(s); draw(); top(); },
  ask(n) {
    s = G.ask(s, n); draw();
    /* move to the answer, never on to the button that sends people away */
    const q = [...$('talk').querySelectorAll('.qa')].pop(), no = $('talk').querySelector('.no'); if (!q) return;
    q.tabIndex = -1; q.focus({ preventScroll: true });
    const r = q.getBoundingClientRect(); if (r.bottom > innerHeight || r.top < 0) q.scrollIntoView({ block: 'nearest' });
    if (no && no.getBoundingClientRect().bottom > innerHeight - 12 && q.getBoundingClientRect().height + 160 < innerHeight) no.scrollIntoView({ block: 'nearest' });
  },
  none() { s = G.nothing(s); draw(); settle(true); },
  next() { s = G.next(s); draw(); top(); },
  night() { s = G.nextNight(s); draw(); top(); },
  look(id) { lookAt(id); },
  closer(n) { s.seen[open] = (s.seen[open] || 0) | (1 << +n); save(); lookAt(open); $('look-b').querySelector('button')?.focus(); },
  give(id) { $('look').close(); s = G.give(s, id); draw(); settle(true); },
  post(id) { $('names').innerHTML = `<p style="margin:16px 0 0">Send it to:</p><ul class="names">${s.book.map(b => `<li>${btn('ask', 'send', who(G.visitor(b)), b)}</li>`).join('')}</ul>`; $('names').querySelector('button').focus(); $('names').scrollIntoView({ block: 'nearest' }); },
  send(b) { const id = open; s = G.send(s, id, b); $('look').close(); draw(); $('live').textContent = 'Wrapped, tied and posted.'; toast(`Wrapped, tied and posted to ${whom(G.visitor(b))}.`); },
  end(how) { s = G.finish(s, how); draw(); scrollTo(0, 0); },
  'ask-again'() { $('book-b').insertAdjacentHTML('beforeend', `<div class="acts">${btn('go', 'again', 'Yes, back to the first night')}${btn('no', 'shut', 'No, carry on')}</div>`); $('book-b').querySelector('.start').remove(); $('book-b').querySelector('.no').focus(); },
  again() { if (playing) playing(); s = G.fresh(); lastHatch = ''; $('book').close(); draw(); scrollTo(0, 0); },
  shut() { $('book').close(); },
  listen() { square(s.where.mouthpiece === 'home'); }
};
function toast(t) { const p = document.createElement('p'); p.className = 'note'; p.textContent = t; $('talk').append(p); const r = p.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) p.scrollIntoView({ block: 'center' }); }
/* a key held down counts once */
document.addEventListener('keydown', e => { if (e.repeat && (e.key === 'Enter' || e.key === ' ') && e.target.closest('button')) e.preventDefault(); });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b) return acts[b.dataset.act](b.dataset.arg);
  if (e.target.closest('[data-close]')) return e.target.closest('dialog').close();
  if (e.target.tagName === 'DIALOG') { const r = e.target.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close(); }
});
$('look').addEventListener('close', () => { const id = open; if (s.phase !== 'end') { shelves(); $('shelves').querySelector(`[data-arg="${id}"]`)?.focus({ preventScroll: true }); } });
$('b-times').addEventListener('click', () => $('times').showModal());
$('b-book').addEventListener('click', () => { bookPage(); $('book').showModal(); });

/* on a narrow screen: one button that goes to the shelves and back */
let atShelves = false;
function jump() { const j = $('jump'); j.hidden = s.phase === 'end' || s.phase === 'intro'; j.textContent = atShelves ? 'Back to the hatch' : 'Shelves'; }
$('jump').addEventListener('click', () => (atShelves ? $('talk') : $('store')).scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }));
const seenShelves = new IntersectionObserver(es => { atShelves = es[0].isIntersecting; jump(); }, { rootMargin: '-45% 0px -45% 0px' });
seenShelves.observe($('store'));
const wide = new ResizeObserver(() => { if (s.phase !== 'end') fill(); });
wide.observe($('main'));

/* ---- midnight in the square: Auld Lang Syne, on one trumpet or by a few people singing ---- */
let ac = null, playing = null;
function square(trumpet) {
  if (playing) { playing(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = ac || new AC(); ac.resume();
  const out = ac.createGain(), dry = ac.createGain(), wet = ac.createGain(), room = ac.createConvolver(), far = ac.createBiquadFilter();
  const n = ac.sampleRate * 2.6, ir = ac.createBuffer(2, n, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2) * (i < 900 ? i / 900 : 1); }
  room.buffer = ir; dry.gain.value = .5; wet.gain.value = .34; out.gain.value = trumpet ? .5 : .55; far.type = 'lowpass'; far.frequency.value = 2600;
  far.connect(dry).connect(out); far.connect(room).connect(wet).connect(out); out.connect(ac.destination);
  const tune = [[60, 1], [65, 1.5], [65, .5], [65, 1], [69, 1], [67, 1.5], [65, .5], [67, 1], [69, 1], [65, 1.5], [65, .5], [69, 1], [72, 1], [74, 3], [74, 1], [72, 1.5], [69, .5], [69, 1], [65, 1], [67, 1.5], [65, .5], [67, 1], [69, 1], [65, 1.5], [62, .5], [62, 1], [60, 1], [65, 4.5]];
  const beat = .74, t0 = ac.currentTime + .15; let t = t0;
  const people = trumpet ? [{ c: -16, p: 0, o: 0, from: 0 }] : [{ c: -9, p: -.1, o: -12, from: 0 }, { c: 11, p: .5, o: -12, from: 14 }, { c: -14, p: -.6, o: 0, from: 14 }, { c: 5, p: .25, o: -12, from: 19 }, { c: 17, p: -.35, o: 0, from: 19 }, { c: -4, p: .7, o: 0, from: 23 }];
  const oscs = [];
  tune.forEach(([m, b], i) => {
    const len = b * beat;
    people.forEach((q, qi) => {
      if (i < q.from) return;
      const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(), pan = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(), vib = ac.createOscillator(), vg = ac.createGain();
      const hz = 440 * Math.pow(2, (m + q.o - 69) / 12), st = t + (trumpet ? 0 : (qi * 37 % 50) / 900), end = st + len * .94;
      o.type = 'sawtooth'; o.frequency.setValueAtTime(hz * (trumpet ? .985 : .97), st); o.frequency.exponentialRampToValueAtTime(hz, st + .06); o.detune.value = q.c;
      vib.frequency.value = trumpet ? 5.2 : 4.6 + qi * .3; vg.gain.setValueAtTime(0, st); vg.gain.linearRampToValueAtTime(b >= 1.5 ? 9 : 3, st + Math.min(len, .7)); vib.connect(vg).connect(o.detune);
      if (trumpet) { f.type = 'lowpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(hz * 1.5, st); f.frequency.linearRampToValueAtTime(hz * 6, st + .07); f.frequency.linearRampToValueAtTime(hz * 4, end); }
      else { f.type = 'bandpass'; f.Q.value = 1.5; f.frequency.value = 520 + qi * 45; }
      const loud = trumpet ? .22 : .3; g.gain.setValueAtTime(0, st); g.gain.linearRampToValueAtTime(loud, st + (trumpet ? .035 : .09)); g.gain.linearRampToValueAtTime(loud * .74, st + Math.min(len * .5, .3)); g.gain.setValueAtTime(loud * .74, Math.max(st + .31, end - .09)); g.gain.linearRampToValueAtTime(0, end + .05);
      if (pan.pan) pan.pan.value = q.p; o.connect(f).connect(g).connect(pan).connect(far); o.start(st); o.stop(end + .1); vib.start(st); vib.stop(end + .1); oscs.push(o);
    });
    t += len;
  });
  const b = document.querySelector('[data-act=listen]'); if (b) b.textContent = 'Stop listening';
  let timer;
  playing = () => { clearTimeout(timer); out.gain.setTargetAtTime(0, ac.currentTime, .12); oscs.forEach(o => { try { o.stop(ac.currentTime + .6); } catch (e) { /* already finished */ } }); playing = null; const x = document.querySelector('[data-act=listen]'); if (x) x.textContent = 'Listen to the square'; };
  timer = setTimeout(() => playing && playing(), (t - t0 + 2.6) * 1000);
}

if (self.claude?.hot?.ready) self.claude.hot.ready(load); else load(self.claude?.hot?.data);
}
