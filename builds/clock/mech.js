/* mech.js: the mechanics, and nothing about drawing.

   Two things turn: the pendulum with its anchor (one stiff piece), and the tick wheel. Everything else
   is geared to the tick wheel. The anchor's two claws and the wheel's teeth are solid shapes, and they
   touch each other or they do not. Nothing in here says "now tick": a tick is what the shapes do.

   Metres, kilograms, seconds, radians. The hinge of the pendulum is at 0,0 and y goes up.
     th   angle of the pendulum, positive when the bob is to the right
     w    how fast th changes
     ph   how far the tick wheel has turned, clockwise
     W    how fast ph changes
   Speeds live half a step away from the angles (leapfrog), which keeps energy honest over long runs. */
(function (root) {
'use strict';
const G = 9.81, DT = 1 / 1000, R = 0.1, TAU = Math.PI * 2, RAD = Math.PI / 180;
const DEEP = 0.0165;               /* how deep the gaps between the teeth are */
const BANK = 6.4 * RAD;            /* the widest swing any anchor here allows */
const FLOOR_DROP = 0.42;           /* how far the weight can fall */

/* ---- shapes ------------------------------------------------------------------------------------ */
/* An anchor is cut to fit its wheel. It reaches over some whole number of teeth and a half, and the hinge
   sits where the two lines along which the teeth push cross each other. */
function escapement(N) {
  const pitch = TAU / N, p = pitch * R;
  let span = 0.5; for (let k = 1; k < N / 2; k++) if (Math.abs((k + 0.5) * pitch - Math.PI / 2) < Math.abs(span * pitch - Math.PI / 2)) span = k + 0.5;
  const al = span * pitch / 2, D = R / Math.cos(al), arm = R * Math.tan(al);
  const eps = 1.7 * RAD, drop = 0.075 * p, T = p / 2 - drop, e = eps * arm, top = BANK * arm + 0.0035, ka = 0.42;
  /* one claw, drawn along the way the teeth go (t) and outward from the wheel (l) */
  const w = Math.min(0.13 * p, 0.0032), thick = 0.0062;
  const claw = [[T / 2, -e], [T / 2 + w, -e + 0.0016], [Math.max(T / 2 + w, -T / 2 - ka * (top - e) + thick) , top], [-T / 2 - ka * (top - e), top], [-T / 2, e]];
  const s = Math.sin(al), c = Math.cos(al);
  const place = (x0, y0, tx, ty, lx, ly) => claw.map(([t, l]) => [x0 + t * tx + l * lx, y0 + t * ty + l * ly]);
  const left = place(-R * s, -D + R * c, c, s, -s, c), right = place(R * s, -D + R * c, c, -s, s, c);
  /* a tooth, pointing up, on a wheel whose middle is 0,0 and which turns clockwise (to the right at the top) */
  const h = DEEP, tip = Math.min(0.05 * p, 0.0011), a = Math.min(0.17 * p, 0.0034), b = Math.min(0.27 * p, 0.0062), rr = R - h, on = (t, r) => [r * Math.sin(t / R), r * Math.cos(t / R)];
  const tooth = [on(a, rr), on(0, R), on(-tip, R), on(-b - tip, rr)];
  const it = { N, pitch, span, al, D, arm, eps, T, drop, left, right, tooth, shapes: [flat(left), flat(right)], teeth: flat(tooth), bank: BANK };
  /* the widest swing that still leaves the wheel somewhere to stand: past it a claw would be wedged between two teeth, so there is a stop */
  while (it.bank > 2 * RAD && !(room(it, it.bank) && room(it, -it.bank))) it.bank -= 0.1 * RAD; it.bank -= 0.15 * RAD;
  return it;
}
const room = (e, th) => { for (let i = 0; i < 60; i++) { const ph = i / 60 * e.pitch; if (gap(e, 0, th, ph) > 1e-5 && gap(e, 1, th, ph) > 1e-5) return true; } return false; };
/* one claw and one tooth: how far apart, and along which side. The tooth is turned upright first. Both shapes
   are convex, so the side with the widest gap tells all. */
const QX = new Float64Array(24), HIT = { nx: 0, ny: 0, x: 0, y: 0 };
function meet(e, s, a, st, ct) {
  const P = e.shapes[s], np = P.length, T = e.teeth, nt = T.length, sa = Math.sin(a), ca = Math.cos(a);
  const ax = -e.D * sa, ay = e.D * ca, cs = ct * ca - st * sa, sn = st * ca + ct * sa;       /* the claw turns by th + a about the hinge */
  for (let i = 0, o = 0; i < np; i += 4, o += 2) { const x = P[i], y = P[i + 1]; QX[o] = ax + x * cs - y * sn; QX[o + 1] = ay + x * sn + y * cs; }
  let best = -1, nx = 0, ny = 0, cx = 0, cy = 0;
  for (let i = 0; i < nt - 4; i += 4) {     /* the last side of the tooth is its foot, inside the wheel */
    const ux = T[i + 2], uy = T[i + 3], d = T[i] * ux + T[i + 1] * uy; let m = 9, q = 0; for (let o = 0; o < np / 2; o += 2) { const v = QX[o] * ux + QX[o + 1] * uy; if (v < m) { m = v; q = o; } }
    m -= d; if (m > best) { best = m; nx = ux; ny = uy; cx = QX[q]; cy = QX[q + 1]; }
  }
  for (let i = 0, o = 0; i < np; i += 4, o += 2) {
    const ux = P[i + 2] * cs - P[i + 3] * sn, uy = P[i + 2] * sn + P[i + 3] * cs, d = QX[o] * ux + QX[o + 1] * uy; let m = 9, q = 0; for (let r = 0; r < nt; r += 4) { const v = T[r] * ux + T[r + 1] * uy; if (v < m) { m = v; q = r; } }
    m -= d; if (m > best) { best = m; nx = -ux; ny = -uy; cx = T[q]; cy = T[q + 1]; }
  }
  HIT.nx = nx; HIT.ny = ny; HIT.x = cx; HIT.y = cy; return best;
}
/* the space between claw s and the nearest tooth; less than nothing if they overlap */
function gap(e, s, th, ph) {
  const st = Math.sin(th), ct = Math.cos(th), j = Math.round(((s ? e.al : -e.al) - ph) / e.pitch); let least = 1;
  for (let k = -1; k < 2; k++) least = Math.min(least, meet(e, s, ph + (j + k) * e.pitch, st, ct));
  return least;
}
/* corners and outward normals of a convex shape, anticlockwise, in one flat list: x, y, nx, ny */
function flat(p) {
  let area = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; area += a[0] * b[1] - a[1] * b[0]; }
  const q = area < 0 ? p.slice().reverse() : p, out = new Float64Array(q.length * 4);
  q.forEach((a, i) => { const b = q[(i + 1) % q.length], dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy); out.set([a[0], a[1], dy / n, -dx / n], i * 4); });
  return out;
}

/* ---- the pendulum by itself, exactly ------------------------------------------------------------ */
/* the time of one there-and-back swing, for any width (Gauss's average of two means) */
function exactPeriod(L, wide, g = G) { let a = 1, b = Math.cos(wide / 2); while (Math.abs(a - b) > 1e-15) { const m = (a + b) / 2; b = Math.sqrt(a * b); a = m; } return TAU * Math.sqrt(L / g) / a; }
const smallPeriod = (L, g = G) => TAU * Math.sqrt(L / g), lengthFor = (T, g = G) => g * (T / TAU) ** 2;

/* ---- the machine -------------------------------------------------------------------------------- */
const DEFAULT = {
  pendulum: true, wheel: true, anchor: true,
  L: 0.994, bob: 5, air: 0.02, wind: 0.02, g: G,
  N: 30, wheelI: 2.4e-4, pivot: 0.00016, rub: 0.1,
  mass: 0.05, drum: 0.01, down: 1, keep: 1,      /* down: turns of the tick wheel for one turn of the drum. keep: the part of the push that the wheels do not eat */
};
class Machine {
  constructor(parts) {
    this.p = Object.assign({}, DEFAULT, parts); this.fit();
    this.th = 0; this.w = 0; this.ph = 0; this.W = 0; this.n = 0; this.h = FLOOR_DROP; this.count = 0;
    this.brake = 0; this.brakeStatic = 0;
    this.hand = null;          /* the visitor's hand on the pendulum: the angle it pulls to */
    this.grip = null;          /* the hand on the wheel: how fast it turns it (0 holds it still) */
    this.lift = null;          /* the hand under the weight: how high */
    this.wPrev = 0; this.WPrev = 0; this.thWas = 0; this.hWas = 0;
    this.far = new Float64Array(8); this.who = new Int32Array(8).fill(-1e9); this.near = [1, 1]; this.sum = [0, 0]; this.c = []; for (let i = 0; i < 6; i++) this.c.push({ jp: 0, jw: 0, tp: 0, tw: 0, g: 0, ln: 0, lt: 0, side: 0, kn: 0, kt: 0, x: 0, y: 0 });
    this.apart = [9, 9]; this.onTick = null; this.last = null; this.spent = { air: 0, pivot: 0, rub: 0, knock: 0, hand: 0, wheels: 0 }; this.side = -1; this.at = -1; this.touching = 0; this.crossed = 0; this.crossings = 0; this.onCross = null;
  }
  /* call after changing the parts */
  fit() {
    const p = this.p; if (!this.e || this.e.N !== p.N) this.e = escapement(p.N);
    this.Ip = p.bob * p.L * p.L + 0.0004; this.mgL = p.bob * p.g * p.L;
    if (this.who) this.who.fill(-1e9);
  }
  set(parts) { Object.assign(this.p, parts); this.fit(); }
  get t() { return this.n * DT; }
  /* put the wheel where no tooth and claw overlap (after fitting a new wheel or moving the pendulum by hand) */
  free() { const e = this.e, clear = () => gap(e, 0, this.th, this.ph) > 1e-4 && gap(e, 1, this.th, this.ph) > 1e-4; this.th = Math.max(-e.bank, Math.min(e.bank, this.th)); for (let i = 0; i < 120 && !clear(); i++) this.ph += e.pitch / 120; this.who.fill(-1e9); this.at = this.ph - e.pitch; return this; }
  /* the pull of the weight, as a turning force on the tick wheel */
  get push() { const p = this.p; return p.mass * p.g * p.drum / p.down * p.keep; }
  /* the energy in it, all taken at one moment: the start of the last step, halfway between its two speeds */
  energy() {
    const p = this.p, eff = p.mass * (p.drum / p.down) ** 2;
    return { swing: 0.5 * this.Ip * this.wPrev * this.w + this.mgL * (1 - Math.cos(this.thWas)), wheel: 0.5 * (p.wheelI + eff) * this.WPrev * this.W, weight: p.mass * p.g * this.hWas };
  }
  step() {
    const p = this.p, dt = DT, sp = this.spent;
    let w = p.pendulum ? this.w : 0, W = p.wheel ? this.W : 0; const w0 = w, W0 = W; let la = 0, lh = 0;
    /* the pendulum: its weight, the air, and maybe a hand */
    if (p.pendulum) {
      w += dt * -this.mgL * Math.sin(this.th) / this.Ip;
      const k = (p.air + p.wind * Math.abs(w)) * dt / this.Ip, wa = w / (1 + k); la = (w - wa) * this.Ip; w = wa;
      if (this.hand !== null) { const want = Math.max(-14, Math.min(14, (this.hand - this.th) * 9)), most = 6 * this.mgL * dt / this.Ip, dw = Math.max(-most, Math.min(most, (want - w) * 0.05 + dt * this.mgL * Math.sin(this.th) / this.Ip)); w += dw; lh = dw * this.Ip; }
    } else w = 0;
    /* the wheel: the weight pulls it round, until the weight is down or a hand holds the weight */
    let hangs = p.wheel && this.h > 0 && p.mass > 0; if (this.lift !== null && this.h <= this.lift) { hangs = false; if (this.lift > this.h) { const to = Math.min(this.lift, this.h + 1.6 * dt, FLOOR_DROP); sp.hand -= p.mass * p.g * (to - this.h); this.h = to; } }
    const Iw = p.wheelI + (hangs ? p.mass * (p.drum / p.down) ** 2 : 0);
    if (p.wheel) { if (hangs) { W += dt * this.push / Iw; } } else W = 0;
    /* where do claws and teeth touch? */
    let nc = 0; if (p.anchor && p.wheel && p.pendulum) nc = this.find(w, W);
    /* solve all pushes together */
    const slow = Math.abs(W0) < 0.02, stick = (p.pivot + (slow ? this.brakeStatic : this.brake)) * dt, ip = 1 / this.Ip, iw = 1 / Iw; let lf = 0, lg = 0, lb = 0;
    const gripMost = 0.02 * dt;
    if (nc || p.wheel) for (let k = 0; k < (nc ? (nc > 1 ? 24 : 12) : 1); k++) {
      const wk = w, Wk = W;
      if (p.wheel) {
        let d = -W * Iw, l = Math.max(-stick, Math.min(stick, lf + d)); W += (l - lf) * iw; lf = l;
        if (this.grip !== null) { d = (this.grip - W) * Iw; l = Math.max(-gripMost, Math.min(gripMost, lg + d)); W += (l - lg) * iw; lg = l; }
      }
      for (let i = 0; i < nc; i++) {
        const c = this.c[i]; const vn = w * c.jp + W * c.jw, bias = c.g > 0 ? c.g / dt : c.g * 40; let l = Math.max(0, c.ln - (vn + bias) * c.kn), d = l - c.ln; c.ln = l; w += d * c.jp * ip; W += d * c.jw * iw;
        const vt = w * c.tp + W * c.tw, m = p.rub * c.ln; l = Math.max(-m, Math.min(m, c.lt - vt * c.kt)); d = l - c.lt; c.lt = l; w += d * c.tp * ip; W += d * c.tw * iw;
      }
      if (p.anchor && p.pendulum && p.wheel) { const s = this.th > 0 ? 1 : -1, room = this.e.bank - Math.abs(this.th), v = w * s; if (v * dt > room) { const d = Math.min(v, Math.max(v - room / dt, 0)); w -= d * s; lb += d; } }
      if (Math.abs(w - wk) < 1e-13 && Math.abs(W - Wk) < 1e-12) break;
    }
    /* what each push cost (a push does work at the average of the speed before and after it) */
    const mW = (W0 + W) / 2, mw = (w0 + w) / 2; sp.air += la * mw; sp.hand -= lh * mw;
    if (p.wheel) { sp.pivot -= lf * mW; sp.hand -= lg * mW; const side = this.sum; side[0] = side[1] = 0;
      let hit = 0; for (let i = 0; i < nc; i++) { const c = this.c[i]; sp.knock -= c.ln * (c.jp * mw + c.jw * mW); sp.rub -= c.lt * (c.tp * mw + c.tw * mW); if (c.ln > 0) { side[c.side] += c.ln; hit += c.ln; } }
      if (lb) sp.knock += lb * this.Ip * Math.abs(mw);
      this.touching = hit / dt;
      for (let s = 0; s < 2; s++) {
        if (side[s] > 0) { if (this.side !== s && this.ph - this.at > 0.3 * this.e.pitch) { this.side = s; this.at = this.ph; this.count++; this.last = { t: this.t, side: s, hard: side[s], th: this.th }; if (this.onTick) this.onTick(this.last); } this.apart[s] = 0; } else this.apart[s] += dt;
      }
    }
    /* move */
    const th0 = this.th; this.thWas = th0; this.hWas = this.h; this.wPrev = p.pendulum ? w0 : 0; this.WPrev = W0; this.w = w; this.W = W; this.th += w * dt; const dp = W * dt; this.ph += dp;
    if (hangs) { const f = dp * p.drum / p.down; sp.wheels += f * p.mass * p.g * (1 - p.keep); this.h -= f; if (this.h <= 0) { this.h = 0; sp.knock += 0.5 * p.mass * (W * p.drum / p.down) ** 2; } if (this.h > FLOOR_DROP) this.h = FLOOR_DROP; }
    this.n++;
    /* each time the bob passes the middle going right, note the moment to a hair: this is how the clock's speed is measured */
    if (th0 < 0 && this.th >= 0) { this.crossed = this.n * DT - this.th / w; this.crossings++; if (this.onCross) this.onCross(this.crossed); }
  }
  /* Every claw is measured against the three teeth nearest to it. A pair that is far apart cannot touch for a
     while, so it is left alone until the two could have met; that is what makes an hour go by in seconds. */
  find(w, W) {
    const e = this.e, th = this.th, st = Math.sin(th), ct = Math.cos(th), go = (Math.abs(w) * e.arm * 1.25 + Math.abs(W) * R * 1.02 + 1e-5) * DT, far = this.far, who = this.who; let nc = 0;
    for (let s = 0; s < 2; s++) {
      const j = Math.round(((s ? e.al : -e.al) - this.ph) / e.pitch), base = this.ph + j * e.pitch; let least = 1;
      for (let k = -1; k < 2; k++) {
        const id = j + k, slot = s * 4 + (((id % 4) + 4) % 4); if (who[slot] === id) { far[slot] -= go; if (far[slot] > 0.0006) { if (far[slot] < least) least = far[slot]; continue; } } else who[slot] = id;
        const a = base + k * e.pitch, best = meet(e, s, a, st, ct); far[slot] = best; if (best < least) least = best;
        if (best < 0.0006 && nc < 6) {
          const nx = HIT.nx, ny = HIT.ny, cx = HIT.x, cy = HIT.y, sa = Math.sin(a), ca = Math.cos(a), ax = -e.D * sa, ay = e.D * ca;
          const c = this.c[nc++], rx = cx - ax, ry = cy - ay; c.g = best; c.side = s; c.jp = -nx * ry + ny * rx; c.jw = -nx * cy + ny * cx; const tx = -ny, ty = nx; c.tp = -tx * ry + ty * rx; c.tw = -tx * cy + ty * cx; c.ln = 0; c.lt = 0;
          c.kn = 1 / (c.jp * c.jp / this.Ip + c.jw * c.jw / this.p.wheelI); c.kt = 1 / (c.tp * c.tp / this.Ip + c.tw * c.tw / this.p.wheelI);
          c.x = cx * ca + cy * sa; c.y = -cx * sa + cy * ca - e.D;       /* where it touches, in the room */
        }
      }
      this.near[s] = least;
    }
    return nc;
  }
  run(steps) { for (let i = 0; i < steps; i++) this.step(); }
}
const api = { G, DT, R, TAU, RAD, DEEP, BANK, FLOOR_DROP, DEFAULT, Machine, escapement, gap, exactPeriod, smallPeriod, lengthFor };
if (typeof module !== 'undefined') module.exports = api; root.Mech = api;
})(typeof self !== 'undefined' ? self : globalThis);
