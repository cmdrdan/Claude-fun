/* You are the bird: the days, the words, the drawer and the trees. */
(() => {
'use strict';
const { Trees: T, Moth: M, Bird: B, Wood: W, Scene } = self, $ = id => document.getElementById(id), KEY = 'you-are-the-bird', FULL = W.FULL, CROWD = W.CROWD, DAY = 40, MISS = 2, PLACES = ['birch', 'oak', 'pine', 'plane', 'lichen', 'paper'];
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, wait = ms => new Promise(ok => setTimeout(ok, ms)), calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const btn = (text, go, f) => { const b = el('button', go ? 'go' : '', text); b.type = 'button'; b.onclick = f; return b; }, two = n => (Math.round(n * 10) / 10).toFixed(1), Tap = matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click';
const NAMES = { birch: 'this birch', oak: 'this oak', pine: 'this pine', plane: 'this plane tree', lichen: 'this old wall', paper: 'this wallpaper', photo: 'your photo' }, SHORT = { birch: 'Birch', oak: 'Oak', pine: 'Scots pine', plane: 'Plane tree', lichen: 'Wall with lichen', paper: 'Wallpaper', photo: 'Your own photo' };
let S = { v: 1, at: 'birch', woods: {}, told: 0, sound: false }, cur, scene, phase = 'none', eaten = [], misses = 0, time = 0, lost = 0, going = false, ahead = null, seats = [], sheet = null, turn = 0;
const save = () => { try { const { photo, ...woods } = S.woods; localStorage.setItem(KEY, JSON.stringify({ ...S, at: S.at === 'photo' ? 'birch' : S.at, woods })); } catch {} };
const good = s => s && s.v === 1 && s.woods && typeof s.woods === 'object' && PLACES.includes(s.at);

/* ---- sound: only when asked for ---- */
let ac; const audio = () => { if (!S.sound) return null; ac = ac || new (self.AudioContext || self.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; };
function tone(f0, f1, at, len, vol, type = 'sine') { const c = audio(); if (!c) return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.02, len * .2)); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(c.destination); o.start(t); o.stop(t + len + .02); }
function rustle(at, len, vol, f, beat = 0) { const c = audio(); if (!c) return; const n = Math.ceil(c.sampleRate * len), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) { const t = i / n; d[i] = (Math.random() * 2 - 1) * (1 - t) * (beat ? .3 + .7 * Math.max(0, Math.sin(i / c.sampleRate * 6.283 * beat)) : 1); } const s = c.createBufferSource(), q = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; q.type = 'bandpass'; q.frequency.value = f; q.Q.value = 1.1; g.gain.value = vol; s.connect(q).connect(g).connect(c.destination); s.start(c.currentTime + at); }
const SOUND = { peck: () => { tone(320, 120, 0, .07, .3, 'triangle'); rustle(0, .04, .35, 2600); }, eat: () => rustle(.03, .22, .3, 3400, 34), miss: () => tone(210, 90, .07, .06, .16, 'triangle'), dawn: () => { for (let i = 0; i < 4; i++) tone(1900, 2900, i * .2, .15, .05); }, away: () => { for (let i = 0; i < 6; i++) rustle(i * .16, .4, .1, 3000 + i * 260, 26 + i * 3); } };

/* ---- the bird's face at the bottom of the page ---- */
const WING = 'M12 6C15 0 21 0 24 2C24 7 22 10 19 11C20 14 17 17 13 13L12 18L11 13C7 17 4 14 5 11C2 10 0 7 0 2C3 0 9 0 12 6Z';
function pips() { const p = $('pips'); if (!p.children.length) p.innerHTML = Array.from({ length: FULL }, () => `<svg viewBox="0 0 24 19" aria-hidden="true"><path d="${WING}"/></svg>`).join(''); [...p.children].forEach((s, i) => s.classList.toggle('on', i < eaten.length)); p.setAttribute('aria-label', `${eaten.length} of ${FULL} eaten`); }
function face() { $('day').textContent = 'Day ' + cur.day; pips(); sun(); }
const sun = () => { const l = Math.min(1, scene.light); $('sun').style.left = 2 + l * 96 + '%'; $('sun').style.background = l < .55 ? '#fff' : l < .85 ? '#ffd9a0' : '#f0ac75'; };
function card(head, text, acts = [], pair) { const c = $('card'); $('head').textContent = head; $('text').textContent = text; $('acts').replaceChildren(...acts); const p = $('pair'); p.hidden = !pair; if (pair) p.replaceChildren(...pair.map(([g, t]) => { const f = el('figure'); f.append(mini(g, 104, 92), el('figcaption', '', t)); return f; })); c.classList.remove('off'); }
const hush = () => { $('card').classList.add('off'); };
/* one moth as a small picture of its own */
function mini(g, w, h) { const k = Math.min(2, devicePixelRatio || 1) * 1.01, c = el('canvas'), u = Math.min(w / 1.3, h / .98) * k, s = Scene.sprite(g, u); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(s.c, c.width / 2 - s.cx, c.height * .46 - s.cy); return c; }

/* ---- a day ---- */
const spot = (w, d = w.day) => [d * 23.71 + 3, d * 17.13 + 5], fits = (j, w) => j && !j.dead && j.place === S.at && j.soot === w.soot && j.x0 === spot(w)[0] && j.w === scene.cv.width && j.h === scene.cv.height;
async function morning() {
  const my = ++turn; phase = 'dawn'; scene.fade = 1; scene.dirty = true; eaten = []; misses = time = lost = 0; if (!fits(ahead, cur)) ahead = scene.paint(S.at, ...spot(cur), cur.soot, true); ahead.hurry = true; const job = ahead; scene.light = 0; face(); await job.done; if (my !== turn) return;
  seats = W.seats(cur, scene.W, scene.H, Math.random); await scene.settle(job, cur.moths.map((m, i) => ({ id: m.id, g: m.g, ...seats[i] }))); if (my !== turn) return; ahead = null; SOUND.dawn(); const first = !cur.log.some(d => !d.bird); going = !first;
  if (first) card(S.told ? 'Twenty moths on ' + NAMES[S.at] : 'You are the bird', S.told ? 'They are asleep. Eat the ones you can see. The day begins with your first peck.' : `You are a nuthatch, and twenty moths are asleep on ${NAMES[S.at]}. ${Tap} the ones you can see and eat ${FULL} before dark. The day begins with your first peck.`);
  await scene.run(520, t => { scene.fade = 1 - t; }); if (my !== turn) return; phase = 'day'; setTimeout(() => { if (my === turn && phase === 'day' && !ahead && S.at !== 'photo') ahead = scene.paint(S.at, ...spot(cur, cur.day + 1), soon(cur), false); }, 600);
}
/* how sooty the bark will be tomorrow, the same sum as in wood.js */
const soon = w => w.smoke ? Math.max(0, Math.min(1, Math.round((w.soot + w.smoke * .125) * 1000) / 1000)) : w.soot;
let before = performance.now(); setInterval(() => { const now = performance.now(), dt = Math.min(.25, (now - before) / 1000); before = now; if (phase !== 'day' || !going || sheet || document.hidden) return; time += dt; scene.light = Math.min(1, (time + lost) / DAY); scene.dirty = true; sun(); if (scene.light >= 1) dusk(); }, 50);
function peck(x, y, touch) {
  if (phase === 'dusk' && $('acts').children.length) $('card').classList.toggle('off'); if (phase !== 'day' || sheet) return; const m = scene.hit(x, y, touch ? .2 : .1); if (!going) going = true; hush(); SOUND.peck(); scene.peck(x, y, m);
  if (m) { eaten.push(m.id); SOUND.eat(); pips(); say(FULL - eaten.length ? `Eaten. ${FULL - eaten.length} to go.` : 'Eaten. You are full.'); if (eaten.length >= FULL) { phase = 'full'; const my = turn; setTimeout(() => { if (my === turn) dusk(); }, calm() ? 200 : 520); } } else { misses++; lost += MISS; SOUND.miss(); say('Only bark.'); }
}
const say = t => { $('bark').setAttribute('aria-description', t); };
async function dusk() {
  phase = 'dusk'; $('acts').replaceChildren(); const my = turn, n = eaten.length, left = CROWD - n, secs = n ? time / n : DAY, full = n >= FULL; cur.log.push({ day: cur.day, ate: n, miss: misses, secs: Math.round(secs * 100) / 100, soot: cur.soot, who: some(cur.moths, 4) }); S.told++; save();
  const from = scene.light, live = cur.moths.filter(m => !eaten.includes(m.id)); scene.run(700, t => { scene.light = Math.max(from, from + (.86 - from) * t); scene.rings = t; sun(); });
  const head = n === 0 ? 'You went hungry' : full ? `Full after ${Math.max(2, Math.round(time))} seconds` : `Dark already. You found ${n}`, [text, acts, pair] = lesson(left, live, secs);
  /* first the bark alone, with a ring round every moth that was missed; then the words */
  await wait(1500); if (my !== turn) return; card(head, text, [btn('Next morning', true, night), ...acts], pair); const b = $('acts').firstChild; if (document.activeElement === $('bark') && scene.cursor) setTimeout(() => b.focus({ preventScroll: true }), 80);
}
const some = (list, n) => { const l = list.slice(), out = []; while (out.length < n && l.length) out.push(l.splice(Math.floor(Math.random() * l.length), 1)[0].g); return out; };
/* one new thing each evening */
function lesson(left, live, secs) {
  const drawer = () => btn('Open the drawer', false, () => show('drawer')), one = cur.log[0].who[0], days = cur.log.filter(d => !d.bird), firstDay = days[0], n = S.told, rings = left === 1 ? 'The moth in the ring is the one you missed.' : `The ${left} moths in rings are the ones you missed.`;
  if (n === 1) return [`${rings} Tonight they have young, twenty in all, and each young moth takes after both its parents.`, []];
  if (n === 2) return ['A young moth is never an exact copy. By luck its wings come out a little paler, or redder, or with one more band than its parents had.', []];
  if (n === 3) return ['Nobody chooses those small changes. But you choose who is left: a moth you cannot see is still there at night, and has young like itself.', []];
  if (n === 4) return ['No moth is trying to hide, and nobody is painting them. Here is one from the first day beside one you missed today.', [], [[one, 'Day 1'], [live[0].g, 'Today']]];
  if (n === 6) return ['This is natural selection. Young take after their parents, luck makes them differ a little, and some get eaten sooner than others. Nothing else is needed.', []];
  if (n === 8) return ['Every day so far is kept in the drawer, with four moths from each. Laid side by side, you can see what you did.', [drawer()]];
  if (n === 11) return ['This has been done with real birds. In 2002 two scientists let blue jays peck at moths on a screen, and bred the moths the jays missed. Those moths grew harder to find too.', [drawer()]];
  if (n === 13) return ['Are your eyes tired? In the drawer there is a bird that never gets tired. Let it hunt for a hundred days, then see if you can still find a moth.', [drawer()]];
  const more = n > 8 ? [drawer()] : []; if (cur.smoke > 0 || cur.soot > 0) return [cur.smoke > 0 ? 'More soot settled on the bark today. Pale moths are losing their hiding place.' : cur.smoke < 0 ? 'The rain has washed off a little soot, and the bark is growing pale again.' : 'The bark is black with soot now, and it stays that way until the chimneys go out.', more];
  if (days.length > 1 && firstDay.secs * 1.6 < secs) return [`Each moth took you ${two(secs)} seconds to find. On the first day here it took ${two(firstDay.secs)}.`, more];
  return [left === 1 ? 'One moth is left to have young tonight.' : `${left} moths are left to have young tonight.`, more];
}
async function night() {
  if (phase !== 'dusk') return; phase = 'night'; const my = turn; hush(); $('bark').focus({ preventScroll: true }); SOUND.away(); const from = scene.light; await scene.run(1500, t => { scene.rings = Math.max(0, 1 - t * 4); scene.away = t; scene.light = from + (1 - from) * t; scene.fade = Math.max(0, t * 2.6 - 1.6); sun(); }); if (my !== turn) return; W.night(cur, eaten, Math.random); save(); morning();
}
/* ---- the bird that never tires ---- */
async function tireless(n) {
  const my = ++turn; phase = 'bird'; going = false; scene.rings = scene.away = 0; scene.light = .3; scene.fade = 0; eaten = []; let low = null, shown = -1, key = ''; const end = cur.day + n, from = cur.day; await scene.job.done; let job = scene.wall && scene.wall.place === S.at ? scene.wall : null;
  card('The tireless bird is hunting', `Every day it eats the ${FULL} moths that differ most from the bark round them.`, [btn('Stop', false, () => { halt = true; })]); let halt = false;
  while (cur.day < end && !halt) {
    const d = cur.day, k = Math.floor((d - from) / 4) + ':' + cur.soot; if (k !== key) { key = k; low = scene.small(S.at, d * 3.1 + 40, d * 5.7 + 40, cur.soot, B.UNIT); }
    const st = W.seats(cur, scene.W, scene.H, Math.random); if (d - shown >= 4) { if (!job || Math.abs(job.soot - cur.soot) >= .25) { job = scene.paint(S.at, ...spot(cur), cur.soot, true); await job.done; if (my !== turn) return; } shown = d; await scene.settle(job, cur.moths.map((m, i) => ({ id: m.id, g: m.g, ...st[i] }))); if (my !== turn) return; face(); await wait(calm() ? 30 : 170); if (my !== turn) return; }
    if ((d - from) % 10 === 0) cur.log.push({ day: d, bird: 1, soot: cur.soot, who: some(cur.moths, 4) }); W.night(cur, B.hunt(cur.moths, low, st, Math.random, FULL), Math.random);
  }
  save(); await scene.run(500, t => { scene.fade = t; }); if (my !== turn) return; await morning(); if (phase === 'day') { going = false; card('Your turn', `The tireless bird has hunted here for ${cur.day - from} days. All twenty moths are on ${NAMES[S.at]} now. The day begins with your first peck.`); }
}

/* ---- the drawer and the trees ---- */
function show(what) { sheet = what; $('sheet').hidden = false; $('sheet').scrollTop = 0; $('s-body').replaceChildren(); $('s-head').textContent = what === 'drawer' ? 'The drawer' : 'Trees'; (what === 'drawer' ? drawer : trees)($('s-body')); $('s-head').focus({ preventScroll: true }); $('game').inert = true; }
let historyObserver;
function shut() { if (!sheet) return; historyObserver?.disconnect(); historyObserver = null; const b = $(sheet === 'drawer' ? 'b-drawer' : 'b-trees'); sheet = null; $('sheet').hidden = true; $('game').inert = false; b.focus({ preventScroll: true }); before = performance.now(); }
const part = (box, head, ...kids) => { const s = el('section'); if (head) s.append(el('h3', '', head)); s.append(...kids); box.append(s); return s; };
function patch(place, w, h, unit, soot = 0) { const c = el('canvas'); c.width = w; c.height = h; if (place === 'photo') { if (scene.photo) scene.crop(c, 1, 1); } else { const p = T.paint(place, w, h, unit, 31, 12, { soot }); c.getContext('2d').putImageData(new ImageData(T.dots(p), w, h), 0, 0); } return c; }
let onbark = false;
function drawer(box) {
  const log = cur.log.length && cur.log[cur.log.length - 1].day === cur.day ? cur.log : [...cur.log, { day: cur.day, who: cur.moths.slice(0, 4).map(m => m.g), soot: cur.soot }], list = el('ol', 'days'), pick = btn('Show them on the bark', false, () => { onbark = !onbark; fill(); }); pick.setAttribute('aria-pressed', onbark);
  const shownDays = log.length > 40 ? log.filter((_, i) => i < 8 || i >= log.length - 20 || i % Math.ceil(log.length / 24) === 0) : log, back = {};
  const cache = new Map();
  const fill = () => {
    historyObserver?.disconnect();
    pick.setAttribute('aria-pressed', onbark);
    const pending = new Map();
    historyObserver = new IntersectionObserver((entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting || !entry.target.isConnected) continue;
        observer.unobserve(entry.target);
        const draw = pending.get(entry.target);
        pending.delete(entry.target);
        draw();
      }
    });
    list.replaceChildren(...shownDays.map(d => {
      const key = d.day + ':' + onbark, li = el('li');
      const c = cache.get(key) || el('canvas');
      li.append(c, el('span', '', 'Day ' + d.day));
      if (cache.has(key)) return li;
      const k = 2, w = 128 * k, h = 112 * k;
      c.width = w;
      c.height = h;
      pending.set(c, () => {
        const x = c.getContext('2d');
        if (onbark) {
          const soot = d.soot || 0;
          back[soot] ||= patch(S.at, w, h, 53 * k, soot);
          x.drawImage(back[soot], 0, 0);
        }
        d.who.forEach((g, i) => {
          const s = Scene.sprite(g, 47 * k);
          x.save();
          x.shadowColor = 'rgba(12,10,16,.35)';
          x.shadowBlur = 5;
          x.shadowOffsetY = 2;
          x.drawImage(s.c, w * (.26 + .48 * (i % 2)) - s.cx, h * (.25 + .5 * (i >> 1)) - s.cy);
          x.restore();
        });
        cache.set(key, c);
      });
      historyObserver.observe(c);
      return li;
    }));
  };
  fill();
  part(box, '', el('p', '', cur.log.length < 2 ? 'Four moths from every day end up here. Come back when you have hunted for a few days, and you will see them change.' : `Four moths from each day on ${NAMES[S.at]}, just as they were that morning. Nobody drew them this way. You ate the ones you could see, and these are what came of the rest.`), pick, list);
  const mine = cur.log.filter(d => !d.bird); if (mine.length > 1) part(box, 'How long it took you to find a moth', chart(mine), table(mine));
  const alive = el('div', 'alive'), line = el('ol', 'line'), lp = el('p'); const pickOne = m => { [...alive.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.id === String(m.id))); const all = W.mothers(cur, m.id), step = Math.max(1, Math.ceil(all.length / 24)), few = all.filter((_, i) => i === all.length - 1 || i % step === 0); lp.textContent = all.length < 2 ? 'This moth is one of the first twenty. It has no mother here.' : `Its mothers, one after another, from day ${all[0].day} to today.` + (step > 1 ? ` Only every ${step === 2 ? 'second' : step === 3 ? 'third' : step + 'th'} one is shown.` : ''); line.replaceChildren(...few.map(x => { const li = el('li'); li.append(mini(x.g, 74, 64), el('span', '', 'Day ' + x.day)); return li; })); };
  for (const m of cur.moths) { const b = el('button'); b.type = 'button'; b.dataset.id = m.id; b.setAttribute('aria-label', 'Moth ' + (alive.children.length + 1) + ' alive today'); b.append(mini(m.g, 62, 52)); b.onclick = () => pickOne(m); alive.append(b); }
  part(box, 'One family', el('p', '', 'These twenty are alive today. Pick one to see its mother, and her mother, all the way back.'), alive, lp, line); pickOne(cur.moths[0]);
  part(box, 'The bird that never tires', el('p', '', 'Your eyes tire and your mind wanders. This bird’s don’t. It has no idea what a moth looks like. It only compares each patch of wings with the bark round it, in colour, in brightness and in grain, and eats the twelve that differ most. Round eye marks are the one shape it knows.'), el('p', '', 'Let it hunt for a hundred days. Then it is your turn again, with whatever is left.'), btn('Let it hunt for a hundred days', true, () => { shut(); tireless(100); }));
  const src = el('p'); src.append('The jays on the evening card are from ', link('https://pubmed.ncbi.nlm.nih.gov/11832937/', 'Bond and Kamil, 2002'), '.');
  part(box, 'What is true and what is simplified', el('p', '', 'Real moths differ in far more ways than these. Each moth here carries 28 numbers from its parents: three colours, the shape of the blotches, bands and spots, and which way it likes to sit. Most young get each number from one parent or from in between. About two numbers in ten slip a little, and one in a hundred slips a lot.'), el('p', '', 'Real moths also live for more than a day, rest with their wings folded in many ways, and hide from bats, spiders and cold as well as birds. A nuthatch does eat insects off bark, and it is the only bird in Britain that climbs down a tree head first.'), src);
}
const link = (u, t) => { const l = el('a', '', t); l.href = u; l.target = '_blank'; l.rel = 'noopener'; return l; };
/* one line: seconds for each moth found, by day */
function chart(days) {
  const box = el('div', 'chart'), NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), w = Math.min(736, Math.max(300, innerWidth - 40)), h = 230, L = 34, R = 26, top = 26, bot = 30, last = Math.max(days[days.length - 1].day, 2), peak = Math.max(4, ...days.map(d => d.secs)), step = [1, 2, 5, 10, 20].find(q => peak / q <= 4) || 20, max = Math.ceil(peak / step) * step, X = d => L + (d - 1) / (last - 1) * (w - L - R), Y = v => h - bot - v / max * (h - top - bot), add = (t, o, x) => { const e = document.createElementNS(NS, t); for (const k in o) e.setAttribute(k, o[k]); if (x !== undefined) e.textContent = x; s.append(e); return e; };
  s.setAttribute('viewBox', `0 0 ${w} ${h}`); s.setAttribute('role', 'img'); s.setAttribute('aria-label', `Seconds for each moth found, day by day: ${two(days[0].secs)} on day ${days[0].day}, ${two(days[days.length - 1].secs)} on day ${days[days.length - 1].day}.`);
  const birds = cur.log.filter(d => d.bird); if (birds.length) { let a0 = birds[0].day, prev = a0; const spans = []; for (const b of birds.slice(1).concat({ day: 1e9 })) { if (b.day - prev > 10) { const next = days.find(d => d.day > prev); spans.push([a0, next ? next.day : last]); a0 = b.day; } prev = b.day; } for (const [p, q] of spans) if (q > p) { add('rect', { x: X(p), y: top, width: X(q) - X(p), height: h - top - bot, fill: '#e6edf3' }); if (X(q) - X(p) > 110) add('text', { x: (X(p) + X(q)) / 2, y: top + 18, 'text-anchor': 'middle' }, 'the tireless bird'); } }
  for (let v = 0; v <= max; v += step) { add('line', { x1: L, x2: w - R, y1: Y(v), y2: Y(v), stroke: '#b9c8d5', 'stroke-width': v ? 1 : 1.5 }); add('text', { x: L - 8, y: Y(v) + 4.5, 'text-anchor': 'end' }, v); } add('text', { x: 0, y: 13 }, 'Seconds for each moth'); const ds = last < 9 ? 1 : last < 30 ? 5 : last < 80 ? 10 : 20; for (let d = 1; d <= last; d += d === 1 && ds > 1 ? ds - 1 : ds) add('text', { x: X(d), y: h - 9, 'text-anchor': 'middle' }, d === 1 ? 'Day 1' : d); const lt = last < 9 ? last : Math.floor(last / ds) * ds; if (last - lt >= ds * .6 || (ds > 1 && last - lt > 0 && w > 600 && last - lt >= ds * .4)) add('text', { x: X(last), y: h - 9, 'text-anchor': 'middle' }, last);
  let run = []; const flush = () => { if (run.length > 1) add('polyline', { points: run.map(d => X(d.day) + ',' + Y(d.secs)).join(' '), fill: 'none', stroke: '#3b5873', 'stroke-width': 2, 'stroke-linejoin': 'round' }); run = []; }; for (const d of days) { if (run.length && d.day !== run[run.length - 1].day + 1) flush(); run.push(d); } flush(); const tip = el('div', 'tip'); tip.hidden = true;
  for (const d of days) add('circle', { cx: X(d.day), cy: Y(d.secs), r: 4.5, fill: '#3b5873', stroke: '#fff', 'stroke-width': 2 }); const end = days[days.length - 1]; for (const d of [days[0], end]) add('text', { x: X(d.day) + (d === days[0] ? 4 : 0), y: Y(d.secs) - 11, 'text-anchor': d === days[0] ? 'start' : 'middle', 'font-weight': 700 }, two(d.secs));
  s.onpointermove = e => { const r = s.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * w, d = days.reduce((p, q) => Math.abs(X(q.day) - x) < Math.abs(X(p.day) - x) ? q : p); tip.hidden = false; tip.textContent = `Day ${d.day}: ${two(d.secs)} seconds, ${d.ate} eaten`; tip.style.left = Math.max(90, Math.min(r.width - 90, X(d.day) / w * r.width)) + 'px'; tip.style.top = Y(d.secs) / h * r.height + 'px'; }; s.onpointerleave = () => { tip.hidden = true; }; box.append(s, tip); return box;
}
function table(days) { const d = el('details'), t = el('table'), h = el('tr'), sc = el('div', 'scroll'); for (const x of ['Day', 'Moths eaten', 'Pecks at bark', 'Seconds each']) h.append(el('th', '', x)); t.append(h); for (const r of days) { const tr = el('tr'); for (const x of [r.day, r.ate, r.miss, two(r.secs)]) tr.append(el('td', '', x)); t.append(tr); } sc.append(t); d.append(el('summary', '', 'The same as a table'), sc); return d; }
function trees(box) {
  const tick = el('input'); tick.type = 'checkbox'; const lab = el('label', 'tick'); lab.append(tick, el('span', '', 'Bring my moths along. They will stand out in the new place, and have to start again from there.'));
  const list = el('ul', 'trees'), go = p => { const bring = tick.checked && p !== S.at ? cur.moths : null; shut(); visit(p, bring); };
  for (const p of PLACES) { const li = el('li'), b = el('button'), w = S.woods[p], t = el('span', '', SHORT[p]); b.type = 'button'; if (p === S.at) b.setAttribute('aria-current', 'true'); t.append(el('small', '', p === S.at ? `You are here, on day ${cur.day}` : w ? `Day ${w.day}` : 'Nobody has hunted here yet')); b.append(patch(p, 460, 260, 82, w ? w.soot : 0), t); b.onclick = () => go(p); li.append(b); list.append(li); }
  const li = el('li'), b = el('button'), file = el('input'), t = el('span', '', SHORT.photo); b.type = 'button'; file.type = 'file'; file.accept = 'image/*'; file.hidden = true; t.append(el('small', '', S.at === 'photo' ? `You are here, on day ${cur.day}` : 'A carpet, a hedge, a jumper')); if (scene.photo) b.append(patch('photo', 460, 260)); else { const d = el('div', 'photo'); d.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l1.5-2h5L16 5h4a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm4 3a4.7 4.7 0 1 0 0 9.400 4.700 4.700 0 0 0 0-9.400zm0 2a2.700 2.700 0 1 1 0 5.400 2.700 2.700 0 0 1 0-5.400z"/></svg>'; b.append(d); }
  b.append(t); if (S.at === 'photo') b.setAttribute('aria-current', 'true'); b.onclick = () => file.click(); const note = el('p', '', 'Your photo stays on this page. It is not sent anywhere, and it is forgotten when you close the page.'); file.onchange = async () => { const f = file.files[0]; if (!f) return; try { const m = await createImageBitmap(f), k = Math.min(1, 1800 / Math.max(m.width, m.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(m.width * k)); c.height = Math.max(1, Math.round(m.height * k)); c.getContext('2d').drawImage(m, 0, 0, c.width, c.height); scene.photo = c; delete S.woods.photo; const bring = tick.checked ? cur.moths : null; shut(); visit('photo', bring); } catch { note.textContent = 'That file could not be opened as a picture. Try a JPEG or PNG photo.'; note.setAttribute('role', 'alert'); } }; li.append(b, file); list.append(li);
  part(box, '', el('p', '', 'Every place gets moths of its own. Leave whenever you like: they wait for you.'), lab, list, note);
  if (S.at !== 'photo' && S.at !== 'paper') {
    const st = el('p'), bar = el('div', 'wash'), dot = el('i'), row = el('div', 'row'); bar.append(dot); bar.setAttribute('role', 'img'); const tell = () => { dot.style.left = 4 + cur.soot * 92 + '%'; bar.setAttribute('aria-label', `Soot on the bark: ${Math.round(cur.soot * 100)} in 100`); st.textContent = cur.smoke > 0 ? 'The chimneys are smoking. Every night a little more soot settles on the bark, for eight days.' : cur.smoke < 0 ? 'The chimneys are out. Every night the rain washes some of the soot away.' : cur.soot ? 'The bark is black with soot.' : 'The bark is clean.'; const on = btn('Light the chimneys', cur.smoke === 0, () => { cur.smoke = 1; ahead = null; save(); tell(); row.querySelector('button').focus(); }), off = btn('Put the chimneys out', cur.soot > 0 && cur.smoke >= 0, () => { cur.smoke = cur.soot > 0 ? -1 : 0; ahead = null; save(); tell(); row.querySelector('button').focus(); }); row.replaceChildren(...[cur.smoke < 0 || (cur.smoke === 0 && cur.soot < 1) ? on : null, cur.smoke > 0 || (cur.soot > 0 && cur.smoke === 0) ? off : null].filter(Boolean)); }; tell();
    const src = el('p'); src.append('From ', link('https://pubmed.ncbi.nlm.nih.gov/12140267/', 'Grant and Wiseman, 2002'), ', ', link('https://link.springer.com/article/10.1007/s12052-008-0107-y', 'Majerus, 2008'), ' and ', link('https://royalsocietypublishing.org/rsbl/article/8/4/609/49215/Selective-bird-predation-on-the-peppered-moth-the', 'Cook and others, 2012'), '.');
    part(box, 'Smoke', el('p', '', 'What if somebody builds a factory next to the wood? Light the chimneys and hunt for eight days or more. Then put them out.'), st, bar, row, el('p', '', 'This happened. The peppered moth is pale with dark flecks. In 1848 a black one was recorded near Manchester, a city full of chimneys. By 1895 about 98 in every 100 peppered moths there were black. Clean air laws began in 1956, the bark grew pale again, and the black moths became rare.'), el('p', '', 'Was it really birds? Michael Majerus let 4,864 peppered moths go in his garden over six years and watched from his window. Robins, blackbirds, magpies and six other kinds of bird ate them, and they took a bigger share of the black ones, now that the trees were clean.'), src);
  }
  part(box, 'Begin again', el('p', '', `Clear away every moth on ${NAMES[S.at]} and start from day 1 with twenty new ones.`), btn('Start with new moths', false, () => { delete S.woods[S.at]; shut(); visit(S.at); }));
}
async function visit(place, bring) {
  turn++; hush(); S.at = place; if (bring) { const w = S.woods[place] = W.start(place, Math.random); w.moths = bring.map((m, i) => ({ id: i + 1, g: m.g, m: 0 })); w.line = {}; for (const m of w.moths) w.line[m.id] = [m.g, 0, 1]; } cur = S.woods[place] = S.woods[place] || W.start(place, Math.random); ahead = null; save(); await morning();
}

/* ---- begin ---- */
function start(kept) {
  let s = kept; if (!good(s)) try { s = JSON.parse(localStorage.getItem(KEY)); } catch {} if (good(s)) { S = s; delete S.woods.photo; }
  const cv = $('bark'); scene = new Scene(cv); scene.size(); scene.onstrike = () => {}; $('b-sound').setAttribute('aria-pressed', !!S.sound);
  cv.addEventListener('pointerdown', e => { if (e.button) return; scene.cursor = null; peck(...scene.at(e), e.pointerType === 'touch'); });
  cv.addEventListener('keydown', e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); const k = e.shiftKey ? .15 : .42, c = scene.cursor || [scene.W / 2, scene.H / 2]; scene.cursor = [Math.max(.2, Math.min(scene.W - .2, c[0] + d[0] * k)), Math.max(.2, Math.min(scene.H - .2, c[1] + d[1] * k))]; scene.dirty = true; } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!scene.cursor) { scene.cursor = [scene.W / 2, scene.H / 2]; scene.dirty = true; } else if (!e.repeat) peck(...scene.cursor, true); } });
  $('b-drawer').onclick = () => show('drawer'); $('b-trees').onclick = () => show('trees'); $('s-shut').onclick = shut; addEventListener('keydown', e => { if (e.key === 'Escape' && sheet) shut(); });
  $('b-sound').onclick = () => { S.sound = !S.sound; $('b-sound').setAttribute('aria-pressed', S.sound); save(); SOUND.dawn(); };
  let later; new ResizeObserver(() => { clearTimeout(later); later = setTimeout(resize, 220); }).observe(cv);
  cur = S.woods[S.at] = S.woods[S.at] || W.start(S.at, Math.random); morning();
}
/* the window changed shape: the same moths, spread over the new stretch of bark */
async function resize() { const oldW = scene.W, oldH = scene.H; if (!scene.size() || phase === 'dawn' || phase === 'bird' || phase === 'night') { if (phase === 'dawn') morning(); return; } ahead = null; const my = turn, job = scene.paint(S.at, ...spot(cur), scene.wall ? scene.wall.soot : cur.soot, true), was = scene.moths, rings = scene.rings; await job.done; if (my !== turn) return; const fx = scene.W / oldW, fy = scene.H / oldH; await scene.settle(job, was.map(m => ({ id: m.id, g: m.g, turn: m.turn, x: m.x * fx, y: m.y * fy }))); for (const m of scene.moths) if (eaten.includes(m.id)) m.gone = true; scene.rings = rings; scene.compose(); }
self.claude?.hot?.snapshot?.(() => { const { photo, ...woods } = S.woods; return { ...S, at: S.at === 'photo' ? 'birch' : S.at, woods }; });
if (self.claude?.hot?.ready) self.claude.hot.ready(start); else start(self.claude?.hot?.data);
/* for the test */
self.Hunt = { get scene() { return scene; }, get wood() { return cur; }, get phase() { return phase; }, get eaten() { return eaten; }, tireless, visit };
})();
