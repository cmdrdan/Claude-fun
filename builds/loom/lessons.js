/* Six small lessons, from plain weave to a twill of your own. Each one watches
   the loom or the draft and knows when it has been done. */
(function (root) {
  'use strict';
  const D = root.Draft || require('./draft.js');
  const base = o => D.makeDraft(Object.assign({ palette: [D.dye('wool'), D.dye('madder')], warpColors: [0], weftColors: [1], perCm: 6, fibre: 'wool' }, o));
  const four = (n, tieup) => base({ name: 'My twill', shafts: 4, treadles: 4, threading: D.straight(4, 16), tieup, treadling: Array.from({ length: 16 }, (_, i) => 1 << i % 4) });

  /* +1 where each shaft (or treadle) is the next one on, -1 where it goes back */
  function steps(a, n) { let on = 0, back = 0; for (let i = 1; i < a.length; i++) { const k = D.mod(a[i] - a[i - 1], n); if (k === 1) on++; else if (k === n - 1) back++; } return { on, back }; }
  /* the first place where the steps stop going on and go back */
  function turnAt(a, n) { for (let i = 1; i < a.length - 1; i++) if (D.mod(a[i] - a[i - 1], n) === 1 && D.mod(a[i + 1] - a[i], n) === n - 1) return i; return -1; }
  const treadleRun = d => d.treadling.map(m => 32 - Math.clz32(m));
  const turns = (a, n) => { const s = steps(a, n); return s.on > 1 && s.back > 1; };

  /* The one rule of a twill: every treadle lifts what the last one lifted, one
     shaft along. The last treadle leads back to the first. */
  function twillRule(d) {
    const n = d.shafts, full = (1 << n) - 1, up = m => ((m << 1) | (m >> (n - 1))) & full;
    if (d.treadles < n) return false;
    const t = d.tieup.slice(0, n);
    return t.every((m, i) => m !== 0 && m !== full && up(m) === t[(i + 1) % n]);
  }

  /* tools: when the buttons under the draft are needed. 'never', 'before' the
     lesson is done, or 'after'. see: the crossing the
     paper should show in the middle once it is done, and how many rows. */
  const LIST = [
    {
      title: 'Over and under', place: 'weave', need: 'Weave six rows.',
      start: () => base({ name: 'Plain weave', shafts: 2, treadles: 2, threading: D.straight(2, 16), tieup: [1, 2], treadling: Array.from({ length: 16 }, (_, i) => 1 << i % 2), set: { rowGap: 1, warpWide: 0.92, weftWide: 0.92 } }), rows: 4, ends: 40,
      text: 'The long threads stretched on the loom are the warp threads. The shuttle carries the weft thread across them. Press treadle 1, then treadle 2, and keep changing over for six rows.',
      after: 'That is plain weave: over one, under one, and the next row does the opposite. No cloth has more crossings, so none is firmer.',
      sofar: s => { let n = 0; const r = s.rows; while (n < 6 && n < r.length && (n === 0 || r[r.length - n] !== r[r.length - 1 - n])) n++; return n; },
      done: s => LIST[0].sofar(s) === 6
    },
    {
      title: 'Why a thread is on top', place: 'draft', part: 'cloth', tools: 'never', need: 'Tap a warp thread, then a weft thread.',
      start: () => LIST[0].start(),
      text: 'This is the draft: the same loom, drawn on squared paper. Each warp thread is on one shaft. The tie-up shows which shafts each treadle lifts. Tap the cloth where a warp thread is on top, then where a weft thread is on top.',
      after: 'A warp thread is on top when the treadle for that row lifts its shaft. If not, the weft thread is on top. All cloth from a treadle loom comes from that one rule.',
      done: s => !!(s.askedWarp && s.askedWeft)
    },
    {
      title: 'Four shafts make a twill', place: 'draft', part: 'tieup', tools: 'never', need: 'Mark two squares under Tie-up, in the last column.',
      start: () => four(4, [3, 6, 12, 0]),
      text: 'Treadle 1 lifts shafts 1 and 2. Treadle 2 lifts 2 and 3. Treadle 3 lifts 3 and 4. Each one moves along by one shaft. Mark the two shafts that treadle 4 should lift. After shaft 4 comes shaft 1 again.',
      after: 'The steps join into a slanting line, and that is a twill. Each float is two threads long, so the cloth bends more easily than plain weave.',
      done: s => s.draft.shafts === 4 && twillRule(s.draft)
    },
    {
      title: 'Turn the line round', place: 'draft', part: 'treadling', tools: 'before', need: 'Mirror the treadling.', see: d => ({ e: 0, p: turnAt(treadleRun(d), d.treadles), rows: 18 }),
      start: () => four(4, [3, 6, 12, 9]), carry: d => twillRule(d) && d.treadles === 4,
      text: 'The line slants because the treadles go 1, 2, 3, 4. Press them backwards and it slants the other way. Choose Treadling below, then Mirror.',
      after: 'The line goes up, turns, and comes back. You changed only the treadling. The threading and the tie-up are the same.',
      done: s => turns(treadleRun(s.draft), s.draft.treadles)
    },
    {
      title: 'Turn the threading too', place: 'draft', part: 'threading', tools: 'before', need: 'Mirror the threading.', see: d => ({ e: d.threading.length, p: turnAt(treadleRun(d), d.treadles), rows: 20 }),
      start: () => Object.assign(four(4, [3, 6, 12, 9]), D.editPart(four(4, [3, 6, 12, 9]), 'treadling', 'mirror')), carry: d => twillRule(d) && turns(treadleRun(d), d.treadles),
      text: 'Now choose Threading, then Mirror. The warp threads will go through the shafts 1, 2, 3, 4 and back again.',
      after: 'When the threading and the treadling both turn, the lines close into diamonds. Weavers call the threading a point threading.',
      done: s => turns(s.draft.threading, s.draft.shafts) && turns(treadleRun(s.draft), s.draft.treadles)
    },
    {
      title: 'A twill of your own', place: 'draft', part: 'tieup', tools: 'after', need: 'Mark one or three squares in every column under Tie-up.',
      start: () => LIST[4].start(), carry: d => d.shafts >= 3,
      text: 'A twill has one rule: each treadle lifts what the last one lifted, moved along by one shaft. Until now that was two shafts. Change the tie-up so that every treadle lifts one shaft, or three, and keep the rule.',
      after: 'This twill is yours. Try new colours or a longer threading, then go to Weave and make it.',
      done: s => { const d = s.draft; if (!twillRule(d)) return false; return !(d.shafts === 4 && D.listOf(d.tieup[0]).length === 2) && D.clapham(D.drawdown(d)); }
    }
  ];
  const api = { LIST, twillRule, turns, turnAt, treadleRun };
  root.Lessons = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
