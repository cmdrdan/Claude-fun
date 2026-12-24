/* The knot bench: ten small puzzles. Every one carries its own answer, which
 * test.mjs plays through the same code the page uses. The page uses the answer
 * too, for "Show me".
 *
 *   lay    what is on the bench at the start: {knot, flip} is that knot's own
 *          picture with the crossings in `flip` changed; {shape} is the drawer's
 *          relaxed shape
 *   kind   swap   change crossings until `done(id)` is true, at most `limit`
 *          draw   draw something for which `done(id)` is true
 *          paint  colour every stretch by the rule, using more than one colour
 *          pull   drag the rope until nothing crosses
 *          pick   choose the right ones of three
 */
(function () {
  'use strict';
  const isA = (id, name) => id.status === 'named' && id.options[0].length === 1 && id.options[0][0].name === name;
  const list = [
    { key: 'one-swap', name: 'One swap', kind: 'swap', limit: 1, lay: { shape: '3_1' },
      ask: 'This is a trefoil, a real knot. Swap one crossing so that it falls open into a plain ring.',
      hint: 'Press where the rope passes over itself. Does it matter which crossing you choose?',
      won: 'Any of the three would have done.',
      done: (id) => id.status === 'ring', answer: [0] },
    { key: 'one-stroke', name: 'Tie a trefoil', kind: 'draw',
      ask: 'Draw a trefoil in one stroke. When it is on the bench you may swap crossings too.',
      hint: 'Go round twice in a rounded triangle, so that the line crosses itself three times, then come back to where you started.',
      won: 'That is a trefoil, tied by you.',
      done: (id) => isA(id, '3_1'), answer: { knot: '3_1' } },
    { key: 'paint', name: 'Paint by the rule', kind: 'paint', lay: { shape: '6_1' },
      ask: 'A stretch runs from one dive underneath to the next. Press each stretch to give it one of three colours. At every crossing the three that meet must be all alike or all different, and one colour all over does not count.',
      hint: 'Start with a stretch that goes over. Give the two pieces that end under it the other two colours. Most of the rest is then forced.',
      won: 'It can be done, so this rope is not a plain ring: a ring is a single stretch and can only have one colour.',
      answer: 'painting' },
    { key: 'pull-open', name: 'Pull it open', kind: 'pull', lay: { knot: '8_18', flip: [2, 3, 6, 7] }, best: 3,
      ask: 'This looks badly knotted. It is a plain ring. Drag the rope until it no longer crosses itself anywhere. No swapping.',
      hint: 'Look for a long piece that lies on top of everything it meets. Lift it right across to the outside and let go.',
      won: 'Open, with nothing cut or swapped.',
      answer: [[188, 11.7, -2.4], [187, 20, 1.8], [27, -9.9, 12.8]] },
    { key: 'which-ring', name: 'Which one is a ring?', kind: 'pick', pick: 1,
      ask: 'These three ropes lie along the same path. Only the crossings differ. One is a plain ring. Which?',
      hint: 'Follow the rope in each. Look for a piece that stays on top, or stays underneath, for a long way: it can be moved clear.',
      won: 'The other two are a figure-eight knot and a trefoil.',
      cards: [{ knot: '8_18', flip: [1, 2, 3, 5] }, { knot: '8_18', flip: [1, 2, 3, 4] }, { knot: '8_18', flip: [0, 1, 3, 4] }],
      done: (ids) => ids.length === 1 && ids[0].status === 'ring', answer: [2] },
    { key: 'no-three', name: 'Beyond three colours', kind: 'draw',
      ask: 'The trefoil can be painted in three colours, and that proves it is a knot. Tie one that cannot be painted that way and yet is not a plain ring.',
      hint: 'The next simplest knot will do. Draw a rope that crosses itself four times, over, under, over, under.',
      won: 'It is knotted, and three colours cannot show it. That is why other tests are needed.',
      done: (id) => id.status !== 'ring' && id.status !== 'unknown' && id.status !== 'toobig' && id.det % 3 !== 0, answer: { knot: '4_1' } },
    { key: 'two-alike', name: 'Two of a kind', kind: 'pick', pick: 2,
      ask: 'Two of these three are the same knot. Which two?',
      hint: 'Imagine lifting any piece that lies on top of everything it meets. Two of them come down to four crossings, the third to five.',
      won: 'Both are the figure-eight knot in disguise. The third is a three-twist knot.',
      cards: [{ knot: '7_7', flip: [0, 1, 4] }, { knot: '7_7', flip: [1, 3] }, { knot: '7_7', flip: [1, 2, 6] }],
      done: (ids, same) => ids.length === 2 && same(ids[0], ids[1]), answer: [0, 2] },
    { key: 'two-swaps', name: 'Two swaps, no fewer', kind: 'swap', limit: 2, lay: { shape: '5_1' },
      ask: 'One swap is not enough to undo this one. Do it in exactly two.',
      hint: 'After the first swap, look for two neighbouring crossings that now slide apart. What is left is a trefoil.',
      won: 'This knot, the cinquefoil, needs two. That no single swap in any drawing of it will do was proved with harder tools than the ones here.',
      done: (id) => id.status === 'ring', answer: [0, 1] },
    { key: 'mirror', name: 'Into the mirror', kind: 'swap', limit: 3, lay: { shape: '3_1' },
      ask: 'A trefoil and its mirror image are different knots. Turn this right-handed trefoil into a left-handed one.',
      hint: 'In a mirror laid flat on the bench, every strand on top would be underneath.',
      won: 'Swapping every crossing always gives the mirror image. For the trefoil that is a different knot; for the figure-eight knot it is the same one again.',
      done: (id) => isA(id, '3_1') && id.options[0][0].hand < 0, answer: [0, 1, 2] },
    { key: 'two-knots', name: 'Two knots, one rope', kind: 'draw',
      ask: 'Tie two knots on the same rope, one after the other. Any two will do.',
      hint: 'Draw a pretzel shape with three crossings, and before closing the loop, draw another one beside it.',
      won: 'Two knots on one rope never cancel each other out. That has been proved: a knot has no opposite.',
      done: (id) => id.status === 'named' && id.options[0].length > 1, answer: { sum: ['3_1', '3_1'] } }
  ];
  /* What a puzzle puts on the bench: a rope. */
  function pictureOf(o, Core, Data) { // the diagram for {knot, flip}
    let d = Core.fromPD(Data.knots.find((k) => k.name === o.knot).pd);
    for (const c of o.flip || []) d = Core.swapCrossing(d, c);
    return d;
  }
  function ropeOf(o, Core, Ropes, Data) {
    if (o.shape) return new Ropes.Rope(Data.shape(o.shape), Ropes.radiusFor(+o.shape.split('_')[0]));
    const g = Ropes.drawDiagram(pictureOf(o, Core, Data)), rope = Ropes.ropeFrom(g, g.top);
    for (let i = 0; i < 60; i++) rope.handle(null, 0);
    return rope;
  }
  /* One pull played back: take hold of point i, lift it, carry it by (x, y) and
   * let go. Call with m = 0, 1, 2 ... until it returns false. */
  const PULL = 100;
  function playPull(rope, pull, m, memory) {
    if (m === 0) { rope.steps = 0; rope.old = null; rope.V = null; memory.p = rope.points()[pull[0]]; }
    const p = memory.p, u = Math.min(1, (m + 1) / 45);
    rope.handle(m < 70 ? { i: pull[0], x: p[0] + pull[1] * u, y: p[1] + pull[2] * u, z: p[2] + 4.5 * rope.r * Math.min(1, (m + 1) / 12) } : null, 0);
    return m + 1 < PULL;
  }
  // The rope on the bench when the page opens: a trefoil that does not look like one yet.
  const opening = { knot: '6_2', flip: [0, 4] };
  /* Loops for "Draw one for me": a few waves laid on top of each other. These numbers
   * start loops with five to eight crossings, each a finger's width from the next. */
  const loops = [137, 391, 841, 945, 947, 948, 1034, 1201, 1255, 1288, 1367, 1389, 1635, 1883, 2284, 2347, 2603, 2620, 2719, 2824, 2833, 2838, 2871, 2945, 3024, 3106, 3628, 3970, 4256, 4492, 4813, 4931, 5164, 5165, 5348, 5908, 6040, 6152, 6520, 7011, 7293, 7575, 8299, 8851, 9872, 10217, 10993, 11115, 11544, 11606, 11999, 12057, 12326, 12361, 12456, 12673, 13011, 13345, 18258, 19282, 19504, 21714, 24150, 26041, 29324, 30431, 30923, 31919, 33263, 34729, 37430, 40751, 54589];
  function loop(K, seed, turn, flip) {
    const r = K.rng(seed), wild = 3 + Math.floor(r() * 3), a = [], o = [], c = Math.cos(turn || 0), s = Math.sin(turn || 0);
    for (let k = 1; k <= wild; k++) a.push([k, ...[0, 0, 0, 0].map(() => (r() - 0.5) / Math.pow(k, 0.55))]);
    for (let i = 0; i < 260; i++) { const t = 2 * Math.PI * i / 260; let x = 0, y = 0; for (const [k, p, q, u, v] of a) { x += p * Math.cos(k * t) + q * Math.sin(k * t); y += u * Math.cos(k * t) + v * Math.sin(k * t); } if (flip) x = -x; o.push([x * c - y * s, x * s + y * c]); }
    return o;
  }
  const api = { list, opening, isA, pictureOf, ropeOf, playPull, loops, loop };
  if (typeof window !== 'undefined') window.KnotPuzzles = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
