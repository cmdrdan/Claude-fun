// The puzzle side: given the wanted shadows, find a solid with the fewest
// cubes that throws them, and prove no smaller one exists.
//
// A puzzle is { size: [w, h, d], front, side, above, falls, joined }.
//   front  rows from the top, w columns   (or missing, when that wall is unused)
//   side   rows from the top, d columns, the nearest cube on the left
//   above  rows from the back, w columns
//   falls  true: a cube needs the board or another cube straight below it
//   joined true: the cubes must hang together face to face, in one piece
(function (root) {
  'use strict';

  const SIDES = ['front', 'side', 'above'];

  function spotOf(which, size, x, y, z) {
    const [w, h, d] = size;
    if (which === 'front') return (h - 1 - y) * w + x;
    if (which === 'side') return (h - 1 - y) * d + (d - 1 - z);
    return z * w + x;
  }
  function readShape(text) {
    if (!text) return null;
    const rows = text.split('/'), out = [];
    for (const r of rows) for (const c of r) out.push(c === '#' ? 1 : 0);
    return Uint8Array.from(out);
  }
  function shadowsOf(size, cells) {
    const [w, h, d] = size;
    const out = { front: new Uint8Array(w * h), side: new Uint8Array(d * h), above: new Uint8Array(w * d) };
    for (let z = 0; z < d; z++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (cells[x + w * (y + h * z)]) for (const s of SIDES) out[s][spotOf(s, size, x, y, z)] = 1;
    }
    return out;
  }
  function pieceCount(size, cells) {
    const [w, h, d] = size, seen = new Uint8Array(cells.length); let n = 0;
    for (let i = 0; i < cells.length; i++) {
      if (!cells[i] || seen[i]) continue;
      n++; const st = [i]; seen[i] = 1;
      while (st.length) { const j = st.pop(); for (const k of around(size, j)) if (cells[k] && !seen[k]) { seen[k] = 1; st.push(k); } }
    }
    return n;
  }
  function around(size, i) {
    const [w, h, d] = size, x = i % w, y = Math.floor(i / w) % h, z = Math.floor(i / (w * h)), out = [];
    if (x > 0) out.push(i - 1); if (x < w - 1) out.push(i + 1);
    if (y > 0) out.push(i - w); if (y < h - 1) out.push(i + w);
    if (z > 0) out.push(i - w * h); if (z < d - 1) out.push(i + w * h);
    return out;
  }

  // How the cubes on the board compare with what is wanted.
  function judge(puzzle, cells) {
    const got = shadowsOf(puzzle.size, cells), spots = {};
    let missing = 0, extra = 0, used = 0;
    for (const s of SIDES) {
      const want = readShape(puzzle[s]);
      if (!want) continue;
      spots[s] = new Int8Array(want.length); // 0 light and right, 1 dark and right, 2 still light, -1 dark but should be light
      for (let i = 0; i < want.length; i++) {
        if (want[i]) { if (got[s][i]) spots[s][i] = 1; else { spots[s][i] = 2; missing++; } }
        else if (got[s][i]) { spots[s][i] = -1; extra++; }
      }
    }
    for (let i = 0; i < cells.length; i++) if (cells[i]) used++;
    const loose = puzzle.joined && used ? pieceCount(puzzle.size, cells) : 1;
    let hanging = 0;
    if (puzzle.falls) { const [w, h] = puzzle.size; for (let i = 0; i < cells.length; i++) if (cells[i] && Math.floor(i / w) % h > 0 && !cells[i - w]) hanging++; }
    return { spots, missing, extra, used, pieces: loose, hanging, solved: used > 0 && !missing && !extra && loose === 1 && !hanging };
  }

  function prepare(puzzle) {
    const size = puzzle.size, [w, h, d] = size, total = w * h * d;
    const want = {}; let spots = 0; const base = {};
    for (const s of SIDES) { want[s] = readShape(puzzle[s]); base[s] = spots; if (want[s]) spots += want[s].length; }
    const cells = [], slot = new Int32Array(total).fill(-1);
    for (let i = 0; i < total; i++) {
      const x = i % w, y = Math.floor(i / w) % h, z = Math.floor(i / (w * h));
      let ok = true;
      for (const s of SIDES) if (want[s] && !want[s][spotOf(s, size, x, y, z)]) ok = false;
      if (ok && puzzle.falls && y > 0 && slot[i - w] < 0) ok = false;
      if (ok) { slot[i] = cells.length; cells.push(i); }
    }
    const lit = cells.map(i => {
      const x = i % w, y = Math.floor(i / w) % h, z = Math.floor(i / (w * h)), out = [];
      for (const s of SIDES) if (want[s]) out.push(base[s] + spotOf(s, size, x, y, z));
      return out;
    });
    const near = cells.map(i => around(size, i).map(k => slot[k]).filter(k => k >= 0));
    const need = [];
    for (const s of SIDES) if (want[s]) for (let k = 0; k < want[s].length; k++) if (want[s][k]) need.push(base[s] + k);
    const on = new Map(need.map(e => [e, []]));
    lit.forEach((l, c) => l.forEach(e => on.get(e).push(c)));
    // Layers: for each direction, which wanted spots lie in which slice.
    // Two shadows see each slice as a row or a column.
    const groups = [];
    const slices = (n, pick) => { const rows = []; for (let k = 0; k < n; k++) rows.push(pick(k).filter(r => r)); return rows; };
    const row = (s, test) => want[s] ? need.filter(e => e >= base[s] && e < base[s] + want[s].length && test(e - base[s])) : null;
    groups.push(slices(h, y => [row('front', e => Math.floor(e / w) === h - 1 - y), row('side', e => Math.floor(e / d) === h - 1 - y)]));
    groups.push(slices(w, x => [row('front', e => e % w === x), row('above', e => e % w === x)]));
    groups.push(slices(d, z => [row('side', e => e % d === d - 1 - z), row('above', e => Math.floor(e / w) === z)]));
    const below = cells.map(i => (puzzle.falls && Math.floor(i / w) % h > 0) ? slot[i - w] : -1);
    const over = cells.map(i => (puzzle.falls && Math.floor(i / w) % h < h - 1) ? slot[i + w] : -1);
    return { size, want, cells, slot, lit, near, need, on, groups, spots, below, over, lines: need.length, views: SIDES.filter(s => want[s]).length };
  }

  // A number no solid can go below, by counting alone.
  function floorFor(puzzle, prep) {
    const p = prep || prepare(puzzle);
    let best = 0;
    for (const g of p.groups) { let sum = 0; for (const rows of g) { let m = 0; for (const r of rows) m = Math.max(m, r.length); sum += m; } best = Math.max(best, sum); }
    // One piece of k cubes shares k-1 faces, and each shared face hides one spot.
    if (puzzle.joined && p.views === 3) best = Math.max(best, Math.ceil((p.lines - 1) / 2));
    return best;
  }

  // Search every solid with at most k cubes. Calls found(cells) for each one
  // with exactly the wanted shadows; stop when it returns true.
  // options.prefer: cube positions to try first (used by hints)
  // options.budget: give up after this many steps (never used for proofs)
  function search(puzzle, k, found, options) {
    const p = prepare(puzzle), o = options || {}, n = p.cells.length, joined = !!puzzle.joined;
    const state = new Int8Array(n), cover = new Int32Array(p.spots), choices = new Int32Array(p.spots);
    for (const e of p.need) { choices[e] = p.on.get(e).length; if (!choices[e]) return { complete: true, steps: 0, possible: false }; }
    const prefer = new Uint8Array(n);
    if (o.prefer) for (const i of o.prefer) if (p.slot[i] >= 0) prefer[p.slot[i]] = 1;
    let used = 0, steps = 0, stopped = false, over = false;
    const slack = 2 * k + 1 - p.lines, tight = joined && p.views === 3;
    const trail = [];
    const choose = c => { while (c >= 0 && state[c] === 0) { state[c] = 1; used++; for (const e of p.lit[c]) cover[e]++; trail.push(c); c = p.below[c]; } return c < 0 || state[c] === 1; };
    const rule = c => { while (c >= 0 && state[c] === 0) { state[c] = -1; for (const e of p.lit[c]) choices[e]--; trail.push(c); c = p.over[c]; } };
    const undo = mark => { while (trail.length > mark) { const c = trail.pop(); if (state[c] === 1) { used--; for (const e of p.lit[c]) cover[e]--; } else for (const e of p.lit[c]) choices[e]++; state[c] = 0; } };
    const seen = new Int32Array(n); let stamp = 0;
    const queue = new Int32Array(n), dist = new Int32Array(n);

    // Joined solids: can the chosen cubes still meet, and how many more are
    // needed at least? Also counts wasted faces against the slack.
    function apart() {
      let first = -1; for (let i = 0; i < n; i++) if (state[i] === 1) { first = i; break; }
      if (first < 0) return { ok: true, extra: 0, comp: null };
      // Which chosen cubes touch already?
      let comps = 0, pairs = 0, small = null, smallSize = Infinity; stamp++;
      for (let i = 0; i < n; i++) {
        if (state[i] !== 1 || seen[i] === stamp) continue;
        let head = 0, tail = 0; const list = []; queue[tail++] = i; seen[i] = stamp;
        while (head < tail) { const a = queue[head++]; list.push(a); for (const b of p.near[a]) if (state[b] === 1) { pairs++; if (seen[b] !== stamp) { seen[b] = stamp; queue[tail++] = b; } } }
        comps++; if (list.length < smallSize) { smallSize = list.length; small = list; }
      }
      pairs /= 2;
      if (tight) {
        let waste = pairs - (used - comps); // closed loops
        if (waste > slack) return { ok: false };
        for (const e of p.need) {
          if (cover[e] < 2) continue;
          let last = -1, broken = false; const on = p.on.get(e);
          // Cells on one line come in order; a ruled-out or missing cell between two chosen ones is a gap for good.
          let prevPos = -1;
          for (const c of on) {
            const s = state[c];
            if (prevPos >= 0 && !touching(prevPos, c)) broken = true;
            prevPos = c;
            if (s === -1) broken = true;
            if (s === 1) { if (last >= 0 && broken) waste++; last = c; broken = false; }
          }
          if (waste > slack) return { ok: false };
        }
      }
      if (comps === 1) return { ok: true, extra: 0, comp: null };
      // Shortest way from the smallest group to any other.
      stamp++; let head = 0, tail = 0, reach = Infinity; const mine = new Set(small);
      for (const a of small) { seen[a] = stamp; dist[a] = 0; queue[tail++] = a; }
      let met = small.length;
      while (head < tail) {
        const a = queue[head++];
        for (const b of p.near[a]) {
          if (state[b] === -1 || seen[b] === stamp) continue;
          seen[b] = stamp; dist[b] = dist[a] + 1; queue[tail++] = b;
          if (state[b] === 1) { met++; if (dist[b] - 1 < reach) reach = dist[b] - 1; }
        }
      }
      if (met < used) return { ok: false };
      return { ok: true, extra: Math.max(reach, Math.ceil((comps - 1) / 5)), comp: small };
    }
    const touching = (a, b) => p.near[a].indexOf(b) >= 0;

    function visit() {
      if (stopped) return;
      steps++;
      if (o.budget && steps > o.budget) { stopped = true; over = true; return; }
      const left = k - used;
      if (left < 0) return;
      for (const g of p.groups) {
        let sum = 0;
        for (const rows of g) { let m = 0; for (const r of rows) { let u = 0; for (let q = 0; q < r.length; q++) if (!cover[r[q]]) u++; if (u > m) m = u; } sum += m; }
        if (sum > left) return;
      }
      let ap = null;
      if (joined) { ap = apart(); if (!ap.ok || ap.extra > left) return; }
      let pick = -1, few = Infinity;
      for (const e of p.need) if (!cover[e] && choices[e] < few) { few = choices[e]; pick = e; if (few <= 1) break; }
      let list;
      if (pick >= 0) {
        if (few === 0) return;
        list = p.on.get(pick).filter(c => state[c] === 0);
      } else if (joined && ap.comp) {
        const s = new Set(); for (const a of ap.comp) for (const b of p.near[a]) if (state[b] === 0) s.add(b);
        list = [...s];
      } else {
        const out = new Uint8Array(p.size[0] * p.size[1] * p.size[2]);
        for (let i = 0; i < n; i++) if (state[i] === 1) out[p.cells[i]] = 1;
        if (found(out, used)) stopped = true;
        return;
      }
      if (left === 0) return;
      const value = c => { let v = prefer[c] * 100; for (const e of p.lit[c]) if (!cover[e]) v += 3; if (joined) for (const b of p.near[c]) if (state[b] === 1) v += 2; return v; };
      const ranked = list.map(c => [value(c), c]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
      const mark = trail.length;
      for (const [, c] of ranked) {
        if (state[c] !== 0) continue;
        const inner = trail.length;
        if (choose(c)) visit();
        undo(inner);
        if (stopped) break;
        rule(c); // every solid with this cube has been looked at
      }
      undo(mark);
    }
    visit();
    return { complete: !over, steps, possible: true };
  }

  // The fewest cubes, with proof: every smaller number has been searched and
  // ruled out, starting from the counting floor.
  function fewest(puzzle, options) {
    const p = prepare(puzzle), low = floorFor(puzzle, p), top = p.cells.length;
    let steps = 0;
    for (let k = Math.max(1, low); k <= top; k++) {
      let answer = null;
      const r = search(puzzle, k, cells => { answer = cells; return true; }, options);
      steps += r.steps;
      if (!r.possible) return { fewest: null, cells: null, floor: low, steps };
      if (answer) return { fewest: k, cells: answer, floor: low, steps };
      if (!r.complete) return { fewest: null, gaveUp: true, at: k, floor: low, steps };
    }
    return { fewest: null, cells: null, floor: low, steps };
  }

  function listOf(cells) { const out = []; for (let i = 0; i < cells.length; i++) if (cells[i]) out.push(i); return out; }

  // A best solid close to what is already on the board.
  function closest(puzzle, k, current, budget) {
    let best = null, bestShared = -1, tries = 0;
    search(puzzle, k, cells => {
      let shared = 0; for (const i of current) if (cells[i]) shared++;
      if (shared > bestShared) { bestShared = shared; best = cells; }
      return shared === current.length || ++tries > 400;
    }, { prefer: current, budget: budget || 20000 });
    return best;
  }

  const api = { SIDES, spotOf, readShape, shadowsOf, pieceCount, around, judge, prepare, floorFor, search, fewest, closest, listOf };
  root.Solver = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
