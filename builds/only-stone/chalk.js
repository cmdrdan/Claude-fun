// Only stone: the paper and the three chalks.
// The scene is drawn on ordinary canvases where red means "white chalk", green "black chalk" and blue "red chalk".
// This turns those amounts into chalk that catches on the tooth of blue paper.
(function (root) {
  'use strict';
  const VS = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
  const FS = `#version 300 es
precision highp float; out vec4 o;
uniform sampler2D far, near; uniform vec2 size; uniform float dpr, level, time, calm, bottom;
float h1(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float no(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
vec4 both(vec2 px) { vec2 u = px / size; vec4 b = texture(near, u), a = texture(far, u); return vec4(b.rgb + a.rgb * (1. - b.a), max(a.a, b.a)); }
void main() {
  vec2 px = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y), q = px / dpr;                 // q: page pixels, from the top
  // a hand is never quite steady
  vec2 shake = (vec2(no(q * .045), no(q * .045 + 37.)) - .5) * 1.7 * dpr;
  vec4 m = both(px + shake);
  // the paper: blue rag, laid on wires
  float fibre = no(q * vec2(.9, .22) + 9.) * .5 + no(q * .055) * .5, wire = .5 + .5 * sin(q.y * 1.75), chain = smoothstep(.985, 1., sin(q.x * .0525 + no(q * .01) * .3));
  float tooth = no(q * .95) * .46 + no(q * 1.9 + 5.) * .3 + wire * .12 + no(q * .4 + 3.) * .12;
  vec2 r = mat2(.80, -.60, .60, .80) * q; float stroke = no(r * vec2(.045, .62)) * .65 + no(r * vec2(.09, 1.25) + 11.) * .35;
  vec3 paper = vec3(.640, .716, .752) * (1. + (fibre - .5) * .085 - wire * .016 - chain * .035);
  vec4 own = texture(near, (px + shake) / size); float water = step(texture(far, px / size).a, .5) * step(level, q.y);
  if (water > .5) {
    float d = q.y - level, deep = clamp(d / max(60., bottom - level), 0., 1.), t = time * (1. - calm);
    float sway = (no(vec2(q.x * .012 + t * .22, d * .11 - t * .5)) - .5) * (3. + d * .16) + (no(vec2(q.x * .05, d * .3 + t)) - .5) * 2.5;
    vec4 up = both(vec2((q.x + sway) * dpr, (level - d * 1.02 - 1. + sway * .35) * dpr));
    float band = no(vec2(q.x * .010 + sin(d * .05) * .6 + t * .07, d * .26 / (1. + d * .006) - t * .10)), fine = no(vec2(q.x * .035 - t * .12, d * .55 / (1. + d * .01) + 40.));
    m.rgb = up.rgb * vec3(.62, .66, .7) * (1. - .55 * deep);
    m.g += .20 + .30 * deep + .16 * smoothstep(.55, .8, fine);
    m.r *= .85; m.r += smoothstep(.66, .80, band) * (.75 - .45 * deep) + .55 * exp(-d * .55);
    m.rgb = mix(m.rgb, own.rgb * .62 + m.rgb * vec3(.55, .4, .3), own.a * (1. - .5 * deep));
    stroke = mix(no(vec2(q.x * .03, d * .8) + 3.), stroke, .25);
  }
  float grain = clamp(mix(tooth, stroke, .52) * 1.42 - .21, 0.02, .98);
  vec3 c = smoothstep(vec3(grain - .17), vec3(grain + .17), m.rgb * 1.16 - .05) * step(.012, m.rgb);
  vec3 col = paper;
  col = mix(col, vec3(.640, .235, .135), c.b * .93);
  col = mix(col, vec3(.125, .140, .175), c.g * .90);
  col = mix(col, vec3(.975, .962, .925), c.r * .95);
  o = vec4(col, 1.);
}`;
  class Chalk {
    constructor(canvas) {
      const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' }); this.canvas = canvas; if (!gl) return;
      this.build(); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.build(); if (this.again) this.again(); });
    }
    get ok() { return !!this.gl; }
    build() {
      const gl = this.gl, mk = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); return h; };
      const P = this.P = gl.createProgram(); gl.attachShader(P, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(P, mk(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(P, 0, 'p'); gl.linkProgram(P); gl.useProgram(P);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.U = {}; for (const n of ['far', 'near', 'size', 'dpr', 'level', 'time', 'calm', 'bottom']) this.U[n] = gl.getUniformLocation(P, n);
      this.T = [0, 1].map(i => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; });
      gl.uniform1i(this.U.far, 0); gl.uniform1i(this.U.near, 1); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    }
    load(i, canvas) { const gl = this.gl; if (this.lost) return; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, this.T[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); }
    paint(o) { const gl = this.gl, U = this.U; if (this.lost) return; const w = this.canvas.width, h = this.canvas.height; gl.viewport(0, 0, w, h); gl.uniform2f(U.size, w, h); gl.uniform1f(U.dpr, o.dpr); gl.uniform1f(U.level, o.level); gl.uniform1f(U.time, o.time); gl.uniform1f(U.calm, o.calm ? 1 : 0); gl.uniform1f(U.bottom, h / o.dpr); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  }
  // amounts of white, black and red chalk as a canvas colour
  const ch = (w, k, r) => `rgb(${Math.round(255 * Math.min(1, w || 0))},${Math.round(255 * Math.min(1, k || 0))},${Math.round(255 * Math.min(1, r || 0))})`;
  root.Chalk = Chalk; root.ch = ch;
})(window);
