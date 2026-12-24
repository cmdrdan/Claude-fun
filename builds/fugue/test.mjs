/* Fugue machine: checks. Run with: node builds/fugue/test.mjs
 *
 * Writes more than a hundred fugues on very different tunes, awkward ones included,
 * and has checker.js read every one of them. checker.js shares no code with the
 * composer. The checker itself is tested first, by breaking a good score on purpose.
 * The work is shared between a few worker threads. Most of the odd tunes get the short
 * kind of fugue to save time: FUGUE_ALL=1 writes every one at full length (a few minutes),
 * FUGUE_QUICK=1 does only every fourth tune.
 */
import { createRequire } from 'node:module';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
const require = createRequire(import.meta.url);
const T = require('./theory.js'), S = require('./subject.js'), C = require('./composer.js'), K = require('./checker.js'), W = require('./tell.js'), Abc = require('./abc.js'), Snd = require('./sound.js'), Open = require('./opening.js');

/* ---------- tunes ---------- */
function rng(seed) { let s = seed | 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 11];
function tune(kind, seed) {
  const r = rng(seed * 97 + kind.length * 13), pick = a => a[Math.floor(r() * a.length)];
  const bar = r() < 0.2 ? 12 : 16, tonic = 55 + Math.floor(r() * 12), sc = r() < 0.5 ? MAJ : MIN, at = d => tonic + 12 * Math.floor(d / 7) + sc[((d % 7) + 7) % 7];
  const notes = []; let t = 0;
  if (kind === 'walk') { let d = pick([0, 4, 0]); const n = 6 + Math.floor(r() * 8); for (let i = 0; i < n; i++) { const dur = pick([2, 2, 2, 4, 4, 1, 1, 6]); for (const x of dur === 1 ? [1, 1] : [dur]) { notes.push({ t, d: x, m: at(d) }); t += x; d += pick([1, -1, 1, -1, 2, -2, 3, -3, -4]); if (d > 9) d -= 3; if (d < -3) d += 3; } } notes.push({ t: Math.ceil(t / 4) * 4, d: 4, m: at(pick([0, 2, 4])) }); }
  else if (kind === 'jagged') { const n = 5 + Math.floor(r() * 7); for (let i = 0; i < n; i++) { const dur = pick([2, 4, 3, 1, 2]); notes.push({ t, d: dur, m: Math.round(tonic + r() * 16) }); t += dur; } }
  else if (kind === 'half steps') { let m = tonic + 7; const n = 6 + Math.floor(r() * 6); for (let i = 0; i < n; i++) { notes.push({ t, d: pick([2, 4, 4]), m }); t += notes[i].d; m += pick([-1, -1, -1, 1, 3, -2]); } }
  else if (kind === 'few') { const n = 2 + Math.floor(r() * 2); for (let i = 0; i < n; i++) { const d = pick([4, 8, 2]); notes.push({ t, d, m: at(Math.floor(r() * 7)) }); t += d; } }
  else if (kind === 'one note') { for (let i = 0; i < 8; i++) { notes.push({ t, d: 2, m: tonic + (i === 5 ? pick([1, 2, 3]) : 0) }); t += 2; } }
  else if (kind === 'scale') { const up = r() < 0.5; for (let i = 0; i < 8; i++) { notes.push({ t, d: 2, m: at(up ? i : 7 - i) }); t += 2; } }
  else if (kind === 'off beat') { t = pick([0, 1, 2, 3]); let d = 0; for (let i = 0; i < 7; i++) { const dur = pick([3, 3, 1, 2, 5, 4]); notes.push({ t, d: dur, m: at(d) }); t += dur; d += pick([1, -1, 2, -2, 4]); if (d > 8) d -= 5; } }
  else if (kind === 'long') { let d = 0; while (t < bar * 4 - 4) { const dur = pick([4, 4, 2, 2, 8]); notes.push({ t, d: dur, m: at(d) }); t += dur; d += pick([1, -1, 2, -2, -1]); if (d > 8) d -= 3; if (d < -3) d += 3; } notes.push({ t, d: 4, m: at(0) }); }
  else if (kind === 'gaps') { let d = 0; for (let i = 0; i < 6; i++) { const dur = pick([2, 4, 2]); notes.push({ t, d: dur, m: at(d) }); t += dur + pick([0, 0, 2, 4]); d += pick([1, 2, -1, -2, 3]); } }
  else if (kind === 'mended') {
    /* flung over the whole keyboard, then mended by taking the page's advice until it has none left */
    for (let i = 0; i < 8; i++) { notes.push({ t, d: i % 3 === seed % 3 ? 4 : 2, m: 45 + Math.floor(r() * 43) }); t = notes[i].t + notes[i].d; }
    let raw = { bar, notes }; for (let i = 0; i < 6; i++) { const f = S.advise(raw).fix; if (!f) break; raw = { bar, notes: f.raw.notes }; } return raw;
  }
  else if (kind === 'off the grid beat') return { bar: 16, notes: [[0, 1, 72], [1, 2, 70], [3, 2, 67], [5, 2, 74], [7, 2, 74], [9, 2, 71], [11, 2, 79], [13, 2, 75]].map(([t, d, m]) => ({ t, d, m })) };
  return { bar, notes };
}
const jobs = [];
S.PRESETS.forEach((p, i) => { for (const nv of [3, 4]) jobs.push({ kind: 'ready-made', what: i, nv, seed: 1 }); if (i < 4 || process.env.FUGUE_ALL) jobs.push({ kind: "ready-made", what: i, nv: i % 2 ? 3 : 4, seed: 2 }); });
for (const k of ['walk', 'jagged', 'half steps', 'few', 'one note', 'scale', 'off beat', 'long', 'gaps']) for (let s = 1; s <= (k === 'walk' ? 18 : k === 'one note' || k === 'scale' ? 4 : 9); s++) jobs.push({ kind: k, what: s, nv: 3 + s % 2, seed: 1, length: process.env.FUGUE_ALL ? undefined : s % 4 ? 'short' : undefined });
jobs.push({ kind: 'off the grid beat', what: 1, nv: 3, seed: 1 });
for (let s = 1; s <= 8; s++) jobs.push({ kind: 'mended', what: s, nv: 3 + s % 2, seed: 1, length: process.env.FUGUE_ALL ? undefined : 'short' });
'winter holiday music cabbage machine snow organ rhythm quiz aa lantern zebra thunderstorm pencil jazz'.split(' ').forEach((w, i) => jobs.push({ kind: 'word', what: w, nv: 3 + i % 2, seed: 1, length: process.env.FUGUE_ALL || i < 3 ? undefined : 'short' }));
const raws = j => j.kind === 'ready-made' ? S.tuneOf(S.PRESETS[j.what]) : j.kind === 'word' ? S.fromWord(j.what) : tune(j.kind, j.what);
const digest = sc => JSON.stringify([sc.voices.map(v => v.notes.map(n => [n.t, n.d, n.s, n.a])), sc.entries.map(e => [e.voice, e.form, e.start]), sc.sections.map(s => [s.name, s.start, s.end])]);

function one(j) {
  const raw = raws(j), opts = { voices: j.nv, seed: j.seed, length: j.length }, t0 = performance.now();
  const sc = C.compose(raw, opts), ms = performance.now() - t0, out = { j, ms, ok: sc.ok, bad: [] };
  if (!sc.ok) { out.bad.push('no fugue: ' + sc.log.slice(-2).join(', ')); return out; }
  const r = K.check(sc), forms = {}; sc.entries.forEach(e => { forms[e.form] = (forms[e.form] || 0) + 1; });
  for (const k of ['parallels', 'clashes', 'range', 'entries', 'end', 'time', 'leaps']) if (r[k].length) out.bad.push(k + ' ' + JSON.stringify(r[k][0]));
  Object.assign(out, { notes: r.notes, beats: r.beats, half: r.halfClashes.length, cross: r.crossings, bars: sc.ticks / sc.bar, stretto: !!sc.didStretto, tight: !!sc.didTight, slow: !!sc.didSlow, inverted: !!forms.inverted, companion: !!forms.companion, pedal: sc.sections.some(s => s.name === 'pedal' || s.meta && s.meta.pedal), tonal: sc.study.answer.type === 'tonal' });
  /* the exposition: every voice has the tune once, tune and answer by turns */
  const ex = sc.entries.filter(e => e.form !== 'companion').slice(0, j.nv);
  if (new Set(ex.map(e => e.voice)).size !== j.nv) out.bad.push('a voice never entered');
  if (ex.some((e, i) => e.form !== (i % 2 ? 'answer' : 'subject'))) out.bad.push('tune and answer do not take turns');
  /* what the page says: gap-free, and true about how many voices overlap */
  const m = W.tell(sc); if (!m.length || m[0].t !== 0 || m.some((x, i) => !x.say || /undefined|NaN|null/.test(x.say) || x.end <= x.t || m[i + 1] && m[i + 1].t !== x.end)) out.bad.push('the telling has a hole');
  const rows = W.parts(sc); if (rows.some(x => /undefined|NaN/.test(x.say + x.name))) out.bad.push('the plan has a hole');
  /* the text copy holds the same notes */
  const back = Abc.read(Abc.write(sc), sc.home.sig), plain = v => v.map(n => [n.t, n.d, n.s, n.a].join()).join(' ');
  if (sc.voices.some((v, i) => plain(v.notes) !== plain(back[i]))) out.bad.push('the text copy differs');
  /* the performance: every note sounds, in order, and none outlasts its place */
  const pf = Snd.perform(sc, 84); if (pf.notes.length !== r.notes || pf.notes.some(n => !(n.dur > 0.03) || n.t + n.dur > pf.time(n.tick + n.d) + 1e-6)) out.bad.push('performance');
  if (j.again && digest(C.compose(raws(j), opts)) !== digest(sc)) out.bad.push('not repeatable');
  if (j.other && digest(C.compose(raws(j), { voices: j.nv, seed: j.seed + 1 })) === digest(sc)) out.bad.push('another is the same');
  return out;
}

if (!isMainThread) { parentPort.on('message', j => parentPort.postMessage(one(j))); }
else {
  let failed = 0; const say = (ok, t) => { if (!ok) failed++; console.log((ok ? 'ok    ' : 'FAIL  ') + t); };
  const quick = !!process.env.FUGUE_QUICK, list = jobs.map((j, i) => Object.assign(j, { again: i % 12 === 0, other: i % 18 === 0 })).filter((j, i) => !quick || i % 4 === 0);

  /* 1. the checker finds every kind of mistake put in on purpose */
  const good = () => JSON.parse(JSON.stringify(Open.score));
  say(K.check(good()).errors === 0, 'the opening fugue passes the checker');
  const spoil = {
    parallels: s => { /* make two voices move together in octaves */ const [a, b] = [s.voices[0].notes, s.voices[1].notes]; const t = a.findIndex((n, i) => i > 40 && n.d >= 2); const x = a[t]; b.length = b.findIndex(n => n.t >= x.t - 2 || n.t + n.d > x.t - 2); b.push({ t: x.t - 2, d: 2, s: a[t - 1].s - 7, a: a[t - 1].a }, { t: x.t, d: x.d, s: x.s - 7, a: x.a }); a[t - 1].d = 2; a[t - 1].t = x.t - 2; a.splice(0, t - 1); s.entries = []; },
    range: s => { s.voices[2].notes[9].s -= 21; }, entries: s => { s.voices[0].notes[3].s += 2; },
    end: s => { s.voices[2].notes.at(-1).s += 1; }, time: s => { s.voices[1].notes[8].d += 3; }, leaps: s => { const n = s.voices[0].notes.filter(x => !x.tag || x.tag === null); n[10].s += 9; }
  };
  for (const k in spoil) { const s = good(); spoil[k](s); say(K.check(s)[k].length > 0, 'the checker notices spoiled ' + k); }
  { let seen = 0; for (let i = 0; i < 40; i++) { const s = good(), ns = s.voices[1].notes, n = ns[20 + i * 2]; n.s += 1; const r = K.check(s); if (r.clashes.length + r.parallels.length + r.entries.length + r.leaps.length) seen++; } say(seen >= 24, 'moving one middle note by a step is caught ' + seen + ' times out of 40 (some such moves are lawful)'); }

  /* 2. small parts */
  { const d = digest(C.compose(S.tuneOf(S.PRESETS.find(p => p.id === Open.preset)), { voices: Open.voices, seed: Open.seed })); say(d === digest(Open.score), 'the page opens with exactly what the composer writes'); }
  { const st = S.study({ bar: 16, notes: S.parseTune('C4:4 G4:4 E4:4 C4:4') }), a = S.place(st, 'answer', st.key, 4).map(n => T.mod(n.s, 7)); say(st.answer.type === 'tonal' && a.join() === '4,0,6,4', 'C G E C is answered G C B G: the opening bends to stay in one key'); }
  { const st = S.study({ bar: 16, notes: S.parseTune('C4:4 D4:4 E4:4 F4:4 E4:4 D4:4 C4:4') }); say(st.answer.type === 'real', 'a tune that never leans on the fifth is answered note for note'); }
  { const want = [4, 2, 2, 4, 2, 2, 4], on = []; let t = 1000; const r = rng(5), ev = [60, 62, 64, 65, 64, 62, 60].map((m, i) => { const e = { m, on: t + (r() - 0.5) * 24, off: t + want[i] * 120 }; t += want[i] * 140; return e; }); const h = S.fromPlaying(ev); say(h.notes.map(n => n.d).join() === '4,2,2,4,2,2,4', 'a tune played with an unsteady hand is taken down in the right rhythm'); }
  { let n = 0, better = 0; for (const k of ['jagged', 'few', 'one note', 'scale', 'half steps']) for (let s = 1; s < 12; s++) { const ad = S.advise(tune(k, s)); if (ad.weight < 1.5) continue; n++; if (ad.troubles.length && ad.troubles.every(x => x.say.length > 15) && (!ad.fix || ad.fix.weight < ad.weight)) better++; } say(n > 30 && better === n, n + ' weak tunes: each is told why in words, and each suggested change makes it stronger'); }

  /* 3. the fugues */
  const N = Math.max(2, Math.min(6, os.cpus().length)), results = []; let next = 0; const t0 = Date.now();
  await Promise.all(Array.from({ length: N }, () => new Promise((done, bad) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: 1 }), give = () => { if (next < list.length) w.postMessage(list[next++]); else { w.terminate(); done(); } };
    w.on('message', r => { results.push(r); give(); }); w.on('error', bad); give();
  })));
  const bad = results.filter(r => r.bad.length), sum = k => results.reduce((a, r) => a + (r[k] || 0), 0), pct = k => { const n = results.filter(r => r[k]).length; return n + ' of ' + results.length; };
  bad.forEach(r => console.log('      ' + r.j.kind + ' ' + r.j.what + ', ' + r.j.nv + ' voices: ' + r.bad.join('; ')));
  say(bad.length === 0, results.length + ' fugues written and checked: ' + sum('notes') + ' notes, ' + sum('bars') + ' bars');
  if (!quick) say(results.length >= 100, 'at least a hundred different tunes');
  for (const [k, t] of [['parallels', 'no parallel fifths or octaves'], ['clashes', 'no clash on a beat left unprepared or unresolved'], ['range', 'every voice in its range'], ['entries', 'every marked entry really is the tune, moved, bent, turned or stretched as marked'], ['end', 'every piece ends on the home chord'], ['time', 'the bars add up'], ['leaps', 'no awkward leaps outside the given tune'], ['not repeatable', 'the same tune and number give the same fugue'], ['another', '"Write another" gives a different one'], ['the te', 'words and text copy match the notes']])
    say(!results.some(r => r.bad.some(b => b.startsWith(k))), t);
  const ms = results.map(r => r.ms).sort((a, b) => a - b);
  const full = results.filter(r => !r.j.length).length;
  console.log('\nWhat the tunes allowed (' + full + ' at full length, ' + (results.length - full) + ' short):');
  console.log('  overlap (stretto)        ' + pct('stretto') + ', with a second, closer one in ' + results.filter(r => r.tight).length + ' of the ' + full + ' full ones');
  console.log('  tune at half speed       ' + results.filter(r => r.slow).length + ' of the ' + full + ' full ones'); console.log('  tune upside down         ' + pct('inverted')); console.log('  steady companion         ' + pct('companion'));
  console.log('  long held low note       ' + pct('pedal')); console.log('  bent (tonal) answers     ' + pct('tonal'));
  console.log('  loose clashes between the beats (not against the stated rules): ' + sum('half') + '; beats with neighbouring voices crossed: ' + sum('cross') + ' of ' + sum('beats'));
  console.log('  time per fugue: middle ' + Math.round(ms[ms.length >> 1]) + ' ms, longest ' + Math.round(ms.at(-1)) + ' ms (' + N + ' at once; all in ' + Math.round((Date.now() - t0) / 1000) + ' s)');
  console.log(failed ? '\n' + failed + ' checks failed' : '\nAll checks passed'); process.exit(failed ? 1 : 0);
}
