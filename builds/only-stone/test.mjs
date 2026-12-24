// Checks for "Only stone". Run: node builds/only-stone/test.mjs
import { createRequire } from 'node:module';
const need = createRequire(import.meta.url), S = globalThis.Stone = need('./stone.js'), W = need('./works.js'), Fall = need('./fall.js');
let good = 0; const bad = []; const ok = (c, t) => { if (c) good++; else { bad.push(t); console.log('  NOT TRUE: ' + t); } };
let seed = 11; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
const by = id => W.LIST.find(q => q.id === id), made = (q, p, stage) => { const b = W.make(q, Object.assign({}, q.start, p), stage), L = S.lay(b); return { b, L, r: S.push(b, L, []) }; };

/* 1. the published number: the thinnest half circle that stands under its own weight is 0.1075 of its radius (Milankovitch, 1907) */
{
  const ring = (t, n) => { const J = []; for (let j = 0; j <= n; j++) { const g = Math.PI * (1 - j / n), m = [Math.cos(g), Math.sin(g)], r = 1 - t / 2; J.push({ a: [r * m[0], r * m[1]], b: [(r + t) * m[0], (r + t) * m[1]], t: [m[1], -m[0]], m, h: t, mid: m.slice() }); } const stones = []; for (let k = 0; k < n; k++) { const p = J[k], q = J[k + 1], g = S.area([p.a, q.a, q.b, p.b]); stones.push({ w: g.A, x: g.x, y: g.y, fill: 0, fx: g.x, x0: 0, x1: 0, top: 0 }); } return { arches: [{ joints: J, stones, n }], piers: [], ends: [] }; };
  let lo = 0.05, hi = 0.2; for (let i = 0; i < 22; i++) { const t = (lo + hi) / 2; S.push({ arches: [1], road: [[0, 0], [1, 0]], bear: 1e9 }, ring(t, 301), []).use <= 1 ? hi = t : lo = t; } ok(Math.abs(hi - 0.1075) < 0.0004, `thinnest half circle ${hi.toFixed(4)}, published 0.1075`);
}

/* 2. the way of the push is a true balance: every stone is at rest, and the band stays inside the stone. Checked with sums of its own. */
for (const q of W.LIST) for (let n = 0; n < 6; n++) {
  const p = { top: q.start.top + rnd(-0.2, 0.2), tc: q.start.tc * rnd(0.9, 2), tf: q.start.tf * rnd(0.9, 2) }, { b, L } = made(q, p), x = rnd(-q.gap / 2, q.gap), loads = S.at(W.TEAMS[q.team], x), r = S.push(b, L, loads); if (!r.paths.length) continue;
  let off = 0, out = 0, down = 0, up = 0; L.arches.forEach((a, i) => { const P = r.paths[i], F = P.map((z, j) => { const J = a.joints[j]; return [z.N * J.t[0] + z.T * J.m[0], z.N * J.t[1] + z.T * J.m[1], z.p[0], z.p[1]]; });
    a.stones.forEach((s, k) => { const f = F[k], g = F[k + 1], w = a.W[k]; off = Math.max(off, Math.abs(f[0] - g[0]), Math.abs(f[1] - g[1] - w)); const wx = (f[2] * f[1] - f[3] * f[0] - g[2] * g[1] + g[3] * g[0]) / w; off = Math.max(off, Math.max(0, s.x0 - 0.6 - wx, wx - s.x1 - 0.6)); down += w; }); up += F[0][1] - F[a.n][1];
    P.forEach((z, j) => { if (r.holds) out = Math.max(out, Math.abs(z.e) + z.wide / 2 - a.joints[j].h / 2); }); });
  ok(off < 1e-6 * r.total + 1e-6 || off < 1e-4, `${q.id}: every stone is at rest (${off})`); ok(Math.abs(up - down) < 1e-6 * down + 1e-6, `${q.id}: the banks carry all the weight`); ok(out < 0.004, `${q.id}: the band stays inside the stone (${out.toFixed(4)})`);
}
/* the weight of those who cross arrives whole: on the stones, on the piers, or on the banks, never more */
for (const q of W.LIST) { const { b, L } = made(q, {}); for (let n = 0; n < 5; n++) { const x = rnd(-q.gap * 0.3, q.gap * 0.3), base = L.arches.map(a => a.stones.map(s => s.w + s.fill)); S.push(b, L, [{ x, w: 3, long: 1 }]); let more = 0; L.arches.forEach((a, i) => a.W.forEach((w, k) => { more += w - base[i][k]; })); ok(more <= 3 + 1e-9 && more > (b.piers.length ? 0 : 2.99), `${q.id}: three tonnes on the road, ${more.toFixed(2)} on the arch`); } }

/* 3. a second opinion: the same arches as loose stones that really push, slide and fall */
{
  let stood = 0, fell = 0; for (let n = 0; n < 70; n++) {
    const g = rnd(4, 11), t = rnd(0.12, 0.5), b = { road: [[-9, 20], [9, 20]], arches: [{ l: [-g / 2, 0], r: [g / 2, 0], at: 0, top: g * rnd(0.22, 0.5), fl: rnd(-0.4, 1.4), fr: 0, tc: t, tf: t * rnd(1, 1.4) }], bear: 1e9 }; b.arches[0].fr = b.arches[0].fl; const L = S.lay(b); L.arches[0].stones.forEach(s => { s.fill = 0; }); const use = S.push(b, L, []).use; if (use > 0.86 && use < 1.12) continue;
    const f = new Fall({ water: -99 }), a = L.arches[0]; for (const [j, s] of [[a.joints[0], -1], [a.joints[a.n], 1]]) f.add([j.a, j.b, [j.b[0] + j.t[0] * s, j.b[1] + j.t[1] * s], [j.a[0] + j.t[0] * s, j.a[1] + j.t[1] * s]], { fixed: true }); for (const s of a.stones) f.add(s.poly, {}); const mid = f.list[2 + (a.n >> 1)], y = mid.y; for (let k = 0; k < 300; k++) f.step(1 / 120); const sank = y - mid.y; if (use < 1) { stood++; ok(Math.abs(sank) < 0.12, `should stand (${use.toFixed(2)}), and the loose stones stand: sank ${sank.toFixed(3)}`); } else { fell++; ok(Math.abs(sank) > 0.3, `should fall (${use.toFixed(2)}), and the loose stones fall: sank ${sank.toFixed(3)}`); }
  } ok(stood > 15 && fell > 15, `enough of both: ${stood} stood, ${fell} fell`);
  const f = new Fall({ water: -9 }); f.add([[-5, -1], [5, -1], [5, 0], [-5, 0]], { fixed: true }); for (let i = 0; i < 5; i++) f.add([[-0.5, i], [0.5, i], [0.5, i + 1], [-0.5, i + 1]], {}); for (let i = 0; i < 500; i++) f.step(1 / 120); ok(f.list.slice(1).every((b, i) => Math.abs(b.x) < 0.02 && Math.abs(b.y - i - 0.5) < 0.02), 'five blocks in a pile stay where they are');
}

/* 4. every bridge: how it starts, and a proven way to its third mark */
const STARTS = { geese: 1, sheep: 0, mill: 1, hill: 0, boat: 0, soft: 0, elephant: 0, two: 0, holes: 0, all: 0 };
const DONE = { sheep: { f: 0.1 }, mill: { top: 3.46, f: 0.3, tc: 0.19, tf: 0.21 }, hill: { top: 4.4, at: 1.3, fl: 0.45, fr: 0.5, tc: 0.19, tf: 0.24 }, boat: { top: 4.5, f: 0.3, tc: 0.2, tf: 0.3 }, soft: { top: 3.4, f: 0.45, tc: 0.19, tf: 0.24, end: 1.15 }, elephant: { top: 3.95, f: 0.32, tc: 0.275, tf: 0.43 }, two: { top: 3.6, f: 0.33, tc: 0.19, tf: 0.21, pier: 0.88 }, holes: { holes: 1.0 }, all: { top: 4.95, f: 0.345, tc: 0.28, tf: 0.448, pier: 1.008 } };
for (const q of W.LIST) {
  const s = made(q, {}), first = q.pier ? made(q, {}, 1).r.holds : true, whole = first && s.r.holds && S.crossing(s.b, s.L, W.TEAMS[q.team], 60).holds && !W.trouble(q, q.start, s.b, s.L); ok(whole === !!STARTS[q.id], `${q.id}: ${whole ? 'stands' : 'does not stand'} as it starts`); if (!DONE[q.id]) continue;
  const p = DONE[q.id]; for (const k of Object.keys(p)) { const c = k === 'tc' || k === 'tf' ? 't' : k; ok(q.can.includes(c), `${q.id}: a player can change ${k}`); ok(p[k] >= W.RANGE[k][0] && p[k] <= W.RANGE[k][1], `${q.id}: ${k} within reach`); }
  const d = made(q, p); ok(!W.trouble(q, Object.assign({}, q.start, p), d.b, d.L), `${q.id}: nothing in the way`); ok(d.r.holds, `${q.id}: stands`); if (q.pier) ok(made(q, p, 1).r.holds, `${q.id}: the first arch stands alone`); const c = S.crossing(d.b, d.L, W.TEAMS[q.team], q.id === 'all' ? 70 : 150); ok(c.holds, `${q.id}: holds while they cross (${c.use.toFixed(3)})`); ok(d.L.stone < q.goal[1] && q.goal[1] < q.goal[0], `${q.id}: ${d.L.stone.toFixed(1)} tonnes, third mark under ${q.goal[1]}`);
}

/* 5. what the page says is so */
{
  const use = (q, p) => made(q, p).r.use, e = by('elephant'), s = made(e, {}); ok(s.r.holds && !S.crossing(s.b, s.L, W.TEAMS.elephant, 60).holds, 'the elephant bridge stands alone and fails under the elephant'); ok(W.TEAMS.elephant.find(w => w.who === 'elephant').w === 4.5, 'four and a half tonnes of elephant');
  const g = W.TEAMS.geese; ok(g.filter(w => w.who === 'goose').length === 1 && g.filter(w => w.who === 'gosling').length === 5, 'a goose and five goslings'); const o = W.TEAMS.stone; ok(o.filter(w => w.who === 'ox').length === 2 && o.find(w => w.who === 'block').w === 5, 'two oxen and five tonnes of stone');
  const h = by('holes'); ok(!made(h, {}).r.holds, 'the long leap falls without holes'); ok(made(h, { holes: 1 }).L.rubble < made(h, {}).L.rubble && made(h, { holes: 1 }).r.holds, 'with less rubble it stands'); let last = 9; for (const r of [0, 0.4, 0.8, 1.2]) { const u = use(h, { holes: r }); ok(u < last, `a bigger hole helps (${r})`); last = u; }
  const mid = made(h, {}).r.paths[0], c = mid[mid.length >> 1]; ok(c.e < 0, 'without holes the push runs low under the top, so the top opens upward'); 
  for (const q of W.LIST) if (q.can.includes('top')) { let side = Infinity; for (let y = q.start.top - 0.3; y < q.start.top + 0.4; y += 0.1) { const r = made(q, { top: y, tc: 0.6, tf: 0.7 }).r; ok(r.side < side, `${q.id}: a higher arch pushes less (${r.side.toFixed(1)} tonnes at ${y.toFixed(1)} m)`); side = r.side; } }
  const m = by('soft'); last = 99; for (let w = 0.7; w < 2.4; w += 0.2) { const f = made(m, { end: w, tc: 0.6, tf: 0.6 }).r.feet; const u = Math.max(...f.map(z => z.use)); ok(u <= last + 0.01, `a wider block holds more (${w.toFixed(1)} m: ${u.toFixed(2)})`); last = u; }
  // two arches: alone, the first one pushes the pier; together the pushes cancel
  const t = by('two'), one = made(t, { pier: 2 }, 1).r.feet.find(f => f.end === 1), both = made(t, { pier: 2 }, 2).r.feet.find(f => f.pier === 0); ok(Math.abs(one.H) > 3 && Math.abs(both.H) < 0.05 * Math.abs(one.H), `the pushes meet in the pier: ${one.H.toFixed(1)} tonnes sideways from one arch, ${both.H.toFixed(2)} from two`);
  // the advice after a fall: shoulders out when the push ran over them, in when it ran below
  let tries = 0; for (let n = 0; n < 160; n++) { const q = [by('sheep'), by('mill'), by('elephant'), by('boat')][n % 4], f = rnd(-0.9, 1.5), p = { f, tc: rnd(0.2, 0.5), top: q.start.top }; p.tf = p.tc * 1.2; const r = made(q, p).r; if (r.holds || !r.paths.length) continue; const P = r.paths[0]; let w = 0; P.forEach((z, j) => { const k = Math.abs(j / (P.length - 1) - 0.5); if (k > 0.12 && k < 0.42 && Math.abs(z.e) > Math.abs(w)) w = z.e; }); if (Math.abs(w) < 0.32 * p.tc) continue; tries++; ok(use(q, Object.assign({}, p, { f: f + Math.sign(w) * 0.06 })) < r.use, `${q.id}: the advice helps (shoulder ${f.toFixed(2)}, push ${w > 0 ? 'over' : 'below'})`); } ok(tries > 40, `the advice was tried ${tries} times`);
  // the chain, turned over, is a way the push can take: through the middle of the feet and of the keystone, bending only where weight hangs
  for (const q of W.LIST) { const { b, L } = made(q, {}); S.chains(b, L).forEach((C, i) => { const a = L.arches[i], J = a.joints, mid = [(J[(a.n - 1) / 2].mid[0] + J[(a.n + 1) / 2].mid[0]) / 2, (J[(a.n - 1) / 2].mid[1] + J[(a.n + 1) / 2].mid[1]) / 2]; ok(Math.hypot(C[0][0] - J[0].mid[0], C[0][1] - J[0].mid[1]) < 1e-9 && Math.hypot(C[C.length - 1][0] - J[a.n].mid[0], C[C.length - 1][1] - J[a.n].mid[1]) < 1e-6, `${q.id}: the chain hangs from the feet`); ok(Math.abs(S.along(C, mid[0]) - mid[1]) < 0.03, `${q.id}: and passes the keystone`); let up = 0; for (let k = 1; k < C.length - 1; k++) if ((C[k + 1][1] - C[k][1]) - (C[k][1] - C[k - 1][1]) > 1e-9) up++; ok(up === 0, `${q.id}: it bends one way only`); }); }
  // laying the stones along the chain is good advice: the shoulder that follows it best stands with far less stone
  for (const id of ['mill', 'boat', 'elephant']) { const q = by(id); let best = null; for (let f = -0.6; f <= 1.4; f += 0.05) { const { b, L } = made(q, { f }), C = S.chains(b, L)[0]; let d = 0; for (const j of L.arches[0].joints) d = Math.max(d, Math.abs(S.along(C, j.mid[0]) - j.mid[1])); if (!best || d < best.d) best = { d, f }; } ok(use(q, { f: best.f }) <= Math.min(use(q, { f: best.f - 0.4 }), use(q, { f: best.f + 0.4 })), `${id}: along the chain (shoulder ${best.f.toFixed(2)}) needs the least thickness`); }
}

/* 6. words and names */
{ const all = []; const walk = o => { if (typeof o === 'string') all.push(o); else if (o && typeof o === 'object') Object.values(o).forEach(walk); }; W.LIST.forEach(q => { walk(q.say); all.push(q.name); }); walk([W.TROUBLE, W.WHY, W.LESS, W.CHAIN, W.HOW]); ok(all.length > 50, 'words were found'); for (const t of all) ok(!/centring|centering|voussoir|spandrel|abutment|intrados|thrust|haunch|undefined/i.test(t), `plain words: ${t.slice(0, 50)}`); ok(W.HOW.join(' ').includes('2.4 tonnes for a cubic metre of stone') && S.STONE === 2.4 && W.HOW.join(' ').includes('1.7 for rubble') && S.RUBBLE === 1.7 && W.HOW.join(' ').includes('2.4 metres wide') && S.WIDE === 2.4 && W.HOW.join(' ').includes('every sixty tonnes') && S.BEAR === 60, 'the numbers on the page are the numbers used'); ok(new Set(W.LIST.map(q => q.id)).size === 10, 'ten bridges'); }

console.log(bad.length ? `${bad.length} of ${good + bad.length} checks FAILED.` : `All ${good} checks hold.`); process.exit(bad.length ? 1 : 0);
