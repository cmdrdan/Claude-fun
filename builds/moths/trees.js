/* The places where the moths rest. Each one is a recipe: for a point it gives a colour (L, a, b) and a height; the light then falls on it from the upper left.
   Lengths are in moth lengths: a moth is about 1 long. */
(function (root) {
'use strict';
const N = root.Noise || require('./noise.js'), { noise, fbm, ridge, cells, spots, clamp, step, mix } = N;
const T = {};
T.birch = { name: 'Birch', at(x, y, o) {
  const wx = x + fbm(x * .5, y * .5, 2, 40) * .25, wy = y + fbm(x * .35, y * .5, 2, 44) * .35;
  let L = 90 + fbm(x * .5, y * 1.6, 3, 1) * 5, a = .4, b = 2.6 + fbm(x * .4, y * .8, 2, 5) * 2.4, h = fbm(x * .8, y * 5, 3, 9) * .12;
  /* fine lines round the trunk */
  const fine = noise(wx * .9, wy * 13, 12) * .6 + noise(wx * 1.7, wy * 27, 13) * .4; L -= Math.max(0, fine - .12) * 15; b += Math.max(0, fine) * 1.6;
  /* pink bark where the white has peeled */
  const peel = fbm(wx * .32, wy * .95, 3, 20), p = step(.2, .27, peel); if (p > 0) { L = mix(L, 78 + fine * 6, p); a = mix(a, 3.4, p); b = mix(b, 6.2, p); h -= p * .16; } const lip = step(.15, .2, peel) * (1 - p); L += lip * 3; h += lip * .14;
  /* breathing pores: short dark dashes that lie across the trunk */
  for (let i = 0; i < 2; i++) { const s = i ? 5.2 : 2.9, c = cells(wx * (i ? 1.5 : .8), wy * s, 60 + i * 9), px = (wx * (i ? 1.5 : .8) - c[3]) * (i ? 2.1 : 1.7), py = (wy * s - c[4]) * 2.6, big = c[2]; if (big > (i ? .5 : .32)) { const wob = noise(wx * 9, wy * 9, 70) * .16, d = Math.sqrt(px * px / (.12 + big * .42) + py * py * (3.4 - big * 1.6)) + wob, k = 1 - step(.42, .66, d); L = mix(L, 34 + big * 10, k * .92); a = mix(a, 1.4, k); b = mix(b, 2.6, k); h -= k * .1; h += step(.9, .6, d) * (1 - k) * .1; } }
  /* rare black scars */
  { const c = cells(wx * .19, wy * .26, 90), d = Math.abs(wx * .19 - c[3]) * 3 + Math.abs(wy * .26 - c[4]) * 7.5 + fbm(wx * 2.2, wy * 2.8, 3, 91) * .5, k = c[2] > .45 ? 1 - step(.42, .6, d) : 0; if (k > 0) { L = mix(L, 25 + ridge(wx * 3, wy * 2, 3, 95) * 16, k); a = mix(a, .6, k); b = mix(b, 1.6, k); h = mix(h, ridge(wx * 3, wy * 2, 3, 95) * .5 - .2, k); } }
  o[0] = L; o[1] = a; o[2] = b; o[3] = h;
} };
T.oak = { name: 'Oak', at(x, y, o) {
  /* long ridges that split and join, with deep dark gaps between them, and short cracks across */
  const wx = x + fbm(x * .5, y * .45, 3, 2) * .5, wy = y + fbm(x * .9, y * .5, 2, 6) * .8, c = cells(wx * 1.7, wy * .36, 10, 1), gap = c[1] - c[0], id = c[2], c2 = cells(wx * 2.6 + id * 7, wy * 1.05, 18, 1), crack = c2[1] - c2[0], rag = noise(x * 5, y * 2.4, 27) * .05 + noise(x * 13, y * 6, 28) * .03;
  const up = step(.02, .3, gap + rag), fine = step(.0, .11, crack + rag * .8), h = up * (.72 + .28 * fine) + id * .12, g = fbm(x * 7, y * 3, 4, 30), grain = noise(x * 21, y * 4, 35) * .6 + noise(x * 9, y * 2, 36) * .4;
  let L = 21 + up * 31 + fine * up * 9 + g * 9 * (.4 + up * .6) + grain * 4.5 * up + (id - .5) * 7, a = 1.5 - up * .9, b = 2.6 + up * 1.2 + g;
  const green = step(-.05, .45, fbm(x * .3, y * .22, 3, 50)) * up; a -= green * 2.7; b += green * 3.7; L += green;
  const s = spots(x * .95, y * .95, 77, .5, .07, .27, noise(x * 6, y * 6, 79) * .16), d = s[0]; if (d < 1) { const k = (1 - step(.9, 1, d)) * (.35 + up * .55), w = noise(x * 17, y * 17, 81); L = mix(L, 73 + w * 9 + step(.6, .95, d) * 4, k); a = mix(a, -2.2, k); b = mix(b, 3.4, k); }
  o[0] = L; o[1] = a; o[2] = b; o[3] = h * .8 + g * .12 + grain * .05;
} };
T.pine = { name: 'Pine', at(x, y, o) {
  const wx = x + fbm(x * .7, y * .7, 3, 3) * .55, wy = y + fbm(x * .7, y * .5, 3, 8) * .6, c = cells(wx * .72, wy * .42, 11), edge = c[1] - c[0], id = c[2], inside = step(.03, .1, edge + noise(x * 9, y * 9, 30) * .025);
  /* each plate is a stack of thin flakes */
  const lay = fbm(wx * 1.15 + id * 9, wy * .95 + id * 5, 3, 20) * 3.1 + edge * 2.4 + id * 3, fl = Math.floor(lay), fr = lay - fl, tone = N.hash(fl, Math.floor(id * 255), 5), rim = 1 - step(0, .16, fr), g = fbm(x * 7, y * 5, 2, 31);
  const L = mix(25 + g * 9, 58 + tone * 13 + g * 9 - rim * 13 + noise(x * 19, y * 8, 33) * 3, inside), a = mix(2.4, 3.4 + tone * 3.2 - (tone > .78 ? 4 : 0), inside), b = mix(2.4, 6 + tone * 2.6 - (tone > .78 ? 3 : 0), inside);
  o[0] = L; o[1] = a; o[2] = b; o[3] = inside * .6 + fr * .16 + tone * .1 + g * .05;
} };
T.plane = { name: 'Plane tree', at(x, y, o) {
  const wx = x + fbm(x * .8, y * .8, 3, 4) * .5, wy = y + fbm(x * .8, y * .8, 3, 9) * .5, n = [fbm(wx * .5, wy * .36, 3, 12), fbm(wx * .62, wy * .44, 3, 22), fbm(wx * .8, wy * .6, 3, 32), fbm(wx * 1.2, wy * .95, 3, 42)], g = fbm(x * 5, y * 5, 3, 50), dots = step(.35, .6, noise(x * 7, y * 9, 55));
  let L = 84, a = -1.2, b = 5.6, h = 0; const lay = (t, l, aa, bb, up) => { const k = step(t, t + .012, n[up]); if (k > 0) { L = mix(L, l, k); a = mix(a, aa, k); b = mix(b, bb, k); h += k * .22; } };
  lay(-.08, 76, -2.6, 6.6, 0); lay(.02, 68, -2.4, 5, 1); lay(.11, 60, -1, 3.4, 2); lay(.26, 50, .8, 4, 3); L += g * 5 - dots * 5; o[0] = L; o[1] = a; o[2] = b; o[3] = h + g * .07;
} };
T.lichen = { name: 'Lichen wall', at(x, y, o) {
  const g = fbm(x * 4, y * 4, 4, 3), st = fbm(x * .6, y * .6, 3, 7); let L = 55 + g * 13 + st * 7, a = .2, b = 1.6 + st * 1.4, h = g * .3;
  /* round crusts that grow outward, each with its own colour; the later ones lie over the earlier */
  for (let i = 0; i < 5; i++) {
    const s = [.42, .6, .9, 1.4, 2.3][i], w = noise(x * 2.2, y * 2.2, 60 + i) * .2 + noise(x * 6, y * 6, 64 + i) * .09, q = spots(x * s + i * 3.3, y * s, 80 + i * 13, .62, .16, .52, w), d = q[0]; if (d >= 1) continue;
    const kind = (q[1] * 97) % 1, rim = step(.74, .93, d), mid = step(.6, .1, d), warts = noise(x * 15, y * 15, 90) * .5 + .5, ring = noise(d * 7 + q[1] * 40, q[1] * 9, 95); let l2, a2, b2; if (kind < .42) { l2 = 76; a2 = -2.2; b2 = 2.8; } else if (kind < .7) { l2 = 68; a2 = -3.6; b2 = 6; } else if (kind < .8) { l2 = 69; a2 = 3.4; b2 = 11; } else if (kind < .9) { l2 = 40; a2 = .4; b2 = 1.4; } else { l2 = 85; a2 = -.5; b2 = 1.8; }
    const k = 1 - step(.94, 1, d); L = mix(L, l2 + rim * 6 - mid * 10 * warts + warts * 6 - 3 + ring * 3, k); a = mix(a, a2, k); b = mix(b, b2, k); h = mix(h, .25 + rim * .14 + warts * .18, k);
  }
  o[0] = L; o[1] = a; o[2] = b; o[3] = h;
} };
T.paper = { name: 'Wallpaper', at(x, y, o) {
  const P = 1.5, sx = ((x % P) + P) % P, band = step(.5, .53, sx) - step(1.0, 1.03, sx), row = Math.floor(y / 1.5), u = sx - .77, v = ((y % 1.5) + 1.5) % 1.5 - .75, col = Math.floor(x / P); let L = 82, a = -3.4, b = 1.4; L = mix(L, 72, band); a = mix(a, -4.6, band); b = mix(b, .4, band);
  /* a sprig: a flower with five petals, a stem and two leaves */
  const flip = (row + col) & 1 ? -1 : 1, px = u * flip, r = Math.hypot(px, v + .22), th = Math.atan2(v + .22, px), pet = .17 + .07 * Math.cos(5 * th), f = 1 - step(pet - .015, pet, r); if (f > 0) { L = mix(L, 62 + r * 60, f); a = mix(a, 13 - r * 20, f); b = mix(b, 5, f); const m = 1 - step(.045, .06, r); L = mix(L, 84, m); a = mix(a, 1, m); b = mix(b, 13, m); }
  const stem = 1 - step(.012, .024, Math.abs(px - Math.sin(v * 3.2 - .4) * .06)); if (stem > 0 && v > -.02 && v < .6) { L = mix(L, 46, stem); a = mix(a, -6, stem); b = mix(b, 6, stem); } for (const s of [1, -1]) { const lx = px * s - .13, ly = v - .24 - s * .1 + lx * .5, e = lx * lx / .0125 + ly * ly / .0021; if (e < 1) { L = 52; a = -6.5; b = 7; } }
  const weave = noise(x * 34, y * 6, 5) + noise(x * 6, y * 34, 6); o[0] = L + weave * 1.3; o[1] = a; o[2] = b; o[3] = weave * .012;
} };
/* soot: how the clean trunk looks after years of smoke. s from 0 to 1. */
const soot = (o, x, y, s) => { const k = s * (.82 + fbm(x * .7, y * 1.4, 2, 99) * .3); o[0] = mix(o[0], 21 + o[0] * .13, clamp(k)); o[1] *= 1 - k * .7; o[2] *= 1 - k * .6; };
/* Paint a piece of the wall: w by h dots, `unit` dots to a moth length, starting at (x0, y0). Gives L, a, b per dot with the light already on it. Can be done in slices. */
function paint(kind, w, h, unit, x0 = 0, y0 = 0, o = {}) {
  const t = T[kind], out = new Float32Array(w * h * 3), hi = new Float32Array((w + 1) * 2), q = [0, 0, 0, 0], bump = unit * .16; let row = 0;
  const line = (y, k) => { for (let x = 0; x <= w; x++) { t.at(x0 + x / unit, y0 + y / unit, q); if (o.soot) soot(q, x0 + x / unit, y0 + y / unit, o.soot); hi[k * (w + 1) + x] = q[3]; if (y >= 0 && x < w) { const i = (y * w + x) * 3; out[i] = q[0]; out[i + 1] = q[1]; out[i + 2] = q[2]; } } };
  line(-1, 0);
  const some = until => { while (row < h && (!until || performance.now() < until)) { const k = (row + 1) & 1, p = k ^ 1; line(row, k); for (let x = 0; x < w; x++) { const c = hi[k * (w + 1) + x], dx = hi[k * (w + 1) + x + 1] - c, dy = c - hi[p * (w + 1) + x], s = clamp((dx * .62 + dy * .78) * bump * 5.2, -15, 13), i = (row * w + x) * 3; out[i] = clamp(out[i] + s, 3, 99); } row++; } return row >= h; };
  if (!o.slices) some(); return { w, h, unit, kind, lab: out, some, get share() { return row / h; } };
}
/* L, a, b to dots for the screen */
function dots(p, from = 0, to = p.h, data) { const d = data || new Uint8ClampedArray(p.w * (to - from) * 4); for (let i = from * p.w, j = 0; i < to * p.w; i++, j += 4) { N.rgb(p.lab[i * 3], p.lab[i * 3 + 1], p.lab[i * 3 + 2], d, j); d[j + 3] = 255; } return d; }
const api = { T, paint, dots, soot };
root.Trees = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
