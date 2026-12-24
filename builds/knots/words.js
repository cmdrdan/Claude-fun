/* The knot bench: what it says. Text only, made from the results of core.js,
 * kept apart so that it can be checked. One word for one thing, always:
 *   rope, crossing, swap, stretch, plain ring, loosen, paint, tidy.
 */
(function () {
  'use strict';
  const SUB = '\u2080\u2081\u2082\u2083\u2084\u2085\u2086\u2087\u2088\u2089';
  const sub = (k) => String(k).split('').map((c) => SUB[+c]).join('');
  const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  const count = (n) => (n < NUMBERS.length ? NUMBERS[n] : String(n));
  const ORDER = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
  const nth = (n) => ORDER[n] || n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th');
  const plural = (n, w) => count(n) + ' ' + w + (n === 1 ? '' : 's');
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const NAMES = { '3_1': 'trefoil', '4_1': 'figure-eight knot', '5_1': 'cinquefoil', '5_2': 'three-twist knot', '6_1': 'stevedore knot', '7_1': 'septafoil', '7_4': 'endless knot', '8_18': 'carrick mat' };
  // How many different knots need exactly this many crossings (sums and mirror images not counted): OEIS A002863.
  const HOW_MANY = { 3: 1, 4: 1, 5: 2, 6: 3, 7: 7, 8: 21, 9: 49, 10: 165, 11: 552, 12: 2176, 13: 9988, 14: 46972, 15: 253293, 16: 1388705, 17: 8053393, 18: 48266466, 19: 294130458 };
  const big = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');

  const symbol = (name) => { const [a, b] = name.split('_'); return a + sub(b); };
  function part(p, article) { // {name, hand} -> "a right-handed trefoil", "the figure-eight knot", "knot 7_6"
    const nick = NAMES[p.name];
    if (!nick) return 'knot ' + symbol(p.name) + (p.hand < 0 ? ' in the mirror' : '');
    const hand = p.name === '3_1' ? (p.hand < 0 ? 'left-handed ' : 'right-handed ') : '';
    const tail = p.name !== '3_1' && p.hand < 0 ? ' in the mirror' : '';
    return (article ? article + ' ' : '') + hand + nick + tail;
  }
  function list(xs, word) { return xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' ' + (word || 'and') + ' ' + xs[xs.length - 1]; }
  function sumName(parts) {
    const k = parts.map((p) => p.name + p.hand).join();
    if (k === '3_11,3_11' || k === '3_1-1,3_1-1') return 'granny knot';
    if (k === '3_11,3_1-1') return 'square knot';
    return null;
  }

  // The heading for a result: short.
  function title(id) {
    if (id.status === 'ring') return 'A plain ring';
    if (id.status === 'toobig') return 'Too much for me';
    if (id.status === 'unknown') return 'I cannot tell';
    if (id.status === 'named') {
      const o = id.options[0];
      if (o.length === 1) return cap(NAMES[o[0].name] ? (o[0].name === '3_1' ? part(o[0], 'A').replace('A ', 'a ') : 'the ' + NAMES[o[0].name]) : 'knot ' + symbol(o[0].name));
      const s = sumName(o);
      return s ? 'The ' + s : cap(count(o.length)) + ' knots on one rope';
    }
    if (id.status === 'shared') return 'One of ' + count(new Set(id.options.map((o) => o.map((p) => p.name).join())).size === 1 ? 2 : id.options.length) + ' knots';
    if (id.parts.length > 1) return cap(count(id.parts.length)) + ' knots on one rope';
    return 'A knot past my list';
  }

  // One or two sentences saying what was found.
  function verdict(id) {
    const from = id.start, tidy = id.n;
    if (id.status === 'ring') return from === 0 ? 'It never crosses itself, so there was nothing to undo.' : 'It had ' + plural(from, 'crossing') + ', and it was not knotted at all. Moving the rope was enough: nothing was cut or swapped.';
    if (id.status === 'toobig') return 'That tangle still has more than 60 crossings after tidying. Try a smaller one.';
    if (id.status === 'unknown') return 'Every test I have gives the answer a plain ring would give, yet I could not undo it. ' + unknotNote(tidy);
    const settle = 'However you pull it, ' + (id.exact ? plural(id.least, 'crossing') + ' will always be left.' : 'at least ' + plural(Math.max(3, id.least), 'crossing') + ' will always be left.');
    if (id.status === 'named') {
      const o = id.options[0];
      if (o.length > 1) return 'It is ' + list(o.map((p) => part(p, 'a')), 'and') + ', one after the other. ' + settle;
      const p = o[0], [n, i] = p.name.split('_').map(Number);
      let s = '';
      if (p.name === '3_1') s = 'The simplest real knot. ';
      else if (NAMES[p.name]) s = 'Number ' + symbol(p.name) + ' in the list of knots. ';
      else s = 'The ' + nth(i) + ' in the list of ' + HOW_MANY[n] + ' knots that need ' + count(n) + ' crossings. ';
      if (p.hand < 0 && p.name !== '3_1') s += 'Yours is the mirror image of the one in the list. ';
      return s + settle;
    }
    if (id.status === 'shared') {
      const names = new Set(id.options.map((o) => o.map((p) => p.name).join()));
      if (names.size === 1) return 'It is ' + part({ name: id.options[0][0].name, hand: 1 }) + ' or its mirror image. My tests give the same answer for both, so I will not guess.';
      return 'It is ' + list(id.options.map((o) => list(o.map((p) => part(p, 'the')), 'with')), 'or') + '. My tests give the same answer for each, so I will not guess.';
    }
    if (id.parts.length > 1) return 'At least one of them is past my list, which stops at ten crossings. ' + settle;
    const n = id.least;
    if (id.status === 'maybe') return 'It is certainly knotted. It passes every test the way ' + list(id.options.map((o) => list(o.map((q) => part(q, 'the')), 'with')), 'or') + ' would, but a knot past my list could do that too.';
    return 'It is certainly knotted. ' + settle + (id.exact && HOW_MANY[n] ? ' My list stops at ten: there are ' + big(HOW_MANY[n]) + ' different knots that need ' + count(n) + '.' : ' My list stops at ten.');
  }
  const unknotNote = (n) => (n <= 24
    ? 'For knots of up to 24 crossings it has been checked by computer that only a plain ring gives this answer (Tuzun and Sikora, 2021), so it must be one. I would rather have shown you.'
    : 'Nobody knows whether some large knot could give the same answer; it has been ruled out only up to 24 crossings (Tuzun and Sikora, 2021).');

  // ---------------------------------------------------------------- the proof, a step at a time
  /* `proof` says which test settles it: {kind:'paint', p} or {kind:'jones'|'alexander'}. */
  function proofFor(Core, id) {
    if (id.status === 'ring' || !id.d || !id.d.n) return null;
    if (id.det % 3 === 0) return { kind: 'paint', p: 3 };
    for (let p = 5; p <= 97; p += 2) { let prime = true; for (let q = 3; q * q <= p; q += 2) if (p % q === 0) prime = false; if (prime && id.det % p === 0) return { kind: 'paint', p }; }
    if (id.alex.length > 1) return { kind: 'alexander' };
    if (id.jones.c.length > 1) return { kind: 'jones' };
    return null;
  }
  function proofSteps(proof, id, Core) {
    if (!proof) return [];
    if (proof.kind === 'paint' && proof.p === 3) return [
      { h: 'Paint the rope', t: 'Call each piece of rope, from one dive underneath to the next, a stretch. Give every stretch one of three colours, by one rule: at each crossing, the three stretches that meet are all alike or all different.', paint: true },
      { h: 'This rope can be painted', t: 'Try any crossing: one stretch goes over, two end beneath it. All alike or all different, every time, and more than one colour is used.', paint: true },
      { h: 'Moving cannot spoil it', t: 'Pull the rope about and watch the paint. A new crossing can always be painted to fit the rule, and an old one taken away leaves the rest still right. So if this rope could ever open into a plain ring, the ring could be painted in several colours too.', paint: true },
      { h: 'But a ring is one stretch', t: 'A plain ring never dives under anything. It is a single stretch, so it can only ever have one colour. This rope has more. It can never open into a ring.', paint: true }
    ];
    if (proof.kind === 'paint') return [
      { h: 'Three colours are not enough', t: 'Call each piece of rope, from one dive underneath to the next, a stretch. Paint every stretch so that at each crossing the three that meet are all alike or all different. Here that only works with one colour all over, which proves nothing. So use more.', paint: false },
      { h: 'Paint by clock', t: 'Take a clock with ' + proof.p + ' hours, 0 to ' + (proof.p - 1) + ', and give each stretch an hour. The rule: at each crossing, the two stretches underneath must add up to twice the one on top, counting round the clock. With three hours this is the same as all alike or all different.', paint: true },
      { h: 'This rope can be painted', t: 'Every crossing obeys the rule, with more than one hour used. Pull the rope about and watch: moving it never spoils that. New crossings can always be filled in, and old ones taken away leave the rest right.', paint: true },
      { h: 'But a ring is one stretch', t: 'A plain ring never dives under anything, so it is a single stretch with a single hour. This rope has more. It can never open into a ring.', paint: true }
    ];
    const j = Core.polyText(id.jones.c, id.jones.lo, 't'), a = Core.polyText(id.alex, 0, 't');
    return [
      { h: 'Painting proves nothing here', t: 'Paint each stretch of rope, from one dive underneath to the next, so that at each crossing the three that meet are all alike or all different. This rope only allows one colour all over, just as a plain ring does. A sharper test is needed.', paint: false },
      { h: 'A list of numbers', t: 'From the crossings alone you can work out a short list of whole numbers, written as a sum of powers of t. It is called ' + (proof.kind === 'jones' ? 'the Jones polynomial' : 'the Alexander polynomial') + '. Moving the rope never changes it, however tangled it gets.', paint: false },
      { h: 'A ring always gives 1', t: 'For a plain ring the answer is just 1. For this rope it is ' + (proof.kind === 'jones' ? j : a) + '. The two can never be the same rope, so this one can never open into a ring.', paint: false }
    ];
  }

  // ---------------------------------------------------------------- the numbers
  function numbers(id, Core, book) {
    const out = [];
    const one = id.status === 'named' && id.options[0].length === 1 ? book.byName.get(id.options[0][0].name) : null;
    out.push({ k: 'Crossings, when tidy', v: id.exact ? String(id.least) : id.least === id.n ? String(id.n) : 'between ' + id.least + ' and ' + id.n, t: id.status === 'ring' ? 'A plain ring needs none.' : id.exact ? 'No drawing of this knot has fewer.' : 'I found a drawing with ' + id.n + '. The Jones polynomial shows that fewer than ' + id.least + ' is impossible.' });
    const three = Core.colourings(id.d, 3).count;
    out.push({ k: 'Ways to paint it in three colours', v: big(three), t: three > 3 ? 'A plain ring has only 3, one for each colour, so this is not a plain ring.' : 'The same as a plain ring: one for each colour. By itself that proves nothing.' });
    out.push({ k: 'Alexander polynomial', v: Core.polyText(id.alex, 0, 't'), t: 'Found in 1928. Moving the rope never changes it. It cannot tell a knot from its mirror image.' });
    out.push({ k: 'Jones polynomial', v: Core.polyText(id.jones.c, id.jones.lo, 't'), t: 'Found in 1984. Moving the rope never changes it either, and it often does tell a knot from its mirror image: that swaps the signs of the powers.' });
    if (one) {
      out.push({ k: 'Its mirror image', v: one.twoSided ? 'the same knot' : 'a different knot', t: one.twoSided ? 'It can be moved until it looks like its own reflection.' : 'No amount of moving turns one into the other.' });
      out.push({ k: 'Fewest swaps to undo it', v: one.undo.replace('-', ' or '), t: /-/.test(one.undo) ? 'Nobody knows which.' : 'Swapping which strand is on top, this many times, can turn it into a plain ring. No fewer will do.' });
    }
    return out;
  }

  const api = { symbol, count, plural, cap, part, title, verdict, proofFor, proofSteps, numbers, unknotNote, NAMES, HOW_MANY, big, list, sumName };
  if (typeof window !== 'undefined') window.KnotWords = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
