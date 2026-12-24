/* blocks.js: every piece of the machine, from one NAND up to the whole computer.

   A piece is a panel with pins (where wires enter and leave), parts (smaller pieces, each with
   a place on the panel) and wires. The same description is used three ways: it is what the
   reader wires on the bench, it is what gets drawn at any zoom, and it is what gets turned into
   the list of NANDs that sim.js runs. So the picture and the circuit cannot disagree.

   The only piece with nothing inside is the NAND. Nothing else computes anything. */
(function () {
  'use strict';

  const OFF = -1, ON = -2;      // stand-ins for wires tied to - and to +

  /* ---------- pins ---------- */

  // Where bit k of a pin sits. Bit 0, the ones, is always on the right.
  function pinAt(pin, k) {
    const n = pin.bits || 1;
    if (pin.stack) return [pin.x, pin.y + k * pin.stack];     // on a side edge: one above another
    return n === 1 ? [pin.x, pin.y] : [pin.x + ((n - 1) / 2 - k) * pin.sp, pin.y];
  }

  // 'sum', 'n1.a', 'hand.out[0..7]', 'line[3]', 'on', 'off'
  const refCache = {};
  function parseRef(ref) {
    if (refCache[ref]) return refCache[ref];
    const m = /^(?:([\w-]+)\.)?([\w-]+)(?:\[(\d+)(?:\.\.(\d+))?\])?$/.exec(ref);
    if (!m) throw new Error('bad pin name: ' + ref);
    return refCache[ref] = {
      part: m[1] || null, pin: m[2],
      lo: m[3] === undefined ? null : +m[3],
      hi: m[4] !== undefined ? +m[4] : m[3] === undefined ? null : +m[3]
    };
  }

  function pinOf(defs, def, r) {
    if (!r.part) {
      if (r.pin === 'on' || r.pin === 'off') return { bits: 0, io: 'const' };
      const p = def.pins[r.pin];
      if (!p) throw new Error(def.id + ' has no pin ' + r.pin);
      return p;
    }
    const part = def.partById[r.part];
    if (!part) throw new Error(def.id + ' has no part ' + r.part);
    const p = defs[part.def].pins[r.pin];
    if (!p) throw new Error(def.id + ': ' + r.part + ' (' + part.def + ') has no pin ' + r.pin);
    return p;
  }

  function bitsOf(defs, def, r) {
    const p = pinOf(defs, def, r), n = p.bits === undefined ? 1 : p.bits;
    if (r.lo === null) { const a = []; for (let i = 0; i < n; i++) a.push(i); return a; }
    const a = []; for (let i = r.lo; i <= r.hi; i++) a.push(i);
    if (r.hi >= n) throw new Error(def.id + ': bit out of range');
    return a;
  }

  // Panel position of one bit of a pin named by a reference.
  function refAt(defs, def, ref, k) {
    const r = parseRef(ref), p = pinOf(defs, def, r), bit = bitsOf(defs, def, r)[k || 0];
    const at = pinAt(p, bit);
    if (!r.part) return at;
    const part = def.partById[r.part];
    return [part.x + at[0] * part.s, part.y + at[1] * part.s];
  }

  /* ---------- the pieces ---------- */

  /* user: { xor: [['a','n1.a'], ...], ... }  wiring the reader worked out, used instead of ours */
  function makeDefs(user) {
    user = user || {};
    const D = {};

    function def(id, d, ready) {
      d.id = id;
      d.parts = d.parts || [];
      d.partById = {};
      d.parts.forEach(p => { if (p.s === undefined) p.s = 1; d.partById[p.id] = p; });
      d.wires = (d.wires || []).map(w => Array.isArray(w) ? { from: w[0], to: w[1] } : w);
      if (user[id] && !ready) {
        d.wires = d.wires.filter(w => w.fixed).concat(user[id].map(w => ({ from: w[0], to: w[1] })));
        d.byReader = true;
      }
      D[id] = d;
      return d;
    }
    const IN = (x, y, more) => Object.assign({ x, y, io: 'in' }, more);
    const OUT = (x, y, more) => Object.assign({ x, y, io: 'out' }, more);

    /* Step 2. The NAND. Its inside is two switches in a chain, described in SWITCHES below. */
    def('nand', { name: 'NAND', w: 100, h: 88, pins: { a: IN(22, 0), b: IN(78, 0), out: OUT(50, 88) } });

    /* Step 3 */
    def('not', {
      name: 'NOT', w: 300, h: 300, tint: 1, pins: { a: IN(150, 0), out: OUT(150, 300) },
      parts: [{ id: 'n', def: 'nand', x: 80, y: 90, s: 1.4 }],
      wires: [['a', 'n.a'], ['a', 'n.b'], ['n.out', 'out']]
    });
    def('and', {
      name: 'AND', w: 340, h: 420, tint: 2, pins: { a: IN(80, 0), b: IN(260, 0), out: OUT(170, 420) },
      parts: [{ id: 'n', def: 'nand', x: 110, y: 80, s: 1.2 }, { id: 'not', def: 'not', x: 115, y: 250, s: 110 / 300 }],
      wires: [['a', 'n.a'], ['b', 'n.b'], ['n.out', 'not.a'], ['not.out', 'out']]
    });
    def('or', {
      name: 'OR', w: 340, h: 420, tint: 3, pins: { a: IN(80, 0), b: IN(260, 0), out: OUT(170, 420) },
      parts: [
        { id: 'not1', def: 'not', x: 25, y: 75, s: 110 / 300 }, { id: 'not2', def: 'not', x: 205, y: 75, s: 110 / 300 },
        { id: 'n', def: 'nand', x: 110, y: 255, s: 1.2 }],
      wires: [['a', 'not1.a'], ['b', 'not2.a'], ['not1.out', 'n.a'], ['not2.out', 'n.b'], ['n.out', 'out']]
    });

    /* Step 5 */
    def('xor', {
      name: 'XOR', w: 440, h: 520, tint: 4, pins: { a: IN(110, 0), b: IN(330, 0), out: OUT(220, 520) },
      parts: [
        { id: 'or', def: 'or', x: 50, y: 85, s: 0.38 }, { id: 'nand', def: 'nand', x: 270, y: 110, s: 1.2 },
        { id: 'and', def: 'and', x: 155, y: 310, s: 0.38 }],
      wires: [['a', 'or.a'], ['b', 'or.b'], ['a', 'nand.a'], ['b', 'nand.b'], ['or.out', 'and.a'], ['nand.out', 'and.b'], ['and.out', 'out']]
    });
    if (user.xor4) {
      // the reader found the four-NAND XOR: use it everywhere
      D.xor = null;
      def('xor', {
        name: 'XOR', w: 440, h: 520, tint: 4, pins: { a: IN(110, 0), b: IN(330, 0), out: OUT(220, 520) },
        parts: XOR4_PARTS(), wires: user.xor4.map(w => ({ from: w[0], to: w[1] }))
      }, true);
      D.xor.byReader = true;
    }
    def('half', {
      name: 'half adder', short: 'half', w: 440, h: 400, tint: 5,
      pins: { a: IN(130, 0), b: IN(310, 0), carry: OUT(105, 400), sum: OUT(325, 400) },
      parts: [{ id: 'and', def: 'and', x: 30, y: 105, s: 0.44 }, { id: 'xor', def: 'xor', x: 235, y: 95, s: 0.4 }],
      wires: [['a', 'and.a'], ['b', 'and.b'], ['a', 'xor.a'], ['b', 'xor.b'], ['and.out', 'carry'], ['xor.out', 'sum']]
    });

    /* Step 6 */
    def('full', {
      name: 'full adder', short: 'full', w: 460, h: 640, tint: 6,
      pins: { a: IN(90, 0), b: IN(230, 0), c: IN(385, 0), carry: OUT(105, 640), sum: OUT(330, 640) },
      parts: [
        { id: 'half1', def: 'half', x: 65, y: 80, s: 0.42 }, { id: 'half2', def: 'half', x: 235, y: 290, s: 0.42 },
        { id: 'or', def: 'or', x: 40, y: 450, s: 0.36 }],
      wires: [['a', 'half1.a'], ['b', 'half1.b'], ['half1.sum', 'half2.a'], ['c', 'half2.b'],
        ['half1.carry', 'or.a'], ['half2.carry', 'or.b'], ['half2.sum', 'sum'], ['or.out', 'carry']]
    });

    /* Step 8 */
    def('cell', {
      name: 'cell', w: 440, h: 540, tint: 7,
      pins: { data: IN(110, 0), write: IN(330, 0), out: OUT(110, 540) },
      parts: [
        { id: 'n1', def: 'nand', x: 60, y: 90, s: 1.1 }, { id: 'n2', def: 'nand', x: 270, y: 140, s: 1.1 },
        { id: 'keep1', def: 'nand', x: 55, y: 340, s: 1.1 }, { id: 'keep2', def: 'nand', x: 275, y: 340, s: 1.1 }],
      wires: [['data', 'n1.a'], ['write', 'n1.b'], ['n1.out', 'n2.a'], ['write', 'n2.b'],
        ['n1.out', 'keep1.a'], ['keep2.out', 'keep1.b'], ['keep1.out', 'keep2.a'], ['n2.out', 'keep2.b'], ['keep1.out', 'out']]
    });

    /* Step 9 */
    def('chooser', {
      name: 'chooser', short: 'choose', w: 440, h: 560, tint: 8,
      pins: { a: IN(80, 0), pick: IN(220, 0), b: IN(360, 0), out: OUT(220, 560) },
      parts: [
        { id: 'not', def: 'not', x: 172, y: 38, s: 96 / 300 }, { id: 'and1', def: 'and', x: 30, y: 172, s: 0.38 },
        { id: 'and2', def: 'and', x: 281, y: 172, s: 0.38 }, { id: 'or', def: 'or', x: 155, y: 362, s: 0.38 }],
      wires: [['a', 'and1.a'], ['pick', 'not.a'], ['not.out', 'and1.b'], ['pick', 'and2.a'], ['b', 'and2.b'],
        ['and1.out', 'or.a'], ['and2.out', 'or.b'], ['or.out', 'out']]
    });
    if (user.chooser4) {
      D.chooser = null;
      def('chooser', {
        name: 'chooser', short: 'choose', w: 440, h: 560, tint: 8,
        pins: { a: IN(80, 0), pick: IN(220, 0), b: IN(360, 0), out: OUT(220, 560) },
        parts: CHOOSER4_PARTS(), wires: user.chooser4.map(w => ({ from: w[0], to: w[1] }))
      }, true);
      D.chooser.byReader = true;
    }

    /* Step 10. Two cells one after the other. The first listens while the clock is on, the second
       while it is off, so a new number gets in on one half of the tick and comes out on the other. */
    def('double', {
      name: 'double cell', short: 'double', w: 440, h: 560, tint: 7,
      pins: { data: IN(110, 0), clock: IN(330, 0), out: OUT(150, 560) },
      parts: [
        { id: 'first', def: 'cell', x: 60, y: 75, s: 0.36 }, { id: 'not', def: 'not', x: 283, y: 150, s: 110 / 300 },
        { id: 'second', def: 'cell', x: 110, y: 320, s: 0.36 }],
      wires: [['data', 'first.data'], ['clock', 'first.write'], ['clock', 'not.a'], ['first.out', 'second.data'],
        ['not.out', 'second.write'], ['second.out', 'out']]
    });

    /* One digit of a register: keep the old value, or take the new one if "write" is on. */
    def('regbit', {
      name: 'register digit', short: 'reg', w: 440, h: 560, tint: 7,
      pins: { data: IN(80, 0), write: IN(220, 0), clock: IN(360, 0), out: OUT(150, 560) },
      parts: [{ id: 'choose', def: 'chooser', x: 60, y: 60, s: 0.4 }, { id: 'double', def: 'double', x: 105, y: 320, s: 0.36 }],
      wires: [
        { from: 'data', to: 'choose.b', pts: [[80, 0], [80, 25], [204, 25], [204, 60]] },
        { from: 'write', to: 'choose.pick', pts: [[220, 0], [220, 40], [148, 40], [148, 60]] },
        { from: 'choose.out', to: 'double.data', pts: [[148, 284], [148, 302], [144.6, 302], [144.6, 320]] },
        { from: 'clock', to: 'double.clock', pts: [[360, 0], [360, 302], [223.8, 302], [223.8, 320]] },
        { from: 'double.out', to: 'out', pts: [[159, 521.6], [159, 540], [150, 540], [150, 560]] },
        { from: 'double.out', to: 'choose.a', pts: [[159, 521.6], [159, 540], [32, 540], [32, 45], [92, 45], [92, 60]] }]
    });

    /* A strip: the same digit side by side, ones on the right. Numbers arrive as ribbons at the
       top and fan out; single wires run across the top; answers gather into a ribbon at the bottom. */
    const LS = 16;
    function strip(id, digit, n, o) {
      const dd = D[digit], DW = 440, ds = DW / dd.w, gap = 90, pitch = DW + gap, M = 130;
      const W = n * pitch + 2 * M - gap;
      const d = { name: o.name, short: o.short, w: W, tint: o.tint, pins: {}, parts: [], wires: [], face: o.face || 'number', strip: true, digits: n };
      const buses = o.buses || [], lines = o.lines || [], outs = o.outs || [];
      const xOf = i => M + (n - 1 - i) * pitch;
      let y = 40;
      const drop = [];     // drawn after the lanes are known
      buses.forEach((b, j) => {
        const px = b.x !== undefined ? b.x * W : W * (j + 1) / (buses.length + 1);
        d.pins[b.pin] = IN(px, 0, { bits: n, sp: LS, label: b.label });
        const y0 = y; y += n * LS + 40;
        for (let i = 0; i < n; i++) {
          // choose the lane order so that lines from one ribbon never overlap each other
          const from = pinAt(d.pins[b.pin], i), tx = xOf(i) + dd.pins[b.to].x * ds;
          const ly = y0 + (tx >= from[0] ? (n - 1 - i) : i) * 0 + laneFor(i, n, from[0], tx) * LS;
          drop.push({ from: b.pin + '[' + i + ']', to: 'd' + i + '.' + b.to, x0: from[0], ly, tx });
        }
      });
      const lineY = {};
      lines.forEach(l => { lineY[l.pin] = y; d.pins[l.pin] = IN(l.side === 'right' ? W : 0, y, { label: l.label, edge: l.side || 'left' }); y += 44; });
      if (o.chain) y += 40;
      const top = y + 20;
      d.top = top;
      for (let i = 0; i < n; i++) d.parts.push({ id: 'd' + i, def: digit, x: xOf(i), y: top, s: ds });
      drop.forEach(r => d.wires.push({ from: r.from, to: r.to, pts: [[r.x0, 0], [r.x0, r.ly], [r.tx, r.ly], [r.tx, top]] }));
      lines.forEach(l => {
        for (let i = 0; i < n; i++) {
          const tx = xOf(i) + dd.pins[l.to].x * ds, prev = i === n - 1 ? 0 : xOf(i + 1) + dd.pins[l.to].x * ds;
          if (l.side === 'right') {
            const px = i === 0 ? W : xOf(i - 1) + dd.pins[l.to].x * ds;
            d.wires.push({ from: l.pin, to: 'd' + i + '.' + l.to, pts: [[px, lineY[l.pin]], [tx, lineY[l.pin]], [tx, top]] });
          } else d.wires.push({ from: l.pin, to: 'd' + i + '.' + l.to, pts: [[prev, lineY[l.pin]], [tx, lineY[l.pin]], [tx, top]] });
        }
      });
      const bottom = top + dd.h * ds;
      if (o.chain) {
        const c = o.chain, cx = dd.pins[c.to].x * ds, ox = dd.pins[c.from].x * ds, yt = top - 34, yb = bottom + 30;
        if (c.pin) {
          d.pins[c.pin] = IN(W, yt, { edge: 'right', label: c.label });
          d.wires.push({ from: c.pin, to: 'd0.' + c.to, pts: [[W, yt], [xOf(0) + cx, yt], [xOf(0) + cx, top]] });
        } else d.wires.push({ from: c.first, to: 'd0.' + c.to, pts: [[xOf(0) + cx + 60, yt], [xOf(0) + cx, yt], [xOf(0) + cx, top]] });
        for (let i = 0; i + 1 < n; i++) {
          const gx = xOf(i) - gap / 2;
          d.wires.push({ from: 'd' + i + '.' + c.from, to: 'd' + (i + 1) + '.' + c.to,
            pts: [[xOf(i) + ox, bottom], [xOf(i) + ox, yb], [gx, yb], [gx, yt], [xOf(i + 1) + cx, yt], [xOf(i + 1) + cx, top]] });
        }
        if (c.out) {
          d.pins[c.out] = OUT(0, yb, { edge: 'left' });
          d.wires.push({ from: 'd' + (n - 1) + '.' + c.from, to: c.out, pts: [[xOf(n - 1) + ox, bottom], [xOf(n - 1) + ox, yb], [0, yb]] });
        }
      }
      let yy = bottom + (o.chain ? 70 : 40);
      outs.forEach(b => {
        const px = b.x !== undefined ? b.x * W : W / 2, y0 = yy;
        yy += n * LS + 30;
        b.y0 = y0; b.px = px;
      });
      d.h = yy;
      d.bottom = bottom;
      outs.forEach(b => {
        d.pins[b.pin] = OUT(b.px, d.h, { bits: n, sp: LS });
        for (let i = 0; i < n; i++) {
          const to = pinAt(d.pins[b.pin], i), fx = xOf(i) + dd.pins[b.from].x * ds;
          const ly = b.y0 + laneFor(i, n, to[0], fx, true) * LS;
          d.wires.push({ from: 'd' + i + '.' + b.from, to: b.pin + '[' + i + ']', pts: [[fx, bottom], [fx, ly], [to[0], ly], [to[0], d.h]] });
        }
      });
      return def(id, d);
    }
    // Lanes nest: digits left of the ribbon take lanes in one order, digits right of it in the other.
    function laneFor(i, n, ribbonX, digitX, gather) {
      const left = digitX < ribbonX;
      const lane = left ? n - 1 - i : i;
      return gather ? n - 1 - lane : lane;
    }

    /* Step 7 */
    strip('adder16', 'full', 16, { name: 'adder', tint: 6, face: 'adder', buses: [{ pin: 'a', to: 'a', x: 0.3 }, { pin: 'b', to: 'b', x: 0.7 }],
      chain: { to: 'c', from: 'carry', pin: 'c', out: 'carry' }, outs: [{ pin: 'sum', from: 'sum' }] });
    strip('flip16', 'xor', 16, { name: 'flipper', tint: 4, buses: [{ pin: 'in', to: 'a', x: 0.7 }], lines: [{ pin: 'flip', to: 'b', side: 'right' }], outs: [{ pin: 'out', from: 'out', x: 0.7 }] });
    strip('and16', 'and', 16, { name: 'AND, sixteen times', short: 'AND', tint: 2, buses: [{ pin: 'a', to: 'a', x: 0.3 }, { pin: 'b', to: 'b', x: 0.7 }], outs: [{ pin: 'out', from: 'out' }] });
    strip('or16', 'or', 16, { name: 'OR, sixteen times', short: 'OR', tint: 3, buses: [{ pin: 'a', to: 'a', x: 0.3 }, { pin: 'b', to: 'b', x: 0.7 }], outs: [{ pin: 'out', from: 'out' }] });
    strip('xor16', 'xor', 16, { name: 'XOR, sixteen times', short: 'XOR', tint: 4, buses: [{ pin: 'a', to: 'a', x: 0.3 }, { pin: 'b', to: 'b', x: 0.7 }], outs: [{ pin: 'out', from: 'out' }] });

    /* Step 9, for whole numbers */
    strip('choose16', 'chooser', 16, { name: 'chooser', tint: 8, buses: [{ pin: 'a', to: 'a', x: 0.3 }, { pin: 'b', to: 'b', x: 0.7 }], lines: [{ pin: 'pick', to: 'pick' }], outs: [{ pin: 'out', from: 'out' }] });
    strip('choose8', 'chooser', 8, { name: 'chooser', tint: 8, buses: [{ pin: 'a', to: 'a', x: 0.3 }, { pin: 'b', to: 'b', x: 0.7 }], lines: [{ pin: 'pick', to: 'pick' }], outs: [{ pin: 'out', from: 'out' }] });

    /* Step 10 */
    const reg = (id, n) => strip(id, 'regbit', n, { name: 'register', tint: 7, buses: [{ pin: 'in', to: 'data', x: 0.5 }], lines: [{ pin: 'write', to: 'write' }, { pin: 'clock', to: 'clock' }], outs: [{ pin: 'out', from: 'out', x: 0.5 }] });
    reg('reg16', 16); reg('reg8', 8);
    // adds one: a row of half adders, each passing its carry on
    strip('plus1', 'half', 8, { name: 'add one', tint: 5, buses: [{ pin: 'in', to: 'a', x: 0.5 }], chain: { to: 'b', from: 'carry', first: 'on' }, outs: [{ pin: 'out', from: 'sum' }] });
    // lets a number through while the line is on, otherwise zero
    strip('pass8', 'and', 8, { name: 'pass', tint: 2, buses: [{ pin: 'in', to: 'a', x: 0.5 }], lines: [{ pin: 'line', to: 'b' }], outs: [{ pin: 'out', from: 'out' }] });

    /* Step 11 */
    def('pick2', {
      name: 'picker', w: 640, h: 560, tint: 9,
      pins: { r0: IN(440, 0), r1: IN(200, 0), l0: OUT(80, 560), l1: OUT(240, 560), l2: OUT(400, 560), l3: OUT(560, 560) },
      parts: [
        { id: 'not1', def: 'not', x: 95, y: 110, s: 90 / 300 }, { id: 'not0', def: 'not', x: 335, y: 110, s: 90 / 300 },
        { id: 'and0', def: 'and', x: 20, y: 320, s: 0.35 }, { id: 'and1', def: 'and', x: 180, y: 320, s: 0.35 },
        { id: 'and2', def: 'and', x: 340, y: 320, s: 0.35 }, { id: 'and3', def: 'and', x: 500, y: 320, s: 0.35 }],
      wires: [
        { from: 'r0', to: 'not0.a', fixed: true }, { from: 'r1', to: 'not1.a', fixed: true },
        { from: 'and0.out', to: 'l0', fixed: true }, { from: 'and1.out', to: 'l1', fixed: true },
        { from: 'and2.out', to: 'l2', fixed: true }, { from: 'and3.out', to: 'l3', fixed: true },
        ['not1.out', 'and0.a'], ['not0.out', 'and0.b'], ['not1.out', 'and1.a'], ['r0', 'and1.b'],
        ['r1', 'and2.a'], ['not0.out', 'and2.b'], ['r1', 'and3.a'], ['r0', 'and3.b']]
    });
    // sixteen lines: two pickers, and an AND wherever their lines cross
    (function () {
      const G = 260, d = { name: 'picker', tint: 9, w: 4 * G + 620, h: 4 * G + 560, pins: {}, parts: [], wires: [] };
      const ax = i => 480 + i * G, ay = j => 420 + j * G;
      d.pins.in = IN(330, 0, { bits: 4, sp: 90 });
      d.parts.push({ id: 'low', def: 'pick2', x: 560, y: 70, s: 0.45 }, { id: 'high', def: 'pick2', x: 40, y: 70, s: 0.45 });
      const P = [195, 285, 375, 465].reverse();   // x of bits 0..3
      const pinx = k => 330 + (1.5 - k) * 90;
      d.wires.push({ from: 'in[0]', to: 'low.r0', pts: [[pinx(0), 0], [pinx(0), 20], [560 + 440 * .45, 20], [560 + 440 * .45, 70]] });
      d.wires.push({ from: 'in[1]', to: 'low.r1', pts: [[pinx(1), 0], [pinx(1), 40], [560 + 200 * .45, 40], [560 + 200 * .45, 70]] });
      d.wires.push({ from: 'in[2]', to: 'high.r0', pts: [[pinx(2), 0], [pinx(2), 50], [40 + 440 * .45, 50], [40 + 440 * .45, 70]] });
      d.wires.push({ from: 'in[3]', to: 'high.r1', pts: [[pinx(3), 0], [pinx(3), 30], [40 + 200 * .45, 30], [40 + 200 * .45, 70]] });
      d.pins.out = OUT(0, 0, { bits: 16, sp: 1, spots: [] });
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        const k = j * 4 + i, x = ax(i), y = ay(j), s = 0.4;
        d.parts.push({ id: 'x' + k, def: 'and', x, y, s });
        const lx = 560 + D.pick2.pins['l' + i].x * .45, ly = 70 + 560 * .45, colx = x + 80 * s - 50 + 0, bx = x + 260 * s;
        const laneY = 350 + (i < 2 ? i : 3 - i) * 12 + (i < 2 ? 0 : 0);
        d.wires.push({ from: 'low.l' + i, to: 'x' + k + '.a', pts: [[lx, ly], [lx, laneY], [x - 22, laneY], [x - 22, y - 34], [x + 80 * s, y - 34], [x + 80 * s, y]] });
        const hx = 40 + D.pick2.pins['l' + j].x * .45;
        d.wires.push({ from: 'high.l' + j, to: 'x' + k + '.b', pts: [[hx, ly], [hx, y - 18], [bx, y - 18], [bx, y]] });
        const ox = x + 170 * s, oy = y + 420 * s;
        const ex = d.w - 40, ey = 0;
        d.wires.push({ from: 'x' + k + '.out', to: 'out[' + k + ']', spot: k, pts: [[ox, oy], [ox, oy + 16 + i * 10]] });
      }
      // the sixteen lines leave along the bottom
      const by = d.h, sp = 60, x0 = d.w / 2 - 7.5 * sp;
      d.pins.out = OUT(d.w / 2, by, { bits: 16, sp: -sp });
      d.wires.forEach(w => { if (w.spot === undefined) return;
        const k = w.spot, i = k % 4, j = k >> 2, last = w.pts[1], gx = ax(i) + 170 * .4 + 74 + j * 14, tx = pinAt(d.pins.out, k)[0], ly = ay(3) + 420 * .4 + 90 + (15 - k) * 9;
        w.pts = [w.pts[0], last, [gx, last[1]], [gx, ly], [tx, ly], [tx, by]]; delete w.spot; });
      def('pick4', d);
    })();
    // "let through": adds a value to a shared line only while its own line is on
    def('tap', {
      name: 'let through', short: 'tap', w: 440, h: 330, tint: 2,
      pins: { value: IN(60, 0), line: IN(0, 40, { edge: 'left' }), above: IN(370, 0), below: OUT(370, 330) },
      parts: [{ id: 'and', def: 'and', x: 40, y: 80, s: 0.34 }, { id: 'or', def: 'or', x: 250, y: 130, s: 0.34 }],
      wires: [
        { from: 'value', to: 'and.a', pts: [[60, 0], [60, 60], [67.2, 60], [67.2, 80]] },
        { from: 'line', to: 'and.b', pts: [[0, 40], [128.4, 40], [128.4, 80]] },
        { from: 'and.out', to: 'or.a', pts: [[97.8, 222.8], [97.8, 245], [215, 245], [215, 110], [277.2, 110], [277.2, 130]] },
        { from: 'above', to: 'or.b', pts: [[370, 0], [370, 100], [338.4, 100], [338.4, 130]] },
        { from: 'or.out', to: 'below', pts: [[307.8, 272.8], [307.8, 300], [370, 300], [370, 330]] }]
    });
    // one digit of one row of memory: a cell, and the gates that let it speak
    def('membit', {
      name: 'memory cell', short: 'cell', w: 440, h: 440, tint: 7, face: 'cell',
      pins: { data: IN(24, 0), above: IN(414, 0), row: IN(0, 40, { edge: 'left' }), write: IN(0, 70, { edge: 'left' }), below: OUT(414, 440) },
      parts: [{ id: 'cell', def: 'cell', x: 44, y: 110, s: 0.42 }, { id: 'tap', def: 'tap', x: 250, y: 200, s: 0.4 }],
      wires: [
        { from: 'data', to: 'cell.data', pts: [[24, 0], [24, 92], [90.2, 92], [90.2, 110]] },
        { from: 'write', to: 'cell.write', pts: [[0, 70], [182.6, 70], [182.6, 110]] },
        { from: 'cell.out', to: 'tap.value', pts: [[90.2, 336.8], [90.2, 370], [238, 370], [238, 180], [274, 180], [274, 200]] },
        { from: 'row', to: 'tap.line', pts: [[0, 40], [246, 40], [246, 216], [250, 216]] },
        { from: 'above', to: 'tap.above', pts: [[414, 0], [414, 180], [398, 180], [398, 200]] },
        { from: 'tap.below', to: 'below', pts: [[398, 332], [398, 370], [414, 370], [414, 440]] }]
    });
    // one digit of the row that is not cells but buttons
    def('buttonbit', {
      name: 'button wire', short: 'button', w: 440, h: 440, tint: 2, face: 'button',
      pins: { value: IN(24, 0), above: IN(414, 0), row: IN(0, 40, { edge: 'left' }), below: OUT(414, 440) },
      parts: [{ id: 'tap', def: 'tap', x: 110, y: 110, s: 0.7 }],
      wires: [
        { from: 'value', to: 'tap.value', pts: [[24, 0], [24, 85], [152, 85], [152, 110]] },
        { from: 'row', to: 'tap.line', pts: [[0, 40], [70, 40], [70, 138], [110, 138]] },
        { from: 'above', to: 'tap.above', pts: [[414, 0], [414, 90], [369, 90], [369, 110]] },
        { from: 'tap.below', to: 'below', pts: [[369, 341], [369, 380], [414, 380], [414, 440]] }]
    });
    const HEAD = 420, BIT = 440;
    function memrow(id, bit, o) {
      const W = HEAD + 16 * BIT, bx = i => HEAD + (15 - i) * BIT, mid = HEAD + 8 * BIT;
      const pinX = off => mid - BIT / 2 + off;   // centre of a 16-wide pin whose bits line up with the cells
      const d = { name: o.name, short: o.short, w: W, h: BIT, tint: 9, face: 'memrow', over: true,
        pins: { block: IN(0, 60, { edge: 'left' }), row: IN(0, 100, { edge: 'left' }), above: IN(pinX(414), 0, { bits: 16, sp: BIT }), below: OUT(pinX(414), BIT, { bits: 16, sp: BIT }) },
        parts: [{ id: 'here', def: 'and', x: 40, y: 150, s: 0.42 }], wires: [] };
      d.pins[o.data] = IN(pinX(24), 0, { bits: 16, sp: BIT });
      d.wires.push({ from: 'block', to: 'here.a', pts: [[0, 60], [73.6, 60], [73.6, 150]] }, { from: 'row', to: 'here.b', pts: [[0, 100], [149.2, 100], [149.2, 150]] });
      if (!o.buttons) {
        d.pins.write = IN(0, 20, { edge: 'left' });
        d.parts.push({ id: 'writeHere', def: 'and', x: 225, y: 150, s: 0.42 });
        d.wires.push({ from: 'write', to: 'writeHere.b', pts: [[0, 20], [334.2, 20], [334.2, 150]] },
          { from: 'here.out', to: 'writeHere.a', pts: [[111.4, 326.4], [111.4, 352], [205, 352], [205, 120], [258.6, 120], [258.6, 150]] });
      }
      for (let i = 15; i >= 0; i--) {
        const x = bx(i);
        d.parts.push({ id: 'b' + i, def: bit, x, y: 0, s: 1 });
        d.wires.push({ from: o.data + '[' + i + ']', to: 'b' + i + '.' + o.data, pts: [] }, { from: 'above[' + i + ']', to: 'b' + i + '.above', pts: [] },
          { from: 'b' + i + '.below', to: 'below[' + i + ']', pts: [] });
        const px = i === 15 ? null : bx(i + 1);
        d.wires.push({ from: 'here.out', to: 'b' + i + '.row', pts: px === null ? [[111.4, 326.4], [111.4, 352], [205, 352], [205, 40], [x, 40]] : [[px, 40], [x, 40]] });
        if (!o.buttons) d.wires.push({ from: 'writeHere.out', to: 'b' + i + '.write', pts: px === null ? [[296.4, 326.4], [296.4, 352], [395, 352], [395, 70], [x, 70]] : [[px, 70], [x, 70]] });
      }
      return def(id, d);
    }
    memrow('memrow', 'membit', { name: 'row of memory', short: 'row', data: 'data' });
    memrow('buttonrow', 'buttonbit', { name: 'row of buttons', short: 'buttons', data: 'value', buttons: true });

    // sixteen rows, and a row of ORs that joins their answer to the answer of the blocks before
    function memblock(id, o) {
      const L = 420, W = L + HEAD + 16 * BIT + 60, T = 60, RH = BIT, B = T + 16 * RH;
      const mid = L + HEAD + 8 * BIT, pinX = off => mid - BIT / 2 + off;
      const d = { name: o.name || 'sixteen rows', short: 'rows', w: W, h: B + 860, tint: 0, face: 'memblock', over: true,
        pins: {
          data: IN(pinX(24), 0, { bits: 16, sp: BIT }), row: IN(0, B + 60, { bits: 16, sp: 0, edge: 'left', stack: 22 }), block: IN(0, B + 440, { edge: 'left' }), write: IN(0, B + 480, { edge: 'left' }),
          before: IN(0, B + 560, { bits: 16, edge: 'left', stack: 16, sp: 0 }), out: OUT(W, B + 560, { bits: 16, edge: 'right', stack: 16, sp: 0 })
        }, parts: [], wires: [], L, HEAD, T, BIT };
      for (let r = 0; r < 16; r++) {
        const y = T + r * RH, isB = o.buttons === r;
        d.parts.push({ id: 'r' + r, def: isB ? 'buttonrow' : 'memrow', x: L, y, s: 1 });
        const lane = 24 + r * 22;
        d.wires.push({ from: 'row[' + r + ']', to: 'r' + r + '.row', pts: [[0, B + 60 + stackAt(r, 22)], [lane, B + 60 + stackAt(r, 22)], [lane, y + 100], [L, y + 100]] });
        const below = r === 15 ? B + 440 : T + (r + 1) * RH + 60;
        d.wires.push({ from: 'block', to: 'r' + r + '.block', pts: r === 15 ? [[0, below], [380, below], [380, y + 60], [L, y + 60]] : [[380, below], [380, y + 60], [L, y + 60]] });
        if (!isB) d.wires.push({ from: 'write', to: 'r' + r + '.write', pts: r === 15 ? [[0, B + 480], [400, B + 480], [400, y + 20], [L, y + 20]] : [[400, T + (r + (o.buttons === r + 1 ? 2 : 1)) * RH + 20], [400, y + 20], [L, y + 20]] });
        d.wires.push(r === 0 ? { from: 'off', to: 'r0.above[0]', pts: [] } : { from: 'r' + (r - 1) + '.below', to: 'r' + r + '.above', pts: [] });
        if (r === 0) for (let i = 1; i < 16; i++) d.wires.push({ from: 'off', to: 'r0.above[' + i + ']', pts: [] });
        if (!isB) d.wires.push({ from: 'data', to: 'r' + r + '.data', columns: true, y0: r === 0 ? 0 : T + (o.buttons === r - 1 ? r - 2 : r - 1) * RH + 1, y1: y });
      }
      for (let i = 0; i < 16; i++) {
        const x = L + HEAD + (15 - i) * BIT + 150, s = 0.6, y = B + 40;
        d.parts.push({ id: 'or' + i, def: 'or', x, y, s });
        const cx = L + HEAD + (15 - i) * BIT + 414;
        d.wires.push({ from: 'r15.below[' + i + ']', to: 'or' + i + '.b', pts: [[cx, B], [cx, B + 20], [x + 260 * s, B + 20], [x + 260 * s, y]] });
        const ly = B + 560 + stackAt(i, 16), oy = ly;
        d.wires.push({ from: 'before[' + i + ']', to: 'or' + i + '.a', pts: [[0, ly], [x - 70, ly], [x - 70, B + 20], [x + 80 * s, B + 20], [x + 80 * s, y]] });
        d.wires.push({ from: 'or' + i + '.out', to: 'out[' + i + ']', pts: [[x + 170 * s, y + 420 * s], [x + 170 * s, oy], [W, oy]] });
      }
      if (o.buttons !== undefined) {
        d.pins.buttons = IN(pinX(24) + 60, 0, { bits: 16, sp: BIT });
        d.wires.push({ from: 'buttons', to: 'r' + o.buttons + '.value', columns: true, jog: 60, y0: 0, y1: T + o.buttons * RH });
      }
      return def(id, d);
    }
    memblock('memblock', {});
    memblock('memblockB', { buttons: 15 });

    (function () {
      const BS = 0.1, bw = D.memblock.w * BS, bh = D.memblock.h * BS, LEFT = 330, GAPX = 12, TOP = 150, RP = bh + TOP;
      const d = { name: 'memory', w: LEFT + 8 * (bw + GAPX) + 60, h: 2 * RP + 40, tint: 0, face: 'memory', parts: [], wires: [], pins: {} };
      const bx = b => LEFT + (b % 8) * (bw + GAPX), by = b => TOP + (b >> 3) * RP;
      const W = d.w;
      d.pins.row = IN(120, d.h, { bits: 8, sp: 4 });
      d.pins.data = IN(210, d.h, { bits: 16, sp: 2 });
      d.pins.write = IN(262, d.h);
      d.pins.buttons = IN(LEFT + 6 * (bw + GAPX) + 400, 0, { bits: 16, sp: 4 });
      d.pins.out = OUT(W - 30, d.h, { bits: 16, sp: 2 });
      const ps = 0.1, pw = D.pick4.w * ps;
      d.parts.push({ id: 'blockPicker', def: 'pick4', x: 20, y: RP + 250, s: ps }, { id: 'rowPicker', def: 'pick4', x: 20, y: RP - 60, s: ps });
      const bp = d.parts[0], rp = d.parts[1];
      d.wires.push({ from: 'row[4..7]', to: 'blockPicker.in', via: [d.h - 90, 12, bp.y - 20], fan: true }, { from: 'row[0..3]', to: 'rowPicker.in', via: [d.h - 60, 6, rp.y - 20], fan: true });
      for (let b = 0; b < 16; b++) {
        d.parts.push({ id: 'k' + b, def: b === 14 ? 'memblockB' : 'memblock', x: bx(b), y: by(b), s: BS });
        const x = bx(b), y = by(b), B = 60 + 16 * BIT, row = b >> 3, first = b % 8 === 0;
        const dy = y - 58;   // the data ribbon runs above each line of blocks
        for (let i = 0; i < 16; i++) {
          const cx = x + pinAt(D.memblock.pins.data, i)[0] * BS, ly = dy + i * 3, from = first ? null : bx(b - 1) + pinAt(D.memblock.pins.data, i)[0] * BS;
          if (from === null) {
            const p = pinAt(d.pins.data, i), lane = 262 - i * 2 - 8;
            d.wires.push({ from: 'data[' + i + ']', to: 'k' + b + '.data[' + i + ']', pts: row === 1 ? [[p[0], d.h], [p[0], d.h - 30], [lane + 40, d.h - 30], [lane + 40, ly], [cx, ly], [cx, y]] : [[lane + 40, by(8) - 58 + i * 3], [lane + 40, ly], [cx, ly], [cx, y]] });
          } else d.wires.push({ from: 'data[' + i + ']', to: 'k' + b + '.data[' + i + ']', pts: [[from, ly], [cx, ly], [cx, y]] });
        }
        for (let r = 0; r < 16; r++) {
          const ey = y + (B + 60 + stackAt(r, 22)) * BS, ly = y + bh + 6 + r * 2.2 + 16, lx = x - 10 + (r % 16) * 0.35;
          const p = pinAt(D.pick4.pins.out, r), px = rp.x + p[0] * ps, py = rp.y + D.pick4.h * ps, tx = 172 + r * 3;
          const start = first ? (row === 0 ? [[px, py], [px, py + 6 + (15 - r) * 1.5], [tx, py + 6 + (15 - r) * 1.5], [tx, ly]] : [[tx, by(0) + bh + 6 + r * 2.2 + 16], [tx, ly]]) : [[bx(b - 1) - 10 + r * 0.35, ly]];
          d.wires.push({ from: 'rowPicker.out[' + r + ']', to: 'k' + b + '.row[' + r + ']', pts: start.concat([[lx, ly], [lx, ey], [x, ey]]) });
        }
        const p = pinAt(D.pick4.pins.out, b), px = bp.x + p[0] * ps, py = bp.y + D.pick4.h * ps, ey = y + (B + 440) * BS;
        const lane = y + bh + 64 + (b % 8) * 2.4, vx = 300 - (b >> 3 ? 0 : 1) * 24 + (b % 8) * 2.4;
        d.wires.push({ from: 'blockPicker.out[' + b + ']', to: 'k' + b + '.block', pts: [[px, py], [px, py + 6 + (15 - b) * 1.5], [vx, py + 6 + (15 - b) * 1.5], [vx, lane], [x - 4, lane], [x - 4, ey], [x, ey]] });
        const wy = y + (B + 480) * BS, wl = y + bh + 58;
        d.wires.push({ from: 'write', to: 'k' + b + '.write', pts: (first ? (row === 1 ? [[262, d.h], [262, wl]] : [[262, by(8) + bh + 58], [262, wl]]) : [[bx(b - 1) - 2, wl]]).concat([[x - 2, wl], [x - 2, wy], [x, wy]]) });
        // the answer passes along from block to block
        for (let i = 0; i < 16; i++) {
          const oy = y + (B + 560 + stackAt(i, 16)) * BS;
          if (b === 0) d.wires.push({ from: 'off', to: 'k0.before[' + i + ']', pts: [] });
          else if (b === 8) {
            const ry = by(0) + bh + 88 + i * 1.6, rx = W - 46 + i * 1.6, oy0 = by(0) + (B + 560 + stackAt(i, 16)) * BS;
            d.wires.push({ from: 'k7.out[' + i + ']', to: 'k8.before[' + i + ']', pts: [[bx(7) + bw, oy0], [rx, oy0], [rx, ry], [LEFT - 14 - i * 1.0, ry], [LEFT - 14 - i * 1.0, oy], [x, oy]] });
          } else d.wires.push({ from: 'k' + (b - 1) + '.out[' + i + ']', to: 'k' + b + '.before[' + i + ']', pts: [[bx(b - 1) + bw, oy], [x, oy]] });
        }
      }
      for (let i = 0; i < 16; i++) {
        const oy = by(15) + (60 + 16 * BIT + 560 + stackAt(i, 16)) * BS, p = pinAt(d.pins.out, i);
        d.wires.push({ from: 'k15.out[' + i + ']', to: 'out[' + i + ']', pts: [[bx(15) + bw, oy], [p[0], oy], [p[0], d.h]] });
        const bq = pinAt(d.pins.buttons, i), tq = pinAt(D.memblockB.pins.buttons, i), ty = 14 + i * 3, tx = bx(14) + tq[0] * BS;
        const vx = bx(14) - 9 + i * 0.3, ty2 = by(14) - 8;
        d.wires.push({ from: 'buttons[' + i + ']', to: 'k14.buttons[' + i + ']', pts: [[bq[0], 0], [bq[0], ty], [vx, ty], [vx, by(14) - 66 + i * .4], [tx, by(14) - 66 + i * .4], [tx, by(14)]] });
      }
      def('memory', d);
    })();

    /* Step 12: the processor */

    // on when every digit is off
    (function () {
      const d = { name: 'zero test', w: 16 * 230 + 80, h: 1400, tint: 3, pins: {}, parts: [], wires: [] };
      const s = 0.44, pw = 340 * s, ph = 420 * s;
      d.pins.in = IN(d.w / 2, 0, { bits: 16, sp: LS });
      let prev = [];
      for (let i = 0; i < 16; i++) prev.push({ ref: 'in[' + i + ']', x: 40 + (15 - i) * 230 + 115, y: null, i });
      let y = 330, count = 0;
      for (let lvl = 0; prev.length > 1; lvl++) {
        const next = [];
        for (let k = 0; k < prev.length; k += 2) {
          const L = prev[k + 1], R = prev[k], cx = (L.x + R.x) / 2, id = 'or' + count++;
          d.parts.push({ id, def: 'or', x: cx - pw / 2, y, s });
          [[L, 'a', 80], [R, 'b', 260]].forEach(t => {
            const tx = cx - pw / 2 + t[2] * s;
            if (t[0].y === null) {
              const from = pinAt(d.pins.in, t[0].i), ly = 30 + laneFor(t[0].i, 16, from[0], tx) * LS;
              d.wires.push({ from: t[0].ref, to: id + '.' + t[1], pts: [[from[0], 0], [from[0], ly], [tx, ly], [tx, y]] });
            } else d.wires.push({ from: t[0].ref, to: id + '.' + t[1], pts: [[t[0].x, t[0].y], [t[0].x, y - 28], [tx, y - 28], [tx, y]] });
          });
          next.push({ ref: id + '.out', x: cx, y: y + ph });
        }
        prev = next; y += ph + 60;
      }
      const e = prev[0];
      d.parts.push({ id: 'not', def: 'not', x: e.x - 66, y, s: 0.44 });
      d.wires.push({ from: e.ref, to: 'not.a', pts: [[e.x, e.y], [e.x, y]] });
      d.h = y + 132 + 40;
      d.pins.zero = OUT(e.x, d.h);
      d.wires.push({ from: 'not.out', to: 'zero', pts: [[e.x, y + 132], [e.x, d.h]] });
      def('zerotest', d);
    })();

    // seven answers come in, one line is on, and only that answer gets out
    const SOURCES = ['get', 'sum', 'and', 'or', 'xor', 'left', 'right'];
    (function () {
      const GUT = 170, P = BIT + GUT, W = 16 * P + 200, L2 = 14, H0 = 7 * (16 * L2 + 30) + 60, TH = 350;
      const d = { name: 'switchboard', w: W, tint: 8, face: 'number', pins: {}, parts: [], wires: [] };
      const cx = i => 140 + (15 - i) * P;
      SOURCES.forEach((src, j) => {
        const px = W * (j + 0.7) / 7.4, y0 = 20 + (6 - j) * (16 * L2 + 30), ty = H0 + j * TH;
        d.pins[src] = IN(px, 0, { bits: 16, sp: LS, label: src });
        d.pins['l-' + src] = IN(0, ty + 40, { edge: 'left' });
        for (let i = 0; i < 16; i++) {
          const from = pinAt(d.pins[src], i), x = cx(i), gx = x - GUT + 30 + j * 18, ly = y0 + laneFor(i, 16, from[0], gx) * L2;
          d.parts.push({ id: src + i, def: 'tap', x, y: ty, s: 1 });
          d.wires.push({ from: src + '[' + i + ']', to: src + i + '.value', pts: [[from[0], 0], [from[0], ly], [gx, ly], [gx, ty - 12], [x + 60, ty - 12], [x + 60, ty]] });
          const pvx = i === 15 ? 0 : cx(i + 1);
          d.wires.push({ from: 'l-' + src, to: src + i + '.line', pts: [[pvx, ty + 40], [x, ty + 40]] });
          d.wires.push(j === 0 ? { from: 'off', to: src + i + '.above', pts: [] } : { from: SOURCES[j - 1] + i + '.below', to: src + i + '.above', pts: [[x + 370, ty - 20], [x + 370, ty]] });
        }
      });
      const bottom = H0 + 7 * TH;
      d.h = bottom + 16 * L2 + 40;
      d.pins.out = OUT(W / 2, d.h, { bits: 16, sp: LS });
      for (let i = 0; i < 16; i++) {
        const to = pinAt(d.pins.out, i), fx = cx(i) + 370, ly = bottom + 10 + laneFor(i, 16, to[0], fx, true) * L2;
        d.wires.push({ from: 'right' + i + '.below', to: 'out[' + i + ']', pts: [[fx, bottom - 20], [fx, ly], [to[0], ly], [to[0], d.h]] });
      }
      def('switchboard', d);
    })();

    // which switches to throw for which instruction
    (function () {
      const G = [   // id, piece, column, row, inputs
        ['read', 'not', 9.2, 0, ['turn']],
        ['adds', 'or', 0.6, 0, ['line[3]', 'line[4]']],
        ['h2', 'or', 1.8, 0, ['line[5]', 'line[6]']],
        ['h3', 'or', 3.0, 0, ['line[7]', 'line[8]']],
        ['jz', 'and', 5.0, 0, ['line[11]', 'zero']],
        ['jm', 'and', 6.2, 0, ['line[12]', 'minus']],
        ['h1', 'or', 0.2, 1, ['line[1]', 'adds.out']],
        ['h5', 'or', 3.0, 1, ['h3.out', 'line[9]']],
        ['j1', 'or', 5.6, 1, ['jz.out', 'jm.out']],
        ['h4', 'or', 1.0, 2, ['h1.out', 'h2.out']],
        ['j2', 'or', 5.0, 2, ['line[10]', 'j1.out']],
        ['h6', 'or', 1.8, 3, ['h4.out', 'h5.out']],
        ['handWrite', 'and', 2.0, 4, ['h6.out', 'turn']],
        ['putNow', 'and', 0.6, 4, ['line[2]', 'turn']],
        ['jumpNow', 'and', 5.0, 4, ['j2.out', 'turn']],
        ['fingerWrite', 'and', 6.4, 4, ['line[13]', 'turn']],
        ['resting', 'and', 7.7, 4, ['line[14]', 'turn']],
        ['stopped', 'and', 3.5, 4, ['line[0]', 'turn']],
        ['go', 'not', 10.4, 0, ['start']],
        ['p1', 'or', 9.0, 2, ['read.out', 'jumpNow.out']],
        ['placeWrite', 'or', 9.2, 4, ['p1.out', 'start']],
        ['nextTurn', 'and', 10.5, 4, ['read.out', 'go.out']]
      ];
      const PX = 260, PY = 330, s = 0.5, W = 12 * PX, TOP = 300;
      const d = { name: 'control', w: W, h: TOP + 5 * PY + 60, tint: 0, face: 'control', parts: [], wires: [], loose: true,
        pins: { line: IN(W * 0.32, 0, { bits: 16, sp: -100, names: true }), zero: IN(W * 0.63, 0), minus: IN(W * 0.67, 0), turn: IN(W * 0.8, 0), start: IN(W * 0.92, 0) } };
      const outs = { adds: 'useAdder', handWrite: 'handWrite', putNow: 'put', jumpNow: 'jump', fingerWrite: 'fingerWrite', resting: 'resting', stopped: 'stopped', placeWrite: 'placeWrite', nextTurn: 'nextTurn', go: 'go' };
      G.forEach(g => {
        const isNot = g[1] === 'not', sc = isNot ? 0.42 : s, x = g[2] * PX + 20, y = TOP + g[3] * PY;
        d.parts.push({ id: g[0], def: g[1], x, y, s: sc });
        (isNot ? ['a'] : ['a', 'b']).forEach((p, k) => d.wires.push({ from: g[4][k], to: g[0] + '.' + p }));
        if (outs[g[0]]) {
          const o = outs[g[0]], ox = x + (isNot ? 150 * sc : 170 * sc);
          d.pins[o] = OUT(g[0] === 'adds' ? 100 : g[0] === 'go' ? W - 40 : ox, d.h);
          d.wires.push({ from: g[0] + '.out', to: o });
        }
      });
      def('control', d);
    })();

    (function () {
      const S = 0.17, H = 1430;
      const d = { name: 'processor', w: 8080, h: H, tint: 0, face: 'processor', parts: [], wires: [], pins: {}, big: true };
      const put = (id, def, x, y, label, s) => { d.parts.push({ id, def, x, y, s: s || S, label }); };
      // which row of memory
      put('finger', 'reg8', 300, 90, 'finger');
      put('target', 'choose8', 300, 400, 'instruction or finger');
      put('rowChooser', 'choose8', 300, 730, 'which row');
      put('turnCell', 'double', 300, 1040, 'turn', 0.45);
      put('plus1', 'plus1', 1180, 90, 'add one');
      put('next', 'choose8', 1180, 370, 'next or jump');
      put('begin', 'pass8', 1180, 690, 'start again');
      put('place', 'reg8', 1180, 970, 'place');
      // what to do
      put('instruction', 'reg16', 2100, 90, 'instruction');
      put('picker', 'pick4', 2525, 400, 'instruction picker', 0.2);
      put('control', 'control', 2430, 810, 'control', 0.26);
      // arithmetic
      put('other', 'choose16', 3750, 90, 'other number');
      put('flip', 'flip16', 3750, 470, 'flipper');
      put('adder', 'adder16', 3750, 800, 'adder');
      put('and', 'and16', 5500, 130, 'AND', 0.085); put('or', 'or16', 5500, 430, 'OR', 0.085); put('xor', 'xor16', 5500, 730, 'XOR', 0.085);
      put('zero', 'zerotest', 5640, 1030, 'zero test', 0.12);
      put('switchboard', 'switchboard', 6680, 340, 'switchboard', 0.11);
      put('hand', 'reg16', 6440, 1010, 'hand');
      d.pins.in = IN(3660, 0, { bits: 16, sp: 2.72 });
      d.pins.clock = IN(120, 0); d.pins.start = IN(160, 0);
      d.pins.row = OUT(220, 0, { bits: 8, sp: 2.72 });
      d.pins.data = OUT(8030, 0, { bits: 16, sp: 2.72 });
      d.pins.write = OUT(190, 0);
      d.pins.resting = OUT(80, 0); d.pins.stopped = OUT(50, 0);
      d.wires = [
        { from: 'in', to: 'instruction.in', via: [24] }, { from: 'in', to: 'other.a', via: [24] },
        { from: 'instruction.out[0..7]', to: 'other.b[0..7]', via: [345, 3625, 64], fan: true },
        { from: 'instruction.out[12..15]', to: 'picker.in', via: [372], fan: true },
        { from: 'instruction.out[0..7]', to: 'target.a', via: [345, 2010, 330], fan: true },
        { from: 'instruction.out[11]', to: 'target.pick', via: [364, 1985, 352, 280], end: 'left' },
        { from: 'instruction.out[10]', to: 'other.pick', via: [382, 3700], end: 'left' },
        { from: 'other.out[0..7]', to: 'finger.in', via: [415, 3585, 66], fan: true },
        { from: 'finger.out', to: 'target.b', via: [300] },
        { from: 'target.out', to: 'rowChooser.b', via: [660] }, { from: 'target.out', to: 'next.b', via: [660, 1110, 340] },
        { from: 'place.out', to: 'rowChooser.a', via: [1200, 1085, 690] }, { from: 'place.out', to: 'plus1.in', via: [1200, 1965, 66] },
        { from: 'plus1.out', to: 'next.a', via: [290] }, { from: 'next.out', to: 'begin.in', via: [630] }, { from: 'begin.out', to: 'place.in', via: [915] },
        { from: 'rowChooser.out', to: 'row', via: [985, 220] },
        { from: 'picker.out', to: 'control.line', via: [765], fan: true },
        { from: 'control.placeWrite', to: 'place.write', via: [1395, 1140], end: 'left' },
        { from: 'control.go', to: 'begin.line', via: [1405, 1128], end: 'left' },
        { from: 'control.jump', to: 'next.pick', via: [1385, 1152], end: 'left' },
        { from: 'control.nextTurn', to: 'turnCell.data', via: [1375, 560, 1015] },
        { from: 'turnCell.out', to: 'control.turn', via: [1320, 2075, 782] },
        { from: 'turnCell.out', to: 'rowChooser.pick', via: [1320, 270], end: 'left' },
        { from: 'control.fingerWrite', to: 'finger.write', via: [1365, 255], end: 'left' },
        { from: 'control.put', to: 'write', via: [1355, 190] },
        { from: 'control.resting', to: 'resting', via: [1412, 80] }, { from: 'control.stopped', to: 'stopped', via: [1420, 50] },
        { from: 'control.read', to: 'instruction.write', via: [1345, 2050], end: 'left' },
        { from: 'start', to: 'control.start', via: [1426, 3330, 792] },
        { from: 'clock', to: 'place.clock', via: [1308, 1165], end: 'left' }, { from: 'clock', to: 'finger.clock', via: [40, 240], end: 'left' },
        { from: 'clock', to: 'instruction.clock', via: [1308, 2035], end: 'left' }, { from: 'clock', to: 'hand.clock', via: [1360, 6402], end: 'left' },
        { from: 'clock', to: 'turnCell.clock', via: [1308, 520, 1024] },
        { from: 'control.handWrite', to: 'hand.write', via: [1350, 6390], end: 'left' },
        { from: 'other.out', to: 'flip.in', via: [415] }, { from: 'flip.out', to: 'adder.b', via: [735] },
        { from: 'picker.out[4]', to: 'flip.flip', via: [770, 5245], end: 'right' }, { from: 'picker.out[4]', to: 'adder.c', via: [770, 5245], end: 'right' },
        { from: 'hand.out', to: 'adder.a', via: [1300, 5330, 768] },
        { from: 'hand.out', to: 'zero.in', via: [1300, 5450, 990] },
        { from: 'zero.zero', to: 'control.zero', via: [1226, 3410, 786] }, { from: 'hand.out[15]', to: 'control.minus', via: [1322, 3425, 778] },
        { from: 'hand.out', to: 'and.a', via: [1300, 6262, 100] }, { from: 'hand.out', to: 'or.a', via: [1300, 6262, 400] }, { from: 'hand.out', to: 'xor.a', via: [1300, 6262, 700] },
        { from: 'hand.out', to: 'data', via: [1300, 8030] },
        { from: 'other.out', to: 'and.b', via: [415, 5285, 45] }, { from: 'other.out', to: 'or.b', via: [415, 5285, 308] }, { from: 'other.out', to: 'xor.b', via: [415, 5285, 606] },
        { from: 'other.out', to: 'switchboard.get', via: [415, 5285, 45, 6560, 300] },
        { from: 'adder.sum', to: 'switchboard.sum', via: [1140, 5390, 1256, 6330, 252] },
        { from: 'and.out', to: 'switchboard.and', via: [354, 6505, 204] }, { from: 'or.out', to: 'switchboard.or', via: [652, 6450, 156] }, { from: 'xor.out', to: 'switchboard.xor', via: [920, 6390, 108] },
        { from: 'hand.out[0..14]', to: 'switchboard.left[1..15]', via: [1300, 7960, 156] }, { from: 'off', to: 'switchboard.left[0]', pts: [] },
        { from: 'hand.out[1..15]', to: 'switchboard.right[0..14]', via: [1300, 7960, 204] }, { from: 'off', to: 'switchboard.right[15]', pts: [] },
        { from: 'switchboard.out', to: 'hand.in', via: [920] }
      ];
      for (let i = 8; i < 16; i++) d.wires.push({ from: 'off', to: 'other.b[' + i + ']', pts: [] });
      [['get', 'picker.out[1]'], ['sum', 'control.useAdder'], ['and', 'picker.out[5]'], ['or', 'picker.out[6]'], ['xor', 'picker.out[7]'], ['left', 'picker.out[8]'], ['right', 'picker.out[9]']]
        .forEach((l, i) => d.wires.push({ from: l[1], to: 'switchboard.l-' + l[0], via: l[0] === 'sum' ? [1340, 6660] : [770, 3540 - i * 7, 1268 + i * 4, 6616 + i * 6], end: 'left' }));
      def('processor', d);
      D.control.pins.read = OUT(D.control.w - 200, D.control.h);
      D.control.wires.push({ from: 'read.out', to: 'read' });
    })();

    /* Everything. The loading desk is how a program gets into memory: while "load" is on, memory
       listens to the desk and not to the processor. */
    (function () {
      const d = { name: 'computer', w: D.memory.w + 200, tint: 0, face: 'computer', parts: [], wires: [], pins: {}, big: true };
      const PY = D.memory.h + 480, PS = D.memory.w / D.processor.w;
      d.parts.push({ id: 'memory', def: 'memory', x: 100, y: 100, s: 1, label: 'memory' }, { id: 'cpu', def: 'processor', x: 100, y: PY, s: PS, label: 'processor' });
      d.h = PY + D.processor.h * PS + 100;
      const DY = D.memory.h + 170, S = 0.17 * PS;
      d.parts.push({ id: 'loadRow', def: 'choose8', x: 700, y: DY, s: S, label: 'loading desk: row' }, { id: 'loadData', def: 'choose16', x: 1900, y: DY, s: S, label: 'loading desk: number' },
        { id: 'loadWrite', def: 'chooser', x: 3800, y: DY, s: 0.4, label: 'loading desk: write' }, { id: 'pulse', def: 'and', x: 4200, y: DY, s: 0.5 });
      const W = d.w;
      d.pins.clock = IN(0, PY - 40, { edge: 'left' }); d.pins.start = IN(0, PY - 60, { edge: 'left' });
      d.pins.load = IN(W, DY - 60, { edge: 'right' }); d.pins.loadRow = IN(W, DY - 40, { bits: 8, edge: 'right', stack: 2, sp: 0 });
      d.pins.loadData = IN(W, DY - 100, { bits: 16, edge: 'right', stack: 2, sp: 0 }); d.pins.loadWrite = IN(W, DY - 20, { edge: 'right' });
      d.pins.buttons = IN(100 + D.memory.pins.buttons.x, 0, { bits: 16, sp: 4 });
      d.pins.resting = OUT(0, PY - 100, { edge: 'left' }); d.pins.stopped = OUT(0, PY - 120, { edge: 'left' });
      const my = 100 + D.memory.h;
      d.wires = [
        { from: 'buttons', to: 'memory.buttons', via: [50] },
        { from: 'clock', to: 'cpu.clock' }, { from: 'start', to: 'cpu.start' },
        { from: 'cpu.row', to: 'loadRow.a', via: [PY - 90, 640, DY - 20] }, { from: 'cpu.data', to: 'loadData.a', via: [PY - 60, 1840, DY - 30] },
        { from: 'cpu.write', to: 'pulse.a', via: [PY - 30, 4120, DY - 12] }, { from: 'clock', to: 'pulse.b', pts: [[0, PY - 40], [4400, PY - 40], [4400, DY - 12], [4330, DY - 12], [4330, DY]] },
        { from: 'pulse.out', to: 'loadWrite.a', via: [DY + 260, 3780, DY - 12] },
        { from: 'loadWrite.out', to: 'memory.write', via: [DY + 270, 562, my + 20] }, { from: 'loadRow.out', to: 'memory.row', via: [DY + 250, 420, my + 40] }, { from: 'loadData.out', to: 'memory.data', via: [DY + 262, 510, my + 30] },
        { from: 'memory.out', to: 'cpu.in', via: [PY - 70] },
        { from: 'load', to: 'loadRow.pick', pts: [[W, DY - 60], [680, DY - 60], [680, DY + D.choose8.pins.pick.y * S], [700, DY + D.choose8.pins.pick.y * S]] },
        { from: 'load', to: 'loadData.pick', pts: [[1880, DY - 60], [1880, DY + D.choose16.pins.pick.y * S], [1900, DY + D.choose16.pins.pick.y * S]] },
        { from: 'load', to: 'loadWrite.pick', pts: [[3888, DY - 60], [3888, DY]] },
        { from: 'loadWrite', to: 'loadWrite.b', pts: [[W, DY - 20], [3944, DY - 20], [3944, DY]] },
        { from: 'loadRow', to: 'loadRow.b', side: true, y: DY - 40 }, { from: 'loadData', to: 'loadData.b', side: true, y: DY - 100 },
        { from: 'cpu.resting', to: 'resting' }, { from: 'cpu.stopped', to: 'stopped' }
      ];
      def('computer', d);
    })();

    addBench(def, D, IN, OUT, strip);
    return D;
  }

  function stackAt(k, sp) { return k * sp; }

  function XOR4_PARTS() {
    return [{ id: 'n1', def: 'nand', x: 165, y: 85, s: 1.1 }, { id: 'n2', def: 'nand', x: 45, y: 230, s: 1.1 }, { id: 'n3', def: 'nand', x: 285, y: 230, s: 1.1 }, { id: 'n4', def: 'nand', x: 165, y: 375, s: 1.1 }];
  }
  function CHOOSER4_PARTS() {
    return [{ id: 'n0', def: 'nand', x: 165, y: 85, s: 1.1 }, { id: 'n1', def: 'nand', x: 40, y: 250, s: 1.1 }, { id: 'n2', def: 'nand', x: 290, y: 250, s: 1.1 }, { id: 'n3', def: 'nand', x: 165, y: 410, s: 1.1 }];
  }

  /* Pieces that only appear on the bench, not in the computer. */
  function addBench(def, D, IN, OUT) {
    def('xor4', { name: 'XOR', w: 440, h: 520, tint: 4, pins: { a: IN(110, 0), b: IN(330, 0), out: OUT(220, 520) }, parts: XOR4_PARTS(),
      wires: [['a', 'n1.a'], ['b', 'n1.b'], ['a', 'n2.a'], ['n1.out', 'n2.b'], ['n1.out', 'n3.a'], ['b', 'n3.b'], ['n2.out', 'n4.a'], ['n3.out', 'n4.b'], ['n4.out', 'out']] });
    def('chooser4', { name: 'chooser', w: 440, h: 560, tint: 8, pins: { a: IN(80, 0), pick: IN(220, 0), b: IN(360, 0), out: OUT(220, 560) }, parts: CHOOSER4_PARTS(),
      wires: [['pick', 'n0.a'], ['pick', 'n0.b'], ['a', 'n1.a'], ['n0.out', 'n1.b'], ['pick', 'n2.a'], ['b', 'n2.b'], ['n1.out', 'n3.a'], ['n2.out', 'n3.b'], ['n3.out', 'out']] });

    /* Step 7: four digits */
    const X = i => 20 + (3 - i) * 190, FS = 0.36;
    const p4 = { c: OUT(40, 560) }, parts4 = [], w4 = [];
    for (let i = 0; i < 4; i++) {
      p4['a' + i] = IN(X(i) + 90 * FS, 0); p4['b' + i] = IN(X(i) + 230 * FS, 0); p4['s' + i] = OUT(X(i) + 330 * FS, 560);
      parts4.push({ id: 'f' + i, def: 'full', x: X(i), y: 170, s: FS });
      w4.push({ from: 'a' + i, to: 'f' + i + '.a', fixed: true }, { from: 'b' + i, to: 'f' + i + '.b', fixed: true }, { from: 'f' + i + '.sum', to: 's' + i, fixed: true });
    }
    w4.push(['f0.carry', 'f1.c'], ['f1.carry', 'f2.c'], ['f2.carry', 'f3.c'], ['f3.carry', 'c']);
    def('add4', { name: 'adder', w: 780, h: 560, tint: 6, pins: p4, parts: parts4, wires: w4 });

    const ps = { sub: IN(740, 0) }, parts = [], ws = [];
    for (let i = 0; i < 4; i++) {
      ps['a' + i] = IN(X(i) + 90 * FS, 0); ps['b' + i] = IN(X(i) + 230 * FS - 6, 0); ps['s' + i] = OUT(X(i) + 330 * FS, 640);
      parts.push({ id: 'x' + i, def: 'xor', x: X(i) + 48, y: 120, s: 0.27 }, { id: 'f' + i, def: 'full', x: X(i), y: 330, s: FS });
      ws.push({ from: 'a' + i, to: 'f' + i + '.a', fixed: true }, { from: 'b' + i, to: 'x' + i + '.a', fixed: true }, { from: 'x' + i + '.out', to: 'f' + i + '.b', fixed: true }, { from: 'f' + i + '.sum', to: 's' + i, fixed: true });
      if (i) { const x0 = X(i - 1) + 105 * FS, x1 = X(i) + 385 * FS, g = (X(i) + 460 * FS + X(i - 1)) / 2, yb = 330 + 640 * FS; ws.push({ from: 'f' + (i - 1) + '.carry', to: 'f' + i + '.c', fixed: true, pts: [[x0, yb], [x0, yb + 18], [g, yb + 18], [g, 312], [x1, 312], [x1, 330]] }); }
    }
    ws.push(['sub', 'x0.b'], ['sub', 'x1.b'], ['sub', 'x2.b'], ['sub', 'x3.b'], ['sub', 'f0.c']);
    def('sub4', { name: 'adder that can take away', w: 800, h: 640, tint: 6, pins: ps, parts, wires: ws });

    /* Step 8: the simplest loop */
    def('loop', { name: 'loop', w: 440, h: 420, tint: 3, pins: { press: IN(130, 0), out: OUT(220, 420) },
      parts: [{ id: 'or', def: 'or', x: 120, y: 110, s: 0.5 }], wires: [['press', 'or.a'], ['or.out', 'out'], ['or.out', 'or.b']] });

    /* Step 10 */
    def('blink', { name: 'blinker', w: 340, h: 360, tint: 1, pins: { out: OUT(170, 360) },
      parts: [{ id: 'not', def: 'not', x: 95, y: 90, s: 0.5 }], wires: [{ from: 'not.out', to: 'out', fixed: true }, ['not.out', 'not.a']] });

    // four digits as one ribbon
    const R4 = (o) => Object.assign({ bits: 4, sp: 14 }, o);
    (function () {
      const d = { name: 'four-digit register', short: 'register', w: 440, h: 300, tint: 7, face: 'number', pins: { in: IN(220, 0, R4()), clock: IN(0, 60, { edge: 'left' }), out: OUT(220, 300, R4()) }, parts: [], wires: [] };
      for (let i = 0; i < 4; i++) {
        const x = 20 + (3 - i) * 104, s = 0.2, px = pinAt(d.pins.in, i)[0];
        d.parts.push({ id: 'd' + i, def: 'double', x, y: 105, s });
        const lane = 12 + (x + 22 < px ? 3 - i : i) * 8, ox = x + 150 * s, lo = 240 + (x + 22 < px ? i : 3 - i) * 8;
        d.wires.push({ from: 'in[' + i + ']', to: 'd' + i + '.data', pts: [[px, 0], [px, lane], [x + 110 * s, lane], [x + 110 * s, 105]] },
          { from: 'clock', to: 'd' + i + '.clock', pts: [[i === 3 ? 0 : x - 104 + 330 * s, 60], [x + 330 * s, 60], [x + 330 * s, 105]] },
          { from: 'd' + i + '.out', to: 'out[' + i + ']', pts: [[ox, 217], [ox, lo], [px, lo], [px, 300]] });
      }
      def('reg4', d);
      const e = { name: 'four-digit adder', short: 'adder', w: 440, h: 330, tint: 6, face: 'adder', pins: { a: IN(110, 0, R4()), b: IN(330, 0, R4()), sum: OUT(220, 330, R4()) }, parts: [], wires: [] };
      for (let i = 0; i < 4; i++) {
        const x = 20 + (3 - i) * 104, s = 0.18, y = 150, bottom = y + 640 * s;
        e.parts.push({ id: 'd' + i, def: 'full', x, y, s });
        ['a', 'b'].forEach((p, j) => { const px = pinAt(e.pins[p], i)[0], tx = x + D.full.pins[p].x * s, lane = 14 + j * 52 + (tx < px ? 3 - i : i) * 10;
          e.wires.push({ from: p + '[' + i + ']', to: 'd' + i + '.' + p, pts: [[px, 0], [px, lane], [tx, lane], [tx, y]] }); });
        const ox = x + 330 * s, qx = pinAt(e.pins.sum, i)[0], lo = bottom + 24 + (ox < qx ? i : 3 - i) * 8;
        e.wires.push({ from: 'd' + i + '.sum', to: 'sum[' + i + ']', pts: [[ox, bottom], [ox, lo], [qx, lo], [qx, 330]] });
        if (i === 0) e.wires.push({ from: 'off', to: 'd0.c', pts: [] });
        else { const cx = x + 385 * s, fx = x + 104 + 105 * s; e.wires.push({ from: 'd' + (i - 1) + '.carry', to: 'd' + i + '.c', pts: [[fx, bottom], [fx, bottom + 10], [x + 96, bottom + 10], [x + 96, y - 14], [cx, y - 14], [cx, y]] }); }
      }
      def('adder4', e);
      def('one4', { name: 'the number one', short: 'one', w: 200, h: 120, tint: 9, face: 'number', pins: { out: OUT(100, 120, R4()) }, parts: [],
        wires: [{ from: 'on', to: 'out[0]', pts: [] }, { from: 'off', to: 'out[1]', pts: [] }, { from: 'off', to: 'out[2]', pts: [] }, { from: 'off', to: 'out[3]', pts: [] }] });
      def('counter', { name: 'counter', w: 520, h: 640, tint: 0, pins: { tick: IN(80, 0), out: OUT(400, 640, R4({ sp: 20 })) },
        parts: [{ id: 'one', def: 'one4', x: 300, y: 50, s: 0.8 }, { id: 'adder', def: 'adder4', x: 150, y: 210, s: 0.64 }, { id: 'register', def: 'reg4', x: 150, y: 470, s: 0.5 }],
        wires: [{ from: 'tick', to: 'register.clock', fixed: true, pts: [[80, 0], [80, 500], [150, 500]] }, ['one.out', 'adder.b'], ['adder.sum', 'register.in'], ['register.out', 'adder.a'], ['register.out', 'out']] });
    })();
  }

  /* What is inside the NAND, and the very first panel. Drawn and worked out by Sim.settleSwitches. */
  const SWITCHES = {
    switch: {
      name: 'electric switch', w: 480, h: 440,
      pins: { button: { x: 130, y: 0, io: 'in' }, lamp: { x: 390, y: 440, io: 'out' } },
      parts: [{ id: 'plus', type: 'plus', x: 390, y: 60, terms: { end: [0, 22] } }, { id: 's', type: 'switch', x: 190, y: 170, w: 150, h: 130, upright: true, terms: { control: [40, 0], one: [150, 30], two: [150, 100] }, dirs: { one: [1, 0], two: [1, 0] } }],
      wires: [['button', 's.control'], ['plus.end', 's.one'], ['s.two', 'lamp']]
    },
    nand: {
      name: 'NAND', w: 560, h: 420,
      pins: { a: { x: 175, y: 0, io: 'in' }, b: { x: 335, y: 0, io: 'in' }, out: { x: 470, y: 420, io: 'out' } },
      parts: [
        { id: 'minus', type: 'minus', x: 40, y: 230, terms: { end: [30, 0] }, dirs: { end: [1, 0] } },
        { id: 's1', type: 'switch', x: 120, y: 160, w: 110, h: 100, terms: { control: [55, 0], one: [0, 70], two: [110, 70] }, dirs: { one: [-1, 0], two: [1, 0] } },
        { id: 's2', type: 'switch', x: 280, y: 160, w: 110, h: 100, terms: { control: [55, 0], one: [0, 70], two: [110, 70] }, dirs: { one: [-1, 0], two: [1, 0] } },
        { id: 'weak', type: 'weak', x: 470, y: 60, terms: { end: [0, 110] }, dirs: { end: [-1, 0] } }],
      wires: [['a', 's1.control'], ['b', 's2.control'], ['minus.end', 's1.one'], ['s1.two', 's2.one'], ['s2.two', 'weak.end'], ['weak.end', 'out']],
      fixedWires: [['weak.end', 'out']]
    }
  };

  /* ---------- from description to gates ---------- */

  function compile(defs, id, cache, opts) {
    cache = cache || {};
    opts = opts || {};
    if (cache[id]) return cache[id];
    const def = defs[id];
    if (!def) throw new Error('no piece called ' + id);
    if (id === 'nand') return cache[id] = { id, def, ports: { a: 0, b: 1, out: 2 }, nPorts: 3, inner: 0, total: 0, kids: [], wireNets: [], nands: 1 };

    // every bit of every pin is a spot; wires join spots
    const spots = {}, up = [];
    let n = 0;
    const add = (name, bits) => { spots[name] = n; for (let i = 0; i < bits; i++) up.push(n + i); n += bits; };
    add('off', 1); add('on', 1);
    for (const p in def.pins) add(p, def.pins[p].bits || 1);
    def.parts.forEach(part => { const c = defs[part.def]; for (const p in c.pins) add(part.id + '.' + p, c.pins[p].bits || 1); });
    const find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    const spotOf = (r, bit) => r.pin === 'off' && !r.part ? 0 : r.pin === 'on' && !r.part ? 1 : spots[(r.part ? r.part + '.' : '') + r.pin] + bit;
    const wireBits = def.wires.map(w => {
      const f = parseRef(w.from), t = parseRef(w.to);
      const fb = f.pin === 'on' || f.pin === 'off' ? null : bitsOf(defs, def, f), tb = bitsOf(defs, def, t);
      if (fb && fb.length !== tb.length) throw new Error(id + ': ' + w.from + ' and ' + w.to + ' have different widths');
      return tb.map((b, k) => { const s = spotOf(f, fb ? fb[k] : 0), e = spotOf(t, b); up[find(s)] = find(e); return s; });
    });

    // a piece may join one of its pins straight to + or -, or to another of its pins
    const through = new Set();
    def.parts.forEach(part => {
      const c = compile(defs, part.def, cache, opts), at = [];
      for (const p in c.ports) for (let i = 0; i < (defs[part.def].pins[p].bits || 1); i++) at[c.ports[p] + i] = spots[part.id + '.' + p] + i;
      (c.aliases || []).forEach(a => { through.add(at[a[0]]); up[find(at[a[0]])] = find(a[1] === OFF ? 0 : a[1] === ON ? 1 : at[a[1]]); });
    });

    // which parts matter: follow the wires backwards from the panel's outputs
    let parts = def.parts;
    const driver = {};
    parts.forEach(part => { const c = defs[part.def]; for (const p in c.pins) if (c.pins[p].io === 'out') for (let i = 0; i < (c.pins[p].bits || 1); i++) {
      if (through.has(spots[part.id + '.' + p] + i)) continue;
      const r = find(spots[part.id + '.' + p] + i);
      if (driver[r] !== undefined) throw new Error(id + ': two outputs on one wire at ' + part.id + '.' + p);
      driver[r] = part.id;
    } });
    if (def.byReader && !opts.keepAll) {
      const need = new Set(), todo = [];
      const want = r => { if (driver[r] && !need.has(driver[r])) { need.add(driver[r]); todo.push(driver[r]); } };
      for (const p in def.pins) if (def.pins[p].io === 'out') for (let i = 0; i < (def.pins[p].bits || 1); i++) want(find(spots[p] + i));
      while (todo.length) { const part = def.partById[todo.pop()], c = defs[part.def]; for (const p in c.pins) if (c.pins[p].io === 'in') for (let i = 0; i < (c.pins[p].bits || 1); i++) want(find(spots[part.id + '.' + p] + i)); }
      parts = parts.filter(p => need.has(p.id));
    }

    const local = {}, ports = {};
    let count = 0;
    local[find(0)] = OFF; local[find(1)] = ON;
    if (find(0) === find(1)) throw new Error(id + ': + joined to -');
    const aliases = [];
    for (const p in def.pins) { ports[p] = count; for (let i = 0; i < (def.pins[p].bits || 1); i++) { const r = find(spots[p] + i); if (local[r] === undefined) local[r] = count; else aliases.push([count, local[r]]); count++; } }
    const nPorts = count;
    let inner = 0;
    parts.forEach(part => { const c = defs[part.def]; for (const p in c.pins) if (c.pins[p].io === 'out') for (let i = 0; i < (c.pins[p].bits || 1); i++) {
      const r = find(spots[part.id + '.' + p] + i);
      if (local[r] === undefined) local[r] = nPorts + inner++;
    } });
    const netOf = s => { const l = local[find(s)]; return l === undefined ? OFF : l; };   // a wire joined to nothing is off

    let offset = inner, nands = 0;
    const kids = parts.map(part => {
      const c = compile(defs, part.def, cache, opts), map = new Int32Array(c.nPorts);
      for (const p in c.ports) for (let i = 0; i < (defs[part.def].pins[p].bits || 1); i++) map[c.ports[p] + i] = netOf(spots[part.id + '.' + p] + i);
      const k = { part, c, map, offset };
      offset += c.total; nands += c.nands;
      return k;
    });
    const kidById = {};
    kids.forEach((k, i) => { kidById[k.part.id] = i; });
    return cache[id] = { id, def, ports, nPorts, inner, total: offset, kids, kidById, nands, aliases, wireNets: wireBits.map(bits => Int32Array.from(bits, netOf)), spotNet: (name, bit) => netOf(spots[name] + (bit || 0)) };
  }

  /* A piece in its place in a real circuit: knows which wire of the circuit each of its nets is. */
  function Inst(c, base, ports, part) { this.c = c; this.base = base; this.ports = ports; this.part = part || null; this.kids = null; }
  Inst.prototype.net = function (local) { return local < 0 ? (local === OFF ? 0 : 1) : local < this.c.nPorts ? this.ports[local] : this.base + local - this.c.nPorts; };
  Inst.prototype.kid = function (i) {
    if (!this.kids) this.kids = new Array(this.c.kids.length);
    if (this.kids[i]) return this.kids[i];
    const k = this.c.kids[i], ports = new Int32Array(k.map.length);
    for (let j = 0; j < ports.length; j++) ports[j] = this.net(k.map[j]);
    return this.kids[i] = new Inst(k.c, this.base + k.offset, ports, k.part);
  };
  // 'cpu.adder.d3' -> that piece
  Inst.prototype.at = function (path) {
    let inst = this;
    path.split('.').forEach(p => { const i = inst.c.kidById[p]; if (i === undefined) throw new Error('nothing called ' + p + ' in ' + inst.c.id); inst = inst.kid(i); });
    return inst;
  };
  Inst.prototype.pin = function (name) {
    const n = this.c.def.pins[name].bits || 1, a = [];
    for (let i = 0; i < n; i++) a.push(this.ports[this.c.ports[name] + i]);
    return a;
  };

  /* Turn a piece into a circuit of NANDs. Wire 0 is always off, wire 1 always on. */
  function build(defs, id, opts) {
    const c = compile(defs, id, {}, opts), def = defs[id], ports = new Int32Array(c.nPorts).fill(-9);
    let n = 2;
    const inputs = {}, outputs = {};
    for (const p in def.pins) { const bits = def.pins[p].bits || 1, a = []; for (let i = 0; i < bits; i++) { ports[c.ports[p] + i] = n; a.push(n++); } (def.pins[p].io === 'in' ? inputs : outputs)[p] = a; }
    const total = n + c.total, inA = new Int32Array(total).fill(-1), inB = new Int32Array(total).fill(-1), order = [];
    (function emit(c, base, ports) {
      for (let i = 0; i < c.kids.length; i++) {
        const k = c.kids[i], P = new Int32Array(k.map.length);
        for (let j = 0; j < P.length; j++) { const l = k.map[j]; P[j] = l < 0 ? (l === OFF ? 0 : 1) : l < c.nPorts ? ports[l] : base + l - c.nPorts; }
        if (k.c.id === 'nand') { inA[P[2]] = P[0]; inB[P[2]] = P[1]; order.push(P[2]); }
        else emit(k.c, base + k.offset, P);
      }
    })(c, n, ports);
    // an output pin joined straight to an input, or to nothing, has no gate of its own
    for (const p in outputs) outputs[p] = outputs[p].map((w, i) => { const l = c.spotNet(p, i); return l < 0 ? (l === OFF ? 0 : 1) : l < c.nPorts && inA[w] < 0 && ports[l] !== w ? ports[l] : inA[w] < 0 ? 0 : w; });
    for (const p in outputs) outputs[p].forEach((w, i) => { ports[c.ports[p] + i] = w; });
    const root = new Inst(c, n, ports, null);
    return { defs, compiled: c, root, inA, inB, inputs, outputs, nands: c.nands, order };
  }

  function countNands(defs, id) { return compile(defs, id).nands; }

  const Blocks = { makeDefs, build, compile, countNands, pinAt, parseRef, bitsOf, pinOf, refAt, stackAt, SWITCHES, SOURCES: ['get', 'sum', 'and', 'or', 'xor', 'left', 'right'], OFF, ON };
  if (typeof window !== 'undefined') window.Blocks = Blocks;
  if (typeof module !== 'undefined') module.exports = Blocks;
})();
