/* The two rooms the cloth is seen in: on the loom, and folded or hung.
   x is right, y is up, z comes towards you. The fell (the edge where the
   cloth grows) is at the origin; the cloth on the loom is 10 wide. */
(function (root) {
  'use strict';
  const S = root.Shaders, { M4, vec } = root.GL, { sub, add, scale, dot, cross, norm } = vec;

  /* ---------- shaders ---------- */
  const SHADOW = `
uniform highp sampler2DShadow uShadow; uniform mat4 uSun;
float sunAt(vec3 w, vec3 n){
  vec4 s = uSun * vec4(w + n * 0.03, 1.0); vec3 p = s.xyz / s.w * 0.5 + 0.5;
  if(p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0 || p.z > 1.0) return 1.0;
  vec2 t = 1.0 / vec2(textureSize(uShadow, 0)); float a = 0.0;
  for(int i = 0; i < 4; i++){ vec2 o = vec2(float(i & 1), float(i >> 1)) - 0.5; a += texture(uShadow, vec3(p.xy + o * t * 1.4, p.z - 0.0009)); }
  return a * 0.25;
}`;
  const SOLID_VS = S.HEAD + `
in vec3 aP; in vec3 aN; uniform mat4 uVP, uModel; uniform vec3 uHalf; out vec3 vL, vW, vN;
void main(){ vL = aP * uHalf; vec4 w = uModel * vec4(vL, 1.0); vW = w.xyz; vN = mat3(uModel) * aN; gl_Position = uVP * w; }`;
  const DEPTH_FS = S.HEAD + 'void main(){}';
  const SOLID_FS = S.HEAD + SHADOW + `
in vec3 vL, vW, vN; out vec4 o; uniform vec3 uHalf, uEye, uKey, uKeyCol, uSkyCol, uGroundCol; uniform mat4 uModel;
uniform vec4 uMat;      // colour, gloss
uniform vec4 uKind;     // paint 0 / wood 1 / steel 2 / floor 3, bevel, seed, wear
uniform sampler2D uNoise;
void main(){
  vec3 n = normalize(vN); float edge = 0.0;
  if(uKind.y > 0.0){
    float r = uKind.y; vec3 q = max(abs(vL) - (uHalf - r), 0.0) / r;
    vec3 m = q * sign(vL); float l = length(m);
    edge = max(max(min(q.x, q.y), min(q.y, q.z)), min(q.x, q.z));
    if(l > 0.0) n = normalize(mat3(uModel) * (m / l));
  }
  // grain runs along the longest side
  vec3 g = vL; vec3 h = uHalf; vec2 uv;
  if(h.x >= h.y && h.x >= h.z) uv = vec2(abs(n.y) > 0.6 ? g.z : g.y, g.x); else if(h.z >= h.y) uv = vec2(abs(n.y) > 0.6 ? g.x : g.y, g.z); else uv = vec2(abs(n.z) > 0.6 ? g.x : g.z, g.y);
  uv += uKind.z * vec2(3.17, 1.73);
  float a = texture(uNoise, uv * vec2(0.42, 0.035)).b, b = texture(uNoise, uv * vec2(1.7, 0.06)).b, c = texture(uNoise, uv * 0.11).g;
  float ring = sin((uv.x * 5.0 + (c - 0.5) * 9.0 + a * 1.6) * 3.0) * 0.5 + 0.5;
  vec3 wood = mix(vec3(0.50, 0.315, 0.165), vec3(0.66, 0.46, 0.27), clamp(a * 0.9 + ring * 0.35 - 0.05, 0.0, 1.0)) * (0.86 + 0.28 * b);
  vec3 alb; float gloss = uMat.a, rough = 40.0;
  if(uKind.x < 0.5){
    float worn = smoothstep(0.42, 0.62, edge * 0.9 + (c - 0.5) * 0.9 + (b - 0.5) * 0.5 - 0.35 + uKind.w);
    alb = mix(uMat.rgb * (0.9 + 0.2 * c + 0.06 * (b - 0.5)), wood * 0.8, worn); gloss *= 1.0 - worn * 0.7;
  } else if(uKind.x < 1.5){ alb = wood * uMat.rgb; }
  else if(uKind.x < 2.5){ alb = uMat.rgb; rough = 90.0; }
  else { float bd = fract(uv.x * 0.42); alb = uMat.rgb * (0.7 + 0.5 * a) * smoothstep(0.0, 0.02, bd) * (0.85 + 0.3 * fract(sin(floor(uv.x * 0.42) * 91.7) * 437.5)); }
  vec3 V = normalize(uEye - vW), H = normalize(uKey + V);
  float nl = max(dot(n, uKey), 0.0), sh = sunAt(vW, n);
  float fre = pow(1.0 - max(dot(n, V), 0.0), 5.0);
  vec3 col = alb * (uKeyCol * nl * sh + mix(uGroundCol, uSkyCol, n.y * 0.5 + 0.5) * 1.05);
  col += uKeyCol * sh * pow(max(dot(n, H), 0.0), rough) * gloss * nl + uSkyCol * fre * gloss * 0.7;
  if(uKind.x > 2.5) col *= 0.55;
  o = vec4(col, 1.0);
}`;
  /* Every thread, heddle and reed wire is one flat strip turned to face you. */
  const LINE_VS = S.HEAD + `
in vec2 aCorner; in vec4 aA, aB, aC; uniform mat4 uVP; uniform vec3 uEye; uniform float uLift[24]; uniform vec3 uBeat; uniform float uGrow;
out vec3 vC, vW, vT; out vec2 vS; out float vR;
vec3 place(vec4 p){ int k = int(p.w + 0.5); if(k >= 20) return p.xyz + uBeat; return p.xyz + vec3(0.0, uLift[k], 0.0); }
void main(){
  vec3 a = place(aA), b = place(aB); vec3 p = mix(a, b, aCorner.y), d = normalize(b - a), v = normalize(uEye - p), s = normalize(cross(d, v));
  float w = aC.w * uGrow; p += s * aCorner.x * w; vW = p; vC = aC.rgb; vT = d; vS = vec2(aCorner.x, aCorner.y * length(b - a) / max(aC.w, 0.001)); vR = fract(aA.x * 13.37 + aA.z * 3.1);
  gl_Position = uVP * vec4(p, 1.0);
}`;
  const LINE_FS = S.HEAD + SHADOW + `
in vec3 vC, vW, vT; in vec2 vS; in float vR; out vec4 o; uniform vec3 uEye, uKey, uKeyCol, uSkyCol, uGroundCol; uniform float uYarn;
void main(){
  vec3 V = normalize(uEye - vW), s = normalize(cross(vT, V)), f = cross(s, vT); if(dot(f, V) < 0.0) f = -f;
  float u = vS.x; vec3 n = normalize(s * u + f * sqrt(max(1.0 - u * u, 0.0)));
  float ph = (vS.y * 0.22 + asin(clamp(u, -0.99, 0.99)) * 0.32 + vR * 3.0) * 3.14159; float g = 1.0 - smoothstep(0.0, 0.6, abs(sin(ph)));
  vec3 alb = vC * (1.0 - 0.34 * g * uYarn * smoothstep(1.2, 0.4, fwidth(ph)));
  float sh = sunAt(vW, n), nl = max((dot(n, uKey) + 0.25) / 1.25, 0.0), tl = dot(vT, uKey);
  vec3 c = alb * (uKeyCol * nl * sh * mix(1.0, sqrt(max(1.0 - tl * tl, 0.0)), 0.4) + mix(uGroundCol, uSkyCol, n.y * 0.5 + 0.5));
  vec3 H = normalize(uKey + V); float th = dot(vT, H); c += uKeyCol * sh * pow(sqrt(max(1.0 - th * th, 0.0)), 40.0) * (uYarn > 0.5 ? 0.05 : 0.35) * nl;
  o = vec4(c, 1.0);
}`;
  const SHEET_VS = S.HEAD + `
in vec3 aP, aN, aT; in vec2 aUV; uniform mat4 uVP, uModel; out vec3 vW, vN, vT; out vec2 vUV;
void main(){ vec4 w = uModel * vec4(aP, 1.0); vW = w.xyz; vN = mat3(uModel) * aN; vT = mat3(uModel) * aT; vUV = aUV; gl_Position = uVP * w; }`;
  const SHEET_FS = S.HEAD + S.LIGHT + S.CLOTH + S.SHADE + SHADOW + `
in vec3 vW, vN, vT; in vec2 vUV; out vec4 o; uniform vec3 uEye; uniform vec4 uClip; uniform vec2 uShift; uniform float uPer, uOver;
void main(){
  vec2 P = vUV * uPer; P.x *= uOver; P += uShift; vec2 dx = dFdx(P), dy = dFdy(P);
  if(P.x < uClip.x || P.y < uClip.y || P.x > uClip.z || P.y > uClip.w) discard;
  vec3 n = normalize(vN), v = normalize(uEye - vW); float front = dot(n, v) > 0.0 ? 1.0 : -1.0;
  // t runs along the warp (rows go up), b across it
  vec3 t = normalize(vT - n * dot(n, vT)), b = cross(t, n) * uOver; n *= front;
  vec3 L = vec3(dot(uKey, b), dot(uKey, t), dot(uKey, n)), V = vec3(dot(v, b), dot(v, t), dot(v, n));
  float sun = sunAt(vW, n);
  uSide = front * uOver;                                   // a folded cloth shows both sides at once
  vec4 c = cloth(P, L, V, sun, dx, dy, gl_FragCoord.xy);
  if(c.a < 0.02) discard;
  o = vec4(c.rgb / max(c.a, 0.02), 1.0);
  o.rgb *= mix(1.0, c.a, 0.55);
}`;

  function Scenes(E) {
    const gl = E.gl;
    const solidP = E.program(SOLID_VS, SOLID_FS, ['aP', 'aN']), solidD = E.program(SOLID_VS, DEPTH_FS, ['aP', 'aN']);
    const lineP = E.program(LINE_VS, LINE_FS, ['aCorner', 'aA', 'aB', 'aC']), lineD = E.program(LINE_VS, DEPTH_FS, ['aCorner', 'aA', 'aB', 'aC']);
    const sheetP = E.program(SHEET_VS, SHEET_FS.replace('uniform float uSide; ', 'float uSide; '), ['aP', 'aN', 'aT', 'aUV']), sheetD = E.program(SHEET_VS, DEPTH_FS, ['aP', 'aN', 'aT', 'aUV']);

    /* ---------- shapes ---------- */
    function mesh(P, N, extra, idx) {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const buf = (loc, data, n) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0); return b; };
      const bufs = [buf(0, P, 3), buf(1, N, 3)]; if (extra) { bufs.push(buf(2, extra.T, 3)); bufs.push(buf(3, extra.UV, 2)); }
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null);
      const type = idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
      return { draw() { gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, idx.length, type, 0); }, free() { bufs.forEach(b => gl.deleteBuffer(b)); gl.deleteBuffer(ib); gl.deleteVertexArray(vao); } };
    }
    const cube = (() => {
      const P = [], N = [], I = [];
      for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
        const n = [0, 0, 0]; n[a] = s; const u = [0, 0, 0], v = [0, 0, 0]; u[(a + 1) % 3] = 1; v[(a + 2) % 3] = s; const k = P.length / 3;
        for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { for (let q = 0; q < 3; q++) { P.push(n[q] + u[q] * i + v[q] * j); N.push(n[q]); } }
        I.push(k, k + 1, k + 2, k, k + 2, k + 3);
      }
      return mesh(new Float32Array(P), new Float32Array(N), null, new Uint16Array(I));
    })();
    /* a round bar lying along x */
    const bar = (() => {
      const n = 28, P = [], N = [], I = [];
      for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, y = Math.cos(a), z = Math.sin(a); for (const x of [-1, 1]) { P.push(x, y, z); N.push(0, y, z); } if (i < n) { const k = i * 2; I.push(k, k + 1, k + 3, k, k + 3, k + 2); } }
      for (const s of [-1, 1]) { const k = P.length / 3; P.push(s, 0, 0); N.push(s, 0, 0); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; P.push(s, Math.cos(a), Math.sin(a)); N.push(s, 0, 0); if (i < n) I.push(k, k + 1 + i, k + 2 + i); } }
      return mesh(new Float32Array(P), new Float32Array(N), null, new Uint16Array(I));
    })();
    /* the shuttle: a little boat, pointed at both ends, hollow on top */
    const boat = (() => {
      const nx = 40, na = 20, P = [], N = [], I = [];
      const prof = (t, a) => { const w = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.6)), 0.62); let y = Math.cos(a), z = Math.sin(a); const p = 0.62; y = Math.sign(y) * Math.pow(Math.abs(y), p); z = Math.sign(z) * Math.pow(Math.abs(z), p); let hh = w; let yy = y * hh; if (y > 0.4 && Math.abs(t) < 0.62) yy -= 0.75 * smooth(0.62, 0.5, Math.abs(t)) * smooth(0.78, 0.6, Math.abs(z)); return [t, yy + 0.12 * Math.pow(Math.abs(t), 3), z * w]; };
      const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
      for (let i = 0; i <= nx; i++) for (let j = 0; j <= na; j++) {
        const t = (i / nx * 2 - 1) * 0.9999, a = j / na * Math.PI * 2, p = prof(t, a), e = 1e-3;
        const pu = prof(Math.min(0.9999, t + e), a), pv = prof(t, a + e), pu0 = prof(Math.max(-0.9999, t - e), a), pv0 = prof(t, a - e);
        // x is stretched a lot more than y and z when drawn, so allow for that in the normal
        const dx = [(pu[0] - pu0[0]) * 1.5, (pu[1] - pu0[1]) * 0.24, (pu[2] - pu0[2]) * 0.34], dv = [(pv[0] - pv0[0]) * 1.5, (pv[1] - pv0[1]) * 0.24, (pv[2] - pv0[2]) * 0.34];
        let n = norm(cross(dv, dx)); if (n[1] * p[1] + n[2] * p[2] < 0 && Math.abs(t) > 0.7) n = scale(n, -1);
        P.push(...p); N.push(...n);
        if (i < nx && j < na) { const k = i * (na + 1) + j; I.push(k, k + na + 1, k + 1, k + 1, k + na + 1, k + na + 2); }
      }
      return mesh(new Float32Array(P), new Float32Array(N), null, new Uint16Array(I));
    })();

    /* ---------- threads, heddles, wires ---------- */
    function Lines() {
      const vao = gl.createVertexArray(), inst = gl.createBuffer(), corner = gl.createBuffer(); let n = 0;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, corner); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, 0, 1, 0, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, inst);
      for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i + 1, 1); }
      gl.bindVertexArray(null);
      return { put(a) { n = a.length / 12; gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, a instanceof Float32Array ? a : new Float32Array(a), gl.DYNAMIC_DRAW); }, draw() { if (!n) return; gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }, get n() { return n; } };
    }

    /* ---------- the sun ---------- */
    let sun = null;
    function sunMap(size) {
      if (sun && sun.size === size) return sun;
      if (sun) { gl.deleteTexture(sun.t); gl.deleteFramebuffer(sun.f); }
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      return sun = { size, t, f };
    }
    function castSun(key, centre, rx, ry, depth, size, draw) {
      const m = sunMap(size), eye = add(centre, scale(key, depth));
      const V = M4.look(eye, centre, Math.abs(key[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0]), VP = M4.mul(M4.ortho(rx, ry, 0.1, depth * 2), V);
      gl.bindFramebuffer(gl.FRAMEBUFFER, m.f); gl.viewport(0, 0, size, size); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
      gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.2, 2);
      draw(VP, eye);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      return { uShadow: m.t, uSun: VP };
    }

    const model = (p, rx) => { const c = Math.cos(rx || 0), s = Math.sin(rx || 0); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, p[0], p[1], p[2], 1]); };

    /* ================= on the loom ================= */
    const PAINT = [0.105, 0.19, 0.155], PALE = [1, 1, 1];
    const Z = { reed: -3.3, shaft: -4.7, gap: 0.42, back: -15, breast: 4.5 };
    function Loom() {
      const warpL = Lines(), steelL = Lines(), weftL = Lines(), sheet = makeSheet();
      const L = { cloth: E.Cloth(), lifts: new Float32Array(24), beat: 0, setup: null };
      const shaftZ = s => Z.shaft - (s - 1) * Z.gap;
      L.shaftZ = shaftZ;

      /* d: draft, ends: colour, shaft and place of every warp thread on the loom */
      L.thread = (th) => {
        L.setup = th;
        const k = 10 / th.width, a = [], st = [];
        const w = th.ends.length;
        for (let i = 0; i < w; i++) {
          const e = th.ends[i], x = e.x * k - 5, hw = Math.min(e.hw * 0.62, e.space * 0.46) * k, zs = e.shaft ? shaftZ(e.shaft) : Z.shaft, c = e.rgb;
          a.push(x, 0, 0, 0, x, 0, zs, e.shaft, c[0], c[1], c[2], hw);
          a.push(x, 0, zs, e.shaft, x, 0, Z.back, 0, c[0], c[1], c[2], hw);
          // bare warp in front of the first row; hidden under the cloth afterwards
          a.push(x, -0.03, 0, 0, x, -0.03, Z.breast, 0, c[0], c[1], c[2], hw);
          if (e.shaft) st.push(x, -1.9, zs + 0.03, e.shaft, x, 2.05, zs + 0.03, e.shaft, 0.62, 0.64, 0.62, 0.014);
        }
        const dents = Math.max(24, Math.min(140, Math.round(w / 2)));
        for (let i = 0; i <= dents; i++) { const x = -5.05 + 10.1 * i / dents; st.push(x, -0.95, Z.reed, 20, x, 1.28, Z.reed, 20, 0.36, 0.37, 0.37, 0.013); }
        warpL.put(a); steelL.put(st); L.k = k;
      };

      function solids(shafts, st) {
        const out = [], box = (p, h, mat, o) => out.push({ m: model(p, o && o.rx), h, mesh: o && o.mesh || cube, mat: mat.c.concat(mat.g), kind: [mat.k, o && o.bevel != null ? o.bevel : 0.06, out.length + 1, mat.w || 0] });
        const paint = { c: PAINT, g: 0.18, k: 0 }, wood = { c: [1, 0.96, 0.9], g: 0.12, k: 1 }, pale = { c: [1.35, 1.32, 1.22], g: 0.16, k: 1 };
        // frame
        for (const s of [-1, 1]) {
          box([s * 6.7, -0.75, -5.2], [0.32, 0.5, 10.6], paint, { bevel: 0.08 });
          box([s * 6.7, 1.0, -7.2], [0.34, 9, 0.62], paint, { bevel: 0.08 });
          box([s * 6.7, -4.5, 4.4], [0.34, 4.2, 0.5], paint, { bevel: 0.08 });
          box([s * 6.7, -4.5, -15], [0.34, 4.6, 0.5], paint, { bevel: 0.08 });
        }
        box([0, 9.6, -7.2], [7.0, 0.5, 0.8], paint, { bevel: 0.08 });
        box([0, -0.46, 4.86], [7.0, 0.42, 0.42], pale, { mesh: bar, bevel: 0 });          // breast beam
        box([0, -0.5, -15], [7.0, 0.46, 0.46], wood, { mesh: bar, bevel: 0 });         // back beam
        box([0, -5.6, 3.4], [6.4, 0.9, 0.9], wood, { mesh: bar, bevel: 0 });
        // shafts, painted, with a bare wooden bar above and below
        for (let s = 1; s <= shafts; s++) {
          const y = L.lifts[s], z = shaftZ(s);
          box([0, 2.2 + y, z], [5.85, 0.17, 0.1], s === st.glow ? { c: [0.72, 0.45, 0.05], g: 0.2, k: 0 } : paint, { bevel: 0.035 });
          box([0, -2.05 + y, z], [5.85, 0.17, 0.1], paint, { bevel: 0.035 });
          for (const q of [-1, 1]) box([q * 5.72, 0.08 + y, z], [0.1, 2.1, 0.08], paint, { bevel: 0.03 });
        }
        // beater
        const b = L.beatAt();
        box([0, 1.46 + b[1], Z.reed + b[2] + 0.02], [6.15, 0.21, 0.24], pale, { bevel: 0.1 });
        box([0, -1.02 + b[1], Z.reed + b[2] + 0.12], [6.15, 0.2, 0.42], wood, { bevel: 0.05 });
        for (const q of [-1, 1]) box([q * 6.05, -3.6 + b[1], Z.reed + b[2] * 0.62], [0.13, 5.0, 0.24], paint, { bevel: 0.05, rx: b[2] * 0.075 });
        // shuttle
        if (st.shuttle) {
          const q = st.shuttle;
          out.push({ m: model([q.x, q.y, q.z], 0), h: [1.5, 0.24, 0.34], mesh: boat, mat: [1.5, 1.4, 1.2, 0.3], kind: [1, 0, 3, 0] });
          out.push({ m: model([q.x, q.y + 0.06, q.z], 0), h: [0.74, 0.17, 0.17], mesh: bar, mat: q.rgb.concat(0.02), kind: [2, 0, 1, 0] });
        }
        return out;
      }
      L.beatAt = () => { const t = L.beat; return [0, -0.16 * t * t, (-Z.reed - 0.18) * t]; };
      const floor = { m: model([0, -9.2, -10], 0), h: [40, 0.2, 40], mesh: cube, mat: [0.13, 0.15, 0.135, 0.02], kind: [3, 0, 5, 0] };

      /* st: {rows, fellShift, weft: [{a,b,rgb,hw}], shuttle, shafts, glow, camera, side, start} */
      L.draw = (ctx, st, view) => {
        const key = norm(add([-0.62, 1.0, 0.36], [ctx.disc[0] * 0.05, 0, ctx.disc[1] * 0.05]));
        const items = solids(st.shafts, st), bt = L.beatAt();
        weftL.put(st.weft || []);
        const li = { uLift: L.lifts, uBeat: bt };
        const threads = (P, vp, eye, extra) => {
          P.use().set(Object.assign({ uVP: vp, uEye: eye, uGrow: 1 }, li, extra || {})); warpL.draw(); if (extra) P.set({ uYarn: 1 }); weftL.draw();
          P.set({ uGrow: 1, uYarn: 0 }); steelL.draw();
        };
        const light = castSun(key, [0, 0, -2.5], 9.5, 9.5, 24, ctx.moving ? 1024 : 2048, (vp, eye) => {
          solidD.use(); for (const s of items) { solidD.set({ uVP: vp, uModel: s.m, uHalf: s.h }); s.mesh.draw(); }
          threads(lineD, vp, add(eye, [0, 0, 0]));
          if (st.rows > 0) { sheetD.use().set({ uVP: vp, uModel: model([0, 0, 0]) }); sheet.at(st, L).draw(); }
        });
        gl.bindFramebuffer(gl.FRAMEBUFFER, ctx.fbo); gl.viewport(0, 0, ctx.w, ctx.h);
        const cam = view.camera, VP = M4.mul(M4.shift(1, 1, ctx.jitter[0] * 2 / ctx.w, ctx.jitter[1] * 2 / ctx.h), cam.vp);
        const lit = Object.assign({ uKey: key, uKeyCol: [1.5, 1.42, 1.28], uSkyCol: [0.27, 0.3, 0.31], uGroundCol: [0.1, 0.1, 0.09], uEye: cam.eye, uNoise: E.noise }, light);
        gl.enable(gl.DEPTH_TEST);
        solidP.use().set(lit).set({ uVP: VP });
        for (const s of items.concat(floor)) { solidP.set({ uModel: s.m, uHalf: s.h, uMat: s.mat, uKind: s.kind }); s.mesh.draw(); }
        threads(lineP, VP, cam.eye, Object.assign({ uYarn: 1 }, lit));
        if (st.rows > 0) {
          const C = L.cloth;
          sheetP.use().set(Object.assign(C.uniforms(1), lit, { uVP: VP, uModel: model([0, 0, 0]), uSteps: ctx.moving ? 1 : 2, uJit: ctx.jit, uRelief: 0, uPer: 1, uOver: 1, uShift: [0, 0], uClip: [-1e9, -0.02, 1e9, st.length] }));
          sheet.at(st, L).draw();
        }
      };

      /* Flat from the fell to the breast beam, then down round it. */
      function makeSheet() {
        let cur = null, sig = '';
        return {
          at(st, L) {
            const id = [st.length.toFixed(4), st.shift.toFixed(4), L.k].join(); if (id === sig) return cur; sig = id; if (cur) cur.free();
            const P = [], N = [], T = [], UV = [], I = [], k = L.k, x0 = -5 - 0.35 * k, x1 = 5 + 0.35 * k, pts = [];
            const zb = 4.86, R = 0.45, yb = -0.46;                                 // breast beam
            const z0 = -st.shift * k, long = (st.length + 0.02) * k;
            for (let i = 0; i <= 8; i++) { const z = z0 + (zb - z0) * i / 8; pts.push([0, z, 0, 1, z - z0]); }
            const flat = zb - z0; for (let i = 1; i <= 10; i++) { const a = i / 10 * 1.7; pts.push([yb + R * Math.cos(a) + 0.01, zb + R * Math.sin(a), Math.sin(a), Math.cos(a), flat + a * R]); }
            const e = pts[pts.length - 1]; pts.push([e[0] - 6, e[1] + 6 * -0.12, e[2], e[3], e[4] + 6]);
            for (const [y, z, nz, ny, s] of pts) for (const x of [x0, x1]) { P.push(x, y, z); N.push(0, ny, nz); T.push(0, nz, -ny); UV.push((x + 5) / k, st.length - s / k); }
            for (let i = 0; i < pts.length - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 3, a, a + 3, a + 2); }
            return cur = mesh(new Float32Array(P), new Float32Array(N), { T: new Float32Array(T), UV: new Float32Array(UV) }, new Uint16Array(I));
          }
        };
      }
      return L;
    }

    /* Where to stand to see `wide` across at the fell. */
    function loomCamera(w, h, o) {
      const asp = w / h, fov = 0.62, tall = asp < 1.05;
      const need = o.wide || 13.2;
      let dist = need / 2 / (Math.tan(fov / 2) * asp);
      dist = Math.max(dist, 13.5);
      const pitch = o.pitch || (tall ? 0.86 : 0.74), at = [0, 0, o.at || (tall ? -1.6 : -1.7)];
      const eye = [0, at[1] + Math.sin(pitch) * dist, at[2] + Math.cos(pitch) * dist];
      const V = M4.look(eye, at, [0, 1, 0]), P = M4.perspective(fov, asp, 1, 80);
      return { eye, vp: M4.mul(P, V), at, dist };
    }

/* ================= folded, or hung over a rail ================= */
    const FOLD = { w: 5.6, long: 4.1, layers: 6, h: 0.2, top: 0.55 };
    function smooth(a, b, x) { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

    /* A place on the folded cloth: u across, s along from the end underneath.
       Past the end it gives the way the fringe lies. */
    function foldAt(u, s) {
      const { w, long, layers, h, top } = FOLD, out = h * 0.85, arc = Math.PI * (h / 2 + out) / 2, step = long + arc;
      let k = Math.max(0, Math.min(layers - 1, Math.floor(s / step))), r = s - k * step, y, z;
      const back = k % 2 === 0;                                    // this layer runs away from you
      if (r <= long || k === layers - 1) { z = back ? long / 2 - r : -long / 2 + r; y = k * h; }
      else { const a = (r - long) / arc * Math.PI, zz = Math.sin(a) * out; y = k * h + h / 2 - Math.cos(a) * h / 2; z = back ? -long / 2 - zz : long / 2 + zz; }
      let x = u + 0.05 * Math.sin(k * 2.4 + 1) + 0.015 * Math.sin(z * 3 + k);
      const H = (layers - 1) * h, f = y / H;
      if (k === layers - 1) {                                       // one corner turned back
        const c = Math.SQRT1_2, zEnd = long / 2 - top, lx = w / 2 - 1.95, d = ((x - lx) - 0) * c + (z - zEnd) * c;
        if (d > 0) {
          const R = 0.15, e = d / R;
          if (e < Math.PI) { const m = R * Math.sin(e) - d; x += m * c; z += m * c; y += R * (1 - Math.cos(e)); }
          else { const t = d - Math.PI * R, m = -t - d; x += m * c; z += m * c; y += 0.055 + (2 * R - 0.055) * (1 - smooth(0, 1.15, t)) + 0.03 * Math.sin(t * 3); }
        }
        if (z > zEnd + 0.02) y -= 0.1 * smooth(0, 0.3, z - zEnd);
      }
      // soft and never quite level
      const sag = 1 - 0.13 * smooth(w / 2 - 0.9, w / 2 + 0.1, Math.abs(x)) + 0.035 * Math.sin(x * 1.1 + 0.6) * Math.cos(z * 0.9) + 0.02 * Math.sin(x * 2.3 + z * 1.7);
      return [x, y * sag + 0.02 * f, z];
    }
    function gridMesh(us, vs, at, uvAt) {
      const nu = us.length, nv = vs.length, P = new Float32Array(nu * nv * 3), N = new Float32Array(P.length), T = new Float32Array(P.length), UV = new Float32Array(nu * nv * 2), I = new Uint32Array((nu - 1) * (nv - 1) * 6);
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * nu + i, p = at(us[i], vs[j], i, j), q = uvAt(us[i], vs[j]); P.set(p, k * 3); UV.set(q, k * 2); }
      const g = (k, m, w) => [P[m * 3] - P[k * 3], P[m * 3 + 1] - P[k * 3 + 1], P[m * 3 + 2] - P[k * 3 + 2]];
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const k = j * nu + i, du = g(i ? k - 1 : k, i < nu - 1 ? k + 1 : k), dv = g(j ? k - nu : k, j < nv - 1 ? k + nu : k);
        const s = UV[(j < nv - 1 ? k + nu : k) * 2 + 1] > UV[(j ? k - nu : k) * 2 + 1] ? 1 : -1, t = norm(scale(dv, s));
        N.set(norm(cross(du, t)), k * 3); T.set(t, k * 3);
      }
      let q = 0; for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) { const k = j * nu + i; I[q++] = k; I[q++] = k + 1; I[q++] = k + nu + 1; I[q++] = k; I[q++] = k + nu + 1; I[q++] = k + nu; }
      return mesh(P, N, { T, UV }, I);
    }
    function foldedMesh() {
      const { w, long, layers, h, top } = FOLD, arc = Math.PI * (h / 2 + h * 0.85) / 2, step = long + arc, S = layers * step - arc - top, us = [], vs = [];
      for (let i = 0; i <= 120; i++) us.push(-w / 2 + w * i / 120);
      for (let k = 0; k < layers; k++) {
        const last = k === layers - 1, n = last ? 120 : 14, len = last ? long - top : long;
        for (let i = 0; i < n + (last ? 1 : 0); i++) vs.push(k * step + len * i / n);
        if (!last) for (let i = 0; i < 14; i++) vs.push(k * step + long + arc * i / 14);
      }
      const m = gridMesh(us, vs, foldAt, (u, s) => [u, S - s]);
      m.end = (u, extra) => foldAt(u, S + extra); m.w = w; m.length = S; m.ends = [{ v: 0, at: m.end }];
      return m;
    }
    function hungMesh() {
      const q = root.DrapeData, raw = atob(q.data), b = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i);
      const a = new Int16Array(b.buffer), at = (i, j) => { const k = (j * q.nu + i) * 3; return [0, 1, 2].map(c => a[k + c] / 65000 * q.span + q.mid[c]); };
      const us = Array.from({ length: q.nu }, (_, i) => i), vs = Array.from({ length: q.nv }, (_, j) => j);
      // the front of the cloth hangs with its face to you and its last rows uppermost
      const m = gridMesh(us, vs, (i, j) => at(i, j), (i, j) => [(i - q.nu / 2) * q.step, (q.nv - 1 - j) * q.step]);
      m.w = (q.nu - 1) * q.step; m.length = (q.nv - 1) * q.step;
      const tail = (row, dir) => (u, extra) => { const i = Math.max(0, Math.min(q.nu - 1.001, u / q.step + q.nu / 2)), i0 = Math.floor(i), f = i - i0, A = at(i0, row), B = at(i0 + 1, row), C = at(i0, row - dir * 2); const k = extra * 0.9; return [A[0] * (1 - f) + B[0] * f, A[1] * (1 - f) + B[1] * f - k, A[2] * (1 - f) + B[2] * f + (A[2] - C[2]) * extra * 1.2]; };
      m.ends = [{ v: 0, at: tail(q.nv - 1, 1) }, { v: m.length, at: tail(0, -1) }];
      return m;
    }

    function Table() {
      const shapes = {}, fringe = Lines(); let fringeKey = '';
      const T = { cloth: E.Cloth() };
      T.shape = k => shapes[k] || (shapes[k] = k === 'hung' ? hungMesh() : foldedMesh());
      const still = new Float32Array(24);
      T.draw = (ctx, st, cam) => {
        const m = T.shape(st.kind), per = st.per, C = T.cloth, hung = st.kind === 'hung', turn = st.turn || 0;
        const key = norm(add(hung ? [-0.72, 0.62, 0.62] : [-0.78, 0.62, -0.28], scale([ctx.disc[0], ctx.disc[1], ctx.disc[0]], 0.06)));
        const M = hung ? rotY(turn) : lifted(turn);
        const id = [C.version, st.kind, per, st.over].join(); if (id !== fringeKey) { fringeKey = id; fringe.put(fringeOf(m, C, per, st.over)); }
        const items = [];
        const paint = { c: PAINT, g: 0.12 };
        const add1 = (mm, h, me, mat, kind) => items.push({ m: mm, h, mesh: me, mat, kind });
        if (hung) { add1(model([0, 0, 0]), [9, 0.3, 0.3], bar, [1.35, 1.32, 1.22, 0.16], [1, 0, 2, 0]); add1(model([0, 0, -2.6]), [16, 14, 0.2], cube, [0.095, 0.13, 0.113, 0.06], [3, 0, 4, 0]); }
        else { add1(model([0, -0.32, 0]), [12, 0.3, 9], cube, [0.10, 0.155, 0.13, 0.1], [3, 0, 7, 0]); }
        const light = castSun(key, hung ? [0, -2, 0] : [0, 0.4, 0], hung ? 6.5 : 5.2, hung ? 6.5 : 5.2, 16, ctx.moving ? 1024 : 2048, (vp, eye) => {
          solidD.use(); for (const s of items) { solidD.set({ uVP: vp, uModel: s.m, uHalf: s.h }); s.mesh.draw(); }
          sheetD.use().set({ uVP: vp, uModel: M }); m.draw();
          if (!turn) { lineD.use().set({ uVP: vp, uEye: eye, uGrow: 1, uLift: still, uBeat: [0, 0, 0] }); fringe.draw(); }
        });
        gl.bindFramebuffer(gl.FRAMEBUFFER, ctx.fbo); gl.viewport(0, 0, ctx.w, ctx.h); gl.enable(gl.DEPTH_TEST);
        const VP = M4.mul(M4.shift(1, 1, ctx.jitter[0] * 2 / ctx.w, ctx.jitter[1] * 2 / ctx.h), cam.vp);
        const lit = Object.assign({ uKey: key, uKeyCol: [1.6, 1.52, 1.36], uSkyCol: [0.24, 0.265, 0.28], uGroundCol: [0.11, 0.105, 0.095], uEye: cam.eye, uNoise: E.noise }, light);
        solidP.use().set(lit).set({ uVP: VP });
        for (const s of items) { solidP.set({ uModel: s.m, uHalf: s.h, uMat: s.mat, uKind: s.kind }); s.mesh.draw(); }
        if (!turn) { lineP.use().set(Object.assign({ uVP: VP, uGrow: 1, uLift: still, uBeat: [0, 0, 0], uYarn: 1 }, lit)); fringe.draw(); }
        sheetP.use().set(Object.assign(C.uniforms(1), lit, { uVP: VP, uModel: M, uSteps: ctx.moving ? 1 : 2, uJit: ctx.jit, uRelief: 1, uPer: per, uOver: st.over ? -1 : 1, uShift: [0, 0], uClip: [-1e9, -1e9, 1e9, 1e9] }));
        m.draw();
      };
      function rotY(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); }
      function lifted(a) { const r = model([0, 0, 0], a), y = 0.5, up = Math.abs(Math.sin(a)) * 2.3; r[12] = 0; r[13] = y - Math.cos(a) * y + up; r[14] = -Math.sin(a) * y; return r; }
      function fringeOf(m, C, per, over) {
        const out = [], W = m.w * per, bunch = Math.max(3, Math.round(W / 130)), r = root.GL.rng(5), cw = C.colours.warp, tile = C.g.tileX, w = C.g.w, cx = root.Relax.centres(C.g.sx);
        const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
        const threadAt = x => { const t = Math.floor(x / tile), q = x - t * tile; let i = 0; while (i < w - 1 && q > cx[i] + C.g.sx[i] / 2) i++; const n = cw.length; return (((t * w + i) % n) + n) % n; };
        for (const e of m.ends) for (let a = -W / 2 + bunch / 2; a < W / 2; a += bunch) {
          const mix = [0, 0, 0]; let n = 0; for (let q = -bunch / 2 + 0.5; q < bunch / 2; q++) { const c = root.Draft.hexToRgb(cw[threadAt((a + q) * (over ? -1 : 1))]); for (let i = 0; i < 3; i++) mix[i] += lin(c[i]); n++; }
          const col = mix.map(v => v / n), u = a / per, l = 0.3 + r() * 0.05, bend = (r() - 0.5) * 0.09, hw = Math.min(0.035, bunch * 0.24 / per); let prev = e.at(u, -0.01);
          for (let i = 1; i <= 4; i++) { const f = i / 4, p = e.at(u + bend * f * f + (r() - 0.5) * 0.008, l * f); out.push(prev[0], prev[1] + 0.012, prev[2], 0, p[0], p[1] + 0.012, p[2], 0, col[0], col[1], col[2], hw * (i === 4 ? 1.12 : 1)); prev = p; }
        }
        return out;
      }
      return T;
    }

    /* zoom 0 shows the whole piece, 1 shows a few threads. */
    function tableCamera(w, h, o) {
      const asp = w / h, fov = 0.5, z = o.zoom, hung = o.kind === 'hung';
      const D0 = Math.max(hung ? 11.5 : 8.6, (hung ? 7.0 : asp < 1 ? 6.75 : 7.3) / 2 / (Math.tan(fov / 2) * asp)), D1 = (o.closest || 0.1) / 2 / (Math.tan(fov / 2) * Math.min(1, asp));
      const dist = D0 * Math.pow(D1 / D0, z);
      const ease = smooth(0, 0.55, z), yaw = (o.yaw || 0) * (1 - ease * 0.8) + (hung ? -0.16 : 0.24) * (1 - ease);
      const pitch = hung ? 0.1 * (1 - ease) : (0.80 + (1.33 - 0.80) * ease) + (o.tip || 0);
      const c0 = hung ? [-0.15, -1.95, 0.4] : [0.05, 0.35, 0.12], at = [0, 1, 2].map(i => c0[i] * (1 - ease) + o.at[i] * ease);
      const n = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)], eye = add(at, scale(n, dist));
      const V = M4.look(eye, at, [0, 1, 0]), P = M4.perspective(fov, asp, Math.max(dist * 0.1, 0.004), dist * 4 + 30);
      return { eye, at, dist, vp: M4.mul(P, V), across: 2 * dist * Math.tan(fov / 2) * asp };
    }

    return { Loom, loomCamera, Table, tableCamera, foldAt, mesh, model, castSun, solidP, solidD, sheetP, sheetD, lineP, lineD, Lines, cube, bar, Z, PAINT };
  }

  root.Scenes = Scenes;
})(typeof globalThis !== 'undefined' ? globalThis : this);
