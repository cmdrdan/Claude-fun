(function () {
'use strict';
const O = Orders, P = Patterns, $ = id => document.getElementById(id), KEY = 'belltower.v1';
const S = { tab: 'listen', pat: 'hunt6', follow: 2, pace: 62, ropePace: 34, wait: true, level: 0, best: {}, every: 0, paths: [[], [], [], []], won: {}, block: { n: 4, steps: ['x', '14', 'x', '14', 'x', '14', 'x', '14'], mirror: true, at: 7 }, found: [], callOn: 5, calls: { 5: [], 6: [] }, aim: { 5: 60, 6: 36 }, homes: { 5: [], 6: [] }, seen: 0 };
self.claude?.hot?.snapshot?.(() => S);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* the page works without it */ } };
function h(tag, props, ...kids) { const e = document.createElement(tag); for (const [k, v] of Object.entries(props || {})) { if (v === undefined || v === null || v === false) continue; if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && k !== 'list' && k !== 'role') e[k] = v; else e.setAttribute(k, v === true ? '' : v); } for (const x of kids.flat(Infinity)) if (x !== null && x !== undefined && x !== false) e.append(x); return e; }
const btn = (label, fn, cls, more) => h('button', { class: 'btn ' + (cls || ''), onclick: fn, ...more }, label);
const say = t => { $('live').textContent = ''; setTimeout(() => { $('live').textContent = t; }, 30); };
const spell = o => o.join(' '), CALL = { p: 'Plain', b: 'Bob', s: 'Single' };

/* ---------------- the stage ---------------- */
const sound = Bells.make(), ring = new Ringing.Ring(sound), tower = new Tower($('tower')), chart = new Chart($('chart')), map = new OrderMap($('map'));
let full = false, dirty = true, showMap = null, onFrame = null, panel = null, auto = true;
const rowTime = v => 3.3 * Math.pow(.6 / 3.3, v / 100);
function size() { const a = $('towerbox').getBoundingClientRect(), b = $('chartbox').getBoundingClientRect(), m = $('mapbox').getBoundingClientRect(); if (tower.w !== a.width || tower.h !== a.height) tower.size(a.width, a.height); if (chart.w !== b.width || chart.h !== b.height) { chart.cv.width = 1; chart.size(b.width, b.height); } if (!$('mapbox').hidden && (map.w !== m.width || map.h !== m.height)) map.size(m.width, m.height); dirty = true; }
function rowNow(beat) { const N = ring.piece.N; let r = Math.max(0, Math.floor(beat / (N + .5)) - 1); while (O.when(r + 1, 0, N) <= beat) r++; return r; }
function frame() {
  requestAnimationFrame(frame); if (document.hidden) return; const live = ring.playing || Math.abs(map.vy) > .0005; if (!live && !dirty) return; dirty = false;
  if (!ring.piece) return; const beat = ring.shown(), N = ring.piece.N;
  tower.draw({ N, beat, piece: ring.piece, follow: chart.follow, mine: ring.mine, done: ring.done, wait: ring.wait });
  let upto = -1, r = 0; if (beat >= 0) { r = rowNow(beat); const i = ring.piece.index(r); if (i >= 0) upto = i + Math.min(1, (beat - O.when(r, 0, N)) / N); }
  if (full) chart.draw(chart.orders.length, false, null); else chart.draw(upto, ring.playing || beat > 0, ring.mine && !ring.wait ? marks() : null);
  if (showMap) { if (Math.abs(map.vy) > .0005) { map.yaw += map.vy; map.vy *= .94; } map.draw(...showMap()); }
  if (onFrame) onFrame(r, upto, beat);
}
const marks = () => { const out = []; for (const [r, off] of ring.done) if (r >= ring.piece.lead) out.push([r - ring.piece.lead, off === null ? null : off / ring.beatTime]); return out; };
function put(piece, block, o = {}) { full = !!o.full; ring.mine = o.mine || 0; ring.wait = !!o.wait; ring.load(piece); chart.after = o.after || null; chart.free = null; chart.set(piece.orders, piece.n, block, { cover: piece.cover, follow: o.follow || o.mine || 0, red: o.red, close: o.close, bad: o.bad, labels: o.labels, keep: o.keep }); if (o.end) { chart.cam = chart.aim(piece.orders.length - 1); } dirty = true; }
function layout(split) { $('mapbox').hidden = !split; $('work').classList.toggle('split', !!split); showMap = split || null; size(); }

$('sound').onclick = () => { setSound(!sound.on); };
function setSound(on) { ring.shift(() => { if (on) { sound.start(); if (ring.piece) sound.ready(ring.piece.N); } else sound.off(); }); $('sound').setAttribute('aria-pressed', String(sound.on)); if (panel && panel.sync) panel.sync(); }
$('tower').addEventListener('pointerdown', e => { const b = tower.hit(e.offsetX, ring.piece.N); if (panel && panel.rope) panel.rope(b, e); });
$('tower').addEventListener('keydown', e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d || !panel || !panel.rope || ring.mine || !chart.follow) return; e.preventDefault(); const n = ring.piece.n, b = (chart.follow - 1 + d + n) % n + 1; panel.rope(b, e); say('Following bell ' + b); });
let grab = null; $('chart').addEventListener('pointerdown', e => { grab = { x: e.clientX, y: e.clientY }; $('chart').setPointerCapture(e.pointerId); });
$('chart').addEventListener('pointermove', e => { if (!grab) return; chart.drag(e.clientX - grab.x, e.clientY - grab.y); grab = { x: e.clientX, y: e.clientY }; dirty = true; });
for (const n of ['pointerup', 'pointercancel']) $('chart').addEventListener(n, () => { grab = null; clearTimeout(chart.back); chart.back = setTimeout(() => { chart.free = null; }, 2500); });
$('chart').addEventListener('wheel', e => { if (!chart.maxX() && !chart.maxY()) return; e.preventDefault(); chart.drag(-(e.deltaX || (chart.maxY() ? 0 : e.deltaY)), chart.maxY() ? -e.deltaY : 0); dirty = true; clearTimeout(chart.back); chart.back = setTimeout(() => { chart.free = null; }, 2500); }, { passive: false });
let spin = null; $('map').addEventListener('pointerdown', e => { spin = { x: e.clientX, y: e.clientY, far: 0 }; map.vy = 0; $('map').setPointerCapture(e.pointerId); });
$('map').addEventListener('pointermove', e => { if (!spin) return; const dx = e.clientX - spin.x, dy = e.clientY - spin.y; spin.far += Math.abs(dx) + Math.abs(dy); spin.x = e.clientX; spin.y = e.clientY; if (map.n === 4 && spin.far > 6) { map.yaw += dx * .009; map.vy = dx * .009; map.pitch = Math.max(-1.3, Math.min(1.3, map.pitch - dy * .009)); } dirty = true; });
$('map').addEventListener('pointerup', e => { if (spin && spin.far <= 6 && panel && panel.pick) { map.vy = 0; panel.pick(e.offsetX, e.offsetY); } spin = null; dirty = true; });
let slept = false; document.addEventListener('visibilitychange', () => { if (document.hidden) { slept = ring.playing; ring.pause(); } else if (slept) { ring.play(); slept = false; } dirty = true; });
addEventListener('keydown', e => { if (panel && panel.key && panel.key(e)) e.preventDefault(); });

/* ---------------- small drawings ---------------- */
function glyph(n, sw, w = 40, ht = 34) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), x = i => 5 + i * (w - 10) / (n - 1), to = O.rounds(n).map((_, i) => i); for (const i of sw) { to[i] = i + 1; to[i + 1] = i; }
  s.setAttribute('viewBox', `0 0 ${w} ${ht}`); s.setAttribute('width', w); s.setAttribute('height', ht); s.setAttribute('aria-hidden', 'true');
  to.forEach((t, i) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', `M${x(i)} 4C${x(i)} ${ht * .5} ${x(t)} ${ht * .5} ${x(t)} ${ht - 4}`); p.setAttribute('fill', 'none'); p.setAttribute('stroke', t === i ? '#c3243f' : '#1f2a5c'); p.setAttribute('stroke-width', '3'); p.setAttribute('stroke-linecap', 'round'); s.append(p); }); return s;
}
const speed = (key, fn) => h('label', { class: 'speed' }, 'Speed', h('input', { type: 'range', min: 0, max: 100, value: S[key], 'aria-label': 'Speed', oninput: e => { S[key] = +e.target.value; ring.shift(() => { ring.rowTime = rowTime(S[key]); }); save(); if (fn) fn(); } }));
/* one button that starts the ringing and then stops it */
const ringer = (begin, back) => { const b = btn('Ring', () => { if (b.dataset.on) { ring.stop(); back(); } else { if (!sound.on) setSound(true); begin(); b.dataset.on = '1'; b.textContent = 'Stop'; } }, 'main', { 'data-k': 'go' }); return b; };
const NTH = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'], TH = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
const stays = s => { if (s === 'x') return 'all swap'; const l = [...s].map(c => TH[c - 1]); return `${l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0]} ${l.length > 1 ? 'stay' : 'stays'}`; };
const extra = n => h('p', { class: 'dim' }, `Bell ${n + 1} is an extra. It always strikes last, to keep the beat.`);
const starred = n => h('span', { class: 'stars', 'aria-label': n + ' of 3 stars' }, '★'.repeat(n) + '☆'.repeat(3 - n));
function show(...kids) { $('panel').replaceChildren(...kids.flat().filter(Boolean)); }
const keepScroll = fn => { const y = $('panel').scrollTop, id = document.activeElement && document.activeElement.dataset.k; fn(); $('panel').scrollTop = y; if (id) { const e = $('panel').querySelector(`[data-k="${id}"]`); if (e && !e.disabled) e.focus({ preventScroll: true }); else { const m = $('panel').querySelector('.btn:not(:disabled), .step:not(:disabled)'); if (m) m.focus({ preventScroll: true }); } } };
const fromTop = fn => { keepScroll(fn); $('panel').scrollTop = 0; };

/* ================ Listen ================ */
const hunts = m => m.id.startsWith('hunt');
function listen() {
  layout(null); const m = P.get(S.pat), c = P.course(m); if (S.follow > m.n) S.follow = 2; ring.rowTime = rowTime(S.pace);
  put({ n: m.n, cover: m.n % 2 && m.n > 3, orders: c.orders, loop: true, lead: 2 }, hunts(m) ? c.orders.length : m.steps.length, { follow: S.follow });
  const go = btn('', () => { if (ring.playing) ring.pause(); else { if (!sound.on) setSound(true); ring.play(); } auto = ring.playing; panel.sync(); }, 'main', { 'data-k': 'go' });
  const loud = btn('Turn on the sound', () => { setSound(true); panel.sync(); go.focus({ preventScroll: true }); }, 'main', { 'data-k': 'loud' });
  const follow = h('p', { class: 'dim' });
  const draw = () => {
    const cover = m.n % 2 && m.n > 3;
    show(h('p', { class: 'first' }, 'Each bell swings in a full circle, which takes about two seconds. That is too slow for a tune, so ringers play orders instead. Every bell strikes once. Then each bell stays in its place or swaps with a neighbour, and they all strike again.'),
      h('div', { class: 'row' }, loud, go, speed('pace')), follow,
      h('div', { class: 'row' }, h('span', { id: 'howmany' }, 'Bells'), h('div', { class: 'seg', role: 'group', 'aria-labelledby': 'howmany' }, [3, 4, 5, 6, 7, 8].map(n => h('button', { 'aria-pressed': String(n === m.n), 'data-k': 'n' + n, onclick: () => { const l = P.on(n); pick((l.find(x => x.name === m.name) || l[l.length > 1 ? 1 : 0]).id); } }, String(n))))),
      h('div', { class: 'names', role: 'group', 'aria-label': 'Patterns' }, P.on(m.n).map(x => h('button', { 'aria-pressed': String(x === m), 'data-k': x.id, onclick: () => pick(x.id) }, x.name, h('small', null, P.course(x).orders.length + ' orders')))),
      h('p', null, m.about), cover && extra(m.n),
      h('p', { class: 'dim' }, `${c.orders.length} orders without a repeat, and then the bells are home: back at ${spell(O.rounds(m.n))}. One column is one block: the steps that are rung over and over.`),
      btn('Take a rope in this pattern', () => { S.level = LEVELS.length; tab('rope'); }, '', { 'data-k': 'take' }),
      h('details', null, h('summary', null, 'What ringers call these things'), h('p', null, 'An order is a ', h('b', null, 'row'), '. The step from one order to the next is a ', h('b', null, 'change'), '. A pattern is a ', h('b', null, 'method'), ', and a block is a ', h('b', null, 'lead'), '. Bells striking in order from 1 to the last are ringing ', h('b', null, 'rounds'), '. Bell 1, the highest, is the ', h('b', null, 'treble'), ', and the deepest is the ', h('b', null, 'tenor'), '. The thick line is the ', h('b', null, 'blue line'), ': ringers learn it by heart.'), h('p', null, 'To find a real tower near you, look in ', h('a', { href: 'https://dove.cccbr.org.uk/', target: '_blank', rel: 'noopener' }, 'Dove’s Guide'), '.'), h('p', null, 'The patterns here follow the notation of the Central Council of Church Bell Ringers.')));
  };
  const pick = id => { S.pat = id; const was = ring.playing || auto; save(); keepScroll(listen); if (was) ring.play(); panel.sync(); };
  panel = { sync() { go.textContent = ring.playing ? 'Stop' : 'Ring'; loud.hidden = sound.on || !ring.playing; go.classList.toggle('main', loud.hidden); follow.textContent = `Read the numbers from the top. Each row is one order, and the first number strikes first. First place is the front, last place is the back. The thick line follows bell ${chart.follow}.${chart.follow === 1 ? '' : ' The red line follows bell 1.'} Press another rope to follow that bell.`; }, rope(b) { if (!b) return; S.follow = b; chart.look(b); save(); dirty = true; panel.sync(); } }; onFrame = null; draw(); panel.sync();
}

/* ================ Take a rope ================ */
const LEVELS = [
  { id: 'r', pat: null, n: 6, bell: 4, name: 'Keep the beat', about: 'The order never changes. Just strike fourth, every time.' },
  { id: 'h4', pat: 'hunt4', bell: 1, blocks: 8, name: 'Hunt to the back', about: 'You strike first, then second, third, last. Strike last twice, then come forward to the front again.' },
  { id: 'h6', pat: 'hunt6', bell: 3, blocks: 12, name: 'Six bells hunting', about: 'The same hunting with six bells. Your bell starts in the middle.' },
  { id: 'b5', pat: 'bob5', bell: 1, blocks: 2, name: 'Bell 1 in Plain Bob', about: 'Bell 1 only hunts, straight back and straight forward, while the others do more.' },
  { id: 'g5', pat: 'grand5', bell: 3, blocks: 3, name: 'Grandsire', about: 'Now your bell dodges: it swaps with a neighbour, and then swaps straight back. Watch the thick line ahead of you.' },
  { id: 'b6', pat: 'bob6', bell: 2, blocks: 5, name: 'Plain Bob on six', about: 'Sixty orders, the whole way home.' },
  { id: 'c6', pat: 'clem6', bell: 3, blocks: 5, name: 'St Clement’s', about: 'Dodge, dodge, dodge at the front, and then away to the back.' },
  { id: 'k6', pat: 'kent6', bell: 2, blocks: 3, name: 'Kent Treble Bob', about: 'Your bell dodges in almost every place. It is easy to lose count.' },
  { id: 's6', pat: 'camb6', bell: 2, blocks: 3, name: 'Cambridge on six', about: 'No two parts of the line are alike.' },
  { id: 's8', pat: 'camb8', bell: 2, blocks: 2, name: 'Cambridge on eight', about: 'Eight bells share the time that six had, so there is less room to miss.' },
  { id: 'x8', pat: 'bris8', bell: 3, blocks: 2, name: 'Bristol', about: 'If you can ring this well, go and find a real tower.' }
];
function level(i) { if (i < LEVELS.length) return LEVELS[i]; const m = P.get(S.pat), L = m.steps.length; return { id: 'own', pat: S.pat, bell: Math.min(S.follow, m.n), blocks: Math.max(1, Math.round(Math.min(64, P.course(m).orders.length) / L)), name: 'Your choice', about: `${m.name} on ${m.n} bells, ringing bell ${Math.min(S.follow, m.n)}. Pick a different one under Listen.` }; }
function lesson(L) { if (!L.pat) { const o = O.rounds(L.n); return { n: L.n, orders: Array.from({ length: 12 }, () => o), block: 12 }; } const m = P.get(L.pat), c = P.course(m).orders, k = L.blocks * m.steps.length, o = []; for (let i = 0; i <= k; i++) o.push(c[i % c.length]); return { n: m.n, cover: m.n % 2 && m.n > 3, orders: o, block: hunts(m) ? c.length : m.steps.length }; }
function rope(result) {
  layout(null); document.body.classList.remove('ringing'); size(); const L = level(S.level), z = lesson(L); ring.rowTime = rowTime(S.ropePace);
  const ready = () => put({ n: z.n, cover: z.cover, orders: z.orders, bare: true, lead: 2 }, z.block, { mine: L.bell, follow: L.bell, wait: S.wait, close: false }); if (!result) ready(); onFrame = null;
  const start = () => { ready(); if (!sound.on) setSound(true); document.body.classList.add('ringing'); size();
    const tell = h('p', { class: 'say' }, S.wait ? 'Get ready.' : 'Two practice orders first.'), place = h('p', { class: 'say' }, ''), word = h('span', null, S.wait ? 'Wait' : 'Pull'), pad = h('button', { class: 'pad' + (S.wait ? ' idle' : ''), 'data-k': 'pad' }, word);
    const pull = e => { const when = ring.clock() - Math.max(0, Math.min(.2, (performance.now() - e.timeStamp) / 1000)), got = ring.pull(when); if (!got) { if (ring.playing) tell.textContent = 'Not yet. Your turn is coming.'; return; } const x = got.off / ring.beatTime; tell.textContent = ring.wait ? (got.r < 2 ? 'Good. Keep going.' : `${got.r - 1} of ${z.orders.length} rung`) : Math.abs(x) <= .16 ? 'Spot on' : Math.abs(x) <= .36 ? (x < 0 ? 'A touch early' : 'A touch late') : x < 0 ? 'Early' : 'Late'; dirty = true; };
    pad.addEventListener('pointerdown', e => { e.preventDefault(); pull(e); }); 
    show(h('div', { class: 'row turn' }, place, btn('Stop', () => { ring.stop(); rope(); }, '', { 'data-k': 'stop' })), pad, tell, h('p', { class: 'dim' }, S.wait ? 'The bells stop and wait for you. When the button says Pull now, press it.' : 'Pull in the two practice orders too. They do not count. Your bell should strike in its place, evenly between its neighbours.', ' On a keyboard, press the space bar.'));
    panel = { rope(b, e) { pull(e); }, key(e) { if (e.key !== ' ' && e.key !== 'Enter') return false; const a = document.activeElement; if (a && a !== pad && /^(BUTTON|INPUT|A)$/.test(a.tagName)) return false; if (!e.repeat) { pull(e); pad.style.filter = 'brightness(.88)'; setTimeout(() => { pad.style.filter = ''; }, 90); } return true; } };
    onFrame = r => { const x = ring.next(); if (x) { const at = ring.piece.order(x.r).indexOf(L.bell), t = 'You strike ' + (at === ring.piece.N - 1 ? 'last' : NTH[at]); if (place.textContent !== t) place.textContent = t; } if (ring.wait) { const w = ring.held ? 'Pull now' : 'Wait'; if (word.textContent !== w) { word.textContent = w; pad.classList.toggle('idle', !ring.held); } } if (r >= 2 && tell.textContent.startsWith('Two')) tell.textContent = 'Off you go.'; }; pad.focus({ preventScroll: true }); ring.onEnd = finish; ring.play(); };
  const finish = () => { const offs = []; for (let r = 2; r < ring.piece.rows; r++) offs.push(ring.done.has(r) ? ring.done.get(r) : null); const k = Ringing.mark(offs, ring.beatTime), wait = ring.wait; if (!wait) { const b = S.best[L.id]; if (!b || k.stars > b.stars || (k.stars === b.stars && k.mean !== null && k.mean < b.mean)) S.best[L.id] = { stars: k.stars, mean: k.mean === null ? 9 : k.mean }; } S.seen++; save(); say('Finished.'); rope({ ...k, wait, total: offs.length }); };
  const ms = x => Math.round(Math.abs(x) * 1000), R = result, words = R && (R.wait ? [h('h2', null, 'That’s all'), h('p', null, `You rang ${R.total} orders with the bells waiting for you. Now ring it in time: the bells keep going, and you fit in.`)] : [h('h2', null, starred(R.stars), ' ', R.stars === 3 ? 'Beautifully struck' : R.stars === 2 ? 'Well struck' : R.stars === 1 ? 'You stayed in' : 'Not yet'), h('p', null, R.mean === null ? 'Your bell never struck. Press the big striped rope when it is your turn.' : `On average you were ${ms(R.mean)} thousandths of a second from the right moment.${R.missed ? ` You missed ${R.missed} of ${R.total}.` : ''}${Math.abs(R.lean) > R.mean * .6 && ms(R.lean) > 25 ? ` Mostly you were ${R.lean < 0 ? 'early. Hold back a little' : 'late. Pull a little sooner'}.` : ''} The dots beside the orders show each pull: early on the left, late on the right.`)]);
  const next = R && !R.wait && R.stars > 0 && S.level < LEVELS.length - 1;
  show(R ? words : [h('p', { class: 'first' }, 'Your bell is the thick line. Read ahead, and pull when it is your turn to strike.'), h('p', null, h('b', null, L.name + '. '), L.about), z.cover && extra(z.n)],
    h('div', { class: 'row' }, R && R.wait && btn('Ring it in time', () => { S.wait = false; save(); start(); }, 'main', { 'data-k': 'time' }), btn(R ? 'Ring again' : 'Ring', start, R && R.wait ? '' : 'main', { 'data-k': 'go' }), next && btn('Next one', () => { S.level++; save(); rope(); }, '', { 'data-k': 'next' }), !next && speed('ropePace')),
    h('label', { class: 'tick' }, h('input', { type: 'checkbox', checked: S.wait, 'data-k': 'wait', onchange: e => { S.wait = e.target.checked; save(); keepScroll(() => rope()); } }), 'The bells wait for me'), next && speed('ropePace'),
    h('div', { class: 'names', role: 'group', 'aria-label': 'What to ring' }, [...LEVELS, level(LEVELS.length)].map((l, i) => h('button', { 'aria-pressed': String(i === S.level), 'data-k': 'l' + i, onclick: () => { S.level = i; save(); fromTop(() => rope()); } }, l.name, h('small', null, S.best[l.id] && l.id !== 'own' ? starred(S.best[l.id].stars) : `bell ${l.bell} of ${l.n || P.get(l.pat).n}`)))));
  /* the last pull of a lesson may be followed by one more: do not let it press something new */
  const until = R ? performance.now() + 1100 : 0; if (R) { $('panel').style.pointerEvents = 'none'; setTimeout(() => { $('panel').style.pointerEvents = ''; }, 1100); $('panel').scrollTop = 0; }
  panel = { key: e => (e.key === ' ' || e.key === 'Enter') && performance.now() < until, rope(b) { if (S.level === LEVELS.length && b && b <= z.n) { S.follow = b; save(); keepScroll(() => rope()); } } }; if (R) { chart.cam = chart.aim(0); dirty = true; }
}

/* ================ Every order ================ */
const WALKS = [
  { n: 3, name: 'Three bells', goal: 'Three bells have six orders. Ring every one of them once, then come home to 1 2 3.', won: 'With three bells there is only one way round, and the same way backwards.' },
  { n: 4, name: 'Four bells', goal: 'Four bells have 24 orders. Ring every one of them once, then come home to 1 2 3 4.', won: 'On the map you have visited every corner of a solid with 24 corners.' },
  { n: 4, maxStay: 2, name: 'Nobody stays long', goal: 'Ring all 24 again, but no bell may strike in the same place more than twice running. Many patterns keep this rule. It counts across the join at the end too.', won: 'And nobody stayed long. That is ringing you could take to a tower.' },
  { n: 4, single: true, name: 'One swap at a time', goal: 'Ring all 24 orders, but only one pair of bells may swap in each step.', won: 'On the map you never took a short cut across a square.' }
];
const stepsFor = W => O.allSwaps(W.n).filter(s => !W.single || s.length === 1);
function walkState(i) { const W = WALKS[i], steps = S.paths[i], path = [O.rounds(W.n)]; for (const s of steps) path.push(O.apply(path[path.length - 1], O.swaps(s, W.n))); const total = O.factorial(W.n), home = path.length === total + 1; if (home) path.pop(); return { W, steps, path, total, home }; }
const waits = (path, m) => { if (path.length <= m) return 0; const a = path.slice(-m - 1); for (let p = 0; p < a[0].length; p++) if (a.every(o => o[p] === a[0][p])) return a[0][p]; return 0; };
function choices(st) {
  const { W, path, total, home } = st, seen = new Set(path.map(O.key)), here = path[path.length - 1];
  return stepsFor(W).map(sw => { const o = O.apply(here, sw), k = O.key(o), last = path.length === total && O.isRounds(o); let no = ''; if (home) no = 'home'; else if (seen.has(k) && !last) no = O.isRounds(o) ? 'too soon' : 'rung already'; else if (W.maxStay && !last) { const b = waits([...path, o], W.maxStay); if (b) no = `bell ${b} stays too long`; } else if (W.maxStay && last && O.longestStay(path) > W.maxStay) no = 'a bell stays too long'; return { sw, o, k, no, last, name: O.name(sw, W.n) }; });
}
let hinted = '';
let hintJob = 0;
function every(note) {
  hintJob++;
  if (S.every === WALKS.length) return write();
  const st = walkState(S.every), { W, path, total, home } = st, opts = choices(st), open = new Set(opts.filter(c => !c.no).map(c => c.k)), here = path[path.length - 1];
  map.set(W.n); layout(() => [path, home ? new Set() : open, home]); ring.onEnd = null; onFrame = null; ring.rowTime = rowTime(S.pace);
  const load = () => put({ n: W.n, orders: path, bare: !home }, W.n === 3 ? 6 : 8, { full: true, close: home, follow: 0, end: true }); load(); if (note && note.strike) { ring.anchor.beat = O.when(ring.piece.rows - 1, 0, W.n) - .5; ring.play(); }
  const step = c => { if (c.no) return; S.paths[S.every].push(c.name); hinted = ''; let line = ''; if (c.last) { S.won[S.every] = 1; line = W.won; } save(); keepScroll(() => every({ line, strike: true })); say(c.last ? W.won : spell(c.o)); };
  const undo = () => { S.paths[S.every].pop(); hinted = ''; save(); keepScroll(() => every()); };
  const help = () => {
    const id = ++hintJob;
    const options = { steps: stepsFor(W), maxStay: W.maxStay, tries: 60000 };
    let k = path.length, search = O.searchFinish(W.n, path, options);
    say('Looking for a way home.');
    function slice() {
      if (id !== hintJob) return;
      const until = performance.now() + 5;
      let result;
      do result = search.next(); while (!result.done && performance.now() < until);
      if (!result.done) return requestAnimationFrame(slice);
      const r = result.value;
      if (r.can && k === path.length) {
        const n = r.path[k] || r.path[0];
        hinted = O.key(n);
        return keepScroll(() => every({ line: `Try ${spell(n)}. You can still finish from there.` }));
      }
      if (r.can === null) return keepScroll(() => every({ line: 'This one is hard to see from here. Try going back a few orders.' }));
      if (r.can || k <= 1) {
        return keepScroll(() => every({ line: `There is no way to finish from here. Go back to order ${k} (${spell(path[k - 1])}) and try something else.`, back: k }));
      }
      search = O.searchFinish(W.n, path.slice(0, --k), options);
      requestAnimationFrame(slice);
    }
    requestAnimationFrame(slice);
  };
  const stuck = !home && !open.size, line = note && note.line || (home ? W.won : stuck ? 'Nowhere left to go. Undo some steps and try another way.' : '');
  show(h('h2', null, W.name), h('p', null, W.goal),
    h('p', { class: 'say' }, home ? `All ${total}, and home` : `${path.length} of ${total} rung`),
    line && h('p', { class: stuck || (note && note.back) ? 'bad' : 'good' }, line),
    !home && h('div', { class: 'steps' }, opts.map((c, i) => h('button', { class: 'step', disabled: !!c.no, 'data-k': 's' + i, style: c.k === hinted ? 'outline:4px solid #c3243f' : '', onclick: () => step(c), 'aria-label': `${spell(c.o)}${c.no ? ', ' + c.no : ''}` }, h('b', null, spell(here).replace(/ /g, '')), glyph(W.n, c.sw, W.n * 15, 30), h('b', null, spell(c.o).replace(/ /g, '')), c.no && h('em', null, c.no)))),
    h('div', { class: 'row' }, home && ringer(() => { let at = -1; put({ n: W.n, orders: path, loop: true, lead: 2 }, W.n === 3 ? 6 : 8, { follow: 2 }); showMap = () => [path.slice(0, Math.max(0, at) + 1), new Set(), false]; onFrame = (r, upto) => { at = Math.min(path.length - 1, Math.floor(upto)); }; ring.play(); }, () => keepScroll(() => every())), home && S.every < WALKS.length && btn('Next one', () => { S.every++; save(); every(); }, '', { 'data-k': 'nx' }),
      btn('Undo', undo, '', { disabled: path.length < 2, 'data-k': 'undo' }), note && note.back && note.back < path.length && btn(`Go back to order ${note.back}`, () => { S.paths[S.every].length = note.back - 1; save(); every(); }, '', { 'data-k': 'bk' }), !home && btn('Hint', help, '', { 'data-k': 'hint' }), btn('Start over', () => { S.paths[S.every] = []; hinted = ''; save(); every(); }, '', { disabled: path.length < 2, 'data-k': 'over' })),
    h('p', { class: 'dim' }, W.n === 3 ? 'Every dot on the map is an order. A line joins two orders that are one step apart.' : 'Turn the map by dragging it. You can also tap the next order on the map.'), chooser());
  panel = { pick(x, y) { const k = map.hit(x, y, open); const c = opts.find(q => q.k === k); if (c) step(c); }, sync() {} };
}
function chooser() { return h('div', { class: 'names', role: 'group', 'aria-label': 'Puzzles' }, [...WALKS.map(w => w.name), 'Write a pattern'].map((n, i) => h('button', { 'aria-pressed': String(i === S.every), 'data-k': 'w' + i, onclick: () => { S.every = i; hinted = ''; save(); fromTop(() => every()); } }, n, h('small', null, i < WALKS.length ? (S.won[i] ? 'done' : `${O.factorial(WALKS[i].n)} orders`) : `${S.found.length} of 11 found`)))); }

/* ---- write a pattern ---- */
const LEN = { 4: 8, 5: 10, 6: 12 };
function write(line) {
  const B = S.block, n = B.n, L = LEN[n]; ring.onEnd = null; onFrame = null; layout(null); ring.rowTime = rowTime(S.pace);
  const c = O.course(n, B.steps, 800), rep = O.repeat(c.orders), stay = c.home ? O.longestStay(c.orders) : 0, all = c.home && !rep && c.orders.length === O.factorial(n), got = n === 4 && all ? P.named(B.steps) : n > 4 && c.home && !rep ? P.known(n, B.steps) : null;
  let fresh = false; if (n === 4 && got && !S.found.includes(got)) { S.found.push(got); save(); fresh = true; }
  const cut = rep ? Math.min(c.orders.length, Math.ceil((rep.at + 1) / L) * L) : c.orders.length, orders = c.orders.slice(0, cut), bad = rep ? new Set([rep.at, rep.first]) : null; put({ n, cover: n === 5, orders, loop: !rep, lead: 2, bare: !!rep }, L, { full: true, follow: S.follow <= n ? S.follow : 2, bad, close: true, after: c.orders[cut] || O.rounds(n) });
  const set = name => { B.steps[B.at] = name; if (B.mirror && B.at < L - 1) B.steps[L - 2 - B.at] = name; save(); keepScroll(() => write()); };
  const slots = h('div', { class: 'block', style: `--k:${n === 4 ? 8 : L / 2}` }, B.steps.map((s, i) => h('button', { class: 'slot' + (B.mirror && i > L / 2 - 1 && i < L - 1 ? ' echo' : ''), 'aria-pressed': String(i === B.at), 'aria-label': `Step ${i + 1}: ${stays(s)}`, 'data-k': 'b' + i, onclick: () => { B.at = i; keepScroll(() => write()); } }, glyph(n, O.swaps(s, n), n === 4 ? 30 : 44, 32))));
  show(h('h2', null, 'Write a pattern'), h('p', null, `A pattern is a short block of steps, rung over and over until the bells come home. ${n === 4 ? 'With a block of eight steps you can ring all 24 orders. There are exactly eleven patterns that do it, and ringers have named every one. How many can you find?' : 'Try to get far from home without ringing any order twice.'}`),
    h('p', { class: 'say' }, !c.home ? 'This never comes home.' : rep ? `Order ${rep.at + 1} is the same as order ${rep.first + 1}.` : `Home after ${c.orders.length} orders, no repeats.`),
    got ? h('p', { class: 'good' }, n === 4 ? (fresh ? `You have found ${got}.` : `This is ${got}.`) : `You have written a real pattern: ${got}.`) : h('p', { class: 'dim' }, rep || !c.home ? 'The two orders that are the same have a box round them.' : all ? '' : n === 4 ? `That is ${c.orders.length} of the 24.` : stay > 2 ? `One bell strikes ${stay} times running in the same place. Ringers would rather not.` : 'No bell strikes more than twice running in the same place. Ringers would be happy with this.'),
    slots, h('p', { class: 'dim' }, `Each small card is one step. Press a step, then choose what happens in it: which places stay (red) and which swap (blue). You have step ${B.at + 1}${B.at === L - 1 ? ', which joins this block to the next' : ''}.`),
    h('div', { class: 'steps' }, O.allSwaps(n).map(sw => { const s = O.name(sw, n); return h('button', { class: 'step', style: 'min-height:64px' + (s === B.steps[B.at] ? ';outline:4px solid #c3243f' : ''), 'data-k': 'o' + s, 'aria-label': stays(s), onclick: () => set(s) }, glyph(n, sw, Math.min(66, n * 13), 28), h('em', null, stays(s))); })),
    h('div', { class: 'row' }, ringer(() => { full = false; ring.load(ring.piece); ring.onEnd = () => keepScroll(() => write()); ring.play(); }, () => keepScroll(() => write())), h('div', { class: 'seg', role: 'group', 'aria-label': 'How many bells' }, [4, 5, 6].map(k => h('button', { 'aria-pressed': String(k === n), 'data-k': 'k' + k, onclick: () => { B.n = k; B.at = LEN[k] - 1; B.steps = Array.from({ length: LEN[k] }, (_, i) => k === 5 ? (i % 2 ? '1' : '5') : i % 2 ? '1' + k : 'x'); save(); write(); } }, `${k} bells`)))),
    h('label', { class: 'tick' }, h('input', { type: 'checkbox', checked: B.mirror, 'data-k': 'mir', onchange: e => { B.mirror = e.target.checked; if (B.mirror) for (let i = 0; i < L / 2 - 1; i++) B.steps[L - 2 - i] = B.steps[i]; save(); keepScroll(() => write()); } }), 'The blue steps copy the first half, backwards'),
    n === 4 && h('ul', { class: 'found' }, P.ELEVEN.map(([name, pn]) => h('li', { class: S.found.includes(name) ? 'got' : '' }, S.found.includes(name) ? h('button', { onclick: () => { B.steps = O.read(pn); save(); keepScroll(() => write()); }, 'data-k': 'f' + name }, name) : 'Not found yet'))), chooser());
  if (fresh) say(`You have found ${got}.`); panel = { rope(b) { if (b && b <= n) { S.follow = b; chart.look(b); dirty = true; } }, sync() {} };
}

/* ================ Call ================ */
const HOMES = { 5: [20, 40, 60, 80, 100, 120], 6: [36, 60, 72, 120, 180, 360, 720] };
const ABOUT = { 5: { 40: 'With no calls at all, this is where the pattern brings you.', 20: 'The quickest way home.', 60: '', 80: 'Bobs alone cannot do this one.', 100: '', 120: 'Every order that five bells have.' }, 6: { 60: 'With no calls at all, this is where the pattern brings you.', 36: 'The quickest way home.', 72: '', 120: '', 180: '', 360: 'As far as bobs can ever take you: half of all the orders.', 720: 'Every order that six bells have. You will need singles, and they belong halfway and at the end.' } };
function call(note) {
  layout(null); const n = S.callOn, m = P.get('bob' + n), L = m.steps.length, calls = S.calls[n], r = O.called(n, m, calls), rep = O.repeat(r.orders), early = r.heads.slice(1, -1).findIndex(O.isRounds), home = calls.length > 0 && r.home && !rep, count = calls.length * L, aim = S.aim[n]; ring.onEnd = null; onFrame = null; ring.rowTime = rowTime(S.pace);
  if (home && !S.homes[n].includes(count)) { S.homes[n].push(count); save(); }
  const empty = !calls.length, orders = empty ? [O.rounds(n), ...O.once(O.rounds(n), m.steps.slice(0, -1))] : r.orders; put({ n, cover: n === 5, orders, bare: true, lead: 2 }, L, { full: !empty, follow: Math.min(S.follow, n), close: !empty, after: r.last, bad: rep ? new Set([rep.at, rep.first]) : null, labels: calls.map(c => c === 'p' ? '' : CALL[c]), end: true, keep: true });
  const add = c => { calls.push(c); save(); keepScroll(() => call({ strike: true })); say(`${CALL[c]}. ${spell(walk(calls))}`); }, walk = k => O.called(n, m, k).last;
  const twice = () => { calls.push(...calls.slice()); save(); keepScroll(() => call()); };
  const hint = () => { if (calls.length * L >= aim) return call({ line: `You have already gone past ${aim}. Undo some calls first.` }); const f = O.findCalls(n, m, aim, ['p', 'b', 's'], 60000, calls); if (f) call({ line: `Next, try: ${CALL[f[calls.length]]}.` }); else if (f === false) call({ line: `You cannot reach ${aim} from here. Undo a call or two.` }); else call({ line: 'That is too far ahead to see from here. Think in halves: can you get half the way, home but for two bells, and then repeat the calls?' }); };
  const play = () => { full = false; ring.load({ n, cover: n === 5, orders, loop: false, bare: !home, lead: 2 }); const shout = $('panel').querySelector('.say'); let now = -1; onFrame = (row, upto) => { const b = Math.floor(upto / L), f = upto - b * L; if (upto >= 0 && f > L - 2.4 && b !== now && b < calls.length) { now = b; if (calls[b] !== 'p') shout.textContent = CALL[calls[b]] + '!'; } else if (f < L - 3 && upto >= 0) shout.textContent = `Order ${Math.floor(upto) + 1} of ${count}`; }; ring.onEnd = () => { keepScroll(() => call()); say('That’s all.'); }; ring.play(); };
  const runs = []; calls.forEach(c => { const l = runs[runs.length - 1]; if (l && l.c === c) l.k++; else runs.push({ c, k: 1 }); });
  const status = empty ? 'The bells are at home, waiting for you.' : rep ? `Order ${rep.at + 1} is the same as order ${rep.first + 1}. Undo, and try another call.` : home ? `Home after ${count} orders, no repeats.` : `${count} orders so far. Next comes ${spell(r.last)}.`;
  const kind = c => { const last = c === 'p' ? m.steps[L - 1] : c === 'b' ? m.bob : m.single; return h('button', { class: 'step', style: 'min-height:86px', 'data-k': 'c' + c, disabled: home || !!rep || early >= 0, onclick: () => add(c), 'aria-label': CALL[c] }, h('b', { style: 'letter-spacing:0;margin:0' }, CALL[c]), glyph(n, O.swaps(last, n), n * 13, 30)); };
  const intro = h('p', { class: empty ? 'first' : 'dim' }, 'You are the conductor. At the end of each block of orders, leave the last step plain, or call ', h('b', null, 'Bob'), ' or ', h('b', null, 'Single'), ' to change it and send the bells a different way.');
  show(empty && intro, h('p', null, 'Choose a number. Then make calls so that the bells come home after that many orders.'),
    h('div', { class: 'homes', role: 'group', 'aria-label': 'Orders to aim for' }, HOMES[n].map(k => h('button', { class: S.homes[n].includes(k) ? 'got' : '', 'aria-pressed': String(k === aim), 'aria-label': `${k} orders${S.homes[n].includes(k) ? ', done' : ''}`, 'data-k': 'a' + k, onclick: () => { S.aim[n] = k; save(); keepScroll(() => call()); } }, String(k)))), ABOUT[n][aim] && h('p', { class: 'dim' }, ABOUT[n][aim]),
    h('p', { class: 'say' + (rep ? ' bad' : '') }, status), note && note.line && h('p', { class: 'good' }, note.line), home && h('p', { class: 'good' }, count === aim ? 'That is the one you were aiming for.' : `You were aiming for ${aim}, but ${count} counts too.`), !home && !rep && count >= aim && h('p', { class: 'bad' }, `You have gone past ${aim}. Undo, or carry on to a bigger number.`),
    h('div', { class: 'steps' }, ['p', 'b', 's'].map(kind)),
    !empty && h('div', { class: 'calls', 'aria-label': 'Calls so far: ' + calls.map(c => CALL[c]).join(', ') }, runs.map(x => h('span', { class: x.c === 'p' ? '' : x.c }, x.c === 'p' ? `${x.k} plain` : x.k > 1 ? `${x.k} ${CALL[x.c]}s` : CALL[x.c]))),
    h('div', { class: 'row' }, !empty && ringer(play, () => keepScroll(() => call())), btn('Undo', () => { calls.pop(); save(); keepScroll(() => call()); }, '', { disabled: empty, 'data-k': 'undo' }), btn('Hint', hint, '', { disabled: home || !!rep, 'data-k': 'hint' }), btn('Repeat these calls', twice, '', { disabled: empty || home || !!rep || count * 2 > O.factorial(n), 'data-k': 'twice' }), btn('Start over', () => { S.calls[n] = []; save(); keepScroll(() => call()); }, '', { disabled: empty, 'data-k': 'over' })),
    h('div', { class: 'row' }, h('div', { class: 'seg', role: 'group', 'aria-label': 'How many bells' }, [5, 6].map(k => h('button', { 'aria-pressed': String(k === n), 'data-k': 'n' + k, onclick: () => { S.callOn = k; save(); call(); } }, `${k} bells`))), speed('pace')), !empty && intro, h('p', { class: 'dim' }, `The pattern is Plain Bob on ${n === 5 ? 'five' : 'six'} bells, ${L} orders to a block. Red means the bell stays in its place for that step.`), n === 5 && extra(5));
  chart.cam = chart.aim(chart.orders.length - 1); if (note && note.strike) { ring.anchor.beat = O.when(ring.piece.rows - 2, 0, ring.piece.N) - .5; ring.play(); }
  panel = { rope(b) { if (b && b <= n) { S.follow = b; chart.look(b); dirty = true; } }, sync() {} };
}

/* ================ tabs ================ */
const TABS = { listen, rope: () => rope(), every: () => every(), call: () => call() };
function tab(id) { hintJob++; ring.stop(); ring.onEnd = null; document.body.classList.remove('ringing'); S.tab = id; for (const b of $('tabs').children) { const on = b.id === 't-' + id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; } $('panel').setAttribute('aria-labelledby', 't-' + id); $('panel').scrollTop = 0; save(); TABS[id](); if (id === 'listen' && auto) { ring.play(); panel.sync(); } dirty = true; }
for (const b of $('tabs').children) b.onclick = () => tab(b.id.slice(2));
$('tabs').addEventListener('keydown', e => { const l = [...$('tabs').children], i = l.indexOf(document.activeElement), d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d || i < 0) return; const x = l[(i + d + l.length) % l.length]; x.focus(); tab(x.id.slice(2)); });

function open(data) {
  let d = data; if (!d) try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { d = null; }
  if (d && typeof d === 'object') { for (const k of Object.keys(S)) if (typeof d[k] === typeof S[k] && d[k] !== null) S[k] = d[k]; }
  if (!P.get(S.pat)) S.pat = 'hunt6'; if (!TABS[S.tab]) S.tab = 'listen'; auto = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  new ResizeObserver(() => size()).observe($('stage')); new ResizeObserver(() => size()).observe($('panel')); size(); tab(S.tab); requestAnimationFrame(frame);
  if (document.fonts && document.fonts.load) Promise.all(['600 16px Laila', '700 16px Laila'].map(f => document.fonts.load(f, '1234'))).then(() => { chart.tiles.clear(); dirty = true; }).catch(() => {});
}
if (self.claude?.hot?.ready) self.claude.hot.ready(open); else open(self.claude?.hot?.data);
self.BellTower = { S, ring, chart, tab };
})();
