/* node test.mjs: checks every date, every number in the texts, the tables of the world and the paper animals */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url), T = require('./time.js'), W = require('./world.js'), P = require('./paper.js');
globalThis.Paper = P; const Plants = require('./plants.js'); globalThis.Puppets = require('./puppets.js'); const B = require('./puppets2.js');
let n = 0, bad = 0; const ok = (v, words) => { n++; if (!v) { bad++; console.log('NOT TRUE:', words); } }, near = (a, b, d, words) => ok(Math.abs(a - b) <= d, `${words}: ${a}, expected ${b}`);
const read = f => readFileSync(new URL(f, import.meta.url), 'utf8'), at = id => T.stop(id).at, step = id => Math.round(T.START - at(id));

/* time: one step is a million years, all units follow each other without a gap */
ok(T.START === 4567, 'the path has 4,567 steps'); ok(T.UNITS[0].from === T.START && T.UNITS.at(-1).to === 0, 'the units reach from the beginning to today');
T.UNITS.forEach((u, i) => { ok(u.from > u.to, `${u.name} runs forward`); if (i) ok(T.UNITS[i - 1].to === u.from, `${u.name} begins where the one before ends`); ok(/^#[0-9a-f]{6}$/.test(u.colour), `${u.name} has a colour`); const [paper, ink] = P.label(u.colour); ok(P.contrast(paper.startsWith('#') ? paper : paper.match(/\d+/g).map(Number), ink) >= 4.5, `the name ${u.name} can be read on its paper`); });
for (let ma = 0.5; ma < T.START; ma += 0.5) { const u = T.unit(ma); ok(ma <= u.from && ma > u.to, `${ma} lies in ${u.name}`); }
T.STOPS.forEach((s, i) => { if (i) ok(s.at < T.STOPS[i - 1].at, `${s.id} comes after ${T.STOPS[i - 1].id}`); ok(s.name.length < 40, `${s.id}: a short name`); const words = T.text(s); ok(!/[{}]|undefined|NaN/.test(words), `${s.id}: every number is filled in`); ok(words.length < 260, `${s.id}: a short text (${words.length})`); });
ok(new Set(T.STOPS.map(s => s.id)).size === T.STOPS.length, 'every stop has its own name'); T.LAST.forEach((l, i) => { if (i) ok(l.years < T.LAST[i - 1].years, `${l.id} comes later`); ok(!/[{}]|undefined|NaN/.test(T.text(l)), `${l.id}: every number is filled in`); });

/* the numbers in the texts, counted again here */
const has = (id, ...words) => { const t = T.text(T.stop(id) || T.LAST.find(l => l.id === id) || { text: `there is no ${id}` }); words.forEach(w => ok(t.includes(w), `${id} says "${w}": ${t}`)); };
has('rex', `${step('rex') - step('giants')} steps`, `only ${T.START - step('rex')}`); ok(step('rex') - step('giants') > T.START - step('rex'), 'Tyrannosaurus lived closer to us than to Stegosaurus');
has('ice', `${step('thaw') - step('ice')} steps`); has('thaw', T.count(T.START - 635)); has('land', T.count(step('land') - step('life'))); has('flower', `${step('flower') - step('land')} steps`); has('sail', `${step('dino') - step('sail')}`); has('milk', `${step('stone') - step('milk')}`); has('steam', T.count(step('coal')), 'water'); has('us', 'a face like ours'); has('hand', 'from a cave'); has('sex', 'hardly the first'); has('crater', T.count(step('stone'))); has('fire', T.count(step('fire'))); has('last', T.count(step('last')));

/* the day and the Moon: always slower, always further away */
let d0 = 0, m0 = 0; for (let ma = 4510; ma >= 0; ma -= 5) { const d = T.day(ma), m = T.moon(ma); ok(d >= d0 && m >= m0, `at ${ma} the day is not shorter and the Moon not closer than before`); d0 = d; m0 = m; } near(T.day(0), 24, 0, 'today lasts 24 hours'); near(T.day(3220), 13, 0.01, 'thirteen hours'); near(T.day(1400), 18.68, 0.01, '18 hours 41 minutes'); ok(1 / T.moon(4510) > 10, 'the first Moon looked more than ten times as wide'); near(T.moon(0), 1, 0, 'the Moon today');
ok(T.breath(3000) === 'no oxygen' && T.breath(1000) === 'too little oxygen' && T.breath(400) === 'you can breathe', 'the three kinds of air'); ok(T.helmet(431) && !T.helmet(429), 'the helmet comes off at the first fire');

/* the last step */
near(T.mm(1e6), 700, 1e-9, 'a step is 700 millimetres'); near(T.mm(80), 0.056, 1e-9, 'eighty years'); ok(T.mm(80) < 0.07, 'eighty years are thinner than a hair of 0.07 millimetres'); ok(T.mm(5300) < 4, 'all writing fits into four millimetres');
near(T.steps(T.truth(T.FLAGS.find(f => f.stop === 'us'))), T.START, 1, 'people like us belong to the last step'); T.FLAGS.forEach(f => ok(T.truth(f) < T.START && T.truth(f) > 0, `${f.stop}: a flag has a true place`));
let walk = 0; T.STOPS.forEach((s, i) => { if (i) { const l = T.leg(T.STOPS[i - 1].at - s.at); ok(l >= 1.5 && l < 20, `the way to ${s.id} takes ${l} seconds`); walk += l; } }); ok(walk < 300, `the whole walk takes less than five minutes without the stops: ${walk}`);

/* the world: every row of the tables is possible, and nothing stands in it before its time */
const EARLIEST = { gneiss: 4031, dial: 3220, rim: 2020, volcano: 4567, berg: 717, calamophyton: 393, charnia: 575, dickinsonia: 567, trilobite: 521, anomalocaris: 521, haikou: 521, orthocone: 490, eurypterid: 467, placoderm: 439, fish: 419, tiktaalik: 383, clawed: 356, arthropleura: 346, meganeura: 320, dimetrodon: 299, lystrosaurus: 255, eoraptor: 233.2, saurosuchus: 233.2, shrew: 230, brachiosaurus: 155, stegosaurus: 156, archaeopteryx: 152, ichthyosaur: 249, plesiosaur: 206, ammonite: 412, pterosaur: 222, trex: 69, triceratops: 69, mosasaur: 95, horse: 56, ambulocetus: 49, basilosaurus: 42, megalodon: 23.1, indrik: 34, ape: 7, mammoth: 5.1, sitter: 0.5, maker: 3.3, jelly: 520 };
const GONE = { trilobite: 251.9, stegosaurus: 143, brachiosaurus: 143, trex: 66, triceratops: 66, mosasaur: 66, ammonite: 65.9, pterosaur: 66, plesiosaur: 66, ichthyosaur: 90, dimetrodon: 270, arthropleura: 290, placoderm: 358, meganeura: 296, megalodon: 3.5, indrik: 22, basilosaurus: 33.9, anomalocaris: 485 };
B.make(); const drawn = new Set(['volcano', 'berg', 'calamophyton', ...Object.keys(B.DEF)]);
for (const l of W.LIFE) { ok(drawn.has(l.who), `${l.who} is cut out of paper`); ok(l.from >= l.at - (l.who === 'rim' ? 0.05 : 1e-9) && l.at >= l.to, `${l.who} at ${l.at} lies between ${l.from} and ${l.to}`); ok(l.size > 0 && l.p > 0 && l.p <= 1.3, `${l.who} has a size and a row`); if (l.who in EARLIEST) ok(l.at <= EARLIEST[l.who] * 1.001 + 0.05, `${l.who} at ${l.at}: known from ${EARLIEST[l.who]}`); else ok(false, `${l.who}: no first date in the test`); if (l.who in GONE) ok(l.at >= GONE[l.who] - 0.01, `${l.who} at ${l.at}: gone after ${GONE[l.who]}`); }
for (const f of [...W.FLORA, ...W.FLOOR]) { ok(!!Plants.PLANTS[f.k], `${f.k} can be cut`); ok(f.from > f.to && f.n > 0 && f.tall[0] <= f.tall[1], `${f.k}: a possible row`); }
ok(!W.FLORA.some(f => f.from > 475 && !['rock', 'volcano', 'crag', 'berg', 'cone', 'dune'].includes(f.k)), 'no plant stands on land before 475 million years ago'); for (let ma = 4567; ma > 4510.5; ma -= 1) ok(W.FIRES.every(f => f.from < 430.5), 'no fire before the first fire');
for (let ma = 4566; ma > 0; ma -= 1) { const g = W.gloom(ma); ok(g >= 0 && g < 0.75, `the gloom at ${ma}`); for (const t of [W.SKY, W.LAND, W.SEA, W.BED, W.STONE, W.LEAF, W.BARK, W.FLOWER]) for (const v of W.tone(t, ma, 1)) if (!(v >= 0 && v <= 255.5)) ok(false, `a colour at ${ma}`); }

/* the paper animals: every piece hangs on a piece that exists, and none hangs on itself */
for (const [name, def] of Object.entries(B.DEF)) { const ids = def.parts.map(p => p.id).filter(Boolean); ok(new Set(ids).size === ids.length, `${name}: every piece has its own name`); ok(def.size > 0, `${name} has a size`); for (const p of def.parts) { if (p.on) ok(ids.includes(p.on), `${name}: ${p.id} hangs on ${p.on}`); const q = P.parse(p.pts); ok(q.length > 2 && q.every(v => Number.isFinite(v[0]) && Number.isFinite(v[1])), `${name}: ${p.id} is a shape`); let o = p, k = 0; while (o && o.on && k < 40) { o = def.parts.find(r => r.id === o.on); k++; } ok(k < 40, `${name}: ${p.id} does not hang on itself`); } }

/* what lies ahead: the far rows never show what comes much later than the place where the walker stands */
globalThis.World = W; globalThis.Time = T; globalThis.Plants = Plants; require('./scene.js'); const { Stage, veil, VEILS } = globalThis.Scene;
VEILS.forEach((v, i) => ok(!i || v < VEILS[i - 1], `the veil ${v} comes after ${VEILS[i - 1]}`)); T.STOPS.forEach(s => ok(veil(s.at) < s.at, `${s.id}: the veil lies ahead of the stop`));
const far = id => { const v = veil(at(id)); return W.FLORA.filter(f => v <= f.from && v >= f.to && !['rock', 'volcano', 'berg', 'stump'].includes(f.k) && f.rows[0] < 0.8); }, kinds = id => far(id).map(f => f.k);
for (const id of ['fronds', 'animal', 'eyes', 'spine', 'land']) ok(!far(id).some(f => f.tall[1] > 0.1 && f.k !== 'moss'), `${id}: no plants on the hills, but ${kinds(id)}`); for (const id of ['dying1', 'fire']) ok(far(id).every(f => f.tall[1] < 1), `${id}: nothing higher than a knee, but ${kinds(id)}`);
ok(kinds('forest').includes('calamophyton') && far('forest').every(f => f.tall[1] <= 4), `forest: no tree higher than four metres, but ${kinds('forest')}`); ok(kinds('coal').includes('lepidodendron') && kinds('claws').includes('lepidodendron'), 'coal: the woods reach as far as you can see'); for (const id of ['giants', 'flower']) ok(!kinds(id).includes('blossom'), `${id}: no tree in flower yet`); ok(!kinds('giants').includes('herbs'), 'giants: no flowers yet');
for (const id of ['dying3', 'stone']) ok(!kinds(id).some(k => ['conifer', 'treefern', 'tree', 'blossom', 'araucaria'].includes(k)), `${id}: the woods ahead are dead, but ${kinds(id)}`); ok(kinds('horse').includes('palm'), 'horse: palm trees'); ok(kinds('south').includes('grass') && veil(at('south')) > 15, 'south: grass, and no white paper yet');

/* the animals: at their stop all of them are inside the picture, at every size of the page, and those on land beside the card */
for (const [w, h, left] of [[1440, 800, 438], [1024, 668, 438], [390, 762, 184], [360, 658, 170], [844, 320, 342]]) {
  const s = Object.create(Stage.prototype); Object.assign(s, { clear() {}, sky() {}, water() {}, c: {} }); s.size(w, h, 1, left);
  for (const l of s.life) { if (['volcano', 'berg', 'rim', 'calamophyton'].includes(l.who)) continue; const near = T.STOPS.filter(q => q.at <= l.from && q.at >= l.to).sort((a, b) => Math.abs(a.at - l.at) - Math.abs(b.at - l.at))[0]; if (!near || l.who === 'mammoth' && l.p < 0.5) continue; s.place(T.START - near.at); const x = s.x(T.START - l.at, l.p, T.START - near.at) + l.dx * s.pm * l.p, r = l.size * s.pm * l.p / 2; if (x + r < 0 || x - r > w) continue; ok(x - r >= -1 && x + r <= w + 1, `${l.who} (${near.id}) is whole at ${w} by ${h}: ${Math.round(x - r)} to ${Math.round(x + r)}`); if (!s.tall && l.sea === undefined && !l.floor && l.size * l.p * s.pm < w - left - 20) ok(x - r >= left - 1, `${l.who} (${near.id}) stands beside the card at ${w}: ${Math.round(x - r)}`); }
}

/* the page: all its scripts are its own, and the sources name every stop */
const page = read('index.html'); for (const m of page.matchAll(/<script src="([^"]+)"/g)) { ok(!m[1].includes('//'), `${m[1]} is our own`); ok(read(m[1]).length > 100, `${m[1]} is there`); } ok(/<meta name="claude:search" content="[^"]{80,600}">/.test(page), 'the page describes itself');
ok(T.STOPS.length === 42 && page.includes('Forty-two stops'), 'forty-two stops'); const src = read('SOURCES.md'); for (const s of T.STOPS) if (s.at > 5) ok(src.includes(T.count(s.at)) || src.includes(String(s.at)), `SOURCES.md has ${s.at} (${s.id})`);
console.log(bad ? `${bad} of ${n} checks are not true` : `All ${n} checks hold`); process.exit(bad ? 1 : 0);
