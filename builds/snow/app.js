/* A letter from the sky: reading flakes, growing them, and names in snow. */
(function () {
'use strict';
const $ = s => document.querySelector(s), W = Weather, L = Letters, make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }, button = (text, cls, fn) => { const b = make('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; };
const calm = matchMedia('(prefers-reduced-motion: reduce)'), NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'], num = n => NUM[n] || String(n), cap = s => s[0].toUpperCase() + s.slice(1), NTH = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'];
const ABOUT = { plate: 'one clear pane', ribs: 'thin, with lines', star: 'fast and spiky', paddle: 'six broad arms', twig: 'thin and sparse', fern: 'feathers' };

/* ---- kept between visits ---- */
const KEY = 'letter-from-the-sky', fresh = () => ({ read: {}, box: [], daily: null, more: 0, now: null }); let store = fresh(); try { store = { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { /* no storage: everything still works */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...store, box: store.box.map(({ code, name }) => ({ code, name })) })); } catch (e) { /* full, or not allowed */ } };

/* ---- a microscope: a round picture of a flake ---- */
const spare = document.createElement('canvas');
class Scope {
  constructor(canvas) { this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.flake = null; this.o = {}; }
  size() { const css = this.canvas.clientWidth; if (!css) return false; const P = Math.max(240, Math.min(760, Math.round(css * Math.min(2.5, devicePixelRatio || 1)))); if (this.canvas.width !== P || this.canvas.height !== P) this.canvas.width = this.canvas.height = P; return true; }
  show(flake, o = {}, quick = false) { this.flake = flake; this.o = o; if (!this.size()) return; const P = this.canvas.width; if (quick) { const q = Math.min(P, 380); spare.width = spare.height = q; Look.draw(spare.getContext('2d'), flake, q, o); this.ctx.imageSmoothingQuality = 'high'; this.ctx.drawImage(spare, 0, 0, P, P); } else Look.draw(this.ctx, flake, P, o); }
  again() { if (this.flake) this.show(this.flake, this.o); }
}
const letter = new Scope($('#cl')), mine = new Scope($('#cm')), grown = new Scope($('#cg')), named = new Scope($('#cn')), speck = new W.Fall([W.AIR.plate]).flake;
const picture = (flake, o = {}, P = 112) => { const c = make('canvas'); c.width = c.height = P; Look.draw(c.getContext('2d'), flake, P, o); return c.toDataURL('image/jpeg', .82); };

/* ---- flakes that were grown before are kept for a while ---- */
const done = new Map(), remember = (key, f) => { done.delete(key); done.set(key, f); if (done.size > 14) done.delete(done.keys().next().value); return f; };

/* ---- the six weathers as pictures ---- */
const face = {}; let faces = W.KEYS.map(k => [k, new W.Fall([W.AIR[k]], 84)]);
function drawFaces(ms) { const t = performance.now(); while (faces.length && performance.now() - t < ms) { const [k, f] = faces[0]; if (f.run(ms)) { face[k] = picture(f.flake, {}, 132); faces.shift(); document.querySelectorAll(`[data-face="${k}"]`).forEach(i => { i.src = face[k]; }); } } }
const faceOf = k => { const i = make('img'); i.alt = ''; i.dataset.face = k; i.width = i.height = 66; if (face[k]) i.src = face[k]; return i; };

/* ---- reading ---- */
let cur = null, target = null, falling = null, ahead = null, view = 'read', swapped = false;
const title = c => c.daily ? 'Today’s letter' : c.more ? `A new letter, ${num(c.layers.length)} layers` : `Letter ${c.n + 1} of ${L.ALL.length}`;
function open(c, back) {
  cur = { guess: c.layers.map(() => null), falls: 0, right: 0, sel: 0, ring: false, won: false, ...c, ...(back || {}) }; falling = null; swapped = false; $('#paper').hidden = true; $('#say').hidden = $('#airs').hidden = false; $('#read').classList.remove('won');
  const key = c.layers.join(); target = done.get(key) || (ahead && ahead.key === key && ahead) || { key, fall: new W.Fall(W.journey(c.layers)) }; if (!target.fall.done) { $('#fl').classList.add('far'); }
  build(); mine.show(speck); if (target.fall.done) landed(); else letter.show(speck); note(); keepNow();
}
const keepNow = () => { if (!cur || cur.won) { store.now = null; } else { const { layers, guess, falls, right, sel, n, bundle, at, shade, pick, daily, more } = cur; store.now = { layers, guess, falls, right, sel, n, bundle, at, shade, pick, daily, more }; } save(); };
function landed() { remember(target.key, target); $('#fl').classList.remove('far'); look(); }
const span = i => { const g = W.GOAL / cur.layers.length; return { from: i ? i * g : -1, to: i === cur.layers.length - 1 ? 1e9 : (i + 1) * g }; };
function look() { const ring = cur.ring && !falling ? span(cur.sel) : {}; if (target.fall.done) letter.show(target.fall.flake, { ...ring, shade: cur.shade && !cur.won }); if (!falling) mine.show(cur.last || speck, cur.last ? ring : {}); }
function build() {
  $('#which').textContent = ''; $('#which').append(make('b', '', title(cur)), document.createTextNode(cur.daily || cur.more ? '' : L.BUNDLES[cur.bundle].name));
  const ol = $('#slots'); ol.textContent = ''; ol.style.setProperty('--n', cur.layers.length); cur.layers.forEach((_, i) => { const li = make('li'), b = button('', 'slot', () => choose(i)); b.addEventListener('keydown', e => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); const j = Math.max(0, Math.min(cur.layers.length - 1, i + d)); choose(j); ol.children[j].firstChild.focus(); } }); li.append(b); ol.append(li); });
  const a = $('#airs'); a.textContent = ''; for (const k of cur.pick) { const b = button('', 'air', () => put(k)); b.dataset.k = k; const t = make('span', 'words'); t.append(make('span', 'nm', cap(k)), make('span', 'ab', ABOUT[k])); b.append(faceOf(k), t); a.append(b); } a.style.setProperty('--k', cur.pick.length); paint();
}
function paint() {
  [...$('#slots').children].forEach((li, i) => { const b = li.firstChild, k = cur.guess[i], good = i < cur.right, now = falling && falling.fall.layer === i; b.className = 'slot' + (i === cur.sel && !falling && !cur.won ? ' sel' : '') + (k ? '' : ' empty') + (good ? ' good' : '') + (now ? ' now' : ''); const key = `${k}|${good}`; if (b.dataset.key !== key) { b.dataset.key = key; b.textContent = ''; if (k) b.append(faceOf(k)); else b.append(make('i', 'hole', '?')); b.append(make('span', 'nm', k ? cap(k) : `Layer ${i + 1}`)); if (good) b.append(make('span', 'tick')); } b.setAttribute('aria-pressed', i === cur.sel); b.setAttribute('aria-label', `Layer ${i + 1}: ${k ? cap(k) : 'not known yet'}${good ? ', right' : ''}`); b.disabled = !!falling; });
  document.querySelectorAll('.air').forEach(b => { b.disabled = !!falling || cur.won; b.classList.toggle('on', cur.guess[cur.sel] === b.dataset.k); }); $('#fall').disabled = !target.fall.done || (!falling && cur.guess.some(k => !k)) || cur.won; $('#fall').textContent = falling ? 'Skip to the end' : 'Let it fall'; $('#read').classList.toggle('swap', swapped); $('#read').classList.toggle('falling', !!falling);
}
/* choosing a layer shows the ring that it made */
function choose(i, ring = true) { if (falling) return; cur.ring = ring && !(cur.sel === i && cur.ring); cur.sel = i; look(); paint(); note(); }
function put(k) { if (falling || cur.won) return; cur.guess[cur.sel] = k; if (cur.sel < cur.right) cur.right = cur.sel; const next = cur.guess.findIndex((g, j) => !g && j > cur.sel), any = next < 0 ? cur.guess.indexOf(null) : next; if (any >= 0) { cur.sel = any; } look(); paint(); note(); keepNow(); }
function note(text) {
  const n = cur.layers.length, empty = cur.guess.filter(k => !k).length; let t = text; if (!t) {
    if (!target.fall.done) t = 'The letter is on its way down.'; else if (cur.told && !empty) t = cur.told;
    else if (cur.ring) t = cur.sel === 0 ? 'The middle was made first, in the top layer of the cloud. What weather was that?' : cur.sel === n - 1 ? 'The outside was made last, just before your sleeve. What weather was that?' : `This ring was made in the ${NTH[cur.sel]} layer. What weather was that?`;
    else if (empty === n) t = cur.n === 0 ? 'This flake fell through two layers of cloud. The middle is the oldest part, the outside the newest. Tap a layer to see its ring, then say which weather made it.' : cur.at === 0 && cur.bundle >= 0 ? L.BUNDLES[cur.bundle].about : 'Start in the middle. Tap a layer to see the ring it made.';
    else t = empty ? `${cap(num(empty))} ${empty === 1 ? 'layer' : 'layers'} to go.` : 'Now let a flake of your own fall through that cloud, and see whether it comes out the same.';
  } if ($('#note').textContent !== t) $('#note').textContent = t;
}
function fallNow() { if (falling) { falling.rush = true; return; } if (cur.guess.some(k => !k) || !target.fall.done) return; const key = cur.guess.join(), had = done.get(key); cur.falls++; cur.ring = false; cur.told = ''; swapped = true; falling = { key, fall: had && calm.matches ? had.fall : new W.Fall(W.journey(cur.guess)), had, t: 0, rush: calm.matches, drawn: 0 }; look(); paint(); note(cap(`${cur.guess.map(k => k).join(', then ')}.`)); }
function judge() {
  const f = falling; falling = null; remember(f.key, f); cur.last = f.fall.flake; const n = cur.layers.length; let right = 0; while (right < n && cur.guess[right] === cur.layers[right]) right++; cur.right = right;
  if (right === n) { win(); return; } cur.sel = right; cur.ring = true; swapped = false; cur.told = right === 0 ? 'The two flakes differ from the very middle. So the first layer is not right yet. The rings are lit in both, for you to compare.' : `The same as far as the ${NTH[right - 1]} layer. After that they part: compare the lit ring in both flakes.`; look(); paint(); note(cur.told); keepNow();
}
function win() {
  cur.won = true; cur.ring = false; swapped = false; const pic = picture(target.fall.flake), p = $('#paper'), old = !cur.daily && !cur.more && store.read[cur.n]; if (cur.daily) store.daily = { date: cur.daily, falls: cur.falls, pic }; else if (cur.more) store.more++; else if (!old || cur.falls < old.falls) store.read[cur.n] = { falls: cur.falls, pic };
  $('#read').classList.add('won'); $('#say').hidden = $('#airs').hidden = true; p.hidden = false; p.textContent = ''; const said = L.tell(cur.layers, cur.n || cur.falls + cur.layers.length); p.append(make('p', 'dear', 'Dear reader,')); said.forEach(s => p.append(make('p', '', s))); p.append(make('p', 'bye', 'And then there was your sleeve.')); p.append(make('p', 'score', cur.falls === 1 ? 'You read it right the first time.' : `You read it in ${num(cur.falls)} falls.`));
  const row = make('div', 'row'), n = cur.n + 1; if (!cur.daily && !cur.more && n < L.ALL.length) row.append(button('Next letter', 'main', () => { open(L.ALL[n]); $('#read').scrollTop = 0; })); else row.append(button('A new letter', 'main', () => more(cur.layers.length))); row.append(button('All letters', 'plain', () => go('all')), button('Keep the flake', 'plain', e => { keep(cur.layers.map(k => W.spotAt(...W.CORNER[k])), pic, title(cur)); e.target.disabled = true; e.target.textContent = 'Kept in your box'; })); p.append(row); look(); paint(); keepNow(); if (!calm.matches) p.animate([{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: 'ease-out' }); p.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' });
}
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }, more = n => { const seed = 5000 + store.more * 7 + n; open({ layers: L.fresh(seed + (Date.now() % 997), n, cur && cur.layers), pick: W.KEYS, n: 0, bundle: -1, more: 1 }); go('read'); };
function daily() { const d = new Date(), seed = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); open({ layers: L.ofDay(seed, 5), pick: W.KEYS, n: 0, bundle: -1, daily: today() }); go('read'); }

/* ---- the list of letters ---- */
function list() {
  const m = $('#all'); m.textContent = ''; const next = L.ALL.findIndex(l => !store.read[l.n]); m.append(make('h2', '', 'All letters'));
  L.BUNDLES.forEach((b, i) => { const s = make('section', 'bundle'); s.append(make('h3', '', b.name), make('p', '', b.about)); const g = make('div', 'letters'); L.ALL.filter(l => l.bundle === i).forEach(l => { const r = store.read[l.n], x = button('', 'env' + (r ? ' read' : '') + (l.n === next ? ' next' : ''), () => { open(l); go('read'); }); if (r) { const im = make('img'); im.src = r.pic; im.alt = ''; x.append(im); } else x.append(make('span', 'seal', String(l.n + 1))); x.setAttribute('aria-label', `Letter ${l.n + 1}${r ? `, read in ${num(r.falls)} ${r.falls === 1 ? 'fall' : 'falls'}` : ', not read yet'}`); x.append(make('span', 'nm', r ? (r.falls === 1 ? 'one fall' : `${num(r.falls)} falls`) : 'unread')); g.append(x); }); s.append(g); m.append(s); });
  const s = make('section', 'bundle'); s.append(make('h3', '', 'More letters'), make('p', '', 'Today’s letter is the same for everybody. The others come from a stock of journeys that were measured first: in each of them, any single wrong layer shows.')); const row = make('div', 'row'); row.append(button(store.daily && store.daily.date === today() ? 'Today’s letter, read' : 'Today’s letter', 'main', daily)); for (const n of [3, 4, 5]) row.append(button(`${cap(num(n))} layers`, 'plain', () => more(n))); s.append(row); m.append(s);
}

/* ---- your box ---- */
function keep(spots, pic, name) { const code = W.code(spots); store.box = store.box.filter(b => b.code !== code || b.name !== name); store.box.unshift({ code, pic, name }); store.box.length = Math.min(store.box.length, 24); save(); if (view === 'grow') box(); }
const previews = [];
function preview(f, image) {
  if (f.pic) { image.src = f.pic; return; }
  const plan = W.decode(f.code);
  if (plan) previews.push({ f, image, plan });
}
function drawPreview() {
  const job = previews[0];
  job.fall ||= new W.Fall(job.plan.map(i => W.AIRS[i]), 96);
  if (!job.fall.run(3)) return;
  job.image.src = job.f.pic = picture(job.fall.flake);
  previews.shift();
}
function box() {
  previews.length = 0;
  const b = $('#boxG'); b.textContent = ''; b.append(make('h2', '', 'Your box')); if (!store.box.length) b.append(make('p', '', 'Flakes that you keep are laid here.')); const g = make('div', 'letters'); store.box.forEach(f => { const x = button('', 'env read', () => { sail(W.decode(f.code), f.name); $('#cg').scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' }); }), im = make('img'); preview(f, im); im.alt = ''; x.append(im, make('span', 'nm', f.name)); x.setAttribute('aria-label', `Grow ${f.name} again`); g.append(x); }); b.append(g);
  const l = make('label', '', 'A flake can be written down. Grow one from its code:'); l.htmlFor = 'code'; const i = make('input'); i.id = 'code'; i.type = 'text'; i.autocomplete = 'off'; i.spellcheck = false; i.maxLength = 60; const t = make('p', 'small'); t.setAttribute('role', 'status'); const row = make('div', 'row'); row.append(i, button('Grow it', 'plain', () => { const s = W.decode(i.value); if (s) sail(s, 'From a code'); else t.textContent = 'That is not the code of a flake. A code has at least two signs: letters, 2 to 9, - or _.'; })); b.append(l, row, t); if (G.spots.length && G.over) { i.value = W.code(G.spots); t.textContent = 'This is the code of the flake above.'; }
}

/* ---- growing your own ---- */
const RINGS = 44, G = { spot: W.spotAt(0, 0), spots: [], on: false, over: false, fall: null, t: 0, plan: null, name: '' }, each = W.GOAL / RINGS, gauge = $('#cp');
const blankG = () => { G.spots = []; G.over = false; G.on = false; G.fall = new W.Fall([W.AIRS[G.spot]]); G.plan = null; G.name = 'My flake'; };
function startG() { blankG(); grown.show(speck); map(); tellG(); }
function tellG() { const s = G.plan && G.on ? G.spots[G.spots.length - 1] : G.spot, m = W.MIX[s === undefined ? G.spot : s].map((v, i) => [v, W.KEYS[i]]).sort((a, b) => b[0] - a[0]); $('#mix').textContent = !G.spots.length && !G.moved ? 'Move the dot to choose the weather.' : G.over ? (G.name === 'My flake' ? 'Down. No other flake has had this journey.' : `${G.name}, grown again.`) : m[0][0] > .75 ? `${cap(m[0][1])} weather.` : m[0][0] < .22 ? 'A bit of everything.' : `Between ${m[0][1]} and ${m[1][1]}.`; $('#go').textContent = G.over ? 'Another one' : G.on ? 'Hold still' : G.fall.flake.size ? 'Go on falling' : 'Let it fall'; $('#keepG').disabled = !G.over; $('#again').disabled = !G.fall.flake.size && !G.spots.length; }
/* follow a journey that is already known */
function sail(plan, name) { startG(); G.plan = plan; G.name = name; G.on = true; if (view !== 'grow') go('grow'); tellG(); }
function stepG(dt) {
  if (!G.on || G.over) return; G.t += dt; const f = G.fall.flake, pace = G.plan ? 26 : 15, want = calm.matches && G.plan ? 1e9 : Math.min(f.size + Math.max(1, pace * dt * 1.6), G.t * pace), t = performance.now();
  while (performance.now() - t < 13 && f.size < Math.min(want, W.GOAL)) { if (G.plan) { G.fall.airs = G.plan.map(s => W.AIRS[s]); const at = Math.min(RINGS - 1, Math.floor(f.size / each)); if (at >= G.spots.length) { G.spots.push(G.plan[W.ring(f.size, G.plan.length)]); G.spot = G.spots[G.spots.length - 1]; } } else { const at = Math.min(RINGS - 1, Math.floor(f.size / each)); while (G.spots.length <= at) G.spots.push(G.spot); f.air(W.AIRS[G.spots[at]]); }
    if (G.plan) { if (G.fall.run(3, Math.min(want, f.size + 1))) break; } else { const s = f.size; for (let i = 0; i < 400 && f.size === s; i++) f.step(); } }
  if (f.size >= W.GOAL) { G.over = true; G.on = false; if (G.plan) G.spots = G.plan.slice(); grown.show(f); map(); tellG(); box(); } else { grown.show(f, {}, true); map(); tellG(); } if (G.t * pace > f.size + 6) G.t = f.size / pace;
}
/* the map of the weather */
const XY = (q, r, s) => [s / 2 + (q + r / 2) * s * .098, s / 2 + r * .866 * s * .098];
function map() {
  const s = $('#field').clientWidth; if (!s) return; const d = Math.min(2, devicePixelRatio || 1); if (gauge.width !== Math.round(s * d)) gauge.width = gauge.height = Math.round(s * d); const c = gauge.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, s, s); c.beginPath(); for (let i = 0; i < 6; i++) { const [x, y] = XY(...[[0, -4], [4, -4], [4, 0], [0, 4], [-4, 4], [-4, 0]][i].map(v => v * 1.12), s); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.closePath(); c.fillStyle = '#17237a'; c.fill();
  W.SPOTS.forEach(([q, r]) => { const [x, y] = XY(q, r, s); c.fillStyle = 'rgba(190,214,255,.5)'; c.beginPath(); c.arc(x, y, 2.2, 0, 7); c.fill(); }); if (G.spots.length) { c.strokeStyle = '#ff9d7a'; c.lineWidth = 2.5; c.lineJoin = c.lineCap = 'round'; c.beginPath(); G.spots.forEach((p, i) => { const [x, y] = XY(...W.SPOTS[p], s); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); }
  const [x, y] = XY(...W.SPOTS[G.spot], s), dot = $('#dot'); dot.style.transform = `translate(${x}px, ${y}px)`; dot.setAttribute('aria-valuetext', $('#mix').textContent);
}
function corners() { const f = $('#field'); f.querySelectorAll('.corner').forEach(e => e.remove()); for (const k of W.KEYS) { const b = button('', 'corner', () => steer(W.spotAt(...W.CORNER[k]))); b.append(faceOf(k), make('span', 'nm', cap(k))); const [q, r] = W.CORNER[k], s = 100, [x, y] = XY(q * 1.12, r * 1.12, s); b.style.left = x + '%'; b.style.top = y + '%'; b.dataset.k = k; b.setAttribute('aria-label', `${cap(k)} weather`); f.append(b); } }
function steer(spot) { if (spot < 0) return; if (G.over || G.plan) startG(); G.moved = true; G.spot = spot; map(); tellG(); }
{ const f = $('#field'); let on = false; const near = e => { const r = f.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = 0, bd = 1e9; W.SPOTS.forEach(([q, w], i) => { const p = XY(q, w, r.width), d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = i; } }); steer(best); }; f.addEventListener('pointerdown', e => { if (e.target.closest('.corner')) return; on = true; f.setPointerCapture(e.pointerId); near(e); }); f.addEventListener('pointermove', e => { if (on) near(e); }); for (const x of ['pointerup', 'pointercancel']) f.addEventListener(x, () => { on = false; }); $('#dot').addEventListener('keydown', e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); const [q, r] = W.SPOTS[G.spot]; let s = W.spotAt(q + d[0], r + d[1]); if (s < 0 && d[1]) s = W.spotAt(q - d[1], r + d[1]); steer(s); }); }
$('#go').addEventListener('click', () => { if (G.over) { startG(); G.on = true; G.t = 0; } else { G.on = !G.on; G.t = G.fall.flake.size / (G.plan ? 26 : 15); } tellG(); }); $('#again').addEventListener('click', startG); $('#keepG').addEventListener('click', () => { keep(G.plan || G.spots, picture(G.fall.flake), G.name); $('#keepG').disabled = true; });

/* ---- a word in snow ---- */
const N = { word: '', fall: null, t: 0, ring: -1, over: false }; let typed = 0;
function spell(now) { const raw = $('#word').value, w = W.plainly(raw); if (w === N.word && !now) return; N.word = w; N.ring = -1; const s = $('#spell'); s.textContent = ''; $('#keepN').disabled = true; $('#keepN').textContent = 'Keep it'; if (!w) { N.fall = null; named.show(speck); $('#nameNote').textContent = raw.trim() ? 'This needs letters from a to z, or numbers.' : ''; return; } [...w].forEach((ch, i) => { const b = button(ch.toUpperCase(), 'ch', () => { N.ring = N.ring === i ? -1 : i; if (N.over) nameRing(); }); b.setAttribute('aria-label', `Letter ${ch}: show its ring`); s.append(b); }); N.spots = [...w].map(W.letterSpot); N.fall = new W.Fall(N.spots.map(i => W.AIRS[i])); N.t = 0; N.over = false; $('#nameNote').textContent = ''; }
function nameRing() { const g = W.GOAL / N.word.length, i = N.ring; named.show(N.fall.flake, i < 0 ? {} : { from: i ? i * g : -1, to: i === N.word.length - 1 ? 1e9 : (i + 1) * g }); [...$('#spell').children].forEach((b, j) => { b.classList.toggle('on', j === i); b.setAttribute('aria-pressed', j === i); }); $('#nameNote').textContent = i < 0 ? 'The first letter is in the middle, the last is at the tips. Tap a letter to see its ring.' : `${N.word[i].toUpperCase()} fell in weather nearest to ${W.mostly(N.spots[i])}.`; }
function stepN(dt) { if (!N.fall || N.over) return; N.t += dt; const f = N.fall; if (f.run(13, calm.matches ? 1e9 : N.t * 34)) { N.over = true; N.ring = -1; nameRing(); $('#keepN').disabled = false; } else { named.show(f.flake, {}, true); const l = f.layer; [...$('#spell').children].forEach((b, j) => b.classList.toggle('on', j === l)); } if (N.t * 34 > f.flake.size + 9) N.t = (f.flake.size + 2) / 34; }
$('#word').addEventListener('input', () => { clearTimeout(typed); typed = setTimeout(spell, 420); }); $('#word').addEventListener('keydown', e => { if (e.key === 'Enter') { clearTimeout(typed); spell(true); } }); $('#keepN').addEventListener('click', e => { keep(N.spots.length > 1 ? N.spots : [N.spots[0], N.spots[0]], picture(N.fall.flake), $('#word').value.trim()); e.target.disabled = true; e.target.textContent = 'Kept in your box'; });

/* ---- why ---- */
let whyJobs = null;
function why() {
  const m = $('#why'); if (m.childElementCount) return; const part = (h, ...ps) => { const s = make('section'); s.append(make('h2', '', h)); for (const p of ps) s.append(typeof p === 'string' ? make('p', '', p) : p); m.append(s); return s; }, disc = (label) => { const f = make('figure', 'scope small'), c = make('canvas'); c.setAttribute('role', 'img'); c.setAttribute('aria-label', label); f.append(c, make('figcaption', '', label)); return [f, c]; };
  const [f1, c1] = disc('A flake with six equal arms'), [f2, c2] = disc('The same, with one arm from another journey, stuck on'), pair = make('div', 'pair'); pair.append(f1, f2); const many = make('div', 'pair four'), cs = []; for (let i = 0; i < 4; i++) { const [f, c] = disc(`Letter by letter: ${['rain', 'grain', 'train', 'brain'][i]}`); f.lastChild.textContent = cap(['rain', 'grain', 'train', 'brain'][i]); many.append(f); cs.push(c); }
  const svg = lattice();
  part('Why it has six arms', 'When water freezes, its smallest parts, the molecules, take hold of each other in rings of six. Every flake is built of such rings, billions of billions of them, and so it has six sides from the start. The corners stick out furthest into the damp air, so they catch the most water and grow fastest. That is how six corners turn into six arms.', svg);
  part('Why the arms are alike', 'Nothing tells one arm what the other is doing. They are alike because they fall together. A flake is a few millimetres wide, and the weather on one side of it is the weather on the other side.', pair, 'Real flakes are rarely as neat as the ones on this page. Most are bumped, broken or lopsided. The neat ones are the ones that people photograph.');
  part('Why no two are the same', 'A flake grows for half an hour or more on its way down, and the weather around it changes all the time. When you steer a flake yourself, this page asks for the weather forty-four times, with sixty-one kinds to choose from. That already makes a number of possible journeys with seventy-nine digits.', many, 'One letter more or less, and the whole flake changes.');
  part('What is true here, and what is not', 'The flakes are not drawn. They are grown, by rules that two mathematicians, Janko Gravner and David Griffeath, published in 2008: vapour spreads through the air, some of it freezes at the edge, a cell joins the ice when it has gathered enough, and a little always melts back. The six kinds of weather are six settings of those rules: how damp the air is, how readily the edge takes hold, and how much melts back.', 'The names are made up for this page. In a real cloud the shape depends on temperature and damp: around fifteen degrees below zero in very damp air you get ferns, in drier air plates. Between about five and ten below, flakes grow into needles and columns. Those are left out here, because from above they look like nothing much.', 'Ukichiro Nakaya was the first to grow snow crystals in a laboratory, in Japan in 1936, on the tip of a rabbit hair. He worked out which weather makes which shape, and called snow a letter sent from the sky.');
  whyJobs = [{ f: new W.Fall(W.journey(['plate', 'star', 'fern'])), go: x => { small(c1, x.flake); whyJobs.first = x.flake; } }, { f: new W.Fall(W.journey(['star', 'fern', 'paddle'])), go: x => patched(c2, whyJobs.first, x.flake) }, ...['rain', 'grain', 'train', 'brain'].map((w, i) => ({ f: new W.Fall([...w].map(ch => W.AIRS[W.letterSpot(ch)])), go: x => small(cs[i], x.flake) }))];
}
const small = (c, f) => { c.width = c.height = 400; Look.draw(c.getContext('2d'), f, 400); };
function patched(c, a, b) { small(c, a); const t = make('canvas'); small(t, b); const x = c.getContext('2d'); x.save(); x.beginPath(); x.moveTo(200, 200); x.arc(200, 200, 300, -Math.PI / 6 - Math.PI / 6, 0); x.closePath(); x.clip(); x.drawImage(t, 0, 0); x.restore(); }
function lattice() { const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'); s.setAttribute('viewBox', '0 0 560 190'); s.setAttribute('class', 'lattice'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'Rings of six, joined into a sheet with six sides'); let lines = '', dots = ''; const R = 17, seen = new Set(), hexes = (cx, cy, n) => { for (let q = -n; q <= n; q++) for (let r = Math.max(-n, -q - n); r <= Math.min(n, -q + n); r++) { const x = cx + R * 1.732 * (q + r / 2), y = cy + R * 1.5 * r, pts = []; for (let i = 0; i < 6; i++) pts.push([x + R * Math.sin(i * Math.PI / 3), y - R * Math.cos(i * Math.PI / 3)]); pts.forEach((p, i) => { const o = pts[(i + 1) % 6], k = [p, o].map(v => v.map(Math.round).join()).sort().join('/'); if (!seen.has(k)) { seen.add(k); lines += `M${p.map(v => v.toFixed(1)).join(' ')}L${o.map(v => v.toFixed(1)).join(' ')}`; } const d = p.map(Math.round).join(); if (!seen.has(d)) { seen.add(d); dots += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.600"/>`; } }); } }; hexes(50, 95, 0); hexes(190, 95, 1); hexes(420, 95, 3); s.innerHTML = `<path d="${lines}" fill="none" stroke="#7f93c8" stroke-width="2"/><g fill="#1c2a86">${dots}</g>`; return s; }

/* ---- going from part to part ---- */
function go(v) { view = v; document.body.dataset.view = v; for (const id of ['read', 'all', 'grow', 'name', 'why']) $('#' + id).hidden = id !== v; document.querySelectorAll('nav button').forEach(b => { const on = b.dataset.go === v || (v === 'all' && b.dataset.go === 'read'); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); }); if (v === 'all') list(); if (v === 'grow') { if (!G.fall) blankG(); corners(); box(); grown.show(G.fall.flake.size ? G.fall.flake : speck); map(); tellG(); } if (v === 'name') { if (!N.fall && !N.word) spell(true); else if (N.over) nameRing(); } if (v === 'why') why(); if (v === 'read' && cur) look(); $('#' + v).scrollTop = 0; }
document.querySelectorAll('nav button').forEach(b => b.addEventListener('click', () => go(b.dataset.go))); $('#allOf').addEventListener('click', () => go('all')); $('#fall').addEventListener('click', fallNow);
/* a tap on a flake picks the ring under the finger; on a phone, a tap on the small one swaps the two */
for (const [id, s] of [['#fl', 0], ['#fm', 1]]) $(id).addEventListener('click', e => { if (!cur || falling) return; const fig = $(id), small = fig.offsetWidth < 200 && matchMedia('(max-width: 859px), (max-height: 560px)').matches; if (small) { swapped = !!s; paint(); requestAnimationFrame(() => look()); return; } const r = fig.querySelector('canvas').getBoundingClientRect(), k = 2 * W.R * 1.06 / r.width, x = Math.abs(e.clientX - r.left - r.width / 2) * k, y = Math.abs(e.clientY - r.top - r.height / 2) * k, hex = Math.max(x / .8660254, y + x * .5773503); if (hex > W.R + 8) { cur.ring = false; look(); paint(); note(); } else choose(W.ring(hex, cur.layers.length)); });

/* ---- every frame ---- */
let last = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000); last = now; if (faces.length) drawFaces(10);
  else if (view === 'grow' && previews.length && !G.on) drawPreview();
  if (view === 'read' && cur) {
    if (!target.fall.done) { if (target.fall.run(faces.length ? 6 : 15)) { landed(); paint(); note(); } }
    else if (falling) { const f = falling; f.t += dt; const was = f.fall.layer; if (f.fall.run(f.rush ? 30 : 13, f.rush ? 1e9 : f.t * 36)) judge(); else { mine.show(f.fall.flake, {}, true); if (f.fall.layer !== was) paint(); } if (f.t * 36 > f.fall.flake.size + 9) f.t = (f.fall.flake.size + 2) / 36; }
    else if (!cur.daily && !cur.more && cur.n + 1 < L.ALL.length) { const next = L.ALL[cur.n + 1].layers, key = next.join(); if (!ahead || ahead.key !== key) ahead = done.get(key) || { key, fall: new W.Fall(W.journey(next)) }; if (!ahead.fall.done) ahead.fall.run(5); }
  } else if (view === 'grow') stepG(dt); else if (view === 'name') stepN(dt); else if (view === 'why' && whyJobs && whyJobs.length) { if (whyJobs[0].f.run(12)) { const j = whyJobs[0]; j.go(j.f); const first = whyJobs.first; whyJobs.shift(); whyJobs.first = first; } }
}
let resized = 0; addEventListener('resize', () => { clearTimeout(resized); resized = setTimeout(() => { if (view === 'read' && cur) look(); if (view === 'grow') { grown.again(); map(); } if (view === 'name') named.again(); }, 120); });
document.addEventListener('visibilitychange', () => { last = performance.now(); });

/* ---- start ---- */
let begun = false; function start(data) { if (begun) return; begun = true; if (data && data.store) store = { ...fresh(), ...data.store }; const now = store.now, next = L.ALL.findIndex(l => !store.read[l.n]); try { if (now && Array.isArray(now.layers) && now.layers.every(k => W.AIR[k]) && now.guess.length === now.layers.length) open(now, { guess: now.guess, falls: now.falls, right: now.right, sel: now.sel }); else open(L.ALL[next < 0 ? 0 : next]); } catch (e) { open(L.ALL[0]); } go((data && data.view) || 'read'); requestAnimationFrame(frame); }
self.claude?.hot?.snapshot?.(() => ({ store, view })); if (self.claude?.hot?.ready) self.claude.hot.ready(start); else start(self.claude?.hot?.data);
window.Sky = { get state() { return { cur, target, falling, G, N, view, store }; }, open, go, put, choose, fallNow, sail, steer };
})();
