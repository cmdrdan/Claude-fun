/* First plough out: judging villages, and making a new one for every day. */
(function () {
  'use strict';
  const inNode = typeof module !== 'undefined' && typeof require !== 'undefined';
  const Core = inNode ? require('./core.js') : globalThis.PloughCore;
  const Solver = inNode ? require('./solver.js') : globalThis.PloughSolver;

  /* One game by a sensible but short-sighted driver: takes any snowy street at the
     corner, and otherwise heads for the nearest one. */
  function stroll(v, rnd) {
    let s = Core.start(v);
    const route = [], hurry = rnd() < 0.5;
    while (!s.done && s.moves < 250) {
      let pick = null;
      const late = hurry ? v.promises.findIndex((p, i) => p.type !== 'snowman' && !s.broken[i] && p.streets.some(e => s.left[e])) : -1;
      if (late >= 0) pick = towards(v, s, e => v.promises[late].streets.includes(e) && s.left[e]);
      else {
        const white = Core.exits(v, s).filter(e => s.left[e.street] > 0);
        pick = white.length ? rnd.pick(white).street : towards(v, s, e => s.left[e]);
      }
      if (pick === null) return null;
      route.push(pick);
      s = Core.move(v, s, pick);
    }
    return s.done ? { route, state: s } : null;
  }
  /* First street on the cheapest way to a street that is wanted, or home if none is. */
  function towards(v, s, wanted) {
    const n = v.nodes.length, dist = new Array(n).fill(Infinity), first = new Array(n).fill(null), done = new Set();
    dist[s.at] = 0;
    const goal = p => {
      const w = v.at[p].find(e => wanted(e.street));
      return w ? w.street : null;
    };
    const any = v.streets.some((_, i) => wanted(i));
    for (;;) {
      let p = -1;
      for (let i = 0; i < n; i++) if (!done.has(i) && dist[i] < Infinity && (p < 0 || dist[i] < dist[p])) p = i;
      if (p < 0) return null;
      done.add(p);
      if (any) { const w = goal(p); if (w !== null) return first[p] === null ? w : first[p]; }
      else if (p !== s.at && v.depots.includes(p)) return first[p];
      for (const e of v.at[p]) {
        const c = dist[p] + Core.costOf(v, s, e);
        if (c < dist[e.to]) { dist[e.to] = c; first[e.to] = first[p] === null ? e.street : first[p]; }
      }
    }
  }
  function replay(v, route) {
    let s = Core.start(v);
    for (const e of route) { const t = Core.move(v, s, e); if (!t) return s.done ? s : null; s = t; }
    return s.done ? s : null;
  }

  /* How hard is it, and does each special street change anything? */
  function measure(v, answer, seed, games) {
    const rnd = Core.random(seed), n = games || 200;
    let perfect = 0, over = 0, ended = 0;
    for (let i = 0; i < n; i++) {
      const g = stroll(v, rnd);
      if (!g) continue;
      ended++;
      if (g.state.fuel === answer.fuel && Core.brokenCount(g.state) === answer.broken) perfect++;
      over += g.state.fuel - answer.fuel;
    }
    return { luck: perfect / n, over: ended ? over / ended : 0 };
  }
  /* For one special street: how the answer changes if it were an ordinary street,
     and how often a best drive of that easier village would fail in this one. */
  function matters(v, answer, i, seed) {
    const streets = v.streets.map((s, j) => (j === i || (v.streets[i].kind === 'bus' && s.kind === 'bus') ? Object.assign({}, s, { kind: 'plain', n: 0 }) : s));
    const easy = Core.prepare({ name: '', nodes: v.nodes, depots: v.depots, streets });
    const plain = Solver.solve(easy, null, 60000);
    if (!plain) return { extra: 0, fails: 0 };
    const rnd = Core.random(seed), routes = [plain.route];
    for (let k = 0; k < 60; k++) {
      const g = stroll(easy, rnd);
      if (g && g.state.fuel === plain.fuel && Core.brokenCount(g.state) === plain.broken) routes.push(g.route);
    }
    let fails = 0;
    for (const r of routes) {
      const s = replay(v, r);
      if (!s || s.fuel !== answer.fuel || Core.brokenCount(s) !== answer.broken) fails++;
    }
    return { extra: answer.fuel - plain.fuel, fails: fails / routes.length };
  }

  const api = { stroll, towards, replay, measure, matters };
  if (typeof globalThis !== 'undefined') globalThis.PloughMaker = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
