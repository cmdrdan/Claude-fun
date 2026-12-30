/* The knot bench: what happens when you touch things. The mathematics is in
 * core.js, the rope in rope.js, the drawing in view.js, the words in words.js. */
(function () {
  'use strict';
  const Core = window.KnotCore, Ropes = window.KnotRope, Data = window.KnotData, Words = window.KnotWords, Puzzles = window.KnotPuzzles;
  const $ = (id) => document.getElementById(id);
  const gl = $('gl'), chalk = $('chalk'), ink = chalk.getContext('2d'), stage = $('stage'), spotsBox = $('spots');
  const calm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const book = Core.useTable(Data.knots);

  // ---------------------------------------------------------------- what is remembered between visits
  const store = { found: {}, solved: {} };
  try { const s = JSON.parse(localStorage.getItem('knots.v1') || '{}'); Object.assign(store.found, s.found); Object.assign(store.solved, s.solved); } catch (e) { /* works without */ }
  const save = () => { try { localStorage.setItem('knots.v1', JSON.stringify(store)); } catch (e) { /* works without */ } };
  const foundCount = () => Data.shaped.filter((n) => store.found[n]).length;
  const solvedCount = () => Puzzles.list.filter((p) => store.solved[p.key]).length;
  function tally() { for (const [e, k, n] of [['tally', foundCount(), Data.shaped.length], ['solved', solvedCount(), Puzzles.list.length]]) { $(e).textContent = k; const of = document.createElement('span'); of.className = 'of'; of.textContent = ' of ' + n; $(e).append(of); } }

  // ---------------------------------------------------------------- the view
  let view;
  try { view = new window.KnotView.View(gl, { wood: Math.min(window.innerWidth, window.innerHeight) < 600 ? 1024 : 2048 }); } catch (e) {
    try { view = new window.KnotView.PlainView(gl); } catch (e2) { // the first canvas may be spoilt by the failed try
      const c = gl.cloneNode(false); gl.replaceWith(c); view = new window.KnotView.PlainView(c);
    }
  }
  const pad = view.canvas;
  view.onrestore = () => touch();

  const DYES = [[.40, .022, .030], [.60, .355, .022], [.030, .098, .30], [.05, .27, .09], [.78, .74, .66], [.028, .03, .035], [.24, .05, .36], [.03, .33, .36], [.80, .20, .025], [.80, .22, .36], [.19, .08, .035], [.36, .50, .05]];
  const DEFAULT = { az: 0, el: 1.16 };
  const cam = view.cam; Object.assign(cam, DEFAULT);
  let W = 0, H = 0, zoom = 1, still = false; // still: the view is left alone while the rope is in hand

  // The part of the bench that nothing covers.
  function clearPart() {
    const c = $('card').getBoundingClientRect(), top = $('hem').getBoundingClientRect().height, f = { x: 0, y: top, w: W, h: H - top };
    if (c.width > W * 0.75) f.h = Math.max(120, c.top - top); else if (c.left > W - c.right) f.w = c.left; else { f.x = c.right; f.w = W - c.right; }
    return f;
  }
  /* Where the camera would like to be: far enough away for every point of the rope to
   * show in the free part of the screen. Points held up high are nearer, so they count for more. */
  function aim(X, box, k) {
    const f = clearPart(), small = Math.min(W, H) / 2, F = 3.4, s = Math.sin(goal.el), c = Math.cos(goal.el), ax = f.w * 0.44 / small, ay = f.h * 0.43 / small, edge = 1.7 * shownR * k;
    let low = Infinity, v0 = Infinity, v1 = -Infinity; for (let i = 2; i < X.length; i += 3) low = Math.min(low, X[i]);
    const at = (i) => { const y = (X[i + 1] - box.y) * k, z = (X[i + 2] - low + shownR) * k + lift; return [y * s + z * c, (y * c - z * s) / F]; };
    for (let i = 0; i < X.length; i += 3) { const v = at(i)[0]; v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const mid = (v0 + v1) / 2; let half = Math.max(4 * k, (Math.max(box.h, 3 * k) * 0.75 + 1.2 * edge) / ay, (3 * k + edge) / ax);
    for (let i = 0; i < X.length; i += 3) { const [v, d] = at(i); half = Math.max(half, (Math.abs(X[i] - box.x) * k + edge) / ax - d, (Math.abs(v - mid) + 1.2 * edge) / ay - d); }
    goal.half = half / zoom; goal.sx = (f.x + f.w / 2) / W * 2 - 1; goal.sy = 1 - (f.y + f.h / 2) / H * 2 - mid / goal.half * small / (H / 2);
  }
  const goal = { az: DEFAULT.az, el: DEFAULT.el, half: 20, sx: 0, sy: 0 };

  // ---------------------------------------------------------------- state
  let rope = null;            // KnotRope.Rope
  let place = { k: 1, x: 0, y: 0 }; // how rope measurements become bench measurements
  let lift = 0, liftTo = 0;   // how far the rope is held above the bench
  let shownR = 1;             // thickness drawn just now
  let mode = 'rest';          // rest | draw | laid | loosen | told | proof | puzzle
  let act = null;             // the one movement under way
  /* A press that comes while something is still moving is kept, and done as soon as the
   * movement ends, unless the visitor has gone somewhere else by then. */
  const waiting = [];
  function soon(f) {
    if (!act) { f(); return; } if (act.L || act.smooth) quick.on = true;
    const m = mode, p = puzzle; if (waiting.length < 6) waiting.push(() => { if (mode === m && puzzle === p && !(stroke && stroke.live)) f(); });
  }
  let hold = null;            // the piece of rope in the visitor's hand
  let id = null;              // what core.js says the rope is
  let paint = null;           // {p, per, points} colours on the rope
  let puzzle = null;          // {p, swaps, pulls, ...}
  let stroke = null, guide = null, ghost = 0;
  let pressable = false;      // crossings can be pressed
  let seen = null;            // crossings as they appear on the screen
  let moved = true, dirty = true, marks = true;
  let settling = 0;
  let ruffled = false;        // pulled about since it was last tidy

  // ---------------------------------------------------------------- the card
  function button(t, on, cls) { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = t; b.addEventListener('click', on); return b; }
  function card(o) {
    const had = $('card').contains(document.activeElement) && document.activeElement !== document.body;
    $('say').setAttribute('aria-live', o.quiet ? 'off' : 'polite');
    $('kicker').textContent = o.kicker || ''; $('kicker').hidden = !o.kicker;
    $('head').textContent = o.head || ''; $('text').textContent = o.text || '';
    thumbs.cancel($('extra'));
    $('extra').replaceChildren(...(o.extra ? [].concat(o.extra) : []));
    $('acts').replaceChildren(...(o.acts || []).map((a) => { const b = button(a.t, a.on, 'act' + (a.main ? ' main' : '')); if (a.off) b.disabled = true; if (a.id) b.id = a.id; return b; }));
    $('tools').replaceChildren(...(o.tools || []).filter(Boolean).map((a) => button(a.t, a.on, 'tool')));
    $('card').scrollTop = 0;
    if (had) { const f = $('acts').firstChild || $('tools').firstChild; if (f) f.focus({ preventScroll: true }); }
    touch();
  }
  const say = (t) => { if ($('text').textContent !== t) $('text').textContent = t; };

  // ---------------------------------------------------------------- the rope on the bench
  const pictureNow = () => rope.diagram();
  const signature = (v) => { const name = new Map(); return v.seq.map((c, k) => { if (!name.has(c)) name.set(c, name.size); return name.get(c) + (v.over[k] ? 'o' : 'u'); }).join(); };
  function refitSafe(P, n) { // the same picture with a sensible number of points
    const want = signature(Core.readRope(P));
    for (const more of [1, 1.4, 2, 3]) { const Q = Ropes.refit(P, Math.round(Ropes.pointsFor(n) * more)); if (more === 3 || signature(Core.readRope(Q)) === want) return Q; }
  }
  function putDown(r, o) { // a new rope on the bench
    o = o || {};
    rope = r; hold = null; paint = null; act = null; still = false; zoom = 1; lift = o.lift || 0; liftTo = 0;
    const b = boxOf(rope.X); place = o.place || { k: 1, x: -b.x, y: -b.y };
    shownR = rope.r; view.show = undefined; goal.az = Math.round(cam.az / (2 * Math.PI)) * 2 * Math.PI; goal.el = DEFAULT.el; settling = 0;
    if (!o.place) { aim(r.X, b, 1); cam.half = goal.half; cam.sx = goal.sx; cam.sy = goal.sy; }
    ruffled = false;
    touch();
  }
  function boxOf(X) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < X.length; i += 3) { a = Math.min(a, X[i]); b = Math.max(b, X[i]); c = Math.min(c, X[i + 1]); d = Math.max(d, X[i + 1]); } return { x: (a + b) / 2, y: (c + d) / 2, w: (b - a) / 2, h: (d - c) / 2 }; }

  // Movements. Each has step(dt) and says true while it is still going.
  const quick = { on: false };
  function begin(a) { act = a; wake(); return a; }
  function runIn(then) { // the rope runs along the chalk line
    if (calm.matches) { stroke = null; if (then) then(); return; }
    let t = 0; view.show = 0;
    begin({ step(dt) { t += dt / 0.75; view.show = Math.min(1.01, t * t * (3 - 2 * Math.min(1, t))); marks = true; if (stroke) stroke.fade = Math.max(0, 1 - t); if (t < 1) return true; view.show = undefined; stroke = null; if (then) then(); return false; } });
  }
  function runOut(then) { // and is pulled off again
    if (calm.matches || !rope) { rope = null; if (then) then(); return; }
    let t = 0; hold = null; begin({ step(dt) { t += dt / 0.32; view.show = Math.max(0, 1 - t * t); if (t < 1) return true; view.show = undefined; rope = null; if (then) then(); return false; } });
  }
  /* Let a rope that was just laid sink into place, as long as the picture stays
   * exactly the one that was drawn. */
  function settle(steps, then) {
    let good = rope.points(), want = signature(pictureNow()), left = steps, debt = 0;
    rope.plump = 0.8;
    begin({ step(dt) {
      debt = Math.min(12, debt + dt * 110);
      while (debt >= 1 && left > 0) {
        debt--; left--; const m = rope.handle(null, 0);
        if (left % 4 === 0) { if (signature(pictureNow()) === want) good = rope.points(); else { rope.set(good); left = 0; } }
        if (m < 0.004) left = 0;
      }
      if (left > 0) return true;
      if (signature(pictureNow()) !== want) rope.set(good);
      rope.plump = 1; if (then) then(); return false;
    } });
  }
  function loosen(target, then, o) {
    const L = new Ropes.Loosener(rope, target, o); if (o && o.flat) { L.phase = 'settle'; L.ceiling = rope.height(); }
    let debt = 0, count = 0; quick.on = false; still = false; hold = null;
    begin({ L, step(dt) {
      debt = Math.min(quick.on ? 200 : 16, debt + dt * (quick.on ? 2400 : 150));
      const t0 = performance.now(), budget = quick.on || calm.matches ? 70 : 11;
      while (debt >= 1 && (count === 0 || performance.now() - t0 < budget)) {
        debt--; count++; const was = L.phase; L.tick();
        if (L.phase === 'settle' && was === 'turn') { const c = L.side.crossings; rope.r = Ropes.radiusFor(c); rope.set(Ropes.refit(rope.points(), Ropes.pointsFor(c))); }
        if (L.phase === 'done' || L.phase === 'stuck') break;
      }
      if (performance.now() - t0 >= budget) debt = 0;
      liftTo = L.phase === 'shake' || L.phase === 'turn' ? 3.5 : 0;
      count = 1;
      if (L.phase !== 'done' && L.phase !== 'stuck') return true;
      liftTo = 0; if (then) then(L.phase === 'done'); return false;
    } });
  }
  function smooth(target, then) { // for a rope with nothing left to undo
    const S = new Ropes.Smoother(rope, target); let debt = 0; quick.on = false; still = false; hold = null;
    begin({ smooth: true, step(dt) {
      debt = Math.min(quick.on ? 200 : 16, debt + dt * (quick.on ? 2400 : 130)); const t0 = performance.now(), budget = quick.on || calm.matches ? 70 : 11;
      while (debt >= 1) { debt--; if (!S.tick()) { if (then) then(); return false; } if (performance.now() - t0 > budget) debt = 0; }
      return true;
    } });
  }
  function turnOver(then) {
    let t = 0; liftTo = 4; still = false; hold = null;
    const T = calm.matches ? 0.01 : 1.1, f = (x) => x * x * (3 - 2 * x);
    begin({ step(dt) { const u = f(Math.min(1, t)); t += dt / T; const w = f(Math.min(1, t)); rope.rotate([1, 0, 0], Math.PI * (w - u)); if (paint && !puzzle) repaint(); if (t > 0.75) liftTo = 0; if (t < 1) return true; liftTo = 0; const r = rope; let low = Infinity; for (let i = 2; i < r.X.length; i += 3) low = Math.min(low, r.X[i]); for (let i = 2; i < r.X.length; i += 3) r.X[i] -= low; if (then) then(); return false; } });
  }
  function swap(list, then) {
    const n = pictureNow().n, s = Ropes.restack(rope.points(), list, rope.r * 0.8); let t = 0;
    const after = () => { rope.set(refitSafe(s.to, n)); id = null; settle(10, then); };
    if (calm.matches) { after(); return; }
    const other = new Ropes.Rope(s.from, rope.r); begin({ swap: other, step(dt) {
      t = Math.min(1, t + dt / 0.38); const e = t * t * (3 - 2 * t);
      for (let i = 0; i < s.from.length; i++) for (let q = 0; q < 3; q++) other.X[3 * i + q] = s.from[i][q] + e * (s.to[i][q] - s.from[i][q]);
      if (t < 1) return true; after(); return true;
    } });
  }

  // ---------------------------------------------------------------- paint
  function dress(p) { // paint the rope by the rule
    const v = pictureNow(), per = Core.painting(v, p); if (!per) { paint = null; return false; }
    const st = Core.stretches(v), points = []; for (let i = 0; i < rope.n; i++) points.push(per[Core.stretchAt(v, st, i)]);
    paint = { p, per, points, v, st }; touch(); return true;
  }
  function repaint() {
    const v = pictureNow(), f = Core.followPaint(v, paint.p, paint.points);
    paint.per = f.per; paint.points = f.points; paint.v = v; paint.st = Core.stretches(v);
  }
  function dyeing() {
    if (!paint) return null;
    const { v, st, per } = paint; if (!v.n) { const c = DYES[per[0] % DYES.length]; return () => [c[0], c[1], c[2], 1]; }
    return (k, w) => { const h = per[Core.stretchAt(v, st, w)]; if (h < 0) return null; const c = DYES[h % DYES.length]; return [c[0], c[1], c[2], 1]; };
  }

  // ---------------------------------------------------------------- frames
  let raf = 0, last = 0, slow = 0, grain = 1, sharpen = 0, drawnW = 0;
  function wake() { if (!raf && !document.hidden) { raf = requestAnimationFrame(frame); } }
  function touch() { dirty = true; marks = true; moved = true; wake(); }
  function size() {
    W = stage.clientWidth || window.innerWidth; H = stage.clientHeight || window.innerHeight;
    const d = Math.min(2, window.devicePixelRatio || 1); chalk.width = Math.round(W * d); chalk.height = Math.round(H * d); drawnW = 0; touch();
  }
  const ease = (a, b, dt, speed) => (calm.matches ? b : a + (b - a) * (1 - Math.exp(-dt * speed)));
  let beat = 0;
  function frame(now) {
    raf = 0;
    const gapMs = last ? now - last : 16, dt = Math.min(0.1, Math.max(0.001, gapMs / 1000)); last = now;
    let busy = false;
    if (act) { const a = act; if (a.step(dt)) busy = true; else if (act === a) act = null; while (!act && waiting.length) waiting.shift()(); if (act) busy = true; moved = true; }
    if (hold && hold.on) { carry(dt); busy = true; moved = true; } else if (settling > 0 && rope && !act) {
      const k = Math.min(settling, Math.max(1, Math.round(dt * 160))); let m = 0;
      for (let i = 0; i < k; i++) m = rope.handle(null, 0);
      settling -= k; if (m < 0.003) settling = 0; if (paint && !(puzzle && puzzle.p.kind === 'paint')) repaint(); busy = true; moved = true;
      if (settling <= 0) { settling = 0; released(); }
    }
    if (rope && !still && !stroke) {
      const X = act && act.swap ? act.swap.X : rope.X, b = boxOf(X), k = place.k;
      const k2 = Math.exp(ease(Math.log(k), 0, dt, 3)); const gx = -b.x * k2, gy = -b.y * k2;
      // keep the middle of the rope steady on screen while its scale changes
      place.x += b.x * k - b.x * k2; place.y += b.y * k - b.y * k2; place.k = k2;
      const mx = gx - place.x, my = gy - place.y; place.x = ease(place.x, gx, dt, 5); place.y = ease(place.y, gy, dt, 5);
      aim(X, b, k2);
      if (Math.abs(k2 - 1) > 0.002 || Math.hypot(mx, my) > 0.02) busy = true;
    } else if (mode === 'draw') { const f = clearPart(); goal.half = Math.min(W, H) / 2 / (Math.min(f.w, f.h) * 0.5 / 19); goal.sx = (f.x + f.w / 2) / W * 2 - 1; goal.sy = 1 - (f.y + f.h / 2) / H * 2; }
    if (!(stroke && stroke.live)) {
      let d = 0; for (const q of ['az', 'el', 'sx', 'sy']) { const g = goal[q]; if (still && q[0] === 's') continue; d = Math.max(d, Math.abs(g - cam[q])); cam[q] = ease(cam[q], g, dt, q[0] === 's' ? 6 : 9); }
      if (!still) { d = Math.max(d, Math.abs(Math.log(goal.half / cam.half))); cam.half = Math.exp(ease(Math.log(cam.half), Math.log(goal.half), dt, 5)); }
      if (d > 0.0015) busy = true;
    }
    if (Math.abs(lift - liftTo) > 0.01) { lift = ease(lift, liftTo, dt, 4); busy = true; } else lift = liftTo;
    if (rope) { const want = act && act.L ? Math.min(Ropes.radiusFor(pictureCount(now)), 1.1) : rope.r; if (Math.abs(want - shownR) > 0.002) { shownR = ease(shownR, want, dt, 4); busy = true; } else shownR = want; }
    // Drop the sharpness a little if the machine cannot keep up while things move.
    if (busy && gapMs < 400) { slow = slow * 0.9 + gapMs * 0.1; if (slow > 27 && grain > 0.5) { grain = Math.max(0.5, grain - 0.17); slow = 16; } }
    // With less motion asked for, or when skipping ahead, most of the way there is not shown.
    const working = act && (act.L || act.smooth), hush = working && !dirty && (calm.matches || (quick.on && ++beat % 4));
    if ((busy || dirty) && !hush) { paintRope(busy); dirty = false; marks = true; }
    if (marks || (mode === 'draw' && !stroke)) { drawChalk(now); marks = false; }
    if (busy || (mode === 'draw' && !stroke && !calm.matches)) wake(); else last = 0;
    if (busy && grain < 1 && !view.plain) { clearTimeout(sharpen); sharpen = setTimeout(() => { if (!act && !hold) { dirty = true; wake(); } }, 160); }
    if (!busy) placeSpots();
  }
  let countAt = 0, countIs = 3;
  function pictureCount(now) { if (now - countAt > 120) { countAt = now; countIs = pictureNow().n; if (act && act.L && act.tell) act.tell(countIs); } return countIs; }

  let radii = new Float64Array(0), shape = [], low = 0;
  function onBench(R) { // the rope in bench measurements
    const X = R.X, n = R.n, k = place.k; low = Infinity; for (let i = 2; i < 3 * n; i += 3) low = Math.min(low, X[i]);
    const out = new Array(n); for (let i = 0; i < n; i++) out[i] = [X[3 * i] * k + place.x, X[3 * i + 1] * k + place.y, (X[3 * i + 2] - low + shownR) * k + lift];
    return out;
  }
  function paintRope(busy) {
    const d = Math.min(2, window.devicePixelRatio || 1), scale = busy && !view.plain ? grain : 1, w = Math.round(W * d), h = Math.round(H * d);
    if (pad.width !== w || pad.height !== h) { pad.width = w; pad.height = h; }
    if (!rope) { view.draw(Object.assign({ w, h, scale, cssW: W, cssH: H, rope: false }, view.box ? {} : (view.setRope([[0, 0, 0], [1, 0, 0], [0, 1, 0]], [0.1, 0.1, 0.1], 1), {}))); seen = null; return; }
    const R = act && act.swap ? act.swap : rope, n = R.n;
    shape = onBench(R);
    const gap = R.clearance(2.2 * shownR), want = new Float64Array(n), least = act && act.swap ? 0.34 : 0.1;
    for (let i = 0; i < n; i++) want[i] = Math.max(least * shownR, Math.min(shownR, 0.485 * Math.min(gap[i], gap[(i + 1) % n], gap[(i + n - 1) % n])));
    if (radii.length !== n) radii = new Float64Array(n);
    for (let i = 0; i < n; i++) radii[i] = place.k * Math.min(want[i], (want[(i + n - 2) % n] + want[(i + n - 1) % n] + want[i] + want[(i + 1) % n] + want[(i + 2) % n]) / 5);
    view.setRope(shape, radii, window.KnotView.lay(shownR), act && act.swap ? null : dyeing());
    view.draw({ w, h, scale, cssW: W, cssH: H });
    if (moved || !seen) { seen = { v: act && act.swap ? null : pictureNow() }; moved = false; }
    const v = seen.v; seen.at = v ? v.X.map((x, c) => { const i = v.top[c] ? x.i : x.j, u = v.top[c] ? x.u : x.v, a = shape[i], b = shape[(i + 1) % n]; return view.project([a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1]), a[2] + u * (b[2] - a[2])], W, H); }) : [];
  }

  // ---------------------------------------------------------------- chalk
  let chalkFill = null;
  function chalky() { // strokes with a dusty grain
    if (chalkFill) return chalkFill;
    const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'), im = g.createImageData(96, 96), r = Core.rng(9);
    for (let i = 0; i < 96 * 96; i++) { im.data[4 * i] = 252; im.data[4 * i + 1] = 253; im.data[4 * i + 2] = 250; im.data[4 * i + 3] = r() < 0.14 ? 70 : 205 + 50 * r(); }
    g.putImageData(im, 0, 0); return (chalkFill = ink.createPattern(c, 'repeat'));
  }
  function line(pts, wide, close) { ink.lineWidth = wide; ink.lineJoin = ink.lineCap = 'round'; ink.beginPath(); pts.forEach((p, i) => (i ? ink.lineTo(p[0], p[1]) : ink.moveTo(p[0], p[1]))); if (close) ink.closePath(); ink.stroke(); }
  const EXAMPLE = (() => { const p = []; for (let i = 0; i <= 160; i++) { const t = i / 160 * 2 * Math.PI + 0.5; p.push([Math.sin(t) + 2 * Math.sin(2 * t), Math.cos(t) - 2 * Math.cos(2 * t)]); } return p; })();
  function drawChalk(now) {
    const d = chalk.width / W; ink.setTransform(d, 0, 0, d, 0, 0); ink.clearRect(0, 0, W, H); ink.strokeStyle = chalky(); ink.fillStyle = '#fff'; ink.globalAlpha = 1;
    if (mode === 'draw' && view.PV) {
      if (guide) { // the outline of the knot to trace
        ink.globalAlpha = 0.8; for (const run of guide) line(run.map((p) => view.project([p[0], p[1], 0], W, H)), 3.5);
        ink.globalAlpha = 1;
      } else if (!stroke) { // someone else's finger, showing how
        const f = clearPart(), s = Math.min(f.w, f.h) * 0.115, at = (p) => [f.x + f.w / 2 + p[0] * s, f.y + f.h / 2 + p[1] * s];
        ghost += Math.min(50, now - (drawChalk.t || now)); drawChalk.t = now;
        const u = calm.matches ? 1 : (ghost / 3600) % 1.45, end = Math.max(1, Math.min(160, Math.round(u * 160)));
        ink.globalAlpha = calm.matches ? 0.5 : 0.55 * Math.min(1, (1.45 - u) * 5); line(EXAMPLE.slice(0, end + 1).map(at), 4);
        if (end < 160) { const p = at(EXAMPLE[end]); ink.globalAlpha = 0.95; ink.beginPath(); ink.arc(p[0], p[1], 8, 0, 7); ink.fill(); }
        ink.globalAlpha = 1;
      }
    }
    if (stroke) {
      ink.globalAlpha = stroke.fade === undefined ? 1 : stroke.fade; const q = stroke.pts;
      ink.shadowColor = 'rgba(20,20,20,.45)'; ink.shadowBlur = 3; line(q, 5); ink.shadowBlur = 0;
      if (stroke.live) { ink.lineWidth = 2; ink.beginPath(); ink.arc(q[0][0], q[0][1], 13, 0, 7); ink.stroke(); }
      ink.globalAlpha = 1;
    }
    if (rope && seen && seen.at && !act) {
      const many = seen.at.length > 24;
      if (pressable) seen.at.forEach((p, c) => { const on = c === hover; ink.shadowColor = 'rgba(15,15,15,.7)'; ink.shadowBlur = 4; ink.strokeStyle = '#fff'; ink.lineWidth = on ? 4 : 2.2; ink.beginPath(); ink.arc(p[0], p[1], (many ? 9 : 15) + (on ? 3 : 0), 0, 7); ink.stroke(); ink.shadowBlur = 0; });
      if (puzzle && puzzle.p.kind === 'paint' && paint) checkMarks();
      else if (paint && paint.p > 3) hours();
    }
  }
  function hours() { // the number given to each stretch
    const { v, per, st } = paint, n = rope.n, big = Math.max(17, Math.min(24, W / 26));
    ink.font = '700 ' + big + 'px Overlock, sans-serif'; ink.textAlign = 'center'; ink.textBaseline = 'middle'; ink.lineJoin = 'round';
    for (let a = 0; a < st.count; a++) {
      const from = v.s[v.seq.findIndex((c, k) => !v.over[k] && st.at[k] === a)]; let to = v.s[v.seq.findIndex((c, k) => !v.over[k] && st.at[k] === (a + 1) % st.count)]; if (to <= from) to += n;
      let best = null; // the place on the stretch farthest from any crossing
      for (let u = 0.12; u <= 0.88; u += 0.04) { const i = Math.floor(from + u * (to - from)) % n, p = view.project(shape[i], W, H), far = Math.min(...seen.at.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1]))) - Math.abs(u - 0.5) * 6; if (!best || far > best.far) best = { p, far }; }
      ink.lineWidth = 6; ink.strokeStyle = 'rgba(20,20,20,.85)'; ink.strokeText(per[a], best.p[0], best.p[1]); ink.fillStyle = '#fff'; ink.fillText(per[a], best.p[0], best.p[1]);
    }
  }
  function checkMarks() { // is the rule kept at each crossing?
    const { per, st } = paint;
    seen.at.forEach((p, c) => {
      const x = st.cross[c], h = [per[x.top], per[x.into], per[x.out]]; if (h.some((k) => k < 0)) return;
      const ok = (2 * h[0] - h[1] - h[2]) % 3 === 0; ink.beginPath(); ink.arc(p[0], p[1], 12, 0, 7); ink.fillStyle = ok ? '#fff' : '#1d2225'; ink.fill(); ink.lineWidth = 3; ink.lineCap = ink.lineJoin = 'round'; ink.strokeStyle = ok ? '#1d2225' : '#fff'; ink.beginPath();
      if (ok) { ink.moveTo(p[0] - 5, p[1]); ink.lineTo(p[0] - 1.5, p[1] + 4); ink.lineTo(p[0] + 5, p[1] - 4); } else { ink.moveTo(p[0] - 4, p[1] - 4); ink.lineTo(p[0] + 4, p[1] + 4); ink.moveTo(p[0] + 4, p[1] - 4); ink.lineTo(p[0] - 4, p[1] + 4); } ink.stroke();
    });
  }
  // Real buttons over the crossings (or stretches), for the keyboard and for screen readers.
  let spotKey = '';
  function placeSpots() {
    const kind = pressable ? 'c' : puzzle && puzzle.p.kind === 'paint' && !puzzle.won && paint ? 's' : '';
    let list = [];
    if (kind === 'c' && seen && seen.at) list = seen.at.map((p, c) => ({ p, say: 'Swap crossing ' + (c + 1) + ' of ' + seen.at.length, on: () => pressCrossing(c) }));
    else if (kind === 's' && seen && seen.at) for (let a = 0; a < paint.st.count; a++) { const k = paint.v.seq.findIndex((c, q) => !paint.v.over[q] && paint.st.at[q] === a), q = paint.v.seq.findIndex((c, j) => !paint.v.over[j] && paint.st.at[j] === (a + 1) % paint.st.count); let u = paint.v.s[k], w = paint.v.s[q]; if (w <= u) w += rope.n; const i = Math.floor((u + w) / 2) % rope.n; list.push({ p: view.project(shape[i], W, H), say: 'Stretch ' + (a + 1) + ', ' + (paint.per[a] < 0 ? 'not painted' : ['red', 'yellow', 'blue'][paint.per[a]]), on: () => pressStretch(a) }); }
    const key = kind + list.length; if (key !== spotKey) { spotKey = key; spotsBox.replaceChildren(...list.map((s, i) => { const b = button('', () => { const now = spotsBox.children[i]; if (now && now.act) now.act(); }, ''); return b; })); }
    list.forEach((s, i) => { const b = spotsBox.children[i]; b.style.left = s.p[0] + 'px'; b.style.top = s.p[1] + 'px'; b.setAttribute('aria-label', s.say); b.act = s.on; });
  }

  // ---------------------------------------------------------------- hands
  const fingers = new Map(); let hover = -1, grip = null, pinch = null;
  function nearRope(x, y, reach) { // the piece of rope under the finger; the top one if several
    if (!rope || !shape.length || shape.length !== rope.n) return null;
    let best = null;
    for (let i = 0; i < shape.length; i++) { const p = view.project(shape[i], W, H), d = Math.hypot(p[0] - x, p[1] - y); if (d > reach) continue; const s = d - Math.min(8, shape[i][2] * 1.5); if (!best || s < best.s) best = { i, d, s }; }
    return best;
  }
  function nearCrossing(x, y, reach) { if (!pressable || !seen || !seen.at || act) return -1; let b = -1, m = reach; seen.at.forEach((p, c) => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < m) { m = d; b = c; } }); return b; }
  const canPull = () => rope && !act && mode !== 'draw' && mode !== 'loosen' && !(puzzle && (puzzle.p.kind === 'paint' || puzzle.p.kind === 'pick'));
  const local = (e) => { const r = pad.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

  pad.addEventListener('pointerdown', (e) => {
    if (e.button) return; e.preventDefault(); pad.focus({ preventScroll: true, focusVisible: false });
    const [x, y] = local(e), wide = e.pointerType === 'touch' ? 30 : 18; fingers.set(e.pointerId, [x, y]);
    try { pad.setPointerCapture(e.pointerId); } catch (err) { /* a pointer that is already gone */ }
    if (mode === 'draw') { if (!stroke) { stroke = { who: e.pointerId, pts: [[x, y]], live: true }; marks = true; wake(); } return; }
    if (fingers.size === 2) { grip = null; drop(); const [a, b] = [...fingers.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), zoom, half: goal.half, a: Math.atan2(b[1] - a[1], b[0] - a[0]), az: goal.az }; return; }
    if (fingers.size > 2) return;
    grip = { who: e.pointerId, x, y, x0: x, y0: y, c: nearCrossing(x, y, e.pointerType === 'touch' ? 28 : 22), at: canPull() || (puzzle && puzzle.p.kind === 'paint') ? nearRope(x, y, wide) : null, far: 0, az: goal.az, el: goal.el };
  });
  pad.addEventListener('pointermove', (e) => {
    const [x, y] = local(e);
    if (stroke && stroke.live) { if (e.pointerId !== stroke.who) return; const more = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const q of more.length ? more : [e]) stroke.pts.push(local(q)); marks = true; wake(); return; }
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [x, y]);
    if (pinch && fingers.size === 2) { const [a, b] = [...fingers.values()], s = Math.max(0.4, Math.min(3, pinch.zoom * Math.hypot(a[0] - b[0], a[1] - b[1]) / Math.max(20, pinch.d))); setZoom(s); goal.az = pinch.az + turnBy(Math.atan2(b[1] - a[1], b[0] - a[0]) - pinch.a); touchView(); return; }
    if (!grip || e.pointerId !== grip.who) {
      if (e.pointerType === 'mouse' && !e.buttons && mode !== 'draw') { const c = nearCrossing(x, y, 22), on = c >= 0 || ((canPull() || (puzzle && puzzle.p.kind === 'paint')) && nearRope(x, y, 16)); pad.classList.toggle('onrope', !!on); if (c !== hover) { hover = c; marks = true; wake(); } }
      return;
    }
    grip.far = Math.max(grip.far, Math.hypot(x - grip.x0, y - grip.y0)); grip.x = x; grip.y = y;
    if (grip.far < 6) return;
    if (grip.at && canPull() && !hold) {
      const p = shape[grip.at.i], q = view.project(p, W, H); hold = { on: true, i: grip.at.i, dx: q[0] - grip.x0, dy: q[1] - grip.y0, t: 0 }; still = true; settling = 0; pad.classList.add('pulling');
    }
    if (hold) { wake(); return; }
    if (!grip.at || !canPull()) { goal.az = grip.az - (x - grip.x0) * 0.008; goal.el = Math.max(0.5, Math.min(1.5, grip.el + (y - grip.y0) * 0.006)); touchView(); }
  });
  const turnBy = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function touchView() { still = false; dirty = true; wake(); }
  function setZoom(z) { zoom = Math.max(0.5, Math.min(3, z)); still = false; touchView(); }
  function carry(dt) {
    const x = grip.x + hold.dx, y = grip.y + hold.dy, up = 4.5 * rope.r, z = (up + shownR) * place.k, g = view.ground(x, y, W, H, z);
    const to = { i: hold.i, x: (g[0] - place.x) / place.k, y: (g[1] - place.y) / place.k, z: low + up };
    const t0 = performance.now(); for (let k = Math.max(1, Math.round(dt * 170)); k > 0; k--) { rope.handle(to, 0); if (performance.now() - t0 > 11) break; }
    hold.t += dt; if (paint) repaint();
  }
  function drop() { if (!hold) return; hold = null; ruffled = true; pad.classList.remove('pulling'); settling = 70; if (puzzle && puzzle.p.kind === 'pull' && !puzzle.won) { puzzle.pulls++; } wake(); }
  function released() {
    const b = boxOf(rope.X), f = clearPart(), a = view.project([b.x * place.k - b.w * place.k + place.x, b.y * place.k + b.h * place.k + place.y, 0], W, H), c = view.project([b.x * place.k + b.w * place.k + place.x, b.y * place.k - b.h * place.k + place.y, 0], W, H);
    if (Math.min(a[0], c[0]) < f.x + 8 || Math.max(a[0], c[0]) > f.x + f.w - 8 || Math.min(a[1], c[1]) < f.y + 8 || Math.max(a[1], c[1]) > f.y + f.h - 8) still = false;
    if (puzzle && puzzle.p.kind === 'pull') pulled(); else if (mode === 'laid') laidCard(); else if (mode === 'told') told(id, { again: true });
  }
  function up(e) {
    fingers.delete(e.pointerId); if (pinch && fingers.size < 2) { pinch = null; grip = null; return; }
    if (stroke && stroke.live && e.pointerId === stroke.who) { stroke.live = false; if (e.type === 'pointercancel') { stroke = null; marks = true; wake(); } else finishStroke(); return; }
    if (!grip || e.pointerId !== grip.who) return; const g = grip; grip = null;
    if (hold) { drop(); return; }
    if (g.far < 6 && e.type !== 'pointercancel') { if (g.c >= 0) pressCrossing(g.c); else if (act && !act.L && !act.smooth && (mode === 'laid' || (puzzle && puzzle.p.kind === 'swap' && !puzzle.won))) { const q = view.ground(g.x0, g.y0, W, H, 0), a = (q[0] - place.x) / place.k, b = (q[1] - place.y) / place.k; soon(() => { const z = view.project([a * place.k + place.x, b * place.k + place.y, 0], W, H), c = nearCrossing(z[0], z[1], 30); if (c >= 0) pressCrossing(c); }); } else if (g.at && puzzle && puzzle.p.kind === 'paint' && paint && !puzzle.won) pressStretch(paint.st.count > 1 ? Core.stretchAt(paint.v, paint.st, g.at.i) : 0); }
  }
  pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
  pad.addEventListener('wheel', (e) => { if (mode === 'draw') return; e.preventDefault(); setZoom(zoom * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0016))); }, { passive: false });
  pad.addEventListener('keydown', (e) => {
    const k = e.key; if (mode === 'draw') { if (k === 'Escape') leaveDrawing(); return; }
    if (k === 'ArrowLeft') goal.az -= 0.2; else if (k === 'ArrowRight') goal.az += 0.2; else if (k === 'ArrowUp') goal.el = Math.min(1.5, goal.el + 0.12); else if (k === 'ArrowDown') goal.el = Math.max(0.5, goal.el - 0.12); else if (k === '+' || k === '=') zoom = Math.min(3, zoom * 1.15); else if (k === '-') zoom = Math.max(0.5, zoom / 1.15); else return;
    e.preventDefault(); touchView();
  });

  // ---------------------------------------------------------------- drawing a rope
  let backTo = null;
  function startDrawing(o) {
    o = o || {}; const old = rope; mode = 'draw'; pressable = false; stroke = null; id = null; ghost = 0; guide = null; settling = 0; hold = null; document.body.classList.add('drawing'); placeSpots();
    if (!puzzle && old) backTo = { points: old.points(), r: old.r };
    const ready = () => { if (o.trace) guide = outline(o.trace); goal.az = 0; cam.az = turnBy(cam.az); goal.el = 1.5; still = false; zoom = 1; touch(); };
    const n = o.trace && +o.trace.split('_')[0];
    const p = puzzle && puzzle.p;
    card(p ? { kicker: puzzleName(), head: p.name, text: o.say || p.ask, tools: [{ t: 'Hint', on: hint }, { t: 'Show me', on: () => soon(showMe) }, { t: 'Leave', on: leavePuzzle }] }
      : { head: o.head || (o.trace ? 'Trace knot ' + Words.symbol(o.trace) : 'Draw a loop that crosses itself'), text: o.say || (o.trace ? 'Follow the chalk with one line. Do not worry about the gaps, where the line dives underneath: you can swap those afterwards.' : 'One line, any shape you like. Cross over it as often as you want, and finish near where you began.'),
        acts: [{ t: 'Draw one for me', on: () => soon(surprise) }], tools: [{ t: 'Go back', on: leaveDrawing }] });
    if (old) runOut(ready); else ready();
    return n;
  }
  function outline(name) { // the relaxed shape, drawn flat with gaps where it dives
    const P = Data.shape(name), v = Core.readRope(P), n = P.length, b = boxOf(Float64Array.from(P.flat())), s = 15 / Math.max(b.w, b.h), runs = []; let run = [];
    const under = v.s.filter((x, k) => !v.over[k]);
    const at = (w) => { const i = Math.floor(w) % n, u = w - Math.floor(w), a = P[i], c = P[(i + 1) % n]; return [(a[0] + u * (c[0] - a[0]) - b.x) * s, (a[1] + u * (c[1] - a[1]) - b.y) * s]; };
    const first = under.length ? under[0] : 0;
    for (let q = 0; q <= n * 4; q++) { const w = first + q / 4, m = w % n; if (under.some((x) => { const d = Math.abs(x - m); return Math.min(d, n - d) < 0.95; })) { if (run.length > 1) runs.push(run); run = []; } else run.push(at(w)); }
    if (run.length > 1) runs.push(run); return runs;
  }
  function leaveDrawing() { document.body.classList.remove('drawing'); stroke = null; guide = null; act = null; if (puzzle) { leavePuzzle(); return; } if (backTo) { putDown(new Ropes.Rope(backTo.points, backTo.r)); } else opening(); mode = 'rest'; id = Core.identify(Core.fromVisits(pictureNow())); told(id, { again: true }); }
  function finishStroke() {
    const raw = stroke.pts; let L = 0; for (let i = 1; i < raw.length; i++) L += Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]);
    if (L < 90) { stroke = null; marks = true; wake(); return; }
    lay(raw);
  }
  function lay(raw, topOf) { // from chalk to rope
    const read = Core.readStroke(raw);
    if (!read || read.pts.length < 6) { stroke = null; marks = true; wake(); return; }
    if (read.X.length > Core.MAX_CROSSINGS) { stroke = null; say('That crosses itself ' + read.X.length + ' times, which is more than I can work out. Up to ' + Core.MAX_CROSSINGS + ' is fine. Try a smaller tangle.'); marks = true; wake(); return; }
    const flat = read.pts.map((p) => view.ground(p[0], -p[1], W, H, 0)); let L = 0; flat.forEach((p, i) => { const q = flat[(i + 1) % flat.length]; L += Math.hypot(p[0] - q[0], p[1] - q[1]); });
    const top = topOf ? topOf(read) : read.top; let r;
    try { r = Ropes.ropeFrom({ pts: flat, X: read.X }, top); } catch (e) { stroke = null; say('I lost track of that line. Please draw it again.'); marks = true; wake(); return; }
    document.body.classList.remove('drawing'); guide = null; if (stroke) stroke.live = false; else stroke = { pts: raw };
    const was = puzzle; putDown(r, { place: { k: L / Ropes.LENGTH, x: 0, y: 0 } }); puzzle = was; mode = 'laid'; lastRead = read;
    laidCard(true); runIn(() => settle(60, () => { pressable = true; laidCard(); }));
  }
  let lastRead = null;
  function laidCard(first) {
    const n = pictureNow().n, p = puzzle && puzzle.p;
    if (!n) { pressable = false; card({ kicker: p ? puzzleName() : '', head: 'A plain ring already', text: 'The rope never crosses itself. Draw a line that crosses over itself a few times and it gets interesting.', acts: [{ t: 'Draw again', main: true, on: () => startDrawing() }], tools: p ? [{ t: 'Leave', on: leavePuzzle }] : [] }); return; }
    card({ kicker: p ? puzzleName() : '', head: Words.cap(Words.plural(n, 'crossing')), text: (laidCard.tossed ? 'A coin decided which strand lies on top.' : 'I laid the rope over, under, over, under.') + (n === 1 ? ' Press the crossing to swap which strand is on top.' : ' Press any crossing to swap which strand is on top.'),
      acts: [{ t: 'Is it knotted?', main: true, on: judge }, { t: 'Draw again', on: () => startDrawing() }],
      tools: [{ t: 'Toss a coin for each crossing', on: () => soon(toss) }, p && { t: 'Leave', on: leavePuzzle }] });
    if (first) laidCard.tossed = false;
  }
  let lucky = 1;
  function toss() { if (act || !rope) return; const r = Core.rng(lucky++ * 7919 + Math.floor(performance.now())), n = pictureNow().n, list = []; for (let c = 0; c < n; c++) if (r() < 0.5) list.push(c); pressable = true; laidCard.tossed = true; if (list.length) swap(list, () => laidCard()); else laidCard(); }
  function pressCrossing(c) {
    if (act) { soon(() => pressCrossing(c)); return; } if (!pressable) return; const p = puzzle;
    if (p && p.p.kind === 'swap') { if (p.swaps >= p.p.limit) return; p.swaps++; swap([c], swapped); return; }
    swap([c], () => { if (mode === 'laid') laidCard(); });
  }
  // A tangle drawn by the page.
  let lately = [];
  function surprise() {
    if (act) return; const r = Core.rng(Math.floor(performance.now() * 7) + lucky++ * 101), f = clearPart();
    let seed; do seed = Puzzles.loops[Math.floor(r() * Puzzles.loops.length)]; while (lately.includes(seed)); lately = [seed, ...lately].slice(0, 12);
    let o = Puzzles.loop(Core, seed, r() * 2 * Math.PI, r() < 0.5);
    const xs = o.map((p) => p[0]), ys = o.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, s = Math.min(f.w / w, f.h / h) * 0.8;
    o = o.map((p) => [f.x + f.w / 2 + (p[0] - x0 - w / 2) * s, f.y + f.h / 2 + (p[1] - y0 - h / 2) * s]);
    const toRing = r() < 0.4; stroke = { pts: o.concat([o[0]]) };
    lay(o, (rd) => { let top = rd.top; const from = performance.now(); if (toRing) for (let q = 0; q < 40 && performance.now() - from < 50; q++) { const t = rd.top.map(() => (r() < 0.5 ? 1 : 0)); if (Core.identify(Core.diagramOf(rd, t)).status === 'ring') { top = t; laidCard.tossed = true; break; } } return top; });
  }

  // ---------------------------------------------------------------- the question and the answer
  function judge() {
    if (act && !act.L) act = null; if (!rope) return;
    mode = 'loosen'; pressable = false; hover = -1; placeSpots(); paint = null; settling = 0;
    const n = pictureNow().n;
    card({ quiet: true, kicker: puzzle ? puzzleName() : '', head: 'Loosening it', text: 'It crosses itself ' + times(n) + '. No strand ever passes through another.', tools: [{ t: 'Skip ahead', on: () => { quick.on = true; } }] });
    setTimeout(() => {
      if (mode !== 'loosen' || !rope) return;
      id = Core.identify(Core.fromVisits(pictureNow()));
      if (id.status === 'toobig') { mode = 'told'; told(id); return; }
      if (id.n > 10 && id.n === id.start) { say('It has ' + Words.plural(id.n, 'crossing') + ', and I can find none to undo.'); smooth(id.n, () => finished()); return; }
      const big = id.n > 10; loosen(id.n, (ok) => (ok ? finished() : stuck(big)), { patience: big ? 160 : 700 });
      act.tell = (c) => say('Seen from above it now crosses itself ' + times(c) + '. No strand ever passes through another.');
    }, 40);
  }
  const times = (n) => (n === 0 ? 'nowhere' : n === 1 ? 'once' : n === 2 ? 'twice' : Words.count(n) + ' times');
  function finished(note) {
    // Still undecided between a few? The tidy rope is a new picture, so look once more.
    if (id.status === 'shared') { const now = Core.identify(Core.fromVisits(pictureNow())), mine = id.options.map(Core.partsKey); if (now.status === 'named' && mine.includes(Core.partsKey(now.options[0]))) id = now; }
    mode = 'told'; told(id, { note, fresh: true });
  }
  function stuck(big) { const how = big ? 'big' : 'by hand'; // pulling alone was not enough: follow the moves on paper instead
    if (!id.d.n) { const R = []; for (let i = 0; i < 120; i++) { const t = i / 120 * 2 * Math.PI; R.push([15.9 * Math.cos(t), 15.9 * Math.sin(t), 1]); } runOut(() => { putDown(new Ropes.Rope(R, 1), {}); runIn(() => finished(how)); }); return; }
    const g = Ropes.drawDiagram(id.d); runOut(() => { putDown(Ropes.ropeFrom(g, g.top), {}); runIn(() => smooth(id.n, () => finished(how))); });
  }
  const BY_HAND = {
    'by hand': ' Pulling alone got stuck, so I finished on paper, one lifted strand at a time, and laid the rope out afresh.',
    big: ' A tangle this size will not shake itself tidy, so I finished on paper, one lifted strand at a time, and laid the rope out afresh.'
  };
  function told(x, o) {
    o = o || {}; id = x; mode = 'told'; pressable = false; let kicker = '';
    if (o.fresh) {
      if (x.status === 'named' && x.options[0].length === 1) { const n = x.options[0][0].name; if (Data.shaped.includes(n) && !store.found[n]) { store.found[n] = 1; save(); tally(); kicker = 'New in your drawer'; } }
      told.note = o.note; told.first = false;
    } else if (!o.again) told.note = null;
    if (puzzle && puzzle.p.kind === 'draw') { drawJudged(x); return; }
    const proof = Words.proofFor(Core, x), ring = x.status === 'ring', known = proof && x.status !== 'toobig';
    card({ kicker, head: Words.title(x), text: Words.verdict(x) + (told.note ? BY_HAND[told.note] : ''),
      acts: [ring || !known || told.first ? { t: told.first ? 'Draw your own' : 'Draw another', main: true, on: () => startDrawing() } : { t: 'Why can\u2019t it open?', main: true, on: () => prove(0) },
        ring ? { t: 'Try a puzzle', on: () => sheet('puzzles') } : known && told.first ? { t: 'Why can\u2019t it open?', on: () => prove(0) } : known && { t: 'Draw another', on: () => startDrawing() }].filter(Boolean),
      tools: x.status === 'toobig' ? [] : [{ t: 'Numbers', on: () => sheet('numbers') }, !ring && { t: 'Swap crossings', on: () => soon(handSwap) }, { t: 'Turn it over', on: () => soon(() => { if (rope) { settling = 0; turnOver(); } }) }, !ring && ruffled && { t: 'Loosen', on: () => soon(() => { if (!rope) return; ruffled = false; told(id, { again: true }); if (id.n > 10) smooth(pictureNow().n); else loosen(id.n, null, { first: 30 }); }) }] });
  }
  function handSwap() { if (act || !rope) return; told.first = false; mode = 'laid'; id = null; paint = null; pressable = true; laidCard(); $('text').textContent = 'Press any crossing to swap which strand is on top. A swap is a cut and a join, so it can turn one knot into another.'; }

  function prove(k) {
    if (!rope) return; if (act) { soon(() => prove(k)); return; } told.first = false;
    const pr = Words.proofFor(Core, id), steps = Words.proofSteps(pr, id, Core), s = steps[k]; mode = 'proof'; liftTo = 0;
    if (s.paint) { if (!paint) { if (settling) settling = 0; if (!dress(pr.p)) { told(id, { again: true }); return; } } } else paint = null;
    const end = k === steps.length - 1;
    card({ head: s.h, text: s.t, acts: [{ t: end ? 'I see' : 'Next', main: true, on: () => { if (end) { paint = null; told(id, { again: true }); } else prove(k + 1); } }, k > 0 && { t: 'Back', on: () => prove(k - 1) }].filter(Boolean),
      tools: [!end && { t: 'Stop explaining', on: () => { paint = null; told(id, { again: true }); } }] });
  }

  // ---------------------------------------------------------------- puzzles
  const puzzleName = () => 'Puzzle ' + (Puzzles.list.indexOf(puzzle.p) + 1) + ' of ' + Puzzles.list.length;
  function startPuzzle(p) {
    puzzle = { p, swaps: 0, pulls: 0, hinted: false, won: false, chosen: new Set() }; document.body.classList.remove('drawing'); stroke = null; guide = null; act = null; paint = null; hold = null; settling = 0; id = null; told.first = false; pressable = false; placeSpots();
    if (p.kind === 'draw') { if (!rope) mode = 'puzzle'; startDrawing(); return; }
    mode = 'puzzle';
    if (p.kind === 'pick') { putDown(Puzzles.ropeOf(p.cards[0], Core, Ropes, Data)); puzzle.show = 0; pickCard(); return; }
    putDown(Puzzles.ropeOf(p.lay, Core, Ropes, Data));
    if (p.kind === 'swap') pressable = true;
    if (p.kind === 'paint') { const v = pictureNow(), st = Core.stretches(v); paint = { p: 3, v, st, per: new Array(st.count).fill(-1), points: null }; }
    puzzleCard();
  }
  function puzzleCard(o) {
    o = o || {}; const p = puzzle.p; let text = o.text || p.ask;
    if (!o.text && puzzle.hinted) text = p.hint;
    const tools = [!puzzle.hinted && { t: 'Hint', on: hint }, { t: 'Show me', on: () => soon(showMe) }, { t: 'Start again', on: () => startPuzzle(p) }, p.kind === 'swap' && p.limit === 2 && puzzle.swaps === 1 && { t: 'Loosen', on: () => { if (!act) loosen(Core.identify(Core.fromVisits(pictureNow())).n, () => { puzzleCard(); }, { first: 30 }); } }, { t: 'Leave', on: leavePuzzle }];
    card({ kicker: puzzleName(), head: p.name, text, extra: o.extra, acts: o.acts || [], tools });
  }
  function hint() { puzzle.hinted = true; if (puzzle.p.kind === 'draw') { $('text').textContent = puzzle.p.hint; return; } if (puzzle.p.kind === 'pick') pickCard(); else puzzleCard(); }
  function leavePuzzle() { const old = rope; puzzle = null; document.body.classList.remove('drawing'); stroke = null; guide = null; act = null; paint = null; pressable = false; settling = 0; if (!old) opening(); else { mode = 'rest'; id = Core.identify(Core.fromVisits(pictureNow())); told(id, { again: true }); } placeSpots(); }
  function won(extra) {
    const p = puzzle.p; puzzle.won = true; pressable = false; const helped = puzzle.helped; if (!helped) { store.solved[p.key] = 1; save(); tally(); }
    const i = Puzzles.list.indexOf(p), next = Puzzles.list.slice(i + 1).concat(Puzzles.list.slice(0, i)).find((q) => !store.solved[q.key]);
    card({ kicker: puzzleName(), head: helped ? 'That is how' : 'Solved', text: (extra ? extra + ' ' : '') + p.won, acts: [helped ? { t: 'Now you', main: true, on: () => startPuzzle(p) } : next ? { t: 'Next puzzle', main: true, on: () => startPuzzle(next) } : { t: 'Draw your own', main: true, on: () => { puzzle = null; startDrawing(); } }, { t: 'All puzzles', on: () => sheet('puzzles') }], tools: [{ t: 'Leave', on: leavePuzzle }] });
    if (!helped && !next) $('text').textContent += ' That was the last of them. All ten are solved.';
  }
  function lost(text) { pressable = false; card({ kicker: puzzleName(), head: 'Not yet', text, acts: [{ t: 'Try again', main: true, on: () => startPuzzle(puzzle.p) }], tools: [{ t: 'Hint', on: () => { const p = puzzle.p; startPuzzle(p); hint(); } }, { t: 'Leave', on: leavePuzzle }] }); }
  function swapped() { // a swap in a swapping puzzle
    const p = puzzle.p, me = puzzle, left = p.limit - puzzle.swaps; id = Core.identify(Core.fromVisits(pictureNow()));
    const good = p.done(id);
    if (left > 0 && !(good && p.key !== 'two-swaps')) { puzzleCard({ text: Words.cap(Words.plural(puzzle.swaps, 'swap')) + ' made, ' + Words.count(left) + ' to go.' + (puzzle.hinted ? ' ' + p.hint : '') }); return; }
    pressable = false; placeSpots(); card({ quiet: true, kicker: puzzleName(), head: p.name, text: 'Now to see whether it falls open.' });
    if (p.key === 'mirror') $('text').textContent = 'Now to see which knot that is.';
    loosen(id.n, () => { if (puzzle !== me) return; if (good) won(); else lost('That leaves ' + leftover(id) + '. ' + (p.key === 'mirror' ? 'It has to be the left-handed trefoil.' : 'It has to become a plain ring.')); }, { first: 30 });
  }
  const leftover = (x) => (x.status === 'ring' ? 'a plain ring' : x.status === 'named' ? Words.list(x.options[0].map((q) => Words.part(q, q.name === '3_1' ? 'a' : 'the'))) : 'a knot');
  function drawJudged(x) {
    const p = puzzle.p; if (p.done(x)) { won('It is ' + leftover(x) + '.'); return; }
    let why = x.status === 'ring' ? 'That one came out as a plain ring.' : 'That is ' + leftover(x) + '. A real knot, but not the one asked for.';
    if (p.key === 'no-three' && x.status !== 'ring') why = 'That is ' + leftover(x) + ', and it can be painted in three colours. You need one that cannot.';
    if (p.key === 'two-knots' && x.status !== 'ring') why = 'That is ' + leftover(x) + ': one knot. You need two, one after the other.';
    card({ kicker: puzzleName(), head: 'Not yet', text: why, acts: [{ t: 'Draw again', main: true, on: () => startDrawing() }, x.status !== 'ring' && { t: 'Swap crossings', on: () => soon(handSwap) }].filter(Boolean), tools: [{ t: 'Hint', on: () => { puzzle.hinted = true; $('text').textContent = p.hint; } }, { t: 'Leave', on: leavePuzzle }] });
  }
  function pressStretch(a) {
    if (!paint || puzzle.won) return; paint.per[a] = (paint.per[a] + 2) % 4 - 1; touch();
    if (paint.per.some((x) => x < 0)) return; const bad = Core.checkPainting(paint.v, paint.per, 3), kinds = new Set(paint.per).size;
    if (!bad.length && kinds > 1) won(); else if (!bad.length) puzzleCard({ text: 'One colour all over always works, on any rope at all, so it proves nothing. Use at least two.' });
    else if ($('text').textContent !== puzzle.p.ask && !puzzle.hinted) puzzleCard();
  }
  function pulled() {
    const n = pictureNow().n, me = puzzle, p = puzzle.p, k = puzzle.pulls; if (me.won || me.showing) return;
    if (!n) { const done = () => { won(k <= p.best ? 'Open in ' + Words.plural(k, 'pull') + '. I know of no shorter way.' : 'It took ' + Words.plural(k, 'pull') + '. The shortest way I know takes ' + Words.count(p.best) + '.'); }; me.won = true; loosen(0, () => { if (puzzle === me) done(); }, { first: 10 }); return; }
    puzzleCard({ text: Words.cap(Words.plural(k, 'pull')) + ' so far. It crosses itself ' + times(n) + '.' + (puzzle.hinted ? ' ' + p.hint : '') });
  }
  function pickCard(o) {
    o = o || {}; const p = puzzle.p, g = document.createElement('div'); g.className = 'picks';
    p.cards.forEach((c, i) => { const b = button('', () => soon(() => { if (puzzle.won) return; const S = puzzle.chosen; if (p.pick === 1) { S.clear(); S.add(i); } else if (S.has(i)) S.delete(i); else S.add(i); if (puzzle.show !== i) { const was = puzzle; putDown(Puzzles.ropeOf(c, Core, Ropes, Data)); puzzle = was; puzzle.show = i; } pickCard(); }), 'pick'); const v = document.createElement('canvas'); v.width = v.height = 200; const n = document.createElement('b'); n.textContent = 'ABC'[i]; b.append(v, n); b.setAttribute('aria-pressed', puzzle.chosen.has(i)); b.setAttribute('aria-label', 'Rope ' + 'ABC'[i]); thumbs.want('pick' + p.key + i, v, () => { const r = Puzzles.ropeOf(c, Core, Ropes, Data); return { P: r.points(), r: r.r }; }); g.append(b); });
    const ok = puzzle.chosen.size === p.pick;
    puzzleCard({ text: o.text, extra: g, acts: [{ t: p.pick === 1 ? 'This one' : 'These two', main: true, off: !ok, on: () => picked() }] });
  }
  function picked() {
    const p = puzzle.p, me = puzzle, all = p.cards.map((c) => Core.identify(Puzzles.pictureOf(c, Core, Data))), S = [...puzzle.chosen].sort(), good = p.done(S.map((i) => all[i]), (a, b) => a.status === b.status && a.options.map(Core.partsKey).join() === b.options.map(Core.partsKey).join());
    const i = puzzle.show, x = all[i]; card({ quiet: true, kicker: puzzleName(), head: p.name, text: 'Loosening rope ' + 'ABC'[i] + ' to see.' });
    loosen(x.n, () => { if (puzzle !== me) return; if (good) won(p.pick === 1 ? '' : 'Rope ' + 'ABC'[i] + ' came down to ' + leftover(x) + '.'); else lost(p.pick === 1 ? 'Rope ' + 'ABC'[i] + ' is ' + leftover(x) + ', and will never open.' : 'Those two are different: ' + S.map((k) => 'ABC'[k] + ' is ' + leftover(all[k])).join(', and ') + '.'); }, { first: 30 });
  }
  function showMe() { // play the answer
    const p = puzzle.p; if (act && act.L) act = null; if (act) return;
    if (p.kind === 'draw') {
      let g; if (p.answer.knot) g = Ropes.drawDiagram(Core.fromPD(Data.knots.find((k) => k.name === p.answer.knot).pd)); else { const d = p.answer.sum.map((n) => Core.fromPD(Data.knots.find((k) => k.name === n).pd)); g = Ropes.drawDiagram(Core.sum(d[0], d[1], 0, 0)); }
      const f = clearPart(), xs = g.pts.map((q) => q[0]), ys = g.pts.map((q) => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, s = Math.min(f.w / w, f.h / h) * 0.72, o = g.pts.map((q) => [f.x + f.w / 2 + (q[0] - x0 - w / 2) * s, f.y + f.h / 2 - (q[1] - y0 - h / 2) * s]);
      puzzle.helped = true; stroke = { pts: [o[0]] }; let t = 0; guide = null; mode = 'draw';
      begin({ step(dt) { t += dt / (calm.matches ? 0.01 : 2.2); stroke.pts = o.slice(0, Math.max(1, Math.round(Math.min(1, t) * o.length))); marks = true; if (t < 1) return true; act = null; lay(o, (rd) => { // the crossings of the answer, not simply over and under
        const X = Core.crossingsOf(g.pts); return rd.X.length === X.length ? g.top : rd.top; }); return true; } });
      return;
    }
    const me = { p, swaps: 0, pulls: 0, hinted: puzzle.hinted, won: false, helped: true, showing: true, chosen: new Set() };
    startPuzzle(p); Object.assign(puzzle, { helped: true, showing: true }); const now = puzzle; void me;
    $('acts').replaceChildren(); $('tools').replaceChildren(button('Leave', leavePuzzle, 'tool'));
    const later = (f, ms) => setTimeout(() => { if (puzzle === now) f(); }, ms);
    if (p.kind === 'swap') { let k = 0; const next = () => { if (k < p.answer.length) { puzzle.swaps++; swap([p.answer[k++]], () => later(next, 350)); } else { puzzle.swaps = p.limit; swapped(); } }; pressable = false; later(next, 500); }
    if (p.kind === 'paint') { const per = Core.painting(paint.v, 3); let k = 0; const next = () => { if (k < per.length) { paint.per[k] = per[k]; k++; touch(); later(next, 330); } else won(); }; later(next, 400); }
    if (p.kind === 'pull') { let k = 0, m = 0, debt = 0; const memory = {}; still = true; later(() => { begin({ step(dt) { debt = Math.min(14, debt + dt * 75); while (debt >= 1) { debt--; if (!Puzzles.playPull(rope, p.answer[k], m++, memory)) { m = 0; k++; if (k >= p.answer.length) { puzzle.pulls = k; puzzle.won = true; loosen(0, () => { if (puzzle === now) won('Open in ' + Words.plural(k, 'pull') + '.'); }, { first: 10 }); return true; } } } return true; } }); wake(); }, 500); }
    if (p.kind === 'pick') { puzzle.chosen = new Set(p.answer); const i = p.answer[0]; putDown(Puzzles.ropeOf(p.cards[i], Core, Ropes, Data)); puzzle = now; puzzle.show = i; pickCard(); $('acts').replaceChildren(); $('tools').replaceChildren(button('Leave', leavePuzzle, 'tool')); later(picked, 700); }
    wake();
  }

  // ---------------------------------------------------------------- small pictures, one a frame
  const thumbs = {
    done: new Map(), waiting: new Map(), queue: [],
    observer: new IntersectionObserver(entries => {
      for (const entry of entries) {
        const canvas = entry.target, item = thumbs.waiting.get(canvas);
        if (!item || !entry.isIntersecting) continue;
        thumbs.waiting.delete(canvas);
        thumbs.observer.unobserve(canvas);
        if (canvas.isConnected) thumbs.queue.push(item);
      }
      if (!thumbs.on && thumbs.queue.length) {
        thumbs.on = true;
        requestAnimationFrame(() => thumbs.pump());
      }
    }),
    want(key, canvas, make) {
      const c = this.done.get(key);
      if (c) {
        canvas.getContext('2d').drawImage(c, 0, 0, canvas.width, canvas.height);
        return;
      }
      this.waiting.set(canvas, { key, canvas, make });
      this.observer.observe(canvas);
    },
    cancel(root) {
      for (const canvas of this.waiting.keys()) {
        if (!root.contains(canvas)) continue;
        this.observer.unobserve(canvas);
        this.waiting.delete(canvas);
      }
      this.queue = this.queue.filter(item => !root.contains(item.canvas));
    },
    pump() {
      const q = this.queue.shift(); if (!q) { this.on = false; touch(); return; }
      if (q.canvas.isConnected) { try { const t = q.make(); view.thumb(t.P, t.r, q.canvas); const c = document.createElement('canvas'); c.width = q.canvas.width; c.height = q.canvas.height; c.getContext('2d').drawImage(q.canvas, 0, 0); this.done.set(q.key, c); if (this.done.size > 80) this.done.delete(this.done.keys().next().value); } catch (e) { /* an empty box is no harm */ } }
      touch(); requestAnimationFrame(() => this.pump());
    }
  };

  // ---------------------------------------------------------------- sheets
  let opener = null;
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function sheet(which) {
    opener = document.activeElement; const body = $('sheetBody'); thumbs.cancel(body); body.replaceChildren(); body.scrollTop = 0;
    if (which === 'drawer') { $('sheetHead').textContent = 'The drawer'; drawer(body); } else if (which === 'puzzles') { $('sheetHead').textContent = 'Ten puzzles'; tasks(body); } else { $('sheetHead').textContent = Words.title(id); figures(body); }
    $('sheet').hidden = false; $('veil').hidden = false; $('shut').focus();
    for (const e of [$('hem'), stage, $('card')]) e.inert = true;
  }
  function shut() { if ($('sheet').hidden) return; $('sheet').hidden = true; $('veil').hidden = true; thumbs.cancel($('sheetBody')); for (const e of [$('hem'), stage, $('card')]) e.inert = false; if (opener && opener.isConnected) opener.focus(); touch(); }
  $('shut').addEventListener('click', shut); $('veil').addEventListener('click', shut);
  $('sheet').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); shut(); } });
  $('toDrawer').addEventListener('click', () => sheet('drawer')); $('toPuzzles').addEventListener('click', () => sheet('puzzles'));

  function drawer(body) {
    const got = foundCount(), all = Data.shaped.length;
    body.append(el('p', '', got === 0 ? 'Every knot that needs eight crossings or fewer has a place here: ' + all + ' in all. Tie one and it is yours. Press an empty place to trace that knot in chalk.' : got === all ? 'All ' + all + '. Every knot there is that needs eight crossings or fewer.' : got + ' of the ' + all + ' knots that need eight crossings or fewer. Press an empty place to trace that knot in chalk, or a full one to lay it on the bench.'));
    let ul = null, now = 0;
    for (const name of Data.shaped) {
      const n = +name.split('_')[0], row = Math.max(5, n); if (row !== now) { now = row; const many = Data.shaped.filter((x) => Math.max(5, +x.split('_')[0]) === row).length; body.append(el('h3', '', (row === 5 ? 'Up to five' : Words.cap(Words.count(n))) + ' crossings, ' + (many === 21 ? 'twenty-one' : Words.count(many)) + ' knots')); ul = el('ul', 'slots'); body.append(ul); }
      const li = el('li'), b = button('', () => { shut(); if (store.found[name]) fetchKnot(name); else { puzzle = null; act = null; startDrawing({ trace: name }); } }, 'slot'), box = el('span', 'box'), nick = Words.NAMES[name];
      if (store.found[name]) { const c = document.createElement('canvas'); c.width = c.height = 200; box.append(c); thumbs.want(name, c, () => ({ P: Data.shape(name), r: Ropes.radiusFor(n) })); } else box.append(chalkPicture(name));
      const t = el('span', 'name', Words.symbol(name)); if (nick) t.append(el('small', '', nick)); b.append(box, t); b.setAttribute('aria-label', 'Knot ' + Words.symbol(name) + (nick ? ', ' + nick : '') + (store.found[name] ? ', yours' : ', empty place')); li.append(b); ul.append(li);
    }
    body.append(credits());
  }
  function credits() { const p = el('p', 'small'); p.append('The list of knots, with its names and numbers, comes from KnotInfo by C. Livingston and A. H. Moore (', link('https://knotinfo.org', 'knotinfo.org'), '), read from the Python package database_knotinfo by S. Oehms, which carries the GPL licence. The shapes, polynomials and paintings were worked out here and agree with the published values.'); return p; }
  function link(href, t) { const a = el('a', '', t); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a; }
  function chalkPicture(name) {
    const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '-18 -18 36 36'); s.setAttribute('aria-hidden', 'true');
    p.setAttribute('d', outline(name).map((r) => 'M' + r.map((q) => q[0].toFixed(1) + ' ' + (-q[1]).toFixed(1)).join('L')).join('')); p.setAttribute('stroke-width', '1.1'); s.append(p); return s;
  }
  function fetchKnot(name) { puzzle = null; stroke = null; guide = null; document.body.classList.remove('drawing'); told.first = false; told.note = null; putDown(new Ropes.Rope(Data.shape(name), Ropes.radiusFor(+name.split('_')[0]))); id = Core.identify(Core.fromVisits(pictureNow())); told(id, {}); placeSpots(); }
  function tasks(body) {
    body.append(el('p', '', 'Some need a pencil, some need a good pull. They get harder, but take them in any order.'));
    const ul = el('ul', 'tasks'); Puzzles.list.forEach((p, i) => { const li = el('li', store.solved[p.key] ? 'done' : ''), b = button('', () => { shut(); startPuzzle(p); }, ''); b.append(el('span', 'num', i + 1), el('b', '', p.name), el('span', 'state', store.solved[p.key] ? 'Solved' : '')); li.append(b); ul.append(li); }); body.append(ul);
  }
  function figures(body) {
    const dl = el('dl', 'facts'); for (const f of Words.numbers(id, Core, book)) { const d = el('div'); d.append(el('dt', '', f.k), el('dd', 'v', f.v), el('dd', 't', f.t)); dl.append(d); } body.append(dl);
    body.append(el('p', 'small', 'A Jones polynomial of 1 has been checked, by computer, to mean a plain ring for every rope that can be drawn with up to 24 crossings (R. Tuzun and A. Sikora, 2021). Beyond that nobody knows. This page only calls a rope a plain ring when moves have really undone it.')); body.append(credits());
  }

  // ---------------------------------------------------------------- first sight
  function opening() { // a trefoil in disguise, shaking itself tidy
    const o = Puzzles.opening, r = Ropes.ropeFrom(...(() => { const g = Ropes.drawDiagram(Puzzles.pictureOf(o, Core, Data)); return [g, g.top]; })());
    putDown(r); id = Core.identify(Core.fromVisits(pictureNow())); told.first = true; told(id, { again: true }); loosen(id.n, null, { first: 50, settle: 170 });
  }

  window.addEventListener('resize', size); if (window.ResizeObserver) new ResizeObserver(() => touch()).observe($('card'));
  document.addEventListener('visibilitychange', () => { last = 0; if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else touch(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && mode === 'draw' && $('sheet').hidden) leaveDrawing(); });
  tally(); size(); opening();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(touch);
  // For checking the page from outside: what it has read and decided. Nothing here changes anything.
  window.KnotBench = { get state() { return { mode, n: rope ? pictureNow().n : null, id, busy: !!act || !!hold || settling > 0, phase: act && act.L ? act.L.phase : null, grain, read: lastRead }; }, crossings: () => (seen && seen.at ? seen.at.map((p) => p.slice()) : []), ropeAt: (i) => view.project(shape[i], W, H), points: () => (rope ? rope.points() : null) };
})();
