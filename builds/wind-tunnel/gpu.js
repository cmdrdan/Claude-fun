// The air and the ink on the graphics card (WebGL2). The sums are the same as in lbm.js.
//
// The ink: every speck of the picture remembers how far the wind has carried it from where it would
// be in an empty tunnel. That small map of shifts is carried along by the air. To paint, each pixel
// asks "which ink line was this air on when it came in?" and draws that line. So the lines stay thin
// and sharp however much the air stretches and curls them.
(function () {
'use strict';
const L = window.LBM, M = window.MEASURE;
const f1 = (v) => { const s = String(v); return /[.e]/.test(s) ? s : s + '.0'; };

const VERT = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
const AIR = HEAD + `
uniform sampler2D A, B, C, G;      // nine numbers per cell, then density and wind; G: where the shapes are
uniform ivec2 size;
uniform vec4 fan;                  // wind, pressure at the way in, relaxation time, start of the soft zone
const ivec2 E[9] = ivec2[9](ivec2(0,0),ivec2(1,0),ivec2(0,1),ivec2(-1,0),ivec2(0,-1),ivec2(1,1),ivec2(-1,1),ivec2(-1,-1),ivec2(1,-1));
const int OPP[9] = int[9](0,3,4,1,2,7,8,5,6);
const float W[9] = float[9](${L.W.map(f1).join(',')});
float eq(int i, float r, vec2 u){ float c = 3.0 * dot(vec2(E[i]), u); return W[i] * (r + c + 0.5 * c * c - 1.5 * dot(u, u)); }
float at(int i, ivec2 p){
  if (i < 4) return texelFetch(A, p, 0)[i];
  if (i < 8) return texelFetch(B, p, 0)[i - 4];
  return texelFetch(C, p, 0).x;
}
float bounce(ivec2 p, int i, vec4 here, vec4 wall){
  int o = OPP[i];
  float q = max(here.x / (here.x - wall.x), 0.02), a = at(o, p), cu = 3.0 * W[i] * dot(vec2(E[i]), wall.zw);
  if (q < 0.5) {
    ivec2 n = p + E[i];
    if (n.x < 1 || n.x > size.x - 2 || texelFetch(G, n, 0).y < 0.0) return a + 2.0 * cu;
    return 2.0 * q * a + (1.0 - 2.0 * q) * at(o, n) + 2.0 * cu;
  }
  return (a + (2.0 * q - 1.0) * at(i, p)) / (2.0 * q) + cu / q;
}
`;
const STEP = AIR + `
layout(location=0) out vec4 a; layout(location=1) out vec4 b; layout(location=2) out vec4 c;
void main(){
  ivec2 me = ivec2(gl_FragCoord.xy), p = ivec2(me.x, clamp(me.y, 1, size.y - 2));
  float f[9]; float r; vec2 u;
  if (p.x == 0) { r = fan.y; u = vec2(fan.x, 0.0); for (int i = 0; i < 9; i++) f[i] = eq(i, r, u); }
  else if (p.x == size.x - 1) { r = 0.0; u = texelFetch(C, ivec2(p.x - 1, p.y), 0).zw; for (int i = 0; i < 9; i++) f[i] = eq(i, r, u); }
  else {
    vec4 g = texelFetch(G, p, 0);
    if (g.y < 0.0) {
      float n = 0.0; r = 0.0;
      for (int i = 1; i < 9; i++) if (texelFetch(G, p + E[i], 0).y >= 0.0) { n += 1.0; r += texelFetch(C, p + E[i], 0).y; }
      r = n > 0.0 ? r / n : 0.0; if (!(r > -0.3 && r < 0.3)) r = 0.0;
      u = g.zw;
      for (int i = 0; i < 9; i++) f[i] = eq(i, r, u);
    } else {
      if (g.y < 0.5) {
        f[0] = texelFetch(A, p, 0).x; f[1] = texelFetch(A, p - E[1], 0).y; f[2] = texelFetch(A, p - E[2], 0).z; f[3] = texelFetch(A, p - E[3], 0).w;
        f[4] = texelFetch(B, p - E[4], 0).x; f[5] = texelFetch(B, p - E[5], 0).y; f[6] = texelFetch(B, p - E[6], 0).z; f[7] = texelFetch(B, p - E[7], 0).w;
        f[8] = texelFetch(C, p - E[8], 0).x;
      } else {
        f[0] = texelFetch(A, p, 0).x;
        for (int i = 1; i < 9; i++) {
          vec4 s = texelFetch(G, p - E[i], 0);
          f[i] = s.y < 0.0 ? bounce(p, i, g, s) : at(i, p - E[i]);
        }
      }
      r = f[0] + f[1] + f[2] + f[3] + f[4] + f[5] + f[6] + f[7] + f[8];
      u = vec2(f[1] - f[3] + f[5] - f[6] - f[7] + f[8], f[2] - f[4] + f[5] + f[6] - f[7] - f[8]);
      if (!(r > -0.5 && r < 0.5 && dot(u, u) < 0.12)) {
        if (!(r > -9.0 && r < 9.0 && abs(u.x) < 9.0 && abs(u.y) < 9.0)) { r = 0.0; u = vec2(fan.x, 0.0); }
        r = clamp(r, -0.2, 0.2); u *= min(1.0, 0.3 / max(length(u), 1e-6));
        for (int i = 0; i < 9; i++) f[i] = eq(i, r, u);
      }
      float P = r - 1.5 * dot(u, u), d1 = u.x + u.y, d2 = u.y - u.x;
      float n1 = 0.5 * (f[1] + f[3]) - (P + 4.5 * u.x * u.x) / 9.0, n2 = 0.5 * (f[2] + f[4]) - (P + 4.5 * u.y * u.y) / 9.0;
      float n5 = 0.5 * (f[5] + f[7]) - (P + 4.5 * d1 * d1) / 36.0, n6 = 0.5 * (f[6] + f[8]) - (P + 4.5 * d2 * d2) / 36.0;
      float xx = 2.0 * (n1 + n5 + n6), yy = 2.0 * (n2 + n5 + n6), xy = 2.0 * (n5 - n6);
      float tau = 0.5 * (fan.z + sqrt(fan.z * fan.z + ${f1(18 * Math.SQRT2 * L.SMAG * L.SMAG)} * sqrt(xx * xx + yy * yy + 2.0 * xy * xy)));
      float wp = 1.0 / tau, wm = p.x < ${L.CALM} ? 1.0 : 1.0 / (0.5 + ${f1(L.MAGIC)} / (tau - 0.5));
      float m1 = wm * (0.5 * (f[1] - f[3]) - u.x / 3.0), m2 = wm * (0.5 * (f[2] - f[4]) - u.y / 3.0);
      float m5 = wm * (0.5 * (f[5] - f[7]) - d1 / 12.0), m6 = wm * (0.5 * (f[6] - f[8]) - d2 / 12.0);
      f[0] -= wp * (f[0] - P * 4.0 / 9.0);
      f[1] -= wp * n1 + m1; f[3] -= wp * n1 - m1; f[2] -= wp * n2 + m2; f[4] -= wp * n2 - m2;
      f[5] -= wp * n5 + m5; f[7] -= wp * n5 - m5; f[6] -= wp * n6 + m6; f[8] -= wp * n6 - m6;
      float sq = (${f1(L.HUSH)} - wp) * (xx + yy) / 12.0; f[0] += 8.0 * sq; for (int i = 1; i < 9; i++) f[i] -= sq;
      float z = (float(p.x) - fan.w) / (float(size.x - 2) - fan.w);
      if (z > 0.0) { z *= z * ${f1(L.SOFT)} / float(size.y - 2); for (int i = 0; i < 9; i++) f[i] += z * (eq(i, 0.0, vec2(fan.x, 0.0)) - f[i]); }
    }
  }
  if (me.y == p.y) { a = vec4(f[0], f[1], f[2], f[3]); b = vec4(f[4], f[5], f[6], f[7]); c = vec4(f[8], r, u); }
  else { a = vec4(f[0], f[1], f[4], f[3]); b = vec4(f[2], f[8], f[7], f[6]); c = vec4(f[5], r, u.x, 0.0); }
}`;
// the push on each shape: one output pixel for each cell that touches it
const PUSH = AIR + `
uniform sampler2D LIST; out vec4 o;
void main(){
  vec4 e = texelFetch(LIST, ivec2(gl_FragCoord.xy), 0); ivec2 p = ivec2(e.xy);
  if (e.z < 0.0) { o = vec4(texelFetch(C, p, 0).zw, 0.0, 1.0); return; }
  vec4 g = texelFetch(G, p, 0); vec2 s = vec2(0.0);
  for (int i = 1; i < 9; i++) { vec4 t = texelFetch(G, p - E[i], 0); if (t.y < -0.5 && abs(-t.y - 1.0 - e.z) < 0.5) s -= (bounce(p, i, g, t) + at(OPP[i], p)) * vec2(E[i]); }
  o = vec4(s, 0.0, 1.0);
}`;
// start the air from a picture of density and wind (x: spare, y: density, zw: wind)
const START = AIR + `
uniform vec4 from;   // size of the source inside its rim, then widths shown by source and by target
layout(location=0) out vec4 a; layout(location=1) out vec4 b; layout(location=2) out vec4 c;
void main(){
  vec2 q = (gl_FragCoord.xy - 1.0) / float(size.y - 2) * from.y + 0.5; q = clamp(q, vec2(0.5), from.xy + 0.5);
  ivec2 i = ivec2(floor(q)); vec2 t = q - vec2(i); ivec2 m = ivec2(from.xy) + 1;
  vec4 s = mix(mix(texelFetch(C, min(i, m), 0), texelFetch(C, min(i + ivec2(1,0), m), 0), t.x), mix(texelFetch(C, min(i + ivec2(0,1), m), 0), texelFetch(C, min(i + 1, m), 0), t.x), t.y);
  float r = s.y; vec2 u = s.zw;
  float far = smoothstep(0.0, 0.6, (gl_FragCoord.x - 1.0) / float(size.y - 2) - from.x / max(from.y, 1.0)); r *= 1.0 - far; u = mix(u, vec2(fan.x, 0.0), far);   // past the end of the source: undisturbed wind
  if (!(r > -0.5 && r < 0.5 && dot(u, u) < 0.2)) { r = 0.0; u = vec2(fan.x, 0.0); }
  a = vec4(eq(0,r,u), eq(1,r,u), eq(2,r,u), eq(3,r,u)); b = vec4(eq(4,r,u), eq(5,r,u), eq(6,r,u), eq(7,r,u)); c = vec4(eq(8,r,u), r, u);
}`;
const WIND = HEAD + `uniform sampler2D C; out vec4 o; void main(){ o = vec4(texelFetch(C, ivec2(gl_FragCoord.xy), 0).zw * ${f1(1 / M.SPEED)}, 0.0, 1.0); }`;
// Two half floats per number, a coarse one and a fine one: enough for smooth lines on every phone.
const SPLIT = `vec4 pack(vec2 d){ vec2 h = floor(d * 64.0 + 0.5) / 64.0; return vec4(h, d - h); } vec2 pull(vec4 t){ return t.xy + t.zw; }
`;
const INK = HEAD + SPLIT + `
uniform sampler2D D, V; uniform vec2 grid; uniform vec4 air;  // ink map size; air grid size and cells per width
uniform vec3 go;                                              // time step, wind, forgetting
out vec4 o;
vec2 wind(vec2 x){ return texture(V, (x * air.z + 1.0) / air.xy).xy; }
vec2 cubic(vec2 uv){
  vec2 p = uv * grid, c = floor(p - 0.5) + 0.5, f = p - c;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), w12 = w1 + w2;
  vec2 a = (c - 1.0) / grid, b = (c + w2 / w12) / grid, e = (c + 2.0) / grid;
  vec4 s = texture(D, vec2(b.x, a.y)) * w12.x * w0.y + texture(D, vec2(a.x, b.y)) * w0.x * w12.y + texture(D, b) * w12.x * w12.y + texture(D, vec2(e.x, b.y)) * w3.x * w12.y + texture(D, vec2(b.x, e.y)) * w12.x * w3.y;
  return pull(s) / (w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y);
}
void main(){
  vec2 x = gl_FragCoord.xy / grid.y;
  vec2 y = x - go.x * wind(x - 0.5 * go.x * wind(x));
  vec2 d = y.x <= 0.0 ? vec2(0.0) : cubic(y * grid.y / grid);
  d += x - y - vec2(go.x * go.y, 0.0);
  d.x *= go.z; d = clamp(d, vec2(-8.0, -1.0), vec2(8.0, 1.0));
  o = pack(d);
}`;
const COPY = HEAD + SPLIT + `
uniform sampler2D D; uniform vec3 scale; out vec4 o;   // scale.z: how many widths the source shows
void main(){   // past the end of the source its swirls go on as in a mirror and die down to undisturbed lines
  vec2 q = gl_FragCoord.xy * scale.xy; float over = max(0.0, q.x - 1.0);
  o = pack(pull(texture(D, vec2(max(0.0, 1.0 - abs(1.0 - q.x)), q.y))) * (1.0 - smoothstep(0.0, 1.0, over * scale.z)));
}`;
const PAINT = window.INKPAINT;   // the look of the ink lives in paint.js

class Flow {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('no WebGL2');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('no float textures');
    this.canvas = canvas; this.progs = {}; this.fbo = {};
    for (const [k, src] of Object.entries({ STEP, PUSH, START, WIND, INK, COPY, PAINT: HEAD + SPLIT + PAINT })) this.progs[k] = this.program(src);
    gl.bindVertexArray(gl.createVertexArray());
    this.waiting = []; this.n = 0; this.travel = 0; this.load = 0; this.head = 0; this.fan = 1; this.ink = null; this.shapes = 0;
    this.pending = 0;
  }
  program(src) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, src]]) {
      const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(sh));
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  tex(w, h, fmt, linear, data) {
    const gl = this.gl, t = gl.createTexture(), F = { a32: [gl.RGBA32F, gl.RGBA, gl.FLOAT], a16: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] }[fmt];
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, F[0], w, h, 0, F[1], data ? gl.FLOAT : F[2], data || null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, linear ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_MAG_FILTER, linear ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }
  frame(...texs) {
    const gl = this.gl, f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    texs.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
    gl.drawBuffers(texs.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) throw new Error('cannot draw to float textures');
    return f;
  }
  use(name, target, w, h, texs) {
    const gl = this.gl, pr = this.progs[name];
    gl.useProgram(pr.p); gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, w, h);
    let i = 0;
    for (const k in texs) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, texs[k]); if (pr.u[k]) gl.uniform1i(pr.u[k], i); i++; }
    return pr.u;
  }
  go() { this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }
  // Build (or rebuild) the air at n cells per tunnel-width. Whatever was flowing carries on.
  air(n, long) {
    const gl = this.gl, old = this.sets && { sets: this.sets, i: this.i, nx: this.nx, ny: this.n, frames: this.frames, extra: [this.geo, this.vel, this.velF] };
    const p = M.plan(n, long);
    this.n = n; this.long = long; this.nx = p.nx; this.pad = p.pad; this.w = p.nx + 2; this.h = n + 2; this.nu = p.nu;
    const mk = () => [0, 1, 2].map(() => this.tex(this.w, this.h, 'a32'));
    this.sets = [mk(), mk()]; this.frames = this.sets.map((s) => this.frame(...s)); this.i = 0;
    this.geoData = new Float32Array(this.w * this.h * 4); for (let k = 0; k < this.w * this.h; k++) this.geoData[4 * k] = 99;
    this.geo = this.tex(this.w, this.h, 'a32', false, this.geoData);
    this.vel = this.tex(this.w, this.h, 'a16', true); this.velF = this.frame(this.vel);
    this.blown = false;
    if (old) this.begin(old.sets[old.i][2], old.nx, old.ny);
    else this.begin(null);
    if (old) { old.sets.flat().forEach((t) => gl.deleteTexture(t)); old.frames.forEach((f) => gl.deleteFramebuffer(f)); gl.deleteTexture(old.extra[0]); gl.deleteTexture(old.extra[1]); gl.deleteFramebuffer(old.extra[2]); }
  }
  // start from a density-and-wind picture (a texture), or from an empty tunnel
  begin(tex, nx, ny) {
    const gl = this.gl;
    let mine = null;
    if (!tex) { const d = new Float32Array(16); for (let i = 0; i < 4; i++) d[4 * i + 2] = M.SPEED; mine = tex = this.tex(2, 2, 'a32', false, d); nx = ny = 0; }
    const u = this.use('START', this.frames[this.i], this.w, this.h, { A: this.geo, B: this.geo, C: tex, G: this.geo });
    gl.uniform2i(u.size, this.w, this.h); gl.uniform4f(u.fan, M.SPEED, 0, 0, 0); gl.uniform4f(u.from, nx, ny, 0, 0);
    this.go(); if (mine) gl.deleteTexture(mine);
  }
  beginFrom(data, w, h) {   // data: rgba floats, w*h including the rim
    const t = this.tex(w, h, 'a32', false, data); this.begin(t, w - 2, h - 2); this.gl.deleteTexture(t);
  }
  // Tell the air where the shapes are: g from SHAPES.raster, plus how each shape is moving (cells per step)
  shape(g, count, moves, probes) {
    const gl = this.gl, { w, h } = this, D = this.geoData, kind = this.kind && this.kind.length === w * h ? this.kind : (this.kind = new Int16Array(w * h));
    const list = [];
    for (let k = 0; k < w * h; k++) kind[k] = g.dist[k] <= 0 ? -(g.id[k] + 1) : 0;
    const off = L.CX.map((c, i) => c + L.CY[i] * w);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const k = y * w + x;
      if (kind[k] < 0 || g.dist[k] > 2) continue;
      let a = -1, b = -1;
      for (let i = 1; i < 9; i++) { const t = kind[k + off[i]]; if (t < 0) { const s = -t - 1; if (a < 0 || a === s) a = s; else if (b < 0 || b === s) b = s; } }
      if (a >= 0) { kind[k] = 1; list.push(x, y, a, 0); if (b >= 0) list.push(x, y, b, 0); }
    }
    for (let k = 0; k < w * h; k++) {
      const t = kind[k]; D[4 * k] = g.dist[k]; D[4 * k + 1] = t;
      const m = t < 0 && moves && moves[-t - 1];
      if (m) {
        let u = m.vx - m.spin * (((k / w) | 0) - m.cy), v = m.vy + m.spin * ((k % w) - m.cx);
        const s = Math.hypot(u, v); if (s > L.MAXWALL) { u *= L.MAXWALL / s; v *= L.MAXWALL / s; }
        D[4 * k + 2] = u; D[4 * k + 3] = v;
      } else D[4 * k + 2] = D[4 * k + 3] = 0;
    }
    gl.bindTexture(gl.TEXTURE_2D, this.geo); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.FLOAT, D);
    this.shapes = count; this.touch = list.length / 4;
    for (const p of probes || []) list.push(Math.max(1, Math.min(w - 2, p[0])), Math.max(1, Math.min(h - 2, p[1])), -1, 0);
    const n = list.length / 4, rows = Math.max(1, Math.ceil(n / 128));
    if (!this.listTex || this.rows < rows) {
      if (this.listTex) { gl.deleteTexture(this.listTex); gl.deleteTexture(this.sumTex); gl.deleteFramebuffer(this.sumF); }
      this.rows = Math.max(16, rows * 2); this.listTex = this.tex(128, this.rows, 'a32'); this.sumTex = this.tex(128, this.rows, 'a32'); this.sumF = this.frame(this.sumTex);
    }
    const d = new Float32Array(128 * rows * 4); d.set(list); this.listId = d; this.used = n; this.useRows = rows; this.stamp = (this.stamp || 0) + 1;
    gl.bindTexture(gl.TEXTURE_2D, this.listTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 128, rows, gl.RGBA, gl.FLOAT, d);
  }
  step(count, wind) {
    const gl = this.gl;
    let u;
    for (let k = 0; k < count; k++) {
      const s = this.sets[this.i];
      u = this.use('STEP', this.frames[1 - this.i], this.w, this.h, { A: s[0], B: s[1], C: s[2], G: this.geo });
      if (k === 0) { gl.uniform2i(u.size, this.w, this.h); gl.uniform4f(u.fan, M.SPEED * wind * this.fan, this.head, 0.5 + 3 * this.nu, this.nx - this.pad); }
      this.go(); this.i = 1 - this.i;
    }
    const s = this.sets[this.i];
    // the ink rides on the wind averaged over a few frames, so sound does not make it shiver
    this.use('WIND', this.velF, this.w, this.h, { C: s[2] });
    if (this.blown) { gl.enable(gl.BLEND); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); gl.blendColor(0, 0, 0, 0.4); }
    this.go(); gl.disable(gl.BLEND); this.blown = true;
    this.since = (this.since || 0) + count;
  }
  // Ask for the forces. They come back a frame or two later, without making the page wait.
  ask(info) {
    const gl = this.gl, s = this.sets[this.i];
    if (!this.used) {   // nothing in the way: the fan gets back to full speed by itself
      const a = 1 - Math.pow(1 - L.FAN, this.since || 1); this.since = 0;
      this.load -= a * this.load; this.head = Math.max(-L.FANMAX, Math.min(L.FANMAX, this.load)); this.fan += a * (1 - this.fan); return;
    }
    if (this.waiting.length > 3) return;
    const u = this.use('PUSH', this.sumF, 128, this.useRows, { A: s[0], B: s[1], C: s[2], G: this.geo, LIST: this.listTex });
    gl.uniform2i(u.size, this.w, this.h); this.go();
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.bufferData(gl.PIXEL_PACK_BUFFER, 128 * this.useRows * 16, gl.STREAM_READ);
    gl.readPixels(0, 0, 128, this.useRows, gl.RGBA, gl.FLOAT, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    this.waiting.push({ buf, sync: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), rows: this.useRows, used: this.used, list: this.listId, count: this.shapes, info, steps: this.since, stamp: this.stamp });
    this.since = 0; gl.flush();
  }
  // Collect finished answers: [{forces: [[along, across]...] in cells, wind: average speed at the probes, info}]
  collect(force) {
    const gl = this.gl, out = [];
    while (this.waiting.length) {
      const q = this.waiting[0];
      const st = gl.clientWaitSync(q.sync, force ? gl.SYNC_FLUSH_COMMANDS_BIT : 0, 0);
      if (st === gl.TIMEOUT_EXPIRED && !force) break;
      const d = new Float32Array(128 * q.rows * 4);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, q.buf); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, d); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      gl.deleteBuffer(q.buf); gl.deleteSync(q.sync); this.waiting.shift();
      const f = Array.from({ length: q.count }, () => [0, 0]); let wind = 0, vx = 0, vy = 0, n = 0, bad = false;
      for (let k = 0; k < q.used; k++) {
        const id = q.list[4 * k + 2], x = d[4 * k], y = d[4 * k + 1];
        if (!(Math.abs(x) < 9 && Math.abs(y) < 9)) { bad = true; continue; }
        if (id < 0) { wind += Math.hypot(x, y); vx += x; vy += y; n++; } else if (f[id]) { f[id][0] += x; f[id][1] += y; }
      }
      // the fan answers the drag, exactly as in lbm.js
      const all = f.reduce((a, b) => a + b[0], 0), a = 1 - Math.pow(1 - L.FAN, q.steps || 1);
      this.load += a * (3 * all / this.n - this.load); this.head = Math.max(-L.FANMAX, Math.min(L.FANMAX, this.load));
      const want = this.fan * Math.sqrt(L.FANMAX / Math.max(this.load, 1e-9));
      this.fan += a * (Math.max(0.05, Math.min(1, want)) - this.fan);
      out.push({ forces: f, wind: n ? wind / n / M.SPEED : 0, dir: n ? [vx / n / M.SPEED, vy / n / M.SPEED] : [1, 0], bad, info: q.info, steps: q.steps, stamp: q.stamp });
    }
    return out;
  }
  // A new ink map, w by h. It starts from `data` ({w, h, long, d: [along, across] pairs}), from the old map, or empty.
  inkMap(w, h, long, data) {
    const gl = this.gl, old = this.ink;
    const t = [this.tex(w, h, 'a16', true), this.tex(w, h, 'a16', true)];
    this.ink = { w, h, long, t, f: t.map((q) => this.frame(q)), i: 0 };
    let src = old && old.t[old.i], srcLong = old && old.long;
    if (data) {
      const d = new Float32Array(data.w * data.h * 4);
      for (let k = 0; k < data.w * data.h; k++) for (let j = 0; j < 2; j++) { const v = data.d[2 * k + j], c = Math.floor(v * 64 + 0.5) / 64; d[4 * k + j] = c; d[4 * k + j + 2] = v - c; }
      src = this.tex(data.w, data.h, 'a16', true, d); srcLong = data.long;
    }
    if (src) { const u = this.use('COPY', this.ink.f[0], w, h, { D: src }); gl.uniform3f(u.scale, long / srcLong / w, 1 / h, srcLong); this.go(); }
    else { gl.bindFramebuffer(gl.FRAMEBUFFER, this.ink.f[0]); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); }
    if (data) gl.deleteTexture(src);
    if (old) { old.t.forEach((q) => gl.deleteTexture(q)); old.f.forEach((q) => gl.deleteFramebuffer(q)); }
  }
  // carry the ink: time in lengths (tunnel-widths of normal wind)
  carry(dt, wind) {
    const gl = this.gl, k = this.ink;
    const u = this.use('INK', k.f[1 - k.i], k.w, k.h, { D: k.t[k.i], V: this.vel });
    gl.uniform2f(u.grid, k.w, k.h); gl.uniform4f(u.air, this.w, this.h, this.n, 0); gl.uniform3f(u.go, dt, wind, Math.exp(-0.12 * dt));
    this.go(); k.i = 1 - k.i; this.travel += dt * wind;
  }
  paint(look) {
    const gl = this.gl, k = this.ink, c = this.canvas;
    const u = this.use('PAINT', null, c.width, c.height, { D: k.t[k.i], V: this.vel });
    gl.uniform2f(u.grid, k.w, k.h); gl.uniform4f(u.air, this.w, this.h, this.n, 0);
    gl.uniform4f(u.view, c.width, c.height, look.tall ? 1 : 0, look.scale); gl.uniform4f(u.time, this.travel % 4096, look.clock || 0, look.lines, look.thick);
    for (const n of ['water', 'sumi', 'second']) if (u[n]) gl.uniform3fv(u[n], look[n]);
    this.go();
  }
  finish() { const p = new Uint8Array(4); const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); }
  peek() {   // the whole wind picture, for checking against the JavaScript version
    const gl = this.gl, d = new Float32Array(this.w * this.h * 4), f = this.frame(this.sets[this.i][2]);
    gl.readPixels(0, 0, this.w, this.h, gl.RGBA, gl.FLOAT, d); gl.deleteFramebuffer(f); return d;
  }
}
window.GPU = { Flow };
})();
