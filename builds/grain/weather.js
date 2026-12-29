/* The weather. It follows from the day and the hour alone, so there is nothing to save: the first day is fair, the second has a shower in the afternoon, and after that nobody can say.
   Rain lies longest where feet have worn the ground hollow. After it comes a rainbow, if the sun is low enough; and the morning after it, mist. */
(function (root) {
'use strict';
const { THREE: T, Ink: I, Land: L, Ui: U, Game: G, Folk, Town } = root, F = G.flags, w = I.weather, calm = root.Game.calm, snd = (n, o) => root.Sound && root.Sound.play(n, o);
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, H = (a, b) => L.hash(a * 3 + 11, b * 7 + 5);

/* ---------- what each day brings: showers as [begins, ends], in hours counted from that day's midnight ---------- */
function showers(n) { if (n <= 0) return []; if (n === 1) return [[14.9, 17.3]]; const k = H(n, 1); if (k < .46) return []; if (k < .76) { const a = 7.5 + 9 * H(n, 2); return [[a, a + 1.3 + 1.5 * H(n, 3)]]; } if (k < .88) { const a = 8 + 3 * H(n, 2); return [[a, a + 1.5], [a + 4.2, a + 6 + H(n, 3)]]; } return [[21.5, 25.5 + 2 * H(n, 3)]]; }
function mist(n) { return n <= 0 ? 0 : n === 1 ? .75 : showers(n - 1).length ? 1 : H(n, 4) < .4 ? .8 : 0; }
/* t: hours since midnight of the first day */
function at(t) {
  const o = { cloud: 0, rain: 0, wet: 0, mist: 0, bow: 0 }, n = Math.floor(t / 24); for (const d of [n - 1, n]) for (const [a, b] of showers(d)) { const x = t - d * 24, c = sm(a - 1.5, a - .1, x) * (1 - sm(b - .35, b + .7, x)), r = sm(a, a + .4, x) * (1 - sm(b - .3, b + .12, x)); o.cloud = Math.max(o.cloud, c); o.rain = Math.max(o.rain, r); o.wet = Math.max(o.wet, sm(a, a + .55, x) * (1 - sm(b + .5, b + 4.6, x))); o.bow = Math.max(o.bow, sm(b - .25, b + .2, x) * (1 - sm(b + .8, b + 1.7, x))); }
  const h = t - n * 24; o.mist = Math.max(mist(n) * sm(3.6, 5.6, h) * (1 - sm(7.4, 10.4, h)), mist(n + 1) * .35 * sm(21.5, 24, h), mist(n) * .35 * (1 - sm(1.5, 3.8, h))); o.mist = Math.max(o.mist, .22 * o.wet * (1 - o.rain)); return o;
}
let force = null; const CLEAR = { cloud: 0, rain: 0, wet: 0, mist: 0, bow: 0, snow: 0, flakes: 0 }, now = () => { if (!G.started) return CLEAR; if (force) return force; const t = 9 + G.you.t, o = { ...CLEAR, ...at(t) }; return root.Snow ? root.Snow.over(o, t) : o; };

/* ---------- rain that can be seen ---------- */
let mesh = null; const roof = { value: 0 }; let under = 0;
function build(scene) {
  const N = 2100, M = 400, g = new T.InstancedBufferGeometry(), s = new Float32Array((N + M) * 4); g.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); let q = 9; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < N + M; i++) s.set([r(), r(), r(), i % 6 === 5 ? 1 : 0], i * 4); g.setAttribute('seed', new T.InstancedBufferAttribute(s, 4)); g.instanceCount = 0; g.userData.all = N + M;
  mesh = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { ...I.U, uRoof: roof }, vertexShader: `attribute vec4 seed; uniform float uTime; uniform vec2 uWind; uniform sampler2D uHigh; uniform vec4 uBox; varying vec2 v,te; varying float a,kind; varying vec3 w; float high(vec2 p){ return texture2D(uHigh,((p-uBox.xy)/uBox.zw*256.+.5)/257.).r; } float h1(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
    void main(){ v=vec2(position.x*2.,position.y); kind=seed.w; vec3 c=cameraPosition; te=vec2(0.,1.); float pull=0.; if(kind<.5){ vec3 box=vec3(20.,13.,20.), vel=vec3(uWind.x*2.4,-10.5-2.*seed.x,uWind.y*2.4), p=seed.xyz*box+vel*mod(uTime,520.); p=c+mod(p-c,box)-box*.5; vec3 ax=normalize(vel); float d=distance(p,c); vec3 rt=normalize(cross(ax,p-c)); w=p+ax*(position.y-.5)*(.55+.4*seed.z)+rt*position.x*(.0055+d*.0012); a=smoothstep(.7,2.2,d)*smoothstep(10.,6.,d); }
      else { float t=uTime*2.6+seed.x*9., k=floor(t); t=fract(t); vec2 p=vec2(h1(vec2(k,seed.y*91.)),h1(vec2(k+7.,seed.z*83.)))*15.; p=c.xz+mod(p-c.xz,15.)-7.5; vec3 q=vec3(p.x,high(p)+.012,p.y); vec3 rt=normalize(cross(vec3(0.,1.,0.),q-c)); vec3 to=normalize(c-q); te=vec2(t,max(.10,to.y)); /* a ring that opens on the ground, and three drops that jump out of it */ w=q+rt*position.x*.15+cross(to,rt)*(position.y*.15-.055); pull=.16; a=smoothstep(8.,4.,distance(q,c)); }
      gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); if(pull>0.){ vec4 d=projectionMatrix*viewMatrix*vec4(w+normalize(c-w)*pull,1.); gl_Position.z=d.z/d.w*gl_Position.w; } }`, fragmentShader: `${I.COMMON} uniform float uRoof; varying vec2 v,te; varying float a,kind; varying vec3 w; float jump(vec2 p,float x,float h,float t){ return smoothstep(.0058,.0022,length(p-vec2(x*t,h*4.*t*(1.-t)))); } void main(){ float k; if(kind<.5) k=(1.-v.x*v.x)*sin(v.y*3.1416)*.50; else { vec2 p=vec2(v.x*.075,v.y*.15-.055); float t=te.x, r=length(vec2(p.x,p.y/te.y)); k=smoothstep(.008,.001,abs(r-.010-.050*t))*(1.-t)*(1.-t)*.8+smoothstep(.014,.0,r)*smoothstep(.16,.0,t)*.7; float u=t*1.7; if(u<1.) k+=.75*(jump(p,-.040,.052,u)+jump(p,.027,.066,u)+jump(p,.052,.034,u)); } k*=a*(1.-uRoof); if(k<.012) discard; vec3 c=mix(uFog*uFog,vec3(.75,.82,.9)*(.12+.88*uDay),.45)*1.5; gl_FragColor=vec4(tone(c),k*(.35+.65*uRain)); }` }));
  mesh.frustumCulled = false; mesh.userData.noShade = true; mesh.renderOrder = 6; mesh.name = 'rain'; mesh.visible = false; scene.add(mesh);
}
/* dew: from three in the morning, under a clear sky; by half past ten the sun has had it */
let dewDay = null; function dewy() { const h = G.hourNow() % 24, d = G.started ? Math.floor((G.you.t + 9 - 3) / 24) : 0; if (dewDay !== d) { if (dewDay !== null && w.snow < .05) L.dew.fall(); dewDay = d; } I.U.uDew.value = sm(3, 5.4, h) * (1 - sm(8, 10.6, h)) * (1 - w.wet) * (1 - .75 * w.cloud) * (1 - Math.min(1, w.snow * 12)); }
const key = ['cloud', 'rain', 'wet', 'mist', 'bow', 'snow', 'flakes']; function follow() { if (root.Snow && !force) root.Snow.plan(); const o = now(); for (const k of key) w[k] = o[k]; if (root.Snow) root.Snow.ground(); }
let wasRain = 0, said = 0; /* coming back into rain is not the same as rain beginning */ G.begun(() => { wasRain = 1; said = 8; });
function each(dt) {
  follow(); const me = G.me, in0 = me.zone || (G.parts.roofed && G.parts.roofed()); under += ((in0 ? 1 : 0) - under) * Math.min(1, dt * 7); roof.value = under; if (mesh) { mesh.visible = w.rain > .02 && under < .98; mesh.geometry.instanceCount = Math.round(mesh.geometry.userData.all * (.3 + .7 * w.rain) * (I.U.uLite.value ? .6 : 1) * (calm.matches ? .5 : 1)); }
  dewy(); L.damp = w.wet; /* soft ground takes a footprint sooner, and grass is glad of the wet */
  if (U.talking() || (G.mode && !G.mode.walk)) return; const free = !in0; said -= dt;
  if (free && w.rain > .25 && wasRain <= .25 && said < 0) { said = 60; F.rained = (F.rained || 0) + 1; U.say(Folk.cycle('rain', ['It has begun to rain. Every road in the valley turns into the shape of its own middle.', 'Rain again. It lies in all the places where people walk.', 'Here it comes over the hill, on time, as if somebody had asked for it.', 'It rains. The grass has been waiting for this, and says nothing.'])); }
  if (free && w.bow > .7 && w.rain < .3 && !F.bow && G.hourNow() < 19) { F.bow = 1; U.say('The sun has come in under the cloud. There is a rainbow over by the hills, and nobody holds the practice.'); }
  if (free && w.mist > .6 && !F.misty && L.h(me.x, me.z) < 6) { F.misty = 1; U.say('The whole valley floor is under mist this morning. The church and the castle have been left out on top of it.'); }
  wasRain = w.rain;
}
G.every(each); G.ready.push(build); G.begun(follow);
/* the picture's hour is set before each picture; before play begins it is always fair */
const tread0 = L.tread; L.tread = (x, z, a) => tread0(x, z, a * (1 + .5 * (L.damp || 0))); const heal0 = L.heal; L.heal = h => { heal0(h * (1 + .5 * (L.damp || 0))); follow(); dewy(); };

/* ---------- people say what people say ---------- */
const wet = () => w.rain > .3, known = who => (Folk.TALK[who] || []).some(e => Folk.said(e.id)), rain = (who, ...lines) => { const l = Folk.TALK[who]; if (l) l.unshift({ id: 'wet' + who, when: () => wet() && known(who), run: async s => { for (const x of lines) await s(x); } }); };
G.ready.push(() => {
  rain('nell', 'You will have wet feet.', 'I like it. It makes the same sound as the loom, if you do not listen too closely.');
  rain('tam', 'Rain makes a crust soft on the outside and hard underneath. It should be the other way about.', 'So should a good many people.');
  rain('hob', 'I only fought once in the rain. We both slipped, and then we both laughed.', 'There is no card for that at the Guild. I looked.');
  rain('errand', 'I know where every puddle is. You go round by the wall, and then it is only one long step.', 'I did not learn it. I just got wet a lot.');
  rain('hedger', 'That will do the hedge more good than I have, all this year.', 'You can see where everybody walks, in the wet. It is written down in puddles.');
  rain('wat', 'I am not wet. I am standing inside a very slow waterfall.', 'The fiddle is under my coat. It is the dry one of the two of us.');
  rain('anna', 'Hear it on the forge roof? You quench a thing all at once. The sky does it by the thimble.');
  rain('marl', 'More water, more wheel. More wheel, more flour.', 'Nobody has ever thanked the rain for a loaf.');
  rain('midwife', 'They always come in the rain. I do not know why. Perhaps they hear it, and want to see.');
});
root.Weather = { at, showers, mist, follow, get force() { return force; }, set force(o) { force = o ? { ...CLEAR, ...o } : null; follow(); G.shade(); } };
void Town;
})(typeof globalThis !== 'undefined' ? globalThis : this);
