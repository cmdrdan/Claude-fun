/* Boots in wet earth. While the ground is soft, everybody who walks near you leaves prints in it, and they stay for some hours after the rain, so that one can see who has gone where.
   One picture for all of them: a ring of cards on the ground, the oldest is taken for the newest. Prints.step(x, z, yaw, left, size) makes one. */
(function (root) {
'use strict';
const { THREE: T, Ink: I, Land: L, Game: G, Ui: U } = root, F = G.flags, me = G.me, N = 260, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const P = new Float32Array(N * 12), A = new Float32Array(N * 16), idx = []; for (let i = 0; i < N; i++) { const o = i * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3); for (let c = 0; c < 4; c++) A.set([c === 0 || c === 3 ? -1 : 1, c < 2 ? -1 : 1, 0, -99], (o + c) * 4); }
const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('at', new T.BufferAttribute(A, 4)); g.setIndex(idx); const own = { uNow: { value: 0 } };
/* at: x and y across and along the sole, z how deep (and which foot, by its sign), w the hour it was made in */
const mesh = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, uniforms: { ...I.U, ...own }, vertexShader: `attribute vec4 at; varying vec3 vN,vW; varying vec4 vS,vS2; varying vec4 vA; uniform mat4 uShadeM,uShadeM2;
  void main(){ vA=at; vN=vec3(0.,1.,0.); vW=position; vS=uShadeM*vec4(vW+vec3(0.,.04,0.),1.); vS2=uShadeM2*vec4(vW+vec3(0.,.35,0.),1.); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
  fragmentShader: `${I.COMMON}${I.LIGHT} varying vec4 vA; uniform float uNow; uniform sampler2D uLand,uWear;
  float sole(vec2 p){ p.x-=.10*(p.y+.2)*(p.y+.2); float toe=length((p-vec2(.02,.42))/vec2(.62,.50))-1., heel=length((p-vec2(0.,-.60))/vec2(.50,.30))-1., mid=max(abs(p.x)-.42,abs(p.y+.15)-.45); float k=min(toe*.5,heel*.32); return min(k,mid*.9); }
  void main(){ float age=uNow-vA.w, deep=abs(vA.z)*smoothstep(9.,5.,age); if(deep<.02) discard; vec2 p=vec2(vA.x*sign(vA.z),vA.y)*1.18; vec3 V=normalize(cameraPosition-vW); float d=length(cameraPosition-vW); if(d>26.) discard; vec4 t=texture2D(uNoise,vW.xz*1.9); float e=(t.r-.5)*.16; float s=sole(p)+e; vec2 gr=vec2(sole(p+vec2(.05,0.))+e-s,sole(p+vec2(0.,.05))+e-s)/.05;
    float in1=smoothstep(.05,-.10,s), rim=smoothstep(.30,.08,s)*smoothstep(-.06,.06,s); float a=max(in1*.74,rim*.34)*deep*smoothstep(26.,14.,d); if(uWet>.3){ /* a print under a puddle is only a shadow in it: the same sum as the ground does */ vec2 at=(vW.xz-uBox.xy)/uBox.zw; float ww=max(texture2D(uWear,at).r,texture2D(uLand,at).r*.75); a*=1.-.8*smoothstep(1.06,.90,1.77-ww*.78-smoothstep(.36,.66,texture2D(uNoise,vW.xz*.135+.37).r*.80+texture2D(uNoise,vW.xz*1.7).r*.20)*.62+(1.-uWet)*.6); } if(a<.01) discard; float bar=smoothstep(.2,.5,abs(fract(p.y*3.4)-.5)*2.)*step(-.25,p.y)*in1;
    float wall=smoothstep(-.22,-.02,s)*smoothstep(.10,.0,s); vec3 px=dFdx(vW), py=dFdy(vW); vec2 ux=dFdx(vA.xy), uy=dFdy(vA.xy); float dt=ux.x*uy.y-ux.y*uy.x; vec3 tx=normalize((px*uy.y-py*ux.y)/(abs(dt)<1e-9?1.:dt)), ty=normalize((py*ux.x-px*uy.x)/(abs(dt)<1e-9?1.:dt)); tx*=sign(vA.z);
    vec3 n=normalize(vec3(0.,1.,0.)-(tx*gr.x+ty*gr.y)*wall*.75+(tx*gr.x+ty*gr.y)*rim*.35+ty*bar*.10); float sh; vec3 li=light(n,V,mix(1.,.62,in1),0.,0.,sh); vec3 alb=mix(vec3(.300,.205,.115),vec3(.118,.078,.043),in1)*(.75+.5*t.g)*mix(1.,.62,uWet); vec3 c=alb*li;
    float lie=in1*smoothstep(.45,.95,uWet)*smoothstep(-.10,-.24,s)*(1.-bar*.5); if(lie>.01){ float fr=.05+.95*pow(1.-max(V.y,0.),3.5); c=mix(c,c*.5,lie)+uFog*uFog*fr*lie*.9; } c=haze(c,vW,V); gl_FragColor=vec4(tone(c)+uFlash,a); }` }));
mesh.frustumCulled = false; mesh.userData.noShade = true; mesh.renderOrder = 3; mesh.name = 'prints'; mesh.visible = false;
let next = 0, last = -99, changed = false; const now = () => (G.you ? G.you.t : 0);
/* how well the ground takes a print: earth takes it, grass does not, paving never */
const soft = (x, z) => { const w = I.weather.wet; if (w < .22 || L.kindAt(1, x, z) > .3 || L.depth(x, z) > .02) return 0; return sm(.2, .6, w) * sm(.30, .50, Math.max(L.worn(x, z), L.kindAt(0, x, z) * .75)); };
function step(x, z, yaw, left, k = 1) {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = -fz, rz = fx, s = left ? -1 : 1; x += rx * .085 * s; z += rz * .085 * s; const deep = soft(x, z); if (deep < .08) return false; const o = next * 4, w = .062 * k, l = .150 * k, t = now(); next = (next + 1) % N; last = t;
  for (let c = 0; c < 4; c++) { const a = c === 0 || c === 3 ? -1 : 1, b = c < 2 ? -1 : 1, X = x + rx * w * a + fx * l * b, Z = z + rz * w * a + fz * l * b; P[(o + c) * 3] = X; P[(o + c) * 3 + 1] = L.h(X, Z) + .012; P[(o + c) * 3 + 2] = Z; A[(o + c) * 4 + 2] = deep * s; A[(o + c) * 4 + 3] = t; } changed = true; return true;
}
G.ready.push(sc => sc.add(mesh)); G.begun(() => { for (let i = 0; i < N * 4; i++) A[i * 4 + 3] = -99; last = -99; changed = true; });
G.every(() => { own.uNow.value = now(); mesh.visible = !me.zone && now() - last < 9; if (changed) { changed = false; g.attributes.position.needsUpdate = g.attributes.at.needsUpdate = true; } });

/* ---------- looking back over wet grass ---------- */
let gone = 0, px = 0, pz = 0, dirX = 0, dirZ = 0, looked = 0;
G.every(dt => {
  if (F.dewed || me.zone || I.U.uDew.value < .45) { gone = 0; px = me.x; pz = me.z; return; } const d = Math.hypot(me.x - px, me.z - pz); if (d > 3) { px = me.x; pz = me.z; gone = 0; return; }
  if (d > .7) { if (L.worn(me.x, me.z) < .16 && L.kindAt(1, me.x, me.z) < .2) { gone += d; dirX += ((me.x - px) / d - dirX) * .12; dirZ += ((me.z - pz) / d - dirZ) * .12; } px = me.x; pz = me.z; } if (gone < 14 || U.talking() || G.mode) return;
  const l = Math.hypot(dirX, dirZ) || 1, c = (-Math.sin(me.yaw) * dirX - Math.cos(me.yaw) * dirZ) / l; looked = c < -.72 ? looked + dt : 0; if (looked > .7) { F.dewed = 1; U.say('There is a dark line through the wet grass, and you are standing at the end of it. So that is how it begins.'); }
});
root.Prints = { step, soft, mesh, get count() { let n = 0; for (let i = 0; i < N; i++) if (now() - A[i * 16 + 3] < 9) n++; return n; } };
})(typeof window !== 'undefined' ? window : globalThis);
