/* machine.js: the computer, twice.

   Machine  the real one: every NAND of blocks.js, run by sim.js. This is what the page uses,
            for the game as well as for the pictures.
   Fast     the same computer described in ordinary JavaScript. The page does not use it to play.
            test.mjs runs both side by side to check that the gates do what the words say. */
(function () {
  'use strict';
  const Sim = typeof module !== 'undefined' ? require('./sim.js') : window.Sim;
  const Blocks = typeof module !== 'undefined' ? require('./blocks.js') : window.Blocks;

  const OPS = ['stop', 'get', 'put', 'add', 'sub', 'and', 'or', 'xor', 'left', 'right', 'jump', 'jumpzero', 'jumpminus', 'point', 'wait', 'spare'];
  const THERE = 1 << 11, NUMBER = 1 << 10;
  const SOUND = 238, BUTTONS = 239, SCREEN = 240;

  function Machine(defs) {
    const b = this.built = Blocks.build(defs || Blocks.makeDefs(), 'computer');
    const c = this.circuit = new Sim.Circuit(b.inA, b.inB);
    this.nands = b.nands;
    this.root = b.root;
    this.inputs = b.inputs;
    c.powerOn(b.order);
    const cpu = b.root.at('cpu'), mem = b.root.at('memory');
    this.wires = {
      place: cpu.at('place').pin('out'), instruction: cpu.at('instruction').pin('out'), hand: cpu.at('hand').pin('out'), finger: cpu.at('finger').pin('out'),
      turn: cpu.at('turnCell').pin('out'), resting: b.outputs.resting, stopped: b.outputs.stopped,
      row: cpu.pin('row'), read: cpu.pin('in'), result: cpu.at('switchboard').pin('out')
    };
    // the wire that comes out of every memory cell
    this.cells = new Int32Array(4096);
    for (let r = 0; r < 256; r++) {
      if (r === BUTTONS) { b.inputs.buttons.forEach((w, i) => { this.cells[r * 16 + i] = w; }); continue; }
      const row = mem.at('k' + (r >> 4) + '.r' + (r & 15));
      for (let i = 0; i < 16; i++) this.cells[r * 16 + i] = row.at('b' + i + '.cell').pin('out')[0];
    }
    this.ticks = 0;
    this.worst = 0;           // most waves any half tick has needed
    this.onTick = null;
    this.half = 0;            // 0: clock off, 1: clock on
  }
  const M = Machine.prototype;
  M.number = function (wires) { let n = 0; const v = this.circuit.val; for (let i = wires.length - 1; i >= 0; i--) n = n * 2 + v[wires[i]]; return n; };
  M.row = function (r) { let n = 0; const v = this.circuit.val, c = this.cells, b = r * 16; for (let i = 15; i >= 0; i--) n = n * 2 + v[c[b + i]]; return n; };
  M.setNumber = function (wires, n) { for (let i = 0; i < wires.length; i++) this.circuit.set(wires[i], (n >> i) & 1); };
  M.settle = function () { const w = this.circuit.settle(4000); if (w < 0) throw new Error('the circuit will not settle'); if (w > this.worst) this.worst = w; return w; };

  /* Write numbers into memory through the loading desk, one row at a time, as a person at the
     front of the machine would. */
  M.writeRow = function (r, n) {
    const I = this.inputs;
    this.finishTick();
    this.setNumber(I.load, 1); this.setNumber(I.loadRow, r); this.setNumber(I.loadData, n); this.settle();
    this.setNumber(I.loadWrite, 1); this.settle();
    this.setNumber(I.loadWrite, 0); this.settle();
    this.setNumber(I.load, 0); this.settle();
  };
  M.load = function (rows) {
    // a three-line program that leaves 0 in every register: get 0, point 0, stop
    [1 << 12 | NUMBER, 13 << 12 | NUMBER, 0].forEach((n, r) => this.writeRow(r, n));
    this.restart();
    for (let i = 0; i < 5; i++) this.tick();
    const I = this.inputs;
    this.setNumber(I.load, 1);
    for (let r = 0; r < 256; r++) {
      this.setNumber(I.loadRow, r); this.setNumber(I.loadData, rows[r] || 0); this.settle();
      this.setNumber(I.loadWrite, 1); this.settle();
      this.setNumber(I.loadWrite, 0); this.settle();
    }
    this.setNumber(I.load, 0); this.settle();
    this.restart();
  };
  /* One tick with "start" on sends the place back to row 0. */
  M.restart = function () {
    this.finishTick();
    this.setNumber(this.inputs.start, 1); this.settle();
    this.tick();
    this.setNumber(this.inputs.start, 0); this.settle();
    this.ticks = 0;
  };
  M.press = function (bits) { this.setNumber(this.inputs.buttons, bits); };
  M.buttons = function () { return this.number(this.inputs.buttons); };
  M.tick = function () {
    const c = this.circuit, w = this.inputs.clock[0];
    if (this.half === 0) { this.settle(); c.set(w, 1); }
    this.settle();
    c.set(w, 0);
    this.settle();
    this.half = 0;
    this.ticks++;
  };
  /* The same tick, a few waves at a time, for watching. Returns true when the tick is over. */
  M.creep = function (waves) {
    const c = this.circuit, w = this.inputs.clock[0];
    if (this.half === 0 && c.pending === 0) { c.set(w, 1); this.half = 1; }
    for (let i = 0; i < waves; i++) {
      if (c.pending === 0) {
        if (this.half === 1) { c.set(w, 0); this.half = 2; }
        else { this.half = 0; this.ticks++; return true; }
      }
      c.wave();
    }
    if (c.pending === 0 && this.half === 2) { this.half = 0; this.ticks++; return true; }
    return false;
  };
  M.finishTick = function () { if (this.half) { let n = 0; while (!this.creep(200) && n++ < 100); } this.settle(); };
  M.resting = function () { return this.circuit.val[this.wires.resting[0]] === 1; };
  M.stopped = function () { return this.circuit.val[this.wires.stopped[0]] === 1; };
  M.state = function () {
    const w = this.wires;
    return { place: this.number(w.place), instruction: this.number(w.instruction), hand: this.number(w.hand), finger: this.number(w.finger), turn: this.number(w.turn) };
  };
  M.memory = function () { const a = new Uint16Array(256); for (let r = 0; r < 256; r++) a[r] = this.row(r); return a; };

  /* ---------- the second opinion ---------- */
  function Fast(rows) {
    this.mem = new Uint16Array(256);
    if (rows) for (let i = 0; i < 256; i++) this.mem[i] = rows[i] || 0;
    this.mem[BUTTONS] = 0;
    this.place = 0; this.instruction = 0; this.hand = 0; this.finger = 0; this.turn = 0; this.ticks = 0;
  }
  Fast.prototype.press = function (bits) { this.mem[BUTTONS] = bits; };
  Fast.prototype.tick = function () {
    this.ticks++;
    if (this.turn === 0) {                         // read
      this.instruction = this.mem[this.place];
      this.place = (this.place + 1) & 255;
      this.turn = 1;
      return;
    }
    const w = this.instruction, op = w >> 12;      // do
    const row = w & THERE ? this.finger : w & 255;
    const other = w & NUMBER ? w & 255 : this.mem[row];
    const h = this.hand;
    switch (op) {
      case 1: this.hand = other; break;
      case 2: if (row !== BUTTONS) this.mem[row] = h; break;
      case 3: this.hand = (h + other) & 65535; break;
      case 4: this.hand = (h - other) & 65535; break;
      case 5: this.hand = h & other; break;
      case 6: this.hand = h | other; break;
      case 7: this.hand = h ^ other; break;
      case 8: this.hand = (h << 1) & 65535; break;
      case 9: this.hand = h >> 1; break;
      case 10: this.place = row; break;
      case 11: if (h === 0) this.place = row; break;
      case 12: if (h & 32768) this.place = row; break;
      case 13: this.finger = other & 255; break;
    }
    this.turn = 0;
  };
  Fast.prototype.resting = function () { return this.turn === 1 && this.instruction >> 12 === 14; };
  Fast.prototype.stopped = function () { return this.turn === 1 && this.instruction >> 12 === 0; };
  Fast.prototype.row = function (r) { return this.mem[r]; };

  const Computer = { Machine, Fast, OPS, THERE, NUMBER, SOUND, BUTTONS, SCREEN };
  if (typeof window !== 'undefined') window.Computer = Computer;
  if (typeof module !== 'undefined') module.exports = Computer;
})();
