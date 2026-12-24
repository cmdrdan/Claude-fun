/* The knot bench: the mathematics.
 *
 * Nothing here draws or touches the page. Three jobs:
 *   1. read a finger stroke, or a rope lying in space, as a DIAGRAM
 *      (which strand passes over which, in what order);
 *   2. change a diagram without changing the knot (Reidemeister moves, and the
 *      longer "lift a strand and lay it down elsewhere" move built from them);
 *   3. compute things that no such change can alter: colourings, the Alexander
 *      polynomial, the Jones polynomial.
 *
 * How a diagram is stored. Every crossing has four ends, numbered anticlockwise
 * 0,1,2,3. Ends 0 and 2 belong to the strand underneath, 1 and 3 to the strand
 * on top. End s of crossing c is the number 4*c+s, and adj[that] is the end it
 * is joined to by a piece of rope. Nothing else is needed: that is a picture on
 * a sphere, complete with who is on top.
 */
(function () {
  'use strict';

  // ---------------------------------------------------------------- chance
  // Seeded, so that everything can be run again exactly.
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------------------------------------------------------------- diagrams
  /* A visit list is the other way to write a diagram: walk along the rope and
   * note, each time you meet a crossing, which one it is and whether you are on
   * top. With the sign of each crossing it says everything.
   *   {n, seq:[2n crossing numbers], over:[2n 0/1], sign:[n of +1/-1]}
   */
  function fromVisits(v) {
    const n = v.n, adj = new Int32Array(4 * n);
    const inn = new Int32Array(2 * n), out = new Int32Array(2 * n);
    for (let k = 0; k < 2 * n; k++) {
      const c = v.seq[k];
      if (!v.over[k]) { inn[k] = 4 * c; out[k] = 4 * c + 2; }
      else if (v.sign[c] > 0) { inn[k] = 4 * c + 3; out[k] = 4 * c + 1; }
      else { inn[k] = 4 * c + 1; out[k] = 4 * c + 3; }
    }
    for (let k = 0; k < 2 * n; k++) {
      const j = (k + 1) % (2 * n);
      adj[out[k]] = inn[j]; adj[inn[j]] = out[k];
    }
    return { n, adj };
  }

  function toVisits(d, startDart) {
    const n = d.n, seq = [], over = [], sign = new Array(n).fill(0);
    if (!n) return { n: 0, seq, over, sign, closed: true, ends: [] };
    const under = new Int8Array(n).fill(-1), top = new Int8Array(n).fill(-1);
    const id = new Int32Array(n).fill(-1);
    const back = [], ends = [];
    let e = startDart === undefined ? 0 : startDart, m = 0;
    const first = e;
    let steps = 0;
    do {
      const c = e >> 2, s = e & 3;
      if (id[c] < 0) { id[c] = m++; back.push(c); }
      seq.push(id[c]); over.push(s & 1); ends.push(e);
      if (s & 1) top[c] = s; else under[c] = s;
      e = d.adj[4 * c + ((s + 2) & 3)];
      if (++steps > 2 * n) break;
    } while (e !== first);
    for (let c = 0; c < n; c++) {
      if (id[c] >= 0) sign[id[c]] = top[c] === ((under[c] + 3) & 3) ? 1 : -1;
    }
    return { n, seq, over, sign, back, ends, closed: seq.length === 2 * n };
  }

  // Planar diagram code [[i,j,k,l],...], edges numbered from 1, as in the tables:
  // i is the piece that comes in underneath, the rest follow anticlockwise.
  function fromPD(pd) {
    const n = pd.length, adj = new Int32Array(4 * n), seen = new Map();
    pd.forEach((x, c) => x.forEach((e, s) => {
      const d = 4 * c + s;
      if (seen.has(e)) { adj[d] = seen.get(e); adj[seen.get(e)] = d; } else seen.set(e, d);
    }));
    return { n, adj };
  }

  function mirror(d) { // look at it from behind: every crossing changes over
    const adj = new Int32Array(4 * d.n);
    // Swap which strand is on top by turning every crossing's numbering a quarter.
    const t = (e) => (e & ~3) | ((e + 1) & 3);
    for (let e = 0; e < 4 * d.n; e++) adj[t(e)] = t(d.adj[e]);
    return { n: d.n, adj };
  }

  function swapCrossing(d, c) {
    const adj = Int32Array.from(d.adj);
    const t = (e) => ((e >> 2) === c ? (e & ~3) | ((e + 1) & 3) : e);
    for (let e = 0; e < 4 * d.n; e++) adj[t(e)] = t(d.adj[e]);
    return { n: d.n, adj };
  }

  // A sum: cut both ropes and join them end to end into one.
  function sum(a, b, atA, atB) {
    if (!a.n) return b;
    if (!b.n) return a;
    const off = 4 * a.n, adj = new Int32Array(off + 4 * b.n);
    adj.set(a.adj); for (let i = 0; i < 4 * b.n; i++) adj[off + i] = b.adj[i] + off;
    // Follow both ropes in their own directions so the join is head to tail.
    const va = toVisits(a, atA || 0), vb = toVisits(b, atB || 0);
    const inA = va.ends[0], outA = a.adj[inA], inB = vb.ends[0] + off, outB = b.adj[vb.ends[0]] + off;
    adj[outA] = inB; adj[inB] = outA; adj[outB] = inA; adj[inA] = outB;
    return { n: a.n + b.n, adj };
  }

  function writhe(d) { return toVisits(d).sign.reduce((s, x) => s + x, 0); }

  function isAlternating(d) {
    const v = toVisits(d);
    for (let k = 0; k < v.over.length; k++) if (v.over[k] === v.over[(k + 1) % v.over.length]) return false;
    return true;
  }

  // Which patch of table lies to the left of each end, walking outward along it.
  function faces(d) {
    const N = 4 * d.n, face = new Int32Array(N).fill(-1), list = [];
    for (let e = 0; e < N; e++) {
      if (face[e] >= 0) continue;
      const f = [], id = list.length;
      let x = e;
      while (face[x] < 0) { face[x] = id; f.push(x); const y = d.adj[x]; x = (y & ~3) | ((y + 3) & 3); }
      list.push(f);
    }
    return { face, list };
  }

  // Is this really a flat picture of one closed rope? (Euler: V - E + F = 2)
  function isPlanarKnot(d) {
    if (!d.n) return true;
    for (let e = 0; e < 4 * d.n; e++) if (d.adj[d.adj[e]] !== e || d.adj[e] === e) return false;
    return toVisits(d).closed && faces(d).list.length === d.n + 2;
  }

  // A crossing with the same patch of table on two opposite sides can be
  // undone by turning half the rope over; it counts for nothing.
  function idleCrossings(d) {
    const { face } = faces(d), out = [];
    for (let c = 0; c < d.n; c++) if (face[4 * c] === face[4 * c + 2] || face[4 * c + 1] === face[4 * c + 3]) out.push(c);
    return out;
  }

  // Name-free fingerprint of a picture: same string, same picture on the sphere.
  function canonical(d) {
    if (!d.n) return '';
    let best = null;
    for (let e = 0; e < 4 * d.n; e++) {
      const v = toVisits(d, e);
      const s = v.seq.map((c, k) => String.fromCharCode(48 + c * 4 + v.over[k] * 2 + (v.sign[c] > 0 ? 1 : 0))).join('');
      if (best === null || s < best) best = s;
    }
    return best;
  }

  // ---------------------------------------------------------------- moves
  // Lay out a diagram again after crossings have been taken away.
  function pack(adj, alive, n) {
    const id = new Int32Array(n).fill(-1);
    let m = 0;
    for (let c = 0; c < n; c++) if (alive[c]) id[c] = m++;
    const out = new Int32Array(4 * m);
    for (let c = 0; c < n; c++) if (alive[c]) for (let s = 0; s < 4; s++) {
      const y = adj[4 * c + s];
      out[4 * id[c] + s] = 4 * id[y >> 2] + (y & 3);
    }
    return { n: m, adj: out };
  }

  /* Every run of rope that stays on top (or stays underneath) for its whole
   * length. `kind` 1 = on top, 0 = underneath. `ends` are the entry ends. */
  function strands(d, kind) {
    const v = toVisits(d), L = v.seq.length, out = [];
    if (!d.n) return out;
    let s0 = -1;
    for (let k = 0; k < L; k++) if (v.over[k] !== kind) { s0 = k; break; }
    if (s0 < 0) return [v.ends.slice()];
    let run = [];
    for (let j = 1; j <= L; j++) {
      const k = (s0 + j) % L;
      if (v.over[k] === kind) run.push(v.ends[k]);
      else if (run.length) { out.push(run); run = []; }
    }
    return out;
  }

  /* Lift one strand that is on top the whole way (or underneath the whole way)
   * and lay it down again along the route that crosses the least.
   * `ends`: entry ends of the crossings along it, in order.
   * Returns {d, before, after} or null. `rand` shuffles equal routes.
   * This one move contains all three Reidemeister moves. */
  function relay(d, ends, rand, wantOther) {
    const n = d.n, k = ends.length, kind = ends[0] & 1;
    const S = 4 * n, T = 4 * n + 1;
    const adj = new Int32Array(4 * n + 2);
    adj.set(d.adj);
    const alive = new Uint8Array(n).fill(1);
    // The rope before and after the strand.
    const h0 = d.adj[ends[0]], lastOut = (ends[k - 1] & ~3) | ((ends[k - 1] + 2) & 3), h1 = d.adj[lastOut];
    if (k >= n && h0 === lastOut) return { d: { n: 0, adj: new Int32Array(0) }, before: k, after: 0 };
    adj[h0] = S; adj[S] = h0; adj[h1] = T; adj[T] = h1;
    if (h0 === lastOut) return null; // the strand is the whole rope
    for (let i = 0; i < k; i++) {
      const c = ends[i] >> 2, a = 4 * c + (kind ? 0 : 1), b = a + 2;
      const x = adj[a], y = adj[b];
      adj[x] = y; adj[y] = x; alive[c] = 0;
    }
    if (adj[S] === T) return { d: { n: 0, adj: new Int32Array(0) }, before: k, after: 0 };
    // Patches of table with the strand taken away.
    const face = new Int32Array(4 * n + 2).fill(-1), list = [];
    const turn = (y) => (y >= S ? y : (y & ~3) | ((y + 3) & 3));
    const walk = (e) => {
      const id = list.length, f = [];
      let x = e;
      while (face[x] < 0) { face[x] = id; f.push(x); x = turn(adj[x]); }
      list.push(f);
    };
    walk(S);
    if (face[T] < 0) walk(T);
    for (let e = 0; e < 4 * n; e++) if (alive[e >> 2] && face[e] < 0) walk(e);
    // Shortest way from patch to patch.
    const from = new Int32Array(list.length).fill(-2), queue = [face[S]];
    from[face[S]] = -1;
    for (let q = 0; q < queue.length && from[face[T]] === -2; q++) {
      const f = list[queue[q]], start = rand ? Math.floor(rand() * f.length) : 0;
      for (let i = 0; i < f.length; i++) {
        const e = f[(i + start) % f.length];
        if (e >= S || adj[e] >= S) continue;
        const g = face[adj[e]];
        if (from[g] === -2) { from[g] = e; queue.push(g); }
      }
    }
    if (from[face[T]] === -2) return null;
    const path = [];
    for (let f = face[T]; from[f] !== -1; f = face[from[f]]) path.push(from[f]);
    path.reverse();
    if (path.length > k) return null;
    // Lay it down.
    const m = path.length, adj2 = new Int32Array(4 * (n + m));
    adj2.set(adj.subarray(0, 4 * n));
    const alive2 = new Uint8Array(n + m).fill(1);
    alive2.set(alive);
    let tip = adj[S];
    const end = adj[T];
    for (let i = 0; i < m; i++) {
      const e = path[i], c = 4 * (n + i), other = adj2[e];
      const [s, r, t, l] = kind ? [0, 1, 2, 3] : [1, 2, 3, 0];
      adj2[e] = c + s; adj2[c + s] = e;
      adj2[other] = c + t; adj2[c + t] = other;
      adj2[tip] = c + l; adj2[c + l] = tip;
      tip = c + r;
    }
    adj2[tip] = end; adj2[end] = tip;
    return { d: pack(adj2, alive2, n + m), before: k, after: m };
  }

  /* Reidemeister moves that make a picture worse, or different: for testing
   * that the answers never change, and for making tangles. */
  function addCurl(d, e, side, top) { // twist a loop into the rope at end e
    const n = d.n;
    if (!n) return fromVisits({ n: 1, seq: [0, 0], over: top ? [1, 0] : [0, 1], sign: [side ? 1 : -1] });
    const adj = new Int32Array(4 * n + 4); adj.set(d.adj);
    const x = e, y = d.adj[e], c = 4 * n;
    // First pass enters at p and leaves opposite; loops round; second pass.
    const p = top ? 1 : 0, q = side ? (p + 1) & 3 : (p + 3) & 3;
    const p2 = (p + 2) & 3, q2 = (q + 2) & 3;
    adj[x] = c + p; adj[c + p] = x;
    adj[c + p2] = c + q2; adj[c + q2] = c + p2;
    adj[c + q] = y; adj[y] = c + q;
    return { n: n + 1, adj };
  }

  function addOverlap(d, e, f, top) { // push the piece at e across the piece at f; both face the same patch
    if (e === f || d.adj[e] === f) return null;
    const fc = faces(d).face;
    if (fc[e] !== fc[f]) return null;
    const n = d.n, adj = new Int32Array(4 * n + 8); adj.set(d.adj);
    const a = 4 * n, b = a + 4, e2 = d.adj[e], f2 = d.adj[f];
    /* Patch on the left of both. e goes "north" on the right of the patch and is
     * pushed west across f, which goes "south" on the patch's west side. */
    // Crossing a: e's rope goes out across f (first, further north on f's way: near e2 side is north)
    // f runs north to south: meets the returning part first, then the outgoing one.
    const [s, r, t, l] = top ? [0, 1, 2, 3] : [1, 2, 3, 0]; // f's strand on s,t ; e's strand on l,r
    // Seen facing along f (south): left is east (the patch side), right is west.
    // Outgoing part of e: comes from the east (left) to the west (right) at a.
    adj[e] = a + l; adj[a + l] = e;
    // Returning part: comes from the west (right) to the east (left) at b.
    adj[a + r] = b + r; adj[b + r] = a + r;
    adj[b + l] = e2; adj[e2] = b + l;
    // f passes b first, then a.
    adj[f] = b + s; adj[b + s] = f;
    adj[b + t] = a + s; adj[a + s] = b + t;
    adj[a + t] = f2; adj[f2] = a + t;
    return { n: n + 2, adj };
  }

  // Slide the top (or bottom) strand of a triangle across the crossing opposite.
  function slideTriangle(d, f) {
    const list = faces(d).list[f];
    if (!list || list.length !== 3) return null;
    if (new Set(list.map((e) => e >> 2)).size !== 3) return null;
    for (const e of list) {
      const g = d.adj[e];
      if ((e & 1) !== (g & 1)) continue;
      // The side e..g stays on one level: it is the strand to move.
      const kind = e & 1;
      // Turn the triangle over: the strand must cross the same two ropes on the far side.
      const c1 = e >> 2, c2 = g >> 2;
      const third = list.map((x) => x >> 2).find((c) => c !== c1 && c !== c2);
      const inn = (e & ~3) | ((e + 2) & 3), out = (g & ~3) | ((g + 2) & 3);
      const x = d.adj[inn], y = d.adj[out];
      if ([x, y].some((q) => (q >> 2) === c1 || (q >> 2) === c2)) return null;
      const adj = Int32Array.from(d.adj);
      const heal = (c) => { const a = 4 * c + (kind ? 0 : 1), p = adj[a], q = adj[a + 2]; adj[p] = q; adj[q] = p; };
      heal(c1); heal(c2);
      // On the crossing opposite, the two ends that led to c1 and c2; we now cross the other two.
      const t1 = list.find((q) => (q >> 2) === third), t0 = (t1 & ~3) | ((t1 + 1) & 3);
      // t1 leads (left side = triangle) to one of them; t0 is the other side of the triangle.
      const leadsTo = (q) => d.adj[q] >> 2;
      const endTo1 = leadsTo(t1) === c1 ? t1 : t0, endTo2 = endTo1 === t1 ? t0 : t1;
      const opp = (q) => (q & ~3) | ((q + 2) & 3);
      /* Going from x: the strand used to meet the rope through endTo1 first, then endTo2.
       * On the far side it meets the opposite rope first: the far end of endTo2's rope... */
      const far1 = opp(endTo2), far2 = opp(endTo1);
      const place = (c, end) => { // put crossing c on the piece at `end`; return [near-x side, far side]
        const o = adj[end], base = 4 * c, [s, r, t, l] = kind ? [0, 1, 2, 3] : [1, 2, 3, 0];
        adj[end] = base + s; adj[base + s] = end; adj[base + t] = o; adj[o] = base + t;
        return [base + l, base + r];
      };
      const A = place(c1, far1), B = place(c2, far2);
      // Which side of the piece do we arrive from? The strand must run A then B with the
      // crossing `third` between them on one side; try both and keep the flat picture.
      for (const [p, q, u, w] of [[A[0], A[1], B[0], B[1]], [A[1], A[0], B[1], B[0]], [A[0], A[1], B[1], B[0]], [A[1], A[0], B[0], B[1]]]) {
        const z = Int32Array.from(adj);
        z[x] = p; z[p] = x; z[q] = u; z[u] = q; z[w] = y; z[y] = w;
        const r = { n: d.n, adj: z };
        if (isPlanarKnot(r)) return r;
      }
      return null;
    }
    return null;
  }

  // One random move that never changes the knot. Grows, shrinks or shuffles.
  function randomMove(d, rand, grow) {
    const pick = (k) => Math.floor(rand() * k);
    const g = grow === undefined ? 0.5 : grow;
    if (!d.n) return addCurl(d, 0, rand() < 0.5, rand() < 0.5);
    const r = rand();
    if (r < g * 0.35) return addCurl(d, pick(4 * d.n), rand() < 0.5, rand() < 0.5);
    if (r < g) {
      const { list } = faces(d), f = list[pick(list.length)];
      const e = f[pick(f.length)], h = f[pick(f.length)];
      return addOverlap(d, e, h, rand() < 0.5) || d;
    }
    if (r < g + (1 - g) * 0.6) {
      const fc = faces(d).list, tri = [];
      fc.forEach((f, i) => { if (f.length === 3) tri.push(i); });
      if (tri.length) { const t = slideTriangle(d, tri[pick(tri.length)]); if (t) return t; }
    }
    const kind = pick(2), st = strands(d, kind);
    if (!st.length) return d;
    let run = st[pick(st.length)];
    if (run.length > 1 && rand() < 0.5) { const a = pick(run.length), b = a + 1 + pick(run.length - a); run = run.slice(a, b); }
    const t = relay(d, run, rand);
    return t ? t.d : d;
  }

  /* Make a picture as simple as we can. Lifts any strand that can be laid down
   * across fewer others; when none can, tries sideways moves for a while.
   * Returns {d, lifts} where lifts is how many lifts it took. */
  function simplify(d, opts) {
    const o = opts || {}, rand = rng(o.seed || 1), tries = o.tries === undefined ? 60 : o.tries;
    let lifts = 0;
    const down = (x) => {
      for (let again = true; again && x.n;) {
        again = false;
        for (const kind of [1, 0]) {
          let bestRun = null, bestGain = 0;
          for (const run of strands(x, kind)) {
            const r = relay(x, run);
            if (r && r.before - r.after > bestGain) { bestGain = r.before - r.after; bestRun = r; }
          }
          if (bestRun) { x = bestRun.d; lifts++; again = true; }
        }
      }
      return x;
    };
    let cur = down(d), best = cur, bestLifts = lifts, since = 0;
    while (since < tries && cur.n > 2) {
      since++;
      const kind = rand() < 0.5 ? 1 : 0, st = strands(cur, kind);
      let run = st[Math.floor(rand() * st.length)];
      if (!run) continue;
      if (run.length > 1 && rand() < 0.4) { const a = Math.floor(rand() * run.length), b = a + 1 + Math.floor(rand() * (run.length - a)); run = run.slice(a, b); }
      const r = relay(cur, run, rand);
      if (!r) continue;
      lifts++;
      cur = down(r.d);
      if (cur.n < best.n) { best = cur; bestLifts = lifts; since = 0; }
    }
    return { d: best, lifts: bestLifts };
  }

  /* Split a picture along any closed line that cuts the rope just twice:
   * the pieces are separate knots tied in the same rope. */
  function splitSum(d) {
    const parts = [], todo = [d];
    while (todo.length) {
      const x = todo.pop();
      if (!x.n) continue;
      const { face, list } = faces(x);
      let cut = null;
      outer: for (const f of list) {
        const seen = new Map();
        for (const e of f) {
          const g = face[x.adj[e]];
          if (seen.has(g) && x.adj[seen.get(g)] !== e) { cut = [seen.get(g), e]; break outer; }
          seen.set(g, e);
        }
      }
      if (!cut) { parts.push(x); continue; }
      const [p, q] = cut, p2 = x.adj[p], q2 = x.adj[q], adj = Int32Array.from(x.adj);
      adj[p] = q2; adj[q2] = p; adj[q] = p2; adj[p2] = q;
      // Two pieces now; separate them.
      const seen = new Uint8Array(x.n), stack = [p >> 2];
      seen[p >> 2] = 1;
      while (stack.length) { const c = stack.pop(); for (let s = 0; s < 4; s++) { const y = adj[4 * c + s] >> 2; if (!seen[y]) { seen[y] = 1; stack.push(y); } } }
      const other = seen.map((b) => 1 - b);
      if (!other.some((b) => b)) { parts.push(x); continue; }
      todo.push(pack(adj, seen, x.n), pack(adj, other, x.n));
    }
    return parts;
  }

  // ---------------------------------------------------------------- colours
  /* A stretch of rope runs from one dive underneath to the next. Number the
   * stretches; at each crossing note the one on top and the two below. */
  function stretches(d) { // d is a diagram or a visit list; crossings are numbered as in it
    const v = d.adj ? toVisits(d) : d, L = v.seq.length, n = d.n;
    if (!n) return { count: 1, at: [], cross: [] };
    let s0 = 0;
    while (s0 < L && v.over[s0]) s0++;
    const at = new Int32Array(L); // stretch on which visit k lies (the outgoing one, for a dive)
    const cross = [];
    for (let c = 0; c < n; c++) cross.push({ top: -1, into: -1, out: -1, sign: v.sign[c] });
    let a = 0;
    for (let j = 0; j < L; j++) {
      const k = (s0 + j) % L, c = v.seq[k];
      if (!v.over[k]) { if (j) a++; at[k] = a; cross[c].out = a; cross[c].into = (a - 1 + n) % n; } else { at[k] = a; cross[c].top = a; }
    }
    return { count: n, at: Array.from(at), cross, visits: v };
  }

  function modInv(a, p) { let r = 1, b = ((a % p) + p) % p, e = p - 2; while (e) { if (e & 1) r = (r * b) % p; b = (b * b) % p; e >>= 1; } return r; }

  /* All ways of painting the stretches with p colours (p prime) so that at
   * every crossing  below + below = twice the top  (counting round in p).
   * With three colours that is exactly: all alike, or all different. */
  function colourings(d, p) {
    const { count, cross } = stretches(d);
    if (!d.n) return { p, dim: 1, count: p, basis: [[1]] };
    const M = cross.map((x) => { const r = new Array(count).fill(0); r[x.top] += 2; r[x.into] -= 1; r[x.out] -= 1; return r.map((q) => ((q % p) + p) % p); });
    const piv = [];
    let row = 0;
    for (let col = 0; col < count && row < M.length; col++) {
      let r = row; while (r < M.length && !M[r][col]) r++;
      if (r === M.length) continue;
      [M[r], M[row]] = [M[row], M[r]];
      const inv = modInv(M[row][col], p);
      for (let j = 0; j < count; j++) M[row][j] = (M[row][j] * inv) % p;
      for (let i = 0; i < M.length; i++) if (i !== row && M[i][col]) { const f = M[i][col]; for (let j = 0; j < count; j++) M[i][j] = (M[i][j] - f * M[row][j] % p + p * p) % p; }
      piv.push(col); row++;
    }
    const basis = [];
    for (let f = 0; f < count; f++) {
      if (piv.includes(f)) continue;
      const b = new Array(count).fill(0); b[f] = 1;
      piv.forEach((col, i) => { b[col] = (p - M[i][f]) % p; });
      basis.push(b);
    }
    return { p, dim: basis.length, count: Math.pow(p, basis.length), basis };
  }

  // A painting that really uses more than one colour, or null if there is none.
  function painting(d, p) {
    const c = colourings(d, p);
    if (c.dim < 2) return null;
    let best = null;
    // Start the first stretch at 0 and use as many colours as evenly as we can.
    const total = Math.min(243, Math.pow(p, c.dim));
    for (let i = 1; i < total; i++) {
      const v = new Array(d.n).fill(0);
      let k = i;
      for (let b = 0; b < c.dim; b++) { const f = k % p; k = Math.floor(k / p); if (f) for (let j = 0; j < v.length; j++) v[j] = (v[j] + f * c.basis[b][j]) % p; }
      const use = new Array(p).fill(0); v.forEach((x) => use[x]++);
      const kinds = use.filter((x) => x).length;
      if (kinds < 2) continue;
      const score = kinds * 1000 - Math.max(...use) * 10 - (v[0] !== 0 ? 1 : 0);
      if (!best || score > best.score) best = { score, v };
    }
    return best && best.v;
  }

  // Which stretch the place `w` along the rope belongs to (w counts points, as in v.s).
  function stretchAt(v, st, w) {
    if (!v.n) return 0;
    let k = v.s.length - 1; // before the first crossing we are still on the last stretch
    while (k >= 0 && v.s[k] > w) k--;
    return st.at[k < 0 ? v.s.length - 1 : k];
  }

  /* The rope was painted, and then it moved. `was[i]` is the colour at point i
   * before. Of all paintings that obey the rule now, find the one that leaves
   * most of the rope as it was. Returns {per: colour of each stretch, points: colour
   * of each point, same: share of the rope unchanged}. */
  function followPaint(v, p, was) {
    const n = was.length;
    if (!v.n) { const use = new Array(p).fill(0); was.forEach((x) => use[x]++); const c = use.indexOf(Math.max(...use)); return { per: [c], points: was.map(() => c), same: use[c] / n }; }
    const st = stretches(v), { basis, dim } = colourings(v, p), on = was.map((x, i) => stretchAt(v, st, i));
    const w = Array.from({ length: v.n }, () => new Array(p).fill(0)); was.forEach((x, i) => w[on[i]][x]++);
    let best = -1, per = null;
    for (let i = 0, all = Math.min(20000, Math.pow(p, dim)); i < all; i++) {
      const c = new Array(v.n).fill(0);
      for (let b = 0, k = i; b < dim; b++) { const f = k % p; k = Math.floor(k / p); if (f) for (let j = 0; j < v.n; j++) c[j] = (c[j] + f * basis[b][j]) % p; }
      let s = 0; for (let j = 0; j < v.n; j++) s += w[j][c[j]];
      if (s > best) { best = s; per = c; }
    }
    return { per, points: on.map((j) => per[j]), same: best / n };
  }

  function checkPainting(d, paint, p) { // list of crossings where the rule is broken
    const { cross } = stretches(d), bad = [];
    cross.forEach((x, c) => { if (((2 * paint[x.top] - paint[x.into] - paint[x.out]) % p + p) % p) bad.push(c); });
    return bad;
  }

  // ---------------------------------------------------------------- Alexander
  // Work out a determinant at many values of t, counting modulo two primes,
  // then find the polynomial through them.
  const P1 = 67108859, P2 = 67108837; // the two largest primes below 2^26
  function mul(a, b, p) { return (a * b) % p; } // safe: product is below 2^52
  function powmod(a, e, p) { let r = 1; a = ((a % p) + p) % p; while (e > 0) { if (e & 1) r = mul(r, a, p); a = mul(a, a, p); e = Math.floor(e / 2); } return r; }
  function detMod(M, p) {
    const n = M.length;
    let det = 1;
    for (let c = 0; c < n; c++) {
      let r = c; while (r < n && !M[r][c]) r++;
      if (r === n) return 0;
      if (r !== c) { [M[r], M[c]] = [M[c], M[r]]; det = (p - det) % p; }
      det = mul(det, M[c][c], p);
      const inv = powmod(M[c][c], p - 2, p);
      for (let i = c + 1; i < n; i++) {
        if (!M[i][c]) continue;
        const f = mul(M[i][c], inv, p);
        for (let j = c; j < n; j++) M[i][j] = (M[i][j] - mul(f, M[c][j], p) + p) % p;
      }
    }
    return det;
  }
  function interpolate(xs, ys, p) { // Newton's divided differences, then expand
    const n = xs.length, a = ys.slice();
    for (let j = 1; j < n; j++) for (let i = n - 1; i >= j; i--) a[i] = mul((a[i] - a[i - 1] + p) % p, powmod((xs[i] - xs[i - j] + p) % p, p - 2, p), p);
    let poly = [a[n - 1]];
    for (let i = n - 2; i >= 0; i--) {
      const q = new Array(poly.length + 1).fill(0);
      poly.forEach((c, k) => { q[k + 1] = (q[k + 1] + c) % p; q[k] = (q[k] + p - mul(c, xs[i], p)) % p; });
      q[0] = (q[0] + a[i]) % p;
      poly = q;
    }
    return poly;
  }
  /* Returns the coefficients, lowest power first, trimmed, with positive value at t = 1. */
  function alexander(d) {
    if (d.n < 3) return [1];
    const { cross } = stretches(d), n = d.n - 1;
    const solve = (p) => {
      const xs = [], ys = [];
      for (let i = 0; i <= n; i++) {
        const t = i + 2, M = [];
        for (let r = 0; r < n; r++) {
          const row = new Array(n).fill(0), x = cross[r];
          const add = (col, v) => { if (col < n) row[col] = (((row[col] + v) % p) + p) % p; };
          add(x.top, 1 - t);
          if (x.sign > 0) { add(x.into, t); add(x.out, -1); } else { add(x.into, -1); add(x.out, t); }
          M.push(row);
        }
        xs.push(t); ys.push(detMod(M, p));
      }
      return interpolate(xs, ys, p);
    };
    const a = solve(P1), b = solve(P2), inv = powmod(P1, P2 - 2, P2), big = P1 * P2;
    let c = a.map((x, i) => {
      const k = mul((((b[i] || 0) - x) % P2 + P2) % P2, inv, P2);
      let v = x + P1 * k; // below 2^52
      if (v > big / 2) v -= big;
      return v;
    });
    while (c.length && !c[c.length - 1]) c.pop();
    let lo = 0; while (lo < c.length && !c[lo]) lo++;
    c = c.slice(lo);
    if (c.reduce((s, x) => s + x, 0) < 0) c = c.map((x) => -x);
    return c.map((x) => x + 0 || 0);
  }

  // ---------------------------------------------------------------- Jones
  /* Kauffman's bracket: smooth every crossing both ways, A one way and 1/A the
   * other, and count each closed loop as -A^2 - A^-2. Taking crossings in one at
   * a time and keeping only how the loose ends pair up makes it quick.
   * A polynomial is {lo, c:[...]} in steps of A^2. */
  function padd(p, q, shift, sgn) { // p += sgn * A^(2*shift) * q
    if (!p) return { lo: q.lo + shift, c: q.c.map((x) => sgn * x) };
    const lo = Math.min(p.lo, q.lo + shift), hi = Math.max(p.lo + p.c.length, q.lo + shift + q.c.length);
    if (lo < p.lo || hi > p.lo + p.c.length) {
      const c = new Array(hi - lo).fill(0);
      for (let i = 0; i < p.c.length; i++) c[i + p.lo - lo] = p.c[i];
      p = { lo, c };
    }
    const o = q.lo + shift - p.lo;
    for (let i = 0; i < q.c.length; i++) p.c[i + o] += sgn * q.c[i];
    return p;
  }
  function bracket(d) { // returned in steps of A^2 after pulling out A^(n)
    const n = d.n;
    // Order crossings so that few loose ends are open at once.
    const done = new Uint8Array(n), order = [];
    let open = 0;
    for (let k = 0; k < n; k++) {
      let best = -1, bestScore = 1e9;
      for (let c = 0; c < n; c++) {
        if (done[c]) continue;
        let j = 0, near = 0;
        for (let s = 0; s < 4; s++) { const y = d.adj[4 * c + s] >> 2; if (done[y]) j++; else if (y !== c) for (let u = 0; u < 4; u++) if (done[d.adj[4 * y + u] >> 2]) near++; }
        const score = (4 - 2 * j) * 10 - near + (k ? 0 : 0);
        if (score < bestScore) { bestScore = score; best = c; }
      }
      done[best] = 1; order.push(best);
    }
    // Loose ends are named by the edge's lower end number.
    const edge = (e) => Math.min(e, d.adj[e]);
    let front = [], states = new Map([['', { lo: 0, c: [1] }]]);
    let widest = 0;
    for (const c of order) {
      const E = [0, 1, 2, 3].map((s) => edge(4 * c + s));
      const pos = new Map(front.map((e, i) => [e, i]));
      const nextFront = front.filter((e) => !E.includes(e));
      const cnt = new Map(); E.forEach((e) => cnt.set(e, (cnt.get(e) || 0) + 1));
      cnt.forEach((k, e) => { if (k === 1 && !pos.has(e)) nextFront.push(e); });
      const npos = new Map(nextFront.map((e, i) => [e, i]));
      widest = Math.max(widest, nextFront.length);
      const out = new Map();
      for (const [key, poly] of states) {
        const pair = key ? key.split(',').map(Number) : [];
        // two ways to smooth: A joins 0-1 and 2-3; 1/A joins 1-2 and 3-0
        for (const [shift, joins] of [[0, [[0, 1], [2, 3]]], [-1, [[1, 2], [3, 0]]]]) {
          // small union of paths: nodes are crossing ends (0..3) and front positions
          const link = new Map(), addL = (a, b) => { (link.get(a) || link.set(a, []).get(a)).push(b); (link.get(b) || link.set(b, []).get(b)).push(a); };
          for (const [a, b] of joins) addL('x' + a, 'x' + b);
          let loops = 0;
          // crossing ends joined to the front, or to each other
          const used = new Set();
          for (let s = 0; s < 4; s++) {
            const e = E[s];
            if (pos.has(e)) addL('x' + s, 'f' + pos.get(e));
            else if (cnt.get(e) === 2) { if (!used.has(e)) { used.add(e); const t = E.indexOf(e, s + 1); addL('x' + s, 'x' + t); } } else addL('x' + s, 'n' + npos.get(e));
          }
          const np = new Array(nextFront.length).fill(-1);
          front.forEach((e, i) => { if (pair[i] > i) addL('f' + i, 'f' + pair[i]); });
          front.forEach((e, i) => { if (npos.has(e)) addL('f' + i, 'n' + npos.get(e)); });
          const seen = new Set();
          for (let i = 0; i < nextFront.length; i++) {
            const a = 'n' + i;
            if (seen.has(a)) continue;
            let prev = null, cur = a;
            seen.add(a);
            for (;;) {
              const L = link.get(cur);
              let nx = L[0] === prev && L.length > 1 ? L[1] : L[0];
              if (L.length > 1 && L[0] === L[1]) nx = L[0];
              if (cur !== a && L.length === 1) break;
              prev = cur; cur = nx; seen.add(cur);
              if (cur[0] === 'n') break;
            }
            const j = Number(cur.slice(1)); np[i] = j; np[j] = i;
          }
          for (const a of link.keys()) {
            if (seen.has(a)) continue;
            loops++;
            const stack = [a]; seen.add(a);
            while (stack.length) for (const b of link.get(stack.pop())) if (!seen.has(b)) { seen.add(b); stack.push(b); }
          }
          let q = poly;
          for (let l = 0; l < loops; l++) { let r = padd(null, q, 1, -1); r = padd(r, q, -1, -1); q = r; }
          const k2 = np.join(',');
          out.set(k2, padd(out.get(k2), q, shift, 1));
        }
      }
      front = nextFront; states = out;
    }
    // One loop too many was counted: divide by -A^2 - A^-2.
    const p = states.get(''), q = new Array(p.c.length).fill(0), c = p.c.slice();
    // p = -(A^2 + A^-2) * r ;  r.lo = p.lo + 1 in steps of A^2
    for (let i = 0; i + 2 < c.length + 0; i++) { q[i] = -c[i]; c[i + 2] -= c[i]; }
    return { lo: p.lo + 1, c: q, widest };
  }
  /* Jones polynomial as {lo, c}: c[0] is the coefficient of t^lo. */
  function jones(d) {
    if (!d.n) return { lo: 0, c: [1] };
    const b = bracket(d), w = writhe(d), n = d.n;
    // <D> = A^n * sum c[i] A^(2(lo+i));  V = (-A^3)^(-w) <D>, t = A^-4
    const terms = new Map(), sgn = w % 2 ? -1 : 1;
    b.c.forEach((x, i) => {
      if (!x) return;
      const e = n + 2 * (b.lo + i) - 3 * w;
      terms.set(-e / 4, sgn * x);
    });
    const ks = [...terms.keys()].sort((a, z) => a - z);
    const lo = ks[0], c = [];
    for (let k = lo; k <= ks[ks.length - 1]; k++) c.push(terms.get(k) || 0);
    return { lo, c };
  }
  const jonesKey = (j) => j.lo + ':' + j.c.join(',');
  const jonesMirror = (j) => ({ lo: -(j.lo + j.c.length - 1), c: j.c.slice().reverse() });
  function polyMul(a, b) { const c = new Array(a.length + b.length - 1).fill(0); a.forEach((x, i) => b.forEach((y, k) => { c[i + k] += x * y; })); return c; }
  const jonesMul = (a, b) => ({ lo: a.lo + b.lo, c: polyMul(a.c, b.c) });
  const determinant = (alex) => Math.abs(alex.reduce((s, x, i) => s + (i % 2 ? -x : x), 0));

  // Text for a polynomial. `up` makes superscripts.
  function polyText(c, lo, name) {
    const sup = (k) => String(k).split('').map((ch) => ({ '-': '\u207b', 0: '\u2070', 1: '\u00b9', 2: '\u00b2', 3: '\u00b3', 4: '\u2074', 5: '\u2075', 6: '\u2076', 7: '\u2077', 8: '\u2078', 9: '\u2079' })[ch]).join('');
    let s = '';
    c.forEach((x, i) => {
      if (!x) return;
      const e = lo + i, a = Math.abs(x);
      s += s ? (x < 0 ? ' \u2212 ' : ' + ') : (x < 0 ? '\u2212' : '');
      const v = e === 0 ? '' : name + (e === 1 ? '' : sup(e));
      s += (a === 1 && v ? '' : a) + v;
    });
    return s || '0';
  }

  // ---------------------------------------------------------------- naming
  /* The table is data.js: every knot that needs up to ten crossings and is not
   * two smaller ones on one rope. Here it is joined with its mirror images and
   * with every sum that fits in ten crossings. */
  let book = null;
  function useTable(knots) {
    book = { knots, byName: new Map(), entries: [], byKey: new Map(), max: 0 };
    const singles = [];
    for (const k of knots) {
      book.byName.set(k.name, k);
      book.max = Math.max(book.max, k.n);
      const e = { n: k.n, jones: k.jones, alex: k.alex, parts: [{ name: k.name, hand: k.twoSided ? 0 : 1 }] };
      singles.push(e);
      if (!k.twoSided) singles.push({ n: k.n, jones: jonesMirror(k.jones), alex: k.alex, parts: [{ name: k.name, hand: -1 }] });
    }
    const all = singles.slice();
    let layer = singles.map((e, i) => ({ e, last: i }));
    while (layer.length) {
      const next = [];
      for (const { e, last } of layer) for (let j = last; j < singles.length; j++) {
        const f = singles[j];
        if (e.n + f.n > book.max) continue;
        next.push({ e: { n: e.n + f.n, jones: jonesMul(e.jones, f.jones), alex: polyMul(e.alex, f.alex), parts: e.parts.concat(f.parts) }, last: j });
      }
      next.forEach((x) => all.push(x.e));
      layer = next;
    }
    book.entries = all;
    for (const e of all) { const k = jonesKey(e.jones) + '|' + e.alex.join(','); (book.byKey.get(k) || book.byKey.set(k, []).get(k)).push(e); }
    return book;
  }
  function lookUp(j, a, maxN) {
    const all = book.byKey.get(jonesKey(j) + '|' + a.join(',')) || [];
    return { fit: all.filter((e) => e.n <= maxN), any: all };
  }

  const MAX_CROSSINGS = 60;

  /* What knot is this? Returns everything the page needs to say so.
   *   status  'ring'     moves really undid it: no crossings left
   *           'named'    exactly one knot fits, and the list is complete that far
   *           'shared'   the tests cannot separate the ones in `options`
   *           'beyond'   really knotted, but needs more crossings than the list
   *           'maybe'    matches a listed knot, but could be a larger one
   *           'unknown'  the tests see no knot, yet no moves undid it
   */
  function identify(d, opts) {
    const o = Object.assign({ tries: 80, seed: 1 }, opts || {});
    const start = d.n, s = simplify(d, o), x = s.d;
    const res = { start, d: x, n: x.n, lifts: s.lifts, parts: [], options: [] };
    if (!x.n) { res.status = 'ring'; res.jones = { lo: 0, c: [1] }; res.alex = [1]; res.det = 1; res.least = 0; res.exact = true; return res; }
    if (x.n > MAX_CROSSINGS) { res.status = 'toobig'; return res; }
    const pieces = splitSum(x);
    let J = { lo: 0, c: [1] }, A = [1], least = 0, exact = true;
    for (const p of pieces) {
      const j = jones(p), a = alexander(p);
      J = jonesMul(J, j); A = polyMul(A, a);
      const alt = isAlternating(p) && !idleCrossings(p).length;
      const span = j.c.length - 1; // no knot has fewer crossings than this
      const { fit, any } = lookUp(j, a, Math.min(p.n, book.max));
      const q = { d: p, n: p.n, jones: j, alex: a, alternating: alt, span };
      const plain = j.c.length === 1;
      /* Two theorems help when the picture alternates and nothing in it is idle:
       * it has no crossing to spare (Kauffman, Murasugi, Thistlethwaite 1987),
       * and if it were a sum you could see that (Menasco 1984). */
      if (p.n <= book.max) q.options = fit.filter((e) => !(alt && (e.n !== p.n || e.parts.length > 1)));
      else q.options = alt ? [] : any;
      if (q.options.length > 1) matchPicture(q, o.seed);
      if (plain && a.length === 1) q.status = 'unknown';
      else if (p.n <= book.max) q.status = q.options.length === 1 ? 'named' : q.options.length ? 'shared' : 'lost';
      else q.status = q.options.length ? 'maybe' : 'beyond';
      q.least = alt ? p.n : Math.max(span, q.status === 'beyond' ? 11 : 0);
      if (q.status === 'named') q.least = q.options[0].n;
      if (q.status === 'shared') q.least = Math.min(...q.options.map((e) => e.n));
      if (q.least !== p.n) exact = false;
      least += q.least;
      res.parts.push(q);
    }
    res.jones = J; res.alex = A; res.det = determinant(A); res.least = least; res.exact = exact;
    const worst = ['unknown', 'lost', 'maybe', 'beyond', 'shared', 'named'];
    res.status = worst.find((w) => res.parts.some((p) => p.status === w));
    // Every way of choosing among the options of each part.
    let combos = [[]];
    for (const p of res.parts) { const nx = []; for (const c of combos) for (const e of p.options) if (nx.length < 40) nx.push(c.concat(e.parts)); combos = nx; }
    res.options = combos.map((c) => c.slice().sort(byPart));
    return res;
  }
  /* When the tests cannot decide, compare pictures: if ours can be turned into
   * the very picture in the table, that settles it. */
  function matchPicture(q, seed) {
    const want = new Map();
    for (const e of q.options) if (e.parts.length === 1) {
      const k = book.byName.get(e.parts[0].name);
      if (!k.pd) continue;
      const d = fromPD(k.pd);
      want.set(canonical(e.parts[0].hand < 0 ? mirror(d) : d), e);
    }
    if (!want.size) return;
    const rand = rng((seed || 1) + 77);
    /* Wander from picture to picture, never forgetting one: mostly by lifting a
     * strand over or under, now and then by way of a few crossings more. */
    const seen = new Set(), found = [], look = (d) => {
      const c = canonical(d); if (seen.has(c)) return false; seen.add(c); if (d.n === q.d.n) found.push(d);
      const e = want.get(c); if (e) { q.options = [e]; q.byPicture = true; } return !!e;
    };
    if (look(q.d)) return;
    for (let i = 0; i < 450; i++) {
      const x = found[rand() < 0.5 ? found.length - 1 : Math.floor(rand() * found.length)];
      if (i % 5 === 4) {
        let y = x; for (let k = 0; k < 3; k++) { const m = randomMove(y, rand, 0.6), z = m && (m.d || m); if (z && z.n && z.n <= x.n + 4) y = z; }
        if (look(simplify(y, { tries: 12, seed: i + 1 }).d)) return;
      } else {
        const st = strands(x, i % 2), run = st[Math.floor(rand() * st.length)], a = Math.floor(rand() * run.length), r = relay(x, rand() < 0.5 ? run : run.slice(a, a + 1), rand);
        if (r && r.d.n <= x.n && look(r.d)) return;
      }
    }
  }
  const byPart = (a, b) => { const [x, i] = a.name.split('_').map(Number), [y, k] = b.name.split('_').map(Number); return x - y || i - k || b.hand - a.hand; };
  const partsKey = (parts) => parts.map((p) => p.name + (p.hand > 0 ? '+' : p.hand < 0 ? '-' : '')).join('#');

  // ---------------------------------------------------------------- reading curves
  function cross(ax, ay, bx, by) { return ax * by - ay * bx; }

  /* Every place where a closed line of points crosses itself.
   * pts: [[x,y] or [x,y,z], ...], y upwards. Returns a list of {i,u,j,v,x,y}:
   * piece i at fraction u meets piece j at fraction v. */
  function crossingsOf(pts, open) {
    const n = pts.length, m = open ? n - 1 : n, out = [];
    // Bounding boxes in a coarse grid keep long scribbles quick.
    const lox = new Float64Array(m), hix = new Float64Array(m), loy = new Float64Array(m), hiy = new Float64Array(m);
    for (let i = 0; i < m; i++) { const a = pts[i], b = pts[(i + 1) % n]; lox[i] = Math.min(a[0], b[0]); hix[i] = Math.max(a[0], b[0]); loy[i] = Math.min(a[1], b[1]); hiy[i] = Math.max(a[1], b[1]); }
    for (let i = 0; i < m; i++) {
      const a = pts[i], b = pts[(i + 1) % n], rx = b[0] - a[0], ry = b[1] - a[1];
      for (let j = i + 2; j < m; j++) {
        if (hix[i] < lox[j] || hix[j] < lox[i] || hiy[i] < loy[j] || hiy[j] < loy[i]) continue;
        if (!open && i === 0 && j === n - 1) continue;
        const c = pts[j], e = pts[(j + 1) % n], sx = e[0] - c[0], sy = e[1] - c[1];
        const den = cross(rx, ry, sx, sy);
        if (den === 0) continue;
        const u = cross(c[0] - a[0], c[1] - a[1], sx, sy) / den, v = cross(c[0] - a[0], c[1] - a[1], rx, ry) / den;
        if (u >= 0 && u < 1 && v >= 0 && v < 1) out.push({ i, u, j, v, x: a[0] + u * rx, y: a[1] + u * ry });
      }
    }
    return out;
  }

  /* Diagram of a flat closed line, given who is on top. `top(k, crossing)` is
   * asked for each crossing whether its FIRST pass is the upper one.
   * Returns the visit list plus where each visit is along the line. */
  function visitsOf(pts, X, firstOnTop) {
    const V = [];
    X.forEach((x, c) => { V.push({ s: x.i + x.u, c, first: true }); V.push({ s: x.j + x.v, c, first: false }); });
    V.sort((a, b) => a.s - b.s);
    const n = pts.length, sign = [];
    X.forEach((x, c) => {
      const a = pts[x.i], b = pts[(x.i + 1) % n], p = pts[x.j], q = pts[(x.j + 1) % n];
      const z = cross(b[0] - a[0], b[1] - a[1], q[0] - p[0], q[1] - p[1]);
      const f = firstOnTop[c];
      sign.push((f ? z : -z) > 0 ? 1 : -1); // over x under > 0 is a right-handed crossing
    });
    return { n: X.length, seq: V.map((v) => v.c), over: V.map((v) => (v.first === !!firstOnTop[v.c] ? 1 : 0)), sign, s: V.map((v) => v.s), first: V.map((v) => v.first) };
  }

  // Over, under, over, under: always possible for a single closed line.
  function alternate(X) {
    const V = [];
    X.forEach((x, c) => { V.push([x.i + x.u, c, 1]); V.push([x.j + x.v, c, 0]); });
    V.sort((a, b) => a[0] - b[0]);
    const top = new Array(X.length).fill(0);
    V.forEach(([, c, first], k) => { if (first) top[c] = k % 2 === 0 ? 1 : 0; });
    return top;
  }

  // The diagram of a rope in space, seen from straight above.
  function readRope(P) { // P: [[x,y,z],...]
    const X = crossingsOf(P), n = P.length;
    const top = X.map((x) => {
      const a = P[x.i], b = P[(x.i + 1) % n], c = P[x.j], e = P[(x.j + 1) % n];
      return a[2] + x.u * (b[2] - a[2]) > c[2] + x.v * (e[2] - c[2]) ? 1 : 0;
    });
    const v = visitsOf(P, X, top);
    v.X = X; v.top = top;
    return v;
  }

  /* Read a finger stroke. Points are in screen pixels, y downwards.
   * Joins the ends, drops what is too small to see, finds the crossings.
   * opts.close  how near the ends must be to be trimmed to each other (px)
   * opts.speck  loops smaller than this across are taken as a shaky finger
   * opts.sliver two passes that overlap by less than this are taken as touching
   * Returns {pts (y up), X, top, gap, specks, slivers} */
  function readStroke(raw, opts) {
    const o = Object.assign({ close: 46, speck: 9, sliver: 3 }, opts || {});
    let p = [];
    for (const q of raw) {
      const l = p[p.length - 1];
      if (l && Math.hypot(q[0] - l[0], -q[1] - l[1]) < 1.2) continue;
      p.push([q[0], -q[1]]);
    }
    if (p.length < 4) return null;
    // A tiny, repeatable nudge so no point lies exactly on another piece.
    p = p.map((q, i) => [q[0] + 1e-3 * Math.sin(i * 12.9898 + 1), q[1] + 1e-3 * Math.cos(i * 78.233 + 2)]);
    const len = [0];
    for (let i = 1; i < p.length; i++) len.push(len[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const L = len[len.length - 1];
    const gap = Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]);
    // Did the finger overshoot, crossing its own beginning? Then the rope closes there.
    const near = Math.min(o.close, L * 0.12);
    let cut = null;
    for (const x of crossingsOf(p, true)) {
      const a = len[x.i] + x.u * (len[x.i + 1] - len[x.i]), b = L - (len[x.j] + x.v * (len[x.j + 1] - len[x.j]));
      // (If the ends already meet, and this is far from them, it is a real little loop.)
      if (a < near && b < near && (a + b < 2 * o.speck + 6 || gap > 0.35 * (a + b)) && (!cut || a + b < cut.w)) cut = { w: a + b, x };
    }
    if (cut) p = [[cut.x.x, cut.x.y]].concat(p.slice(cut.x.i + 1, cut.x.j + 1));
    else {
      // Ends near each other but not touching: trim a small overlap so the join is
      // smooth, but never a part that has already crossed something.
      let first = Infinity, final = -1; for (const x of crossingsOf(p, true)) { first = Math.min(first, x.i); final = Math.max(final, x.j); }
      let best = { d: gap, i: 0, j: p.length - 1 };
      for (let i = 0; i < p.length && len[i] < near * 0.8 && i <= first; i++) for (let j = p.length - 1; j > i + 3 && L - len[j] < near * 0.8 && j > final; j--) {
        const dd = Math.hypot(p[i][0] - p[j][0], p[i][1] - p[j][1]);
        const turn = 0.35 * (len[i] + L - len[j]);
        if (dd + turn < best.d) best = { d: dd + turn, i, j };
      }
      p = p.slice(best.i, best.j + 1);
    }
    if (p.length < 3) return null;
    let specks = 0, slivers = 0, X = crossingsOf(p);
    for (let guard = 0; guard < 400; guard++) {
      const before = X.length;
      const n = p.length, W = visitsOf(p, X, X.map(() => 1));
      let next = null;
      for (let k = 0; k < W.seq.length && !next; k++) {
        const k2 = (k + 1) % W.seq.length;
        if (W.seq[k] !== W.seq[k2]) continue;
        // An empty loop. How big is it?
        const c = X[W.seq[k]], a = W.s[k], b = W.s[k2] + (k2 ? 0 : n);
        let r = 0;
        for (let i = Math.floor(a) + 1; i <= Math.floor(b); i++) { const q = p[i % n]; r = Math.max(r, Math.hypot(q[0] - c.x, q[1] - c.y)); }
        if (r >= o.speck) continue;
        if (W.seq.length === 2 && b - a > n / 2) continue;
        const keep = [[c.x, c.y]];
        const last = Math.floor(a) + n;
        for (let i = Math.floor(b) + 1; i <= last; i++) keep.push(p[i % n]);
        if (keep.length < 3) continue;
        next = keep; specks++;
      }
      if (!next) {
        for (let k = 0; k < W.seq.length && !next; k++) {
          const M = W.seq.length, k2 = (k + 1) % M, c1 = W.seq[k], c2 = W.seq[k2];
          if (c1 === c2 || M < 4) continue;
          // Do the same two crossings also follow one another on the other strand?
          for (let h = 0; h < M && !next; h++) {
            const h2 = (h + 1) % M;
            if (h === k || h2 === k || h === k2) continue;
            if (!((W.seq[h] === c1 && W.seq[h2] === c2) || (W.seq[h] === c2 && W.seq[h2] === c1))) continue;
            const depth = sliverDepth(p, W.s[k], W.s[k2], W.s[h], W.s[h2]);
            if (depth >= o.sliver) continue;
            const q = partStrands(p, W.s[k], W.s[k2], W.s[h], W.s[h2]);
            if (q && crossingsOf(q).length === before - 2) { next = q; slivers++; }
          }
        }
      }
      if (!next) break;
      p = next; X = crossingsOf(p);
    }
    return { pts: p, X, top: alternate(X), gap, trimmed: !!cut, specks, slivers };
  }

  const at = (p, s) => { const n = p.length, i = Math.floor(s) % n, u = s - Math.floor(s), a = p[i], b = p[(i + 1) % n]; return [a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1])]; };
  function segDist2(q, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy; let t = l ? ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy); }
  function piece(p, s, e) { // points from s to e along the closed line, ends included
    const n = p.length; if (e < s) e += n;
    const out = [at(p, s)];
    for (let i = Math.floor(s) + 1; i <= Math.floor(e); i++) out.push(p[i % n].slice(0, 2));
    out.push(at(p, e % n));
    return out;
  }
  function sliverDepth(p, a, b, c, d) {
    const A = piece(p, a, b), B = piece(p, c, d);
    let m = 0;
    const far = (U, W) => { for (const q of U) { let best = 1e9; for (let i = 0; i + 1 < W.length; i++) best = Math.min(best, segDist2(q, W[i], W[i + 1])); if (best > m) m = best; } };
    far(A, B); far(B, A);
    return m;
  }
  function partStrands(p, a, b, c, d) { // lay strand a..b just beside strand c..d instead of across it
    const n = p.length, A = piece(p, a, b), before = at(p, (a - 1e-6 + n) % n), P0 = A[0], P1 = A[A.length - 1];
    let B = piece(p, c, d);
    if (Math.hypot(B[0][0] - P0[0], B[0][1] - P0[1]) > Math.hypot(B[B.length - 1][0] - P0[0], B[B.length - 1][1] - P0[1])) B = B.reverse();
    // The side of B from which A arrives.
    const side = cross(B[1][0] - B[0][0], B[1][1] - B[0][1], before[0] - B[0][0], before[1] - B[0][1]) > 0 ? 1 : -1;
    for (const w of [0.6, 0.25, 1.2]) {
      const off = B.map((q, i) => { const r = B[Math.max(0, i - 1)], t = B[Math.min(B.length - 1, i + 1)]; const dx = t[0] - r[0], dy = t[1] - r[1], l = Math.hypot(dx, dy) || 1; return [q[0] - side * w * dy / l, q[1] + side * w * dx / l]; });
      // Leave the old line a little before the first crossing, rejoin a little after the second.
      const e = b < a ? b + n : b, back = 0.02;
      const s0 = a - back, s1 = e + back;
      const out = [];
      out.push(at(p, (s0 + n) % n), ...off, at(p, s1 % n));
      for (let i = Math.floor(s1) + 1; i <= Math.floor(s0 + n); i++) out.push(p[i % n]);
      const want = crossingsOf(p).length - 2;
      if (crossingsOf(out).length === want) return out;
    }
    return null;
  }

  // Change the starting point of readStroke's crossings into a diagram.
  function diagramOf(read, top) { return fromVisits(visitsOf(read.pts, read.X, top || read.top)); }

  const api = {
    rng, fromVisits, toVisits, fromPD, mirror, swapCrossing, sum, writhe, isAlternating, faces, isPlanarKnot, idleCrossings, canonical,
    strands, relay, addCurl, addOverlap, slideTriangle, randomMove, simplify, splitSum,
    stretches, colourings, painting, followPaint, stretchAt, checkPainting, alexander, bracket, jones, jonesKey, jonesMirror, jonesMul, polyMul, polyText, determinant,
    useTable, book: () => book, lookUp, identify, partsKey, byPart, MAX_CROSSINGS,
    crossingsOf, visitsOf, alternate, readRope, readStroke, diagramOf
  };
  if (typeof window !== 'undefined') window.KnotCore = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
