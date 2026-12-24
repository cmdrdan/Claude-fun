/* Fugue machine: drawing. The organ front, the woven cloth of voices, the strip
 * that shows the whole piece, and the two-lane comparison of an entry with the tune.
 */
(function (root) {
  'use strict';

  /* colours: threads on a pale painted panel */
  var INK = '#22302c', PANEL = '#e9eee6', PANEL2 = '#dfe6dc', GILT = '#c79a3a';
  var VOICE = {
    3: ['#c23c22', '#8d6200', '#23489a'],
    4: ['#c23c22', '#8d6200', '#75367a', '#23489a']
  };
  var VLIGHT = {
    3: ['#e9a390', '#dcc07c', '#9db2de'],
    4: ['#e9a390', '#dcc07c', '#c9a0cb', '#9db2de']
  };
  var TAGS = { subject: 'Tune', answer: 'Answer', companion: 'Companion', inverted: 'Upside down', augmented: 'Half speed' };
  var FAT = { subject: 1, answer: 1, inverted: 1, augmented: 1 };
  var FONT = '"Grenze", "Iowan Old Style", Georgia, serif';

  function fit(cv, w, h) {
    var r = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
    var g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0);
    return g;
  }

  /* ---------- the cloth ---------- */
  function Cloth(cv, strip, calm) {
    this.calm = calm || function () { return false; };
    this.cv = cv; this.strip = strip; this.score = null; this.w = 0; this.h = 0; this.muted = [];
    this.stripBase = document.createElement('canvas');
  }
  Cloth.prototype.size = function () {
    var b = this.cv.getBoundingClientRect(), s = this.strip.getBoundingClientRect();
    this.w = b.width; this.h = b.height; this.sw = s.width; this.sh = s.height;
    /* how many sixteenths fit across */
    this.span = Math.max(56, Math.min(152, this.w / 9.4));
    this.lead = this.w < 520 ? 0.3 : 0.27;
    this.layout();
    this.drawBase();
  };
  Cloth.prototype.set = function (score) {
    this.score = score; this.runs = []; this.tags = [];
    if (!score) return;
    var lo = 99, hi = 0, self = this;
    score.voices.forEach(function (v) { v.notes.forEach(function (n) { lo = Math.min(lo, n.s); hi = Math.max(hi, n.s); }); });
    /* keep the scale steady while a piece is still being written */
    this.lo = Math.min(lo, score.partial ? 17 : 99) - 1.4; this.hi = Math.max(hi, score.partial ? 38 : 0) + 2.6;
    var pal = VOICE[score.voices.length], light = VLIGHT[score.voices.length];
    /* cut each voice into runs: joined notes of one kind */
    score.voices.forEach(function (v, vi) {
      var run = null;
      v.notes.forEach(function (n, k) {
        var kind = FAT[n.tag] ? n.tag : n.tag === 'companion' ? 'companion' : 'free';
        var p = v.notes[k - 1], joined = p && p.t + p.d === n.t;
        if (!run || !joined || run.kind !== kind) {
          run = { v: vi, kind: kind, notes: [], from: joined ? p : null, t0: n.t, t1: n.t };
          self.runs.push(run);
        }
        run.notes.push(n); run.t1 = n.t + n.d;
      });
    });
    var rank = { free: 0, companion: 1, subject: 2, answer: 2, inverted: 2, augmented: 2 };
    this.runs.sort(function (a, b) { return rank[a.kind] - rank[b.kind] || a.t0 - b.t0; });
    this.pal = pal; this.light = light;
    (score.entries || []).forEach(function (e) {
      var hiS = -1, hiT = 0; e.line.forEach(function (n) { if (e.start + n.t < e.start + 12 && n.s > hiS) { hiS = n.s; hiT = n.t; } });
      self.tags.push({ e: e, t: e.start + e.line[0].t, s: Math.max(e.line[0].s, 0), text: TAGS[e.form], v: e.voice, main: !!FAT[e.form], end: endOf(e) });
    });
    if (this.w) { this.layout(); this.drawBase(); }
  };
  function endOf(e) { var n = e.line[e.line.length - 1]; return e.start + n.t + n.d; }
  Cloth.prototype.y = function (s) { return this.top + (this.hi - s) / (this.hi - this.lo) * (this.h - this.top - this.bot); };
  Cloth.prototype.layout = function () {
    if (!this.score) return;
    this.top = 10; this.bot = 22;
    this.step = (this.h - this.top - this.bot) / (this.hi - this.lo);
    this.px = this.w / this.span;
    this.fat = Math.max(7, Math.min(17, this.step * 1.25));
    /* place the tags so that none covers another */
    var g = this.cv.getContext('2d'), self = this, put = [];
    g.save(); g.font = '600 15px ' + FONT;
    this.tags.slice().sort(function (a, b) { return (b.main - a.main) || a.t - b.t; }).forEach(function (q) {
      q.w = g.measureText(q.text).width + 18; q.h = 20;
      q.x = q.t * self.px - 3;
      /* above or below its own ribbon, wherever it hides least */
      var y0 = self.y(q.s), up = y0 - self.fat / 2 - 13, dn = y0 + self.fat / 2 + 13, best = null;
      [[up, 0], [dn, 0.6], [up - 14, 1], [dn + 14, 1.6], [up - 28, 2.2], [dn + 28, 2.8], [up - 44, 4], [dn + 44, 4.6]].forEach(function (c) {
        if (c[0] < 11 || c[0] > self.h - self.bot - 11) return;
        var cost = c[1];
        put.forEach(function (o) { if (q.x < o.x + o.w + 4 && o.x < q.x + q.w + 4 && Math.abs(o.cy - c[0]) < 22) cost += 30; });
        self.runs.forEach(function (r) {
          if (r.t0 * self.px > q.x + q.w || r.t1 * self.px < q.x) return;
          var W = r.kind === 'free' ? 0.5 : r.kind === 'companion' ? 1.5 : 2.5, half = r.kind === 'free' ? 11 : 10 + self.fat / 2;
          r.notes.forEach(function (n) { var l = Math.max(q.x, n.t * self.px), h = Math.min(q.x + q.w, (n.t + n.d) * self.px); if (h > l && Math.abs(self.y(n.s) - c[0]) < half) cost += W * (h - l) / q.w * 2; });
        });
        if (!best || cost < best[1]) best = [c[0], cost];
      });
      q.cy = best ? best[0] : up;
      put.push(q);
    });
    g.restore();
  };
  /* the cloth stands still at the start and the end, and in between moves under the marker */
  Cloth.prototype.view = function (at) {
    var a = at - this.span * this.lead;
    /* for those who asked for less motion the cloth turns like a page instead of gliding */
    if (this.score && !this.score.partial && this.calm()) a = Math.floor(at / this.span / 0.8) * this.span * 0.8 - 2.5;
    if (this.score && !this.score.partial) a = Math.min(a, this.score.ticks + 3 - this.span);
    a = Math.max(-2.5, a); return [a, a + this.span];
  };
  Cloth.prototype.xOf = function (tick, at) { return (tick - this.from) * this.px; };

  /* the middle line of a run, note to note, as a soft ladder */
  Cloth.prototype.trace = function (g, run, at) {
    var c = Math.min(this.px * 0.55, 7), i, ns = run.notes, n, y, x, py;
    if (run.from && run.kind === 'free') { py = this.y(run.from.s); x = this.xOf(run.t0, at); g.moveTo(x - c, py); y = this.y(ns[0].s); g.bezierCurveTo(x, py, x, y, x + c, y); }
    else g.moveTo(this.xOf(ns[0].t, at) + (run.kind === 'free' ? 0 : 1), this.y(ns[0].s));
    for (i = 0; i < ns.length; i++) {
      n = ns[i]; y = this.y(n.s);
      if (i) { x = this.xOf(n.t, at); py = this.y(ns[i - 1].s); if (py !== y) { g.lineTo(x - c, py); g.bezierCurveTo(x, py, x, y, x + c, y); } }
      g.lineTo(this.xOf(n.t + n.d, at) - (i === ns.length - 1 ? 1.5 : ns[i + 1].s === n.s ? 1.5 : c), y);
      /* the same key struck again: a nick in the ribbon */
      if (i < ns.length - 1 && ns[i + 1].s === n.s) g.moveTo(this.xOf(n.t + n.d, at) + 1, y);
    }
  };

  Cloth.prototype.draw = function (at, o) {
    var g = fit(this.cv, this.w, this.h), S = this.score, self = this, i;
    o = o || {};
    g.fillStyle = PANEL; g.fillRect(0, 0, this.w, this.h);
    if (!S) return;
    var vw = this.view(at), bar = S.bar, base = this.h - this.bot;
    this.from = vw[0];
    /* warp: one thin upright for every beat, firmer at the bar */
    var t0 = Math.max(0, Math.floor(vw[0] / 4) * 4);
    for (var t = t0; t <= Math.min(S.ticks, vw[1]); t += 4) {
      var x = Math.round(this.xOf(t, at)) + 0.5, isBar = t % bar === 0;
      g.strokeStyle = isBar ? '#b3c0b2' : '#d6dfd4'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, isBar ? this.h : base); g.stroke();
      if (isBar && t < S.ticks) { g.fillStyle = '#4c5d56'; g.font = '500 14px ' + FONT; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(String(t / bar + 1), x + 5, this.h - 6); }
    }
    g.strokeStyle = '#b3c0b2'; g.beginPath(); g.moveTo(0, base + 0.5); g.lineTo(this.w, base + 0.5); g.stroke();
    /* the selvedge before the start and after the end */
    g.fillStyle = 'rgba(47,93,86,.16)';
    var xs = this.xOf(0, at), xe = this.xOf(S.ticks, at);
    if (xs > 0) g.fillRect(0, 0, xs, this.h);
    if (xe < this.w && !S.partial) g.fillRect(xe, 0, this.w - xe, this.h);

    g.lineJoin = 'round';
    for (i = 0; i < this.runs.length; i++) {
      var r = this.runs[i];
      if (r.t1 < vw[0] - 2 || r.t0 > vw[1] + 2) continue;
      var quiet = this.muted[r.v];
      g.globalAlpha = quiet ? 0.22 : 1;
      this.paint(g, r, at, this.pal[r.v], this.light[r.v], o.pick && o.pick.voice === r.v && o.pick.start + o.pick.line[0].t === r.t0);
    }
    g.globalAlpha = 1;
    /* what is sounding right now */
    if (!S.partial) S.voices.forEach(function (v, vi) {
      var n = noteAt(v.notes, at); if (!n || self.muted[vi]) return;
      var x0 = Math.max(self.xOf(n.t, at), -4), xn = self.xOf(at, at), y = self.y(n.s), fat = FAT[n.tag] ? self.fat + 5 : n.tag === 'companion' ? self.fat * 0.62 + 5 : 9;
      g.strokeStyle = '#fffdf2'; g.lineWidth = fat; g.lineCap = 'round'; g.globalAlpha = 0.55;
      g.beginPath(); g.moveTo(x0 + 3, y); g.lineTo(xn, y); g.stroke();
      g.globalAlpha = 1; g.lineCap = 'butt';
      g.fillStyle = self.pal[vi]; g.beginPath(); g.arc(xn, y, fat / 2 + 1.5, 0, 7); g.fill();
      g.fillStyle = '#fffdf2'; g.beginPath(); g.arc(xn, y, Math.max(2.5, fat / 2 - 2.5), 0, 7); g.fill();
    });
    /* the beater: where we are */
    var bx = Math.round(this.xOf(S.partial ? S.ticks : at, at));
    g.fillStyle = INK; g.globalAlpha = 0.75; g.fillRect(bx - 0.5, 0, 1.5, base); g.globalAlpha = 1;
    g.beginPath(); g.moveTo(bx - 7, 0); g.lineTo(bx + 7.5, 0); g.lineTo(bx + 0.25, 9); g.closePath(); g.fill();
    /* tags */
    g.font = '600 15px ' + FONT; g.textBaseline = 'middle'; g.textAlign = 'left';
    var off = this.xOf(0, at);
    for (i = 0; i < this.tags.length; i++) {
      var q = this.tags[i], tx = q.x + off;
      if (tx > this.w || q.end * this.px + off < 0) continue;
      /* a tag stays in sight as long as its ribbon does */
      tx = Math.min(Math.max(tx, 4), Math.max(q.x + off, q.end * this.px + off - q.w - 6));
      g.globalAlpha = this.muted[q.v] ? 0.3 : 1;
      if (q.main) {
        g.fillStyle = this.pal[q.v]; plate(g, tx, q.cy - q.h / 2, q.w, q.h); g.fill();
        g.fillStyle = '#fffdf2'; g.fillText(q.text, tx + 8, q.cy + 1);
      } else {
        g.fillStyle = PANEL; plate(g, tx, q.cy - q.h / 2, q.w, q.h); g.fill();
        g.strokeStyle = this.pal[q.v]; g.lineWidth = 1.2; g.stroke();
        g.fillStyle = this.pal[q.v]; g.fillText(q.text, tx + 8, q.cy + 1);
      }
      q.sx = tx; g.globalAlpha = 1;
    }
  };
  /* a swallow-tailed slip */
  function plate(g, x, y, w, h) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w - 5, y + h / 2); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.closePath(); }
  function noteAt(ns, t) { var lo = 0, hi = ns.length - 1; while (lo <= hi) { var m = lo + hi >> 1, n = ns[m]; if (t < n.t) hi = m - 1; else if (t >= n.t + n.d) lo = m + 1; else return n; } return null; }

  Cloth.prototype.paint = function (g, r, at, dark, light, picked) {
    var fat = this.fat;
    if (r.kind === 'free') { g.strokeStyle = light; g.lineWidth = 4; g.beginPath(); this.trace(g, r, at); g.stroke(); return; }
    if (r.kind === 'companion') {
      /* a two-colour cord */
      var w = fat * 0.62;
      g.strokeStyle = dark; g.lineWidth = w; g.beginPath(); this.trace(g, r, at); g.stroke();
      g.strokeStyle = light; g.lineWidth = w - 2.4; g.stroke();
      g.strokeStyle = dark; g.setLineDash([4, 6]); g.lineDashOffset = 0; g.stroke(); g.setLineDash([]);
      return;
    }
    if (picked) { g.strokeStyle = GILT; g.lineWidth = fat + 8; g.beginPath(); this.trace(g, r, at); g.stroke(); }
    g.strokeStyle = dark; g.lineWidth = fat; g.beginPath(); this.trace(g, r, at); g.stroke();
    /* the stitch down the middle: long stitches for the slow tune, a double seam for the tune turned over */
    g.strokeStyle = '#f6dfa0';
    if (r.kind === 'inverted') { g.lineWidth = fat * 0.52; g.stroke(); g.strokeStyle = dark; g.lineWidth = fat * 0.24; g.stroke(); }
    else {
      var u = this.px * (r.kind === 'augmented' ? 2 : 1);
      g.lineWidth = Math.max(1.6, fat * 0.17); g.setLineDash([u * 0.6, u * 0.4]); g.lineDashOffset = -u * 0.2; g.stroke(); g.setLineDash([]);
    }
  };
  /* which entry is under a point, if any */
  Cloth.prototype.hit = function (x, y, at) {
    var best = null, bd = 16, self = this;
    this.tags.forEach(function (q) {
      if (!q.main) return;
      if (q.sx !== undefined && x >= q.sx - 6 && x <= q.sx + q.w + 6 && Math.abs(y - q.cy) <= 18) { if (bd > 1) { best = q.e; bd = 1; } }
      var t = self.tickAt(x);
      if (t < q.t - 0.5 || t > q.end + 0.5) return;
      var n = null; q.e.line.forEach(function (k) { if (t >= q.e.start + k.t) n = k; }); n = n || q.e.line[0];
      var d = Math.abs(self.y(n.s) - y); if (d < bd) { bd = d; best = q.e; }
    });
    return best;
  };
  Cloth.prototype.tickAt = function (x) { return this.from + x / this.px; };

  /* ---------- the whole piece in one strip ---------- */
  Cloth.prototype.drawBase = function () {
    this.edition = (this.edition || 0) + 1;
    if (!this.sw) return;
    var g = fit(this.stripBase, this.sw, this.sh), S = this.score, self = this;
    g.fillStyle = PANEL2; g.fillRect(0, 0, this.sw, this.sh);
    if (!S) return;
    var total = S.partial ? Math.max(S.ticks, S.guess || 520) : S.ticks;
    this.total = total;
    var k = this.sw / total, yy = function (s) { return 5 + (self.hi - s) / (self.hi - self.lo) * (self.sh - 10); };
    (S.sections || []).forEach(function (s, i) { if (s.start) { g.fillStyle = '#b9c6b8'; g.fillRect(Math.round(s.start * k), 0, 1, self.sh); } });
    ['free', 'companion', 'x'].forEach(function (pass) {
      self.runs.forEach(function (r) {
        var p = r.kind === 'free' ? 'free' : r.kind === 'companion' ? 'companion' : 'x'; if (p !== pass) return;
        g.strokeStyle = pass === 'x' ? self.pal[r.v] : self.light[r.v]; g.lineWidth = pass === 'x' ? 4 : pass === 'free' ? 1 : 2;
        g.globalAlpha = self.muted[r.v] ? 0.25 : 1;
        g.beginPath(); r.notes.forEach(function (n, i) { var y = yy(n.s); if (i) g.lineTo(n.t * k, y); else g.moveTo(n.t * k, y); g.lineTo((n.t + n.d) * k, y); }); g.stroke();
      });
    });
    g.globalAlpha = 1;
  };
  Cloth.prototype.drawStrip = function (at) {
    var sig = this.sw + ':' + this.edition + ':' + Math.round(at * this.sw / (this.total || 1) * 1.5);
    if (sig === this.sig) return;
    this.sig = sig;
    var g = fit(this.strip, this.sw, this.sh);
    g.drawImage(this.stripBase, 0, 0, this.sw, this.sh);
    if (!this.score || this.score.partial) return;
    var k = this.sw / this.total, v = this.view(at), a = Math.max(0, v[0] * k), b = Math.min(this.sw, v[1] * k);
    g.fillStyle = 'rgba(47,93,86,.22)'; g.fillRect(0, 0, a, this.sh); g.fillRect(b, 0, this.sw - b, this.sh);
    g.strokeStyle = '#2f5d56'; g.lineWidth = 1.5; g.strokeRect(a + 0.75, 0.75, Math.max(2, b - a - 1.5), this.sh - 1.5);
    g.fillStyle = INK; g.fillRect(Math.min(this.sw - 2, at * k) - 1, 0, 2, this.sh);
  };

  /* ---------- the organ front ---------- */
  /* One pipe for each key from the lowest to the highest note the voices use.
     They stand as in many real organs: the biggest in the middle, then by turns
     to the left and to the right. */
  function Front(cv) { this.cv = cv; this.base = document.createElement('canvas'); this.glow = {}; this.lo = 36; this.hi = 84; }
  Front.prototype.size = function () {
    var b = this.cv.getBoundingClientRect(); this.w = b.width; this.h = b.height;
    var n = this.hi - this.lo + 1, i, self = this, W = 0, gaps, pipes = [];
    for (i = 0; i < n; i++) { var L = Math.pow(2, -i / 19), d = 0.42 + 0.58 * Math.pow(2, -i / 21); pipes.push({ m: this.lo + i, len: L, d: d }); W += d; }
    /* left to right order */
    var left = [], right = [];
    pipes.forEach(function (p, k) { if (k % 2) left.unshift(p); else right.push(p); });
    var order = left.concat(right), post = Math.max(3, this.w * 0.008);
    var breaks = {}; breaks[left.length - 5] = 1; breaks[left.length + 6] = 1; breaks[8] = 1; breaks[n - 8] = 1;
    gaps = Object.keys(breaks).length * post * 2.2;
    var k = (this.w - gaps - 4) / W, x = 2;
    this.pipes = []; this.posts = [];
    order.forEach(function (p, j) {
      if (breaks[j]) { self.posts.push(x + post * 1.1); x += post * 2.2; }
      var w = p.d * k, H = self.h - 5;
      var foot = H * (0.16 + 0.10 * (1 - p.len)), body = (H - foot - 6) * (0.17 + 0.83 * p.len) ;
      self.pipes[p.m] = { x: x, w: w, foot: foot, body: body, m: p.m }; x += w;
    });
    this.paintBase();
  };
  Front.prototype.pipe = function (g, p, tint, a) {
    var H = this.h - 5, my = H - p.foot, x = p.x + 0.5, w = p.w - 1, top = my - p.body, gr;
    if (!tint) {
      gr = g.createLinearGradient(x, 0, x + w, 0);
      gr.addColorStop(0, '#6f7a76'); gr.addColorStop(0.22, '#dfe4df'); gr.addColorStop(0.42, '#f3f5f0'); gr.addColorStop(0.7, '#a9b2ad'); gr.addColorStop(1, '#5d6864');
    } else { gr = tint; g.globalAlpha = a; }
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(x, my); g.lineTo(x, top + w * 0.18); g.ellipse(x + w / 2, top + w * 0.18, w / 2, w * 0.18, 0, Math.PI, 0); g.lineTo(x + w, my); g.closePath(); g.fill();
    /* foot */
    g.beginPath(); g.moveTo(x, my); g.lineTo(x + w, my); g.lineTo(x + w * 0.62, H); g.lineTo(x + w * 0.38, H); g.closePath(); g.fill();
    if (tint) { g.globalAlpha = 1; return; }
    g.fillStyle = 'rgba(34,48,44,.55)'; g.beginPath(); g.ellipse(x + w / 2, top + w * 0.18, w / 2 - 0.6, w * 0.12, 0, 0, 7); g.fill();
    this.mouth(g, p, '#b98a2b', '#2a3733');
  };
  Front.prototype.mouth = function (g, p, lip, hole) {
    var H = this.h - 5, my = H - p.foot, x = p.x + 0.5, w = p.w - 1, mh = Math.max(2, w * 0.22);
    g.fillStyle = lip; g.beginPath(); g.moveTo(x + w * 0.14, my - mh); g.quadraticCurveTo(x + w / 2, my - mh - w * 0.95, x + w * 0.86, my - mh); g.closePath(); g.fill();
    g.fillStyle = hole; g.fillRect(x + w * 0.14, my - mh, w * 0.72, mh);
  };
  Front.prototype.paintBase = function () {
    this.sig = null;
    var g = fit(this.base, this.w, this.h), self = this;
    g.clearRect(0, 0, this.w, this.h);
    this.pipes.forEach(function (p) { self.pipe(g, p); });
    this.posts.forEach(function (x) {
      g.fillStyle = '#244a44'; g.fillRect(x - self.w * 0.006 - 1, 0, self.w * 0.012 + 2, self.h);
      g.fillStyle = GILT; g.fillRect(x - 0.75, 0, 1.5, self.h);
    });
    g.fillStyle = GILT; g.fillRect(0, this.h - 5, this.w, 2); g.fillStyle = '#1d3c37'; g.fillRect(0, this.h - 3, this.w, 3);
  };
  /* on: [{m, color, light}] sounding now; dt seconds since the last picture */
  Front.prototype.draw = function (on, dt) {
    var self = this, k, busy = false;
    on.forEach(function (s) { self.glow[s.m] = { a: 1, c: s.color }; });
    var now = {}; on.forEach(function (s) { now[s.m] = 1; });
    /* nothing new to show: leave the picture as it is */
    var sig = on.map(function (s) { return s.m + s.color; }).join() + Object.keys(this.glow).length, fading = false;
    for (k in this.glow) if (!now[k]) fading = true;
    if (!fading && sig === this.sig) return false;
    this.sig = sig;
    var g = fit(this.cv, this.w, this.h); g.clearRect(0, 0, this.w, this.h); g.drawImage(this.base, 0, 0, this.w, this.h);
    for (k in this.glow) {
      var q = this.glow[k], p = this.pipes[k];
      if (!now[k]) { q.a -= dt * 3.2; if (q.a <= 0) { delete this.glow[k]; continue; } }
      if (!now[k]) busy = true; if (!p) continue;
      var x = p.x, gr = g.createLinearGradient(x, 0, x + p.w, 0);
      gr.addColorStop(0, q.c); gr.addColorStop(0.42, '#fff3cf'); gr.addColorStop(1, q.c);
      this.pipe(g, p, gr, 0.86 * q.a);
      this.mouth(g, p, '#ffe9ad', q.c);
    }
    return busy;
  };

  /* ---------- an entry beside the tune ---------- */
  function Pair(cv) { this.cv = cv; }
  /* a, b: {notes: [{t, d, s}], color, name}; pos: {lane, tick} or null */
  Pair.prototype.draw = function (a, b, pos) {
    var r = this.cv.getBoundingClientRect(), w = r.width, h = r.height, g = fit(this.cv, w, h);
    var len = Math.max(end(a.notes), end(b.notes)), pad = 10, k = (w - pad * 2) / len;
    g.fillStyle = PANEL; g.fillRect(0, 0, w, h);
    [a, b].forEach(function (L, i) {
      var y0 = i * h / 2, H = h / 2, lo = 99, hi = 0;
      L.notes.forEach(function (n) { lo = Math.min(lo, n.s); hi = Math.max(hi, n.s); });
      var st = Math.min(9, (H - 38) / Math.max(1, hi - lo)), mid = (lo + hi) / 2, Y = function (s) { return y0 + H / 2 + 11 + (mid - s) * st; };
      if (i) { g.fillStyle = '#b3c0b2'; g.fillRect(0, y0, w, 1); }
      g.fillStyle = L.color; g.font = '600 16px ' + FONT; g.textBaseline = 'top'; g.textAlign = 'left'; g.fillText(L.name, pad, y0 + 5);
      g.strokeStyle = L.color; g.lineWidth = 7; g.lineJoin = 'round'; g.globalAlpha = 0.45;
      g.beginPath(); L.notes.forEach(function (n, j) { var x = pad + n.t * k; if (j && L.notes[j - 1].t + L.notes[j - 1].d === n.t) g.lineTo(x, Y(n.s)); else g.moveTo(x, Y(n.s)); g.lineTo(x + n.d * k - 1, Y(n.s)); }); g.lineWidth = 2; g.stroke();
      g.globalAlpha = 1; g.lineWidth = 8;
      L.notes.forEach(function (n) {
        var x = pad + n.t * k, on = pos && pos.lane === i && pos.tick >= n.t && pos.tick < n.t + n.d;
        g.strokeStyle = L.color; g.lineWidth = on ? 13 : 8; g.beginPath(); g.moveTo(x + 0.5, Y(n.s)); g.lineTo(x + n.d * k - 1.5, Y(n.s)); g.stroke();
        if (on) { g.strokeStyle = '#fffdf2'; g.lineWidth = 5; g.beginPath(); g.moveTo(x + 3, Y(n.s)); g.lineTo(x + n.d * k - 4, Y(n.s)); g.stroke(); }
      });
    });
    function end(ns) { var z = ns[ns.length - 1]; return z.t + z.d; }
  };

  root.FuguePicture = { Cloth: Cloth, Front: Front, Pair: Pair, VOICE: VOICE, VLIGHT: VLIGHT, TAGS: TAGS, noteAt: noteAt };
})(self);
