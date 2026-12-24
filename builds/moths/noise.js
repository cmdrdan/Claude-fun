/* Chance, noise and colour. Everything here gives the same answer for the same numbers, so a wood can be grown again. */
(function (root) {
'use strict';
function chance(seed) { let s = (seed >>> 0) || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const bell = r => Math.sqrt(-2 * Math.log(1 - r() * .999999)) * Math.cos(2 * Math.PI * r());
const PERM = new Uint8Array(512), GX = new Float32Array(256), GY = new Float32Array(256);
{ const r = chance(20261224), p = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) PERM[i] = p[i & 255]; for (let i = 0; i < 256; i++) { const a = r() * Math.PI * 2; GX[i] = Math.cos(a); GY[i] = Math.sin(a); } }
/* smooth noise, about -1 to 1. k picks a different sheet of it. */
function noise(x, y, k = 0) {
  const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, kx = (X + k * 37) & 255, ky = (Y + k * 91) & 255, a = PERM[kx] + ky, b = PERM[(kx + 1) & 255] + ky;
  const g0 = PERM[a & 255], g1 = PERM[b & 255], g2 = PERM[(a + 1) & 255], g3 = PERM[(b + 1) & 255], fu = u * u * u * (u * (u * 6 - 15) + 10), fv = v * v * v * (v * (v * 6 - 15) + 10);
  const n0 = GX[g0] * u + GY[g0] * v, n1 = GX[g1] * (u - 1) + GY[g1] * v, n2 = GX[g2] * u + GY[g2] * (v - 1), n3 = GX[g3] * (u - 1) + GY[g3] * (v - 1), t = n0 + (n1 - n0) * fu; return 1.42 * (t + (n2 + (n3 - n2) * fu - t) * fv);
}
const fbm = (x, y, oct, k = 0) => { let s = 0, a = .5, t = 0; for (let i = 0; i < oct; i++) { s += a * noise(x, y, k + i); t += a; a *= .5; x *= 2.03; y *= 2.03; } return s / t; };
/* ridges: sharp crests, broad valleys */
const ridge = (x, y, oct, k = 0) => { let s = 0, a = .5, t = 0; for (let i = 0; i < oct; i++) { const n = 1 - Math.abs(noise(x, y, k + i)); s += a * n * n; t += a; a *= .5; x *= 2.05; y *= 2.05; } return s / t; };
const hash = (x, y, k) => PERM[(PERM[(PERM[x & 255] + y) & 255] + k) & 255] / 255;
/* cells: distance to the nearest point, to the second nearest, and that cell's own number */
const CELL = [0, 0, 0, 0, 0];
function cells(x, y, k = 0, loose = .9) {
  const X = Math.floor(x), Y = Math.floor(y); let d1 = 9, d2 = 9, id = 0, cx = 0, cy = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const px = X + i + .5 + (hash(X + i, Y + j, k) - .5) * loose, py = Y + j + .5 + (hash(X + i, Y + j, k + 57) - .5) * loose, d = (px - x) * (px - x) + (py - y) * (py - y); if (d < d1) { d2 = d1; d1 = d; id = hash(X + i, Y + j, k + 113); cx = px; cy = py; } else if (d < d2) d2 = d; }
  CELL[0] = Math.sqrt(d1); CELL[1] = Math.sqrt(d2); CELL[2] = id; CELL[3] = cx; CELL[4] = cy; return CELL;
}
/* round spots scattered about: gives how far out in the topmost spot we are (0 middle, 1 rim, over 1 none), its number and its size */
const SPOT = [0, 0, 0];
function spots(x, y, k, share, small, big, wob = 0) {
  const X = Math.floor(x), Y = Math.floor(y); let best = 9, top = -1, id = 0, size = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const n = hash(X + i, Y + j, k + 113); if (n > share) continue; const px = X + i + hash(X + i, Y + j, k), py = Y + j + hash(X + i, Y + j, k + 57), R = small + (big - small) * hash(X + i, Y + j, k + 171), d = Math.sqrt((px - x) * (px - x) + (py - y) * (py - y)) / R + wob, up = hash(X + i, Y + j, k + 201); if (d < 1 && up > top) { top = up; best = d; id = n / share; size = R; } }
  SPOT[0] = best; SPOT[1] = id; SPOT[2] = size; return SPOT;
}
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
/* colour as the eye sees it: L light to dark, a green to red, b blue to yellow (OKLab, scaled by 100) */
function rgb(L, a, b, out, i) {
  L /= 100; a /= 100; b /= 100; const l = L + .3963377774 * a + .2158037573 * b, m = L - .1055613458 * a - .0638541728 * b, s = L - .0894841775 * a - 1.291485548 * b, l3 = l * l * l, m3 = m * m * m, s3 = s * s * s;
  out[i] = gamma(4.0767416621 * l3 - 3.3077115913 * m3 + .2309699292 * s3); out[i + 1] = gamma(-1.2684380046 * l3 + 2.6097574011 * m3 - .3413193965 * s3); out[i + 2] = gamma(-.0041960863 * l3 - .7034186147 * m3 + 1.707614701 * s3);
}
const GAMMA = new Uint8ClampedArray(4097); for (let i = 0; i <= 4096; i++) { const x = i / 4096; GAMMA[i] = 255 * (x <= .0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - .055); }
const gamma = x => GAMMA[x <= 0 ? 0 : x >= 1 ? 4096 : (x * 4096) | 0];
/* and back: a dot on the screen (0 to 255) to L, a, b */
const lin = c => { c /= 255; return c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); };
function lab(r, g, b, out, i) { r = lin(r); g = lin(g); b = lin(b); const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); out[i] = 100 * (.2104542553 * l + .793617785 * m - .0040720468 * s); out[i + 1] = 100 * (1.9779984951 * l - 2.428592205 * m + .4505937099 * s); out[i + 2] = 100 * (.0259040371 * l + .7827717662 * m - .808675766 * s); }
const api = { lab,  chance, bell, noise, fbm, ridge, cells, spots, hash, clamp, step, mix, rgb };
root.Noise = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
