/* The stage: the loom, the draft's cloth and the finished cloth, all drawn on
   one canvas. It draws only while something moves or the picture is still
   getting finer, and never while the page is hidden. */
(function (root) {
  'use strict';
  const D = root.Draft, Relax = root.Relax, GL = root.GL, { M4 } = GL;
  const clamp = D.clamp, smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const lin = hex => D.hexToRgb(hex).map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });

  /* ---------------- weaving, row by row ---------------- */
  /* Holds the warp on the loom and every row woven so far. `now(dt)` moves the
     treadles, shuttle and beater; it knows nothing about drawing. */
  function Weaving(on) {
    const W = { d: null, rows: [], total: 0, dropped: 0, lifts: new Float32Array(24), beat: 0, shift: 0, side: -1, act: null, queue: [], held: 0, speed: 1, ends: 0, off: 0 };
    const LIFT = [0]; for (let s = 1; s <= 16; s++) LIFT[s] = 1.35 * (4.7 + (s - 1) * 0.42) / 4.7;
    W.dress = (d, target, view) => {
      W.d = d; const n = d.threading.length;
      W.ends = n <= 180 ? Math.max(1, Math.round(target / n)) * n : Math.round(target * 1.2);
      W.off = n <= 180 ? 0 : Math.floor((n - W.ends) / 2);
      W.rows = []; W.total = 0; W.queue = []; W.act = null; W.beat = 0; W.shift = 0; W.held = 0; W.side = -1; W.lifts.fill(0);
      W.warp = Array.from({ length: W.ends }, (_, i) => D.mod(i + W.off, n));
      W.view = view;
    };
    /* how many rows it takes to reach over the beam at the front */
    W.reach = () => Math.min(260, Math.ceil(W.view * W.ends / 10 / D.avgRowGap(W.d)) + 6);
    W.drafted = i => { const d = W.d, p = D.mod(i, d.treadling.length); return { treadles: d.treadling[p], lift: D.lift(d, d.treadling[p]), hex: d.palette[d.weftColors[p]], thick: d.weftThick[p] }; };
    W.prefill = n => { const keep = Math.min(n, W.reach()); W.rows = Array.from({ length: keep }, (_, i) => W.drafted(n - keep + i)); W.dropped = n - keep; W.total = n; };
    W.next = () => W.drafted(W.total + W.queue.length + (W.act && !W.act.in ? 1 : 0));
    W.liftOf = t => D.lift(W.d, t);
    W.hold = t => { if (t && t !== W.held) on.treadle(1); else if (!t && W.held) on.release(0.8); W.held = t; };
    W.throw = row => { W.held = 0; W.queue.push(row); if (W.queue.length > 24) W.queue.length = 24; };
    W.unweave = () => { if (W.act || !W.rows.length) return null; const r = W.rows.pop(); W.total--; W.side = -W.side; if (W.rows.length < W.reach() - 30 && W.dropped > 0) refill(); on.cloth(); return r; };
    function refill() { const n = Math.min(W.dropped, 40), more = Array.from({ length: n }, (_, i) => W.drafted(W.dropped - n + i)); W.rows = more.concat(W.rows); W.dropped -= n; }
    /* the rows as plain lists, and back on the loom again */
    W.pack = () => D.packRows(W.d, W.rows, { dropped: W.dropped, side: W.side });
    W.unpack = kept => { const k = D.readRows(W.d, kept); if (!k) return false; W.rows = k.rows; W.dropped = k.dropped; W.total = k.dropped + k.rows.length; W.side = k.side; W.queue = []; W.act = null; on.cloth(); return true; };
    const busy = () => W.act || W.queue.length;
    W.busy = () => !!busy();
    W.now = dt => {
      let moving = false;
      if (!W.act && W.queue.length) { const row = W.queue.shift(); W.act = { row, t: 0, part: 'open', in: false, dir: -W.side }; if (!W.quick) on.treadle(0.8); }
      const a = W.act, v = W.speed * (1 + W.queue.length * 0.9);
      const want = a ? (a.part === 'back' && (a.t > 0.35 || !W.queue.length) ? (W.queue[0] ? W.queue[0].lift : 0) : a.row.lift) : W.held ? W.liftOf(W.held) : 0, open = a ? a.part !== 'back' || W.queue.length > 0 : !!W.held;
      const k = 1 - Math.exp(-dt * 15 * Math.max(1, v * 0.8)); let far = 0;
      for (let s = 1; s <= W.d.shafts; s++) { const to = want >> (s - 1) & 1 ? LIFT[s] : open ? -0.12 : 0, m = to - W.lifts[s]; W.lifts[s] = Math.abs(m) < 0.002 ? to : W.lifts[s] + m * k; far = Math.max(far, Math.abs(to - W.lifts[s])); }
      if (far > 0.0021) moving = true;
      if (a) {
        moving = true; a.t += dt * v;
        const T = { open: 0.22, fly: 0.4, wait: 0.05, beat: 0.15, back: 0.26 };
        if (a.part === 'open' && a.t > 0.06 && (far < 0.16 || a.t > T.open * 2)) { a.part = 'fly'; a.t = 0; on.shuttle(a.dir, T.fly / v, clamp(1.5 / v, 0.35, 1)); }
        else if (a.part === 'fly' && a.t >= T.fly) { a.part = 'wait'; a.t = 0; W.side = a.dir; }
        else if (a.part === 'wait' && a.t >= T.wait) { a.part = 'beat'; a.t = 0; }
        else if (a.part === 'beat' && a.t >= T.beat) {
          a.part = 'back'; a.t = 0; a.in = true; W.rows.push(a.row); W.total++; W.shift = 1;
          const most = W.reach(); if (W.rows.length > most + 24) { const cut = W.rows.length - most; W.rows.splice(0, cut); W.dropped += cut; }
          on.beat(clamp(1.4 / v, 0.45, 1)); on.cloth(); on.row(a.row);
        } else if (a.part === 'back' && a.t >= T.back) { W.act = null; if (!W.queue.length && !W.quick) on.release(0.5); }
        const b = W.act; W.fly = b && b.part === 'fly' ? smooth(b.t / T.fly) : b && b.part === 'open' ? 0 : 1;
        W.beat = !b ? 0 : b.part === 'beat' ? Math.pow(clamp(b.t / T.beat, 0, 1), 1.7) : b.part === 'back' ? 1 - smooth(b.t / T.back) : 0;
      }
      if (W.shift > 0) { W.shift = Math.max(0, W.shift - dt * 5.5 * Math.max(1, v)); moving = true; }
      return moving;
    };
    return W;
  }

  /* ---------------- plain squares, for browsers without 3D drawing ---------------- */
  function squares(c, d, v) { // v: {x,y,w,h pixels, s cell, ox, oy, back}
    c.save(); c.beginPath(); c.rect(v.x, v.y, v.w, v.h); c.clip(); c.fillStyle = '#1b211e'; c.fillRect(v.x, v.y, v.w, v.h);
    const W = d.warp.length, H = d.weft.length, s = v.s, e0 = Math.floor(v.ox), p0 = Math.floor(v.oy);
    for (let p = p0; p < v.oy + v.h / s + 1; p++) for (let e = e0; e < v.ox + v.w / s + 1; e++) {
      const i = D.mod(p, H) * W + D.mod(v.back ? -1 - e : e, W); let up = d.up[i]; if (v.back) up = !up;
      const x = v.x + (e - v.ox) * s, y = v.y + v.h - (p + 1 - v.oy) * s;
      if (v.last != null && p >= v.last) continue;
      c.fillStyle = up ? d.warp[i % W] : d.weft[(i - i % W) / W]; c.fillRect(x, y, s + 0.5, s + 0.5);
      if (s > 5) { c.fillStyle = 'rgba(0,0,0,.28)'; if (up) { c.fillRect(x, y, s * 0.12, s); c.fillRect(x + s * 0.88, y, s * 0.12, s); } else { c.fillRect(x, y, s, s * 0.12); c.fillRect(x, y + s * 0.88, s, s * 0.12); } }
      if (v.marks) { c.fillStyle = v.marks[i] ? 'rgba(255,196,40,.45)' : 'rgba(10,14,12,.62)'; c.fillRect(x, y, s + 0.5, s + 0.5); }
    }
    c.restore();
  }

  /* ---------------- the stage itself ---------------- */
  function Stage(canvas, on) {
    const st = { place: 'weave', view: 'folded', free: { x: 0, y: 0, w: 300, h: 300 }, zoom: 0.13, at: [-0.4, 1.02, 0.1], yaw: 0, over: false, wash: 1, flat: { x: 0, y: 0 }, turn: 0, marks: null, editor: null, calm: false };
    let E = null, SC = null, loom = null, table = null, edit = null, small = null, flat2d = null, simple = false;
    let raf = 0, last = 0, dirty = true, live = 0, scale = 0.8, still = 1, ema = 16, wasMoving = false, settleAt = 0, t0 = 0;
    let draft = null, clothOld = true, editOld = true, warpOld = true, rowsOld = true, turning = null, flash = null, cssW = 1, cssH = 1, dpr = 1;
    const W = st.weaving = Weaving({ treadle: l => on.sound.treadle(l), release: l => on.sound.release(l), shuttle: (a, b, c) => on.sound.shuttle(a, b, c), beat: l => on.sound.beat(l), cloth: () => { rowsOld = true; }, row: r => on.row(r) });

    function begin() {
      E = GL.Engine(canvas); loom = table = edit = small = null; clothOld = editOld = warpOld = rowsOld = true;
      if (!E) { simple = true; const c = document.createElement('canvas'); c.className = canvas.className; c.id = 'flat2d'; canvas.after(c); flat2d = c; return; }
      SC = root.Scenes(E);
    }
    begin();
    st.simple = simple;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); E = null; });
    canvas.addEventListener('webglcontextrestored', () => { begin(); ask(); });

    function size() {
      const r = canvas.parentElement.getBoundingClientRect(); cssW = Math.max(1, r.width); cssH = Math.max(1, r.height); dpr = Math.min(st.sharpest || 2, root.devicePixelRatio || 1);
      for (const c of [canvas, flat2d]) if (c) { const w = Math.round(cssW * dpr), h = Math.round(cssH * dpr); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } }
      dirty = true; ask();
    }
    st.size = size; st.css = () => [cssW, cssH];
    function ask() { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); }
    st.touch = () => { dirty = true; ask(); };
    st.lively = ms => { live = Math.max(live, performance.now() + (ms || 160)); dirty = true; ask(); };
    document.addEventListener('visibilitychange', () => { last = 0; if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else st.touch(); });

    st.setDraft = (d, o) => {
      o = o || {}; const old = draft; draft = d; clothOld = editOld = true; st.marks = null;
      const same = old && !o.dress && String(old.threading) === String(d.threading) && old.warpColors.map(i => old.palette[i]).join() === d.warpColors.map(i => d.palette[i]).join() && JSON.stringify([old.set, old.fibre, old.warpThick]) === JSON.stringify([d.set, d.fibre, d.warpThick]);
      if (same) W.d = d; else { few = o.ends || 0; dress(o.rows); }
      dirty = true; ask();
    };
    let few = 0;
    function dress(rows) {
      W.dress(draft, few ? few : st.free.w < 560 ? 72 : st.free.w < 1000 ? 96 : 116, 5.9);
      W.prefill(rows == null ? start() : rows); warpOld = rowsOld = true;
    }
    function start() { const h = draft.treadling.length; return Math.max(1, Math.ceil(W.reach() / h)) * h - Math.min(4, h >> 1); }
    st.redress = rows => { if (!draft) return; dress(rows); dirty = true; ask(); };
    st.place_ = p => { st.place = p; if (p === 'weave') rowsOld = rowsOld || false; dirty = true; ask(); };

    /* ---- the cloth on the loom ---- */
    let held = null;                                     // rows already settled stay as they are
    function weaveRows() {
      const n = W.ends, h = W.rows.length, d = W.d; if (!h) { held = null; return; }
      const upAt = r => { const u = new Uint8Array(n); for (let e = 0; e < n; e++) u[e] = r.lift >> (d.threading[W.warp[e]] - 1) & 1; return u; };
      const id = r => r;
      let keep = 0;                                      // how many rows from last time can be used again
      if (held && held.n === n && held.d === d.threading.join()) { const at = held.rows.indexOf(W.rows[0]); if (at >= 0) { while (keep < h && at + keep < held.rows.length && held.rows[at + keep] === W.rows[keep]) keep++; held.at = at; } }
      keep = Math.max(0, keep - 9);
      const from = keep ? Math.max(0, keep - 8) : 0, m = h - from, up = new Uint8Array(n * m);
      for (let p = 0; p < m; p++) up.set(upAt(id(W.rows[from + p])), p * n);
      const wt = W.warp.map(e => d.warpThick[e]), ft = W.rows.map(r => r.thick);
      const g = Relax.settle({ w: n, h: m, up }, { warpThick: wt, weftThick: ft.slice(from), set: d.set, wash: 0.25, wrapX: false, wrapY: false, level: false, rounds: keep ? 30 : 46 });
      const o = { warp: new Float32Array(n * h * 4), weft: new Float32Array(n * h * 4), field: new Float32Array(n * h * 4) }, row = n * 4;
      for (const k in o) { if (keep) o[k].set(held[k].subarray(held.at * row, (held.at + keep) * row)); o[k].set(g[k].subarray((keep - from) * row), keep * row); }
      const line = f => Float32Array.from(ft, f), S = d.set, flatten = v => v < 0.5 ? v * 0.62 : 0.31 * Math.sqrt(v / 0.5), sy = line(t => t * S.rowGap), hwF = line(t => 0.48 * S.weftWide * t);
      const G = Object.assign({}, g, o, { h, up: null, sy, hwF, hrF: hwF.map(flatten), tileY: sy.reduce((a, b) => a + b, 0) });
      held = { n, d: d.threading.join(), rows: W.rows.slice(), at: 0, warp: o.warp, weft: o.weft, field: o.field };
      loom.cloth.load(G, { warp: W.warp.map(e => d.palette[d.warpColors[e]]), weft: W.rows.map(r => r.hex) }, d.fibre, { maxBake: 640 });
    }
    function threadLoom() {
      const d = W.d, S = d.set, sx = W.warp.map(e => d.warpThick[e]); let x = 0; const c = sx.map(s => { x += s; return x - s / 2; });
      loom.thread({ width: x, ends: W.warp.map((e, i) => ({ x: c[i], hw: 0.48 * S.warpWide * sx[i], space: sx[i], shaft: d.threading[e], rgb: lin(d.palette[d.warpColors[e]]) })) });
    }
    function paintLoom(ctx) {
      const d = W.d, a = W.act, k = loom.k, beatZ = loom.beatAt()[2], long = W.rows.length ? loom.cloth.g.tileY : 0, gap = W.rows.length ? loom.cloth.g.sy[W.rows.length - 1] : d.set.rowGap;
      loom.lifts.set(W.lifts); loom.beat = W.beat;
      const s = { rows: W.rows.length, length: long, shift: W.shift * W.shift * gap, shafts: d.shafts, glow: 0, shuttle: null, weft: [] };
      const rest = W.side * 7.7, hexNow = a ? a.row.hex : (W.colour || W.next().hex), rgb = lin(hexNow), hw = Math.max(0.03, 0.4 * d.set.weftWide * (a ? a.row.thick : 1) * k);
      let x = rest;
      if (a && a.part !== 'back') {
        x = a.part === 'open' ? -a.dir * 7.7 : -a.dir * 7.7 + a.dir * 15.4 * W.fly;
        const from = -a.dir * 5.03, tail = clamp(x, -5.1, 5.1);
        if (a.part === 'fly' && (x - from) * a.dir > 0) s.weft.push(from, -0.02, -0.06, 0, tail, 0.1, -2.35, 0, ...rgb, hw);
        if (a.part === 'wait') s.weft.push(from, -0.02, -0.06, 0, -from, 0.1, -2.35, 0, ...rgb, hw);
        if (a.part === 'beat') { const z = Math.min(-0.06, Math.max(-2.35, -3.3 + 0.2 + beatZ)), b = 1 - W.beat; s.weft.push(from, -0.02, -0.06 * (1 - b) - 0.06, 0, from * 0.2, 0.03, Math.max(-1.3, z), 0, ...rgb, hw, from * 0.2, 0.03, Math.max(-1.3, z), 0, -from, 0.05, Math.max(-2.35, z), 0, ...rgb, hw); }
      }
      if (a && a.part === 'fly' || Math.abs(x) > 6) s.shuttle = { x, y: 0.06 - (Math.abs(x) > 6.2 ? 0.02 : 0), z: -2.35 + 0.25 * Math.max(0, Math.abs(x) - 5.6), rgb };
      const f = st.free, cam = SC.loomCamera(f.w, f.h, f.w / f.h > 1.05 ? { pitch: 0.6, at: -2.2, wide: 14.5 } : { pitch: 0.74, at: f.w / f.h < 0.72 ? -1.5 : -1.8, wide: 12.7 });
      loom.draw(ctx, s, { camera: { eye: cam.eye, vp: M4.mul(fit(), cam.vp) } });
    }
    /* squeeze a camera made for the free part of the stage into the whole canvas */
    function fit() { const f = st.free; return M4.shift(f.w / cssW, f.h / cssH, (f.x + f.w / 2) / cssW * 2 - 1, 1 - (f.y + f.h / 2) / cssH * 2); }

    /* ---- finished cloth ---- */
    st.per = () => draft.perCm * 10;
    st.closest = () => 7 / st.per();
    st.setZoom = z => { st.zoom = clamp(z, 0, 1); st.lively(); };
    /* where the zoom should come down: a place where many colours meet */
    st.aim = () => {
      const d = draft, per = st.per(), tile = st.tile(d), W = d.threading.length, H = d.treadling.length, busy = (a, pal, i, n) => { const s = new Set(); for (let k = -5; k <= 5; k++) s.add(pal[a[D.mod(i + k, n)]]); return s.size; };
      let bx = -0.4, bz = 0.1, m = -1; for (let x = -1.2; x < 0.9; x += 0.02) { const v = busy(d.warpColors, d.palette, Math.round(D.mod(x * per, tile[0]) / tile[0] * W), W) - Math.abs(x + 0.4) * 0.3; if (v > m) { m = v; bx = x; } }
      m = -1; for (let z = -0.8; z < 0.9; z += 0.02) { const v = busy(d.weftColors, d.palette, Math.round(D.mod((1.5 - z) * per, tile[1]) / tile[1] * H), H) - Math.abs(z - 0.1) * 0.3; if (v > m) { m = v; bz = z; } }
      st.at = [bx + 0.02, 1.02, bz];
      if (new Set(d.warpColors.map(i => d.palette[i])).size > 2) st.flat = { x: D.mod(bx * per, tile[0]), y: D.mod((1.5 - bz) * per, tile[1]) };
    };
    /* threads across the free part of the stage when the cloth lies flat */
    const NEAR = 6;
    /* zoomed right out you see the whole repeat, however long it is, up to a limit */
    st.wide = () => { const t = st.tile(draft); return Math.max(150, draft.threading.length * 1.12, Math.min(420, t[1] * 1.1 * st.free.w / st.free.h)); };
    st.across = () => { const wide = st.wide(); return wide * Math.pow(NEAR / wide, st.zoom); };
    st.zoomFor = threads => { const wide = st.wide(); return clamp(Math.log(wide / threads) / Math.log(wide / NEAR), 0, 1); };
    st.pan = (dx, dy) => {
      if (st.view === 'flat') { const u = st.across() / st.free.w; st.flat.x -= dx * u * (st.over ? -1 : 1); st.flat.y += dy * u; }
      else {
        const cam = tableCam(), k = smooth(st.zoom / 0.55), u = cam.across / st.free.w;
        st.yaw = clamp(st.yaw - dx * 0.004 * (1 - k), -0.7, 0.7);
        st.at[0] = clamp(st.at[0] - dx * u * k, -2.55, 2.55); st.at[2] = clamp(st.at[2] - dy * u * k, -1.85, 1.2);
      }
      st.lively();
    };
    const tableCam = () => SC.tableCamera(st.free.w, st.free.h, { zoom: st.zoom, kind: 'folded', at: st.at, closest: st.closest(), yaw: st.yaw });
    st.turnOver = () => { if (st.calm || simple) { st.over = !st.over; dirty = true; ask(); return; } turning = { t: 0, from: st.over }; ask(); };
    st.showMarks = (m, seconds) => { st.marks = m; flash = seconds ? { left: seconds, all: seconds } : null; dirty = true; ask(); };

    function flatView(cloth, o) {
      const f = st.free, half = [st.across() / 2, st.across() / 2 * f.h / f.w], back = o.over, q = o.q || 1;
      const sx = cssW / f.w, sy = cssH / f.h, dir = back ? -1 : 1, ux = st.across() / f.w;
      const cx = st.flat.x + dir * (cssW / 2 - (f.x + f.w / 2)) * ux / q, cy = st.flat.y - (cssH / 2 - (f.y + f.h / 2)) * ux;
      return { centre: [cx, cy], half: [dir * half[0] * sx / q, half[1] * sy], side: dir, key: [-0.62 * dir, 0.55, 0.62], wave: 0.05, behind: [0.018, 0.024, 0.021], clip: q < 1 ? [st.flat.x - half[0], -1e9, st.flat.x + half[0], 1e9] : null };
    }
    function paintCloth(ctx) {
      const a = turning ? turning.t * Math.PI : 0, over = turning ? (a < Math.PI / 2 ? turning.from : !turning.from) : st.over;
      if (st.view === 'flat') { const v = flatView(table.cloth, { over, q: turning ? Math.max(0.02, Math.abs(Math.cos(a))) : 1 }); if (!v.clip) delete v.clip; E.flat(ctx, table.cloth, v); return; }
      const cam = tableCam();
      table.draw(ctx, { kind: 'folded', per: st.per(), over, turn: turning ? (a < Math.PI / 2 ? a : a - Math.PI) : 0 }, { eye: cam.eye, vp: M4.mul(fit(), cam.vp) });
    }
    function paintEdit(ctx) {
      const v = st.editor(); if (!v) return;
      E.flat(ctx, edit, { centre: [v.ox + (cssW / 2 - v.x) / v.s, v.oy + (v.y + v.h - cssH / 2) / v.s], half: [cssW / 2 / v.s, cssH / 2 / v.s], side: 1, wave: 0, key: [-0.55, 0.6, 0.72], behind: [0.03, 0.036, 0.033] });
    }

    function prepare() {
      if (!draft) return;
      if (st.place === 'weave') {
        if (!loom) loom = SC.Loom();
        if (warpOld) { threadLoom(); warpOld = false; held = null; rowsOld = true; }
        if (rowsOld) { weaveRows(); rowsOld = false; }
      } else if (st.place === 'draft') {
        if (!edit) edit = E.Cloth();
        if (editOld) { const k = GL.weave(draft, { even: true, wash: 0.5 }); edit.load(k.g, k.colours, k.fibre, { noBake: true }); editOld = false; edit.setMarks(st.marks); }
      } else {
        if (!table) table = SC.Table();
        if (clothOld) { const k = GL.weave(draft, { wash: st.wash }); table.cloth.load(k.g, k.colours, k.fibre); clothOld = false; }
      }
      const c = st.place === 'draft' ? edit : st.place === 'cloth' ? table.cloth : null;
      if (c) { if (c.marks !== st.marks) c.setMarks(st.marks); c.markOn = flash ? Math.min(1, flash.left / Math.min(0.7, flash.all)) : 1; }
    }
    st.washed = w => { st.wash = w; clothOld = true; dirty = true; ask(); };

    function frame(t) {
      raf = 0; if (document.hidden) return;
      const dt = last ? Math.min(0.06, (t - last) / 1000) : 0.016, gapMs = last ? t - last : 16; last = t;
      let moving = t < live;
      on.tick(dt);
      if (st.place === 'weave' && W.d) { if (W.now(dt)) moving = true; }
      if (turning) { turning.t += dt / 0.75; moving = true; if (turning.t >= 1) { st.over = !turning.from; turning = null; on.turned(); } }
      if (flash) { flash.left -= dt; dirty = true; moving = true; if (flash.left <= 0) { flash = null; st.marks = null; } }
      let more = false;
      if (simple) { if (dirty || moving) paintSimple(); dirty = false; if (moving) ask(); else last = 0; return; }
      if (!E || !draft) return;
      // keep movement smooth on slow machines by drawing fewer dots while things move
      if (wasMoving && moving && gapMs < 400) { ema += (gapMs - ema) * 0.15; if (ema > 24 && scale > 0.32) { scale *= 0.88; ema = 18; } else if (ema < 17.6 && scale < 1) scale = Math.min(1, scale * 1.02); }
      if (!st.fine && !wasMoving && !moving && t0 && gapMs > 110 && gapMs < 3000 && still > 0.5) { still = Math.max(0.5, still * 0.8); dirty = true; }
      prepare();
      const paint = st.place === 'weave' ? paintLoom : st.place === 'draft' ? paintEdit : paintCloth, f = st.free;
      if (wasMoving && !moving) { dirty = true; settleAt = t; }
      if (moving || dirty || t0) {
        more = E.render(paint, { scale: moving ? scale : still, restart: dirty || moving, moving, samples: st.place === 'draft' ? 6 : 14, background: st.place === 'draft' ? [0.03, 0.036, 0.033] : [0.012, 0.018, 0.015],
          vignette: st.place === 'draft' ? 0 : st.place === 'cloth' && st.view === 'flat' ? 0.25 : 0.4, rect: [(f.x + f.w / 2) / cssW, 1 - (f.y + f.h / 2) / cssH, 0.62 * f.w / cssW, 0.62 * f.h / cssH] });
      }
      t0 = more ? 1 : 0; dirty = false; wasMoving = moving;
      if (moving || more) ask(); else last = 0;
    }

    function paintSimple() {
      const c = flat2d.getContext('2d'), f = st.free; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#18201c'; c.fillRect(0, 0, cssW, cssH); if (!draft) return;
      const cols = d => ({ up: D.drawdown(d).up, warp: d.warpColors.map(i => d.palette[i]), weft: d.weftColors.map(i => d.palette[i]) });
      if (st.place === 'draft') { const v = st.editor(); if (v) squares(c, cols(draft), Object.assign({ marks: st.marks }, v)); return; }
      if (st.place === 'cloth') { const s = f.w / st.across(); squares(c, cols(draft), { x: 0, y: 0, w: cssW, h: cssH, s, ox: (st.over ? -1 : 1) * st.flat.x - (f.x + f.w / 2) / s, oy: st.flat.y - (cssH - f.y - f.h / 2) / s, back: st.over, marks: st.marks }); return; }
      const d = W.d, n = W.ends, s = Math.min(f.w * 0.92 / n, 14), h = W.rows.length, up = new Uint8Array(n * Math.max(1, h)); W.rows.forEach((r, p) => { for (let e = 0; e < n; e++) up[p * n + e] = r.lift >> (d.threading[W.warp[e]] - 1) & 1; });
      const x = f.x + (f.w - n * s) / 2, top = f.y + f.h * 0.3, warp = W.warp.map(e => d.palette[d.warpColors[e]]);
      warp.forEach((hex, i) => { c.fillStyle = hex; const lift = W.lifts[d.threading[W.warp[i]]]; c.globalAlpha = 0.55 + 0.45 * clamp(lift, 0, 1); c.fillRect(x + i * s + s * 0.15, f.y, s * 0.7, top - f.y); }); c.globalAlpha = 1;
      if (h) squares(c, { up, warp, weft: W.rows.map(r => r.hex) }, { x, y: top, w: n * s, h: cssH - top, s, ox: 0, oy: h - (cssH - top) / s, last: h });
      const a = W.act, X = a && a.part === 'fly' ? (-a.dir + 2 * a.dir * W.fly) : a && a.part === 'open' ? -a.dir : W.side; c.fillStyle = '#b98d55'; c.beginPath(); c.ellipse(x + n * s * (0.5 + X * 0.5), top - 24, 34, 8, 0, 0, 7); c.fill();
      c.fillStyle = '#8f6a3c'; c.fillRect(x - 10, top - 60 + 56 * W.beat, n * s + 20, 8);
    }

    /* ---- small pictures for the pattern book ---- */
    st.swatch = (d, w, h, o) => {
      o = o || {};
      if (!E) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), s = w / (o.across || 40); squares(x, { up: D.drawdown(d).up, warp: d.warpColors.map(i => d.palette[i]), weft: d.weftColors.map(i => d.palette[i]) }, { x: 0, y: 0, w, h, s, ox: o.x || 0, oy: o.y || 0 }); return x.getImageData(0, 0, w, h); }
      if (!small) small = E.Cloth();
      const k = GL.weave(d, { wash: 1 }), across = o.across || 40, tile = [k.g.tileX * d.threading.length / k.g.w, k.g.tileY * d.treadling.length / k.g.h];
      small.load(k.g, k.colours, k.fibre, { maxBake: 1024 });
      const cx = o.whole ? tile[0] / 2 : across / 2, cy = o.whole ? tile[1] / 2 : across / 2 * h / w;
      const im = E.swatch(small, w, h, { centre: [cx, cy], half: [across / 2, across / 2 * h / w], side: 1, wave: 0.02 });
      dirty = true; ask(); return im;
    };
    st.tile = d => [d.warpThick.reduce((a, b) => a + b, 0), d.weftThick.reduce((a, b) => a + b, 0) * d.set.rowGap];
    st.debug = () => ({ scale, still, ema, err: E ? E.gl.getError() : 0, simple });
    st.settled = () => !raf;
    size();
    return st;
  }

  root.Stage = Stage; root.Weaving = Weaving; root.squares = squares;
})(typeof globalThis !== 'undefined' ? globalThis : this);
