/* Atlas of nowhere: a thousand years.
   One pass per year. Weather makes harvests, harvests make people, people make
   towns, towns make realms, and realms make trouble. Every event keeps the ids
   of the events that caused it, so the page can answer "why?". */
(function (root) {
  const factory = function history(A) {
    'use strict';
    const { clamp, lerp, smooth, dist, rng, noise2, Heap, nearest } = A.core;
    const { BIOME: B } = A.land;
    const { walk, facts, coin, gloss, full } = A.places;
    const YEARS = 1000;

    /* ---- where towns could stand ---- */
    function siteKinds(w, c) {
      const m = w.mesh, x = m.x[c], y = m.y[c], K = {}, D = (i) => dist(m.x[i], m.y[i], x, y);
      for (const v of w.rivers) {
        if (v.hidden) continue;
        if (v.end === 'sea' && v.flow > 5200 && D(v.mouth) < 10) if (!K.mouth || w.rivers[K.mouth.river].flow < v.flow) K.mouth = { river: v.id };
        if (v.end === 'river' && v.flow > 3000 && v.len > 40 && D(v.cells[v.cells.length - 1]) < 9) K.meeting = { river: v.into, other: v.id };
      }
      const rv = w.riverOf[c];
      if (rv >= 0 && w.flow[c] > 4200 && w.slope[c] < 14) K.ford = { river: rv };
      if (w.shore[c] < 8.5) {
        let best = 0; for (let e = m.off[c]; e < m.off[c + 1]; e++) { const j = m.nbr[e]; if (w.sea[j]) best = Math.max(best, w.lee[j]); }
        if (best >= 0.5) K.harbour = {}; else if (best > 0) K.strand = {};
      }
      for (const l of w.lakes) if (l.cells.length > 8 && l.cells.some((i) => D(i) < 9)) K.lake = { lake: l.id };
      for (const d of w.deposits) if (D(d.cell) < 9) K.mine = { deposit: d.id };
      for (const f of w.features) { if (f.kind === 'cape' && D(f.cell) < 13) K.cape = { feature: f.id }; }
      if (w.lands[w.landOf[c]].size < 420 && w.landOf[c] !== w.main) K.island = {};
      if (w.surf[c] > 260 && saddle(w, c)) K.pass = {};
      let s = 0, q = 0; for (let k = 0; k < 12; k++) { const i = nearest(m, x + A.core.cos(k * 0.5236) * 26, y + A.core.sin(k * 0.5236) * 26); if (!w.sea[i]) { s += w.surf[i]; q++; } }
      if (w.surf[c] - s / 12 > 42 && (!q || w.surf[c] - s / q > 22)) K.hill = {}; // above the sea and above the land behind it
      const b = w.biome[c];
      if ((b === B.DESERT || b === B.STEPPE || b === B.SAVANNA) && rv < 0 && !K.lake && !K.mouth) K.well = {};
      if (w.wood[c] > 0.4) K.wood = {};
      if (w.soil[c] > 0.55) K.field = {};
      return K;
    }
    function saddle(w, c) {
      const m = w.mesh; let last = 0, flips = 0, first = 0;
      for (let k = 0; k < 16; k++) { const a = k * 0.3927, i = nearest(m, m.x[c] + A.core.cos(a) * 17, m.y[c] + A.core.sin(a) * 17), d = (w.sea[i] ? 0 : w.surf[i]) - w.surf[c], s = d > 45 ? 1 : d < -45 ? -1 : 0; if (s && s !== last) { if (last) flips++; else first = s; last = s; } }
      if (last && first && last !== first) flips++;
      return flips >= 4;
    }
    function siteScores(w) {
      const m = w.mesh, n = m.n, near = Float32Array.from(w.soil), s = new Float32Array(n);
      for (let q = 0; q < 9; q++) A.land.blur(m, near);
      for (let i = 0; i < n; i++) {
        if (w.sea[i] || w.lakeOf[i] >= 0 || w.biome[i] === B.SNOW || w.biome[i] === B.MARSH || w.slope[i] > 60) { s[i] = -1; continue; }
        let v = near[i] * 2.1;
        if (w.riverOf[i] >= 0) v += 0.3 + Math.min(0.7, w.flow[i] / 50000);
        if (w.shore[i] < 8.5) { let b = 0; for (let e = m.off[i]; e < m.off[i + 1]; e++) { const j = m.nbr[e]; if (w.sea[j]) b = Math.max(b, w.lee[j]); } v += 0.25 + b * 0.7; }
        s[i] = v;
      }
      for (const v of w.rivers) { if (v.hidden) continue; if (v.end === 'sea' && v.flow > 5200) s[v.mouth] += 0.75 + Math.min(0.6, v.flow / 60000); if (v.end === 'river' && v.flow > 3000 && v.len > 40 && w.lakeOf[v.cells[v.cells.length - 1]] < 0) s[v.cells[v.cells.length - 1]] += 0.55; }
      for (const l of w.lakes) if (l.outlet >= 0 && !l.closed) { const j = w.recv[l.outlet]; if (j >= 0 && !w.sea[j] && w.lakeOf[j] < 0) s[j] += 0.5; }
      const ok = []; for (let i = 0; i < n; i++) if (s[i] > 0.4) ok.push(i);
      ok.sort((a, b) => s[b] - s[a] || a - b);
      const out = [];
      for (const i of ok) { if (out.length > 420) break; let far = true; for (const o of out) { const dx = m.x[o.c] - m.x[i], dy = m.y[o.c] - m.y[i]; if (dx * dx + dy * dy < 200) { far = false; break; } } if (far) out.push({ c: i, s: s[i] }); }
      // mines and passes are worth a town for what they are, not for their soil
      for (const d of w.deposits) out.push({ c: d.cell, s: 0.5, mine: d.id });
      return out;
    }

    function* run(w, seed) {
      const r = rng(seed + '/history'), m = w.mesh, n = m.n, X = m.x, Y = m.y;
      const nW = noise2(seed + '/weather'), nC = noise2(seed + '/climate');
      const reg = w.register;
      const H = { years: YEARS, towns: [], realms: [], persons: [], wars: [], roads: [], lanes: [], events: [], creeds: [], plagues: [], logCell: [], logYear: [], logTown: [], volcano: [] };
      const { towns, realms, persons, wars, roads, lanes, events } = H;
      w.history = H;
      const teller = A.chronicle.teller(w, seed);
      let year = 0;

      /* ---- small helpers ---- */
      const live = () => towns.filter((t) => t.end === null);
      const alive = (R) => R.end === null;
      const P = (id) => persons[id];
      const townName = (t) => t.names[t.names.length - 1];
      const recent = (e, span) => (e !== undefined && e !== null && e >= 0 && year - events[e].year <= span ? [e] : []);
      function ev(kind, weight, c, causes) {
        const id = events.length, e = { id, year, kind, w: weight, causes: [...new Set((causes || []).filter((q) => q !== undefined && q !== null && q >= 0))], x: 0, y: 0 };
        c.year = year; c.id = id;
        const at = c.at || c.town || (c.realm && towns[c.realm.capital]) || (c.war && towns[realms[c.war.b].capital]);
        if (at) { e.x = at.x; e.y = at.y; }
        // what was so at the time; the words are chosen later, once we know what mattered
        const t = c.town; if (t) { c.pop = Math.round(t.pop); c.rank = 1; for (const o of towns) if (o.end === null && o.pop > t.pop) c.rank++; c.walls = t.walls; c.creedId = t.creed; c.floods = t.floods || 0; c.sackEv = t.last.sack; c.age = year - t.founded; }
        if (c.realm) { c.capId = c.realm.capital; c.size = c.realm.towns.length; }
        e.ctx = c; events.push(e); return id;
      }

      /* ---- people ---- */
      function lifespan(age) { // years left, from a plain hazard table
        let a = age; for (let g = 0; g < 100; g++) { const h = a < 5 ? 0.02 : a < 45 ? 0.007 : a < 60 ? 0.022 : a < 72 ? 0.055 : a < 84 ? 0.13 : 0.3; if (r.chance(h)) break; a++; } return a - age;
      }
      function person(o) {
        const sex = o.sex || (r.chance(0.5) ? 'f' : 'm'), age = o.age === undefined ? r.irange(24, 46) : o.age, born = o.born === undefined ? year - age : o.born;
        const left = o.born === undefined ? lifespan(age) : lifespan(year - born);
        const p = { id: persons.length, kind: 'person', isPerson: 1, name: o.name || w.peoples[o.people].tongue.given(sex), sex, born, died: year + Math.max(o.least === undefined ? 1 : o.least, left), how: null, people: o.people, home: o.home, role: o.role, house: o.house, epithet: '', traits: o.traits || [], parent: o.parent, num: 0 };
        persons.push(p); return p;
      }
      const TRAITS = ['warlike', 'warlike', 'cautious', 'builder', 'miserly', 'generous', 'pious', 'learned', 'idle', 'cruel', 'charming', 'stubborn', 'sickly', 'proud'];
      const has = (p, t) => p && p.traits.includes(t);
      const age = (p) => year - p.born;

      /* ---- the ground each town works ---- */
      const cellTown = new Int16Array(n).fill(-1), cellCost = new Float32Array(n).fill(1e9), heap = new Heap(n);
      const seen = new Float32Array(n), stamp = new Int32Array(n); let tick = 0;
      const foot = new Float64Array(m.nbr.length); // what each step on foot costs; the ground does not change
      for (let i = 0; i < n; i++) for (let e = m.off[i]; e < m.off[i + 1]; e++) foot[e] = w.sea[i] ? -1 : walk(w, i, e);
      const walks = new Map(); // how far each site is on foot from a town, worked out once
      function spread(t, rad, later) {
        tick++; heap.n = 0; heap.push(0, t.cell); seen[t.cell] = 0; stamp[t.cell] = tick; t.reach = rad;
        while (heap.n) {
          const i = heap.pop(), c0 = heap.key; if (c0 > seen[i] + 1e-3) continue;
          if (cellTown[i] !== t.id) { cellTown[i] = t.id; H.logCell.push(i); H.logYear.push(year); H.logTown.push(t.id); }
          cellCost[i] = c0;
          for (let e = m.off[i]; e < m.off[i + 1]; e++) {
            const j = m.nbr[e], c = foot[e]; if (c < 0) continue; const q = c0 + c; if (q > rad) continue;
            if (stamp[j] === tick && q >= seen[j]) continue;
            if (cellTown[j] !== t.id && cellTown[j] >= 0 && q > cellCost[j] - 2) continue;
            stamp[j] = tick; seen[j] = q; heap.push(q, j);
          }
        }
        if (!later) recount();
      }
      function recount() {
        for (const t of towns) { t.field = 0; t.size = 0; t.trees = 0; }
        for (let i = 0; i < n; i++) { const k = cellTown[i]; if (k >= 0) { const t = towns[k]; t.field += w.soil[i]; t.size++; t.trees += w.wood[i]; } }
      }
      function release(t) {
        for (let i = 0; i < n; i++) if (cellTown[i] === t.id) { cellTown[i] = -1; cellCost[i] = 1e9; H.logCell.push(i); H.logYear.push(year); H.logTown.push(-1); }
        for (const l of t.links) { const o = towns[l.to]; if (o.end === null) spread(o, o.reach, true); }
        recount();
      }

      /* ---- roads: the cheapest way over the ground, and old roads are cheaper still ---- */
      const onRoad = new Uint8Array(n), prev = new Int32Array(n), ahead = new Float64Array(n);
      function path(a, b, sea) {
        tick++; heap.n = 0; const gx = X[b], gy = Y[b], pull = sea ? 0.98 : 0.42; ahead[a] = dist(X[a], Y[a], gx, gy) * pull;
        seen[a] = 0; stamp[a] = tick; prev[a] = -1; heap.push(ahead[a], a);
        while (heap.n) {
          const i = heap.pop(), k = heap.key; if (i === b) break; if (sea && k > 640) return null; if (k > seen[i] + ahead[i] + 1e-2) continue; // no captain sails further than that
          for (let e = m.off[i]; e < m.off[i + 1]; e++) {
            const j = m.nbr[e]; let c;
            if (sea) { if (!w.sea[j] && j !== b) continue; if (m.edge[j]) continue; c = m.len[e] * (w.shore[j] < 9 && j !== b ? 2.1 : w.shore[j] < 18 ? 1.25 : 1); } else { c = foot[e]; if (c < 0) continue; if (onRoad[j] && onRoad[i]) c *= 0.45; }
            const q = seen[i] + c; if (stamp[j] !== tick) { stamp[j] = tick; ahead[j] = dist(X[j], Y[j], gx, gy) * pull; } else if (q >= seen[j] - 1e-6) continue;
            seen[j] = q; prev[j] = i; heap.push(q + ahead[j], j);
          }
        }
        if (stamp[b] !== tick) return null;
        const cells = []; let i = b; while (i >= 0) { cells.push(i); i = prev[i]; if (cells.length > n) return null; } cells.reverse();
        return { cells, cost: seen[b] };
      }
      function straight(cells) { let c = 0; for (let k = 1; k < cells.length; k++) for (let e = m.off[cells[k - 1]]; e < m.off[cells[k - 1] + 1]; e++) if (m.nbr[e] === cells[k]) c += Math.max(0, foot[e]); return c; }
      const passes = [];
      function road(a, b, causes) {
        if (a.links.some((l) => l.to === b.id && l.kind === 'road')) return null;
        const p = path(a.cell, b.cell, false); if (!p) return null;
        const R = { id: roads.length, a: a.id, b: b.id, cells: p.cells, year, end: null, cost: straight(p.cells), pass: -1, cross: -1 };
        // the high point of a road over a range is a pass, and gets a name
        let top = p.cells[0]; for (const i of p.cells) if (w.surf[i] > w.surf[top]) top = i;
        if (w.surf[top] > 330 && w.surf[top] - Math.max(w.surf[a.cell], w.surf[b.cell]) > 170 && saddle(w, top)) {
          let f = passes.find((q) => dist(X[q.cell], Y[q.cell], X[top], Y[top]) < 28);
          if (!f && passes.length < 14) {
            const pe = w.peopleOf[top], nm = coin(w, r, reg, w.peoples[pe].tongue, cleanPass(facts(w, top, 'pass')), ['pass'], { goat: 3, wind: 2, wolf: 2, white: 2, high: 2, eagle: 2, bee: 0, barley: 0 }, { max: 10 });
            if (nm) { f = { id: w.features.length, kind: 'pass', cells: [top], cell: top, size: 1, people: pe, name: nm, label: full('pass', nm.text), x: X[top], y: Y[top], since: year, rank: 0, high: Math.round(w.surf[top] / 10) * 10 }; w.features.push(f); passes.push(f); }
          }
          if (f) R.pass = f.id;
        }
        let bf = 5000; for (let k = 1; k < p.cells.length; k++) { const i = p.cells[k], v = w.riverOf[i]; if (v >= 0 && w.riverOf[p.cells[k - 1]] !== v && w.flow[i] > bf && w.rivers[v].feature !== undefined) { bf = w.flow[i]; R.cross = w.rivers[v].feature; R.crossCell = i; } }
        for (const i of p.cells) onRoad[i] = 1;
        roads.push(R); a.links.push({ to: b.id, kind: 'road', id: R.id, cost: R.cost }); b.links.push({ to: a.id, kind: 'road', id: R.id, cost: R.cost });
        return R;
      }
      const cleanPass = (S) => { for (const k of ['iron', 'tin', 'copper', 'silver', 'gold', 'salt', 'barley', 'gull', 'low', 'warm']) S.delete(k); return S; };
      const crossings = new Map();
      function lane(a, b) {
        if (a.links.some((l) => l.to === b.id)) return null;
        const key = a.cell * n + b.cell; let p = crossings.get(key); if (p === undefined) crossings.set(key, p = path(a.cell, b.cell, true)); // the sea does not change either
        if (!p || p.cost > 620) return null;
        const L = { id: lanes.length, a: a.id, b: b.id, cells: p.cells, year, end: null, cost: p.cost };
        lanes.push(L); a.links.push({ to: b.id, kind: 'lane', id: L.id, cost: p.cost * 0.4 }); b.links.push({ to: a.id, kind: 'lane', id: L.id, cost: p.cost * 0.4 });
        return L;
      }
      const netDist = (a, b, max) => { // over roads and lanes
        const d = new Map([[a.id, 0]]), q = [[0, a.id]];
        while (q.length) { q.sort((x, y) => y[0] - x[0]); const [c, i] = q.pop(); if (i === b.id) return c; if (c > d.get(i)) continue; for (const l of towns[i].links) { if (towns[l.to].end !== null) continue; const k = c + l.cost; if (k < max && (!d.has(l.to) || k < d.get(l.to))) { d.set(l.to, k); q.push([k, l.to]); } } }
        return 1e9;
      };

      /* ---- towns ---- */
      const sites = siteScores(w);
      function nameTown(c, people, extra) {
        const L = w.peoples[people].tongue, K = siteKinds(w, c), T = facts(w, c, 'town'), wt = { mouth: 5, meeting: 3, harbour: 3, ford: 3, lake: 2.6, pass: 4, mine: 4, well: 3, hill: 1.6, cape: 2, island: 2, wood: 1, field: 1.2, strand: 1 };
        for (const k of ['smoke', 'fire']) T.delete(k); const D = w.deposits.find((d) => dist(X[d.cell], Y[d.cell], X[c], Y[c]) < 9); if (D && !K.mine) K.mine = { deposit: D.id };
        if (K.mine) for (const k of ['iron', 'tin', 'copper', 'silver', 'gold', 'salt']) if (k !== w.deposits[K.mine.deposit].kind) T.delete(k); // a mine is named for what comes out of it
        const worn = (k) => w.wordUse[k + '/' + L.id] || 0, heads = []; for (const k in K) for (let q = 0; q < Math.max(1, Math.round(wt[k] * 4 / (1 + worn(k) * 0.55))); q++) heads.push(k); for (const k of ['home', 'hearth', 'market']) for (let q = 0; q < Math.round((heads.length ? 1.6 : 4) / (1 + worn(k) * 0.4)) + (heads.length ? 0 : 1); q++) heads.push(k);
        const via = K.mouth || K.ford, fixed = [], from = {};
        if (via && w.rivers[via.river].feature !== undefined) { const rk = w.features[w.rivers[via.river].feature].name.keys, h = K.mouth ? 'mouth' : 'ford'; if (rk.length === 2 && r.chance(0.72)) { fixed.push([rk[0], 'river', h], [rk[0], h]); from.river = via.river; } }
        if (K.mine && D && r.chance(0.8)) fixed.unshift([D.kind, 'mine']);
        const taste = { gull: 0.6, low: 0.5, north: 0.7, south: 0.7, east: 0.7, west: 0.7, gold: 2, silver: 2, iron: 2, tin: 2, copper: 2, salt: 2, white: 1.6, wind: 1.4 };
        if (extra) for (const k of extra) { T.add(k); taste[k] = 5; }
        const nm = coin(w, r, reg, L, T, heads, taste, { max: 9, fixed }) || coin(w, r, reg, L, T, ['home', ...heads], null, { max: 13 }) || coin(w, r, reg, L, T, ['home', ...heads], null, { max: 15, plain: true, loose: true });
        if (!nm) return null;
        const head = nm.keys[nm.keys.length - 1]; w.wordUse[head + '/' + L.id] = worn(head) + 1; nm.site = K[head] ? { [head]: K[head] } : {}; if (from.river !== undefined && head !== 'mine' && fixed.some((f) => f.join() === nm.keys.join())) nm.river = from.river;
        nm.year = year; nm.kinds = Object.keys(K); return nm;
      }
      function found(c, people, parent, o) {
        o = o || {}; const nm = nameTown(c, people, o.extra); if (!nm) return null;
        const K = siteKinds(w, c), t = {
          id: towns.length, kind: 'town', isTown: 1, cell: c, x: X[c], y: Y[c], names: [nm], people, founded: year, by: null, parent: parent ? parent.id : null, end: null, endWhy: null,
          pop: o.pop || 260, peak: 0, wealth: 4, hist: [], realm: -1, realmLog: [], sites: K, links: [], works: [], walls: 0, stock: 0.8, reach: 0, field: 0, size: 0, trees: 0, creed: -1, land: w.landOf[c], wet: 0, mine: null,
          coast: w.shore[c] < 8.5, harbour: !!(K.harbour || (K.mouth && w.shore[c] < 10)), island: false, last: {}, windward: false
        };
        const u = nearest(m, t.x - w.wind.x * 14, t.y - w.wind.y * 14); t.windward = !!w.sea[u] && t.coast;
        let bf = 0; for (let e = m.off[c]; e < m.off[c + 1]; e++) { const j = m.nbr[e]; if (w.riverOf[j] >= 0 && w.flow[j] > bf) { bf = w.flow[j]; t.riverId = w.riverOf[j]; t.waterCell = j; } } if (w.riverOf[c] >= 0 && w.flow[c] >= bf) { bf = w.flow[c]; t.riverId = w.riverOf[c]; t.waterCell = c; } t.water = bf;
        if (bf < 3000) t.riverId = undefined;
        for (const d of w.deposits) if (dist(X[d.cell], Y[d.cell], t.x, t.y) < 20 && d.town === undefined) { d.town = t.id; t.deposit = d.id; t.known = o.mine === d.id; if (t.known) t.mine = { kind: d.kind, left: r.irange(90, 420), from: year }; }
        towns.push(t); w.lands[t.land].settled = true;
        spread(t, 40);
        return t;
      }
      const RADII = [[25, 62], [70, 88], [140, 112], [260, 135]];
      function carry(t) { // people the place can feed: fields, fish, and what trade brings in
        const fish = t.coast ? 900 + (t.harbour ? 700 : 0) : (t.sites.lake ? 420 : t.water > 9000 ? 300 : 0);
        const dug = t.mine && t.mine.left > 0 ? 1500 : 0;
        return (t.field * 62 + fish + dug + 120) * (1 + t.wealth / 70);
      }
      function connect(t, parent) { // every new town gets a road if there is anywhere to walk to
        const near = live().filter((o) => o !== t && o.land === t.land).sort((a, b) => dist(a.x, a.y, t.x, t.y) - dist(b.x, b.y, t.x, t.y)); let done = null;
        if (parent && parent.land === t.land) done = road(parent, t); else if (near.length) done = road(near[0], t);
        for (const o of near.slice(0, 4)) if (!t.links.some((l) => l.to === o.id)) { const d = dist(o.x, o.y, t.x, t.y); if (d < 125 && netDist(t, o, 400) > d * 2.1) road(o, t); }
        if (!done) { t.island = true; if (parent) lane(parent, t); }
        return done;
      }

      /* ---- realms ---- */
      const HUES = 9, TWIN = [6, 3, 8, 1, 6, 7, 0, 5, 2]; // the colour most easily mistaken for each
      function realmTowns(R) { return R.towns.map((i) => towns[i]); }
      function setRealm(t, id) {
        if (t.realm === id) return; if (t.realm >= 0) { const o = realms[t.realm]; o.towns = o.towns.filter((q) => q !== t.id); }
        t.realm = id; t.realmLog.push([year, id]); if (id >= 0) realms[id].towns.push(t.id);
      }
      function realmName(t, type) {
        const L = w.peoples[t.people].tongue, T = facts(w, t.cell, 'land'); for (const k of ['low', 'gull', 'barley', 'bee', 'hare', 'smoke', 'mist']) T.delete(k);
        return coin(w, r, reg, L, T, type === 'horde' ? ['folk'] : ['land', 'land', 'folk'], { wolf: 3, bear: 3, eagle: 3, horse: 4, oak: 2, white: 2, sun: 2, north: 3, south: 3, east: 3, west: 3, boar: 2, whale: 2 }, { max: 9 });
      }
      function hue(t) { // a colour none of the neighbours has
        const c = new Array(HUES).fill(0); for (const R of realms) { if (R.end !== null && year - R.end > 60) continue; const o = towns[R.capital], d = dist(o.x, o.y, t.x, t.y); const v = R.end === null ? 6 + 500 / (60 + d) : 1; c[R.hue] += v; c[TWIN[R.hue]] += v * 0.55 * Math.min(1, 160 / (60 + d)); }
        let b = 0; const off = r.int(HUES); for (let k = 0; k < HUES; k++) { const q = (k + off) % HUES; if (c[q] < c[b] || k === 0) b = q; } return b;
      }
      function newRealm(t, type, ruler, how, causes, more, why) {
        const was = t.realm >= 0 ? realms[t.realm] : null;
        const nm = type === 'league' ? { text: townName(t).text, keys: townName(t).keys, gloss: townName(t).gloss, tongue: t.people, borrowed: true } : realmName(t, type); const N = nm || { text: townName(t).text, keys: townName(t).keys, gloss: townName(t).gloss, tongue: t.people, borrowed: true };
        const R = { id: realms.length, kind: 'realm', isRealm: 1, name: N, type, people: t.people, founded: year, end: null, endWhy: null, capital: t.id, capitals: [[year, t.id]], towns: [], rulers: [], hue: hue(t), stable: 0.72, truce: {}, claims: {}, tired: 0, creed: t.creed, peak: 1, last: {}, seen: {} };
        R.long = { kingdom: `Kingdom of ${N.text}`, league: `League of ${N.text}`, horde: `Riders of ${N.text}`, abbey: `Abbacy of ${N.text}`, duchy: `Duchy of ${N.text}` }[type];
        const again = realms.filter((q) => q.type === type && q.name.text === N.text).length; if (again) { R.again = again + 1; R.long = ['', 'Second ', 'Third ', 'Fourth ', 'Fifth ', 'Sixth ', 'Seventh ', 'Last '][Math.min(7, again)] + R.long; }
        realms.push(R); setRealm(t, R.id); if (more) for (const o of more) setRealm(o, R.id);
        R.rise = ev('rise', 3, { town: t, realm: R, by: ruler, how, more, was, why, at: t, why2: was && how === 'revolt' ? unrestWhy(t, was) : `${townName(t).text} had about ${souls(t.pop)} people. ${t.links.length ? 'None of the free towns on its roads was larger.' : ''}` }, causes); crown(R, ruler, true); R.last.rise = R.rise; return R;
      }
      function crown(R, p, silent, how, causes) {
        const prevR = R.rulers.length ? P(R.rulers[R.rulers.length - 1].p) : null;
        p.role = 'ruler'; p.realm = R.id; if (!p.traits.length) { p.traits.push(r.pick(TRAITS)); if (r.chance(0.45)) { const q = r.pick(TRAITS); if (!p.traits.includes(q)) p.traits.push(q); } }
        if (has(p, 'sickly')) p.died = Math.min(p.died, year + r.irange(2, 14));
        let k = 1; for (const z of R.rulers) if (P(z.p).name === p.name) k++; p.num = k;
        R.rulers.push({ p: p.id, from: year, to: null }); R.ruler = p.id;
        p.kids = p.kids || (R.type === 'league' || R.type === 'abbey' ? [] : brood(p));
        if (!silent) ev(how === 'child' ? 'child' : how === 'seize' ? 'seize' : how === 'elect' ? 'elect' : how === 'cousin' ? 'cousin' : 'crown', how === 'seize' ? 2 : how === 'child' ? 1 : 0, { realm: R, by: p, after: prevR, at: towns[R.capital] }, causes);
      }
      function brood(p) { const k = [], cnt = r.weighted([0, 1, 2, 3, 4, 5], (q) => [1.1, 2.2, 3, 2.6, 1.6, 0.8][q]); for (let i = 0; i < cnt; i++) { const b = p.born + r.irange(19, p.sex === 'f' ? 41 : 52), l = r.chance(0.2) ? r.irange(0, 8) : 0; k.push({ sex: r.chance(0.5) ? 'f' : 'm', born: b, dies: b + (l || 12 + r.irange(0, 62)), wed: -1, id: -1 }); } return k.sort((a, b) => a.born - b.born); }
      function embody(R, p, k) { if (k.id >= 0) return P(k.id); const q = person({ sex: k.sex, born: k.born, people: p.people, home: R.capital, role: 'heir', house: p.house, parent: p.id }); q.died = Math.max(k.dies, year + 1); k.id = q.id; return q; }

      const realmPop = (R) => { let s = 0; for (const t of realmTowns(R)) s += t.pop; return s; };
      const strength = (R) => { let s = 0; for (const t of realmTowns(R)) s += t.pop / 1000 * (0.55 + 0.45 * Math.min(1.4, t.wealth / 40)); const p = P(R.ruler); return s * (0.55 + 0.45 * R.stable) * (has(p, 'warlike') ? 1.2 : has(p, 'idle') ? 0.85 : 1) * (R.type === 'horde' ? 1.22 : R.type === 'abbey' ? 0.85 : 1) * (1 - 0.5 * R.tired); };
      const guard = (t) => (1 + t.walls * 0.45) * (t.sites.hill ? 1.2 : 1) * (t.sites.island || t.island ? 1.4 : 1) * (t.sites.pass ? 1.25 : 1);

      function fall(R, why, causes, c) {
        if (R.end !== null) return; R.end = year; R.endWhy = why; const last = R.rulers[R.rulers.length - 1]; if (last) last.to = year;
        for (const t of realmTowns(R)) setRealm(t, -1);
        for (const W of wars) if (W.end === null && (W.a === R.id || W.b === R.id)) { W.end = year; W.why = 'fall'; W.winner = W.a === R.id ? W.b : W.a; }
        const e = ev('fall', 3, Object.assign({ realm: R, why, at: towns[R.capital], by: last ? P(last.p) : null }, c || {}), causes); R.last.fall = e; name4(R); return e;
      }
      // a by-name is earned: it is read off what happened in the reign
      function name4(R) { const z = R.rulers[R.rulers.length - 1]; if (z) epithet(R, z); }
      function epithet(R, z) {
        const p = P(z.p); if (p.epithet) return; const len = (z.to === null ? year : z.to) - z.from, c = z.deeds || {}; const o = [];
        if ((c.won || 0) >= 2) o.push('the Hammer', 'the Conqueror', 'Wide-Hand'); else if ((c.lost || 0) >= 2) o.push('the Unready', 'the Loser', 'Short-Hand');
        if ((c.built || 0) >= 2) o.push('the Builder', 'the Mason'); if (c.famine) o.push('the Lean', 'Empty-Barn'); if (c.plague) o.push('the Unlucky', 'the Mourner');
        if (len >= 38) o.push('the Old', 'the Long-Lived'); else if (len <= 2 && z.to !== null) o.push('the Brief', 'the Glimpsed');
        if (z.child) o.push('the Young', 'the Cradled');
        const T = { warlike: 'the Loud', cautious: 'the Careful', builder: 'the Busy', miserly: 'the Counter', generous: 'the Open-Handed', pious: 'the Kneeler', learned: 'the Reader', idle: 'the Late', cruel: 'the Cold', charming: 'the Easy', stubborn: 'the Mule', sickly: 'the Pale', proud: 'the Tall' };
        if (!o.length && r.chance(0.5)) o.push(T[p.traits[0]]);
        if (o.length && r.chance(0.8)) p.epithet = r.pick(o);
      }
      const deed = (R, k) => { const z = R.rulers[R.rulers.length - 1]; if (z) { z.deeds = z.deeds || {}; z.deeds[k] = (z.deeds[k] || 0) + 1; } };
      function moveCapital(R, t, causes, why) { const from = towns[R.capital]; R.capital = t.id; R.capitals.push([year, t.id]); ev('seat', 2, { realm: R, town: t, from, why, by: P(R.ruler) }, causes); }

      /* ---- opening: the boats ---- */
      const arrive = w.peoples.map((p, i) => (i === 0 ? 1 : 0)); { let y = 1; for (let i = 1; i < arrive.length; i++) { y += r.irange(9, 42); arrive[i] = y; } }
      w.peoples.forEach((p, i) => { const T = facts(w, p.hearth, 'land'); for (const k of ['low', 'smoke', 'mist', 'gull', 'dry']) T.delete(k); const nm = coin(w, r, reg, p.tongue, T, ['folk'], { wolf: 2, bear: 2, horse: 3, eagle: 2 }, { max: 9, plain: true }); p.name = nm || { text: 'Folk ' + (i + 1), keys: ['folk'], gloss: 'Folk' }; p.arrive = arrive[i]; });

      let climateNote = -1, eruptions = [], lastPlague = -200, pirate = null, coldEv = -1;
      const climate = (y) => { let c = nC(y / 47, 3.3) * 1.25 + nC(y / 9, 80.1) * 0.45; for (const e of eruptions) { const d = y - e.year; if (d >= 0 && d < 5) c -= 2.1 * (1 - d / 5); } return c; };
      const wetAt = (x, y, t) => 0.72 * nW(x / 390 + t * 0.913, y / 390 - t * 0.537) + 0.5 * nW(x / 520 + t * 0.093 + 91, y / 520 + 40) ;

      const CREED_TENETS = A.chronicle.TENETS;

      for (year = 1; year <= YEARS; year++) {
        /* arrivals */
        w.peoples.forEach((p) => { if (p.arrive !== year) return; const lead = person({ people: p.id, home: -1, role: 'founder', age: r.irange(28, 48), least: 6 }); const t = found(p.hearth, p.id, null, { pop: r.irange(700, 1100), extra: ['first'] }); if (!t) return; t.by = lead.id; lead.home = t.id; t.hearth = true; p.town = t.id; if (towns.length > 1) connect(t, null); if (t.links.length === 0 && towns.length > 1) t.island = true; t.last.found = ev('landing', 3, { town: t, by: lead, people: p, first: towns.length === 1 }, []); });

        const T = live(), C = climate(year);
        /* the long weather */
        if (year % 10 === 0 && year > 40) { let s = 0; for (let k = 0; k < 20; k++) s += climate(year - k); if (s / 20 < -0.62 && year - (coldEv >= 0 ? events[coldEv].year : -400) > 160) { const c = T.slice().sort((a, b) => w.temp[a.cell] - w.temp[b.cell])[0]; const e = eruptions.length ? eruptions[eruptions.length - 1] : null; if (c) coldEv = ev('cold', 2, { town: c, at: c, range: w.features.find((f) => f.kind === 'range') }, e && year - e.year < 30 ? [e.ev] : []); } }

        /* fire mountain */
        if (w.volcano >= 0 && year > 60 && r.chance(0.0021) && (!eruptions.length || year - eruptions[eruptions.length - 1].year > 90)) {
          const f = w.features.find((q) => q.fire); const E = { year, ev: -1 }; eruptions.push(E); H.volcano.push(year); const hit = [], ash = [];
          for (const t of T) { const d = dist(t.x, t.y, X[w.volcano], Y[w.volcano]); if (d < 40) hit.push(t); else if (d < 95) ash.push(t); }
          let dead = 0; for (const t of hit) { const k = Math.round(t.pop * r.range(0.45, 0.85)); dead += k; t.pop -= k; t.wealth *= 0.3; } for (const t of ash) { const k = Math.round(t.pop * r.range(0.03, 0.1)); dead += k; t.pop -= k; t.stock *= 0.3; }
          E.ev = ev('eruption', 3, { peak: f, hit, ash, dead, at: { x: X[w.volcano], y: Y[w.volcano] } }, []); for (const t of hit.concat(ash)) t.last.blow = t.last.ash = E.ev;
        }
        /* the ground shakes along the old plate edges */
        if (year > 50 && r.chance(0.0035) && T.length > 4) {
          const t = r.weighted(T, (q) => w.fault[q.cell] * w.fault[q.cell] * Math.min(3, q.pop / 2000)); if (w.fault[t.cell] > 0.35 && t.pop > 1200) { const dead = Math.round(t.pop * r.range(0.04, 0.16)); t.pop -= dead; t.wealth *= 0.65; const lost = t.works.filter((q) => q.end === null && q.kind !== 'granary' && r.chance(0.4)); for (const q of lost) breakWork(t, q); t.last.quake = t.last.blow = ev('quake', 2, { town: t, dead, lost: lost[0], realm: t.realm >= 0 ? realms[t.realm] : null }, []); }
        }

        /* harvest, stores, hunger */
        const hungry = [], good = T.map((t) => {
          const wet = wetAt(t.x, t.y, year); t.wet = wet;
          const R = w.rain[t.cell], tc = w.temp[t.cell], dry = clamp((950 - R) / 600, 0, 1) * 0.9 + 0.22, rot = clamp(R / 1700, 0.15, 1) * 0.6, chill = clamp((10 - tc) / 8, 0, 1.2);
          const fish = clamp((t.coast ? 900 + (t.harbour ? 700 : 0) : 100) / (t.field * 62 + 900), 0.03, 0.6);
          let h = 1.06 - dry * Math.max(0, -wet - 0.12) * 1.35 - rot * Math.max(0, wet - 0.36) * 1.2 + chill * Math.min(0, C) * 0.42 + r.range(-0.05, 0.05); if (t.last.ash !== undefined && year - events[t.last.ash].year < 3) h *= 0.5;
          h = clamp(h, 0.08, 1.2) * (1 - fish) + fish; t.harvest = h; t.K = carry(t); return h;
        });
        for (const t of T) {
          const cap = t.works.some((q) => q.kind === 'granary' && q.end === null) ? 2.1 : 0.95;
          t.stock = Math.min(cap, t.stock + t.harvest * Math.min(1.2, t.K / Math.max(60, t.pop)) - 1);
          if (t.stock < 0) { t.short = -t.stock; t.stock = 0; hungry.push(t); } else { t.short = 0; if (cap > 1 && t.harvest < 0.6 && t.stock < 1.3 && !t.heldAt) { t.heldAt = year; if (r.chance(0.7)) { const q = t.works.find((z) => z.kind === 'granary'); ev('held', 1, { town: t, work: q }, [q.ev]); } } if (t.harvest > 0.95) t.heldAt = 0; }
        }
        const starving = [];
        for (const t of hungry) {
          for (const l of t.links) { const o = towns[l.to]; if (o.end !== null || o.stock < 0.35 || t.short < 0.02) continue; if (l.cost > 170 && l.kind === 'road') continue; if (atWar(o.realm, t.realm)) continue; const g = Math.min(t.short, 0.16 * Math.min(2, o.pop / t.pop)); t.short -= g; o.stock -= g * 0.8; t.fed = o.id; t.fedBy = l; }
          if (t.short > 0.1) { const d = Math.round(t.pop * Math.min(0.24, t.short * 0.42)); t.pop -= d; t.lost = d; t.wealth *= 0.88; starving.push(t); }
        }
        if (starving.length) {
          // neighbours starving together are one famine
          const pool = starving.slice().sort((a, b) => b.pop - a.pop), done = new Set();
          for (const t of pool) {
            if (done.has(t.id)) continue; const g = pool.filter((o) => !done.has(o.id) && dist(o.x, o.y, t.x, t.y) < 260); g.forEach((o) => done.add(o.id)); const dead = g.reduce((s, o) => s + o.lost, 0);
            const why = t.last.ash !== undefined && year - events[t.last.ash].year < 4 ? 'ash' : C < -0.75 && w.temp[t.cell] < 11 ? 'cold' : t.wet < -0.1 ? 'drought' : t.wet > 0.36 ? 'rot' : C < -0.3 && w.temp[t.cell] < 10 ? 'cold' : 'crowd';
            const was = t.last.famine, cont = was !== undefined && year - events[was].year < 4;
            const causes = why === 'ash' ? [t.last.ash] : why === 'cold' ? (eruptions.length && year - eruptions[eruptions.length - 1].year < 5 ? [eruptions[eruptions.length - 1].ev] : recent(coldEv, 60)) : t.last.sack !== undefined ? recent(t.last.sack, 5) : [];
            let e = was; if (!cont && dead > 90) { e = ev('famine', dead > 1500 ? 2 : 1, { town: t, dead, count: g.length, others: g.slice(1, 3), why, range: shadow(t), realm: t.realm >= 0 ? realms[t.realm] : null, why2: famineWhy(t, why) }, causes); } else if (cont) { events[was].more = (events[was].more || 0) + dead; }
            if (e !== undefined) for (const o of g) { o.last.famine = o.last.blow = e; if (o.realm >= 0) { const R = realms[o.realm]; R.stable -= 0.16 * o.pop / Math.max(1, realmPop(R)); R.last.famine = e; if (o.id === R.capital) deed(R, 'famine'); } }
          }
        }
        /* one kindness a while is worth writing down */
        for (const t of hungry) if (t.fed !== undefined && t.short < 0.06 && r.chance(0.03)) { ev('grain', 1, { town: t, from: towns[t.fed], kind2: t.fedBy.kind }, []); t.fed = undefined; } else t.fed = undefined;

        /* growth, wealth */
        for (const t of T) {
          const K = t.K, g = 0.021 * (1 - t.pop / Math.max(100, K)); t.pop += t.pop * clamp(g, -0.035, 0.03) + r.range(-1, 1) * Math.sqrt(t.pop) * 0.3; if (t.pop < 40) t.pop = 40;
          let trade = 0; for (const l of t.links) { const o = towns[l.to]; if (o.end !== null || atWar(o.realm, t.realm)) continue; let v = Math.sqrt(o.pop * t.pop) / (l.cost + 30) * (l.kind === 'lane' ? 0.03 * (pirate ? 0.45 : 1) : 0.028); if (l.kind === 'road' && roads[l.id].cross >= 0 && !bridged(roads[l.id])) v *= 0.8; trade += v; }
          t.trade = trade; const dug = t.mine && t.mine.left > 0 ? ({ gold: 1.5, silver: 1.2, salt: 0.9, tin: 0.7, copper: 0.7, iron: 0.8 })[t.mine.kind] : 0;
          t.wealth += (trade * 0.42 + dug + t.pop * 0.00004 - t.wealth * 0.042); t.wealth = clamp(t.wealth, 0.5, 100);
          if (t.mine && t.mine.left > 0) { t.mine.left--; if (t.mine.left === 0) { t.mine.end = year; t.last.mineEnd = ev('minedout', 2, { town: t, metal: t.mine.kind, years: year - t.mine.from }, [t.mine.ev]); } }
          if (t.pop > t.peak) t.peak = t.pop;
          if ((year - t.founded) % 5 === 0) t.hist.push(Math.round(t.pop));
          for (const [a, rad] of RADII) if (year - t.founded === a && t.pop > rad * 12) spread(t, rad);
        }

        /* floods come from upstream, and from whoever cut the woods there */
        for (const t of T) {
          if (t.water < 12000 || t.sites.hill || w.surf[t.cell] > 420) continue; const v = w.rivers[t.riverId]; if (!v) continue; const s = v.spring, up = wetAt(X[s], Y[s], year);
          const cut = clamp(1 - (t.trees / Math.max(1, t.size)) * 2, 0, 1) * Math.min(1, t.pop / 9000); const dy = t.works.some((q) => q.kind === 'dyke' && q.end === null) ? 0.4 : 1;
          const sev = (up - 0.5) * (1 + 0.8 * cut) * (t.water > 40000 ? 1.3 : 1) * dy; if (sev > 0.13 && r.chance(0.3) && year - (t.last.flood !== undefined ? events[t.last.flood].year : -99) > 12) { const dead = Math.round(t.pop * clamp(sev * 0.22, 0.005, 0.09)); t.pop -= dead; t.stock *= 0.5; t.wealth *= 0.85; const br = t.works.find((q) => q.kind === 'bridge' && q.end === null), gone = br && sev > 0.2 ? br : null; if (gone) breakWork(t, gone); t.floods = (t.floods || 0) + 1; t.last.flood = t.last.blow = ev('flood', dead > 260 || gone ? 2 : 1, { town: t, dead, river: w.features[v.feature], gone, nth: t.floods, cut: cut > 0.55, why2: `The river gathers its water from about ${A.chronicle.commas(Math.round(w.drain[t.water > 0 ? t.waterCell : t.cell] * 0.25 / 10) * 10)} square miles above the town. The rain that year was about ${pct(up)}% of normal at its spring.${cut > 0.55 ? ' Most of the woods near the town had been cut.' : ''}` }, gone ? [gone.ev] : []); }
        }
        /* storms, off the prevailing wind */
        for (const t of T) if (t.harbour && t.windward && r.chance(0.0045 * (t.works.some((q) => q.kind === 'light' && q.end === null) ? 0.4 : 1)) && t.pop > 1500) { const ships = 3 + r.int(3 + Math.floor(t.wealth / 5)); t.wealth *= 0.8; const dead = ships * r.irange(6, 14); t.pop -= dead; t.last.storm = ev('storm', ships > 9 ? 2 : 1, { town: t, ships, dead, wind: w.windName, cape: near('cape', t, 90), why2: `The town faces ${w.windName}, which is where the wind usually comes from.` }, []); }
        /* rivers carry soil down, and more of it where the woods are gone */
        for (const t of T) if (t.harbour && !t.island && t.sites.mouth && !t.links.some((l) => towns[l.to].island) && t.pop > 3800 && year - t.founded > 160 && t.water > 9000 && t.trees / Math.max(1, t.size) < 0.34 && r.chance(0.0011)) { t.harbour = false; for (const l of t.links) if (l.kind === 'lane' && lanes[l.id].end === null) lanes[l.id].end = year; t.links = t.links.filter((l) => l.kind !== 'lane' || (t.island && towns[l.to].end === null)); for (const o of T) if (!t.island) o.links = o.links.filter((l) => l.to !== t.id || l.kind !== 'lane'); t.wealth *= 0.6; t.last.silt = ev('silt', 2, { town: t, river: w.rivers[t.riverId] && w.rivers[t.riverId].feature !== undefined ? w.features[w.rivers[t.riverId].feature] : null, why2: `Only about ${Math.round(100 * t.trees / Math.max(1, t.size))}% of the land around the town still had trees to hold the soil.` }, recent(t.last.flood, 30)); }
        /* fire in the thatch */
        for (const t of T) if (t.pop > 3500 && r.chance(0.0009) && (t.last.fire === undefined || year - events[t.last.fire].year > 40)) { const dead = Math.round(t.pop * r.range(0.004, 0.03)); t.pop -= dead; t.wealth *= 0.7; const lost = t.works.find((q) => q.end === null && (q.kind === 'library' || q.kind === 'temple')); if (lost && r.chance(0.6)) breakWork(t, lost); t.last.fire = ev('fire', lost && lost.end === year ? 2 : 1, { town: t, dead, lost: lost && lost.end === year ? lost : null }, lost && lost.end === year ? [lost.ev] : []); }

        /* plague */
        const trafficking = T.filter((t) => t.pop > 4500);
        if (year - lastPlague > 75 && trafficking.length > 2 && r.chance(0.007 + 0.0012 * trafficking.length)) {
          const st = r.weighted(trafficking, (t) => t.trade * (t.harbour ? 2.2 : 1) + t.pop / 9000); const army = wars.find((q) => q.end === null && (q.a === st.realm || q.b === st.realm));
          const Q = { id: H.plagues.length, year, name: teller.plagueName(), start: st.id, hits: [[st.id, year, -1]], dead: 0, spared: [] }; H.plagues.push(Q); lastPlague = year;
          const when = new Map([[st.id, year]]), qu = [st]; const bite = r.range(0.14, 0.38);
          while (qu.length) { const t = qu.shift(), y0 = when.get(t.id); for (const l of t.links) { const o = towns[l.to]; if (o.end !== null || when.has(o.id)) continue; const p = clamp(0.35 + 26 / (20 + l.cost) + o.trade * 0.09, 0, 0.94) * (o.island ? 0.6 : 1) * (o.pop < 700 ? 0.55 : 1); if (r.chance(p)) { const y = y0 + (l.cost > 60 ? 1 : 0); when.set(o.id, y); qu.push(o); Q.hits.push([o.id, y, t.id, l.kind]); } else if (r.chance(0.22) && o.pop > 1400) Q.spared.push([o.id, y0]); } }
          Q.bite = bite; Q.army = army; Q.last = Math.max(...Q.hits.map((h) => h[1])); Q.spared = Q.spared.filter(([i]) => !when.has(i));
          Q.ev = ev('plague', 3, { town: st, plague: Q, war: army || null, lane: st.harbour, why2: `${townName(st).text} had ${st.links.filter((l) => towns[l.to].end === null).length} trade links by road and sea, and about ${souls(st.pop)} people living close together.` }, army ? [army.ev] : []);
        }
        for (const Q of H.plagues) if (year <= Q.last + 1 && Q.ev !== undefined) {
          let worst = null, wd = 0; for (const [i, y, from, by] of Q.hits) if (y === year) { const t = towns[i]; if (t.end !== null) continue; const d = Math.round(t.pop * Q.bite * r.range(0.6, 1.35)); t.pop -= d; t.wealth *= 0.8; Q.dead += d; t.last.plague = t.last.blow = Q.ev; if (t.realm >= 0) { const R = realms[t.realm]; R.stable -= 0.18 * t.pop / Math.max(1, realmPop(R)); if (t.id === R.capital) { deed(R, 'plague'); if (r.chance(0.24)) { P(R.ruler).died = year; P(R.ruler).how = 'plague'; P(R.ruler).howEv = Q.ev; } } } if (from >= 0 && d > wd) { wd = d; worst = { t, d, from: towns[from], by }; } }
          if (worst && worst.d > 1100 && !Q.told) { Q.told = 1; ev('spread', 2, { town: worst.t, dead: worst.d, from: worst.from, by2: worst.by, plague: Q }, [Q.ev]); }
          if (year === Q.last + 1) { const sp = Q.spared.map(([i]) => towns[i]).filter((t) => t.end === null).sort((a, b) => b.pop - a.pop)[0]; const doc = r.chance(0.65) ? person({ people: towns[Q.start].people, home: Q.start, role: 'physician', age: r.irange(29, 60), least: 3 }) : null; Q.end = ev('plagueend', 2, { town: towns[Q.start].end === null ? towns[Q.start] : (sp || T[0]), plague: Q, spared: sp, by: doc, count: Q.hits.length }, [Q.ev]); if (doc) doc.known = Q.end; }
        }

        /* works */
        for (const t of T) {
          if (t.project) { const j = t.project; if (year >= j.due) { t.project = null; const k = { kind: j.kind, year, end: null, ev: -1, started: j.from, plan: j.plan, by: j.by.id, river: t.riverId }; const alivee = j.by.died > year; k.ev = ev('work', j.kind === 'granary' || j.kind === 'dyke' ? 1 : 2, { town: t, work: k, by: j.by, late: year - j.from - j.plan, alive: alivee, river: t.riverId !== undefined && w.rivers[t.riverId].feature !== undefined ? w.features[w.rivers[t.riverId].feature] : null, cape: near('cape', t, 70), because: j.because }, j.because); t.works.push(k); if (j.kind === 'walls') t.walls = 1; if (j.by) j.by.known = k.ev; if (t.realm >= 0 && t.id === realms[t.realm].capital) deed(realms[t.realm], 'built'); } continue; }
          if (t.wealth < 13 || t.pop < 1500 || year - (t.built || -99) < 40 || !r.chance(0.009)) continue;
          const got = (k) => t.works.some((q) => q.kind === k && q.end === null); const opt = []; const lastF = recent(t.last.flood, 30), lastS = recent(t.last.storm, 25), lastH = recent(t.last.famine, 20), lastA = recent(t.last.sack, 25).concat(recent(t.last.siege, 20));
          const rv = t.riverId !== undefined && w.rivers[t.riverId].feature !== undefined;
          if (rv && t.water > 5500 && !got('bridge') && t.wealth > 17) opt.push(['bridge', 3 + t.trade * 0.2, lastF, r.irange(3, 9)]);
          if (t.coast && !got('light') && t.wealth > 15 && (lastS.length || t.wealth > 34)) opt.push(['light', lastS.length ? 7 : 1.2, lastS, r.irange(3, 7)]);
          if (!t.walls && (lastA.length || (t.realm >= 0 && t.wealth > 30))) opt.push(['walls', lastA.length ? 7 : 1.3, lastA, r.irange(5, 12)]);
          if (!got('granary') && lastH.length) opt.push(['granary', 6, lastH, r.irange(1, 3)]);
          if (!got('dyke') && (t.floods || 0) >= 2 && lastF.length) opt.push(['dyke', 7, lastF, r.irange(4, 9)]);
          if (!got('temple') && t.wealth > 24 && t.pop > 3500) opt.push(['temple', 1.6 + (t.creed >= 0 ? 2 : 0), recent(t.last.plague, 12).concat(recent(t.last.quake, 10)), r.irange(9, 34)]);
          if (!got('library') && t.wealth > 42 && t.pop > 6000) opt.push(['library', 1.8 + (t.realm >= 0 && has(P(realms[t.realm].ruler), 'learned') ? 5 : 0), [], r.irange(4, 9)]);
          if (!got('mole') && t.harbour && t.wealth > 38 && t.pop > 6500) opt.push(['mole', 2.2, lastS, r.irange(6, 14)]);
          if (!got('aqueduct') && t.pop > 8000 && w.rain[t.cell] < 800 && t.wealth > 28) opt.push(['aqueduct', 2.6, lastH, r.irange(6, 15)]);
          if (got('library') && !got('tower') && t.wealth > 52) opt.push(['tower', 1.4, [], r.irange(3, 8)]);
          if (!opt.length) continue; const [kind, , because, plan] = r.weighted(opt, (o) => o[1]);
          t.built = year; t.project = { kind, from: year, plan, due: year + plan + (r.chance(0.5) ? r.irange(1, Math.ceil(plan * 0.9)) : 0), because, by: person({ people: t.people, home: t.id, role: 'engineer', age: r.irange(27, 52), least: plan > 15 ? 3 : 2 }) }; t.wealth *= 0.86;
        }

        /* new ground, new towns */
        for (const t of T) {
          if (t.pop < 1150 || t.pop < t.K * 0.6 || t.project) continue; const eager = (year < 260 ? 0.04 : 0.009) * (w.peoples[t.people].way === 'sea' ? 1.15 : 1); if (!r.chance(eager * Math.min(2, t.pop / 2500))) continue; if (towns.filter((q) => q.end === null).length > 66) continue;
          settle(t);
        }
        /* someone finds metal */
        for (const t of T) if (t.deposit !== undefined && !t.mine && t.pop > 500 && r.chance(0.008)) { const d = w.deposits[t.deposit]; t.mine = { kind: d.kind, left: r.irange(90, 420), from: year }; const f = person({ people: t.people, home: t.id, role: 'prospector' }); t.mine.ev = ev('strike', 2, { town: t, metal: d.kind, by: f }, []); f.known = t.mine.ev; }
        if (year > 120 && r.chance(0.018)) { const free = w.deposits.filter((d) => d.town === undefined && !w.sea[d.cell]); if (free.length) { const d = r.pick(free), o = T.filter((t) => t.land === w.landOf[d.cell] && t.pop > 1500).sort((a, b) => dist(a.x, a.y, X[d.cell], Y[d.cell]) - dist(b.x, b.y, X[d.cell], Y[d.cell]))[0]; if (o && dist(o.x, o.y, X[d.cell], Y[d.cell]) < 170 && T.every((q) => dist(q.x, q.y, X[d.cell], Y[d.cell]) > 20)) { const f = person({ people: o.people, home: o.id, role: 'prospector', least: 4 }); const t = found(d.cell, o.people, o, { pop: 320, mine: d.id }); if (t) { t.by = f.id; o.pop -= 300; if (o.realm >= 0) setRealm(t, o.realm); connect(t, o); t.last.found = t.mine.ev = ev('minetown', 2, { town: t, from: o, by: f, metal: d.kind }, []); f.known = t.mine.ev; } } } }

        /* sea lanes open between good harbours */
        if (year % 4 === 0 && year > 90) { const Hs = T.filter((t) => t.harbour && t.pop > 1900 && t.links.filter((l) => l.kind === 'lane').length < 5); if (Hs.length > 1) { const a = r.weighted(Hs, (t) => t.pop), near2 = Hs.filter((b) => b !== a && !a.links.some((l) => l.to === b.id) && dist(a.x, a.y, b.x, b.y) < 380); if (near2.length) { const b = r.weighted(near2, (q) => q.pop / (80 + dist(a.x, a.y, q.x, q.y))); if (netDist(a, b, 900) > dist(a.x, a.y, b.x, b.y) * 0.75) { const L = lane(a, b); if (L && !H.firstLane) { H.firstLane = 1; const f = person({ people: a.people, home: a.id, role: 'navigator' }); f.known = ev('lane', 2, { town: a, to: b, by: f }, []); } else if (L && r.chance(0.18)) { const f = person({ people: a.people, home: a.id, role: 'navigator' }); f.known = ev('lane', 1, { town: a, to: b, by: f }, []); } } } } }
        /* and a second road, where the way round is foolish */
        if (year % 6 === 0) { const a = r.pick(T); if (a && a.pop > 1500) for (const b of T) if (b !== a && b.land === a.land && b.pop > 900) { const d = dist(a.x, a.y, b.x, b.y); if (d < 150 && netDist(a, b, 500) > d * 2.3) { const R = road(a, b); if (R && R.pass >= 0 && !roads.some((q) => q !== R && q.pass === R.pass)) ev('passroad', 1, { town: a, to: b, pass: w.features[R.pass] }, []); break; } } }

        /* creeds */
        if (year > 110 && r.chance(0.008) && H.creeds.length < 4) { const sore = T.filter((t) => t.last.blow !== undefined && year - events[t.last.blow].year < 9 && t.pop > 900); if (sore.length) { const t = r.pick(sore), e = events[t.last.blow], p = person({ people: t.people, home: t.id, role: 'prophet', age: r.irange(22, 55), least: 7 }); const k = teller.creed(e.kind); const Z = { id: H.creeds.length, name: k.name, tenet: k.tenet, by: p.id, town: t.id, year }; H.creeds.push(Z); t.creed = Z.id; Z.ev = p.known = ev('prophet', 2, { town: t, by: p, creed: Z, blow: e.kind }, [e.id]); } }
        if (year % 3 === 0) for (const t of T) { if (t.creed >= 0) continue; for (const l of t.links) { const o = towns[l.to]; if (o.end === null && o.creed >= 0 && r.chance(0.02 + (t.realm >= 0 && realms[t.realm].creed === o.creed ? 0.08 : 0))) { t.creed = o.creed; break; } } }

        /* the quiet trades: a pirate, a map, a book */
        if (!pirate && lanes.length > 4 && year > 200 && r.chance(0.006)) { const hs = T.filter((t) => t.harbour && t.wealth > 12); if (hs.length > 3) { const t = r.weighted(hs, (q) => (q.realm < 0 ? 2 : 0.8) + (q.island ? 2 : 0)), p = person({ people: t.people, home: t.id, role: 'pirate', age: r.irange(23, 40), least: 9 }); const l = r.pick(lanes.filter((q) => towns[q.a].end === null && towns[q.b].end === null)); if (l) { pirate = { p, t, from: year, until: year + r.irange(5, 8), a: towns[l.a], b: towns[l.b] }; pirate.ev = p.known = ev('pirate', 2, { town: t, by: p, lane: [towns[l.a], towns[l.b]], sea: nearSea(t) }, recent(t.last.famine, 12).concat(recent(t.last.war, 12))); } } }
        if (pirate && year >= pirate.until) { const R = realms.filter((q) => alive(q) && realmTowns(q).some((t) => t.harbour)).sort((a, b) => strength(b) - strength(a))[0]; ev('pirateend', 1, { by: pirate.p, town: pirate.t.end === null ? pirate.t : pirate.a, realm: R || null, years: year - pirate.from, how: r.pick(R ? ['hang', 'hire', 'storm'] : ['storm', 'retire']) }, [pirate.ev]); pirate.p.died = Math.max(year, Math.min(pirate.p.died, year + (r.chance(0.6) ? 0 : 20))); pirate = null; }
        if (year > 260 && r.chance(0.0085)) { const ts = T.filter((t) => t.wealth > 26 && t.pop > 3500); if (ts.length) { const t = r.weighted(ts, (q) => q.wealth * (q.works.some((k) => k.kind === 'library' && k.end === null) ? 2.5 : 1)), kind = r.weighted(['mapper', 'historian', 'poet', 'counter'], (k) => (H['n' + k] ? 0.25 : 1)); H['n' + kind] = (H['n' + kind] || 0) + 1; const p = person({ people: t.people, home: t.id, role: kind, age: r.irange(30, 66), least: 2 }); const old = events.filter((e) => e.kind === 'peace' || e.kind === 'plague' || e.kind === 'fall').slice(-3); const lib = t.works.find((k) => k.kind === 'library' && k.end === null); p.known = ev(kind, 1, { town: t, by: p, old: old.length ? r.pick(old) : null, cape: near('cape', t, 1200), range: nearRange(t), towns: T.length, souls: Math.round(T.reduce((s, q) => s + q.pop, 0) / 1000) * 1000, realm: t.realm >= 0 ? realms[t.realm] : null }, lib ? [lib.ev] : []); } }

        /* realms */
        politics(T, C);

        /* the end of a town */
        for (const t of T) if (t.end === null && (t.pop < 250 && year - t.founded > 45 || t.pop < 95 && year - t.founded > 8)) {
          const R = t.realm >= 0 ? realms[t.realm] : null, why = t.last.mineEnd !== undefined ? 'mine' : t.last.blow !== undefined ? events[t.last.blow].kind : 'slow';
          t.end = year; t.endWhy = why; for (const q of t.works) if (q.end === null) q.end = year; t.project = null; t.pop = 0; setRealm(t, -1); release(t); for (const l of t.links) { const net = l.kind === 'road' ? roads : lanes; if (net[l.id].end === null) net[l.id].end = year; }
          ev('empty', 2, { town: t, why, to: t.links.map((l) => towns[l.to]).find((o) => o.end === null), age: year - t.founded, peak: t.peak }, [t.last.mineEnd, t.last.blow]);
          bypass(t);
          if (R && alive(R)) { if (!R.towns.length) fall(R, 'empty', [events.length - 1]); else if (R.capital === t.id) moveCapital(R, biggest(R), [events.length - 1], 'empty'); }
        }
        if (year % 50 === 0) yield { stage: 'history', year, towns: live().length };
      }
      edit(events);
      const tellOne = (e) => { const c = e.ctx, told = teller(e.kind, c, H); e.parts = told.parts; e.refs = told.refs; if (c.why2) e.why = c.why2; delete e.ctx; for (const q of [c.town, c.to, c.from, c.realm, c.other, c.by]) if (q && q.id !== undefined) { const k = q.isTown ? 'town' : q.isRealm ? 'realm' : q.isPerson ? 'person' : null; if (k && !e.refs.some((z) => z.k === k && z.id === q.id)) e.refs.push({ k, id: q.id, quiet: 1 }); } };
      for (const e of events) if (e.main) tellOne(e);
      for (const e of events) if (!e.main) tellOne(e);
      year = YEARS;
      for (const p of persons) { if (p.died > YEARS) p.died = null; }
      H.cellLog = { cell: Int32Array.from(H.logCell), year: Int16Array.from(H.logYear), town: Int16Array.from(H.logTown) }; delete H.logCell; delete H.logYear; delete H.logTown;
      for (const t of towns) { if (t.end === null || t.hist.length === 0) t.hist.push(Math.round(t.pop)); }
      return H;

      /* the editor: every event is kept, but the chronicle itself prints only what
         was large, new, or led to something. The rest is told on the page of the
         town, realm or person it happened to. */
      function edit(E) {
        const led = new Array(E.length).fill(0), count = {}; for (const e of E) for (const c of e.causes) led[c]++;
        const s = E.map((e) => { count[e.kind] = (count[e.kind] || 0) + 1; const n = count[e.kind]; return e.w * 2 + Math.min(1.5, led[e.id] * 0.5) + (n === 1 ? 2.5 : n < 4 ? 0.8 : 0) - Math.min(2.2, n * 0.05) + r.f() * 0.6; });
        const W = 50, PER = 13; for (let y = 0; y < YEARS; y += W) { const g = E.filter((e) => e.year > y && e.year <= y + W); const seenK = {}; g.sort((a, b) => s[b.id] - s[a.id] || a.id - b.id); let c = 0; for (const e of g) { const k = seenK[e.kind] || 0; if (e.w === 3 && e.kind !== 'war' || c < PER && k < (e.w === 2 ? 3 : 2)) { e.main = 1; c++; seenK[e.kind] = k + 1; } } }
        // a chain should not lose its middle: print what a printed large event names as its cause
        for (const e of E) if (e.main && e.w === 3) for (const c of e.causes) E[c].main = 1;
        for (const q of wars) { const a = E[q.ev]; if (a.main && q.peace !== undefined) E[q.peace].main = 1; if (q.peace !== undefined && E[q.peace].main) a.main = 1; }
      }

      /* ================= helpers that act ================= */
      function near(kind, t, max) { let b = null, bd = max; for (const f of w.features) if (f.kind === kind && f.name.text) { const d = dist(X[f.cell], Y[f.cell], t.x, t.y); if (d < bd) { bd = d; b = f; } } return b; }
      function nearRange(t) { let b = null, bd = 190; for (const f of w.features) if (f.kind === 'range') { const d = dist(X[f.cell], Y[f.cell], t.x, t.y); if (d < bd) { bd = d; b = f; } } return b; }
      function shadow(t) { // is there a range between this town and the wet wind?
        for (const f of w.features) if (f.kind === 'range') { const c = f.cell, dx = X[c] - t.x, dy = Y[c] - t.y, d = Math.sqrt(dx * dx + dy * dy); if (d < 210 && (dx * w.wind.x + dy * w.wind.y) / d < -0.55 && w.rain[t.cell] < 800) return f; } return null; }
      function famineWhy(t, why) {
        const R = A.chronicle.commas(Math.round(w.rain[t.cell] / 10) * 10), f = shadow(t);
        if (why === 'drought') return `A normal year here brings about ${R} mm of rain. This one brought about ${pct(t.wet)}% of that.${f ? ` The ${f.label} stands between the town and the wet wind from the ${w.windName}.` : ''}`;
        if (why === 'rot') return `About ${pct(t.wet)}% of the normal ${R} mm of rain fell, most of it at harvest.`;
        if (why === 'cold') return `The year was about ${Math.abs(Math.round(climate(year) * 10) / 10)} degrees colder than usual, and this is a place where the average is only ${Math.round(w.temp[t.cell])} \u00b0C.`;
        if (why === 'ash') return 'The ash had not yet washed off the fields.';
        return `The town had about ${souls(t.pop)} people on land that could feed about ${souls(t.K)}.`;
      }
      function unrestWhy(t, R) { const c = towns[R.capital], d = Math.round(dist(t.x, t.y, c.x, c.y) / 2); return `${R.name.text} held ${R.towns.length} towns. ${townName(t).text} is ${d} miles from the capital${t.people !== R.people ? ', and speaks another language' : ''}${R.tired > 0.25 ? '. The realm was tired from war' : ''}.`; }
      function nearSea(t) { let b = null, bd = 1e9; for (const f of w.features) if (f.kind === 'sea' || f.kind === 'gulf') { const d = dist(X[f.cell], Y[f.cell], t.x, t.y); if (d < bd) { bd = d; b = f; } } return b; }
      function breakWork(t, q) { q.end = year; if (q.kind === 'walls') t.walls = 0; }
      function bridged(R) { return [towns[R.a], towns[R.b]].some((t) => t.works.some((q) => q.kind === 'bridge' && q.end === null) && t.riverId !== undefined && w.rivers[t.riverId].feature === R.cross); }
      function atWar(a, b) { if (a < 0 || b < 0 || a === b) return false; return wars.some((q) => q.end === null && ((q.a === a && q.b === b) || (q.a === b && q.b === a))); }
      function biggest(R) { return realmTowns(R).sort((a, b) => b.pop - a.pop)[0]; }
      function bypass(t) { // when a town empties, its neighbours still want to reach each other
        const ns = t.links.filter((l) => l.kind === 'road').map((l) => towns[l.to]).filter((o) => o.end === null); for (let i = 1; i < ns.length; i++) if (netDist(ns[0], ns[i], 1200) > 700) road(ns[0], ns[i]);
        for (const o of ns) if (!o.links.some((l) => l.kind === 'road' && towns[l.to].end === null)) { const q = live().filter((z) => z !== o && z.land === o.land).sort((a, b) => dist(a.x, a.y, o.x, o.y) - dist(b.x, b.y, o.x, o.y))[0]; if (q) { o.links = o.links.filter((l) => l.to !== q.id || l.kind !== 'road'); road(q, o); } else o.island = true; }
      }

      function settle(t) {
        // walk out from the parent and look for the best empty place
        const LIM = 175; let far = walks.get(t.cell);
        if (!far) {
          tick++; heap.n = 0; heap.push(0, t.cell); seen[t.cell] = 0; stamp[t.cell] = tick;
          while (heap.n) { const i = heap.pop(), c0 = heap.key; if (c0 > seen[i] + 1e-3) continue; for (let e = m.off[i]; e < m.off[i + 1]; e++) { const j = m.nbr[e], c = foot[e]; if (c < 0) continue; const q = c0 + c; if (q > LIM || (stamp[j] === tick && q >= seen[j])) continue; stamp[j] = tick; seen[j] = q; heap.push(q, j); } }
          walks.set(t.cell, far = new Map()); for (const s of sites) if (stamp[s.c] === tick) far.set(s.c, seen[s.c]);
        }
        const Ls = live(), way = w.peoples[t.people].way; let best = null, bs = 0.62;
        for (const s of sites) {
          if (s.mine !== undefined) continue; const c = s.c, x = X[c], y = Y[c], dd = dist(x, y, t.x, t.y); if (dd > 330) continue; let by = 'road', cost = far.has(c) ? far.get(c) : 1e9;
          if (cost > LIM) { if (!t.harbour || w.shore[c] > 10 || dd > 300 || year < 40) continue; by = 'sea'; cost = dd * 0.55 + 20; if (w.lands[w.landOf[c]].size < 45) continue; }
          let close = 1e9; for (const o of Ls) close = Math.min(close, dist(o.x, o.y, x, y)); if (close < 44) continue;
          const v = s.s * (cellTown[c] >= 0 && cellTown[c] !== t.id ? 0.72 : 1) * (0.55 + 0.45 * smooth(42, 90, close)) - cost / 420 + (way === 'sea' && w.shore[c] < 9 ? 0.25 : 0) + (by === 'sea' && !w.lands[w.landOf[c]].settled ? 0.35 : 0) + r.f() * 0.3;
          if (v > bs) { bs = v; best = { c, by }; }
        }
        if (!best) return;
        const crowd = t.last.blow !== undefined && year - events[t.last.blow].year < 6 ? t.last.blow : undefined, lead = person({ people: t.people, home: t.id, role: 'founder', age: r.irange(23, 45), least: 6 });
        const firstOn = !w.lands[w.landOf[best.c]].settled, move = Math.round(t.pop * r.range(0.09, 0.16)), nt = found(best.c, t.people, t, { pop: move, extra: r.chance(0.12) ? ['new'] : null }); if (!nt) return;
        t.pop -= move; nt.by = lead.id; if (t.creed >= 0) nt.creed = t.creed; const R = connect(nt, t);
        if (t.realm >= 0 && r.chance(best.by === 'sea' ? 0.55 : 0.78)) setRealm(nt, t.realm);
        const k = towns.length; nt.last.found = lead.known = ev('found', firstOn || best.by === 'sea' ? 2 : k < 14 ? 2 : 1, { town: nt, from: t, by: lead, sea: best.by === 'sea', firstOn, move, pass: R && R.pass >= 0 ? w.features[R.pass] : null, isle: w.features.find((f) => f.kind === 'island' && f.land === nt.land), crowd: crowd !== undefined ? events[crowd].kind : null, realm: nt.realm >= 0 ? realms[nt.realm] : null, why2: `${townName(t).text} had about ${souls(t.pop + move)} people on land that could feed about ${souls(t.K)}.` }, [crowd]);
      }

      function neighbours(R) { // realms and free towns one link away
        const o = new Map(); for (const t of realmTowns(R)) for (const l of t.links) { const q = towns[l.to]; if (q.end !== null || q.realm === R.id) continue; const k = q.realm < 0 ? 't' + q.id : 'r' + q.realm; if (!o.has(k)) o.set(k, { realm: q.realm, town: q, links: [] }); o.get(k).links.push({ from: t, to: q, l }); }
        return [...o.values()];
      }

      function politics(T, C) {
        const L = realms.filter(alive);
        /* a town decides it is a realm */
        if (year > 70) for (const t of T) {
          if (t.end !== null || t.realm >= 0 || t.pop < 2300) continue; const around = t.links.map((l) => towns[l.to]).filter((o) => o.end === null && o.realm < 0); if (!around.every((o) => o.pop <= t.pop * 1.05)) continue;
          if (!r.chance(0.011 * Math.min(2.4, t.pop / 3500) * (L.length < 2 ? 1.8 : L.length > 5 ? 0.16 : L.length > 3 ? 0.5 : 1))) continue;
          const way = w.peoples[t.people].way, type = t.harbour && t.wealth > 20 && r.chance(0.62) ? 'league' : way === 'horse' && year < 750 && r.chance(0.7) ? 'horde' : t.creed >= 0 && r.chance(0.35) ? 'abbey' : r.chance(0.75) ? 'kingdom' : 'duchy';
          const p = person({ people: t.people, home: t.id, role: 'ruler', age: r.irange(26, 44), least: 8, house: t.id }); const how = t.mine && t.mine.left > 0 ? 'mine' : recent(t.last.sack, 30).length ? 'sack' : recent(t.last.flood, 25).length ? 'flood' : recent(t.last.famine, 20).length ? 'famine' : t.trade > 6 ? 'trade' : 'size';
          const cz = { mine: [t.mine && t.mine.ev], sack: [t.last.sack], flood: [t.last.flood], famine: [t.last.famine] }[how] || []; const more = around.filter((o) => o.pop < t.pop * 0.6 && o.people === t.people).slice(0, r.irange(1, 3)); newRealm(t, type, p, how, cz, more);
        }
        for (const R of L) {
          if (!alive(R)) continue; const p = P(R.ruler), cap = towns[R.capital]; R.peak = Math.max(R.peak, R.towns.length); R.tired = Math.max(0, R.tired - 0.035); R.stable = clamp(R.stable + 0.03 - Math.max(0, R.towns.length - 7) * 0.0026 - Math.max(0, year - R.founded - 180) * 0.00006 - (p.regent ? 0.02 : 0) + (has(p, 'generous') || has(p, 'charming') ? 0.006 : 0) - (has(p, 'cruel') || has(p, 'miserly') ? 0.006 : 0), 0.05, 1);
          if (R.creed < 0 && cap.creed >= 0 && r.chance(0.05)) { R.creed = cap.creed; if (r.chance(0.7)) ev('convert', 1, { realm: R, by: p, creed: H.creeds[R.creed], at: cap }, [H.creeds[R.creed].ev]); }
          /* death and the next one */
          if (p.regent && age(p) >= 17) { p.regent = false; }
          if (R.type === 'league' && p.died > year && year - R.rulers[R.rulers.length - 1].from >= 6 && r.chance(0.1)) { const z = R.rulers[R.rulers.length - 1]; z.to = year; epithet(R, z); const q = person({ people: cap.people, home: cap.id, role: 'ruler', age: r.irange(35, 58) }); crown(R, q, !r.chance(0.3), 'elect', []); continue; }
          if (p.died <= year) { p.died = year; succession(R, p); if (!alive(R)) continue; }
          else if (R.stable < 0.28 && r.chance(0.02 + (has(p, 'cruel') ? 0.03 : 0)) && R.type !== 'league') { p.died = year; p.how = 'murder'; succession(R, p); if (!alive(R)) continue; }
          unrest(R); if (!alive(R)) continue;
          const N = neighbours(R), my = strength(R), pr = P(R.ruler);
          if (pr.regent) continue;
          /* free neighbours: ask, then take */
          const free = N.filter((q) => q.realm < 0); if (free.length && r.chance(0.1 + (has(pr, 'warlike') ? 0.05 : 0) - (has(pr, 'idle') ? 0.06 : 0))) {
            const q = r.weighted(free, (z) => z.town.pop / 1000 + 1), t = q.town, s = t.pop / 1000 * guard(t) * (0.6 + t.wealth / 60), odds = my / (s * 1.6 + 0.5), link = q.links[0];
            if (t.people === R.people ? odds > 1.3 : odds > 3.4) { if (r.chance(t.people === R.people ? 0.55 : 0.22)) { setRealm(t, R.id); const why = recent(t.last.famine, 6).length ? 'famine' : recent(t.last.plague, 6).length ? 'plague' : pirate && t.harbour ? 'pirate' : t.people === R.people ? 'kin' : 'fear'; t.last.swear = ev('swear', t.pop > 3000 ? 2 : 1, { town: t, realm: R, by: pr, why }, { famine: [t.last.famine], plague: [t.last.plague], pirate: [pirate && pirate.ev] }[why] || []); continue; } }
            if (odds > 1.5 && !has(pr, 'cautious') && r.chance(0.3 + (has(pr, 'warlike') ? 0.3 : 0))) { const win = r.f() < clamp(odds / (odds + 1.2), 0.2, 0.92); const dead = Math.round((t.pop * r.range(0.03, 0.12)) + (win ? 40 : 160)); t.pop -= Math.round(dead * 0.6); cap.pop -= Math.round(dead * 0.4); if (win) { setRealm(t, R.id); t.wealth *= 0.75; t.last.sack = t.last.blow = t.last.war = ev('take', 2, { town: t, realm: R, by: pr, dead, link: linkInfo(link) }, []); R.stable += 0.02; } else { R.tired += 0.12; t.last.siege = ev('balk', 1, { town: t, realm: R, by: pr, dead, link: linkInfo(link) }, []); } }
          }
          /* a wedding is cheaper than a wall */
          const rn = N.filter((q) => q.realm >= 0 && alive(realms[q.realm])); if (rn.length && R.type !== 'league' && R.type !== 'abbey' && r.chance(0.03)) { const O = realms[r.pick(rn).realm]; if (O.type !== 'league' && O.type !== 'abbey' && !atWar(R.id, O.id) && !(R.truce[O.id] > year + 8)) { const po = P(O.ruler), k1 = (pr.kids || []).find((k) => k.wed < 0 && year - k.born >= 16 && year - k.born < 36 && k.dies > year + 2), k2 = (po.kids || []).find((k) => k.wed < 0 && year - k.born >= 16 && year - k.born < 36 && k.dies > year + 2 && (!k1 || k.sex !== k1.sex)); if (k1 && k2) { const a = embody(R, pr, k1), b = embody(O, po, k2); k1.wed = O.id; k2.wed = R.id; a.spouse = b.id; b.spouse = a.id; R.truce[O.id] = O.truce[R.id] = year + r.irange(16, 32); R.kin = R.kin || {}; O.kin = O.kin || {}; const e = ev('wed', 1, { realm: R, other: O, a, b, by: pr, at: cap }, recent(R.last.peace, 12)); R.kin[O.id] = O.kin[R.id] = e; } } }
          /* war */
          if (wars.some((q) => q.end === null && (q.a === R.id || q.b === R.id)) || R.tired > 0.3 || year - R.founded < 8 || year - (R.fought || -99) < 14) continue;
          for (const q of rn) { const O = realms[q.realm]; if (!alive(O) || (R.truce[O.id] || 0) > year || wars.some((z) => z.end === null && (z.a === O.id || z.b === O.id) && r.chance(0.6))) continue; const ratio = my / Math.max(0.5, strength(O)); if (ratio < 0.8) continue; let pw = 0.0043 * Math.min(2.2, ratio) * (has(pr, 'warlike') ? 2.4 : has(pr, 'cautious') || has(pr, 'idle') ? 0.35 : 1) * (R.type === 'horde' ? 1.5 : R.type === 'league' ? 0.6 : 1); const cause = casus(R, O, q); if (cause.k === 'quarrel') pw *= 0.6; if (!r.chance(pw)) continue; declare(R, O, cause); break; }
        }
        for (const W of wars.slice()) if (W.end === null) campaign(W);
      }
      function souls(n) { return A.chronicle.about(n); }
      function armies(x) { return A.chronicle.about(Math.max(100, x * 210)); }
      function pct(wet) { return Math.round(100 * clamp(1 + wet * 0.75, 0.2, 1.9) / 5) * 5; }
      function linkInfo(q) { // what stands between two towns, if anything with a name does
        if (!q) return {}; if (q.l.kind === 'lane') { const L = lanes[q.l.id], c = L.cells[L.cells.length >> 1]; let cape = null, bd = 60; for (const f of w.features) if (f.kind === 'cape') for (const i of L.cells) { const d = dist(X[i], Y[i], X[f.cell], Y[f.cell]); if (d < bd) { bd = d; cape = f; } } return { sea: true, cape, x: X[c], y: Y[c] }; }
        const R = roads[q.l.id], c = R.cells[R.cells.length >> 1], o = { x: X[c], y: Y[c] }; if (R.pass >= 0) { o.pass = w.features[R.pass]; o.x = o.pass.x; o.y = o.pass.y; } else if (R.cross >= 0) { o.river = w.features[R.cross]; o.x = X[R.crossCell]; o.y = Y[R.crossCell]; } else for (const f of w.features) if (['heath', 'steppe', 'wood', 'marsh', 'desert'].includes(f.kind) && f.cells.includes(c)) { o.field = f; break; }
        return o;
      }
      function casus(R, O, q) { // a reason, and it must be a true one
        const opt = []; for (const t of realmTowns(O)) { const lg = t.realmLog; for (let k = lg.length - 2; k >= 0; k--) if (lg[k][1] === R.id && year - lg[k + 1][0] < 120) { opt.push([5, { k: 'claim', town: t, ev: t.last.lost !== undefined ? t.last.lost : -1, since: lg[k + 1][0] }]); break; } }
        for (const t of realmTowns(R)) if (t.riverId !== undefined && w.rivers[t.riverId].feature !== undefined) for (const o of realmTowns(O)) if (o.riverId === t.riverId && o.sites.mouth && o.sites.mouth.river === t.riverId) { opt.push([4, { k: 'toll', town: o, up: t, river: w.features[w.rivers[t.riverId].feature] }]); break; }
        for (const z of q.links) if (z.to.mine && z.to.mine.left > 0) opt.push([3.4, { k: 'mine', town: z.to, metal: z.to.mine.kind, ev: z.to.mine.ev }]);
        const h = R.last.famine; if (h !== undefined && year - events[h].year < 4) { const g = realmTowns(O).sort((a, b) => b.field - a.field)[0]; opt.push([4, { k: 'grain', town: g, ev: h }]); }
        if (R.creed >= 0 && O.creed >= 0 && R.creed !== O.creed) opt.push([has(P(R.ruler), 'pious') ? 5 : 2, { k: 'creed', town: towns[O.capital], creed: H.creeds[R.creed], ev: H.creeds[R.creed].ev }]);
        if (R.kin && R.kin[O.id] !== undefined && P(O.ruler).regent) opt.push([5, { k: 'kin', town: towns[O.capital], ev: R.kin[O.id] }]);
        if (R.parentOf === O.id || O.parentOf === R.id) opt.push([4.5, { k: 'split', town: towns[O.capital], ev: O.parentOf === R.id ? O.rise : R.rise }]);
        const ps = q.links.find((z) => z.l.kind === 'road' && roads[z.l.id].pass >= 0); if (ps) opt.push([2.4, { k: 'pass', town: ps.to, pass: w.features[roads[ps.l.id].pass] }]);
        if (!opt.length) opt.push([1, { k: 'quarrel', town: q.links[0].to, link: q.links[0] }]);
        return r.weighted(opt, (z) => z[0])[1];
      }
      function declare(R, O, cause) {
        if (cause.k === 'quarrel') cause.thing = teller.quarrel(cause.link);
        const W = { id: wars.length, kind: 'war', a: R.id, b: O.id, from: year, end: null, cause, took: [], back: [], dead: 0, rounds: 0, aTired: 0, bTired: 0, holdOut: r.irange(3, 11) }; W.name = teller.warName(W, H); wars.push(W); const g = person({ people: R.people, home: R.capital, role: 'general', age: r.irange(30, 52), least: 2 }); for (let k = 0; k < 6 && g.name === P(R.ruler).name; k++) g.name = w.peoples[R.people].tongue.given(g.sex); W.ga = g.id;
        W.ev = ev('war', 3, { war: W, realm: R, other: O, by: P(R.ruler), general: g, cause, at: cause.town, why2: `${R.name.text} had ${souls(realmPop(R))} people in ${R.towns.length} ${R.towns.length === 1 ? 'town' : 'towns'}. ${O.name.text} had ${souls(realmPop(O))} in ${O.towns.length}.` }, [cause.ev, ...(cause.k === 'claim' ? [] : recent(R.last.lostwar, 40))]); g.known = W.ev; R.last.war = O.last.war = W.ev;
      }
      function campaign(W) {
        const A1 = realms[W.a], B1 = realms[W.b]; if (!alive(A1) || !alive(B1)) { W.end = year; W.why = 'fall'; return; }
        if (year === W.from) return; W.rounds++;
        const push = r.chance(clamp(0.62 - (W.aTired - W.bTired) * 0.5, 0.2, 0.85)), O = push ? A1 : B1, D = push ? B1 : A1, front = [];
        for (const t of realmTowns(O)) for (const l of t.links) { const q = towns[l.to]; if (q.end === null && q.realm === D.id) front.push({ from: t, to: q, l }); }
        if (!front.length) { peace(W, 'drift'); return; }
        const f = r.weighted(front, (z) => (z.to === W.cause.town ? 4 : 1) * (1 + z.to.pop / 5000) / guard(z.to) / (0.6 + z.l.cost / 200)), t = f.to, info = linkInfo(f); const hold = guard(t) * (info.pass ? 1.18 : info.river ? 1.08 : 1) * (info.sea ? 1.15 : 1);
        const so = strength(O) * r.range(0.6, 1.4), sd = strength(D) * 0.72 * hold * r.range(0.6, 1.4) + t.pop / 1600, win = so > sd, dead = Math.round((Math.min(so, sd) * r.range(26, 60)) + 60); W.dead += dead;
        const ao = biggest(O), ad = t; ao.pop = Math.max(200, ao.pop - dead * 0.45); ad.pop = Math.max(150, ad.pop - dead * 0.45);
        const g = P(W.ga), gd = g && g.died <= year && !g.gone; let fell = null; if (g && g.died > year && r.chance(0.09)) { g.died = year; g.how = 'battle'; g.gone = true; fell = g; }
        const tr = push ? 'bTired' : 'aTired', to = push ? 'aTired' : 'bTired';
        if (win) {
          const cap = D.capital === t.id, sack = has(P(O.ruler), 'cruel') || r.chance(0.22); if (sack) { const s = Math.round(t.pop * r.range(0.12, 0.36)); t.pop -= s; W.dead += s; t.wealth *= 0.45; t.last.sack = undefined; } else t.wealth *= 0.8;
          const before = t.realmLog.length > 1 && t.realmLog.some((z) => z[1] === O.id), heldFor = year - t.realmLog[t.realmLog.length - 1][0]; t.changes = (t.changes || 0) + 1; setRealm(t, O.id); (push ? W.took : W.back).push(t.id); W[tr] += 0.22 + (cap ? 0.3 : 0); W[to] += 0.07; D.stable -= cap ? 0.2 : 0.07; D.tired = Math.min(1, D.tired + 0.12); O.tired = Math.min(1, O.tired + 0.05); deed(O, 'won'); deed(D, 'lost');
          const e = ev('fell', cap || t.pop > 9000 ? 3 : 2, { war: W, town: t, realm: O, other: D, by: P(O.ruler), general: push && g && g.died > year ? g : null, dead, sack, cap, before, info, left: D.towns.length, fell, heldFor, changes: t.changes, why2: `${O.name.text} could put about ${armies(so)} in the field and ${D.name.text} about ${armies(sd)}, counting walls and ground.` }, [W.ev]); t.last.war = t.last.lost = t.last.blow = e; if (sack) t.last.sack = e; else t.last.siege = e; D.last.lost = e;
          if (!D.towns.length) { conquered(D, O, W, e); return; }
          if (cap) { if (D.towns.length <= 2 || D.stable < 0.3) { for (const q of realmTowns(D)) if (q.links.some((l) => towns[l.to].realm === O.id)) setRealm(q, O.id); if (!D.towns.length || r.chance(0.7)) { conquered(D, O, W, e); return; } } if (P(D.ruler).died > year && r.chance(0.3) && !P(D.ruler).regent) { P(D.ruler).died = year; P(D.ruler).how = 'battle'; P(D.ruler).howEv = e; } moveCapital(D, biggest(D), [e], 'taken'); }
          if (t === W.cause.town && push) W.done = true;
        } else {
          W[to] += 0.2; W[tr] += 0.08; O.tired = Math.min(1, O.tired + 0.1); D.tired = Math.min(1, D.tired + 0.05); O.stable -= 0.03;
          if (W.rounds < 3 || r.chance(0.55) || fell) { const e = ev('held2', 1, { war: W, town: t, realm: O, other: D, by: P(D.ruler), general: push && g && g.died > year ? g : null, dead, info, fell, why2: `${O.name.text} brought about ${armies(so)} against about ${armies(sd)}, counting walls and ground.` }, [W.ev]); t.last.siege = e; t.last.war = e; }
        }
        const go = (W.aTired + W.bTired) * 0.5; if (W.done && r.chance(0.7) || W.rounds >= W.holdOut || W.aTired > 0.85 || W.bTired > 0.85 || r.chance(go * 0.3)) peace(W);
      }
      function peace(W, drift) {
        W.end = year; const A1 = realms[W.a], B1 = realms[W.b], net = W.took.filter((i) => towns[i].realm === W.a).length - W.back.filter((i) => towns[i].realm === W.b).length; W.winner = net > 0 ? W.a : net < 0 ? W.b : -1; W.why = drift || 'peace'; W.net = net;
        A1.fought = B1.fought = year; const y = r.irange(12, 40); A1.truce[W.b] = B1.truce[W.a] = year + y; const at = towns[W.took.concat(W.back).find((i) => towns[i].end === null)] || W.cause.town; const kept = [...new Set(W.took.concat(W.back))].map((i) => towns[i]).filter((t) => t.end === null && t.realm === (W.winner));
        const e = ev('peace', 2, { war: W, realm: W.winner === W.b ? B1 : A1, other: W.winner === W.b ? A1 : B1, at: at.end === null ? at : towns[A1.capital], kept, drift, by: P(A1.ruler), truce: y }, [W.ev]); W.peace = e; A1.last.peace = B1.last.peace = e; if (W.winner >= 0) realms[W.winner === W.a ? W.b : W.a].last.lostwar = e;
      }
      function conquered(D, O, W, e) { for (const q of realmTowns(D)) setRealm(q, O.id); W.end = year; W.winner = O.id; W.why = 'conquest'; const p = P(D.ruler); if (p.died > year && r.chance(0.35)) { p.died = year; p.how = 'battle'; } W.peace = fall(D, 'conquest', [e], { other: O, war: W, fate: p.died === year ? 'dead' : r.pick(['exile', 'pension', 'monk']) }); O.stable -= 0.05; }

      function succession(R, p) {
        const z = R.rulers[R.rulers.length - 1]; z.to = year; epithet(R, z); const len = year - z.from, cap = towns[R.capital];
        const how = p.how || (R.stable < 0.35 && r.chance(0.3) ? 'murder' : age(p) > 68 ? 'old' : r.pick(['fever', 'fall', 'old', 'chill', 'feast', 'horse', 'stairs'])); p.how = how;
        const d = ev('death', how === 'murder' || how === 'battle' || len >= 38 ? 2 : how === 'plague' || len > 27 || len < 2 ? 1 : 0, { realm: R, by: p, len, how, at: cap }, p.howEv !== undefined ? [p.howEv] : []); R.last.death = d;
        if (how === 'murder') R.stable -= 0.15;
        if (R.type === 'league' || R.type === 'abbey') { const q = person({ people: cap.people, home: cap.id, role: 'ruler', age: r.irange(36, 60), least: 2 }); crown(R, q, !r.chance(0.35), 'elect', [d]); R.stable -= 0.03; return; }
        const kids = (p.kids || []).filter((k) => k.born <= year && k.dies > year);
        if (kids.length) {
          const k = kids[0], q = embody(R, p, k); q.house = p.house; const child = year - q.born < 15;
          if (child) { q.regent = true; z.next = 1; R.stable -= 0.16; crown(R, q, false, 'child', [d]); R.rulers[R.rulers.length - 1].child = true; } else crown(R, q, !r.chance(0.42), 'heir', [d]);
          // a second child with a second opinion
          const rival = kids.find((o, i) => i > 0 && year - o.born >= 17 && o.dies > year + 3); if (rival && R.towns.length >= 5 && r.chance((1 - R.stable) * 0.3 + (child ? 0.08 : 0))) splitRealm(R, embody(R, p, rival), 'rival', [d]);
          return;
        }
        // no heir: a marriage may come due
        const kin = R.kin ? Object.keys(R.kin).map(Number).filter((i) => alive(realms[i]) && !atWar(i, R.id) && neighbours(R).some((q) => q.realm === i)) : [];
        if (kin.length && r.chance(0.7)) { const O = realms[kin[0]], big = O.towns.length >= R.towns.length ? O : R, small = big === O ? R : O; if (small === R) { for (const t of realmTowns(R)) setRealm(t, O.id); O.stable -= 0.08; R.end = year; R.endWhy = 'union'; endWars(R); R.last.fall = ev('union', 3, { realm: O, other: R, by: P(O.ruler), dead: p, at: towns[O.capital] }, [d, R.kin[O.id]]); return; } }
        if (r.chance(0.45)) { const q = person({ people: cap.people, home: cap.id, role: 'ruler', age: r.irange(24, 48), least: 2, house: p.house }); q.cousin = p.id; R.stable -= 0.06; crown(R, q, false, 'cousin', [d]); return; }
        R.stable -= 0.2; const q = person({ people: cap.people, home: r.chance(0.5) ? cap.id : biggest(R).id, role: 'ruler', age: r.irange(28, 50), least: 3 }); q.house = q.home; 
        if (R.towns.length >= 5 && r.chance(0.26 - R.stable * 0.2)) { crown(R, q, true); const riv = person({ people: cap.people, home: cap.id, role: 'ruler', age: r.irange(27, 48), least: 5 }); riv.house = p.house; splitRealm(R, riv, 'noheir', [d]); } else crown(R, q, false, 'seize', [d]);
      }
      function endWars(R) { for (const W of wars) if (W.end === null && (W.a === R.id || W.b === R.id)) { W.end = year; W.why = 'fall'; W.winner = W.a === R.id ? W.b : W.a; } }
      function splitRealm(R, p, why, causes) {
        const cap = towns[R.capital], cand = realmTowns(R).filter((t) => t !== cap && !cap.links.some((l) => l.to === t.id && l.cost < 45)).sort((a, b) => b.pop - a.pop); if (!cand.length) return; const seat = cand[0], go = [];
        for (const t of realmTowns(R)) if (t !== cap && t !== seat && dist(t.x, t.y, seat.x, seat.y) < dist(t.x, t.y, cap.x, cap.y)) go.push(t); p.home = seat.id; const Q = newRealm(seat, R.type === 'horde' ? 'horde' : r.chance(0.6) ? 'kingdom' : 'duchy', p, why, causes, go); Q.parentOf = R.id; R.last.split = Q.rise; Q.other = R.id; R.stable = clamp(R.stable + 0.1, 0.2, 1); Q.truce[R.id] = R.truce[Q.id] = year + r.irange(2, 9); setOf(R);
      }
      function setOf(R) { if (!R.towns.includes(R.capital) && R.towns.length) R.capital = biggest(R).id; }
      function unrest(R) {
        const cap = towns[R.capital]; if (R.towns.length < 3 || R.stable > 0.62 || year - (R.uneasy || -99) < 14) return;
        for (const t of realmTowns(R)) {
          if (t === cap || t.pop < 900) continue; const dc = dist(t.x, t.y, cap.x, cap.y), alien = t.people !== R.people, hungry = recent(t.last.famine, 3).length > 0; const pr = (1 - R.stable) * (1 - R.stable) * 0.02 * (alien ? 2.1 : 0.8) * (0.4 + dc / 260) * (hungry ? 2 : 1) * (t.island ? 1.7 : 1) * (year - t.realmLog[t.realmLog.length - 1][0] < 12 ? 0.3 : 1); if (!r.chance(pr)) continue; R.uneasy = year;
          const group = [t]; for (const l of t.links) { const o = towns[l.to]; if (o.end === null && o.realm === R.id && o !== cap && o.people === t.people && r.chance(0.7)) group.push(o); }
          const p = person({ people: t.people, home: t.id, role: 'rebel', age: r.irange(24, 45), least: 6, house: t.id }); const s = group.reduce((q, o) => q + o.pop / 1000 * guard(o), 0) * 1.3, own = strength(R) * r.range(0.25, 0.95), why = hungry ? 'famine' : alien ? 'tongue' : wars.some((q) => q.end === null && (q.a === R.id || q.b === R.id)) ? 'levy' : dc > 200 ? 'far' : 'tax'; const cz = hungry ? [t.last.famine] : why === 'levy' ? [R.last.war] : recent(R.last.death, 6);
          if (s > own) { if (group.length >= 2 || t.pop > 4200) { const Q = newRealm(t, t.harbour && r.chance(0.4) ? 'league' : r.chance(0.7) ? 'kingdom' : 'duchy', p, 'revolt', cz, group.slice(1), why); Q.parentOf = R.id; Q.other = R.id; Q.why = why; R.last.split = Q.rise; Q.truce[R.id] = R.truce[Q.id] = year + r.irange(1, 7); } else { setRealm(t, -1); t.last.free = ev('free', 2, { town: t, realm: R, by: p, why, ruler: P(R.ruler), why2: unrestWhy(t, R) }, cz); } R.stable = Math.min(1, R.stable + 0.05); setOf(R); }
          else { const dead = Math.round(t.pop * r.range(0.03, 0.12)); t.pop -= dead; t.last.crush = t.last.blow = ev('crush', dead > 250 ? 2 : 1, { town: t, realm: R, by: p, why, dead, ruler: P(R.ruler), why2: unrestWhy(t, R) }, cz); p.died = Math.min(p.died, year + (r.chance(0.7) ? 0 : 3)); if (p.died === year) p.how = 'rope'; R.stable += 0.03; }
          return;
        }
      }
    }

    A.history = { run, siteKinds, saddle, YEARS };
  };
  (root.ATLAS_PARTS = root.ATLAS_PARTS || []).push(factory);
  factory(root.ATLAS = root.ATLAS || {});
  if (typeof module !== 'undefined') module.exports = root.ATLAS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
