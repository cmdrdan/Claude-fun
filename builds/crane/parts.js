/* Parts: the words and the order of things */
(() => {
  'use strict';
  const FOLDS = [
    { say: 'Every crane begins with a square. Pull the far corner to the near one, the two others come along.', grab: [0, 1] },
    { say: 'Lift the top corner and lay it over to the far side. Its two edges move inwards by themselves.', grab: [0, -1] },
    { say: 'Turned over. The same with this side.', grab: [0, 1] },
    { say: 'Fold the two long edges to the middle line.', grab: 'edge' },
    { say: 'Turned over again. The same with this side.', grab: 'edge' },
    { say: 'Now there are two legs. Pull the right one up, inside between its own two layers. That is the neck.', grab: [1, 0] },
    { say: 'The left leg the same way. That is the tail.', grab: [-1, 0] },
    { say: 'Fold the tip of the neck down. Now it has a head.', grab: [1, 0] },
    { say: 'Stand it up and bring the wings down.', grab: [0, -1] },
    { say: 'Hold both wings and pull them gently apart, until the back opens.', grab: [0, -1] }];
  const PARTS = [
    { id: 'fold', title: 'Fold a crane', done: 'One square, ten moves, no cut and no glue.' },
    { id: 'back', title: 'Back to the square', say: 'Every crease is still in the paper. Unfold the crane and watch where its parts lie on the square.', done: 'Wings, neck and tail each take one corner. The middle of the square is the top of the back.' },
    { id: 'find', title: 'Where is the beak?', done: 'You can read a crease pattern. People who invent new figures often draw this first.' },
    { id: 'cross', title: 'A rule in every crossing', say: 'These are the creases of the crane, folded flat. Touch any point where creases meet.', done: 'It is the same at every crossing. Without this rule the crane would not lie flat.' },
    { id: 'flat', title: 'Will it lie flat?' },
    { id: 'many', title: 'A thousand cranes', say: 'Folded cranes are hung on strings, a thousand of them for a wish. Choose a paper and begin.' }];
  const QUIZ = [
    { ask: 'Touch the point of the square that becomes the tip of a wing.', name: 'the tip of a wing', at: [[0, 1], [0, -1]] },
    { ask: 'And which point becomes the top of the back?', name: 'the top of the back', at: [[0, 0]] },
    { ask: 'Now the hard one: which point becomes the tip of the beak? Look closely at the corners.', name: 'the tip of the beak', at: [[1, 0]] }];
  const ROLES = { wing: ['wing', '#2f7fb3'], neck: ['neck', '#e39a2d'], head: ['head', '#c5372c'], tail: ['tail', '#4f9a58'], body: ['body', '#a79bb8'] };
  /* four creases in a round paper: three stay, the marked one can be moved */
  const FLAT = [{ dirs: [20, 75, 125, 280], move: 2, from: 100, to: 185 }, { dirs: [75, 185, 230, 335], move: 3, from: 255, to: 345 }, { dirs: [10, 80, 150, 235], move: 1, from: 75, to: 130 }];
  const api = { FOLDS, PARTS, QUIZ, ROLES, FLAT }; if (typeof module !== 'undefined') module.exports = api; else globalThis.Parts = api;
})();
