/* Sheets: what is given, what has to be drawn, and which wall comes out of it. */
(() => {
  'use strict';
  const B = typeof module !== 'undefined' ? require('./board.js') : globalThis.Boards, { circle, line } = B, H = Math.sqrt(3) / 2, D = Math.SQRT1_2, O = [0, 0], rim = (i, n) => [Math.cos(i * 2 * Math.PI / n), Math.sin(i * 2 * Math.PI / n)], six = Array.from({ length: 6 }, (_, i) => rim(i, 6)), E = [1, 0], N = [0, 1], W = [-1, 0], S = [0, -1];
  /* steps: each has words and the lines it asks for, in an order in which they can be drawn */
  const SHEETS = [
    { id: 'petals', title: 'One opening, six steps', points: [O, E], drawn: [], view: 2.15, wall: ['petals'], k: 1, colours: [0, 1], steps: [
      { say: 'This compass has a needle and a pencil. Pull from the middle point to the point on the right.', need: [circle(O, 1)] },
      { say: 'The compass keeps its opening. Tap the right point to put the needle there.', need: [circle(six[0], 1)] },
      { say: 'The new circle crosses the first one twice. Tap those crossings, and go on round the first circle.', need: six.slice(1).map(p => circle(p, 1)) }],
      done: 'Six steps, and you are back exactly where you began. The opening of a compass always fits six times round its own circle.' },
    { id: 'sixes', title: 'Two triangles', points: [O, ...six], drawn: [circle(O, 1)], view: 1.45, wall: ['sixes'], k: 1, turn: Math.PI / 6, colours: [0, 2, 1], steps: [
      { say: 'Here are your six points. The ruler has no numbers. Pull from one point to the next but one, three times.', need: [line(six[0], six[2]), line(six[2], six[4]), line(six[4], six[0])] },
      { say: 'Now the other three.', need: [line(six[1], six[3]), line(six[3], six[5]), line(six[5], six[1])] }],
      done: 'A star with six points. Side by side, the stars leave gaps, and every gap has the same shape.' },
    { id: 'right', title: 'A right angle from nothing', points: [W, E], drawn: [line(W, E)], view: 2.5, wall: ['inside'], k: 1, colours: [3, 1, 0, 2], steps: [
      { say: 'Two points on a line. Set the needle on one and the pencil on the other, then the other way round.', tool: 'compass', need: [circle(W, 2), circle(E, 2)] },
      { say: 'Lay the ruler through both crossings.', tool: 'ruler', need: [line([0, 2 * H], [0, -2 * H])] },
      { say: 'That is a right angle, and the middle too. Set the needle on the middle and the pencil on one of the first two points.', tool: 'compass', need: [circle(O, 1)] },
      { say: 'Four points on the circle. Join them all round.', tool: 'ruler', need: [line(E, N), line(N, W), line(W, S), line(S, E)] }],
      done: 'A true square, and you have measured nothing. A smaller one fits inside it, turned half a corner, and so on for ever.' },
    { id: 'eight', title: 'Eight points', points: [O, E, N, W, S], drawn: [circle(O, 1), line(W, E), line(S, N), line(E, N), line(N, W), line(W, S), line(S, E)], view: 2.15, wall: ['cross'], k: 1, colours: [0, 1], steps: [
      { say: 'You need the points halfway between these four. Keep the opening of the circle and tap the right, the top and the left point.', tool: 'compass', need: [circle(E, 1), circle(N, 1), circle(W, 1)], open: 1 },
      { say: 'Two of the crossings lie outside the first circle. Lay the ruler from each of them through the middle.', tool: 'ruler', need: [line([1, 1], O), line([-1, 1], O)] },
      { say: 'Now there are four new points on the first circle. Join them to a second square.', tool: 'ruler', need: [line([D, D], [-D, D]), line([-D, D], [-D, -D]), line([-D, -D], [D, -D]), line([D, -D], [D, D])] }],
      done: 'Star and cross. In the 1260s the potters of Kashan in Persia made whole walls from these two shapes.' },
    { id: 'fit', title: 'What fits round a point?', say: 'A wall must not have holes. Choose how many sides a field has, and see whether its corners close up.', done: 'Only three, four and six fit alone. But look at eight: the hole it leaves is exactly a square. With twelve it is a triangle.' },
    { id: 'lines', title: 'Two lines from every side', say: 'Eight-sided fields and squares. From the middle of every side two lines go inwards until they meet others. Move the angle and watch.', done: 'One rule, and a new wall for every angle. E. H. Hankin described this way of working in 1925, after studying old walls in India.' },
    { id: 'own', title: 'Your own wall', say: 'Choose the fields and the angle. Touch a tile, then a glaze.', done: '' }];
  const GLAZES = [['Cobalt', '#1d4f9c'], ['White', '#eceade'], ['Turquoise', '#1f9a94'], ['Honey', '#dc9a2c'], ['Aubergine', '#2a2433'], ['Green', '#3f7f4a'], ['Red clay', '#a8412c'], ['Sky', '#7fb4c8']];
  /* how many regular fields with n sides fit round one point, and the angle that is left over */
  const fit = n => { const c = 180 - 360 / n, many = Math.floor(360 / c + 1e-9); return { corner: c, many, left: Math.round((360 - many * c) * 1e6) / 1e6 }; };
  const api = { SHEETS, GLAZES, fit }; if (typeof module !== 'undefined') module.exports = api; else globalThis.Sheets = api;
})();
