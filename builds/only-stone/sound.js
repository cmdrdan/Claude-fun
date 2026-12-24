// Only stone: wood, stone, water and a small band, all made on the spot.
(function (root) {
  'use strict';
  let A = null, out = null, on = false, noise = null, last = 0, tune = null;
  function wake() { if (A) { A.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; A = new C(); out = A.createGain(); out.gain.value = 0.7; const c = A.createDynamicsCompressor(); out.connect(c); c.connect(A.destination); noise = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = noise.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = 0.97 * b + 0.03 * w; d[i] = w * 0.5 + b * 4; } }
  const ready = () => on && A && A.state === 'running';
  function hiss(t, long, f, q, v, type) { const s = A.createBufferSource(), F = A.createBiquadFilter(), g = A.createGain(); s.buffer = noise; F.type = type || 'bandpass'; F.frequency.setValueAtTime(f, t); F.Q.value = q; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + long); s.connect(F); F.connect(g); g.connect(out); s.start(t, Math.random() * 1.5, long + 0.05); return F; }
  function ping(t, f, long, v, type, to) { const o = A.createOscillator(), g = A.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + long); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + long); o.connect(g); g.connect(out); o.start(t); o.stop(t + long + 0.03); }
  const Sound = {
    get on() { return on; }, set(v) { on = v; if (v) wake(); else if (A) { Sound.quiet(); A.suspend(); } },
    clack(i) { if (!ready()) return; const t = A.currentTime, f = 900 + (i * 137 % 400); hiss(t, 0.05, f, 3, 0.5); ping(t, 240 + (i * 53 % 90), 0.06, 0.16, 'triangle'); },
    key() { if (!ready()) return; const t = A.currentTime; hiss(t, 0.12, 600, 2, 0.7); ping(t, 150, 0.2, 0.4, 'triangle', 90); },
    mallet() { if (!ready()) return; const t = A.currentTime; for (const d of [0, 0.19, 0.36]) { hiss(t + d, 0.06, 420, 4, 0.8); ping(t + d, 180, 0.1, 0.4, 'triangle', 130); } },
    knock(v) { if (!ready()) return; const t = A.currentTime; if (t - last < 0.03) return; last = t; const k = Math.min(1, v / 4); hiss(t, 0.09 + 0.1 * k, 300 + Math.random() * 500, 1.6, 0.25 + 0.5 * k); ping(t, 70 + Math.random() * 50, 0.14, 0.3 * k + 0.05, 'triangle', 50); },
    splash(v) { if (!ready()) return; const t = A.currentTime, F = hiss(t, 0.5 + 0.4 * v, 1500, 0.6, 0.22 * v + 0.05); F.frequency.exponentialRampToValueAtTime(350, t + 0.6); },
    step(v) { if (!ready()) return; hiss(A.currentTime, 0.05, 260, 1.4, v); },
    done() { if (!ready()) return; const t = A.currentTime; [[293.7, 0], [440, 0.14], [587.3, 0.28]].forEach(([f, d]) => { ping(t + d, f, 0.9, 0.12, 'triangle'); ping(t + d, f * 2, 0.5, 0.03); }); },
    // A round dance for pipe, fiddle and drum. Notes are steps of the D dorian scale, lengths in eighths.
    band(play) { if (!play) { tune = null; return; } if (!ready() || tune) return; tune = { i: 0, t: A.currentTime + 0.1, beat: 0 }; },
    tick() {
      if (!tune || !ready()) return; if (tune.t < A.currentTime) tune.t = A.currentTime + 0.05;   // after a pause go on from here, not with all the notes at once
      const D = [0, 2, 3, 5, 7, 9, 10], SONG = [[4, 2], [4, 1], [5, 1], [4, 1], [3, 1], [2, 2], [3, 1], [4, 3], [0, 2], [0, 1], [1, 1], [2, 1], [3, 1], [2, 2], [1, 1], [0, 3], [4, 2], [7, 1], [6, 1], [5, 1], [4, 1], [5, 2], [3, 1], [4, 3], [2, 1], [3, 1], [2, 1], [1, 2], [-1, 1], [0, 3], [0, 3]], E = 0.17;
      while (tune.t < A.currentTime + 0.35) { const [n, l] = SONG[tune.i % SONG.length], f = 587.33 * Math.pow(2, (D[((n % 7) + 7) % 7] + 12 * Math.floor(n / 7)) / 12), t = tune.t; ping(t, f, l * E * 0.95, 0.055, 'square'); ping(t, f * 2, l * E * 0.6, 0.02); ping(t, f / 2, l * E * 1.05, 0.035, 'sawtooth'); for (let k = 0; k < l; k++) { const b = (tune.beat + k) % 6; if (b === 0 || b === 3) ping(t + k * E, b ? 130 : 98, 0.16, b ? 0.14 : 0.24, 'sine', 60); else hiss(t + k * E, 0.04, 1700, 2, 0.05); } tune.beat += l; tune.t += l * E; tune.i++; }
    },
    quiet() { tune = null; }
  };
  root.Sound = Sound;
})(window);
