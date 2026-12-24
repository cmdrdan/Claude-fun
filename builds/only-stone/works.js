// Only stone: the ten bridges, what crosses them, and every word on the page about them.
(function (root) {
  'use strict';
  const S = root.Stone || (typeof require !== 'undefined' ? require('./stone.js') : null);

  // Who crosses. w in tonnes; long is how much road it stands on; dx is how far behind the first one it walks.
  const row = (n, gap, one) => Array.from({ length: n }, (_, i) => Object.assign({}, one, { dx: (one.dx || 0) - i * gap }));
  const TEAMS = {
    geese: [{ who: 'goose', dx: 0, w: 0.006, long: 0.3 }, ...row(5, 0.42, { who: 'gosling', dx: -0.75, w: 0.001, long: 0.1 })],
    sheep: [{ who: 'shepherd', dx: 0, w: 0.075, long: 0.4 }, ...row(9, 1.0, { who: 'sheep', dx: -1.3, w: 0.07, long: 0.7 }), { who: 'dog', dx: -10.6, w: 0.02, long: 0.5 }],
    donkey: [{ who: 'miller', dx: 0, w: 0.08, long: 0.4 }, { who: 'donkey', dx: -1.6, w: 0.35, long: 1.1 }, { who: 'sacks', dx: -4.0, w: 1.5, long: 1.4 }],
    band: [{ who: 'drum', dx: 0, w: 0.09, long: 0.4 }, { who: 'pipe', dx: -1.3, w: 0.075, long: 0.4 }, { who: 'fiddle', dx: -2.6, w: 0.075, long: 0.4 }, { who: 'bride', dx: -4.2, w: 0.07, long: 0.4 }, { who: 'groom', dx: -5.0, w: 0.08, long: 0.4 }, ...row(4, 1.05, { who: 'guest', dx: -6.6, w: 0.075, long: 0.4 })],
    hay: [{ who: 'ox', dx: 0, w: 0.8, long: 1.6 }, { who: 'hay', dx: -3.6, w: 2.4, long: 2 }],
    elephant: [{ who: 'keeper', dx: 0, w: 0.08, long: 0.4 }, { who: 'elephant', dx: -2.8, w: 4.5, long: 1.8 }],
    stone: [{ who: 'ox', dx: 0, w: 0.8, long: 1.6 }, { who: 'ox', dx: -2.5, w: 0.8, long: 1.6 }, { who: 'block', dx: -6.2, w: 5, long: 2 }]
  };
  TEAMS.all = (() => { const out = []; let x = 0; for (const k of ['geese', 'band', 'sheep', 'hay', 'elephant']) { for (const q of TEAMS[k]) out.push(Object.assign({}, q, { dx: q.dx + x })); x += Math.min(...TEAMS[k].map(q => q.dx)) - (k === 'hay' ? 3 : 2.4); } return out; })();

  // Each bridge: the gap, the height of the feet and the road over the water, who crosses, what may be changed, and how it starts.
  // can: top (height), at (lean), f (shoulders together), fl fr (shoulders one by one), t (thickness), end (blocks on soft ground), pier, holes
  const flat = (y, out) => [[-40, y], [40, y]], hump = (gap, side, mid) => { const g = gap / 2 + 1.2, p = [[-40, side], [-g - 3, side]]; for (let i = 0; i <= 12; i++) { const u = i / 12 * 2 - 1; p.push([u * (g + 3) * 0.999, side + (mid - side) * (0.5 + 0.5 * Math.cos(Math.PI * u))]); } p.push([40, side]); return p; };
  const LIST = [
    { say: {"start": "Every stone here is loose: no mortar, no glue. For now a wooden frame holds them up.", "done": "A goose and five goslings on loose stones. The red band is the way the weight takes: from stone to stone, down into the banks.", "cross": "They lean on each other. That is all that keeps them up."},
      id: 'geese', name: 'The goose bridge', gap: 4.6, foot: [0.7, 0.7], road: hump(4.6, 2.75, 3.25), team: 'geese', can: [], start: { top: 2.35, f: 0.45, tc: 0.34, tf: 0.4 }, goal: [99, 99] },
    { say: {"start": "The same kind of stones in another shape. Take the wood away and see.", "cross": "Nine sheep, a shepherd and a dog.", "done": "The red band stays inside the stone all the way, so it stands. That is the whole secret of arches.", "again": "Drag a shoulder until the red band stays inside the stone all the way."},
      id: 'sheep', name: 'The sheep bridge', gap: 6, foot: [0.7, 0.7], road: hump(6, 3.2, 3.9), team: 'sheep', can: ['f'], start: { top: 2.9, f: 1.45, tc: 0.3, tf: 0.36 }, goal: [19, 18], show: 'f' },
    { say: {"start": "This one would stand, but stone is dear and the miller is not rich. Make the arch thinner.", "cross": "A donkey, and a tonne and a half of flour.", "done": "The red band has a width: the harder the push, the more stone it needs.", "again": "Pull the rings: thickness at the top, thickness at the foot, height, shoulders."},
      id: 'mill', name: 'The mill bridge', gap: 7.4, foot: [0.8, 0.8], road: hump(7.4, 3.5, 4.1), team: 'donkey', can: ['top', 'f', 't'], start: { top: 2.8, f: 0.6, tc: 0.5, tf: 0.62 }, show: 'tc', goal: [15, 11.6] },
    { say: {"start": "One bank is higher than the other, so the best arch is crooked too. A hanging chain knows its shape.", "done": "They danced on it, and it is still there.", "cross": "A wedding. They want to dance on it.", "again": "Follow the chain, and keep the red band inside the stone."},
      id: 'hill', name: 'The crooked bridge', gap: 8, foot: [0.8, 3.0], road: [[-40, 3.4], [-6.5, 3.4], [-5, 3.55], [4.5, 5.6], [6, 5.8], [40, 5.8]], team: 'band', can: ['top', 'at', 'fl', 'fr', 't'], start: { top: 3.75, at: 0, fl: 1.0, fr: 0.9, tc: 0.34, tf: 0.42 }, chain: true, goal: [15, 12.8] },
    { say: {"start": "The boat needs room for its mast, so this arch must be high.", "cross": "Hay goes over first, then the boat goes under.", "done": "The hay went over and the boat went under."},
      id: 'boat', name: 'The boat bridge', gap: 9, foot: [0.8, 0.8], road: hump(9, 3.4, 5.4), team: 'hay', can: ['top', 'f', 't'], boat: { w: 2.4, h: 3.9 }, start: { top: 3.2, f: 0.5, tc: 0.4, tf: 0.5 }, chain: true, goal: [22, 18] },
    { say: {"start": "Soft ground. An arch pushes its feet apart, day and night, and here only two heavy blocks hold them.", "cross": "An ox and a cart of hay. The blocks are holding the feet.", "done": "The blocks were wide enough to stand up to the push.", "again": "A higher arch pushes less. A wider block holds more."},
      id: 'soft', name: 'The meadow bridge', gap: 8, foot: [1.2, 1.2], road: flat(3.7), team: 'hay', can: ['top', 'f', 't', 'end'], soft: { foot: 0.2 }, start: { top: 2.4, f: 0.35, tc: 0.36, tf: 0.42, end: 0.9 }, show: 'end', chain: true, goal: [52, 43] },
    { say: {"start": "Four and a half tonnes of elephant. Lead it over while the wood is still there, and watch the red band.", "cross": "Slowly now. The wood is gone.", "done": "The band bent toward the elephant with every step, and never left the stone."},
      id: 'elephant', name: 'The elephant bridge', gap: 11, foot: [0.9, 0.9], road: hump(11, 3.2, 4.5), team: 'elephant', can: ['top', 'f', 't'], start: { top: 3.8, f: 0.35, tc: 0.32, tf: 0.42 }, show: 'lead', chain: true, goal: [34, 29] },
    { say: {"start": "There is wood for one frame only. So the first arch has to stand alone, and it will push the pier over if it can.", "cross": "The hay leans on both arches, and the arches lean on each other.", "done": "With both arches in place their pushes meet in the pier and hold each other.", "again": "The first arch pushes the pier sideways, and nothing pushes back yet.", "half": "It stands alone, and the pier holds. Now the same wood goes under the second arch.", "second": "The second arch, on the same wood."},
      id: 'two', name: 'The two arches', gap: 14.6, foot: [1.0, 1.0], road: flat(4.2), team: 'hay', can: ['top', 'f', 't', 'pier'], pier: true, start: { top: 3.0, f: 0.4, tc: 0.4, tf: 0.45, pier: 1.0 }, show: 'pier', chain: true, goal: [42, 33] },
    { say: {"start": "The arch is cut already, all from one circle. But the rubble on its shoulders is so heavy that it presses the light top upward.", "done": "It got stronger by getting lighter. William Edwards found this out in Wales: his long arch at Pontypridd stood for six weeks, then the top was pushed up. He built it again with round holes, and that bridge has stood since 1756.", "cross": "Two oxen and five tonnes of stone."},
      id: 'holes', name: 'The long leap', gap: 24, foot: [1.2, 1.2], road: hump(24, 8.2, 8.6), team: 'stone', can: ['holes'], holes: true, bear: 150, start: { top: 7.2, f: 0.1, tc: 0.65, tf: 0.81, holes: 0 }, show: 'hole', chain: true, goal: [144, 141] },
    { say: {"start": "Three arches, a boat, and everybody wants to cross at once. You know all you need.", "cross": "Everybody at once.", "done": "Geese, band, sheep, hay and an elephant, on nothing but stones that lean on each other."},
      id: 'all', name: 'The town bridge', gap: 27, foot: [1.2, 1.2], road: hump(27, 4.4, 5.6), team: 'all', can: ['top', 'f', 't', 'pier'], three: true, boat: { w: 2.4, h: 3.9 }, start: { top: 4.2, f: 0.4, tc: 0.3, tf: 0.34, pier: 1.0 }, chain: true, goal: [118, 98] }
  ];

  // From the numbers a player can change to a whole bridge that Stone can weigh. stage 1: only the first arch of two stands yet.
  function make(q, p, stage) {
    const g = q.gap / 2, one = (l, r, more) => Object.assign({ l, r, at: (l[0] + r[0]) / 2, top: p.top, fl: p.fl === undefined ? p.f : p.fl, fr: p.fr === undefined ? p.f : p.fr, tc: p.tc, tf: p.tf }, more);
    const b = { road: q.road, arches: [], piers: [], ends: [null, null], holes: [], bear: q.bear, size: q.size || Math.max(0.42, q.gap / 26) };
    if (q.pier) {
      const w = p.pier / 2; b.arches.push(one([-g, q.foot[0]], [-w, q.foot[1]])); b.size = 0.45;
      if (stage === 1) b.ends[1] = { x: -w, w: p.pier, foot: -1, top: q.foot[1], pier: true }; else { b.arches.push(one([w, q.foot[0]], [g, q.foot[1]])); b.piers.push({ x: 0, w: p.pier, foot: -1, top: q.foot[0] }); }
    } else if (q.three) {
      const m = q.gap * 0.19, w = p.pier / 2, side = Math.min(p.top, S.along(q.road, -g * 0.7) - 0.55 - p.tc); b.size = 0.5;
      b.arches.push(one([-g, q.foot[0]], [-m - w, q.foot[1]], { top: side }), one([-m + w, q.foot[0]], [m - w, q.foot[1]]), one([m + w, q.foot[0]], [g, q.foot[1]], { top: side }));
      b.piers.push({ x: -m, w: p.pier, foot: -1, top: q.foot[0] }, { x: m, w: p.pier, foot: -1, top: q.foot[0] });
    } else b.arches.push(one([-g, q.foot[0]], [g, q.foot[1]], { at: p.at || 0 }));
    if (q.soft) { const e = s => ({ x: s * g, w: p.end, foot: q.soft.foot, top: q.foot[0] + 1.2, soft: true }); b.ends = [e(-1), e(1)]; }
    // Three round holes in each shoulder, the biggest near the bank, in the sizes of the old bridge at Pontypridd.
    if (q.holes && p.holes > 0.05) { const a = b.arches[0], line = S.under(a); for (const s of [-1, 1]) for (const [at, k] of HOLES) { const x = s * g * at, r = p.holes * k, low = S.along(line, x) + S.mix(a.tc, a.tf, 0.5) * 1.3; b.holes.push({ x, r, y: low + r + 0.24 }); } }
    return b;
  }
  const HOLES = [[0.80, 1], [0.615, 0.65], [0.48, 0.42]];
  const RANGE = { top: [1.6, 9.4], at: [-2.5, 2.5], f: [-1, 1.6], fl: [-1, 1.6], fr: [-1, 1.6], tc: [0.18, 1.6], tf: [0.18, 2], end: [0.4, 5], pier: [0.5, 4], holes: [0, 1.6] };
  // What is in the way: the stones come through the road, or the boat cannot pass.
  function trouble(q, p, b, laid) {
    for (let i = 0; i < laid.arches.length; i++) for (const j of laid.arches[i].joints) if (Math.abs(j.b[0]) < q.gap / 2 && j.b[1] > S.along(q.road, j.b[0]) - 0.1) return 'road';
    if (q.boat) { const a = b.arches[q.three ? 1 : 0], line = S.under(a); for (const s of [-1, 1]) if (S.along(line, a.at + s * q.boat.w / 2 * 0.45) < q.boat.h) return 'boat'; }
    if (q.holes) for (const o of b.holes) { if (o.y + o.r > S.along(q.road, o.x) - 0.3) return 'hole'; }
    return null;
  }
  const TROUBLE = { road: 'The stones come up through the road there. Make the arch lower or thinner.', boat: 'The mast would hit the stones. The arch must be higher there.', hole: 'The hole breaks through the road. Make it smaller.' };
  const WHY = { left: 'The push wanted to go straight on where the arch bends. It left the stone, and there was nothing more to lean on.', fuller: 'The push ran out over the shoulders. Pull the shoulders out toward it, or make them thicker.', flatter: 'The push took a shorter way, below the shoulders. Pull the shoulders in, or make them thicker.', crush: 'The push was too hard for so little stone. Make the arch thicker there, or higher: a high arch pushes less.', pier: 'The arch pushed the pier over. A wider pier, or a higher arch.', end: 'The arch pushed its feet apart. Wider blocks, or a higher arch, which pushes less.', holes: 'The heavy shoulders pressed the push out of the arch. Open the holes: less rubble there, less to press.', slip: 'The stones slid on each other. Give the arch a rounder shape.', under: 'It stood until they were on it.' };
  const LESS = 'Now with less stone. Three marks if hardly a stone is too many.', CHAIN = 'A chain with the same weights on it hangs in the shape of pure pull. Upside down it is the shape of pure push. Lay the stones along it.';
  const HOW = ['Stone can be pushed very hard, but it cannot be pulled: loose stones simply come apart. So a bridge of loose stones stands if the push can find a way through it, from stone to stone and down to the banks, without ever leaving the stone. If there is such a way, the stones find it by themselves.', 'The red band is that way. It is worked out from the real weights: 2.4 tonnes for a cubic metre of stone, 1.7 for rubble, and a bridge 2.4 metres wide. The band is as wide as the push is strong, a square metre for every sixty tonnes, which is about what careful builders allowed.', 'Left out: the rubble also props the arch from the sides, which makes real bridges stronger than these. And stone in a real bridge is never cut quite so true, which makes them weaker.'];
  const Works = { LIST, TEAMS, make, trouble, RANGE, TROUBLE, WHY, LESS, CHAIN, HOW };
  root.Works = Works; if (typeof module !== 'undefined') module.exports = Works;
})(typeof globalThis !== 'undefined' ? globalThis : this);
