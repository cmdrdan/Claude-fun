/* Faces. Painted eyes under moving lids, a soft mouth, and some life: whoever is near blinks, looks about, and moves the mouth while speaking.
   clay.js calls Face.make for every head it builds; folk.js calls Face.live(dt) in every step. */
(function (root) {
'use strict';
const T = root.THREE, I = root.Ink, V = (x, y, z) => new T.Vector3(x, y, z), PI = Math.PI, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const EYE = -3, SKIN = -1, HAIR = 1.5, SOFT = .02; /* how paint.js paints it: an eye, skin, hair, plain colour */
const all = [];
/* a piece of a surface: f(u, v) gives [point, normal]; col a colour, or a function of u and v */
function sheet(B, nu, nv, f, col, seed, wear = 0, emit = 0) {
  const flat = typeof col === 'function' ? null : I.color(col), rows = []; for (let i = 0; i <= nu; i++) { const row = []; for (let j = 0; j <= nv; j++) { const [p, n] = f(i / nu, j / nv); row.push([B.vert(p, n, [i / nu * .04, j / nv * .04, seed], flat || col(i / nu, j / nv), [I.CLOTH, wear, 1, emit]), p, n]); } rows.push(row); }
  let way = 0; const a = V(0, 0, 0), b = V(0, 0, 0); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const p = rows[i][j], q = rows[i + 1][j], r = rows[i + 1][j + 1], s = rows[i][j + 1]; way += a.subVectors(q[1], p[1]).cross(b.subVectors(s[1], p[1])).dot(p[2]); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const p = rows[i][j][0], q = rows[i + 1][j][0], r = rows[i + 1][j + 1][0], s = rows[i][j + 1][0]; way > 0 ? B.i.push(p, q, r, p, r, s) : B.i.push(p, r, q, p, s, r); }
}
/* the ball of an eye round (x, y, z), looking along +z: white, a dark edge, the colour, the pupil, and a light in it */
function ball(B, x, y, z, R, eye, fine) {
  const n = fine ? 26 : 14, ring = (a0, a1, col, emit, k = 1) => sheet(B, a1 - a0 > .5 && fine ? 5 : 2, n, (u, v) => { const a = a0 + (a1 - a0) * u, f = v * 2 * PI, d = V(Math.sin(a) * Math.cos(f), Math.sin(a) * Math.sin(f), Math.cos(a)); return [V(x, y, z).addScaledVector(d, R * k), d]; }, col, EYE, 0, emit);
  const c = I.color(eye), deep = c.clone().lerp(I.color('#2a1c12'), .30), rim = deep.clone().multiplyScalar(.42), glow = c.clone().lerp(I.color('#e8c48a'), .22), blend = (a, b, k) => a.clone().lerp(b, k);
  ring(.53, 1.75, '#bca99a', 0); ring(.47, .53, () => rim, 0); ring(.24, .47, (u, v) => blend(blend(glow, deep, .3 + .7 * clamp(.5 + .7 * Math.sin(v * 2 * PI))), rim, u * u * .5), 0); ring(0, .24, '#241913', 0);
  /* the light in it */ const spot = (ax, ay, r) => { const d = V(Math.sin(ax), Math.sin(ay), 0); d.z = Math.sqrt(1 - d.x * d.x - d.y * d.y); const e1 = V(0, 1, 0).cross(d).normalize(), e2 = d.clone().cross(e1); sheet(B, 1, fine ? 12 : 8, (u, v) => { const q = d.clone().addScaledVector(e1, Math.cos(v * 2 * PI) * r * u).addScaledVector(e2, Math.sin(v * 2 * PI) * r * u).normalize(); return [V(x, y, z).addScaledVector(q, R * 1.012), q]; }, '#e8d5bb', SOFT, 0, .16); };
  spot(-.16, .19, .075);
}
/* a lid: a piece of a ball round the axis that goes through both eyes, from the angle a (its edge) to b. up: 1 over the eye, -1 under it */
function lid(B, x, y, z, R, a, b, col, fine, wear) { const n = fine ? 18 : 10; sheet(B, fine ? 7 : 3, n, (u, v) => { const t = .05 + (PI - .10) * v, f = a + (b - a) * u, d = V(Math.cos(t), Math.sin(t) * Math.sin(f), Math.sin(t) * Math.cos(f)); const n = d.clone(); if (a < 0) n.add(V(0, .75, 1.1)).normalize(); /* under the eye the light is that of the cheek: a ball of its own there looks like a sleepless night */ return [V(x, y, z).addScaledVector(d, R), n]; }, col, SKIN, wear); }
/* the line of the lashes along the edge of it, thickest in the middle and toward the outer corner s */
function lash(B, x, y, z, R, a, w, col, fine, s) { sheet(B, 2, fine ? 18 : 10, (u, v) => { const t = .10 + (PI - .20) * v, out = clamp(.5 + s * Math.cos(t) * .5), f = a + (u * 1.25 - .25) * w * (.35 + .65 * Math.sin(t)) * (.75 + .5 * out), d = V(Math.cos(t), Math.sin(t) * Math.sin(f), Math.sin(t) * Math.cos(f)); return [V(x, y, z).addScaledVector(d, R * (1 + .022 * Math.sin(PI * clamp(u * .9 + .1)))), d]; }, col, SOFT); }

/* q: { o: the look, h: the head, bag: its blocks, put, field, joint, woman, kid, hair, skin, mixed, dark } */
function make(q) {
  const { o, h, bag, put, field, joint, woman, kid, mixed, dark } = q, skin = o.skin || '#d8a67a', mood = clamp(o.mood ?? .7, -1, 1), old = o.old ? 1 : 0, plain = !!o.plain;
  const nose = 1 + ((o.nose || 1) - 1) * .7, nr = (woman ? .0073 : .0092) * (kid ? .86 : 1) * nose, jw = (woman ? .93 : 1.05) * (kid ? .97 : 1);
  const ex = .0318, ey = .109, ez = .066, R = .0155 * (1 + .08 * kid + (woman ? .03 : 0));
  /* ----- the shape ----- */
  /* A narrower temple, a plane from cheekbone to jaw, and a longer nasal bridge. */
  const tip = kid ? .082 : .076;
  const parts = [
    { c: V(0, .128, -.006), s: V(.077, .094, .092), t0: .125 },
    { c: V(0, .080, .018), s: V(.066 * (jw * .5 + .5), .054, .062), t0: .076 },
    { c: V(0, .053, .026), s: V(.055 * jw, .040, .051), t0: .05 },
    { c: V(0, .025, .055), s: V(.023 * jw, .017, .018), t0: .036 },
    { a: V(0, .122, .079), b: V(0, tip, .099), r0: .005, r1: nr * .8, t0: .118, t1: tip, wear: .45 }
  ];
  for (const s of [-1, 1]) parts.push(
    { c: V(s * nr, tip - .002, .090), s: V(.006, .004, .006).multiplyScalar(nose), t0: tip, wear: .5 },
    { c: V(s * .040, .086, .052), s: V(.024, .018, kid ? .023 : .019), t0: .086, wear: 1 },
    { c: V(s * .079, .104, -.004), s: V(.0095, .027, .0165), t0: .1, wear: .6 },
    { c: V(s * ex, ey + .003, .095), s: V(.020, .014, .021), neg: true }
  );
  put(h, parts, { blend: .022, cell: .0058, col: skin, fold: SKIN, far: 2.2 });
  const F = field(parts, .022), at = (x, y, out = 0) => { let z = .16; for (let i = 0; i < 40; i++) { const d = F.f(x, y, z); if (d < .0003) break; z -= Math.max(.0003, d * .8); } return V(x, y, z + out); }, norm = p => { const e = .002, f = F.f; return V(f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z), f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z), f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e)).normalize(); };
  /* a stroke of a brush on the face: along c(u) = [x, y], half as wide as w(u), standing out by lift */
  const stroke = (B, c, w, lift, col, seed, n, m = 2) => sheet(B, n, m, (u, v) => { const [x, y] = c(u), [x1, y1] = c(Math.min(1, u + .02)), [x0, y0] = c(Math.max(0, u - .02)), l = Math.hypot(x1 - x0, y1 - y0) || 1, k = (v - .5) * 2, p = at(x - (y1 - y0) / l * w(u) * k, y + (x1 - x0) / l * w(u) * k), nn = norm(p); p.addScaledVector(nn, .0006 + lift * (1 - k * k)); nn.addScaledVector(V(-(y1 - y0) / l, (x1 - x0) / l, 0), k * .5 * Math.min(1, lift / .0012)).normalize(); return [p, nn]; }, col, seed);
  const [near, mid, far] = bag.get(h), each = f => { f(near, 1); f(mid, 0); if (plain) f(far, 0); };
  /* The lip follows the same curve as the speaking mouth. */
  const mw = (woman ? .024 : .025) * (kid ? .95 : 1), my = .048, up = mood * .003, smile = u => { const k = u * 2 - 1; return [k * mw, my + up * (Math.abs(k) ** 2.2) - .0012 * (1 - k * k)]; }, lip = mixed('#532520', skin, .30);
  if (!plain) {
    for (const s of [-1, 1]) {
      stroke(near, u => [s * nr * (.38 + .82 * u), tip - .005 + .001 * Math.sin(PI * u)],
        u => .00085 * Math.sin(PI * u), .0002, dark(skin, .64), SOFT, 7);
    }
    stroke(near, u => {
      const [x, y] = smile(u), k = Math.abs(2 * u - 1);
      return [x, y + .001 + .001 * Math.sin(PI * k * 2)];
    }, u => .0048 * Math.sin(PI * u), .00065, mixed('#93382f', skin, .45), SOFT, 18, 4);
  }
  each((B, fine) => stroke(B, smile, u => .00028 + .00072 * Math.sin(PI * u),
    .0011, lip, SOFT, fine ? 18 : 8));
  /* open, a little and more: the paper cut of a mouth, under the same line */
  const wide = (k, H) => { const B = new I.Block(), deep = I.color('#57302a'), tong = I.color('#935749'); sheet(B, 5, 16, (v, u) => { const w = .80, [x, y] = smile(.5 + (u - .5) * w), bow = Math.sin(PI * clamp(u, 0, 1)) ** .75 * k, p = at(x * (1 - .10 * v), y - bow * v), n = norm(p); if (H) { /* it opens in the beard */ let z = .16; const X = x * (.72 - .10 * v), Y = y - .0040 - bow * v; for (let i = 0; i < 40; i++) { const d = Math.min(H.f(X, Y, z), F.f(X, Y, z)); if (d < .0003) break; z -= Math.max(.0003, d * .8); } p.set(X, Y, z); n.set(0, .1, 1).normalize(); } return [p.addScaledVector(n, H ? .0016 : .0009), n]; }, (v, u) => deep.clone().lerp(tong, clamp((v - .55) * 2.4) * clamp(1.4 - Math.abs(u - .5) * 3.6)), SOFT); return B.geometry(); };
  /* ----- brows ----- */
  const bc = old ? mixed(q.hair, skin, .28) : mixed(dark(q.hair, .86), skin, .22), bw = woman || kid ? .0022 : old ? .0028 : .0024, by = .131 + (kid ? .002 : 0) + (woman ? .001 : 0), sad = mood < 0 ? -mood : 0;
  for (const s of [-1, 1]) each((B, fine) => stroke(B, u => [s * (.013 + .040 * u), by + .0045 * Math.sin(PI * u) - .004 * u - sad * .006 * (1 - u) ** 1.5], u => bw * (.55 + .75 * Math.sin(PI * clamp(.14 + u * .74))) * (1 - .5 * u * u), .0010 + .0006 * old, bc, SOFT, fine ? 12 : 6, 3));
  /* ----- eyes ----- */
  const eye = o.eye || '#6b4a2c', open = kid ? .48 : old ? .36 : .40 - .06 * sad, low = (kid ? .34 : .29) - .05 * Math.max(0, mood), lidC = mixed(skin, '#a5583c', .025), lashC = mixed('#38211a', skin, .22), LR = R * 1.075, lw = woman ? .11 : .08;
  const upper = (B, x, y, z, s, fine) => { lid(B, x, y, z, LR, open, 2.05, lidC, fine, .05); lash(B, x, y, z, LR, open, lw, lashC, fine, s); }, lower = (B, s, fine) => lid(B, s * ex, ey, ez, LR * .985, -low, -1.9, skin, fine, .12);
  each((B, fine) => { for (const s of [-1, 1]) lower(B, s, fine); }); const still = plain ? [near, mid, far] : [mid]; for (const B of still) for (const s of [-1, 1]) { ball(B, s * ex, ey, ez, R, eye, 0); upper(B, s * ex, ey, ez, s, 0); }
  if (plain) return null;
  const el = joint('eyeL', h, ex, ey, ez), er = joint('eyeR', h, -ex, ey, ez), ld = joint('lids', h, 0, ey, ez), mo = joint('mouth', h, 0, 0, 0); for (const j of [el, er]) ball(bag.get(j)[0], 0, 0, 0, R, eye, 1); for (const s of [-1, 1]) upper(bag.get(ld)[0], s * ex, 0, 0, s, 1);
  const talk = new T.Mesh(wide(.0046), q.mat); mo.add(talk); bag.delete(mo); talk.visible = false; const W = [talk.geometry, wide(.0080)];
  const L = { h, el, er, ld, talk, W, shut: open + low, kid, blink: 1 + Math.random() * 4, k: 0, twice: 0, yaw: 0, pit: 0, ty: 0, tp: 0, hold: 0, say: 0, beat: 0, form: 0, on: true, x: ex }; all.push(L);
  L.bearded = H => { W[0] = talk.geometry = wide(.0040, H); W[1] = wide(.0072, H); }; L.show = on => { L.on = on; el.visible = er.visible = ld.visible = on; if (!on) talk.visible = false; }; for (const m of [talk]) m.userData.noShade = true; return L;
}

/* ---------- life ---------- */
/* L.see: { x, y, z } what they look at just now, or null. L.say: seconds for which the mouth still moves */
const e0 = V(0, 0, 0), m0 = new T.Matrix4();
function live(dt, cam) {
  for (let i = all.length - 1; i >= 0; i--) { const L = all[i]; if (!L.on || !L.h.parent) continue; let v = true; for (let g = L.h; g; g = g.parent) if (!g.visible) { v = false; break; } if (!v) continue;
    /* blinking: now and then twice */
    L.blink -= dt; if (L.blink < 0) { L.k += dt / .20; if (L.k >= 1) { L.k = 0; L.blink = L.twice ? 2.2 + Math.random() * 4.2 : Math.random() < .16 ? (L.twice = 1, .09) : 2.0 + Math.random() * 4.2; if (L.blink > 1) L.twice = 0; } } const b = L.k > 0 ? (L.k < .38 ? L.k / .38 : 1 - (L.k - .38) / .62) : 0;
    /* eyes go first, in small jumps, and the head comes after */
    let ty = L.ty, tp = L.tp; if (L.see && cam) { e0.set(L.see.x, L.see.y, L.see.z); m0.copy(L.h.matrixWorld).invert(); e0.applyMatrix4(m0); e0.y -= L.el.position.y; const d = Math.hypot(e0.x, e0.z); if (e0.z > .1) { ty = clamp(Math.atan2(e0.x, e0.z), -.28, .28); tp = clamp(-Math.atan2(e0.y, d), -.19, .19); } } else { L.hold -= dt; if (L.hold < 0) { L.hold = .8 + Math.random() * 2.6; const r = Math.random(); L.ty = r < .45 ? 0 : (Math.random() - .5) * .40; L.tp = r < .45 ? .03 : (Math.random() - .4) * .16; } }
    const f = Math.min(1, dt * 16); L.yaw += (ty - L.yaw) * f; L.pit += (tp - L.pit) * f; const near = L.see ? .022 : 0; L.el.rotation.set(L.pit, L.yaw - near, 0); L.er.rotation.set(L.pit, L.yaw + near, 0); /* the lids go along with the eyes when they look down */ L.ld.rotation.x = clamp(b * L.shut + Math.max(-.10, L.pit * .75) * (1 - b), -.12, L.shut);
    /* the mouth: a few shapes, not a flapping hinge */
    if (L.say > 0) { L.say -= dt; L.beat -= dt; if (L.beat < 0) { L.beat = .07 + Math.random() * .09; const r = Math.random(); L.form = L.say < .12 ? 0 : L.form ? (r < .55 ? 0 : r < .8 ? 1 : 2) : (r < .62 ? 1 : 2); } } else { L.form = 0; L.beat = 0; } const on = L.form > 0; if (L.talk.visible !== on) L.talk.visible = on; if (on) { const g = L.W[L.form - 1]; if (L.talk.geometry !== g) L.talk.geometry = g; } }
}
root.Face = { make, live, all, sheet };
})(typeof globalThis !== 'undefined' ? globalThis : this);
