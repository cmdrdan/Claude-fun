/* Time: what happened when, and what the world was like. One step is a million years. Everything the page says about dates comes from here; where each date comes from is in SOURCES.md. */
(() => {
  'use strict';
  const START = 4567, STRIDE = 0.7; // million years; metres in one step
  /* the units of the official chart (International Commission on Stratigraphy, version 2024/12) in the chart's own colours */
  const UNITS = [['Hadean', 4567, '#ae027e'], ['Archean', 4031, '#f0047f'], ['Paleoproterozoic', 2500, '#f74370'], ['Mesoproterozoic', 1600, '#fdb462'], ['Neoproterozoic', 1000, '#feb342'], ['Cambrian', 538.8, '#7fa056'], ['Ordovician', 486.85, '#009270'], ['Silurian', 443.1, '#b3e1b6'], ['Devonian', 419.62, '#cb8c37'], ['Carboniferous', 358.86, '#67a599'], ['Permian', 298.9, '#f04028'], ['Triassic', 251.902, '#812b92'], ['Jurassic', 201.4, '#34b2c9'], ['Cretaceous', 143.1, '#7fc64e'], ['Paleogene', 66, '#fd9a52'], ['Neogene', 23.04, '#ffe619'], ['Quaternary', 2.58, '#f9f97f']]
    .map(([name, from, colour], i, a) => ({ name, from, to: i + 1 < a.length ? a[i + 1][1] : 0, colour }));
  const unit = ma => UNITS.find(u => ma <= u.from && ma > u.to) || UNITS[UNITS.length - 1];
  /* read a value between known points: [million years ago, value], oldest first */
  const between = (table, ma) => { if (ma >= table[0][0]) return table[0][1]; for (let i = 1; i < table.length; i++) if (ma >= table[i][0]) { const [a, x] = table[i - 1], [b, y] = table[i], f = (a - ma) / (a - b); return x + (y - x) * f; } return table[table.length - 1][1]; };
  /* the length of the day in hours, read from old tides, corals and shells; the first point is a guess of the models */
  const DAY = [[4510, 6], [3220, 13], [2460, 16.9], [1400, 18.68], [620, 21.9], [70, 23.5], [0, 24]], day = ma => between(DAY, ma);
  /* how far away the Moon was, against today */
  const MOON = [[4510, 0.066], [4450, 0.133], [3220, 0.7], [2460, 0.837], [1400, 0.887], [0, 1]], moon = ma => between(MOON, ma);
  /* what a person would find in the air. fire: from here on there are traces of wildfire, and fire needs at least 16 percent of oxygen */
  const FIRE = 430, AIR = 2400, breath = ma => (ma > AIR ? 'no oxygen' : ma > FIRE ? 'too little oxygen' : 'you can breathe'), helmet = ma => ma > FIRE;

  /* the stops. at: million years ago. Numbers in the text are worked out, not typed: {since:life} steps since that stop, {to:dino} steps until it, {step:coal} its step, {step:635} the step of that time, {day} the length of the day */
  const STOPS = [
    { id: 'dust', at: 4567, name: 'Dust turns to stone', text: 'This is where the path begins. Around the young Sun, the first grains of dust melt together into pebbles. From them the Earth grows. For now it is hot, soft and bare.' },
    { id: 'moon', at: 4510, name: 'The Moon', text: 'A world as big as Mars runs into the young Earth. From the wreck grows the Moon. It hangs so close that it looks more than ten times as wide as today, and it slowly moves away. It still does.' },
    { id: 'crystal', at: 4374, name: 'The oldest thing we can hold', lens: 'crystal', text: 'A crystal of zircon from Australia, less than half a millimetre long. It is the oldest piece of the Earth that anybody has found. What is in it tells of water: perhaps there was already a sea.' },
    { id: 'rock', at: 4031, name: 'The oldest rock', text: 'In the north of Canada you can stand on a rock that is as old as this. A second place in Canada may be older still, but the experts have not agreed on that.' },
    { id: 'life', at: 3430, name: 'The first life', lens: 'slime', text: 'Low humps on the bottom of a warm, shallow sea, built layer by layer by slime. The slime is alive. There are older traces, but these are the oldest that nearly everybody accepts.' },
    { id: 'tide', at: 3220, name: 'A day of thirteen hours', text: 'Old layers of sand in South Africa still show the tides of this time. Counted out, they say that the Earth turned nearly twice as fast. The close Moon has been slowing it down ever since.' },
    { id: 'green', at: 2900, name: 'A green sea', text: 'The water is full of iron from deep springs. Some researchers have worked out that this made the sea look green, not blue. Slime is still everything that lives.' },
    { id: 'iron', at: 2500, name: 'It rains iron', text: 'Some of the slime now lives on sunlight and gives off oxygen. In the sea, the oxygen turns the iron to rust, and the rust sinks. Most of the iron in our bridges and spoons comes from layers like these.' },
    { id: 'air', at: 2400, name: 'Oxygen in the air', text: 'At last the oxygen gets out into the air. It is only a trace, but the land begins to rust. To many of the living things of this time, the new gas must have been poison.' },
    { id: 'crater', at: 2020, name: 'The biggest crater', text: 'In South Africa lies what is left of the largest crater we know. The stone that made it was 20 to 25 kilometres wide, about twice as wide as the one that falls at step {step:stone}.' },
    { id: 'cell', at: 1640, name: 'A room of its own', lens: 'cell', text: 'Until now every living thing was a tiny bag with everything loose inside. Now there are cells that keep their plans in a room of their own. You are made of cells like that.' },
    { id: 'boring', at: 1400, name: 'Nothing new', text: 'Researchers call this stretch “the boring billion”. For a thousand steps, hardly anything changes. A day lasts {day}. Enjoy the quiet.' },
    { id: 'sex', at: 1047, name: 'Two parents', lens: 'alga', text: 'A red alga, thin as a hair, growing in tidal water. It is the oldest living thing known that had two parents. It was hardly the first, but the others left nothing that we can read.' },
    { id: 'ice', at: 717, name: 'The Earth freezes over', text: 'Ice comes from the poles and does not stop. In the end it lies on the seas even at the equator. Somewhere under it, life holds on. The ice stays for {to:thaw} steps.' },
    { id: 'thaw', at: 661, name: 'The ice breaks', text: 'Volcanoes have filled the air with so much gas that the ice melts at last. A second, shorter freeze follows soon and ends at step {step:635}.' },
    { id: 'fronds', at: 574, name: 'A garden on the sea floor', text: 'After nearly 4,000 steps, life gets big. These stand on the sea floor like feathers, some of them taller than you. They have no mouth, no eyes and no legs, and nobody is quite sure what they were.' },
    { id: 'animal', at: 558, name: 'The oldest animal we know', text: 'Flat, ribbed and soft like a bath mat, some more than a metre long. In one of these fossils there were still traces of a fat that animals make. So most researchers count it as an animal, although it has no head.' },
    { id: 'eyes', at: 521, name: 'Eyes', lens: 'trilobite', text: 'Within a few steps, the sea fills with animals: with shells, with legs, with teeth. The trilobites have eyes. For the first time, somebody looks back at you.' },
    { id: 'spine', at: 518, name: 'The oldest fish we know', lens: 'fish', text: 'A fish as long as a finger joint, without jaws. Along its back runs a stiff rod. From something like this come all fish, frogs, birds and you. The hunter in the water below is almost a metre long and has no bones at all.' },
    { id: 'land', at: 470, name: 'Green on land', lens: 'spores', text: 'For {since:life} steps after the first life, the land stayed bare. Now something like moss grows on wet ground. We know it only by its spores.' },
    { id: 'dying1', at: 443, name: 'The first great dying', text: 'Ice comes, the sea sinks, and then the ice melts again. In the sea, most kinds of animals die out. It happens five times on this path that life nearly fails like that.' },
    { id: 'fire', at: 430, name: 'The first fire', text: 'The oldest charcoal. Fire needs plants that burn, and air with at least 16 percent of oxygen. So now you can take off your helmet. For {since:dust} steps, the air would have killed you.' },
    { id: 'forest', at: 390, name: 'The first forest', text: 'Trees, two to four metres high, without leaves, on what is now the coast of England. Their roots hold the ground, and the rivers get banks.' },
    { id: 'wrist', at: 375, name: 'A fish with wrists', text: 'It has gills and scales, but also a neck and strong fins with a wrist. It can push itself up in shallow water. Older marks in a rock in Poland may be footprints. Not everybody thinks so.' },
    { id: 'claws', at: 355, name: 'Claws', lens: 'print', text: 'Small footprints with claws in the mud of Australia. Whoever made them no longer needed the water: animals of this family lay eggs with a sea of their own inside.' },
    { id: 'milli', at: 326, name: 'Longer than your bed', text: 'A relative of the millipedes, more than two metres long. It is probably harmless. It is the largest animal of its kind that ever lived on land.' },
    { id: 'coal', at: 305, name: 'The coal forest', text: 'Hot, wet woods as far as you can see. The trees fall into the swamp and do not rot. We dig them up today and burn them. Hunters like dragonflies, 65 centimetres from wing to wing, fly between the trunks.' },
    { id: 'sail', at: 290, name: 'Not a dinosaur', text: 'It looks like one, but the first dinosaur is still {to:dino} steps away. This animal with the sail is closer to you than to them: it stands near the root of the branch that leads to the mammals.' },
    { id: 'dying3', at: 251.9, name: 'The worst of all', text: 'In Siberia the ground tears open, and lava runs out for hundreds of thousands of years. The gases heat the air and sour the sea. About four of five kinds of animals in the sea disappear for ever.' },
    { id: 'dino', at: 231, name: 'The first dinosaurs', text: 'Small, quick and on two legs. Nobody would bet on them: other reptiles are bigger and stronger. All the land lies together in one single continent.' },
    { id: 'milk', at: 225, name: 'Small and hairy', lens: 'shrew', text: 'About as long as your hand, and hunting insects at night. Some researchers call it the first mammal, others only a close relative. Most mammals stay small for the next {to:stone} steps.' },
    { id: 'dying4', at: 201.4, name: 'Room for the dinosaurs', text: 'The continent begins to tear, and lava comes up where the Atlantic will be. Once more, a great dying. The dinosaurs get through it, and now the land is theirs.' },
    { id: 'giants', at: 152, name: 'The giants', text: 'Nearly as long as two buses, with a head as high as the third floor. At its feet stands a Stegosaurus. And between the trees flies something new: a small dinosaur with feathers that carry it.' },
    { id: 'flower', at: 130, name: 'The first flowers', lens: 'flower', text: 'Small and easy to miss. For {since:land} steps, the land was green without a single flower. Now there are more and more of them, and soon there are bees.' },
    { id: 'rex', at: 67, name: 'Tyrannosaurus', text: 'From the Stegosaurus to this one, you walked {since:giants} steps. From here to today are only {left}. A Tyrannosaurus is closer to you than to a Stegosaurus.' },
    { id: 'stone', at: 66, name: 'One bad day', text: 'A stone ten to fifteen kilometres wide falls into the sea off Mexico. Dust hides the Sun. Three of four kinds of plants and animals die out, and with them every dinosaur that is not a bird.' },
    { id: 'horse', at: 55, name: 'A horse as big as a dog', text: 'It is hot, and there are palm trees near the poles. The mammals come out of the dark and grow. This one has toes, not hooves, and eats leaves.' },
    { id: 'whale', at: 48, name: 'A whale with legs', text: 'It walks like a sea lion and hunts like a crocodile. Its grandchildren will never leave the water again. Seven steps on, there are whales longer than a bus.' },
    { id: 'south', at: 34, name: 'Ice in the south', text: 'The Earth cools down. In a few hundred thousand years, Antarctica disappears under ice. It has been there ever since. On other continents, grass begins to replace the woods.' },
    { id: 'prints', at: 3.66, name: 'Two feet', text: 'Three people-like beings walk through wet ash in Tanzania. The ash turns to stone and keeps their footprints. They walk upright, as you do. Their brains are as small as a chimpanzee’s.' },
    { id: 'mammoth', at: 2.58, name: 'The ice ages', text: 'Again and again, ice grows from the north and goes back. In between live mammoths and people who know how to break a stone so that it cuts. You have two and a half steps left.' },
    { id: 'last', at: 1, name: 'The last step', text: 'Stand still. You have walked {step:last} steps. Everything that people like us ever did fits into the one in front of your feet. Have a closer look at the ground.' },
  ];
  /* the last step, laid out on the ground. years ago */
  const LAST = [
    { id: 'hearth', years: 1e6, name: 'People use fire', text: 'Ash and burnt bones deep in a cave in South Africa.' },
    { id: 'us', years: 315000, name: 'People like us', text: 'The oldest skulls with a face like ours come from Morocco. Behind the face, the skull was still longer than ours.' },
    { id: 'hand', years: 67800, name: 'A hand on a wall', text: 'Somebody on an island in Indonesia puts a hand on the rock and blows paint around it. It is the oldest picture we know from a cave.' },
    { id: 'grain', years: 11700, name: 'The first fields', text: 'The last ice age ends, and people begin to sow.' },
    { id: 'word', years: 5300, name: 'The first writing', text: 'Everything that was ever written down fits in here.' },
    { id: 'rome', years: 2000, name: 'Rome', text: 'The city has a million people.' },
    { id: 'steam', years: 250, name: 'Steam engines', text: 'The first factories ran on water. Now coal from step {step:coal} begins to drive them.' },
    { id: 'life', years: 80, name: 'A long life', text: 'Eighty years. On this path that is thinner than a hair.' },
  ];
  /* the flags: what you guess before you walk */
  const FLAGS = [
    { stop: 'dino', ask: 'Where do the first dinosaurs appear?', name: 'First dinosaurs', hue: '#d9482b' },
    { stop: 'life', ask: 'Where is the first life?', name: 'First life', hue: '#2f8f5b' },
    { stop: 'animal', ask: 'Where is the first animal?', name: 'First animal', hue: '#2b6fb3' },
    { stop: 'land', ask: 'Where do the first plants grow on land?', name: 'First plants on land', hue: '#8a5bb0' },
    { stop: 'us', ask: 'Where are the first people like us?', name: 'People like us', hue: '#e0a51f' },
  ];
  const stop = id => STOPS.find(s => s.id === id) || null, truth = f => (f.stop === 'us' ? LAST.find(l => l.id === 'us').years / 1e6 : stop(f.stop).at);
  /* steps: how many steps from the beginning. The first step begins at the first stop */
  const steps = ma => START - ma, count = n => Math.round(n).toLocaleString('en-US');
  const text = s => s.text.replace(/\{(\w+)(?::(\w+))?\}/g, (_, what, id) => { const at = id === undefined ? 0 : /^\d/.test(id) ? +id : stop(id).at; return what === 'since' ? count(at - s.at) : what === 'to' ? count(s.at - at) : what === 'step' ? count(steps(at)) : what === 'left' ? count(s.at) : what === 'day' ? clock(day(s.at)) : '?'; });
  /* the last step on the ground: millimetres before today */
  const mm = years => years / 1e6 * STRIDE * 1000;
  /* how long the walk from one stop to the next takes, in seconds: longer for more steps, but not in proportion, or you would walk for an hour */
  const leg = n => 1.5 + 0.47 * Math.sqrt(Math.max(0, n));
  const ago = ma => { if (ma >= 100) return `${count(ma)} million years ago`; if (ma >= 1) { const v = ma >= 10 ? Math.round(ma) : Math.round(ma * 10) / 10; return `${v} million years ago`; } return ma <= 0 ? 'today' : `${count(ma * 1e6)} years ago`; };
  const clock = h => { const m = Math.round(h * 60); return m % 60 ? `${Math.floor(m / 60)} hours ${m % 60} minutes` : `${m / 60} hours`; };
  const api = { START, STRIDE, UNITS, unit, between, DAY, day, MOON, moon, FIRE, AIR, breath, helmet, STOPS, stop, LAST, FLAGS, truth, steps, count, text, mm, leg, ago, clock }; if (typeof module !== 'undefined') module.exports = api; else globalThis.Time = api;
})();
