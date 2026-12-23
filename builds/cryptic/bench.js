/* The bench: works out which letter tile goes where at each step, and finds ways to build a word.
   No drawing here, so it can be tested on its own. */
(function (root) {
'use strict';
const C = root.Cryptic || require('./clues.js');

/* Every frame is a list of groups; a group is a list of tiles {id, ch}. A tile keeps its id as it moves, so the page can slide it. */
function frames(clue) {
  let next = 1; const mk = (ch, from) => ({ id: next++, ch, from });
  let groups = []; const out = [];
  const snap = (step, extra) => out.push({ step, groups: groups.map(g => ({ word: g.word, tiles: g.tiles.map(t => ({ ...t })) })), ...extra });
  const pull = w => { const i = groups.findIndex(g => g.word === w); return groups.splice(i, 1)[0]; };
  const at = w => groups.findIndex(g => g.word === w);
  clue.s.forEach((str, i) => {
    const { op, r, out: word } = C.step(str);
    if (op === 'dd' || op === 'cd') { groups = [{ word: clue.a, tiles: [...clue.a].map(ch => mk(ch, op === 'dd' ? '1' : 'd')) }]; snap(i); return; }
    if (op === 'syn' || op === 'abbr' || op === 'lit') { groups.push({ word, tiles: [...word].map(ch => mk(ch, r[0])) }); snap(i); return; }
    if (/^(ana|hid|init|half)$/.test(op)) {
      /* first lay out the clue's own letters, word by word, then pick or stir */
      const words = C.part(clue.c, r[0]).split(/[\s]+/).map(C.letters).filter(Boolean), src = [];
      words.forEach((w, k) => [...w].forEach((ch, j) => { const t = mk(ch, r[0]); if (k && !j) t.gap = true; src.push(t); }));
      const all = words.join(''); let pick;
      if (op === 'hid') { const o = all.indexOf(word); pick = [...word].map((_, k) => o + k); }
      if (op === 'half') pick = [...word].map((_, k) => all.length - word.length + k);
      if (op === 'init') { let o = 0; pick = words.map(w => { const x = o; o += w.length; return x; }); }
      if (op === 'ana') { const used = new Set(); pick = [...word].map(ch => { const k = [...all].findIndex((c, j) => c === ch && !used.has(j)); used.add(k); return k; }); }
      if (op !== 'ana') pick.forEach(k => { src[k].hot = true; });
      groups.push({ word: all, tiles: src }); snap(i, { early: true });
      const g = groups[groups.length - 1]; g.word = word; g.tiles = pick.map(k => ({ id: src[k].id, ch: src[k].ch })); snap(i); return;
    }
    if (op === 'join') { const names = r[0].split('+'); const spot = Math.min(...names.map(at)); const got = names.map(pull); groups.splice(spot, 0, { word, tiles: got.flatMap(g => g.tiles) }); snap(i); return; }
    if (op === 'in') {
      const inner = pull(r[0]), outer = pull(r[1]); let k = 1; while (r[1].slice(0, k) + r[0] + r[1].slice(k) !== word) k++;
      groups.push({ word, tiles: [...outer.tiles.slice(0, k), ...inner.tiles, ...outer.tiles.slice(k)] }); snap(i); return;
    }
    const j = at(r[0]), g = groups[j]; g.word = word;
    if (op === 'rev') g.tiles.reverse();
    if (op === 'move') g.tiles.push(g.tiles.shift());
    if (op === 'cut') { let k = 0; while (r[0].slice(0, k) + r[0].slice(k + 1) !== word) k++; g.tiles.splice(k, 1); }
    if (op === 'snd') { const left = g.tiles.slice(); g.tiles = [...word].map(ch => { const k = left.findIndex(t => t.ch === ch); return k < 0 ? mk(ch, 'air') : left.splice(k, 1)[0]; }); }
    snap(i);
  });
  return out;
}

/* A clue as words, for drawing on a strip. Each word is a list of runs {k, t}; its kind is the first run that has one. */
function words(clue) {
  const out = []; let fresh = true;
  for (const p of C.parse(clue.c)) for (const bit of p.t.split(/(\s+)/)) {
    if (!bit) continue;
    if (/^\s+$/.test(bit)) { fresh = true; continue; }
    if (fresh) { out.push({ runs: [], k: '' }); fresh = false; }
    const w = out[out.length - 1]; w.runs.push({ k: p.k, t: bit }); if (!w.k && p.k) w.k = p.k;
  }
  return out;
}
/* the gaps where a cut is right: gap i lies between word i and word i+1 */
function joins(clue) {
  const w = words(clue), kind = clue.s[0];
  if (kind === 'cd') return { ok: [], at: -1, first: true };
  const isDef = kind === 'dd' ? x => x.k === '1' : x => x.k === 'd';
  const def = w.map((x, i) => isDef(x) ? i : -1).filter(i => i >= 0), a = def[0], b = def[def.length - 1], ok = [];
  if (a === 0) { let i = b; do { ok.push(i); i++; } while (w[i] && !w[i].k); return { ok, at: b, first: true }; }
  let i = a - 1; ok.push(i); while (w[i] && !w[i].k) { i--; ok.push(i); }
  return { ok, at: a - 1, first: false };
}

/* ---- ways to build a word, for people writing their own ---- */
const SHORT = { A: ['ace', 'answer'], B: ['book', 'born'], C: ['cold', 'about'], D: ['died', 'daughter'], E: ['energy', 'east'], F: ['loud', 'female'], G: ['good'], H: ['hot', 'hospital'], I: ['one'], K: ['king', 'thousand'], L: ['left', 'learner'], M: ['male', 'married'], N: ['new', 'north'], O: ['nothing', 'old'], P: ['quiet', 'parking'], R: ['right', 'river'], S: ['small', 'south'], T: ['time'], U: ['university', 'posh'], V: ['five', 'very'], W: ['with', 'west'], X: ['kiss', 'ten'], Y: ['unknown'], Z: ['unknown'],
  DR: ['doctor'], ST: ['street', 'saint'], EN: ['nurse'], GI: ['American soldier'], ED: ['journalist'], ER: ['the late Queen'], RY: ['railway'], TT: ['on the wagon'], AL: ['gangster'], CO: ['company'], EX: ['old lover'], LE: ['the French'], LA: ['the French'], UN: ['a French'], DE: ['of French'], SE: ['Home Counties'], NE: ['Tyneside area'], CH: ['child', 'church'], PM: ['afternoon'], AM: ['morning'], TA: ['thanks'], PA: ['father'], MA: ['mother'], ET: ['film alien'], OR: ['gold'], AB: ['sailor'], ING: [] };
delete SHORT.ING;
let index = null;
function build(W) {
  const rank = new Map(); W.common.forEach(w => rank.set(w, 1)); W.rest.forEach(w => { if (!rank.has(w)) rank.set(w, 2); });
  const stir = new Map(); for (const w of rank.keys()) { const k = [...w].sort().join(''); if (!stir.has(k)) stir.set(k, []); stir.get(k).push(w); }
  return { rank, stir };
}
const rev = s => [...s].reverse().join('');
function ways(word, W) {
  index = index || build(W); const { rank, stir } = index, out = [], key = s => [...s].sort().join(''), good = w => rank.has(w) && w.length > 2 || /^(AN|AS|AT|BE|DO|GO|IF|IN|IS|IT|ME|MY|NO|ON|OR|SO|TO|UP|US|WE|HE|OF|BY|AM)$/.test(w);
  const cost = p => SHORT[p] ? (rank.has(p) && p.length > 1 ? 1.2 : 1.4) : (rank.get(p) || 3) - Math.min(p.length, 6) * .12;
  const piece = p => p.length && (SHORT[p] || good(p)), close = (a, b) => a === b || a + 'S' === b || b + 'S' === a;
  const add = (kind, parts, c) => out.push({ kind, parts, cost: c });
  const n = word.length;
  for (const w of stir.get(key(word)) || []) if (w !== word) { if (w === rev(word)) add('turn', [w], .2); else if (w.slice(1) + w[0] === word) add('walk', [w], .5); else add('stir', [w], .3 + rank.get(w) * .3); }
  for (const w of rank.keys()) { if (w.length !== n + 1) continue; if (w.slice(1) === word) add('behead', [w], .5 + rank.get(w) * .3 ); else if (w.slice(0, -1) === word && !/[SDY]$/.test(w)) add('dock', [w], .9 + rank.get(w) * .3); }
  for (let i = 1; i < n; i++) {
    const a = word.slice(0, i), b = word.slice(i);
    if (piece(a) && piece(b) && (a.length > 1 || b.length > 1)) { if (!(b.length === 1 && 'SDY'.includes(b) && rank.has(a))) add('beside', [a, b], cost(a) + cost(b)); }
    const ra = rev(a), rb = rev(b);
    if (a.length > 2 && good(ra) && ra !== a && piece(b)) add('beside-turned', [ra + '<', b], cost(ra) + cost(b) + .9);
    if (b.length > 2 && good(rb) && rb !== b && piece(a)) add('beside-turned', [a, rb + '<'], cost(a) + cost(rb) + .9);
    for (let j = i + 1; j < n; j++) { const outer = word.slice(0, i) + word.slice(j), inner = word.slice(i, j); if (outer.length > 2 && good(outer) && piece(inner) && !close(outer, word)) add('inside', [outer, inner], cost(outer) + cost(inner) + .15 + (i === outer.length - 0 ? 9 : 0)); }
    /* a piece stirred, with a short form beside it */
  }
  for (const [s] of Object.entries(SHORT)) if (word.includes(s) && n - s.length > 3) for (const [end, core] of [[0, word.startsWith(s) ? word.slice(s.length) : ''], [1, word.endsWith(s) ? word.slice(0, -s.length) : '']]) if (core) for (const w of stir.get(key(core)) || []) if (w !== core && w !== rev(core)) add('stir-beside', end ? [w + '*', s] : [s, w + '*'], 1.6 + rank.get(w) * .4);
  if (n > 4) for (let i = 2; i < n - 1; i++) for (let j = i + 1; j < n; j++) { const p = [word.slice(0, i), word.slice(i, j), word.slice(j)]; if (p.every(piece) && p.filter(x => x.length === 1).length < 2) add('beside', p, p.reduce((x, y) => x + cost(y), .5)); }
  /* hiding across the join of two common words */
  if (n > 3) for (let i = 1; i < n; i++) { const a = word.slice(0, i), b = word.slice(i); let L = null, R = null;
    for (const w of rank.keys()) { if (rank.get(w) > 1 || w.length > 7) continue; if (w.length > i && w.length > 2 && w.endsWith(a) && (!L || w.length < L.length)) L = w; if (w.length > n - i && w.length > 2 && w.startsWith(b) && (!R || w.length < R.length)) R = w; }
    if (L && R) add('hide', [L, R], 1.3 + (L.length + R.length) * .06 + Math.abs(i - n / 2) * .1); }
  const seen = new Set(), per = {}, max = { hide: 2, stir: 4, turn: 1, walk: 1, behead: 2, dock: 1, beside: 4, 'beside-turned': 2, inside: 4, 'stir-beside': 3 };
  return out.sort((a, b) => a.cost - b.cost).filter(w => { const k = w.kind + w.parts; if (seen.has(k)) return false; seen.add(k); per[w.kind] = (per[w.kind] || 0) + 1; return per[w.kind] <= max[w.kind]; }).slice(0, 12);
}
/* does this construction really make the word? (used by the tests, and before anything is shown) */
function makes(way, word) {
  const key = s => [...s].sort().join(''), p = way.parts;
  switch (way.kind) {
    case 'stir': return p[0] !== word && key(p[0]) === key(word);
    case 'turn': return rev(p[0]) === word;
    case 'walk': return p[0].slice(1) + p[0][0] === word;
    case 'hide': return p.join('').includes(word) && !p[0].includes(word) && !p[1].includes(word);
    case 'behead': return p[0].slice(1) === word;
    case 'dock': return p[0].slice(0, -1) === word;
    case 'beside': return p.join('') === word;
    case 'beside-turned': return p.map(x => x.endsWith('<') ? rev(x.slice(0, -1)) : x).join('') === word;
    case 'inside': for (let i = 1; i < p[0].length; i++) if (p[0].slice(0, i) + p[1] + p[0].slice(i) === word) return true; return false;
    case 'stir-beside': return p[0].endsWith('*') ? word.endsWith(p[1]) && key(p[0].slice(0, -1)) === key(word.slice(0, -p[1].length)) : word.startsWith(p[0]) && key(p[1].slice(0, -1)) === key(word.slice(p[0].length));
  }
  return false;
}
const api = { frames, words, joins, ways, makes, SHORT, rev };
root.Bench = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
