// The page: pointer and keyboard, the clock, the notes, the lessons and the challenges.
(function () {
'use strict';
const $ = (id) => document.getElementById(id);
const L = window.LBM, S = window.SHAPES, M = window.MEASURE, G = window.CHALLENGES, T = window.LESSONS, P = window.PAINT;
const { Shape } = S;
const PACE = 0.5;                       // tunnel-widths of normal wind per second of real time
const TIERS = [96, 128, 160, 192, 224]; // cells across the tunnel, chosen by measuring speed
const LOOK = { water: [0.867, 0.902, 0.910], sumi: [0.078, 0.122, 0.227], second: [0.659, 0.196, 0.353] };
const still = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
const hash = new URLSearchParams(location.hash.slice(1));   // #plain or #n=128, for checking

const store = {
  get() { try { return JSON.parse(localStorage.getItem('wind-tunnel:best')) || {}; } catch (e) { return {}; } },
  put(v) { try { localStorage.setItem('wind-tunnel:best', JSON.stringify(v)); } catch (e) { /* the page works without it */ } },
};
let best = store.get();

// ---------- the tunnel on the screen ----------
const top = $('top'), ctx = top.getContext('2d');
let flowCanvas = $('flow'), flow, W = 1, H = 1, tall = false, wide = 1, long = 1.6, dpr = 1, dprCap = 2, tier = 1, plain = false, slow = 1;
let shapes = [], sel = null, tool = 'draw', wind = 1, dirty = true, epoch = 0;
let meter = new M.Meter(0), spin = 0, pinWind = 1;

const toTunnel = (px, py) => (tall ? [py / wide, 1 - px / wide] : [px / wide, py / wide]);
const lookAt = (c, d) => { if (tall) c.setTransform(0, d * wide, -d * wide, 0, d * wide, 0); else c.setTransform(d * wide, 0, 0, d * wide, 0, 0); };

function measure() {
  const b = $('tunnel').getBoundingClientRect();
  W = Math.max(50, b.width); H = Math.max(50, b.height); tall = H > W; wide = tall ? W : H; long = Math.min(6, (tall ? H : W) / wide);
  dpr = Math.min(window.devicePixelRatio || 1, dprCap);
  const w = Math.round(W * dpr), h = Math.round(H * dpr), d = Math.min(window.devicePixelRatio || 1, 2);
  if (flowCanvas.width !== w || flowCanvas.height !== h) { flowCanvas.width = w; flowCanvas.height = h; }
  top.width = Math.round(W * d); top.height = Math.round(H * d); top.d = d;
}
const inkRows = () => (plain ? Math.min(150, Math.round(wide / 3.4)) : Math.round(Math.max(240, Math.min(560, wide * Math.min(dpr, 1.5) / 1.7, tier === 0 ? 330 : 560))));
// The opening picture comes in two pieces: every cell near the coin, one in four further down. This joins them,
// as far along as this screen needs.
function join(near, far, rows, parts, from, scale, upTo) {
  const read = (t) => { const b = atob(t), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Int16Array(u.buffer); };
  const a = read(near), b = read(far), half = rows / 2, aw = a.length / parts / rows, bw = b.length / parts / half;
  const w = Math.min(from + 2 * bw, Math.ceil(upTo * rows)), d = new Float32Array(w * rows * parts);
  for (let y = 0; y < rows; y++) {
    const v = Math.max(0, Math.min(half - 1.001, (y - 0.5) / 2)), j = v | 0, g = v - j;
    for (let x = 0; x < w; x++) {
      const m = Math.max(0, Math.min(1, (x + 0.5 - from) / (aw - from))), u = Math.max(0, Math.min(bw - 1.001, (x - from - 0.5) / 2)), i = u | 0, f = u - i, o = parts * (y * w + x);
      for (let c = 0; c < parts; c++) {
        const k = parts * (j * bw + i) + c, l = k + parts * bw;
        d[o + c] = ((m < 1 ? (1 - m) * a[parts * (y * aw + x) + c] : 0) + (m > 0 ? m * ((1 - g) * ((1 - f) * b[k] + f * b[k + parts]) + g * ((1 - f) * b[l] + f * b[l + parts])) : 0)) / scale;
      }
    }
  }
  return { w, d };
}
function build(first) {
  measure();
  flow.air(plain ? tier : TIERS[tier], long);
  const h = inkRows(), w = Math.max(8, Math.round(h * long));
  if (first && window.WINDSTART) {
    const s = window.WINDSTART, upTo = Math.max(long, 1.6) + 0.3;
    const wind = join(s.wind, s.farWind, s.n, 3, Math.round(s.from * s.n), s.windScale, upTo), a = wind.w + 2, b = s.n + 2, d = new Float32Array(a * b * 4);
    for (let y = 0, k = 0; y < b; y++) for (let x = 0; x < a; x++, k += 4) {
      const q = 3 * (Math.max(0, Math.min(s.n - 1, y - 1)) * wind.w + Math.max(0, Math.min(wind.w - 1, x - 1))); d[k + 1] = wind.d[q]; d[k + 2] = wind.d[q + 1]; d[k + 3] = wind.d[q + 2];
    }
    flow.beginFrom(d, a, b);
    const ink = join(s.ink, s.farInk, s.rows, 2, Math.round(s.from * s.rows), s.inkScale, upTo);
    flow.inkMap(w, h, long, { w: ink.w, h: s.rows, long: ink.w / s.rows, d: ink.d });
  } else flow.inkMap(w, h, long);
  dirty = true;
}
const look = () => ({ ...LOOK, tall, scale: dpr, lines: Math.max(38, Math.min(88, Math.round(wide / 8.2))), thick: 1 });

function usePlain() {   // no good graphics card: the same maths in plain JavaScript, on a fresh canvas
  plain = true; const c = document.createElement('canvas'); c.id = 'flow'; c.setAttribute('aria-hidden', 'true'); flowCanvas.replaceWith(c); flowCanvas = c;
  flow = new window.PLAIN.PlainFlow(flowCanvas); tier = 72; dprCap = 1.5;
}
function open() {
  if (hash.has('plain')) usePlain();
  else try { flow = new window.GPU.Flow(flowCanvas); } catch (e) { usePlain(); }
  tier = plain ? 72 : hash.has('n') ? Math.max(0, TIERS.indexOf(+hash.get('n'))) : 1;
  shapes = S.READY.coin();
  try { build(true); flow.paint(look()); } catch (e) { if (plain) throw e; usePlain(); build(true); }
}
// Sample actual GPU work without waiting for a synchronous readback.
function tune() {
  if (plain || !flow || hash.has('n')) return;
  const device = flow, gl = device.gl;
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if (!timer) return; // watchSpeed still handles slow devices
  const query = gl.createQuery();
  if (!query) return;
  const startEpoch = epoch, startTier = tier;
  place(1);
  gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
  flow.step(16, 1);
  gl.endQuery(timer.TIME_ELAPSED_EXT);
  function collect() {
    if (device !== flow || epoch !== startEpoch || tier !== startTier || gl.getParameter(timer.GPU_DISJOINT_EXT)) {
      gl.deleteQuery(query);
      return;
    }
    if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) {
      requestAnimationFrame(collect);
      return;
    }
    const per = gl.getQueryParameter(query, gl.QUERY_RESULT) / 16e6;
    gl.deleteQuery(query);
    if (per <= 0 || held || game) return;
    const cost = n => per * (n / TIERS[tier]) ** 2 * (n / M.SPEED) * PACE / 60;
    let pick = 0;
    for (let i = 0; i < TIERS.length; i++) if (cost(TIERS[i]) < 4.5) pick = i;
    if (pick !== tier) { tier = pick; rebuild(); }
  }
  requestAnimationFrame(collect);
}
flowCanvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); flow = null; });
flowCanvas.addEventListener('webglcontextrestored', () => { try { flow = new window.GPU.Flow(flowCanvas); build(true); } catch (e) { location.reload(); } });

// ---------- telling the air about the shapes ----------
let poses = [];
function probes(n) {
  const c = game && game.pin; if (!c) return [];
  const out = [], X = c.x * n + 0.5, Y = c.y * n + 0.5, R = c.r * n;
  for (let y = Math.ceil(Y - R); y <= Y + R; y++) for (let x = Math.ceil(X - R); x <= X + R; x++) if ((x - X) ** 2 + (y - Y) ** 2 <= R * R) out.push([x, y]);
  return out;
}
function place(steps) {
  const n = flow.n, g = S.raster(shapes, n, flow.nx);
  const moves = shapes.map((s) => {
    const p = poses.find((q) => q.s === s); if (!p) return null;
    let a = s.turn - p.turn; a -= Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
    return { vx: (s.x - p.x) * n / steps, vy: (s.y - p.y) * n / steps, spin: a / steps, cx: s.x * n + 0.5, cy: s.y * n + 0.5 };
  });
  flow.shape(g, shapes.length, moves, probes(n));
  poses = shapes.map((s) => ({ s, x: s.x, y: s.y, turn: s.turn }));
  moving = moves.some((m) => m && (m.vx || m.vy || m.spin));
  dirty = false;
}
let moving = false;
// call after any change to a shape: the measuring starts again
// (`same` means the shapes only moved by themselves, or the picture was rebuilt)
function changed(same) { dirty = true; epoch++; meter.reset(shapes.length); judged = false; if (!same) shown = false; }

// ---------- the clock ----------
let last = 0, owed = 0, lag = 0, slowFrames = 0, frames = 0, tick = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden || !flow) { last = 0; return; }
  const gap = last ? now - last : 16; last = now;
  const dt = Math.min(gap, 40) / 1000;
  watchSpeed(gap);
  glide(dt);
  const n = flow.n, full = PACE * slow * n / M.SPEED;
  owed = Math.min(owed + full * dt, full * 0.04);
  const steps = Math.floor(owed); owed -= steps;
  if (steps > 0) {
    advance(steps);
    const t = steps * M.SPEED / n;
    flow.carry(t, wind * flow.fan); flow.ask({ t, epoch });
  }
  for (const a of flow.collect()) {
    if (a.bad) { flow.begin ? flow.begin(null) : flow.a.still(M.SPEED); dirty = true; continue; }
    pinWind += 0.25 * (a.wind - pinWind);
    if (a.info.epoch !== epoch || held) { feel(a); continue; }
    const k = M.perCoin(n);
    meter.add(a.info.t, a.forces.map((f) => [f[0] * k, -f[1] * k]), a.wind); feel(a);
  }
  flow.paint(look());
  paintTop(dt);
  if (++tick % 6 === 0) numbers();
  if (tick % 3 === 0) pens();
}
// Move the air on. A shape on the move goes there in several small hops, or each jump would ring like a drum.
function advance(steps) {
  const from = poses, went = dirty && shapes.some((s) => { const p = from.find((q) => q.s === s); return p && (p.x !== s.x || p.y !== s.y || p.turn !== s.turn); });
  const hops = went ? Math.max(1, Math.min(4, Math.round(steps / 5))) : 1;
  if (hops === 1) { if (dirty || moving) place(steps); flow.step(steps, wind); return; }
  const to = shapes.map((s) => { const p = from.find((q) => q.s === s) || s; return { x: s.x, y: s.y, turn: s.turn, x0: p.x, y0: p.y, turn0: p.turn }; });
  for (let i = 1, done = 0; i <= hops; i++) {
    const upto = Math.round(steps * i / hops), m = upto - done, f = i / hops; done = upto;
    shapes.forEach((s, j) => { const t = to[j]; s.x = t.x0 + (t.x - t.x0) * f; s.y = t.y0 + (t.y - t.y0) * f; s.turn = t.turn0 + (t.turn - t.turn0) * f; });
    place(m); flow.step(m, wind);
  }
  shapes.forEach((s, j) => { s.x = to[j].x; s.y = to[j].y; s.turn = to[j].turn; });
}
// If frames come too slowly, use a coarser grid, then fewer pixels, then a slower wind.
function watchSpeed(gap) {
  frames++;
  if (frames < 20 || gap > 400) return;
  lag += 0.05 * (gap - lag);
  slowFrames = lag > 21 ? slowFrames + 1 : Math.max(0, slowFrames - 2);
  if (slow < 1 && lag < 18 && frames > 240) { slow = Math.min(1, slow * 1.12); frames = 20; }   // it was only a hiccup: speed up again, bit by bit
  if (slowFrames < 45) return;
  slowFrames = 0; frames = 0; lag = 16;
  if (hash.has('n')) return;
  if (!plain && tier > 0) { tier--; rebuild(); } else if (dprCap > 1.5) { dprCap = 1.5; rebuild(); } else if (dprCap > 1) { dprCap = 1; rebuild(); } else if (slow > 0.4) slow *= 0.75;
}
function rebuild() { build(false); poses = []; changed(true); }

// smoothed pushes for the arrows, live even while a shape is held
let push = [];
function feel(a) {
  const k = M.perCoin(flow.n);
  if (push.length !== a.forces.length) push = a.forces.map(() => [0, 0]);
  a.forces.forEach((f, i) => { push[i][0] += 0.12 * (f[0] * k - push[i][0]); push[i][1] += 0.12 * (f[1] * k - push[i][1]); });
}

// ---------- painting over the ink ----------
function paintTop(dt) {
  const c = ctx, d = top.d;
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, top.width, top.height); lookAt(c, d);
  const u = wide;
  if (game) P.limit(c, G.OFF, u);
  if (game && game.pin) { if (!still.matches) spin += dt * pinWind * 7; else spin += dt * pinWind; P.pinwheel(c, game.pin, spin, u); }
  for (const s of shapes) if (s.raw > 0) P.shape(c, s, u, tall, s === sel && tool === 'move');
  if (held && held.kind === 'draw') pen(c, u);
  shapes.forEach((s, i) => { const f = push[i]; if (f && s.raw > 0 && !(held && held.kind !== 'move')) P.arrow(c, s.x, s.y, squash(f)[0], squash(f)[1], u); });
  if (tool === 'move' && sel && shapes.includes(sel)) handles(c, u);
  if (pointer && tool === 'rub') { c.beginPath(); c.arc(pointer[0], pointer[1], S.RUB, 0, 7); c.lineWidth = 2 / u; c.strokeStyle = P.C.sumi; c.stroke(); c.fillStyle = 'rgba(247,249,248,.45)'; c.fill(); }
}
const squash = ([a, b]) => { const m = Math.hypot(a, b), l = m > 0 ? 0.34 * (1 - Math.exp(-m / 260)) / m : 0; return [a * l, b * l]; };
function pen(c, u) {   // the stroke being drawn, before it becomes part of a shape
  const p = held.shown; if (!p.length) return;
  c.lineCap = c.lineJoin = 'round'; c.lineWidth = 2 * S.PEN; c.strokeStyle = P.C.lacquer; c.beginPath(); c.moveTo(p[0], p[1]);
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke();
}
function knobs() {
  const r = reach(sel) + 34 / wide, inside = (a) => { const x = sel.x + r * Math.cos(a), y = sel.y + r * Math.sin(a), m = 20 / wide; return Math.min(x - m, long - m - x, y - m, 1 - m - y); };
  const best2 = (want) => { let b = want, v = -9; for (let i = 0; i <= 12; i++) for (const s of [1, -1]) { const a = want + s * i * Math.PI / 12, q = Math.min(0, inside(a)) - 0.004 * i; if (q > v + 1e-6) { v = q; b = a; } } return b; };
  const a = best2(tall ? Math.PI * 0.75 : -Math.PI / 4), b = best2(a + Math.PI);
  return { r, turn: [sel.x + r * Math.cos(a), sel.y + r * Math.sin(a)], size: [sel.x + r * Math.cos(b), sel.y + r * Math.sin(b)], b };
}
function handles(c, u) {
  const k = held && held.knobs ? { ...held.knobs } : knobs();
  if (held && held.kind === 'turn') k.turn = held.at; if (held && held.kind === 'size') { k.size = held.at; k.r = Math.hypot(held.at[0] - sel.x, held.at[1] - sel.y); }
  if (held && held.kind === 'move') Object.assign(k, knobs());
  c.setLineDash([4 / u, 6 / u]); c.lineWidth = 1.8 / u; c.strokeStyle = P.C.sumi; c.beginPath(); c.arc(sel.x, sel.y, k.r, 0, 7); c.stroke(); c.setLineDash([]);
  P.knob(c, k.turn[0], k.turn[1], u, 'turn', tall ? -Math.PI / 2 : 0);
  P.knob(c, k.size[0], k.size[1], u, 'size', Math.atan2(k.size[1] - sel.y, k.size[0] - sel.x));
}
function reach(s) { let r = 0; for (const ring of s.outline()) for (let i = 0; i < ring.length; i += 2) r = Math.max(r, Math.hypot(ring[i] - s.cx, ring[i + 1] - s.cy)); return r * s.size; }

// ---------- undo ----------
const past = [];
const snap = () => shapes.map((s) => s.save());
function remember() { past.push(snap()); if (past.length > 60) past.shift(); $('undo').disabled = false; }
function undo() {
  const p = past.pop(); $('undo').disabled = !past.length; if (!p) return;
  shapes = p.map(Shape.load); sel = null; after();
}
function after() { if (lesson) lesson = null; changed(); check(); }

// ---------- hands ----------
let held = null, pointer = null; const down = new Map();
const mine = () => shapes.filter((s) => !s.fixed);
function under(x, y, pad) { let b = null, v = pad; for (const s of shapes) { if (s.fixed) continue; const d = s.away(x, y); if (d < v) { v = d; b = s; } } return b; }
const spot = (e) => { const b = top.getBoundingClientRect(); return toTunnel(e.clientX - b.left, e.clientY - b.top); };
const inBounds = (s) => { s.x = Math.max(0.02, Math.min(long - 0.02, s.x)); s.y = Math.max(0, Math.min(1, s.y)); };

top.addEventListener('pointerdown', (e) => {
  if (e.button > 0) return;
  const [x, y] = spot(e); down.set(e.pointerId, [x, y]); try { top.setPointerCapture(e.pointerId); } catch (q) { /* gone already */ }
  if (e.pointerType === 'touch') e.preventDefault();
  if (down.size === 2) { pinch(); return; }
  if (down.size > 2 || held) return;
  hold(x, y, e.pointerId);
});
function hold(x, y, id) {
  pointer = [x, y];
  if (tool === 'move') {
    if (sel && shapes.includes(sel)) {
      const k = knobs(), near = (p) => Math.hypot(p[0] - x, p[1] - y) < 26 / wide;
      const kind = near(k.turn) ? 'turn' : near(k.size) ? 'size' : null;
      if (kind) { remember(); held = { kind, id, knobs: k, at: [x, y], a0: Math.atan2(y - sel.y, x - sel.x), turn0: sel.turn, r0: Math.hypot(x - sel.x, y - sel.y), size0: sel.size }; start(); return; }
    }
    const s = under(x, y, 22 / wide); sel = s;
    if (s) { remember(); held = { kind: 'move', id, dx: s.x - x, dy: s.y - y, x0: s.x, y0: s.y }; top.classList.add('held'); start(); }
  } else if (tool === 'draw') {
    if (full()) { warn(); return; }
    remember();
    const on = under(x, y, S.PEN);
    held = { kind: 'draw', id, shape: on || new Shape([], { x, y }), fresh: !on, pts: [], shown: [], len: 0, x, y };
    if (held.fresh) { const s = held.shape; s.cx = 0; s.cy = 0; shapes.push(s); }
    dab(x, y); start();
  } else { remember(); held = { kind: 'rub', id, x, y, cuts: new Map(), did: false }; rub(x, y); start(); }
}
function start() { if (lesson) lesson = null; }
const full = () => game && game.most && G.lacquer(shapes) >= game.most * 0.995;
function dab(x, y) {
  const h = held, s = h.shape, r = S.PEN / s.size, a = s.toLocal(h.x, h.y), b = s.toLocal(x, y);
  if (!h.pts.length) { h.pts.push(...b); s.dab(false, r, b[0], b[1], b[0], b[1]); h.shown.push(x, y); }
  else { s.dab(false, r, a[0], a[1], b[0], b[1]); h.pts.push(...b); h.shown.push(x, y); h.len += Math.hypot(x - h.x, y - h.y); }
  h.x = x; h.y = y;
  // the shape's middle must not wander while the pen is down, or the stroke would bend
  const cx = s.cx, cy = s.cy, X = s.x, Y = s.y; s.settle(true); s.cx = cx; s.cy = cy; s.x = X; s.y = Y;
  changed();
}
function rub(x, y) {
  const h = held;
  for (const s of mine()) {
    const r = S.RUB / s.size, a = s.toLocal(h.x, h.y), b = s.toLocal(x, y);
    if (s.distance(x, y) > S.RUB && s.distance(h.x, h.y) > S.RUB) { h.cuts.delete('last'); continue; }
    s.dab(true, r, a[0], a[1], b[0], b[1]);
    const list = h.cuts.get(s) || []; h.cuts.set(s, list); list.push(['rub', r, ...a, ...b]);
    const cx = s.cx, cy = s.cy, X = s.x, Y = s.y; s.settle(true); s.cx = cx; s.cy = cy; s.x = X; s.y = Y; h.did = true;
  }
  h.x = x; h.y = y; if (h.did) changed();
}
top.addEventListener('pointermove', (e) => {
  const evs = e.getCoalescedEvents && held && held.kind === 'draw' ? e.getCoalescedEvents() : [e];
  for (const v of evs.length ? evs : [e]) {
    const [x, y] = spot(v); if (down.has(e.pointerId)) down.set(e.pointerId, [x, y]);
    if (e.pointerType !== 'touch' || down.size) pointer = [x, y];
    if (!held) continue;
    if (held.kind === 'pinch') { squeeze(); continue; }
    if (held.id !== e.pointerId) continue;
    drag(x, y);
  }
});
function drag(x, y) {
  const h = held;
  if (h.kind === 'move') { sel.x = x + h.dx; sel.y = y + h.dy; inBounds(sel); changed(); }
  else if (h.kind === 'turn') { h.at = [x, y]; sel.turn = nearest(h.turn0 + Math.atan2(y - sel.y, x - sel.x) - h.a0, sel.turn); changed(); }
  else if (h.kind === 'size') { h.at = [x, y]; resize(sel, h.size0 * Math.hypot(x - sel.x, y - sel.y) / Math.max(0.01, h.r0)); }
  else if (h.kind === 'draw') {
    let nx = Math.max(0, Math.min(long, x)), ny = Math.max(0, Math.min(1, y));
    const d = Math.hypot(nx - h.x, ny - h.y); if (d < 0.004) return;
    // lay the line in short pieces, so the lacquer runs out in the right place
    const k = Math.ceil(d / 0.012), x0 = h.x, y0 = h.y;
    for (let i = 1; i <= k; i++) { if (full()) { warn(); release(); return; } dab(x0 + (nx - x0) * i / k, y0 + (ny - y0) * i / k); }
  } else if (h.kind === 'rub') rub(x, y);
}
const nearest = (a, b) => a - 2 * Math.PI * Math.round((a - b) / (2 * Math.PI));   // the same angle, without a jump of a whole turn
function resize(s, k) {
  let v = Math.max(0.6, Math.min(3, k));
  const r = reach(s) / s.size; v = Math.min(v, Math.max(0.6, 0.62 / r));
  if (game && game.most) { const rest = G.lacquer(shapes.filter((q) => q !== s)), one = s.raw / G.COINAREA * 100; v = Math.min(v, Math.max(0.6, Math.sqrt(Math.max(0.01, game.most - rest) / one))); }
  s.size = v; changed();
}
function pinch() {   // two fingers on a shape: move, turn and stretch it together
  const [a, b] = [...down.values()], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
  if (held && held.kind === 'draw') { if (held.len < 0.05) { if (held.fresh) shapes.pop(); held = null; const p = past.pop(); if (p) shapes = p.map(Shape.load); changed(); } else release(); }
  const s = under(a[0], a[1], 0.03) || under(b[0], b[1], 0.03) || under(mx, my, 0.05) || (tool === 'move' ? sel : null);
  if (!s) return;
  if (!held) remember();
  sel = s; held = { kind: 'pinch', a: Math.atan2(b[1] - a[1], b[0] - a[0]), d: Math.hypot(b[0] - a[0], b[1] - a[1]), dx: s.x - mx, dy: s.y - my, turn0: s.turn, size0: s.size }; start();
}
function squeeze() {
  const v = [...down.values()]; if (v.length < 2) return;
  const [a, b] = v, h = held;
  sel.turn = nearest(h.turn0 + Math.atan2(b[1] - a[1], b[0] - a[0]) - h.a, sel.turn);
  sel.x = (a[0] + b[0]) / 2 + h.dx; sel.y = (a[1] + b[1]) / 2 + h.dy; inBounds(sel);
  resize(sel, h.size0 * Math.hypot(b[0] - a[0], b[1] - a[1]) / Math.max(0.02, h.d));
}
for (const n of ['pointerup', 'pointercancel']) top.addEventListener(n, (e) => { down.delete(e.pointerId); if (e.pointerType === 'touch') pointer = null; if (held && (held.id === e.pointerId || (held.kind === 'pinch' && down.size < 2))) release(); });
top.addEventListener('pointerleave', () => { if (!held) pointer = null; });
function release() {
  const h = held; held = null; top.classList.remove('held'); if (!h) return;
  if (h.kind === 'draw') finishStroke(h);
  else if (h.kind === 'rub') { if (!h.did) { past.pop(); $('undo').disabled = !past.length; return; } finishRub(h); }
  else if (h.kind === 'move' && h.x0 === sel.x && h.y0 === sel.y) { past.pop(); $('undo').disabled = !past.length; return; }
  after(); if (h.kind === 'draw') told('draw');
}
function finishStroke(h, close = true) {
  const s = h.shape, r = S.PEN / s.size, p = h.pts.slice(), n = p.length;
  const gap = Math.hypot(p[0] - p[n - 2], p[1] - p[n - 1]) * s.size, nearly = h.len > 0.12 && gap < 0.055 && gap < h.len * 0.3 && !full();
  if (close && nearly) { s.dab(false, r, p[n - 2], p[n - 1], p[0], p[1]); p.push(p[0], p[1]); }   // nearly a loop: close it
  s.ops.push(['line', r, ...p]); s.fill(); s.settle();
  // a new line that touches an older shape becomes part of it
  if (h.fresh) for (const o of shapes) if (o !== s && !o.fixed) {
    let touch = false; for (let i = 0; i < h.shown.length && !touch; i += 2) if (o.distance(h.shown[i], h.shown[i + 1]) < S.PEN * 0.8) touch = true;
    if (touch) { const q = []; for (let i = 0; i < p.length; i += 2) q.push(...o.toLocal(...s.toTunnel(p[i], p[i + 1]))); o.apply(['line', S.PEN / o.size, ...q]); o.settle(); shapes.splice(shapes.indexOf(s), 1); break; }
  }
  // filling a loop can use more lacquer than is left: leave the loop open, or take the stroke back
  if (game && game.most && G.lacquer(shapes) > game.most * 1.02) {
    const before = past[past.length - 1], at = shapes.indexOf(s); if (!before) return;
    shapes = before.map(Shape.load);
    if (close && nearly && (h.fresh || at >= 0)) {
      const t = h.fresh ? new Shape([], { x: s.x, y: s.y }) : shapes[at];
      if (h.fresh) { const [X, Y] = [h.shown[0], h.shown[1]]; t.cx = h.pts[0]; t.cy = h.pts[1]; t.x = X; t.y = Y; shapes.push(t); }
      for (let i = 0; i < h.pts.length; i += 2) { const k = Math.max(0, i - 2); t.dab(false, r, h.pts[k], h.pts[k + 1], h.pts[i], h.pts[i + 1]); }
      h.shape = t; finishStroke(h, false);
    } else { past.pop(); $('undo').disabled = !past.length; spill = true; }
  }
}
let spill = false;
function finishRub(h) {
  for (const [s, cuts] of h.cuts) {
    s.ops.push(...cuts);
    const parts = s.pieces().filter((q) => q.area > S.LEAST), i = shapes.indexOf(s);
    if (!parts.length) { shapes.splice(i, 1); if (sel === s) sel = null; continue; }
    if (s.pieces().length === 1) { s.settle(); continue; }
    const kids = parts.slice(0, 6).map((q) => { const k = Shape.load(s.save()); k.cx = s.cx; k.cy = s.cy; k.apply(['keep', q.x, q.y]); k.settle(); return k; });
    shapes.splice(i, 1, ...kids); if (sel === s) sel = kids[0];
  }
}

// ---------- shapes that glide by themselves ----------
let glides = [];
function glideTo(s, to, time = 0.9) { glides = glides.filter((g) => g.s !== s); glides.push({ s, from: { x: s.x, y: s.y, turn: s.turn }, to: { x: s.x, y: s.y, turn: s.turn, ...to }, t: 0, time: still.matches ? 0.05 : time }); }
function glide(dt) {
  if (!glides.length) return;
  for (const g of glides) { g.t = Math.min(1, g.t + dt / g.time); const e = g.t * g.t * (3 - 2 * g.t); for (const k of ['x', 'y', 'turn']) g.s[k] = g.from[k] + (g.to[k] - g.from[k]) * e; }
  glides = glides.filter((g) => g.t < 1 && shapes.includes(g.s)); changed(true); if (!glides.length) check();
}
// put ready-made shapes in the tunnel. They slide in a little, as if set down by hand, which also starts the whirlpools
function put(list) { shapes = list; poses = []; for (const s of list) if (!s.fixed) { const y = s.y; s.y += 0.05; poses.push({ s, x: s.x, y: s.y, turn: s.turn }); glideTo(s, { y }, 0.45); } sel = null; push = []; changed(); }

// ---------- words ----------
let actions = [];
function say(html, acts = []) {
  const key = html + acts.map((a) => a[0]).join('|'); if (say.key === key) return; say.key = key;
  $('note').innerHTML = html; actions = acts;
  const box = $('acts'); box.replaceChildren(...acts.map(([label, fn]) => { const b = document.createElement('button'); b.className = 'act'; b.textContent = label; b.onclick = () => { say.key = null; fn(); }; return b; }));
}
const aloud = (t) => { $('live').textContent = t.replace(/<[^>]+>/g, ''); };
let topic = 'hello', lesson = null, game = null, judged = false, shown = false, tries = 0, lastTry = null, mood = 'goal';
function talk(k) {
  topic = k; const i = T.ORDER.indexOf(k), next = T.ORDER[i + 1];
  say(T.FIRST[k], next ? [[k === 'hello' ? 'What do the lines show?' : 'Next', () => talk(k === 'hello' ? 'fast' : next === 'fast' && seenFast ? 'end' : next)]] : [['Challenges', () => sheet('games')]]);
  if (k === 'fast') seenFast = true;
}
let seenFast = false;
function told(what) { if (!game && !lesson && what === 'draw' && (topic === 'hello' || topic === 'fast')) talk('drag'); }

// lessons: look, change one thing, compare
function teach(l) {
  leave(true); remember(); lesson = { l, step: 0, a: null }; put(l.make()); topic = 'end';
  const s = lesson; say(`<b>${l.name}.</b> ${l.one}`, [[l.act, () => act(s)]]); aloud(l.one);
}
function act(s) {
  if (lesson !== s) { teach(s.l); return; }
  const l = s.l;
  if (!s.a) { s.hurry = true; say(`<b>${l.name}.</b> First let the wind settle, so there is something to compare with.`); return; }
  s.step = 1; remember();
  if (l.edit) { l.edit(shapes); shapes.forEach((q) => { q.path = null; }); changed(); }
  if (l.add) { const more = l.add(); shapes = more.concat(shapes); for (const q of more) { const x = q.x; q.x -= 0.12; glideTo(q, { x }, 0.6); } changed(); }
  if (l.move) l.move(shapes).forEach((to, i) => glideTo(shapes[i], to));
  say(`<b>${l.name}.</b> Give the wind a moment to settle, then we will compare.`);
}
function lessonTick() {
  const s = lesson; if (!s || glides.length) return;
  if (s.step === 0 && meter.ready) { s.a = meter.read(); if (s.hurry) { act(s); return; } }
  if (s.step === 1 && meter.ready) {
    s.step = 2; const b = meter.read(), a = s.a || b, t = l2(s.l, a, b);
    say(`<b>${s.l.name}.</b> ${t}`, [['More shapes', () => sheet('shapes')], ['Again', () => teach(s.l)]]); aloud(t);
  }
}
const l2 = (l, a, b) => (a.each.length ? l.two(a, b) : '');

// ---------- challenges ----------
function play(c) {
  leave(true); remember(); game = c; tries = 0; lastTry = null; mood = 'goal'; wind = 1; $('speed').value = 100; $('speed').disabled = true;
  put(c.given ? c.given() : []); setTool('draw');
  $('dragbox').hidden = $('liftbox').hidden = true; $('rule').hidden = false; $('judge').textContent = c.judge;
  check(); aloud(`${c.name}. ${c.goal}`);
}
function leave(quiet) { if (!game) return; game = null; $('dragbox').hidden = $('liftbox').hidden = false; $('rule').hidden = true; $('tag').hidden = true; $('speed').disabled = false; if (!quiet) { put(S.READY.coin()); talk('end'); } }
let warnAt = 0; function warn() { warnAt = performance.now(); check(); }
// what the note says during a challenge
function check() {
  const c = game; if (!c) return;
  const got = best[c.id], own = shapes.filter((s) => !s.fixed), blot = own.length ? c.all(shapes) : null;
  const used = Math.round(G.lacquer(shapes)); $('tag').hidden = false;
  $('tag').textContent = c.most ? `Lacquer ${used} of ${c.most}` : `Lacquer ${used}, at least ${c.least}`;
  if (mood === 'hint') { say(`<b>${c.name}.</b> ${c.hint}`, [['Goal', goal], ...(tries >= 1 || got ? [['Show one way', showOne]] : [])]); return; }
  if (spill) { spill = false; say(`<b>${c.name}.</b> Filling that loop would take more lacquer than you have, so the line was taken back.`, [['Hint', hint]]); return; }
  if (performance.now() - warnAt < 1500) { say(`<b>${c.name}.</b> That is all the lacquer: ${used} of ${c.most}. Rub some out, or undo, to change your shape.`, [['Hint', hint]]); return; }
  if (own.length && blot) { say(`<b>${c.name}.</b> ${blot}`, [['Hint', hint], ['Leave', () => leave()]]); return; }
  if (judged && mood === 'verdict') return;
  if (shown && !judged) { say(`<b>${c.name}.</b> This way reaches the pass mark. It is far from the best way. See what you can change.`, [['Hint', hint], ['Leave', () => leave()]]); return; }
  mood = 'goal';
  say(`<b>${c.name}.</b> ${c.goal}`, [['Hint', hint], ...(got && got.s ? [['My best', () => { remember(); put(got.s.map(Shape.load)); shown = false; after(); }]] : []), ['Leave', () => leave()]]);
}
function hint() { mood = 'hint'; check(); }
function goal() { mood = 'goal'; check(); }
function showOne() { remember(); mood = 'goal'; put([...(game.given ? game.given() : []), ...game.answers.pass()]); shown = true; check(); }
function judge() {
  const c = game; if (!c || judged || held || glides.length) return;
  if (!shapes.some((s) => !s.fixed) || c.all(shapes) || !meter.ready) return;
  judged = true; const v = Math.round(c.value(meter.read(), shapes)), was = best[c.id], pass = G.reaches(c, v, c.pass), hard = G.reaches(c, v, c.hard);
  const num = String(v).replace('-', '\u2212'); tries++; lastTry = v;
  if (shown) { mood = 'verdict'; const t = `This way measures ${num}. The pass mark is ${c.pass}. Change something and see if you can do better.`; say(`<b>${c.name}.</b> ${t}`, [['Goal', goal]]); aloud(t); return; }
  const better = G.beats(c, v, was && was.v);
  if (better) { best[c.id] = { v, pass: pass || !!(was && was.pass), hard: hard || !!(was && was.hard), s: snap() }; store.put(best); }
  const cmp = !was ? '' : better ? ` Your best was ${Math.round(was.v)}, so this is your new best.` : Math.abs(v - was.v) < 0.5 ? ' That matches your best.' : ` Your best is still ${Math.round(was.v)}.`;
  const t = hard ? `${num}. That passes the hard mark of ${c.hard}.${cmp}` : pass ? `${num}. You passed.${cmp} The hard mark is ${c.hard}.` : `${num}. The pass mark is ${c.pass}.${cmp}`;
  mood = 'verdict';
  const i = G.LIST.indexOf(c), next = G.LIST.slice(i + 1).concat(G.LIST.slice(0, i)).find((q) => !(best[q.id] && best[q.id].pass));
  const acts = [];
  if (pass && next) acts.push(['Next challenge', () => play(next)]); else if (pass) acts.push(['All challenges', () => sheet('games')]);
  if (!pass) acts.push(['Hint', hint]); if (!pass && tries >= 2) acts.push(['Show one way', showOne]);
  acts.push(['Goal', goal]);
  say(`<b>${c.name}.</b> ${t}`, acts); aloud(t);
}

// ---------- numbers ----------
const fmt = (v) => { const n = Math.round(v); return (n < 0 ? '\u2212' : '') + Math.abs(n); };
function numbers() {
  lessonTick(); judge();
  const r = meter.read(), ready = meter.age > 0.25;
  if (game) {
    const own = shapes.some((s) => !s.fixed), ok = own && !game.all(shapes), v = (own ? ok : game.given || game.pin) && ready ? game.value(r, shapes) : null, got = best[game.id];
    $('value').textContent = v === null ? '\u2013' : fmt(v);
    const cv = $('ruler');
    P.ruler(cv, { ends: game.ends, pass: game.pass, hard: game.hard, best: got ? got.v : null, last: lastTry, live: v, done: ok && !held ? Math.min(1, meter.age / (M.SETTLE + M.WATCH)) : 0, state: held || judged ? '' : meter.waiting ? 'settling' : meter.done < 1 ? 'measuring' : 'still changing', font: getComputedStyle(document.body).fontFamily });
    cv.setAttribute('aria-label', `Pass mark ${game.pass}, hard mark ${game.hard}${got ? `, your best ${Math.round(got.v)}` : ''}${lastTry !== null ? `, last try ${Math.round(lastTry)}` : ''}`);
    return;
  }
  if (!shapes.length) { $('drag').textContent = $('lift').textContent = '0'; return; }
  if (!ready) return;
  const q = lesson && lesson.l.each && r.each[1] ? r.each[1] : r;
  $('drag').textContent = fmt(q.drag); $('lift').textContent = fmt(q.lift);
}
const ink = { drag: [], lift: [] }; let penTime = 0, penLast = -1;
function pens() {
  if (game) return;
  const which = lesson && lesson.l.each ? [push[1] || [0, 0]] : push;
  const d = which.reduce((a, f) => a + f[0], 0), l = -which.reduce((a, f) => a + f[1], 0);
  penTime += 0.05; ink.drag.push([penTime, d]); ink.lift.push([penTime, l]);
  for (const k of ['drag', 'lift']) while (ink[k].length > 130) ink[k].shift();
  const hi = Math.max(150, ...ink.drag.map((q) => q[1])) * 1.1, lo = Math.min(0, ...ink.drag.map((q) => q[1])), m = Math.max(70, ...ink.lift.map((q) => Math.abs(q[1]))) * 1.1;
  P.trace($('dragtrace'), ink.drag, lo, hi, 0, 6.5); P.trace($('lifttrace'), ink.lift, -m, m, 0, 6.5);
}

// ---------- the sheet: shapes, challenges, about ----------
let sheetKind = null, opener = null;
const mini = (list, box) => {   // a small picture of some shapes
  let x0 = 9, y0 = 9, x1 = -9, y1 = -9, d = '';
  for (const s of list) { const b = s.bounds(); x0 = Math.min(x0, b.x0); y0 = Math.min(y0, b.y0); x1 = Math.max(x1, b.x1); y1 = Math.max(y1, b.y1); for (const r of s.outline()) { for (let i = 0; i < r.length; i += 4) { const p = s.toTunnel(r[i], r[i + 1]); d += (i ? 'L' : 'M') + p.map((v) => v.toFixed(4)).join(' '); } d += 'Z'; } }
  const w = Math.max(x1 - x0, 0.15) * 1.08, h = Math.max(y1 - y0, 0.15) * 1.08; return `<svg viewBox="${(x0 + x1 - w) / 2} ${(y0 + y1 - h) / 2} ${w} ${h}" aria-hidden="true"${box || ''}><path d="${d}"/></svg>`;
};
const MARK = {
  none: '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="13" stroke="#7d8aa3"/></svg>',
  pass: '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="13" stroke="#8c1d3f" stroke-width="2.4"/><circle cx="20" cy="20" r="7" stroke="#8c1d3f" stroke-width="2.4"/></svg>',
  hard: '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="14" fill="#8c1d3f" stroke="none"/><circle cx="20" cy="20" r="9" stroke="#f3f5f4" stroke-width="1.6"/><circle cx="20" cy="20" r="4.500" stroke="#f3f5f4" stroke-width="1.6"/></svg>',
};
const ABOUT = () => `
<p>The air here is a real simulation, not a drawing of one. The tunnel is cut into about ${(flow.nx * flow.n / 1000).toFixed(0)} thousand cells. Each cell holds nine numbers for how much air is moving in each direction. Many times a second every cell passes its air to its neighbours and mixes what arrives. Whirlpools are not drawn in: they happen.</p>
<h3>Drag and lift</h3>
<p>We add up every push the air gives the edge of your shape. Both numbers are on one scale: the coin in the normal wind has a drag of 100. Use them to compare one shape with another. Do not use them to design an aeroplane.</p>
<h3>What is true to life, and what is not</h3>
<p>This wind is flat: it can go round your shape but never over it. It is also a small, slow wind. The coin is like a wire 3 millimetres thick in a gentle draught of 1 metre a second. Big, fast things follow other rules, and some shapes change places.</p>
<p>The tunnel walls are close, so wide shapes score more drag than they would outdoors. A fast computer uses smaller cells than a slow phone, so the same shape can score a few percent more or less on another screen.</p>
<p>If a shape blocks nearly the whole tunnel, the fan cannot keep up and the wind drops, as it would in a real tunnel.</p>
<h3>How we checked it</h3>
<p>Between two plates the simulated air flows in the exact curve that theory gives. Behind a round post it sheds whirlpools at the published rhythm. The drag comes out about six percent above the published figure for a tunnel of the same width.</p>
<h3>The look</h3>
<p>The lines follow suminagashi, the Japanese craft of floating ink on water, and the old smoke tunnels where engineers first photographed the wind.</p>`;
function sheet(kind) {
  const same = sheetKind === kind; for (const k of ['shapes', 'games', 'about']) $('b-' + k).setAttribute('aria-expanded', String(!same && k === kind));
  if (same || !kind) { $('sheet').hidden = true; sheetKind = null; if (opener) opener.focus({ preventScroll: true }); return; }
  sheetKind = kind; opener = $('b-' + kind); const box = $('sheet-body'); $('sheet').hidden = false; box.scrollTop = 0;
  $('sheet-title').textContent = { shapes: 'Shapes', games: 'Challenges', about: 'About the numbers' }[kind];
  if (kind === 'shapes') {
    box.innerHTML = '<ul class="pick"></ul>';
    for (const l of T.LIST) { const li = document.createElement('li'), b = document.createElement('button'); const pic = l.add ? l.add().concat(l.make()) : l.make(); b.innerHTML = mini(pic) + `<span>${l.name}</span>`; b.onclick = () => { sheet(null); teach(l); }; li.append(b); box.firstChild.append(li); }
  } else if (kind === 'games') {
    const got = G.LIST.filter((c) => best[c.id] && best[c.id].pass).length, h = G.LIST.filter((c) => best[c.id] && best[c.id].hard).length;
    box.innerHTML = `<p>${got ? `Passed ${got} of 8. Hard marks: ${h}.` : 'Eight things to make the wind do. Each has a pass mark and a hard mark, and the simulation is the judge.'} Shapes are made of <b>lacquer</b>. The coin takes 100.</p><ul class="games"></ul>`;
    for (const c of G.LIST) { const g = best[c.id], li = document.createElement('li'), b = document.createElement('button'); b.innerHTML = `${MARK[g && g.hard ? 'hard' : g && g.pass ? 'pass' : 'none']}<span><b>${c.name}</b><small>${c.short}</small></span><span class="got">${g ? `best ${fmt(g.v)}` : ''}<small>pass ${c.pass}, hard ${c.hard}</small></span>`; b.onclick = () => { sheet(null); play(c); }; li.append(b); box.lastChild.append(li); }
    if (game) { const b = document.createElement('button'); b.className = 'act'; b.textContent = 'Leave this challenge and draw freely'; b.onclick = () => { sheet(null); leave(); }; box.append(b); }
  } else box.innerHTML = ABOUT();
  $('shut').focus({ preventScroll: true });
}

// ---------- buttons and keys ----------
function setTool(t) { tool = t; for (const k of ['draw', 'rub', 'move']) $('t-' + k).setAttribute('aria-pressed', String(k === t)); top.dataset.tool = t; if (t === 'move' && !(sel && shapes.includes(sel))) sel = mine()[0] || null; }
for (const k of ['draw', 'rub', 'move']) $('t-' + k).onclick = () => setTool(k);
$('undo').onclick = undo; $('undo').disabled = true;
$('clear').onclick = () => { if (!mine().length) return; remember(); shapes = shapes.filter((s) => s.fixed); sel = null; after(); };
$('b-shapes').onclick = () => sheet('shapes'); $('b-games').onclick = () => sheet('games'); $('b-about').onclick = () => sheet('about'); $('shut').onclick = () => sheet(null);
$('speed').oninput = (e) => { wind = e.target.value / 100; e.target.setAttribute('aria-valuetext', wind === 1 ? 'normal' : `${e.target.value} percent of normal`); changed(); };
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && sheetKind) { sheet(null); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { undo(); e.preventDefault(); return; }
  if (document.activeElement !== top || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key;
  if (k === 'd' || k === 'r' || k === 'm') { setTool({ d: 'draw', r: 'rub', m: 'move' }[k]); return; }
  if (!sel || !shapes.includes(sel)) sel = mine()[0] || null;
  if (!sel) return;
  const st = e.shiftKey ? 0.05 : 0.012; let dx = 0, dy = 0;
  if (k === 'ArrowLeft') dx = -st; else if (k === 'ArrowRight') dx = st; else if (k === 'ArrowUp') dy = -st; else if (k === 'ArrowDown') dy = st;
  if (dx || dy) { remember(); setTool('move'); const [a, b] = tall ? [dy, -dx] : [dx, dy]; sel.x += a; sel.y += b; inBounds(sel); }
  else if (k === ',' || k === '.') { remember(); setTool('move'); sel.turn += (k === ',' ? -1 : 1) * 0.06; }
  else if (k === '+' || k === '=' || k === '-') { remember(); setTool('move'); resize(sel, sel.size * (k === '-' ? 0.95 : 1.05)); }
  else if (k === 'Delete' || k === 'Backspace') { remember(); shapes.splice(shapes.indexOf(sel), 1); sel = null; }
  else return;
  e.preventDefault(); after();
});
let sizing = 0;
new ResizeObserver(() => { clearTimeout(sizing); sizing = setTimeout(() => { const b = $('tunnel').getBoundingClientRect(); if (flow && b.width > 60 && b.height > 60 && (Math.abs(b.width - W) > 1 || Math.abs(b.height - H) > 1)) { build(false); shapes.forEach(inBounds); poses = []; changed(true); flow.paint(look()); } }, 120); }).observe($('tunnel'));

open(); setTool('draw'); changed(); talk('hello'); paintTop(0);
window.TUNNEL = { get flow() { return flow; }, get shapes() { return shapes; }, get meter() { return meter; }, get game() { return game; }, get tier() { return plain ? 'plain ' + tier : TIERS[tier]; }, get best() { return best; }, get lag() { return lag; }, get pace() { return slow; }, play, teach, view: () => ({ W, H, tall, wide, long }) };
// show the first picture at once, then measure the machine, then let the wind go
requestAnimationFrame(() => setTimeout(() => { tune(); requestAnimationFrame(frame); }, 0));
})();
