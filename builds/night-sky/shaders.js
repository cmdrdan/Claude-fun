/* The drawing programs that run on the graphics chip (WebGL 2). */
(function (root) {
  'use strict';
  const HEAD = `#version 300 es
precision highp float; precision highp sampler3D;
#define PI 3.14159265359
`;
  // where things land on the screen: stereographic, so constellations keep their shapes when wide
  const VIEW = `
uniform mat3 uCam;      // east-north-up to right-up-forward
uniform vec4 uProj;     // scale x, scale y, shift x, shift y
uniform vec2 uSize;     // canvas in real pixels
uniform float uBend;    // 1: air bends light, 0: it does not
vec3 lifted(vec3 e){    // refraction, Saemundsson's formula, as in astro.js
  float h=asin(clamp(e.z,-1.,1.))*57.29578; float x=max(h,-1.2);
  float r=1.02/tan((x+10.3/(x+5.11))*.01745329)/60.; if(h<-1.2) r*=exp((h+1.2)/1.6);
  float a=(h+max(0.,r)*uBend)*.01745329; float l=length(e.xy); if(l<1e-6) return e;
  return vec3(e.xy/l*cos(a),sin(a));
}
vec3 unlifted(vec3 e){  // the other way round, for drawing discs as the air shows them
  float h=asin(clamp(e.z,-1.,1.))*57.29578; float x=max(h,-1.);
  float r=1./tan((x+7.31/(x+4.4))*.01745329)/60.; if(h<-1.) r*=exp((h+1.)/1.6);
  float a=(h-max(0.,r)*uBend)*.01745329; float l=length(e.xy); if(l<1e-6) return e;
  return vec3(e.xy/l*cos(a),sin(a));
}
vec4 project(vec3 e){ vec3 c=uCam*e; vec2 p=c.xy/max(1e-4,1.+c.z); return vec4(p*uProj.xy+uProj.zw,c.z<-.55?-3.:0.,1.); }
vec3 direction(vec2 ndc){ vec2 p=(ndc-uProj.zw)/uProj.xy; float r=dot(p,p); return vec3(2.*p,1.-r)/(1.+r)*uCam; }
`;
  // the light of the sky in candela per square metre; the same sums as air.js
  const SKY = `
uniform sampler3D uT1,uT2,uT3;
uniform vec4 uSun,uMoon;          // direction, and lux above the air
uniform vec3 uSunAir,uMoonAir;    // table slice, level for single, level for multiple scattering
uniform float uLamp,uTown,uTotal,uSpace;
uniform vec3 uLampTint;
const vec3 LUM=vec3(.2126,.7152,.0722);
vec3 lit(vec3 d,vec4 src,vec3 air){
  float c=dot(d,src.xyz);
  float a=acos(clamp(dot(normalize(d.xy+vec2(1e-6,0.)),normalize(src.xy+vec2(1e-6,0.))),-1.,1.))/PI;
  float v=sqrt(clamp(asin(clamp(d.z,0.,1.))/(PI*.5),0.,1.));
  vec3 q=vec3((a*(NA-1.)+.5)/NA,(v*(NV-1.)+.5)/NV,(air.x+.5)/NS);
  float pr=3./(16.*PI)*(1.+c*c), g=HAZE;
  float pm=3./(8.*PI)*(1.-g*g)*(1.+c*c)/((2.+g*g)*pow(max(1e-4,1.+g*g-2.*g*c),1.5));
  return src.w*(air.y*(pr*exp2(texture(uT1,q).rgb)+pm*exp2(texture(uT2,q).rgb))+air.z*exp2(texture(uT3,q).rgb));
}
float airmass(float s){ s=max(0.,s); return 1./(s+.025*exp(-11.*s)); }
vec3 skyLight(vec3 d){
  if(uSpace>.5) return vec3(1.05e-4,1.0e-4,1.15e-4);
  float s=clamp(d.z,0.,1.), one=1.-s;
  vec3 L=vec3(DARKCD*.98,DARKCD,DARKCD*1.02)*(.45+.55/sqrt(1.-.96*(1.-s*s)))*exp2(-.2126*(airmass(s)-1.));
  float az=atan(d.x,d.y);
  L+=uLampTint*uLamp*(1.+2.6*one*one*one+2.2*pow(one,9.)*pow(max(0.,cos(az-uTown)*.5+.5),4.));
  if(uSun.w>0.&&uSun.z>-.342) L+=lit(d,uSun,uSunAir);
  if(uMoon.w>1e-6&&uMoon.z>-.14) L+=lit(d,uMoon,uMoonAir);
  if(uTotal>0.) L+=uTotal*(vec3(9.,5.2,2.6)*exp(-s*16.)+vec3(.35,.5,.95)*.55);   // totality: daylight leaking in from outside the shadow
  return L;
}
float faintest(float l){          // as in air.js
  float b=max(1.,l/3.183e-6), g=log(b)/2.302585; float i;
  if(g<3.17){ i=1.+sqrt(.012589*b); i=i*i*1.58489e-10; } else { i=1.+sqrt(1.2589e-6*b); i=i*i*4.46684e-9; }
  float x=clamp((g-3.17)/2.,0.,1.); return -16.57-2.5*log(i)/2.302585-1.5*x*x*(3.-2.*x);
}
`;
  // from real brightness to the screen, the way an adapted eye would see it
  const TONE = `
uniform vec4 uTone;               // adapted brightness, screen level for it, contrast, colour kept
uniform vec3 uHue;                // the cast of night vision: rods see no colour, and the mind paints it blue
vec3 toneBy(vec3 L,float contrast){
  float Y=max(1e-9,dot(L,LUM)); float y=uTone.y*pow(Y/uTone.x,contrast); float D=1.-exp(-y);
  vec3 c=L/Y; c=mix(uHue,c,uTone.w*(1.-.55*D*D));
  c=max(vec3(0.),c*D);
  float over=max(c.r,max(c.g,c.b)); if(over>1.) c=mix(c/over,vec3(1.),1.-1./(1.+(over-1.)*.55));
  return pow(c,vec3(1./2.2));
}
vec3 tone(vec3 L){ return toneBy(L,uTone.z); }
vec3 ground(vec3 L){ return toneBy(L,min(uTone.z,.92)); }   // the dark hill keeps a little of its shape
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 dither(vec3 c,vec2 p){ return c+(hash(p)+hash(p+17.31)-1.)/255.; }
`;

  const CORNERS = `const vec2 C[6]=vec2[6](vec2(-1.,-1.),vec2(1.,-1.),vec2(-1.,1.),vec2(-1.,1.),vec2(1.,-1.),vec2(1.,1.));
`;
  const QUAD = `out vec2 vN; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); vN=p; gl_Position=vec4(p,0.,1.); }`;

  const S = {};

  // ---------- the open sky ----------
  S.sky = [HEAD + QUAD, HEAD + VIEW + SKY + TONE + `
in vec2 vN; out vec4 o;
uniform sampler2D uWay; uniform mat3 uToGal; uniform vec4 uWayK; uniform vec3 uSunE,uPoleE;
void main(){
  vec3 d=direction(vN);
  if(d.z<-.13&&uSpace<.5){ o=vec4(0.,0.,0.,1.); return; }
  vec3 L=skyLight(d);
  float ext=uSpace>.5?1.:exp2(-.6311*(airmass(d.z)));       // 0.19 magnitudes per air mass
  vec3 g=uToGal*d;                                       // east-north-up to galactic
  float b=asin(clamp(g.z,-1.,1.)), v=.5-b/(2.*uWayK.x);
  if(v>0.&&v<1.){
    float u=atan(g.y,g.x)/(2.*PI);
    float p=textureLod(uWay,vec2(u,v),0.).r;
    float core=smoothstep(.45,.95,p);
    L+=mix(vec3(.96,1.,1.05),vec3(1.10,1.,.82),core)*p*p*uWayK.y*DARKCD*ext*uWayK.z;
  }
  if(uSpace<.5){                                          // zodiacal light: sunlight on dust between the planets
    float e=degrees(acos(clamp(dot(d,uSunE),-1.,1.))), be=degrees(asin(clamp(abs(dot(d,uPoleE)),0.,1.)));
    if(e>18.) L+=vec3(1.05,1.,.92)*8.3e-7*ext*(470.*pow(45./max(e,24.),2.3)*exp(-be/(9.+.22*e)));
  }
  o=vec4(dither(tone(L),gl_FragCoord.xy),1.);
}`];

  // ---------- stars and planets as points ----------
  S.star = [HEAD + VIEW + SKY + `
layout(location=0) in vec3 aPos; layout(location=1) in float aMag; layout(location=2) in vec4 aCol;
uniform mat3 uToSky; uniform vec3 uBeta; uniform vec4 uEye;   // zoom gain (magnitudes), pixel ratio, time, twinkle
uniform vec4 uHide,uHide2;                                          // direction and cos(radius) of the Moon's and the Sun's disc
uniform float uGrow;
out vec4 vC; out vec3 vS; flat out float vSpike;
float n1(float x){ return fract(sin(x)*43758.5453); }
void main(){
  vec3 e=uToSky*normalize(aPos+uBeta);
  gl_Position=vec4(3.,3.,3.,1.); gl_PointSize=1.; vC=vec4(0.); vS=vec3(0.); vSpike=0.;
  if(e.z<-.03&&uSpace<.5) return;
  if(dot(e,uHide.xyz)>uHide.w||dot(e,uHide2.xyz)>uHide2.w) return;
  vec3 d=uSpace>.5?e:lifted(e);
  vec4 q=project(d); if(q.z<-1.||abs(q.x)>1.06||abs(q.y)>1.08) return;
  float X=uSpace>.5?0.:airmass(d.z);
  float open=faintest(dot(skyLight(d),LUM))+uEye.x, lim=open-.19*(X-1.);
  float m=aMag;
  float id=n1(float(gl_VertexID)*12.9898+4.1);
  float tw=uEye.w*aCol.a*min(.42,.045*pow(max(X,1.),1.45)), t=uEye.z;
  float f=sin(t*(17.+9.*id)+id*50.)*.5+sin(t*(29.+13.*id)+id*90.)*.32+sin(t*(47.+7.*id)+id*20.)*.18;
  m+=tw*f*1.6;
  float x=lim-m;                                              // magnitudes to spare
  if(x<-.45) return;
  float show=smoothstep(-.45,.9,x);
  x=max(0.,x); x+=.75*clamp(6.2+uEye.x-open,0.,5.)*smoothstep(-.1,1.1,x);   // a star well clear of a moonlit or dusky sky still blazes
  float s=(.60+.135*x+.021*x*x)*uGrow;                       // core size, css pixels
  float peak=clamp(.17+.175*x+.004*x*x,0.,1.)*show;
  float halo=clamp((x-4.2)*.05,0.,.24);
  vec3 c=aCol.rgb; float sat=smoothstep(1.2,5.5,x);
  c=mix(vec3(dot(c,LUM)),c,sat);
  if(tw>.1) c*=1.+tw*.5*vec3(sin(t*31.+id*9.),sin(t*37.+id*5.+2.),sin(t*41.+id*7.+4.))*sat;
  c/=max(c.r,max(c.g,c.b));
  vec3 dim=exp2(-vec3(.13,.19,.30)*3.3219*.4*(X-1.)); dim/=max(dim.r,1e-4); c*=mix(vec3(1.),dim,sat*step(uSpace,.5));
  float r=max(2.6*s+1.,halo>0.?9.*s:0.);
  vC=vec4(c,peak); vS=vec3(r*uEye.y,s*uEye.y,halo);
  gl_PointSize=2.*r*uEye.y+1.; gl_Position=vec4(q.xy,0.,1.);
}`, HEAD + `
in vec4 vC; in vec3 vS; out vec4 o;
void main(){
  float r=length(gl_PointCoord-.5)*(2.*vS.x+1.);
  float core=exp(-r*r/(2.*vS.y*vS.y*.62));
  float h=vS.z>0.?vS.z*exp(-r/(vS.y*1.9))*smoothstep(vS.x,vS.x*.35,r):0.;
  vec3 c=mix(vC.rgb,vec3(1.),core*.55*vC.a);
  o=vec4(c*vC.a*core+vC.rgb*h*vC.a,0.);
}`];

  // ---------- misty patches ----------
  S.mist = [HEAD + CORNERS + VIEW + `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aEast; layout(location=2) in vec3 aNorth; layout(location=3) in vec4 aData; // a, b (radians), peak brightness, kind
uniform mat3 uToSky; uniform float uSpaceV; out vec2 vP; out vec3 vD; flat out vec4 vK;
void main(){
  vec2 c=C[gl_VertexID]; float k=3.4; vP=c*k; vK=aData;
  vec3 e=uToSky*normalize(aPos+aEast*c.x*aData.x*k+aNorth*c.y*aData.y*k); vec3 d=uSpaceV>.5?e:lifted(e); vD=d;
  gl_Position=project(d); if(gl_Position.z<-1.||d.z<-.1) gl_Position=vec4(3.,3.,3.,1.);
}`, HEAD + VIEW + SKY + TONE + `
in vec2 vP; in vec3 vD; flat in vec4 vK; out vec4 o;
void main(){
  vec3 d=normalize(vD); float r=length(vP), q;
  if(vK.w<.5) q=exp(-r*1.7)*1.25;                                   // a galaxy: bright middle, long skirts
  else if(vK.w<1.5) q=exp(-r*r*.9)*(.85+.3*sin(vP.x*3.1+1.)*sin(vP.y*2.3));  // a cloud
  else if(vK.w<2.5) q=1.1*exp(-r*2.2);                              // a ball of stars
  else { vec2 b=vP*mat2(.94,-.34,.34,.94); q=.55*exp(-r*1.15)+.95*exp(-b.x*b.x*2.2-b.y*b.y*16.); q*=.9+.2*sin(vP.x*5.+vP.y*3.)*sin(vP.y*6.-vP.x*2.); } // the Large Cloud with its bar
  q*=smoothstep(3.4,2.2,r);
  vec3 L=skyLight(d), A=vec3(.97,1.,1.04)*vK.z*q*exp2(-.6311*(uSpace>.5?0.:airmass(d.z)));
  o=vec4(max(vec3(0.),tone(L+A)-tone(L)),0.);
}`];

  // ---------- lines between stars, paths of planets ----------
  S.line = [HEAD + CORNERS + VIEW + SKY + `
layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; layout(location=2) in vec4 aTint;  // ends (J2000) with trims in css pixels
uniform mat3 uToSky; uniform float uDpr,uWidth,uSpaceV,uFade; out float vE; out float vL; out vec4 vT; flat out float vLen;
void main(){
  vec3 a=uToSky*aA.xyz,b=uToSky*aB.xyz; if(uSpaceV<.5){a=lifted(a);b=lifted(b);}
  vec4 p=project(a),q=project(b); gl_Position=vec4(3.,3.,3.,1.); vT=aTint;
  if(p.z<-1.||q.z<-1.||(a.z<-.12&&b.z<-.12&&uSpaceV<.5)) return;
  vec2 P=p.xy*uSize*.5,Q=q.xy*uSize*.5,t=Q-P; float l=length(t); if(l<.01) return; t/=l;
  float g=aA.w*uDpr,h=aB.w*uDpr; if(l<=g+h+1.) return; P+=t*g; Q-=t*h; l-=g+h;
  vec2 n=vec2(-t.y,t.x); float w=uWidth*uDpr*.5+1.;
  float s=C[gl_VertexID].x, k=C[gl_VertexID].y*.5+.5;
  vE=s*w; vL=k*l; vLen=l; if(uFade>.5&&uSpaceV<.5) vT.a*=smoothstep(.9,6.6,faintest(dot(skyLight(k>.5?b:a),LUM)));
  gl_Position=vec4((mix(P,Q,k)+n*s*w)/(uSize*.5),0.,1.);
}`, HEAD + `
in float vE; in float vL; in vec4 vT; flat in float vLen; uniform float uDpr,uWidth,uAlpha; out vec4 o;
void main(){ float a=clamp(uWidth*uDpr*.5+.5-abs(vE),0.,1.)*min(1.,min(vL,vLen-vL)/(5.*uDpr)+.25); a*=vT.a*uAlpha; o=vec4(vT.rgb*a,0.); }`];

  // ---------- Sun, Moon and planets as discs ----------
  S.disc = [HEAD + CORNERS + VIEW + `
uniform vec3 uDir; uniform float uReach; out vec3 vD; out vec2 vP;
void main(){
  vec2 c=C[gl_VertexID];
  vec3 u=normalize(cross(abs(uDir.z)>.98?vec3(0.,1.,0.):vec3(0.,0.,1.),uDir)),v=cross(uDir,u);
  vP=c*tan(min(uReach,1.2)); vec3 d=normalize(uDir+u*vP.x+v*vP.y); vD=d; gl_Position=project(d); if(gl_Position.z<-1.) gl_Position=vec4(3.,3.,3.,1.);
}`, HEAD + VIEW + SKY + TONE + `
in vec3 vD; in vec2 vP; out vec4 o;
uniform int uWhat; uniform float uReachF; // 0 Sun, 1 Moon, 2 planet
uniform vec3 uBody,uLight,uAir,uOther,uShadow; uniform float uRadius,uOtherR,uPix,uBright,uGlare,uLeft; uniform vec4 uShadowR;
uniform mat3 uAxes; uniform sampler2D uFace; uniform vec4 uKind; uniform vec3 uInk,uInk2; uniform vec4 uRing;
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y); }
void main(){
  vec3 seen=normalize(vD), d=unlifted(seen);         // true direction behind this pixel
  float sep=length(d-uBody), rho=sep/uRadius, aa=uPix/uRadius;
  vec3 sky=skyLight(seen); vec3 base=tone(sky); 
  if(uWhat==0){
    float disc=smoothstep(1.+aa*.5,1.-aa*.5,rho);
    float bite=smoothstep(uOtherR-uPix*.5,uOtherR+uPix*.5,length(d-uOther));
    float limb=.42+.58*sqrt(max(0.,1.-rho*rho));
    vec3 hue=uAir/max(uAir.r,max(uAir.g,uAir.b));
    vec3 face=mix(pow(hue,vec3(.38)),vec3(1.),.30+.6*smoothstep(.05,.45,uAir.g))*mix(1.,limb*1.25,.18); face=max(face,min(vec3(1.),base*1.06));
    float on=disc*bite;
    // glare in the eye round the uncovered part
    float g=uLeft>0.?uGlare*pow(uLeft,.3)*(.9/(1.+pow(rho*.42,2.1))+.10*exp(-rho*.05)):0.;
    vec3 add=hue*g*(1.-on)*mix(1.,.55,smoothstep(.1,.5,uAir.g))*(1.-base)*(1.-uTotal);
    if(uTotal>0.){                                     // the corona, Baumbach's brightness law, with streamers
      vec3 w=d-uBody; vec3 e1=normalize(cross(uBody,uAxes[2])),e2=cross(uBody,e1); float x=dot(w,e1)/uRadius,y=dot(w,e2)/uRadius; float an=atan(y,x);
      float st=.62+.42*pow(abs(cos(an+.18*sin(an*2.+1.))),2.2)+.16*sin(an*3.+.7)*smoothstep(1.,2.5,rho)+.07*sin(an*8.+2.*sin(an*3.)+rho*.5)+.035*sin(an*21.+3.*sin(an*5.)+rho);
      float R=max(1.0,rho); float K=2.565/pow(R,17.)+1.425/pow(R,7.)+.0532/pow(R,2.5)*st*st*(1.4-.5*abs(sin(an)));
      vec3 cor=vec3(1.,.98,.95)*1.6e3*K*uAir.g;
      float prom=smoothstep(.985,1.0,rho)*smoothstep(1.035,1.0,rho)*smoothstep(.72,.86,n2(vec2(an*7.,2.)));
      add+=(max(vec3(0.),tone(sky+cor)-base)+vec3(.95,.28,.34)*prom*.8)*bite*uTotal;
    }
    add*=smoothstep(uReachF,uReachF*.5,sep);
    float shade=(1.-bite)*uTotal*.72; o=vec4(face*on+add*(1.-on),max(on,shade)); if(on<=0.&&shade<=0.&&max(add.r,add.g)<.003) discard;
    return;
  }
  // a globe: which point of it are we looking at?
  vec3 z=-uBody; vec3 w=(d-uBody)/uRadius;
  if(uWhat==2){                                      // planets are too small for sines and cosines in single precision: work from the middle outwards
    vec3 u=normalize(cross(abs(uBody.z)>.98?vec3(0.,1.,0.):vec3(0.,0.,1.),uBody)); w=(u*vP.x+cross(uBody,u)*vP.y*uKind.z)/uRadius; }
  float r2=dot(w,w);
  float squash=1.;
  if(uWhat==2&&uKind.y>0.){ float yy=dot(w,uAxes[2]); squash=1.+yy*yy/max(r2,1e-5)*uKind.y; r2*=squash*squash; w*=squash; }
  float R=sqrt(r2), disc=smoothstep(1.+aa*.5,1.-aa*.5,R);
  vec3 n=normalize(w+z*sqrt(max(0.,1.-r2)));
  float mu0=dot(n,uLight), mu=max(.05,dot(n,z));
  if(uWhat==1){
    vec3 s=uAxes*n; float lon=atan(s.y,s.x),lat=asin(clamp(s.z,-1.,1.));
    float alb=texture(uFace,vec2(lon/(2.*PI)+.5,.5-lat/PI)).r;
    float shade=smoothstep(-.02,.06,mu0)*clamp(2.*mu0/(mu0+mu+.02),0.,1.15)*mix(1.,.86,1.-mu);
    // the Earth's shadow, soft-edged and red inside
    float sh=length(d-uShadow); float um=smoothstep(uShadowR.x*1.035,uShadowR.x*.955,sh), pe=smoothstep(uShadowR.y,uShadowR.x,sh);
    float deep=clamp(1.-sh/uShadowR.x,0.,1.);
    vec3 lightLeft=mix(vec3(1.-.985*pe),mix(vec3(9e-5,2.5e-5,1.2e-5),vec3(1.8e-5,3.4e-6,1.4e-6),smoothstep(0.,.75,deep)),um);
    float earthshine=uKind.x;
    vec3 L=(shade*lightLeft*uBright+earthshine*vec3(.85,.95,1.1))*uAir*(.13+1.12*alb);
    // an eye looking at the Moon settles to the Moon, unless the sky is brighter still
    float small=smoothstep(.05,.22,aa), Y=max(1e-9,dot(L,LUM)), r=Y/uKind.y, y=1.25*pow(r,1.3)*smoothstep(-.02,.4,r)+.12*pow(r,.3)+.10*smoothstep(.0,.2,r)*(1.-smoothstep(.2,.7,r)); y*=1.+1.6*small*smoothstep(.02,.3,r);   // seen small, it dazzles
    float D=1.-exp(-y); vec3 hue=mix(vec3(1.),L/Y,mix(.95,.72,smoothstep(.1,.8,D))); vec3 m=max(vec3(0.),hue*D); float over=max(m.r,max(m.g,m.b)); if(over>1.) m=mix(m/over,vec3(1.),1.-1./(1.+(over-1.)*.55)); m=pow(m,vec3(1./2.2));
    vec3 c=mix(base+m*(1.-base),tone(sky+L),smoothstep(.35,3.,uTone.x/uKind.y));
    vec3 tint=mix(vec3(1.),uAir/max(uAir.r,1e-4),.8); float strong=smoothstep(.2,.8,D);
    float g=uGlare/(1.+pow(sep/.011,1.7));
    vec3 halo=tint*g*smoothstep(uReachF,uReachF*.4,sep)*(1.-base);
    o=vec4(c*disc+halo*(1.-disc*smoothstep(0.,.3,strong)),disc); if(disc<=0.&&max(halo.r,halo.g)<.003) discard;
    return;
  }
  // planets
  vec3 c=vec3(0.); float al=0.;
  float lat=dot(n,uAxes[2]); vec3 ink=uInk;
  if(uKind.x>.5&&uKind.x<1.5){ float b=sin(lat*13.+.6*sin(lat*7.))*.5+.5; b*=smoothstep(.95,.5,abs(lat)); ink=mix(uInk,uInk2,b*.75+.12*n2(vec2(atan(dot(n,uAxes[1]),dot(n,uAxes[0]))*9.,lat*26.))); }
  else if(uKind.x>1.5) ink=mix(uInk,uInk2,(sin(lat*9.)*.5+.5)*.6);
  float lit_=smoothstep(-.03,.12,mu0)*mix(.45,1.,sqrt(clamp(mu0,0.,1.)))*mix(.7,1.,sqrt(mu));
  c=ink*lit_; al=disc;
  if(uRing.x>0.){                                      // Saturn's rings, flat round the equator
    vec3 pole=uAxes[2]; float sb=dot(pole,z); vec3 w0=w/squash; float back=-dot(w0,pole)/(abs(sb)<.004?.004:sb); vec3 p=w0+z*back; float q=length(p);
    float blur=aa*1.4/max(.08,abs(sb))+.01;
    float ring=smoothstep(uRing.x-blur,uRing.x+blur,q)*smoothstep(uRing.y+blur,uRing.y-blur,q);
    float cas=1.-.85*smoothstep(1.93-blur,1.96,q)*smoothstep(2.04+blur,2.01,q);
    float tone_=mix(.62,1.,smoothstep(1.45,1.6,q))*mix(1.,.72,smoothstep(1.98,2.05,q))*(.94+.06*sin(q*60.));
    ring*=cas*mix(.55,1.,smoothstep(1.24,1.55,q)); 
    bool front=back>0.; float hidden=front?0.:disc;
    // the globe's shadow falls on the ring behind it
    float sd=dot(p,uLight); vec3 off=p-uLight*sd; float shd=sd<0.?smoothstep(.98,1.02,length(off)):1.;
    float ra=ring*(1.-hidden); vec3 rc=vec3(.95,.87,.70)*tone_*.95*shd;
    c=mix(c*al,rc,ra)/max(1e-4,mix(al,1.,ra)); al=mix(al,1.,ra);
  }
  if(al<=0.) discard;
  o=vec4((base+c*uBright*(1.-base))*al,al);
}`];

  // ---------- hills, fields, and the ground ----------
  S.land = [HEAD + QUAD, HEAD + VIEW + SKY + TONE + `
in vec2 vN; out vec4 o;
uniform sampler2D uHeights; uniform vec3 uGrass,uField0,uField1,uField2,uWood,uRock,uAmb,uDirect; uniform float uSnow,uPixel,uSeed,uSeasonDry; uniform vec4 uLandK;
float h2(vec2 p){ return hash(p+uSeed); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y); }
float fbm(vec2 p){ return noise(p)*.5+noise(p*2.03+7.)*.27+noise(p*4.1+3.)*.15+noise(p*8.3+1.)*.08; }
vec4 at(float u){ return texture(uHeights,vec2(u,.5)); }
void main(){
  vec3 d=direction(vN); float alt=degrees(asin(clamp(d.z,-1.,1.)));
  if(alt>9.) discard;
  float az=atan(d.x,d.y), u=az/(2.*PI);
  vec4 H=at(u); float px=uPixel;
  float a0=smoothstep(-px,px,H.x-alt),a1=smoothstep(-px,px,H.y-alt),a2=smoothstep(-px,px,H.z-alt),a3=smoothstep(-px,px,H.w-alt);
  float cover=max(max(a0,a1),max(a2,a3)); cover=max(cover,smoothstep(px,-px,alt)); if(cover<=0.) discard;
  vec3 hz=skyLight(normalize(vec3(d.xy,max(.012,.35*d.z)))); vec3 hazeUp=mix(hz,skyLight(normalize(vec3(d.xy,.12))),.35);
  vec2 sunDir=normalize(uSun.xy+1e-5); float du=1./4096.;
  vec4 slope=(at(u+3.*du)-at(u-3.*du))/(6.*360./4096.);           // degrees up per degree along
  float side=dot(vec2(cos(az),-sin(az)),sunDir);                      // is the light from the right?
  vec4 faceLit=clamp(.55-slope*side*.9,.05,1.15);
  vec3 amb=uAmb/PI, dir=uDirect/PI;
  float low=1.;
  // far mountains
  vec3 col=vec3(0.);
  { float s=fbm(vec2(u*900.,alt*3.)); float up=(alt)/max(.3,H.x); vec3 k=mix(mix(uWood,uField0,.5),uRock,smoothstep(.25,.7,up+s*.4-.2)); k=mix(k,vec3(.75,.78,.82),uSnow*smoothstep(uLandK.y,uLandK.y+.5,alt+s*1.1)*1.);
    vec3 L=k*(amb+dir*faceLit.x*(.7+.6*s)); col=mix(L,hazeUp,uLandK.x); }
  { float s=fbm(vec2(u*1500.,alt*7.)); vec3 k=mix(uWood,mix(uField0,uRock,.25),smoothstep(.40,.62,s)); k=mix(k,vec3(.72,.75,.80),uSnow*smoothstep(uLandK.y,uLandK.y+.6,alt+s*1.4+.6));
    vec3 L=k*(amb+dir*faceLit.y*(.7+.6*s)); col=mix(col,mix(L,hazeUp,uLandK.x*.62),a1); }
  // the valley: true perspective, fields on flat ground seen from a hill 70 m high
  float dep=max(.06,-alt+.02+max(0.,H.z)*.35), dist=.07/tan(radians(dep));             // km
  { vec2 g=vec2(sin(az),cos(az))*dist*3.1; vec2 w=g+.35*vec2(noise(g*1.3),noise(g*1.3+9.)); vec2 cell=floor(w); vec2 f=fract(w);
    float hedge=smoothstep(.055,.0,min(min(f.x,f.y),min(1.-f.x,1.-f.y))); float pick=h2(cell); vec3 k=pick<.4?uField0:pick<.72?uField1:uField2; k*=.88+.24*h2(cell+3.); float tilt=h2(cell+5.)*3.14; k*=.94+.12*noise(mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt))*w*vec2(1.,14.))*exp(-dist*.5);
    float wood=smoothstep(.62,.70,noise(g*.55+31.)+.18*noise(g*6.)-uLandK.w); k=mix(k,uWood*(.8+.5*noise(g*24.)),max(wood,hedge*.75*uLandK.z)*step(.001,uLandK.z)+0.);
    float rise=smoothstep(-.35,.1,alt-(-.3)); k=mix(k,uWood*(.75+.6*fbm(vec2(u*5200.,alt*30.))),clamp(rise*uLandK.z*1.1,0.,1.)*smoothstep(H.z-.55,H.z-.1,alt));
    vec3 L=k*(amb+dir*mix(.62,faceLit.z*.95,rise*smoothstep(H.z-.6,H.z,alt)*uLandK.z)); float hazeN=1.-exp(-dist/26.); col=mix(col,mix(L,hazeUp,clamp(hazeN,0.,.85)*uLandK.x*1.15),max(a2,smoothstep(px,-px,alt))); }
  // the hill under your feet
  { float dd=max(0.,H.w-alt); float s=fbm(vec2(u*2600./(1.+dd*.25),dd*2.6)); float blades=noise(vec2(u*9000./(1.+dd*.3),dd*1.4+s)); vec3 k=uGrass*(.62+.42*s+.42*blades)*mix(1.,.72,smoothstep(0.,26.,dd)); k=mix(k,k*vec3(1.35,1.08,.75),uSeasonDry*.8);
    vec3 L=k*(amb*.9+dir*(.55+.35*s)); col=mix(col,L,a3); }
  vec3 c=ground(col);
  o=vec4(dither(c,gl_FragCoord.xy)*cover,cover);
}`];

  // ---------- trees on the hill ----------
  S.tree = [HEAD + VIEW + `
layout(location=0) in vec4 aT; layout(location=1) in vec2 aU; uniform float uWind; out vec2 vT; flat out float vLay; out float vHi;   // azimuth, foot altitude, height, picture; flip
void main(){
  int i=gl_VertexID; float k=float(i/2)/6.; float s=(i%2==0)?-1.:1.; float hgt=radians(aT.z), foot=radians(aT.y);
  float alt=foot+hgt*k; float w=hgt*.5*s; float sway=uWind*k*k*hgt*.012*sin(aT.x*7.);
  float az=aT.x+(w+sway)/max(.3,cos(alt));
  vec3 e=vec3(sin(az)*cos(alt),cos(az)*cos(alt),sin(alt)); vT=vec2(s*aU.x*.5+.5,1.-k); vLay=aT.w; vHi=k; gl_Position=project(e); if(gl_Position.z<-1.) gl_Position=vec4(3.,3.,3.,1.);
}`, HEAD.replace('sampler3D;', 'sampler3D; precision highp sampler2DArray;') + SKY + TONE + `
in vec2 vT; flat in float vLay; in float vHi; out vec4 o; uniform sampler2DArray uTrees; uniform vec3 uLeaf,uAmb,uDirect; uniform float uSnow;
void main(){ vec4 t=texture(uTrees,vec3(vT,vLay)); if(t.a<.02) discard; float v=t.r/max(t.a,.01); vec3 k=mix(uLeaf*vec3(1.1,.85,.8)*.55,uLeaf*1.25,smoothstep(.3,.8,v));
  vec3 L=k*(uAmb/PI*(.45+.8*v)+uDirect/PI*(.25+1.1*v*v)); o=vec4(ground(L)*t.a,t.a); }`];

  // ---------- grass at the edge of the hill ----------
  S.grass = [HEAD + VIEW + `
layout(location=0) in vec4 aG; uniform float uWind,uTime,uHeightScale; uniform sampler2D uHeights; out float vK; out float vV;           // azimuth, height, lean, phase
void main(){
  int i=gl_VertexID; float k=float(i/2)/4.; float s=(i%2==0)?-1.:1.; float u=aG.x/(2.*PI); float foot=texture(uHeights,vec2(u,.5)).w-.16-.55*fract(aG.w*7.3);
  float h=aG.y*uHeightScale; float bend=aG.z+uWind*(.34*sin(uTime*1.3+aG.x*9.+aG.w)+.16*sin(uTime*2.9+aG.x*31.+aG.w*3.));
  float alt=radians(foot+h*k*(1.-.18*bend*bend*k)); float wid=radians(.052)*(1.-k*.96)*(.7+.6*fract(aG.w*3.7)); float az=aG.x+(radians(h*bend*k*k*.8)+s*wid)/cos(alt);
  vK=k; vV=fract(aG.w*5.1); vec3 e=vec3(sin(az)*cos(alt),cos(az)*cos(alt),sin(alt)); gl_Position=project(e); if(gl_Position.z<-1.) gl_Position=vec4(3.,3.,3.,1.);
}`, HEAD + SKY + TONE + `
in float vK,vV; out vec4 o; uniform vec3 uGrass,uAmb,uDirect; uniform float uSeasonDry;
void main(){ vec3 k=uGrass*(.55+.75*vK+.4*vV); k=mix(k,k*vec3(1.35,1.08,.75),uSeasonDry*(.6+.4*vV)); vec3 L=k*(uAmb/PI*(.6+.5*vK)+uDirect/PI*(.4+.7*vK)); o=vec4(ground(L),1.); }`];

  // ---------- lamps in the valley ----------
  S.lamp = [HEAD + VIEW + `
layout(location=0) in vec4 aL; layout(location=1) in vec3 aC; uniform float uDpr; out vec4 vC;
void main(){ float a=radians(aL.y); vec3 e=vec3(sin(aL.x)*cos(a),cos(aL.x)*cos(a),sin(a)); gl_Position=project(e); if(gl_Position.z<-1.||aL.w<=0.) gl_Position=vec4(3.,3.,3.,1.); gl_PointSize=aL.z*uDpr*3.4+1.; vC=vec4(aC,aL.w); }`,
  HEAD + `in vec4 vC; out vec4 o; void main(){ float r=length(gl_PointCoord-.5)*2.; float g=exp(-r*r*7.)+.16*exp(-r*2.6)*(1.-r); if(r>1.) discard; o=vec4(vC.rgb*g*vC.a,0.); }`];

  root.Shaders = S;
})(window);
