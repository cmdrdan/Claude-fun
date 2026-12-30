/* app.js: puts the page together: the tower, the steps, the magnifier and the game. */
(function () {
  'use strict';
  const { Blocks, Challenges, Computer, Assembler, Programs, Draw, Look, Panels, Steps, Bench, Engine } = window;
  const h = Panels.h, $ = s => document.querySelector(s), KEY = 'switch-to-game';
  /* Words with sums kept in one piece, and {a} for the name of a wire. */
  function rich(tag, attrs, text) {
    const e = h(tag, attrs); text.replace(/(\d) ([+−=]) (?=\d)/g, '$1\u00a0$2\u00a0').replace(/\b0 and 1\b/g, '0\u00a0and\u00a01').split(/\{(\w)\}/).forEach((t, i) => { if (t) e.append(i % 2 ? h('b', { class: 'wire', text: t }) : t); }); return e;
  }
  const nf = n => String(n).replace(/\B(?=(\d{3})+$)/g, ',');

  /* ---------- what the page remembers ---------- */
  const store = { done: {}, wires: {}, user: {}, text: {}, best: {}, sound: false };
  try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const k in store) if (s && s[k] !== undefined && typeof s[k] === typeof store[k]) store[k] = s[k]; } catch (e) { /* no storage: the page still works */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* same */ } };
  // never trust old saved wiring blindly: it has to pass the check again
  (function () { const d = Blocks.makeDefs(); for (const id in store.user) { let ok = false; try { ok = Challenges.BY_ID[id] && Challenges.check(id, store.user[id], d).ok; } catch (e) { ok = false; } if (!ok) { delete store.user[id]; delete store.done[id]; } } })();

  const tasksOf = i => Steps.STEPS[i].items.filter(x => x.task || x.panel).map(x => x.task || x.panel);
  const extra = id => Challenges.BY_ID[id] && Challenges.BY_ID[id].extra;
  const stepDone = i => tasksOf(i).filter(t => !extra(t)).every(t => store.done[t]);
  const nextStep = () => { for (let i = 0; i < Steps.STEPS.length; i++) if (!stepDone(i)) return i; return Steps.STEPS.length; };

  /* the reader's switch wiring is what gets drawn inside every NAND */
  const ourNand = Blocks.SWITCHES.nand.wires;
  function wearNand() { const w = store.user.nand; Blocks.SWITCHES.nand.wires = w ? Blocks.SWITCHES.nand.fixedWires.concat(w) : ourNand; }
  wearNand();

  let engine = null, engineKey = '';
  function getEngine() {
    const key = JSON.stringify(Object.keys(store.user).filter(k => k !== 'nand' && k !== 'switch').sort().map(k => [k, store.user[k]]));
    if (!engine || key !== engineKey) { engine = new Engine(store.user); engineKey = key; engine.onSound = beep; }
    return engine;
  }

  /* ---------- sound: the number in the sound row is the note ---------- */
  let audio = null;
  function beep(n) {
    if (!store.sound || !audio || !view || !view.sounds) { if (audio) audio.gain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.01); return; }
    if (n) audio.osc.frequency.setValueAtTime(Math.min(4000, n * 5), audio.ctx.currentTime);
    audio.gain.gain.setTargetAtTime(n ? 0.05 : 0, audio.ctx.currentTime, n ? 0.004 : 0.03);
  }
  function setSound(v) {
    store.sound = v; save();
    if (v && !audio) try { const C = window.AudioContext || window.webkitAudioContext, ctx = new C(), osc = ctx.createOscillator(), gain = ctx.createGain(); osc.type = 'square'; gain.gain.value = 0; osc.connect(gain); gain.connect(ctx.destination); osc.start(); audio = { ctx, osc, gain }; } catch (e) { store.sound = false; }
    if (audio && v) audio.ctx.resume(); if (!v) beep(0);
  }
  function soundButton() { const b = h('button', { type: 'button', role: 'switch', class: 'quiet', onclick: () => { setSound(!(store.sound && audio)); show(); } }), show = () => { const on = store.sound && !!audio; b.setAttribute('aria-checked', on ? 'true' : 'false'); b.textContent = on ? 'Sound is on' : 'Sound is off'; }; show(); return b; }

  /* ---------- playing ---------- */
  const GAMES = {
    stack: {
      name: 'Stack', text: Programs.STACK, buttons: [['drop', 'Drop', '']],
      tip: 'Drop the block when it is right above the last one. The space bar works too.', over: 'The tower is done. Press Drop for a new one.', counts: 'Blocks',
      about: 'The block, the tower and the rule that trims what hangs over are',
      tries: [
        ['firstpace:', 'firstpace', 'is how many beats the block waits between moves. Try 15, then 3.'],
        ['firstblock:', 'firstblock', 'is a picture of the block. Draw another with 16 marks: # is on, . is off. It may even have a hole in it.'],
        ['streakgoal:', 'streakgoal', 'at 1 makes the block grow after every perfect drop.'],
        ['and block', 'and block', 'is the rule of the game. Change it to “get block” and nothing ever hangs over.']]
    },
    tunnel: {
      name: 'Tunnel', text: Programs.TUNNEL, buttons: [['left', 'Left', ''], ['right', 'Right', '']],
      tip: 'Hold Left or Right to steer the dot between the walls. The arrow keys work too.', over: 'You hit the wall. Press Left or Right to go again.', counts: 'Rows',
      about: 'The walls, the bends and the dot you steer are',
      tries: [
        ['firstpace:', 'firstpace', 'is how many beats go by between one row and the next. Try 20 for a stroll.'],
        ['firstgap:', 'firstgap', 'is a picture of the way through. Make it wider, or put a post in the middle of it.'],
        ['closings:', 'closings', 'is how often the walls close in. Try 0, or 8 if you are brave.'],
        ['jump crash', 'jump crash', 'is what makes the walls hard. Change it to “jump safe” and you can drive through them.']]
    }
  };
  let playing = 'stack';
  const gameText = () => store.text[playing] || GAMES[playing].text;
  function loadGame(auto) {
    const E = getEngine(); if (auto) playing = 'stack';
    E.onTick = null; E.speed = 'full'; E.auto = auto;
    const own = auto ? GAMES.stack.text : gameText(); let a = Assembler.assemble(own); if (!a.ok) a = Assembler.assemble(GAMES[playing].text);
    if (E.playing !== a.lines.join('\n') || E.program !== E.playingAsm) { E.load(a); E.playing = a.lines.join('\n'); E.playingAsm = E.program; }
    return E;
  }
  const score = () => { const r = engine.names.score; return r === undefined ? null : engine.machine.row(r); };
  const lost = () => { const r = engine.names.lost; return r !== undefined && engine.machine.row(r) === 1; };
  function watchBest() { if (engine.auto || store.text[playing]) return; const s = score(); if (s > (store.best[playing] || 0) && lost()) { store.best[playing] = s; save(); } }
  const BIT = { left: 4, drop: 2, right: 1 }; let down = 0;
  function pushButton(name, v) { down = v ? down | BIT[name] : down & ~BIT[name]; if (engine) engine.press(down); if (view && view.pressed) view.pressed(); }
  function gameButton(name, label, cls) {
    const b = h('button', { type: 'button', class: 'big ' + (cls || ''), text: label, 'aria-label': label });
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('down'); pushButton(name, 1); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => b.addEventListener(t, () => { b.classList.remove('down'); pushButton(name, 0); }));
    b.addEventListener('contextmenu', e => e.preventDefault()); b.dataset.push = name;
    b.addEventListener('click', e => { if (e.detail === 0) { pushButton(name, 1); setTimeout(() => pushButton(name, 0), 90); } });      // a screen reader or a voice only sends a click
    return b;
  }
  const heldKeys = {};
  const KEYS = { ' ': 'drop', ArrowDown: 'drop', Enter: 'drop', ArrowLeft: 'left', ArrowRight: 'right' };
  window.addEventListener('keydown', e => {
    if (!view || !view.plays || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target, own = (e.key === ' ' || e.key === 'Enter') && t.dataset && t.dataset.push, k = own || KEYS[e.key]; if (!k || /^(INPUT|TEXTAREA|SUMMARY)$/.test(t.tagName) || (t.tagName === 'CANVAS' && e.key !== ' ')) return;
    if ((e.key === 'Enter' || e.key === ' ') && /^(BUTTON|A)$/.test(t.tagName) && !t.classList.contains('big')) return;
    e.preventDefault(); if (!e.repeat) { heldKeys[e.key] = k; pushButton(k, 1); }
  });
  window.addEventListener('keyup', e => { const k = heldKeys[e.key]; delete heldKeys[e.key]; if (k && down & BIT[k]) pushButton(k, 0); });
  // after a click on a button that is not for playing, the space bar goes back to the game
  document.addEventListener('click', e => { const f = document.activeElement; if (e.detail && view && view.plays && f && f.tagName === 'BUTTON' && !f.classList.contains('big')) f.blur(); });
  window.addEventListener('blur', () => { if (down) { down = 0; if (engine) engine.press(0); } });

  /* ---------- the frame ---------- */
  const main = $('#main'); let view = null, frameAsked = 0;
  function frame(now) { frameAsked = 0; if (document.hidden || !view) return; if (view.frame) view.frame(now); ask(); }
  function ask() { if (!frameAsked) frameAsked = requestAnimationFrame(frame); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) beep(0); else ask(); });

  function nav(current) {
    const list = $('#steps'); list.innerHTML = '';
    Steps.STEPS.forEach((s, i) => list.append(h('a', { href: '#' + (i + 1), class: (stepDone(i) ? 'done ' : '') + (current === i ? 'here' : ''), 'aria-label': 'Step ' + (i + 1) + ': ' + s.title + (stepDone(i) ? ' (done)' : ''), 'aria-current': current === i ? 'step' : null, title: s.title, text: i + 1 })));
    const places = $('#places'); places.innerHTML = '';
    places.append(h('a', { href: '#game', class: current === 'game' ? 'here' : '', text: 'Game' }), h('a', { href: '#look', class: current === 'look' ? 'here' : '', text: 'Look inside' }));
    const here = list.querySelector('.here'); if (here && list.scrollWidth > list.clientWidth) list.scrollLeft = here.offsetLeft - list.clientWidth / 2 + 20;
    moreSteps();
  }

  function moreSteps() { const l = $('#steps'); l.classList.toggle('more', l.scrollLeft + l.clientWidth < l.scrollWidth - 6); }
  $('#steps').addEventListener('scroll', moreSteps, { passive: true }); window.addEventListener('resize', moreSteps);
  let was = '';
  function open(name) {
    const from = was; was = name;
    if (view && view.leave) view.leave();
    beep(0); down = 0; if (engine) { engine.press(0); engine.onTick = null; }
    main.innerHTML = ''; document.body.className = ''; window.scrollTo(0, 0);
    const n = parseInt(name, 10);
    if (n >= 1 && n <= Steps.STEPS.length) view = stepView(n - 1);
    else if (name === 'game') { if (engine && from !== 'game' && from.slice(0, 4) !== 'look') engine.playing = null; view = gameView(); }
    else if (name.slice(0, 4) === 'look') view = lookView(name.slice(5));
    else view = homeView();
    ask();
  }
  let route = '';
  const go = r => { route = r; try { if (location.hash.slice(1) !== r) { location.hash = r; return; } } catch (e) { /* framed: no address to change */ } open(r); };
  window.addEventListener('hashchange', () => { route = decodeURIComponent(location.hash.slice(1)); open(route); });
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href^="#"]'); if (a && !e.ctrlKey && !e.metaKey) { e.preventDefault(); go(a.getAttribute('href').slice(1)); } });

  /* ---------- home ---------- */
  function homeView() {
    document.body.className = 'home'; nav(null);
    const E = loadGame(true), next = nextStep(), total = nf(E.machine.nands);
    const canvas = h('canvas', { 'aria-hidden': 'true' }), over = h('div', { class: 'over' }), box = h('div', { class: 'tower' }, canvas, over);
    const drop = gameButton('drop', 'Drop'), points = h('b', {}), tip = h('p', {}), side = h('div', { class: 'side' }, h('p', { class: 'score' }, 'Blocks ', points), drop, tip);
    const list = h('ol', { class: 'contents' }, Steps.STEPS.map((s, i) => h('li', {}, h('a', { href: '#' + (i + 1), class: stepDone(i) ? 'done' : '' }, h('b', { text: i + 1 }), h('span', { text: s.title })))));
    main.append(h('div', { class: 'homegrid' },
      h('div', { class: 'intro' },
        h('h1', { text: 'From switch to game' }),
        h('p', { class: 'lead', text: 'This is a whole computer, and it is playing a game. The windows look closer and closer into it, down to one pair of switches.' }),
        h('p', { class: 'go' }, h('a', { class: 'cta', href: next < 14 ? '#' + (next + 1) : '#game', text: next === 0 ? 'Start with one switch' : next < 14 ? 'Carry on with step ' + (next + 1) : 'Play and change the game' }))),
      box,
      h('div', { class: 'about' }, h('p', { text: 'It is made of ' + total + ' copies of one small part, called a gate, and every copy is worked out as you watch. In fourteen short steps you can build it yourself. You start with a single switch, and in step 2 you make the gate.' }), list)));
    const tower = new Look.Tower(canvas, E);
    let W = 0, HH = 0;
    const layout = () => {
      const w = box.clientWidth, hh = window.innerHeight; if (w === W && hh === HH || !w) return; W = w; HH = hh;
      const L = tower.layout(w, Math.max(690, Math.min(980, hh - box.getBoundingClientRect().top - window.scrollY - 22)));
      over.innerHTML = ''; over.style.height = L.H + 'px';
      L.win.forEach(q => { const b = h('a', { class: 'win w-' + q.id, href: q.id === 'screen' ? '#game' : '#look/' + q.path, 'aria-label': q.id === 'screen' ? 'Open the game' : 'Look into: ' + q.label }, h('span', { text: q.label })); b.style.cssText = 'left:' + q.x + 'px;top:' + q.y + 'px;width:' + q.w + 'px;height:' + q.h + 'px'; over.append(b); });
      side.style.cssText = 'left:' + L.side.x + 'px;top:' + L.side.y + 'px;width:' + L.side.w + 'px;height:' + L.side.h + 'px'; over.append(side);
    };
    layout();
    const observer = new ResizeObserver(layout);
    observer.observe(box);
    addEventListener('resize', layout);
    return { plays: true, sounds: true, pressed() { }, leave() {
      observer.disconnect();
      removeEventListener('resize', layout);
    }, frame(now) {
      E.frame(now); tower.draw(); watchBest(); const s = score(); if (points.textContent !== String(s)) points.textContent = s === null ? '' : s;
      const t = E.auto ? 'It is playing by itself. Press Drop to take over.' : lost() ? 'The tower is done. Press Drop for a new one.' : 'Drop the block on the one below.'; if (tip.textContent !== t) tip.textContent = t;
    } };
  }

  /* ---------- a step ---------- */
  const lampCell = v => '<i class="' + (v ? 'on' : '') + '">' + (v ? 1 : 0) + '</i>';
  function stepView(i) {
    document.body.className = 'step'; nav(i);
    const S = Steps.STEPS[i], live = [], page = h('article', { class: 'page' }, h('header', {}, h('b', { class: 'num', text: i + 1 }), h('h1', { text: S.title })));
    main.append(page);
    let holdText = [], sections = [], panel = null;
    const defs = () => Blocks.makeDefs(store.user);
    const finish = h('div', { class: 'finish' });
    const refresh = () => {
      nav(i); finish.innerHTML = '';
      const ok = stepDone(i), last = i === Steps.STEPS.length - 1;
      const owned = ['nand', 'not', 'and', 'or', 'xor', 'half', 'full', 'cell', 'chooser', 'double'].filter(k => k === 'nand' ? store.done.nand : store.done[k]);
      if (owned.length) { const d = defs(); finish.append(h('div', { class: 'drawer' }, h('h2', { text: 'Your drawer' }), h('ul', {}, owned.map(k => { const n = Blocks.countNands(d, k); return h('li', { class: 'chip t-' + k }, h('b', { text: d[k].name }), h('span', { text: k === 'nand' ? '2 switches' : n === 1 ? '1 NAND' : n + ' NANDs' })); })))); }
      finish.append(h('p', { class: 'go' }, i > 0 ? h('a', { class: 'back', href: '#' + i, text: 'Step ' + i }) : null, h('a', { class: ok ? 'cta' : 'cta wait', href: last ? '#game' : '#' + (i + 2), text: last ? (ok ? 'Play the game' : 'Skip to the game') : ok ? 'Step ' + (i + 2) + ': ' + Steps.STEPS[i + 1].title : 'Skip to step ' + (i + 2) })));
    };
    const markDone = id => { if (!store.done[id]) { store.done[id] = true; save(); refresh(); } };

    S.items.forEach(item => {
      if (item.p) { holdText.push(rich('p', {}, item.p)); return; }
      if (item.after) { page.append(h('div', { class: 'after' }, rich('p', {}, item.after))); return; }
      const side = h('div', { class: 'side' }, holdText), stage = h('div', { class: 'stage' }), sec = h('section', { class: 'part' }, side, stage); holdText = [];
      if (item.task && extra(item.task)) {
        const more = h('details', { class: 'puzzle' }, h('summary', { text: 'A puzzle: ' + (Challenges.BY_ID[item.task].name) + ' from four NANDs' }), sec);
        page.append(more); let made = false;
        more.addEventListener('toggle', () => { if (more.open && !made) { made = true; board(item, side, stage); } });
        if (store.done[item.task]) more.open = true;
        return;
      }
      page.append(sec);
      if (item.task) board(item, side, stage);
      else {
        const ctx = { engine: getEngine(), side, done: () => markDone(item.panel), saved: () => store.text[item.panel], keep: t => { if (t === null) delete store.text[item.panel]; else store.text[item.panel] = t; save(); } };
        ctx.engine.playing = null; panel = Panels[item.panel](stage, ctx);
      }
    });
    page.append(finish); refresh();

    function board(item, side, stage) {
      const ch = Challenges.BY_ID[item.task], id = ch.id, table = h('div', { class: 'table' }), result = h('p', { class: 'result', role: 'status' });
      const tools = h('div', { class: 'controls' }), hint = h('p', { class: 'hinttext', hidden: true });
      let wheel = null;
      side.append(rich('p', { class: 'ask' }, item.ask)); if (id === 'sub4') { const w = Wheel(); wheel = w.show; side.append(w.el); }
      if (id === 'switch') side.append(h('p', { class: 'key', text: 'The page tries every press for you and fills in the last column. The yellow row is what the board shows now. Tap a row to see it on the board.' }));
      side.append(table);
      let bench = null, k = 0, solved = !!store.user[id], rows = [];
      const entry = { id, visible: true, make, tick: t => { if (!bench) return; bench.tick(t); if (wheel) wheel(bench.numberOf(ch.numbers[0].pins), bench.numberOf(ch.numbers[1].pins), bench.inputs.sub); } };
      const cell = id === 'switch' ? v => '<i class="' + (v ? 'on' : '') + '">' + (v ? 'on' : 'off') + '</i>' : lampCell;
      const names = p => (ch.labels && ch.labels[p]) || p;
      if (ch.rows) {
        const outs = ch.outputs, one = outs.length === 1, t = h('table', { class: outs.length > 2 ? 'tight' : id === 'switch' ? 'words' : '' });
        t.innerHTML = '<thead><tr>' + ch.inputs.map(p => '<th>' + names(p) + '</th>').join('') + outs.map(o => '<th class="want">' + (one ? 'it should be' : names(o)) + '</th>').join('') + '<th class="yours">yours</th></tr></thead>';
        const body = h('tbody', {});
        ch.rows.forEach(r => { const tr = h('tr', { tabindex: '0', 'aria-label': 'Try: ' + ch.inputs.map(p => names(p) + ' ' + (r.set[p] ? 'on' : 'off')).join(', '), onclick: () => bench.setInputs(r.set), onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); bench.setInputs(r.set); } } }); tr.innerHTML = ch.inputs.map(p => '<td>' + cell(r.set[p]) + '</td>').join('') + outs.map(o => '<td class="want">' + cell(r.want[o]) + '</td>').join('') + '<td class="yours"></td>'; body.append(tr); rows.push({ tr, yours: tr.lastChild }); });
        t.append(body); table.append(t);
      } else { const g = Panels.Goals((ch.trials || ch.script).map(x => x.say)); rows = g; table.append(g.el); }
      const changed = (wires, r) => {
        store.wires[id] = wires.map(w => w.slice()); save();
        if (ch.rows) r.rows.forEach((q, n) => { rows[n].yours.innerHTML = q.restless ? 'restless' : ch.outputs.map(o => cell(q.got[o])).join(''); rows[n].tr.classList.toggle('ok', q.ok); });
        else r.rows.forEach((q, n) => rows.set(n, q.ok));
        if (r.ok) {
          const fresh = !store.user[id] || JSON.stringify(store.user[id]) !== JSON.stringify(wires);
          store.user[id] = wires.map(w => w.slice()); save(); wearNand();
          result.textContent = praise(ch); result.className = 'result ok';
          if (!solved && bench) bench.celebrate(); solved = true;
          hint.hidden = true; markDone(id);
          if (fresh) { refresh(); later(entry); }
        } else { solved = false; result.className = 'result'; result.textContent = store.done[id] ? 'This wiring no longer works. The computer keeps using the one that did.' : ''; }
        if (bench) buttons();
      };
      const undo = h('button', { type: 'button', text: 'Undo', onclick: () => bench.undo() }), redo = h('button', { type: 'button', text: 'Redo', onclick: () => bench.redo() }), clear = h('button', { type: 'button', text: 'Clear', 'aria-label': 'Take all the wires out', onclick: () => bench.clear() });
      const help = h('button', { type: 'button', text: 'Hint', onclick: () => { hint.hidden = false; if (k < ch.hints.length) { hint.textContent = ch.hints[k++]; } else bench.help(); buttons(); } });
      function buttons() { undo.disabled = !bench.past.length; redo.disabled = !bench.future.length; clear.disabled = bench.wires.length === (ch.given || []).length; help.textContent = k < ch.hints.length ? (k ? 'Another hint' : 'Hint') : 'Put one wire in for me'; help.disabled = solved; if (blinker) { blinker.hidden = !solved; blinker.textContent = bench.auto ? 'Tick it yourself' : 'Let a blinker do the ticking'; } }
      const blinker = ch.counts ? h('button', { type: 'button', hidden: true, onclick: () => { bench.auto = !bench.auto; if (!bench.auto && bench.inputs.tick) bench.setInput('tick', 0); buttons(); } }) : null;
      tools.append(undo, redo, clear, help); if (blinker) tools.append(blinker);
      const holder = h('div', {}); stage.append(holder, tools, hint, result);
      function make() {
        const wires = bench ? bench.wires : store.wires[id] || store.user[id] || null, inputs = bench ? Object.assign({}, bench.inputs) : null, past = bench ? bench.past : null; if (bench) bench.destroy();
        bench = null; const all = defs(), own = Object.assign({}, all); // the board itself is always the plain panel, never the finished piece
        own[ch.panel] = Blocks.makeDefs()[ch.panel]; if (ch.kind === 'switches') own.nand = all.nand;
        const b = new Bench(holder, { ch, defs: own, wires: valid(ch, own, wires), onChange: (w, r) => { if (!bench) bench = b2(); changed(w, r); }, onInput: set => { if (ch.rows) ch.rows.forEach((r, n) => rows[n].tr.classList.toggle('at', ch.inputs.every(p => r.set[p] === set[p]))); } });
        function b2() { return null; }
        bench = b; entry.bench = b; if (inputs) b.setInputs(inputs); if (past) b.past = past; if (b.o.onInput) b.o.onInput(b.inputs); buttons();
      }
      make(); live.push(entry);
      if (window.IntersectionObserver) new IntersectionObserver(es => es.forEach(e => { entry.visible = e.isIntersecting; })).observe(stage);
    }
    // a finished piece goes straight into the boards further down
    function later(from) { let seen = false; live.forEach(e => { if (e === from) seen = true; else if (seen) e.make(); }); }
    return {
      live, frame(now) { live.forEach(e => { if (e.visible) e.tick(now); }); if (panel) { engine.frame(now); if (panel.frame) panel.frame(now); } },
      leave() { live.forEach(e => e.bench && e.bench.destroy()); if (panel && panel.leave) panel.leave(); if (engine) { engine.playing = null; engine.onTick = null; } }
    };
  }
  /* The numbers 0 to 15 on a wheel, and the two ways round it to the same place. */
  function Wheel() {
    const C = 110, at = (n, r) => { const t = n / 16 * Math.PI * 2 - Math.PI / 2; return [C + Math.cos(t) * r, C + Math.sin(t) * r]; }, f = v => v.toFixed(1);
    const el = h('div', { class: 'wheel' }), way = (a, n, r) => { let d = ''; const k = Math.max(1, Math.abs(n) * 4); for (let i = 0; i <= k; i++) { const p = at(a + n * i / k, r); d += (i ? 'L' : 'M') + f(p[0]) + ' ' + f(p[1]); } return d; };
    const head = (a, n, r) => { const p = at(a + n, r), t = (a + n) / 16 * 360 + (n < 0 ? 180 : 0); return '<path d="M-7 -7L4 0L-7 7z" transform="translate(' + f(p[0]) + ' ' + f(p[1]) + ') rotate(' + f(t) + ')"/>'; };
    let key = '';
    return { el, show(a, b, take) {
      const k = a + ',' + b + ',' + take; if (k === key) return; key = k; const to = take ? (a - b + 16) % 16 : (a + b) % 16; let s = '';
      for (let n = 0; n < 16; n++) { const p = at(n, 92), on = n === a || n === to; s += '<circle cx="' + f(p[0]) + '" cy="' + f(p[1]) + '" r="13" class="' + (n === to ? 'to' : n === a ? 'from' : '') + '"/><text x="' + f(p[0]) + '" y="' + f(p[1] + 5) + '"' + (on ? ' class="lit"' : '') + '>' + n + '</text>'; }
      if (b) { s += '<g class="way"><path class="line" d="' + way(a, take ? -b : b, 66) + '"/>' + head(a, take ? -b : b, 66) + '</g>'; if (take && b < 16) s += '<g class="other"><path class="line" d="' + way(a, 16 - b, 48) + '"/>' + head(a, 16 - b, 48) + '</g>'; }
      const words = !b ? 'Stay at ' + a + '.' : take ? 'From ' + a + ', back ' + b + ' is ' + to + '. Forward ' + (16 - b) + ' is ' + to + ' too.' : 'From ' + a + ', forward ' + b + ' is ' + to + '.';
      el.innerHTML = '<svg viewBox="0 0 220 220" aria-hidden="true">' + s + '</svg><p>' + words + '</p>';
    } };
  }
  function valid(ch, defs, wires) {
    if (!wires) return null;
    try { const ref = ch.kind === 'switches' ? Draw.switchTerms(Blocks.SWITCHES[ch.panel]).names : null; wires.forEach(w => { if (ref) { if (!ref.includes(w[0]) || !ref.includes(w[1])) throw 0; } else { Blocks.refAt(defs, defs[ch.panel], w[0], 0); Blocks.refAt(defs, defs[ch.panel], w[1], 0); } }); Challenges.check(ch.id, wires, defs); return wires; } catch (e) { return null; }
  }
  function praise(ch) {
    if (ch.id === 'xor4' || ch.id === 'chooser4') { const E = getEngine(); return 'It works, with four NANDs. Your whole computer now needs ' + nf(E.machine.nands) + '.'; }
    return { switch: 'It works. One wire is now controlling another.', nand: 'It works. This is your NAND, and every gate from here on is made of it.', add4: 'It adds. Try a few numbers of your own above the board.', sub4: 'It adds and takes away. Try it with the button on and off.', loop: 'It remembers. Try to turn it off.', blink: 'It will go on like this for as long as there is power.', counter: 'It counts. Press tick as often as you like. It starts at 0, and after 15 it goes round to 0 again.', pick2: 'It works. One number in, one line on.' }[ch.id] || 'It works. The ' + ch.name + ' is in your drawer.';
  }

  /* ---------- the magnifier ---------- */
  function speedBar(E) {
    const opts = [['Stop', 0], ['1', 1], ['10', 10], ['100', 100], ['Full', 'full']], box = h('div', { class: 'speed', role: 'group', 'aria-label': 'ticks a second' }), bs = opts.map(o => { const b = h('button', { type: 'button', text: o[0], 'aria-label': o[1] === 0 ? 'stop the clock' : o[1] === 'full' ? 'full speed' : o[1] + ' ticks a second', onclick: () => { E.speed = o[1]; E.askTick = 0; show(); } }); return b; });
    const one = h('button', { type: 'button', class: 'one', text: 'One tick', onclick: () => { E.speed = 0; if (E.askTick < 2) E.step(); show(); } }), show = () => bs.forEach((b, i) => b.setAttribute('aria-pressed', E.speed === opts[i][1] ? 'true' : 'false'));
    show(); box.append(h('span', { text: 'Ticks a second' }), h('div', {}, bs), one); return { el: box, show };
  }
  function lookView(path) {
    document.body.className = 'looking'; nav('look');
    const E = loadGame(!lookView.mine), canvas = h('canvas', { tabindex: '0', role: 'img', 'aria-label': 'The whole computer. Arrow keys move, plus and minus zoom, Enter goes into the piece in the middle, Backspace goes out.' });
    const name = h('h1', {}), about = h('p', {}), now = h('p', { class: 'now' }), count = h('p', { class: 'size' }), out = h('button', { type: 'button', text: 'Zoom out', onclick: () => lens.out() });
    const dive = h('button', { type: 'button', class: 'press', text: 'Fly down to a switch', onclick: () => { const g = Look.DIGIT + '.half1.xor', n = E.defs.xor.partById.nand ? '.nand' : '.n1'; lens.dive(['memory.k15', '', 'cpu', 'cpu.adder', Look.DIGIT, Look.DIGIT + '.half1', g, g + n]); } });
    const scr = Panels.ScreenView(E, { max: 132 }), pads = GAMES[playing].buttons.map(b => gameButton(b[0], b[1], 'small')), speed = speedBar(E);
    const card = h('div', { class: 'card' }, name, about, now, count, h('div', { class: 'controls' }, out, dive)), foot = h('div', { class: 'foot' }, speed.el), play = h('div', { class: 'play' }, h('div', { class: 'screenbox' }, scr.el), h('div', { class: 'pads' }, pads));
    const wrap = h('div', { class: 'lens' }, canvas, card, play, foot); main.append(wrap);
    const lens = new Look.Lens(canvas, E); let W = 0, H = 0, here = null, soon = 6;
    const room = (w, hh) => w > 900 && hh >= 500 ? { t: 14, b: 92, l: 330, r: 176, below: { t: Math.max(card.offsetHeight, 240) + 40, b: 92, l: 16, r: 16 } } : hh < 500 && w > 560 ? { t: 10, b: foot.offsetHeight + 18, l: card.offsetWidth + 18, r: play.offsetWidth + 18 } : { t: card.offsetHeight + 20, b: foot.offsetHeight + 160, l: 8, r: 8, narrow: true };
    const layout = () => {
      const w = wrap.clientWidth, hh = wrap.clientHeight; if (!w) return;
      if (w === W && hh === H) { lens.pad = room(w, hh); if (soon && !lens.flight && !lens.tour && lens.aim !== undefined) { soon--; lens.jump(lens.aim); } return; }     // the card and the screen find their own size in the first moments
      const first = !W; W = w; H = hh; soon = 6; lens.layout(w, hh, room(w, hh)); if (first) { lens.jump(''); if (path) { let ok = true; try { Look.area(E.machine.root, path); } catch (e) { ok = false; } if (ok) setTimeout(() => lens.fly(path), 350); } } else lens.jump(lens.aim || lens.path || ''); };
    lens.onHere = (p, inst) => {
      here = { p, inst }; const id = inst.c.id, part = inst.part;
      name.textContent = cap((part && part.label) || inst.c.def.name); about.textContent = Steps.PLACES[p] || Steps.ABOUT[id] || '';
      const n = inst.c.nands; count.textContent = id === 'nand' ? 'Two switches.' : nf(n) + (n === 1 ? ' NAND.' : ' NANDs.') + (p === '' ? ' Tap a part to go into it.' : ''); out.disabled = p === '';
    };
    const cap = s => s[0].toUpperCase() + s.slice(1);
    const v = E.machine.circuit.val, num = w => { let n = 0; for (let i = w.length - 1; i >= 0; i--) n = n * 2 + v[w[i]]; return n; };
    const onoff = w => v[w] ? 'on' : 'off';
    const sayNow = () => {
      if (!here) return ''; const { inst } = here, id = inst.c.id, p = n => inst.pin(n);
      if (E.speed === 'full' && !E.askTick) return id === 'computer' ? nf(E.rate.shown) + ' ticks in the last second.' : 'Slow the clock to follow single signals.';
      if (id === 'nand') return 'a is ' + onoff(p('a')[0]) + ', b is ' + onoff(p('b')[0]) + ', so the output is ' + onoff(p('out')[0]) + '.';
      if (id === 'adder16') return num(p('a')) + ' + ' + num(p('b')) + (v[p('c')[0]] ? ' + 1' : '') + ' = ' + num(p('sum')) + (num(p('a')) + num(p('b')) + v[p('c')[0]] > 65535 ? ' (the last carry falls off the end)' : '');
      if (id === 'full') return v[p('a')[0]] + ' + ' + v[p('b')[0]] + ' + ' + v[p('c')[0]] + ' gives sum ' + v[p('sum')[0]] + ', carry ' + v[p('carry')[0]] + '.';
      if (id === 'processor' || id === 'computer' || id === 'control') { const s = E.machine.state(); const names = {}; for (const k in E.names) names[E.names[k]] = k; return (s.turn ? 'Doing: ' + Assembler.disassemble(s.instruction, names) + '.' : 'Reading row ' + s.place + '.'); }
      if (inst.c.def.pins.out) { const o = p('out'); return o.length > 1 ? 'It holds or gives ' + num(o) + '.' : 'Its output is ' + onoff(o[0]) + '.'; }
      return '';
    };
    layout();
    let resized = false;
    const observer = new ResizeObserver(() => { resized = true; });
    for (const element of [wrap, card, foot, play]) observer.observe(element);
    return {
      leave() { observer.disconnect(); },
      plays: true, sounds: true,
      pressed() { lookView.mine = true; },
      frame(t) {
        if (resized || (soon && !lens.flight && !lens.tour && lens.aim !== undefined)) {
          resized = false;
          layout();
        }
        E.frame(t);
        lens.tick(t);
        scr.frame();
        watchBest();
        const s = sayNow();
        if (now.textContent !== s) now.textContent = s;
      }
    };
  }

  /* ---------- the game ---------- */
  function gameView() {
    document.body.className = 'gaming'; nav('game');
    const E = loadGame(false), G = GAMES[playing], id = playing, scr = Panels.ScreenView(E, { get max() { return window.innerWidth > 900 ? Math.max(250, Math.min(430, window.innerHeight - 545)) : Math.min(430, window.innerHeight * 0.55); } }), points = h('b', {}), best = h('b', {}), tip = h('p', { class: 'says', 'aria-live': 'polite' });
    lookView.mine = true; E.auto = false;
    const keep = t => { if (t === G.text) delete store.text[id]; else store.text[id] = t; save(); };
    const ed = Panels.Editor({ label: 'the program of the game', onEdit: (a, t) => { keep(t); if (a.ok) { reload(); changed.textContent = 'Your change is in. The machine has started again.' + (t === G.text ? '' : ' The best score is only kept for the original.'); } else changed.textContent = 'The machine is still running the last version that made sense.'; } });
    const changed = h('p', { class: 'says', role: 'status' }), watch = Panels.Watch(E), speed = speedBar(E);
    const reload = () => { const was = E.speed; E.playing = null; loadGame(false); E.speed = was; watch.set(ed.asm()); };
    const reset = h('button', { type: 'button', text: 'Put the original back', onclick: () => { const old = ed.get(); ed.set(G.text); keep(G.text); reload(); changed.textContent = ''; if (old === G.text) { changed.textContent = 'This is the original.'; return; } changed.append('The original is back. ', h('button', { type: 'button', class: 'quiet', text: 'No, give me mine', onclick: () => { ed.set(old); keep(old); reload(); changed.textContent = 'Yours is back.'; } })); } });
    const find = t => h('li', {}, h('button', { type: 'button', class: 'quiet', text: t[1], onclick: () => { const i = ed.get().split('\n').findIndex(l => l.includes(t[0])); if (i >= 0) ed.goTo(i); else changed.textContent = 'That line is not in your version any more.'; } }), ' ' + t[2]);
    const used = Assembler.assemble(G.text).used;
    const choose = h('div', { class: 'choose', role: 'group', 'aria-label': 'Which game' }, Object.keys(GAMES).map(k => h('button', { type: 'button', 'aria-pressed': k === id ? 'true' : 'false', text: GAMES[k].name, onclick: () => { if (k === id) return; playing = k; const y = window.scrollY; open('game'); window.scrollTo(0, y); const b = main.querySelector('.choose [aria-pressed=true]'); if (b) b.focus({ preventScroll: true }); } })));
    main.append(h('div', { class: 'gamegrid' },
      h('div', { class: 'cabinet' }, h('div', { class: 'top' }, h('h1', { text: G.name }), choose), h('div', { class: 'scores' }, h('span', {}, G.counts + ' ', points), h('span', {}, 'Best ', best)), h('div', { class: 'screenbox' }, scr.el), h('div', { class: 'pad' }, G.buttons.map(b => gameButton(b[0], b[1], G.buttons.length > 1 ? 'mid' : ''))), tip, h('div', { class: 'controls' }, soundButton(), h('a', { class: 'quiet', href: '#look', text: 'Look inside while it runs' })), speed.el),
      h('div', { class: 'program' },
        h('p', { text: 'You know every part of this. ' + G.about + ' ' + used + ' numbers in memory, obeyed one at a time by ' + nf(E.machine.nands) + ' NANDs. ' + (E.ownPieces ? 'The gates in them are the ones you wired. ' : '') + 'Choose the other game and only the numbers change.' }),
        nextStep() >= 14 ? h('p', { class: 'ending', text: nf(E.machine.nands * 2) + ' switches are working for you now. You began with one.' }) : null,
        h('p', { text: 'Here is the program. Change a line and the game changes at once. The grey column shows each row and the number in it. One thing in it is new to you, the finger: “point” aims it at a row, and “there” means the row it points at.' }),
        ed.el, ed.problems, h('div', { class: 'controls' }, reset, h('a', { class: 'quiet', href: '#look/cpu', text: 'Watch the processor run it' })), changed,
        h('h2', { text: 'Things to try' }), h('ul', { class: 'try' }, G.tries.map(find)),
        h('h2', { text: 'Numbers the program is keeping' }), watch.el, Panels.Reference())));
    ed.set(gameText()); watch.set(ed.asm()); if (E.speed !== 'full') { E.speed = 'full'; speed.show(); }
    return { plays: true, sounds: true, pressed() { }, frame(t) {
      E.frame(t); scr.frame(); watchBest(); watch.frame(); const s = score(); const a = s === null ? '' : String(s), b = String(store.best[id] || 0); if (points.textContent !== a) points.textContent = a; if (best.textContent !== b) best.textContent = b;
      const w = E.machine.stopped() ? 'The program has stopped.' : E.speed === 0 && !E.askTick ? 'The clock is stopped, so nothing moves. Choose Full to play.' : lost() ? G.over : G.tip; if (tip.textContent !== w) tip.textContent = w;
      if (E.speed !== 'full') { const q = E.machine.state(); ed.mark(q.turn ? q.place + 255 & 255 : q.place, true); } else ed.mark(-1);
    } };
  }

  window.App = { store, go, GAMES, get view() { return view; }, get engine() { return engine; } };
  try { route = decodeURIComponent(location.hash.slice(1)); } catch (e) { route = ''; }
  open(route);
})();
