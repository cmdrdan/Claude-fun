/* bench.js: the board where the reader wires things.

   Drag from any terminal to another. The wire jumps to the nearest terminal it could join, and
   the circuit runs as if it were already connected, so the lamps answer before you let go.
   Tapping one terminal and then another does the same. So does Enter on the keyboard. */
(function () {
  'use strict';
  const { Sim, Blocks, Challenges, Draw } = window;
  const { INK, WIRE, LAMP, LEVELS, FONT } = Draw;
  const calm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const COLORS = ['#e8452c', '#58b36f', '#7cc6ea', '#f0912a', '#d07fc0', '#e9ece6', '#9a7bd0', '#b9c94a'];

  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }

  function Bench(host, o) {
    this.o = o; this.ch = o.ch; this.host = host;
    this.wires = (o.wires || this.ch.given || []).map(w => w.slice());
    this.past = []; this.future = [];
    this.switchy = this.ch.kind === 'switches';
    this.panel = this.switchy ? Blocks.SWITCHES[this.ch.panel] : o.defs[this.ch.panel];
    this.inputs = {}; for (const p in this.panel.pins) if (this.panel.pins[p].io === 'in') this.inputs[p] = 0;
    (this.ch.numbers || []).forEach(n => n.pins.forEach((p, i) => { this.inputs[p] = n.start >> i & 1; }));
    this.drag = null; this.pick = null; this.hot = null; this.chosen = null; this.flash = 0; this.time = 0; this.lastWave = 0;
    this.arms = {}; this.queue = []; this.sent = {}; this.auto = false; this.autoAt = 0;
    this.build(); this.setup(); this.apply(this.wires, true); this.layout();
    this.report();
  }
  const B = Bench.prototype;

  /* ---------- the circuit on the board ---------- */
  B.terminals = function () {
    const list = [], ch = this.ch, P = this.panel;
    if (this.switchy) {
      const t = Draw.switchTerms(P), fixed = (P.fixedWires || []).flat();
      t.names.forEach(n => { if (fixed.includes(n) && P.pins[n] && P.pins[n].io === 'out') return; list.push({ ref: n, x: t.at[n][0], y: t.at[n][1], dir: t.dir[n], kind: P.pins[n] ? P.pins[n].io === 'in' ? 'source' : 'sink' : 'joint', bits: 1 }); });
      return list;
    }
    const fixedIn = new Set(P.wires.filter(w => w.fixed).map(w => w.to));
    const push = (ref, pin, part) => {
      if (fixedIn.has(ref)) return;
      if (ch.only && !ch.only.test(ref)) return;
      const r = Blocks.parseRef(ref), at = Blocks.refAt(this.o.defs, P, ref, 0), bits = pin.bits || 1;
      let x = at[0], y = at[1];
      if (bits > 1) { const last = Blocks.refAt(this.o.defs, P, ref, bits - 1); x = (x + last[0]) / 2; y = (y + last[1]) / 2; }
      const out = part ? pin.io === 'out' : pin.io === 'in';
      if (ch.momentary && !part && ch.momentary.includes(ref)) return;
      list.push({ ref, x, y, dir: Draw.dirOf(r, pin), kind: out ? 'source' : 'sink', bits });
    };
    for (const p in P.pins) push(p, P.pins[p], null);
    P.parts.forEach(part => { const d = this.o.defs[part.def]; for (const p in d.pins) push(part.id + '.' + p, d.pins[p], part); });
    return list;
  };
  B.build = function () { this.terms = this.terminals(); this.byRef = {}; this.terms.forEach(t => { this.byRef[t.ref] = t; }); };

  B.setup = function () {
    const h = this.host; h.innerHTML = ''; h.classList.add('bench');
    if (this.ch.numbers) {
      const row = el('div', 'bench-numbers');
      this.ch.numbers.forEach(n => {
        const box = el('div', 'stepper'), v = el('output', '', '');
        const less = el('button', '', '−'), more = el('button', '', '+');
        less.setAttribute('aria-label', 'make ' + n.label + ' smaller'); more.setAttribute('aria-label', 'make ' + n.label + ' bigger');
        const show = () => { v.textContent = this.numberOf(n.pins); };
        const step = d => { const x = this.numberOf(n.pins) + d; if (x < 0 || x > 15) return; n.pins.forEach((p, i) => this.setInput(p, x >> i & 1)); show(); };
        less.onclick = () => step(-1); more.onclick = () => step(1);
        box.append(el('b', '', n.label), less, v, more); n.show = show; show(); row.append(box);
      });
      this.answer = el('div', 'bench-answer'); row.append(this.answer); h.append(row);
    }
    this.stage = el('div', 'bench-stage'); this.canvas = el('canvas'); this.over = el('div', 'bench-over');
    this.stage.append(this.canvas, this.over); h.append(this.stage);
    this.ctx = this.canvas.getContext('2d');
    this.said = el('p', 'bench-said'); this.said.setAttribute('aria-live', 'polite'); h.append(this.said);

    this.cut = el('button', 'bench-cut', 'Remove'); this.cut.hidden = true; this.cut.onclick = () => { const w = this.chosen; this.chosen = null; this.cut.hidden = true; if (w) this.change(this.wires.filter(x => x !== w)); };
    this.over.append(this.cut);
    this.terms.forEach(t => {
      const b = el('button', 'term'); b.type = 'button'; t.el = b;
      b.setAttribute('aria-label', this.nameOf(t.ref)); b.title = this.nameOf(t.ref);
      b.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); this.byHand = true; b.focus({ preventScroll: true }); this.byHand = false; this.grab(this.nearest(e, 60) || t, e); });
      b.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.tap(t); }
        if (e.key === 'Escape') { this.pick = null; this.say(''); }
        const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (way) {      // to the nearest terminal that way
          e.preventDefault(); const mid = x => { const r = x.el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, here = mid(t); let best = null, far = Infinity;
          this.terms.forEach(x => { if (x === t) return; const m = mid(x), dx = m[0] - here[0], dy = m[1] - here[1], along = dx * way[0] + dy * way[1], off = Math.abs(dx * way[1]) + Math.abs(dy * way[0]); if (along < 4 || off > along * 3) return; const d = along + off * 1.5; if (d < far) { far = d; best = x; } });
          if (best) best.el.focus();
        }
        if (e.key === 'Delete' || e.key === 'Backspace') { const left = this.wires.filter(w => w[0] !== t.ref && w[1] !== t.ref); if (left.length < this.wires.length) this.change(left); }
      });
      b.addEventListener('focus', () => { if (this.told || this.byHand || this.pick || !b.matches(':focus-visible')) return; this.told = true; this.say('Arrow keys go from terminal to terminal. Enter picks up a wire, and Enter again puts it down.'); });
      this.over.append(b);
    });
    this.keys = {};
    this.ch.inputs.forEach(p => {
      const b = el('button', 'key'); b.type = 'button';
      const label = (this.ch.labels && this.ch.labels[p]) || p;
      if ((this.ch.momentary || []).includes(p)) {
        b.setAttribute('aria-label', label);
        const down = () => this.setInput(p, 1), up = () => { if (this.inputs[p]) this.setInput(p, 0); };
        b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); down(); }); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
        b.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); down(); } }); b.addEventListener('keyup', e => { if (e.key === 'Enter' || e.key === ' ') up(); }); b.addEventListener('blur', up);
      } else {
        b.setAttribute('role', 'switch'); b.setAttribute('aria-label', label);
        b.onclick = () => this.setInput(p, this.inputs[p] ? 0 : 1);
      }
      this.keys[p] = b; this.over.append(b);
    });
    this.stage.addEventListener('pointerdown', e => { if (e.target !== this.canvas && e.target !== this.over) return; this.poke(e); });
    this.move = e => this.follow(e); this.up = e => this.drop(e);
    this.onResize = () => this.layout();
    this.watch = window.ResizeObserver ? new ResizeObserver(this.onResize) : null;
    if (this.watch) this.watch.observe(h); window.addEventListener('resize', this.onResize);
    this.ctx2 = null;
  };
  B.destroy = function () { this.dead = true; if (this.watch) this.watch.disconnect(); window.removeEventListener('resize', this.onResize); window.removeEventListener('pointermove', this.move); window.removeEventListener('pointerup', this.up); window.removeEventListener('pointercancel', this.up); };

  const ORD = ['left', 'right'];
  B.nameOf = function (ref) {
    const [part, pin] = ref.includes('.') ? ref.split('.') : [null, ref], ch = this.ch;
    if (!part) { const p = this.panel.pins[pin], label = (ch.labels && ch.labels[pin]) || (pin === 'out' ? '' : pin); return p.io === 'in' ? label + ' button' : (label ? label + ' ' : '') + 'lamp'; }
    const p = this.panel.parts.find(x => x.id === part), type = p.type || p.def;
    if (type === 'plus') return 'the + end'; if (type === 'minus') return 'the − end'; if (type === 'weak') return 'the weak link and lamp';
    const same = this.panel.parts.filter(x => (x.type || x.def) === type).sort((a, b) => a.y - b.y || a.x - b.x), i = same.indexOf(p);
    const word = type === 'switch' ? 'switch' : (this.o.defs[type].name);
    const which = same.length === 1 ? '' : same.length === 2 && Math.abs(same[0].y - same[1].y) < 60 ? ORD[i] + ' ' : ['first ', 'second ', 'third ', 'fourth ', 'fifth '][i] || '';
    const end = { out: 'output', a: 'input a', b: 'input b', c: 'carry in', control: 'control', one: 'left contact', two: 'right contact', data: 'data', write: 'write', carry: 'carry', sum: 'sum', in: 'input', pick: 'pick' }[pin] || pin;
    return which + word + ', ' + end;
  };
  B.numberOf = function (pins) { return pins.reduce((n, p, i) => n + (this.inputs[p] << i), 0); };

  B.setInput = function (p, v) {
    this.inputs[p] = v;
    if (this.keys[p]) this.keys[p].setAttribute('aria-checked', v ? 'true' : 'false');
    if ((this.ch.momentary || []).includes(p)) this.queue.push([p, v]);        // a press waits until the last one has worked its way through
    else if (!this.switchy) this.send(p, v);
    if (this.o.onInput) this.o.onInput(this.inputs);
    (this.ch.numbers || []).forEach(n => n.show && n.show());
  };
  B.send = function (p, v) { this.sent[p] = v; this.live.b.inputs[p].forEach((w, i) => this.live.c.set(w, v >> i & 1)); };
  B.setInputs = function (set) { for (const p in set) this.setInput(p, set[p]); };

  /* Put a set of wires on the live circuit, keeping whatever it remembers. */
  B.apply = function (wires, first) {
    this.shown = wires;
    if (this.switchy) return;
    const defs = Challenges.panelWith(this.o.defs, this.ch, wires), b = Blocks.build(defs, this.ch.panel, { keepAll: true }), c = new Sim.Circuit(b.inA, b.inB), old = this.live;
    for (const p in b.inputs) b.inputs[p].forEach((w, i) => { c.val[w] = (this.sent[p] === undefined ? this.inputs[p] : this.sent[p]) >> i & 1; });
    if (old && old.b.order.length === b.order.length) { b.order.forEach((w, i) => { c.val[w] = old.c.val[old.b.order[i]] ^ old.c.mark[old.b.order[i]]; }); c.recheck(); }
    else c.powerOn(b.order);
    const glow = new Float32Array(b.inA.length);
    if (old) { b.order.forEach((w, i) => { glow[w] = old.glow[old.b.order[i]]; }); } else glow.set(c.val);
    glow[1] = 1; for (const p in b.inputs) b.inputs[p].forEach(w => { glow[w] = c.val[w]; });
    this.live = { b, c, glow, defs, root: b.root };
    this.painter = new Draw.Painter(this.ctx, defs, glow); this.painter.glass = true;
  };

  /* ---------- joining things ---------- */
  B.netOf = function (wires) {
    const up = {}, find = t => { if (up[t] === undefined) up[t] = t; while (up[t] !== t) t = up[t]; return t; };
    const fixed = this.switchy ? this.panel.fixedWires || [] : this.panel.wires.filter(w => w.fixed).map(w => [w.from, w.to]);
    wires.concat(fixed).forEach(w => { up[find(w[0])] = find(w[1]); });
    return find;
  };
  B.drivers = function (find) { const d = {}; this.terms.forEach(t => { if (t.kind === 'source') { const r = find(t.ref); (d[r] = d[r] || []).push(t.ref); } }); return d; };
  /* Can a wire join a and b? Gives the new list of wires, or a reason why not. */
  B.join = function (a, b, wires) {
    if (a === b) return { no: '' };
    const A = this.byRef[a], Bt = this.byRef[b];
    if (A.bits !== Bt.bits) return { no: 'Those two do not carry the same number of wires.' };
    const find = this.netOf(wires);
    if (find(a) === find(b)) return { no: 'Those two are already joined.' };
    if (!this.switchy) {
      const d = this.drivers(find), both = d[find(a)] && d[find(b)];
      if (both) {
        // an input can listen to only one output, so a new wire takes the old one's place
        for (const t of [Bt, A]) {
          if (t.kind !== 'sink') continue;
          const left = wires.filter(w => w[0] !== t.ref && w[1] !== t.ref), f2 = this.netOf(left), d2 = this.drivers(f2);
          if (left.length < wires.length && !(d2[f2(a)] && d2[f2(b)]) && f2(a) !== f2(b)) return { wires: left.concat([[a, b]]), swapped: true };
        }
        return { no: A.kind === 'source' && Bt.kind === 'source' ? 'Those are two outputs. If one said on and the other off, nobody would know which to believe. Join an output to an input.' : 'Those wires already get their signal from different outputs.' };
      }
    }
    return { wires: wires.concat([[a, b]]) };
  };
  B.change = function (wires, quiet) {
    this.past.push(this.wires); this.future = []; this.wires = wires; this.apply(wires); this.chosen = null; this.cut.hidden = true;
    if (!quiet) this.say('');
    this.report();
  };
  B.undo = function () { if (!this.past.length) return; this.future.push(this.wires); this.wires = this.past.pop(); this.apply(this.wires); this.chosen = null; this.cut.hidden = true; this.say(''); this.report(); };
  B.redo = function () { if (!this.future.length) return; this.past.push(this.wires); this.wires = this.future.pop(); this.apply(this.wires); this.report(); };
  B.clear = function () { const start = (this.ch.given || []).map(w => w.slice()); this.change(start); };
  B.report = function () {
    const r = Challenges.check(this.ch.id, this.wires, this.o.defs);
    this.result = r;
    if (r.ok && this.ch.counts && !this.zeroed) this.zero(); else if (!r.ok) this.zeroed = false;
    if (r.message) this.say(r.message);
    if (this.o.onChange) this.o.onChange(this.wires, r);
  };
  /* A counter that has just been finished starts at 0, wherever it woke up. */
  B.zero = function () {
    this.zeroed = true; const L = this.live, p = this.ch.momentary[0], out = () => L.b.outputs.out.reduce((n, w, i) => n + (L.c.val[w] << i), 0);
    for (let i = 0; i < 17 && out() !== 0; i++) { this.send(p, 1); if (L.c.settle(600) < 0) break; this.send(p, 0); if (L.c.settle(600) < 0) break; }
    this.queue = []; L.glow.set(L.c.val);
  };
  B.say = function (t) { this.said.textContent = t; };
  /* Do one step for the reader. */
  B.help = function () {
    const s = Challenges.suggest(this.ch.id, this.wires, this.o.defs);
    if (!s) return;
    if (s.remove !== undefined) { this.change(this.wires.filter((_, i) => i !== s.remove), true); this.say('That wire was in the way, so it came out.'); }
    else {
      const j = this.join(s.add[0], s.add[1], this.wires);
      this.change(j.wires || this.wires.concat([s.add]), true);
      this.glowWire = { w: this.wires[this.wires.length - 1], until: performance.now() + 1600 };
      this.say('Joined: ' + this.nameOf(s.add[0]) + ' to ' + this.nameOf(s.add[1]) + '.');
    }
  };

  /* ---------- pointer ---------- */
  B.at = function (e) { const r = this.stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  B.px = function (t) { return [this.ox + t.x * this.k, this.oy + t.y * this.k]; };
  B.nearest = function (e, reach, ok) {
    const p = Array.isArray(e) ? e : this.at(e); let best = null, d0 = reach;
    this.terms.forEach(t => { if (ok && !ok(t)) return; const q = this.px(t), d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < d0) { d0 = d; best = t; } });
    return best;
  };
  B.grab = function (t, e) {
    const p = this.at(e);
    let from = t, wires = this.wires, pulled = null;
    this.chosen = null; this.cut.hidden = true;
    const on = this.wires.filter(w => w[0] === t.ref || w[1] === t.ref);
    this.drag = { from, start: p, at: p, moved: false, wires, tapped: t, maybe: t.kind === 'sink' && on.length === 1 ? on[0] : null, touch: e.pointerType === 'touch' };
    window.addEventListener('pointermove', this.move); window.addEventListener('pointerup', this.up); window.addEventListener('pointercancel', this.up);
  };
  B.follow = function (e) {
    const d = this.drag; if (!d) return;
    d.at = this.at(e);
    const gone = Math.hypot(d.at[0] - d.start[0], d.at[1] - d.start[1]);
    if (!d.moved && (gone > 9 || (gone > 4 && this.nearest(d.at, 40) !== this.nearest(d.start, 40)))) {      // two terminals can be very close on a phone
      d.moved = true; this.pick = null;
      if (d.maybe) {        // pull the end of a wire out of an input and carry it off
        const w = d.maybe; d.from = this.byRef[w[0] === d.tapped.ref ? w[1] : w[0]]; d.pulled = w; d.wires = this.wires.filter(x => x !== w); this.apply(d.wires);
      }
    }
    if (!d.moved) return;
    const t = this.nearest(d.at, Math.max(40, 46), x => x !== d.from && this.join(d.from.ref, x.ref, d.wires).wires);
    if (t !== this.hot) { this.hot = t; if (t) this.apply(this.join(d.from.ref, t.ref, d.wires).wires); else this.apply(d.wires); }
  };
  B.drop = function (e) {
    window.removeEventListener('pointermove', this.move); window.removeEventListener('pointerup', this.up); window.removeEventListener('pointercancel', this.up);
    const d = this.drag; this.drag = null; if (!d) return;
    const hot = this.hot; this.hot = null;
    if (!d.moved) { this.tap(d.tapped); return; }
    if (e.type === 'pointercancel') { this.apply(this.wires); return; }
    if (hot) {
      const j = this.join(d.from.ref, hot.ref, d.wires);
      if (d.pulled && hot === d.tapped) this.apply(this.wires); else this.change(j.wires);
    } else if (d.pulled) this.change(d.wires);
    else {
      this.apply(this.wires);
      const near = this.nearest(d.at, 40, x => x !== d.from), why = near && this.join(d.from.ref, near.ref, d.wires).no;
      this.say(why || '');
    }
  };
  B.tap = function (t) {
    if (this.pick && this.pick !== t) {
      const j = this.join(this.pick.ref, t.ref, this.wires);
      if (j.wires) { this.pick = null; this.change(j.wires); } else { this.say(j.no); this.pick = null; }
    } else if (this.pick === t) { this.pick = null; this.say(''); }
    else { this.pick = t; this.say('Now tap where the other end goes.'); }
  };
  // a tap on the board: pick up the nearest wire
  B.poke = function (e) {
    const p = this.at(e); this.pick = null;
    let best = null, d0 = 16;
    this.wires.forEach(w => { const c = this.curve(w); for (let i = 1; i < 20; i++) { const q = point(c, i / 20), d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < d0) { d0 = d; best = w; } } });
    this.chosen = best; this.cut.hidden = !best;
    if (best) { const q = point(this.curve(best), 0.5); this.cut.style.left = Math.max(44, Math.min(this.W - 44, q[0])) + 'px'; this.cut.style.top = Math.max(24, q[1]) + 'px'; }
  };
  function point(c, t) { const u = 1 - t, a = u * u * u, b = 3 * u * u * t, d = 3 * u * t * t, e = t * t * t; return [a * c[0] + b * c[2] + d * c[4] + e * c[6], a * c[1] + b * c[3] + d * c[5] + e * c[7]]; }
  B.curve = function (w) {
    const a = this.byRef[w[0]], b = this.byRef[w[1]], c = (!this.switchy && this.around(a, b)) || Draw.lead([a.x, a.y], a.dir, [b.x, b.y], b.dir);
    return c.map((v, i) => i % 2 ? this.oy + v * this.k : this.ox + v * this.k);
  };

  /* A wire that would run straight over a piece goes round the side of it instead. */
  B.around = function (a, b) {
    const [t, u] = a.y < b.y ? [a, b] : [b, a], x = y => t.x + (u.x - t.x) * (y - t.y) / (u.y - t.y || 1), hit = [];
    this.panel.parts.forEach(p => { const d = this.o.defs[p.def], y0 = Math.max(t.y, p.y), y1 = Math.min(u.y, p.y + d.h * p.s), l = p.x, r = p.x + d.w * p.s; if (y1 - y0 < d.h * p.s * 0.5) return; const m = x((y0 + y1) / 2); if (m > l + 4 && m < r - 4) hit.push([l, r]); });
    if (!hit.length) return null;
    const mid = (a.x + b.x) / 2, l = Math.min(...hit.map(h => h[0])), r = Math.max(...hit.map(h => h[1])), right = mid >= (l + r) / 2 - 1, R = ((right ? r : l) + (right ? 26 : -26) - mid) / 0.75, D = Math.max(40, Math.min(90, (u.y - t.y) * 0.35));
    return [a.x, a.y, a.x + R, a.y + a.dir[1] * D, b.x + R, b.y + b.dir[1] * D, b.x, b.y];
  };

  /* ---------- drawing ---------- */
  B.layout = function () {
    if (this.dead) return;
    const W = this.host.clientWidth; if (!W) return;
    const P = this.panel, long = this.ch.inputs.some(p => ((this.ch.labels && this.ch.labels[p]) || p).length > 2);
    const top = this.ch.inputs.length ? (long ? 92 : 76) : this.ch.numbers ? 20 : 20, bottom = (this.ch.outputs || []).some(p => P.pins[p].bits > 1) ? 86 : 74, side = 14;
    const room = Math.max(300, Math.min(window.innerWidth < 760 ? window.innerHeight * 0.66 : window.innerHeight - 335 - (this.ch.numbers ? 56 : 0), 700)) - top - bottom;
    const k = Math.min((W - 2 * side) / P.w, room / P.h, 1.7);
    this.k = k; this.top = top; this.W = W; this.H = Math.round(top + P.h * k + bottom);
    this.ox = (W - P.w * k) / 2; this.oy = top;
    const dpr = Math.min(3, window.devicePixelRatio || 1); this.dpr = dpr;
    this.canvas.width = Math.round(W * dpr); this.canvas.height = Math.round(this.H * dpr);
    this.canvas.style.width = W + 'px'; this.canvas.style.height = this.H + 'px'; this.stage.style.height = this.H + 'px';
    this.terms.forEach(t => { const p = this.px(t); t.el.style.left = p[0] + 'px'; t.el.style.top = p[1] + 'px'; });
    for (const p in this.keys) { const pin = P.pins[p]; this.keys[p].style.left = this.ox + pin.x * k + 'px'; this.keys[p].style.top = top - 40 + 'px'; }
    this.paint(performance.now());
  };
  B.colorOf = function (w) {
    this.colors = this.colors || new Map();
    const key = w[0] + '|' + w[1];
    if (!this.colors.has(key)) { const used = new Set(this.wires.map(x => this.colors.get(x[0] + '|' + x[1]))); let i = 0; while (i < COLORS.length - 1 && used.has(i)) i++; this.colors.set(key, i); }
    return COLORS[this.colors.get(key)];
  };

  B.tick = function (now) {
    if (this.dead) return;
    const dt = Math.min(100, now - (this.time || now)); this.time = now;
    if (!this.switchy) {
      const c = this.live.c, pace = this.ch.pace || (this.ch.numbers ? 34 : 60);
      if (now - this.lastWave > pace) {
        if (c.pending) c.wave();
        else if (this.queue.length) this.send(...this.queue.shift());
        else if (this.auto && this.result.ok && now - this.autoAt > 330) { this.autoAt = now; const p = this.ch.momentary[0]; this.setInput(p, this.inputs[p] ? 0 : 1); }
        this.lastWave = now;
      }
      const g = this.live.glow, a = 1 - Math.exp(-dt / 45); for (let i = 0; i < g.length; i++) g[i] += (c.val[i] - g[i]) * a;
    }
    this.paint(now);
  };

  B.paint = function (now) {
    const c = this.ctx, P = this.panel, k = this.k; if (!k) return;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.clearRect(0, 0, this.W, this.H);
    const wires = this.shown, w = P.w * k, h = P.h * k, x = this.ox, y = this.oy;
    let on, lampOf, r = null;
    // the board itself
    c.fillStyle = 'rgba(255,255,255,.07)'; c.beginPath(); c.roundRect(x, y, w, h, 12); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.5; c.stroke();
    if (this.switchy) {
      const all = (P.fixedWires || []).concat(wires), t = Draw.switchTerms(P);
      r = Sim.settleSwitches(t.names, t.parts, all, this.inputs);
      P.parts.forEach(p => { if (p.type === 'switch') { const v = this.arms[p.id] || 0; this.arms[p.id] = v + ((r.state[p.id + '.control'] ? 1 : 0) - v) * 0.35; } });
      if (!this.painter) this.painter = new Draw.Painter(c, {}, new Float32Array(2));
      this.painter.frame(this.W, this.H, this.dpr);
      this.fixedLines((P.fixedWires || []).map(f => ({ a: t.at[f[0]], b: t.at[f[1]], on: r.state[f[0]] })));
      this.painter.switches(P, all, this.inputs, x, y, k, { noWires: true, arms: this.arms });
      on = ref => r.state[ref] ? 1 : 0; lampOf = p => r.state[p] ? 1 : 0;
    } else {
      const L = this.live, inst = L.root, f = {};
      this.painter.frame(this.W, this.H, this.dpr);
      this.printed(inst);
      inst.c.kids.forEach((kid, i) => { const p = kid.part; this.painter.piece(inst.kid(i), x + p.x * k, y + p.y * k, k * p.s, false, 1); });
      const netOf = ref => { const q = Blocks.parseRef(ref); return L.b.compiled.spotNet((q.part ? q.part + '.' : '') + q.pin, 0); };
      on = ref => f[ref] !== undefined ? f[ref] : (f[ref] = L.glow[inst.net(netOf(ref))]);
      lampOf = (p, i) => L.glow[inst.ports[inst.c.ports[p] + (i || 0)]];
    }
    this.fitting(on, lampOf);
    wires.forEach(q => this.lead(this.curve(q), this.colorOf(q), on(q[0]), now, q === this.chosen, this.glowWire && this.glowWire.w === q && now < this.glowWire.until, this.byRef[q[0]].bits, q));
    this.springs(on); this.tags();
    const d = this.drag;
    if (d && d.moved && !this.hot) {
      const a = this.px(d.from), dir = d.from.dir, to = d.at, m = Math.max(30, Math.hypot(to[0] - a[0], to[1] - a[1]) * 0.35);
      this.lead([a[0], a[1], a[0] + dir[0] * m, a[1] + dir[1] * m, to[0], to[1] - 10, to[0], to[1]], d.pulled ? this.colorOf(d.pulled) : '#ffffff', on(d.from.ref), now, true, false, d.from.bits, null);
    }
    if (this.flash) { const t = (now - this.flash) / 900; if (t > 1) this.flash = 0; else { c.strokeStyle = 'rgba(255,216,74,' + (1 - t) + ')'; c.lineWidth = 3 + 14 * t; c.beginPath(); c.roundRect(x - 6 * t, y - 6 * t, w + 12 * t, h + 12 * t, 14); c.stroke(); } }
    if (this.answer) { const n = (p) => this.numberOf(p), A = this.ch.numbers, s = this.ch.answer.reduce((t, p, i) => t + (lampOf(p) > 0.5 ? 1 << i : 0), 0); const a = n(A[0].pins), b = n(A[1].pins), take = this.inputs.sub, full = take ? a - b : a + b, right = this.ch.id === 'sub4' ? (full & 15) === s : full === s, t = a + (take ? ' − ' : ' + ') + b + (!right ? ': the lamps say ' + s : full === s ? ' = ' + s : ' goes round to ' + s); if (this.answer.textContent !== t) { this.answer.textContent = t; this.answer.classList.toggle('no', !right); } }
  };
  // wires that come ready printed on the board
  B.fixedLines = function (list) {
    const c = this.ctx; c.lineCap = 'round';
    list.forEach(l => { c.strokeStyle = WIRE[l.on ? LEVELS - 1 : 0]; c.lineWidth = 7 * Math.min(1, this.k); c.beginPath(); c.moveTo(this.ox + l.a[0] * this.k, this.oy + l.a[1] * this.k); c.lineTo(this.ox + l.b[0] * this.k, this.oy + l.b[1] * this.k); c.stroke(); });
  };
  B.printed = function (inst) {
    const def = inst.c.def, fixed = def.wires.filter(w => w.fixed); if (!fixed.length) return;
    // draw only the fixed ones, through the painter, by handing it a panel with nothing else on it
    if (!this.fixedDef || this.fixedDef.n !== def) { const d = Object.assign({}, def, { wires: fixed, loose: true }); this.fixedDef = { n: def, inst: { c: { def: d, wireNets: def.wires.map((w, i) => [w, inst.c.wireNets[i]]).filter(q => q[0].fixed).map(q => q[1]) }, net: l => inst.net(l) } }; }
    this.painter.wires(this.fixedDef.inst, this.ox, this.oy, this.k);
  };
  B.lead = function (c, color, on, now, chosen, fresh, bits, wire) {
    const x = this.ctx, w = Math.max(4.5, Math.min(9, 8 * this.k)) * (bits > 1 ? 1.9 : 1), path = () => { x.beginPath(); x.moveTo(c[0], c[1]); x.bezierCurveTo(c[2], c[3], c[4], c[5], c[6], c[7]); };
    x.lineCap = 'round';
    if (on > 0.05) { path(); x.strokeStyle = 'rgba(255,216,74,' + 0.42 * on + ')'; x.lineWidth = w + 9; x.stroke(); }
    if (chosen || fresh) { path(); x.strokeStyle = '#fff'; x.lineWidth = w + 7; x.stroke(); }
    path(); x.strokeStyle = 'rgba(6,18,30,.55)'; x.lineWidth = w + 3; x.stroke();
    path(); x.strokeStyle = color; x.lineWidth = w; x.stroke();
    if (bits > 1) { path(); x.strokeStyle = 'rgba(6,18,30,.45)'; x.lineWidth = w * 0.42; x.stroke(); path(); x.strokeStyle = color; x.lineWidth = w * 0.24; x.stroke(); }
    if (on > 0.05) {
      x.lineCap = 'butt'; path(); x.globalAlpha = on; x.strokeStyle = INK.on; x.lineWidth = Math.max(2, w * 0.42); x.stroke();
      if (!calm.matches) { path(); x.strokeStyle = '#fff'; x.setLineDash([5, 15]); x.lineDashOffset = -(now / 22) % 20 * (wire && this.byRef[wire[0]].kind === 'sink' ? -1 : 1); x.stroke(); x.setLineDash([]); }
      x.globalAlpha = 1;
    }
  };
  // coiled springs: push the coil aside, slip the bare end of the wire in
  B.springs = function (on) {
    const c = this.ctx, d = this.drag, from = d && d.moved ? d.from : this.pick;
    this.terms.forEach(t => {
      const p = this.px(t), v = on(t.ref), r = 10;
      const can = from && t !== from && this.join(from.ref, t.ref, d && d.moved ? d.wires : this.wires).wires;
      if (from && t === from || t === this.hot) { c.beginPath(); c.arc(p[0], p[1], 19, 0, 7); c.fillStyle = 'rgba(255,255,255,.45)'; c.fill(); }
      else if (can) { c.beginPath(); c.arc(p[0], p[1], 15 + (calm.matches ? 0 : Math.sin(this.time / 160) * 1.5), 0, 7); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2; c.stroke(); }
      c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fillStyle = '#dfe6e8'; c.fill(); c.strokeStyle = '#22394c'; c.lineWidth = 1.2; c.stroke();
      c.strokeStyle = '#7b8d99'; c.lineWidth = 1; for (let i = -1; i < 2; i++) { c.beginPath(); c.moveTo(p[0] - r * 0.85, p[1] + i * 5 + 2); c.lineTo(p[0] + r * 0.85, p[1] + i * 5 - 2); c.stroke(); }
      c.beginPath(); c.arc(p[0], p[1], 5.2, 0, 7); c.fillStyle = LAMP[Math.round(v * (LEVELS - 1))]; c.fill();
      if (from && !can && t !== from) { c.beginPath(); c.arc(p[0], p[1], r + 1, 0, 7); c.fillStyle = 'rgba(29,91,138,.6)'; c.fill(); }
    });
  };
  // what each terminal of a part is for, where that is not plain from its place
  const TAG = { control: 'control', one: 'contact', two: 'contact', carry: 'carry', sum: 'sum', data: 'data', write: 'write', pick: 'pick', c: 'carry in' };
  B.tags = function () {
    const c = this.ctx, size = Math.max(12, Math.min(14, 13 * this.k)); c.font = '700 ' + size + 'px ' + FONT; c.textBaseline = 'middle'; c.lineJoin = 'round';
    this.terms.forEach(t => {
      const [part, pin] = t.ref.split('.'), word = pin && TAG[pin]; if (!word) return;
      const type = this.panel.parts.find(x => x.id === part), p = this.px(t); if (this.switchy && this.panel === Blocks.SWITCHES.nand) return;
      const side = Math.abs(t.dir[0]) > 0.5, x = p[0] + (side ? t.dir[0] * 17 : 0), y = p[1] + (side ? -17 : -t.dir[1] * 20), half = c.measureText(word).width / 2;
      c.textAlign = side ? (t.dir[0] > 0 ? 'left' : 'right') : 'center'; const X = side ? x : Math.max(half + 2, Math.min(this.W - half - 2, x));
      c.strokeStyle = 'rgba(9,36,56,.9)'; c.lineWidth = 4.5; c.strokeText(word, X, y); c.fillStyle = '#fff'; c.fillText(word, X, y);
    });
  };
  // push buttons above the board, lamps below it
  B.fitting = function (on, lampOf) {
    const c = this.ctx, P = this.panel, k = this.k;
    this.ch.inputs.forEach(p => {
      const pin = P.pins[p], x = this.ox + pin.x * k, y = this.top - 40, v = this.inputs[p], label = (this.ch.labels && this.ch.labels[p]) || p;
      c.strokeStyle = WIRE[v ? LEVELS - 1 : 0]; c.lineWidth = 5; c.lineCap = 'butt'; c.beginPath(); c.moveTo(x, y + 18); c.lineTo(x, this.top); c.stroke();
      c.beginPath(); c.arc(x, y, 23, 0, 7); c.fillStyle = '#e9eeee'; c.fill(); c.strokeStyle = '#12293d'; c.lineWidth = 1.5; c.stroke();
      c.beginPath(); c.arc(x, y + 2, 18, 0, 7); c.fillStyle = v ? '#8f2516' : '#7c2013'; c.fill();
      c.beginPath(); c.arc(x, y + (v ? 1.5 : -3), 18, 0, 7); c.fillStyle = v ? '#f15a3c' : INK.nand; c.fill();
      if (v) { c.strokeStyle = INK.on; c.lineWidth = 3.5; c.beginPath(); c.arc(x, y, 22.5, 0, 7); c.stroke(); }
      if (label.length <= 2) { c.font = '700 17px ' + FONT; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, x, y + (v ? 1 : -3)); }
      else { c.font = '700 14px ' + FONT; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(label, Math.max(c.measureText(label).width / 2 + 2, Math.min(this.W - c.measureText(label).width / 2 - 2, x)), y - 30); }
    });
    if (this.ch.numbers) for (const p in P.pins) if (P.pins[p].io === 'in' && !this.keys[p]) this.bulb(this.ox + P.pins[p].x * k, this.top, 7, this.inputs[p]);
    (this.ch.outputs || []).forEach(p => {
      const pin = P.pins[p], bits = pin.bits || 1, y = this.top + P.h * k + 30;
      for (let i = 0; i < bits; i++) {
        const q = Blocks.pinAt(pin, i), x = this.ox + q[0] * k + (bits > 1 ? (bits / 2 - 0.5 - i) * 14 : 0), v = lampOf(p, i);
        c.strokeStyle = WIRE[Math.round(v * (LEVELS - 1))]; c.lineWidth = bits > 1 ? 3 : 5; c.beginPath(); c.moveTo(this.ox + q[0] * k, this.top + P.h * k); c.lineTo(x, y); c.stroke();
        this.bulb(x, y, bits > 1 ? 11 : Math.min(17, (this.ch.numbers ? 13 : 17)), v);
      }
      const label = (this.ch.labels && this.ch.labels[p]) || (this.ch.numbers ? String(1 << (p === 'c' ? 4 : +p[1])) : p === 'out' ? '' : p);
      if (label) { c.font = '700 14px ' + FONT; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(label, this.ox + pin.x * k, y + 34); }
      if (bits > 1) { let n = 0; for (let i = 0; i < bits; i++) if (lampOf(p, i) > 0.5) n |= 1 << i; c.font = '24px ' + Draw.HEAD; c.fillStyle = INK.on; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), this.ox + pin.x * k, y + 32); }
    });
  };
  B.bulb = function (x, y, r, v) {
    const c = this.ctx, L = Math.round(v * (LEVELS - 1));
    if (v > 0.1) { const g = c.createRadialGradient(x, y, r * 0.6, x, y, r * 2.1); g.addColorStop(0, 'rgba(255,216,74,' + 0.65 * v + ')'); g.addColorStop(1, 'rgba(255,216,74,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 2.1, 0, 7); c.fill(); }
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = LAMP[L]; c.fill(); c.lineWidth = Math.max(1.5, r * 0.16); c.strokeStyle = '#fff'; c.stroke();
    if (r > 9) { c.beginPath(); c.arc(x - r * 0.3, y - r * 0.32, r * 0.22, 0, 7); c.fillStyle = 'rgba(255,255,255,' + (0.3 + 0.6 * v) + ')'; c.fill(); }
  };
  B.celebrate = function () { this.flash = performance.now(); };

  window.Bench = Bench;
})();
