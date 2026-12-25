/* The field: the island seen from above. Everything has a real height, and the sun stands low in the morning and the evening.
   Buried walls hardly rise above the grass; you see them only when the light comes in almost flat. Archaeologists find real ones that way, from aeroplanes. */
(function () {
  'use strict';
  const G = globalThis.Lang, X0 = -5, Y0 = -9, X1 = 37, Y1 = 29;
  const shore = x => 16.9 + Math.sin(x * 0.31 + 1) * 0.55 + Math.sin(x * 0.83) * 0.22;
  const HEIGHT = { stone: 1.35, big: 2.1, small: 0.95, wall: 0.42, low: 0.076 };
  // where the sun stands at time t: 0 sunrise, 0.5 noon, 1 sunset. Toward the sun: x to the right, y down (the sea side), and how steeply up
  function sun(t, slant) { const x = Math.cos(Math.PI * t), s = Math.sin(Math.PI * t), y = slant + (1 - slant) * s * 0.9, l = Math.hypot(x, y), up = Math.tan((7.5 + 50 * s) * Math.PI / 180); return { x: x / l, y: y / l, up, low: 1 - Math.min(1, s * 1.5) }; }

  function* lay(isl, px) {
    const w = Math.round((X1 - X0) * px), h = Math.round((Y1 - Y0) * px), H = new Float32Array(w * h), nz = globalThis.Clay.noise(), GN = 256, r = G.rng(isl.seed * 17 + 1), at = id => isl.places.find(p => p.id === id);
    const N = (x, y) => { x += 700.5; y += 700.5; const i = x | 0, j = y | 0, u = x - i, v = y - j, a = (j & 255) * GN, b = ((j + 1) & 255) * GN, c = i & 255, d = (i + 1) & 255; return (nz[a + c] * (1 - u) + nz[a + d] * u) * (1 - v) + (nz[b + c] * (1 - u) + nz[b + d] * u) * v; };
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d', { willReadFrequently: true }), Q = (x, y) => [(x - X0) * px, (y - Y0) * px];
    /* ground colours. The alpha says what it is: 255 grass, 200 bare ground, 140 leaves, 80 stone, 20 water */
    const img = c.createImageData(w, h), D = img.data;
    for (let j = 0; j < h; j++) { if (j % 10 === 9) yield; const y = j / px + Y0; for (let i = 0; i < w; i++) {
      const x = i / px + X0, q = j * w + i, n = N(x * 2.1, y * 2.1), m = N(x * 9, y * 9), s = shore(x) + n * 0.5, up = Math.min(5.5, Math.max(0, 3.6 - y + n * 1.2 + Math.sin(x * 0.4) * 0.7)); let v, a = 255, col;
      if (y > s) { const deep = Math.min(1, (y - s) / 5); v = -0.12 - 0.3 * Math.min(1, (y - s) / 1.2); a = 20; col = [84 - 52 * deep, 150 - 66 * deep, 158 - 46 * deep]; const foam = Math.abs(y - s - 0.35 - m * 0.3); if (foam < 0.1) col = [206, 224, 220]; }
      else { const sand = Math.max(0, 1 - (s - y) / 1.7); v = 0.05 + n * 0.05 + m * 0.008 + Math.min(1, (s - y) / 2) * 0.12; v += up * up * 0.055 + (up > 0 ? Math.min(1, up) * (N(x * 5.5, y * 5.5) * 0.4 + Math.abs(N(x * 3, y * 3)) * 0.5) : 0); const dry = Math.max(0, Math.min(1, 0.5 + n * 1.1)); col = [142 + 34 * dry, 150 + 14 * dry, 86 + 22 * dry]; if (up > 0.6) { const k = Math.min(1, (up - 0.6) / 3); col = col.map((z, i) => z * (1 - k) + [122, 116, 112][i] * k); } if (sand > 0) { const k = Math.min(1, sand * 1.5); col = col.map((z, i) => z * (1 - k) + [214, 200, 160][i] * k); a = 255 - 55 * k; } }
      H[q] = v; D[q * 4] = col[0]; D[q * 4 + 1] = col[1]; D[q * 4 + 2] = col[2]; D[q * 4 + 3] = a; } }
    yield; const each = (x0, y0, x1, y1, f) => { const [a, b] = Q(x0, y0), [d, e] = Q(x1, y1); for (let j = Math.max(0, Math.floor(b)); j < Math.min(h, e); j++) for (let i = Math.max(0, Math.floor(a)); i < Math.min(w, d); i++) f(j * w + i, i / px + X0, j / px + Y0); };
    const paint = (q, col, a, k = 1) => { for (let i = 0; i < 3; i++) D[q * 4 + i] = D[q * 4 + i] * (1 - k) + col[i] * k; if (k > 0.5) D[q * 4 + 3] = a; };
    // worn paths between the houses, the well and the shore
    const homes = ['potter', 'fisher', 'herder'].map(k => at('house ' + k)), well = at('well'), seg = (p, q) => { const l = Math.hypot(q.x - p.x, q.y - p.y); each(Math.min(p.x, q.x) - 2, Math.min(p.y, q.y) - 2, Math.max(p.x, q.x) + 2, Math.max(p.y, q.y) + 2, (i, x, y) => { const t = Math.max(0, Math.min(1, ((x - p.x) * (q.x - p.x) + (y - p.y) * (q.y - p.y)) / l / l)), d = Math.hypot(x - p.x - t * (q.x - p.x), y - p.y - t * (q.y - p.y)) + N(x * 3, y * 3) * 0.2; if (d < 0.34) { const k = Math.min(1, (0.34 - d) * 6) * 0.5; paint(i, [196, 180, 134], 200, k); H[i] -= k * 0.02; } }); };
    homes.forEach(p => seg({ x: p.x, y: p.y + 1.4 }, well)); seg(well, at('boat'));
    yield; // loose stones
    for (let k = 0; k < 46; k++) { const x = r() * 34 - 1, y = 1 + r() * 14.6, s = 0.07 + r() * r() * 0.22; if (isl.places.some(p => Math.hypot(p.x - x, p.y - y) < 2.1)) continue; each(x - s * 2, y - s * 2, x + s * 2, y + s * 2, (i, a, b) => { const d = 1 - Math.hypot(a - x, (b - y) * 1.3) / s + N(a * 20, b * 20) * 0.3; if (d > 0) { H[i] += Math.sqrt(Math.min(1, d)) * s * 0.9; paint(i, [168, 168, 160], 80); } }); }
    // tufts and bushes
    for (let k = 0; k < 90; k++) { const x = r() * 40 - 4, y = -4 + r() * 19.6, s = 0.1 + r() * 0.2; if (isl.places.some(p => Math.hypot(p.x - x, p.y - y) < 1.9)) continue; each(x - s * 1.6, y - s * 1.6, x + s * 1.6, y + s * 1.6, (i, a, b) => { const d = 1 - Math.hypot(a - x, b - y) / s + N(a * 26, b * 26) * 0.8; if (d > 0) { H[i] += Math.min(1, d) * s * 0.8; paint(i, [104, 122, 70], 140, 0.85); } }); }
    yield; const tree = (p, R, T, col) => each(p.x - R * 1.6, p.y - R * 1.6, p.x + R * 1.6, p.y + R * 1.6, (i, x, y) => { const n = N(x * 13, y * 13); let top = 0; for (let k = 0; k < 9; k++) { const g = k * 2.4 + p.x, o = k ? R * (0.36 + 0.28 * (k % 3) / 2) : 0, s = R * (k ? 0.5 - (k % 3) * 0.05 : 0.62), d = Math.hypot(x - p.x - Math.cos(g) * o, y - p.y - Math.sin(g) * o) / s + n * 0.09; if (d < 1) top = Math.max(top, T * (k ? 0.62 : 0.7) + T * 0.34 * Math.sqrt(1 - d * d) * (k ? 0.85 : 1)); } if (top) { H[i] += top + n * T * 0.04; paint(i, col.map(v => v * (0.94 + n * 0.3)), 140); } });
    tree(at('tree big'), 1.35, HEIGHT.big, [92, 118, 66]); tree(at('tree small'), 0.7, HEIGHT.small, [118, 142, 78]);
    { const p = at('stone'); each(p.x - 1, p.y - 1, p.x + 1, p.y + 1, (i, x, y) => { const d = Math.max(Math.abs(x - p.x) / 0.36, Math.abs(y - p.y) / 0.25) + N(x * 12, y * 12) * 0.2; if (d < 1) { H[i] += HEIGHT.stone * Math.min(1, (1 - d) * 7 + 0.4) + N(x * 9, y * 9) * 0.08; paint(i, [176, 180, 178], 80); } else if (d < 1.9) paint(i, [186, 172, 130], 200, (1.9 - d) * 0.6); }); }
    each(well.x - 1.2, well.y - 1.2, well.x + 1.2, well.y + 1.2, (i, x, y) => { const d = Math.hypot(x - well.x, y - well.y), g = Math.atan2(y - well.y, x - well.x); if (d < 0.44) { H[i] = -1; paint(i, [40, 62, 74], 80); } else if (d < 0.82) { const block = Math.abs(Math.sin(g * 5.5)); H[i] += 0.36 * Math.min(1, block * 5) + 0.04 * N(x * 10, y * 10); paint(i, [182, 182, 172], 80); } else if (d < 1.15) paint(i, [190, 176, 134], 200, (1.15 - d) * 2); });
    { const p = at('boat'); each(p.x - 1.7, p.y - 1, p.x + 1.7, p.y + 1, (i, x, y) => { const u = (x - p.x) / 1.35, v = (y - p.y) / (0.52 * Math.sqrt(Math.max(0, 1 - u * u * u * u))), d = Math.max(Math.abs(u), Math.abs(v)); if (Math.abs(u) < 1 && Math.abs(v) < 1) { const rim = Math.max(0, 1 - Math.abs(Math.abs(v) - 0.86) * 6), rib = Math.abs(u * 6 % 1) < 0.16 && Math.abs(v) < 0.8 ? 0.1 : 0; H[i] += 0.16 + rim * 0.32 + rib + (Math.abs(u) > 0.86 ? 0.25 : 0); paint(i, rim > 0.3 ? [150, 116, 82] : [104, 80, 62], 80); } }); }
    yield; // a ruined house: the walls stand as low as h
    const house = (p, tall, who) => { const W = 1.62, L = 1.2; each(p.x - 3.4, p.y - 2.4, p.x + 3.4, p.y + 2.8, (i, x, y) => { const u = Math.abs(x - p.x), v = y - p.y, wall = (Math.abs(u - W) < 0.2 && Math.abs(v) < L + 0.2) || (Math.abs(Math.abs(v) - L) < 0.2 && u < W + 0.2) || (Math.abs(x - p.x + 0.35) < 0.14 && v < -0.1 && v > -L), door = v > 0 && Math.abs(v - L) < 0.24 && Math.abs(x - p.x - 0.5) < 0.42, n = N(x * 6, y * 6), b = Math.abs(N(x * 15, y * 15)); if (tall < 0.2) { const k = Math.min(Math.max(Math.abs(u - W), Math.abs(v) - L - 0.05), Math.max(Math.abs(Math.abs(v) - L), u - W - 0.05), Math.max(Math.abs(x - p.x + 0.35), v + 0.1, -v - L)) / 0.3; if (k < 1 && !door) { const c = Math.cos(Math.max(0, k) * Math.PI / 2); H[i] += tall * c * c * (0.95 + n * 0.3); } return; } if (wall && !door) { H[i] += Math.max(0.1, tall * (0.72 + n * 0.75)) - (b < 0.03 ? 0.09 : 0); paint(i, [186, 184, 170], 80); } else if (u < W && Math.abs(v) < L) { H[i] -= 0.03; paint(i, [184, 168, 126], 200, 0.7); } });
      const blob = (x, y, s, t, col, hole) => each(x - s * 1.3, y - s * 1.3, x + s * 1.3, y + s * 1.3, (i, a, b) => { const d = Math.hypot(a - x, b - y) / s; if (d < 1) { H[i] += hole && d < 0.55 ? -0.05 : t * Math.sqrt(1 - d * d * 0.8); paint(i, hole && d < 0.55 ? [70, 58, 54] : col, 80); } });
      if (who === 'potter') { const s = p.x > 16 ? -1 : 1; for (const [x, y, q] of [[2.35, -0.6, 0.3], [2.75, 0.05, 0.26], [2.2, 0.2, 0.24], [2.5, 0.75, 0.3], [-0.95, -0.55, 0.22], [2.95, -0.75, 0.2]]) blob(p.x + s * x, p.y + y, q, 0.42, [174, 120, 92], true); }
      if (who === 'herder') { const s = p.x > 16 ? -1 : 1, cx = p.x + s * 2.75, cy = p.y + 0.1; for (let k = 0; k < 17; k++) { const g = k / 18 * Math.PI * 2 + 0.6; blob(cx + Math.cos(g) * 0.98, cy + Math.sin(g) * 1.2, 0.1, 0.4, [128, 104, 78]); } }
      if (who === 'fisher') { const s = p.x > 16 ? -1 : 1, cx = p.x + s * 2.7, cy = p.y; for (let k = 0; k < 4; k++) { const y = cy - 1 + k * 0.62; for (const x of [-0.62, 0.62]) blob(cx + x, y, 0.09, 0.62, [120, 98, 78]); each(cx - 0.62, y - 0.06, cx + 0.62, y + 0.06, i => { H[i] += 0.4; paint(i, [150, 132, 104], 80); }); for (let f = 0; f < 4; f++) blob(cx - 0.42 + f * 0.28, y + 0.12, 0.085, 0.3, [196, 206, 206]); } } };
    homes.forEach(p => house(p, HEIGHT.wall, p.id.slice(6))); house(at('house birder'), HEIGHT.low, 'birder');
    yield; const data = new Float32Array(w * h * 4), put = () => { const B = globalThis.Clay.blur(Float32Array.from(H), w, h, Math.round(px * 0.34)); for (let q = 0; q < H.length; q++) { data[q * 4] = H[q]; data[q * 4 + 1] = B[q]; } }; put();
    return { w, h, px, heights: { w, h, data }, colours: { w, h, bytes: new Uint8Array(D.buffer) }, H, put, each, paint };
  }
  const make = (...a) => globalThis.Clay.all(lay(...a));
  /* A pit: one step square, straight sides, with a small heap of earth beside it. full: a piece of clay still lies in it. again: only the bottom is made anew. */
  function pit(f, x, y, full, again) { f.each(x - 1.5, y - 1.2, x + 1.7, y + 1.2, (i, a, b) => { const u = Math.max(Math.abs(a - x), Math.abs(b - y)), d = Math.hypot(a - x - 1.05, (b - y) * 0.8) / 0.52; if (u < 0.5) { const p = (a - x) * 0.94 + (b - y) * 0.34, q = (b - y) * 0.94 - (a - x) * 0.34, lie = full && Math.abs(p) < 0.3 && Math.abs(q) < 0.21; f.H[i] = lie ? -0.1 : -0.55; f.paint(i, lie ? [196, 204, 210] : [112, 90, 66], lie ? 80 : 200); } else if (d < 1 && !again) { f.H[i] += 0.34 * (1 - d * d); f.paint(i, [138, 110, 78], 200); } }); f.put(); }

  const FRAG = `#version 300 es
  precision highp float; precision highp sampler2D;
  uniform sampler2D T, C, N; uniform vec2 res, pan, org, size; uniform float zoom, low, wind; uniform vec3 sun; out vec4 o;
  float gr(vec2 u) { return texture(N, u).r; }
  float hgt(vec2 u) { return texture(T, (u - org) / size).r; }
  void main() {
    vec2 px = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y), u = (px - res * .5) / zoom + pan, t = (u - org) / size; vec4 T0 = texture(T, t), c = texture(C, t); float h = T0.r, e = max(.03, .8 / zoom);
    vec2 g = vec2(hgt(u + vec2(e, 0.)) - hgt(u - vec2(e, 0.)), hgt(u + vec2(0., e)) - hgt(u - vec2(0., e))) / (2. * e);
    float grass = smoothstep(.86, .98, c.a), leaf = 1. - smoothstep(.02, .12, abs(c.a - .55)), water = 1. - smoothstep(.1, .2, c.a), near = clamp((zoom - 9.) / 22., 0., 1.);
    float b1 = gr(u * .23), b2 = gr(u * .9 + .37), b3 = gr(vec2(u.x, u.y * .5) * min(2.3, zoom / 130.)); float fz = min(1.9, zoom / 150.), dz = .004; vec2 bl = vec2(gr(u * fz) - gr(u * fz + vec2(dz, 0.)), gr(u * fz + .5) - gr(u * fz + vec2(.5, .5 + dz)));
    g += bl * (grass * mix(3., 1.6, low) + leaf * 9.) * near;
    vec2 wv = vec2(gr(u * vec2(.10, .34)) - gr(u * vec2(.10, .34) + vec2(0., .01)), gr(u * vec2(.13, .5)) - gr(u * vec2(.13, .5) + vec2(0., .012))); g += water * vec2(wv.x * .3, wv.y * 1.7);
    vec3 n = normalize(vec3(-g, 1.)), l = normalize(sun);
    // walk toward the sun
    float sh = 1., far = clamp((2.9 - h) / sun.z, .5, 17.), j = fract(sin(dot(px, vec2(12.9898, 78.233))) * 43758.5453); for (int i = 0; i < 72; i++) { float s = (float(i) + j) / 72.; float a = s * s * .35 * far + s * .65 * far; vec2 q = u + sun.xy * a; float gap = h + .012 + sun.z * a - hgt(q); sh = min(sh, .5 + gap / (.02 + a * .035)); if (sh <= 0.) break; } sh = smoothstep(0., 1., clamp(sh, 0., 1.)); sh = mix(sh, .5 + .5 * sh, water * .6);
    float ao = clamp(1. + (h - T0.g) * 1.5, .5, 1.1); vec3 base = pow(c.rgb, vec3(1.5)); base *= 1. + (b1 * .26 + b2 * .2 * near + b3 * .24 * near) * (grass + leaf * .8) + (b2 * .12) * (1. - grass);
    vec3 light = mix(vec3(1.5, 1.45, 1.32), vec3(2.15, 1.42, .78), low), sky = mix(vec3(.42, .47, .52), vec3(.30, .37, .56), low); float dif = max(0., dot(n, l)), flatten = mix(1., 1. / max(.16, l.z), low * .82); vec3 col = base * (light * dif * flatten * sh * mix(1., .62, low) + sky * ao);
    vec3 hv = normalize(l + vec3(0., 0., 1.)); col += water * light * pow(max(0., dot(n, hv)), 60.) * .5 * sh; col = col / (1. + max(0., max(col.r, max(col.g, col.b)) - .8) * .6);
    float vig = 1. - .16 * smoothstep(.6, 1.2, length((px / res - .5) * 1.5)); o = vec4(pow(clamp(col * vig, 0., 1.), vec3(1. / 1.45)), 1.); }`;

  // f: { t: heights, c: colours } as textures. v: { w, h, zoom, pan, sun }
  function draw(light, f, v) { const gl = light.gl, q = light.land, U = q.U; light.bind(q, [['T', f.t], ['C', f.c], ['N', light.grain]]); gl.viewport(0, 0, v.w, v.h); gl.uniform2f(U.res, v.w, v.h); gl.uniform2f(U.org, X0, Y0); gl.uniform2f(U.size, X1 - X0, Y1 - Y0); gl.uniform2f(U.pan, v.pan[0], v.pan[1]); gl.uniform1f(U.zoom, v.zoom); gl.uniform1f(U.low, v.sun.low); const l = 1 / v.sun.up; gl.uniform3f(U.sun, v.sun.x, v.sun.y, v.sun.up); gl.drawArrays(gl.TRIANGLES, 0, 3); return l; }
  globalThis.Field = { make, lay, pit, sun, shore, FRAG, draw, HEIGHT, X0, Y0, X1, Y1 };
})();
