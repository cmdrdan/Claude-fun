/* The languages. Every island has its own: its own word order, its own way of counting, its own signs.
   A meaning is a small tree; speak(L, tree) turns it into a row of tokens; a token is the name of a sign, or '|3' for three plain strokes. */
(function () {
  'use strict';
  const rng = seed => { let a = (seed * 2654435761 + 1013904223) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const pick = (r, a) => a[Math.floor(r() * a.length)], mix = (r, a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // Every sign there can be, with the word a reader may pencil under it.
  const MEANS = { fish: 'fish', goat: 'goat', bird: 'bird', jar: 'jar', boat: 'boat', tree: 'tree', house: 'house', stone: 'stone', well: 'well', water: 'water', sea: 'sea', hill: 'hill', sun: 'sun', moon: 'moon', sunrise: 'sunrise', sunset: 'sunset', shadow: 'shadow', man: 'man', woman: 'woman', child: 'child', we: 'we', you: 'you', big: 'big', small: 'small', give: 'gives', see: 'sees', go: 'goes', not: 'not', of: 'of', to: 'to', does: 'does it', many: 'many', step: 'step', five: 'five', six: 'six', eight: 'eight', ten: 'ten', twelve: 'twelve' };
  const GROUP = { 5: 'five', 6: 'six', 8: 'eight', 10: 'ten', 12: 'twelve' }, BASES = [5, 6, 8, 10, 12], ORDERS = ['svo', 'sov', 'vso', 'vos', 'osv', 'ovs'];
  // Words that some languages build out of two others. [main word, the word that tells more]
  const MADE = {
    sea: [null, ['water', 'big']], well: [null, ['water', 'stone'], ['water', 'house'], ['water', 'small']],
    sunrise: [null, ['sun', 'child'], ['sun', 'give']], sunset: [null, ['sun', 'not'], ['sun', 'go']], shadow: [null, ['sun', 'not']]
  };
  const TRADES = { potter: ['man', 'jar'], fisher: ['woman', 'fish'], herder: ['child', 'goat'], birder: ['woman', 'bird'] };
  const ADJ = { big: 1, small: 1 };

  // The rules of one language. level: 0 the gentle first one, 1 a little further, 2 anything goes.
  function rules(seed, level = 2) {
    const r = rng(seed * 7 + 3), L = { seed, level };
    L.dir = level === 0 ? 'lr' : level === 1 ? pick(r, ['lr', 'rl']) : pick(r, ['lr', 'rl', 'rl', 'ox']);
    L.order = level === 0 ? 'sov' : pick(r, ORDERS); L.roles = level === 0 ? 'order' : level === 1 ? 'order' : pick(r, ['order', 'mark']); L.rec = pick(r, ['first', 'last']);
    L.adj = level === 0 ? 'after' : pick(r, ['before', 'after']); L.num = level === 0 ? 'after' : pick(r, ['before', 'after']); L.own = pick(r, ['before', 'after']); L.of = level === 0 ? false : r() < 0.5; L.many = level === 0 ? 'none' : pick(r, ['none', 'twice', 'mark']);
    L.base = level === 0 ? 6 : pick(r, BASES); L.low = level > 1 && r() < 0.4; L.not = pick(r, ['before', 'after']); L.mk = pick(r, ['before', 'after']); L.path = level === 0 ? 'from' : pick(r, ['from', 'way']);
    const m = L.made = {}; m.sea = pick(r, MADE.sea); m.well = pick(r, MADE.well); const s = level === 0 ? [['sun', 'child'], ['sun', 'go']] : pick(r, [[null, null], [['sun', 'child'], ['sun', 'not']], [['sun', 'child'], ['sun', 'go']], [['sun', 'give'], ['sun', 'go']], [['sun', 'give'], ['sun', 'not']]]); m.sunrise = s[0]; m.sunset = s[1]; m.shadow = s[1] && s[1][1] === 'not' ? null : level === 0 ? ['sun', 'not'] : pick(r, MADE.shadow);
    if (level === 0) { m.sea = ['water', 'big']; m.well = ['water', 'stone']; } return L;
  }

  /* ---------- from a meaning to signs ---------- */
  const put = (side, a, b) => (side === 'before' ? [...b, ...a] : [...a, ...b]); // b stands before or after a
  const two = (L, [main, more]) => (ADJ[more] ? put(L.adj, [main], [more]) : more === 'not' ? put(L.not, [main], [more]) : put(L.own, [main], [more]));
  const noun = (L, n) => (TRADES[n] ? two(L, TRADES[n]) : L.made[n] ? two(L, L.made[n]) : [n]);
  function count(L, n) { const g = Array(Math.floor(n / L.base)).fill(GROUP[L.base]), o = n % L.base ? ['|' + (n % L.base)] : []; return L.low ? [...o, ...g] : [...g, ...o]; }
  // a thing: { n, adj, num, many, of }
  function thing(L, t) {
    let a = noun(L, t.n); if (t.many && !t.num) a = L.many === 'twice' ? [...a, ...a] : L.many === 'mark' ? [...a, 'many'] : a; if (t.adj) a = put(L.adj, a, [t.adj]); if (t.num) a = put(L.num, a, count(L, t.num));
    if (t.of) { const o = thing(L, t.of); a = L.own === 'after' ? [...a, ...(L.of ? ['of'] : []), ...o] : [...o, ...(L.of ? ['of'] : []), ...a]; } return a;
  }
  /* a saying: { v, s, o, to, no } somebody does something; { is, has, no } a thing and what is in it; { from, steps, way } a walk; otherwise a thing alone.
     mixed: in languages that mark who does it, the parts may stand in any order. */
  function speak(L, t, mixed) {
    if (t.v) {
      const no = t.no ? ['not'] : [], v = put(L.not, [t.v], no), s = thing(L, t.s), o = t.o && thing(L, t.o), to = t.to && thing(L, t.to);
      if (L.roles === 'mark') { const parts = { s: put(L.mk, s, ['does']), v }; if (o) parts.o = o; if (to) parts.r = put(L.mk, to, ['to']); return (mixed || orderOf(L, t)).flatMap(k => parts[k]); }
      return orderOf(L, t).flatMap(k => ({ s, v, o, r: to })[k]);
    }
    if (t.is) { const p = put(L.not, thing(L, t.has), t.no ? ['not'] : []); return L.order.indexOf('s') < L.order.indexOf('o') ? [...thing(L, t.is), ...p] : [...p, ...thing(L, t.is)]; }
    if (t.from) { const a = thing(L, t.from), n = put(L.num, ['step'], count(L, t.steps)), w = t.way ? noun(L, t.way) : []; return L.path === 'from' ? [...a, ...n, ...w] : [...w, ...n, ...a]; }
    if (t.at) { const w = noun(L, t.at), s = thing(L, t.thing), n = put(L.num, ['step'], count(L, t.steps)); return L.path === 'from' ? [...w, ...s, ...n] : [...n, ...s, ...w]; }
    if (t.never) return put(L.not, thing(L, t.never), ['not']);
    return thing(L, t);
  }
  const orderOf = (L, t) => [...L.order].flatMap(k => (k !== 'o' ? [k] : [...(t.o && t.to ? (L.rec === 'first' ? ['r', 'o'] : ['o', 'r']) : t.o ? ['o'] : t.to ? ['r'] : [])]));
  const orders = t => { const k = ['s', 'v', ...(t.o ? ['o'] : []), ...(t.to ? ['r'] : [])], out = []; (function go(a, rest) { if (!rest.length) out.push(a); rest.forEach((x, i) => go([...a, x], rest.filter((_, j) => j !== i))); })([], k); return out; };

  /* ---------- in plain English ---------- */
  const PLURAL = { fish: 'fish', child: 'children', man: 'men', woman: 'women', water: 'water', herder: 'goat children', birder: 'bird women', potter: 'jar men', fisher: 'fish women', we: 'we', you: 'you' }, NAMES = { herder: 'goat child', birder: 'bird woman', potter: 'jar man', fisher: 'fish woman' };
  const NUMS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'], say = n => NUMS[n] || String(n);
  const MASS = { water: 1, fish: 1 }, me = q => (q.n === 'we' ? 'us' : en(q));
  function en(t, bare) {
    if (t.v) { const s = en(t.s), pl = t.s.many || t.s.num > 1 || t.s.n === 'we' || t.s.n === 'you', v = { give: ['gives', 'give'], see: ['sees', 'see'], go: ['goes', 'go'] }[t.v]; const verb = t.no ? (pl ? 'do not ' : 'does not ') + v[1] : v[pl ? 1 : 0], to = t.to ? (t.v === 'go' && (t.to.n === 'sunrise' || t.to.n === 'sunset') ? ' toward the ' + t.to.n : ' to ' + me(t.to)) : ''; return [s, verb, t.o ? me(t.o) : '', ].filter(Boolean).join(' ') + to + (t.in ? ', in ' + en(t.in, true) : ''); }
    if (t.is) {
      const h = t.has, plain = !h.num && !h.many, us = h.n === 'we' || h.n === 'you', what = us ? me(h) : plain && !MASS[h.n] ? (t.no ? en({ ...h, many: true }, true) : 'a ' + en(h, true)) : en(h, true); if (t.is.n === 'moon' && t.is.num) return `${en(t.is)} ${t.no ? 'without' : 'with'} ${what}`;
      const pl = t.is.many || t.is.num > 1 || t.is.n === 'we' || t.is.n === 'you'; return us && t.no ? `${en(t.is)} ${pl ? 'do' : 'does'} not have ${what}` : `${en(t.is)} ${pl ? 'have' : 'has'} ${t.no ? 'no ' : ''}${what}`;
    }
    if (t.from) return `from ${en(t.from)}, ${say(t.steps)} step${t.steps > 1 ? 's' : ''} toward the ${t.way}`; if (t.at) return `at ${t.at}, ${say(t.steps)} steps along the ${en(t.thing, true)}`; if (t.never) return `not ${en(t.never)}`;
    const many = t.many || t.num > 1, w = many ? PLURAL[t.n] || t.n + 's' : NAMES[t.n] || t.n; const a = (t.num ? say(t.num) + ' ' : '') + (t.adj ? t.adj + ' ' : '') + w + (t.of ? ` of ${en(t.of)}` : ''); return bare || t.num || t.n === 'we' || t.n === 'you' ? a : 'the ' + a;
  }
  const line = t => { const s = en(t); return s[0].toUpperCase() + s.slice(1) + '.'; };

  /* ---------- from signs back to a meaning: all the ways a row of signs can be read ---------- */
  const NOUNS = ['fish', 'goat', 'bird', 'jar', 'boat', 'tree', 'house', 'stone', 'well', 'water', 'sea', 'hill', 'sun', 'moon', 'sunrise', 'sunset', 'shadow', 'man', 'woman', 'child', 'we', 'you', 'potter', 'fisher', 'herder', 'birder', 'step'];
  function reader(L) {
    const plain = new Map(), add = (k, t) => { if (!plain.has(k)) plain.set(k, []); plain.get(k).push(t); }; for (const n of NOUNS) for (const adj of ['', 'big', 'small']) for (const many of L.many === 'none' ? [0] : [0, 1]) { const t = { n }; if (adj) t.adj = adj; if (many) t.many = true; add(thing(L, t).join(' '), t); }
    const num = a => { if (!a.length) return 0; let g = 0, o = 0, k = 0; for (const x of a) { if (x === GROUP[L.base]) g++; else if (x[0] === '|') { o += +x.slice(1); k++; } else return 0; } const n = g * L.base + o; return k < 2 && n && count(L, n).join() === a.join() ? n : 0; };
    const memo = new Map();
    function things(a) {
      const key = a.join(' '); if (memo.has(key)) return memo.get(key); const out = [...(plain.get(key) || [])]; memo.set(key, out);
      for (let i = 1; i < a.length; i++) { const [m, q] = L.num === 'before' ? [num(a.slice(0, i)), a.slice(i)] : [num(a.slice(i)), a.slice(0, i)]; if (m) for (const t of plain.get(q.join(' ')) || []) if (!t.many) out.push({ ...t, num: m }); }
      for (let i = 1; i < a.length; i++) { let l = a.slice(0, i), r = a.slice(i); if (L.of) { if (r[0] !== 'of') continue; r = r.slice(1); if (!r.length) continue; } const [own, of] = L.own === 'after' ? [l, r] : [r, l]; for (const x of things(own)) if (!x.of) for (const y of things(of)) if (!y.of) out.push({ ...x, of: y }); }
      return out;
    }
    const strip = (a, w, side) => (side === 'before' ? a[0] === w && a.length > 1 && a.slice(1) : a[a.length - 1] === w && a.length > 1 && a.slice(0, -1));
    return function read(a) {
      const out = [], same = (t, m) => speak(L, t, m).join(' ') === a.join(' ');
      // somebody does something
      a.forEach((v, i) => {
        if (v !== 'give' && v !== 'see' && v !== 'go') return; const no = L.not === 'before' ? a[i - 1] === 'not' : a[i + 1] === 'not';
        for (const neg of no ? [true, false] : [false]) {
          const l = a.slice(0, neg && L.not === 'before' ? i - 1 : i), r = a.slice(neg && L.not === 'after' ? i + 2 : i + 1), cuts = x => { const c = [[x]]; if (!x.length) return [[]]; for (let p = 1; p < x.length; p++) { c.push([x.slice(0, p), x.slice(p)]); for (let q = p + 1; q < x.length; q++) c.push([x.slice(0, p), x.slice(p, q), x.slice(q)]); } return c; };
          for (const A of cuts(l)) for (const B of cuts(r)) {
            const P = [...A, ...B]; if (!P.length || P.length > 3) continue; if (L.roles === 'mark') { const slot = P.map(x => { const s = strip(x, 'does', L.mk), t = strip(x, 'to', L.mk); return s ? ['s', s] : t ? ['r', t] : ['o', x]; }), ks = slot.map(s => s[0]); if (new Set(ks).size !== ks.length || !ks.includes('s')) continue; const mixed = [...A.map((_, k) => ks[k]), 'v', ...B.map((_, k) => ks[A.length + k])]; fill(slot, t => { if (same(t, mixed)) out.push(t); }, v, neg); } else for (const roles of [['s'], ['s', 'o'], ['s', 'r'], ['s', 'o', 'r']]) if (roles.length === P.length) { const t0 = { v, s: 1 }; if (roles.includes('o')) t0.o = 1; if (roles.includes('r')) t0.to = 1; const ord = orderOf(L, t0), at = ord.indexOf('v'); if (at !== A.length) continue; const ks = ord.filter(k => k !== 'v'); fill(P.map((x, k) => [ks[k], x]), t => { if (same(t)) out.push(t); }, v, neg); }
          }
        }
      });
      walks(a, out); { out.push(...things(a)); for (let i = 1; i < a.length; i++) for (const [x, y] of [[a.slice(0, i), a.slice(i)]]) { const sFirst = L.order.indexOf('s') < L.order.indexOf('o'), is = sFirst ? x : y; let has = sFirst ? y : x; const n = strip(has, 'not', L.not); for (const [h, no] of [[has, false], ...(n ? [[n, true]] : [])]) for (const p of things(is)) for (const q of things(h)) { const t = { is: p, has: q }; if (no) t.no = true; if (same(t)) out.push(t); } } const nv = strip(a, 'not', L.not); if (nv) for (const t of things(nv)) out.push({ never: t }); }
      const seen = new Set(); return out.filter(t => { const k = JSON.stringify(t); return !seen.has(k) && seen.add(k); }).filter(sense);
    };
    // so many steps from a place toward something, or along something at a time of day
    function walks(a, out) {
      const near = {}; for (const k of ['hill', 'sea', 'sunrise', 'sunset']) near[noun(L, k).join(' ')] = k; const from = L.path === 'from';
      for (let i = 0; i < a.length; i++) for (let j = i + 2; j <= a.length; j++) { const m = a.slice(i, j), n = L.num === 'before' ? (m[m.length - 1] === 'step' ? num(m.slice(0, -1)) : 0) : m[0] === 'step' ? num(m.slice(1)) : 0; if (!n) continue; const l = a.slice(0, i), r = a.slice(j), way = near[(from ? r : l).join(' ')], start = from ? l : r; if (way && start.length) for (const t of things(start)) out.push({ from: t, steps: n, way });
        const rest = from ? (r.length ? [] : l) : l.length ? [] : r; for (let k = 1; k < rest.length; k++) { const at = near[(from ? rest.slice(0, k) : rest.slice(k)).join(' ')]; if (at === 'sunrise' || at === 'sunset') for (const t of things(from ? rest.slice(k) : rest.slice(0, k))) out.push({ at, thing: t, steps: n }); } }
    }
    function fill(slot, cb, v, no) { (function go(i, t) { if (i === slot.length) { if (no) t = { ...t, no: true }; cb(t); return; } for (const x of things(slot[i][1])) go(i + 1, { ...t, [{ s: 's', o: 'o', r: 'to' }[slot[i][0]]]: x }); })(0, { v }); }
  }
  const sense = t => !(t.v === 'go' && t.o) && !(t.v === 'see' && (t.to || !t.o)) && !(t.v === 'give' && !t.o);

  const api = { rng, pick, mix, MEANS, GROUP, BASES, ORDERS, MADE, TRADES, NAMES, rules, speak, thing, noun, count, orderOf, orders, en, line, say, reader };
  if (typeof module !== 'undefined') module.exports = api; else globalThis.Lang = api;
})();
