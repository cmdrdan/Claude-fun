/* The table: draws the paper and turns a finger or a mouse into folds and snips. Works in paper units; the sheet is 8 by 8. */
(function (root) {
'use strict';
const P = root.Paper;
const INK = '#2b1240', FRONT = '#fdfcff', BACK = '#7f52dd', TABLE = '#cbb9f2', PRINT = ['#ff6a1f', '#ffb21a', '#ff8f8f', '#ffb21a'];
const UP = -.16;

function Table(canvas, on) {
  const g = canvas.getContext('2d'), calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 1, H = 1, S = 40, OX = 0, OY = 0, shape = null, states = [], folds = [], cut = null, drag = null, anim = null, raf = 0, focus = null, hint = null, cam = [4, 4], aim = [4, 4], panning = 0;
  const toPaper = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left - OX) / S, (e.clientY - r.top - OY) / S]; };
  const stack = () => states[states.length - 1], segs = () => shape && shape.cut ? shape.cut : [];
  const smooth = t => t * t * (3 - 2 * t);

  function size() {
    const r = canvas.getBoundingClientRect(), d = Math.min(3, devicePixelRatio || 1); if (!r.width) return;
    W = r.width; H = r.height; canvas.width = Math.round(W * d); canvas.height = Math.round(H * d); g.setTransform(d, 0, 0, d, 0, 0); size.d = d;
    S = Math.min(W * .78, H * .8) / 8; settle(true); draw();
  }
  /* keep the folded paper in the middle of the table */
  function look(s) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const x of s) for (const [u, v] of P.lies(x)) { a = Math.min(a, u); b = Math.max(b, u); c = Math.min(c, v); d = Math.max(d, v); } aim = [(a + b) / 2, (c + d) / 2]; if (calm()) settle(true); else if (!panning) panning = requestAnimationFrame(pan); }
  function settle(now) { if (now) cam = aim; OX = W / 2 - cam[0] * S; OY = H / 2 - cam[1] * S; }
  function pan() { panning = 0; const d = [aim[0] - cam[0], aim[1] - cam[1]]; if (Math.hypot(...d) < .004) settle(true); else { cam = [cam[0] + d[0] * .16, cam[1] + d[1] * .16]; settle(); panning = requestAnimationFrame(pan); } if (!anim) draw(); }

  /* ---- drawing ---- */
  const trace = pts => { pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); };
  /* one flat bit of paper. m places it; `cuts` are lines already snipped */
  function bit(p, m, o = {}) {
    g.save(); g.transform(...m); g.beginPath(); trace(p);
    const turned = P.flipped(m); g.fillStyle = turned ? BACK : FRONT; g.fill(); g.lineWidth = .7 / S; g.strokeStyle = g.fillStyle; g.stroke();
    if (shape && shape.ink) {
      g.clip();
      if (!turned) shape.ink.forEach((q, i) => { g.fillStyle = PRINT[i % PRINT.length]; g.beginPath(); trace(q); g.fill(); });
      if (shape.ink.length > 1 && shape.nest && !turned) { g.fillStyle = FRONT; g.beginPath(); trace(shape.ink[1]); g.fill(); }
      if (o.cuts) { g.strokeStyle = TABLE; g.lineWidth = 3.2 / S; g.lineCap = 'square'; g.beginPath(); for (const [a, b] of o.cuts) { g.moveTo(...a); g.lineTo(...b); } g.stroke(); }
    }
    if (o.shade) { g.beginPath(); trace(p); g.fillStyle = `rgba(43,18,64,${o.shade})`; g.fill(); }
    g.restore();
    g.beginPath(); trace(p.map(q => P.at(m, q))); g.strokeStyle = 'rgba(43,18,64,.16)'; g.lineWidth = 1 / S; g.stroke();
  }
  function shadow(bits, high) {
    g.save(); g.shadowColor = 'rgba(43,18,64,.38)'; g.shadowBlur = (5 + 16 * high) * size.d; g.shadowOffsetY = (2 + 9 * high) * size.d; g.fillStyle = BACK; g.beginPath(); for (const x of bits) { const q = x.p.map(c => P.at(x.m, c)); trace(P.area(q) < 0 ? q.reverse() : q); } g.fill(); g.restore();
  }
  function leaves(list, o = {}) {
    for (let i = 0; i < list.length;) { let j = i; while (j < list.length && list[j].g === list[i].g) j++; const run = list.slice(i, j); shadow(run, 0); for (const x of run) bit(x.p, x.m, o); i = j; }
  }
  function dashes(list, strong) {
    if (!segs().length) return; g.save(); g.lineWidth = 1.7 / S; g.setLineDash([5 / S, 4 / S]); g.strokeStyle = INK; g.globalAlpha = strong ? .9 : .62; g.beginPath();
    for (const { s } of P.laid(list, segs())) { const flip = s[0][0] > s[1][0] + 1e-6 || (Math.abs(s[0][0] - s[1][0]) < 1e-6 && s[0][1] > s[1][1]); const [a, b] = flip ? [s[1], s[0]] : s; g.moveTo(...a); g.lineTo(...b); } g.stroke(); g.restore();
  }
  /* the stretch of a line that lies over the paper, a little longer at both ends */
  function reach(list, l, more = .5) {
    const d = [-l[1], l[0]], o = [l[0] * l[2], l[1] * l[2]]; let lo = 1e9, hi = -1e9;
    for (const x of list) { const q = P.lies(x); for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], u = P.side(l, a), v = P.side(l, b); if (u * v <= 1e-9 && Math.abs(u - v) > 1e-9) { const t = u / (u - v), p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], k = p[0] * d[0] + p[1] * d[1]; lo = Math.min(lo, k); hi = Math.max(hi, k); } else if (Math.abs(u) < 1e-6) { const k = a[0] * d[0] + a[1] * d[1]; lo = Math.min(lo, k); hi = Math.max(hi, k); } } }
    if (hi < lo) return null; return [[o[0] + d[0] * (lo - more), o[1] + d[1] * (lo - more)], [o[0] + d[0] * (hi + more), o[1] + d[1] * (hi + more)]];
  }
  function scissors(at, dir, open) {
    g.save(); g.translate(...at); g.rotate(Math.atan2(dir[1], dir[0])); g.scale(1 / S, 1 / S); const k = Math.max(.8, Math.min(1.25, S / 48)); g.scale(k, k);
    g.shadowColor = 'rgba(43,18,64,.35)'; g.shadowBlur = 5 * size.d; g.shadowOffsetY = 2 * size.d;
    for (const s of [1, -1]) {
      g.save(); g.scale(1, s); g.rotate(open);
      g.fillStyle = '#e9e6f4'; g.beginPath(); g.moveTo(26, 0); g.lineTo(-6, -4.5); g.lineTo(-9, 1); g.closePath(); g.fill();
      g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.ellipse(-24, 9.5, 10, 6.5, -.5, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.moveTo(-7, -1); g.lineTo(-16, 5); g.stroke(); g.restore();
    }
    g.shadowColor = 'transparent'; g.fillStyle = INK; g.beginPath(); g.arc(-4, 0, 2.2, 0, 7); g.fill(); g.restore();
  }
  function crease(l, list, glow) {
    const r = reach(list, l, glow ? .35 : .15); if (!r) return; g.save(); g.lineCap = 'round'; g.strokeStyle = glow ? INK : 'rgba(43,18,64,.5)'; g.lineWidth = (glow ? 3 : 1.5) / S; if (glow) g.setLineDash([1 / S, 8 / S]); g.beginPath(); g.moveTo(...r[0]); g.lineTo(...r[1]); g.stroke(); g.restore();
  }
  const dot = (p, r, c) => { g.beginPath(); g.arc(p[0], p[1], r / S, 0, 7); g.fillStyle = c; g.fill(); };
  function draw() {
    g.save(); g.setTransform(size.d, 0, 0, size.d, 0, 0); g.clearRect(0, 0, W, H); g.translate(OX, OY); g.scale(S, S);
    if (anim) anim.draw(anim.t); else if (cut) loose(1); else if (shape) {
      if (drag && drag.kind === 'fold' && drag.next) {
        const n = drag.next, top = n[n.length - 1].g; leaves(n.filter(x => x.g !== top)); const over = n.filter(x => x.g === top); shadow(over, .45); for (const x of over) bit(x.p, x.m); dashes(n); crease(drag.l, n); if (drag.snap) dot(drag.to, 6, INK);
      } else {
        const s = stack(); leaves(s); dashes(s, true);
        const c = hint || (focus && focus.l); if (c) crease(c, s, true);
        const go = segs().length && !drag && P.ready(s, segs()); if (go) { const r = reach(s, go, Math.min(.62, Math.max(.2, (W / S - 8) / 2 - 38 / S))); if (r) { const [a, b] = Math.abs(r[0][0] - r[1][0]) > Math.abs(r[0][1] - r[1][1]) === r[0][0] < r[1][0] ? r : [r[1], r[0]]; g.save(); g.strokeStyle = INK; g.lineWidth = 2.6 / S; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); g.restore(); scissors(a, [b[0] - a[0], b[1] - a[1]], .3); } }
        if (drag && drag.kind === 'fold') dot(drag.from, 6, INK);
        else if (over && !drag) dot(over, 5, 'rgba(43,18,64,.75)');
      }
      if (drag && drag.kind === 'snip') { const { a, b, l } = drag; const r = l && reach(stack(), l, .3); g.save(); g.strokeStyle = INK; g.lineWidth = 2 / S; g.setLineDash(drag.snap ? [] : [7 / S, 5 / S]); g.beginPath(); if (r) { g.moveTo(...r[0]); g.lineTo(...r[1]); } else { g.moveTo(...a); g.lineTo(...b); } g.stroke(); g.restore(); scissors(b, [b[0] - a[0], b[1] - a[1]], .16 + .14 * Math.abs(Math.sin((b[0] + b[1]) * 4))); }
    }
    g.restore();
  }

  /* ---- movement ---- */
  function run(ms, paint) {
    return new Promise(done => {
      if (calm() || ms <= 0) { anim = null; done(); return; }
      const t0 = performance.now(); anim = { t: 0, draw: paint };
      const step = now => { const t = Math.min(1, (now - t0) / ms); if (!anim) { done(); return; } anim.t = t; draw(); if (t < 1) raf = requestAnimationFrame(step); else { anim = null; done(); } };
      raf = requestAnimationFrame(step);
    });
  }
  /* a fold at angle th: 0 is flat open, pi is folded over */
  function hinge(l, th) { const [x, y, k] = l, c = Math.cos(th) - 1, s = Math.sin(th) * UP * 8 / 8, a = 1 + c * x * x, b = c * x * y + s * x, cc = c * x * y, d = 1 + c * y * y + s * y; return [a, b, cc, d, -k * (c * x), -k * (c * y + s)]; }
  function turning(before, after, l, th, cuts) {
    const top = Math.max(...after.map(x => x.g)), stay = after.filter(x => x.g !== top), over = after.filter(x => x.g === top), r = P.mirror(l), h = hinge(l, th);
    leaves(stay, { cuts }); const lift = Math.sin(th), bits = over.map(x => ({ p: x.p, m: P.then(h, P.then(r, x.m)) })); if (th < Math.PI / 2) bits.reverse(); shadow(bits, lift); for (const x of bits) bit(x.p, x.m, { cuts, shade: .16 * lift });
  }

  /* ---- after the snip ---- */
  function parts() {
    const big = cut.pieces[0], mid = [4, 4];
    cut.pieces.forEach((q, i) => {
      let a = 0, x = 0, y = 0; for (const p of q.bits) { const k = Math.abs(P.area(p)), c = p.reduce((s, v) => [s[0] + v[0] / p.length, s[1] + v[1] / p.length], [0, 0]); a += k; x += c[0] * k; y += c[1] * k; } q.c = [x / a, y / a];
      const edge = q.bits.some(p => p.some(([u, v]) => u < .01 || v < .01 || u > 7.99 || v > 7.99)), out = [q.c[0] - mid[0], q.c[1] - mid[1]], len = Math.hypot(...out);
      q.high = !edge; q.go = q === big && cut.pieces.some(z => z !== big) && len < 1.2 ? [0, 0] : edge ? (len < .2 ? [0, -.3] : [out[0] / len * .42, out[1] / len * .42]) : [out[0] * .1, out[1] * .1 - .16]; q.turn = q === big ? 0 : (i % 2 ? 1 : -1) * (edge ? .035 : .1);
    });
  }
  const moved = (q, t) => { const a = q.turn * t, c = Math.cos(a), s = Math.sin(a), [x, y] = q.c, k = q.high ? 1 + .04 * t : 1; return [c * k, s * k, -s * k, c * k, x - k * (c * x - s * y) + q.go[0] * t, y - k * (s * x + c * y) + q.go[1] * t]; };
  function loose(t) {
    const order = [...cut.pieces].sort((a, b) => a.high - b.high || b.area - a.area);
    for (const q of order) { const m = moved(q, t); shadow(q.bits.map(p => ({ p, m })), q.high ? .5 * t : .1 * t); for (const p of q.bits) bit(p, m); }
  }

  /* ---- folding and snipping, from any source ---- */
  const allowed = l => { const f = P.fold(stack(), l); return f && f.length < 400 ? f : null; };
  async function fold(l, quick) {
    const f = allowed(l); if (!f || anim || cut) return false; const b = stack(); hint = null; focus = null; over = null;
    look(f); if (!quick) await run(520, t => { turning(b, f, l, Math.PI * smooth(t)); });
    states.push(f); folds.push(l); draw(); on.fold(); return true;
  }
  async function snip(l) {
    if (anim || cut || !shape) return false; const res = P.snip(stack(), l); if (!res) { on.missed(); draw(); return false; }
    hint = null; focus = null; over = null; const s = stack(), r = reach(s, l, .5), d = [r[1][0] - r[0][0], r[1][1] - r[0][1]]; on.snipping();
    await run(620, t => { leaves(s); dashes(s); const e = [r[0][0] + d[0] * t, r[0][1] + d[1] * t]; g.save(); g.strokeStyle = TABLE; g.lineWidth = 3.5 / S; g.beginPath(); g.moveTo(...r[0]); g.lineTo(...e); g.stroke(); g.restore(); scissors(e, d, .1 + .22 * Math.abs(Math.sin(t * 13))); });
    const ms = Math.max(260, 620 - folds.length * 70);
    for (let i = folds.length; i > 0; i--) { on.opening(); look(states[i - 1]); await run(ms, t => turning(states[i - 1], states[i], folds[i - 1], Math.PI * (1 - smooth(t)), res.cuts)); }
    cut = { ...res, l }; parts(); look(states[0]); await run(700, t => loose(smooth(t))); draw(); on.cut(res, !!segs().length && P.sameLines(res.cuts, segs())); return true;
  }
  function undo() { if (anim) return false; hint = null; focus = null; if (cut) { cut = null; look(stack()); draw(); return true; } if (!folds.length) return false; const l = folds.pop(), a = states.pop(), b = stack(); look(b); run(420, t => turning(b, a, l, Math.PI * (1 - smooth(t)))).then(() => { draw(); on.fold(true); }); return true; }
  function load(s) { cancelAnimationFrame(raf); anim = null; shape = s; states = [P.sheet(Shapes.SHEET).map(x => ({ ...x, g: 0 }))]; folds = []; cut = null; drag = null; hint = null; focus = null; over = null; look(states[0]); draw(); }

  /* ---- hands ---- */
  let over = null; const DIST = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const hit = p => stack().some(x => P.inside(P.lies(x), p));
  function points() {
    const out = [], add = p => { if (!out.some(q => DIST(p, q) < 1e-4)) out.push(p); }; const s = stack();
    for (const x of s) for (const p of P.lies(x)) add(p); for (const { s: [a, b] } of P.laid(s, segs())) { add(a); add(b); } return out;
  }
  const grab = (p, r) => { let best = null; for (const q of points()) { const d = DIST(p, q); if (d < r && (!best || d < best.d)) best = { q, d }; } return best && best.q; };
  function begin(e) {
    if (anim || cut || !shape || (drag && drag.id !== e.pointerId)) return; const p = toPaper(e), touch = e.pointerType !== 'mouse', r = (touch ? 26 : 15) / S;
    const near = grab(p, r), onPaper = hit(p) || (near && DIST(p, near) < r * .55); hint = null; focus = null;
    if (onPaper) {
      const from = near || p, s = stack(), lands = [], seen = [];
      const add = (l, w) => { const u = P.side(l, from) < 0 ? [-l[0], -l[1], -l[2]] : l; if (P.side(u, from) < 1e-4) return; const to = P.at(P.mirror(u), from); if (seen.some(q => DIST(q, to) < 1e-3)) return; seen.push(to); if (P.fold(s, u)) lands.push({ to, l: u, w }); };
      P.creases(s, segs()).forEach(l => add(l, 1.35)); const pts = points(); if (near) pts.forEach(q => { if (DIST(q, from) > .2) add(P.between(from, q), 1); });
      if (near && !segs().length) { const edges = []; for (const x of s) { const q = P.lies(x); q.forEach((a, i) => { const l = P.tidy(P.line(a, q[(i + 1) % q.length])); if (DIST(a, q[(i + 1) % q.length]) > .3 && !edges.some(k => P.sameLine(k, l))) edges.push(l); }); } if (edges.length < 24) edges.forEach((a, i) => edges.slice(i + 1).forEach(b => P.bisect(a, b).forEach(l => add(l, 1)))); }
      drag = { kind: 'fold', id: e.pointerId, from, off: [from[0] - p[0], from[1] - p[1]], start: p, lands, r: (touch ? 22 : 15) / S };
    } else { const s = stack(), pts = points(), ls = P.lines(s, segs()).map(l => ({ l, w: 1.5 })); if (pts.length < 40) pts.forEach((a, i) => pts.slice(i + 1).forEach(b => { if (DIST(a, b) > .4) { const l = P.line(a, b); if (!ls.some(k => P.sameLine(k.l, l))) ls.push({ l, w: 1 }); } })); drag = { kind: 'snip', id: e.pointerId, a: p, b: p, lines: ls, r: (touch ? 22 : 13) / S }; }
    over = null; canvas.setPointerCapture(e.pointerId); e.preventDefault(); draw();
  }
  function move(e) {
    const p = toPaper(e);
    if (!drag) { if (e.pointerType === 'mouse' && !anim && !cut && shape) { const q = grab(p, 15 / S), had = over; over = q || null; canvas.style.cursor = q || hit(p) ? 'grab' : 'crosshair'; if (had !== over) draw(); } return; }
    if (e.pointerId !== drag.id) return;
    if (drag.kind === 'fold') {
      const to = [p[0] + drag.off[0], p[1] + drag.off[1]]; let best = null; for (const c of drag.lands) { const d = DIST(c.to, to) / c.w; if (d < drag.r && (!best || d < best.d)) best = { c, d }; }
      if (DIST(to, drag.from) < 12 / S) { drag.next = null; drag.l = null; } else if (best) { if (drag.l !== best.c.l) { drag.l = best.c.l; drag.next = P.fold(stack(), drag.l); on.click(); } drag.snap = true; drag.to = best.c.to; }
      else { drag.snap = false; drag.to = to; const l = P.between(to, drag.from); drag.l = l; drag.next = P.fold(stack(), l); }
      canvas.style.cursor = 'grabbing';
    } else {
      drag.b = p; drag.l = null; drag.snap = false;
      if (DIST(drag.a, p) > 30 / S) { const l = P.line(drag.a, p); let best = null; for (const k of drag.lines) { const d = Math.max(Math.abs(P.side(k.l, drag.a)), Math.abs(P.side(k.l, p))) / k.w; if (d < drag.r && (!best || d < best.d)) best = { k, d }; } if (best) { const n = best.k.l, dir = [-n[1], n[0]], fwd = dir[0] * (p[0] - drag.a[0]) + dir[1] * (p[1] - drag.a[1]) >= 0; drag.l = fwd ? n : [-n[0], -n[1], -n[2]]; drag.snap = true; } else drag.l = l; }
    }
    draw();
  }
  function end(e) {
    if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; canvas.style.cursor = '';
    if (e.type === 'pointercancel') { draw(); return; }
    if (d.kind === 'fold') { if (d.next && d.next.length < 400) { states.push(d.next); folds.push(d.l); look(d.next); draw(); on.fold(); } else { draw(); on.tapped(); } }
    else if (d.l && DIST(d.a, d.b) > 1.2) snip(d.l); else { draw(); on.tapped(true); }
  }
  canvas.addEventListener('pointerdown', begin); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); canvas.addEventListener('pointerleave', () => { if (!drag && over) { over = null; draw(); } });
  /* with keys: arrows look through the folds that bring two lines together, Enter does it */
  canvas.addEventListener('keydown', e => {
    if (anim || !shape) return; const k = e.key;
    if (k === 'Backspace' || k === 'Delete') { undo() && on.undone(); e.preventDefault(); return; }
    if (cut) return; const go = P.ready(stack(), segs());
    if (/^Arrow/.test(k)) { const cs = P.creases(stack(), segs()).filter(l => P.fold(stack(), l)); if (!cs.length) return; const i = focus ? focus.i : -1, n = (i + (/Right|Down/.test(k) ? 1 : cs.length - (i < 0 ? 0 : 1))) % cs.length; focus = { i: n, l: cs[n] }; hint = null; on.focused(n + 1, cs.length); draw(); e.preventDefault(); }
    else if (k === 'Enter' || k === ' ') { if (focus) fold(P.gentle(stack(), focus.l)); else if (go) snip(go); else on.tapped(); e.preventDefault(); }
  });
  new ResizeObserver(size).observe(canvas);
  return { load, fold, snip, undo, size, draw, get folds() { return folds; }, get stack() { return stack(); }, get cut() { return cut; }, get busy() { return !!anim; }, get shape() { return shape; }, ready: () => segs().length ? P.ready(stack(), segs()) : null, view: () => ({ s: S, x: OX, y: OY }), reach: (l, more) => reach(stack(), l, more), hint(l) { hint = l; draw(); }, get hinted() { return hint; } };
}
root.Table = Table; root.Table.COLOURS = { INK, FRONT, BACK, TABLE, PRINT };
})(globalThis);
