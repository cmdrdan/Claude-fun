/* Sound: a steel edge on rough paper. Nothing recorded; starts only when asked. */
(() => {
  'use strict';
  let A = null, out, scratch, band, low, body, on = false;
  const noise = secs => { const b = A.createBuffer(1, A.sampleRate * secs, A.sampleRate), d = b.getChannelData(0); let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823 - 1; } return b; };
  const wake = () => { try { if (!A) { A = new (globalThis.AudioContext || globalThis.webkitAudioContext)(); out = A.createGain(); out.gain.value = 0; out.connect(A.destination); const src = A.createBufferSource(); src.buffer = noise(3); src.loop = true; band = A.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 3200; band.Q.value = 0.8; scratch = A.createGain(); scratch.gain.value = 0; low = A.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 420; body = A.createGain(); body.gain.value = 0; src.connect(band); band.connect(scratch); scratch.connect(out); src.connect(low); low.connect(body); body.connect(out); src.start(); } A.resume(); on = true; out.gain.setTargetAtTime(1, A.currentTime, 0.05); return true; } catch { return false; } };
  const off = () => { on = false; if (A) out.gain.setTargetAtTime(0, A.currentTime, 0.04); };
  /* nobody listens to a hidden page */
  const sleep = hidden => { if (A) (hidden || !on ? A.suspend() : A.resume()).catch(() => {}); };
  /* speed in pen widths a second; thin strokes whisper higher */
  const write = (speed, thick = 0.5) => { if (!on) return; const v = Math.min(1, speed / 40), t = A.currentTime; scratch.gain.setTargetAtTime(v ? (0.05 + 0.13 * v) * (0.6 + 0.5 * thick) * (0.8 + 0.4 * Math.random()) : 0, t, v ? 0.02 : 0.035); band.frequency.setTargetAtTime(2300 + 2600 * v + 900 * (1 - thick), t, 0.03); body.gain.setTargetAtTime(v * thick * 0.16, t, 0.03); };
  const tap = (loud = 1) => { if (!on) return; const t = A.currentTime, o = A.createOscillator(), g = A.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(300, t); o.frequency.exponentialRampToValueAtTime(120, t + 0.05); g.gain.setValueAtTime(0.10 * loud, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.09); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.1); };
  const well = () => { if (!on) return; [0, 0.09].forEach((d, i) => { const t = A.currentTime + d, o = A.createOscillator(), g = A.createGain(); o.frequency.value = [1240, 1660][i]; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0004, t + 0.7); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.75); }); };
  const api = { wake, off, sleep, write, tap, well, get on() { return on; } }; if (typeof module !== 'undefined') module.exports = api; else globalThis.Sound = api;
})();
