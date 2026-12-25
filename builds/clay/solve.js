/* The solver: it knows how island languages can work, but not how this one does. It gets only what lies on the table: rows of signs, and the pictures beside them.
   It keeps every language that would fit. A place to dig is fair when all of them send you to the same spot. */
(function () {
  'use strict';
  const G = typeof module !== 'undefined' ? require('./lang.js') : globalThis.Lang;
  const PAIRS = [[null, null], [['sun', 'child'], ['sun', 'not']], [['sun', 'child'], ['sun', 'go']], [['sun', 'give'], ['sun', 'go']], [['sun', 'give'], ['sun', 'not']]];
  const DOMAIN = { order: G.ORDERS, roles: ['order', 'mark'], rec: ['first', 'last'], adj: ['before', 'after'], num: ['before', 'after'], own: ['before', 'after'], of: [false, true], many: ['none', 'twice', 'mark'], base: G.BASES, low: [false, true], not: ['before', 'after'], mk: ['before', 'after'], path: ['from', 'way'], sea: G.MADE.sea, well: G.MADE.well, pair: PAIRS, shadow: G.MADE.shadow };
  let lack = null; // the first rule that was asked for and has not been guessed yet
  class Made { constructor(k) { this.k = k; } get sea() { return ask(this.k, 'sea'); } get well() { return ask(this.k, 'well'); } get shadow() { return ask(this.k, 'shadow'); } get sunrise() { return ask(this.k, 'pair')[0]; } get sunset() { return ask(this.k, 'pair')[1]; } }
  class Guess { constructor(k) { this.k = k; this.made = new Made(k); } }
  const ask = (k, q) => { if (k[q] !== undefined) return k[q]; lack = lack || q; return DOMAIN[q][0]; };
  for (const q in DOMAIN) if (!['sea', 'well', 'pair', 'shadow'].includes(q)) Object.defineProperty(Guess.prototype, q, { get() { return ask(this.k, q); } });
  // the words that must be there in any language: a quick way to rule things out
  function sure(t) { if (t.v) return [t.v, ...sure(t.s), ...(t.o ? sure(t.o) : []), ...(t.to ? sure(t.to) : []), ...(t.no ? ['not'] : [])]; if (t.is) return [...sure(t.is), ...sure(t.has), ...(t.no ? ['not'] : [])]; if (t.from) return ['step', '', ...sure(t.from), '']; if (t.at) return ['step', '', ...sure(t.thing), '']; if (t.never) return ['not', ...sure(t.never)]; return [...(G.TRADES[t.n] || [t.n in G.MADE ? '' : t.n]), ...(t.adj ? [t.adj] : []), ...(t.num ? [''] : []), ...(t.of ? sure(t.of) : [])]; }
  // Every way to complete the guesses in h so that meaning t is written exactly as the signs in row
  function fit(h, t, row, out, must = sure(t)) {
    if (must.length > row.length) return; for (const c of must) if (c && h.b[c] && !row.includes(h.b[c])) return;
    const stack = [h.k]; while (stack.length) {
      const k = stack.pop(); const L = new Guess(k); lack = null; const said = t.v && L.roles === 'mark' ? G.orders(t).map(o => G.speak(L, t, o)) : [G.speak(L, t)]; if (lack) { const q = lack; for (const v of DOMAIN[q]) stack.push({ ...k, [q]: v }); continue; }
      next: for (const s of said) { if (s.length !== row.length) continue; let a = h.a, b = h.b, own = false; for (let i = 0; i < s.length; i++) { const c = s[i], g = row[i]; if (c[0] === '|' || g[0] === '|') { if (c !== g) continue next; continue; } const x = a[g], y = b[c]; if (x === undefined && y === undefined) { if (!own) { a = { ...a }; b = { ...b }; own = true; } a[g] = c; b[c] = g; } else if (x !== c || y !== g) continue next; } out.push({ k, a, b }); }
    }
  }
  const key = h => JSON.stringify([Object.keys(h.k).sort().map(q => [q, h.k[q]]), Object.keys(h.a).sort().map(q => [q, h.a[q]])]);
  const grow = (H, t, row) => { const out = [], must = sure(t); for (const h of H) fit(h, t, row, out, must); const seen = new Set(); return out.filter(h => { const s = key(h); return !seen.has(s) && seen.add(s); }); };

  // everything a peg might be saying, and where that would send you
  function choices(isl, piece) {
    const T = n => ({ n }), at = id => isl.places.find(p => p.id === id), L = isl.L, homes = ['potter', 'fisher', 'herder', 'birder'], spots = [[T('boat'), 'boat'], [T('well'), 'well'], [T('stone'), 'stone'], [{ n: 'tree', adj: 'big' }, 'tree big'], [{ n: 'tree', adj: 'small' }, 'tree small']], out = [];
    if (piece.holds) { for (const a of homes) for (const b of homes) for (const c of homes) if (a !== b && b !== c && a !== c) out.push([[{ v: 'give', s: T(a), o: T('jar'), to: T(b) }, { v: 'give', s: T(b), o: T('jar'), to: T(c) }], at('house ' + c)]); return out; }
    if (piece.rows.length > 1) { for (const a of homes) for (const b of homes) for (const c of homes) if (a !== b && b !== c && a !== c) out.push([[a, b, c].map(h => ({ never: { n: 'house', of: T(h) } })), at('house ' + homes.find(h => ![a, b, c].includes(h)))]); return out; }
    for (const [t, id] of spots) out.push([[t], at(id)]); for (const h of homes) out.push([[{ n: 'house', of: T(h) }], at('house ' + h)]);
    const D = { sunrise: [1, 0], sunset: [-1, 0], hill: [0, -1], sea: [0, 1] }, l = Math.hypot(1, isl.slant); for (const [t, id] of [...spots, ...homes.map(h => [{ n: 'house', of: T(h) }, 'house ' + h])]) { const p = at(id); for (let n = 1; n <= 20; n++) { for (const w in D) { const q = { x: p.x + D[w][0] * n, y: p.y + D[w][1] * n }; if (q.x > 0 && q.x < isl.W && q.y > 2 && q.y < 16) out.push([[{ from: t, steps: n, way: w }], q]); } if (n < 13) for (const hour of ['sunrise', 'sunset']) out.push([[{ at: hour, thing: { n: 'shadow', of: t }, steps: n }], { x: p.x + (hour === 'sunrise' ? -n : n) / l, y: p.y - isl.slant * n / l }]); } }
    return out;
  }

  /* Go through the pieces in the order they are found. Reports, for every peg, all the spots it could mean, and how many languages still fit. */
  function solve(isl, watch) {
    const id = new Map(), hide = t => (t[0] === '|' ? t : (id.has(t) || id.set(t, 's' + id.size), id.get(t))); let H = [{ k: {}, a: {}, b: {} }]; const digs = [], known = {};
    for (const p of isl.pieces) {
      if (p.peg) { const rows = p.rows.map(q => q.tokens.map(hide)), spots = new Map(), lengths = new Map(); for (const [ts, q] of choices(isl, p)) { const s = `${Math.round(q.x * 2)},${Math.round(q.y * 2)}`; if (spots.has(s)) continue; let h = H; for (let i = 0; i < ts.length && h.length; i++) h = grow(h, ts[i], rows[i]); if (h.length) spots.set(s, { ts, q }); } digs.push({ piece: p.id, spots: [...spots.values()], fits: H.length }); } else if (!p.letter) for (const q of p.rows) { H = grow(H, q.t, q.tokens.map(hide)); if (watch) watch(p.id, q, H.length); if (!H.length) return { digs, dead: true, known }; }
      for (const [t, s] of id) if (known[t] === undefined && H.every(h => h.a[s] === t)) known[t] = p.stage;
    } return { digs, known, H };
  }
  const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 0.6;
  const fair = isl => { const s = solve(isl); return !s.dead && isl.pieces.filter(p => p.peg).every((p, i) => s.digs[i].spots.length === 1 && near(s.digs[i].spots[0].q, p.spot)); };
  const api = { solve, fair }; if (typeof module !== 'undefined') module.exports = api; else globalThis.Solve = api;
})();
