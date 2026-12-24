/* The letters to read, and what each flake has to say for itself. */
(function (root) {
'use strict';
const W = root.Weather || require('./weather.js'), POOL = root.SnowPool || require('./pool.js'), P = 'plate', B = 'ribs', S = 'star', O = 'paddle', T = 'twig', F = 'fern';
/* six bundles, each with one new difficulty */
const BUNDLES = [
  { name: 'First snow', about: 'Two layers of cloud, three kinds of weather.', pick: [P, F, S], letters: [[P, F], [F, P], [S, P], [S, F]] },
  { name: 'A deeper cloud', about: 'Three layers now, and one more kind of weather: ribs.', pick: [P, F, S, B], letters: [[P, S, F], [B, F, S], [F, S, B], [P, F, B], [S, F, P]] },
  { name: 'All the weather there is', about: 'Three layers and all six kinds of weather. Twig is thin and sparse, paddle is broad and slow.', pick: W.KEYS, letters: [[S, T, B], [O, T, S], [P, F, T], [T, F, B], [B, F, O]] },
  { name: 'A tall cloud', about: 'Four layers. The rings are thinner, so look closely.', pick: W.KEYS, letters: [[O, S, F, T], [F, S, T, B], [B, P, F, B], [T, B, S, B], [S, B, O, S]] },
  { name: 'Only the shadow', about: 'These flakes came down in front of a lamp. You see the outline, and nothing of what is inside it.', shade: true, pick: W.KEYS, letters: [[S, F, T], [P, S, T], [T, S, F], [O, S, T, F]] },
  { name: 'A long way down', about: 'Five layers. Work from the middle of the flake outwards.', pick: W.KEYS, letters: [[S, T, F, T, B], [P, S, O, F, B], [B, S, O, T, S], [S, P, F, B, S], [F, P, F, S, B]] },
];
const ALL = []; BUNDLES.forEach((b, i) => b.letters.forEach((l, j) => ALL.push({ bundle: i, at: j, n: ALL.length, layers: l, shade: !!b.shade, pick: b.pick })));
/* what the flake tells, by weather and by place in the journey */
const TELL = {
  plate: { first: ['I began in dry, quiet air and did not hurry. I made one clear pane with six sides.', 'High up it was dry and still. I grew flat and even, like a window.'], mid: ['Then the air went dry, and I stopped being clever and only filled in my edges.', 'After that came quiet air. I spread out flat and thought of nothing.'], last: ['Near the ground it was dry again, so I closed every arm with a pane of ice.', 'The last stretch was calm. I ended in six small windows.'] },
  ribs: { first: ['I began in thin, cold air. I grew flat, but every little change left a line in me.', 'At the top there was hardly any damp. I grew thin, and ribbed like sand.'], mid: ['Then I went through thin air, and it wrote its lines across me.', 'Then the damp gave out. I grew on in narrow ribs.'], last: ['Last came thin air, and I wrapped myself up in ribs.', 'By the end there was little left to grow on, and you can count it, line by line.'] },
  star: { first: ['I started fast and spiky, six points at once.', 'High up the air was rich. I was a star before I was anything else.'], mid: ['Then rich air came and I rushed forward on all six points.', 'Halfway I met good, damp air, and I bristled.'], last: ['I came down through rich air and arrived all points.', 'At the end I put out spikes, in case of a rough landing.'] },
  paddle: { first: ['I began with six broad arms, like a boat with too many oars.', 'At the top the air was damp but slow. I grew six oars.'], mid: ['Then my arms went broad, and I fell slowly for a while.', 'In the middle I grew wide. It was not elegant, but it was comfortable.'], last: ['I finished in broad blades and rowed the last of the way.', 'Near the ground my arms went broad, and I floated.'] },
  twig: { first: ['I began as almost nothing: six threads and a few knots.', 'At the top I had little to grow on, so I grew long and thin.'], mid: ['Then I grew thin, one careful twig at a time.', 'Halfway I turned into a small winter tree, six times over.'], last: ['I ended thin, and I am sorry about the tips. They are the first to melt.', 'The last air was lean, and gave me six bare twigs.'] },
  fern: { first: ['I began in very damp air and could not stop. Ferns, all of it.', 'High up it was nearly raining upwards. I started as six feathers.'], mid: ['Then I fell into damp air and put out feathers as fast as I could.', 'Then came the thick of the cloud, and I grew ferns.'], last: ['The last air was so damp that I arrived covered in feathers.', 'I ended in ferns. They took no time at all, and they are what everyone looks at.'] },
};
const tell = (layers, seed = 0) => { const out = [], used = {}; layers.forEach((k, i) => { const l = TELL[k][i === 0 ? 'first' : i === layers.length - 1 ? 'last' : 'mid'], again = i && layers[i - 1] === k; out.push(again ? 'And it went on like that for a good while longer.' : l[(seed + (used[k] = (used[k] || 0) + 1)) % l.length]); }); return out; };
/* new letters come from pool.js: journeys that were measured beforehand, so that every wrong guess gives a flake that looks different */
const chance = seed => { let a = (seed * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const SIGN = { p: P, r: B, s: S, o: O, t: T, f: F }, read = w => [...w].map(c => SIGN[c]);
const fresh = (seed, n, last) => { const l = POOL[n], i = Math.floor(chance(seed)() * l.length), w = read(l[i]); return last && last.join() === w.join() ? read(l[(i + 1) % l.length]) : w; };
/* the letter of a day: walks through the whole pool before any comes back */
const ofDay = (day, n) => { const l = POOL[n], step = [37, 31, 29, 23, 1].find(v => l.length % v); return read(l[(day * step) % l.length]); };
const api = { BUNDLES, ALL, tell, fresh, ofDay, chance, POOL }; root.Letters = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
