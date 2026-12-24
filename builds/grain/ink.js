/* The look: a coloured wood engraving. One material for everything. Lines follow the grain of each surface; light thins them, shade thickens them. */
(function (root) {
'use strict';
const T = root.THREE;
const WOOD = 0, RINGS = 1, STONE = 2, CLOTH = 3, METAL = 4, GROUND = 5, WALL = 6, SHINGLE = 7;
const U = {
  uTime: { value: 0 }, uPitch: { value: 4.6 }, uSun: { value: new T.Vector3(.5, .7, .4) }, uSunI: { value: 1 }, uAmb: { value: .34 }, uDay: { value: 1 }, uDusk: { value: 0 },
  uP: { value: [0, 1, 2, 3, 4].map(() => new T.Vector4(0, -50, 0, 1)) }, uPI: { value: [0, 0, 0, 0, 0] },
  uShade: { value: null }, uShadeM: { value: new T.Matrix4() }, uShadeOn: { value: 0 }, uSight: { value: 0 }, uSharp: { value: 1 },
  uFog: { value: new T.Vector3(.93, .9, .82) }, uFogR: { value: new T.Vector2(14, 70) }, uLand: { value: null }, uSteps: { value: null }, uBox: { value: new T.Vector4(-16, -14, 32, 32) }, uFlash: { value: 0 },
};
const NOISE = `
float h1(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
vec2 h2(vec2 p){ return vec2(h1(p),h1(p+17.17)); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return vn(p)*.6+vn(p*2.1+7.)*.27+vn(p*4.3+3.)*.13; }`;
const LINES = `
uniform float uPitch;
/* ink cover of an engraved line pattern: G is the coordinate across the lines, px its change per pixel, t the wanted darkness */
float cut(float G,float px,float t){
  px=max(px,1e-6); float re=clamp(length(vec2(dFdx(G),dFdy(G))),px*.3,px*2.2); float L=log2(1./(px*uPitch)), l0=floor(L), a=L-l0, s=smoothstep(.05,.95,a), k=exp2(l0), u=G*k, aa=re*k;
  float d=abs(fract(u)-.5), e=.5-d, w0=t/(2.+2.*s), w1=w0*s;
  float c0=smoothstep(w0+aa*.6,w0-aa*.6,e)*min(1.,w0*2./aa+.15), c1=s<.02?0.:smoothstep(w1+aa*.6,w1-aa*.6,d)*min(1.,w1*2./aa);
  float c=max(c0,c1); c=mix(c,1.,smoothstep(.86,.99,t)); c=mix(c,0.,1.-smoothstep(.02,.1,t)); return mix(c,t,smoothstep(.34,.75,aa)); }`;
const VERT = `
attribute vec3 g; attribute vec3 col; attribute vec4 k;
varying vec3 vG; varying vec3 vC; varying vec4 vK; varying vec3 vN; varying vec3 vW; varying float vZ; varying vec4 vS; uniform mat4 uShadeM; uniform float uSwell; uniform float uOut;
void main(){ vG=g; vC=col; vK=k; vec3 q=position+normal*(uSwell*k.z+uOut); vec4 w=modelMatrix*vec4(q,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vec4 v=viewMatrix*w; vZ=-v.z; vS=uShadeM*vec4(w.xyz+vN*.05,1.); gl_Position=projectionMatrix*v; }`;
const FRAG = `
varying vec3 vG; varying vec3 vC; varying vec4 vK; varying vec3 vN; varying vec3 vW; varying float vZ; varying vec4 vS;
uniform float uFill,uTime,uSunI,uAmb,uDay,uDusk,uSight,uShadeOn,uSharp,uGlow,uOut,uFlash,uGold; uniform vec3 uSun,uFog; uniform vec4 uP[5]; uniform float uPI[5]; uniform sampler2D uShade,uLand,uSteps; uniform vec2 uFogR; uniform vec4 uBox; uniform vec3 uTint;
${NOISE}${LINES}
float sun(){ if(uShadeOn<.5) return 1.; vec3 p=vS.xyz/vS.w*.5+.5; if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.) return 1.; float s=0.; for(int i=0;i<4;i++){ vec2 o=vec2(float(i&1)-.5,float(i>>1)-.5)*.0011; s+=step(p.z-.0018,texture2D(uShade,p.xy+o).r); } return s*.25; }
void main(){
  float ty=floor(vK.x+.5), wear=vK.y, gloss=ty>3.5&&ty<4.5?vK.z:0., emit=vK.w; vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 paper=vC*uTint; vec3 V=normalize(cameraPosition-vW);
  float G=vG.x, extra=0., gap=0., gold=wear, cross=0., fair=0.; vec2 q=vG.xy; float base=length(vec2(dFdx(vG.x),dFdy(vG.x))), alt=length(vec2(dFdx(vG.y),dFdy(vG.y))), G2=vG.y;
  if(ty<.5){ /* wood: the lines run along the plank and swim round knots */
    float s=vG.z; G+=(fb(vec2(q.y*.9+s*9.,q.x*5.+s*3.))-.5)*.12+(vn(vec2(q.y*3.,q.x*16.+s))-.5)*.018;
    vec2 kp=vec2(q.x*2.2+s,q.y*.55+s*7.), ki=floor(kp), kf=fract(kp)-.5, ko=(h2(ki+3.)-.5)*.5; float kd=length((kf-ko)*vec2(1.,3.6)); if(h1(ki+9.)>.66){ G+=sign(kf.x-ko.x)*.055*exp(-kd*kd*22.); extra+=.35*smoothstep(.12,.02,kd); }
    extra+=(h1(vec2(s*7.1,2.))-.5)*.16;
  } else if(ty<1.5){ vec2 r=q+(vec2(vn(q*5.+vG.z),vn(q*5.+9.+vG.z))-.5)*.05; G=length(r); base=length(vec2(length(dFdx(q)),length(dFdy(q))))*.75; extra+=.1; }
  else if(ty<2.5){ G+=(fb(q*2.4+vG.z)-.5)*.16; extra+=(fb(q*3.+vG.z*5.)-.5)*.35; }
  else if(ty<3.5){ cross=1.; fair=max(0.,-vG.z); if(vG.z>.01){ float fo=vn(vec2(vG.y*70.+vG.x*2.,vG.x*3.1)), f2=vn(vec2(vG.y*150.,vG.x*1.4+5.)); extra+=vG.z*((fo-.5)*.95+(f2-.5)*.4); G+=vG.z*(fo-.5)*.05; } }
  else if(ty<4.5){ extra-=.05; }
  else if(ty<5.5){ /* the ground: paths, cobbles, rubble, grass */
    vec2 uv=(vW.xz-uBox.xy)/uBox.zw; vec4 l=texture2D(uLand,uv); float st=texture2D(uSteps,uv).r; q=vW.xz; vec2 dx=dFdx(q),dy=dFdy(q); base=length(vec2(length(dx),length(dy)))*.6;
    float path=l.r, d=l.g*6.; float field=q.y*.8+q.x*.25+(fb(q*.42)-.5)*1.5+(vn(q*3.1)-.5)*.05; G=mix(field,d*1.0+(fb(q*1.7)-.5)*.12,smoothstep(.15,.6,path)); wear=max(path*.85,st); gold=max(path*path*.75,st*1.1); extra+=.13-.05*max(path,st)+(fb(q*1.9)-.5)*.46+.3*smoothstep(.80,.86,vn(q*13.))*(1.-path); paper*=1.+.07*max(path,st);
    if(l.b>.3){ vec2 cp=q*2.7, ci=floor(cp), best=vec2(9.), id=vec2(0.); float d2=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(float(x),float(y)), c=ci+o, r=c+.5+(h2(c)-.5)*.62-cp; float m=dot(r,r); if(m<dot(best,best)){ d2=length(best); best=r; id=c; } else if(m<d2*d2) d2=sqrt(m); }
      float r=length(best), edge=d2-r, on=smoothstep(.3,.6,l.b); float an=h1(id)*3.1; G=mix(G,dot(best,vec2(cos(an),sin(an)))/2.7+r*r*.12,on); gap=max(gap,on*(1.-smoothstep(.05,.13,edge))); extra+=on*((h1(id+5.)-.5)*.28+dot(best,normalize(uSun.xz+.001))*.45-.1); vec3 cc=mix(vec3(.80,.78,.72),vec3(.70,.70,.70),h1(id+2.)); paper=mix(paper,cc,on*.8); n=normalize(n+vec3(-best.x,0.,-best.y)*on*.8); }
    if(l.a>.3){ float gr=smoothstep(.3,.7,l.a); vec2 b=q*vec2(7.,3.); G=mix(G,q.x+(vn(b)-.5)*.35,gr); paper=mix(paper,vec3(.66,.72,.46),gr); extra+=gr*.12*(vn(q*9.)-.3); }
  }
  else if(ty<6.5){ /* a wall of rough stones */
    float H=.34, yy=q.y/H+(vn(vec2(q.x*.5,vG.z))-.5)*.25, r=floor(yy), fy=fract(yy); float W=.62, xx=q.x/W+h1(vec2(r,vG.z))*7., c=floor(xx), fx=fract(xx), j=(h1(vec2(c,r))-.5)*.5, jn=(h1(vec2(c+1.,r))-.5)*.5; float left=j,right=1.+jn; if(fx<left){ c-=1.; right=left; left=(h1(vec2(c,r))-.5)*.5-1.; } else if(fx>right){ c+=1.; left=right; right=2.+(h1(vec2(c+1.,r))-.5)*.5; }
    vec2 p=vec2((fx-left)*W,fy*H), sz=vec2((right-left)*W,H); vec2 id=vec2(c,r); float w=(fb(q*7.)-.5)*.03; vec2 e2=min(p,sz-p)+w; float rr=.07; vec2 cn=max(vec2(rr)-e2,0.); float e=min(min(e2.x,e2.y),rr-length(cn)); gap=1.-smoothstep(.008,.024,e);
    float an=(h1(id+4.)-.5)*1.1; vec2 ctr=p-sz*.5; G=ctr.y*cos(an)+ctr.x*sin(an)+(fb(q*4.+h1(id)*9.)-.5)*.09; G2=ctr.x+(fb(q*4.)-.5)*.05; cross=.7; extra+=(h1(id+8.)-.5)*.34+.45*smoothstep(.09,.0,e)*smoothstep(.1,-.1,ctr.y)-.2*smoothstep(.09,.0,e)*smoothstep(-.05,.12,ctr.y); base=max(base,length(vec2(dFdx(vG.y),dFdy(vG.y)))); paper*=.9+.2*h1(id+1.); }
  else { /* split shingles, laid in rows */
    float H=.26, yy=q.y/H, r=floor(yy), fy=fract(yy), W=.2, xx=q.x/W+h1(vec2(r,vG.z))*5., c=floor(xx), fx=fract(xx); vec2 id=vec2(c,r); float low=.05+.12*h1(id); G=q.x+(fb(vec2(q.y*2.+c,q.x*9.+r))-.5)*.03; gap=max(1.-smoothstep(.02,.07,min(fx,1.-fx)),1.-smoothstep(low,low+.09,fy)); extra+=(h1(id+3.)-.5)*.42+.35*smoothstep(.75,1.,fy); paper*=.86+.28*h1(id+6.); }
  float sh=uSunI>.01?sun():0., nl=max(dot(n,uSun),0.); float lum=uAmb*(.72+.28*n.y)+uSunI*nl*sh*.8+uFill*uAmb*(.35+.65*max(dot(n,V),0.)); float warm=0.;
  for(int i=0;i<5;i++){ vec3 d=uP[i].xyz-vW; float r=length(d), a=uPI[i]*(1./(1.+r*r/(uP[i].w*uP[i].w)))*(.35+.65*max(dot(n,d/r),0.)); lum+=a; warm+=a; }
  vec3 Hh=normalize(uSun+V); float sp=pow(max(dot(n,Hh),0.),24.)*uSunI*sh+pow(max(dot(n,V),0.),6.)*.25; if(gloss>0.){ float band=.5+.5*sin(dot(reflect(-V,n),vec3(3.,9.,2.))); extra+=gloss*(.42-.75*band*band-sp*.9); }
  lum=max(0.,lum)*(1.+.25*fair)+fair*.30*uDay*max(dot(n,V),0.); cross*=1.-fair*.6; float t=clamp(1.-pow(lum,.72)*1.03+extra*.75*(.35+.65*smoothstep(0.,.35,lum)),0.,1.); t=mix(t,max(t,.5+.35*t),uSight);
  float dim=1.-lum; vec3 night=vec3(.62,.74,.98); vec3 lit=mix(night,vec3(1.),clamp(uDay+warm*1.5,0.,1.)); lit=mix(lit,vec3(1.,.83,.62),clamp(warm*1.1,0.,.75)); lit*=mix(vec3(1.),vec3(1.05,.86,.72),uDusk*sh*nl); paper*=lit; paper*=mix(.62+.38*smoothstep(0.,.5,lum),1.,uDay*.6);
  vec3 ink=mix(vec3(.115,.100,.088),vC*uTint*.2,.45); ink=mix(ink,vC*uTint*.42,fair*.75); ink*=mix(vec3(.62,.72,1.),vec3(1.),clamp(uDay+warm,0.,1.));
  float px=base; float c=max(cut(G,px,t),gap*.96); if(cross>0.&&t>.5) c=max(c,cut(G2,max(alt,px*.5),(t-.5)*1.3*cross));
  if(uOut>0.) c=1.;
  vec3 o=mix(paper,ink,c);
  /* what practice has left behind */
  float fl=.62+.38*sin(vG.y*5.+(ty>4.5&&ty<5.5?(vW.x+vW.z)*2.:0.)-uTime*2.2); float gl=clamp(gold*1.25*uGold,0.,1.)*.74*uSight*uSharp; o=mix(o,o*vec3(.34,.36,.46),uSight*.8); o+=vec3(1.,.70,.27)*gl*(cut(G+.013,px*.8,1.-gl*.75)*-1.+1.)*fl*1.25;
  o=mix(o,mix(vec3(1.,.72,.30),vec3(1.,.95,.78),clamp(emit-1.,0.,1.)),clamp(emit,0.,1.)*(1.-c*.5)); o+=uGlow*vec3(.9,.62,.22)*(1.-c);
  float f=smoothstep(uFogR.x,uFogR.y,vZ)*.85; o=mix(o,mix(uFog,uFog*.35,uSight*.8),f*(1.-clamp(emit,0.,1.))); gl_FragColor=vec4(o+uFlash,1.); }`;
const made = [];
/* opts.tint multiplies the paper, opts.swell thickens along normals (times k.z), opts.out draws an outline shell */
function material(opts = {}) {
  const m = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...U, uTint: { value: new T.Color(1, 1, 1) }, uSwell: { value: opts.swell || 0 }, uGlow: { value: 0 }, uFill: { value: opts.fill || 0 }, uGold: { value: opts.gold === undefined ? 1 : opts.gold }, uOut: { value: opts.out || 0 } }, side: opts.out ? T.BackSide : opts.both ? T.DoubleSide : T.FrontSide });
  made.push(m); return m;
}
const main = material();

/* ---------- the sky ---------- */
const sky = new T.Mesh(new T.SphereGeometry(90, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { ...U, uTop: { value: new T.Color() }, uLow: { value: new T.Color() }, uInk: { value: new T.Color() }, uSunAt: { value: new T.Vector3() }, uMoon: { value: 0 } },
  vertexShader: 'varying vec3 vD; void main(){ vD=normalize(position); vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
  fragmentShader: `varying vec3 vD; uniform vec3 uTop,uLow,uInk,uSunAt; uniform float uTime,uDay,uSight,uMoon; ${NOISE}${LINES}
  void main(){ vec3 d=normalize(vD); float el=asin(clamp(d.y,-1.,1.)); vec2 p=d.xz/(abs(d.y)+.28); float cl=fb(p*1.3+vec2(uTime*.006,0.)), c2=fb(p*3.1-vec2(uTime*.01,2.)); float cloud=smoothstep(.47,.72,cl+.22*(c2-.5)); vec3 paper=mix(uLow,uTop,smoothstep(0.,1.05,el)); float sd=acos(clamp(dot(d,uSunAt),-1.,1.));
    float G=el*4.+(cl-.5)*.55*cloud; float px=length(vec2(dFdx(el),dFdy(el)))*4.; float t=mix(.30,.12,uDay)+smoothstep(-.02,1.3,el)*.42*mix(1.6,1.,uDay); t=mix(t,mix(.42,.03,smoothstep(.55,.8,cl+.2*(c2-.5))),cloud*.85); t*=smoothstep(.03,.5,sd)*.8+.2; float c=cut(G,px,clamp(t,0.,.93)); vec3 o=mix(paper,uInk,c);
    float disc=smoothstep(.047,.043,sd); o=mix(o,mix(vec3(1.,.96,.86),vec3(.93,.95,1.),uMoon),disc); if(uMoon>.5&&sd<.05){ o*=1.-.18*smoothstep(.5,.62,fb(d.xy*60.)); }
    vec2 s=vec2(atan(d.z,d.x)*40.,el*44.), si=floor(s); float st=h1(si); if(uDay<.4&&st>.93&&el>.05){ vec2 f=fract(s)-.5-(h2(si)-.5)*.6; float a=length(f*vec2(cos(el),1.)); o=mix(o,vec3(1.,.97,.88),smoothstep(.11*(st-.9)*10.,.02,a)*(1.-cloud)*smoothstep(.4,.1,uDay)); }
    o=mix(o,o*vec3(.3,.32,.42),uSight*.85); gl_FragColor=vec4(o,1.); }` }));
sky.frustumCulled = false; sky.renderOrder = -10;

/* the hour of the day (0 to 24) sets sun, moon, sky and night */
const C = h => new T.Color(h), mixc = (a, b, x) => a.clone().lerp(b, x), sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const SK = { day: [C('#8fb7b9'), C('#f2ecd8'), C('#3d5a5e')], dusk: [C('#51618c'), C('#f3b77c'), C('#3a2f46')], night: [C('#16203a'), C('#3b4c74'), C('#070b16')] };
const light = { hour: 9, day: 1, dusk: 0 };
function hour(h) {
  h = ((h % 24) + 24) % 24; light.hour = h; const up = sm(5, 7.2, h) * (1 - sm(18, 20.4, h)), dusk = Math.max(sm(4.6, 6.2, h) * (1 - sm(6.4, 8.4, h)), sm(16.4, 18.6, h) * (1 - sm(19, 20.8, h))); light.day = up; light.dusk = dusk;
  const day = h > 5.4 && h < 19.6, a = day ? (h - 5.4) / 14.2 * Math.PI : ((h < 12 ? h + 24 : h) - 19.6) / 9.8 * Math.PI, el = Math.sin(a) * (day ? 1.02 : .85), az = Math.cos(a); U.uSun.value.set(az * .85, Math.max(.16, el), .52).normalize();
  U.uSunI.value = day ? .95 * sm(0, .3, Math.sin(a)) + .05 : .2 * sm(0, .3, Math.sin(a)); U.uAmb.value = .13 + .29 * up + .05 * dusk; U.uDay.value = up; U.uDusk.value = dusk;
  const s = sky.material.uniforms; s.uSunAt.value.copy(U.uSun.value); s.uMoon.value = day ? 0 : 1; [['uTop', 0], ['uLow', 1], ['uInk', 2]].forEach(([k, i]) => { s[k].value.copy(mixc(mixc(SK.night[i], SK.day[i], up), SK.dusk[i], dusk * .85)); });
  const f = s.uLow.value; U.uFog.value.set(f.r, f.g, f.b).multiplyScalar(.96);
}

/* ---------- shadows ---------- */
const shadeCam = new T.OrthographicCamera(-20, 20, 20, -20, 1, 80), shadeMat = new T.MeshBasicMaterial({ side: T.DoubleSide }); let shadeRT = null;
function shadows(renderer, scene, size = 1536) {
  if (!shadeRT) { shadeRT = new T.WebGLRenderTarget(size, size, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }); shadeRT.depthTexture = new T.DepthTexture(size, size, T.UnsignedIntType); U.uShade.value = shadeRT.depthTexture; }
  shadeCam.position.copy(U.uSun.value).multiplyScalar(40); shadeCam.up.set(0, 0, 1); shadeCam.lookAt(0, 0, 0); shadeCam.updateMatrixWorld(); U.uShadeM.value.multiplyMatrices(shadeCam.projectionMatrix, shadeCam.matrixWorldInverse);
  const old = scene.overrideMaterial, was = sky.visible, hid = []; sky.visible = false; scene.traverse(o => { if (o.userData.noShade && o.visible) { o.visible = false; hid.push(o); } }); scene.overrideMaterial = shadeMat; U.uShadeOn.value = 0; const sh = U.uShade.value; U.uShade.value = null; renderer.setRenderTarget(shadeRT); renderer.clear(); renderer.render(scene, shadeCam); renderer.setRenderTarget(null); U.uShade.value = sh; scene.overrideMaterial = old; sky.visible = was; hid.forEach(o => (o.visible = true)); U.uShadeOn.value = 1;
}

/* ---------- cutting blocks: collects pieces into one geometry ---------- */
const V = (x, y, z) => new T.Vector3(x, y, z); let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
class Block {
  constructor() { this.p = []; this.n = []; this.g = []; this.c = []; this.k = []; this.i = []; this.m = new T.Matrix4(); this.stack = []; }
  push(m) { this.stack.push(this.m.clone()); this.m.multiply(m); return this; } pop() { this.m = this.stack.pop(); return this; }
  at(x, y, z, ry = 0, rx = 0, rz = 0) { return this.push(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), V(1, 1, 1))); }
  vert(p, n, g, col, k) { const a = p.clone().applyMatrix4(this.m), b = n.clone().transformDirection(this.m); this.p.push(a.x, a.y, a.z); this.n.push(b.x, b.y, b.z); this.g.push(g[0], g[1], g[2]); this.c.push(col.r, col.g, col.b); this.k.push(k[0], k[1], k[2], k[3]); return this.p.length / 3 - 1; }
  /* four corners in order, with their grain coordinates */
  quad(a, b, c, d, ga, gb, gc, gd, col, k, s) { const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize(), v = [[a, ga], [b, gb], [c, gc], [d, gd]].map(([p, g]) => this.vert(p, n, [g[0], g[1], s], col, k)); this.i.push(v[0], v[1], v[2], v[0], v[2], v[3]); }
  /* o: col, type, wear, gloss, emit, along ('x','y','z'; the longest side by default), rough (corner jitter), skip (faces left out, e.g. '-y') */
  box(x, y, z, w, h, d, o = {}) {
    const col = C(o.col || '#d8c39a'), type = o.type === undefined ? WOOD : o.type, along = o.along || (w >= h && w >= d ? 'x' : h >= d ? 'y' : 'z'), j = o.rough || 0, k = [type, o.wear || 0, o.gloss || 0, o.emit || 0], s = o.seed === undefined ? rnd() : o.seed, off = rnd() * 9, P = [];
    for (let i = 0; i < 8; i++) P.push(V((i & 1 ? .5 : -.5) * w + (rnd() - .5) * j, (i & 2 ? .5 : -.5) * h + (rnd() - .5) * j, (i & 4 ? .5 : -.5) * d + (rnd() - .5) * j)); const face = (ax, name, ids) => {
      if (o.skip && o.skip.includes(name)) return; const end = ax === along, oth = ['x', 'y', 'z'].filter(q => q !== ax), across = end ? oth[0] : oth.find(q => q !== along), al = end ? oth[1] : along; const G = p => (end && type === WOOD ? [p[oth[0]] + w * .1, p[oth[1]] + h * .9] : [p[across] + off, p[al] + off]); const pts = ids.map(i => P[i]); const kk = end && type === WOOD ? [RINGS, k[1], k[2], k[3]] : k;
      this.push(new T.Matrix4().makeTranslation(x, y, z)); this.quad(pts[0], pts[1], pts[2], pts[3], G(pts[0]), G(pts[1]), G(pts[2]), G(pts[3]), col, kk, s); this.pop(); };
    face('z', '+z', [4, 5, 7, 6]); face('z', '-z', [1, 0, 2, 3]); face('x', '+x', [5, 1, 3, 7]); face('x', '-x', [0, 4, 6, 2]); face('y', '+y', [6, 7, 3, 2]); face('y', '-y', [0, 1, 5, 4]); return this; }
  /* a round thing standing on y, radius r0 at the foot and r1 at the top; o.lines 'round' puts lines round it, otherwise along it */
  rod(x, y, z, r0, r1, h, o = {}) {
    const col = C(o.col || '#cdb084'), type = o.type === undefined ? WOOD : o.type, N = o.sides || 10, s = rnd(), k = [type, o.wear || 0, o.gloss || 0, o.emit || 0], off = rnd() * 9, from = o.from || 0, to = o.to || Math.PI * 2; this.push(new T.Matrix4().makeTranslation(x, y, z)); const ids = [];
    for (let i = 0; i <= N; i++) { const a = from + (to - from) * i / N, c = Math.cos(a), q = Math.sin(a), n = V(c, (r0 - r1) / h, q).normalize(), u = a * (r0 + r1) / 2; const g0 = o.lines === 'round' ? [off, u] : [u + off, off], g1 = o.lines === 'round' ? [off + h, u] : [u + off, off + h]; ids.push([this.vert(V(c * r0, 0, q * r0), n, [g0[0], g0[1], s], col, k), this.vert(V(c * r1, h, q * r1), n, [g1[0], g1[1], s], col, k)]); }
    for (let i = 0; i < N; i++) this.i.push(ids[i][0], ids[i][1], ids[i + 1][1], ids[i][0], ids[i + 1][1], ids[i + 1][0]);
    for (const [on, yy, r, up] of [[o.cap !== false && r1 > .001, h, r1, 1], [o.foot, 0, r0, -1]]) { if (!on) continue; const kk = [type === WOOD ? RINGS : type, o.capWear === undefined ? k[1] : o.capWear, k[2], k[3]], cc = o.capCol ? C(o.capCol) : col, m = this.vert(V(0, yy, 0), V(0, up, 0), [.01, .01, s], cc, kk); let prev = null; for (let i = 0; i <= N; i++) { const a = from + (to - from) * i / N, v = this.vert(V(Math.cos(a) * r, yy, Math.sin(a) * r), V(0, up, 0), [Math.cos(a) * r, Math.sin(a) * r, s], cc, kk); if (prev !== null) up > 0 ? this.i.push(m, v, prev) : this.i.push(m, prev, v); prev = v; } }
    this.pop(); return this; }
  /* a profile [[r, y], …] turned round y */
  lathe(x, y, z, prof, o = {}) { let first = true; for (let i = 0; i + 1 < prof.length; i++) { const [r0, y0] = prof[i], [r1, y1] = prof[i + 1]; if (Math.abs(y1 - y0) < 1e-4) { continue; } this.rod(x, y + y0, z, r0, r1, y1 - y0, { ...o, cap: i + 2 === prof.length && o.cap !== false, foot: first && o.foot }); first = false; } return this; }
  /* a ready mesh with attributes position, normal, g, and a colour */
  add(geo, o = {}) { const K = o.keep && geo.attributes.k, n0 = this.p.length / 3, P = geo.attributes.position, N = geo.attributes.normal, A = geo.attributes.g, col = C(o.col || '#ddd'), k = [o.type === undefined ? CLOTH : o.type, o.wear || 0, o.gloss === undefined ? 1 : o.gloss, o.emit || 0]; for (let i = 0; i < P.count; i++) this.vert(V(P.getX(i), P.getY(i), P.getZ(i)), V(N.getX(i), N.getY(i), N.getZ(i)), A ? [A.getX(i), A.getY(i), A.itemSize > 2 ? A.getZ(i) : 0] : [P.getY(i), P.getX(i), 0], o.tint ? o.tint : geo.attributes.col ? new T.Color(geo.attributes.col.getX(i), geo.attributes.col.getY(i), geo.attributes.col.getZ(i)) : col, K ? [K.getX(i), K.getY(i), K.getZ(i), K.getW(i)] : k); const I = geo.index; if (I) for (let i = 0; i < I.count; i++) this.i.push(n0 + I.getX(i)); else for (let i = 0; i < P.count; i++) this.i.push(n0 + i); return this; }
  geometry() { const b = new T.BufferGeometry(), f = (n, a, s) => b.setAttribute(n, new T.Float32BufferAttribute(a, s)); f('position', this.p, 3); f('normal', this.n, 3); f('g', this.g, 3); f('col', this.c, 3); f('k', this.k, 4); b.setIndex(this.i); b.computeBoundingSphere(); return b; }
  mesh(mat = main) { return new T.Mesh(this.geometry(), mat); }
}
/* point lights: Ink.lamp(i, x, y, z, reach, strength) */
const lamp = (i, x, y, z, reach, strength) => { U.uP.value[i].set(x, y, z, reach); U.uPI.value[i] = strength; };
root.Ink = { WOOD, RINGS, STONE, CLOTH, METAL, GROUND, WALL, SHINGLE, U, material, main, sky, hour, light, shadows, Block, lamp, rnd, reseed: s => (seed = s), color: C };
})(typeof globalThis !== 'undefined' ? globalThis : this);
