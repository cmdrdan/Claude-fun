/* Draws a flake as ice under a microscope: clear glass with coloured light from two sides, on a dark blue ground. */
(function (root) {
'use strict';
const S = root.Snow || require('./flake.js'), plans = {};
/* for every point of the picture: the three cells around it and how near each one is */
function plan(R, P, room) {
  const key = R + '/' + P + '/' + room; if (plans[key]) return plans[key]; const M = S.map(R + 44), { id } = M, N = P * P, at = new Int32Array(N * 3).fill(-1), by = new Float32Array(N * 3), k = 2 * R * room / P, far = M.R + 1, one = (q, r) => { const [a, b] = S.fold(q, r); return a + b > M.R ? -1 : id[a * far + b]; };
  for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) { const X = (x + .5 - P / 2) * k, Y = (y + .5 - P / 2) * k; if (X * X + Y * Y > R * R * 1.02) continue; const r = X / .8660254037844386, q = Y - r / 2, /* one arm points straight up */ q0 = Math.floor(q), r0 = Math.floor(r), u = q - q0, v = r - r0, o = (y * P + x) * 3; if (u + v < 1) { at[o] = one(q0, r0); at[o + 1] = one(q0 + 1, r0); at[o + 2] = one(q0, r0 + 1); by[o] = 1 - u - v; by[o + 1] = u; by[o + 2] = v; } else { at[o] = one(q0 + 1, r0 + 1); at[o + 1] = one(q0, r0 + 1); at[o + 2] = one(q0 + 1, r0); by[o] = u + v - 1; by[o + 1] = 1 - u; by[o + 2] = 1 - v; } }
  return plans[key] = { P, at, by, k, tall: new Float32Array(N), low: new Float32Array(N) };
}
const GROUND = [[22, 34, 104], [10, 14, 52]], WARM = [255, 126, 92], COOL = [120, 226, 255];
/* o: room = how much space around the flake (1 = none), shade = only the outline, from/to = the ring to show, whole = the rest dimmed */
function draw(ctx, flake, P, o = {}) {
  const pl = plan(flake.R, P, o.room || 1.06), { at, by, tall, low } = pl, { ice, c } = flake, img = ctx.createImageData(P, P), px = img.data, N = P * P, C = P / 2, thick = flake.thick || (flake.thick = new Float32Array(ice.length)); for (let i = 0; i < ice.length; i++) thick[i] = ice[i] ? 1 + Math.min(1.6, Math.max(0, c[i] - .7) * .62) : 0;
  for (let i = 0, j = 0; i < N; i++, j += 3) { const a = at[j], b = at[j + 1], d = at[j + 2]; tall[i] = (a < 0 ? 0 : thick[a] * by[j]) + (b < 0 ? 0 : thick[b] * by[j + 1]) + (d < 0 ? 0 : thick[d] * by[j + 2]); }
  /* a little softer, so that steps in the grid do not show */
  for (let y = 1; y < P - 1; y++) for (let x = 1, i = y * P + 1; x < P - 1; x++, i++) low[i] = tall[i] * .36 + (tall[i - 1] + tall[i + 1] + tall[i - P] + tall[i + P]) * .16;
  const s = .5 / pl.k, bend = 1.15, a0 = o.from === undefined ? -1 : o.from, a1 = o.to === undefined ? 1e9 : o.to;
  for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) {
    const i = y * P + x, o4 = i * 4, dx = x - C, dy = y - C, rr = Math.sqrt(dx * dx + dy * dy) / C, g = Math.min(1, rr), hx = (dx * .35 + dy * .55) / P; let R0 = GROUND[0][0] + (GROUND[1][0] - GROUND[0][0]) * g + hx * 34, G0 = GROUND[0][1] + (GROUND[1][1] - GROUND[0][1]) * g + hx * 6, B0 = GROUND[0][2] + (GROUND[1][2] - GROUND[0][2]) * g - hx * 12;
    const h = low[i]; if (h > .02) {
      const m = h > 1 ? 1 : h, inside = m > .5 ? 1 : m * 2; let nx = 0, ny = 0; if (x > 0 && y > 0 && x < P - 1 && y < P - 1) { nx = (low[i - 1] - low[i + 1]) * s * 6; ny = (low[i - P] - low[i + P]) * s * 6; } const l = Math.sqrt(nx * nx + ny * ny), f = l > .001 ? Math.min(1, l * bend) / l : 0; nx *= f; ny *= f;
      if (o.shade) { const q = inside; R0 += (222 - R0) * q; G0 += (232 - G0) * q; B0 += (250 - B0) * q; }
      else {
        const warm = Math.max(0, nx * .62 - ny * .78), cool = Math.max(0, -nx * .8 + ny * .6), side = Math.max(0, nx * .5 + ny * .86), t = Math.max(0, h - 1), body = inside * (.34 + t * .22 + (1 - g) * .06);
        R0 += (150 - R0) * body + warm * 235 + cool * 40 + side * 60; G0 += (190 - G0) * body + warm * 130 + cool * 150 + side * 60; B0 += (250 - B0) * body + warm * 90 + cool * 190 + side * 130;
        const glint = Math.max(0, warm - .62) * 1.7; R0 += glint * 120; G0 += glint * 150; B0 += glint * 150;
      }
    }
    if (a0 > 0 || a1 < 1e8) { const Y = Math.abs(dx) * pl.k, X = Math.abs(dy) * pl.k, hex = Math.max(Y / .8660254, X + Y * .5773503), inn = hex >= a0 && hex <= a1; if (!inn) { const l = (R0 + G0 + B0) / 3; R0 = R0 * .16 + l * .1 + 6; G0 = G0 * .16 + l * .1 + 9; B0 = B0 * .16 + l * .12 + 26; } }
    px[o4] = R0; px[o4 + 1] = G0; px[o4 + 2] = B0; px[o4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}
const api = { draw, plan }; root.Look = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
