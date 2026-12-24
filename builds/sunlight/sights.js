/* Tables that are already laid, for the free table. dark: how far the eye has got used to the dark (higher shows fainter light). peak: how much light it takes to look white. */
(function (root) {
'use strict';
const D = Math.PI / 180;
/* two rows of four mirrors, 12 degrees apart, that together lie at a slant; each mirror is 18 long and touches the next, so that no light slips between them */
const WEDGE = [], [CX, CY, TILT] = [136, 66, 26 * D]; for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const r = 26.8 + k * 17.9, g = TILT + s * 6 * D; WEDGE.push({ kind: 'mirror', x: CX - r * Math.cos(g), y: CY - r * Math.sin(g), a: g + 90 * D }); }
const SIGHTS = [
  { id: 'rainbow', show: 'drop', name: 'A rainbow', dark: 700, crack: 'wide', y: 26, pieces: [{ kind: 'drop', x: 122, y: 30, a: 0 }], say: 'Most of the light goes on through the drop. A little is thrown back once from the far side, and comes out spread into colours, at no more than 42 degrees. A rainbow is millions of drops doing this.' },
  { id: 'gems', show: 'gem', name: 'Diamond and glass', dark: 220, peak: 10, crack: 'wide', y: 50, pieces: [{ kind: 'gem', x: 74, y: 36.8, a: 90 * D }, { kind: 'paste', x: 74, y: 63.2, a: 90 * D }], say: 'The same shape twice, one of diamond and one of glass. Can you tell which is which? Light finds it hard to get out of diamond. It is thrown about inside, and comes out as many thin, coloured lines. They are the sparkle.' },
  { id: 'telescope', show: 'lens', name: 'A telescope', dark: 80, crack: 'wide', y: 50, pieces: [{ kind: 'lens', x: 50, y: 50, a: 0 }, { kind: 'bead', x: 88, y: 50, a: 0 }], say: 'Wide light goes in, and narrow, brighter light comes out. Move the small lens to and fro until the light that comes out runs straight. That is what you do when you focus.' },
  { id: 'bowl', show: 'bowl', name: 'The curve in a cup', dark: 14, peak: 9, crack: 'full', y: 50, pieces: [{ kind: 'bowl', x: 112, y: 50, a: 0 }], say: 'You can see this in a cup on a sunny day. A round mirror does not bring the light to one point, but to a bright curve with a sharp tip. The curve is called a caustic, from the Greek word for burning.' },
  { id: 'back', show: 'mirror', name: 'There and back', dark: 90, crack: 'thin', y: 27, pieces: WEDGE, say: 'Two rows of mirrors that lean towards each other. The light bounces from side to side, a little more squarely each time, until it turns round and comes out again. It never gets to the end.' },
  { id: 'newton', show: 'prism', name: 'Apart and together', dark: 80, crack: 'thin', y: 63, a: -58 * D, pieces: [{ kind: 'prism', x: 22, y: 31, a: -28 * D }, { kind: 'lens', x: 84, y: 41, a: 11.5 * D }], say: 'The prism takes white light apart and the lens brings it back together. Slide a mirror into the colours before the lens, and look at what the others make when one is missing.' },
];
const api = { SIGHTS }; root.Sights = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
