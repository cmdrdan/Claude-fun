/* tower.js: the opening picture and the magnifier.

   Both look at the same thing: the one running computer. The tower is six windows onto it, each
   looking closer at a spot in the one before. The magnifier is a single window you can steer. */
(function () {
  'use strict';
  const { Draw, Computer, Blocks } = window;
  const { INK, LAMP, LEVELS } = Draw;
  const calm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  function fit(r, w, h, fill) { const z = (fill ? Math.max : Math.min)(w / r.w, h / r.h); return { x: r.x + r.w / 2, y: r.y + r.h / 2, z }; }
  function area(root, path, part) {
    const p = Draw.placeOf(root, path);
    if (!part) return p;
    return { x: p.x + part[0] * p.s, y: p.y + part[1] * p.s, w: part[2] * p.s, h: part[3] * p.s };
  }

  /* The last sixteen rows of memory, as lamps. */
  function screen(ctx, engine, x, y, size, o) {
    o = o || {};
    const cells = engine.machine.cells, g = engine.glow, p = size / 16, r = p * 0.42;
    ctx.fillStyle = '#0d1f2f'; ctx.beginPath(); ctx.roundRect(x - p * 0.3, y - p * 0.3, size + p * 0.6, size + p * 0.6, p * 0.55); ctx.fill();
    const groups = [];
    for (let i = 0; i < 256; i++) { const L = Math.round(g[cells[240 * 16 + i]] * (LEVELS - 1)); (groups[L] = groups[L] || []).push(i); }
    groups.forEach((list, L) => {
      ctx.fillStyle = L ? LAMP[L] : '#1b3448'; ctx.beginPath();
      list.forEach(i => { const cx = x + (15 - (i & 15) + 0.5) * p, cy = y + ((i >> 4) + 0.5) * p; if (p < 5) ctx.rect(cx - r, cy - r, 2 * r, 2 * r); else { ctx.moveTo(cx + r, cy); ctx.arc(cx, cy, r, 0, 7); } });
      ctx.fill();
    });
    if (!o.bare) { ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x - p * 0.3, y - p * 0.3, size + p * 0.6, size + p * 0.6, p * 0.55); ctx.stroke(); }
  }

  /* ---------- the tower ---------- */
  const DIGIT = 'cpu.adder.d9';
  function Tower(canvas, engine, tags) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.engine = engine; this.tags = tags;
    this.fresh();
  }
  const T = Tower.prototype;
  T.fresh = function () { this.root = this.engine.machine.root; this.painter = new Draw.Painter(this.ctx, this.engine.defs, this.engine.glow); this.painter.val = this.engine.machine.circuit.val; this.painter.labels = true; };
  T.layout = function (W, H) {
    const dpr = Math.min(2, window.devicePixelRatio || 1), wide = W > 760, root = this.root;
    this.W = W; this.wide = wide;
    const a16 = Draw.placeOf(root, 'cpu.adder').inst.c.def, xor = DIGIT + '.half1.xor';
    const gate = this.engine.defs.xor.partById.nand ? '.nand' : '.n1';
    const A = {
      computer: area(root, ''), cpu: area(root, 'cpu'), cpuRight: area(root, 'cpu', [3660, 0, 4420, 1430]),
      adder: area(root, 'cpu.adder', [40, a16.top - 74, a16.w - 80, a16.bottom - a16.top + 150]), someDigits: area(root, 'cpu.adder', [130 + 3 * 530 - 45, a16.top - 74, 8 * 530, a16.bottom - a16.top + 150]),
      digit: area(root, DIGIT), xor: area(root, xor), nand: area(root, xor + gate)
    };
    const win = [];
    const add = (id, x, y, w, h, look, path, label, more) => win.push(Object.assign({ id, x, y, w, h, cam: look ? fit(look, w, h) : null, look, path, label }, more));
    let y = 0;
    if (wide) {
      const g = Math.max(20, Math.min(30, H * 0.03)), big = Math.round(H * 0.29), cw = Math.round(big * A.computer.w / A.computer.h), beam = 46;
      const s = big - 14;
      add('computer', 0, 0, cw, big, A.computer, '', 'The computer', { open: 1 });
      this.screen = { x: cw + beam + 7, y: 7, size: s }; add('screen', cw + beam, 0, big, big, null, 'memory.k15', 'The game');
      this.side = { x: cw + beam + big + 22, y: 0, w: W - (cw + beam + big + 22), h: big };
      y = big + g;
      let h = Math.round(W * A.cpu.h / A.cpu.w); add('cpu', 0, y, W, h, A.cpu, 'cpu', 'Its processor', { open: 1 }); y += h + g;
      h = Math.round(W * A.adder.h / A.adder.w); add('adder', 0, y, W, h, A.adder, 'cpu.adder', 'The adder in it', { open: 0.45 }); y += h + g;
      h = Math.max(200, H - y); const gap = Math.min(84, W * 0.075), rest = W - 2 * gap, dw = Math.round(rest * 0.29), xw = Math.round(rest * 0.31), nw = rest - dw - xw;
      add('digit', 0, y, dw, h, A.digit, DIGIT, 'One digit of it', { open: 0.4 });
      add('xor', dw + gap, y, xw, h, A.xor, xor, 'One gate in that', { open: 0.6 });
      add('nand', W - nw, y, nw, h, A.nand, xor + gate, 'Two switches', { open: 1 });
      y += h;
    } else {
      const g = 20, s = Math.min(230, W * 0.46), mid = W > 520;
      this.screen = { x: 6, y: 6, size: s - 12 }; add('screen', 0, 0, s, s, null, 'memory.k15', 'The game');
      this.side = { x: s + 14, y: 0, w: W - s - 14, h: s };
      y = s + g;
      const P = mid ? A.cpu : A.cpuRight, D = mid ? A.adder : A.someDigits;
      let h = Math.round(W * A.computer.h / A.computer.w); add('computer', 0, y, W, h, A.computer, '', 'The computer', { open: 1 }); y += h + g;
      h = Math.round(W * P.h / P.w); add('cpu', 0, y, W, h, P, 'cpu', 'Its processor', { open: 1 }); y += h + g;
      h = Math.round(W * D.h / D.w); add('adder', 0, y, W, h, D, 'cpu.adder', 'The adder in it', { open: 0.36 }); y += h + g;
      h = Math.round(Math.max(132, W * 0.31)); const gap = W * 0.055, rest = W - 2 * gap, dw = Math.round(rest * 0.29), xw = Math.round(rest * 0.32), nw = rest - dw - xw;
      add('digit', 0, y, dw, h, A.digit, DIGIT, 'One digit', { open: 0.28 });
      add('xor', dw + gap, y, xw, h, A.xor, xor, 'One gate', { open: 0.35 });
      add('nand', W - nw, y, nw, h, A.nand, xor + gate, 'Two switches', { open: 0.6 });
      y += h;
    }
    this.H = y; this.win = win; const by = {}; win.forEach(w => { by[w.id] = w; }); this.by = by;
    this.beams = [
      ['computer', area(root, 'memory.k15', [this.engine.defs.memblock.L + this.engine.defs.memblock.HEAD, 60, 7040, 7040]), 'screen', wide ? 'right' : 'up'],
      ['computer', A.cpu, 'cpu', 'down'], ['cpu', area(root, 'cpu.adder'), 'adder', 'down'], ['adder', area(root, DIGIT), 'digit', 'down'],
      ['digit', A.xor, 'xor', 'right'], ['xor', A.nand, 'nand', 'right']];
    const cv = this.canvas; cv.width = Math.round(W * dpr); cv.height = Math.round((y + 4) * dpr); cv.style.width = W + 'px'; cv.style.height = y + 4 + 'px'; this.dpr = dpr;
    return { H: y, win, side: this.side };
  };
  T.spot = function (w, r) { const z = w.cam.z; return [w.x + w.w / 2 + (r.x - w.cam.x) * z, w.y + w.h / 2 + (r.y - w.cam.y) * z, r.w * z, r.h * z]; };
  T.draw = function () {
    const c = this.ctx, p = this.painter; if (!this.win) return;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.clearRect(0, 0, this.W, this.H + 4);
    this.win.forEach(w => {
      if (w.id === 'screen') { screen(c, this.engine, this.screen.x, this.screen.y, this.screen.size); return; }
      c.save(); c.beginPath(); c.roundRect(w.x, w.y, w.w, w.h, 6); c.clip();
      c.fillStyle = INK.panel; c.fillRect(w.x, w.y, w.w, w.h);
      p.window(w.x, w.y, w.w, w.h); p.openAt = w.open || 1; p.labels = w.id !== 'computer';
      p.piece(this.root, w.x + w.w / 2 - w.cam.x * w.cam.z, w.y + w.h / 2 - w.cam.y * w.cam.z, w.cam.z, true);
      c.restore();
      c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2; c.beginPath(); c.roundRect(w.x, w.y, w.w, w.h, 6); c.stroke();
    });
    // the beams: this spot, seen closer
    this.beams.forEach(b => {
      const from = this.by[b[0]], to = this.by[b[2]], r = this.spot(from, b[1]), x0 = Math.max(from.x, r[0]), y0 = Math.max(from.y, r[1]), x1 = Math.min(from.x + from.w, r[0] + r[2]), y1 = Math.min(from.y + from.h, r[1] + r[3]);
      let q;
      if (b[3] === 'down') q = [x0, y1, x1, y1, to.x + to.w, to.y, to.x, to.y];
      else if (b[3] === 'up') q = [x0, y0, x1, y0, to.x + to.w, to.y + to.h, to.x, to.y + to.h];
      else q = [x1, y0, x1, y1, to.x, to.y + to.h, to.x, to.y];
      c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(q[2], q[3]); c.lineTo(q[4], q[5]); c.lineTo(q[6], q[7]); c.closePath();
      c.fillStyle = 'rgba(255,255,255,.2)'; c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(x0, y0, x1 - x0, y1 - y0);
    });
  };

  /* ---------- the magnifier ---------- */
  function Lens(canvas, engine) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.engine = engine; this.cam = null; this.path = null; this.onHere = null;
    this.fresh(); this.points = new Map(); this.listen();
  }
  const L = Lens.prototype;
  L.fresh = function () { this.root = this.engine.machine.root; this.painter = new Draw.Painter(this.ctx, this.engine.defs, this.engine.glow); this.painter.val = this.engine.machine.circuit.val; };
  L.layout = function (W, H, pad) {
    const dpr = Math.min(2, window.devicePixelRatio || 1); this.W = W; this.H = H; this.dpr = dpr; this.pad = pad || { t: 10, b: 10, l: 10, r: 10 };
    this.canvas.width = Math.round(W * dpr); this.canvas.height = Math.round(H * dpr); this.canvas.style.width = W + 'px'; this.canvas.style.height = H + 'px';
  };
  // the camera that shows a piece whole, clear of the panels at the edges
  L.camFor = function (path) {
    const r = area(this.root, path); let best = null;
    // there may be two clear areas: beside the card, or below it for long flat pieces
    [this.pad].concat(this.pad.below || []).forEach(p => {
      const w = this.W - p.l - p.r, h = this.H - p.t - p.b, long = p.narrow && r.w / r.h > 3.2 ? Math.min(2.1, 1.2 * h / w * r.w / r.h) : 1, z = Math.min(w / r.w * long, h / r.h) * (path === '' ? 1 : 0.94);     // on a phone, show the middle of a long flat piece
      if (h > 60 && (!best || z > best.z * 1.02)) best = { x: r.x + r.w / 2 - ((p.l - p.r) / 2) / z, y: r.y + r.h / 2 - ((p.t - p.b) / 2) / z, z };
    });
    return best;
  };
  L.jump = function (path) { this.cam = this.camFor(path); this.flight = null; this.aim = path; };
  L.fly = function (path, ms) {
    this.aim = path;
    const to = this.camFor(path), from = this.cam || this.camFor('');
    if (calm.matches) { this.cam = to; this.flight = null; this.rest = 1800; return; }
    const legs = [], span = c => ({ x0: c.x - this.W / 2 / c.z, x1: c.x + this.W / 2 / c.z, y0: c.y - this.H / 2 / c.z, y1: c.y + this.H / 2 / c.z });
    const a = span(from), b = span(to), inside = (p, q) => p.x0 >= q.x0 - 1e-6 && p.x1 <= q.x1 + 1e-6 && p.y0 >= q.y0 - 1e-6 && p.y1 <= q.y1 + 1e-6;
    if (inside(b, a) || inside(a, b)) legs.push([from, to]);
    else {           // go up until both are in sight, then down
      const x0 = Math.min(a.x0, b.x0), x1 = Math.max(a.x1, b.x1), y0 = Math.min(a.y0, b.y0), y1 = Math.max(a.y1, b.y1), z = Math.min(this.W / (x1 - x0), this.H / (y1 - y0));
      const mid = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z };
      legs.push([from, mid], [mid, to]);
    }
    const cost = l => Math.abs(Math.log(l[1].z / l[0].z)) + 0.35, total = legs.reduce((t, l) => t + cost(l), 0);
    this.flight = { legs, cost: legs.map(cost), total, t: 0, ms: ms || Math.min(2600, 420 + total * 330) };
  };
  L.dive = function (paths) { this.tour = paths.slice(); this.fly(this.tour.shift(), 1300); };
  L.tick = function (now) {
    const dt = Math.min(60, now - (this.now || now)); this.now = now;
    const f = this.flight;
    if (f) {
      f.t = Math.min(1, f.t + dt / f.ms);
      const e = f.t < 0.5 ? 2 * f.t * f.t : 1 - Math.pow(-2 * f.t + 2, 2) / 2;
      let at = e * f.total, i = 0; while (i < f.legs.length - 1 && at > f.cost[i]) at -= f.cost[i++];
      const u = Math.max(0, Math.min(1, at / f.cost[i])), a = f.legs[i][0], b = f.legs[i][1];
      this.cam = between(a, b, u);
      if (f.t >= 1) { this.flight = null; this.rest = 500; }
    } else if (this.tour) { this.rest -= dt; if (this.rest <= 0) { if (this.tour.length) this.fly(this.tour.shift(), 1500); else this.tour = null; } }
    this.draw();
  };
  function between(a, b, u) {
    const z = Math.exp(Math.log(a.z) + (Math.log(b.z) - Math.log(a.z)) * u);
    const f = Math.abs(Math.log(b.z / a.z)) < 0.02 ? 1 - u : (1 / z - 1 / b.z) / (1 / a.z - 1 / b.z);
    return { x: b.x + (a.x - b.x) * f, y: b.y + (a.y - b.y) * f, z };
  }
  L.draw = function () {
    const c = this.ctx, p = this.painter, k = this.cam; if (!k || !this.W) return;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.fillStyle = INK.panel; c.fillRect(0, 0, this.W, this.H);
    p.frame(this.W, this.H, this.dpr); p.hits = []; p.openAt = this.openAt || 1;
    p.piece(this.root, this.W / 2 - k.x * k.z, this.H / 2 - k.y * k.z, k.z, true);
    this.hits = p.hits; p.hits = null;
    // which piece are we in? the one we flew to, or after steering by hand the smallest that still fills the view
    let path = this.aim, inst;
    if (path === undefined) {
      const cx = this.W / 2, cy = this.H / 2; let here = null;
      const over = q => q && (q.w > this.W * 0.96 || q.h > this.H * 0.96), line = [];
      this.hits.forEach(q => { if (q.x > cx || q.y > cy || q.x + q.w < cx || q.y + q.h < cy) return; line[q.depth] = q; if (q.depth === 0 || (over(line[q.depth - 1]) && (q.w > this.W * 0.5 || q.h > this.H * 0.5))) here = q; });
      inst = here ? here.inst : this.root; path = pathOf(this.root, inst);
    } else inst = path ? this.root.at(path) : this.root;
    if (path !== this.path) { this.path = path; if (this.onHere) this.onHere(path, inst); }
  };
  /* The road from the root to a piece, by looking for it. Pieces know their own first wire. */
  function pathOf(root, inst) {
    if (inst === root) return '';
    const out = []; let at = root;
    outer: while (at !== inst) { for (let i = 0; i < at.c.kids.length; i++) { const k = at.kids && at.kids[i]; if (k && (k === inst || contains(k, inst))) { out.push(at.c.kids[i].part.id); at = k; continue outer; } } return ''; }
    return out.join('.');
  }
  function contains(a, b) { if (!a.kids) return false; for (const k of a.kids) if (k && (k === b || (k.base <= b.base && b.base <= k.base + k.c.total && contains(k, b)))) return true; return false; }
  L.out = function () { this.tour = null; const p = this.path ? this.path.split('.') : []; p.pop(); this.fly(p.join('.')); };
  L.tapAt = function (x, y) {
    const w = this.W - this.pad.l - this.pad.r, h = this.H - this.pad.t - this.pad.b;
    let best = null;
    (this.hits || []).forEach(q => { if (x < q.x - 6 || y < q.y - 6 || x > q.x + q.w + 6 || y > q.y + q.h + 6) return; if (q.inst === this.root || q.w > this.W * 0.8 && q.h > h * 0.5 || q.w > w * 0.9 && q.h > h * 0.9 || this.aim !== undefined && this.aim && q.inst === this.root.at(this.aim)) return; if (!best || q.depth < best.depth) best = q; });
    if (best) { this.tour = null; this.fly(pathOf(this.root, best.inst)); }
  };
  L.zoomBy = function (f, x, y) {
    this.flight = null; this.tour = null; this.aim = undefined; const k = this.cam, min = this.camFor('').z * 0.8, z = Math.max(min, Math.min(60000, k.z * f)); f = z / k.z;
    const px = k.x + (x - this.W / 2) / k.z, py = k.y + (y - this.H / 2) / k.z; k.z = z; k.x = px - (x - this.W / 2) / z; k.y = py - (y - this.H / 2) / z; this.keep();
  };
  L.keep = function () { const r = this.root.c.def, k = this.cam; k.x = Math.max(0, Math.min(r.w, k.x)); k.y = Math.max(0, Math.min(r.h, k.y)); };
  L.listen = function () {
    const cv = this.canvas, at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    let start = null, moved = false;
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); this.points.set(e.pointerId, at(e)); if (this.points.size === 1) { start = at(e); moved = false; } else moved = true; });
    cv.addEventListener('pointermove', e => {
      if (!this.points.has(e.pointerId)) return;
      const old = this.points.get(e.pointerId), p = at(e);
      if (this.points.size === 1) {
        if (!moved && Math.hypot(p[0] - start[0], p[1] - start[1]) < 7) return;
        if (!moved) { moved = true; this.flight = null; this.tour = null; this.aim = undefined; this.cam = Object.assign({}, this.cam); }
        this.cam.x -= (p[0] - old[0]) / this.cam.z; this.cam.y -= (p[1] - old[1]) / this.cam.z; this.keep();
      } else {
        const other = [...this.points].find(q => q[0] !== e.pointerId)[1], d0 = Math.hypot(old[0] - other[0], old[1] - other[1]), d1 = Math.hypot(p[0] - other[0], p[1] - other[1]);
        this.cam = Object.assign({}, this.cam); this.zoomBy(d1 / Math.max(10, d0), (p[0] + other[0]) / 2, (p[1] + other[1]) / 2);
        this.cam.x -= (p[0] - old[0]) / 2 / this.cam.z; this.cam.y -= (p[1] - old[1]) / 2 / this.cam.z;
      }
      this.points.set(e.pointerId, p);
    });
    const end = e => { if (!this.points.has(e.pointerId)) return; this.points.delete(e.pointerId); if (!moved && e.type === 'pointerup') this.tapAt(...at(e)); };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    cv.addEventListener('wheel', e => { e.preventDefault(); this.cam = Object.assign({}, this.cam); this.zoomBy(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0018)), ...at(e)); }, { passive: false });
    cv.addEventListener('keydown', e => {
      const s = 60 / this.cam.z, k = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
      if (k) { e.preventDefault(); this.flight = null; this.tour = null; this.aim = undefined; this.cam = Object.assign({}, this.cam); this.cam.x += k[0]; this.cam.y += k[1]; this.keep(); }
      if (e.key === '+' || e.key === '=') { this.cam = Object.assign({}, this.cam); this.zoomBy(1.4, this.W / 2, this.H / 2); } if (e.key === '-') { this.cam = Object.assign({}, this.cam); this.zoomBy(1 / 1.4, this.W / 2, this.H / 2); }
      if (e.key === 'Enter') this.tapAt(this.W / 2, this.H / 2); if (e.key === 'Backspace') this.out();
    });
  };

  window.Look = { Tower, Lens, screen, area, fit, DIGIT };
})();
