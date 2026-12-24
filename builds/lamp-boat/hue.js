/* The colours of an evening, from late sun to night, and the one way everything is printed: flat tones, soft skies. */
(function (root) {
'use strict';
const T = root.THREE, hex = h => new T.Color().setRGB((h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255);
/* four hours: late sun, sunset, blue hour, night */
const HOURS = {
  top: [0x3a86a8, 0x2c5f92, 0x173a70, 0x0b1a3e], mid: [0x9cc9c4, 0x9a86a8, 0x3f6299, 0x162b58], low: [0xf6dc9a, 0xf59a6c, 0xb98fa6, 0x2d4a7c],
  deep: [0x14506f, 0x173f6b, 0x102c58, 0x0a1a3c], sea: [0x1f7290, 0x27588a, 0x1b437a, 0x112a58], light: [0x7fc0bd, 0xc58d92, 0x5a7fb0, 0x294a80], shoal: [0x4fae9f, 0x4a8a97, 0x2b6488, 0x1a3c66],
  air: [0xfff6dc, 0xffcfb4, 0x8fa4d2, 0x4a63a0], shade: [0x7d92b4, 0x7a72a6, 0x6d7cb4, 0x707fb8], haze: [0xcfe0cf, 0xe3a895, 0x7b8ab4, 0x22396a], ink: [0x16304a, 0x1b2148, 0x0e1a3c, 0x060d22], foam: [0xf4f7ea, 0xffe3d2, 0xb9cbe6, 0x7f9ccb],
};
const C = {}; for (const k in HOURS) C[k] = HOURS[k].map(hex);
const U = {
  uT: { value: 0 }, uG: { value: 0 }, uPx: { value: 1 }, uSun: { value: new T.Vector3(-.7, .3, -.5) }, uNight: { value: 0 }, uCloud: { value: 1 }, uSunUp: { value: 1 }, uFar: { value: 900 }, uFog: { value: 0 },
  uL: { value: Array.from({ length: 18 }, () => new T.Vector4(0, -99, 0, 0)) }, uLC: { value: Array.from({ length: 18 }, () => new T.Color(1, .8, .4)) },
};
for (const k in HOURS) U['c_' + k] = { value: C[k][0].clone() };
function hour(d) { d = Math.max(0, Math.min(2.9999, d)); const i = d | 0, f = d - i; for (const k in C) U['c_' + k].value.copy(C[k][i]).lerp(C[k][i + 1], f); U.uNight.value = Math.max(0, Math.min(1, (d - .9) / 1.6)); const e = .34 - d * .3; U.uSunUp.value = Math.max(0, Math.min(1, (e + .06) / .14)); return e; }

const HEAD = `
uniform float uT,uG,uPx,uNight,uCloud,uSunUp,uFar,uFog; uniform vec3 uSun; uniform vec4 uL[18]; uniform vec3 uLC[18];
uniform vec3 c_top,c_mid,c_low,c_deep,c_sea,c_light,c_shoal,c_air,c_shade,c_haze,c_ink,c_foam;
float hh(vec2 i){ uint h=uint(int(i.x))*374761393u ^ uint(int(i.y))*668265263u; h=(h^(h>>13))*1274126177u; return float(h^(h>>16))/4294967296.; }
float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); }
float edge(float a,float v){ float w=max(fwidth(v),1e-5)*.75; return smoothstep(a-w,a+w,v); }
/* the sky as printed: three colours wiped into each other, long flat clouds, a flat sun */
vec3 sky(vec3 d,float far){ float e=max(d.y,0.); vec3 c=mix(c_low,c_mid,smoothstep(.0,.2,e)); c=mix(c,c_top,smoothstep(.1,.62,e)); float s=dot(normalize(vec2(d.x,d.z)),normalize(uSun.xz)); c=mix(c,c_low,smoothstep(.45,1.,s)*(1.-smoothstep(.02,.34,e))*.55*(1.-uNight*.85)); return c; }
float clouds(vec3 d){ if(d.y<.012) return 0.; vec2 q=d.xz/(d.y+.09); q=q*.42+vec2(uT*.0016,3.); float n=vn(q*vec2(.55,1.5)+4.)*.62+vn(q*vec2(1.3,4.2))*.38; return n; }
`;
root.Hue = { U, HEAD, HOURS, hour, hex };
})(globalThis);
