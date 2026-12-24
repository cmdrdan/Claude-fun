// The eight challenges: what is given, what is allowed, what is measured, and two worked answers to each.
// test.mjs runs every worked answer through the simulation and checks that it reaches its mark.
(function () {
'use strict';
const S = typeof module !== 'undefined' ? require('./shapes.js') : window.SHAPES;
const COINAREA = Math.PI * (S.COIN / 2) ** 2;
const lacquer = (shapes) => shapes.reduce((a, s) => a + (s.fixed ? 0 : s.area), 0) / COINAREA * 100;   // the coin takes 100

// helpers for the worked answers
const at = (s, more = {}) => { s.x = s.cx; s.y = s.cy; return Object.assign(s, more); };
const line = (...p) => at(new S.Shape([['line', S.PEN, ...p]]));
const ring = (x, y, a, b) => Array.from({ length: 48 }, (_, i) => [x + a * Math.cos(i * Math.PI / 24), y + b * Math.sin(i * Math.PI / 24)]).flat();
const oval = (...p) => at(new S.Shape([['poly', 0, ...ring(...p)]]));
const drop = (x, y, long, thick) => { const s = new S.Shape([['poly', 0.002, ...S.aerofoil(thick / long, 0, long)]], { x, y }); return s; };
// the outline of a teardrop, open at the back
const hollow = (x, y, long, thick, upto) => {
  const p = S.aerofoil(thick, 0, long), all = []; for (let i = 0; i < p.length; i += 2) if (p[i] <= upto * long) all.push([x + p[i], y + p[i + 1]]);
  const side = (s) => all.filter((q) => (q[1] - y) * s >= 0).sort((a, b) => a[0] - b[0]);
  return line(...side(-1).reverse().concat(side(1)).flat());
};
const BOARD = () => new S.Shape([['line', S.PEN, 0, -0.0865, 0, 0.0865]], { x: 0.45, y: 0.5, name: 'board', fixed: true });

const across = (shapes) => { let a = 9, b = -9; for (const s of shapes) { const r = s.bounds(); a = Math.min(a, r.y0); b = Math.max(b, r.y1); } return shapes.length ? (b - a) * 100 : 0; };

// Each rule returns null when it is kept, or a short plain sentence.
const atMost = (n) => (s) => (lacquer(s) > n * 1.02 ? `Too much lacquer: ${Math.round(lacquer(s))}, and ${n} is the most.` : null);
const atLeast = (n) => (s) => (lacquer(s) < n * 0.98 ? `Not enough lacquer yet: ${Math.round(lacquer(s))} of ${n}.` : null);
const clearOf = (pin) => (s) => (s.some((q) => q.away(pin.x, pin.y) < pin.clear) ? 'Keep your shape outside the ring round the pinwheel.' : null);

// Close to the fan the wind has no room to turn aside, and any shape there reads far too high. So keep off.
const OFF = 0.25;
const offFan = (s) => (s.some((q) => !q.fixed && q.bounds().x0 < OFF - 0.003) ? 'Too close to the fan, where the wind has no room to turn. Keep past the dotted line.' : null);

const PIN = { x: 0.85, y: 0.5, r: 0.035, clear: 0.09 };

const LIST = [
  {
    id: 'slip', name: 'Slip through', short: 'Carry a lot, with little drag', judge: 'Drag', less: true, pass: 80, hard: 52, ends: [150, 40],
    goal: 'Use at least 200 lacquer, twice as much as the coin. Get as little drag as you can.',
    hint: 'A round back leaves the wind a wide gap to fill, and it pulls. Try closing that gap with a long, thin tail.',
    least: 200, rules: [atLeast(200)], value: (r) => r.drag,
    answers: { pass: () => [oval(0.45, 0.5, 0.15, 0.068)], hard: () => [oval(0.6, 0.5, 0.33, 0.03)] },
  },
  {
    id: 'catch', name: 'Big catch', short: 'Get the most drag from a little lacquer', judge: 'Drag', less: false, pass: 400, hard: 660, ends: [0, 800],
    goal: 'Catch the wind like a sail. Use up to 45 lacquer. Get as much drag as you can.',
    hint: 'Stand a thin line straight across the wind. Then try the same line in other parts of the tunnel.',
    most: 45, rules: [atMost(45)], value: (r) => r.drag,
    answers: { pass: () => [line(0.42, 0.385, 0.42, 0.615)], hard: () => [line(0.27, 0.115, 0.27, 0.345)] },
  },
  {
    id: 'climb', name: 'Climb', short: 'Get the most sideways push', judge: 'Lift', less: false, pass: 110, hard: 400, ends: [0, 660],
    goal: 'Make the wind push your shape sideways. Use up to 60 lacquer. Get as much lift as you can, to either side.',
    hint: 'Tilt a thin line a little. Then bend it. Then see what happens close to the wall of the tunnel.',
    most: 60, rules: [atMost(60)], value: (r) => Math.abs(r.lift),
    answers: { pass: () => [line(0.3, 0.45, 0.55, 0.55)], hard: () => [line(0.33, 0.785, 0.414, 0.82, 0.514, 0.874, 0.584, 0.966)] },
  },
  {
    id: 'apart', name: 'Push apart', short: 'Make two shapes shove each other', judge: 'Push', less: false, pass: 90, hard: 320, ends: [0, 420], two: true,
    goal: 'Draw two shapes side by side that the wind pushes apart. Use up to 80 lacquer. The weaker push counts.',
    hint: 'Lift can point either way. Tilt each shape so that its own lift points away from the other shape.',
    most: 80, rules: [(s) => (s.length !== 2 ? (s.length < 2 ? 'This one needs two separate shapes.' : 'Two shapes only, please.') : null), atMost(80)],
    value: (r, s) => { const [a, b] = s[0].y < s[1].y ? [0, 1] : [1, 0]; return Math.min(r.each[a].lift, -r.each[b].lift); },
    answers: { pass: () => [line(0.35, 0.42, 0.55, 0.45), line(0.35, 0.58, 0.55, 0.55)], hard: () => [line(0.36, 0.354, 0.4425, 0.41, 0.525, 0.478), line(0.36, 0.646, 0.4425, 0.59, 0.525, 0.522)] },
  },
  {
    id: 'whirl', name: 'Wake the pinwheel', short: 'Speed the wind up', judge: 'Wind there', less: false, pass: 140, hard: 185, ends: [80, 240], pin: PIN,
    goal: 'Speed up the wind at the pinwheel. Open wind is 100. Use up to 80 lacquer, outside the ring.',
    hint: 'Wind has to hurry through a gap. Leave a gap in a wall, and put the pinwheel in it or just behind it.',
    most: 80, rules: [clearOf(PIN), atMost(80)], value: (r) => r.spot * 100,
    answers: { pass: () => [line(0.78, 0.22, 0.78, 0.36), line(0.78, 0.78, 0.78, 0.64)], hard: () => [line(0.8, 0.193, 0.74, 0.383), line(0.8, 0.807, 0.74, 0.617)] },
  },
  {
    id: 'calm', name: 'Hush the whirlpools', short: 'Shed as little as you can', judge: 'Lift swing', less: true, pass: 20, hard: 9, ends: [45, 0],
    goal: 'Be as wide as the coin, but with far weaker whirlpools. Use up to 190 lacquer. We measure how far the lift swings.',
    hint: 'Whirlpools form where the wind cannot follow the back of a shape. Make the back long and smooth. An open outline takes less lacquer than a filled shape.',
    most: 190, wide: 14, rules: [(s) => (across(s) < 13.7 ? `Too narrow: ${Math.round(across(s))} across, and the coin is 14.` : null), atMost(190)], value: (r) => r.swing,
    answers: { pass: () => [drop(0.47, 0.5, 0.275, 0.143)], hard: () => [hollow(0.27, 0.5, 0.5, 0.226, 0.72)] },
  },
  {
    id: 'board', name: 'Ease the board', short: 'Lower the drag by adding', judge: 'Total drag', less: true, pass: 250, hard: 140, ends: [450, 80], given: () => [BOARD()],
    goal: 'The board cannot move. Add up to 100 lacquer to make the drag of everything together as low as you can.',
    hint: 'Yes, adding can take drag away. Try a pointed nose in front of the board, or a long line behind it.',
    most: 100, rules: [(s) => (s.some((q) => !q.fixed) ? null : 'Add something of your own.'), atMost(100)], value: (r) => r.drag,
    answers: { pass: () => [line(0.506, 0.5, 0.856, 0.5)], hard: () => [line(0.27, 0.45, 0.27, 0.55), line(0.51, 0.5, 0.75, 0.5)] },
  },
  {
    id: 'rest', name: 'Rest the pinwheel', short: 'Make a truly quiet corner', judge: 'Wind there', less: true, pass: 40, hard: 18, ends: [110, 0], pin: PIN,
    goal: 'Shelter the pinwheel from the wind. Open wind is 100. Use up to 55 lacquer, outside the ring.',
    hint: 'A plain wall sheds whirlpools, and whirlpools are windy. Can you make a shelter that sheds none?',
    most: 55, rules: [clearOf(PIN), atMost(55)], value: (r) => r.spot * 100,
    answers: { pass: () => [line(0.55, 0.5, 0.74, 0.5)], hard: () => [line(0.743, 0.523, 0.643, 0.523, 0.608, 0.5, 0.643, 0.477, 0.743, 0.477)] },
  },
];
for (const c of LIST) c.all = (shapes) => { for (const r of [offFan, ...c.rules]) { const m = r(shapes); if (m) return m; } return null; };

const beats = (c, a, b) => (b === undefined || b === null ? true : c.less ? a < b : a > b);
const reaches = (c, v, mark) => (c.less ? v <= mark : v >= mark);

const api = { LIST, lacquer, across, beats, reaches, COINAREA, PIN, OFF };
if (typeof module !== 'undefined') module.exports = api;
if (typeof window !== 'undefined') window.CHALLENGES = api;
})();
