/* First plough out: "Why this is the best".
   Builds the argument for one village out of numbers that are worked out here,
   never written down beforehand. Each part is { text, show } where `show` says
   what the picture should point at while that sentence is read. */
(function () {
  'use strict';
  const inNode = typeof module !== 'undefined' && typeof require !== 'undefined';
  const Core = inNode ? require('./core.js') : globalThis.PloughCore;
  const Solver = inNode ? require('./solver.js') : globalThis.PloughSolver;

  const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  const word = n => NUM[n] || String(n);
  const Cap = s => s[0].toUpperCase() + s.slice(1);

  /* The same village with some kinds of street made ordinary. */
  function without(v, kinds) {
    return Core.prepare({
      name: '', nodes: v.nodes, depots: v.depots,
      streets: v.streets.map(s => (kinds.includes(s.kind) ? { a: s.a, b: s.b, bend: s.bend, cost: s.cost, kind: 'plain' } : s)),
    });
  }

  /* The next cheapest way to pair the corners, to compare with the best one. */
  function secondPairing(v) {
    const p = Solver.pairing(v), { d } = Solver.distances(v), pts = p.pairedCorners;
    if (pts.length < 4 || pts.length > 10) return null;
    const best = p.pairs.map(q => [q.from, q.to].sort((a, b) => a - b).join('-')).sort().join(' ');
    let found = null;
    const go = (left, used, cost) => {
      if (!left.length) { const key = used.map(q => q.slice().sort((a, b) => a - b).join('-')).sort().join(' '); if (key !== best && (!found || cost < found.cost)) found = { cost, pairs: used.slice() }; return; }
      const [i, ...rest] = left;
      for (const j of rest) go(rest.filter(k => k !== j), used.concat([[i, j]]), cost + d[i][j]);
    };
    go(pts, [], 0);
    return found;
  }

  /* When is each promise kept on this route, and when is windy road ploughed last? */
  function times(v, route) {
    let s = Core.start(v); const last = {}, clear = {};
    for (const e of route) { s = Core.move(v, s, e); if (v.streets[e].kind === 'drift') last[e] = s.fuel; v.promises.forEach((p, i) => { if (clear[i] === undefined && p.streets.every(q => s.left[q] === 0)) clear[i] = s.fuel; }); }
    return { last, clear, end: s.fuel };
  }

  function explain(v, answer) {
    answer = answer || Solver.solve(v);
    const parts = [], best = answer.fuel, p = Solver.pairing(v), kinds = new Set(v.streets.map(s => s.kind)), t = times(v, answer.route);
    const count = k => v.streets.filter(s => s.kind === k).length;
    const say = (text, show) => parts.push({ text, show: show || {} });

    // 1. every street once
    const notes = [];
    if (kinds.has('wide')) notes.push('a wide road counts twice');
    if (kinds.has('hill')) notes.push('a hill counts at its downhill price');
    if (kinds.has('clear')) notes.push('streets already clear count for nothing');
    say('Clearing every street once costs ' + p.once + ' fuel' + (notes.length ? ' (' + notes.join(', ') + ')' : '') + '. No drive can cost less than that.', { all: true });

    // 2. odd corners
    const home = p.end === v.depots[0];
    if (p.odd.length) {
      const ends = p.odd.filter(n => p.meet[n] === 1).length;
      say((p.odd.length === 1 ? 'At one corner' : 'At ' + word(p.odd.length) + ' corners') + ' an odd number of streets need clearing. The plough drives into a corner and out again, so it uses streets up two at a time. At an odd corner one is always left over' + (home || p.pairedCorners.length ? ', so something there has to be driven again' : '') + '.' + (ends ? ' A dead end is the plainest case: one way in, and the same way out.' : ''), { odd: p.odd, numbers: true });
    } else say('At every corner an even number of streets need clearing. The plough drives in by one and out by another, so none is ever left over and nothing has to be driven twice.', { numbers: true });
    if (!home) say('You may start at one depot and finish at the other. A drive that does so leaves one corner without returning and stops at the other, so for those two corners the rule turns round' + (p.pairedCorners.length ? '.' : ', and nothing is left to repeat.'), { depots: true, numbers: true });

    // 3. the pairing
    if (p.pairs.length) {
      const second = secondPairing(v), n = p.pairs.length;
      say((n === 1 ? 'The two corners left over have to be joined by driving something again. The cheapest way to join them, in red, costs ' + p.extra + '.' : 'So the corners left over are joined up in pairs by driving something again. The cheapest way to pair them, in red, costs ' + p.extra + '.')
        + (second ? (second.cost === p.extra ? ' There is another way that costs the same, and none cheaper.' : ' The next cheapest way costs ' + second.cost + '.') : ''), { odd: p.pairedCorners, pairs: p.pairs });
    }
    const floor = p.total;
    if (Solver.isClassic(v)) {
      say(p.extra ? p.once + ' and ' + p.extra + ' make ' + best + '. No order of driving can beat that, and there is one that reaches it.' : 'So ' + best + ' is enough, and no drive can cost less.', { route: true });
      return { parts, best, floor, steps: [] };
    }

    // 4. each extra rule, added one after another, with what it does to the answer
    const order = ['clear', 'hill', 'oneway', 'bridge', 'snowman', 'bakery', 'bus', 'drift'].filter(k => kinds.has(k));
    const steps = [];
    let before = floor;
    order.forEach((k, i) => {
      const w = without(v, order.slice(i + 1).filter(q => q !== 'clear')), a = i === order.length - 1 ? answer : Solver.solve(w);
      steps.push({ kind: k, extra: a.fuel - before, best: a.fuel }); before = a.fuel;
    });
    const many = (k, one, more) => (count(k) === 1 ? one : more);
    const add = n => (n ? ' That adds ' + n + '.' : ' Taken in the right order, that adds nothing.');
    for (const st of steps) {
      const list = v.streets.map((s, i) => (s.kind === st.kind ? i : -1)).filter(i => i >= 0);
      let text = '';
      if (st.kind === 'clear') text = (st.extra ? 'The streets to clear lie in separate pieces, and getting from one to the next costs fuel.' : 'The streets that are already clear are there to drive along when they are the cheap way round.') + (st.extra ? add(st.extra) : '');
      if (st.kind === 'hill') text = 'Going up ' + many('hill', 'the hill', 'a hill') + ' costs double, so the plough should come down where it can.' + (st.extra ? ' Some climbing cannot be avoided.' : '') + add(st.extra);
      if (st.kind === 'oneway') text = many('oneway', 'The one-way street', 'The one-way streets') + ' can only be driven the way the arrow points, and at every corner the plough has to arrive exactly as often as it leaves.' + add(st.extra);
      if (st.kind === 'bridge') text = many('bridge', 'The old bridge', 'Each old bridge') + ' is cheap ' + (v.streets[list[0]].n === 1 ? 'once' : v.streets[list[0]].n + ' times') + ' and costs ' + Core.CREEP + ' more after that, so repeats belong elsewhere if there is an elsewhere.' + add(st.extra);
      if (st.kind === 'snowman') text = many('snowman', 'The snowman\'s street', 'The snowmen\'s streets') + ' must not be driven a second time, so what is driven twice has to go another way.' + add(st.extra);
      if (st.kind === 'bakery') { const lines = list.map(i => { const q = v.promises.findIndex(z => z.type === 'bakery' && z.streets[0] === i); return 'The baker\'s street must be clear by ' + v.streets[i].n + '. On the best drive it is clear at ' + t.clear[q] + '.'; }); text = lines.join(' ') + add(st.extra); }
      if (st.kind === 'bus') { const q = v.promises.findIndex(z => z.type === 'bus'); text = 'The bus route must be clear by ' + v.promises[q].by + '. On the best drive the last of it is clear at ' + t.clear[q] + '.' + add(st.extra); }
      if (st.kind === 'drift') text = list.map(i => 'The windy road stays clear for ' + v.streets[i].n + ' fuel, so its last pass has to come within ' + v.streets[i].n + ' of the end. On the best drive that is at ' + t.last[i] + ', and the plough is home at ' + t.end + '.').join(' ') + add(st.extra);
      say(text, { streets: list });
    }
    say('Together that makes ' + best + '. With rules like these no simple sum can prove it, so the game searches: it looked at ' + (answer.opened || 0).toLocaleString('en-GB') + ' positions, always the most promising first, until nothing cheaper than ' + best + ' was left to try.', { route: true });
    return { parts, best, floor, steps };
  }

  const api = { explain, secondPairing, without, times };
  if (typeof globalThis !== 'undefined') globalThis.PloughWhy = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
