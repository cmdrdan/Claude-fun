/* Small sounds, all made here: a pencil, a spade, clay on a table, and at the end a clay whistle. */
(function () {
  'use strict';
  let ac = null, out = null, on = true, hiss = null;
  function start() { if (!on) return null; if (!ac) { const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return null; try { ac = new A(); } catch (e) { return null; } out = ac.createGain(); out.gain.value = 0.5; out.connect(ac.destination); const n = ac.sampleRate; hiss = ac.createBuffer(1, n, n); const d = hiss.getChannelData(0); let s = 1; for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; } } if (ac.state === 'suspended') ac.resume(); return ac; }
  function noise(t, len, f, q, v, type = 'bandpass') { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = hiss; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0005, t + len); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02); }
  function knock(t, f, v, len = 0.12) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f * 1.5, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.03); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0005, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02); }
  const api = {
    get on() { return on; }, set(v) { on = !!v; if (!on && ac) ac.suspend(); else if (on && ac) ac.resume(); },
    pencil() { if (!start()) return; const t = ac.currentTime; for (let i = 0; i < 3; i++) noise(t + i * 0.075, 0.07, 3200 + i * 500, 1.2, 0.10); },
    clay() { if (!start()) return; const t = ac.currentTime; knock(t, 210, 0.35, 0.09); noise(t, 0.05, 900, 0.8, 0.2); },
    peg() { if (!start()) return; const t = ac.currentTime; knock(t, 150, 0.4, 0.1); noise(t, 0.04, 1500, 0.7, 0.12); },
    dig(hit) { if (!start()) return; const t = ac.currentTime; for (let i = 0; i < 3; i++) { noise(t + i * 0.26, 0.17, 700 + i * 90, 0.5, 0.34); noise(t + i * 0.26 + 0.12, 0.14, 2600, 0.6, 0.08); } if (hit) { knock(t + 0.82, 520, 0.45, 0.16); knock(t + 0.83, 780, 0.2, 0.12); } },
    good() { if (!start()) return; const t = ac.currentTime; [392, 523, 659].forEach((f, i) => knock(t + i * 0.11, f, 0.22, 0.5)); },
    // a whistle with one or two holes: hardly any overtones, and a good deal of breath
    whistle(seed) { if (!start()) return 0; const scale = [1174.7, 1318.5, 1568, 1760, 2093], r = globalThis.Lang.rng(seed), t0 = ac.currentTime + 0.05; let t = t0, k = 2; for (let i = 0; i < 7; i++) { const len = [0.28, 0.42, 0.7][Math.floor(r() * 3)] * (i === 6 ? 1.9 : 1), f = scale[k], o = ac.createOscillator(), v = ac.createOscillator(), vg = ac.createGain(), g = ac.createGain(); o.frequency.setValueAtTime(f * 0.93, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05); v.frequency.value = 5.2; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * 0.012, t + len); v.connect(vg).connect(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.2, t + 0.04); g.gain.setValueAtTime(0.2, t + len * 0.75); g.gain.linearRampToValueAtTime(0, t + len); o.connect(g).connect(out); o.start(t); v.start(t); o.stop(t + len + 0.03); v.stop(t + len + 0.03); noise(t, len, f, 9, 0.12); t += len + 0.05; k = Math.max(0, Math.min(4, k + [-1, 1, -2, 1, 2][Math.floor(r() * 5)])); } return t - t0; }
  };
  globalThis.Sound = api;
})();
