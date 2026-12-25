// node test.mjs [how many islands]   Checks what the page claims. The islands are shared out over four threads.
import { createRequire } from 'node:module'; import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads'; import { readFileSync } from 'node:fs'; import vm from 'node:vm';
const need = createRequire(import.meta.url), G = need('./lang.js'), I = need('./island.js'), S = need('./solve.js'), Z = need('./signs.js'), P = need('./pieces.js'), T = need('./tale.js');
const PLACES = ['boat', 'stone', 'well', 'tree big', 'tree small', 'house potter', 'house fisher', 'house herder', 'house birder'];

function island(n) {
  const bad = [], isl = I.make(n), say = (ok, what) => { if (!ok) bad.push(`island ${n}: ${what}`); }; if (!isl) return { bad: [`island ${n}: no land`], count: 1 }; let count = 0; const ok = (a, b) => { count++; say(a, b); };
  const r = S.solve(isl), pegs = isl.pieces.filter(p => p.peg); ok(!r.dead, 'the solver finds no language at all'); ok(pegs.length === 8, 'eight digs');
  pegs.forEach((p, i) => { ok(r.digs[i].spots.length === 1, `${p.id} could mean ${r.digs[i].spots.length} spots`); ok(S.fair(isl) || i, 'one spot, but the wrong one'); });
  const unsure = isl.signs.filter(t => r.known[t] === undefined); ok(unsure.every(t => t === 'we' || t === 'you'), `still open at the end: ${unsure.join(', ')}`);
  // every line on every piece can be read back, and one of the readings is what was meant
  const read = G.reader(isl.L); for (const p of isl.pieces) for (const q of p.rows) { const want = G.line(q.t); ok(read(q.tokens).some(t => G.line(t) === want), `cannot read back: ${want}`); ok(!/undefined|NaN|null/.test(want), `odd English: ${want}`); }
  // no sign can be taken for another (on the first island they stay closest to pictures, so tree and man may both have arms)
  const set = Z.make(isl.seed, isl.L.level, isl.signs); ok(set.worst < (n === 1 ? 0.92 : Z.TOO_CLOSE), `two signs look alike (${set.worst.toFixed(2)})`); ok(isl.signs.every(t => set.of[t]), 'a sign without a shape');
  // signs lie on the clay, clear of each other
  for (const p of isl.pieces) for (const asp of [0.8, 1.4, 2]) { const l = P.layout(isl, set, p, asp), s = l.items.filter(o => o.k === 'sign'), b = s.map(o => [o.x - set_w(set, o) / 2, o.y - o.s * 0.46, o.x + set_w(set, o) / 2, o.y + o.s * 0.46]); ok(b.every(q => q[0] > 0.3 && q[1] > 0.1 && q[2] < l.w - 0.3 && q[3] < l.h - 0.1), `${p.id}: a sign hangs over the edge`); let hit = 0; for (let i = 0; i < b.length; i++) for (let j = 0; j < i; j++) if (b[i][0] < b[j][2] - 0.02 && b[j][0] < b[i][2] - 0.02 && b[i][1] < b[j][3] - 0.02 && b[j][1] < b[i][3] - 0.02) hit++; ok(!hit, `${p.id}: signs lie on top of each other`); }
  ok(PLACES.every(id => isl.places.some(p => p.id === id)), 'a place is missing'); ok(isl.places.every((p, i) => isl.places.every((q, j) => j <= i || Math.hypot(p.x - q.x, p.y - q.y) > 2.2)), 'two places stand too close'); for (const s of T.stages(isl)) ok(![s.found, s.ask, ...s.hints].some(x => /undefined|NaN|null/.test(x)), 'odd words in a hint');
  // what a find proves: a sign goes into ink only when every language that still fits gives it the same meaning, and that is the right one. The first two pegs leave nothing open
  const first = k => { const i = isl.pieces.findIndex(p => p.stage > k); return S.solve({ ...isl, pieces: i < 0 ? isl.pieces : isl.pieces.slice(0, i) }); }; for (const k of [0, 1, 4]) { const f = first(k); for (const t of isl.signs) if (r.known[t] <= k) ok(f.known[t] === r.known[t] && f.H.every(h => Object.values(h.a).filter(x => x === t).length === 1), `${t} is put in ink too early`); }
  pegs.forEach((p, k) => { const open = [...new Set(p.rows.flatMap(q => q.tokens))].filter(t => t[0] !== '|' && !(r.known[t] <= k)); ok(open.length <= 2 && (k > 1 || !open.length), `after ${p.id} still open: ${open.join(', ')}`); });
  // the texts: the peg is read out only after the find or on request, never in the question, the field or after a miss
  const tale = T.stages(isl); ok(tale.length === 9, 'a text is missing'); tale.slice(0, 8).forEach((s, k) => { const meant = pegs[k].rows.map(q => G.line(q.t)).join(' '); ok(s.says === meant && s.hints.length === 2 && s.hints[1].includes(meant), `peg${k} is read out wrongly`); for (const w of ['ask', 'field', 'miss']) if (s[w] || w !== 'field') ok(/[.?]$/.test(s[w]) && !s[w].includes(meant.replace(/[.]$/, '')), `peg${k}: ${w} is missing or gives it away`); });
  for (const s of tale) ok(!/!|undefined|NaN/.test(Object.values(s).flat().join(' ')), 'odd text');
  for (const q of isl.pieces.find(p => p.letter).rows) ok(/ (has|have|without|go|sees?|do|does|gives?) /.test(G.line(q.t)), `not a sentence: ${G.line(q.t)}`);
  // what lies beside a ruin counts as that house, so nothing else may stand there
  for (const h of isl.places.filter(p => p.id.startsWith('house') && p.id !== 'house birder')) { const x = h.x + (h.x > 16 ? -2.7 : 2.7); ok(isl.places.every(q => q === h || Math.abs(q.x - x) > 1.3 || Math.abs(q.y - h.y) > 1.6), `something stands in the yard of the ${h.id}`); }
  if (n === 1) ok(T.PLAIN.every(w => !isl.signs.includes(w)), 'a word that is needed on the first island is not offered');
  return { bad, count, digs: pegs.map(p => p.spot.id || ''), dirs: isl.L.dir, roles: isl.L.roles, base: isl.L.base, sig: JSON.stringify([isl.L.dir, isl.L.order, isl.L.roles, isl.L.rec, isl.L.adj, isl.L.num, isl.L.own, isl.L.of, isl.L.base, isl.L.not, isl.L.mk]) };
}
const set_w = (set, o) => P.glyph(set, o.t).w / 100 * o.s;

if (!isMainThread) { const out = []; for (const n of workerData) out.push(island(n)); parentPort.postMessage(out); }
else {
  const many = Math.max(8, Number(process.argv[2]) || 200), all = Array.from({ length: many }, (_, i) => i + 1), t0 = Date.now(), parts = await Promise.all([0, 1, 2, 3].map(k => new Promise((yes, no) => { const w = new Worker(new URL(import.meta.url), { workerData: all.filter(n => n % 4 === k) }); w.on('message', yes); w.on('error', no); }))), R = parts.flat(); let count = 0; const bad = []; for (const r of R) { count += r.count; bad.push(...r.bad); } const ok = (a, b) => { count++; if (!a) bad.push(b); };
  // the languages really differ
  ok(new Set(R.map(r => r.sig)).size > many * 0.9, `only ${new Set(R.map(r => r.sig)).size} different sets of rules`); for (const [k, v] of [['dirs', ['lr', 'rl', 'ox']], ['roles', ['order', 'mark']], ['base', G.BASES]]) ok(v.every(x => R.some(r => r[k] === x)), `${k}: not all of ${v} occur`);
  // nobody can dig from memory: from the third island on the first, the second, the fourth and the last peg stand in different places
  if (many >= 40) for (const [k, v] of [[0, ['boat', 'stone']], [1, ['tree small', 'tree big']], [3, ['house herder', 'house potter', 'house fisher']], [7, ['tree small', 'tree big']]]) ok(v.every(id => R.filter(r => r.digs && r.digs[k] === id).length > many / 10), `peg${k} always stands in the same place`);
  ok(R.every(r => !r.digs || r.digs[1] !== r.digs[7]), 'both trees are the same');
  // the same island always comes out the same
  ok(JSON.stringify(I.make(7)) === JSON.stringify(I.make(7)), 'island 7 changes');
  // the solver is not just nodding: without the first pictures, the map or the counted things some dig could mean several spots
  for (const n of [1, 2, 3, 4, 5, 6]) for (const id of ['things', 'map', 'count']) { const isl = I.make(n); ok(S.solve({ ...isl, pieces: isl.pieces.filter(p => p.id !== id) }).digs.some(d => d.spots.length !== 1), `island ${n} can be solved without ${id}`); }
  // sun and shadow: what the clay says about the shadow of the stone is what you see in the field
  const box = { Lang: G, Math, console }; box.globalThis = box; vm.runInNewContext(readFileSync(new URL('./field.js', import.meta.url), 'utf8'), box); const F = box.Field;
  for (const n of all.slice(0, 60)) { const isl = I.make(n), stone = isl.places.find(p => p.id === 'stone'), s = F.sun(isl.shade.hour === 'sunset' ? 1 : 0, isl.slant), l = F.HEIGHT.stone / s.up, dx = isl.shade.x - stone.x, dy = isl.shade.y - stone.y, d = Math.hypot(dx, dy); ok(Math.abs((dx * -s.x + dy * -s.y) / d - 1) < 1e-3, `island ${n}: the shadow points elsewhere`); ok(l > d + 0.5, `island ${n}: the shadow is only ${l.toFixed(1)} steps long, the spot lies at ${d.toFixed(1)}`); ok(isl.places.every(p => p.y < F.shore(p.x) + (p.id === 'boat' ? 1 : -1)), `island ${n}: something stands in the sea`); }
  ok(F.sun(0.5, 0.4).up > 3 * F.sun(0, 0.4).up, 'noon is not higher than morning');
  // the slider lies the way the field lies: sunrise on the right, sunset on the left
  { const page = readFileSync(new URL('./index.html', import.meta.url), 'utf8'); ok(F.sun(0, 0.4).x > 0 && F.sun(1, 0.4).x < 0 && /id="sun"[^>]*dir="rtl"/.test(page) && page.indexOf('id="b-set"') < page.indexOf('id="sun"') && page.indexOf('id="sun"') < page.indexOf('id="b-rise"'), 'the slider runs against the field'); }
  // the page
  const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8'), app = readFileSync(new URL('./app.js', import.meta.url), 'utf8'), d = html.match(/claude:search" content="([^"]+)"/)[1]; ok(d.length < 600 && d.split(/[.?!] /).length >= 2, 'search text'); ok(Number(app.match(/CHECKED = (\d+)/)[1]) <= many || process.argv[2], 'more islands are called checked than were checked'); for (const m of app.matchAll(/\$\('([a-z-]+)'\)/g)) ok(html.includes(`id="${m[1]}"`) || m[1] === 'says', `no element called ${m[1]}`); for (const f of html.matchAll(/<script src="([^"]+)"/g)) ok(!f[1].startsWith('http'), 'a script from elsewhere');
  if (bad.length) { console.log(bad.slice(0, 30).join('\n')); console.log(`${bad.length} of ${count} checks failed`); process.exit(1); } console.log(`All ${count} checks hold for ${many} islands (${new Set(R.map(r => r.sig)).size} different languages, ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}
