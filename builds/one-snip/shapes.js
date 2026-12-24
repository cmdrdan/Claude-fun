/* The shapes. The sheet is 8 by 8, with y going down.
   ink: what is printed, as outlines (one colour each). cut: the lines to snip; left out when they are just the outlines. best: the fewest folds we know. */
(function (root) {
'use strict';
const loop = ps => ps.map((p, i) => [p, ps[(i + 1) % ps.length]]), path = ps => ps.slice(1).map((p, i) => [ps[i], p]);
const ring = (n, R, r, c = [4, 4], turn = -Math.PI / 2) => Array.from({ length: 2 * n }, (_, i) => { const q = i % 2 ? r : R, a = turn + i * Math.PI / n; return [c[0] + q * Math.cos(a), c[1] + q * Math.sin(a)]; });
const box = (x, y, w, h = w) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const c36 = Math.cos(Math.PI / 5), c72 = Math.cos(2 * Math.PI / 5);
const gem = x => [[x, 2], [x + 1.2, 4], [x, 6], [x - 1.2, 4]];
const SETS = [
  { name: 'Start here', shapes: [
    { id: 'line', name: 'One line', best: 0, ink: [box(0, 4, 8, 4)], cut: [[[0, 4], [8, 4]]], say: 'Start beside the paper and drag right across it. That is a snip.' },
    { id: 'ribbon', name: 'Ribbon', best: 1, ink: [box(3, 0, 2, 8)], cut: [[[3, 0], [3, 8]], [[5, 0], [5, 8]]], say: 'Two lines, and only one snip. Drag a side of the paper over until one line lies on the other. Then snip along both at once.' },
    { id: 'tent', name: 'Tent', best: 1, ink: [[[1, 8], [4, 2], [7, 8]]], cut: path([[1, 8], [4, 2], [7, 8]]), say: 'A fold works like a mirror. Look for the place where one half of the shape is the mirror picture of the other.' },
    { id: 'corner', name: 'Corner', best: 1, ink: [box(0, 0, 5)], cut: path([[5, 0], [5, 5], [0, 5]]), say: 'Mirrors can stand at a slant.' },
    { id: 'envelope', name: 'Envelope flap', best: 1, ink: [[[0, 0], [8, 0], [4, 4]]], cut: path([[0, 0], [4, 4], [8, 0]]), say: 'You always get one snip, right through every layer.' }] },
  { name: 'Two folds', shapes: [
    { id: 'stripes', name: 'Stripes', best: 2, ink: [box(0, 0, 2, 8), box(4, 0, 2, 8)], cut: [2, 4, 6].map(x => [[x, 0], [x, 8]]), say: 'Three lines. Each fold can bring lines together, and then the folded paper can be folded again.' },
    { id: 'square', name: 'Window', best: 2, ink: [box(2, 2, 4)], say: 'Four lines. One good fold makes it two.' },
    { id: 'diamond', name: 'Diamond', best: 2, ink: [[[4, 1], [7, 4], [4, 7], [1, 4]]] },
    { id: 'kite', name: 'Kite', best: 2, ink: [[[4, 1], [6, 3], [4, 7], [2, 3]]], say: 'After the first fold, two lines are left that meet in a corner. To bring them together, fold through that corner.' },
    { id: 'house', name: 'House', best: 2, ink: [[[2, 8], [2, 4], [4, 2], [6, 4], [6, 8]]], cut: path([[2, 8], [2, 4], [4, 2], [6, 4], [6, 8]]) },
    { id: 'dart', name: 'Arrowhead', best: 2, ink: [[[4, 1], [7, 7], [4, 5], [1, 7]]] },
    { id: 'triangle', name: 'Triangle', best: 2, ink: [[[4, 1], [7, 6.2], [1, 6.2]]] },
    { id: 'hills', name: 'Two hills', best: 2, ink: [[[0, 6], [2, 3], [4, 6], [6, 3], [8, 6], [8, 8], [0, 8]]], cut: path([[0, 6], [2, 3], [4, 6], [6, 3], [8, 6]]) },
    { id: 'chevron', name: 'Stripe on a sleeve', best: 2, ink: [[[0, 3], [4, 0], [8, 3], [8, 6], [4, 3], [0, 6]]], cut: path([[0, 3], [4, 0], [8, 3]]).concat(path([[0, 6], [4, 3], [8, 6]])) },
    { id: 'plus', name: 'Four squares', best: 2, ink: [box(0, 0, 4), box(4, 4, 4)], cut: [[[0, 4], [8, 4]], [[4, 0], [4, 8]]], say: 'Only two lines this time, but one fold is not enough. The snip has to go through four squares.' }] },
  { name: 'Three folds', shapes: [
    { id: 'pentagon', name: 'Five sides', best: 3, ink: [ring(5, 3.3, 3.3 * c36).filter((_, i) => i % 2 === 0)] },
    { id: 'hexagon', name: 'Six sides', best: 3, ink: [ring(3, 3.2, 3.2)] },
    { id: 'octagon', name: 'Stop sign', best: 3, ink: [ring(4, 3.2, 3.2, [4, 4], Math.PI / 8)] },
    { id: 'star4', name: 'Compass star', best: 3, ink: [ring(4, 3.6, 1.5)], say: 'Eight lines. Every star has a mirror through each point, and all of them meet in the middle.' },
    { id: 'tie', name: 'Bow tie', best: 3, ink: [[[1, 2], [4, 3.5], [7, 2], [7, 6], [4, 4.5], [1, 6]]] },
    { id: 'eye', name: 'Eye', best: 3, ink: [[[1, 4], [4, 2], [7, 4], [4, 6]], [[2.5, 4], [4, 3], [5.5, 4], [4, 5]]] },
    { id: 'frame', name: 'Picture frame', best: 3, nest: true, ink: [box(1, 1, 6), box(2, 2, 4)], say: 'Two shapes, one inside the other, and still only one snip.' },
    { id: 'oblong', name: 'Letterbox', best: 3, ink: [box(1, 2.5, 6, 3)], say: 'This looks easier than the window, but it needs one fold more. The long sides and the short sides are not mirror pictures through the middle.' },
    { id: 'heart', name: 'Heart', best: 3, ink: [[[4, 7], [1, 4], [2.5, 2.5], [4, 4], [5.5, 2.5], [7, 4]]] },
    { id: 'crown', name: 'Crown', best: 3, ink: [[[1, 8], [.5, 2], [2.5, 5], [4, 2], [5.5, 5], [7.5, 2], [7, 8]]], cut: path([[1, 8], [.5, 2], [2.5, 5], [4, 2], [5.5, 5], [7.5, 2], [7, 8]]) },
    { id: 'diamonds', name: 'A pair of diamonds', best: 3, ink: [[[2, 2], [3, 4], [2, 6], [1, 4]], [[6, 2], [7, 4], [6, 6], [5, 4]]] },
    { id: 'ell', name: 'Letter L', best: 3, ink: [[[2, 2], [3, 2], [3, 5], [6, 5], [6, 6], [2, 6]]] },
    { id: 'skirt', name: 'Lampshade', best: 3, ink: [[[2.5, 2], [5.5, 2], [7, 6], [1, 6]]] }] },
  { name: 'Four and five', shapes: [
    { id: 'star5', name: 'Five-pointed star', best: 4, ink: [ring(5, 3.6, 3.6 * c72 / c36)], say: 'Ten sides, on five lines. Stage magicians used to do this one: Harry Houdini’s book of 1922 explains how.' },
    { id: 'star6', name: 'Six-pointed star', best: 4, ink: [ring(6, 3.5, 3.5 / Math.sqrt(3))] },
    { id: 'sheriff', name: 'Sharp star', best: 4, ink: [ring(6, 3.6, 1.5)] },
    { id: 'star8', name: 'Eight-pointed star', best: 4, ink: [ring(8, 3.6, 2.2)], say: 'Sixteen lines and four folds. No shape could do better: a fold can halve the number of lines, but never more than that.' },
    { id: 'ex', name: 'Letter X', best: 4, ink: [[[1, 2], [2, 1], [4, 3], [6, 1], [7, 2], [5, 4], [7, 6], [6, 7], [4, 5], [2, 7], [1, 6], [3, 4]]] },
    { id: 'cross', name: 'First-aid cross', best: 4, ink: [[[3, 1], [5, 1], [5, 3], [7, 3], [7, 5], [5, 5], [5, 7], [3, 7], [3, 5], [1, 5], [1, 3], [3, 3]]] },
    { id: 'panes', name: 'Four panes', best: 4, ink: [box(1, 1, 2), box(5, 1, 2), box(1, 5, 2), box(5, 5, 2)] },
    { id: 'fish', name: 'Fish', best: 4, ink: [[[.5, 4], [3.5, 2], [5.5, 3.5], [7.5, 2], [7.5, 6], [5.5, 4.5], [3.5, 6]]] },
    { id: 'crest', name: 'Three diamonds', best: 4, ink: [gem(1.6), gem(4), gem(6.4)], say: 'The oldest puzzle of this kind that we know of is Japanese. It is in a book of 1721, and it asks for a crest of three diamonds.' },
    { id: 'aitch', name: 'Letter H', best: 5, ink: [[[1, 1], [3, 1], [3, 3], [5, 3], [5, 1], [7, 1], [7, 7], [5, 7], [5, 5], [3, 5], [3, 7], [1, 7]]] }] }
];
const ALL = SETS.flatMap(s => s.shapes); ALL.forEach((s, i) => { s.n = i + 1; s.cut = s.cut || s.ink.flatMap(loop); });
const api = { SETS, ALL, SHEET: box(0, 0, 8) };
root.Shapes = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
