/* First plough out: the printing press.
   Turns the numbers from scene.js and the cut shapes from sprites.js into one
   woodblock print, many times a second. Snow is the bare paper. The land is a
   thin wash with the grain of the plank in it, and the plough lays down ink. */
(function () {
  'use strict';

  const SIZE = 512;       // the plank tile
  let shared = null;

  /* One tile with four papers in it: r plank grain, g fine speck, b soft blotches, a rubbing marks. */
  function plank() {
    const hash = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    const tile = (x, y, px, py, s) => {      // value noise that repeats every px, py cells
      const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), w = fy * fy * (3 - 2 * fy);
      const X = n => ((n % px) + px) % px, Y = n => ((n % py) + py) % py;
      const a = hash(X(ix), Y(iy), s), b = hash(X(ix + 1), Y(iy), s), c = hash(X(ix), Y(iy + 1), s), d = hash(X(ix + 1), Y(iy + 1), s);
      return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
    };
    const out = new Uint8Array(SIZE * SIZE * 4);
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const o = (y * SIZE + x) * 4, bend = (tile(x / 128, y / 64, 4, 8, 1) - 0.5) * 34 + (tile(x / 64, y / 32, 8, 16, 2) - 0.5) * 10;
      const v = y + bend;
      const g = tile(x / 170.667, v / 6.4, 3, 80, 3) * 0.5 + tile(x / 102.4, v / 2.844, 5, 180, 4) * 0.35 + tile(x / 51.2, v / 1.6, 10, 320, 5) * 0.15;
      out[o] = Math.max(0, Math.min(255, (g - 0.5) * 420 + 128));
      out[o + 1] = Math.max(0, Math.min(255, (tile(x / 1.6, y / 1.6, 320, 320, 6) * 0.6 + tile(x / 4, y / 3.2, 128, 160, 7) * 0.4 - 0.5) * 330 + 128));
      out[o + 2] = (tile(x / 32, y / 32, 16, 16, 8) * 0.6 + tile(x / 12.8, y / 12.8, 40, 40, 9) * 0.4) * 255;
      out[o + 3] = 0;
    }
    // rubbing marks: the pad goes round and round, leaving fine arcs
    let seed = 11; const r = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < 260; i++) {
      const cx = r() * SIZE, cy = r() * SIZE, R = 26 + r() * 46, a0 = r() * 6.283, span = 0.8 + r() * 1.6, val = 90 + r() * 150;
      for (let a = 0; a < span; a += 0.5 / R) {
        const x = Math.round(cx + Math.cos(a0 + a) * R) & 511, y = Math.round(cy + Math.sin(a0 + a) * R * 0.8) & 511, o = (y * SIZE + x) * 4 + 3;
        out[o] = Math.max(out[o], val * Math.sin(a / span * Math.PI));
      }
    }
    return out;
  }

  const QUAD = 'attribute vec2 aPos; varying vec2 vUv; void main(){ vUv = aPos*0.5+0.5; gl_Position = vec4(aPos,0.,1.); }';
  const GROUND = `
  precision highp float;
  uniform sampler2D uMap, uSnow, uGrain, uMarks;
  uniform vec2 uRes, uGrid; uniform float uCell, uPx, uK, uDpr, uSky, uTime;
  uniform vec3 uPaper, uWash, uShade, uDeep, uInk, uWater, uSkyTop, uSkyLow, uSun, uWarm, uMargin;
  uniform vec2 uPlace; uniform vec4 uBeam; uniform float uBeamOn, uWashAmt, uSunUp, uMoon; uniform vec2 uLight;
  vec3 over(vec3 a, vec3 b, float t){ return mix(a, b, clamp(t, 0., 1.)); }
  void main(){
    vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
    vec2 q = p / uDpr;
    vec4 g = texture2D(uGrain, q / 512.);
    vec4 g2 = texture2D(uGrain, q.yx / 512. + .37);
    vec2 cut = (vec2(texture2D(uGrain, q / 210.).b, texture2D(uGrain, q / 210. + .5).b) - .5) * 5. * uDpr;
    // the print has a rough edge
    vec2 e = min(p, uRes - p) / uDpr; float rim = min(e.x, e.y) - 1.5 - (g2.b - .4) * 5. - (g.g - .5) * 1.5;
    vec3 col;
    if (p.y + cut.y * .7 < uSky) {
      float t = clamp(p.y / uSky, 0., 1.);
      float grain = (g.r - .5);
      col = mix(uSkyTop, uSkyLow, smoothstep(.15, 1.05, t + grain * .16));
      col = over(col, uPaper, smoothstep(.62, .78, g.r) * .10 + smoothstep(.7, .9, g.g) * .06);
      vec2 c = vec2(uRes.x * uPlace.y, uSky * (1.02 - uSunUp * .62)); float R = uSky * .23;
      float d = length(p - c + cut * .3) - R;
      col = over(col, uSun, (1. - smoothstep(-1., 1., d)) * step(.001, uSunUp) * (.94 - smoothstep(.7, .95, g.g) * .25));
      vec2 m = vec2(uRes.x * uPlace.x, uSky * (.34 + (1. - uMoon) * .8)); float M = uSky * .13;
      float dm = length(p - m + cut * .25);
      col = over(col, mix(uSkyLow, uPaper, .25), (1. - smoothstep(M * 1.9, M * 1.95, dm)) * uMoon * .32);
      col = over(col, uPaper, (1. - smoothstep(M - 1., M + 1., dm)) * uMoon * (.92 - smoothstep(.6, .9, g.r) * .22));
    } else {
      vec2 uv = (p + cut) / uCell, uvs = (p + cut * .35) / uCell;
      vec4 map = texture2D(uMap, (uv + .5) / uGrid);
      vec4 s = texture2D(uSnow, (uvs + .5) / uGrid);
      float road = (map.r * 255. - 128.) / 300., water = (map.g * 255. - 128.) / 300.;
      vec2 slope = (s.rg * 255. - 128.) / 64.;
      vec3 n = normalize(vec3(-slope * 1.7, 1.)), L = normalize(vec3(uLight, .82));
      float d = dot(n, L) / L.z + (g.r - .5) * .10 + (g.g - .5) * .05;
      float t = (p.y - uSky) / (uRes.y - uSky);
      float land = smoothstep(.006, .020, road);
      float bokashi = .62 + .38 * smoothstep(.55, 1., t) + .30 * (1. - smoothstep(0., .22, t));
      float grainy = .66 + .46 * smoothstep(.30, .62, g.r + (g2.b - .5) * .3);
      col = uPaper;
      col = over(col, uWash, land * uWashAmt * bokashi * grainy);
      col = over(col, uShade, (1. - smoothstep(.83, .90, d)) * .92);
      col = over(col, uDeep, (1. - smoothstep(.50, .58, d)) * .9);
      col = over(col, uPaper, smoothstep(mix(1.05, 1.13, land), mix(1.12, 1.19, land), d) * .9);
      // a thin cut line along the kerb keeps a buried road readable
      col = over(col, uShade, (1. - smoothstep(.006, .014, abs(road - .010))) * (1. - smoothstep(.2, .4, s.b)) * .85);
      // open water, with the current cut in thin lines
      float w = 1. - smoothstep(-.012, .008, water);
      float cutline = smoothstep(.40, .47, abs(fract(water * 13. + (g2.b - .5) * 1.4) - .5)) * smoothstep(.45, .6, g.b + .15);
      vec3 wat = over(uWater, uPaper, cutline * .75 + smoothstep(.72, .9, g.r) * .18);
      col = over(col, wat, w * smoothstep(-.012, .004, road));
      col = over(col, uDeep, (1. - smoothstep(.0, .035, abs(water - .012))) * land * .75);
      // the cleared road
      float bare = s.b + (g.g - .5) * .16 * step(.02, s.b);
      float b = smoothstep(.36, .50, bare);
      vec3 tar = uInk;
      tar = over(tar, uDeep, smoothstep(.45, .95, g.a) * .13 + smoothstep(.70, .95, g2.r) * .07);
      tar = over(tar, uShade, smoothstep(.36, .46, bare) * (1. - smoothstep(.60, .72, bare)) * .75);
      tar = over(tar, uDeep, smoothstep(.90, .98, s.b) * .62);
      float shine = texture2D(uGrain, vec2(q.x / 330., q.y / 120.) + .21).b * .75 + g2.b * .25;
      tar = over(tar, mix(uSkyLow, uPaper, .72), smoothstep(.645, .68, shine + (g.r - .5) * .12) * smoothstep(.2, .9, s.a) * .55);
      col = over(col, tar, b);
      // rails on a bridge
      float rail = (1. - smoothstep(.006, .016, abs(road - .004))) * (1. - smoothstep(.0, .03, water));
      col = over(col, uInk, rail);
      // shadows, fences, arrows: things printed flat on the ground
      vec4 k = texture2D(uMarks, (p + cut * .4) / uRes);
      col = over(col, uDeep, k.r * (.60 + .3 * g.r) * (1. - b * .7));
      col = over(col, mix(uInk, uPaper, b), k.g * (.94 - smoothstep(.72, .9, g.g) * .35));
      col = over(col, uPaper, k.b * .9 * (1. - b));
      // headlamps
      vec2 r = (p - uBeam.xy) / uPx; r.y /= uK;
      float a = dot(r, uBeam.zw), l = abs(dot(r, vec2(-uBeam.w, uBeam.z)));
      float cone = (1. - smoothstep(-.02, .02, l - .06 - a * .40 + (g.b - .5) * .08)) * smoothstep(.0, .05, a);
      float reach = (1. - smoothstep(.50, .56, a + (g.g - .5) * .06)) * .55 + (1. - smoothstep(.92, 1.0, a + (g.g - .5) * .08)) * .45;
      col = over(col, over(uWarm, col, .28), cone * reach * uBeamOn * mix(.80, .34, b) * (.72 + .5 * smoothstep(.8, 1.1, d)));
      col = over(col, uPaper, smoothstep(.86, 1., g.g) * .10);
    }
    col = over(uMargin, col, smoothstep(-.6, .8, rim));
    gl_FragColor = vec4(col, 1.);
  }`;
  const COPY = 'precision mediump float; uniform sampler2D uTex; varying vec2 vUv; void main(){ gl_FragColor = texture2D(uTex, vUv); }';
  const SPRITE_V = `
  attribute vec2 aPos, aUv; attribute vec4 aTint; attribute float aLit; uniform vec2 uView;
  varying vec2 vUv, vP; varying vec4 vTint; varying float vLit;
  void main(){ vUv = aUv; vTint = aTint; vLit = aLit; vP = aPos; gl_Position = vec4(aPos.x / uView.x * 2. - 1., 1. - aPos.y / uView.y * 2., 0., 1.); }`;
  const SPRITE_F = `
  precision highp float;
  uniform sampler2D uInkTex, uGlowTex, uGrain; uniform vec2 uTexel, uView; uniform vec3 uTint, uPaper, uDeep; uniform float uDpr, uWobble;
  varying vec2 vUv, vP; varying vec4 vTint; varying float vLit;
  void main(){
    vec4 g = texture2D(uGrain, vP / 512.);
    vec2 cut = (vec2(texture2D(uGrain, vP / 190.).b, texture2D(uGrain, vP / 190. + .5).b) - .5) * uWobble * uDpr * uTexel;
    vec4 c = texture2D(uInkTex, vUv + cut), l = texture2D(uGlowTex, vUv + cut);
    vec3 rgb = c.a > .001 ? c.rgb / c.a : vec3(0.);
    float lum = dot(rgb, vec3(.3, .55, .15));
    float dark = 1. - smoothstep(.12, .62, lum);
    // printed ink never lies quite solid: the plank and the paper show through
    rgb = mix(rgb, vec3(.62, .66, .70), dark * (smoothstep(.60, .86, g.r) * .20 + smoothstep(.80, .97, g.g) * .30));
    rgb = mix(rgb, rgb * vec3(.90, .93, .97), (1. - dark) * smoothstep(.58, .8, g.r) * .5);
    rgb *= mix(uTint, vec3(1.), dark * .4) * vTint.rgb;
    float lit = clamp(vLit, 0., 1.), la = l.a * lit;
    rgb = mix(rgb, l.a > .001 ? l.rgb / l.a : vec3(0.), la);
    vec2 e = min(vP, uView - vP); float rim = min(e.x, e.y) - 1.5;
    float a = c.a * vTint.a * smoothstep(-.6, .8, rim);
    gl_FragColor = vec4(rgb * a, a);
  }`;

  /* A new village is rubbed onto the sheet, round and round from the middle. */
  const VEIL = `
  precision highp float;
  uniform sampler2D uGrain; uniform vec2 uRes; uniform float uDpr, uShow; uniform vec3 uMargin;
  void main(){
    vec2 q = gl_FragCoord.xy / uDpr, c = (gl_FragCoord.xy / uRes - .5) * vec2(1., .8);
    vec4 g = texture2D(uGrain, q / 512.), h = texture2D(uGrain, q / 300. + .4);
    float swirl = .5 + .5 * sin(atan(c.y, c.x) * 3. + length(c) * 26.);
    float t = length(c) * 1.05 + swirl * .13 + (g.r - .5) * .30 + (h.b - .5) * .35;
    float a = smoothstep(uShow * 1.25 - .32, uShow * 1.25 - .18, t);
    gl_FragColor = vec4(uMargin * a, a);
  }`;

  function create(canvas) {
    const opts = { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' };
    let gl = null;
    try { gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts); } catch (e) { gl = null; }
    if (!gl) return null;

    const program = (vs, fs) => {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
      const u = {}, count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
      for (let i = 0; i < count; i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
      return { p, u };
    };
    let pg, pc, ps, pv, quadBuf, vbo, ibo, grain, tex, fbo, fboTex, W = 0, H = 0, dpr = 1, info = null;
    const MAX = 5000, FLOATS = 9, data = new Float32Array(MAX * 4 * FLOATS);

    const texture = (filter, wrap) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      return t;
    };
    function setup() {
      pg = program(QUAD, GROUND); pc = program(QUAD, COPY); ps = program(SPRITE_V, SPRITE_F); pv = program(QUAD, VEIL);
      quadBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
      const idx = new Uint16Array(MAX * 6);
      for (let i = 0; i < MAX; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6);
      ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      const C = gl.CLAMP_TO_EDGE, R = gl.REPEAT, Li = gl.LINEAR;
      grain = texture(Li, R); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SIZE, SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, api.tile || (api.tile = shared || (shared = plank())));
      tex = { map: texture(Li, C), snow: texture(Li, C), marks: texture(Li, C), sheetInk: texture(Li, C), sheetGlow: texture(Li, C), backInk: texture(Li, C), backGlow: texture(Li, C), dynInk: [texture(Li, C), texture(Li, C)], dynGlow: [texture(Li, C), texture(Li, C)] };
      gl.bindTexture(gl.TEXTURE_2D, tex.backGlow); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      fboTex = texture(gl.NEAREST, C); fbo = gl.createFramebuffer();
      gl.disable(gl.DEPTH_TEST);
    }
    const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
    const upload = (t, src, premul) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!premul); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); };
    const sizes = {};

    const api = {
      kind: 'webgl', tile: null, get lost() { return gl.isContextLost(); }, setup,
      maxTexture: Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048),
      resize(w, h, ratio) {
        W = Math.round(w * ratio); H = Math.round(h * ratio); dpr = ratio;
        canvas.width = W; canvas.height = H;
        bind(0, fboTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fboTex, 0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      },
      land(scene, marks) {
        info = { gw: scene.gw, gh: scene.gh, T: scene.T, S: scene.view.S, k: scene.view.k, sky: scene.view.sky };
        bind(0, tex.map); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, info.gw, info.gh, 0, gl.RGBA, gl.UNSIGNED_BYTE, scene.packMap());
        upload(tex.marks, marks, false);
        api.snow(scene, [0, 0, info.gw - 1, info.gh - 1], true);
      },
      snow(scene, box, whole) {
        const w = box[2] - box[0] + 1, h = box[3] - box[1] + 1, need = w * h * 4;
        if (!api.buf || api.buf.length < need) api.buf = new Uint8Array(need);
        scene.pack(box, api.buf);
        bind(0, tex.snow);
        const view = api.buf.subarray(0, need);
        if (whole) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, view);
        else gl.texSubImage2D(gl.TEXTURE_2D, 0, box[0], box[1], w, h, gl.RGBA, gl.UNSIGNED_BYTE, view);
      },
      sheet(ink, glow) { upload(tex.sheetInk, ink, true); upload(tex.sheetGlow, glow, true); sizes.sheet = [ink.width, ink.height]; },
      back(ink) { upload(tex.backInk, ink, true); sizes.back = [ink.width, ink.height]; },
      moving(i, ink, glow) { upload(tex.dynInk[i], ink, true); upload(tex.dynGlow[i], glow, true); sizes['dyn' + i] = [ink.width, ink.height]; },

      /* Prints the ground into its own sheet. rect is in picture pixels, or null for all of it. */
      ground(pal, rect) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND);
        if (rect) {
          const x = Math.max(0, Math.floor(rect[0] * dpr)), y = Math.max(0, Math.floor(rect[1] * dpr)), x2 = Math.min(W, Math.ceil(rect[2] * dpr)), y2 = Math.min(H, Math.ceil(rect[3] * dpr));
          if (x2 <= x || y2 <= y) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); return; }
          gl.enable(gl.SCISSOR_TEST); gl.scissor(x, H - y2, x2 - x, y2 - y);
        }
        gl.useProgram(pg.p); const u = pg.u;
        bind(0, tex.map); bind(1, tex.snow); bind(2, grain); bind(3, tex.marks);
        gl.uniform1i(u.uMap, 0); gl.uniform1i(u.uSnow, 1); gl.uniform1i(u.uGrain, 2); gl.uniform1i(u.uMarks, 3);
        gl.uniform2f(u.uRes, W, H); gl.uniform2f(u.uGrid, info.gw, info.gh); gl.uniform1f(u.uCell, info.T * dpr); gl.uniform1f(u.uPx, info.S * dpr); gl.uniform1f(u.uK, info.k); gl.uniform1f(u.uDpr, dpr); gl.uniform1f(u.uSky, info.sky * dpr);
        for (const [n, v] of [['uPaper', pal.paper], ['uWash', pal.wash], ['uShade', pal.shade], ['uDeep', pal.deep], ['uInk', pal.ink], ['uWater', pal.water], ['uSkyTop', pal.skyTop], ['uSkyLow', pal.skyLow], ['uSun', pal.sun], ['uWarm', pal.warm], ['uMargin', pal.margin]]) gl.uniform3f(u[n], v[0], v[1], v[2]);
        gl.uniform1f(u.uWashAmt, pal.washAmt); gl.uniform1f(u.uSunUp, pal.sunUp); gl.uniform1f(u.uMoon, pal.moon); gl.uniform2f(u.uPlace, pal.moonAt, pal.sunAt); gl.uniform2f(u.uLight, pal.light[0], pal.light[1]);
        const b = pal.beam; gl.uniform4f(u.uBeam, b.x * dpr, b.y * dpr, b.dx, b.dy); gl.uniform1f(u.uBeamOn, b.on);
        gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); const at = gl.getAttribLocation(pg.p, 'aPos'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      },

      /* quads: [sheetName, x, y, w, h, u, v, uw, vh, r, g, b, a, lit], already in painting order. */
      frame(pal, quads) {
        gl.viewport(0, 0, W, H); gl.disable(gl.BLEND);
        gl.useProgram(pc.p); bind(0, fboTex); gl.uniform1i(pc.u.uTex, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); let at = gl.getAttribLocation(pc.p, 'aPos'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(ps.p); const u = ps.u;
        bind(2, grain); gl.uniform1i(u.uInkTex, 0); gl.uniform1i(u.uGlowTex, 1); gl.uniform1i(u.uGrain, 2);
        gl.uniform2f(u.uView, W / dpr, H / dpr); gl.uniform1f(u.uDpr, dpr);
        gl.uniform3f(u.uTint, pal.tint[0], pal.tint[1], pal.tint[2]);
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
        const st = FLOATS * 4, a = n => gl.getAttribLocation(ps.p, n);
        for (const [n, c, o] of [['aPos', 2, 0], ['aUv', 2, 8], ['aTint', 4, 16], ['aLit', 1, 32]]) { const l = a(n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, c, gl.FLOAT, false, st, o); }
        let from = 0;
        while (from < quads.length) {
          const name = quads[from][0]; let to = from, o = 0;
          while (to < quads.length && quads[to][0] === name && to - from < MAX) {
            const q = quads[to++], x = q[1], y = q[2], x2 = x + q[3], y2 = y + q[4], u0 = q[5], v0 = q[6], u1 = u0 + q[7], v1 = v0 + q[8];
            for (let c = 0; c < 4; c++) {
              data[o++] = c & 1 ? x2 : x; data[o++] = c & 2 ? y2 : y; data[o++] = c & 1 ? u1 : u0; data[o++] = c & 2 ? v1 : v0;
              data[o++] = q[9]; data[o++] = q[10]; data[o++] = q[11]; data[o++] = q[12]; data[o++] = q[13];
            }
          }
          const sz = sizes[name] || [1, 1];
          if (name === 'sheet') { bind(0, tex.sheetInk); bind(1, tex.sheetGlow); } else if (name === 'back') { bind(0, tex.backInk); bind(1, tex.backGlow); } else { const i = +name[3]; bind(0, tex.dynInk[i]); bind(1, tex.dynGlow[i]); }
          gl.uniform2f(u.uTexel, 1 / sz[0], 1 / sz[1]); gl.uniform1f(u.uWobble, name === 'sheet' ? 3.2 : name === 'back' ? 5 : 1.6);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, o));
          gl.drawElements(gl.TRIANGLES, (to - from) * 6, gl.UNSIGNED_SHORT, 0);
          from = to;
        }
        if (pal.show < 1) {
          gl.useProgram(pv.p); bind(2, grain); gl.uniform1i(pv.u.uGrain, 2); gl.uniform2f(pv.u.uRes, W, H); gl.uniform1f(pv.u.uDpr, dpr); gl.uniform1f(pv.u.uShow, pal.show); gl.uniform3f(pv.u.uMargin, pal.margin[0], pal.margin[1], pal.margin[2]);
          gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); at = gl.getAttribLocation(pv.p, 'aPos'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
      },
    };
    try { setup(); } catch (e) { if (typeof console !== 'undefined') console.warn('The picture falls back to a simpler one: ' + e.message); return null; }
    return api;
  }

  /* The grain alone, as a picture for the pages around the print. */
  function grainPicture() {
    const t = shared || (shared = plank()), c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d'), im = g.createImageData(SIZE, SIZE);
    for (let i = 0; i < t.length; i += 4) { const v = Math.max(0, Math.min(1, (t[i] + (t[i + 1] - 128) * 0.25 - 150) / 46)); im.data[i] = im.data[i + 1] = im.data[i + 2] = 250; im.data[i + 3] = v * 105; }
    g.putImageData(im, 0, 0); return c.toDataURL();
  }

  const api = { create, grainPicture };
  if (typeof globalThis !== 'undefined') globalThis.PloughPrint = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
