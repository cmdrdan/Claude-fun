/* The knot bench: drawing it.
 *
 * WebGL2 with no library. The rope is one tube whose outline is three round
 * strands laid together; the pattern is worked out for every pixel from where
 * it is along and around the rope, so it stays sharp however close you look.
 * The bench top is painted once into a texture. Light is one low sun with a
 * real shadow, plus a soft darkening where the rope nears the wood.
 */
(function () {
  'use strict';
  const RINGS = 720, SIDES = 20;

  // ---------------------------------------------------------------- matrices (column by column)
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
  const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function lookAt(eye, at, up) { const z = norm([eye[0] - at[0], eye[1] - at[1], eye[2] - at[2]]), x = norm(cross(up, z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]); }
  function perspective(f, aspect, n, fr) { return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (fr + n) / (n - fr), -1, 0, 0, 2 * fr * n / (n - fr), 0]); }
  function ortho(w, h, n, f) { return new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]); }

  // ---------------------------------------------------------------- shaders
  const TUBE_VS = `#version 300 es
  precision highp float; precision highp sampler2D;
  layout(location=0) in vec2 a; // ring, angle round the rope
  uniform sampler2D uRope; uniform mat4 uPV; uniform float uRings, uTurns, uHover;
  out vec3 vP, vN, vB, vT; out vec4 vDye; out float vA, vS, vR, vBand;
  float outline(float b){ // three round strands: distance from the middle, b measured from the nearest strand
    float s=.47*sin(b); return .47*cos(b)+sqrt(max(.3136-s*s,0.)); }
  void main(){
    int i=int(a.x+.5); if(i>=int(uRings+.5)) i-=int(uRings+.5);
    vec4 p=texelFetch(uRope,ivec2(i,0),0), n=texelFetch(uRope,ivec2(i,1),0), t=texelFetch(uRope,ivec2(i,2),0);
    vDye=texelFetch(uRope,ivec2(i,3),0);
    vec3 T=t.xyz, N=n.xyz, B=cross(T,N);
    float s=a.x>=uRings-.5?uRings:float(i); vS=s/uRings; vR=p.w; vA=a.y+n.w*vS;
    float ph=vA+6.2831853*uTurns*vS;
    float b=mod(ph,2.0943951)-1.0471976;
    float band=t.w; vBand=band;
    float rho=mix(outline(b),1.07,smoothstep(.25,.6,band));
    float ang=vA; vec3 e=cos(ang)*N+sin(ang)*B;
    vN=N; vB=B; vT=T; vP=p.xyz+vec3(0,0,uHover)+e*rho*p.w;
    gl_Position=uPV*vec4(vP,1.);
  }`;
  const LIGHT = `
  uniform highp sampler2DShadow uShadow; uniform mat4 uSunPV; uniform vec3 uSun; uniform float uShadowTexel;
  float sun(vec3 p, float bias, float spread, float jig){
    vec4 q=uSunPV*vec4(p,1.); vec3 c=q.xyz*.5+.5; if(c.x<0.||c.y<0.||c.x>1.||c.y>1.) return 1.;
    float s=0.; for(int i=0;i<10;i++){ float r=sqrt((float(i)+.5)*.1), t=float(i)*2.39996+jig; s+=texture(uShadow,vec3(c.xy+vec2(cos(t),sin(t))*(r*spread*uShadowTexel),c.z-bias)); }
    return s*.1; }
  float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
  vec3 film(vec3 c){ c*=1.02; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }`;
  const TUBE_FS = `#version 300 es
  precision highp float;
  in vec3 vP, vN, vB, vT; in vec4 vDye; in float vA, vS, vR, vBand;
  uniform vec3 uEye; uniform float uTurns, uLen, uShow; uniform vec3 uYarn;
  out vec4 o;` + LIGHT + `
  void main(){
    if(vS>uShow) discard;
    float ang=vA, ph=vA+6.2831853*uTurns*vS;
    float k=floor(ph/2.0943951), b=ph-(k+.5)*2.0943951, strand=mod(k,3.);
    float sb=.47*sin(b), cb=.47*cos(b), q=sqrt(max(.3136-sb*sb,.004));
    float rho=cb+q, drho=-sb-sb*cb/q;               // outline and its slope round the rope
    float along=vS*uLen/vR;                          // distance along, in rope radii
    float twist=6.2831853*uTurns/uLen*vR;            // turns of the lay per radius
    float band=smoothstep(.25,.6,vBand);
    vec3 e=cos(ang)*vN+sin(ang)*vB, f=-sin(ang)*vN+cos(ang)*vB, T=normalize(vT);
    float px=fwidth(vA)*2.5;                         // how fine a pattern this pixel can show
    // yarns: each strand is a bundle of them, and they run along the rope
    float y=ang*15.+b*2.2+along*.9, yarn=sin(y), fine=clamp(1.6-px*6.,0.,1.);
    float hair=noise(vec2(ang*34.+k*7.,along*2.1))-.5, hair2=noise(vec2(ang*80.,along*6.))-.5;
    vec3 n=e-(drho/rho)*f*(1.-band)-drho*twist*T*(1.-band);
    n+=f*cos(y)*.34*fine*(1.-band)+f*(hair*.9+hair2*.7)*fine*.45;
    // the band of twine where the two ends were joined
    float w=along*11.; n+=band*T*cos(w)*.75*clamp(1.5-fwidth(w)*.6,0.,1.);
    n=normalize(n);
    float groove=mix(smoothstep(.62,.93,rho),.75+.25*sin(w),band);
    float tone=noise(vec2(along*.35,strand*9.))*.5+noise(vec2(along*1.7,ang*3.+strand))*.5;
    vec3 hemp=mix(vec3(.300,.172,.062),vec3(.660,.455,.205),clamp(.28+.62*tone+.16*yarn*fine+hair*.55*fine,0.,1.));
    float mark=smoothstep(.30,.20,abs(b-.05))*step(strand,.5);
    hemp=mix(hemp,uYarn*(.8+.4*tone),mark*.92);
    hemp=mix(hemp,uYarn*(.62+.5*sin(w)*.5+.3*tone),band);
    vec3 dye=vDye.rgb*(.74+.5*tone+.12*yarn*fine+.35*hair*fine);
    vec3 col=mix(hemp,dye,vDye.a*(1.-band*.0));
    col*=mix(.34,1.,groove);
    vec3 V=normalize(uEye-vP); float nl=dot(n,uSun), jig=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.28;
    float sh=sun(vP+n*vR*.12,.0012,2.2,jig);
    float lit=max(0.,(nl+.18)/1.18)*sh;
    float low=clamp((vP.z)/(vR*2.2),0.,1.);          // sky light fails near the wood
    vec3 sky=mix(vec3(.30,.27,.235),vec3(.60,.68,.78),n.z*.5+.5)*mix(.42,1.,low)*mix(.7,1.,groove);
    float rim=pow(clamp(1.-dot(n,V),0.,1.),3.);
    vec3 h=normalize(uSun+V); float sp=pow(max(dot(n,h),0.),22.)*.13*sh;
    vec3 c=col*(lit*vec3(2.75,2.45,2.02)+sky*.78)+sp*vec3(1.,.93,.8)+rim*col*.22*sky;
    // light passing through the loose fibres at the edge
    c+=col*vec3(1.1,.85,.55)*rim*max(0.,dot(-V,-uSun)*.0+.25)*sh*.5;
    o=vec4(film(c),1.);
  }`;
  const FLAT_FS = `#version 300 es
  precision highp float; in vec3 vP; in float vR, vS; uniform float uShow; out vec4 o;
  void main(){ if(vS>uShow) discard; o=vec4(vec3(exp(-max(vP.z,0.)*.55/max(vR,.2))),1.); }`;
  const QUAD_VS = `#version 300 es
  layout(location=0) in vec2 a; out vec2 v; void main(){ v=a; gl_Position=vec4(a,0.,1.); }`;
  // The bench: boards of old oak gone silver in the weather, scrubbed and sunlit.
  const WOOD_FS = `#version 300 es
  precision highp float; in vec2 v; out vec4 o; uniform float uSpan;
  float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+17.1; a*=.5; } return s; }
  void main(){
    vec2 p=v*uSpan; float W=19.; float row=floor(p.y/W+.5), y=p.y-row*W; float id=hash(vec2(row,3.7));
    float x=p.x+id*311.; float edge=W*.5-abs(y+.35*(noise(vec2(x*.05,row))-.5));
    // grain: long lines that bend round a knot in the wood here and there
    vec2 g=vec2(x*.022,y*.36+row*13.); float bend=fbm(g*vec2(1.,.5)+id*20.)*3.4;
    vec2 kc=vec2((floor(x/78.)+.2+.6*hash(vec2(floor(x/78.),row)))*78.,(hash(vec2(row,floor(x/78.)+5.))-.5)*W*.6);
    float has=step(.62,hash(vec2(floor(x/78.)+9.,row*3.1))); vec2 kd=(vec2(x,y)-kc)*vec2(.42,1.); float kr=length(kd);
    bend+=has*2.6*exp(-kr*kr*.075);
    float rings=.5+.5*sin((y*.62+bend*3.1+id*9.)*2.4); float line=noise(vec2(x*.05,y*7.+bend*9.)), thin=noise(vec2(x*.11,y*21.+bend*16.));
    float open=smoothstep(.70,.93,noise(vec2(x*.045+3.,y*10.5+bend*11.)))*.8;
    vec3 a=vec3(.060,.060,.058), b=vec3(.182,.178,.166), warm=vec3(.165,.120,.078);
    vec3 c=mix(a,b,.42*rings+.38*line+.25*thin); c=mix(c,warm,.34*fbm(vec2(x*.014,y*.09+row*3.))+.10*id);
    c*=.84+.30*id; c*=1.-.5*open;
    c=mix(c,vec3(.065,.048,.034),has*smoothstep(1.9,.9,kr+.4*noise(kd*2.))*.8);
    c*=1.-.25*has*smoothstep(3.4,1.6,kr);
    // worn edges, and the dark gap between boards
    c*=mix(1.,1.09,smoothstep(1.3,.35,edge)); c=mix(vec3(.010,.009,.008),c,smoothstep(.06,.24,edge));
    // copper nails, two at a time
    float nx=mod(x+40.,122.)-61.; vec2 nd=vec2(nx,abs(y)-W*.31); float nr=length(nd);
    c=mix(c,vec3(.085,.11,.09)*(.75+.5*noise(nd*5.)),smoothstep(.62,.5,nr)); c*=1.-.4*smoothstep(.95,.6,nr)*smoothstep(.45,.62,nr);
    c*=.95+.1*noise(p*3.7);
    o=vec4(sqrt(c),1.);
  }`;
  const TABLE_VS = `#version 300 es
  layout(location=0) in vec2 a; uniform mat4 uPV; uniform float uSize; out vec3 vP; void main(){ vP=vec3(a*uSize,0.); gl_Position=uPV*vec4(vP,1.); }`;
  const TABLE_FS = `#version 300 es
  precision highp float; in vec3 vP; uniform sampler2D uWood, uSoft; uniform float uSpan, uSoftSpan; uniform vec2 uMid; uniform vec3 uEye; out vec4 o;` + LIGHT + `
  void main(){
    vec2 uv=(vP.xy/uSpan)*.5+.5; vec3 c=texture(uWood,uv).rgb; c*=c;
    float fw=fwidth(vP.y); float fib=noise(vec2(vP.x*.35,vP.y*22.))*.6+noise(vec2(vP.x*.9+7.,vP.y*47.))*.4;
    c*=mix(1.,.72+.56*fib,clamp(1.3-fw*18.,0.,1.));
    float g=dot(texture(uWood,uv+vec2(.0,.0011)).rgb-texture(uWood,uv-vec2(.0,.0011)).rgb,vec3(.6));
    vec3 n=normalize(vec3(0.,-g,1.));
    float jig=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.28;
    float sh=sun(vP,.0006,4.2,jig);
    float soft=texture(uSoft,(vP.xy-uMid)/uSoftSpan*.5+.5).r;
    // daylight from a window to one side: a broad patch, brighter near the pane
    float pane=smoothstep(95.,-70.,dot(vP.xy,vec2(.80,-.60)));
    vec3 V=normalize(uEye-vP), h=normalize(uSun+V);
    float sp=pow(max(dot(n,h),0.),14.)*.07;
    vec3 L=max(dot(n,uSun),0.)*sh*vec3(2.75,2.45,2.02)*mix(.78,1.16,pane)+vec3(.60,.67,.75)*.80*(1.-.78*soft)*mix(.84,1.06,pane);
    o=vec4(film(c*L+sp*sh),1.);
  }`;
  const BLUR_FS = `#version 300 es
  precision highp float; in vec2 v; uniform sampler2D uT; uniform vec2 uD; out vec4 o;
  void main(){ vec2 u=v*.5+.5; vec4 s=vec4(0.); float t=0.; for(int i=-7;i<=7;i++){ float w=exp(-float(i*i)*.045); s+=w*texture(uT,u+uD*float(i)); t+=w; } o=s/t; }`;

  const COPY_FS = `#version 300 es
  precision mediump float; in vec2 v; uniform sampler2D uT; out vec4 o; void main(){ o=texture(uT,v*.5+.5); }`;

  function program(gl, vs, fs) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h));
      gl.attachShader(p, h);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }

  /* Turn a chain of points into a smooth line of `rings` evenly numbered places,
   * each with a direction and a sideways arrow that does not spin.
   * `dress(s)` may give {dye:[r,g,b,a]}. Returns length and closing twist. */
  function smoothLine(P, radii, rings, out) {
    const n = P.length, len = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; len[i + 1] = len[i] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); }
    const L = len[n], C = new Float64Array(rings * 3), T = new Float64Array(rings * 3), N = new Float64Array(rings * 3), R = new Float64Array(rings), where = new Float64Array(rings);
    let i = 0;
    for (let k = 0; k < rings; k++) {
      const s = L * k / rings; while (i < n - 1 && len[i + 1] < s) i++;
      const t = (s - len[i]) / (len[i + 1] - len[i] || 1), t2 = t * t, t3 = t2 * t;
      const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n];
      // Cardinal spline with a little extra rounding (cubic B-spline mixed in).
      for (let q = 0; q < 3; q++) {
        const cr = 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3);
        const bs = ((1 - 3 * t + 3 * t2 - t3) * a[q] + (4 - 6 * t2 + 3 * t3) * b[q] + (1 + 3 * t + 3 * t2 - 3 * t3) * c[q] + t3 * d[q]) / 6;
        C[3 * k + q] = 0.4 * cr + 0.6 * bs;
      }
      R[k] = radii[i] + (radii[(i + 1) % n] - radii[i]) * t; where[k] = i + t;
    }
    for (let k = 0; k < rings; k++) { const a = 3 * ((k + rings - 1) % rings), b = 3 * ((k + 1) % rings); let x = C[b] - C[a], y = C[b + 1] - C[a + 1], z = C[b + 2] - C[a + 2]; const l = Math.hypot(x, y, z) || 1; T[3 * k] = x / l; T[3 * k + 1] = y / l; T[3 * k + 2] = z / l; }
    let u = [0, 0, 1]; { const d = T[2]; u = norm([-T[0] * d, -T[1] * d, 1 - d * d + 1e-6]); }
    const first = u.slice();
    let spin = 0;
    for (let k = 0; k < rings; k++) {
      const a = 3 * k, d = u[0] * T[a] + u[1] * T[a + 1] + u[2] * T[a + 2];
      u = norm([u[0] - d * T[a], u[1] - d * T[a + 1], u[2] - d * T[a + 2]]);
      N[a] = u[0]; N[a + 1] = u[1]; N[a + 2] = u[2];
    }
    { const d = u[0] * T[0] + u[1] * T[1] + u[2] * T[2]; u = norm([u[0] - d * T[0], u[1] - d * T[1], u[2] - d * T[2]]); const c = dot(u, first), b = cross([T[0], T[1], T[2]], first); spin = Math.atan2(dot(u, b), c); }
    out.L = L; out.C = C; out.T = T; out.N = N; out.R = R; out.where = where; out.spin = spin;
    return out;
  }

  class View {
    constructor(canvas, opts) {
      this.canvas = canvas;
      const gl = this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
      if (!gl) throw new Error('no WebGL2');
      this.o = Object.assign({ wood: 2048 }, opts || {});
      this.setup();
      this.cam = { az: 0, el: 1.18, x: 0, y: 0, half: 20, sx: 0, sy: 0 };
      this.line = {}; this.texels = new Float32Array(RINGS * 4 * 4);
      this.sun = norm([-0.62, 0.42, 0.80]);
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
      canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.setup(); if (this.onrestore) this.onrestore(); });
    }
    setup() {
      const gl = this.gl;
      this.tube = program(gl, TUBE_VS, TUBE_FS); this.flat = program(gl, TUBE_VS, FLAT_FS);
      this.table = program(gl, TABLE_VS, TABLE_FS); this.blur = program(gl, QUAD_VS, BLUR_FS); this.copy = program(gl, QUAD_VS, COPY_FS); this.lowT = null;
      const wood = program(gl, QUAD_VS, WOOD_FS);
      // tube: a strip of triangles from ring to ring
      const v = [], ix = [];
      for (let i = 0; i <= RINGS; i++) for (let j = 0; j <= SIDES; j++) v.push(i, j / SIDES * 2 * Math.PI);
      for (let i = 0; i < RINGS; i++) for (let j = 0; j < SIDES; j++) { const a = i * (SIDES + 1) + j, b = a + SIDES + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
      this.tubeVao = gl.createVertexArray(); gl.bindVertexArray(this.tubeVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); this.count = ix.length;
      this.quad = gl.createVertexArray(); gl.bindVertexArray(this.quad); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const tex = (w, h, inf, fmt, type, filter, wrap) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, inf, w, h, 0, fmt, type, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter === gl.LINEAR_MIPMAP_LINEAR ? gl.LINEAR : filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap || gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap || gl.CLAMP_TO_EDGE); return t; };
      const fbo = (t, depth) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); if (depth) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); } else gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return f; };
      this.ropeTex = tex(RINGS, 4, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST);
      this.S = 1024; this.shadowTex = tex(this.S, this.S, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      this.shadowFbo = fbo(this.shadowTex, true);
      this.softTex = [0, 1].map(() => tex(192, 192, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR)); this.softFbo = this.softTex.map((t) => fbo(t));
      // paint the bench once
      const W = this.o.wood; this.span = 66.5;
      this.woodTex = tex(W, W, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR_MIPMAP_LINEAR, gl.MIRRORED_REPEAT); const f = fbo(this.woodTex);
      gl.viewport(0, 0, W, W); gl.useProgram(wood.p); gl.uniform1f(wood.u.uSpan, this.span); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f);
      gl.bindTexture(gl.TEXTURE_2D, this.woodTex); gl.generateMipmap(gl.TEXTURE_2D);
      const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    }

    // Where the rope is this frame. radii: one per point. dye(k, where) -> [r,g,b,a] or null.
    setRope(P, radii, turns, dye, band) {
      const L = smoothLine(P, radii, RINGS, this.line), X = this.texels;
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z1 = 0;
      const reach = band === undefined ? 1.25 : band;
      for (let k = 0; k < RINGS; k++) {
        const a = 3 * k, p = 4 * k, n = 4 * (RINGS + k), t = 4 * (2 * RINGS + k), d = 4 * (3 * RINGS + k);
        X[p] = L.C[a]; X[p + 1] = L.C[a + 1]; X[p + 2] = L.C[a + 2]; X[p + 3] = L.R[k];
        X[n] = L.N[a]; X[n + 1] = L.N[a + 1]; X[n + 2] = L.N[a + 2]; X[n + 3] = -L.spin;
        X[t] = L.T[a]; X[t + 1] = L.T[a + 1]; X[t + 2] = L.T[a + 2];
        const s = L.L * Math.min(k, RINGS - k) / RINGS; X[t + 3] = reach ? Math.max(0, Math.min(1, (reach * 1.35 - s / L.R[k]) / 0.35 * 0.5 + 0.5)) : 0;
        const c = dye && dye(k, L.where[k]); X[d] = c ? c[0] : 0; X[d + 1] = c ? c[1] : 0; X[d + 2] = c ? c[2] : 0; X[d + 3] = c ? c[3] : 0;
        if (L.C[a] < x0) x0 = L.C[a]; if (L.C[a] > x1) x1 = L.C[a]; if (L.C[a + 1] < y0) y0 = L.C[a + 1]; if (L.C[a + 1] > y1) y1 = L.C[a + 1]; if (L.C[a + 2] > z1) z1 = L.C[a + 2];
      }
      this.box = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: (x1 - x0) / 2, h: (y1 - y0) / 2, z: z1 };
      this.turns = turns;
      const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.ropeTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, RINGS, 4, gl.RGBA, gl.FLOAT, X);
    }

    matrices(w, h) {
      const c = this.cam, F = 3.4, dist = c.half * F;
      const eye = [c.x + dist * Math.cos(c.el) * Math.sin(-c.az), c.y - dist * Math.cos(c.el) * Math.cos(c.az), dist * Math.sin(c.el)];
      const up = [Math.sin(c.az) * Math.sin(c.el), Math.cos(c.az) * Math.sin(c.el), Math.cos(c.el)];
      const asp = w / h, P = perspective(asp < 1 ? F * asp : F, asp, dist * 0.2, dist * 4);
      // Slide the picture sideways so the rope sits in the free part of the screen.
      P[8] -= c.sx; P[9] -= c.sy;
      this.eye = eye; this.V = lookAt(eye, [c.x, c.y, 0], up); this.PV = mul(P, this.V);
      return this.PV;
    }
    project(p, w, h) { const m = this.PV, x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], q = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [(x / q * 0.5 + 0.5) * w, (0.5 - y / q * 0.5) * h]; }
    // The point of the plane at height z under a screen position.
    ground(px, py, w, h, z) {
      const m = this.PV, X = px / w * 2 - 1, Y = 1 - py / h * 2, H = z || 0;
      const a = m[0] - X * m[3], b = m[4] - X * m[7], e = -(m[8] - X * m[11]) * H - (m[12] - X * m[15]);
      const c = m[1] - Y * m[3], d = m[5] - Y * m[7], f = -(m[9] - Y * m[11]) * H - (m[13] - Y * m[15]);
      const D = a * d - b * c; return [(e * d - b * f) / D, (a * f - e * c) / D];
    }

    bindTube(prog, PV, hover) {
      const gl = this.gl, u = prog.u;
      gl.useProgram(prog.p); gl.bindVertexArray(this.tubeVao);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.ropeTex); gl.uniform1i(u.uRope, 0);
      gl.uniformMatrix4fv(u.uPV, false, PV); gl.uniform1f(u.uRings, RINGS); gl.uniform1f(u.uTurns, this.turns); gl.uniform1f(u.uHover, hover);
      if (u.uLen) gl.uniform1f(u.uLen, this.line.L);
      gl.uniform1f(u.uShow, this.show === undefined ? 2 : this.show);
    }
    lights(u) {
      const gl = this.gl;
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.uniform1i(u.uShadow, 1);
      gl.uniformMatrix4fv(u.uSunPV, false, this.sunPV); gl.uniform3fv(u.uSun, this.sun); gl.uniform1f(u.uShadowTexel, 1.6 / this.S);
    }
    /* A smaller picture to draw into when the machine is slow; it is then stretched
     * over the canvas, which keeps its own size, so the browser need not rebuild it. */
    lowTarget(w, h) {
      const gl = this.gl, L = this.lowT; if (L && L.w === w && L.h === h) return L;
      if (L) { gl.deleteFramebuffer(L.f); gl.deleteFramebuffer(L.g); gl.deleteRenderbuffer(L.c); gl.deleteRenderbuffer(L.d); gl.deleteTexture(L.t); }
      const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), rb = (fmt, at) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, fmt, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); return r; };
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); const c = rb(gl.RGBA8, gl.COLOR_ATTACHMENT0), d = rb(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.LINEAR); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE);
      const g = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, g); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return (this.lowT = { w, h, f, g, c, d, t });
    }
    /* Draw one frame. o: {w,h (pixels), scale (below 1: draw it smaller), hover, fbo, rope} */
    draw(o) {
      if (this.lost) return;
      if (o.scale && o.scale < 1) {
        const gl = this.gl, L = this.lowTarget(Math.round(o.w * o.scale), Math.round(o.h * o.scale));
        this.draw(Object.assign({}, o, { w: L.w, h: L.h, scale: 1, fbo: L.f }));
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, L.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, L.g); gl.blitFramebuffer(0, 0, L.w, L.h, 0, 0, L.w, L.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, o.w, o.h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.useProgram(this.copy.p); gl.bindVertexArray(this.quad);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, L.t); gl.uniform1i(this.copy.u.uT, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); return;
      }
      const gl = this.gl, w = o.w, h = o.h, hover = o.hover || 0, B = this.box, show = o.rope !== false;
      const PV = this.matrices(o.cssW || w, o.cssH || h);
      const reach = Math.max(B.w, B.h, 6) * 1.25 + 4 + hover;
      const at = [B.x, B.y, B.z / 2], s = this.sun;
      this.sunPV = mul(ortho(reach, reach, 1, 260), lookAt([at[0] + s[0] * 130, at[1] + s[1] * 130, at[2] + s[2] * 130], at, [0, 1, 0]));
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.viewport(0, 0, this.S, this.S); gl.clear(gl.DEPTH_BUFFER_BIT);
      if (show) { this.bindTube(this.flat, this.sunPV, hover); gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0); }
      // soft contact darkness: the rope seen from above, blurred
      const span = Math.max(B.w, B.h, 6) * 1.2 + 5; this.soft = { x: B.x, y: B.y, span };
      const top = mul(ortho(span, span, 0, 200), lookAt([B.x, B.y, 100], [B.x, B.y, 0], [0, 1, 0]));
      gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.softFbo[0]); gl.viewport(0, 0, 192, 192); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      if (show) {
        this.bindTube(this.flat, top, hover); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0); gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND);
        gl.useProgram(this.blur.p); gl.bindVertexArray(this.quad); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(this.blur.u.uT, 0);
        const step = Math.max(0.6, Math.min(2.2, 26 / span)) / 192;
        for (let k = 0; k < 2; k++) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.softFbo[1 - k]); gl.bindTexture(gl.TEXTURE_2D, this.softTex[k]); gl.uniform2f(this.blur.u.uD, k ? 0 : step, k ? step : 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, o.fbo || null); gl.viewport(0, 0, w, h); gl.clearColor(0.1, 0.1, 0.09, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
      if (show) {
        const u = this.tube.u; this.bindTube(this.tube, PV, hover); this.lights(u); gl.uniform3fv(u.uEye, this.eye); gl.uniform3fv(u.uYarn, this.yarn || [0.40, 0.012, 0.075]);
        gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0);
      }
      const u = this.table.u; gl.useProgram(this.table.p); gl.bindVertexArray(this.quad); this.lights(u);
      gl.uniformMatrix4fv(u.uPV, false, PV); gl.uniform1f(u.uSize, 420); gl.uniform1f(u.uSpan, this.span); gl.uniform1f(u.uSoftSpan, span); gl.uniform2f(u.uMid, B.x, B.y); gl.uniform3fv(u.uEye, this.eye);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.woodTex); gl.uniform1i(u.uWood, 0);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.softTex[0]); gl.uniform1i(u.uSoft, 2);
      gl.disable(gl.CULL_FACE); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  // How many turns the strands make along the whole rope, for a rope this thick.
  const lay = (r) => 100 / (r * 6.6);

  /* A small picture of a rope, painted on to an ordinary canvas. */
  View.prototype.thumb = function (P, r, canvas, dye) {
    const gl = this.gl, S = canvas.width, Z = 2 * S;
    if (!this.small || this.small.Z !== Z) {
      if (this.small) { gl.deleteFramebuffer(this.small.f); gl.deleteTexture(this.small.t); gl.deleteRenderbuffer(this.small.d); }
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, Z, Z, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      const d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, Z, Z); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
      const c = document.createElement('canvas'); c.width = c.height = Z; this.small = { Z, t, f, d, c, px: new Uint8Array(Z * Z * 4) };
    }
    const cam = this.cam, show = this.show, q = this.small; this.show = undefined;
    this.setRope(P, new Float64Array(P.length).fill(r), lay(r), dye);
    this.cam = { az: 0, el: 1.45, x: this.box.x, y: this.box.y, half: Math.max(this.box.w, this.box.h) + 2.2 * r, sx: 0, sy: 0 };
    this.draw({ w: Z, h: Z, fbo: q.f });
    gl.readPixels(0, 0, Z, Z, gl.RGBA, gl.UNSIGNED_BYTE, q.px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.cam = cam; this.show = show;
    const x = q.c.getContext('2d'), im = x.createImageData(Z, Z);
    for (let y = 0; y < Z; y++) im.data.set(q.px.subarray((Z - 1 - y) * Z * 4, (Z - y) * Z * 4), y * Z * 4);
    x.putImageData(im, 0, 0);
    const g = canvas.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(q.c, 0, 0, S, S);
  };

  /* For browsers without WebGL2: the same rope, drawn flat with pen and brush. */
  class PlainView {
    constructor(canvas) { this.canvas = canvas; this.g = canvas.getContext('2d'); if (!this.g) throw new Error('no canvas'); this.cam = { az: 0, el: 1.18, x: 0, y: 0, half: 20, sx: 0, sy: 0 }; this.line = {}; this.plain = true; }
    setRope(P, radii, turns, dye) {
      const L = smoothLine(P, radii, RINGS, this.line); this.turns = turns; this.dye = [];
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z = 0;
      for (let k = 0; k < RINGS; k++) { const a = 3 * k; x0 = Math.min(x0, L.C[a]); x1 = Math.max(x1, L.C[a]); y0 = Math.min(y0, L.C[a + 1]); y1 = Math.max(y1, L.C[a + 1]); z = Math.max(z, L.C[a + 2]); this.dye.push(dye ? dye(k, L.where[k]) : null); }
      this.box = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: (x1 - x0) / 2, h: (y1 - y0) / 2, z };
    }
    draw(o) { this.paint(this.g, o.w, o.h, o.cssW || o.w, o.cssH || o.h, o.hover || 0, o.rope !== false); }
    paint(g, w, h, cw, ch, hover, on) {
      this.matrices(cw, ch); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#a8a59b'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(40,38,34,.75)'; g.lineWidth = Math.max(1, w / 500);
      for (let y = -9.5 - 19 * 6; y < 130; y += 19) { const a = this.project([-200, y, 0], w, h), b = this.project([200, y, 0], w, h); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
      if (!on) return;
      const { C, R } = this.line, n = RINGS, px = [], thick = Math.min(w, h) / 2 / this.cam.half, end = this.show === undefined ? n : Math.floor(n * this.show);
      for (let k = 0; k < n; k++) px.push(this.project([C[3 * k], C[3 * k + 1], C[3 * k + 2] + hover], w, h));
      // The rope is cut into short runs, painted from the lowest to the highest.
      const S = 8, runs = []; for (let k = 0; k < end; k += S) { const m = Math.min(S, end - k); runs.push({ k, m, z: C[3 * ((k + (m >> 1)) % n) + 2] }); } runs.sort((p, q) => p.z - q.z);
      const line = (k, m, wd, col, dx, dy) => { g.strokeStyle = col; g.lineWidth = wd; g.beginPath(); for (let i = 0; i <= m; i++) { const a = px[(k + i + n) % n]; if (i) g.lineTo(a[0] + dx, a[1] + dy); else g.moveTo(a[0] + dx, a[1] + dy); } g.stroke(); };
      const wide = (k) => 2 * R[k % n] * thick, css = (c, f) => 'rgb(' + c.map((x) => Math.round(255 * Math.pow(Math.min(1, x * f), 1 / 2.2))).join() + ')';
      g.lineCap = 'butt'; g.lineJoin = 'round';
      g.save(); g.globalAlpha = 0.3; for (const q of runs) { const z = q.z + hover; line(q.k, q.m, wide(q.k), '#1c1c1a', thick * (0.35 + 0.4 * z), thick * (0.25 + 0.3 * z)); } g.restore();
      const step = n / Math.max(1, Math.round(this.turns * 3)), lean = step * 0.55; // one mark for each strand that comes over the top
      for (const { k, m } of runs) {
        const wd = wide(k + (m >> 1)), d = this.dye[k], dyed = d && d[3] > 0.5, base = dyed ? [d[0], d[1], d[2]] : [0.62, 0.45, 0.22];
        line(k, m, wd * 1.16, 'rgb(48,38,26)', 0, 0); line(k - 2, m + 4, wd * 0.98, css(base, 0.62), 0, 0); line(k - 2, m + 4, wd * 0.66, css(base, 1.05), -wd * 0.06, -wd * 0.08);
        for (let j = Math.ceil(k / step); j * step < k + m; j++) {
          const at = (f, side) => { const i = Math.round(f + n) % n, a = px[i], b = px[(i + 2) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] - (b[1] - a[1]) / l * side * wd * 0.46, a[1] + (b[0] - a[0]) / l * side * wd * 0.46]; };
          const A = at(j * step - lean, 1), M = at(j * step, 0), B = at(j * step + lean, -1), mark = !dyed && j % 3 === 0;
          g.strokeStyle = mark ? '#a01245' : css(base, 0.28); g.lineWidth = wd * (mark ? 0.2 : 0.075); g.beginPath(); g.moveTo(...A); g.quadraticCurveTo(...M, ...B); g.stroke();
        }
      }
    }
    thumb(P, r, canvas, dye) {
      const cam = this.cam, show = this.show; this.show = undefined; this.setRope(P, new Float64Array(P.length).fill(r), lay(r), dye);
      this.cam = { az: 0, el: 1.45, x: this.box.x, y: this.box.y, half: Math.max(this.box.w, this.box.h) + 2.2 * r, sx: 0, sy: 0 };
      this.paint(canvas.getContext('2d'), canvas.width, canvas.height, canvas.width, canvas.height, 0, true); this.cam = cam; this.show = show;
    }
  }
  for (const k of ['matrices', 'project', 'ground']) PlainView.prototype[k] = View.prototype[k];

  const api = { View, PlainView, smoothLine, lay, RINGS };
  if (typeof window !== 'undefined') window.KnotView = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
