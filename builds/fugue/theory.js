/* Fugue machine: notes, keys and chords.
 *
 * A pitch is a letter step plus an alteration, never just a key number, so that
 * F sharp and G flat stay different notes and every interval has its true name.
 *   s  diatonic step, counted from C of octave 0 (middle C, C4, is step 28)
 *   a  alteration in semitones (+1 sharp, -1 flat)
 */
(function (root) {
  'use strict';

  var LETTERS = 'CDEFGAB';
  var MAJ = [0, 2, 4, 5, 7, 9, 11];
  var MIN = [0, 2, 3, 5, 7, 8, 10];

  function mod(n, m) { return ((n % m) + m) % m; }

  function midi(s, a) { return 12 * (Math.floor(s / 7) + 1) + MAJ[mod(s, 7)] + a; }

  function noteName(s, a, withOctave) {
    var acc = a === 0 ? '' : a > 0 ? new Array(a + 1).join('#') : new Array(-a + 1).join('b');
    return LETTERS[mod(s, 7)] + acc + (withOctave === false ? '' : Math.floor(s / 7));
  }

  /* 'F#4' -> {s, a} */
  function parseNote(txt) {
    var m = /^([A-Ga-g])([#b]*)(-?\d+)$/.exec(txt);
    if (!m) throw new Error('bad note ' + txt);
    var l = LETTERS.indexOf(m[1].toUpperCase());
    var a = 0;
    for (var i = 0; i < m[2].length; i++) a += m[2][i] === '#' ? 1 : -1;
    return { s: 7 * parseInt(m[3], 10) + l, a: a };
  }

  /* ---- keys ---- */

  /* pc -> preferred spelling of a tonic, chosen to keep signatures small */
  var MAJOR_TONICS = { 0: 'C', 1: 'Db', 2: 'D', 3: 'Eb', 4: 'E', 5: 'F', 6: 'F#', 7: 'G', 8: 'Ab', 9: 'A', 10: 'Bb', 11: 'B' };
  var MINOR_TONICS = { 0: 'C', 1: 'C#', 2: 'D', 3: 'Eb', 4: 'E', 5: 'F', 6: 'F#', 7: 'G', 8: 'G#', 9: 'A', 10: 'Bb', 11: 'B' };

  var keyCache = {};
  /* letter 0..6, alter, mode 'maj' | 'min' */
  function makeKey(letter, alter, mode) {
    var id = letter + ',' + alter + ',' + mode;
    if (keyCache[id]) return keyCache[id];
    var scale = mode === 'maj' ? MAJ : MIN;
    var sig = [];
    var base = MAJ[letter] + alter;
    for (var d = 0; d < 7; d++) {
      var l = (letter + d) % 7;
      var want = base + scale[d];
      var have = MAJ[l] + (letter + d >= 7 ? 12 : 0);
      sig[l] = want - have;
    }
    var k = {
      id: id, letter: letter, alter: alter, mode: mode, sig: sig,
      pc: mod(base, 12),
      name: LETTERS[letter] + (alter > 0 ? ' sharp' : alter < 0 ? ' flat' : '') + (mode === 'maj' ? ' major' : ' minor'),
      short: noteName(letter, alter, false) + (mode === 'maj' ? '' : 'm')
    };
    keyCache[id] = k;
    return k;
  }
  function keyFromPc(pc, mode) {
    var t = (mode === 'maj' ? MAJOR_TONICS : MINOR_TONICS)[mod(pc, 12)];
    var n = parseNote(t + '0');
    return makeKey(n.s, n.a, mode);
  }
  function deg(key, s) { return mod(s - key.letter, 7); }
  /* the alteration a step carries in this key, plus x extra semitones */
  function inKey(key, s, x) { return key.sig[mod(s, 7)] + (x || 0); }
  /* key whose tonic is `d` diatonic degrees above, in the given mode */
  function relatedKey(key, d, mode) {
    var s = key.letter + d;
    var a = key.sig[mod(s, 7)];
    return makeKey(mod(s, 7), a, mode);
  }

  /* ---- chords ----
   * Written as degree:extra, extra being semitones above the key's own scale
   * (natural minor for minor keys). f = function group used by the grammar.
   */
  var TABLE = {
    maj: {
      I: ['0 2 4'], ii: ['1 3 5'], iii: ['2 4 6'], IV: ['3 5 0'], V: ['4 6 1'], vi: ['5 0 2'], viio: ['6 1 3'],
      V7: ['4 6 1 3'], ii7: ['1 3 5 0'], IV7: ['3 5 0 2'], vi7: ['5 0 2 4'], iii7: ['2 4 6 1'],
      'V7/V': ['1 3+ 5 0', 'V'], 'viio/V': ['3+ 5 0', 'V'], 'V7/vi': ['2 4+ 6 1', 'vi'], 'V/vi': ['2 4+ 6', 'vi'],
      'V7/ii': ['5 0+ 2 4', 'ii'], 'V/ii': ['5 0+ 2', 'ii'], 'V7/IV': ['0 2 4 6-', 'IV'], 'V/V': ['1 3+ 5', 'V'],
      iv: ['3 5- 0'], 'viio7': ['6 1 3 5-'], 'V/iii': ['6 1+ 3+', 'iii']
    },
    min: {
      i: ['0 2 4'], iio: ['1 3 5'], III: ['2 4 6'], iv: ['3 5 0'], v: ['4 6 1'], V: ['4 6+ 1'], VI: ['5 0 2'], VII: ['6 1 3'],
      viio: ['6+ 1 3'], viio7: ['6+ 1 3 5'], V7: ['4 6+ 1 3'], iio7: ['1 3 5 0'], VII7: ['6 1 3 5', 'III'],
      VI7: ['5 0 2 4'], iv7: ['3 5 0 2'], IV: ['3 5+ 0'], 'V7/iv': ['0 2+ 4 6', 'iv'], 'V/iv': ['0 2+ 4', 'iv'],
      'V7/V': ['1 3+ 5+ 0', 'V'], 'V/V': ['1 3+ 5+', 'V'], 'viio/V': ['3+ 5+ 0', 'V'], 'viio7/V': ['3+ 5+ 0 2', 'V'],
      'N6': ['1- 3 5'], 'V7/VI': ['2 4 6 1-', 'VI'], I: ['0 2+ 4']
    }
  };

  /* What may follow what, as costs. Degrees 0..6 by root. */
  var NEXT = {
    maj: [
      /* I   */[0.4, 0.2, 1.0, 0, 0, 0.2, 0.6],
      /* ii  */[3.0, 0.4, 3.0, 1.6, 0, 2.2, 0.2],
      /* iii */[3.0, 1.6, 0.4, 0.3, 2.6, 0, 3.0],
      /* IV  */[0.8, 0.2, 2.6, 0.4, 0, 1.8, 0.2],
      /* V   */[0, 3.4, 2.8, 3.2, 0.4, 0.8, 1.6],
      /* vi  */[2.0, 0, 1.4, 0.2, 0.6, 0.4, 1.2],
      /* vii */[0, 3.4, 0.8, 3.4, 0.8, 2.4, 0.4]
    ],
    min: [
      /* i   */[0.4, 0.4, 0.6, 0, 0, 0.2, 0.4],
      /* ii  */[3.0, 0.4, 3.0, 1.6, 0, 2.2, 0.2],
      /* III */[2.4, 1.2, 0.4, 0.4, 2.0, 0, 1.2],
      /* iv  */[0.8, 0.2, 2.0, 0.4, 0, 1.8, 0.3],
      /* V   */[0, 3.4, 2.8, 3.0, 0.4, 0.8, 1.6],
      /* VI  */[2.0, 0, 1.4, 0.2, 0.6, 0.4, 0.6],
      /* vii */[0.2, 3.4, 0.2, 3.0, 0.8, 1.8, 0.4]
    ]
  };

  var ROOTDEG = { I: 0, i: 0, ii: 1, iio: 1, iii: 2, III: 2, IV: 3, iv: 3, V: 4, v: 4, vi: 5, VI: 5, vii: 6, VII: 6, viio: 6 };

  var chordCache = {};
  function chordsOf(key) {
    if (chordCache[key.id]) return chordCache[key.id];
    var out = [], byName = {};
    var tab = TABLE[key.mode];
    Object.keys(tab).forEach(function (name) {
      var parts = tab[name][0].split(' ');
      var alt = [99, 99, 99, 99, 99, 99, 99]; // letter -> alteration, 99 = not in chord
      var letters = [];
      parts.forEach(function (p) {
        var d = parseInt(p, 10);
        var x = p.indexOf('+') > 0 ? 1 : p.indexOf('-') > 0 ? -1 : 0;
        var l = (key.letter + d) % 7;
        alt[l] = key.sig[l] + x;
        letters.push(l);
      });
      var rootDeg = parseInt(parts[0], 10);
      var rootLetter = letters[0];
      var pcs = letters.map(function (l) { return mod(MAJ[l] + alt[l], 12); });
      var third = mod(pcs[1] - pcs[0], 12), fifth = mod(pcs[2] - pcs[0], 12);
      var target = tab[name][1] || null;
      var isDom = name === 'V' || name === 'V7' || name.indexOf('viio') === 0 || (target && true);
      var ch = {
        name: name, key: key, idx: 0, rootDeg: rootDeg, root: rootLetter, third: letters[1], fifth: letters[2],
        seventh: letters.length > 3 ? letters[3] : -1,
        alt: alt, letters: letters, pcs: pcs,
        pcKey: pcs.slice().sort(function (a, b) { return a - b; }).join('.'),
        dim: fifth === 6, minor3: third === 3,
        dominant: !!isDom, target: target,
        lead: -1, chromatic: !!target || name === 'iv' && key.mode === 'maj' || name === 'N6' || (name === 'viio7' && key.mode === 'maj')
      };
      /* the leading note of a dominant-type chord: major third, or root of a dim chord */
      if (isDom) ch.lead = ch.dim ? rootLetter : (third === 4 ? letters[1] : -1);
      ch.base = 0;
      if (ch.seventh >= 0) ch.base += 0.5;
      if (name === 'iii' || name === 'III') ch.base += 0.7;
      if (name === 'v') ch.base += 1.3;
      if (name === 'IV' && key.mode === 'min') ch.base += 1.6;
      if (name === 'VII') ch.base += 0.4;
      if (name === 'I' && key.mode === 'min') ch.base += 50;
      if (ch.target) ch.base += 1.6;
      if (name === 'VII7') ch.base -= 1.2;
      if (name === 'iv' && key.mode === 'maj') ch.base += 4;
      if (name === 'viio7' && key.mode === 'maj') ch.base += 3;
      if (name === 'N6') ch.base += 4;
      if (name === 'IV7' || name === 'vi7' || name === 'iii7' || name === 'VI7' || name === 'iv7') ch.base += 0.7;
      ch.idx = out.length;
      out.push(ch);
      byName[name] = ch;
    });
    out.byName = byName;
    out.id = key.id;
    chordCache[key.id] = out;
    return out;
  }

  var progCache = new Map();
  /* cost of moving from chord a to chord b (they may live in different keys) */
  function progression(a, b) {
    var id = a.key.id + a.name + '>' + b.key.id + b.name;
    var v = progCache.get(id);
    if (v !== undefined) return v;
    v = progressionRaw(a, b);
    progCache.set(id, v);
    return v;
  }
  function progressionRaw(a, b) {
    if (a.pcKey === b.pcKey) return 0;
    /* hear a in b's key if it has a plain meaning there */
    var from = a, foreign = false;
    if (a.key !== b.key) {
      var all = chordsOf(b.key), best = null;
      for (var i = 0; i < all.length; i++) if (all[i].pcKey === a.pcKey && (!best || all[i].base < best.base)) best = all[i];
      if (best) from = best; else foreign = true;
    }
    if (foreign) {
      /* no shared meaning: fine only when it resolves like a dominant */
      if (a.dominant && a.target === null) {
        var down = mod(a.pcs[0] - b.pcs[0], 12);
        if (a.dim ? mod(b.pcs[0] - a.pcs[0], 12) === 1 : down === 7) return 0.5;
      }
      var common = b.pcs.filter(function (p) { return a.pcs.indexOf(p) >= 0; }).length;
      return b.dominant ? (common ? 1.6 : 2.8) : (common ? 2.4 : 4);
    }
    var key = b.key;
    if (from.target) {
      var tdeg = ROOTDEG[from.target];
      if (b.rootDeg === tdeg && !b.dim) return b.minor3 || b.name === 'V' || b.name === 'V7' || key.mode === 'min' ? 0 : 0.2;
      if (b.target === from.target) return 0.3;
      if (b.dominant) return 3;
      return 6;
    }
    if (b.target) {
      if (b.target === from.name) return 0.8;
      return NEXT[key.mode][from.rootDeg][ROOTDEG[b.target]] * 0.5 + 0.8 + (from.dominant ? 2 : 0);
    }
    var c = NEXT[key.mode][from.rootDeg][b.rootDeg];
    /* minor: v and VII want to fall, not to act as dominants */
    if (key.mode === 'min') {
      if (from.name === 'v' && b.rootDeg === 0) c += 1.5;
      if (from.name === 'v' && b.rootDeg === 5) c -= 0.5;
      if (from.name === 'v' && b.name.charAt(0) === 'V' && b.rootDeg === 4) c += 2;
      if (from.name === 'V' && b.name === 'v') c += 4;
      if (from.name === 'VII' && b.rootDeg === 0) c += 1;
      if (from.name === 'viio' && b.rootDeg === 2) c += 2;
      if (from.name.indexOf('viio') === 0 && b.name.indexOf('VII') === 0) c += 5;
      if (from.name === 'IV' && !b.dominant) c += 1.5;
      if (from.name === 'i' && b.name === 'VII') c -= 0.1;
    }
    if (from.rootDeg === b.rootDeg && from.pcs.length > b.pcs.length) c += 0.8; // dropping a seventh is a step back
    return c;
  }

  /* ---- intervals ----
   * 0 consonant (thirds, sixths), 5 perfect fifth, 8 octave or unison,
   * 4 perfect fourth (a clash only against the lowest voice), 9 dissonant
   */
  var IV = new Uint8Array(84).fill(9);
  IV[0] = 8; IV[4 * 12 + 7] = 5; IV[3 * 12 + 5] = 4;
  IV[2 * 12 + 3] = 1; IV[2 * 12 + 4] = 1; IV[5 * 12 + 8] = 1; IV[5 * 12 + 9] = 1;
  /* the same for every pair up to seven octaves apart, so that no division is needed */
  var WIDE = new Uint8Array(64 * 128).fill(9);
  for (var wd = 0; wd < 64; wd++) for (var wm = 0; wm < 96; wm++) WIDE[wd * 128 + wm] = IV[(wd % 7) * 12 + (wm % 12)];
  function interval(s1, m1, s2, m2) {
    var ds = s1 - s2, dm = m1 - m2;
    if (dm < 0) { ds = -ds; dm = -dm; }
    return ds < 0 ? 9 : WIDE[ds << 7 | dm];
  }

  var T = {
    LETTERS: LETTERS, MAJ: MAJ, MIN: MIN, mod: mod, midi: midi, noteName: noteName, parseNote: parseNote,
    makeKey: makeKey, keyFromPc: keyFromPc, deg: deg, inKey: inKey, relatedKey: relatedKey,
    chordsOf: chordsOf, progression: progression, interval: interval, ROOTDEG: ROOTDEG
  };
  root.FugueTheory = T;
  if (typeof module !== 'undefined') module.exports = T;
})(typeof self !== 'undefined' ? self : globalThis);
