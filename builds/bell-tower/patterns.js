/* The patterns ("methods", to ringers). Notation follows the Central Council of Church Bell Ringers' Framework for Method Ringing.
   head: the order after one block, as published in the Framework's table of leadhead codes; the test compares it with ours.
   bob, single: the step used instead of the last one when the conductor calls. */
(function (root) {
'use strict';
const O = root.Orders || require('./orders.js');
const LIST = [
  { id: 'hunt3', n: 3, name: 'Plain hunt', pn: '3.1', about: 'The simplest pattern there is. Every bell walks to the back, waits there for one order, and walks to the front again.' },
  { id: 'hunt4', n: 4, name: 'Plain hunt', pn: 'x14', about: 'Every bell walks to the back, waits there for one order, and walks to the front again. All the other patterns grow out of this one.' },
  { id: 'bob4', n: 4, name: 'Plain Bob', pn: '&x14x14,12', head: '1342', all: true, about: 'Plain hunt, but each time bell 1 comes back to the front, the others do one small shuffle. That is enough to reach all 24 orders of four bells.' },
  { id: 'hunt5', n: 5, name: 'Plain hunt', pn: '5.1', about: 'With an odd number of bells, one bell always has nobody to swap with, so somebody stays put in every step.' },
  { id: 'bob5', n: 5, name: 'Plain Bob', pn: '&5.1.5.1.5,125', head: '13524', bob: '145', single: '123', about: 'The first pattern most ringers learn. Bell 1 only ever hunts. The other four take turns at the shuffle.' },
  { id: 'grand5', n: 5, name: 'Grandsire', pn: '3.1.5.1.5.1.5.1.5.1', head: '12534', about: 'More than three hundred years old. Two bells do the plain hunting instead of one, and the shuffle happens at the start of the block instead of the end.' },
  { id: 'sted5', n: 5, name: 'Stedman', pn: '3.1.5.3.1.3.1.3.5.1.3.1', about: 'Named after Fabian Stedman, a printer, who wrote about ringing in the 1670s. The front three bells ring all six of their orders, then swap one bell with the pairs behind them. No bell hunts at all.' },
  { id: 'hunt6', n: 6, name: 'Plain hunt', pn: 'x16', about: 'Twelve orders and home. Follow any one line: it goes straight to the back and straight to the front.' },
  { id: 'bob6', n: 6, name: 'Plain Bob', pn: '&x16x16x16,12', head: '135264', bob: '14', single: '1234', about: 'Plain hunt with a shuffle every twelfth step. Rung with the right calls, it reaches all 720 orders of six bells. That takes about 25 minutes.' },
  { id: 'clem6', n: 6, name: 'St Clement’s', pn: '&x16x36x36,12', head: '142635', about: 'Bell 1 hunts, and nobody else gets far. The others are held in threes and dodge back and forth, back and forth.' },
  { id: 'kent6', n: 6, name: 'Kent Treble Bob', pn: '&34x34.16x12x16x12x16,16', head: '142635', about: 'Here even bell 1 dodges: two steps forward and one step back, all the way up and all the way down.' },
  { id: 'camb6', n: 6, name: 'Cambridge Surprise', pn: '&x36x14x12x36x14x56,12', head: '156342', about: 'A block is 24 orders long, and hardly anything in it is plain hunting. Ringers can spend a winter learning this line by heart.' },
  { id: 'lond6', n: 6, name: 'London Surprise', pn: '&36x36.14x12x36.14x14.36,12', head: '142635', about: 'One of the hardest six-bell patterns that people commonly ring. Much of it is rung on the wrong foot, against the natural beat.' },
  { id: 'hunt7', n: 7, name: 'Plain hunt', pn: '7.1', about: 'Seven bells changing, one always waiting.' },
  { id: 'grand7', n: 7, name: 'Grandsire', pn: '3.1.7.1.7.1.7.1.7.1.7.1.7.1', head: '1253746', about: 'Seven bells have 5,040 orders. Ringing all of them takes about three hours without a stop, and it is called a peal.' },
  { id: 'hunt8', n: 8, name: 'Plain hunt', pn: 'x18', about: 'Eight bells make a whole octave. All eight have 40,320 orders. In 1963, at Loughborough, eight people rang every one of them. It took nearly eighteen hours.' },
  { id: 'bob8', n: 8, name: 'Plain Bob', pn: '&x18x18x18x18,12', head: '13527486', about: 'The same idea as on four bells, with more room to walk about in.' },
  { id: 'camb8', n: 8, name: 'Cambridge Surprise', pn: '&x38x14x1258x36x14x58x16x78,12', head: '15738264', about: 'One of the eight patterns that ringers call the Standard Eight. Watch the lines weave: the bells are always doing different things, and they still never clash.' },
  { id: 'bris8', n: 8, name: 'Bristol Surprise', pn: '&x58x14.58x58.36.14x14.58x14x18,18', head: '14263857', about: 'Another of the Standard Eight. Whatever happens at the front also happens at the back: turn the whole pattern over and it is the same pattern.' }
];
for (const m of LIST) { m.steps = O.read(m.pn); m.course = null; }
/* Every true pattern of eight steps on four bells, with the name ringers gave it (Central Council of Church Bell Ringers, Plain Minimus table).
   The test tries all 65,536 blocks and finds these eleven and no others. */
const ELEVEN = [['Plain Bob', '&x14x14,12'], ['Reverse Bob', '&x14x34,14'], ['Double Bob', '&x14x34,12'], ['Canterbury', '&x14.12.34,14'], ['Reverse Canterbury', '&34.14x14,12'], ['Double Canterbury', '&34.14.12.34,12'], ['Single Court', '&34.14x14,14'], ['Reverse Court', '&x14.12.14,14'], ['Double Court', '&34.14.12.14,14'], ['St Nicholas', '&34.14x34,12'], ['Reverse St Nicholas', '&x14.12.34,12']];
/* A pattern is the same pattern wherever in its block you start. */
const turn = steps => { let best = null; for (let i = 0; i < steps.length; i++) { const t = steps.slice(i).concat(steps.slice(0, i)).join(' '); if (best === null || t < best) best = t; } return best; };
const byTurn = new Map(ELEVEN.map(([n, pn]) => [turn(O.read(pn)), n])), named = steps => byTurn.get(turn(steps)) || null;
/* Some well known five and six bell patterns, so the page can recognise one if you write it. Same source: Plain Doubles and Plain Minor tables. */
const FAMOUS = { 5: [['Plain Bob', '&5.1.5.1.5,125'], ['Grandsire', '3.1.5.1.5.1.5.1.5.1']], 6: [['Plain Bob', '&x16x16x16,12'], ['Single Oxford Bob', '&x14x16x16,12'], ['Single Court Bob', '&x14x16x16,16'], ['Hereward Bob', '&x14x36x16,12'], ['Double Court Bob', '&x14x36x16,16'], ['St Clement’s College Bob', '&x16x36x36,12'], ['Thelwall Bob', '&x14x36.12.56,12'], ['Lytham Bob', '&x14x36.12.56,16'], ['Wenlock Bob', '&x14x16x56,16'], ['Selkirk Bob', '&x14x16.34.56,16'], ['Ledbury Bob', '&x14x16x36,14']] };
const known = (n, steps) => { const t = turn(steps), f = (FAMOUS[n] || []).find(([, pn]) => turn(O.read(pn)) === t); return f ? f[0] : null; };
const api = { ELEVEN, FAMOUS, named, known, LIST, get: id => LIST.find(m => m.id === id), on: n => LIST.filter(m => m.n === n), course: m => m.course || (m.course = O.course(m.n, m.steps)) };
root.Patterns = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
