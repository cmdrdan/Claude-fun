/* The shape of the machine: cranks, sliding pulleys, one cord and a pen. Each pulley that slides down by d takes 2d of cord,
   so the pen at the free end rises by twice the sum of all the slides. Nothing here draws; app.js draws what this returns. */
(function () {
  /* n sliding pulleys spread from x0 to x1; the row of fixed pulleys at fixY; the corner pulley above the pen at penX */
  function place(n, box) {
    const s = (box.x1 - box.x0) / n, rho = Math.min(s * 0.3, box.rho || 1e9), rhoF = s / 2 - rho;
    const xs = Array.from({ length: n }, (_, i) => box.x0 + s * (i + 0.5));
    const rhoC = box.rhoC || rhoF, cx = box.penX - rhoC, cy = box.fixY - rhoF + rhoC;
    return { n, s, xs, rho, rhoF, rhoC, cx, cy, penX: box.penX, fixY: box.fixY, movY: box.movY, crankY: box.crankY, L: 0 };
  }
  const ARC = (p, t) => p * t;
  /* the cord's length when the pen hangs at penY: fixed parts plus every straight piece */
  function length(m, downs, penY) {
    let L = 0;
    for (let i = 0; i < m.n; i++) L += 2 * (m.movY + downs[i] - m.fixY) + ARC(Math.PI, m.rho);
    L += (m.n - 1) * ARC(Math.PI, m.rhoF) + ARC(Math.PI / 2, m.rhoF);
    L += m.cx - m.xs[m.n - 1] - m.s / 2 + ARC(Math.PI / 2, m.rhoC) + (penY - m.cy);
    return L;
  }
  /* fix the cord's length with the pen at rest height y0 and every pulley in its middle */
  function hang(m, y0) { m.L = length(m, new Array(m.n).fill(0), y0); return m; }
  /* where the pen is: the one height that leaves the cord as long as before */
  function pen(m, downs) { return m.L - length(m, downs, 0); }
  /* the cord as points, for drawing (and for the test, which measures them) */
  function cord(m, downs, k = 12) {
    const pts = [], arc = (cx, cy, r, a0, a1) => { for (let j = 0; j <= k; j++) { const a = a0 + (a1 - a0) * j / k; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } };
    pts.push([m.xs[0] - m.rho, m.fixY - 0.0001]);
    for (let i = 0; i < m.n; i++) {
      const y = m.movY + downs[i];
      arc(m.xs[i], y, m.rho, Math.PI, 0);
      const fx = m.xs[i] + m.s / 2;
      if (i < m.n - 1) arc(fx, m.fixY, m.rhoF, Math.PI, 2 * Math.PI);
      else arc(fx, m.fixY, m.rhoF, Math.PI, 1.5 * Math.PI);
    }
    arc(m.cx, m.cy, m.rhoC, 1.5 * Math.PI, 2 * Math.PI);
    pts.push([m.penX, pen(m, downs)]);
    return pts;
  }
  const Machine = { place, length, hang, pen, cord };
  if (typeof module !== 'undefined') module.exports = Machine; else self.Machine = Machine;
})();
