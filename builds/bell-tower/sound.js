/* Bell sounds, worked out from scratch. A real bell is not one note but a stack of them, tuned by the founder:
   the hum an octave below, the prime, a minor third (the tierce), the quint, the nominal an octave up, and a cloud of high ones that die quickly. */
(function (root) {
'use strict';
/* [times the strike note, loudness, seconds until it has faded by 60 dB for a bell at 440] */
const PARTIALS = [[.5, .30, 7], [1, .42, 4.2], [1.2, .44, 3.4], [1.506, .12, 2], [2, .8, 2.1], [2.52, .10, 1.1], [2.67, .16, 1.0], [3.01, .42, 1.0], [4.17, .30, .62], [5.43, .20, .40], [6.8, .13, .28], [8.22, .08, .2]];
/* do re mi ... : bell 1 is highest, the last bell is lowest, together a piece of a major scale that ends on its home note */
const STEPS = [0, 2, 4, 5, 7, 9, 11, 12];
const pitch = (bell, total) => 349.23 * Math.pow(2, STEPS[total - bell] / 12);

function wave(freq, rate, seconds) {
  const n = Math.round(rate * seconds), out = new Float32Array(n), slow = Math.pow(440 / freq, .55);
  PARTIALS.forEach(([ratio, amp, t60], k) => {
    const f = freq * ratio; if (f > rate * .45) return;
    /* no bell is perfectly round, so each note is two notes a hair apart: that is the slow beating you hear */
    for (const [df, share] of [[0, .62], [.35 + k * .22, .38]]) {
      const w = 2 * Math.PI * (f + df) / rate, r = Math.pow(10, -3 / (t60 * slow * rate)), c = 2 * r * Math.cos(w), r2 = r * r;
      let y1 = 0, y2 = -Math.sin(w) / r * amp * share; const len = Math.min(n, Math.round(t60 * slow * rate));
      for (let i = 0; i < len; i++) { const y = c * y1 - r2 * y2; y2 = y1; y1 = y; out[i] += y; }
    }
  });
  /* the clapper: a very short knock */
  let seed = 7 + Math.round(freq), low = 0; const knock = Math.round(rate * .012);
  for (let i = 0; i < knock; i++) { seed = (seed * 16807) % 2147483647; low += ((seed / 1073741824 - 1) - low) * .5; out[i] += low * .5 * (1 - i / knock) ** 2; }
  const rise = Math.round(rate * .0012), fade = Math.round(rate * .06); for (let i = 0; i < rise; i++) out[i] *= i / rise; for (let i = 0; i < fade; i++) out[n - 1 - i] *= i / fade;
  let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i])); for (let i = 0; i < n; i++) out[i] /= peak; return out;
}
/* the stone room: a short soft echo */
function room(rate) { const n = Math.round(rate * 1.3), a = [new Float32Array(n), new Float32Array(n)]; let s = 99; a.forEach(d => { let lp = 0; for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; const t = i / n; lp += ((s / 1073741824 - 1) - lp) * (.5 - .38 * t); d[i] = lp * Math.pow(1 - t, 3.2) * (i < rate * .012 ? 0 : 1); } }); return a; }

function make() {
  let ctx = null, out = null, on = false; const cache = new Map(), live = new Set();
  const start = () => {
    if (!ctx) {
      const C = root.AudioContext || root.webkitAudioContext; if (!C) return false; ctx = new C({ latencyHint: 'interactive' });
      const squash = ctx.createDynamicsCompressor(); squash.threshold.value = -14; squash.ratio.value = 3.5; squash.attack.value = .004; squash.release.value = .22;
      out = ctx.createGain(); out.gain.value = .95; const echo = ctx.createConvolver(), r = room(ctx.sampleRate), b = ctx.createBuffer(2, r[0].length, ctx.sampleRate); b.getChannelData(0).set(r[0]); b.getChannelData(1).set(r[1]); echo.buffer = b;
      const wet = ctx.createGain(); wet.gain.value = .32; out.connect(squash); out.connect(echo); echo.connect(wet); wet.connect(squash); squash.connect(ctx.destination);
    }
    on = true; ctx.resume(); return true;
  };
  const buffer = (bell, total) => { const f = pitch(bell, total), k = Math.round(f * 10); if (!cache.has(k)) { const w = wave(f, ctx.sampleRate, 3.6 * Math.pow(440 / f, .4)), b = ctx.createBuffer(1, w.length, ctx.sampleRate); b.getChannelData(0).set(w); cache.set(k, b); } return cache.get(k); };
  return {
    start, get on() { return on; }, get ctx() { return ctx; },
    off() { on = false; this.hush(); if (ctx) ctx.suspend(); },
    /* make the sounds one at a time, so nothing stalls */
    ready(total) { const go = b => { if (ctx && b <= total) { buffer(b, total); setTimeout(go, 0, b + 1); } }; go(1); },
    strike(bell, total, at, loud = 1) {
      if (!on || !ctx) return; const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      s.buffer = buffer(bell, total); g.gain.value = loud * (bell === total ? .62 : .52); s.connect(g); if (p) { p.pan.value = total > 1 ? ((bell - 1) / (total - 1) - .5) * .9 : 0; g.connect(p); p.connect(out); } else g.connect(out);
      const t = Math.max(ctx.currentTime, at || 0); s.start(t); const item = { s, t }; live.add(item); s.onended = () => live.delete(item);
    },
    /* take back strikes that have been planned but not heard yet */
    hush() { if (!ctx) return; const now = ctx.currentTime; for (const i of live) if (i.t > now + .005) { try { i.s.stop(0); } catch (e) { /* already over */ } live.delete(i); } }
  };
}
const api = { wave, room, pitch, make, PARTIALS };
root.Bells = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
