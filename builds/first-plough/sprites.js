/* First plough out: everything that stands up from the snow, cut out of paper
   and ink. After the snow villages of Kiyoshi Saito's woodblock prints: heavy
   white roofs, black timber, one red thing.

   Each drawing is made twice with the same strokes: once in ink, and once as
   "glow", where only lit windows and lamps leave a mark. The second sheet lets
   print.js light every house by itself. */
(function () {
  'use strict';
  const Core = typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./core.js') : globalThis.PloughCore;

  const INK = '#191c23', TIMBER = '#2d2a2b', TIMBER2 = '#413b39', WOOD = '#6f655d', PLASTER = '#d7d6cf',
    SNOW = '#f4f6f5', SHADE = '#aebccb', DEEP = '#7c8da4', RED = '#c8402b', DARKRED = '#8f2c20',
    KAKI = '#e2782f', OCHRE = '#d7a24a', INDIGO = '#2c405c', FIR = '#1f2829', PAPER = '#8e949b', LIT = '#ffc45e', LAMP = '#ffdf9a';
  const LIGHT = [-0.6, 0.16, 0.78];

  /* A pen that knows whether it is drawing ink or light. */
  function Pen(ctx, view, glow) {
    const S = view.S, k = view.k, c = view.c;
    const P = {
      ctx, S, k, c, glow,
      at: (x, y, z) => [x * S, y * S * k - (z || 0) * S * c],
      use(color, lit) {                        // returns false if there is nothing to draw
        if (!glow) { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = ctx.strokeStyle = color; return true; }
        if (lit) { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = ctx.strokeStyle = lit; } else { ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = ctx.strokeStyle = '#000'; }
        return true;
      },
      poly(pts, color, lit) {
        P.use(color, lit);
        ctx.beginPath();
        pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        ctx.closePath(); ctx.fill();
      },
      face(pts, color, lit) { P.poly(pts.map(p => P.at(p[0], p[1], p[2])), color, lit); },
      blob(pts, color, lit) {                   // smooth closed shape through points
        P.use(color, lit);
        ctx.beginPath();
        const n = pts.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const s = mid(pts[n - 1], pts[0]); ctx.moveTo(s[0], s[1]);
        for (let i = 0; i < n; i++) { const m = mid(pts[i], pts[(i + 1) % n]); ctx.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]); }
        ctx.closePath(); ctx.fill();
      },
      line(pts, color, w, lit) {
        P.use(color, lit);
        ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
      },
      disc(x, y, rx, ry, color, lit) { P.use(color, lit); ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill(); },
      /* Draw flat on a wall: x runs along it, y runs up, both in village units. */
      wall(p, dir, fn) {
        const o = P.at(p[0], p[1], p[2] || 0);
        ctx.save();
        ctx.transform(dir[0] * S, dir[1] * S * k, 0, -c * S, o[0], o[1]);
        fn({
          rect: (x, y, w, h, color, lit) => { P.use(color, lit); ctx.fillRect(x, y, w, h); },
          shape: (pts, color, lit) => P.poly(pts, color, lit),
          disc: (x, y, r, color, lit) => { P.use(color, lit); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); },
          line: (pts, color, w, lit) => P.line(pts, color, w, lit),
        });
        ctx.restore();
      },
    };
    return P;
  }
  const tone = n => { const d = n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]; return d > 0.52 ? SNOW : d > 0.12 ? SHADE : DEEP; };

  /* ---------- houses ---------- */

  /* A long body with a rounded cross-section, for roofs and the snow on them.
     profile: [[b, z], ...] from one eave over the ridge to the other. */
  function extrude(P, R, Q, l0, l1, profile, paint, end, wob) {
    const at = (a, p) => [R[0] * a + Q[0] * p[0], R[1] * a + Q[1] * p[0], p[1]];
    const bands = [];
    for (let i = 1; i < profile.length; i++) {
      const p = profile[i - 1], q = profile[i], db = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(db, dz) || 1;
      const nb = -dz / l * Math.sign(1), nz = db / l;                 // outward if b grows along the profile
      const n = [Q[0] * nb, Q[1] * nb, nz];
      if (n[1] * P.c + n[2] * P.k <= 0.001) continue;
      bands.push({ p, q, n, depth: (Q[1] * (p[0] + q[0]) / 2) * P.c + (p[1] + q[1]) / 2 * P.k });
    }
    bands.sort((a, b) => a.depth - b.depth);
    for (const { p, q, n } of bands) {
      const color = paint(n), a = at(l0, p), b = at(l1, p), c = at(l1, q), d = at(l0, q);
      const pts = [a, b, c, d].map(z => P.at(z[0], z[1], z[2]));
      P.poly(pts, color);
      P.line([pts[0], pts[1], pts[2], pts[3], pts[0]], color, 0.8);   // closes hairline gaps between bands
    }
    const last = R[1] > 0 ? l1 : l0, n = R[1] > 0 ? R : [-R[0], -R[1]];
    if (Math.abs(R[1]) > 0.02) P.poly(profile.map(p => { const z = at(last, p); return P.at(z[0], z[1], z[2]); }), end || paint([n[0], n[1], 0]));
  }

  /* Cross-section of a pitched roof, optionally swollen with snow. */
  function pitch(half, eave, ridge, thick, round) {
    const out = [], steps = round ? 7 : 1;
    out.push([-half, eave]);
    if (thick) out.push([-half - 0.006, eave + thick * 0.75]);
    for (let i = round ? 1 : 0; i <= steps; i++) { const f = i / steps; out.push([-half * (1 - f), eave + thick + (ridge - eave) * (round ? Math.pow(f, 0.86) - Math.pow(f, 7) * 0.13 : f)]); }
    for (let i = steps - 1; i >= (round ? 1 : 0); i--) { const f = i / steps; out.push([half * (1 - f), eave + thick + (ridge - eave) * (round ? Math.pow(f, 0.86) - Math.pow(f, 7) * 0.13 : f)]); }
    if (thick) out.push([half + 0.006, eave + thick * 0.75]);
    out.push([half, eave]);
    return out;
  }

  function house(P, o) {
    const f = [Math.cos(o.turn), Math.sin(o.turn)], s = [-f[1], f[0]];
    const R = o.gable ? f : s, Q = o.gable ? [-s[0], -s[1]] : f;       // R along the ridge, Q across it
    const L = o.long / 2, D = o.deep / 2, H = o.wall;
    const p = (a, b, z) => [R[0] * a + Q[0] * b, R[1] * a + Q[1] * b, z];
    const walls = [
      { n: Q, from: p(-L, D, 0), dir: R, len: o.long, side: o.gable ? 'side' : 'front' },
      { n: [-Q[0], -Q[1]], from: p(L, -D, 0), dir: [-R[0], -R[1]], len: o.long, side: o.gable ? 'side' : 'back' },
      { n: R, from: p(L, D, 0), dir: [-Q[0], -Q[1]], len: o.deep, side: o.gable ? 'front' : 'end', gable: true },
      { n: [-R[0], -R[1]], from: p(-L, -D, 0), dir: Q, len: o.deep, side: o.gable ? 'back' : 'end', gable: true },
    ].filter(w => w.n[1] > 0.03).sort((a, b) => a.n[1] - b.n[1]);
    for (const w of walls) {
      const dark = w.n[0] * LIGHT[0] + w.n[1] * LIGHT[1] < -0.12;
      // walls read left to right on the page
      const flip = w.dir[0] < 0, from = flip ? [w.from[0] + w.dir[0] * w.len, w.from[1] + w.dir[1] * w.len, 0] : w.from, dir = flip ? [-w.dir[0], -w.dir[1]] : w.dir;
      P.wall(from, dir, g => {
        o.paint(g, w.len, H, w.side, dark);
        if (w.gable) { g.shape([[-0.004, H - 0.002], [w.len + 0.004, H - 0.002], [w.len / 2, H + o.rise]], o.gableColor || (dark ? INK : TIMBER)); if (o.vent) o.vent(g, w.len, H, dark); }
      });
    }
    const over = o.over, eave = H - over * o.rise / D * 0.75, ridge = H + o.rise;
    if (o.thatch) extrude(P, R, Q, -L - over, L + over, pitch(D + over, eave - o.thatch * 0.2, ridge, o.thatch, false), n => (n[2] < 0.2 ? o.edge || INK : TIMBER), o.edge || TIMBER2);
    const t = o.thatch || 0;
    extrude(P, R, Q, -L - over + 0.012, L + over - 0.012, pitch(D + over - 0.006, eave + t * 0.8, ridge + t * 0.75, o.snow, true), n => tone(n), null);
    // snow has crept over the eaves and hangs there in lobes, with a few icicles
    const rnd = Core.random((o.turn * 1000 | 0) + 3), lo = eave + t * 0.8;
    for (const side of [1, -1]) {
      if (Q[1] * side < 0.12) continue;
      const b = side * (D + over), a0 = -L - over + 0.012, a1 = L + over - 0.012, n = Math.round((a1 - a0) / 0.045), low = [], up = [], hang = [];
      for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, z = lo - (i === 0 || i === n ? 0 : rnd() * 0.022); low.push(P.at(...p(a, b, z))); up.unshift(P.at(...p(a, b, lo + 0.022))); if (rnd() < 0.3 && i && i < n) hang.push([a, z]); }
      const color = tone([Q[0] * side * 0.8, Q[1] * side * 0.8, 0.35]);
      for (const [a, z] of hang) { const q = P.at(...p(a, b, z + 0.006)), w = 0.005 * P.S, l = (0.02 + rnd() * 0.03) * P.S; P.poly([[q[0] - w, q[1]], [q[0] + w, q[1]], [q[0], q[1] + l]], SHADE); }
      P.poly(low.concat(up), color);
    }
    if (o.louver) {     // the little smoke roof that old farmhouses carry on the ridge
      const z = ridge + t * 0.6, q = (a, b2, z2) => P.at(...p(a, b2, z2));
      for (const side of [1, -1]) if (Q[1] * side > 0) P.poly([q(-0.09, 0.035 * side, z), q(0.09, 0.035 * side, z), q(0.09, 0.035 * side, z + 0.05), q(-0.09, 0.035 * side, z + 0.05)], INK);
      for (const end of [1, -1]) if (R[1] * end > 0) P.poly([q(0.09 * end, -0.035, z), q(0.09 * end, 0.035, z), q(0.09 * end, 0.035, z + 0.05), q(0.09 * end, -0.035, z + 0.05)], TIMBER);
      extrude(P, R, Q, -0.115, 0.115, pitch(0.06, z + 0.045, z + 0.075, 0.035, true), m => tone(m), null);
    }
    return { top: P.at(0, 0, ridge + t + o.snow), R, Q, L, D, H, ridge };
  }

  function planks(g, w, h, rnd, base, line, step) {
    g.rect(0, 0, w, h, base);
    for (let x = step * 0.6; x < w; x += step * (0.7 + rnd() * 0.6)) g.line([[x, 0.004], [x + (rnd() - 0.5) * 0.004, h]], line, 0.0035);
  }
  function panes(g, x, y, w, h, across, up, frame) {
    g.rect(x - 0.008, y - 0.008, w + 0.016, h + 0.016, frame || INK);
    const cw = w / across, ch = h / up;
    for (let i = 0; i < across; i++) for (let j = 0; j < up; j++) g.rect(x + i * cw + 0.0035, y + j * ch + 0.0035, cw - 0.007, ch - 0.007, PAPER, LIT);
  }

  const BUILD = {
    farm(P, it, rnd) {
      const flip = rnd() < 0.5;
      house(P, {
        turn: it.turn, long: 0.48, deep: 0.25, wall: 0.215, rise: 0.15, over: 0.042, thatch: 0.045, snow: 0.07, louver: true,
        paint(g, w, h, side, dark) {
          planks(g, w, h, rnd, dark ? INK : TIMBER, dark ? TIMBER2 : WOOD, 0.028);
          if (side === 'front' || side === 'back') {
            g.rect(0.02, h - 0.052, w - 0.04, 0.036, dark ? DEEP : PLASTER);
            for (let x = 0.09; x < w; x += 0.085) g.rect(x, h - 0.056, 0.01, 0.042, INK);
            panes(g, flip ? 0.05 : w - 0.25, 0.04, 0.2, 0.095, 5, 2);
            g.rect(flip ? w - 0.16 : 0.055, 0, 0.1, 0.14, INK); g.rect(flip ? w - 0.152 : 0.063, 0.006, 0.04, 0.126, WOOD);
          } else panes(g, w * 0.3, 0.06, 0.1, 0.075, 3, 2);
        },
        vent(g, w, h, dark) { g.shape([[w / 2 - 0.035, h + 0.03], [w / 2 + 0.035, h + 0.03], [w / 2, h + 0.085]], dark ? TIMBER2 : WOOD); },
      });
    },
    shop(P, it, rnd) {
      const cloth = rnd() < 0.5 ? INDIGO : DARKRED;
      house(P, {
        turn: it.turn, long: 0.38, deep: 0.26, wall: 0.265, rise: 0.1, over: 0.034, thatch: 0.018, edge: INK, snow: 0.07,
        paint(g, w, h, side, dark) {
          planks(g, w, h, rnd, dark ? INK : TIMBER2, dark ? TIMBER2 : WOOD, 0.036);
          if (side === 'front') {
            panes(g, 0.03, 0.02, 0.15, 0.115, 7, 1);
            g.rect(0.21, 0, 0.12, 0.14, INK, '#7a4d1c'); g.rect(0.218, 0.0, 0.05, 0.12, PAPER, LIT);
            for (let i = 0; i < 3; i++) g.rect(0.212 + i * 0.04, 0.085, 0.036, 0.058, cloth);
            g.rect(0.07, h - 0.072, 0.2, 0.044, INK); for (let i = 0; i < 6; i++) g.rect(0.078 + i * 0.032, h - 0.066, 0.022, 0.032, PAPER, LIT);
            g.shape([[0, h - 0.108], [w, h - 0.108], [w, h - 0.09], [0, h - 0.09]], INK); g.rect(0, h - 0.092, w, 0.009, SNOW);
          } else if (side === 'back') panes(g, w * 0.3, 0.05, 0.13, 0.06, 4, 1);
          else { panes(g, w * 0.34, 0.075, 0.1, 0.06, 3, 1); }
        },
      });
    },
    store(P, it, rnd) {
      house(P, {
        turn: it.turn, gable: true, long: 0.36, deep: 0.27, wall: 0.29, rise: 0.11, over: 0.026, thatch: 0.022, edge: INK, snow: 0.065, gableColor: null,
        paint(g, w, h, side, dark) {
          g.rect(0, 0, w, h, dark ? SHADE : PLASTER);
          g.rect(0, 0, w, 0.095, INK);
          for (let x = 0; x < w - 0.02; x += 0.048) for (let j = 0; j < 2; j++) g.line([[x + 0.004, j * 0.046 + 0.004], [Math.min(w, x + 0.044), j * 0.046 + 0.042]], dark ? DEEP : PLASTER, 0.006);
          for (let x = 0; x < w - 0.02; x += 0.048) for (let j = 0; j < 2; j++) g.line([[Math.min(w, x + 0.044), j * 0.046 + 0.004], [x + 0.004, j * 0.046 + 0.042]], dark ? DEEP : PLASTER, 0.006);
          if (side === 'front') { g.rect(w / 2 - 0.05, 0, 0.1, 0.13, TIMBER); g.rect(w / 2 - 0.036, 0.004, 0.072, 0.112, TIMBER2); }
          g.rect(w / 2 - 0.036, h - 0.066, 0.072, 0.062, INK); g.rect(w / 2 - 0.02, h - 0.054, 0.04, 0.04, PAPER, LIT);
        },
        vent(g, w, h, dark) { g.shape([[0.012, h], [w - 0.012, h], [w / 2, h + 0.098]], dark ? SHADE : PLASTER); g.disc(w / 2, h + 0.035, 0.02, INK); g.disc(w / 2, h + 0.035, 0.011, dark ? SHADE : PLASTER); },
      });
    },
    bath(P, it, rnd) {
      const f = [Math.cos(it.turn), Math.sin(it.turn)], s = [-f[1], f[0]];
      const stack = [s[0] * 0.12 - f[0] * 0.1, s[1] * 0.12 - f[1] * 0.1];
      const chimney = () => {
        const a = P.at(stack[0], stack[1], 0.2), b = P.at(stack[0], stack[1], 0.66), r = 0.03 * P.S;
        P.poly([[a[0] - r, a[1]], [a[0] + r, a[1]], [b[0] + r * 0.75, b[1]], [b[0] - r * 0.75, b[1]]], WOOD);
        P.poly([[a[0], a[1]], [a[0] + r, a[1]], [b[0] + r * 0.75, b[1]], [b[0] + r * 0.1, b[1]]], TIMBER);
        P.disc(b[0], b[1], r * 0.95, r * 0.6, SNOW); P.disc(b[0], b[1] + 1, r * 0.5, r * 0.3, INK);
      };
      if (stack[1] < 0) chimney();
      house(P, {
        turn: it.turn, long: 0.44, deep: 0.27, wall: 0.235, rise: 0.12, over: 0.038, thatch: 0.022, edge: INK, snow: 0.07,
        paint(g, w, h, side, dark) {
          g.rect(0, 0, w, h, dark ? DEEP : PLASTER); g.rect(0, 0, w, 0.05, TIMBER);
          for (let x = 0; x <= w; x += w / 5) g.rect(Math.min(x, w - 0.01), 0, 0.01, h, INK);
          if (side === 'front') {
            g.rect(w / 2 - 0.085, 0, 0.17, 0.155, INK); g.rect(w / 2 - 0.075, 0, 0.15, 0.13, PAPER, LIT);
            for (let i = 0; i < 4; i++) g.rect(w / 2 - 0.08 + i * 0.041, 0.088, 0.037, 0.066, INDIGO);
            g.disc(w / 2, 0.121, 0.016, SNOW); panes(g, 0.02, 0.08, 0.06, 0.05, 2, 1); panes(g, w - 0.08, 0.08, 0.06, 0.05, 2, 1);
          } else panes(g, w * 0.3, 0.07, w * 0.4, 0.05, 4, 1);
        },
      });
      if (stack[1] >= 0) chimney();
    },
    bakery(P, it, rnd) {
      const f = [Math.cos(it.turn), Math.sin(it.turn)], s = [-f[1], f[0]], back = [-f[0] * 0.08 + s[0] * 0.13, -f[1] * 0.08 + s[1] * 0.13];
      const chimney = () => { const a = P.at(back[0], back[1], 0.24), b = P.at(back[0], back[1], 0.52), r = 0.034 * P.S; P.poly([[a[0] - r, a[1]], [a[0] + r, a[1]], [b[0] + r, b[1]], [b[0] - r, b[1]]], DARKRED); P.poly([[a[0] + r * 0.2, a[1]], [a[0] + r, a[1]], [b[0] + r, b[1]], [b[0] + r * 0.2, b[1]]], INK); P.blob([[b[0] - r * 1.4, b[1] + 1], [b[0] - r, b[1] - r], [b[0], b[1] - r * 1.4], [b[0] + r, b[1] - r], [b[0] + r * 1.4, b[1] + 1]], SNOW); };
      if (back[1] < 0) chimney();
      house(P, {
        turn: it.turn, long: 0.44, deep: 0.28, wall: 0.25, rise: 0.12, over: 0.036, thatch: 0.02, edge: DARKRED, snow: 0.075,
        paint(g, w, h, side, dark) {
          g.rect(0, 0, w, h, dark ? '#8a4a2a' : OCHRE); g.rect(0, 0, w, 0.03, INK);
          if (side === 'front') {
            panes(g, 0.03, 0.045, 0.2, 0.115, 3, 1);
            for (let i = 0; i < 4; i++) g.disc(0.055 + i * 0.049, 0.057, 0.019, '#a4552a', '#e08a3a');
            g.rect(0.28, 0, 0.11, 0.155, INK); g.rect(0.288, 0.006, 0.094, 0.14, DARKRED); g.rect(0.304, 0.06, 0.062, 0.07, PAPER, LIT);
            for (let i = 0; i < 10; i++) g.shape([[0.01 + i * 0.043, 0.215], [0.053 + i * 0.043, 0.215], [0.05 + i * 0.043, 0.17], [0.007 + i * 0.043, 0.17]], i % 2 ? SNOW : RED);
          } else panes(g, w * 0.32, 0.07, 0.13, 0.07, 3, 1);
        },
        vent(g, w, h, dark) { g.disc(w / 2, h + 0.035, 0.026, INK); g.disc(w / 2, h + 0.035, 0.019, PAPER, LIT); },
        gableColor: '#a86a30',
      });
      if (back[1] >= 0) chimney();
      // a loaf hung out as a sign
      const q = P.at(f[0] * 0.2 + s[0] * 0.21, f[1] * 0.2 + s[1] * 0.21, 0.2), u = P.S * 0.05;
      P.line([[q[0], q[1] - u * 0.9], [q[0], q[1] - u * 0.4]], INK, u * 0.14);
      P.blob([[q[0] - u, q[1] + u * 0.45], [q[0] - u * 1.05, q[1] - u * 0.3], [q[0], q[1] - u * 0.62], [q[0] + u * 1.05, q[1] - u * 0.3], [q[0] + u, q[1] + u * 0.45]], INK);
      P.blob([[q[0] - u * 0.8, q[1] + u * 0.3], [q[0] - u * 0.8, q[1] - u * 0.25], [q[0], q[1] - u * 0.45], [q[0] + u * 0.8, q[1] - u * 0.25], [q[0] + u * 0.8, q[1] + u * 0.3]], KAKI);
    },
    depot(P, it, rnd) {
      const r = house(P, {
        turn: it.turn, gable: true, long: 0.42, deep: 0.38, wall: 0.255, rise: 0.11, over: 0.03, thatch: 0.02, edge: DARKRED, snow: 0.075, gableColor: DARKRED,
        paint(g, w, h, side, dark) {
          planks(g, w, h, rnd, dark ? '#6d2219' : RED, dark ? '#4c1812' : DARKRED, 0.032);
          if (side === 'front') { g.rect(w / 2 - 0.135, 0, 0.27, 0.205, INK); g.rect(w / 2 - 0.12, 0, 0.24, 0.19, '#3a3432', '#d98f3c'); g.rect(w / 2 - 0.12, 0.06, 0.24, 0.006, INK); g.rect(w / 2 - 0.12, 0.125, 0.24, 0.006, INK); } else panes(g, w * 0.3, 0.08, w * 0.4, 0.06, 4, 1);
        },
        vent(g, w, h) { g.disc(w / 2, h + 0.035, 0.034, SNOW); g.disc(w / 2, h + 0.035, 0.026, INK); for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; g.line([[w / 2 - Math.cos(a) * 0.02, h + 0.035 - Math.sin(a) * 0.02], [w / 2 + Math.cos(a) * 0.02, h + 0.035 + Math.sin(a) * 0.02]], SNOW, 0.006); } },
      });
      // a flag on the ridge, so the depot can be found at a glance
      const t = r.top, u = P.S * 0.1;
      P.line([[t[0], t[1] + u * 0.3], [t[0], t[1] - u * 1.6]], INK, u * 0.13);
      P.poly([[t[0], t[1] - u * 1.6], [t[0] + u * 1.15, t[1] - u * 1.3], [t[0], t[1] - u * 0.85]], it.second ? INDIGO : RED);
    },
    shrine(P) {
      const post = (x, y, h, w) => { const a = P.at(x, y, 0), b = P.at(x, y, h); P.poly([[a[0] - w, a[1]], [a[0] + w, a[1]], [b[0] + w * 0.85, b[1]], [b[0] - w * 0.85, b[1]]], RED); P.poly([[a[0], a[1]], [a[0] + w, a[1]], [b[0] + w * 0.85, b[1]], [b[0], b[1]]], DARKRED); P.poly([[a[0] - w, a[1]], [a[0] + w, a[1]], [a[0] + w, a[1] - w * 1.6], [a[0] - w, a[1] - w * 1.6]], INK); };
      const w = P.S * 0.014, s = P.S;
      post(-0.095, 0.08, 0.27, w); post(0.095, 0.08, 0.27, w);
      const a = P.at(0, 0.08, 0.2), b = P.at(0, 0.08, 0.28);
      P.poly([[a[0] - s * 0.125, a[1]], [a[0] + s * 0.125, a[1]], [a[0] + s * 0.125, a[1] - s * 0.018], [a[0] - s * 0.125, a[1] - s * 0.018]], RED);
      P.poly([[b[0] - s * 0.15, b[1] - s * 0.012], [b[0], b[1]], [b[0] + s * 0.15, b[1] - s * 0.012], [b[0] + s * 0.165, b[1] - s * 0.045], [b[0], b[1] - s * 0.03], [b[0] - s * 0.165, b[1] - s * 0.045]], RED);
      P.blob([[b[0] - s * 0.18, b[1] - s * 0.04], [b[0] - s * 0.16, b[1] - s * 0.075], [b[0], b[1] - s * 0.068], [b[0] + s * 0.16, b[1] - s * 0.075], [b[0] + s * 0.18, b[1] - s * 0.04], [b[0], b[1] - s * 0.024]], SNOW);
    },
    tower(P) {
      const s = P.S, legs = [[-0.08, -0.05], [0.08, -0.05], [-0.08, 0.07], [0.08, 0.07]], top = 0.62;
      const leg = ([x, y]) => P.line([P.at(x, y, 0), P.at(x * 0.55, y * 0.55, top)], INK, s * 0.014);
      legs.slice(0, 2).forEach(leg);
      for (let z = 0.12; z < top - 0.05; z += 0.14) {
        const f = 1 - z / top * 0.45, g = 1 - (z + 0.14) / top * 0.45;
        P.line([P.at(-0.08 * f, 0.07 * f, z), P.at(0.08 * g, 0.07 * g, z + 0.14)], TIMBER2, s * 0.008);
        P.line([P.at(-0.08 * f, 0.07 * f, z), P.at(0.08 * f, 0.07 * f, z)], TIMBER2, s * 0.009);
      }
      legs.slice(2).forEach(leg);
      const a = P.at(0, 0, top), w = s * 0.075;
      P.poly([[a[0] - w, a[1] + s * 0.02], [a[0] + w, a[1] + s * 0.02], [a[0] + w, a[1] - s * 0.012], [a[0] - w, a[1] - s * 0.012]], TIMBER);
      P.poly([[a[0] - w * 0.8, a[1]], [a[0] - w * 0.66, a[1]], [a[0] - w * 0.66, a[1] - s * 0.09], [a[0] - w * 0.8, a[1] - s * 0.09]], INK);
      P.poly([[a[0] + w * 0.8, a[1]], [a[0] + w * 0.66, a[1]], [a[0] + w * 0.66, a[1] - s * 0.09], [a[0] + w * 0.8, a[1] - s * 0.09]], INK);
      P.blob([[a[0] - s * 0.022, a[1] - s * 0.02], [a[0] - s * 0.02, a[1] - s * 0.065], [a[0] + s * 0.02, a[1] - s * 0.065], [a[0] + s * 0.022, a[1] - s * 0.02]], OCHRE, LAMP);
      P.poly([[a[0] - w * 1.35, a[1] - s * 0.082], [a[0] + w * 1.35, a[1] - s * 0.082], [a[0], a[1] - s * 0.16]], INK);
      P.blob([[a[0] - w * 1.45, a[1] - s * 0.09], [a[0] - w * 0.8, a[1] - s * 0.15], [a[0], a[1] - s * 0.205], [a[0] + w * 0.8, a[1] - s * 0.15], [a[0] + w * 1.45, a[1] - s * 0.09], [a[0], a[1] - s * 0.13]], SNOW);
      P.poly([[a[0] + s * 0.004, a[1] - s * 0.186], [a[0] + w * 0.85, a[1] - s * 0.135], [a[0] + w * 1.32, a[1] - s * 0.095], [a[0] + s * 0.012, a[1] - s * 0.13]], SHADE);
    },
    lantern(P) {
      const s = P.S * 0.9, r = (x, y, w, h, c, l) => P.poly([[x - w, y], [x + w, y], [x + w, y - h], [x - w, y - h]].map(q => [q[0] * s, q[1] * s]), c, l);
      r(0, 0.01, 0.045, 0.03, WOOD); r(0, -0.02, 0.018, 0.07, PAPER); r(0.009, -0.02, 0.009, 0.07, WOOD); r(0, -0.09, 0.04, 0.016, WOOD);
      r(0, -0.106, 0.03, 0.046, WOOD); r(0, -0.112, 0.018, 0.034, INK, LIT);
      P.poly([[-0.062, -0.15], [0.062, -0.15], [0.03, -0.178], [-0.03, -0.178]].map(q => [q[0] * s, q[1] * s]), TIMBER2);
      P.blob([[-0.075, -0.152], [-0.05, -0.2], [0, -0.225], [0.05, -0.2], [0.075, -0.152], [0, -0.166]].map(q => [q[0] * s, q[1] * s]), SNOW);
      P.blob([[0.01, -0.166], [0.012, -0.21], [0.05, -0.196], [0.074, -0.154]].map(q => [q[0] * s, q[1] * s]), SHADE);
    },
    busstop(P, it) {
      const s = P.S, a = P.at(0, 0, 0), b = P.at(0, 0, 0.26);
      P.line([a, b], INK, s * 0.014); P.disc(b[0], b[1], s * 0.052, s * 0.052, INK); P.disc(b[0], b[1], s * 0.044, s * 0.044, SNOW); P.disc(b[0], b[1], s * 0.03, s * 0.03, '#2f6b52');
      P.poly([[b[0] - s * 0.018, b[1] + s * 0.012], [b[0] - s * 0.018, b[1] - s * 0.014], [b[0] + s * 0.018, b[1] - s * 0.014], [b[0] + s * 0.018, b[1] + s * 0.012]], SNOW);
      P.blob([[b[0] - s * 0.05, b[1] - s * 0.035], [b[0], b[1] - s * 0.085], [b[0] + s * 0.05, b[1] - s * 0.035], [b[0], b[1] - s * 0.05]], SNOW);
      person(P, s * 0.11, s * 0.03, { coat: INDIGO, scarf: RED, hat: OCHRE });
      person(P, s * 0.2, s * 0.0, { coat: DARKRED, scarf: OCHRE, small: 0.8 });
    },
    cedar(P, it, rnd) {
      const s = P.S, tiers = 6 + rnd.int(2), h = 0.72, lean = (rnd() - 0.5) * 0.02;
      P.poly([[-0.012 * s, 0], [0.014 * s, 0], [0.01 * s, -0.2 * s], [-0.008 * s, -0.2 * s]], INK);
      const top = -(h + 0.04) * s * P.c / 0.66 * 1.0;
      for (let i = tiers - 1; i >= 0; i--) {
        const f = i / (tiers - 1), y0 = top * (1 - f * 0.84), w = (0.03 + 0.115 * Math.pow(f, 0.8) + rnd() * 0.012) * s, hh = (0.105 + 0.05 * f) * s, cx = lean * s * (1 - f);
        const pts = [[cx, y0 - hh * 0.55]], n = 5;
        const edge = [];
        for (let j = 0; j <= n; j++) { const g = j / n, x = cx + w * (1 - 2 * g); edge.push([x, y0 + hh * (0.45 + 0.22 * Math.sin(g * Math.PI)) + (j % 2 ? hh * 0.24 : 0) + (rnd() - 0.5) * hh * 0.14]); }
        P.poly(pts.concat([[cx + w * 0.45, y0]], edge, [[cx - w * 0.45, y0]]), FIR);
        // snow lies on the upper left of every bough
        const lay = [[cx - w * 0.04, y0 - hh * 0.6], [cx - w * 0.42, y0 - hh * 0.12], [cx - w * 0.97, y0 + hh * 0.42], [cx - w * 0.72, y0 + hh * 0.47], [cx - w * 0.52, y0 + hh * 0.3], [cx - w * 0.28, y0 + hh * 0.42], [cx - w * 0.08, y0 + hh * 0.12], [cx + w * 0.12, y0 + hh * 0.2], [cx + w * 0.2, y0 - hh * 0.16]];
        P.blob(lay, SNOW);
        if (rnd() < 0.75) P.blob([[cx + w * 0.3, y0 + hh * 0.02], [cx + w * 0.82, y0 + hh * 0.42], [cx + w * 0.6, y0 + hh * 0.44], [cx + w * 0.4, y0 + hh * 0.3]], SHADE);
      }
    },
    bare(P, it, rnd) { branches(P, rnd, false); },
    kaki(P, it, rnd) { branches(P, rnd, true); },
    pine(P, it, rnd) {     // a garden pine with its winter ropes
      const s = P.S, top = -0.5 * s * P.c / 0.66, trunk = [[0, 0], [0.018 * s, -0.12 * s], [-0.016 * s, -0.22 * s], [0.012 * s, -0.33 * s]];
      P.line(trunk, INK, s * 0.022);
      const pads = [[0, -0.35, 0.1], [-0.085, -0.25, 0.095], [0.1, -0.22, 0.09], [-0.02, -0.16, 0.1], [0.125, -0.115, 0.07], [-0.12, -0.12, 0.07]];
      for (const [x, y, w] of pads) {
        const cx = (x + (rnd() - 0.5) * 0.02) * s, cy = y * s, r = w * s;
        P.blob([[cx - r, cy + r * 0.12], [cx - r * 0.7, cy - r * 0.35], [cx, cy - r * 0.5], [cx + r * 0.7, cy - r * 0.35], [cx + r, cy + r * 0.12], [cx + r * 0.4, cy + r * 0.3], [cx - r * 0.4, cy + r * 0.3]], FIR);
        P.blob([[cx - r * 0.86, cy - r * 0.12], [cx - r * 0.6, cy - r * 0.55], [cx, cy - r * 0.72], [cx + r * 0.6, cy - r * 0.55], [cx + r * 0.8, cy - r * 0.16], [cx + r * 0.2, cy - r * 0.16], [cx - r * 0.3, cy - r * 0.05]], SNOW);
        P.blob([[cx + r * 0.2, cy - r * 0.2], [cx + r * 0.45, cy - r * 0.5], [cx + r * 0.84, cy - r * 0.14]], SHADE);
      }
      P.line([[0.004 * s, -0.3 * s], [0.004 * s, top]], TIMBER2, s * 0.009);
      for (let i = -3; i <= 3; i++) P.line([[0.004 * s, top], [i * 0.052 * s, -0.1 * s + Math.abs(i) * 0.01 * s]], OCHRE, Math.max(0.7, s * 0.0045));
    },
    stack(P) {
      const s = P.S;
      P.blob([[-0.07 * s, 0.015 * s], [-0.075 * s, -0.08 * s], [0, -0.15 * s], [0.075 * s, -0.08 * s], [0.07 * s, 0.015 * s], [0, 0.03 * s]], WOOD);
      for (let i = -2; i <= 2; i++) P.line([[i * 0.026 * s, 0.01 * s], [i * 0.021 * s, -0.07 * s]], TIMBER2, s * 0.006);
      P.line([[0, -0.1 * s], [0, -0.235 * s]], INK, s * 0.01);
      P.blob([[-0.092 * s, -0.045 * s], [-0.07 * s, -0.13 * s], [0, -0.19 * s], [0.07 * s, -0.13 * s], [0.092 * s, -0.045 * s], [0.03 * s, -0.075 * s], [-0.03 * s, -0.055 * s]], SNOW);
      P.blob([[0.012 * s, -0.08 * s], [0.02 * s, -0.17 * s], [0.07 * s, -0.12 * s], [0.09 * s, -0.05 * s]], SHADE);
    },
    bush(P, it, rnd) {
      const s = P.S * (0.8 + rnd() * 0.4);
      for (let i = 0; i < 5; i++) P.line([[(i - 2) * 0.02 * s, 0.01 * s], [(i - 2) * 0.036 * s, -0.04 * s - rnd() * 0.03 * s]], INK, s * 0.008);
      P.blob([[-0.075 * s, 0], [-0.07 * s, -0.055 * s], [-0.01 * s, -0.09 * s], [0.06 * s, -0.058 * s], [0.075 * s, 0], [0.03 * s, -0.018 * s], [-0.03 * s, -0.012 * s]], SNOW);
      P.blob([[0.005 * s, -0.02 * s], [0.02 * s, -0.075 * s], [0.06 * s, -0.052 * s], [0.074 * s, -0.004 * s]], SHADE);
    },
    stubble(P, it, rnd) {
      const s = P.S;
      for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) { const x = (i * 0.055 + j * 0.018 + (rnd() - 0.5) * 0.01) * s, y = j * 0.05 * s; P.line([[x, y], [x + 0.004 * s, y - 0.02 * s]], TIMBER2, s * 0.007); }
    },
    wood(P) {
      const s = P.S, y0 = 0;
      for (let j = 0; j < 3; j++) for (let i = 0; i < 6 - j % 2; i++) { const x = (-0.1 + i * 0.04 + (j % 2) * 0.02) * s, y = y0 - (0.012 + j * 0.034) * s; P.disc(x, y, s * 0.019, s * 0.019, INK); P.disc(x, y, s * 0.014, s * 0.014, OCHRE); P.disc(x, y, s * 0.006, s * 0.006, WOOD); }
      P.blob([[-0.14 * s, -0.085 * s], [-0.12 * s, -0.135 * s], [0, -0.15 * s], [0.11 * s, -0.135 * s], [0.13 * s, -0.085 * s], [0.05 * s, -0.1 * s], [-0.06 * s, -0.094 * s]], SNOW);
    },
    jizo(P) {
      const s = P.S;
      for (const x of [-0.07, 0, 0.07]) {
        P.blob([[(x - 0.027) * s, 0.01 * s], [(x - 0.025) * s, -0.06 * s], [x * s, -0.08 * s], [(x + 0.025) * s, -0.06 * s], [(x + 0.027) * s, 0.01 * s]], WOOD);
        P.poly([[(x - 0.022) * s, -0.06 * s], [(x + 0.022) * s, -0.06 * s], [(x + 0.015) * s, -0.025 * s], [(x - 0.015) * s, -0.025 * s]], RED);
        P.disc(x * s, -0.082 * s, 0.021 * s, 0.022 * s, PAPER);
        P.blob([[(x - 0.03) * s, -0.09 * s], [(x - 0.02) * s, -0.118 * s], [x * s, -0.13 * s], [(x + 0.02) * s, -0.118 * s], [(x + 0.03) * s, -0.09 * s], [x * s, -0.1 * s]], SNOW);
      }
    },
    hut(P) {       // a snow hut with a candle in it
      const s = P.S;
      P.blob([[-0.14 * s, 0.03 * s], [-0.135 * s, -0.08 * s], [-0.06 * s, -0.17 * s], [0.06 * s, -0.17 * s], [0.135 * s, -0.08 * s], [0.14 * s, 0.03 * s], [0, 0.055 * s]], SNOW);
      P.blob([[0.03 * s, 0.045 * s], [0.05 * s, -0.12 * s], [0.075 * s, -0.15 * s], [0.13 * s, -0.08 * s], [0.135 * s, 0.028 * s]], SHADE);
      P.blob([[-0.055 * s, 0.045 * s], [-0.055 * s, -0.045 * s], [-0.01 * s, -0.095 * s], [0.038 * s, -0.045 * s], [0.038 * s, 0.045 * s]], INK, '#e58c35');
      P.blob([[-0.036 * s, 0.045 * s], [-0.032 * s, -0.02 * s], [-0.008 * s, -0.055 * s], [0.02 * s, -0.02 * s], [0.022 * s, 0.045 * s]], TIMBER, LIT);
      P.disc(-0.01 * s, 0.02 * s, 0.012 * s, 0.012 * s, SNOW, '#fff3cf');
    },
    snowman(P, it) {   // stage 0: half built, 1: finished, 2: buried
      const s = P.S * 1.15, st = it.stage || 0;
      if (st === 2) {
        P.blob([[-0.12 * s, 0.03 * s], [-0.09 * s, -0.06 * s], [0, -0.1 * s], [0.09 * s, -0.055 * s], [0.12 * s, 0.03 * s], [0, 0.05 * s]], SNOW);
        P.blob([[0, 0.03 * s], [0.02 * s, -0.08 * s], [0.085 * s, -0.045 * s], [0.115 * s, 0.028 * s]], SHADE);
        P.poly([[0.0, -0.05 * s], [0.055 * s, -0.075 * s], [0.004 * s, -0.03 * s]], KAKI); P.line([[-0.05 * s, -0.04 * s], [-0.085 * s, -0.105 * s]], INK, s * 0.009);
        return;
      }
      P.disc(0, -0.045 * s, 0.07 * s, 0.062 * s, SNOW); P.blob([[0.01 * s, 0.014 * s], [0.03 * s, -0.09 * s], [0.066 * s, -0.06 * s], [0.06 * s, -0.005 * s]], SHADE);
      if (st === 0) { P.disc(-0.115 * s, -0.018 * s, 0.045 * s, 0.04 * s, SNOW); P.blob([[-0.11 * s, 0.02 * s], [-0.095 * s, -0.05 * s], [-0.074 * s, -0.025 * s], [-0.085 * s, 0.01 * s]], SHADE); P.line([[0.05 * s, -0.09 * s], [0.115 * s, -0.12 * s]], INK, s * 0.009); return; }
      P.line([[0.05 * s, -0.07 * s], [0.12 * s, -0.12 * s]], INK, s * 0.009); P.line([[-0.05 * s, -0.07 * s], [-0.11 * s, -0.105 * s]], INK, s * 0.009);
      P.disc(0, -0.135 * s, 0.048 * s, 0.046 * s, SNOW); P.blob([[0.008 * s, -0.095 * s], [0.02 * s, -0.17 * s], [0.045 * s, -0.145 * s], [0.04 * s, -0.11 * s]], SHADE);
      P.poly([[0, -0.14 * s], [0.05 * s, -0.13 * s], [0, -0.123 * s]], KAKI); P.disc(-0.016 * s, -0.15 * s, 0.006 * s, 0.006 * s, INK); P.disc(0.018 * s, -0.15 * s, 0.006 * s, 0.006 * s, INK);
      P.poly([[-0.035 * s, -0.172 * s], [0.037 * s, -0.172 * s], [0.03 * s, -0.215 * s], [-0.026 * s, -0.215 * s]], RED); P.line([[-0.045 * s, -0.095 * s], [0.045 * s, -0.095 * s]], INDIGO, s * 0.018);
    },
  };

  function branches(P, rnd, fruit) {
    const s = P.S * 0.98, twigs = [];
    const grow = (x, y, a, len, w, n) => {
      const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len, bend = (rnd() - 0.5) * len * 0.3;
      const mx = (x + x2) / 2 - Math.sin(a) * bend, my = (y + y2) / 2 + Math.cos(a) * bend;
      P.line([[x * s, y * s], [mx * s, my * s], [x2 * s, y2 * s]], INK, Math.max(0.8, w * s));
      if (n < 4 && Math.abs(Math.cos(a)) > 0.3) P.line([[x * s, y * s - w * s * 0.5], [mx * s, my * s - w * s * 0.55], [x2 * s, y2 * s - w * s * 0.4]], SNOW, Math.max(0.7, w * s * 0.55));
      if (n <= 0) { twigs.push([x2 * s, y2 * s]); return; }
      const kids = n > 2 ? 3 : 2;
      for (let i = 0; i < kids; i++) grow(x2, y2, a + (i - (kids - 1) / 2) * (0.62 + rnd() * 0.25) + (rnd() - 0.5) * 0.25, len * (0.62 + rnd() * 0.16), w * 0.62, n - 1);
    };
    grow(0, 0.004, -Math.PI / 2 + (rnd() - 0.5) * 0.2, 0.15, 0.024, 4);
    if (fruit) for (const t of rnd.shuffle(twigs).slice(0, 15)) { const r = s * 0.0135; P.disc(t[0], t[1] + r, r, r, KAKI, null); P.disc(t[0] - r * 0.1, t[1] + r * 0.25, r * 0.7, r * 0.38, SNOW); }
    else for (const t of twigs.slice(0, 14)) P.disc(t[0], t[1], s * 0.006, s * 0.005, SNOW);
  }

  /* People look like the turned wooden dolls of the snow country. */
  function person(P, x, y, o) {
    const s = P.S * (o.small || 1), u = v => v * s, up = o.up || 0;
    if (o.legs !== undefined) { const st = Math.sin(o.legs) * 0.012; P.line([[x - u(0.012) + u(st), y], [x - u(0.01), y - u(0.03)]], INK, u(0.012)); P.line([[x + u(0.012) - u(st), y], [x + u(0.01), y - u(0.03)]], INK, u(0.012)); }
    P.blob([[x - u(0.03), y - u(0.012)], [x - u(0.031), y - u(0.06)], [x - u(0.02), y - u(0.095)], [x + u(0.02), y - u(0.095)], [x + u(0.031), y - u(0.06)], [x + u(0.03), y - u(0.012)], [x, y - u(0.002)]], o.coat || INDIGO);
    if (o.apron) P.blob([[x - u(0.02), y - u(0.012)], [x - u(0.018), y - u(0.07)], [x + u(0.018), y - u(0.07)], [x + u(0.02), y - u(0.012)]], SNOW);
    else P.line([[x - u(0.024), y - u(0.036)], [x + u(0.024), y - u(0.036)]], o.scarf || RED, u(0.007));
    if (up) { P.line([[x - u(0.022), y - u(0.08)], [x - u(0.05), y - u(0.1 + 0.035 * up)]], o.coat || INDIGO, u(0.016)); P.line([[x + u(0.022), y - u(0.08)], [x + u(0.05), y - u(0.1 + 0.035 * up)]], o.coat || INDIGO, u(0.016)); }
    P.disc(x, y - u(0.118), u(0.031), u(0.03), '#f0d9bd');
    P.use(INK); const c = P.ctx; c.beginPath(); c.ellipse(x, y - u(0.122), u(0.032), u(0.031), 0, Math.PI, 0); c.fill();
    if (o.hat) { c.beginPath(); P.use(o.hat); c.ellipse(x, y - u(0.126), u(0.034), u(0.033), 0, Math.PI, 0); c.fill(); P.disc(x, y - u(0.16), u(0.01), u(0.01), SNOW); }
    P.disc(x - u(0.011), y - u(0.113), u(0.0035), u(0.0035), INK); P.disc(x + u(0.011), y - u(0.113), u(0.0035), u(0.0035), INK);
    P.line([[x - u(0.022), y - u(0.09)], [x + u(0.022), y - u(0.09)]], o.scarf || RED, u(0.014));
  }

  /* The fox, side on. t is the running phase; sit makes it wait. */
  function fox(P, t, sit) {
    const s = P.S * 1.18, u = (x, y) => [x * s, y * s];
    if (sit) {
      P.blob([u(-0.075, 0), u(-0.1, -0.03), u(-0.07, -0.05), u(-0.03, -0.012)], KAKI); P.blob([u(-0.1, -0.012), u(-0.105, -0.04), u(-0.08, -0.03)], SNOW);
      P.blob([u(-0.035, 0.004), u(-0.04, -0.05), u(-0.005, -0.1), u(0.022, -0.08), u(0.03, 0.004)], KAKI);
      P.blob([u(0.0, 0.0), u(0.005, -0.07), u(0.024, -0.07), u(0.026, 0.0)], SNOW);
      P.line([u(0.018, 0), u(0.018, -0.03)], INK, s * 0.01);
      P.poly([u(-0.012, -0.12), u(-0.008, -0.16), u(0.014, -0.135)], KAKI); P.poly([u(0.016, -0.135), u(0.034, -0.158), u(0.036, -0.118)], KAKI);
      P.blob([u(-0.02, -0.09), u(-0.015, -0.135), u(0.03, -0.135), u(0.04, -0.105), u(0.066, -0.088), u(0.02, -0.078)], KAKI); P.blob([u(0.015, -0.086), u(0.03, -0.1), u(0.066, -0.088), u(0.03, -0.077)], SNOW);
      P.disc(0.066 * s, -0.09 * s, s * 0.006, s * 0.006, INK); P.disc(0.026 * s, -0.112 * s, s * 0.0045, s * 0.0055, INK);
      return;
    }
    const a = Math.sin(t), b = Math.cos(t), hop = Math.abs(Math.sin(t)) * 0.012;
    const leg = (x, sw) => P.line([u(x, -0.045 - hop), u(x + sw * 0.03, -0.004)], INK, s * 0.011);
    leg(-0.045, a); leg(-0.035, -b); leg(0.045, -a); leg(0.055, b);
    P.blob([u(-0.06, -0.06 - hop), u(-0.13, -0.085 - hop - b * 0.01), u(-0.175, -0.06 - hop + b * 0.012), u(-0.13, -0.04 - hop)], KAKI); P.blob([u(-0.15, -0.075 - hop - b * 0.004), u(-0.182, -0.058 - hop + b * 0.012), u(-0.15, -0.046 - hop)], SNOW);
    P.blob([u(-0.07, -0.045 - hop), u(-0.06, -0.082 - hop), u(0.0, -0.08 - hop), u(0.065, -0.092 - hop), u(0.08, -0.055 - hop), u(0.0, -0.035 - hop)], KAKI);
    P.poly([u(0.07, -0.105 - hop), u(0.068, -0.145 - hop), u(0.092, -0.115 - hop)], KAKI); P.poly([u(0.088, -0.108 - hop), u(0.098, -0.142 - hop), u(0.108, -0.105 - hop)], INK);
    P.blob([u(0.05, -0.085 - hop), u(0.075, -0.118 - hop), u(0.105, -0.11 - hop), u(0.145, -0.075 - hop), u(0.09, -0.065 - hop)], KAKI); P.blob([u(0.085, -0.074 - hop), u(0.115, -0.088 - hop), u(0.146, -0.074 - hop), u(0.1, -0.062 - hop)], SNOW);
    P.disc(0.145 * s, -0.077 * s - hop * s, s * 0.006, s * 0.006, INK); P.disc(0.104 * s, -0.096 * s - hop * s, s * 0.005, s * 0.0055, INK);
  }

  /* ---------- things on wheels ---------- */

  /* Draws boxes that can point any way. Each box: centre (x forward, y right), size, colour. */
  function solids(P, heading, boxes, outline) {
    const f = [Math.cos(heading), Math.sin(heading)], r = [-f[1], f[0]], faces = [];
    const W = (x, y, z) => [f[0] * x + r[0] * y, f[1] * x + r[1] * y, z];
    for (const b of boxes) {
      if (b.quad) {                                  // a single two-sided plate, given by its corners
        const pts = b.quad.map(q => W(q[0], q[1], q[2])), c = pts.reduce((a, q) => [a[0] + q[0] / pts.length, a[1] + q[1] / pts.length, a[2] + q[2] / pts.length], [0, 0, 0]);
        faces.push({ pts: pts.map(q => P.at(...q)), color: b.color(f, r), depth: c[1] * P.c + c[2] * P.k + (b.near || 0), lit: b.lit });
        continue;
      }
      const [cx, cy, z0] = b.at, [lx, ly, lz] = b.size, hx = lx / 2, hy = ly / 2, t = b.taper || 0;
      const c = [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]], lo = c.map(q => W(cx + q[0], cy + q[1], z0)), hi = c.map(q => W(cx + q[0] * (1 - t), cy + q[1] * (1 - t), z0 + lz));
      const mid = [cx, cy, z0 + lz / 2], m = W(...mid);
      const put = (pts, n, color, art, side) => { if (n[1] * P.c + n[2] * P.k <= 0) return; const q = pts.reduce((a, w) => [a[0] + w[0] / 4, a[1] + w[1] / 4, a[2] + w[2] / 4], [0, 0, 0]); faces.push({ pts: pts.map(w => P.at(...w)), color, depth: (m[1] * 0.75 + q[1] * 0.25) * P.c + (m[2] * 0.75 + q[2] * 0.25) * P.k + (b.near || 0), art, raw: pts, lit: b.lit }); };
      const shade = n => { const d = n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]; return d > 0.5 ? b.colors[0] : d > -0.05 ? b.colors[1] : b.colors[2]; };
      put(hi, [0, 0, 1], b.top || b.colors[0], b.artTop);
      const sides = [[0, 1, [-r[0], -r[1]], 'left'], [1, 2, f, 'front'], [2, 3, r, 'right'], [3, 0, [-f[0], -f[1]], 'back']];
      for (const [i, j, n, name] of sides) put([lo[i], lo[j], hi[j], hi[i]], [n[0], n[1], 0], shade([n[0], n[1], 0]), b.art && (g => b.art(g, name)), name);
    }
    faces.sort((a, b) => a.depth - b.depth);
    if (outline && !P.glow) for (const q of faces) P.line([...q.pts, q.pts[0]], INK, outline * 2);
    for (const q of faces) {
      P.poly(q.pts, q.color, q.lit);
      if (q.art) {     // draw on the face: x and y from 0 to 1
        const [a, b, , d] = q.pts, c = P.ctx;
        c.save(); c.transform(b[0] - a[0], b[1] - a[1], d[0] - a[0], d[1] - a[1], a[0], a[1]);
        q.art({ rect: (x, y, w, h, color, lit) => { P.use(color, lit); c.fillRect(x, y, w, h); }, disc: (x, y, rx, ry, color, lit) => { P.use(color, lit); c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); } });
        c.restore();
      }
    }
  }
  function wheels(list, color) {
    return list.map(([x, y]) => ({ at: [x, y, 0], size: [0.072, 0.03, 0.07], colors: ['#33353c', INK, INK], near: 0.0, art: (g, side) => { if (side === 'left' || side === 'right') { g.disc(0.5, 0.5, 0.26, 0.26, color || OCHRE); g.disc(0.5, 0.5, 0.1, 0.1, INK); } } }));
  }

  /* The plough. blade 0 lifted, 1 down. blink 0..1 is the lamp. */
  function plough(P, heading, o) {
    const red = [RED, '#b23624', DARKRED], z = 0.028, lift = (1 - o.blade) * 0.03, bob = o.bob || 0;
    const boxes = [
      ...wheels([[0.1, -0.085], [0.1, 0.085], [-0.1, -0.085], [-0.1, 0.085]]),
      { at: [0, 0, z + 0.008], size: [0.33, 0.13, 0.03], colors: [TIMBER2, TIMBER, INK] },
      // the bed, heaped with grit under a dusting of snow
      { at: [-0.09, 0, z + 0.038 + bob * 0.5], size: [0.17, 0.165, 0.062], colors: red, near: 0.02, top: '#5a4c44',
        art: (g, s) => { if (s === 'left' || s === 'right') { g.rect(0.0, 0.8, 1, 0.12, DARKRED); g.rect(0.32, 0, 0.03, 1, DARKRED); g.rect(0.66, 0, 0.03, 1, DARKRED); } else if (s === 'back') { g.rect(0.1, 0.25, 0.8, 0.2, SNOW); g.disc(0.12, 0.62, 0.07, 0.16, '#6b1b12', '#ff5a36'); g.disc(0.88, 0.62, 0.07, 0.16, '#6b1b12', '#ff5a36'); } },
        artTop: g => { g.rect(0.08, 0.08, 0.84, 0.84, OCHRE); g.disc(0.5, 0.5, 0.36, 0.36, WOOD); g.disc(0.42, 0.42, 0.2, 0.22, SNOW); } },
      // cab
      { at: [0.052, 0, z + 0.038 + bob], size: [0.1, 0.15, 0.115], colors: red, taper: 0.1, near: 0.03, top: SNOW,
        art: (g, s) => { if (s === 'front') { g.rect(0.1, 0.45, 0.8, 0.42, INK); g.rect(0.14, 0.49, 0.33, 0.34, '#9fb3c4', '#ffd27a'); g.rect(0.53, 0.49, 0.33, 0.34, '#9fb3c4', '#ffd27a'); } else if (s === 'back') { g.rect(0.25, 0.5, 0.5, 0.32, INK, '#c98a3c'); } else { g.rect(0.16, 0.45, 0.68, 0.42, INK); g.rect(0.22, 0.49, 0.56, 0.34, '#9fb3c4', '#ffd27a'); g.rect(0.12, 0.28, 0.2, 0.05, INK); } } },
      // bonnet
      { at: [0.132, 0, z + 0.036 + bob], size: [0.075, 0.115, 0.058], colors: red, taper: 0.08, near: 0.025,
        art: (g, s) => { if (s === 'front') { g.rect(0.3, 0.12, 0.4, 0.6, INK); for (let i = 0; i < 3; i++) g.rect(0.34 + i * 0.12, 0.18, 0.05, 0.48, PLASTER); g.disc(0.14, 0.62, 0.1, 0.18, SNOW, '#fff0b8'); g.disc(0.86, 0.62, 0.1, 0.18, SNOW, '#fff0b8'); } },
        artTop: g => { g.rect(0.1, 0.44, 0.8, 0.12, DARKRED); } },
      // lamp
      { at: [0.045, 0, z + 0.155 + bob], size: [0.026, 0.026, 0.026], colors: [KAKI, KAKI, '#b9561c'], near: 0.09, lit: o.blink > 0.5 ? '#ffb13c' : undefined },
      // arms
      { at: [0.185, 0, 0.03 + lift], size: [0.05, 0.05, 0.016], colors: [INK, INK, INK] },
    ];
    // the blade: curved, wide, a little askew so that snow rolls off to the right
    const L = 0.185, R0 = 0.17, n = 5, bl = [];
    for (let i = 0; i < n; i++) {
      const at = f => { const y = -R0 + 2 * R0 * f, bow = Math.pow(Math.abs(y) / R0, 2) * 0.028; return [L + 0.055 - (f - 0.5) * 0.075 - bow * 0.4, y]; };
      const a = at(i / n), b = at((i + 1) / n), h = 0.085;
      bl.push({ quad: [[a[0], a[1], lift], [b[0], b[1], lift], [b[0] - 0.012, b[1], lift + h * 0.55], [a[0] - 0.012, a[1], lift + h * 0.55]], color: f => (f[1] > -0.1 ? (i % 2 ? '#f0bb52' : '#e3a63a') : '#5c4a34'), near: 0.03 });
      bl.push({ quad: [[a[0] - 0.012, a[1], lift + h * 0.55], [b[0] - 0.012, b[1], lift + h * 0.55], [b[0] + 0.012, b[1], lift + h], [a[0] + 0.012, a[1], lift + h]], color: f => (f[1] > -0.1 ? (i % 2 ? '#d99a30' : '#cf8f2a') : '#6b563c'), near: 0.031 });
      bl.push({ quad: [[a[0] + 0.004, a[1], lift - 0.004], [b[0] + 0.004, b[1], lift - 0.004], [b[0], b[1], lift + 0.014], [a[0], a[1], lift + 0.014]], color: () => INK, near: 0.032 });
    }
    solids(P, heading, boxes.concat(bl), Math.max(1, P.S * 0.0105));
  }

  function bus(P, heading, o) {
    const g1 = ['#3f8063', '#33705a', '#23503f'], cream = ['#e9e4d2', '#d8d2be', '#a9a796'], bob = (o && o.bob) || 0;
    solids(P, heading, [
      ...wheels([[0.11, -0.08], [0.11, 0.08], [-0.11, -0.08], [-0.11, 0.08]], SHADE),
      { at: [-0.02, 0, 0.034 + bob], size: [0.34, 0.155, 0.065], colors: g1, near: 0.01, art: (g, s) => { if (s === 'left' || s === 'right') g.rect(0, 0.78, 1, 0.12, OCHRE); if (s === 'front') { g.disc(0.15, 0.55, 0.09, 0.2, SNOW, '#fff0b8'); g.disc(0.85, 0.55, 0.09, 0.2, SNOW, '#fff0b8'); g.rect(0.32, 0.2, 0.36, 0.5, INK); } if (s === 'back') { g.disc(0.12, 0.5, 0.07, 0.16, '#6b1b12', '#ff5a36'); g.disc(0.88, 0.5, 0.07, 0.16, '#6b1b12', '#ff5a36'); } } },
      { at: [-0.02, 0, 0.099 + bob], size: [0.33, 0.15, 0.062], colors: cream, taper: 0.05, near: 0.02, top: SNOW, art: (g, s) => { if (s === 'left' || s === 'right') { for (let i = 0; i < 6; i++) { g.rect(0.05 + i * 0.155, 0.2, 0.125, 0.55, INK); g.rect(0.062 + i * 0.155, 0.24, 0.1, 0.47, '#9fb3c4', '#ffd27a'); } } else { g.rect(0.12, 0.18, 0.76, 0.6, INK); g.rect(0.16, 0.24, 0.68, 0.48, '#9fb3c4', '#ffd27a'); } } },
    ], Math.max(1, P.S * 0.0095));
  }

  /* ---------- the sheet of drawings ---------- */

  const SIZE = {      // room each drawing needs around its foot, in village units: left, right, up, down
    farm: [0.44, 0.44, 0.62, 0.34], shop: [0.4, 0.4, 0.56, 0.32], store: [0.4, 0.4, 0.58, 0.32], bath: [0.42, 0.42, 0.72, 0.34], bakery: [0.42, 0.42, 0.62, 0.34], depot: [0.42, 0.42, 0.68, 0.36],
    shrine: [0.24, 0.24, 0.4, 0.14], tower: [0.18, 0.18, 0.72, 0.12], lantern: [0.12, 0.12, 0.26, 0.06], busstop: [0.12, 0.3, 0.34, 0.08],
    cedar: [0.2, 0.2, 0.92, 0.06], bare: [0.34, 0.34, 0.62, 0.05], kaki: [0.34, 0.34, 0.62, 0.05], pine: [0.26, 0.26, 0.56, 0.06], stack: [0.13, 0.13, 0.27, 0.06], bush: [0.13, 0.13, 0.14, 0.05],
    stubble: [0.16, 0.16, 0.09, 0.09], wood: [0.18, 0.18, 0.2, 0.05], jizo: [0.13, 0.13, 0.16, 0.05], hut: [0.2, 0.2, 0.22, 0.1], snowman: [0.24, 0.24, 0.3, 0.09],
  };
  const HOUSES = { farm: 1.12, shop: 1.14, store: 1.12, bath: 1.12, bakery: 1.16, depot: 1.12 };
  const SHARED = { cedar: 9, bare: 5, kaki: 4, pine: 4, stack: 1, bush: 4, stubble: 2, wood: 1, jizo: 1, lantern: 1, hut: 1 };

  /* Draws everything the village needs onto one pair of canvases and says where each piece is. */
  function sheet(items, view, dpr, makeCanvas, maxSize) {
    const jobs = [], keyOf = it => (SHARED[it.kind] ? it.kind + (it.seed % SHARED[it.kind]) : null), seen = {};
    const want = (key, kind, it, draw) => { const big = HOUSES[kind] || 1, s = (SIZE[kind] || draw.size).map(q => q * big); jobs.push({ key, s, big, draw: draw.fn || draw, it }); };
    for (const it of items) {
      const key = keyOf(it) || it.kind + '@' + it.seed;
      it.key = key;
      if (seen[key]) continue;
      seen[key] = 1;
      if (it.kind === 'snowman') { for (const st of [0, 1, 2]) want(key + ':' + st, 'snowman', it, P => BUILD.snowman(P, { stage: st })); continue; }
      want(key, it.kind, it, P => BUILD[it.kind](P, it, Core.random(it.seed % (SHARED[it.kind] || 1e9) + 77)));
    }
    const extra = (key, size, fn) => want(key, '', null, { size, fn });
    for (let i = 0; i < 6; i++) extra('fox' + i, [0.24, 0.24, 0.22, 0.04], P => fox(P, i / 6 * Math.PI * 2));
    extra('foxsit', [0.16, 0.12, 0.22, 0.04], P => fox(P, 0, true));
    const folk = { baker: { coat: '#7d6a58', apron: true, scarf: SNOW, hat: SNOW }, child: { coat: RED, scarf: OCHRE, hat: INDIGO, small: 0.78 }, child2: { coat: OCHRE, scarf: INDIGO, small: 0.74 }, man: { coat: INDIGO, scarf: OCHRE }, woman: { coat: DARKRED, scarf: INDIGO }, old: { coat: WOOD, scarf: RED, hat: TIMBER } };
    for (const name in folk) for (let i = 0; i < 4; i++) extra(name + i, [0.09, 0.09, 0.24, 0.03], P => person(P, 0, 0, Object.assign({}, folk[name], i < 2 ? { legs: i * Math.PI } : { up: i - 1.5 })));
    extra('pole', [0.03, 0.03, 0.19, 0.02], P => { const s = P.S, w = s * 0.0085; for (let i = 0; i < 4; i++) P.poly([[-w, -i * s * 0.036], [w, -i * s * 0.036], [w, -(i + 1) * s * 0.036], [-w, -(i + 1) * s * 0.036]], i % 2 ? SNOW : RED); P.blob([[-w * 1.7, -s * 0.142], [0, -s * 0.165], [w * 1.7, -s * 0.142]], SNOW); });
    extra('poleused', [0.03, 0.03, 0.19, 0.02], P => { const s = P.S, w = s * 0.0085; for (let i = 0; i < 4; i++) P.poly([[-w, -i * s * 0.036], [w, -i * s * 0.036], [w, -(i + 1) * s * 0.036], [-w, -(i + 1) * s * 0.036]], i % 2 ? PAPER : INK); });
    for (let i = 0; i < 4; i++) extra('puff' + i, [0.09, 0.09, 0.09, 0.09], P => { const r = Core.random(i + 5), s = P.S, pts = []; for (let j = 0; j < 7; j++) { const a = j / 7 * 6.283, q = (0.05 + r() * 0.028) * s; pts.push([Math.cos(a) * q, Math.sin(a) * q * 0.8]); } P.blob(pts, SNOW); });
    for (let i = 0; i < 4; i++) extra('chunk' + i, [0.035, 0.035, 0.035, 0.035], P => { const r = Core.random(i + 25), s = P.S, pts = []; for (let j = 0; j < 5; j++) { const a = j / 5 * 6.283, q = (0.014 + r() * 0.014) * s; pts.push([Math.cos(a) * q, Math.sin(a) * q]); } P.poly(pts, i === 3 ? SHADE : SNOW); });
    extra('drift', [0.16, 0.05, 0.04, 0.04], P => { const s = P.S; P.poly([[-0.14 * s, 0], [0.01 * s, -0.007 * s], [0.03 * s, 0], [0.01 * s, 0.007 * s]], SNOW); });
    extra('fence', [0.13, 0.13, 0.19, 0.04], P => { const s = P.S; for (let i = -2; i <= 2; i++) P.line([[i * 0.05 * s, 0.005 * s], [i * 0.05 * s + 0.004 * s, -0.15 * s]], TIMBER2, s * 0.012); for (const y of [-0.05, -0.1, -0.14]) P.line([[-0.115 * s, y * s], [0.115 * s, (y - 0.004) * s]], TIMBER2, s * 0.012); P.blob([[-0.12 * s, -0.142 * s], [-0.05 * s, -0.17 * s], [0.06 * s, -0.17 * s], [0.12 * s, -0.146 * s], [0, -0.146 * s]], SNOW); });

    const px = view.S * dpr;
    jobs.forEach(j => { j.w = Math.ceil((j.s[0] + j.s[1]) * px) + 4; j.h = Math.ceil((j.s[2] + j.s[3]) * px) + 4; });
    jobs.sort((a, b) => b.h - a.h);
    let scale = 1, width = 1024, height = 0;
    const lay = () => {
      let x = 0, y = 0, row = 0;
      for (const j of jobs) { const w = Math.ceil(j.w * scale), h = Math.ceil(j.h * scale); if (x + w > width) { x = 0; y += row; row = 0; } j.x = x; j.y = y; x += w; row = Math.max(row, h); }
      return y + row;
    };
    for (;;) {
      height = lay();
      if (height <= width || (width >= maxSize && height <= maxSize)) break;
      if (width < maxSize) width *= 2; else scale *= 0.85;
    }
    let size = 256; while (size < height) size *= 2;
    const ink = makeCanvas(width, size), glow = makeCanvas(width, size), spots = {};
    const v2 = { S: view.S * dpr * scale, k: view.k, c: view.c };
    for (const [canvas, isGlow] of [[ink, false], [glow, true]]) {
      const ctx = canvas.getContext('2d');
      for (const j of jobs) {
        ctx.save();
        ctx.beginPath(); ctx.rect(j.x, j.y, Math.ceil(j.w * scale), Math.ceil(j.h * scale)); ctx.clip();
        ctx.translate(j.x + 2 * scale + j.s[0] * v2.S, j.y + 2 * scale + j.s[2] * v2.S);
        j.draw(Pen(ctx, j.big === 1 ? v2 : { S: v2.S * j.big, k: v2.k, c: v2.c }, isGlow));
        ctx.restore();
        ctx.globalCompositeOperation = 'source-over';
        spots[j.key] = { u: j.x / width, v: j.y / size, uw: Math.ceil(j.w * scale) / width, vh: Math.ceil(j.h * scale) / size, w: j.w / dpr, h: j.h / dpr, ax: j.s[0] * view.S + 2 / dpr, ay: j.s[2] * view.S + 2 / dpr, x: j.x, y: j.y, pw: Math.ceil(j.w * scale), ph: Math.ceil(j.h * scale) };
      }
    }
    return { ink, glow, spots };
  }

  const api = { sheet, Pen, plough, bus, SIZE, colors: { INK, SNOW, SHADE, DEEP, RED, KAKI, OCHRE, INDIGO, LIT } };
  if (typeof globalThis !== 'undefined') globalThis.PloughSprites = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
