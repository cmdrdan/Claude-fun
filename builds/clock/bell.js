/* bell.js: the part that counts the hours. It has a weight and wheels of its own, and stands still until the
   clock lets it go. The counting is in one disc: twelve notches, one blow apart, then two, then three.
     u   how many blows' worth the count disc has turned (78 make one round, 1 + 2 + ... + 12)
     z   the count lever: 0 when its nose is down in a notch, 1 when it rides on the rim
     y   how far the hammer is lifted from its rest beside the bell */
(function (root) {
'use strict';
const TAU = Math.PI * 2, DT = 1 / 1000, ROUND = 78, sum = n => n * (n + 1) / 2;
const NOTCH = 0.25, NOSE = 0.1, REST = NOTCH - NOSE, WARN = 0.35, LIFT = 0.022, DROP = 0.42, DRUM = 0.027;
const PER = TAU * DRUM / ROUND;          /* how far the weight falls for one blow */
const HAMMER = 0.25, FAN = 0.075, TURN = 0.012, G = 9.81;
const near = u => { const r = ((u % ROUND) + ROUND) % ROUND; let best = 0, d = 99; for (let n = 0; n <= 12; n++) if (Math.abs(sum(n) - r) < d) { d = Math.abs(sum(n) - r); best = n; } return [best, r - sum(best)]; };
class Bell {
  constructor() { this.mass = 6; this.h = DROP; this.lift = null; this.onRing = null; this.blows = 0; this.set(0); }
  /* as it stands after striking this hour */
  set(hour) { this.u = sum(((hour % 12) + 12) % 12 || 12) % ROUND + REST; this.v = 0; this.y = 0; this.vy = 0; this.z = 0; this.vz = 0; this.arm = 0; this.asleep = true; this.held = this.u; }
  get hour() { return near(this.u)[0] || 12; }
  /* past: how much of the hour has gone, 0 to 1. A pin on the minute arbor lifts the lever in the last three minutes. */
  step(past) {
    const arm = past > 0.95 ? Math.min(1, (past - 0.95) / 0.03) * 1.6 : 0;
    if (this.asleep) { if (!arm) return; this.asleep = false; this.held = this.u + WARN; }
    if (arm && !this.arm && !this.asleep) this.held = Math.max(this.held, this.u + 0.0001);
    this.arm = arm; const [n, off] = near(this.u), inNotch = Math.abs(off) <= REST + 1e-9, floor = inNotch ? 0 : 1;
    this.vz -= 600 * DT; this.z += this.vz * DT; const low = Math.max(floor, arm); if (this.z <= low) { this.z = low; this.vz = 0; }
    /* the weight pulls, the fan holds back: the faster it goes, the harder */
    let pull = this.h > 0 ? this.mass * G * PER * 0.8 : 0; const grip = 0.003;
    this.v += (pull - FAN * this.v * Math.abs(this.v)) / TURN * DT; const f = grip / TURN * DT; this.v = Math.abs(this.v) <= f ? 0 : this.v - Math.sign(this.v) * f;
    /* the hammer: a pin lifts it, lets it go, and it falls */
    this.vy -= G * DT; if (this.y < 0) this.vy += (-this.y * 9000 - this.vy * 6) * DT;
    const part = this.u - Math.floor(this.u); if (part > 0.3 && part < 0.9) { const s = LIFT / 0.6, c = (part - 0.3) * s, gap = c - this.y, need = s * this.v + (gap > 0 ? gap * 60 : gap / DT) - this.vy; if (need > 0) { const l = need / (1 / HAMMER + s * s / TURN); this.vy += l / HAMMER; this.v -= s * l / TURN; } }
    /* what can stop the disc: the wall of a notch against the nose, or, while the lever is held up, the finger in the way of the fan */
    let most = Infinity; if (this.z < 0.6 && inNotch) most = this.u - off + REST; if (arm > 0.5) most = Math.min(most, Math.max(this.u, this.held)); if (this.u + this.v * DT > most) this.v = Math.max(0, (most - this.u) / DT);
    const d = this.v * DT; this.u += d; this.h = Math.max(0, this.h - d * PER); this.y += this.vy * DT;
    if (this.y > LIFT / 2) this.ready = true;
    if (this.y < -0.002) { this.y = -0.002; if (this.vy < 0) { if (this.vy < -0.2 && this.ready) { this.ready = false; this.blows++; if (this.onRing) this.onRing(-this.vy); this.shake = 1; } this.vy *= -0.35; } }
    if (!arm && this.z === 0 && this.v === 0 && Math.abs(this.vy) < 0.02 && Math.abs(this.y) < 0.002) { this.asleep = true; this.y = 0; this.vy = 0; if (this.u >= ROUND + REST - 1e-6 && near(this.u)[0] === 0) this.u -= ROUND; }
  }
  /* energy that is in it now, for the checks */
  energy() { return 0.5 * TURN * this.v * this.v + 0.5 * HAMMER * this.vy * this.vy + HAMMER * G * this.y + (this.y < 0 ? 0.5 * HAMMER * 9000 * this.y * this.y : 0) + this.mass * G * this.h; }

  /* ---- the picture (the painter lends its brushes) ---- */
  draw(b, layer) {
    const P = root.Parts, { paint, stroke, at, line, disc, pin, text, pal, dark, ctx, px } = b, S = [0.19, -0.3], H = [0.2145, -0.2086], F = [H[0] + 0.0448 * Math.cos(2.6), H[1] + 0.0448 * Math.sin(2.6)], turn = this.u / ROUND * TAU, top = 0.112;
    if (layer === 'top') {
      /* bell and hammer on top of the stand */
      const post = line([0, top - 0.01], [0, top + 0.03]); stroke(post, 0.012, pal.paint, 1.4);
      const g = new Path2D(); g.moveTo(-0.058, top + 0.024); g.bezierCurveTo(-0.044, top + 0.034, -0.046, top + 0.09, 0, top + 0.092); g.bezierCurveTo(0.046, top + 0.09, 0.044, top + 0.034, 0.058, top + 0.024); g.quadraticCurveTo(0, top + 0.016, -0.058, top + 0.024); g.closePath();
      at(0, 0, 0, () => { paint(g, pal.brass, 1.5); paint(disc(0.0062, 0, top + 0.096), pal.brass, 1.3); if (!dark) { ctx.lineWidth = 0.8 * px; ctx.strokeStyle = pal.ink; const r = new Path2D(); r.moveTo(-0.0475, top + 0.037); r.quadraticCurveTo(0, top + 0.029, 0.0475, top + 0.037); ctx.stroke(r); } });
      const K = [0.108, top + 0.012], a = this.y / 0.05; stroke(line([0.094, 0.095], K), 0.01, pal.paint, 1.3);
      at(K[0], K[1], -a, () => { stroke(line([0.02, -0.006], [0, 0], [-0.03, 0.031]), 0.0055, pal.steel, 1.2); at(-0.037, 0.038, 0.62, () => { const h = new Path2D(); h.roundRect(-0.0125, -0.0085, 0.021, 0.017, 0.003); paint(h, pal.steel, 1.4); }); }); pin(K, 0.0042);
      return;
    }
    const nose = [H[0] + 0.022, H[1] + 0.008 - this.y * 0.9], V = [0.281, -0.198], horn = -this.y / 0.05, hx = 0.108 + 0.02 * Math.cos(horn) + 0.006 * Math.sin(horn), hy = top + 0.012 + 0.02 * Math.sin(horn) - 0.006 * Math.cos(horn);
    if (!dark) { ctx.lineWidth = 1.2 * px; ctx.strokeStyle = pal.ink; ctx.stroke(line([hx, hy], nose)); }
    const plate = new Path2D(); for (const [c, d] of [[S, H], [H, F], [H, V], [S, [0.352, -0.36]], [V, [0.36, -0.17]], [S, [0, -0.28]]]) { plate.moveTo(...c); plate.lineTo(...d); } stroke(plate, 0.015, pal.paint, 1.4);
    /* the big wheel with its drum, and the count disc on it */
    b.gear('big', ROUND, 0, 0.0022, 0, S, turn, pal.brass);
    b.gear('big', 48, 0, 0.0016, 4, H, P.mesh(S, turn, ROUND, H, 8), pal.brass); b.gear('small', 8, ROUND, 0.0022, 0, H, P.mesh(S, turn, ROUND, H, 8), pal.steel);
    const ha = P.mesh(S, turn, ROUND, H, 8); at(H[0], H[1], 0, () => { paint(disc(0.0245), pal.steel, 1.2); if (!dark) for (let i = 0; i < 8; i++) { const t = -(this.u - 0.9 + i) / 8 * TAU - 0.75; paint(disc(0.0026, 0.0195 * Math.cos(t), 0.0195 * Math.sin(t)), pal.paper, 1); } });
    pin(H, 0.004); const fan = P.mesh(H, ha, 48, F, 8); at(F[0], F[1], fan, () => { const f = new Path2D(); f.roundRect(-0.031, -0.0065, 0.022, 0.013, 0.002); f.roundRect(0.009, -0.0065, 0.022, 0.013, 0.002); stroke(line([-0.012, 0], [0.012, 0]), 0.0035, pal.steel, 1); paint(f, pal.paper, 1.2, 'nonzero'); }); pin(F, 0.0035);
    const R = 0.076, deep = 0.011, A = 2.18; at(S[0], S[1], turn, () => {
      paint(b.keep('count', () => { const p = new Path2D(), an = v => A - v / ROUND * TAU; for (let n = 1; n <= 12; n++) { const a = an(sum(n - 1) + NOTCH), z = an(sum(n) - NOTCH), y = an(sum(n) + NOTCH); if (n === 1) p.moveTo(R * Math.cos(a), R * Math.sin(a)); p.arc(0, 0, R, a, z, true); p.lineTo((R - deep) * Math.cos(z), (R - deep) * Math.sin(z)); p.arc(0, 0, R - deep, z, y, true); p.lineTo(R * Math.cos(y), R * Math.sin(y)); } p.closePath(); p.moveTo(0.04, 0); p.arc(0, 0, 0.04, 0, TAU); return p; }), pal.paper, 1.4);
      if (!dark) for (let n = 1; n <= 12; n++) { const t = A - (sum(n) - n / 2) / ROUND * TAU; at(0.0525 * Math.cos(t), 0.0525 * Math.sin(t), t - Math.PI / 2, () => text(String(n), 0, -0.004, n < 3 ? 0.0095 : 0.0125, pal.num)); }
    });
    at(S[0], S[1], turn, () => { paint(disc(DRUM + 0.003), pal.brass2, 1.3); if (!dark) { ctx.strokeStyle = pal.cord; ctx.lineWidth = 0.004; ctx.stroke(disc(DRUM - 0.003)); } }); pin(S);
    /* lever at the pins, and the count lever that reaches over from the minute arbor */
    stroke(line(V, nose), 0.005, pal.steel, 1.2); pin(V, 0.0042);
    const tip = r => [S[0] + r * Math.cos(A), S[1] + r * Math.sin(A)], N = tip(R - deep + this.z * deep), P2 = [0.092, -0.214], tail = [0.02, -0.258 - this.z * 0.004];
    const lv = new Path2D(); lv.moveTo(...tail); lv.quadraticCurveTo(0.05, -0.222, P2[0], P2[1]); lv.quadraticCurveTo(0.125, -0.206 + this.z * 0.004, N[0] + (tip(1)[0] - S[0]) * 0.018, N[1] + (tip(1)[1] - S[1]) * 0.018); lv.lineTo(...N); stroke(lv, 0.0048, pal.steel, 1.2); pin(P2, 0.004);
    const wx = S[0] - DRUM, ws = b.weightSize(this.mass), t = P.FLOOR + 0.022 + ws.h + this.h; this.weightAt = [wx, t - ws.h / 2, ws.r, ws.h]; b.weight(wx, t, this.mass, line([wx, S[1]], [wx, t + 0.012]));
  }
}
const api = { Bell, ROUND, DROP, PER, REST, sum };
if (typeof module !== 'undefined') module.exports = api; root.Strike = api;
})(typeof self !== 'undefined' ? self : globalThis);
