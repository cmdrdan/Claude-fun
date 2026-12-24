/* First plough out: the stage. Holds one village in the picture and moves
   everything in it: the plough and its blade, the bus, smoke, falling snow, the
   fox, the neighbours, and the coming of day. It is told which street to drive
   and which move to take back; it knows nothing about winning. */
(function () {
  'use strict';
  const Core = globalThis.PloughCore, Scene = globalThis.PloughScene, Sprites = globalThis.PloughSprites, Print = globalThis.PloughPrint;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };

  /* ---------- ink for each hour ---------- */
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const HOURS = [
    { at: 0, paper: '#dbe3ea', wash: '#7f90a4', shade: '#98abc0', deep: '#5f738c', ink: '#1a1d25', water: '#26374e', skyTop: '#14171f', skyLow: '#3b4859', tint: [0.86, 0.90, 0.955], washAmt: 0.80, sunUp: 0, moon: 1 },
    { at: 0.62, paper: '#e2e7ea', wash: '#8d9bae', shade: '#a2b1c6', deep: '#677994', ink: '#1c1f28', water: '#2c4059', skyTop: '#232a39', skyLow: '#77839a', tint: [0.89, 0.92, 0.95], washAmt: 0.72, sunUp: 0, moon: 0.62 },
    { at: 1, paper: '#f1efe9', wash: '#a197a6', shade: '#b0b8cf', deep: '#7584a3', ink: '#21232c', water: '#35506c', skyTop: '#4c5a78', skyLow: '#e59a6e', tint: [0.985, 0.965, 0.94], washAmt: 0.75, sunUp: 0.12, moon: 0 },
    { at: 1.18, paper: '#f8f5ee', wash: '#b3a7ab', shade: '#bcc5da', deep: '#8190ae', ink: '#23262e', water: '#3f6180', skyTop: '#7f93ad', skyLow: '#f3c39a', tint: [1.0, 0.985, 0.96], washAmt: 0.68, sunUp: 0.8, moon: 0 },
    { at: 1.6, paper: '#fbfaf5', wash: '#c4cdd4', shade: '#bccbdd', deep: '#8598b2', ink: '#24272f', water: '#46708f', skyTop: '#93b1c6', skyLow: '#e6e3cf', tint: [1.01, 1.005, 0.99], washAmt: 0.5, sunUp: 1, moon: 0 },
  ];
  for (const h of HOURS) for (const k of ['paper', 'wash', 'shade', 'deep', 'ink', 'water', 'skyTop', 'skyLow']) h[k] = rgb(h[k]);
  const MARGIN = rgb('#eceeec'), SUN = rgb('#cf4a2c'), WARM = rgb('#ffd68a');
  /* No two nights are the same blue. Each is a pull towards another ink: night first, then dawn. */
  const NIGHTS = [
    { n: [1, 1, 1], d: [1, 1, 1] },                                  // slate, and an orange dawn
    { n: [0.90, 1.03, 1.02], d: [1.02, 0.97, 0.93] },                // pine smoke
    { n: [1.07, 0.98, 1.09], d: [1.0, 0.95, 1.08] },                 // plum, and a rose dawn
    { n: [0.88, 0.97, 1.13], d: [1.03, 1.02, 0.90] },                // deep indigo, and a yellow dawn
    { n: [1.05, 1.02, 0.96], d: [0.97, 0.99, 1.04] },                // lamp black
  ];
  function hour(t, mood) {
    t = clamp(t, 0, 1.6);
    let i = 1; while (i < HOURS.length - 1 && HOURS[i].at < t) i++;
    const a = HOURS[i - 1], b = HOURS[i], f = clamp((t - a.at) / (b.at - a.at), 0, 1), out = {};
    for (const k in a) out[k] = Array.isArray(a[k]) ? a[k].map((v, j) => mix(v, b[k][j], f)) : mix(a[k], b[k], f);
    if (mood) { const w = clamp((t - 0.5) / 0.6, 0, 1), m = [0, 1, 2].map(j => mix(mood.n[j], mood.d[j], w) * 1); for (const [k, much] of [['wash', 1], ['shade', 1], ['deep', 1], ['water', 1], ['skyTop', 1.5], ['skyLow', 1.3], ['paper', 0.18], ['tint', 0.25]]) out[k] = out[k].map((v, j) => clamp(v * (1 + (m[j] - 1) * much), 0, 1.02)); }
    out.margin = MARGIN; out.sun = SUN; out.warm = WARM;
    out.light = [mix(-0.55, -0.62, f), 0.12];
    return out;
  }

  /* ---------- the paths a plough drives ---------- */
  const STEP = 0.035, BASE = 0.19, REACH = 0.13;

  function create(canvas, hooks) {
    const st = {
      print: null, scene: null, v: null, items: [], W: 0, H: 0, dpr: 1,
      records: [], pending: [], rewind: 0, front: { x: 0, y: 0 }, rear: { x: 0, y: 0 }, speed: 0, blade: 1, blinkT: 0,
      dawn: 0, dawnGoal: 0, show: 0, showGoal: 1, time: 0, quiet: false, chunks: [], puffs: [], flakes: [], folk: [], fox: null, bus: null,
      groundRect: 'all', busy: false, seed: 1, over: false,
    };
    st.print = Print.create(canvas);
    if (!st.print) st.print = globalThis.PloughPlain.create(canvas);

    /* The graphics card can forget everything; print it all again. */
    function press() { if (st.print.setup) st.print.setup(); const { W, H, dpr } = st; st.W = 0; resize(W, H, dpr); }

    /* ---------- opening a village ---------- */
    function open(v, seed) {
      st.v = v; st.seed = seed >>> 0;
      st.records = []; st.pending = []; st.rewind = 0; st.backing = false; st.speed = 0; st.dawn = 0; st.dawnGoal = 0; st.over = false; st.awake = 0; st.sleepIn = 0; st.overFor = 0;
      st.chunks = []; st.puffs = []; st.folk = []; st.fox = null; st.hint = null; st.kept = {};
      const pick = Core.random(st.seed + 404); st.mood = NIGHTS[v.id ? [0, 3, 1, 2, 4][(v.id - 1) % 5] : pick.int(5)]; st.moonAt = 0.12 + pick() * 0.2; st.sunAt = 0.66 + pick() * 0.2; if (pick() < 0.4) { st.moonAt = 1 - st.moonAt; st.sunAt = 1 - st.sunAt; }
      const d = v.nodes[v.depots[0]];
      build();
      const garage = st.items.find(i => i.kind === 'depot');
      const dx = garage.x - d.x, dy = garage.y - d.y, l = Math.hypot(dx, dy) || 1;
      st.garage = { x: garage.x, y: garage.y, ux: dx / l, uy: dy / l };
      st.front = { x: d.x + dx / l * 0.34, y: d.y + dy / l * 0.34 }; st.rear = { x: st.front.x + dx / l * BASE, y: st.front.y + dy / l * BASE };
      st.leaving = 1; st.show = st.quiet ? 1 : 0;
      drawPlough(true);
      placeBus();
    }

    function build() {
      const { v, W, H } = st;
      st.scene = Scene.create(v, W, H, st.seed);
      st.items = Scene.furnish(st.scene, st.seed);
      st.marksOf = {};
      const art = Sprites.sheet(st.items, st.scene.view, st.dpr, canvasOf, st.print.maxTexture);
      st.spots = art.spots;
      st.print.sheet(art.ink, art.glow);
      st.print.back(backdrop());
      st.print.land(st.scene, marks());
      // red snow poles: one for each measure of fuel
      st.poles = [];
      v.streets.forEach((s, i) => {
        const line = st.scene.lines[i], n = s.cost;
        const at = f => { const q = f * (line.length - 1), a = Math.min(line.length - 2, Math.floor(q)), r = q - a; return { x: mix(line[a].x, line[a + 1].x, r), y: mix(line[a].y, line[a + 1].y, r), dx: line[a + 1].x - line[a].x, dy: line[a + 1].y - line[a].y }; };
        let best = 1, room = -9;
        for (const side of [1, -1]) { let r = 0; for (let k = 0; k < n; k++) { const p = at((k + 0.5) / n), l = Math.hypot(p.dx, p.dy), o = (st.scene.half[i] + 0.045) * side; r += Math.min(0.08, st.scene.roadAt(p.x - p.dy / l * o, p.y + p.dx / l * o)) + (p.dx * side < 0 ? 0.012 : 0); } if (r > room) { room = r; best = side; } }
        for (let k = 0; k < n; k++) { const p = at((k + 0.5) / n), l = Math.hypot(p.dx, p.dy), o = (st.scene.half[i] + 0.045) * best; st.poles.push({ x: p.x - p.dy / l * o, y: p.y + p.dx / l * o, street: i }); }
      });
      // neighbours wake at their own hours; the baker is up before anyone
      const rnd = Core.random(st.seed + 5), homes = st.items.filter(i => ['farm', 'shop', 'store', 'bath'].includes(i.kind));
      rnd.shuffle(homes).forEach((h, i) => { h.turn2 = i; h.wakes = 1; h.lit = 0; });          // the order in which lamps go on
      for (const i of st.items) if (i.kind === 'bakery' || i.kind === 'depot') { i.wakes = -1; i.lit = 1; } else if (i.kind === 'hut' || i.kind === 'lantern' || i.kind === 'tower') { i.wakes = -1; i.lit = 1; }
      st.smokers = homes.filter((_, i) => i % 3 === 0).concat(st.items.filter(i => i.kind === 'bakery'));
      // the falling snow
      const count = Math.round(clamp(st.W * st.H / 5200, 40, 230));
      st.flakes = Array.from({ length: count }, () => ({ x: rnd() * st.W, y: rnd() * st.H, z: 0.35 + rnd() * rnd() * 0.9, p: rnd() * 6.28, k: rnd.int(3) }));
      st.groundRect = 'all';
    }

    /* ---------- the far mountains, painted once ---------- */
    function backdrop() {
      const { view } = st.scene, d = st.dpr, w = Math.round(st.W * d), hSky = view.sky * d, h = Math.round(hSky * 1.18), c = canvasOf(w, h), g = c.getContext('2d');
      const rnd = Core.random(st.seed + 99), col = Sprites.colors, n1 = (x, s) => Scene.noise(x, 3.3, st.seed + s);
      st.backH = h / d;
      const unit = hSky;
      const ridge = (base, amp, peaks, rough, s) => x => {
        let y = 0; for (const [px, ph, pw] of peaks) y = Math.max(y, ph * Math.max(0, 1 - Math.pow(Math.abs(x - px) / pw, 1.12)));
        return base - (y + (n1(x / unit * 2.2, s) - 0.5) * 0.10 + (n1(x / unit * 9, s + 1) - 0.5) * rough) * unit * amp;
      };
      // the big one stands in a different place over every village
      const mx = w * (0.28 + rnd() * 0.36), far = ridge(hSky * 0.98, 1, [[mx, 0.70, unit * 1.75], [mx + unit * (0.5 + rnd() * 0.5), 0.52, unit * 1.3], [mx - unit * (1.7 + rnd()), 0.3, unit * 1.6], [mx + unit * (2.6 + rnd()), 0.34, unit * 1.9]], 0.035, 11);
      const fill = (f, color) => { g.fillStyle = color; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 3) g.lineTo(x, f(x)); g.lineTo(w, h); g.closePath(); g.fill(); };
      fill(far, col.SNOW);
      // gullies: long cuts running down from the ridge, shaded on the right
      for (let i = 0; i < w / unit * 15; i++) {
        const x = rnd() * w, y = far(x), side = (far(x + 6) - far(x - 6)) > 0 ? 1 : -1, len = (0.10 + rnd() * 0.30) * unit, wd = (0.02 + rnd() * 0.06) * unit;
        if (hSky - y < unit * 0.12) continue;
        g.fillStyle = side > 0 ? col.SHADE : rnd() < 0.3 ? col.SHADE : col.SNOW;
        g.beginPath(); g.moveTo(x, y + 1); g.lineTo(x + side * len * 0.55 + wd, y + len); g.lineTo(x + side * len * 0.42, y + len * 0.72); g.lineTo(x + side * len * 0.40 - wd * 0.6, y + len * 0.95); g.closePath(); g.fill();
      }
      g.strokeStyle = col.DEEP; g.lineCap = 'round';
      for (let i = 0; i < w / unit * 16; i++) { const x = rnd() * w, y = far(x) + rnd() * unit * 0.35, s = (far(x + 6) - far(x - 6)) > 0 ? 1 : -1, l = unit * (0.02 + rnd() * 0.05); g.lineWidth = Math.max(1, unit * 0.007 * (0.5 + rnd())); g.beginPath(); g.moveTo(x, y + 3); g.lineTo(x + s * l * 0.7, y + 3 + l); g.stroke(); }
      // a nearer shoulder of hills, then the edge of the cedar woods
      const near = ridge(hSky * 1.0, 1, [[w * rnd(), 0.2, unit * 2.6], [w * rnd(), 0.24, unit * 2.2], [w * rnd(), 0.17, unit * 2.4]], 0.03, 31);
      fill(near, col.SHADE);
      g.fillStyle = col.SNOW; for (let i = 0; i < w / unit * 9; i++) { const x = rnd() * w, y = near(x), l = unit * (0.08 + rnd() * 0.2); g.beginPath(); g.moveTo(x - l, near(x - l) + 1); g.lineTo(x, y); g.lineTo(x + l * 0.8, near(x + l * 0.8) + 1); g.lineTo(x + l * 0.1, y + l * 0.38); g.closePath(); g.fill(); }
      const wood = x => hSky * 1.05 - (0.05 + n1(x / unit * 1.3, 41) * 0.10) * unit;
      g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 4) g.lineTo(x, wood(x) + unit * 0.055); g.lineTo(w, h); g.fill(); g.globalCompositeOperation = 'source-over';
      for (const [off, dark] of [[-0.03, '#46525f'], [0, '#222a30']]) {
        let x = -unit * 0.05;
        while (x < w + unit * 0.1) {
          const tw = unit * (0.045 + rnd() * 0.05), th = unit * (0.10 + rnd() * 0.13), y = wood(x) + off * unit;
          g.fillStyle = dark; g.beginPath(); g.moveTo(x - tw * 0.5, y + th * 0.62); g.lineTo(x - tw * 0.62, y + th * 0.4); g.lineTo(x - tw * 0.3, y); g.lineTo(x, y - th); g.lineTo(x + tw * 0.3, y); g.lineTo(x + tw * 0.62, y + th * 0.4); g.lineTo(x + tw * 0.5, y + th * 0.62); g.closePath(); g.fill();
          if (off === 0) { g.fillStyle = col.SNOW; g.beginPath(); g.moveTo(x, y - th * 1.02); g.lineTo(x - tw * 0.34, y); g.lineTo(x - tw * 0.1, y - th * 0.22); g.lineTo(x + tw * 0.08, y - th * 0.1); g.closePath(); g.fill(); g.beginPath(); g.moveTo(x - tw * 0.3, y + th * 0.02); g.lineTo(x - tw * 0.62, y + th * 0.44); g.lineTo(x - tw * 0.2, y + th * 0.24); g.lineTo(x, y + th * 0.34); g.closePath(); g.fill(); }
          x += tw * (0.55 + rnd() * 0.75);
        }
      }
      return c;
    }

    /* ---------- everything printed flat on the ground ----------
       red: soft shadow and dark cuts, green: road signs, blue: cuts of white */
    function marks() {
      const { view } = st.scene, d = st.dpr, c = canvasOf(Math.round(st.W * d), Math.round(st.H * d)), g = c.getContext('2d'), rnd = Core.random(st.seed + 17), sc = st.scene;
      g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
      g.globalCompositeOperation = 'lighter';
      g.setTransform(view.S * d, 0, 0, view.S * view.k * d, view.ox * d, view.oy * d);     // from here on, village units
      const R = a => 'rgb(' + Math.round(a * 255) + ',0,0)', G = 'rgb(0,255,0)', B = a => 'rgb(0,0,' + Math.round(a * 255) + ')';
      // rice fields under snow: faint ridges in lines, only on open land
      const E = sc.edges;
      for (let f = 0; f < 9; f++) {
        const x = mix(E.left, E.right, rnd()), y = mix(E.top + 0.6, E.bottom, rnd()), a = (rnd() - 0.5) * 0.7, w = 0.9 + rnd() * 1.1, h = 0.6 + rnd() * 0.7;
        if (sc.roadAt(x, y) < 0.55 || sc.waterAt(x, y) < 0.5) continue;
        g.lineCap = 'round';
        for (let i = 0; i <= 7; i++) for (let j = 0; j < 12; j++) {
          const u0 = (j / 12 - 0.5) * w, u1 = ((j + 0.75) / 12 - 0.5) * w, t = (i / 7 - 0.5) * h;
          const p = (u, q) => [x + Math.cos(a) * u - Math.sin(a) * q, y + Math.sin(a) * u + Math.cos(a) * q], m = p((u0 + u1) / 2, t);
          if (sc.roadAt(m[0], m[1]) < 0.18 || sc.waterAt(m[0], m[1]) < 0.12 || m[1] < E.top + 0.2) continue;
          g.strokeStyle = i === 0 || i === 7 ? R(0.7) : R(0.34); g.lineWidth = i === 0 || i === 7 ? 0.02 : 0.012;
          g.beginPath(); g.moveTo(...p(u0, t + (rnd() - 0.5) * 0.012)); g.lineTo(...p(u1, t + (rnd() - 0.5) * 0.012)); g.stroke();
          g.strokeStyle = B(0.6); g.lineWidth = 0.012; g.beginPath(); g.moveTo(...p(u0, t - 0.018)); g.lineTo(...p(u1, t - 0.018)); g.stroke();
        }
      }
      // long shadows from the low light
      const cast = { farm: 0.33, shop: 0.29, store: 0.29, bath: 0.3, bakery: 0.3, depot: 0.31, cedar: 0.1, bare: 0.05, kaki: 0.05, pine: 0.11, stack: 0.075, bush: 0.07, hut: 0.13, wood: 0.12, lantern: 0.04, tower: 0.07, shrine: 0.1, snowman: 0.07, jizo: 0.08, busstop: 0.05 };
      for (const it of st.items) {
        const r = cast[it.kind]; if (!r) continue;
        const s = it.size || 1, long = ({ cedar: 0.42, tower: 0.45, bare: 0.2, kaki: 0.2, pine: 0.2 }[it.kind] || 0.17) * s;
        g.save(); g.translate(it.x, it.y); g.rotate(0.30);
        g.fillStyle = R(0.92); g.beginPath();
        if (it.kind === 'cedar') { g.moveTo(-0.02, -r * 0.8 * s); g.lineTo(long, -0.012); g.lineTo(long, 0.012); g.lineTo(-0.02, r * 0.8 * s); g.closePath(); g.ellipse(0, 0, r * 0.9 * s, r * 0.55 * s, 0, 0, 7); } else { g.ellipse(long * 0.55, 0, r * s * 0.9 + long * 0.55, r * s * 0.72, 0, 0, 7); }
        g.fill(); g.restore();
      }
      // signs on the road itself
      const along = (i, f) => { const line = sc.lines[i], q = clamp(f, 0, 0.9999) * (line.length - 1), a = Math.floor(q), r = q - a; return { x: mix(line[a].x, line[a + 1].x, r), y: mix(line[a].y, line[a + 1].y, r), t: Math.atan2(line[a + 1].y - line[a].y, line[a + 1].x - line[a].x) }; };
      st.v.streets.forEach((s, i) => {
        const len = s.cost / 2;
        if (s.kind === 'oneway') {
          const n = Math.max(1, Math.round(len / 0.75));
          for (let k = 0; k < n; k++) { const p = along(i, (k + 0.5) / n); g.save(); g.translate(p.x, p.y); g.rotate(p.t); g.fillStyle = G; g.beginPath(); g.moveTo(0.17, 0); g.lineTo(0.03, -0.095); g.lineTo(0.045, -0.032); g.lineTo(-0.16, -0.026); g.lineTo(-0.16, 0.026); g.lineTo(0.045, 0.032); g.lineTo(0.03, 0.095); g.closePath(); g.fill(); g.restore(); }
        } else if (s.kind === 'hill') {
          const n = Math.max(1, Math.round(len / 0.7));
          for (let k = 0; k < n; k++) for (let m = 0; m < 3; m++) { const p = along(i, (k + 0.5) / n + (m - 1) * 0.075 / len); g.save(); g.translate(p.x, p.y); g.rotate(p.t); g.strokeStyle = G; g.lineWidth = 0.026 - m * 0.004; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(-0.035, -0.085 + m * 0.012); g.lineTo(0.035, 0); g.lineTo(-0.035, 0.085 - m * 0.012); g.stroke(); g.restore(); }
          for (let k = 0; k < len * 15; k++) {                        // hachures: the mapmaker's hill
            const f = (k + 0.5) / (len * 15), p = along(i, f); for (const side of [1, -1]) { const o = sc.half[i] + 0.10 + rnd() * 0.03, l = 0.05 + 0.13 * f + rnd() * 0.03, x = p.x - Math.sin(p.t) * o * side, y = p.y + Math.cos(p.t) * o * side, x2 = p.x - Math.sin(p.t) * (o + l) * side - Math.cos(p.t) * 0.03, y2 = p.y + Math.cos(p.t) * (o + l) * side - Math.sin(p.t) * 0.03; if (sc.roadAt(x2, y2) < 0.05) continue; g.strokeStyle = R(0.75); g.lineWidth = 0.013; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); }
          }
        } else if (s.kind === 'wide') {
          const n = Math.round(len / 0.16); for (let k = 1; k < n; k++) { const p = along(i, k / n), q = along(i, (k + 0.5) / n); g.strokeStyle = 'rgb(0,170,0)'; g.lineWidth = 0.022; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); }
        } else if (s.kind === 'bus') {
          const n = Math.max(1, Math.round(len / 1.1)); for (let k = 0; k < n; k++) { const p = along(i, (k + 0.5) / n); g.save(); g.translate(p.x, p.y); g.fillStyle = G; g.fillRect(-0.085, -0.05, 0.17, 0.075); g.fillStyle = '#000'; g.globalCompositeOperation = 'source-over'; for (let q = 0; q < 3; q++) g.fillRect(-0.07 + q * 0.05, -0.037, 0.038, 0.026); g.globalCompositeOperation = 'lighter'; g.fillStyle = G; g.beginPath(); g.arc(-0.045, 0.036, 0.019, 0, 7); g.arc(0.045, 0.036, 0.019, 0, 7); g.fill(); g.restore(); }
        }
      });
      return c;
    }

    /* ---------- driving ---------- */

    /* A move becomes a string of points for the front wheels. */
    function pathFor(rec) {
      const { scene } = st, line = rec.line || scene.lines[rec.street].slice();
      if (!rec.line && !rec.forward) line.reverse();
      const pts = [];
      let total = 0; for (let i = 1; i < line.length; i++) total += Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y);
      const n = Math.max(2, Math.ceil(total / STEP));
      const at = d => { let i = 1; while (i < line.length - 1) { const l = Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y); if (d <= l) break; d -= l; i++; } const a = line[i - 1], b = line[i], l = Math.hypot(b.x - a.x, b.y - a.y); return { x: mix(a.x, b.x, d / l), y: mix(a.y, b.y, d / l), dx: (b.x - a.x) / l, dy: (b.y - a.y) / l }; };
      // which way is the plough facing when it sets off?
      const first = at(0), hx = st.front.x - st.rear.x, hy = st.front.y - st.rear.y, hl = Math.hypot(hx, hy) || 1, dot = (hx * first.dx + hy * first.dy) / hl;
      let swing = 0;
      if (dot < -0.55) {                         // turn round: out in a small circle and back onto the street
        const ux = hx / hl, uy = hy / hl, r = 0.085, side = (ux * first.dy - uy * first.dx) >= 0 ? 1 : -1, nx = -uy * side, ny = ux * side;
        for (let i = 1; i <= 9; i++) { const a = i / 9 * Math.PI; pts.push({ x: st.front.x + nx * r * (1 - Math.cos(a)) + ux * Math.sin(a) * r, y: st.front.y + ny * r * (1 - Math.cos(a)) + uy * Math.sin(a) * r }); }
        swing = ((st.front.x + nx * 2 * r - first.x) * -first.dy + (st.front.y + ny * 2 * r - first.y) * first.dx);
      }
      const lane = (rec.lane || 0) * 0.115;
      for (let i = 0; i <= n; i++) {
        const d = i / n * total, p = at(d), off = lane * ease(clamp(Math.min(d, total - d) / 0.26, 0, 1)) + swing * (1 - ease(clamp(d / 0.34, 0, 1)));
        const near = clamp(1 - d / 0.2, 0, 1), bx = swing ? 0 : (st.front.x - first.x) * near, by = swing ? 0 : (st.front.y - first.y) * near;
        pts.push({ x: p.x - p.dy * off + bx, y: p.y + p.dx * off + by });
      }
      const out = [{ x: st.front.x, y: st.front.y, d: 0 }];
      for (const p of pts) { const q = out[out.length - 1], l = Math.hypot(p.x - q.x, p.y - q.y); if (l > 0.004) out.push({ x: p.x, y: p.y, d: q.d + l }); }
      return out;
    }

    /* Queue one street. info: { street, forward, cost, lane, passes, drifts } */
    function drive(info) { st.pending.push(Object.assign({ d: 0, trail: null }, info)); st.hint = null; if (st.fox && st.fox.hint) st.fox.leave = true; }
    function begin(rec) {
      rec.path = pathFor(rec); rec.length = rec.path[rec.path.length - 1].d; rec.d = 0; rec.i = 1;
      rec.trail = [{ fx: st.front.x, fy: st.front.y, rx: st.rear.x, ry: st.rear.y, d: 0 }];
      const touched = rec.park ? [] : [rec.street].concat((rec.refills || []).map(r => r.street));
      if (!rec.park) rec.shot = st.scene.snapshot(st.scene.boxAround(touched));
      st.records.push(rec);
    }
    function pointOn(rec, d) {
      const p = rec.path; while (rec.i < p.length - 1 && p[rec.i].d < d) rec.i++; while (rec.i > 1 && p[rec.i - 1].d > d) rec.i--;
      const a = p[rec.i - 1], b = p[rec.i], f = clamp((d - a.d) / (b.d - a.d || 1), 0, 1);
      return { x: mix(a.x, b.x, f), y: mix(a.y, b.y, f) };
    }
    const heading = () => Math.atan2(st.front.y - st.rear.y, st.front.x - st.rear.x);

    /* Moves the front wheels on by one short step, dragging the rest behind. */
    function stepOn(rec, d, loud) {
      const h0 = heading(), was = { x: st.front.x + Math.cos(h0) * REACH, y: st.front.y + Math.sin(h0) * REACH };
      const p = pointOn(rec, d);
      let dx = p.x - st.rear.x, dy = p.y - st.rear.y, l = Math.hypot(dx, dy) || 1;
      st.front = p; st.rear = { x: p.x - dx / l * BASE, y: p.y - dy / l * BASE };
      const h = heading(), ux = Math.cos(h), uy = Math.sin(h), now = { x: p.x + ux * REACH, y: p.y + uy * REACH };
      rec.d = d; rec.trail.push({ fx: p.x, fy: p.y, rx: st.rear.x, ry: st.rear.y, d });
      const snowy = st.scene.bareAt(now.x + ux * 0.03, now.y + uy * 0.03) < 0.5;
      st.scene.sweep(was, now, ux, uy, -Scene.BLADE, Scene.BLADE, 1);
      if (loud) {
        st.scrape = snowy ? 1 : 0.35;
        if (snowy && !st.quiet) throwSnow(now, ux, uy);
      }
    }
    function throwSnow(p, ux, uy) {
      for (let i = 0; i < 2; i++) {
        const side = Math.random() < 0.78 ? 1 : -1, out = 0.09 + Math.random() * 0.06, sp = 0.35 + Math.random() * 0.75;
        st.chunks.push({ x: p.x - uy * out * side, y: p.y + ux * out * side, z: 0.03 + Math.random() * 0.05, vx: -uy * side * sp + ux * 0.35, vy: ux * side * sp + uy * 0.35, vz: 0.55 + Math.random() * 0.85, s: 0.5 + Math.random() * 1.1, k: (Math.random() * 4) | 0 });
      }
      if (st.chunks.length > 150) st.chunks.splice(0, st.chunks.length - 150);
    }

    function advance(dt) {
      st.scrape = 0;
      if (st.rewind > 0) return back(dt);
      let rec = st.records[st.records.length - 1];
      if (!rec || rec.done) {
        if (!st.pending.length) { st.speed = 0; st.busy = false; return; }
        begin(st.pending.shift()); rec = st.records[st.records.length - 1];
      }
      st.busy = true;
      const left = rec.length - rec.d, rush = st.pending.length;
      const s = rec.park ? {} : st.v.streets[rec.street], up = s.kind === 'hill' && rec.forward;
      const top = (rec.snowy ? 1.9 : 2.7) * (up ? 0.72 : 1) * (1 + Math.min(rush, 3) * 0.22) * (st.quiet ? 1.6 : 1);
      const brake = rush ? 99 : Math.sqrt(2 * 7 * left) + 0.25;
      st.speed = Math.min(brake, st.speed + dt * 6.5, Math.max(top, st.speed - dt * 6));
      const goal = Math.min(rec.length, rec.d + st.speed * dt);
      while (rec.d < goal - 1e-6) stepOn(rec, Math.min(goal, rec.d + STEP), true);
      st.climb = up ? 1 : 0;
      if (hooks.progress && !rec.park) hooks.progress(rec, rec.d / rec.length);
      if (rec.d >= rec.length - 1e-6) finishMove(rec, true);
    }
    function finishMove(rec, live) {
      rec.done = true;
      for (const r of rec.refills || []) st.scene.refill(r.street, r.amount);
      if (live && !rec.park && hooks.arrive) hooks.arrive(rec);
    }

    /* Everything still waiting to be driven, done at once. */
    function rush() { while (st.pending.length || (st.records.length && !st.records[st.records.length - 1].done)) { let rec = st.records[st.records.length - 1]; if (!rec || rec.done) { rec = st.pending.shift(); begin(rec); } while (rec.d < rec.length - 1e-6) stepOn(rec, Math.min(rec.length, rec.d + 0.07), false); finishMove(rec, true); } st.leaving = Math.min(st.leaving, 0); st.dawn = st.dawnGoal; st.speed = 0; st.groundRect = 'all'; drawPlough(true); }

    /* The night is over: into the garage, engine off. */
    function park(node) {
      const d = st.v.nodes[node], g = st.items.filter(i => i.kind === 'depot').sort((a, b) => Math.hypot(a.x - d.x, a.y - d.y) - Math.hypot(b.x - d.x, b.y - d.y))[0];
      if (!g) return;
      const l = Math.hypot(g.x - d.x, g.y - d.y) || 1;
      st.pending.push({ park: true, line: [{ x: d.x, y: d.y }, { x: d.x + (g.x - d.x) / l * 0.36, y: d.y + (g.y - d.y) / l * 0.36 }] });
    }

    /* Rewinding: the plough runs backwards and the snow falls back into its place. */
    function undo() {
      if (st.pending.length) { const p = st.pending.pop(); return p; }
      if (st.records.length > st.rewind) { st.rewind++; const r = st.records[st.records.length - st.rewind]; if (r.park && st.records.length > st.rewind) st.rewind++; return r; }
      return null;
    }
    function back(dt) {
      const rec = st.records[st.records.length - 1];
      if (!rec) { st.rewind = 0; return; }
      st.busy = true;
      st.speed = Math.max(0, Math.min(5.2 + st.rewind * 1.4, (st.speed > 0 && !st.backing ? 0 : st.speed) + dt * 14)); st.backing = true;
      if (st.quiet) st.speed = 12;
      const goal = Math.max(0, rec.d - st.speed * dt);
      rec.done = false;
      while (rec.d > goal + 1e-6 && rec.trail.length > 1) {
        const t = rec.trail.pop(), q = rec.trail[rec.trail.length - 1];
        st.front = { x: q.fx, y: q.fy }; st.rear = { x: q.rx, y: q.ry }; rec.d = q.d;
        const h = heading(), ux = Math.cos(h), uy = Math.sin(h);
        if (rec.shot) st.scene.restoreNear(rec.shot, { x: q.fx + ux * REACH, y: q.fy + uy * REACH }, ux, uy);
        if (!st.quiet && !rec.park && Math.random() < 0.8) {
          const side = Math.random() < 0.7 ? 1 : -1, o = 0.16 + Math.random() * 0.12;      // snow hops off the bank and back onto the road
          st.chunks.push({ x: q.fx + ux * 0.2 - uy * o * side, y: q.fy + uy * 0.2 + ux * o * side, z: 0.08, vx: uy * side * 0.55, vy: -ux * side * 0.55, vz: 0.75 + Math.random() * 0.4, s: 0.5 + Math.random() * 0.9, k: (Math.random() * 4) | 0 });
        }
        if (t.d <= goal) break;
      }
      if (hooks.progress && !rec.park) hooks.progress(rec, rec.d / rec.length);
      if (rec.d <= 1e-6 || rec.trail.length <= 1) {
        const q = rec.trail[0]; st.front = { x: q.fx, y: q.fy }; st.rear = { x: q.rx, y: q.ry };
        if (rec.shot) st.scene.restore(rec.shot); st.records.pop(); st.rewind--;
        if (hooks.undone && !rec.park) hooks.undone(rec);
        if (!st.rewind) { st.backing = false; st.speed = 0; }
      }
    }

    /* ---------- pictures of moving things ---------- */
    const dyn = [{}, {}];
    function drawPlough(force) {
      const d = dyn[0], S = st.scene.view.S, size = Math.ceil(S * st.dpr * 0.96), h = heading();
      const blade = Math.round(st.blade * 8) / 8, blink = st.blinkT % 1.1 < 0.5 ? 1 : 0, bob = st.busy && !st.quiet ? Math.sin(st.time * 31) * 0.0022 : 0;
      const key = [size, h.toFixed(2), blade, blink, bob.toFixed(4)].join();
      if (!force && key === d.key) return;
      d.key = key; draw(0, size, P => Sprites.plough(P, h, { blade, blink, bob }));
    }
    function drawBus(h) {
      const S = st.scene.view.S, size = Math.ceil(S * st.dpr * 0.82), key = size + h.toFixed(2);
      if (dyn[1].key === key) return;
      dyn[1].key = key; draw(1, size, P => Sprites.bus(P, h, {}));
    }
    function draw(i, size, fn) {
      const d = dyn[i];
      if (!d.ink || d.ink.width !== size) { d.ink = canvasOf(size, size); d.glow = canvasOf(size, size); }
      for (const [c, isGlow] of [[d.ink, false], [d.glow, true]]) {
        const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, size, size);
        g.translate(size / 2, size * 0.6);
        fn(Sprites.Pen(g, { S: st.scene.view.S * st.dpr, k: st.scene.view.k, c: st.scene.view.c }, isGlow));
      }
      d.size = size / st.dpr;
      st.print.moving(i, d.ink, d.glow);
    }

    /* ---------- the bus ---------- */
    function placeBus() {
      st.bus = null;
      const route = st.v.promises.find(p => p.type === 'bus');
      if (!route) return;
      // string the bus streets into one drive, starting from an end of the route
      const left = new Set(route.streets), deg = {};
      for (const i of left) for (const n of [st.v.streets[i].a, st.v.streets[i].b]) deg[n] = (deg[n] || 0) + 1;
      let at = +Object.keys(deg).find(n => deg[n] === 1); if (!(at >= 0)) at = st.v.streets[route.streets[0]].a;
      const pts = [];
      while (left.size) {
        const i = [...left].find(j => st.v.streets[j].a === at || st.v.streets[j].b === at);
        if (i === undefined) break;
        left.delete(i);
        const line = st.scene.lines[i].slice(); if (st.v.streets[i].a !== at) line.reverse();
        at = st.v.streets[i].a === at ? st.v.streets[i].b : st.v.streets[i].a;
        for (const p of line) if (!pts.length || Math.hypot(p.x - pts[pts.length - 1].x, p.y - pts[pts.length - 1].y) > 0.01) pts.push(p);
      }
      let d = 0; const path = pts.map((p, i) => { if (i) d += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y); return { x: p.x, y: p.y, d }; });
      const p0 = path[0], p1 = path[1], a = Math.atan2(p1.y - p0.y, p1.x - p0.x);
      let best = null;           // wait beside the first corner, off the road
      for (let i = 0; i < 24; i++) { const t = i / 24 * 6.283, x = p0.x + Math.cos(t) * 0.4, y = p0.y + Math.sin(t) * 0.4, room = Math.min(st.scene.roadAt(x, y), 0.2) - (st.items.some(o => o.r > 0.12 && Math.hypot(o.x - x, o.y - y) < o.r + 0.15) ? 0.5 : 0) - 0.04 * Math.abs(Math.atan2(Math.sin(t - a), Math.cos(t - a)) + Math.PI * 0); if (!best || room > best.room) best = { room, x, y }; }
      st.bus = { path: [{ x: best.x, y: best.y, d: -Math.hypot(best.x - p0.x, best.y - p0.y) }].concat(path), total: d, d: -Math.hypot(best.x - p0.x, best.y - p0.y), h: Math.atan2(p0.y - best.y, p0.x - best.x), go: false, i: 1, x: best.x, y: best.y };
      st.bus.start = st.bus.d;
      drawBus(st.bus.h);
    }
    function moveBus(dt) {
      const b = st.bus; if (!b) return;
      const want = b.go ? b.total : b.start, dir = Math.sign(want - b.d);
      if (dir) {
        const close = Math.hypot(b.x - st.front.x, b.y - st.front.y) < 0.55 && b.go && st.busy;
        b.v = close ? 0 : Math.min(1.15, (b.v || 0) + dt * 1.6);
        b.d = dir > 0 ? Math.min(want, b.d + b.v * dt) : Math.max(want, b.d - dt * 5);
        let i = 1; while (i < b.path.length - 1 && b.path[i].d < b.d) i++;
        const p = b.path[i - 1], q = b.path[i], f = clamp((b.d - p.d) / (q.d - p.d || 1), 0, 1), x = mix(p.x, q.x, f), y = mix(p.y, q.y, f), h = Math.atan2(q.y - p.y, q.x - p.x);
        b.x = x; b.y = y; const turn = Math.atan2(Math.sin(h - b.h), Math.cos(h - b.h)); b.h += turn * Math.min(1, dt * 9);
        drawBus(b.h);
      }
    }

    /* ---------- the fox ---------- */
    function startFox() {      // now and then it crosses a street on business of its own
      const { v, scene } = st, i = (Math.random() * v.streets.length) | 0, line = scene.lines[i], m = line[(line.length * (0.35 + Math.random() * 0.3)) | 0] || line[0], n = line[Math.min(line.length - 1, line.indexOf(m) + 1)] || m;
      let l = Math.hypot(n.x - m.x, n.y - m.y) || 1, nx = -(n.y - m.y) / l, ny = (n.x - m.x) / l; if (l === 1 && !nx) { nx = 1; ny = 0; }
      if (Math.random() < 0.5) { nx = -nx; ny = -ny; }
      const far = 0.75, a = { x: m.x - nx * far, y: m.y - ny * far }, b = { x: m.x + nx * far, y: m.y + ny * far };
      if (Math.hypot(m.x - st.front.x, m.y - st.front.y) < 0.8) return;
      for (const it of st.items) for (const t of [0, 0.25, 0.5, 0.75, 1]) if (it.r > 0.05 && Math.hypot(mix(a.x, b.x, t) - it.x, mix(a.y, b.y, t) - it.y) < it.r + 0.03) return;
      st.fox = { pts: [a, b], d: 0, len: far * 2, a: 0, face: b.x >= a.x ? 1 : -1 };
    }
    function foxHint(street, forward) {      // runs a little way up the street and waits
      const line = st.scene.lines[street].slice(); if (!forward) line.reverse();
      const pts = [{ x: line[0].x, y: line[0].y }]; let d = 0;
      for (let i = 1; i < line.length && d < 0.8; i++) { const l = Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y), f = Math.min(1, (0.8 - d) / l); pts.push({ x: mix(line[i - 1].x, line[i].x, f), y: mix(line[i - 1].y, line[i].y, f) }); d += l * f; }
      const lead = 0.2; let skip = 0;
      st.fox = { pts, d: Math.min(lead, d * 0.4) + skip, len: d, a: 0, hint: true, face: pts[pts.length - 1].x >= pts[0].x ? 1 : -1 };
      if (st.quiet) { st.fox.d = st.fox.len; st.fox.a = 1; }
    }
    function moveFox(dt) {
      const f = st.fox;
      if (!f) { if (!st.over && !st.quiet && (st.foxIn = (st.foxIn === undefined ? 4 + Math.random() * 6 : st.foxIn) - dt) < 0) { st.foxIn = 9 + Math.random() * 14; startFox(); } return; }
      f.a = f.leave || (!f.hint && f.d > f.len - 0.12) ? Math.max(0, f.a - dt * 4) : Math.min(1, f.a + dt * 5);
      if (f.a <= 0 && (f.leave || f.d > 0.2)) { st.fox = null; return; }
      const go = f.d < f.len; f.sit = !go;
      if (go) f.d = Math.min(f.len, f.d + dt * (f.hint ? 1.15 : 0.95));
      let d = f.d, i = 1; while (i < f.pts.length - 1) { const l = Math.hypot(f.pts[i].x - f.pts[i - 1].x, f.pts[i].y - f.pts[i - 1].y); if (d <= l) break; d -= l; i++; }
      const a = f.pts[i - 1], b = f.pts[i], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, x = mix(a.x, b.x, clamp(d / l, 0, 1)), y = mix(a.y, b.y, clamp(d / l, 0, 1));
      if (Math.abs(b.x - a.x) > 0.01) f.face = b.x > a.x ? 1 : -1;
      f.x = x; f.y = y; f.phase = f.d * 34;
      if (go && (f.step = (f.step || 0) + dt) > 0.075 && !st.rewind) { f.step = 0; f.foot = -(f.foot || 1); st.scene.dent(x - (b.y - a.y) / l * 0.014 * f.foot, y + (b.x - a.x) / l * 0.014 * f.foot, 0.02, 0.03); }
    }

    /* ---------- neighbours ---------- */
    const someone = (name, x, y, o) => { const p = Object.assign({ name, x, y, x0: x, y0: y, t: Math.random() * 6, a: 0 }, o); st.folk.push(p); return p; };
    function promise(i, state) {       // 'kept', 'broken' or 'waiting' again after an undo
      const p = st.v.promises[i], was = st.kept[i] || 'waiting';
      if (was === state) return;
      st.kept[i] = state;
      st.folk = st.folk.filter(f => f.promise !== i);
      if (p.type === 'bakery') { const b = st.items.find(o => o.kind === 'bakery' && o.street === p.streets[0]); if (b && state !== 'waiting') { const q = inFront(b); someone('baker', q.x, q.y, { promise: i, wave: state === 'kept', stay: true }); } }
      if (p.type === 'bus' && st.bus) st.bus.go = state === 'kept';
      if (p.type === 'snowman') { const b = st.items.find(o => o.kind === 'snowman' && o.street === p.streets[0]); if (b) { b.stage = state === 'broken' ? 2 : state === 'kept' ? 1 : 0; if (state !== 'waiting') someone('child', b.x + 0.13, b.y + 0.03, { promise: i, wave: state === 'kept', stay: true }); } }
    }
    function night() { st.over = false; st.folk = st.folk.filter(f => f.promise !== undefined); }
    const inFront = b => { let d = 0.24; let x, y; do { x = b.x + Math.cos(b.turn) * d; y = b.y + Math.sin(b.turn) * d; d -= 0.02; } while (st.scene.roadAt(x, y) < 0.0 && d > 0.1); return { x, y: Math.max(y, b.y + 0.12) }; };

    /* Morning: everyone comes out. mood 3 is a village that slept through it. */
    function morning(mood) {
      st.over = true; st.blade = 0; st.sleepIn = mood === 3 ? 2.6 : mood === 2 ? 1 : 0;
      const homes = st.items.filter(i => ['farm', 'shop', 'store', 'bath'].includes(i.kind) && st.scene.roadAt(i.x, i.y) < 0.75), names = ['man', 'child2', 'woman', 'old', 'child', 'man', 'woman', 'child2'];
      homes.slice(0, 11).forEach((h, i) => { const q = inFront(h); someone(names[i % names.length], q.x + (i % 3 - 1) * 0.05, q.y, { wave: true, wait: 0.7 + st.sleepIn + i * 0.22, stay: true }); });
      st.v.promises.forEach((p, i) => { if (p.type === 'snowman' && st.kept[i] !== 'broken') promise(i, 'kept'); });
      st.dawnGoal = Math.max(1.22, st.dawnGoal + 0.2);
    }

    /* ---------- one tick ---------- */
    function tick(dt) {
      if (!st.scene) return;
      st.time += dt; st.blinkT += dt;
      if (st.show < 1 && !st.held) st.show = Math.min(1, st.show + dt * 0.85);
      if (st.leaving > 0) {                       // out of the garage and up to the corner, clearing the way
        st.leaving = Math.max(0, st.leaving - dt * (st.quiet ? 9 : 1.5));
        const d = st.v.nodes[st.v.depots[0]], h0 = heading(), was = { x: st.front.x + Math.cos(h0) * REACH, y: st.front.y + Math.sin(h0) * REACH }, e = ease(st.leaving) * 0.34, g = st.garage;
        st.front = { x: d.x + g.ux * e, y: d.y + g.uy * e }; st.rear = { x: st.front.x + g.ux * BASE, y: st.front.y + g.uy * BASE };
        st.scene.sweep(was, { x: st.front.x - g.ux * REACH, y: st.front.y - g.uy * REACH }, -g.ux, -g.uy, -Scene.BLADE, Scene.BLADE, 0);
        if (!st.quiet && Math.random() < 0.6) throwSnow({ x: st.front.x - g.ux * REACH, y: st.front.y - g.uy * REACH }, -g.ux, -g.uy);
        st.scrape = 0.6; st.busy = true;
        if (st.leaving === 0) st.busy = false;
      } else advance(dt);
      st.blade += ((st.over ? 0 : st.rewind ? 0.3 : 1) - st.blade) * Math.min(1, dt * 7);
      drawPlough();
      moveBus(dt); moveFox(dt);
      const before = st.dawn;
      st.dawn += clamp(st.dawnGoal - st.dawn, -dt * 1.6, dt * (st.over ? 0.34 : 0.5));
      if (Math.abs(st.dawn - before) > 1e-5) { st.dawnStep = (st.dawnStep || 0) + Math.abs(st.dawn - before); if (st.dawnStep > 0.006 || st.dawn === st.dawnGoal) { st.dawnStep = 0; st.groundRect = 'all'; } }
      if (st.over) st.overFor = (st.overFor || 0) + dt; else st.overFor = 0;
      const awake = Math.max(st.awake || 0, st.over ? (st.overFor - st.sleepIn) * 5 : 0);
      for (const h of st.items) if (h.wakes !== undefined && h.wakes >= 0) h.lit = clamp(h.lit + (h.turn2 < awake ? dt : -dt) * 3, 0, 1);
      for (const c of st.chunks) { c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.vz -= 5.4 * dt; }
      st.chunks = st.chunks.filter(c => c.z > 0);
      // smoke
      if (!st.quiet && (st.smokeT = (st.smokeT || 0) - dt) < 0) {
        st.smokeT = 0.16;
        for (const h of st.smokers) if (Math.random() < (h.lit > 0.5 ? 0.42 : 0.16) && st.puffs.length < 90) st.puffs.push({ x: h.x + (h.kind === 'bakery' ? -0.02 : 0.02), y: h.y - 0.05, z: 0.5, t: 0, k: (Math.random() * 4) | 0, s: 0.4 + Math.random() * 0.4 });
      }
      for (const p of st.puffs) { p.t += dt; p.z += dt * 0.17; p.x += dt * (0.05 + 0.05 * Math.sin(p.z * 9 + p.s * 9)); }
      st.puffs = st.puffs.filter(p => p.t < 2.6);
      for (const f of st.folk) { f.t += dt; if (f.wait > 0) f.wait -= dt; else f.a = Math.min(1, f.a + dt * 4); }
      // one street at a time dries a little
      if (st.records.length && (st.dryT = (st.dryT || 0) - dt) < 0 && !st.rewind) { st.dryT = 0.5; const r = st.records[(Math.random() * st.records.length) | 0]; if (r.done && !r.park) st.scene.settle(r.street, 26); }
      const wind = Math.sin(st.time * 0.23) * 10 + 12;
      if (!st.quiet) for (const f of st.flakes) { f.y += dt * (16 + 34 * f.z); f.x += dt * (wind * f.z + Math.sin(st.time * 1.1 + f.p) * 9); if (f.y > st.H + 4) { f.y = -4; f.x = Math.random() * st.W; } if (f.x > st.W + 4) f.x = -4; if (f.x < -6) f.x = st.W + 2; }
    }

    function paint() {
      const { scene, print, items, spots, view = scene.view } = st;
      if (!scene) return;
      const pal = hour(st.dawn, st.mood), h = heading(), sc = (x, y, z) => scene.toScreen(x, y, z);
      const nose = sc(st.front.x + Math.cos(h) * 0.02, st.front.y + Math.sin(h) * 0.02);
      const beamOn = clamp(1.15 - st.dawn * 0.95, 0, 1) * (st.over ? clamp(1 - st.dawn, 0, 1) : 1) * (st.leaving > 0.7 ? 0 : 1);
      pal.beam = { x: nose.x, y: nose.y, dx: Math.cos(h), dy: Math.sin(h), on: beamOn };
      pal.moonAt = st.moonAt; pal.sunAt = st.sunAt;
      pal.show = st.show >= 1 ? 1 : ease(st.show);
      const r = scene.view.S * 1.12, beamBox = [nose.x - r, nose.y - r, nose.x + r, nose.y + r];
      const box = scene.takeDirty();
      if (box) print.snow(scene, box);
      if (st.groundRect === 'all') { print.ground(pal, null); st.groundRect = null; } else {
        let q = null;
        const join = b => { q = q ? [Math.min(q[0], b[0]), Math.min(q[1], b[1]), Math.max(q[2], b[2]), Math.max(q[3], b[3])] : b.slice(); };
        if (box) join([(box[0] - 2) * scene.T, (box[1] - 2) * scene.T, (box[2] + 2) * scene.T, (box[3] + 2) * scene.T]);
        const moved = !st.lastBeam || Math.abs(st.lastBeam[0] - nose.x) + Math.abs(st.lastBeam[1] - nose.y) + Math.abs(st.lastBeam[2] - h) * 40 > 0.2;
        if (moved || box) { join(beamBox); if (st.lastBox) join(st.lastBox); }
        if (q) print.ground(pal, q);
      }
      st.lastBeam = [nose.x, nose.y, h]; st.lastBox = beamBox;

      const quads = [];
      const put = (key, x, y, size, lit, alpha, flip, tint) => {
        const s = spots[key]; if (!s) return; const z = size || 1, t = tint || 1;
        if (flip) quads.push(['sheet', x - (s.w - s.ax) * z, y - s.ay * z, s.w * z, s.h * z, s.u + s.uw, s.v, -s.uw, s.vh, t, t, t, alpha === undefined ? 1 : alpha, lit || 0]);
        else quads.push(['sheet', x - s.ax * z, y - s.ay * z, s.w * z, s.h * z, s.u, s.v, s.uw, s.vh, t, t, t, alpha === undefined ? 1 : alpha, lit || 0]);
      };
      quads.push(['back', 0, 0, st.W, st.backH, 0, 0, 1, 1, 1, 1, 1, 1, 0]);
      const list = [];
      for (const it of items) list.push([it.y, () => { const p = sc(it.x, it.y); put(it.kind === 'snowman' ? it.key + ':' + (it.stage || 0) : it.key, p.x, p.y, it.size || 1, it.lit || 0); }]);
      for (const q of st.poles) list.push([q.y, () => { const p = sc(q.x, q.y); put('pole', p.x, p.y, 1); }]);
      for (const f of st.folk) if (f.a > 0) list.push([f.y, () => { const hop = f.wave ? Math.abs(Math.sin(f.t * 5)) * 0.02 : 0, p = sc(f.x, f.y, hop); put(f.name + (f.wave ? (f.t * 3.4 | 0) % 2 ? 2 : 3 : 0), p.x, p.y, 1, 0, f.a); }]);
      if (st.fox && st.fox.x !== undefined) list.push([st.fox.y, () => { const f = st.fox, p = sc(f.x, f.y); put(f.sit ? 'foxsit' : 'fox' + (((f.phase / 6.283 * 6) | 0) % 6), p.x, p.y, f.hint ? 1.25 : 1, 0, f.a, f.face < 0); }]);
      const body = { x: (st.front.x + st.rear.x) / 2, y: (st.front.y + st.rear.y) / 2 }, top = st.records[st.records.length - 1], inside = st.leaving > 0 ? clamp((1 - st.leaving) * 2.4, 0, 1) : top && top.park ? clamp((top.length - top.d) / 0.12, 0, 1) : 1;
      list.push([body.y + 0.02, () => { const p = sc(body.x, body.y), s = dyn[0].size; quads.push(['dyn0', p.x - s / 2, p.y - s * 0.6, s, s, 0, 0, 1, 1, 1, 1, 1, inside, 1]); }]);
      if (st.bus) list.push([st.bus.y + 0.02, () => { const p = sc(st.bus.x, st.bus.y), s = dyn[1].size; quads.push(['dyn1', p.x - s / 2, p.y - s * 0.6, s, s, 0, 0, 1, 1, 1, 1, 1, 1, st.dawn < 1.3 ? 1 : 0]); }]);
      for (const c of st.chunks) list.push([c.y, () => { const p = sc(c.x, c.y, c.z); put('chunk' + c.k, p.x, p.y, c.s); }]);
      list.sort((a, b) => a[0] - b[0]);
      for (const l of list) l[1]();
      for (const p of st.puffs) { const q = sc(p.x, p.y, p.z), g = Math.min(1, p.t * 3) * (1 - Math.pow(p.t / 2.6, 3)); put('puff' + p.k, q.x, q.y, p.s * (0.35 + p.t * 0.42) * g, 0, 0.92, false, mix(0.9, 1, st.dawn)); }
      const fade = clamp(1.5 - st.dawn, 0.12, 1), n = st.flakes.length * fade, k = clamp(30 / scene.view.S, 0.25, 0.6);
      for (let i = 0; i < n; i++) { const f = st.flakes[i]; put('chunk' + f.k, f.x, f.y, k * (0.45 + f.z), 0, 0.95); }
      print.frame(pal, quads);
      st.shown = quads.length;
    }

    function resize(W, H, dpr) {
      if (W === st.W && H === st.H && dpr === st.dpr) return;
      const again = st.scene ? st.records.slice() : null, pend = st.pending;
      st.W = W; st.H = H; st.dpr = dpr;
      st.print.resize(W, H, dpr);
      if (!st.v) return;
      const keep = { folk: st.folk, kept: st.kept, dawn: st.dawn, stage: st.items.filter(i => i.kind === 'snowman').map(i => [i.street, i.stage]), busGo: st.bus && st.bus.go };
      build();
      // drive the whole night again, all at once, to put the snow where it was
      const d = st.v.nodes[st.v.depots[0]], garage = st.items.find(i => i.kind === 'depot'), gx = garage.x - d.x, gy = garage.y - d.y, l = Math.hypot(gx, gy) || 1;
      st.garage = { x: garage.x, y: garage.y, ux: gx / l, uy: gy / l };
      st.leaving = Math.min(st.leaving, 0);
      st.front = { x: d.x, y: d.y }; st.rear = { x: d.x + gx / l * BASE, y: d.y + gy / l * BASE };
      const o = { x: d.x + gx / l * 0.34, y: d.y + gy / l * 0.34 };
      st.scene.sweep(o, { x: d.x - gx / l * REACH, y: d.y - gy / l * REACH }, -gx / l, -gy / l, -Scene.BLADE, Scene.BLADE, 0);
      st.records = []; st.pending = [];
      for (const r of again || []) { const stop = r.done ? 1 : r.d / r.length, rec = Object.assign({}, r, { done: false, d: 0 }); begin(rec); const end = rec.length * stop; while (rec.d < end - 1e-6) stepOn(rec, Math.min(end, rec.d + 0.07), false); if (r.done) finishMove(rec, false); }
      st.pending = pend;
      placeBus(); if (st.bus && keep.busGo) { st.bus.go = true; st.bus.d = st.bus.total - 0.001; moveBus(0.02); }
      for (const [s, g] of keep.stage) { const it = st.items.find(i => i.kind === 'snowman' && i.street === s); if (it) it.stage = g; }
      st.kept = {}; st.folk = [];
      for (const i in keep.kept) promise(+i, keep.kept[i]);
      if (st.over) morning(1);
      drawPlough(true);
    }

    return Object.assign(st, { open, resize, tick, paint, drive, rush, undo, park, night, foxHint, promise, morning, heading, hour, press });
  }

  const api = { create };
  globalThis.PloughStage = api;
})();
