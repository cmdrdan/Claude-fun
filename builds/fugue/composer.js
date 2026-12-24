/* Fugue machine: the plan of the piece, and the writing of it.
 *
 * compose(raw, opts) returns a finished score. composeSteps is the same thing as
 * a generator, so a page can write a little, draw a little, and stay smooth.
 */
(function (root) {
  'use strict';
  var node = typeof require !== 'undefined' && typeof module !== 'undefined';
  var T = node ? require('./theory.js') : root.FugueTheory;
  var S = node ? require('./subject.js') : root.FugueSubject;
  var L = node ? require('./loom.js') : root.FugueLoom;
  var BAD = L.BAD;

  var RANGES = {
    3: [{ name: 'Top voice', lo: 59, hi: 81, center: 72 }, { name: 'Middle voice', lo: 52, hi: 74, center: 63 }, { name: 'Low voice', lo: 38, hi: 64, center: 51 }],
    4: [{ name: 'Top voice', lo: 60, hi: 81, center: 72 }, { name: 'Upper middle voice', lo: 53, hi: 75, center: 65 }, { name: 'Lower middle voice', lo: 47, hi: 69, center: 58 }, { name: 'Low voice', lo: 36, hi: 62, center: 49 }]
  };

  function Rng(seed) {
    var s = (seed | 0) ^ 0x9E3779B9;
    this.next = function () {
      s |= 0; s = s + 0x6D2B79F5 | 0;
      var t = Math.imul(s ^ s >>> 15, 1 | s);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  Rng.prototype.pick = function (a) { return a[Math.floor(this.next() * a.length)]; };
  Rng.prototype.shuffle = function (a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(this.next() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  };

  /* ---- how a free voice behaves ---- */
  var ALL = { q: 1, ee: 1, ess: 1, sse: 1, ssss: 1, ds: 1, hq: 1, he: 1, hss: 1, hsss: 1 };
  var EIGHTHS = { q: 1, ee: 1, hq: 1, he: 1 };
  /* heat, 0 to 1: how far the piece has warmed up. A tune in eighths gathers a few
     quicker notes around it as it goes on */
  function styles(pulse, heat) {
    var fast = pulse === 1, h = heat || 0;
    var rh = fast ? ALL : h > 0 ? { q: 1, ee: 1, hq: 1, he: 1, ess: 1, hss: 1, ssss: h > 0.7 ? 1 : 0 } : EIGHTHS;
    var quick = 1.9 - 1.5 * h;
    return {
      /* filling-in voice */
      fill: { rhythms: rh, susp: 3.0, pickup: true, lean: true, motif: 1,
        w: fast ? { q: 0.5, ee: 0.2, ess: 0.5, ssss: 0.6, hq: 0.9, he: 0.3, hss: 0.6, hsss: 0.4 } : { q: 0.4, ee: 0.1, hq: 0.9, he: 0.1, ess: quick, hss: quick, ssss: quick + 0.6 } },
      /* a companion tune: active, with a character */
      companion: { rhythms: rh, susp: 3.4, pickup: true, lean: false, motif: -0.3,
        w: fast ? { q: 0.7, ee: 0, ess: 0.1, ssss: 0, hq: 1.8, he: 0.4, hss: 0.3, hsss: 0.1 } : { q: 0.5, ee: -0.1, hq: 1.6, he: 0 } },
      /* the bass under others */
      ground: { rhythms: rh, susp: 1.6, pickup: true, lean: true, motif: 0.8, repeats: true,
        w: fast ? { q: 0, ee: 0, ess: 0.7, ssss: 0.8, hq: 1.0, he: 0.8, hss: 1.1, hsss: 0.9 } : { q: 0, ee: 0.1, hq: 0.9, he: 0.7, ess: quick + 0.8, hss: quick + 1, ssss: quick + 1 } },
      slow: { rhythms: { q: 1, ee: 1, hq: 1, he: 1 }, susp: 3.6, pickup: false, lean: false, motif: 0.4, w: { q: 0, ee: 0.5, hq: 0.2, he: 0.2 } },
      land: { rhythms: { q: 1 }, susp: 0, pickup: false, lean: false, motif: 0, w: { q: 0 } },
      last: { rhythms: { q: 1, hq: 1, he: 1 }, susp: 2.6, pickup: false, lean: false, motif: 0, w: { q: 0, hq: 0, he: 0 } }
    };
  }

  /* five moods for a companion tune */
  function companionStyle(pulse, mood) {
    var fast = pulse === 1, s = styles(pulse, fast ? 0 : 0.2).companion;
    var w = [
      fast ? { q: 0.7, ee: 0, ess: 0.1, ssss: 0, hq: 1.8, he: 0.4, hss: 0.3, hsss: 0.1 } : { q: 0.5, ee: -0.1, hq: 1.6, he: 0.2 },
      fast ? { q: 0.2, ee: -0.3, ess: 0.6, ssss: 0.8, hq: 0.9, he: 0.2, hss: 0.7, hsss: 0.8 } : { q: 0, ee: 0.2, hq: 0.8, he: 0.2 },          // calmer
      fast ? { q: 1.2, ee: 0.6, ess: 0, ssss: -0.4, hq: 2, he: 0.8, hss: 0.2, hsss: -0.5 } : { q: 0.9, ee: -0.4, hq: 1.8, he: 0, ess: 0.9, hss: 0.9 },   // busier
      fast ? { q: 0.6, ee: 0.1, ess: -0.5, ssss: 0.4, hq: 1.6, he: 0.4, hss: -0.3, hsss: 0.4 } : { q: 0.2, ee: 0, hq: 0.4, he: -0.3 },       // tied over
      fast ? { q: 0.3, ee: 0, ess: 0.2, ssss: 0.2, hq: 1.0, he: 0.2, hss: 0.3, hsss: 0.2 } : { q: 0.4, ee: 0, hq: 1.2, he: 0.1, ess: 0.5, hss: 0.7 }
    ][mood];
    s.w = w;
    if (!fast) s.rhythms = mood === 2 || mood === 4 ? { q: 1, ee: 1, hq: 1, he: 1, ess: 1, hss: 1 } : EIGHTHS;
    delete s.w0;
    return s;
  }

  /* is a companion a tune in its own right? lower is better */
  function companionTaste(cs, rel, span) {
    var N = cs.notes, c = 0, i, b, k;
    function pat(ln, b) { return ln.filter(function (r) { return r.t >> 2 === b; }).map(function (r) { return r.t & 3; }).join(''); }
    var beats = span / 4, same = 0, pats = [], alone = 0;
    for (b = 0; b < beats; b++) {
      var p = pat(N, b), q = pat(rel, b);
      pats.push(p);
      if (p && p === q && p.length > 1) same++;
      if (!p && !q) alone++;
      if (p.length > 1 && q.length <= 1) c -= 0.45;                 // moves while the tune rests on a note
    }
    c += same * 0.9 + alone * 1.2;
    var kinds = {}; N.forEach(function (r) { kinds[r.d] = 1; });
    k = Object.keys(kinds).length;
    c += k < 2 ? 2.5 : k === 2 ? 0.4 : -0.3;
    var ns = N.map(function (r) { return r.n; }), hi = Math.max.apply(null, ns), lo = Math.min.apply(null, ns), rg = hi - lo;
    c += rg < 4 ? 2.5 : rg < 5 ? 0.6 : rg > 11 ? 2.5 : rg > 9 ? 0.8 : 0;
    if (ns.filter(function (x) { return x === hi; }).length === 1) c -= 0.7;
    var steps = 0, see = 0, reps = 0, leaps = 0;
    for (i = 1; i < N.length; i++) {
      var d = Math.abs(ns[i] - ns[i - 1]);
      if (d === 1) steps++; if (d === 0) reps++; if (d >= 3) leaps++;
      if (i > 2 && ns[i] === ns[i - 2] && ns[i - 1] === ns[i - 3]) see++;
    }
    var f = steps / Math.max(1, N.length - 1);
    if (f > 0.92) c += 0.8; if (f < 0.5) c += 1;
    if (!leaps) c += 0.6; if (leaps > 3) c += (leaps - 3) * 0.5;
    c += see * 1.2 + reps * 0.8;
    /* ties over strong beats give it breath; too many make it limp */
    var ties = 0;
    N.forEach(function (r) { for (var t = 8; t < span; t += 8) if (r.t < t && r.t + r.d > t) ties++; });
    c += ties === 0 ? 0.3 : ties <= 2 ? -0.6 : (ties - 2) * 0.7;
    /* a rhythm that comes back */
    var habit = 0;
    for (b = 2; b < beats; b++) if (pats[b].length > 1 && pats[b] === pats[b - 2]) habit = 1;
    c -= habit * 0.6;
    if (N[0].t >= 2) c -= 0.3;
    if (N[0].t >= span * 0.4) c += 2;
    return c;
  }

  /* beat figures heard in a line, so that free voices can borrow them */
  function motifBank(lines) {
    var bank = {};
    lines.forEach(function (ln) {
      var notes = ln.notes, w = ln.w;
      if (!notes.length) return;
      var end = Math.max.apply(null, notes.map(function (n) { return n.t + n.d; }));
      for (var b = 0; b * 4 < end; b++) {
        var on = notes.filter(function (n) { return n.t >> 2 === b; });
        if (on.length < 2) continue;
        var ticks = on.map(function (n) { return n.t & 3; }).join('');
        var rh = 0;
        L.RHYTHMS.forEach(function (r) { if (r.on.join('') === ticks) rh = r.code; });
        if (!rh) continue;
        var a = rh, c = rh;
        for (var i = 1; i < on.length; i++) { var d = on[i].s - on[i - 1].s; a = a * 32 + d + 16; c = c * 32 - d + 16; }
        bank[a] = Math.max(bank[a] || 0, w);
        bank[c] = Math.max(bank[c] || 0, w * 0.7);
        bank[rh] = 1;
      }
    });
    return bank;
  }

  /* ---- do two fixed lines go together? ----
   * a, b: [{t, d, s, a}] absolute; checked for the hard rules only.
   * Returns {ok, clashes, fourths} ; fourths need another voice below.
   */
  function linesFit(a, b, from, to) {
    var end = 0, i;
    a.concat(b).forEach(function (n) { n.m = T.midi(n.s, n.a); if (n.t + n.d > end) end = n.t + n.d; });
    function row(ln) {
      var r = new Array(end).fill(-1);
      ln.forEach(function (n, k) { var e = ln[k + 1] ? Math.min(n.t + n.d, ln[k + 1].t) : n.t + n.d; for (var t = n.t; t < e; t++) r[t] = k; });
      return r;
    }
    var ra = row(a), rb = row(b), clashes = 0, fourths = 0, soft = 0, over = 0, unis = 0, crossing = 0;
    function dir(ln, k) {
      var n = ln[k], j = k + 1;
      while (ln[j] && ln[j].s === n.s && ln[j].a === n.a) j++;
      if (!ln[j]) return 0;
      var d = ln[j].s - n.s, k = Math.abs(ln[j].m - n.m); return Math.abs(d) === 1 && k <= 2 || d === 0 && k === 1 ? 1 : 9;
    }
    function appr(ln, k, t) {
      if (ln[k].t !== t) return true;
      var p = ln[k - 1]; if (!p) return false;
      return Math.abs(p.s - ln[k].s) <= 1 && Math.abs(p.m - ln[k].m) <= 2;
    }
    for (var t = Math.max(1, from || 0); t < Math.min(end, to || end); t++) {
      var ka = ra[t], kb = rb[t];
      if (ka < 0 || kb < 0) continue;
      var na = a[ka], nb = b[kb], oa = na.t === t, ob = nb.t === t;
      if (!oa && !ob && t % 4) continue;
      over++;
      var iv = T.interval(na.s, na.m, nb.s, nb.m);
      if (oa && ob && ra[t - 1] >= 0 && rb[t - 1] >= 0) {
        var pa = a[ra[t - 1]], pb = b[rb[t - 1]];
        if (pa.m !== na.m && pb.m !== nb.m) {
          var pv = T.interval(pa.s, pa.m, pb.s, pb.m);
          if (pv === iv && (iv === 5 || iv === 8)) return { ok: false, why: 'parallel', t: t };
          if (pv === iv && iv === 4) fourths += 2;
        }
      }
      if (t % 4 === 0 && ra[t - 4] >= 0 && rb[t - 4] >= 0) {
        var qa = a[ra[t - 4]], qb = b[rb[t - 4]];
        if (qa.m !== na.m && qb.m !== nb.m) { var qv = T.interval(qa.s, qa.m, qb.s, qb.m); if (qv === iv && (iv === 5 || iv === 8)) soft += 2; }
      }
      if (iv === 8 && t % 4 === 0) unis++;
      if (t % 2) continue;
      if (iv === 9 || iv === 4) {
        var g1 = appr(a, ka, t) && dir(a, ka) !== 9, g2 = appr(b, kb, t) && dir(b, kb) !== 9;
        if (!g1 && !g2) {
          if (iv === 4) fourths++;
          else if (t % 4 === 0) return { ok: false, why: 'clash', t: t };
          else soft += 1.5;
        } else if (iv === 9) clashes += t % 4 === 0 ? 1 : 0.4;
        else if (t % 4 === 0) fourths += 0.5;
      }
    }
    return { ok: over > 0, clashes: clashes, fourths: fourths, soft: soft, over: over, unis: unis };
  }

  /* every way the tune fits over itself, best first */
  function findStrettos(st, key) {
    var base = S.place(st, 'subject', key, 4), out = [];
    var stepT = 4;
    var minD = 4, maxD = Math.min(st.span - 4, st.end - 6);
    for (var d = minD; d <= maxD; d += stepT) {
      for (var iv = -7; iv <= 7; iv++) {
        var other = base.map(function (n) { return { t: n.t + d, d: n.d, s: n.s + iv, a: 0 }; });
        other.forEach(function (n, i) {
          /* same place in the key: exact copy; elsewhere the key's own notes */
          if (iv % 7 === 0) n.a = base[i].a;
          else n.a = key.sig[T.mod(n.s, 7)] + colour(st, i, n.s, key);
        });
        if (!lineSings(other) || !S.faithful(st, 'subject', other)) continue;
        var f = linesFit(base, other);
        if (!f.ok) continue;
        var fam = Math.abs(iv) === 7 || iv === 0 ? 0 : iv === 4 || iv === -3 || iv === 3 || iv === -4 ? 0.6 : 2.2;
        var score = fam + f.clashes * 0.6 + f.soft * 1.2 + f.fourths * 0.7 + f.unis * 0.5 + Math.max(0, d / st.span - 0.4) * 9 + (d % 8 ? 0.5 : 0) + (d < 8 ? 1 : 0);
        out.push({ delay: d, iv: iv, fit: f, score: score, line: other });
      }
    }
    out.sort(function (a, b) { return a.score - b.score; });
    return out;
  }
  function lineSings(ln) {
    for (var i = 1; i < ln.length; i++) {
      var p = ln[i - 1], q = ln[i];
      if (L.leap(p.s, p.a, T.midi(p.s, p.a), q.s, q.a, T.midi(q.s, q.a), true) >= BAD && !(p.s === q.s)) return false;
    }
    return true;
  }
  /* accidental for a note of the tune moved within one key */
  function colour(st, i, s, key) {
    var d = T.mod(s - key.letter, 7), nx = st.rel[i + 1], pv = st.rel[i - 1], me = st.rel[i];
    if (key.mode !== 'min') return 0;
    if (d === 6) {
      if (nx && nx.n === me.n + 1) return 1;
      if (nx && nx.n === me.n - 1) return 0;
      if (pv && pv.n === me.n + 1) return 1;
      return nx ? (Math.abs(nx.n - me.n) >= 2 ? 1 : 0) : 0;
    }
    if (d === 5) return nx && nx.n === me.n + 1 && st.rel[i + 2] && st.rel[i + 2].n === me.n + 2 ? 1 : 0;
    return 0;
  }

  /* ---- the machine ---- */

  function Machine(raw, opts) {
    this.raw = raw;
    this.nv = opts.voices === 4 ? 4 : 3;
    this.seed = opts.seed | 0;
    this.long = opts.length !== 'short';
    this.rng = new Rng(this.seed * 7919 + this.nv * 31 + 17);
    this.st = S.study(raw);
    this.V = RANGES[this.nv].map(function (v) { return { name: v.name, lo: v.lo, hi: v.hi, center: v.center, min: v.lo - 3, max: v.hi + 3 }; });
    this.moved = 0;
    this.sections = [];
    this.entries = [];
    this.notesAbout = [];
    this.log = [];
  }

  /* octaves in which a voice can take a form of the tune */
  Machine.prototype.seats = function (v, form, key, stretch) {
    var out = [], R = this.V[v], st = this.st;
    for (var o = 0; o < 8; o++) {
      var ln = S.place(st, form, key, o), hi = -1, lo = 999, sum = 0, w = 0;
      if (!S.faithful(st, form, ln)) return out;
      ln.forEach(function (n) { var m = T.midi(n.s, n.a); if (m > hi) hi = m; if (m < lo) lo = m; sum += m * n.d; w += n.d; });
      var over = Math.max(0, hi - R.hi) + Math.max(0, R.lo - lo);
      if (Math.max(hi - R.hi, R.lo - lo) > (stretch || 0)) continue;
      out.push({ oct: o, cost: Math.abs(sum / w - R.center) * 0.25 + over * 1.5, line: ln });
    }
    out.sort(function (a, b) { return a.cost - b.cost; });
    return out;
  };
  Machine.prototype.seat = function (v, form, key) {
    var s = this.seats(v, form, key, 0);
    if (!s.length) s = this.seats(v, form, key, 3);
    return s[0] || null;
  };

  /* shift the whole piece by a few keys if the tune would not fit the voices */
  Machine.prototype.settleKey = function () {
    var self = this, best = null, home = this.st.key;
    for (var k = 0; k <= 6; k++) for (var sg = 1; sg >= -1; sg -= 2) {
      if (k === 0 && sg < 0) continue;
      var key = T.keyFromPc(home.pc + k * sg, home.mode), c = k * 0.5, ok = true;
      for (var v = 0; v < this.nv; v++) {
        ['subject', 'answer'].forEach(function (f) {
          var s = self.seats(v, f, key, 0);
          if (!s.length) { s = self.seats(v, f, key, 3); c += 2; }
          if (!s.length) { ok = false; c += 30; } else c += s[0].cost * 0.12;
        });
      }
      if (!best || c < best.c) best = { c: c, key: key, k: k * sg, ok: ok };
    }
    this.home = best.key; this.moved = best.k; this.fits = best.ok;
  };

  Machine.prototype.keyAt = function (d, mode) { return T.relatedKey(this.home, d, mode); };

  Machine.prototype.strong = function (beat) {
    var bb = this.st.beats, p = T.mod(beat, bb);
    if (p === 0) return 3;
    if (bb === 4 && p === 2) return 2;
    return 1;
  };

  /* ---- building a stretch ----
   * lines: {voice: [{t, d, s, a, tag}]} fixed notes, ticks from the start
   * modes: function(v, b) -> 'free' | 'rest' | 'exit' | {..}
   */
  Machine.prototype.specs = function (o) {
    var self = this, n = this.nv, cells = [], v, b, out = [];
    var beats = o.beats;
    for (v = 0; v < n; v++) {
      var ln = (o.lines[v] || []).map(function (x) { return { t: x.t, d: x.d, s: x.s, a: x.a, tag: x.tag, stop: x.stop }; });
      /* the last note of an entry that hangs over from the stretch before */
      var c = this.carry[v];
      if (c) {
        var firstOwn = ln.length ? ln[0].t : 99;
        if (firstOwn === 0 && (ln[0].s !== c.s || ln[0].a !== c.a)) return null;       // two jobs for one voice
        if (firstOwn > 0) ln.unshift({ t: 0, d: Math.min(4, firstOwn, Math.max(2, c.d)), s: c.s, a: c.a, tag: c.tag, hang: true });
      }
      for (var q = 1; q < ln.length; q++) {
        var p0 = ln[q - 1], p1 = ln[q];
        if (p0.tag === p1.tag && p1.tag !== 'scrap' && !p0.hang || p0.t + p0.d < p1.t) continue;
        if (L.leap(p0.s, p0.a, T.midi(p0.s, p0.a), p1.s, p1.a, T.midi(p1.s, p1.a), v === n - 1) >= BAD) return null;
      }
      cells[v] = ln.length ? L.cellsOfLine(ln, beats, true) : [];
      cells[v].line = ln;
    }
    for (b = 0; b < beats; b++) {
      var spec = {
        beat: this.beat + b, strong: this.strong(this.beat + b), key: o.keyAt ? o.keyAt(b) : o.key,
        chords: o.chords ? o.chords(b) : null, vox: [], pulse: o.pulse || this.pulse, inv: o.inv, calm: o.calm ? o.calm(b) : false,
        bassRoot: o.bassRoot ? o.bassRoot(b) : 0, bassLetter: o.bassLetter ? o.bassLetter(b) : undefined, top: o.top ? o.top(b) : null, seam: o.seam ? o.seam(b) : null, settle: o.settle ? o.settle(b) : false, fastCost: 0.9 - 0.8 * (this.heat || 0)
      };
      for (v = 0; v < n; v++) {
        var cell = cells[v][b];
        if (cell) {
          var prev = null, k0 = cell.src[0] !== undefined ? cell.src[0] : -1;
          var pn = k0 > 0 ? cells[v].line[k0 - 1] : null, inner = !!pn && pn.end >= cells[v].line[k0].t;
          if (inner) prev = { s: pn.s, m: pn.m };
          spec.vox.push({ mode: 'fix', cell: cell, prev: prev, inner: inner });
          continue;
        }
        /* a silence inside the tune is part of the tune */
        if (silent(cells[v].line, b * 4)) { spec.vox.push({ mode: 'rest' }); continue; }
        var m = o.modes(v, b);
        if (typeof m === 'string') {
          if (m === 'rest') spec.vox.push({ mode: 'rest' });
          else spec.vox.push({ mode: m === 'exit' ? 'exit' : 'free', style: this.styleFor(v, o, b) });
        } else spec.vox.push(m);
      }
      out.push(spec);
    }
    return out;
  };
  function silent(line, t) {
    if (!line) return false;
    for (var i = 0; i < line.length; i++) {
      var p = line[i], q = line[i + 1];
      if (p.t + p.d > t || p.hang || p.tag === 'scrap' || p.tag === 'companion') continue;
      if (q ? q.t > t && q.tag === p.tag : p.stop) return true;
    }
    return false;
  }
  Machine.prototype.warm = function (h) { this.heat = h; this.styles = styles(this.pulse, h); };
  Machine.prototype.styleFor = function (v, o, b) {
    var s = o.style && o.style(v, b);
    if (s) return this.styles[s];
    return v === this.nv - 1 ? this.styles.ground : this.styles.fill;
  };

  /* run one stretch from the current states; returns null when nothing survives */
  Machine.prototype.run = function* (specs, width, limit) {
    var states = this.states, loom = this.loom;
    for (var i = 0; i < specs.length; i++) {
      states = loom.step(states, specs[i], width);
      if (states.length && limit !== undefined && states[0].c > limit) { this.lastFail = 'cost'; return null; }
      if (!states.length) { this.lastFail = i; return null; }
      this.steps = (this.steps || 0) + 1;
      yield { beat: specs[i].beat, machine: this };
    }
    return states;
  };

  /* try several ways of writing the next stretch and keep the best one.
   * variants: [{beats, lines, modes, ..., meta, bias}] ; compares cost per beat */
  Machine.prototype.stretch = function* (name, variants, opts) {
    opts = opts || {};
    var self = this, best = null, c0 = this.states[0].c, i, o, res, score;
    function* attempt(o, i, width, limit) {
      var specs = self.specs(o);
      if (!specs) return null;
      var r = yield* self.run(specs, width, limit === undefined ? undefined : c0 + (limit - (o.bias || 0)) * o.beats + 4);
      if (!r) { self.log.push(name + ' ' + i + ' died at ' + self.lastFail); return null; }
      if (o.accept) { r = o.accept(r); if (!r || !r.length) { self.log.push(name + ' ' + i + ' not accepted'); return null; } }
      return { score: (r[0].c - c0) / o.beats + (o.bias || 0), states: r, o: o, i: i };
    }
    var main = variants.filter(function (x) { return x && !x.fallback; }), spare = variants.filter(function (x) { return x && x.fallback; });
    if (opts.ready) { best = { score: 0, states: [opts.ready], o: main[0], i: 0 }; main = []; }
    var width = opts.width || this.loom.width, scout = [];
    if (main.length > 2 && (!opts.width || opts.scout)) {
      /* a quick look at every idea, then the best two again with care */
      for (i = 0; i < main.length; i++) {
        scout.sort(function (a, b) { return a.score - b.score; });
        res = yield* attempt(main[i], i, 6, scout.length > 1 ? scout[1].score : undefined);
        if (res) scout.push(res);
      }
      scout.sort(function (a, b) { return a.score - b.score; });
      main = scout.slice(0, scout.length > 1 && scout[1].score > scout[0].score + 0.6 ? 1 : 2).map(function (x) { return x.o; });
    }
    for (i = 0; i < main.length; i++) {
      res = yield* attempt(main[i], i, width, best ? best.score : undefined);
      if (res && (!best || res.score < best.score)) best = res;
    }
    if (!best && scout.length) best = scout[0];
    for (i = 0; i < spare.length && !best; i++) best = yield* attempt(spare[i], 'spare ' + i, width);
    if (!best) return null;
    this.states = best.states.slice(0, opts.keep || 14);
    var start = this.beat;
    var o2 = best.o;
    this.beat += o2.beats;
    this.carry = {};
    if (o2.carry) for (var v in o2.carry) this.carry[v] = o2.carry[v];
    this.sections.push({ name: name, start: start * 4, end: this.beat * 4, key: o2.keyName || (o2.key || o2.keyAt(o2.beats - 1)), meta: o2.meta || {}, score: best.score });
    (o2.entries || []).forEach(function (e) {
      this.entries.push({ voice: e.voice, form: e.form, start: start * 4 + e.at, key: e.key, line: e.line, group: name, label: e.label, partial: e.partial || 0 });
    }, this);
    return best;
  };

  /* split a line at the end of a stretch: what is inside, and the hanging note */
  function splitLine(line, ticks) {
    var inn = [], over = [];
    line.forEach(function (n) { (n.t < ticks ? inn : over).push(n); });
    /* a rest inside the tune just before the end stays a rest */
    var z = inn[inn.length - 1]; if (z && over.length && over[0].t > z.t + z.d) z.stop = true;
    return { inn: inn, over: over };
  }
  function shiftLine(line, dt, tag) { return line.map(function (n) { return { t: n.t + dt, d: n.d, s: n.s, a: n.a, tag: tag }; }); }

  /* the companion (countersubject), placed against an entry.
   * stored as steps above the home note of the entry's own key */
  Machine.prototype.companionLine = function (key, oct, st) {
    var cs = this.cs;
    var base = key.letter + 7 * oct;
    return cs.notes.map(function (r, i) {
      var s = base + r.n, x = r.x;
      if (key.mode !== cs.mode) x = S.moveAccidental(r, { rel: cs.notes, key: { mode: cs.mode } }, i, key);
      return { t: r.t, d: r.d, s: s, a: key.sig[T.mod(s, 7)] + x };
    });
  };

  /* octaves in which a voice can take the companion */
  Machine.prototype.companionSeats = function (v, key) {
    var out = [], R = this.V[v];
    if (!this.cs) return out;
    for (var o = 0; o < 8; o++) {
      var ln = this.companionLine(key, o), hi = -1, lo = 999, sum = 0;
      ln.forEach(function (n) { var m = T.midi(n.s, n.a); hi = Math.max(hi, m); lo = Math.min(lo, m); sum += m; });
      if (hi > R.hi + 1 || lo < R.lo - 1) continue;
      out.push({ oct: o, cost: Math.abs(sum / ln.length - R.center), line: ln });
    }
    out.sort(function (a, b) { return a.cost - b.cost; });
    return out;
  };

  /* one statement of the tune with company.
   * q: {form, key, voice, seat, csVoice, rest: [voices], style} */
  Machine.prototype.entry = function (q) {
    var self = this, st = this.st, span = st.span, beats = span / 4;
    var seat = q.seat || this.seat(q.voice, q.form, q.key);
    if (!seat) return null;
    var form = q.form, tag = form === 'answer' ? 'answer' : form === 'inverted' ? 'inverted' : 'subject';
    var local = form === 'answer' ? T.relatedKey(q.key, 4, q.key.mode) : q.key;
    var line = shiftLine(seat.line, 0, tag), sp = splitLine(line, span);
    var lines = {}, carry = {}, companions = [];
    lines[q.voice] = sp.inn;
    if (sp.over.length) carry[q.voice] = { t: 0, d: sp.over[0].d, s: sp.over[0].s, a: sp.over[0].a, tag: tag };
    if (q.csVoice !== undefined && this.cs && form !== 'inverted') {
      var cseats = this.companionSeats(q.csVoice, local);
      if (!cseats.length) return null;
      var cs = cseats[Math.min(q.csSeat || 0, cseats.length - 1)];
      lines[q.csVoice] = shiftLine(cs.line, 0, 'companion').filter(function (n) { return n.t < span; });
      companions.push({ voice: q.csVoice, form: 'companion', at: 0, key: local, line: lines[q.csVoice] });
    }
    var rest = q.rest || [], exits = q.exits || {};
    var home = q.key;
    var bent = st.answer.bent, headEnd = 0;
    while (headEnd + 1 < st.rel.length && st.rel[headEnd + 1].t < span / 2 && st.answer.shift[headEnd + 1] === 3) headEnd++;
    if (st.answer.shift[0] === 4 && st.answer.shift[1] === 3) headEnd = Math.max(headEnd, 1);
    return {
      chords: function (b) { return b === 0 && form !== 'inverted' ? openings(form === 'answer' && bent.length ? home : local) : null; },
      beats: beats, lines: lines, carry: carry, meta: { form: form, voice: q.voice },
      key: local,
      keyAt: function (b) {
        /* the bent opening of an answer still belongs to the home key */
        if (form !== 'answer') return local;
        if (bent.length && b * 4 <= st.rel[headEnd].t) return home;
        if (st.answer.modulates) { var t = b * 4, i = 0; while (i + 1 < st.rel.length && st.rel[i + 1].t <= t) i++; return st.answer.shift[i] === 3 ? home : local; }
        return local;
      },
      modes: function (v, b) {
        if (rest.indexOf(v) >= 0) return b < (self.carry[v] ? 2 : 1) ? 'exit' : 'rest';
        if (exits[v] !== undefined) return b < exits[v] ? 'free' : b === exits[v] ? 'exit' : 'rest';
        return 'free';
      },
      style: q.style, inv: q.inv, bias: q.bias || 0, fallback: q.fallback, accept: q.accept,
      entries: [{ voice: q.voice, form: form, at: 0, key: q.key, line: seat.line }].concat(companions),
      top: q.top
    };
  };

  /* the first beat of an entry should say plainly where home is */
  function openings(key) {
    var all = T.chordsOf(key), tonic = key.mode === 'maj' ? 'I' : 'i', out = [];
    for (var i = 0; i < all.length; i++) if (all[i].base < 20) out.push({ name: all[i].name, cost: all[i].name === tonic ? 0 : all[i].base + 2.5 });
    return out;
  }

  /* read one voice back out of a finished stretch */
  function readLine(state, v, beats) {
    var cells = [], s = state;
    for (var b = 0; b < beats; b++) { cells.unshift(s.cells[v]); s = s.par; }
    return joinCells(cells);
  }
  function joinCells(cells) {
    var notes = [], cur = null;
    cells.forEach(function (c, b) {
      for (var k = 0; k < 4; k++) {
        var t = b * 4 + k;
        if (c.m[k] < 0) { cur = null; continue; }
        if (c.on >> k & 1 || !cur) {
          cur = { t: t, d: 1, s: c.s[k], a: c.a[k], m: c.m[k], tag: c.tag || null, held: !(c.on >> k & 1) };
          notes.push(cur);
        } else { cur.d++; if (c.tag && !cur.tag && c.kind === 'fix') cur.tag2 = c.tag; }
      }
    });
    return notes;
  }

  Machine.prototype.orders = function () {
    var self = this;
    var all = this.nv === 3 ? [[1, 0, 2], [0, 1, 2], [2, 1, 0], [1, 2, 0]] : [[2, 1, 0, 3], [1, 0, 3, 2], [3, 2, 1, 0], [0, 1, 2, 3], [1, 2, 0, 3], [2, 3, 1, 0]];
    var scored = all.map(function (o, i) {
      var c = 0;
      o.forEach(function (v, k) {
        var s = self.seat(v, k % 2 ? 'answer' : 'subject', self.home);
        c += s ? s.cost : 40;
      });
      /* a new voice above or below the others is easier to hear than one in the middle */
      if (self.nv === 4 && (i > 3)) c += 2;
      return { o: o, c: c + self.rng.next() * 4 };
    });
    scored.sort(function (a, b) { return a.c - b.c; });
    return scored.map(function (x) { return x.o; });
  };

  Machine.prototype.others = function (list) { var o = []; for (var v = 0; v < this.nv; v++) if (list.indexOf(v) < 0) o.push(v); return o; };

  /* ---- 1. exposition: each voice takes the tune in turn ---- */
  Machine.prototype.exposition = function* (tryNo) {
    var self = this, st = this.st, home = this.home, n = this.nv;
    var orders = this.orders(), order = orders[(tryNo || 0) % orders.length];
    this.cs = null;
    this.order = order;
    /* first voice alone */
    var ok = yield* this.stretch('exposition', [this.entry({ form: 'subject', key: home, voice: order[0], rest: this.others([order[0]]) })]);
    if (!ok) return false;

    /* second voice answers; the first goes on, and what it plays becomes the companion */
    var dom = T.relatedKey(home, 4, home.mode);
    var a = order[0], b = order[1];
    var cands = [];
    var accept = function (states) {
      var good = [];
      states.forEach(function (s) {
        var cs = self.extractCompanion(s, a, b, dom);
        if (cs) { good.push(s); cands.push({ s: s, cs: cs }); }
      });
      return good;
    };
    var two = { form: 'answer', key: home, voice: b, rest: this.others([a, b]), inv: [a, b], accept: accept, style: function () { return 'companion'; } };
    /* write several companions, each in its own mood, and keep the best tune among them */
    var mark = this.save(), seed0 = this.loom.seed, noise0 = this.loom.noise;
    this.loom.noise = 1.6;
    for (var mood = 0; mood < 5; mood++) {
      this.load(mark);
      this.loom.seed = seed0 + mood * 613;
      this.styles.companion = companionStyle(this.pulse, mood);
      yield* this.stretch('exposition', [this.entry(two)], { width: this.pulse === 1 ? 18 : 24, keep: 24 });
    }
    this.loom.seed = seed0; this.loom.noise = noise0;
    this.load(mark);
    if (cands.length) {
      cands.sort(function (x, y) { return x.s.c + x.cs.cost - y.s.c - y.cs.cost; });
      var pick = cands[0];
      ok = yield* this.stretch('exposition', [this.entry(two)], { width: 4 , ready: pick.s });
      this.cs = pick.cs;
      this.entries.push({ voice: a, form: 'companion', start: this.beat * 4 - st.span, key: dom, line: this.companionLine(dom, pick.cs.oct), group: 'exposition' });
    } else {
      this.cs = null;
      delete two.inv; delete two.accept;
      two.style = null;
      ok = yield* this.stretch('exposition', [this.entry(two)]);
      if (!ok) return false;
    }
    var stNotes = S.place(st, 'subject', home, 4), bank = [{ notes: stNotes, w: 1.6 }];
    if (this.cs) bank.push({ notes: this.companionLine(home, 4), w: 1.3 });
    this.loom.motifs = motifBank(bank);

    /* third voice, perhaps after a short link back to the home key */
    for (var i = 2; i < n; i++) {
      var form = i % 2 ? 'answer' : 'subject', v = order[i], prevV = order[i - 1];
      if (i === 2) yield* this.maybeLink(prevV);
      var rest = order.slice(i + 1), vs = [];
      var free = order.slice(0, i - 1);
      vs.push(this.entry({ form: form, key: home, voice: v, csVoice: this.cs ? prevV : undefined, rest: rest }));
      if (this.cs) vs.push(this.entry({ form: form, key: home, voice: v, csVoice: prevV, csSeat: 1, rest: rest, bias: 0.4 }));
      if (this.cs && free.length) vs.push(this.entry({ form: form, key: home, voice: v, csVoice: free[0], rest: rest, bias: 0.8 }));
      vs.push(this.entry({ form: form, key: home, voice: v, rest: rest, fallback: true }));
      ok = yield* this.stretch('exposition', vs);
      if (!ok) return false;
    }
    return true;
  };

  /* a bar of preparation, when the harmony wants one to get home */
  Machine.prototype.maybeLink = function* () { };

  Machine.prototype.extractCompanion = function (state, v, ansV, dom) {
    var st = this.st, beats = st.span / 4, notes = readLine(state, v, beats);
    var own = notes.filter(function (x) { return x.tag !== 'subject' && !x.held; });
    if (own.length < 3) return null;
    var oct = Math.floor((own[0].s - dom.letter) / 7);
    var base = dom.letter + 7 * oct;
    var rel = own.map(function (x) { return { t: x.t, d: x.d, n: x.s - base, x: x.a - dom.sig[T.mod(x.s, 7)] }; });
    var cs = { notes: rel, mode: dom.mode, oct: oct, cost: 0 };
    /* it must also go with the plain tune, above it and below it */
    var home = this.home, subj = S.place(st, 'subject', home, 4), self = this;
    var saved = this.cs; this.cs = cs;
    var cut = 0, ok = false, tries = 0;
    while (tries++ < 4) {
      var good = true, worst = 0;
      for (var o = 3; o <= 5; o += 1) {
        var ln = this.companionLine(home, o);
        var f = linesFit(subj, ln);
        if (!f.ok) { good = false; worst = Math.max(worst, f.t || 0); }
        else if (o === 3) cs.cost += f.fourths * 0.3 + f.soft * 0.6;
      }
      if (good) { ok = true; break; }
      if (worst > st.span * 0.45) break;
      cs.notes = cs.notes.filter(function (r) { return r.t > worst; });
      cut = worst;
      if (cs.notes.length < 3) break;
    }
    this.cs = saved;
    if (!ok) return null;
    cs.cost += cut * 0.12;
    cs.cost += companionTaste(cs, S.place(st, 'answer', home, 4).map(function (r) { return { t: r.t, d: r.d, n: r.s }; }), st.span) * 1.3;
    return cs;
  };

  /* ---- 2. episodes: a scrap of the tune, repeated on moving ground ---- */

  var DEGCH = {
    maj: [['I'], ['ii', 'ii7'], ['iii', 'iii7'], ['IV', 'IV7'], ['V', 'V7'], ['vi', 'vi7'], ['viio']],
    min: [['i'], ['iio', 'iio7'], ['III'], ['iv', 'iv7'], ['V', 'V7'], ['VI', 'VI7'], ['VII', 'VII7']]
  };
  var DOMS = { maj: [{ name: 'V7', cost: 0 }, { name: 'V', cost: 0.2 }, { name: 'viio', cost: 1 }], min: [{ name: 'V7', cost: 0 }, { name: 'V', cost: 0.2 }, { name: 'viio', cost: 0.9 }, { name: 'viio7', cost: 0.9 }] };

  /* scraps of a line worth repeating: whole beats, half a bar or a bar long */
  function scraps(notes, lens, who) {
    var out = [];
    var end = Math.max.apply(null, notes.map(function (n) { return n.t + n.d; }));
    lens.forEach(function (len) {
      for (var t0 = 0; t0 + len <= end + 1; t0 += 4) {
        var part = notes.filter(function (n) { return n.t >= t0 && n.t < t0 + len; });
        if (part.length < 3) continue;
        var holds = notes.some(function (n) { return n.t < t0 && n.t + n.d > t0; });
        if (holds) continue;
        var ln = part.map(function (n) { return { t: n.t - t0, d: Math.min(n.d, t0 + len - n.t), n: n.s - part[0].s }; });
        var ds = {}; ln.forEach(function (x) { ds[x.d] = 1; });
        var hi = Math.max.apply(null, ln.map(function (x) { return x.n; })), lo = Math.min.apply(null, ln.map(function (x) { return x.n; }));
        if (hi - lo < 2 || hi - lo > 8) continue;
        var chrom = part.some(function (n, i) { return part[i + 1] && part[i + 1].s === n.s && part[i + 1].a !== n.a; });
        if (chrom) continue;
        out.push({ len: len, line: ln, who: who, from: t0, hi: hi, lo: lo, w: (t0 === 0 ? 0 : 0.25) + (Object.keys(ds).length > 1 ? 0 : 0.2) + (ln[0].t > 0 ? 0 : 0) });
      }
    });
    return out;
  }

  var PATTERNS = {
    fifths: { step: 3, shift: -1, say: 'falling' },      // roots up a fourth, up a fourth: each pair one step lower
    thirds: { step: 4, shift: -2, say: 'falling' },
    rising: { step: 3, shift: 1, say: 'rising' },
    climb: { step: -2, shift: 1, say: 'rising' }
  };

  /* o: {from, to, voices: playing, enter: voice that must be silent before the next entry, bars} */
  Machine.prototype.episode = function (o) {
    var self = this, st = this.st, bb = st.beats, out = [], rng = this.rng;
    var key = o.to, names = DEGCH[key.mode];
    var half = bb === 4 ? 2 : 3, model = bb === 4 ? 4 : 6;
    var bank = scraps(S.place(st, 'subject', this.home, 4), [half * 4, model * 4], 'subject');
    if (this.cs) bank = bank.concat(scraps(this.companionLine(this.home, 4), [half * 4], 'companion').map(function (x) { x.w += 0.5; return x; }));
    var inverted = bank.map(function (x) { return { len: x.len, who: x.who, from: x.from, hi: -x.lo, lo: -x.hi, w: x.w + 0.35, turned: true, line: x.line.map(function (y) { return { t: y.t, d: y.d, n: -y.n }; }) }; });
    if (o.turned) bank = inverted.concat(bank); else bank = bank.concat(inverted);
    if (!bank.length) return out;

    var plans = [];
    var pats = o.patterns || ['fifths', 'fifths', 'thirds', 'rising', 'climb'];
    for (var tries = 0; tries < 60 && plans.length < 26; tries++) {
      var pn = rng.pick(pats), pat = PATTERNS[pn], reps = rng.pick(o.reps || [2, 3]);
      var link = o.link === undefined ? (pn === 'fifths' ? rng.pick([0, half, model]) : rng.pick([half, model])) : o.link;
      /* which step the first chord stands on, so that the last one leads into the new key */
      var start;
      var tail = pn === 'fifths' ? (link === 0 ? 4 : rng.pick([1, 5, 0, 4])) : pn === 'thirds' ? rng.pick([0, 4, 1]) : pn === 'rising' ? rng.pick([1, 4, 0, 5]) : rng.pick([1, 3, 5]);
      /* last chord of the chain = start + (reps-1)*shift + step */
      start = T.mod(tail - pat.step - (reps - 1) * pat.shift, 7);
      if (link === 0 && tail !== 4) continue;
      var m = rng.pick(bank.slice(0, Math.max(4, Math.ceil(bank.length * 0.8))));
      var lead = rng.pick(o.voices), second = rng.pick(o.voices.filter(function (v) { return v !== lead; }));
      plans.push({ pn: pn, pat: pat, reps: reps, link: link, start: start, m: m, lead: lead, second: second, answerIt: m.len === half * 4 && o.voices.length > 1 && rng.next() < 0.8 });
    }
    var built = [];
    plans.forEach(function (p) {
      var beats = p.reps * model + p.link;
      var roots = [];
      for (var r = 0; r < p.reps; r++) { roots.push(T.mod(p.start + r * p.pat.shift, 7)); roots.push(T.mod(p.start + r * p.pat.shift + p.pat.step, 7)); }
      /* first chord must follow from where we are */
      var chordNames = function (b) {
        if (b < p.reps * model) {
          var i = Math.floor(b / half), r = roots[i];
          var l = names[r].map(function (nm, k) { return { name: nm, cost: k * 0.4 }; });
          if (key.mode === 'min' && r === 4 && i < roots.length - 1) l = [{ name: 'v', cost: 0 }, { name: 'V', cost: 1 }];
          if (key.mode === 'min' && r === 6 && i === roots.length - 1) l = [{ name: 'viio', cost: 0 }];
          return l;
        }
        var left = beats - b;
        if (left === 1) return DOMS[key.mode];
        return null;
      };
      /* seat the scrap: which note should it start on to agree with the chords? */
      var seat1 = self.seatScrap(p.m, p.lead, key, chordNames, 0, p, model);
      if (!seat1) return;
      var lines = {}, cost = seat1.cost + p.m.w, r;
      lines[p.lead] = [];
      for (r = 0; r < p.reps; r++) add(lines[p.lead], p.m, seat1.s + r * p.pat.shift, r * model * 4, key, chordNames);
      if (p.answerIt) {
        var seat2 = self.seatScrap(p.m, p.second, key, chordNames, half, p, model);
        if (!seat2) return;
        lines[p.second] = [];
        for (r = 0; r < p.reps; r++) add(lines[p.second], p.m, seat2.s + r * p.pat.shift, (r * model + half) * 4, key, chordNames);
        cost += seat2.cost;
      }
      built.push({ p: p, beats: beats, lines: lines, chords: chordNames, cost: cost });
    });
    built.sort(function (a, b) { return a.cost - b.cost; });
    built.slice(0, o.keep || 5).forEach(function (x) {
      var p = x.p, seq = p.reps * model;
      out.push({
        beats: x.beats, lines: x.lines, key: key, chords: x.chords, bias: x.cost * 0.06 + (o.bias || 0),
        entries: [],
        meta: { pattern: p.pn, say: p.pat.say, reps: p.reps, scrap: p.m, lead: p.lead, second: p.answerIt ? p.second : -1, model: model, seqTicks: seq * 4 },
        seam: function (b) { return b === model - 1 ? { back: model - 1, shift: p.pat.shift } : null; },
        modes: function (v, b) {
          if (o.voices.indexOf(v) < 0) return b < (self.carry[v] ? 2 : 1) ? 'exit' : 'rest';
          if (b >= seq) {
            if (v === o.enter && p.link >= half) return b === seq ? 'exit' : 'rest';
            return 'free';
          }
          if (b >= model) return { mode: 'free', like: { back: model, shift: p.pat.shift }, style: self.styleFor(v, {}, b) };
          return 'free';
        }
      });
    });
    return out;
  };
  function add(line, m, s0, t0, key, chordNames) {
    m.line.forEach(function (x, i) {
      var s = s0 + x.n, l = T.mod(s, 7), a = key.sig[l];
      if (key.mode === 'min') {
        /* follow the chord of the moment for the raised seventh */
        var nm = chordNames(Math.floor((t0 + x.t) / 4));
        var ch = nm && T.chordsOf(key).byName[nm[0].name];
        if (ch && ch.alt[l] !== 99) a = ch.alt[l];
      }
      line.push({ t: t0 + x.t, d: x.d, s: s, a: a, tag: 'scrap' });
    });
  }
  /* could this voice begin a stretch on this note, coming from where it is now? */
  Machine.prototype.canStart = function (v, s, a) {
    var c = this.carry[v], m = T.midi(s, a), n = this.nv;
    if (c) return c.s === s && c.a === a;
    return this.states.some(function (st) {
      var x = st.last[v], ob = st.ob[v];
      if (!x) return true;
      var d = s - x.s;
      if (d === 0 && x.m === m) return true;
      if (ob && (Math.abs(d) !== 1 || ob & L.DOWN && d > 0 || ob & L.UP && d < 0)) return false;
      return L.leap(x.s, x.a, x.m, s, a, m, v === n - 1) < 7;
    });
  };
  Machine.prototype.seatScrap = function (m, v, key, chordNames, atBeat, p, model) {
    var R = this.V[v], best = null, all = T.chordsOf(key).byName, self = this;
    for (var s0 = 14; s0 < 45; s0++) {
      var c = 0, ok = true;
      if (atBeat === 0 && m.line[0].t === 0) { var f0 = []; add(f0, m, s0, 0, key, chordNames); if (!this.canStart(v, f0[0].s, f0[0].a)) continue; }
      for (var r = 0; r < p.reps && ok; r += p.reps - 1 || 1) {
        var ln = []; add(ln, m, s0 + r * p.pat.shift, (r * model + atBeat) * 4, key, chordNames);
        var sum = 0;
        for (var i = 0; i < ln.length; i++) { var mm = T.midi(ln[i].s, ln[i].a); if (mm < R.lo || mm > R.hi) { ok = false; break; } sum += mm; }
        if (!ok) break;
        c += Math.abs(sum / ln.length - R.center) * 0.12;
        var t0 = (r * model + atBeat) * 4;
        var rel = ln.map(function (x) { return { t: x.t - t0, d: x.d, s: x.s, a: x.a }; });
        var cells = L.cellsOfLine(rel, Math.ceil(m.len / 4), true);
        cells.forEach(function (cell, b) {
          if (!cell) return;
          var nm = chordNames(r * model + atBeat + b); if (!nm) return;
          var bf = 99;
          nm.forEach(function (x) { var pv = b > 0 && cells[b - 1] ? { s: cells[b - 1].s[3], m: cells[b - 1].m[3] } : null; var f = L.fitFixed(cell, all[x.name], pv, 2).cost + x.cost; if (f < bf) bf = f; });
          c += bf;
        });
        for (i = 1; i < ln.length; i++) if (L.leap(ln[i - 1].s, ln[i - 1].a, T.midi(ln[i - 1].s, ln[i - 1].a), ln[i].s, ln[i].a, T.midi(ln[i].s, ln[i].a), false) >= 7) c += 5;
      }
      if (ok && (!best || c < best.cost)) best = { s: s0, cost: c };
    }
    return best && best.cost < 16 ? best : null;
  };

  /* ---- 3. later entries ---- */
  Machine.prototype.middle = function* (form, key, voice, opts) {
    var self = this, vs = [], others = this.others([voice]);
    opts = opts || {};
    var restV = this.nv === 4 ? this.rng.shuffle(others) : [null];
    restV.slice(0, 2).forEach(function (rv, ri) {
      var rest = rv === null ? [] : [rv];
      if (rv !== null && opts.full) rest = [];
      others.forEach(function (c) {
        if (rest.indexOf(c) >= 0) return;
        if (form !== 'inverted' && self.cs) vs.push(self.entry({ form: form, key: key, voice: voice, csVoice: c, rest: rest, bias: ri * 0.1 }));
      });
      if (form === 'inverted' || !self.cs) vs.push(self.entry({ form: form, key: key, voice: voice, rest: rest, bias: 0.2 }));
      else vs.push(self.entry({ form: form, key: key, voice: voice, rest: rest, bias: 0.8, fallback: ri > 0 }));
    });
    vs.push(this.entry({ form: form, key: key, voice: voice, rest: [], fallback: true }));
    vs = vs.filter(Boolean);
    return yield* this.stretch('entry', vs);
  };

  /* ---- 4. stretto: the tune overlapping itself ---- */
  Machine.prototype.strettoVariants = function (voicesFree, count, opts) {
    opts = opts || {};
    var self = this, st = this.st, home = this.home, out = [];
    var all = this.strettos || (this.strettos = findStrettos(st, home));
    var pairs = [];
    for (var a = 0; a < this.nv; a++) for (var b = 0; b < this.nv; b++) if (a !== b && voicesFree.indexOf(a) >= 0 && voicesFree.indexOf(b) >= 0) pairs.push([a, b]);
    pairs = this.rng.shuffle(pairs);
    all.slice(0, 14).forEach(function (sx) {
      pairs.forEach(function (pr) {
        var s1 = self.seat(pr[0], 'subject', home); if (!s1) return;
        var R = self.V[pr[1]];
        /* the follower, in whichever octave its voice can reach */
        for (var oc = -2; oc <= 2; oc++) {
          var ln = s1.line.map(function (n, i) { return { t: n.t + sx.delay, d: n.d, s: n.s + sx.iv + 7 * oc, a: sx.line[i].a }; });
          var ms = ln.map(function (n) { return T.midi(n.s, n.a); }), hi = Math.max.apply(null, ms), lo = Math.min.apply(null, ms);
          if (hi > R.hi || lo < R.lo) continue;
          var mean = ms.reduce(function (x, y) { return x + y; }, 0) / ms.length;
          var f = linesFit(s1.line.map(cp), ln.map(cp));
          if (!f.ok) continue;
          var lowIsPair = Math.max(pr[0], pr[1]) === self.nv - 1 || opts.pedal === undefined && self.nv === 2;
          var c = sx.score + Math.abs(mean - R.center) * 0.1 + s1.cost * 0.3 + (lowIsPair ? f.fourths * 1.5 : 0);
          out.push({ c: c, pr: pr, l1: s1.line, l2: ln, sx: sx });
        }
      });
    });
    out.sort(function (a, b) { return a.c - b.c; });
    /* a third voice, if one more overlap fits both */
    if (count > 2) {
      var tri = [];
      out.slice(0, 24).forEach(function (x) {
        all.slice(0, 24).forEach(function (sy) {
          voicesFree.forEach(function (v) {
            if (x.pr.indexOf(v) >= 0) return;
            var R = self.V[v];
            for (var oc = -2; oc <= 2; oc++) {
              var ln = x.l2.map(function (n, i) { return { t: n.t + sy.delay, d: n.d, s: n.s + sy.iv + 7 * oc, a: 0 }; });
              var off = T.mod(ln[0].s - st.rel[0].n - home.letter, 7);
              ln.forEach(function (n, i) { n.a = off === 0 ? x.l1[i].a : home.sig[T.mod(n.s, 7)] + colour(st, i, n.s, home); });
              if (!lineSings(ln) || !S.faithful(st, 'subject', ln)) continue;
              var ms = ln.map(function (n) { return T.midi(n.s, n.a); });
              if (Math.max.apply(null, ms) > R.hi || Math.min.apply(null, ms) < R.lo) continue;
              var f1 = linesFit(x.l2.map(cp), ln.map(cp)); if (!f1.ok) continue;
              var tot = x.sx.delay + sy.delay;
              if (tot < st.end) { var f2 = linesFit(x.l1.map(cp), ln.map(cp)); if (!f2.ok && f2.why) continue; }
              tri.push({ c: x.c + sy.score + (sy.delay === x.sx.delay ? 0 : 1), pr: x.pr.concat([v]), l1: x.l1, l2: x.l2, l3: ln, sx: x.sx, sy: sy });
            }
          });
        });
      });
      tri.sort(function (a, b) { return a.c - b.c; });
      return tri;
    }
    return out;
  };
  function cp(n) { return { t: n.t, d: n.d, s: n.s, a: n.a }; }

  Machine.prototype.strettoSpec = function (x, o) {
    var st = this.st, self = this, lines = {}, ents = [], carry = {};
    var all = [x.l1, x.l2]; if (x.l3) all.push(x.l3);
    var lastStart = x.sx.delay + (x.sy ? x.sy.delay : 0);
    var total = lastStart + st.span; total = Math.ceil(total / 4) * 4;
    /* finish on a strong beat */
    while ((this.beat * 4 + total) % (st.bar === 16 ? 8 : 12)) total += 4;
    all.forEach(function (ln, i) {
      var v = x.pr[i], tagd = shiftLine(ln, 0, 'subject'), sp = splitLine(tagd, total);
      lines[v] = sp.inn;
      if (sp.over.length) carry[v] = { d: sp.over[0].d, s: sp.over[0].s, a: sp.over[0].a, tag: 'subject' };
      ents.push({ voice: v, form: 'subject', at: ln === x.l1 ? 0 : i === 1 ? x.sx.delay : lastStart, key: self.home, line: ln.map(function (n) { return { t: n.t - (i === 0 ? 0 : i === 1 ? x.sx.delay : lastStart), d: n.d, s: n.s, a: n.a }; }), label: 'stretto' });
    });
    var key = this.home;
    return {
      beats: total / 4, lines: lines, carry: carry, key: key, entries: ents, bias: x.c * 0.08 + ((o && o.bias) || 0), meta: { delay: x.sx.delay, count: all.length, iv: x.sx.iv },
      modes: (o && o.modes) || function (v, b) {
        var i = x.pr.indexOf(v);
        if (i < 0) return 'free';
        var start = i === 0 ? 0 : i === 1 ? x.sx.delay : lastStart;
        return b * 4 < start ? (start >= 8 && b < (self.carry[v] ? 2 : 1) ? 'exit' : 'rest') : 'free';
      }
    };
  };

  /* ---- 5. close ---- */
  Machine.prototype.cadence = function (o) {
    var self = this, st = this.st, bb = st.beats, home = this.home, min = home.mode === 'min', vs = [];
    var pos = this.beat % bb;                         // where in the bar we stand
    var toBar = pos === 0 ? 0 : bb - pos;
    var fin = min ? 'I' : 'I';
    [bb, bb * 2].forEach(function (body, bi) {
      var lead = toBar + body;
      if (lead < 3) lead += bb;
      var beats = lead + bb;
      vs.push({
        beats: beats, lines: {}, key: home, meta: { body: body }, bias: bi * 0.35, entries: [],
        chords: function (b) {
          if (b >= lead) return [{ name: fin, cost: 0 }];
          var left = lead - b;
          if (left === 1) return [{ name: 'V7', cost: 0 }, { name: 'V', cost: 0.3 }];
          if (left === 2) return min ? [{ name: 'V', cost: 0 }, { name: 'i', cost: 0 }, { name: 'V7', cost: 0.6 }] : [{ name: 'V', cost: 0 }, { name: 'I', cost: 0 }, { name: 'V7', cost: 0.6 }];
          if (left <= 4 && left >= 3) return min ? [{ name: 'iv', cost: 0 }, { name: 'iio7', cost: 0 }, { name: 'iio', cost: 0.2 }, { name: 'VI', cost: 0.5 }, { name: 'i', cost: 0.8 }, { name: 'iv7', cost: 0.4 }, { name: 'V7/V', cost: 1.5 }] : [{ name: 'IV', cost: 0 }, { name: 'ii7', cost: 0 }, { name: 'ii', cost: 0 }, { name: 'vi', cost: 0.5 }, { name: 'I', cost: 0.8 }, { name: 'V7/V', cost: 1 }];
          return null;
        },
        bassRoot: function (b) { return b === lead ? 60 : 0; },
        bassLetter: function (b) { return b === lead - 1 || b === lead - 2 ? (home.letter + 4) % 7 : undefined; },
        top: function (b) { return b === lead ? [0] : b === lead - 1 ? [1, 6] : null; },
        calm: function (b) { return b >= lead; },
        style: function (v, b) { return b === lead && (v === 0 || v === self.nv - 1) ? 'land' : b >= lead ? 'last' : null; },
        settle: function (b) { return b === lead + 1; },
        modes: function (v, b) { return b > lead + 1 || b > lead && (v === self.nv - 1 || v === 0) ? { mode: 'hold' } : 'free'; }
      });
    });
    return vs;
  };

  /* ---- a held low note, with the scrap climbing above it ---- */
  Machine.prototype.pedalNote = function () {
    var bass = this.V[this.nv - 1], s5 = this.home.letter + 4, a5 = this.home.sig[T.mod(s5, 7)];
    while (T.midi(s5, a5) < bass.lo + 2) s5 += 7;
    if (T.midi(s5, a5) > bass.hi - 5) s5 -= 7;
    return { s: s5, a: a5 };
  };
  Machine.prototype.pedal = function (o) {
    var self = this, home = this.home, bass = this.nv - 1, pd = this.pedalNote(), s5 = pd.s, a5 = pd.a;
    var ups = this.others([bass]);
    var eps = this.episode({ to: home, voices: o.voices || ups, patterns: ['rising', 'climb', 'thirds', 'fifths'], reps: [2, 2, 3], link: o.link === undefined ? undefined : o.link, keep: 6, turned: o.turned, enter: o.enter });
    eps.forEach(function (e) {
      var inner = e.modes;
      e.modes = function (v, b) {
        if (v === bass) return { mode: 'ped', cell: L.pedalCell(s5, a5, b === (self.carry[bass] ? 1 : 0)) };
        return inner(v, b);
      };
      e.pedal = { voice: bass, s: s5, a: a5 };
      e.meta.pedal = true;
      e.bias = (e.bias || 0) + 0.1;
    });
    return eps;
  };

  /* ---- the tune at half speed under itself ---- */
  Machine.prototype.slowVariants = function () {
    var self = this, st = this.st, home = this.home, out = [], bass = this.nv - 1;
    if (st.span > 48) return out;
    [bass, 0].forEach(function (sv) {
      var big = self.seat(sv, 'augmented', home); if (!big) return;
      var total = st.span * 2;
      self.others([sv]).forEach(function (v) {
        var R = self.V[v];
        for (var d = 0; d + st.span <= total; d += 4) for (var iv = 0; iv < 7; iv++) for (var o = 2; o < 7; o++) {
          var ln = S.place(st, 'subject', home, o).map(function (n, i) { var s = n.s + iv; return { t: n.t + d, d: n.d, s: s, a: iv ? home.sig[T.mod(s, 7)] + colour(st, i, s, home) : n.a }; });
          var ms = ln.map(function (n) { return T.midi(n.s, n.a); });
          if (Math.max.apply(null, ms) > R.hi || Math.min.apply(null, ms) < R.lo || !lineSings(ln) || !S.faithful(st, 'subject', ln)) continue;
          var f = linesFit(big.line.map(cp), ln.map(cp)); if (!f.ok) continue;
          out.push({ c: f.clashes * 0.4 + f.soft + f.fourths * (sv === bass ? 1 : 0.4) + (iv === 0 ? 0 : iv === 4 || iv === 3 ? 0.5 : 1.5) + (sv === bass ? 0 : 1.5), sv: sv, big: big.line, v: v, line: ln, d: d, iv: iv });
        }
      });
    });
    out.sort(function (a, b) { return a.c - b.c; });
    return out;
  };
  Machine.prototype.slowSpec = function (x) {
    var st = this.st, home = this.home, lines = {}, carry = {}, total = st.span * 2, self = this;
    var a = splitLine(shiftLine(x.big, 0, 'augmented'), total), b = splitLine(shiftLine(x.line, 0, 'subject'), total);
    lines[x.sv] = a.inn; lines[x.v] = b.inn;
    if (a.over.length) carry[x.sv] = { d: 4, s: a.over[0].s, a: a.over[0].a, tag: 'augmented' };
    if (b.over.length) carry[x.v] = { d: b.over[0].d, s: b.over[0].s, a: b.over[0].a, tag: 'subject' };
    return {
      beats: total / 4, lines: lines, carry: carry, key: home, bias: x.c * 0.06, meta: { slow: true },
      entries: [{ voice: x.sv, form: 'augmented', at: 0, key: home, line: x.big }, { voice: x.v, form: 'subject', at: x.d, key: home, line: x.line.map(function (n) { return { t: n.t - x.d, d: n.d, s: n.s, a: n.a }; }) }],
      modes: function (v, b) { return v === x.v && b * 4 < x.d && b * 4 >= x.d - 8 ? (b * 4 === x.d - 8 && b > 0 ? 'exit' : 'rest') : 'free'; }
    };
  };

  /* ---- the whole journey ---- */
  var TOURS = {
    min: [[[2, 'maj'], [3, 'min']], [[2, 'maj'], [4, 'min']], [[5, 'maj'], [3, 'min']], [[2, 'maj'], [5, 'maj']], [[4, 'min'], [2, 'maj']], [[6, 'maj'], [3, 'min']]],
    maj: [[[5, 'min'], [3, 'maj']], [[5, 'min'], [1, 'min']], [[2, 'min'], [3, 'maj']], [[1, 'min'], [5, 'min']], [[4, 'maj'], [5, 'min']], [[5, 'min'], [2, 'min']]]
  };

  /* try a part of the piece up to a few times, each time with other ideas */
  Machine.prototype.retry = function* (times, part) {
    var mark = this.save();
    for (var i = 0; i < times; i++) {
      if (i) this.load(mark);
      if (yield* part.call(this, i)) return true;
      this.log.push('part retried');
    }
    return false;
  };

  Machine.prototype.piece = function* () {
    var self = this, home = this.home, n = this.nv, rng = this.rng, all = this.others([]);
    if (!(yield* this.retry(3, this.exposition))) return false;

    this.warm(0.35);
    /* only keys in which the tune is still itself */
    var fair = function (t) { return t.every(function (x) { var k = self.keyAt(x[0], x[1]); return S.faithful(self.st, 'subject', S.place(self.st, 'subject', k, 4)); }); };
    var tours = TOURS[home.mode].filter(fair);
    var tour = tours.length ? rng.pick(tours) : [[3, home.mode], [4, home.mode]];
    if (!this.long) tour = [rng.pick(tour)];
    this.lastEntry = this.order[n - 1];
    var used = this.used = {};
    used[this.lastEntry] = 1;
    /* does the tune stand on its head? */
    this.turnable = this.turns();
    var turnAt = this.turnable ? (this.long ? 1 : 0) : -1;

    for (var i = 0; i < tour.length; i++) {
      var before = this.save();
      var ok = yield* this.retry(this.turn ? 2 : 3, function* (tryNo) { return yield* self.away(tour[i], i === turnAt && tryNo < 2, all); });
      /* a very awkward tune may have to stay at home for this stop */
      if (!ok) { if (!this.turn) return false; this.load(before); }
    }

    /* home again */
    this.warm(0.65);
    var st2 = this.strettoVariants(all, 2, {}), st3 = this.strettoVariants(all, 3, {});
    this.strettoFound = { two: st2.length, three: st3.length };
    var picks = st3.slice(0, 5).map(function (x) { x.c -= 3; return x; }).concat(st2.slice(0, 6));
    this.strettoPool = st3.slice(0, 20).concat(st2.slice(0, 20));
    if (!(yield* this.retry(3, function* (tryNo) { return yield* self.pileUp(tryNo ? rng.shuffle(picks) : picks, all); }))) return false;

    /* the last climb */
    this.warm(1);
    return yield* this.retry(4, this.finale);
  };

  /* an episode that travels to another key, and the tune in that key */
  Machine.prototype.away = function* (stop, turned, all) {
    var self = this, n = this.nv, rng = this.rng, last = this.lastEntry, used = this.used, st = this.st;
    var key = this.keyAt(stop[0], stop[1]);
    var pool = all.filter(function (v) { return v !== last; });
    var fresh = pool.filter(function (v) { return !used[v]; });
    var voice = rng.pick(fresh.length ? fresh : pool);
    var playing = n === 4 ? all.filter(function (v) { return v !== voice; }) : all;
    var ok = yield* this.stretch('episode', this.episode({ to: key, voices: playing, enter: voice, reps: st.beats === 3 ? [2] : [2, 2, 3], turned: turned }));
    if (!ok) ok = yield* this.stretch('episode', this.episode({ to: key, voices: playing, enter: voice, reps: [2], turned: turned, keep: 8 }));
    if (!ok) ok = yield* this.stretch('episode', this.bridge(key, voice, 4));
    if (!ok) return false;
    var mark = this.save();
    if (turned) {
      ok = yield* this.middle('inverted', key, voice);
      if (ok && ok.score > 5) { this.load(mark); ok = null; }
      if (!ok) this.turnable = false;
    } else ok = null;
    if (!ok) ok = yield* this.middle('subject', key, voice);
    for (var w = 0; w < pool.length && !ok; w++) if (pool[w] !== voice) { ok = yield* this.middle('subject', key, pool[w]); if (ok) voice = pool[w]; }
    if (!ok) return false;
    this.lastEntry = voice; used[voice] = 1;
    return true;
  };

  /* back home: the tune over itself if it can, otherwise once more in full */
  Machine.prototype.pileUp = function* (picks, all) {
    var self = this, n = this.nv, rng = this.rng, last = this.lastEntry, st = this.st, home = this.home;
    var starter = picks.length ? picks[0].pr[0] : rng.pick(all.filter(function (v) { return v !== last; }));
    var ok = yield* this.stretch('episode', this.episode({ to: home, voices: n === 4 ? all.filter(function (v) { return v !== starter; }) : all, enter: starter, reps: st.beats === 3 ? [2] : [2, 3] }));
    if (!ok) ok = yield* this.stretch('episode', this.bridge(home, starter, 4));
    if (!ok) return false;
    var did = null;
    if (picks.length) {
      var ready = picks.filter(function (x) { return x.pr[0] === starter; }), more = this.strettoPool.filter(function (x) { return x.pr[0] === starter && ready.indexOf(x) < 0; });
      did = yield* this.stretch('stretto', ready.concat(more).slice(0, 6).map(function (x) { return self.strettoSpec(x); }));
      if (did) { this.lastEntry = did.o.entries[did.o.entries.length - 1].voice; this.closest = did.o.meta.delay; }
    }
    this.didStretto = !!did;
    if (did) return true;
    ok = yield* this.middle('subject', home, starter);
    this.lastEntry = starter;
    return !!ok;
  };

  Machine.prototype.finale = function* (tryNo) {
    var self = this, n = this.nv, home = this.home, w, st = this.st;
    var topV = this.lastEntry === 0 ? 1 : 0;
    if (tryNo > 1) topV = 1 - topV;
    /* sometimes the held note carries a second, closer pile-up */
    var ok = null, tight = [];
    if (this.long && tryNo < 2 && this.rng.next() < 0.5) {
      var bass = n - 1, before = this.closest || 99, ups = this.others([bass]);
      tight = this.strettoVariants(ups, 2, { pedal: true }).filter(function (x) { return x.sx.delay < before && x.sx.delay <= st.span / 2; }).slice(0, 5).map(function (x) {
        var e = self.strettoSpec(x), inner = e.modes, pd = self.pedalNote();
        e.modes = function (v, b) { return v === bass ? { mode: 'ped', cell: L.pedalCell(pd.s, pd.a, b === (self.carry[bass] ? 1 : 0)) } : inner(v, b); };
        e.meta.pedal = true;
        return e;
      });
      if (tight.length) ok = yield* this.stretch('stretto', tight);
      if (ok && ok.score > 5) ok = null;
    }
    this.didTight = !!ok;
    /* a tune just ending in the lowest voice needs a moment before that voice can stand still */
    if (!ok && this.carry[n - 1]) yield* this.stretch('episode', this.bridge(home, -1, st.beats === 3 ? 3 : 2));
    if (!ok) ok = yield* this.stretch('pedal', this.pedal({ enter: topV }));
    if (!ok) { ok = yield* this.stretch('episode', this.bridge(home, topV, 4)); if (!ok) return false; }
    var slow = this.slowVariants(), did = null;
    this.slowFound = slow.length;
    if (slow.length && this.long && tryNo < 2) did = yield* this.stretch('slow', slow.slice(0, 5).map(function (x) { return self.slowSpec(x); }));
    this.didSlow = !!did;
    if (!did) {
      ok = yield* this.middle('subject', home, topV, { full: true });
      for (w = 0; w < n && !ok; w++) ok = yield* this.middle('subject', home, w, { full: true });
      if (!ok) return false;
    }
    return !!(yield* this.stretch('close', this.cadence({}), { width: 16, scout: true }));
  };

  /* plain free writing towards a key, when no sequence can be made to work */
  Machine.prototype.bridge = function (key, voice, beats) {
    return [0, 2].map(function (more) {
      return { beats: beats + more, lines: {}, key: key, entries: [], meta: { bridge: true }, chords: function (b) { return b === beats + more - 1 ? DOMS[key.mode] : null; },
        modes: function (v, b) { return v === voice ? (b === 0 ? 'exit' : 'rest') : 'free'; } };
    });
  };
  Machine.prototype.turns = function () {
    var ln = S.place(this.st, 'inverted', this.home, 4);
    if (!lineSings(ln) || !S.faithful(this.st, 'inverted', ln)) return false;
    var rel = this.st.rel, up = 0, dn = 0;
    /* a mirror image nobody could tell from the tune is no surprise */
    for (var i = 1; i < rel.length; i++) { if (rel[i].n > rel[i - 1].n) up++; if (rel[i].n < rel[i - 1].n) dn++; }
    return up + dn >= 3;
  };
  Machine.prototype.save = function () { return { states: this.states, beat: this.beat, carry: this.carry, ns: this.sections.length, ne: this.entries.length, last: this.lastEntry }; };
  Machine.prototype.load = function (m) { this.states = m.states; this.beat = m.beat; this.carry = m.carry; this.sections.length = m.ns; this.entries.length = m.ne; this.lastEntry = m.last; };

  Machine.prototype.setup = function () {
    this.settleKey();
    this.pulse = this.st.pulse;
    this.warm(0);
    this.st.axis = 4;
    this.loom = new L.Loom({ voices: this.V, seed: this.seed * 131 + 7 + (this.turn || 0) * 977, pulse: this.pulse, width: this.nv === 4 ? 16 : 20 });
    this.states = this.loom.start();
    this.beat = 0; this.carry = {}; this.cs = null;
  };

  function* composeSteps(raw, opts) {
    var m, ok = false, spent = 0;
    /* some tunes cannot be made to work; do not keep anyone waiting for ever */
    for (var turn = 0; turn < 4 && !ok && spent < 900; turn++) {
      m = new Machine(raw, opts || {});
      m.rng = new Rng(m.seed * 7919 + m.nv * 31 + 17 + turn * 104729);
      m.turn = turn;
      m.setup();
      ok = yield* m.piece();
      spent += m.steps || 0;
    }
    return finish(m, !!ok);
  }
  function finish(m, ok) {
    var s = m.states[0], cells = [];
    while (s && s.beat >= 0) { cells.unshift(s); s = s.par; }
    var voices = m.V.map(function (v, i) { return { name: v.name, lo: v.min, hi: v.max, notes: joinCells(cells.map(function (c) { return c.cells[i]; })) }; });
    var chords = cells.map(function (c) { return { beat: c.beat, name: c.ch.name, key: c.ch.key }; });
    return { ok: ok, voices: voices, chords: chords, sections: m.sections, entries: m.entries, ticks: m.beat * 4, bar: m.st.bar, home: m.home, study: m.st, cost: m.states[0].c, log: m.log, work: m.loom.work, didStretto: m.didStretto, didSlow: m.didSlow, didTight: m.didTight, turn: m.turn, turnable: m.turnable, companion: m.cs, moved: m.moved, seed: m.seed };
  }
  function compose(raw, opts) {
    var g = composeSteps(raw, opts), r;
    do { r = g.next(); } while (!r.done);
    return r.value;
  }

  /* what is settled so far, for a picture of the piece being written */
  function peek(m) { return m.beat ? finish(m, false) : null; }

  var C = { peek: peek, compose: compose, composeSteps: composeSteps, linesFit: linesFit, findStrettos: findStrettos, Machine: Machine, RANGES: RANGES };
  root.FugueComposer = C;
  if (typeof module !== 'undefined') module.exports = C;
})(typeof self !== 'undefined' ? self : globalThis);
