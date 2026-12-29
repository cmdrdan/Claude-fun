/* The first snow. It comes in the night after the ending, when the lanterns on the green are out; whoever only wanders has it in the fifth night; after that it comes again about once a week.
   In the morning there is not a path in the whole valley. By noon the people have trodden every one of them again.
   Everything follows from one number that is kept: F.snowT, the hour (counted from the first midnight) in which it last began to fall. */
(function (root) {
'use strict';
const { THREE: T, Ink: I, Land: L, Yard: Y, Ui: U, Game: G, Folk, Town, People } = root, F = G.flags, me = G.me, w = I.weather, calm = G.calm, PI = Math.PI, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, snd = (n, o) => root.Sound && root.Sound.play(n, o), { cycle, once } = Folk;

/* ---------- when ----------
   hours after it began: at 5.6 all of it has come down, at 36 it begins to go, at 53 it is gone */
const LAID = 5.6, LIES = 36, GONE = 53, AGAIN = 8, NIGHT = 23.3; const clock = () => G.you.t + 9, dayOf = t => Math.floor((t + 5) / 24), night = n => n * 24 + NIGHT, E = () => F.ending, since = () => (F.snowT === undefined ? 1e9 : clock() - F.snowT);
function next() { if (F.spring) return 1e9; const last = F.snowT; let s = last === undefined ? night(4) : night(Math.floor((last - 4) / 24) + AGAIN); if (E() && !F.snowEnd) s = Math.min(s, night(dayOf(F.endAt || 0) + (root.Dance && root.Dance.first ? root.Dance.first() : 0))); if (last !== undefined) while (s < last + GONE + 6) s += 24; return s; }
let seen = null; function plan() {
  const c = clock(); if (F.training || !G.started) { seen = c; return; } if (since() > GONE) { let s = next(); if (s <= c) { if (seen === null || s < seen - .01) { s = night(Math.floor((c - 4) / 24)); if (seen === null && s < c) s = c; } if (s <= c) { F.snowT = s; F.snows = (F.snows || 0) + 1; if (E()) F.snowEnd = 1; } } } seen = c; }
/* the sky and the ground, x hours after it began */
const lies = x => (x < 0 || x > GONE ? 0 : sm(.1, LAID, x) * (1 - clamp((x - LIES) / (GONE - LIES)))), falls = x => (x < 0 || x > 9 ? 0 : Math.max(sm(0, .7, x) * (1 - sm(4.9, 6.2, x)), .16 * sm(.2, 1, x) * (1 - sm(7.2, 8.8, x))));
function over(o, t) { /* the weather asks: this is what it would be without snow */ let x = t - (F.snowT === undefined ? 1e9 : F.snowT); if (x < 0 || x > GONE + 4) { const s = next(); x = t - s; if (x < -3 || x > 0) x = null; } if (x === null) return o; const k = lies(x), melt = clamp((x - LIES) / (GONE - LIES)) * (1 - sm(GONE, GONE + 4, x)); o.snow = k; o.flakes = falls(x); o.rain = 0; o.bow = 0; o.wet = .62 * sm(0, .35, melt); o.cloud = Math.max(sm(-2.6, -.2, x) * (1 - sm(6.2, 9.4, x)) * .96, x > 30 ? Math.min(o.cloud, .3) : 0); o.mist *= x < 9 ? .25 : .5; return o; }

/* ---------- on the ground ---------- */
let laid = null, begun = null, fillT = 0, owe = 0; function ground() {
  const x = since(), forced = root.Weather && root.Weather.force; L.dew.snow = w.snow; I.U.uSnow.value = w.snow; if (root.Town.snowed) root.Town.snowed(w.snow); if (forced) return; if (x > GONE) { if (laid) root.Prints.trail(null); laid = begun = null; return; }
  if (begun !== F.snowT) { begun = F.snowT; if (x < LAID) { L.dew.fall(); root.Prints.trail(null); } } /* a new snow is written by whoever is about in that night, also if one has slept right through it */ if (F.snowOf !== F.snowT) { F.snowOf = F.snowT; F.snowBy = ''; } if (x >= LAID && laid !== F.snowT) { laid = F.snowT; L.dew.fall(); root.Prints.wipe(); write(); owe = seenBefore ? 0 : x - LAID; } seenBefore = true;
}
let seenBefore = false; G.begun(() => { seen = null; laid = begun = null; seenBefore = false; });
/* how long ago the ground was last untouched: what was trodden before that is not to be seen */
L.dew.ago = h => (w.snow > .05 ? Math.max(0, since() - LAID) : ((h - 3) % 24 + 24) % 24);
/* does snow lie here, as thick as when it fell? 0 where it is trodden down to the earth */
const free = (x, z) => w.snow * (1 - L.dew.trod(x, z)), on = (x, y, z, zone) => !zone && w.snow > .22 && y < L.h(x, z) + .35 && !under(x, y, z) && L.dew.trod(x, z) < .86 && L.water(x, z) < L.h(x, z) + .02;
/* a roof over it: anything solid that begins well above the head */
const under = (x, y, z) => { if (G.parts.roofed && Math.hypot(x - me.x, z - me.z) < 1 && G.parts.roofed()) return true; return !!(root.Town && root.Town.floorKind && root.Town.floorKind(x, y, z, L.h(x, z)) === 'board'); };

/* ---------- seen from above ---------- */
let cx = 1e9, cz = 0, sh = null; const walkers = () => { const l = []; for (const p of People.list) l.push(p.g); for (const k in Folk.folk) l.push(Folk.folk[k].g); for (const b of People.beasts || []) l.push(b.g); for (const b of People.brass || []) l.push(b.g); if (root.Ball) l.push(root.Ball.group); return l; };
function look(R, scene, P) { if (w.snow < .003 && w.flakes < .01) { cx = 1e9; return; } const far = Math.hypot(P.x - cx, P.z - cz); if (far < 34 && sh === G.shades) return; cx = P.x; cz = P.z; sh = G.shades; I.above(R, scene, P.x, P.z, walkers()); }

/* ---------- in the air ---------- */
let mesh = null; function build(scene) {
  const N = 6200, g = new T.InstancedBufferGeometry(), s = new Float32Array(N * 4); let q = 77; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (let i = 0; i < N; i++) s.set([r(), r(), r(), i % 5 < 2 ? 1 + r() : r()], i * 4); g.setAttribute('seed', new T.InstancedBufferAttribute(s, 4)); g.instanceCount = 0;
  mesh = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { ...I.U }, vertexShader: `attribute vec4 seed; uniform float uTime; uniform vec2 uWind; uniform sampler2D uAbove; uniform vec4 uAboveAt; uniform vec4 uP[${I.U.uP.value.length}]; uniform float uPI[${I.U.uP.value.length}]; varying vec2 v; varying float a,lamp; varying vec3 w;
    void main(){ v=position.xy; vec3 c=cameraPosition; float big=step(1.,seed.w), k=fract(seed.w); vec3 box=mix(vec3(13.,9.,13.),vec3(46.,26.,46.),big); float fall=.75+.55*k; vec3 p=seed.xyz*box+vec3(uWind.x*.55,-fall,uWind.y*.55)*mod(uTime,2600.); float t=uTime*(.7+.8*k)+seed.x*60.; p.xz+=vec2(sin(t),cos(t*.83+seed.y*9.))*(.16+.20*k); p=c+mod(p-c,box)-box*.5; float d=distance(p,c);
      float s=mix(.0105,.030,big)*(.55+.9*k)+d*.00085; vec3 f=normalize(p-c), rt=normalize(cross(vec3(0.,1.,0.),f)), up=cross(f,rt); w=p+(rt*position.x+up*position.y)*s; a=smoothstep(.35,1.2,d)*smoothstep(box.x*.5,box.x*.38,d)*mix(1.,.85,big);
      vec2 ab=(p.xz-uAboveAt.xy)/max(uAboveAt.z,1.); if(uAboveAt.z>0.&&min(min(ab.x,ab.y),min(1.-ab.x,1.-ab.y))>0.&&p.y<uAboveAt.w-texture2D(uAbove,vec2(ab.x,1.-ab.y)).r*${I.DEEP.toFixed(1)}-.15) a=0.;
      /* what a lantern catches shows gold */ lamp=0.; if(a>0.) for(int i=0;i<${I.U.uP.value.length};i++) if(uPI[i]>.004){ float e=distance(uP[i].xyz,p)/uP[i].w; lamp+=uPI[i]/(1.+e*e*2.6)*smoothstep(2.6,.3,e); }
      gl_Position=a>0.?projectionMatrix*viewMatrix*vec4(w,1.):vec4(2.,2.,2.,1.); }`, fragmentShader: `${I.COMMON} varying vec2 v; varying float a,lamp; varying vec3 w; void main(){ float k=smoothstep(1.,.25,length(v))*a*.92; if(k<.02) discard; /* at night a flake is always a little lighter than what is behind it */ float light=max(uDay,uDusk*.6); k*=mix(.72,1.,light); vec3 c=uFog*uFog*mix(1.25,.55,light)+vec3(.80,.86,.95)*(.17+.88*light)+vec3(1.,.70,.40)*min(lamp,1.6)*.75*(1.-.7*light); gl_FragColor=vec4(tone(c),k); }` }));
  mesh.frustumCulled = false; mesh.userData.noShade = true; mesh.renderOrder = 6; mesh.name = 'snow'; mesh.visible = false; scene.add(mesh); mesh.userData.all = N;
}
G.ready.push(build);
/* one does not see far through it */ { const was = G.parts.lamps; G.parts.lamps = h => { was && was(h); if (w.flakes > .01) { I.U.uFogK.value *= 1 + 2.1 * w.flakes; if (w.flakes > .1) I.U.uSunI.value *= 1 - .5 * w.flakes; } }; }
G.every(() => { if (mesh) { mesh.visible = w.flakes > .01 && !me.zone; mesh.geometry.instanceCount = Math.round(mesh.userData.all * w.flakes * (I.U.uLite.value ? .6 : 1) * (calm.matches ? .45 : 1)); } });

/* ---------- what the snow has written down in the night ----------
   Six tracks. Every one of them begins somewhere, and ends where it can be read. They are made when the last of the snow is down, always the same for the same night */
const V = (d, a = 1) => { const l = Math.hypot(d[0], d[1]) || 1; return [d[0] / l * a, d[1] / l * a]; };
/* along a line of points: a mark every so many steps, turned the way it goes */
function along(pts, step, f) { let need = step * .5, n = 0; for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i], l = Math.hypot(bx - ax, bz - az); let at = need; while (at < l) { const d = V([bx - ax, bz - az]); f(ax + d[0] * at, az + d[1] * at, d, n++); at += typeof step === 'function' ? step(n) : step; } need = at - l; } }
const jit = (i, k) => (L.hash(i * 7 + 3, k * 13 + 5) - .5), yawOf = d => Math.atan2(-d[0], -d[1]);
/* boots: o.wide between the feet, o.w and o.l half a sole, o.stick a stick on the right */
function boots(out, pts, o) { along(pts, o.step, (x, z, d, n) => { const left = !!(n % 2), s = (left ? -1 : 1) * o.wide, rx = -d[1], rz = d[0], q = [x + rx * s + jit(n, o.id) * .05, z + rz * s + jit(n, o.id + 1) * .05]; out.push({ at: q, yaw: yawOf(d) + (left ? .10 : -.10) + jit(n, o.id + 2) * .12, w: o.w * 1.25, l: o.l * 1.2, kind: o.kind || 0, left, deep: .98 }); if (o.stick && n % 2 === 0) out.push({ at: [q[0] + rx * .20 + d[0] * .12, q[1] + rz * .20 + d[1] * .12], yaw: 0, w: .036, l: .036, kind: 4, deep: 1 }); if (o.mark !== 0) L.dew.bare(x, z, .1, o.mark || 62); }); }
function paws(out, pts, o) { along(pts, o.step, (x, z, d, n) => { const left = !!(n % 2), s = (left ? -1 : 1) * o.wide, rx = -d[1], rz = d[0]; out.push({ at: [x + rx * s, z + rz * s], yaw: yawOf(d) + jit(n, o.id) * .15, w: o.w * 1.5, l: o.l * 1.5, kind: 2, left, deep: .98 }); }); }
/* a hare: two small ones, one behind the other, and in front of them two long ones side by side; the more it hurries, the further apart */
function hare(out, pts, leap) { let n = 0, go = 0; along(pts, .1, (x, z, d) => { if ((go -= .1) > 0) return; go = leap(x, z); const rx = -d[1], rz = d[0], y = yawOf(d) + jit(n, 40) * .1, k = clamp(go / 2); n++; for (const [f, s, w, l, kind] of [[-.14 - .18 * k, .02, .038, .055, 3], [.02 - .02 * k, -.03, .038, .055, 3], [.28 + .32 * k, .10, .052, .135, 3], [.30 + .30 * k, -.10, .052, .135, 3]]) out.push({ at: [x + d[0] * f + rx * s, z + d[1] * f + rz * s], yaw: y, w, l, kind, deep: .95 }); }); }
const route = (...stops) => { const out = [stops[0]]; for (let i = 1; i < stops.length; i++) { const [ax, az] = stops[i - 1], [bx, bz] = stops[i]; if (Math.hypot(ax - bx, az - bz) > 9) for (const p of People.way(ax, az, bx, bz)) { const e = out[out.length - 1]; if (Math.hypot(p[0] - e[0], p[1] - e[1]) > .8) out.push([p[0], p[1]]); } const e = out[out.length - 1]; if (Math.hypot(bx - e[0], bz - e[1]) > .3) out.push([bx, bz]); } return soft(out); };
/* nobody walks round a corner like a chair */ const soft = p => { if (p.length < 3) return p; const o = [p[0]]; for (let i = 1; i < p.length - 1; i++) { const a = p[i - 1], b = p[i], c = p[i + 1]; o.push([b[0] + (a[0] - b[0]) * .25, b[1] + (a[1] - b[1]) * .25], [b[0] + (c[0] - b[0]) * .25, b[1] + (c[1] - b[1]) * .25]); } o.push(p[p.length - 1]); return o; };
const DOORS = [[10.3, 62.6], [16.6, 52.7], [23.4, 40.6], [11.9, 30.6], [-11.2, 33.6], [-13.4, 40.8], [-27.6, 49.2], [-25.2, 55.0], [-9.2, 60.2]], RING = [.4, 47.2], MOUND = [-127.6, 78.2], spots = {};
/* the hare comes out of the orchard, and somebody comes out of the hedge */
const HARE = [[52, 33], [47, 29.5], [42.6, 24.6], [38.6, 18.4], [35.4, 11.6], [33.6, 4], [33.2, -4], [34.2, -12], [33, -19]], FOX = [[61, 22], [56, 24.5], [51.4, 25.8], [47, 24.2], [43, 20.6], [39.2, 15.4], [36.4, 9]];
function write() {
  const out = [], who = F.snowBy || (F.snowBy = (E() === 'back' || E() === 'broken') && F.dances ? 'ring' : 'gate');
  /* Mr Vale, who cannot have been here */ { const from = [26.6, 21], o = { id: 1, step: .66, wide: .085, w: .046, l: .148, stick: 1 }, a = who === 'ring' ? [RING[0] + 2.2, RING[1] - .4] : [3.4, 14.8]; boots(out, route(from, [16, 21], a), o); if (who === 'ring') { const c = []; for (let i = 0; i <= 46; i++) { const t = PI / 2 - .2 - i / 46 * PI * 3.4; c.push([RING[0] + Math.sin(t) * 2.15, RING[1] + Math.cos(t) * 2.15]); } boots(out, c, { ...o, id: 4, step: .42, stick: 0, wide: .11 }); boots(out, route(c[46], [9, 24.6], [16.4, 22], [27, 21.9]), { ...o, id: 7 }); } else { L.dew.bare(3.4, 14.6, .42, 150); for (let i = 0; i < 9; i++) out.push({ at: [3.4 + jit(i, 50) * .55, 14.5 + jit(i, 51) * .5], yaw: jit(i, 52) * 1.4, w: .046, l: .148, left: i % 2 === 0, deep: .95 }); boots(out, route([3.6, 15.0], [16.4, 22], [27, 21.9]), { ...o, id: 7 }); } spots.vale = who === 'ring' ? RING : [3.4, 14.5]; }
  /* the runner, who has told everybody */ { const o = { id: 11, step: .98, wide: .06, w: .040, l: .108 }; boots(out, route(...DOORS, [2.6, 51.4]), o); for (const d of DOORS) for (const s of [-1, 1]) { const c = [0, 47], v = V([d[0] - c[0], d[1] - c[1]]); out.push({ at: [d[0] - v[1] * s * .07 + v[0] * .25, d[1] + v[0] * s * .07 + v[1] * .25], yaw: yawOf(v), w: .040, l: .108, left: s < 0, deep: 1 }); } spots.errand = DOORS[4]; }
  /* the grey cat, who is not anybody's */ paws(out, soft([[-23.6, 53.4], [-21.4, 55.4], [-17.6, 55.8], [-15.4, 57.4], [-12.4, 57.8], [-10.4, 59.4], [-9.75, 60.7]]), { id: 21, step: .17, wide: .028, w: .021, l: .024 }); spots.cat = [-9.9, 60.3];
  /* the hare, and the fox */ { const h = soft(HARE), f = soft(FOX); hare(out, h, (x, z) => { const near = Math.min(...f.slice(-9).map(q => Math.hypot(q[0] - x, q[1] - z))); return x > 45 ? .75 : near < 6 || z > 0 && z < 22 ? 2.1 : 1.0; }); paws(out, f, { id: 31, step: .36, wide: .04, w: .030, l: .036 }); const e = f[f.length - 1], c = []; for (let i = 0; i <= 14; i++) { const t = i / 14 * PI * 1.6; c.push([e[0] + .5 - Math.cos(t) * .5, e[1] - Math.sin(t) * .5]); } paws(out, c, { id: 33, step: .24, wide: .04, w: .030, l: .036 }); paws(out, soft([[e[0] + .7, e[1] + .4], [42, 12], [48, 15], [55, 16.4], [61, 17]]), { id: 35, step: .28, wide: .04, w: .030, l: .036 }); spots.hare = [e[0] + .3, e[1] - .2]; }
  /* the brass one, who has stepped into its own prints all night */ { const b = (People.brass || []).find(q => q.walk); if (b) { const p = b.walk.slice(0, 34).map(q => [q.x + .55, q.z + .35]); boots(out, p, { id: 41, step: .60, wide: .13, w: .075, l: .125, kind: 1, mark: 120 }); spots.brass = [p[3][0], p[3][1]]; } }
  /* and in the yard, two together */ if (E()) { const a = [[-.35, -3.2], [-.1, -1.2], [.9, .9], [1.5, 2.2]], back = [[1.4, 2.0], [.5, .2], [-.2, -1.6], [-.3, -3.2]]; for (const [s, w, l, st] of [[-.24, .047, .145, .5], [.24, .042, .125, .5]]) { boots(out, a.map(q => [q[0] + s, q[1]]), { id: 51 + s * 4, step: st, wide: .08, w, l }); boots(out, back.map(q => [q[0] + s + .5, q[1]]), { id: 54 + s * 4, step: st, wide: .08, w, l }); } L.dew.bare(1.55, 2.5, .3, 120); spots.two = [1.6, 2.4]; } else delete spots.two;
  /* where a lamp went by, there is nothing at all */ if (F.maid) spots.none = [-12.2, -14.6]; else delete spots.none;
  /* and what is warm */ L.dew.bare(MOUND[0], MOUND[1], 3.0); root.Prints.trail(out); for (const k in places) { const q = spots[k], p = places[k]; p.gone = !q; if (q) { p.x = q[0]; p.z = q[1]; p.y = L.h(q[0], q[1]) + .04; } } return out.length;
}
const places = {}; G.ready.push(() => { for (const k of ['vale', 'errand', 'cat', 'hare', 'brass', 'two', 'none']) { const p = places[k] = Y.place('track-' + k, 'tracks', 0, -50, 0, { reach: 3.4, wide: k === 'vale' ? .7 : .5, flat: true, through: true }); p.track = k; p.off = true; } });
const readable = () => w.snow > .35 && since() > LAID && !(root.Weather && root.Weather.force && !root.Weather.force.snow);
const READ = {
  vale: () => (F.snowBy === 'ring' ? ['Narrow boots, and a stick. They come from the castle road, straight to where the ring was. They go round it, with small steps, nearly twice.', 'Nobody else was there. The stick has been leaned against nothing, and has fallen over, and has been picked up again.'] : ['Narrow boots, and a stick. They come from the castle road, as far as the gate, and stop.', 'The snow is trodden flat there. Somebody has stood, and gone on standing. Then they go home.']),
  errand: () => ['Small boots, running. They go to every door in the village.', 'At every door there are two of them close together, on tiptoe. Everybody has been told.'],
  cat: () => ['Paws, one before the other, as if along a string. They go up to the door of the midwife.', 'There are none that come away from it.'],
  hare: () => ['Two short ones, and two long ones. They come out of the orchard, quite close together. Then something else comes out of the hedge, and they are not close together any more.', 'Here the second one has stopped, and turned round, and thought of something it had to do at home. The first one goes on to the church.'],
  brass: () => ['Flat feet, all the same distance apart. It has gone up and down the road the whole night, and there is only one line of them. It has put every foot into its own print.'],
  two: () => ['Two people came out here in the dark, side by side, and stood still. One of them has the shorter step. The other one has kept to it.', 'There is a small round hole in the snow where something warm has dripped. It may have been tea.'],
  none: () => ['There is not a mark on the old way. And yet there is no snow on the brambles, on both sides, about as high as a lamp.'],
};
G.on('tracks', { label: p => (p.track === 'none' ? 'Look at the snow' : 'Read the tracks'), act: async p => { const k = p.track; F.tracks = F.tracks || {}; const first = !F.tracks[k]; F.tracks[k] = k === 'vale' ? F.snowBy : 1; for (const l of READ[k]()) await U.say(l); if (first && Object.keys(F.tracks).length === 4 && once('snowread')) await U.say('You have begun to walk beside other people\'s tracks, and not in them. It seems only polite.'); G.save(); } });
G.every(() => { const r = readable(); for (const k in places) places[k].off = !r || !!places[k].gone; });

/* ---------- what one notices ---------- */
let gone = 0, px = 0, pz = 0, dx = 0, dz = 0, looked = 0, wait = 0; G.every(dt => {
  if (owe && People.ready()) { People.trace(owe); owe = 0; }
  if ((fillT -= dt) < 0) { fillT = 4; if (w.flakes > .2 && w.snow > .02 && !(root.Weather && root.Weather.force)) L.dew.fill(1 - .16 * w.flakes); }
  if (me.zone || U.talking() || G.mode || F.training || (wait -= dt) > 0) return; if (G.parts.roofed && G.parts.roofed()) return; const h = G.hourNow() % 24, x = since();
  if (w.flakes > .3 && w.snow < .5 && F.snowSaid !== F.snowT) { F.snowSaid = F.snowT; wait = 6; U.say(F.snows > 1 ? 'It is snowing again.' : 'It has begun to snow. It makes no noise about it.'); return; }
  if (w.snow > .8 && x > LAID && x < LAID + 7 && h > 5 && F.snowMorn !== F.snowT) { F.snowMorn = F.snowT; wait = 8; U.say(F.snows > 1 ? 'Snow. The valley has been wiped, and nobody has written on it yet.' : 'There is not one path left in the whole valley. It looks as if nobody had ever gone anywhere.'); return; }
  if (w.snow > .6 && x > 12.2 && x < 20 && !F.snowNoon && L.dew.trod(me.x, me.z) > .8 && L.worn(me.x, me.z) > .4) { F.snowNoon = 1; wait = 8; U.say('There they all are again, in the same places. Nobody has decided it.'); return; }
  if (w.snow < .62 && w.snow > .15 && x > LIES && x < GONE && !F.snowMelt) { F.snowMelt = 1; wait = 8; U.say('It is going. The paths come out first.'); return; }
  /* one's own line, from the end of it */ if (F.snowLine || w.snow < .5) return; const d = Math.hypot(me.x - px, me.z - pz); if (d > 3) { px = me.x; pz = me.z; gone = 0; return; } if (d > .7) { if (L.dew.trod(px, pz) < .6) { gone += d; dx += ((me.x - px) / d - dx) * .12; dz += ((me.z - pz) / d - dz) * .12; } px = me.x; pz = me.z; }
  if (gone > 16) { const l = Math.hypot(dx, dz) || 1, c = (-Math.sin(me.yaw) * dx - Math.cos(me.yaw) * dz) / l; looked = c < -.72 ? looked + dt : 0; if (looked > .7) { F.snowLine = 1; wait = 8; U.say('A line of holes comes across the snow from where you were, and it ends in you.'); } }
});

/* ---------- people say what people say ---------- */
const met = who => (Folk.TALK[who] || []).some(e => Folk.said(e.id)), white = () => w.snow > .4 && since() > 3, say = (id, who, when, ...lines) => { const l = Folk.TALK[who]; if (l) l.unshift({ id, when, run: async s => { for (const x of lines) await s(typeof x === 'function' ? x() : x); } }); }, snow = (who, ...lines) => say('snow' + who, who, () => white() && met(who), ...lines);
G.ready.push(() => {
  snow('nell', 'It has taken all the paths away.', 'Now we shall see who goes where. I have always wanted to know.');
  snow('latch', 'One of them came down on the key plate. It had six arms, and every arm had been finished.', 'Nobody will ever see that one. It did not seem to mind.');
  snow('tam', 'It is flour that nobody has to carry.', 'It makes very poor bread. I was nine. I did try.');
  snow('hob', 'It tells everybody where your feet have been. I am glad that I never had to fight in it.', 'I went round the left post eleven times this morning. I should have said six.');
  snow('errand', 'I was first. I was first everywhere. You can look.', 'I told everybody. They were all in bed. They were so pleased.');
  snow('anna', 'It comes down the chimney, and hisses at the fire, and the fire hisses back. They have never got on.');
  snow('jory', 'A bell sounds nearer in the snow, and smaller. As if it had put its collar up.');
  snow('wat', 'Listen. No. That is it. That is the whole of the piece.', 'I could not play that. There is not one note in it that is out of place.');
  snow('hedger', 'Now you can see what a hedge is for. It is all lying on the one side.', 'A wren has walked along the top of mine. I had not known that they walk.');
  snow('marl', 'I came out this morning, and everything had flour on it, and I thought, Marl, what have you done.');
  snow('midwife', 'There will be one tonight. There always is, when the paths are gone.', 'I have boots for it.');
  snow('pell', 'They come in, and they stamp. I have a floor made of puddles. It is my best week of the year.');
  snow('sib', 'It does not lie on the mound. Look. It has tried.', 'That is how you can tell that it is still cross in there.');
  snow('vale', 'One had not been told to expect this.', 'The whole of the road to the castle has gone. I had no idea how much of it was only walking.');
  for (const k of ['wick', 'reed', 'sedge']) { const l = Folk.TALK[k]; if (l) l.unshift({ id: 'snowthatch', when: () => white() && ['wick', 'reed', 'sedge'].some(met), run: () => People.chorus(['It is a roof.', 'It is a roof on the roof.', 'It is very good work. We cannot find where they started.']) }); }
  /* and what they say when somebody has read them */
  say('snowring', 'vale', () => !!F.tracks && F.tracks.vale === 'ring', 'One was taking the air.', 'In a circle. It is a very good shape, for air.', 'They were the right steps, I believe. I had been watching.');
  say('snowgate', 'vale', () => !!F.tracks && F.tracks.vale === 'gate', 'One happened to be passing.', 'For about an hour.');
  say('snowcat', 'midwife', () => !!F.tracks && !!F.tracks.cat, 'It came in at four, with its feet. I had only just got warm.', 'It is not my cat. We do not discuss it.');
  say('snowtwo', 'nell', () => !!F.tracks && !!F.tracks.two, 'He wanted to see whether it was true.', 'One came down on his hand, and he looked at it until it had gone. And then he went on looking.');
  say('snowmaid', 'latch', () => !!F.tracks && !!F.tracks.none && !!E(), 'Not one mark? No. There would not be.', 'She never let us hear her come in, either.');
});

root.Snow = { plan, write, readable, spots, places, over, ground, look, lies, falls, next, clock, since, free, on, under, LAID, LIES, GONE, get mesh() { return mesh; } };
})(typeof globalThis !== 'undefined' ? globalThis : this);
