// The carving: one block of cells, three shadows. No drawing in here.
//
// A shadow is a Uint8Array of N*N, rows from the top, columns from the left,
// as a person reads it. A block is a Uint8Array of N*N*N, x + N*(y + N*z),
// with x to the right, y up and z toward the reader.
//
//   front  light travels away from the reader and lands on the back wall
//   side   light comes from the right and lands on the left wall
//   above  light comes down and lands on the floor (top of the letter at the back)
(function (root) {
  'use strict';

  function parse(text) {
    const rows = text.split('/');
    const n = rows.length, out = new Uint8Array(n * n);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) out[r * n + c] = rows[r][c] === '#' ? 1 : 0;
    return out;
  }
  function format(shape) {
    const n = Math.round(Math.sqrt(shape.length)), rows = [];
    for (let r = 0; r < n; r++) {
      let s = '';
      for (let c = 0; c < n; c++) s += shape[r * n + c] ? '#' : '.';
      rows.push(s);
    }
    return rows.join('/');
  }
  function count(a) { let n = 0; for (let i = 0; i < a.length; i++) if (a[i]) n++; return n; }

  // Turn by quarter turns to the right, after an optional left-right mirror.
  function turn(shape, quarters, mirror) {
    const n = Math.round(Math.sqrt(shape.length));
    let a = shape;
    if (mirror) {
      const b = new Uint8Array(n * n);
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) b[r * n + c] = a[r * n + n - 1 - c];
      a = b;
    }
    for (let k = ((quarters % 4) + 4) % 4; k > 0; k--) {
      const b = new Uint8Array(n * n);
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) b[r * n + c] = a[(n - 1 - c) * n + r];
      a = b;
    }
    return a === shape ? shape.slice() : a;
  }

  // Where cell (x, y, z) falls in each shadow.
  const frontAt = (n, x, y) => (n - 1 - y) * n + x;
  const sideAt = (n, z, y) => (n - 1 - y) * n + (n - 1 - z);
  const aboveAt = (n, x, z) => z * n + x;

  // Everything that all three letters allow. Any solid whose shadows stay
  // inside the letters is a part of this one, so if this one leaves a gap in a
  // shadow, every solid does.
  function carve(front, side, above) {
    const n = Math.round(Math.sqrt(front.length));
    const cells = new Uint8Array(n * n * n);
    for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) {
      if (!side[sideAt(n, z, y)]) continue;
      for (let x = 0; x < n; x++) if (front[frontAt(n, x, y)] && above[aboveAt(n, x, z)]) cells[x + n * (y + n * z)] = 1;
    }
    return cells;
  }

  function shadows(cells) {
    const n = Math.round(Math.cbrt(cells.length));
    const front = new Uint8Array(n * n), side = new Uint8Array(n * n), above = new Uint8Array(n * n);
    for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (!cells[x + n * (y + n * z)]) continue;
      front[frontAt(n, x, y)] = 1; side[sideAt(n, z, y)] = 1; above[aboveAt(n, x, z)] = 1;
    }
    return { front, side, above };
  }

  // Bit rows make the possible-or-not question quick enough to ask thousands
  // of times while looking for a fix.
  function bits(front, side, above) {
    const n = Math.round(Math.sqrt(front.length));
    const b = { n, Fy: new Int32Array(n), Fx: new Int32Array(n), Sy: new Int32Array(n), Sz: new Int32Array(n), Tx: new Int32Array(n), Tz: new Int32Array(n) };
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const i = r * n + c;
      if (front[i]) { b.Fy[n - 1 - r] |= 1 << c; b.Fx[c] |= 1 << (n - 1 - r); }
      if (side[i]) { b.Sy[n - 1 - r] |= 1 << (n - 1 - c); b.Sz[n - 1 - c] |= 1 << (n - 1 - r); }
      if (above[i]) { b.Tz[r] |= 1 << c; b.Tx[c] |= 1 << r; }
    }
    return b;
  }

  // The rule. A dark spot at (x, y) on the back wall needs one depth z that the
  // side letter allows at height y and the letter above allows at column x.
  // The same holds for the other two walls. `missing` marks the spots with none.
  function check(front, side, above) {
    const b = bits(front, side, above), n = b.n;
    const missing = { front: new Uint8Array(n * n), side: new Uint8Array(n * n), above: new Uint8Array(n * n) };
    const counts = { front: 0, side: 0, above: 0 };
    for (let p = 0; p < n; p++) for (let q = 0; q < n; q++) {
      if ((b.Fy[p] >> q & 1) && !(b.Sy[p] & b.Tx[q])) { missing.front[frontAt(n, q, p)] = 1; counts.front++; }
      if ((b.Sy[p] >> q & 1) && !(b.Fy[p] & b.Tz[q])) { missing.side[sideAt(n, q, p)] = 1; counts.side++; }
      if ((b.Tz[p] >> q & 1) && !(b.Fx[q] & b.Sz[p])) { missing.above[aboveAt(n, q, p)] = 1; counts.above++; }
    }
    const total = counts.front + counts.side + counts.above;
    return { possible: total === 0 && count(front) > 0, total, counts, missing };
  }
  function possible(front, side, above) {
    const b = bits(front, side, above), n = b.n;
    for (let p = 0; p < n; p++) for (let q = 0; q < n; q++) {
      if ((b.Fy[p] >> q & 1) && !(b.Sy[p] & b.Tx[q])) return false;
      if ((b.Sy[p] >> q & 1) && !(b.Fy[p] & b.Tz[q])) return false;
      if ((b.Tz[p] >> q & 1) && !(b.Fx[q] & b.Sz[p])) return false;
    }
    return true;
  }

  // The n cells the light passes on its way to one spot, and which letter
  // cuts each one away: bit 1 for the first of the other two, bit 2 for the second.
  function line(which, spot, front, side, above) {
    const n = Math.round(Math.sqrt(front.length)), r = Math.floor(spot / n), c = spot % n, out = [];
    for (let k = 0; k < n; k++) {
      let x, y, z, cut = 0;
      if (which === 'front') { x = c; y = n - 1 - r; z = k; cut = (side[sideAt(n, z, y)] ? 0 : 1) | (above[aboveAt(n, x, z)] ? 0 : 2); }
      else if (which === 'side') { x = k; y = n - 1 - r; z = n - 1 - c; cut = (front[frontAt(n, x, y)] ? 0 : 1) | (above[aboveAt(n, x, z)] ? 0 : 2); }
      else { x = c; y = k; z = r; cut = (front[frontAt(n, x, y)] ? 0 : 1) | (side[sideAt(n, z, y)] ? 0 : 2); }
      out.push({ x, y, z, cut });
    }
    return out;
  }

  // Pieces, joined face to face.
  function pieces(cells, dims) {
    const n = Math.round(Math.cbrt(cells.length)), W = dims ? dims[0] : n, H = dims ? dims[1] : n, D = dims ? dims[2] : n;
    const label = new Int32Array(cells.length).fill(-1), sizes = [], stack = [];
    for (let i = 0; i < cells.length; i++) {
      if (!cells[i] || label[i] >= 0) continue;
      const id = sizes.length; let size = 0;
      label[i] = id; stack.push(i);
      while (stack.length) {
        const j = stack.pop(); size++;
        const x = j % W, y = Math.floor(j / W) % H, z = Math.floor(j / (W * H));
        const go = k => { if (cells[k] && label[k] < 0) { label[k] = id; stack.push(k); } };
        if (x > 0) go(j - 1); if (x < W - 1) go(j + 1);
        if (y > 0) go(j - W); if (y < H - 1) go(j + W);
        if (z > 0) go(j - W * H); if (z < D - 1) go(j + W * H);
      }
      sizes.push(size);
    }
    return { label, sizes };
  }

  function sameShadow(a, b) { for (let i = 0; i < a.length; i++) if (!a[i] !== !b[i]) return false; return true; }

  // One piece that throws all three shadows exists only if a single piece of
  // the full carving does it alone. Returns that piece, or null.
  function onePiece(cells) {
    const p = pieces(cells);
    if (p.sizes.length === 0) return null;
    if (p.sizes.length === 1) return cells.slice();
    const want = shadows(cells);
    for (let id = 0; id < p.sizes.length; id++) {
      const part = new Uint8Array(cells.length);
      for (let i = 0; i < part.length; i++) if (p.label[i] === id) part[i] = 1;
      const got = shadows(part);
      if (sameShadow(got.front, want.front) && sameShadow(got.side, want.side) && sameShadow(got.above, want.above)) return part;
    }
    return null;
  }

  // Numbers no solid can go below.
  // layers: in each layer the cells must cover one row of two shadows, so it
  //   holds at least as many cells as the longer row. Add up the layers.
  // joined: k cells in one piece share at least k-1 faces. Two cells that share
  //   a face fall on the same spot of one shadow, so the three shadows together
  //   show at most 3k-(k-1) = 2k+1 spots.
  function floorFor(front, side, above) {
    const b = bits(front, side, above), n = b.n;
    const pop = v => { let k = 0; while (v) { v &= v - 1; k++; } return k; };
    let ly = 0, lx = 0, lz = 0, spots = 0;
    for (let i = 0; i < n; i++) {
      ly += Math.max(pop(b.Fy[i]), pop(b.Sy[i]));
      lx += Math.max(pop(b.Fx[i]), pop(b.Tx[i]));
      lz += Math.max(pop(b.Sz[i]), pop(b.Tz[i]));
      spots += pop(b.Fy[i]) + pop(b.Sy[i]) + pop(b.Tz[i]);
    }
    const layers = Math.max(lx, ly, lz), joined = Math.ceil((spots - 1) / 2);
    return { layers, joined, best: Math.max(layers, joined) };
  }

  // Same seed, same numbers, every time.
  function random(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Whittling: start from a one-piece solid and take cells away, keeping every
  // spot of every shadow covered and the solid in one piece. Then, over and
  // over, knock a hole in it, patch the hole with as little as possible, and
  // keep the result when it is no heavier. step(k) does k rounds.
  function whittle(start, seed) {
    const n = Math.round(Math.cbrt(start.length)), n2 = n * n, total = n * n2;
    const rnd = random(seed || 1);
    const allowed = [];
    for (let i = 0; i < total; i++) if (start[i]) allowed.push(i);
    const A = allowed.length, slot = new Int32Array(total).fill(-1);
    allowed.forEach((c, i) => { slot[c] = i; });
    const near = new Int32Array(A * 6).fill(-1), lit = new Int32Array(A * 3);
    allowed.forEach((c, i) => {
      const x = c % n, y = Math.floor(c / n) % n, z = Math.floor(c / n2);
      if (x > 0) near[i * 6] = slot[c - 1]; if (x < n - 1) near[i * 6 + 1] = slot[c + 1];
      if (y > 0) near[i * 6 + 2] = slot[c - n]; if (y < n - 1) near[i * 6 + 3] = slot[c + n];
      if (z > 0) near[i * 6 + 4] = slot[c - n2]; if (z < n - 1) near[i * 6 + 5] = slot[c + n2];
      lit[i * 3] = frontAt(n, x, y); lit[i * 3 + 1] = n2 + sideAt(n, z, y); lit[i * 3 + 2] = 2 * n2 + aboveAt(n, x, z);
    });
    const cover = new Int32Array(3 * n2), need = new Uint8Array(3 * n2);
    const on = new Uint8Array(A).fill(1);
    let size = A;
    for (let i = 0; i < A; i++) for (let k = 0; k < 3; k++) { cover[lit[i * 3 + k]]++; need[lit[i * 3 + k]] = 1; }
    const lines = []; for (let e = 0; e < 3 * n2; e++) if (need[e]) lines.push(e);
    const onLine = new Map(lines.map(e => [e, []]));
    for (let i = 0; i < A; i++) for (let k = 0; k < 3; k++) onLine.get(lit[i * 3 + k]).push(i);
    const add = i => { on[i] = 1; size++; cover[lit[i * 3]]++; cover[lit[i * 3 + 1]]++; cover[lit[i * 3 + 2]]++; };
    const drop = i => { on[i] = 0; size--; cover[lit[i * 3]]--; cover[lit[i * 3 + 1]]--; cover[lit[i * 3 + 2]]--; };
    const seen = new Int32Array(A); let stamp = 0;
    const queue = new Int32Array(A), from = new Int32Array(A), dist = new Int32Array(A);

    // Would the solid stay in one piece without cell i?
    function safe(i) {
      let first = -1, touching = 0;
      for (let d = 0; d < 6; d++) { const j = near[i * 6 + d]; if (j >= 0 && on[j]) { touching++; first = j; } }
      if (touching <= 1) return size > 1;
      stamp++; let head = 0, tail = 0, left = touching - 1;
      seen[first] = stamp; seen[i] = stamp; queue[tail++] = first;
      const target = stamp;
      while (head < tail) {
        const a = queue[head++];
        for (let d = 0; d < 6; d++) {
          const j = near[a * 6 + d];
          if (j < 0 || !on[j] || seen[j] === target) continue;
          seen[j] = target; queue[tail++] = j;
          for (let e = 0; e < 6; e++) if (near[i * 6 + e] === j) { if (--left === 0) return true; }
        }
      }
      return false;
    }
    const spare = i => cover[lit[i * 3]] > 1 && cover[lit[i * 3 + 1]] > 1 && cover[lit[i * 3 + 2]] > 1;
    const order = new Int32Array(A);
    function shuffle(k) { for (let i = k - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t; } }
    function prune() {
      let k = 0;
      for (let i = 0; i < A; i++) if (on[i] && spare(i)) order[k++] = i;
      shuffle(k);
      for (let pass = 0; pass < 2; pass++) for (let q = 0; q < k; q++) { const i = order[q]; if (on[i] && spare(i) && safe(i)) drop(i); }
    }
    const gain = i => (cover[lit[i * 3]] === 0) + (cover[lit[i * 3 + 1]] === 0) + (cover[lit[i * 3 + 2]] === 0);
    const touch = i => { let t = 0; for (let d = 0; d < 6; d++) { const j = near[i * 6 + d]; if (j >= 0 && on[j]) t++; } return t; };
    function patch() {
      // Cover the open spots, best cell first.
      const open = lines.filter(e => cover[e] === 0);
      for (let q = open.length - 1; q > 0; q--) { const j = Math.floor(rnd() * (q + 1)), t = open[q]; open[q] = open[j]; open[j] = t; }
      for (const e of open) {
        if (cover[e]) continue;
        let best = -1, bestV = -1;
        for (const i of onLine.get(e)) { const t = touch(i), v = gain(i) * 2 + (t === 1 ? 1.5 : t > 1 ? 0.8 : 0) + rnd(); if (v > bestV) { bestV = v; best = i; } }
        add(best);
      }
      // Join loose pieces by the shortest way through the allowed cells.
      for (;;) {
        stamp++; let head = 0, tail = 0, start0 = -1, c = 0;
        for (let i = 0; i < A; i++) if (on[i]) { start0 = i; if (c++ > rnd() * size) break; }
        seen[start0] = stamp; from[start0] = -1; queue[tail++] = start0; let reached = 1;
        while (head < tail) { const a = queue[head++]; for (let d = 0; d < 6; d++) { const j = near[a * 6 + d]; if (j >= 0 && on[j] && seen[j] !== stamp) { seen[j] = stamp; from[j] = -1; queue[tail++] = j; reached++; } } }
        if (reached === size) return;
        head = 0; let hit = -1;
        while (head < tail && hit < 0) {
          const a = queue[head++], s = Math.floor(rnd() * 6);
          for (let q = 0; q < 6; q++) {
            const j = near[a * 6 + (q + s) % 6];
            if (j < 0 || seen[j] === stamp) continue;
            seen[j] = stamp; from[j] = a;
            if (on[j]) { hit = j; break; }
            queue[tail++] = j;
          }
        }
        for (let j = from[hit]; j >= 0 && !on[j]; j = from[j]) add(j);
      }
    }
    prune();
    let best = on.slice(), bestSize = size, cur = on.slice(), curSize = size, rounds = 0;
    const restore = src => { for (let i = 0; i < A; i++) if (on[i] !== src[i]) { if (src[i]) add(i); else drop(i); } };
    return {
      step(k) {
        for (let q = 0; q < k; q++, rounds++) {
          const hole = 1 + Math.floor(rnd() * rnd() * 9);
          const c = allowed[Math.floor(rnd() * A)], cx = c % n, cy = Math.floor(c / n) % n, cz = Math.floor(c / n2), rad = 1 + Math.floor(rnd() * 3);
          if (rnd() < 0.6) {
            for (let i = 0; i < A; i++) if (on[i]) {
              const a = allowed[i], dx = Math.abs(a % n - cx), dy = Math.abs(Math.floor(a / n) % n - cy), dz = Math.abs(Math.floor(a / n2) - cz);
              if (dx + dy + dz <= rad + 1 && rnd() < 0.8) drop(i);
            }
          } else for (let h = 0; h < hole; h++) { const i = Math.floor(rnd() * A); if (on[i]) drop(i); }
          if (size === 0) { restore(cur); continue; }
          patch(); prune();
          if (size <= curSize || rnd() < 0.02 * Math.pow(0.2, size - curSize - 1)) { cur = on.slice(); curSize = size; if (size < bestSize) { bestSize = size; best = on.slice(); } }
          else restore(cur);
        }
        return bestSize;
      },
      get size() { return bestSize; },
      get rounds() { return rounds; },
      cells() { const out = new Uint8Array(total); for (let i = 0; i < A; i++) if (best[i]) out[allowed[i]] = 1; return out; }
    };
  }

  // What falls away. Three cuts, one per light; each cut takes the cells
  // outside its letter, in loose chunks.
  function cuts(front, side, above, order) {
    const n = Math.round(Math.sqrt(front.length)), now = new Uint8Array(n * n * n).fill(1), out = [];
    const keep = [(x, y, z) => front[frontAt(n, x, y)], (x, y, z) => side[sideAt(n, z, y)], (x, y, z) => above[aboveAt(n, x, z)]];
    (order || [0, 1, 2]).forEach(k => {
      const name = ['front', 'side', 'above'][k], waste = new Uint8Array(now.length);
      for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const i = x + n * (y + n * z);
        if (now[i] && !keep[k](x, y, z)) { waste[i] = 1; now[i] = 0; }
      }
      const p = pieces(waste), chunks = p.sizes.map(() => new Uint8Array(now.length));
      for (let i = 0; i < waste.length; i++) if (waste[i]) chunks[p.label[i]][i] = 1;
      out.push({ name, chunks, after: now.slice() });
    });
    return out;
  }

  // Fewest changes that make an impossible set work, tried one after another:
  // for each open spot choose the cell that needs the fewest new dark spots in
  // the other two letters. Not proven to be the fewest, so the page says "add",
  // never "at least".
  function addSpots(front, side, above) {
    const n = Math.round(Math.sqrt(front.length));
    const f = front.slice(), s = side.slice(), t = above.slice(), added = [];
    for (let guard = 0; guard < 3 * n * n; guard++) {
      const c = check(f, s, t);
      if (c.total === 0) break;
      let best = null, bestV = -Infinity;
      for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const a = frontAt(n, x, y), b = sideAt(n, z, y), d = aboveAt(n, x, z);
        const mends = c.missing.front[a] + c.missing.side[b] + c.missing.above[d];
        if (!mends) continue;
        const cost = (f[a] ? 0 : 1) + (s[b] ? 0 : 1) + (t[d] ? 0 : 1);
        // Spots added beside dark ones look like part of the letter.
        let hug = 0;
        [[f, a], [s, b], [t, d]].forEach(([g, i]) => {
          if (g[i]) return; const r = Math.floor(i / n), q = i % n;
          hug += (r > 0 && g[i - n] ? 1 : 0) + (r < n - 1 && g[i + n] ? 1 : 0) + (q > 0 && g[i - 1] ? 1 : 0) + (q < n - 1 && g[i + 1] ? 1 : 0);
        });
        const v = mends * 10 - cost * 14 + hug;
        if (v > bestV) { bestV = v; best = [a, b, d]; }
      }
      [[f, 'front', best[0]], [s, 'side', best[1]], [t, 'above', best[2]]].forEach(([g, name, i]) => { if (!g[i]) { g[i] = 1; added.push({ name, spot: i }); } });
    }
    return { front: f, side: s, above: t, added };
  }

  // Small changes that make the set possible, gentlest first. `slots` holds
  // three {medium, thick, weight, quarters, mirror}; medium or thick may be
  // null when a shape comes in only one thickness.
  // Thicker letters come first, because they leave the word as it was. Trading
  // places comes next, because it changes only the order. A letter on the floor
  // has no right way up, so that one is turned sooner than the others.
  function fixes(slots, limit) {
    const names = ['front', 'side', 'above'];
    const options = slots.map((slot, k) => {
      const list = [];
      for (const weight of ['medium', 'thick']) {
        if (!slot[weight]) continue;
        for (let mirror = 0; mirror < 2; mirror++) for (let q = 0; q < 4; q++) {
          const moves = [];
          let cost = 0;
          if (weight !== slot.weight) { cost += 1; moves.push({ slot: k, kind: 'thickness', weight }); }
          const dq = (q - slot.quarters + 4) % 4, flip = !!mirror !== !!slot.mirror;
          if (flip) { cost += k === 2 ? 4.2 : 3.4; }
          if (dq) cost += k === 2 ? (dq === 2 ? 3.1 : 3.2) : (dq === 2 ? 3.6 : 4);
          if (flip || dq) moves.push({ slot: k, kind: flip && dq ? 'both' : flip ? 'mirror' : 'turn', by: dq });
          list.push({ slot: k, weight, quarters: q, mirror: !!mirror, shape: turn(slot[weight], q, !!mirror), cost, moves });
        }
      }
      // Shapes that look the same after a turn are the same option.
      const byLook = new Map();
      for (const o of list) { const key = format(o.shape); if (!byLook.has(key) || byLook.get(key).cost > o.cost) byLook.set(key, o); }
      return [...byLook.values()].sort((a, b) => a.cost - b.cost);
    });
    const found = [];
    for (const f of options[0]) for (const s of options[1]) {
      if (f.cost + s.cost > 8) break;
      for (const a of options[2]) {
        const cost = f.cost + s.cost + a.cost;
        if (cost === 0 || cost > 9) continue;
        if (possible(f.shape, s.shape, a.shape)) found.push({ cost, order: [0, 1, 2], picks: [f, s, a], moves: [...f.moves, ...s.moves, ...a.moves] });
      }
    }
    // Trading places: the same letters, thrown by different lights. The one
    // that lands on the floor may turn, and any of them may change thickness.
    for (const order of [[0, 2, 1], [1, 0, 2], [2, 1, 0], [1, 2, 0], [2, 0, 1]]) {
      const lists = order.map((k, place) => options[k].filter(o => o.moves.every(m => m.kind === 'thickness' || (place === 2 && m.kind === 'turn')))
        .map(o => { const turned = o.moves.some(m => m.kind === 'turn'); return Object.assign({}, o, { cost: o.cost - (turned && o.slot !== 2 ? 1.9 : 0) }); }));
      for (const f of lists[0]) for (const s of lists[1]) for (const a of lists[2]) {
        if (possible(f.shape, s.shape, a.shape)) found.push({ cost: 3.05 + f.cost + s.cost + a.cost, order, picks: [f, s, a], moves: [{ kind: 'order', order }, ...f.moves, ...s.moves, ...a.moves] });
      }
    }
    found.sort((a, b) => a.cost - b.cost || a.moves.length - b.moves.length);
    // Offer different kinds of change, not ten versions of one.
    const out = [], kinds = new Set();
    for (const f of found) {
      const kind = f.moves.map(m => m.kind + (m.slot === undefined ? '' : names[m.slot])).sort().join();
      if (kinds.has(kind)) continue;
      if (out.some(o => o.moves.every(m => f.moves.some(g => g.kind === m.kind && g.slot === m.slot)))) continue;
      kinds.add(kind); out.push(f);
      if (out.length >= (limit || 3)) break;
    }
    return out;
  }

  // A closed surface for 3D printing. Every edge belongs to two triangles.
  // Where two cells touch only along an edge or at a corner, a plain surface
  // would pinch, so the two sides are drawn apart there by a hair (gap mm each).
  function mesh(cells, mm, gap) {
    const n = Math.round(Math.cbrt(cells.length));
    const size = mm || 10, hair = (gap === undefined ? 0.15 : gap) / size;
    const at = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < n && y < n && z < n && cells[x + n * (y + n * z)] ? 1 : 0;
    const verts = [], ids = new Map(), tris = [];
    const vertex = (key, make) => { let v = ids.get(key); if (v === undefined) { v = verts.length / 3; ids.set(key, v); const p = make(); verts.push(p[0], p[1], p[2]); } return v; };
    // Around a grid corner, which of the eight cells hang together face to face.
    // Returns, for the given cell, a group number and how many groups there are.
    const cornerCache = new Map();
    function corner(gx, gy, gz) {
      const key = gx + (n + 1) * (gy + (n + 1) * gz);
      let c = cornerCache.get(key);
      if (c) return c;
      const full = [], group = new Int8Array(8).fill(-1);
      for (let k = 0; k < 8; k++) full[k] = at(gx - 1 + (k & 1), gy - 1 + (k >> 1 & 1), gz - 1 + (k >> 2 & 1));
      let groups = 0; const mid = [];
      for (let k = 0; k < 8; k++) {
        if (!full[k] || group[k] >= 0) continue;
        const stack = [k]; group[k] = groups; let sx = 0, sy = 0, sz = 0, m = 0;
        while (stack.length) {
          const a = stack.pop(); sx += (a & 1) - 0.5; sy += (a >> 1 & 1) - 0.5; sz += (a >> 2 & 1) - 0.5; m++;
          for (const b of [1, 2, 4]) { const o = a ^ b; if (full[o] && group[o] < 0) { group[o] = groups; stack.push(o); } }
        }
        mid.push([sx / m, sy / m, sz / m]); groups++;
      }
      c = { group, groups, mid }; cornerCache.set(key, c);
      return c;
    }
    const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (!at(x, y, z)) continue;
      for (const d of dirs) {
        if (at(x + d[0], y + d[1], z + d[2])) continue;
        // The four corners, turning left as seen from outside.
        const axis = d[0] ? 0 : d[1] ? 1 : 2, u = (axis + 1) % 3, v = (axis + 2) % 3, up = d[axis] > 0;
        const ring = up ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [0, 1], [1, 1], [1, 0]];
        const pts = ring.map(q => { const p = [x, y, z]; p[axis] += up ? 1 : 0; p[u] += q[0]; p[v] += q[1]; return p; });
        const poly = []; let bent = false;
        for (let e = 0; e < 4; e++) {
          const p = pts[e], q = pts[(e + 1) % 4], c = corner(p[0], p[1], p[2]);
          const k = (x - p[0] + 1) | (y - p[1] + 1) << 1 | (z - p[2] + 1) << 2, g = c.group[k];
          poly.push(vertex('c' + p + '/' + g, () => c.groups > 1 ? [p[0] + c.mid[g][0] * 2 * hair, p[1] + c.mid[g][1] * 2 * hair, p[2] + c.mid[g][2] * 2 * hair] : p));
          if (c.groups > 1) bent = true;
          // A pinched edge: this cell and the one diagonally across it, with
          // the two between them empty. It gets its own middle point.
          const out = [0, 0, 0]; const w = p[u] !== q[u] ? v : u; out[w] = p[w] > [x, y, z][w] ? 1 : -1;
          const beside = at(x + out[0], y + out[1], z + out[2]), across = at(x + out[0] + d[0], y + out[1] + d[1], z + out[2] + d[2]);
          if (!beside && across) {
            bent = true;
            const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
            poly.push(vertex('e' + m + '/' + x + ',' + y + ',' + z, () => { const o = m.slice(); o[axis] -= d[axis] * hair; o[w] -= out[w] * hair; return o; }));
          }
        }
        if (!bent) tris.push(poly[0], poly[1], poly[2], poly[0], poly[2], poly[3]);
        else {
          const mid = [x + 0.5, y + 0.5, z + 0.5]; mid[axis] += d[axis] / 2;
          const m = vertex('f' + mid + d, () => mid);
          for (let e = 0; e < poly.length; e++) tris.push(m, poly[e], poly[(e + 1) % poly.length]);
        }
      }
    }
    for (let i = 0; i < verts.length; i++) verts[i] *= size;
    return { verts, tris };
  }

  // Printers take z as up, so the block's height becomes z here.
  function stl(cells, mm, name) {
    const m = mesh(cells, mm), n = Math.round(Math.cbrt(cells.length)), size = mm || 10, title = name || 'three_shadows';
    const num = v => String(Math.round(v * 1000) / 1000);
    const P = i => [m.verts[i * 3], n * size - m.verts[i * 3 + 2], m.verts[i * 3 + 1]];
    const out = ['solid ' + title];
    for (let t = 0; t < m.tris.length; t += 3) {
      const a = P(m.tris[t]), b = P(m.tris[t + 1]), c = P(m.tris[t + 2]);
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
      out.push('facet normal ' + num(nx / l) + ' ' + num(ny / l) + ' ' + num(nz / l), 'outer loop',
        'vertex ' + a.map(num).join(' '), 'vertex ' + b.map(num).join(' '), 'vertex ' + c.map(num).join(' '), 'endloop', 'endfacet');
    }
    out.push('endsolid ' + title, '');
    return out.join('\n');
  }

  // The order in which the three walls are read on the stage: left, right, floor.
  // That is side, front, above, as places in a list of front, side, above.
  const READ = [1, 0, 2];

  const api = { READ, parse, format, count, turn, frontAt, sideAt, aboveAt, carve, shadows, sameShadow, check, possible, line, pieces, onePiece, floorFor, random, whittle, cuts, addSpots, fixes, mesh, stl };
  root.Solid = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
