/* Atlas of nowhere: checks over many worlds.
   Run: node builds/atlas/test.mjs [how many worlds | words of your own]
   The checks measure the finished world again from its raw numbers. They do not
   call the functions that chose the names, roads or label places. */
import { createRequire } from 'node:module';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

const SEEDS = 'quill heron lantern salt moss ember thistle anchor marrow pewter juniper cinder oyster bramble kettle raven sorrel tallow umber willow yarrow amber beacon clover driftwood elder fathom gannet harbour indigo jackdaw kelp larch mistral nettle otter plover quartz rowan sable'.split(' ');
const CHECKS = ['same word, same world', 'rivers run downhill to sea or lake', 'rivers gather as they go', 'towns stand on land and can be reached', 'no two places share a name', 'names mean what is there', 'one holder for each piece of land', 'the chronicle keeps to its dates', 'rulers rule one at a time, while alive', 'wars are between living realms', 'no labels overlap'];

function load() {
  const require = createRequire(import.meta.url);
  for (const f of ['core', 'land', 'tongue', 'places', 'chronicle', 'history', 'world', 'when', 'labels']) require('./' + f + '.js');
  return globalThis.ATLAS;
}

function print(w) { // a fingerprint of every number and word in a world
  const h = createHash('sha256'), seen = new Set();
  const walk = (v) => {
    if (ArrayBuffer.isView(v)) { h.update(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)); return; }
    if (v && typeof v === 'object') { if (seen.has(v)) return h.update('~'); seen.add(v); for (const k of Object.keys(v)) { h.update(k + ':'); walk(v[k]); } h.update(';'); return; }
    h.update(typeof v + String(v) + ',');
  };
  walk(w); return h.digest('hex');
}

function check(A, seed) {
  const bad = CHECKS.map(() => []), count = CHECKS.map(() => 0);
  const ok = (c, test, say) => { count[c]++; if (!test && bad[c].length < 6) bad[c].push(typeof say === 'function' ? say() : say); else if (!test) bad[c].push('…'); };
  const w = A.world.make(seed), H = w.history, m = w.mesh, X = m.x, Y = m.y, B = A.land.BIOME, D = (i, j) => Math.hypot(X[i] - X[j], Y[i] - Y[j]);
  const nb = (i) => m.nbr.subarray(m.off[i], m.off[i + 1]), isLand = (i) => !w.sea[i] && w.lakeOf[i] < 0;

  /* 0 */
  ok(0, print(w) === print(A.world.make('  ' + seed.toUpperCase() + ' ')), 'second run differs');

  /* 1, 2: every named or drawn river, then every single piece of land */
  for (const v of w.rivers) {
    const c = v.cells; for (let i = 1; i < c.length; i++) { if (c[i] < 0) continue; ok(1, w.surf[c[i]] <= w.surf[c[i - 1]] || w.sea[c[i]], () => `river ${v.id} climbs at step ${i}`); ok(1, [...nb(c[i - 1])].includes(c[i]), () => `river ${v.id} jumps`); if (isLand(c[i]) && isLand(c[i - 1]) && i < c.length - 1) ok(2, w.flow[c[i]] >= w.flow[c[i - 1]] * 0.8 || w.biome[c[i]] === B.DESERT || w.biome[c[i]] === B.STEPPE || w.biome[c[i]] === B.SAVANNA || w.biome[c[i]] === B.SCRUB, () => `river ${v.id} shrinks from ${w.flow[c[i - 1]]} to ${w.flow[c[i]]} in ${A.land.BIOME_NAME ? w.biome[c[i]] : ''}`); }
    let z = v, hops = 0; while (z.end === 'river' && hops++ < 500) z = w.rivers[z.into]; const last = z.cells[z.cells.length - 1]; ok(1, z.end === 'sea' ? last >= 0 && w.sea[last] === 1 : z.end === 'lake' && last >= 0 && w.lakeOf[last] >= 0, () => `river ${v.id} ends in ${z.end}`);
    if (v.end === 'river') { const e = c[c.length - 1], into = w.rivers[v.into]; ok(2, into.cells.includes(e), () => `river ${v.id} does not touch the river it joins`); }
  }
  const good = new Uint8Array(m.n); // land whose water is known to arrive
  for (let i = 0; i < m.n; i++) if (!w.sea[i]) { let j = i, k = 0, up = false; const path = []; while (!w.sea[j] && !good[j] && k++ < 3000) { path.push(j); const q = w.recv[j]; if (q === j || q < 0) break; if (w.surf[q] > w.surf[j] && !w.sea[q]) { up = true; break; } j = q; } const fine = !up && k < 3000 && (w.sea[j] === 1 || good[j] === 1 || w.lakeOf[j] >= 0); if (fine) for (const p of path) good[p] = 1; ok(1, fine, () => `water from cell ${i} goes nowhere`); }

  /* 3 */
  const at = (t, y) => t.founded <= y && (t.end === null || t.end > y), open = (r, y) => r.year <= y && (r.end === null || r.end > y);
  for (const t of H.towns) { ok(3, isLand(t.cell), () => `${t.names[0].text} is in the water`); ok(3, t.cell >= 0 && t.x === X[t.cell] && t.y === Y[t.cell], 'town drawn off its place'); }
  for (const r of H.roads) { for (let i = 0; i < r.cells.length; i++) { ok(3, isLand(r.cells[i]), () => `road ${r.id} crosses water`); if (i) ok(3, [...nb(r.cells[i - 1])].includes(r.cells[i]), () => `road ${r.id} jumps`); } const e = [r.cells[0], r.cells[r.cells.length - 1]]; ok(3, e.includes(H.towns[r.a].cell) && e.includes(H.towns[r.b].cell), () => `road ${r.id} misses its towns`); }
  for (const r of H.lanes) for (let i = 1; i < r.cells.length - 1; i++) ok(3, w.sea[r.cells[i]] === 1, () => `sea lane ${r.id} crosses land`);
  // every town is on the road or ship network, unless it is over the water from the oldest towns; then the page must say so
  for (const y of [100, 200, 350, 500, 800, 1000]) { const T = H.towns.filter((t) => at(t, y)); if (!T.length) continue; const root = T.slice().sort((a, b) => a.founded - b.founded)[0], flood = (from, ways) => { const seen = new Set([from]), st = [from]; while (st.length) { const i = st.pop(); for (const r of ways) if (open(r, y)) { const j = r.a === i ? r.b : r.b === i ? r.a : -1; if (j >= 0 && !seen.has(j) && at(H.towns[j], y)) { seen.add(j); st.push(j); } } } return seen; }, all = flood(root.id, [...H.roads, ...H.lanes]), said = A.when.reached(w, y);
    for (const t of T) { ok(3, all.has(t.id) || w.landOf[t.cell] !== w.landOf[root.cell], () => `${t.names[0].text} cannot be reached in ${y}, on the same land`); ok(3, all.has(t.id) === said.has(t.id), () => `${t.names[0].text}: the page is wrong about whether it can be reached in ${y}`); const kin = T.filter((q) => w.landOf[q.cell] === w.landOf[t.cell]); if (kin[0] === t && kin.length > 1) { const net = flood(t.id, [...H.roads, ...H.lanes]); for (const q of kin) ok(3, net.has(q.id), () => `no way from ${t.names[0].text} to ${q.names[0].text} in ${y}`); } } }

  /* 4 */
  const used = new Map(), claim = (s, who) => { const k = s.toLowerCase(); ok(4, s.length > 0 && !used.has(k), () => `${s}: ${who} and ${used.get(k)}`); used.set(k, who); };
  for (const f of w.features) claim(f.name.text, f.kind + ' ' + f.id); for (const t of H.towns) t.names.forEach((n) => claim(n.text, 'town ' + t.id)); for (const p of w.peoples) claim(p.name.text, 'people ' + p.id); claim(w.name.text, 'the island');
  const long = new Set(); for (const R of H.realms) { ok(4, !long.has(R.long), () => `two realms called ${R.long}`); long.add(R.long); if (!R.name.borrowed) claim(R.name.text, 'realm ' + R.id); }

  /* 5: measured again, straight from the numbers */
  const land = []; for (let i = 0; i < m.n; i++) if (!w.sea[i]) land.push(i);
  const G = 20, GW = Math.ceil(m.W / G) + 2, bins = []; for (let i = 0; i < m.n; i++) { const b = (Math.floor(Y[i] / G) + 1) * GW + Math.floor(X[i] / G) + 1; (bins[b] = bins[b] || []).push(i); }
  const around = (x, y, r, test) => { for (let q = Math.floor((y - r) / G) + 1; q <= Math.floor((y + r) / G) + 1; q++) for (let p = Math.floor((x - r) / G) + 1; p <= Math.floor((x + r) / G) + 1; p++) if (p >= 0 && q >= 0 && p < GW) for (const i of bins[q * GW + p] || []) { const dx = X[i] - x, dy = Y[i] - y, d = dx * dx + dy * dy; if (d < r * r && test(i, d)) return true; } return false; };
  const within = (c, r, test) => around(X[c], Y[c], r, test);
  const bio = (c, r, ...b) => within(c, r + 0.01, (i) => b.includes(w.biome[i])), T = (c) => w.temp[c];
  const live = { wolf: [[B.TAIGA, B.WOOD, B.HEATH], -9, 13], bear: [[B.TAIGA, B.WOOD], -9, 12], deer: [[B.WOOD, B.HEATH, B.MEADOW], -2, 18], goat: [[B.TUNDRA, B.SCRUB, B.HEATH], -4, 24], eagle: [[B.TUNDRA, B.SNOW, B.HEATH, B.STEPPE], -9, 22], ox: [[B.MEADOW, B.SAVANNA], 3, 26], boar: [[B.WOOD, B.SCRUB], 3, 22], hare: [[B.MEADOW, B.STEPPE, B.HEATH], -3, 20], bee: [[B.MEADOW, B.HEATH, B.SCRUB], 5, 24], horse: [[B.STEPPE, B.SAVANNA], 0, 26], snake: [[B.DESERT, B.SAVANNA, B.JUNGLE, B.SCRUB], 12, 32], heron: [[B.MARSH], -2, 28], crane: [[B.MARSH, B.STEPPE], -2, 26], otter: [[B.MARSH, B.WOOD], 0, 16], oak: [[B.WOOD], 5, 16], pine: [[B.TAIGA], -9, 7], birch: [[B.TAIGA, B.WOOD, B.HEATH], -5, 9], willow: [[B.MARSH], 2, 18], palm: [[B.JUNGLE, B.SAVANNA, B.DESERT], 18, 34], olive: [[B.SCRUB], 12, 24], vine: [[B.SCRUB, B.MEADOW], 11, 21], reed: [[B.MARSH], 0, 30], heather: [[B.HEATH], -5, 12], barley: [[B.MEADOW], 3, 17], apple: [[B.MEADOW, B.WOOD], 6, 15], thorn: [[B.SCRUB, B.STEPPE, B.SAVANNA], 4, 30] };
  const metal = (k) => (c) => w.deposits.some((d) => d.kind === k && D(d.cell, c) < 24) || (k === 'salt' && shutLake(c)), shutLake = (c) => w.lakes.some((l) => l.closed && l.cells.some((i) => D(i, c) < 30)), smoke = (c) => w.volcano >= 0 && D(w.volcano, c) < 105;
  const upwind = (c) => { for (let q = 6; q <= 36; q += 2) { const x = X[c] - w.wind.x * q, y = Y[c] - w.wind.y * q; let b = -1, bd = 1e9; around(x, y, 14, (i, d) => { if (d < bd) { bd = d; b = i; } return false; }); if (b < 0 || w.sea[b]) return true; } return false; };
  const best = (f, by) => w.features.filter((g) => g.kind === f.kind).every((g) => by(g) <= by(f) + 1e-6);
  const word = { // what each describing word promises about a spot c; o carries the thing named
    cold: (c, o) => T(c) < 5 || (o.river && T(o.river.spring) < 1.5), warm: (c) => T(c) > 17, white: (c) => bio(c, 30, B.SNOW), snow: (c) => bio(c, 30, B.SNOW), ice: (c) => T(c) < 1 && bio(c, 30, B.SNOW), black: (c) => bio(c, 16, B.TAIGA, B.JUNGLE) || (w.volcano >= 0 && D(w.volcano, c) < 60), red: (c) => bio(c, 18, B.DESERT, B.SAVANNA), green: (c) => w.rain[c] > 950 && bio(c, 14, B.MEADOW, B.WOOD), grey: (c) => bio(c, 14, B.HEATH, B.TUNDRA),
    rain: (c) => w.rain[c] > 1500, dry: (c) => w.rain[c] < 460, sun: (c) => w.rain[c] < 560 && T(c) > 12, high: (c) => w.surf[c] > Math.max(500, w.peakM * 0.3), low: (c) => w.surf[c] < 45, fire: smoke, smoke, wind: (c) => w.shore[c] < 22 && upwind(c), mist: (c) => w.shore[c] < 26 && T(c) < 9 && w.rain[c] > 700, bitter: shutLake, gull: (c) => w.sea[c] || w.shore[c] < 14, seal: (c) => (w.sea[c] || w.shore[c] < 14) && T(c) < 10, whale: (c) => (w.sea[c] || w.shore[c] < 14) && T(c) < 13, salmon: (c, o) => T(c) < 12 && T(c) > -4 && (o.river || (w.riverOf[c] >= 0 && w.flow[c] > 4000)),
    north: (c, o) => Y[c] / m.H < (o.river ? 0.5 : 0.3), south: (c, o) => Y[c] / m.H > (o.river ? 0.5 : 0.7), west: (c, o) => X[c] / m.W < (o.river ? 0.5 : 0.27), east: (c, o) => X[c] / m.W > (o.river ? 0.5 : 0.73), great: (c, o) => o.f && best(o.f, (g) => g.size), long: (c, o) => o.river && best(o.f, (g) => w.rivers[g.river].len), swift: (c, o) => o.river && w.surf[o.river.spring] / o.river.len > 4.5, still: (c, o) => o.f && o.f.kind === 'lake' && !w.lakes[o.f.lake].closed, deep: (c, o) => o.f && o.f.kind === 'lake' && o.f.size > 45, first: (c, o) => o.t && w.peoples[o.t.people].town === o.t.id, new: (c, o) => o.t && (o.t.parent !== null || o.n.year > o.t.founded)
  };
  for (const k of ['iron', 'tin', 'copper', 'silver', 'gold', 'salt']) word[k] = metal(k); for (const k in live) word[k] = (c, o) => T(c) >= live[k][1] && T(c) <= live[k][2] && bio(c, o.river ? 18 : 13, ...live[k][0]);
  const reach = within;
  const head = { // and what the thing itself must be
    mouth: (c, o) => w.rivers.some((v) => v.end === 'sea' && v.flow > 5200 && D(v.mouth, c) < 10 && (!o.via || v.id === o.via)), ford: (c, o) => w.riverOf[c] >= 0 && w.flow[c] > 4200 && w.slope[c] < 14 && (o.via === undefined || o.via === w.riverOf[c]), meeting: (c) => w.rivers.some((v) => v.end === 'river' && v.flow > 3000 && D(v.cells[v.cells.length - 1], c) < 9), harbour: (c) => w.shore[c] < 8.5 && [...nb(c)].some((j) => w.sea[j] && sheltered(j)), strand: (c) => [...nb(c)].some((j) => w.sea[j]), lake: (c) => reach(c, 9, (i) => w.lakeOf[i] >= 0), mine: (c, o) => w.deposits.some((d) => D(d.cell, c) < 9 && (!NEED.has(o.k0) || d.kind === o.k0)), cape: (c) => w.features.some((f) => f.kind === 'cape' && D(f.cell, c) < 13), island: (c) => w.landOf[c] !== w.main && w.lands[w.landOf[c]].size < 420, pass: (c) => w.surf[c] > 260 && gap(c), hill: (c) => { let s = 0, n = 0; within(c, 32, (i, d) => { if (d > 400 && !w.sea[i]) { s += w.surf[i]; n++; } return false; }); return w.surf[c] > (n ? s / n : 0) + 12; }, well: (c) => [B.DESERT, B.STEPPE, B.SAVANNA].includes(w.biome[c]) && w.riverOf[c] < 0, wood: (c) => w.wood[c] > 0.4, field: (c) => w.soil[c] > 0.55, home: () => true, hearth: () => true, market: () => true
  };
  const NEED = new Set(['iron', 'tin', 'copper', 'silver', 'gold', 'salt']);
  function sheltered(j) { let hit = 0; for (let k = 0; k < 16; k++) { const a = k / 16 * 2 * Math.PI; for (let q = 5; q < 50; q += 4) { const x = X[j] + Math.cos(a) * q, y = Y[j] + Math.sin(a) * q; const i = A.core.nearest(m, x, y); if (!w.sea[i]) { hit++; break; } } } return hit >= 7; }
  function gap(c) { let flips = 0, last = 0, first = 0; for (let k = 0; k < 32; k++) { const a = k / 32 * 2 * Math.PI, i = A.core.nearest(m, X[c] + Math.cos(a) * 17, Y[c] + Math.sin(a) * 17), d = (w.sea[i] ? 0 : w.surf[i]) - w.surf[c], s = d > 30 ? 1 : d < -30 ? -1 : 0; if (s && s !== last) { if (last) flips++; else first = s; last = s; } } return flips + (last !== first ? 1 : 0) >= 4; }
  for (const t of H.towns) for (const n of t.names) { const k = n.keys, h = k[k.length - 1], o = { t, n, k0: k[0], via: n.river }; ok(5, head[h] && head[h](t.cell, o), () => `${n.text} "${n.gloss}" has no ${h}`);
    k.slice(0, -1).forEach((q, i) => { if (q === 'river') { const f = w.features[w.rivers[n.river].feature]; ok(5, f && f.name.keys[0] === k[0], () => `${n.text} "${n.gloss}" is not on the ${k[0]} river`); return; } if (n.river !== undefined && i === 0) { const f = w.features[w.rivers[n.river].feature]; ok(5, f.name.keys[0] === q, () => `${n.text} is not named for its river`); return; } if (h === 'mine' && NEED.has(q)) return; ok(5, word[q] && word[q](t.cell, o), () => `${n.text} "${n.gloss}" is not ${q}`); }); }
  const HEADS = { range: ['ridge', 'mountain'], peak: ['peak', 'mountain'], lake: ['lake'], river: ['river'], wood: ['wood'], desert: ['plain', 'land'], steppe: ['plain'], heath: ['heath'], marsh: ['marsh'], bay: ['bay'], gulf: ['bay'], cape: ['cape'], strait: ['gate'], island: ['island'], sea: ['sea'], pass: ['pass'] };
  for (const f of w.features) { const k = f.name.keys, c = f.kind === 'range' ? f.top : f.cell, river = f.kind === 'river' ? w.rivers[f.river] : null, spot = river ? river.cells[Math.floor(river.cells.length * 0.6)] : c; ok(5, HEADS[f.kind].includes(k[k.length - 1]), () => `${f.label} is a ${f.kind} called ${f.name.gloss}`); for (const q of k.slice(0, -1)) ok(5, q === 'far' ? false : word[q] && word[q](spot, { f, river }), () => `${f.label} "${f.name.gloss}" is not ${q}`); }

  /* 6 */
  const last = (log, y) => { let v = -1; for (const e of log) if (e[0] <= y) v = e[1]; return v; }, L = H.cellLog, hold = new Int32Array(m.n).fill(-1); let k = 0;
  for (let y = 1; y <= 1000; y++) {
    while (k < L.year.length && L.year[k] <= y) { ok(6, k === 0 || L.year[k] >= L.year[k - 1], 'land records out of order'); hold[L.cell[k]] = L.town[k]; k++; }
    if (y % 100 === 0) { const mine = new Map(); for (let i = 0; i < m.n; i++) if (hold[i] >= 0) { const t = H.towns[hold[i]]; ok(6, at(t, y), () => `dead ${t.names[0].text} still farms in ${y}`); const R = last(t.realmLog, y); if (R >= 0) { ok(6, !mine.has(i), 'two holders'); mine.set(i, R); } } const seen = A.when.lands(w, A.when.keeper(w), y); for (let i = 0; i < m.n; i++) if ((mine.has(i) ? mine.get(i) : -1) !== seen[i]) { ok(6, false, `map and record differ in ${y}`); break; } }
  }
  for (const t of H.towns) t.realmLog.forEach(([y, r], i) => { if (r < 0) return; const e = i + 1 < t.realmLog.length ? t.realmLog[i + 1][0] : t.end === null ? 1001 : t.end, R = H.realms[r]; ok(6, y >= R.founded && (R.end === null || e <= R.end), () => `${t.names[0].text} belongs to ${R.long} outside its life`); });
  for (const R of H.realms) for (let y = R.founded; y < (R.end === null ? 1001 : R.end); y += 7) { const c = last(R.capitals, y); ok(6, c >= 0 && at(H.towns[c], y) && last(H.towns[c].realmLog, y) === R.id, () => `${R.long} does not hold its capital in ${y}`); }

  /* 7 */
  const of = { town: (i) => { const t = H.towns[i]; return [t.founded, t.end === null ? 1000 : t.end, t.names[0].text]; }, person: (i) => { const p = H.persons[i]; return [p.born, p.died === null ? 1000 : p.died, p.name]; }, realm: (i) => { const R = H.realms[i]; return [R.founded, R.end === null ? 1000 : R.end, R.long]; }, war: (i) => { const q = H.wars[i]; return [q.from, q.end === null ? 1000 : q.end, q.name]; }, event: (i) => [H.events[i].year, 1000, 'event ' + i], place: () => [0, 1000, 'place'] };
  H.events.forEach((e, i) => {
    ok(7, e.id === i && e.year >= 1 && e.year <= 1000 && (i === 0 || H.events[i - 1].year <= e.year), 'events out of order');
    const text = e.parts.map((p) => (typeof p === 'string' ? p : p.s)).join(''); ok(7, text.length > 12 && /[.?!”]$/.test(text) && !/\bundefined\b|\bnull\b|\bNaN\b|\[object|  | ,| \.|\.\.|,,|\ba [AEIO]\w/.test(text), () => `${e.year}: ${text}`);
    ok(7, e.causes.every((c) => c < i && H.events[c].year <= e.year), () => `${e.year}: caused by something later`);
    for (const r of [...e.refs, ...e.parts.filter((p) => typeof p !== 'string')]) { const q = of[r.k](r.id); ok(7, !!q, 'reference to nothing'); if (r.k === 'place') { ok(7, !!w.features[r.id], 'no such place'); continue; } ok(7, q[0] <= e.year, () => `${e.year} (${e.kind}): ${q[2]} does not exist until ${q[0]}: ${text}`); if (!r.m) ok(7, q[1] >= e.year, () => `${e.year} (${e.kind}): ${q[2]} acts after its end in ${q[1]}: ${text}`); if (r.s && r.k === 'town') { const n = H.towns[r.id].names.filter((z) => z.year <= e.year).map((z) => z.text); ok(7, n.includes(r.s), () => `${e.year}: ${r.s} is not a name of that town yet`); } if (r.s && r.k === 'person') ok(7, r.s.includes(H.persons[r.id].name), 'wrong name for a person'); }
  });

  /* 8 */
  for (const R of H.realms) { const q = R.rulers; ok(8, q.length > 0 && q[0].from === R.founded, () => `${R.long} begins without a ruler`); q.forEach((z, i) => { const p = H.persons[z.p], to = z.to === null || z.to === undefined ? 1000 : z.to; ok(8, p.born <= z.from && (p.died === null || p.died >= to), () => `${p.name} rules ${R.long} from ${z.from} to ${to} but lived ${p.born} to ${p.died}`); if (i) ok(8, z.from >= (q[i - 1].to === null ? 1e9 : q[i - 1].to), () => `two rulers at once in ${R.long}`); if (R.end !== null) ok(8, to <= R.end, () => `${p.name} rules ${R.long} after its fall`); }); }

  /* 9 */
  for (const q of H.wars) { const a = H.realms[q.a], b = H.realms[q.b], e = q.end === null ? 1000 : q.end; ok(9, q.a !== q.b && a.founded <= q.from && b.founded <= q.from && (a.end === null || a.end >= e) && (b.end === null || b.end >= e), () => `${q.name} outlives a side`); ok(9, q.took.every((t) => H.towns[t].founded <= e), 'took a town that was not there'); ok(9, e >= q.from && q.dead >= 0, 'war ends before it begins'); }

  /* 10: at the zoom each screen opens at, in three years */
  const keep = A.when.keeper(w), x0 = Math.min(...land.map((i) => X[i])), x1 = Math.max(...land.map((i) => X[i])), y0 = Math.min(...land.map((i) => Y[i])), y1 = Math.max(...land.map((i) => Y[i]));
  for (const [W0, H0] of [[1020, 825], [720, 410], [390, 350]]) { const s = Math.min((W0 - 60) / (x1 - x0 + 28), (H0 - 60) / (y1 - y0 + 36)), step = Math.round(2 * Math.log2(s)); for (const y of [300, 700, 1000]) { const P = A.labels.layout(w, step, { year: y, realms: A.when.lands(w, keep, y) }); ok(10, P.labels.length > 6, () => `only ${P.labels.length} labels at step ${step}`); const all = P.labels.flatMap((l, i) => l.boxes.map((b) => [b, i, l.text])).concat(P.icons.map((q) => [q.b, 'i' + q.town, 'the picture of town ' + q.town])); for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const [a, p, s1] = all[i], [b, q, s2] = all[j]; if (p !== q) ok(10, !(a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]), () => `${s1} and ${s2} touch in ${y}, step ${step}`); } } }

  const main = H.events.filter((e) => e.main).length; return { seed, name: w.name.text, bad, count, facts: { towns: H.towns.length, realms: H.realms.length, wars: H.wars.length, lines: main } };
}

if (isMainThread) {
  const own = process.argv.slice(2).filter((a) => !/^\d+$/.test(a)), n = own.length || Math.max(1, +process.argv[2] || 30), seeds = own.length ? own : SEEDS.slice(0, n); for (let i = seeds.length; i < n; i++) seeds.push('word ' + i); const t0 = Date.now(), out = [], file = fileURLToPath(import.meta.url), lanes = Math.max(1, Math.min(6, (os.availableParallelism ? os.availableParallelism() : 4)));
  let next = 0; await Promise.all(Array.from({ length: lanes }, () => new Promise((done, fail) => { const k = new Worker(file, { workerData: 1 }); const give = () => { if (next < seeds.length) k.postMessage(seeds[next++]); else { k.postMessage(null); done(); } }; k.on('message', (r) => { out.push(r); const b = r.bad.reduce((n, l) => n + l.length, 0); if (process.stderr.isTTY || b) process.stderr.write(`${out.length} of ${seeds.length}: ${r.seed}${b ? ', ' + r.bad.flat().slice(0, 3).join(' / ') : ''}\n`); give(); }); k.on('error', fail); give(); })));
  let failed = 0; CHECKS.forEach((c, i) => { const f = out.filter((r) => r.bad[i].length), tries = out.reduce((s, r) => s + r.count[i], 0); if (f.length) failed++; console.log(`${f.length ? 'FAIL' : 'ok  '} ${c} (${out.length - f.length} of ${out.length} worlds, ${tries.toLocaleString('en')} checks)`); for (const r of f.slice(0, 4)) for (const s of r.bad[i].slice(0, 3)) if (s !== '…') console.log(`       ${r.seed}: ${s}`); });
  const q = (k) => { const v = out.map((r) => r.facts[k]).sort((a, b) => a - b); return `${v[0]} to ${v[v.length - 1]} ${k}`; }; console.log(`\n${out.length} worlds with ${['towns', 'realms', 'wars', 'lines'].map(q).join(', ')} of chronicle. ${((Date.now() - t0) / 1000).toFixed(0)} s.`); if (new Set(out.map((r) => r.name)).size !== out.length) console.log('note: two islands share a name'); process.exitCode = failed ? 1 : 0; if (!failed) console.log('All checks passed.');
} else { const A = load(); parentPort.on('message', (s) => { if (s === null) process.exit(0); try { parentPort.postMessage(check(A, s)); } catch (e) { parentPort.postMessage({ seed: s, name: '?', bad: CHECKS.map((c, i) => (i ? [] : [e.stack])), count: CHECKS.map(() => 0), facts: { towns: 0, realms: 0, wars: 0, lines: 0 } }); } }); }
