/* Parts: the words of the page. One new idea in each part. */
(() => {
  'use strict';
  const PARTS = [
    { id: 'habits', title: 'Every bird for itself', say: 'These birds take no notice of each other. Nobody will lead them. Give each of them three small habits, and wait a moment.', done: 'Now they fly as flocks, and nobody leads them. No bird knows what shape they make together.' },
    { id: 'ride', title: 'Fly with one', say: 'Touch any bird to fly behind it. The lines lead to the birds it is watching.', done: 'It cannot see a cloud from in there. It watches seven neighbours and leans the way they lean.' },
    { id: 'count', title: 'How many should it watch?', say: 'Choose a number and send a falcon through the flock. Then count the pieces.', done: 'The first few neighbours help the most. In 2008 researchers in Rome measured real flocks: a starling watches six or seven.' },
    { id: 'falcon', title: 'Now you are the falcon', say: 'Lead the falcon with your finger or the mouse. Try to break the flock into six pieces.', done: 'Did you see the dark wave run ahead of you? Birds that never saw the falcon turned because their neighbours did.' },
    { id: 'sleep', title: 'Bedtime', say: 'All this flying ends in the reeds. Touch the flock to send a few birds down, and see who follows.', done: 'You sent only a few. The others went because a neighbour went. Going to bed is catching.' },
    { id: 'own', title: 'Your own sky', say: '', done: '' }];
  const FACTS = { few: 6, many: 7, year: 2008, broken: 6 };
  const api = { PARTS, FACTS }; if (typeof module !== 'undefined') module.exports = api; else globalThis.Parts = api;
})();
