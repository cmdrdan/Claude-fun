/* The sounds of a wooden loom, made from noise and a few ringing tones. Nothing
   plays until sound is turned on with a click. */
(function (root) {
  'use strict';
  let ctx = null, out = null, noise = null, on = false, busy = 0;
  function start() {
    if (ctx) return true;
    const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return false;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = 0.002; comp.release.value = 0.12;
    out = ctx.createGain(); out.gain.value = 1.5; out.connect(comp); comp.connect(ctx.destination);
    // a small wooden room
    const len = Math.floor(ctx.sampleRate * 0.32), room = ctx.createBuffer(2, len, ctx.sampleRate); let s = 9;
    const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647 * 2 - 1; };
    for (let c = 0; c < 2; c++) { const d = room.getChannelData(c); for (let i = 0; i < len; i++) d[i] = r() * Math.pow(1 - i / len, 4.5) * 0.5; }
    const conv = ctx.createConvolver(); conv.buffer = room; const wet = ctx.createGain(); wet.gain.value = 0.16; out.connect(conv); conv.connect(wet); wet.connect(comp);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = r();
    return true;
  }
  const pan = x => { if (!ctx.createStereoPanner) return out; const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, x)); p.connect(out); return p; };
  /* wood struck once: a click, then a few tones that die away */
  function knock(t, tones, dry, x, level) {
    const p = pan(x || 0);
    for (const [f, a, d] of tones) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f * 1.12, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.02);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(a * level, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + d * 1.9); o.connect(g); g.connect(p); o.start(t); o.stop(t + d * 1.9 + 0.02);
    }
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = noise; f.type = 'bandpass'; f.frequency.value = dry; f.Q.value = 0.9;
    g.gain.setValueAtTime(0.32 * level, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035); n.connect(f); f.connect(g); g.connect(p); n.start(t, (busy++ * 0.137) % 0.8, 0.06);
  }
  const vary = (k, i) => 1 + Math.sin(busy * 12.9898 + i) * k;
  const api = {
    get on() { return on; },
    toggle() { if (!on) { if (!start()) return false; ctx.resume && ctx.resume(); on = true; api.beat(0.6); } else on = false; return on; },
    hush() { if (ctx && ctx.state === 'running') ctx.suspend(); }, wake() { if (ctx && on) ctx.resume(); },
    treadle(level) { if (!on) return; const v = vary(0.05, 1); knock(ctx.currentTime, [[168 * v, 0.4, 0.11], [296 * v, 0.17, 0.07], [511 * v, 0.07, 0.045]], 900, 0, (level || 1) * 1.5); },
    release(level) { if (!on) return; const v = vary(0.05, 3); knock(ctx.currentTime, [[212 * v, 0.24, 0.08], [388 * v, 0.1, 0.05]], 1300, 0, (level || 1) * 1.3); },
    beat(level) {
      if (!on) return; const t = ctx.currentTime, v = vary(0.03, 2), l = level || 1;
      knock(t, [[86 * v, 0.95, 0.19], [173 * v, 0.55, 0.14], [262 * v, 0.24, 0.1], [447 * v, 0.1, 0.06]], 620, 0, l * 0.85);
      const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = noise; f.type = 'highpass'; f.frequency.value = 4200; g.gain.setValueAtTime(0.045 * l, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075); n.connect(f); f.connect(g); g.connect(out); n.start(t, 0.3, 0.1);
    },
    /* the shuttle slides from one side to the other */
    shuttle(dir, secs, level) {
      if (!on) return; const t = ctx.currentTime, l = level || 1, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = noise; n.loop = true;
      f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(620, t); f.frequency.linearRampToValueAtTime(1250, t + secs * 0.55); f.frequency.linearRampToValueAtTime(760, t + secs); f2.type = 'lowpass'; f2.frequency.value = 2600;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.15 * l, t + secs * 0.25); g.gain.linearRampToValueAtTime(0.1 * l, t + secs * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + secs + 0.02);
      let end = out; if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.setValueAtTime(-0.7 * dir, t); p.pan.linearRampToValueAtTime(0.7 * dir, t + secs); p.connect(out); end = p; }
      n.connect(f); f.connect(f2); f2.connect(g); g.connect(end); n.start(t, 0.1); n.stop(t + secs + 0.04);
      const v = vary(0.06, 5); knock(t + secs * 0.98, [[640 * v, 0.12, 0.05], [980 * v, 0.06, 0.035]], 2100, 0.7 * dir, 0.32 * l);
    }
  };
  root.LoomSound = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
