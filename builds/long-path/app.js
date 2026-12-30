/* The page: plant flags, walk, stand still, look closer. */
(() => {
  'use strict';
  const T = Time, $ = id => document.getElementById(id), { clamp, ease } = Scene, STOPS = T.STOPS, stepOf = STOPS.map(x => T.steps(x.at)), LAST_I = STOPS.length - 1;
  const stage = new Scene.Stage($('stage')), ground = new Ground(stage), small = matchMedia('(max-width: 760px), (max-height: 560px)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const S = { mode: 'title', s: T.START - 1, v: 0, t: 0, leg: null, at: null, ask: 0, guess: T.FLAGS.map(() => null), seen: 0, done: false, mark: null, busy: false };
  const KEY = 'long-path', load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } }, save = () => { try { localStorage.setItem(KEY, JSON.stringify({ guess: S.guess, seen: S.seen, done: S.done, s: S.mode === 'walk' ? S.s : S.s >= T.START - 1 ? T.START - 1 : 0 })); } catch { /* private window */ } };
  const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k === 'class' ? (e.className = v) : k.startsWith('on') ? e.addEventListener(k.slice(2), v) : v !== null && v !== undefined && v !== false && e.setAttribute(k, v === true ? '' : v); e.append(...kids.filter(k => k !== null && k !== undefined)); return e; };
  const pennant = (f, cls = '') => { const [paper] = Paper.label(f.hue), s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 20 32'); s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<path d="M1 0h2.6v32H1z" fill="#241a30" stroke="#fff" stroke-width=".8"/><path d="M3.6 1C9 2 14 0 20 1l-4 6 4 6c-6 1-11-1-16.400 0z" fill="${paper}" stroke="#fff" stroke-width="1"/>`; return s; };

  /* the card and its buttons. On a small screen the buttons stand where the thumb is */
  const card = $('card'), go = $('go');
  const put = (nodes, buttons, cls = '', low = small.matches) => {
    const held = card.contains(document.activeElement) || go.contains(document.activeElement); card.className = `card ${cls}`; const row = buttons.map(([words, act, main, off]) => el('button', { type: 'button', class: main ? 'main' : 'plain', onclick: act, disabled: off }, words)); card.replaceChildren(...nodes.filter(Boolean)); go.replaceChildren(); if (row.length) { if (low) go.append(...row.slice(1).reverse(), row[0]); else card.append(el('div', { class: 'row' }, ...row)); }
    if (held && row[0]) row[0].focus({ preventScroll: true }); card.scrollTop = 0; hang();
  };
  /* on a small screen the tags hang in the sky below the card, so that the animals in the sea stay free */
  const hang = () => {
    const box = $('tags'), tags = [...box.children], shut = card.classList.contains('away') || !card.childElementCount, below = shut ? 74 : card.offsetTop + card.offsetHeight + 8, st = !shut && small.matches && stage.tall && S.mode === 'walk' && S.at !== null ? STOPS[S.at] : null;
    /* they give way to the glass, and to what the card shows in the sky */
    const room = !st ? 1e9 : ['moon', 'crater', 'giants', 'stone'].includes(st.id) ? 0 : st.lens ? stage.glass().top - below : 1e9; box.style.setProperty('--below', `${below}px`); tags.forEach(x => { x.hidden = false; }); for (let i = tags.length - 1; i >= 0 && box.offsetHeight > room; i--) tags[i].hidden = true;
  }, gone = () => { card.classList.add('away'); go.replaceChildren(); hang(); };
  const away = buttons => { const held = card.contains(document.activeElement) || go.contains(document.activeElement); card.classList.add('away'); hang(); card.querySelectorAll('button').forEach(b => { b.disabled = true; }); go.replaceChildren(...buttons.map(([words, act, main]) => el('button', { type: 'button', class: main ? 'main' : 'plain', onclick: act }, words))); if (held && go.lastChild) go.lastChild.focus({ preventScroll: true }); };

  /* the board, the tags and the strip */
  let shown = '';
  const board = () => {
    const walk = S.mode === 'walk' || S.mode === 'end', near = S.mode === 'ground'; $('sign').hidden = !walk && !near; $('tags').hidden = S.mode !== 'walk'; $('all').hidden = S.mode !== 'walk' && !near; document.body.classList.toggle('guess', S.mode === 'guess'); document.body.classList.toggle('near', near);
    const ma = Math.max(0, T.START - S.s), now = Math.round(S.s), key = `${S.mode}|${now}|${ground.i}|${S.mark}|${S.at}|${S.leg ? 1 : 0}|${ma < 12 ? ma.toFixed(1) : 0}`; if (key === shown) return; shown = key;
    if (walk) { const u = T.unit(Math.max(ma, 0.001)), [paper, ink] = Paper.label(u.colour), css = document.documentElement.style; css.setProperty('--own', paper); css.setProperty('--own-ink', ink); css.setProperty('--sheet', Paper.css(Paper.light(u.colour, 0.86))); $('step').textContent = `Step ${T.count(S.s)}`; $('ago').textContent = ma < 0.3 ? 'Today' : T.ago(ma); $('middle').textContent = S.mode === 'end' ? '' : small.matches ? u.name : `You are in the ${u.name}`; }
    if (near) { const l = T.LAST[ground.i], m = T.mm(l.years); $('step').textContent = `${T.count(l.years)} years ago`; $('ago').textContent = `${m >= 10 ? Math.round(m) : m >= 1 ? m.toFixed(1) : m.toFixed(2)} millimetres before today`; $('middle').textContent = 'You are in the last step'; }
    if (S.mode === 'walk') { const h = T.day(ma), w = 1 / T.moon(ma), list = [ma > 4510 ? null : h > 23.93 ? 'A day lasts 24 hours' : h > 23.4 ? 'A day lasts almost 24 hours' : `A day lasts about ${Math.round(h)} hours`, { 'no oxygen': 'No oxygen in the air', 'too little oxygen': 'Too little oxygen to breathe', 'you can breathe': 'You can breathe' }[ma < 350 ? '' : T.breath(ma)], ma > 4510.5 ? 'No Moon yet' : w >= 1.25 ? `The Moon looks ${w >= 3 ? Math.round(w) : w.toFixed(1)} times as wide as today` : null].filter(Boolean), text = list.join('|'); if ($('tags').dataset.t !== text) { $('tags').dataset.t = text; $('tags').replaceChildren(...list.map(x => el('li', {}, x))); hang(); } }
    const strip = $('strip'), pos = S.mode === 'guess' ? S.mark ?? 0 : clamp(S.s, 0, T.START); $('you').hidden = S.mode === 'title' || S.mode === 'guess'; $('you').style.left = `${pos / T.START * 100}%`; $('blank').style.width = `${100 - (S.mode === 'title' && !S.seen || S.mode === 'guess' ? 0 : S.done ? T.START : Math.max(S.seen, S.s)) / T.START * 100}%`; strip.setAttribute('aria-valuenow', Math.round(pos)); strip.setAttribute('aria-valuetext', S.mode === 'guess' && S.mark === null ? 'No flag yet' : `Step ${T.count(pos)}, ${T.ago(T.START - pos)}`);
    if (S.mode === 'guess') $('middle').textContent = S.mark === null ? '' : small.matches ? T.ago(T.START - S.mark) : `Step ${T.count(S.mark)}, ${T.ago(T.START - S.mark)}`; if (S.mode === 'title') $('middle').textContent = '';
  };
  const flags = () => { $('flags').replaceChildren(...T.FLAGS.flatMap((f, i) => { const at = S.mode === 'guess' && i === S.ask ? S.mark : S.guess[i]; if (at === null || at === undefined || S.mode === 'title') return []; const s = pennant(f, S.mode === 'guess' && i === S.ask ? 'now' : ''); s.style.left = `${at / T.START * 100}%`; return [s]; })); stage.flags = T.FLAGS.flatMap((f, i) => (S.guess[i] === null ? [] : [{ S: S.guess[i], hue: f.hue, name: f.name }])); };
  const paint = () => { const W = $('strip').clientWidth; $('paper').replaceChildren(...T.UNITS.map(u => { const [paper, ink] = Paper.label(u.colour), w = (u.from - u.to) / T.START * W; return el('i', { style: `left:${(T.START - u.from) / T.START * 100}%;width:${(u.from - u.to) / T.START * 100 + 0.02}%;background:${w > 60 ? paper : u.colour};color:${ink}` }, w > u.name.length * (small.matches ? 7.6 : 8.6) + 8 ? u.name : ''); })); };

  /* the ways through the page */
  const sounds = () => { Sound.wake(); };
  const curtain = (change, then) => { if (S.busy) return; S.busy = true; const m = $('theatre'), wait = calm.matches ? 40 : 800; m.classList.add('shut'); setTimeout(() => { change(); shown = ''; board(); flags(); setTimeout(() => { m.classList.remove('shut'); S.busy = false; if (then) then(); }, calm.matches ? 40 : 260); }, wait); };
  const title = () => {
    S.mode = 'title'; S.s = T.START - 1; S.leg = null; const old = load(), goOn = old && old.seen > 1 && !old.done;
    put([el('h1', {}, 'The long path'), el('p', {}, `The Earth is ${T.count(T.START)} million years old. This path has a step for every million years, and you can walk all of it.`), el('p', {}, goOn ? 'You have already walked a part of it.' : 'But first, plant five flags where you think things happened.')], goOn ? [[`Go on from step ${T.count(old.s)}`, () => { sounds(); S.guess = old.guess; S.seen = old.seen; begin(old.s); }, true], ['Start again', () => { sounds(); S.seen = 0; S.guess = T.FLAGS.map(() => null); question(0); }]] : [['Plant the flags', () => { sounds(); S.seen = 0; question(0); }, true], ['Just walk', () => { sounds(); S.seen = 0; S.guess = T.FLAGS.map(() => null); begin(0); }]], 'first', false); board(); flags();
  };
  const question = i => {
    if (i >= T.FLAGS.length) return begin(0); S.mode = 'guess'; S.ask = i; S.mark = S.guess[i]; const f = T.FLAGS[i];
    const keys = card.contains(document.activeElement), next = S.plant = () => { if (S.mark === null) return; S.guess[i] = Math.round(S.mark); Sound.flag(); question(i + 1); };
    put([el('h2', {}, f.ask), el('p', {}, i ? 'Tap the long white strip at the bottom.' : 'Tap the long white strip at the bottom. At its left end the Earth begins, at its right end is today.')], [['Plant the flag', next, true, S.mark === null], [i === T.FLAGS.length - 1 ? 'Leave it out and walk' : 'Leave it out', () => { S.guess[i] = null; question(i + 1); }]], '', false); if (keys && S.mark === null) $('strip').focus({ preventScroll: true }); shown = ''; board(); flags();
  };
  const mark = at => { S.mark = clamp(Math.round(at), 1, T.START - 1); const b = card.querySelector('.main'); if (b) b.disabled = false; board(); flags(); };
  const begin = s => { gone(); curtain(() => { S.mode = 'walk'; S.s = s; S.v = 0; S.at = null; stage.settle(); stage.helm = T.helmet(T.START - s) ? 1 : 0; }, rest); };
  const verdict = (id, at) => { const i = T.FLAGS.findIndex(f => f.stop === id); if (i < 0 || S.guess[i] === null) return null; return el('div', { class: 'verdict' }, pennant(T.FLAGS[i]), el('span', {}, judge(S.guess[i], at))); };
  const judge = (guess, at) => { const d = Math.round(guess - at), n = Math.abs(d); return n <= 40 ? `Your flag stands ${n < 2 ? 'exactly here' : `only ${T.count(n)} steps away`}. Well guessed!` : `Your flag stands at step ${T.count(guess)}. That is ${T.count(n)} steps too ${d > 0 ? 'late' : 'early'}.`; };
  const nextStop = () => stepOf.findIndex(q => q > S.s + 0.5), lastStop = () => { let i = -1; stepOf.forEach((q, j) => { if (q < S.s - 0.5) i = j; }); return i; };
  /* standing still: at a stop there is a card, between stops only the way on */
  const rest = () => {
    S.leg = null; S.v = 0; const i = stepOf.findIndex(q => Math.abs(q - S.s) < 0.5); S.at = i < 0 ? null : i; S.seen = Math.max(S.seen, S.s); const n = nextStop(), p = lastStop(), on = n < 0 ? null : ['Walk on', () => walk(n), true], back = p < 0 ? null : ['Back', () => walk(p)];
    if (i >= 0) { const st = STOPS[i]; put([el('h2', {}, st.name), el('p', {}, T.text(st)), verdict(st.id, stepOf[i])], [i === LAST_I ? ['Look closer', closer, true] : on, back].filter(Boolean)); } else away([back, on].filter(Boolean)); save(); board();
  };
  const walk = i => {
    if (S.busy) return; sounds(); const to = stepOf[i], n = Math.abs(to - S.s); if (n < 0.01) return rest(); if (n > 760 || calm.matches) { gone(); curtain(() => { S.mode = 'walk'; S.s = to; S.v = 0; stage.settle(); stage.helm = T.helmet(T.START - to) ? 1 : 0; }, () => { Sound.stop(i); rest(); }); return; }
    S.leg = { a: S.s, b: to, i, u: 0, long: T.leg(n), fall: to > S.s && ['stone', 'crater'].includes(STOPS[i].id) }; S.at = null; away([['Stand still', rest, true]]);
  };
  const closer = () => { S.mode = 'ground'; ground.start(); near(0); };
  const near = i => { ground.go(i); Sound.near(i); const l = T.LAST[i], end = i === T.LAST.length - 1; put([el('h2', {}, l.name), el('p', {}, T.text(l)), l.id === 'us' ? verdict('us', T.START - l.years / 1e6) : null], [end ? ['Stand up again', finish, true] : ['Closer', () => near(i + 1), true], ['Back', () => (i ? near(i - 1) : (S.mode = 'walk', shown = '', rest()))]]); shown = ''; board(); };
  const finish = () => {
    curtain(() => { S.mode = 'end'; S.s = T.START; S.seen = T.START; S.done = true; S.v = 0; stage.settle(); stage.helm = 0; }, () => {
      const rows = T.FLAGS.flatMap((f, i) => { if (S.guess[i] === null) return []; const at = T.START - T.truth(f), a = S.guess[i] / T.START * 100, b = at / T.START * 100, d = Math.round(S.guess[i] - at), n = Math.abs(d), bar = el('div', {}, el('em', { style: `left:${Math.min(a, b)}%;width:${Math.abs(a - b)}%;background:${f.hue}` }), el('u', { style: `left:${b}%` })), flag = pennant(f); flag.style.left = `${a}%`; bar.append(flag); return [el('li', {}, bar, el('span', {}, `${f.name}: step ${T.count(at)}. Your flag: ${n < 2 ? 'exactly right.' : `${T.count(n)} steps too ${d > 0 ? 'late' : 'early'}.`}`))]; });
      put([el('h2', {}, 'Today'), el('p', {}, 'Here the path ends, for now. What comes next is white paper. Nobody has cut it yet.'), rows.length ? el('ul', { class: 'results' }, ...rows) : null], [['Walk it again', () => { S.done = false; begin(0); }, true], ['All stops', openList]], 'long', false); $('sign').hidden = true; save();
    });
  };
  const openList = () => { const reach = S.done ? T.START : S.seen, list = STOPS.map((st, i) => [st, i]).filter(([, i]) => stepOf[i] <= reach + 0.6), left = STOPS.length - list.length; $('stops').replaceChildren(...list.map(([st, i]) => el('li', {}, el('button', { type: 'button', style: `--c:${T.unit(st.at).colour}`, 'aria-current': S.at === i && S.mode === 'walk' ? 'true' : null, onclick: () => { $('list').close(); if (S.mode !== 'walk') { S.mode = 'walk'; shown = ''; } walk(i); } }, el('span', {}, T.count(stepOf[i])), el('span', {}, st.name)))), left ? el('p', {}, `${left} more ${left === 1 ? 'stop lies' : 'stops lie'} ahead of you.`) : ''); $('list').showModal(); };

  /* hands: the strip, dragging the stage, the wheel, the keys */
  const strip = $('strip'), where = e => { const r = strip.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1) * T.START; }; let held = false;
  const snap = at => { const px = strip.clientWidth / T.START; let best = 0; stepOf.forEach((q, i) => { if (Math.abs(q - at) < Math.abs(stepOf[best] - at)) best = i; }); return Math.abs(stepOf[best] - at) * px < 9 ? best : null; };
  strip.addEventListener('pointerdown', e => { if (S.busy || e.button > 0) return; held = true; strip.setPointerCapture(e.pointerId); sounds(); if (S.mode === 'guess') mark(where(e)); });
  strip.addEventListener('pointermove', e => { if (held && S.mode === 'guess') mark(where(e)); });
  strip.addEventListener('pointerup', e => { if (!held) return; held = false; if (S.mode !== 'walk') { if (S.mode === 'end' || S.mode === 'ground') { S.mode = 'walk'; shown = ''; } else return; } const at = where(e), i = snap(at); if (i !== null) return walk(i); const to = Math.min(at, T.START - 1); gone(); if (Math.abs(to - S.s) > 760 || calm.matches) curtain(() => { S.s = to; S.v = 0; stage.settle(); stage.helm = T.helmet(T.START - to) ? 1 : 0; }, rest); else { S.leg = { a: S.s, b: to, u: 0, long: T.leg(Math.abs(to - S.s)) }; S.at = null; away([['Stand still', rest, true]]); } });
  strip.addEventListener('pointercancel', () => { held = false; });
  strip.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key]; if (S.mode === 'guess') { if (d) mark((S.mark ?? T.START / 2) + d * 20); else if (e.key === 'Home') mark(1); else if (e.key === 'End') mark(T.START - 1); else if ((e.key === 'Enter' || e.key === ' ') && S.mark !== null) S.plant(); else return; } else if (S.mode === 'walk' && d) { const i = d > 0 ? nextStop() : lastStop(); if (i >= 0) walk(i); } else return; e.preventDefault(); e.stopPropagation(); });
  const c = $('stage'); let drag = null, wheel = 0;
  const free = ds => { S.leg = null; S.s = clamp(S.s + ds, 0, T.START - 1); if (S.at !== null) { S.at = null; away([]); } };
  c.addEventListener('pointerdown', e => { if (S.mode !== 'walk' || S.busy || e.button > 0) return; drag = { x: e.clientX, moved: false, id: e.pointerId }; });
  c.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x; if (!drag.moved) { if (Math.abs(dx) < 7) return; drag.moved = true; c.setPointerCapture(drag.id); c.classList.add('drag'); } drag.x = e.clientX; drag.v = -dx / stage.st; free(-dx / stage.st); });
  const drop = () => { if (drag && drag.moved) rest(); drag = null; c.classList.remove('drag'); }; c.addEventListener('pointerup', drop); c.addEventListener('pointercancel', drop);
  c.addEventListener('wheel', e => { if (S.mode !== 'walk' || S.busy) return; e.preventDefault(); const d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode ? 24 : 1); free(clamp(d, -240, 240) / stage.st); clearTimeout(wheel); wheel = setTimeout(rest, 260); }, { passive: false });
  addEventListener('keydown', e => { if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || $('list').open || S.busy) return; const onButton = e.target.closest && e.target.closest('button'); if (e.key === 'ArrowRight' || e.key === ' ' && !onButton) { if (S.mode === 'walk') { if (S.leg) { if (e.key === ' ') rest(); } else if (S.at === LAST_I) closer(); else { const i = nextStop(); if (i >= 0) walk(i); } } else if (S.mode === 'ground' && ground.i < T.LAST.length - 1) near(ground.i + 1); else return; e.preventDefault(); } else if (e.key === 'ArrowLeft') { if (S.mode === 'walk' && !S.leg) { const i = lastStop(); if (i >= 0) walk(i); } else if (S.mode === 'ground') { if (ground.i) near(ground.i - 1); else { S.mode = 'walk'; shown = ''; rest(); } } } });
  $('all').addEventListener('click', openList); $('shut').addEventListener('click', () => $('list').close()); $('list').addEventListener('click', e => { if (e.target === $('list')) $('list').close(); });
  $('sound').addEventListener('click', () => { Sound.wake(); Sound.set(!Sound.on); $('sound').textContent = Sound.on ? 'Sound on' : 'Sound off'; $('sound').setAttribute('aria-pressed', String(Sound.on)); });

  /* the clock of the page */
  let sharp = 1; const fit = () => { stage.calm = calm.matches; stage.size(c.clientWidth || 800, c.clientHeight || 500, Math.min(2, devicePixelRatio || 1) * sharp, small.matches ? Math.min(330, innerWidth * 0.44) + 12 : 438); paint(); hang(); shown = ''; board(); };
  const tick = dt => {
    S.t += dt; const before = S.s; if (S.leg) { const L = S.leg; L.u = Math.min(1, L.u + dt / L.long); S.s = L.a + (L.b - L.a) * ease(L.u); if (L.fall && L.long * (1 - L.u) < 1.45) { L.fall = false; stage.fall(); setTimeout(() => { if (!document.hidden) Sound.crash(); }, 1500); } if (L.u >= 1) { S.s = L.b; if (L.i !== undefined) Sound.stop(L.i); rest(); } }
    const raw = (S.s - before) / Math.max(dt, 0.001); S.v = S.leg ? raw : S.v + (raw - S.v) * Math.min(1, dt * 14); if (Math.abs(S.v) < 0.01) S.v = 0; if (Math.floor(S.s) !== Math.floor(before) && Math.abs(S.v) < 9) Sound.step(Math.floor(S.s)); Sound.blow(Math.abs(S.v)); if (S.mode === 'walk') S.seen = Math.max(S.seen, S.s);
    if (S.mode === 'ground') ground.draw(S.t, dt); else { const n = nextStop(); stage.draw({ s: S.s, v: S.v, t: S.t, dt, to: S.leg ? S.leg.b : n < 0 ? S.s : stepOf[n], lens: S.mode === 'walk' && S.at !== null ? STOPS[S.at].lens : null }); } board();
  };
  /* a slow computer gets a coarser picture, once or twice, while the walker stands still. The moments when new scenery is cut do not count */
  let last = 0, slow = 0, count = 0; const loop = now => { const gap = now - last, dt = Math.min(0.05, gap / 1000 || 0.016); last = now; tick(dt); if (gap < 400 && !S.leg && !S.busy && !stage.cutting) { slow += gap; if (++count === 90) { if (slow / count > 36 && sharp > 0.5) { sharp = sharp === 1 && devicePixelRatio > 1.4 ? 0.65 : sharp - 0.25; fit(); } slow = count = 0; } } requestAnimationFrame(loop); };
  let again = 0; addEventListener('resize', () => { clearTimeout(again); again = setTimeout(fit, 120); }); small.addEventListener('change', () => { if (S.mode === 'walk' && !S.leg) rest(); }); calm.addEventListener('change', fit);
  if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('700 16px Philosopher'), document.fonts.load('400 16px Philosopher')]).then(() => { stage.clear(); paint(); }, () => {});
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) Sound.blow(0);
    last = performance.now();
  });
  title(); fit(); requestAnimationFrame(loop);
  globalThis.longpath = { S, stage, ground, walk, rest, near, closer, finish, begin, mark, tick, stepOf, question, title };
})();
