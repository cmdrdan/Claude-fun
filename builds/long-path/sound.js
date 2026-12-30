/* Sound: made on the spot, no recordings. Footsteps on paper, the wind that carries you, a plucked note at every stop, a blow when a stone falls. */
(() => {
  'use strict';
  let lastWind = -1;
  let ctx = null, out = null, hiss = null, wind = null, on = true;
  const wake = () => { if (!ctx) { const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return null; try { ctx = new A(); } catch { return null; } out = ctx.createGain(); out.gain.value = on ? 0.5 : 0; out.connect(ctx.destination); const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); let a = 22222; for (let i = 0; i < n; i++) { a = (a * 1103515245 + 12345) & 0x7fffffff; d[i] = a / 0x3fffffff - 1; } hiss = b; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.8; g.gain.value = 0; s.connect(f).connect(g).connect(out); s.start(); wind = { f, g }; } if (ctx.state === 'suspended') ctx.resume(); return ctx; };
  const burst = (freq, q, long, loud, type = 'bandpass') => { const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = hiss; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, t + long); s.connect(f).connect(g).connect(out); s.start(t, (freq * 7 % 100) / 60); s.stop(t + long + 0.05); };
  const note = (hz, loud = 0.2, long = 1.6, when = 0) => { const t = ctx.currentTime + when; for (const [m, l, d] of [[1, 1, 1], [2.02, 0.25, 0.5], [5.1, 0.12, 0.12]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = hz * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud * l, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0006, t + long * d); o.connect(g).connect(out); o.start(t); o.stop(t + long * d + 0.05); } };
  const SCALE = [0, 2, 4, 7, 9];
  const api = {
    wake, set(v) { on = v; if (ctx) out.gain.setTargetAtTime(v ? 0.5 : 0, ctx.currentTime, 0.05); }, get on() { return on; },
    step(i) { if (!ctx || !on) return; burst(i % 2 ? 1500 : 1750, 1.1, 0.07, 0.16); burst(170, 0.9, 0.09, 0.3, 'lowpass'); },
    blow(v) { if (!ctx) return; const u = Math.min(1, Math.max(0, v - 6) / 60); if (u === lastWind) return; lastWind = u; wind.g.gain.setTargetAtTime(u * 0.34, ctx.currentTime, 0.18); wind.f.frequency.setTargetAtTime(320 + u * 700, ctx.currentTime, 0.2); },
    stop(i) { if (!ctx || !on) return; const k = i % 15, hz = 196 * Math.pow(2, (SCALE[k % 5] + 12 * Math.floor(k / 5)) / 12); note(hz, 0.2); note(hz * 1.5, 0.1, 1.4, 0.09); },
    flag() { if (!ctx || !on) return; burst(900, 1.4, 0.06, 0.2); note(392, 0.12, 0.7, 0.02); },
    crash() { if (!ctx || !on) return; burst(90, 0.6, 1.9, 0.95, 'lowpass'); burst(420, 0.6, 0.6, 0.35); },
    near(i) { if (!ctx || !on) return; note(523 * Math.pow(2, SCALE[i % 5] / 12), 0.13, 1.1); },
  };
  globalThis.Sound = api;
})();
