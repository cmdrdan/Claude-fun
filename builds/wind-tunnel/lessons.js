// The ready shapes. Each one shows one surprising thing, first by looking and then by changing something.
// test.mjs runs both halves of every lesson and checks the words against the numbers.
(function () {
'use strict';
const S = typeof module !== 'undefined' ? require('./shapes.js') : window.SHAPES;
const n = (v) => String(Math.round(v)).replace('-', '\u2212');
const turnAll = (a) => (shapes) => shapes.map((s) => ({ turn: s.turn + a }));
const READY = S.READY;

const LIST = [
  {
    id: 'coin', name: 'Coin', make: READY.coin,
    one: "Behind a round coin the wind curls into whirlpools, on each side in turn. Each one tugs the coin, so its lift swings.",
    act: 'Add a thin line behind it', edit: (s) => { s[0].apply(['line', S.PEN, 0, 0, 0.32, 0]); s[0].settle(); },
    two: (a, b) => `Drag was ${n(a.drag)}, now ${n(b.drag)}. The line keeps the two sides of the wind apart, so they curl up further away from the coin. Adding something took drag away.`,
    holds: (a, b) => b.drag < a.drag * 0.88,
  },
  {
    id: 'teardrop', name: 'Teardrop', make: READY.teardrop,
    one: "Twice the lacquer of the coin, yet much less drag. The long tail lets the wind close up gently behind it.",
    act: 'Turn it point first', move: turnAll(Math.PI),
    two: (a, b) => `Blunt end first: ${n(a.drag)}. Point first: ${n(b.drag)}. An aeroplane must go blunt end first. At this small, slow scale it hardly matters.`,
    holds: (a, b) => a.drag < 80 && Math.abs(a.drag - b.drag) < 12,
  },
  {
    id: 'plate', name: 'Flat plate', make: READY.plate,
    one: "A thin plate facing the wind. It takes a third of the coin's lacquer, yet it has nearly five times the drag.",
    act: 'Turn it edge on', move: turnAll(Math.PI / 2),
    two: (a, b) => `Drag was ${n(a.drag)}. Edge on it is ${n(b.drag)}. What costs you is how far the wind must swerve, not how much of you there is.`,
    holds: (a, b) => a.drag > 440 && b.drag < a.drag / 8,
  },
  {
    id: 'wing', name: 'Wing', make: READY.wing,
    one: "Its curve and its small tilt bend the wind one way, so the wind pushes the wing the other way. That push is lift.",
    act: 'Tilt it a lot more', move: turnAll(0.45),
    two: (a, b) => `Lift rose from ${n(a.lift)} to ${n(b.lift)}, but drag from ${n(a.drag)} to ${n(b.drag)}. The wind has let go of the wing and curls up behind it. That is a stall.`,
    holds: (a, b) => a.lift > 1.7 * a.drag && b.lift / b.drag < 0.75 * a.lift / a.drag && b.drag > 3 * a.drag,
  },
  {
    id: 'pair', name: 'Two coins', make: READY.pair, each: true,
    one: "Look at the second coin. Its arrow points into the wind and its drag, shown below, is less than nothing. It is pulled forwards.",
    act: 'Move the second coin aside', move: (s) => [{}, { y: s[1].y + 0.24 }],
    two: (a, b) => `In the shelter the second coin had a drag of ${n(a.each[1].drag)}. Out in the wind it has ${n(b.each[1].drag)}. Racing cyclists ride in a line for the same reason.`,
    holds: (a, b) => a.each[1].drag < -5 && b.each[1].drag > 80,
  },
  {
    id: 'fish', name: 'Fish', make: READY.fish,
    one: "There is far more of the fish than of the coin, yet it has about half the drag. Its body closes the wind up behind it.",
    act: 'Turn it across the wind', move: turnAll(Math.PI / 2),
    two: (a, b) => `Drag was ${n(a.drag)}. Sideways it is ${n(b.drag)}. Fish resting in a stream face the water as it comes. This is one good reason.`,
    holds: (a, b) => a.drag < 68 && b.drag > 5 * a.drag,
  },
  {
    id: 'bead', name: 'Block and bead', make: () => READY.bead().slice(1),
    one: "The wind hits the flat face of the block and has to swerve hard.",
    act: 'Put a small bead in front', add: () => READY.bead().slice(0, 1),
    two: (a, b) => `The block alone: ${n(a.drag)}. Block and bead together: ${n(b.drag)}. The bead splits the wind early. Two things can have less drag than one.`,
    holds: (a, b) => b.drag < a.drag * 0.92,
  },
];

// The first few things worth knowing, one at a time.
const FIRST = {
  hello: 'This is wind, drawn in ink. Draw something in its way.',
  drag: '<b>Drag</b> is how hard the wind pushes your shape along. The coin you saw first has a drag of 100.',
  lift: '<b>Lift</b> is how hard the wind pushes your shape sideways. A minus sign means it pushes to the other side.',
  arrow: 'The arrow on the shape is drag and lift together. It shows which way the wind is really pushing, and how hard.',
  swirl: 'Where the wind lets go of the shape, the lines curl into whirlpools. Each one that leaves tugs the shape, so the lift swings.',
  fast: 'Where the lines crowd together the wind is hurrying. Where they spread apart it is slow.',
  end: 'Move, turn and stretch your shape while the wind blows, or see if you can beat a challenge.',
};
const ORDER = ['hello', 'drag', 'lift', 'arrow', 'swirl', 'fast', 'end'];

const api = { LIST, FIRST, ORDER };
if (typeof module !== 'undefined') module.exports = api;
if (typeof window !== 'undefined') window.LESSONS = api;
})();
