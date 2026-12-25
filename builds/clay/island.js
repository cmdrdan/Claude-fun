/* One island: where things stand, which pieces lie in the ground, what is written on them, and where each one sends you. */
(function () {
  'use strict';
  const G = typeof module !== 'undefined' ? require('./lang.js') : globalThis.Lang, { rng, pick, mix } = G;
  const W = 32, H = 20, far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const VISIBLE = ['potter', 'fisher', 'herder'];

  function land(r, L) {
    for (let go = 0; go < 4000; go++) {
      const P = [], at = (id, x0, x1, y0, y1, gap = 5) => { for (let k = 0; k < 60; k++) { const p = { id, x: Math.round(x0 + r() * (x1 - x0)), y: Math.round(y0 + r() * (y1 - y0)) }; if (P.every(q => far(p, q) >= gap)) { P.push(p); return p; } } return null; };
      const boat = at('boat', 7, 25, 16, 16), stone = at('stone', 11, 21, 8, 12), well = at('well', 9, 23, 6, 14), big = at('tree big', 4, 28, 5, 14), small = at('tree small', 4, 28, 5, 14); if (![boat, stone, well, big, small].every(Boolean)) continue;
      const homes = ['potter', 'fisher', 'herder', 'birder'].map(h => at('house ' + h, 4, 28, 4, 14, 4.6)); if (!homes.every(Boolean)) continue;
      const slant = 0.22 + r() * 0.3, clear = (q, gap = 2.6) => q.x > 1.5 && q.x < W - 1.5 && q.y > 3.4 && q.y < 15.2 && P.every(p => far(p, q) >= gap);
      const ways = { sunrise: [1, 0], sunset: [-1, 0], hill: [0, -1], sea: [0, 1] }, steps = L.base + pick(r, [1, 2, 3]), way = pick(r, mix(r, Object.keys(ways)).filter(w => clear({ x: well.x + ways[w][0] * steps, y: well.y + ways[w][1] * steps }))); if (!way) continue;
      const walk = { x: well.x + ways[way][0] * steps, y: well.y + ways[way][1] * steps }, hour = pick(r, ['sunrise', 'sunset']), n = pick(r, [5, 6, 7, 8]), l = Math.hypot(1, slant), s = hour === 'sunrise' ? -1 : 1, end = { x: stone.x + s * n / l, y: stone.y - slant * n / l }; if (!clear(end, 2.2) || far(end, walk) < 3) continue;
      return { places: P, slant, walk: { way, steps, ...walk }, shade: { hour, steps: n, ...end } };
    } return null;
  }

  // n is the number of the island. 1 is the gentle one.
  function make(n) {
    const level = n === 1 ? 0 : n === 2 ? 1 : 2;
    for (let tryNo = 0; tryNo < 60; tryNo++) {
      const seed = n * 101 + tryNo * 7919, L = G.rules(seed, level), r = rng(seed * 13 + 5), F = land(r, L); if (!F) continue; const isl = write(n, L, F, r); if (!G.check || G.check(isl)) return isl;
    } return null;
  }

  function write(n, L, F, r) {
    /* On the first island the pegs stand at the boat, the small tree, the child's house, and at the big tree in the end. Later they change places,
       so that nobody can dig from memory: only the clay tells. */
    const free = n > 2, first = free ? pick(r, ['boat', 'stone']) : 'boat', [near, last] = free ? mix(r, ['small', 'big']) : ['small', 'big'], [who, ...shown] = free ? mix(r, VISIBLE) : ['herder', 'potter', 'fisher'];
    const at = id => F.places.find(p => p.id === id), P = [], row = (pic, t, extra) => { const mixed = L.roles === 'mark' && t.v ? pick(r, G.orders(t)) : null; return { pic, t, mixed, tokens: G.speak(L, t, mixed), ...extra }; };
    const T = n => ({ n }), things = mix(r, ['fish', 'goat', 'jar', 'bird', 'boat', ...(free ? ['stone'] : [])]);
    P.push({ id: 'things', rows: things.map(k => row({ n: k }, T(k))) }); P.push({ id: 'peg0', peg: true, rows: [row(null, T(first))], spot: at(first) });
    P.push({ id: 'map', map: true, rows: [['tree small', { n: 'tree', adj: 'small' }], ['tree big', { n: 'tree', adj: 'big' }], ['house potter', T('house')], ['well', T('well')], ['stone', T('stone')]].map(([id, t]) => row({ place: id }, t)) }); P.push({ id: 'peg1', peg: true, rows: [row(null, { n: 'tree', adj: near })], spot: at('tree ' + near) });
    const b = L.base, few = 2 + Math.floor(r() * (Math.min(b, 6) - 2)), [c1, c2, c3] = mix(r, ['fish', 'goat', 'jar', 'bird']);
    P.push({ id: 'count', rows: [row({ n: c1, num: few }, { n: c1, num: few }), row({ n: c2, num: b }, { n: c2, num: b }), row({ n: c3, num: b + 2 }, { n: c3, num: b + 2 }), row({ n: 'step', num: 4 }, { n: 'step', num: 4 })] });
    P.push({ id: 'day', day: true, rows: [['hill', 'hill'], ['sunrise', 'sunrise'], ['sea', 'sea'], ['sunset', 'sunset']].map(([k, t]) => row({ side: k }, T(t))) }); P.push({ id: 'peg2', peg: true, rows: [row(null, { from: T('well'), steps: F.walk.steps, way: F.walk.way })], spot: { x: F.walk.x, y: F.walk.y } });
    P.push({ id: 'people', rows: ['man', 'woman', 'child', ...shown].map(k => row({ n: k }, T(k))) }); P.push({ id: 'peg3', peg: true, rows: [row(null, { n: 'house', of: T(who) })], spot: at('house ' + who) });
    const S = [{ v: 'see', s: T('man'), o: T('bird') }, { v: 'give', s: T('woman'), o: T('fish'), to: T('child') }, { v: 'give', s: T('child'), o: T('goat'), to: T('man') }, { v: 'go', s: T('boat'), to: T('sunrise') }, { v: 'see', s: T('goat'), o: T('woman') }]; if (L.many !== 'none') S.push({ v: 'see', s: T('child'), o: { n: 'goat', many: true } }); if (L.roles === 'mark') S.push({ v: 'give', s: T('man'), o: T('jar'), to: T('woman') });
    P.push({ id: 'scenes', rows: S.map(t => row({ scene: t }, t)) }); const [a, c] = mix(r, shown);
    P.push({ id: 'peg4', peg: true, holds: 'jar', rows: [{ v: 'give', s: T(a), o: T('jar'), to: T(who) }, { v: 'give', s: T(who), o: T('jar'), to: T(c) }].map(t => row(null, t)), spot: at('house ' + c) });
    P.push({ id: 'full', rows: [{ is: T('jar'), has: T('water') }, { is: T('jar'), has: T('water'), no: true }, { is: T('boat'), has: T('fish') }, { is: T('boat'), has: T('fish'), no: true }].map(t => row({ has: t }, t)) }); P.push({ id: 'peg5', peg: true, rows: mix(r, VISIBLE).map(h => row(null, { never: { n: 'house', of: T(h) } })), spot: at('house birder') });
    P.push({ id: 'shade', rows: [row({ n: 'sun' }, T('sun')), row({ n: 'moon' }, T('moon')), row({ shade: 'tree' }, { n: 'shadow', of: T('tree') }), row({ shade: 'man' }, { n: 'shadow', of: T('man') })] }); P.push({ id: 'peg6', peg: true, rows: [row(null, { at: F.shade.hour, thing: { n: 'shadow', of: T('stone') }, steps: F.shade.steps })], spot: { x: F.shade.x, y: F.shade.y }, loose: 1.6 });
    const gift = pick(r, ['bird', 'goat', 'fish']), moons = 2 + Math.floor(r() * 3), boats = 2 + Math.floor(r() * 4), way = pick(r, ['sunrise', 'sunset']), why = pick(r, [[{ is: T('well'), has: T('water'), no: true }, { is: { n: 'moon', num: moons }, has: T('water'), no: true }], [{ is: T('sea'), has: T('fish'), no: true }, { is: { n: 'boat' }, has: T('fish'), no: true }], [{ is: T('well'), has: T('water'), no: true }, { is: T('hill'), has: T('goat'), no: true }]]);
    const letter = [...why, { v: 'go', s: T('we'), to: T(way) }, { is: T('we'), has: { n: 'boat', num: boats } }, { v: 'see', s: T('you'), o: T('house') }, { v: 'see', s: T('you'), o: T('we'), no: true }, { v: 'give', s: T('child'), o: { n: gift, adj: 'small' }, to: T('you') }];
    P.push({ id: 'letter', letter: true, rows: letter.map(t => row(null, t)) }); P.push({ id: 'peg7', peg: true, rows: [row(null, { n: 'tree', adj: last })], spot: at('tree ' + last) }); P.push({ id: 'gift', gift, rows: [] });
    const stage = { things: 0, peg0: 0, map: 1, peg1: 1, count: 2, day: 2, peg2: 2, people: 3, peg3: 3, scenes: 4, peg4: 4, full: 5, peg5: 5, shade: 6, peg6: 6, letter: 7, peg7: 7, gift: 8 }; P.forEach(p => { p.stage = stage[p.id]; });
    const signs = [...new Set(P.flatMap(p => p.rows.flatMap(q => q.tokens)).filter(t => t[0] !== '|'))]; return { n, seed: L.seed, L, W, H, places: F.places, slant: F.slant, walk: F.walk, shade: F.shade, pieces: P, signs, gift, who, shown };
  }

  const api = { make, W, H, VISIBLE }; if (typeof module !== 'undefined') module.exports = api; else globalThis.Island = api;
})();
