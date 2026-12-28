/* The look: a painted valley. One material for nearly everything; each kind of surface (wood, stone, thatch, cloth, metal, ground, leaves) is painted by the same light: a warm sun, a blue sky, a green bounce from the grass, and lamps at night. */
(function (root) {
'use strict';
const T = root.THREE, V2 = (x, y) => new T.Vector2(x, y);
const WOOD = 0, RINGS = 1, STONE = 2, CLOTH = 3, METAL = 4, GROUND = 5, WALL = 6, SHINGLE = 7, LEAF = 8, FLAG = 9, THATCH = 10, GLASS = 11, BARK = 12, ROCK = 13, LAMPS = 8;

/* ---------- noise that repeats without a seam: r soft clouds, g fine streaks, b pebbles, a broad patches ---------- */
function noiseTile(N = 512) {
  const lat = (f, s) => { const a = new Float32Array(f * f); let x = s * 7919 + 13; for (let i = 0; i < a.length; i++) { x = (x * 16807) % 2147483647; a[i] = x / 2147483647; } return a; };
  const add = (out, f, amp, s) => { const L = lat(f, s), k = f / N; for (let j = 0; j < N; j++) { const v = j * k, y = v | 0, fy = v - y, sy = fy * fy * (3 - 2 * fy), a = y * f, b = ((y + 1) % f) * f; for (let i = 0; i < N; i++) { const u = i * k, x = u | 0, fx = u - x, sx = fx * fx * (3 - 2 * fx), x1 = (x + 1) % f, p = L[a + x] + (L[a + x1] - L[a + x]) * sx, q = L[b + x] + (L[b + x1] - L[b + x]) * sx; out[j * N + i] += (p + (q - p) * sy - .5) * amp; } } };
  const mk = list => { const o = new Float32Array(N * N); list.forEach(([f, a], i) => add(o, f, a, f + i * 31)); return o; }, R = mk([[8, 1], [16, .5], [32, .26], [64, .13], [128, .07]]), G = mk([[32, .8], [64, .6], [128, .45], [256, .3]]), A = mk([[4, 1], [8, .5], [16, .22]]);
  const C = 24, px = lat(C, 5), py = lat(C, 6), d = new Uint8Array(N * N * 4), cl = v => Math.max(0, Math.min(255, v * 255)); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = i / N * C, v = j / N * C, cx = u | 0, cy = v | 0; let m = 9, m2 = 9; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const q = ((cy + y + C) % C) * C + (cx + x + C) % C, dx = cx + x + px[q] - u, dy = cy + y + py[q] - v, e = dx * dx + dy * dy; if (e < m) { m2 = m; m = e; } else if (e < m2) m2 = e; } const k = (j * N + i) * 4, n = j * N + i; d[k] = cl(R[n] * .82 + .5); d[k + 1] = cl(G[n] * .72 + .5); d[k + 2] = cl(Math.sqrt(m2) - Math.sqrt(m)); d[k + 3] = cl(A[n] * .85 + .5); }
  const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const flat = (v, fmt = T.RGBAFormat) => { const t = new T.DataTexture(new Uint8Array(fmt === T.RedFormat ? [v[0]] : v), 1, 1, fmt); t.needsUpdate = true; return t; };
const U = {
  uTime: { value: 0 }, uRub: { value: [0, 1, 2, 3].map(() => new T.Vector4(0, -99, 0, 0)) }, uSun: { value: new T.Vector3(.5, .7, .4) }, uSunI: { value: 1 }, uAmb: { value: .42 }, uDay: { value: 1 }, uDusk: { value: 0 },
  uP: { value: Array.from({ length: LAMPS }, () => new T.Vector4(0, -50, 0, 1)) }, uPI: { value: Array(LAMPS).fill(0) },
  uShade: { value: null }, uShadeM: { value: new T.Matrix4() }, uShade2: { value: null }, uShadeM2: { value: new T.Matrix4() }, uShadeOn: { value: 0 },
  uFog: { value: new T.Vector3(.8, .88, .94) }, uFogK: { value: .0024 }, uFlash: { value: 0 }, uLite: { value: 0 }, uIn: { value: 0 }, uMist: { value: 0 }, uCloud: { value: 0 }, uRain: { value: 0 }, uWet: { value: 0 }, uBow: { value: 0 }, uHour: { value: 24 }, uNoise: { value: noiseTile() }, uLeaf: { value: flat([90, 130, 60, 255]) },
  /* the land: how high, what kind, how worn; one box for all three */
  uHigh: { value: flat([0], T.RedFormat) }, uLand: { value: flat([0, 0, 0, 255]) }, uWear: { value: flat([0], T.RedFormat) }, uBox: { value: new T.Vector4(-204.8, -204.8, 409.6, 409.6) }, uWind: { value: V2(.8, .35) },
};
const COMMON = `
uniform float uTime,uSunI,uAmb,uDay,uDusk,uFogK,uFlash,uLite,uIn,uMist,uCloud,uRain,uWet; uniform vec3 uSun,uFog; uniform sampler2D uNoise;
float h1(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
float sn(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
vec2 h2(vec2 p){ return vec2(h1(p),h1(p+17.17)); }
vec3 sunCol(){ vec3 c=mix(vec3(1.,.90,.70),vec3(1.22,.64,.29),uDusk); return mix(vec3(.34,.50,.92),c,smoothstep(.0,.35,uDay+uDusk*.6)); }
vec3 haze(vec3 c,vec3 p,vec3 V){ float d=length(p-cameraPosition); float f=1.-exp(-pow(d*uFogK,1.25)); f*=mix(1.,.72,smoothstep(0.,70.,p.y)); vec3 fc=uFog*uFog; float s=max(dot(-V,uSun),0.); fc=mix(fc,sunCol()*(.5+.7*uDay),.38*pow(s,6.)*max(uDay,uDusk)*(1.-uCloud)); c=mix(c,fc,clamp(f,0.,.97));
  if(uMist>.004){ float dy=(p.y-cameraPosition.y)/6., k=abs(dy)<.02?1.:(1.-exp(-max(dy,-4.)))/dy; float o=uMist*.020*d*exp(-max(cameraPosition.y,-3.)/6.)*max(k,0.); o*=.72+.56*texture2D(uNoise,p.xz*.011+vec2(uTime*.0024,uTime*.0011)).r; c=mix(c,fc*1.04,1.-exp(-o)); } return c; }
/* drops on still water: rings that open and are gone */
vec2 drops(vec2 w){ vec2 g=vec2(0.); for(int i=0;i<2;i++){ vec2 p=w*(i==0?2.6:3.7)+float(i)*7.3, id=floor(p); float k=h1(id+float(i)), t=fract(uTime*(.8+.5*k)+k*7.); vec2 f=fract(p)-.5-(h2(id+floor(uTime*(.8+.5*k)+k*7.))-.5)*.4; float r=length(f)+.0001, q=(r-t*.42)*22.; g+=f/r*sin(q*1.6)*exp(-q*q*.5)*(1.-t)*(1.-t); } return g*uRain; }
vec3 tone(vec3 c){ float L=dot(c,vec3(.25,.55,.20)), nk=(1.-max(uDay,uDusk))*(1.-uIn*.8)*smoothstep(.34,.015,L)*.72; c=mix(c,L*vec3(.66,.88,1.36),nk); c*=.70; c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); return sqrt(clamp(c,0.,1.)); }`;
const VERT = `
attribute vec3 g; attribute vec3 col; attribute vec4 k;
varying vec3 vG; varying vec3 vC; varying vec4 vK; varying vec3 vN; varying vec3 vW; varying vec4 vS; varying vec4 vS2;
uniform mat4 uShadeM,uShadeM2; uniform float uSwell,uOut,uTime; uniform vec2 uWind;
void main(){ vG=g; vC=col; vK=k; mat4 M=modelMatrix;
#ifdef USE_INSTANCING
  M=modelMatrix*instanceMatrix;
#endif
#ifdef USE_INSTANCING_COLOR
  vC*=instanceColor;
#endif
  vec3 q=position+normal*(uSwell*k.z+uOut); vec4 w=M*vec4(q,1.); vN=normalize(mat3(M)*normal);
  if(k.x>7.5&&k.x<8.5){ float a=dot(w.xz,vec2(.21,.17)), s=sin(uTime*1.3+a)+.5*sin(uTime*2.9+a*2.3+w.y); w.xz+=uWind*s*g.z*.09; w.y+=.02*g.z*sin(uTime*3.7+w.x*1.7+w.z); }
  if(k.x>8.5&&k.x<9.5){ float u=g.x, s=sin(u*3.2-uTime*4.6+g.z*9.)*.16*min(1.,u*.9)+sin(u*6.1-uTime*7.1)*.05*min(1.,u); w.xyz+=vN*s; w.y-=.10*u*u*.12; vec3 t=normalize(cross(vN,vec3(0.,1.,0.))); vN=normalize(vN+t*cos(u*3.2-uTime*4.6+g.z*9.)*.45*min(1.,u)); }
  vW=w.xyz; vec4 b=vec4(w.xyz+vN*.05,1.); vS=uShadeM*b; vS2=uShadeM2*vec4(w.xyz+vN*.35,1.); gl_Position=projectionMatrix*viewMatrix*w; }`;
const LIGHT = `
varying vec3 vN; varying vec3 vW; varying vec4 vS; varying vec4 vS2; uniform sampler2D uShade,uShade2,uHigh; uniform vec4 uBox; uniform vec4 uP[${LAMPS}]; uniform float uPI[${LAMPS}]; uniform float uShadeOn;
float high(vec2 w){ return texture2D(uHigh,((w-uBox.xy)/uBox.zw*256.+.5)/257.).r; }
float tap(sampler2D m,vec3 p,float b){ vec2 z=vec2(textureSize(m,0)), u=p.xy*z-.5, i=floor(u)+.5, f=fract(u); float s=0.; if(uLite>.5){ for(int y=0;y<=1;y++) for(int x=0;x<=1;x++) s+=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y)*step(p.z-b,texture2D(m,(i+vec2(float(x),float(y)))/z).r); return s; } for(int y=-1;y<=2;y++) for(int x=-1;x<=2;x++){ float w=(x==-1?1.-f.x:x==2?f.x:1.)*(y==-1?1.-f.y:y==2?f.y:1.); s+=w*step(p.z-b,texture2D(m,(i+vec2(float(x),float(y)))/z).r); } return s/9.; }
float shade(){ if(uShadeOn<.5) return 1.; vec3 p=vS.xyz*.5+.5; vec2 e=min(p.xy,1.-p.xy); float in1=smoothstep(.0,.06,min(e.x,e.y)); float far=1.; if(in1<1.){ vec3 q=vS2.xyz*.5+.5; vec2 e2=min(q.xy,1.-q.xy); if(min(e2.x,e2.y)>0.&&q.z<1.) far=mix(1.,tap(uShade2,q,.0012),smoothstep(0.,.05,min(e2.x,e2.y))); } if(in1<=0.||p.z>1.) return far; return mix(far,tap(uShade,p,.00042),in1); }
vec3 light(vec3 n,vec3 V,float ao,float wrap,float fill,out float sh){
  sh=uSunI>.01?shade():0.; vec3 sc=sunCol(); float nd=dot(n,uSun), nl=max((nd+wrap)/(1.+wrap),0.);
  vec3 sky=mix(vec3(.13,.20,.44),mix(vec3(.36,.54,.92),vec3(.56,.54,.80),uDusk),max(uDay,uDusk*.7)); sky=mix(sky,vec3(dot(sky,vec3(.30,.45,.25)))*vec3(.96,1.,1.07),uCloud*.75); vec3 bounce=mix(vec3(.05,.07,.12),vec3(.40,.38,.22),uDay);
  vec3 c=mix(bounce,sky,n.y*.5+.5)*uAmb*1.75*ao+sc*uSunI*nl*sh*2.15+fill*uAmb*vec3(1.,.95,.88)*(.35+.65*max(dot(n,V),0.))*1.2;
  for(int i=0;i<${LAMPS};i++){ if(uPI[i]<.004) continue; vec3 d=uP[i].xyz-vW; float r=length(d), a=uPI[i]*(1./(1.+r*r/(uP[i].w*uP[i].w)))*(.3+.7*max(dot(n,d/r),0.))*smoothstep(uP[i].w*7.,uP[i].w*2.,r); c+=vec3(1.,.64,.33)*a*2.0*mix(1.,ao,.6); }
  return c; }`;
const FRAG = `
${COMMON}${LIGHT}
varying vec3 vG; varying vec3 vC; varying vec4 vK; uniform float uFill,uGlow,uOut,uGold; uniform vec3 uTint; uniform vec4 uRub[4]; uniform float uHour; uniform sampler2D uLand,uWear,uLeaf;
/*decl*/
/* turns a painted height into a leaning surface, without needing any directions stored in the mesh */
/* close to the eye the slope is measured dot by dot: the quick way works in blocks of four dots, and folds a hand away show it as steps */
vec3 bump2(vec3 n,float hx,float hy,float s){ vec3 dx=dFdx(vW),dy=dFdy(vW); vec3 r1=cross(dy,n),r2=cross(n,dx); float det=dot(dx,r1); vec3 gr=sign(det)*(hx*r1+hy*r2); return normalize(abs(det)*n-s*gr); }
#if __VERSION__ >= 300
float soft(vec2 u){ u=u*32.-.5; vec2 i=floor(u),f=u-i; f=f*f*(3.-2.*f); return textureLod(uNoise,(i+f+.5)/32.,4.).r; }
float fold(vec2 g,float k){ return soft(vec2(g.y*3.4+g.x*.35,g.x*.55))*.62+soft(vec2(g.y*7.+g.x*.6,g.x*1.3+.3))*.38*k; }
#endif
vec3 bump(vec3 n,float h,float s){ vec3 dx=dFdx(vW),dy=dFdy(vW); float hx=dFdx(h),hy=dFdy(h); vec3 r1=cross(dy,n),r2=cross(n,dx); float det=dot(dx,r1); vec3 gr=sign(det)*(hx*r1+hy*r2); return normalize(abs(det)*n-s*gr); }
void main(){
  float ty=floor(vK.x+.5), wear=vK.y, gloss=ty>3.5&&ty<4.5?vK.z:0., emit=vK.w; vec3 gg=vG; /*warp*/
  vec3 n=normalize(vN); if(!gl_FrontFacing&&ty!=8.) n=-n; vec3 V=normalize(cameraPosition-vW), alb=vC*uTint; alb*=alb; vec2 q=gg.xy; float s=gg.z, S=floor(gg.z*128.+.5)/128., ao=1., wrap=0., spec=.03, shin=18., thru=0., sm=0.; vec3 add=vec3(0.);
  float px=length(vec2(length(dFdx(vW)),length(dFdy(vW)))), near=smoothstep(.05,.008,px); vec2 at=(vW.xz-uBox.xy)/uBox.zw; float up=vW.y-high(vW.xz); if(ty!=5.&&ty!=8.&&up>-.4) ao*=mix(.52,1.,smoothstep(-.05,.75,up));
  if(uOut>0.){ gl_FragColor=vec4(min(uTint*.09,1.),1.); return; }
  float rub=0.; if(ty<2.5||ty>3.5&&ty<4.5||ty>5.5&&ty<7.5||ty>11.5) for(int i=0;i<4;i++) if(uRub[i].w>0.) rub=max(rub,uRub[i].w*smoothstep(.46,.05,length((vW-uRub[i].xyz)*vec3(1.,.8,1.)))); wear=max(wear,rub);
  if(ty<.5){ /* wood: long streaks along the plank, dark cracks, knots */
    vec2 kp=vec2(q.x*2.2+S,q.y*.55+S*7.), ki=floor(kp), ko=(h2(ki+3.)-.5)*.5, kd=(fract(kp)-.5-ko)*vec2(1.,3.6); float kn=h1(ki+9.)>.66?exp(-dot(kd,kd)*26.):0.; float wob=texture2D(uNoise,vec2(q.x*.3+s,q.y*.16+s*5.)).r-.5; vec2 u=vec2(q.x+wob*.05+kn*.06*sign(kd.x),q.y);
    float a=texture2D(uNoise,vec2(u.x*1.15+s*.7,u.y*.075+s*3.)).g, b=texture2D(uNoise,vec2(u.x*4.3+s,u.y*.19+s)).g, c=smoothstep(.36,.22,b)*(1.-wear*.6); alb*=mix(vec3(.52,.47,.43),vec3(1.12,1.09,1.02),smoothstep(.22,.78,a))*(1.-.62*c)*(1.-.55*smoothstep(.25,.8,kn))*(.86+.28*h1(vec2(S*7.1,2.))); alb=mix(alb,alb*vec3(1.25,1.12,.92)+.02,wear*.7); spec=.03+.11*wear; shin=mix(14.,44.,wear); n=bump(n,(texture2D(uNoise,vec2(u.x*1.15+s*.7,u.y*.075+s*3.),1.8).g-c*.25-kn*.3),.0035*near*(1.-.5*wear)); }
  else if(ty<1.5){ vec2 r=q+(texture2D(uNoise,q*.7+s).rg-.5)*.04; float l=length(r), w=.5+.5*sin(l*210.+s*20.), ck=smoothstep(.94,1.,sin(atan(r.y,r.x)*5.+s*9.+texture2D(uNoise,q).r*4.))*smoothstep(.02,.07,l); alb*=mix(.74,1.12,mix(.5,w,near))*(1.-.5*ck*near)*(.8+.4*texture2D(uNoise,q*2.+s).g); alb=mix(alb,alb*1.2,wear*.5); }
  else if(ty<2.5){ /* smooth stone and plaster: soft patches, rain streaks, small chips */
    float a=texture2D(uNoise,q*.16+s*.37).r, b=texture2D(uNoise,q*.9+s).g, d=texture2D(uNoise,q*vec2(.55,.12)+s*.7).r; alb*=(.74+.5*a)*(.88+.24*b)*mix(1.,.82+.36*d,.8*(1.-abs(n.y))); alb=mix(alb,alb*vec3(1.15,1.1,1.)+.012,wear*.6); spec=.02+.08*wear; n=bump(n,a*.6+texture2D(uNoise,q*.9+s,2.2).g*.4,.012*near*(1.-.6*wear)); }
  else if(ty<3.5){ float fair=max(0.,-s); if(fair>0.){ /* skin */ wrap=.38*min(1.,fair*2.4); float even=smoothstep(.7,.95,fair), b=mix(texture2D(uNoise,q*vec2(6.,9.)).g,.5,even); alb*=vec3(.93,.84,.80)*(.97+.06*b); alb=mix(alb,alb*vec3(1.16,.76,.68),clamp(wear,0.,1.)*mix(.30,.42,even)); spec=.045; shin=16.; thru=.10; n=bump(n,b,.00025*near); }
    else if(s>1.3){ /* hair: fine lines along each lock */ float f=texture2D(uNoise,vec2(gg.y*16.+gg.x*1.5,gg.x*1.1)).g*.55+texture2D(uNoise,vec2(gg.y*44.,gg.x*2.3+.3)).g*.45; alb*=.55+.92*f; n=bump(n,f,.006*smoothstep(.02,.003,px)); wrap=.22; spec=.09; shin=22.; }
    else if(s>1.05){ /* leather */ vec4 f=texture2D(uNoise,vec2(gg.y*12.,gg.x*1.9)); alb*=.68+.66*f.r; alb=mix(alb,alb*1.3+.012,smoothstep(.55,.8,f.a)*.5); n=bump(n,f.g,.0035*near); spec=.16; shin=24.; }
    else { float f=0.;
#if __VERSION__ >= 300
    if(s>.01&&px<.010){ vec2 gx=dFdx(gg.xy),gy=dFdy(gg.xy); float k=smoothstep(.007,.002,px); f=fold(gg.xy,k); n=bump2(n,fold(gg.xy+gx,k)-f,fold(gg.xy+gy,k)-f,mix(.080,.115,k)*s); alb*=mix(1.,.58+.80*f,min(1.,s*1.3)); } else
#endif
    if(s>.01){ f=texture2D(uNoise,vec2(gg.y*4.+gg.x*.12,gg.x*.32),3.).r*.75+texture2D(uNoise,vec2(gg.y*8.,gg.x*.7+.3),2.6).g*.25; n=bump(n,f,.080*s*smoothstep(.05,.006,px)); alb*=mix(1.,.72+.52*f,min(1.,s*1.3)); } float wv=texture2D(uNoise,vec2(gg.y*40.,gg.x*2.6)+s,1.).g; alb*=.95+.10*wv; wrap=.18; spec=.008; alb=mix(alb,alb*.82+.03,wear*.4); } }
  else if(ty<4.5){ /* metal: it is mostly what it reflects */
    float a=texture2D(uNoise,q*1.3+s).r, cl=smoothstep(.0020,.0006,px), b=mix(texture2D(uNoise,q*vec2(9.,1.1)+s).g,.43+.14*texture2D(uNoise,q*vec2(110.,2.)+s).g,cl); a=mix(a,.45+.3*a,cl); float shine=clamp(gloss*.55+wear*.5,0.,1.); alb*=mix(.55+.7*a,1.05,shine)*(.9+.2*b); alb=mix(alb*mix(vec3(1.),vec3(.95,.74,.55),smoothstep(.5,.75,a)*(1.-shine)),alb,shine); n=bump(n,a*.7+b*.3,.004*near*(1.-.6*shine)); vec3 R=reflect(-V,n); float e=smoothstep(mix(-.35,-.10,shine),mix(.5,.20,shine),R.y+(a-.5)*mix(.2,.06,shine)), az=smoothstep(-.35,.75,R.x*R.z*2.+R.x*.25); vec3 sky=mix(vec3(.10,.15,.30),mix(vec3(.72,.86,1.),vec3(1.,.70,.46),uDusk),max(uDay,uDusk*.8)), gd=mix(vec3(.03,.04,.06),vec3(.20,.17,.10),uDay); float band=exp(-pow((R.y-.12)*5.,2.)); sky=mix(sky,vec3(.40,.27,.16),uIn*.85); gd=mix(gd,vec3(.07,.045,.028),uIn*.8); alb=mix(vec3(dot(alb,vec3(.34,.56,.10))),alb,.86); sky*=mix(1.,.42+1.15*az,shine*.85); gd*=mix(1.,.55+.8*az,shine*.6); vec3 ev=(mix(gd,sky,e)+band*.5*sky)*uAmb*(.95+1.3*shine); if(uIn>.01){ float w1=smoothstep(.80,.93,dot(R,normalize(vec3(-.45,.12,.88)))), w2=smoothstep(.86,.96,dot(R,normalize(vec3(.62,.25,.74)))), w3=smoothstep(.55,.95,R.y); vec3 rm=(vec3(.030,.019,.012)+vec3(.95,.90,.80)*(w1*.9+w2*.6)+vec3(.55,.36,.18)*(w3*.35+.22*smoothstep(-.5,.7,az)))*(.35+uAmb*1.6); ev=mix(ev,rm*(.5+1.7*shine),uIn*shine); } add+=alb*ev*mix(.5,1.,ao)*mix(1.,2.1,uIn*shine); alb*=mix(.46,.24,uIn*shine); spec=.5+1.3*shine; shin=mix(16.,90.,shine); sm=1.; }
  else if(ty<5.5){ /* the ground */
    float inl=1.-smoothstep(.5,.535,max(abs(at.x-.5),abs(at.y-.5))); vec4 l=texture2D(uLand,at)*inl; vec2 w=vW.xz; float w0=texture2D(uWear,at).r*inl; vec4 n1=texture2D(uNoise,w*.043), n2=texture2D(uNoise,w*.31), n3=texture2D(uNoise,w*1.7); float mixn=n1.r*.35+n2.r*.4+n3.g*.25, steep=smoothstep(.77,.665,vN.y+(n2.r-.5)*.15+(n3.r-.5)*.07), steepH=smoothstep(.80,.62,vN.y+(n2.r-.5)*.12);
    vec3 gA=vec3(.098,.150,.034), gB=vec3(.185,.200,.050), gC=vec3(.050,.098,.034); vec3 grass=mix(mix(gA,gB,smoothstep(.35,.72,n1.r*.6+n1.a*.4)),gC,smoothstep(.55,.8,n2.a*.5+n1.b*.2+(1.-n1.r)*.35)); grass*=.72+.55*n3.g; grass=mix(grass,vec3(.235,.190,.070),l.b*.0+smoothstep(.62,.80,n1.a)*.35);
    float bare=max(l.r,0.), ww=max(w0,bare*.75); float press=smoothstep(.06,.34,ww+(mixn-.5)*.22), earth=smoothstep(.34,.58,ww+(mixn-.5)*.42), hard=smoothstep(.66,.95,ww+(n1.r-.5)*.2); grass=mix(grass,mix(vec3(.128,.118,.046),vec3(.180,.142,.066),n2.g)*(.62+.52*n3.g),press*(.55+.30*n2.r)); vec3 dirt=mix(vec3(.185,.118,.060),vec3(.315,.215,.120),n2.r*.6+n3.g*.4); dirt=mix(dirt,vec3(.415,.310,.195)*(.86+.28*n3.g),hard*.85); float peb=smoothstep(.36,.50,n3.b)*smoothstep(.54,.66,n2.g); dirt=mix(dirt,vec3(.36,.33,.29)*(.7+.6*n3.g),peb*.55*(1.-hard*.7)*near);
    alb=mix(grass,dirt,earth); vec4 n4=texture2D(uNoise,w*1.7,3.4); float ht=n4.g*(1.-earth)*.020+n4.b*.012*earth*(1.-hard)-earth*.02; alb*=mix(1.,.80,(1.-earth)*(1.-press)*(1.-smoothstep(.2,.6,l.g))*smoothstep(.03,.008,px));
    if(l.g>.3){ vec2 cp=w*2.6, ci=floor(cp), best=vec2(9.), id=vec2(0.); float d2=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(float(x),float(y)), c=ci+o, r=c+.5+(h2(c)-.5)*.6-cp; float m=dot(r,r); if(m<dot(best,best)){ d2=length(best); best=r; id=c; } else if(m<d2*d2) d2=sqrt(m); }
      float r=length(best), edge=d2-r, on=smoothstep(.35,.6,l.g+(n2.r-.5)*.35), st=smoothstep(.04,.20,edge); vec3 cc=mix(vec3(.30,.285,.26),vec3(.225,.23,.235),h1(id+2.))*(.72+.6*h1(id+5.))*(.75+.5*n3.g); cc=mix(cc,cc*1.35+.02,hard*.8); vec3 gapc=mix(vec3(.12,.10,.065),vec3(.10,.15,.045),smoothstep(.45,.7,n2.a)*(1.-ww)); alb=mix(alb,mix(gapc,cc,st),on); ht=mix(ht,(1.-r*r*.9)*st*.075*near,on); spec=mix(spec,.10,on*hard); shin=30.; ao*=mix(1.,.55+.45*st,on*near); }
    if(steep>.01||steepH>.01){ vec3 aw=abs(vN); vec2 ru=aw.x>aw.z?vW.zy:vW.xy; vec4 r1=texture2D(uNoise,ru*vec2(.021,.026)), r2=texture2D(uNoise,ru*vec2(.23,.31)), r3=texture2D(uNoise,ru*vec2(.075,.030)+r1.rg*.06), r4=texture2D(uNoise,ru*vec2(.83,1.13)+r1.ba*.2); float lay=vW.y*.20+r1.r*1.15+r2.r*.08, li=floor(lay), lf=fract(lay), ledge=smoothstep(.0,.10,lf)*smoothstep(1.,.86,lf), rg=texture2D(uNoise,ru*vec2(.036,.0095)+r2.rg*.006).r, gw=fwidth(rg)*1.4, cr=(1.-ledge)*.36*smoothstep(.45,.1,fwidth(lay)*3.)+smoothstep(.008+gw,.0,abs(rg-.5))*.42*smoothstep(.05,.012,gw); vec3 rk=mix(vec3(.21,.195,.18),vec3(.40,.365,.31),r1.g*.35+r3.r*.45+r2.g*.3)*(.86+.28*h1(vec2(li,3.)))*(1.-.60*min(1.,cr)); rk*=mix(vec3(.96,.97,1.),vec3(1.10,1.01,.88),smoothstep(.3,.7,r1.a))*(.70+.42*r4.r+.24*r2.g); rk=mix(rk,vec3(.13,.19,.06),smoothstep(.70,.88,vN.y+r2.r*.35)*.6); alb=mix(alb,rk,steep); ht=mix(ht,(r3.r*.62+r2.r*.30+r4.r*.085*near-cr*.12*near)*.34,steepH); }
    if(vW.y>62.){ vec4 m1=texture2D(uNoise,w*.0031), m2=texture2D(uNoise,w*.0115); alb*=.62+.55*m2.r+.35*(m1.r-.5); float sn=smoothstep(-.10,.26,(vW.y-142.)*.0085+(m1.r-.5)*.9+(m2.g-.5)*.9+(vN.y-.62)*1.3); alb=mix(alb,vec3(.74,.80,.90),sn); }
    alb*=mix(1.,.80,l.a*(1.-earth)*.6); ao*=1.-.42*l.a; alb*=mix(1.,.42,smoothstep(.45,-.05,vW.y-s));
    vec3 flat0=n; n=bump(n,ht,mix(1.,.8,earth)*smoothstep(.3,.02,px));
    if(uWet>.01){ float lie=smoothstep(.940,.990,vN.y)*smoothstep(1.06,.90,1.77-ww*.78-smoothstep(.36,.66,texture2D(uNoise,w*.135+.37).r*.80+n3.r*.20)*.62+(1.-uWet)*.6)*(1.-smoothstep(.55,.9,l.g)*.55); alb*=mix(1.,mix(.80,.56,max(earth,l.g)),uWet); spec=mix(spec,.16,uWet*max(earth,l.g)); shin=mix(shin,40.,uWet);
      if(lie>.01){ vec2 dr=near>.02&&uRain>.01?drops(w):vec2(0.); vec3 pn=normalize(flat0*.4+vec3(0.,.6,0.)+vec3(dr.x,0.,dr.y)*.30+vec3(n3.r-.5,0.,n3.g-.5)*.02); n=normalize(mix(n,pn,lie)); float fr=.05+.95*pow(1.-max(dot(pn,V),0.),3.5); vec3 R=reflect(-V,pn); vec3 fg=uFog*uFog, sk=mix(fg,mix(vec3(.02,.035,.11),mix(vec3(.15,.34,.68),vec3(.24,.24,.42),uDusk),max(uDay,uDusk*.7)),pow(clamp(R.y,0.,1.),.6)*(1.-.7*uCloud)); alb=mix(alb,alb*.45,lie); add+=sk*fr*lie*.92; spec=mix(spec,.9,lie); shin=mix(shin,140.,lie); } } }
  else if(ty<6.5){ /* a wall of rough stones */
    float H=.34, yy=q.y/H+(texture2D(uNoise,vec2(q.x*.06,s)).r-.5)*.5, r=floor(yy), fy=fract(yy), W=.62, xx=q.x/W+h1(vec2(r,S))*7., c=floor(xx), fx=fract(xx), j=(h1(vec2(c,r))-.5)*.5, jn=(h1(vec2(c+1.,r))-.5)*.5; float left=j,right=1.+jn; if(fx<left){ c-=1.; right=left; left=(h1(vec2(c,r))-.5)*.5-1.; } else if(fx>right){ c+=1.; left=right; right=2.+(h1(vec2(c+1.,r))-.5)*.5; }
    vec2 p=vec2((fx-left)*W,fy*H), sz=vec2((right-left)*W,H), id=vec2(c,r); vec4 t1=texture2D(uNoise,q*.55+h1(id)*3.), t0=texture2D(uNoise,q*.13+s); vec2 e2=min(p,sz-p)+(t1.r-.5)*.05; float rr=.09; vec2 cn=max(vec2(rr)-e2,0.); float e=min(min(e2.x,e2.y),rr-length(cn)), st=mix(smoothstep(.004,.03+px,e),.86,smoothstep(.02,.08,px)); float dome=smoothstep(0.,.085,e);
    alb*=mix(vec3(.80,.78,.80),vec3(1.10,1.02,.88),h1(id+8.))*(.70+.62*h1(id+1.))*(.74+.5*t1.r); float moss=smoothstep(.56,.78,t0.a*.7+t0.r*.4+(1.-smoothstep(0.,.9,up))*.16); alb=mix(alb,vec3(.15,.20,.055)*(.6+.8*t1.g),moss*.6); alb=mix(vec3(.17,.145,.115)*(.7+.6*t1.g),alb,st); ao*=mix(.62,1.,st); n=bump(n,dome*.055+t1.r*.03,smoothstep(.16,.012,px)); alb=mix(alb,alb*1.25,wear*.4); }
  else if(ty<7.5){ /* split shingles or tiles, laid in rows */
    float H=.26, yy=q.y/H, r=floor(yy), fy=fract(yy), W=.2, xx=q.x/W+h1(vec2(r,S))*5., c=floor(xx), fx=fract(xx); vec2 id=vec2(c,r); vec4 t1=texture2D(uNoise,vec2(q.x*1.3,q.y*.5)+h1(id)), t0=texture2D(uNoise,q*.09+s); float low=.04+.14*h1(id), e=min(fx,1.-fx), g0=smoothstep(.01,.07,e)*smoothstep(low-.02,low+.05,fy); alb*=mix(vec3(.72,.70,.72),vec3(1.16,1.06,.95),h1(id+6.))*(.78+.44*t1.g); float moss=smoothstep(.55,.75,t0.a*.75+t0.r*.35); alb=mix(alb,vec3(.16,.20,.06)*(.6+.8*t1.g),moss*.55); alb*=mix(.35,1.,g0)*mix(.80,1.06,smoothstep(1.,.2,fy)); ao*=mix(.6,1.,g0); float hh=(1.-fy)*.030*g0+t1.g*.006+h1(id+3.)*.012; n=bump(n,hh,smoothstep(.12,.01,px)); }
#ifdef LEAFY
  else if(ty<8.5){ /* leaves */
    vec4 l=texture2D(uLeaf,q); if(l.a<mix(.42,.16,smoothstep(.004,.05,px))) discard; alb*=l.rgb*l.rgb*2.1; wrap=.55; thru=.55; spec=.03; shin=10.; ao*=.55+.45*vK.y; }
#endif
  else if(ty<9.5){ float wv=texture2D(uNoise,q*vec2(3.,3.)).g; alb*=.86+.28*wv; wrap=.4; thru=.35; }
  else if(ty<10.5){ /* thatch */
    vec4 a=texture2D(uNoise,vec2(q.x*2.3+s,q.y*.10)), b=texture2D(uNoise,vec2(q.x*6.+s,q.y*.22+.4)), t0=texture2D(uNoise,q*.10+s); float row=fract(q.y/.62+(a.r-.5)*.35), lip=smoothstep(0.,.12,row); alb*=mix(vec3(.55,.50,.46),vec3(1.18,1.10,.96),a.g*.55+b.g*.45)*(.8+.4*t0.r)*mix(.66,1.,lip); alb=mix(alb,vec3(.17,.19,.07)*(.6+.8*b.g),smoothstep(.6,.8,t0.a)*.5); n=bump(n,texture2D(uNoise,vec2(q.x*2.3+s,q.y*.10),2.2).g*.04-row*.03,smoothstep(.12,.01,px)); }
  else if(ty<11.5){ /* window glass in small panes: sky by day, candlelight by night */
    vec2 p=q/vec2(.17,.2), f=abs(fract(p+vec2(floor(p.y)*.0,0.))-.5); float bar=smoothstep(.40,.45,max(f.x,f.y)); vec3 R=reflect(-V,bump(n,h1(floor(p))*.01,1.)); vec3 sk=mix(vec3(.02,.03,.06),mix(vec3(.24,.30,.35),vec3(.52,.36,.25),uDusk),uDay); float lit=step(.28,fract(S*3.7))*smoothstep(.55,.12,uDay-.62*uCloud)*(.75+.25*sin(uTime*2.1+s*40.)*.3)*(emit>1.?1.-smoothstep(emit-.03,emit+.03,uHour)*(1.-smoothstep(29.4,29.8,uHour)):1.); alb=mix(vec3(.03,.045,.05),vec3(.07,.055,.04),bar); add+=mix(sk*(.35+.65*smoothstep(-.2,.7,R.y+h1(floor(p)+S)*.3)),vec3(0.),bar)+vec3(1.,.55,.18)*lit*1.5*(1.-bar)*(.7+.5*texture2D(uNoise,q*.4+s).r); spec=.3; shin=60.; }
#ifdef CHALKY
  else if(ty>13.5){ /* a figure cut in the turf: grey and grown over until feet have been on it */
    vec4 t0=texture2D(uNoise,vW.xz*.21), t1=texture2D(uNoise,vW.xz*.9); if(abs(q.x)+(t0.r-.5)*.62+(t1.g-.5)*.30>.86) discard; float wh=smoothstep(t1.r*.55+t0.g*.25-.05,t1.r*.55+t0.g*.25+.22,wear); vec3 old=mix(vec3(.17,.20,.075),vec3(.34,.35,.24),smoothstep(.35,.62,t0.a*.6+t1.b*.4)); alb=mix(old,vec3(.80,.79,.72)*(.80+.32*t1.r),wh); n=bump(n,t1.g*.03,near); spec=.02; }
#endif
  else if(ty>12.5){ /* living rock: uneven beds, a few long cracks, rust where water runs, lichen, and moss at the foot */
    vec4 r1=texture2D(uNoise,q*vec2(.055,.085)+s*.7), r2=texture2D(uNoise,q*vec2(.62,.80)+s), r3=texture2D(uNoise,q*vec2(.30,.050)+r1.rg*.12+s*.3), r4=texture2D(uNoise,q*2.3); float lay=q.y*.55+r1.r*1.3+r2.r*.08+S*3., li=floor(lay), lf=fract(lay), fw=fwidth(lay)*1.5, ln=smoothstep(.030+fw,.0,min(lf,1.-lf))*smoothstep(.35,.05,fw); vec4 rc=texture2D(uNoise,q*vec2(.085,.026)+s*.9+r2.rg*.012); float cg=abs(rc.r-.5), cw=fwidth(rc.r)*1.4, cr=max(ln*.55,smoothstep(.007+cw,.0,cg)*.60*smoothstep(.05,.012,cw)), tone1=r1.g*.35+r3.r*.35+r2.g*.30;
    alb*=mix(.66,1.22,tone1)*(.86+.26*h1(vec2(li,S+3.)))*(.88+.24*r4.g)*mix(vec3(.90,.95,1.04),vec3(1.16,1.02,.80),smoothstep(.3,.7,r1.a*.6+r3.a*.4)); alb=mix(alb,alb*vec3(1.25,.86,.55),smoothstep(.62,.80,r3.g)*.45); alb*=1.-.62*cr; float lich=smoothstep(.66,.76,r2.a)*smoothstep(.45,.62,r1.b); alb=mix(alb,vec3(.44,.42,.24)*(.7+.6*r4.r),lich*.55*near);
    float moss=smoothstep(.50,.80,r1.a*.35+r2.r*.35+max(n.y,0.)*.42+(1.-smoothstep(-.1,1.1,up))*.42); alb=mix(alb,vec3(.13,.19,.055)*(.55+.9*r4.g),moss*.85); ao*=1.-.35*cr; spec=.03; n=bump(n,(r3.r*.5+texture2D(uNoise,q*vec2(.62,.80)+s,1.5).r*.35-cr*.10*near)*.075,smoothstep(.10,.01,px)); }
  else { /* bark: long ridges that part and meet, with dark furrows between them; moss on the side that the rain falls on */
    float w1=texture2D(uNoise,vec2(q.x*.42+s,q.y*.21)).r; vec2 bq=vec2(q.x*13.+(w1-.5)*2.6,q.y*1.7+s*17.); float n1=sn(bq), n2=sn(bq*vec2(2.7,3.3)+3.7); float f=smoothstep(.0,.22,abs(n1-.5)+(n2-.5)*.07), g=smoothstep(.0,.30,abs(n2-.5)), hg=f*(.74+.26*g); float fine=smoothstep(.03,.008,px); alb*=mix(.30,1.16,mix(.62,hg,smoothstep(.07,.02,px)))*(.80+.42*w1); alb=mix(alb,alb*vec3(1.05,1.02,.96)+.03,f*g*.5);
    float mo=smoothstep(.42,.95,vN.y*.75+(w1-.5)*1.1+(.4-up*.12)*.30+(n2-.5)*.5); alb=mix(alb,vec3(.15,.20,.05)*(.55+.6*hg),mo*.72); n=bump(n,hg,.020*fine*(1.-.4*mo)); }
  if(uWet>.01&&(ty>5.5&&ty<7.5||ty>9.5&&ty<10.5||ty>11.5)){ float k=uWet*mix(.35,1.,smoothstep(-.1,.45,n.y)); alb*=1.-.34*k; spec=mix(spec,.13,k); shin=mix(shin,34.,k); }
  if(rub>.01){ /* where hands go: smooth, pale and shining */ float rb=rub*smoothstep(.05,.6,texture2D(uNoise,gg.xy*.9+gg.z).g+rub*.5); alb=mix(alb,alb*vec3(1.85,1.55,1.15)+vec3(.03,.021,.009),rb*.85); spec=mix(spec,.17,rb); shin=mix(shin,46.,rb); }
  /*late*/
  float sh; vec3 li=light(n,V,ao,wrap,uFill,sh), c=alb*li+add; vec3 sc=sunCol()*uSunI;
  if(thru>0.){ float bk=max(dot(-n,uSun),0.); c+=alb*sc*bk*thru*sh*2.2*(ty>7.5&&ty<8.5?vec3(.95,1.02,.36):ty<3.5?vec3(1.3,.5,.35):vec3(1.)); }
  vec3 Hh=normalize(uSun+V); float sp=pow(max(dot(n,Hh),0.),shin)*spec*(shin+8.)*.04; c+=mix(vec3(1.),alb*6.+.15,sm)*sc*sp*sh*2.; if(sm>0.||spec>.08) for(int i=0;i<${LAMPS};i++){ if(uPI[i]<.004) continue; vec3 d=uP[i].xyz-vW; float r=length(d); c+=vec3(1.,.6,.28)*uPI[i]/(1.+r*r/(uP[i].w*uP[i].w))*pow(max(dot(n,normalize(d/r+V)),0.),shin)*spec*.9; }
  float rim=pow(1.-max(dot(n,V),0.),3.); c+=alb*rim*uAmb*.55*mix(.3,1.,n.y*.5+.5)*ao;
  if(ty<10.5||ty>11.5){ float em=clamp(emit,0.,1.4); c+=(vC*vC*uTint*1.7+vec3(.55,.24,.05))*em*1.5; }
  c+=uGlow*vec3(.9,.62,.22); c=haze(c,vW,V); gl_FragColor=vec4(tone(c)+uFlash,1.); }`;
const made = [];
/* a leaf is a card with holes in it. Only materials made with leaf: true can draw holes: a picture that may have holes anywhere costs a phone much more */
/* opts: tint multiplies the colour, swell thickens along normals (times k.z), fill lights from where you look, out draws a plain shell round a thing, to point it out (only with show: true) */
function material(o = {}) {
  const m = new T.ShaderMaterial({ defines: { ...(o.leaf ? { LEAFY: 1 } : {}), ...(o.chalk ? { CHALKY: 1 } : {}) }, vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...U, uTint: { value: new T.Color(1, 1, 1) }, uSwell: { value: o.swell || 0 }, uGlow: { value: 0 }, uFill: { value: o.fill || 0 }, uGold: { value: 0 }, uOut: { value: o.out || 0 } }, side: o.out ? T.BackSide : o.both ? T.DoubleSide : T.FrontSide });
  if (o.out && !o.show) m.visible = false; made.push(m); return m;
}
const main = material(), leafy = material({ both: true, leaf: true });

/* ---------- the sky ---------- */
const sky = new T.Mesh(new T.SphereGeometry(90, 32, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { ...U, uTop: { value: new T.Color() }, uMid: { value: new T.Color() }, uLow: { value: new T.Color() }, uSunAt: { value: new T.Vector3() }, uMoon: { value: 0 } },
  vertexShader: 'varying vec3 vD; void main(){ vD=normalize(position); vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
  fragmentShader: `varying vec3 vD; uniform vec3 uTop,uMid,uLow,uSunAt; uniform float uMoon; ${COMMON}
  uniform float uBow; float dens(vec2 p){ vec2 w=vec2(uTime*.0011,uTime*.0005); float a=texture2D(uNoise,p*.055+w).r, b=texture2D(uNoise,p*.17+w*1.7).r, c=texture2D(uNoise,p*.52+w*2.6).g; return a*.62+b*.27+c*.11+(texture2D(uNoise,p*.013+w*.5).a-.5)*.34; }
  void main(){ vec3 d=normalize(vD); float el=d.y; vec3 low=uLow*uLow, top=uTop*uTop; vec3 mid=uMid*uMid; vec3 c=mix(mix(low,mid,smoothstep(.0,.30,el)),top,smoothstep(.16,.78,el)); float sd=max(dot(d,uSunAt),0.); vec3 sc=sunCol()*(1.-.92*uCloud);
    c+=sc*(pow(sd,7.)*.16+pow(sd,60.)*.35)*max(uDay,uDusk)*(1.-uMoon); c+=vec3(.25,.35,.6)*pow(sd,40.)*.25*uMoon; float a=acos(clamp(dot(d,uSunAt),-1.,1.)); float gold=uDusk*(1.-uMoon)*(1.-uCloud); c+=vec3(1.05,.46,.12)*gold*(pow(sd,14.)*.30+pow(sd,90.)*.55+pow(sd,700.)*1.1); float disc=smoothstep(mix(.030,.040,gold),mix(.024,.031,gold),a)*(1.-smoothstep(.3,.75,uCloud)); c=mix(c,mix(mix(vec3(3.2,2.7,1.9),vec3(3.6,1.75,.42)*(.9+.4*smoothstep(-.02,.03,d.y-uSunAt.y)),gold),vec3(.85,.90,1.05)*(1.-.25*smoothstep(.45,.6,texture2D(uNoise,d.xy*3.).r)),uMoon),disc);
    vec2 s=vec2(atan(d.z,d.x)*42.,asin(el)*46.), si=floor(s); float st=h1(si); if(uDay<.45&&st>.92&&el>.03){ vec2 f=fract(s)-.5-(h2(si)-.5)*.6; c+=vec3(.95,.97,1.)*smoothstep(.13*(st-.9)*10.,.0,length(f))*smoothstep(.45,.1,uDay)*(.7+.3*sin(uTime*2.+st*90.))*(1.-disc); }
    if(el>-.02){ vec2 p=d.xz/(max(el,0.)+.16)*3.1; float k=dens(p), cov=smoothstep(.50-.34*uCloud,.66-.26*uCloud,k)*smoothstep(-.01,.10,el); vec2 ls=normalize(uSunAt.xz+.0001)*.35; float k2=dens(p+ls); float lit=clamp(.55+(k-k2)*4.2,0.,1.), thick=smoothstep(.52,.86,k); vec3 hi=mix(vec3(.10,.13,.22),mix(vec3(1.05,1.02,.97),vec3(1.25,.62,.36),uDusk),max(uDay,uDusk*.75)), lo=mix(vec3(.035,.05,.10),mix(vec3(.50,.58,.70),vec3(.42,.27,.36),uDusk),max(uDay,uDusk*.75)); float gl=max(uDay,uDusk*.6)*.93+.07; hi=mix(hi,mix(vec3(.30,.345,.41),vec3(.52,.55,.56),smoothstep(.45,.05,el))*gl,uCloud*.9); lo=mix(lo,mix(vec3(.085,.110,.160),vec3(.20,.24,.29),smoothstep(.45,.05,el))*gl,uCloud*.9); vec3 cc=mix(lo,hi,lit*(1.-.45*thick)+.10); cc+=sc*pow(sd,8.)*(.35+.55*gold)*(1.-thick)*max(uDay,uDusk)*(1.-uMoon); c=mix(c,cc,cov*.93); }
    if(uBow>.004){ float q=acos(clamp(-dot(d,uSunAt),-1.,1.)); vec3 b=exp(-pow((vec3((q-.733)/.030)-vec3(.75,0.,-.75))/.52,vec3(2.)))+.30*exp(-pow((vec3((q-.905)/.042)-vec3(-.75,0.,.75))/.52,vec3(2.))); float s1=smoothstep(-.03,.06,el), op=max(-dot(normalize(d.xz+.0001),normalize(uSunAt.xz+.0001)),0.); c=mix(c,c*vec3(.42,.48,.60),uBow*smoothstep(.15,.92,op)*smoothstep(.85,.15,el)); c*=1.+.10*uBow*s1*smoothstep(.735,.700,q); c=mix(c,c*.80,uBow*s1*min(1.,b.r+b.g+b.b)*.6); c+=b*vec3(.95,.90,1.)*uBow*.34*s1; }
    c=mix(c,uFog*uFog,smoothstep(.10,-.02,el)*.75); c=mix(c,uFog*uFog*1.04,(uRain*.35+uCloud*.10)*smoothstep(.34,.0,el)); if(uMist>.004) c=mix(c,uFog*uFog*1.04,1.-exp(-uMist*.020*exp(-max(cameraPosition.y,-3.)/6.)*6./max(el,.012))); gl_FragColor=vec4(tone(c)+uFlash,1.); }` }));
sky.frustumCulled = false; sky.renderOrder = 9; /* last of the solid things, so that only the sky you see is painted */ sky.userData.noShade = true;

/* the hour of the day (0 to 24) sets sun, moon, sky and night; the weather (weather.js) draws clouds over them */
const C = h => new T.Color(h), mixc = (a, b, x) => a.clone().lerp(b, x), sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const SK = { day: [C('#4a8bd6'), C('#d3e5ec'), C('#97c4e8')], dusk: [C('#7f9ade'), C('#fcc6a6'), C('#f7b9ac')], night: [C('#2a4180'), C('#56779f'), C('#3b5894')], grey: [C('#61738a'), C('#b4bfc4'), C('#8a9aa8')], greyn: [C('#1c2740'), C('#3a4b63'), C('#2b3a55')] }, weather = { cloud: 0, rain: 0, wet: 0, mist: 0, bow: 0 };
const light = { hour: 9, day: 1, dusk: 0 };
function hour(h) {
  h = ((h % 24) + 24) % 24; light.hour = h; U.uHour.value = h < 12 ? h + 24 : h; const up = sm(5, 7.2, h) * (1 - sm(18, 20.4, h)), dusk = Math.max(sm(4.6, 6.0, h) * (1 - sm(6.2, 8.2, h)), sm(16.6, 18.8, h) * (1 - sm(19.2, 20.8, h))); light.day = up; light.dusk = dusk;
  const day = h > 5.4 && h < 19.6, a = day ? (h - 5.4) / 14.2 * Math.PI : ((h < 12 ? h + 24 : h) - 19.6) / 9.8 * Math.PI, el = Math.sin(a) * (day ? 1.02 : .85), az = Math.cos(a); U.uSun.value.set(az * .85, Math.max(.16, el), .52).normalize();
  U.uSunI.value = day ? .92 * sm(0, .28, Math.sin(a)) + .05 : .42 * sm(0, .3, Math.sin(a)); U.uAmb.value = .27 + .17 * up + .13 * dusk * (1 - up * .6); U.uDay.value = up; U.uDusk.value = dusk;
  const s = sky.material.uniforms; s.uSunAt.value.copy(U.uSun.value); s.uMoon.value = day ? 0 : 1; [['uTop', 0], ['uLow', 1], ['uMid', 2]].forEach(([k, i]) => { s[k].value.copy(mixc(mixc(mixc(SK.night[i], SK.day[i], up), SK.dusk[i], dusk * .85), mixc(SK.greyn[i], SK.grey[i], Math.max(up, dusk * .55)), weather.cloud * .86)); }); const w = weather; U.uSunI.value *= 1 - .86 * w.cloud; U.uAmb.value *= 1 + .10 * w.cloud; U.uFogK.value = .0024 * (1 + .55 * w.cloud + 1.5 * w.rain); U.uMist.value = w.mist; U.uCloud.value = w.cloud; U.uRain.value = w.rain; U.uWet.value = w.wet; U.uBow.value = w.bow;
  const f = s.uLow.value; U.uFog.value.set(f.r * .93, f.g * .97, f.b);
}

/* ---------- shadows: a close picture that goes with you, and a wide one for hills and houses ---------- */
const NEARR = 27, FARR = 170, camA = new T.OrthographicCamera(-NEARR, NEARR, NEARR, -NEARR, 1, 260), camB = new T.OrthographicCamera(-FARR, FARR, FARR, -FARR, 1, 700), plain = new T.MeshBasicMaterial({ side: T.DoubleSide }); let rtA = null, rtB = null;
const leafShade = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: U, vertexShader: 'attribute vec3 g; varying vec2 v; void main(){ v=g.xy; mat4 M=modelMatrix;\n#ifdef USE_INSTANCING\nM=modelMatrix*instanceMatrix;\n#endif\ngl_Position=projectionMatrix*viewMatrix*M*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform sampler2D uLeaf; void main(){ if(texture2D(uLeaf,v).a<.42) discard; gl_FragColor=vec4(1.); }' }); leafy.userData.shade = leafShade;
const target = size => { const r = new T.WebGLRenderTarget(size, size, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }); r.depthTexture = new T.DepthTexture(size, size, T.UnsignedIntType); return r; };
function shoot(R, scene, cam, rt, M, x, y, z, half, big) {
  const S = U.uSun.value, d = big ? 330 : 120, up = Math.abs(S.y) > .98 ? [0, 0, 1] : [0, 1, 0], fw = S.clone().negate(), rt0 = new T.Vector3().crossVectors(fw, new T.Vector3(...up)).normalize(), u0 = new T.Vector3().crossVectors(rt0, fw), P = new T.Vector3(x, y, z), step = half * 2 / rt.width, a = Math.round(P.dot(rt0) / step) * step, b = Math.round(P.dot(u0) / step) * step, c = P.dot(fw); /* snapped to whole dots, so that edges do not swim */ P.set(0, 0, 0).addScaledVector(rt0, a).addScaledVector(u0, b).addScaledVector(fw, c); cam.position.copy(P).addScaledVector(S, d); cam.up.set(...up); cam.lookAt(P); cam.updateMatrixWorld(); M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  const hid = [], swap = []; scene.traverseVisible(o => { if (!o.isMesh) return; if (o.userData.noShade || (big ? o.userData.small : o.userData.wide)) hid.push(o); else { swap.push([o, o.material]); o.material = o.material.userData.shade || plain; } }); hid.forEach(o => { o.userData.lm = o.layers.mask; o.layers.mask = 0; }); R.setRenderTarget(rt); R.clear(); R.render(scene, cam); R.setRenderTarget(null); swap.forEach(([o, m]) => (o.material = m)); hid.forEach(o => (o.layers.mask = o.userData.lm));
}
/* at: {x,y,z} where you are; wide: also the wide picture */
function shadows(R, scene, at = { x: 0, y: 0, z: 0 }, wide = true, size = 2048) {
  if (!rtA) { rtA = target(size); rtB = target(size); } const a = U.uShade.value, b = U.uShade2.value; U.uShade.value = U.uShade2.value = null; const f = U.uSun.value;
  shoot(R, scene, camA, rtA, U.uShadeM.value, at.x, at.y, at.z, NEARR, false); if (wide || !b) shoot(R, scene, camB, rtB, U.uShadeM2.value, Math.round(at.x / 20) * 20, 0, Math.round(at.z / 20) * 20, FARR, true); U.uShade.value = rtA.depthTexture; U.uShade2.value = rtB.depthTexture; U.uShadeOn.value = 1; void f;
}

/* ---------- building shapes: collects pieces into one geometry ---------- */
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
    const col = C(o.col || '#cdb084'), type = o.type === undefined ? WOOD : o.type, N = o.sides || 10, s0 = rnd(), o0 = rnd() * 9, s = o.seed === undefined ? s0 : o.seed, k = [type, o.wear || 0, o.gloss || 0, o.emit || 0], off = o.off === undefined ? o0 : o.off, from = o.from || 0, to = o.to || Math.PI * 2; this.push(new T.Matrix4().makeTranslation(x, y, z)); const ids = [];
    for (let i = 0; i <= N; i++) { const a = from + (to - from) * i / N, c = Math.cos(a), q = Math.sin(a), sl = (r0 - r1) / h, n = V(c, o.s0 === undefined ? sl : o.s0, q).normalize(), nT = o.s1 === undefined ? n : V(c, o.s1, q).normalize(), u = a * (o.girth || (r0 + r1) / 2); const g0 = o.lines === 'round' ? [off, u] : [u + off, off], g1 = o.lines === 'round' ? [off + h, u] : [u + off, off + h]; ids.push([this.vert(V(c * r0, 0, q * r0), n, [g0[0], g0[1], s], col, k), this.vert(V(c * r1, h, q * r1), nT, [g1[0], g1[1], s], col, k)]); }
    for (let i = 0; i < N; i++) this.i.push(ids[i][0], ids[i][1], ids[i + 1][1], ids[i][0], ids[i + 1][1], ids[i + 1][0]);
    for (const [on, yy, r, up] of [[o.cap !== false && r1 > .001, h, r1, 1], [o.foot, 0, r0, -1]]) { if (!on) continue; const kk = [type === WOOD ? RINGS : type, o.capWear === undefined ? k[1] : o.capWear, k[2], k[3]], cc = o.capCol ? C(o.capCol) : col, m = this.vert(V(0, yy, 0), V(0, up, 0), [.01, .01, s], cc, kk); let prev = null; for (let i = 0; i <= N; i++) { const a = from + (to - from) * i / N, v = this.vert(V(Math.cos(a) * r, yy, Math.sin(a) * r), V(0, up, 0), [Math.cos(a) * r, Math.sin(a) * r, s], cc, kk); if (prev !== null) up > 0 ? this.i.push(m, v, prev) : this.i.push(m, prev, v); prev = v; } }
    this.pop(); return this; }
  /* a profile [[r, y], …] turned round y */
  lathe(x, y, z, prof, o = {}) { /* one piece: the pattern runs on from ring to ring */ let first = true; const seg = []; for (let i = 0; i + 1 < prof.length; i++) { const dr = prof[i][0] - prof[i + 1][0], dy = prof[i + 1][1] - prof[i][1]; seg.push(Math.abs(dy) < 1e-4 ? null : Math.atan2(dr, dy)); } const slope = (i, j) => { const a = seg[i], b = seg[j]; return a === null || a === undefined ? undefined : b === null || b === undefined || Math.abs(a - b) > .85 ? Math.tan(a) : Math.tan(Math.max(-1.55, Math.min(1.55, (a + b) / 2))); }; const seed = rnd(), off = rnd() * 9, rs = prof.map(p => p[0]), big = Math.max(...rs), girth = big / Math.max(.001, Math.min(...rs)) < 2.6 ? rs.reduce((a, b) => a + b, 0) / rs.length : 0; for (let i = 0; i + 1 < prof.length; i++) { const [r0, y0] = prof[i], [r1, y1] = prof[i + 1]; if (Math.abs(y1 - y0) < 1e-4) { continue; } this.rod(x, y + y0, z, r0, r1, y1 - y0, { seed, off: off + y0, girth, s0: slope(i, i - 1), s1: slope(i, i + 1), ...o, cap: i + 2 === prof.length && o.cap !== false, foot: first && o.foot }); first = false; } return this; }
  /* a ready mesh with attributes position, normal, g, and a colour */
  add(geo, o = {}) { const K = o.keep && geo.attributes.k, n0 = this.p.length / 3, P = geo.attributes.position, N = geo.attributes.normal, A = geo.attributes.g, col = C(o.col || '#ddd'), k = [o.type === undefined ? CLOTH : o.type, o.wear || 0, o.gloss === undefined ? 1 : o.gloss, o.emit || 0]; for (let i = 0; i < P.count; i++) this.vert(V(P.getX(i), P.getY(i), P.getZ(i)), V(N.getX(i), N.getY(i), N.getZ(i)), A ? [A.getX(i), A.getY(i), A.itemSize > 2 ? A.getZ(i) : 0] : [P.getY(i), P.getX(i), 0], o.tint ? o.tint : geo.attributes.col ? new T.Color(geo.attributes.col.getX(i), geo.attributes.col.getY(i), geo.attributes.col.getZ(i)) : col, K ? [K.getX(i), K.getY(i), K.getZ(i), K.getW(i)] : k); const I = geo.index; if (I) for (let i = 0; i < I.count; i++) this.i.push(n0 + I.getX(i)); else for (let i = 0; i < P.count; i++) this.i.push(n0 + i); return this; }
  geometry() { const b = new T.BufferGeometry(), f = (n, a, s) => b.setAttribute(n, new T.Float32BufferAttribute(a, s)); f('position', this.p, 3); f('normal', this.n, 3); f('g', this.g, 3); f('col', this.c, 3); f('k', this.k, 4); b.setIndex(this.i); b.computeBoundingSphere(); return b; }
  mesh(mat = main) { const b = this.geometry(), m = new T.Mesh(b, mat); if (mat !== main) return m; /* ivy on a wall: its leaves are drawn apart */ const leaves = [], rest = [], k = this.k; for (let t = 0; t < this.i.length; t += 3) (Math.abs(k[this.i[t] * 4] - LEAF) < .5 ? leaves : rest).push(this.i[t], this.i[t + 1], this.i[t + 2]); if (!leaves.length) return m;
    b.setIndex(rest); const c = new T.BufferGeometry(); for (const n in b.attributes) c.setAttribute(n, b.attributes[n]); c.setIndex(leaves); c.boundingSphere = b.boundingSphere.clone(); const l = new T.Mesh(c, leafy); l.name = 'ivy'; m.add(l); return m; }
}
/* point lights: Ink.lamp(i, x, y, z, reach, strength) */
const lamp = (i, x, y, z, reach, strength) => { U.uP.value[i].set(x, y, z, reach); U.uPI.value[i] = strength; };
const freeLamps = () => ({ uP: { value: Array.from({ length: LAMPS }, () => new T.Vector4(0, -50, 0, 1)) }, uPI: { value: Array(LAMPS).fill(0) } });
const api = { WOOD, RINGS, STONE, CLOTH, METAL, GROUND, WALL, SHINGLE, LEAF, FLAG, THATCH, GLASS, BARK, ROCK, LAMPS, U, COMMON, LIGHT, material, main, leafy, leafShade, sky, hour, light, weather, shadows, Block, lamp, freeLamps, rnd, reseed: s => (seed = s), color: C };
root.Ink = root.Paint = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
