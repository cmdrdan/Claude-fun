/* A moth: 28 inherited numbers, each from 0 to 1, and how they become a pair of wings. */
(function (root) {
'use strict';
const N = root.Noise || require('./noise.js'), { noise, fbm, ridge, clamp, step, mix, bell } = N;
/* The names of the numbers. Three colours (ground, marks, speckles), then the shape of the pattern, then habits. */
const GENES = ['gL', 'ga', 'gb', 'mL', 'ma', 'mb', 'sL', 'sa', 'sb', 'share', 'soft', 'fine', 'long', 'turn', 'rough', 'net', 'specks', 'speckfine', 'bands', 'bandnum', 'wavy', 'rim', 'eye', 'grain', 'ox', 'oy', 'rest', 'careful'];
const G = Object.fromEntries(GENES.map((n, i) => [n, i])), ROUND = new Set([G.turn, G.rest]);
/* Parts of the list that travel together from one parent: a colour is not split up. */
const PARTS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10], [11, 12, 13], [14, 15], [16, 17], [18, 19, 20], [21], [22], [23], [24, 25], [26, 27]];
function wild(r) { const g = Array.from(GENES, () => r()), dull = r() < .55 ? .55 : 1.05; for (const i of [1, 2, 4, 5, 7, 8]) g[i] = clamp(.43 + (g[i] - .5) * dull); g[G.gL] = .15 + r() * .85; g[G.eye] = r() < .35 ? r() : r() * .3; g[G.bands] = r() < .5 ? r() : r() * .3; g[G.careful] = r() * .5; return g; }
/* A young moth takes each part from one parent or lies between them, and now and then a number slips. */
function young(p, q, r, slip = 1) {
  const g = new Array(GENES.length); for (const part of PARTS) { const c = r(), t = c < .32 ? 0 : c < .64 ? 1 : .25 + r() * .5; for (const i of part) { let d = q[i] - p[i]; if (ROUND.has(i)) d -= Math.round(d); g[i] = p[i] + d * t; } }
  for (let i = 0; i < g.length; i++) { const c = r(); if (c < .2 * slip) g[i] += bell(r) * .055; else if (c < .21 * slip) g[i] += bell(r) * .2; g[i] = ROUND.has(i) ? g[i] - Math.floor(g[i]) : g[i] < 0 ? -g[i] * .5 : g[i] > 1 ? 1 - (g[i] - 1) * .5 : g[i]; g[i] = Math.round(clamp(g[i]) * 1000) / 1000; } return g;
}
/* ---- the outline, right half, head up; a moth is about 1.2 across ---- */
const curve = (pts, n = 9) => { const out = []; for (let i = 0; i < pts.length; i++) { const p0 = pts[(i + pts.length - 1) % pts.length], p1 = pts[i], p2 = pts[(i + 1) % pts.length], p3 = pts[(i + 2) % pts.length]; for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t, f = j => .5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t3); out.push([f(0), f(1)]); } } return out; };
const FORE = curve([[.02, -.23], [.16, -.265], [.34, -.225], [.5, -.13], [.6, -.02], [.595, .045], [.53, .115], [.46, .195], [.4, .23], [.26, .14], [.12, .06], [.02, .02]]), HIND = curve([[.02, -.06], [.2, .04], [.4, .15], [.455, .24], [.42, .335], [.33, .4], [.22, .43], [.12, .4], [.04, .24]]);
const within = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
const off = (P, x, y) => { let d = 9; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const ax = P[j][0], ay = P[j][1], bx = P[i][0] - ax, by = P[i][1] - ay, t = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by)), ex = x - ax - bx * t, ey = y - ay - by * t; d = Math.min(d, ex * ex + ey * ey); } return Math.sqrt(d); };
const reach = (P, rx, ry, dx, dy) => { let best = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const ex = P[i][0] - P[j][0], ey = P[i][1] - P[j][1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue; const t = ((P[j][0] - rx) * ey - (P[j][1] - ry) * ex) / den, s = ((P[j][0] - rx) * dy - (P[j][1] - ry) * dx) / den; if (s >= -1e-6 && s <= 1.000001 && t > best) best = t; } return best; };
/* For a given size in dots, everything about the outline that does not depend on the moth. Kept, because it is slow to work out. */
const KEPT = new Map(), HALF = .64, TOP = -.36, LOW = .47;
function cutout(unit) {
  const key = Math.round(unit * 2) / 2; if (KEPT.has(key)) return KEPT.get(key); const w = Math.ceil(HALF * key) + 1, y0 = Math.floor(TOP * key), h = Math.ceil(LOW * key) - y0 + 1, kind = new Uint8Array(w * h), cover = new Float32Array(w * h), rim = new Float32Array(w * h), u = new Float32Array(w * h), v = new Float32Array(w * h), lift = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = (i + .5) / key, y = (j + y0 + .5) / key, k = j * w + i, df = off(FORE, x, y) * (within(FORE, x, y) ? 1 : -1), dh = off(HIND, x, y) * (within(HIND, x, y) ? 1 : -1);
    /* the furry body: head, thorax, tapering tail */
    const th = 1 - Math.hypot(x / .082, (y + .15) / .125), hd = 1 - Math.hypot(x / .052, (y + .275) / .045), tl = y > -.1 && y < .3 ? 1 - Math.abs(x) / (.055 * Math.sqrt(clamp((.3 - y) / .3))) : -9, body = Math.max(th, hd, tl), d = Math.max(df, dh, body * .05), half = .5 / key;
    cover[k] = clamp((d + half) * key); if (!cover[k]) continue; kind[k] = body > 0 ? 3 : df > -half ? 2 : 1; const P = kind[k] === 1 ? HIND : FORE, rx = .02, ry = kind[k] === 1 ? .06 : -.12, dx = x - rx, dy = y - ry, l = Math.hypot(dx, dy) || 1e-6; u[k] = clamp(l / Math.max(l, reach(P, rx, ry, dx / l, dy / l))); v[k] = Math.atan2(dy, dx); rim[k] = kind[k] === 1 ? dh : df;
    /* a little light and shade: the fore wing lies over the hind wing, the body is round */
    lift[k] = kind[k] === 3 ? Math.sqrt(clamp(body)) * 5 - 2.4 : kind[k] === 1 ? -4.5 * step(.06, 0, -df) - .6 : .8 + 1.8 * step(.03, 0, df) * (y < 0 ? 1 : -.4);
  }
  const c = { unit: key, w, h, y0, kind, cover, rim, u, v, lift }; KEPT.set(key, c); if (KEPT.size > 12) KEPT.delete(KEPT.keys().next().value); return c;
}
const colour = (g, i) => { const L = 14 + g[i] * 82; return [L, -11 + g[i + 1] * 27, -11 + g[i + 2] * 27]; };
/* the colour of a wing at one place */
function look(g) {
  const A = colour(g, 0), B = colour(g, 3), C = colour(g, 6), f = 1.6 * Math.pow(5.5, g[G.fine]), st = Math.pow(2, (g[G.long] - .15) * 2.6), an = g[G.turn] * Math.PI, ca = Math.cos(an), sa = Math.sin(an), bal = (.5 - g[G.share]) * 1.25, soft = .012 + g[G.soft] * g[G.soft] * .5, rough = .1 + g[G.rough] * .75, net = g[G.net], sp = g[G.specks], sf = 6 * Math.pow(4, g[G.speckfine]), bn = clamp(g[G.bands] * 1.5 - .3), num = 1.6 + g[G.bandnum] * 4.4, wv = g[G.wavy] * .28, rm = clamp(g[G.rim] * 1.6 - .5), ey = clamp(g[G.eye] * 1.5 - .4), gr = g[G.grain] * 9, ox = g[G.ox] * 6, oy = g[G.oy] * 6, o = [0, 0, 0];
  return (x, y, kind, u, v, rim, lift) => {
    const X = x + ox, Y = y + oy, px = (X * ca + Y * sa) * f / st, py = (Y * ca - X * sa) * f * st; let n = noise(px, py, 3) * .75 + noise(px * 2.1, py * 2.1, 5) * rough * .55 + noise(px * 4.6, py * 4.6, 7) * rough * .4; if (net > .02) n = mix(n, 1 - 3.2 * Math.abs(noise(px * .8, py * .8, 9)), net * .9);
    const t = step(bal - soft, bal + soft, n); let L = mix(A[0], B[0], t), a = mix(A[1], B[1], t), b = mix(A[2], B[2], t);
    if (bn > 0 && kind < 3) { const w = Math.cos((u * num + noise(x * 5, y * 5, 11) * wv + (kind === 1 ? .3 : 0)) * 6.283), k = step(.55, .8, w) * bn; L = mix(L, B[0] * .92, k); a = mix(a, B[1], k); b = mix(b, B[2], k); }
    if (sp > .04) { const k = step(.86 - sp * .8, .92 - sp * .8, noise(X * sf / Math.sqrt(st), Y * sf * Math.sqrt(st), 13) + noise(X * sf * 2.2, Y * sf * 2.2, 15) * .3); L = mix(L, C[0], k); a = mix(a, C[1], k); b = mix(b, C[2], k); }
    if (rm > 0 && kind < 3) { const k = rm * step(.085, .035, rim); L = mix(L, C[0], k); a = mix(a, C[1], k); b = mix(b, C[2], k); }
    if (ey > 0 && kind < 3) { const cx = kind === 2 ? .37 : .29, cy = kind === 2 ? -.045 : .28, d = Math.hypot(x - cx, y - cy) / (.055 + ey * .035), k = ey * (1 - step(.88, 1, d)); if (k > 0) { const m = d < .42 ? 10 : d < .7 ? C[0] : 16; L = mix(L, m, k); a = mix(a, d >= .42 && d < .7 ? C[1] : 0, k); b = mix(b, d >= .42 && d < .7 ? C[2] : 0, k); } }
    /* veins, scales, light */
    if (kind < 3) { const z = Math.abs(((v * 4.1 + 9) % 1) - .5) * u; L -= step(.05, .0, z) * 2.2 * u; } L += noise(x * 46, y * 46, 17) * (1.5 + gr * .5) + noise(x * 21, y * 21, 19) * gr * .5 + lift; o[0] = clamp(L, 4, 98); o[1] = a; o[2] = b; return o;
  };
}
/* All the dots of one moth, as L, a, b and how much of the dot is covered. w by h dots, the middle of the body at (cx, cy). */
function wings(g, unit) {
  const c = cutout(unit), at = look(g), w = c.w * 2, h = c.h, lab = new Float32Array(w * h * 3), cover = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < c.w; i++) { const k = j * c.w + i; if (!c.cover[k]) continue; const o = at((i + .5) / c.unit, (j + c.y0 + .5) / c.unit, c.kind[k], c.u[k], c.v[k], c.rim[k], c.lift[k]); for (const X of [c.w + i, c.w - 1 - i]) { const q = j * w + X; cover[q] = c.cover[k]; lab[q * 3] = o[0]; lab[q * 3 + 1] = o[1]; lab[q * 3 + 2] = o[2]; } }
  return { w, h, cx: c.w, cy: -c.y0, unit: c.unit, lab, cover };
}
function picture(m) { const d = new Uint8ClampedArray(m.w * m.h * 4); for (let i = 0; i < m.w * m.h; i++) if (m.cover[i]) { N.rgb(m.lab[i * 3], m.lab[i * 3 + 1], m.lab[i * 3 + 2], d, i * 4); d[i * 4 + 3] = m.cover[i] * 255; } return d; }
/* which way a moth sits: its own habit, more or less carefully kept. 0 is head up. */
const sits = (g, r) => g[G.rest] * Math.PI * 2 + bell(r) * (1 - g[G.careful]) * 1.1;
const api = { GENES, G, wild, young, wings, picture, sits, colour, cutout, FORE, HIND };
root.Moth = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
