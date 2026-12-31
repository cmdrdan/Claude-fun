/* The page: draws the machine and the paper, and wires up the buttons. The sums are in tide.js and machine.js. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), RAD = Math.PI / 180, HOUR = 36e5, DAY = 864e5;
  const view = $('view'), g = view.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)');
  const KEY = 'tide.v1', load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const saved = load(), save = () => { try { localStorage.setItem(KEY, JSON.stringify({ step: S.step, hid: S.own, on: S.ownOn, span: S.span, rate: S.rate })); } catch (e) { /* private mode: nothing kept */ } };
  const S = { step: Math.min(Math.max(saved.step | 0, 0), STEPS.length - 1), own: saved.hid || '9414290', ownOn: saved.on || null, hid: '', on: new Set(), t: Date.now(),
    playing: !still.matches, rate: [1, 6, 24, 96].includes(saved.rate) ? saved.rate : 6, span: [3, 15, 30].includes(saved.span) ? saved.span : 3 };
  let H = null, list = [], prepared = null, year = 0, big = [], small = [], top = 0, dirty = true, last = 0, frame = 0, tableDay = '', W = 0, Hh = 0, L = null;

  /* ---- the harbour and its wheels ---- */
  function useHarbour(id) {
    H = HARBOURS.find(h => h.id === id) || HARBOURS[0]; S.hid = H.id; S.t = within(S.t);
    list = H.wheels.map(([name, amp, phase]) => ({ name, amp, phase }));
    year = 0; ready();
    const order = list.slice().sort((a, b) => b.amp - a.amp);
    const k = W < 520 ? 5 : 7;
    big = order.slice(0, k).map(c => c.name); small = order.slice(k).map(c => c.name);
    /* the highest the whole machine reaches in a year sets the scale, so the pen never leaves the paper */
    const y = new Date(S.t).getUTCFullYear(), P = Tide.prepare(list, Date.UTC(y, 0, 1));
    top = 0; for (let t = 0; t < 366 * DAY; t += 2 * HOUR) top = Math.max(top, Math.abs(Tide.fast(P, Date.UTC(y, 0, 1) + t)));
    tableDay = ''; layout(); wheelList();
  }
  /* f and u belong to a year: prepare the wheels again when the date crosses into another */
  function ready() { const y = new Date(S.t).getUTCFullYear(); if (y !== year) { year = y; prepared = Tide.prepare(list, Date.UTC(y, 0, 1)); } }
  const turning = () => prepared.filter(w => S.on.has(w.name));
  const one = (w, t) => w.amp * Math.cos((w.at + w.speed * (t - w.from) / HOUR) * RAD);
  const sum = (ws, t) => { let z = 0; for (const w of ws) z += one(w, t); return z; };

  /* ---- where everything goes ---- */
  function layout() {
    const r = view.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, Math.round(r.width)); Hh = Math.max(1, Math.round(r.height));
    view.width = W * dpr; view.height = Hh * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!H) return;
    const n = big.length + 1, x0 = 14, x1 = Math.min(W * 0.7, x0 + n * Hh * 0.2), s = (x1 - x0) / n, gear = Math.min(s * 0.42, 34);
    const ampMax = Math.max(...list.map(c => c.amp)), k = 0.21 * ampMax / top, rho = Math.min(s * 0.24, 14), rhoF = s / 2 - rho;
    /* everything above the paper is 56 px of gaps, the wheels and pulleys, and three times maxR = k * paperH */
    const base = Hh - 56 - 2 * (gear + rhoF + rho);
    /* a crank pin wider than its wheel pushes the wheels down by the difference */
    let fit = base / (1 + 3 * k); if (k * fit + 4 > gear) fit = (base + gear - 4) / (1 + 4 * k);
    const paperH = Math.max(40, fit), labels = paperH >= 160, scale = (labels ? Math.min(0.42 * paperH, paperH / 2 - 34) : 0.42 * paperH) / top, maxR = ampMax * scale / 2;
    const crankY = 8 + Math.max(gear, maxR + 4), fixY = crankY + gear + maxR + 14 + rhoF, movY = fixY + rhoF + rho + maxR + 10, paperTop = movY + maxR + rho + 18;
    const penX = Math.min(W - 40, x1 + (W - x1) * 0.45);
    L = Machine.hang(Machine.place(n, { x0, x1, fixY, movY, crankY, penX, rho, rhoC: 9 }), paperTop + (Hh - paperTop) / 2);
    Object.assign(L, { gear, scale, labels, paperTop, paperBot: Hh - 6, mid: paperTop + (Hh - paperTop) / 2 });
    dirty = true; wake();
  }

  /* ---- drawing ---- */
  const zone = () => H.zone;
  const FMT = new Map(), former = (lang, o) => { const k = lang + zone() + JSON.stringify(o); if (!FMT.has(k)) FMT.set(k, new Intl.DateTimeFormat(lang, Object.assign({ timeZone: zone() }, o))); return FMT.get(k); };
  const fmt = (t, o) => former('en-GB', o).format(t);
  const local = t => { const p = {}; for (const x of former('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(t)) p[x.type] = x.value; return p; };
  const dayOf = t => { const p = local(t); return `${p.year}-${p.month}-${p.day}`; };
  /* the moment a harbour day starts: back by the clock time, then by any hour the clocks moved since midnight */
  function dayStart(t) {
    const p = local(t); let m = t - ((+p.hour * 60 + +p.minute) * 60 + +p.second) * 1000; m -= ((m % 1000) + 1000) % 1000;
    for (let i = 0; i < 3; i++) { if (dayOf(m) !== dayOf(t)) m += HOUR; else if (+local(m).hour > 0) m -= +local(m).hour * HOUR; else break; }
    return m;
  }

  function gearPath(x, y, r, teeth, a) {
    g.beginPath();
    for (let i = 0; i < teeth * 2; i++) { const b = a + i * Math.PI / teeth, rr = i % 2 ? r - 3 : r; g.lineTo(x + rr * Math.cos(b - 0.12), y + rr * Math.sin(b - 0.12)); g.lineTo(x + rr * Math.cos(b + 0.12), y + rr * Math.sin(b + 0.12)); }
    g.closePath();
  }
  function draw() {
    dirty = false;
    g.fillStyle = '#10233a'; g.fillRect(0, 0, W, Hh);
    const t = S.t, ws = turning(), all = prepared, idx = new Map(prepared.map(w => [w.name, w]));
    /* each shown wheel's slide, then the box of small wheels as one more pulley */
    const downs = big.map(nm => { const w = idx.get(nm); return S.on.has(nm) ? one(w, t) * L.scale / 2 : 0; });
    let sm = 0; for (const nm of small) if (S.on.has(nm)) sm += one(idx.get(nm), t); downs.push(sm * L.scale / 2);
    /* frame */
    g.fillStyle = '#1a3250'; g.fillRect(6, L.fixY - 2, L.cx - 6, 4);
    /* every wheel first, so no wheel hides its neighbour's pin */
    for (let i = 0; i < big.length; i++) {
      const w = idx.get(big[i]), on = S.on.has(big[i]), a = w.at + w.speed * (t - w.from) / HOUR;
      g.globalAlpha = on ? 1 : 0.35; gearPath(L.xs[i], L.crankY, L.gear, 12, on ? a * RAD : 0); g.fillStyle = '#b48f3e'; g.fill(); g.strokeStyle = '#6e5420'; g.lineWidth = 1; g.stroke();
    }
    for (let i = 0; i < L.n; i++) {
      const x = L.xs[i], d = downs[i], isBig = i < big.length, nm = isBig ? big[i] : null, w = nm && idx.get(nm), on = isBig ? S.on.has(nm) : small.some(n => S.on.has(n));
      const a = w ? (w.at + w.speed * (t - w.from) / HOUR) : 0, r = w ? w.amp * L.scale / 2 : 0;
      g.globalAlpha = on ? 1 : 0.35;
      /* the wheel and its crank pin: the pin's height is the slide */
      if (isBig) {
        const px = x - (on ? r * Math.sin(a * RAD) : 0), py = L.crankY + (on ? r * Math.cos(a * RAD) : 0);
        g.strokeStyle = '#3b2d10'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, L.crankY); g.lineTo(px, py); g.stroke();
        /* slotted yoke riding on the pin, and the rod down to the pulley */
        g.strokeStyle = '#8fa3b8'; g.lineWidth = 4; const yoke = Math.max(L.gear * 0.9, r + 5); g.beginPath(); g.moveTo(x - yoke, py); g.lineTo(x + yoke, py); g.stroke();
        g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, py); g.lineTo(x, L.movY + d); g.stroke();
        g.beginPath(); g.arc(px, py, 3, 0, 7); g.fillStyle = '#efe6cf'; g.fill();
        g.beginPath(); g.arc(x, L.crankY, Math.max(11, L.gear * 0.5), 0, 7); g.fillStyle = '#10233a'; g.fill(); g.strokeStyle = '#d8b45a'; g.lineWidth = 1; g.stroke();
        g.fillStyle = '#efe6cf'; g.font = '600 11px Spectral, Georgia, serif'; g.textAlign = 'center'; g.fillText(nm, x, L.crankY + 4);
      } else {
        const bw = Math.min(L.s * 0.8, 60), bh = L.gear * 1.6;
        g.fillStyle = '#1c3550'; g.strokeStyle = '#b48f3e'; g.lineWidth = 1.5; g.fillRect(x - bw / 2, L.crankY - bh / 2, bw, bh); g.strokeRect(x - bw / 2, L.crankY - bh / 2, bw, bh);
        g.fillStyle = '#efe6cf'; g.font = '600 12px "Spectral SC", Spectral, serif'; g.textAlign = 'center'; g.fillText('+' + small.length, x, L.crankY + 4);
        g.strokeStyle = '#8fa3b8'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, L.crankY + bh / 2); g.lineTo(x, L.movY + d); g.stroke();
      }
      g.globalAlpha = 1;
      g.beginPath(); g.arc(x, L.movY + d, L.rho, 0, 7); g.fillStyle = '#5d7590'; g.fill(); g.beginPath(); g.arc(x, L.movY + d, 2.5, 0, 7); g.fillStyle = '#10233a'; g.fill();
      const fx = x + L.s / 2; g.beginPath(); g.arc(fx, L.fixY, L.rhoF, 0, 7); g.fillStyle = '#3e5671'; g.fill(); g.beginPath(); g.arc(fx, L.fixY, 2.5, 0, 7); g.fillStyle = '#10233a'; g.fill();
    }
    g.beginPath(); g.arc(L.cx, L.cy, L.rhoC, 0, 7); g.fillStyle = '#3e5671'; g.fill();
    /* the cord */
    const pts = Machine.cord(L, downs, 10), penY = pts[pts.length - 1][1];
    g.strokeStyle = '#e8ecef'; g.lineWidth = 1.6; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke();
    g.beginPath(); g.arc(pts[0][0], pts[0][1], 3, 0, 7); g.fillStyle = '#e8ecef'; g.fill();
    paper(t, ws, all, penY);
  }
  function paper(t, ws, all, penY) {
    const x0 = 6, x1 = W - 6, y0 = L.paperTop, y1 = L.paperBot, pen = L.penX, span = S.span * DAY, perMs = (pen - x0) / (span * (W < 520 ? 1 : 1));
    const X = m => pen + (m - t) * perMs, Y = z => L.mid - z * L.scale;
    g.fillStyle = '#f4edd8'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip();
    /* metres */
    const stepM = [0.1, 0.25, 0.5, 1, 2].find(m => m * L.scale >= 38) || 2;
    g.font = '12px Spectral, Georgia, serif'; g.textAlign = 'left';
    for (let i = -Math.floor(top / stepM); i * stepM <= top; i++) { const z = Math.round(i * stepM * 100) / 100; g.strokeStyle = z === 0 ? '#9a8a66' : '#ddd2b6'; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, Y(z)); g.lineTo(x1, Y(z)); g.stroke(); g.fillStyle = '#6b5d3e'; g.fillText((z > 0 ? '+' : z < 0 ? '−' : '') + Math.abs(z) + ' m', x0 + 4, Y(z) - 3); }
    /* days */
    const from = t - span, to = t + span * (x1 - pen) / (pen - x0);
    let d = dayStart(from), guard = 0;
    const roomy = (pen - x0) / S.span > 46;
    while (d < to && guard++ < 80) {
      const x = X(d), p = local(d + 12 * HOUR);
      g.strokeStyle = '#cbbd99'; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke();
      const wd = new Date(Date.UTC(+p.year, +p.month - 1, +p.day)).getUTCDay();
      if (roomy || (S.span > 15 ? wd === 1 : (+p.day) % 2 === 0)) { g.fillStyle = '#6b5d3e'; g.fillText(fmt(d + 12 * HOUR, { weekday: 'short', day: 'numeric' }), x + 4, y1 - 6); }
      d = dayStart(d + 30 * HOUR);
    }
    /* the whole machine, faint, then the ink of the wheels that turn */
    const step = Math.max(1, Math.round(W / 700)), line = (wsx, upTo) => { g.beginPath(); for (let x = x0; x <= upTo; x += step) { const m = t + (x - pen) / perMs; const yy = Y(sum(wsx, m)); x === x0 ? g.moveTo(x, yy) : g.lineTo(x, yy); } };
    if (ws.length !== all.length) { g.strokeStyle = 'rgba(29,58,122,0.22)'; g.lineWidth = 1.2; line(all, x1); g.stroke(); }
    g.strokeStyle = '#1d3a7a'; g.lineWidth = 2; line(ws, pen); g.lineTo(pen, penY); g.stroke();
    /* high and low waters on the ink */
    if (S.span <= 3 && ws.length) {
      g.font = '600 12px Spectral, Georgia, serif'; g.textAlign = 'center';
      for (const e of Tide.turns(ws, from, t)) { const x = X(e.at), y = Y(e.z); g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fillStyle = e.high ? '#a33a1f' : '#1d3a7a'; g.fill(); if (L.labels) g.fillText(fmt(e.at, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }), Math.min(Math.max(x, x0 + 18), x1 - 18), e.high ? y - 8 : y + 17); }
    }
    g.restore();
    /* the pen */
    g.strokeStyle = '#e8ecef'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(pen, L.cy); g.lineTo(pen, penY); g.stroke();
    g.fillStyle = '#a33a1f'; g.beginPath(); g.moveTo(pen, penY); g.lineTo(pen - 6, penY - 14); g.lineTo(pen + 6, penY - 14); g.closePath(); g.fill();
    g.fillStyle = '#a33a1f'; g.fillRect(pen - 1, y0, 2, 5);
  }

  /* ---- words around it ---- */
  function wheelList() {
    const ul = $('wheels'); ul.textContent = '';
    const row = (names, title, sub) => {
      const li = document.createElement('li'), lab = document.createElement('label'), box = document.createElement('input'), b = document.createElement('b'), span = document.createElement('span'), sm = document.createElement('small');
      box.type = 'checkbox'; box.checked = names.some(n => S.on.has(n)); box.dataset.names = names.join(' ');
      b.textContent = title; span.textContent = sub[0]; sm.textContent = sub[1]; span.append(sm); lab.append(box, b, span); li.append(lab); ul.append(li);
    };
    for (const nm of big) { const c = list.find(x => x.name === nm), sp = Tide.speed(nm); row([nm], nm, [WheelNames.name(nm), `${Math.round(c.amp * 100)} cm, round once every ${period(sp)}`]); }
    if (small.length) row(small, '+' + small.length, ['The small wheels', `${small.length} more, ${Math.round(list.filter(c => small.includes(c.name)).reduce((a, c) => a + c.amp, 0) * 100)} cm between them at most`]);
  }
  function period(sp) { const h = 360 / sp; if (h < 48) { const m = Math.round(h * 60); return `${Math.floor(m / 60)} h ${m % 60} min`; } const d = h / 24; return d > 300 ? `${Math.round(d)} days` : `${d.toFixed(1)} days`; }
  function words() {
    const st = STEPS[S.step]; $('count').textContent = `Step ${S.step + 1} of ${STEPS.length}`; $('title').textContent = st.title; $('text').textContent = st.text;
    $('back').disabled = S.step === 0; $('next').disabled = S.step === STEPS.length - 1;
  }
  function reading() {
    const ws = turning(), z = sum(ws, S.t), up = sum(ws, S.t + 6e5) > z;
    $('when').textContent = `${H.name}, ${fmt(S.t, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}`;
    const txt = ws.length ? `With ${ws.length === prepared.length ? 'every wheel' : ws.length === 1 ? 'one wheel' : ws.length + ' wheels'}, the water is ${Math.abs(z).toFixed(2)} m ${z >= 0 ? 'above' : 'below'} mean sea level and ${up ? 'rising' : 'falling'}.` : 'No wheel turns, so the pen stays still.';
    view.setAttribute('aria-label', `The tide machine at ${H.name}. ${txt}`);
    return txt;
  }
  function table() {
    const day = dayOf(S.t); if (day === tableDay) return; tableDay = day;
    $('day').value = day;
    const a = dayStart(S.t), b = dayStart(a + 30 * HOUR), tb = $('table').tBodies[0]; tb.textContent = '';
    for (const e of Tide.turns(prepared, a, b)) { const tr = tb.insertRow(); tr.insertCell().textContent = e.high ? 'High' : 'Low'; tr.insertCell().textContent = fmt(e.at, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); tr.insertCell().textContent = `${e.z >= 0 ? '+' : '−'}${Math.abs(e.z).toFixed(2)} m`; }
  }
  function status() { $('reading').textContent = reading(); }

  /* ---- the steps ---- */
  function go(i, focus) {
    S.step = Math.max(0, Math.min(STEPS.length - 1, i)); const st = STEPS[S.step];
    const free = st.harbour === null;
    useHarbour(free ? S.own : st.harbour);
    S.on = new Set(free && S.ownOn ? S.ownOn.filter(n => list.some(c => c.name === n)) : st.on === 'all' ? list.map(c => c.name) : st.on);
    if (st.span) S.span = st.span;
    $('harbour').value = H.id; $('harbour').disabled = !free; words(); wheelList(); pressed(); table(); status(); save(); dirty = true;
    if (focus) $('title').focus();
  }
  STEPS.forEach(s => { s.span = { machine: 3, moon: 3, sun: 30, near: 30, tilt: 3, gulf: 15 }[s.id] || 0; });

  /* ---- controls ---- */
  for (const h of HARBOURS) { const o = document.createElement('option'); o.value = h.id; o.textContent = `${h.name}, ${h.state}`; $('harbour').append(o); }
  $('harbour').onchange = e => { S.own = e.target.value; S.ownOn = null; go(S.step); };
  $('back').onclick = () => go(S.step - 1, true); $('next').onclick = () => go(S.step + 1, true);
  function pressed() {
    $('reading').setAttribute('aria-live', S.playing ? 'off' : 'polite');
    $('play').setAttribute('aria-pressed', S.playing); $('play').textContent = S.playing ? 'Pause' : 'Play';
    document.querySelectorAll('[data-rate]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.rate === S.rate));
    document.querySelectorAll('[data-span]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.span === S.span));
  }
  const play = on => { S.playing = on; pressed(); last = 0; if (!on) status(); wake(); };
  $('play').onclick = () => play(!S.playing);
  document.querySelectorAll('[data-rate]').forEach(b => b.onclick = () => { S.rate = +b.dataset.rate; pressed(); save(); });
  document.querySelectorAll('[data-span]').forEach(b => b.onclick = () => { S.span = +b.dataset.span; pressed(); save(); dirty = true; wake(); });
  $('wheels').onchange = e => {
    const names = (e.target.dataset.names || '').split(' ').filter(Boolean);
    for (const n of names) e.target.checked ? S.on.add(n) : S.on.delete(n);
    if (STEPS[S.step].harbour === null) { S.ownOn = [...S.on]; save(); }
    status(); dirty = true; wake();
  };
  /* the Day picker's range, 1900 to 2100, in the harbour's own days */
  const within = t => Math.min(Math.max(t, dayStart(Date.UTC(1900, 0, 1, 12))), dayStart(Date.UTC(2101, 0, 1, 12)) - 6e4);
  const jump = t => { if (!isFinite(t)) return; S.t = within(t); ready(); table(); dirty = true; wake(); };
  $('day').onchange = e => { const [y, m, d] = (e.target.value || '').split('-').map(Number); if (!y) return; const start = dayStart(Date.UTC(y, m - 1, d, 12)), end = dayStart(start + 30 * HOUR); jump(Math.min(start + (S.t - dayStart(S.t)), end - 6e4)); status(); };
  $('now').onclick = () => { jump(Date.now()); status(); };
  view.addEventListener('keydown', e => {
    const k = { ArrowRight: 1, ArrowLeft: -1, PageDown: 24 * 7, PageUp: -24 * 7 }[e.key];
    if (k) { e.preventDefault(); jump(S.t + k * (e.shiftKey && Math.abs(k) === 1 ? 24 : 1) * HOUR); status(); }
    else if (e.key === ' ') { e.preventDefault(); play(!S.playing); }
    else if (e.key === 'Home') { e.preventDefault(); jump(Date.now()); status(); }
  });
  let drag = null;
  view.addEventListener('pointerdown', e => { drag = { x: e.clientX, t: S.t, was: S.playing }; S.playing = false; pressed(); view.setPointerCapture(e.pointerId); });
  view.addEventListener('pointermove', e => { if (!drag) return; const perMs = (L.penX - 6) / (S.span * DAY); jump(drag.t - (e.clientX - drag.x) / perMs); });
  const up = () => { if (!drag) return; const was = drag.was; drag = null; if (was) play(true); else status(); };
  view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);

  /* ---- time ---- */
  function tick(now) {
    frame = 0;
    if (S.playing && !document.hidden) {
      const dt = last ? Math.min(now - last, 100) : 0; last = now;
      jump(S.t + dt / 1000 * S.rate * HOUR);
      if ((now / 400 | 0) !== ((now - dt) / 400 | 0)) $('reading').textContent = reading();
    }
    if (dirty) { draw(); reading(); }
    if (S.playing && !document.hidden && !frame) frame = requestAnimationFrame(tick);
  }
  function wake() { if (!frame && !document.hidden) frame = requestAnimationFrame(tick); }
  document.addEventListener('visibilitychange', () => { last = 0; if (!document.hidden) { dirty = true; wake(); } });
  still.addEventListener && still.addEventListener('change', () => { if (still.matches) play(false); });
  new ResizeObserver(() => { const k = W < 520; layout(); if (H && (W < 520) !== k) { const keep = new Set(S.on); useHarbour(H.id); S.on = keep; wheelList(); } dirty = true; wake(); }).observe(view);

  layout(); go(S.step); wake();
  self.TidePage = { S, go, jump, play, get layout() { return L; } };
})();
