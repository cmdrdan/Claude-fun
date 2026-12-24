// What both halves share: the stage on screen, the camera, touch, and memory.
(function (root) {
  'use strict';
  const $ = id => document.getElementById(id);
  const calm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const LOOKS = { corner: [40, 28, 0.44], front: [0, 0, 0.03], side: [90, 0, 0.03], above: [0, 90, 0.03] };
  const rad = Math.PI / 180;

  const store = {
    get(key, fallback) { try { const v = localStorage.getItem('three-shadows:' + key); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; } },
    set(key, value) { try { localStorage.setItem('three-shadows:' + key, JSON.stringify(value)); } catch (e) { /* private window: play on without memory */ } }
  };

  const canvas = $('stage');
  let stage = null, mode = null, modeName = '', modes = {}, waiting = false, last = 0;
  let cam = { az: 40, el: 28, lens: 0.44, zoom: 1 }, goal = Object.assign({}, cam), look = 'corner', now = null, pace = 7.5;
  let width = 0, height = 0, crisp = 1, slow = 0, seenFrames = 0, turning = false;

  function resize() {
    const r = canvas.getBoundingClientRect(); width = r.width; height = r.height; snug(); request();
  }
  // The strip behind the words is as wide as the longest line, not as the whole stage.
  function snug() {
    const p = $('say'), r = document.createRange(); if (!p || !p.firstChild) return;
    p.style.width = ''; r.selectNodeContents(p); p.style.width = Math.ceil(r.getBoundingClientRect().width) + 1 + 'px';
  }
  function sharp(busy) {
    // Full detail when still. In motion, give up a little sharpness before giving up smoothness.
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * (busy && !api.steady ? crisp : 1);
    const w = Math.max(1, Math.round(width * dpr)), h = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }

  function corners(room, k) {
    const [l, f, b] = room.low, [r, t, e] = room.high;
    return [[l - k, t, b - k], [r, t, b - k], [l - k, t, e], [l - k, f - k, e], [r, f - k, e], [r, f - k, b - k]];
  }
  function lens(az, el, open) {
    const a = az * rad, e = el * rad;
    return { from: [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], up: [-Math.sin(a) * Math.sin(e), Math.cos(e), -Math.cos(a) * Math.sin(e)], lens: open, far: 50, at: [0, 0, 0] };
  }
  function shoot() {
    const room = stage.state.room, k = stage.state.thick, aspect = width / height, flat = Math.min(1, Math.max(0, (0.44 - cam.lens) / 0.41));
    // Straight on, only the letter matters; from the corner, the whole stage does.
    const s = stage.state.size, all = corners(room, k), pts = all.map((p, i) => p.map((v, j) => { const near = Math.sign(v - (room.low[j] + room.high[j]) / 2) * (s[j] / 2 + s[j] * 0.13 + 0.8); return v + (near - v) * flat; }));
    const small = width < 560, beside = getComputedStyle($('looks')).flexDirection === 'column', top = small ? 32 : 40, foot = beside ? 14 : small ? 62 : 34, pad = [28 / width, (beside ? 90 : 28) / width, top * 2 / height, foot * 2 / height];
    const mid = [0, 1, 2].map(i => (room.low[i] + room.high[i]) / 2);
    let c = lens(cam.az, cam.el, cam.lens); c.at = mid;
    const tight = Stage.frame(c, pts, aspect, pad);
    if (mode.orbits) {
      // Turning the view must not make it breathe, so the distance comes from one fixed pose.
      const r = lens(LOOKS.corner[0], LOOKS.corner[1], cam.lens); r.at = mid; const fixed = Stage.frame(r, all, aspect, pad);
      c.far = fixed.far + (tight.far - fixed.far) * flat; c.pan = [0, 1].map(i => fixed.pan[i] + (tight.pan[i] - fixed.pan[i]) * flat);
    } else c = tight;
    c.far /= cam.zoom;
    now = Stage.camera(c, aspect);
    return now;
  }

  function tick(t) {
    waiting = false;
    const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016), gap = t - last; last = t;
    if (!stage || !width || !height) return;
    let moving = false;
    const ease = calm.matches ? 1 : 1 - Math.exp(-dt * pace);
    for (const k of ['az', 'el', 'lens', 'zoom']) { const d = goal[k] - cam[k]; if (Math.abs(d) > (k === 'lens' || k === 'zoom' ? 0.0008 : 0.03)) { cam[k] += d * ease; moving = true; } else cam[k] = goal[k]; }
    const busy = mode.update(dt, t) || moving || turning;
    if (busy && gap < 200) { if (++seenFrames > 6) { slow = slow * 0.9 + gap * 0.1; if (slow > 26 && crisp > 0.5) { crisp = Math.max(0.5, crisp - 0.12); slow = 16; seenFrames = 0; } } }
    sharp(busy); stage.state.taps = busy && crisp < 0.8 && !api.steady ? 11 : 20;
    stage.draw(mode.scene(), shoot());
    if (busy) request(); else { last = 0; seenFrames = 0; }
  }
  function request() { if (!waiting) { waiting = true; requestAnimationFrame(tick); } }

  function lookFrom(name, quick, stroll) {
    look = name; pace = stroll ? 3 : 7.5; const v = LOOKS[name];
    // Take the short way round.
    let az = v[0]; while (az - goal.az > 180) az -= 360; while (az - goal.az < -180) az += 360;
    if (name === 'above') { cam.az = ((cam.az % 360) + 360) % 360; if (cam.az > 180) cam.az -= 360; az = 0; }
    goal = { az, el: v[1], lens: v[2], zoom: 1 };
    if (quick) cam = Object.assign({}, goal);
    showLook(); request();
  }
  function showLook() { document.querySelectorAll('#looks button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.look === look))); }
  function orbit(dx, dy) {
    goal.az -= dx * 0.42; goal.el = Math.max(3, Math.min(88, goal.el + dy * 0.36)); goal.lens = 0.44; pace = 7.5;
    cam.az = goal.az; cam.el += (goal.el - cam.el) * 0.8; if (look) { look = ''; showLook(); }
    request();
  }

  // --- touch -------------------------------------------------------------
  // A press that stays put is a tap. A press that travels turns things.
  // It is decided once per press and never becomes the other.
  const fingers = new Map(); let press = null, pinch = null;
  const rayAt = e => { const r = canvas.getBoundingClientRect(); return Stage.ray(now || shoot(), (e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); };
  function down(e) {
    if (e.pointerType === 'mouse' && e.button > 2) return;
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic events */ }
    if (fingers.size === 2) { if (press && press.drag) mode.release(0, 0); press = null; mode.cancel(); const [a, b] = [...fingers.values()]; pinch = { gap: Math.hypot(a[0] - b[0], a[1] - b[1]), zoom: goal.zoom }; return; }
    if (fingers.size > 2) return;
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, t: e.timeStamp, vx: 0, vy: 0, drag: false, second: e.button === 2 || e.ctrlKey, touch: e.pointerType !== 'mouse' };
    mode.press(rayAt(e), press);
  }
  function move(e) {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && fingers.size === 2) { const [a, b] = [...fingers.values()]; goal.zoom = Math.max(0.75, Math.min(2.6, pinch.zoom * Math.hypot(a[0] - b[0], a[1] - b[1]) / Math.max(20, pinch.gap))); cam.zoom = goal.zoom; request(); return; }
    if (!press) { if (e.pointerType === 'mouse' && !e.buttons) mode.hover(rayAt(e)); return; }
    if (press.id !== e.pointerId) return;
    if (!press.drag && Math.hypot(e.clientX - press.x, e.clientY - press.y) > (press.touch ? 10 : 5)) { press.drag = true; turning = true; document.body.dataset.turning = ''; mode.cancel(); press.px = e.clientX; press.py = e.clientY; }
    if (press.drag) {
      const dx = e.clientX - press.px, dy = e.clientY - press.py, dt = Math.max(1, e.timeStamp - press.t);
      press.vx = press.vx * 0.6 + dx / dt * 0.4; press.vy = press.vy * 0.6 + dy / dt * 0.4; press.px = e.clientX; press.py = e.clientY; press.t = e.timeStamp;
      mode.drag(dx, dy, now);
    }
  }
  function up(e) {
    fingers.delete(e.pointerId);
    if (pinch) { if (fingers.size === 0) pinch = null; return; }
    if (!press || press.id !== e.pointerId) return;
    const p = press; press = null; turning = false; delete document.body.dataset.turning;
    if (p.drag) { const still = e.timeStamp - p.t > 90; mode.release(still ? 0 : p.vx, still ? 0 : p.vy); }
    else if (e.type === 'pointerup') mode.tap(rayAt(e), p); else mode.cancel();
    request();
  }

  function setMode(name) {
    if (modeName === name) return;
    if (mode) mode.leave();
    modeName = name; mode = modes[name]; document.body.dataset.mode = name;
    for (const m of ['carve', 'puzzle']) { $('tab-' + m).setAttribute('aria-pressed', String(m === name)); $(m).hidden = m !== name; }
    $('say').textContent = ''; for (const id of ['banner', 'lineup', 'mend', 'to-verdict', 'walk']) $(id).hidden = true;
    store.set('mode', name);
    lookFrom('corner', true); mode.enter(); resize();
  }

  function start() {
    try { stage = Stage.create(canvas); } catch (e) { stage = null; if (window.console) console.warn(e.message); }
    if (!stage) { $('carve').hidden = true; $('view').innerHTML = '<p id="caption" class="plain">This page draws in 3D with WebGL 2, and this browser has it switched off or does not support it. Try a current version of Chrome, Edge, Firefox or Safari.</p>'; }
    const quiet = { gl: null };
    api.stage = stage || quiet;
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('pointerleave', () => { if (!press) mode.cancel(); });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('wheel', e => { e.preventDefault(); goal.zoom = Math.max(0.75, Math.min(2.6, goal.zoom * Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.004))); request(); }, { passive: false });
    canvas.addEventListener('keydown', e => { if (!e.altKey && !e.metaKey && !e.ctrlKey && mode.key(e)) e.preventDefault(); });
    canvas.addEventListener('blur', () => mode.cancel());
    canvas.addEventListener('webglcontextlost', e => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => { stage.restore(); labels(); mode.refresh(); request(); });
    document.querySelectorAll('#looks button').forEach(b => b.addEventListener('click', () => { lookFrom(b.dataset.look); mode.looked(b.dataset.look); }));
    $('tab-carve').addEventListener('click', () => setMode('carve')); $('tab-puzzle').addEventListener('click', () => setMode('puzzle'));
    const showSound = () => $('sound').setAttribute('aria-pressed', String(Sound.on));
    $('sound').addEventListener('click', () => { Sound.set(!Sound.on); store.set('sound', Sound.on); showSound(); Sound.place(2); });
    if (store.get('sound', false)) document.addEventListener('pointerdown', function wake() { document.removeEventListener('pointerdown', wake); Sound.set(true); showSound(); });
    if (stage && window.MutationObserver) new MutationObserver(snug).observe($('say'), { childList: true, characterData: true, subtree: true });
    if (!stage) { document.body.dataset.mode = 'none'; $('tab-puzzle').disabled = true; $('tab-carve').disabled = true; return; }
    if (window.ResizeObserver) new ResizeObserver(resize).observe($('view')); else window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', () => { last = 0; if (!document.hidden) request(); });
    if (stage) labels();
    if (document.fonts && document.fonts.load) document.fonts.load('700 60px Solway').then(() => { if (stage) { labels(); snug(); request(); } }).catch(() => {});
    modes = { carve: root.Carve, puzzle: root.Puzzle };
    setMode(store.get('mode', 'carve') === 'puzzle' ? 'puzzle' : 'carve');
  }
  function labels() { stage.setLabels(['front', 'side', 'above'], '700 92px Solway, Rockwell, Georgia, serif'); }

  // A shadow as a small picture. `marks` is one character per spot.
  const SVG = 'http://www.w3.org/2000/svg';
  function picture(svg, cols, rows, kind) {
    const size = Math.max(cols, rows), ox = (size - cols) / 2, oy = (size - rows) / 2;
    svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const paths = {};
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const k = kind(r * cols + c, c, r); if (!k) continue;
      const g = k === 's-dark' || k === 's-miss' ? 0 : 0.04;
      if (k === 's-extra') paths['s-cross'] = (paths['s-cross'] || '') + `M${ox + c + 0.28} ${oy + r + 0.28}l.44 .44m0 -.44l-.44 .44`;
      paths[k] = (paths[k] || '') + `M${ox + c + g} ${oy + r + g}h${1 - 2 * g}v${1 - 2 * g}h-${1 - 2 * g}z`;
    }
    for (const k of ['s-grid', 's-want', 's-dark', 's-miss', 's-extra', 's-cross']) { if (!paths[k]) continue; const p = document.createElementNS(SVG, 'path'); p.setAttribute('class', k); p.setAttribute('d', paths[k]); svg.appendChild(p); }
  }
  const newSVG = () => { const s = document.createElementNS(SVG, 'svg'); s.setAttribute('aria-hidden', 'true'); return s; };

  const api = { $, store, start, request, orbit, lookFrom, setMode, picture, newSVG, get calm() { return calm.matches; }, get camera() { return now; }, get look() { return look; }, stage: null, steady: false };
  root.App = api;
})(window);
