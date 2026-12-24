/* One evening in the house across the street: who does what behind which window, what the parcels say,
   and the proof that the parcels settle who lives where. No drawing here. */
(function (root) {
'use strict';
const W = root.StreetWords || require('./words.js');
/* seeded chance, so that an evening can be repeated */
function chance(seed) { let a = (seed * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (r, l) => l[Math.floor(r() * l.length)], shuffle = (r, l) => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }, bits = m => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
/* The evening runs from 6 o'clock to midnight in steps of five minutes. */
const STEP = 5, SLOTS = 72, END = 360, LOUD = ['trumpet', 'piano', 'cello', 'dance', 'sew'], MUSIC = ['cello', 'trumpet', 'piano'], SIGNS = Object.keys(W.SIGNS), FILL = ['eat', 'tea', 'sit', 'sweep', 'window', 'pace'], PETS = ['cat', 'dog', 'bird', 'fish'];
const clock = t => { const m = 18 * 60 + t, h = Math.floor(m / 60) % 24; return `${(h + 11) % 12 + 1}:${String(m % 60).padStart(2, '0')}`; };

/* ---- the evening itself ---- */
function evening(r, cols, rows, o) {
  const n = cols * rows, flats = []; let signs = shuffle(r, SIGNS); if (o.twins && n > 6) { signs = signs.slice(0, n); for (let k = 0; k < o.twins; k++) signs[n - 1 - k] = signs[k]; if (!signs.some(s => MUSIC.includes(s))) signs[2] = 'cello'; } signs = shuffle(r, signs.slice(0, n));
  const looks = people(r, n);
  for (let i = 0; i < n; i++) { const on = r() < .5 ? 0 : 6 * (1 + Math.floor(r() * 7)) + (r() < .5 ? 0 : 3), least = Math.max(on + 22, 30), off = r() < .22 ? SLOTS : Math.min(SLOTS - 1, least + Math.floor(r() * (SLOTS - least))); flats.push({ i, row: Math.floor(i / cols), col: i % cols, sign: signs[i], pet: r() < (o.pets || 0) ? pick(r, PETS) : null, look: looks[i], on, off, day: new Array(SLOTS).fill(null) }); }
  for (const f of flats) for (let s = 0; s < SLOTS; s++) if (s < f.on || s >= f.off) f.day[s] = 'dark';
  const free = (f, a, b) => { for (let s = a; s < b; s++) if (f.day[s] !== null) return false; return true; }, put = (f, a, b, what) => { for (let s = a; s < b; s++) f.day[s] = what; }, links = [];
  /* things two flats share: a supper, a telephone call, a programme */
  const used = new Set(), two = (len, room, what) => { for (let t = 0; t < 60; t++) { const a = pick(r, flats), b = pick(r, flats), s = 4 + Math.floor(r() * (SLOTS - len - 8)); if (a === b || used.has(a.i + what) || used.has(b.i + what) || !free(a, s - room, s + len + room) || !free(b, s - 1, s + len + 1)) continue; used.add(a.i + what); used.add(b.i + what); return [a, b, s]; } return null; };
  for (let k = 0; k < (o.visits || 0); k++) { const v = two(12, 5, 'visit'); if (v) { const [a, b, s] = v; put(a, s, s + 12, 'dark'); put(b, s, s + 12, 'supper:' + a.i); links.push({ kind: 'visit', guest: a.i, host: b.i, s }); } }
  for (let k = 0; k < (o.calls || 0); k++) { const v = two(4, 1, 'call'); if (v) { const [a, b, s] = v; if (links.some(l => l.kind === 'call' && Math.abs(l.s - s) < 6)) continue; put(a, s, s + 4, 'phone'); put(b, s, s + 4, 'phone'); links.push({ kind: 'call', a: a.i, b: b.i, s }); } }
  for (let k = 0; k < (o.shows || 0); k++) { const v = two(9, 1, 'show'); if (v) { const [a, b, s] = v; if (links.some(l => l.kind === 'show' && Math.abs(l.s - s) < 5)) continue; put(a, s, s + 9, 'tv'); put(b, s, s + 9, 'tv'); links.push({ kind: 'show', a: a.i, b: b.i, s }); } }
  /* what each one is known for, once or twice in the evening */
  for (const f of flats) { let done = 0; for (let t = 0; t < 80 && done < 2; t++) { const len = done ? 6 : 9 + Math.floor(r() * 6), s = f.on + 1 + Math.floor(r() * Math.max(1, f.off - f.on - len - 1)); if (free(f, s, s + len)) { put(f, s, s + len, f.sign); done++; } } if (!done) return null; }
  /* a call or a programme that nobody shares, to look out for */
  if (o.calls || o.shows) for (const f of flats) { if (r() < .5 && !used.has(f.i + 'call') && o.calls) { const s = f.on + 1 + Math.floor(r() * 40); if (s + 4 < SLOTS && free(f, s, s + 4) && !flats.some(g => g.day.some((d, i) => d === 'phone' && Math.abs(i - s) < 6))) put(f, s, s + 4, 'phone'); } if (r() < .4 && !used.has(f.i + 'show') && o.shows) { const s = f.on + 1 + Math.floor(r() * 40); if (s + 9 < SLOTS && free(f, s, s + 9) && !flats.some(g => g.day.some((d, i) => d === 'tv' && g.day[i - 1] !== 'tv' && Math.abs(i - s) < 5))) put(f, s, s + 9, 'tv'); } }
  /* and the rest of the evening */
  for (const f of flats) { let last = ''; for (let s = 0; s < SLOTS;) { if (f.day[s] !== null) { s++; continue; } let e = s; while (e < SLOTS && f.day[e] === null && e - s < 5 + (s * 7 + f.i) % 5) e++; const w = pick(r, FILL.filter(x => x !== last)); put(f, s, e, w); last = w; s = e; } }
  return { cols, rows, n, flats, links };
}
const SKIN = ['#f3cfae', '#e3ad81', '#c48656', '#98613c', '#6b4229', '#f0d3bd'], HAIR = ['#2c1f1d', '#5a3524', '#a9572c', '#d9a441', '#c9c5c0', '#8a4b6b', '#41414d'], CUTS = ['bob', 'short', 'bun', 'curls', 'long', 'bald', 'tail', 'cap', 'beard', 'tuft'], TOPS = Object.keys(W.TOPS), LEGS = ['#2f3552', '#4a3550', '#3d4a3a', '#6b4b3a', '#26364d', '#7a7f92'];
function people(r, n) { const tops = shuffle(r, TOPS), cuts = shuffle(r, CUTS); return Array.from({ length: n }, (_, i) => ({ top: tops[i % tops.length], cut: cuts[i % cuts.length], skin: pick(r, SKIN), hair: pick(r, HAIR), legs: pick(r, LEGS), skirt: r() < .35, wall: Math.floor(r() * 8), paper: Math.floor(r() * 5), lamp: Math.floor(r() * 4), specs: r() < .3, wheels: r() < .07, tall: .92 + r() * .14 })); }
/* what can be seen in one flat at one time */
const seen = (w, i, t) => w.flats[i].day[Math.min(SLOTS - 1, Math.max(0, Math.floor(t / STEP)))];

/* ---- everything that could truthfully be written on a parcel ----
   one:  mask = the flats it could be        two: who = the other person, and ok(f, g) for flats f (mine) and g (theirs) */
function facts(w, o) {
  const { flats, cols, rows, n } = w, out = Array.from({ length: n }, () => []), mask = f => flats.reduce((m, x) => m | (f(x) ? 1 << x.i : 0), 0), has = k => o.kinds.includes(k), all = (kind, test, data = {}, plain = test) => { const m = mask(test); for (const f of flats) if (m >> f.i & 1 && plain(f)) out[f.i].push({ kind, mask: m, ...data }); }, up = f => f.row ? flats[f.i - cols] : null, down = f => f.row < rows - 1 ? flats[f.i + cols] : null;
  for (const s of new Set(flats.map(f => f.sign))) if (has('sign')) all('sign', f => f.sign === s, { sign: s });
  if (has('music') && flats.filter(f => MUSIC.includes(f.sign)).length > 1) all('music', f => MUSIC.includes(f.sign));
  if (has('pet')) for (const p of PETS) all('pet', f => f.pet === p, { pet: p });
  if (has('time')) { for (let h = 12; h <= 42; h += 6) if (flats.every(f => f.on <= h - 3 || f.on >= h + 1)) all('late', f => f.on >= h, { at: h * STEP }); for (let h = 36; h < 72; h += 6) if (flats.every(f => f.off <= h - 1 || f.off >= h + 3)) all('early', f => f.off <= h, { at: h * STEP }); all('up', f => f.off >= SLOTS); }
  if (has('order')) { const row = f => flats.filter(g => g.row === f.row && g !== f); /* the mask holds everybody for whom it could be said at all, ties too; it is only written where the difference is plain */
    all('first', f => row(f).length && row(f).every(g => g.off >= f.off), {}, f => row(f).every(g => g.off >= f.off + 3)); all('last', f => row(f).length && row(f).every(g => g.off <= f.off), {}, f => f.off < SLOTS && row(f).every(g => g.off <= f.off - 3)); all('latest', f => row(f).length && row(f).every(g => g.on <= f.on), {}, f => f.on > 0 && row(f).every(g => g.on <= f.on - 3)); }
  if (has('place')) { all('top', f => f.row === 0); all('bottom', f => f.row === rows - 1); all('lamp', f => f.col === 0); all('tree', f => f.col === cols - 1); }
  if (has('noise')) { for (const s of LOUD) all('above', f => up(f) && up(f).sign === s, { sign: s }); all('baby', f => down(f) && down(f).sign === 'baby'); if (flats.some(f => f.pet === 'dog')) all('dogup', f => up(f) && up(f).pet === 'dog'); }
  const link = (kind, ok, plain = ok) => { for (const f of flats) for (const g of flats) if (f !== g && ok(f, g) && plain(f, g)) out[f.i].push({ kind, who: g.i, ok: (a, b) => ok(flats[a], flats[b]) }); };
  if (has('near')) { link('below', (f, g) => g.col === f.col && g.row === f.row + 1); link('over', (f, g) => g.col === f.col && g.row === f.row - 1); link('next', (f, g) => g.row === f.row && Math.abs(g.col - f.col) === 1); if (rows > 2) link('floor', (f, g) => g.row === f.row); }
  const L = (k, t) => w.links.some(l => l.kind === k && t(l));
  if (has('visit')) { link('guest', (f, g) => L('visit', l => l.guest === f.i && l.host === g.i)); link('host', (f, g) => L('visit', l => l.host === f.i && l.guest === g.i)); }
  if (has('call')) link('call', (f, g) => L('call', l => (l.a === f.i && l.b === g.i) || (l.b === f.i && l.a === g.i)));
  if (has('show')) link('show', (f, g) => L('show', l => (l.a === f.i && l.b === g.i) || (l.b === f.i && l.a === g.i)));
  if (has('miss')) link('miss', (f, g) => f.on >= g.off, (f, g) => f.on >= g.off + 2);
  return out;
}

/* ---- working it out ----
   Person k has a set of flats he or she might live in, kept as bits. Every clue may only cross flats off.
   why: a list, in order, of how each person was settled, for the hints. */
function work(n, clues, start) {
  const D = start ? start.slice() : new Array(n).fill((1 << n) - 1), why = [], known = new Set(); let rounds = 0;
  const settle = (k, how, c, before) => { if (!known.has(k) && bits(D[k]) === 1) { known.add(k); why.push({ k, how, clue: c, before, round: rounds }); } };
  if (!start) for (let k = 0; k < n; k++) { for (const c of clues[k]) if (c.mask !== undefined) D[k] &= c.mask; if (!D[k]) return { bad: true }; settle(k, 'own', null, D[k]); }
  for (let moved = true; moved;) {
    moved = false; rounds++;
    for (let k = 0; k < n; k++) if (bits(D[k]) === 1) for (let j = 0; j < n; j++) if (j !== k && D[j] & D[k]) { const b = D[j]; D[j] &= ~D[k]; if (!D[j]) return { bad: true }; moved = true; settle(j, 'taken', null, b); }
    for (let f = 0; f < n; f++) { let at = -1, c = 0; for (let k = 0; k < n; k++) if (D[k] >> f & 1) { at = k; c++; } if (!c) return { bad: true }; if (c === 1 && bits(D[at]) > 1) { const b = D[at]; D[at] = 1 << f; moved = true; settle(at, 'only', null, b); } }
    if (moved) continue;
    for (let k = 0; k < n; k++) for (const c of clues[k]) if (c.ok) { const x = k, y = c.who; let a = 0, b = 0; for (let f = 0; f < n; f++) if (D[x] >> f & 1) for (let g = 0; g < n; g++) if (g !== f && D[y] >> g & 1 && c.ok(f, g)) { a |= 1 << f; b |= 1 << g; } if (!a) return { bad: true }; if (a !== D[x]) { const was = D[x]; D[x] = a; moved = true; settle(x, 'link', c, was); } if (b !== D[y]) { const was = D[y]; D[y] = b; moved = true; settle(y, 'link', { ...c, from: x }, was); } }
    if (moved) continue;
    for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) if (D[i] === D[j] && bits(D[i]) === 2) for (let k = 0; k < n; k++) if (k !== i && k !== j && D[k] & D[i]) { const b = D[k]; D[k] &= ~D[i]; if (!D[k]) return { bad: true }; moved = true; settle(k, 'pair', { a: i, b: j }, b); }
  }
  return { D, why, rounds, done: D.every(d => bits(d) === 1) };
}
/* how many ways are there? stops counting at `most` */
function ways(n, clues, most = 2, start) { const s = work(n, clues, start); if (s.bad) return 0; if (s.done) return 1; let k = -1; for (let i = 0; i < n; i++) if (bits(s.D[i]) > 1 && (k < 0 || bits(s.D[i]) < bits(s.D[k]))) k = i; let c = 0; for (let f = 0; f < n && c < most; f++) if (s.D[k] >> f & 1) { const D = s.D.slice(); D[k] = 1 << f; c += ways(n, clues, most - c, D); } return c; }

/* ---- an evening's parcels ---- */
const LEVELS = {
  mon: { cols: 2, rows: 2, kinds: ['sign'], easy: 9 },
  tue: { cols: 3, rows: 2, kinds: ['sign', 'pet', 'time'], pets: .55, easy: 3 },
  wed: { cols: 3, rows: 2, kinds: ['sign', 'pet', 'time', 'near'], pets: .4, easy: 2 },
  thu: { cols: 3, rows: 3, kinds: ['sign', 'pet', 'time', 'near', 'noise', 'place', 'music'], pets: .5, twins: 1, easy: 3 },
  fri: { cols: 3, rows: 3, kinds: ['sign', 'pet', 'time', 'near', 'noise', 'visit', 'order', 'music'], pets: .4, twins: 1, visits: 2, must: 'visit', easy: 2 },
  sat: { cols: 3, rows: 3, kinds: ['sign', 'pet', 'time', 'near', 'noise', 'call', 'show', 'order', 'place'], pets: .4, twins: 2, calls: 2, shows: 1, must: 'call', easy: 2 },
  sun: { cols: 3, rows: 4, kinds: ['sign', 'pet', 'time', 'near', 'noise', 'visit', 'call', 'show', 'miss', 'order', 'place', 'music'], pets: .5, twins: 3, visits: 2, calls: 2, shows: 1, must: 'visit', easy: 2 },
};
Object.assign(LEVELS, { small: { ...LEVELS.wed, kinds: [...LEVELS.wed.kinds, 'noise', 'order', 'call'], calls: 1 }, middle: { ...LEVELS.sat, kinds: LEVELS.sun.kinds, visits: 1, must: null, calls: 1 }, large: { ...LEVELS.sun, must: null } });
/* the clues are written for flats; turn them into clues about people */
const dress = (f, home, who) => f.ok ? { ...f, who: who[f.who] } : f;
function make(level, seed) {
  const o = LEVELS[level]; for (let go = 0; go < 400; go++) {
    const r = chance(seed * 1009 + go * 7 + level.length * 131 + level.charCodeAt(0)), w = evening(r, o.cols, o.rows, o); if (!w) continue; const n = w.n, home = shuffle(r, Array.from({ length: n }, (_, i) => i)), who = new Array(n); home.forEach((f, k) => { who[f] = k; });
    const can = facts(w, o), clues = Array.from({ length: n }, () => []), kinds = {}, taste = c => (c.mask !== undefined ? (bits(c.mask) === 1 ? (c.kind === 'sign' ? 1.1 : 1.6) : bits(c.mask) <= 4 ? 3 : 1.2) : c.kind === 'floor' ? 1 : 2.6) / (1 + (kinds[c.kind] || 0) * .8) * (c.kind === 'sign' && level === 'mon' ? 9 : 1), draw = l => { let s = 0; const v = l.map(c => s += taste(c)), x = r() * s; return l[v.findIndex(q => q >= x)]; };
    const same = (a, b) => a.kind === b.kind && (a.who === b.who), add = k => { const l = can[home[k]].map(f => dress(f, home, who)).filter(c => !clues[k].some(d => same(c, d) || (c.mask !== undefined && d.mask !== undefined && (c.mask & d.mask) === d.mask)) && !(c.ok && clues[c.who].some(d => d.who === k))); if (!l.length) return false; const c = draw(l); clues[k].push(c); kinds[c.kind] = (kinds[c.kind] || 0) + 1; return true; };
    let fine = true; for (const k of shuffle(r, home.map((_, i) => i))) fine = add(k) && fine; if (!fine) continue;
    if (o.must && !clues.flat().some(c => o.must === 'visit' ? c.kind === 'guest' || c.kind === 'host' : c.kind === o.must)) continue;
    let s = work(n, clues); for (let t = 0; t < 9 && !s.done && !s.bad; t++) { const loose = home.map((_, k) => k).filter(k => bits(s.D[k]) > 1 && clues[k].length < 2); if (!loose.length) break; add(pick(r, loose)); s = work(n, clues); } if (s.bad) throw new Error('a clue is not true'); if (!s.done) continue;
    /* leave out what is not needed */
    for (const k of shuffle(r, home.map((_, i) => i))) for (let i = clues[k].length - 1; i >= 0 && clues[k].length > 1; i--) { const keep = clues[k], less = keep.filter((_, j) => j !== i); clues[k] = less; if (!work(n, clues).done) clues[k] = keep; }
    s = work(n, clues); const gifts = s.why.filter(x => x.how === 'own').length; if (gifts > o.easy || (level !== 'mon' && gifts < 1)) continue; if (clues.flat().filter(c => c.kind === 'floor').length > 1) continue;
    const names = W.names(r, n), notes = clues.map((l, k) => l.sort((a, b) => (W.inside(b) ? 1 : 0) - (W.inside(a) ? 1 : 0)).map(c => W.say(c, r, names, clock)));
    return { level, seed, world: w, n, home, who, clues, names, notes, why: s.why, rounds: s.rounds, gifts };
  } return null;
}
/* the parcels of one day, the same for everybody: six on Monday, Tuesday and Saturday, twelve on Sunday, otherwise nine */
function ofDay(y, m, d) { const t = Date.UTC(y, m, d), w = new Date(t).getUTCDay(); return { level: w === 0 ? 'large' : w % 6 < 3 ? 'small' : 'middle', seed: Math.floor(t / 864e5) }; }
const api = { chance, pick, shuffle, bits, STEP, SLOTS, END, SIGNS, MUSIC, LOUD, FILL, PETS, LEVELS, clock, evening, seen, facts, work, ways, make, ofDay };
root.Evening = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
