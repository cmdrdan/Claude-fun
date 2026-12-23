/* The drawing engine: a thin layer over WebGL2, the cloth as textures, and a
   small light table that keeps adding soft samples while nothing moves. */
(function (root) {
  'use strict';
  const S = root.Shaders, Relax = root.Relax, Draft = root.Draft;

  /* How each fibre takes the light. */
  const FIBRE = {
    wool: { fib: [0.05, 0.28, 0.95, 0.055], fib2: [3.6, 0.5, 1.0, 14], wob: 0.055 },
    cotton: { fib: [0.05, 0.26, 0.85, 0.03], fib2: [3.0, 0.26, 0.42, 22], wob: 0.05 },
    linen: { fib: [0.13, 0.16, 0.4, 0.12], fib2: [6.0, 0.36, 0.2, 34], wob: 0.05 },
    silk: { fib: [0.42, 0.10, 0.10, 0.015], fib2: [9.0, 0.36, 0.0, 90], wob: 0.02 }
  };

  /* ---------- matrices (column major) ---------- */
  const M4 = {
    mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
    perspective(fovy, asp, n, f) { const t = 1 / Math.tan(fovy / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); },
    ortho(w, h, n, f) { return new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, 2 / (n - f), 0, 0, 0, (f + n) / (n - f), 1]); },
    look(eye, at, up) {
      const z = norm(sub(eye, at)), x = norm(cross(up, z)), y = cross(z, x);
      return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
    },
    shift(sx, sy, tx, ty) { return new Float32Array([sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, 1, 0, tx, ty, 0, 1]); },
    invert(m) {
      const o = new Float32Array(16), a = m;
      const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5], b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6];
      const b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12], b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
      const d = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
      o[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * d; o[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * d; o[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * d; o[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * d;
      o[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * d; o[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * d; o[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * d; o[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * d;
      o[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * d; o[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * d; o[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * d; o[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * d;
      o[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * d; o[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * d; o[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * d; o[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * d;
      return o;
    },
    apply(m, v) { const o = [0, 0, 0, 0]; for (let r = 0; r < 4; r++) o[r] = m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r] * (v[3] == null ? 1 : v[3]); return o; }
  };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function Engine(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const floatOK = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    const maxAniso = aniso ? Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1;
    const maxTex = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE));
    const E = { gl, canvas, floatOK };

    /* ---------- programs ---------- */
    const programs = [];
    function program(vs, fs, attribs) {
      const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
      const p = gl.createProgram(), v = mk(gl.VERTEX_SHADER, vs), f = mk(gl.FRAGMENT_SHADER, fs);
      gl.attachShader(p, v); gl.attachShader(p, f);
      (attribs || ['aPos']).forEach((a, i) => gl.bindAttribLocation(p, i, a));
      gl.linkProgram(p);
      const o = { p, v, f, u: null, units: {} };
      o.use = () => {
        gl.useProgram(p);
        if (!o.u) {
          if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Shader: ' + (gl.getShaderInfoLog(v) || '') + (gl.getShaderInfoLog(f) || '') + (gl.getProgramInfoLog(p) || ''));
          o.u = {}; let unit = 0;
          const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
          for (let i = 0; i < n; i++) {
            const a = gl.getActiveUniform(p, i), name = a.name.replace(/\[0\]$/, '');
            o.u[name] = { loc: gl.getUniformLocation(p, a.name), type: a.type, size: a.size };
            if (a.type === gl.SAMPLER_2D || a.type === gl.SAMPLER_2D_SHADOW) { gl.uniform1i(o.u[name].loc, unit); o.units[name] = unit++; }
          }
        }
        return o;
      };
      o.set = vals => {
        for (const k in vals) {
          const u = o.u[k]; if (!u) continue; const x = vals[k];
          switch (u.type) {
            case gl.SAMPLER_2D: case gl.SAMPLER_2D_SHADOW: gl.activeTexture(gl.TEXTURE0 + o.units[k]); gl.bindTexture(gl.TEXTURE_2D, x); break;
            case gl.FLOAT: if (u.size > 1) gl.uniform1fv(u.loc, x); else gl.uniform1f(u.loc, x); break;
            case gl.FLOAT_VEC2: gl.uniform2fv(u.loc, x); break;
            case gl.FLOAT_VEC3: gl.uniform3fv(u.loc, x); break;
            case gl.FLOAT_VEC4: gl.uniform4fv(u.loc, x); break;
            case gl.INT: case gl.BOOL: gl.uniform1i(u.loc, x); break;
            case gl.INT_VEC2: gl.uniform2iv(u.loc, x); break;
            case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.loc, false, x); break;
            case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u.loc, false, x); break;
          }
        }
        return o;
      };
      programs.push(o);
      return o;
    }
    E.program = program;

    /* ---------- textures ---------- */
    function tex(old, w, h, inner, fmt, type, data, filt, wrap) {
      const t = old || gl.createTexture();
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, fmt, type, data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filt === gl.NEAREST ? gl.NEAREST : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap || gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap || gl.CLAMP_TO_EDGE);
      return t;
    }
    E.tex = tex;
    E.noise = makeNoise();
    function makeNoise() {
      const n = 256, r = rng(7), d = new Uint8Array(n * n * 4);
      const white = () => Float32Array.from({ length: n * n }, () => r());
      const smooth = (a, rx, ry) => {
        let b = a, o = new Float32Array(n * n);
        const pass = (src, dst, dx, dy, rad) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0, k = 0; for (let i = -rad; i <= rad; i++) { const w = 1 - Math.abs(i) / (rad + 1); s += w * src[((y + i * dy + n) % n) * n + (x + i * dx + n) % n]; k += w; } dst[y * n + x] = s / k; } };
        if (rx) { pass(b, o, 1, 0, rx); const t = b === a ? new Float32Array(n * n) : b; b = o; o = t; }
        if (ry) { pass(b, o, 0, 1, ry); b = o; }
        let lo = 1e9, hi = -1e9, m = 0; for (const v of b) { m += v; } m /= n * n; let sd = 0; for (const v of b) sd += (v - m) ** 2; sd = Math.sqrt(sd / n / n) || 1;
        return b.map(v => 0.5 + (v - m) / sd * 0.18);
      };
      const A = smooth(white(), 1, 1), L = smooth(white(), 9, 9), B = smooth(white(), 0, 14);
      // hairs: thin curved strokes
      const H = new Float32Array(n * n);
      for (let k = 0; k < 170; k++) {
        let x = r() * n, y = r() * n, a = r() * 6.283, c = (r() - 0.5) * 0.09, len = 18 + r() * 60, s = 0.35 + r() * 0.65;
        for (let i = 0; i < len; i += 0.5) {
          const f = Math.min(1, i / 8, (len - i) / 8) * s, x0 = Math.floor(x), y0 = Math.floor(y), u = x - x0, v = y - y0;
          for (const [i2, j2, w] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]]) { const q = ((y0 + j2 + n) % n) * n + (x0 + i2 + n) % n; H[q] = Math.max(H[q], f * w); }
          x += Math.cos(a) * 0.5; y += Math.sin(a) * 0.5; a += c * 0.5; c += (r() - 0.5) * 0.02;
        }
      }
      for (let i = 0; i < n * n; i++) { d[i * 4] = clamp255(A[i]); d[i * 4 + 1] = clamp255(L[i]); d[i * 4 + 2] = clamp255(B[i]); d[i * 4 + 3] = clamp255(H[i]); }
      const t = tex(null, n, n, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, d, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT);
      gl.generateMipmap(gl.TEXTURE_2D);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, maxAniso);
      return t;
    }
    function clamp255(v) { return Math.max(0, Math.min(255, Math.round(v * 255))); }

    const quad = gl.createVertexArray();
    { gl.bindVertexArray(quad); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); }
    E.drawQuad = () => { gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLES, 0, 3); };

    const bakeP = program(S.QUAD_VS, S.BAKE_FS), flatP = program(S.QUAD_VS, S.FLAT_FS), showP = program(S.QUAD_VS, S.SHOW_FS);
    E.programs = { bakeP, flatP, showP };

    /* ---------- a cloth, ready to draw ---------- */
    function Cloth() {
      const T = {}, C = { T, ready: false, version: 0 };
      const lut = (g, s, n) => { const c = Relax.centres(s), tile = c[n - 1] + s[n - 1] / 2, L = new Float32Array(1024); let i = 0; for (let k = 0; k < 1024; k++) { const v = k / 1024 * tile; while (i < n - 1 && v > c[i] + s[i] / 2) i++; L[k] = i; } return L; };
      const isEven = s => { for (let i = 1; i < s.length; i++) if (Math.abs(s[i] - s[0]) > 1e-5) return false; return true; };

      /* g comes from relax.js. colours: {warp:[hex], weft:[hex]} for one colour repeat. */
      C.load = (g, colours, fibre, opt) => {
        opt = opt || {};
        const w = g.w, h = g.h;
        T.warp = tex(T.warp, w, h, gl.RGBA16F, gl.RGBA, gl.FLOAT, g.warp, gl.NEAREST);
        T.weft = tex(T.weft, w, h, gl.RGBA16F, gl.RGBA, gl.FLOAT, g.weft, gl.NEAREST);
        const evenX = isEven(g.sx), evenY = isEven(g.sy);
        T.field = tex(T.field, w, h, gl.RGBA16F, gl.RGBA, gl.FLOAT, evenX && evenY ? g.field : respace(g), gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, g.wrapX ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, g.wrapY ? gl.REPEAT : gl.CLAMP_TO_EDGE);
        const line = (s, hw, hr) => { const c = Relax.centres(s), a = new Float32Array(s.length * 4); for (let i = 0; i < s.length; i++) { a[i * 4] = c[i]; a[i * 4 + 1] = hw[i]; a[i * 4 + 2] = hr[i]; a[i * 4 + 3] = s[i]; } return a; };
        T.px = tex(T.px, w, 1, gl.RGBA32F, gl.RGBA, gl.FLOAT, line(g.sx, g.hwW, g.hrW), gl.NEAREST);
        T.py = tex(T.py, h, 1, gl.RGBA32F, gl.RGBA, gl.FLOAT, line(g.sy, g.hwF, g.hrF), gl.NEAREST);
        T.lx = tex(T.lx, 1024, 1, gl.R32F, gl.RED, gl.FLOAT, lut(g, g.sx, w), gl.NEAREST);
        T.ly = tex(T.ly, 1024, 1, gl.R32F, gl.RED, gl.FLOAT, lut(g, g.sy, h), gl.NEAREST);
        C.g = g; C.evenX = evenX ? g.sx[0] : 0; C.evenY = evenY ? g.sy[0] : 0;
        C.fibre = fibre; C.setColours(colours);
        C.ready = true; C.far = !opt.noBake;
        if (C.far) C.bake(opt.from || 0, opt.maxBake || 2048);
        C.version++;
      };
      C.setColours = colours => {
        const line = a => { const d = new Uint8Array(a.length * 4); a.forEach((hex, i) => { const c = Draft.hexToRgb(hex); d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255; }); return d; };
        T.cw = tex(T.cw, colours.warp.length, 1, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, line(colours.warp), gl.NEAREST);
        T.cf = tex(T.cf, colours.weft.length, 1, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, line(colours.weft), gl.NEAREST);
        C.nx = colours.warp.length; C.ny = colours.weft.length; C.colours = colours;
        C.setMarks(null);
      };
      C.setMarks = m => {
        C.marks = m;
        T.mark = m ? tex(T.mark, C.nx, C.ny, gl.R8, gl.RED, gl.UNSIGNED_BYTE, m, gl.NEAREST) : tex(T.mark, 1, 1, gl.R8, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([1]), gl.NEAREST);
      };
      C.farTile = () => { const g = C.g; return [g.tileX * C.nx / g.w, g.tileY * C.ny / g.h]; };
      C.uniforms = side => {
        const g = C.g, f = FIBRE[C.fibre] || FIBRE.wool;
        return {
          uWarp: T.warp, uWeft: T.weft, uField: T.field, uPX: T.px, uPY: T.py, uLX: T.lx, uLY: T.ly, uCW: T.cw, uCF: T.cf, uNoise: E.noise, uMark: T.mark,
          uTile: [g.tileX, g.tileY], uS: [g.w, g.h], uN: [C.nx, C.ny], uWrap: [g.wrapX ? 1 : 0, g.wrapY ? 1 : 0], uEven: [C.evenX, C.evenY], uSide: side || 1,
          uMarkOn: C.marks ? (C.markOn == null ? 1 : C.markOn) : 0, uNap: C.far ? 1 : 0, uFib: f.fib, uFib2: f.fib2, uWob: f.wob,
          uFarA: T.fa || E.noise, uFarB: T.fb || E.noise, uBackA: T.ba || E.noise, uBackB: T.bb || E.noise, uFarTile: C.farTile()
        };
      };
      /* The averaged picture used from far away. `from` lets the loom redo only new rows. */
      C.bake = (from, maxBake) => {
        const lim = Math.min(maxTex, maxBake), tile = C.farTile(), per = Math.max(3, Math.min(20, Math.floor(Math.min(lim / tile[0], lim / tile[1]) * 2) / 2));
        const W = Math.max(8, Math.min(lim, Math.round(tile[0] * per))), H = Math.max(8, Math.min(lim, Math.round(tile[1] * per)));
        const fresh = C.bw !== W || C.bh !== H; if (fresh) from = 0;
        const sides = C.g.wrapY ? [1, -1] : [1];
        for (const side of sides) {
          const a = side > 0 ? 'fa' : 'ba', b = side > 0 ? 'fb' : 'bb';
          if (fresh || !T[a]) {
            T[a] = tex(T[a], W, H, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, maxAniso);
            T[b] = tex(T[b], W, H, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, maxAniso);
          }
          if (!C.fbo) C.fbo = gl.createFramebuffer();
          gl.bindFramebuffer(gl.FRAMEBUFFER, C.fbo);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T[a], 0);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, T[b], 0);
          gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
          gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
          if (from > 0) { const y = Math.max(0, Math.floor(from / tile[1] * H) - 2); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, y, W, H - y); }
          bakeP.use().set(Object.assign(C.uniforms(side), { uFarTile: tile, uCellPx: per, uFarA: null, uMarkOn: 0 }));
          E.drawQuad();
          gl.disable(gl.SCISSOR_TEST);
          gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T[a]); gl.generateMipmap(gl.TEXTURE_2D); gl.bindTexture(gl.TEXTURE_2D, T[b]); gl.generateMipmap(gl.TEXTURE_2D);
        }
        C.bw = W; C.bh = H;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      };
      C.free = () => { for (const k in T) gl.deleteTexture(T[k]); if (C.fbo) gl.deleteFramebuffer(C.fbo); };
      return C;
    }
    E.Cloth = Cloth;

    /* The shift field is stored thread by thread; the shader reads it by distance. */
    function respace(g) {
      const { w, h, field } = g, o = new Float32Array(field.length), cx = Relax.centres(g.sx), cy = Relax.centres(g.sy);
      const at = (c, s, n, tile, v, wrap) => { let a = 0; while (a < n - 1 && v > c[a + 1]) a++; let i = v < c[0] ? -1 : a; const j = i + 1, ci = i < 0 ? c[n - 1] - tile : c[i], cj = j >= n ? c[0] + tile : c[j]; const t = Math.max(0, Math.min(1, (v - ci) / (cj - ci))); return wrap ? [(i + n) % n, j % n, t] : [Math.max(0, i), Math.min(n - 1, j), t]; };
      const X = Array.from({ length: w }, (_, i) => at(cx, g.sx, w, g.tileX, (i + 0.5) / w * g.tileX, g.wrapX)), Y = Array.from({ length: h }, (_, i) => at(cy, g.sy, h, g.tileY, (i + 0.5) / h * g.tileY, g.wrapY));
      for (let p = 0; p < h; p++) for (let e = 0; e < w; e++) { const [a, b, s] = X[e], [c, d, t] = Y[p]; for (let k = 0; k < 4; k++) o[(p * w + e) * 4 + k] = (field[(c * w + a) * 4 + k] * (1 - s) + field[(c * w + b) * 4 + k] * s) * (1 - t) + (field[(d * w + a) * 4 + k] * (1 - s) + field[(d * w + b) * 4 + k] * s) * t; }
      return o;
    }

    /* ---------- the picture being built up ---------- */
    let A = null;   // {w,h,sample fbo, sum fbo}
    function target(w, h) {
      if (A && A.w === w && A.h === h) return A;
      if (A) { gl.deleteTexture(A.s); gl.deleteTexture(A.t); gl.deleteFramebuffer(A.fs); gl.deleteFramebuffer(A.ft); gl.deleteRenderbuffer(A.d); }
      const inner = floatOK ? gl.RGBA16F : gl.RGBA8, type = floatOK ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
      A = { w, h, n: 0 };
      A.s = tex(null, w, h, inner, gl.RGBA, type, null, gl.LINEAR); A.t = tex(null, w, h, inner, gl.RGBA, type, null, gl.LINEAR);
      A.d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, A.d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      A.fs = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, A.fs); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, A.s, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, A.d);
      A.ft = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, A.ft); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, A.t, 0);
      return A;
    }
    const copyP = program(S.QUAD_VS, S.HEAD + 'in vec2 vUV; out vec4 o; uniform sampler2D uTex; void main(){ o = texture(uTex, vUV); }');
    const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

    /* Draw one more sample. `paint(ctx)` draws the scene; ctx.jitter is a shift
       of part of a pixel, ctx.disc a point on the window for soft shadows.
       Returns true while more samples would still help. */
    E.render = (paint, o) => {
      const w = canvas.width, h = canvas.height, k = o.scale || 1, W = Math.max(16, Math.round(w * k)), H = Math.max(16, Math.round(h * k));
      const a = target(W, H);
      if (o.restart) a.n = 0;
      const i = a.n + 1, still = !o.moving && floatOK;
      const jitter = still ? [halton(i, 2) - 0.5, halton(i, 3) - 0.5] : [0, 0];
      const r1 = Math.sqrt(halton(i, 5)), an = halton(i, 7) * 6.283, disc = still ? [r1 * Math.cos(an), r1 * Math.sin(an)] : [0, 0];
      const ctx = { w: W, h: H, jitter, disc, n: a.n, fbo: a.fs, jit: still ? halton(i, 2) : 0.5, moving: !!o.moving };
      if (o.before) o.before(ctx);
      gl.bindFramebuffer(gl.FRAMEBUFFER, a.fs); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
      const bg = o.background || [0, 0, 0]; gl.clearColor(bg[0], bg[1], bg[2], 1); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      paint(ctx);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      let shown = a.s;
      if (still) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, a.ft); gl.viewport(0, 0, W, H);
        if (a.n > 0) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, 1 / (a.n + 1)); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); }
        copyP.use().set({ uTex: a.s }); E.drawQuad(); gl.disable(gl.BLEND);
        a.n++; shown = a.t;
      } else a.n = 0;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h);
      showP.use().set({ uTex: shown, uExposure: o.exposure || 1, uVignette: o.vignette || 0, uRect: o.rect || [0.5, 0.5, 0.5, 0.5], uScale: 1 }); E.drawQuad();
      return still && a.n < (o.samples || 16);
    };

    /* ---------- cloth lying flat ---------- */
    E.LIGHT = { uKeyCol: [1.42, 1.34, 1.2], uSkyCol: [0.22, 0.24, 0.265], uGroundCol: [0.13, 0.12, 0.105] };
    E.flat = (ctx, cloth, v) => {
      gl.disable(gl.DEPTH_TEST);
      const key = norm(add(v.key || [-0.62, 0.55, 0.62], [ctx.disc[0] * 0.09, ctx.disc[1] * 0.09, 0]));
      const px = v.half[0] * 2 / ctx.w;
      flatP.use().set(Object.assign(cloth.uniforms(v.side), E.LIGHT, v.light, {
        uKey: key, uCentre: [v.centre[0] + ctx.jitter[0] * px, v.centre[1] + ctx.jitter[1] * px], uHalf: v.half, uWave: v.wave == null ? 0.05 : v.wave,
        uBehind: v.behind || [0.035, 0.03, 0.028], uSteps: v.steps == null ? (ctx.moving ? 2 : 3) : v.steps, uJit: ctx.jit, uRelief: 0, uClip: v.clip || [-1e9, -1e9, 1e9, 1e9]
      }));
      E.drawQuad();
    };

    /* A small picture of a cloth, drawn at once and handed back as pixels. */
    E.swatch = (cloth, w, h, v) => {
      if (!E.sw || E.sw.w !== w || E.sw.h !== h) {
        if (E.sw) { gl.deleteTexture(E.sw.t); gl.deleteFramebuffer(E.sw.f); gl.deleteTexture(E.sw.t2); gl.deleteFramebuffer(E.sw.f2); }
        const ss = 2, inner = floatOK ? gl.RGBA16F : gl.RGBA8, type = floatOK ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
        E.sw = { w, h, ss, t: tex(null, w * ss, h * ss, inner, gl.RGBA, type, null, gl.LINEAR), f: gl.createFramebuffer(), t2: tex(null, w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.LINEAR), f2: gl.createFramebuffer() };
        gl.bindFramebuffer(gl.FRAMEBUFFER, E.sw.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, E.sw.t, 0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, E.sw.f2); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, E.sw.t2, 0);
      }
      const s = E.sw, W = w * s.ss, H = h * s.ss;
      gl.bindFramebuffer(gl.FRAMEBUFFER, s.f); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND);
      E.flat({ w: W, h: H, jitter: [0, 0], disc: [0, 0], jit: 0.5 }, cloth, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, s.f2); gl.viewport(0, 0, w, h);
      showP.use().set({ uTex: s.t, uExposure: v.exposure || 1, uVignette: 0, uRect: [0.5, 0.5, 0.5, 0.5], uScale: 1 }); E.drawQuad();
      const out = new Uint8ClampedArray(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(out.buffer));
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const flip = new Uint8ClampedArray(out.length); for (let y = 0; y < h; y++) flip.set(out.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
      return new ImageData(flip, w, h);
    };
    return E;
  }

  /* From a draft to a settled cloth. `even` draws every thread the same width,
     to line up with the squares of the draft. */
  function weave(d, o) {
    o = o || {};
    const c = Draft.drawdown(d);
    const wt = o.even ? d.warpThick.map(() => 1) : d.warpThick, ft = o.even ? d.weftThick.map(() => 1) : d.weftThick;
    const r = Relax.structureRepeat(c, wt, ft);
    const up = new Uint8Array(r.sw * r.sh);
    for (let p = 0; p < r.sh; p++) for (let e = 0; e < r.sw; e++) up[p * r.sw + e] = c.up[p * c.w + e];
    const set = o.even ? evenSet(d.set) : d.set;
    const g = Relax.settle({ w: r.sw, h: r.sh, up }, { warpThick: wt.slice(0, r.sw), weftThick: ft.slice(0, r.sh), set, wash: o.wash });
    return { g, drawdown: c, colours: { warp: d.warpColors.map(i => d.palette[i]), weft: d.weftColors.map(i => d.palette[i]) }, fibre: d.fibre };
  }
  /* On squared paper each thread has one square; keep only which yarn is fatter. */
  function evenSet(s) {
    const k = Math.sqrt(s.rowGap), a = s.warpWide * k ** -1, b = s.weftWide / s.rowGap * k;
    const cl = v => Math.max(0.78, Math.min(1.35, v));
    return { rowGap: 1, warpWide: cl(a), weftWide: cl(b) };
  }

  root.GL = { Engine, M4, FIBRE, weave, rng, vec: { sub, add, scale, dot, cross, norm } };
})(typeof globalThis !== 'undefined' ? globalThis : this);
