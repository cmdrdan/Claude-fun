/* Weaving a word or a small picture in summer and winter.

   Each column of the picture that looks different needs a shaft of its own.
   Columns that look the same share one. Two more shafts hold the pattern
   thread down. So a picture with n different columns needs n + 2 shafts, and no
   float is ever longer than three threads. */
(function (root) {
  'use strict';
  const D = root.Draft || require('./draft.js');

  /* Letters five squares high, drawn to share as many columns as they can. */
  const SMALL = {
    A: '.#. #.# ### #.# #.#', B: '##. #.# ##. #.# ##.', C: '### #.. #.. #.. ###', D: '##. #.# #.# #.# ##.', E: '### #.. ##. #.. ###', F: '### #.. ##. #.. #..',
    G: '### #.. #.# #.# ###', H: '#.# #.# ### #.# #.#', I: '# # # # #', J: '..# ..# ..# #.# ###', K: '#.# #.# ##. #.# #.#', L: '#.. #.. #.. #.. ###',
    M: '#...# ##.## #.#.# #...# #...#', N: '#..# ##.# #.## #..# #..#', O: '### #.# #.# #.# ###', P: '### #.# ### #.. #..', Q: '### #.# #.# ### ..#', R: '### #.# ##. #.# #.#',
    S: '### #.. ### ..# ###', T: '### .#. .#. .#. .#.', U: '#.# #.# #.# #.# ###', V: '#.# #.# #.# #.# .#.', W: '#...# #...# #.#.# ##.## #...#', X: '#.# #.# .#. #.# #.#',
    Y: '#.# #.# .#. .#. .#.', Z: '### ..# .#. #.. ###', 0: '### #.# #.# #.# ###', 1: '.# ## .# .# .#', 2: '### ..# ### #.. ###', 3: '### ..# .## ..# ###', 4: '#.# #.# ### ..# ..#',
    5: '### #.. ### ..# ###', 6: '### #.. ### #.# ###', 7: '### ..# ..# ..# ..#', 8: '### #.# ### #.# ###', 9: '### #.# ### ..# ###',
    '!': '# # # . #', '?': '### ..# .## ... .#.', '.': '. . . . #', '-': '... ... ### ... ...', '+': '... .#. ### .#. ...', "'": '# # . . .', '&': '##. ##. ### #.# ###', '\u2665': '.#.#. ##### ##### .###. ..#..'
  };
  /* Seven squares high, rounder. */
  const TALL = {
    A: '.###. #...# #...# ##### #...# #...# #...#', B: '####. #...# #...# ####. #...# #...# ####.', C: '.###. #...# #.... #.... #.... #...# .###.', D: '####. #...# #...# #...# #...# #...# ####.',
    E: '#### #... #... ###. #... #... ####', F: '#### #... #... ###. #... #... #...', G: '.###. #...# #.... #.### #...# #...# .###.', H: '#...# #...# #...# ##### #...# #...# #...#', I: '# # # # # # #',
    J: '...# ...# ...# ...# #..# #..# .##.', K: '#...# #..#. #.#.. ##... #.#.. #..#. #...#', L: '#... #... #... #... #... #... ####', M: '#...# ##.## #.#.# #.#.# #...# #...# #...#', N: '#...# ##..# ##..# #.#.# #..## #..## #...#',
    O: '.###. #...# #...# #...# #...# #...# .###.', P: '####. #...# #...# ####. #.... #.... #....', Q: '.###. #...# #...# #...# #.#.# #..#. .##.#', R: '####. #...# #...# ####. #.#.. #..#. #...#', S: '.###. #...# #.... .###. ....# #...# .###.',
    T: '##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..', U: '#...# #...# #...# #...# #...# #...# .###.', V: '#...# #...# #...# #...# .#.#. .#.#. ..#..', W: '#...# #...# #...# #.#.# #.#.# ##.## #...#', X: '#...# #...# .#.#. ..#.. .#.#. #...# #...#',
    Y: '#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..', Z: '##### ....# ...#. ..#.. .#... #.... #####', 0: '.###. #...# #...# #...# #...# #...# .###.', 1: '.#. ##. .#. .#. .#. .#. ###', 2: '.###. #...# ....# ..##. .#... #.... #####',
    3: '.###. #...# ....# ..##. ....# #...# .###.', 4: '#..#. #..#. #..#. ##### ...#. ...#. ...#.', 5: '##### #.... ####. ....# ....# #...# .###.', 6: '.###. #.... #.... ####. #...# #...# .###.', 7: '##### ....# ...#. ...#. ..#.. ..#.. ..#..',
    8: '.###. #...# #...# .###. #...# #...# .###.', 9: '.###. #...# #...# .#### ....# ....# .###.', '!': '# # # # # . #', '?': '.###. #...# ....# ..##. ..#.. ..... ..#..', '.': '. . . . . . #', '-': '.... .... .... #### .... .... ....', '+': '..... ..#.. ..#.. ##### ..#.. ..#.. .....',
    "'": '# # # . . . .', '&': '.##.. #..#. #..#. .##.. #.#.# #..#. .##.#', '\u2665': '..... .#.#. ##### ##### .###. ..#.. .....'
  };
  const glyph = s => s.split(' ').map(r => Array.from(r, c => c === '#' ? 1 : 0));

  /* Bitmaps are lists of rows, top row first, 1 for the pattern colour. */
  function letters(text, font) {
    const F = font === 'small' ? SMALL : TALL, high = font === 'small' ? 5 : 7;
    const chars = Array.from(text.toUpperCase().replace(/\u2019/g, "'").replace(/\s+/g, ' ').trim()), rows = Array.from({ length: high }, () => []), missing = [];
    chars.forEach((c, i) => {
      if (c === ' ') { rows.forEach(r => r.push(0, 0)); return; }
      if (!F[c]) { if (!missing.includes(c)) missing.push(c); return; }
      const g = glyph(F[c]);
      rows.forEach((r, y) => { if (i && r.length) r.push(0); r.push(...g[y]); });
    });
    return { rows, missing };
  }
  const turn = b => b[0].map((_, x) => b.map(r => r[x])); // columns become rows
  const flipRows = b => b.slice().reverse();
  function pad(b, n, m) {
    const w = b[0].length + 2 * n, blank = () => new Array(w).fill(0);
    return [...Array.from({ length: m }, blank), ...b.map(r => [...new Array(n).fill(0), ...r, ...new Array(n).fill(0)]), ...Array.from({ length: m }, blank)];
  }
  function columnsOf(b) {
    const kinds = [], at = [];
    for (let x = 0; x < b[0].length; x++) { const k = b.map(r => r[x]).join(''); let i = kinds.indexOf(k); if (i < 0) { i = kinds.length; kinds.push(k); } at.push(i); }
    return { kinds, at };
  }

  const PER = { ends: 4, rows: 6 };          // one square: 4 warp threads, 3 pattern rows with a plain row after each

  /* o: {shafts, pattern hex, ground hex, name}. Refuses in plain words. */
  function weaveBitmap(b, o) {
    o = o || {};
    const loom = Math.min(o.shafts || 16, D.MAX_SHAFTS);
    if (!b || !b.length || !b[0].length || !b.some(r => r.some(Boolean))) return { ok: false, problem: 'There is nothing to weave yet. Fill in some squares.' };
    // the two holding shafts take turns, so an even number of squares high lets the picture repeat
    if (b.length % 2) b = b.concat([new Array(b[0].length).fill(0)]);
    const { kinds, at } = columnsOf(b), need = kinds.length + 2, W = b[0].length, H = b.length;
    const base = { columns: kinds.length, shaftsNeeded: need };
    if (need > loom) return Object.assign(base, { ok: false, reason: 'shafts', problem: `This has ${kinds.length} different columns, so it needs ${need} shafts. ${loom === D.MAX_SHAFTS ? 'This loom has 16.' : `You have set the loom to ${loom}.`}` });
    if (W * PER.ends > D.MAX_THREADS) return Object.assign(base, { ok: false, reason: 'wide', problem: `This would be ${W * PER.ends} warp threads wide. A draft here can hold ${D.MAX_THREADS}.` });
    if (H * PER.rows > D.MAX_THREADS) return Object.assign(base, { ok: false, reason: 'long', problem: `This would be ${H * PER.rows} rows long. A draft here can hold ${D.MAX_THREADS}.` });
    const threading = [], n = kinds.length, all = Array.from({ length: n }, (_, i) => i + 3);
    for (const k of at) threading.push(1, k + 3, 2, k + 3);
    // rows are woven from the bottom of the picture up
    const lifts = [], weftColors = [], weftThick = []; let i = 0;
    for (let y = H - 1; y >= 0; y--) for (let r = 0; r < PER.rows / 2; r++, i++) {
      const ground = all.filter(s => !b[y][at.indexOf(s - 3)]);
      lifts.push(D.maskOf([i % 2 + 1, ...ground]), D.maskOf(i % 2 ? all : [1, 2]));
      weftColors.push(1, 0); weftThick.push(1.25, 0.62);
    }
    const plan = D.planToTreadles(lifts, need), different = new Set(lifts).size;
    const draft = D.makeDraft({
      name: o.name || 'My picture', shafts: need, treadles: plan.tieup.length, threading, tieup: plan.tieup, treadling: plan.treadling,
      palette: [o.ground || D.dye('wool'), o.pattern || D.dye('madder')], warpColors: [0], weftColors, weftThick,
      set: { rowGap: 0.72, warpWide: 0.92, weftWide: 0.86 }, perCm: 9, fibre: 'cotton'
    });
    return Object.assign(base, { ok: true, draft, bitmap: b, levers: plan.levers, treadles: plan.tieup.length, different, longest: D.floats(D.drawdown(draft)).longest });
  }

  /* Look at the finished drawdown and say what picture is in it: a square is
     pattern where the pattern rows lie over three threads of every four. */
  function readBack(d) {
    const c = D.drawdown(d), W = c.w / PER.ends, H = c.h / PER.rows, out = [];
    for (let y = H - 1; y >= 0; y--) {
      const row = [];
      for (let x = 0; x < W; x++) {
        let over = 0, n = 0;
        for (let p = y * PER.rows; p < (y + 1) * PER.rows; p += 2) for (let e = x * PER.ends; e < (x + 1) * PER.ends; e++) { n++; if (!c.up[p * c.w + e]) over++; }
        row.push(over / n);
      }
      out.push(row);
    }
    return out;
  }

  /* text to cloth. way: 'across' or 'along'. Tries the round letters first. */
  function weaveWord(text, o) {
    o = o || {}; const clean = (text || '').trim();
    if (!clean) return { ok: false, problem: 'Write a word first.' };
    const probe = letters(clean, 'small');
    if (probe.missing.length) return { ok: false, reason: 'letters', problem: `There ${probe.missing.length === 1 ? 'is no pattern' : 'are no patterns'} here for ${probe.missing.join(' ')}. The letters A to Z, numbers and a few signs can be woven.` };
    let last = null;
    for (const font of o.font ? [o.font] : ['tall', 'small']) {
      const L = letters(clean, font).rows;
      const b = o.way === 'along' ? pad(flipRows(turn(L)), 2, 2) : pad(L, 2, 2);
      const r = weaveBitmap(b, Object.assign({}, o, { name: o.name || `\u201c${clean}\u201d` }));
      r.font = font; r.way = o.way || 'across';
      if (r.ok) return r;
      last = r;
    }
    if (last.reason === 'shafts' && o.way !== 'along') {
      const side = weaveWord(clean, Object.assign({}, o, { way: 'along' }));
      if (side.ok) { last.instead = 'along'; last.problem += ` Turned to run along the cloth, like a ribbon, it needs only ${side.shaftsNeeded}.`; }
      else last.problem += ' Try a shorter word, or one with fewer different letters.';
    } else if (last.reason === 'shafts') last.problem += ' Letters running along the cloth need 8 shafts at least.';
    else last.problem += ' Try fewer letters.';
    return last;
  }

  const PICTURES = {
    heart: ['...........', '..##...##..', '.####.####.', '.#########.', '.#########.', '..#######..', '...#####...', '....###....', '.....#.....', '...........'],
    tree: ['.......', '...#...', '..###..', '...#...', '..###..', '.#####.', '..###..', '.#####.', '...#...', '...#...', '.......'],
    star: ['.........', '....#....', '.#..#..#.', '..#.#.#..', '...###...', '.#######.', '...###...', '..#.#.#..', '.#..#..#.', '....#....', '.........'],
    bird: ['............', '..##........', '.####.......', '...###......', '...######.#.', '...#########', '....######..', '.....####...', '......#.....', '.....##.....', '............'],
    house: ['...........', '.....#.....', '....###.#..', '...#######.', '..#########', '..#######..', '..#.###.#..', '..#######..', '..###.###..', '..###.###..', '...........']
  };
  const picture = k => { const p = PICTURES[k], w = Math.max(...p.map(r => r.length)); return p.map(r => Array.from(r.padEnd(w, '.'), c => c === '#' ? 1 : 0)); };

  const api = { letters, columnsOf, weaveBitmap, weaveWord, readBack, pad, PER, PICTURES, picture, SMALL, TALL };
  root.Words = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
