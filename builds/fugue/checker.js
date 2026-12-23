/* Fugue machine: the examiner.
 *
 * Reads a finished score and checks it against the rules stated below. It shares
 * no code with the composer: it knows only notes, and works out every interval
 * for itself. The page shows its findings, and test.mjs relies on it.
 *
 * The rules, in words:
 *  1. Parallels. Two voices that both move to new notes at the same moment never go
 *     from one perfect fifth to another, or from one octave (or unison) to another.
 *  2. Clashes on the beat. On every beat, for every two voices: if their notes clash
 *     (a second, a seventh, any augmented or diminished interval, or a fourth above
 *     the lowest voice), one of the two notes must have been held over or reached by
 *     step, and must leave by step. A long held low note (a pedal) is excused.
 *  3. Ranges. Every voice stays inside its own range.
 *  4. Entries. Every labelled entry is the tune: same rhythm, same steps up and down,
 *     moved as a whole (bent only where an answer is allowed to bend), turned over or
 *     at half speed exactly as labelled. The last note may be cut short or held longer.
 *  5. The end. The last chord is the home chord with the home note lowest.
 *  6. Time. One note at a time in each voice, every note on the grid, all voices
 *     together filling whole bars.
 *  7. Single lines. Outside the given tune, no voice leaps a seventh, an augmented
 *     interval, or more than an octave.
 */
(function (root) {
  'use strict';
  var WHITE = [0, 2, 4, 5, 7, 9, 11];
  function key(n) { var o = Math.floor(n.s / 7); return 12 * (o + 1) + WHITE[n.s - 7 * o] + n.a; }

  /* number (1 = unison .. 7 = seventh, octaves removed) and size in semitones */
  function gap(p, q) {
    var hi = p, lo = q, a = key(p), b = key(q);
    if (a < b || a === b && p.s < q.s) { hi = q; lo = p; var c = a; a = b; b = c; }
    var steps = hi.s - lo.s, semis = a - b;
    if (steps < 0) return { num: 0, semis: semis };
    return { num: steps % 7 + 1, semis: semis - 12 * Math.floor(steps / 7), wide: steps };
  }
  function kind(g) {
    if (g.num === 1 && g.semis === 0) return 'octave';
    if (g.num === 5 && g.semis === 7) return 'fifth';
    if (g.num === 4 && g.semis === 5) return 'fourth';
    if (g.num === 3 && (g.semis === 3 || g.semis === 4)) return 'sweet';
    if (g.num === 6 && (g.semis === 8 || g.semis === 9)) return 'sweet';
    return 'clash';
  }

  function check(score) {
    var out = { parallels: [], clashes: [], halfClashes: [], range: [], entries: [], end: [], time: [], leaps: [], crossings: 0, beats: 0, notes: 0, held: 0, moments: 0 };
    var V = score.voices, T = score.ticks, n = V.length, i, j, t;

    /* a grid of which note sounds when */
    var grid = V.map(function (v, vi) {
      var g = new Array(T).fill(null), at = 0;
      v.notes.forEach(function (x, k) {
        if (x.t < at) out.time.push({ voice: vi, t: x.t, why: 'overlap' });
        if (x.t % 1 || x.d % 1 || x.d < 1) out.time.push({ voice: vi, t: x.t, why: 'off the grid' });
        if (x.t + x.d > T) out.time.push({ voice: vi, t: x.t, why: 'runs past the end' });
        at = x.t + x.d;
        for (var q = x.t; q < at && q < T; q++) g[q] = k;
        var m = key(x);
        if (m < v.lo || m > v.hi) out.range.push({ voice: vi, t: x.t, key: m });
        out.notes++;
      });
      return g;
    });
    if (T % score.bar) out.time.push({ why: 'the bars do not add up', t: T });

    function note(v, q) { return q >= 0 && q < T && grid[v][q] !== null ? V[v].notes[grid[v][q]] : null; }
    /* a step: to the next letter, or a half step sliding on the same letter */
    function step(a, b) { var m = Math.abs(key(a) - key(b)); return Math.abs(a.s - b.s) === 1 && m <= 2 && m > 0 || a.s === b.s && m === 1; }

    /* 1. parallels */
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) for (t = 1; t < T; t++) {
      var a = note(i, t), b = note(j, t);
      if (!a || !b || a.t !== t || b.t !== t) continue;
      var a0 = note(i, t - 1), b0 = note(j, t - 1);
      if (!a0 || !b0 || key(a0) === key(a) || key(b0) === key(b)) continue;
      var k1 = kind(gap(a, b)), k0 = kind(gap(a0, b0));
      if (k1 === k0 && (k1 === 'fifth' || k1 === 'octave')) out.parallels.push({ t: t, voices: [i, j], kind: k1 });
    }

    /* 2. clashes */
    function prepared(v, x, q) {
      if (x.t < q) return true;                               // was already sounding
      var p = note(v, q - 1);
      return !!p && (step(p, x) || key(p) === key(x) && p.s === x.s);
    }
    function resolved(v, x) {
      var k = V[v].notes.indexOf(x), y = V[v].notes[k + 1], end = x.t + x.d;
      while (y && y.t === end && key(y) === key(x) && y.s === x.s) { end = y.t + y.d; k++; y = V[v].notes[k + 1]; }
      return !!y && y.t === end && step(x, y);
    }
    function pedalAt(q) {
      var low = null, lv = -1;
      for (var v = 0; v < n; v++) { var x = note(v, q); if (x && (!low || key(x) < key(low))) { low = x; lv = v; } }
      return low && low.d >= score.bar && lv === n - 1 && q - low.t >= 0 && low.d >= 12 ? lv : -1;
    }
    for (t = 0; t < T; t += 2) {
      var on = t % 4 === 0, sounding = [];
      for (i = 0; i < n; i++) { var z = note(i, t); if (z) sounding.push(i); }
      if (on) { out.beats++; }
      var ped = pedalAt(t), up = sounding.filter(function (v) { return v !== ped; });
      var lowest = up.reduce(function (m, v) { return m < 0 || key(note(v, t)) < key(note(m, t)) ? v : m; }, -1);
      if (on) for (i = 0; i + 1 < up.length; i++) if (key(note(up[i], t)) < key(note(up[i + 1], t))) out.crossings++;
      for (i = 0; i < up.length; i++) for (j = i + 1; j < up.length; j++) {
        var p = note(up[i], t), r = note(up[j], t);
        if (!on && p.t !== t && r.t !== t) continue;
        var kd = kind(gap(p, r));
        if (kd === 'fourth' && (ped >= 0 || lowest !== up[i] && lowest !== up[j])) continue;
        if (kd !== 'clash' && kd !== 'fourth') continue;
        var good = prepared(up[i], p, t) && resolved(up[i], p) || prepared(up[j], r, t) && resolved(up[j], r);
        if (!good) (on ? out.clashes : out.halfClashes).push({ t: t, voices: [up[i], up[j]], kind: kd, tune: p.tag && r.tag ? 1 : 0 });
      }
    }

    /* 4. entries */
    var tune = score.study.rel, ans = score.study.answer.shift;
    score.entries.forEach(function (e) {
      if (e.form === 'companion') return;
      var why = checkEntry(e);
      if (why) out.entries.push({ t: e.start, voice: e.voice, form: e.form, why: why });
    });
    function checkEntry(e) {
      var slow = e.form === 'augmented' ? 2 : 1, first = null, bends = 0, prevOff = null;
      for (var k = 0; k < tune.length; k++) {
        var when = e.start + tune[k].t * slow, x = note(e.voice, when);
        if (!x || x.t !== when) return 'note ' + (k + 1) + ' is missing';
        if (k < tune.length - 1 && x.d !== tune[k].d * slow) return 'note ' + (k + 1) + ' has the wrong length';
        var off = e.form === 'inverted' ? x.s + tune[k].n : x.s - tune[k].n;
        if (e.form === 'answer') off -= ans[k];
        if (first === null) first = off;
        if (off !== first) return 'note ' + (k + 1) + ' is on the wrong step';
        if (k) {
          var y = note(e.voice, e.start + tune[k - 1].t * slow);
          var was = tune[k].semi - tune[k - 1].semi, now = key(x) - key(y);
          if (e.form === 'inverted') was = -was;
          var slack = e.form === 'answer' && ans[k] !== ans[k - 1] ? 3 : 1;
          if (Math.abs(was - now) > slack) return 'step ' + k + ' is bent too far';
          if (Math.abs(was - now) > 0) bends++;
        }
      }
      if (e.form === 'answer') { for (k = 0; k < ans.length; k++) if (ans[k] !== 4 && ans[k] !== 3) return 'the answer is neither at the fifth nor bent'; }
      e.exact = bends === 0;
      return null;
    }

    /* 5. the end */
    var home = score.home.pc, third = (home + 4) % 12, minorThird = (home + 3) % 12, fifth = (home + 7) % 12;
    var lastNotes = V.map(function (v, k) { return note(k, T - 1); }).filter(Boolean);
    var bass = lastNotes.reduce(function (m, x) { return !m || key(x) < key(m) ? x : m; }, null);
    if (!bass || key(bass) % 12 !== home) out.end.push('the lowest note at the end is not the home note');
    if (lastNotes.some(function (x) { var q = key(x) % 12; return q !== home && q !== third && q !== minorThird && q !== fifth; })) out.end.push('the last chord is not the home chord');
    if (!lastNotes.some(function (x) { var q = key(x) % 12; return q === third || q === minorThird; })) out.end.push('the last chord has no third');

    /* 7. single lines */
    V.forEach(function (v, vi) {
      for (var k = 1; k < v.notes.length; k++) {
        var x = v.notes[k - 1], y = v.notes[k];
        if (x.t + x.d !== y.t) continue;
        if (x.tag && y.tag) continue;                         // the tune itself, or its companion
        var d = Math.abs(x.s - y.s), m = Math.abs(key(x) - key(y));
        var bad = d === 0 ? m > 0 : d === 1 ? m > 2 : d === 2 ? m < 3 || m > 4 : d === 3 ? m > 5 : d === 4 ? m > 7 : d === 5 ? m < 8 || m > 9 : d === 6 ? m !== 9 : d === 7 ? m !== 12 : true;
        if (bad) out.leaps.push({ voice: vi, t: y.t, steps: d, semis: m });
      }
    });
    out.errors = out.parallels.length + out.clashes.length + out.range.length + out.entries.length + out.end.length + out.time.length + out.leaps.length;
    return out;
  }

  var X = { check: check };
  root.FugueChecker = X;
  if (typeof module !== 'undefined') module.exports = X;
})(typeof self !== 'undefined' ? self : globalThis);
