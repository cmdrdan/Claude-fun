/* The loop: input, walking, what you are looking at, time, saving. The practices plug in here. */
(function (root) {
'use strict';
const T = root.THREE, { Ink: I, Land: L, Yard: Y, Hands: H, Ui: U, Rules } = root, $ = U.$, KEY = 'the-grain-valley', less = matchMedia('(prefers-reduced-motion: reduce)'), calm = { get matches() { return look.sway === null || look.sway === undefined ? less.matches : !look.sway; } }; /* less motion: as the device asks, until the player says otherwise */
T.ColorManagement.enabled = false;
const you = new Rules.Person(), me = { x: 3, y: 0, z: 10.4, yaw: .2, pitch: -.03, vy: 0, zone: 0, phase: 0, speed: 0, eye: 1.62, lean: 0, load: 0 }, look = {}, flags = {}; /* flags: what has happened in the story; saved */
let R, cam, scene, mode = null, freeMouse = false, started = false, last = 0, W = 1, HH = 1, shadeAt = -1, near = null, dpr = 1, slow = 0; const keys = {}, on = {}, every = [], parts = {};
/* the hour: play starts at nine in the morning */
const hourNow = () => (9 + you.t) % 24;

/* ---------- plugging in ----------
   Game.on(kind, { label(place) -> string or null, act(place) })   what a place offers
   Game.every(fn(dt))                                              runs each frame while playing
   Game.enter(m) / Game.leave()                                    a practice takes over: m = { name, update(dt), pointer(kind,x,y,dx,dy), key(code,down), end(), walk: true if you may still walk, still: true if time stands still, hold: true if Escape cannot end it } */
const api = {
  you, me, flags, look, keys, calm, lean: { x: 0, y: 0 }, turnBy: (x, y) => turnBy(x, y), on: (k, h) => (on[k] = h), every: f => every.push(f), hourNow, day: () => Math.floor((you.t + 5) / 24), get mode() { return mode; }, get small() { return small; }, get scene() { return scene; }, get cam() { return cam; }, get renderer() { return R; }, get started() { return started; }, parts,
  enter(m) { if (mode) api.leave(); if (!m.walk) U.letGo(); mode = m; document.body.dataset.mode = m.name || ''; document.body.classList.toggle('busy', !m.walk); U.prompt(null); return m; }, leave() { const m = mode; mode = null; document.body.dataset.mode = ''; document.body.classList.remove('busy'); U.help(''); if (m && m.end) m.end(); },
  /* a panel or a question needs the pointer */
  free(yes) { freeMouse = yes; if (!yes && again) { again = false; lock(); } if (yes) { if (document.pointerLockElement) { again = true; gave = true; document.exitPointerLock(); } for (const k in keys) keys[k] = false; stick.x = stick.y = 0; } },
  /* turn to look at a point, smoothly: returns nothing, runs over `secs` */
  face(x, y, z, secs = .45, soft) { const dx = x - me.x, dz = z - me.z, yaw = Math.atan2(-dx, -dz), pitch = Math.atan2(y - (me.y + me.eye), Math.hypot(dx, dz)); turn = { y0: me.yaw, y1: me.yaw + Math.atan2(Math.sin(yaw - me.yaw), Math.cos(yaw - me.yaw)), p0: me.pitch, p1: pitch, t: 0, secs, soft }; },
  put(x, y, z, yaw, zone) { if (y === undefined || y === null) y = L.h(x, z); me.x = x; me.y = y; me.z = z; me.vy = 0; if (yaw !== undefined) me.yaw = yaw; if (zone !== undefined) me.zone = zone; }, save, wipe, hour: h => { shadeAt = -1; you.t += ((h - hourNow()) % 24 + 24) % 24; }, start, resize, shade: () => { shadeAt = -1; api.shades++; },
  /* a meaningful use, with everything that follows from it. Practices call this and nothing else */
  use(event, target, rating) { const r = you.use(event, target, rating); for (const f of used) f(event, r, target); return r; }, used: f => used.push(f),
};
const used = []; let turn = null;

/* ---------- saving ---------- */
const extra = {}; api.keep = (name, get, set) => (extra[name] = { get, set });
function pack() { const c = root.Climb && root.Climb.at, a = c ? { x: c.L.foot.x, y: c.L.floor, z: c.L.foot.z } : me, o = { v: 2, you: you.save(), me: { x: a.x, y: a.y, z: a.z, yaw: me.yaw, zone: me.zone }, flags, look, tone: H.st.tone, wear: L.packWear(), more: {} }; for (const k in extra) o.more[k] = extra[k].get(); return o; }
function save() {
  if (!started || flags.lab) return;
  const warning = $('#saveWarning');
  try {
    localStorage.setItem(KEY, JSON.stringify(pack()));
    warning.hidden = true;
  } catch (e) {
    warning.hidden = false;
  }
}
function read() { if (/[?&]lab/.test(location.search) || flags.visit) return null; try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
function unpack(o) { if (!o || o.v !== 2 || !you.load(o.you)) return false; const at = o.me || { x: 2.8, z: 9.5, yaw: .32 }; Object.assign(me, { x: +at.x || 0, y: +at.y || 0, z: +at.z || 0, yaw: +at.yaw || 0, zone: +at.zone || 0 }); Object.assign(flags, o.flags); api.settings(o.look); if (H.TONES.includes(o.tone)) H.tone(o.tone); if (root.Spring) root.Spring.ground(); if (o.wear) L.unpackWear(o.wear); for (const k in extra) if (o.more && o.more[k]) try { extra[k].set(o.more[k]); } catch (e) { /* that part starts afresh */ } return true; }
function wipe() { try { if (!flags.lab) localStorage.removeItem(KEY); } catch (e) { /* nothing kept */ } started = false; location.reload(); }

/* ---------- input ---------- */
const stick = { x: 0, y: 0, id: null, ox: 0, oy: 0 }, drag = { id: null, x: 0, y: 0, moved: 0, at: 0 }; const view = $('#view');
const turnBy = (dx, dy) => { if (Math.abs(dx) + Math.abs(dy) < .5) return; /* browsers send moves of no length, too */ if (turn && turn.soft) turn = null; const k = .0023 * look.speed; me.yaw -= dx * k; me.pitch = Math.max(-1.45, Math.min(1.45, me.pitch - dy * k * (look.invert ? -1 : 1))); };
/* when the page takes hold of the mouse, its first report can be a jump of half the screen; that is not you looking round, and neither is a lone leap later on */
let heldAt = 0, wasBig = 0; document.addEventListener('pointerlockchange', () => { heldAt = performance.now(); if (document.pointerLockElement) { hadIt = true; gave = false; /* it was asked for before a question came up: the question needs it more */ if (freeMouse) { again = gave = true; document.exitPointerLock(); } return; } const mine = gave; gave = false; if (mine || !hadIt || !started || U.open()) return;
  /* the browser keeps the first press of Escape for itself, and lets go of the mouse: that press was meant for the game */ if (!mode || mode.walk) { again = true; escAt = performance.now(); menu(); } else if (document.hasFocus() && mode.name !== 'lock' && !mode.hold) { escAt = performance.now(); api.leave(); } else if (document.hasFocus() && mode.hold && mode.menu) { again = true; escAt = performance.now(); menu(); } });
let again = false, gave = false, hadIt = false, escAt = -1e9;
const mouseTurn = e => { const big = Math.hypot(e.movementX, e.movementY), lone = big > 420 && wasBig < 40; if (big) wasBig = big; if (lone || performance.now() - heldAt < 160) return; turnBy(e.movementX, e.movementY); };
const lock = () => { if (U.touch() || (root.Pad && root.Pad.on) || freeMouse || !view.requestPointerLock) return; try { const p = view.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* dragging also turns the view */ } };
function inputs() {
  addEventListener('keydown', e => { if (!started || e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'Escape') { if (performance.now() - escAt < 300) return; if (U.open()) { U.close(); e.preventDefault(); } else if (mode && !mode.walk) { if (!mode.hold) api.leave(); else if (mode.menu) menu(); } else menu(); return; } if (U.open() || freeMouse || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target.tagName) && e.code !== 'KeyE') return; if (/^(Arrow|Space|Tab)/.test(e.code)) e.preventDefault(); if (e.repeat) return; keys[e.code] = true; if (mode && mode.key && mode.key(e.code, true)) return; if (e.code === 'KeyQ' && mode && !mode.walk && mode.out && mode.act) { mode.act(); return; } if (e.code === 'KeyE' || e.code === 'Enter') act(); if (e.code === 'Space') U.skip(true); if (e.code === 'KeyM') (parts.map || menu)(); });
  addEventListener('keyup', e => { keys[e.code] = false; if (mode && mode.key) mode.key(e.code, false); }); addEventListener('blur', () => { for (const k in keys) { if (keys[k] && mode && mode.key) mode.key(k, false); keys[k] = false; } save(); });
  view.addEventListener('pointerdown', e => { if (!started) return; if (e.pointerType !== 'pen') document.body.classList.toggle('touch', e.pointerType === 'touch'); view.focus({ preventScroll: true }); if (mode && mode.pointer && !(mode.walk && e.pointerType === 'touch' && e.clientX < W * .42)) { mode.pointer('down', e.clientX, e.clientY, 0, 0, e); if (mode && mode.menu && e.pointerType === 'mouse') lock(); if (!mode || !mode.walk) return; }
    if (e.pointerType === 'touch' && e.clientX < W * .42 && stick.id === null) { stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; stick.far = 0; stick.at = performance.now(); const s = $('#stick'); s.style.left = e.clientX - s.offsetWidth / 2 + 'px'; s.style.bottom = 'auto'; s.style.top = e.clientY - s.offsetHeight / 2 + 'px'; return; } if (drag.id === null) Object.assign(drag, { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, at: performance.now() }); if (e.pointerType === 'mouse') lock(); });
  addEventListener('pointermove', e => { if (!started) return; const locked = document.pointerLockElement === view; if (mode && mode.pointer && e.pointerId !== stick.id) { mode.pointer('move', e.clientX, e.clientY, e.movementX || 0, e.movementY || 0, e); if (!mode || !mode.walk) return; } if (e.pointerId === stick.id) { const dx = e.clientX - stick.ox, dy = e.clientY - stick.oy, l = Math.hypot(dx, dy), m = Math.min(1, l / 48); stick.far = Math.max(stick.far, l); stick.x = l ? dx / l * m : 0; stick.y = l ? dy / l * m : 0; $('#stick i').style.transform = `translate(${stick.x * 40}px, ${stick.y * 40}px)`; return; } if (locked) mouseTurn(e); else if (e.pointerId === drag.id) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy); turnBy(dx * (e.pointerType === 'touch' ? 2.1 : 1.6), dy * (e.pointerType === 'touch' ? 1.9 : 1.6)); } });
  const up = e => { if (mode && mode.pointer && e.pointerId !== stick.id) mode.pointer('up', e.clientX, e.clientY, 0, 0, e); if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; const s = $('#stick'); s.style.left = s.style.top = s.style.bottom = ''; $('#stick i').style.transform = ''; /* a short tap is a tap, on this side too */ if (e.type === 'pointerup' && stick.far < 9 && performance.now() - stick.at < 300 && !mode) { if (!U.skip(true)) act(); } } if (e.pointerId === drag.id) { drag.id = null; if (e.type === 'pointerup' && e.pointerType === 'touch' && drag.moved < 9 && performance.now() - drag.at < 350 && !mode) { if (!U.skip(true)) act(); } } }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  view.addEventListener('contextmenu', e => e.preventDefault()); $('#prompt').addEventListener('click', () => { if (mode && !mode.walk) mode.act && mode.act(); else act(); view.focus({ preventScroll: true }); }); $('#say').addEventListener('click', () => U.skip(true)); $('#menuB').addEventListener('click', () => menu()); $('#mapB').addEventListener('click', () => { if (started && !U.open() && parts.map) parts.map(); }); $('#actB').addEventListener('click', () => mode && mode.act && mode.act());
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => {
    last = performance.now();
    took.length = 0;
    smoothSeconds = 0;
    if (document.hidden) save();
  });
  addEventListener('pagehide', save);
}
/* where hands go, things grow smooth and bright: every use counts, and it is kept with the game */
const SOFT = /^(folk|brassman|innfire|smith|innbar|handwash|sheep|cup|notice|shelf|tower|towerdown|rest)$/; function handled(p, k = 1) { if (p.who || p.line || p.g || SOFT.test(p.kind) || !Number.isFinite(p.x)) return; const R = flags.rub || (flags.rub = {}), q = R[p.id] || (R[p.id] = [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2), 0]); q[3] = Math.min(60, q[3] + k); rubT = 0; } let rubT = 0;
const shine = n => .16 + .84 * (1 - Math.exp(-n / 9)); function rubbed(dt) { if ((rubT -= dt) > 0) return; rubT = .4; const R = flags.rub, u = root.Ink.U.uRub.value; let l = []; if (R && !me.zone) { for (const k in R) { const q = R[k], d = Math.hypot(q[0] - me.x, q[2] - me.z); if (d < 14) l.push([d, q]); } l.sort((a, b) => a[0] - b[0]); } u.forEach((v, i) => { const q = l[i] && l[i][1]; if (q) v.set(q[0], q[1], q[2], shine(q[3]) * Math.min(1, (14 - l[i][0]) / 4)); else v.set(0, -99, 0, 0); }); }
api.handled = handled; api.shine = shine; api.ticking = rubbed;
function act() { if (freeMouse || U.open() || U.dim() || (mode && !mode.walk)) return; if (near) { const h = on[near.kind]; if (h) { acts++; const at = near; h.act(at); handled(at); } } } let acts = 0; Object.defineProperties(api, { acts: { get: () => acts }, turning: { get: () => !!turn } });

/* ---------- walking ---------- */
const RAD = .3, BIN = 8; function floorAt(x, z, y) { let best = -50; for (const f of Y.floors) if (f.zone === me.zone && !f.off && x > f.x0 - .05 && x < f.x1 + .05 && z > f.z0 - .05 && z < f.z1 + .05) { const h = f.at ? f.at(x, z) : f.y; if (h <= y + .46 && h > best) best = h; } return best; }
/* what is solid, sorted into squares of 8 m, so that a whole valley costs no more than a yard. People carry theirs about with them (moves: true) */
let bins = null, binned = 0, movers = []; function sortSolids() { bins = new Map(); movers = []; binned = Y.solids.length; for (const s of Y.solids) { if (s.moves) { movers.push(s); continue; } const r = s.r || 0, rd = s.round || s.box, x0 = rd ? s.x - r : s.x0, x1 = rd ? s.x + r : s.x1, z0 = rd ? s.z - r : s.z0, z1 = rd ? s.z + r : s.z1; for (let j = Math.floor((z0 - .4) / BIN); j <= Math.floor((z1 + .4) / BIN); j++) for (let i = Math.floor((x0 - .4) / BIN); i <= Math.floor((x1 + .4) / BIN); i++) { const k = i * 4096 + j; if (!bins.has(k)) bins.set(k, []); bins.get(k).push(s); } } } api.sortSolids = () => (bins = null);
const none = [], solidsAt = (x, z) => { if (!bins || binned !== Y.solids.length) sortSolids(); return bins.get(Math.floor(x / BIN) * 4096 + Math.floor(z / BIN)) || none; };
/* pushes a round body of radius rad out of whatever it stands in */
/* still: only what always stands there, and not people or sheep */ function push(x, z, y, zone = me.zone, rad = RAD, self, still) { for (let k = 0; k < 3; k++) for (const list of still ? [solidsAt(x, z), movers.filter(s => s.lies)] : [solidsAt(x, z), movers]) for (const s of list) { if (!s.on || s === self || s.zone !== zone || y > s.y1 - .12 || y + 1.6 < s.y0) continue; if (s.round) { const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz), m = s.r + rad; if (d < m && d > 1e-5) { x = s.x + dx / d * m; z = s.z + dz / d * m; } continue; } if (s.box) { const dx = x - s.x, dz = z - s.z; let u = dx * s.c - dz * s.s, w = dx * s.s + dz * s.c; const cu = Math.max(-s.hw, Math.min(u, s.hw)), cw = Math.max(-s.hd, Math.min(w, s.hd)), eu = u - cu, ew = w - cw, d = Math.hypot(eu, ew); if (d >= rad) continue; if (d > 1e-5) { u = cu + eu / d * rad; w = cw + ew / d * rad; } else if (s.hw - Math.abs(u) < s.hd - Math.abs(w)) u = Math.sign(u || 1) * (s.hw + rad); else w = Math.sign(w || 1) * (s.hd + rad); x = s.x + u * s.c + w * s.s; z = s.z - u * s.s + w * s.c; continue; } const cx = Math.max(s.x0, Math.min(x, s.x1)), cz = Math.max(s.z0, Math.min(z, s.z1)), dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz); if (d >= rad) continue; if (d > 1e-5) { x = cx + dx / d * rad; z = cz + dz / d * rad; } else { const a = x - s.x0, b = s.x1 - x, c = z - s.z0, e = s.z1 - z, m = Math.min(a, b, c, e); if (m === a) x = s.x0 - rad; else if (m === b) x = s.x1 + rad; else if (m === c) z = s.z0 - rad; else z = s.z1 + rad; } } return [x, z]; } api.push = push; api.floorAt = floorAt;
/* one small step: not up a cliff, not into deep water, not over the edge of the valley */
const EDGE = 196; let toldEdge = 0; function stepTo(nx, nz, side) { const [x, z] = push(nx, nz, me.y); if (me.zone === 0) { if (Math.abs(x) > EDGE || Math.abs(z) > EDGE) { if (!toldEdge--) { toldEdge = 900; U.say('That way is over the hills, and a long time.'); } return; } const a = L.h(me.x, me.z), b = L.h(x, z), d = Math.hypot(x - me.x, z - me.z), on = me.y < a + .3; if (on && d > 1e-4 && b > a && L.slope(x, z) > 1.02) { /* too steep to walk up: you go along it instead */ if (side) { if (b - a < d * .1) { me.x = x; me.z = z; } return; } const e = .8, gx = L.h(x + e, z) - L.h(x - e, z), gz = L.h(x, z + e) - L.h(x, z - e), g = Math.hypot(gx, gz) || 1, up = ((x - me.x) * gx + (z - me.z) * gz) / g; if (up <= 0) { me.x = x; me.z = z; return; } stepTo(x - gx / g * up * 1.02, z - gz / g * up * 1.02, true); return; } if (L.depth(x, z) > .85 && me.y < L.water(x, z) + .3 && L.depth(x, z) > L.depth(me.x, me.z)) return; } me.x = x; me.z = z; }
/* wedged in: there are places that one can slide down into and not walk out of. Whoever pushes for two seconds and gets nowhere, in any direction, climbs back to where they came from */
let out = null, crumbs = [], tried = 0, tx0 = 1e9, tz0 = 0; function roomy(x, z, y, want) { const was = [me.x, me.y, me.z, toldEdge], S = .35, seen = new Set(), q = [[x, z, y]], key = (a, b) => Math.round((a - x) / S) + ',' + Math.round((b - z) / S); toldEdge = 900; seen.add('0,0'); while (q.length && seen.size < want) { const [a, b, c] = q.shift(); for (let i = 0; i < 8 && seen.size < want; i++) { me.x = a; me.z = b; me.y = c; const vx = Math.cos(i * PI4) * S / 3, vz = Math.sin(i * PI4) * S / 3; for (let k = 0; k < 4; k++) { stepTo(me.x + vx, me.z + vz); const f = floorAt(me.x, me.z, me.y); if (f > -49) me.y = f; } const k = key(me.x, me.z); if (!seen.has(k)) { seen.add(k); q.push([me.x, me.z, me.y]); } } } [me.x, me.y, me.z, toldEdge] = was; return seen.size >= want; }
const PI4 = Math.PI / 4; function wedged() { const here = me.y; if (roomy(me.x, me.z, me.y, 34)) return false; const good = (x, z, far) => { const q = Math.hypot(x - me.x, z - me.z); if (q < .8 || q > 16 || far && q > 7 || Math.abs(x) > EDGE - 1 || Math.abs(z) > EDGE - 1 || L.depth(x, z) > .5) return false; const y = Math.max(L.h(x, z), floorAt(x, z, L.h(x, z) + .3)), [a, b] = push(x, z, y); return Math.hypot(a - x, b - z) < .02 && roomy(x, z, y, 260); }; let to = null; for (let i = crumbs.length - 1; i >= 0 && !to; i--) if (good(...crumbs[i], true)) to = crumbs[i]; for (let r = 1; r < 16 && !to; r += .8) for (let i = 0; i < 20 && !to; i++) { const p = [me.x + Math.cos(i * .314) * r, me.z + Math.sin(i * .314) * r]; if (good(...p)) to = p; } if (!to) return false; const d = Math.hypot(to[0] - me.x, to[1] - me.z); out = { x: me.x, z: me.z, y: here, to, t: 0, T: Math.min(3.2, .7 + d * .34) }; return true; } api.wedged = () => !!out;
function climbOut(dt) { out.t += dt; const k = Math.min(1, out.t / out.T), e = k * k * (3 - 2 * k), x = out.x + (out.to[0] - out.x) * e, z = out.z + (out.to[1] - out.z) * e, g = Math.max(L.h(x, z), floorAt(x, z, L.h(x, z) + .3)); me.x = x; me.z = z; me.vy = 0; me.y += (Math.max(g, out.y + (g - out.y) * Math.min(1, k * 4)) - me.y) * Math.min(1, dt * 12); me.dip = .22 * Math.sin(k * Math.PI); me.going = 1.2; stride += dt * 1.6; if (stride > .72) { stride = 0; parts.step && parts.step({ x, z, run: false, dense: 0, worn: 0, rough: true, zone: 0, y: me.y, wet: false }); } if (k === 1) { me.y = g; crumbs = [[x, z]]; out = null; U.say('You climb out on all fours. It is not elegant. It is out.'); } }
let stride = 0, treadAt = 0, left = false, wasHeld = false, steady = false; function walk(dt) {
  if (out) { if (me.zone || mode && !mode.walk) out = null; else return climbOut(dt); }
  if (!freeMouse) { const tx = (keys.ArrowRight || keys.KeyL ? 1 : 0) - (keys.ArrowLeft || keys.KeyJ ? 1 : 0), ty = (keys.KeyI ? 1 : 0) - (keys.KeyK ? 1 : 0); if (tx) me.yaw -= tx * dt * 1.9 * look.speed; if (ty) me.pitch = Math.max(-1.45, Math.min(1.45, me.pitch + ty * dt * 1.4 * look.speed)); }
  let fx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + stick.x + api.lean.x, fz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + stick.y + api.lean.y; const l = Math.hypot(fx, fz); if (l > 1) { fx /= l; fz /= l; } if (freeMouse || (mode && !mode.walk)) fx = fz = 0;
  const held = keys.ShiftLeft || keys.ShiftRight; if (held && !wasHeld) steady = !steady; wasHeld = held; if (look.run === 'once' && !l) steady = false; const push = Math.max(Math.hypot(stick.x, stick.y), Math.hypot(api.lean.x, api.lean.y)), run = push > .92 || (push ? false : look.run === 'always' ? !held : look.run === 'once' ? steady : held), dense = you.axes.Frame, afoot = !me.zone && me.y < L.h(me.x, me.z) + .08, worn = afoot ? Y.wornAt(me.x, me.z) : .5, wade = afoot ? Math.min(.6, L.depth(me.x, me.z)) : 0, go = (run && !me.slowed ? 4.9 : 2.8) * (1 - .1 * dense) * (.88 + .32 * worn) * (me.load ? .82 : 1) * (1 - .8 * wade) * (me.drag || 1), c = Math.cos(me.yaw), s = Math.sin(me.yaw); const vx = (fx * c + fz * s) * go, vz = (-fx * s + fz * c) * go, ox = me.x, oz = me.z; const n = Math.max(1, Math.ceil(Math.hypot(vx, vz) * dt / .12)); for (let i = 0; i < n; i++) stepTo(me.x + vx * dt / n, me.z + vz * dt / n);
  const fl = floorAt(me.x, me.z, me.y); if (fl > -49) { if (me.y > fl + .02) { me.vy -= 15 * dt; me.y = Math.max(fl, me.y + me.vy * dt); if (me.y === fl) { const hit = -me.vy; me.vy = 0; if (hit > 3) { me.dip = Math.min(.5, hit * .05); parts.land && parts.land(hit); } } } else { me.y += (fl - me.y) * Math.min(1, dt * 14); me.vy = 0; } }
  const gone = Math.hypot(me.x - ox, me.z - oz), sp = dt > 0 ? gone / dt : 0; me.speed += (Math.min(1.7, sp / 2.7) - me.speed) * Math.min(1, dt * 10); me.going = sp; me.running = run && sp > 3; stride += gone; const len = (me.running ? 1.05 : .72) * (1 + .06 * dense); me.phase += gone / len * Math.PI; if (stride > len) { stride = Math.min(stride - len, len * .5); if (me.y - fl < .05) parts.step && parts.step({ x: me.x, z: me.z, run: me.running, dense, worn, rough: !me.zone && Y.isRough(me.x, me.z), zone: me.zone, y: me.y, wet: wade > .05 }); if (!me.zone && root.Prints && Math.abs(me.y - L.h(me.x, me.z)) < .16) root.Prints.step(me.x, me.z, me.yaw, left = !left); } /* pushing, and getting nowhere */ if (!l || me.zone || me.y > L.h(me.x, me.z) + .3 || Math.hypot(me.x - tx0, me.z - tz0) > 1.2) { if (l || me.zone) { if (!me.zone && L.slope(me.x, me.z) < .8 && L.depth(me.x, me.z) < .3 && me.y < L.h(me.x, me.z) + .3) { const c = crumbs[crumbs.length - 1]; if (!c || Math.hypot(c[0] - me.x, c[1] - me.z) > 1.2) { crumbs.push([me.x, me.z]); if (crumbs.length > 14) crumbs.shift(); } } tx0 = me.x; tz0 = me.z; tried = 0; } } else if ((tried += dt) > 1.9) { tried = 0; wedged(); } treadAt += gone; if (treadAt > .3) { treadAt = 0; if (afoot) Y.tread(me.x, me.z, (me.load ? 17 : 12) * (1 + .3 * dense)); }
}

/* ---------- what you are looking at ---------- */
/* is there something solid between your eyes and a place? The last of the way is not asked: things are fixed to walls and stand on tables */
const holds = (s, x, z) => { if (s.round) return Math.hypot(x - s.x, z - s.z) < s.r; if (s.box) { const u = x - s.x, w = z - s.z; return Math.abs(u * s.c - w * s.s) < s.hw && Math.abs(u * s.s + w * s.c) < s.hd; } return x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1; };
const blocked = p => { const a = cam.position, dx = p.x - a.x, dy = p.y - a.y, dz = p.z - a.z, d = Math.hypot(dx, dz), n = Math.ceil((d - .75) / .12); for (let i = 1; i <= n; i++) { const t = i * .12 / d, x = a.x + dx * t, z = a.z + dz * t, y = a.y + dy * t; for (const s of solidsAt(x, z)) if (s.on && s.zone === me.zone && y <= s.y1 && y >= s.y0 && holds(s, x, z) && !holds(s, p.x, p.z)) return true; } return false; };
const dir = new T.Vector3(), to = new T.Vector3(); function seek() { cam.getWorldDirection(dir); let best = null, bs = 1e9; for (const p of Y.places) { if (p.off || (p.zone || 0) !== me.zone || !on[p.kind]) continue; to.set(p.x - cam.position.x, p.y - cam.position.y, p.z - cam.position.z); const d = to.length(); if (d > p.reach) continue; const a = -(p.pull || 0) + Math.acos(Math.min(1, Math.max(-1, to.dot(dir) / d))), wide = (p.wide || .32) + (p.who && U.touch() ? .22 : 0); if (a > wide + .16 / Math.max(.5, d)) continue; const s = a + d * (p.flat ? .006 : .06); if (s < bs) { const t = on[p.kind].label(p); if (!t || (!p.through && blocked(p))) continue; bs = s; best = p; best.text = t; } } near = best; const out = mode && !mode.walk && !U.touch() && !U.open() && !freeMouse && mode.out; if (out) U.prompt(typeof out === 'function' ? out() : out, 'Q'); else U.prompt(best && !U.open() && !freeMouse && (!mode || mode.walk) ? best.text : null); }

/* ---------- the menu ---------- */
const more = []; api.menuItem = (text, f, light) => more.push({ text, f, light });
function menu() { if (U.open() || !started) return; save(); U.panel('The Grain', (b, close) => { b.append(U.el('p', 'keys', mode && mode.help && mode.help() ? mode.help() : root.Pad && root.Pad.on ? root.Pad.menu() : U.touch() ? 'Left thumb walks. Drag on the right to look. Tap to use what you look at.' : 'W A S D to walk, Shift to run, mouse to look, E to use what you look at. M opens the map, Escape this page. Space moves speech on, Q leaves what you are doing. Without a mouse: arrows walk and turn, I and K look up and down.')); const s = U.el('div', 'stack'); s.append(U.button('Back to the valley', () => close())); for (const m of more) { const text = typeof m.text === 'function' ? m.text() : m.text; if (text) s.append(U.button(text, () => { close(); setTimeout(m.f, 0); }, 'btn light')); } s.append(U.button('Settings', () => { close(); setTimeout(() => root.Settings.page(menu), 0); }, 'btn light')); if (flags.visit) s.append(U.button('Back to the guide', () => root.Visit.back(), 'btn light')); else s.append(U.button('Start again', () => { close(); setTimeout(startAgain, 0); }, 'btn light')); b.append(s); }); }
/* the last button of the menu undoes everything, so it is asked on another page, where the first button keeps it all */
function startAgain() { U.panel('Start again', (b, close) => { const born = performance.now(); b.append(U.el('p', 'big', 'Your hands, your names, the paths you wore and everything you made would be forgotten. They cannot be got back.')); const s = U.el('div', 'stack'); s.append(U.button('Keep everything', () => { if (performance.now() - born > 350) close(); }), U.button('Forget it all, and begin again', () => { if (performance.now() - born > 900) wipe(); }, 'btn light')); b.append(s); }); }
api.menu = menu; /* the mouse was ours and is loose now */ Object.defineProperty(api, 'loose', { get: () => hadIt && !U.touch() && !(root.Pad && root.Pad.on) && !freeMouse && !document.pointerLockElement && (!mode || !!mode.walk) }); api.blocked = p => blocked(p);

/* ---------- drawing ---------- */
function resize() { W = innerWidth; HH = innerHeight; const small = Math.min(W, HH) < 560; dpr = Math.min(devicePixelRatio || 1, small ? 2 : 1.75) * api.scale; R.setPixelRatio(dpr); R.setSize(W, HH, false); cam.aspect = W / HH; cam.fov = api.fov(); cam.updateProjectionMatrix(); H.fitTo(W / HH, cam.fov); const o = $('#over'); o.width = Math.round(W * Math.min(2, devicePixelRatio || 1)); o.height = Math.round(HH * Math.min(2, devicePixelRatio || 1)); if (mode && mode.resize) mode.resize(); }
api.scale = 1; api.fov = () => (W < HH ? 78 : W / HH < 1.5 ? 68 : 62) + (look.wide ? W < HH ? 7 : 11 : 0); const best = () => { let v = 0; for (const s of you.tables.skills) v = Math.max(v, you.skills[s.Name]); return Math.min(1, v / 40); };
/* one step of the game's life, without drawing it: tests call this to play faster than the clock */
function advance(dt) {
  const still = U.open() || (mode && mode.still); if (started && !still) { const hrs = dt / 60 * you.tune('GameHoursPerRealMinute', 1) * (api.pace || 1); you.pass(hrs); L.heal(hrs); if (turn) { turn.t += dt; const q = Math.min(1, turn.t / turn.secs), e = q * q * (3 - 2 * q); me.yaw = turn.y0 + (turn.y1 - turn.y0) * e; me.pitch = turn.p0 + (turn.p1 - turn.p0) * e; if (q >= 1) turn = null; } if (!mode || mode.walk) walk(dt); else { me.speed *= Math.exp(-dt * 8); me.going = 0; } if (mode && mode.update) mode.update(dt); for (const f of every) f(dt); }
  rubbed(dt); U.tick(dt); me.dip = (me.dip || 0) * Math.exp(-dt * 6);
}
api.advance = advance;
/* hours go by at once: practices settle, grass grows back, and everybody else's feet go on */
api.shades = 0; api.sleep = hours => { you.pass(hours); L.heal(hours); if (root.People) root.People.passed(hours); shadeAt = -1; };
/* look and press, as a player would: says what was offered, and takes it */
api.says = p => (on[p.kind] ? on[p.kind].label(p) : null); Object.defineProperty(api, 'near', { get: () => near, configurable: true });
api.press = (take = true) => { cam.position.set(me.x, me.y + me.eye, me.z); cam.rotation.set(me.pitch, me.yaw, 0, 'YXZ'); cam.updateMatrixWorld(); seek(); const t = near ? near.text : null; if (take && near) act(); return t; };
const ahead = new T.Vector3(); let shadeX = 1e9, shadeZ = 0, wideX = 1e9, wideZ = 0, small = false, lodK = 1; api.coverAt = { x: 30, y: 22, z: 176, yaw: .16, pitch: -.08 };
// Prefer cheaper shadows and distant foliage before losing screen detail.
const took = [], scales = [1, .85, .72, .6, .5];
let ease = 0, scaleIndex = 0, smoothSeconds = 0;
function lighter(k) {
  ease = k;
  I.U.uLite.value = small || k > 0 ? 1 : 0;
  lodK = (small ? .7 : 1) * (k > 1 ? .7 : 1);
  wideX = 1e9;
}
api.lighter = lighter;

function easier(raw) {
  took.push(raw);
  if (took.length < 45) return;
  took.sort((a, b) => a - b);
  const mid = took[22];
  smoothSeconds = mid < .022 ? smoothSeconds + mid * took.length : 0;
  took.length = 0;
  const floor = small ? 1 : 0;
  if (mid >= .0335) {
    if (ease < 2) return lighter(Math.max(ease, floor) + 1);
    if (scaleIndex === scales.length - 1) return;
    scaleIndex++;
  } else {
    if (smoothSeconds < 5) return;
    smoothSeconds = 0;
    if (!scaleIndex) {
      if (ease > floor) lighter(ease - 1);
      return;
    }
    scaleIndex--;
  }
  api.scale = scales[scaleIndex];
  resize();
}

// Test moving casters against the last near shadow projection, including
// room for their height. Keep the final movement pending until it is drawn.
let shadowDirty = false, lastShadow = -Infinity;
const caster = new T.Vector3();
api.shadowMotion = (x, z, radius = 3) => {
  if (shadowDirty) return;
  caster.set(x, L.h(x, z) + 1, z).applyMatrix4(I.U.uShadeM.value);
  if (Math.max(Math.abs(caster.x), Math.abs(caster.y)) <= 1 + radius / I.nearRadius) {
    shadowDirty = true;
  }
};

function updateShadows(now, hour, position) {
  cam.getWorldDirection(ahead);
  const focus = api.glass || position;
  const sx = api.glass ? focus.x : focus.x + ahead.x * 11;
  const sz = api.glass ? focus.z : focus.z + ahead.z * 11;
  const sun = Math.floor(hour * 8);
  const wide = sun !== shadeAt || Math.hypot(focus.x - wideX, focus.z - wideZ) > (api.glass ? 14 : 30);
  const shifted = Math.hypot(sx - shadeX, sz - shadeZ) > 3;
  const active = started && !U.open() && !(mode && mode.still);
  if (active && parts.moving) api.shadowMotion(Y.leaf.position.x, Y.leaf.position.z);
  const moving = active && shadowDirty && now - lastShadow >= 1000 / 15;
  if (wide || shifted || moving) {
    lastShadow = now;
    shadowDirty = false;
    shadeAt = sun;
    shadeX = sx;
    shadeZ = sz;
    if (wide) {
      wideX = focus.x;
      wideZ = focus.z;
    }
    L.lod(focus.x, focus.z, lodK);
    I.shadows(R, scene, { x: sx, y: L.h(sx, sz), z: sz }, wide, small ? 1536 : 2048);
  }
  if (L.grassDetail) L.grassDetail(focus.x, focus.z, ease > 1);
}
function frame(now) { if (coverLost) return; requestAnimationFrame(frame); picture(now); }
/* one picture. The very first one is made for its own sake, before anybody looks */
function picture(now, only) {
  const raw = (now - last) / 1000;
  last = now;
  if (document.hidden && !only) return;
  // Keep practice and walking steps close to 60 Hz, with at most six
  // updates after a stall. Poll buttons and draw just once per picture.
  const dt = only ? 0 : Math.min(.1, Math.max(0, raw));
  const steps = Math.max(1, Math.round(dt * 60));
  I.U.uTime.value += dt;
  if (root.Pad) root.Pad.tick(dt);
  if (started && !U.open() && raw > 0 && raw < .6) easier(raw);
  for (let i = 0; i < steps; i++) advance(dt / steps);
  const bob = calm.matches ? 0 : 1, w = 1 + .5 * you.axes.Frame; if (!started) { const c = api.coverAt; cam.position.set(c.x, c.y, c.z); cam.rotation.set(c.pitch, c.yaw + (calm.matches ? 0 : Math.sin(now / 9000) * .03), 0, 'YXZ'); } else if (!(mode && mode.camera && mode.camera(cam, dt))) { cam.position.set(me.x, me.y + me.eye - (me.dip || 0) - Math.abs(Math.sin(me.phase)) * .028 * me.speed * w * bob, me.z); cam.rotation.set(me.pitch, me.yaw, me.lean + Math.sin(me.phase) * .0035 * me.speed * w * bob, 'YXZ'); } cam.updateMatrixWorld();
  const h = started ? hourNow() : api.coverHour, P = cam.position; I.hour(h); const lantern = (1 - I.light.day) * (me.dark || 1); I.lamp(0, P.x - .2, P.y - .35, P.z, 3.2, started ? (.10 + .62 * lantern) * (1 - I.light.day) : 0); I.U.uIn.value += (((me.zone || (parts.roofed && parts.roofed())) ? 1 : 0) - I.U.uIn.value) * Math.min(1, dt * 3); I.U.uPool.value += ((!me.zone && root.Town && root.Town.indoors && root.Town.indoors() ? .8 : 0) - I.U.uPool.value) * Math.min(1, dt * 3); parts.lamps && parts.lamps(h);
  /* the picture of the shadows is taken again when you have gone some way, when the sun has moved, and when somebody walks near you */
  updateShadows(now, h, P);
  if (root.Snow) root.Snow.look(R, scene, P);
  L.upload(R);
  H.update(dt, cam, you.axes, best(), me); if (started) seek(); R.clear(); R.render(scene, cam); if (started && !(mode && mode.noHands)) { R.clearDepth(); R.render(H.scene, cam); }
}

/* ---------- beginning ---------- */
function start(fresh) { if (started || coverLost) return; $('#cover').hidden = true; document.body.classList.remove('outside'); started = true; if (!me.zone && !(me.y > L.h(me.x, me.z) - 3)) me.y = L.h(me.x, me.z); for (const f of begun) f(fresh); view.focus({ preventScroll: true }); save(); }
const begun = []; api.begun = f => begun.push(f); api.coverHour = 17.6;
/* The card is asked for all the programs that it will draw with at once, those of the first picture before the others: it can make them side by side, where the browser knows how. Asked for one by one, each of them would be waited for in the middle of a picture. The page is shown when the first picture is ready */
function progress(value, label) {
  if (coverLost) return;
  $('#progress').value = value;
  if (label) $('#stage').textContent = label;
}

// Give the browser a chance to paint between synchronous world builders.
async function stage(value, label) {
  if (coverLost) return;
  progress(value, label);
  if (root.scheduler && root.scheduler.yield) await root.scheduler.yield();
  else await new Promise(resolve => setTimeout(resolve, 0));
}

let coverLost = false;
function lostCover() {
  if (started || coverLost) return;
  coverLost = true;
  for (const id of ['#begin', '#skipB', '#setB', '#tones', '#progress']) $(id).hidden = true;
  $('#loading').hidden = false;
  $('#stage').textContent = 'The browser lost its graphics connection. Reload to try again.';
  $('#loading').append(U.button('Reload', () => location.reload(), 'btn'));
}

function prepare(done) {
  const had = new Set(), first = [], rest = [], hands = [], pick = l => o => { const m = o.material; if (!m || Array.isArray(m)) return; const k = m.uuid + (o.isInstancedMesh ? 'i' : ''); if (!had.has(k)) { had.add(k); l.push(o); } }; let open = true; const show = () => { if (open) { open = false; done(); } }, tell = k => { if (open) progress(65 + 30 * k); }, gl = R.getContext(), many = gl.getExtension('KHR_parallel_shader_compile'), ask = (l, s) => l.map(o => (many ? R.compileAsync(o, cam, s) : R.compile(o, cam, s)));
  /* a little of it, then a moment for the page, until there is no more of it */ const bit = (n, f, then) => { let i = 0; const go = () => { if (!open) return; try { const t = performance.now(); while (i < n && performance.now() - t < 40) f(i++); } catch (e) { show(); return; } tell(n ? i / n : 1); setTimeout(i < n ? go : then, 0); }; go(); };
  /* the first picture is the dearest one: everything goes over to the card with it, and many cards finish a program only when it is used. It is made behind the words, all at once (in pieces it takes longer), and then the page asks now and then whether the card has done it */ const paint = () => { if (!open) return; progress(96, 'Painting the first view'); setTimeout(() => { if (!open) return; let m = null; try { picture(performance.now(), true); m = gl.fenceSync && gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); } catch (e) { show(); return; } const look = () => { if (!open) return; if (m && gl.getSyncParameter(m, gl.SYNC_STATUS) !== gl.SIGNALED && !gl.isContextLost()) setTimeout(look, 50); else { if (m) gl.deleteSync(m); show(); } }; look(); }, 30); };
  try { scene.updateMatrixWorld(); scene.traverseVisible(pick(first)); scene.traverse(pick(rest)); const a = ask(first, scene); ask(rest, scene); H.scene.traverse(pick(hands)); ask(hands, H.scene); let n = 0; if (many) { for (const p of a) p.then(() => tell(++n / a.length)); Promise.all(a).then(paint, paint); } else { /* a machine that makes them one after the other: it is asked for one at a time, so that the page can say how far it is */ const l = R.info.programs.slice(); bit(l.length, i => gl.getProgramParameter(l[i].program, gl.LINK_STATUS), paint); } setTimeout(show, 30000); } catch (e) { show(); } }
async function boot() {
  await stage(5, 'Preparing the canvas');
  if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch'); try { R = new T.WebGLRenderer({ canvas: view, antialias: true, powerPreference: 'high-performance' }); if (!R.capabilities.isWebGL2) { $('#progress').hidden = true; $('#stage').textContent = 'This browser is too old to paint the valley (it has no WebGL 2), so the game cannot start.'; $('#begin').hidden = true; return; } } catch (e) { $('#progress').hidden = true; $('#stage').textContent = 'This browser cannot draw 3D pictures (WebGL is off), so the game cannot start.'; $('#begin').hidden = true; return; }
  view.addEventListener('webglcontextlost', lostCover);
  R.outputColorSpace = T.LinearSRGBColorSpace; R.autoClear = false; scene = new T.Scene(); cam = new T.PerspectiveCamera(62, 1, .05, 1700); small = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 560; lodK = small ? .7 : 1; if (small) I.U.uLite.value = 1;
  await stage(10, 'Shaping the valley');
  L.shape();
  scene.add(I.sky, Y.build());
  H.init();
  await stage(20, 'Building the village');
  let slice = performance.now();
  for (const [i, build] of api.ready.entries()) {
    build(scene);
    if (performance.now() - slice > 40) {
      await stage(20 + 20 * (i + 1) / api.ready.length);
      slice = performance.now();
    }
  }
  await stage(40, 'Growing the woods');
  const made = L.build(scene, small ? { tufts: 64, step: .42 } : {});
  scene.add(made.group);
  for (const s of made.solids) Y.solids.push(s);
  await stage(55, 'Settling the village');
  for (const f of api.after) f(scene);
  resize();
  inputs();
  await stage(65, 'Painting the valley');
  const visit = root.Visit && root.Visit.here; if (visit) root.Visit.set();
  const go = data => { const o = data && data.v === 2 ? data : read(), had = (() => { try { return unpack(o); } catch (e) { return false; } })(); if (had) $('#begin').textContent = 'Back into the valley'; if (visit) { $('#begin').textContent = 'Go there'; $('#cover .title p').textContent = visit.name; } const tb = $('#tones'); tb.textContent = ''; const lab = U.el('span', '', had ? '' : 'Your hands:'); if (!had && !visit) { tb.append(lab); H.TONES.forEach((c, i) => { const b = U.button('', () => { H.tone(c); [...tb.querySelectorAll('button')].forEach(x => x.setAttribute('aria-pressed', x === b)); }, ''); b.style.background = c; b.setAttribute('aria-label', 'Skin tone ' + (i + 1) + ' of ' + H.TONES.length); b.setAttribute('aria-pressed', c === H.st.tone); tb.append(b); }); } for (const id of ['#begin', '#skipB', '#setB']) $(id).hidden = true; if (!had && !visit) { me.x = 2.8; me.z = 9.5; me.yaw = .5; } const skipB = $('#skipB'); skipB.addEventListener('click', () => { flags.skipped = 1; start(true); lock(); }); $('#begin').addEventListener('click', () => { start(!had && !visit); lock(); }); const claude = root.claude; if (claude && claude.hot && claude.hot.snapshot) claude.hot.snapshot(pack); const on = data && data.v === 2 && data.on; if (on) start(false); const show = () => {
    if (coverLost || R.getContext().isContextLost()) return lostCover();
    progress(100); $('#loading').hidden = true;
    if (root.Pad && navigator.getGamepads) $('#padHint').hidden = false;
    $('#begin').hidden = false; $('#setB').hidden = !root.Settings; if (root.Visit) root.Visit.door($('#guideA')); skipB.hidden = had || visit || !root.Train; last = performance.now(); requestAnimationFrame(frame); setInterval(save, 10000); }; if (on || new URLSearchParams(location.search).has('lab')) show(); else prepare(show); };
  const lab = new URLSearchParams(location.search); if (lab.has('lab')) { /* a way to begin anywhere, for making and testing: ?lab&at=x,z,yaw,pitch,y&zone=0&h=14&skill=Lockwork:20&axis=Hands:.6 */
    go(null); const n = (k, f) => (lab.get(k) || '').split(',').filter(Boolean).forEach(q => { const [a, b] = q.split(':'); f(a, +b); }); n('skill', (a, b) => { you.skills[a] = b; you.peak[a] = b; }); n('axis', (a, b) => (you.axes[a] = b)); flags.lab = true; start(false); if (lab.has('h')) api.hour(+lab.get('h')); if (lab.has('at')) { const [x, z, yaw = 0, pitch = 0, y] = lab.get('at').split(',').map(Number); api.put(x, y, z, yaw, +(lab.get('zone') || 0)); me.pitch = pitch; } return; }
  const c = root.claude; if (c && c.hot && c.hot.ready) c.hot.ready(go); else go(c && c.hot && c.hot.data);
}
api.ready = []; api.after = []; /* after: once the land is grown */ root.Game = api; addEventListener('load', () => boot().catch(error => {
  console.error(error);
  $('#progress').hidden = true;
  $('#stage').textContent = 'The valley couldn’t load. Reload to try again.';
}));
})(typeof globalThis !== 'undefined' ? globalThis : this);
