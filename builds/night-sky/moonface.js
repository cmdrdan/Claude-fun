/* The Moon's face: its dark seas and brightest craters, painted at their real places and sizes
   (names, selenographic latitude and longitude, and widths from the IAU's list of lunar features).
   The outlines between them are bent with noise, and the smallest craters are made up, so this is a painting, not a photograph. */
(function (root) {
  'use strict';
  // latitude north, longitude east, width km across, height km up-down, darkness, tilt in degrees.
  // Several long or irregular seas are given as more than one oval.
  const SEAS = [
    ['Sea of Rains', 34, -15.6, 1060, 1000, .96, 0], ['Sea of Rains', 27, -24, 560, 420, .9, 0], ['Sea of Rains', 34, -40, 620, 480, .84, 0], ['Sea of Serenity', 28, 17.5, 674, 610, .95, 0], ['Sea of Tranquillity', 9.5, 29.5, 760, 560, 1, -14], ['Sea of Tranquillity', 4, 23, 420, 420, .96, 0], ['Sea of Tranquillity', 15, 36, 380, 300, .9, 0],
    ['Sea of Crises', 17, 59.1, 555, 418, 1.02, 0], ['Sea of Fecundity', -4, 51.5, 640, 520, .86, 0], ['Sea of Fecundity', -14, 52, 420, 520, .8, 0], ['Sea of Nectar', -15.2, 34.6, 339, 350, .84, 0],
    ['Sea of Clouds', -20, -15, 640, 520, .84, 12], ['Sea of Clouds', -28, -12, 420, 300, .72, 0], ['Sea of Moisture', -24.4, -38.6, 390, 400, .98, 0], ['Known Sea', -10.5, -22.3, 400, 330, .86, 0],
    ['Ocean of Storms', 21, -56, 760, 1000, .94, 14], ['Ocean of Storms', 2, -46, 900, 900, .92, 0], ['Ocean of Storms', -8, -50, 620, 520, .86, 0], ['Ocean of Storms', 44, -56, 620, 460, .72, 20], ['Ocean of Storms', 12, -38, 620, 520, .74, 0],
    ['Sea of Islands', 5, -28, 700, 380, .8, 0], ['Sea of Cold', 56, -22, 760, 190, .66, -4], ['Sea of Cold', 57, 4, 800, 175, .66, 2], ['Sea of Cold', 55, 28, 560, 190, .58, 8],
    ['Sea of Vapours', 13.3, 3.6, 245, 220, .74, 0], ['Central Bay', 1.8, -.5, 330, 150, .62, 0], ['Seething Bay', 11.5, -8.5, 270, 240, .72, 0], ['Bay of Rainbows', 45, -31.5, 249, 235, .88, 0], ['Lake of Dreams', 37.5, 30.8, 420, 260, .5, 0], ['Lake of Death', 45, 27.2, 170, 170, .45, 0],
    ["Humboldt's Sea", 56.8, 81.5, 230, 230, .62, 0], ['Border Sea', 13.3, 86.1, 358, 260, .6, 0], ["Smyth's Sea", -1.7, 87.1, 374, 374, .62, 0], ['Southern Sea', -45, 88, 620, 620, .4, 0], ['Sea of Waves', 7.5, 68.7, 210, 170, .5, 0], ['Foaming Sea', 1.3, 65.3, 130, 130, .5, 0], ['Eastern Sea', -19.4, -92.8, 294, 294, .8, 0],
    ['Bay of Roughness', 2.5, 21, 240, 180, .7, 0], ['Marsh of Epidemics', -28, -27.5, 290, 130, .6, -30], ['Marsh of Decay', 26, -.5, 200, 180, .45, 0], ['Schiller Plain', -51, -40, 170, 130, .3, 0], ['Plato', 51.6, -9.4, 101, 101, 1, 0], ['Grimaldi', -5.4, -68.4, 172, 172, 1, 0], ['Schickard', -44.5, -55.1, 200, 160, .35, 0], ['Endymion', 53.9, 57, 123, 123, .75, 0], ['Julius Caesar', 9.2, 15.2, 90, 90, .5, 0]];
  // bright craters: latitude, longitude, width km, brightness, reach of the rays km
  const BRIGHT = [['Tycho', -43.3, -11.2, 85, 1, 1500], ['Copernicus', 9.6, -20.1, 93, .8, 520], ['Kepler', 8.1, -38, 31, .75, 380], ['Aristarchus', 23.7, -47.5, 42, 1.1, 300], ['Proclus', 16.1, 46.8, 28, .9, 330], ['Langrenus', -8.9, 61.1, 132, .5, 280], ['Stevinus', -32.5, 54.2, 72, .6, 520], ['Byrgius', -24.7, -65.3, 84, .6, 380], ['Menelaus', 16.3, 16, 27, .5, 180], ['Anaxagoras', 73.4, -10.1, 52, .7, 520], ['Timocharis', 26.7, -13.1, 35, .4, 130], ['Eratosthenes', 14.5, -11.3, 58, .3, 60], ['Dionysius', 2.8, 17.3, 18, .5, 120], ['Thales', 61.8, 50.3, 31, .6, 380], ['Theophilus', -11.4, 26.4, 100, .35, 90]];
  // a generator, one band of rows at a time, so the page stays smooth while it paints
  function* paint(W, H) {
    const D = Math.PI / 180, out = new Uint8Array(W * H), R = 1737.4;
    // noise on the ball itself, so nothing stretches towards the poles
    const h = (x, y, z) => { let n = (x * 374761393 + y * 668265263 + z * 1440662683) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
    const mix = (a, b, t) => a + (b - a) * t, ease = (f) => f * f * (3 - 2 * f);
    const noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = ease(x - i), v = ease(y - j), w = ease(z - k); return mix(mix(mix(h(i, j, k), h(i + 1, j, k), u), mix(h(i, j + 1, k), h(i + 1, j + 1, k), u), v), mix(mix(h(i, j, k + 1), h(i + 1, j, k + 1), u), mix(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), u), v), w); };
    const seas = SEAS.map((s) => ({ c: Math.cos(s[1] * D), la: s[1], lo: s[2], a: s[3] / 2 / R / D, b: s[4] / 2 / R / D, k: s[5], ct: Math.cos(s[6] * D), st: Math.sin(s[6] * D), soft: 0.30 + 60 / Math.min(s[3], s[4]) }));
    const rays = BRIGHT.map((s, i) => ({ c: Math.cos(s[1] * D), s: Math.sin(s[1] * D), la: s[1], lo: s[2], a: s[3] / 2 / R / D, k: s[4], far: s[5] / R / D, i }));
    // the highlands are crowded with craters: a few hundred made-up small ones, denser in the south
    const pits = []; { let q = 1; const rnd = () => { q = (Math.imul(q, 1103515245) + 12345) & 0x7fffffff; return q / 0x7fffffff; }; while (pits.length < 420) { const sl = rnd() * 2 - 1; if (rnd() < 0.45 + 0.35 * sl) continue; pits.push({ la: Math.asin(sl) / D, lo: rnd() * 200 - 100, r: 0.35 + 1.7 * Math.pow(rnd(), 3), k: 0.35 + 0.65 * rnd() }); } }
    for (let y = 0; y < H; y++) {
      const la0 = 90 - (y + 0.5) / H * 180, cl = Math.cos(la0 * D), sl = Math.sin(la0 * D), near = pits.filter((p) => Math.abs(p.la - la0) < p.r * 1.3);
      for (let x = 0; x < W; x++) {
        const lo0 = (x + 0.5) / W * 360 - 180, X = cl * Math.cos(lo0 * D), Y = cl * Math.sin(lo0 * D), Z = sl;
        const n1 = noise(X * 5 + 9, Y * 5, Z * 5), n2 = noise(X * 13, Y * 13 + 5, Z * 13), n3 = noise(X * 34, Y * 34, Z * 34 + 3), n4 = noise(X * 90, Y * 90, Z * 90);
        // push the shore lines about, so the ovals run together into seas with bays and capes
        const la = la0 + (n1 - 0.5) * 9 + (n2 - 0.5) * 7 + (n3 - 0.5) * 3, lo = lo0 + ((noise(X * 5, Y * 5 + 40, Z * 5) - 0.5) * 9 + (noise(X * 13 + 40, Y * 13, Z * 13) - 0.5) * 7 + (noise(X * 34 + 40, Y * 34, Z * 34) - 0.5) * 3) / Math.max(0.3, cl);
        let sea = 0, rest = 1;
        if (lo0 > -118 && lo0 < 118) for (const s of seas) {
          const small = s.a < 3.2, dl = (small ? lo0 + (lo - lo0) * 0.25 : lo) - s.lo, dh = (small ? la0 + (la - la0) * 0.25 : la) - s.la; const px = dl * s.c, qx = (px * s.ct + dh * s.st) / s.a, qy = (dh * s.ct - px * s.st) / s.b; if (qx > 1.6 || qx < -1.6 || qy > 1.6 || qy < -1.6) continue;
          const q = Math.sqrt(qx * qx + qy * qy), v = (1 + s.soft / 2 - q) / s.soft, w = (v < 0 ? 0 : v > 1 ? 1 : ease(v)) * Math.min(1, s.k); if (w > sea) sea = w; rest *= 1 - w * 0.5;
        }
        sea = sea * 0.8 + (1 - rest) * 0.2;
        let a = 0.78 + 0.10 * (n1 - 0.5) + 0.12 * (n2 - 0.5) + 0.13 * (n3 - 0.5) + 0.06 * (n4 - 0.5);
        for (const p of near) { const dx = (lo0 - p.lo) * cl, dy = la0 - p.la, t = Math.sqrt(dx * dx + dy * dy) / p.r; if (t < 1.25) a += p.k * (1 - sea) * (t < 0.8 ? -0.055 : t < 1.05 ? 0.075 : 0.02); }
        a -= sea * (0.47 + 0.34 * (n1 - 0.5) + 0.22 * (n2 - 0.5) + 0.08 * (n3 - 0.5));
        if (lo0 > -110 && lo0 < 110) for (const r of rays) {
          const cd = Math.cos((lo0 - r.lo) * D), c = sl * r.s + cl * r.c * cd, t = Math.acos(c > 1 ? 1 : c < -1 ? -1 : c) / D; if (t > r.far) continue;
          const ang = Math.atan2(Math.sin((lo0 - r.lo) * D) * cl, sl * r.c - cl * r.s * cd);
          const beam = Math.pow(Math.abs(Math.sin(ang * (2.5 + r.i % 3) + r.i + (n1 - 0.5) * 1.2) * Math.sin(ang * (5.5 + r.i % 2) + r.i * 2.1 + n1 * 2)), 2.2), f = 1 - t / r.far;
          a += r.k * (0.17 * Math.exp(-Math.pow(t / (r.a * 2.8), 2)) + 0.23 * beam * f * f * (0.35 + 1.1 * n2) * Math.min(1, t / r.a) + (t < r.a ? 0.05 - 0.10 * (t < r.a * 0.72) * (r.i < 2) : 0));
        }
        out[y * W + x] = Math.max(0, Math.min(255, a * 235));
      }
      if (y % 2) yield y;
    }
    return out;
  }
  root.MoonFace = { paint, SEAS, BRIGHT };
  if (typeof module !== 'undefined') module.exports = root.MoonFace;
})(typeof window !== 'undefined' ? window : globalThis);
