/* Wind, water, the sail, and a note for every lamp. Everything is made here; there are no recordings. */
(function (root) {
'use strict';
const NOTES = [196, 293.66, 329.63, 392, 440, 493.88, 587.33, 659.26, 783.99], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
class Sound {
  constructor() { this.on = false; this.last = {}; }
  start() { if (this.c) { this.c.resume(); this.on = true; this.fade(1); return; } const A = root.AudioContext || root.webkitAudioContext; if (!A) return; const c = this.c = new A(), n = c.sampleRate * 4, buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0); let a = 0, b = 0, e = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; a = .997 * a + w * .03; b = .96 * b + w * .1; e = .6 * e + w * .3; d[i] = (a * 2.6 + b * .8 + e * .25) * .4; } for (let i = 0; i < 4000; i++) { const f = i / 4000; d[i] = d[i] * f + d[n - 4000 + i] * (1 - f); }
    this.buf = buf; this.out = c.createGain(); this.out.gain.value = 0; const comp = c.createDynamicsCompressor(); this.out.connect(comp); comp.connect(c.destination); const air = c.createConvolver(), len = c.sampleRate * 2.6, ir = c.createBuffer(2, len, c.sampleRate); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < len; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); } air.buffer = ir; this.room = c.createGain(); this.room.gain.value = .32; this.room.connect(air); air.connect(this.out);
    const layer = (type, f, q) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = .1; const l = c.createBiquadFilter(); l.type = type; l.frequency.value = f; l.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(l); l.connect(g); g.connect(this.out); s.start(0, Math.random() * 3); return { l, g }; };
    this.wind = layer('bandpass', 420, .7); this.water = layer('bandpass', 900, .5); this.deep = layer('lowpass', 160, .4); this.cloth = layer('bandpass', 1500, .8); this.on = true; this.fade(1); }
  fade(v) { if (this.c) this.out.gain.setTargetAtTime(v * .9, this.c.currentTime, .3); }
  stop() { this.on = false; this.fade(0); }
  hush(yes) { if (this.c && this.on) this.fade(yes ? 0 : 1); }
  /* every frame: what the boat is doing */
  sail(b, t) { if (!this.c || !this.on) return; const T = this.c.currentTime, w = clamp(b.awV / 10, 0, 1.2); this.wind.g.gain.setTargetAtTime(.05 + w * w * .34 + (b.gust || 0) * .12, T, .25); this.wind.l.frequency.setTargetAtTime(300 + w * 420 + Math.sin(t * .7) * 50, T, .3); const u = clamp(Math.abs(b.u) / 4, 0, 1); this.water.g.gain.setTargetAtTime(.02 + u * u * .26, T, .2); this.water.l.frequency.setTargetAtTime(600 + u * 800 + Math.sin(t * 2.1) * 120, T, .15); this.deep.g.gain.setTargetAtTime(.18 + Math.sin(t * .55) * .05, T, .3); const f = b.flap * clamp(b.awV / 6, 0, 1.3); this.cloth.g.gain.setTargetAtTime(f * (.05 + .2 * Math.max(0, Math.sin(t * 15)) ** 3), T, .012); }
  puff(f, len, gain, type = 'bandpass', q = 1) { if (!this.c || !this.on) return; const c = this.c, T = c.currentTime, s = c.createBufferSource(); s.buffer = this.buf; const l = c.createBiquadFilter(); l.type = type; l.frequency.value = f; l.Q.value = q; const g = c.createGain(); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(gain, T + .012); g.gain.exponentialRampToValueAtTime(.0008, T + len); s.connect(l); l.connect(g); g.connect(this.out); g.connect(this.room); s.start(T, Math.random() * 3, len + .1); }
  swing() { this.puff(220, .35, 1.1, 'lowpass'); this.puff(1700, .22, .5); }
  splash() { this.puff(700, .9, 1.1); this.puff(2600, .6, .4); }
  bump() { this.puff(130, .4, 1.4, 'lowpass'); }
  oar() { this.puff(1000, .3, .22); }
  /* a lamp's own note: like a small glass bell with a little wood in it */
  bell(i, gain = .22, long = 3.2, when = 0) { if (!this.c || !this.on) return; const c = this.c, T = c.currentTime + when, f = NOTES[i % NOTES.length]; for (const [m, a, k] of [[1, 1, 1], [2.005, .32, .7], [3.01, .13, .4], [4.2, .06, .22]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * m; o.type = 'sine'; g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(gain * a, T + .015); g.gain.exponentialRampToValueAtTime(.0004, T + long * k); o.connect(g); g.connect(this.out); g.connect(this.room); o.start(T); o.stop(T + long * k + .05); } }
  match() { this.puff(3800, .28, .5, 'highpass'); this.puff(900, .7, .16); }
  /* when the boats come home every lamp sounds in its own rhythm */
  lamps(list, t, lit) { for (const l of list) { const on = lit(l); if (on && !this.last[l.id]) this.bell(l.note, l.id === 'home' ? .05 : .085, 2.6); this.last[l.id] = on; } }
}
root.Sound = Sound;
})(globalThis);
