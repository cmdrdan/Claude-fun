/* First plough out: the sound. Everything is made here, nothing is recorded:
   a soft engine, the blade on the road, wind heard through snow, and plucked
   strings. Nothing starts until the visitor has clicked something. */
(function () {
  'use strict';
  function create() {
    let ctx = null, out = null, on = false, engine = null, blade = null, wind = null, rewindNoise = null;
    const plucks = new Map();
    const now = () => ctx.currentTime;
    const gainNode = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    const filter = (type, f, q, to) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; };

    function noise(seconds, soft) {
      const n = Math.floor(ctx.sampleRate * seconds), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
      let last = 0;
      for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (soft) { last = (last + 0.03 * w) / 1.03; d[i] = last * 4; } else d[i] = w; }
      const m = Math.floor(ctx.sampleRate * 0.05); for (let i = 0; i < m; i++) d[i] = d[i] * (i / m) + d[n - m + i] * (1 - i / m);     // so the loop has no seam
      return b;
    }
    const loop = (buffer, to) => { const s = ctx.createBufferSource(); s.buffer = buffer; s.loop = true; s.loopEnd = buffer.duration - 0.05; s.connect(to); s.start(); return s; };

    function build() {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      const press = ctx.createDynamicsCompressor(); press.threshold.value = -16; press.ratio.value = 4; press.connect(ctx.destination);
      out = gainNode(0, press);
      // snow swallows the high notes of everything outside
      const snow = filter('lowpass', 3600, 0.3, out);

      const hush = noise(5, true), hiss = noise(3, false);
      const wf = filter('bandpass', 330, 0.45, snow), wg = gainNode(0.05, wf); loop(hush, wg);
      const lfo = ctx.createOscillator(), depth = gainNode(0.022, wg.gain); lfo.frequency.value = 0.09; lfo.connect(depth); lfo.start();
      wind = wg;

      const eg = gainNode(0, snow), ef = filter('lowpass', 190, 1.1, eg), beat = gainNode(0.55, ef);
      const a = ctx.createOscillator(), b = ctx.createOscillator(), c = ctx.createOscillator();
      a.type = 'sawtooth'; b.type = 'triangle'; c.type = 'sine';
      a.connect(beat); b.connect(beat); const cg = gainNode(0.42, beat.gain); c.connect(cg);
      for (const o of [a, b, c]) o.start();
      engine = { gain: eg.gain, tone: ef.frequency, a: a.frequency, b: b.frequency, c: c.frequency };
      a.frequency.value = 44; b.frequency.value = 88.7; c.frequency.value = 11;

      const bg = gainNode(0, snow), b1 = filter('bandpass', 1150, 0.8, bg), b2 = filter('bandpass', 430, 1.2, bg), grit = gainNode(1, b1); loop(hiss, grit); loop(hiss, b2);
      const shake = ctx.createOscillator(), sg = gainNode(0.35, grit.gain); shake.type = 'triangle'; shake.frequency.value = 17; shake.connect(sg); shake.start();
      blade = { gain: bg.gain, tone: b1.frequency };
      const rg = gainNode(0, snow), rf = filter('bandpass', 700, 0.9, rg); loop(hiss, rf); rewindNoise = { gain: rg.gain, tone: rf.frequency };
      return true;
    }

    /* A plucked string: a short burst of noise that goes round and round, losing its edge. */
    function string(freq) {
      const key = Math.round(freq * 10);
      if (plucks.has(key)) return plucks.get(key);
      const sr = ctx.sampleRate, n = Math.floor(sr * 1.9), buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0), len = sr / freq, L = Math.floor(len), ring = new Float32Array(L + 1);
      let prev = 0, r = 1234567 + key;
      for (let i = 0; i <= L; i++) { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; const w = r / 2147483648 - 1; prev = prev * 0.45 + w * 0.55; ring[i] = prev; }
      let p = 0, lp = 0; const keep = Math.pow(0.001, 1 / (freq * 1.5)), frac = len - L;
      for (let i = 0; i < n; i++) {
        const q = (p + 1) % (L + 1), v = ring[p], w = ring[q], x = v * (1 - frac) + w * frac;
        lp = lp * 0.42 + x * 0.58; ring[p] = lp * keep; d[i] = x * Math.min(1, i / 40); p = q;
      }
      let top = 0; for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(d[i])); for (let i = 0; i < n; i++) d[i] *= 0.9 / top * Math.min(1, (n - i) / 2000);
      plucks.set(key, buf); return buf;
    }
    function pluck(freq, at, loud) { const s = ctx.createBufferSource(); s.buffer = string(freq); const g = gainNode(loud, out); s.connect(g); s.start(at); }
    /* Degrees of the "in" scale: D, E flat, G, A, B flat. */
    const SCALE = [0, 1, 5, 7, 8], pitch = d => 146.83 * Math.pow(2, Math.floor(d / 5) + SCALE[((d % 5) + 5) % 5] / 12);
    function thud(loud, f) { const s = ctx.createOscillator(), g = gainNode(0, out); s.frequency.setValueAtTime(f, now()); s.frequency.exponentialRampToValueAtTime(f * 0.45, now() + 0.13); g.gain.setValueAtTime(loud, now()); g.gain.exponentialRampToValueAtTime(0.0008, now() + 0.2); s.connect(g); s.start(); s.stop(now() + 0.24); }
    function yip(f, at) { const s = ctx.createOscillator(), g = gainNode(0, out); s.type = 'triangle'; s.frequency.setValueAtTime(f, at); s.frequency.exponentialRampToValueAtTime(f * 1.55, at + 0.05); s.frequency.exponentialRampToValueAtTime(f * 0.9, at + 0.13); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.07, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0005, at + 0.14); s.connect(g); s.start(at); s.stop(at + 0.16); }

    const live = () => on && ctx && ctx.state === 'running';
    return {
      get on() { return on; }, get context() { return ctx; }, pitch,
      /* Only ever called from a click or a key. Returns whether there is sound now. */
      set(want) {
        if (want && !ctx) { try { if (!build()) return false; } catch (e) { ctx = null; return false; } }
        on = want;
        if (!ctx) return false;
        if (on) ctx.resume();
        out.gain.setTargetAtTime(on ? 0.9 : 0, now(), 0.08);
        if (!on) setTimeout(() => { if (!on) ctx.suspend(); }, 400);
        return on;
      },
      pause(hidden) { if (ctx && on) { if (hidden) ctx.suspend(); else ctx.resume(); } },
      /* The state of the plough, many times a second. */
      drive(speed, scrape, climb, back, resting) {
        if (!live()) return;
        const t = now(), s = Math.min(1, speed / 3), k = 0.06;
        engine.gain.setTargetAtTime(resting ? 0 : back ? 0.05 : 0.075 + s * 0.085 + climb * 0.04, t, resting ? 0.6 : 0.12);
        engine.a.setTargetAtTime(41 + s * 25 - climb * 7, t, 0.15); engine.b.setTargetAtTime(83 + s * 49 - climb * 13, t, 0.15); engine.c.setTargetAtTime(9 + s * 8, t, 0.15);
        engine.tone.setTargetAtTime(170 + s * 190 + climb * 120, t, 0.15);
        blade.gain.setTargetAtTime(back ? 0 : scrape * s * 0.32, t, k); blade.tone.setTargetAtTime(820 + s * 620, t, k);
        rewindNoise.gain.setTargetAtTime(back ? 0.045 : 0, t, k); rewindNoise.tone.setTargetAtTime(500 + s * 1700, t, k);
      },
      morning(is) { if (ctx) wind.gain.setTargetAtTime(is ? 0.02 : 0.05, now(), 1); },
      arrive() { if (live()) thud(0.10, 120); },
      stamp() { if (live()) { thud(0.5, 150); } },
      lamp(i) { if (live()) pluck(pitch(10 + (i % 4)), now(), 0.05); },
      kept() { if (live()) { pluck(pitch(9), now(), 0.16); pluck(pitch(12), now() + 0.11, 0.16); } },
      broken() { if (live()) { pluck(pitch(6), now(), 0.15); pluck(pitch(5), now() + 0.16, 0.15); } },
      fox() { if (live()) { yip(760, now()); yip(860, now() + 0.17); } },
      no() { if (live()) thud(0.12, 90); },
      /* The tune at dawn is the drive itself: [{ d: degree, len: beats, low }]. Returns its length in seconds. */
      tune(notes) {
        if (!live()) return 0;
        let t = now() + 0.5; const beat = Math.min(0.17, 6.5 / notes.reduce((a, n) => a + n.len, 1)), t0 = t;
        notes.forEach((n, i) => { pluck(pitch(n.d), t, 0.36); if (n.low) pluck(pitch(n.d - 5), t, 0.22); if (i % 4 === 0) pluck(pitch(0), t, 0.2); t += n.len * beat; });
        for (const [d, w, l] of [[5, 0, 0.32], [8, 0.13, 0.28], [10, 0.26, 0.36], [0, 0.26, 0.3]]) pluck(pitch(d), t + 0.12 + w, l);
        return t - t0 + 2;
      },
    };
  }
  globalThis.PloughSound = { create };
})();
