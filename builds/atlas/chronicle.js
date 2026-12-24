/* Atlas of nowhere: the chronicle.
   Turns events into sentences. Nothing here changes the world; it only reports
   what the simulation did, with names, numbers and causes taken from it. */
(function (root) {
  const factory = function chronicle(A) {
    'use strict';
    const { rng, dist } = A.core;

    const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
    const num = (n) => (n >= 0 && n <= 20 ? WORDS[n] : commas(n));
    const commas = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    const about = (n) => (n < 21 ? num(Math.round(n)) : n < 200 ? commas(Math.round(n / 10) * 10) : n < 2000 ? commas(Math.round(n / 50) * 50) : n < 10000 ? commas(Math.round(n / 100) * 100) : commas(Math.round(n / 1000) * 1000));
    const ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
    const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
    const WORK = { bridge: 'bridge', light: 'lighthouse', walls: 'walls', granary: 'granary', dyke: 'dyke', temple: 'temple', library: 'library', mole: 'harbour mole', aqueduct: 'aqueduct', tower: 'star tower' };
    const TITLE = { kingdom: ['King', 'Queen'], duchy: ['Duke', 'Duchess'], horde: ['High Rider', 'High Rider'], league: ['Speaker', 'Speaker'], abbey: ['Abbot', 'Abbess'] };

    const title = (R, p) => TITLE[R.type][p.sex === 'f' ? 1 : 0];
    const full = (p) => p.name + (p.num > 1 ? ' ' + ROMAN[p.num] : '');
    const nameAt = (t, year) => { let n = t.names[0]; for (const q of t.names) if (q.year <= year) n = q; return n; };

    const CREEDS = {
      flood: [['the Lower Step', 'that every house should keep its lowest step for the river'], ['the Asked Water', 'that no one should cross a river without asking it first']],
      plague: [['the Open Window', 'that the sick are owed company and fresh air, in that order'], ['the Washed Hand', 'that clean hands are a form of prayer, and possibly the only one that works']],
      famine: [['the Half Loaf', 'that the second half of anything belongs to somebody else'], ['the Empty Bowl', 'that one meal in seven should be left on the step']],
      quake: [['the Soft Tread', 'that the ground is asleep and people should walk accordingly']],
      eruption: [['the Banked Fire', 'that the mountain is owed an hour of silence each evening']],
      war: [['the Unlocked Door', 'that a door should never be barred from the inside'], ['the Laid-Down Spear', 'that anyone who has started a quarrel should be made to finish it alone']],
      other: [['the Counted Breath', 'that nothing should be decided in fewer than ten breaths'], ['the Second Lamp', 'that a lamp should be lit each night for whoever is still on the road']]
    };
    const FEVERS = ['the grey cough', 'the sweat', 'the spotted fever', 'the black thirst', 'the three-day fever', 'the shivers', 'the blue lip', 'the long sleep', 'the red eye', 'the marsh fever', 'the stumbling sickness'];

    function teller(w, seed) {
      const r = rng(seed + '/words'), used = {}, fevers = r.shuffle(FEVERS.slice()), creedUsed = new Set(), quarrelUsed = new Set();
      let Y = 0, H = null, refs = [], out = [];

      /* references: things in the text that can be clicked */
      const ref = (k, id, s, ghost) => ({ k, id, s, m: ghost ? 1 : 0 });
      const T = (t, g) => ref('town', t.id, nameAt(t, Y).text, g);
      const Rl = (R, g) => ref('realm', R.id, 'the ' + R.long, g);
      const Rs = (R, g) => ref('realm', R.id, R.name.borrowed ? 'the ' + { league: 'League', kingdom: 'Kingdom', horde: 'Riders', abbey: 'Abbacy', duchy: 'Duchy' }[R.type] : R.name.text, g);
      const F = (f) => ref('place', f.id, /^(River|Gulf|Strait)/.test(f.label) || / (Range|Wood|Waste|Plain|Moor|Fen|Sea|Pass)$/.test(f.label) ? 'the ' + f.label : f.label);
      const N = (p, g) => ref('person', p.id, full(p), g);
      const TN = (R, p, g) => ref('person', p.id, title(R, p) + ' ' + full(p), g);
      const W = (q, g) => ref('war', q.id, q.name, g);
      const E = (id, s) => ref('event', id, s, 1);
      const G = (t) => '\u201c' + nameAt(t, Y).gloss + '\u201d';
      const he = (p) => (p.sex === 'f' ? 'she' : 'he'), his = (p) => (p.sex === 'f' ? 'her' : 'his'), him = (p) => (p.sex === 'f' ? 'her' : 'him');
      const S = (str, ...v) => { const o = []; str.forEach((s, i) => { if (s) o.push(s); if (i < v.length) { const q = v[i]; if (q === null || q === undefined || q === '') return; if (Array.isArray(q)) o.push(...q); else o.push(typeof q === 'number' ? String(q) : q); } }); return o; };

      /* choose a line. Plain lines rotate; a joke, marked J, is told once in a world. */
      const J = (f, on) => ({ once: 1, f, on: on === undefined ? true : !!on });
      function say(key, list) {
        const ok = list.map((q, i) => (Array.isArray(q) ? { i, on: !!q[0], f: q[1] } : typeof q === 'function' ? { i, on: true, f: q } : { i, on: q.on, f: q.f, once: 1 })).filter((q) => q.on);
        let best = null, bs = 1e9; for (const q of ok) { const n = used[key + q.i] || 0, u = q.once ? (n ? 900 + n : -0.25) : n; const v = u + r.f() * 0.95; if (v < bs) { bs = v; best = q; } }
        if (!best) return []; used[key + best.i] = (used[key + best.i] || 0) + 1; return best.f();
      }
      // a remark to follow a plain line, some of the time
      const maybe = (p, key, list) => { if (!r.chance(p)) return []; const live = list.filter((q, i) => !(q.once && used[key + i])); if (!live.length) return []; const o = say(key, list); return o.length ? [' ', ...o] : []; };
      const years = (n) => (n === 1 ? 'a year' : num(n) + ' years');
      const join = (a) => (a.length < 2 ? a : a.flatMap((x, i) => (i === 0 ? [x] : i === a.length - 1 ? [' and ', x] : [', ', x])));

      /* where a town stands, said several ways */
      function where(t) {
        const n = nameAt(t, Y), K = t.sites, h = n.keys[n.keys.length - 1], rv = t.riverId !== undefined && w.rivers[t.riverId].feature !== undefined ? w.features[w.rivers[t.riverId].feature] : null;
        const k = K[h] ? h : Object.keys(K)[0];
        if (k === 'mouth' && rv) return say('w-mouth', [() => S`where ${F(rv)} meets the sea`, () => S`at the mouth of ${F(rv)}`, () => S`on the mud where ${F(rv)} runs out`]);
        if (k === 'ford' && rv) return say('w-ford', [() => S`where ${F(rv)} can be crossed in boots`, () => S`at a ford on ${F(rv)}`, () => S`by the shallows of ${F(rv)}`]);
        if (k === 'meeting') { const a = w.rivers[K.meeting.river], b = w.rivers[K.meeting.other]; if (a && a.feature !== undefined) return b && b.feature !== undefined ? S`where ${F(w.features[b.feature])} joins ${F(w.features[a.feature])}` : S`where two waters join above ${F(w.features[a.feature])}`; }
        if (k === 'lake') { const l = w.features.find((f) => f.kind === 'lake' && f.lake === K.lake.lake); if (l) return say('w-lake', [() => S`on the shore of ${F(l)}`, () => S`beside ${F(l)}`]); }
        if (k === 'cape') return S`behind ${F(w.features[K.cape.feature])}`;
        if (k === 'pass') return say('w-pass', [() => S`in the gap between two hills`, () => S`in a saddle of the high ground`]);
        if (k === 'harbour') return say('w-har', [() => S`in a cove with water deep enough for keels`, () => S`where the shore bends and the swell does not follow`, () => S`on a sheltered piece of coast`]);
        if (k === 'strand') return say('w-str', [() => S`on an open beach`, () => S`along a shingle shore`]);
        if (k === 'hill') return say('w-hill', [() => S`on a hill with a view of anyone coming`, () => S`on high, dry ground`]);
        if (k === 'well') return say('w-well', [() => S`around the only good well for a day's walk`, () => S`where digging found water`]);
        if (k === 'wood') return say('w-wood', [() => S`in a clearing they had to make first`, () => S`under the trees, and then in place of them`]);
        if (k === 'field') return say('w-field', [() => S`on black soil`, () => S`on good flat plough land`]);
        if (rv) return S`on ${F(rv)}`;
        return say('w-none', [() => S`where the carts happened to stop`, () => S`on ground nobody else had asked for`]);
      }
      const site = (i) => { // battle ground
        if (!i) return null; if (i.sea) return i.cape ? S`off ${F(i.cape)}` : S`at sea`; if (i.pass) return S`in ${F(i.pass)}`; if (i.river) return S`at the crossing of ${F(i.river)}`; if (i.field) return i.field.kind === 'wood' || i.field.kind === 'marsh' ? S`in ${F(i.field)}` : S`on ${F(i.field)}`; return null;
      };
      const evYear = (id) => H.events[id].year;

      const rankWord = (n) => (n === 1 ? 'the largest town on the island' : n === 2 ? 'the second town of the island' : n === 3 ? 'the third town of the island' : '');
      const She = (p) => (p.sex === 'f' ? 'She' : 'He'), Her = (p) => (p.sex === 'f' ? 'Her' : 'His');
      const heldS = (i) => i && i.sea;
      const K = {
        landing: (c) => {
          const n0 = about(c.pop), pe = c.people.name;
          if (c.first) return say('land1', [
            () => S`${n0} people came ashore ${where(c.town)} and stopped rowing. ${N(c.by)}, who had been steering, called the place ${T(c.town)}, ${G(c.town)}. The chronicle begins here because nobody was writing before.`,
            () => S`The first boats. ${n0} of the ${pe.text}, which means \u201c${pe.gloss}\u201d, settled ${where(c.town)} under ${N(c.by)}. They named it ${T(c.town)}, ${G(c.town)}, and unpacked.`,
            () => S`Nobody lived here. Then ${n0} of the ${pe.text}, \u201c${pe.gloss}\u201d, pulled their boats up ${where(c.town)}, and ${N(c.by)} drove a post into the ground and named it ${T(c.town)}, ${G(c.town)}.`
          ]);
          const coast = c.town.coast;
          return say('land2', [
            () => S`Another people arrived: the ${pe.text}, \u201c${pe.gloss}\u201d. About ${n0} of them ${coast ? 'beached their boats' : 'came upriver and stopped'} ${where(c.town)}. ${N(c.by)} chose the spot and the name, ${T(c.town)}, ${G(c.town)}.`,
            () => S`The ${pe.text} came ${coast ? 'out of the sea mist with' : 'up from the coast with'} ${n0} people, ${num(3 + r.int(5))} bulls and a different word for everything. Their town was ${T(c.town)}, ${G(c.town)}, ${where(c.town)}.`,
            () => S`${N(c.by)} brought ${n0} of the ${pe.text}, \u201c${pe.gloss}\u201d, to settle ${where(c.town)}. ${T(c.town)}, ${his(c.by)} name for it, means ${G(c.town)}.`,
            () => S`Smoke was seen where nobody lived. It was the ${pe.text}, ${n0} strong, building ${T(c.town)}, ${G(c.town)}, ${where(c.town)}. ${N(c.by)} spoke for them, slowly and with gestures.`
          ]);
        },
        found: (c) => {
          const t = c.town, o = c.from, p = c.by, isle = c.isle;
          const tail = c.crowd ? { famine: () => maybe(0.9, 'cr-fam', [() => S`They had left hunger behind and took seed corn with them.`, () => S`It had been a hungry year at home.`]), plague: () => maybe(0.9, 'cr-pl', [() => S`They were glad to go; ${T(o)} still smelled of vinegar.`, () => S`The sickness was behind them, or so they hoped.`]), flood: () => maybe(0.9, 'cr-fl', [J(() => S`All of them had lately been wet.`), () => S`Their old streets were still under silt.`]), eruption: () => S` They chose it for being out of sight of the mountain.`, quake: () => S` They built low, having learned about roofs.`, fell: () => maybe(0.9, 'cr-war', [() => S`They had seen soldiers once and did not want to again.`, () => S`${T(o)} had just been fought over.`]), take: () => S` ${T(o)} had just lost its freedom, and they had not liked the look of it.` }[c.crowd] : null;
          const T2 = tail ? tail() : maybe(0.28, 'f-tail', [J(() => S`The first building was an oven.`), J(() => S`The first argument was about where to put the well.`), J(() => S`The first year they ate mostly eels.`), J(() => S`The plots were drawn by lot, and ${N(p)} drew a good one.`), J(() => S`There were ${num(3 + r.int(6))} dogs and one plough.`), J(() => S`They were followed by a goat nobody would admit to owning.`), J(() => S`The first winter was described as educational.`), J(() => S`The shrine went up before the barn, and there was talk about it.`), J(() => S`They had brought a bell, but no way to hang it.`)]);
          if (c.sea && c.firstOn && isle) return [...say('foundi', [
            J(() => S`${N(p)} sailed from ${T(o)} and put ${about(c.move)} people ashore on ${F(isle)}, which had been empty until lunchtime. They called their landing ${T(t)}, ${G(t)}.`),
            J(() => S`The first roof on ${F(isle)} went up at ${T(t)}, ${G(t)}. ${N(p)} of ${T(o)} is said to have chosen the island because nobody there could disagree.`),
            () => S`Boats from ${T(o)} reached ${F(isle)}, where nobody lived. ${N(p)} named the landing ${T(t)}, ${G(t)}.`,
            () => S`${about(c.move)} people from ${T(o)} crossed to ${F(isle)} with ${N(p)} and built ${T(t)}, ${G(t)}, ${where(t)}.`
          ]), ...T2];
          if (c.sea) return [...say('founds', [
            () => S`${T(o)} sent ${about(c.move)} people by sea under ${N(p)}. They landed ${where(t)} and called it ${T(t)}, ${G(t)}.`,
            J(() => S`${N(p)} left ${T(o)} with more families than boats and founded ${T(t)}, ${G(t)}, ${where(t)}.`),
            () => S`A colony of ${T(o)} took root across the water, ${where(t)}. It is called ${T(t)}, ${G(t)}.`,
            () => S`${N(p)} sailed from ${T(o)} and founded ${T(t)}, ${G(t)}, ${where(t)}.`
          ]), ...T2];
          return [...say('found', [
            () => S`${N(p)} led ${about(c.move)} people out of ${T(o)} and settled ${where(t)}. The name, ${T(t)}, means ${G(t)}.`,
            () => S`${T(t)}, ${G(t)}, was founded ${where(t)} by ${N(p)} of ${T(o)}.`,
            [c.pass, () => S`${N(p)} took ${about(c.move)} settlers from ${T(o)} over ${F(c.pass)} and stopped at the first good ground beyond it. ${T(t)} means ${G(t)}.`],
            () => S`${T(o)} had grown too tight for its younger children. ${N(p)} took ${about(c.move)} of them off to build ${T(t)}, ${G(t)}, ${where(t)}.`,
            () => S`New town: ${T(t)}, ${where(t)}. The people are from ${T(o)}, and the name means ${G(t)}.`,
            () => S`${N(p)}, ${r.pick(['a drover', 'a carter', 'a younger child', 'a widowed miller', 'a boatwright', 'a failed priest', 'a shepherd', 'a charcoal burner', 'a sergeant', 'a weaver', 'a well digger'])} of ${T(o)}, marked out ${T(t)} with a plough ${where(t)}. It means ${G(t)}.`,
            () => S`Families from ${T(o)} settled ${where(t)} and called it ${T(t)}, ${G(t)}. ${N(p)} spoke for them.`,
            [c.realm, () => S`${Rl(c.realm)} planted ${T(t)}, ${G(t)}, ${where(t)}. ${N(p)} had the charter; ${about(c.move)} people from ${T(o)} had the spades.`],
            () => S`Smoke ${where(t)}: ${N(p)} and ${about(c.move)} others from ${T(o)} had begun ${T(t)}, ${G(t)}.`
          ]), ...T2];
        },
        minetown: (c) => say('minetown', [
          J(() => S`${N(c.by)} of ${T(c.from)} found ${c.metal} and told only ${his(c.by)} brother. By autumn there were 300 people on the spot. They called it ${T(c.town)}, ${G(c.town)}.`),
          J(() => S`${Cap(c.metal)} was found in the ground, and a town was founded on top of it the same year. ${T(c.town)}, ${G(c.town)}, was ${N(c.by)}\u2019s doing.`),
          J(() => S`A mining camp began at ${T(c.town)}, ${G(c.town)}, after ${N(c.by)} walked into ${T(c.from)} with a pocketful of ${c.metal}.`),
          () => S`${N(c.by)} of ${T(c.from)} struck ${c.metal}, and a camp grew up round the shaft. It is called ${T(c.town)}, ${G(c.town)}.`,
          () => S`Miners from ${T(c.from)} followed a seam of ${c.metal} into the hills and stayed. Their town is ${T(c.town)}, ${G(c.town)}. ${N(c.by)} had found the seam.`,
          () => S`${T(c.town)}, ${G(c.town)}, was founded for its ${c.metal} by ${N(c.by)} and people from ${T(c.from)}.`
        ]),
        strike: (c) => say('strike', [
          J(() => { const h = r.pick(['well', 'cellar', 'drain']); return S`${N(c.by)}, digging a ${h} at ${T(c.town)}, struck ${c.metal} instead. The ${h} was never mentioned again.`; }),
          J(() => S`There was ${c.metal} under ${T(c.town)} all along. ${N(c.by)} noticed the colour of the stream and had the sense to buy the hillside before saying so.`),
          J(() => S`${T(c.town)} found ${c.metal}, and then found it had a great many cousins. ${N(c.by)} opened the first shaft.`),
          () => S`${N(c.by)} found ${c.metal} near ${T(c.town)} and opened the first shaft.`
        ]),
        minedout: (c) => say('minedout', [
          J(() => S`The ${c.metal} at ${T(c.town)} gave out after ${years(c.years)}. The last cart came up empty and was sold.`),
          J(() => S`No more ${c.metal} at ${T(c.town)}. The miners dug sideways for a season out of politeness, then stopped.`),
          J(() => S`${T(c.town)}\u2019s mine reached the end of its ${c.metal}. It had fed the town for ${years(c.years)}, and nobody had planned for the year after.`),
          () => S`The ${c.metal} at ${T(c.town)} was finished after ${years(c.years)}.`,
          () => S`${T(c.town)} brought up its last ${c.metal}. The mine had run for ${years(c.years)}.`,
          () => S`The mine at ${T(c.town)} closed. It had given ${c.metal} for ${years(c.years)}.`
        ]),
        cold: (c) => say('cold', [
          () => S`The winters had been getting longer, and this year people agreed on it. ${c.range ? S`Snow stayed all summer on ${F(c.range)}.` : 'Ponds froze that never had.'} ${T(c.town)} brought its animals indoors and left them there.`,
          () => S`A cold time began. At ${T(c.town)} the barley was cut green, and old people who said it had been warmer were for once believed.`,
          () => S`Ice closed the water at ${T(c.town)} for the first time anyone could remember, and then every year.`
        ]),
        eruption: (c) => {
          const h = c.hit;
          return [...say('erupt', [
            () => S`${F(c.peak)} burst open at dawn and burned for ${num(3 + r.int(15))} days.`,
            () => S`${F(c.peak)} had been smoking for a month, and people had stopped looking at it. Then the top came off.`,
            () => S`There was a noise that was heard at sea, and ${F(c.peak)} was a different shape.`
          ]), ...(h.length ? S` ${join(h.slice(0, 3).map((t) => T(t)))} ${h.length > 1 ? 'were' : 'was'} buried to the eaves.` : c.ash.length ? S` Ash fell on ${join(c.ash.slice(0, 3).map((t) => T(t)))} and lay like dirty snow.` : S` Nobody lived close enough to be hurt, which was luck and not planning.`), ...(c.dead > 40 ? S` About ${about(c.dead)} died.` : []), ...say('erupt2', [() => S` The summers after it were cold and very red at sunset.`, () => S` For three years the sun rose the colour of copper and warmed nothing.`])];
        },
        quake: (c) => [...say('quake', [
          J(() => S`The ground shook at ${T(c.town)} for as long as it takes to say so. ${about(c.dead)} people were killed, nearly all by their own roofs.`),
          J(() => S`An earthquake at ${T(c.town)}. The dogs had left the evening before. ${about(c.dead)} dead.`),
          J(() => S`${T(c.town)} fell down, stood for an hour, and fell down again. ${about(c.dead)} people died, most of them in the second fall, fetching things.`),
          () => S`An earthquake at ${T(c.town)} killed ${about(c.dead)} people.`,
          () => S`${T(c.town)} was shaken down in the night. ${about(c.dead)} people died under it.`
        ]), ...(c.lost ? S` The ${WORK[c.lost.kind]} of ${E(c.lost.ev, String(c.lost.year))} ${c.lost.kind === 'walls' ? 'were' : 'was'} lost.` : [])],
        famine: (c) => {
          const many = c.count > 3;
          const lead = c.why === 'drought' ? say('fam-dry', [
            [c.range, () => S`No rain at ${T(c.town)} from sowing to harvest. The clouds broke on ${F(c.range)} and came no further.`],
            () => S`No rain at ${T(c.town)} from sowing to harvest.`,
            () => S`The wells at ${T(c.town)} went to mud and then to dust.`,
            J(() => S`Drought. ${T(c.town)} prayed for rain, then paid for rain, and got neither.`),
            () => S`The streams above ${T(c.town)} stopped in the spring, and the corn stopped at the knee.`,
            () => S`A dry year at ${T(c.town)}. The cattle were sold in June and the seed corn was eaten in October.`,
            () => S`Drought at ${T(c.town)}. The barley came up, looked round, and went back.`
          ]) : c.why === 'rot' ? say('fam-wet', [
            () => S`It rained on ${T(c.town)} until the seed floated.`,
            () => S`A wet summer at ${T(c.town)}: the hay went black and the barley sprouted in the sheaf.`,
            J(() => S`The harvest at ${T(c.town)} rotted standing up.`),
            () => S`Rain spoiled the harvest at ${T(c.town)}.`
          ]) : c.why === 'cold' ? say('fam-cold', [
            () => S`Frost in the growing month at ${T(c.town)}.`,
            () => S`Snow lay on the furrows at ${T(c.town)} until it was too late to sow them.`,
            J(() => S`There was no summer at ${T(c.town)} this year, only a pause.`),
            () => S`The corn at ${T(c.town)} did not ripen before the frost.`
          ]) : c.why === 'ash' ? say('fam-ash', [
            () => S`Nothing would grow through the ash at ${T(c.town)}.`,
            () => S`The fields of ${T(c.town)} were grey from edge to edge, and what came up was grey too.`
          ]) : say('fam-crowd', [
            J(() => S`${T(c.town)} had more mouths than fields, and a middling harvest was enough to prove it.`),
            () => S`The barns at ${T(c.town)} were empty by midwinter. There had been no disaster, only too many people.`,
            () => S`${T(c.town)} had outgrown its fields, and one thin harvest was enough.`
          ]);
          return [...lead, ...say('fam-end', [
            () => S` About ${about(c.dead)} people starved${many ? S` in ${num(c.count)} towns` : c.others.length ? S` there and at ${join(c.others.map((t) => T(t)))}` : ''}.`,
            () => S` ${about(c.dead)} died of it${many ? S` across ${num(c.count)} towns` : ''}, the old first.`,
            [many, () => S` The hunger spread to ${num(c.count - 1)} other towns and killed ${about(c.dead)}.`],
            [!many && c.others.length, () => S` It was the same at ${join(c.others.map((t) => T(t)))}. ${about(c.dead)} were buried before spring.`],
            [!many, () => S` ${about(c.dead)} were buried before spring.`],
            J(() => S` The dead numbered ${about(c.dead)}. Several dogs were never accounted for.`, c.dead < 900)
          ])];
        },
        held: (c) => say('held', [
          J(() => S`A bad harvest at ${T(c.town)}, and nobody died of it. The granary of ${E(c.work.ev, String(c.work.year))} was opened for the first time and found to contain grain.`),
          J(() => S`${T(c.town)} ate from its granary all winter. The people who had complained about building it in ${E(c.work.ev, String(c.work.year))} ate too.`),
          J(() => S`The crop failed at ${T(c.town)}. The granary did not.`),
          () => S`The harvest failed at ${T(c.town)}, but the granary of ${E(c.work.ev, String(c.work.year))} had been filled, and it was enough.`
        ]),
        grain: (c) => say('grain', [
          J(() => S`${T(c.from)} sent grain ${c.kind2 === 'lane' ? 'by ship' : 'by cart'} to ${T(c.town)} in a hungry winter, and the bill in spring.`),
          () => S`${T(c.town)} would have starved if not for ${num(4 + r.int(30))} ${c.kind2 === 'lane' ? 'shiploads' : 'cartloads'} of barley from ${T(c.from)}.`,
          J(() => S`A lean year at ${T(c.town)}. Bread came ${c.kind2 === 'lane' ? 'over the water' : 'up the road'} from ${T(c.from)}, a little stale and very welcome.`),
          () => S`${T(c.town)} had no harvest worth the name and lived on grain from ${T(c.from)}.`
        ]),
        flood: (c) => [...say('flood', [
          () => S`${F(c.river)} came into ${T(c.town)} at night and rose to the ${r.pick(['window sills', 'altar', 'second step of the market cross', 'door latches', 'bakery shelves'])}. ${about(c.dead)} drowned.`,
          () => S`${T(c.town)} was under ${F(c.river)} for ${num(2 + r.int(9))} days. ${about(c.dead)} people were lost.`,
          J(() => S`${F(c.river)} flooded ${T(c.town)} for the ${ORD[Math.min(10, c.nth)]} time. ${about(c.dead)} drowned, and the survivors rebuilt in the same place.`, c.nth > 1),
          () => S`After ten days of rain in the hills ${F(c.river)} took the lower streets of ${T(c.town)}, and ${about(c.dead)} people with them.`,
          [c.cut, () => S`With the woods above ${T(c.town)} long since cut for ships and firewood, there was nothing to slow ${F(c.river)} down. ${about(c.dead)} drowned.`],
          [c.nth > 1, () => S`${F(c.river)} flooded ${T(c.town)} again, the ${ORD[Math.min(10, c.nth)]} time since the town was built. ${about(c.dead)} drowned.`]
        ]), ...(c.gone ? S` The bridge of ${E(c.gone.ev, String(c.gone.year))} went with it, having lasted ${years(Y - c.gone.year)}.` : [])],
        silt: (c) => say('silt', [
          () => S`The harbour at ${T(c.town)} had been getting shallower for years, and this was the year a ship could no longer turn in it. ${c.river ? S`${F(c.river)} had brought down the hills, a spoonful at a time.` : 'The river had filled it.'} The sea trade went elsewhere.`,
          () => S`${T(c.town)} lost its harbour to mud. With the woods gone, every rain washed a little more of the country down ${c.river ? F(c.river) : 'the river'}, and it had to stop somewhere.`
        ]),
        storm: (c) => say('storm', [
          () => S`A gale out of the ${c.wind} caught the ${T(c.town)} boats on their way home. ${num(c.ships)} did not arrive.`,
          () => S`${num(c.ships)} ships from ${T(c.town)} were lost ${c.cape ? S`off ${F(c.cape)}` : 'within sight of the harbour'} in one ${c.wind} wind.`,
          J(() => S`The ${c.wind} wind, which always blows here, blew harder. ${T(c.town)} lost ${num(c.ships)} ships and about ${about(c.dead)} people.`),
          () => S`A storm took ${num(c.ships)} ships and about ${about(c.dead)} people of ${T(c.town)}.`
        ]),
        fire: (c) => say('fire', [
          J(() => S`Fire at ${T(c.town)}, started by a cat, according to the owner of the house. ${about(c.dead)} died${c.lost ? S` and the ${WORK[c.lost.kind]} of ${E(c.lost.ev, String(c.lost.year))} burned` : ''}.`),
          () => S`Fire at ${T(c.town)}, started by ${r.pick(['a baker', 'a candle', 'a dropped lamp', 'a chimney', 'lightning', 'a smith working late'])}. ${about(c.dead)} died${c.lost ? S` and the ${WORK[c.lost.kind]} of ${E(c.lost.ev, String(c.lost.year))} burned` : ''}.`,
          J(() => S`Half of ${T(c.town)} burned down in an afternoon${c.lost ? S`, the ${WORK[c.lost.kind]} included` : ''}. It was rebuilt with wider streets for a few years, and then with narrow ones again.`),
          () => S`Half of ${T(c.town)} burned down in an afternoon${c.lost ? S`, the ${WORK[c.lost.kind]} of ${E(c.lost.ev, String(c.lost.year))} included` : ''}. ${about(c.dead)} died.`
        ]),
        plague: (c) => { const q = c.plague; return [...say('plague', [
          [c.lane, () => S`A ship tied up at ${T(c.town)} with ${num(2 + r.int(4))} men standing. That was how ${q.name} arrived.`],
          [c.war, () => S`Soldiers of ${W(c.war)} brought ${q.name} home to ${T(c.town)} along with their pay.`],
          () => S`${Cap(q.name)} broke out at ${T(c.town)}, in the ${r.pick(['tanners\u2019', 'weavers\u2019', 'fish', 'corn'])} quarter first.`,
          () => S`People began dying at ${T(c.town)} of something the physicians had no name for. The street called it ${q.name}, and that is the name that stayed.`,
          () => S`${Cap(q.name)} came to ${T(c.town)} in the ${r.pick(['bales', 'grain sacks', 'summer', 'market week'])}.`
        ]), ...say('plague2', [() => S` The trade roads were busy that year, which was the trouble.`, () => S` Those who could leave left, and took it with them.`, () => S` By the time the gates were shut it was on both sides of them.`, () => S` ${T(c.town)} had about ${about(c.pop)} people, living close together.`])]; },
        spread: (c) => say('spread', [
          () => S`${Cap(c.plague.name)} reached ${T(c.town)} ${c.by2 === 'lane' ? 'on a boat' : 'by the road'} from ${T(c.from)}. About ${about(c.dead)} died there in one summer.`,
          () => S`The sickness followed the ${c.by2 === 'lane' ? 'shipping' : 'carts'} from ${T(c.from)} to ${T(c.town)} and killed ${about(c.dead)}. ${r.chance(0.5) ? 'The bells were stopped, because they would otherwise never have stopped.' : 'Grass grew in the market.'}`,
          () => S`${T(c.town)} buried ${about(c.dead)} people. The first of them had been selling cloth from ${T(c.from)}.`,
          () => S`${T(c.town)} caught it from ${T(c.from)} and lost ${about(c.dead)} people, more than any other town that year.`
        ]),
        plagueend: (c) => [...say('pend', [
          () => S`${Cap(c.plague.name)} burned itself out. It had visited ${num(c.count)} ${c.count === 1 ? 'town' : 'towns'} and killed about ${about(c.plague.dead)} people since ${E(c.plague.ev, String(c.plague.year))}.`,
          () => S`The last grave of ${c.plague.name} was dug at ${T(c.town)}. The count, over ${num(c.count)} ${c.count === 1 ? 'town' : 'towns'}, was about ${about(c.plague.dead)}.`,
          () => S`No new cases of ${c.plague.name} after midsummer. About ${about(c.plague.dead)} people were dead in ${num(c.count)} ${c.count === 1 ? 'town' : 'towns'}.`
        ]), ...(c.spared ? say('pend2', [J(() => S` ${T(c.spared)} had shut its gates early, was called heartless, and lost nobody.`), J(() => S` ${T(c.spared)} was spared, and has given six different reasons why.`), () => S` ${T(c.spared)} had turned the carts away and was spared.`]) : []), ...(c.by ? maybe(1, 'pend3', [J(() => S`${N(c.by)}, a physician, had noticed that it kept to the ${r.pick(['wells', 'wharves', 'inns', 'rag markets'])}, and was thanked some years later.`), J(() => S`${N(c.by)}, who had nursed the sick throughout and never caught it, was asked for the secret and said \u201csoup\u201d.`), J(() => S`${N(c.by)} wrote down what had worked. It was a short book.`), J(() => S`${N(c.by)} the physician had burned the bedding, against all advice, and was right.`)]) : [])],
        work: (c) => {
          const k = c.work.kind, t = c.town, p = c.by, late = c.late, took = Y - c.work.started, be = c.because && c.because.length;
          const L = late > 0 ? say('late', [() => S`, ${years(late)} late`, J(() => S`, only ${years(late)} after it was promised`), () => S` after ${years(took)} of work`, () => S``]) : say('ontime', [J(() => S`, on time, to general surprise`), () => S` in ${years(took)}`, () => S``, () => S` after ${years(took)} of work`]);
          // the dead do not cut ribbons
          if (!c.alive) { const thing = { bridge: 'bridge', light: 'lighthouse', walls: 'ring of walls', granary: 'granary', dyke: 'dyke', temple: 'temple', library: 'library', mole: 'harbour mole', aqueduct: 'aqueduct', tower: 'star tower' }[k], over = k === 'bridge' && c.river ? S` over ${F(c.river)}` : ''; return [...say('w-late', [() => S`The ${thing}${over} at ${T(t)} was finished${L}.`, () => S`${T(t)} finished its ${thing}${over}${L}.`]), ...say('w-dead', [() => S` ${N(p, 1)}, who began it, had died in ${String(p.died)}.`, () => S` ${N(p, 1)} had drawn it and did not live to see it.`, () => S` It was the work of ${N(p, 1)}, who had died before it was done.`])]; }
          const body = {
            bridge: () => say('bridge', [
              J(() => S`${T(t)} finished its bridge over ${F(c.river)}${L}. ${N(p)}, the engineer, crossed it first, on foot, twice.`),
              J(() => S`A bridge of ${num(3 + r.int(12))} arches was opened at ${T(t)}${L}. The ferrymen of ${F(c.river)} did not attend.`),
              [be, () => S`Remembering the flood of ${E(c.because[0], String(evYear(c.because[0])))}, ${T(t)} built a bridge over ${F(c.river)} with its feet well apart. It was ready${L}. ${N(p)} drew it.`],
              J(() => S`${N(p)}\u2019s bridge over ${F(c.river)} at ${T(t)} opened to carts${L}. The toll is one ${r.pick(['egg', 'copper', 'nail', 'loaf'])}.`),
              () => S`${T(t)} bridged ${F(c.river)}${L}. ${N(p)} was the engineer.`,
              () => S`A stone bridge over ${F(c.river)} was finished at ${T(t)}${L}, to a plan by ${N(p)}.`
            ]),
            light: () => say('light', [
              J(() => S`After the ships lost in ${E((c.because || [0])[0], String(evYear((c.because || [0])[0])))}, ${T(t)} built a lighthouse${L}. ${N(p)} lit the first fire and burned ${his(p)} sleeve.`, be),
              J(() => S`A lighthouse was lit at ${T(t)}${L}. It can be seen from ${num(8 + r.int(14))} miles off, or from bed, if one lives opposite.`),
              J(() => S`${N(p)} finished the light at ${T(t)}${L}. Wreckers along the coast sent a complaint.`),
              [be, () => S`${T(t)} had not forgotten the storm of ${E((c.because || [0])[0], String(evYear((c.because || [0])[0])))}. Its lighthouse, by ${N(p)}, was lit this year.`],
              () => S`A lighthouse by ${N(p)} was lit at ${T(t)}${L}.`
            ]),
            walls: () => say('walls', [
              [be, () => S`${T(t)} finished its walls${L}. After ${E((c.because || [0])[0], String(evYear((c.because || [0])[0])))} nobody had asked what they were for.`],
              J(() => S`Walls went up around ${T(t)}${L}, with ${num(3 + r.int(5))} gates and one small door that ${N(p)}, the engineer, would not explain.`),
              J(() => S`${T(t)} closed the ring of its walls${L}. ${N(p)} had used every stone in the district, including some that were already houses.`),
              () => S`${T(t)} finished a ring of walls${L}. ${N(p)} had charge of the work.`,
              () => S`${N(p)} completed the walls of ${T(t)}${L}.`
            ]),
            granary: () => say('granary', [
              () => S`${T(t)} built a town granary, so that the hunger of ${E(c.because[0], String(evYear(c.because[0])))} should not come twice. ${N(p)} kept the key.`,
              J(() => S`With the graves of ${E(c.because[0], String(evYear(c.because[0])))} still fresh, ${T(t)} voted for a granary. ${N(p)} built it on stilts, against rats and relatives.`),
              () => S`A granary was finished at ${T(t)}. People there still talked about ${E(c.because[0], String(evYear(c.because[0])))}.`
            ]),
            dyke: () => say('dyke', [
              () => S`${T(t)} finished a dyke along ${F(c.river)}${L}. After ${num(Math.max(2, c.floods))} floods the vote had been quick.`,
              () => S`${N(p)} walled ${F(c.river)} out of ${T(t)} with ${num(2 + r.int(4))} miles of bank and turf${L}.`
            ]),
            temple: () => say('temple', [
              J(() => S`The temple at ${T(t)} was finished after ${years(took)}. The masons who laid the first course were ${took > 28 ? 'mostly dead' : 'grey by now'}, and their children had strong views on the roof.`, took > 20),
              J(() => S`${T(t)} raised a temple to ${H.creeds[Math.max(0, c.creedId)] ? H.creeds[Math.max(0, c.creedId)].name : ''}${L}. ${N(p)} left one window without glass, so that there would be something to do.`, c.creedId >= 0),
              J(() => S`A temple was consecrated at ${T(t)}${L}. It is larger than the town strictly needed, and visible from its neighbours.`),
              [be, () => S`In thanks for having survived ${E((c.because || [0])[0], String(evYear((c.because || [0])[0])))}, ${T(t)} built a temple${L}. ${N(p)} was the mason.`],
              [c.creedId >= 0, () => S`The temple of ${H.creeds[Math.max(0, c.creedId)] ? H.creeds[Math.max(0, c.creedId)].name : ''} at ${T(t)} was finished${L}.`],
              () => S`${T(t)} finished its temple${L}. ${N(p)} was the mason.`
            ]),
            library: () => say('library', [
              J(() => S`${T(t)} opened a library${L}. It held ${num(40 + r.int(90))} books, ${num(2 + r.int(6))} of them about bees.`),
              J(() => S`${N(p)} built ${T(t)} a library with north light and very uncomfortable chairs${L}.`),
              () => S`A library opened at ${T(t)}${L}, with ${num(40 + r.int(200))} books.`
            ]),
            mole: () => say('mole', [
              J(() => S`The harbour mole at ${T(t)} was completed${L}. Ships now wait inside it, where the taverns are.`),
              J(() => S`${N(p)} ran a mole of stone out into the sea at ${T(t)}${L}. The sea has been arguing with it since.`),
              () => S`${T(t)} finished a stone mole to shelter its harbour${L}. ${N(p)} built it.`
            ]),
            aqueduct: () => say('aqueduct', [
              J(() => S`Water reached ${T(t)} from the hills, along ${num(6 + r.int(20))} miles of channel${L}. ${N(p)} drank the first cup and pronounced it wet.`),
              J(() => S`${T(t)}, which has never had enough rain, finished an aqueduct${L}. ${N(p)}, who built it, asked to be paid in baths.`),
              () => S`An aqueduct by ${N(p)} brought water to ${T(t)}${L}.`
            ]),
            tower: () => say('tower', [
              J(() => S`${T(t)} built a tower for watching stars${L}. ${N(p)} proved from it that the year is ${num(4 + r.int(12))} minutes longer than people had been charged for.`),
              J(() => S`A star tower was finished at ${T(t)}${L}, a little to the left of where the clouds are.`),
              () => S`${N(p)} finished a star tower at ${T(t)}${L}.`
            ])
          }[k]();
          return body;
        },
        lane: (c) => say('lane', [
          J(() => S`${N(c.by)} of ${T(c.town)} found a safe course to ${T(c.to)} and sold it to three captains in one evening.`),
          J(() => S`Regular ships began between ${T(c.town)} and ${T(c.to)}. ${N(c.by)} had the first cargo: ${r.pick(['salt fish', 'roof tiles', 'onions', 'lamp oil', 'pots, some unbroken'])}.`),
          J(() => S`${N(c.by)} sailed from ${T(c.town)} to ${T(c.to)} without once losing sight of land or, ${he(c.by)} said, patience. Others followed.`),
          () => S`${N(c.by)} opened a sea trade between ${T(c.town)} and ${T(c.to)}.`
        ]),
        passroad: (c) => say('passroad', [
          J(() => S`A road was cut from ${T(c.town)} to ${T(c.to)} over ${F(c.pass)}, \u201c${c.pass.name.gloss}\u201d, ${commas(c.pass.high)} metres up. Mules approve of it. Carts do not.`),
          J(() => S`${T(c.town)} and ${T(c.to)} opened the way over ${F(c.pass)}. It is shorter than going round, and feels longer.`),
          () => S`${T(c.town)} and ${T(c.to)} were joined by a road over ${F(c.pass)}, ${commas(c.pass.high)} metres up.`
        ]),
        prophet: (c) => [...S`${N(c.by)}, ${r.pick(['a ropemaker', 'a midwife', 'a tax clerk', 'a ferryman\u2019s child', 'a retired soldier', 'a goatherd', 'a dyer', 'a grave digger'])} of ${T(c.town)}, began to teach ${c.creed.tenet}. `, ...say('proph', [
          () => S`People who had lived through the ${blowWord(c.blow)} were ready to hear it. It came to be called ${c.creed.name}.`,
          () => S`It started after the ${blowWord(c.blow)}, with ${num(5 + r.int(9))} people in a barn. It is called ${c.creed.name}.`,
          () => S`The ${blowWord(c.blow)} was a fresh memory, and people listened. They call it ${c.creed.name}.`
        ])],
        convert: (c) => say('conv', [
          J(() => S`${TN(c.realm, c.by)} took up the teaching of ${c.creed.name}, and so, the same week, did everyone at court.`),
          J(() => S`${Cap(c.creed.name)} became the creed of ${Rl(c.realm)}. ${TN(c.realm, c.by)} is thought to have meant it.`),
          J(() => S`${Rl(c.realm)} adopted ${c.creed.name}. ${N(P0(c.creed.by), 1)}, who first taught it, had asked for no buildings, and was given several.`),
          () => S`${TN(c.realm, c.by)} made ${c.creed.name} the creed of ${Rl(c.realm)}.`
        ]),
        pirate: (c) => say('pir', [
          () => S`${N(c.by)}, a ${r.pick(['bankrupt chandler', 'pilot', 'deserter', 'net-maker'])} of ${T(c.town)}, took to stopping ships on ${F(c.sea)} and keeping what was in them.`,
          () => S`Trade between ${T(c.lane[0])} and ${T(c.lane[1])} began to go missing. The reason was ${N(c.by)}, who had ${num(2 + r.int(5))} fast boats and a long lease on a cove near ${T(c.town)}.`,
          J(() => S`${N(c.by)} of ${T(c.town)} turned pirate. The first ship ${he(c.by)} took was carrying ${r.pick(['bishops\u2019 hats', 'cheese', 'tax receipts', 'a governor', 'an entire wedding'])}.`)
        ]),
        pirateend: (c) => (c.how === 'hang' ? say('pe1', [J(() => S`${Rl(c.realm)} caught the pirate ${N(c.by)} after ${years(c.years)}, and hanged ${him(c.by)} at ${T(c.town)} in front of a paying crowd.`), () => S`${Rl(c.realm)} caught and hanged the pirate ${N(c.by)}. The sea trade had been waiting ${years(c.years)} for it.`]) : c.how === 'hire' ? say('pe2', [J(() => S`${Rl(c.realm)}, unable to catch the pirate ${N(c.by)}, gave ${him(c.by)} a uniform. The robberies continued with paperwork.`), () => S`The pirate ${N(c.by)} was pardoned by ${Rl(c.realm)} and put in charge of its ships.`]) : c.how === 'retire' ? say('pe3', [J(() => S`The pirate ${N(c.by)} bought a house at ${T(c.town)}, paid ${his(c.by)} taxes, and complained about crime.`), () => S`The pirate ${N(c.by)} stopped, after ${years(c.years)}, for reasons of ${his(c.by)} own.`]) : say('pe4', [() => S`The pirate ${N(c.by)} went out in weather that nobody else would, and that was the end of ${years(c.years)} of it.`, () => S`The pirate ${N(c.by)} was lost with ${his(c.by)} boats, after ${years(c.years)} of robbery.`])),
        mapper: (c) => say('map', [
          J(() => S`${N(c.by)} of ${T(c.town)} drew the first map of the whole island. ${num(c.towns)} towns are on it. ${c.cape ? S`${F(c.cape)} is on it twice.` : 'So is a sea serpent, to fill a gap.'}`, c.nth === 1),
          J(() => S`A map by ${N(c.by)} went on sale at ${T(c.town)}. ${c.range ? S`${F(c.range)} is drawn as seven identical bumps, because ${he(c.by)} had never been there.` : `The coast is good. The inland parts are mostly lions.`}`),
          () => S`${N(c.by)} of ${T(c.town)} published a new map of the island, with ${num(c.towns)} towns.`
        ]),
        historian: (c) => say('hist', [
          J(() => S`${N(c.by)} of ${T(c.town)} finished a history of the island in ${num(3 + r.int(9))} volumes. The chapter on ${oldWord(c.old)} was banned in one town and read aloud in the next.`, c.old),
          J(() => S`${N(c.by)}, a schoolteacher at ${T(c.town)}, wrote down what old people remembered of ${oldWord(c.old)}. No two accounts agreed, and ${he(c.by)} printed them all.`, c.old),
          J(() => S`${N(c.by)} of ${T(c.town)} began a chronicle of the island. Parts of this one are copied from it.`),
          () => S`${N(c.by)} of ${T(c.town)} wrote a history of ${c.old ? oldWord(c.old) : 'the island'}.`
        ]),
        poet: (c) => say('poet', [
          J(() => S`${N(c.by)}\u2019s long poem about ${oldWord(c.old)} was sung at ${T(c.town)}. People wept, some because of the length.`, c.old),
          J(() => S`${N(c.by)} of ${T(c.town)} wrote \u201c${r.pick(['Ferry Song', 'The Salt Bride', 'Nine Winters', 'Letter to a Goose', 'The Drowned Bell', 'Oven Song', 'The Tall Grass'])}\u201d, which everybody on the island can now hum and nobody can finish.`),
          () => S`${N(c.by)} of ${T(c.town)} wrote \u201c${r.pick(['The Miller\u2019s Year', 'Songs for Rowing', 'The Winter Ewe', 'Seven Gates', 'A Lamp for the Road'])}\u201d.`
        ]),
        counter: (c) => say('count', [
          J(() => S`${N(c.by)}, a clerk at ${T(c.town)}, counted everyone on the island and got ${commas(c.souls)}. ${She(c.by)} had forgotten to include ${him(c.by)}self.`),
          J(() => S`A census. ${N(c.by)} of ${T(c.town)} reported ${num(c.towns)} towns and ${commas(c.souls)} people, and that ${c.realm ? 'taxes' : 'rents'} had been collected from rather fewer.`),
          () => S`${N(c.by)} of ${T(c.town)} counted the island: ${num(c.towns)} towns and ${commas(c.souls)} people.`
        ]),
        empty: (c) => {
          const t = c.town, why = c.why === 'mine' ? say('e-mine', [() => S`The mine had closed and nothing else had ever been tried.`, () => S`It had been a mine with houses, and the mine was gone.`]) : c.why === 'famine' ? say('e-fam', [() => S`The hunger had thinned it, and the young had gone.`, () => S`One hungry winter had been enough.`]) : c.why === 'plague' ? S`It had not recovered from the sickness.` : c.why === 'flood' ? S`The river had made its point.` : c.why === 'eruption' ? S`Nobody would dig it out of the ash.` : c.why === 'fell' || c.why === 'take' || c.why === 'crush' ? say('e-war', [() => S`Soldiers had been through it once too often.`, () => S`It had been fought over until there was nothing to fight for.`]) : c.why === 'quake' ? S`Nobody trusted the ground.` : S`Nothing in particular had gone wrong.`;
          return [...say('empty', [
            () => S`The last people left ${T(t)}${c.to ? S` for ${T(c.to)}` : ''}, ${years(c.age)} after the first ones came.`,
            J(() => S`${T(t)} was found to be empty when the tax collector came in spring.`),
            J(() => S`${T(t)}, which once had ${about(c.peak)} people, had ${num(2 + r.int(8))}, and then none.`),
            () => S`${T(t)} was abandoned after ${years(c.age)}. It had once had ${about(c.peak)} people.`
          ]), ' ', ...why];
        },
        rise: (c) => {
          const R = c.realm, p = c.by, t = c.town, more = c.more && c.more.length ? join(c.more.slice(0, 4).map((o) => T(o))) : null, ti = title(R, p), mean = R.name.borrowed ? '' : S`, \u201c${R.name.gloss}\u201d`;
          if (c.how === 'revolt') return [...say('rise-rev', [
            J(() => S`${T(t)} threw out the officers of ${Rl(c.was)}. ${N(p)}, who had been ${r.pick(['a grain merchant', 'a captain of the watch', 'a judge', 'a horse dealer', 'the mayor'])} that morning, was ${ti} of ${Rl(R)}${mean}, by night.`),
            () => S`${N(p)} raised ${T(t)} against ${Rl(c.was)} and won. The new state is called ${Rl(R)}${mean}.`,
            J(() => S`${T(t)} stopped paying ${Rl(c.was)} and waited to see what would happen. When nothing did, ${N(p)} became ${ti}, and the place was called ${Rl(R)}${mean}.`),
            () => S`${T(t)} broke away from ${Rl(c.was)}. ${N(p)} was made ${ti} of ${Rl(R)}${mean}.`,
            () => S`A rising at ${T(t)} succeeded, and ${Rl(R)}${mean ? [...mean, ','] : ''} was cut out of ${Rs(c.was)} with ${N(p)} at its head.`
          ]), ...revoltWhy(c.why, c.was, t), ...(more ? say('rise-more', [() => S` ${more} went with it.`, () => S` ${more} followed.`]) : [])];
          if (c.how === 'rival') return [...say('rise-riv', [
            () => S`${N(p)} would not be ruled by ${his(p)} own family. ${She(p)} had ${him(p)}self crowned ${ti} at ${T(t)}${more ? S`, and held ${more} as well` : ''}.`,
            J(() => S`The old ruler\u2019s second child had a second opinion. ${N(p)} took ${T(t)}${more ? S`, with ${more}` : ''}, out of ${Rl(c.was)}.`)
          ]), ...S` There were now two courts, and the new one was ${Rl(R)}${mean}.`];
          if (c.how === 'noheir') return say('rise-no', [
            () => S`With no heir to agree on, ${Rl(c.was)} broke in two. ${N(p)}, of the old house, kept ${T(t)}${more ? S`, ${more}` : ''} and called it ${Rl(R)}${mean}.`,
            () => S`${Rl(c.was)} had one crown and two claims to it. ${N(p)} took ${his(p)} half to ${T(t)}${more ? S`, with ${more}` : ''}, and it became ${Rl(R)}${mean}.`,
            () => S`${Rl(c.was)} was divided between a new house and the old one. The old one, under ${N(p)}, ruled from ${T(t)} as ${Rl(R)}${mean}.`
          ]);
          const why = { mine: () => S`The mine paid for the crown.`, sack: () => S`After ${E(c.sackEv, String(evYear(c.sackEv)))} nobody objected to having someone in charge.`, flood: () => S`Somebody had to decide who mended the river bank, and ${he(p)} had decided.`, famine: () => S`${She(p)} had shared out the grain in the hungry years, and people had got used to standing where ${he(p)} pointed.`, trade: () => S`The town had been rich for some time, and it wanted a flag.`, size: () => say('rise-size', [J(() => S`Nobody nearby was large enough to laugh.`), () => S`No free town nearby was larger.`, () => S`It had ${about(c.pop)} people by then and was used to being asked.`, J(() => S`The coronation was well attended, there being nothing else on.`)]) }[c.how]();
          const act = { kingdom: () => say('rise-k', [() => S`${N(p)} was crowned ${ti} at ${T(t)}, and the country round it became ${Rl(R)}${mean}.`, J(() => S`${T(t)} acquired a ${ti.toLowerCase()}. ${N(p)} had ordered the crown in advance, a size too large. The realm is ${Rl(R)}${mean}.`), J(() => S`${N(p)} of ${T(t)} began signing letters as ${ti} of ${Rs(R)}${mean}, and no one sent them back.`), () => S`${T(t)} became the seat of ${Rl(R)}${mean}. ${N(p)} was its first ${ti.toLowerCase()}.`]), duchy: () => say('rise-d', [() => S`${N(p)} made ${him(p)}self ${ti} of ${Rs(R)}${mean}, holding court at ${T(t)}.`, J(() => S`${T(t)} became the seat of ${Rl(R)}${mean}, under ${ti} ${N(p)}, who thought \u201c${p.sex === 'f' ? 'Queen' : 'King'}\u201d was asking for trouble.`)]), league: () => say('rise-l', [() => S`The merchants of ${T(t)} founded ${Rl(R)}, one vote for each ship. ${N(p)} was its first Speaker.`, J(() => S`${Rl(R)} was sworn in a customs shed at ${T(t)}, with ${N(p)} as Speaker. The oath takes eleven minutes and mostly concerns weights.`)]), horde: () => say('rise-h', [() => S`The herding clans met near ${T(t)} and raced for the leadership. ${N(p)} won by a length and was High Rider of ${Rl(R)}${mean}.`, () => S`The herding clans round ${T(t)} chose ${N(p)} to lead them, and called themselves ${Rl(R)}${mean}.`]), abbey: () => S`The followers of ${c.creedId >= 0 ? H.creeds[c.creedId].name : 'the old rites'} took over the running of ${T(t)}, beginning with the bakery. ${N(p)} was first ${ti} of ${Rl(R)}${mean}.` }[R.type]();
          return [...act, ' ', ...why, ...(more ? say('rise-more2', [() => S` ${more} joined at once.`, () => S` ${more} came in with it.`]) : [])];
        },
        crown: (c) => { const R = c.realm, p = c.by, a = c.after, kid = a && p.parent === a.id; return say('crown', [
          () => S`${TN(R, p)} succeeded in ${Rl(R)}, aged ${Y - p.born}.`,
          () => S`${TN(R, p)} was crowned at ${T(H.towns[c.capId])}. ${She(p)} was said to be ${traitWord(p)}.`,
          J(() => S`${N(p)}, ${p.sex === 'f' ? 'daughter' : 'son'} of ${N(a || p, 1)}, became ${title(R, p)} of ${Rs(R)}. The court described ${him(p)} as ${traitWord(p)}, and asked not to be quoted.`, kid),
          [kid, () => S`${N(p)}, ${p.sex === 'f' ? 'daughter' : 'son'} of ${N(a || p, 1)}, became ${title(R, p)} of ${Rs(R)} at ${Y - p.born}.`],
          () => S`The crown of ${Rs(R)} passed to ${N(p)}, who was ${traitWord(p)} and ${Y - p.born}.`
        ]); },
        child: (c) => { const a = Math.max(0, Y - c.by.born), say2 = a === 0 ? 'a few months old' : num(a); return say('child', [
          J(() => S`${TN(c.realm, c.by)} came to the throne of ${Rs(c.realm)} aged ${a === 0 ? 'some months' : num(a)}. A council ruled on ${his(c.by)} behalf, and on its own.`),
          J(() => S`The new ruler of ${Rl(c.realm)} is ${N(c.by)}, who is ${say2}. ${Her(c.by)} first decree concerned bedtime.`, a > 3 && a < 13),
          () => S`${N(c.by)}, who was ${say2}, became ${title(c.realm, c.by)} of ${Rs(c.realm)}, with a council to do the ruling.`,
          () => S`${Rl(c.realm)} passed to a child of ${a < 1 ? 'less than a year' : num(a)}, ${N(c.by)}. A council governed until ${he(c.by)} was grown.`
        ]); },
        cousin: (c) => { const a = P0(c.by.cousin); return say('cousin', [
          J(() => S`${N(a, 1)} left no children, so ${Rs(c.realm)} went to a cousin, ${N(c.by)}, who was ${traitWord(c.by)} and nearby.`),
          J(() => S`${TN(c.realm, c.by)}, cousin of ${N(a, 1)}, inherited ${Rs(c.realm)}. There was no quarrel about it, which was noted at the time.`),
          () => S`${N(a, 1)} died childless. ${N(c.by)}, a cousin, became ${title(c.realm, c.by)} of ${Rs(c.realm)}.`,
          () => S`${Rs(c.realm)} went to ${N(c.by)}, a cousin of ${N(a, 1)}.`
        ]); },
        seize: (c) => say('seize', [
          J(() => S`There being no heir, ${N(c.by)} walked into the hall at ${T(H.towns[c.capId])} and sat down in the chair. Nobody moved ${him(c.by)}. A new house rules ${Rs(c.realm)}.`),
          J(() => S`${N(c.by)}, lately commander of the guard, was chosen as ${title(c.realm, c.by)} of ${Rs(c.realm)} by the guard.`),
          J(() => S`The old line of ${Rl(c.realm)} was finished. After ${num(3 + r.int(17))} days of talk the crown went to ${N(c.by)}, who had done the least talking.`),
          J(() => S`The crown of ${Rs(c.realm)} lay on a cushion all winter, there being no heir to put under it. In spring it went to ${N(c.by)}.`),
          J(() => S`Eleven people claimed the crown of ${Rs(c.realm)}, and none of them could prove it. ${N(c.by)}, who had not claimed it, was made ${title(c.realm, c.by)}.`),
          J(() => S`${N(c.by)} became ${title(c.realm, c.by)} of ${Rs(c.realm)} with no right to it at all, and said so at the feast. It was thought refreshing.`),
          J(() => S`The family that ruled ${Rs(c.realm)} had run out. The keys were given to ${N(c.by)} for safe keeping, and never asked for again.`),
          J(() => S`Nobody was left of the old house of ${Rs(c.realm)} but a great-aunt, who declined. ${N(c.by)} did not.`),
          () => S`The old line of ${Rl(c.realm)} was finished, and ${N(c.by)} began a new one.`,
          () => S`${Rs(c.realm)} had no heir. ${N(c.by)} took the crown and kept it.`,
          () => S`A new house came to power in ${Rs(c.realm)}, with ${N(c.by)} at the head of it.`,
          () => S`With no heir in ${Rs(c.realm)}, the lords chose ${N(c.by)} as ${title(c.realm, c.by)}.`
        ]),
        elect: (c) => say('elect', [
          () => S`${N(c.by)} was elected ${title(c.realm, c.by)} of ${Rl(c.realm)}, by ${num(2 + r.int(6))} votes.`,
          J(() => S`${Rl(c.realm)} chose ${N(c.by)} to speak for it. ${She(c.by)} was ${traitWord(c.by)}, which was thought to be a change.`),
          () => S`${Rl(c.realm)} chose ${N(c.by)} as ${title(c.realm, c.by)}.`
        ]),
        death: (c) => {
          const p = c.by, R = c.realm, ti = [TN(R, p)], a = Y - p.born, len = c.len, reign = len < 1 ? 'less than a year' : years(len);
          const how = { murder: () => say('d-mur', [() => S`was stabbed at dinner by ${r.pick(['a cousin', 'a steward', 'two of the guests'])}`, J(() => S`was found at the foot of a tower that ${he(p)} had no reason to climb`), J(() => S`died of a mushroom`), () => S`was murdered`, () => S`was smothered in bed`]), battle: () => say('d-bat', [() => S`was killed in the fighting`, () => S`died of wounds taken in the war`]), plague: () => say('d-pl', [J(() => S`died of the sickness like everybody else`), () => S`died of the sickness`]), old: () => say('d-old', [J(() => S`died of being ${a}`), J(() => S`died, aged ${a}, correcting a secretary`), () => S`died in bed at ${a}`, () => S`died at ${a}`]), fever: () => S`died of a fever at ${a}`, fall: () => say('d-fall', [J(() => S`fell from a wall ${he(p)} was inspecting`), J(() => S`fell through ice at ${a}`), () => S`was killed by a fall`]), chill: () => say('d-chill', [J(() => S`took a chill at a funeral and was the next one`), () => S`died of a chill at ${a}`]), feast: () => say('d-feast', [J(() => S`died at table, at ${a}, on the ninth course`), () => S`died in the night of a feast day, at ${a}`]), horse: () => say('d-horse', [J(() => S`was thrown by a horse ${he(p)} had been told about`), () => S`was thrown from a horse and killed`]), stairs: () => say('d-stairs', [J(() => S`fell down the stairs at ${a}, and people were careful to say \u201cfell\u201d`), () => S`died of a fall on the stairs, at ${a}`]), rope: () => S`was hanged` }[c.how];
          const epi = p.epithet ? say('epi', [() => S` People called ${him(p)} ${p.epithet}.`, () => S` ${She(p)} is remembered as ${full(p)} ${p.epithet}.`]) : [];
          return [...say('death', [() => S`${ti} of ${Rs(R)} ${how ? how() : 'died'}, after ruling for ${reign}.`, () => S`${ti} ${how ? how() : 'died'}. ${She(p)} had ruled ${Rs(R)} for ${reign}.`, J(() => S`${ti} ${how ? how() : 'died'}. The coins with ${his(p)} face on them had only just been finished.`, len < 3)]), ...epi];
        },
        wed: (c) => say('wed', [
          J(() => S`${N(c.a)} of ${Rs(c.realm)} married ${N(c.b)} of ${Rs(c.other)}. The two realms swore friendship, and each kept a copy.`),
          J(() => S`A wedding joined the houses of ${Rl(c.realm)} and ${Rl(c.other)}. ${N(c.a)} and ${N(c.b)} had met once before and got on tolerably.`),
          J(() => S`${N(c.b)} of ${Rs(c.other)} came over the border to marry ${N(c.a)} of ${Rs(c.realm)}, with ${num(12 + r.int(8))} carts of linen and a treaty.`),
          () => S`${N(c.a)} of ${Rs(c.realm)} married ${N(c.b)} of ${Rs(c.other)}, and the two realms swore friendship.`
        ]),
        swear: (c) => { const t = c.town, R = c.realm; const why = { famine: () => S`It had come out of the hunger with nothing left to bargain with.`, plague: () => S`Half its houses were empty, and ${Rs(R)} had bread.`, pirate: () => S`${Rs(R)} had warships, and the pirates had been closer.`, kin: () => say('kin', [J(() => S`They spoke the same language and already owed each other money.`), J(() => S`The terms were easy: one tax, one festival, and no soldiers in the inns.`), J(() => S`${TN(R, c.by)} had asked nicely. The army had only been standing there.`), () => S`They spoke the same language, and the terms were easy.`, () => S`It had been free for ${years(c.age)}.`]), fear: () => say('fear', [J(() => S`The vote was held with ${TN(R, c.by)}\u2019s horsemen in the square.`), J(() => S`It was put to the town as a choice.`), () => S`The town had ${about(c.pop)} people, and the army had more.`]) }[c.why]; return [...say('swear', [() => S`${T(t)} swore itself to ${Rl(R)}.`, () => S`${T(t)} joined ${Rl(R)} without a fight.`, J(() => S`The gates of ${T(t)} were opened to ${TN(R, c.by)} of ${Rs(R)}, from the inside.`)]), ' ', ...why()]; },
        take: (c) => { const at = site(c.link); return say('take', [
          () => S`${TN(c.realm, c.by)} of ${Rs(c.realm)} took ${T(c.town)} by force${at ? S`, after beating its militia ${at}` : ''}. ${about(c.dead)} dead.`,
          J(() => S`${T(c.town)} had always been its own master. The army of ${Rl(c.realm)} explained otherwise in ${num(2 + r.int(8))} days, and ${about(c.dead)} people died of the explanation.`),
          J(() => S`${Rl(c.realm)} conquered ${T(c.town)}. The town council met one last time and minuted its objection.`),
          () => S`${Rl(c.realm)} conquered ${T(c.town)}, a free town of ${about(c.pop)} people.`,
          () => S`${T(c.town)} lost its freedom to ${TN(c.realm, c.by)} of ${Rs(c.realm)}, and ${about(c.dead)} of its people in the attempt to keep it.`
        ]); },
        balk: (c) => { const at = site(c.link); return say('balk', [
          J(() => S`${TN(c.realm, c.by)} marched on ${T(c.town)} and was sent home. The town rang its bells until people asked it to stop.`),
          J(() => S`${T(c.town)} beat off the army of ${Rl(c.realm)}. ${about(c.dead)} were killed, and a local festival dates from it.`),
          J(() => S`${Rl(c.realm)} besieged ${T(c.town)} until autumn. The town was hungry, but the army was hungrier, and it left.`),
          () => S`${T(c.town)}, a free town, beat off ${TN(c.realm, c.by)} of ${Rs(c.realm)}${at ? S` ${at}` : ''}. ${about(c.dead)} were killed.`
        ]); },
        war: (c) => {
          const k = c.cause, A1 = c.realm, B1 = c.other, q = c.war;
          const why = { claim: () => say('w-claim', [() => S`${T(k.town)} had been lost in ${k.ev >= 0 ? E(k.ev, String(k.since)) : String(k.since)}, and ${TN(A1, c.by)} meant to have it back.`, () => S`${TN(A1, c.by)} wanted ${T(k.town)}, which had been out of ${his(c.by)} family\u2019s hands since ${k.ev >= 0 ? E(k.ev, String(k.since)) : String(k.since)}.`, () => S`It was about ${T(k.town)}, taken from ${Rs(A1)} ${years(Y - k.since)} before.`, J(() => S`Every map in ${Rs(A1)} still showed ${T(k.town)} as its own. It had been gone since ${k.ev >= 0 ? E(k.ev, String(k.since)) : String(k.since)}.`)]),
            toll: () => say('w-toll', [() => S`${T(k.town)} sits on the mouth of ${F(k.river)} and charged every boat from ${T(k.up)}. This year it charged double.`, () => S`${T(k.up)} is upstream on ${F(k.river)} and ${T(k.town)} is at the mouth of it, and the tolls had become an insult.`, () => S`Nothing left ${T(k.up)} by water without paying ${T(k.town)}, at the mouth of ${F(k.river)}.`]),
            mine: () => say('w-mine', [J(() => S`${T(k.town)} had ${k.metal}. ${Rs(A1)} had an army.`), () => S`It was over the ${k.metal} at ${T(k.town)}.`, () => S`${TN(A1, c.by)} had seen what the ${k.metal} of ${T(k.town)} was worth.`]),
            grain: () => say('w-grain', [() => S`${Rs(A1)} had starved in ${E(k.ev, String(evYear(k.ev)))} while the barns at ${T(k.town)} were full.`, () => S`After the hunger of ${E(k.ev, String(evYear(k.ev)))} the army was the only thing in ${Rs(A1)} still being fed, and it was sent toward ${T(k.town)}, where there was corn.`]),
            creed: () => say('w-creed', [() => S`${TN(A1, c.by)} held ${k.creed.tenet}, and that ${Rs(B1)} could be made to agree.`, () => S`${Rs(A1)} followed ${k.creed.name}, and ${Rs(B1)} did not.`]),
            kin: () => S`${Rs(B1)} was ruled by a child, and ${TN(A1, c.by)} remembered being related to it.`,
            split: () => say('w-split', [J(() => S`They had been one country until ${E(k.ev, String(evYear(k.ev)))}, and each side still had the other\u2019s furniture.`), () => S`They had been one country until ${E(k.ev, String(evYear(k.ev)))}.`, () => S`${TN(A1, c.by)} had never accepted the parting of ${E(k.ev, String(evYear(k.ev)))}.`, () => S`It was ${years(Y - evYear(k.ev))} since ${E(k.ev, 'the parting')}, and neither court would use the other\u2019s titles.`]),
            pass: () => say('w-pass2', [J(() => S`Whoever holds ${F(k.pass)} decides who eats on both sides of it.`), () => S`Both wanted ${F(k.pass)}, the only good road between them.`]),
            quarrel: () => say('w-q', [() => S`The cause was ${k.thing.text}.`, () => S`It began with ${k.thing.text}.`, () => S`The two courts had been looking for a reason, and found ${k.thing.text}.`]) }[k.k]();
          return [...say('war', [
            () => S`${Rl(A1)} went to war with ${Rl(B1)}. ${why}`,
            () => S`War between ${Rl(A1)} and ${Rl(B1)}. ${why}`,
            () => S`${why} ${why.some((z) => z && z.k === 'person' && z.id === c.by.id) ? She(c.by) : TN(A1, c.by)} sent ${N(c.general)} with the army, and it was war with ${Rl(B1)}.`,
            () => S`${N(c.general)} crossed into ${Rl(B1)} with the army of ${Rl(A1)}. ${why}`
          ]), ...say('war2', [() => S` It is called ${W(q)}.`, () => S` This was ${W(q)}.`])];
        },
        fell: (c) => { const at = site(c.info), g = c.general, O = c.realm, t = c.town, D = c.other, sea = heldS(c.info), hf = c.heldFor, big = rankWord(c.rank); return [...say('fell', [
          () => S`${T(t)} fell to ${Rl(O)}${at ? S` after a battle ${at}` : ''}. ${about(c.dead)} were killed.`,
          [at && !sea, () => S`The two armies met ${at}. ${Rs(O)} had the better of it, and ${T(t)} opened its gates the next morning.`],
          [at && sea, () => S`${Rs(O)} won a battle ${at} and landed its army outside ${T(t)}, which surrendered.`],
          J(() => S`${N(g || c.by)} took ${T(t)} for ${Rl(O)}, by a drain.`, g), J(() => S`${N(g || c.by)} took ${T(t)} for ${Rl(O)}, with ladders, at breakfast.`, g), J(() => S`${N(g || c.by)} took ${T(t)} for ${Rl(O)}, by paying the gatekeeper.`, g && c.walls),
          [g, () => S`${N(g || c.by)} took ${T(t)} for ${Rl(O)}, ${r.pick(['after a siege of forty days', 'in fog', 'in the rain', 'on the second attempt', 'by night', 'before the harvest was in'])}.`],
          J(() => S`${Rl(O)} took ${T(t)} back from ${Rs(D)}. The town got out its old flags, which it had kept.`, c.before),
          [c.before, () => S`${Rl(O)} took ${T(t)} back from ${Rs(D)}${hf > 1 ? S`, who had held it for ${years(hf)}` : ''}.`],
          [hf > 60, () => S`${T(t)} had belonged to ${Rs(D)} for ${years(hf)}. This year ${Rs(O)} took it.`],
          [big, () => S`${Rl(O)} took ${T(t)}, ${big}, with about ${about(c.pop)} people in it.`],
          [c.walls, () => S`The walls of ${T(t)} were breached in the ${r.pick(['third', 'fifth', 'seventh'])} week, and ${Rl(O)} had the town.`],
          [c.changes > 2, () => S`${T(t)} changed hands for the ${ORD[Math.min(10, c.changes)]} time and was now ${Rs(O)}\u2019s.`],
          () => S`${Rl(O)} captured ${T(t)} from ${Rl(D)}, at a cost of ${about(c.dead)} lives between them.`
        ]), ...(c.sack ? say('sack', [() => S` It was sacked for ${num(2 + r.int(4))} days.`, J(() => S` The soldiers were let loose in it, and there was little left to govern.`), () => S` It was sacked.`, () => S` Much of it was burned.`]) : []), ...(c.cap ? say('capt', [() => S` It was the capital.`, () => S` ${Rs(D)} had been ruled from it.`]) : []), ...(c.fell ? S` ${N(c.fell)}, who commanded, did not live to see it.` : [])]; },
        held2: (c) => { const at = site(c.info), t = c.town; return [...say('held2', [
          () => S`${Rl(c.realm)} attacked ${T(t)} and was thrown back${at ? S` ${at}` : ''}. ${about(c.dead)} died and nothing moved.`,
          [at, () => S`A battle ${at}: ${about(c.dead)} dead. ${Rs(c.other)} kept ${T(t)}.`],
          J(() => S`${T(t)} held out against ${Rl(c.realm)}. ${TN(c.other, c.by)} sent the defenders a letter of thanks and a pig.`),
          J(() => S`${N(c.general || c.by)} lost ${about(c.dead * 0.6)} men in front of ${T(t)} and wrote home that it had been instructive.`, c.general),
          () => S`${T(t)} held out against ${Rl(c.realm)}${c.walls ? ' behind its walls' : ''}.`
        ]), ...(c.fell ? S` ${N(c.fell)}, the general, was among the dead.` : [])]; },
        peace: (c) => { const q = c.war, A1 = c.realm, B1 = c.other, len = Math.max(1, Y - q.from), kept = c.kept.length ? join(c.kept.slice(0, 3).map((t) => T(t))) : null, Wq = [W(q, 1)];
          if (c.drift) return S`${Wq} stopped, because ${Rs(A1)} and ${Rs(B1)} no longer had a border to fight over.`;
          return kept ? say('peace1', [
            () => S`${Wq} ended after ${years(len)}. ${Rl(A1)} kept ${kept}, and about ${about(q.dead)} people had died for it.`,
            J(() => S`Peace between ${Rl(A1)} and ${Rl(B1)}. ${kept} changed hands for good, or for ${years(c.truce)}, which is what was signed.`),
            () => S`${Rl(B1)} gave up ${kept} and ${Wq} was over. The dead came to ${about(q.dead)}.`,
            () => S`${Wq} was over. ${Rs(A1)} had ${kept}, and a truce was sworn for ${years(c.truce)}.`,
            J(() => S`The treaty that ended ${Wq} gave ${kept} to ${Rs(A1)}. Both sides signed it in the wrong place.`),
            () => S`${Rs(B1)} asked for terms. ${kept} went to ${Rs(A1)}, and ${Wq} was finished at a cost of about ${about(q.dead)} lives.`
          ]) : say('peace0', [
            () => S`${Wq} ended after ${years(len)} with every border where it had been. About ${about(q.dead)} people were dead.`,
            J(() => S`${Rl(A1)} and ${Rl(B1)} made peace. Asked what had been settled, both sides said \u201chonour\u201d. The dead came to ${about(q.dead)}.`),
            () => S`Both treasuries were empty, so ${Wq} was over. A truce was sworn for ${years(c.truce)}.`,
            () => S`${Wq} stopped. ${about(q.dead)} people had died and no town had changed hands.`
          ]); },
        fall: (c) => { const R = c.realm, len = Math.max(1, Y - R.founded);
          if (c.why === 'conquest') return [...say('fall', [
            () => S`That was the end of ${Rl(R)}, ${years(len)} after it began. What was left of it went to ${Rl(c.other)}.`,
            () => S`${Rl(R)} was swallowed whole by ${Rl(c.other)}. It had lasted ${years(len)}.`,
            J(() => S`${Rl(c.other)} finished ${Rl(R)}. The seals were broken, the archive was used to light stoves, and ${years(len)} of it were over.`),
            () => S`${Rl(R)}, founded in ${E(R.rise, String(R.founded))}, was no more. ${Rl(c.other)} had all of it.`,
            [R.peak > 5, () => S`${Rl(R)} had once held ${num(R.peak)} towns. It now held none, and its name was taken off the milestones by ${Rl(c.other)}.`]
          ]), ...(c.fate === 'dead' || !c.by ? say('fate0', [() => S` ${c.by ? TN(R, c.by) : 'Its last ruler'} died with it.`, () => S` ${c.by ? TN(R, c.by) : 'Its last ruler'} was killed.`]) : c.fate === 'exile' ? say('fate1', [J(() => S` ${TN(R, c.by)} went into exile and dined out on it.`), () => S` ${TN(R, c.by)} went into exile.`]) : c.fate === 'pension' ? say('fate2', [J(() => S` ${TN(R, c.by)} was given a pension and a small house facing the wrong way.`), () => S` ${TN(R, c.by)} was given a pension.`]) : say('fate3', [J(() => S` ${TN(R, c.by)} took vows, and is said to have been good at it.`), () => S` ${TN(R, c.by)} was sent to a cloister.`]))];
          return S`${Rl(R)} ceased, ${years(len)} after it began. There was no longer anyone in it.`; },
        union: (c) => [...S`${TN(c.other, c.dead, 1)} left no child, and the marriage of ${E(c.causesWed, String(evYear(c.causesWed)))} came due. ${Rl(c.other)} passed whole to ${TN(c.realm, c.by)} of ${Rs(c.realm)}.`, ...maybe(1, 'union', [J(() => S`Nobody was killed, which historians still find suspicious.`), J(() => S`The only casualty was a clerk, who had to redraw everything.`)])],
        free: (c) => [...say('free', [
          J(() => S`${T(c.town)} broke away from ${Rl(c.realm)} and went back to minding its own business.`),
          () => S`${N(c.by)} turned the garrison of ${Rl(c.realm)} out of ${T(c.town)}. Since then the town has belonged to itself.`,
          () => S`${T(c.town)}, led by ${N(c.by)}, freed itself from ${Rl(c.realm)}.`
        ]), ...revoltWhy(c.why, c.realm, c.town)],
        crush: (c) => [...say('crush', [
          () => S`${T(c.town)} rose against ${Rl(c.realm)} under ${N(c.by)}. It was put down inside a month, with ${about(c.dead)} dead.`,
          J(() => S`${N(c.by)} led a rising at ${T(c.town)}. ${TN(c.realm, c.ruler)} put it down, hanged the leaders, and lowered the tax the following year.`),
          () => S`A revolt at ${T(c.town)} was broken by ${TN(c.realm, c.ruler)} of ${Rs(c.realm)}. ${about(c.dead)} people were killed.`,
          () => S`${N(c.by)} tried to take ${T(c.town)} out of ${Rl(c.realm)}, and failed. ${about(c.dead)} dead.`
        ]), ...revoltWhy(c.why, c.realm, c.town)],
        seat: (c) => (c.why === 'taken' ? say('seat1', [J(() => S`${TN(c.realm, c.by)} moved the court of ${Rs(c.realm)} to ${T(c.town)}, there being no choice about it.`), () => S`${T(c.town)} became the capital of ${Rl(c.realm)}, ${T(c.from)} now being somebody else\u2019s.`, () => S`The court of ${Rs(c.realm)} fled from ${T(c.from)} to ${T(c.town)}.`]) : S`With ${T(c.from, 1)} gone, ${T(c.town)} became the seat of ${Rl(c.realm)}.`)
      };
      const Cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
      const P0 = (id) => H.persons[id];
      const blowWord = (k) => ({ flood: 'flood', plague: 'sickness', famine: 'hunger', quake: 'earthquake', eruption: 'eruption' }[k] || 'fighting');
      function oldWord(e) { if (!e) return []; if (e.kind === 'plague') return S`${E(e.id, 'the sickness of ' + e.year)}`; if (e.kind === 'fall') return S`${E(e.id, 'the troubles of ' + e.year)}`; return S`${E(e.id, 'the war that ended in ' + e.year)}`; }
      const TW = { warlike: ['fond of drums', 'quick to the sword'], cautious: ['careful', 'slow to say yes'], builder: ['never without a plan of something', 'interested in stone'], miserly: ['close with money', 'known to count candles'], generous: ['open-handed', 'easy to ask'], pious: ['devout', 'often at prayer'], learned: ['a great reader', 'fond of footnotes'], idle: ['a late riser', 'not in a hurry'], cruel: ['cold', 'not much visited'], charming: ['good company', 'easy to like'], stubborn: ['hard to argue with', 'seldom wrong in public'], sickly: ['often unwell', 'pale'], proud: ['tall in the saddle', 'particular about titles'] };
      function traitWord(p) { return r.pick(TW[p.traits[0]] || ['quiet']); }
      function revoltWhy(k, R, t) { const pe = w.peoples[t.people].name.text; return { famine: () => say('r-fam', [() => S` The barns had been empty and the tax had been collected anyway.`, () => S` People there were hungry, and the officers were not.`]), tongue: () => say('r-ton', [J(() => S` They had never spoken the language the orders came in.`), () => S` The people there are ${pe}, and the crown was not.`, () => S` The ${pe} there had their own laws, and wanted them back.`, J(() => S` The judges had needed interpreters, and the interpreters had been bribed.`), () => S` It is ${pe} country, and had never felt like anything else.`]), levy: () => say('r-lev', [J(() => S` The war had taken their sons, and then come back for the horses.`), () => S` It was the third levy in as many years.`, () => S` They would send no more men to the war.`]), far: () => say('r-far', [J(() => S` The capital was a long way off, and had seemed further each year.`), () => S` Letters from the capital took ${num(3 + r.int(6))} weeks.`]), tax: () => say('r-tax', [J(() => S` It began with a tax on ${r.pick(['beards', 'second cousins at weddings', 'sneezing'])}.`), () => S` It began with a tax on ${r.pick(['chimneys', 'salt', 'bread ovens', 'windows', 'mules', 'candles'])}.`]) }[k](); }

      /* join text, fix capitals at sentence starts, collect references */
      function finish(parts) {
        const o = []; let start = true;
        for (const q of parts) {
          if (q === undefined || q === null || q === '') continue;
          if (typeof q === 'string') { let s = start ? q.replace(/^(\s*[\u201c]?)([a-z])/, (_, a, b) => a + b.toUpperCase()) : q; s = s.replace(/([.!?]\u201d? )([a-z])/g, (_, a, b) => a + b.toUpperCase()); if (s.trim()) start = /[.!?]\u201d?\s*$/.test(s); if (o.length && typeof o[o.length - 1] === 'string') o[o.length - 1] += s; else o.push(s); }
          else { const z = Object.assign({}, q); if (start) z.s = z.s.charAt(0).toUpperCase() + z.s.slice(1); start = false; o.push(z); }
        }
        return o;
      }

      function tell(kind, c, hist) {
        H = hist; Y = c.year; if (kind === 'union') { c.causesWed = c.realm.kin[c.other.id]; }
        const parts = finish(K[kind](c)); refs = [];
        for (const q of parts) if (typeof q === 'object' && !refs.some((z) => z.k === q.k && z.id === q.id)) refs.push({ k: q.k, id: q.id, m: q.m });
        return { parts, refs };
      }

      tell.plagueName = () => fevers.length ? fevers.pop() : 'the old fever';
      tell.creed = (kind) => { const pool = (CREEDS[{ fell: 'war', take: 'war', crush: 'war' }[kind] || kind] || CREEDS.other).concat(CREEDS.other).filter((q) => !creedUsed.has(q[0])); const q = pool.length ? pool[Math.min(pool.length - 1, r.int(2))] : ['the Old Quiet', 'that enough had been said']; creedUsed.add(q[0]); return { name: q[0], tenet: q[1] }; };
      const QUARRELS = (a, b) => [
        ['War of the Boundary Stone', `a boundary stone between ${a} and ${b} that had moved in the night`], ['War of the Bell', `a bell cast for ${a} and hung, by some mistake, in ${b}`], ['Goose War', `the right to graze geese on the common land between ${a} and ${b}`],
        ['War of the Bad Horse', 'a horse, sold as sound'], ['War of the Wrong Map', `a map that showed ${b} in the wrong colour`], ['Eel War', 'the price of eels'], ['Dowry War', 'a dowry paid partly in cheese'], ['Ditch War', `a ditch near ${b}, and whose job it was`],
        ['War of the Letter', 'a letter that left out two of the titles'], ['Hat War', 'a hat, not removed'], ['War of the Apple Tree', `an apple tree on the road from ${a} to ${b}, and which side the apples fell`], ['War of the Portrait', 'a portrait, said to be a good likeness'],
        ['Ferry War', `a ferry at ${b} that would not wait`], ['War of the Two Judges', `a thief caught at ${b} and sentenced in ${a}`], ['Honey War', `bees from ${a} that had settled at ${b}`], ['War of the Lost Hawk', 'a hawk, borrowed and not returned']
      ];
      tell.quarrel = (link) => {
        const L = QUARRELS(link.from.names[0].text, link.to.names[0].text).filter((q) => !quarrelUsed.has(q[0])); const q = L.length ? r.pick(L) : ['War of the Old Grudge', 'an old grudge, polished yearly']; quarrelUsed.add(q[0]); return { title: q[0], text: q[1] };
      };
      const POOL = { grain: ['Hungry War', 'Bread War', 'War of the Empty Barns'], split: ['Divided War', 'War of the Two Courts', 'Cousins\u2019 War', 'War of the Torn Flag', 'War of the Second Crown'], kin: ['Cradle War', 'War of the Guardians'] };
      tell.warName = (q, hist) => {
        const c = q.cause, nm = (t) => t.names[0].text, taken = new Set(hist.wars.map((z) => z.name)), pool = (POOL[c.k] || []).slice(); let list;
        if (c.k === 'claim') list = [`War for ${nm(c.town)}`]; else if (c.k === 'toll') list = [`${c.river.name.text} Toll War`, `War of ${nm(c.town)} Water`]; else if (c.k === 'mine') list = [`${Cap(c.metal)} War`, `${nm(c.town)} ${Cap(c.metal)} War`]; else if (c.k === 'creed') list = [`War of ${c.creed.name}`]; else if (c.k === 'pass') list = [`${c.pass.name.text} Pass War`]; else if (c.k === 'quarrel') list = [c.thing.title]; else list = pool.length ? pool : ['Border War'];
        for (const b of list) if (!taken.has('the ' + b)) { q.base = b; return 'the ' + b; }
        const b = list[0], n = hist.wars.filter((z) => z.base === b).length + 1; q.base = b; return 'the ' + (ORD[n] ? Cap(ORD[n]) : 'Last') + ' ' + b;
      };
      return tell;
    }

    A.chronicle = { teller, TITLE, nameAt, full, title, commas, num, about, WORK, ROMAN };
  };
  (root.ATLAS_PARTS = root.ATLAS_PARTS || []).push(factory);
  factory(root.ATLAS = root.ATLAS || {});
  if (typeof module !== 'undefined') module.exports = root.ATLAS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
