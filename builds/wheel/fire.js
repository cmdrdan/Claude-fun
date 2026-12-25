/* The kiln. Three little cones of clay stand beside the pot; each bends at its own heat, and that tells a potter more than any clock.
   Degrees after the table for large Orton cones, heated by sixty degrees an hour at the end. */
(function () {
  'use strict';
  const node = typeof module !== 'undefined', G = node ? require('./glaze.js') : globalThis.Glaze;
  const CONES = [{ n: 8, at: 1249 }, { n: 10, at: 1285 }, { n: 12, at: 1306 }], MOST = 1335, HOT = 1000;
  const light = () => ({ t: 0, T: 20, gas: true, smoky: false, seen: 20, work: 0, smoke: 0, top: 20 });
  // dt in seconds at the screen. The first thousand degrees go by quickly, then the kiln climbs more and more slowly
  function burn(k, dt) { k.t += dt; if (k.gas) { const v = k.T < HOT ? 210 : k.T < 1200 ? 34 : 6.2 * Math.max(0.12, (MOST - k.T) / 100) ** 0.6; k.T = Math.min(MOST, k.T + v * dt); if (k.T > HOT) { const w = dt * (k.T < 1290 ? 1 : 0.35); k.work += w; if (k.smoky) k.smoke += w; } } else k.T += (20 - k.T) * (1 - Math.exp(-dt * 0.55)); k.top = Math.max(k.top, k.T); return k; }
  const bend = (k, c) => G.ease(CONES[c].at - 26, CONES[c].at + 3, k.top), smoke = k => (k.work ? k.smoke / k.work : 0), hours = k => 1.2 + Math.max(0, k.top - 1230) / 60; // how long the glaze was soft
  // the colour of heat: red from about 550 degrees, orange at 900, yellow-white at the end
  const glow = T => G.ease(480, 1330, T);
  const api = { CONES, MOST, HOT, light, burn, bend, smoke, hours, glow }; if (node) module.exports = api; else globalThis.Fire = api;
})();
