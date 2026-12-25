/* The printing press: sky, sea, everything solid, lights, and the dark key lines that hold it together. */
(function (root) {
'use strict';
const T = root.THREE, { U, HEAD, hex } = root.Hue, S = root.Sail, W = root.World;
const keep = { blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, transparent: true, depthWrite: false };

/* ---------- waves: the same sum here and in the shader, so the boat rides on what you see ---------- */
const WAVES = [[25, 0, .5], [14.5, .5, .27], [8.6, -.42, .15], [5.1, .85, .08]].map(([len, turn, high]) => ({ k: S.TAU / len, turn, high, w: Math.sqrt(9.81 * S.TAU / len) * .8 }));
const waveU = { uW: { value: WAVES.map(() => new T.Vector4()) }, uSea: { value: .5 } };
function waveSet(from, speed) { WAVES.forEach((w, i) => { const a = from + Math.PI + w.turn; w.x = Math.sin(a) * w.k; w.z = -Math.cos(a) * w.k; waveU.uW.value[i].set(w.x, w.z, w.w, w.high); }); waveU.uSea.value = S.clamp((speed - 1) / 9, .06, 1) * 1.15; }
function wave(x, z, t, calm = 1) { let h = 0, dx = 0, dz = 0; const m = waveU.uSea.value * calm; for (const w of WAVES) { const p = x * w.x + z * w.z - t * w.w; h += Math.sin(p) * w.high; const c = Math.cos(p) * w.high; dx += c * w.x; dz += c * w.z; } return [h * m, dx * m, dz * m]; }

const seaU = { uMap: { value: null }, uWind: { value: new T.Vector4(0, 5, 0, 0) }, uTide: { value: new T.Vector3(0, 0, 0) }, uEye: { value: new T.Vector3() }, uSpot: { value: new T.Vector3(0, 0, 0) } };
const SEA_V = `uniform sampler2D uMap; uniform vec4 uW[4]; uniform float uSea; varying vec3 vP; varying float vCalm; uniform float uT;
void main(){ vec4 w=modelMatrix*vec4(position,1.); vec2 uv=w.xz/${(W.HALF * 2).toFixed(1)}+.5; vec4 m=texture2D(uMap,uv); float inn=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.); vCalm=mix(1.,m.g,inn); float sh=mix(1.,smoothstep(.5,-4.,m.r),inn); float h=0.; for(int i=0;i<4;i++) h+=sin(w.x*uW[i].x+w.z*uW[i].y-uT*uW[i].z)*uW[i].w; float d=distance(w.xz,cameraPosition.xz); w.y+=h*uSea*mix(.35,1.,vCalm)*mix(.3,1.,sh)*smoothstep(420.,120.,d); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const SEA_F = HEAD + `uniform sampler2D uMap; uniform vec4 uW[4]; uniform float uSea; uniform vec4 uWind; uniform vec3 uTide,uSpot; varying vec3 vP; varying float vCalm;
float gust(vec2 p){ if(uWind.z<=0.) return 0.; float s=sin(uWind.x),c=cos(uWind.x),v=uWind.y*.9*uG; float a=-p.x*s+p.y*c-v,b=p.x*c+p.y*s; float n=vn(vec2(a/62.+40.,b/88.+7.))*.72+vn(vec2(a/25.+9.,b/34.+71.))*.28; return smoothstep(.5,.78,n); }
void main(){
  vec2 p=vP.xz; vec3 V=cameraPosition-vP; float D=length(V); V/=D; float px=max(length(dFdx(p)),length(dFdy(p)));
  vec2 uv=p/${(W.HALF * 2).toFixed(1)}+.5; vec4 m=texture2D(uMap,uv); float inn=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.); float land=mix(-12.,m.r,inn), calm=mix(1.,m.g,inn);
  float g=gust(p)*uWind.z*calm; vec2 n=vec2(0.); float h=0.;
  for(int i=0;i<4;i++){ float ph=p.x*uW[i].x+p.y*uW[i].y-uT*uW[i].z; float f=1.-smoothstep(.25,1.1,px*length(uW[i].xy)); h+=sin(ph)*uW[i].w; n+=cos(ph)*uW[i].w*uW[i].xy*f; } n*=uSea*mix(.35,1.,calm);
  vec2 dw=vec2(-sin(uWind.x),cos(uWind.x)), cw=vec2(-dw.y,dw.x); vec2 q=vec2(dot(p,dw),dot(p,cw));
  float rip=1.-smoothstep(.12,.7,px); float r1=vn(vec2(q.x*1.15-uT*1.4,q.y*.42)),r2=vn(vec2(q.x*2.6-uT*2.1,q.y*.9)+31.); n+=dw*((r1-.5)*.34+(r2-.5)*.2*rip)*mix(.3,1.,calm)*(.55+.6*g)+cw*(vn(q*.7+uT*.35)-.5)*.16*calm;
  vec3 N=normalize(vec3(-n.x,1.,-n.y)); float ca=max(dot(N,V),0.), F=pow(1.-ca,3.2); vec3 R=reflect(-V,N); R.y=abs(R.y);
  /* three flat blues, and the sky lying on the water where you look along it */
  float t=F*1.15+(r1-.5)*.16*(1.-smoothstep(60.,300.,D))+h*.05-g*.2; vec3 up=mix(c_light,sky(normalize(R),1.),.55);
  vec3 c=mix(c_deep,c_sea,edge(.15,t)); c=mix(c,mix(c_sea,up,.55),edge(.36,t)); c=mix(c,up,edge(.58,t)); c=mix(c,mix(c_sea,up,.72),smoothstep(150.,560.,D)*.8);
  /* a gust: a dark patch with short strokes in it */ float gp=edge(.34,g+(r1-.5)*.12); c=mix(c,c_deep*.82,gp*.62*(1.-smoothstep(500.,800.,D)*.5)); float st=edge(.66,vn(vec2(q.x*2.2-uT*2.8,q.y*.5)+9.))*rip*gp; c=mix(c,c_light,st*.35);
  /* shallow water */ float sh=smoothstep(-5.,-1.2,land); c=mix(c,mix(c_shoal,up,F*.6),edge(.45,sh+(r1-.5)*.14)*.8); 
  /* crests, drawn as short pale strokes */ float cr=edge(.34,h*(.6+uSea)*mix(.4,1.,calm)+(vn(vec2(q.x*.5-uT*.7,q.y*.16)+50.)-.5)*.95-.12+g*.12); float cut1=edge(.6,vn(vec2(q.x*2.6-uT*3.,q.y*.55)+5.)*.75+vn(q*1.7+3.)*.25); c=mix(c,c_foam,cr*cut1*(1.-smoothstep(.2,1.4,px))*(.25+.55*smoothstep(.1,.8,uSea))*(1.-uNight*.35));
  /* the stream: long pale threads that move with it */ if(uTide.x!=0.){ float a=exp(-pow((p.y-uTide.z)/40.,2.))*smoothstep(330.,170.,abs(p.x-uTide.y)); vec2 s=vec2((p.x-uTide.x*uG)*.045,p.y*.5+sin(p.x*.05+uT*.2)*.4); float q0=vn(s)*.7+vn(s*vec2(2.1,2.)+9.)*.3; float gm=length(vec2(dFdx(q0),dFdy(q0)))/max(px,1e-4), hw=max(.13,px*.8)*max(gm,.004); float th=(1.-smoothstep(hw*.6,hw,abs(q0-.63)))*step(.12,a)*(1.-smoothstep(.8,3.5,px)); c=mix(c,c_foam,th*(.3+.45*a)); }
  /* foam where the sea meets the rocks */ float w0=land+h*.35*uSea+sin(uT*1.1+p.x*.3+p.y*.2)*.12; float fo=edge(-.75,w0+(vn(p*.9)-.5)*.7)*step(-3.,land); c=mix(c,c_foam,fo*.9);
  /* every light lays a broken path of flat dashes on the water */ for(int i=0;i<18;i++){ if(uL[i].w<=0.) continue; vec3 L=uL[i].xyz-vP; float d=length(L); L/=d; vec3 H=normalize(L+V); vec2 k=H.xz/max(H.y,.02)-N.xz/N.y; float s=length(k*vec2(1.)); float w=.055+.035*uSea; float reach=smoothstep(520.*uL[i].w,60.,d); float a=(1.-smoothstep(w*.8,w,s))*reach; float b=(1.-smoothstep(w*2.2,w*2.6,s))*reach*.4; c=mix(c,uLC[i],clamp(max(a,b),0.,1.)*uL[i].w*(.35+.65*uNight)); }
  /* where to go: a quiet ring on the water */ if(uSpot.z>0.){ float d=abs(distance(p,uSpot.xy)-uSpot.z); float w=max(.22,px*1.1); float dash=step(.45,fract(atan(p.y-uSpot.y,p.x-uSpot.x)*5.73+uT*.12)); c=mix(c,vec3(1.,.86,.45),(1.-smoothstep(w*.6,w,d))*dash*.9); }
  float hz=smoothstep(uFar*.35,uFar*1.15,D); c=mix(c,mix(c_haze,c_low,.45),hz*.75); c=mix(c,c_haze,uFog*(1.-exp(-D*.011))); gl_FragColor=vec4(c,.1); }`;
/* ---------- everything solid ---------- */
const SOLID_V = `attribute vec3 col; attribute vec2 kind; varying vec3 vC,vN,vP; varying vec2 vK; uniform float uSway,uT;
void main(){ vec4 q=vec4(position,1.); vec3 n=normal;
#ifdef USE_INSTANCING
 q=instanceMatrix*q; n=mat3(instanceMatrix)*n;
#endif
 vec4 w=modelMatrix*q; vC=col; vK=kind; vN=normalize(mat3(modelMatrix)*n); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
/* kind.x: 0 plain, 1 land (coloured by height and slope), 2 gives light. kind.y: a number of its own, so that the key line knows where one thing ends */
const SOLID_F = HEAD + `varying vec3 vC,vN,vP; varying vec2 vK; uniform float uGlow,uSee; uniform vec4 uPaint;
void main(){
  vec3 N=normalize(vN)*(gl_FrontFacing?1.:-1.), c=vC; float D=distance(vP,cameraPosition); float n=vn(vP.xz*.35+vP.y*.4)*.6+vn(vP.xz*1.1+vP.y)*.4;
  if(vK.x>.5&&vK.x<1.5){ float slope=1.-N.y; vec3 rock=vec3(.60,.56,.55),top=vC; c=mix(top,rock,edge(.27,slope+(n-.5)*.2)); c=mix(vec3(.78,.72,.60),c,edge(1.15,vP.y+(n-.5)*.9)); c=mix(c,rock*.72,edge(.62,vn(vec2(vP.x*.12+vP.z*.1,vP.y*.55))+slope*.18-.05)*step(.27,slope)*.55); c*=mix(.62,1.,edge(.35,vP.y+(n-.5)*.4)); }
  float L=dot(N,normalize(vec3(uSun.x,max(uSun.y,.22),uSun.z)))*.62+N.y*.34; float s=edge(.16,L+(n-.5)*.16*step(.5,vK.x)); float s2=edge(.62,L+(n-.5)*.2*step(.5,vK.x));
  vec3 lit=c*c_air; vec3 o=mix(lit*c_shade*1.05,lit,s); o=mix(o,min(lit*1.13+.02,1.),s2*(1.-uNight));
  /* lamplight on things nearby */ float w=0.; vec3 lc=vec3(0.); for(int i=0;i<18;i++){ if(uL[i].w<=0.) continue; vec3 l=uL[i].xyz-vP; float d=length(l); if(d>44.) continue; float a=(dot(N,l/d)*.5+.5)*uL[i].w/(1.+d*d*.012); lc+=uLC[i]*a; w+=a; } float wl=smoothstep(.16,.26,w)*.42+smoothstep(.42,.55,w)*.42; if(w>0.) o=mix(o,c*(lc/w)*1.15,wl*(.25+.75*uNight));
  if(vK.x>1.5) o=mix(o,c,clamp(uGlow,0.,1.));
  float hz=smoothstep(uFar*.1,uFar*.95,D); o=mix(o,c_haze,hz*.72*(1.-uNight*.25)); o=mix(o,c_haze,uFog*(1.-exp(-D*.011))); gl_FragColor=vec4(o,vK.y); }`;
const SKY_F = HEAD + `varying vec3 vP; void main(){ vec3 d=normalize(vP-cameraPosition); vec3 c=sky(d,0.); float k=clouds(d); float e=d.y; float a=edge(.58,k)*uCloud, b=edge(.70,k)*uCloud; vec3 cc=mix(c_low,c_haze,.4); c=mix(c,mix(c,cc,.5),a*smoothstep(.0,.06,e)); c=mix(c,mix(cc,c_light,.25),b*smoothstep(.0,.06,e)*.75);
  vec3 sd=normalize(uSun); float s=acos(clamp(dot(d,sd),-1.,1.)); c=mix(c,vec3(1.,.93,.72),(1.-smoothstep(.052,.054,s))*uSunUp); c=mix(c,c_low,(1.-smoothstep(.05,.2,s))*.4*uSunUp);
  /* a moon, and stars that come out one after another */ vec3 md=normalize(vec3(.55,.42,-.72)); float mo=acos(clamp(dot(d,md),-1.,1.)); vec3 md2=normalize(vec3(.535,.432,-.72)); float mo2=acos(clamp(dot(d,md2),-1.,1.)); float cr=(1.-smoothstep(.034,.0355,mo))*smoothstep(.031,.0325,mo2); c=mix(c,vec3(.98,.95,.84),cr*smoothstep(.25,.7,uNight)); 
  if(uNight>.05&&e>.02){ vec2 q=vec2(atan(d.x,-d.z)*13.,asin(d.y)*13.); vec2 i=floor(q); float r=hh(i+200.); vec2 o=vec2(hh(i+31.),hh(i+77.))*.7+.15; float z=length((q-i-o)*vec2(cos(asin(d.y)),1.)); float sz=.016+.03*pow(hh(i+5.),6.); c=mix(c,vec3(.95,.95,.88),(1.-smoothstep(sz*.7,sz,z))*step(.45,r)*smoothstep(r*.8,r*.8+.2,uNight)*(1.-a*.9)*smoothstep(.02,.12,e)); }
  c=mix(c,c_haze,uFog*(1.-smoothstep(.05,.7,e))*.95); gl_FragColor=vec4(c,0.); }`;
const PLAIN_V = `varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; gl_Position.z=gl_Position.w*.99999; }`;

/* lines, paper and a little of the wood */
const POST_F = `precision highp float; varying vec2 vU; uniform sampler2D tC; uniform highp sampler2D tD; uniform vec2 uR; uniform float uLine,uNear,uFarC,uT2; uniform vec3 c_ink; 
float lin(float z){ return uNear*uFarC/(uFarC-z*(uFarC-uNear)); }
float hs(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); } float vs(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
void main(){ vec4 c=texture2D(tC,vU); float z=lin(texture2D(tD,vU).r); vec2 e=uLine/uR; float k=0.;
  float zn=z,ia=c.a; float dm=0.; for(int i=0;i<4;i++){ vec2 o=i==0?vec2(e.x,0.):i==1?vec2(-e.x,0.):i==2?vec2(0.,e.y):vec2(0.,-e.y); float a=texture2D(tC,vU+o).a, b=lin(texture2D(tD,vU+o).r); float hi=max(a,c.a); if(hi>.15) k=max(k,smoothstep(.006,.02,abs(a-c.a))); dm+=b-z; zn=min(zn,b); }
  if(c.a>.15) k=max(k,smoothstep(.045,.11,abs(dm)/z-.02)); k*=mix(1.,.0,smoothstep(300.,1100.,zn)); 
  vec3 o=mix(c.rgb,c_ink,k*.92); vec2 q=vU*uR; float grain=vs(q*vec2(.012,.42))*.6+vs(q*vec2(.05,1.1))*.4, sp=hs(floor(q*.8)); o*=1.+(grain-.5)*.075; o=mix(o,vec3(.93,.93,.88),step(.988,sp)*.10*smoothstep(.25,.7,dot(o,vec3(.33)))); gl_FragColor=vec4(o,1.); }`;

class Press {
  constructor(canvas) {
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); if (!r.capabilities.isWebGL2) throw new Error('needs WebGL2');
    r.outputColorSpace = T.LinearSRGBColorSpace; r.toneMapping = T.NoToneMapping; T.ColorManagement.enabled = false; r.autoClear = false; this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(48, 1, .4, 3000); this.scale = 1;
    const sky = new T.Mesh(new T.SphereGeometry(2600, 32, 20), new T.ShaderMaterial({ uniforms: U, vertexShader: PLAIN_V, fragmentShader: SKY_F, side: T.BackSide, depthWrite: false })); sky.frustumCulled = false; sky.renderOrder = -10; this.sky = sky; this.scene.add(sky);
    /* the sea: rings round the eye, fine near and coarse far away */ const rings = [], n = 150; for (let i = 0; i < 118; i++) rings.push(i < 40 ? 2 + i * 1.3 : 54 * Math.pow(1.0525, i - 40)); const pos = [0, 0, 0], idx = []; for (const q of rings) for (let j = 0; j < n; j++) pos.push(Math.sin(j / n * S.TAU) * q, 0, Math.cos(j / n * S.TAU) * q); for (let j = 0; j < n; j++) idx.push(0, 1 + j, 1 + (j + 1) % n); for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < n; j++) { const a = 1 + i * n + j, b = 1 + i * n + (j + 1) % n; idx.push(a, a + n, b, b, a + n, b + n); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); this.sea = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { ...U, ...waveU, ...seaU }, vertexShader: SEA_V, fragmentShader: SEA_F, side: T.DoubleSide })); this.sea.frustumCulled = false; this.scene.add(this.sea);
    this.postU = { tC: { value: null }, tD: { value: null }, uR: { value: new T.Vector2() }, uLine: { value: 1.2 }, uNear: { value: .4 }, uFarC: { value: 3000 }, uT2: { value: 0 }, c_ink: U.c_ink };
    this.post = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: this.postU, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: POST_F, depthTest: false, depthWrite: false })); this.post.frustumCulled = false; this.postScene = new T.Scene(); this.postScene.add(this.post); this.flat = new T.Camera();
  }
  solid(opt = {}) { return new T.ShaderMaterial({ uniforms: { ...U, uGlow: { value: opt.glow ?? 0 }, uSee: { value: 1 }, uSway: { value: 0 }, uPaint: { value: new T.Vector4() } }, vertexShader: SOLID_V, fragmentShader: SOLID_F, side: opt.both ? T.DoubleSide : T.FrontSide }); }
  size(w, h) { this.w = w; this.h = h; const px = Math.min(root.devicePixelRatio || 1, 2, Math.sqrt(3.4e6 / (w * h))) * this.scale, W0 = Math.max(2, Math.round(w * px)), H0 = Math.max(2, Math.round(h * px)); this.r.setPixelRatio(1); this.r.setSize(W0, H0, false); this.r.domElement.style.width = w + 'px'; this.r.domElement.style.height = h + 'px'; if (this.rt) { this.rt.depthTexture.dispose(); this.rt.dispose(); } const rt = this.rt = new T.WebGLRenderTarget(W0, H0, { samples: 4, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); rt.depthTexture = new T.DepthTexture(W0, H0, T.UnsignedIntType); this.postU.tC.value = rt.texture; this.postU.tD.value = rt.depthTexture; this.postU.uR.value.set(W0, H0); this.postU.uLine.value = Math.max(1, .95 * px); U.uPx.value = px; this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  /* heights and shelter as a picture the sea can read */
  map(shelter) { const n = 512, H = W.bake(), d = new Float32Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, x = (i + .5) * W.HALF * 2 / n - W.HALF, z = (j + .5) * W.HALF * 2 / n - W.HALF; d[k * 4] = H[k]; d[k * 4 + 1] = shelter ? shelter.at(x, z) : 1; } const half = new Uint16Array(d.length); for (let i = 0; i < d.length; i++) half[i] = T.DataUtils.toHalfFloat(d[i]); const t = new T.DataTexture(half, n, n, T.RGBAFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; if (seaU.uMap.value) seaU.uMap.value.dispose(); seaU.uMap.value = t; }
  draw() { const c = this.cam; this.sky.position.copy(c.position); this.sea.position.set(c.position.x, 0, c.position.z); const r = this.r; r.setRenderTarget(this.rt); r.clear(true, true, true); r.render(this.scene, c); r.setRenderTarget(null); r.render(this.postScene, this.flat); }
}
root.Print = { Press, wave, waveSet, seaU, waveU, keep, SOLID_V, SOLID_F, hex };
})(globalThis);
