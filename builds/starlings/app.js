(() => {
  'use strict';
  const { Flock, Falcon, MOST } = Flocks, { PARTS, FACTS } = Parts, $ = q => document.querySelector(q), sky = $('#sky'), over = $('#over'), pen = over.getContext('2d'), tools = $('#tools'), say = $('#say'), next = $('#next');
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), touch = matchMedia('(pointer: coarse)');
  let mem = {}; try { mem = JSON.parse(localStorage.getItem('starlings')) || {}; } catch { /* no memory here */ } if (typeof mem !== 'object' || Array.isArray(mem)) mem = {}; if (!Array.isArray(mem.done)) mem.done = []; if (!Array.isArray(mem.tries)) mem.tries = []; mem.tries = mem.tries.filter(t => Array.isArray(t) && t[0] >= 1 && t[0] <= 25 && t[1] >= 1).slice(-60); const save = () => { try { localStorage.setItem('starlings', JSON.stringify(mem)); } catch { /* nothing to do */ } };
  let V = null; try { V = View.make(sky); } catch (e) { console.warn(e); } if (!V) { $('#sorry').hidden = false; $('#shore').hidden = true; return; }
  const S = { part: -1, f: null, n: 3000, ride: -1, cam: null, falcon: null, aim: null, keys: false, over: null, night: 0, res: 1, trial: null, t: 0, rode: 0, won: false, stop: false, horizon: 0, focal: 0, pieces: 1, look: 0, wait: 0 };
  const bird = '<svg viewBox="0 0 58 34" aria-hidden="true"><path class="l" d="M29 19 C24 9 14 4 0 7 C10 9 17 14 24 22 Z"/><path class="r" d="M29 19 C34 9 44 4 58 7 C48 9 41 14 34 22 Z"/><path class="b" d="M29 12 C32 16 32 24 29 30 C26 24 26 16 29 12 Z"/></svg>';
  /* how many birds can this machine fly? */
  let flightTime = 0, flightFrames = 0;
  function nextSize() {
    const gap = flightTime / flightFrames;
    flightTime = flightFrames = 0;
    if (gap < 0.019) return Math.min(touch.matches ? 4500 : 7000, S.n + 500);
    if (gap > 0.026) return Math.max(1500, S.n - 500);
    return S.n;
  }
  const fresh = (seed, r, same) => { const f = S.f = new Flock(S.n, seed); f.home.r = 54; f.spread(r, same); S.falcon = null; S.ride = -1; S.cam = null; return f; };
  const num = v => v.toLocaleString('en-GB');
  const PART = () => PARTS[S.part];

  /* --- the picture --- */
  const fit = () => { const w = innerWidth, h = innerHeight, d = Math.min(2, devicePixelRatio || 1) * S.res; V.size(w, h, d); over.width = Math.round(w * Math.min(2, devicePixelRatio || 1)); over.height = Math.round(h * Math.min(2, devicePixelRatio || 1)); level(true); S.dirty = true; };
  const level = now => { const h = innerHeight, w = innerWidth, p = $('#shore').offsetHeight, to = Math.max(h * 0.2, Math.min(h * 0.62, p - (h < 480 ? 34 : 40))), a = h - to, fo = Math.min(a * 1.85, w * 2.1); const q = now || !S.horizon ? 1 : 0.06; S.horizon += (to - S.horizon) * q; S.focal += (fo - S.focal) * q; V.S.horizon = S.horizon * V.S.dpr; V.S.focal = S.focal * V.S.dpr; };
  const norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  const camera = dt => { const f = S.f, i = S.ride; if (i >= 0) { const e = norm([f.vx[i], f.vy[i], f.vz[i]]), tilt = calm.matches ? 0 : 0.55, up = norm([f.ux[i] * tilt, f.uy[i] * tilt + (1 - tilt), f.uz[i] * tilt]); if (!S.cam) S.cam = { f: e, u: up, back: 14 }; const c = S.cam, q = 1 - Math.exp(-dt * (calm.matches ? 1.5 : 3.2)); c.back += (1.25 - c.back) * (1 - Math.exp(-dt * 2.2)); c.f = norm(c.f.map((v, k) => v + (e[k] - v) * q)); let u = c.u.map((v, k) => v + (up[k] - v) * q); const d = u[0] * c.f[0] + u[1] * c.f[1] + u[2] * c.f[2]; c.u = norm(u.map((v, k) => v - c.f[k] * d)); const p = [f.x[i], f.y[i], f.z[i]].map((v, k) => v - c.f[k] * c.back + c.u[k] * 0.32 * Math.min(2, c.back)); p[1] = Math.max(0.4, p[1]); V.S.ride = { p, f: c.f, u: c.u }; V.S.focal = Math.max(innerWidth * 0.62, innerHeight * 0.66) * V.S.dpr; const low = $('#shore').offsetHeight - 40; V.S.horizon = (low + (innerHeight - low) * 0.42) * V.S.dpr; return; }
    V.S.ride = null; const m = f.asleep > f.n * 0.6 ? [View.BED.x, 0, View.BED.z] : f.middle(), a = Math.max(-0.42, Math.min(0.42, Math.atan2(m[0] - V.S.eye[0], m[2] - V.S.eye[2]))) * 0.75; V.S.yaw += (a - V.S.yaw) * (S.dirty ? 1 : 1 - Math.exp(-dt * 0.7)); level(); };
  const line = (a, b, s) => { pen.globalAlpha = s; pen.beginPath(); pen.moveTo(a[0], a[1]); pen.lineTo(b[0], b[1]); pen.stroke(); };
  const draw = () => { V.S.night = S.night; V.S.now = S.t; V.S.big = innerWidth < 500 ? 1.75 : 1.5; if (S.ride >= 0) V.S.big = 1.25; V.draw(S.f, -1, S.falcon); const d = over.width / innerWidth; pen.setTransform(d, 0, 0, d, 0, 0); pen.clearRect(0, 0, innerWidth, innerHeight); pen.strokeStyle = '#ffb873'; pen.lineCap = 'round'; const f = S.f, floor = innerHeight - $('#shore').offsetHeight + 40;
    if (S.ride >= 0) { const i = S.ride, a = V.point(f.x[i], f.y[i], f.z[i]); pen.lineWidth = 1.6; for (let m = 0; m < f.k; m++) { const j = f.nb[i * MOST + m]; if (j < 0) continue; const b = V.point(f.x[j], f.y[j], f.z[j]); if (b[2] > 0.3) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = Math.min(0.4, 26 / l); line([a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q], b, 0.8); } } }
    else if (S.falcon) { const q = S.falcon, a = V.point(q.x, q.y, q.z), r = Math.max(13, 1.3 * S.focal / a[2]); if (a[2] > 1) { pen.globalAlpha = 0.9; pen.lineWidth = 1.5; pen.beginPath(); pen.arc(a[0], a[1], r, 0, 6.3); pen.stroke(); } }
    const c = S.keys ? S.aim : PART().id === 'ride' || PART().id === 'sleep' ? S.over : null; if (c && S.ride < 0 && c[1] < floor) { pen.globalAlpha = 0.9; pen.lineWidth = 1.5; if (PART().id === 'ride' || !S.falcon && PART().id === 'own') { const i = nearest(c[0], c[1], 90); if (i >= 0) { const a = V.point(f.x[i], f.y[i], f.z[i]); pen.beginPath(); pen.arc(a[0], a[1], 8, 0, 6.3); pen.stroke(); } } if (S.keys || PART().id === 'sleep') { pen.setLineDash([3, 5]); pen.beginPath(); pen.arc(c[0], c[1], 24, 0, 6.3); pen.stroke(); pen.setLineDash([]); } } pen.globalAlpha = 1; };
  const nearest = (x, y, most = 1e9) => { const f = S.f; let b = -1, l = most * most; for (let i = 0; i < f.n; i++) { if (f.state[i]) continue; const p = V.point(f.x[i], f.y[i], f.z[i]); if (p[2] < 1) continue; const q = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (q < l) { l = q; b = i; } } return b; };
  /* where the falcon should go: as far away as the birds near the finger are */
  const goal = () => { const f = S.f, c = S.aim; if (!c) { const m = f.middle(), a = S.t * 0.5; return [m[0] + Math.cos(a) * 46, 40 + 8 * Math.sin(a * 0.7), m[2] + Math.sin(a) * 40]; } let d = 0, w = 0; for (let i = 0; i < f.n; i += 5) { if (f.state[i]) continue; const p = V.point(f.x[i], f.y[i], f.z[i]), q = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2, g = Math.exp(-q / 6000) + 1e-5; d += p[2] * g; w += g; } const p = V.place(c[0], c[1], w ? d / w : 170); p[1] = Math.max(4, p[1]); return p; };

  /* --- time --- */
  const step = dt => { const f = S.f; S.t += dt; if (S.falcon) { const T = S.trial ? f.middle() : goal(); S.falcon.step(dt, T[0], T[1], T[2]); } f.falcon = S.falcon; f.step(dt); if (S.trial) trial(dt); };
  let slow = 0, last = 0, bank = 0, tick = 0;
  const advance = (dt, paint = true) => { bank = Math.min(0.06, bank + dt); while (bank >= 0.02) { step(0.02); bank -= 0.02; } const id = PART().id, f = S.f, aim = id === 'sleep' ? 0.42 + 0.42 * f.asleep / f.n : id === 'own' ? (f.reeds ? 0.35 + 0.45 * f.asleep / f.n : 0.05) : S.part * 0.06; S.night += (aim - S.night) * Math.min(1, dt * 0.5); camera(dt); S.dirty = false; if (++tick % 15 === 0) watch(); if (paint) draw(); };
  const frame = now => { if (S.stop) return; S.frame = requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; if (document.hidden) return; if (dt > 0 && dt < 0.1 && !['count', 'own'].includes(PART().id)) {
      flightTime += dt;
      flightFrames++;
    }
    slow = slow * 0.96 + dt * 0.04; if (slow > 0.026 && S.t > 3 && S.res > 0.55) { S.res *= 0.82; slow = 0.016; fit(); } advance(dt); };

  /* --- what is going on, a few times a second --- */
  const watch = () => { const f = S.f, id = PART().id; let near = 1e9, stir = 0, m = 0; const e = V.S.eye; for (let i = 0; i < f.n; i += 6) { if (f.state[i] === 2) continue; m++; near = Math.min(near, Math.hypot(f.x[i] - e[0], f.y[i] - e[1], f.z[i] - e[2])); if (f.zig[i] < 0.35) stir++; } Sound.air(S.ride >= 0 ? 0.9 : Math.max(0, Math.min(1, 1 - (near - 25) / 170)) * Math.min(1, m * 6 / 1500), m ? stir / m : 0, f.asleep / f.n);
    if (id === 'habits' && !S.won && f.rule.apart && f.rule.along && f.rule.together) { if (S.t - S.since > 9 && f.agree() > 0.9) win(); }
    if (id === 'ride' && S.ride >= 0) { S.rode += 0.25; if (S.rode > 7 && !S.won) win(); }
    if (id === 'falcon' || id === 'own' && S.falcon) { S.pieces = f.groups(12).sizes.filter(v => v >= 20).length; const o = $('#pieces'); if (o) { const w = S.pieces === 1 ? 'The flock is in one piece' : `The flock is in ${S.pieces} pieces`; if (o.textContent !== w) o.textContent = w; } if (id === 'falcon' && S.aim && S.pieces >= FACTS.broken && !S.won) win(); }
    if (f.reeds) { const a = f.asleep, o = $('#asleep'); if (o) o.textContent = a ? `${num(a)} of ${num(f.n)} are in the reeds` : 'All of them are still flying'; let left = f.n - a; if (a > f.n * 0.6) for (let q = 0; q < Math.max(1, left * 0.02); q++) { const i = Math.floor(Math.random() * f.n); f.call(i); } if (left && left < f.n * 0.02) for (let i = 0; i < f.n; i++) f.call(i); if (id === 'sleep' && left <= f.n * 0.01 && !S.won) { win(); $('#call').hidden = true; } } };
  const win = () => { S.won = true; const p = PART(); if (p.done) say.textContent = p.done; if (!mem.done.includes(p.id)) { mem.done.push(p.id); save(); } buttons(); };

  /* --- the experiment: the same flock and the same falcon every time, only the number is different --- */
  const start = k => { fresh(11, 24, true); S.f.watch(k); for (let i = 0; i < 30; i++) S.f.step(0.02); S.trial = { t: 0, k }; S.dirty = true; sky.style.transition = 'none'; sky.style.opacity = 0.25; requestAnimationFrame(() => { sky.style.transition = 'opacity .7s'; sky.style.opacity = 1; }); note(); };
  const trial = dt => { const q = S.trial, f = S.f; q.t += dt; if (q.t >= 4 && !q.sent) { q.sent = true; S.falcon = new Falcon(f.home.x + 62, 62, f.home.z - 10); note(); } if (q.t >= 10 && S.falcon) { S.falcon = null; q.gone = true; note(); } if (q.t >= 13) { const n = f.groups(12).all; mem.tries = mem.tries.filter(t => t[0] !== q.k); mem.tries.push([q.k, n]); save(); S.trial = null; S.last = q.k; S.tried.add(q.k); note(n); graph(); if (S.tried.size >= 3 && !S.won) { win(); graph(); } } };
  const note = n => { const o = $('#result'); if (!o) return; const q = S.trial, b = $('#send'); b.disabled = !!q; const k = $('#k'); k.disabled = !!q; o.textContent = q ? !q.sent ? 'The falcon is on its way.' : q.gone ? 'Counting…' : 'There it goes.' : n ? `${num(n)} ${n === 1 ? 'piece' : 'pieces'} with ${S.last} ${S.last === 1 ? 'neighbour' : 'neighbours'}.${S.tried.size < 3 && !S.won ? ` Try ${S.tried.size === 1 ? 'two more numbers' : 'one more number'}.` : ''}` : 'A bird on its own is a piece too.'; };
  const graph = () => { const g = $('#graph'); if (!g) return; const w = Math.max(200, g.clientWidth), h = g.clientHeight, L = 40, B = 24, X = k => L + 10 + (k - 1) / 24 * (w - L - 26), Y = n => 10 + (1 - Math.min(3.5, Math.log10(n)) / 3.5) * (h - B - 18), k = +$('#k').value; let o = S.won || mem.done.includes('count') ? `<rect x="${X(FACTS.few) - 4}" y="6" width="${X(FACTS.many) - X(FACTS.few) + 8}" height="${h - B - 4}"/><text class="real" x="${X(FACTS.many) + 10}" y="16">real starlings</text>` : ''; for (const n of [1, 10, 100, 1000]) o += `<line x1="${L}" x2="${w - 4}" y1="${Y(n)}" y2="${Y(n)}"/><text x="${L - 7}" y="${Y(n) + 5}" text-anchor="end">${n === 1000 ? '1000' : n}</text>`; o += `<line class="now" x1="${X(k)}" x2="${X(k)}" y1="6" y2="${h - B + 2}"/>`; for (const n of [1, 5, 10, 15, 20, 25]) o += `<text x="${X(n)}" y="${h - 4}" text-anchor="middle">${n}</text>`; for (const [a, n] of mem.tries) o += `<path fill="${a === S.last ? '#ffb873' : '#fdeee0'}" transform="translate(${X(a) - 13} ${Y(n) - 8}) scale(.45)" d="M29 19 C24 9 14 4 0 7 C10 9 17 14 24 22 L29 30 L34 22 C41 14 48 9 58 7 C44 4 34 9 29 19 Z"><title>${a} neighbours: ${n} pieces</title></path>`; g.setAttribute('viewBox', `0 0 ${w} ${h}`); g.setAttribute('aria-label', 'Pieces after the falcon, by number of neighbours. ' + (mem.tries.length ? mem.tries.map(t => `${t[0]} neighbours, ${t[1]} pieces`).join('; ') : 'No results yet.')); g.innerHTML = o; };

  /* --- the parts --- */
  const HAB = [['apart', 'Keep apart', 'Do not bump into the next bird.'], ['along', 'Fly the same way', 'Lean the way your neighbours lean.'], ['together', 'Stay together', 'Do not be the one at the edge.']];
  const habits = tight => HAB.map(([k, a, b]) => `<label class="habit"><input type="checkbox" data-rule="${k}" ${S.f.rule[k] ? 'checked' : ''}>${bird}<span>${a}${tight ? '' : `<small>${b}</small>`}</span></label>`).join('');
  const wire = () => { for (const c of tools.querySelectorAll('[data-rule]')) c.onchange = () => { S.f.rule[c.dataset.rule] = c.checked ? 1 : 0; S.since = S.t; if (S.part === PARTS.length - 1) { mem.rule = { ...S.f.rule }; save(); } }; };
  const on = (q, fn) => { const e = $(q); if (e) e.onclick = fn; };
  const setup = { habits() { const f = fresh(5, 30, false); f.rule = { apart: 0, along: 0, together: 0 }; tools.innerHTML = habits(); wire(); },
    ride() { flying(); S.rode = 0; tools.innerHTML = '<button type="button" class="plain" id="one">Pick a bird for me</button>'; one(); },
    count() { flying(); S.trial = null; S.tried = new Set(); S.last = 0; tools.innerHTML = '<svg id="graph" role="img"></svg><div class="row"><label for="k">Neighbours</label><input id="k" type="range" min="1" max="25" value="2"><output for="k">2</output></div><button type="button" class="plain" id="send">Send a falcon through</button><span id="result" role="status"></span>'; const k = $('#k'); k.oninput = () => { k.nextElementSibling.textContent = k.value; graph(); }; on('#send', () => { Sound.wake(); start(+k.value); }); note(); graph(); },
    falcon() { fresh(23, 24, true); S.falcon = new Falcon(70, 60, 0); S.pieces = 1; tools.innerHTML = '<span id="pieces" role="status">The flock is in one piece</span>'; },
    sleep() { flying(); S.f.beds(View.BED); tools.innerHTML = '<span id="asleep">All of them are still flying</span><button type="button" class="plain" id="call">Send a few down for me</button>'; on('#call', () => { const f = S.f; let i = 0, q = 0; do i = Math.floor(Math.random() * f.n); while (f.state[i] && q++ < 99); down(i); }); },
    own() { const n = Math.max(500, Math.min(12000, +mem.n || S.n)); S.n0 ??= S.n; S.n = n; fresh(41, 26, true); S.f.watch(Math.max(1, Math.min(25, +mem.k || 7))); if (mem.rule && typeof mem.rule === 'object') for (const h of HAB) S.f.rule[h[0]] = mem.rule[h[0]] === 0 ? 0 : 1; panel(); } };
  const flying = () => { const f = S.f; if (!f || f.n !== S.n || f.asleep || f.reeds || !f.rule.apart || !f.rule.along || !f.rule.together) fresh(17 + S.part, 25, true); else { S.falcon = null; } S.f.watch(7); };
  const one = () => on('#one', () => { Sound.wake(); if (S.ride >= 0) ashore(); else board(Math.floor(Math.random() * S.f.n)); });
  const board = i => { if (i < 0 || S.f.state[i]) return; S.ride = i; S.cam = null; const o = $('#one'); if (o) o.textContent = 'Back to the shore'; };
  const ashore = () => { S.ride = -1; S.cam = null; level(true); S.dirty = true; const o = $('#one'); if (o) o.textContent = PART().id === 'own' ? 'Fly with a bird' : 'Pick a bird for me'; };
  const down = i => { const f = S.f; if (i < 0 || !f.reeds) return; const d = []; for (let j = 0; j < f.n; j++) if (!f.state[j]) d.push([f.dist(i, j), j]); d.sort((a, b) => a[0] - b[0]); for (const q of d.slice(0, 12)) f.call(q[1]); };
  const panel = () => { const f = S.f; tools.innerHTML = `<div class="row"><label for="many">Birds</label><input id="many" type="range" min="500" max="12000" step="500" value="${f.n}"><output for="many">${num(f.n)}</output></div><div class="row"><label for="k">Neighbours</label><input id="k" type="range" min="1" max="25" value="${f.k}"><output for="k">${f.k}</output></div>`; $('#words').classList.add('wide'); say.innerHTML = `<span class="tight" id="habits">${habits(true)}</span><span id="deeds"><button type="button" class="plain" id="one">Fly with a bird</button><button type="button" class="plain" id="hunt" aria-pressed="false">Call the falcon</button><button type="button" class="plain" id="bed">Bedtime</button></span>`; for (const c of say.querySelectorAll('[data-rule]')) c.onchange = () => { S.f.rule[c.dataset.rule] = c.checked ? 1 : 0; mem.rule = { ...S.f.rule }; save(); }; one();
    const m = $('#many'), k = $('#k'); m.oninput = () => { m.nextElementSibling.textContent = num(+m.value); }; m.onchange = () => { const rule = S.f.rule, w = S.f.k; mem.n = S.n = +m.value; save(); fresh(41, 26 * Math.cbrt(S.n / 6000) + 4, true); S.f.rule = rule; S.f.watch(w); $('#one').textContent = 'Fly with a bird'; $('#hunt').textContent = 'Call the falcon'; $('#bed').textContent = 'Bedtime'; }; k.oninput = () => { k.nextElementSibling.textContent = k.value; S.f.watch(+k.value); mem.k = +k.value; save(); };
    on('#hunt', () => { if (S.falcon) S.falcon = null; else { S.falcon = new Falcon(70, 60, 0); S.aim = null; if (S.ride >= 0) ashore(); } $('#hunt').textContent = S.falcon ? 'Send the falcon away' : 'Call the falcon'; }); on('#bed', () => { const g = S.f; if (g.reeds) { const rule = g.rule, w = g.k; fresh(43, 26, true); S.f.rule = rule; S.f.watch(w); $('#bed').textContent = 'Bedtime'; } else { g.beds(View.BED); let i = 0; while (g.state[i] && i < g.n - 1) i++; down(i); $('#bed').textContent = 'Wake them all'; } }); };
  const buttons = () => { const lastOne = S.part === PARTS.length - 1; next.hidden = lastOne; next.className = S.won ? 'wing' : 'plain'; next.textContent = S.won ? S.part === PARTS.length - 2 ? 'Your own sky' : 'Next' : 'Skip this part'; };
  const go = i => {
    if (flightFrames >= 90) S.n = nextSize();
    else flightTime = flightFrames = 0;
    if (PARTS[S.part]?.id === 'own' && S.n0) {
      S.n = S.n0;
      S.n0 = null;
    }
    S.part = Math.max(0, Math.min(PARTS.length - 1, i)); const p = PART(); S.won = false; S.trial = null; S.aim = null; S.since = S.t; sky.style.opacity = 1; $('#title').textContent = p.title; $('#words').classList.remove('wide'); say.textContent = p.say; setup[p.id](); buttons(); mem.at = S.part; save(); if (S.ride >= 0) ashore(); S.dirty = true; level(true); };

  /* --- hands --- */
  const at = e => [e.clientX, e.clientY]; let held = false;
  const tap = c => { const id = PART().id; if (S.falcon && !S.trial) { S.aim = c; return; } if (id === 'ride' || id === 'own' && !S.f.reeds) { if (S.ride >= 0) return; board(nearest(...c, 1e9)); } else if (S.f.reeds) down(nearest(...c, 1e9)); };
  sky.addEventListener('pointerdown', e => { Sound.wake(); S.keys = false; held = true; try { sky.setPointerCapture(e.pointerId); } catch { /* fine */ } S.over = e.pointerType === 'mouse' ? at(e) : null; tap(at(e)); });
  sky.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { if (!e.movementX && !e.movementY) return; S.over = at(e); S.keys = false; if (S.falcon && !S.trial) S.aim = at(e); } else if (held && S.falcon && !S.trial) S.aim = at(e); });
  for (const q of ['pointerup', 'pointercancel']) sky.addEventListener(q, () => { held = false; }); sky.addEventListener('pointerleave', () => { S.over = null; });
  addEventListener('keydown', e => { if (e.key === 'Escape' && S.ride >= 0 && !$('#parts').open) { ashore(); return; } if (document.activeElement !== sky) return; const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (m) { e.preventDefault(); S.keys = true; S.aim ??= [innerWidth / 2, innerHeight * 0.3]; const h = innerHeight - $('#shore').offsetHeight + 30; S.aim = [Math.max(10, Math.min(innerWidth - 10, S.aim[0] + m[0] * 34)), Math.max(10, Math.min(h, S.aim[1] + m[1] * 34))]; } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); Sound.wake(); S.keys = true; S.aim ??= [innerWidth / 2, innerHeight * 0.3]; tap(S.aim); } });
  next.onclick = () => { Sound.wake(); go(S.part + 1); };
  $('#sound').onclick = () => { Sound.on = !Sound.on; $('#sound').textContent = Sound.on ? 'Sound on' : 'Sound off'; $('#sound').setAttribute('aria-pressed', Sound.on); };
  $('#list').onclick = () => { $('#parts-list').innerHTML = PARTS.map((p, i) => `<li><button type="button" class="${mem.done.includes(p.id) ? 'seen' : ''}" ${i === S.part ? 'aria-current="true"' : ''} data-i="${i}">${bird}${p.title}</button></li>`).join(''); for (const b of $('#parts-list').querySelectorAll('button')) b.onclick = () => { $('#parts').close(); go(+b.dataset.i); }; $('#parts').showModal(); };
  $('#parts-shut').onclick = () => $('#parts').close(); $('#parts').onclick = e => { if (e.target === $('#parts')) $('#parts').close(); };
  addEventListener('resize', () => { fit(); graph(); }); document.addEventListener('visibilitychange', () => Sound.quiet(document.hidden));
  sky.addEventListener('webglcontextlost', event => { event.preventDefault(); S.stop = true; cancelAnimationFrame(S.frame); });
  sky.addEventListener('webglcontextrestored', () => {
    V = View.make(sky);
    if (!V) { $('#sorry').hidden = false; return; }
    globalThis.marsh.V = V;
    fit();
    S.stop = false;
    last = performance.now();
    requestAnimationFrame(frame);
  });
  S.n = 1500; fit(); go(Number.isInteger(mem.at) ? mem.at : 0); fit(); globalThis.marsh = { S, V, go, advance, draw, fit, mem, watch, tap, board, ashore, down, start, nearest }; requestAnimationFrame(t => { last = t; frame(t); });
})();
