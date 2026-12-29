/* Music, and not much of it. All of it is made of one old tune, the one that Mr Latch hummed: a few bars at a time, in the valley, now and then, on a harp, a pipe and a low bow.
   The last eight bars are never played, until he has the whole of it back. If the machine keeps it, the valley hears what a machine makes of it.

   Music.play(name)      'sight' 'dawn' 'day' 'dusk' 'night' 'wood' 'whole': starts one at once, if there is an ear to hear it
   Music.stop(secs)      lets go of it
   Music.tape(name, end) the same on a tape, for measuring
   Nothing is recorded. The notes are made by the browser's own oscillators while they sound, so that they cost the picture nothing. */
(function (root) {
'use strict';
const G = root.Game, S = root.Sound, L = root.Land; if (!G || !S || !S.tune) return; const F = G.flags, { TUNE, UNDER, hz, LEFT } = S.tune, rnd = Math.random, r2 = (a, b) => a + (b - a) * rnd(), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/* ---------- three players and a room ---------- */
class Band {
  constructor(c, out) {
    this.c = c; const wave = l => { const re = new Float32Array(l.length + 1), im = new Float32Array(l.length + 1); l.forEach((v, i) => (im[i + 1] = v)); return c.createPeriodicWave(re, im); };
    this.waves = { harp: wave(Array.from({ length: 18 }, (_, i) => Math.abs(Math.sin((i + 1) * Math.PI * .17)) / Math.pow(i + 1, 1.05))), box: wave([1, .12, .02, .30, .02, .01, .10]), pipe: wave([1, .20, .11, .035, .02, .008]), bow: wave(Array.from({ length: 22 }, (_, i) => (1 + .5 * Math.cos(i * 1.9)) / Math.pow(i + 1, 1.15))) };
    const n = c.createBuffer(1, c.sampleRate, c.sampleRate), x = n.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = rnd() * 2 - 1; this.air = n;
    /* the room is the valley: soft, and longer than anything near by */ const b = this.hall = c.createBuffer(2, Math.ceil(c.sampleRate * 2.3), c.sampleRate); for (let ch = 0; ch < 2; ch++) { const y = b.getChannelData(ch); let q = 0; for (let i = 0; i < y.length; i++) { const t = i / c.sampleRate, k = .55 - .42 * Math.min(1, t / 1.2); q += (rnd() * 2 - 1 - q) * k; y[i] = q * Math.min(1, t / .03) * Math.exp(-t * 2.7) * Math.min(1, (y.length - i) / 2000); } }
    this.to = out;
  }
  /* every air has a tap and a room of its own, so that one can be let go of while the next begins */
  open(level) { const c = this.c, v = c.createConvolver(); v.buffer = this.hall; this.out = c.createGain(); this.out.gain.value = level; this.wet = c.createGain(); this.wet.gain.value = .85; this.wet.connect(v); v.connect(this.out); this.out.connect(this.to); return this.out; }
  osc(w, f, cents, t, end, to) { const o = this.c.createOscillator(); o.setPeriodicWave(this.waves[w]); o.frequency.value = f; o.detune.value = cents; o.connect(to); o.start(t); o.stop(end); return o; }
  /* a voice ends in here: loudness, side, and how much of the room is in it */
  end(g, pan, wet) { let n = g; if (this.c.createStereoPanner) { n = this.c.createStereoPanner(); n.pan.value = clamp(pan, -.6, .6); g.connect(n); } n.connect(this.out); const w = this.c.createGain(); w.gain.value = wet; n.connect(w); w.connect(this.wet); }
  hiss(t, d, f, q, v, to) { const s = this.c.createBufferSource(), b = this.c.createBiquadFilter(), g = this.c.createGain(); s.buffer = this.air; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.03, d * .3)); g.gain.setTargetAtTime(0, t + d * .6, d * .16); s.connect(b); b.connect(g); g.connect(to); s.start(t, rnd() * .9); s.stop(t + d * 1.7); }
  play(kind, t, f, d, v, pan) {
    const c = this.c, g = c.createGain(), a = g.gain; a.setValueAtTime(0, t);
    if (kind === 'harp' || kind === 'box') { const box = kind === 'box', tau = box ? clamp(.42 * Math.pow(440 / f, .5), .16, .6) : clamp(.78 * Math.pow(220 / f, .5), .28, 1.15), end = t + tau * 6.5, q = c.createBiquadFilter(); q.type = 'lowpass'; q.Q.value = .3; q.frequency.setValueAtTime(Math.min(11000, box ? f * 12 : f * 6 + 1100), t); q.frequency.setTargetAtTime(Math.min(8000, f * 1.8 + 260), t + .01, box ? .5 : .17); this.osc(kind, f, box ? 0 : -2.4, t, end, q); if (!box) this.osc(kind, f, 2.4, t, end, q); q.connect(g); a.linearRampToValueAtTime(v * (box ? .5 : .28), t + .004); a.setTargetAtTime(0, t + .008, tau); this.hiss(t, .014, box ? 5200 : Math.min(3200, f * 4), 1.2, v * .10, g); this.end(g, pan, box ? .12 : .30); }
    else if (kind === 'pipe') { const end = t + d + .45, o = this.osc('pipe', f, 0, t, end, g), w = c.createOscillator(), wg = c.createGain(); o.detune.setValueAtTime(-28, t); o.detune.linearRampToValueAtTime(0, t + .07); w.frequency.value = r2(4.5, 5.1); wg.gain.setValueAtTime(0, t); wg.gain.linearRampToValueAtTime(d > .5 ? 9 : 2, t + Math.max(.3, d * .6)); w.connect(wg); wg.connect(o.detune); w.start(t); w.stop(end); a.linearRampToValueAtTime(v * .30, t + .06); a.linearRampToValueAtTime(v * .25, t + Math.max(.09, d * .7)); a.setTargetAtTime(0, t + d * .94, .055); this.hiss(t, .06, f * 2.6, 1, v * .5, g); this.hiss(t + .02, d, f * 2, .9, v * .16, g); this.end(g, pan, .42); }
    else { /* bow, and pad, which is two of them and slow */ const pad = kind === 'pad', up = pad ? Math.min(1.1, d * .4) : Math.min(.16, d * .3), end = t + d + (pad ? 1.6 : .6), q = c.createBiquadFilter(), e = c.createBiquadFilter(), w = c.createOscillator(), wg = c.createGain(); q.type = 'lowpass'; q.Q.value = .5; q.frequency.setValueAtTime(pad ? 420 : 700, t); q.frequency.linearRampToValueAtTime(pad ? 900 : 1500, t + up * 1.3); q.frequency.linearRampToValueAtTime(pad ? 520 : 900, t + d); e.type = 'peaking'; e.frequency.value = 430; e.Q.value = 1.4; e.gain.value = 5; const l = pad ? [-5, 4.4] : [0]; w.frequency.value = r2(4.7, 5.4); wg.gain.setValueAtTime(0, t); wg.gain.linearRampToValueAtTime(pad ? 3 : 8, t + up + .3); w.connect(wg); for (const x of l) wg.connect(this.osc('bow', f, x, t, end, q).detune); w.start(t); w.stop(end); q.connect(e); e.connect(g); a.linearRampToValueAtTime(v * (pad ? .085 : .20), t + up); a.linearRampToValueAtTime(v * (pad ? .075 : .16), t + d * .8); a.setTargetAtTime(0, t + d * .9, pad ? .38 : .09); this.end(g, pan, .34); }
  }
}

/* ---------- the airs: lists of [seconds, player, pitch, length, loudness, side] ---------- */
const NAMES = [2, 3, 4, 5, 6].flatMap(o => ['C', 'D', 'E', 'F', 'G', 'A', 'B'].map(n => n + o)), CHORD = { D: 'DFA', F: 'FAC', G: 'GBD', C: 'CE', A: 'ACE', E: 'EG' };
/* the notes of a chord, upwards from its root; two of the chords have no fifth, because in this old tuning it would be sour */
const chord = root0 => NAMES.slice(NAMES.indexOf(root0)).filter(n => CHORD[root0[0]].includes(n[0])).map(n => hz(n));
const side = f => clamp(Math.log2(f / 293) * .25, -.35, .35), human = v => v * r2(.88, 1.04);
function piece() {
  const l = [], put = (t, kind, f, d, v, pan) => l.push([Math.max(0, t + r2(-.012, .012)), kind, f, d, human(v), pan === undefined ? side(f) : pan]);
  return { l, put,
    sing(i, j, t, beat, kind, v, k = 1, o = {}) { for (let b = i; b <= j; b++) { let at = t; const last = b === j, slow = last ? 1.10 : 1; TUNE[b].forEach(([n, d], q) => { const f = hz(n) * k; put(at, kind, f, d * beat * slow * (kind === 'harp' ? 1 : last && q === TUNE[b].length - 1 ? 1.25 : .98), v * (q ? .84 : 1), o.pan); if (o.echo && d >= 1) put(at + beat * .5 * d, 'harp', f * 2, 1, v * .30); at += d * beat * slow; }); t = at; } return t; },
    under(i, t, beat, how, v) { const c = chord(UNDER[i]); for (const [b, k, w] of how) put(t + b * beat, 'harp', c[Math.min(k, c.length - 1)], 1, v * w); },
    hold(name, t, d, v) { put(t, 'pad', hz(name), d, v, r2(-.25, .25)); },
    roll(names, t, gap, v) { names.split(' ').forEach((n, i) => put(t + i * gap, 'harp', hz(n), 1, v * (.8 + .05 * i))); },
    done(secs) { l.sort((a, b) => a[0] - b[0]); return { list: l, secs }; } };
}
const LILT = [[0, 0, 1], [1, 1, .6], [1.5, 2, .5], [2, 1, .55]], SLOW = [[0, 0, 1], [1, 1, .6], [2, 2, .6]], FLOW = [[0, 0, 1], [.5, 1, .55], [1, 2, .6], [1.5, 3, .55], [2, 2, .55], [2.5, 1, .45]];
const AIRS = {
  /* something seen for the first time */
  sight() { const p = piece(), b = .58; p.hold('D3', 0, 4.4, .9); p.hold('A3', .5, 3.9, .8); p.roll('D3 A3 D4 F4 A4 D5 F5 A5', .9, .11, .62); let t = 2.3; for (let i = 0; i < 4; i++) { p.under(i, t + i * 3 * b, b, FLOW, .55); if (i) p.hold(UNDER[i], t + i * 3 * b - .15, 3 * b + .3, .9); } p.sing(0, 3, t, b, 'pipe', .85); t = p.sing(0, 3, t, b, 'bow', .5, .5, { pan: -.2 }); for (const i of [6, 7]) { p.under(i, t, b, i === 7 ? SLOW : FLOW, .5); p.hold(UNDER[i], t - .1, 3 * b + .5, .8); t = p.sing(i, i, t, i === 7 ? b * 1.1 : b, 'pipe', .75); } p.roll('D3 A3 D4 A4 D5', t - 2 * b, .14, .5); return p.done(t + 3.4); },
  dawn() { const p = piece(), b = .72; let t = 3 * b; p.hold('D3', 0, 6 * b, .7); p.hold('A3', 1.2, 5 * b, .5); for (let i = 1; i < 8; i++) { const at = t + (i + (i > 3 ? 1 : 0)) * 3 * b; if (i > 1) p.under(i, at, b, i > 4 ? LILT : SLOW, .42); if (i > 1) p.hold(UNDER[i], at - .2, 3 * b + .5, .7); } p.sing(0, 3, t, b, 'pipe', .75); t = p.sing(4, 7, t + 15 * b, b, 'pipe', .7); p.roll('D3 A3 D4 F4 A4', t - 1.6 * b, .17, .42); return p.done(t + 3.2); },
  day() { const p = piece(), b = .47; let t = 0; p.under(0, t, b, LILT, .55); t += 3 * b; for (let i = 8; i < 16; i++) p.under(i, t + (i - 8) * 3 * b + (i > 11 ? .1 * b : 0), b, LILT, .5); t = p.sing(8, 11, t, b, 'harp', .8); p.hold('D3', t, 6 * b, .6); p.hold('A2', t + 6 * b, 6 * b, .6); t = p.sing(12, 15, t, b, 'pipe', .7); p.roll('D4 A4 D5', t - b, .12, .4); return p.done(t + 2.8); },
  dusk() { const p = piece(), b = .78; let t = 0; p.hold('D3', 0, 4 * b, .6); t += 2 * b; for (let i = 4; i < 8; i++) p.under(i, t + (i - 4) * 3 * b, b, SLOW, .5); t = p.sing(4, 7, t, b, 'bow', .85, .5, { pan: -.15 }); for (let i = 12; i < 16; i++) { p.under(i, t + (i - 12) * 3 * b, b, SLOW, .42); p.hold(UNDER[i], t + (i - 12) * 3 * b - .2, 3 * b + .5, .6); } t = p.sing(12, 15, t, b, 'pipe', .5, .5); p.roll('D3 A3 D4', t - 1.5 * b, .2, .4); return p.done(t + 3.4); },
  night() { const p = piece(), b = .95; p.hold('D3', 0, 5 * b, .4); let t = 2 * b; for (let i = 4; i < 8; i++) p.under(i, t + (i - 4) * 3 * b, b, [[0, 0, 1]], .38); t = p.sing(4, 7, t, b, 'harp', .52, 1, { echo: 1 }); p.hold('D3', t - 2 * b, 3, .35); return p.done(t + 3.4); },
  /* under big trees, and by old bones: less of it, and lower */
  wood() { const p = piece(), b = .96; p.hold('A2', 0, 7 * b, .8); p.hold('D3', 1, 6 * b, .7); let t = 2 * b; p.sing(4, 4, t, b, 'pipe', .5, .5); p.put(t + 3 * b, 'harp', hz('D3'), 1, .4); t += 5 * b; p.sing(5, 5, t, b, 'pipe', .5, .5); p.hold('G3', t - .3, 4 * b, .6); t += 5 * b; p.hold('A2', t - .4, 6 * b, .8); p.hold('E3', t, 5 * b, .5); t = p.sing(13, 13, t, b, 'bow', .5, .5); t = p.sing(15, 15, t, b, 'pipe', .45, .5); p.put(t - 2 * b, 'harp', hz('D3'), 1, .4); p.put(t - 1.2 * b, 'harp', hz('A3'), 1, .3); return p.done(t + 3.2); },
  /* all the bars that nobody else had: only when he has it back */
  whole() { const p = piece(), b = .60; let t = 0; p.hold('D3', 0, 3 * b, .7); p.under(16, t, b, SLOW, .5); t += 3 * b; for (let i = 16; i < 24; i++) { const at = t + (i - 16) * 3 * b + (i > 19 ? .3 * b : 0); p.under(i, at, b, i === 23 ? SLOW : FLOW, .5); p.hold(UNDER[i], at - .15, 3 * b + .35, .7); } t = p.sing(16, 19, t, b, 'pipe', .8); p.sing(20, 23, t, b, 'bow', .5, .5, { pan: -.2 }); t = p.sing(20, 23, t, b, 'pipe', .8); p.roll('D3 A3 D4 F4 A4 D5', t - 2 * b, .13, .5); return p.done(t + 3.4); },
};
/* what is left of an air after the story: whole, or gone through a machine, or with holes in it */
function air(name, end) { const a = AIRS[name](); if (end === 'taken') { /* every note as loud as the last, on the beat, tuned by a rule, and no breath in it */ const o = []; for (const [t, k, f, d, v] of a.list) if (k !== 'pad') o.push([Math.round(t / .06) * .06, 'box', 440 * Math.pow(2, Math.round(12 * Math.log2(f / 440)) / 12) * (f < 380 ? 2 : 1), d, k === 'harp' ? .34 : .62, 0]); a.list = o; } else if (end === 'broken') { const gone = LEFT.join('').split('').filter(c => c === '0' || c === '1').map(c => c === '0'); a.list = a.list.filter(([, k], i) => k === 'pad' || !(gone[(i * 7) % gone.length] || rnd() < .10)); } return a; }

/* ---------- when ---------- */
const LEVEL = .105, heard = []; let band = null, now = null, since = 0, gap = 20, begun = 0;
function play(name) { const E = S.ear; if (!E || !AIRS[name]) return null; stop(.8); if (!band || band.c !== E.ctx) band = new Band(E.ctx, E.music); now = { name, ...air(name, F.ending), i: 0, t0: E.ctx.currentTime + .15, out: band.open(LEVEL) }; heard.push(name); if (heard.length > 60) heard.shift(); ahead(); return now; }
function over(secs) { const o = now.out; now = null; since = 0; gap = r2(130, 250); setTimeout(() => o.disconnect(), secs * 1000 + 700); }
function stop(secs = 1.5) { if (!now) return; const c = S.ear.ctx, g = now.out.gain; g.cancelScheduledValues(c.currentTime); g.setTargetAtTime(0, c.currentTime, secs / 3.5); over(secs); }
/* the notes of the next second and a half are laid ready; it goes on while a page is open, and waits when the window is hidden, because then the clock of the sound waits too */
function ahead() { if (!now) return; const t = S.ear.ctx.currentTime; while (now.i < now.list.length && now.t0 + now.list[now.i][0] < t + 1.5) { const [at, ...n] = now.list[now.i++]; if (now.t0 + at > t - .05) band.play(n[0], Math.max(t + .005, now.t0 + at), ...n.slice(1)); } if (t > now.t0 + now.secs) over(1); }
setInterval(() => { try { ahead(); } catch (e) { now = null; Music.fault = String(e && e.stack || e); } }, 150);

const SIGHTS = [['valley', 30, 173, 14, 'sight'], ['castle', 104, -90, 30, 'sight'], ['bones', -109, 35, 21, 'wood'], ['stones', -60, 160, 15, 'wood'], ['wood', -110, -20, 32, 'wood'], ['house', -45, -80, 15, 'night'], ['mill', -38, 46, 12, 'day'], ['farm', 78, 146, 19, 'day'], ['orchard', 52, 46, 13, 'day'], ['quarry', 70, -88, 15, 'dusk']];
/* what would play here and now; '' is nothing */
function fits() { const m = G.me, h = G.hourNow() % 24, trees = L.kindAt ? L.kindAt(3, m.x, m.z) : 0; if (trees > .5 && rnd() < .6) return 'wood'; if (F.ending === 'back' && h > 6 && h < 20 && rnd() < .4) return 'whole'; return h < 5 || h >= 21.5 ? 'night' : h < 8.5 ? 'dawn' : h < 17 ? 'day' : 'dusk'; }
/* not while you are at something, not under a roof, not over somebody's fiddle, and not when an ending has its own */
function apart(E) { const m = G.me, f = E.loops.some(l => l.kind === 'fiddle' && l.o.v > .01 && Math.hypot(l.o.x - m.x, l.o.z - m.z) < 42); return !!(E.tune || E.quiet < .6 || (root.Ringing && root.Ringing.loud) || !G.look.music || (G.mode && !G.mode.walk) || m.zone || (G.parts.roofed && G.parts.roofed()) || f); }
G.every(dt => { const E = S.ear; if (!E || !G.started || E.ctx.state !== 'running') return; begun += dt; if (apart(E)) { if (now) stop(E.tune ? .8 : 2.4); return; } if (now) return; since += dt; const m = G.me, seen = F.airs || (F.airs = {}); if (begun > 4) for (const [id, x, z, r, a] of SIGHTS) if (!seen[id] && Math.hypot(m.x - x, m.z - z) < r && (id === 'valley' || since > 24)) { seen[id] = 1; play(a); return; } if (since > gap) play(fits()); });
async function tape(name, end) { const a = air(name, end), c = new OfflineAudioContext(2, Math.ceil(a.secs * 48000), 48000), up = c.createGain(); up.gain.value = Math.pow(10, 3 / 20); up.connect(c.destination); const b = new Band(c, up); b.open(LEVEL); for (const [t, ...n] of a.list) b.play(n[0], t + .02, ...n.slice(1)); const r = await c.startRendering(); r.notes = a.list; return r; }
const Music = root.Music = { play, stop, tape, air, fits, names: Object.keys(AIRS), heard, SIGHTS, fault: null, get now() { return now; }, get gap() { return gap; }, apart: () => apart(S.ear), hurry() { since = 1e4; begun = 10; } };
})(typeof window !== 'undefined' ? window : globalThis);
