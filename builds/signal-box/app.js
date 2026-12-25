/* App: puts the railway, the picture, the cabin and the player together. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id), L = globalThis.Line, X = globalThis.Boxes, B = globalThis.Bells, W = globalThis.Words, Scene = globalThis.Scene, Stock = globalThis.Stock, Plan = globalThis.Plan, Sound = globalThis.Sound;
  const KEY = 'signal-box-1', calm = matchMedia('(prefers-reduced-motion: reduce)'), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  let S = null, no = 1, mem = { open: 1, last: 1, best: {}, sound: true }, clock = 0, fast = false, later = [], inst = {}, lever = {}, taps = null, said = null, idle = 0, hinted = null, guide = false, moved = false, ended = false, met = new Set();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* works without */ } }
  function load() { try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && Number.isInteger(o.open)) { mem = { open: clamp(o.open, 1, 1e6), last: clamp(o.last | 0, 1, 1e6), best: o.best && typeof o.best === 'object' ? o.best : {}, sound: o.sound !== false }; } } catch (e) { /* works without */ } }
  const shiftOf = n => (n <= X.SHIFTS.length ? X.SHIFTS[n - 1] : X.another(n - X.SHIFTS.length));

  /* ---------- a shift begins ---------- */
  function begin(n) {
    no = n; mem.last = n; save(); const sh = shiftOf(n); S = L.make(sh, n); later = []; taps = null; said = null; idle = 0; hinted = null; fast = false; $('b-fast').setAttribute('aria-pressed', 'false'); guide = n === 1; ended = false; puffs = []; arms = new Map(); hold = null; view.x = null;
    $('place').textContent = S.box.name; $('shift').textContent = sh.name; document.body.classList.toggle('dark', S.box.id === 'fell'); cabin(); size(); Sound.ambience(sh.night ? 'night' : S.box.id); base = n <= W.NEW.length ? W.NEW[n - 1][1] : `Day ${n - X.SHIFTS.length} at ${S.box.name}. ${S.trains.length} trains.`; baseUntil = clock + 9; words(); slip();
  }

  /* ---------- the cabin ---------- */
  const planWidth = () => { const p = $('plan'), w = p.clientWidth, h = p.clientHeight; return w && h ? Math.max(300, w * 108 / h) : 560; };
  const DIAL = '<svg viewBox="0 0 100 62" aria-hidden="true"><path d="M4 56A46 46 0 0 1 96 56Z" fill="#f6eed8"/><path d="M50 56 4 56A46 46 0 0 1 24.9 18Z" fill="#3f9a63"/><path d="M50 56 75.1 18A46 46 0 0 1 96 56Z" fill="#c7382f"/><path d="M4 56A46 46 0 0 1 96 56" fill="none" stroke="#d9b45a" stroke-width="5"/><path class="needle" d="M47.6 56 50 14 52.4 56Z" fill="#17262a"/><circle cx="50" cy="55" r="6" fill="#d9b45a"/><path d="M2 58H98" stroke="#d9b45a" stroke-width="5"/></svg>';
  let keyAt = -1e4;
  function cabin() {
    const shelf = $('shelf'), plan = $('plan'), three = !!S.near.N; shelf.classList.toggle('three', three); shelf.querySelectorAll('.inst').forEach(e => e.remove()); inst = {};
    for (const s of ['W', 'N', 'E']) {
      const q = S.near[s]; if (!q) continue; const box = el('div', 'inst'), h = el('h2'), dots = el('span', 'dots'), dials = el('div', 'dials'), ring = el('div', 'ring'), key = el('button', 'key'), book = el('button', 'book', 'Codes'); h.append(el('span', '', q.name), dots, book);
      const dial = t => { const d = el('div', 'dial'); d.innerHTML = DIAL; const w = el('div'); w.append(el('span', '', t), el('b')); d.append(w); dials.append(d); return { needle: d.querySelector('.needle'), text: d.querySelector('b'), was: '' }; }; const from = dial('From there'), to = dial('To there');
      key.type = book.type = 'button'; key.setAttribute('aria-label', `Ring the bell in ${q.name}`); book.setAttribute('aria-label', `Bell codes for ${q.name}`); ring.append(key); box.append(h, dials, ring); if (s === 'E') plan.after(box); else plan.before(box); inst[s] = { box, dots, key, from, to, busy: 0, until: 0, lit: null };
      key.addEventListener('pointerdown', e => { e.preventDefault(); key.focus({ preventScroll: true }); tap(s); }); key.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); keyAt = performance.now(); tap(s); } }); key.addEventListener('click', e => { if (e.detail === 0 && !e.pointerType && performance.now() - keyAt > 700) tap(s); }); book.onclick = () => codes(s);
    }
    const F = $('frame'); F.replaceChildren(); lever = {}; F.style.setProperty('--half', S.box.levers.length > 7 ? Math.ceil(S.box.levers.length / 2) : S.box.levers.length);
    for (const l of S.box.levers) { const b = el('button', 'lever ' + l.kind); b.type = 'button'; b.dataset.n = l.n; b.tabIndex = l.n === 1 ? 0 : -1; b.setAttribute('aria-pressed', S.f.out[l.n]); b.setAttribute('aria-label', `Lever ${l.n}, ${l.name}`); const sh = el('span', 'shaft'); sh.append(el('i', 'rod'), el('i', 'grip'), el('i', 'catch'), el('span', 'num', l.n)); b.append(el('i', 'slot'), sh, el('span', 'lab', l.name)); b.onclick = () => pull(l.n); F.append(b); lever[l.n] = b; }
    Plan.make($('plan'), S, planWidth()); dials();
  }
  $('frame').addEventListener('keydown', e => { const k = { ArrowRight: 1, ArrowLeft: -1, Home: -99, End: 99 }[e.key], at = document.activeElement.closest && document.activeElement.closest('.lever'); if (!k || !at) return; e.preventDefault(); const list = [...$('frame').children], to = list[clamp(list.indexOf(at) + k, 0, list.length - 1)]; list.forEach(b => { b.tabIndex = b === to ? 0 : -1; }); to.focus(); });
  const STATE = { blocked: ['Closed', 0], clear: ['Line clear', -56], train: ['Train on it', 56], freeing: ['Train on it', 56], wagons: ['Train on it', 56] };
  function dials() { for (const s in inst) { const q = S.near[s]; for (const [d, w] of [[inst[s].from, q.in], [inst[s].to, q.out]]) if (d.was !== w.state) { d.was = w.state; const [t, a] = STATE[w.state]; d.text.textContent = t; d.needle.style.transform = `rotate(${a}deg)`; } } }
  const show = (s, n, mine) => { const d = inst[s].dots; d.classList.toggle('mine', !!mine); d.replaceChildren(...n.map(g => el('i', g ? 'gap' : ''))); };
  const pattern = c => { const r = []; B.groups(c).forEach((g, j) => { for (let i = 0; i < g; i++) r.push(j > 0 && i === 0); }); return r; };

  /* ---------- levers ---------- */
  function pull(n) { wake(); if (S.over || !S.lever[n]) return; baseUntil = 0; const ok = L.pull(S, n); if (ok) { idle = 0; hinted = null; Sound.lever(S.f.out[n]); if (S.lever[n].kind === 'gate') Sound.gate(); } drain(); }
  function shake(n, by) { const b = lever[n]; b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); for (const [m] of by) { lever[m].classList.add('by'); after(2.6, () => lever[m] && lever[m].classList.remove('by')); } Sound.held(); }

  /* ---------- bells ---------- */
  function tap(s) {
    wake(); if (S.over) return; if (taps && taps.s !== s) finish(); const t = performance.now() / 1000; if (!taps) taps = { s, at: [] }; taps.at.push(t); taps.end = clock + B.patience(taps.at, L.expect(S, s)); Sound.key(); Sound.bell(s, true); idle = 0; baseUntil = 0;
    const gap = taps.at.slice(1).map((v, i) => v - taps.at[i]), k = taps.at.length; show(s, [false, ...gap.map(v => v > 0.3 && v > 1.4 * Math.min(0.5, ...gap))], true); const key = inst[s].key; key.classList.add('down'); setTimeout(() => key.classList.remove('down'), 90); if (k > 16) finish();
  }
  function finish() { const { s, at } = taps; taps = null; send(s, B.read(at, undefined, L.expect(S, s)), at.length); }
  function send(s, code, n) { hinted = null; if (!code) { const m = S.near[s].now; say(`That was ${n === 1 ? 'one beat' : n + ' beats'}, and no code sounds like that. ${m ? `${S.near[s].name} is waiting for ${W.beats(m.code)}.` : 'Mind the pauses, or touch Codes.'}`, 'no'); inst[s].until = clock + 1.2; return; } show(s, pattern(code), true); inst[s].until = clock + 1.6; L.ring(S, s, code); drain(); }
  /* between the rings the lamps show what this box is still waiting for */
  function rest() { for (const s in inst) { const i = inst[s], m = S.near[s].now, c = m && m.text ? m.code : ''; if (i.busy || (taps && taps.s === s) || clock < i.until) { i.lit = null; continue; } if (i.lit !== c) { i.lit = c; show(s, c ? pattern(c) : []); } } }
  function play(s, code, mine) { const T = B.times(code), p = pattern(code); inst[s].busy++; T.forEach((t, i) => after(t, () => { if (!inst[s]) return; if (mine) { Sound.key(); Sound.bell(s, true); } else Sound.bell(s); if (mine || !taps || taps.s !== s) show(s, p.slice(0, i + 1), mine); const k = inst[s].key; k.classList.remove('struck'); void k.offsetWidth; k.classList.add('struck'); })); after(B.long(code) + 0.12, () => { if (inst[s]) { inst[s].busy--; inst[s].until = Math.max(inst[s].until, clock + (mine ? 1.2 : 0.9)); } }); return B.long(code) + 0.2; }
  const NAMES = { offer: 'Is the line clear for', other: 'News' };
  function codes(s) {
    wake(); const box = $('codes'); box.replaceChildren(); $('card-h').textContent = `Ring to ${S.near[s].name}`; const kinds = new Set(S.trains.map(t => t.kind)), list = Object.keys(B.CODES).filter(c => { const [w, k] = B.CODES[c]; return w === 'offer' ? kinds.has(k) : w === 'nolamp' ? no >= 6 : w === 'danger' ? no >= 9 : true; });
    for (const part of ['offer', 'other']) { box.append(el('p', '', part === 'offer' ? `${NAMES.offer} …` : NAMES.other)); for (const c of list) { const [w, k, text] = B.CODES[c]; if ((w === 'offer') !== (part === 'offer')) continue; const b = el('button'), d = el('span', 'dots'); b.type = 'button'; d.append(...pattern(c).map(g => el('i', g ? 'gap' : ''))); b.append(d, el('span', '', w === 'offer' ? W.an(X.KIND[k].name) : text)); b.setAttribute('aria-label', `${w === 'offer' ? `Is the line clear for ${W.an(X.KIND[k].name)}` : text}: ${B.say(c)}`); b.onclick = () => { $('card').close(); const wait = play(s, c, true); after(wait, () => send(s, c)); }; box.append(b); } }
    open($('card'));
  }

  /* ---------- words ---------- */
  let base = '', baseUntil = 0;
  const after = (t, f) => later.push({ t: clock + t, f });
  function say(text, tone) { said = { text, tone, until: clock + (tone === 'no' ? Math.max(4.5, text.length * 0.075) : Math.max(3, text.length * 0.055)) }; words(); }
  /* the open question: what a box next door is still waiting for */
  function open1() { let best = null; for (const s in S.near) { const m = S.near[s].now; if (m && m.text && (!best || m.t < best.t)) best = { t: m.t, text: m.text, s, m }; } return best; }
  let shown = ''; function words() {
    let text = '', tone = ''; const q = open1(); if (guide && !hinted && !S.over && idle < 0.8 && shown && !(said && clock < said.until)) return; if (said && clock < said.until) { text = said.text; tone = said.tone || ''; } else if (hinted) text = hinted.text; else if (q) { const no = q.m.type === 'offer' && L.mayAccept(S, S.near[q.s]); text = `${q.text} ${no ? (S.near[q.s].in.state === 'freeing' ? '' : `Not yet: ${W.lower(no.split('. ')[0]).replace(/\.$/, '')}.`) : met.has(q.m.type) && !guide ? '' : `Answer with the same code: ${W.beats(q.m.code)}.`}`.trim(); } else if (clock < baseUntil) text = base; else text = W.now(S); if (shown !== text + tone) { shown = text + tone; $('say').textContent = text; $('say').className = tone; }
    const w = hinted && !(said && clock < said.until && said.tone === 'no') ? hinted.a : null; for (const n in lever) lever[n].classList.toggle('want', !!w && w.lever === +n); for (const s in inst) inst[s].key.classList.toggle('want', !!w && w.side === s);
  }
  function hint(auto) {
    const a = L.advise(S, hinted && clock - hinted.since < 10 ? hinted.a : null); if (!a) { if (!auto) say(S.over ? 'The shift is over.' : `Nothing to do just now. ${W.now(S).replace('All quiet. ', '')}`); hinted = null; words(); return; } if (!auto) said = null;
    if (!hinted || !L.same(a, hinted.a)) { const text = W.advice(S, a); hinted = { a, since: clock, auto: auto && (!hinted || hinted.auto), text: guide && a.side && met.size < 2 ? text.replace(/on the (?=\w+ bell)/, 'on the brass key of the ') : guide && a.lever && !moved ? text + ' Touch the lever.' : text }; } words();
  }
  /* the list of trains */
  let slipWas = '';
  function slip() {
    const T = S.trains.filter(t => t.at !== 'gone' && !t.extra), show = T.slice(0, 4).map(t => { const tip = t.loop && !t.start && !t.home ? `Let ${(S.trains.find(o => o.id === t.after) || {}).name} go first` : t.after && !t.start && L.blockedBy(S, t) ? `Let ${S.trains.find(o => o.id === t.after).name} go first` : t.meets && !t.start ? `People change here from ${S.trains.find(o => o.id === t.meets).name}` : ''; return [t.name.slice(4), W.cap(t.k.name), `${S.near[t.from].name} to ${S.near[t.to].name}`, W.state(S, t), tip]; }); const key = JSON.stringify(show); if (key === slipWas) return; slipWas = key; $('slip').hidden = !show.length;
    $('slip').replaceChildren(...show.map(([time, kind, way, state, tip]) => { const li = el('li'); li.append(el('b', '', time), el('span', '', kind === 'Fast goods train' ? 'Fast goods' : kind), el('small', '', way)); if (tip) li.append(el('small', 'tip', tip)); if (state) li.append(el('small', 'now', state)); return li; }));
  }

  /* ---------- what the railway reports ---------- */
  const QUIET = new Set(['the line is clear']);
  function drain() {
    const list = S.events.splice(0); for (const e of list) {
      if (e.type === 'ring') { play(e.side, e.code); if (!e.reply && fast) quick(false); }
      if (e.type === 'call') { const q = S.near[e.side], m = q.now; after(B.long(e.code) + 0.15, () => { if (q.now === m && m) { m.text = e.text; words(); } }); }
      if (e.type === 'answered') { met.add(e.what); said = null; hinted = null; if (e.what === 'offer') say(`${S.near[e.side].name} may send it. It will come ${e.side === 'W' ? 'from the left' : 'from the right'}.`); }
      if (e.type === 'say') say(e.text, e.tone);
      if (e.type === 'held') { shake(e.n, e.by); say(e.text, 'no'); }
      if (e.type === 'lever') { lever[e.n].setAttribute('aria-pressed', e.out); hinted = null; moved = true; if (!said || said.tone === 'no') said = null; }
      if (e.type === 'whistle') Sound.whistle(e.short, e.train.kind === 'express' ? 1 : e.train.kind === 'goods' ? 0.78 : 1.15);
      if (e.type === 'end') after(S.end === 'wagons' ? 0.6 : 2.2, finishShift);
    } words(); dials();
  }
  const STARS = (lost, par) => { const more = lost - par; return more < 0.25 || W.half(lost) === W.half(par) ? 'Nobody could have done it better.' : more < 2 ? 'Good work. Hardly anybody noticed a thing.' : more < 5 ? 'Everybody got there, a little late.' : 'Everybody got there in the end. That is what counts.'; };
  function finishShift() {
    ended = true;
    const d = $('done'), sum = L.sum(S), row = $('done-b'), but = (t, f, main) => { const b = el('button', main ? 'main' : '', t); b.type = 'button'; b.onclick = () => { d.close(); f(); }; return b; }; row.replaceChildren(); $('book').replaceChildren();
    if (S.end === 'wagons') { const t = S.trains.find(q => q.missing); $('done-h').textContent = 'Stop!'; $('done-p').textContent = `You told ${S.near[t.from].name} that the section is empty. But ${t.name} had no red lamp at its end: three of its wagons are still standing out there, and the next train would have run into them. Nobody was hurt, because this is only a game, and in a game you can take a ring back.`; row.append(but('Take it back', () => { L.takeBack(S); hinted = null; hint(true); }, true), but('Work this shift again', () => begin(no))); open(d, row.firstChild); return; }
    const par = L.par(S.shift).lost, best = mem.best[no]; if (best === undefined || sum.lost < best) mem.best[no] = Math.round(sum.lost * 100) / 100; mem.open = Math.max(mem.open, no + 1); save();
    $('done-h').textContent = 'The shift is over'; $('done-p').textContent = `${STARS(sum.lost, par)} The trains lost ${W.half(sum.lost)} altogether.${par > 0.4 ? ` Worked by the book it is ${W.half(par)}, because some have to wait for others.` : ''}${S.box.gates ? ` The longest wait at the gates was ${W.half(Math.max(0.5, sum.road))}.` : ''}`;
    const T = el('table'), head = el('tr'); for (const h of ['Train', '', 'Late']) head.append(el('th', '', h)); T.append(head); for (const t of S.trains) { if (t.extra) continue; const r = el('tr'); const way = el('td', '', `${W.cap(t.k.name)}, ${S.near[t.from].name} to ${S.near[t.to].name}`), held = [[t.heldIn, 'at your home signal'], [t.heldOut, 'at your starter']].filter(h => h[0] * L.CLOCK / 60 > 0.75).map(h => `${W.half(h[0] * L.CLOCK / 60)} ${h[1]}`); if (held.length && t.late > 0.75) way.append(el('small', '', `Waited ${held.join(' and ')}`)); r.append(el('td', '', t.name.slice(4)), way, el('td', t.late > 0.75 ? 'red' : '', t.late > 0.25 ? W.half(t.late) : 'on time')); T.append(r); } $('book').append(T); const lines = [...sum.good, ...sum.notes.map(n => n.text)]; if (lines.length) { const u = el('ul'); for (const n of lines.slice(0, 7)) u.append(el('li', '', n)); $('book').append(u); }
    row.append(but(no < X.SHIFTS.length ? `Next shift: ${X.SHIFTS[no].name}` : 'Another day', () => begin(no + 1), true), but('Once more', () => begin(no)), but('All shifts', shifts)); open(d, row.firstChild);
  }
  function open(d, focus) { if (!d.open) d.showModal(); if (focus) focus.focus({ preventScroll: true }); d.scrollTop = 0; }
  function shifts() {
    const box = $('list'); box.replaceChildren(); const add = (n, name, text) => { const b = el('button'); b.type = 'button'; b.append(el('span', '', name), el('small', '', text)); if (n === no) b.setAttribute('aria-current', 'true'); if (mem.best[n] !== undefined) b.append(el('small', '', `Best: ${W.half(mem.best[n])} lost`)); b.onclick = () => { $('shifts').close(); begin(n); }; box.append(b); };
    X.SHIFTS.forEach((s, i) => add(i + 1, `${i + 1}. ${s.name}`, `${s.box.name}. ${W.NEW[i][0]}`)); const n = Math.max(X.SHIFTS.length + 1, no > X.SHIFTS.length ? no : 0, mem.open > X.SHIFTS.length ? mem.open : 0); for (let k = Math.max(X.SHIFTS.length + 1, n - 2); k <= n; k++) { const s = shiftOf(k); add(k, `${s.name}`, `${s.box.name}. ${s.trains.length} trains, different every day.`); }
    open($('shifts'));
  }
  $('b-shifts').onclick = () => { wake(); shifts(); }; $('b-hint').onclick = () => { wake(); hint(); }; $('b-help').onclick = () => { wake(); $('how').replaceChildren(...W.HOW.flat().map(t => el('p', '', t))); open($('help')); }; $('b-fast').onclick = () => { wake(); quick(!fast); };
  function quick(v) { fast = v; $('b-fast').setAttribute('aria-pressed', v); }
  $('b-sound').onclick = () => { const v = $('b-sound').getAttribute('aria-pressed') !== 'true'; $('b-sound').setAttribute('aria-pressed', v); mem.sound = v; Sound.set(v); Sound.start(); save(); };
  for (const d of document.querySelectorAll('dialog')) { d.addEventListener('click', e => { if (e.target === d && d.id !== 'done') { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); } }); } $('done').addEventListener('cancel', e => e.preventDefault()); $('shifts').addEventListener('close', () => { if (S.over && ended && !$('done').open) open($('done'), $('done-b').firstChild); });
  let woken = false; function wake() { if (!woken) { woken = true; Sound.start(); } }
  addEventListener('keydown', e => {
    if (e.key === 'Tab' || e.key.startsWith('Arrow')) document.body.classList.add('keys'); if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return; const k = e.key.toLowerCase(), side = { a: 'W', g: 'N', l: 'E' }[k];
    if (side && S.near[side]) { if (!e.repeat) tap(side); e.preventDefault(); return; } if (e.repeat) return; const n = '1234567890-='.indexOf(k) + 1 || (k === 'backspace' ? 13 : 0); if (n && lever[n]) { e.preventDefault(); pull(n); return; } if (k === 'h') { wake(); hint(); } if (k === 'f') { wake(); quick(!fast); }
  });
  addEventListener('pointerdown', () => document.body.classList.remove('keys'), true);

  /* ---------- the window ---------- */
  const cv = $('scene'), g = cv.getContext('2d'); let sheets = null, sheetKey = '', view = { w: 0, h: 0, k: 1, d: 1, x: null, top: 0 }, puffs = [], arms = new Map(), hold = null, flakes = [];
  const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  function size() {
    const r = $('view').getBoundingClientRect(); if (r.width < 10 || r.height < 10) return; const d = Math.min(2, devicePixelRatio || 1); view.w = r.width; view.h = r.height; view.d = d; view.k = Math.max(r.width / 1280, r.height / (r.height > 330 ? 520 : 440)); view.top = 524 - r.height / view.k; const w = Math.round(r.width * d), h = Math.round(r.height * d); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const night = !!S.shift.night, key = [S.box.id, night, (view.k * d).toFixed(3), fonts].join(); if (key !== sheetKey) { sheetKey = key; sheets = Scene.paint(S.box.id, night, view.k * d, make); sheets.lit = night || S.box.id === 'fell'; } face(); draw(0); Plan.make($('plan'), S, planWidth()); Plan.show();
  }
  let fonts = 0, sizing = 0; new ResizeObserver(() => { cancelAnimationFrame(sizing); sizing = requestAnimationFrame(() => S && size()); }).observe($('view')); if (document.fonts && document.fonts.load) document.fonts.load('15px Carme').then(() => { fonts = 1; if (S) size(); }).catch(() => { /* the fallback will do */ });
  /* the signals that can be seen from the window, grouped by their posts */
  const posts = () => { const P = new Map(); for (const l of S.box.levers) if (l.kind === 'stop') { const k = [l.x, l.dir, l.on].join(); if (!P.has(k)) P.set(k, { x: l.x + (l.on === 'east' && l.role === 'start' && S.box.id !== 'honeyfield' ? 34 : 0), dir: l.dir, on: l.on, arms: [] }); P.get(k).arms.push(l); } for (const p of P.values()) p.arms.sort((a, b) => !!a.side - !!b.side); return [...P.values()]; };
  function post(p, look, dt) { const far = p.on === 'loop' || p.on === 'branch', y = far ? 357 : p.on === 'east' ? 413 : 474; Stock.signal(g, p.x, y, p.dir, p.arms.map(l => { const to = L.off(S, l.n) ? 1 : 0; let a = arms.get(l.n); if (a === undefined) a = to; a = calm.matches ? to : a + clamp(to - a, -dt * 3.2, dt * 3.2); arms.set(l.n, a); return { up: a, dx: l.side ? 15 : 0, dy: l.side ? 24 : 0 }; }), look, far ? 100 : 122); }
  const layer = tr => { const a = L.tail(tr), t = [a, (a + tr.x) / 2, tr.x].map(x => L.trackAt(tr, x)); return t.some(i => i !== 'east' && i !== 'west') ? 0 : t[0] === 'east' ? 1 : 2; };
  const near = u => u < 0.47;
  function draw(dt) {
    if (!sheets) return; const K = view.k * view.d, vw = view.w / view.k; look(vw, dt); const cx = view.x, ox = Math.round(-cx * K), oy = Math.round(-view.top * K), sheet = c => { g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(c, ox, oy); g.setTransform(K, 0, 0, K, ox, oy); }; sheet(sheets.back);
    const T = S.trains.filter(L.about), P = posts(), riders = S.road.slice().sort((a, b) => b.u - a.u), G = S.box.gates; for (const c of riders) if (!near(c.u)) Stock.rider(g, c, clock, sheets); if (G) { Stock.gate(g, 592, 407, 1, false, S.gate.pos, sheets); Stock.gate(g, 688, 407, -1, false, S.gate.pos, sheets); }
    const run = k => { for (const tr of T) if (layer(tr) === k) { Stock.train(g, tr, S, sheets); const own = puffs.filter(p => p.id === tr.id); if (own.length) Stock.steam(g, own, sheets); } };
    for (const p of P) if (p.on === 'loop' || p.on === 'branch') post(p, sheets, dt); run(0); sheet(sheets.mid); for (const p of P) if (p.on === 'east') post(p, sheets, dt); run(1); run(2); const lost = puffs.filter(p => !T.some(t => t.id === p.id)); if (lost.length) Stock.steam(g, lost, sheets);
    if (G) { for (const c of riders) if (near(c.u) && c.u > 0.33) Stock.rider(g, c, clock, sheets); Stock.gate(g, 585, 480, 1, true, S.gate.pos, sheets); Stock.gate(g, 695, 480, -1, true, S.gate.pos, sheets); } sheet(sheets.front); for (const p of P) if (p.on === 'west') post(p, sheets, dt); if (G) for (const c of riders) if (c.u <= 0.33) Stock.rider(g, c, clock, sheets); if (S.shift.night) snow(dt, vw);
  }
  function snow(dt, vw) { if (!flakes.length) for (let i = 0; i < 170; i++) flakes.push([Math.random(), Math.random(), 0.8 + Math.random() * 1.8, Math.random() * 7]); const h = view.h / view.k; g.fillStyle = '#f4f7ff'; for (const f of flakes) { if (!calm.matches) { f[1] += dt * (0.05 + f[2] * 0.045); f[0] += dt * Math.sin(clock * 0.8 + f[3]) * 0.012; if (f[1] > 1) { f[1] = 0; f[0] = Math.random(); } } g.globalAlpha = 0.45 + f[2] * 0.18; g.beginPath(); g.arc(view.x + ((f[0] % 1 + 1) % 1) * vw, view.top + f[1] * h, f[2], 0, 6.2832); g.fill(); } g.globalAlpha = 1; }
  /* on a narrow screen the view follows what matters: the train that is nearest to doing something */
  function look(vw, dt) { const most = 1280 - vw; if (most < 1) { view.x = most / 2; return; } if (hold && clock < hold.until) { view.x = clamp(hold.x, 0, most); return; } let to = S.box.gates ? 640 : 560; const c = S.trains.filter(t => L.about(t) && t.x > -260 - (t.dir > 0 ? 200 : t.len) && t.x < 1540 + (t.dir < 0 ? 200 : t.len) && t.at !== 'out').sort((a, b) => (b.at === 'here') - (a.at === 'here') || (a.v < 1) - (b.v < 1) || Math.abs(a.x - 640) - Math.abs(b.x - 640))[0]; if (c) to = c.x - c.dir * (vw * 0.12) + c.dir * Math.min(60, c.v * 0.4); to = clamp(to - vw / 2, 0, most); view.x = view.x === null || calm.matches ? to : view.x + (to - view.x) * Math.min(1, dt * 1.6); }
  let drag = null; $('view').addEventListener('pointerdown', e => { drag = { x: e.clientX, from: view.x }; }); addEventListener('pointermove', e => { if (drag && Math.abs(e.clientX - drag.x) > 4 && view.w / view.k < 1279) hold = { x: drag.from - (e.clientX - drag.x) / view.k, until: clock + 7 }; }); addEventListener('pointerup', () => { drag = null; }); addEventListener('pointercancel', () => { drag = null; });
  /* steam and the noises of a train */
  function breathe(dt) {
    for (const tr of S.trains) { if (!L.about(tr) || tr.x < -500 || tr.x > 1800) continue; const work = tr.v > (tr.pv || 0) + 0.02 || tr.v > 100 ? 1 : 0.3; tr.pv = tr.v; tr.run = (tr.run || 0) + tr.v * dt; const by = clamp(1.3 - Math.abs(tr.x - 640) / 900, 0, 1), pan = (tr.x - 640) / 800, step = 15 + tr.v * 0.07; tr.rest = (tr.rest || 0) + dt;
      if (tr.run > step || (tr.v < 1 && tr.rest > 0.55)) { const id = L.trackAt(tr, tr.x - tr.dir * 9), y = X.yOf(S.box, id, clamp(tr.x, -200, 1480)), s = Stock.scale(y), idle1 = tr.v < 1; if (!idle1) { tr.run = 0; Sound.chuff(work, by, pan); } tr.rest = 0; if (!calm.matches || !idle1) puffs.push({ id: tr.id, x: tr.x - tr.dir * 8 * s, y: y - 52 * s, vx: tr.dir * tr.v * 0.16 - 5, vy: -20 - work * 16, r: idle1 ? 2.4 : 4 + work * 3.4, grow: idle1 ? 4 : 9 + work * 7, left: 1, life: idle1 ? 1.5 : 1.7 + work * 0.8 }); }
      tr.joint = (tr.joint || 0) + tr.v * dt; if (tr.joint > 92 && tr.v > 20) { tr.joint = 0; const mid = tr.x - tr.dir * tr.len / 2; Sound.clack(clamp(1.2 - Math.abs(mid - 640) / 800, 0, 1), (mid - 640) / 800); } }
    for (const p of puffs) { p.left -= dt / p.life; p.x += p.vx * dt; p.y += p.vy * dt; p.vx += (-9 - p.vx) * dt * 1.3; p.vy += (-9 - p.vy) * dt; p.r += p.grow * dt; } if (puffs.length) puffs = puffs.filter(p => p.left > 0);
  }
  let faceWas = '';
  function face() { const m = Math.floor(S.shift.start + S.t * L.CLOCK / 60), h = Math.floor(m / 60) % 24, mm = m % 60, key = m + S.box.id; if (key === faceWas) return; faceWas = key; const a = (h % 12 + mm / 60) * 30, b = mm * 6; let t = ''; for (let i = 0; i < 12; i++) t += `<path d="M0 -39V${i % 3 ? -34 : -30}" stroke="#17363a" stroke-width="${i % 3 ? 2 : 3.6}" transform="rotate(${i * 30})"/>`; $('clock').innerHTML = `<circle r="48" fill="#17363a"/><circle r="42" fill="#fffaea"/>${t}<path d="M0 7V-24" stroke="#17363a" stroke-width="5" transform="rotate(${a})"/><path d="M0 9V-35" stroke="#17363a" stroke-width="3.2" transform="rotate(${b})"/><circle r="3.6" fill="#c7382f"/>`; $('clock').setAttribute('aria-label', `The clock shows ${h}.${String(mm).padStart(2, '0')}`); }

  /* ---------- time ---------- */
  let then = 0, frame = 0, tick = 0, chirp = 8; const busy = () => !!document.querySelector('dialog[open]');
  function loop(now) {
    frame = requestAnimationFrame(loop); const dt = Math.min(0.1, (now - then) / 1000 || 0); then = now; if (busy()) { if (!paused) { paused = true; Sound.hush(true); } return; } if (paused) { paused = false; Sound.hush(false); } clock += dt;
    if (later.length) { const due = later.filter(q => q.t <= clock); if (due.length) { later = later.filter(q => q.t > clock); for (const q of due) q.f(); if (busy()) return; } }
    if (taps && clock > taps.end) finish(); const go = dt * (fast ? 4 : 1), n = Math.max(1, Math.ceil(go / 0.034)); for (let i = 0; i < n && !S.over; i++) L.step(S, go / n); if (S.events.length) drain(); breathe(go); draw(dt); Plan.show(); face();
    tick += dt; if (tick > 0.25) { tick = 0; slip(); dials(); rest(); idle += 0.25; nudge(); words(); } if ((chirp -= dt) < 0) { chirp = 5 + Math.random() * 12; if (S.box.id === 'honeyfield') Sound.bird(); else if (S.box.id === 'gullcliff') Sound.bird('gull'); }
  }
  let paused = false;
  /* in the first shift the next step is always shown; later only when somebody has been at a loss for a while, a little sooner until the first train of a new shift is through. A hint that is out of date gives way to the next one */
  function nudge() {
    if (S.over || taps || (said && clock < said.until && said.tone === 'no')) return; if (hinted) { hint(true); return; } const a = L.advise(S); if (!a) return;
    const early = mem.best[no] === undefined && !S.trains.some(t => t.start && !t.extra), wait = guide ? (S.t < 5.5 && S.shift.opening ? 99 : 0.5) : early ? 9 : a.train && a.train.v < 1 && (a.train.at === 'in' || a.train.at === 'here') ? 12 : 22; if (idle > wait && !Object.values(S.near).some(q => q.now && !q.now.text)) hint(true);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(frame); frame = 0; Sound.hush(true); } else if (!frame) { then = performance.now(); frame = requestAnimationFrame(loop); if (!busy()) Sound.hush(false); } });
  load(); $('b-sound').setAttribute('aria-pressed', mem.sound); if (!mem.sound) Sound.set(false); begin(mem.last); then = performance.now(); if (!document.hidden) frame = requestAnimationFrame(loop);
  globalThis.signalbox = { get S() { return S; }, get clock() { return clock; }, begin, pull, tap, send, hint, L, view, get frames() { return frame; }, get mem() { return mem; } };
})();
