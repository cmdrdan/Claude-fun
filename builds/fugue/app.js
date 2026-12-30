/* Fugue machine: the page. Holds the tune, asks the composer for a fugue in small
 * slices of time, plays it, and keeps the pictures in step with the sound.
 */
(function () {
  'use strict';
  var T = FugueTheory, S = FugueSubject, C = FugueComposer, K = FugueChecker, W = FugueTell, A = FugueSound, P = FuguePicture;
  var $ = function (id) { return document.getElementById(id); };
  var still = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- state ---------- */
  var tune = null;            // {bar, tempo, name, items: [{d, m|null}], id}
  var made = null;            // {key, tune, nv, len, no, score, perf, moments, rows}
  var nv = 3, len = 'full', no = 1, pick = -1, undo = [], shelf = {};
  var solo = [false, false, false, false], mute = [false, false, false, false], vol = [0.85, 0.85, 0.85, 0.85];
  var writing = null, compared = null, told = {}, termFor = -1, termText = '';
  var actx = null, bench = null, player = null, sound = 'bright';

  var LIMIT = 80, MOST = 32;

  /* ---------- the tune as a row of notes and rests ---------- */
  function fromRaw(raw) {
    var items = [], at = 0;
    raw.notes.forEach(function (n) { if (n.t > at) items.push({ d: n.t - at, m: null }); items.push({ d: n.d, m: n.m }); at = n.t + n.d; });
    return { bar: raw.bar || 16, tempo: raw.tempo || 84, name: raw.name || 'Your tune', items: items };
  }
  function toRaw(tn) {
    var t = 0, notes = [];
    tn.items.forEach(function (x) { if (x.m !== null) notes.push({ t: t, d: x.d, m: x.m }); t += x.d; });
    return { bar: tn.bar, tempo: tn.tempo, name: tn.name, notes: notes };
  }
  function copyTune(tn) { return { bar: tn.bar, tempo: tn.tempo, name: tn.name, id: tn.id, items: tn.items.map(function (x) { return { d: x.d, m: x.m }; }) }; }
  function tuneKey(tn) { return tn.bar + ':' + tn.items.map(function (x) { return (x.m === null ? 'r' : x.m) + '.' + x.d; }).join(' '); }
  function total(tn) { return tn.items.reduce(function (a, x) { return a + x.d; }, 0); }
  function presetTune(p) { var q = fromRaw(S.tuneOf(p)); q.id = p.id; q.name = p.name; return q; }
  function madeKey(tn, v, l, k) { return [tuneKey(tn), v, l, k].join('|'); }

  function remember() {
    try { localStorage.setItem('fugue-last', JSON.stringify({ tune: tune, nv: nv, len: len, no: no, sound: sound, tempo: +$('speed').value })); } catch (e) { /* the page works without it */ }
  }

  /* ---------- sound ---------- */
  function wake() {
    if (!actx) {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
      actx = new AC({ latencyHint: 'interactive' });
      bench = new A.Bench(actx, { voices: made ? made.nv : 3, sound: sound });
      player = new A.Player(bench);
      player.onend = function () { showPlay(); kick(); };
      if (made) { player.load(made.perf); player.seek(made.perf.time(made.at || 0)); }
      player.setRate(+$('speed').value / (made ? made.tune.tempo : 84));
      levels();
    }
    if (actx.state === 'suspended') actx.resume();
    return true;
  }
  function levels() {
    var any = false, i, n = made ? made.nv : nv; for (i = 0; i < n; i++) any = any || solo[i];
    for (i = 0; i < 4; i++) { var on = !mute[i] && (!any || solo[i]); cloth.muted[i] = !on; if (bench) bench.level(i, on ? Math.pow(vol[i], 1.6) * 1.25 : 0); }
    cloth.drawBase(); kick();
  }
  function showPlay() { $('play').textContent = player && player.playing ? 'Pause' : 'Play'; }
  function toggle() {
    if (writing) return;
    endCompare(); if (!wake()) return;
    hushTune(); saying = null;
    if (player.playing) player.pause();
    else tuneStrings(function () { player.play(); showPlay(); kick(); });
    showPlay(); kick();
  }
  function place() { return !made ? 0 : player ? made.perf.tick(player.now()) : (made.at || 0); }
  function goTo(tick) {
    if (!made || writing) return;
    tick = Math.max(0, Math.min(made.score.ticks - 1, tick));
    if (player) player.seek(made.perf.time(tick)); else made.at = tick;
    kick();
  }

  /* strings are worked out once for each pitch; do it between frames */
  var stringed = false;
  function tuneStrings(then, notes) {
    if (sound !== 'strings') { then(); return; }
    var start = !notes && player && player.pos < made.perf.length - 0.05 ? player.pos : 0;
    var upcoming = notes || made.perf.notes.filter(function (n) { return n.t >= start - 1e-6; });
    var pitches = upcoming.map(function (n) { return n.m; });
    var first = new Set(upcoming.filter(function (n) {
      return notes || n.t <= start + 2 * player.rate;
    }).map(function (n) { return n.m; }));
    var list = Array.from(new Set(pitches)).filter(function (m) { return !bench.strings[m]; }).reverse();
    if (!list.length) { then && then(); return; }
    $('now').textContent = 'Tuning the strings.'; $('term').textContent = ''; saying = null; stringed = true;
    (function some() {
      var t0 = performance.now();
      while (list.length && performance.now() - t0 < 5) bench.string(list.pop());
      if (then && (!list.length || !first.has(list[list.length - 1]))) {
        stringed = false;
        then();
        then = null;
        kick();
      }
      if (list.length) setTimeout(some, 0);
    })();
  }

  /* ---------- pictures ---------- */
  var cloth = new P.Cloth($('cloth'), $('strip'), function () { return still.matches; }), front = new P.Front($('front')), pair = new P.Pair($('lanes'));
  var raf = 0, last = 0, saying = null, herePart = -1;
  function kick() { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); }
  function frame(now) {
    raf = 0; if (document.hidden) return;
    var dt = Math.min(0.1, (now - last) / 1000 || 0.016), busy; last = now;
    if (writing) { drawWriting(now); kick(); return; }
    var at = place();
    cloth.draw(at, { pick: compared && compared.e }); cloth.drawStrip(at);
    var on = [];
    if (made && player && player.playing) made.score.voices.forEach(function (v, i) { var n = P.noteAt(v.notes, at); if (n && !cloth.muted[i]) on.push({ m: n.m, color: cloth.pal[i] }); });
    held.forEach(function (h) { on.push({ m: h.m, color: '#8e2f2a' }); });
    if (auditions) auditions.notes.forEach(function (q) { var t = actx.currentTime; if (t >= q.a && t < q.b) on.push({ m: q.m, color: q.color }); });
    busy = front.draw(on, dt);
    if (made) narrate(at);
    if (compared) busy = drawPair() || busy;
    if (auditions && actx.currentTime > auditions.end) { var f = auditions.after; auditions = null; if (f) f(); busy = true; }
    if (auditions) busy = true;
    if (player && player.playing || busy || held.length) kick();
  }

  function narrate(at) {
    if (stringed) return;
    var ms = made.moments, i = 0; while (ms[i + 1] && ms[i + 1].t <= at + 0.01) i++;
    if (saying !== ms[i]) {
      saying = ms[i]; $('now').textContent = ms[i].say;
      /* a musical word is explained the first time it comes up, and stays explained there */
      var show = ms[i].term && (told[ms[i].term] === undefined || told[ms[i].term] === made.key + i);
      if (show) told[ms[i].term] = made.key + i;
      $('term').textContent = show ? W.TERMS[ms[i].term] : '';
    }
    var r = 0; while (made.rows[r + 1] && made.rows[r + 1].start <= at + 0.01) r++;
    if (r !== herePart) { herePart = r; var bs = $('parts').querySelectorAll('button'); bs.forEach(function (b, k) { b.classList.toggle('here', k === r); if (k === r) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }); }
    var bar = Math.floor(at / made.score.bar) + 1, st = $('strip');
    if (+st.getAttribute('aria-valuenow') !== bar) { st.setAttribute('aria-valuenow', bar); st.setAttribute('aria-valuetext', 'Bar ' + bar + ' of ' + made.score.ticks / made.score.bar); }
  }

  function resize() { front.size(); cloth.size(); drawGrid(); drawKeys(); kick(); }

  /* ---------- writing a fugue ---------- */
  function write(k, play, tn) {
    if (writing) return;
    tn = tn || tune;
    var raw = toRaw(tn); if (!raw.notes.length) return;
    endCompare(); hushTune();
    var key = madeKey(tn, nv, len, k);
    if (shelf[key]) { show(shelf[key], play); return; }
    if (player) { player.pause(); }
    no = k;
    writing = { it: C.composeSteps(raw, { voices: nv, seed: k, length: len === 'short' ? 'short' : undefined }), t0: performance.now(), beat: 0, seen: -1, m: null, play: play, key: key, tune: copyTune(tn), no: k };
    $('play').disabled = $('again').disabled = $('write').disabled = $('before').disabled = true; showPlay();
    $('now').textContent = 'Writing the fugue.'; $('term').textContent = '';
    saying = null;
    slice(); kick();
  }
  var chan = new MessageChannel(); chan.port1.onmessage = slice;
  function slice() {
    if (!writing) return;
    var t0 = performance.now(), r;
    try { do { r = writing.it.next(); if (!r.done && r.value) { writing.beat = r.value.beat; writing.m = r.value.machine; } } while (!r.done && performance.now() - t0 < 12); }
    catch (e) { r = { done: true, value: { ok: false } }; }
    if (r.done) finish(r.value); else chan.port2.postMessage(0);
  }
  function drawWriting(now) {
    var w = writing, m = w.m, at = 0;
    if (m && m.beat !== w.seen) {
      w.seen = m.beat;
      var sc = C.peek(m); if (sc) { sc.partial = true; sc.guess = len === 'short' ? sc.study.span * 9 : sc.study.span * 16; cloth.set(sc); w.sc = sc; }
      else { cloth.set(null); w.sc = null; }
    }
    if (w.sc) {
      at = w.sc.ticks - cloth.span * (0.86 - cloth.lead);
      w.at = w.at === undefined || still.matches ? at : w.at + (at - w.at) * 0.14;
      var s = w.sc.sections[w.sc.sections.length - 1];
      var bar = Math.floor(w.sc.ticks / w.sc.bar) + 1, txt = 'Writing the fugue: bar ' + bar + '.';
      if ($('now').textContent !== txt) { $('now').textContent = txt; }
    }
    cloth.draw(w.at || 0); cloth.drawStrip(0); front.draw([], 0.016);
  }
  function finish(sc) {
    var w = writing; writing = null;
    $('play').disabled = $('again').disabled = $('write').disabled = $('before').disabled = false;
    if (!sc.ok) {
      $('now').textContent = 'The machine could not make this tune work with ' + (nv === 3 ? 'three' : 'four') + ' voices. Try the change suggested under the tune, or a different number of voices.';
      $('term').textContent = '';
      if (made) { cloth.set(made.score); nv = made.nv; no = made.no; } else cloth.set(null);
      drawChoices(); advise(); var keep = $('now').textContent; kick(); saying = made ? made.moments[0] : null; $('now').textContent = keep; if (made && player) player.seek(0); return;
    }
    var x = furnish(sc, w.tune, nv, len, w.no, w.key);
    shelf[w.key] = x; show(x, w.play);
  }
  function furnish(sc, tn, v, l, k, key) {
    return { score: sc, tune: tn, nv: v, len: l, no: k, key: key, perf: A.perform(sc, tn.tempo), moments: W.tell(sc), rows: W.parts(sc), found: K.check(sc), at: 0 };
  }
  function show(x, play) {
    if (player) player.pause();
    made = x; nv = x.nv; len = x.len; no = x.no; saying = null; herePart = -1;
    cloth.set(x.score); 
    if (bench) bench.setVoices(x.nv);
    if (player) { player.load(x.perf); }
    $('speed').value = x.tune.tempo; speed();
    var ti = $('title'), one = document.createElement('span'), two = document.createElement('span'); one.textContent = x.tune.name + ', ' + x.score.home.name + ', '; two.textContent = (x.nv === 3 ? 'three' : 'four') + ' voices, no. ' + x.no; ti.replaceChildren(one, two);
    $('strip').setAttribute('aria-valuemax', x.score.ticks / x.score.bar);
    $('before').hidden = x.no < 2; $('before').textContent = 'Go back to no. ' + (x.no - 1);
    $('abcout').hidden = true;
    drawVoices(); drawParts(); drawFound(); drawChoices(); levels(); advise(); remember();
    if (play && wake()) tuneStrings(function () { if (made === x) player.play(); showPlay(); kick(); });
    showPlay(); kick();
  }
  function speed() {
    var b = +$('speed').value; $('speedout').textContent = b + ' beats a minute';
    if (player && made) { player.setRate(b / made.tune.tempo); kick(); }
  }

  /* ---------- the parts, the checker, the text score ---------- */
  /* if the picture is out of sight, bring it back */
  function bringUp() {
    var b = $('cloth').getBoundingClientRect(); if (b.top > -20 && b.bottom < innerHeight) return;
    $('front').scrollIntoView({ block: 'start', behavior: still.matches ? 'auto' : 'smooth' });
  }
  function drawParts() {
    var ol = $('parts'); ol.textContent = '';
    made.rows.forEach(function (r) {
      var li = document.createElement('li'), b = document.createElement('button'), n = document.createElement('b'), i = document.createElement('i'), s = document.createElement('span');
      b.type = 'button'; n.textContent = r.name; i.textContent = r.bars[0] === r.bars[1] ? 'bar ' + r.bars[0] : 'bars ' + r.bars[0] + ' to ' + r.bars[1]; s.textContent = r.say;
      b.append(n, i, s); b.onclick = function () { endCompare(); goTo(r.start); if (wake() && !player.playing) toggle(); bringUp(); };
      li.append(b); ol.append(li);
    });
  }
  function drawFound() {
    var f = made.found, box = $('found'); box.textContent = '';
    function p(t) { var e = document.createElement('p'); e.textContent = t; box.append(e); }
    var bad = f.errors;
    if (!bad) p('A separate checker has just read all ' + f.notes.toLocaleString('en') + ' notes against the old rules and found none broken: no two voices slide along side by side in fifths or octaves, every clash on a beat is led into and out of by step, every voice stays in its range, and every ribbon marked as the tune really is the tune.');
    else p('A separate checker read all ' + f.notes.toLocaleString('en') + ' notes against the old rules and found ' + bad + (bad === 1 ? ' slip.' : ' slips.'));
    var sm = [];
    if (f.crossings) sm.push('two neighbouring voices trade places for ' + (f.crossings === 1 ? 'one beat' : f.crossings + ' beats') + ', which is allowed');
    var sc = made.score;
    if (!sc.didStretto && sc.sections.length > 5) sm.push('this tune does not fit over itself, so there is no overlap');
    if (sm.length) p('Also: ' + sm.join('; ') + '.');
  }
  function abcText() { return FugueAbc.write(made.score, { title: made.tune.name + ', fugue no. ' + made.no, tempo: +$('speed').value }); }
  function copyOut() {
    var t = abcText(), box = $('abcout'), say = $('copysay');
    function byHand() { box.hidden = false; box.value = t; box.focus(); box.select(); say.textContent = 'Here is the text. Press Ctrl+C or Cmd+C to copy it.'; }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { say.textContent = 'Copied. Paste it into any ABC reader to see and print the score.'; }, byHand);
    else byHand();
  }

  /* ---------- stops: sounds and voices ---------- */
  function drawSounds() {
    var box = $('sounds'); box.textContent = '';
    Object.keys(A.SOUNDS).forEach(function (k) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'knob'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(k === sound)); b.tabIndex = k === sound ? 0 : -1;
      b.textContent = A.SOUNDS[k].name.replace(/ (?=\S+$)/, '\n'); b.dataset.k = k; b.onclick = function () { setSound(k); }; box.append(b);
    });
  }
  function setSound(k) {
    sound = k; $('sounds').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-checked', String(b.dataset.k === k)); b.tabIndex = b.dataset.k === k ? 0 : -1; });
    if (wake()) {
      var was = player.playing; if (was) player.pause();
      bench.setSound(k);
      if (was) tuneStrings(function () { player.play(); showPlay(); kick(); }); else if (!auditions && !compared) sample();
      showPlay();
    }
    remember(); kick();
  }
  /* a taste of a stop: the home chord, rolled */
  function sample() {
    var key = S.study(toRaw(tune)).key, m = 60 + (key.pc > 7 ? key.pc - 12 : key.pc), ns = [0, key.mode === 'min' ? 3 : 4, 7].map(function (x) { return { m: m + x }; });
    tuneStrings(function () { var t = actx.currentTime + 0.04; ns.forEach(function (n, i) { bench.note({ voice: 4, m: n.m, when: t + i * 0.13, dur: 0.9 - i * 0.13, level: 0.9 }); }); }, ns);
  }
  $('sounds').addEventListener('keydown', function (e) {
    var ks = Object.keys(A.SOUNDS), i = ks.indexOf(sound), d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (d) { e.preventDefault(); setSound(ks[(i + d + ks.length) % ks.length]); $('sounds').querySelector('[data-k="' + sound + '"]').focus(); }
  });
  function drawVoices() {
    var box = $('voices'); box.textContent = '';
    made.score.voices.forEach(function (v, i) {
      var d = document.createElement('div'); d.className = 'voice'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', v.name);
      var nm = document.createElement('span'), sw = document.createElement('span'); nm.className = 'nm'; sw.className = 'sw'; sw.style.background = P.VOICE[made.nv][i]; nm.append(sw, v.name);
      function tg(txt, arr, lab) { var b = document.createElement('button'); b.type = 'button'; b.className = 'toggle'; b.textContent = txt; b.setAttribute('aria-label', lab); b.setAttribute('aria-pressed', String(arr[i])); b.onclick = function () { arr[i] = !arr[i]; b.setAttribute('aria-pressed', String(arr[i])); levels(); }; return b; }
      var lb = document.createElement('label'), r = document.createElement('input'); r.type = 'range'; r.min = 0; r.max = 100; r.value = vol[i] * 100; r.setAttribute('aria-label', v.name + ' loudness');
      r.oninput = function () { vol[i] = r.value / 100; levels(); };
      lb.append('Loudness', r); d.append(nm, tg('Alone', solo, v.name + ' alone'), tg('Silent', mute, v.name + ' silent'), lb); box.append(d);
    });
  }

  /* ---------- one entry beside the tune ---------- */
  var auditions = null;   // {notes: [{a, b, m, lane, tick, color}], start, end, after}
  function hushTune() { if (auditions) { auditions = null; if (bench) bench.hush(); } }
  function lineOf(e) { return e.line.map(function (n) { return { t: n.t, d: n.d, s: n.s, a: n.a, m: T.midi(n.s, n.a) }; }); }
  function audition(lanes, bpm, after) {
    if (!wake()) return; if (player.playing) { player.pause(); showPlay(); }
    bench.hush();
    var t = actx.currentTime + 0.12, per = 60 / bpm / 4, out = [];
    lanes.forEach(function (L, k) {
      if (k) t += per * 3;
      var t0 = t;
      L.notes.forEach(function (n, i) { var a = t0 + n.t * per, d = n.d * per, nx = L.notes[i + 1]; if (nx && nx.m === n.m) d *= 0.82; else d *= 0.95;
        bench.note({ voice: L.voice, m: n.m, when: a, dur: d, level: 1.15, bass: L.bass }); out.push({ a: a, b: a + n.d * per, m: n.m, lane: k, tick: n.t, color: L.color }); t = Math.max(t, a + n.d * per); });
      L.start = t0; L.per = per;
    });
    auditions = { notes: out, lanes: lanes, end: t + 0.15, after: after }; kick();
  }
  function compare(e) {
    var st = made.score.study, tuneLine = st.notes.map(function (n) { return { t: n.t, d: n.d, s: n.s, a: n.a, m: T.midi(n.s, n.a) }; }), v = made.score.voices[e.voice];
    var said = { subject: 'The same tune, ', answer: 'The answer: the tune ', inverted: 'The tune upside down: wherever the tune goes up this goes down, and the other way round. ', augmented: 'The tune at half speed: every note lasts twice as long. ' }[e.form];
    var where = W.apart(tuneLine[0], e.line[0]), bent = e.form === 'answer' && st.answer.type === 'tonal';
    if (e.form === 'subject' || e.form === 'answer') said += where + (bent ? ', with its opening bent a little so that both fit one key.' : '.');
    compared = { e: e, a: { notes: tuneLine, color: '#22302c', name: 'The tune' }, b: { notes: lineOf(e), color: P.VOICE[made.nv][e.voice], name: v.name + ', bar ' + (Math.floor((e.start + e.line[0].t) / made.score.bar) + 1) } };
    $('pairsay').textContent = said; $('pair').hidden = false; document.querySelector('.now').hidden = true;
    compared.back = player ? player.pos : 0; if (player && player.playing) compared.back = player.now();
    playPair();
  }
  function playPair() { if (compared && wake()) tuneStrings(function () { if (compared) audition([{ notes: compared.a.notes, voice: 4, color: '#8e2f2a' }, { notes: compared.b.notes, voice: compared.e.voice, bass: compared.e.voice === made.nv - 1, color: compared.b.color }], +$('speed').value); }, compared.a.notes.concat(compared.b.notes)); }
  function drawPair() {
    var pos = null;
    if (auditions && auditions.lanes.length === 2) { var t = actx.currentTime; auditions.lanes.forEach(function (L, i) { var k = (t - L.start) / L.per; if (k >= 0) pos = { lane: i, tick: k }; }); }
    pair.draw(compared.a, compared.b, pos); return !!auditions;
  }
  function endCompare() {
    if (!compared) return; compared = null; hushTune(); $('pair').hidden = true; document.querySelector('.now').hidden = false; saying = null; kick();
  }

  /* ---------- the desk: notes on a grid ---------- */
  var SVG = 'http://www.w3.org/2000/svg', view = null, drag = null;
  function el(n, a, p) { var e = document.createElementNS(SVG, n); for (var k in a) e.setAttribute(k, a[k]); if (p) p.append(e); return e; }
  function spelled(i) {
    /* the name of item i as the machine would write it */
    var raw = toRaw(tune), k = -1; for (var j = 0; j <= i; j++) if (tune.items[j].m !== null) k++;
    var n = S.study(raw).notes[k]; return S.plain(T.noteName(n.s, n.a, false));
  }
  function drawGrid() {
    var svg = $('grid'), b = svg.getBoundingClientRect(), w = b.width, h = b.height; if (!w || !tune) return;
    svg.textContent = ''; svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    var ms = tune.items.filter(function (x) { return x.m !== null; }).map(function (x) { return x.m; }), lo = ms.length ? Math.min.apply(null, ms) : 60, hi = ms.length ? Math.max.apply(null, ms) : 72;
    if (!drag || !view) { var padd = Math.max(3, Math.ceil((19 - (hi - lo)) / 2)); view = { lo: lo - padd, hi: hi + padd }; }
    var tot = total(tune), across = Math.max(tune.bar * 2, Math.ceil(tot / tune.bar) * tune.bar); view.k = w / across; view.r = h / (view.hi - view.lo + 1); view.w = w;
    var key = ms.length ? S.study(toRaw(tune)).key : null, m, y;
    for (m = view.lo; m <= view.hi; m++) {
      y = (view.hi - m) * view.r; var deg = key ? T.mod(m - key.pc, 12) : 0, scale = key && key.mode === 'min' ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
      if (key && deg === 0) el('rect', { x: 0, y: y, width: w, height: view.r, fill: '#e3d9ae' }, svg);
      else if (scale.indexOf(deg) < 0) el('rect', { x: 0, y: y, width: w, height: view.r, fill: '#e4eae1' }, svg);
    }
    for (var t = 0; t <= across; t += 4) el('rect', { x: Math.min(w - 1, t * view.k), y: 0, width: 1, height: h, fill: t % tune.bar ? '#ccd6ca' : '#8fa294' }, svg);
    t = 0;
    tune.items.forEach(function (x, i) {
      var x0 = t * view.k, ww = x.d * view.k, sel = i === pick;
      if (sel) el('rect', { x: x0, y: 0, width: ww, height: h, fill: 'rgba(199,154,58,.22)' }, svg);
      if (x.m === null) { el('rect', { x: x0 + 2, y: h - 13, width: Math.max(3, ww - 4), height: 7, fill: 'none', stroke: sel ? '#8e2f2a' : '#6b7d73', 'stroke-dasharray': '3 2' }, svg); }
      else {
        var yy = (view.hi - x.m) * view.r, hh = Math.max(9, view.r); yy -= (hh - view.r) / 2;
        el('rect', { x: x0 + 1, y: yy, width: Math.max(3, ww - 2), height: hh, fill: sel ? '#8e2f2a' : '#2f5d56', rx: 1.5 }, svg);
        if (sel) {
          var tx = el('text', { x: Math.min(w - 40, Math.max(3, x0 + 2)), y: yy < 26 ? yy + hh + 18 : yy - 7, 'font-size': 18, 'font-weight': 600, fill: '#22302c' }, svg); tx.textContent = spelled(i);
        }
      }
      t += x.d;
    });
    if (key) { var kt = el('text', { x: w - 6, y: h - 6, 'text-anchor': 'end', 'font-size': 17, fill: '#5e4c12' }, svg); kt.textContent = 'home note ' + key.name.replace(/ (major|minor)$/, ''); }
    var has = pick >= 0 && pick < tune.items.length, note = has && tune.items[pick].m !== null;
    document.querySelectorAll('.tools .tool').forEach(function (bt) { var d = bt.dataset.do; bt.disabled = d === 'undo' ? !undo.length : d === 'hear' ? !ms.length : d === 'add' ? tune.items.length >= MOST || tot >= LIMIT : d === 'up' || d === 'down' ? !note : d === 'del' ? !has || ms.length < 2 && note : !has; });
  }
  function itemAt(x) { var t = x / view.k, a = 0; for (var i = 0; i < tune.items.length; i++) { a += tune.items[i].d; if (t < a) return i; } return -1; }
  function sayPick() { var x = tune.items[pick]; if (!x) return; $('gridsay').textContent = x.m === null ? 'Rest ' + (pick + 1) + ' of ' + tune.items.length : 'Note ' + (pick + 1) + ' of ' + tune.items.length + ': ' + spelled(pick) + ', ' + x.d + ' quarter' + (x.d === 1 ? '' : 's') + ' of a beat'; }
  function blip(m, d) { if (m === null || !wake()) return; bench.note({ voice: 4, m: m, when: actx.currentTime + 0.01, dur: d || 0.28, level: 1 }); }
  function keep() { undo.push(copyTune(tune)); if (undo.length > 60) undo.shift(); }
  var adviseTimer = 0;
  function edited() {
    tune.id = null; tune.name = 'Your tune'; $('wordsay').textContent = '';
    drawGrid(); drawReady(); drawChoices(); clearTimeout(adviseTimer); adviseTimer = setTimeout(advise, 60); remember(); kick();
  }
  function act(d) {
    var x = tune.items[pick];
    if (d === 'undo') { if (undo.length) { tune = undo.pop(); pick = Math.min(pick, tune.items.length - 1); drawGrid(); drawReady(); drawChoices(); advise(); remember(); } return; }
    if (d === 'hear') { hearTune(); return; }
    if (d === 'add') {
      if (tune.items.length >= MOST || total(tune) >= LIMIT) return;
      keep(); var near = pick >= 0 ? pick : tune.items.length - 1, m = null; for (var i = near; i >= 0 && m === null; i--) m = tune.items[i].m;
      tune.items.splice(near + 1, 0, { d: Math.min(4, LIMIT - total(tune)), m: m === null ? 67 : m }); pick = near + 1; blip(tune.items[pick].m); edited(); sayPick(); return;
    }
    if (!x) return;
    if (d === 'del') { if (x.m !== null && tune.items.filter(function (q) { return q.m !== null; }).length < 2) return; keep(); tune.items.splice(pick, 1); pick = Math.min(pick, tune.items.length - 1); edited(); sayPick(); return; }
    if (d === 'up' || d === 'down') { if (x.m === null) return; var z = x.m + (d === 'up' ? 1 : -1); if (z < 45 || z > 88) return; keep(); x.m = z; blip(z); edited(); sayPick(); return; }
    var ds = [1, 2, 3, 4, 6, 8, 12, 16], k; if (d === 'long') { k = ds.filter(function (q) { return q > x.d; })[0]; if (!k || total(tune) + k - x.d > LIMIT) return; } else { k = ds.filter(function (q) { return q < x.d; }).pop(); if (!k) return; }
    keep(); x.d = k; blip(x.m, 0.12 * k); edited(); sayPick();
  }
  document.querySelector('.tools').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) act(b.dataset.do); });
  $('grid').addEventListener('keydown', function (e) {
    var k = e.key, d = { ArrowUp: 'up', ArrowDown: 'down', '+': 'long', '=': 'long', '-': 'short', Delete: 'del', Backspace: 'del', Insert: 'add', Enter: 'add' }[k];
    if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); pick = Math.max(0, Math.min(tune.items.length - 1, pick + (k === 'ArrowLeft' ? -1 : 1))); blip(tune.items[pick].m); drawGrid(); sayPick(); }
    else if (d) { e.preventDefault(); act(d); }
  });
  $('grid').addEventListener('pointerdown', function (e) {
    var b = this.getBoundingClientRect(), i = itemAt(e.clientX - b.left); if (i < 0) { pick = -1; drawGrid(); return; }
    var x = tune.items[i]; pick = i;
    var t = 0; for (var j = 0; j <= i; j++) t += tune.items[j].d;
    var edge = pick >= 0 && Math.abs(t * view.k - (e.clientX - b.left)) < Math.min(9, x.d * view.k * 0.3) && x.m !== null;
    var under = x.m !== null && Math.abs((view.hi - x.m + 0.5) * view.r - (e.clientY - b.top)) < Math.max(24, view.r * 1.5);
    drag = { i: i, y: e.clientY, x: e.clientX, m: x.m, d: x.d, edge: edge && under, on: under, kept: false, touch: e.pointerType === 'touch' };
    if (under) { this.setPointerCapture(e.pointerId); }
    blip(x.m); drawGrid(); sayPick(); kick();
  });
  /* a finger on a note moves the note; anywhere else it scrolls the page */
  $('grid').addEventListener('touchstart', function (e) { if (drag && drag.on) e.preventDefault(); }, { passive: false });
  $('grid').addEventListener('pointermove', function (e) {
    if (!drag || !drag.on || drag.m === null) return; var x = tune.items[drag.i];
    if (drag.edge) { var d = Math.max(1, Math.min(16, drag.d + Math.round((e.clientX - drag.x) / view.k))); if (d !== x.d && total(tune) - x.d + d <= LIMIT) { if (!drag.kept) { keep(); drag.kept = true; } x.d = d; drawGrid(); } }
    else { var m = Math.max(Math.max(45, view.lo), Math.min(Math.min(88, view.hi), drag.m + Math.round((drag.y - e.clientY) / view.r))); if (m !== x.m) { if (!drag.kept) { keep(); drag.kept = true; } x.m = m; blip(m, 0.16); drawGrid(); } }
  });
  function drop() { if (!drag) return; var k = drag.kept; drag = null; if (k) edited(); else drawGrid(); }
  $('grid').addEventListener('pointerup', drop); $('grid').addEventListener('pointercancel', drop);

  function hearTune() {
    endCompare(); if (!wake()) return; hushTune();
    var ns = S.study(toRaw(tune)).notes.map(function (n) { return { t: n.t, d: n.d, m: n.m }; });
    var same = made && tuneKey(made.tune) === tuneKey(tune);
    tuneStrings(function () { audition([{ notes: ns, voice: 4, color: '#8e2f2a' }], same ? +$('speed').value : tune.tempo); }, ns);
  }

  function drawReady() {
    var box = $('ready');
    if (!box.firstChild) S.PRESETS.forEach(function (p) { var b = document.createElement('button'); b.type = 'button'; b.textContent = p.name; b.title = p.about; b.dataset.id = p.id; b.onclick = function () { if (writing) return; keep(); tune = presetTune(p); pick = -1; $('wordsay').textContent = ''; drawGrid(); drawReady(); drawChoices(); advise(); write(1, true); bringUp(); }; box.append(b); });
    box.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(tune.id === b.dataset.id)); });
  }
  function drawChoices() {
    [['nv', nv], ['len', len], ['beats', tune.bar]].forEach(function (q) { $(q[0]).querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === String(q[1]))); }); });
    var same = made && made.key === madeKey(tune, nv, len, made.no);
    $('write').textContent = same ? 'Play this fugue' : 'Write the fugue';
  }
  $('nv').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && !writing) { nv = +b.dataset.v; drawChoices(); } });
  $('len').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && !writing) { len = b.dataset.v; drawChoices(); } });
  $('beats').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && !writing && +b.dataset.v !== tune.bar) { keep(); tune.bar = +b.dataset.v; edited(); } });
  $('write').onclick = function () {
    if (writing) return;
    if (made && made.key === madeKey(tune, nv, len, made.no)) { endCompare(); goTo(0); if (wake() && !player.playing) toggle(); }
    else write(1, true);
    bringUp();
  };
  /* another on the tune now playing; whatever is half-changed on the desk stays there */
  function step(d) { if (made && !writing && made.no + d > 0) { nv = made.nv; len = made.len; write(made.no + d, true, made.tune); } }
  $('again').onclick = function () { step(1); };
  $('before').onclick = function () { step(-1); };

  /* ---------- what is weak about a tune ---------- */
  function advise() {
    var box = $('advice'); box.textContent = '';
    var raw = toRaw(tune), ad = S.advise(raw), weak = ad.weight >= 1.5;
    box.classList.toggle('weak', weak);
    function p(t) { var e = document.createElement('p'); e.textContent = t; box.append(e); }
    if (!weak) { var k = S.study(raw).key.name; p('A good tune for a fugue. It is in ' + k + ', it is easy to recognise, and it ends where the next voice can come in.'); return; }
    ad.troubles.slice(0, 2).forEach(function (t) { p(t.say); });
    if (ad.fix) {
      var r = document.createElement('div'), b = document.createElement('button'), s = document.createElement('span'); r.className = 'row'; b.type = 'button'; b.className = 'tool'; b.textContent = 'Make this change';
      s.textContent = 'The smallest change that helps: ' + ad.fix.say.charAt(0).toLowerCase() + ad.fix.say.slice(1);
      b.onclick = function () { keep(); var n = tune.name; tune = fromRaw(ad.fix.raw); pick = -1; edited(); hearTune(); };
      p(s.textContent); r.append(b); box.append(r);
    } else p('The machine will still do its best with it.');
  }

  /* ---------- the keys ---------- */
  var octave = 60, held = [], heard = null, MAP = 'awsedftgyhujkolp;';
  function drawKeys() {
    var box = $('keys'), w = box.getBoundingClientRect().width; if (!w) return; box.textContent = '';
    var whites = Math.max(7, Math.min(17, Math.floor(w / 44))), ww = w / whites, WH = [0, 2, 4, 5, 7, 9, 11], i, fine = matchMedia('(hover: hover)').matches;
    for (i = 0; i < whites; i++) {
      var m = octave + 12 * Math.floor(i / 7) + WH[i % 7]; key(m, 'w', i * ww, ww);
      if ([0, 1, 3, 4, 5].indexOf(i % 7) >= 0 && i < whites - 1) key(m + 1, 'b', (i + 1) * ww - ww * 0.3, ww * 0.6);
    }
    function key(m, c, x, kw) {
      var b = document.createElement('button'), ch = MAP[m - octave]; b.type = 'button'; b.className = c; b.dataset.m = m; b.style.left = x + 'px'; b.style.width = kw + 'px'; b.tabIndex = m === octave ? 0 : -1;
      b.setAttribute('aria-label', S.plain('C C# D Eb E F F# G Ab A Bb B'.split(' ')[m % 12]) + ' ' + (Math.floor(m / 12) - 1));
      if (fine && ch) b.textContent = ch.toUpperCase(); else if (c === 'w' && m % 12 === 0) b.textContent = 'C';
      box.append(b);
    }
  }
  function keyDown(m, id) {
    if (held.some(function (h) { return h.id === id; }) || !wake()) return;
    if (player.playing && heard) { player.pause(); showPlay(); }
    var h = { id: id, m: m, note: bench.note({ voice: 4, m: m, when: actx.currentTime + 0.003, dur: 12, level: 1 }), on: performance.now() };
    held.push(h); paintKeys(); kick();
    if (heard) { heard.ev.push({ m: m, on: h.on, off: h.on + 200 }); h.ev = heard.ev[heard.ev.length - 1]; clearTimeout(heard.timer); $('listensay').textContent = heard.ev.length + (heard.ev.length === 1 ? ' note' : ' notes') + ' heard. Press Done when the tune is finished.'; if (heard.ev.length >= MOST) listen(); }
  }
  function keyUp(id) {
    held = held.filter(function (h) { if (h.id !== id) return true; h.note.stop(); if (h.ev) h.ev.off = performance.now(); return false; }); paintKeys(); kick();
  }
  function paintKeys() { $('keys').querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', held.some(function (h) { return h.m === +b.dataset.m; })); }); }
  $('keys').addEventListener('pointerdown', function (e) { var b = e.target.closest('button'); if (!b) return; e.preventDefault(); b.focus({ preventScroll: true }); if (b.releasePointerCapture && b.hasPointerCapture(e.pointerId)) b.releasePointerCapture(e.pointerId); keyDown(+b.dataset.m, 'p' + e.pointerId); });
  $('keys').addEventListener('pointermove', function (e) {
    var h = held.filter(function (q) { return q.id === 'p' + e.pointerId; })[0]; if (!h) return; var b = document.elementFromPoint(e.clientX, e.clientY); b = b && b.closest('.keys button');
    if (b && +b.dataset.m !== h.m) { keyUp(h.id); keyDown(+b.dataset.m, h.id); }
  });
  ['pointerup', 'pointercancel'].forEach(function (n) { window.addEventListener(n, function (e) { keyUp('p' + e.pointerId); }); });
  $('keys').addEventListener('keydown', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); keyDown(+b.dataset.m, 'k' + b.dataset.m); }
    var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); var n = $('keys').querySelector('[data-m="' + (+b.dataset.m + d) + '"]'); if (n) n.focus(); }
  });
  $('keys').addEventListener('keyup', function (e) { var b = e.target.closest('button'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); keyUp('k' + b.dataset.m); } });
  $('octdown').onclick = function () { octave = Math.max(48, octave - 12); drawKeys(); octs(); };
  $('octup').onclick = function () { octave = Math.min(72, octave + 12); drawKeys(); octs(); };
  function octs() { $('octdown').disabled = octave <= 48; $('octup').disabled = octave >= 72; }

  /* taking down a tune as it is played */
  function listen() {
    var b = $('listen');
    if (!heard) {
      if (writing || !wake()) return; endCompare(); hushTune(); if (player.playing) { player.pause(); showPlay(); }
      heard = { ev: [], timer: 0 }; b.textContent = 'Done'; b.setAttribute('aria-pressed', 'true'); $('listensay').textContent = 'Listening. Play one note at a time, in any rhythm you like.'; return;
    }
    var ev = heard.ev; heard = null; b.textContent = 'Play in a tune'; b.setAttribute('aria-pressed', 'false');
    if (ev.length < 2) { $('listensay').textContent = 'That was too short to be a tune. Press Play in a tune and try again.'; return; }
    var raw = S.fromPlaying(ev), t = 0; raw.notes = raw.notes.filter(function (n) { return n.t + n.d <= LIMIT; });
    keep(); var bar = tune.bar; tune = fromRaw(raw); tune.bar = bar; pick = -1; edited(); hearTune();
    $('listensay').textContent = 'Here is what the machine heard. Mend any note on the grid, then write the fugue.';
  }
  $('listen').onclick = listen;

  var typing = {};
  window.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var tg = e.target, tag = tg.tagName; if (tag === 'INPUT' && tg.type !== 'range' || tag === 'TEXTAREA') return;
    if (e.key === ' ' && tag !== 'BUTTON') { e.preventDefault(); if (!e.repeat) toggle(); return; }
    if (e.key === 'Escape') { endCompare(); return; }
    var i = MAP.indexOf(e.key.toLowerCase()); if (i < 0 || e.repeat) return;
    typing[e.code] = 1; keyDown(octave + i, 'c' + e.code);
  });
  window.addEventListener('keyup', function (e) { if (typing[e.code]) { delete typing[e.code]; keyUp('c' + e.code); } });
  window.addEventListener('blur', function () { held.slice().forEach(function (h) { keyUp(h.id); }); });

  /* ---------- a word becomes a tune ---------- */
  $('wordform').addEventListener('submit', function (e) {
    e.preventDefault(); if (writing) return;
    var raw = S.fromWord($('word').value || $('word').placeholder);
    if (!raw) { $('wordsay').textContent = 'It needs at least two letters from A to Z.'; return; }
    var w = raw.word.toLowerCase(); keep(); tune = fromRaw(raw); tune.name = '\u201c' + w.charAt(0).toUpperCase() + w.slice(1) + '\u201d'; pick = -1;
    var names = raw.notes.slice(0, raw.word.length).map(function (n) { return S.plain(T.noteName(n.s, n.a, false)); });
    $('wordsay').textContent = raw.word.split('').join(' ') + ' becomes ' + names.join(', ') + '. Letters after G start again at A, and vowels are held longer.' + (raw.added ? ' The last note was added to lead home.' : '');
    drawGrid(); drawReady(); drawChoices(); advise(); write(1, true); bringUp();
  });

  /* ---------- the cloth and the strip ---------- */
  var tap = null;
  $('cloth').addEventListener('pointerdown', function (e) { tap = { x: e.clientX, y: e.clientY, at: place(), moved: false, was: player && player.playing }; if (e.pointerType === 'mouse') this.setPointerCapture(e.pointerId); });
  $('cloth').addEventListener('pointermove', function (e) {
    if (!tap) { if (e.pointerType === 'mouse' && made && !writing) { var b = this.getBoundingClientRect(); this.style.cursor = cloth.hit(e.clientX - b.left, e.clientY - b.top, place()) ? 'pointer' : 'crosshair'; } return; }
    if (Math.abs(e.clientX - tap.x) > 7) tap.moved = true;
    if (tap.moved && made && !writing) goTo(tap.at - (e.clientX - tap.x) / cloth.px);
  });
  $('cloth').addEventListener('pointerup', function (e) {
    var t = tap; tap = null; if (!t || t.moved || writing || !made || Math.abs(e.clientY - t.y) > 10) return;
    var b = this.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, at = place(), h = cloth.hit(x, y, at);
    if (h) compare(h); else { endCompare(); goTo(cloth.tickAt(x, at)); }
  });
  $('cloth').addEventListener('pointercancel', function () { tap = null; });
  var sliding = false;
  function slideTo(e) { var b = $('strip').getBoundingClientRect(); if (made && !writing) goTo((e.clientX - b.left) / b.width * made.score.ticks); }
  $('strip').addEventListener('pointerdown', function (e) { sliding = true; this.setPointerCapture(e.pointerId); endCompare(); slideTo(e); });
  $('strip').addEventListener('pointermove', function (e) { if (sliding) slideTo(e); });
  ['pointerup', 'pointercancel'].forEach(function (n) { $('strip').addEventListener(n, function () { sliding = false; }); });
  $('strip').addEventListener('keydown', function (e) {
    if (!made) return; var b = made.score.bar, at = place(), to = { ArrowLeft: Math.ceil(at / b - 1.2) * b, ArrowRight: Math.floor(at / b + 1.01) * b, ArrowDown: Math.ceil(at / b - 1.2) * b, ArrowUp: Math.floor(at / b + 1.01) * b, Home: 0, End: made.score.ticks - b, PageUp: at - 4 * b, PageDown: at + 4 * b }[e.key];
    if (to !== undefined) { e.preventDefault(); goTo(to); }
  });

  $('play').onclick = toggle; $('speed').oninput = function () { speed(); }; $('speed').onchange = remember;
  $('pairplay').onclick = playPair; $('pairclose').onclick = endCompare; $('copy').onclick = copyOut;
  document.addEventListener('visibilitychange', function () { if (document.hidden) { if (raf) { cancelAnimationFrame(raf); raf = 0; } if (player && player.playing) player.pump(); } else kick(); });
  var rs = 0; window.addEventListener('resize', function () { clearTimeout(rs); rs = setTimeout(resize, 80); });

  /* ---------- open with a finished piece ---------- */
  (function begin() {
    var O = window.FugueOpening, p = S.PRESETS.filter(function (x) { return x.id === O.preset; })[0], saved = null;
    tune = presetTune(p); nv = O.voices;
    var key = madeKey(tune, nv, 'full', O.seed); shelf[key] = furnish(O.score, copyTune(tune), nv, 'full', O.seed, key);
    try { saved = JSON.parse(localStorage.getItem('fugue-last') || 'null'); } catch (e) { saved = null; }
    if (saved && A.SOUNDS[saved.sound]) sound = saved.sound;
    drawSounds(); octs(); drawReady();
    front.size(); cloth.size(); show(shelf[key], false);
    var ok = saved && saved.tune && Array.isArray(saved.tune.items) && saved.tune.items.length <= MOST && saved.tune.items.every(function (x) { return x.d >= 1 && x.d <= 16 && x.d % 1 === 0 && (x.m === null || x.m >= 36 && x.m <= 96); }) && saved.tune.items.some(function (x) { return x.m !== null; }) && total(saved.tune) <= LIMIT;
    if (ok && (tuneKey(saved.tune) !== tuneKey(tune) || saved.nv !== nv || saved.no !== no)) {
      /* pick up last visit's tune; the opening piece stays until it is written */
      tune = { bar: saved.tune.bar === 12 ? 12 : 16, tempo: saved.tune.tempo || 84, name: String(saved.tune.name || 'Your tune').slice(0, 40), id: saved.tune.id || null, items: saved.tune.items };
      nv = saved.nv === 4 ? 4 : 3; len = saved.len === 'short' ? 'short' : 'full';
      drawReady(); drawChoices(); advise(); remember();
    }
    resize();
    if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('600 15px Grenze'), document.fonts.load('500 14px Grenze')]).then(function () { cloth.layout(); kick(); }, function () { /* the fallback letters do */ });
  })();
  window.FugueApp = { place: place, cloth: cloth, goTo: goTo, get made() { return made; }, get writing() { return !!writing; }, get player() { return player; }, get tune() { return tune; } };
})();
