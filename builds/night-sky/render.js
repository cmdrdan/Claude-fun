/* Draws the sky with WebGL 2. Give it a scene (built in app.js) and it paints one frame. */
(function (root) {
  'use strict';
  const A = root.Astro, Air = root.Air, S = root.Shaders, L = root.Land;
  const D2R = A.D2R;
  const GAL = [-0.0548755604, -0.8734370902, -0.4838350155, 0.4941094279, -0.4448296300, 0.7469822445, -0.8676661490, -0.1980763734, 0.4559837762];
  const PLANET_INK = { mercury: [[1, .93, .86], [.8, .74, .68]], venus: [[1, .98, .91], [.97, .94, .85]], mars: [[1, .60, .36], [.72, .36, .22]], jupiter: [[1, .94, .83], [.78, .60, .46]], saturn: [[.98, .89, .70], [.86, .74, .54]], uranus: [[.72, .94, 1], [.66, .88, .95]], neptune: [[.52, .70, 1], [.44, .6, .9]] };
  // star colour from surface temperature: Planck's law through the CIE eye, fitted; warm or cool white, never paint
  function colourOf(bv) {
    if (!(bv === bv)) return [1, 1, 1];
    const T = A.clamp(A.starTemperature(bv), 1900, 30000);
    const x = T < 4000 ? -0.2661239e9 / T ** 3 - 0.2343589e6 / T ** 2 + 0.8776956e3 / T + 0.179910 : -3.0258469e9 / T ** 3 + 2.1070379e6 / T ** 2 + 0.2226347e3 / T + 0.240390;
    const y = T < 2222 ? -1.1063814 * x ** 3 - 1.34811020 * x * x + 2.18555832 * x - 0.20219683 : T < 4000 ? -0.9549476 * x ** 3 - 1.37418593 * x * x + 2.09137015 * x - 0.16748867 : 3.0817580 * x ** 3 - 5.87338670 * x * x + 3.75112997 * x - 0.37001483;
    const X = x / y, Z = (1 - x - y) / y; let r = 3.2406 * X - 1.5372 - 0.4986 * Z, g = -0.9689 * X + 1.8758 + 0.0415 * Z, b = 0.0557 * X - 0.2040 + 1.0570 * Z;
    const m = Math.max(r, g, b); return [r, g, b].map((c) => Math.pow(Math.max(0, c / m), 0.62));
  }

  function create(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) return null;
    const consts = `const float NA=${Air.NA}.,NV=${Air.NV}.,NS=${Air.NS}.,HAZE=${Air.G},DARKCD=${Air.cdOfMag(Air.DARK).toExponential(6)};\n`;
    const P = {};
    function program(name) {
      const [vs, fs] = S[name], p = gl.createProgram();
      for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(t); gl.shaderSource(s, src.replace('#define PI', consts + '#define PI')); gl.compileShader(s); gl.attachShader(p, s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(name + ': ' + gl.getShaderInfoLog(s));
      }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ': ' + gl.getProgramInfoLog(p));
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = { at: gl.getUniformLocation(p, a.name), type: a.type }; }
      P[name] = { p, u };
    }
    for (const k in S) program(k);

    function set(u, name, v) {
      const q = u[name]; if (!q) return;
      switch (q.type) {
        case gl.FLOAT: gl.uniform1f(q.at, v); break; case gl.INT: gl.uniform1i(q.at, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(q.at, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(q.at, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(q.at, v); break;
        case gl.FLOAT_MAT3: gl.uniformMatrix3fv(q.at, true, v); break;   // our matrices are row by row
        default: gl.uniform1i(q.at, v);
      }
    }
    const UNIT = { uT1: 0, uT2: 1, uT3: 2, uWay: 3, uHeights: 4, uTrees: 5, uFace: 6 };
    function use(name, common, extra) { const q = P[name]; gl.useProgram(q.p); for (const k in UNIT) set(q.u, k, UNIT[k]); for (const k in common) set(q.u, k, common[k]); if (extra) for (const k in extra) set(q.u, k, extra[k]); return q; }

    // ---- textures ----
    const tex = {};
    function bind(unit, target, t) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target, t); }
    ['T1', 'T2', 'T3'].forEach((n, i) => {
      tex[n] = gl.createTexture(); bind(i, gl.TEXTURE_3D, tex[n]);
      gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA16F, Air.NA, Air.NV, Air.NS);
      for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, p, gl.LINEAR);
      for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, p, gl.CLAMP_TO_EDGE);
    });
    function uploadAir() { ['T1', 'T2', 'T3'].forEach((n, i) => { bind(i, gl.TEXTURE_3D, tex[n]); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, Air.NA, Air.NV, Air.NS, gl.RGBA, gl.FLOAT, Air[n]); }); }
    function flat(unit, w, h, internal, format, type, data, wrap, mip) {
      const t = gl.createTexture(); bind(unit, gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      if (data instanceof HTMLImageElement || data instanceof HTMLCanvasElement) gl.texImage2D(gl.TEXTURE_2D, 0, internal, format, type, data); else gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
    }
    tex.way = flat(3, 1, 1, gl.R8, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([0]), gl.REPEAT);
    const img = new Image(); img.onload = () => { gl.deleteTexture(tex.way); tex.way = flat(3, 0, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, img, gl.REPEAT); api.dirty = true; }; img.src = root.SKY_MILKYWAY.src;
    tex.face = flat(6, 1, 1, gl.R8, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([190]), gl.REPEAT);
    function moonFace(data, w, h) { gl.deleteTexture(tex.face); tex.face = flat(6, w, h, gl.R8, gl.RED, gl.UNSIGNED_BYTE, data, gl.REPEAT, true); }

    // ---- shapes ----
    const vao = {}, buf = {};
    function layout(name, list) { // list: [buffer, location, size, type, normalised, stride, offset, divisor]
      vao[name] = gl.createVertexArray(); gl.bindVertexArray(vao[name]);
      for (const [b, l, n, t, z, st, of, dv] of list) { gl.bindBuffer(gl.ARRAY_BUFFER, buf[b]); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, z, st, of); if (dv) gl.vertexAttribDivisor(l, dv); }
      gl.bindVertexArray(null);
    }
    function fill(name, data, usage) { if (!buf[name]) buf[name] = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf[name]); gl.bufferData(gl.ARRAY_BUFFER, data, usage || gl.STATIC_DRAW); }
    vao.none = gl.createVertexArray();

    let stars = null;
    function setStars(st) {
      stars = st; const col = new Uint8Array(st.n * 4);
      for (let i = 0; i < st.n; i++) { const c = colourOf(st.bv[i]); col[i * 4] = c[0] * 255; col[i * 4 + 1] = c[1] * 255; col[i * 4 + 2] = c[2] * 255; col[i * 4 + 3] = 255; }
      fill('starPos', st.pos); fill('starMag', st.mag); fill('starCol', col);
      layout('star', [['starPos', 0, 3, gl.FLOAT, false, 0, 0], ['starMag', 1, 1, gl.FLOAT, false, 0, 0], ['starCol', 2, 4, gl.UNSIGNED_BYTE, true, 0, 0]]);
    }
    const moveStars = () => fill('starPos', stars.pos);
    fill('wander', new Float32Array(8 * 24), gl.DYNAMIC_DRAW); layout('wander', [['wander', 0, 3, gl.FLOAT, false, 32, 0], ['wander', 1, 1, gl.FLOAT, false, 32, 12], ['wander', 2, 4, gl.FLOAT, false, 32, 16]]);

    function setMist(list) {
      const d = []; let n = 0;
      for (const f of list) { if (!f.glow) continue; n++;
        const east = A.unit(A.cross([0, 0, 1], f.v)), north = A.cross(f.v, east), c = Math.cos(f.tilt), s = Math.sin(f.tilt);
        const major = A.add(A.scale(north, c), A.scale(east, s)), minor = A.add(A.scale(north, -s), A.scale(east, c));
        const a = f.major / 60 / 5.2 * D2R, b = f.minor / 60 / 5.2 * D2R, kind = f.id === 'lmc' ? 3 : f.kind === 'galaxy' ? 0 : f.kind === 'globular cluster' ? 2 : 1;
        d.push(...f.v, ...minor, ...major, b, a, Air.moonLux(f.mag) / (2 * Math.PI * a * b) * 0.62, kind); }
      fill('mist', new Float32Array(d)); const st = 52; layout('mist', [['mist', 0, 3, gl.FLOAT, false, st, 0, 1], ['mist', 1, 3, gl.FLOAT, false, st, 12, 1], ['mist', 2, 3, gl.FLOAT, false, st, 24, 1], ['mist', 3, 4, gl.FLOAT, false, st, 36, 1]]); api.mistCount = n;
    }
    function setLines(name, data) { fill(name, data, gl.DYNAMIC_DRAW); if (!vao[name]) layout(name, [[name, 0, 4, gl.FLOAT, false, 48, 0, 1], [name, 1, 4, gl.FLOAT, false, 48, 16, 1], [name, 2, 4, gl.FLOAT, false, 48, 32, 1]]); buf[name].count = data.length / 12; }

    let land = null; const treeSize = 512, painted = {};   // finished tree pictures, kept for the next place
    function setLand(b, leaf) {
      land = b; if (tex.heights) gl.deleteTexture(tex.heights);
      const half = b.heights; tex.heights = flat(4, b.width, 1, gl.RGBA16F, gl.RGBA, gl.FLOAT, half, gl.REPEAT);
      const kinds = Array.from(new Set(b.trees.map((t) => t.kind + '|' + t.look % 2))); if (!kinds.length) kinds.push('');
      if (tex.trees) gl.deleteTexture(tex.trees); tex.trees = gl.createTexture(); bind(5, gl.TEXTURE_2D_ARRAY, tex.trees);
      const lv = Math.log2(treeSize) + 1; gl.texStorage3D(gl.TEXTURE_2D_ARRAY, lv, gl.RGBA8, treeSize, treeSize, kinds.length);
      const mine = tex.trees; land.treesReady = false;
      const job = (function* () { // the page runs this a little at a time
        const pics = []; for (const k of kinds) { if (!k) { pics.push(null); continue; } const key = k + '|' + leaf; if (!painted[key]) { const [kind, look] = k.split('|'); painted[key] = yield* L.growTree(kind, leaf, +look, treeSize); } pics.push(painted[key]); yield; }
        for (let i = 0; i < pics.length; i++) { if (tex.trees !== mine) return; if (!pics[i]) continue; bind(5, gl.TEXTURE_2D_ARRAY, mine); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, treeSize, treeSize, 1, gl.RGBA, gl.UNSIGNED_BYTE, pics[i]); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); yield; }
        if (tex.trees !== mine) return; bind(5, gl.TEXTURE_2D_ARRAY, mine); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); b.treesReady = true;
      })();
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const t = []; b.trees.slice().sort((x, y) => x.tall - y.tall).forEach((r) => t.push(r.az, r.base, r.tall, kinds.indexOf(r.kind + '|' + r.look % 2), r.flip ? -1 : 1, 0));
      fill('tree', new Float32Array(t.length ? t : [0, 0, 0, 0, 1, 0])); layout('tree', [['tree', 0, 4, gl.FLOAT, false, 24, 0, 1], ['tree', 1, 2, gl.FLOAT, false, 24, 16, 1]]); land.treeCount = b.trees.length;
      const rnd = L.random(b.seed + 5), g = [], n = b.land === 'ice' ? 0 : b.land === 'desert' ? 900 : 5200;
      let clump = 0; for (let i = 0; i < n; i++) { if (i % 14 === 0) clump = rnd(); const az = (i + rnd() * 6) / n * 2 * Math.PI, tall = Math.pow(rnd(), 2.2) * (0.5 + 1.3 * clump); g.push(az, 0.45 + tall * (b.land === 'dry' ? 1.5 : 1.25), (rnd() - 0.5) * 1.5, rnd() * 6.28); }
      fill('grass', new Float32Array(g.length ? g : [0, 0, 0, 0])); layout('grass', [['grass', 0, 4, gl.FLOAT, false, 16, 0, 1]]); land.grassCount = n;
      fill('lamp', new Float32Array(b.lights.length * 7), gl.DYNAMIC_DRAW); layout('lamp', [['lamp', 0, 4, gl.FLOAT, false, 28, 0], ['lamp', 1, 3, gl.FLOAT, false, 28, 16]]);
      return job;
    }
    const lampData = new Float32Array(701 * 7);

    // ---- one frame ----
    function draw(s) {
      const W = canvas.width, H = canvas.height, v = s.view, e = s.env;
      gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      ['T1', 'T2', 'T3'].forEach((n, i) => bind(i, gl.TEXTURE_3D, tex[n])); bind(3, gl.TEXTURE_2D, tex.way); if (tex.heights) bind(4, gl.TEXTURE_2D, tex.heights); if (tex.trees) bind(5, gl.TEXTURE_2D_ARRAY, tex.trees); bind(6, gl.TEXTURE_2D, tex.face);
      const space = s.space ? 1 : 0, toSky = s.toSky;
      const C = {
        uCam: v.cam, uProj: v.proj, uSize: [W, H], uBend: space ? 0 : 1, uSpace: space, uSpaceV: space, uToSky: toSky,
        uSun: [...e.sun.dir, e.sunLux], uMoon: [...e.moon.dir, e.moonLux], uSunAir: e.sunAir, uMoonAir: e.moonAir, uLamp: e.lamp, uTown: e.townAz, uTotal: space ? 0 : e.total, uLampTint: [1.32, .98, .62], uTone: s.tone, uHue: s.hue, uDpr: s.dpr
      };
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(vao.none);
      const galSky = A.mm(GAL, [toSky[0], toSky[3], toSky[6], toSky[1], toSky[4], toSky[7], toSky[2], toSky[5], toSky[8]]);
      use('sky', C, { uToGal: galSky, uWayK: [root.SKY_MILKYWAY.latitude * D2R, root.SKY_MILKYWAY.max, s.wayStrength, 0], uSunE: e.sun.dir, uPoleE: e.eclPole }); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      if (api.mistCount) { use('mist', C); gl.bindVertexArray(vao.mist); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, api.mistCount); }
      for (const l of s.lines || []) if (buf[l.name] && buf[l.name].count && l.alpha > 0.003) { use('line', C, { uWidth: l.width, uAlpha: l.alpha, uFade: l.fade ? 1 : 0 }); gl.bindVertexArray(vao[l.name]); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, buf[l.name].count); }

      const hideM = [...e.moon.true, space ? 2 : Math.cos(e.moon.radius * 0.985)], hideS = [...e.sun.true, space ? 2 : Math.cos(e.sun.radius)];
      const eye = [s.gain, s.dpr, s.time % 3600, s.twinkle];
      let n = stars.n; { let lo = 0, hi = stars.n; const lim = s.faintest + 0.6; while (lo < hi) { const q = (lo + hi) >> 1; if (stars.mag[q] <= lim) lo = q + 1; else hi = q; } n = lo; }
      if (n) { use('star', C, { uBeta: s.beta, uEye: eye, uHide: hideM, uHide2: hideS, uGrow: s.grow }); gl.bindVertexArray(vao.star); gl.drawArrays(gl.POINTS, 0, n); }
      // planets as points, fading out where their discs take over
      const w = s.wander; if (w.length) {
        const d = new Float32Array(w.length * 8); w.forEach((q, i) => { d.set([q.enu[0], q.enu[1], q.enu[2], q.mag, q.col[0], q.col[1], q.col[2], q.still ? 0.16 : 0.3], i * 8); });
        gl.bindBuffer(gl.ARRAY_BUFFER, buf.wander); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d.subarray(0, 192)); use('star', C, { uBeta: [0, 0, 0], uToSky: [1, 0, 0, 0, 1, 0, 0, 0, 1], uBend: 0, uEye: eye, uHide: hideM, uHide2: hideS, uGrow: s.grow * 1.06 }); gl.bindVertexArray(vao.wander); gl.drawArrays(gl.POINTS, 0, Math.min(24, w.length));
      }
      gl.bindVertexArray(vao.none);
      for (const q of s.discs) disc(C, q, s);
      if (land && s.landAlpha > 0) {
        const icy = land.land === 'ice', K = s.thaw ? L.THAW : s.white ? L.WHITE : land.kind, G = { uGrass: K.grass, uField0: K.field[0], uField1: K.field[1], uField2: K.field[2], uWood: K.wood, uRock: K.rock, uAmb: e.amb, uDirect: e.direct, uSnow: s.snow, uPixel: v.pixel / D2R * 0.75, uSeed: (land.seed % 977) * 0.13, uSeasonDry: s.dry, uLandK: [icy ? 0.62 : 0.74, s.thaw ? 1.6 : icy ? -0.4 : s.white ? -0.4 : land.land === 'fir' ? 1.3 : 9, land.land === 'ice' || land.land === 'desert' ? 0 : 1, land.land === 'ice' || land.land === 'desert' ? -1 : (K.woods - 0.34) * 0.5], uWind: s.wind, uTime: s.time % 3600, uHeightScale: 1, uLeaf: s.leafInk || K.wood.map((c) => c * 1.7) };
        if (v.lowest < 9 * D2R) { gl.bindVertexArray(vao.none); use('land', C, G); gl.drawArrays(gl.TRIANGLES, 0, 3); lamps(C, s); }
        if (land.treeCount && land.treesReady && v.lowest < 18 * D2R) { gl.bindVertexArray(vao.tree); use('tree', C, G); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 14, land.treeCount); }
        if (land.grassCount && v.lowest < 0) { gl.bindVertexArray(vao.grass); use('grass', C, G); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 10, land.grassCount); }
      }
      gl.bindVertexArray(null);
    }
    function lamps(C, s) {
      if (!s.lampCount) return;
      let n = 0; const h = s.hour, Lg = land.lights;
      for (let i = 0; i < Math.min(s.lampCount, Lg.length); i++) {
        const q = Lg[i]; let on = 1;
        if (q.off < 90) { const t = h < 12 ? h + 24 : h; on = t < q.off || h > q.on && h < 12 ? 1 : 0; }
        const a = on * Math.min(1, Math.max(0, (-s.env.sun.alt / D2R - q.start * 5) / 1.2)); if (a <= 0) continue;
        const flick = 1 - 0.12 * s.env.shimmer * (0.5 + 0.5 * Math.sin(s.time * (3 + q.start * 5) + i)), c = q.warm < 0.72 ? [1, 0.71, 0.36] : q.warm < 0.9 ? [1, 0.86, 0.62] : [0.86, 0.92, 1];
        lampData.set([q.az, q.alt, q.size * s.lampSize, a * flick * 0.85, c[0], c[1], c[2]], n * 7); n++;
      }
      if (s.train) for (const t of s.train) { lampData.set([t.az, t.alt, t.size, t.a, t.c[0], t.c[1], t.c[2]], n * 7); n++; if (n > 698) break; }
      if (!n) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf.lamp); gl.bufferSubData(gl.ARRAY_BUFFER, 0, lampData.subarray(0, n * 7)); use('lamp', C); gl.bindVertexArray(vao.lamp); gl.drawArrays(gl.POINTS, 0, n);
    }
    function disc(C, q, s) {
      const p = use('disc', C, { uWhat: q.what, uDir: q.seen, uBody: q.dir, uRadius: q.radius, uReach: q.reach, uReachF: q.reach, uLight: q.light || [0, 0, 1], uAir: q.air || [1, 1, 1], uOther: q.other || [0, 0, -1], uOtherR: q.otherR || 0, uPix: s.view.pixel, uBright: q.bright, uGlare: q.glare || 0, uLeft: q.left === undefined ? 1 : q.left, uShadow: q.shadow || [0, 0, 0], uShadowR: q.shadowR || [0, 0, 0, 0], uKind: q.kind || [0, 0, 0, 0], uInk: q.ink || [1, 1, 1], uInk2: q.ink2 || [1, 1, 1], uRing: q.ring || [0, 0, 0, 0] });
      if (q.what === 1) set(p.u, 'uAxes', q.axes); else if (p.u.uAxes) gl.uniformMatrix3fv(p.u.uAxes.at, false, q.axes);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    const api = { gl, draw, uploadAir, setStars, moveStars, setMist, setLines, setLand, moonFace, colourOf, PLANET_INK, dirty: true, mistCount: 0 };
    return api;
  }
  root.Render = { create, colourOf, PLANET_INK };
})(window);
