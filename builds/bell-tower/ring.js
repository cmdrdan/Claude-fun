/* The ringing itself: keeps time, says which bell strikes when, and plans the sounds a little ahead.
   Time is counted in beats. One beat is the gap between one bell and the next. */
(function (root) {
'use strict';
const O = root.Orders || require('./orders.js');

/* A piece: { n, cover, orders, loop, lead }. lead = how many times to ring rounds first (always even). cover = an extra deep bell that always strikes last. bare = stop after the last order instead of adding rounds. */
function plan(piece) {
  const N = piece.n + (piece.cover ? 1 : 0), L = piece.orders.length, home = O.rounds(piece.n), lead = piece.lead || 0;
  const full = o => piece.cover ? [...o, N] : o;
  const index = r => { if (r < 0) return null; const i = r - lead; return i < 0 ? i : piece.loop ? i % L : i; };
  const order = r => { const i = index(r); if (i === null) return null; if (i < 0) return full(home); if (i < L) return full(piece.orders[i]); return i === L && !piece.loop && !piece.bare ? full(home) : null; };
  const rows = piece.loop ? Infinity : lead + L + (piece.bare ? 0 : 1);
  const strikeAt = (r, bell) => { const o = order(r); return o ? O.when(r, o.indexOf(bell), N) : Infinity; };
  return { ...piece, N, L, lead, index, order, rows, strikeAt, end: piece.loop ? Infinity : O.when(rows - 1, N - 1, N) };
}

class Ring {
  constructor(sound) { this.sound = sound; this.rowTime = 1.5; this.playing = false; this.mine = 0; this.wait = false; this.onStrike = null; this.onEnd = null; this.anchor = { beat: 0, t: 0 }; this.piece = null; }
  load(piece) { this.stop(); this.piece = plan(piece); this.anchor = { beat: -.8 * this.piece.N, t: 0 }; this.at = { r: 0, p: 0 }; this.done = new Map(); this.held = false; this.myRow = 0; if (this.sound.on) this.sound.ready(this.piece.N); }
  get beatTime() { return this.rowTime / (this.piece.N + .5); }
  clock() { return this.sound.on && this.sound.ctx ? this.sound.ctx.currentTime : performance.now() / 1000; }
  /* how long after the clock the ear hears it */
  lag() { const c = this.sound.on && this.sound.ctx; return c ? Math.min(.35, c.outputLatency || c.baseLatency || 0) : 0; }
  raw(t = this.clock()) { return this.playing ? this.anchor.beat + (t - this.anchor.t) / this.beatTime : this.anchor.beat; }
  /* my own next strike that has not been pulled yet */
  next() { if (!this.mine) return null; for (let r = this.myRow || 0; r < this.piece.rows; r++) if (!this.done.has(r)) return { r, beat: this.piece.strikeAt(r, this.mine) }; return null; }
  beat() { let b = this.raw(); if (this.wait && this.mine) { const x = this.next(); if (x && b > x.beat) b = x.beat; } return b; }
  /* what the eye should show: the beat that is being heard now */
  shown() { return this.beat() - this.lag() / this.beatTime; }
  reanchor(beat) { this.anchor = { beat, t: this.clock() }; }
  play() { if (this.playing || !this.piece) return; this.playing = true; this.anchor.t = this.clock() + (this.sound.on ? .06 : 0); this.rewind(); this.timer = setInterval(() => this.tick(), 25); this.tick(); }
  /* point at the first strike that lies after the present beat */
  rewind() { const b = this.anchor.beat, N = this.piece.N; let r = Math.max(0, Math.floor(b / (N + .5)) - 1), p = 0; while (O.when(r, p, N) < b - 1e-6) { p++; if (p === N) { p = 0; r++; } } this.at = { r, p }; }
  pause() { if (!this.playing) return; const b = this.beat(); clearInterval(this.timer); this.playing = false; this.anchor = { beat: b, t: 0 }; this.sound.hush(); }
  stop() { clearInterval(this.timer); this.playing = false; if (this.sound) this.sound.hush(); }
  /* do something that upsets the clock (new speed, sound on or off) without losing the place */
  shift(change) { const was = this.playing; if (was) this.pause(); change(); if (was) this.play(); }
  tick() {
    if (!this.playing) return; const pc = this.piece, now = this.clock(), ahead = this.sound.on ? .14 : .03;
    if (this.wait && this.mine) { const x = this.next(); if (x && this.raw(now) > x.beat) { this.anchor = { beat: x.beat, t: now }; this.held = true; } }
    const limit = this.wait && this.mine ? (this.next() || { beat: Infinity }).beat : Infinity;
    for (;;) {
      const { r, p } = this.at; if (r >= pc.rows) break; const beat = O.when(r, p, pc.N); if (beat > limit) break;
      const t = this.anchor.t + (beat - this.anchor.beat) * this.beatTime; if (t > now + ahead) break;
      const bell = pc.order(r)[p]; if (bell !== this.mine) { this.sound.strike(bell, pc.N, t); if (this.onStrike) this.onStrike(bell, r, p, t); }
      this.at = p + 1 === pc.N ? { r: r + 1, p: 0 } : { r, p: p + 1 };
    }
    /* a pull that never came */
    if (this.mine && !this.wait) { const b = this.raw(now), late = Math.min(2.4, pc.N * .45) + this.lag() / this.beatTime + .1; let r = this.myRow || 0; for (; r < pc.rows; r++) { if (this.done.has(r)) continue; if (b - pc.strikeAt(r, this.mine) > late) this.done.set(r, null); else break; } this.myRow = r; }
    if (this.raw(now) > pc.end + 2.5) { this.stop(); this.anchor.beat = pc.end + 2.5; if (this.onEnd) this.onEnd(); }
  }
  /* I pull my rope now. Gives { r, off } where off is in seconds, minus for early; or null if there was nothing to ring. */
  pull(when = this.clock()) {
    if (!this.mine || !this.playing) return null; const b = this.raw(when) - this.lag() / this.beatTime, reach = this.wait ? 1.5 : Math.min(2.4, this.piece.N * .45);
    let best = null; const mid = Math.max(0, Math.floor(b / (this.piece.N + .5)));
    for (let r = Math.max(0, mid - 1); r <= mid + 1 && r < this.piece.rows; r++) { if (this.done.has(r)) continue; const s = this.piece.strikeAt(r, this.mine), d = b - s; if ((this.wait && this.held && d >= -1e-6 && s <= this.anchor.beat + 1e-6) || Math.abs(d) <= reach) if (!best || Math.abs(d) < Math.abs(best.d)) best = { r, d, s }; }
    if (this.wait) { const x = this.next(); if (!x || !best || best.r !== x.r) return null; }
    if (!best) return null; const off = best.d * this.beatTime; this.done.set(best.r, off);
    this.sound.strike(this.mine, this.piece.N, 0, 1.15);
    if (this.wait) { if (this.held) this.anchor = { beat: best.s, t: this.clock() }; this.held = false; }
    if (this.onStrike) this.onStrike(this.mine, best.r, 0, this.clock()); return { r: best.r, off };
  }
}
/* How well was it struck? offs: seconds early (minus) or late, or null for a strike that never came. gap: seconds between bells. */
function mark(offs, gap) {
  const got = offs.filter(x => x !== null), missed = offs.length - got.length; if (!got.length) return { mean: null, missed, stars: 0, lean: 0 };
  const mean = got.reduce((a, x) => a + Math.abs(x), 0) / got.length, lean = got.reduce((a, x) => a + x, 0) / got.length, r = mean / gap;
  return { mean, missed, lean, share: r, stars: missed === 0 && r <= .22 ? 3 : missed <= offs.length * .05 && r <= .36 ? 2 : missed <= offs.length * .15 && r <= .55 ? 1 : 0 };
}
const api = { Ring, plan, mark };
root.Ringing = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
