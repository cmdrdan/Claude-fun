/* sim.js: the one circuit simulator.

   A circuit here is nothing but wires and NAND gates. A wire is on (1) or off (0).
   Every gate takes one "wave" to answer: when an input changes, the output follows
   one wave later. Nothing is ever worked out any other way, whether the circuit is
   a single gate on the bench or the whole computer.

   A wire that comes out of a gate has the same number as the gate, so gate g reads
   wires inA[g] and inB[g] and drives wire g. Wires with inA = -1 come from outside.
   Wire 0 is tied to - (always off) and wire 1 is tied to + (always on). */
(function () {
  'use strict';

  function Circuit(inA, inB) {
    const n = inA.length;
    this.n = n;
    this.inA = Int32Array.from(inA);
    this.inB = Int32Array.from(inB);
    this.val = new Uint8Array(n);
    this.val[1] = 1;
    this.mark = new Uint8Array(n);
    this.cur = new Int32Array(n + 1);
    this.nxt = new Int32Array(n + 1);
    this.pending = 0;       // changes waiting for the next wave
    this.waves = 0;         // waves since power on
    this.flips = 0;         // gate outputs changed since power on
    /* Who listens to each wire. For each listening gate we keep its number and its other
       input, side by side, because that is all a wave needs to work out the gate's answer. */
    const start = new Int32Array(n + 1);
    let gates = 0;
    for (let g = 0; g < n; g++) if (this.inA[g] >= 0) {
      gates++;
      start[this.inA[g] + 1] += 2;
      if (this.inB[g] !== this.inA[g]) start[this.inB[g] + 1] += 2;
    }
    for (let i = 0; i < n; i++) start[i + 1] += start[i];
    const fan = new Int32Array(start[n]);
    const at = start.slice();
    for (let g = 0; g < n; g++) if (this.inA[g] >= 0) {
      const a = this.inA[g], b = this.inB[g];
      fan[at[a]++] = g; fan[at[a]++] = b;
      if (b !== a) { fan[at[b]++] = g; fan[at[b]++] = a; }
    }
    this.start = start;
    this.fan = fan;
    this.gates = gates;
  }

  /* Power on. Every wire starts off, then the gates wake one after another. A loop that
     could settle either way falls to one side, as a real one does. Which side depends on which gate
     wakes first, so the order may be given. */
  Circuit.prototype.powerOn = function (order) {
    const { inA, inB, val, mark, n } = this;
    this.pending = 0;
    mark.fill(0);
    for (let r = 0; r < 60; r++) {
      let changed = false;
      for (let i = 0, m = order ? order.length : n; i < m; i++) {
        const g = order ? order[i] : i;
        if (inA[g] < 0) continue;
        const v = 1 ^ (val[inA[g]] & val[inB[g]]);
        if (v !== val[g]) { val[g] = v; changed = true; }
      }
      if (!changed) return true;
    }
    this.recheck();          // some loop will not settle (a gate feeding itself, say)
    return false;
  };

  /* Compare every gate with its inputs and queue the ones whose answer is out of date. */
  Circuit.prototype.recheck = function () {
    const { inA, inB, val, mark, n } = this;
    this.pending = 0;
    mark.fill(0);
    for (let g = 0; g < n; g++) {
      if (inA[g] < 0) continue;
      const v = 1 ^ (val[inA[g]] & val[inB[g]]);
      if (v !== val[g]) { mark[g] = 1; this.nxt[this.pending++] = g; }
    }
  };

  /* Turn an outside wire on or off. The change goes out with the next wave. */
  Circuit.prototype.set = function (wire, v) {
    v = v ? 1 : 0;
    const now = this.val[wire] ^ this.mark[wire];
    if (now === v) return;
    if (this.mark[wire]) {                 // take back a change that has not gone out yet
      this.mark[wire] = 0;
      const q = this.nxt;
      for (let i = 0; i < this.pending; i++) if (q[i] === wire) { q[i] = q[--this.pending]; break; }
    } else {
      this.mark[wire] = 1;
      this.nxt[this.pending++] = wire;
    }
  };

  /* One wave: apply every waiting change at once, then ask each gate that heard one. */
  Circuit.prototype.wave = function () {
    const val = this.val, mark = this.mark, start = this.start, fan = this.fan;
    const cur = this.nxt, nxt = this.cur, count = this.pending;
    let m = 0;
    for (let i = 0; i < count; i++) { const w = cur[i]; val[w] ^= 1; mark[w] = 0; }
    for (let i = 0; i < count; i++) {
      const w = cur[i], v = val[w], e = start[w + 1];
      for (let k = start[w]; k < e; k += 2) {
        const g = fan[k];
        // NAND: off only when both inputs are on
        if (val[g] === (v & val[fan[k + 1]]) && mark[g] === 0) { mark[g] = 1; nxt[m++] = g; }
      }
    }
    this.cur = cur; this.nxt = nxt;
    this.pending = m;
    this.waves++;
    this.flips += count;
    return m;
  };

  /* Let waves run until nothing changes. Returns the number of waves, or -1 if it never settles. */
  Circuit.prototype.settle = function (limit) {
    limit = limit || 5000;
    let w = 0;
    while (this.pending > 0) { if (w >= limit) return -1; this.wave(); w++; }
    return w;
  };

  /* Switch level, for looking inside one gate and for the first two steps.
     parts: [{type:'switch', control, one, two}, {type:'plus', end}, {type:'minus', end}, {type:'weak', end}]
     links: [[terminal, terminal], ...]   on: {terminal: true} for wires held on from outside
     Returns, for each terminal, 1 (on), 0 (off) or a flag for a short circuit. A wire joined to
     nothing counts as off, because a switch needs its control wire on to close. */
  function settleSwitches(terminals, parts, links, on) {
    const id = {};
    terminals.forEach((t, i) => { id[t] = i; });
    let state = terminals.map(() => 0), short = false, loose = [];
    for (let round = 0; round < 20; round++) {
      const up = terminals.map((_, i) => i);
      const find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
      const join = (a, b) => { up[find(id[a])] = find(id[b]); };
      links.forEach(l => join(l[0], l[1]));
      parts.forEach(p => { if (p.type === 'switch' && state[id[p.control]]) join(p.one, p.two); });
      const strongOn = {}, strongOff = {}, weak = {};
      for (const t in on) if (on[t]) strongOn[find(id[t])] = 1;
      parts.forEach(p => {
        if (p.type === 'plus') strongOn[find(id[p.end])] = 1;
        if (p.type === 'minus') strongOff[find(id[p.end])] = 1;
        if (p.type === 'weak') weak[find(id[p.end])] = 1;
      });
      short = false;
      const next = terminals.map((_, i) => {
        const r = find(i);
        if (strongOn[r] && strongOff[r]) { short = true; return 0; }
        return strongOn[r] ? 1 : strongOff[r] ? 0 : weak[r] ? 1 : 0;
      });
      loose = terminals.filter((_, i) => { const r = find(i); return !strongOn[r] && !strongOff[r] && !weak[r]; });
      const same = next.every((v, i) => v === state[i]);
      state = next;
      if (same) break;
    }
    const out = {};
    terminals.forEach((t, i) => { out[t] = state[i]; });
    return { state: out, short, loose };
  }

  const Sim = { Circuit, settleSwitches };
  if (typeof window !== 'undefined') window.Sim = Sim;
  if (typeof module !== 'undefined') module.exports = Sim;
})();
