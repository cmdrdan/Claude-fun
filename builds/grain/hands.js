/* Your two hands on the screen: what they hold, how they move, and what your practice has made of them. */
(function (root) {
'use strict';
const T = root.THREE, I = root.Ink, C = root.Clay, V = (x, y, z) => new T.Vector3(x, y, z), TONES = ['#f0c8a4', '#dba67b', '#b97f56', '#8a5a3c', '#5f3f2d'];
const scene = new T.Scene(), rig = new T.Group(); scene.add(rig); const mat = I.material({ gold: 0, fill: .75 }), shell = I.material({ out: .0011 }), sleeveMat = I.material();
const st = { tone: TONES[1], heavy: 0, soot: 0, t: 0, held: 'none', shake: 0, seen: 1 };
/* where a hand rests for each thing it holds: position, turn (x,y,z), pose; camera space, right hand (the left is mirrored) */
const REST = { none: { R: [[.27, -.33, -.42], [.25, .28, .1], 'rest'], L: [[.27, -.35, -.42], [.25, .28, .1], 'rest'] }, away: { R: [[.27, -.7, -.3], [.3, .3, .1], 'rest'], L: [[.27, -.7, -.3], [.3, .3, .1], 'rest'] } };
class Hand {
  constructor(side) { this.side = side; this.g = new T.Group(); this.in = new T.Group(); this.g.add(this.in); this.in.scale.x = side; rig.add(this.g); this.mesh = new T.Mesh(undefined, mat); this.line = new T.Mesh(undefined, shell); this.in.add(this.mesh, this.line); this.hold = new T.Group(); this.in.add(this.hold); this.p = V(side * .27, -.7, -.3); this.r = V(.3, .3 * side, .1 * side); this.tp = this.p.clone(); this.tr = this.r.clone(); this.speed = 9; this.poseName = ''; this.shown = 1;
    const s = new I.Block(); s.lathe(0, 0, 0, [[.034, 0], [.043, .012], [.047, .06], [.055, .16], [.062, .3]], { type: I.CLOTH, col: '#7f9a9c', sides: 16, lines: 'round', cap: false }); s.lathe(0, -.006, 0, [[.041, 0], [.047, .014], [.047, .034], [.043, .046]], { type: I.CLOTH, col: '#5f7c80', sides: 16, lines: 'round', cap: false }); const g = s.geometry(), a = g.attributes.g; for (let i = 0; i < a.count; i++) a.setZ(i, .9); this.sleeve = new T.Mesh(g, sleeveMat); this.sleeve.rotation.x = Math.PI / 2; this.sleeve.position.z = .075; this.in.add(this.sleeve); this.pose('rest'); }
  pose(n) { if (n === this.poseName) return this; this.poseName = n; const g = C.hand(n, st.tone); this.mesh.geometry = g; this.line.geometry = g; return this; }
  /* aim for a place; x and the y and z turns are mirrored for the left hand */
  to(p, r, pose, speed) { this.tp.set(p[0] * this.side, p[1], p[2]); if (r) this.tr.set(r[0], r[1] * this.side, r[2] * this.side); if (pose) this.pose(pose); if (speed) this.speed = speed; return this; }
  now() { this.p.copy(this.tp); this.r.copy(this.tr); return this; }
  step(dt, sway) { const k = 1 - Math.exp(-dt * this.speed); this.p.lerp(this.tp, k); this.r.lerp(this.tr, k); const s = st.shake, t = st.t; this.g.position.set(this.p.x * (this.squeeze || 1) + sway.x + s * .0035 * Math.sin(t * 31 + this.side) * Math.sin(t * 7.3), this.p.y + sway.y + s * .0035 * Math.sin(t * 37 + this.side * 2), this.p.z + sway.z); this.g.rotation.set(this.r.x + s * .02 * Math.sin(t * 29), this.r.y + s * .02 * Math.sin(t * 33 + 1), this.r.z, 'YXZ'); if (this.q) this.g.quaternion.copy(this.q); }
}
let R, L; const things = {};
function thing(name) { /* things to hold, made once; the grip is at the origin and the thing points along -z */
  if (things[name]) return things[name]; if (makers[name]) return (things[name] = makers[name]()); const B = new I.Block(), M = { type: I.METAL, gloss: .8 };
  if (name === 'sword') { B.at(0, 0, 0, 0, -Math.PI / 2); B.at(0, 0, 0, Math.PI / 2); B.rod(0, -.075, 0, .0125, .0125, .13, { type: I.CLOTH, col: '#6b4a32', lines: 'round', sides: 10, wear: .6 }); B.lathe(0, -.12, 0, [[.008, 0], [.024, .012], [.024, .034], [.012, .046]], { ...M, col: '#a9864a', sides: 10 }); B.box(0, .065, 0, .19, .018, .026, { ...M, col: '#7a7f84', along: 'x' }); const w = .021, e = I.color('#c3c8c9'), k = [I.METAL, .85, .7, 0]; for (const s of [1, -1]) { const q = (x0, y0, x1, y1, z0, z1) => { const P = [V(x0, y0, s * z0), V(x1, y0, 0), V(x1 * y1[1], y1[0], 0), V(x0, y1[0], s * z0 * y1[1])]; if (s > 0 === x1 > 0) B.quad(P[0], P[1], P[2], P[3], [0, y0], [.03, y0], [.03, y1[0]], [0, y1[0]], e, k, 1); else B.quad(P[1], P[0], P[3], P[2], [.03, y0], [0, y0], [0, y1[0]], [.03, y1[0]], e, k, 1); }; for (const x of [w, -w]) { q(0, .07, x, [.66, .82], .0042, 0); q(0, .66, x * .82, [.80, .04], .0036, 0); } } B.pop(); B.pop(); }
  if (name === 'pick') { B.box(0, 0, -.03, .006, .004, .16, { ...M, col: '#9aa0a4', along: 'z' }); B.box(0, .005, -.112, .005, .012, .004, { ...M, col: '#c6cbcd' }); B.box(0, 0, .035, .011, .009, .06, { col: '#8b6238', along: 'z' }); }
  if (name === 'turner') { B.box(0, 0, -.04, .008, .003, .12, { ...M, col: '#9aa0a4', along: 'z' }); B.box(0, -.008, -.1, .008, .02, .003, { ...M, col: '#9aa0a4' }); }
  if (name === 'hammer') { B.box(0, 0, -.1, .022, .03, .3, { col: '#c49a63', along: 'z', wear: .8 }); B.box(0, 0, -.25, .05, .125, .046, { ...M, col: '#6e7479', along: 'y', wear: .4 }); }
  if (name === 'tongs') { for (const s of [-1, 1]) { B.at(0, 0, 0, s * .06); B.box(s * .008, 0, -.1, .009, .012, .34, { ...M, col: '#5d6166', along: 'z' }); B.pop(); B.at(-s * .012, 0, -.3, s * -.1); B.box(0, 0, -.03, .012, .016, .1, { ...M, col: '#5d6166', along: 'z' }); B.pop(); } }
  if (name === 'loaf') { B.lathe(0, 0, 0, [[.07, 0], [.11, .03], [.1, .07], [.05, .1], [.01, .11]], { type: I.STONE, col: '#c78d4c', sides: 12 }); }
  const m = B.mesh(I.main); const g = new T.Group(); g.add(m); if (name === 'sword' || name === 'hammer') C.inked(m, .0012); g.userData.mesh = m; return (things[name] = g);
}
const makers = {}, addThing = (name, make) => (makers[name] = make); let sets = null; function kinds() { return sets || (sets = {
  none: REST.none, away: REST.away,
  sword: { R: [[.21, -.25, -.40], [.9, .12, .18], 'grip', 'sword', [.002, -.022, -.074], [-.25, 0, -1.35]], L: [[.27, -.42, -.38], [.25, .28, .1], 'rest'] },
  hammer: { R: [[.24, -.24, -.38], [.7, .1, 0], 'grip', 'hammer', [.002, -.022, -.074], [.2, 0, -1.5]], L: [[.2, -.3, -.42], [.1, -.1, .5], 'grip', 'tongs', [0, -.02, -.075], [0, 0, 0]] },
  sack: { R: [[.17, -.2, -.36], [.5, .7, -.8], 'claw'], L: [[.17, -.2, -.36], [.5, .7, -.8], 'claw'] },
  maul: { R: [[.24, -.24, -.38], [.7, .1, 0], 'grip', 'hammer', [.002, -.022, -.074], [.2, 0, -1.5]], L: REST.none.L },
  both: { R: [[.13, -.13, -.5], [1.25, -.1, -.1], 'open'], L: [[.13, -.135, -.5], [1.22, -.08, -.16], 'open'] },
  look: { R: [[.15, -.17, -.44], [.75, .2, .1], 'flat'], L: REST.none.L },
}); }
/* change what is held: 'none', 'away', 'sword', 'hammer', 'sack', 'look' */
function hold(name) { if (st.held === name) return; st.held = name; const k = kinds()[name] || REST.none; for (const [h, q] of [[R, k.R], [L, k.L]]) { h.hold.clear(); h.to(q[0], q[1], q[2], 9); if (q[3]) { const t = thing(q[3]); t.position.set(...q[4]); t.rotation.set(...q[5]); h.hold.add(t); } } }
/* put something in one hand without changing the rest */
function give(h, name, p = [0, -.02, -.08], r = [0, 0, 0]) { h.hold.clear(); if (name) { const t = thing(name); t.position.set(...p); t.rotation.set(...r); h.hold.add(t); } }
/* narrow screens: bring the hands in, so that both are seen */
let squeeze = 1; function fitTo(aspect, fov) { const half = Math.tan(fov * Math.PI / 360) * aspect; squeeze = Math.min(1, half / .86); rig.scale.setScalar(1); for (const h of [R, L]) if (h) h.squeeze = squeeze; }
/* every shape of hand is made ahead of time, one at a time, while the game has nothing else to do */
const SHAPES = ['rest', 'grip', 'claw', 'pinch', 'flat', 'open', 'point']; let made = 0, rest = 0; function ahead(dt) { rest += dt; if (rest < .35 || made >= SHAPES.length) return; rest = 0; C.hand(SHAPES[made++], st.tone); }
function init() { R = new Hand(1); L = new Hand(-1); api.R = R; api.L = L; st.held = ''; hold('none'); R.p.y = L.p.y = -.8; }
function tone(c) { st.tone = c; for (const h of [R, L]) { const n = h.poseName; h.poseName = ''; h.pose(n); } }
/* body: the four axes; practice: how practised you are at your best skill, 0 to 1; walk: {phase, speed} */
function update(dt, cam, body, practice, walk) {
  ahead(dt); st.t += dt; const heavy = body.Hands, dense = body.Frame; mat.uniforms.uSwell.value += ((heavy > 0 ? heavy * .0052 : heavy * .0021) - mat.uniforms.uSwell.value) * Math.min(1, dt * 3); shell.uniforms.uSwell.value = mat.uniforms.uSwell.value; const size = 1 + .07 * heavy; for (const h of [R, L]) { h.in.scale.set(h.side * size, size, size * (heavy < 0 ? 1.0 : .985)); h.sleeve.scale.set(1 + .16 * dense, 1, 1 + .16 * dense); }
  mat.uniforms.uGold.value = practice; const s = st.soot; mat.uniforms.uTint.value.setRGB(1 - .28 * s, 1 - .3 * s, 1 - .3 * s); rig.position.copy(cam.position); rig.quaternion.copy(cam.quaternion);
  const a = walk ? walk.speed : 0, ph = walk ? walk.phase : 0, w = 1 + .5 * dense, sway = { x: Math.sin(ph) * .010 * a * w, y: -Math.abs(Math.cos(ph)) * .014 * a * w + Math.sin(st.t * 1.1) * .0022, z: 0 }; R.step(dt, sway); L.step(dt, { x: sway.x, y: -Math.abs(Math.sin(ph)) * .014 * a * w + Math.sin(st.t * 1.1 + .6) * .0022, z: 0 });
}
const api = { scene, rig, TONES, st, init, fitTo, hold, give, thing, addThing, tone, update, mat, kinds }; root.Hands = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
