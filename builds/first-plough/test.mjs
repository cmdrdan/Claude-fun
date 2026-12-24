/* First plough out: the proofs. Run with: node builds/first-plough/test.mjs
   The referee and the plain search below are written afresh from the rules in
   words. They share no code with core.js or solver.js, so that a mistake in one
   shows up as a disagreement with the other. */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Core = require('./core.js'), Solver = require('./solver.js'), Maker = require('./maker.js'), Villages = require('./villages.js').list, Why = require('./why.js'), Scene = require('./scene.js'), Plan = require('./plan.js');

let bad = 0; const began = performance.now();
function check(name, fn) {
  const t = performance.now();
  try { const more = fn(); console.log('ok    ' + name + (more ? ': ' + more : '') + '  (' + ((performance.now() - t) / 1000).toFixed(1) + ' s)'); } catch (e) { bad++; console.log('FAIL  ' + name + ': ' + e.message); }
}
const must = (yes, msg) => { if (!yes) throw new Error(msg); };
const same = (a, b, msg) => must(a === b, msg + ' (' + a + ' and ' + b + ')');

/* ---------- the referee: the rules again, from the words ---------- */
const PASSES = { plain: 1, oneway: 1, hill: 1, wide: 2, bakery: 1, bus: 1, drift: 1, bridge: 1, snowman: 1, clear: 0 };
function price(s, from, crossings) {
  if (s.kind === 'oneway') return from === s.a ? s.cost : null;              // only from a to b
  if (s.kind === 'hill') return from === s.a ? 2 * s.cost : s.cost;          // a is the foot
  if (s.kind === 'bridge') return s.cost + (crossings >= s.n ? 4 : 0);       // creep once it has borne enough
  return s.cost;
}
function fresh(v) { return { at: v.depots[0], need: v.streets.map(s => PASSES[s.kind]), over: v.streets.map(() => 0), when: v.streets.map(() => 0), fuel: 0, lost: new Set() }; }
function drive(v, q, i) {
  const S = v.streets, s = S[i];
  if (s.a !== q.at && s.b !== q.at) return null;
  const c = price(s, q.at, q.over[i]); if (c === null) return null;
  const t = { at: s.a === q.at ? s.b : s.a, need: q.need.slice(), over: q.over.slice(), when: q.when.slice(), fuel: q.fuel + c, lost: new Set(q.lost) };
  if (s.kind === 'snowman' && q.need[i] === 0) t.lost.add(i);                // the second pass buries him
  if (s.kind === 'bridge') t.over[i]++;
  if (t.need[i] > 0) t.need[i]--;
  if (s.kind === 'drift') t.when[i] = t.fuel;
  const busBy = Math.min(...S.filter(d => d.kind === 'bus').map(d => d.n));
  S.forEach((d, j) => {
    if (d.kind === 'drift' && t.need[j] === 0 && t.fuel - t.when[j] > d.n) t.need[j] = 1;      // the wind has filled it
    if (d.kind === 'bakery' && q.need[j] && t.fuel > d.n) t.lost.add(j);
    if (d.kind === 'bus' && q.need[j] && t.fuel > busBy) t.lost.add('bus');
  });
  return t;
}
const home = (v, q) => v.depots.includes(q.at) && q.need.every(n => n === 0);

/* ---------- the plain search ----------
   Tries every drive, cheapest first, and keeps one copy of each position. Its only
   short cut: whatever is not yet clear must still be paid for at its cheapest price. */
function everyDrive(v, from, limit) {
  const S = v.streets, timed = S.some(s => s.kind === 'bakery' || s.kind === 'bus');
  const label = q => {
    let k = q.at + '';
    S.forEach((s, i) => { k += ',' + q.need[i]; if (s.kind === 'bridge') k += 'x' + Math.min(q.over[i], s.n); if (s.kind === 'drift' && q.need[i] === 0) k += 'w' + (q.fuel - q.when[i]); });
    if (timed && S.some((s, i) => q.need[i] && ((s.kind === 'bakery' && !q.lost.has(i)) || (s.kind === 'bus' && !q.lost.has('bus'))))) k += '@' + q.fuel;
    return k + '|' + [...q.lost].sort().join();
  };
  const rest = q => S.reduce((n, s, i) => n + q.need[i] * s.cost, 0);
  const shelves = [], put = q => { const a = q.lost.size, f = q.fuel + rest(q); ((shelves[a] ||= [])[f] ||= []).push(q); }, seen = new Map();
  put(from); seen.set(label(from), from.fuel); let opened = 0;
  for (let a = 0; a < shelves.length; a++) for (let f = 0; shelves[a] && f < shelves[a].length; f++) {
    const pile = shelves[a][f];
    while (pile && pile.length) {
      const q = pile.pop(); if (seen.get(label(q)) < q.fuel) continue;
      if (++opened > (limit || 2e6)) return null;
      if (home(v, q)) return { fuel: q.fuel, broken: a, opened };
      for (let i = 0; i < S.length; i++) { const t = drive(v, q, i); if (!t) continue; const k = label(t), o = seen.get(k); if (o !== undefined && o <= t.fuel) continue; seen.set(k, t.fuel); put(t); }
    }
  }
  return { never: true };                 // every position tried and none of them is home
}
function referee(v, route) { let q = fresh(v); for (const i of route) { q = drive(v, q, i); must(q, v.name + ': the route drives a street it cannot'); } must(home(v, q), v.name + ': the route does not end at home with every street clear'); return q; }

/* ---------- small villages at random ---------- */
function randomVillage(rnd, kinds, depots) {
  for (;;) {
    const nodes = []; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) if (rnd() < 0.85) nodes.push({ x: x * 1.25, y: y * 1.25 });
    let streets = [];
    nodes.forEach((p, a) => nodes.forEach((q, b) => { if (b > a && Math.hypot(p.x - q.x, p.y - q.y) < 1.3 && rnd() < 0.8) streets.push({ a, b, bend: rnd() < 0.3 ? 0.25 : 0, kind: 'plain' }); else if (b > a && Math.hypot(p.x - q.x, p.y - q.y) < 1.8 && rnd() < 0.12) streets.push({ a, b, bend: 0, kind: 'plain' }); }));
    streets = rnd.shuffle(streets).slice(0, 8);
    for (const s of streets) if (kinds.length && rnd() < 0.45) { s.kind = rnd.pick(kinds); if (rnd() < 0.5) { [s.a, s.b] = [s.b, s.a]; s.bend = -s.bend; } if (['bakery', 'bus', 'drift'].includes(s.kind)) s.n = 2 + rnd.int(22); if (s.kind === 'bridge') s.n = 1 + rnd.int(2); }
    const used = nodes.map((_, i) => i).filter(i => streets.some(s => s.a === i || s.b === i)); if (used.length < 3) continue;
    const d = rnd.shuffle(used.map((_, i) => i)).slice(0, depots || 1);
    const v = Core.prepare({ name: 'test', nodes: used.map(i => nodes[i]), streets: streets.map(s => ({ ...s, a: used.indexOf(s.a), b: used.indexOf(s.b) })), depots: d });
    if (!Core.problem(v)) return v;
  }
}
const SPECIAL = ['oneway', 'hill', 'wide', 'bakery', 'bus', 'drift', 'bridge', 'snowman', 'clear'];

/* ---------- the checks ---------- */
const best = new Map();
check('36 villages can be driven, with every promise kept', () => {
  must(Villages.length >= 30, 'too few villages'); same(new Set(Villages.map(v => v.name)).size, Villages.length, 'two villages share a name');
  for (const v of Villages) {
    same(Core.problem(v), '', v.name); const a = Solver.solve(v); best.set(v, a);
    const q = referee(v, a.route); same(q.fuel, a.fuel, v.name + ': the fuel does not add up'); same(q.lost.size, 0, v.name + ': the best drive breaks a promise');
  }
  const kinds = new Set(Villages.flatMap(v => v.streets.map(s => s.kind))); for (const k of SPECIAL) must(kinds.has(k), 'no village uses ' + k);
  return 'fewest fuel ' + Villages.map(v => best.get(v).fuel).join(' ');
});
check('the fewest fuel of all 36 agrees with trying every drive', () => {
  let n = 0; for (const v of Villages) { const r = everyDrive(v, fresh(v)); must(r, v.name + ': the plain search gave up'); same(r.fuel, best.get(v).fuel, v.name); same(r.broken, 0, v.name); n += r.opened; }
  return n.toLocaleString('en-GB') + ' positions tried';
});
check('ordinary streets: the sum by pairing corners, the search and trying every drive agree', () => {
  const rnd = Core.random(1); let twice = 0;
  for (let k = 0; k < 200; k++) {
    const v = randomVillage(rnd, k % 3 ? ['wide'] : [], k % 4 === 0 ? 2 : 1);
    // the pairing, done the slow way: shortest ways by relaxing, then every pairing in turn
    const n = v.nodes.length, d = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 0 : 1e9)));
    for (let r = 0; r < n; r++) for (const s of v.streets) for (let i = 0; i < n; i++) { d[i][s.b] = Math.min(d[i][s.b], d[i][s.a] + s.cost); d[i][s.a] = Math.min(d[i][s.a], d[i][s.b] + s.cost); }
    const meet = Array(n).fill(0); let once = 0; for (const s of v.streets) { const p = PASSES[s.kind]; meet[s.a] += p; meet[s.b] += p; once += p * s.cost; }
    const pairUp = list => { if (!list.length) return 0; const [a, ...r] = list; let m = 1e9; for (const b of r) m = Math.min(m, d[a][b] + pairUp(r.filter(c => c !== b))); return m; };
    let sum = 1e9; for (const end of v.depots) { const odd = new Set(meet.map((m, i) => (m % 2 ? i : -1)).filter(i => i >= 0)); for (const c of [v.depots[0], end]) if (odd.has(c)) odd.delete(c); else odd.add(c); sum = Math.min(sum, once + pairUp([...odd])); }
    const p = Solver.pairing(v), a = Solver.solve(v), e = everyDrive(v, fresh(v));
    same(p.total, sum, 'pairing in village ' + k); same(a.fuel, sum, 'search in village ' + k); same(e.fuel, sum, 'every drive in village ' + k); if (p.extra) twice++;
  }
  return '200 villages, ' + twice + ' of them with something to drive again';
});
check('special streets: the search agrees with trying every drive, promises and all', () => {
  const rnd = Core.random(2); let lost = 0, never = 0;
  for (let k = 0; k < 300; k++) {
    const v = randomVillage(rnd, SPECIAL, k % 5 === 0 ? 2 : 1), a = Solver.solve(v), e = everyDrive(v, fresh(v));
    must(e, 'village ' + k + ' is too tangled'); if (e.never) { same(a, null, 'village ' + k + ' cannot be finished, but the search says it can'); never++; continue; }
    must(a, 'the search found no answer in village ' + k); same(a.broken, e.broken, 'promises in village ' + k + ' ' + Core.encode(v)); same(a.fuel, e.fuel, 'fuel in village ' + k + ' ' + Core.encode(v));
    const q = referee(v, a.route); same(q.fuel, a.fuel, 'route fuel'); same(q.lost.size, a.broken, 'route promises'); if (a.broken) lost++;
  }
  return '300 villages, ' + lost + ' where some promise cannot be kept and ' + never + ' where the wind always wins';
});
check('the game keeps the same score as the referee, street by street', () => {
  const rnd = Core.random(3); let n = 0;
  for (const v of [...Villages, ...Array.from({ length: 60 }, () => randomVillage(rnd, SPECIAL, 1))]) {
    let s = Core.start(v), q = fresh(v);
    for (let k = 0; k < 60 && !s.done; k++) {
      const can = Core.exits(v, s), all = v.streets.map((_, i) => i).filter(i => drive(v, q, i)); same(can.map(e => e.street).sort().join(), all.sort().join(), v.name + ': the ways out differ');
      for (let i = 0; i < v.streets.length; i++) if (!all.includes(i)) same(Core.move(v, s, i), null, v.name + ': a street was driven that cannot be');
      const e = rnd.pick(can), t = drive(v, q, e.street); same(t.fuel - q.fuel, e.cost, v.name + ': price'); s = Core.move(v, s, e.street); q = t; n++;
      same(s.fuel, q.fuel, v.name + ': fuel'); same(s.left.join(), q.need.join(), v.name + ': what is left'); same(Core.brokenCount(s), q.lost.size, v.name + ': promises'); same(s.done, home(v, q), v.name + ': whether it is over');
    }
  }
  return n + ' moves';
});
check('you can always finish, wherever you have wandered', () => {
  const rnd = Core.random(4); let n = 0;
  for (const v of Villages) for (let k = 0; k < 12; k++) { let s = Core.start(v); const steps = 3 + rnd.int(25); for (let i = 0; i < steps && !s.done; i++) s = Core.move(v, s, rnd.pick(Core.exits(v, s)).street); if (s.done) continue; const a = Solver.solve(v, s, 400000); must(a, v.name + ': no way home found'); let t = s; for (const i of a.route) t = Core.move(v, t, i); must(t.done, v.name + ': the way home does not arrive'); n++; }
  return n + ' positions';
});
check('hints lead to the best finish there is, from the start and from the middle', () => {
  const rnd = Core.random(5); let n = 0, m = 0;
  const follow = (v, s) => { const first = Solver.solve(v, s), left = new Set(); let t = s, guard = 0; while (!t.done) { const h = Solver.solve(v, t); same(h.fuel, first.fuel, v.name + ': a hint lost fuel'); same(h.broken, first.broken, v.name + ': a hint broke a promise'); t = Core.move(v, t, h.route[0]); must(t, v.name + ': a hint cannot be driven'); must(++guard < 90, v.name + ': the hints go round in circles'); } same(t.fuel, first.fuel, v.name + ': the hints end elsewhere'); return first; };
  for (const v of Villages) { same(follow(v, Core.start(v)).fuel, best.get(v).fuel, v.name); n++; }
  for (const v of Villages) for (let k = 0; k < 4; k++) {
    let s = Core.start(v), q = fresh(v); const steps = 2 + rnd.int(v.streets.length);
    for (let i = 0; i < steps && !s.done; i++) { const can = Core.exits(v, s), snowy = can.filter(e => s.left[e.street]), e = rnd.pick(snowy.length && rnd() < 0.7 ? snowy : can); s = Core.move(v, s, e.street); q = drive(v, q, e.street); }
    if (s.done) continue; const f = follow(v, s); n++;
    const e = everyDrive(v, q, 120000); if (e) { same(f.fuel, e.fuel, v.name + ': best finish from the middle'); same(f.broken, e.broken, v.name + ': promises from the middle'); m++; }
  }
  return n + ' drives followed to the end, ' + m + ' of the middles also checked by trying every drive';
});
check('undo gives back exactly the night as it was', () => {
  const rnd = Core.random(6); let n = 0;
  const freeze = o => { Object.values(o).forEach(x => x && typeof x === 'object' && freeze(x)); return Object.freeze(o); };
  for (const v of Villages) { const states = [freeze(Core.start(v))], notes = [JSON.stringify(states[0])]; for (let i = 0; i < 40; i++) { const s = states[states.length - 1]; if (s.done) break; const t = freeze(Core.move(v, s, rnd.pick(Core.exits(v, s)).street)); states.push(t); notes.push(JSON.stringify(t)); } while (states.length) { same(JSON.stringify(states.pop()), notes.pop(), v.name); n++; } }
  // and the snow itself: push some about, put it back, compare every flake
  const v = Villages[22], sc = Scene.create(v, 390, 560, 7), copy = () => [sc.field.h.slice(), sc.field.bare.slice(), sc.field.wet.slice()], a = copy(), line = sc.lines[3], shot = sc.snapshot(sc.boxAround([3]));
  const p = line[0], q = line[line.length - 1], l = Math.hypot(q.x - p.x, q.y - p.y), ux = (q.x - p.x) / l, uy = (q.y - p.y) / l; let moved = 0;
  for (let i = 0; i < 20; i++) sc.sweep({ x: p.x + (q.x - p.x) * i / 20, y: p.y + (q.y - p.y) * i / 20 }, { x: p.x + (q.x - p.x) * (i + 1) / 20, y: p.y + (q.y - p.y) * (i + 1) / 20 }, ux, uy, -Scene.BLADE, Scene.BLADE, 1);
  copy().forEach((f, k) => f.forEach((x, i) => { if (x !== a[k][i]) moved++; })); must(moved > 500, 'the blade moved no snow'); sc.restore(shot); copy().forEach((f, k) => f.forEach((x, i) => { if (x !== a[k][i]) throw new Error('snow is missing'); }));
  return n + ' positions, and ' + moved + ' cells of snow put back';
});
const days = [];
check('200 daily villages are sound, varied and worth driving', () => {
  const week = {}, codes = new Set(); let tries = 0, top = 0;
  for (let i = 0; i < 200; i++) {
    const date = new Date(Date.UTC(2026, 11, 20 + i)), key = date.toISOString().slice(0, 10), r = Maker.daily(key), v = r.village, w = date.getUTCDay(); days.push(v);
    same(Maker.weekday(...key.split('-').map(Number)), w, 'weekday of ' + key); same(Core.problem(v), '', key); must(Maker.roomy(v), key + ': streets too close to draw');
    const e = everyDrive(v, fresh(v)); must(e, key + ': too tangled to check'); same(e.fuel, v.best, key + ': fewest fuel'); same(e.broken, 0, key + ': a promise that cannot be kept'); same(referee(v, v.route).fuel, v.best, key + ': route');
    must(v.streets.length >= 7 && v.streets.length <= 15, key + ': ' + v.streets.length + ' streets'); must(v.best >= 20 && v.best <= 100, key + ': fuel ' + v.best);
    must(r.luck <= 0.6, key + ': a careless driver finds the best too often'); const range = Maker.WEEK[w].luck; must(r.luck >= range[0] && r.luck <= range[1], key + ': wrong day for it');
    codes.add(Core.encode(v)); (week[w] ||= []).push(r.luck); tries = Math.max(tries, r.tries); top = Math.max(top, v.best);
  }
  same(codes.size, 200, 'two days have the same village');
  for (const k of ['2026-12-25', '2027-02-28', '2028-02-29']) same(Core.encode(Maker.daily(k).village), Core.encode(Maker.daily(k).village), k + ' is not the same twice');
  const mean = w => week[w].reduce((a, b) => a + b, 0) / week[w].length; for (const [a, b] of [[1, 3], [3, 5], [5, 0]]) must(mean(a) > mean(b), 'the week does not get harder');
  return 'a careless driver finds the best on ' + [1, 2, 3, 4, 5, 6, 0].map(w => (mean(w) * 100).toFixed(0) + '%').join(' ') + ' of drives, Monday to Sunday; at most ' + tries + ' tries to make one';
});
check('codes come back as the village they were', () => {
  const rnd = Core.random(8); let n = 0; const core = v => JSON.stringify([v.name, v.nodes, v.depots, v.streets]);
  for (const v of [...Villages, ...days, ...Array.from({ length: 200 }, () => randomVillage(rnd, SPECIAL, 1 + rnd.int(2)))]) { const c = Core.encode(v), r = Core.decode('Here you are: ' + c + ' enjoy'); must(!r.error, r.error); same(core(r.village), core(v), v.name); same(Core.encode(r.village), c, v.name); must(/^[\w-]+$/.test(c) && c.length < 260, 'an awkward code'); n++; }
  return n + ' codes, the longest ' + Math.max(...Villages.map(v => Core.encode(v).length)) + ' letters';
});
check('bad codes are turned away kindly', () => {
  const rnd = Core.random(9), ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'; let n = 0, through = 0;
  const kind = (text, what) => { const r = Core.decode(text); n++; if (r.village) { through++; same(Core.problem(r.village), '', what); return; } must(typeof r.error === 'string' && /^[A-Z].*[.]$/.test(r.error) && r.error.length < 170 && !/undefined|NaN|null|error/i.test(r.error), what + ': "' + r.error + '"'); };
  for (const t of ['', '   ', 'hello', 'snow', 'snowA', 'snow' + 'A'.repeat(50), 'snow' + 'A'.repeat(5000), 'It will snow tomorrow', '\u0000\ud800', undefined, null, 42, {}]) kind(t, 'junk');
  for (const v of Villages) { const c = Core.encode(v); for (let k = 4; k < c.length; k += 3) kind(c.slice(0, k), 'cut short'); for (let k = 0; k < 60; k++) { const i = 4 + rnd.int(c.length - 4); kind(c.slice(0, i) + rnd.pick([...ABC]) + c.slice(i + 1), 'one letter changed'); } }
  for (let k = 0; k < 3000; k++) { let t = 'snowA'; const l = rnd.int(90); for (let i = 0; i < l; i++) t += rnd.pick([...ABC]); kind(t, 'random letters'); }
  must(through < n * 0.02, through + ' bad codes were let in'); return n + ' tried';
});
check('"Why this is the best" tells the truth about every village', () => {
  let n = 0;
  for (const v of [...Villages, ...days]) {
    const a = Solver.solve(v), e = Why.explain(v, a), p = Solver.pairing(v), odd = v.nodes.map((_, i) => v.streets.reduce((m, s) => m + (s.a === i) * PASSES[s.kind] + (s.b === i) * PASSES[s.kind], 0)).map((m, i) => (m % 2 ? i : -1)).filter(i => i >= 0);
    same(e.best, a.fuel, v.name); same(e.floor + e.steps.reduce((m, s) => m + s.extra, 0), a.fuel, v.name + ': the steps do not add up'); for (const s of e.steps) must(s.extra >= 0, v.name + ': a rule makes it cheaper');
    const shown = e.parts.find(q => q.show.odd && q.show.numbers); same((shown ? shown.show.odd : []).slice().sort().join(), odd.slice().sort().join(), v.name + ': odd corners');
    same(p.pairs.reduce((m, q) => m + q.streets.reduce((k, i) => k + v.streets[i].cost, 0), 0), p.extra, v.name + ': the red streets do not cost what is said'); const second = Why.secondPairing(v); if (second) must(second.cost >= p.extra, v.name + ': a cheaper pairing was missed');
    for (const q of e.parts) must(/^[A-Z0-9].*\.$/.test(q.text) && !/undefined|NaN/.test(q.text), v.name + ': "' + q.text + '"');
    must(e.parts.some(q => q.text.includes(String(a.fuel))), v.name + ': the answer is not named'); must(!/undefined|NaN/.test(Plan.draw(v, { costs: true, numbers: p.meet, odd: p.odd })), v.name + ': plan'); n++;
  }
  return n + ' villages';
});
check('every village fits its picture, with its houses off the roads', () => {
  let n = 0; for (const v of Villages) for (const [w, h] of [[[344, 470], [700, 640], [1410, 740]][v.id % 3]]) { const sc = Scene.create(v, w, h, v.id * 77), items = Scene.furnish(sc, v.id * 77); const k = items.filter(i => i.kind === 'depot').length; same(k, v.depots.length, v.name + ': depots'); for (const s of v.streets) if (s.kind === 'bakery') must(items.some(i => i.kind === 'bakery'), v.name + ': no bakery'); for (const p of v.nodes) { const q = sc.toScreen(p.x, p.y); must(q.x > 8 && q.x < w - 8 && q.y > 40 && q.y < h - 8, v.name + ': a corner is off the picture at ' + w); } for (const i of items) if (['farm', 'shop', 'store', 'bath'].includes(i.kind)) must(sc.roadAt(i.x, i.y) > 0.08, v.name + ': a house on the road'); n++; }
  return n + ' pictures laid out';
});

console.log((bad ? bad + ' failed' : 'All passed') + ' in ' + ((performance.now() - began) / 1000).toFixed(0) + ' s');
if (bad) process.exit(1);
