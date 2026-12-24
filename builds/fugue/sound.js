/* Fugue machine: the pipes and strings. All sound is made here, from nothing.
 *
 * Bench(ctx) builds the instrument inside any audio context, live or offline.
 * bench.note(...) starts one note. Timing and expression live in perform(),
 * which turns a score into a plain list of timed notes.
 */
(function (root) {
  'use strict';

  function mulberry(s) { return function () { s |= 0; s = s + 0x6D2B79F5 | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  /* harmonic recipes for four kinds of pipe */
  var PIPES = {
    principal: [1, 0.62, 0.42, 0.24, 0.17, 0.10, 0.075, 0.05, 0.03, 0.022, 0.015, 0.01],
    flute: [1, 0.05, 0.20, 0.02, 0.055, 0.01, 0.015],
    open: [1, 0.28, 0.09, 0.04, 0.02],
    reed: [0.62, 0.55, 0.85, 0.50, 0.62, 0.34, 0.36, 0.20, 0.18, 0.10, 0.09, 0.05, 0.04, 0.03]
  };
  /* a stop: which pipes speak for one key. [pipe, speaking length as a multiple of pitch, loudness, cents] */
  var STOPS = {
    bright: [['principal', 1, 0.60, 0], ['principal', 2, 0.26, 2.2], ['open', 4, 0.10, -1.8]],
    soft: [['flute', 1, 0.86, 0], ['open', 2, 0.13, 2.6]],
    reed: [['reed', 1, 0.34, 0], ['flute', 1, 0.34, 1.6]],
    plain: [['principal', 1, 0.70, 0], ['open', 2, 0.14, 1.9]],
    ground: [['principal', 1, 0.60, 0], ['open', 0.5, 0.30, 1.2], ['principal', 2, 0.42, -2], ['open', 4, 0.12, 1.5]],
    softground: [['flute', 1, 0.80, 0], ['open', 0.5, 0.14, 1.2], ['open', 2, 0.62, -2]]
  };
  var SOUNDS = {
    bright: { name: 'Bright pipes', stops: ['bright', 'bright', 'bright', 'bright'], bass: 'ground', wet: 0.30 },
    soft: { name: 'Soft pipes', stops: ['soft', 'soft', 'softground', 'softground'], bass: 'softground', wet: 0.34 },
    mixed: { name: 'One of each', stops: ['soft', 'reed', 'plain', 'plain'], bass: 'ground', wet: 0.30 },
    strings: { name: 'Plucked strings', wet: 0.17 }
  };

  function Bench(ctx, opts) {
    opts = opts || {};
    this.ctx = ctx;
    this.n = opts.voices || 4;
    this.sound = opts.sound || 'bright';
    this.waves = {}; this.strings = {};
    var rnd = mulberry(90210), i, sr = ctx.sampleRate;

    /* master: a little headroom, and a safety catch that ordinary playing never reaches */
    this.master = ctx.createGain(); this.master.gain.value = opts.volume === undefined ? 0.8 : opts.volume;
    this.catcher = ctx.createDynamicsCompressor();
    this.catcher.threshold.value = -3; this.catcher.knee.value = 3; this.catcher.ratio.value = 12; this.catcher.attack.value = 0.003; this.catcher.release.value = 0.2;
    this.master.connect(this.catcher); this.catcher.connect(ctx.destination);
    this.dry = ctx.createGain(); this.dry.connect(this.master);
    this.send = ctx.createGain(); this.send.gain.value = SOUNDS[this.sound].wet;
    this.room = ctx.createConvolver(); this.room.normalize = false; this.room.buffer = roomBuffer(ctx);
    this.send.connect(this.room); this.room.connect(this.master);

    /* voices, left to right */
    this.strips = [];
    for (i = 0; i < 4; i++) {
      var g = ctx.createGain(), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
      if (pan.pan) pan.pan.value = this.place(i);
      g.connect(pan); pan.connect(this.dry); pan.connect(this.send);
      this.strips.push({ gain: g, pan: pan });
    }
    /* an extra strip in the middle for the player's own keys */
    var kg = ctx.createGain(); kg.connect(this.dry); kg.connect(this.send);
    this.strips.push({ gain: kg });

    /* noise for the chiff, the puff of air before a pipe speaks */
    var nb = ctx.createBuffer(1, Math.floor(sr * 0.5), sr), nd = nb.getChannelData(0);
    for (i = 0; i < nd.length; i++) nd[i] = rnd() * 2 - 1;
    this.air = nb;

    /* the wind: slow, slight, never regular */
    var wb = ctx.createBuffer(1, Math.floor(sr / 10) * 97, sr), wd = wb.getChannelData(0), a = 0, b = 0;
    var L = wd.length;
    for (i = 0; i < L; i++) {
      var ph = 2 * Math.PI * i / L;
      a = Math.sin(ph * 5) * 0.4 + Math.sin(ph * 13 + 1) * 0.3 + Math.sin(ph * 31 + 2) * 0.22 + Math.sin(ph * 47 + 0.5) * 0.12;
      wd[i] = a;
    }
    this.wind = ctx.createBufferSource(); this.wind.buffer = wb; this.wind.loop = true;
    this.windCents = ctx.createGain(); this.windCents.gain.value = 2.6;
    this.wind.connect(this.windCents); this.wind.start();
    this.live = new Set();
  }
  Bench.prototype.place = function (v) { return this.n === 3 ? [-0.55, 0.05, 0.5, 0][v] : [-0.6, -0.2, 0.22, 0.55][v]; };
  Bench.prototype.setVoices = function (n) {
    this.n = n;
    for (var i = 0; i < 4; i++) if (this.strips[i].pan.pan) this.strips[i].pan.pan.value = this.place(i);
  };
  Bench.prototype.setSound = function (s) { this.sound = s; this.send.gain.setTargetAtTime(SOUNDS[s].wet, this.ctx.currentTime, 0.05); };
  Bench.prototype.level = function (v, x) { this.strips[v].gain.gain.setTargetAtTime(x, this.ctx.currentTime, 0.02); };

  Bench.prototype.wave = function (kind) {
    if (this.waves[kind]) return this.waves[kind];
    var h = PIPES[kind], re = new Float32Array(h.length + 1), im = new Float32Array(h.length + 1);
    for (var i = 0; i < h.length; i++) im[i + 1] = h[i];
    return (this.waves[kind] = this.ctx.createPeriodicWave(re, im, { disableNormalization: true }));
  };

  /* low notes need more, high notes less, to seem equally loud */
  function balance(m) { return Math.pow(2, (60 - m) / 34); }

  /* o: {voice, m, when, dur, level, bass, soft: no chiff} */
  Bench.prototype.note = function (o) {
    return this.sound === 'strings' ? this.pluck(o) : this.pipe(o);
  };

  Bench.prototype.pipe = function (o) {
    var ctx = this.ctx, S = SOUNDS[this.sound], stop = STOPS[o.bass ? S.bass : S.stops[Math.min(o.voice, 3)]] || STOPS.bright;
    var f = hz(o.m), out = ctx.createGain(), nodes = [], self = this;
    var peak = 0.115 * o.level * balance(o.m) * (this.sound === 'soft' ? 1.25 : 1.12);
    var low = Math.max(0, Math.min(1, (74 - o.m) / 38));
    var att = 0.016 + 0.045 * low, rel = 0.05 + 0.05 * low;
    var t0 = o.when, t1 = Math.max(t0 + att + 0.02, o.when + o.dur);
    out.gain.value = 0;
    out.gain.setValueAtTime(0, t0);
    out.gain.linearRampToValueAtTime(peak * 0.86, t0 + att);
    out.gain.linearRampToValueAtTime(peak, t0 + att + 0.09);
    if (t1 < t0 + att + 0.09) t1 = t0 + att + 0.09;
    out.gain.setValueAtTime(peak, t1);
    out.gain.linearRampToValueAtTime(0, t1 + rel);
    stop.forEach(function (r, i) {
      var fr = f * r[1]; if (fr > 7000) return;
      var osc = ctx.createOscillator(), g = ctx.createGain();
      osc.setPeriodicWave(self.wave(r[0]));
      osc.frequency.value = fr;
      /* no two pipes agree perfectly */
      osc.detune.value = r[3] + (((o.m * 37 + i * 53) % 17) / 17 - 0.5) * 2.4;
      self.windCents.connect(osc.detune);
      /* the shrillest pipes are voiced down as they rise */
      g.gain.value = r[2] * (fr > 1400 ? Math.pow(1400 / fr, 0.55) : 1);
      osc.connect(g); g.connect(out);
      osc.start(t0); osc.stop(t1 + rel + 0.02);
      nodes.push(osc);
    });
    if (!o.soft) {
      var n = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), ng = ctx.createGain();
      n.buffer = this.air; bp.type = 'bandpass'; bp.frequency.value = Math.min(6000, f * 3); bp.Q.value = 2.2;
      var cl = peak * (this.sound === 'soft' ? 0.55 : 0.42), len = 0.035 + 0.03 * low;
      ng.gain.value = 0; ng.gain.setValueAtTime(0, t0); ng.gain.linearRampToValueAtTime(cl, t0 + 0.006); ng.gain.linearRampToValueAtTime(0, t0 + len);
      n.connect(bp); bp.connect(ng); ng.connect(this.strips[o.voice].gain);
      n.start(t0, ((o.m * 7919) % 97) / 97 * 0.4); n.stop(t0 + len + 0.01);
      nodes.push(n);
    }
    out.connect(this.strips[o.voice].gain);
    return this.track(nodes, out, t1 + rel, peak);
  };

  Bench.prototype.pluck = function (o) {
    var ctx = this.ctx, src = ctx.createBufferSource(), out = ctx.createGain();
    src.buffer = this.string(o.m);
    var peak = 0.46 * o.level * balance(o.m), t1 = o.when + o.dur, rel = 0.075;
    out.gain.setValueAtTime(peak, o.when);
    out.gain.setValueAtTime(peak, t1);
    out.gain.linearRampToValueAtTime(0, t1 + rel);
    src.connect(out); out.connect(this.strips[o.voice].gain);
    src.start(o.when); src.stop(t1 + rel + 0.02);
    return this.track([src], out, t1 + rel, peak);
  };

  Bench.prototype.track = function (nodes, out, end, peak) {
    var self = this, h = { nodes: nodes, out: out, end: end, stop: null };
    h.stop = function (at) {
      var t = Math.max(at || 0, self.ctx.currentTime);
      try {
        if (out.gain.cancelAndHoldAtTime) out.gain.cancelAndHoldAtTime(t); else out.gain.cancelScheduledValues(t);
        out.gain.setTargetAtTime(0, t, 0.018);
        nodes.forEach(function (n) { n.stop(t + 0.14); });
      } catch (e) { /* already finished */ }
    };
    var left = nodes.length;
    nodes.forEach(function (n) { n.onended = function () { if (--left === 0) { self.live.delete(h); out.disconnect(); if (self.windCents) nodes.forEach(function (x) { if (x.detune && x.frequency) try { self.windCents.disconnect(x.detune); } catch (e) { /* gone */ } }); } }; });
    this.live.add(h);
    return h;
  };
  Bench.prototype.hush = function () { this.live.forEach(function (h) { h.stop(); }); };

  /* one plucked string, worked out partial by partial: exact pitch, and each
     partial dies away at its own speed, high ones first */
  Bench.prototype.string = function (m) {
    if (this.strings[m]) return this.strings[m];
    var sr = this.ctx.sampleRate, f = hz(m), secs = m < 50 ? 3.4 : m < 65 ? 2.8 : 2.0, N = Math.floor(sr * secs);
    var buf = this.ctx.createBuffer(1, N, sr), d = buf.getChannelData(0), rnd = mulberry(m * 101 + 5);
    var choirs = [[1, 1, 0], [1, 0.72, 1.1], [2, 0.30, -0.8]], i, k, c;
    for (c = 0; c < choirs.length; c++) {
      var f0 = f * choirs[c][0] * Math.pow(2, choirs[c][2] / 1200), pos = c === 1 ? 1 / 7.3 : 1 / 10.5;
      var K = Math.min(c === 2 ? 14 : 34, Math.floor(9500 / f0)), t60 = (m < 50 ? 5.2 : 5.2 - (m - 50) * 0.085);
      for (k = 1; k <= K; k++) {
        var fk = f0 * k * Math.sqrt(1 + 0.000018 * k * k);
        var amp = choirs[c][1] * Math.abs(Math.sin(Math.PI * k * pos)) / Math.pow(k, 0.62) * Math.exp(-fk / 5200);
        if (amp < 0.0015) continue;
        var tau = Math.max(0.05, t60 / 6.9 / (1 + 0.09 * k + fk * fk / 2.6e7));
        /* a turning vector is cheaper than a sine per sample */
        var w = 2 * Math.PI * fk / sr, cr = Math.cos(w), ci = Math.sin(w), dec = Math.exp(-1 / (tau * sr));
        cr *= dec; ci *= dec;
        var x = amp, y = 0, ph = rnd() * 0.5;
        x = amp * Math.cos(ph); y = amp * Math.sin(ph);
        var stopAt = Math.min(N, Math.floor(tau * sr * 8));
        for (i = 0; i < stopAt; i++) { d[i] += y; var nx = x * cr - y * ci; y = x * ci + y * cr; x = nx; }
      }
    }
    /* the quill leaving the string */
    var q = 0, qn = Math.floor(sr * 0.006);
    for (i = 0; i < qn; i++) { q = q * 0.55 + (rnd() * 2 - 1) * 0.45; d[i] += q * 0.35 * (1 - i / qn); }
    var fin = Math.floor(sr * 0.0012), out = Math.floor(sr * 0.05);
    for (i = 0; i < fin; i++) d[i] *= i / fin;
    for (i = 0; i < out; i++) d[N - 1 - i] *= i / out;
    /* same strength for every string, judged over its first quarter second */
    var e = 0, en = Math.floor(sr * 0.25);
    for (i = 0; i < en; i++) e += d[i] * d[i];
    var g = 0.16 / Math.sqrt(e / en);
    for (i = 0; i < N; i++) d[i] *= g;
    return (this.strings[m] = buf);
  };

  /* a stone room of middling size, made of fading noise that loses its brightness */
  function roomBuffer(ctx) {
    var sr = ctx.sampleRate, secs = 2.3, N = Math.floor(sr * secs), buf = ctx.createBuffer(2, N, sr);
    for (var c = 0; c < 2; c++) {
      var d = buf.getChannelData(c), rnd = mulberry(4242 + c * 77), lp = 0, lp2 = 0, i, e = 0;
      for (i = 0; i < N; i++) {
        var t = i / sr, k = 0.62 * Math.exp(-t * 1.5) + 0.06;
        lp += (rnd() * 2 - 1 - lp) * k; lp2 += (lp - lp2) * 0.02;
        d[i] = (lp - lp2) * Math.exp(-t * 2.9) * Math.min(1, Math.max(0, (t - 0.012) / 0.03));
      }
      [[0.013, 0.5], [0.021, -0.42], [0.031, 0.36], [0.043, 0.30], [0.057, -0.24]].forEach(function (r) { d[Math.floor((r[0] + c * 0.0031) * sr)] += r[1] * 0.35; });
      for (i = 0; i < N; i++) e += d[i] * d[i];
      var g = 1 / Math.sqrt(e);
      var tail = Math.floor(sr * 0.1);
      for (i = 0; i < N; i++) d[i] *= g * (i > N - tail ? (N - i) / tail : 1);
    }
    return buf;
  }

  /* ---- from score to performance ----
   * Returns {notes: [{t, dur, voice, m, tune, tick, d}], time(tick), tick(sec), length}
   * in seconds at the piece's own tempo. The last bars broaden, the last chord waits.
   */
  function perform(score, bpm) {
    var T = score.ticks, bar = score.bar, per = 60 / bpm / 4, i;
    var at = new Float64Array(T + 1), slowFrom = T - bar * 2, lastChord = T - bar;
    for (i = 0; i < T; i++) {
      var s = 1;
      if (i >= slowFrom && i < lastChord) { var x = (i - slowFrom) / (lastChord - slowFrom); s = 1 + 0.55 * x * x; }
      if (i >= lastChord) s = 1.15;
      at[i + 1] = at[i] + per * s;
    }
    var out = [];
    score.voices.forEach(function (v, vi) {
      v.notes.forEach(function (n, k) {
        var nx = v.notes[k + 1], t0 = at[n.t], t1 = at[Math.min(T, n.t + n.d)], len = t1 - t0, gap;
        if (!nx || nx.t > n.t + n.d) gap = nx ? Math.min(0.12, len * 0.18) : 0;      // before a rest: let go cleanly
        else if (nx.m === n.m) gap = Math.min(0.11, len * 0.35);                      // the same key again
        else if (Math.abs(nx.s - n.s) >= 3) gap = Math.min(0.07, len * 0.16);         // before a leap
        else gap = Math.min(0.022, len * 0.07);
        out.push({ t: t0, dur: len - gap, voice: vi, m: n.m, tune: n.tag === 'subject' || n.tag === 'answer' || n.tag === 'inverted' || n.tag === 'augmented', bass: vi === score.voices.length - 1, tick: n.t, d: n.d });
      });
    });
    out.sort(function (a, b) { return a.t - b.t || a.voice - b.voice; });
    return {
      notes: out, length: at[T],
      time: function (tick) { var k = Math.max(0, Math.min(T, tick)), f = Math.floor(k); return f >= T ? at[T] : at[f] + (at[f + 1] - at[f]) * (k - f); },
      tick: function (sec) { if (sec <= 0) return 0; if (sec >= at[T]) return T; var lo = 0, hi = T; while (hi - lo > 1) { var mid = lo + hi >> 1; if (at[mid] <= sec) lo = mid; else hi = mid; } return lo + (sec - at[lo]) / (at[hi] - at[lo]); }
    };
  }

  /* ---- live playing ---- */
  function Player(bench) {
    this.bench = bench; this.ctx = bench.ctx;
    this.playing = false; this.pos = 0; this.anchor = 0; this.rate = 1; this.next = 0; this.perf = null; this.lift = 1.3; this.onend = null;
  }
  Player.prototype.load = function (perf) { this.stop(); this.perf = perf; this.pos = 0; this.next = 0; };
  Player.prototype.now = function () {
    if (!this.playing) return this.pos;
    var lat = this.ctx.outputLatency || this.ctx.baseLatency || 0;
    return Math.max(this.pos, Math.min(this.perf.length, this.pos + (this.ctx.currentTime - lat - this.anchor) * this.rate));
  };
  Player.prototype.play = function () {
    if (this.playing || !this.perf) return;
    if (this.pos >= this.perf.length - 0.05) this.pos = 0;
    this.playing = true;
    this.anchor = this.ctx.currentTime + 0.09;
    this.queue();
    var self = this;
    this.timer = setInterval(function () { self.pump(); }, 70);
    this.pump();
  };
  /* line up the notes from here on, joining long notes already sounding */
  Player.prototype.queue = function () {
    var ns = this.perf.notes, i = 0, p = this.pos;
    while (i < ns.length && ns[i].t < p - 1e-6) i++;
    this.next = i;
    for (var k = 0; k < i; k++) {
      var n = ns[k], left = n.t + n.dur - p;
      if (left > 0.12 && this.bench.sound !== 'strings') this.start(n, this.anchor, left / this.rate, true);
    }
  };
  Player.prototype.start = function (n, when, dur, soft) {
    this.bench.note({ voice: n.voice, m: n.m, when: when, dur: dur, level: n.tune ? this.lift : 1, bass: n.bass, soft: soft });
  };
  Player.prototype.pump = function () {
    if (!this.playing) return;
    var ns = this.perf.notes, ahead = typeof document !== 'undefined' && document.hidden ? 2.6 : 0.34, t = this.ctx.currentTime;
    while (this.next < ns.length) {
      var n = ns[this.next], when = this.anchor + (n.t - this.pos) / this.rate;
      if (when > t + ahead) break;
      if (when > t - 0.05) this.start(n, Math.max(when, t + 0.002), n.dur / this.rate, false);
      this.next++;
    }
    if (this.anchor + (this.perf.length - this.pos) / this.rate < t - 0.6) { this.stop(); this.pos = 0; if (this.onend) this.onend(); }
  };
  Player.prototype.halt = function () { clearInterval(this.timer); this.timer = 0; };
  Player.prototype.pause = function () {
    if (!this.playing) return;
    this.pos = this.now(); this.playing = false; this.halt(); this.bench.hush();
  };
  Player.prototype.stop = function () { this.playing = false; this.halt(); this.bench.hush(); };
  Player.prototype.seek = function (sec) {
    var was = this.playing;
    if (was) { this.halt(); this.playing = false; this.bench.hush(); }
    this.pos = Math.max(0, Math.min(this.perf ? this.perf.length : 0, sec));
    if (was) this.play();
  };
  /* a new speed takes hold with the next notes; those already lined up play out */
  Player.prototype.setRate = function (r) {
    if (this.playing) { var t = this.ctx.currentTime, p = this.pos + (t - this.anchor) * this.rate; this.pos = Math.max(0, p); this.anchor = t; if (p < 0) this.anchor = t - p / this.rate; }
    this.rate = r;
  };

  var A = { Bench: Bench, Player: Player, perform: perform, SOUNDS: SOUNDS, hz: hz };
  root.FugueSound = A;
  if (typeof module !== 'undefined') module.exports = A;
})(typeof self !== 'undefined' ? self : globalThis);
