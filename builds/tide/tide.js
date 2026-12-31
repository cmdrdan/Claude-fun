/* The arithmetic of a tide-predicting machine: where the Moon and Sun stand, and how each wheel of the machine turns.
   Formulas from P. Schureman, Manual of Harmonic Analysis and Prediction of Tides (US Coast and Geodetic Survey, 1958). */
(function () {
  const RAD = Math.PI / 180, deg = x => ((x % 360) + 360) % 360;
  const OMEGA = 23.4393 * RAD, INC = 5.145 * RAD; /* tilt of the Earth, tilt of the Moon's path */
  const J2000 = Date.UTC(2000, 0, 1, 12);

  /* T: the mean Sun's hour angle at Greenwich; s, h: mean longitudes of Moon and Sun; p: the Moon's perigee; N: the Moon's node; p1: the Sun's perigee. All in degrees. */
  function sky(ms) {
    const d = (ms - J2000) / 864e5, c = d / 36525, hours = ((ms / 36e5) % 24 + 24) % 24;
    return {
      T: 180 + 15 * hours,
      s: 218.3164477 + 481267.88123421 * c - 0.0015786 * c * c,
      h: 280.46646 + 36000.76983 * c + 0.0003032 * c * c,
      p: 83.3532465 + 4069.0137287 * c - 0.01032 * c * c,
      N: 125.04452 - 1934.136261 * c + 0.0020708 * c * c,
      p1: 282.93735 + 1.71946 * c,
    };
  }

  /* How the slow turn of the Moon's node (18.6 years) makes each wheel a little bigger or smaller (f) and sets it a little forward or back (u). */
  function node(a) {
    let N = deg(a.N); if (N > 180) N -= 360; N *= RAD;
    const I = Math.acos(Math.cos(INC) * Math.cos(OMEGA) - Math.sin(INC) * Math.sin(OMEGA) * Math.cos(N));
    const plus = 2 * Math.atan2(Math.cos((OMEGA - INC) / 2) * Math.sin(N / 2), Math.cos((OMEGA + INC) / 2) * Math.cos(N / 2));
    const minus = 2 * Math.atan2(Math.sin((OMEGA - INC) / 2) * Math.sin(N / 2), Math.sin((OMEGA + INC) / 2) * Math.cos(N / 2));
    const nu = (plus - minus) / 2, xi = N - (plus + minus) / 2;
    const s2I = Math.sin(2 * I), sI = Math.sin(I), cH = Math.cos(I / 2), tH = Math.tan(I / 2);
    const nu1 = Math.atan2(s2I * Math.sin(nu), s2I * Math.cos(nu) + 0.3347);
    const nu2 = Math.atan2(sI * sI * Math.sin(2 * nu), sI * sI * Math.cos(2 * nu) + 0.0727) / 2;
    const P = a.p * RAD - xi;
    const Ra = 1 / Math.sqrt(1 - 12 * tH * tH * Math.cos(2 * P) + 36 * tH ** 4);
    const R = Math.atan2(Math.sin(2 * P), 1 / (6 * tH * tH) - Math.cos(2 * P));
    const Qa = 1 / Math.sqrt(0.25 + 1.5 * Math.cos(I) / (cH * cH) * Math.cos(2 * P) + 2.25 * Math.cos(I) ** 2 / cH ** 4);
    const Q = Math.atan2((5 * Math.cos(I) - 1) * Math.sin(P), (7 * Math.cos(I) + 1) * Math.cos(P));
    const fM2 = cH ** 4 / 0.9154, fO1 = sI * cH * cH / 0.3800;
    return {
      I: I / RAD, nu: nu / RAD, xi: xi / RAD,
      one: [1, 0],
      M2: [fM2, (2 * xi - 2 * nu) / RAD],
      O1: [fO1, (2 * xi - nu) / RAD],
      K1: [Math.sqrt(0.8965 * s2I * s2I + 0.6001 * s2I * Math.cos(nu) + 0.1006), -nu1 / RAD],
      K2: [Math.sqrt(19.0444 * sI ** 4 + 2.7702 * sI * sI * Math.cos(2 * nu) + 0.0981), -2 * nu2 / RAD],
      J1: [s2I / 0.7214, -nu / RAD],
      OO1: [sI * Math.sin(I / 2) ** 2 / 0.0164, (-2 * xi - nu) / RAD],
      MF: [sI * sI / 0.1578, -2 * xi / RAD],
      MM: [(2 / 3 - sI * sI) / 0.5021, 0],
      M3: [cH ** 6 / 0.8758, (3 * xi - 3 * nu) / RAD],
      L2: [fM2 / Ra, (2 * xi - 2 * nu - R) / RAD],
      M1: [fO1 / Qa, (xi - nu + Q) / RAD],
    };
  }

  /* Each wheel: how many times T, s, h, p, p1 its angle contains, a fixed part in quarter turns, and how the node changes it.
     A compound wheel (made in shallow water) is written as a sum of others. */
  const WHEELS = {
    M2: [[2, -2, 2, 0, 0, 0], 'M2'], S2: [[2, 0, 0, 0, 0, 0], 'one'], N2: [[2, -3, 2, 1, 0, 0], 'M2'],
    K1: [[1, 0, 1, 0, 0, -1], 'K1'], O1: [[1, -2, 1, 0, 0, 1], 'O1'], P1: [[1, 0, -1, 0, 0, 1], 'one'],
    Q1: [[1, -3, 1, 1, 0, 1], 'O1'], K2: [[2, 0, 2, 0, 0, 0], 'K2'], NU2: [[2, -3, 4, -1, 0, 0], 'M2'],
    MU2: [[2, -4, 4, 0, 0, 0], 'M2'], '2N2': [[2, -4, 2, 2, 0, 0], 'M2'], LAM2: [[2, -1, 0, 1, 0, 2], 'M2'],
    L2: [[2, -1, 2, -1, 0, 2], 'L2'], T2: [[2, 0, -1, 0, 1, 0], 'one'], R2: [[2, 0, 1, 0, -1, 2], 'one'],
    OO1: [[1, 2, 1, 0, 0, -1], 'OO1'], J1: [[1, 1, 1, -1, 0, -1], 'J1'], M1: [[1, -1, 1, 1, 0, -1], 'M1'],
    RHO: [[1, -3, 3, -1, 0, 1], 'O1'], '2Q1': [[1, -4, 1, 2, 0, 1], 'O1'], S1: [[1, 0, 0, 0, 0, 0], 'one'],
    M3: [[3, -3, 3, 0, 0, 0], 'M3'], MM: [[0, 1, 0, -1, 0, 0], 'MM'], MF: [[0, 2, 0, 0, 0, 0], 'MF'],
    MSF: [[0, 2, -2, 0, 0, 0], 'MM'], SA: [[0, 0, 1, 0, 0, 0], 'one'], SSA: [[0, 0, 2, 0, 0, 0], 'one'],
    S4: [[4, 0, 0, 0, 0, 0], 'one'], S6: [[6, 0, 0, 0, 0, 0], 'one'],
    M4: { M2: 2 }, M6: { M2: 3 }, M8: { M2: 4 }, MK3: { M2: 1, K1: 1 }, '2MK3': { M2: 2, K1: -1 },
    MN4: { M2: 1, N2: 1 }, MS4: { M2: 1, S2: 1 }, '2SM2': { S2: 2, M2: -1 },
  };
  const RATE = (() => { const a = sky(J2000), b = sky(J2000 + 36e5); return ['T', 's', 'h', 'p', 'p1'].map(k => b[k] - a[k]); })();

  /* angle (V + u, degrees), size factor f and speed (degrees an hour) of one wheel at a moment */
  function turn(name, a, n) {
    const w = WHEELS[name];
    if (!Array.isArray(w)) {
      let V = 0, f = 1, speed = 0;
      for (const k in w) { const t = turn(k, a, n); V += w[k] * t.V; f *= t.f ** Math.abs(w[k]); speed += w[k] * t.speed; }
      return { V, f, speed };
    }
    const [c, kind] = w, x = [a.T, a.s, a.h, a.p, a.p1];
    let V = c[5] * 90, speed = 0;
    for (let i = 0; i < 5; i++) { V += c[i] * x[i]; speed += c[i] * RATE[i]; }
    const [f, u] = n[kind];
    return { V: V + u, f, speed };
  }
  const speed = name => turn(name, sky(J2000), node(sky(J2000))).speed;

  /* height of the water above mean sea level, in the units of the amplitudes, from a list of { name, amp, phase } (phase: Greenwich lag, degrees) */
  function height(list, ms, a = sky(ms), n = node(a)) {
    let z = 0;
    for (const c of list) { const t = turn(c.name, a, n); z += t.f * c.amp * Math.cos((t.V - c.phase) * RAD); }
    return z;
  }
  /* The same, quickly, for many moments: f and u are taken for the middle of the year, as tide tables do. */
  function prepare(list, ms) {
    const a0 = sky(ms), y = new Date(ms).getUTCFullYear(), n = node(sky(Date.UTC(y, 6, 2)));
    return list.map(c => { const t = turn(c.name, a0, n); return { name: c.name, amp: c.amp * t.f, speed: t.speed, at: deg(t.V - c.phase), from: ms }; });
  }
  function fast(wheels, ms) {
    let z = 0;
    for (const w of wheels) z += w.amp * Math.cos((w.at + w.speed * (ms - w.from) / 36e5) * RAD);
    return z;
  }
  /* high and low waters between two moments, found where the slope of the sum changes sign */
  function turns(wheels, from, to, step = 6 * 6e4) {
    const out = [], slope = ms => { let d = 0; for (const w of wheels) d -= w.amp * w.speed * Math.sin((w.at + w.speed * (ms - w.from) / 36e5) * RAD); return d; };
    let t0 = from, d0 = slope(t0);
    for (let t = from + step; t <= to; t += step) {
      const d = slope(t);
      if (d0 > 0 !== d > 0 && d0 !== 0) {
        let lo = t - step, hi = t;
        for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (slope(m) > 0 === d0 > 0) lo = m; else hi = m; }
        const at = (lo + hi) / 2; out.push({ at, z: fast(wheels, at), high: d0 > 0 });
      }
      t0 = t; d0 = d;
    }
    return out;
  }

  const Tide = { sky, node, WHEELS, turn, speed, height, prepare, fast, turns };
  if (typeof module !== 'undefined') module.exports = Tide; else self.Tide = Tide;
})();
