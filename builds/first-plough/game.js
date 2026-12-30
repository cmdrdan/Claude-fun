/* First plough out: the game itself. Keeps the night so far, listens to taps,
   swipes, keys and gamepads, and tells the stage what to show. */
(function () {
  'use strict';
  const Core = globalThis.PloughCore, Solver = globalThis.PloughSolver, Maker = globalThis.PloughMaker, Villages = globalThis.PloughVillages.list, Plan = globalThis.PloughPlan, Why = globalThis.PloughWhy;
  const $ = id => document.getElementById(id), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const calm = globalThis.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

  /* ---------- what is remembered ---------- */
  const store = {
    data: { done: {}, last: 1, sound: false },
    load() { try { const d = JSON.parse(localStorage.getItem('first-plough.v1')); if (d && typeof d === 'object') { if (d.done && typeof d.done === 'object') this.data.done = d.done; if (d.last >= 1 && d.last <= Villages.length) this.data.last = d.last | 0; this.data.sound = d.sound === true; this.data.numbers = d.numbers === true; if (typeof d.draft === 'string') this.data.draft = d.draft; if (d.now && typeof d.now.key === 'string' && Array.isArray(d.now.moves)) this.data.now = d.now; } } catch (e) { /* a private window: nothing is kept */ } },
    save() { try { localStorage.setItem('first-plough.v1', JSON.stringify(this.data)); } catch (e) { /* nothing is kept */ } },
  };
  store.load();

  /* ---------- the night so far ---------- */
  const G = { v: null, key: '', kind: '', states: [], moves: [], seen: 0, best: null, plan: null, over: false, page: '', hold: 0, lanes: [], keys: [], marks: {} };
  const state = () => G.states[G.states.length - 1];
  const sound = globalThis.PloughSound.create();
  const canvas = $('print'), picture = $('picture');
  let stage = globalThis.PloughStage.create(canvas, { arrive: rec => arrived(rec), undone: rec => undone(rec), progress: (rec, f) => progress(rec, f) });
  stage.quiet = calm.matches;
  if (calm.addEventListener) calm.addEventListener('change', () => { stage.quiet = calm.matches; });

  /* Long sums are done a little at a time, so the picture never stops. */
  const jobs = [];
  function think(v, from, done, limit) {
    const s = Solver.search(v, from || Core.start(v)), job = { s, done, dead: false, limit: limit || 400000 };
    const slice = ms => { const t = performance.now(); while (!s.over && performance.now() - t < ms) { s.run(80); if (s.opened > job.limit) { job.dead = true; done(null, s); return true; } } if (s.over) { job.dead = true; done(s.answer, s); return true; } return false; };
    if (!slice(12)) { job.slice = slice; jobs.push(job); }
    return job;
  }
  function work() { while (jobs.length && jobs[0].dead) jobs.shift(); if (jobs.length && jobs[0].slice(7)) jobs.shift(); }

  /* ---------- opening a village ---------- */
  const seedOf = v => Core.hash((v.id ? 'village ' + v.id : v.date ? 'day ' + v.date : 'code ' + Core.encode(v)));
  function dayWords(date) { const m = /^(\d+)-(\d+)-(\d+)$/.exec(date); return m ? +m[3] + ' ' + MONTHS[+m[2] - 1] : ''; }

  function open(v, how) {
    G.v = v; G.kind = how || (v.id ? 'village' : v.date ? 'day' : 'code');
    G.key = v.id ? 'v' + v.id : v.date ? 'd' + v.date : 'c' + Core.hash(Core.encode(v)).toString(36);
    G.states = [Core.start(v)]; G.moves = []; G.seen = 0; G.over = false; G.plan = null; G.best = v.best || null; G.bestBroken = 0; G.lanes = []; G.history = [G.states[0]]; G.slots = null; G.fox = null; G.answer = null;
    jobs.forEach(j => { j.dead = true; });
    show('');
    $('book').classList.remove('done');
    $('stamp').className = ''; $('finish').hidden = true;
    $('number').textContent = v.id ? v.id : v.date ? +v.date.slice(8) : '\u2744\uFE0E';
    $('title').textContent = v.name || 'A village of your own';
    $('sub').textContent = v.id ? (v.new ? 'New: ' + v.new[0].toLowerCase() + v.new.slice(1) : v.id + ' of ' + Villages.length) : v.date ? dayWords(v.date) : 'From a village code';
    fitTitle(); if (v.id) { store.data.last = v.id; store.save(); }
    G.ready = false; const sheet = ++turnings;
    const first = think(v, null, a => { if (G.v !== v) return; if (a) { G.best = a.fuel; G.bestBroken = a.broken; G.plan = { at: 0, answer: a }; } else G.best = null; meter(); });
    G.first = first;
    G.shownState = G.states[0]; G.fuelShown = 0;
    say(v.note || intro(v)); meter(); sound.morning(false); $('exits').innerHTML = $('tags').innerHTML = ''; $('undo').disabled = $('again').disabled = true;
    // Printing a new village takes a moment: show the bare sheet and the new name first.
    const print = () => { if (sheet !== turnings) return; stage.open(v, seedOf(v)); canvas.style.opacity = ''; G.ready = true; G.kept = null; G.missed = false; const now = store.data.now; refresh(); tags(); fresh = samples = slow = 0; if (now && now.key === G.key && (G.kind === 'village' || G.kind === 'day') && now.moves.every(m => Number.isInteger(m) && m >= 0 && m < v.streets.length)) { replay(now.moves); if (G.moves.length && !G.over) say('Your night so far is still here. Undo takes it back.', true); } };
    if (G.sync) print(); else { canvas.style.opacity = 0; requestAnimationFrame(() => setTimeout(print, 0)); if (document.hidden) print(); }
  }
  let turnings = 0;

  /* One sentence for a village that did not come with one. */
  function intro(v) {
    const k = new Set(v.streets.map(s => s.kind)), bits = [];
    if (k.has('oneway')) bits.push('follow the arrows');
    if (k.has('hill')) bits.push('uphill costs double');
    if (k.has('wide')) bits.push('wide roads need two passes');
    if (k.has('bakery')) bits.push('clear the baker\'s street in time');
    if (k.has('bus')) bits.push('clear the bus route in time');
    if (k.has('drift')) bits.push('the windy road fills up again');
    if (k.has('bridge')) bits.push('the old bridge is cheap only at first');
    if (k.has('snowman')) bits.push('pass the snowman once only');
    if (k.has('clear')) bits.push('some streets are clear already');
    if (v.depots.length > 1) bits.push('finish at either depot');
    if (!bits.length) return 'Clear every street and come home to the depot on the least fuel you can.';
    return bits.slice(-3).map(s => s[0].toUpperCase() + s.slice(1) + '.').join(' ');
  }

  /* The night so far is kept, so that a page that was closed comes back where it was. */
  function keepNight() { if (G.kind !== 'village' && G.kind !== 'day') return; const now = G.moves.length && !G.over ? { key: G.key, moves: G.moves.slice() } : null; if (JSON.stringify(now) === JSON.stringify(store.data.now || null)) return; store.data.now = now; store.save(); }
  function openNumber(n) { open(Villages[clamp(n, 1, Villages.length) - 1]); }

  /* ---------- driving ---------- */
  function laneFor(i, forward) {         // a wide road is done one side at a time, keeping left
    if (G.v.streets[i].kind !== 'wide') return 0;
    const done = G.lanes.filter(l => l && l.street === i);
    if (done.length !== 1) return -1;
    return done[0].side * (forward ? 1 : -1) * -1;
  }
  function drive(street) {
    if (G.over || G.page || !G.ready) return false;
    const s = state(), t = Core.move(G.v, s, street);
    if (!t) { refuse(); return false; }
    const exit = Core.exits(G.v, s).find(e => e.street === street), lane = laneFor(street, exit.forward), refills = [];
    G.v.streets.forEach((d, i) => {
      if (d.kind !== 'drift') return;
      if (s.left[i] === 0 && t.left[i] === 1) refills.push({ street: i, amount: 1 });
      else if (t.until[i] >= 0 && i !== street) refills.push({ street: i, amount: 0.46 * (t.fuel - t.until[i] + d.n) / d.n });
    });
    if (G.passing) house(); G.kept = null;
    G.lanes.push(lane ? { street, side: lane * (exit.forward ? 1 : -1) } : null);
    G.states.push(t); G.moves.push(street);
    stage.drive({ street, forward: exit.forward, cost: t.fuel - s.fuel, lane, snowy: s.left[street] > 0, refills, index: G.states.length - 1, after: t });
    if (t.done) G.over = true;
    G.fox = null;
    if (G.plan) { if (G.plan.answer.route[G.moves.length - 1 - G.plan.at] !== street) G.plan = null; }
    refresh();
    return true;
  }
  function refuse() { sound.no(); picture.classList.remove('shake'); void picture.offsetWidth; picture.classList.add('shake'); }

  function undo() {
    if (G.moves.length === 0 && G.kept && !G.page && G.ready) { const k = G.kept; G.kept = null; replay(k); return false; }
    if (G.moves.length === 0 || G.page || !G.ready) return false;
    const wasOver = G.over; if (G.passing) house();
    G.states.pop(); G.moves.pop(); G.lanes.pop(); G.over = false; G.plan = null;
    stage.undo();
    if (wasOver) leaveMorning();
    G.fox = null;
    refresh();
    return true;
  }
  function leaveMorning() {
    clearTimeout(G.finishing); G.finishing = 0;
    stage.night(); stage.dawnGoal = Math.min(stage.dawnGoal, dawnFor(state().fuel)); sound.morning(false);
    $('finish').hidden = true; $('stamp').className = ''; $('book').classList.remove('done'); layout();
  }
  function again() { if (!G.moves.length) return; const kept = G.moves.slice(); while (undo()); house(); G.kept = kept; refresh(); }
  /* Drives a list of streets at once, without the show: for a night that was left half done. */
  function replay(moves) { for (const m of moves) if (G.over || !drive(m)) break; stage.rush(); refresh(); tags(); meter(); }

  const dawnFor = fuel => { const b = G.best || Math.max(20, fuel); return fuel <= b ? fuel / b * 0.97 : Math.min(1.16, 0.97 + (fuel - b) / b * 0.5); };

  /* The stage says that a street has been driven, or driven back. */
  function progress(rec, f) { const a = G.record(rec.index - 1), k = a + rec.cost * f; G.fuelShown = k; stage.dawnGoal = dawnFor(k); stage.awake = G.best ? Math.max(0, k - G.best) : 0; G.meterDirty = true; }
  G.record = i => (G.history[i] ? G.history[i].fuel : 0);
  function arrived(rec) {
    G.missed = false;
    const s = rec.after || G.states[rec.index]; if (!s) return;
    const before = G.history[rec.index - 1] || G.shownState; G.history[rec.index] = s; G.shownState = s; G.fuelShown = s.fuel;
    sound.arrive();
    // what changed for the neighbours
    const was = Core.promiseState(G.v, before), is = Core.promiseState(G.v, s);
    is.forEach((p, i) => {
      stage.promise(i, p);
      if (p === was[i]) return;
      const type = G.v.promises[i].type, by = G.v.promises[i].by;
      if (p === 'broken') { sound.broken(); say(type === 'bakery' ? 'It is past ' + by + ' and the baker is still snowed in. She will manage, but it is no perfect night.' : type === 'bus' ? 'It is past ' + by + ' and the bus is stuck. It will leave late.' : 'Oh. The second pass has buried the snowman.'); } else if (p === 'kept') { sound.kept(); if (!s.done) say(type === 'bakery' ? 'The baker has her door open. The bread will be on time.' : type === 'bus' ? 'The bus is on its way.' : 'The snowman is still standing.'); }
    });
    G.v.streets.forEach((d, i) => { if (d.kind === 'drift' && before.left[i] === 0 && s.left[i] === 1) say('The wind has filled the windy road again.'); });
    if (!s.done && s === state()) {
      if (Core.allClear(s) && !Core.allClear(before)) say('Every street is clear. Now home to ' + (G.v.depots.length > 1 ? 'a depot.' : 'the depot.'));
      const ways = Core.exits(G.v, s), rest = s.left.filter(n => n > 0).length;
      if (!ways.length) say('There is no way on from here. Undo to go back.');
      else if (G.v.depots.includes(s.at) && rest && !ways.some(e => s.left[e.street] > 0)) { G.missed = true; say('You are home, but ' + (rest === 1 ? 'one street is' : (NUM[rest] || rest) + ' streets are') + ' still under snow.', true); }
      else if (G.v.id === 1 && rec.index === 1 && G.best) say('That burned ' + s.fuel + ' fuel. Get home on ' + G.best + ' and nobody can do better.');
    }
    tags(); meter();
    if (s.done && s === state()) finish(s);
  }
  function undone(rec) {
    G.missed = false;
    const s = G.history[rec.index - 1] || G.states[0]; G.history.length = rec.index; G.shownState = s; G.fuelShown = s.fuel;
    Core.promiseState(G.v, s).forEach((p, i) => stage.promise(i, p));
    stage.dawnGoal = dawnFor(s.fuel); stage.awake = G.best ? Math.max(0, s.fuel - G.best) : 0; tags(); meter();
    if (rec.index === 1 && !G.fox && !G.passing) house();
  }

  /* ---------- finishing ---------- */
  const GRADE = [
    { name: 'The roads are clear, but the village was up first.' },
    { name: 'A few early lamps.' },
    { name: 'You were home before anyone woke.' },
  ];
  function gradeOf(fuel, broken) { return broken === 0 && G.best && fuel <= G.best ? 2 : broken === 0 && G.best && fuel <= G.best * 1.12 + 1 ? 1 : 0; }
  function finish(s) {
    if (!G.best && G.first && !G.first.dead && G.first.slice) G.first.slice(1500);        // a very quick driver on a very slow machine
    const broken = Core.brokenCount(s), grade = G.best && G.bestBroken ? (broken <= G.bestBroken && s.fuel <= G.best ? 2 : 0) : gradeOf(s.fuel, broken), old = store.data.done[G.key];
    G.over = true;
    if (!old || grade > old.g || (grade === old.g && s.fuel < old.f)) { store.data.done[G.key] = { g: grade, f: s.fuel }; store.save(); }
    stage.park(s.at); stage.morning(grade + 1); sound.morning(true);
    // the tune: every street a note, higher on the map is higher in the scale, driven twice is doubled
    sound.tune(tuneOf());
    $('exits').innerHTML = '';
    G.finishing = setTimeout(() => { if (state() !== s) return; finishCard(s, grade, broken); }, stage.quiet ? 250 : 1100);
  }
  function tuneOf() {
    const ys = G.v.nodes.map(n => n.y), lo = Math.min(...ys), hi = Math.max(...ys), n = new Map(); let at = G.v.depots[0];
    return G.moves.map(i => { const st = G.v.streets[i]; at = st.a === at ? st.b : st.a; n.set(i, (n.get(i) || 0) + 1); return { d: 5 + Math.round((hi - G.v.nodes[at].y) / (hi - lo || 1) * 9), len: clamp(Math.round(st.cost / 2), 1, 3), low: n.get(i) > 1 }; });
  }
  /* what the streets of each village look like from the air */
  const SHAPE = ['a rice ball|a gourd|a fir tree|a ladle|a cat|a bowl|a leaf|a ladder|a window|a carp|a kettle|a fan|a mountain|an umbrella|a flight of steps|a gate|a loom|a loaf|an owl|a lantern|a snowman|a basket|a kite|a sail|a crane|a paper house|a turtle|a pair of spectacles||a comb|a butterfly|a fox|a dragonfly|a snail|a net|a snowflake'][0].split('|').map(w => w && 'it is ' + w + '.');
  function finishCard(s, grade, broken) {
    const over = G.best ? s.fuel - G.best : 0, lines = [];
    $('finish-title').textContent = GRADE[grade].name;
    if (!G.best) lines.push(s.fuel + ' fuel, and every street is clear.');
    else if (grade === 2) lines.push(s.fuel + ' fuel. Nobody can do it on less.');
    else if (over > 0) lines.push(s.fuel + ' fuel. It can be done on ' + G.best + '.');
    else if (over < 0) lines.push(s.fuel + ' fuel, which is less than the ' + G.best + ' it takes to do it properly.');
    else lines.push(s.fuel + ' fuel, as few as it takes.');
    if (broken) { const names = G.v.promises.filter((_, i) => s.broken[i]).map(p => (p.type === 'bakery' ? 'the baker had to dig herself out' : p.type === 'bus' ? 'the bus left late' : 'the snowman is gone')); lines.push('But ' + names.join(' and ') + '.'); }
    $('finish-text').textContent = lines.join(' ');
    $('finish').hidden = false; $('book').classList.add('done');
    const next = $('next'); next.textContent = G.kind === 'village' ? (G.v.id < Villages.length ? 'Next village' : 'All villages') : G.kind === 'draft' ? 'Back to the drawing board' : 'All villages';
    $('costly').hidden = true; $('why-open').hidden = !G.best; $('why-open').textContent = 'Why ' + G.best + ' is the fewest'; $('tune').hidden = grade < 2;
    const seen = G.v.id && SHAPE[G.v.id - 1]; $('above').innerHTML = seen ? Plan.draw(G.v, { small: true }) + '<span>From high up, ' + seen + '</span>' : '';
    seat(); $('stamp').innerHTML = seal(grade); $('stamp').className = 'on g' + grade; sound.stamp();
    layout();
    if (document.activeElement === document.body || picture.contains(document.activeElement) || document.activeElement === picture || pad.used) next.focus({ preventScroll: true });
    say('');
    if (grade < 2 && G.best) turning(s);
  }
  /* Keeps the seal clear of the words under it, however many lines they take. */
  function seat() { $('stamp').style.marginBottom = Math.max(0, $('finish').offsetHeight - $('finish').parentNode.offsetHeight) + 'px'; }
  /* Where was the last place from which the best was still possible? */
  function turning(s) {
    const v = G.v, states = G.states.slice(), best = G.best, bb = G.bestBroken || 0; let lo = 0, hi = states.length - 1;      // it was possible at lo, and is not at hi
    const next = () => {
      if (hi - lo <= 1) { G.turn = lo; $('costly').hidden = false; $('finish-text').textContent += ' Your ' + nth(lo + 1) + ' street is the one that cost you.'; seat(); layout(); return; }
      const mid = (lo + hi) >> 1; think(v, states[mid], a => { if (G.v !== v || state() !== s) return; if (!a) return; if (a.fuel <= best && a.broken <= bb) lo = mid; else hi = mid; next(); });
    };
    next();
  }
  const nth = n => (n > 10 ? n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th') : ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'][n]);

  /* The rewards are seals, cut in the same block as everything else. */
  const FACE = [
    '<path d="M24 58l26-24 26 24M31 54v22h38V54" fill="none" stroke="#f6f4ee" stroke-width="6" stroke-linejoin="round"/><path d="M46 76V62h9v14" fill="#f6f4ee"/><path d="M50 14v9M29 21l5 7M71 21l-5 7" stroke="#f6f4ee" stroke-width="5" stroke-linecap="round"/>',
    '<path d="M36 34h28l5 34H31z" fill="none" stroke="#f6f4ee" stroke-width="5.500" stroke-linejoin="round"/><path d="M33 34h34M40 34q10-20 20 0M29 71h42" stroke="#f6f4ee" stroke-width="5.500" fill="none" stroke-linecap="round"/><path d="M50 41q9 11 5 18-5 5-10 0-3-6 5-18z" fill="#f6f4ee"/>',
    '<path d="M22 64q-3-27 25-29 22-1 30 14 5 12-2 22-6 6-20 6H38q-14-1-16-13z" fill="#f6f4ee"/><path d="M27 43l-1-17 14 9M44 34l9-13 5 16" fill="#f6f4ee"/><path d="M30 53q4 4 8 0M46 51q4 4 8 0M39 59l3 3 3-3" fill="none" stroke="#b93a26" stroke-width="3" stroke-linecap="round"/><path d="M78 72q-16 13-36 7" fill="none" stroke="#b93a26" stroke-width="3.500" stroke-linecap="round"/><path d="M66 30h9l-9 9h9M77 20h6l-6 6h6" fill="none" stroke="#f6f4ee" stroke-width="3"/>',
  ];
  function seal(g) { return '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M8 11Q30 5 52 8T93 9Q96 32 93 51T94 92Q70 96 49 93T7 93Q4 70 7 50T8 11z" fill="#b93a26"/><path d="M13 15Q50 11 88 14 91 50 88 88 50 91 12 88 10 50 13 15z" fill="none" stroke="#f6f4ee" stroke-width="2.200"/>' + FACE[g] + '</svg>'; }

  /* ---------- the way out of each corner ---------- */
  function screenLine(i, forward) { const l = stage.scene.lines[i].map(p => stage.scene.toScreen(p.x, p.y)); return forward ? l : l.reverse(); }
  function alongLine(l, d) { for (let i = 1; i < l.length; i++) { const dx = l[i].x - l[i - 1].x, dy = l[i].y - l[i - 1].y, n = Math.hypot(dx, dy); if (d <= n || i === l.length - 1) { const t = clamp(d / (n || 1), 0, 1); return { x: l[i - 1].x + dx * t, y: l[i - 1].y + dy * t }; } d -= n; } return l[0]; }
  const lengthOf = l => { let n = 0; for (let i = 1; i < l.length; i++) n += Math.hypot(l[i].x - l[i - 1].x, l[i].y - l[i - 1].y); return n; };
  const WAY = ['right', 'lower right', 'below', 'lower left', 'left', 'upper left', 'above', 'upper right'];

  /* Where the direction buttons go at a corner: along each street, and off each other. */
  function placeExits(s) {
    const S = stage.scene.view.S, at = stage.scene.toScreen(G.v.nodes[s.at].x, G.v.nodes[s.at].y);
    const list = Core.exits(G.v, s).map(e => { const line = screenLine(e.street, e.forward), len = lengthOf(line), p = alongLine(line, Math.min(S * 0.42, len * 0.8)); return Object.assign(e, { line, len, d: clamp(S * 0.56, 38, len * 0.5), angle: Math.atan2(p.y - at.y, p.x - at.x) }); });
    // keep the buttons off each other
    const spot = e => alongLine(e.line, e.d);
    for (let round = 0; round < 12; round++) for (const a of list) for (const b of list) if (a !== b) { const p = spot(a), q = spot(b); if (Math.hypot(p.x - q.x, p.y - q.y) < 45) { const c = a.d / a.len < b.d / b.len ? a : b; if (c.d < c.len * 0.62) c.d += 4; } }
    return list;
  }
  function refresh() {
    const box = $('exits'), s = state();
    const had = box.contains(document.activeElement);
    box.innerHTML = '';
    G.exits = [];
    $('undo').disabled = !G.moves.length && !G.kept; $('again').disabled = !G.moves.length; keepNight();
    $('hint').disabled = G.over;
    if (G.over || !stage.scene || !G.ready) return;
    G.exits = placeExits(s);
    giveKeys(G.exits);
    for (const e of G.exits) {
      const p = alongLine(e.line, e.d), b = document.createElement('button'), snowy = s.left[e.street] > 0;
      b.type = 'button'; b.className = 'exit' + (snowy ? '' : ' again') + (G.fox && G.fox.street === e.street ? ' fox' : ''); b.style.left = p.x + 'px'; b.style.top = p.y + 'px';
      const ahead = alongLine(e.line, e.d + 6), turn = Math.atan2(ahead.y - p.y, ahead.x - p.x);
      b.innerHTML = '<svg viewBox="-26 -26 52 52" aria-hidden="true"><g transform="rotate(' + (turn * 57.296).toFixed(1) + ')"><path d="M23 0L10 -12.500Q3 -16 -4 -15 -14 -12 -14.500 0 -14 12 -4 15 3 16 10 12.500z"/></g></svg><span>' + e.cost + '</span><kbd>' + e.label + '</kbd>';
      b.setAttribute('aria-label', 'Drive ' + WAY[Math.round(((e.angle * 4 / Math.PI) + 8)) % 8] + ', ' + e.cost + ' fuel' + (snowy ? ', still under snow' : ', already clear') + (G.v.streets[e.street].kind === 'plain' ? '' : ', ' + KIND_WORD[G.v.streets[e.street].kind]));
      b.addEventListener('click', ev => { ev.stopPropagation(); if (ev.detail === 0) G.byKey = true; else if (hasty(ev)) return; drive(e.street); if (G.byKey && !G.over) { G.byKey = false; const f = $('exits').querySelector('button'); if (f) f.focus({ preventScroll: true }); } });
      e.button = b; box.appendChild(b);
    }
    tags();
    if (had && !box.contains(document.activeElement)) picture.focus({ preventScroll: true });
  }
  const KIND_WORD = { oneway: 'one-way street', hill: 'hill', wide: 'wide road', bakery: 'the baker\'s street', bus: 'bus route', drift: 'windy road', bridge: 'old bridge', snowman: 'the snowman\'s street', clear: 'cleared before you came' };

  /* Four arrow keys, shared out as fairly as the directions allow. The rest get letters. */
  const ARROWS = [['ArrowRight', 0, '\u2192'], ['ArrowDown', Math.PI / 2, '\u2193'], ['ArrowLeft', Math.PI, '\u2190'], ['ArrowUp', -Math.PI / 2, '\u2191']];
  const off = (a, b) => { let d = Math.abs(a - b) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; };
  function giveKeys(list) {
    let best = null;
    const go = (i, used, cost, got) => {
      if (best && cost >= best.cost) return;
      if (i === list.length) { best = { cost, got: got.slice() }; return; }
      ARROWS.forEach((a, k) => { const d = off(list[i].angle, a[1]); if (!used.includes(k) && d < 1.75) go(i + 1, used.concat(k), cost + d * d, got.concat(k)); });
      go(i + 1, used, cost + 9, got.concat(-1));
    };
    go(0, [], 0, []);
    let extra = 1;
    list.forEach((e, i) => { const k = best.got[i]; e.key = k < 0 ? String(extra) : ARROWS[k][0]; e.label = k < 0 ? String(extra++) : ARROWS[k][2]; });
  }

  /* ---------- paper slips beside the special streets ---------- */
  function tags() {
    const box = $('tags'); if (!stage.scene || !G.ready) return;
    const s = G.shownState, v = G.v, S = stage.scene.view.S, list = [];
    const busDone = v.promises.some((p, i) => p.type === 'bus' && s.broken[i]);
    let busTag = -1; { let l = -1; v.streets.forEach((q, i) => { if (q.kind === 'bus' && s.left[i] > 0 && q.cost > l) { l = q.cost; busTag = i; } }); }
    v.streets.forEach((q, i) => {
      let text = '', cls = '';
      if (q.kind === 'bakery' && s.left[i]) { const late = s.broken[v.promises.findIndex(p => p.type === 'bakery' && p.streets[0] === i)]; text = late ? 'late' : 'by ' + q.n; if (!late && q.n - s.fuel < 5) cls = 'soon'; }
      if (q.kind === 'bus' && i === busTag) { text = busDone ? 'late' : 'by ' + q.n; if (!busDone && q.n - s.fuel < 5) cls = 'soon'; }
      if (q.kind === 'drift') { if (s.left[i]) text = 'stays ' + q.n; else { const left = s.until[i] - s.fuel; text = s.done ? '' : left + ' left'; if (left < 4) cls = 'soon'; } }
      if (q.kind === 'bridge') { const left = q.n - s.crossed[i]; text = left > 0 ? (left === 1 ? 'bears 1' : 'bears ' + left) : '+' + Core.CREEP; if (left <= 0) cls = 'soon'; }
      if (q.kind === 'snowman') { const gone = s.broken[v.promises.findIndex(p => p.type === 'snowman' && p.streets[0] === i)]; text = gone ? '' : s.left[i] ? 'once only' : 'not again'; if (!s.left[i]) cls = 'soon'; }
      if (q.kind === 'wide' && s.left[i]) { text = s.left[i] + ' more'; }
      if (!text && G.missed && s.left[i] && list.length < 6) { text = 'still snow'; cls = 'soon'; }
      if (text) list.push({ i, kind: q.kind, text, cls });
    });
    if (s.done) list.length = 0;
    let discs2 = ''; if (G.numbers && !G.over) { const near = new Set((G.exits || []).map(e => e.street)); v.streets.forEach((q, i) => { if (near.has(i)) return; const l = stage.scene.lines[i], m = l[Math.floor(l.length / 2)], p = stage.scene.toScreen(m.x, m.y), up = q.kind === 'hill'; discs2 += '<g transform="translate(' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ')"><rect x="' + (up ? -19 : -12) + '" y="-12" width="' + (up ? 38 : 24) + '" height="24" rx="12" class="' + (s.left[i] ? 'todo' : 'clear') + '"/><text y="6">' + (up ? q.cost + '/' + q.cost * 2 : q.cost) + '</text></g>'; }); }
    // find each slip a place beside its street, off the roads and away from the others
    G.slots = G.slots && G.slots.key === G.key + stage.W + 'x' + stage.H ? G.slots : { key: G.key + stage.W + 'x' + stage.H };
    const placed = Object.values(G.slots).filter(p => p && p.x), discs = [];
    if (list.some(t => !G.slots[t.i])) v.nodes.forEach((_, at) => { for (const e of placeExits(Object.assign({}, G.states[0], { at, done: false }))) discs.push(alongLine(e.line, e.d)); });
    const covers = (k, x, y, w, h) => Math.hypot(Math.max(Math.abs(k.x - x) - w / 2, 0), Math.max(Math.abs(k.y - y) - h / 2, 0)) < 17;
    const place = (t, w, discs, placed, cost) => {
      let best = null; const h = 28;
      for (const f of [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.16, 0.84]) for (const side of [1, -1]) for (const far of cost > 5 ? [0.36, 0.5, 0.66, 0.84, 1.05, 1.3, 1.6, 2] : [0.36, 0.5, 0.66, 0.84, 1.05]) {
        const l = stage.scene.lines[t.i], q = f * (l.length - 1), a = Math.min(l.length - 2, Math.floor(q)), r = q - a, dx = l[a + 1].x - l[a].x, dy = l[a + 1].y - l[a].y, n = Math.hypot(dx, dy) || 1;
        const o = side * (far + (v.streets[t.i].kind === 'wide' ? 0.12 : 0)), p = stage.scene.toScreen(l[a].x + dx * r - dy / n * o, l[a].y + dy * r + dx / n * o);
        let bad = Math.abs(f - 0.5) * 1.2 + far;
        for (const [ex, ey] of [[0, 0], [-0.4, 0], [0.4, 0], [0, -0.45], [0, 0.45]]) { const c = stage.scene.toWorld(p.x + ex * w, p.y + ey * h); if (stage.scene.roadAt(c.x, c.y) < 0.02) bad += 1.4; }
        for (const it of stage.items) if (it.kind === 'snowman' || it.kind === 'bakery') { const c = stage.scene.toScreen(it.x, it.y, it.kind === 'bakery' ? 0.16 : 0.08); if (Math.abs(c.x - p.x) < w / 2 + 10 && Math.abs(c.y - p.y) < h / 2 + 14) bad += 1.3; }
        for (const k of discs) if (covers(k, p.x, p.y, w, h)) bad += cost;
        for (const k of placed) if (Math.abs(k.x - p.x) < (w + (k.w || w)) / 2 + 3 && Math.abs(k.y - p.y) < h + 2) bad += 3;
        const d = v.nodes[v.depots[0]], dp = stage.scene.toScreen(d.x, d.y); if (Math.hypot(dp.x - p.x, dp.y - p.y) < S * 0.6) bad += 1;
        if (p.x < w / 2 + 4 || p.x > stage.W - w / 2 - 4 || p.y < 30 || p.y > stage.H - 20) bad += 4;
        for (const it of stage.items) if (it.r > 0.19 && Math.hypot(...(c => [c.x - it.x, c.y - it.y + 0.12])(stage.scene.toWorld(p.x, p.y))) < 0.3) bad += 0.35;
        if (!best || bad < best.bad) best = { bad, w, x: p.x, y: p.y, to: stage.scene.toScreen(l[a].x + dx * r, l[a].y + dy * r) };
      }
      return best;
    };
    for (const t of list) if (!G.slots[t.i]) placed.push(G.slots[t.i] = place(t, 42 + t.text.length * 8.3, discs, placed, 2.4));
    // a slip that a direction button would cover steps aside until the plough has moved on
    const fit = q => { q.x = clamp(q.x, q.w / 2 + 5, stage.W - q.w / 2 - 5); return q; }, now = G.over ? [] : G.exits.map(e => alongLine(e.line, e.d)), at = {};
    for (const t of list) at[t.i] = fit(G.slots[t.i]);
    for (const t of list) { const q = at[t.i]; if (now.some(k => covers(k, q.x, q.y, q.w, 28))) at[t.i] = fit(place(t, q.w, now, list.filter(o => o !== t).map(o => at[o.i]), 9)); }
    let strings = '';
    for (const t of list) { const q = at[t.i], x = q.x; strings += '<path d="M' + x.toFixed(1) + ' ' + q.y.toFixed(1) + 'L' + q.to.x.toFixed(1) + ' ' + q.to.y.toFixed(1) + '"/><circle cx="' + q.to.x.toFixed(1) + '" cy="' + q.to.y.toFixed(1) + '" r="3.500"/>'; }
    box.innerHTML = '<svg width="' + stage.W + '" height="' + stage.H + '" aria-hidden="true">' + strings + '<g class="nums">' + discs2 + '</g></svg>' + list.map(t => '<div class="slip ' + t.cls + '" style="left:' + at[t.i].x.toFixed(1) + 'px;top:' + at[t.i].y.toFixed(1) + 'px">' + (Plan.ICON[t.kind] ? Plan.icon(t.kind, 20) : '') + '<span>' + t.text + '</span></div>').join('');
  }

  /* ---------- the fuel strip ---------- */
  function meter() {
    const s = G.shownState || state(), best = G.best, max = best ? Math.max(best + Math.max(6, Math.round(best * 0.3)), s.fuel) : Math.max(30, s.fuel + 10);
    G.max = max;
    $('fewest').textContent = best ? 'Can be done on ' + best : G.first && !G.first.dead ? 'Counting the fewest…' : 'Fewest not known';
    let ticks = ''; for (let i = 1; i < max; i++) ticks += '<i style="left:' + (i / max * 100).toFixed(2) + '%"' + (i % 5 === 0 ? ' class="five"' : '') + '></i>';
    let flags = '';
    for (const p of G.v.promises) if (p.by) { const i = G.v.promises.indexOf(p), st = Core.promiseState(G.v, s)[i]; flags += '<b class="' + st + '" style="left:' + (p.by / max * 100).toFixed(2) + '%">' + Plan.icon(p.type, 20) + '</b>'; }
    $('ticks').innerHTML = ticks + flags;
    $('strip').style.setProperty('--dawn', best ? (best / max * 100).toFixed(2) + '%' : '100%');
    $('best-mark').hidden = !best; if (best) $('best-mark').style.left = (best / max * 100).toFixed(2) + '%';
    needle();
  }
  function needle() { const f = G.fuelShown || 0; $('needle').style.left = (Math.min(1, f / G.max) * 100).toFixed(2) + '%'; $('fuel').textContent = 'Fuel used ' + Math.round(f); }

  /* A passing note is true only until the plough moves. */
  function say(text, passing) { const n = $('note'); if (n.textContent !== text) n.textContent = text; G.passing = !!passing; }
  const house = () => say(G.v.note || intro(G.v));

  /* ---------- the fox ---------- */
  function hint() {
    if (G.over || G.page || !G.ready) return;
    const s = state(), v = G.v, k = G.moves.length;
    const show = a => {
      if (G.v !== v || state() !== s || G.over) return;
      if (!a || !a.route.length) { say('Even the fox cannot say. Undo a street or two and ask again.', true); return; }
      G.plan = { at: k, answer: a };
      const street = a.route[0], e = Core.exits(v, s).find(q => q.street === street);
      G.fox = { street }; stage.foxHint(street, e.forward); sound.fox(); refresh();
      say('The fox would go this way. ' + (G.best && a.fuel <= G.best && a.broken <= (G.bestBroken || 0) ? 'The fewest, ' + G.best + ', is still open to you.' : 'From here the best you can finish on is ' + a.fuel + (a.broken > Core.brokenCount(s) ? ', and someone will be let down.' : '.')), true);
    };
    if (G.plan && G.plan.at <= k) { const r = G.plan.answer.route.slice(k - G.plan.at); if (r.length) return show({ route: r, fuel: G.plan.answer.fuel, broken: G.plan.answer.broken }); }
    say('The fox is sniffing the wind…', true);
    think(v, s, show);
  }

  /* ---------- hands ---------- */
  function nearest(px, py) {
    let best = null;
    for (const e of G.exits || []) for (let i = 1; i < e.line.length; i++) { const d = Core.pointToSegment({ x: px, y: py }, e.line[i - 1], e.line[i]); if (!best || d < best.d) best = { d, e }; }
    return best;
  }
  function byAngle(a, limit) { let best = null; for (const e of G.exits || []) { const d = off(e.angle, a); if (d < limit && (!best || d < best.d)) best = { d, e }; } return best && best.e; }
  function aim(e) { for (const q of G.exits || []) if (q.button) q.button.classList.toggle('aim', q === e); }
  let touch = null;
  /* A second tap in the same place, straight after the plough has set off, was meant for the first street. */
  const hasty = e => { const l = G.lastTap, now = performance.now(), again = l && now - l.t < 320 && Math.hypot(e.clientX - l.x, e.clientY - l.y) < 30; G.lastTap = { t: now, x: e.clientX, y: e.clientY }; return again; };
  picture.addEventListener('pointerdown', e => { if (e.button) return; keysShown(false); const r = picture.getBoundingClientRect(); touch = { id: e.pointerId, x: e.clientX, y: e.clientY, px: e.clientX - r.left, py: e.clientY - r.top, on: e.target.closest && e.target.closest('.exit') }; });
  picture.addEventListener('pointermove', e => { if (!touch || touch.id !== e.pointerId) return; const dx = e.clientX - touch.x, dy = e.clientY - touch.y; if (Math.hypot(dx, dy) > 22) { touch.swipe = true; aim(byAngle(Math.atan2(dy, dx), 1.15)); } });
  picture.addEventListener('pointerup', e => {
    if (!touch || touch.id !== e.pointerId) return; const t = touch; touch = null;
    if (G.over || G.page) return;
    if (t.swipe) { aim(null); const dx = e.clientX - t.x, dy = e.clientY - t.y; if (Math.hypot(dx, dy) < 22) return; const x = byAngle(Math.atan2(dy, dx), 1.15); if (t.on) G.eat = performance.now(); if (x) drive(x.street); else refuse(); return; }
    if (t.on) return; if (e.pointerType === 'touch') G.eat = performance.now(); if (hasty(e)) return;
    const n = nearest(t.px, t.py); if (n && n.d < 44) drive(n.e.street); else { refuse(); if (n) say('Choose one of the streets that meet at the plough.', true); }
  });
  picture.addEventListener('pointercancel', () => { touch = null; aim(null); });
  picture.addEventListener('click', e => { if (G.eat && performance.now() - G.eat < 350) { e.stopPropagation(); e.preventDefault(); G.eat = 0; } }, true);

  function keysShown(on) { document.body.classList.toggle('keys', on); }
  document.addEventListener('keydown', e => {
    if (e.altKey || e.metaKey) return;
    if (e.key === 'Escape' && G.page) { back(); return; }
    if (G.page) return;
    const field = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName); if (field) return;
    if ((e.key === 'z' || e.key === 'Z' || e.key === 'Backspace' || e.key === 'u') ) { e.preventDefault(); if (!e.repeat || (G.tick = (G.tick || 0) + 1) % 3 === 0) undo(); return; }
    if (e.ctrlKey) return;
    if (e.key === 'h' || e.key === 'H' || e.key === '?') { hint(); return; }
    if (e.key === 'm' || e.key === 'M') { toggleSound(); return; }
    if (/^(Arrow|[1-9]$)/.test(e.key) && !G.over) {
      keysShown(true);
      const x = (G.exits || []).find(q => q.key === e.key); if (/^Arrow/.test(e.key)) e.preventDefault(); if (e.repeat) return;
      if (x) drive(x.street); else if (/^Arrow/.test(e.key)) refuse();
    }
  });
  // hold Undo to run the whole night backwards
  let holding = 0;
  $('undo').addEventListener('pointerdown', () => { clearInterval(holding); holding = setTimeout(() => { G.held = true; holding = setInterval(() => { if (!undo()) clearInterval(holding); }, 150); }, 420); });
  for (const t of ['pointerup', 'pointerleave', 'pointercancel']) $('undo').addEventListener(t, () => { clearInterval(holding); clearTimeout(holding); });
  $('undo').addEventListener('click', () => { if (G.held) { G.held = false; return; } undo(); });
  $('undo').addEventListener('contextmenu', e => e.preventDefault());
  $('again').addEventListener('click', again);
  $('hint').addEventListener('click', hint);
  $('retry').addEventListener('click', () => { again(); picture.focus({ preventScroll: true }); });
  $('costly').addEventListener('click', () => { const to = G.turn; while (G.moves.length > to) undo(); say('From here the fewest, ' + G.best + ', is still open to you.', true); picture.focus({ preventScroll: true }); });
  $('next').addEventListener('click', () => { if (G.kind === 'village' && G.v.id < Villages.length) openNumber(G.v.id + 1); else if (G.kind === 'draft') openBuilder(); else openList(); });
  $('why-open').addEventListener('click', openWhy);
  $('open-list').addEventListener('click', () => openList());
  $('numbers').addEventListener('click', () => { G.numbers = !G.numbers; $('numbers').setAttribute('aria-pressed', G.numbers); store.data.numbers = G.numbers; store.save(); tags(); });
  if (store.data.numbers) { G.numbers = true; $('numbers').setAttribute('aria-pressed', true); }
  $('tune').addEventListener('click', () => { if (!sound.on) toggleSound(); sound.tune(tuneOf()); });

  function soundWords() { $('sound').querySelector('span').textContent = sound.on ? 'Sound is on' : 'Sound is off'; $('sound').title = sound.on ? 'Turn the sound off' : 'Turn the sound on'; $('sound').setAttribute('aria-pressed', sound.on); }
  function toggleSound() { sound.set(!sound.on); store.data.sound = sound.on; store.save(); soundWords(); if (sound.on) sound.kept(); }
  $('sound').addEventListener('click', toggleSound);
  if (store.data.sound) { const wake = () => { if (!sound.on && store.data.sound) { sound.set(true); soundWords(); } removeEventListener('pointerup', wake, true); removeEventListener('keydown', wake, true); }; addEventListener('pointerup', wake, true); addEventListener('keydown', wake, true); }

  /* ---------- gamepad ---------- */
  const pad = { was: [], used: false, dir: null, rep: 0 };
  function pads(dt) {
    const list = navigator.getGamepads ? navigator.getGamepads() : []; let p = null; for (const q of list) if (q && q.connected) { p = q; break; }
    if (!p) return;
    const down = i => !!(p.buttons[i] && p.buttons[i].pressed), hit = i => down(i) && !pad.was[i];
    const x = p.axes[0] || 0, y = p.axes[1] || 0, tilt = Math.hypot(x, y);
    const dpad = [[15, 'ArrowRight'], [13, 'ArrowDown'], [14, 'ArrowLeft'], [12, 'ArrowUp']];
    if (p.buttons.some(b => b.pressed) || tilt > 0.5) { if (!pad.used) { pad.used = true; keysShown(true); } }
    const menu = G.page || !$('finish').hidden;
    if (menu) {
      for (const [i, k] of dpad) if (hit(i)) steer(k);
      const s = tilt > 0.65 ? ARROWS.reduce((a, b) => (off(Math.atan2(y, x), a[1]) < off(Math.atan2(y, x), b[1]) ? a : b))[0] : null; if (s && s !== pad.dir) steer(s); pad.dir = s;
      if (hit(0) && document.activeElement && document.activeElement !== document.body) document.activeElement.click();
      if (hit(1)) { if (G.page) back(); else undo(); }
    } else {
      for (const [i, k] of dpad) if (hit(i)) { const e = (G.exits || []).find(q => q.key === k); if (e) drive(e.street); else refuse(); }
      const e = tilt > 0.45 ? byAngle(Math.atan2(y, x), 1.2) : null; if (e || pad.aimed) aim(e); pad.aimed = e;
      if (hit(0)) { if (e) drive(e.street); }
      if (hit(1)) { undo(); pad.rep = -0.4; } else if (down(1) && (pad.rep += dt) > 0.15) { pad.rep = 0; undo(); }
      if (hit(3) || hit(2)) hint();
    }
    if (hit(9) || hit(8)) { if (G.page) back(); else openList(); }
    pad.was = p.buttons.map(b => b.pressed);
  }
  /* Moves the focus to the nearest button that way. */
  function steer(k) {
    const root = G.page ? $(G.page) : $('finish'), all = [...root.querySelectorAll('button,a,input')].filter(b => !b.disabled && b.offsetParent), now = document.activeElement;
    if (!all.includes(now)) { if (all[0]) all[0].focus(); return; }
    const c = b => { const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, a = c(now), dir = ARROWS.find(q => q[0] === k)[1]; let best = null;
    for (const b of all) { if (b === now) continue; const q = c(b), d = Math.hypot(q.x - a.x, q.y - a.y), o = off(Math.atan2(q.y - a.y, q.x - a.x), dir); if (o > 1.1) continue; const v = d * (1 + o * 1.4); if (!best || v < best.v) best = { v, b }; }
    if (best) best.b.focus();
  }

  /* ---------- pages laid over the picture ---------- */
  function show(page) {
    for (const p of ['list', 'why', 'builder', 'about']) $(p).hidden = p !== page;
    $('book').inert = !!page; G.page = page; if (page) $(page).scrollTop = 0;
    if (!page) { G.from = null; layout(); }
  }
  function back() {
    if (G.page === 'about') return openList();
    show(''); if (!$('finish').hidden) $('why-open').focus({ preventScroll: true }); else picture.focus({ preventScroll: true });
  }
  document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', back));

  const today = shift => { const d = new Date(); d.setDate(d.getDate() - (shift || 0)); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const days = new Map();
  let making = null;
  function village(date, done) {
    if (days.has(date)) return done(days.get(date));
    const g = Maker.making(date);
    making = { step() { const t = performance.now(); while (performance.now() - t < 8) { const n = g.next(); if (n.done) { days.set(date, n.value.village); making = null; done(n.value.village); return; } } } };
  }
  const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const mark = key => { const d = store.data.done[key]; return d ? '<span class="mark g' + d.g + '">' + seal(d.g) + '</span>' : ''; };
  const markWord = key => { const d = store.data.done[key]; return d ? (d.g === 2 ? ', done on the fewest fuel' : ', done on ' + d.f + ' fuel') : ''; };
  function openList() {
    show('list');
    const done = Villages.filter(v => store.data.done['v' + v.id]).length, top = Villages.filter(v => (store.data.done['v' + v.id] || {}).g === 2).length;
    $('tally').textContent = done ? done + ' of ' + Villages.length + ' cleared' + (top ? ', ' + top + ' of them on the fewest fuel.' : '.') : 'All of them are open. Start anywhere you like.';
    let html = '', openGroup = false;
    for (const v of Villages) {
      if (v.new) { html += (openGroup ? '</div></div>' : '') + '<div class="chapter"><h3>' + v.new + '</h3><div class="row">'; openGroup = true; }
      html += '<button type="button" class="stamp' + (G.v && G.v.id === v.id ? ' here' : '') + '" data-v="' + v.id + '" aria-label="' + v.id + ', ' + v.name + markWord('v' + v.id) + '">' + Plan.draw(v, { small: true }) + mark('v' + v.id) + '<span class="n"><b>' + v.id + '</b> ' + v.name.replace(/^The /, '') + '</span></button>';
    }
    $('all').innerHTML = html + '</div></div>';
    $('seal-key').innerHTML = done ? '<span>' + seal(0) + ' cleared</span><span>' + seal(1) + ' close to the fewest</span><span>' + seal(2) + ' on the fewest fuel</span>' : '';
    week();
    const here = $('all').querySelector('.here') || $('all').querySelector('button'); if (here) here.focus({ preventScroll: true });
  }
  function week() {
    const box = $('days'); box.innerHTML = '';
    for (let i = 0; i < 7; i++) {
      const date = today(i), b = document.createElement('button'), m = date.split('-').map(Number), name = i === 0 ? 'Today' : i === 1 ? 'Yesterday' : DAY[Maker.weekday(m[0], m[1], m[2])];
      b.type = 'button'; b.className = 'stamp' + (i === 0 ? ' today' : ''); b.dataset.day = date; b.innerHTML = '<span class="wait"></span><span class="n"><b>' + m[2] + '</b> ' + name + '</span>'; b.setAttribute('aria-label', 'The village of ' + name.toLowerCase() + ', ' + dayWords(date) + markWord('d' + date));
      b.addEventListener('click', () => village(date, v => open(v))); box.appendChild(b);
    }
    fillWeek();
  }
  function fillWeek() {
    const b = [...$('days').children].find(q => q.querySelector('.wait')); if (!b || making) return;
    village(b.dataset.day, v => { const w = b.querySelector('.wait'); if (w) w.outerHTML = Plan.draw(v, { small: true }) + mark('d' + b.dataset.day); setTimeout(fillWeek, 30); });
  }
  $('all').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) openNumber(+b.dataset.v); });
  $('open-builder').addEventListener('click', () => openBuilder());
  $('open-about').addEventListener('click', () => show('about'));

  /* ---------- why this is the best ---------- */
  const W = { i: 0, parts: [], t: 0 };
  function openWhy() {
    const v = G.v, use = a => { if (!a || G.v !== v) return; const e = Why.explain(v, a); W.v = v; W.answer = a; W.parts = e.parts; W.meet = Solver.pairing(v).meet; W.i = 0; show('why'); $('why-title').textContent = 'Why ' + a.fuel + ' is the fewest'; part(0); $('why-next').focus({ preventScroll: true }); };
    if (G.answer && G.answer.v === v) use(G.answer.a); else think(v, null, a => { G.answer = { v, a }; use(a); });
  }
  function part(i) {
    W.i = clamp(i, 0, W.parts.length - 1); const p = W.parts[W.i], s = p.show, v = W.v;
    $('why-text').textContent = p.text; $('why-count').textContent = (W.i + 1) + ' of ' + W.parts.length;
    $('why-back').disabled = W.i === 0; $('why-next').textContent = W.i === W.parts.length - 1 ? 'Back to the village' : 'Next';
    W.route = !!s.route; W.t = 0; W.step = -1; W.driven = v.streets.map(() => 0);
    const o = { title: 'Plan of the village', costs: !!s.all, odd: s.odd, numbers: s.numbers ? W.meet : null, pairs: s.pairs, streets: s.streets };
    if (W.route && !stage.quiet) { o.driven = W.driven; o.extra = '<g id="why-red"></g><g id="why-plough"><path d="M-11 -7H8V7H-11z" fill="' + Plan.colors.RED + '" stroke="#f4f5f2" stroke-width="1.500"/><path d="M8 -10L13 -8V8L8 10z" fill="' + Plan.colors.GOLD + '"/></g>'; } else if (W.route) { const n = v.streets.map(() => 0); for (const e of W.answer.route) n[e]++; o.pairs = [{ streets: v.streets.map((_, i2) => i2).filter(i2 => n[i2] > Math.max(1, v.streets[i2].need)) }]; }
    $('why-plan').innerHTML = Plan.draw(v, o);
    $('why-key').innerHTML = W.route ? (v.streets.some((q, i2) => W.answer.route.filter(e => e === i2).length > Math.max(1, q.need)) ? '<i class="red"></i> driven again' : 'Every street once, and home') : s.numbers ? '<i class="ring' + (s.odd && s.odd.length ? '' : ' plain') + '"></i> streets to clear at each corner' + (s.odd && s.odd.length ? ', odd ones in red' : '') : s.pairs ? '<i class="red"></i> driven again' : s.all ? 'The number on each street is its fuel' : '';
  }
  function whyTick(dt) {
    if (!W.route || stage.quiet || !W.answer) return;
    W.t += dt * 1.9; const v = W.v, g = $('why-plough'); if (!g) return;
    let n = Math.floor(W.t), f = W.t - n; if (n >= W.answer.route.length) { if (W.t > W.answer.route.length + 2.5) part(W.i); return; }
    if (n !== W.step) {
      if (W.step >= 0) W.driven[W.answer.route[W.step]]++;
      W.step = n; W.at = v.depots[0]; for (let i = 0; i < n; i++) { const s = v.streets[W.answer.route[i]]; W.at = s.a === W.at ? s.b : s.a; }
      const i = W.answer.route[n], el = $('why-plan').querySelector('[data-street="' + i + '"]'), s = v.streets[i];
      if (W.driven[i] >= Math.max(1, s.need) && s.kind !== 'clear') $('why-red').insertAdjacentHTML('beforeend', '<path d="' + Plan.pathOf(v, s) + '" fill="none" stroke="' + Plan.colors.RED + '" stroke-width="6.500" stroke-linecap="round"/>');
      else if (el) el.setAttribute('stroke', Plan.colors.INK);
    }
    const s = v.streets[W.answer.route[n]], fw = s.a === W.at, e = f * f * (3 - 2 * f), p = Plan.along(v, s, fw ? e : 1 - e);
    g.setAttribute('transform', 'translate(' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ') rotate(' + ((fw ? p.a : p.a + Math.PI) * 57.296).toFixed(1) + ')');
  }
  $('why-next').addEventListener('click', () => { if (W.i === W.parts.length - 1) back(); else part(W.i + 1); });
  $('why-back').addEventListener('click', () => part(W.i - 1));
  $('why').addEventListener('keydown', e => { if (e.key === 'ArrowRight' && W.i < W.parts.length - 1) part(W.i + 1); if (e.key === 'ArrowLeft') part(W.i - 1); });

  /* ---------- the drawing board ---------- */
  let board = null;
  function openBuilder() {
    show('builder');
    if (!board) board = globalThis.PloughBuilder.create({ root: $('builder'), think, store, play: v => { open(v, 'draft'); $('sub').textContent = 'Drawn by you'; } });
    board.show();
  }

  /* ---------- size, and the clock ---------- */
  let ratio = Math.min(2, globalThis.devicePixelRatio || 1), slow = 0, samples = 0, fresh = 0, first = true;
  /* Long names on small screens are set a little smaller. */
  function fitTitle() { const t = $('title'); t.style.fontSize = ''; let n = parseFloat(getComputedStyle(t).fontSize); while (t.scrollWidth > t.parentNode.clientWidth && n > 14) t.style.fontSize = --n + 'px'; }
  function layout() {
    fitTitle();
    const r = picture.getBoundingClientRect(), W0 = Math.round(r.width), H0 = Math.round(r.height);
    if (W0 < 40 || H0 < 40) return;
    if (!G.ready || (W0 === stage.W && H0 === stage.H && ratio === stage.dpr)) return;
    stage.resize(W0, H0, ratio); if (G.v) { G.slots = null; refresh(); tags(); }
  }
  let wait = 0; const later = () => { clearTimeout(wait); wait = setTimeout(layout, stage.busy ? 260 : 120); };
  if (globalThis.ResizeObserver) new ResizeObserver(later).observe(picture); addEventListener('resize', later);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); G.lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { G.lost = false; stage.press(); });

  let last = 0, lit = 0;
  function frame(t) {
    requestAnimationFrame(frame);
    if (document.hidden) { last = t; return; }
    const dt = Math.min(0.05, Math.max(0, (t - last) / 1000)); last = t;
    work(); if (making) making.step(); pads(dt);
    if (G.page) { if (G.page === 'why') whyTick(dt); sound.drive(0, 0, 0, false, true); return; }
    if (!stage.scene || G.lost || !G.ready) return;
    stage.tick(dt); stage.paint();
    if (G.meterDirty) { G.meterDirty = false; needle(); }
    const now = stage.items.reduce((n, i) => n + (i.wakes > 0 && i.lit > 0.5 ? 1 : 0), 0); if (now > lit && !stage.over && fresh > 60) sound.lamp(now); lit = now;
    sound.drive(stage.speed || 0, stage.scrape || 0, stage.climb || 0, stage.backing, stage.over && !stage.busy);
    // a slow machine gets a slightly coarser print
    fresh++;
    if (ratio > 1 && dt > 0) {
      samples++;
      if (dt > 0.03) slow++;
      if (samples >= 90 && !stage.busy) {
        if (slow / samples > 4 / 9) { ratio = Math.max(1, ratio * 0.72); layout(); }
        samples = slow = 0;
      }
    }
  }
  document.addEventListener('visibilitychange', () => sound.pause(document.hidden));

  try { document.documentElement.style.setProperty('--grain', 'url(' + globalThis.PloughPrint.grainPicture() + ')'); } catch (e) { /* the pages stay plain */ }
  soundWords();
  function begin() {
    const r = picture.getBoundingClientRect(); stage.resize(Math.round(r.width), Math.round(r.height), ratio);
    openNumber(store.data.last); requestAnimationFrame(frame);
  }
  begin();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitTitle);

  globalThis.PloughGame = { G, stage, sound, refresh, open, openNumber, drive, undo, again, hint, openList, openWhy, openBuilder, village, think, state, store };
})();
