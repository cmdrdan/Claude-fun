// Wood sounds, made from scratch: a short tap of noise and a few ringing tones
// that die away quickly, the way a small block rings when it is knocked.
(function (root) {
  'use strict';
  let ctx = null, out = null, on = false, tap = null;
  function wake() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return false;
    try { ctx = new A(); } catch (e) { return false; }
    out = ctx.createGain(); out.gain.value = 0.5;
    const soft = ctx.createDynamicsCompressor(); out.connect(soft); soft.connect(ctx.destination);
    tap = ctx.createBuffer(1, ctx.sampleRate * 0.05, ctx.sampleRate);
    const d = tap.getChannelData(0); let s = 7;
    for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 1073741823.5 - 1) * Math.pow(1 - i / d.length, 3); }
    return true;
  }
  // pitch in hertz, how hard 0..1, how long it rings, when (seconds from now)
  function knock(pitch, hard, ring, when) {
    if (!on || !wake()) return;
    const t = ctx.currentTime + (when || 0) + 0.004;
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = tap; f.type = 'bandpass'; f.frequency.value = pitch * 2.2; f.Q.value = 0.9; g.gain.value = hard * 0.5;
    n.connect(f); f.connect(g); g.connect(out); n.start(t);
    [[1, 1, 1], [2.76, 0.42, 0.55], [5.4, 0.18, 0.3]].forEach(([k, a, l]) => {
      const o = ctx.createOscillator(), e = ctx.createGain();
      o.frequency.setValueAtTime(pitch * k * 1.02, t); o.frequency.exponentialRampToValueAtTime(pitch * k, t + 0.03);
      e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(hard * a * 0.5, t + 0.002); e.gain.exponentialRampToValueAtTime(0.0001, t + ring * l);
      o.connect(e); e.connect(out); o.start(t); o.stop(t + ring * l + 0.02);
    });
  }
  const api = {
    get on() { return on; },
    set(v) { on = !!v; if (on) wake(); },
    place(h) { knock(330 * Math.pow(1.122, h * 2), 0.75, 0.13); },
    take(h) { knock(520 * Math.pow(1.122, h * 2), 0.35, 0.07); },
    no() { knock(130, 0.5, 0.09); },
    snap() { knock(440, 0.6, 0.12); knock(660, 0.35, 0.1, 0.05); },
    cut(k) { knock(210 + k * 60, 0.8, 0.16); knock(160 + k * 50, 0.4, 0.14, 0.06); },
    crumb() { knock(700 + Math.random() * 500, 0.12, 0.05); },
    drop(k) { knock(150 + k * 23, 0.28, 0.09); },
    done(best) { (best ? [523, 659, 784, 1047, 1319] : [523, 659, 784]).forEach((p, i) => knock(p, 0.7, 0.42, i * 0.11)); }
  };
  root.Sound = api;
})(window);
