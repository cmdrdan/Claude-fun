/* Ties the loom, the draft and the finished cloth together. */
(function () {
  'use strict';
  const D = Draft, { count, listOf, clamp } = D, $ = id => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const el = (tag, props, ...kids) => { const e = document.createElement(tag); for (const k in props || {}) { const v = props[k]; if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k.startsWith('aria-') && v != null) e.setAttribute(k, String(v)); else if (v === true) e.setAttribute(k, ''); else if (v != null && v !== false) e.setAttribute(k, v); } for (const c of kids.flat()) if (c != null) e.append(c); return e; };
  const btn = (text, fn, props) => el('button', Object.assign({ type: 'button', onclick: fn }, props), text);
  const short = matchMedia('(max-height: 560px) and (min-width: 641px)');   // a phone held sideways: things stand side by side
  const below = () => innerWidth <= 900 && !short.matches; // the sheet comes up from below on narrow pages
  const coarse = () => matchMedia('(pointer: coarse)').matches;
  const fill = (box, ...kids) => box.replaceChildren(...kids.flat().filter(k => k != null && k !== ''));
  const and = a => a.length < 2 ? String(a[0]) : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const dyeName = D.colourName;
  const shaftsText = l => l.length ? `lifts shaft${l.length > 1 ? 's' : ''} ${and(l)}` : 'lifts nothing';

  const S = { place: 'weave', sheet: null, entry: null, bookId: null, part: 'threading', pot: D.dye('madder'), shuttle: null, auto: false, demo: 0, lesson: -1, look: {}, piece: { width: 40, length: 180, waste: 60, shrink: 10, pieces: 1 }, word: { text: 'LOOM', way: 'across', pattern: D.dye('indigo'), ground: D.dye('wool'), mode: 'word' } };
  let hist = null, saving = 0;

  /* ---------- what survives a visit ---------- */
  const store = { get(k) { try { return JSON.parse(localStorage.getItem('loom.' + k)); } catch (_) { return null; } }, set(k, v) { try { localStorage.setItem('loom.' + k, JSON.stringify(v)); } catch (_) { /* works without */ } } };
  function flush() {
    if (!saving) return;
    clearTimeout(saving);
    saving = 0;
    if (S.lesson < 0) store.set('cloth', { draft: hist.now, book: S.bookId, rows: handRows() });
  }
  function save() { clearTimeout(saving); saving = setTimeout(flush, 400); }
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  const handRows = () => S.mine.length || S.bare ? Object.assign(W.pack(), { bare: S.bare }) : null;
  /* before another draft goes on the loom, keep the one you changed yourself */
  const yours = () => S.lesson < 0 && hist && (!S.bookId || S.bookId.endsWith('*'));
  function putAside() { if (yours()) store.set('own', { draft: hist.now, book: S.bookId }); }
  function aside() { const o = store.get('own'); if (!o || !o.draft || S.lesson < 0 && JSON.stringify(o.draft) === JSON.stringify(hist.now)) return null; try { const d = D.makeDraft(o.draft); return d.threading.length && d.treadling.length && d.threading.length <= D.MAX_THREADS && d.treadling.length <= D.MAX_THREADS ? { d, book: o.book || null } : null; } catch (_) { return null; } }

  /* ---------- the stage ---------- */
  const stageBox = $('stage'), paper = $('paper');
  const st = Stage($('gl'), {
    sound: LoomSound, tick: stageTick, turned: () => say(st.over ? 'This is the back of the cloth. Wherever the warp was on top, the weft is on top now.' : 'This is the front of the cloth.'),
    row(r) { S.aside = null; bareButton(); if (r.mine) { S.mine.push(r); keepButton(); } if (S.mine.length || S.bare) save(); S.last = r; if (S.demo > 0 && --S.demo === 0) setAuto(false); prompt(); lessonCheck(); }
  });
  st.calm = calm.matches; calm.addEventListener('change', () => { st.calm = calm.matches; });
  const W = st.weaving; S.mine = [];
  st.editor = () => S.place === 'draft' ? ed.view() : null;
  const ed = DraftEditor(paper, {
    placed: g => { const q = $('squares').style; q.left = g.X + g.w - 104 + 'px'; q.top = g.Y + 8 + 'px'; q.visibility = g.h < 120 || S.lesson >= 0 ? 'hidden' : ''; }, draft: () => hist.now, begin: () => hist.push(hist.now), change: d => { hist.replace(d); useDraft(d, { live: true }); }, end: () => { S.bookId = S.bookId && S.bookId.replace(/\*?$/, '*'); changed(); },
    say, pot: () => S.pot, free: () => st.free, moved: () => { ed.draw(); st.touch(); }, touched: p => choosePart(p === 'warp' || p === 'weft' ? 'colours' : p),
    marks: (cells, secs) => mark(cells, secs), asked: (text, q) => { const d = hist.now, e = D.mod(q.e, d.threading.length), p = D.mod(q.p, d.treadling.length), up = D.lift(d, d.treadling[p]) >> (d.threading[e] - 1) & 1; S.look[up ? 'askedWarp' : 'askedWeft'] = true; say(text + (S.lesson === 1 && !S.lessonDone && !(S.look.askedWarp && S.look.askedWeft) ? ` Now find a ${up ? 'weft' : 'warp'} thread on top.` : '')); lessonCheck(); }
  });
  function mark(cells, secs) { const d = hist.now; if (!cells || !cells.length) { st.showMarks(null); return; } const m = new Uint8Array(d.threading.length * d.treadling.length); for (const i of cells) m[i] = 1; st.showMarks(m, secs); }

  function say(text) { const s = $('say').firstElementChild; if (s.textContent !== text) s.textContent = text; }

  /* the part of the stage nothing covers */
  function measure() {
    const r = stageBox.getBoundingClientRect(), phone = below(), side = short.matches, b = $('board'), l = $('lesson'), draft = S.place === 'draft', learning = S.lesson >= 0, f = { x: 0, y: 0, w: r.width, h: r.height };
    const sheet = S.sheet && $('sheet').getBoundingClientRect(), beside = sheet && !phone ? sheet.width : 0;
    b.style.top = b.style.visibility = l.style.visibility = ''; l.style.marginLeft = '0';
    if (side) { // lessons, the draft's buttons and the sheet share one column on the right
      const col = beside || (learning ? l.offsetWidth : draft ? b.offsetWidth : 0);
      if (learning && sheet) l.style.visibility = 'hidden'; if (draft && sheet) b.style.visibility = 'hidden';
      b.style.right = draft ? '0' : col + 'px'; if (draft && learning) b.style.top = l.offsetHeight + 'px'; f.w -= col;
      if (draft) { f.y = 4; f.h -= 4; } else f.h -= b.getBoundingClientRect().height - (S.place === 'weave' ? 34 : 0);
    } else {
      b.style.right = beside + 'px'; f.w -= beside;
      if (sheet && phone) f.h -= sheet.height; else f.h -= b.getBoundingClientRect().height - (S.place === 'weave' ? 34 : 0);
      if (learning && !(sheet && phone)) { l.style.marginLeft = -beside / 2 + 'px'; const bottom = l.getBoundingClientRect().bottom - r.top + (draft ? 4 : -10); f.y = bottom; f.h -= bottom; }
      else if (draft) { f.y = 6; f.h -= 6; }
    }
    f.h = Math.max(90, f.h); f.w = Math.max(200, f.w);
    const old = st.free; st.free = f; return Math.abs(old.w - f.w) + Math.abs(old.h - f.h) + Math.abs(old.y - f.y) > 0.5;
  }
  function relayout() { if (!hist) return; st.size(); const wasNarrow = st.free.w < 560; if (measure() || wasNarrow !== st.free.w < 560) { if (!S.laid) S.laid = 1; ed.s = 0; } if (S.place === 'draft') ed.draw(); st.touch(); }
  addEventListener('resize', relayout);
  if (window.ResizeObserver) new ResizeObserver(relayout).observe($('board'));

  /* ---------- the draft in use ---------- */
  function useDraft(d, o) { o = o || {}; const warp = W.warp; st.setDraft(d, o); if (warp !== W.warp && !o.dress) { S.mine = []; S.last = S.aside = null; S.bare = false; keepButton(); bareButton(); } if (S.place === 'draft') ed.draw(); $('ticketName').textContent = d.name; $('ticketFacts').textContent = `${count(d.shafts, 'shaft')}, ${count(d.treadles, 'treadle')}${st.simple ? '. Shown as flat squares, because this browser cannot draw in 3D.' : ''}`; pedals(); if (!o.live) prompt(); }
  function changed() { const d = hist.now; $('undo').disabled = !hist.canUndo; $('redo').disabled = !hist.canRedo; if (S.sheet === 'checks') checks(); if (S.place === 'draft') drawParts(); save(); lessonCheck(); return d; }
  function open(d, o) { if (hist) hist.push(d); else hist = D.History(d); dressLoom(o); }
  function dressLoom(o) { const d = hist.now, t = st.tile(d); S.mine = []; S.last = S.aside = null; S.bare = false; keepButton(); bareButton(); S.shuttle = W.colour = null; shuttleButton(); ed.fit(); st.flat = { x: t[0] / 2, y: t[1] / 2 }; st.showMarks(null); useDraft(d, Object.assign({ dress: true }, o)); st.aim(); if (o && o.kept && W.unpack(o.kept)) { S.mine = W.rows.filter(r => r.mine); S.bare = !!o.kept.bare; keepButton(); prompt(); } changed(); }
  /* another cloth altogether: lessons end, and your own draft is put aside */
  function replace(d, id) { if (S.lesson >= 0) leaveLessons(true); putAside(); S.bookId = id; open(d); }
  function edit(d, text) { if (!d) { say(`A draft here can hold ${D.MAX_THREADS} threads each way. That would be more.`); return; } const before = hist.now; hist.push(d); if (S.bookId && !S.bookId.endsWith('*')) S.bookId += '*'; const ch = D.changedCells(before, d); useDraft(d); if (ch) mark(ch.cells, 1.6); if (text) say(text + (ch ? ` That changed ${ch.cells.length === before.threading.length * before.treadling.length ? 'every crossing' : count(ch.cells.length, 'crossing')}.` : '')); changed(); }
  function step(back) { const d = back ? hist.undo() : hist.redo(); if (!d) return; ed.look = null; S.last = null; st.showMarks(null); useDraft(d); changed(); say(back ? 'Taken back.' : 'Done again.'); }

  /* ---------- places ---------- */
  function go(place) {
    S.place = place; setAuto(S.auto && place === 'weave');
    for (const b of $('places').children) b.setAttribute('aria-pressed', b.dataset.place === place);
    for (const u of document.querySelectorAll('.ui')) u.hidden = u.dataset.ui !== place;
    $('board').dataset.for = place; paper.hidden = $('squares').hidden = place !== 'draft'; $('ticket').hidden = place === 'draft' || S.lesson >= 0; $('potbox').hidden = true;
    if (place !== 'draft') ed.look = null; lessonRoom(); if (place !== 'cloth') st.showMarks(null);
    st.place_(place); if (place === 'draft') drawParts();
    if (place === 'weave') prompt(); else say(S.lesson >= 0 && !S.lessonDone ? Lessons.LIST[S.lesson].need : advice());
    measure(); if (place === 'draft') { ed.s = 0; ed.draw(); } relayout();
  }
  const advice = () => S.place === 'draft' ? 'Tap the cloth to see why a thread is on top there. Draw on the squares to change it.' : st.view === 'folded' ? 'Move the zoom to go from the whole blanket down to single threads.' : 'Drag to move about the cloth. Turn it over to see the back.';
  for (const b of $('places').children) b.onclick = () => { go(b.dataset.place); if (S.sheet && below()) closeSheet(); };

  /* ---------- weaving ---------- */
  const down = new Map(); let chord = 0;                // which treadles are pressed, and by what
  function pedals() {
    const d = hist.now, box = $('pedals'), sig = [d.treadles, d.shafts, d.tieup].join(); if (box.dataset.sig === sig) return; box.dataset.sig = sig;
    box.className = d.treadles > 8 ? 'many' : ''; box.replaceChildren(...Array.from({ length: d.treadles }, (_, i) => {
      const l = listOf(d.tieup[i]), ties = el('span', { class: 'ties', style: `--n:${d.shafts};${d.shafts > 8 ? '--g:1px' : ''}` });
      for (let s = d.shafts; s >= 1; s--) ties.append(el('i', { class: l.includes(s) ? 'on' : '' }));
      const b = btn([ties, el('b', {}, String(i + 1))], ev => { if (ev.detail === 0) throwRow(1 << i); }, { class: 'pedal', 'aria-label': `Treadle ${i + 1}, ${shaftsText(l)}` });
      b.addEventListener('pointerdown', ev => { if (ev.button > 0) return; ev.preventDefault(); b.focus({ preventScroll: true, focusVisible: false }); try { b.setPointerCapture(ev.pointerId); } catch (_) { /* fine */ } press('p' + ev.pointerId, i); });
      b.addEventListener('pointerup', ev => lift('p' + ev.pointerId)); b.addEventListener('pointercancel', ev => lift('p' + ev.pointerId, true)); b.addEventListener('contextmenu', ev => ev.preventDefault());
      return b;
    })); prompt();
  }
  function press(key, i) { if (i >= hist.now.treadles || down.has(key)) return; stopDemo(); if (S.auto) setAuto(false); down.set(key, i); chord |= 1 << i; W.hold(chord); const l = listOf(W.liftOf(chord)); say(`${listOf(chord).length > 1 ? 'Treadles' : 'Treadle'} ${and(listOf(chord))} ${shaftsText(l).replace('lifts', listOf(chord).length > 1 ? 'lift' : 'lifts')}. Let go to send the shuttle across.`); showDown(); st.touch(); }
  function lift(key, off) { if (!down.has(key)) return; down.delete(key); if (down.size) return; const c = chord; chord = 0; if (off) { W.hold(0); showDown(); st.touch(); return; } throwRow(c); }
  function showDown() { [...$('pedals').children].forEach((b, i) => b.classList.toggle('down', !!(chord >> i & 1) || !!(W.act && W.act.part !== 'back' && W.act.row.treadles >> i & 1))); }
  /* `own` marks a row that is not the one the draft had there */
  function throwRow(t) { const want = W.next(), hex = S.shuttle || want.hex; W.throw({ treadles: t, lift: W.liftOf(t), hex, thick: want.thick, mine: true, own: t !== want.treadles || hex !== want.hex, drafted: want.treadles }); st.touch(); }
  function draftedRow() { const n = W.next(), hex = S.shuttle || n.hex; W.throw(Object.assign({}, n, { hex, mine: !!S.shuttle || S.lesson >= 0, own: hex !== n.hex, drafted: n.treadles })); st.touch(); }
  function keepButton() { $('keep').hidden = S.lesson >= 0 || S.mine.length < 2 || !S.mine.some(r => r.own); }
  function bareButton() { $('bare').textContent = S.aside ? 'Put it back' : 'Bare warp'; }
  function prompt() {
    if (!hist) return; const n = W.next();
    [...$('pedals').children].forEach((b, i) => b.classList.toggle('next', !!(n.treadles >> i & 1)));
    if (S.place !== 'weave' || chord) return; const l = S.last, own = l && l.treadles !== l.drafted ? { pressed: l.treadles, drafted: l.drafted } : null;
    if (S.auto) say(`Row ${W.total + 1}.`); else if (S.lesson === 0 && !S.lessonDone) say(`${D.nextRow(W.total + 1, n.treadles, { touch: true })} ${Lessons.LIST[0].sofar({ rows: S.mine.map(r => r.treadles) })} of 6 rows done.`); else say(D.nextRow(W.total + 1, n.treadles, { touch: coarse(), own: S.lesson < 0 && own }));
  }
  const rate = () => 0.7 * Math.pow(16, $('speed').value / 100);     // rows a second, 0.7 to 11
  function setAuto(on) { S.auto = on; W.speed = on ? Math.max(1, rate() * 1.08) : 1; W.quick = on && rate() > 5; $('say').setAttribute('aria-live', on ? 'off' : 'polite'); $('auto').setAttribute('aria-pressed', on); $('auto').textContent = on ? 'Stop' : 'Weave it for me'; $('nextrow').hidden = on; $('speedwrap').hidden = !on; wait = 0; prompt(); st.touch(); }
  function stopDemo() { if (S.demo) { S.demo = 0; setAuto(false); } }
  let wait = 0;
  $('auto').onclick = () => { S.demo = 0; setAuto(!S.auto); }; $('speed').oninput = () => setAuto(true);
  $('nextrow').onclick = () => { stopDemo(); draftedRow(); };
  $('unweave').onclick = () => { stopDemo(); setAuto(false); const r = W.unweave(); if (!r) { if (!W.busy()) say('There are no rows left to take out.'); return; } if (r.mine) S.mine.pop(); S.last = null; keepButton(); save(); LoomSound.release(0.6); prompt(); st.touch(); };
  $('bare').onclick = () => {
    stopDemo(); setAuto(false); const back = S.aside;
    if (back) { W.unpack(back); S.aside = null; S.mine = W.rows.filter(r => r.mine); S.bare = back.bare; } else { S.aside = Object.assign(W.pack(), { bare: S.bare }); S.mine = []; S.bare = true; st.redress(0); }
    S.last = null; bareButton(); keepButton(); save(); prompt(); if (!back) say('The rows are gone and only the long threads, the warp, are left. ' + $('say').textContent); st.touch();
  };
  $('keep').onclick = () => {
    const rows = S.mine, d = D.cloneDraft(hist.now), at = hex => { let i = d.palette.findIndex(h => h.toLowerCase() === hex.toLowerCase()); if (i < 0) i = d.palette.push(hex) - 1; return i; };
    d.treadling = rows.map(r => r.treadles); d.weftColors = rows.map(r => at(r.hex)); d.weftThick = rows.map(r => r.thick); d.name = own(d.name); replace(d, null); say(`Your ${count(rows.length, 'row')} are the treadling of the draft now. They will repeat as you weave.`);
  };
  const own = n => /^(My |Your )/.test(n) ? n : `My ${n.replace(/^[A-Z](?=[a-z])/, c => /^(Prince|Royal|Black|Monk|M’s)/.test(n) ? c : c.toLowerCase())}`;
  function shuttleButton() { const b = $('shuttle'); b.querySelector('.pot').style.color = S.shuttle || (hist ? hist.now.palette[hist.now.weftColors[0]] : '#fff'); b.querySelector('span').textContent = S.shuttle ? dyeName(S.shuttle) : 'Shuttle'; }
  function closePots() { $('potbox').hidden = true; $('shuttle').setAttribute('aria-expanded', false); $('shuttle').focus(); }
  $('shuttle').onclick = () => {
    const box = $('potbox'); if (!box.hidden) { box.hidden = true; $('shuttle').setAttribute('aria-expanded', false); return; }
    const shut = closePots;
    box.replaceChildren(el('p', {}, 'Choose a colour for the shuttle.'), pots(S.shuttle, hex => { S.shuttle = hex; W.colour = hex; shuttleButton(); shut(); st.touch(); }, hist.now.palette), el('div', { class: 'buttons' }, btn('Follow the draft', () => { S.shuttle = null; W.colour = null; shuttleButton(); shut(); st.touch(); }), btn('Close', shut)));
    box.hidden = false; $('shuttle').setAttribute('aria-expanded', true); const r = $('board').getBoundingClientRect(), s = stageBox.getBoundingClientRect(), a = $('shuttle').getBoundingClientRect(); box.style.bottom = s.bottom - a.top + 8 + 'px'; box.style.maxHeight = a.top - s.top - 16 + 'px'; box.style.left = clamp(a.left - s.left - 100, 8, s.width - box.offsetWidth - 8) + 'px'; box.querySelector('button').focus();
  };
  function pots(now, pick, extra) {
    const seen = new Set(), all = [...(extra || []), ...D.DYES.map(d => d.hex)].filter(h => !seen.has(h.toLowerCase()) && seen.add(h.toLowerCase()));
    return el('div', { class: 'pots', role: 'group', 'aria-label': 'Dye pots' }, all.map(hex => btn(el('i', { class: 'pot', style: `color:${hex}` }), ev => { for (const b of ev.currentTarget.parentElement.children) b.setAttribute('aria-pressed', b === ev.currentTarget); pick(hex); }, { 'aria-label': dyeName(hex), title: dyeName(hex), 'aria-pressed': !!now && now.toLowerCase() === hex.toLowerCase() })));
  }

  /* ---------- draft tools ---------- */
  function choosePart(p) { if (S.part === p && ed.part === p && $('partTools').children.length) return; S.part = p; ed.part = p === 'loom' ? ed.part : p; drawParts(); }
  const ABOUT = {
    threading: 'Each warp thread hangs on one shaft, a frame that lifts it. After the red line it repeats.',
    tieup: 'Each treadle lifts the shafts marked in its column.',
    treadling: 'Each row presses the treadle marked. Rows are woven from the bottom up.',
    colours: 'Choose a colour, then draw along the colour bar above the threading or beside the treadling.',
    loom: 'The size of the loom, how closely the threads are packed, and the yarn.'
  };
  for (const b of $('parts').children) b.onclick = () => { choosePart(b.dataset.part); ed.look = null; ed.draw(); say(ABOUT[b.dataset.part]); };
  $('undo').onclick = () => step(true); $('redo').onclick = () => step(false); $('smaller').onclick = () => { ed.zoom(0.84); }; $('bigger').onclick = () => { ed.zoom(1.18); };
  const PART = { threading: ['Threading', 'warp thread'], treadling: ['Treadling', 'row'], tieup: ['Tie-up', ''] };
  function drawParts() {
    const d = hist.now, p = S.part, box = $('partTools'); for (const b of $('parts').children) b.setAttribute('aria-pressed', b.dataset.part === p);
    const sig = [p, d.shafts, d.treadles, d.set.rowGap, d.set.warpWide, d.fibre, S.pot, ed.many, d.palette].join(); if (box.dataset.sig === sig) return; box.dataset.sig = sig;
    const act = (label, how, text) => btn(label, () => edit(named(D.editPart(hist.now, p, how)), text));
    if (p === 'threading' || p === 'treadling') { const w = PART[p][1]; box.replaceChildren(
      act('Mirror', 'mirror', `The ${p} now runs forwards, then backwards.`), act('Repeat', 'repeat', `The ${p} is written out twice, so you can change one half.`), act('Shift left', 'left', `Every ${w} takes the place of the one ${p === 'threading' ? 'to its right' : 'above it'}.`), act('Shift right', 'right', `Every ${w} takes the place of the one ${p === 'threading' ? 'to its left' : 'below it'}.`),
      btn('Add one', () => edit(named(D.editPart(hist.now, p, 'more')), `The ${p} is now ${count((p === 'threading' ? hist.now.threading : hist.now.treadling).length + 1, w)} long.`)), btn('Remove one', () => edit(named(D.editPart(hist.now, p, 'fewer')), 'The last one is gone.')));
      if (p === 'treadling') { box.children[2].textContent = 'Shift down'; box.children[3].textContent = 'Shift up'; box.append(tickbox('Several treadles in a row', ed.many, v => { ed.many = v; say(v ? 'Now a row can press more than one treadle. Mark each one.' : 'Marking a treadle now replaces the one before it.'); })); }
    } else if (p === 'tieup') box.replaceChildren(act('Mirror', 'mirror', 'The treadles have changed places, last to first.'), act('Shift up', 'right', 'Every treadle now lifts the shafts one higher.'), act('Shift down', 'left', 'Every treadle now lifts the shafts one lower.'), act('Lift the others', 'swap', 'Every treadle now lifts the shafts it left down. The front and back of the cloth have changed places.'));
    else if (p === 'colours') box.replaceChildren(pots(S.pot, hex => { S.pot = hex; say(`${dyeName(hex)}. Draw along the colour bar above the threading, or beside the treadling.`); }, d.palette), btn('Dye all warp threads', () => dyeAll('warpColors')), btn('Dye all rows', () => dyeAll('weftColors')));
    else {
      const stepper = (label, n, set) => el('div', { class: 'stepper' }, el('span', {}, label), btn('−', () => set(n() - 1), { 'aria-label': `One fewer: ${label.toLowerCase()}` }), el('output', {}, String(n())), btn('+', () => set(n() + 1), { 'aria-label': `One more: ${label.toLowerCase()}` }));
      const use = r => { if (r.problem) say(r.problem); else { ed.s = 0; edit(named(r.draft)); } };
      const kinds = [['balanced', 'Balanced'], ['warp', 'Warp-faced'], ['weft', 'Weft-faced']], now = kinds.find(k => JSON.stringify(D.SETS[k[0]]) === JSON.stringify(d.set));
      box.replaceChildren(stepper('Shafts', () => hist.now.shafts, n => { if (n >= 2 && n <= 16) use(D.setShafts(hist.now, n)); else say('This loom has 2 to 16 shafts.'); }), stepper('Treadles', () => hist.now.treadles, n => { if (n >= 1 && n <= 16) use(D.setTreadles(hist.now, n)); else say('This loom has 1 to 16 treadles.'); }),
        choice('Cloth', [...(now ? [] : [['', 'As drafted']]), ...kinds], now ? now[0] : '', v => { if (!v) return; const c = named(D.cloneDraft(hist.now)); c.set = Object.assign({}, D.SETS[v]); edit(c, { balanced: 'Warp and weft now show equally.', warp: 'The warp threads are packed close, so the warp covers most of the weft.', weft: 'The rows are beaten down hard, so the weft covers most of the warp.' }[v]); }),
        choice('Yarn', Object.keys(D.FIBRES).map(k => [k, k[0].toUpperCase() + k.slice(1)]), d.fibre, v => { const c = named(D.cloneDraft(hist.now)); c.fibre = v; edit(c, `The threads are ${v} now.`); }), btn('Start a new draft', () => { replace(D.makeDraft({ name: 'My draft', shafts: 4, treadles: 4, threading: D.straight(4, 16), tieup: [3, 6, 12, 9], treadling: Array.from({ length: 16 }, (_, i) => 1 << i % 4), palette: [D.dye('wool'), D.dye('indigo')], warpColors: [0], weftColors: [1], perCm: 8, fibre: 'wool' }), null); say('A plain start: four shafts, threaded in order. Undo brings your last draft back.'); }));
    }
  }
  const named = d => { if (d && S.bookId && !S.bookId.endsWith('*')) d.name = own(d.name); return d; };
  const tickbox = (label, on, set) => el('label', { class: 'tick' }, el('input', { type: 'checkbox', checked: on, onchange: ev => set(ev.target.checked) }), el('span', {}, label));
  function choice(label, list, now, set) { return el('label', { class: 'pick' }, el('span', {}, label), el('select', { onchange: ev => set(ev.target.value) }, list.map(([v, t]) => el('option', { value: v, selected: v === now }, t)))); }
  function dyeAll(k) { const c = named(D.cloneDraft(hist.now)); let i = c.palette.findIndex(h => h.toLowerCase() === S.pot.toLowerCase()); if (i < 0) i = c.palette.push(S.pot) - 1; c[k] = c[k].map(() => i); edit(c, `${k === 'warpColors' ? 'All warp threads are' : 'All rows are'} ${dyeName(S.pot).toLowerCase()} now.`); }

  /* ---------- the finished cloth ---------- */
  function setView(v, z) { st.view = v; for (const b of $('views').children) b.setAttribute('aria-pressed', b.dataset.view === v); if (z != null) { st.zoom = z; } $('zoom').value = Math.round(st.zoom * 1000); st.touch(); }
  for (const b of $('views').children) b.onclick = () => { setView(b.dataset.view); st.showMarks(null); say(advice()); };
  $('zoom').oninput = ev => st.setZoom(ev.target.value / 1000);
  $('turn').onclick = () => { st.showMarks(null); st.turnOver(); if (st.calm || st.simple) say(st.over ? 'This is the back of the cloth. Wherever the warp was on top, the weft is on top now.' : 'This is the front of the cloth.'); };
  $('wash').onclick = () => { const w = st.wash < 0.6; st.washed(w ? 1 : 0.2); $('wash').setAttribute('aria-pressed', w); say(w ? 'Washing lets the threads settle, so floats draw in and the texture rises.' : 'Fresh off the loom the threads are still held flat by the stretch.'); };
  const gl = $('gl'), touch = new Map(); let pinch = 0;
  const canvases = () => [gl, document.getElementById('flat2d')].filter(Boolean);
  for (const c of canvases()) {
    c.addEventListener('pointerdown', ev => { closeBits(); if (S.place !== 'cloth') return; touch.set(ev.pointerId, [ev.clientX, ev.clientY]); try { c.setPointerCapture(ev.pointerId); } catch (_) { /* fine */ } pinch = 0; });
    c.addEventListener('pointermove', ev => {
      const p = touch.get(ev.pointerId); if (!p) return; const n = [ev.clientX, ev.clientY];
      if (touch.size === 1) st.pan(n[0] - p[0], n[1] - p[1]); touch.set(ev.pointerId, n);
      if (touch.size === 2) { const [a, b] = [...touch.values()], len = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoomBy(len / pinch); pinch = len; }
    });
    for (const k of ['pointerup', 'pointercancel']) c.addEventListener(k, ev => { touch.delete(ev.pointerId); pinch = 0; });
    c.addEventListener('wheel', ev => { if (S.place !== 'cloth') return; ev.preventDefault(); zoomBy(Math.exp(-clamp(ev.deltaY, -120, 120) * 0.0022)); }, { passive: false });
  }
  function zoomBy(k) { const range = Math.log(st.view === 'flat' ? st.wide() / 6 : 60); st.setZoom(st.zoom + Math.log(k) / range); $('zoom').value = Math.round(st.zoom * 1000); }

  /* ---------- sheets ---------- */
  function closeBits() { $('morelist').classList.remove('open'); $('more').setAttribute('aria-expanded', false); }
  $('more').onclick = ev => { ev.stopPropagation(); const o = $('morelist').classList.toggle('open'); $('more').setAttribute('aria-expanded', o); if (o && ev.detail === 0) $('morelist').firstElementChild.focus(); };
  document.addEventListener('click', ev => { if (!ev.target.closest('#tools')) closeBits(); if (!ev.target.closest('#potbox') && !ev.target.closest('#shuttle')) { $('potbox').hidden = true; $('shuttle').setAttribute('aria-expanded', false); } });
  const SHEETS = { book: ['Pattern book', book], word: ['Weave a word', word], checks: ['Checks', checks] };
  function openSheet(k, focus) {
    S.sheet = k; $('sheet').hidden = false; $('sheet').dataset.kind = k; $('sheet').setAttribute('aria-label', SHEETS[k][0]); $('sheetTitle').textContent = SHEETS[k][0]; for (const b of document.querySelectorAll('[data-sheet]')) b.setAttribute('aria-expanded', b.dataset.sheet === k);
    $('sheetBody').replaceChildren(); $('sheetBody').scrollTop = 0; SHEETS[k][1](); closeBits(); relayout(); if (focus !== false) $('sheetTitle').focus({ preventScroll: true });
  }
  function closeSheet() { const k = S.sheet; if (!k) return; S.sheet = null; S.entry = null; $('sheet').hidden = true; for (const b of document.querySelectorAll('[data-sheet]')) b.setAttribute('aria-expanded', false); if (k === 'checks') st.showMarks(null); relayout(); const b = document.querySelector(`[data-sheet=${k}]`); (b.offsetParent ? b : $('more')).focus({ preventScroll: true }); }
  for (const b of document.querySelectorAll('[data-sheet]')) b.onclick = () => { stopDemo(); S.sheet === b.dataset.sheet ? closeSheet() : openSheet(b.dataset.sheet); };
  $('closeSheet').onclick = closeSheet; $('ticket').onclick = () => { stopDemo(); const id = S.bookId && S.bookId.replace('*', ''); S.entry = id || null; openSheet('book'); };
  $('sound').onclick = () => { const on = LoomSound.toggle(); $('sound').setAttribute('aria-pressed', on); $('sound').textContent = on ? 'Sound is on' : 'Sound'; };
  document.addEventListener('visibilitychange', () => document.hidden ? LoomSound.hush() : LoomSound.wake());

  /* ---------- pattern book ---------- */
  const pictures = new Map(); let drawing = 0;
  function pinked(c, im) { // cut round the edge with pinking shears
    const x = c.getContext('2d'), n = c.width, z = Math.round(n / 26), k = Math.round(n / (2 * z)), s = n / k; x.putImageData(im, 0, 0); x.globalCompositeOperation = 'destination-in'; x.beginPath(); x.moveTo(0, 0);
    for (let i = 0; i < k; i++) { x.lineTo((i + 0.5) * s, s / 2); x.lineTo((i + 1) * s, 0); } for (let i = 0; i < k; i++) { x.lineTo(n - s / 2, (i + 0.5) * s); x.lineTo(n, (i + 1) * s); }
    for (let i = k; i > 0; i--) { x.lineTo((i - 0.5) * s, n - s / 2); x.lineTo((i - 1) * s, n); } for (let i = k; i > 0; i--) { x.lineTo(s / 2, (i - 0.5) * s); x.lineTo(0, (i - 1) * s); }
    x.closePath(); x.fill(); x.globalCompositeOperation = 'source-over'; c.style.background = 'none';
  }
  function fillBook() { // one picture a frame, so the page never stops
    cancelAnimationFrame(drawing); const next = () => {
      if (S.sheet !== 'book' || S.entry || document.hidden) { if (document.hidden) drawing = setTimeout(next, 500); return; }
      const c = [...$('sheetBody').querySelectorAll('canvas[data-id]')].find(c => !c.dataset.done); if (!c) return; const id = c.dataset.id;
      if (!W.busy()) { if (!pictures.has(id)) { const d = Library.get(id); pictures.set(id, st.swatch(d, 220, 220, { across: clamp(d.threading.length >= 60 ? d.threading.length * 0.72 : 34, 34, 150) })); } pinked(c, pictures.get(id)); c.dataset.done = 1; }
      drawing = requestAnimationFrame(() => setTimeout(next, 0));
    }; next();
  }
  function book() {
    const body = $('sheetBody'); if (S.entry) return entry(S.entry); $('sheetTitle').textContent = 'Pattern book'; const groups = [...new Set(Library.BOOK.map(b => b.group))], now = S.bookId;
    const mine = ownBack(); body.replaceChildren(...(mine ? [el('div', { class: 'rowacts' }, mine)] : []), el('p', { class: 'note intro' }, 'Choose a pattern to put it on the loom. Its warp is the long threads stretched on the loom, and its weft is the thread the shuttle carries across. A float is a stretch where one thread passes over several others.'), ...groups.flatMap(g => [el('h3', {}, g), el('div', { class: 'book' }, Library.BOOK.filter(b => b.group === g).map(b => btn([el('canvas', { width: 220, height: 220, 'data-id': b.id, 'aria-hidden': 'true' }), el('span', {}, b.name, el('small', {}, count(Library.get(b.id).shafts, 'shaft')))], () => pick(b.id), { 'aria-current': now === b.id ? 'true' : null })))])); fillBook();
  }
  function ownBack() {
    const o = aside(); return o && btn(`Bring back ${o.d.name}`, () => { store.set('own', null); replace(o.d, o.book); S.entry = null; if (S.sheet === 'book') book(); $('sheetTitle').focus({ preventScroll: true }); say(`${o.d.name} is back on the loom.`); }, { class: 'act' });
  }
  function pick(id) { replace(Library.get(id), id); S.entry = id; if (S.sheet !== 'book') openSheet('book'); else { $('sheetBody').scrollTop = 0; entry(id); $('sheetTitle').focus({ preventScroll: true }); } if (S.place !== 'weave') say(advice()); }
  function entry(id) {
    const b = Library.BOOK.find(x => x.id === id), d = Library.get(id), i = Library.BOOK.indexOf(b), near = k => Library.BOOK[(i + k + Library.BOOK.length) % Library.BOOK.length], c = D.drawdown(d), long = D.floats(c).longest; $('sheetTitle').textContent = b.name; const loaded = S.bookId === id;
    fill($('sheetBody'), el('p', { style: 'padding-top:10px' }, b.text.join(' ')), b.source ? el('p', { class: 'note' }, b.source) : null, b.count && !b.text.join(' ').includes(b.count.slice(0, 12)) ? el('p', { class: 'note' }, `Thread count: ${b.count}`) : null,
      el('dl', { class: 'facts' }, ...[['Shafts', d.shafts], ['Treadles', d.treadles], ['One repeat', `${count(d.threading.length, 'warp thread')}, ${count(d.treadling.length, 'row')}`], ['Longest float', count(long, 'thread')]].flatMap(([a, v]) => [el('dt', {}, a), el('dd', {}, String(v))])),
      loaded ? null : el('div', { class: 'rowacts' }, btn('Bring back the drafted one', () => pick(id), { class: 'act prime' })),
      el('div', { class: 'rowacts' }, btn('All patterns', () => { S.entry = null; book(); const e = $('sheetBody').querySelector('[aria-current]'); if (e) e.scrollIntoView({ block: 'center' }); $('sheetTitle').focus({ preventScroll: true }); }, { class: 'act' }), btn(`Next: ${near(1).name}`, () => pick(near(1).id), { class: 'act quiet' }), btn(`Before: ${near(-1).name}`, () => pick(near(-1).id), { class: 'act quiet' }), loaded ? ownBack() : null));
  }

  /* ---------- weave a word ---------- */
  (() => { // the word or picture you were working on last time
    const k = store.get('word'), w = S.word, hex = /^#[0-9a-f]{6}$/i; if (!k || typeof k !== 'object') return;
    if (typeof k.text === 'string') w.text = k.text.slice(0, 14); if (k.way === 'along') w.way = 'along'; if (k.mode === 'picture') w.mode = 'picture'; if (hex.test(k.pattern)) w.pattern = k.pattern; if (hex.test(k.ground)) w.ground = k.ground;
    if (Array.isArray(k.bitmap) && k.bitmap.length === 12 && k.bitmap.every(r => Array.isArray(r) && r.length === 13)) w.bitmap = k.bitmap.map(r => r.map(v => v ? 1 : 0));
  })();
  function word() {
    const w = S.word, body = $('sheetBody'), out = el('div', {}), top = el('div', { class: 'tabs full', role: 'group', 'aria-label': 'What to weave' }, [['word', 'A word'], ['picture', 'A small picture']].map(([k, t]) => btn(t, () => { w.mode = k; word(); }, { 'aria-pressed': w.mode === k })));
    const colours = el('div', {}, el('h3', {}, 'Pattern colour'), pots(w.pattern, h => { w.pattern = h; result(); }), el('h3', {}, 'Ground colour'), pots(w.ground, h => { w.ground = h; result(); }));
    if (w.mode === 'word') {
      const input = el('input', { type: 'text', id: 'wordText', maxlength: 14, autocomplete: 'off', spellcheck: 'false', value: w.text, oninput: ev => { w.text = ev.target.value; later(); } });
      const ways = el('div', { class: 'tabs full', role: 'group', 'aria-label': 'Which way it runs' }, [['across', 'Across the cloth'], ['along', 'Along the cloth']].map(([k, t]) => btn(t, () => { w.way = k; for (const b of ways.children) b.setAttribute('aria-pressed', b.textContent === t); result(); }, { 'aria-pressed': w.way === k })));
      body.replaceChildren(top, el('label', { class: 'field' }, el('span', {}, 'Your word'), input), ways, out, colours);
    } else {
      if (!w.bitmap) w.bitmap = Words.picture('heart'); const Gw = 13, Gh = 12, g = el('div', { class: 'grid', style: `grid-template-columns:repeat(${Gw},1fr);max-width:320px`, tabindex: 0, role: 'application', 'aria-label': 'Squares of the picture. Arrow keys move, space fills a square.' });
      const fitIn = b => { const o = Array.from({ length: Gh }, () => new Array(Gw).fill(0)), dy = Math.max(0, (Gh - b.length) >> 1), dx = Math.max(0, (Gw - b[0].length) >> 1); b.forEach((r, y) => r.forEach((v, x) => { if (o[y + dy] && x + dx < Gw) o[y + dy][x + dx] = v; })); return o; };
      if (w.bitmap.length !== Gh || w.bitmap[0].length !== Gw) w.bitmap = fitIn(w.bitmap);
      const show = () => { [...g.children].forEach((c, i) => c.classList.toggle('on', !!w.bitmap[Math.floor(i / Gw)][i % Gw])); }; for (let i = 0; i < Gw * Gh; i++) g.append(el('i')); show();
      let ink = null, cur = [0, 0]; const cell = ev => { const r = g.getBoundingClientRect(), x = Math.floor((ev.clientX - r.left) / r.width * Gw), y = Math.floor((ev.clientY - r.top) / r.height * Gh); return x < 0 || y < 0 || x >= Gw || y >= Gh ? null : [x, y]; };
      g.addEventListener('pointerdown', ev => { const c = cell(ev); if (!c) return; ev.preventDefault(); g.setPointerCapture(ev.pointerId); ink = w.bitmap[c[1]][c[0]] ? 0 : 1; w.bitmap[c[1]][c[0]] = ink; show(); }); g.addEventListener('pointermove', ev => { if (ink == null) return; const c = cell(ev); if (c) { w.bitmap[c[1]][c[0]] = ink; show(); } }); for (const k of ['pointerup', 'pointercancel']) g.addEventListener(k, () => { if (ink != null) { ink = null; result(); } });
      g.addEventListener('keydown', ev => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key]; if (!k && ev.key !== ' ') return; ev.preventDefault(); ev.stopPropagation(); if (k) cur = [D.mod(cur[0] + k[0], Gw), D.mod(cur[1] + k[1], Gh)]; else { w.bitmap[cur[1]][cur[0]] ^= 1; show(); result(); } [...g.children].forEach((c, i) => { c.style.outline = i === cur[1] * Gw + cur[0] ? '3px solid #a8392b' : ''; }); });
      const names = { heart: 'Heart', tree: 'Tree', star: 'Star', bird: 'Bird', house: 'House' };
      body.replaceChildren(top, el('div', { class: 'rowacts' }, Object.keys(names).map(k => btn(names[k], () => { w.bitmap = fitIn(Words.picture(k)); show(); result(); }, { class: 'act quiet' })), btn('Clear', () => { w.bitmap = fitIn([[0]]); show(); result(); }, { class: 'act quiet' })), g, out, colours);
    }
    let timer = 0; const later = () => { clearTimeout(timer); timer = setTimeout(result, 160); };
    function result() {
      store.set('word', w);
      const o = { way: w.way, pattern: w.pattern, ground: w.ground, name: w.mode === 'word' ? undefined : 'My picture' }, r = w.mode === 'word' ? Words.weaveWord(w.text, o) : Words.weaveBitmap(trim(w.bitmap), o);
      if (!r.ok) { fill(out, el('p', { class: 'warn', role: 'status' }, r.problem), r.instead ? btn('Turn it to run along the cloth', () => { w.way = 'along'; word(); }, { class: 'act' }) : ''); return; }
      const d = r.draft, t = st.tile(d), W0 = 552, H0 = Math.round(clamp(W0 * t[1] / t[0], 90, 640)), along = t[1] > t[0] * 1.6, c = el('canvas', { class: 'preview', width: W0, height: H0, role: 'img', 'aria-label': 'How the cloth will look' });
      c.getContext('2d').putImageData(st.swatch(d, W0, H0, { across: along ? Math.max(t[0] * 1.04, t[1] * 1.04 * W0 / H0) : t[0] * 1.02, whole: true }), 0, 0);
      out.replaceChildren(c, el('div', { class: 'rowacts' }, btn('Put it on the loom', () => { replace(d, null); st.view = 'flat'; if (S.place === 'draft') go('weave'); if (below() || short.matches) closeSheet(); setView('flat', wordZoom(d)); say(`${d.name} is on the loom. ${S.place === 'weave' ? 'The last rows are left for you to weave.' : 'Go to Weave to add the last rows.'}`); }, { class: 'act prime' })), el('p', { role: 'status' }, el('span', { class: 'good' }, `This needs ${r.shaftsNeeded} shafts. `), `There ${r.columns === 1 ? 'is 1 different column' : `are ${r.columns} different columns`} of squares, and each kind needs a shaft. Two more shafts hold the pattern thread down, so no float is longer than ${r.longest} threads.`));
      if (r.levers) out.append(el('p', { class: 'note', style: 'padding-top:8px' }, 'It needs more kinds of row than there are treadles, so each treadle lifts one shaft and you press several together.'));
    }
    result();
  }
  const trim = b => { if (!b.some(r => r.some(Boolean))) return b; let y0 = 0, y1 = b.length - 1, x0 = 0, x1 = b[0].length - 1; while (!b[y0].some(Boolean)) y0++; while (!b[y1].some(Boolean)) y1--; while (!b.some(r => r[x0])) x0++; while (!b.some(r => r[x1])) x1--; return Words.pad(b.slice(y0, y1 + 1).map(r => r.slice(x0, x1 + 1)), 1, 1); };
  const wordZoom = d => { const t = st.tile(d); return st.zoomFor(Math.max(t[0] * 1.1, t[1] * 1.08 * st.free.w / st.free.h)); };

  /* ---------- checks ---------- */
  function checks() {
    const d = hist.now, c = D.drawdown(d), f = D.floats(c), top = f.all.filter(x => x.length === f.longest).sort((a, b) => (a.side === 'face' ? 0 : 1) - (b.side === 'face' ? 0 : 1))[0], mm = f.longest / (d.perCm * (top && top.kind === 'warp' ? 1 / D.avgRowGap(d) : 1)) * 10, body = $('sheetBody'), at = body.scrollTop;
    const place = top && (top.kind === 'warp' ? `Warp thread ${top.thread + 1} lies over ${count(top.length, 'row')} there, starting at row ${top.start + 1}` : `Row ${top.thread + 1} lies over ${count(top.length, 'warp thread')} there, starting at warp thread ${top.start + 1}`), long = f.longest > 5 && mm > 6, L = D.layers(c), holds = D.clapham(c);
    const endless = !isFinite(f.longest) || f.longest >= Math.min(c.w, c.h) * 2 && !holds;
    const kids = [el('h3', {}, 'Longest float'), el('p', {}, el('span', { class: long || endless ? 'warn' : 'good' }, endless ? 'A thread never crosses to the other side. ' : `${count(f.longest, 'thread')}, about ${mm < 10 ? mm.toFixed(0) : (mm / 10).toFixed(1)} ${mm < 10 ? 'mm' : 'cm'} long. `), endless ? 'It just lies on the cloth and will fall off.' : `It is on the ${top.side === 'face' ? 'front' : 'back'}. ${place}. ${long ? 'That is long. It will catch on fingers and buttons, so keep it for things that are not handled much.' : f.longest <= 3 ? 'That is short, so the cloth will wear well.' : 'That is fine for most cloth.'}`),
      el('div', { class: 'rowacts' }, btn('Show me the float', () => showFloat(top), { class: 'act' })),
      el('h3', {}, 'Does it hold together?'), el('p', {}, el('span', { class: holds ? 'good' : 'warn' }, holds ? 'Yes, it is one cloth. ' : `No, it comes apart into ${L.groups.length} layers. `), holds ? 'Every thread is locked to every other, however far apart they are.' : `Nothing joins them, so you could lift one off the other.${d.shafts === 4 && L.groups.length === 2 && L.groups.every(g => g.warp.length && g.weft.length) ? ' Weavers do this on purpose to make tubes and double-width cloth.' : ''}`),
      holds ? null : el('div', { class: 'rowacts' }, btn('Show me the top layer', () => showLayer(L.groups[0]), { class: 'act' })),
      el('h3', {}, 'Yarn for a piece'), planner(d), el('h3', {}, 'Swap drafts as text'), wif(d)];
    fill(body, kids); body.scrollTop = at;
  }
  function showFloat(f) {
    const d = hist.now, w = d.threading.length, h = d.treadling.length, m = new Uint8Array(w * h); for (let i = 0; i < Math.min(f.length, 200); i++) { const e = f.kind === 'warp' ? f.thread : D.mod(f.start + i, w), p = f.kind === 'warp' ? D.mod(f.start + i, h) : f.thread; m[p * w + e] = f.kind === 'warp' ? 2 : 3; }
    if (S.place !== 'cloth') go('cloth'); st.over = f.side === 'back'; const sx = d.warpThick, sy = d.weftThick.map(t => t * d.set.rowGap), pos = (a, i) => { let x = 0; for (let k = 0; k < i; k++) x += a[k % a.length]; return x; }, midE = f.kind === 'warp' ? f.thread + 0.5 : f.start + f.length / 2, midP = f.kind === 'warp' ? f.start + f.length / 2 : f.thread + 0.5;
    const near = (a, v) => pos(a, Math.floor(v)) + (v % 1) * a[Math.floor(v) % a.length]; st.flat = { x: near(sx, midE), y: near(sy, midP) }; setView('flat', st.zoomFor(Math.max(16, f.length * 3.4))); st.showMarks(m); say(`The longest float, on the ${f.side === 'face' ? 'front' : 'back'} of the cloth.`); if (below()) { $('sheetBody').scrollTop = 0; }
  }
  function showLayer(g) { const d = hist.now, w = d.threading.length, h = d.treadling.length, m = new Uint8Array(w * h), a = new Set(g.warp), b = new Set(g.weft); for (let p = 0; p < h; p++) for (let e = 0; e < w; e++) m[p * w + e] = a.has(e) ? b.has(p) ? 1 : 2 : b.has(p) ? 3 : 0; if (S.place !== 'cloth') go('cloth'); st.over = false; setView('flat', st.zoomFor(26)); st.showMarks(m); say(`The top layer: ${count(g.warp.length, 'warp thread')} and ${count(g.weft.length, 'row')} in each repeat.`); }
  function planner(d) {
    const p = S.piece, box = el('div', {}), out = el('div', {}), num = (label, key, min, max, unit) => el('label', { class: 'field' }, el('span', {}, `${label}, ${unit}`), el('input', { type: 'number', inputmode: 'decimal', min, max, value: p[key], oninput: ev => { const v = parseFloat(ev.target.value); if (v >= min && v <= max) { p[key] = v; ev.target.removeAttribute('aria-invalid'); draw(); } else ev.target.setAttribute('aria-invalid', true); } }));
    const m = v => v >= 100 ? Math.round(v).toLocaleString('en') : v.toFixed(v < 10 ? 1 : 0);
    function draw() {
      const y = D.yarnPlan(d, { width: p.width, length: p.length, shrink: p.shrink / 100, waste: p.waste, pieces: p.pieces });
      out.replaceChildren(el('p', {}, el('b', {}, count(y.ends, 'warp thread')), ` at ${d.perCm} to the centimetre, ${y.widthOnLoom.toFixed(1)} cm wide on the loom. Cut each one ${(y.warpEach / 100).toFixed(2)} m long. Weave `, el('b', {}, count(y.rows, 'row')), '.'),
        el('table', { class: 'yarn' }, el('tr', {}, ['Colour', 'Warp', 'Weft', 'Together'].map(t => el('th', { scope: 'col' }, t))), y.byColour.filter(c => c.warp + c.weft > 0).map(c => el('tr', {}, el('td', {}, el('i', { class: 'pot', style: `color:${c.hex}` }), dyeName(c.hex)), ...[c.warp, c.weft, c.warp + c.weft].map(v => el('td', {}, m(v) + ' m')))), el('tr', {}, ['All', m(y.warp) + ' m', m(y.weft) + ' m', m(y.total) + ' m'].map(t => el('td', {}, el('b', {}, t))))));
    }
    draw(); box.append(el('div', { class: 'pair' }, num('Width', 'width', 1, 400, 'cm'), num('Length', 'length', 1, 5000, 'cm'), num('Shrinks by', 'shrink', 0, 50, '%'), num('Left on the loom', 'waste', 0, 300, 'cm')), out); return box;
  }
  function wif(d) {
    const box = el('div', {}), note = el('p', { class: 'note', role: 'status' }), area = el('textarea', { spellcheck: 'false', 'aria-label': 'Draft as WIF text', placeholder: 'Paste a WIF draft here' });
    const copy = async () => { const t = D.toWIF(hist.now); area.value = t; let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch (_) { area.focus(); area.select(); try { ok = document.execCommand('copy'); } catch (_) { /* shown below */ } } note.className = 'good'; note.textContent = ok ? 'Copied. Paste it into any weaving program that reads WIF.' : 'The text is selected below. Copy it from there.'; };
    const read = () => { const r = D.fromWIF(area.value); if (r.problem) { note.className = 'warn'; note.textContent = r.problem; return; } replace(r.draft, null); if (S.place === 'cloth') st.touch(); setTimeout(() => { const n = [...$('sheetBody').querySelectorAll('.note')].pop(); if (n) n.textContent = `${r.draft.name} is on the loom. ${r.notes.join(' ')}`; }, 0); };
    box.append(el('p', {}, 'WIF is the plain text most weaving programs share.'), el('div', { class: 'rowacts' }, btn('Copy this draft', copy, { class: 'act' }), btn('Open the pasted draft', read, { class: 'act quiet' })), area, note); return box;
  }

  /* ---------- lessons ---------- */
  let resume = null;
  const smallStage = () => stageBox.clientHeight < 640;
  /* a lesson shows only the buttons it needs, so the cloth has room */
  function lessonRoom() {
    const L = S.lesson >= 0 && Lessons.LIST[S.lesson], t = L && L.tools; stageBox.classList.toggle('learning', t === 'before' && !S.lessonDone); for (const id of ['auto', 'nextrow', 'speedwrap']) $(id).classList.toggle('away', !!L);
    document.querySelector('.ui[data-ui=draft]').hidden = S.place !== 'draft' || t === 'never' || t === 'after' && !S.lessonDone || t === 'before' && S.lessonDone && smallStage();
  }
  function lesson(i) {
    const L = Lessons.LIST[i], same = i > 0 && L.carry && S.lesson === i - 1 && L.carry(hist.now); stopDemo();
    if (S.lesson < 0) { clearTimeout(saving); saving = 0; const kept = handRows(); store.set('cloth', { draft: hist.now, book: S.bookId, rows: kept }); resume = { hist, id: S.bookId, kept }; closeSheet(); }
    S.lesson = i; S.look = {}; S.lessonDone = false; S.bookId = null; setAuto(false); if (!same) { hist = null; open(L.start(), { rows: L.rows, ends: L.ends }); } else ed.fit(); if (L.tools === 'before') ed.want = { e: 0, p: 0, rows: 8 }; S.mine = []; S.last = null; keepButton(); if (L.part) { if (L.part !== 'cloth') S.part = L.part; ed.part = L.part; }
    $('lesson').hidden = false; $('lesson').className = ''; $('lessonsButton').setAttribute('aria-pressed', true); $('lessonTitle').textContent = L.title; $('lessonCount').textContent = `Lesson ${i + 1} of ${Lessons.LIST.length}`; $('lessonText').textContent = L.text; $('lessonBack').disabled = i === 0;
    const n = $('lessonNext'); n.textContent = i === Lessons.LIST.length - 1 ? 'Weave my twill' : 'Next lesson'; n.disabled = i === Lessons.LIST.length - 1 || learned() <= i; closeBits(); go(L.place); $('lessonTitle').focus({ preventScroll: true });
  }
  const learned = () => { const n = store.get('lessons'); return Number.isInteger(n) ? n : 0; };
  function lessonCheck() {
    if (S.lesson < 0 || S.lessonDone) return; const L = Lessons.LIST[S.lesson]; if (!L.done(Object.assign({ draft: hist.now, rows: S.mine.map(r => r.treadles) }, S.look))) return;
    S.lessonDone = true; if (learned() <= S.lesson) store.set('lessons', S.lesson + 1); $('lesson').className = 'done'; $('lessonText').textContent = L.after; $('lessonNext').disabled = false; lessonRoom(); relayout(); if (L.see) ed.show(L.see(hist.now)); if (S.place === 'weave') prompt();
  }
  function leaveLessons(keep) {
    if (S.lesson < 0) return; S.lesson = -1; $('lesson').hidden = true; $('lessonsButton').setAttribute('aria-pressed', false); if (ed.part === 'cloth') ed.part = 'threading'; if (S.part !== 'loom') S.part = ed.part;
    const r = resume; resume = null; if (r) { hist = r.hist; S.bookId = r.id; if (!keep) dressLoom({ kept: r.kept }); } go(S.place);
  }
  $('lessonsButton').onclick = () => { stopDemo(); if (S.lesson >= 0) leaveLessons(); else lesson(learned() < Lessons.LIST.length ? learned() : 0); closeBits(); };
  $('lessonNext').onclick = () => {
    if (S.lesson < Lessons.LIST.length - 1) { lesson(S.lesson + 1); return; }
    const d = Object.assign(D.cloneDraft(hist.now), { name: 'My twill' }); replace(d, null); go('weave'); $('nextrow').focus({ preventScroll: true, focusVisible: false });
  };
  $('lessonBack').onclick = () => lesson(S.lesson - 1); $('lessonStop').onclick = () => { leaveLessons(); const b = $('lessonsButton'); (b.offsetParent ? b : $('more')).focus({ preventScroll: true }); };

  /* ---------- keys ---------- */
  const KEYS = D.KEYS, typing = t => t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
  addEventListener('keydown', ev => {
    if (ev.key === 'Escape') { if (!$('potbox').hidden) closePots(); else if ($('morelist').classList.contains('open')) { closeBits(); $('more').focus({ preventScroll: true }); } else if (S.sheet) closeSheet(); return; }
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z' && !typing(ev.target)) { ev.preventDefault(); step(!ev.shiftKey); return; }
    if (typing(ev.target) || ev.ctrlKey || ev.metaKey || ev.altKey || S.place !== 'weave') return;
    const i = KEYS.indexOf(ev.key.toLowerCase()); if (i >= 0 && ev.key.length === 1) { ev.preventDefault(); if (!ev.repeat) press('k' + ev.key.toLowerCase(), i); }
    else if (ev.key === ' ' && !(ev.target.closest && ev.target.closest('button'))) { ev.preventDefault(); if (!ev.repeat) { stopDemo(); draftedRow(); } }
  });
  addEventListener('keyup', ev => lift('k' + ev.key.toLowerCase())); addEventListener('blur', () => { for (const k of [...down.keys()]) lift(k, true); });

  /* ---------- begin ---------- */
  function stageTick(dt) { if (S.place !== 'weave' || !hist) return; if (S.auto) { wait += dt; if (!W.act && !W.queue.length && wait >= 1 / rate() - 0.02) { wait = 0; draftedRow(); } st.lively(120); } showDown(); }
  (function start() {
    let first = null, id = 'gooseeye'; const kept = store.get('cloth');
    if (kept && kept.draft) { try { const d = D.makeDraft(kept.draft); if (d.threading.length && d.treadling.length) { first = d; id = kept.book; } } catch (_) { /* begin afresh */ } }
    if (st.simple) { st.view = 'flat'; $('views').hidden = $('wash').hidden = true; }
    measure(); S.bookId = id; hist = D.History(first || Library.get(id)); dressLoom({ kept: first && ('rows' in kept ? kept.rows : store.get('rows')) }); go('weave');
    if (!S.mine.length && !S.bare && !calm.matches && !document.hidden) { S.demo = 7; $('speed').value = 45; setAuto(true); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { relayout(); });
  })();
  window.LoomApp = { S, st, ed, W, go, open, pick, openSheet, closeSheet, lesson, get draft() { return hist.now; }, setView, setAuto };
})();
