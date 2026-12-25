/* Dance: how a place becomes a dance and a dance becomes a place. On the comb, up means: toward the sun. One second of waggling means one kilometre. */
(() => {
  'use strict';
  const S = typeof module !== 'undefined' ? require('./sky.js') : Sky, PER_KM = 1, WAG = 13, R = Math.PI / 180;
  const rng = seed => { let a = seed >>> 0; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }, bell = r => { let s = 0; for (let i = 0; i < 6; i++) s += r(); return (s - 3) * 1.414; };
  /* place: [east, north] in metres from the hive. angle: degrees to the right of up. secs: length of the waggle run */
  const tell = (place, sunAz) => ({ angle: S.wrap(Math.atan2(place[0], place[1]) / R - sunAz), secs: Math.hypot(...place) / 1000 * PER_KM });
  const read = (d, sunAz) => { const a = (sunAz + d.angle) * R, m = d.secs / PER_KM * 1000; return [Math.sin(a) * m, Math.cos(a) * m]; };
  /* one round of the dance: a waggle run, then a half circle back, once to the right and once to the left. lively 0..1: a richer place gets a quicker way back. Units: one second of waggling is `step` long */
  const back = lively => 2.4 - 1.5 * lively, round = (d, lively) => 2 * (d.secs + back(lively));
  const at = (d, lively, t, step = 1) => {
    const b = back(lively), half = d.secs + b, k = Math.floor(t / half), u = t - k * half, L = d.secs * step, side = k % 2 ? -1 : 1, a = d.angle * R, up = [Math.sin(a), Math.cos(a)], right = [Math.cos(a), -Math.sin(a)]; let f, s, face, wag = 0;
    if (u < d.secs) { f = u / d.secs * L; s = 0; face = d.angle; wag = Math.sin(u * WAG * 2 * Math.PI); } else { const v = (u - d.secs) / b, e = v, w = Math.max(0.42 * step, L * 0.36), q = Math.PI * e; f = L / 2 + L / 2 * Math.cos(q); s = side * w * Math.sin(q); const df = -L / 2 * Math.sin(q), ds = side * w * Math.cos(q); const w0 = (side * Math.atan2(ds, df) / R + 360) % 360; /* she turns once all the way round: out of the run, back, and into the next */
      face = d.angle + side * (e < 0.15 ? w0 * e / 0.15 : e > 0.85 ? w0 + (360 - w0) * (e - 0.85) / 0.15 : w0); }
    return { x: up[0] * f + right[0] * s, y: up[1] * f + right[1] * s, face, wag, run: u < d.secs, u: Math.min(u, d.secs), k };
  };
  /* several dancers side by side: from a rich place she makes many runs and hardly rests, from a poor one she soon stops. runs: how many in a row, rest: seconds until she begins again */
  const bout = lively => ({ runs: 2 + Math.round(5 * lively), rest: 0.3 + 5.2 * (1 - lively) });
  const spell = (d, lively, t, step = 1) => { const { runs, rest } = bout(lively), long = runs * (d.secs + back(lively)), u = t % (long + rest); return u < long ? at(d, lively, u, step) : { x: 0, y: 0, face: d.angle, wag: 0, run: false, rest: true, u: 0, k: -1 }; };
  /* where followers end up: they are not exact either. runs: what the dancer has told, several times */
  const mean = runs => { let x = 0, y = 0, s = 0; for (const r of runs) { x += Math.sin(r.angle * R); y += Math.cos(r.angle * R); s += r.secs; } return { angle: Math.atan2(x, y) / R, secs: s / runs.length }; };
  const follow = (d, sunAz, n, seed) => { const r = rng(seed), out = []; for (let i = 0; i < n; i++) out.push(read({ angle: d.angle + bell(r) * 7, secs: Math.max(0.05, d.secs * (1 + bell(r) * 0.09)) }, sunAz)); return out; };
  /* what is the matter with a dance, or with a way that was flown: the larger mistake counts. '' when both are small */
  const wrong = (told, real, small = 0) => { const da = S.wrap(told.angle - real.angle), side = Math.abs(da) > 90 ? 9 : real.secs * Math.abs(Math.sin(da * R)), long = told.secs - real.secs; return Math.max(side, Math.abs(long)) < small ? '' : side > Math.abs(long) ? (da > 0 ? 'right' : 'left') : long > 0 ? 'far' : 'short'; };
  const api = { PER_KM, WAG, tell, read, at, back, round, bout, spell, wrong, mean, follow, rng, bell }; if (typeof module !== 'undefined') module.exports = api; else globalThis.Dance = api;
})();
