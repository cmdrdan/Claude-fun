// Checks the wind tunnel's physics, shapes, lessons and challenges with the plain JavaScript air.
// Run: node builds/wind-tunnel/test.mjs        (half a minute on four idle cores, up to 50 seconds on busy ones)
//
// Published numbers used here:
//  * Flow between two flat plates: u(y) = F y (H - y) / (2 nu), the exact Poiseuille solution.
//  * Round post at Reynolds number 100, two-dimensional: M. Behr, D. Hastreiter, S. Mittal and
//    T. E. Tezduyar, "Incompressible flow past a circular cylinder: dependence of the computed flow field
//    on the location of the lateral boundaries", Comput. Methods Appl. Mech. Engrg. 123 (1995) 309-316.
//    They use frictionless side walls, as we do, and give results for several tunnel widths. With the
//    tunnel 12.5 posts wide (the post blocks 8 percent): Strouhal 0.1658 and 0.1690, drag 1.402 and 1.421,
//    lift swinging by 0.374 to 0.379 (two methods). With 32 posts: Strouhal 0.162 to 0.166, drag 1.37 to 1.39.
//    A narrower tunnel raises both numbers, so we compare at the same 12.5 and not with open air.
//  * Two posts in line: E. Didier, C. R. Mecanique 335 (2007) 696-701: at Reynolds number 100 the second
//    post is pulled forwards (negative drag) while the gap is under about four widths.
import { createRequire } from 'module';
import { Worker, isMainThread, parentPort } from 'worker_threads';
const require = createRequire(import.meta.url);
const L = require('./lbm.js'), S = require('./shapes.js'), M = require('./measure.js'), G = require('./challenges.js'), T = require('./lessons.js');
const N = 72, LONG = 1.6;

const jobs = {
  plates() {
    const run = (magic, ny, nu) => {
      const nx = 3, push = 0.4 * nu / ny ** 2, a = new L.Air({ nx, ny, u: 0, nu, ends: 'loop', walls: 'stick', push, smag: 0, magic });
      const exact = (y) => push / (2 * nu) * (y - 0.5) * (ny - y + 0.5), k = a.w * a.h, d = new Float64Array(k);
      for (let i = 0; i < k; i++) { const y = (i / a.w) | 0; d[i] = y === 0 || y === a.h - 1 ? -0.5 : Math.min(y, a.h - 1 - y) - 0.5; }
      a.shape(d, new Int16Array(k), 1); a.set((x, y) => [0, y < 1 || y > ny ? 0 : exact(y) * 0.9, 0]);
      a.step(Math.round(2.2 * ny * ny / nu));
      let e = 0; for (let y = 1; y <= ny; y++) e = Math.max(e, Math.abs(a.ux[y * a.w + 1] - exact(y)));
      return { err: e / exact(ny / 2 + 0.5), wall: a.force[0][0] / (push * nx * ny) };
    };
    return { exact: run(3 / 16, 12, 0.05), page: run(L.MAGIC, 24, 0.02) };
  },
  post() {   // the page's own air, settings and all, begun with a wavy wake so that the shedding is soon steady
    const D = 10, u = 0.1, ny = 125, nx = 185, a = new L.Air({ nx, ny, u, nu: u * D / 100, pad: 40 }), k = a.w * a.h, d = new Float64Array(k), cx = 80, cy = ny / 2 + 0.5;
    for (let i = 0; i < k; i++) d[i] = Math.hypot(i % a.w - cx, ((i / a.w) | 0) - cy) - D / 2;
    a.shape(d, new Int16Array(k), 1);
    a.set((x, y) => { const X = (x - cx) / D, Y = (y - cy) / D, g = X < 0.3 ? 0 : Math.exp(-Y * Y / 1.2); return [0, u * (1 - 0.45 * g * Math.exp(-X / 14)), u * 0.9 * Math.min(1, X / 1.5) * Math.exp(-X / 12) * g * Math.sin(2 * Math.PI * X / 4.6)]; });
    const drag = [], lift = [], T0 = D / u;
    for (let i = 0; i < 47 * T0; i++) { a.once(); if (i > 27 * T0) { drag.push(a.force[0][0]); lift.push(a.force[0][1]); } }
    const q = 0.5 * u * u * D, up = []; for (let i = 1; i < lift.length; i++) if (lift[i - 1] < 0 && lift[i] >= 0) up.push(i - lift[i] / (lift[i] - lift[i - 1]));
    const from = Math.floor(up[0]), to = Math.floor(up[up.length - 1]), mean = (v) => v.slice(from, to).reduce((p, c) => p + c, 0) / (to - from);
    return { drag: mean(drag) / q, lift: mean(lift) / q, swing: Math.max(...lift.slice(from)) / q, strouhal: D / ((up[up.length - 1] - up[0]) / (up.length - 1)) / u, turns: up.length - 1, mended: a.mended };
  },
  mirror() {
    const pts = S.aerofoil(0.12, 0.07, 0.34), flip = pts.map((v, i) => (i % 2 ? -v : v));
    const a = new S.Shape([['poly', 0.003, ...pts]], { x: 0.45, y: 0.44, turn: 0.3 }), b = new S.Shape([['poly', 0.003, ...flip]], { x: 0.45, y: 0.56, turn: -0.3 });
    const run = (s) => { const p = M.plan(64, 1.2), air = new L.Air(p), g = S.raster([s], 64, p.nx); air.shape(g.dist, g.id, 1); let l = 0, d = 0; for (let i = 0; i < 2400; i++) { air.once(); if (i > 1200) { d += air.force[0][0]; l -= air.force[0][1]; } } return [d * M.perCoin(64) / 1199, l * M.perCoin(64) / 1199]; };
    return { a: run(a), b: run(b) };
  },
  mass() {
    const sum = (a) => { let m = 0; for (let y = 1; y < a.h - 1; y++) for (let x = 1; x < a.w - 1; x++) { const k = y * a.w + x; if (a.kind[k] >= 0) for (let i = 0; i < 9; i++) m += a.f[i][k] + L.W[i]; } return m; };
    // a closed ring of air with a square block in it
    const a = new L.Air({ nx: 40, ny: 30, u: 0, nu: 0.02, ends: 'loop' }), k = a.w * a.h, d = new Float64Array(k).fill(9);
    for (let i = 0; i < k; i++) { const x = i % a.w, y = (i / a.w) | 0, q = Math.max(Math.abs(x - 15) - 4, Math.abs(y - 13) - 4); d[i] = q <= 0 ? -0.5 : 0.5; }
    a.shape(d, new Int16Array(k), 1); a.set((x, y) => [0.01 * Math.sin(x / 40 * 2 * Math.PI), 0.08 + 0.03 * Math.sin(y / 5), 0.02 * Math.cos(x / 20 * Math.PI)]);
    const m0 = sum(a); a.step(3000); const m1 = sum(a);
    // and in the open tunnel: what goes in comes out
    const p = M.plan(64, 1.3), t = new L.Air(p), g = S.raster(S.READY.teardrop(), 64, p.nx); t.shape(g.dist, g.id, 1); t.step(7000);
    const flux = (x) => { let s = 0; for (let y = 1; y < t.h - 1; y++) s += t.ux[y * t.w + x]; return s / 64 / M.SPEED; };
    return { ring: Math.abs(m1 - m0) / m0, flux: [2, 20, 29, 45, 70].map(flux) };
  },
  storm() {   // scribbles, thin lines, shapes on the walls, blocked tunnels, dragged shapes, full wind
    let seed = 4; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    let fast = 0, thick = 0, bad = 0, drags = 0;
    for (let round = 0; round < 7; round++) {
      const list = [];
      if (round === 0) list.push(new S.Shape([['line', S.PEN, 0, -0.6, 0, 0.6]], { x: 0.4, y: 0.5 }));
      else if (round === 1) list.push(new S.Shape([['line', S.PEN, 0, 0, 0, 0.95]], { x: 0.4, y: 0.47 }));
      else for (let j = 0; j < 1 + round % 3; j++) { const p = []; let x = 0.15 + rnd() * 0.7, y = rnd(), a = rnd() * 6; for (let i = 0; i < 8 + rnd() * 60; i++) { p.push(x, y); a += (rnd() - 0.5) * 1.8; x += Math.cos(a) * 0.025; y = Math.max(0, Math.min(1, y + Math.sin(a) * 0.025)); } const s = new S.Shape([['line', S.PEN * 0.6, ...p]]); s.x = s.cx; s.y = s.cy; list.push(s); }
      const n = 64, p = M.plan(n, 1.2, 1.5), air = new L.Air(p);
      for (let t = 0; t < 60; t++) {
        if (t < 30) { for (const s of list) { s.x += 0.012 * Math.sin(t); s.turn += 0.06; } const g = S.raster(list, n, p.nx), w = new Float64Array(air.w * air.h).fill(L.MAXWALL * Math.sin(t)); air.shape(g.dist, g.id, list.length, w, w); }
        air.step(20);
      }
      for (let k = 0; k < air.w * air.h; k++) { const u = Math.hypot(air.ux[k], air.uy[k]); if (!(u < 9) || !(Math.abs(air.rho[k]) < 9)) bad++; fast = Math.max(fast, u); thick = Math.max(thick, Math.abs(air.rho[k])); }
      for (const f of air.force) drags = Math.max(drags, Math.abs(f[0] * M.perCoin(n)));
    }
    return { fast, thick, bad, drags };
  },
};
const small = (r) => ({ drag: r.drag, lift: r.lift, swing: r.swing, spot: r.spot, each: r.each, mended: r.air.mended });
for (const l of T.LIST) {
  jobs['lesson/' + l.id + '/one'] = () => small(M.trial(l.make(), { n: N, long: LONG }));
  jobs['lesson/' + l.id + '/two'] = () => {
    let s = l.make(); if (l.edit) l.edit(s); if (l.add) s = l.add().concat(s); if (l.move) l.move(s).forEach((to, i) => Object.assign(s[i], to));
    return small(M.trial(s, { n: N, long: LONG }));
  };
}
for (const c of G.LIST) for (const k of ['pass', 'hard']) jobs['challenge/' + c.id + '/' + k] = () => {
  const s = [...(c.given ? c.given() : []), ...c.answers[k]()], r = M.trial(s, { n: N, long: LONG, candle: c.pin });
  return { value: c.value(r, s), rule: c.all(s), lacquer: G.lacquer(s) };
};

if (!isMainThread) parentPort.on('message', (name) => { const t = performance.now(), out = jobs[name](); parentPort.postMessage({ name, out, ms: performance.now() - t }); });
else {
  let failed = 0; const t0 = Date.now();
  const ok = (good, text) => { console.log((good ? '  ok    ' : '  FAIL  ') + text); if (!good) failed++; };
  const r = await new Promise((done, no) => {
    const queue = Object.keys(jobs).sort((a) => (a === 'post' ? -1 : 0)), out = {}; let left = queue.length;
    for (let i = 0; i < 4; i++) {
      const w = new Worker(new URL(import.meta.url)), next = () => { const n = queue.shift(); if (n) w.postMessage(n); else w.terminate(); };
      w.on('message', (m) => { if (process.argv.includes('--times')) console.log(m.name, (m.ms / 1000).toFixed(1)); out[m.name] = m.out; if (--left === 0) done(out); next(); }); w.on('error', no); next();
    }
  });
  const near = (a, b, t) => Math.abs(a - b) <= t, f = (v, d = 1) => v.toFixed(d);

  console.log('The air');
  ok(r.plates.exact.err < 1e-5, `between plates the wind is the exact parabola (off by ${r.plates.exact.err.toExponential(1)} with the wall-exact setting)`);
  ok(r.plates.page.err < 0.004, `and within ${f(r.plates.page.err * 100, 2)}% with the page's setting on 24 cells`);
  ok(near(r.plates.exact.wall, 1, 1e-4), `the plates feel exactly the push put in (${f(r.plates.exact.wall, 5)})`);
  const p = r.post;
  ok(p.turns >= 2 && near(p.strouhal, 0.1674, 0.007), `round post, Re 100, blocking 8%: Strouhal ${f(p.strouhal, 4)} (published 0.166 to 0.169 at this blockage, 0.162 to 0.166 in open air)`);
  ok(near(p.drag, 1.412, 0.11), `its drag coefficient is ${f(p.drag, 3)}, ${f((p.drag / 1.412 - 1) * 100, 0)}% above the published 1.40 to 1.42 at this blockage: the post is only 10 cells wide here`);
  ok(near(p.swing, 0.376, 0.03), `its lift swings by ${f(p.swing, 3)} (published 0.374 to 0.379)`);
  ok(Math.abs(p.lift) < 0.01, `and averages nothing (${f(p.lift, 4)})`);
  ok(near(r.mirror.a[1], -r.mirror.b[1], 0.02) && near(r.mirror.a[0], r.mirror.b[0], 0.02) && r.mirror.a[1] > 100, `a mirrored wing has mirrored lift (${f(r.mirror.a[1], 2)} and ${f(r.mirror.b[1], 2)})`);
  ok(r.mass.ring < 1e-12, `no air is lost in a closed ring (${r.mass.ring.toExponential(1)} after 3000 steps)`);
  ok(r.mass.flux.every((q) => near(q, 1, 0.012)), `the same air passes every slice of the tunnel (${r.mass.flux.map((q) => f(q, 3)).join(' ')})`);
  ok(r.storm.bad === 0 && r.storm.fast < 0.45 && r.storm.thick < 0.6, `scribbles, blocked tunnels and dragged shapes at full wind never blow up (fastest ${f(r.storm.fast, 2)} cells a step)`);

  console.log('Shapes');
  const ring = []; for (let i = 0; i <= 40; i++) ring.push(0.1 * Math.cos(i * Math.PI / 20), 0.12 * Math.sin(i * Math.PI / 20));
  const egg = new S.Shape([['line', S.PEN, ...ring]], { x: 0.5, y: 0.5 }), eggArea = Math.PI * (0.1 + S.PEN) * (0.12 + S.PEN);
  ok(near(egg.area, eggArea, 0.01 * eggArea) && egg.outline().length === 1, `a closed loop fills in (${egg.area.toFixed(4)}, should be ${eggArea.toFixed(4)})`);
  const coin = S.READY.coin()[0]; ok(near(G.lacquer([coin]), 100, 1), 'the coin takes 100 lacquer');
  coin.size = 1.5; ok(near(G.lacquer([coin]), 225, 2), 'and 225 when half as wide again'); coin.size = 1; coin.turn = 1;
  const X = coin.x, Y = coin.y, back = coin.toLocal(...coin.toTunnel(0.03, 0.01)); ok(near(back[0], 0.03, 1e-9) && near(back[1], 0.01, 1e-9), 'turning and moving can be undone exactly');
  coin.apply(['rub', 0.02, -0.1, 0, 0.1, 0]); coin.settle(); ok(coin.pieces().length === 2 && near(coin.x, X, 2e-3) && near(coin.y, Y, 2e-3), 'rubbing through the coin leaves two pieces, in place');
  const kept = S.Shape.load(JSON.parse(JSON.stringify(coin.save()))); kept.apply(['keep', coin.pieces()[0].x, coin.pieces()[0].y]); kept.settle();
  ok(near(kept.area, coin.area / 2, 0.02 * coin.area) && kept.pieces().length === 1, 'a shape can be saved, loaded and split');
  const g = S.raster(S.READY.fish(), 128, 200); let cells = 0; for (const v of g.dist) if (v <= 0) cells++;
  ok(near(cells / 128 ** 2, S.READY.fish()[0].area, 0.03 * cells / 128 ** 2), 'the fish on the grid is as big as the fish on the page');

  console.log('Ready shapes: what each lesson says is what the air does');
  ok(near(r['lesson/coin/one'].drag, 100, 12), `the coin's drag is 100 on our scale (${f(r['lesson/coin/one'].drag)} on this coarse grid)`);
  for (const l of T.LIST) { const a = r[`lesson/${l.id}/one`], b = r[`lesson/${l.id}/two`]; ok(l.holds(a, b), `${l.name}: ${l.two(a, b)}`); }

  console.log('Challenges: every mark can be reached');
  for (const c of G.LIST) for (const k of ['pass', 'hard']) { const q = r[`challenge/${c.id}/${k}`]; ok(!q.rule && G.reaches(c, q.value, c[k]), `${c.name}, ${k} mark ${c[k]}: ${f(q.value)} with ${f(q.lacquer, 0)} lacquer${q.rule ? ' BUT ' + q.rule : ''}`); }
  for (const c of G.LIST) ok(!G.reaches(c, r[`challenge/${c.id}/pass`].value, c.hard) && (c.less ? c.hard < c.pass : c.hard > c.pass), `${c.name}: the simple answer does not reach the hard mark`);

  console.log(`${failed ? failed + ' FAILED' : 'All good'} in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  process.exit(failed ? 1 : 0);
}
