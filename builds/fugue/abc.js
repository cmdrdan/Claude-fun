/* Fugue machine: the finished piece in ABC, a plain-text way of writing music.
 * write(score, {title, tempo}) -> string.   read(text) -> notes, a small reader
 * for exactly what write() produces, so a test can prove nothing is lost.
 */
(function (root) {
  'use strict';
  var L = 'CDEFGAB';
  function mod(a, n) { return ((a % n) + n) % n; }
  /* lengths that one written note can have, in sixteenths */
  var ONE = [16, 14, 12, 8, 7, 6, 4, 3, 2, 1];
  function cut(t, d, bar) {
    var out = [];
    while (d > 0) {
      var room = Math.min(d, bar - t % bar), i = 0;
      /* do not hide the middle of the bar behind an off-beat note */
      if (t % 4 && room > 4 - t % 4 && room !== d) room = Math.min(room, 4 - t % 4 + 4 * Math.floor((room - (4 - t % 4)) / 4));
      while (ONE[i] > room) i++;
      out.push([t, ONE[i]]); t += ONE[i]; d -= ONE[i];
    }
    return out;
  }
  function pitch(s) {
    var c = L[mod(s, 7)], o = Math.floor(s / 7) - 4;
    if (o > 0) { c = c.toLowerCase(); while (--o > 0) c += "'"; }
    while (o++ < 0) c += ',';
    return c;
  }
  var ACC = { '-2': '__', '-1': '_', '0': '=', '1': '^', '2': '^^' };

  function write(score, o) {
    o = o || {};
    var K = score.home, bar = score.bar, n = score.voices.length;
    var name = L[K.letter] + (K.alter > 0 ? '#' : K.alter < 0 ? 'b' : '') + (K.mode === 'min' ? 'm' : '');
    var out = ['X:1', 'T:' + (o.title || 'Fugue'), 'M:' + (bar === 12 ? '3/4' : '4/4'), 'L:1/16', 'Q:1/4=' + (o.tempo || 84)];
    out.push('%%score [ ' + score.voices.map(function (v, i) { return 'V' + (i + 1); }).join(' | ') + ' ]');
    score.voices.forEach(function (v, i) { out.push('V:V' + (i + 1) + ' clef=' + (i === n - 1 || i === 2 ? 'bass' : 'treble') + ' name="' + v.name + '"'); });
    out.push('K:' + name);
    score.voices.forEach(function (v, vi) {
      out.push('[V:V' + (vi + 1) + ']');
      var items = [], at = 0, line = '', bars = 0, state = {};
      v.notes.forEach(function (x) { if (x.t > at) items.push({ t: at, d: x.t - at }); items.push(x); at = x.t + x.d; });
      if (at < score.ticks) items.push({ t: at, d: score.ticks - at });
      items.forEach(function (x) {
        var bits = cut(x.t, x.d, bar);
        bits.forEach(function (b, k) {
          if (b[0] % bar === 0) { state = {}; if (b[0]) { line += '| '; if (++bars % 4 === 0) { out.push(line.trim()); line = ''; } } }
          else if (b[0] % 4 === 0 || b[1] >= 4) line += ' ';
          if (x.s === undefined) line += 'z' + (b[1] > 1 ? b[1] : '');
          else {
            /* readers disagree on whether an accidental on the far end of a tie counts for
               the rest of the bar, so after one of those the next is always written out */
            var had = state[x.s] === undefined ? K.sig[mod(x.s, 7)] : state[x.s];
            line += (had === x.a ? '' : ACC[x.a]) + pitch(x.s) + (b[1] > 1 ? b[1] : '') + (k < bits.length - 1 ? '-' : '');
            state[x.s] = k ? '?' : x.a;
          }
          if (b[1] >= 4) line += ' ';
        });
      });
      out.push(line.trim() + ' |]');
    });
    return out.join('\n').replace(/ {2,}/g, ' ') + '\n';
  }

  /* reads back what write() writes: voices of {t, d, s, a} */
  function read(text, sig) {
    var voices = [], cur = null, t = 0, state = {}, tied = null;
    text.split('\n').forEach(function (ln) {
      var m = /^\[V:V(\d+)\]$/.exec(ln);
      if (m) { cur = []; voices.push(cur); t = 0; state = {}; tied = null; return; }
      if (!cur || !ln) return;
      var re = /(\|\]?)|(\^\^|__|[\^_=])?([A-Ga-gz])([,']*)(\d*)(-?)/g, q;
      while ((q = re.exec(ln))) {
        if (q[1]) { state = {}; continue; }
        var d = q[5] ? +q[5] : 1;
        if (q[3] !== 'z') {
          var up = q[3] >= 'a', s = 28 + L.indexOf(q[3].toUpperCase()) + (up ? 7 : 0);
          for (var i = 0; i < q[4].length; i++) s += q[4][i] === ',' ? -7 : 7;
          if (q[2]) state[s] = { '__': -2, '_': -1, '=': 0, '^': 1, '^^': 2 }[q[2]];
          var a = state[s] === undefined ? sig[mod(s, 7)] : state[s];
          if (tied && tied.s === s && tied.a === a && tied.t + tied.d === t) tied.d += d;
          else cur.push({ t: t, d: d, s: s, a: a });
          tied = q[6] ? cur[cur.length - 1] : null;
        }
        t += d;
      }
    });
    return voices;
  }
  var A = { write: write, read: read };
  root.FugueAbc = A;
  if (typeof module !== 'undefined') module.exports = A;
})(typeof self !== 'undefined' ? self : globalThis);
