/* sound.js: the tick, the tock and the bell, made from nothing. Each one is asked for by an event in the
   mechanics, with the strength of the knock. Silent until the visitor turns it on. */
(function () {
'use strict';
let ctx = null, noise = null, on = false, last = 0;
function start() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = new (self.AudioContext || self.webkitAudioContext)(); noise = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate); const d = noise.getChannelData(0); let s = 7; for (let i = 0; i < d.length; i++) { s = s * 16807 % 2147483647; d[i] = s / 1073741823.5 - 1; } } catch (e) { ctx = null; }
}
function knock(f, loud, len, t) {
  const n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 5; g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.0004, t + len); n.connect(b).connect(g).connect(ctx.destination); n.start(t); n.stop(t + len);
}
function tone(f, loud, len, t) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0002, t + len); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + 0.02); }
const Sound = {
  set(v) { on = v; if (v) start(); }, get on() { return on; }, wake: start,
  /* side 0 or 1: the two claws are cut differently, so they do not sound the same */
  tick(side, hard) { if (!on || !ctx || ctx.state !== 'running') return; const t = ctx.currentTime; if (t - last < 0.07) return; last = t; const v = Math.min(1, 0.35 + hard * 0.65); knock(side ? 2350 : 3100, v * 1.5, 0.035, t); knock(side ? 780 : 1040, v * 0.9, 0.06, t); tone(side ? 2010 : 2540, v * 0.03, 0.12, t); },
  bell(hard) { if (!on || !ctx || ctx.state !== 'running') return; const t = ctx.currentTime, v = Math.min(1, hard) * 0.16; for (const [r, a, l] of [[0.5, 0.5, 3.6], [1, 0.8, 2.6], [1.19, 0.45, 2], [1.5, 0.3, 1.6], [2, 0.6, 1.4], [2.67, 0.25, 0.8], [3.01, 0.2, 0.6], [4.1, 0.12, 0.35]]) tone(622 * r, v * a, l, t); knock(3600, v, 0.03, t); },
};
self.Sound = Sound;
})();
