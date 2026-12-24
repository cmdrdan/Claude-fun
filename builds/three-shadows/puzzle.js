// Puzzles: shadows in, a pile of cubes out.
(function (root) {
  'use strict';
  const $ = App.$, V = Solver, SIDES = V.SIDES, ALL = Levels.levels, GROUPS = Levels.groups;
  const TIPS = {
    1: 'Tap the floor to add a cube. Cover all the blue with shadow.',
    2: 'Blue wants a shadow. Tap a cube to put another on top.',
    4: 'A light from the side too. One cube can shade both walls.',
    7: 'Now a light from above. Leave the pale squares open.',
    9: 'From here on the box holds just enough cubes.',
    17: 'Nothing falls here. Hang a cube on a wall, then press Slide out.',
    18: 'Three full squares from only four cubes.',
    26: 'All one piece now. Cubes must touch by a whole face.'
  };
  const seedOf = n => { const s = Math.sin(n * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };

  let level = null, opening = '', last = null, cubes = [], gone = [], past = [], tool = 'add', ghost = null, cursor = null, keysOn = false, serial = 1, state = null, plan = null, hintAt = null, hintClock = 0, party = null, wired = false, progress = {}, dirtyAir = true;

  const at = (x, y, z) => cubes.find(c => c.x === x && c.y === y && c.z === z);
  const inside = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < level.size[0] && y < level.size[1] && z < level.size[2];
  const index = c => c.x + level.size[0] * (c.y + level.size[1] * c.z);
  const cellsNow = () => { const a = new Uint8Array(level.size[0] * level.size[1] * level.size[2]); for (const c of cubes) a[index(c)] = 1; return a; };
  const place = (x, y, z) => [x - level.size[0] / 2 + 0.5, y - level.size[1] / 2 + 0.5, z - level.size[2] / 2 + 0.5];
  const heightAt = (x, z) => cubes.reduce((m, c) => c.x === x && c.z === z ? Math.max(m, c.y + 1) : m, 0);

  // --- a level ---------------------------------------------------------------
  function open(n, keep) {
    level = ALL[Math.max(0, Math.min(ALL.length - 1, n - 1))]; cubes = []; gone = []; past = []; plan = null; hintAt = null; party = null; ghost = null; cursor = null; last = null;
    App.store.set('level', level.number);
    const [w, h, d] = level.size, m = Math.max(w, h, d), lab = 0.20 + m * 0.07;
    App.stage.setRoom(level.size, { low: [-w / 2 - 1, -h / 2, -d / 2 - 1], high: [w / 2 + 0.75, h / 2 + 0.95, d / 2 + 0.75] },
      { thick: 0.11 + m * 0.025, reach: [m / 2 + 0.6, m / 2 + 5], soft: 0.034, labelAt: [[w / 2 - lab * 2, -0.78, lab * 4, lab], [d / 2 - lab * 2, -0.78, lab * 4, lab], [w / 2 - lab * 2, d + 0.10, lab * 4, lab]] });
    if (keep) { const b = App.store.get('board', null); if (b && b.level === level.number && Array.isArray(b.cubes)) for (const [x, y, z] of b.cubes) if (inside(x, y, z) && !at(x, y, z)) cubes.push(fresh(x, y, z, false)); }
    setTool('add'); $('banner').hidden = true;     $('level-name').textContent = level.name; $('level-where').textContent = `Level ${level.number} of ${ALL.length}`;
    $('prev').disabled = level.number === 1; $('next').disabled = level.number === ALL.length;
    $('rule').textContent = (level.falls ? 'Cubes fall until they land on something.' : level.joined ? 'Cubes stay where you put them, and must end up in one piece.' : 'Cubes stay where you put them, even in the air.') + (level.box ? ' You have just enough.' : ' Use as many as you like.');
    opening = TIPS[level.number] || (getComputedStyle($('rule')).display === 'none' ? level.falls ? 'Cubes fall and stack.' : level.joined ? 'Must end up in one piece.' : 'Cubes stay in the air.' : ''); $('say').textContent = opening;
    $('how').textContent = 'Tap to add or take away, drag to turn. ' + (level.falls ? '' : 'Slide out moves the newest cube off whatever it hangs on. ') + 'A right click takes a cube away. On a keyboard, arrows move the marker, ' + (level.falls ? '' : 'W and S raise and lower it, ') + 'Space adds or takes.';
    buildTiles(); after(true); drawPegs();
  }
  const fresh = (x, y, z, drop, from) => ({ x, y, z, ay: drop ? (from === undefined ? y + 0.55 : from) : y, vy: 0, grow: drop ? 0.55 : 1, seed: seedOf(serial++), hop: 0 });

  function after(quiet) {
    state = V.judge(level, cellsNow()); dirtyAir = true;
    App.store.set('board', { level: level.number, cubes: cubes.map(c => [c.x, c.y, c.z]) });
    marks(); drawTiles(); drawBox(); loosen();
    $('slide').hidden = !last || state.solved || !cubes.includes(last.cube) || lineOf(last).length < 2; $('undo').disabled = !past.length; $('clear').disabled = !cubes.length;
    if (!quiet) { hintAt = null; $('hint').textContent = 'Hint'; if (state.solved) win(); else { $('banner').hidden = true; party = null; } }
    App.request();
  }
  function marks() {
    const [w, h, d] = level.size, dims = { front: [w, h], side: [d, h], above: [w, d] };
    SIDES.forEach((n, i) => { const [c, r] = dims[n], want = V.readShape(level[n]), m = new Uint8Array(c * r * 4); if (want) for (let k = 0; k < c * r; k++) { m[k * 4] = want[k] ? 255 : 0; m[k * 4 + 1] = state.spots[n][k] === -1 ? 255 : 0; } else for (let k = 0; k < c * r; k++) m[k * 4 + 2] = 255; App.stage.setMark(i, c, r, m); });
  }
  function loosen() {
    // In one-piece levels, cubes that hang apart from the biggest piece turn pale.
    cubes.forEach(c => { c.mark = 0; }); if (!level.joined || state.pieces < 2) return;
    const left = new Set(cubes), groups = [];
    while (left.size) { const g = [], st = [left.values().next().value]; left.delete(st[0]); while (st.length) { const a = st.pop(); g.push(a); for (const b of left) if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) === 1) { left.delete(b); st.push(b); } } groups.push(g); }
    groups.sort((a, b) => b.length - a.length).slice(1).forEach(g => g.forEach(c => { c.mark = 1; }));
  }

  // --- adding and taking ------------------------------------------------------
  const snap = () => { past.push(cubes.map(c => [c.x, c.y, c.z, c.seed])); if (past.length > 400) past.shift(); };
  function say(text) { $('say').textContent = text; }
  function add(x, y, z, from) {
    if (level.falls) y = heightAt(x, z);
    if (!inside(x, y, z)) { Sound.no(); if (level.falls && y >= level.size[1]) say('That stack is full.'); return false; }
    if (at(x, y, z)) return false;
    if (level.box && cubes.length >= level.box) { Sound.no(); say('The box is empty. Take a cube away first.'); nudge(); return false; }
    snap(); const c = fresh(x, y, z, !App.calm, level.falls ? Math.max(y + 0.6, from === undefined ? 0 : from) : undefined); cubes.push(c); last = null; if (App.calm) Sound.place(y); else c.sound = true;
    if (opening !== $('say').textContent || cubes.length > 2) say(''); after(); return true;
  }
  // In the air a tap can only hang a cube on something. Sliding brings the newest
  // one out along the way that face looks, through every empty place, and round again.
  function lineOf(l) {
    const c = [l.cube.x, l.cube.y, l.cube.z], out = [];
    for (let k = 0; k < level.size[l.axis]; k++) { const q = c.slice(); q[l.axis] = ((c[l.axis] + l.dir * k) % level.size[l.axis] + level.size[l.axis]) % level.size[l.axis]; if (!k || !at(...q)) out.push(q); }
    return out;
  }
  function slide() {
    if (!last || !cubes.includes(last.cube)) return; const to = lineOf(last)[1]; if (!to) return; snap();
    const c = last.cube, was = [c.x, c.y, c.z]; [c.x, c.y, c.z] = to; c.ay = c.y; c.vy = 0; if (!App.calm) c.off = was.map((v, i) => v - to[i]);
    Sound.place(c.y); say(''); after();
  }
  function take(c) {
    snap(); cubes.splice(cubes.indexOf(c), 1); if (!App.calm) gone.push({ at: place(c.x, c.y, c.z), seed: c.seed, age: 0 }); Sound.take(c.y);
    if (level.falls) for (const o of cubes) if (o.x === c.x && o.z === c.z && o.y > c.y) { o.y--; if (App.calm) o.ay = o.y; else o.sound = true; }
    say(''); after(); return true;
  }
  function restore(list) { cubes = list.map(([x, y, z, seed]) => { const old = cubes.find(c => c.seed === seed); const c = fresh(x, y, z, false); c.seed = seed; if (old && !App.calm) c.ay = old.ay; return c; }); }
  function nudge() { const b = $('box'); b.animate && !App.calm && b.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 220 }); }

  // Walk the ray through the grid. It meets a cube, or leaves by a far face.
  function pick(ray) {
    const s = level.size, o = ray.from.map((v, i) => v + s[i] / 2), d = ray.dir; let t0 = 0, t1 = Infinity, enter = -1;
    for (let i = 0; i < 3; i++) { const a = -o[i] / d[i], b = (s[i] - o[i]) / d[i], lo = Math.min(a, b), hi = Math.max(a, b); if (lo > t0) { t0 = lo; enter = i; } t1 = Math.min(t1, hi); }
    if (t0 >= t1) return null;
    const p = o.map((v, i) => v + d[i] * (t0 + 1e-6)), c = p.map((v, i) => Math.max(0, Math.min(s[i] - 1, Math.floor(v)))); let before = null, face = enter;
    for (let k = 0; k < 40; k++) {
      const cube = at(c[0], c[1], c[2]); if (cube) return { cube, before, face, dir: -Math.sign(d[face]) };
      let best = Infinity, ax = 0; for (let i = 0; i < 3; i++) { const edge = d[i] > 0 ? c[i] + 1 : c[i], t = (edge - o[i]) / d[i]; if (d[i] !== 0 && t < best) { best = t; ax = i; } }
      before = c.slice(); c[ax] += d[ax] > 0 ? 1 : -1; face = ax;
      if (c[ax] < 0 || c[ax] >= s[ax]) return { cube: null, before, face: ax, dir: -Math.sign(d[ax]) };
    }
    return null;
  }
  function aim(ray, taking) {
    const p = pick(ray); if (!p) return null;
    if (taking) return p.cube ? { kind: 'take', cube: p.cube } : null;
    let c = p.before;
    if (level.falls) { if (!c) c = [p.cube.x, 0, p.cube.z]; const y = heightAt(c[0], c[2]); return { kind: 'add', cell: [c[0], y, c[2]], from: p.before ? p.before[1] : y, full: y >= level.size[1] }; }
    return c ? { kind: 'add', cell: c, axis: p.face, dir: p.dir } : { kind: 'edge', cube: p.cube };
  }
  function show(a) {
    const was = ghost; ghost = null;
    if (a && a.kind === 'add' && !a.full) ghost = { at: place(...a.cell), size: 1, seed: 0.1, mark: 0, strength: level.box && cubes.length >= level.box ? 0.3 : 0.8 };
    else if (a && a.kind === 'take') ghost = { at: place(a.cube.x, a.cube.y, a.cube.z), size: 1.05, seed: 0.1, mark: 1, strength: 0.75 };
    if (was || ghost) App.request();
  }
  function act(ray, taking, second) {
    const a = aim(ray, taking); show(null);
    if (!a) return;
    if (a.kind === 'take') take(a.cube); else if (a.kind === 'edge') { Sound.no(); say('That side is the edge of the grid.'); } else if (add(a.cell[0], a.cell[1], a.cell[2], a.from) && !level.falls) { last = { cube: cubes[cubes.length - 1], axis: a.axis, dir: a.dir }; $('slide').hidden = state.solved || lineOf(last).length < 2; }
  }

  // --- winning ------------------------------------------------------------------
  function win() {
    const n = cubes.length, best = n === level.fewest, old = progress[level.number]; progress[level.number] = old ? Math.min(old, n) : n; App.store.set('progress', progress); drawPegs();
    const b = $('banner'); b.innerHTML = ''; const text = document.createElement('div'), h = document.createElement('b'), p = document.createElement('span'); text.append(h, p); b.append(text);
    h.textContent = best ? 'Every shadow fits' : 'The shadows fit';
    p.textContent = best ? `${n} cubes, and no solid can do it with fewer.${level.ways === 1 ? ' There is only this one way.' : level.box ? level.ways >= 1000 ? ' There are more than a thousand ways.' : ` You found one of ${level.ways} ways.` : ''}` : `You used ${n}. It can be done with ${level.fewest}.`;
    const acts = document.createElement('div'); acts.className = 'acts'; const btn = (t, go, fn) => { const x = document.createElement('button'); x.type = 'button'; x.textContent = t; if (go) x.className = 'go'; x.addEventListener('click', fn); acts.append(x); };
    if (!best) btn(`Try for ${level.fewest}`, false, () => { b.hidden = true; });
    if (level.number < ALL.length) btn('Next level', true, () => open(level.number + 1)); else btn('All levels', true, sheet);
    b.append(acts); say('');
    const id = level.number; party = { t: 0, best }; setTimeout(() => { if (level.number === id && state.solved) { b.hidden = false; Sound.done(best); } }, App.calm ? 0 : 420);
  }

  // --- hints ----------------------------------------------------------------------
  function hint() {
    if (state.solved && cubes.length === level.fewest) return;
    if (hintAt) { const h = hintAt; hintAt = null; $('hint').textContent = 'Hint'; if (h.take) { const c = at(h.x, h.y, h.z); if (c) take(c); } else add(h.x, h.y, h.z); return; }
    const mine = cubes.map(index), has = new Set(mine), answers = level.answers.map(a => a.split(' ').map(Number)), score = a => a.reduce((n, i) => n + (has.has(i) ? 1 : 0), 0);
    if (!plan || score(plan) < plan.kept) {
      plan = answers.slice().sort((a, b) => score(b) - score(a))[0];
      if (score(plan) < mine.length && level.ways > answers.length) { const c = V.closest(level, level.fewest, mine, 2500); if (c) { const l = V.listOf(c); if (score(l) > score(plan)) plan = l; } }
    }
    plan.kept = score(plan);
    const wrong = mine.find(i => !plan.includes(i)), [w, h] = level.size, spot = i => ({ x: i % w, y: Math.floor(i / w) % h, z: Math.floor(i / w / h) });
    if (wrong !== undefined) { const top = cubes.filter(c => !plan.includes(index(c))).sort((a, b) => b.y - a.y)[0]; hintAt = Object.assign({ x: top.x, y: top.y, z: top.z }, { take: true }); say('This cube is better off elsewhere. Tap Do it, or take it away yourself.'); }
    else {
      const next = plan.filter(i => !has.has(i)).map(spot).sort((a, b) => a.y - b.y || a.z - b.z || a.x - b.x);
      const near = level.falls || !cubes.length ? next[0] : next.find(n => cubes.some(c => Math.abs(c.x - n.x) + Math.abs(c.y - n.y) + Math.abs(c.z - n.z) === 1)) || next[0];
      if (!near) return; hintAt = near; say('A cube belongs here. Tap Do it, or place it yourself.');
    }
    hintClock = 0; $('hint').textContent = 'Do it'; App.request();
  }

  // --- the panel --------------------------------------------------------------------
  let tiles = {};
  function buildTiles() {
    const box = $('goal-tiles'); box.innerHTML = ''; tiles = {};
    // In the order the walls are read: left, right, floor.
    Solid.READ.forEach(i => { const n = SIDES[i]; if (!level[n]) return; const t = document.createElement('div'); t.className = 'tile'; t.appendChild(App.newSVG()); const s = document.createElement('span'); s.textContent = ['Front', 'Side', 'Above'][i]; t.appendChild(s); box.appendChild(t); tiles[n] = t; });
  }
  function drawTiles() {
    const [w, h, d] = level.size, dims = { front: [w, h], side: [d, h], above: [w, d] };
    for (const n in tiles) {
      const s = state.spots[n], [c, r] = dims[n]; App.picture(tiles[n].firstChild, c, r, k => s[k] === 1 ? 's-dark' : s[k] === 2 ? 's-want' : s[k] === -1 ? 's-extra' : 's-grid');
      const miss = s.filter(v => v === 2).length, extra = s.filter(v => v === -1).length; tiles[n].setAttribute('role', 'img'); tiles[n].setAttribute('aria-label', `${n} shadow: ${miss ? miss + ' still to cover' : 'all covered'}${extra ? ', ' + extra + ' too many' : ''}`);
    }
  }
  function drawBox() {
    const el = $('box'); el.innerHTML = ''; const line = document.createElement('div'), n = cubes.length; el.appendChild(line);
    if (level.box) {
      line.textContent = n >= level.box ? 'The box is empty' : `${level.box - n} of ${level.box} cubes left`;
      const p = document.createElement('div'); p.className = level.box > 14 ? 'pips many' : 'pips'; p.setAttribute('aria-hidden', 'true'); for (let i = 0; i < level.box; i++) { const k = document.createElement('i'); if (i >= level.box - n) k.className = 'gone'; p.appendChild(k); } el.appendChild(p);
    } else { line.textContent = n === 1 ? '1 cube used' : `${n} cubes used`; const s = document.createElement('div'); s.className = 'dim'; s.textContent = `It can be done with ${level.fewest}.`; el.appendChild(s); }
    if (level.joined && state.pieces > 1) { const s = document.createElement('div'); s.className = 'dim'; s.textContent = `In ${state.pieces} pieces so far`; el.appendChild(s); }
  }
  function setTool(t) { tool = t; $('add').setAttribute('aria-pressed', String(t === 'add')); $('take').setAttribute('aria-pressed', String(t === 'take')); }
  // The same forty pegs, in the dialog and, on a wide screen, in the panel.
  function peg(l) { const b = document.createElement('button'), n = progress[l.number]; b.type = 'button'; b.textContent = l.number; if (n) b.className = n === l.fewest ? 'best' : 'done'; if (l === level) b.setAttribute('aria-current', 'true'); b.setAttribute('aria-label', `Level ${l.number}, ${l.name}${n ? n === l.fewest ? ', done with the fewest cubes' : ', solved' : ''}`); b.title = l.name; b.addEventListener('click', () => { if ($('sheet').open) $('sheet').close(); open(l.number); }); return b; }
  function drawPegs() { const el = $('pegs'); el.innerHTML = ''; for (const l of ALL) el.append(peg(l)); }
  function sheet() {
    const body = $('sheet-body'); body.innerHTML = '';
    const top = document.createElement('div'); top.className = 'sheet-top'; const h = document.createElement('h2'); const best = ALL.filter(l => progress[l.number] === l.fewest).length; h.textContent = 'All levels'; const x = document.createElement('button'); x.type = 'button'; x.className = 'sheet-close'; x.textContent = 'Close'; x.addEventListener('click', () => $('sheet').close()); top.append(h, x); body.append(top);
    const p = document.createElement('p'); p.className = 'dim'; p.textContent = best ? `${best} of ${ALL.length} done with the fewest cubes, in yellow. Wooden ones are solved but can lose a cube or more. Start anywhere.` : 'Start anywhere. Solved levels turn yellow when you used the fewest cubes.'; body.append(p);
    for (const g of GROUPS) {
      const s = document.createElement('section'); s.className = 'group'; const t = document.createElement('h3'); t.textContent = g.name; const r = document.createElement('p'); r.className = 'dim'; r.textContent = g.rule || 'Three letters at once, on the big grid.'; const grid = document.createElement('div'); grid.className = 'pegs';
      for (const l of g.levels) { const b = peg(l); if (progress[l.number]) { const m = document.createElement('small'); m.textContent = progress[l.number] + ' cubes'; b.append(m); } grid.append(b); }
      s.append(t, r, grid); body.append(s);
    }
    const d = $('sheet'); if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute('open', '');
    const cur = body.querySelector('[aria-current]'); if (cur) cur.focus();
  }

  // --- moving things ------------------------------------------------------------------
  function update(dt) {
    let busy = false;
    for (const c of cubes) {
      if (c.off) { const f = Math.exp(-dt * 15); c.off = c.off.map(v => v * f); if (Math.max(...c.off.map(Math.abs)) < 0.004) c.off = null; busy = true; }
      if (c.grow < 1) { c.grow = Math.min(1, c.grow + dt * 6); busy = true; }
      if (c.ay !== c.y) {
        busy = true; c.vy -= 34 * dt; c.ay += c.vy * dt;
        if (c.ay <= c.y) { const hit = -c.vy; c.ay = c.y; if (hit > 3.2 && !c.bounced) { c.vy = hit * 0.17; c.ay = c.y + 0.0001; c.bounced = true; if (c.sound) Sound.place(c.y); } else { if (c.sound && !c.bounced) Sound.place(c.y); c.vy = 0; c.bounced = false; c.sound = false; } }
      }
    }
    for (let i = gone.length - 1; i >= 0; i--) { gone[i].age += dt; if (gone[i].age > 0.2) gone.splice(i, 1); busy = true; }
    if (party) { party.t += dt; busy = true; if (party.t > 1.5) party = null; }
    if (hintAt) { hintClock += dt; busy = !App.calm || busy; }
    return busy;
  }
  function scene() {
    if (dirtyAir) { App.stage.setAir(cellsNow(), level.size); dirtyAir = false; }
    const draw = cubes.map(c => {
      const p = place(c.x, c.ay, c.z); if (c.off) for (let i = 0; i < 3; i++) p[i] += c.off[i];
      if (party && !App.calm) { const t = party.t * 2.6 - (c.x + c.z + c.y * 0.6) * 0.16; if (t > 0 && t < 1) p[1] += Math.sin(t * Math.PI) * (party.best ? 0.42 : 0.2); }
      return { at: p, size: c.grow, seed: c.seed, mark: c.mark ? 0.36 : 0 };
    });
    for (const g of gone) draw.push({ at: [g.at[0], g.at[1] + g.age * 3.2, g.at[2]], size: Math.max(0.01, 1 - g.age * 5), seed: g.seed });
    let g = ghost;
    if (!g && hintAt) g = { at: place(hintAt.x, hintAt.y, hintAt.z), size: hintAt.take ? 1.06 : 1, seed: 0.1, mark: hintAt.take ? 1 : 0, strength: App.calm ? 0.8 : 0.62 + 0.28 * Math.sin(hintClock * 5) };
    if (!g && keysOn && cursor) { const c = at(...cursor); g = { at: place(...cursor), size: c ? 1.05 : 1, seed: 0.1, mark: c ? 1 : 0, strength: 0.7 }; }
    return { cubes: draw, ghost: g, play: true, target: 1 };
  }

  // Arrow keys follow the screen: right is whatever points right just now.
  function key(e) {
    const k = e.key, d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
    if (d || k === 'PageUp' || k === 'PageDown' || k === 'w' || k === 's') {
      if (!cursor) cursor = [0, 0, level.size[2] - 1];
      else if (d) { const r = App.camera.right, along = Math.abs(r[0]) > Math.abs(r[2]) ? [Math.sign(r[0]), 0] : [0, Math.sign(r[2])], down = [-along[1], along[0]]; cursor = [cursor[0] + along[0] * d[0] + down[0] * d[1], cursor[1], cursor[2] + along[1] * d[0] + down[1] * d[1]]; }
      else cursor = [cursor[0], cursor[1] + (k === 'PageUp' || k === 'w' ? 1 : -1), cursor[2]];
      cursor = cursor.map((v, i) => Math.max(0, Math.min(level.size[i] - 1, v)));
      if (level.falls && d) cursor[1] = Math.min(level.size[1] - 1, heightAt(cursor[0], cursor[2]));
      keysOn = true; const c = at(...cursor); say(`Column ${cursor[0] + 1}, row ${level.size[2] - cursor[2]}, height ${cursor[1] + 1}: ${c ? 'cube' : 'empty'}`); App.request(); return true;
    }
    if (k === ' ' || k === 'Enter') { if (!cursor) return key({ key: 'ArrowRight' }); keysOn = true; const c = at(...cursor); if (c) take(c); else add(...cursor); if (level.falls) cursor[1] = Math.min(level.size[1] - 1, heightAt(cursor[0], cursor[2])); return true; }
    if (k === 'Backspace' || k === 'z' || k === 'u') { undo(); return true; }
    if (k === 'h') { hint(); return true; }
    if (k === 'q' || k === 'e') { App.orbit(k === 'q' ? 60 : -60, 0); return true; }
    if (k === 'Escape' && (keysOn || hintAt)) { keysOn = false; cursor = null; hintAt = null; $('hint').textContent = 'Hint'; say(''); App.request(); return true; }
    return false;
  }
  function undo() { if (!past.length) return; const s = past.pop(), held = last && last.cube.seed; restore(s); const c = last && cubes.find(q => q.seed === held); last = c ? { cube: c, axis: last.axis, dir: last.dir } : null; Sound.take(1); say(''); after(); }

  function wire() {
    wired = true; progress = App.store.get('progress', {}) || {};
    // The word levels were dealt anew when the walls got their reading order, so older marks on them mean nothing.
    if (App.store.get('words', 1) < 2) { for (const l of ALL) if (l.group === GROUPS.length - 1) delete progress[l.number]; App.store.set('progress', progress); App.store.set('words', 2); }
    $('add').addEventListener('click', () => setTool('add')); $('take').addEventListener('click', () => setTool('take'));
    $('undo').addEventListener('click', undo); $('slide').addEventListener('click', slide); $('hint').addEventListener('click', hint);
    $('clear').addEventListener('click', () => { if (!cubes.length) return; snap(); if (!App.calm) for (const c of cubes) gone.push({ at: place(c.x, c.y, c.z), seed: c.seed, age: 0 }); cubes = []; Sound.drop(3); say(opening); after(); });
    $('prev').addEventListener('click', () => open(level.number - 1)); $('next').addEventListener('click', () => open(level.number + 1)); $('levels').addEventListener('click', sheet);
    $('sheet').addEventListener('click', e => { if (e.target === $('sheet')) $('sheet').close(); });
  }

  root.Puzzle = {
    orbits: true, update, scene, key,
    enter() { if (!wired) wire(); if (level) { const n = level.number; open(n, true); } else open(App.store.get('level', 1), true); if (state.solved) $('say').textContent = ''; },
    leave() { $('slide').hidden = true; last = null; ghost = null; party = null; keysOn = false; },
    refresh() { marks(); dirtyAir = true; },
    looked() {}, press(ray, p) { keysOn = false; show(aim(ray, tool === 'take' || p.second)); },
    hover(ray) { show(aim(ray, tool === 'take')); },
    cancel() { if (ghost) show(null); },
    drag(dx, dy) { App.orbit(dx, dy); }, release() {},
    tap(ray, p) { act(ray, tool === 'take' || p.second); if (!p.touch && !state.solved) show(aim(ray, tool === 'take')); },
    // for checks from outside
    get level() { return level; }, get cubes() { return cubes; }, get state() { return state; }, open, aim, add, spotOnScreen: (x, y, z) => Stage.project(App.camera, place(x, y, z))
  };
})(window);
