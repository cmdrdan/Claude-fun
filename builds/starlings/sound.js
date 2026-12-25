/* Sound: the rush of thousands of wings, water, and the chatter in the reeds. Everything is made here, no recordings. */
(() => {
  'use strict';
  let A = null, out, wings, wingsF, wave, water, chat, on = true, next = 0;
  const wake = () => { if (!on) return; if (A) { if (A.state === 'suspended') A.resume(); return; } const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return; A = new C(); out = A.createGain(); out.gain.value = 0; out.connect(A.destination); out.gain.linearRampToValueAtTime(0.8, A.currentTime + 1.2);
    const b = A.createBuffer(1, A.sampleRate * 4, A.sampleRate), d = b.getChannelData(0); let s = 7; for (let i = 0; i < d.length; i++) { s = s * 48271 % 2147483647; d[i] = s / 1073741823.5 - 1; }
    const noise = (type, f, q) => { const n = A.createBufferSource(), k = A.createBiquadFilter(), g = A.createGain(); n.buffer = b; n.loop = true; k.type = type; k.frequency.value = f; k.Q.value = q; g.gain.value = 0; n.connect(k); k.connect(g); g.connect(out); n.start(0, Math.random() * 3); return [g, k]; };
    [wings, wingsF] = noise('bandpass', 900, 0.6); [wave] = noise('bandpass', 420, 0.8); [water] = noise('lowpass', 260, 0.4); [chat] = noise('highpass', 6000, 0.3); water.gain.value = 0.05; };
  /* near: how close the flock is, 0 to 1; stir: how many fly an alarm turn, 0 to 1; asleep: how many sit in the reeds, 0 to 1 */
  const air = (near, stir, asleep) => { if (!A || !on) return; const t = A.currentTime; wings.gain.setTargetAtTime(0.012 + 0.16 * near, t, 0.25); wingsF.frequency.setTargetAtTime(700 + 900 * near, t, 0.3); wave.gain.setTargetAtTime(Math.min(1, stir * 6) * 0.28, t, 0.08); water.gain.setTargetAtTime(0.045 + 0.02 * Math.sin(t * 0.7), t, 0.5); if (asleep > 0.02 && t > next) { next = t + 0.03 + 0.16 * Math.random() / (0.2 + asleep); chirp(t, asleep); } };
  /* a starling is a whistler: short slides up and down */
  const chirp = (t, much) => { const o = A.createOscillator(), g = A.createGain(), p = A.createStereoPanner ? A.createStereoPanner() : null, f = 2100 + Math.random() * 2600, l = 0.05 + Math.random() * 0.13; o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (0.6 + Math.random() * 0.9), t + l); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.012 + 0.012 * much, t + l * 0.3); g.gain.linearRampToValueAtTime(0, t + l); o.connect(g); if (p) { p.pan.value = Math.random() * 1.6 - 0.8; g.connect(p); p.connect(out); } else g.connect(out); o.start(t); o.stop(t + l + 0.02); };
  const quiet = q => { if (A) out.gain.setTargetAtTime(q || !on ? 0 : 0.8, A.currentTime, 0.12); };
  const api = { wake, air, quiet, get on() { return on; }, set on(v) { on = v; if (v) wake(); quiet(false); }, get ctx() { return A; }, get out() { return out; } }; if (typeof module !== 'undefined') module.exports = api; else globalThis.Sound = api;
})();
