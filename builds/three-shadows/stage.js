// Draws the little stage: a floor, two walls, a wooden solid and three lights.
// The shadows are cast: each light renders the solid from its own side into a
// depth map, and every spot on a wall asks that map whether the solid is in the way.
// World units are cells. x right, y up, z toward the reader, solid at the origin.
(function (root) {
  'use strict';

  const COMMON = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler3D;
precision highp sampler2DArray;
precision highp sampler2DArrayShadow;
`;

  // Which way each light looks: xy is the picture plane, z grows away from the light.
  const LIGHTSPACE = `
vec3 toLight(int i, vec3 p) {
  if (i == 0) return vec3(p.x, p.y, -p.z);
  if (i == 1) return vec3(-p.z, p.y, -p.x);
  return vec3(p.x, -p.z, -p.y);
}`;

  const NOISE = `
float hash(ivec3 p) {
  uvec3 q = uvec3(p) * uvec3(1597334673u, 3812015801u, 2798796415u);
  uint n = (q.x ^ q.y ^ q.z) * 1597334673u;
  n ^= n >> 15; n *= 2246822519u;
  return float(n >> 8) * (1.0 / 16777216.0);
}
float noise(vec3 p) {
  vec3 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
  ivec3 b = ivec3(i);
  return mix(mix(mix(hash(b), hash(b + ivec3(1,0,0)), f.x), mix(hash(b + ivec3(0,1,0)), hash(b + ivec3(1,1,0)), f.x), f.y),
             mix(mix(hash(b + ivec3(0,0,1)), hash(b + ivec3(1,0,1)), f.x), mix(hash(b + ivec3(0,1,1)), hash(b + ivec3(1,1,1)), f.x), f.y), f.z);
}`;

  const LIGHTING = `
uniform sampler2DArrayShadow uShadow;
uniform sampler2DArray uDepth;
uniform sampler3D uAir;       // how crowded each place is: r close, g near, b wide
uniform vec3 uAirSize;        // cells across, with the margin
uniform mat3 uTurn;           // block to world
uniform vec2 uReach;          // half width and half depth of the light maps
uniform float uSoft;          // how fast a shadow edge softens with distance
uniform vec3 uEye;
uniform vec3 uGlow[3];        // the three lights
uniform vec3 uBeam[3];        // the same lights as the plaster shows them
uniform float uTaps;
${LIGHTSPACE}
float dither() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }
vec2 disk(int i, float n, float turn) {
  float r = sqrt((float(i) + 0.5) / n), a = float(i) * 2.39996323 + turn;
  return r * vec2(cos(a), sin(a));
}
float shade(int i, vec3 p) {
  vec3 q = toLight(i, p);
  vec2 uv = q.xy / uReach.x * 0.5 + 0.5;
  if (any(lessThan(uv, vec2(0.002))) || any(greaterThan(uv, vec2(0.998)))) return 1.0;
  float z = min(q.z / uReach.y * 0.5 + 0.5, 0.99999);
  float turn = dither() * 6.2831853;
  float layer = float(i), unit = 0.5 / uReach.x;
  float sum = 0.0, hits = 0.0;
  for (int k = 0; k < 10; k++) {
    float d = texture(uDepth, vec3(uv + disk(k, 10.0, turn) * 0.42 * unit, layer)).r;
    if (d < z - 0.0004) { sum += d; hits += 1.0; }
  }
  if (hits < 0.5) return 1.0;
  float gap = (z - sum / hits) * 2.0 * uReach.y;
  float blur = clamp(gap * uSoft, 0.03, 0.42) * unit;
  float lit = 0.0; int n = int(uTaps);
  for (int k = 0; k < n; k++) lit += texture(uShadow, vec4(uv + disk(k, uTaps, turn) * blur, layer, z));
  return lit / uTaps;
}
float openness(vec3 p, vec3 n) {
  vec3 a = (p + n * 0.55) * uTurn, b = (p + n * 1.25) * uTurn, c = (p + n * 2.6) * uTurn;
  float x = texture(uAir, a / uAirSize + 0.5).r, y = texture(uAir, b / uAirSize + 0.5).g, w = texture(uAir, c / uAirSize + 0.5).b;
  return clamp(1.0 - 0.55 * x - 0.45 * y - 0.5 * w, 0.0, 1.0);
}
vec3 sky(vec3 n) {
  // Daylight from a big window to the right and front, and what bounces off the table.
  float w = dot(n, normalize(vec3(0.62, 0.55, 0.58))) * 0.5 + 0.5;
  return mix(vec3(0.075, 0.105, 0.115), vec3(0.235, 0.262, 0.275), w * w);
}
vec3 finish(vec3 c) {
  c = c * (1.0 + c * 0.10) / (1.0 + c * 0.22);
  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  return c + (dither() - 0.5) / 200.0;
}`;

  const WOOD = `
// One log. Grain runs along x. Rings are circles around a heart line that lies
// outside the block, so a face across the grain shows arcs and a face along it
// shows long lines. p stays with the wood, so a cut reveals what was inside.
vec3 wood(vec3 p, vec3 n, float tone) {
  float px = max(max(length(fwidth(p)), 0.0001), 0.0);
  float fine = clamp(1.4 - px * 14.0, 0.0, 1.0), mid = clamp(1.5 - px * 6.0, 0.0, 1.0);
  float drift = noise(p * vec3(0.11, 0.2, 0.2) + 3.1) * 2.1 + noise(p * vec3(0.3, 0.55, 0.55) + 17.0) * 0.5;
  vec2 heart = p.yz + vec2(13.0 + p.x * 0.07, 9.5 - p.x * 0.045);
  float r = length(heart) + drift;
  float ring = r * 1.18, t = fract(ring), year = hash(ivec3(int(floor(ring)), 5, 9));
  float late = smoothstep(0.25, 0.92, t) * (1.0 - smoothstep(0.93, 1.0, t)) * (0.45 + 0.55 * year);
  float across = smoothstep(0.55, 0.95, abs(n.x));
  float strand = noise(vec3(p.x * 0.9, p.yz * 7.5)) - 0.5;
  float hair = (noise(vec3(p.x * 2.2, p.yz * 19.0) + 41.0) - 0.5) * fine;
  float fleck = smoothstep(0.70, 0.86, noise(vec3(p.x * 1.7, p.yz * 8.5) + 71.0)) * mid;
  float along = late * 0.55 + strand * 0.34 + hair * 0.30 + fleck * 0.16;
  float bearing = atan(heart.y, heart.x);
  float ray = (noise(vec3(bearing * 95.0, r * 0.55, 2.0)) - 0.5) * mid;
  float pore = (noise(vec3(p.yz * 15.0, 8.0)) - 0.5) * fine;
  float end = 0.16 + late * 0.85 + ray * 0.42 + pore * 0.34;
  float k = clamp(mix(along, end, across) + tone, 0.0, 1.4);
  vec3 pale = vec3(0.735, 0.480, 0.262), deep = vec3(0.392, 0.180, 0.068);
  vec3 c = mix(pale, deep, k * 0.8);
  c *= mix(1.0, 0.86, across);
  c *= 0.965 + 0.07 * noise(p * vec3(0.4, 1.3, 1.3) + 90.0);
  return c;
}`;

  const LIT = `
vec3 lit(vec3 base, vec3 p, vec3 n, vec3 flatN, float sheen, float air) {
  vec3 sum = (sky(n) * vec3(1.18, 1.04, 0.88) + vec3(0.050, 0.042, 0.032)) * air;
  vec3 v = normalize(uEye - p);
  for (int i = 0; i < 3; i++) {
    vec3 l = i == 0 ? vec3(0, 0, 1) : i == 1 ? vec3(1, 0, 0) : vec3(0, 1, 0);
    float d = dot(n, l), f = dot(flatN, l);
    if (d <= 0.0 || f <= 0.001) continue;
    float s = shade(i, p + flatN * 0.045);
    if (s <= 0.0) continue;
    sum += uGlow[i] * d * s * mix(0.8, 1.0, air);
    vec3 h = normalize(l + v);
    sum += uGlow[i] * s * sheen * pow(max(dot(n, h), 0.0), 38.0) / max(base, vec3(0.12));
  }
  // Light the wood hands back to itself in its hollows.
  sum += vec3(0.120, 0.070, 0.032) * (1.0 - air) + vec3(0.050, 0.034, 0.018) * air;
  return base * sum;
}`;

  const solidVS = COMMON + `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
layout(location=2) in vec2 aUV;
layout(location=3) in vec4 aEdge;
uniform mat4 uView; uniform mat3 uPose; uniform vec3 uShift, uPivot;
out vec3 vWorld, vWood, vNor; out vec2 vUV; flat out vec4 vEdge; flat out vec3 vU, vV;
void main() {
  vec3 u = abs(aNor.x) > 0.5 ? vec3(0,1,0) : abs(aNor.y) > 0.5 ? vec3(0,0,1) : vec3(1,0,0);
  vec3 v = abs(aNor.x) > 0.5 ? vec3(0,0,1) : abs(aNor.y) > 0.5 ? vec3(1,0,0) : vec3(0,1,0);
  vWood = aPos; vUV = aUV; vEdge = aEdge; vNor = uPose * aNor; vU = uPose * u; vV = uPose * v;
  vWorld = uPose * (aPos - uPivot) + uPivot + uShift;
  gl_Position = uView * vec4(vWorld, 1.0);
}`;

  const solidFS = COMMON + LIGHTING + NOISE + WOOD + LIT + `
in vec3 vWorld, vWood, vNor; in vec2 vUV; flat in vec4 vEdge; flat in vec3 vU, vV;
uniform float uFade, uLoose, uHalf, uPencil;
uniform sampler2D uMark[3];
uniform mat3 uUnpose;
out vec4 color;
float soft(float d) { return 1.0 - smoothstep(0.0, 0.10, d); }
int wantAny(int k, ivec2 c, int n) {
  if (k == 0) return (c.x < 0 || c.y < 0 || c.x >= n || c.y >= n) ? 0 : int(texelFetch(uMark[0], c, 0).r > 0.5);
  if (k == 1) return (c.x < 0 || c.y < 0 || c.x >= n || c.y >= n) ? 0 : int(texelFetch(uMark[1], c, 0).r > 0.5);
  return (c.x < 0 || c.y < 0 || c.x >= n || c.y >= n) ? 0 : int(texelFetch(uMark[2], c, 0).r > 0.5);
}
void main() {
  vec3 flatN = normalize(vNor), n = flatN;
  vec4 d = vec4(vUV.x, 1.0 - vUV.x, vUV.y, 1.0 - vUV.y);
  vec4 s = vec4(soft(d.x), soft(d.y), soft(d.z), soft(d.w));
  vec4 out1 = s * max(vEdge, 0.0), in1 = max(-vEdge, 0.0);
  n = normalize(n + (vU * (out1.y - out1.x) + vV * (out1.w - out1.z)) * 0.75);
  vec3 woodN = normalize(uUnpose * flatN);
  vec3 base = wood(vWood, woodN, 0.0);
  float rub = max(max(out1.x, out1.y), max(out1.z, out1.w));
  base = mix(base, base * vec3(1.16, 1.14, 1.10), rub * 0.7);
  float crease = 1.0;
  vec4 cd = 1.0 - smoothstep(vec4(0.0), vec4(0.22), d);
  crease -= 0.30 * max(max(cd.x * in1.x, cd.y * in1.y), max(cd.z * in1.z, cd.w * in1.w));
  // The letters, pencilled on the faces the lights will cut.
  if (uPencil > 0.0) {
    int N = int(uHalf * 2.0 + 0.5);
    for (int k = 0; k < 3; k++) {
      vec3 q = k == 0 ? vec3(vWood.x, -vWood.y, vWood.z) : k == 1 ? vec3(-vWood.z, -vWood.y, vWood.x) : vec3(vWood.x, vWood.z, vWood.y);
      float facing = k == 0 ? woodN.z : k == 1 ? woodN.x : woodN.y;
      if (facing < 0.9 || q.z < uHalf - 0.01) continue;
      vec2 g = q.xy + uHalf; ivec2 c = ivec2(floor(g)); vec2 f = fract(g);
      int here = wantAny(k, c, N);
      float w = 0.055, aa = max(fwidth(g.x) + fwidth(g.y), 0.001) * 0.6, line = 0.0;
      if (wantAny(k, c - ivec2(1,0), N) != here) line = max(line, 1.0 - smoothstep(w - aa, w + aa, f.x));
      if (wantAny(k, c + ivec2(1,0), N) != here) line = max(line, 1.0 - smoothstep(w - aa, w + aa, 1.0 - f.x));
      if (wantAny(k, c - ivec2(0,1), N) != here) line = max(line, 1.0 - smoothstep(w - aa, w + aa, f.y));
      if (wantAny(k, c + ivec2(0,1), N) != here) line = max(line, 1.0 - smoothstep(w - aa, w + aa, 1.0 - f.y));
      float smudge = 0.75 + 0.25 * noise(vec3(g * 9.0, 1.0));
      base = mix(base, vec3(0.055, 0.060, 0.070), line * 0.85 * smudge * uPencil);
      if (here == 0) base *= mix(1.0, 0.80, uPencil);
    }
  }
  float air = uLoose > 0.5 ? 0.85 : openness(vWorld, flatN);
  vec3 c = finish(lit(base, vWorld, n, flatN, 0.05, air * crease));
  color = vec4(c, 1.0) * uFade;
}`;

  const cubeVS = COMMON + `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
layout(location=4) in vec4 iAt;    // middle, size
layout(location=5) in vec4 iKind;  // seed, mark, press, unused
uniform mat4 uView;
out vec3 vWorld, vNor, vWood, vWoodN; flat out vec4 vKind;
void main() {
  float s = iKind.x; vec3 p = aPos, n = aNor;
  int way = int(floor(s * 3.0)) % 3;
  if (way == 1) { p = p.yzx; n = n.yzx; } else if (way == 2) { p = p.zxy; n = n.zxy; }
  vWood = p * 1.9 + vec3(fract(s * 17.31), fract(s * 71.7), fract(s * 131.3)) * vec3(60.0, 14.0, 14.0) - vec3(0.0, 7.0, 7.0);
  vWoodN = n; vKind = iKind; vNor = aNor;
  vWorld = aPos * iAt.w * vec3(1.0 + iKind.z * 0.10, 1.0 - iKind.z * 0.16, 1.0 + iKind.z * 0.10) + iAt.xyz - vec3(0.0, iKind.z * 0.08, 0.0);
  gl_Position = uView * vec4(vWorld, 1.0);
}`;

  const cubeFS = COMMON + LIGHTING + NOISE + WOOD + LIT + `
in vec3 vWorld, vNor, vWood, vWoodN; flat in vec4 vKind;
uniform float uGhost;
out vec4 color;
void main() {
  vec3 n = normalize(vNor), a = abs(n), flatN = a.x > a.y && a.x > a.z ? vec3(sign(n.x),0,0) : a.y > a.z ? vec3(0,sign(n.y),0) : vec3(0,0,sign(n.z));
  if (uGhost > 0.0) {
    float rim = 1.0 - smoothstep(0.02, 0.2, 1.0 - max(a.x, max(a.y, a.z)));
    vec3 g = vKind.y > 0.5 ? vec3(0.70, 0.20, 0.15) : vec3(0.93, 0.70, 0.22);
    color = vec4(g, 1.0) * mix(0.92, 0.42, rim) * uGhost; return;
  }
  float tone = (fract(vKind.x * 7.77) - 0.42) * 0.46;
  vec3 base = wood(vWood, normalize(vWoodN), tone);
  float edge = 1.0 - smoothstep(0.0, 0.25, 1.0 - max(a.x, max(a.y, a.z)));
  base *= mix(1.12, 1.0, edge);
  if (vKind.y > 0.0) base = mix(base, vec3(dot(base, vec3(0.3, 0.5, 0.2))) * vec3(0.62, 0.86, 1.0), vKind.y * 0.8);
  float air = openness(vWorld, flatN);
  color = vec4(finish(lit(base, vWorld, n, flatN, 0.06, air)), 1.0);
}`;

  const panelVS = COMMON + `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
layout(location=2) in vec4 aFace;   // which face, across the thickness, along, unused
uniform mat4 uView;
out vec3 vWorld; flat out vec3 vNor; out vec4 vFace; flat out float vWhich;
void main() { vWorld = aPos; vNor = aNor; vFace = aFace; vWhich = aFace.x; gl_Position = uView * vec4(aPos, 1.0); }`;

  const panelFS = COMMON + LIGHTING + NOISE + `
in vec3 vWorld; flat in vec3 vNor; in vec4 vFace; flat in float vWhich;
uniform vec3 uGrid, uRoomLow, uRoomHigh;
uniform sampler2D uMark[3];
uniform sampler2D uLabel;
uniform float uPlay, uShowTarget, uAlpha, uHeat;
uniform vec4 uLabelAt[3];   // left, top, width, height in picture coordinates
uniform vec3 uGlowSpot[3];
uniform vec3 uCursor;       // which, spot index, strength
out vec4 color;
vec4 mark(int k, ivec2 c) { return k == 0 ? texelFetch(uMark[0], c, 0) : k == 1 ? texelFetch(uMark[1], c, 0) : texelFetch(uMark[2], c, 0); }
float want(int k, ivec2 c, ivec2 n) { return (c.x < 0 || c.y < 0 || c.x >= n.x || c.y >= n.y) ? 0.0 : step(0.5, mark(k, c).r); }
void main() {
  vec3 n = vNor;
  int which = int(vWhich + 0.5);
  if (which == 4) { color = vec4(finish(vec3(0.030, 0.095, 0.112) * (sky(n) * 2.4 + 0.3)), 1.0) * uAlpha; return; }
  if (which == 3) {
    // Birch ply: thin sheets, every other one end on.
    float sheet = vFace.y * 5.0, k = floor(sheet), f = fract(sheet);
    float g = noise(vec3(vFace.z * (mod(k, 2.0) < 0.5 ? 0.7 : 9.0), sheet * 5.0, k * 7.0));
    vec3 b = mix(vec3(0.70, 0.50, 0.31), vec3(0.40, 0.24, 0.12), mod(k, 2.0) * 0.55 + g * 0.35);
    b *= 1.0 - 0.45 * smoothstep(0.38, 0.5, abs(f - 0.5)) * clamp(1.6 - fwidth(sheet) * 2.0, 0.0, 1.0);
    vec3 light = sky(n) * 1.3;
    for (int i = 0; i < 3; i++) { vec3 l = i == 0 ? vec3(0,0,1) : i == 1 ? vec3(1,0,0) : vec3(0,1,0); light += uGlow[i] * max(dot(n, l), 0.0) * 0.82; }
    color = vec4(finish(b * light), 1.0) * uAlpha; return;
  }
  // The painted faces. g counts spots from the top left, as the letter is read.
  vec2 g; ivec2 N; vec2 room;
  if (which == 0) { g = vec2(vWorld.x + uGrid.x * 0.5, uGrid.y * 0.5 - vWorld.y); N = ivec2(uGrid.xy); }
  else if (which == 1) { g = vec2(uGrid.z * 0.5 - vWorld.z, uGrid.y * 0.5 - vWorld.y); N = ivec2(uGrid.zy); }
  else { g = vec2(vWorld.x + uGrid.x * 0.5, vWorld.z + uGrid.z * 0.5); N = ivec2(uGrid.xz); }
  float s = shade(which, vWorld + n * 0.02);
  vec2 aa = max(fwidth(g), vec2(0.0005));
  ivec2 c = ivec2(floor(g)); vec2 f = fract(g);
  bool inside = c.x >= 0 && c.y >= 0 && c.x < N.x && c.y < N.y;
  float idle = uPlay > 0.5 ? step(0.5, mark(which, ivec2(0)).b) : 0.0; // a wall this level does not use
  float brush = noise(vec3(g * vec2(0.9, 7.0) * (9.0 / max(uGrid.x, 5.0)), float(which))) - 0.5, mottled = noise(vec3(g * 0.35, 4.0 + float(which))) - 0.5;
  vec3 plaster = vec3(0.845, 0.850, 0.805) * (1.0 + brush * 0.035 + mottled * 0.05);
  float w = want(which, c, N);
  // Corners of the room gather a little dusk.
  vec3 lo = vWorld - uRoomLow; float size = uRoomHigh.x - uRoomLow.x;
  float a1 = which == 0 ? min(lo.x, lo.y) : which == 1 ? min(lo.y, lo.z) : min(lo.x, lo.z);
  float corner = 1.0 - 0.34 * exp(-a1 * 9.0 / size) ;
  float air = openness(vWorld, n);
  vec2 mid = (g - vec2(N) * 0.5) / size; float pool = 1.0 - 0.42 * dot(mid, mid);
  vec3 dusk = sky(n) * vec3(0.56, 0.62, 0.68) * mix(0.55, 1.0, air) * corner;
  vec3 beam = uBeam[which] * pool * mix(0.90, 1.0, corner);
  vec3 col;
  if (uPlay > 0.5) {
    // Puzzle: wanted spots are painted blue; a shadow there turns deep blue,
    // a shadow anywhere else on the grid turns red.
    float gap = 0.035; vec2 e = min(f, 1.0 - f);
    float tile = inside ? smoothstep(gap - aa.x, gap + aa.x, e.x) * smoothstep(gap - aa.y, gap + aa.y, e.y) : 0.0;
    vec3 blue = vec3(0.250, 0.440, 0.485) * (1.0 + brush * 0.05);
    vec3 paint = mix(plaster, blue, w * tile * uShowTarget);
    float grid = inside ? 1.0 - tile : 0.0;
    vec2 rim = max(-g, g - vec2(N)); float edge = max(rim.x, rim.y);
    float frame = 1.0 - smoothstep(0.03, 0.03 + aa.x * 1.5, abs(edge));
    paint = mix(paint, plaster * 0.62, max(grid * 0.55, frame * 0.6) * (1.0 - idle * (which == 2 ? 0.35 : 1.0)));
    vec3 lightC = paint * (dusk + beam);
    vec3 good = vec3(0.021, 0.047, 0.060) * (0.8 + 0.4 * air), bad = vec3(0.480, 0.075, 0.045) * (0.55 + 0.45 * air);
    // The page says which spots are wrongly dark, so the soft rim of a right
    // shadow never blushes red over its neighbour.
    float wrong = inside && idle < 0.5 ? step(0.5, mark(which, c).g) : 0.0;
    float across = min(abs(f.x - f.y), abs(f.x + f.y - 1.0)), cross = (1.0 - smoothstep(0.035, 0.035 + aa.x * 1.5, across)) * step(0.2, min(e.x, e.y));
    bad = mix(bad, bad * 2.2 + 0.05, cross);
    vec3 darkC = wrong > 0.5 ? bad : inside && idle < 0.5 && w > 0.5 ? good : plaster * dusk;
    darkC = mix(darkC, darkC * 1.5, grid * 0.5);
    col = mix(darkC, lightC, s);
    if (inside && uCursor.z > 0.0 && int(uCursor.x) == which && int(uCursor.y) == c.y * N.x + c.x) {
      float ring = 1.0 - smoothstep(0.0, 0.10, min(e.x, e.y) - 0.03);
      col = mix(col, vec3(0.86, 0.50, 0.05), ring * uCursor.z);
    }
  } else {
    col = plaster * (dusk + beam * s);
    // The wanted letter as a pencil line, and the spots no solid can reach.
    float line = 0.0, lw = 0.045;
    float here = want(which, c, N);
    if (c.x >= -1 && c.y >= -1 && c.x <= N.x && c.y <= N.y) {
      if (want(which, c - ivec2(1,0), N) != here) line = max(line, 1.0 - smoothstep(lw - aa.x, lw + aa.x, f.x));
      if (want(which, c + ivec2(1,0), N) != here) line = max(line, 1.0 - smoothstep(lw - aa.x, lw + aa.x, 1.0 - f.x));
      if (want(which, c - ivec2(0,1), N) != here) line = max(line, 1.0 - smoothstep(lw - aa.y, lw + aa.y, f.y));
      if (want(which, c + ivec2(0,1), N) != here) line = max(line, 1.0 - smoothstep(lw - aa.y, lw + aa.y, 1.0 - f.y));
    }
    col = mix(col, vec3(0.13, 0.17, 0.19), line * 0.55 * uShowTarget);
    if (inside) {
      vec4 m = mark(which, c);
      if (m.g > 0.5) {
        float h = abs(fract((g.x + g.y) * 2.5) - 0.5) * 2.0;
        float hatch = smoothstep(0.42 - aa.x * 3.0, 0.42 + aa.x * 3.0, h);
        vec2 e = min(f, 1.0 - f); float box = 1.0 - smoothstep(0.06, 0.06 + aa.x * 1.5, min(e.x, e.y));
        float k = max(box * 0.9, (1.0 - hatch) * 0.75) * uHeat;
        col = mix(col, vec3(0.50, 0.050, 0.030), k);
        if (m.b > 0.5) col = mix(col, vec3(0.62, 0.05, 0.03), 0.55 * uHeat);
      }
    }
  }
  vec4 L = uLabelAt[which];
  vec2 q = (g - L.xy) / L.zw;
  if (all(greaterThan(q, vec2(0.0))) && all(lessThan(q, vec2(1.0)))) {
    float ink = texture(uLabel, vec2(q.x, (q.y + float(which)) / 3.0)).a;
    col = mix(col, col * vec3(0.06, 0.10, 0.11), ink * 0.92 * (1.0 - idle));
  }
  color = vec4(finish(col), 1.0) * uAlpha;
}`;

  const tableVS = COMMON + `
layout(location=0) in vec2 aPos; uniform mat4 uView; uniform float uLevel, uSize; out vec2 vAt;
void main() { vAt = aPos * uSize; gl_Position = uView * vec4(vAt.x, uLevel, vAt.y, 1.0); }`;
  const tableFS = COMMON + NOISE + `
in vec2 vAt; uniform vec4 uFoot; uniform float uSize, uUnit; out vec4 color;
float box(vec2 p, vec4 b, float r) { vec2 m = (b.xy + b.zw) * 0.5, h = (b.zw - b.xy) * 0.5; vec2 d = abs(p - m) - h; return smoothstep(r, -r, length(max(d, 0.0)) + min(max(d.x, d.y), 0.0)); }
void main() {
  vec2 p = vAt; float u = uUnit;
  // The stage stands on the table: a tight dark line under it and a long soft shadow away from the window.
  float touch = box(p, uFoot + vec4(-0.10, -0.10, 0.10, 0.10) * u, 0.35 * u);
  float fall = 0.0;
  for (int i = 0; i < 6; i++) { float k = float(i) / 5.0; fall += box(p + vec2(1.0, 0.75) * k * 7.0 * u, uFoot, (0.5 + k * 3.0) * u) * (1.0 - k * 0.6); }
  float dark = clamp(touch * 0.42 + fall / 6.0 * 0.62, 0.0, 0.72);
  // Window light lying on the table: panes, softened by the distance to the glass.
  vec2 w = vec2(dot(p, vec2(0.80, -0.60)), dot(p, vec2(0.60, 0.80))) / u;
  vec2 a = vec2(w.x + 13.0 + (w.y - 12.0) * 0.32, w.y - 9.5);
  float panes = 0.0;
  for (int i = 0; i < 3; i++) for (int j = 0; j < 2; j++) {
    vec2 m = vec2(float(i) * 6.6 - 6.6, float(j) * 7.4); vec2 d = abs(a - m) - vec2(2.7, 3.1);
    panes += smoothstep(0.95, -0.95, length(max(d, 0.0)) + min(max(d.x, d.y), 0.0));
  }
  float fade = smoothstep(1.0, 0.35, length(p) / uSize);
  // Painted boards, laid the long way, each a touch different.
  float board = (p.y / u + 40.0) / 5.4, bf = fract(board), id = floor(board);
  float seam = 1.0 - smoothstep(0.0, 0.016, min(bf, 1.0 - bf));
  float tone = noise(vec3(id * 3.7, 1.0, 5.0)) - 0.5, brushed = noise(vec3(p.x / u * 0.12, p.y / u * 2.2, id)) - 0.5;
  float glow = panes * 0.17 * (1.0 - clamp(fall / 3.0, 0.0, 1.0)) * (1.0 + brushed * 0.12 - seam * 0.55) + max(tone, 0.0) * 0.022;
  dark = clamp(dark + seam * 0.30 + max(-tone, 0.0) * 0.12 + max(brushed, 0.0) * 0.05, 0.0, 0.8) * fade; glow *= fade;
  float n = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 160.0;
  color = vec4(vec3(1.0, 0.93, 0.78) * glow + vec3(0.02, 0.06, 0.07) * dark + n * fade, clamp(dark + glow * 0.35, 0.0, 1.0));
}`;

  const depthSolidVS = COMMON + LIGHTSPACE + `
layout(location=0) in vec3 aPos; uniform mat3 uPose; uniform vec3 uShift, uPivot; uniform int uLight; uniform vec2 uReach;
void main() { vec3 q = toLight(uLight, uPose * (aPos - uPivot) + uPivot + uShift); gl_Position = vec4(q.xy / uReach.x, q.z / uReach.y, 1.0); }`;
  const depthCubeVS = COMMON + LIGHTSPACE + `
layout(location=0) in vec3 aPos; layout(location=4) in vec4 iAt; uniform int uLight; uniform vec2 uReach;
void main() { vec3 q = toLight(uLight, aPos * iAt.w * 1.055 + iAt.xyz); gl_Position = vec4(q.xy / uReach.x, q.z / uReach.y, 1.0); }`;
  const depthFS = COMMON + `void main() {}`;

  const beamVS = COMMON + `layout(location=0) in vec3 aPos; uniform mat4 uView; uniform vec3 uFrom, uTo; out vec3 vP; void main() { vP = aPos * 0.5 + 0.5; gl_Position = uView * vec4(mix(uFrom, uTo, vP), 1.0); }`;
  const beamFS = COMMON + `in vec3 vP; uniform vec4 uTint; out vec4 color; void main() { color = vec4(uTint.rgb, 1.0) * uTint.a; }`;

  // --- small maths -------------------------------------------------------
  const V = {
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    unit: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  };
  const Q = {
    axis: (a, t) => { const s = Math.sin(t / 2); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(t / 2)]; },
    mul: (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]],
    unit: a => { const l = Math.hypot(a[0], a[1], a[2], a[3]) || 1; return [a[0] / l, a[1] / l, a[2] / l, a[3] / l]; },
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3],
    slerp: (a, b, t) => {
      let d = Q.dot(a, b), c = b; if (d < 0) { d = -d; c = [-b[0], -b[1], -b[2], -b[3]]; }
      if (d > 0.9995) return Q.unit([a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t, a[3] + (c[3] - a[3]) * t]);
      const w = Math.acos(d), s = Math.sin(w), p = Math.sin((1 - t) * w) / s, q = Math.sin(t * w) / s;
      return [a[0] * p + c[0] * q, a[1] * p + c[1] * q, a[2] * p + c[2] * q, a[3] * p + c[3] * q];
    },
    // Column-major, ready for a uniform.
    mat: q => { const [x, y, z, w] = q; return [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]; }
  };
  const flip3 = m => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
  const IDENT3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  function mul4(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }

  // A camera from a direction, an up hint, a middle, a distance and a lens.
  function camera(cam, aspect) {
    const back = V.unit(cam.from), right = V.unit(V.cross(cam.up, back)), up = V.cross(back, right);
    const eye = V.add(cam.at, V.mul(back, cam.far));
    const view = [right[0], up[0], back[0], 0, right[1], up[1], back[1], 0, right[2], up[2], back[2], 0, -V.dot(right, eye), -V.dot(up, eye), -V.dot(back, eye), 1];
    const f = 1 / Math.tan(cam.lens / 2), near = Math.max(cam.far * 0.2, 0.5), far = cam.far * 3 + 60;
    const proj = [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, cam.pan ? -cam.pan[0] : 0, cam.pan ? -cam.pan[1] : 0, 2 * far * near / (near - far), 0];
    // pan slides the picture inside the window without turning the camera
    if (cam.pan) { proj[8] = -cam.pan[0]; proj[9] = -cam.pan[1]; proj[12] = 0; proj[13] = 0; }
    return { eye, right, up, back, f, aspect, pan: cam.pan || [0, 0], view: mul4(proj, view) };
  }
  function project(c, p) {
    const m = c.view, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w];
  }
  function ray(c, nx, ny) {
    const x = (nx - c.pan[0]) * c.aspect / c.f, y = (ny - c.pan[1]) / c.f;
    return { from: c.eye, dir: V.unit([c.right[0] * x + c.up[0] * y - c.back[0], c.right[1] * x + c.up[1] * y - c.back[1], c.right[2] * x + c.up[2] * y - c.back[2]]) };
  }
  // Distance and pan that make the given points fill the window.
  function frame(cam, points, aspect, pad) {
    const c = Object.assign({}, cam, { pan: [0, 0] });
    const box = () => { const k = camera(c, aspect); let a = [9, 9], b = [-9, -9]; for (const p of points) { const q = project(k, p); a = [Math.min(a[0], q[0]), Math.min(a[1], q[1])]; b = [Math.max(b[0], q[0]), Math.max(b[1], q[1])]; } return [a, b]; };
    for (let i = 0; i < 14; i++) {
      const [a, b] = box(), w = (b[0] - a[0]) / (2 - pad[0] - pad[1]), h = (b[1] - a[1]) / (2 - pad[2] - pad[3]);
      c.far *= Math.max(w, h);
    }
    const [a, b] = box();
    c.pan = [(-1 + pad[0] + 1 - pad[1]) / 2 - (a[0] + b[0]) / 2, (-1 + pad[3] + 1 - pad[2]) / 2 - (a[1] + b[1]) / 2];
    return c;
  }

  // --- shapes ------------------------------------------------------------
  // The skin of a block: one square per open face, with a note for each of its
  // four edges: 1 an outside corner, -1 an inside corner, 0 the wood runs on.
  function skin(cells, size) {
    const [w, h, d] = size, at = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < w && y < h && z < d && cells[x + w * (y + h * z)];
    const out = [];
    for (let z = 0; z < d; z++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!at(x, y, z)) continue;
      for (let f = 0; f < 6; f++) {
        const ax = f >> 1, up = f & 1, n = [0, 0, 0]; n[ax] = up ? 1 : -1;
        if (at(x + n[0], y + n[1], z + n[2])) continue;
        const u = [0, 0, 0], v = [0, 0, 0]; u[(ax + 1) % 3] = 1; v[(ax + 2) % 3] = 1;
        const kind = (t, s) => {
          const q = [x + t[0] * s, y + t[1] * s, z + t[2] * s];
          return at(q[0] + n[0], q[1] + n[1], q[2] + n[2]) ? -1 : at(q[0], q[1], q[2]) ? 0 : 1;
        };
        const e = [kind(u, -1), kind(u, 1), kind(v, -1), kind(v, 1)];
        const o = [x - w / 2, y - h / 2, z - d / 2]; if (up) o[ax] += 1;
        const c = up ? [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] : [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]];
        for (const [a, b] of c) out.push(o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b, n[0], n[1], n[2], a, b, e[0], e[1], e[2], e[3]);
      }
    }
    return new Float32Array(out);
  }
  function softCube(half, bevel) {
    const s = [-half, -half + bevel * 0.32, -half + bevel, half - bevel, half - bevel * 0.32, half], pos = [], idx = [];
    for (let f = 0; f < 6; f++) {
      const ax = f >> 1, up = f & 1, u = (ax + 1) % 3, v = (ax + 2) % 3, base = pos.length / 6;
      for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) {
        const p = [0, 0, 0]; p[ax] = up ? half : -half; p[u] = s[i]; p[v] = s[j];
        const q = p.map(c => Math.max(-half + bevel, Math.min(half - bevel, c))), n = V.unit(V.sub(p, q));
        pos.push(q[0] + n[0] * bevel, q[1] + n[1] * bevel, q[2] + n[2] * bevel, n[0], n[1], n[2]);
      }
      for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) { const a = base + j * 6 + i, b = a + 1, c = a + 6, e = a + 7; if (up) idx.push(a, b, e, a, e, c); else idx.push(a, e, b, a, c, e); }
    }
    return { pos: new Float32Array(pos), idx: new Uint16Array(idx) };
  }

  // --- the drawing ------------------------------------------------------
  function create(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) return null;
    const MAP = 1024;
    let programs, maps, frames, cubeShape, cubeVAO, cubeData, roomBuf, roomVAO, roomCount, table, beam, air, marks, label, solidVAOs = new Map();

    function program(vs, fs) {
      const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
      const p = gl.createProgram(), a = make(gl.VERTEX_SHADER, vs), b = make(gl.FRAGMENT_SHADER, fs);
      gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('shader: ' + gl.getProgramInfoLog(p) + gl.getShaderInfoLog(a) + gl.getShaderInfoLog(b));
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
      for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i), name = info.name.replace(/\[0\]$/, ''); u[name] = gl.getUniformLocation(p, info.name); }
      return { p, u };
    }
    const compareSampler = {};

    function setup() {
      programs = {
        solid: program(solidVS, solidFS), cube: program(cubeVS, cubeFS), panel: program(panelVS, panelFS), table: program(tableVS, tableFS),
        depthSolid: program(depthSolidVS, depthFS), depthCube: program(depthCubeVS, depthFS), beam: program(beamVS, beamFS)
      };
      maps = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, maps);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.DEPTH_COMPONENT24, MAP, MAP, 3);
      frames = [0, 1, 2].map(i => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, maps, 0, i); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); return f; });
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const samp = compare => { const s = gl.createSampler(); const f = compare ? gl.LINEAR : gl.NEAREST; gl.samplerParameteri(s, gl.TEXTURE_MIN_FILTER, f); gl.samplerParameteri(s, gl.TEXTURE_MAG_FILTER, f); gl.samplerParameteri(s, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.samplerParameteri(s, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (compare) { gl.samplerParameteri(s, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.samplerParameteri(s, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); } return s; };
      compareSampler.hard = samp(false); compareSampler.soft = samp(true);

      cubeShape = softCube(0.474, 0.075); cubeVAO = gl.createVertexArray(); gl.bindVertexArray(cubeVAO);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, cubeShape.pos, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, cubeShape.idx, gl.STATIC_DRAW);
      cubeData = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, cubeData); gl.bufferData(gl.ARRAY_BUFFER, 130 * 32, gl.DYNAMIC_DRAW);
      for (const [loc, off] of [[4, 0], [5, 16]]) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 32, off); gl.vertexAttribDivisor(loc, 1); }

      roomVAO = gl.createVertexArray(); roomBuf = gl.createBuffer(); gl.bindVertexArray(roomVAO); gl.bindBuffer(gl.ARRAY_BUFFER, roomBuf);
      for (const [loc, n, off] of [[0, 3, 0], [1, 3, 12], [2, 4, 24]]) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 40, off); }
      table = gl.createVertexArray(); gl.bindVertexArray(table); const tb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, tb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, 1, 1, -1, -1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      beam = gl.createVertexArray(); gl.bindVertexArray(beam); const bb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bb);
      const full = skin(new Uint8Array([1]), [1, 1, 1]), pts = []; for (let i = 0; i < full.length; i += 12) pts.push(full[i] * 2, full[i + 1] * 2, full[i + 2] * 2);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);

      air = gl.createTexture(); marks = [0, 1, 2].map(() => gl.createTexture()); label = gl.createTexture();
      for (const t of marks) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
      gl.bindTexture(gl.TEXTURE_2D, label); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.bindTexture(gl.TEXTURE_3D, air); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, 1, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      solidVAOs = new Map();
    }
    setup();

    const st = {
      size: [10, 10, 10], room: null, thick: 0.6, reach: [9.2, 16], soft: 0.03, airSize: [16, 16, 16],
      lights: [[0.74, 0.69, 0.60], [0.545, 0.535, 0.515], [1.04, 1.00, 0.91]], beams: [[1.0, 0.955, 0.875], [0.80, 0.815, 0.82], [1.0, 0.975, 0.92]], labelAt: [[0, 0, 1, 1], [0, 0, 1, 1], [0, 0, 1, 1]], taps: 20
    };

    function setLabels(names, font) {
      const c = document.createElement('canvas'); c.width = 512; c.height = 384; const x = c.getContext('2d');
      x.fillStyle = '#000'; x.textAlign = 'center'; x.textBaseline = 'middle';
      names.forEach((n, i) => { x.font = font; x.fillText(n, 256, 64 + i * 128); });
      gl.bindTexture(gl.TEXTURE_2D, label); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    }

    // The room: left, floor and back faces, how far it reaches, and its sheets.
    function setRoom(size, room, options) {
      st.size = size; st.room = room; Object.assign(st, options || {});
      const [l, f, b] = room.low, [r, t, e] = room.high, k = st.thick, out = [];
      const quad = (o, u, v, n, which, ply) => {
        const corner = (a, c) => { const p = [o[0] + u[0] * a + v[0] * c, o[1] + u[1] * a + v[1] * c, o[2] + u[2] * a + v[2] * c]; out.push(p[0], p[1], p[2], n[0], n[1], n[2], which, ply ? c : 0, ply ? a * Math.hypot(u[0], u[1], u[2]) : 0, 0); };
        const flip = V.dot(V.cross(u, v), n) < 0; const c = flip ? [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]] : [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
        c.forEach(q => corner(q[0], q[1]));
      };
      const X = r - l, Y = t - f, Z = e - b, parts = [];
      const part = fn => { const a = out.length / 10; fn(); parts.push([a, out.length / 10 - a]); };
      part(() => { // back wall
        quad([l, f, b], [X, 0, 0], [0, Y, 0], [0, 0, 1], 0);
        quad([l - k, t, b - k], [X + k, 0, 0], [0, 0, k], [0, 1, 0], 3, 1);
        quad([r, f - k, b - k], [0, Y + k, 0], [0, 0, k], [1, 0, 0], 3, 1);
        quad([l - k, f - k, b - k], [X + k, 0, 0], [0, Y + k, 0], [0, 0, -1], 4);
      });
      part(() => { // left wall
        quad([l, f, b], [0, 0, Z], [0, Y, 0], [1, 0, 0], 1);
        quad([l - k, t, b], [0, 0, Z], [k, 0, 0], [0, 1, 0], 3, 1);
        quad([l - k, f - k, e], [0, Y + k, 0], [k, 0, 0], [0, 0, 1], 3, 1);
        quad([l - k, f - k, b - k], [0, 0, Z + k], [0, Y + k, 0], [-1, 0, 0], 4);
      });
      part(() => { // floor
        quad([l, f, b], [X, 0, 0], [0, 0, Z], [0, 1, 0], 2);
        quad([l, f - k, e], [X, 0, 0], [0, k, 0], [0, 0, 1], 3, 1);
        quad([r, f - k, b], [0, 0, Z], [0, k, 0], [1, 0, 0], 3, 1);
      });
      gl.bindBuffer(gl.ARRAY_BUFFER, roomBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
      roomCount = parts;
    }

    function setMark(which, w, h, rgba) {
      gl.bindTexture(gl.TEXTURE_2D, marks[which]); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    }

    // How crowded the air is, at three distances, for soft dusk in hollows.
    function setAir(cells, size) {
      const pad = 3, W = size[0] + pad * 2, H = size[1] + pad * 2, D = size[2] + pad * 2, n = W * H * D;
      const at = new Float32Array(n);
      for (let z = 0; z < size[2]; z++) for (let y = 0; y < size[1]; y++) for (let x = 0; x < size[0]; x++) if (cells[x + size[0] * (y + size[1] * z)]) at[x + pad + W * (y + pad + H * (z + pad))] = 1;
      const blur = src => { let a = src; for (const [step, len, pos] of [[1, W, i => i % W], [W, H, i => Math.floor(i / W) % H], [W * H, D, i => Math.floor(i / (W * H))]]) { const b = new Float32Array(n); for (let i = 0; i < n; i++) { const p = pos(i); b[i] = a[i] * 0.5 + (p > 0 ? a[i - step] * 0.25 : 0) + (p < len - 1 ? a[i + step] * 0.25 : 0); } a = b; } return a; };
      const near = blur(at), wide = blur(blur(near)), out = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) { out[i * 4] = at[i] * 255; out[i * 4 + 1] = near[i] * 255; out[i * 4 + 2] = wide[i] * 255; }
      gl.bindTexture(gl.TEXTURE_3D, air); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, W, H, D, 0, gl.RGBA, gl.UNSIGNED_BYTE, out);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.CLAMP_TO_EDGE);
      st.airSize = [W, H, D];
    }

    // A solid keeps its geometry until told to let go.
    function solid(cells, size) { return { data: skin(cells, size), vao: null, buf: null, count: 0 }; }
    function ready(s) {
      if (s.vao) return s.vao;
      s.vao = gl.createVertexArray(); s.buf = gl.createBuffer(); gl.bindVertexArray(s.vao); gl.bindBuffer(gl.ARRAY_BUFFER, s.buf); gl.bufferData(gl.ARRAY_BUFFER, s.data, gl.STATIC_DRAW);
      for (const [loc, n, off] of [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 4, 32]]) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 48, off); }
      s.count = s.data.length / 12; gl.bindVertexArray(null); solidVAOs.set(s, true); return s.vao;
    }
    function free(s) { if (s && s.vao) { gl.deleteVertexArray(s.vao); gl.deleteBuffer(s.buf); s.vao = null; solidVAOs.delete(s); } }

    function shared(p, cam, scene) {
      const u = p.u; gl.useProgram(p.p); gl.uniformMatrix4fv(u.uView, false, cam.view);
      gl.uniform1i(u.uShadow, 0); gl.uniform1i(u.uDepth, 1); gl.uniform1i(u.uAir, 2);
      gl.uniform3fv(u.uAirSize, st.airSize); gl.uniformMatrix3fv(u.uTurn, false, scene.turn || IDENT3);
      gl.uniform2fv(u.uReach, st.reach); gl.uniform1f(u.uSoft, st.soft); gl.uniform3fv(u.uEye, cam.eye); gl.uniform1f(u.uTaps, st.taps);
      if (u.uGlow) gl.uniform3fv(u.uGlow, [].concat.apply([], st.lights));
      if (u.uBeam) gl.uniform3fv(u.uBeam, [].concat.apply([], st.beams));
      if (u.uMark) gl.uniform1iv(u.uMark, [3, 4, 5]);
    }

    function castShadows(scene) {
      gl.viewport(0, 0, MAP, MAP); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
      for (let i = 0; i < 3; i++) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, frames[i]); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
        // toLight mirrors nothing, but its handedness flips the winding for two of the three.
        gl.disable(gl.CULL_FACE);
        if (scene.solids && scene.solids.length) {
          const p = programs.depthSolid; gl.useProgram(p.p); gl.uniform1i(p.u.uLight, i); gl.uniform2fv(p.u.uReach, st.reach);
          for (const s of scene.solids) { if (s.fade !== undefined && s.fade <= 0.02) continue; const vao = ready(s.shape); gl.bindVertexArray(vao); gl.uniformMatrix3fv(p.u.uPose, false, s.pose || IDENT3); gl.uniform3fv(p.u.uShift, s.shift || [0, 0, 0]); gl.uniform3fv(p.u.uPivot, s.pivot || [0, 0, 0]); gl.drawArrays(gl.TRIANGLES, 0, s.shape.count); }
        }
        if (scene.cubes && scene.cubes.length) { const p = programs.depthCube; gl.useProgram(p.p); gl.uniform1i(p.u.uLight, i); gl.uniform2fv(p.u.uReach, st.reach); gl.bindVertexArray(cubeVAO); gl.drawElementsInstanced(gl.TRIANGLES, cubeShape.idx.length, gl.UNSIGNED_SHORT, 0, scene.cubes.length); }
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    function draw(scene, cam) {
      if (gl.isContextLost() || !st.room) return;
      if (scene.cubes) {
        const all = scene.cubes.concat(scene.ghost ? [scene.ghost] : []), d = new Float32Array(all.length * 8);
        all.forEach((c, i) => d.set([c.at[0], c.at[1], c.at[2], c.size, c.seed, c.mark || 0, c.press || 0, 0], i * 8));
        gl.bindBuffer(gl.ARRAY_BUFFER, cubeData); gl.bufferData(gl.ARRAY_BUFFER, d.length ? d : new Float32Array(8), gl.DYNAMIC_DRAW);
      }
      castShadows(scene);
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      const k = st.thick, low = st.room.low, high = st.room.high, span = high[0] - low[0];
      if (cam.eye[1] > low[1] - k) {
        gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); const p = programs.table; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uView, false, cam.view);
        gl.uniform1f(p.u.uLevel, low[1] - k); gl.uniform1f(p.u.uSize, span * 1.9); gl.uniform1f(p.u.uUnit, span / 20); gl.uniform4fv(p.u.uFoot, [low[0] - k, low[2] - k, high[0], high[2]]);
        gl.bindVertexArray(table); gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, maps); gl.bindSampler(0, compareSampler.soft);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, maps); gl.bindSampler(1, compareSampler.hard);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_3D, air);
      for (let i = 0; i < 3; i++) { gl.activeTexture(gl.TEXTURE3 + i); gl.bindTexture(gl.TEXTURE_2D, marks[i]); }
      gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, label);

      if (scene.solids && scene.solids.length) {
        const p = programs.solid; shared(p, cam, scene); gl.uniform1f(p.u.uHalf, st.size[0] / 2);
        for (const s of scene.solids) {
          gl.uniformMatrix3fv(p.u.uPose, false, s.pose || IDENT3); gl.uniformMatrix3fv(p.u.uUnpose, false, flip3(s.pose || IDENT3)); gl.uniform3fv(p.u.uShift, s.shift || [0, 0, 0]); gl.uniform3fv(p.u.uPivot, s.pivot || [0, 0, 0]);
          gl.uniform1f(p.u.uFade, s.fade === undefined ? 1 : s.fade); gl.uniform1f(p.u.uLoose, s.loose ? 1 : 0); gl.uniform1f(p.u.uPencil, s.pencil || 0);
          gl.bindVertexArray(ready(s.shape)); gl.drawArrays(gl.TRIANGLES, 0, s.shape.count);
        }
      }
      if (scene.cubes && scene.cubes.length) { const p = programs.cube; shared(p, cam, scene); gl.uniform1f(p.u.uGhost, 0); gl.bindVertexArray(cubeVAO); gl.drawElementsInstanced(gl.TRIANGLES, cubeShape.idx.length, gl.UNSIGNED_SHORT, 0, scene.cubes.length); }

      { // walls and floor
        const p = programs.panel; shared(p, cam, scene); const u = p.u;
        gl.uniform3fv(u.uGrid, st.size); gl.uniform3fv(u.uRoomLow, low); gl.uniform3fv(u.uRoomHigh, high); gl.uniform1i(u.uLabel, 6);
        gl.uniform1f(u.uPlay, scene.play ? 1 : 0); gl.uniform1f(u.uShowTarget, scene.target === undefined ? 1 : scene.target); gl.uniform1f(u.uHeat, scene.heat === undefined ? 1 : scene.heat);
        gl.uniform4fv(u.uLabelAt, [].concat.apply([], st.labelAt)); gl.uniform3fv(u.uCursor, scene.cursor || [0, 0, 0]);
        gl.uniform1f(u.uAlpha, 1);
        gl.bindVertexArray(roomVAO);
        const shown = [cam.eye[2] > low[2] - 0.001, cam.eye[0] > low[0] - 0.001, cam.eye[1] > low[1] - 0.001];
        roomCount.forEach((r, i) => { if (shown[i]) gl.drawArrays(gl.TRIANGLES, r[0], r[1]); });
        // Seen from behind, a wall steps aside and leaves only its near edge on the floor.
        const b = programs.beam; gl.useProgram(b.p); gl.uniformMatrix4fv(b.u.uView, false, cam.view); gl.bindVertexArray(beam); gl.uniform4fv(b.u.uTint, [0.78, 0.66, 0.48, 1]);
        const bar = (from, to) => { gl.uniform3fv(b.u.uFrom, from); gl.uniform3fv(b.u.uTo, to); gl.drawArrays(gl.TRIANGLES, 0, 36); };
        if (!shown[0]) bar([low[0] - k, low[1] - k, low[2] - k], [high[0], low[1] + k * 0.15, low[2]]);
        if (!shown[1]) bar([low[0] - k, low[1] - k, low[2] - k], [low[0], low[1] + k * 0.15, high[2]]);
      }
      if (scene.beam) {
        const p = programs.beam; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uView, false, cam.view); gl.bindVertexArray(beam); gl.depthMask(false); gl.enable(gl.CULL_FACE);
        for (const b of scene.beam) { gl.uniform3fv(p.u.uFrom, b.from); gl.uniform3fv(p.u.uTo, b.to); gl.uniform4fv(p.u.uTint, b.tint); gl.drawArrays(gl.TRIANGLES, 0, 36); }
        gl.depthMask(true);
      }
      if (scene.ghost) {
        const p = programs.cube; shared(p, cam, scene); gl.uniform1f(p.u.uGhost, scene.ghost.strength || 1); gl.bindVertexArray(cubeVAO);
        for (const [loc, off] of [[4, 0], [5, 16]]) { gl.bindBuffer(gl.ARRAY_BUFFER, cubeData); gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 32, scene.cubes.length * 32 + off); }
        gl.drawElementsInstanced(gl.TRIANGLES, cubeShape.idx.length, gl.UNSIGNED_SHORT, 0, 1);
        for (const [loc, off] of [[4, 0], [5, 16]]) gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 32, off);
      }
      gl.bindVertexArray(null); gl.bindSampler(0, null); gl.bindSampler(1, null);
    }

    return { gl, state: st, setRoom, setMark, setAir, setLabels, solid, free, draw, restore() { for (const s of solidVAOs.keys()) s.vao = null; setup(); } };
  }

  root.Stage = { create, camera, project, ray, frame, V, Q };
})(window);
