/* Tones: bells and bars made on the spot, no recordings. A struck metal bar has overtones at 2.76 and 5.4 times its note, and they fade first. */
(() => {
  'use strict';
  let ctx = null, out = null, hiss = null, roll = null, on = true;
  const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, hz = note => 440 * Math.pow(2, (STEP[note[0]] + 12 * (+note.slice(-1) - 4) - 9) / 12);
  const wake = () => { if (!ctx) { const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return null; try { ctx = new A(); } catch { return null; } const soft = ctx.createDynamicsCompressor(); soft.threshold.value = -16; soft.ratio.value = 5; out = ctx.createGain(); out.gain.value = on ? 0.55 : 0; out.connect(soft).connect(ctx.destination); const n = ctx.sampleRate, b = ctx.createBuffer(1, n, n), d = b.getChannelData(0); let a = 4711; for (let i = 0; i < n; i++) { a = (a * 1103515245 + 12345) & 0x7fffffff; d[i] = a / 0x3fffffff - 1; } hiss = b; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = 0.9; g.gain.value = 0; s.connect(f).connect(g).connect(out); s.start(); roll = { f, g }; } if (ctx.state !== 'running') Promise.resolve(ctx.resume()).catch(() => {}); return ctx; };
  const live = () => ctx && on && ctx.state === 'running'; // before that, nothing is put in the queue: it would all ring at once later
  const LAG = 0.035; /* everything sounds this much later, so that a ring can sit exactly at its own moment and not at the start of a picture */
  const tone = (f, t, loud, long, type = 'sine') => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0004, t + long); o.connect(g).connect(out); o.start(t); o.stop(t + long + 0.02); };
  const tap = (t, f, loud, long = 0.05, q = 1.5) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = hiss; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.0005, t + long); s.connect(b).connect(g).connect(out); s.start(t, (f % 97) / 130); s.stop(t + long + 0.02); };
  const api = {
    hz, wake, get on() { return on; }, get awake() { return !!ctx; }, set(v) { on = v; if (ctx) out.gain.setTargetAtTime(v ? 0.55 : 0, ctx.currentTime, 0.04); },
    /* ago: how many seconds before now it happened */
    ring(note, v = 1, ago = 0, bar = false) { if (!live()) return; const f = hz(note), t = Math.max(ctx.currentTime, ctx.currentTime + LAG - ago), l = 0.13 + 0.12 * Math.min(1, v / 2.2), long = Math.min(2.6, 700 / f); tone(f, t, l, long); tone(f * 2.756, t, l * 0.28, long * 0.4); tone(f * 5.404, t, l * 0.1, long * 0.16); if (bar) tap(t, 2600, 0.16, 0.03); else tone(f * 2, t, l * 0.12, long * 0.7); },
    wood(v, ago = 0, glass = false) { if (!live()) return; const t = Math.max(ctx.currentTime, ctx.currentTime + LAG - ago), l = Math.min(0.5, v * 0.2); if (glass) { tone(3150, t, l * 0.18, 0.05); tap(t, 5200, l * 0.4, 0.02, 4); } else { tap(t, 460, l, 0.06, 2.5); tone(170, t, l * 0.35, 0.06); } },
    beat(first, ago = 0) { if (!live()) return; const t = Math.max(ctx.currentTime, ctx.currentTime + LAG - ago); tap(t, first ? 1900 : 1350, first ? 0.16 : 0.09, 0.02, 6); },
    rolling(v, many) { if (!ctx) return; roll.g.gain.setTargetAtTime(Math.min(0.05, 0.012 * Math.sqrt(many) * v), ctx.currentTime, 0.05); roll.f.frequency.setTargetAtTime(260 + 420 * Math.min(2, v), ctx.currentTime, 0.06); },
    hush() { if (roll) roll.g.gain.setTargetAtTime(0, ctx.currentTime, 0.02); },
  };
  if (typeof module !== 'undefined') module.exports = api; else globalThis.Tones = api;
})();
