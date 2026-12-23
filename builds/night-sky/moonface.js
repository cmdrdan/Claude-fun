/* The Moon's face: its dark seas and brightest craters, painted at their real places and sizes
   (names, selenographic latitude and longitude, and widths from the IAU's list of lunar features).
   The outlines between them are softened with noise, so this is a painting, not a photograph. */
(function (root) {
  'use strict';
  // latitude north, longitude east, width km across, height km up-down, darkness
  const SEAS = [['Sea of Rains', 32.8, -15.6, 1146, 1050, 1], ['Sea of Serenity', 28, 17.5, 674, 640, 1], ['Sea of Tranquillity', 8.5, 31.4, 873, 690, 1], ['Sea of Crises', 17, 59.1, 556, 430, 1.05], ['Sea of Fecundity', -7.8, 51.3, 640, 840, .9], ['Sea of Nectar', -15.2, 35.5, 339, 339, .9], ['Sea of Clouds', -21.3, -16.6, 715, 620, .92], ['Sea of Moisture', -24.4, -38.6, 400, 400, 1], ['Known Sea', -10.5, -22.3, 380, 330, .9], ['Ocean of Storms', 20, -55, 900, 1350, 1], ['Ocean of Storms', 0, -45, 1000, 800, .95], ['Sea of Islands', 7.5, -30.9, 512, 420, .8], ['Sea of Cold', 56, -2, 1500, 170, .72], ['Sea of Cold', 55, 28, 520, 190, .66], ['Sea of Vapours', 13.3, 3.6, 242, 230, .85], ['Central Bay', 1.6, 0.5, 300, 170, .75], ['Seething Bay', 12, -8.3, 290, 230, .85], ['Bay of Rainbows', 45, -31.5, 249, 230, .95], ['Lake of Dreams', 37, 30.8, 380, 300, .65], ["Humboldt's Sea", 56.8, 81.5, 230, 230, .7], ['Border Sea', 13.3, 86.1, 358, 300, .7], ["Smyth's Sea", -1.7, 87.1, 374, 374, .75], ['Southern Sea', -45, 91, 700, 650, .5], ['Sea of Waves', 7.5, 68.7, 240, 200, .6], ['Foaming Sea', 1.3, 65.3, 140, 140, .6], ['Eastern Sea', -19.4, -92.8, 294, 294, .8], ['Bay of Roughness', 2, 20, 260, 200, .75], ['Marsh of Epidemics', -28, -27.5, 290, 160, .7], ['Plato', 51.6, -9.4, 101, 101, 1], ['Grimaldi', -5.4, -68.4, 172, 172, 1], ['Schickard', -44.5, -55.1, 200, 160, .45], ['Ptolemaeus', -9.2, -1.8, 154, 154, .25], ['Marsh of Decay', 26, 0.5, 200, 200, .5]];
  // bright craters: latitude, longitude, width km, brightness, reach of the rays km
  const BRIGHT = [['Tycho', -43.3, -11.2, 85, 1, 1500], ['Copernicus', 9.6, -20.1, 93, .8, 520], ['Kepler', 8.1, -38, 31, .75, 380], ['Aristarchus', 23.7, -47.5, 42, 1.1, 300], ['Proclus', 16.1, 46.8, 28, .9, 330], ['Langrenus', -8.9, 61.1, 132, .5, 280], ['Stevinus', -32.5, 54.2, 72, .6, 520], ['Byrgius', -24.7, -65.3, 84, .6, 380], ['Menelaus', 16.3, 16, 27, .5, 180], ['Anaxagoras', 73.4, -10.1, 52, .7, 520], ['Timocharis', 26.7, -13.1, 35, .4, 130], ['Eratosthenes', 14.5, -11.3, 58, .3, 60], ['Dionysius', 2.8, 17.3, 18, .5, 120], ['Thales', 61.8, 50.3, 31, .6, 380], ['Theophilus', -11.4, 26.4, 100, .35, 90]];
  // a generator, one band of rows at a time, so the page stays smooth while it paints
  function* paint(W, H) {
    const D = Math.PI / 180, out = new Uint8Array(W * H), R = 1737.4;
    const h = (x, y) => { let n = (x * 374761393 + y * 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
    const noise = (x, y, per) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), m = (k) => ((k % per) + per) % per; return (h(m(i), j) * (1 - u) + h(m(i + 1), j) * u) * (1 - v) + (h(m(i), j + 1) * (1 - u) + h(m(i + 1), j + 1) * u) * v; };
    const seas = SEAS.map((s) => ({ c: Math.cos(s[1] * D), la: s[1], lo: s[2], a: s[3] / 2 / R / D, b: s[4] / 2 / R / D, k: s[5] }));
    const rays = BRIGHT.map((s, i) => ({ c: Math.cos(s[1] * D), s: Math.sin(s[1] * D), la: s[1], lo: s[2], a: s[3] / 2 / R / D, k: s[4], far: s[5] / R / D, i }));
    for (let y = 0; y < H; y++) {
      const la = 90 - (y + 0.5) / H * 180, cl = Math.cos(la * D), sl = Math.sin(la * D);
      for (let x = 0; x < W; x++) {
        const lo = (x + 0.5) / W * 360 - 180, u = x / W;
        const n1 = noise(u * 24, la / 9, 24), n2 = noise(u * 64, la / 3.4 + 40, 64), n3 = noise(u * 180, la / 1.3 + 90, 180), rough = n1 * 0.5 + n2 * 0.32 + n3 * 0.18;
        let sea = 0;
        for (const s of seas) { let dl = lo - s.lo; if (dl > 180) dl -= 360; else if (dl < -180) dl += 360; const dx = dl * s.c / s.a, dy = (la - s.la) / s.b; if (dx > 2 || dx < -2 || dy > 2 || dy < -2) continue; const q = Math.sqrt(dx * dx + dy * dy) + (rough - 0.5) * 0.62; const v = (1.10 - q) / 0.26; const w = (v < 0 ? 0 : v > 1 ? 1 : v * v * (3 - 2 * v)) * s.k; if (w > sea) sea = w; }
        let a = 0.80 + 0.14 * (n2 - 0.5) + 0.12 * (n3 - 0.5) + 0.07 * (n1 - 0.5) - sea * (0.50 + 0.16 * (n1 - 0.5) + 0.06 * (n3 - 0.5));
        if (Math.abs(lo) < 100) for (const r of rays) {
          const c = sl * r.s + cl * r.c * Math.cos((lo - r.lo) * D), t = Math.acos(c > 1 ? 1 : c < -1 ? -1 : c) / D; if (t > r.far) continue;
          const ang = Math.atan2(Math.sin((lo - r.lo) * D) * cl, sl * r.c - cl * r.s * Math.cos((lo - r.lo) * D));
          const beam = Math.pow(Math.abs(Math.sin(ang * (3.5 + r.i % 3) + r.i) * Math.sin(ang * (6.5 + r.i % 2) + r.i * 2.1 + n1)), 2.4), f = 1 - t / r.far;
          a += r.k * (t < r.a ? 0.10 : 0) + r.k * (0.20 * Math.exp(-Math.pow(t / (r.a * 2.6), 2)) + 0.26 * beam * f * f * (0.6 + 0.8 * n2));
          if (t < r.a * 1.15 && t > r.a * 0.6) a += 0.05 * r.k;
        }
        out[y * W + x] = Math.max(0, Math.min(255, a * 235));
      }
      if (y % 12 === 11) yield y;
    }
    return out;
  }
  root.MoonFace = { paint, SEAS, BRIGHT };
  if (typeof module !== 'undefined') module.exports = root.MoonFace;
})(typeof window !== 'undefined' ? window : globalThis);
