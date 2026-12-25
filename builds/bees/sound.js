/* Sound: everything is made on the spot. The wings of a bee hum at about 230 beats a second; a dancer buzzes while she waggles, so the length of the buzz is the length of the way. */
(() => {
  'use strict';
  let x = null, out = null, noise = null, on = true, hum = null, wind = null, hive = null, dance = null;
  const loop = (f, q, type = 'bandpass') => { const s = x.createBufferSource(), b = x.createBiquadFilter(), g = x.createGain(); s.buffer = noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(); return { g: g.gain, f: b.frequency }; };
  const wake = () => { if (!x) { const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return; try { x = new A(); } catch { return; } const c = x.createDynamicsCompressor(); out = x.createGain(); out.gain.value = on ? 0.6 : 0; out.connect(c).connect(x.destination); const n = x.sampleRate * 2, d = x.createBuffer(1, n, x.sampleRate), a = d.getChannelData(0); let q = 99; for (let i = 0; i < n; i++) { q = (q * 1103515245 + 12345) & 0x7fffffff; a[i] = q / 0x3fffffff - 1; } noise = d; wind = loop(420, 0.5); hive = loop(255, 2.2); hum = tone(232, 900); dance = tone(268, 1100); } if (x.state === 'suspended') x.resume(); };
  const tone = (f, cut) => { const o = x.createOscillator(), o2 = x.createOscillator(), b = x.createBiquadFilter(), g = x.createGain(); o.type = 'sawtooth'; o2.type = 'triangle'; o.frequency.value = f; o2.frequency.value = f * 2.01; b.type = 'lowpass'; b.frequency.value = cut; g.gain.value = 0; o.connect(b); o2.connect(b); b.connect(g).connect(out); o.start(); o2.start(); return { g: g.gain, f: o.frequency, f2: o2.frequency }; };
  const go = (p, v, t = 0.08) => p.setTargetAtTime(v, x.currentTime, t);
  const note = (f, l, d = 0.5, type = 'sine', wait = 0) => { if (!x || !on) return; const t = x.currentTime + wait, o = x.createOscillator(), g = x.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(l, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0005, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.05); };
  let buzzing = false; globalThis.Sound = {
    wake, get on() { return on; }, set(v) { on = v; if (x) go(out.gain, v ? 0.6 : 0, 0.05); },
    /* while the page is hidden nothing sounds, and nothing is worked out */
    rest(v) { if (x) (v ? x.suspend() : x.resume()).catch(() => {}); },
    /* where: 'hive', 'air', 'meadow' or '' */
    place(where, speed = 0, turn = 0) { if (!x) return; go(hive.g, where === 'hive' ? 0.16 : 0, 0.3); go(hum.g, where === 'air' ? 0.035 + 0.02 * speed : where === 'meadow' ? 0.02 * speed : 0, 0.12); if (where === 'air' || where === 'meadow') { const f = 218 + 26 * speed + 14 * Math.abs(turn); go(hum.f, f); go(hum.f2, f * 2.01); } go(wind.g, where === 'air' ? 0.05 + 0.13 * speed : where === 'meadow' ? 0.03 : 0, 0.3); go(wind.f, 320 + 420 * speed, 0.4); },
    buzz(v, loud = 1) { if (!x || v === buzzing) return; buzzing = v; go(dance.g, v ? 0.075 * loud : 0, v ? 0.012 : 0.03); },
    sip() { note(620, 0.07, 0.14); note(930, 0.05, 0.2, 'sine', 0.06); }, full() { [392, 494, 587].forEach((f, i) => note(f, 0.09, 0.7, 'triangle', i * 0.11)); }, found() { [523, 659].forEach((f, i) => note(f, 0.08, 0.6, 'triangle', i * 0.12)); }, whole() { note(784, 0.05, 0.25); }, done() { [392, 523, 659, 784].forEach((f, i) => note(f, 0.09, 1.2, 'triangle', i * 0.14)); }, miss() { note(220, 0.06, 0.5, 'triangle'); },
  };
})();
