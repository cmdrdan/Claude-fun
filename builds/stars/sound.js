/* Sound: a pencil on plaster, a ruler laid down, tiles set one after the other. Everything is made here. */
(() => {
  'use strict';
  let A = null, out, noise, pencil, on = true;
  const wake = () => { if (!on) return; if (A) { if (A.state === 'suspended') A.resume(); return; } const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return; A = new C(); out = A.createGain(); out.gain.value = 0.8; out.connect(A.destination); noise = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = noise.getChannelData(0); let s = 5; for (let i = 0; i < d.length; i++) { s = s * 48271 % 2147483647; d[i] = s / 1073741823.5 - 1; } const n = A.createBufferSource(), f = A.createBiquadFilter(); n.buffer = noise; n.loop = true; f.type = 'bandpass'; f.frequency.value = 3400; f.Q.value = 0.8; pencil = A.createGain(); pencil.gain.value = 0; n.connect(f); f.connect(pencil); pencil.connect(out); n.start(); };
  /* v: how fast the pencil moves, 0 to 1 */
  const write = v => { if (A && on) pencil.gain.setTargetAtTime(v * 0.10 * (0.75 + 0.5 * Math.random()), A.currentTime, 0.02); };
  const knock = (when, f, l, much) => { const t = A.currentTime + when, n = A.createBufferSource(), k = A.createBiquadFilter(), g = A.createGain(), o = A.createOscillator(), h = A.createGain(); n.buffer = noise; k.type = 'bandpass'; k.frequency.value = f * 5; k.Q.value = 1.6; g.gain.setValueAtTime(much, t); g.gain.exponentialRampToValueAtTime(0.0004, t + l); n.connect(k); k.connect(g); g.connect(out); n.start(t, Math.random() * 1.5, l + 0.02); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.8, t + l); h.gain.setValueAtTime(much * 0.5, t); h.gain.exponentialRampToValueAtTime(0.0004, t + l * 1.6); o.connect(h); h.connect(out); o.start(t); o.stop(t + l * 1.7); };
  const needle = () => { if (A && on) knock(0, 900, 0.045, 0.35); }, lay = () => { if (A && on) knock(0, 190, 0.11, 0.5); };
  /* tiles go up faster and faster, over s seconds */
  const tiles = s => { if (!A || !on) return; for (let i = 0; i < 46; i++) knock(s * Math.pow(i / 46, 0.62) + Math.random() * 0.02, 520 + 620 * Math.random(), 0.055, 0.07 + 0.09 * Math.random() * (1 - i / 60)); };
  const quiet = q => { if (A) out.gain.setTargetAtTime(q || !on ? 0 : 0.8, A.currentTime, 0.05); };
  const api = { wake, write, needle, lay, tiles, quiet, get on() { return on; }, set on(v) { on = v; if (v) wake(); quiet(false); }, get ctx() { return A; }, get out() { return out; } }; if (typeof module !== 'undefined') module.exports = api; else globalThis.Sound = api;
})();
