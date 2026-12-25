/* Frame: a lever frame. The levers stand in two positions, back in the frame or pulled. The locking below the floor lets a lever move only when the others stand right.
   needs: these levers must be pulled first, and stay pulled as long as this one is. bars: two levers that may never both be pulled. holds: while this one is pulled, that one cannot move at all. */
(() => {
  'use strict';
  function make(box) {
    const top = Math.max(...box.levers.map(l => l.n)), needs = [], bars = [], holds = [];
    for (let n = 0; n <= top; n++) { needs[n] = (box.needs[n] || []).slice(); bars[n] = []; holds[n] = (box.holds[n] || []).slice(); }
    for (const [a, b] of box.bars) { bars[a].push(b); bars[b].push(a); }
    return { needs, bars, holds, out: Array(top + 1).fill(false), top };
  }
  /* why(f, n): what stops lever n from moving now. An empty list: it is free. Each entry: [the other lever, what is wrong with it]. */
  function why(f, n) {
    const r = [];
    if (!f.out[n]) { for (const m of f.needs[n]) if (!f.out[m]) r.push([m, 'pull']); for (const m of f.bars[n]) if (f.out[m]) r.push([m, 'back']); }
    else for (let m = 1; m <= f.top; m++) if (f.out[m] && f.needs[m].includes(n)) r.push([m, 'back']);
    for (let m = 1; m <= f.top; m++) if (f.out[m] && f.holds[m].includes(n)) r.push([m, 'back']);
    return r;
  }
  function move(f, n) { if (why(f, n).length) return false; f.out[n] = !f.out[n]; return true; }
  /* every: all positions of the frame that can be reached from the one with every lever back. */
  function every(box) {
    const f = make(box), seen = new Set([0]), todo = [0], list = [];
    while (todo.length) { const s = todo.pop(); list.push(s); for (let n = 1; n <= f.top; n++) f.out[n] = !!(s >> n & 1); for (const l of box.levers) if (!why(f, l.n).length) { const q = s ^ 1 << l.n; if (!seen.has(q)) { seen.add(q); todo.push(q); } } }
    return list;
  }
  const api = { make, why, move, every }; if (typeof module !== 'undefined') module.exports = api; else globalThis.Frame = api;
})();
