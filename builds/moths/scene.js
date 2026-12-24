/* What you see: the bark, the moths on it, the light of the day, and the bird. */
(function (root) {
'use strict';
const { Noise: N, Trees: T, Moth: M } = root, { clamp, step, mix } = N;
const BLUE = '#5f7f9e', DEEP = '#3f5c78', INK = '#14171c', RUST = '#c9743a', PEACH = '#eda56c';
const make = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* one moth as a small picture, `unit` dots to a moth length */
function sprite(g, unit) {
  const m = M.wings(g, unit), pad = Math.ceil(unit * .14), c = make(m.w + pad * 2, m.h + pad * 2), x = c.getContext('2d'), tmp = make(m.w, m.h); tmp.getContext('2d').putImageData(new ImageData(M.picture(m), m.w, m.h), 0, 0);
  /* feelers, folded back a little as they are at rest */
  const o = new Uint8ClampedArray(4), col = M.colour(g, 0); N.rgb(col[0] * .62, col[1] * .8, col[2] * .8, o, 0); x.strokeStyle = `rgb(${o[0]},${o[1]},${o[2]})`; x.lineWidth = Math.max(.8, unit * .013); x.lineCap = 'round'; x.globalAlpha = .75; const X = m.cx + pad, Y = m.cy + pad; for (const s of [1, -1]) { x.beginPath(); x.moveTo(X + s * unit * .02, Y - unit * .3); x.quadraticCurveTo(X + s * unit * .1, Y - unit * .43, X + s * unit * .21, Y - unit * .4); x.stroke(); } x.globalAlpha = 1;
  x.drawImage(tmp, pad, pad); return { c, cx: X, cy: Y, unit: m.unit, g };
}

class Scene {
  constructor(canvas) { this.cv = canvas; this.g = canvas.getContext('2d'); this.w = this.h = 0; this.moths = []; this.bits = []; this.bird = null; this.light = 0; this.fade = 1; this.rings = 0; this.away = 0; this.dirty = true; this.cursor = null; this.wall = null; this.job = null; const loop = t => { this.frame(t); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
  size() {
    const r = this.cv.getBoundingClientRect(); if (!r.width || !r.height) return false; const w = Math.round(r.width), h = Math.round(r.height); if (w === this.w && h === this.h) return false;
    this.w = w; this.h = h; this.unit = clamp(Math.sqrt(w * h / 100), 46, 118); this.s = clamp(Math.sqrt(1.15e6 / (w * h)), .75, Math.min(2.2, devicePixelRatio || 1)); this.W = w / this.unit; this.H = h / this.unit; this.cv.width = Math.round(w * this.s); this.cv.height = Math.round(h * this.s); this.U = this.unit * this.s; this.dirty = true; return true;
  }
  /* Paint a stretch of bark in small slices, so that nothing stops moving meanwhile. */
  paint(place, x0, y0, soot, urgent) {
    if (place === 'photo') { if (this.job) this.job.dead = true; const c = make(this.cv.width, this.cv.height); this.crop(c, x0, y0); const job = this.job = { place, x0, y0, soot, w: c.width, h: c.height, c, share: 1 }; job.done = Promise.resolve(job); return job; }
    if (this.job) this.job.dead = true; const w = this.cv.width, h = this.cv.height, p = T.paint(place, w, h, this.U, x0, y0, { soot, slices: true }), c = make(w, h), x = c.getContext('2d'), job = this.job = { place, x0, y0, soot, w, h, c, done: null, share: 0 }; let from = 0;
    job.done = new Promise(ok => { const go = () => { if (job.dead) return ok(null); const all = p.some(performance.now() + (job.hurry ? 40 : 9)), to = Math.round(p.share * h); if (to > from) { x.putImageData(new ImageData(T.dots(p, from, to), w, to - from), 0, from); from = to; } job.share = p.share; if (all) return ok(job); setTimeout(go, job.hurry ? 0 : 7); }; job.hurry = urgent; go(); }); return job;
  }
  /* a different corner of the player's own picture each day; x0 and y0 choose it */
  crop(c, x0, y0) { const p = this.photo, x = c.getContext('2d'), f = v => v - Math.floor(v), k = Math.max(c.width / p.width, c.height / p.height) * (1 + f(x0 * .377) * .5), w = p.width * k, h = p.height * k; x.save(); if (f(y0 * .531) > .5) { x.translate(c.width, 0); x.scale(-1, 1); } x.imageSmoothingQuality = 'high'; x.drawImage(p, -(w - c.width) * f(x0 * .713), -(h - c.height) * f(y0 * .291), w, h); x.restore(); }
  /* the same bark, small, for the tireless bird */
  small(place, x0, y0, soot, unit) { const w = Math.ceil(this.W * unit), h = Math.ceil(this.H * unit); if (place !== 'photo') return T.paint(place, w, h, unit, x0, y0, { soot }); const c = make(w, h); this.crop(c, x0, y0); const d = c.getContext('2d').getImageData(0, 0, w, h).data, lab = new Float32Array(w * h * 3); for (let i = 0; i < w * h; i++) N.lab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2], lab, i * 3); return { w, h, unit, lab }; }
  /* put a crowd on the bark. list: [{ id, g, x, y, turn }] */
  async settle(job, list) { this.wall = job; this.moths = []; this.bits = []; this.rings = this.away = 0; for (const m of list) { this.moths.push({ ...m, pic: sprite(m.g, this.U) }); if (this.moths.length % 3 === 0) await new Promise(ok => setTimeout(ok, 0)); } this.compose(); }
  compose() { if (!this.wall) return; const c = this.still = this.still && this.still.width === this.wall.w && this.still.height === this.wall.h ? this.still : make(this.wall.w, this.wall.h), x = c.getContext('2d'); x.drawImage(this.wall.c, 0, 0); for (const m of this.moths) if (!m.gone) this.put(x, m); this.dirty = true; }
  put(x, m, wide = 1, up = 0, lift = 0) { const U = this.U, k = U / m.pic.unit; x.save(); x.translate(m.x * U, m.y * U - up * U); x.shadowColor = 'rgba(12,10,16,.42)'; x.shadowBlur = U * (.035 + lift * .12); x.shadowOffsetX = U * (.008 + lift * .1); x.shadowOffsetY = U * (.016 + lift * .22); x.rotate(m.turn); x.scale(k * wide, k); x.drawImage(m.pic.c, -m.pic.cx, -m.pic.cy); x.restore(); }
  at(e) { const r = this.cv.getBoundingClientRect(); return [(e.clientX - r.left) / this.unit, (e.clientY - r.top) / this.unit]; }
  /* which moth is under this place? near enough is good enough */
  hit(x, y, slack = .1) { let best = null, D = 9; for (const m of this.moths) { if (m.gone) continue; const dx = x - m.x, dy = y - m.y, ca = Math.cos(m.turn), sa = Math.sin(m.turn), px = Math.abs(dx * ca + dy * sa), py = dy * ca - dx * sa, d = Math.hypot(Math.max(0, px - .47), Math.max(0, py < 0 ? -py - .24 : py - .36)); if (d < slack && Math.hypot(dx, dy) < D) { D = Math.hypot(dx, dy); best = m; } } return best; }
  peck(x, y, moth) { if (this.bird && !this.bird.struck) this.strike(); this.bird = { x, y, t: 0, moth, side: (this.flip = -(this.flip || 1)), struck: false }; if (calm()) { this.strike(); } this.dirty = true; }
  strike() { const b = this.bird; if (!b || b.struck) return; b.struck = true; const o = new Uint8ClampedArray(4); if (b.moth) { b.moth.gone = true; this.compose(); } const pick = () => { if (b.moth) { const c = M.colour(b.moth.g, [0, 0, 3, 6][Math.floor(Math.random() * 4)]); N.rgb(c[0], c[1], c[2], o, 0); return `rgb(${o[0]},${o[1]},${o[2]})`; } return Math.random() < .5 ? '#4a3d33' : '#cbbda8'; }; for (let i = 0; i < (b.moth ? 16 : 7); i++) { const a = Math.random() * 6.3, v = .4 + Math.random() * 1.6; this.bits.push({ x: b.x + Math.cos(a) * .12, y: b.y + Math.sin(a) * .1, vx: Math.cos(a) * v, vy: Math.sin(a) * v - .8, r: (.012 + Math.random() * .022), c: pick(), t: 0, life: .45 + Math.random() * .5 }); } if (this.onstrike) this.onstrike(!!b.moth); }
  frame(now) {
    const dt = Math.min(.05, (now - (this.last || now)) / 1000); this.last = now; if (!this.still || !this.w) return;
    if (this.bird) { this.bird.t += dt; if (this.bird.t > .085) this.strike(); if (this.bird.t > .36) this.bird = null; this.dirty = true; }
    if (this.bits.length) { for (const b of this.bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 3.4 * dt; } this.bits = this.bits.filter(b => b.t < b.life); this.dirty = true; }
    if (this.move) { this.move(dt); this.dirty = true; } if (!this.dirty) return; this.dirty = false; this.draw(now);
  }
  draw(now) {
    const g = this.g, { width: w, height: h } = this.cv, U = this.U; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.away ? this.wall.c : this.still, 0, 0, w, h);
    if (this.away) for (const m of this.moths) { if (m.gone) continue; const t = clamp((this.away * 1.5 - m.x / this.W * .5)), k = t * t; if (t >= 1) continue; const flap = t > 0 ? .28 + .72 * Math.abs(Math.cos(t * 26 + m.x)) : 1; this.put(g, { ...m, x: m.x + Math.sin(t * 7 + m.y * 3) * .5 * t, turn: m.turn + (Math.round(m.turn / 6.2832) * 6.2832 - m.turn) * Math.min(1, t * 2.4) }, flap, k * (this.H + 1), Math.min(1, t * 4)); }
    /* the light: cool at first, clear, then golden, then dusk */
    const L = this.light, early = step(.12, 0, L), gold = step(.55, .85, L) * (1 - step(.88, 1, L) * .6), dusk = step(.8, 1, L); const wash = (c, a) => { if (a > .004) { g.globalAlpha = a; g.fillStyle = c; g.fillRect(0, 0, w, h); g.globalAlpha = 1; } }; wash('#a9c4e6', early * .16); wash('#f39a3c', gold * .13); wash('#1a1f42', dusk * .42);
    if (this.rings) { g.lineWidth = Math.max(1.5, this.s * 2); for (const m of this.moths) { if (m.gone) continue; g.globalAlpha = this.rings; g.strokeStyle = 'rgba(20,23,28,.55)'; g.beginPath(); g.arc(m.x * U, m.y * U, U * .66, 0, 7); g.lineWidth = this.s * 5; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = this.s * 2.2; g.stroke(); } g.globalAlpha = 1; }
    for (const b of this.bits) { g.globalAlpha = 1 - b.t / b.life; g.fillStyle = b.c; g.beginPath(); g.ellipse(b.x * U, b.y * U, b.r * U * 1.4, b.r * U, b.vx, 0, 7); g.fill(); } g.globalAlpha = 1;
    if (this.cursor) { const [x, y] = this.cursor; for (const [c, l] of [[INK, 4.5], ['#fff', 2]]) { g.strokeStyle = c; g.lineWidth = l * this.s; g.beginPath(); g.arc(x * U, y * U, U * .3, 0, 7); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.moveTo((x + Math.cos(a) * .38) * U, (y + Math.sin(a) * .38) * U); g.lineTo((x + Math.cos(a) * .5) * U, (y + Math.sin(a) * .5) * U); } g.stroke(); } }
    if (this.bird && !calm()) { const b = this.bird, t = b.t, into = t < .085 ? 1 - t / .085 : 0, out = t > .17 ? step(.17, .36, t) : 0, d = into * 2.6 + out * 5, size = clamp(U * 1.75, 90 * this.s, 210 * this.s), tilt = b.side * .42; g.save(); g.translate(b.x * U - b.side * d * U * .5, b.y * U - d * U); g.rotate(Math.PI / 2 + tilt); if (b.side < 0) g.scale(1, -1); g.globalAlpha = 1 - out * .5; if (b.moth && b.struck) { g.save(); g.rotate(-1); g.scale(.55, .55); const p = b.moth.pic, k = U / p.unit; g.drawImage(p.c, -p.cx * k, -p.cy * k, p.c.width * k, p.c.height * k); g.restore(); } nuthatch(g, size, t); g.restore(); }
    if (this.fade > 0) { g.globalAlpha = this.fade; g.fillStyle = '#10142e'; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }
  }
  /* run something from 0 to 1 */
  run(ms, fn) { return new Promise(ok => { if (calm()) { fn(1); this.dirty = true; return ok(); } let t = 0; this.move = dt => { t = Math.min(1, t + dt * 1000 / ms); fn(t); if (t >= 1) { this.move = null; ok(); } }; }); }
}
/* A nuthatch from the side. The tip of the beak is at (0, 0) and the bird lies along -x, back up. */
function nuthatch(g, s, t = 1) {
  g.save(); g.scale(s, s); g.lineJoin = g.lineCap = 'round'; const path = (c, f) => { g.beginPath(); f(); g.fillStyle = c; g.fill(); };
  /* tail */ path(DEEP, () => { g.moveTo(-.86, -.02); g.lineTo(-1.16, .015); g.lineTo(-1.15, .1); g.lineTo(-.84, .12); }); path(INK, () => { g.moveTo(-.9, .05); g.lineTo(-1.16, .06); g.lineTo(-1.15, .1); g.lineTo(-.86, .11); });
  /* belly and flank */ path(PEACH, () => { g.moveTo(-.2, .04); g.bezierCurveTo(-.3, .2, -.62, .27, -.92, .1); g.lineTo(-.86, -.02); g.lineTo(-.3, -.06); }); path(RUST, () => { g.moveTo(-.6, .19); g.bezierCurveTo(-.72, .2, -.84, .16, -.95, .09); g.lineTo(-.8, .02); g.bezierCurveTo(-.72, .1, -.66, .15, -.6, .19); });
  /* back and crown */ path(BLUE, () => { g.moveTo(-.18, -.035); g.bezierCurveTo(-.24, -.15, -.36, -.155, -.47, -.125); g.bezierCurveTo(-.66, -.14, -.86, -.08, -.98, .02); g.lineTo(-.88, .06); g.bezierCurveTo(-.7, .06, -.5, .08, -.4, .02); g.lineTo(-.2, .0); });
  /* wing */ path(DEEP, () => { g.moveTo(-.5, -.05); g.bezierCurveTo(-.64, -.1, -.86, -.03, -1.0, .04); g.bezierCurveTo(-.86, .11, -.62, .12, -.5, .04); }); g.strokeStyle = INK; g.lineWidth = .012; g.beginPath(); g.moveTo(-.62, .055); g.lineTo(-.95, .04); g.moveTo(-.62, .02); g.lineTo(-.9, .015); g.stroke();
  /* cheek */ path('#fff', () => { g.moveTo(-.16, .01); g.bezierCurveTo(-.2, .09, -.32, .12, -.42, .06); g.lineTo(-.42, -.02); g.lineTo(-.18, -.02); });
  /* the black stripe through the eye */ path(INK, () => { g.moveTo(-.15, -.022); g.bezierCurveTo(-.24, -.062, -.38, -.07, -.55, -.01); g.bezierCurveTo(-.46, .045, -.3, .03, -.15, .008); });
  g.fillStyle = '#fff'; g.beginPath(); g.arc(-.262, -.03, .0085, 0, 7); g.fill();
  /* beak */ path('#2b3038', () => { g.moveTo(0, 0); g.lineTo(-.17, -.035); g.lineTo(-.17, .022); }); path('#8a96a3', () => { g.moveTo(-.02, .004); g.lineTo(-.17, .0); g.lineTo(-.17, .022); });
  /* feet */ g.strokeStyle = '#6b5136'; g.lineWidth = .022; g.beginPath(); g.moveTo(-.52, .2); g.lineTo(-.47, .29); g.lineTo(-.4, .3); g.moveTo(-.47, .29); g.lineTo(-.5, .34); g.moveTo(-.62, .2); g.lineTo(-.6, .3); g.lineTo(-.53, .32); g.stroke(); g.restore();
}
root.Scene = Scene; Scene.sprite = sprite; Scene.nuthatch = nuthatch;
})(globalThis);
