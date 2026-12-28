/* The horse on the hill below the standing stones. Somebody cut it in the turf once, down to the chalk; it has been let go, and the grass is coming in.
   It is white where people walk on it, and only there. From on top of it you cannot see what it is: you have to go back to the village and look. */
(function (root) {
'use strict';
const { THREE: T, Ink: I, Land: L, Ui: U, Game: G, Folk } = root, F = G.flags, snd = (n, o) => root.Sound && root.Sound.play(n, o), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/* the middle of it, which way is right as seen from the village, and which way is up the hill */
const C = [-50, 120.5], R = [-.98, -.2], N = [-.2, .98], TALL = 1.1;
/* lines of the figure: [right, up, how broad], in metres, before it is laid on the hill */
const LINES = [
  [[-23.5, 7.2, .5], [-19.5, 9.6, .9], [-14, 9.9, 1.3], [-8, 8.2, 1.6], [-2, 7.4, 1.7], [4, 8.6, 1.8], [8.6, 12.2, 1.8], [12, 15.6, 1.5], [15.2, 16.4, 1.2], [18.6, 14.4, .9], [21.4, 11.6, .6]],
  [[14.8, 13.8, .7], [17.2, 12.4, .8], [19.4, 10.0, .5]], [[11.4, 16.2, .8], [11.2, 18.0, .7], [12.2, 19.8, .4]],
  [[7.4, 11.0, 1.4], [8.2, 7.4, 1.5], [6.2, 4.6, 1.5], [.6, 3.6, 1.4], [-5.6, 4.4, 1.4], [-10.6, 6.8, 1.3]],
  [[7.4, 5.6, 1.3], [11.4, 4.2, 1.1], [15.8, 5.0, .9], [18.4, 2.6, .6]], [[4.4, 2.6, 1.1], [7.0, -.6, 1.0], [11.2, -1.6, .8], [11.8, -4.2, .5]],
  [[-10.8, 6.4, 1.3], [-12.4, 2.8, 1.2], [-17.0, 1.2, 1.0], [-19.0, -1.6, .6]], [[-6.0, 2.8, 1.1], [-6.4, -.6, 1.0], [-10.4, -2.6, .8], [-10.0, -5.2, .5]],
  [[15.3, 14.55, .5], [15.9, 14.5, .5]],
];
const at = (u, v) => [C[0] + R[0] * u + N[0] * (v - 7) * TALL, C[1] + R[1] * u + N[1] * (v - 7) * TALL];
/* points along each line, a step of about .7 m on the hill: where, how broad, how white */
const pts = [], runs = []; for (const l of LINES) { const c = new T.CatmullRomCurve3(l.map(p => { const [x, z] = at(p[0], p[1]); return new T.Vector3(x, p[2], z); }), false, 'centripetal'), n = Math.max(2, Math.round(c.getLength() / .7)), run = []; for (let i = 0; i <= n; i++) { const p = c.getPoint(i / n); run.push(pts.length); pts.push({ x: p.x, z: p.z, w: p.y * .8, white: .2 }); } runs.push(run); }
let mesh = null, col = null, dirty = false, done = 0, lastX = 0, lastZ = 0, mark = 0;
const ACROSS = 5; function build(scene) {
  const P = [], Nn = [], Gg = [], K = [], Cc = [], idx = [], own = []; for (const run of runs) run.forEach((k, i) => { const p = pts[k], a = pts[run[Math.max(0, i - 1)]], b = pts[run[Math.min(run.length - 1, i + 1)]], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, s = P.length / 3; for (let j = 0; j < ACROSS; j++) { const e = j / (ACROSS - 1) * 2 - 1, x = p.x - dz / l * e * p.w * 1.15, z = p.z + dx / l * e * p.w * 1.15, n = L.normal ? L.normal(x, z) : null; P.push(x, L.h(x, z) + .075, z); if (n) Nn.push(n.x === undefined ? n[0] : n.x, n.y === undefined ? n[1] : n.y, n.z === undefined ? n[2] : n.z); else Nn.push(0, 1, 0); const end = i === 0 || i === run.length - 1 ? 1.2 : 0; Gg.push(end ? Math.sign(e || 1) * end : e, i, 0); Cc.push(1, 1, 1); K.push(14, p.white, 0, 0); own.push(k); if (i && j) idx.push(s - ACROSS + j - 1, s - ACROSS + j, s + j - 1, s - ACROSS + j, s + j, s + j - 1); } });
  const g = new T.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new T.Float32BufferAttribute(a, s)); f('position', P, 3); f('normal', Nn, 3); f('g', Gg, 3); f('col', Cc, 3); f('k', K, 4); g.setIndex(idx); g.computeBoundingSphere(); col = g.attributes.k; col.own = own; const m = I.material({ chalk: true, both: true }); m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4; mesh = new T.Mesh(g, m); mesh.name = 'horse'; mesh.userData.noShade = true; mesh.renderOrder = 1; scene.add(mesh); paint();
}
function paint() { if (!col) return; for (let i = 0; i < col.own.length; i++) col.setY(i, pts[col.own[i]].white); col.needsUpdate = true; dirty = false; let n = 0; for (const p of pts) if (p.white > .62) n++; done = n / pts.length; }
/* feet on it */
const near = [0, 0, 0]; function each(dt) {
  mark -= dt; const me = G.me; if (me.zone || Math.hypot(me.x - C[0], me.z - C[1]) > 40) return; const go = Math.hypot(me.x - lastX, me.z - lastZ); lastX = me.x; lastZ = me.z; if (go < .001 || go > 2) return; let on = 0; for (const p of pts) { const d = Math.hypot(p.x - me.x, p.z - me.z), r = p.w + .55; if (d < r) { on = Math.max(on, 1); if (p.white < 1) { p.white = Math.min(1, p.white + go * .62 * (1 - .45 * d / r)); dirty = true; } } }
  near[0] = on; if (dirty && mark < 0) { mark = .12; paint(); if (!F.horse1 && on) { F.horse1 = 1; U.say('There is chalk under the grass here. It comes up white where you put your feet, and it does not go straight, as a path would.'); } }
  if (done > .30 && !F.horse2) { F.horse2 = 1; F.horseDay = G.day(); U.say('Up here it is only a white way that bends. From the village it might be something.'); }
  if (done > .90 && !F.horse3) { F.horse3 = 1; U.say('There is no more of it to walk on. Your boots are white to the ankle.'); }
}
/* when most of it is done, the others come up and do the rest: the next morning it is whole */
function morning() { if (F.horse3 || !F.horse2 || done < .55 || G.day() <= F.horseDay) return; for (const p of pts) p.white = Math.max(p.white, .92); F.horse3 = 1; F.horseAll = 1; paint(); }
let look = 0; G.every(dt => { each(dt); if ((look -= dt) < 0) { look = 2; if (F.horse2 && !F.horse3) { if (G.day() > (F.horseDay || 0) && done >= .55) morning(); } } });
G.ready.push(build); L.makers.push(({ patch }) => { for (const p of pts) patch(0, p.x, p.z, Math.max(.2, p.w - .5), 120, .7); });
const DIG = '0123456789'; G.keep('horse', () => (pts.some(p => p.white > .21) ? pts.map(p => DIG[Math.round(clamp(p.white) * 9)]).join('') : ''), s => { if (typeof s !== 'string' || s.length !== pts.length || /\D/.test(s)) return; pts.forEach((p, i) => (p.white = Math.max(.2, +s[i] / 9))); paint(); });

/* ---------- what they say of it ---------- */
G.ready.push(() => { const A = (who, id, when, ...lines) => { const l = Folk.TALK[who]; if (l) l.unshift({ id: 'horse' + id, when: () => (l.some(e => Folk.said(e.id))) && when(), run: async s => { for (const x of lines) await s(x); } }); };
  A('hedger', 'h0', () => !F.horse3, 'There is a horse on that hill. You can only see the ghost of it now.', 'It wants walking on, that is all. Every year they used to go up and walk it white. Then they all had practices to go to.');
  A('hedger', 'h1', () => F.horse3, F.horseAll ? 'Nine of us went up last night with lanterns. You cannot leave a horse without its legs.' : 'You have walked the horse. All the way round, and out along the legs.', 'I looked at it this morning for as long as it took my tea to go cold.');
  A('errand', 'e', () => F.horse2, 'Have you seen the hill? You can see it from the bridge road.', 'It is a horse. I said that it was a horse. Nobody ever listens to me about hills.');
  A('nell', 'n', () => F.horse3, 'I have been trying to weave that horse for thirty years.', 'It is all one thread. I had not seen that, until you walked it.');
  A('wat', 'w', () => F.horse3, 'There is a tune that goes with that horse. It goes up the back, and round the ears, and then I have forgotten it.'); });
root.Hill = { get done() { return done; }, pts, runs, C, paint, at };
})(typeof globalThis !== 'undefined' ? globalThis : this);
