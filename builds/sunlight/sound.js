/* Small sounds. Each flower has its own note, in the order of its light: red light swings slowest and violet fastest, so red has the lowest note. */
(function (root) {
'use strict';
let ac, out, on = true;
const NOTE = { poppy: 261.6, marigold: 329.6, clover: 392, cornflower: 493.9, violet: 587.3 }, ALL = Object.values(NOTE);
function ready() { if (!on) return false; try { if (!ac) { ac = new (root.AudioContext || root.webkitAudioContext)(); out = ac.createGain(); out.gain.value = .3; out.connect(ac.destination); } if (ac.state === 'suspended') ac.resume(); return true; } catch (e) { return false; } }
function tone(f, t, len, vol, type = 'sine') { const o = ac.createOscillator(), g = ac.createGain(), at = ac.currentTime + t; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + .012); g.gain.exponentialRampToValueAtTime(.0001, at + len); o.connect(g); g.connect(out); o.start(at); o.stop(at + len + .05); }
root.Sound = {
  get on() { return on; }, set(v) { on = v; if (!v && ac) ac.suspend(); },
  tap(glass) { if (!ready()) return; const f = glass ? 2350 : 1500; tone(f, 0, .16, .16); tone(f * 2.76, 0, .07, .07); tone(180, 0, .06, .25); },
  open(kind) { if (!ready()) return; const fs = kind === 'daisy' ? ALL : [NOTE[kind]]; fs.forEach((f, i) => { tone(f, i * .05, 1.6, kind === 'daisy' ? .13 : .3); tone(f * 2, i * .05, .8, .06); }); },
  done() { if (!ready()) return; ALL.forEach((f, i) => { tone(f * 2, .35 + i * .09, 1.4, .12); }); },
};
})(typeof globalThis !== 'undefined' ? globalThis : this);
