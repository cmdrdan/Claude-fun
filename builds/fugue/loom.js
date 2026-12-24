/* Fugue machine: the loom. Writes voices against each other, one beat at a time.
 *
 * A beam search over whole beats. At each beat it holds a few dozen part-written
 * versions; for each it tries the chords that could come next, and for each free
 * voice the short figures (a "cell": what one voice does in one beat) that fit
 * the chord. Voices already fixed, because they carry the tune, take part in all
 * the checks but are never changed.
 *
 * Hard rules (a version that breaks one is thrown away):
 *   - no fifth followed by a fifth, or octave by an octave, between two voices
 *     that both move;
 *   - on a beat, a clash between two voices is allowed only if one of the two
 *     notes was held or reached by step and will leave by step;
 *   - a passing note is reached and left by step;
 *   - no voice leaves its range, no augmented steps, no sevenths by leap.
 * Everything else is a matter of taste and is scored.
 */
(function (root) {
  'use strict';
  var T = typeof require !== 'undefined' && typeof module !== 'undefined' ? require('./theory.js') : root.FugueTheory;

  var BAD = 1e6;
  var ANY = 1, DOWN = 2, UP = 4;           // what a note still owes: a step, a step down, a step up
  var RHYTHMS = [
    { id: 'q', on: [0] },
    { id: 'ee', on: [0, 2] },
    { id: 'ess', on: [0, 2, 3] },
    { id: 'sse', on: [0, 1, 2] },
    { id: 'ssss', on: [0, 1, 2, 3] },
    { id: 'ds', on: [0, 3] },
    { id: 'hq', on: [] },
    { id: 'he', on: [2] },
    { id: 'hss', on: [2, 3] },
    { id: 'hsss', on: [1, 2, 3] }
  ];
  RHYTHMS.forEach(function (r, i) { r.code = i + 1; });

  function hash(a, b, c, d) {
    var h = 2166136261 ^ a;
    h = Math.imul(h ^ (b | 0), 16777619); h ^= h >>> 13;
    h = Math.imul(h ^ (c | 0), 16777619); h ^= h >>> 15;
    h = Math.imul(h ^ (d | 0), 16777619); h ^= h >>> 14;
    h = Math.imul(h, 2246822519); h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
  }

  /* cost of one melodic move, or BAD */
  function leap(s1, a1, m1, s2, a2, m2, bass) {
    var ds = s2 - s1, dm = m2 - m1, d = ds < 0 ? -ds : ds, k = dm < 0 ? -dm : dm;
    if (ds > 0 && dm < 0 || ds < 0 && dm > 0) return BAD;
    switch (d) {
      case 0: return k === 0 ? (bass ? 1.4 : 2.0) : BAD;
      case 1: return k === 1 || k === 2 ? 0 : BAD;
      case 2: return k === 3 || k === 4 ? 0.4 : BAD;
      case 3: return k === 5 ? (bass ? 0.4 : 0.9) : k === 4 ? 4 : BAD;
      case 4: return k === 7 ? (bass ? 0.5 : 1.4) : k === 6 ? 4.5 : BAD;
      case 5: return k === 8 ? (ds > 0 ? 2.8 : 4) : k === 9 ? (ds > 0 ? 3.2 : 5) : BAD;
      case 6: return k === 9 ? 7 : BAD;
      case 7: return k === 12 ? (bass ? 1.3 : 3.0) : BAD;
      default: return BAD;
    }
  }

  function blankCell() {
    return { s: [0, 0, 0, 0], a: [0, 0, 0, 0], m: [-1, -1, -1, -1], on: 0, ct: 0, ob: 0, cost: 0, leave: [0, 0, 0, 0], rh: '-', kind: 'free', tag: null };
  }
  function restCell(cost) { var c = blankCell(); c.kind = 'rest'; c.cost = cost || 0; c.rh = 'r'; return c; }

  /* leave[i]: how the note sounding at tick i goes on. 0 still open at the end of
     the beat, 1 up by step, -1 down by step, 9 not by step */
  function setLeaves(c, after) {
    for (var i = 0; i < 4; i++) {
      if (c.m[i] < 0) { c.leave[i] = 9; continue; }
      var r = 0, done = false;
      for (var j = i + 1; j < 4; j++) {
        if (c.m[j] < 0) { r = 9; done = true; break; }
        if (c.on >> j & 1) {
          if (c.m[j] === c.m[i] && c.s[j] === c.s[i]) continue;
          r = stepDir(c.s[i], c.m[i], c.s[j], c.m[j]); done = true; break;
        }
      }
      c.leave[i] = done ? r : (after === undefined ? 0 : after);
    }
  }
  function stepDir(s1, m1, s2, m2) {
    /* a step is to the next letter, or a half step sliding on the same letter */
    var d = s2 - s1, k = Math.abs(m2 - m1);
    if (d === 0 && k === 1) return m2 > m1 ? 1 : -1;
    if (Math.abs(d) !== 1 || k > 2 || k < 1) return 9;
    return d;
  }

  /* cells of a fixed line. notes: [{t, d, s, a, tag}] in ticks from the start of
     the stretch; returns one cell per beat, or null where the line is silent */
  function cellsOfLine(notes, beats, openEnd) {
    var out = [];
    for (var b = 0; b < beats; b++) out.push(null);
    notes = notes.filter(function (n) { return n.t < beats * 4; });
    notes.forEach(function (n, i) {
      n.m = T.midi(n.s, n.a);
      var end = n.t + n.d;
      var nxt = notes[i + 1];
      /* fill up the last beat of the line */
      if (!nxt && openEnd !== false && !n.stop) end = Math.ceil(end / 4) * 4;
      if (nxt && end > nxt.t) end = nxt.t;
      n.end = Math.min(end, beats * 4);
      n.gap = nxt ? nxt.t > end : true;
    });
    notes.forEach(function (n, i) {
      for (var t = n.t; t < n.end; t++) {
        var b = t >> 2, k = t & 3;
        if (!out[b]) { out[b] = blankCell(); out[b].kind = 'fix'; out[b].src = []; out[b].rh = 'fix'; }
        out[b].s[k] = n.s; out[b].a[k] = n.a; out[b].m[k] = n.m; out[b].tag = n.tag || out[b].tag;
        out[b].src[k] = i;
        if (t === n.t) out[b].on |= 1 << k;
      }
    });
    /* how each note leaves, looking ahead along the whole line */
    out.forEach(function (c) {
      if (!c) return;
      for (var k = 0; k < 4; k++) {
        if (c.m[k] < 0) { c.leave[k] = 9; continue; }
        var i = c.src[k], n = notes[i], j = i, r = null;
        while (r === null) {
          var nx = notes[j + 1];
          if (!nx) { r = openEnd === false || notes[j].stop ? 9 : 0; break; }
          if (notes[j].gap && nx.t > notes[j].end) { r = 9; break; }
          if (nx.m === n.m && nx.s === n.s) { j++; continue; }
          r = stepDir(n.s, n.m, nx.s, nx.m);
        }
        c.leave[k] = r;
      }
    });
    return out;
  }

  /* how well a fixed cell sits in a chord. prev: the note before it in its own line */
  function fitFixed(c, chord, prev, strong) {
    var cost = 0, ct = 0;
    for (var i = 0; i < 4; i++) {
      if (c.m[i] < 0) continue;
      var on = c.on >> i & 1;
      var l = T.mod(c.s[i], 7);
      var inChord = chord.alt[l] === c.a[i];
      if (inChord) { ct |= 1 << i; if (i === 0 && l === chord.seventh && !(c.leave[0] === -1 || c.leave[0] === 0)) cost += 2.5; continue; }
      if (!on && i > 0) continue;
      /* a different version of a letter the chord holds: harsh */
      if (chord.alt[l] !== 99) cost += i === 0 ? 6 : 1.6;
      var p = i > 0 && c.m[i - 1] >= 0 ? { s: c.s[i - 1], m: c.m[i - 1] } : (i === 0 ? prev : null);
      var appr = !on || (p && Math.abs(p.s - c.s[i]) <= 1);
      var left = c.leave[i] !== 9;
      if (i === 0) {
        if (!on && left && c.leave[0] !== 1) cost += strong >= 2 ? 0.3 : 1.2;      // a suspension
        else if (appr && left) cost += strong >= 2 ? 4.5 : 2.6;                     // leaning note
        else if (left) cost += 7;
        else cost += 14;
      } else if (i === 2) cost += appr && left ? 0 : left || appr ? 2.2 : 4.5;
      else cost += appr && left ? 0 : left || appr ? 0.8 : 2;
    }
    return { cost: cost, ct: ct };
  }

  /* ---------------- free cells ---------------- */

  /* spellings a passing note may take on this step, given the chord and the note before */
  function passing(key, chord, s, from, out) {
    var l = T.mod(s, 7), n = 0;
    if (chord.alt[l] !== 99) { return 0; }                // the letter belongs to the chord; use it as such
    var sig = key.sig[l];
    if (key.mode === 'min') {
      var d = T.mod(l - key.letter, 7);
      if (d === 5) {
        /* sixth degree: raised on the way to or from the raised seventh, else natural */
        var sev = chord.alt[(key.letter + 6) % 7], sevRaised = sev === key.sig[(key.letter + 6) % 7] + 1;
        var fromD = T.mod(from.s - key.letter, 7);
        if (fromD === 4 && from.s < s) {
          if (sevRaised || sev === 99) { out[n++] = sig + 1; out[n++] = UP; }
          if (!sevRaised) { out[n++] = sig; out[n++] = sev === 99 ? DOWN : ANY; }
          else { out[n++] = sig; out[n++] = DOWN; }
        } else if (fromD === 6 && from.s > s) {
          if (from.a === key.sig[(key.letter + 6) % 7] + 1) { out[n++] = sig + 1; out[n++] = DOWN; }
          else { out[n++] = sig; out[n++] = DOWN; }
        } else { out[n++] = sig; out[n++] = DOWN; }
        return n;
      }
      if (d === 6) {
        var fromD2 = T.mod(from.s - key.letter, 7);
        if (fromD2 === 0 && from.s > s) {
          out[n++] = sig; out[n++] = DOWN;
          out[n++] = sig + 1; out[n++] = UP;
        } else if (fromD2 === 5 && from.s < s) {
          if (from.a === key.sig[(key.letter + 5) % 7] + 1) { out[n++] = sig + 1; out[n++] = UP; }
          else { out[n++] = sig; out[n++] = ANY; }
        } else { out[n++] = sig; out[n++] = DOWN; }
        return n;
      }
    }
    out[n++] = sig; out[n++] = ANY;
    return n;
  }

  /* raised sixth and seventh of the minor keep to their road */
  function minorOk(key, q, r) {
    if (key.mode !== 'min') return 0;
    var d = (q.s - key.letter + 7) % 7;
    if (d < 5) return 0;
    var e = (r.s - key.letter + 7) % 7;
    var x = q.a - key.sig[q.s % 7], y = r.a - key.sig[r.s % 7];
    if (d === 5 && x === 1 && e === 6 && y === 0) return BAD;
    if (d === 6 && x === 0 && e === 5 && y === 1) return BAD;
    if (d === 6 && x === 0 && e === 0 && r.s > q.s) return 2.2;
    if (d === 6 && x === 1 && !(e === 0 && r.s > q.s) && !(e === 5) && r.s !== q.s) return 0.8;
    return 0;
  }

  var passBuf = [0, 0, 0, 0, 0, 0];

  /* All figures one free voice could play in this beat. */
  function freeCells(o) {
    if (!o.style.w0) priceRhythms(o.style);
    /* o: {v, last, mem, ob, chord, prevChord, key, strong, style, lo, hi, center, bass, seed, beat, prevRh, held, pulse, mot} */
    var out = [], chord = o.chord, key = o.key, P = o.last, st = o.style;
    var notes = [], bass = o.bass;

    /* only the best few of each rhythm are worth building */
    var top = {};
    function push(rh, seq, extra) {
      var i, n = seq.length, cost = extra + st.w0[rh.id];
      var lim = top[rh.id] || (top[rh.id] = [BAD, BAD, BAD, BAD, BAD]);
      if (cost - 2.6 > lim[4]) return;
      cost += melody(o, seq);
      for (i = 0; i < n; i++) {
        var off = seq[i].m - o.center, over = (off < 0 ? -off : off) - 6;
        cost += off * off * 0.004 / (n > 1 ? n * 0.6 : 1);
        if (over > 0) cost += over * 0.12;
      }
      cost += rhythmCost(o, rh.id, n);
      var code = rh.code;
      if (n > 1 && o.mot) {
        for (i = 1; i < n; i++) code = code * 32 + (seq[i].s - seq[i - 1].s) + 16;
        var w = o.mot[code];
        if (w) cost -= w * (st.motif === undefined ? 1 : st.motif);
        if (o.mot[rh.code]) cost -= 0.3;
      }
      if (cost > lim[4]) return;
      cost += hash(o.seed, o.beat * 8 + o.v, seqHash(rh, seq), 7) * o.noise;
      if (cost >= lim[4]) return;
      for (i = 4; i > 0 && lim[i - 1] > cost; i--) lim[i] = lim[i - 1];
      lim[i] = cost;
      var c = blankCell();
      if (rh.on[0] !== 0 && P) fillFrom(c, 0, P, seq.heldCt);
      for (i = 0; i < n; i++) { c.on |= 1 << rh.on[i]; fillFrom(c, rh.on[i], seq[i], seq[i].ct); }
      c.ob = n ? seq[n - 1].ob : seq.heldOb;
      setLeaves(c);
      c.rh = rh.id;
      c.cost = cost;
      out.push(c);
    }
    function fillFrom(c, from, n, ct) {
      for (var i = from; i < 4; i++) { c.s[i] = n.s; c.a[i] = n.a; c.m[i] = n.m; if (ct) c.ct |= 1 << i; else c.ct &= ~(1 << i); }
    }
    function seqHash(rh, seq) {
      var h = rh.on.length * 31 + (rh.on[0] || 5);
      for (var i = 0; i < seq.length; i++) h = h * 33 + seq[i].m | 0;
      return h;
    }

    function chordTone(s) {
      var a = chord.alt[T.mod(s, 7)];
      if (a === 99) return null;
      var m = T.midi(s, a);
      if (m < o.lo || m > o.hi) return null;
      var l = T.mod(s, 7);
      return { s: s, a: a, m: m, ct: true, ob: l === chord.seventh ? DOWN : 0 };
    }

    /* continue a figure from note q over the remaining onsets */
    function extend(rh, idx, seq, q, cost) {
      var lm = top[rh.id];
      if (lm && cost + st.w0[rh.id] - 2.6 > lm[4]) return;
      if (idx === rh.on.length) { push(rh, seq, cost); return; }
      var tick = rh.on[idx];
      var fast = (rh.on[idx + 1] || 4) - tick === 1 || tick % 2 === 1;
      var reach = fast ? 2 : 7;
      var ds, r, c2, mk, k, i;
      for (ds = -reach; ds <= reach; ds++) {
        if (ds === 0 && (fast || !st.repeats)) continue;
        if (q.ob) {
          if (Math.abs(ds) !== 1) continue;
          if (q.ob & DOWN && ds > 0 || q.ob & UP && ds < 0) continue;
        }
        r = chordTone(q.s + ds);
        if (!r) continue;
        c2 = leap(q.s, q.a, q.m, r.s, r.a, r.m, bass);
        if (c2 >= BAD) continue;
        mk = minorOk(key, q, r); if (mk >= BAD) continue;
        if (r.ob && Math.abs(ds) > 1) c2 += 1;
        if (fast && Math.abs(ds) > 1) c2 += 0.5;
        seq.push(r); extend(rh, idx + 1, seq, r, cost + c2 * 0.8 + mk); seq.pop();
      }
      /* passing and turning notes, by step only */
      for (ds = -1; ds <= 1; ds += 2) {
        if (q.ob & DOWN && ds > 0 || q.ob & UP && ds < 0) continue;
        if (q.ob && !q.ct && !(q.ob & (DOWN | UP)) && fast === false) { /* passing note into passing note on an eighth */ continue; }
        var n = passing(key, chord, q.s + ds, q, passBuf);
        var opts = [];
        for (i = 0; i < n; i += 2) opts.push(passBuf[i], passBuf[i + 1]);
        for (k = 0; k < opts.length; k += 2) {
          r = { s: q.s + ds, a: opts[k], m: T.midi(q.s + ds, opts[k]), ct: false, ob: opts[k + 1] };
          if (r.m < o.lo || r.m > o.hi) continue;
          c2 = leap(q.s, q.a, q.m, r.s, r.a, r.m, bass);
          if (c2 >= BAD) continue;
          mk = minorOk(key, q, r); if (mk >= BAD) continue;
          var e = 0.05;
          if (!q.ct) e += 0.5;                               // two passing notes in a row
          if (rh.id === 'ds') e += 0.2;
          seq.push(r); extend(rh, idx + 1, seq, r, cost + e + mk); seq.pop();
        }
      }
    }

    var allowed = st.rhythms;

    /* figures that begin with a new note on the beat */
    if (!o.noOnset) {
      var from = P ? P.s - 7 : lowStep(o.lo), to = P ? P.s + 7 : lowStep(o.hi) + 1;
      /* nearest notes first, so that dear figures are dropped early */
      var mid = P ? P.s : lowStep(o.center), span = Math.max(to - mid, mid - from);
      for (var sk = 0; sk <= 2 * span; sk++) {
        var s = mid + (sk & 1 ? -((sk + 1) >> 1) : sk >> 1);
        if (s < from || s > to) continue;
        var q = chordTone(s), base = 0;
        if (P && o.ob) {
          var dd = s - P.s;
          if (dd !== 0 && Math.abs(dd) !== 1) continue;
          if (o.ob & DOWN && dd > 0 || o.ob & UP && dd < 0) continue;
        }
        if (!q) {
          /* a leaning note on a weak beat, by step both ways */
          if (!P || o.strong >= 2 || Math.abs(s - P.s) !== 1 || !st.lean) continue;
          var np = passing(key, chord, s, P, passBuf);
          if (!np) continue;
          q = { s: s, a: passBuf[0], m: T.midi(s, passBuf[0]), ct: false, ob: passBuf[1] };
          if (q.m < o.lo || q.m > o.hi) continue;
          base += 2.2;
        }
        if (P) {
          var c1 = leap(P.s, P.a, P.m, q.s, q.a, q.m, bass);
          if (c1 >= BAD) continue;
          var mm = minorOk(key, P, q); if (mm >= BAD) continue;
          base += c1 + mm;
          if (q.s === P.s && o.ob) { base += 2; q.ob = q.ob ? q.ob : o.ob; if (q.ob === ANY && o.ob !== ANY) q.ob = o.ob; }
          if (q.ob === DOWN && q.ct && Math.abs(q.s - P.s) > 1) base += 4.5;   // a seventh by leap
          if (q.ct && T.mod(q.s, 7) === chord.lead && Math.abs(q.s - P.s) > 3) base += 1;
          /* a leading note goes up when the harmony moves on */
          if (o.prevChord && o.prevChord.lead >= 0 && T.mod(P.s, 7) === o.prevChord.lead && P.a === o.prevChord.alt[o.prevChord.lead] &&
              o.prevChord !== chord && q.s !== P.s + 1) base += (q.s === P.s - 2 ? 2.2 : q.s === P.s - 1 && o.prevChord.root !== chord.root ? 3 : 7);
        } else {
          base += Math.abs(q.m - o.center) * 0.15 + 0.2;
          if (q.ob) base += 4;
        }
        for (var ri = 0; ri < 6; ri++) {
          var rh = RHYTHMS[ri];
          if (!allowed[rh.id]) continue;
          var seq = [q];
          extend(rh, 1, seq, q, base);
        }
      }
      /* off-beat starts after a silence */
      if (!P && st.pickup) {
        for (var s0 = lowStep(o.lo); s0 <= lowStep(o.hi) + 1; s0++) {
          var q0 = chordTone(s0);
          if (!q0 || q0.ob) continue;
          pickup(q0, 2); if (allowed.ssss) pickup(q0, 1);
        }
      }
    }
    function pickup(q0, tick) {
      var r = { id: tick === 2 ? 'p2' : 'p1', code: 0, on: tick === 2 ? (allowed.ssss ? [2, 3] : [2]) : [1, 2, 3] };
      var base = Math.abs(q0.m - o.center) * 0.15 - 0.4;
      var before = out.length;
      extend(r, 1, [q0], q0, base);
      for (var i = before; i < out.length; i++) { var c = out[i]; for (var k = 0; k < tick; k++) { c.m[k] = -1; c.ct &= ~(1 << k); } }
    }

    /* figures that hold the last note over the beat */
    if (P && !o.noHold) {
      var l = T.mod(P.s, 7), isCt = chord.alt[l] === P.a, ok = false, hob = 0, hc = 0, susp = false;
      if (isCt) {
        ok = true; hob = o.ob ? o.ob : (l === chord.seventh ? DOWN : 0);
      } else if (chord.alt[l] === 99 && o.prevChord && o.prevChord.alt[l] === P.a && !(o.ob & UP)) {
        /* a suspension: was at home, now clashes, must fall by step */
        var below = chord.alt[T.mod(P.s - 1, 7)];
        if (below !== 99) {
          var dm = P.m - T.midi(P.s - 1, below);
          if (dm === 1 || dm === 2) { ok = true; susp = true; hob = DOWN; hc -= o.strong >= 2 ? st.susp : st.susp * 0.45; if (o.heldFor < 2) hc += 2.5; else if (o.heldFor < 4) hc += 0.5; }
        }
      }
      if (ok) {
        if (!susp) hc += o.heldFor >= 8 ? 2.5 : o.heldFor >= 4 ? 0.9 : 0;
        var held = { s: P.s, a: P.a, m: P.m, ct: isCt, ob: hob };
        for (var hi = 6; hi < 10; hi++) {
          var hr = RHYTHMS[hi];
          if (!allowed[hr.id]) continue;
          var sq = []; sq.heldCt = isCt; sq.heldOb = hob;
          if (hr.on.length === 0) { push(hr, sq, hc + (susp ? 0.1 : 0)); continue; }
          /* tied over for no reason but restlessness: once is charm, twice is a hiccup */
          var idle = susp ? 0 : (hr.id === 'he' ? 1.0 : 0.6) + (o.strong >= 2 ? 0.5 : 0) + (o.prevRh === 'he' ? 1.6 : 0);
          extendHeld(hr, sq, held, hc + idle);
        }
      }
    }
    function extendHeld(hr, sq, held, hc) {
      /* same as extend, but the first new note may take a suspension down */
      extend(hr, 0, sq, held, hc);
    }
    return out;
  }
  function lowStep(m) { return Math.round((m - 12) * 7 / 12); }

  /* taste in single lines: follow leaps with a turn back, avoid seesaws, keep going */
  function melody(o, seq) {
    var c = 0, m1 = o.mem[0], m2 = o.mem[1], m3 = o.mem[2], m4 = o.mem[3];
    for (var i = 0; i < seq.length; i++) {
      var q = seq[i];
      if (m1 !== null) {
        var d = q.s - m1.s;
        if (m2 !== null) {
          var e = m1.s - m2.s;
          var ae = Math.abs(e), ad = Math.abs(d);
          if (ae >= 3) {
            if (d * e > 0) c += ad >= 2 ? 2.6 : 1.1;                 // carries on after a leap
            else if (ad >= 1 && ad <= 2) c -= 0.35;
            if (ad >= 3 && d * e < 0 && !o.bass) c += 1.0;           // leap answered by a leap
          }
          if (d * e > 0 && Math.abs(q.m - m2.m) > 12) c += 3;
          if (ad === 1 && ae === 1 && d === e) c -= 0.22;            // running on
          if (q.m === m2.m && d !== 0) {
            c += 0.7;
            if (m3 !== null && m3.m === m1.m) { c += 1.6; if (m4 !== null && m4.m === q.m) c += 2.5; }
          }
          if (d === 0 && e === 0) c += 2.5;
          /* circling on the spot: five notes within a third say nothing */
          if (m4 !== null) {
            var hi = q.s, lo = q.s;
            if (m1.s > hi) hi = m1.s; else if (m1.s < lo) lo = m1.s;
            if (m2.s > hi) hi = m2.s; else if (m2.s < lo) lo = m2.s;
            if (m3.s > hi) hi = m3.s; else if (m3.s < lo) lo = m3.s;
            if (m4.s > hi) hi = m4.s; else if (m4.s < lo) lo = m4.s;
            if (hi - lo <= 2) c += hi - lo < 2 ? 2 : 1.1;
          }
        }
      }
      m4 = m3; m3 = m2; m2 = m1; m1 = q;
    }
    return c;
  }

  /* the plain price of each rhythm in a style, worked out once */
  function priceRhythms(st) {
    st.w0 = {};
    RHYTHMS.concat([{ id: 'p1' }, { id: 'p2' }]).forEach(function (r) {
      st.w0[r.id] = ((st.w && st.w[r.id]) || 0) + (r.id === 'ds' ? 1.6 : r.id === 'sse' ? 1 : r.id === 'ess' || r.id === 'hss' ? 0.25 : 0);
    });
  }
  function rhythmCost(o, rh, n) {
    var c = 0;
    /* say the same rhythm as two beats ago: a line with habits */
    if (o.rh2 && o.rh2 === rh && n > 1) c -= 0.35;
    if (o.prevRh === rh && rh === 'q') c += 0.25;
    if (o.prevRh === 'hq' && rh === 'hq') c += 0.6;
    return c;
  }

  /* ---------------- the search ---------------- */

  function Loom(opts) {
    this.V = opts.voices;                 // [{lo, hi, center, name}]
    this.n = opts.voices.length;
    this.bassV = this.n - 1;
    this.seed = opts.seed | 0;
    this.width = opts.width || 22;
    this.noise = opts.noise === undefined ? 0.9 : opts.noise;
    this.pulse = opts.pulse || 2;         // smallest usual step in ticks
    this.motifs = opts.motifs || {};
    this.work = 0;
  }

  Loom.prototype.start = function () {
    var n = this.n, s = { c: 0, par: null, ch: null, age: 0, cells: [], ob: [], last: [], mem: [], held: [], rh: [], beat: -1, resting: [] };
    for (var i = 0; i < n; i++) { s.cells.push(null); s.ob.push(0); s.last.push(null); s.mem.push([null, null, null, null]); s.held.push(0); s.rh.push('-'); s.resting.push(99); }
    return [s];
  };

  /* one beat. spec: {beat, strong, key, chords, vox[], pulse, ...}. Returns the new states */
  Loom.prototype.step = function (states, spec, width) {
    var self = this, n = this.n, all = T.chordsOf(spec.key);
    width = width || this.width;
    var i, v, ci;

    /* chords allowed here */
    var cand = [];
    if (spec.chords) {
      spec.chords.forEach(function (x) {
        var c = all.byName[x.name]; if (c) cand.push({ ch: c, cost: x.cost || 0 });
      });
    } else for (i = 0; i < all.length; i++) if (all[i].base < 20) cand.push({ ch: all[i], cost: all[i].base });

    /* fit of the fixed voices, once per chord when it does not depend on the past */
    var fixedV = [], freeV = [];
    for (v = 0; v < n; v++) (spec.vox[v].mode === 'free' || spec.vox[v].mode === 'exit' ? freeV : fixedV).push(v);
    cand.forEach(function (x) {
      x.fit = [];
      fixedV.forEach(function (v) {
        var vx = spec.vox[v];
        if (vx.mode !== 'fix') return;
        var f = fitFixed(vx.cell, x.ch, vx.prev || null, spec.strong);
        x.fit[v] = f; x.cost += f.cost;
      });
    });
    cand.sort(function (a, b) { return a.cost - b.cost; });
    cand = cand.filter(function (x) { return x.cost < cand[0].cost + 9; }).slice(0, 12);

    var memo = new Map();
    var pool = [], cap = width * 3;
    this.worst = Infinity;
    this.partials = n > 3 ? 24 : 30;

    for (var si = 0; si < states.length; si++) {
      var st = states[si];
      /* order chords by cost with progression */
      var opts = [];
      for (ci = 0; ci < cand.length; ci++) {
        var x = cand[ci], ch = x.ch, cc = x.cost;
        if (st.ch) {
          var same = st.ch.pcKey === ch.pcKey;
          if (same) {
            cc += st.age >= 4 ? 3 : st.age >= 3 ? 1.8 : st.age >= 2 ? 0.8 : 0;
            if (spec.strong === 3) cc += 1.3;
            cc -= Math.min(1.5, x.ch.base) * 0.7;
          } else {
            cc += T.progression(st.ch, ch) * 1.25;
            if (spec.strong === 1) cc += 0.7;
            else if (spec.strong === 3) cc -= 0.3;
          }
        }
        cc += hash(self.seed, spec.beat, ch.idx, 3) * self.noise * 0.6;
        opts.push({ ch: ch, cost: cc, x: x });
      }
      opts.sort(function (a, b) { return a.cost - b.cost; });
      var nOpt = Math.min(opts.length, width < 8 ? 3 : spec.chords ? 6 : 5);
      for (ci = 0; ci < nOpt; ci++) {
        if (ci > 0 && opts[ci].cost > opts[0].cost + 6) break;
        if (st.c + opts[ci].cost - 4 > this.worst) break;
        this.fill(st, spec, opts[ci], fixedV, freeV, memo, pool);
        if (pool.length > cap * 2) { pool.sort(byCost); pool.length = cap; this.worst = pool[cap - 1].c; }
      }
    }
    pool.sort(byCost);
    /* keep the best, but not many copies of the same situation */
    var seen = new Map(), out = [];
    for (i = 0; i < pool.length && out.length < width; i++) {
      var p = pool[i], id = p.ch.idx + '';
      for (v = 0; v < n; v++) id += '|' + p.cells[v].m[3] + '.' + p.obs[v];
      var k = seen.get(id) || 0;
      if (k >= 1) continue;
      seen.set(id, k + 1);
      out.push(this.finish(p, spec));
    }
    return out;
  };
  function byCost(a, b) { return a.c - b.c; }

  Loom.prototype.finish = function (p, spec) {
    var st = p.st, n = this.n;
    var s = { c: p.c, par: st, ch: p.ch, age: st.ch && st.ch.pcKey === p.ch.pcKey ? st.age + 1 : 1, cells: p.cells, ob: p.obs, last: [], mem: [], held: [], rh: [], resting: [], beat: spec.beat };
    for (var v = 0; v < n; v++) {
      var c = p.cells[v];
      if (c.m[3] < 0) {
        s.last.push(null); s.mem.push(null4); s.held.push(0); s.rh.push('r');
        s.resting.push(c.m[0] < 0 && c.m[1] < 0 && c.m[2] < 0 ? st.resting[v] + 1 : 0);
        continue;
      }
      s.last.push({ s: c.s[3], a: c.a[3], m: c.m[3] });
      s.resting.push(0);
      var mem = c.m[0] < 0 ? null4 : st.mem[v], hold = st.held[v];
      for (var i = 0; i < 4; i++) {
        if (c.on >> i & 1) { mem = [{ s: c.s[i], m: c.m[i] }, mem[0], mem[1], mem[2]]; hold = 1; } else hold++;
      }
      s.mem.push(mem); s.held.push(hold); s.rh.push(c.rh);
    }
    return s;
  };
  var null4 = [null, null, null, null];

  /* a voice repeating, some steps away, what it did a while ago */
  function copyCell(st, v, back, shift, key, chord, prevTag) {
    var s = st;
    for (var i = 1; i < back; i++) s = s.par;
    var src = s && s.cells[v];
    if (!src) return null;
    var c = blankCell();
    c.kind = 'copy'; c.on = src.on; c.rh = src.rh; c.tag = null;
    for (var k = 0; k < 4; k++) {
      if (src.m[k] < 0) continue;
      var ns = src.s[k] + shift, l = T.mod(ns, 7);
      var a = chord.alt[l] !== 99 ? chord.alt[l] : key.sig[l];
      c.s[k] = ns; c.a[k] = a; c.m[k] = T.midi(ns, a);
      if (chord.alt[l] !== 99) c.ct |= 1 << k;
    }
    return c;
  }

  /* does a cell pay what the voice owes from the last beat? returns what is still owed, or -1 */
  function settle(c, last, ob) {
    if (!ob) return 0;
    if (c.m[0] < 0) return -1;
    for (var i = 0; i < 4; i++) {
      if (!(c.on >> i & 1)) { if (c.m[i] < 0) return -1; continue; }
      if (c.m[i] === last.m && c.s[i] === last.s) continue;
      var d = stepDir(last.s, last.m, c.s[i], c.m[i]);
      if (d === 9) return -1;
      if (ob & DOWN && d > 0 || ob & UP && d < 0) return -1;
      return 0;
    }
    return ob;
  }

  /* try to fill all voices over one chord */
  Loom.prototype.fill = function (st, spec, opt, fixedV, freeV, memo, pool) {
    var n = this.n, chord = opt.ch, self = this;
    var partials = [{ cells: new Array(n), obs: zero(n), c: st.c + opt.cost }];
    var order = [], i, v;
    var p0 = partials[0];
    for (i = 0; i < fixedV.length; i++) {
      v = fixedV[i];
      var vx = spec.vox[v], cell = null, ob = 0;
      if (vx.mode === 'fix') {
        cell = vx.cell;
        if (cell.ct !== opt.x.fit[v].ct) { cell = clone(cell); cell.ct = opt.x.fit[v].ct; }
        ob = settle(cell, st.last[v], st.ob[v]);
        if (ob < 0) return;
        if (st.last[v] && cell.on & 1 && !vx.inner) {
          var lp = leap(st.last[v].s, st.last[v].a, st.last[v].m, cell.s[0], cell.a[0], cell.m[0], v === this.bassV);
          if (lp >= BAD) return;
          p0.c += lp * 0.6;
        }
      } else if (vx.mode === 'rest') {
        if (st.ob[v]) return;
        cell = REST;
      } else if (vx.mode === 'ped') {
        cell = vx.cell; ob = 0;
        if (cell.on & 1 && st.last[v] && leap(st.last[v].s, st.last[v].a, st.last[v].m, cell.s[0], cell.a[0], cell.m[0], true) >= BAD) return;
        if (st.ob[v] && settle(cell, st.last[v], st.ob[v]) < 0) return;
      } else if (vx.mode === 'copy') {
        cell = copyCell(st, v, vx.back, vx.shift, spec.key, chord);
        if (!cell) return;
        var r = checkCopy(cell, st, v, chord, spec, this);
        if (r >= BAD) return;
        p0.c += r;
        ob = cell.ob;
      } else if (vx.mode === 'hold') {
        if (st.ob[v]) return;
        cell = st.last[v] ? holdCell(st.last[v]) : REST;
      }
      if (!cell) return;
      p0.cells[v] = cell; p0.obs[v] = ob;
      /* against the fixed voices already placed */
      for (var j = 0; j < i; j++) {
        var cst = this.pair(p0, order[j], v, st, spec, chord);
        if (cst >= BAD) return;
        p0.c += cst;
      }
      order.push(v);
    }
    /* free voices, lowest first: the bass decides what the harmony means */
    var worst = this.worst, KEEP = this.partials;
    for (i = freeV.length - 1; i >= 0; i--) {
      v = freeV[i];
      var list = this.cellsFor(st, spec, chord, v, memo);
      if (spec.vox[v].like) {
        /* a figure to be repeated: the exact copy is much the best, but not forced */
        var lk = spec.vox[v].like, cc = copyCell(st, v, lk.back, lk.shift, spec.key, chord);
        if (cc) { var ccost = checkCopy(cc, st, v, chord, spec, this); if (ccost < BAD) { cc.cost = ccost - 2.6; list = [cc].concat(list); } }
      }
      if (!list.length) return;
      var next = [], cut = worst;
      for (var pi = 0; pi < partials.length; pi++) {
        var p = partials[pi];
        if (p.c + list[0].cost > cut) continue;
        for (var k = 0; k < list.length; k++) {
          var cl = list[k], tot = p.c + cl.cost, okp = true;
          if (tot > cut) break;
          /* work on the partial itself, and copy only what survives */
          var o0 = p.obs[0], o1 = p.obs[1], o2 = p.obs[2], o3 = p.obs[3];
          p.cells[v] = cl; p.obs[v] = cl.ob;
          for (j = 0; j < order.length; j++) {
            cst = this.pair(p, order[j], v, st, spec, chord);
            if (cst >= BAD) { okp = false; break; }
            tot += cst;
          }
          this.work++;
          if (okp && tot <= cut) next.push({ cells: p.cells.slice(), obs: p.obs.slice(), c: tot });
          p.obs[0] = o0; p.obs[1] = o1; if (n > 2) p.obs[2] = o2; if (n > 3) p.obs[3] = o3;
        }
        if (next.length > KEEP * 3) { next.sort(byCost); next.length = KEEP; cut = Math.min(cut, next[KEEP - 1].c); }
      }
      if (!next.length) return;
      next.sort(byCost);
      if (next.length > KEEP) next.length = KEEP;
      partials = next;
      order.push(v);
    }
    for (i = 0; i < partials.length; i++) {
      var f = partials[i];
      if (f.c > worst + 3) break;
      var vc = this.whole(f, st, spec, chord);
      if (vc >= BAD || f.c + vc > worst) continue;
      f.c += vc;
      f.st = st; f.ch = chord;
      pool.push(f);
    }
  };
  function zero(n) { var a = []; for (var i = 0; i < n; i++) a.push(0); return a; }
  function clone(c) { var d = {}; for (var k in c) d[k] = c[k]; return d; }
  var REST = restCell(0);
  function holdCell(n) {
    var c = blankCell(); c.kind = 'hold'; c.rh = 'hq'; c.ct = 15;
    for (var i = 0; i < 4; i++) { c.s[i] = n.s; c.a[i] = n.a; c.m[i] = n.m; }
    return c;
  }
  /* a pedal: one note held low while the others move above it */
  function pedalCell(s, a, first) {
    var c = holdCell({ s: s, a: a, m: T.midi(s, a) });
    c.kind = 'ped'; c.rh = 'ped'; c.on = first ? 1 : 0;
    return c;
  }

  /* a copied figure must still obey the single-line rules in its new place */
  function checkCopy(cell, st, v, chord, spec, loom) {
    var last = st.last[v], cost = 0, i, prev = last, voice = loom.V[v];
    var ob = st.ob[v];
    for (i = 0; i < 4; i++) {
      if (cell.m[i] < 0) { if (ob) return BAD; prev = null; continue; }
      var q = { s: cell.s[i], a: cell.a[i], m: cell.m[i] };
      if (!(cell.on >> i & 1)) {
        if (i === 0) {
          if (!last || last.m !== q.m || last.s !== q.s) return BAD;
          var ct0 = cell.ct & 1;
          if (!ct0) { if (!(st.ch && st.ch.alt[T.mod(q.s, 7)] === q.a)) return BAD; ob = DOWN; }
        }
        continue;
      }
      if (q.m < voice.lo - 1 || q.m > voice.hi + 1) return BAD;
      if (prev) {
        var lp = leap(prev.s, prev.a, prev.m, q.s, q.a, q.m, v === loom.bassV);
        if (lp >= BAD) return BAD;
        if (lp >= 7) cost += 3;
        if (ob && !(q.s === prev.s)) {
          var d = q.s - prev.s;
          if (Math.abs(d) !== 1 || ob & DOWN && d > 0 || ob & UP && d < 0) return BAD;
          ob = 0;
        }
        if (minorOk(spec.key, prev, q) >= BAD) return BAD;
      }
      var isCt = cell.ct >> i & 1;
      if (!isCt) {
        if (i === 0) return BAD;
        if (!prev || Math.abs(q.s - prev.s) !== 1) return BAD;
        ob = ANY;
      } else if (T.mod(q.s, 7) === chord.seventh && i === 0) ob = DOWN;
      prev = q;
    }
    cell.ob = ob;
    setLeaves(cell);
    return cost - 0.4;
  }

  /* the figures of one free voice, best few of each rhythm */
  Loom.prototype.cellsFor = function (st, spec, chord, v, memo) {
    var last = st.last[v], mem = st.mem[v], vx = spec.vox[v];
    var id = v + ':' + chord.idx + ':' + (last ? last.m + '.' + last.s : 'x') + ':' + st.ob[v] + ':' + (st.ch ? st.ch.key.id + st.ch.idx : '-') + ':' +
      (mem[1] ? mem[1].m : '') + ',' + (mem[2] ? mem[2].m : '') + ',' + (mem[3] ? mem[3].m : '') + ':' + Math.min(st.held[v], 8) + ':' + st.rh[v] + (st.par ? st.par.rh[v] : '');
    var got = memo.get(id);
    if (got) return got;
    var voice = this.V[v], style = vx.style;
    var o = {
      v: v, last: last, mem: mem, ob: st.ob[v], chord: chord, prevChord: st.ch, key: spec.key, strong: spec.strong, style: style,
      lo: vx.lo || voice.lo, hi: vx.hi || voice.hi, center: vx.center || voice.center, bass: v === this.bassV || vx.lowest, seed: this.seed, beat: spec.beat, noise: this.noise,
      prevRh: st.rh[v], rh2: st.par ? st.par.rh[v] : null, heldFor: st.held[v], mot: this.motifs, noHold: spec.noHold
    };
    var list = vx.mode === 'exit' && !last ? [] : freeCells(o);
    if (vx.mode === 'exit' || vx.mayRest) {
      /* the line may close here and fall silent */
      if (!st.ob[v]) { var r = restCell(vx.mayRest ? vx.mayRest : 0); list.push(r); }
      if (vx.mode === 'exit') {
        var more = [];
        list.forEach(function (c) {
          if (c.rh !== 'q' && c.rh !== 'he') return;
          if (c.ob || c.rh === 'he' && c.m[0] < 0) return;
          if (c.rh === 'q' && c.ct & 1) {
            var d = clone(c); d.m = [c.m[0], c.m[0], -1, -1]; d.s = c.s.slice(); d.cost = c.cost - 0.4; d.rh = 'er'; d.leave = [9, 9, 9, 9]; d.ob = 0; d.ct = 3;
            more.push(d);
          }
        });
        list = list.filter(function (c) { return !c.ob; }).concat(more);
      }
    }
    list.sort(byCellCost);
    var per = {}, out = [], K = this.keep || 13;
    for (var i = 0; i < list.length && out.length < K; i++) {
      var c = list[i], k = per[c.rh] || 0;
      if (k >= 5) continue;
      per[c.rh] = k + 1;
      out.push(c);
    }
    memo.set(id, out);
    return out;
  };
  function byCellCost(a, b) { return a.cost - b.cost; }

  /* rules between two voices. May add debts (obs) to the partial */
  var interval = T.interval;
  Loom.prototype.pair = function (p, u, v, st, spec, chord) {
    var a = p.cells[u], b = p.cells[v], cost = 0, i;
    if (a.on === 0 && b.on === 0 && a.m[0] < 0 && b.m[0] < 0) return 0;
    var pedal = a.kind === 'ped' || b.kind === 'ped';
    var ua = st.last[u], ub = st.last[v];
    var inv = spec.inv && (spec.inv[0] === u && spec.inv[1] === v || spec.inv[0] === v && spec.inv[1] === u);
    var pas = ua ? ua.s : 0, pam = ua ? ua.m : -1, pbs = ub ? ub.s : 0, pbm = ub ? ub.m : -1;
    var free = a.kind === 'free' || b.kind === 'free' || a.kind === 'copy' || b.kind === 'copy';
    for (i = 0; i < 4; i++) {
      var am = a.m[i], bm = b.m[i], as = a.s[i], bs = b.s[i];
      var oa = a.on >> i & 1, ob = b.on >> i & 1;
      if (am >= 0 && bm >= 0 && (oa || ob || i === 0)) {
        var iv = interval(as, am, bs, bm);
        if (oa && ob && pam >= 0 && pbm >= 0 && pam !== am && pbm !== bm) {
          var pv = interval(pas, pam, pbs, pbm);
          if (iv === pv && (iv === 5 || iv === 8 || inv && iv === 4)) return BAD;
          if (!pedal) {
            if (iv === 5 && pv === 9 && (as + bs - pas - pbs) % 7 === 0) cost += 1.5;
            /* both leap the same way into an open sound */
            if ((iv === 5 || iv === 8) && (am - pam) * (bm - pbm) > 0) {
              var hi = am > bm ? Math.abs(as - pas) : Math.abs(bs - pbs);
              cost += hi > 1 ? 2.6 : 0.8;
            }
            if ((am - pam) * (bm - pbm) < 0) cost -= 0.12;
          }
        }
        if (!pedal && (i === 0 || i === 2)) {
          var clash = iv === 9 || inv && (iv === 4 || iv === 5);
          if (clash) {
            var r = this.resolve(p, u, v, i, pas, pam, pbs, pbm, chord, i === 0 || free);
            if (r >= BAD) {
              if (i === 0) return BAD;
              cost += free ? 4 : 3;
            } else cost += r;
            if (inv && iv !== 9) cost += 0.6;
          }
          if (i === 2 && !(a.ct >> 2 & 1) && !(b.ct >> 2 & 1) && oa && ob && iv === 9) cost += 2;
          if (iv === 8) cost += i === 0 ? (am === bm ? 1.6 : 0.5) : 0.4;
        }
        /* staying in order */
        if (i === 0 || i === 2) {
          var up = u < v ? am - bm : bm - am;
          if (up < 0) cost += i === 0 ? 3 + Math.min(4, -up * 0.5) : 1.5;
        }
      }
      if (am >= 0) { pam = am; pas = as; } else pam = -1;
      if (bm >= 0) { pbm = bm; pbs = bs; } else pbm = -1;
    }
    /* the same open interval on one beat after another, even with notes between */
    var pa = st.cells[u], pb = st.cells[v];
    if (pa && pb && pa.m[0] >= 0 && pb.m[0] >= 0 && a.m[0] >= 0 && b.m[0] >= 0 && pa.m[0] !== a.m[0] && pb.m[0] !== b.m[0]) {
      var i0 = interval(pa.s[0], pa.m[0], pb.s[0], pb.m[0]), i1 = interval(a.s[0], a.m[0], b.s[0], b.m[0]);
      if (i0 === i1 && (i0 === 5 || i0 === 8)) cost += (a.m[0] - pa.m[0]) * (b.m[0] - pb.m[0]) > 0 ? 12 : 4;
    }
    /* rhythm: two voices doing exactly the same thing are one voice */
    if (free && a.m[3] >= 0 && b.m[3] >= 0) {
      if (a.on === b.on && a.on !== 0) cost += a.on === 1 ? 0.25 : 0.7;
    }
    return cost;
  };

  /* find who gives way in a clash; record the debt. Returns extra cost or BAD */
  Loom.prototype.resolve = function (p, u, v, i, pas, pam, pbs, pbm, chord, bind) {
    var a = p.cells[u], b = p.cells[v];
    var ra = this.gives(a, i, pas, pam, p.obs[u]), rb = this.gives(b, i, pbs, pbm, p.obs[v]);
    if (ra === 9 && rb === 9) return BAD;
    var na = !(a.ct >> i & 1), nb = !(b.ct >> i & 1);
    var pick;
    if (ra === 9) pick = 1; else if (rb === 9) pick = 0;
    else if (na && !nb) pick = 0; else if (nb && !na) pick = 1;
    else {
      /* both could: prefer the seventh, then one already seen to move by step, then the upper */
      var la = T.mod(a.s[i], 7), lb = T.mod(b.s[i], 7);
      if (la === chord.seventh) pick = 0; else if (lb === chord.seventh) pick = 1;
      else if (ra !== 0) pick = 0; else if (rb !== 0) pick = 1;
      else pick = a.m[i] > b.m[i] ? 0 : 1;
    }
    var w = pick === 0 ? u : v, r = pick === 0 ? ra : rb, c = pick === 0 ? a : b;
    if (r === 0) {
      /* still open at the end of the beat: it must go by step in the next */
      var isSev = T.mod(c.s[i], 7) === chord.seventh || (chord.dim && T.mod(c.s[i], 7) === chord.fifth) || !(c.ct >> i & 1) && !(c.on >> i & 1);
      if (!p.obs[w]) p.obs[w] = isSev ? DOWN : ANY;
    }
    return i === 0 && (c.ct & 1) && (c.on & 1) ? 0.3 : 0;
  };
  /* 9 cannot give way; 0 open, will have to; 1/-1 is seen to leave by step */
  Loom.prototype.gives = function (c, i, ps, pm, ob) {
    if (c.on >> i & 1) {
      if (pm < 0) return 9;
      var d = Math.abs(c.s[i] - ps);
      if (d > 1 || Math.abs(c.m[i] - pm) > 2) return 9;
    }
    return c.leave[i];
  };

  /* what only shows when all voices are in place */
  Loom.prototype.whole = function (p, st, spec, chord) {
    var n = this.n, cost = 0, cells = p.cells, v, i;
    var lowV = -1, low = 999, sounding = 0, pedV = -1;
    for (v = 0; v < n; v++) {
      var m = cells[v].m[0];
      if (cells[v].kind === 'ped') { pedV = v; continue; }
      if (m >= 0) { sounding++; if (m < low) { low = m; lowV = v; } }
    }
    /* fourths against the lowest voice count as clashes */
    if (pedV < 0) for (i = 0; i < 4; i += 2) {
      var lv = -1, lm = 999, any = 0;
      for (v = 0; v < n; v++) { if (cells[v].m[i] >= 0 && cells[v].m[i] < lm) { lm = cells[v].m[i]; lv = v; } any |= cells[v].on >> i & 1; }
      if (lv < 0 || !any && i) continue;   // on the beat even held notes are looked at: they may have met off it
      for (v = 0; v < n; v++) {
        if (v === lv || cells[v].m[i] < 0) continue;
        if (T.interval(cells[v].s[i], cells[v].m[i], cells[lv].s[i], cells[lv].m[i]) !== 4) continue;
        var hi = prevOf(cells[v], st.last[v], i), lo = prevOf(cells[lv], st.last[lv], i);
        var r = this.resolve(p, v, lv, i, hi.s, hi.m, lo.s, lo.m, chord, true);
        if (r >= BAD) { if (i === 0) return BAD; cost += 1.5; } else cost += i === 0 ? 0.8 : 0.1;
      }
    }
    if (lowV >= 0) {
      var bl = T.mod(cells[lowV].s[0], 7);
      var bct = cells[lowV].ct & 1;
      if (bct && sounding >= 2) {
        if (bl === chord.root) cost += chord.dim ? 1.6 : 0;
        else if (bl === chord.third) cost += 0.35;
        else if (bl === chord.fifth) cost += spec.bassLetter === bl ? 0 : sounding >= 3 ? 3.2 : 1.6;
        else cost += 1.0;
      }
      if (spec.bassLetter !== undefined && (bl !== spec.bassLetter || lowV !== this.bassV)) cost += 25;
      if (spec.bassRoot && (bl !== chord.root || lowV !== this.bassV)) return BAD;
    }
    /* which chord notes sound */
    var cnt = [0, 0, 0, 0, 0, 0, 0], third = 0, rootN = 0;
    for (v = 0; v < n; v++) if (cells[v].m[0] >= 0 && (cells[v].ct & 1)) cnt[T.mod(cells[v].s[0], 7)]++;
    if (sounding >= 3 && pedV < 0 || sounding >= 2 && pedV >= 0) {
      if (!cnt[chord.third]) { var later = false; for (v = 0; v < n; v++) if (cells[v].ct >> 2 & 1 && T.mod(cells[v].s[2], 7) === chord.third) later = true; cost += later ? 0.8 : 3.4; }
      if (!cnt[chord.root]) cost += chord.dominant ? 0.8 : 1.4;
      if (sounding >= 4 && !cnt[chord.fifth]) cost += 0.5;
    } else if (sounding === 2) { if (!cnt[chord.third] && !cnt[chord.root]) cost += 2; else if (!cnt[chord.third]) cost += 1; }
    if (chord.lead >= 0 && cnt[chord.lead] > 1) cost += 9;
    if (chord.seventh >= 0 && cnt[chord.seventh] > 1) cost += 7;
    if (cnt[chord.third] > 1 && !chord.minor3 && chord.lead < 0) cost += 1.0;
    if (chord.seventh >= 0 && !cnt[chord.seventh]) cost += 0.8;

    /* spacing: open at the bottom, closer at the top */
    var ms = [];
    for (v = 0; v < n; v++) if (cells[v].m[0] >= 0) ms.push(cells[v].m[0]);
    ms.sort(function (a, b) { return b - a; });
    for (i = 0; i + 1 < ms.length; i++) {
      var g = ms[i] - ms[i + 1], lastGap = i + 2 === ms.length;
      if (!lastGap && g > 12) cost += (g - 12) * 0.35;
      if (lastGap && g > 21) cost += (g - 21) * 0.25;
      if (g < 5 && ms[i + 1] < 48) cost += (5 - g) * 0.7;
    }
    /* the weave: something should move on every half beat, and not everyone at once */
    if (sounding > 0 && !spec.calm) {
      var a2 = 0, a1 = 0, tot = 0, a0 = 0, heldAcross = 0;
      for (v = 0; v < n; v++) {
        var on = cells[v].on;
        if (on & 1) a0++; else if (cells[v].m[0] >= 0 && cells[v].kind !== 'ped') heldAcross++;
        if (on & 4) a2++; if (on & 10) a1++; tot += (on & 1) + (on >> 1 & 1) + (on >> 2 & 1) + (on >> 3 & 1);
      }
      if (!a2) cost += 2.6;
      if (spec.pulse === 1 && !a1) cost += 1.0;
      if (spec.pulse !== 1 && a1) cost += (spec.fastCost === undefined ? 1 : spec.fastCost) * a1;
      if (a1 > 1) cost += (a1 - 1) * 1.0;
      if (a2 > 1) cost += (a2 - 1) * (n > 2 ? 0.7 : 0.2);
      if (a2 > 2) cost += 0.6;
      if (!a0) cost += spec.strong >= 2 ? 5 : 2.6;
      else if (a0 === 1 && spec.strong === 3 && sounding >= 3) cost += 0.6;
      if (a0 === n && n > 2) cost += spec.strong === 3 ? 0.1 : 0.5;
    }
    /* sharp and natural of one letter too close in different voices */
    for (v = 0; v < n; v++) {
      if (cells[v].m[0] < 0) continue;
      for (i = 0; i < n; i++) {
        if (i === v) continue;
        var L = st.last[i];
        if (L && (L.s - cells[v].s[0]) % 7 === 0 && L.a !== cells[v].a[0]) cost += cells[v].kind === 'fix' && cells[i].kind === 'fix' ? 1 : 3.5;
        for (var k = 0; k < 4; k++) if (i < v && cells[i].m[k] >= 0 && cells[v].m[k] >= 0 && (cells[i].s[k] - cells[v].s[k]) % 7 === 0 && cells[i].a[k] !== cells[v].a[k]) { cost += 8; break; }
      }
    }
    /* a figure about to be repeated elsewhere must join on to its own copy */
    if (spec.seam) {
      var sm = this.seam(p, st, spec);
      if (sm >= BAD) return BAD;
      cost += sm;
    }
    if (spec.settle) for (v = 0; v < this.bassV; v++) if (cells[v].m[3] >= 0 && cells[v].m[3] < cells[this.bassV].m[3]) return BAD;
    if (spec.settle) for (v = 0; v < n; v++) if (p.obs[v]) return BAD;
    if (spec.top && cells[0].m[0] >= 0) {
      var td = T.deg(spec.key, cells[0].s[0]);
      if (spec.top.indexOf(td) < 0) cost += 12;
    }
    return cost;
  };
  Loom.prototype.seam = function (p, st, spec) {
    var n = this.n, back = spec.seam.back, sh = spec.seam.shift, s = st, i, v, cost = 0;
    for (i = 1; i < back; i++) s = s.par;
    if (!s) return 0;
    var now = [];
    for (v = 0; v < n; v++) {
      var f = s.cells[v], c = p.cells[v], x = null;
      if (f.m[0] >= 0 && c.m[3] >= 0) {
        var ns = f.s[0] + sh, a = spec.key.sig[T.mod(ns, 7)];
        x = { s: ns, a: a, m: T.midi(ns, a), on: f.on & 1 };
        if (c.kind === 'free') {
          if (!x.on) { if (c.s[3] !== ns) cost += 3; }
          else {
            if (p.obs[v] && Math.abs(ns - c.s[3]) > 1) cost += 3;
            else if (p.obs[v] & DOWN && ns > c.s[3] || p.obs[v] & UP && ns < c.s[3]) cost += 3;
            var lp = leap(c.s[3], c.a[3], c.m[3], ns, a, x.m, v === this.bassV);
            if (lp >= 7) cost += 3;
          }
        }
      }
      now.push(x);
    }
    for (v = 0; v < n; v++) for (i = 0; i < v; i++) {
      var q = now[v], r = now[i];
      if (!q || !r || !q.on || !r.on) continue;
      var cv = p.cells[v], ci = p.cells[i];
      if (cv.m[3] === q.m || ci.m[3] === r.m) continue;
      var i0 = T.interval(cv.s[3], cv.m[3], ci.s[3], ci.m[3]), i1 = T.interval(q.s, q.m, r.s, r.m);
      if (i0 === i1 && (i0 === 5 || i0 === 8)) cost += 3;
    }
    return cost;
  };
  function prevOf(c, last, i) {
    if (i === 0) return last ? last : { s: 0, m: -1 };
    return { s: c.s[i - 1], m: c.m[i - 1] };
  }

  var L = { Loom: Loom, pedalCell: pedalCell, cellsOfLine: cellsOfLine, fitFixed: fitFixed, leap: leap, hash: hash, blankCell: blankCell, restCell: restCell, BAD: BAD, RHYTHMS: RHYTHMS, ANY: ANY, DOWN: DOWN, UP: UP };
  root.FugueLoom = L;
  if (typeof module !== 'undefined') module.exports = L;
})(typeof self !== 'undefined' ? self : globalThis);
