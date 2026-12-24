/* The shaders. The cloth is not a picture of threads: for every pixel the
   shader works out which threads pass there, how high each one lies and which
   is on top, from the numbers that relax.js gives. */
(function (root) {
  'use strict';

  const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`;

  const LIGHT = `
uniform vec3 uKey;        // towards the window light
uniform vec3 uKeyCol, uSkyCol, uGroundCol;
uniform vec4 uFib;        // sheen, softness, ply strength, slub
uniform vec4 uFib2;       // twist pitch, fibre streaks, hair, shine sharpness

/* Fibres scatter light round themselves, so cloth shines across the thread
   and not like paint. T is the way the fibres run. */
vec3 fibreLight(vec3 alb, vec3 N, vec3 T, vec3 L, vec3 V, float ao, float sh){
  float nl = dot(N, L);
  float wrap = uFib.y;
  float dif = max((nl + wrap) / (1.0 + wrap), 0.0);
  float tl = dot(T, L);
  float around = sqrt(max(1.0 - tl * tl, 0.0));
  dif *= mix(1.0, around, 0.35);
  vec3 H = normalize(L + V);
  float th = dot(T, H);
  float s1 = pow(sqrt(max(1.0 - th * th, 0.0)), uFib2.w);
  float nh = max(dot(N, H), 0.0);
  float spec = s1 * (0.35 + 0.65 * nh * nh * nh) * smoothstep(-0.05, 0.4, nl);
  vec3 sky = mix(uGroundCol, uSkyCol, N.z * 0.35 + 0.65);
  vec3 c = alb * (uKeyCol * dif * sh + sky * ao);
  vec3 tint = mix(vec3(1.0), alb / max(max(alb.r, max(alb.g, alb.b)), 0.05), 0.55);
  c += uKeyCol * tint * spec * uFib.x * sh * ao;
  // light caught by loose fibres seen edge on
  float rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);
  c += alb * rim * 0.25 * uFib2.z * (uSkyCol + uKeyCol * sh * 0.4);
  return c;
}
`;

  /* P is a place on the cloth in warp-thread widths; rows go up. */
  const CLOTH = `
uniform sampler2D uWarp, uWeft, uField, uPX, uPY, uLX, uLY, uCW, uCF, uNoise, uMark;
uniform vec2 uTile;       // size of one structure repeat
uniform ivec2 uS;         // threads in it
uniform ivec2 uN;         // threads in one colour repeat
uniform ivec2 uWrap;      // does it repeat across, along
uniform vec2 uEven;       // equal spacing, or 0 to look it up
uniform float uSide;      // 1 face, -1 back
uniform float uMarkOn;
uniform float uWob;

/* A smooth curve through two heights with a known slope at each. */
vec2 bend(vec4 a, vec4 b, float t, float g){
  float t2 = t * t, t3 = t2 * t;
  float z = (2.0 * t3 - 3.0 * t2 + 1.0) * a.y + (t3 - 2.0 * t2 + t) * g * a.w + (3.0 * t2 - 2.0 * t3) * b.y + (t3 - t2) * g * b.w;
  float d = ((6.0 * t2 - 6.0 * t) * (a.y - b.y)) / g + (3.0 * t2 - 4.0 * t + 1.0) * a.w + (3.0 * t2 - 2.0 * t) * b.w;
  return vec2(z, d);
}
int iw(int i, int n){ return ((i % n) + n) % n; }
float h11(float p){ p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }

int findI(sampler2D lut, sampler2D P, float q, float tile, float even, int n){
  if(even > 0.0) return clamp(int(floor(q / even)), 0, n - 1);
  int i = int(texelFetch(lut, ivec2(clamp(int(q / tile * 1024.0), 0, 1023), 0), 0).r);
  for(int k = 0; k < 3; k++){ vec4 c = texelFetch(P, ivec2(i, 0), 0); if(q > c.x + c.w * 0.5 && i < n - 1) i++; else break; }
  return i;
}
vec4 px(int i){ int k = iw(i, uS.x); vec4 c = texelFetch(uPX, ivec2(k, 0), 0); c.x += float((i - k) / uS.x) * uTile.x; return c; }
vec4 py(int i){ int k = iw(i, uS.y); vec4 c = texelFetch(uPY, ivec2(k, 0), 0); c.x += float((i - k) / uS.y) * uTile.y; return c; }
vec4 fieldAt(vec2 q){ return texture(uField, q / uTile); }

struct Hit {
  float h;        // height of the top surface, or -9 where there is a hole
  float kind;     // 1 warp, 0 weft
  int id;         // which thread, counted over the whole cloth
  ivec2 cell;     // the crossing we are in
  float u;        // across the thread, -1..1
  float along;    // along it
  vec2 slope;     // of the surface
  float ao;
};

/* uSlub makes thread thickness wander a little along its length. */
float slub(float along, float r){ return 1.0 + uFib.w * (sin(along * 0.31 + r * 43.0) * 0.6 + sin(along * 0.83 + r * 91.0) * 0.4); }

Hit hitAt(vec2 P, bool full){
  Hit o; o.h = -9.0; o.kind = 0.0; o.id = 0; o.u = 0.0; o.along = 0.0; o.slope = vec2(0.0); o.ao = 1.0; o.cell = ivec2(0);
  vec2 q = P + (texture(uNoise, P * 0.085).rg - 0.5) * uWob;
  P = q;
  vec4 f = fieldAt(q); q = P - f.xy; f = fieldAt(q); q = P - f.xy;
  vec2 ti = floor(q / uTile); vec2 r = q - ti * uTile;
  if((uWrap.x == 0 && ti.x != 0.0) || (uWrap.y == 0 && ti.y != 0.0)) return o;
  int ex = findI(uLX, uPX, r.x, uTile.x, uEven.x, uS.x), py0 = findI(uLY, uPY, r.y, uTile.y, uEven.y, uS.y);
  vec4 X[4]; vec4 Y[4];
  int e0 = ex - 1, p0 = py0 - 1;
  for(int k = 0; k < 3; k++){ X[k] = px(e0 + k); Y[k] = py(p0 + k); }
  int ea = r.x < X[1].x ? 0 : 1, pa = r.y < Y[1].x ? 0 : 1;
  float gx = X[ea + 1].x - X[ea].x, gy = Y[pa + 1].x - Y[pa].x;
  float tx = clamp((r.x - X[ea].x) / gx, 0.0, 1.0), ty = clamp((r.y - Y[pa].x) / gy, 0.0, 1.0);
  float sx = tx * tx * (3.0 - 2.0 * tx), sy = ty * ty * (3.0 - 2.0 * ty);
  float dsx = 6.0 * tx * (1.0 - tx) / gx, dsy = 6.0 * ty * (1.0 - ty) / gy;
  ivec2 T0 = ivec2(int(ti.x) * uS.x, int(ti.y) * uS.y);
  o.cell = T0 + ivec2(ex, py0);
  float H[6]; float U[6]; float Zc[6];
  int pr0 = p0 + pa, pr1 = pr0 + 1, er0 = e0 + ea, er1 = er0 + 1;
  if(uWrap.y == 0){ pr0 = clamp(pr0, 0, uS.y - 1); pr1 = clamp(pr1, 0, uS.y - 1); }
  if(uWrap.x == 0){ er0 = clamp(er0, 0, uS.x - 1); er1 = clamp(er1, 0, uS.x - 1); }
  int best = -1; float top = -9.0;
  for(int k = 0; k < 3; k++){
    int e = e0 + k; H[k] = -9.0; U[k] = 9.0; Zc[k] = -9.0;
    if(uWrap.x == 0 && (e < 0 || e >= uS.x)) continue;
    int c = iw(e, uS.x);
    vec4 a = texelFetch(uWarp, ivec2(c, iw(pr0, uS.y)), 0), b = texelFetch(uWarp, ivec2(c, iw(pr1, uS.y)), 0), m = mix(a, b, sy);
    float hw = X[k].y * (m.z - 0.2 * sy * (1.0 - sy) * 4.0 * min(abs(b.y - a.y) * 1.7, 1.0)) * slub(P.y, h11(float(T0.x + e) + 0.5));
    float u = (r.x - X[k].x - m.x) / hw; vec2 zz = bend(a, b, ty, gy) * uSide; U[k] = u; Zc[k] = zz.x;
    if(abs(u) < 1.0){
      float cr = sqrt(1.0 - u * u), h = zz.x + X[k].z * cr; H[k] = h;
      if(h > top){ top = h; best = k; o.kind = 1.0; o.id = T0.x + e; o.u = u; o.along = P.y;
        if(full){ float dz = zz.y; float dhx = -X[k].z * u / (hw * max(cr, 0.22)); o.slope = vec2(dhx, dz - dhx * (b.x - a.x) * dsy); } }
    }
  }
  for(int k = 0; k < 3; k++){
    int p = p0 + k; int n = k + 3; H[n] = -9.0; U[n] = 9.0; Zc[n] = -9.0;
    if(uWrap.y == 0 && (p < 0 || p >= uS.y)) continue;
    int c = iw(p, uS.y);
    vec4 a = texelFetch(uWeft, ivec2(iw(er0, uS.x), c), 0), b = texelFetch(uWeft, ivec2(iw(er1, uS.x), c), 0), m = mix(a, b, sx);
    float hw = Y[k].y * (m.z - 0.2 * sx * (1.0 - sx) * 4.0 * min(abs(b.y - a.y) * 1.7, 1.0)) * slub(P.x, h11(float(T0.y + p) + 77.5));
    float u = (r.y - Y[k].x - m.x) / hw; vec2 zz = bend(a, b, tx, gx) * uSide; U[n] = u; Zc[n] = zz.x;
    if(abs(u) < 1.0){
      float cr = sqrt(1.0 - u * u), h = zz.x + Y[k].z * cr; H[n] = h;
      if(h > top){ top = h; best = n; o.kind = 0.0; o.id = T0.y + p; o.u = u; o.along = P.x;
        if(full){ float dz = zz.y; float dhy = -Y[k].z * u / (hw * max(cr, 0.22)); o.slope = vec2(dz - dhy * (b.x - a.x) * dsx, dhy); } }
    }
  }
  o.h = top;
  if(full && best >= 0){
    // how closed in this spot is by threads that lie higher
    float occ = 0.0;
    for(int k = 0; k < 6; k++){
      if(k == best || Zc[k] < -8.0) continue;
      float rise = Zc[k] + (k < 3 ? X[k].z : Y[k - 3].z) * 0.6 - top; if(rise <= 0.0) continue;
      float hw = k < 3 ? X[k].y : Y[k - 3].y;
      float d = (abs(U[k]) - 1.0) * hw;
      occ += min(rise * 2.4, 1.0) * exp(-max(d, 0.0) * 6.5);
    }
    // and by its own neighbour, side by side
    float edge = abs(o.u);
    occ += 0.34 * smoothstep(0.62, 1.0, edge);
    o.ao = 1.0 / (1.0 + 1.35 * occ);
  }
  return o;
}

vec3 colourOf(Hit s){
  vec3 c = s.kind > 0.5 ? texelFetch(uCW, ivec2(iw(s.id, uN.x), 0), 0).rgb : texelFetch(uCF, ivec2(iw(s.id, uN.y), 0), 0).rgb;
  float r = h11(float(s.id) + (s.kind > 0.5 ? 0.0 : 311.0));
  return c * (0.94 + 0.12 * r);
}

/* Yarn detail: two plies twisted together, fibres running along the twist. */
void yarn(Hit s, float cellPx, inout vec3 alb, inout vec2 slope, out vec3 T){
  float r = h11(float(s.id) * 1.7 + s.kind * 19.0);
  float phi = asin(clamp(s.u * uSide, -0.999, 0.999)) / 3.14159;  // -0.5..0.5 round the front; seen from behind, across is reversed
  float pitch = uFib2.x;
  float turn = s.along / pitch * (0.93 + 0.14 * r) + 0.12 * sin(s.along * 0.7 + r * 40.0) + r * 7.0;
  float th = (turn * 2.0 + phi) * 3.14159;
  vec2 al = s.kind > 0.5 ? vec2(0.0, 1.0) : vec2(1.0, 0.0), ac = s.kind > 0.5 ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  // two plies: the surface dips where they meet
  float fade = smoothstep(6.0, 16.0, cellPx);
  float sn = sin(th), ply = abs(sn), g = 1.0 - smoothstep(0.0, 0.5, ply);
  alb *= 1.0 - uFib.z * 0.5 * g * g * fade;
  float dg = cos(th) * sign(sn) * (1.0 - smoothstep(0.15, 0.95, ply)) * uFib.z * fade;
  slope -= (al * (2.0 / pitch) + ac * (0.9 * uSide)) * dg * 0.62;
  // fibres follow the twist
  float c = turn + phi * 0.5;
  vec2 f1 = vec2(c * 0.31 + r * 3.1, s.along * 0.045 + r * 5.3);
  float n1 = texture(uNoise, f1).b - 0.5, n2 = texture(uNoise, f1 * vec2(2.9, 1.9) + 0.37).b - 0.5, n3 = texture(uNoise, f1 * vec2(7.3, 3.7) + 0.71).b - 0.5;
  float st = n1 * 0.9 + n2 * 1.2 + n3 * 1.2 * smoothstep(30.0, 90.0, cellPx);
  alb = max(alb * (1.0 + st * uFib2.y * 1.5) + st * uFib2.y * 0.035, alb * 0.2);
  slope += ac * st * uFib2.y * 1.6;
  float lo = texture(uNoise, vec2(s.along * 0.021 + r * 3.7, r * 9.1)).g - 0.5;
  alb *= 1.0 + lo * 0.2;
  T = normalize(vec3(al + ac * (1.57 / pitch * uSide + st * uFib2.y * 0.9), dot(slope, al) + n2 * uFib2.y * 0.7));
}

/* Loose fibres standing off the surface. */
vec2 hairs(vec2 P){ vec4 a = texture(uNoise, P * 0.071 + 0.13), b = texture(uNoise, P.yx * 0.057 + 0.61); return vec2(max(a.a, b.a), a.r - 0.5); }

float markAt(ivec2 cell, float kind){
  float m = texelFetch(uMark, ivec2(iw(cell.x, uN.x), iw(cell.y, uN.y)), 0).r * 255.0;
  if(m < 0.5) return 0.0; if(m < 1.5) return 1.0; if(m < 2.5) return kind; return 1.0 - kind;
}
vec3 markTint(vec3 c, float m){
  float l = dot(c, vec3(0.3, 0.6, 0.1));
  vec3 off = mix(vec3(l), c, 0.35) * 0.30, on = mix(c * 1.25, vec3(1.0, 0.72, 0.16) * (0.25 + l * 1.25), 0.62);
  return mix(c, mix(off, on, m), uMarkOn);
}
`;

  /* Near and far together. Far away the threads are smaller than a pixel, so an
     averaged picture made from the same code takes over. */
  const SHADE = `
uniform sampler2D uFarA, uFarB, uBackA, uBackB;
uniform vec2 uFarTile;
uniform float uSteps;
uniform float uJit;
uniform float uRelief, uNap;

vec4 cloth(vec2 P, vec3 L, vec3 V, float sun, vec2 dx, vec2 dy, vec2 frag){
  float foot = max(length(dx), length(dy));         // thread widths in a pixel
  float cellPx = 1.0 / foot;
  float far = uNap * (1.0 - smoothstep(3.2, 6.0, cellPx * min(uTile.x / float(uS.x), uTile.y / float(uS.y)) ));   // uNap is 0 when there is no averaged picture
  vec4 near4 = vec4(0.0), far4 = vec4(0.0);
  vec2 fuv = P / uFarTile;
  if(far > 0.001){
    vec4 a, b; vec2 gx = dx / uFarTile, gy = dy / uFarTile;
    if(uSide > 0.0){ a = textureGrad(uFarA, fuv, gx, gy); b = textureGrad(uFarB, fuv, gx, gy); }
    else { a = textureGrad(uBackA, fuv, gx, gy); b = textureGrad(uBackB, fuv, gx, gy); }
    vec2 nxy = (b.xy - 0.5) * 2.0;
    vec3 N = normalize(vec3(nxy * 0.8, 1.0));
    vec3 Tw = normalize(vec3(0.12, 1.0, 0.0)), Tf = normalize(vec3(1.0, 0.12, 0.0));
    float open = b.a; vec3 alb = a.rgb / max(open, 0.05);
    vec3 c = mix(fibreLight(alb, N, Tf, L, V, 1.0, sun), fibreLight(alb, N, Tw, L, V, 1.0, sun), clamp(a.a / max(open, 0.05), 0.0, 1.0));
    c *= 0.93;
    if(uMarkOn > 0.0){ Hit s = hitAt(P, false); c = markTint(c, markAt(s.cell, s.kind)); }
    far4 = vec4(c, open);
  }
  if(far < 0.999){
    vec2 Q = P;
    if(uRelief > 0.0 && cellPx > 10.0){              // lean the threads as the eye moves off centre
      vec2 lean = V.xy / max(V.z, 0.3); float h = 0.0;
      for(int i = 0; i < 2; i++){ h = max(hitAt(P + lean * h, false).h, -0.5); }
      Q = P + lean * h * uRelief;
    }
    Hit s = hitAt(Q, true);
    if(s.h > -8.0){
      vec3 alb = colourOf(s), T; vec2 slope = s.slope;
      vec4 f0 = fieldAt(Q); float e = 0.75;
      vec2 big = vec2(fieldAt(Q + vec2(e, 0.0)).z - fieldAt(Q - vec2(e, 0.0)).z, fieldAt(Q + vec2(0.0, e)).z - fieldAt(Q - vec2(0.0, e)).z) / (2.0 * e) * uSide;
      yarn(s, cellPx, alb, slope, T);
      slope += big * 0.8;
      vec3 N = normalize(vec3(-slope, 1.0));
      T = normalize(T - N * dot(T, N));
      float pit = clamp(1.0 + 0.75 * f0.w * uSide, 0.35, 1.2);
      float sh = 1.0;
      if(uSteps > 0.0 && L.z > 0.05){
        vec2 dir = L.xy / max(length(L.xy), 1e-3); float rise = L.z / max(length(L.xy), 1e-3);
        float occ = 0.0;
        for(float i = 0.0; i < uSteps; i++){
          float d = (i + 0.15 + 0.85 * fract(uJit + fract(52.9829 * fract(dot(frag, vec2(0.06711, 0.00584)))))) / uSteps; d = d * d * 1.7 + 0.06;
          float hh = hitAt(Q + dir * d, false).h;
          occ = max(occ, smoothstep(0.02, 0.16, hh - (s.h + rise * d)));
        }
        sh = 1.0 - 0.86 * occ;
      }
      vec3 c = fibreLight(alb, N, T, L, V, s.ao * pit, sun * sh * mix(1.0, s.ao, 0.5));
      if(uFib2.z > 0.0){
        vec2 hr = hairs(Q); float k = hr.x * uFib2.z * smoothstep(5.0, 24.0, cellPx);
        c = mix(c, alb * 1.25 * (uSkyCol + uKeyCol * (0.75 * sun)) + 0.015, k * 0.62);
        c *= 1.0 + hr.y * 0.12 * uFib2.z;
        // a nap of loose fibres carries a little of each colour across its neighbours
        float lod = log2(max(float(textureSize(uFarA, 0).x) / uFarTile.x * 2.2, 1.0));
        vec4 nap = textureLod(uFarA, fuv, lod);
        c = mix(c, nap.rgb / max(textureLod(uFarB, fuv, lod).a, 0.1) * (uSkyCol + uKeyCol * 0.62 * sun), 0.16 * uFib2.z * uNap * (1.0 - smoothstep(16.0, 46.0, cellPx)));
      }
      if(uMarkOn > 0.0) c = markTint(c, markAt(s.cell, s.kind));
      near4 = vec4(c, 1.0);
    }
  }
  // both colours already carry their share of holes
  vec3 cn = near4.rgb * near4.a, cf = far4.rgb * far4.a;
  return vec4(mix(cn, cf, far), mix(near4.a, far4.a, far));
}
`;

  const QUAD_VS = HEAD + `
in vec2 aPos; out vec2 vUV;
void main(){ vUV = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

  /* Makes the averaged picture: colour with its shading, and the way threads lean. */
  const BAKE_FS = HEAD + LIGHT + CLOTH + `
in vec2 vUV; uniform vec2 uFarTile; uniform float uCellPx;
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
void main(){
  vec2 P = vUV * uFarTile; Hit s = hitAt(P, true);
  if(s.h < -8.0){ o0 = vec4(0.0); o1 = vec4(0.5, 0.5, 0.0, 0.0); return; }
  vec3 alb = colourOf(s), T; vec2 slope = s.slope; yarn(s, uCellPx, alb, slope, T);
  vec4 f0 = fieldAt(P); float e = 0.75;
  vec2 big = vec2(fieldAt(P + vec2(e, 0.0)).z - fieldAt(P - vec2(e, 0.0)).z, fieldAt(P + vec2(0.0, e)).z - fieldAt(P - vec2(0.0, e)).z) / (2.0 * e) * uSide;
  vec3 N = normalize(vec3(-(slope * 0.55 + big * 0.8), 1.0));
  float pit = clamp(1.0 + 0.75 * f0.w * uSide, 0.35, 1.2);
  o0 = vec4(clamp(alb * s.ao * pit, 0.0, 1.0), s.kind); o1 = vec4(N.xy * 0.5 + 0.5, s.ao, 1.0);
}`;

  /* Cloth lying flat, seen from straight above. */
  const FLAT_FS = HEAD + LIGHT + CLOTH + SHADE + `
in vec2 vUV; out vec4 o; uniform vec2 uCentre, uHalf; uniform float uWave; uniform vec3 uBehind; uniform vec4 uClip;
void main(){
  vec2 P = uCentre + (vUV * 2.0 - 1.0) * uHalf;
  if(P.x < uClip.x || P.y < uClip.y || P.x > uClip.z || P.y > uClip.w){ o = vec4(uBehind, 1.0); return; }
  vec2 dx = dFdx(P), dy = dFdy(P);
  vec3 L = uKey, V = vec3(0.0, 0.0, 1.0);
  float sun = 1.0;
  if(uWave > 0.0){ // it never lies quite flat
    vec2 w = P * 0.021; vec2 g = vec2(cos(w.x * 1.3 + sin(w.y * 1.1) * 1.4), cos(w.y * 0.9 + 1.7 + sin(w.x * 0.8) * 1.2));
    vec3 n = normalize(vec3(-g * uWave, 1.0)); vec3 t = normalize(vec3(1.0, 0.0, g.x * uWave)), b = cross(n, t);
    L = vec3(dot(L, t), dot(L, b), dot(L, n));
  }
  vec4 c = cloth(P, L, V, sun, dx, dy, gl_FragCoord.xy);
  o = vec4(c.rgb + uBehind * (1.0 - c.a), 1.0);
}`;

  const SHOW_FS = HEAD + `
in vec2 vUV; out vec4 o; uniform sampler2D uTex; uniform float uExposure, uVignette, uScale; uniform vec4 uRect;
vec3 tone(vec3 c){ vec3 a = vec3(0.72); return mix(c, a + (1.0 - a) * tanh((c - a) / (1.0 - a)), step(a, c)); }
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec3 c = texture(uTex, vUV).rgb * uScale * uExposure;
  vec2 d = (vUV - uRect.xy) / uRect.zw; c *= 1.0 - uVignette * smoothstep(0.5, 1.5, length(d));
  c = tone(c); c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  o = vec4(c + (h(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;

  const api = { HEAD, LIGHT, CLOTH, SHADE, QUAD_VS, BAKE_FS, FLAT_FS, SHOW_FS };
  root.Shaders = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
