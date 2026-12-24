/* The draft on squared paper. The cloth shows through a window in the middle;
   threading is above it, treadling beside it, and the tie-up joins the two. */
(function (root) {
  'use strict';
  const D = root.Draft, { mod, clamp, count } = D;
  const INK = '#1E2A4A', PAPER = '#E9EEE6', RULE = 'rgba(70,122,104,.42)', HEAVY = 'rgba(46,92,75,.85)', WELD = '#E2B93B';
  const DYE = hex => D.colourName(hex).toLowerCase();
  const list = a => a.length < 2 ? String(a[0]) : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

  /* canvas: the paper. on: {draft(), begin(), change(draft), end(before), say(text), pot(), free(), moved(), touched(part), marks(cells|null, seconds)} */
  function Editor(canvas, on) {
    const ed = { s: 0, ox: 0, oy: 0, want: null, part: 'threading', cursor: { e: 0, p: 0, s: 1, t: 1 }, many: false, look: null, focus: false };
    const ctx = canvas.getContext('2d'); let W = 1, H = 1, dpr = 1, G = null, stroke = null; const fingers = new Map(); let pinch = null;

    function layout() {
      const d = on.draft(), f = on.free(), narrow = f.w < 560, pad = narrow ? 6 : 18;
      const fitS = () => {
        const cols = d.treadles + 1, most = (f.w * (narrow ? 0.5 : 0.42)) / cols, tall = (f.h * 0.46) / (d.shafts + 1);
        const wish = narrow ? 21 : 24; let s = Math.min(wish, most, tall);
        if (d.threading.length > 60) s = Math.min(s, Math.max(narrow ? 11 : 12, (f.w - pad * 2 - 44) / (cols + 64)));
        if (ed.want) s = Math.min(s, (f.h - 72) / (d.shafts + 1 + ed.want.rows));    // enough rows to see the place that is wanted
        return Math.max(10, Math.round(s));
      };
      const fresh = !ed.s; if (fresh) ed.s = fitS();
      const s = ed.s, num = Math.max(16, Math.min(22, s)), head = 20;
      const right = (d.treadles + 1) * s + 5, top = head + (d.shafts + 1) * s + 5;
      const bx = Math.round(f.x + f.w - pad - right), by = Math.round(f.y + top + num);
      G = { s, num, d, X: Math.round(f.x + pad), Y: by, w: bx - num - Math.round(f.x + pad), h: Math.round(f.y + f.h) - by - (narrow ? 22 : 26), tx: bx, warpBar: Math.round(f.y + head), ty: Math.round(f.y + head + s + 5), f, narrow };
      G.wefBar = bx + d.treadles * s + 5;
      const vw = G.w / s, vh = G.h / s;
      if (fresh && ed.want) { ed.ox = Math.round(ed.want.e + 0.5 - vw / 2); ed.oy = Math.round(ed.want.p + 0.5 - vh / 2); }
      const most = (n, v) => ed.want ? n : n > v ? Math.max(0, n - Math.floor(v) + 1) : 0;
      ed.ox = clamp(ed.ox, 0, most(d.threading.length, vw)); ed.oy = clamp(ed.oy, 0, most(d.treadling.length, vh));
      return G;
    }
    ed.fit = () => { ed.s = 0; ed.ox = 0; ed.oy = 0; ed.look = null; ed.want = null; };
    /* bring one crossing to the middle, with this many rows around it */
    ed.show = want => { ed.want = want; ed.s = 0; ed.draw(); };
    ed.zoom = (k, x, y) => {
      if (!G) return; const s0 = ed.s, s1 = clamp(Math.round(s0 * k) === s0 ? s0 + (k > 1 ? 1 : -1) : Math.round(s0 * k), 6, 44), f = G.f;
      if ((G.d.treadles + 1) * s1 + 90 > f.w || (G.d.shafts + 1) * s1 + 90 > f.h) return;
      const cx = x == null ? 0 : (x - G.X) / s0, cy = y == null ? 0 : (G.Y + G.h - y) / s0; ed.s = s1; ed.ox += cx - cx * s0 / s1; ed.oy += cy - cy * s0 / s1; on.moved();
    };
    ed.view = () => { const g = layout(); return { x: g.X, y: g.Y, w: g.w, h: g.h, s: g.s, ox: ed.ox, oy: ed.oy }; };

    let was = ''; ed.draw = () => {
      const r = canvas.parentElement.getBoundingClientRect(); W = r.width; H = r.height; dpr = Math.min(2, root.devicePixelRatio || 1);
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
      const g = layout(); const key = [g.X, g.Y, g.w, g.h].join(); if (key !== was) { was = key; on.placed(g); } const d = g.d, s = g.s, c = ctx, nW = d.threading.length, nH = d.treadling.length, look = ed.look;
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); c.fillStyle = PAPER; c.fillRect(0, 0, W, H);
      const yOf = sh => g.ty + (d.shafts - sh) * s, xOf = t => g.tx + (t - 1) * s, xe = e => g.X + (e - ed.ox) * s, yp = p => g.Y + g.h - (p + 1 - ed.oy) * s;
      const box = (x, y, w, h, fn) => { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); fn(); c.restore(); };
      const rules = (x0, y0, x1, y1, ax, ay, sx, sy) => { // lines every square, heavier every fourth
        c.lineWidth = 1;
        for (let i = Math.ceil((x0 - ax) / s); ax + i * s <= x1 + 0.5; i++) { c.strokeStyle = (i + sx) % 4 === 0 ? HEAVY : RULE; const x = Math.round(ax + i * s) + 0.5; c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y1); c.stroke(); }
        for (let i = Math.ceil((y0 - ay) / s); ay + i * s <= y1 + 0.5; i++) { c.strokeStyle = (i + sy) % 4 === 0 ? HEAVY : RULE; const y = Math.round(ay + i * s) + 0.5; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); }
      };
      const mark = (x, y, ghost) => { const q = Math.max(1, s * 0.13); c.fillStyle = ghost ? 'rgba(30,42,74,.34)' : INK; c.fillRect(x + q + 0.5, y + q + 0.5, s - 2 * q, s - 2 * q); };
      const e0 = Math.floor(ed.ox), e1 = Math.ceil(ed.ox + g.w / s), p0 = Math.floor(ed.oy), p1 = Math.ceil(ed.oy + g.h / s);
      const band = 'rgba(226,185,59,.38)';

      // the window onto the cloth
      c.clearRect(g.X, g.Y, g.w, g.h);

      box(g.X, g.f.y, g.w, g.Y - g.f.y, () => {
        if (look && look.sh) { c.fillStyle = band; c.fillRect(g.X, yOf(look.sh), g.w, s); }
        if (look && look.e != null) { c.fillStyle = band; c.fillRect(xe(look.e), g.warpBar, s, g.Y - g.warpBar); }
        rules(g.X, g.ty, g.X + g.w, g.ty + d.shafts * s, g.X - ed.ox * s, g.ty + d.shafts * s, 0, 0);
        for (let e = e0; e < e1; e++) {
          const i = mod(e, nW), ghost = e < 0 || e >= nW, x = xe(e);
          if (d.threading[i]) mark(x, yOf(d.threading[i]), ghost);
          c.globalAlpha = ghost ? 0.5 : 1; c.fillStyle = d.palette[d.warpColors[i]]; c.fillRect(x + 0.5, g.warpBar, s - 1, s - 1); c.globalAlpha = 1;
        }
        if (nW >= ed.ox && nW < e1) { c.fillStyle = '#A8392B'; c.fillRect(xe(nW) - 0.75, g.ty - 3, 2.5, d.shafts * s + 6); }
      });
      box(g.tx - 1, g.Y, W - g.tx + 1, g.h + 1, () => {
        const wide = d.treadles * s;
        if (look && look.ts) for (const t of look.ts) { c.fillStyle = band; c.fillRect(xOf(t), g.Y, s, g.h); }
        if (look && look.p != null) { c.fillStyle = band; c.fillRect(g.tx, yp(look.p), g.wefBar + s - g.tx, s); }
        rules(g.tx, g.Y, g.tx + wide, g.Y + g.h, g.tx, g.Y + g.h + ed.oy * s, 0, 0);
        for (let p = p0; p < p1; p++) {
          const i = mod(p, nH), ghost = p < 0 || p >= nH, y = yp(p);
          for (let t = 1; t <= d.treadles; t++) if (d.treadling[i] >> (t - 1) & 1) mark(xOf(t), y, ghost);
          c.globalAlpha = ghost ? 0.5 : 1; c.fillStyle = d.palette[d.weftColors[i]]; c.fillRect(g.wefBar, y + 0.5, s - 1, s - 1); c.globalAlpha = 1;
        }
        if (nH >= ed.oy && nH < p1) { c.fillStyle = '#A8392B'; c.fillRect(g.tx - 3, yp(nH - 1) - 0.75, wide + 6, 2.5); }
      });
      // tie-up
      const tw = d.treadles * s, th = d.shafts * s;
      if (look && look.sh) { c.fillStyle = band; c.fillRect(g.tx, yOf(look.sh), tw, s); }
      if (look && look.ts) for (const t of look.ts) { c.fillStyle = band; c.fillRect(xOf(t), g.ty, s, th); }
      rules(g.tx, g.ty, g.tx + tw, g.ty + th, g.tx, g.ty + th, 0, 0);
      for (let t = 1; t <= d.treadles; t++) for (let sh = 1; sh <= d.shafts; sh++) if (d.tieup[t - 1] >> (sh - 1) & 1) mark(xOf(t), yOf(sh), false);
      if (look && look.sh && look.ts) for (const t of look.ts) { c.strokeStyle = '#A8392B'; c.lineWidth = 2.5; c.strokeRect(xOf(t) + 1, yOf(look.sh) + 1, s - 1, s - 1); }
      c.strokeStyle = HEAVY; c.lineWidth = 1.5; c.strokeRect(g.X + 0.5, g.ty + 0.5, g.w, th); c.strokeRect(g.tx + 0.5, g.ty + 0.5, tw, th); c.strokeRect(g.tx + 0.5, g.Y + 0.5, tw, g.h); c.strokeRect(g.X + 0.5, g.Y + 0.5, g.w, g.h);

      // numbers serve both neighbours
      c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; const small = Math.min(14, Math.max(9, s * 0.62));
      c.font = `500 ${small}px "Alegreya Sans", "Gill Sans", "Trebuchet MS", sans-serif`;
      for (let sh = 1; sh <= d.shafts; sh++) c.fillText(sh, g.tx - g.num / 2, yOf(sh) + s / 2 + 1);
      for (let t = 1; t <= d.treadles; t++) c.fillText(t, xOf(t) + s / 2, g.Y - g.num / 2 + 1);
      c.font = `700 ${g.narrow ? 14 : 16}px "Alegreya Sans", "Gill Sans", "Trebuchet MS", sans-serif`; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      c.fillText('Threading', g.X, g.f.y + 15); c.textAlign = 'right'; c.fillText('Tie-up', g.tx + tw, g.f.y + 15);
      c.fillText('Treadling', Math.max(g.tx + tw, g.tx + 4), g.Y + g.h + 17);
      // which crossing is being asked about
      if (look && look.e != null && look.p != null) { c.strokeStyle = '#fff'; c.lineWidth = 3.5; const x = xe(look.e), y = yp(look.p); box(g.X, g.Y, g.w, g.h, () => { c.strokeRect(x, y, s, s); c.strokeStyle = '#A8392B'; c.lineWidth = 2; c.strokeRect(x, y, s, s); }); }
      if (ed.focus) {
        const q = ed.cursor; c.strokeStyle = '#A8392B'; c.lineWidth = 3; let r = null;
        if (ed.part === 'threading') r = [xe(q.e), yOf(q.s)]; else if (ed.part === 'treadling') r = [xOf(q.t), yp(q.p)]; else if (ed.part === 'cloth') r = [xe(q.e), yp(q.p)]; else if (ed.part === 'tieup') r = [xOf(q.t), yOf(q.s)]; else r = q.weft ? [g.wefBar, yp(q.p)] : [xe(q.e), g.warpBar];
        c.strokeRect(r[0] - 1, r[1] - 1, s + 2, s + 2);
      }
    };

    /* ---- where is the finger? ---- */
    function where(x, y) {
      const g = G, d = g.d, s = g.s, slack = s * 0.4, e = Math.floor((x - g.X) / s + ed.ox), p = Math.floor((g.Y + g.h - y) / s + ed.oy);
      const sh = d.shafts - Math.floor((y - g.ty) / s), t = Math.floor((x - g.tx) / s) + 1, inX = x >= g.X && x < g.X + g.w, inY = y >= g.Y && y < g.Y + g.h;
      if (inX && inY) return { part: 'cloth', e, p };
      if (inX && y >= g.ty - 2 && y < g.ty + d.shafts * s + slack) return { part: 'threading', e: mod(e, d.threading.length), at: e, s: clamp(sh, 1, d.shafts) };
      if (inX && y >= g.warpBar - 10 && y < g.ty - 2) return { part: 'warp', e: mod(e, d.threading.length), at: e };
      if (x >= g.tx - 2 && x < g.tx + d.treadles * s + 2 && inY) return { part: 'treadling', p: mod(p, d.treadling.length), at: p, t: clamp(t, 1, d.treadles) };
      if (x >= g.tx - 2 && x < g.tx + d.treadles * s + 4 && y >= g.ty - slack && y < g.ty + d.shafts * s + slack) return { part: 'tieup', t: clamp(t, 1, d.treadles), s: clamp(sh, 1, d.shafts) };
      if (x >= g.tx + d.treadles * s + 2 && inY) return { part: 'weft', p: mod(p, d.treadling.length), at: p };
      return null;
    }
    const within = (part, x, y) => { const g = G, d = g.d, s = g.s; const e = Math.floor((x - g.X) / s + ed.ox), p = Math.floor((g.Y + g.h - y) / s + ed.oy), sh = clamp(d.shafts - Math.floor((y - g.ty) / s), 1, d.shafts), t = clamp(Math.floor((x - g.tx) / s) + 1, 1, d.treadles); return { part, at: part === 'treadling' || part === 'weft' ? p : e, e: mod(e, d.threading.length), p: mod(p, d.treadling.length), s: sh, t }; };

    /* one square of the draft, set to what the stroke is painting */
    function put(d, q, st) {
      const c = D.cloneDraft(d);
      if (q.part === 'threading') { if (c.threading[q.e] === q.s) return null; c.threading[q.e] = q.s; }
      else if (q.part === 'treadling') { const b = 1 << (q.t - 1); if (st.many) { const n = st.on ? c.treadling[q.p] | b : c.treadling[q.p] & ~b; if (n === c.treadling[q.p]) return null; c.treadling[q.p] = n; } else { if (c.treadling[q.p] === b) return null; c.treadling[q.p] = b; } }
      else if (q.part === 'tieup') { const b = 1 << (q.s - 1), n = st.on ? c.tieup[q.t - 1] | b : c.tieup[q.t - 1] & ~b; if (n === c.tieup[q.t - 1]) return null; c.tieup[q.t - 1] = n; }
      else { const hex = on.pot(); let i = c.palette.findIndex(h => h.toLowerCase() === hex.toLowerCase()); if (i < 0) { i = c.palette.length; c.palette.push(hex); } const a = q.part === 'warp' ? c.warpColors : c.weftColors, k = q.part === 'warp' ? q.e : q.p; if (a[k] === i) return null; a[k] = i; }
      return c;
    }
    const manyNow = d => ed.many || d.treadling.some(m => m & (m - 1));
    function strokeFor(q, d) { return { many: manyNow(d), on: q.part === 'tieup' ? !(d.tieup[q.t - 1] >> (q.s - 1) & 1) : q.part === 'treadling' ? !(d.treadling[q.p] >> (q.t - 1) & 1) : true }; }

    /* what just happened, in plain words */
    function tell(q, a, b) {
      const ch = D.changedCells(a, b); if (!ch) return ''; const n = ch.cells.length, sq = count(n, 'crossing');
      if (q.part === 'threading') return `Warp thread ${q.e + 1} is now on shaft ${q.s}. ${n ? `That changed ${sq}, all along one warp thread.` : 'The cloth stays the same.'}`;
      if (q.part === 'treadling') { const t = D.listOf(b.treadling[q.p]); return `Row ${q.p + 1} now presses ${t.length ? (t.length > 1 ? 'treadles ' : 'treadle ') + list(t) : 'nothing'}. ${n ? `That changed ${sq}, all in one row.` : 'The cloth stays the same.'}`; }
      if (q.part === 'tieup') return `Treadle ${q.t} ${b.tieup[q.t - 1] >> (q.s - 1) & 1 ? 'now lifts' : 'no longer lifts'} shaft ${q.s}. ${n ? `That changed ${sq}: everywhere the two meet.` : `No row uses treadle ${q.t} with shaft ${q.s} yet, so the cloth stays the same.`}`;
      return `${q.part === 'warp' ? 'Warp thread' : 'Row'} ${(q.part === 'warp' ? q.e : q.p) + 1} is now ${DYE(on.pot())}. You can see it at ${sq}, wherever that thread is on top.`;
    }
    ed.explain = (e, p) => {
      const d = on.draft(), E = mod(e, d.threading.length), P = mod(p, d.treadling.length), sh = d.threading[E], ts = D.listOf(d.treadling[P]), up = D.lift(d, d.treadling[P]), over = sh && up >> (sh - 1) & 1;
      ed.look = { e, p, sh, ts }; ed.draw();
      const lifts = D.listOf(up);
      return `Warp thread ${E + 1} is on shaft ${sh}. Row ${P + 1} presses ${ts.length ? `treadle${ts.length > 1 ? 's' : ''} ${list(ts)}` : 'no treadle'}, lifting ${lifts.length ? `shaft${lifts.length > 1 ? 's' : ''} ${list(lifts)}` : 'nothing'}. So the ${over ? 'warp' : 'weft'} thread is on top here.`;
    };
    ed.clear = () => { if (ed.look) { ed.look = null; ed.draw(); } };

    function paint(q) {
      const now = on.draft(), next = put(now, q, stroke); if (!next) return;
      if (!stroke.done) { stroke.before = now; on.begin(); stroke.done = true; }
      on.change(next); stroke.cells = D.changedCells(stroke.before, next); on.marks(stroke.cells ? stroke.cells.cells : null, 0); stroke.q = q; stroke.steps++;
      on.say(stroke.steps > 1 && q.part !== 'tieup' ? `${q.part === 'threading' || q.part === 'warp' ? 'You are changing warp threads.' : 'You are changing rows.'} So far ${count(stroke.cells ? stroke.cells.cells.length : 0, 'crossing')} of the cloth ${stroke.cells && stroke.cells.cells.length === 1 ? 'has' : 'have'} changed.` : tell(q, now, next));
    }
    function line(a, b) { // fill the squares between two places, so quick strokes leave no gaps
      const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) / (G.s * 0.5), k = Math.max(1, Math.ceil(n));
      for (let i = 1; i <= k; i++) paint(within(stroke.part, a.x + (b.x - a.x) * i / k, a.y + (b.y - a.y) * i / k));
    }
    const at = ev => { const r = canvas.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; };
    canvas.addEventListener('pointerdown', ev => {
      if (ev.button > 0) return; const m = at(ev); fingers.set(ev.pointerId, m); try { canvas.setPointerCapture(ev.pointerId); } catch (_) { /* fine without */ }
      if (fingers.size === 2) { finish(true); const [a, b] = [...fingers.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: ed.s }; stroke = null; return; }
      const q = where(m.x, m.y); if (!q) return;
      if (q.part === 'cloth') { stroke = { part: 'cloth', from: m, ox: ed.ox, oy: ed.oy, q, moved: false }; return; }
      ed.look = null; stroke = Object.assign({ part: q.part, last: m, steps: 0, done: false }, strokeFor(q, on.draft()));
      on.touched(q.part); if (q.part !== 'warp' && q.part !== 'weft') Object.assign(ed.cursor, q.e != null ? { e: q.e } : {}, q.p != null ? { p: q.p } : {}, q.s ? { s: q.s } : {}, q.t ? { t: q.t } : {});
      paint(q); if (!stroke.done) on.say(q.part === 'threading' ? `Warp thread ${q.e + 1} is on shaft ${q.s} already.` : q.part === 'treadling' ? `Row ${q.p + 1} presses treadle ${q.t} already.` : `That thread is ${DYE(on.pot())} already.`);
    });
    canvas.addEventListener('pointermove', ev => {
      const m = at(ev); if (fingers.has(ev.pointerId)) fingers.set(ev.pointerId, m);
      if (pinch && fingers.size === 2) { const [a, b] = [...fingers.values()], k = Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, want = clamp(Math.round(pinch.s * k), 6, 44); if (want !== ed.s) ed.zoom(want / ed.s, (a.x + b.x) / 2, (a.y + b.y) / 2); return; }
      if (!stroke || !fingers.has(ev.pointerId)) { const q = G && where(m.x, m.y); canvas.style.cursor = !q ? '' : q.part === 'cloth' ? 'help' : 'crosshair'; return; }
      if (stroke.part === 'cloth') { const dx = m.x - stroke.from.x, dy = m.y - stroke.from.y; if (stroke.moved || Math.hypot(dx, dy) > 7) { stroke.moved = true; ed.ox = Math.round(stroke.ox - dx / G.s); ed.oy = Math.round(stroke.oy + dy / G.s); on.moved(); } return; }
      line(stroke.last, m); stroke.last = m;
    });
    function finish(off) {
      const s = stroke; stroke = null; if (!s) return;
      if (s.part === 'cloth') { if (!s.moved && !off) on.asked(ed.explain(s.q.e, s.q.p), s.q); return; }
      if (s.done) { on.marks(s.cells ? s.cells.cells : null, 1.6); on.end(s.before); }
    }
    const up = ev => { fingers.delete(ev.pointerId); if (fingers.size < 2) pinch = null; if (!fingers.size) finish(ev.type === 'pointercancel'); };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', ev => { ev.preventDefault(); const m = at(ev); if (ev.ctrlKey || ev.metaKey) ed.zoom(ev.deltaY < 0 ? 1.1 : 0.9, m.x, m.y); else { ed.ox += Math.sign(ev.shiftKey ? ev.deltaY : ev.deltaX) * 2; if (!ev.shiftKey) ed.oy -= Math.sign(ev.deltaY) * 2; on.moved(); } }, { passive: false });

    /* ---- keyboard ---- */
    canvas.addEventListener('focus', () => { ed.focus = canvas.matches(':focus-visible'); ed.draw(); });
    canvas.addEventListener('blur', () => { ed.focus = false; ed.draw(); });
    canvas.addEventListener('keydown', ev => {
      const d = on.draft(), q = ed.cursor, k = ev.key, dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[k];
      if (!dir && k !== ' ' && k !== 'Enter') return; ev.preventDefault(); ev.stopPropagation(); ed.focus = true;
      if (dir) {
        const [x, y] = dir;
        if (ed.part === 'threading') { q.e = mod(q.e + x, d.threading.length); q.s = clamp(q.s + y, 1, d.shafts); }
        else if (ed.part === 'treadling') { q.t = clamp(q.t + x, 1, d.treadles); q.p = mod(q.p + y, d.treadling.length); }
        else if (ed.part === 'tieup') { q.t = clamp(q.t + x, 1, d.treadles); q.s = clamp(q.s + y, 1, d.shafts); }
        else if (ed.part === 'cloth') { q.e = mod(q.e + x, d.threading.length); q.p = mod(q.p + y, d.treadling.length); }
        else if (x) { q.weft = false; q.e = mod(q.e + x, d.threading.length); } else { q.weft = true; q.p = mod(q.p + y, d.treadling.length); }
        const vw = Math.floor(G.w / G.s), vh = Math.floor(G.h / G.s); if (q.e < ed.ox) ed.ox = q.e; if (q.e >= ed.ox + vw) ed.ox = q.e - vw + 1; if (q.p < ed.oy) ed.oy = q.p; if (q.p >= ed.oy + vh) ed.oy = q.p - vh + 1;
        on.moved(); on.say(ed.part === 'threading' ? `Threading: warp thread ${q.e + 1}, shaft ${q.s}.` : ed.part === 'treadling' ? `Treadling: row ${q.p + 1}, treadle ${q.t}.` : ed.part === 'tieup' ? `Tie-up: treadle ${q.t}, shaft ${q.s}.` : ed.part === 'cloth' ? `Cloth: warp thread ${q.e + 1}, row ${q.p + 1}.` : q.weft ? `Colour of row ${q.p + 1}.` : `Colour of warp thread ${q.e + 1}.`);
      } else if (k === 'Enter' || ed.part === 'cloth') on.asked(ed.explain(q.e, q.p), { e: q.e, p: q.p });
      else {
        const part = ed.part === 'colours' ? (q.weft ? 'weft' : 'warp') : ed.part, c = { part, e: q.e, p: Math.min(q.p, d.treadling.length - 1), s: q.s, t: q.t };
        stroke = Object.assign({ part, steps: 0, done: false }, strokeFor(c, d)); paint(c); finish();
      }
    });
    return ed;
  }
  root.DraftEditor = Editor;
})(typeof globalThis !== 'undefined' ? globalThis : this);
