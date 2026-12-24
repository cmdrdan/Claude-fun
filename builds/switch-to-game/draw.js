/* draw.js: draws any piece of the machine at any size.

   Zoomed out, a piece is a printed box with its name. Zoomed in, the box opens and shows the
   parts and wires that blocks.js says are inside, each of which may open in turn, all the way
   down to the two switches in a NAND. Every colour of every wire comes from the live circuit. */
(function () {
  'use strict';
  const Blocks = window.Blocks, Sim = window.Sim;

  const INK = {
    panel: '#1d5b8a', nand: '#d2402a', on: '#ffd84a', off: '#12293d', white: '#ffffff', paper: '#f5f7f4', ink: '#12293d',
    tints: ['#1d5b8a', '#b4560f', '#14716a', '#5f6d1c', '#773d75', '#875317', '#2c6943', '#334e8d', '#8a3850', '#3b5f70'],
    leads: ['#e8452c', '#f4f4ef', '#4aa564', '#f08a1d', '#7fc4e8', '#c06bb0', '#101c28', '#c9d64a']
  };
  const FONT = '"Zen Kaku Gothic New", "Hiragino Sans", "Segoe UI", system-ui, sans-serif';
  const HEAD = '"Dela Gothic One", "Arial Black", "Zen Kaku Gothic New", sans-serif';

  const LEVELS = 9;
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, t) => { a = hex(a); b = hex(b); return 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',') + ')'; };
  const WIRE = [], LAMP = [];
  for (let i = 0; i < LEVELS; i++) { const t = i / (LEVELS - 1); WIRE.push(mix(INK.off, INK.on, Math.pow(t, 0.8))); LAMP.push(mix('#0f2436', INK.on, Math.pow(t, 0.7))); }
  WIRE[0] = 'rgba(8,22,36,.5)';
  const shadeCache = {};
  const shade = (c, t) => shadeCache[c + t] || (shadeCache[c + t] = t < 0 ? mix(c, '#071521', -t) : mix(c, '#ffffff', t));

  /* ---------- geometry of the wires on a panel ---------- */

  const RIB = 2.72;         // spacing of the wires in a ribbon, in processor units

  // A curve for a loose lead. Each end has a direction: an output is left downwards, an input is
  // entered from above, and a contact at the side is met from the side.
  function dirOf(r, pin) { return pin.dir || ((r.part ? pin.io === 'out' : pin.io === 'in') ? DOWN : UP); }
  const DOWN = [0, 1], UP = [0, -1];
  function lead(p0, d0, p1, d1) {
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dist = Math.hypot(dx, dy);
    let k = Math.max(26, Math.min(150, dist * 0.42));
    if (d0[1] === 1 && d1[1] === -1 && dy > 0) k = Math.max(20, Math.min(k, dy * 0.75 + Math.abs(dx) * 0.1));
    if (d0[0] && d1[0] === -d0[0] && dx * d0[0] > 0) k = Math.min(k, Math.abs(dx) * 0.6);
    const bow = d0[1] && (d0[1] === d1[1] || (d0[1] === 1 && dy < 0)) ? 0.18 : 0;
    return [p0[0], p0[1], p0[0] + dx * bow + d0[0] * k, p0[1] + d0[1] * k, p1[0] - dx * bow + d1[0] * k, p1[1] + d1[1] * k, p1[0], p1[1]];
  }

  function routed(defs, def, w, bits) {
    const f = Blocks.parseRef(w.from), n = bits, out = [];
    const start = [], end = [];
    for (let k = 0; k < n; k++) { start.push(Blocks.refAt(defs, def, w.from, k)); end.push(Blocks.refAt(defs, def, w.to, k)); }
    const mean = (a, i) => a.reduce((t, p) => t + p[i], 0) / a.length;
    const sx = mean(start, 0), sy = mean(start, 1), ex = mean(end, 0), ey = mean(end, 1);
    const via = w.via, segs = [];     // each segment: axis ('v' or 'h'), its fixed coordinate
    let axis = 'v', x = sx, y = sy;
    segs.push({ axis: 'v', at: sx, a: sy });
    const pts = [[sx, sy]];
    via.forEach((v, i) => { if (i % 2 === 0) { y = v; } else { x = v; } pts.push([x, y]); });
    if (w.end) { if (via.length % 2) throw new Error('side entry needs an x last: ' + w.to); pts.push([x, ey]); pts.push([ex, ey]); }
    else { pts.push([ex, y]); pts.push([ex, ey]); }
    const sp = w.sp || RIB;
    for (let k = 0; k < n; k++) {
      const c = ((n - 1) / 2 - k) * (n === 1 ? 0 : sp), m = pts.length, line = [];
      // the fixed coordinate of every segment, shifted sideways by this wire's place in the ribbon
      const fix = [];
      for (let i = 0; i + 1 < m; i++) {
        const a = pts[i], b = pts[i + 1], vertical = i % 2 === 0;
        if (vertical) fix.push(i === 0 ? start[k][0] : i === m - 2 ? end[k][0] : a[0] + (b[1] >= a[1] ? c : -c));
        else fix.push(i === m - 2 ? end[k][1] : a[1] + (b[0] >= a[0] ? -c : c));
      }
      line.push(start[k][0], start[k][1]);
      for (let i = 0; i + 1 < fix.length; i++) { const v = i % 2 === 0; line.push(v ? fix[i] : fix[i + 1], v ? fix[i + 1] : fix[i]); }
      line.push(end[k][0], end[k][1]);
      out.push(line);
    }
    return { lines: out, center: pts.flat() };
  }

  const geoCache = new WeakMap();
  function geometry(defs, def) {
    let g = geoCache.get(def);
    if (g) return g;
    g = { strokes: [], bands: [] };
    def.wires.forEach((w, wi) => {
      const t = Blocks.parseRef(w.to), bits = Blocks.bitsOf(defs, def, t).length;
      const add = (k, pts, curve) => { if (pts.length >= 4) g.strokes.push({ wire: wi, bit: k, pts: Float32Array.from(pts), curve: !!curve }); };
      if (w.columns) {
        for (let k = 0; k < bits; k++) { const p = Blocks.refAt(defs, def, w.to, k), x = p[0] + (w.jog || 0); add(k, w.jog ? [x, w.y0, x, w.y1 - 24, p[0], w.y1 - 24, p[0], w.y1] : [x, w.y0, x, w.y1]); }
      } else if (w.side) {
        for (let k = 0; k < bits; k++) { const a = Blocks.refAt(defs, def, w.from, k), b = Blocks.refAt(defs, def, w.to, k); add(k, [a[0], a[1], b[0], a[1], b[0], b[1]]); }
      } else if (w.pts) {
        if (w.pts.length) add(0, w.pts.flat());
      } else if (w.via) {
        const r = routed(defs, def, w, bits);
        const first = g.strokes.length;
        r.lines.forEach((l, k) => add(k, l));
        if (bits > 3) { g.bands.push({ wire: wi, bits, pts: Float32Array.from(r.center), width: bits * (w.sp || RIB), first }); for (let i = first; i < g.strokes.length; i++) g.strokes[i].banded = true; }
      } else {
        const f = Blocks.parseRef(w.from);
        for (let k = 0; k < bits; k++) {
          const a = Blocks.refAt(defs, def, w.from, k), b = Blocks.refAt(defs, def, w.to, k);
          const straight = !def.loose && bits === 1 && def.big;
          if (straight) add(k, [a[0], a[1], a[0], (a[1] + b[1]) / 2, b[0], (a[1] + b[1]) / 2, b[0], b[1]]);
          else { const c = lead(a, dirOf(f, Blocks.pinOf(defs, def, f)), b, dirOf(t, Blocks.pinOf(defs, def, t))); add(k, c, true); }
        }
      }
    });
    geoCache.set(def, g);
    return g;
  }

  /* ---------- the painter ---------- */

  /* glow: brightness of every wire of the circuit, 0 to 1. */
  function Painter(ctx, defs, glow) {
    this.ctx = ctx; this.defs = defs; this.glow = glow;
    this.W = 0; this.H = 0; this.dpr = 1;
    this.openAt = 1;       // smaller opens pieces sooner
    this.labels = true;
    this.hits = null;      // filled with what was drawn, when asked for
  }
  const P = Painter.prototype;
  P.frame = function (w, h, dpr) { this.W = w; this.H = h; this.dpr = dpr; this.x0 = 0; this.y0 = 0; };
  P.window = function (x, y, w, h) { this.x0 = x; this.y0 = y; this.W = x + w; this.H = y + h; };
  P.level = function (wire) { return Math.round(this.glow[wire] * (LEVELS - 1)); };
  P.text = function (str, x, y, size, color, align, font, base) {
    if (this.mute) return;
    const c = this.ctx;
    c.font = (font === HEAD ? '' : '700 ') + size + 'px ' + (font || FONT);
    c.fillStyle = color; c.textAlign = align || 'center'; c.textBaseline = base || 'middle';
    c.fillText(str, x, y);
  };
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  const OPEN = { strip: 560, small: 120 };
  P.openness = function (def, w) {
    if (def.big || def.id === 'memory') return 1;
    const at = (def.strip || def.id === 'switchboard' || def.id === 'zerotest' || def.id === 'control' || def.id === 'pick4' ? OPEN.strip : def.face === 'memblock' ? 760 : def.id === 'memrow' || def.id === 'buttonrow' ? 900 : def.id === 'nand' ? 150 : def.id === 'membit' || def.id === 'buttonbit' ? 90 : OPEN.small) * this.openAt;
    return smooth(at * 0.88, at * 1.12, w);
  };

  P.piece = function (inst, ox, oy, s, forceOpen, depth) {
    const def = inst.c.def, w = def.w * s, h = def.h * s;
    if (ox > this.W || oy > this.H || ox + w < this.x0 || oy + h < this.y0 || w < 0.4) return;
    depth = depth || 0;
    if (this.hits && w > 14) this.hits.push({ inst, x: ox, y: oy, w, h, s, depth });
    if (def.id === 'nand') { this.nand(inst, ox, oy, s); return; }
    if (this.glass && depth === 1 && !def.strip) { this.lid(inst, ox, oy, s, w, h, depth); return; }
    const t = forceOpen ? 1 : this.openness(def, w);
    if (t < 1) this.closed(inst, ox, oy, s, w, h);
    if (t > 0) {
      const c = this.ctx;
      if (t < 1) { c.save(); c.globalAlpha *= t; }
      this.open(inst, ox, oy, s, w, h, depth, forceOpen);
      if (t < 1) c.restore();
    }
  };

  /* On the wiring boards a piece has a lid of tinted glass: its name on top, its works below. */
  P.lid = function (inst, ox, oy, s, w, h, depth) {
    const def = inst.c.def, c = this.ctx, name = (inst.part && inst.part.label) || def.name, base = INK.tints[def.tint || 0];
    this.ground(def, ox, oy, w, h, false);
    c.save(); c.globalAlpha *= 0.4; this.mute = true; this.open(inst, ox, oy, s, w, h, depth, true); this.mute = false; c.restore();
    let words = name.split(' '); if (words.length > 2) words = [words.slice(0, -1).join(' '), words[words.length - 1]];
    const z = Math.min(h * 0.26, w / (Math.max(3.2, ...words.map(x => x.length)) * 0.68), 30);
    c.lineJoin = 'round';
    words.forEach((t, i) => { const y = oy + h / 2 + (i - (words.length - 1) / 2) * z * 1.05; c.font = '700 ' + z + 'px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeStyle = base; c.lineWidth = z * 0.42; c.strokeText(t, ox + w / 2, y); });
    words.forEach((t, i) => this.text(t, ox + w / 2, oy + h / 2 + (i - (words.length - 1) / 2) * z * 1.05, z, '#fff'));
  };

  P.ground = function (def, ox, oy, w, h, open) {
    const c = this.ctx, base = def.id === 'computer' ? INK.panel : INK.tints[def.tint || 0];
    const r = Math.min(10, Math.max(0, Math.min(w, h) * 0.05));
    c.fillStyle = open ? (def.tint ? shade(base, -0.12) : def.id === 'computer' ? INK.panel : shade(INK.panel, -0.1)) : base;
    if (w < 24) { c.fillRect(ox, oy, w, h); return; }
    c.beginPath(); c.roundRect(ox, oy, w, h, r); c.fill();
    if (w > 60 && def.id !== 'computer') { c.strokeStyle = open ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.35)'; c.lineWidth = Math.min(2, 0.6 + w / 600); c.stroke(); }
  };

  P.open = function (inst, ox, oy, s, w, h, depth, forced) {
    const def = inst.c.def, big = def.big || def.id === 'memory';
    if (!(big && forced) && !(this.mute && depth === 1)) this.ground(def, ox, oy, w, h, true);
    if (!def.over) this.wires(inst, ox, oy, s);
    const kids = inst.c.kids, over = def.over;
    for (let i = 0; i < kids.length; i++) {
      const p = kids[i].part, cd = kids[i].c.def, x = ox + p.x * s, y = oy + p.y * s, ks = s * p.s;
      if (x > this.W || y > this.H || x + cd.w * ks < this.x0 || y + cd.h * ks < this.y0) continue;
      this.piece(inst.kid(i), x, y, ks, false, depth + 1);
    }
    if (over) this.wires(inst, ox, oy, s);
    this.pins(inst, ox, oy, s, w);
    if (big && this.labels) for (let i = 0; i < kids.length; i++) {
      const p = kids[i].part, cd = kids[i].c.def;
      if (!p.label) continue;
      const x = ox + p.x * s, y = oy + p.y * s, cw = cd.w * s * p.s, size = Math.min(16, cw * 0.09);
      if (size < 6.5 || (this.openness(cd, cw) === 0 && !cd.big && cd.id !== 'memory')) continue;
      this.text(p.label, x + 2, y - size * 0.75, size, '#fff', 'left');
    }
  };

  /* Wires: gathered by brightness so that a whole panel takes only a few strokes. */
  P.wires = function (inst, ox, oy, s) {
    const def = inst.c.def, g = geometry(this.defs, def), c = this.ctx, nets = inst.c.wireNets;
    const ribbon = RIB * s, banded = ribbon * 1 < 0.9;
    const unit = def.big ? 5 : def.id === 'memory' ? 1.6 : def.over ? 9 : def.strip || def.w > 1500 ? 8 : 6;
    const lw = Math.max(0.55, Math.min(7, unit * s)), rw = Math.max(0.5, Math.min(5, ribbon * 0.62));
    const buckets = this.buckets || (this.buckets = Array.from({ length: LEVELS }, () => []));
    const x0 = this.x0, y0 = this.y0, W = this.W, H = this.H;
    if (banded) g.bands.forEach(b => {
      let sum = 0; const list = nets[b.wire];
      for (let k = 0; k < b.bits; k++) sum += this.glow[inst.net(list[k])];
      c.strokeStyle = WIRE[Math.min(LEVELS - 1, Math.round(sum / b.bits * (LEVELS - 1)))];
      c.lineWidth = Math.max(0.8, b.width * s * 0.9);
      c.beginPath(); const p = b.pts; c.moveTo(ox + p[0] * s, oy + p[1] * s); for (let i = 2; i < p.length; i += 2) c.lineTo(ox + p[i] * s, oy + p[i + 1] * s); c.stroke();
    });
    const all = g.strokes;
    for (let i = 0; i < all.length; i++) {
      const st = all[i];
      if (banded && st.banded) continue;
      // skip strokes that are wholly outside the window
      const p = st.pts; let a = 1e9, b = -1e9, d = 1e9, e = -1e9;
      for (let j = 0; j < p.length; j += 2) { if (p[j] < a) a = p[j]; if (p[j] > b) b = p[j]; if (p[j + 1] < d) d = p[j + 1]; if (p[j + 1] > e) e = p[j + 1]; }
      if (ox + b * s < x0 || ox + a * s > W || oy + e * s < y0 || oy + d * s > H) continue;
      buckets[this.level(inst.net(nets[st.wire][st.bit]))].push(st);
    }
    c.lineJoin = 'round'; c.lineCap = 'butt';
    for (let L = 0; L < LEVELS; L++) {
      const list = buckets[L];
      if (!list.length) continue;
      for (let pass = 0; pass < 2; pass++) {           // ribbons and single wires have different widths
        let any = false;
        c.beginPath();
        for (let i = 0; i < list.length; i++) {
          const st = list[i];
          if ((st.banded ? 1 : 0) !== pass) continue;
          any = true;
          const p = st.pts;
          c.moveTo(ox + p[0] * s, oy + p[1] * s);
          if (st.curve) c.bezierCurveTo(ox + p[2] * s, oy + p[3] * s, ox + p[4] * s, oy + p[5] * s, ox + p[6] * s, oy + p[7] * s);
          else for (let j = 2; j < p.length; j += 2) c.lineTo(ox + p[j] * s, oy + p[j + 1] * s);
        }
        if (any) { c.strokeStyle = WIRE[L]; c.lineWidth = pass ? rw : lw; c.stroke(); }
      }
      list.length = 0;
    }
  };

  P.pins = function (inst, ox, oy, s, w) {
    const def = inst.c.def, c = this.ctx;
    if (w < 90 || def.big || def.over || def.id === 'memory') return;
    const r = Math.max(1.2, Math.min(9, 9 * s));
    for (const name in def.pins) {
      const pin = def.pins[name], bits = pin.bits || 1, base = inst.c.ports[name];
      if (bits > 4 && pin.sp * s < 5) continue;
      for (let k = 0; k < bits; k++) {
        const p = Blocks.pinAt(pin, k), x = ox + p[0] * s, y = oy + p[1] * s;
        if (x < this.x0 - 20 || x > this.W + 20 || y < this.y0 - 20 || y > this.H + 20) continue;
        c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = LAMP[this.level(inst.ports[base + k])]; c.fill();
        c.lineWidth = Math.max(0.6, r * 0.28); c.strokeStyle = '#fff'; c.stroke();
        if (bits === 1 && w > 230 && def.w < 1500 && this.labels) this.text(niceName(def, name), x + r * 1.8, y + (pin.y <= 0 ? r * 1.9 : -r * 1.9), Math.min(15, 26 * s), '#fff', 'left');
      }
    }
  };
  const NICE = { c: 'carry in' };
  function niceName(def, name) { return NICE[name] || (name === 'out' ? '' : name); }

  /* ---------- pieces with their lid on ---------- */
  P.number = function (wires) { let n = 0; for (let i = wires.length - 1; i >= 0; i--) n = n * 2 + (this.val ? this.val[wires[i]] : this.glow[wires[i]] > 0.5 ? 1 : 0); return n; };
  P.lampRow = function (wires, x, y, w, h) {
    const c = this.ctx, n = wires.length, p = w / n, r = Math.min(p * 0.36, h * 0.45);
    for (let i = 0; i < n; i++) {
      const cx = x + p * (n - 1 - i + 0.5);
      c.fillStyle = LAMP[this.level(wires[i])];
      if (r < 1.6) c.fillRect(cx - p * 0.38, y, p * 0.76, Math.max(1, h)); else { c.beginPath(); c.arc(cx, y + h / 2, r, 0, 7); c.fill(); if (r > 4) { c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1; c.stroke(); } }
    }
  };
  P.closed = function (inst, ox, oy, s, w, h) {
    const def = inst.c.def, c = this.ctx, part = inst.part;
    if (def.face === 'memblock') { this.block(inst, ox, oy, s, w, h); return; }
    if (def.face === 'memrow') { this.ground(def, ox, oy, w, h, false); this.cells(inst, ox, oy, s); return; }
    if (def.face === 'cell' || def.face === 'button') { this.cellFace(inst, ox, oy, s, w, h); return; }
    this.ground(def, ox, oy, w, h, false);
    if (w < 16) {
      // too small for words: one lamp for what comes out
      const out = def.pins.out || def.pins.sum; if (out && w > 4) { c.fillStyle = LAMP[this.level(inst.ports[inst.c.ports[def.pins.out ? 'out' : 'sum']])]; c.fillRect(ox + w * 0.3, oy + h * 0.62, w * 0.4, h * 0.22); }
      return;
    }
    const name = (part && part.label) || def.name, outName = def.pins.out ? 'out' : def.pins.sum ? 'sum' : def.pins.zero ? 'zero' : null;
    if (def.strip || def.face === 'number' || def.face === 'adder') {
      const big = Math.min(h * 0.3, w * 0.1, 26), pad = w * 0.04;
      if (big > 6) {
        this.text(name, ox + pad, oy + h * 0.27, Math.min(big, w / (name.length * 0.56 + 5)), '#fff', 'left');
        this.text(String(this.number(inst.pin(outName))), ox + w - pad, oy + h * 0.27, big, INK.on, 'right');
      }
      this.lampRow(inst.pin(outName), ox + pad, oy + h * 0.55, w - 2 * pad, h * 0.3);
      return;
    }
    let title = name, size = Math.min(h * 0.3, w / Math.max(3.4, name.length * 0.62), 30);
    if (size < 7 && def.name.length < name.length) { title = def.name; size = Math.min(h * 0.3, w / Math.max(3.4, title.length * 0.62), 30); }
    if (size > 5) {
      const words = title.split(' ');
      if (words.length > 1 && w < 260) { const z = Math.min(h * 0.24, w / (Math.max(...words.map(x => x.length)) * 0.66)); words.forEach((t, i) => this.text(t, ox + w / 2, oy + h / 2 + (i - (words.length - 1) / 2) * z * 1.05, z, '#fff')); }
      else this.text(title, ox + w / 2, oy + h / 2, size, '#fff');
    }
    if (w > 30) this.chipPins(inst, ox, oy, s, w);
  };
  P.chipPins = function (inst, ox, oy, s, w) {
    const def = inst.c.def, c = this.ctx;
    if (def.gap === undefined) { const q = Object.values(def.pins).filter(p => (p.bits || 1) === 1); def.gap = q.reduce((g, a, i) => q.slice(i + 1).reduce((g, b) => Math.min(g, Math.hypot(a.x - b.x, a.y - b.y)), g), 1e6); }
    const r = Math.max(1.1, Math.min(5, w * 0.045, def.gap * s * 0.42));
    for (const name in def.pins) { const pin = def.pins[name]; if ((pin.bits || 1) > 1) continue; c.beginPath(); c.arc(ox + pin.x * s, oy + pin.y * s, r, 0, 7); c.fillStyle = LAMP[this.level(inst.ports[inst.c.ports[name]])]; c.fill(); c.lineWidth = Math.max(0.5, r * 0.3); c.strokeStyle = '#fff'; c.stroke(); }
  };

  // sixteen rows of memory as sixteen rows of lamps
  P.block = function (inst, ox, oy, s, w, h) {
    const def = inst.c.def, c = this.ctx;
    this.ground(def, ox, oy, w, h, false);
    const x0 = ox + (def.L + def.HEAD) * s, y0 = oy + def.T * s, p = def.BIT * s, cells = this.cellsOf(inst);
    c.fillStyle = '#0f2436'; c.fillRect(x0, y0, 16 * p, 16 * p);
    const buckets = this.cellBuckets || (this.cellBuckets = Array.from({ length: LEVELS }, () => []));
    for (let i = 0; i < 256; i++) { const L = this.level(cells[i]); if (L) buckets[L].push(i); }
    const g = p > 4 ? p * 0.1 : 0;
    for (let L = 1; L < LEVELS; L++) { const b = buckets[L]; if (!b.length) continue; c.fillStyle = LAMP[L]; c.beginPath(); for (let k = 0; k < b.length; k++) { const i = b[k]; c.rect(x0 + (15 - (i & 15)) * p + g, y0 + (i >> 4) * p + g, p - 2 * g, p - 2 * g); } c.fill(); b.length = 0; }
  };
  const cellCache = new WeakMap();
  P.cellsOf = function (block) {
    let a = cellCache.get(block);
    if (a) return a;
    a = new Int32Array(256);
    for (let r = 0; r < 16; r++) { const row = block.at('r' + r); for (let i = 0; i < 16; i++) a[r * 16 + i] = row.c.id === 'memrow' ? row.at('b' + i + '.cell').pin('out')[0] : row.at('b' + i).pin('value')[0]; }
    cellCache.set(block, a);
    return a;
  };
  P.cells = function (inst, ox, oy, s) {
    const kids = inst.c.kids;
    for (let i = 0; i < kids.length; i++) if (kids[i].part.id[0] === 'b') this.cellFace(inst.kid(i), ox + kids[i].part.x * s, oy, s, 440 * s, 440 * s);
  };
  P.cellFace = function (inst, ox, oy, s, w, h) {
    const c = this.ctx, wire = inst.c.id === 'membit' ? inst.at('cell').pin('out')[0] : inst.pin('value')[0], L = this.level(wire);
    if (ox > this.W || ox + w < this.x0) return;
    c.fillStyle = INK.tints[7]; c.fillRect(ox + w * 0.02, oy + h * 0.02, w * 0.96, h * 0.96);
    c.fillStyle = LAMP[L]; c.beginPath(); c.roundRect(ox + w * 0.16, oy + h * 0.2, w * 0.68, h * 0.68, w * 0.12); c.fill();
  };

  /* ---------- the NAND ---------- */
  function nandBody(c, ox, oy, s) {
    c.beginPath(); c.moveTo(ox + 6 * s, oy + 9 * s); c.lineTo(ox + 94 * s, oy + 9 * s); c.lineTo(ox + 94 * s, oy + 34 * s);
    c.bezierCurveTo(ox + 94 * s, oy + 60 * s, ox + 74 * s, oy + 72 * s, ox + 50 * s, oy + 72 * s);
    c.bezierCurveTo(ox + 26 * s, oy + 72 * s, ox + 6 * s, oy + 60 * s, ox + 6 * s, oy + 34 * s); c.closePath();
  }
  P.nand = function (inst, ox, oy, s) {
    const c = this.ctx, w = 100 * s, la = this.level(inst.ports[0]), lb = this.level(inst.ports[1]), lo = this.level(inst.ports[2]);
    if (w < 7) { c.fillStyle = INK.nand; c.fillRect(ox, oy, w, 80 * s); if (w > 3) { c.fillStyle = LAMP[lo]; c.fillRect(ox + w * 0.3, oy + 50 * s, w * 0.4, 30 * s); } return; }
    const t = this.glass ? 0 : this.openness(inst.c.def, w), lw = Math.max(0.7, Math.min(8, 6 * s));
    c.lineCap = 'butt'; c.lineWidth = lw;
    c.strokeStyle = WIRE[la]; c.beginPath(); c.moveTo(ox + 22 * s, oy); c.lineTo(ox + 22 * s, oy + 10 * s); c.stroke();
    c.strokeStyle = WIRE[lb]; c.beginPath(); c.moveTo(ox + 78 * s, oy); c.lineTo(ox + 78 * s, oy + 10 * s); c.stroke();
    c.strokeStyle = WIRE[lo]; c.beginPath(); c.moveTo(ox + 50 * s, oy + 78 * s); c.lineTo(ox + 50 * s, oy + 88 * s); c.stroke();
    if (t < 1) {
      nandBody(c, ox, oy, s); c.fillStyle = INK.nand; c.fill();
      c.lineWidth = Math.max(0.5, Math.min(3, 2 * s)); c.strokeStyle = 'rgba(255,255,255,.75)'; if (w > 20) c.stroke();
      c.beginPath(); c.arc(ox + 50 * s, oy + 77 * s, 5.5 * s, 0, 7); c.fillStyle = LAMP[lo]; c.fill(); if (w > 20) c.stroke();
      if (w > 34) this.text('NAND', ox + 50 * s, oy + 38 * s, Math.min(24 * s, 30), '#fff');
    }
    if (t > 0) {
      c.save(); c.globalAlpha *= t;
      this.inside(inst, ox, oy, s);
      c.restore();
    }
  };
  const INS = { x: 2, y: 9, s: 96 / 560 };
  P.inside = function (inst, ox, oy, s) {
    const c = this.ctx, k = INS.s * s, x = ox + INS.x * s, y = oy + INS.y * s, S = Blocks.SWITCHES.nand;
    c.fillStyle = shade(INK.nand, -0.25); c.beginPath(); c.roundRect(x, y, S.w * k, S.h * k, 3 * s); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = Math.max(0.7, 0.8 * s); c.stroke();
    // leads from the gate's own legs to the pins inside
    [[22, 175, 0], [78, 335, 1]].forEach(l => { c.strokeStyle = WIRE[this.level(inst.ports[l[2]])]; c.lineWidth = Math.max(0.7, 9 * k); const px = x + l[1] * k, qx = ox + l[0] * s; c.beginPath(); c.moveTo(qx, oy); c.lineTo(qx, oy + 4 * s); c.lineTo(px, oy + 4 * s); c.lineTo(px, y); c.stroke(); });
    c.strokeStyle = WIRE[this.level(inst.ports[2])]; c.beginPath(); c.moveTo(x + 470 * k, y + S.h * k); c.lineTo(x + 470 * k, oy + 85 * s); c.lineTo(ox + 50 * s, oy + 85 * s); c.lineTo(ox + 50 * s, oy + 88 * s); c.stroke();
    this.switches(S, S.wires, { a: this.glow[inst.ports[0]], b: this.glow[inst.ports[1]] }, x, y, k);
  };

  /* A panel of switches. inputs: brightness of each input pin. */
  P.switches = function (panel, wires, inputs, x, y, k, o) {
    o = o || {};
    const c = this.ctx, terms = switchTerms(panel), on = {};
    for (const p in inputs) on[p] = inputs[p] > 0.5;
    const r = Sim.settleSwitches(terms.names, terms.parts, wires, on);
    const at = t => [x + terms.at[t][0] * k, y + terms.at[t][1] * k];
    const lw = Math.max(0.7, 9 * k);
    c.lineCap = 'round'; c.lineJoin = 'round';
    if (!o.noWires) wires.forEach(w => {
      const a = at(w[0]), b = at(w[1]);
      c.strokeStyle = WIRE[r.state[w[0]] ? LEVELS - 1 : 0]; c.lineWidth = lw;
      c.beginPath(); c.moveTo(a[0], a[1]);
      if (Math.abs(a[0] - b[0]) < 1 || Math.abs(a[1] - b[1]) < 1) c.lineTo(b[0], b[1]);
      else if (w[0] === 's2.two' || w[0] === 'plus.end') { c.lineTo(b[0], a[1]); c.lineTo(b[0], b[1]); } else { c.lineTo(a[0], b[1]); c.lineTo(b[0], b[1]); }
      c.stroke();
    });
    panel.parts.forEach(p => {
      const X = x + p.x * k, Y = y + p.y * k;
      if (p.type === 'switch') {
        const lit = r.state[p.id + '.control'], ctl = at(p.id + '.control'), a = at(p.id + '.one'), b = at(p.id + '.two');
        const g = inputs[p.id === 's2' ? 'b' : 'a'], close = o.arms ? o.arms[p.id] : g === undefined ? lit : lit ? Math.max(g, 0.5) : Math.min(g, 0.5);
        c.fillStyle = 'rgba(255,255,255,.14)'; c.beginPath(); c.roundRect(X, Y, p.w * k, p.h * k, 10 * k); c.fill();
        c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = Math.max(0.6, 2.5 * k); c.stroke();
        // the plate that the control wire works
        c.strokeStyle = WIRE[lit ? LEVELS - 1 : 0]; c.lineWidth = lw;
        const V = p.upright;
        if (V) { const px = X + 40 * k; c.beginPath(); c.moveTo(ctl[0], ctl[1]); c.lineTo(px, Y + 30 * k); c.stroke(); c.lineWidth = lw * 1.8; c.beginPath(); c.moveTo(px, Y + 30 * k); c.lineTo(px, Y + 100 * k); c.stroke(); }
        else { c.beginPath(); c.moveTo(ctl[0], ctl[1]); c.lineTo(ctl[0], Y + 26 * k); c.stroke(); c.lineWidth = lw * 1.8; c.beginPath(); c.moveTo(X + 28 * k, Y + 28 * k); c.lineTo(X + (p.w - 28) * k, Y + 28 * k); c.stroke(); }
        // the contact arm: open it tilts away, closed it touches
        const sa = r.state[p.id + '.one'], sb = r.state[p.id + '.two'];
        c.lineWidth = lw;
        const ax = V ? a[0] - 40 * k : a[0] + 24 * k, ay = a[1], bx = V ? b[0] - 40 * k : b[0] - 24 * k, by = b[1];
        c.strokeStyle = WIRE[sa ? LEVELS - 1 : 0]; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(ax, ay); c.stroke(); c.strokeStyle = WIRE[sb ? LEVELS - 1 : 0]; c.beginPath(); c.moveTo(b[0], b[1]); c.lineTo(bx, by); c.stroke();
        const lift = (1 - close) * 26 * k;
        c.strokeStyle = '#fff'; c.lineWidth = lw * 1.15;
        c.beginPath(); c.moveTo(ax, ay); if (V) c.lineTo(bx + lift, by - 4 * k); else c.lineTo(bx - lift * 0.2, by - lift); c.stroke();
        [[ax, ay, sa], [bx, by, sb]].forEach(q => { c.beginPath(); c.arc(q[0], q[1], 7 * k, 0, 7); c.fillStyle = LAMP[q[2] ? LEVELS - 1 : 0]; c.fill(); c.lineWidth = Math.max(0.5, 2.5 * k); c.strokeStyle = '#fff'; c.stroke(); });
      } else if (p.type === 'plus' || p.type === 'minus') {
        const e = at(p.id + '.end');
        c.strokeStyle = p.type === 'plus' ? WIRE[LEVELS - 1] : WIRE[0]; c.lineWidth = lw; c.beginPath(); c.moveTo(X, Y); c.lineTo(e[0], e[1]); c.stroke();
        c.beginPath(); c.arc(X, Y, 20 * k, 0, 7); c.fillStyle = p.type === 'plus' ? INK.on : INK.off; c.fill(); c.lineWidth = Math.max(0.6, 3 * k); c.strokeStyle = '#fff'; c.stroke();
        c.strokeStyle = p.type === 'plus' ? INK.ink : '#fff'; c.lineWidth = Math.max(0.8, 5 * k); c.beginPath(); c.moveTo(X - 10 * k, Y); c.lineTo(X + 10 * k, Y); if (p.type === 'plus') { c.moveTo(X, Y - 10 * k); c.lineTo(X, Y + 10 * k); } c.stroke();
      } else if (p.type === 'weak') {
        const e = at(p.id + '.end'), lit = r.state[p.id + '.end'];
        c.lineWidth = lw * 0.8; c.strokeStyle = WIRE[LEVELS - 1]; c.beginPath(); c.moveTo(X, Y); c.lineTo(X, Y + 26 * k);
        // a zigzag: a thin, weak path
        for (let i = 0; i < 6; i++) c.lineTo(X + (i % 2 ? -11 : 11) * k, Y + (32 + i * 9) * k);
        c.lineTo(X, Y + 86 * k); c.stroke(); c.strokeStyle = WIRE[lit ? LEVELS - 1 : 0]; c.lineWidth = lw; c.beginPath(); c.moveTo(X, Y + 86 * k); c.lineTo(e[0], e[1]); c.stroke();
        c.beginPath(); c.arc(X, Y, 20 * k, 0, 7); c.fillStyle = INK.on; c.fill(); c.lineWidth = Math.max(0.6, 3 * k); c.strokeStyle = '#fff'; c.stroke();
        c.strokeStyle = INK.ink; c.lineWidth = Math.max(0.8, 5 * k); c.beginPath(); c.moveTo(X - 10 * k, Y); c.lineTo(X + 10 * k, Y); c.moveTo(X, Y - 10 * k); c.lineTo(X, Y + 10 * k); c.stroke();
      }
    });
    return r;
  };
  function switchTerms(panel) {
    if (panel.terms) return panel.terms;
    const names = [], at = {}, parts = [], dir = {};
    for (const p in panel.pins) { names.push(p); at[p] = [panel.pins[p].x, panel.pins[p].y]; dir[p] = panel.pins[p].io === 'in' ? DOWN : UP; }
    panel.parts.forEach(p => { const q = { type: p.type }; for (const t in p.terms) { const n = p.id + '.' + t; names.push(n); at[n] = [p.x + p.terms[t][0], p.y + p.terms[t][1]]; q[t] = n; dir[n] = (p.dirs && p.dirs[t]) || (t === 'control' ? UP : DOWN); } parts.push(q); });
    return panel.terms = { names, at, parts, dir };
  }

  /* Where a piece sits in the root panel: {x, y, s, inst}. */
  function placeOf(root, path) {
    let inst = root, x = 0, y = 0, s = 1;
    if (path) path.split('.').forEach(p => { const k = inst.c.kids[inst.c.kidById[p]].part; x += k.x * s; y += k.y * s; s *= k.s; inst = inst.at(p); });
    return { x, y, s, inst, w: inst.c.def.w * s, h: inst.c.def.h * s };
  }

  window.Draw = { Painter, INK, WIRE, LAMP, LEVELS, FONT, HEAD, geometry, lead, dirOf, UP, DOWN, placeOf, switchTerms, shade, mix, smooth };
})();
