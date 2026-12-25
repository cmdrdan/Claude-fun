/* Sound: rustling paper, the crack of a crease, a crane set down. */
(() => {
  'use strict';
  let a = null, out, hush, rub, body, on = true, hidden = false;
  const noise = (s, brown) => { const b = a.createBuffer(1, a.sampleRate * s, a.sampleRate), d = b.getChannelData(0); let v = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; v = v * 0.96 + w * 0.12; d[i] = brown ? v : w; } return b; };
  const wake = () => { if (a) { if (a.state === 'suspended') a.resume(); return; } try { a = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; } out = a.createGain(); out.gain.value = on && !hidden ? 0.8 : 0; out.connect(a.destination);
    /* crackling: noise that is let through in many short bits */
    const s = a.createBufferSource(), n = noise(3), d = n.getChannelData(0); let e = 0; for (let i = 0; i < d.length; i++) { if (Math.random() < 0.0016) e = 0.25 + 0.75 * Math.random(); e *= 0.9972; d[i] *= e; } s.buffer = n; s.loop = true; const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 3400; f.Q.value = 0.5; rub = a.createGain(); rub.gain.value = 0; s.connect(f).connect(rub).connect(out); s.start();
    const s2 = a.createBufferSource(); s2.buffer = noise(2, true); s2.loop = true; const f2 = a.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = 700; body = a.createGain(); body.gain.value = 0; s2.connect(f2).connect(body).connect(out); s2.start(); hush = noise(0.6); };
  const rustle = v => { if (!a) return; const t = a.currentTime; rub.gain.setTargetAtTime(Math.min(1, v) * 0.26, t, 0.05); body.gain.setTargetAtTime(Math.min(1, v) * 0.10, t, 0.08); };
  const burst = (when, f, q, len, vol) => { if (!a) return; const t = a.currentTime + when, s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(); s.buffer = hush; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, t + len); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 0.3, len + 0.05); };
  const crease = () => { burst(0, 2600, 0.7, 0.16, 0.24); burst(0.05, 5200, 0.8, 0.22, 0.10); };
  const set = () => { burst(0, 240, 1.4, 0.12, 0.35); burst(0.01, 1800, 0.7, 0.05, 0.08); };
  const chime = (n = 0) => { if (!a) return; const t = a.currentTime; for (const [k, v] of [[1, 0.05], [2.01, 0.02], [3.03, 0.008]]) { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = [523.25, 587.33, 698.46, 783.99, 880][n % 5] * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0003, t + 1.3 / k); o.connect(g).connect(out); o.start(t); o.stop(t + 1.4); } };
  const vol = () => { if (a) out.gain.setTargetAtTime(on && !hidden ? 0.8 : 0, a.currentTime, 0.03); };
  globalThis.Sound = { wake, rustle, crease, set, chime, quiet(v) { hidden = v; vol(); }, get on() { return on; }, set on(v) { on = v; vol(); }, get ctx() { return a; }, get out() { return out; } };
})();
