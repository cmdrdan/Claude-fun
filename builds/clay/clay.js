/* Clay under a lamp. Every piece is a height map: the signs are cut into it, the pictures stand out of it.
   The lamp hangs low, so the light grazes the clay and every groove throws a shadow. Nothing else shows worn signs so well. */
(function () {
  'use strict';
  const G = globalThis.Lang, S = globalThis.Signs, Pics = globalThis.Pics, PAD = 1.6;

  // a soft random surface, made once, that repeats
  let grain = null; const GN = 256;
  function noise() {
    if (grain) return grain; const r = G.rng(4242), n = GN, out = new Float32Array(n * n), ease = t => t * t * t * (t * (t * 6 - 15) + 10);
    for (const [f, a] of [[4, 1], [8, 0.6], [16, 0.42], [32, 0.3], [64, 0.24], [128, 0.2]]) { const gx = new Float32Array(f * f), gy = new Float32Array(f * f); for (let i = 0; i < f * f; i++) { const w = r() * Math.PI * 2; gx[i] = Math.cos(w); gy[i] = Math.sin(w); }
      for (let y = 0; y < n; y++) { const v = (y + 0.5) / n * f, j = Math.floor(v) % f, t = v - Math.floor(v), T = ease(t), j1 = (j + 1) % f; for (let x = 0; x < n; x++) { const u = (x + 0.5) / n * f, i = Math.floor(u) % f, q = u - Math.floor(u), Q = ease(q), i1 = (i + 1) % f, a0 = j * f + i, b0 = j * f + i1, a1 = j1 * f + i, b1 = j1 * f + i1; const p = gx[a0] * q + gy[a0] * t, o = gx[b0] * (q - 1) + gy[b0] * t, k = gx[a1] * q + gy[a1] * (t - 1), l = gx[b1] * (q - 1) + gy[b1] * (t - 1); out[y * n + x] += a * ((p + (o - p) * Q) * (1 - T) + (k + (l - k) * Q) * T); } } }
    return (grain = out);
  }
  function blur(a, w, h, r) { const t = new Float32Array(a.length), k = 1 / (2 * r + 1); for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let i = -r; i <= r; i++) s += a[o + Math.min(w - 1, Math.max(0, i))]; for (let x = 0; x < w; x++) { t[o + x] = s * k; s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } } for (let x = 0; x < w; x++) { let s = 0; for (let i = -r; i <= r; i++) s += t[Math.min(h - 1, Math.max(0, i)) * w + x]; for (let y = 0; y < h; y++) { a[y * w + x] = s * k; s += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x]; } } return a; }
  function pad2d(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, w, h); return x; }
  const red = (x, w, h) => { const d = x.getImageData(0, 0, w, h).data, out = new Float32Array(w * h); for (let i = 0; i < out.length; i++) out[i] = d[i * 4] / 255; return out; };

  /* Turn a laid out piece into a height map. px: how many points to a unit. */
  function* shape(lay, set, px) {
    const w = Math.round((lay.w + PAD * 2) * px), h = Math.round((lay.h + PAD * 2) * px), cut = pad2d(w, h), up = pad2d(w, h), r = G.rng(lay.seed + 9), nz = noise(), O = PAD * px; cut.globalCompositeOperation = 'lighten';
    const wide = set ? set.hand.wide : 8; const marks = lay.items.filter(o => o.k === 'sign');
    for (let k = 0; k < 6; k++) { const v = Math.round(255 * (k + 1) / 6); cut.fillStyle = cut.strokeStyle = `rgb(${v},${v},${v})`; for (const o of marks) S.draw(cut, globalThis.Pieces.glyph(set, o.t), O + o.x * px, O + o.y * px, o.s * px, wide * 1.35 * (1 - k / 6.4), o.flip); if (k < 3) for (const o of lay.items) if (o.k === 'rule') { cut.lineWidth = px * 0.05 * (1 - k / 4); cut.beginPath(); cut.moveTo(O + o.x * px, O + o.y * px); cut.quadraticCurveTo(O + (o.x + o.x2) / 2 * px, O + (o.y + 0.05) * px, O + o.x2 * px, O + (o.y - 0.02) * px); cut.stroke(); } }
    yield; const look = { on: '#fff', off: '#4a4a4a', low: '#4e4e4e' }; for (const o of lay.items) { if (o.k === 'land') { up.strokeStyle = '#8a8a8a'; up.lineWidth = px * 0.07; up.lineCap = 'round'; up.beginPath(); for (let i = 0; i <= 60; i++) { const X = i / 60 * 32, Y = globalThis.Field ? globalThis.Field.shore(X) : 16.6; up[i ? 'lineTo' : 'moveTo'](O + (o.X + X * o.u) * px, O + (o.Y + Y * o.u) * px); } up.stroke(); up.lineWidth = px * 0.055; up.strokeStyle = '#6a6a6a'; up.beginPath(); for (const [X, Y] of [[4, 19.6], [9.5, 20.6], [15.5, 19.8], [21, 20.7], [27, 19.7]]) for (const k of [0, 1.5]) { const s = o.u * px, a = O + o.X * px + (X + k) * s, b = O + o.Y * px + Y * s; up.moveTo(a, b); up.quadraticCurveTo(a + 0.4 * s, b - 0.75 * s, a + 0.8 * s, b); up.quadraticCurveTo(a + 1.1 * s, b + 0.3 * s, a + 1.5 * s, b); } up.stroke(); continue; } if (o.k === 'pic') Pics.draw(up, o.pic, O + o.x * px, O + o.y * px, o.s * px, look); }
    yield; const C = red(cut, w, h), U = red(up, w, h); yield; blur(C, w, h, 1); blur(U, w, h, Math.max(1, Math.round(px * 0.022))); blur(U, w, h, Math.max(1, Math.round(px * 0.022)));
    yield; let toy = null; if (lay.shape === 'toy') { const t = pad2d(w, h); Pics.P[lay.gift](Pics.pen(t, w / 2, h / 2, px * 4.6, { on: '#fff', off: '#fff', low: '#fff' })); toy = red(t, w, h); const fat = new Float32Array(toy.length); for (const q of [3, 7, 13, 22]) { const b = blur(Float32Array.from(toy), w, h, Math.round(q * px / 44)); yield; for (let i = 0; i < fat.length; i++) if (toy[i] > 0.5) fat[i] += Math.max(0, b[i] - 0.47) * 0.47; } toy = fat; const cutToy = pad2d(w, h); Pics.P[lay.gift](Pics.pen(cutToy, w / 2, h / 2, px * 4.6, { on: '#000', off: '#fff', low: '#000' })); C.set(blur(red(cutToy, w, h), w, h, Math.max(1, Math.round(px * 0.03)))); }
    const out = new Float32Array(w * h * 4), H = new Float32Array(w * h), T = 0.72, R = lay.shape === 'chip' ? 0.75 : 1.05, ox = Math.floor(r() * GN), oy = Math.floor(r() * GN), wob = 0.22, chips = [];
    // what is written stays whole: bites and cracks keep away from it
    const full = lay.items.filter(o => o.k !== 'land').map(o => (o.k === 'sign' ? [o.x - 0.5 * o.s, o.y - 0.5 * o.s, o.x + 0.5 * o.s, o.y + 0.5 * o.s] : o.k === 'rule' ? [o.x, o.y, o.x2, o.y] : [o.x, o.y - o.s / 2, o.x + o.w, o.y + o.s / 2])), room = (x, y) => full.reduce((m, [a, b, c, d]) => Math.min(m, Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - y, 0, y - d))), 9);
    if (!lay.fresh) for (let k = 0, n = lay.shape === 'disc' ? 2 : 4; k < 40 && chips.length < n; k++) { const a = r() * 4, side = Math.floor(a), t = a - side, x = side === 1 ? lay.w : side === 3 ? 0 : t * lay.w, y = side === 0 ? 0 : side === 2 ? lay.h : t * lay.h, s = Math.min(0.25 + r() * 0.5, (room(x, y) - 0.28) / 1.25); if (s > 0.24) chips.push([x, y, s]); }
    let crack = null; if (lay.shape === 'slab') for (let k = 0; k < 14 && !crack; k++) { const c = { x: lay.w * (0.15 + r() * 0.7), a: (r() - 0.5) * 0.7, top: r() < 0.5, long: lay.h * (0.16 + r() * 0.16) }; let ok = true; for (let t = 0; t < c.long * 0.9; t += 0.2) if (room(c.x + t * c.a, c.top ? t : lay.h - t) < 0.3) ok = false; if (ok) crack = c; } const worn = lay.worn ? Array.from({ length: 3 }, () => [r() * lay.w, r() * lay.h, 1.5 + r() * 1.6]) : [];
    const N = (x, y) => { x += ox + 512; y += oy + 512; const i = x | 0, j = y | 0, u = x - i, v = y - j, a = (j & 255) << 8, b = ((j + 1) & 255) << 8, c = i & 255, d = (i + 1) & 255; return (nz[a + c] * (1 - u) + nz[a + d] * u) * (1 - v) + (nz[b + c] * (1 - u) + nz[b + d] * u) * v; };
    for (let j = 0; j < h; j++) { if (j % 12 === 11) yield; for (let i = 0; i < w; i++) {
      const q = j * w + i, x = i / px - PAD, y = j / px - PAD, n1 = N(i * 34 / px, j * 34 / px), n2 = N(i * 8.3 / px + 40, j * 8.3 / px + 90); let d;
      if (toy) { const f = toy[q]; H[q] = f > 0 ? Math.sqrt(Math.min(1, f)) * 1.75 + n1 * 0.02 - C[q] * 0.16 * Math.min(1, f * 6) : 0; out[q * 4 + 2] = f > 0 ? 1 : 0; out[q * 4 + 3] = C[q] * Math.min(1, f * 6); continue; }
      if (lay.shape === 'disc') d = lay.w / 2 - 0.15 - Math.hypot(x - lay.w / 2, y - lay.h / 2); else { const c = 0.75, ax = lay.w / 2 - Math.abs(x - lay.w / 2) - c, ay = lay.h / 2 - Math.abs(y - lay.h / 2) - c; d = c - Math.hypot(Math.min(0, ax), Math.min(0, ay)); if (ax > 0 && ay > 0) d = c + Math.min(ax, ay); else if (ax > 0) d = c + ay; else if (ay > 0) d = c + ax; if (ax <= 0 && ay <= 0) d = c - Math.hypot(ax, ay); }
      d += n2 * wob; let rough = 0; for (const [a, b, s] of chips) { const e = Math.hypot(x - a, y - b) - s * (1 + n2 * 0.5); if (e < d) { d = e; rough = 1; } }
      if (d <= 0) { H[q] = 0; out[q * 4 + 2] = 0; continue; }
      const e = Math.min(1, d / R), edge = rough ? Math.min(1, e * 2.2) * 0.4 + 0.6 * (1 - (1 - e) ** 3) : 1 - (1 - e) ** 3.2, bulge = 0.2 * (1 - ((x - lay.w / 2) / (lay.w / 2)) ** 2) * (1 - ((y - lay.h / 2) / (lay.h / 2)) ** 2); let v = edge * (T + bulge) + n1 * 0.02 + n2 * 0.03 * e, deep = 1; for (const [a, b, s] of worn) deep *= 1 - 0.72 * Math.max(0, 1 - Math.hypot(x - a, y - b) / s) ** 0.6;
      if (crack) { const into = crack.top ? y : lay.h - y, thin = 0.045 * (1 - into / crack.long); if (thin > 0) { const cx = crack.x + into * crack.a + N(7, j * 14 / px) * 0.35 + N(90, j * 50 / px) * 0.14, k = Math.abs(x - cx); if (k < thin) v -= (thin - k) * 3; } }
      v += U[q] * 0.17 * e * (0.75 + deep * 0.25) - C[q] * 0.135 * deep * e; H[q] = v; out[q * 4 + 2] = Math.min(1, d * 6); out[q * 4 + 3] = C[q] * deep;
    } } yield;
    const B = blur(Float32Array.from(H), w, h, Math.round(px * 0.11)); for (let q = 0; q < H.length; q++) { out[q * 4] = H[q]; out[q * 4 + 1] = B[q]; } return { w, h, px, data: out };
  }

  const all = g => { let r; do r = g.next(); while (!r.done); return r.value; }, form = (...a) => all(shape(...a));

  const VERT = `#version 300 es
  in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
  const FRAG = `#version 300 es
  precision highp float; precision highp sampler2D;
  uniform sampler2D T, N; uniform vec2 res, size, pan; uniform float zoom, pad, ink; uniform vec3 lamp; uniform vec4 press; out vec4 o;
  // height of the clay, or of the cloth beside it
  vec4 tex(vec2 u) { vec2 t = (u + pad) / size; if (t.x < 0. || t.y < 0. || t.x > 1. || t.y > 1.) return vec4(0.); return texture(T, t); }
  float gr(vec2 u) { return texture(N, u).r; }
  float hgt(vec2 u) { return tex(u).r; }
  void main() {
    vec2 px = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y), u = (px - res * .5) / zoom + pan; vec4 t = tex(u); float on = smoothstep(.0, .5, t.b), e = max(.018, .75 / zoom);
    float h = t.r; vec2 g = vec2(hgt(u + vec2(e, 0.)) - hgt(u - vec2(e, 0.)), hgt(u + vec2(0., e)) - hgt(u - vec2(0., e))) / (2. * e);
    // the cloth: a plain weave
    vec2 wv = u * 17.; float over = mod(floor(wv.x) + floor(wv.y), 2.); vec2 f = fract(wv) - .5; float thr = over > .5 ? f.y : f.x, along = over > .5 ? f.x : f.y; float fade = clamp((zoom - 14.) / 30., 0., 1.);
    vec2 cg = (over > .5 ? vec2(along * .9, thr * 2.2) : vec2(thr * 2.2, along * .9)) * -.42 * fade; float fuzz = gr(u * .11) * .8 + gr(u * 1.1) * .5; cg += fuzz * .06;
    g = mix(cg, g, on); vec3 n = normalize(vec3(-g, 1.));
    vec3 P = vec3(u, h), L = lamp - P; float d = length(L); vec3 l = L / d;
    // walk toward the lamp and see whether anything stands in the way
    float sh = 1., run = length(L.xy), j = fract(sin(dot(px, vec2(12.9898, 78.233))) * 43758.5453); for (int i = 0; i < 34; i++) { float s = (float(i) + j) / 34.; s *= s; float a = s * min(run, 6.) / run; if (a > 1.) break; vec3 q = P + L * a; float gap = q.z + .012 - hgt(q.xy); sh = min(sh, .5 + gap / (.045 + a * .55)); if (sh <= 0.) break; } sh = clamp(sh, 0., 1.); sh = sh * sh * (3. - 2. * sh);
    float ao = clamp(1. + (h - t.g) * 2.6, .45, 1.12); if (on < .5) { float near = tex(u).g; ao = 1. - clamp(near * 1.1, 0., .55); }
    float c1 = gr(u * .021 + .3), c2 = gr(u * .09), c3 = gr(u * .45); vec3 clay = mix(vec3(.50, .56, .585), vec3(.62, .655, .64), clamp(.5 + c1 * .9 + c2 * .35, 0., 1.)); clay = mix(clay, vec3(.42, .46, .50), clamp(c2 * 1.1 - .1, 0., .7)); clay += c3 * .05; clay *= mix(1., .72, clamp(t.a * 1.2, 0., 1.)); clay = mix(clay, vec3(.74, .755, .72), clamp((h - t.g) * 5., 0., .35));
    vec3 cloth = vec3(.17, .335, .37) * (1. + fuzz * .35 + (over - .5) * .1 * fade); vec3 base = mix(cloth, clay, on);
    float fall = 1. / (1. + d * d / 95.), dif = max(0., dot(n, l)), wrap = max(0., (dot(n, l) + .25) / 1.25); vec3 hv = normalize(l + vec3(0., 0., 1.)); float spec = pow(max(0., dot(n, hv)), 26.) * .16 * on;
    vec3 warm = vec3(1.0, .83, .58) * 2.5 * fall, sky = vec3(.33, .42, .53); vec3 col = base * (warm * mix(dif, wrap, .12) * sh + sky * ao * (.72 + .28 * n.z)) + warm * spec * sh;
    // ink drawing for those who want to see the signs plainly
    if (ink > 0.) { vec3 paper = mix(vec3(.80, .85, .83), vec3(.89, .92, .89), .5 + c1 * .4); vec3 plain = mix(paper, vec3(.11, .17, .21), smoothstep(.12, .5, t.a)); float rise = smoothstep(.03, .10, h - t.g); plain = mix(plain, vec3(.46, .54, .57), rise * .0); col = mix(col, mix(col * .6, plain, on), ink); }
    float vig = 1. - .22 * smoothstep(.55, 1.15, length((px / res - .5) * vec2(1.1, 1.2)) * 1.5); col *= mix(vig, 1., ink); col = col / (1. + max(0., max(col.r, max(col.g, col.b)) - .75) * .55); o = vec4(pow(clamp(col, 0., 1.), vec3(1. / 1.18)), 1.); }`;

  function program(gl, vs, fs) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.linkProgram(p); const U = {}; if (gl.getProgramParameter(p, gl.LINK_STATUS)) for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; U[n] = gl.getUniformLocation(p, n); } return { p, U }; }

  /* The painter: one WebGL canvas for clay and for the field. */
  class Light {
    constructor(canvas) { this.cv = canvas; this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true }); if (!this.gl) return; this.start(); }
    start() { const gl = this.gl; gl.getExtension('EXT_color_buffer_float'); this.linear = !!gl.getExtension('OES_texture_float_linear'); this.clay = program(gl, VERT, FRAG); if (globalThis.Field) this.land = program(gl, VERT, globalThis.Field.FRAG); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); for (const q of [this.clay, this.land]) if (q) gl.bindAttribLocation(q.p, 0, 'p'), gl.linkProgram(q.p), this.again(q); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); this.grain = this.texture({ w: GN, h: GN, one: noise() }, true); }
    again(q) { const gl = this.gl; for (let i = 0; i < gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(q.p, i).name; q.U[n] = gl.getUniformLocation(q.p, n); } }
    texture(m, wrap) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); if (m.one) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, m.w, m.h, 0, gl.RED, gl.FLOAT, m.one); else if (m.bytes) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, m.w, m.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, m.bytes); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, m.w, m.h, 0, gl.RGBA, gl.FLOAT, m.data); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return { t, w: m.w, h: m.h, px: m.px }; }
    drop(t) { if (t) this.gl.deleteTexture(t.t); }
    bind(q, list) { const gl = this.gl; gl.useProgram(q.p); list.forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t.t); gl.uniform1i(q.U[n], i); }); }
    // v: { w, h: size in points, zoom: points to a unit, pan: middle of the view, lamp, ink }
    piece(t, v) { const gl = this.gl, q = this.clay, U = q.U; this.bind(q, [['T', t], ['N', this.grain]]); gl.viewport(0, this.cv.height - v.h, v.w, v.h); gl.uniform2f(U.res, v.w, v.h); if (v.h !== this.cv.height) gl.viewport(0, 0, v.w, v.h); gl.uniform2f(U.size, t.w / t.px, t.h / t.px); gl.uniform2f(U.pan, v.pan[0], v.pan[1]); gl.uniform1f(U.zoom, v.zoom); gl.uniform1f(U.pad, PAD); gl.uniform1f(U.ink, v.ink || 0); gl.uniform3f(U.lamp, ...v.lamp); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  }
  globalThis.Clay = { form, shape, all, Light, PAD, noise, blur, program, GN };
})();
