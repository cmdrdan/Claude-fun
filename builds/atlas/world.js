/* Atlas of nowhere: puts the stages in order.
   grow(word) is a generator: it yields after each slice of work, so it can run
   in a worker or in small steps on the page, and always returns the same world. */
(function (root) {
  const factory = function world(A) {
    'use strict';
    const { rng } = A.core;
    const clean = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 40) || 'nowhere';
    const COMPASS = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];

    function* grow(word, opt) {
      const seed = clean(word), w = yield* A.land.build(seed, opt), P = A.places;
      const r = rng(seed + '/places');
      w.word = seed;
      // the wind is named for where it comes from
      w.windName = COMPASS[(Math.round(w.wind.a / (A.core.TAU / 8)) + 4) % 8];
      yield { stage: 'ground', w }; w.features = P.makeFeatures(w); yield { stage: 'names' };
      w.deposits = P.deposits(w, r);
      w.peoples = P.peoples(w, r, seed);
      w.register = A.tongue.register(); w.wordUse = {};
      // the island itself is named first, by the people with the most land
      const share = w.peoples.map(() => 0); for (let i = 0; i < w.mesh.n; i++) if (!w.sea[i] && w.peopleOf[i] >= 0) share[w.peopleOf[i]]++;
      const lead = share.indexOf(Math.max(...share)), L = w.peoples[lead].tongue, truth = new Set();
      const mean = { t: 0, r: 0, n: 0, wood: 0, dry: 0, hi: 0 }; for (let i = 0; i < w.mesh.n; i++) if (!w.sea[i]) { mean.n++; mean.t += w.temp[i]; mean.r += w.rain[i]; if (w.wood[i] > 0.42) mean.wood++; if (w.biome[i] === 9 || w.biome[i] === 10 || w.biome[i] === 12) mean.dry++; if (w.surf[i] > 500) mean.hi++; }
      mean.t /= mean.n; mean.r /= mean.n; w.mean = mean;
      truth.add('wind'); if (mean.t < 7) truth.add('cold'); if (mean.t > 14) truth.add('warm'); if (mean.r > 1000) truth.add('rain'); if (mean.r > 900) truth.add('green'); if (mean.dry / mean.n > 0.3) { truth.add('dry'); truth.add('red'); truth.add('sun'); } if (mean.wood / mean.n > 0.35) truth.add('wood'); if (mean.hi / mean.n > 0.22) truth.add('high'); if (w.volcano >= 0) { truth.add('fire'); truth.add('smoke'); } if (w.lands.length > 4) truth.add('lost');
      w.name = P.coin(w, r, w.register, L, truth, ['land', 'island'], { wind: 0.6, lost: 0.5, wood: 0.8 }, { max: 9 }) || { text: 'Nowhere', keys: [], gloss: 'Nowhere', tongue: lead };
      P.nameFeatures(w, r, w.register); yield { stage: 'names' };
      yield* A.history.run(w, seed);
      pack(w); return w;
    }

    /* keep only plain data, so the world can cross from a worker to the page */
    function pack(w) {
      for (const p of w.peoples) { const L = p.tongue; p.tongue = { family: L.pi, mother: L.proto.prof.name, rules: L.rules, headFirst: L.headFirst, words: Object.fromEntries(A.tongue.MEAN.map((k) => [k, L.word(k)])), roots: Object.fromEntries(A.tongue.MEAN.map((k) => [k, L.proto.words[k].join('').toLowerCase()])) }; }
      delete w.register; delete w.wordUse; delete w.spineOf; delete w.nearness;
      for (const t of w.history.towns) { delete t.last; delete t.heldAt; delete t.fed; delete t.fedBy; delete t.project; }
      for (const c of w.history.wars) { const k = c.cause; c.cause = { k: k.k, town: k.town ? k.town.id : -1 }; }
      for (const R of w.history.realms) delete R.last;
      for (const q of w.history.plagues) delete q.army;
      return w;
    }

    // run to the end at once, for tests
    function make(word, opt) { const g = grow(word, opt); let s; do s = g.next(); while (!s.done); return s.value; }

    A.world = { grow, make, clean };
  };
  (root.ATLAS_PARTS = root.ATLAS_PARTS || []).push(factory);
  factory(root.ATLAS = root.ATLAS || {});
  if (typeof module !== 'undefined') module.exports = root.ATLAS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
