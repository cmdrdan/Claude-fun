// Only stone: the page itself. What you drag, what happens when the wood goes, and who crosses.
(function () {
  'use strict';
  const $ = id => document.getElementById(id), S = Stone, LIST = Works.LIST, TEAMS = Works.TEAMS, clamp = S.clamp, mix = S.mix, body = document.body;
  const still = matchMedia('(prefers-reduced-motion: reduce)'), KEY = 'only-stone';
  let kept = { best: {}, p: {}, at: 0, seen: false }; try { const k = JSON.parse(localStorage.getItem(KEY)); if (k && typeof k === 'object' && k.best) kept = Object.assign(kept, k); } catch (e) { /* no memory, no harm */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch (e) { /* the same */ } };
  const canvas = $('paper'), far = document.createElement('canvas'), near = document.createElement('canvas'), chalk = new Chalk(canvas), G = { t: 0, phase: 'lay' };
  let v = null, dpr = 1, W = 0, H = 0, dirty = true;

  // --- setting up a bridge ------------------------------------------------------
  function open(i, how) {
    const q = LIST[i]; Object.assign(G, { i, q, stage: q.pier ? 1 : 0, p: Object.assign({}, q.start, how === 'fresh' ? null : kept.p[q.id]), chain: null, ghost: null, fall: null, team: TEAMS[q.team].map(o => Object.assign({ on: 'road' }, o)), lead: null, prev: null, tried: 0, moved: false, boatT: null });
    G.band = kept.seen || i > 1; const kinds = {}; for (const w of G.team) { w.n = kinds[w.who] = (kinds[w.who] || 0) + 1; } G.start = -q.gap / 2 - 1.1; G.lead = G.start; kept.at = i; save(); shape(); lay(); $('name').textContent = q.name; words(how !== 'fresh' && kept.p[q.id] && q.can.length ? 'This is your best one so far.' : q.say.start); foot(); size(); hush();
  }
  function shape() {
    const q = G.q; G.b = Works.make(q, G.p, G.stage); G.L = S.lay(G.b); G.bits = Scene.rubble(G.b, G.L, G.i + 3, clamp(q.gap / 26, 0.34, 0.62)); G.r = S.push(G.b, G.L, loads()); G.wood = woodFor(); G.trouble = Works.trouble(q, G.p, G.b, G.L); dirty = true;
  }
  const loads = () => G.lead === null || G.lead <= G.start ? [] : S.at(TEAMS[G.q.team], G.lead);
  const woodFor = () => { const A = G.b.arches, only = G.q.pier && G.stage === 2 ? [A[1]] : A; return only.map(a => Scene.beams(a, Math.min(a.l[1], a.r[1]))); };
  function lay() { phase('lay'); G.at = 0; G.laid = 0; G.fall = null; G.drop = null; }
  function phase(n) { G.phase = n; G.at = 0; if (n !== 'draw') { G.held = null; G.back = false; } body.dataset.phase = n; dirty = true; }
  const words = t => { $('note').textContent = t; };

  // --- the numbers at the bottom, and the buttons -----------------------------------
  const tonnes = x => x.toFixed(1) + ' tonnes', all = () => { if (G.q.pier && G.stage === 1) { const b = Works.make(G.q, G.p, 2); return S.lay(b).stone; } return G.L.stone; };
  const marks = (q, x) => x === undefined ? 0 : x <= q.goal[1] ? 3 : x <= q.goal[0] ? 2 : 1;
  const wedge = (full) => `<svg class="mark" viewBox="0 0 15 14" aria-hidden="true"><path d="M1 1.2h13l-2.6 11.6H3.6z" fill="${full ? '#93341d' : 'none'}" stroke="#1b2028" stroke-width="1.3"/></svg>`;
  const three = m => [1, 2, 3].map(i => wedge(i <= m)).join('');
  function foot() {
    const q = G.q, x = all(), best = kept.best[q.id], m = marks(q, best); $('tonnes').textContent = tonnes(x) + ' of stone';
    $('goal').innerHTML = best === undefined && !q.can.length ? '<span>Cut stone in this bridge</span>' : `<i>${three(m)}</i><span>${best === undefined ? 'First mark: it stands' : m === 3 ? 'Your best: ' + tonnes(best) : 'Next mark: under ' + tonnes(q.goal[m - 1])}</span>`;
    const ph = G.phase, go = $('go'), had = document.activeElement === go; go.hidden = ph === 'let' || ph === 'cross' || ph === 'fall'; go.textContent = ph === 'fell' ? 'Build it again' : ph === 'done' ? (G.i + 1 < LIST.length ? 'Next bridge' : 'All bridges') : ph === 'half' ? 'Build the second arch' : 'Take the wood away';
    $('again').hidden = !(ph === 'done' && q.can.length && marks(q, x) < 3); $('chain').hidden = !(ph === 'draw' && q.chain && G.stage < 2);
    // whoever uses the keyboard finds the big button again when it comes back
    if (had && go.hidden) G.keys = true; else if (G.keys && !go.hidden) { G.keys = false; if (document.activeElement === body) go.focus({ preventScroll: true }); }
  }
  function press() {
    if (G.phase === 'lay') { G.at = 9; frame(0); }
    if (G.phase === 'draw') { if (G.trouble) { words(Works.TROUBLE[G.trouble]); $('note').animate([{ opacity: 1 }, { opacity: 0.15 }, { opacity: 1 }], 380); return; } release(); } else if (G.phase === 'fell') { G.tried++; G.team.forEach(w => { w.on = 'road'; }); const under = G.lead > G.start && G.q.show !== 'lead'; G.lead = G.start; G.stage = G.q.pier ? 1 : 0; G.laidFrom = 0; G.band = true; if (!kept.seen) { kept.seen = true; save(); } shape(); lay(); words(under ? (G.q.pier ? Works.BOTH : Works.LEAD) : G.q.say.again || G.q.say.start); } else if (G.phase === 'half') { G.stage = 2; G.lead = G.start; shape(); G.laidFrom = 1; lay(); words(G.q.say.second); } else if (G.phase === 'done') { if (G.i + 1 < LIST.length) open(G.i + 1); else book(); }
    foot(); place();
  }
  function release() { G.lead = G.start; G.chain = null; G.r = S.push(G.b, G.L, []); G.prev = null; phase('let'); G.band = true; Sound.mallet(); foot(); }

  // --- taking the wood away ----------------------------------------------------------
  function world() {
    const q = G.q, A = G.L.arches, f = new Fall({ water: 0, splash: b => splash(b.x, clamp(b.r * 1.2, 0.15, 1)), knock: h => Sound.knock(h) }), bed = -1.9, F = 60;
    f.add([[-F, bed - 2], [F, bed - 2], [F, bed], [-F, bed]], { fixed: true });
    for (const s of [-1, 1]) {
      const e = s * q.gap / 2, a = s < 0 ? A[0] : A[A.length - 1], j = s < 0 ? a.joints[0] : a.joints[a.n], y = q.soft ? q.soft.foot : Math.min(j.a[1], j.b[1]) - 0.02, x = j.b[0]; if (G.q.pier && G.stage === 1 && s > 0) { f.add([[e, bed], [F, bed], [F, 4], [e, 4]], { fixed: true }); continue; }
      f.add([[e, -6], [s * F, -6], [s * F, y], [e, y]], { fixed: true });
      if (q.soft) { const o = e + s * (G.p.end + 0.45); f.add([[o, y], [s * F, y], [s * F, S.along(q.road, s * F)], [o, S.along(q.road, o)]], { fixed: true }); } else { f.add([j.a, j.b, [j.b[0], y - 0.5], [j.a[0], y - 0.5]], { fixed: true }); f.add([[x + s * 0.01, y - 1], [s * F, y - 1], [s * F, S.along(q.road, s * F)], [x + s * 0.01, S.along(q.road, x) - 0.02]], { fixed: true }); }
    }
    return f;
  }
  function dropWood(f) { G.wood.flat().forEach((e, i) => { const [p, q, w] = e, dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy) || 1, m = [-dy / d * w / 2, dx / d * w / 2]; const b = f.add([[p[0] - m[0], p[1] - m[1]], [q[0] - m[0], q[1] - m[1]], [q[0] + m[0], q[1] + m[1]], [p[0] + m[0], p[1] + m[1]]], { kind: 'wood', dens: 0.6, n: i, lie: Math.atan2(dy, dx) }); b.vy = -0.5; b.vx = Math.sin(i * 7.3) * 0.35; b.w = Math.sin(i * 3.1) * 0.9; }); }
  // Why it fell: the joint or the foot where the push needs the most room.
  function why(r) {
    if (!r.paths.length) return { kind: 'slip', at: [] }; let worst = null; for (const e of r.feet) if (!worst || e.use > worst.use) worst = { kind: e.pier !== undefined || (e.end !== undefined && G.b.ends[e.end].pier) ? 'pier' : 'end', use: e.use, foot: e };
    r.paths.forEach((P, i) => P.forEach(q => { if (!worst || q.use > worst.use + 0.02) worst = { kind: 'joint', use: q.use, q, arch: i, u: q.j / (P.length - 1) }; }));
    if (worst.kind === 'joint') { const P = r.paths[worst.arch], h = G.L.arches[worst.arch].joints[worst.q.j].h; worst.crush = Math.abs(worst.q.e) < h * 0.32; let sh = 0; P.forEach((q, j) => { const u = j / (P.length - 1), k = Math.abs(u - 0.5); if (k > 0.12 && k < 0.42 && Math.abs(q.e) > Math.abs(sh)) sh = q.e; }); worst.way = sh; worst.at = P.filter(q => q.use > worst.use * 0.93).map(q => q.p); } else worst.at = [[worst.foot.x, worst.foot.y]]; return worst;
  }
  function collapse() {
    const f = G.fall || (G.fall = world()), A = G.L.arches; G.why = why(G.r); G.ghost = { r: G.r, L: G.L, at: G.why.at || [] };
    A.forEach((a, i) => a.stones.forEach((s, k) => { f.add(s.poly, { kind: 'stone', n: k + i * 31, arch: i, k }); }));
    // The joints that asked for most room give way first; more follow until the arch really comes down.
    G.weak = []; G.r.paths.forEach((P, i) => { if (G.why.kind !== 'joint' || i === G.why.arch) P.forEach(q => G.weak.push({ i, k: clamp(q.j, 1, A[i].n - 2), use: q.use })); }); G.weak.sort((x, y) => y.use - x.use); G.failing = [...new Set(G.weak.map(w => w.i))]; G.next = 0; if (G.why.kind === 'joint') crush();
    for (const p of G.bits) f.add(p, { kind: 'bit', dens: 1.9 }); slabs().forEach((p, n) => f.add(p, { kind: 'slab', n }));
    piers().forEach((p, n) => f.add(p, { kind: 'stone', n: n + 7 })); G.b.ends.forEach((e, i) => { if (!e || !e.soft) return; const s = i ? 1 : -1, x = e.x, b = f.add([[x, e.foot], [x + s * e.w, e.foot], [x + s * e.w, e.top], [x, e.top]], { kind: 'end', n: i }); if (G.why.kind === 'end') { b.im = b.ii = 0; b.move = true; b.vx = s * 0.5; b.w = -s * 0.12; b.until = 1; } });
    if (G.why.kind === 'pier') for (const b of f.list) if (b.kind === 'stone' && b.n >= 7 && Math.abs(b.x) < 6 && b.y < 1.1) { const e = G.why.foot; if (Math.abs(b.x - e.x) < G.p.pier) b.vx = Math.sign(e.x - G.b.piers.concat(G.b.ends.filter(Boolean)).reduce((m, p) => Math.abs(p.x - e.x) < Math.abs(m - e.x) ? p.x : m, 99) || 1) * (b.y + 1.2) * 0.5; }
    phase('fall'); Sound.band(false); foot();
  }
  function crush() {
    const f = G.fall, w = G.weak.find(z => !G.weak.some(o => o.done && o.i === z.i && Math.abs(o.k - z.k) < 3) && !z.done); if (!w) return; w.done = true; const at = f.list.findIndex(b => b.kind === 'stone' && b.arch === w.i && b.k === w.k); if (at < 0) return;
    const b = f.list[at], c = [b.x, b.y], P = b.W.map(p => [p[0], p[1]]); f.list.splice(at, 1); f.sorted = null; for (let z = 0; z < P.length; z++) { const m = P[z], n = P[(z + 1) % P.length], sh = p => [c[0] + (p[0] - c[0]) * 0.74, c[1] + (p[1] - c[1]) * 0.74]; const e = f.add([[c[0] + (m[0] + n[0] - 2 * c[0]) * 0.03, c[1] + (m[1] + n[1] - 2 * c[1]) * 0.03], sh(m), sh(n)], { kind: 'stone', n: b.n + z, chip: true }); e.vx = b.vx; e.vy = b.vy; }
  }
  // Has the middle of every failing arch come down yet?
  const down = () => (G.failing || []).every(i => { const a = G.L.arches[i], c = (a.n - 1) / 2, b = G.fall.list.find(b => b.arch === i && Math.abs(b.k - c) < 2); return !b || b.y < a.stones[c].y - 0.6; });
  const slabs = () => { const q = G.q, a = G.L.arches, x0 = a[0].joints[0].b[0], A = a[a.length - 1], x1 = A.joints[A.n].b[0], n = Math.max(2, Math.round((x1 - x0) / 0.62)); return Array.from({ length: n }, (_, i) => { const l = mix(x0, x1, i / n), r = mix(x0, x1, (i + 1) / n) - 0.004, y = S.along(G.b.road, l), z = S.along(G.b.road, r); return [[l, y - 0.12], [r, z - 0.12], [r, z], [l, y]]; }); };
  function piers() { const out = [], P = G.b.piers.concat(G.b.ends.filter(e => e && e.pier).map(e => ({ x: e.x + e.w / 2, w: e.w, foot: e.foot, top: e.top }))); P.forEach(e => { const m = Math.max(3, Math.round((e.top - e.foot + 0.9) / 0.4)), bottom = -1.9, h = (e.top - bottom) / m; for (let j = 0; j < m; j++) { const y = bottom + j * h, s = j % 2 ? 0.56 : 0.38, x = e.x - e.w / 2; out.push([[x, y], [x + e.w * s, y], [x + e.w * s, y + h], [x, y + h]], [[x + e.w * s, y], [x + e.w, y], [x + e.w, y + h], [x + e.w * s, y + h]]); } }); return out; }
  const drops = []; function splash(x, v) { Sound.splash(v); if (still.matches) return; for (let i = 0; i < 3 + v * 6 && drops.length < 90; i++) drops.push({ x: x + (Math.random() - 0.5) * v, y: 0, vx: (Math.random() - 0.5) * 2.4 * v, vy: (1.4 + Math.random() * 3.4) * Math.sqrt(v), r: 0.02 + Math.random() * 0.05 }); }

  // --- time ----------------------------------------------------------------------------
  function frame(dt) {
    G.t += dt; G.at += dt; const q = G.q, ph = G.phase; let busy = false;
    if (ph === 'lay') { busy = true; const n = G.L.arches.reduce((m, a) => Math.max(m, a.n), 0), T = still.matches ? 0.01 : 0.35 + Math.min(1.5, n * 0.07), k = Math.floor(clamp(G.at / T, 0, 1) * (n / 2 + 1)); if (k > G.laid) { G.laid = k; if (k * 2 > n) Sound.key(); else Sound.clack(k); } if (G.at > T + 0.55) { G.laidFrom = 0; phase('draw'); place(); foot(); } }
    else if (ph === 'let') { busy = true; if (G.at > 0.62 && !G.fall) { G.fall = world(); dropWood(G.fall); if (!G.r.holds) { collapse(); } } if (G.at > (still.matches ? 0.8 : 1.9) && G.phase === 'let') { if (q.pier && G.stage === 1) { phase('half'); words(q.say.half); } else { phase('cross'); if (q.say.cross) words(q.say.cross); if (q.id === 'hill' || q.id === 'all') Sound.band(true); } foot(); } }
    else if (ph === 'cross') { busy = true; const team = TEAMS[q.team], tail = Math.min(...team.map(o => o.dx)), way = q.gap + 3 - tail, sp = clamp(way / (q.team === 'all' ? 24 : 9), 1.2, 3.2); G.lead += dt * sp; Sound.tick(); G.r = S.push(G.b, G.L, loads(), G.r); if (Math.floor(G.lead / 0.7) !== Math.floor((G.lead - dt * sp) / 0.7)) Sound.step(0.05); if (!G.r.holds) collapse(); else if (G.lead + tail > q.gap / 2 + 1.6) finish(); }
    else if (ph === 'fall') { busy = true; G.next += dt; if (G.next > 0.28 && !down()) { G.next = 0; crush(); } if (G.at > (still.matches ? 0.4 : 1.6) && (G.fall.calm > 0.3 || G.at > 5) && (down() || G.at > 9)) { phase('fell'); words(sayWhy()); foot(); } }
    if (G.fall) { for (const b of G.fall.list) if (b.until) { b.until -= dt; if (b.until <= 0) { b.vx = b.w = 0; b.move = false; b.until = 0; } } const moving = ph === 'fall' || ph === 'fell' || ph === 'let' || G.fall.list.some(b => b.kind === 'wood' && (b.age || 0) < 4); if (moving && (ph !== 'fell' || G.at < 12)) { if (still.matches && ph === 'fall') for (let i = 0; i < 6; i++) G.fall.run(0.05); else G.fall.run(dt); busy = true; } }
    if (ph === 'fall' || ph === 'fell') busy = swim(dt) || busy;
    if (drops.length) { busy = true; for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.vy -= 9.81 * dt; d.x += d.vx * dt; d.y += d.vy * dt; if (d.y < 0 && d.vy < 0) drops.splice(i, 1); } }
    if (G.back && ph === 'draw' && !G.held) { busy = true; G.lead = Math.max(G.start, G.lead - dt * 9); if (G.lead <= G.start) G.back = false; G.r = S.push(G.b, G.L, loads(), G.r); place(); }
    if (G.chain && G.chain.t < 3.2) { G.chain.t += dt; busy = true; } if (G.boatT !== null) { G.boatT += dt; busy = busy || G.boatT < 14; } if (q.boat && ph !== 'fell') busy = busy || !still.matches;
    if (busy) dirty = true;
  }
  function finish() {
    const q = G.q, x = all(), old = kept.best[q.id]; if (old === undefined || x < old) { kept.best[q.id] = x; kept.p[q.id] = Object.assign({}, G.p); } save(); G.r = S.push(G.b, G.L, []); phase('done'); Sound.band(false); Sound.done(); const m = marks(q, x); words(q.say.done + (q.can.length ? m === 3 ? ' And hardly a stone too many: three marks.' : '' : '')); if (q.boat) G.boatT = 0; foot();
  }
  // Those who were on the bridge fall in and swim. Nobody here is afraid of water.
  function swim(dt) {
    let busy = false; const g = G.q.gap / 2; G.team.forEach((w, i) => { const x = w.x === undefined ? G.lead + w.dx : w.x; w.x = x; if (w.on === 'road') { if (Math.abs(x) < g + 0.2) { w.on = 'air'; w.y = S.along(G.b.road, x); w.vy = 0; w.wait = 0.12 + (i % 3) * 0.07; } return; } busy = true;
      if (w.on === 'air') { w.wait -= dt; if (w.wait > 0) return; w.vy -= 9.81 * dt; w.y += w.vy * dt; if (w.y < DEEP(w)) { w.on = 'water'; splash(x, clamp(w.w * 0.4 + 0.3, 0.2, 1.4)); } } else { const y = DEEP(w) + Math.sin(G.t * 2 + i) * 0.03, sink = w.who === 'block' || w.who === 'sacks'; w.vy += ((sink ? -1.9 : y) - w.y) * 30 * dt; w.vy *= Math.exp(-5 * dt); w.y += w.vy * dt; if (!sink) { const to = (x < 0 ? -1 : 1) * (g - 0.9 - (i % 4) * 0.35); w.x += clamp(to - x, -0.5, 0.5) * dt; } } }); return busy;
  }
  const AHEAD = { goose: 0.4, ox: 1.4 };
  const TALL = { goose: 0.25, gosling: 0.05, sheep: 0.42, dog: 0.33, donkey: 0.8, ox: 0.95, hay: 0.95, elephant: 1.5, sacks: 0.7, block: 0.9 }, DEEP = w => -(TALL[w.who] || 1.15);
  function sayWhy() {
    const w = G.why, q = G.q, say = Works.WHY; let t; if (w.kind === 'pier') t = say.pier; else if (w.kind === 'end') t = say.end; else if (q.holes) t = say.holes; else if (w.kind === 'slip') t = say.slip; else if (w.crush) t = say.crush; else t = q.can.includes('f') || q.can.includes('fl') ? (w.way > 0 ? say.fuller : say.flatter) : say.left;
    const on = G.lead > -q.gap / 2; return (on ? say.under + ' ' : '') + t + (kept.seen ? '' : ' ' + say.cross) + ' ' + Works.advice(q, G.p, G.stage, G.lead > G.start ? G.lead : null) + (G.tried < 1 && on ? ' Everyone can swim.' : '');
  }

  // --- the picture -------------------------------------------------------------------------
  function size() {
    W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / (W * H))); for (const c of [canvas, far, near]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    const w = $('words').getBoundingClientRect(), f = $('foot').getBoundingClientRect(), wide = W > 760, low = H <= 480; v = Scene.view(W, H, G.q, { top: low ? Math.max(82, w.bottom) : wide ? Math.min(74, H * 0.12) : w.bottom + 8, bottom: wide ? 78 : H - f.top + 10 }); Scene.backdrop(far.getContext('2d'), v, dpr, G.q, G.i + 3); chalk.load(0, far); dirty = true; place();
  }
  const px = (x, y) => [v.x + x * v.k, v.y - y * v.k];
  function draw() {
    const g = near.getContext('2d'), k = v.k, line = 1 / k, q = G.q, ph = G.phase; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, near.width, near.height); g.setTransform(dpr * k, 0, 0, -dpr * k, dpr * v.x, dpr * v.y);
    const broken = ph === 'fall' || ph === 'fell', stands = !broken;
    if (q.boat && stands) { const T = G.boatT, x = T === null ? 0 : (T * 1.3 < 1 ? 0 : (T - 0.77) * 1.7); const mid = q.boat && G.b.arches[q.three ? 1 : 0].at, bx = ph === 'draw' || ph === 'lay' ? mid : T === null ? mid - 60 : -W / k / 2 - 3 + T * 2.1; if (ph === 'draw' || ph === 'lay' || T !== null) { g.save(); g.translate(bx, 0); Walkers.drawBoat(g, k, still.matches ? 0 : G.t, q.boat.h); g.restore(); } void x; }
    if (stands) {
      const wood = ph === 'lay' || ph === 'draw' || (ph === 'let' && !G.fall), sag = ph === 'let' ? Math.min(1, G.at / 0.6) * 0.09 : 0; g.save(); g.translate(0, -sag); if (wood) G.wood.forEach((B, n) => B.forEach((e, i) => Scene.beam(g, e[0], e[1], e[2], line, i + n))); g.restore();
      piers().forEach((p, i) => Scene.stone(g, p, i + 7, line)); G.b.ends.forEach((e, i) => { if (e && e.soft) block(g, e, i ? 1 : -1, line); });
      if (ph === 'lay') laying(g, line); else { Scene.fill(g, G.b, G.L, G.bits, line); G.L.arches.forEach((a, n) => a.stones.forEach((s, i) => Scene.stone(g, s.poly, i + n * 31, line))); gaps(g, line); const a = G.L.arches, A = a[a.length - 1], out = G.q.pier && G.stage === 1 ? 0 : 1.6; Scene.road(g, G.b, a[0].joints[0].b[0] - 1.6, A.joints[A.n].b[0] + out, line); }
    }
    if (G.fall) for (const b of G.fall.list) { if (b.im || b.move || b.kind) piece(g, b, line); }
    if (G.band && stands && ph !== 'lay' && G.r.paths.length) { const grow = ph === 'let' ? clamp((G.at - 0.7) / 0.9, 0, 1) : 1; if (grow > 0) Scene.band(g, G.r.paths.map(P => { const n = P.length, h = Math.max(1, Math.round(n / 2 * grow)), c = Math.floor(n / 2); return P.slice(Math.max(0, c - h), Math.min(n, c + h + 1)); }), line, G.L); if (!G.r.holds && ph === 'draw') crosses(g, why(G.r).at || [], line); }
    if (G.ghost && broken) { g.globalAlpha = 0.5; Scene.band(g, G.ghost.r.paths, line, G.ghost.L); g.globalAlpha = 1; crosses(g, G.ghost.at, line); }
    if (G.chain) chain(g, line);
    G.team.forEach(w => { const x = w.x !== undefined && broken ? w.x : G.lead + w.dx, y = w.on === 'road' || !broken ? S.along(G.b.road, x) : w.y, s = still.matches ? 0 : x; if (Math.abs(x) * k > W) return; const sl = (S.along(G.b.road, x + 0.4) - S.along(G.b.road, x - 0.4)) / 0.8; g.save(); g.translate(x, y); if (w.on === 'road' || !broken) g.rotate(Math.atan(sl)); Walkers.draw(g, k, w.who, w.on === 'water' ? G.t * 0.6 : s, w.n); g.restore(); });
    g.fillStyle = ch(0.95); for (const d of drops) { g.beginPath(); g.arc(d.x, d.y, d.r, 0, 7); g.fill(); }
    if (G.trouble && stands) blocked(g, line); chalk.load(1, near);
  }
  function block(g, e, s, line) { const n = Math.max(2, Math.round((e.top - e.foot) / 0.42)), h = (e.top - e.foot) / n, c = Math.max(1, Math.round(e.w / 0.8)); for (let j = 0; j < n; j++) for (let i = -1; i < c; i++) { const o = j % 2 ? 0.5 : 0, l = clamp((i + o) / c, 0, 1), r = clamp((i + 1 + o) / c, 0, 1); if (r - l < 0.02) continue; const y = e.foot + j * h; Scene.stone(g, [[e.x + s * l * e.w, y], [e.x + s * r * e.w, y], [e.x + s * r * e.w, y + h], [e.x + s * l * e.w, y + h]], i + j * 9, line); } }
  function piece(g, b, line) { if (b.kind === 'wood') { const c = b.W, gone = clamp(((b.age || 0) - 1.6) / 2.2, 0, 1); if (gone >= 1) return; g.globalAlpha = 1 - gone; Scene.path(g, c); g.fillStyle = ch(0.1 + 0.12 * ((b.n * 0.37) % 1), 0.02, 0.62); g.fill(); g.strokeStyle = ch(0, 0.9, 0.2); g.lineWidth = 1.2 * line; g.stroke(); g.globalAlpha = 1; } else if (b.kind === 'bit') Scene.pebble(g, b.W, line); else if (b.kind) Scene.stone(g, b.W, b.n, line, b.kind === 'slab' ? 1.1 : 1.7); }
  function laying(g, line) { const from = G.laidFrom || 0, T = 0.13; if (from) { const a = G.L.arches[0]; a.stones.forEach((s, i) => Scene.stone(g, s.poly, i, line)); } G.L.arches.forEach((a, n) => { if (n < from) return; const c = (a.n - 1) / 2, all = 0.35 + Math.min(1.5, a.n * 0.07), k = still.matches ? 99 : G.at / all * (a.n / 2 + 1); a.stones.forEach((s, i) => { const o = c - Math.abs(i - c), u = clamp((k - o) * 1.4, 0, 1); if (u <= 0) return; g.save(); g.translate(0, (1 - u) * (1 - u) * 0.9); Scene.stone(g, s.poly, i + n * 31, line); g.restore(); }); if (k > a.n / 2 + 1.2) { void T; } }); }
  // Where the push runs near one face, the joint opens a little at the other.
  function gaps(g, line) { if (G.phase !== 'cross' && G.phase !== 'done' && G.phase !== 'half' && !(G.phase === 'let' && G.fall)) return; g.strokeStyle = ch(0, 1); G.r.paths.forEach((P, i) => P.forEach(q => { const j = G.L.arches[i].joints[q.j], u = Math.abs(q.e) / j.h; if (u < 0.2) return; const p = q.e > 0 ? j.a : j.b, z = mix(0.2, 0.75, clamp((u - 0.2) * 3, 0, 1)); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(mix(p[0], (q.e > 0 ? j.b : j.a)[0], z), mix(p[1], (q.e > 0 ? j.b : j.a)[1], z)); g.lineWidth = (1 + 6 * clamp(u - 0.2, 0, 0.3) / 0.3) * line; g.stroke(); })); }
  // Where it gives way, or would: white crosses, so that nobody takes them for the rings you drag.
  function crosses(g, at, line) { const few = []; for (const p of at) if (!few.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < 46 * line)) few.push(p); const d = 9 * line; g.lineCap = 'round'; for (const p of few.slice(0, 5)) { g.beginPath(); for (const s of [-1, 1]) { g.moveTo(p[0] - d, p[1] - s * d); g.lineTo(p[0] + d, p[1] + s * d); } g.strokeStyle = ch(0, 1); g.lineWidth = 8 * line; g.stroke(); g.strokeStyle = ch(1); g.lineWidth = 4 * line; g.stroke(); } g.lineCap = 'butt'; }
  function blocked(g, line) { const q = G.q; if (G.trouble === 'boat') { const a = G.b.arches[q.three ? 1 : 0], w = q.boat.w * 0.45 / 2 + 0.2; Scene.path(g, [[a.at - w, q.boat.h - 0.5], [a.at + w, q.boat.h - 0.5], [a.at + w, q.boat.h], [a.at - w, q.boat.h]]); g.strokeStyle = ch(0, 0, 1); g.lineWidth = 3 * line; g.stroke(); } else for (const a of G.L.arches) for (const j of a.joints) if (Math.abs(j.b[0]) < q.gap / 2 && j.b[1] > S.along(q.road, j.b[0]) - 0.1) { g.beginPath(); g.arc(j.b[0], j.b[1], 7 * line, 0, 7); g.fillStyle = ch(0, 0, 1); g.fill(); } }
  // A chain can only be pulled, stone can only be pushed: turned upside down, one is the shape of the other.
  function chain(g, line) { const c = G.chain, t = c.t, turn = t < 1.5 ? 0 : clamp((t - 1.5) / 1.1, 0, 1), e = turn * turn * (3 - 2 * turn), f = Math.cos(Math.PI * (1 - e)), sway = Math.sin(t * 6) * Math.exp(-t * 2.2) * 0.22, drop = clamp(t / 0.35, 0, 1); c.lines.forEach(P => { const a = P[0], b = P[P.length - 1]; P.forEach((p, i) => { const u = i / (P.length - 1), base = mix(a[1], b[1], u), h = p[1] - base, x = p[0] + sway * Math.sin(Math.PI * u) * (1 - e), y = base + h * f * drop; g.save(); g.translate(x, y); g.beginPath(); g.ellipse(0, 0, 4.6 * line, 2.6 * line, i * 1.3, 0, 7); g.strokeStyle = ch(0, 1); g.lineWidth = 4 * line; g.stroke(); g.strokeStyle = ch(1); g.lineWidth = 2 * line; g.stroke(); g.restore(); }); }); }

  // --- things to drag -------------------------------------------------------------------------
  const cm = x => Math.round(x * 100) + ' cm', met = x => x.toFixed(1) + ' m';
  // On a small page a ring moves less than the finger (fine), or a good shape would lie between two pixels.
  function list() {
    const q = G.q, p = G.p, out = [], A = G.L.arches, a = G.b.arches[q.three ? 1 : 0], can = n => q.can.includes(n), fine = Math.min(1, v.k / 40); if (G.phase !== 'draw') return out;
    if (q.gap && !(q.pier && G.stage === 1)) { const x = G.lead + (AHEAD[G.team[0].who] || 0.35); out.push({ id: 'lead', x, y: S.along(q.road, x), ox: 30, oy: -30, arrows: 'x', name: 'Lead them over', value: G.lead > G.start + 0.05 ? met(G.lead - G.start) : '', step: 0.4, up: true, move: (dx) => { G.lead = clamp(G.lead + dx, G.start, q.gap / 2 - Math.min(...G.team.map(o => o.dx)) + 1); G.back = false; G.r = S.push(G.b, G.L, loads(), G.r); dirty = true; }, end: () => { G.back = true; } }); }
    if (G.stage === 2) return out.filter(o => o.id === 'lead');
    if (can('top')) out.push({ id: 'top', x: a.at, y: p.top, oy: 46, arrows: can('at') ? 'xy' : 'y', name: can('at') ? 'Top of the arch' : 'Height', value: met(p.top), step: 0.05, move: (dx, dy, key) => { const s = key ? 1 : fine; set('top', p.top + dy * s); if (can('at')) set('at', p.at + dx * s); } });
    const slim = !q.three && (a.r[0] - a.l[0]) * v.k < 230;
    const S1 = (s, key) => { const n = 0.2, at = f => { const c = Object.assign({}, q.three ? G.b.arches[s < 0 ? 0 : 2] : a, { fl: f, fr: f }), P = S.under(c, 40); return P[s < 0 ? Math.round(80 * n) : 80 - Math.round(80 * n)]; }, f = p[key], u = at(f), z = at(f + 0.15), dx = z[0] - u[0], dy = z[1] - u[1], d = Math.hypot(dx, dy) || 1e-3; out.push({ id: key + s, x: u[0], y: u[1], ox: slim ? 0 : q.three ? -s * 16 : -s * 30, oy: 34, arrows: s < 0 ? 'l' : 'r', name: 'Shoulder', value: f > 0.75 ? 'full' : f > 0.25 ? 'round' : f > -0.25 ? 'flat' : 'straight', step: 0.02, move: (mx, my, key2) => { set(key, f0(key) + (key2 ? mx + my : (mx * dx + my * dy) / d * Math.min(0.15 / d, 0.012 * v.k))); } }); };
    const f0 = k => G.p[k]; if (can('f')) { S1(-1, 'f'); if (!slim) S1(1, 'f'); } if (can('fl')) { S1(-1, 'fl'); S1(1, 'fr'); }
    if (can('t')) { const top = S.along(q.road, a.at); out.push({ id: 'tc', x: a.at, y: top, oy: -30, arrows: 'y', name: 'Thickness at the top', value: cm(p.tc), step: 0.01, up: true, move: (dx, dy, key) => set('tc', p.tc + dy * (key ? 1 : v.k * 0.0028)) }); const j = A[0].joints[0]; out.push({ id: 'tf', x: j.b[0], y: j.b[1], ox: -34, oy: q.three ? 46 : q.pier ? 40 : 6, arrows: 'x', name: 'Thickness at the foot', value: cm(p.tf), step: 0.01, move: (dx, dy, key) => set('tf', p.tf + (key ? dx + dy : -dx * v.k * 0.0028)) }); }
    if (can('end')) { const e = G.b.ends[1]; out.push({ id: 'end', x: e.x + e.w, y: (e.foot + e.top) / 2, ox: 26, arrows: 'x', name: 'Width of the blocks', value: met(p.end), step: 0.05, move: (dx, dy, key) => set('end', p.end + (key ? dx + dy : dx * fine)) }); }
    if (can('pier')) { const e = G.b.piers[1] || G.b.piers[0] || { x: 0, w: p.pier }; out.push({ id: 'pier', x: e.x + p.pier / 2, y: q.three ? -0.6 : 0.35, ox: q.three ? 14 : 28, oy: q.three ? 20 : 0, arrows: 'x', name: 'Width of the pier', value: met(p.pier), step: 0.05, move: (dx, dy, key) => set('pier', p.pier + (key ? dx + dy : dx * fine)) }); }
    if (can('holes')) for (const s of [-1, 1]) { const o = G.b.holes[s < 0 ? 0 : 1], x = s * q.gap / 2 * 0.74, y = o ? o.y : S.along(q.road, x) - 1.6; out.push({ id: 'hole' + s, x, y, arrows: 'o', name: 'Hole in the shoulder', value: p.holes > 0.05 ? met(p.holes * 2) + ' wide' : 'none', step: 0.05, move: (dx, dy, key) => set('holes', p.holes + (key ? dx + dy : (dx * s + dy) * v.k * 0.008)) }); }
    return out;
  }
  function set(k, x) { const q = G.q; G.p[k] = Works.keep(q, k, x); G.moved = true; shape(); foot(); if (G.trouble) words(Works.TROUBLE[G.trouble]); else if (G.wasTrouble) words(q.say.again || q.say.start); G.wasTrouble = G.trouble; }
  const ARROWS = { y: 'M24 12v24M19.5 16.5 24 12l4.5 4.5M19.5 31.5 24 36l4.5-4.5', x: 'M12 24h24M16.5 19.5 12 24l4.5 4.5M31.5 19.5 36 24l-4.5 4.5', l: 'M15.5 15.5l17 17M15.5 22v-6.5H22M26 32.5h6.5V26', r: 'M32.5 15.5l-17 17M32.5 22v-6.5H26M22 32.5h-6.5V26', xy: 'M24 13v22M13 24h22M21 16l3-3 3 3M21 32l3 3 3-3M16 21l-3 3 3 3M32 21l3 3-3 3', o: 'M24 19a5 5 0 1 0 .01 0M13 24h2.5M32.500 24H35M24 13v2.500M24 32.500V35' }, made = new Map();
  function place() {
    const L = v ? list() : [], box = $('grips'); box.classList.toggle('leading', G.held === 'lead'); const ids = new Set(L.map(o => o.id)); for (const [id, e] of made) if (!ids.has(id)) { e.remove(); made.delete(id); }
    for (const o of L) {
      let e = made.get(o.id); if (!e) { e = document.createElement('button'); e.type = 'button'; e.className = 'grip'; e.setAttribute('role', 'slider'); e.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true"><circle class="disc" cx="24" cy="24" r="17"/><path d="${ARROWS[o.arrows]}"/></svg><span></span>`; box.appendChild(e); made.set(o.id, e); hold(e); }
      if (e.arrows !== o.arrows) { e.arrows = o.arrows; e.querySelector('path').setAttribute('d', ARROWS[o.arrows]); }
      e.o = o; const [x, y] = px(o.x, o.y), X = clamp(x + (o.ox || 0), 26, W - 26), Y = clamp(y + (o.oy || 0), 30, H - 30); e.style.left = X + 'px'; e.style.top = Y + 'px'; e.classList.toggle('up', !!o.up); e.classList.toggle('ahead', o.id === 'lead' && G.lead > G.start && X < W - 170); e.classList.toggle('lt', X < 96); e.classList.toggle('rt', X > W - 96); e.querySelector('span').textContent = o.name + (o.value ? ': ' + o.value : ''); e.setAttribute('aria-label', o.name); e.setAttribute('aria-valuetext', o.value || 'at the start'); e.setAttribute('aria-valuenow', '0'); e.classList.toggle('new', !G.moved && G.q.show === o.id.replace(/-?1$/, '') && !/-1$/.test(o.id) || (!G.moved && G.q.show === 'f' && o.id === 'f-1' && !ids.has('f1')));
    }
  }
  function hold(e) {
    let last = null; e.addEventListener('pointerdown', ev => { if (ev.button) return; ev.preventDefault(); e.focus({ preventScroll: true }); try { e.setPointerCapture(ev.pointerId); } catch (x) { /* fine */ } last = [ev.clientX, ev.clientY]; G.held = e.o.id; e.classList.add('held'); });
    e.addEventListener('pointermove', ev => { if (!last) return; const dx = (ev.clientX - last[0]) / v.k, dy = -(ev.clientY - last[1]) / v.k; last = [ev.clientX, ev.clientY]; if (dx || dy) { e.o.move(dx, dy); place(); } });
    const end = () => { if (!last) return; last = null; G.held = null; e.classList.remove('held'); if (e.o.end) e.o.end(); place(); }; e.addEventListener('pointerup', end); e.addEventListener('pointercancel', end); e.addEventListener('lostpointercapture', end);
    e.addEventListener('keydown', ev => { const s = e.o.step * (ev.shiftKey ? 5 : 1), k = { ArrowUp: [0, s], ArrowDown: [0, -s], ArrowRight: [s, 0], ArrowLeft: [-s, 0] }[ev.key]; if (!k) return; ev.preventDefault(); e.o.move(k[0], k[1], true); place(); }); e.addEventListener('blur', () => { if (e.o.end && !last) e.o.end(); });
  }

  // --- the list of bridges ----------------------------------------------------------------------
  function book() {
    const rows = $('rows'); rows.innerHTML = ''; LIST.forEach((q, i) => { const li = document.createElement('li'), b = document.createElement('button'), x = kept.best[q.id], m = marks(q, x), br = Works.make(q, Object.assign({}, q.start, kept.p[q.id]), 2), k = 60 / (q.gap * 1.25); b.type = 'button'; b.setAttribute('aria-current', String(i === G.i));
      const d = br.arches.map(a => { const c = S.cut(a, 0.6).joints, P = c.map(j => j.a).concat(c.map(j => j.b).reverse()); return 'M' + P.map(p => (31 + p[0] * k).toFixed(1) + ' ' + (31 - p[1] * k).toFixed(1)).join('L') + 'z'; }).join(''); b.innerHTML = `<svg viewBox="0 0 62 34" aria-hidden="true"><path d="M0 31h62" stroke="#1b2028"/><path d="${d}" fill="${x === undefined ? 'none' : '#fff'}" stroke="#1b2028" stroke-width="1.1"/></svg><b></b><small></small>`; b.querySelector('b').textContent = q.name.replace(/^The /, '').replace(/^./, c => c.toUpperCase()); const s = b.querySelector('small'); s.innerHTML = x === undefined ? 'Not built yet' : three(m) + ' ' + tonnes(x); b.onclick = () => { $('book').close(); Sound.band(false); open(i); }; li.appendChild(b); rows.appendChild(li); });
    $('how').innerHTML = Works.HOW.map(t => `<p>${t}</p>`).join(''); if (!$('book').open) $('book').showModal();
  }

  // --- wiring ------------------------------------------------------------------------------------
  // A quick second tap must not take the wood away from a bridge nobody has looked at yet.
  let quiet = 0; function hush() { quiet = performance.now() + 600; }
  $('go').onclick = () => { if (performance.now() < quiet) return; hush(); press(); }; $('again').onclick = () => { hush(); G.lead = G.start; G.fall = null; G.stage = G.q.pier ? 1 : 0; G.boatT = null; shape(); lay(); words(G.q.say.less || Works.LESS); foot(); }; $('list').onclick = book; $('shut').onclick = () => $('book').close(); $('book').onclick = e => { if (e.target === $('book')) $('book').close(); };
  $('chain').onclick = () => { G.chain = { t: still.matches ? 9 : 0, lines: S.chains(G.b, G.L) }; words(G.q.holes ? Works.CHAINED : Works.CHAIN); dirty = true; }; $('sound').onclick = e => { Sound.set(!Sound.on); e.currentTarget.setAttribute('aria-pressed', String(Sound.on)); e.currentTarget.textContent = Sound.on ? 'Sound is on' : 'Sound'; };
  let resize = 0; addEventListener('resize', () => { cancelAnimationFrame(resize); resize = requestAnimationFrame(() => { if (G.q) size(); }); });
  if (!chalk.ok) { body.dataset.phase = 'none'; $('name').textContent = 'Only stone'; words('This page draws with WebGL 2, and this browser does not offer that. A current version of Chrome, Edge, Firefox or Safari will do.'); $('foot').hidden = true; $('corner').hidden = true; return; }
  $('book').addEventListener('close', () => { dirty = true; });
  chalk.again = () => { chalk.load(0, far); dirty = true; };
  let then = 0; const tick = now => { requestAnimationFrame(tick); const dt = Math.min(0.05, (now - then) / 1000 || 0); then = now; if (document.hidden || !v) return; const talk = $('book').open; if (!talk) frame(dt); if (dirty) { draw(); dirty = false; } else if (talk || still.matches) return; chalk.paint({ dpr, level: v.y, time: G.t, calm: still.matches }); };
  document.addEventListener('visibilitychange', () => { then = performance.now(); if (document.hidden) Sound.quiet(); });
  open(clamp(kept.at | 0, 0, LIST.length - 1)); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => size()); requestAnimationFrame(tick);
  window.stonegame = { G, open, press, frame, draw, chalk, shape, set, size, kept, place, foot, list, view: () => v };
})();
