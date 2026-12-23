/* First plough out: finding the least fuel, exactly.

   The classic village (every street the same both ways, no promises) is the
   route inspection problem: every street once, plus the cheapest way to pair up
   the corners where an odd number of streets meet. `pairing` does that.

   Villages with extra rules, and hints from the middle of a game, need more:
   `search` looks through positions (where the plough is, what is left, what the
   wind and the bridges are doing) in order of the least fuel they could still
   end with. It stops at the first finished position it reaches, and because its
   guess of the fuel still needed is never too high, that finish is the best. */
(function () {
  'use strict';
  const Core = typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./core.js') : globalThis.PloughCore;

  const BROKEN = 10000;         // one broken promise outweighs any amount of fuel

  /* ---------- distances and pairings ---------- */

  /* Shortest ways between corners, taking each street at its cheaper direction. */
  function distances(v) {
    const n = v.nodes.length, d = [], via = [];
    for (let i = 0; i < n; i++) { d.push(new Array(n).fill(Infinity)); via.push(new Array(n).fill(-1)); d[i][i] = 0; }
    v.streets.forEach((s, i) => {
      const c = s.ba ? Math.min(s.ab, s.ba) : s.ab;
      if (c < d[s.a][s.b]) { d[s.a][s.b] = d[s.b][s.a] = c; via[s.a][s.b] = via[s.b][s.a] = i; }
    });
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if (d[i][k] + d[k][j] < d[i][j]) { d[i][j] = d[i][k] + d[k][j]; via[i][j] = via[i][k]; }
    }
    return { d, via };
  }
  function pathBetween(v, dist, i, j) {
    const out = [];
    while (i !== j) { const s = dist.via[i][j]; out.push(s); i = v.streets[s].a === i ? v.streets[s].b : v.streets[s].a; }
    return out;
  }

  /* The cheapest way to pair up the corners in `mask`, two by two. */
  function matcher(d) {
    const memo = new Map([[0, 0]]), choice = new Map();
    const cost = mask => {
      const had = memo.get(mask);
      if (had !== undefined) return had;
      const i = 31 - Math.clz32(mask & -mask), rest = mask & ~(1 << i);
      let best = Infinity, with_ = -1;
      for (let m = rest; m; m &= m - 1) {
        const j = 31 - Math.clz32(m & -m), c = d[i][j] + cost(rest & ~(1 << j));
        if (c < best) { best = c; with_ = j; }
      }
      memo.set(mask, best); choice.set(mask, with_);
      return best;
    };
    const pairs = mask => {
      const out = [];
      cost(mask);
      while (mask) { const i = 31 - Math.clz32(mask & -mask), j = choice.get(mask); out.push([i, j]); mask &= ~(1 << i) & ~(1 << j); }
      return out;
    };
    return { cost, pairs };
  }

  /* The classic answer. Two depots mean the drive may end at either, so both ends are tried. */
  function pairing(v) {
    const dist = distances(v), m = matcher(dist.d);
    let once = 0, odd = 0;
    const meet = v.nodes.map(() => 0);
    v.streets.forEach(s => {
      once += s.need * (s.ba ? Math.min(s.ab, s.ba) : s.ab);
      if (s.need & 1) { odd ^= (1 << s.a) ^ (1 << s.b); }
      meet[s.a] += s.need; meet[s.b] += s.need;
    });
    let best = null;
    for (const end of v.depots) {
      const mask = odd ^ (1 << v.depots[0]) ^ (1 << end), extra = m.cost(mask);
      if (!best || extra < best.extra) best = { end, mask, extra };
    }
    const pairs = m.pairs(best.mask).map(([i, j]) => ({ from: i, to: j, cost: dist.d[i][j], streets: pathBetween(v, dist, i, j) }));
    const oddCorners = v.nodes.map((_, i) => i).filter(i => odd & (1 << i));
    return { total: once + best.extra, once, extra: best.extra, end: best.end, pairs, odd: oddCorners, meet, pairedCorners: v.nodes.map((_, i) => i).filter(i => best.mask & (1 << i)) };
  }
  function isClassic(v) { return v.streets.every(s => s.kind === 'plain' || s.kind === 'wide'); }

  /* ---------- never-too-high guesses of the fuel still needed ---------- */

  /* Second guess, for villages where direction matters: at every corner the plough
     must arrive as often as it leaves. Each street left to clear can be thought of
     as half a drive each way, tipped towards one side for its difference in price.
     The cheapest way to balance every corner is a small flow problem. */
  function balancer(v) {
    const n = v.nodes.length, half = 2;      // costs are doubled so that halves stay whole
    const arcs = [];                         // per street: pieces of flow a->b with room and price
    return function (left, at, end) {
      let base = 0;
      const to = [], cap = [], price = [], out = Array.from({ length: n }, () => []), need = new Array(n).fill(0);
      const arc = (p, q, room, c) => { out[p].push(to.length); to.push(q); cap.push(room); price.push(c); out[q].push(to.length); to.push(p); cap.push(0); price.push(-c); };
      for (let i = 0; i < v.streets.length; i++) {
        const s = v.streets[i], k = left[i];
        if (s.ba === 0) {
          if (k) { base += k * s.ab * half; need[s.a] -= k; need[s.b] += k; }
          arc(s.a, s.b, 99, s.ab * half);
          continue;
        }
        if (k) {
          // start from every pass going the cheaper way, then allow turning each one round
          const cheapAB = s.ab <= s.ba, lo = Math.min(s.ab, s.ba), hi = Math.max(s.ab, s.ba);
          const p = cheapAB ? s.a : s.b, q = cheapAB ? s.b : s.a;
          base += k * lo * half; need[p] -= k; need[q] += k;
          arc(q, p, 2 * k, (hi - lo) * half / 2);
        }
        arc(s.a, s.b, 99, s.ab * half); arc(s.b, s.a, 99, s.ba * half);
      }
      // the walk itself carries one unit from `at` to `end`
      need[at] += 1; need[end] -= 1;
      // corners with need > 0 have arrivals to spare, corners with need < 0 want them
      let total = base;
      for (;;) {
        const dist = new Array(n).fill(Infinity), from = new Array(n).fill(-1);
        let any = false;
        for (let i = 0; i < n; i++) if (need[i] > 0) { dist[i] = 0; any = true; }
        if (!any) break;
        let again = true;
        while (again) {
          again = false;
          for (let p = 0; p < n; p++) if (dist[p] < Infinity) for (const e of out[p]) {
            if (cap[e] > 0 && dist[p] + price[e] < dist[to[e]] - 1e-9) { dist[to[e]] = dist[p] + price[e]; from[to[e]] = e; again = true; }
          }
        }
        let goal = -1;
        for (let i = 0; i < n; i++) if (need[i] < 0 && dist[i] < Infinity && (goal < 0 || dist[i] < dist[goal])) goal = i;
        if (goal < 0) return Infinity;
        let room = -need[goal], p = goal;
        while (from[p] >= 0) { room = Math.min(room, cap[from[p]]); p = to[from[p] ^ 1]; }
        room = Math.min(room, need[p]);
        need[p] -= room; need[goal] += room; total += room * dist[goal];
        p = goal;
        while (from[p] >= 0) { cap[from[p]] -= room; cap[from[p] ^ 1] += room; p = to[from[p] ^ 1]; }
      }
      return Math.ceil(total / half - 1e-9);
    };
  }

  /* ---------- the search ---------- */

  /* Packs a state into one number (or a string if the village is very large). */
  function packer(v) {
    const fields = [], radix = [];
    v.streets.forEach((s, i) => {
      if (s.kind === 'drift') { fields.push(st => (st.until[i] < 0 ? 0 : st.until[i] - st.fuel + 1)); radix.push(s.n + 2); }
      else if (s.need) { fields.push(st => st.left[i]); radix.push(s.need + 1); }
      if (s.kind === 'bridge') { fields.push(st => Math.min(st.crossed[i], s.n)); radix.push(s.n + 1); }
    });
    v.promises.forEach((_, i) => { fields.push(st => (st.broken[i] ? 1 : 0)); radix.push(2); });
    let size = v.nodes.length;
    for (const r of radix) size *= r;
    if (size < 2 ** 52) return st => { let k = st.at; for (let i = 0; i < fields.length; i++) k = k * radix[i] + fields[i](st); return k; };
    return st => { let k = String.fromCharCode(48 + st.at); for (let i = 0; i < fields.length; i++) k += String.fromCharCode(48 + fields[i](st)); return k; };
  }

  /* The least extra cost a position can still end with: fuel, plus BROKEN for each promise already past saving. */
  function guesser(v) {
    const { d } = distances(v), m = matcher(d), directed = v.streets.some(s => s.kind === 'oneway' || s.kind === 'hill');
    const balance = directed ? balancer(v) : null, memo = new Map();
    const cheap = v.streets.map(s => (s.ba ? Math.min(s.ab, s.ba) : s.ab));
    const windy = v.streets.map((s, i) => (s.kind === 'drift' ? i : -1)).filter(i => i >= 0);
    const timed = v.promises.map((p, i) => (p.type === 'snowman' ? -1 : i)).filter(i => i >= 0);
    const fuelLeft = (left, at) => {
      let sum = 0, mask = 1 << at, key = at;
      for (let i = 0; i < cheap.length; i++) {
        const k = left[i];
        key = key * 3 + k;
        if (k) { sum += k * cheap[i]; if (k & 1) mask ^= (1 << v.streets[i].a) ^ (1 << v.streets[i].b); }
      }
      let best = Infinity;
      for (const end of v.depots) best = Math.min(best, sum + m.cost(mask ^ (1 << end)));
      if (balance) {
        let b = key < 2 ** 52 ? memo.get(key) : undefined;
        if (b === undefined) {
          b = Infinity;
          for (const end of v.depots) b = Math.min(b, balance(left, at, end));
          if (key < 2 ** 52) memo.set(key, b);
        }
        if (b > best) best = b;
      }
      return best;
    };
    return st => {
      let best = fuelLeft(st.left, st.at);
      // a drifting street that will have filled again before the earliest finish needs one more pass
      if (windy.length) {
        let left = null, more = true;
        while (more) {
          more = false;
          for (const i of windy) if (!(left || st.left)[i] && st.until[i] < st.fuel + best) { left = left || st.left.slice(); left[i] = 1; more = true; }
          if (more) best = Math.max(best, fuelLeft(left, st.at));
        }
      }
      for (const i of timed) {
        if (st.broken[i]) continue;
        const p = v.promises[i];
        let sum = 0, near = Infinity;
        for (const e of p.streets) if (st.left[e]) { const s = v.streets[e]; sum += cheap[e]; near = Math.min(near, d[st.at][s.a], d[st.at][s.b]); }
        if (sum && st.fuel + near + sum > p.by) best += BROKEN;
      }
      return best;
    };
  }

  /* Looks for the best finish from `from`. Call run(n) until it returns true;
     each call opens at most n positions, so a page can stay smooth. */
  function search(v, from) {
    const pack = packer(v), guess = guesser(v);
    const buckets = [];               // buckets[f] holds positions whose best possible finish costs f
    const bestAt = new Map();         // cheapest cost found for each packed position
    let low = 0, opened = 0, answer = null, over = false;
    const base = Core.brokenCount(from) * BROKEN + from.fuel;
    const f0 = guess(from);
    const push = (st, back, street) => {
      const g = Core.brokenCount(st) * BROKEN + st.fuel - base, key = pack(st), had = bestAt.get(key);
      if (had !== undefined && had <= g) return;
      bestAt.set(key, g);
      const f = Math.max(g + (st.done ? 0 : guess(st)), f0);
      const broken = Math.floor(f / BROKEN);
      const slot = Math.max(low, broken * 2000 + (f - broken * BROKEN));   // never below the bucket being emptied
      (buckets[slot] || (buckets[slot] = [])).push({ st, g, key, back, street });
    };
    push(from, null, -1);
    const api = {
      get opened() { return opened; },
      get over() { return over; },
      get answer() { return answer; },
      run(steps) {
        while (steps-- > 0 && !over) {
          while (low < buckets.length && (!buckets[low] || !buckets[low].length)) low++;
          if (low >= buckets.length) { over = true; break; }
          const here = buckets[low].pop();      // newest first: rushes to the end when the guess is right
          if (bestAt.get(here.key) < here.g) continue;
          opened++;
          if (here.st.done) {
            const route = [];
            for (let p = here; p.back; p = p.back) route.push(p.street);
            route.reverse();
            answer = { fuel: here.st.fuel, broken: Core.brokenCount(here.st), route, opened };
            over = true;
            break;
          }
          for (const e of v.at[here.st.at]) {
            const next = Core.move(v, here.st, e.street);
            const key = pack(next), had = bestAt.get(key);
            if (had === undefined || had > Core.brokenCount(next) * BROKEN + next.fuel - base) push(next, here, e.street);
          }
        }
        return over;
      },
    };
    return api;
  }

  function solve(v, from, limit) {
    const s = search(v, from || Core.start(v));
    s.run(limit || Infinity);
    return s.answer;
  }

  const api = { distances, pathBetween, matcher, pairing, isClassic, balancer, search, solve, guesser };
  if (typeof globalThis !== 'undefined') globalThis.PloughSolver = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
