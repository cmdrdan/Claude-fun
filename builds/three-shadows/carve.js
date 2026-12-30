// Carve: three shadows in, one block out.
(function (root) {
  'use strict';
  const $ = App.$, S = Solid, N = Glyphs.size, SIDES = ['front', 'side', 'above'], Q = () => Stage.Q;
  // The walls are read left, right, floor, so a word goes to the side, the front and then above.
  const READ = S.READ, FIRST = READ[0], after = i => READ[(READ.indexOf(i) + 1) % 3], back = i => READ[(READ.indexOf(i) + 2) % 3], spread = list => SIDES.map((n, i) => list[READ.indexOf(i)]);
  const SIZE = [N, N, N], ROOM = { low: [-13, -13, -13], high: [7, 7, 7] };
  const LETTERS = Object.keys(Glyphs.medium).filter(k => /[A-Z]/.test(k)), NUMBERS = Object.keys(Glyphs.medium).filter(k => /[0-9]/.test(k)), PICTURES = Object.keys(Glyphs.pictures);
  const WORDS = 'ABC ACE ADO AGO ARC BAG BED BEE BIG BOB BOO BUD BUG COB COD COG CUB CUE CUP DAB DOE DOG DUB DUE DUO EGG EGO FAB FOB FOG GAB GEM GOB GUM HOB HUG HUB ICE JOB JUG LAB LOB LOG LUG MOB MUD MUG NUB OAR OLD ORB OWL PEA PUB ROB RUB RUG SEA SEE SOB SUB SUE TAB TUB TUG USE VOW WEB WOK WOO ZOO OAK BOX SUN ELM ASH CAR EAR FOX HEN INK OWE BOA'.split(' ');
  const SPEED = { full: 1, quick: 1.9 };

  let slots, chosen = FIRST, tray = 'letters', want = [], result = null, whole = null, joined = null, slim = null, lightOn = false, size = 50, before = null;
  let shown = null, shownSolid = null, chunks = [], show = null, whittler = null, crumbs = [], pencil = 0, heat = 0, beam = 0, beamGoal = 0, beamSpot = null;
  let pose = [0, 0, 0, 1], spin = [0, 0], settle = null, home = true, entered = false, walk = null, news = '';

  // --- the letters --------------------------------------------------------
  const plain = key => ({ key, weight: 'medium', quarters: 0, mirror: false, drawn: null });
  function sources(slot) {
    if (slot.drawn) return { medium: S.parse(slot.drawn), thick: null };
    if (Glyphs.pictures[slot.key]) return { medium: S.parse(Glyphs.pictures[slot.key]), thick: null };
    return { medium: S.parse(Glyphs.medium[slot.key]), thick: S.parse(Glyphs.thick[slot.key]) };
  }
  const shapeOf = slot => { const s = sources(slot); return S.turn(s[slot.weight] || s.medium, slot.quarters, slot.mirror); };
  const sideName = { front: 'front', side: 'side', above: 'above' };
  function called(i, list) {
    const s = (list || slots)[i], n = s.drawn ? 'drawing' : s.key, twin = (list || slots).some((o, k) => k !== i && !o.drawn === !s.drawn && o.key === s.key);
    return twin ? (i === 2 ? n + ' above' : sideName[SIDES[i]] + ' ' + n) : n;
  }
  function save() { App.store.set('slots', slots); }
  function load() {
    const s = App.store.get('slots', null);
    if (Array.isArray(s) && s.length === 3 && s.every(o => o && (typeof o.drawn === 'string' && /^([#.]{10}\/){9}[#.]{10}$/.test(o.drawn) || Glyphs.medium[o.key] || Glyphs.pictures[o.key]))) return s.map(o => ({ key: String(o.key), weight: o.weight === 'thick' ? 'thick' : 'medium', quarters: o.quarters & 3, mirror: !!o.mirror, drawn: o.drawn || null }));
    return spread(['A', 'B', 'C']).map(plain);
  }

  // --- working it out ------------------------------------------------------
  function changed(how) {
    want = slots.map(shapeOf); result = S.check(want[0], want[1], want[2]); whole = S.carve(want[0], want[1], want[2]);
    joined = S.onePiece(whole); slim = null; whittler = null; crumbs = []; lightOn = false; beamGoal = 0; beamSpot = null;
    const held = $('verdict').contains(document.activeElement);
    walk = null; save(); marks(); drawTiles(); drawTools(); verdict(); weight(); lineUp(true);
    if (held) ($('verdict').querySelector('button') || $('stage')).focus({ preventScroll: true });
    if (how === 'still') { show = null; clearChunks(); put(whole); pencil = 0; heat = 1; caption(''); }
    else { App.lookFrom('corner'); carveAgain(how === 'full' ? 'full' : 'quick'); }
    App.request();
  }
  function marks() {
    SIDES.forEach((n, i) => { const m = new Uint8Array(N * N * 4); for (let k = 0; k < N * N; k++) { m[k * 4] = want[i][k] ? 255 : 0; m[k * 4 + 1] = result.missing[n][k] ? 255 : 0; m[k * 4 + 2] = beamSpot && beamSpot.which === n && beamSpot.spot === k ? 255 : 0; } App.stage.setMark(i, N, N, m); });
  }
  function put(cells) { if (shownSolid) App.stage.free(shownSolid); shown = cells; shownSolid = App.stage.solid(cells, SIZE); App.stage.setAir(cells, SIZE); }
  function clearChunks() { chunks.forEach(c => App.stage.free(c.shape)); chunks = []; }

  // --- the carving, as a little film ---------------------------------------
  function carveAgain(pace) {
    clearChunks(); crumbs = []; whittler = null; walk = null; setLight(false);
    const c = S.cuts(want[0], want[1], want[2], READ);
    if (App.calm) { show = null; put(whole); pencil = 0; heat = 1; greet(pace === 'full'); return; }
    const full = new Uint8Array(N * N * N).fill(1); put(full); pencil = 1; heat = 0;
    show = { t: 0, rate: SPEED[pace], cuts: c, next: 0, said: pace === 'full' }; lineUp(true);
    caption(show.said ? 'One block, and a letter pencilled on three sides.' : ' ');
    App.request();
  }
  const LEAD = 0.95, EACH = 1.45, WAY = [[0, 0, 1], [1, 0, 0], [0, -1, 0]];
  const FROM = ['from the front', 'from the side', 'from above'];
  function film(dt) {
    show.t += dt * show.rate;
    while (show.next < 3 && show.t >= LEAD + show.next * EACH) {
      const n = show.next++, cut = show.cuts[n], k = SIDES.indexOf(cut.name); put(cut.after); if (cut.chunks.length) Sound.cut(n);
      if (show.said) caption('Light ' + FROM[k] + ': everything outside the ' + called(k) + ' falls away.');
      cut.chunks.sort((a, b) => S.count(b) - S.count(a)).forEach((cells, j) => {
        let m = [0, 0, 0], n = 0; for (let i = 0; i < cells.length; i++) if (cells[i]) { m[0] += i % N; m[1] += Math.floor(i / N) % N; m[2] += Math.floor(i / N / N); n++; }
        m = m.map(v => v / n + 0.5 - N / 2);
        const spinAxis = Stage.V.unit([(j * 7 % 5) - 2, (j * 3 % 5) - 2, (j * 5 % 7) - 3.2]);
        chunks.push({ shape: App.stage.solid(cells, SIZE), mid: m, way: WAY[k], age: -Math.min(0.045 * j, 0.4), axis: spinAxis, turn: 1.6 + (j % 3) * 0.7, side: m, shift: [0, 0, 0], pose: null, fade: 1 });
      });
    }
    if (show.t > LEAD + 3 * EACH - 0.35) {
      pencil = Math.max(0, pencil - dt * 2.5); heat = Math.min(1, heat + dt * 2.5);
      if (pencil === 0 && heat === 1 && !chunks.length) { const said = show.said; show = null; greet(said); }
    }
  }
  function greet(first) { caption(first && result.possible ? 'What is left throws all three. Drag it to turn it, or ' + (typing.matches ? 'type' : 'tap') + ' three letters of your own.' : ''); }
  function flyChunks(dt) {
    const rate = show ? show.rate : 1;
    for (let i = chunks.length - 1; i >= 0; i--) {
      const c = chunks[i]; c.age += dt * rate; const t = Math.max(0, c.age), away = 2.2 * t + 15 * t * t, fall = Math.max(0, t - 0.22);
      c.shift = [c.way[0] * away, c.way[1] * away - 17 * fall * fall, c.way[2] * away]; c.pose = Q().mat(Q().axis(c.axis, c.turn * fall * fall * 2.2)); c.fade = Math.max(0, Math.min(1, (1.12 - t) / 0.3));
      if (t > 1.12) { App.stage.free(c.shape); chunks.splice(i, 1); }
    }
  }

  // --- the lightest block ---------------------------------------------------
  const crumbShape = {}; let crumbSolid = null;
  function setLight(v) { lightOn = v; $('full').setAttribute('aria-pressed', String(!v)); $('light').setAttribute('aria-pressed', String(v)); weight(); }
  function makeLight() {
    if (!joined) return; endWalk(); if (show) { show = null; clearChunks(); pencil = 0; heat = 1; caption(''); }
    if (slim) { peel(); return; }
    setLight(true); whittler = search(); App.request();
  }
  // Four tries from scratch, then a longer go with the best of them.
  function search() {
    const tries = [3, 6, 11, 23].map(s => S.whittle(joined, s)); let k = 0, best = null;
    return { step(ms) { const stop = performance.now() + ms; while (performance.now() < stop && !this.done) { if (!best) { tries[k % 4].step(25); if (++k >= 400) best = tries.reduce((a, b) => b.size < a.size ? b : a); } else { best.step(25); if (++k >= 760) this.done = true; } } this.size = (best || tries.reduce((a, b) => b.size < a.size ? b : a)).size; }, size: 0, done: false, cells: () => best.cells() };
  }
  function peel() {
    setLight(true);
    const extra = []; for (let i = 0; i < whole.length; i++) if (whole[i] && !slim[i]) extra.push(i);
    const r = S.random(5); for (let i = extra.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [extra[i], extra[j]] = [extra[j], extra[i]]; }
    if (App.calm || !extra.length) { put(slim); App.request(); return; }
    crumbs = []; peel.queue = extra; peel.clock = 0; peel.cells = whole.slice(); peel.done = 0; put(peel.cells); App.request();
  }
  function flyCrumbs(dt) {
    if (peel.queue) {
      peel.clock += dt; const due = Math.min(peel.queue.length, Math.floor(peel.clock / 1.5 * peel.queue.length));
      if (due > peel.done) {
        if (!crumbSolid) crumbSolid = App.stage.solid(Uint8Array.from([1]), [1, 1, 1]);
        for (let q = peel.done; q < due; q++) { const i = peel.queue[q]; peel.cells[i] = 0; crumbs.push({ at: [i % N + 0.5 - N / 2, Math.floor(i / N) % N + 0.5 - N / 2, Math.floor(i / N / N) + 0.5 - N / 2], v: [((q * 37) % 11 - 5) * 0.5, 2 + (q * 13 % 7) * 0.4, ((q * 53) % 11 - 5) * 0.5 + 1.5], age: 0, axis: Stage.V.unit([(q % 5) - 2, (q % 3) - 1.1, (q % 7) - 3]) }); }
        if (due % 3 === 0) Sound.crumb();
        peel.done = due; put(peel.cells.slice());
      }
      if (peel.done === peel.queue.length) { peel.queue = null; put(slim); }
    }
    for (let i = crumbs.length - 1; i >= 0; i--) { const c = crumbs[i]; c.age += dt; c.v[1] -= 42 * dt; for (let k = 0; k < 3; k++) c.at[k] += c.v[k] * dt; if (c.age > 0.85) crumbs.splice(i, 1); }
  }
  peel.queue = null;

  // --- turning the block ----------------------------------------------------
  const RIGHT = []; // the 24 ways a block can sit square to the lights
  function allSquare() { if (RIGHT.length) return RIGHT; const A = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], q = Q(); const seen = [[0, 0, 0, 1]]; for (let i = 0; i < seen.length; i++) for (const a of A) { const n = q.unit(q.mul(q.axis(a, Math.PI / 2), seen[i])); if (!seen.some(s => Math.abs(q.dot(s, n)) > 0.999)) seen.push(n); } seen.forEach(s => RIGHT.push(s)); return RIGHT; }
  function nearestSquare() { let best = null, d = -1; for (const s of allSquare()) { const k = Math.abs(Q().dot(s, pose)); if (k > d) { d = k; best = s; } } return { pose: best, angle: 2 * Math.acos(Math.min(1, d)) }; }
  function lineUp(quiet) { spin = [0, 0]; if (home) return; settle = { to: [0, 0, 0, 1], loud: !quiet }; App.request(); }
  function turnBy(dx, dy, cam) { const q = Q(); pose = q.unit(q.mul(q.mul(q.axis(cam.up, dx * 0.0085), q.axis(cam.right, dy * 0.0085)), pose)); home = false; settle = null; showHome(); }
  function showHome() { stageButtons(); }

  // --- a walk round the block -------------------------------------------------
  // Look along each light in turn, so that the one block spells the word.
  const STAY = 2.3;
  function startWalk() { lineUp(true); walk = { step: -1, left: 0 }; App.request(); }
  function endWalk() { if (!walk) return; walk = null; caption(''); }
  function stroll(dt) {
    walk.left -= dt; if (walk.left > 0) return;
    const i = READ[++walk.step]; walk.left = STAY;
    if (i === undefined) { walk = null; App.lookFrom('corner', false, true); caption('One block, three shadows.', 4000); return; }
    App.lookFrom(SIDES[i], false, true); caption(FROM[i][0].toUpperCase() + FROM[i].slice(1) + ': ' + (slots[i].drawn ? 'your drawing' : slots[i].key) + '.'); Sound.place(walk.step);
  }

  function update(dt) {
    let busy = false;
    if (show) { film(dt); busy = true; }
    if (walk) { stroll(dt); busy = true; }
    if (chunks.length) { flyChunks(dt); busy = true; }
    if (whittler) {
      whittler.step(document.body.hasAttribute('data-turning') ? 2 : 6); $('weight').textContent = `Looking for wood it can lose. ${whittler.size} cells so far.`;
      if (whittler.done) { slim = whittler.cells(); whittler = null; peel(); }
      busy = true;
    }
    if (peel.queue || crumbs.length) { flyCrumbs(dt); busy = true; }
    if (spin[0] || spin[1]) {
      const k = Math.exp(-dt * 3.4); turnBy(spin[0] * dt * 1000, spin[1] * dt * 1000, App.camera); spin = [spin[0] * k, spin[1] * k];
      if (Math.hypot(spin[0], spin[1]) < 0.035) { spin = [0, 0]; catchSquare(); }
      busy = true;
    }
    if (settle) {
      const q = Q(), d = 2 * Math.acos(Math.min(1, Math.abs(q.dot(pose, settle.to))));
      pose = App.calm ? settle.to : q.slerp(pose, settle.to, 1 - Math.exp(-dt * 11));
      if (d < 0.004 || App.calm) { pose = settle.to.slice(); home = Math.abs(q.dot(pose, [0, 0, 0, 1])) > 0.9999; if (settle.loud) Sound.snap(); settle = null; showHome(); }
      busy = true;
    }
    const goalBeam = beamGoal && home && !show ? 1 : 0;
    if (beam !== goalBeam) { beam += Math.sign(goalBeam - beam) * Math.min(Math.abs(goalBeam - beam), dt * 4); busy = true; }
    return busy;
  }
  function catchSquare() { const n = nearestSquare(); if (n.angle < 0.3 && n.angle > 0.001) settle = { to: n.pose, loud: true }; }

  function scene() {
    const turn = Q().mat(pose), solids = [{ shape: shownSolid, pose: turn, pencil }];
    for (const c of chunks) solids.push({ shape: c.shape, pose: c.pose, shift: c.shift, pivot: c.mid, fade: c.fade, loose: true, pencil: 0 });
    for (const c of crumbs) solids.push({ shape: crumbSolid, pose: Q().mat(Q().axis(c.axis, c.age * 7)), shift: c.at, loose: true, fade: Math.min(1, (0.85 - c.age) * 5) });
    const out = { solids, turn, target: 1, heat: home ? heat : heat * 0.35 };
    if (beam > 0 && beamSpot) out.beam = beamBoxes();
    return out;
  }
  function beamBoxes() {
    const r = Math.floor(beamSpot.spot / N), c = beamSpot.spot % N, h = N / 2, tint = [1.0, 0.42, 0.26, 0.5 * beam], e = 0.16;
    const x = c - h, y = h - 1 - r, z = h - 1 - c, zf = r - h;
    if (beamSpot.which === 'front') return [{ from: [x + e, y + e, ROOM.low[2] + 0.02], to: [x + 1 - e, y + 1 - e, ROOM.high[2] + 4], tint }];
    if (beamSpot.which === 'side') return [{ from: [ROOM.low[0] + 0.02, y + e, z + e], to: [ROOM.high[0] + 4, y + 1 - e, z + 1 - e], tint }];
    return [{ from: [x + e, ROOM.low[1] + 0.02, zf + e], to: [x + 1 - e, ROOM.high[1] + 4, zf + 1 - e], tint }];
  }

  // --- words on the page ----------------------------------------------------
  let captionTimer = 0;
  function caption(text, ms) { clearTimeout(captionTimer); if (!text) return rest(); $('say').textContent = text.trim(); stageButtons(); if (ms) captionTimer = setTimeout(rest, ms); }
  // What the stage says when nothing is happening: silence if it works, the bad news if not.
  function rest() { const bad = result && !result.possible; $('say').textContent = blank() ? 'One shadow is empty.' : bad ? 'No block can do this. ' + plural(result.total, 'spot stays', 'spots stay') + ' lit.' : news; stageButtons(); }
  const blank = () => want.some(w => !S.count(w));
  const typing = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : { matches: true };
  // One corner of the stage, one useful button: line up a turned block, mend an impossible one, or walk round a good one.
  function stageButtons() {
    const calm = !show && !walk && result && !blank(), bad = calm && home && !result.possible, held = document.activeElement;
    $('lineup').hidden = home || !!walk; $('mend').hidden = !bad; $('to-verdict').hidden = !bad; $('walk').hidden = !(calm && home && result.possible);
    // A button that goes away hands the keyboard to the stage, where Escape and the arrows work.
    if (held && held.hidden && held.parentNode === $('view')) $('stage').focus({ preventScroll: true });
  }
  function weight() {
    if (!whole) return; const all = S.count(whole), el = $('weight'), gram = n => { const g = n * 0.72; return g < 10 ? g.toFixed(1) : String(Math.round(g)); };
    $('light').disabled = !joined || !all;
    const left = `The block began as 1,000 small cells, and ${all} ${all === 1 ? 'is' : 'are'} left.`;
    if (!all) { el.textContent = 'Nothing is left of the block.'; return; }
    const parts = S.pieces(whole).sizes.length, apart = parts > 1 ? ` It comes apart into ${parts} pieces.` : '';
    if (!joined) { el.textContent = `${left}${apart} No single piece can throw all these shadows, so there is no lightest one-piece block to show.`; return; }
    if (lightOn && slim) {
      const n = S.count(slim), f = S.shadows(whole), low = S.floorFor(f.front, f.side, f.above).best;
      el.textContent = `${n} cells instead of ${all}, in one piece, with the same shadows. In beech, 10 cm tall, that is about ${gram(n)} g instead of ${gram(all)} g. It is the lightest found, and no one-piece block could use fewer than ${low}.`;
    } else el.textContent = `${left}${apart} In beech, 10 cm tall, that is about ${gram(all)} g. Lightest takes away every cell it can and keeps the shadows.`;
  }
  const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);
  const shadowName = n => n === 'above' ? 'shadow from above' : n + ' shadow';
  function verdict() {
    const v = $('verdict'); v.innerHTML = ''; mend = null;
    const p = document.createElement('p'), b = document.createElement('b'); p.appendChild(b); v.appendChild(p);
    if (blank()) { b.textContent = 'One shadow is empty'; p.className = 'bad'; p.appendChild(document.createTextNode('Draw something in it first.')); return; }
    if (result.possible) {
      b.textContent = 'It works'; p.appendChild(document.createTextNode(joined ? 'One block throws all three, with no gaps.' : 'All three shadows come out whole, though the wood is in loose pieces.'));
      if (before) { const u = button('Put it back as it was', () => { slots = before; before = null; news = ''; changed('quick'); }); const d = document.createElement('div'); d.className = 'fixes'; d.appendChild(u); v.appendChild(d); }
      return;
    }
    p.className = 'bad'; b.textContent = 'No block can do this';
    const where = join(READ.map(i => SIDES[i]).filter(n => result.counts[n]).map((n, i) => (i ? result.counts[n] : plural(result.counts[n], 'spot', 'spots')) + ' in the ' + shadowName(n)));
    p.appendChild(document.createTextNode(where + (result.total === 1 ? ' stays' : ' stay') + ' lit however you carve. ' + (result.total === 1 ? 'It is' : 'They are') + ' striped red.'));
    const h = document.createElement('p'); h.textContent = 'These changes make it work:'; v.appendChild(h);
    const g = document.createElement('div'); g.className = 'fixes'; v.appendChild(g);
    const fix = (text, told, how) => { const b = button(text, () => { const old = slots; how(); before = old; news = 'It works now: ' + told + '.'; changed('quick'); }); g.appendChild(b); mend = mend || b; };
    for (const x of S.fixes(slots.map(s => Object.assign(sources(s), { weight: s.drawn || Glyphs.pictures[s.key] ? 'medium' : s.weight, quarters: s.quarters, mirror: s.mirror })), 3)) fix(fixText(x), fixTold(x), () => apply(x));
    const add = S.addSpots(want[0], want[1], want[2]);
    fix('Fill in ' + plural(add.added.length, 'spot', 'spots'), plural(add.added.length, 'spot is', 'spots are') + ' filled in', () => { slots = slots.map((s, i) => add.added.some(a => a.name === SIDES[i]) ? { key: s.key, weight: 'medium', quarters: 0, mirror: false, drawn: S.format(add[SIDES[i]]) } : s); });
    const f = document.createElement('div'); f.className = 'fixes';
    f.appendChild(button('Show me why', e => { beamGoal = beamGoal ? 0 : 1; if (beamGoal) pointAt(null); e.currentTarget.setAttribute('aria-pressed', String(!!beamGoal)); whyLine(); endWalk(); App.lookFrom('corner'); lineUp(true); App.request(); const w = $('why-line'); if (beamGoal && w.scrollIntoView) w.scrollIntoView({ block: 'nearest', behavior: App.calm ? 'auto' : 'smooth' }); }));
    v.appendChild(f);
    const why = document.createElement('p'); why.id = 'why-line'; why.hidden = true; why.className = 'dim'; v.appendChild(why);
  }
  let mend = null; // the first change offered, also on the stage
  function button(text, fn) { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', fn); return b; }
  function join(list) { return list.length < 3 ? list.join(' and ') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1]; }
  function fixText(x) {
    const trade = x.moves.find(q => q.kind === 'order'), thick = x.moves.filter(q => q.kind === 'thickness'), rest = x.moves.filter(q => q.kind !== 'thickness' && q.kind !== 'order'), say = [];
    for (const w of ['thick', 'medium']) { const t = thick.filter(q => q.weight === w); if (t.length) say.push('make ' + (t.length === 3 ? 'all three' : join(t.map(q => 'the ' + called(q.slot)))) + ' ' + w); }
    for (const q of rest) {
      const n = 'the ' + called(q.slot), by = q.by === 2 ? 'turn ' + n + ' upside down' : q.by === 1 ? 'turn ' + n + ' a quarter right' : 'turn ' + n + ' a quarter left';
      say.push(q.kind === 'turn' ? by : q.kind === 'mirror' ? 'mirror ' + n : 'mirror ' + n + ' and turn it' + (q.by === 2 ? ' upside down' : ' a quarter'));
    }
    if (trade) return 'Trade places: ' + READ.map(i => { const s = slots[trade.order[i]]; return (s.drawn ? 'drawing' : s.key) + [' in front', ' at the side', ' above'][i]; }).join(', ') + (say.length ? '. Then ' + join(say) : '');
    const s = join(say); return s[0].toUpperCase() + s.slice(1);
  }
  // The same change, told once it is done.
  function fixTold(x) {
    const thick = x.moves.filter(q => q.kind === 'thickness'), say = [];
    if (x.moves.some(q => q.kind === 'order')) say.push('the shadows traded places');
    for (const w of ['thick', 'medium']) { const t = thick.filter(q => q.weight === w); if (t.length) say.push((t.length === 3 ? 'all three' : join(t.map(q => 'the ' + called(q.slot)))) + (t.length > 1 ? ' are ' : ' is ') + w); }
    for (const q of x.moves) if (q.kind === 'turn' || q.kind === 'mirror' || q.kind === 'both') say.push('the ' + called(q.slot) + ' is ' + (q.kind === 'turn' ? 'turned' : q.kind === 'mirror' ? 'mirrored' : 'mirrored and turned'));
    return join(say);
  }
  function apply(x) {
    slots = x.order.map((k, i) => Object.assign({}, slots[k], { weight: x.picks[i].weight, quarters: x.picks[i].quarters, mirror: x.picks[i].mirror, mended: x.picks[i].weight !== slots[k].weight }));
  }
  function pointAt(at) {
    if (!at) for (const n of READ.map(i => SIDES[i])) { const i = result.missing[n].indexOf(1); if (i >= 0) { at = { which: n, spot: i }; break; } }
    beamSpot = at; marks(); App.request();
  }
  function whyLine() {
    const el = $('why-line'); if (!el) return; el.hidden = !beamGoal; if (!beamGoal || !beamSpot) return;
    const others = READ.map(i => SIDES[i]).filter(n => n !== beamSpot.which), l = S.line(beamSpot.which, beamSpot.spot, want[0], want[1], want[2]);
    const bit = n => SIDES.filter(s => s !== beamSpot.which).indexOf(n) + 1, a = l.filter(c => c.cut & bit(others[0])).length, b = l.filter(c => c.cut & bit(others[1])).length, both = l.filter(c => c.cut === 3).length, nm = n => called(SIDES.indexOf(n));
    el.textContent = `Follow one red spot back along its light. Ten cells of the block lie on that line, and any one of them would do. The ${nm(others[0])} cuts away ${a} of them and the ${nm(others[1])} cuts away ${b}, so all ten are gone${both ? ` (${both} of them twice over)` : ''}. Tap another red spot in the small picture to check it.`;
  }

  // --- the panel --------------------------------------------------------------
  function drawTiles() {
    const box = $('tiles');
    if (!box.children.length) READ.forEach(i => {
      const n = SIDES[i];
      const b = document.createElement('button'); b.type = 'button'; b.className = 'tile'; b.appendChild(App.newSVG()); const s = document.createElement('span'); s.textContent = ['Front', 'Side', 'Above'][i]; b.appendChild(s);
      b.addEventListener('click', e => {
        const hit = e.target.closest('svg'), was = chosen; chosen = i;
        if (hit && beamGoal && result.counts[n]) { const r = hit.getBoundingClientRect(), pad = r.width * 0.09, w = r.width - pad * 2, c = Math.floor((e.clientX - r.left - pad) / w * N), q = Math.floor((e.clientY - r.top - pad) / w * N); if (c >= 0 && q >= 0 && c < N && q < N && result.missing[n][q * N + c]) { pointAt({ which: n, spot: q * N + c }); whyLine(); } }
        drawTiles(); drawTools(); if (was !== i || tray === 'draw') drawTray(); App.request();
      });
      box.appendChild(b);
    });
    SIDES.forEach((n, i) => {
      const b = box.children[READ.indexOf(i)]; b.setAttribute('aria-pressed', String(i === chosen)); b.setAttribute('aria-label', ['Front', 'Side', 'Above'][i] + ' shadow: ' + (slots[i].drawn ? 'your drawing' : slots[i].key));
      App.picture(b.firstChild, N, N, k => want[i][k] ? (result.missing[n][k] ? 's-miss' : 's-dark') : null);
    });
  }
  function drawTools() {
    const el = $('slot-tools'), s = slots[chosen]; el.innerHTML = '';
    if (!s.drawn && !Glyphs.pictures[s.key]) {
      const pair = document.createElement('div'); pair.className = 'pair'; pair.setAttribute('role', 'group'); pair.setAttribute('aria-label', 'Thickness');
      for (const w of ['medium', 'thick']) { const b = button(w[0].toUpperCase() + w.slice(1), () => { edit({ weight: w, mended: false }); }); b.setAttribute('aria-pressed', String(s.weight === w)); pair.appendChild(b); }
      el.appendChild(pair);
    }
    el.appendChild(button('Turn', () => edit(s.drawn ? { drawn: S.format(S.turn(S.parse(s.drawn), 1, false)) } : { quarters: (s.quarters + 1) % 4 })));
    el.appendChild(button('Mirror', () => edit(s.drawn ? { drawn: S.format(S.turn(S.parse(s.drawn), 0, true)) } : { mirror: !s.mirror, quarters: (4 - s.quarters) % 4 })));
  }
  function edit(o, how) { before = null; news = ''; slots = slots.slice(); slots[chosen] = Object.assign({}, slots[chosen], o); changed(how || 'quick'); if (tray === 'draw') drawTray(); else pressKeys(); }
  function choose(key) {
    before = null; news = ''; slots = slots.slice(); const old = slots[chosen]; slots[chosen] = Object.assign(plain(key), { weight: Glyphs.pictures[key] || old.mended ? 'medium' : old.weight }); // a thickness the page chose goes with the letter it was for
    chosen = after(chosen);
    changed('quick'); pressKeys();
  }
  function pressKeys() { document.querySelectorAll('#tray .keys button').forEach(b => b.setAttribute('aria-pressed', String(!slots[chosen].drawn && b.dataset.key === slots[chosen].key))); }
  function drawTray() {
    document.querySelectorAll('#tray-tabs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tray === tray)));
    const el = $('tray'); el.innerHTML = ''; el.className = '';
    if (tray === 'draw') { board(el); return; }
    const grid = document.createElement('div'); grid.className = 'keys';
    for (const k of tray === 'letters' ? LETTERS : tray === 'numbers' ? NUMBERS : PICTURES) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.key = k;
      if (tray === 'pictures') { const s = App.newSVG(), g = S.parse(Glyphs.pictures[k]); App.picture(s, N, N, i => g[i] ? 's-dark' : null); b.appendChild(s); b.setAttribute('aria-label', k); b.title = k; } else b.textContent = k;
      b.addEventListener('click', () => choose(k)); grid.appendChild(b);
    }
    if (tray === 'letters') { const b = document.createElement('button'); b.type = 'button'; b.className = 'any'; b.textContent = 'Surprise me'; b.addEventListener('click', surprise); grid.appendChild(b); }
    el.appendChild(grid); pressKeys();
  }
  function board(el) {
    const svg = App.newSVG(); svg.id = 'board'; svg.setAttribute('viewBox', `0 0 ${N} ${N}`); svg.setAttribute('role', 'img'); svg.removeAttribute('aria-hidden'); svg.setAttribute('aria-label', 'Drawing board, ten by ten'); svg.setAttribute('tabindex', '0');
    const cells = want[chosen].slice(), rects = []; let ink = 1, at = -1, cur = -1;
    for (let i = 0; i < N * N; i++) { const r = document.createElementNS(svg.namespaceURI, 'rect'); r.setAttribute('x', i % N); r.setAttribute('y', Math.floor(i / N)); r.setAttribute('width', 1); r.setAttribute('height', 1); r.setAttribute('class', 'cell'); svg.appendChild(r); rects.push(r); }
    const paint = () => rects.forEach((r, i) => { r.setAttribute('fill', cells[i] ? '#33474d' : '#e9ece6'); r.style.stroke = i === cur ? '#a87b17' : ''; r.style.strokeWidth = i === cur ? '.16' : ''; }); paint();
    const send = () => { slots = slots.slice(); slots[chosen] = { key: slots[chosen].key, weight: 'medium', quarters: 0, mirror: false, drawn: S.format(cells) }; before = null; news = ''; changed('still'); };
    const spot = e => { const r = svg.getBoundingClientRect(), c = Math.floor((e.clientX - r.left) / r.width * N), q = Math.floor((e.clientY - r.top) / r.height * N); return c >= 0 && q >= 0 && c < N && q < N ? q * N + c : -1; };
    const dab = i => { if (i >= 0 && cells[i] !== ink) { cells[i] = ink; paint(); } };
    svg.addEventListener('pointerdown', e => { const i = spot(e); if (i < 0) return; e.preventDefault(); svg.setPointerCapture(e.pointerId); ink = cells[i] ? 0 : 1; at = i; dab(i); });
    svg.addEventListener('pointermove', e => { if (at < 0) return; const i = spot(e); if (i >= 0 && i !== at) { const a = [at % N, Math.floor(at / N)], b = [i % N, Math.floor(i / N)], n = Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])); for (let k = 1; k <= n; k++) dab(Math.round(a[0] + (b[0] - a[0]) * k / n) + N * Math.round(a[1] + (b[1] - a[1]) * k / n)); at = i; } });
    const end = () => { if (at >= 0) { at = -1; send(); } }; svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
    svg.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -N, ArrowDown: N }[e.key]; if (d) { cur = cur < 0 ? 0 : Math.max(0, Math.min(N * N - 1, cur + d)); paint(); e.preventDefault(); } else if ((e.key === ' ' || e.key === 'Enter') && cur >= 0) { ink = cells[cur] ? 0 : 1; dab(cur); send(); e.preventDefault(); } });
    svg.addEventListener('blur', () => { cur = -1; paint(); });
    el.appendChild(svg);
    el.className = 'drawing'; const row = document.createElement('div'); row.className = 'row draw-tools';
    row.appendChild(button('Empty', () => { cells.fill(0); paint(); send(); })); row.appendChild(button('Fill', () => { cells.fill(1); paint(); send(); }));
    const tip = document.createElement('p'); tip.className = 'dim'; tip.textContent = 'Tap a square to make it dark or light. Drag to do many.'; el.append(row, tip);
  }

  function copy() {
    const cells = lightOn && slim ? slim : whole, m = S.mesh(cells, size / N), text = S.stl(cells, size / N, 'three_shadows'), note = $('copy-note'), area = $('copy-text');
    const n = (m.tris.length / 3).toLocaleString('en'), parts = S.pieces(cells).sizes.length;
    const ok = () => { note.textContent = `Copied: ${n} triangles, ${size / 10} cm tall${parts > 1 ? `, in ${parts} loose pieces` : ''}. Paste it into a plain text file, name it shadows.stl, and open that in the program that came with your printer.`; };
    const no = () => { area.hidden = false; area.value = text; area.focus(); area.select(); note.textContent = `The copy was blocked here. The whole text (${n} triangles) is selected below, so copy it with your keyboard or a long press.`; };
    try { navigator.clipboard.writeText(text).then(ok, no); } catch (e) { no(); }
  }

  function explain() {
    $('why-text').innerHTML = '<p>Think of the block as 1,000 small cells. A cell survives only if all three letters are dark where its three shadows fall. Cutting along each light in turn leaves exactly those cells, so what remains is the biggest solid that never spoils a shadow. Any other solid that works is a part of it.</p>'
      + '<p>That settles when three letters are impossible. A dark spot on the back wall can be reached by ten cells, one behind the other. If the side letter and the letter above cut away all ten between them, light gets through, and no other carving can help, because it would only have less wood. The same goes for the other two walls.</p>'
      + `<p>Of all ${Glyphs.facts.triples.toLocaleString("en")} ways to pick three medium letters in order, ${Glyphs.facts.medium.toLocaleString("en")} work as they stand. With thick letters it is ${Glyphs.facts.thick.toLocaleString("en")}. Wide, closed letters such as B and O get along with almost anything. Thin ones such as T, Y and V leave little wood for the others.</p>`
      + '<p>In the print text, cells that touch only along an edge or at a corner are parted by 0.15 mm. Without that the surface would pinch, and printer programs reject a pinched surface.</p>';
  }

  let surprise = null;
  // --- wiring ------------------------------------------------------------------
  function wire() {
    document.querySelectorAll('#tray-tabs button').forEach(b => b.addEventListener('click', () => { tray = b.dataset.tray; drawTray(); }));
    $('full').addEventListener('click', () => { endWalk(); if (!lightOn) return; whittler = null; peel.queue = null; crumbs = []; setLight(false); put(whole); App.request(); });
    $('light').addEventListener('click', () => { if (!lightOn) makeLight(); });
    $('again').addEventListener('click', () => { App.lookFrom('corner'); carveAgain('full'); });
    surprise = () => {
      const now = READ.map(i => slots[i].key).join(''), good = WORDS.filter(w => w !== now && S.possible(...spread([...w]).map(c => S.parse(Glyphs.medium[c])))); const w = good[Math.floor(Math.random() * good.length)];
      before = null; news = ''; slots = spread([...w]).map(plain); chosen = FIRST; changed('quick'); pressKeys();
    };
    document.querySelectorAll('[data-size]').forEach(b => b.addEventListener('click', () => { size = +b.dataset.size; document.querySelectorAll('[data-size]').forEach(o => o.setAttribute('aria-pressed', String(o === b))); }));
    $('copy').addEventListener('click', copy); $('lineup').addEventListener('click', () => lineUp(false));
    $('walk').addEventListener('click', startWalk); $('mend').addEventListener('click', () => { if (mend) mend.click(); });
    document.addEventListener('keydown', e => {
      if (document.body.dataset.mode !== 'carve' || e.altKey || e.ctrlKey || e.metaKey || $('sheet').open || e.target.closest('textarea')) return;
      // An accent is left off: \u00e9 is carved as E.
      const k = e.key.normalize('NFD')[0].toUpperCase(), typed = e.key.length === 1 && Glyphs.medium[k];
      if (typed) choose(k); else if (e.key === 'Backspace') { chosen = back(chosen); drawTiles(); drawTools(); pressKeys(); } else return;
      if (tray === 'draw') drawTray(); e.preventDefault();
    });
    $('to-verdict').addEventListener('click', () => { const v = $('verdict'); v.scrollIntoView({ block: 'start', behavior: App.calm ? 'auto' : 'smooth' }); });
    explain();
  }

  root.Carve = {
    orbits: false, update, scene,
    enter() {
      App.stage.setRoom(SIZE, ROOM, { thick: 0.6, reach: [9.4, 17], soft: 0.02, labelAt: [[1.8, -1.86, 6.4, 1.6], [1.8, -1.86, 6.4, 1.6], [1.8, 10.28, 6.4, 1.6]] });
      pose = [0, 0, 0, 1]; home = true; showHome(); settle = null; spin = [0, 0];
      if (!entered) { entered = true; slots = load(); wire(); drawTrayFirst(); changed('full'); } else { show = null; clearChunks(); crumbs = []; peel.queue = null; pencil = 0; heat = 1; marks(); put(lightOn && slim ? slim : whole); caption(''); }
    },
    leave() { show = null; walk = null; whittler = null; peel.queue = null; crumbs = []; clearChunks(); clearTimeout(captionTimer); if (lightOn && !slim) setLight(false); },
    refresh() { crumbSolid = null; marks(); put(shown); },
    // A letter shows only when the block sits square, so a look straight on lines it up too.
    looked(name) { endWalk(); if (name !== 'corner') lineUp(false); },
    press() { spin = [0, 0]; if (walk || !show) { walk = null; news = ''; caption(''); } },
    hover() {}, cancel() {}, tap() {},
    drag(dx, dy, cam) { if (cam) turnBy(dx, dy, cam); },
    release(vx, vy) { if (Math.hypot(vx, vy) > 0.12 && !App.calm) spin = [Math.max(-2.2, Math.min(2.2, vx)), Math.max(-2.2, Math.min(2.2, vy))]; else catchSquare(); App.request(); },
    key(e) {
      if (e.key.startsWith('Arrow') && (walk || !show)) { walk = null; news = ''; caption(''); }
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (d) { turnBy(d[0] * 31, d[1] * 31, App.camera); spin = [0, 0]; const n = nearestSquare(); if (n.angle < 0.1 && n.angle > 0.0001) settle = { to: n.pose, loud: true }; App.request(); return true; }
      if (e.key === 'Home' || e.key === 'Escape') { endWalk(); lineUp(false); return true; }
      return false;
    }
  };
  function drawTrayFirst() { want = slots.map(shapeOf); result = S.check(want[0], want[1], want[2]); drawTray(); }
})(window);
