/* From switch to game: the checks. Run with: node builds/switch-to-game/test.mjs

   Everything the page says about its machine is checked here against the gates themselves. The
   "second opinion" is Fast in machine.js: the same computer written as ordinary JavaScript. */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const Sim = require('./sim.js'), Blocks = require('./blocks.js'), Computer = require('./machine.js'), Assembler = require('./assembler.js'), Programs = require('./programs.js'), Challenges = require('./challenges.js');
const { Machine, Fast, OPS, THERE, NUMBER, SOUND, BUTTONS, SCREEN } = Computer;
const file = name => readFileSync(new URL('./' + name, import.meta.url), 'utf8');

let bad = 0; const began = performance.now();
function check(name, fn) {
  const t = performance.now();
  try { const more = fn(); console.log('ok    ' + name + (more ? ': ' + more : '') + '  (' + ((performance.now() - t) / 1000).toFixed(1) + ' s)'); } catch (e) { bad++; console.log('FAIL  ' + name + ': ' + (e.message || e)); }
}
const must = (yes, msg) => { if (!yes) throw new Error(msg); };
const same = (a, b, msg) => { if (a !== b) throw new Error(msg + ': got ' + a + ', wanted ' + b); };
let seed = 20261;
const rnd = n => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >>> 8) % n; };
const comma = n => String(n).replace(/\B(?=(\d{3})+$)/g, ',');

/* One piece on its own, as a circuit of NANDs. */
function bench(id, defs) {
  const b = Blocks.build(defs || Blocks.makeDefs(), id), c = new Sim.Circuit(b.inA, b.inB); c.powerOn(b.order);
  return {
    b, c,
    put(set) { for (const p in set) b.inputs[p].forEach((w, i) => c.set(w, Math.floor(set[p] / 2 ** i) & 1)); must(c.settle(4000) >= 0, id + ' never settles'); return this; },
    get(p) { return b.outputs[p].reduce((n, w, i) => n + c.val[w] * 2 ** i, 0); }
  };
}
// a piece, and what its outputs should be for every setting of its inputs
function table(id, inputs, f, defs) {
  const p = bench(id, defs), n = inputs.reduce((s, q) => s + q[1], 0);
  const all = [...Array(2 ** n).keys()], order = all.concat(all.map(() => rnd(2 ** n)));   // in order, then jumping about
  order.forEach(v => { const set = {}; let x = v; inputs.forEach(q => { set[q[0]] = x % 2 ** q[1]; x = Math.floor(x / 2 ** q[1]); }); p.put(set); const want = f(set); for (const o in want) same(p.get(o), want[o], id + ' ' + JSON.stringify(set) + ' ' + o); });
  return 2 ** n;
}
const one = names => names.map(n => [n, 1]);

/* ---------- switches and gates ---------- */

check('two switches and a weak link make a NAND', () => {
  const S = Blocks.SWITCHES.nand, names = Object.keys(S.pins), parts = S.parts.map(p => { const q = { type: p.type }; for (const t in p.terms) { names.push(p.id + '.' + t); q[t] = p.id + '.' + t; } return q; });
  same(S.parts.filter(p => p.type === 'switch').length, 2, 'switches in a NAND');
  for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { const r = Sim.settleSwitches(names, parts, S.wires, { a, b }); must(!r.short, 'short circuit'); same(r.state.out, a && b ? 0 : 1, 'a=' + a + ' b=' + b); }
  const c = new Sim.Circuit(Int32Array.from([-1, -1, -1, -1, 2]), Int32Array.from([-1, -1, -1, -1, 3])); c.powerOn([4]);
  for (const [a, b] of [[0, 0], [0, 1], [1, 1], [1, 0]]) { c.set(2, a); c.set(3, b); c.settle(10); same(c.val[4], a && b ? 0 : 1, 'the simulator’s NAND'); }
});

check('every gate and small block, by truth table', () => {
  let rows = 0; const b2 = one(['a', 'b']);
  rows += table('not', one(['a']), s => ({ out: 1 - s.a }));
  rows += table('and', b2, s => ({ out: s.a & s.b }));
  rows += table('or', b2, s => ({ out: s.a | s.b }));
  for (const id of ['xor', 'xor4']) rows += table(id, b2, s => ({ out: s.a ^ s.b }));
  rows += table('half', b2, s => ({ sum: s.a ^ s.b, carry: s.a & s.b }));
  rows += table('full', one(['a', 'b', 'c']), s => ({ sum: s.a + s.b + s.c & 1, carry: s.a + s.b + s.c >> 1 }));
  for (const id of ['chooser', 'chooser4']) rows += table(id, one(['a', 'pick', 'b']), s => ({ out: s.pick ? s.b : s.a }));
  const D = Blocks.makeDefs();
  same(['nand', 'not', 'and', 'or', 'xor', 'xor4', 'half', 'full', 'chooser', 'chooser4', 'cell', 'double'].map(k => Blocks.countNands(D, k)).join(' '), '1 1 2 3 6 4 8 19 8 4 4 9', 'NANDs in each');
  return rows + ' rows';
});

// what goes in and out of a wide block, by the names its panel uses
const pinsOf = id => { const d = Blocks.makeDefs()[id], i = [], o = []; for (const p in d.pins) (d.pins[p].io === 'in' ? i : o).push([p, d.pins[p].bits || 1]); return { i, o }; };

check('pickers, the plus-one row and the sixteen-wide blocks', () => {
  let rows = 0;
  for (const [id, n] of [['pick2', 2], ['pick4', 4]]) {
    const p = bench(id), q = pinsOf(id), ins = q.i, outs = q.o, wide = ins.reduce((s, x) => s + x[1], 0);
    for (let v = 0; v < 2 ** wide; v++) {
      const set = {}; let x = v; ins.forEach(k => { set[k[0]] = x % 2 ** k[1]; x = Math.floor(x / 2 ** k[1]); }); p.put(set); rows++;
      const lines = outs.reduce((s, o) => s + p.get(o[0]).toString(2).replace(/0/g, '').length, 0), on = set.on === undefined ? 1 : set.on;
      same(lines, on, id + ' lines on for ' + JSON.stringify(set));
    }
  }
  const same16 = { and16: (a, b) => a & b, or16: (a, b) => a | b, xor16: (a, b) => a ^ b };
  for (const id in same16) { const p = bench(id); for (let i = 0; i < 600; i++) { const a = rnd(65536), b = rnd(65536); same(p.put({ a, b }).get('out'), same16[id](a, b), id); rows++; } }
  const c16 = bench('choose16'); for (let i = 0; i < 600; i++) { const a = rnd(65536), b = rnd(65536), pick = rnd(2); same(c16.put({ a, b, pick }).get('out'), pick ? b : a, 'choose16'); rows++; }
  const z = pinsOf('zerotest'), Z = bench('zerotest'); for (let i = 0; i < 1017; i++) { const v = i < 1 ? 0 : i < 17 ? 1 << i - 1 : rnd(65536); same(Z.put({ [z.i[0][0]]: v }).get(z.o[0][0]), v === 0 ? 1 : 0, 'zero test of ' + v); rows++; }
  return comma(rows) + ' settings';
});

/* ---------- arithmetic ---------- */

// the flipper and the adder joined as they are in the processor
function addSub() {
  const D = Blocks.makeDefs(), f = pinsOf('flip16'), B16 = { bits: 16, sp: 1, y: 0 };
  const flipBy = f.i.find(p => p[1] === 1)[0], flipIn = f.i.find(p => p[1] === 16)[0];
  D.addsub = { id: 'addsub', w: 100, h: 100, pins: { a: { x: 0, io: 'in', ...B16 }, b: { x: 0, io: 'in', ...B16 }, sub: { x: 0, y: 0, io: 'in' }, sum: { x: 0, io: 'out', ...B16 } }, parts: [{ id: 'f', def: 'flip16', x: 0, y: 0, s: 1 }, { id: 'n', def: 'adder16', x: 0, y: 0, s: 1 }],
    wires: [{ from: 'b', to: 'f.' + flipIn }, { from: 'sub', to: 'f.' + flipBy }, { from: 'a', to: 'n.a' }, { from: 'f.out', to: 'n.b' }, { from: 'sub', to: 'n.c' }, { from: 'n.sum', to: 'sum' }] };
  D.addsub.partById = { f: D.addsub.parts[0], n: D.addsub.parts[1] };
  return bench('addsub', D);
}
check('the adder adds and takes away, all 65,536 pairs of eight-digit numbers both ways', () => {
  const p = addSub(), { c, b } = p, put = (w, n, bits) => { for (let i = 0; i < bits; i++) c.set(w[i], n >> i & 1); };
  for (let sub = 0; sub < 2; sub++) { c.set(b.inputs.sub[0], sub); for (let x = 0; x < 256; x++) { put(b.inputs.a, x, 8); for (let y = 0; y < 256; y++) { put(b.inputs.b, y, 8); c.settle(4000); let n = 0; for (let i = 15; i >= 0; i--) n = n * 2 + c.val[b.outputs.sum[i]]; if (n !== (sub ? x - y + 65536 : x + y) % 65536) throw new Error(x + (sub ? ' - ' : ' + ') + y + ' gave ' + n); } } }
  return '131,072 sums';
});
check('and 20,000 pairs of sixteen-digit numbers', () => {
  const p = addSub(), edge = [0, 1, 255, 256, 32767, 32768, 65534, 65535];
  for (let i = 0; i < 20000; i++) { const a = i < 64 ? edge[i >> 3] : rnd(65536), b = i < 64 ? edge[i & 7] : rnd(65536), sub = i & 1; for (const s of i < 64 ? [0, 1] : [sub]) same(p.put({ a, b, sub: s }).get('sum'), (s ? a - b : a + b) & 65535, a + (s ? ' - ' : ' + ') + b); }
});

/* ---------- things that remember ---------- */

check('cell, double cell and register keep and change when they should', () => {
  const cell = bench('cell'); let kept = null;
  for (let i = 0; i < 2000; i++) { const data = rnd(2), write = rnd(2); if (kept !== null && !write) { cell.put({ write: 0 }); cell.put({ data }); } else cell.put({ data, write }); if (write) kept = data; if (kept !== null) same(cell.get('out'), kept, 'cell'); if (write) cell.put({ write: 0 }); }
  const dbl = bench('double'); let shows = null, first = null;
  for (let i = 0; i < 2000; i++) { const data = rnd(2); dbl.put({ clock: 0 }); if (first !== null) shows = first; dbl.put({ data }); if (shows !== null) same(dbl.get('out'), shows, 'double cell, clock off'); dbl.put({ clock: 1 }); first = data; if (shows !== null) same(dbl.get('out'), shows, 'double cell, clock on'); }
  const q = pinsOf('reg16'), reg = bench('reg16'), inp = q.i.find(p => p[1] === 16)[0], wr = q.i.filter(p => p[1] === 1).map(p => p[0]).find(n => n !== 'clock'); let holds = null;
  for (let i = 0; i < 3000; i++) { const v = rnd(65536), w = rnd(2); reg.put({ [inp]: v, [wr]: w }); if (holds !== null) same(reg.get('out'), holds, 'register before the tick'); reg.put({ clock: 1 }); if (holds !== null) same(reg.get('out'), holds, 'register, clock on'); reg.put({ clock: 0 }); if (w) holds = v; if (holds !== null) same(reg.get('out'), holds, 'register after the tick'); }
});

const m = new Machine();
check('the size of the machine', () => {
  const gates = m.circuit.inA.reduce((n, a) => n + (a >= 0 ? 1 : 0), 0);
  same(gates, m.nands, 'gates in the circuit'); same(m.nands, 41408, 'NANDs in the computer');
  same(Blocks.countNands(Blocks.makeDefs(), 'processor'), 2512, 'NANDs in the processor'); same(Blocks.countNands(Blocks.makeDefs(), 'memory'), 38694, 'NANDs in the memory');
  return comma(gates) + ' NANDs, ' + comma(gates * 2) + ' switches';
});
check('memory: every row, written in a jumble and read back', () => {
  const want = new Array(256).fill(0), rows = []; for (let r = 0; r < 256; r++) rows.push(rnd(65536));
  m.load(new Array(256).fill(0));
  for (let i = 0; i < 1500; i++) { const r = rnd(256), v = rnd(65536); m.writeRow(r, v); if (r !== BUTTONS) want[r] = v; if (i % 50 === 0) for (let k = 0; k < 256; k++) if (m.row(k) !== want[k]) throw new Error('row ' + k + ' changed by a write to row ' + r); }
  const I = m.inputs; m.setNumber(I.load, 1);                              // and as the processor reads it, through the taps
  for (let r = 0; r < 256; r++) { m.setNumber(I.loadRow, r); m.settle(); same(m.number(m.root.at('memory').pin('out')), want[r], 'reading row ' + r); }
  m.press(5); m.setNumber(I.loadRow, BUTTONS); m.settle(); same(m.number(m.root.at('memory').pin('out')), 5, 'reading the buttons'); m.press(0);
  m.setNumber(I.load, 0); m.settle();
});

/* ---------- the processor against the second opinion ---------- */

const NAMES = ['place', 'instruction', 'hand', 'finger', 'turn'];
function agree(m, f, what) { const s = m.state(); for (const k of NAMES) if (s[k] !== f[k]) throw new Error(what + ': ' + k + ' is ' + s[k] + ' in the gates and ' + f[k] + ' in the second opinion'); if (m.resting() !== f.resting() || m.stopped() !== f.stopped()) throw new Error(what + ': resting or stopped differs'); }
function agreeMemory(m, f, what) { for (let r = 0; r < 256; r++) if (m.row(r) !== f.row(r)) throw new Error(what + ': row ' + r + ' is ' + m.row(r) + ' in the gates and ' + f.row(r) + ' in the second opinion'); }

check('a fresh program starts with everything at 0', () => { m.load(new Array(256).fill(7)); const s = m.state(); same(NAMES.map(k => s[k]).join(' '), '0 0 0 0 0', NAMES.join(' ')); });

check('every instruction, every way of naming its number', () => {
  let n = 0;
  for (let op = 0; op < 16; op++) for (const how of [0, THERE, NUMBER, THERE | NUMBER]) for (let i = 0; i < 5; i++) {
    const rows = new Array(256).fill(0).map(() => rnd(65536)), at = 20 + rnd(200), hand = i === 0 ? 0 : i === 1 ? 32768 + rnd(32768) : rnd(65536), finger = 10 + rnd(228);
    rows[0] = 1 << 12 | 5; rows[1] = 13 << 12 | 6; rows[2] = op << 12 | how | at; rows[5] = hand; rows[6] = finger;
    m.load(rows); const f = new Fast(rows); for (let t = 0; t < 8; t++) { m.tick(); f.tick(); agree(m, f, OPS[op] + ' ' + how + ' tick ' + t); } agreeMemory(m, f, OPS[op]); n++;
  }
  return n + ' trials of ' + OPS.length + ' instructions';
});

function race(m, programs, ticks) {
  let n = 0;
  for (let p = 0; p < programs; p++) {
    const rows = []; for (let r = 0; r < 256; r++) rows.push(rnd(4) ? rnd(65536) : (1 + rnd(13)) << 12 | [0, THERE, NUMBER][rnd(3)] | rnd(256));
    m.load(rows); const f = new Fast(rows);
    for (let t = 0; t < ticks; t++) { if (t % 13 === 0) { const b = rnd(8); m.press(b); f.press(b); m.settle(); } m.tick(); f.tick(); n++; agree(m, f, 'program ' + p + ' tick ' + t); if (t % 25 === 0) agreeMemory(m, f, 'program ' + p + ' tick ' + t); }
    m.press(0);
  }
  return comma(n) + ' ticks';
}
check('random programs, tick by tick, gates against the second opinion', () => race(m, 40, 300));
check('slow motion ends each tick in the same place as full speed', () => {
  const rows = Assembler.assemble(Programs.STACK).rows; m.load(rows); const f = new Fast(rows);
  for (let t = 0; t < 1500; t++) { let n = 0; while (!m.creep(1 + rnd(9))) must(n++ < 1000, 'a tick never ended'); f.tick(); agree(m, f, 'tick ' + t); }
});
check('a computer made from a reader’s own pieces does the same', () => {
  // every challenge solved some other right way, with both puzzles done
  const D = Blocks.makeDefs(), user = {};
  Challenges.LIST.forEach(ch => { if (ch.kind === 'switches') return; const v = Challenges.variants(ch, D); user[ch.id] = v[v.length - 1]; });
  const mine = new Machine(Blocks.makeDefs(user)); must(mine.nands < m.nands, 'the puzzles did not make it smaller');
  return comma(mine.nands) + ' NANDs, ' + race(mine, 10, 200);
});

/* ---------- the assembler ---------- */

check('numbers to words and back again', () => {
  let words = 0;
  for (let w = 0; w < 65536; w++) { const s = Assembler.disassemble(w), a = Assembler.assemble(s); must(a.ok, s + ': ' + (a.errors[0] || {}).message); same(a.rows[0], w, s); if (/[a-z]/.test(s)) words++; }
  for (const k of ['STACK', 'TUNNEL', 'TIMES_DONE', 'SLIDE']) {
    const a = Assembler.assemble(Programs[k]), at = {}; must(a.ok, k + ' has a mistake'); for (const n in a.names) at[a.names[n]] = n;
    const again = Assembler.assemble(a.map.map(x => (at[x.row] && a.names[at[x.row]] < 238 ? at[x.row] + ': ' : '') + (x.data ? x.word : Assembler.disassemble(x.word, at))).join('\n'));
    must(again.ok, k + ' again: ' + (again.errors[0] || {}).message); same(again.rows.join(), a.rows.join(), k);
  }
  return comma(words) + ' of 65,536 numbers are instructions';
});
check('mistakes get a kind and useful answer', () => {
  const says = (text, line, part) => { const a = Assembler.assemble(text); must(!a.ok, 'accepted: ' + text); same(a.errors[0].line, line, 'line for ' + text); must(a.errors[0].message.includes(part), '“' + text + '” said: ' + a.errors[0].message); };
  says('get 1\njmp a\na: 1', 1, '“jump”'); says('get totl\ntotal: 5', 0, '“total”'); says('add 300', 0, '255'); says('add -4', 0, 'sub 4'); says('x: 70000', 0, '65535'); says('x: ..##..', 0, '16 marks');
  says('a: 1\na: 2', 1, 'both named'); says('put 5', 0, 'needs a name'); says('jump', 0, 'where to go'); says('wait 5', 0, 'nothing after'); says('get: 5', 0, 'another name'); says(Array(240).fill('wait').join('\n'), 238, 'too long'); says('get 1 2', 0, 'One thing');
});

/* ---------- the programs ---------- */

const stack = Assembler.assemble(Programs.STACK), tunnel = Assembler.assemble(Programs.TUNNEL);
const dots = n => { let k = 0; for (; n; n >>= 1) k += n & 1; return k; };
// play a game: at every beat, look at the machine and choose the buttons
function play(asm, beats, buttons, machines, each) {
  let ticks = 0, most = 0;
  for (let b = 0; b < beats; b++) {
    let n = 0; const f = machines[0];
    while (!f.resting()) { must(!f.stopped(), 'the game stopped by itself'); must(n++ < 5000, 'no wait for 5000 ticks'); machines.forEach(x => x.tick()); ticks++; if (machines[1]) agree(machines[1], f, 'tick ' + ticks); each && each(f); }
    most = Math.max(most, n); const held = buttons(f, b); machines.forEach(x => x.press(held)); if (machines[1]) { machines[1].settle(); if (b % 20 === 0) agreeMemory(machines[1], f, 'beat ' + b); }
    machines.forEach(x => x.tick()); ticks++;
  }
  return { ticks, most };
}
function stacker(careless) {
  let hold = 0, rest = 30; const N = stack.names;
  return f => {
    if (hold > 0) { hold--; return 2; } if (rest > 0) { rest--; return 0; }
    if (f.row(N.lost)) { hold = 3; rest = 40; return 2; }
    const block = f.row(N.block), below = f.row(f.row(N.level) + 1 & 255), over = dots(block & ~(below === 65535 ? 0x0ff0 : below));
    if (over === 0 || rnd(100) < careless) { hold = 3; rest = 12; return 2; } return 0;
  };
}
function driver(careless) {
  const N = tunnel.names; let held = 0;
  return (f, b) => { if (f.row(N.lost)) return b % 40 < 3 ? 1 : 0; if (b % 4) return held; const way = ~f.row(250) & 65535, ship = f.row(N.ship); let lo = 16, hi = -1; for (let i = 0; i < 16; i++) if (way >> i & 1) { lo = Math.min(lo, i); hi = i; } const at = Math.log2(ship), mid = (lo + hi) / 2; held = rnd(100) < careless ? [0, 1, 4][rnd(3)] : at < mid - 0.6 ? 4 : at > mid + 0.6 ? 1 : 0; return held; };
}
const code = asm => { const s = new Set(); asm.map.forEach(x => { if (!x.data) s.add(x.row); }); return s; };

check('both games fit, and leave the last eighteen rows alone', () => { must(stack.ok && tunnel.ok, 'a game does not assemble'); must(stack.used <= 238 && tunnel.used <= 238, 'too long'); return 'Stack ' + stack.used + ' rows, Tunnel ' + tunnel.used + ' rows'; });

check('Stack: a long game with nothing out of place', () => {
  const N = stack.names, f = new Fast(stack.rows), ok = code(stack), fixed = stack.map.filter(x => !x.data).map(x => [x.row, x.word]); let games = 0, best = 0, was = 0, score = 0;
  const r = play(stack, 120000, stacker(1), [f], g => { if (g.turn === 1 && !ok.has(g.place - 1 & 255)) throw new Error('it tried to obey row ' + (g.place - 1) + ', which is not an instruction'); });
  const again = new Fast(stack.rows); play(stack, 60000, stacker(2), [again], g => {
    const lost = g.row(N.lost), s = g.row(N.score); if (lost && !was) { games++; best = Math.max(best, s); } was = lost; must(s <= score + 1 || s === 0, 'the score jumped'); score = s;
    const L = g.row(N.level); must(g.ticks < 100 || (L >= 240 && L <= 255), 'level is off the screen');
  });
  fixed.forEach(([row, w]) => { same(f.row(row), w, 'the game overwrote its own row ' + row); }); must(games > 10, 'only ' + games + ' games were finished');
  return comma(r.ticks) + ' ticks, ' + games + ' games, best ' + best + ', at most ' + r.most + ' ticks in a beat';
});
check('Tunnel: a long game with nothing out of place', () => {
  const N = tunnel.names, f = new Fast(tunnel.rows), ok = code(tunnel); let games = 0, best = 0, was = 0, narrow = 16;
  const r = play(tunnel, 60000, driver(9), [f], g => { if (g.turn === 1 && !ok.has(g.place - 1 & 255)) throw new Error('it tried to obey row ' + (g.place - 1)); const lost = g.row(N.lost); if (lost && !was) { games++; best = Math.max(best, g.row(N.score)); } was = lost; const w = dots(g.row(N.gap)); if (g.ticks > 100) { narrow = Math.min(narrow, w); must(w >= 3, 'the tunnel closed'); } must(dots(g.row(N.ship)) <= 1, 'two dots to steer'); });
  tunnel.map.filter(x => !x.data).forEach(x => same(f.row(x.row), x.word, 'the game overwrote row ' + x.row)); must(games > 10, 'only ' + games + ' games');
  const careful = new Fast(tunnel.rows); play(tunnel, 12000, driver(0), [careful]); must(careful.row(N.lost) === 0, 'careful steering should get through'); 
  return comma(r.ticks) + ' ticks, ' + games + ' games, best ' + best + ', narrowest gap ' + narrow;
});
check('both games, gates against the second opinion, tick by tick', () => {
  let n = 0; for (const [asm, who] of [[stack, stacker(3)], [tunnel, driver(9)]]) { m.press(0); m.load(asm.rows); n += play(asm, asm === stack ? 900 : 350, who, [new Fast(asm.rows), m]).ticks; }
  return comma(n) + ' ticks';
});
check('the small programs in steps 12 to 14', () => {
  const run = (rows, n) => { m.press(0); m.load(rows); let k = 0; while (!m.stopped() && k++ < n) m.tick(); must(m.stopped(), 'it did not stop'); };
  const t = Assembler.assemble(Programs.TIMES_DONE); run(t.rows, 2000); same(m.row(t.names.answer), 42, '6 times 7');
  const rows = t.rows.slice(); rows[t.names.six] = 5; run(rows, 2000); same(m.row(t.names.answer), 35, '5 times 7');
  const q = Assembler.assemble(Programs.TIMES); must(q.ok, 'the unfinished one should still assemble'); const f = new Fast(q.rows); for (let i = 0; i < 5000; i++) f.tick(); must(!f.stopped() || f.row(q.names.answer) !== 42, 'the unfinished program already works');
  const five = new Array(256).fill(0); Object.assign(five, { 0: 0x1014, 1: 0x3015, 2: 0x2016, 20: 9, 21: 5 }); run(five, 50); same(m.row(22), 14, '9 + 5'); five[1] = 0x4015; run(five, 50); same(m.row(22), 4, '9 - 5');
  const s = Assembler.assemble(Programs.SLIDE), g = new Fast(s.rows), seen = []; for (let i = 0; i < 1500; i++) { g.tick(); const v = g.row(250); if (v !== seen[seen.length - 1]) seen.push(v); } same(seen.slice(1, 10).join(), '256,128,64,32,16,8,4,2,1', 'the sliding dot');
});

/* ---------- the wiring boards ---------- */

check('every board has an answer the page accepts, and turns down wrong ones', () => {
  const D = Blocks.makeDefs(); let right = 0, wrong = 0;
  for (const ch of Challenges.LIST) {
    const sol = Challenges.solution(ch.id, D), yes = w => Challenges.check(ch.id, w, D).ok;
    must(yes(sol), ch.id + ': our own answer is turned down');
    Challenges.variants(ch, D).slice(0, 200).forEach(v => { must(yes(v), ch.id + ': another right answer is turned down: ' + JSON.stringify(v)); right++; });
    must(!yes([]) && !yes(ch.given || []), ch.id + ': an empty board is accepted');
    sol.forEach((w, i) => { if ((ch.given || []).some(g => g[0] === w[0] && g[1] === w[1])) return; must(!yes(sol.filter((_, j) => j !== i)), ch.id + ': accepted without ' + w); wrong++; });
    // one end of one wire moved to some other input: only accepted if it does the same job
    const ends = sol.map(w => w[1]);
    sol.forEach((w, i) => ends.forEach(e => { if (e === w[1]) return; const v = sol.map((x, j) => j === i ? [x[0], e] : x); let r; try { r = Challenges.check(ch.id, v, D); } catch { r = { ok: false }; } wrong++; if (r.ok && ch.rows && ch.kind !== 'switches') { const p = bench(ch.panel, Challenges.panelWith(D, ch, v)); ch.rows.forEach(q => { p.put(q.set); for (const o in q.want) same(p.get(o), q.want[o], ch.id + ' accepted a wrong wiring'); }); } }));
  }
  return Challenges.LIST.length + ' boards, ' + right + ' right answers, ' + comma(wrong) + ' spoiled ones';
});
check('the hints lead to an answer from any start', () => {
  const D = Blocks.makeDefs(); let walks = 0;
  for (const ch of Challenges.LIST) {
    const sol = Challenges.solution(ch.id, D), given = (ch.given || []).map(w => w.slice());
    for (let go = 0; go < 6; go++) {
      const w = given.slice(); if (go) { const from = sol.map(x => x[0]), to = sol.map(x => x[1]); for (let k = 0; k < go; k++) { const v = [from[rnd(from.length)], to[rnd(to.length)]]; if (v[0] !== v[1] && !w.some(x => x[1] === v[1])) w.push(v); } }
      let n = 0; for (; n < 40; n++) { const s = Challenges.suggest(ch.id, w, D); if (!s) break; if (s.add) w.push(s.add); else w.splice(s.remove, 1); }
      must(Challenges.check(ch.id, w, D).ok, ch.id + ': the hints ran out before it worked'); walks++;
    }
  }
  return walks + ' walks';
});
check('a wiring that never settles, and a short circuit, are explained', () => {
  const D = Blocks.makeDefs();
  must(/tail/.test(Challenges.check('not', [['a', 'n.a'], ['n.out', 'n.b'], ['n.out', 'out']], D).message || ''), 'a loop goes unexplained');
  must(/short circuit/.test(Challenges.check('nand', [['a', 'minus.end']], D).message || ''), 'a short circuit goes unexplained');
  must(!Challenges.check('switch', [['button', 'lamp']], D).ok, 'feeding the lamp straight from the button is accepted');
  const told = (id, wires, part) => { const m = Challenges.check(id, wires, D).message || ''; must(m.includes(part), id + ' ' + JSON.stringify(wires) + ' said: ' + m); };
  told('switch', [['button', 'lamp']], 'would light'); told('switch', [['plus.end', 'lamp']], 'cannot turn it off'); told('switch', [['plus.end', 'lamp'], ['button', 's.control']], 'cannot turn it off');
  const a = [['a', 's1.control'], ['b', 's2.control']], down = n => [['minus.end', n + '.one'], [n + '.two', 'weak.end']];
  told('nand', a.concat(down('s1'), down('s2')), 'either button'); told('nand', a.concat(down('s1')), 'Only one of the two'); told('nand', [['minus.end', 'weak.end']], 'no button matters');
});

check('a press that waits for the last one to settle never upsets the counter', () => {
  const D = Blocks.makeDefs(), ch = Challenges.BY_ID.counter, all = Challenges.panelWith(D, ch, Challenges.solution('counter', D)), b = Blocks.build(all, ch.panel, { keepAll: true }), c = new Sim.Circuit(b.inA, b.inB);
  c.powerOn(b.order); const read = () => b.outputs.out.reduce((n, w, i) => n + (c.val[w] << i), 0); let most = 0;
  const send = v => { b.inputs.tick.forEach(w => c.set(w, v)); let k = 0; while (c.pending) { c.wave(); must(++k < 200, 'it never settles'); } most = Math.max(most, k); };
  let n = read(); for (let i = 0; i < 200; i++) { send(1); send(0); n = n + 1 & 15; same(read(), n, 'press ' + i); }
  return '200 quick presses, at most ' + most + ' waves each';
});

/* ---------- the page ---------- */

check('the page: plain scripts, honest numbers, all the steps', () => {
  const html = file('index.html'), steps = file('steps.js');
  must(/^<!DOCTYPE html>/.test(html) && !/type="module"/.test(html), 'module scripts do not open from a file');
  const said = /claude:search" content="([^"]+)"/.exec(html)[1]; must(said.length < 600, 'the search text is too long');
  const loaded = [...html.matchAll(/<script src="([^"]+)"/g)].map(x => x[1]); loaded.forEach(f => file(f));
  loaded.forEach(f => { const s = file(f); must(!/\b(alert|confirm|prompt)\(/.test(s) && !/\bfetch\(/.test(s), f + ' uses something it may not'); });
  must(!/Math\.random/.test(loaded.map(file).join('')), 'something is left to chance');
  same((steps.match(/^      title: /gm) || []).length, 14, 'steps');
  const tasks = [...steps.matchAll(/task: '(\w+)'/g)].map(x => x[1]); same(tasks.slice().sort().join(' '), Challenges.LIST.map(c => c.id).sort().join(' '), 'boards on the page');
  must(!/\b(bit|bits|byte|bytes|binary|opcode|CPU|RAM|flip-flop|latch|multiplexer|decoder|ALU)\b/.test(steps.replace(/cpu\.|membit|buttonbit|regbit/g, '').replace(/^\s*\/\*.*$/gm, '')), 'a word the reader has not met');
});

console.log((bad ? bad + ' FAILED' : 'All good') + ' in ' + ((performance.now() - began) / 1000).toFixed(1) + ' s');
process.exit(bad ? 1 : 0);
