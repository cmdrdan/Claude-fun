/* app.js: the workshop. It keeps the machine running, lets hands touch it, and shows the right words. */
(function () {
'use strict';
const $ = id => document.getElementById(id), KEY = 'clock.v1', M = Mech, P = Parts, { STEPS, START, REG, perDay, minutes } = Steps, TAU = M.TAU, END = STEPS.length + 1;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const GOOD = { N: 30, L: REG, a: 60, b: 64, c: 90, d: 96, mass: 15, slow: true, nut: 0 };
let S = { at: 1, done: {}, q: {}, sound: false, night: false, wound: true, shop: false, air: null, rub: null, g: null, h: null, hb: null, away: null, shopped: false };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* the page works without it */ } };
const view = $('view'), ctx = view.getContext('2d'); let strip = new Draw.Strip(), kept = null;       /* kept: the paper of a long time gone by, left on the table for a while */

let last = 0, owed = 0;       /* the page's clock at the last picture, and the part of a step still owed to the machine */
/* ---- the workshop itself ---- */
const A = {
  S, q: null, m: null, bell: null, v: {}, time: 1, hold: null, job1: null, lastTick: 0, swing: 0, min0: 0, sec0: 0, offs: null,
  get step() { return STEPS[S.at - 1] || CLOCK; },
  refit() {
    const old = this.m.e; this.m.set(P.machine(this.q)); this.plan = P.plan(this.q); if (this.m.e !== old && this.m.p.anchor) { this.m.ph = 0; this.m.free(); } this.dirty = true; this.marks = null; this.swing = 0; this.keepParts();
  },
  keepParts() { const n = S.at; if (n === END) { S.q = pick(this.q, ['L', 'N', 'a', 'b', 'c', 'd', 'mass', 'nut']); S.air = this.q.air; S.rub = this.q.rub; S.g = this.q.g; } save(); },
  /* hang the pendulum aside and let it go, wheel clear of the claws */
  start(deg = 3) { const m = this.m; m.th = deg * M.RAD; m.w = 0; m.W = 0; if (this.lifting) m.h = M.FLOOR_DROP; if (m.p.anchor) { m.free(); this.quietly(m.p.L > 0.8 ? 4000 : 3200); } this.lastTick = m.t; this.marks = null; strip.clear(strip.scale); this.dirty = true; },
  /* let the first few swings settle before anyone is looking */
  quietly(steps) { const m = this.m, a = m.onTick, b = m.onCross, h = m.h; m.onTick = m.onCross = null; m.run(steps); m.onTick = a; m.onCross = b; m.h = h; },
  shove(dw) { this.m.w += dw; this.dirty = true; },
  release(deg) { this.pullTo = deg * M.RAD; this.clean = false; this.dirty = true; },
  liftAndDrop() { this.v.mine = true; this.m.lift = M.FLOOR_DROP; this.letGo = true; this.dirty = true; },
  speed(v) { this.time = v; this.rested = false; for (const b of $('time').children) b.setAttribute('aria-pressed', +b.dataset.speed === v); strip.clear(this.scale()); this.dirty = true; },
  scale() { const s = this.step.strip; return s ? s.scale * (this.time || 1) * (this.time > 1 ? 0.6 : this.time < 0.2 ? 1.6 : 1) : 1; },
  /* the second lines on the paper start again from the next tick */
  newLines() { strip.clear(strip.scale); },
  setBrake() { const f = this.v.brake * 0.4; this.m.brake = f * 0.3 * 0.079; this.m.brakeStatic = f * 0.47 * 0.079; this.dirty = true; },
  /* let a long time go by quickly. Every tick of it is still worked out. */
  job(seconds, done, show = 3) { if (this.job1) return; kept = null; if (this.time !== 1) this.speed(1); this.job1 = { end: this.m.t + seconds, from: this.m.t, rate: seconds / show, done, seconds }; this.marks = null; strip.clear(seconds / Math.max(300, stage.w) * 110); this.say(''); this.busy(true); },
  busy(on) { for (const e of $('controls').querySelectorAll('button, input')) e.disabled = on || !!e.off?.(); $('show').disabled = on; $('controls').classList.toggle('busy', on); },
  say(t) { $('reading').textContent = t; this.said = !!t; this.saidAt = performance.now(); },
  finish() { const n = S.at; if (this.v.finished || n === END) return; this.v.finished = true; S.done[n] = true; for (const k of { 7: ['L'], 8: ['N'], 9: ['a', 'b'], 10: ['mass'], 11: ['c', 'd'], 12: ['nut', 'L'] }[n] || []) S.q[k] = this.q[k]; save(); after(true); shownAt = 0; },
  wide() { const m = this.m; return Math.acos(1 - Math.min(1, m.energy().swing / m.mgL)) / M.RAD; },
  wait(s) { const t = this.m.t + s; return this.until(() => this.m.t >= t); },
  until(f) { const v = this.v; return new Promise(r => { this.waits.push(() => { if (this.v !== v) return true; if (!f()) return false; r(); return true; }); }); }, waits: [],
  /* ---- the hands ---- */
  get minutes() { return this.min0 + this.m.ph / TAU / P.slower(this.q) * 60; },
  setHands(min) { this.min0 = min - this.m.ph / TAU / P.slower(this.q) * 60; this.dirty = true; },
  hand0() { this.sec0 = -this.m.ph; this.dirty = true; }, hands0() { this.hand0(); this.setHands(0); },
  device() { const d = new Date(); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; },
  now(ms = Date.now()) { const d = new Date(ms); return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds() + d.getMilliseconds() / 1000; },
  off() { return turnTo(this.minutes * 60 - this.now(), 43200); },
  /* Set the hands by the device, so that the ticks fall on its seconds too: find the next tick, then run on by the part of a second that is left over. */
  setRight() {
    const m = this.m, keep = m.onTick; let tick = null; m.onTick = null; m.hand = null; m.lift = null;
    if (this.wide() < 2.2 && m.p.mass) this.start(3); m.run(3 / M.DT); m.onTick = k => { if (k.side === 0) tick = k; }; for (let i = 0; i < 12000 && !tick; i++) m.step(); m.onTick = keep;
    last = performance.now(); owed = 0; const s = this.now(), even = Math.floor(s / 2) * 2; this.sec0 = even / 60 * TAU - m.ph; this.setHands(even / 60 % 720); m.run(Math.round((s - even) / M.DT)); this.offs = 0; this.lastTick = m.t; if (this.bell) this.bell.set(Math.floor(even / 3600)); this.marks = null; this.dirty = true;
  },
  /* seconds gained in a day, from the ticks since the marks were laid down */
  rate() { const k = this.marks; if (!k || k.n < 5) return null; return ((k.n / (k.last - k.first)) * 3600 / (this.q.N * P.slower(this.q)) - 1) * 86400; },
  wind() { if (this.m.p.mass) this.m.lift = M.FLOOR_DROP; if (this.bell) this.bell.lift = Strike.DROP; this.dirty = true; },
};
const pick = (o, ks) => { const r = {}; for (const k of ks) r[k] = o[k]; return r; }, turnTo = (x, r) => ((x + r / 2) % r + r) % r - r / 2;

/* ---- the finished clock ---- */
const CLOCK = {
  name: 'Your clock', text: 'It runs by itself. Every tooth, claw, swing and falling weight you see is being worked out as it moves.',
  see: [-0.42, -1.29, 0.42, 0.225], show: { wheel: 1, weight: 'slow', great: 1, pendulum: 1, anchor: 1, train: 1, seconds: 1, small: 1, dial: 1, motion: 1, hour: 1, nut: 1, bell: 1, grab: 1 }, strip: null, glass: 1,
  begin(A) { A.bell.mass = 6; if (S.h !== null) { A.m.h = S.h; A.bell.h = S.hb; } A.start(); A.setRight(); if (S.away) comeBack((Date.now() - S.away) / 1000, true); },
  controls: A => {
    const put = (k, back = true) => v => { A.q[k] = v; A.refit(); if (k === 'c' || k === 'd') A.setHands(A.minutes % 720); if (back && k === 'N' || k === 'g') A.start(); A.say(''); }, list = [];
    if (!S.shop) list.push({ button: 'Set it right', do: () => { A.setRight(); A.say(''); } }, { button: 'Wind it', do: () => A.wind() }, { button: 'Strike the hour', do: () => { const h = Math.floor(A.minutes / 60); A.bell.set(h - 1); A.bell.asleep = false; A.knockUp = 1.2; if (!S.sound) A.say('Turn on the sound to hear it.'); } });
    list.push({ button: S.shop ? 'Close the workshop' : 'Change a part', do: () => { S.shop = !S.shop; save(); words(); }, open: S.shop });
    if (!S.shop) { list.push({ button: 'Only the clock', do: () => alone(true) }); if (calm.matches || A.still) list.push({ button: A.still ? 'Show it moving' : 'Hold the picture still', do: () => { A.still = !A.still; words(); } }); return list; }
    list.push({ range: 'Weight', min: 1, max: 60, step: 1, get: () => A.q.mass, set: put('mass'), say: v => v + ' kg' },
      { range: 'Length', min: 0.6, max: 1.08, step: 0.001, get: () => Math.round((A.q.L - A.q.nut * P.THREAD) * 1000) / 1000, set: v => { A.q.L = v; A.q.nut = 0; A.refit(); A.say(''); }, say: () => ((A.q.L - A.q.nut * P.THREAD) * 100).toFixed(2) + ' cm' }, { turn: 'Nut', do: d => { A.q.nut = +(A.q.nut + d).toFixed(3); A.refit(); A.say(''); } },
      { pick: 'Teeth on the tick wheel', options: [20, 24, 28, 30, 32, 36, 40, 60].map(n => [n, String(n)]), get: () => A.q.N, set: put('N') }, { pick: 'First big wheel', options: [48, 56, 60, 64, 72, 80].map(n => [n, String(n)]), get: () => A.q.a, set: put('a') }, { pick: 'Second big wheel', options: [48, 56, 60, 64, 72, 80].map(n => [n, String(n)]), get: () => A.q.b, set: put('b') },
      { pick: 'Hour hand', options: [[80, '8 times slower'], [90, '12 times slower'], [100, '20 times slower']], get: () => A.q.c, set: v => { A.q.c = v; A.q.d = 96; A.refit(); A.setHands(A.minutes % 720); A.say(''); } },
      { pick: 'Claws', options: [[0.1, 'Oiled'], [0.25, 'Dry']], get: () => A.q.rub || 0.1, set: put('rub') }, { pick: 'Air', options: [[0.004, 'Thin'], [0.02, 'As it is'], [0.1, 'Thick']], get: () => A.q.air || 0.02, set: put('air') },
      { pick: 'Where it stands', options: [[9.81, 'Earth'], [1.62, 'Moon'], [24.8, 'Jupiter']], get: () => A.q.g || 9.81, set: put('g') },
      { check: 'Wind it by itself when a weight is down', get: () => S.wound, set: v => { S.wound = v; save(); } },
      { button: 'Let an hour go by', do: () => { if (A.gone()) A.start(); A.job(3600, () => { const r = A.gone() ? null : A.rate(); A.say(r === null ? 'It has stopped. The push is too weak.' : `After an hour: ${perDay(r)}.`); A.panel(); }, 4); } },
      { button: 'Put every part back', do: () => { A.q = Object.assign({}, GOOD); S.h = S.hb = null; A.m.h = M.FLOOR_DROP; A.bell.h = Strike.DROP; A.refit(); A.start(); A.setRight(); A.say('Every part is back, and the clock is set right.'); A.panel(); } });
    return list;
  },
  tick(A) { if (S.wound) { if (A.m.h < 0.006 && A.m.lift === null || A.bell.h < 0.006 && A.bell.lift === null) A.wind(); } },
  reading: A => {
    if (A.gone()) return A.m.h <= 0 ? 'It has stopped: the weight is down. Wind it.' : 'It has stopped. Give the pendulum a pull, or put a part back.';
    const o = A.offs === null ? A.off() : A.offs, a = Math.abs(o), said = a < 0.15 ? 'It agrees with your device.' : `It is ${a < 100 ? a.toFixed(1) + ' seconds' : minutes(a)} ${o > 0 ? 'ahead of' : 'behind'} your device.`;
    if (!S.shop) { const left = A.m.h / (P.DRUM * TAU) * P.slowest(A.q) * A.q.N * M.smallPeriod(A.m.p.L, A.m.p.g); return `${said} The weight will last ${left > 5400 ? Math.round(left / 3600) + ' hours' : minutes(left)}${S.wound ? ', then it winds itself.' : '.'}`; }
    const r = A.rate(); return `${said} It swings ${A.wide().toFixed(1)} degrees each way. ` + (r === null || A.marks.last - A.marks.first < 15 ? 'Measuring its speed.' : perDay(r) + '.') + (P.twelve(A.q) === 12 ? '' : ` But the short hand is too ${P.twelve(A.q) < 12 ? 'quick' : 'slow'}.`);
  },
};
A.gone = () => A.m.t - A.lastTick > 12;

/* ---- opening a step ---- */
function partsFor(n) {
  const q = Object.assign({}, START), k = S.q, has = i => S.done[i] || n === END;
  if (n >= 8) { q.L = k.L ?? 0.995; if (n < 12 && k.L) q.nut = 0; } if (n > 8) q.N = 30; if (n > 9) { q.a = has(9) && k.a ? k.a : 60; q.b = has(9) && k.b ? k.b : 64; } if (n >= 10) { q.slow = true; q.mass = n > 10 ? k.mass || 15 : 0.05; } if (n > 11) { q.c = k.c || 90; q.d = k.d || 96; }
  if (n === 12) q.nut = k.nut || 0; if (n === END) { Object.assign(q, GOOD, S.done[12] || S.shopped ? k : {}); for (const f of ['air', 'rub', 'g']) if (S[f]) q[f] = S[f]; }
  return q;
}
function open(n, first) {
  if (S.at === END && A.m) { S.h = A.m.h; S.hb = A.bell.h; } S.at = Math.max(1, Math.min(END, n)); const st = A.step, show = st.show;
  A.v = {}; kept = null; A.waits = []; A.job1 = null; A.hold = null; A.pullTo = null; A.letGo = false; A.quarters = false; A.paper = null; A.swings = false; A.lifting = false; A.offs = null; A.swing = 0; A.zoom = null; A.still = n === END && calm.matches; A.knockUp = 0; A.fallFrom = null; if (n === END) S.shopped = true;
  A.q = partsFor(S.at); A.m = new M.Machine(Object.assign(P.machine(A.q), { pendulum: !!show.pendulum, wheel: !!show.wheel, anchor: !!show.anchor })); if (!show.weight) A.m.p.mass = 0; A.plan = P.plan(A.q); A.bell = show.bell ? new Strike.Bell() : null;
  A.m.onTick = k => { A.lastTick = k.t; if (!A.job1) { if (strip.phase === undefined) strip.phase = k.t; strip.dot(k.t); Sound.tick(k.side, k.hard / 0.0009); } A.step.ticked?.(A, k); if (k.side === 0) A.at0 = [k.t, A.minutes * 60]; };
  A.m.onCross = t => { const k = A.marks || (A.marks = { first: t, last: t, n: 0 }); if (k.last !== t) { k.n++; if (!A.job1) A.swing = (t - k.last) / 2; if (A.swings && A.clean && !A.job1) A.step.swung?.(A, (t - k.last) / 2, A.most / M.RAD); k.last = t; } A.clean = !A.hold && A.pullTo === null; A.most = 0; };
  if (A.bell) A.bell.onRing = v => { if (!A.job1) Sound.bell(v / 0.65); };
  const rest = calm.matches && S.at !== END; A.speed(rest ? 0 : 1); A.rested = rest; strip.clear(A.scale()); st.begin?.(A); if (st.strip) strip.clear(A.scale());
  if (n !== END) $('stage').classList.remove('shop'); A.close = false; words(); if (first) { cam = aim(); } else $('name').focus({ preventScroll: true }); A.dirty = true; save();
}
/* ---- the words and controls ---- */
let updates = [];
function words() {
  const st = A.step, n = S.at, box = $('controls'), end = n === END; document.body.classList.toggle('end', end); document.body.classList.toggle('shop', end && S.shop);
  $('name').textContent = st.name; $('text').textContent = end && S.shop ? 'Change any part and see what the clock does. It can go wrong, or stop.' : st.text; $('task').textContent = st.task || ''; $('task').hidden = !st.task; $('where').textContent = end ? 'All steps' : `Step ${n} of ${STEPS.length}`; $('steps').setAttribute('aria-label', end ? 'All steps' : `Step ${n} of ${STEPS.length}. Show all steps`); $('stepshand').setAttribute('transform', `rotate(${end ? 0 : n * 30})`);
  const had = document.activeElement?.dataset?.key; box.textContent = ''; updates = [];
  for (const c of st.controls ? st.controls(A) : []) box.append(control(c)); if (had) box.querySelector(`[data-key="${CSS.escape(had)}"]`)?.focus();
  A.say(''); A.panel(); $('back').disabled = n === 1; $('next').textContent = n < STEPS.length ? 'Next: ' + STEPS[n].name : n === STEPS.length ? 'See the whole clock' : ''; $('next').hidden = end; $('honest').hidden = !end; $('show').hidden = end || !st.solve; $('close').hidden = !st.show.anchor; closeWord(); after(!!S.done[n] && !end); if (A.job1) A.busy(true);
}
function after(yes) { const st = A.step; $('after').hidden = !yes; if (yes) { const a = st.answer; $('answer').textContent = typeof a === 'function' ? a(A) : a; $('fact').textContent = st.fact || ''; $('fact').hidden = !st.fact; } $('next').classList.toggle('go', yes); if (yes && A.v.finished) { const v = A.v; setTimeout(() => { if (A.v === v) $('panel').scrollTo?.({ top: innerWidth < 900 ? $('after').offsetTop - $('panel').offsetTop - 10 : 1e4, behavior: calm.matches ? 'auto' : 'smooth' }); }, 300); }       /* once the reading above it has its words */ }
A.panel = () => { for (const u of updates) u(); };
const act = f => () => { kept = null; if (A.rested) A.speed(1); f(); A.panel(); };
function el(tag, props, ...kids) { const e = document.createElement(tag); for (const k in props) if (k === 'data') Object.assign(e.dataset, props.data); else if (k in e) e[k] = props[k]; else e.setAttribute(k, props[k]); e.append(...kids); return e; }
function control(c) {
  if (c.button) { const b = el('button', { type: 'button', textContent: c.button, data: { key: c.button } }); if (c.open !== undefined) b.setAttribute('aria-expanded', c.open); b.onclick = act(c.do); if (c.off) { b.off = c.off; updates.push(() => { b.disabled = !!A.job1 || c.off(); }); } return b; }
  if (c.range) { const out = el('output', {}), i = el('input', { type: 'range', min: c.min, max: c.max, step: c.step, data: { key: c.range } }); i.value = c.get(); i.oninput = () => { if (A.rested) A.speed(1); c.set(+i.value); A.panel(); }; updates.push(() => { const v = c.get(); if (+i.value !== v) i.value = v; out.textContent = c.say(v); i.setAttribute('aria-valuetext', c.say(v)); }); return el('label', { className: 'range' }, el('span', { textContent: c.range }), out, i); }
  if (c.check) { const i = el('input', { type: 'checkbox', checked: c.get(), data: { key: c.check } }); i.onchange = () => c.set(i.checked); return el('label', { className: 'check' }, i, el('span', { textContent: c.check })); }
  if (c.turn) { const row = el('div', { className: 'pick', role: 'group', 'aria-label': c.turn }, el('span', { textContent: c.turn })); for (const [d, t] of [[-1, 'Down 1 turn'], [-0.125, 'Down ⅛'], [0.125, 'Up ⅛'], [1, 'Up 1 turn']]) row.append(el('button', { type: 'button', textContent: t, onclick: act(() => c.do(d)), data: { key: c.turn + d } })); A.turnNut = c.do; return row; }
  const row = el('div', { className: 'pick', role: 'group', 'aria-label': c.pick }, el('span', { textContent: c.pick })); for (const [v, t] of c.options) { const b = el('button', { type: 'button', textContent: t, data: { key: c.pick + v } }); b.onclick = act(() => c.set(v)); updates.push(() => b.setAttribute('aria-pressed', c.get() === v)); row.append(b); } return row;
}

/* ---- the camera ---- */
const stage = { w: 1, h: 1, dpr: 1 }; let cam = { x: 0, y: -0.5, k: 400 };
const CLOSE = [-0.165, -0.255, 0.165, 0.045], WHOLE = [-0.42, -1.29, 0.42, 0.13];
const already = () => { const r = A.step.see; return r[3] - r[1] < 0.4; }, closeWord = () => { $('close').textContent = A.close || A.zoom ? (already() && !A.zoom ? 'Look close' : 'Step back') : already() ? 'See it all' : 'Look close'; };
/* on a wide screen the whole clock leaves room beside it: there a round glass shows the anchor at work */
const glass = () => A.step.glass && !A.zoom && !A.close && stage.w > 700 && stage.w > stage.h * 0.95 ? { x: stage.w * 0.755, y: stage.h * (A.step.strip ? 0.46 : 0.47), r: Math.min(stage.w * 0.215, stage.h * 0.31) } : null;
function aim() {
  if (A.zoom) return A.zoom; const st = A.step, r = A.close ? (already() ? WHOLE : CLOSE) : st.see, bare = document.body.classList.contains('alone'), top = bare ? 14 : 62, bottom = st.strip ? 92 : bare ? 14 : 16, w = stage.w - 16, h = stage.h - top - bottom, G = glass(), free = G ? G.x - G.r - 18 : 0, k = Math.min(w / (r[2] - r[0]), h / (r[3] - r[1]), G ? (free - 12) / 0.78 : 1e9);
  const mid = G ? Math.min(free - 0.39 * k, Math.max(stage.w * 0.29, 0.42 * k + 20)) : stage.w / 2;       /* where the middle of the clock goes: left of the glass, if there is one */
  return { k, x: (r[0] + r[2]) / 2 + (stage.w / 2 - mid) / k, y: (r[1] + r[3]) / 2 + (top - bottom) / 2 / k };
}
const toWorld = (px, py) => [cam.x + (px - stage.w / 2) / cam.k, cam.y - (py - stage.h / 2) / cam.k];
function size() { const r = $('stage').getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); if (!r.width || !r.height) return; stage.w = r.width; stage.h = r.height; stage.dpr = d; view.width = Math.round(r.width * d); view.height = Math.round(r.height * d); if (A.m) cam = aim(); A.dirty = true; }

/* ---- time ---- */
let shownAt = 0;
function moveOn(steps, until) {      /* runs the machine, up to a moment on the page's clock; returns the steps it managed */
  const m = A.m, block = A.job1 ? 40 : 8; let n = 0, k = 0;
  while (n < steps) {
    const b = Math.min(block, steps - n); if (A.pullTo !== null) { m.hand = A.pullTo; if (Math.abs(m.th - A.pullTo) < 0.02 && Math.abs(m.w) < 0.3) { A.pullTo = null; m.hand = null; } }
    if (A.quarters && A.hold !== 'wheel') m.grip = m.lift !== null ? 0 : null;       /* the wheel is held while the weight goes up */
    const h0 = m.h, p0 = m.ph, th0 = m.th; m.run(b); n += b; A.most = Math.max(A.most || 0, Math.abs(m.th)); if (m.p.pendulum) { strip.pen(m.t, m.th); if (A.swings && !A.job1 && !A.hold && A.pullTo === null && th0 * m.th < 0) strip.dot(m.t); }
    if (m.lift !== null && !A.hold && m.h >= Math.min(m.lift, M.FLOOR_DROP) - 1e-6 && !(A.quarters && Math.abs(m.W) > 0.3)) { m.lift = null; if (A.letGo) { A.letGo = false; dropped(); } }
    if (A.quarters && !A.paper && Math.floor(m.ph / TAU * 2) !== Math.floor(p0 / TAU * 2) && m.W > 0 && m.lift === null) { strip.dot(m.t); const g = A.v.gaps || (A.v.gaps = []); if (A.v.q !== undefined && A.v.q !== null) g.push(m.t - A.v.q); A.v.q = m.t; }
    if (h0 > 0 && m.h <= 0 && m.p.mass) landed();
    if (A.bell) { const f = ((A.minutes / 60) % 1 + 1) % 1, z = A.bell; if (A.knockUp > 0) { A.knockUp -= b * M.DT; for (let i = 0; i < b; i++) z.step(A.knockUp > 0 ? 0.99 : 0.01); } else if (!z.asleep || f > 0.95) for (let i = 0; i < b; i++) z.step(f); if (z.lift !== null) { z.h = Math.min(z.lift, z.h + 0.5 * b * M.DT); if (z.h >= z.lift) z.lift = null; } }
    if ((++k & 15) === 0 && performance.now() > until) break;
  }
  return n;
}
function dropped() { if (A.quarters) { A.paper = null; A.v.time = null; A.v.even = 0; strip.clear(strip.scale); } A.fallFrom = A.m.t; A.v.gaps = []; A.v.q = null; A.fellFrom = A.m.h; }
function landed() { if (A.lifting) { A.m.h = M.FLOOR_DROP; A.v.lifts = (A.v.lifts || 0) + 1; return; } if (A.quarters) { A.paper = A.m.t + 0.04; A.step.landed?.(A, A.m.t - (A.fallFrom ?? 0)); } A.fallFrom = null; }
function frame(now) {
  requestAnimationFrame(frame); let dt = (now - last) / 1000; last = now; if (!A.m || document.hidden || dt <= 0) return; if (S.at === END && A.time === 1 && !A.job1) { if (dt > 2) { comeBack(dt); dt = 0.016; } } else dt = Math.min(dt, 0.1);
  const m = A.m, J = A.job1, until = performance.now() + (J ? 18 : 11); let moved = false; A.regrip();
  if (J) { const want = Math.min(Math.ceil((J.end - m.t) / M.DT), Math.ceil(J.rate * dt / M.DT)); moveOn(want, until); moved = true; if (m.t >= J.end - 1e-9) { A.job1 = null; owed = 0; A.busy(false); if (A.step.strip?.wave) { kept = { strip, at: m.t, until: now + 12000 }; strip = new Draw.Strip(); } strip.clear(A.scale()); J.done(); if (A.bell && S.at === END) A.offs = null; } }
  else if (A.time > 0 || A.hold || A.pullTo !== null || m.lift !== null) { owed += dt * (A.time || 1); const want = Math.floor(owed / M.DT), did = moveOn(want, until); owed = did < want ? 0 : owed - want * M.DT; moved = want > 0; }
  if (A.at0) { const [t, s] = A.at0; A.at0 = null; A.offs = A.time === 1 && !J ? turnTo(s - A.now(Date.now() - (m.t - t) * 1000), 43200) : null; }
  for (let i = A.waits.length - 1; i >= 0; i--) { const f = A.waits[i]; if (f()) A.waits.splice(A.waits.indexOf(f), 1); }
  if (!J) A.step.tick?.(A);
  const to = aim(), jump = calm.matches ? 1 : 1 - Math.exp(-dt * 7); if (Math.abs(to.k - cam.k) / to.k > 0.0005 || Math.abs(to.x - cam.x) + Math.abs(to.y - cam.y) > 0.0002) { cam = { k: cam.k * Math.pow(to.k / cam.k, jump), x: cam.x + (to.x - cam.x) * jump, y: cam.y + (to.y - cam.y) * jump }; A.dirty = true; } else cam = to;
  if (A.said && S.at === END && !J && now - A.saidAt > 10000) A.said = false;       /* the finished clock goes back to telling how it runs */
  if (now - shownAt > 220 && !A.said) { shownAt = now; const st = A.step, t = J ? (J.seconds >= 3600 ? `An hour goes by: ${Math.floor((m.t - J.from) / 60)} minutes.` : J.seconds > 100 ? `Time goes by: ${Math.floor((m.t - J.from) / 60)} minutes.` : `Time goes by: ${Math.floor(m.t - J.from)} seconds.`) : S.at > 5 && S.at < END && A.time && m.t - A.lastTick > 3 ? 'The pendulum hangs still. ' + (m.h <= 0 ? 'The weight is down: lift it, and pull the bob aside.' : 'Pull the bob aside and let it go.') : st.reading ? st.reading(A) : ''; if ($('reading').textContent !== t) $('reading').textContent = t; }
  /* a picture held still is painted only as the pendulum hangs straight */
  if (A.still && !J && !A.hold) { if (A.seen !== m.crossings || A.dirty && !moved) { A.seen = m.crossings; paint(0); } A.dirty = false; return; }
  if (moved || A.dirty) { A.dirty = false; paint(); }
}
function paint(th) {
  const m = A.m, st = A.step, s = st.show, c = ctx, d = stage.dpr, was = m.th; if (th !== undefined) m.th = th; c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = Draw.pal().ground; c.fillRect(0, 0, stage.w, stage.h);
  const min = A.minutes; m.shown = 6; A.scene = { m, q: A.q, plan: A.plan, wheel: s.wheel, pendulum: s.pendulum, anchor: s.anchor, weight: s.weight, train: s.train, great: s.great, motion: s.motion, dial: s.dial, brake: s.brake, brakeOn: A.v.brake || 0, nut: s.nut, nutTurn: A.q.nut * 2, bell: A.bell, small: s.small, hand1: s.seconds, second: m.ph + A.sec0, minute: s.hour || s.minuteOnly ? min / 60 * TAU : null, hour: s.hour ? min / 60 / P.twelve(A.q) * TAU : null, grab: s.grab, touch: s.touch || A.close && A.time < 0.2 };
  Draw.scene(c, cam, A.scene, stage); const G = glass(); if (G) { const at = Object.assign({}, A.scene); Draw.glass(c, cam, at, stage, G, { x: 0, y: -0.108, r: 0.13 }); A.scene.touch = false; } m.th = was;
  if (st.strip) { const o = st.strip, y = stage.h - 76, p = Draw.pal(); const k = kept && performance.now() < kept.until ? kept : null; (k ? k.strip : strip).draw(c, 12, y, stage.w - 24, 46, k ? k.at : A.paper ?? m.t, { wave: o.wave, lines: A.time === 1 && !A.job1 && !k ? o.lines : 0, nodots: !!(A.job1 || k) }); c.font = '15px Molengo, "Trebuchet MS", sans-serif'; c.fillStyle = p.ink; c.textAlign = 'left'; const t = 'Paper strip: ' + (k ? 'how wide it swung in all that time' : A.job1 && o.wave ? 'how wide it swings' : o.say); c.fillText(t, 14, stage.h - 11, stage.w - 28); }
}

/* ---- hands on ---- */
const touch = new Map(); let grabAt = null, pinch = null;
function under(x, y, coarse) {      /* what a finger at this place would touch */
  const [wx, wy] = toWorld(x, y), st = A.step.show, near = (coarse ? 24 : 12) / cam.k, sc = A.scene, m = A.m, d = (ax, ay) => Math.hypot(wx - ax, wy - ay); if (!sc) return null; const list = [];
  if (st.grab) { const a = Math.PI / 2 - A.minutes / 60 * TAU; list.push(['hand', d(0.262 * Math.cos(a), P.DIAL[1] + 0.262 * Math.sin(a)) - 0.0125]); }
  if (st.pendulum) { const L = m.p.L, s = Math.sin(m.th), c = -Math.cos(m.th); if (st.nut) list.push(['nut', d(s * (L + 0.077), c * (L + 0.077)) - 0.016]); list.push(['bob', d(s * L, c * L) - 0.062]); const along = wx * s + wy * c; if (st.anchor ? along > 0.27 && along < L || along < 0.02 && along > -0.02 && Math.abs(wx) < 0.05 : along > 0.02 && along < L) list.push(['bob', Math.abs(wx * c - wy * s) + (st.anchor ? 0.002 : 0)]); if (st.anchor && !st.dial) for (const p of [m.e.left[3], m.e.right[3]]) list.push(['bob', d(p[0], p[1]) - 0.018]); }
  if (st.weight && sc.weightAt) { const [ax, ay, r, h] = sc.weightAt; list.push(['weight', Math.max(Math.abs(wx - ax) - r, Math.abs(wy - ay) - h / 2, 0)]); }
  if (A.bell?.weightAt) { const [ax, ay, r, h] = A.bell.weightAt; list.push(['bellweight', Math.max(Math.abs(wx - ax) - r, Math.abs(wy - ay) - h / 2, 0)]); }
  if (st.brake) list.push(['brake', Math.min(d(A.plan.C[0] - 0.079, A.plan.C[1]) - 0.02, d(A.plan.C[0] - 0.13, A.plan.C[1] - 0.02) - 0.03)]);
  list.sort((a, b) => a[1] - b[1]); if (list.length && list[0][1] < near) return list[0][0];
  if (st.wheel && d(A.plan.C[0], A.plan.C[1]) < M.R * 1.05) return 'wheel'; return null;
}
const TOUCHES = { hand: 'grab', bob: 'grab', weight: 'grab', bellweight: 'grab', nut: 'ew-resize', wheel: 'grab', brake: 'ns-resize' };
view.addEventListener('pointerdown', e => {
  view.setPointerCapture(e.pointerId); const x = e.offsetX, y = e.offsetY; touch.set(e.pointerId, [x, y]); if (touch.size === 2) { letGo(); const [a, b] = [...touch.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), at: toWorld((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), k: cam.k }; return; }
  if (A.job1) return; kept = null; A.clean = false; const part = under(x, y, e.pointerType !== 'mouse'), [wx, wy] = toWorld(x, y), m = A.m; if (A.rested) A.speed(1);
  A.hold = part; grabAt = { x, y, wx, wy, h: m.h, ph: m.ph, L: A.q.L, min: A.minutes, brake: A.v.brake, hb: A.bell?.h, nut: 0, cam: Object.assign({}, cam), turned: 0, a: Math.atan2(wy - A.plan.C[1], wx - A.plan.C[0]) }; if (part) view.style.cursor = 'grabbing'; if (part === 'weight') A.letGo = false; hold(x, y);
});
view.addEventListener('pointermove', e => {
  const x = e.offsetX, y = e.offsetY; if (!touch.has(e.pointerId)) { if (e.pointerType === 'mouse') view.style.cursor = TOUCHES[under(x, y)] || 'default'; return; } touch.set(e.pointerId, [x, y]);
  if (pinch && touch.size === 2) { const [a, b] = [...touch.values()]; zoomTo(pinch.k * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d, pinch.at, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); return; }
  if (A.hold) hold(x, y); else if (grabAt && A.zoom) { A.zoom = { k: cam.k, x: grabAt.cam.x - (x - grabAt.x) / cam.k, y: grabAt.cam.y + (y - grabAt.y) / cam.k }; cam = A.zoom; A.dirty = true; }
});
const up = e => { touch.delete(e.pointerId); if (touch.size < 2) pinch = null; if (!touch.size) { letGo(); grabAt = null; } }; view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
view.addEventListener('wheel', e => { if (!A.step.show.anchor && !A.zoom) return; e.preventDefault(); zoomTo(cam.k * Math.exp(-e.deltaY * 0.0016), toWorld(e.offsetX, e.offsetY), e.offsetX, e.offsetY); }, { passive: false });
function zoomTo(k, at, x, y) { A.zoom = null; const home = aim(); k = Math.max(home.k * 0.9, Math.min(9000, k)); if (k < home.k * 1.02) { A.zoom = null; A.close = false; closeWord(); return; } A.zoom = { k, x: at[0] - (x - stage.w / 2) / k, y: at[1] + (y - stage.h / 2) / k }; cam = A.zoom; $('close').hidden = false; closeWord(); A.dirty = true; }
function hold(x, y) {
  const m = A.m, [wx, wy] = toWorld(x, y), g = grabAt; A.dirty = true;
  if (A.hold === 'bob') { const most = m.p.anchor ? m.e.bank : 0.9; m.hand = Math.max(-most, Math.min(most, Math.atan2(wx, -wy))); if (A.step.show.long) { const L = Math.max(0.2, Math.min(1.08, Math.round((g.L + Math.hypot(wx, wy) - Math.hypot(g.wx, g.wy)) * 200) / 200)); if (L !== A.q.L) { A.q.L = L; A.refit(); A.v.set = m.t; A.v.n = 0; A.newLines(); A.panel(); } } }
  else if (A.hold === 'weight') m.lift = Math.max(0, Math.min(M.FLOOR_DROP, g.h + wy - g.wy));
  else if (A.hold === 'bellweight') A.bell.h = Math.max(A.bell.h, Math.min(Strike.DROP, g.hb + wy - g.wy));
  else if (A.hold === 'wheel') { const C = A.plan.C, a = Math.atan2(wy - C[1], wx - C[0]); g.turned -= turnTo(a - g.a, TAU); g.a = a; g.want = g.ph + g.turned; m.grip = Math.max(-12, Math.min(12, (g.want - m.ph) * 14)); }
  else if (A.hold === 'hand') { const O = P.DIAL, a = Math.PI / 2 - Math.atan2(wy - O[1], wx - O[0]), now = A.minutes; A.min0 += turnTo(a / TAU * 60 - now, 60); A.offs = null; }
  else if (A.hold === 'nut') { const n = Math.round((x - g.x) / 9) / 8; if (n !== g.nut) { A.turnNut?.(n - g.nut); g.nut = n; } }
  else if (A.hold === 'brake') { A.v.brake = Math.max(0, Math.min(1, g.brake + (g.y - y) / 160)); A.v.used = true; A.setBrake(); A.panel(); }
}
function letGo() { const m = A.m; if (!m) return; if (A.hold === 'weight') { if (m.h > 0.1) A.v.mine = true; if (A.quarters) { m.lift = m.h; A.letGo = true; } else { m.lift = null; dropped(); } } m.hand = null; m.grip = null; if (A.hold === 'hand' && S.at === END && A.bell) A.bell.set(Math.floor(A.minutes / 60)); A.hold = null; view.style.cursor = ''; }
A.regrip = () => { if (A.hold === 'wheel' && grabAt.want !== undefined) A.m.grip = Math.max(-12, Math.min(12, (grabAt.want - A.m.ph) * 14)); };

/* ---- the rest of the page ---- */
$('back').onclick = () => open(S.at - 1); $('next').onclick = () => open(S.at + 1); $('show').onclick = () => { if (A.rested || !A.time) A.speed(1); A.step.solve(A); A.panel(); };
for (const b of $('time').children) b.onclick = () => A.speed(+b.dataset.speed);
$('close').onclick = () => { if (A.zoom || A.close) { A.zoom = null; A.close = false; } else A.close = true; closeWord(); A.dirty = true; };
$('sound').onclick = () => { S.sound = !S.sound; Sound.set(S.sound); $('sound').setAttribute('aria-pressed', S.sound); save(); };
const night = () => { document.documentElement.classList.toggle('night', S.night); Draw.setNight(S.night); $('night').setAttribute('aria-pressed', S.night); A.dirty = true; }; $('night').onclick = () => { S.night = !S.night; night(); save(); };
function alone(on) { document.body.classList.toggle('alone', on); $('return').hidden = !on; A.zoom = null; size(); (on ? $('return') : $('name')).focus({ preventScroll: true }); }
$('return').onclick = () => alone(false);
/* all the steps, on a dial */
const dial = $('dial');
function steps(on) {
  dial.hidden = !on; $('steps').setAttribute('aria-expanded', on); if (!on) return; dial.textContent = '';
  const face = el('div', { className: 'face' }); STEPS.forEach((s, i) => { const a = (i + 1) / 12 * TAU, b = el('button', { type: 'button', className: S.done[i + 1] ? 'done' : '', 'aria-label': `Step ${i + 1}: ${s.name}${S.done[i + 1] ? ', done' : ''}`, onclick: () => { steps(false); open(i + 1); } }, String(i + 1)); b.style.left = 50 + 40 * Math.sin(a) + '%'; b.style.top = 50 - 40 * Math.cos(a) + '%'; if (S.at === i + 1) b.setAttribute('aria-current', 'step'); b.onfocus = b.onpointerenter = () => { name.textContent = s.name; }; b.onblur = b.onpointerleave = () => { name.textContent = here(); }; face.append(b); });
  const here = () => S.at === END ? 'Your clock' : STEPS[S.at - 1].name, name = el('p', { textContent: here() }), whole = el('button', { type: 'button', className: 'whole', textContent: 'The finished clock', onclick: () => { steps(false); open(END); } }); face.append(el('div', { className: 'mid' }, name, whole)); dial.append(face); (face.querySelector('[aria-current]') || whole).focus();
}
$('steps').onclick = e => { e.stopPropagation(); steps(dial.hidden); };
addEventListener('pointerdown', e => { if (!dial.hidden && !dial.contains(e.target) && !$('steps').contains(e.target)) steps(false); });
addEventListener('keydown', e => { if (e.key === 'Escape') { if (!dial.hidden) { steps(false); $('steps').focus(); } else if (document.body.classList.contains('alone')) alone(false); } });

/* ---- going away and coming back ---- */
let left = null;
function comeBack(gone, fresh) {
  if (S.at !== END || gone < 2) return; const m = A.m, r = fresh ? 0 : A.rate(), v = 1 + (r || 0) / 86400, fall = P.DRUM * TAU / (P.slowest(A.q) * A.q.N * (A.swing || 1) * 2), runs = m.h / fall, well = Math.abs(r || 0) < 10 && !A.gone();
  if (fresh || well) { if (runs < gone && !S.wound) { m.h = 0; } m.h = runs < gone ? (S.wound ? M.FLOOR_DROP * (1 - (gone * fall / M.FLOOR_DROP) % 1) : 0) : m.h - gone * fall; if (A.bell) { const b = gone / 43200 * 78 * Strike.PER; A.bell.h = b < A.bell.h ? A.bell.h - b : S.wound ? Strike.DROP : 0; } A.setRight(); return; }
  /* a clock that keeps poor time has gone on keeping poor time */
  const on = A.gone() ? 0 : Math.min(gone, S.wound ? gone : runs); A.min0 += on * v / 60; A.sec0 += on * v / 60 * TAU; if (!S.wound || on < runs) m.h = Math.max(0, m.h - on * fall); A.offs = null;
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { left = Date.now(); if (S.at === END) { S.h = A.m.h; S.hb = A.bell.h; S.away = left; save(); } } else { last = performance.now(); owed = 0; if (left) comeBack((Date.now() - left) / 1000); left = null; A.dirty = true; } });
addEventListener('pagehide', () => { if (S.at === END && A.m) { S.h = A.m.h; S.hb = A.bell.h; S.away = Date.now(); save(); } });

function begin(d) {
  if (!d) try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { d = null; }
  if (d && typeof d === 'object' && d.done && d.q) Object.assign(S, d); if (!(S.at >= 1 && S.at <= END)) S.at = 1;
  Sound.set(S.sound); if (S.sound) addEventListener('pointerdown', () => Sound.wake(), { once: true }); $('sound').setAttribute('aria-pressed', S.sound); night(); size(); open(S.at, true); new ResizeObserver(size).observe($('stage')); document.fonts?.ready.then(() => { A.dirty = true; }); last = performance.now(); requestAnimationFrame(frame);
}
self.claude?.hot?.snapshot?.(() => { if (S.at === END && A.m) { S.h = A.m.h; S.hb = A.bell.h; S.away = Date.now(); } return S; });
if (self.claude?.hot?.ready) self.claude.hot.ready(begin); else begin(self.claude?.hot?.data);
self.Clock = { A, S, open, END, aim };
})();
