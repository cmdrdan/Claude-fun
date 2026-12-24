/* The page of numbers and lines. Each row is an order; follow one number down and you have what ringers call the blue line. */
(function (root) {
'use strict';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const INK = '#1f2a5c', RED = '#b51f3a', WOOL = '#fff3ea';
class Chart {
  constructor(canvas) { this.cv = canvas; this.g = canvas.getContext('2d'); this.w = this.h = 0; this.tiles = new Map(); this.cam = { x: 0, y: 0 }; this.free = null; }
  size(w, h) { const d = Math.min(2.5, window.devicePixelRatio || 1); this.w = w; this.h = h; this.d = d; this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d); this.lay(); }
  /* piece: { orders, n, cover }, block: orders in one column, opts: { follow, red, close } */
  set(orders, n, block, opts = {}) { this.orders = orders; this.n = n; this.N = n + (opts.cover ? 1 : 0); this.cover = !!opts.cover; this.block = block; this.follow = opts.follow || 0; this.red = opts.red === undefined ? 1 : opts.red; this.close = opts.close !== false; this.bad = opts.bad || null; this.labels = opts.labels || null; this.marks = opts.marks || null; this.lay(opts.keep); }
  look(bell) { if (this.follow !== bell) { this.follow = bell; this.tiles.clear(); } }
  lay(keep) {
    this.tiles.clear(); if (!this.w || !this.orders) return; const { w, h, N, block } = this, count = Math.max(1, Math.ceil(this.orders.length / block)); this.count = count;
    const head = 12, foot = this.labels ? 30 : 16; let rh = (h - head - foot) / (block + (this.close ? 1 : 0)), cw = 0; this.small = w < 560;
    rh = clamp(rh, this.small ? 17 : 15, 34); cw = clamp(rh * 1.12, 15, 34);
    /* close the columns up a little if that lets the whole pattern be seen at once */
    const fit = (w - 24) / (count * (N + 1.35) - 1.35); if (fit < cw && fit > cw * .68 && fit >= 15) cw = fit;
    const gap = cw * (this.small && fit < cw ? 1.1 : 1.35); let col = N * cw + gap; const spare = w - 24 - (col * count - gap); if (spare > 0 && count > 1) { const add = Math.min(spare / (count * N), cw * .35); cw += add; col = N * cw + gap; }
    Object.assign(this, { rh, cw, gap, col, head }); const rows = Math.min(block, this.orders.length) + (this.close ? 1 : 0); this.tall = head + rows * rh + foot; this.wide = col * count - gap; this.pad = this.wide < w - 24 ? (w - this.wide) / 2 : 12; this.top = this.tall < h ? (h - this.tall) / 2 : 0;
    if (!keep) this.cam = this.aim(0); this.cam.x = clamp(this.cam.x, 0, this.maxX()); this.cam.y = clamp(this.cam.y, 0, this.maxY());
  }
  maxX() { return Math.max(0, this.wide + 24 - this.w); }
  maxY() { return Math.max(0, this.tall - this.h); }
  aim(i) { const c = Math.floor(i / this.block), r = i % this.block; return { x: clamp(c * this.col + this.col / 2 + 12 - this.w / 2, 0, this.maxX()), y: clamp(this.head + r * this.rh - this.h * .5, 0, this.maxY()) }; }
  order(i) { return i < this.orders.length ? this.orders[i] : this.after || this.orders[0]; }
  place(i, bell) { return bell > this.n ? this.n : this.order(i).indexOf(bell); }
  /* one column as a picture: digits and lines, in full ink or as a faint promise */
  tile(c, inked) {
    const key = c + (inked ? 'i' : 'g'); if (this.tiles.has(key)) return this.tiles.get(key); if (this.tiles.size > 40) this.tiles.delete(this.tiles.keys().next().value);
    const { d, cw, rh, N, block } = this, from = c * block, len = Math.min(block, this.orders.length - from), last = from + len, W = N * cw + 20, H = len * rh + rh * 1.2, cv = document.createElement('canvas'); cv.width = Math.ceil(W * d); cv.height = Math.ceil(H * d);
    const g = cv.getContext('2d'); g.scale(d, d); g.translate(10, 0); const X = p => (p + .5) * cw, Y = r => (r + .5) * rh, end = this.close || c < this.count - 1 ? len : len - 1;
    const line = (bell, colour, wide, alpha) => { g.strokeStyle = colour; g.lineWidth = wide; g.globalAlpha = alpha; g.lineJoin = g.lineCap = 'round'; g.beginPath(); for (let r = 0; r <= end; r++) { const x = X(this.place(from + r, bell)); r ? g.lineTo(x, Y(r)) : g.moveTo(x, Y(r)); } g.stroke(); g.globalAlpha = 1; };
    for (let b = 1; b <= N; b++) if (b !== this.follow && b !== this.red) line(b, WOOL, Math.max(1.3, cw * .085), inked ? .95 : .32);
    if (this.red && this.red !== this.follow) line(this.red, RED, Math.max(1.8, cw * .115), inked ? .9 : .22);
    if (this.follow) line(this.follow, INK, Math.max(3.4, cw * .25), inked ? 1 : .2);
    const f = Math.min(rh * .78, cw * .82, 21); if (f >= 11) { g.font = `600 ${f}px Laila, Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let r = 0; r <= end; r++) { const o = this.order(from + r); for (let p = 0; p < N; p++) { const b = p < this.n ? o[p] : N; if (b === this.follow && inked) { g.fillStyle = '#fff'; g.globalAlpha = 1; } else { g.fillStyle = INK; g.globalAlpha = inked ? (b === N && this.cover ? .5 : .92) : .5; } /* the last row of a column is the first of the next, so its second showing is faint */ if (r === len) g.globalAlpha *= .4; if (b === this.follow && inked) { g.save(); if (r === len) g.globalAlpha = .4; g.fillStyle = INK; g.beginPath(); g.arc(X(p), Y(r), Math.min(f * .56, rh * .48), 0, 7); g.fill(); g.restore(); } g.fillText(b, X(p), Y(r) + f * .07); } } g.globalAlpha = 1; }
    if (this.bad) for (let r = 0; r < len; r++) if (this.bad.has(from + r)) { g.strokeStyle = RED; g.lineWidth = 2; g.strokeRect(2, Y(r) - rh * .46, N * cw - 4, rh * .92); }
    const t = { cv, w: W, h: H }; this.tiles.set(key, t); return t;
  }
  /* upto: how far the ringing has got, counted in orders with a fraction. -1 nothing yet. */
  draw(upto, moving, marks) {
    const g = this.g, { w, h, d } = this; if (!w || !this.orders) return; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
    if (moving && !this.free) { const a = this.aim(Math.max(0, Math.min(this.orders.length - 1, Math.floor(upto)))); this.cam.x += (a.x - this.cam.x) * .09; this.cam.y += (a.y - this.cam.y) * .12; if (Math.abs(a.x - this.cam.x) > this.col * 2.5) this.cam.x = a.x; }
    const x0 = this.pad - this.cam.x, y0 = this.top + this.head - this.cam.y, L = this.orders.length;
    for (let c = 0; c < this.count; c++) {
      const x = x0 + c * this.col; if (x > w || x + this.col < -10) continue; const ghost = this.tile(c, false), from = c * this.block, r = upto - from; if (r < this.block) g.drawImage(ghost.cv, x - 10, y0, ghost.w, ghost.h);
      if (r > 0 || (r === 0 && upto >= 0)) { const t = this.tile(c, true), cut = r >= Math.min(this.block, L - from) + (this.close ? 0 : -1) ? t.h : Math.min(t.h, (r + .5) * this.rh + 1); g.drawImage(t.cv, 0, 0, t.cv.width, Math.max(1, Math.round(cut * d)), x - 10, y0, t.w, Math.max(1, Math.round(cut * d)) / d);
        /* the bell we follow has a round mark: show all of it, not the half that the ringing has reached */
        const k = Math.floor(r), p = this.follow && k < Math.min(this.block, L - from) && cut < t.h ? this.place(from + k, this.follow) : -1; if (p >= 0) { const bx = 10 + p * this.cw, by = k * this.rh; g.drawImage(t.cv, bx * d, by * d, this.cw * d, this.rh * d, x - 10 + bx, y0 + by, this.cw, this.rh); } }
      if (this.labels && this.labels[c]) { g.fillStyle = INK; g.font = '600 14px Laila, Georgia, serif'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(this.labels[c], x, y0 + (Math.min(this.block, L - from) + (this.close || c < this.count - 1 ? 1 : 0)) * this.rh + 15); }
    }
    if (moving && upto >= 0 && upto < L) { const i = Math.floor(upto), c = Math.min(this.count - 1, Math.floor(i / this.block)), r = i - c * this.block, x = x0 + c * this.col, y = y0 + (r + .5) * this.rh, f = (upto - i) * this.N; g.fillStyle = INK; g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x - 11, y - 5); g.lineTo(x - 11, y + 5); g.fill(); if (this.rh >= 15 && f < this.N) { g.strokeStyle = INK; g.lineWidth = 2; const p = Math.floor(f); g.beginPath(); g.arc(x + (p + .5) * this.cw, y, Math.min(this.rh, this.cw) * .62, 0, 7); g.stroke(); } }
    /* my own strikes: a tick beside each order, left for early and right for late */
    if (marks && this.follow) for (const [i, off] of marks) { if (i < 0 || i >= L) continue; const c = Math.floor(i / this.block), r = i % this.block, x = x0 + c * this.col + this.N * this.cw + this.gap * .42, y = y0 + (r + .5) * this.rh; if (x < -20 || x > w + 20) continue; g.strokeStyle = 'rgba(31,42,92,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y - this.rh * .5); g.lineTo(x, y + this.rh * .5); g.stroke(); if (off === null) { g.strokeStyle = RED; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 4, y - 4); g.lineTo(x + 4, y + 4); g.moveTo(x + 4, y - 4); g.lineTo(x - 4, y + 4); g.stroke(); } else { const s = clamp(off, -1, 1) * this.gap * .36; g.fillStyle = Math.abs(off) < .3 ? INK : RED; g.beginPath(); g.arc(x + s, y, 3.6, 0, 7); g.fill(); } }
  }
  drag(dx, dy) { this.free = true; this.cam.x = clamp(this.cam.x - dx, 0, this.maxX()); this.cam.y = clamp(this.cam.y - dy, 0, this.maxY()); }
}
root.Chart = Chart;
})(typeof globalThis !== 'undefined' ? globalThis : this);
