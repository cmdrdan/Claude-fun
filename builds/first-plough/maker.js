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

  /* ---------- a village for every day ---------- */

  const FIRST = ['Crow', 'Heron', 'Cedar', 'Lantern', 'Plum', 'Persimmon', 'Badger', 'Moon', 'Barley', 'Ferry', 'Sparrow', 'Charcoal', 'Indigo', 'Wren', 'Millet', 'Candle', 'Otter', 'Pine', 'Weaver', 'Hare', 'Copper', 'Bamboo', 'Miller', 'Frost'];
  const SECOND = ['Bend', 'Lane', 'Corner', 'Hollow', 'Ford', 'Rise', 'Well', 'Gate', 'Row', 'Meadow', 'Crossing', 'Yard', 'Bank', 'End', 'Steps', 'Field'];
  /* The week gets harder from Monday to Sunday. Each day draws one of its lists of special streets. */
  const WEEK = [
    { streets: [12, 14], luck: [0, 0.05], rules: [['oneway', 'bakery', 'drift'], ['hill', 'hill', 'bus', 'snowman'], ['oneway', 'wide', 'drift'], ['bakery', 'bridge', 'drift']] },      // Sunday
    { streets: [7, 9], luck: [0.12, 0.6], rules: [[]] },
    { streets: [8, 10], luck: [0.1, 0.4], rules: [['oneway'], ['oneway', 'oneway'], ['wide']] },
    { streets: [8, 11], luck: [0.06, 0.32], rules: [['hill', 'hill'], ['wide', 'oneway'], ['bridge']] },
    { streets: [9, 12], luck: [0.04, 0.25], rules: [['bakery'], ['bus'], ['bakery', 'oneway']] },
    { streets: [10, 12], luck: [0.02, 0.18], rules: [['drift'], ['snowman', 'hill'], ['drift', 'wide']] },
    { streets: [11, 13], luck: [0.01, 0.12], rules: [['depot', 'oneway'], ['depot', 'bakery'], ['clear', 'drift'], ['depot', 'drift']] },
  ];

  function weekday(y, m, d) { const t = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4]; if (m < 3) y--; return (y + (y >> 2) - Math.floor(y / 100) + Math.floor(y / 400) + t[m - 1] + d) % 7; }

  /* Corners on a loose grid, streets between neighbours, then some corners smoothed away into curves. */
  function layout(rnd, want) {
    const cols = want > 10 ? 4 : 3 + rnd.int(2), rows = 3, nodes = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) nodes.push({ x: 0.25 + i * 1.25 + (rnd.int(3) - 1) * 0.25, y: 0.25 + j * 1.25 + (rnd.int(3) - 1) * 0.25 });
    let streets = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const n = j * cols + i;
      if (i < cols - 1) streets.push({ a: n, b: n + 1 });
      if (j < rows - 1) streets.push({ a: n, b: n + cols });
      if (i < cols - 1 && j < rows - 1 && rnd() < 0.22) streets.push(rnd() < 0.5 ? { a: n, b: n + cols + 1 } : { a: n + 1, b: n + cols });
    }
    const degree = n => streets.filter(s => s.a === n || s.b === n).length;
    const joined = list => { const seen = new Set([list[0].a]), todo = [list[0].a]; while (todo.length) { const n = todo.pop(); for (const s of list) for (const [p, q] of [[s.a, s.b], [s.b, s.a]]) if (p === n && !seen.has(q)) { seen.add(q); todo.push(q); } } return list.every(s => seen.has(s.a)); };
    // take streets away, but keep it in one piece and leave few dead ends
    for (const s of rnd.shuffle(streets)) {
      if (streets.length <= want + 2) break;
      const rest = streets.filter(t => t !== s);
      if (!joined(rest)) continue;
      const ends = nodes.filter((_, n) => rest.filter(t => t.a === n || t.b === n).length === 1).length;
      if (ends > 2) continue;
      streets = rest;
    }
    // a corner where only two streets meet becomes a bend in one longer street
    for (const n of rnd.shuffle(nodes.map((_, i) => i))) {
      if (streets.length <= want - 1 || degree(n) !== 2 || rnd() < 0.35) continue;
      const [s, t] = streets.filter(q => q.a === n || q.b === n), a = s.a === n ? s.b : s.a, b = t.a === n ? t.b : t.a;
      if (a === b || s.bend || t.bend) continue;
      const A = nodes[a], B = nodes[b], N = nodes[n], dx = B.x - A.x, dy = B.y - A.y, l = Math.sqrt(dx * dx + dy * dy);
      const side = ((N.x - A.x) * -dy + (N.y - A.y) * dx) / l, bend = Math.max(-1.5, Math.min(1.5, Math.round(side * 1.7 * 4) / 4));
      streets = streets.filter(q => q !== s && q !== t).concat([{ a, b, bend }]);
    }
    for (const s of streets) if (!s.bend && rnd() < 0.25) s.bend = (rnd.int(2) ? 1 : -1) * 0.25;
    const used = nodes.map((_, i) => i).filter(i => streets.some(s => s.a === i || s.b === i)), at = new Map(used.map((n, i) => [n, i]));
    return { nodes: used.map(i => nodes[i]), streets: streets.map(s => ({ a: at.get(s.a), b: at.get(s.b), bend: s.bend || 0, kind: 'plain' })) };
  }

  /* Is there space to draw it? Streets must not brush past each other or leave a corner too close together. */
  function roomy(v) {
    const lines = v.streets.map(s => Core.polyline(v, s, 10).flatMap((p, i, l) => (i && l.length === 2 ? [0.25, 0.5, 0.75, 1].map(t => ({ x: l[0].x + (p.x - l[0].x) * t, y: l[0].y + (p.y - l[0].y) * t })) : [p])));
    const away = (i, n) => { const s = v.streets[i], l = s.a === n ? lines[i] : lines[i].slice().reverse(), p = l[Math.min(l.length - 1, 2)], q = v.nodes[n]; return Math.atan2(p.y - q.y, p.x - q.x); };
    for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
      const s = v.streets[i], t = v.streets[j], common = [s.a, s.b].filter(n => n === t.a || n === t.b);
      for (const n of common) { let d = Math.abs(away(i, n) - away(j, n)); if (d > Math.PI) d = 2 * Math.PI - d; if (d < 0.62) return false; }
      for (const p of lines[i]) for (const q of lines[j]) {
        const dx = p.x - q.x, dy = p.y - q.y;
        if (dx * dx + dy * dy < 0.24 && !common.some(n => { const c = v.nodes[n], a = (p.x - c.x) ** 2 + (p.y - c.y) ** 2, b = (q.x - c.x) ** 2 + (q.y - c.y) ** 2; return Math.min(a, b) < 0.55; })) return false;
      }
    }
    return true;
  }

  /* One attempt at a village with these rules; null if it is not good enough. */
  function attempt(rnd, day) {
    const rules = rnd.pick(day.rules), want = day.streets[0] + rnd.int(day.streets[1] - day.streets[0] + 1), g = layout(rnd, want);
    if (g.streets.length < day.streets[0] || g.streets.length > day.streets[1] + 1) return null;
    const count = n => g.streets.filter(s => s.a === n || s.b === n).length;
    const edge = rnd.shuffle(g.nodes.map((_, i) => i).filter(i => count(i) < 4)), depots = edge.slice(0, rules.includes('depot') ? 2 : 1);
    if (!depots.length) return null;
    const plain = Core.prepare({ nodes: g.nodes, depots, streets: g.streets });
    if (Core.problem(plain) || !roomy(plain)) return null;
    if (g.nodes.some((_, n) => count(n) > 4)) return null;
    const about = Solver.pairing(plain).total, free = rnd.shuffle(g.streets.map((_, i) => i));
    if (about < 20 || about > 60) return null;
    for (const kind of rules) {
      if (kind === 'depot') continue;
      if (kind === 'bus') {
        let n = depots[0], by = 8 + rnd.int(Math.floor(about * 0.45));
        for (let k = 0; k < 2; k++) { const i = free.find(q => g.streets[q].kind === 'plain' && (g.streets[q].a === n || g.streets[q].b === n || k === 0)); if (i === undefined) return null; const s = g.streets[i]; s.kind = 'bus'; s.n = by; n = s.a === n ? s.b : s.a; }
        continue;
      }
      const i = free.find(q => g.streets[q].kind === 'plain'), s = g.streets[i], cost = plain.streets[i].cost;
      s.kind = kind;
      if ((kind === 'oneway' || kind === 'hill') && rnd() < 0.5) { const a = s.a; s.a = s.b; s.b = a; s.bend = -s.bend; }
      if (kind === 'bakery') s.n = cost + 2 + rnd.int(Math.floor(about * 0.5));
      if (kind === 'drift') s.n = cost + 1 + rnd.int(Math.floor(about * 0.35));
      if (kind === 'bridge') s.n = 1;
    }
    const v = Core.prepare({ nodes: g.nodes, depots, streets: g.streets });
    if (Core.problem(v)) return null;
    const answer = Solver.solve(v, null, 4000);
    if (!answer || answer.broken) return null;
    const m = measure(v, answer, 1, 80);
    if (m.luck < day.luck[0] || m.luck > day.luck[1]) return null;
    for (let i = 0, bus = false; i < v.streets.length; i++) {
      const k = v.streets[i].kind;
      if (k === 'plain' || k === 'wide' || (k === 'bus' && bus)) continue;
      if (k === 'bus') bus = true;
      if (k === 'clear') { if (!answer.route.includes(i)) return null; continue; }
      const t = matters(v, answer, i, 1);
      if (t.fails < 0.5 && t.extra < 1) return null;             // a rule that changes nothing is clutter
    }
    return { v, answer, luck: m.luck };
  }

  /* The village of a day, as a generator so that a page can share the work between frames.
     It counts tries and never looks at the clock, so everyone gets the same village. */
  function* making(date) {
    const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(date);
    const day = WEEK[m ? weekday(+m[1], +m[2], +m[3]) : 1], rnd = Core.random(Core.hash('village of ' + date));
    for (let tries = 1; ; tries++) {
      const got = attempt(rnd, tries > 1500 ? WEEK[1] : day);
      if (got) {
        got.v.name = rnd.pick(FIRST) + ' ' + rnd.pick(SECOND); got.v.date = date; got.v.best = got.answer.fuel; got.v.route = got.answer.route;
        return { village: got.v, tries, luck: got.luck, answer: got.answer };
      }
      yield tries;
    }
  }
  function daily(date) { const g = making(date); for (;;) { const n = g.next(); if (n.done) return n.value; } }

  const api = { daily, roomy, making, weekday, WEEK, stroll, towards, replay, measure, matters };
  if (typeof globalThis !== 'undefined') globalThis.PloughMaker = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
