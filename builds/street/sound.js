/* What can be heard. Nothing sounds until the visitor turns it on. Up close to a window you hear what goes on behind it. */
(function (root) {
'use strict';
let ac = null, out = null, on = false, now = '', next = 0, step = 0, timer = 0, room = null; const hz = m => 440 * 2 ** ((m - 69) / 12);
function start() { if (!ac) { const A = root.AudioContext || root.webkitAudioContext; if (!A) return false; ac = new A(); out = ac.createGain(); out.gain.value = .5; out.connect(ac.destination); } ac.resume(); return true; }
function tone(t, m, len, type, vol, to, slide) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(hz(m), t); if (slide) o.frequency.exponentialRampToValueAtTime(hz(m + slide), t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.04, len * .3)); g.gain.setTargetAtTime(0, t + len * .7, len * .16); o.connect(g); g.connect(to || out); o.start(t); o.stop(t + len * 1.7 + .05); return o; }
function hiss(t, len, freq, vol, to, q = 1) { const b = ac.createBuffer(1, Math.ceil(ac.sampleRate * len), ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol; s.connect(f); f.connect(g); g.connect(to || out); s.start(t); }
/* each one: length of a step in seconds, and what to play at step n */
const CELLO = [43, 50, 59, 57, 59, 50, 59, 50, 43, 50, 59, 57, 59, 50, 59, 50, 45, 52, 60, 59, 60, 52, 60, 52, 45, 52, 60, 59, 60, 52, 60, 52], MARCH = [60, 0, 64, 67, 72, 0, 67, 0, 69, 0, 72, 69, 67, 0, 0, 0, 65, 0, 64, 62, 64, 0, 60, 0, 62, 0, 67, 0, 60, 0, 0, 0], WALTZ = [72, 76, 79, 77, 76, 74, 74, 77, 81, 79, 77, 76, 71, 74, 77, 76, 74, 72, 72, 0, 0], BASS = [48, 55, 55, 50, 57, 57, 43, 55, 55, 48, 55, 55], TANGO = [57, 0, 0, 57, 64, 0, 62, 60, 59, 0, 0, 59, 65, 0, 64, 62], LULL = [67, 0, 64, 67, 0, 64, 67, 72, 71, 69, 69, 67, 0, 0, 62, 64, 65, 62, 0, 62, 64, 65, 62, 65, 71, 69, 67, 71, 72, 0, 0, 0];
const HEAR = {
  cello: [.2, (t, n, g) => { const m = CELLO[n % CELLO.length]; tone(t, m, .26, 'sawtooth', .1, g); tone(t, m + 12, .22, 'triangle', .05, g); }],
  trumpet: [.21, (t, n, g) => { const m = MARCH[n % MARCH.length]; if (m) { tone(t, m, .22, 'sawtooth', .09, g); tone(t, m, .22, 'square', .035, g); } }],
  piano: [.24, (t, n, g) => { const m = WALTZ[n % WALTZ.length]; if (m) { tone(t, m, .5, 'triangle', .14, g); tone(t, m + 12, .2, 'sine', .04, g); } if (n % 21 < 18) tone(t, BASS[n % 12], .42, 'triangle', n % 3 ? .05 : .11, g); }],
  dance: [.2, (t, n, g) => { const m = TANGO[n % 16]; if (m) { tone(t, m + 12, .17, 'square', .05, g); tone(t, m + 15, .14, 'square', .025, g); } if (n % 8 === 0 || n % 8 === 3 || n % 8 === 4 || n % 8 === 6) tone(t, 45, .12, 'triangle', .13, g); hiss(t, .05, 3400, .03, g); }],
  sew: [.075, (t, n, g) => { if (n % 34 < 25) hiss(t, .035, n % 2 ? 900 : 1500, .3, g, 3); }],
  type: [.115, (t, n, g) => { if (n % 24 === 23) tone(t, 96, .5, 'sine', .08, g); else if (n % 24 < 21 && (n * 7) % 5) hiss(t, .03, 2300 + (n * 37 % 7) * 90, .4, g, 2); }],
  baby: [.3, (t, n, g) => { const m = LULL[n % LULL.length]; if (m) tone(t, m, .42, 'sine', .12, g); }],
  bike: [.3, (t, n, g) => { hiss(t, .2, 420, .13, g, 1.5); if (n % 3 === 0) hiss(t, .03, 1900, .16, g, 5); }],
  cook: [.3, (t, n, g) => { tone(t, 58 + (n * 7 % 9), .09, 'sine', .08, g, 7); if (n % 3 === 0) hiss(t, .09, 1200, .1, g, 2); }],
  tv: [.17, (t, n, g) => { if ((n * 5) % 7 > 1) tone(t, 50 + (n * 11 % 9), .13, 'sawtooth', .05, g, (n % 3) - 1); }],
  phone: [.15, (t, n, g) => { if (n % 22 < 14 && (n * 3) % 5) tone(t, 57 + (n * 5 % 7), .1, 'triangle', .1, g, 1); }],
  sweep: [.6, (t, n, g) => hiss(t, .4, 2600, .12, g, .8)], iron: [1.6, (t, n, g) => hiss(t, .7, 5200, .1, g, .6)], plants: [.13, (t, n, g) => { if (n % 14 < 10) tone(t, 82 + (n * 5 % 8), .05, 'sine', .04, g, 6); }], juggle: [.575, (t, n, g) => tone(t, 53, .07, 'sine', .22, g, -6)],
};
function tick() { if (!on || !room) return; const h = HEAR[now]; if (!h) return; while (next < ac.currentTime + .3) { h[1](next, step++, room); next += h[0]; } }
const api = {
  get on() { return on; }, turn(v) { on = v && start(); clearInterval(timer); if (on) timer = setInterval(tick, 90); else api.listen(''); return on; },
  /* '' for the street, else what goes on behind the window that is near */
  listen(what) { if (what === now) return; now = what; if (room) { room.gain.setTargetAtTime(0, ac.currentTime, .05); const r = room; setTimeout(() => r.disconnect(), 700); room = null; } if (on && what && HEAR[what]) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500; room = ac.createGain(); room.gain.setValueAtTime(0, ac.currentTime); room.gain.linearRampToValueAtTime(.8, ac.currentTime + .3); room.connect(f); f.connect(out); next = ac.currentTime + .08; step = 0; tick(); } },
  play(what) { if (!on) return; const t = ac.currentTime; if (what === 'pick') hiss(t, .06, 900, .5, out, 1); if (what === 'put') { tone(t, 45, .12, 'sine', .4, out, -9); hiss(t, .05, 700, .3, out, 1); } if (what === 'bell') { tone(t, 88, .5, 'sine', .16); tone(t + .2, 84, .7, 'sine', .16); } if (what === 'no') { tone(t, 55, .16, 'triangle', .2); tone(t + .17, 51, .26, 'triangle', .2); } if (what === 'done') [72, 76, 79, 84, 79, 84].forEach((m, i) => { tone(t + i * .13, m, .3, 'triangle', .16); tone(t + i * .13, m + 12, .2, 'sine', .06); }); },
  hush(v) { if (ac) v ? ac.suspend() : on && ac.resume(); },
};
root.Sound = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
