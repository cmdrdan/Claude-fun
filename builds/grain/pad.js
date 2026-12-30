/* A game controller. It presses the same keys that the keyboard has, so that whatever can be done with keys can be done with it;
   what a stick does better than a key, walking and looking round, it does itself. The words on the screen name its buttons while it is in use. */
(function (root) {
'use strict';
const { Game: G, Ui: U } = root, view = U.$('#view'), body = document.body, abs = Math.abs, hypot = Math.hypot;
/* which button is which key. 0 below, 1 right, 2 left, 3 above: by where they lie, whatever is printed on them */
const KEYS = { 0: 'Space', 1: 'KeyQ', 2: 'KeyE', 3: 'KeyR', 4: 'KeyH', 5: 'KeyN', 7: 'Space', 8: 'KeyM', 9: 'Escape', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' };
const NAMES = { xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT'], sony: ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2'], switch: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR'] };
const kind = id => (/054c|playstation|dualshock|dualsense|^wireless controller/i.test(id) ? 'sony' : /057e|nintendo|joy-con|switch/i.test(id) ? 'switch' : 'xbox');
let on = false, pad = null, type = 'xbox', wasTouch = false, rest = null, held = {}, aimed = '', again = 0, slide = 0;

/* ---------- words ---------- */
const OF = { KeyE: 2, KeyQ: 1, Space: 0, KeyR: 3, KeyH: 4, KeyN: 5, Esc: 1 }, name = i => NAMES[type][i];
/* a task that needs more keys than others may lay them out for itself: mode.pads = { key: button } */
const own = k => { const p = G.mode && G.mode.pads; return p && p[k] !== undefined ? p[k] : OF[k]; }, keyOf = i => { const p = G.mode && G.mode.pads; if (p) for (const k in p) if (p[k] === i && (!G.mode.padOn || G.mode.padOn(k))) return k === 'Esc' ? 'Escape' : k; return KEYS[i]; };
/* the name on a small key beside a button: 'E' is the left button here */
const keyName = k => { if (!on) return k; const i = own(k) !== undefined ? own(k) : own('Key' + k); return i !== undefined ? name(i) : { W: 'Up', S: 'Down', A: 'Left', D: 'Right', M: 'Map' }[k] || k; };
const HINTS = [
  ['Walk with W, A, S and D.', 'Walk with the left stick.'],
  ['Press 1 or 2 to answer, or click an answer.', 'Choose with the D-pad and press {0} to answer.'],
  ['Press M to open the map, and M again to fold it up.', 'The small button on the left opens and folds the map.'],
  ['Press Escape for the menu, and read How things stand.', 'Press the small button on the right and read How things stand.'],
  ['point and click, or arrows and Space', 'the left stick points, {0} strikes'], ['Look at a hold and click, or W and E.', 'The left stick chooses a hold, {0} climbs to it.'], ['Click a hold, or use the arrows and Space.', 'The left stick chooses a hold, {0} climbs to it.'],
  ['Click or press Space to hop down.', '{0} hops down.'], ['Click or press Space to strike.', '{0} strikes.'], ['Move the mouse to look round. Q lets go.', 'The right stick looks round. {1} lets go.'], ['Move the mouse to look round.', 'Look round with the right stick.'],
  ['Drag with the mouse to look round, or use J and L.', 'Look round with the right stick.'], ['Drag with the mouse to look round. J and L turn you as well.', 'Look round with the right stick.'], ['W A S D to walk, mouse to look round.', 'Walk with the left stick, look round with the right one.'], ['W A S D to walk. Drag with the mouse to look round.', 'Walk with the left stick, look round with the right one.'],
  ['W A S D to walk', 'Walk with the left stick'], ['W and S for the stone, A and D for the grain.', 'The left stick: up and down for the stone, left and right for the grain.'], ['Click the picture to look round.', 'Look round with the right stick.'], ['Hold Shift to run', 'Push the stick all the way to run'],
  ['A says the left hand, D says the right one.', '{6} says the left hand, {7} says the right one.'],
  ['Hold W to pull both oars, A or D to pull one, S to push. Space looks over your shoulder.', '{6} pulls the left oar, {7} the right one. Hold both to row. The left stick pulls and pushes them together. {0} looks over your shoulder.'], ['W pulls both oars, S pushes them. A and D pull one oar. Space looks over your shoulder. Q ties up.', '{6} pulls the left oar, {7} the right one. The left stick pulls and pushes them together. {0} looks over your shoulder. {1} ties up.'], ['W pulls, A and D pull one oar. Q ties up.', '{6} and {7} pull. {1} ties up.'],
  ['W nearer, S wider.', '{5} nearer, {4} wider.'], ['Escape for the menu.', 'The small button on the right opens the menu.'], ['Drag the map to see the rest of it.', 'The right stick moves the map.'], [/\bSpace (for|moves|to)\b/g, '{0} $1'], [/\bpress Space\b/g, 'press {0}'], [/\bpress E\b/g, 'press {2}'], [/\bE (to|asks|for)\b/g, '{2} $1'], [/\bE or a click\b/g, '{2}'], [/\bHold E\b/g, 'Hold {2}'], [/\bQ (to|lets|leaves)\b/g, '{1} $1'], [/\(([EQRHN])\)/g, (m, k) => '({' + own('Key' + k) + '})'],
];
const RUN = { once: 'Press Shift once to run', always: 'You run without being asked. Hold Shift to walk' };
function words(t) { if (!t) return t; if (!on) return RUN[G.look.run] ? t.replace('Hold Shift to run', RUN[G.look.run]) : t; for (const [a, b] of HINTS) t = t.replace(a, b); return t.replace(/\{(\d)\}/g, (m, i) => name(i)); }
const MENU = () => words('The left stick walks, and runs when it is pushed all the way. The right stick looks round. {2} uses what you look at, {0} moves speech on, {1} leaves what you are doing. The small button on the left opens the map, the one on the right opens this page. Use the D-pad to choose, {0} to confirm, {1} to go back and the right stick to scroll.');

/* ---------- in use, or not ---------- */
function refresh() {
  U.$('#padHint').textContent = on ? words('D-pad to choose · {0} to select') : 'Controller? Press any button.';
  for (const k of document.querySelectorAll('kbd[data-k]')) k.textContent = keyName(k.dataset.k);
  U.fresh();
}
function wake(yes, touched) {
  if (yes === on) return;
  on = yes;
  if (yes) {
    wasTouch = U.touch();
    body.classList.remove('touch');
  } else {
    release();
    if (touched && wasTouch) body.classList.add('touch');
  }
  body.classList.toggle('pad', yes);
  refresh();
  if (yes) aimAt();
}
let nudge = 0; addEventListener('keydown', e => { if (e.isTrusted) wake(false); }, true); addEventListener('pointerdown', e => { if (e.isTrusted) wake(false, e.pointerType === 'touch'); }, true); addEventListener('pointermove', e => { if (!on || !e.isTrusted) return; nudge += hypot(e.movementX || 0, e.movementY || 0); if (nudge > 40) wake(false); }, true);
const states = new Map();
function disconnect(index) {
  states.delete(index);
  if (pad && index === pad.index) {
    wake(false, true);
    pad = null;
  }
}
addEventListener('gamepaddisconnected', e => disconnect(e.gamepad.index));
addEventListener('blur', release);
function list() { try { return [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(p => p && p.connected !== false && p.axes.length >= 2); } catch (e) { return []; } }
const down = b => !!b && (b.pressed || b.value > .5);
const axis = (p, mask, i) => mask && abs(mask[i]) > .5 ? 0 : +p.axes[i] || 0;
const strength = m => Math.max(0, Math.min(1, (m - .17) / .77));
const activeStick = (p, mask, i) => strength(hypot(axis(p, mask, i), axis(p, mask, i + 1))) >= .4;
/* a stick: nothing in the middle, then evenly up to the edge */
function stick(a, b) {
  const x = axis(pad, rest, a), y = axis(pad, rest, b), m = hypot(x, y), k = strength(m);
  return k ? [x / m * k, y / m * k, k] : [0, 0, 0];
}

/* ---------- pressing keys ---------- */
const key = (code, isDown) => view.dispatchEvent(new KeyboardEvent(isDown ? 'keydown' : 'keyup', { code, key: code === 'Space' ? ' ' : code.replace(/^Key/, '').toLowerCase(), bubbles: true, cancelable: true }));
function press(i, code) { let_go(i); held[i] = code; key(code, true); } function let_go(i) { const c = held[i]; if (c === undefined) return; delete held[i]; key(c, false); } function release() {
  for (const i in held) let_go(i);
  G.lean.x = G.lean.y = 0;
  aimed = '';
}
/* one way at a time: the way the stick leans most, and it does not flicker between two */
function way(x, y, m, was) { if (m < (was ? .3 : .45)) return ''; const up = was === 'ArrowUp' || was === 'ArrowDown', side = was === 'ArrowLeft' || was === 'ArrowRight', flat = abs(x) * (side ? 1.35 : 1) > abs(y) * (up ? 1.35 : 1); return flat ? (x > 0 ? 'ArrowRight' : 'ArrowLeft') : y > 0 ? 'ArrowDown' : 'ArrowUp'; }

/* ---------- pages and questions ---------- */
const root_ = () => (U.open() ? U.$('#sheet') : !U.$('#asks').hidden ? U.$('#asks') : !G.started ? U.$('#cover .doors') : null);
const boxOf = e => (e.type === 'radio' && e.closest('label') || e).getBoundingClientRect(), all = r => [...r.querySelectorAll('button, input, a[href], select')].filter(e => !e.disabled && e.getClientRects().length);
let page = null, born = 0; function aimAt() { const r = root_(); if (!r) return; const a = all(r); if (r.id === 'asks' || r.className === 'doors') { const f = r.className === 'doors' ? U.$('#begin') : a[0]; if (f && !all(r).includes(document.activeElement)) f.focus({ preventScroll: true }); } }
/* the nearest thing that way */
function go(r, code) {
  const a = all(r), f = a.includes(document.activeElement) ? document.activeElement : null; if (!a.length) return; const dx = code === 'ArrowRight' ? 1 : code === 'ArrowLeft' ? -1 : 0, dy = code === 'ArrowDown' ? 1 : code === 'ArrowUp' ? -1 : 0; let best = null, bs = 1e9;
  if (!f) best = dy < 0 ? a[a.length - 1] : a[0]; else { const b = boxOf(f), group = f.type === 'radio' && f.name; for (const e of a) { if (e === f) continue; const q = boxOf(e), gx = dx > 0 ? q.left - b.right : dx < 0 ? b.left - q.right : 0, gy = dy > 0 ? q.top - b.bottom : dy < 0 ? b.top - q.bottom : 0; if (dx ? gx < -4 : gy < -4) continue; if (dx && group && e.name !== group) continue; const over = dx ? Math.max(0, Math.max(b.top, q.top) - Math.min(b.bottom, q.bottom)) : Math.max(0, Math.max(b.left, q.left) - Math.min(b.right, q.right)), s = (dx ? gx : gy) + over * 2 + (dx ? abs(q.top - b.top) : abs((q.left + q.right) - (b.left + b.right)) / 2) * .05 + (e.href ? 9 : 0) /* a link leaves the game: the button beside it comes first */; if (s < bs) { bs = s; best = e; } }
    /* a row of choices is entered at the one that is chosen */ if (best && dy && best.type === 'radio') { const c = a.find(e => e.name === best.name && e.checked); if (c && best.name !== f.name) best = c; } }
  if (best) { best.focus({ preventScroll: true }); (best.closest('.set') || best).scrollIntoView({ block: 'nearest' }); const b = boxOf(best), s = r.getBoundingClientRect(), last = r.querySelector('.stack.last'); if (last && !last.contains(best)) { const lim = last.getBoundingClientRect().top - 12; if (b.bottom > lim) r.scrollTop += b.bottom - lim; } if (b.top < s.top + 8) r.scrollTop -= s.top + 8 - b.top; } else if (dy) r.scrollTop += dy * 120;
}
function ui(r, dt, fresh) {
  if (r !== page) { page = r; born = performance.now(); aimed = r.className === 'doors' ? '' : 'x'; slide = 0; aimAt(); } const [x, y, m] = stick(0, 1), dp = [12, 13, 14, 15].find(i => down(pad.buttons[i])), w = dp !== undefined ? KEYS[dp] : way(x, y, m, aimed); if (w !== aimed) { const first = aimed === 'x' && w; aimed = w; again = .38; if (w && !first) go(r, w); } else if (w && (again -= dt) <= 0) { again = .13; go(r, w); }
  if (r.id === 'asks' && !r.contains(document.activeElement && document.activeElement.closest('button'))) aimAt(); const [rx, ry] = stick(2, 3), box = r.querySelector('.mapbox') || r; if (rx || ry) { slide += dt; box.scrollLeft += Math.round(rx * abs(rx) * 1100 * dt); box.scrollTop += Math.round(ry * abs(ry) * 1100 * dt); }
  const a = all(r), f = a.includes(document.activeElement) ? document.activeElement : null;
  // Guard against skipping speech straight into an answer, even on the first controller press.
  const soon = r.id === 'asks' && performance.now() - born < 450;
  for (const i of fresh) { if ((i === 0 || i === 7 || i === 2) && !soon) { if (f) f.click(); else if (a.length === 1) a[0].click(); else if (a.length) (r.querySelector('.stack button') || a[0]).focus(); } else if (i === 1 || i === 9) { if (U.open()) key('Escape', true); else if (r.id === 'asks') { if (i === 1) U.letGo(); } else if (i === 9) U.$('#begin').click(); } else if (i === 8 && r.classList.contains('map')) key('KeyM', true); if (root_() !== r) break; }
}

/* ---------- each frame ---------- */
const TURN = 2.7 / .0023, NOD = 1.7 / .0023;
function tick(dt) {
  const connected = list();
  for (const index of states.keys()) {
    if (!connected.some(p => p.index === index)) disconnect(index);
  }
  // Track edges on every pad so a held button cannot keep stealing control.
  let next = null;
  for (const p of connected) {
    let state = states.get(p.index);
    if (!state || state.id !== p.id) {
      disconnect(p.index);
      state = { id: p.id, buttons: [], moving: false, rest: p.mapping === 'standard' ? null : p.axes.slice(0, 4) };
      states.set(p.index, state);
    }
    const buttons = p.buttons.map(down);
    const pressed = buttons.some((d, i) => d && !state.buttons[i]);
    // Only recalibrate movement. Unmapped triggers on look axes pass through zero in use.
    if (state.rest) state.rest.forEach((v, i) => {
      if (i < 2 && abs(v) > .5 && abs(p.axes[i]) < .17) state.rest[i] = 0;
    });
    const moving = activeStick(p, state.rest, 0) || activeStick(p, state.rest, 2);
    if (pressed || (moving && !state.moving && !next)) next = p;
    state.moving = moving;
    state.previous = state.buttons;
    state.buttons = buttons;
  }
  const current = next || connected.find(p => pad && p.index === pad.index) || connected[0];
  if (!current) return;
  const state = states.get(current.index);
  const changed = !pad || pad.index !== current.index;
  if (changed) release();
  pad = current;
  rest = state.rest;
  if (changed) {
    type = kind(pad.id || '');
    if (on) refresh();
  }
  const fresh = [];
  state.buttons.forEach((d, i) => {
    if (d && !state.previous[i]) fresh.push(i);
    if (!d && state.previous[i]) let_go(i);
  });
  const [x, y, m] = stick(0, 1), [rx, ry, rm] = stick(2, 3); if (!on) { if (!fresh.length && !state.moving) return; nudge = 0; wake(true); } nudge = Math.max(0, nudge - dt * 30);
  const r = root_(); if (r) { if (r !== page) release(); G.lean.x = G.lean.y = 0; return ui(r, dt, fresh); } if (page) { page = null; aimed = ''; }
  const mode = G.mode, free = !mode || !!mode.walk; G.lean.x = free ? x : 0; G.lean.y = free ? y : 0;
  if (rm) { const k = Math.pow(rm, .8), dx = rx * k * TURN * dt, dy = ry * k * NOD * dt; if (free) G.turnBy(dx, dy); else if (mode.look) mode.look(dx, dy); }
  if (!free) { const w = way(x, y, m, aimed); if (w !== aimed) { aimed = w; if (mode.tilt) mode.tilt(w); else { let_go('s'); if (w) press('s', w); } } } else { let_go('s'); aimed = ''; }
  for (const i of fresh) { let c = keyOf(i); if (!c) continue; if (c === 'Space' && free && !U.talking()) c = 'KeyE'; press(i, c); if (root_()) break; }
}

/* ---------- what the hands feel ---------- */
const FEEL = { 'forge.hit': [90, .8, .3], 'forge.cold': [70, .3, .6], 'sword.post': [80, .5, .3], 'sword.brass': [60, .2, .6], 'sword.parry': [110, .6, .7], 'sword.hurt': [220, 1, .5], 'sword.break': [180, .7, .8], land: [90, .6, .1], 'climb.grab': [40, .25, .2], 'climb.slip': [160, .5, .4], 'lock.set': [35, .1, .5], 'lock.slip': [60, .1, .5], 'lock.open': [120, .4, .5], thump: [90, .6, .2], 'sack.up': [70, .3, .1], 'sack.down': [90, .5, .1], bell: [260, .4, .15] };
function felt(what, o) { const f = FEEL[what], a = on && f && G.look.shake && pad && pad.vibrationActuator; if (!a || !a.playEffect) return; const v = Math.min(1, o && o.v !== undefined ? .4 + .6 * o.v : 1); if (o && o.x !== undefined && hypot(o.x - G.me.x, (o.z || 0) - G.me.z) > 3) return; try { const p = a.playEffect('dual-rumble', { duration: f[0], strongMagnitude: f[1] * v, weakMagnitude: f[2] * v }); if (p && p.catch) p.catch(() => {}); } catch (e) { /* it does not shake */ } }
root.Pad = { tick, words, keyName, felt, menu: MENU, get on() { return on; }, get type() { return type; }, get shakes() { return !!(pad && pad.vibrationActuator && pad.vibrationActuator.playEffect); }, FEEL };
})(typeof globalThis !== 'undefined' ? globalThis : this);
