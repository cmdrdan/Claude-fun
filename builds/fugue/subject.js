/* Fugue machine: everything about the tune itself.
 * Finds its home key, writes the proper answer, turns it over, says what is
 * weak about it in plain words, and turns words into tunes.
 *
 * A raw tune is {bar: ticks in a bar (16 or 12), notes: [{t, d, m}]} with m a
 * key number (60 = middle C) and a tick one sixteenth note. Notes may also carry
 * their own spelling (s, a).
 */
(function (root) {
  'use strict';
  var T = typeof require !== 'undefined' && typeof module !== 'undefined' ? require('./theory.js') : root.FugueTheory;

  /* ---- tunes written for this machine ---- */
  /* 'G4:4' is a note four sixteenths long, 'r:2' a silence */
  var PRESETS = [
    { id: 'weathercock', name: 'Weathercock', about: 'a leap up, then a slow turn home', bar: 16, tempo: 84,
      tune: 'G4:4 D5:6 Eb5:2 C5:2 A4:2 Bb4:4 G4:2 C5:2 A4:4 F#4:4 G4:4' },
    { id: 'millwheel', name: 'Millwheel', about: 'quick and round', bar: 16, tempo: 76,
      tune: 'r:2 D5:1 E5:1 F#5:2 D5:2 G5:2 E5:2 A5:2 G5:2 F#5:1 E5:1 D5:1 C#5:1 D5:2 B4:2 E5:2 D5:1 C#5:1 B4:2 C#5:2 D5:4' },
    { id: 'longroad', name: 'Long road', about: 'sinks by half steps', bar: 16, tempo: 80,
      tune: 'B4:4 E5:4 D#5:4 D5:4 C#5:4 C5:4 B4:2 A4:2 F#4:2 D#4:2 E4:4' },
    { id: 'steppingstones', name: 'Stepping stones', about: 'three to the bar', bar: 12, tempo: 100,
      tune: 'F4:4 C5:4 A4:4 D5:4 C5:2 Bb4:2 A4:2 G4:2 A4:2 F4:2 Bb4:4 G4:4 A4:4' },
    { id: 'doorknock', name: 'Door knock', about: 'three taps and an answer', bar: 16, tempo: 82,
      tune: 'r:2 E5:2 E5:2 E5:2 F5:1 E5:1 D5:2 D5:2 D5:2 E5:1 D5:1 C5:2 A4:2 D5:2 B4:2 G#4:2 A4:4' },
    { id: 'oldbridge', name: 'Old bridge', about: 'broad and plain', bar: 16, tempo: 104,
      tune: 'Bb4:8 F5:8 D5:4 G5:8 F5:4 Eb5:4 D5:4 C5:8 Bb4:4' },
    { id: 'nightwatch', name: 'Night watch', about: 'dark, with one steep fall', bar: 16, tempo: 76,
      tune: 'G4:6 C5:2 Eb5:4 D5:2 C5:2 Ab5:4 B4:4 C5:2 D5:2 B4:4 C5:4' },
    { id: 'kite', name: 'Kite', about: 'climbs, dips, climbs again', bar: 16, tempo: 88,
      tune: 'r:2 G4:2 B4:2 D5:2 C5:2 A4:2 D5:2 F#5:2 G5:4 E5:2 C5:2 A4:2 D5:2 B4:4' }
  ];

  function parseTune(txt) {
    var t = 0, out = [];
    txt.trim().split(/\s+/).forEach(function (w) {
      var p = w.split(':'), d = parseInt(p[1], 10);
      if (p[0] !== 'r') { var n = T.parseNote(p[0]); out.push({ t: t, d: d, s: n.s, a: n.a, m: T.midi(n.s, n.a) }); }
      t += d;
    });
    return out;
  }
  function tuneOf(preset) { return { bar: preset.bar, tempo: preset.tempo, name: preset.name, notes: parseTune(preset.tune) }; }

  /* ---- home key ---- */
  var PROF = {
    maj: [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88],
    min: [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]
  };
  function findKeys(notes) {
    var w = new Array(12).fill(0), i, pc;
    notes.forEach(function (n) { w[T.mod(n.m, 12)] += Math.sqrt(n.d) + (n.t % 8 === 0 ? 0.5 : 0); });
    var mean = w.reduce(function (a, b) { return a + b; }, 0) / 12;
    var out = [];
    ['maj', 'min'].forEach(function (mode) {
      var p = PROF[mode], pm = p.reduce(function (a, b) { return a + b; }, 0) / 12;
      for (pc = 0; pc < 12; pc++) {
        var num = 0, dx = 0, dy = 0;
        for (i = 0; i < 12; i++) {
          var x = w[(pc + i) % 12] - mean, y = p[i] - pm;
          num += x * y; dx += x * x; dy += y * y;
        }
        var r = num / Math.sqrt((dx || 1) * dy);
        var first = T.mod(notes[0].m - pc, 12), last = T.mod(notes[notes.length - 1].m - pc, 12);
        var third = mode === 'maj' ? 4 : 3;
        r += first === 0 ? 0.22 : first === 7 ? 0.16 : first === third ? 0.02 : -0.12;
        r += last === 0 ? 0.3 : last === third ? 0.14 : last === 7 ? 0.1 : -0.1;
        /* notes foreign to the key */
        var scale = mode === 'maj' ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 9, 10, 11];
        notes.forEach(function (n, k) {
          var g = T.mod(n.m - pc, 12);
          if (scale.indexOf(g) < 0) r -= 0.09;
          if (g === 11 && notes[k + 1] && notes[k + 1].m === n.m + 1) r += 0.08;
          if (mode === 'min' && g === 10 && notes[k + 1] && notes[k + 1].m === n.m + 2) r -= 0.06;
        });
        out.push({ key: T.keyFromPc(pc, mode), r: r });
      }
    });
    out.sort(function (a, b) { return b.r - a.r; });
    return out;
  }

  /* write a key number as a proper note of the key, watching where it goes next */
  function spell(m, key, nextM) {
    var g = T.mod(m - key.pc, 12), up = nextM === undefined ? null : nextM - m, d, x;
    var maj = key.mode === 'maj';
    var tab = maj
      ? { 0: [0, 0], 2: [1, 0], 4: [2, 0], 5: [3, 0], 7: [4, 0], 9: [5, 0], 11: [6, 0], 1: [0, 1], 3: [2, -1], 6: [3, 1], 8: [4, 1], 10: [6, -1] }
      : { 0: [0, 0], 2: [1, 0], 3: [2, 0], 5: [3, 0], 7: [4, 0], 8: [5, 0], 10: [6, 0], 1: [1, -1], 4: [2, 1], 6: [3, 1], 9: [5, 1], 11: [6, 1] };
    d = tab[g][0]; x = tab[g][1];
    if (maj && g === 1 && up === -1) { d = 1; x = -1; }
    if (maj && g === 3 && up === 1) { d = 1; x = 1; }
    if (maj && g === 8 && up !== null && up < 0) { d = 5; x = -1; }
    var letter = (key.letter + d) % 7, a = key.sig[letter] + x;
    var oct = Math.round((m - a - T.MAJ[letter]) / 12) - 1;
    return { s: oct * 7 + letter, a: a };
  }

  /* ---- the study of a tune ---- */
  /* returns the tune in scale steps from its home note, its span, its answer */
  function study(raw, forceKey) {
    var bar = raw.bar || 16;
    var notes = raw.notes.slice().sort(function (a, b) { return a.t - b.t; }).map(function (n) { return { t: n.t, d: n.d, m: n.m, s: n.s, a: n.a }; });
    /* one voice sings one note at a time */
    notes.forEach(function (n, i) { var x = notes[i + 1]; if (x && n.t + n.d > x.t) n.d = Math.max(1, x.t - n.t); });
    /* start inside the first beat */
    var shift = notes[0].t - notes[0].t % 4;
    notes.forEach(function (n) { n.t -= shift; });
    var keys = findKeys(notes);
    var key = forceKey || keys[0].key;
    notes.forEach(function (n, i) {
      var sp = spell(n.m, key, notes[i + 1] && notes[i + 1].m);
      n.s = sp.s; n.a = sp.a;
    });
    /* steps from the home note nearest below the first notes */
    var low = Math.min.apply(null, notes.map(function (n) { return n.s; }));
    var tonic = key.letter + 7 * Math.floor((notes[0].s - key.letter) / 7);
    var rel = notes.map(function (n) { return { t: n.t, d: n.d, n: n.s - tonic, x: n.a - key.sig[T.mod(n.s, 7)], semi: n.m }; });

    var last = rel[rel.length - 1], end = last.t + last.d;
    var beatBar = bar / 4;
    /* where the next voice comes in: on the tune's last note if that falls on a
       strong beat, otherwise at the next one */
    var strongAt = function (t) { return bar === 16 ? t % 8 === 0 : t % 12 === 0; };
    var span;
    if (strongAt(last.t) && last.t >= 8) span = last.t;
    else { span = Math.max(8, last.t + 1); while (!strongAt(span)) span++; }
    var out = { raw: raw, bar: bar, beats: beatBar, key: key, keyRivals: keys.slice(1, 3), notes: notes, rel: rel, tonic: tonic, span: span, end: end, overlap: last.t >= span };
    out.answer = answerOf(out);
    /* if the tune's last note would grate against the next voice's first, let it finish first */
    if (out.overlap) {
      var L1 = rel.length - 1, sh = out.answer.shift;
      var grate = function (a, b) { var g = T.mod(a - b, 12); return g === 1 || g === 2 || g === 6 || g === 10 || g === 11; };
      var ans = place(out, 'answer', key, 4), sub = place(out, 'subject', key, 4);
      var m = function (n) { return T.midi(n.s, n.a); };
      if (grate(m(sub[L1]), m(ans[0])) || grate(m(ans[L1]), m(sub[0]))) { out.span += bar === 16 ? 8 : 12; out.overlap = false; }
    }
    out.fast = rel.filter(function (n) { return n.d === 1; }).length;
    out.pulse = out.fast >= 3 ? 1 : 2;
    out.low = low;
    return out;
  }

  /* The answer: the tune at the fifth. Where the opening leans on the fifth note of
     the scale, that note is answered by the home note, so the two openings share
     one key; if the tune has wandered into the key of the fifth, the answer must
     lead back. `shift` is how many steps up each note goes (4 plain, 3 bent). */
  function answerOf(st) {
    var rel = st.rel, n = rel.length, shift = rel.map(function () { return 4; });
    var key = st.key, bent = [];
    var dom = T.relatedKey(key, 4, key.mode === 'maj' ? 'maj' : 'min');
    function d(i) { return T.mod(rel[i].n, 7); }
    var head = -1, i;
    /* the opening: only home-chord notes, up to the first fifth */
    for (i = 0; i < Math.min(n, 5); i++) {
      if (rel[i].x !== 0 || d(i) !== 0 && d(i) !== 2 && d(i) !== 4) break;
      if (rel[i].t >= 8 && i > 1) break;
      if (d(i) === 4) { head = i; if (!(rel[i + 1] && d(i + 1) === 4 && rel[i + 1].x === 0)) break; }
    }
    /* only an opening on the fifth, or a leap to it straight from the first note, needs bending */
    var from = head;
    while (from > 0 && d(from - 1) === 4) from--;
    if (head >= 0 && from <= 1) {
      var tail = head;
      /* try to bend back at once, or a note or two later; take the smoothest */
      var best = null;
      for (var k = head + 1; k <= Math.min(n, head + 4); k++) {
        var c = (k - head - 1) * 1.2;
        for (i = head + 1; i < k; i++) if (d(i) !== 0 && d(i) !== 4 && d(i) !== 2) c += 0.6;
        if (k < n) c += joinCost(rel[k - 1], rel[k], 3, 4);
        if (from > 0) c += joinCost(rel[from - 1], rel[from], 4, 3);
        if (!best || c < best.c) best = { c: c, k: k };
      }
      if (best && best.c < 4) for (i = from; i < best.k; i++) shift[i] = 3;
      tail = best ? best.k : tail;
    }
    /* a tune that has moved to the key of the fifth: raised fourth rising to the fifth at the end */
    var mod = -1, bestM = null;
    if (n > 4 && d(n - 1) === 4 && rel[n - 1].x === 0) {
      for (i = n - 2; i >= Math.max(0, n - 5); i--) if (d(i) === 3 && rel[i].x === 1 && rel[i + 1].n === rel[i].n + 1) mod = i;
      if (mod > 0) {
        /* everything from here on is heard in the new key; go back as far as it stays true */
        for (var j = Math.max(1, Math.floor(n / 2) - 1); j <= mod; j++) {
          if (shift[j] === 3) continue;
          var cc = joinCost(rel[j - 1], rel[j], shift[j - 1], 3) + (mod - j) * 0.15;
          for (i = j; i < n; i++) { var y = inOther(rel[i], key, dom); if (Math.abs(y) > 0) cc += 0.4; }
          if (!bestM || cc < bestM.c) bestM = { c: cc, j: j };
        }
        if (bestM) for (i = bestM.j; i < n; i++) shift[i] = 3;
      }
    }
    for (i = 0; i < n; i++) if (shift[i] !== 4) bent.push(i);
    return { shift: shift, bent: bent, type: bent.length ? 'tonal' : 'real', key: dom, modulates: mod > 0, from: mod > 0 && bestM ? bestM.j : n };
  }
  function inOther(r, key, dom) {
    var s = key.letter + r.n, a = key.sig[T.mod(s, 7)] + r.x;
    return a - dom.sig[T.mod(s, 7)];
  }
  /* how badly the seam between two shifts distorts the tune */
  function joinCost(p, q, sp, sq) {
    if (sp === sq) return 0;
    var was = q.n - p.n, now = was + sq - sp;
    var c = 0.5;
    if (was !== 0 && now === 0) c += 2.2;
    if (was === 0) c += 2;
    if (Math.abs(was) === 1 && Math.abs(now) === 2) c += 0.9;
    if (was * now < 0) c += 4;
    if (Math.abs(now) === 6 || Math.abs(now) > 7) c += 3;
    return c;
  }

  /* ---- placing the tune: absolute notes for one entry ----
   * form: 'subject', 'answer', 'inverted', 'augmented'; key the local key;
   * oct whole octaves; returns [{t, d, s, a}]
   */
  function place(st, form, key, oct) {
    var rel = st.rel, base = key.letter + 7 * oct, out = [], i, s, a, x;
    var same = key.mode === st.key.mode;
    for (i = 0; i < rel.length; i++) {
      var r = rel[i];
      if (form === 'answer') {
        /* key is the home key of the statement being answered */
        var sh = st.answer.shift[i];
        s = base + r.n + sh;
        if (sh === 4) {
          var dk = T.relatedKey(key, 4, key.mode);
          a = dk.sig[T.mod(s, 7)] + fixAlter(r, st, i, dk);
        } else if (i < st.answer.from) a = key.sig[T.mod(s, 7)] + r.x;
        else {
          /* heard in the key of the fifth, answered in the home key */
          var y = inOther(r, st.key, st.answer.key);
          a = key.sig[T.mod(s, 7)] + y;
        }
        out.push({ t: r.t, d: r.d, s: s, a: a });
        continue;
      }
      if (form === 'inverted') {
        s = base + st.axis - r.n;
        a = key.sig[T.mod(s, 7)] + invAlter(st, i, s, key);
        out.push({ t: r.t, d: r.d, s: s, a: a });
        continue;
      }
      s = base + r.n;
      x = same ? r.x : fixAlter(r, st, i, key);
      a = key.sig[T.mod(s, 7)] + x;
      if (form === 'augmented') out.push({ t: r.t * 2, d: r.d * 2, s: s, a: a });
      else out.push({ t: r.t, d: r.d, s: s, a: a });
    }
    return out;
  }
  /* is a placed line still the same tune? Each move may differ by a half step at
     most (major against minor), more only where an answer bends */
  function faithful(st, form, line) {
    var rel = st.rel, sh = st.answer.shift;
    for (var i = 1; i < rel.length; i++) {
      var was = rel[i].semi - rel[i - 1].semi, now = T.midi(line[i].s, line[i].a) - T.midi(line[i - 1].s, line[i - 1].a);
      if (form === 'inverted') was = -was;
      if (Math.abs(was - now) > (form === 'answer' && sh[i] !== sh[i - 1] ? 3 : 1)) return false;
    }
    return true;
  }
  /* carry an accidental into a key of the other mode */
  function fixAlter(r, st, i, key) {
    if (key.mode === st.key.mode) return r.x;
    var d = T.mod(r.n, 7), nx = st.rel[i + 1], pv = st.rel[i - 1];
    /* a half-step slide on one letter is moved exactly, whatever the mode */
    if (nx && nx.n === r.n && nx.x !== r.x || pv && pv.n === r.n && pv.x !== r.x) {
      var soft = d === 2 || d === 5 || d === 6;
      return soft ? r.x + (st.key.mode === 'min' ? -1 : 1) : r.x;
    }
    if (st.key.mode === 'min') {
      if (d === 6 || d === 5) return r.x === 1 ? 0 : 0;
      return r.x;
    }
    /* major to minor: the seventh is raised when it rises home, or turns from it */
    if (d === 6 && r.x === 0) {
      if (nx && nx.n === r.n + 1) return 1;
      if (pv && pv.n === r.n + 1 && !(nx && nx.n === r.n - 1)) return 1;
      if (!nx || Math.abs(nx.n - r.n) > 1) return 1;
      return nx.n === r.n - 1 ? 0 : 1;
    }
    if (d === 5 && r.x === 0) return nx && nx.n === r.n + 1 && T.mod(nx.n, 7) === 6 ? (goesUp(st, i + 1) ? 1 : 0) : 0;
    if (d === 6 && r.x === -1) return 0;
    if (d === 5 && r.x === -1) return 0;
    if (d === 2 && r.x === -1) return 0;
    return r.x;
  }
  function goesUp(st, i) { var a = st.rel[i], b = st.rel[i + 1]; return b ? b.n > a.n : true; }
  function invAlter(st, i, s, key) {
    var d = T.mod(s - key.letter, 7);
    var q = st.rel[i], sib = st.rel[i + 1] && st.rel[i + 1].n === q.n && st.rel[i + 1].x !== q.x ? st.rel[i + 1] : st.rel[i - 1] && st.rel[i - 1].n === q.n && st.rel[i - 1].x !== q.x ? st.rel[i - 1] : null;
    if (sib) return q.x < sib.x ? 1 : 0;          // a half-step slide, mirrored: the lower one becomes the higher
    if (key.mode !== 'min') return 0;
    var rel = st.rel, me = rel[i].n, nx = rel[i + 1], pv = rel[i - 1];
    var toUp = nx ? me - nx.n : 0, fromUp = pv ? me - pv.n : 0;    // turned over: steps to next, steps from previous
    if (d === 6) {
      if (toUp === 1) return 1;
      if (toUp === -1) return 0;
      return 1;
    }
    if (d === 5) return toUp === 1 && nx && nx2(rel, i) ? 1 : 0;
    return 0;
  }
  function nx2(rel, i) { var b = rel[i + 1], c = rel[i + 2]; return c ? b.n - c.n === 1 : false; }

  /* ---- advice ---- */
  var NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

  /* everything that would make this a hard tune to weave, each with a weight */
  function troubles(raw) {
    var notes = raw.notes.slice().sort(function (a, b) { return a.t - b.t; }), out = [];
    if (!notes.length) return [{ id: 'empty', w: 99, say: 'There are no notes yet.' }];
    if (notes.length < 4) out.push({ id: 'few', w: 6 + (4 - notes.length) * 2, say: 'It has only ' + NUM[notes.length] + (notes.length === 1 ? ' note' : ' notes') + ', too few for an ear to recognise when it comes back.' });
    var st = study(raw), rel = st.rel, bar = st.bar, i;
    var ms = notes.map(function (n) { return n.m; });
    var hi = Math.max.apply(null, ms), lo = Math.min.apply(null, ms);
    if (hi - lo > 16) out.push({ id: 'wide', w: 3 + (hi - lo - 16) * 0.5, say: 'It ranges over ' + (hi - lo) + ' keys, so the voices will keep bumping into each other.' });
    if (hi - lo < 5 && notes.length >= 3) out.push({ id: 'narrow', w: 4, say: 'It hardly moves: from its lowest to its highest note is only ' + (hi - lo) + (hi - lo === 1 ? ' key.' : ' keys.') });
    var lastD = T.mod(rel[rel.length - 1].n, 7), lx = rel[rel.length - 1].x;
    if (!((lastD === 0 || lastD === 2 || lastD === 4) && lx === 0)) out.push({ id: 'end', w: 3.5, say: 'It stops in mid-air: the last note does not belong to the home chord, so the next voice has no firm ground to enter on.' });
    var fD = T.mod(rel[0].n, 7), fx = rel[0].x;
    if (!((fD === 0 || fD === 4) && fx === 0)) out.push({ id: 'start', w: fD === 2 && fx === 0 ? 0.8 : 2.2, say: 'It does not begin on the home note or the fifth above it, so it is slow to say what key it is in.' });
    var bad = 0, big = 0, where = -1;
    for (i = 1; i < notes.length; i++) {
      var k = Math.abs(notes[i].m - notes[i - 1].m);
      var ds = Math.abs(rel[i].n - rel[i - 1].n);
      if (k > 12) { big++; where = i; }
      else if (k === 6 && ds === 3 || k === 10 || k === 11 || (ds === 1 && k === 3)) { bad++; where = i; }
    }
    if (big) out.push({ id: 'jump', w: 3 * big, say: 'It has a jump of more than an octave, which is hard to follow once other voices join in.' });
    if (bad) out.push({ id: 'awkward', w: 1.8 * bad, say: 'It has an awkward jump (' + T.noteName(st.notes[where - 1].s, st.notes[where - 1].a, false) + ' to ' + T.noteName(st.notes[where].s, st.notes[where].a, false) + ') that clashes with most harmonies.' });
    var ds0 = {}; notes.forEach(function (n) { ds0[n.d] = 1; });
    if (Object.keys(ds0).length === 1 && notes.length > 3) out.push({ id: 'even', w: 1.6, say: 'Every note is the same length, so nothing in the rhythm helps you pick it out when it returns.' });
    var steps = 0, runs = 0, rep = 0;
    for (i = 1; i < rel.length; i++) { var q = rel[i].n - rel[i - 1].n; if (Math.abs(q) === 1) steps++; if (q === 0) rep++; if (i > 1 && Math.abs(q) === 1 && q === rel[i - 1].n - rel[i - 2].n) runs++; }
    if (notes.length >= 4 && runs >= rel.length - 2) out.push({ id: 'scale', w: 3, say: 'It is a plain scale. Any other voice might play a scale too, so the tune would hide.' });
    if (notes.length >= 4 && rep >= rel.length - 2 && rel.length > 3) out.push({ id: 'same', w: 5, say: 'It is mostly one note repeated.' });
    var outside = rel.filter(function (r, j) { var d = T.mod(r.n, 7); if (r.x === 0) return false; if (st.key.mode === 'min' && r.x === 1 && (d === 5 || d === 6)) return false; var nx = rel[j + 1]; return !(nx && Math.abs(nx.n - r.n) <= 1); }).length;
    if (outside) out.push({ id: 'outside', w: 1.4 * outside, say: outside === 1 ? 'One note lies outside its key and jumps away instead of leading anywhere.' : 'Several notes lie outside its key and jump away instead of leading anywhere.' });
    if (st.end > 4 * bar + 4) out.push({ id: 'long', w: 1 + (st.end - 4 * bar) / 8, say: 'It is long: over four bars before the second voice gets a turn.' });
    if (st.end < 8 && notes.length >= 4) out.push({ id: 'short', w: 2, say: 'It is over in a moment, before the ear has settled on it.' });
    return out;
  }
  function weight(tr) { return tr.reduce(function (a, b) { return a + b.w; }, 0); }

  /* the smallest single change that helps most */
  function advise(raw) {
    var tr = troubles(raw), w0 = weight(tr);
    tr.sort(function (a, b) { return b.w - a.w; });
    if (!tr.length || w0 < 1.5) return { troubles: tr, weight: w0, fix: null };
    var notes = raw.notes.slice().sort(function (a, b) { return a.t - b.t; });
    var best = null, st = notes.length ? study(raw) : null;
    function consider(edit, size, say) {
      var r2 = { bar: raw.bar, tempo: raw.tempo, name: raw.name, notes: edit };
      var w = weight(troubles(r2)) + size;
      if (!best || w < best.w - 1e-9) best = { w: w, raw: r2, say: say };
    }
    notes.forEach(function (n, i) {
      for (var k = -14; k <= 14; k++) {
        if (!k) continue;
        var m = n.m + k; if (m < 48 || m > 84) continue;
        /* offer only notes of the home key */
        var sp = spell(m, st.key); if (sp.a !== st.key.sig[T.mod(sp.s, 7)] && !(st.key.mode === 'min' && T.mod(m - st.key.pc, 12) === 11)) continue;
        var e = notes.map(function (x) { return { t: x.t, d: x.d, m: x.m }; }); e[i].m = m;
        consider(e, 0.25 + Math.abs(k) * 0.07 + (i === 0 ? 0.3 : 0), describePitch(i, notes.length, n.m, m, st.key));
      }
      [0.5, 1.5, 2].forEach(function (f) {
        var d = n.d * f; if (d !== Math.round(d) || d < 1 || d > 16) return;
        var e = [], add = d - n.d;
        notes.forEach(function (x, j) { e.push({ t: x.t + (j > i ? add : 0), d: j === i ? d : x.d, m: x.m }); });
        consider(e, 0.35 + (i === 0 ? 0 : 0.15), 'Make the ' + ord(i, notes.length) + ' note ' + (f > 1 ? 'longer.' : 'shorter.'));
      });
    });
    /* a tune flung over many octaves: fold it into one voice's reach */
    var folded = 0, near = notes[0].m, mid = near;
    while (mid > 77) mid -= 12; while (mid < 55) mid += 12;
    var e3 = notes.map(function (x) {
      var m = x.m; near = mid;
      while (m - near > 7) m -= 12; while (near - m > 7) m += 12;
      if (m !== x.m) folded++;
      return { t: x.t, d: x.d, m: m };
    });
    if (folded) consider(e3, 0.4 + folded * 0.2, 'Move ' + (folded === 1 ? 'one note' : (NUM[folded] || folded) + ' notes') + ' by an octave, so that the whole tune lies within reach of one voice.');
    if (notes.length < 14) {
      var L = notes[notes.length - 1], end = L.t + L.d, home = L.m - T.mod(L.m - st.key.pc, 12);
      if (L.m - home > 6) home += 12;
      var ap = Math.ceil(end / 4) * 4;
      var e2 = notes.map(function (x) { return { t: x.t, d: x.d, m: x.m }; });
      e2[e2.length - 1].d = Math.min(8, ap - L.t);
      e2.push({ t: ap, d: 4, m: home });
      consider(e2, 0.5, 'Add one more note at the end: ' + nameIn(home, st.key) + ', the home note.');
    }
    if (best && best.w < w0 - 1) {
      var left = troubles(best.raw);
      return { troubles: tr, weight: w0, fix: { raw: best.raw, say: best.say, weight: weight(left), left: left } };
    }
    return { troubles: tr, weight: w0, fix: null };
  }
  function nameIn(m, key) { var sp = spell(m, key); return plain(T.noteName(sp.s, sp.a, false)); }
  function plain(n) { return n.replace('##', ' double sharp').replace('bb', ' double flat').replace('#', ' sharp').replace(/b$/, ' flat'); }
  function ord(i, n) {
    if (i === n - 1) return 'last';
    return ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'][i] || (i + 1) + 'th';
  }
  function describePitch(i, n, from, to, key) {
    var a = nameIn(from, key), b = nameIn(to, key);
    if (a === b) return 'Move the ' + ord(i, n) + ' note ' + (to > from ? 'up' : 'down') + ' an octave.';
    return 'Change the ' + ord(i, n) + ' note from ' + a + (Math.abs(to - from) > 6 ? (to > from ? ' up' : ' down') : '') + ' to ' + b + '.';
  }

  /* ---- words into tunes ----
   * A to G are the notes of those names; after G the alphabet starts again at A.
   * Vowels are long, other letters short. Then the tune is fitted into the key
   * that suits it, and led home if the word does not end there.
   */
  /* a tune played freely on the keys: guess the beat, then round every note to it.
     events: [{m, on, off}] in milliseconds */
  function fromPlaying(events) {
    var ev = events.slice().sort(function (a, b) { return a.on - b.on; }), i;
    /* keys struck together: keep the later one */
    ev = ev.filter(function (e, k) { return !(ev[k + 1] && ev[k + 1].on - e.on < 45); }).slice(0, 32);
    if (!ev.length) return null;
    var gaps = [], best = null;
    for (i = 1; i < ev.length; i++) gaps.push(ev[i].on - ev[i - 1].on);
    if (!gaps.length) gaps.push(500);
    var OK = [1, 2, 3, 4, 6, 8, 12, 16];
    /* u: milliseconds in one sixteenth */
    for (var u = 80; u <= 420; u *= 1.015) {
      var err = 0, sum = 0, odd = 0;
      for (i = 0; i < gaps.length; i++) {
        var x = gaps[i] / u, b = OK[0];
        OK.forEach(function (o) { if (Math.abs(Math.log(x / o)) < Math.abs(Math.log(x / b))) b = o; });
        err += Math.pow(Math.log(x / b), 2); sum += b; odd += b % 2 ? 1 : 0;
      }
      var mean = sum / gaps.length;
      var c = err / gaps.length * 30 + 0.45 * Math.pow(Math.log2(mean / 3), 2) + 0.35 * odd / gaps.length;
      if (!best || c < best.c) best = { c: c, u: u };
    }
    var notes = [], t = 0;
    ev.forEach(function (e, k) {
      var x = (k < gaps.length && ev.length > 1 ? gaps[k] : Math.max(1, e.off - e.on)) / best.u, b = OK[0];
      if (k === ev.length - 1) x = Math.min(4, Math.max(4, x));
      OK.forEach(function (o) { if (Math.abs(Math.log(x / o)) < Math.abs(Math.log(x / b))) b = o; });
      notes.push({ t: t, d: b, m: e.m }); t += b;
    });
    var tempo = Math.round(Math.max(56, Math.min(120, 15000 / best.u)));
    return { bar: 16, tempo: tempo, notes: notes };
  }
  function fromWord(word) {
    var letters = word.toUpperCase().normalize('NFD').replace(/[^A-Z]/g, '').slice(0, 14).split('');
    if (letters.length < 2) return null;
    var pcs = letters.map(function (c) { return 'ABCDEFG'[(c.charCodeAt(0) - 65) % 7]; });
    var vowel = letters.map(function (c) { return 'AEIOUY'.indexOf(c) >= 0; });
    var best = null;
    for (var tonic = 0; tonic < 7; tonic++) ['maj', 'min'].forEach(function (mode) {
      var L = 'CDEFGAB'[tonic];
      var pcT = T.MAJ[tonic];
      var key = T.makeKey(tonic, 0, mode);
      if (key.sig.some(function (x) { return Math.abs(x) > 1; }) || key.sig.reduce(function (a, b) { return a + Math.abs(b); }, 0) > 4) return;
      var s = null, t = 0, notes = [];
      pcs.forEach(function (p, i) {
        var l = 'CDEFGAB'.indexOf(p), c;
        if (s === null) c = 28 + l + (l < 2 ? 7 : 0);
        else { c = s + T.mod(l - s, 7); if (c - s > 3) c -= 7; if (c < 28 - 1) c += 7; if (c > 28 + 11) c -= 7; }
        s = c;
        var d = vowel[i] ? 4 : 2;
        /* keep long notes on the beat */
        if (d === 4 && t % 4 === 2) d = 2 + (i % 2 ? 4 : 0);
        notes.push({ t: t, d: d, s: s, letter: letters[i] });
        t += d;
      });
      if (t % 4) { notes[notes.length - 1].d += 4 - t % 4; t += 4 - t % 4; }
      /* lead home */
      var last = notes[notes.length - 1], deg = T.deg(key, last.s), added = 0;
      if (deg !== 0 && deg !== 2 && deg !== 4) {
        var to = deg === 6 ? last.s + 1 : deg === 5 ? last.s - 1 : deg === 3 ? last.s - 1 : last.s - 1;
        notes.push({ t: t, d: 4, s: to, letter: '' }); added = 1; t += 4;
      } else if (last.t % 4) { last.d += 0; }
      notes.forEach(function (n, i) {
        var d = T.deg(key, n.s), x = 0, nx = notes[i + 1];
        if (mode === 'min' && d === 6) x = !nx || nx.s === n.s + 1 || Math.abs(nx.s - n.s) > 1 ? 1 : 0;
        if (mode === 'min' && d === 5 && nx && nx.s === n.s + 1 && notes[i + 2] && notes[i + 2].s === n.s + 2) x = 1;
        n.a = key.sig[T.mod(n.s, 7)] + x;
        n.m = T.midi(n.s, n.a);
      });
      var raw = { bar: 16, notes: notes, word: letters.join('') };
      var w = weight(troubles(raw)) + added * 0.6 + key.sig.reduce(function (a, b) { return a + Math.abs(b); }, 0) * 0.25;
      var found = findKeys(notes)[0].key;
      if (found.pc !== key.pc || found.mode !== key.mode) w += 2.5;
      if (T.deg(key, notes[0].s) === 0) w -= 0.3;
      if (!best || w < best.w) best = { w: w, raw: raw, key: key, added: added };
    });
    best.raw.added = best.added;
    return best.raw;
  }

  var S = { PRESETS: PRESETS, parseTune: parseTune, tuneOf: tuneOf, findKeys: findKeys, spell: spell, study: study, place: place, faithful: faithful, moveAccidental: fixAlter, troubles: troubles, advise: advise, weight: weight, fromWord: fromWord, fromPlaying: fromPlaying, plain: plain, nameIn: nameIn };
  root.FugueSubject = S;
  if (typeof module !== 'undefined') module.exports = S;
})(typeof self !== 'undefined' ? self : globalThis);
