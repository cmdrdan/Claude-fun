/* Fugue machine: saying in plain words what is happening.
 * tell(score) returns a list of moments [{t, end, say, term, voices}], in order
 * and without gaps, plus parts(score): the sections as a short readable plan.
 * Everything said here is read off the finished score, never assumed.
 */
(function (root) {
  'use strict';
  var node = typeof require !== 'undefined' && typeof module !== 'undefined';
  var T = node ? require('./theory.js') : root.FugueTheory;

  var MAIN = { subject: 1, answer: 1, inverted: 1, augmented: 1 };
  var N = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen'];
  /* each musical word is explained once, when it is first needed */
  var TERMS = {
    subject: 'Musicians call the tune the subject.',
    answer: 'A reply that starts on a different note like this is called the answer.',
    companion: 'The line that keeps going with the tune is its companion. Musicians call it the countersubject.',
    episode: 'A stretch without the whole tune is called an episode.',
    inverted: 'Upside down means that every step up becomes a step down. Musicians call it inversion.',
    stretto: 'Overlapping the tune with itself is called stretto.',
    pedal: 'One long held low note is called a pedal, because organists play it with a foot.',
    augmented: 'Every note lasts twice as long. Musicians call it augmentation.',
    close: 'The two chords that finish a piece are called a cadence.'
  };

  function the(v) { return 'The ' + v.name.toLowerCase(); }
  function times(n) { return n === 2 ? 'twice' : (N[n] || n) + ' times'; }
  function low(name) { return 'the ' + name.toLowerCase(); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function keyWords(k) { return k.name; }
  function m(n) { return T.midi(n.s, n.a); }

  /* 'five notes higher', counted the way musicians count: both ends included */
  function apart(from, to) {
    var d = to.s - from.s, k = Math.abs(d) + 1;
    if (d === 0) return 'on the same note';
    if (k === 8) return d > 0 ? 'eight notes higher' : 'eight notes lower';
    return (N[k] || String(k)) + ' notes ' + (d > 0 ? 'higher' : 'lower');
  }
  function barOf(score, t) { return Math.floor(t / score.bar) + 1; }
  function mains(score) { return score.entries.filter(function (e) { return MAIN[e.form]; }).slice().sort(function (a, b) { return a.start - b.start || a.voice - b.voice; }); }
  function endOf(e) { var n = e.line[e.line.length - 1]; return e.start + n.t + n.d; }

  function tell(score) {
    var V = score.voices, out = [], ms = mains(score), prev = null, firstKey = score.home.name, heard = 0;
    function add(t, say, term, voices) { out.push({ t: t, say: say, term: term || null, voices: voices || [] }); }
    score.sections.forEach(function (sec) {
      var es = ms.filter(function (e) { return e.start >= sec.start && e.start < sec.end; });
      var comp = score.entries.filter(function (e) { return e.form === 'companion' && e.start >= sec.start && e.start < sec.end; });
      var name = sec.name, k = keyWords(sec.key);
      if (name === 'exposition') {
        es.forEach(function (e) {
          var who = the(V[e.voice]);
          if (!heard++) add(e.start, who + ' alone has the tune.', 'subject', [e.voice]);
          else {
            var ref = prev, s = who + ' takes up the tune, ' + apart(ref.line[0], e.line[0]) + '.';
            var term = e.form === 'answer' ? 'answer' : null;
            if (heard === 3 && comp.length) { term = 'companion'; s = who + ' takes up the tune, ' + apart(ref.line[0], e.line[0]) + '. ' + the(V[comp[0].voice]) + ' plays the companion.'; }
            else if (heard === V.length) s = who + ' takes up the tune, ' + apart(ref.line[0], e.line[0]) + '. Now every voice has had it.';
            add(e.start, s, term, [e.voice]);
          }
          prev = e;
        });
        if (!es.length) add(sec.start, 'The voices link one entry to the next.', null, []);
        return;
      }
      if (name === 'episode') {
        var mt = sec.meta;
        if (mt.bridge) add(sec.start, 'A short passage without the tune, leading to ' + k + '.', 'episode', []);
        else {
          var src = mt.scrap && mt.scrap.who === 'companion' ? 'the companion' : 'the tune';
          var turned = mt.scrap && mt.scrap.turned ? ', turned upside down,' : '';
          var many = mt.second !== undefined && mt.second >= 0;
          add(sec.start, 'Nobody has the whole tune. A scrap of ' + src + turned + ' comes ' + times(mt.reps) + ', each time ' + (mt.say === 'rising' ? 'higher' : 'lower') + (many ? ', tossed between two voices' : '') + ', moving to ' + k + '.', 'episode', []);
        }
        return;
      }
      if (name === 'entry') {
        es.forEach(function (e) {
          var who = the(V[e.voice]), c = comp.length ? ' ' + the(V[comp[0].voice]) + ' has the companion again.' : '';
          var home = k === firstKey;
          if (e.form === 'inverted') add(e.start, who + ' turns the tune upside down, in ' + k + '.', 'inverted', [e.voice]);
          else add(e.start, who + (home ? ' has the tune once more, back in the home key, ' + k + '.' : ' has the tune in a new key, ' + k + '.') + c, null, [e.voice]);
          prev = e;
        });
        if (es.length && es[0].start > sec.start) add(sec.start, 'The voices gather for the tune.', null, []);
        if (!es.length) add(sec.start, 'The voices weave on.', null, []);
        return;
      }
      if (name === 'stretto') {
        es.forEach(function (e, i) {
          var who = the(V[e.voice]);
          if (!i) add(e.start, who + ' starts the tune' + (sec.meta.pedal ? ' over a long held low note' : '') + (k === firstKey ? ' in the home key' : ' in ' + k) + ', but it will not get to finish alone.', null, [e.voice]);
          else {
            var beats = (e.start - es[i - 1].start) / 4;
            add(e.start, who + ' jumps in only ' + (N[beats] || beats) + (beats === 1 ? ' beat' : ' beats') + ' later. The tune is overlapping itself' + (i > 1 ? ' three deep' : '') + '.', 'stretto', es.slice(0, i + 1).map(function (x) { return x.voice; }));
          }
          prev = e;
        });
        return;
      }
      if (name === 'pedal') { add(sec.start, 'The low voice holds one long note while scraps of the tune climb above it. It wants to go home.', 'pedal', [V.length - 1]); return; }
      if (name === 'slow') {
        var slow = es.filter(function (e) { return e.form === 'augmented'; })[0], quick = es.filter(function (e) { return e.form !== 'augmented'; });
        if (slow) add(slow.start, the(V[slow.voice]) + ' plays the tune at half speed.', 'augmented', [slow.voice]);
        quick.forEach(function (e) {
          var s = the(V[e.voice]) + ' has the tune at its own speed, over the slow one' + (slow ? ' in ' + low(V[slow.voice].name) : '') + '.';
          if (slow && e.start === slow.start) out[out.length - 1].say = the(V[slow.voice]) + ' plays the tune at half speed while ' + low(V[e.voice].name) + ' plays it at full speed.', out[out.length - 1].voices = [slow.voice, e.voice];
          else add(e.start, s, null, slow ? [slow.voice, e.voice] : [e.voice]);
        });
        return;
      }
      add(sec.start, 'All the voices turn for home.', null, []);
      add(score.ticks - score.bar, score.home.mode === 'min' ? 'The last chord. The piece was in a minor key, but it ends on a bright major one, an old custom.' : 'The last chord, on the home note.', 'close', []);
    });
    out.sort(function (a, b) { return a.t - b.t; });
    out = out.filter(function (x, i) { return !(out[i + 1] && out[i + 1].t === x.t); });
    out.forEach(function (x, i) { x.end = out[i + 1] ? out[i + 1].t : score.ticks; });
    if (out.length && out[0].t > 0) out[0].t = 0;
    return out;
  }

  /* the plan of the piece, one row for each part */
  function parts(score) {
    var rows = [], ms = mains(score), V = score.voices, S = score.sections, i;
    function row(a, b, name, say, term) { rows.push({ start: a, end: b, name: name, say: say, term: term || null, bars: [barOf(score, a), barOf(score, Math.max(a, b - 1))] }); }
    var ex = S.filter(function (s) { return s.name === 'exposition'; });
    if (ex.length) row(ex[0].start, ex[ex.length - 1].end, 'Everyone enters', 'Each voice takes the tune in turn, one at a time: ' + list(ms.filter(function (e) { return e.start < ex[ex.length - 1].end; }).map(function (e) { return V[e.voice].name.toLowerCase().replace(' voice', ''); })) + '.');
    for (i = ex.length; i < S.length; i++) {
      var s = S[i], k = s.key.name, es = ms.filter(function (e) { return e.start >= s.start && e.start < s.end; });
      if (s.name === 'episode') row(s.start, s.end, 'Wandering', s.meta.bridge ? 'A short way over to ' + k + '.' : 'A scrap of ' + (s.meta.scrap && s.meta.scrap.who === 'companion' ? 'the companion' : 'the tune') + (s.meta.scrap && s.meta.scrap.turned ? ' turned upside down' : '') + ', ' + s.meta.say + ', leads to ' + k + '.', 'episode');
      else if (s.name === 'entry') { var e = es[0]; if (e) row(s.start, s.end, e.form === 'inverted' ? 'Upside down' : k === score.home.name ? 'The tune at home' : 'The tune elsewhere', the(V[e.voice]) + (e.form === 'inverted' ? ' turns it over, in ' : ' has it, in ') + k + '.', e.form === 'inverted' ? 'inverted' : null); }
      else if (s.name === 'stretto') row(s.start, s.end, s.meta.pedal ? 'Closer overlap' : 'Overlap', cap(N[es.length] || '') + ' voices have the tune at once, starting ' + (N[s.meta.delay / 4] || s.meta.delay / 4) + (s.meta.delay === 4 ? ' beat' : ' beats') + ' apart' + (s.meta.pedal ? ', over one held low note.' : '.'), 'stretto');
      else if (s.name === 'pedal') row(s.start, s.end, 'Held note', 'The low voice stands still on ' + noteOf(score, s) + ' while the others climb.', 'pedal');
      else if (s.name === 'slow') { var sl = es.filter(function (x) { return x.form === 'augmented'; })[0]; row(s.start, s.end, 'Half speed', the(V[sl.voice]) + ' has the tune with every note twice as long' + (es.length > 1 ? ', and ' + low(V[es.filter(function (x) { return x !== sl; })[0].voice].name) + ' has it at full speed.' : '.'), 'augmented'); }
      else row(s.start, s.end, 'Home', 'The voices close on ' + (score.home.mode === 'min' ? 'the home note, with a major chord.' : 'the home chord.'), 'close');
    }
    return rows;
  }
  function noteOf(score, s) {
    var b = score.voices[score.voices.length - 1].notes.filter(function (n) { return n.t < s.end && n.t + n.d > s.start; }).sort(function (a, c) { return c.d - a.d; })[0];
    return b ? T.noteName(b.s, b.a, false).replace('#', ' sharp').replace(/b$/, ' flat') : 'one note';
  }
  function list(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }

  var A = { tell: tell, parts: parts, TERMS: TERMS, apart: apart, endOf: endOf, mains: mains };
  root.FugueTell = A;
  if (typeof module !== 'undefined') module.exports = A;
})(typeof self !== 'undefined' ? self : globalThis);
