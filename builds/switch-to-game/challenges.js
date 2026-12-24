/* challenges.js: what the reader is asked to wire, and how the page decides whether it works.
   No drawing here. test.mjs runs the known solution of each one through the same check. */
(function () {
  'use strict';
  const Sim = typeof module !== 'undefined' ? require('./sim.js') : window.Sim;
  const Blocks = typeof module !== 'undefined' ? require('./blocks.js') : window.Blocks;

  // every combination of n inputs, counting up
  const combos = n => { const a = []; for (let i = 0; i < 1 << n; i++) { const r = []; for (let b = n - 1; b >= 0; b--) r.push(i >> b & 1); a.push(r); } return a; };
  const table = (inputs, outputs, f) => combos(inputs.length).map(v => { const s = {}; inputs.forEach((p, i) => { s[p] = v[i]; }); const w = f(s), want = {}; outputs.forEach((o, i) => { want[o] = Array.isArray(w) ? (w[i] ? 1 : 0) : (w ? 1 : 0); }); return { set: s, want }; });
  const pairs = (a, b, more) => { const s = Object.assign({}, more); for (let i = 0; i < 4; i++) { s['a' + i] = a >> i & 1; s['b' + i] = b >> i & 1; } return s; };
  const sums = n => { const w = { c: n >> 4 & 1 }; for (let i = 0; i < 4; i++) w['s' + i] = n >> i & 1; return w; };

  const LIST = [
    {
      id: 'switch', panel: 'switch', kind: 'switches', name: 'electric switch',
      rows: table(['button'], ['lamp'], s => s.button),
      inputs: ['button'], outputs: ['lamp'],
      extraCheck: (wires, run) => run({ button: 1 }).used ? null : 'The lamp would light, but the electric switch would be doing nothing. Send the button’s wire to the switch’s control, and let the switch feed the lamp.',
      explain: got => got[0].lamp && got[1].lamp ? 'The lamp is lit, but the button cannot turn it off. Let the electric switch stand between + and the lamp.' : null,
      hints: ['The lamp should get its electricity from +, by way of the switch. The button should only work the switch.', 'Three wires do it. One goes from the button to the control at the top left of the switch. The other two put the switch between + and the lamp.']
    },
    {
      id: 'nand', panel: 'nand', kind: 'switches', name: 'NAND',
      rows: table(['a', 'b'], ['out'], s => !(s.a && s.b)),
      inputs: ['a', 'b'], outputs: ['out'], swap: [['a', 'b']],
      explain: got => { const g = got.map(x => x.out).join(''); return g === '1000' ? 'Now either button is enough to turn the lamp off. Put the switches one after the other, so that the path needs both.' : g === '0000' ? 'The lamp’s wire is joined to − all the time, so no button matters.' : g === '1100' || g === '1010' ? 'Only one of the two buttons matters now. The path to − has to go through both switches.' : null; },
      hints: ['The lamp’s wire is held on by the weak link. It goes off only when a strong path joins it to −.', 'Make one path from the lamp’s wire to − that goes through both switches, one after the other. Then the path is complete only when both are closed.']
    },
    {
      id: 'not', panel: 'not', name: 'NOT', rows: table(['a'], ['out'], s => !s.a), inputs: ['a'], outputs: ['out'],
      hints: ['NAND is off only when both inputs are on. What if both inputs were always the same?', 'Take the button’s wire to both inputs of the NAND.']
    },
    {
      id: 'and', panel: 'and', name: 'AND', rows: table(['a', 'b'], ['out'], s => s.a && s.b), inputs: ['a', 'b'], outputs: ['out'], swap: [['a', 'b']],
      hints: ['NAND gives exactly the opposite of what you want.', 'Send both buttons into the NAND, then turn its answer over with your NOT.']
    },
    {
      id: 'or', panel: 'or', name: 'OR', rows: table(['a', 'b'], ['out'], s => s.a || s.b), inputs: ['a', 'b'], outputs: ['out'], swap: [['a', 'b']],
      hints: ['The lamp should be off in one case only: when both buttons are off. NAND is off in one case only: when both its inputs are on.', 'Turn each button over with a NOT before it reaches the NAND.']
    },
    {
      id: 'xor', panel: 'xor', name: 'XOR', rows: table(['a', 'b'], ['out'], s => s.a !== s.b), inputs: ['a', 'b'], outputs: ['out'], swap: [['a', 'b']],
      hints: ['Say it in words: at least one is on, and not both are on. You have a gate for each half of that sentence.', 'OR says “at least one”. NAND says “not both”. Give both buttons to each of them, and join the two answers with AND.']
    },
    {
      id: 'xor4', panel: 'xor4', name: 'XOR', extra: true, rows: table(['a', 'b'], ['out'], s => s.a !== s.b), inputs: ['a', 'b'], outputs: ['out'], swap: [['a', 'b']],
      hints: ['The top NAND takes both buttons. Its answer is off only when both are on. Both middle NANDs need that answer.', 'Each middle NAND takes the top NAND’s answer and one button. The bottom NAND takes the two middle answers.']
    },
    {
      id: 'half', panel: 'half', name: 'half adder', rows: table(['a', 'b'], ['carry', 'sum'], s => [s.a && s.b, s.a !== s.b]), inputs: ['a', 'b'], outputs: ['carry', 'sum'], swap: [['a', 'b']],
      hints: ['Look at one column of the table at a time. Each is a gate you have already made.', 'The carry is on when a and b are both on: AND. The sum is on when exactly one is: XOR. Both gates need both buttons.']
    },
    {
      id: 'full', panel: 'full', name: 'full adder', rows: table(['a', 'b', 'c'], ['carry', 'sum'], s => [s.a + s.b + s.c > 1, s.a + s.b + s.c & 1]), inputs: ['a', 'b', 'c'], outputs: ['carry', 'sum'], swap: [['a', 'b', 'c']],
      hints: ['Add two of the digits first. Then add the third to what you got.', 'The first half adder takes a and b. Its sum goes to the second half adder, along with the carry in. The second one’s sum is the final sum.', 'Either half adder may produce a carry (never both). So there is a carry if one OR the other says so.']
    },
    {
      id: 'add4', panel: 'add4', name: 'adder', numbers: [{ label: 'a', pins: ['a0', 'a1', 'a2', 'a3'], start: 6 }, { label: 'b', pins: ['b0', 'b1', 'b2', 'b3'], start: 3 }], answer: ['s0', 's1', 's2', 's3', 'c'],
      inputs: [], outputs: ['c', 's3', 's2', 's1', 's0'], only: /^(f\d\.(carry|c)|c)$/,
      trials: [
        { say: '4 + 1 = 5', row: { set: pairs(4, 1), want: sums(5) } },
        { say: '1 + 1 = 2, with one carry', row: { set: pairs(1, 1), want: sums(2) } },
        { say: '7 + 1 = 8, and the carry runs along', row: { set: pairs(7, 1), want: sums(8) } },
        { say: '15 + 15 = 30, all five lamps', row: { set: pairs(15, 15), want: sums(30) } },
        { say: 'all 256 sums of two such numbers', all: () => { const r = []; for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) r.push({ set: pairs(a, b), want: sums(a + b) }); return r; } }],
      hints: ['On paper you carry into the next column to the left. Do the same here.', 'Join the carry at the bottom left of each full adder to the carry in at the top right of the one to its left. The last carry goes to the lamp on the left.']
    },
    {
      id: 'sub4', panel: 'sub4', name: 'adder that can take away', numbers: [{ label: 'a', pins: ['a0', 'a1', 'a2', 'a3'], start: 7 }, { label: 'b', pins: ['b0', 'b1', 'b2', 'b3'], start: 3 }], answer: ['s0', 's1', 's2', 's3'],
      inputs: ['sub'], labels: { sub: 'take away' }, outputs: ['s3', 's2', 's1', 's0'], only: /^(sub|x\d\.b|f0\.c)$/,
      trials: [
        { say: '5 + 2 = 7, with “take away” off', row: { set: pairs(5, 2, { sub: 0 }), want: keep(sums(7)) } },
        { say: '7 − 3 = 4, with it on', row: { set: pairs(7, 3, { sub: 1 }), want: keep(sums(4)) } },
        { say: '9 − 9 = 0', row: { set: pairs(9, 9, { sub: 1 }), want: keep(sums(0)) } },
        { say: 'every other sum and difference', all: () => { const r = []; for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) for (let k = 0; k < 2; k++) r.push({ set: pairs(a, b, { sub: k }), want: keep(sums((k ? a - b : a + b) & 15)) }); return r; } }],
      hints: ['One button has to do two jobs: flip every digit of b, and add one.', 'An XOR with one input held on gives the opposite of its other input. So the button goes to all four XORs.', 'For “and add one”, send the button to the one carry in that is still free, on the right.']
    },
    {
      id: 'loop', panel: 'loop', name: 'loop', inputs: ['press'], labels: { press: 'button' }, outputs: ['out'],
      script: [
        { say: 'at first the button is off, and so is the lamp', set: { press: 0 }, want: { out: 0 } },
        { say: 'the button goes on: the lamp lights', set: { press: 1 }, want: { out: 1 } },
        { say: 'the button goes off: the lamp stays on', set: { press: 0 }, want: { out: 1 } }],
      hints: ['An OR is on if either input is on. What if one of its inputs were its own answer?', 'Run a second wire from the bottom of the OR back up to its free input.']
    },
    {
      id: 'cell', panel: 'cell', name: 'cell', inputs: ['data', 'write'], outputs: ['out'],
      script: [
        { say: 'write is on, data is on: the lamp is on', set: { data: 1, write: 1 }, want: { out: 1 } },
        { say: 'write goes off: the lamp stays on', set: { write: 0 }, want: { out: 1 } },
        { say: 'data goes off: the lamp still stays on', set: { data: 0 }, want: { out: 1 } },
        { say: 'write is on again: the lamp copies data and goes off', set: { write: 1 }, want: { out: 0 } },
        { say: 'write goes off, data comes on: the lamp stays off', then: [{ write: 0 }, { data: 1 }], want: { out: 0 } }],
      hints: ['The bottom two NANDs are the loop. Each one’s answer goes to the other’s input.', 'The top two NANDs decide what gets in. The first takes data and write. The second takes the first one’s answer and write.', 'Each top NAND feeds the NAND below it. The lamp hangs on the bottom left one.']
    },
    {
      id: 'chooser', panel: 'chooser', name: 'chooser', rows: table(['a', 'pick', 'b'], ['out'], s => s.pick ? s.b : s.a), inputs: ['a', 'pick', 'b'], outputs: ['out'],
      hints: ['An AND can act as a door: with one input on, the other input passes through. With it off, nothing does.', 'Put a door on a and a door on b. “pick” opens b’s door. “not pick” opens a’s door.', 'Only one door is open at a time, so an OR can join the two.']
    },
    {
      id: 'chooser4', panel: 'chooser4', name: 'chooser', extra: true, rows: table(['a', 'pick', 'b'], ['out'], s => s.pick ? s.b : s.a), inputs: ['a', 'pick', 'b'], outputs: ['out'],
      hints: ['Keep the same plan: turn “pick” over, make two doors, join them. Use a plain NAND wherever there was an AND or an OR.', 'The top NAND, with both inputs on “pick”, is the NOT. The middle two are the doors. The bottom one joins them.']
    },
    {
      id: 'blink', panel: 'blink', name: 'blinker', inputs: [], outputs: ['out'], blinks: true, pace: 420,
      script: [{ say: 'the lamp goes on and off by itself', blinks: true }],
      hints: ['What would a NOT do if it had to say the opposite of itself?', 'Run a wire from the bottom of the NOT to its top.']
    },
    {
      id: 'double', panel: 'double', name: 'double cell', inputs: ['data', 'clock'], outputs: ['out'],
      script: [
        { say: 'data is on, and one tick goes by: the lamp is on', then: [{ clock: 0, data: 1 }, { clock: 1 }, { clock: 0 }], want: { out: 1 } },
        { say: 'data goes off: nothing changes without a tick', set: { data: 0 }, want: { out: 1 } },
        { say: 'the clock comes on: the lamp still shows the old value', set: { clock: 1 }, want: { out: 1 } },
        { say: 'the clock goes off: now the new value comes out', set: { clock: 0 }, want: { out: 0 } }],
      hints: ['Data goes into the first cell. What the first cell remembers goes into the second.', 'The two cells must never listen at the same time. So the clock works the first one’s “write”, and NOT the clock works the second one’s.']
    },
    {
      id: 'counter', panel: 'counter', name: 'counter', inputs: ['tick'], momentary: ['tick'], labels: { tick: 'tick' }, outputs: ['out'], counts: true, pace: 24,
      script: [{ say: 'one tick adds one', count: 1 }, { say: 'the next tick adds one more', count: 1 }, { say: 'after 15 it goes back to 0', count: 16 }],
      hints: ['On each tick, the register should take in its own number plus one.', 'The adder adds two numbers. One is the 1. The other should be what the register holds now.', 'The adder’s answer goes into the register. What comes out of the register goes back up to the adder.']
    },
    {
      id: 'pick2', panel: 'pick2', name: 'picker', rows: table(['r1', 'r0'], ['l0', 'l1', 'l2', 'l3'], s => [0, 1, 2, 3].map(n => n === s.r1 * 2 + s.r0)), inputs: ['r1', 'r0'], labels: { r1: 'twos', r0: 'ones', l0: 'row 0', l1: 'row 1', l2: 'row 2', l3: 'row 3' }, outputs: ['l0', 'l1', 'l2', 'l3'],
      given: [['not1.out', 'and0.a'], ['not0.out', 'and0.b'], ['not1.out', 'and1.a'], ['r0', 'and1.b']],
      hints: ['Row 0 and row 1 are done. Each AND listens for one number: row 1 is “not twos, and ones”.', 'Row 2 is the number 10 in twos: twos on, ones off. Row 3 is 11: both on.', 'Row 2’s AND takes the twos wire, and the NOT of the ones. Row 3’s AND takes both wires as they are.']
    }
  ];
  function keep(w) { const o = Object.assign({}, w); delete o.c; return o; }
  const BY_ID = {}; LIST.forEach(c => { BY_ID[c.id] = c; });

  /* The wiring we know works. */
  function solution(id, defs) {
    const ch = BY_ID[id];
    if (ch.kind === 'switches') return Blocks.SWITCHES[ch.panel].wires.filter(w => !fixedSwitch(ch.panel, w)).map(w => w.slice());
    const def = (defs || Blocks.makeDefs())[ch.panel];
    return def.wires.filter(w => !w.fixed).map(w => [w.from, w.to]);
  }
  const fixedSwitch = (panel, w) => (Blocks.SWITCHES[panel].fixedWires || []).some(f => f[0] === w[0] && f[1] === w[1]);

  /* The panel with the reader's wires on it, as something that can be built and drawn. */
  function panelWith(defs, ch, wires) {
    const base = defs[ch.panel], d = Object.assign({}, base);
    d.wires = base.wires.filter(w => w.fixed).concat(wires.map(w => ({ from: w[0], to: w[1] })));
    d.byReader = false;
    const all = Object.assign({}, defs);
    all[ch.panel] = d;
    return all;
  }

  /* Try the reader's wiring. Returns {ok, rows: [{ok, got}], message} */
  function check(id, wires, defs) {
    const ch = BY_ID[id];
    if (ch.kind === 'switches') return checkSwitches(ch, wires);
    const all = panelWith(defs || Blocks.makeDefs(), ch, wires), b = Blocks.build(all, ch.panel, { keepAll: true });
    const fresh = () => { const c = new Sim.Circuit(b.inA, b.inB); c.powerOn(b.order); return c; };
    let message = null;
    const apply = (c, set) => { for (const p in set) b.inputs[p].forEach((w, i) => c.set(w, set[p] >> i & 1)); if (c.settle(600) < 0) { message = 'This wiring chases its own tail: a gate keeps changing its own input, so it never settles.'; c.recheck(); return false; } return true; };
    const read = c => { const o = {}; for (const p in b.outputs) o[p] = b.outputs[p].reduce((n, w, i) => n + (c.val[w] << i), 0); return o; };
    const right = (got, want) => Object.keys(want).every(k => got[k] === want[k]);
    let rows;

    if (ch.rows) {
      // forwards, then backwards, so a wiring that remembers the last question cannot pass by luck
      const c = fresh();
      rows = ch.rows.map(r => { const ok = apply(c, r.set), got = read(c); return { ok: ok && right(got, r.want), got, restless: !ok }; });
      for (let i = ch.rows.length - 1; i >= 0; i--) { const ok = apply(c, ch.rows[i].set); if (!ok || !right(read(c), ch.rows[i].want)) rows[i].ok = false; }
    } else if (ch.trials) {
      const c = fresh();
      rows = ch.trials.map(t => ({ ok: (t.all ? t.all() : [t.row]).every(r => apply(c, r.set) && right(read(c), r.want)) }));
    } else {
      const c = fresh();
      let alive = true;
      const zero = {}; for (const p in b.inputs) zero[p] = 0;
      if (!ch.blinks) alive = apply(c, zero);
      rows = ch.script.map(t => {
        if (!alive) return { ok: false };
        let ok = true;
        if (t.blinks) {
          let changes = 0, last = read(c).out;
          for (let i = 0; i < 60; i++) { c.wave(); const now = read(c).out; if (now !== last) changes++; last = now; }
          ok = changes > 20; message = null;
        } else if (t.count) {
          for (let i = 0; i < t.count && ok; i++) { const was = read(c).out; ok = apply(c, { tick: 1 }) && apply(c, { tick: 0 }) && read(c).out === (was + 1 & 15); }
        } else {
          (t.then || [t.set]).forEach(s => { ok = apply(c, s) && ok; });
          ok = ok && right(read(c), t.want);
        }
        if (!ok) alive = false;            // each line builds on the one before
        return { ok };
      });
    }
    return { ok: rows.every(r => r.ok), rows, message };
  }

  function switchTerms(panel) {
    const names = Object.keys(panel.pins), parts = [];
    panel.parts.forEach(p => { const q = { type: p.type }; for (const t in p.terms) { names.push(p.id + '.' + t); q[t] = p.id + '.' + t; } parts.push(q); });
    return { names, parts };
  }
  function checkSwitches(ch, wires) {
    const panel = Blocks.SWITCHES[ch.panel], t = switchTerms(panel), all = (panel.fixedWires || []).concat(wires);
    const run = set => {
      const r = Sim.settleSwitches(t.names, t.parts, all, set);
      // does the switch matter? Take it out and see
      const without = Sim.settleSwitches(t.names, t.parts.filter(p => p.type !== 'switch'), all, set);
      r.used = ch.outputs.some(o => without.state[o] !== r.state[o]);
      return r;
    };
    let message = null;
    const rows = ch.rows.map(r => { const s = run(r.set), got = {}; ch.outputs.forEach(o => { got[o] = s.state[o]; }); if (s.short) message = 'That joins + straight to −, with nothing in the way. It is called a short circuit, and a real battery would get hot. Take one of those wires out.'; return { ok: !s.short && ch.outputs.every(o => got[o] === r.want[o]), got }; });
    let ok = rows.every(r => r.ok);
    if (!ok && !message && ch.explain) message = ch.explain(rows.map(r => r.got));
    if (ok && ch.extraCheck) { const m = ch.extraCheck(wires, run); if (m) { ok = false; message = m; } }
    return { ok, rows, message };
  }

  /* ---------- hints ---------- */

  const TWINS = { nand: ['a', 'b'], and: ['a', 'b'], or: ['a', 'b'], xor: ['a', 'b'], half: ['a', 'b'], full: ['a', 'b', 'c'], adder4: ['a', 'b'], switch: ['one', 'two'] };
  function permutations(a) { if (a.length < 2) return [a]; const out = []; a.forEach((x, i) => permutations(a.slice(0, i).concat(a.slice(i + 1))).forEach(p => out.push([x].concat(p)))); return out; }

  /* Every way of writing our solution that differs only by swapping like for like. */
  function variants(ch, defs) {
    const sol = solution(ch.id, defs), swaps = [];
    const parts = ch.kind === 'switches' ? Blocks.SWITCHES[ch.panel].parts.map(p => ({ id: p.id, type: p.type })) : defs[ch.panel].parts.map(p => ({ id: p.id, type: p.def }));
    const inUse = new Set(sol.flat());
    if (parts.length > 6) return [sol];
    parts.forEach(p => { const t = TWINS[p.type]; if (t && t.every(x => inUse.has(p.id + '.' + x))) swaps.push(t.map(x => p.id + '.' + x)); });
    (ch.swap || []).forEach(s => swaps.push(s));
    const kinds = {}; parts.forEach(p => { (kinds[p.type] = kinds[p.type] || []).push(p.id); });
    let maps = [{}];
    const tied = ch.kind === 'switches' || !defs[ch.panel].wires.some(w => w.fixed);     // parts already wired in place cannot trade places
    if (tied) Object.values(kinds).filter(k => k.length > 1 && k.length < 5).forEach(ids => { maps = maps.flatMap(m => permutations(ids).map(p => { const o = Object.assign({}, m); ids.forEach((id, i) => { o[id] = p[i]; }); return o; })); });
    let out = maps.map(m => sol.map(w => w.map(t => { const q = t.split('.'); return q.length === 2 && m[q[0]] ? m[q[0]] + '.' + q[1] : t; })));
    swaps.forEach(s => { out = out.flatMap(v => permutations(s).map(p => { const m = {}; s.forEach((x, i) => { m[x] = p[i]; }); return v.map(w => w.map(t => m[t] || t)); })); });
    return out;
  }
  function groups(wires) {
    const up = {}, find = t => { if (up[t] === undefined) up[t] = t; while (up[t] !== t) t = up[t]; return t; };
    wires.forEach(w => { up[find(w[0])] = find(w[1]); });
    return (a, b) => find(a) === find(b);
  }
  /* What to do next: take out a wire that is in the way, or put in one that is missing. */
  function suggest(id, wires, defs) {
    const ch = BY_ID[id];
    let best = null;
    const fixed = ch.kind === 'switches' ? Blocks.SWITCHES[ch.panel].fixedWires || [] : defs[ch.panel].wires.filter(w => w.fixed).map(w => [w.from, w.to]);
    const have = groups(wires.concat(fixed));
    variants(ch, defs).forEach(v => {
      const same = groups(v.concat(fixed));
      const wrong = wires.filter(w => !same(w[0], w[1])), missing = v.filter(w => !have(w[0], w[1]));
      const score = wrong.length * 3 + missing.length;
      if (!best || score < best.score) best = { score, wrong, missing };
    });
    if (best.wrong.length) return { remove: wires.indexOf(best.wrong[0]) };
    if (best.missing.length) return { add: best.missing[0] };
    return null;
  }

  const Challenges = { LIST, BY_ID, check, solution, panelWith, suggest, variants, combos };
  if (typeof window !== 'undefined') window.Challenges = Challenges;
  if (typeof module !== 'undefined') module.exports = Challenges;
})();
