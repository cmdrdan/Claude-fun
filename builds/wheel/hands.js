/* What the hands do. A hand holds the wall at one height and follows the pointer, never faster than clay can follow. */
(function () {
  'use strict';
  const P = typeof module !== 'undefined' ? require('./pot.js') : globalThis.Pot, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), FIRST = 24; // the outline begins with 24 points under the foot
  // wide: how much of the wall is touched, in centimetres. grip: how much the wall is stretched when the hand goes up
  const TOOLS = { hands: { name: 'Both hands', does: 'Both hands move a wide piece of the wall: up, out or in.', wide: 3.6, grip: 0.62 }, fingers: { name: 'Fingers', does: 'Fingers move a narrow piece: a rim, a neck.', wide: 1.4, grip: 0.62 }, tip: { name: 'Fingertip', does: 'Hold the fingertip still against the wall: it presses a groove.', wide: 0.24, grip: 0.1 }, wood: { name: 'Flat wood', does: 'Stroke the flat wood up and down the wall: it smooths bumps and grooves.', wide: 2.2, grip: 0 } }, FAST = 9;
  const near = (o, y) => { let b = 0, m = 1e9; for (let i = 0; i < P.N; i++) { const d = Math.abs(o[FIRST + i][1] - y); if (d < m) { m = d; b = i; } } return b; };
  // take hold at distance r from the middle and height y
  function grip(p, r, y) { const o = P.outline(p), hy = clamp(y, 0.1, P.height(p)); return { r, r0: r, lr: r, y: hy, lift: hy - y, hy, off: o[FIRST + near(o, hy)][0] - r, up: 0, side: 0, fast: 0, from: P.height(p) }; }
  const move = (g, r, y) => { g.r = r; g.y = Math.max(0.05, y + g.lift); };
  function step(p, g, tool, dt, o = P.outline(p)) {
    const t = TOOLS[tool], cap = dt * FAST, i = near(o, g.hy), r = o[FIRST + i][0], dy = clamp(g.y - g.hy, -cap, cap); let dx = clamp(g.r + g.off - r, -cap, cap), side = 1; g.up = g.up * 0.86 + Math.abs(dy) * 0.14; g.side = g.side * 0.86 + Math.abs(g.r - g.lr) * 0.14; g.lr = g.r;
    if (tool === 'wood') { if (Math.hypot(dx, dy) > 0.002 || g.fast > 0.3) P.rib(p, i, t.wide, 0.32); }
    else { if (tool === 'tip') dx = Math.abs(g.r - g.r0) < 0.15 ? -dt * 0.55 : clamp(dx, -cap * 0.4, cap * 0.4); else { side = 1 - clamp((g.up / (g.side + 1e-6) - 1.5) / 3, 0, 1); dx *= 0.12 + 0.88 * side; } // a hand that goes straight up keeps the shape
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 0.06)); for (let k = 0; k < n; k++) P.push(p, k ? near(P.outline(p), g.hy) : i, dx / n, dy / n * (dy > 0 ? t.grip : t.grip * 0.55), t.wide, side); }
    g.hy += dy; g.fast = g.fast * 0.8 + Math.hypot(dx, dy) / Math.max(dt, 0.004) * 0.2;
  }
  // the lump that waits on the wheel when the page opens was pulled a little already
  function warm(p) { for (let i = 10; i < 104; i += 3) for (let k = 0; k < 2; k++) P.push(p, i, -0.012, 0.05, 1.6); return p; }
  const api = { TOOLS, FIRST, near, grip, move, step, warm }; if (typeof module !== 'undefined') module.exports = api; else globalThis.Hands = api;
})();
