/* Where things are in the sky.
   Everything here works in one fixed frame, the equator and equinox of J2000 (x towards the spring
   equinox, z towards the north celestial pole), and turns into "east, north, up" for a place on Earth
   only at the end. Angles are radians unless a name says otherwise. Distances are in astronomical units.
   Good for the years 1600 to 2400. */
(function (host) {
  'use strict';
  const SERIES = typeof module !== 'undefined' ? require('./series.js') : host.SKY_SERIES;

  const PI = Math.PI, TAU = 2 * PI, D2R = PI / 180, R2D = 180 / PI, AS2R = D2R / 3600;
  const J2000 = 2451545.0;
  const AU_KM = 149597870.7;
  const EARTH_KM = 6378.137;
  const LIGHT_DAYS_PER_AU = 0.0057755183;        // days for light to cross 1 AU
  const YEAR_MIN = 1600, YEAR_MAX = 2400;

  const sin = Math.sin, cos = Math.cos, atan2 = Math.atan2, sqrt = Math.sqrt, abs = Math.abs;
  const mod = (a, n) => ((a % n) + n) % n;
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

  // ---------- small vector and matrix kit (matrices are 9 numbers, row by row) ----------
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const len = (a) => sqrt(dot(a, a));
  const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const angle = (a, b) => atan2(len(cross(a, b)), dot(a, b));
  const mv = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
  const mtv = (m, v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
  function mm(a, b) {
    const r = new Array(9);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
    return r;
  }
  const Rx = (a) => { const c = cos(a), s = sin(a); return [1, 0, 0, 0, c, s, 0, -s, c]; };
  const Rz = (a) => { const c = cos(a), s = sin(a); return [c, s, 0, -s, c, 0, 0, 0, 1]; };
  const Ry = (a) => { const c = cos(a), s = sin(a); return [c, 0, -s, 0, 1, 0, s, 0, c]; };
  const fromRaDec = (ra, dec) => [cos(dec) * cos(ra), cos(dec) * sin(ra), sin(dec)];
  const toRaDec = (v) => { const u = unit(v); return { ra: mod(atan2(u[1], u[0]), TAU), dec: Math.asin(clamp(u[2], -1, 1)) }; };

  // ---------- time ----------
  const jdFromMs = (ms) => ms / 86400000 + 2440587.5;
  const msFromJd = (jd) => (jd - 2440587.5) * 86400000;
  const yearFromJd = (jd) => 2000 + (jd - 2451544.5) / 365.25;

  // Delta-T, the seconds between the steady clock of physics and the turning Earth.
  // Measured values for 1973-2026, Espenak and Meeus polynomials before that, and after
  // 2026 a gentle parabola with the long-run slowing of 32.5 seconds per century squared.
  // Beyond a few decades ahead nobody can know this figure; by 2400 it may be wrong by minutes.
  const DT = [[1973, 43.37], [1975, 45.48], [1980, 50.54], [1985, 54.34], [1990, 56.86], [1995, 60.79], [2000, 63.83], [2005, 64.69], [2010, 66.07], [2015, 67.64], [2017, 68.59], [2019, 69.22], [2021, 69.36], [2023, 69.20], [2025, 69.14], [2027, 69.1]];
  function deltaT(y) {
    let t, u;
    if (y > 2027) { t = y - 2027; return 69.1 + 0.12 * Math.min(t, 40) + 0.35 * Math.max(0, t - 40) + 0.00325 * t * t; }
    if (y >= 1973) {
      let i = 0; while (i < DT.length - 2 && DT[i + 1][0] <= y) i++;
      const a = DT[i], b = DT[i + 1];
      return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]);
    }
    if (y >= 1961) { t = y - 1975; return 45.45 + 1.067 * t - t * t / 260 - t * t * t / 718; }
    if (y >= 1941) { t = y - 1950; return 29.07 + 0.407 * t - t * t / 233 + t * t * t / 2547; }
    if (y >= 1920) { t = y - 1920; return 21.20 + 0.84493 * t - 0.076100 * t * t + 0.0020936 * t * t * t; }
    if (y >= 1900) { t = y - 1900; return -2.79 + 1.494119 * t - 0.0598939 * t * t + 0.0061966 * t ** 3 - 0.000197 * t ** 4; }
    if (y >= 1860) { t = y - 1860; return 7.62 + 0.5737 * t - 0.251754 * t * t + 0.01680668 * t ** 3 - 0.0004473624 * t ** 4 + t ** 5 / 233174; }
    if (y >= 1800) { t = y - 1800; return 13.72 - 0.332447 * t + 0.0068612 * t * t + 0.0041116 * t ** 3 - 0.00037436 * t ** 4 + 0.0000121272 * t ** 5 - 0.0000001699 * t ** 6 + 0.000000000875 * t ** 7; }
    if (y >= 1700) { t = y - 1700; return 8.83 + 0.1603 * t - 0.0059285 * t * t + 0.00013336 * t ** 3 - t ** 4 / 1174000; }
    if (y >= 1600) { t = y - 1600; return 120 - 0.9808 * t - 0.01532 * t * t + t * t * t / 7129; }
    u = (y - 1820) / 100; return -20 + 32 * u * u;
  }
  const ttFromUt = (jdUt) => jdUt + deltaT(yearFromJd(jdUt)) / 86400;

  // ---------- the turning and wobbling Earth ----------
  // Precession, IAU 2006 angles (Capitaine and others 2003). J2000 to the mean equator of date.
  function precession(T) {
    const z1 = (2.650545 + T * (2306.083227 + T * (0.2988499 + T * (0.01801828 - T * 5.971e-6)))) * AS2R;
    const z2 = (-2.650545 + T * (2306.077181 + T * (1.0927348 + T * (0.01826837 - T * 28.596e-6)))) * AS2R;
    const th = T * (2004.191903 + T * (-0.4294934 + T * (-0.04182264 - T * 7.089e-6))) * AS2R;
    return mm(Rz(-z2), mm(Ry(th), Rz(-z1)));
  }
  const obliquity = (T) => (84381.406 + T * (-46.836769 + T * (-0.0001831 + T * 0.0020034))) * AS2R;

  // Nutation, the largest terms of the IAU 1980 theory (good to a few hundredths of an arcsecond).
  // Columns: multiples of D, M, M', F, node; then sine terms (longitude), cosine terms (tilt), 0.0001"
  const NUT = [
    [0, 0, 0, 0, 1, -171996, -174.2, 92025, 8.9], [-2, 0, 0, 2, 2, -13187, -1.6, 5736, -3.1], [0, 0, 0, 2, 2, -2274, -0.2, 977, -0.5],
    [0, 0, 0, 0, 2, 2062, 0.2, -895, 0.5], [0, 1, 0, 0, 0, 1426, -3.4, 54, -0.1], [0, 0, 1, 0, 0, 712, 0.1, -7, 0],
    [-2, 1, 0, 2, 2, -517, 1.2, 224, -0.6], [0, 0, 0, 2, 1, -386, -0.4, 200, 0], [0, 0, 1, 2, 2, -301, 0, 129, -0.1],
    [-2, -1, 0, 2, 2, 217, -0.5, -95, 0.3], [-2, 0, 1, 0, 0, -158, 0, 0, 0], [-2, 0, 0, 2, 1, 129, 0.1, -70, 0],
    [0, 0, -1, 2, 2, 123, 0, -53, 0], [2, 0, 0, 0, 0, 63, 0, 0, 0], [0, 0, 1, 0, 1, 63, 0.1, -33, 0], [2, 0, -1, 2, 2, -59, 0, 26, 0],
    [0, 0, -1, 0, 1, -58, -0.1, 32, 0], [0, 0, 1, 2, 1, -51, 0, 27, 0], [-2, 0, 2, 0, 0, 48, 0, 0, 0], [0, 0, -2, 2, 1, 46, 0, -24, 0],
    [2, 0, 0, 2, 2, -38, 0, 16, 0], [0, 0, 2, 2, 2, -31, 0, 13, 0], [0, 0, 2, 0, 0, 29, 0, 0, 0], [-2, 0, 1, 2, 2, 29, 0, -12, 0]];
  function moonArgs(T) {
    return {
      D: (297.85036 + T * (445267.111480 + T * (-0.0019142 + T / 189474))) * D2R,
      M: (357.52772 + T * (35999.050340 + T * (-0.0001603 - T / 300000))) * D2R,
      Mp: (134.96298 + T * (477198.867398 + T * (0.0086972 + T / 56250))) * D2R,
      F: (93.27191 + T * (483202.017538 + T * (-0.0036825 + T / 327270))) * D2R,
      Om: (125.04452 + T * (-1934.136261 + T * (0.0020708 + T / 450000))) * D2R
    };
  }
  function nutation(T) {
    const a = moonArgs(T); let p = 0, e = 0;
    for (const n of NUT) {
      const g = n[0] * a.D + n[1] * a.M + n[2] * a.Mp + n[3] * a.F + n[4] * a.Om;
      p += (n[5] + n[6] * T) * sin(g); e += (n[7] + n[8] * T) * cos(g);
    }
    return { dpsi: p * 1e-4 * AS2R, deps: e * 1e-4 * AS2R };
  }

  // Greenwich mean sidereal time in radians, from universal time
  function gmst(jdUt) {
    const d = jdUt - J2000, T = d / 36525;
    return mod((280.46061837 + 360.98564736629 * d + 0.000387933 * T * T - T * T * T / 38710000) * D2R, TAU);
  }

  // ---------- where the planets are ----------
  function cosSeries(S, t) {
    let r = 0, p = 1;
    for (let k = 0; k < S.length; k++) {
      const s = S[k]; let u = 0;
      for (let i = 0; i < s.length; i += 3) u += s[i] * cos(s[i + 1] + s[i + 2] * t);
      r += u * p; p *= t;
    }
    return r;
  }
  function sinSeries(S, T) {
    let r = 0, p = 1;
    for (let k = 0; k < S.length; k++) {
      const s = S[k]; let u = 0;
      for (let i = 0; i < s.length; i += 4) u += s[i] * sin(s[i + 1] + T * (s[i + 2] + T * s[i + 3]));
      r += u * p; p *= T;
    }
    return r;
  }
  // from the J2000 ecliptic of the planetary theories to the J2000 equator
  const ECL2EQU = [1, 0.000000440360, -0.000000190919, -0.000000479966, 0.917482137087, -0.397776982902, 0, 0.397776982902, 0.917482137087];

  // Sun-centred position, J2000 equator
  function helio(name, jdTt) {
    const s = SERIES[name], t = (jdTt - J2000) / 365250;
    const l = cosSeries(s.L, t), b = cosSeries(s.B, t), r = cosSeries(s.R, t);
    return mv(ECL2EQU, [r * cos(b) * cos(l), r * cos(b) * sin(l), r * sin(b)]);
  }
  // Earth-centred Moon, J2000 equator
  function moonGeo(jdTt) {
    const T = (jdTt - J2000) / 36525, m = SERIES.moon, w = m.W1;
    const l = w[0] + T * (w[1] + T * (w[2] + T * (w[3] + T * w[4]))) + sinSeries(m.L, T) * AS2R;
    const b = sinSeries(m.B, T) * AS2R, r = sinSeries(m.R, T) / AU_KM;
    const x = r * cos(b) * cos(l), y = r * cos(b) * sin(l), z = r * sin(b);
    const P = T * (0.10180391e-4 + T * (0.47020439e-6 + T * (-0.5417367e-9 - T * 0.2507948e-11)));
    const Q = T * (-0.113469002e-3 + T * (0.12372674e-6 + T * (0.1265417e-8 - T * 0.1371808e-11)));
    const q = sqrt(1 - P * P - Q * Q);
    return mv(ECL2EQU, [
      (1 - 2 * P * P) * x + 2 * P * Q * y + 2 * P * q * z,
      2 * P * Q * x + (1 - 2 * Q * Q) * y - 2 * Q * q * z,
      -2 * P * q * x + 2 * Q * q * y + (1 - 2 * P * P - 2 * Q * Q) * z]);
  }

  // ---------- one moment ----------
  // Everything about the Earth at an instant that every other calculation shares.
  function moment(jdUt) {
    const jdTt = ttFromUt(jdUt), T = (jdTt - J2000) / 36525;
    const P = precession(T), eps0 = obliquity(T), n = nutation(T), eps = eps0 + n.deps;
    const N = mm(Rx(-eps), mm(Rz(-n.dpsi), Rx(eps0)));
    const E = helio('earth', jdTt), h = 0.02;
    const E1 = helio('earth', jdTt + h), E0 = helio('earth', jdTt - h);
    // Earth's velocity as a fraction of light speed: bends every direction by up to 20 arcseconds
    const beta = scale(sub(E1, E0), LIGHT_DAYS_PER_AU / (2 * h));
    return { jdUt, jdTt, T, PN: mm(N, P), P, eps, eps0, dpsi: n.dpsi, gast: gmst(jdUt) + n.dpsi * cos(eps), earth: E, beta, cache: {} };
  }

  const PLANETS = ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
  const BODIES = ['sun', 'moon'].concat(PLANETS);

  // Apparent Earth-centred vector (J2000 equator, AU), with light time and aberration
  function geo(m, name) {
    if (m.cache[name]) return m.cache[name];
    let v, helioPos = null;
    if (name === 'moon') {
      v = moonGeo(m.jdTt - 1.3 / 86400);
    } else if (name === 'sun') {
      v = scale(m.earth, -1);
      v = scale(unit(add(unit(v), m.beta)), len(v));
    } else {
      let tau = 0;
      for (let i = 0; i < 3; i++) {
        helioPos = helio(name, m.jdTt - tau);
        v = sub(helioPos, m.earth);
        tau = len(v) * LIGHT_DAYS_PER_AU;
      }
      v = scale(unit(add(unit(v), m.beta)), len(v));
    }
    const o = { v, dist: len(v), helio: helioPos };
    m.cache[name] = o;
    return o;
  }

  // ---------- one place ----------
  // observer: lat and lon in degrees, east and north positive
  function place(m, obs) {
    const lat = clamp(obs.lat, -89.9999, 89.9999) * D2R, st = m.gast + obs.lon * D2R;
    const sl = sin(lat), cl = cos(lat), ss = sin(st), cs = cos(st);
    const H = [-ss, cs, 0, -sl * cs, -sl * ss, cl, cl * cs, cl * ss, sl];
    const toSky = mm(H, m.PN);                     // J2000 -> east, north, up
    const u = Math.atan(0.99664719 * Math.tan(lat)), hh = (obs.height || 0) / 6378137;
    const rs = 0.99664719 * sin(u) + hh * sl, rc = cos(u) + hh * cl;
    const here = scale([rc * cs, rc * ss, rs], EARTH_KM / AU_KM);   // the viewer, equator of date
    return { m, obs, toSky, st: mod(st, TAU), lat, here: mtv(m.PN, here) };
  }

  // what a viewer sees: direction in J2000 and in east-north-up, distance, altitude, azimuth (no refraction)
  function see(p, name) {
    const g = geo(p.m, name), v = sub(g.v, p.here), e = mv(p.toSky, v), d = len(e);
    return { name, v, enu: [e[0] / d, e[1] / d, e[2] / d], dist: d, alt: Math.asin(clamp(e[2] / d, -1, 1)), az: mod(atan2(e[0], e[1]), TAU) };
  }
  function altAzOf(p, v) {
    const e = unit(mv(p.toSky, v));
    return { enu: e, alt: Math.asin(clamp(e[2], -1, 1)), az: mod(atan2(e[0], e[1]), TAU) };
  }
  // a star: catalogue direction plus aberration
  const starApparent = (m, v) => unit(add(v, m.beta));

  // ---------- the bending of light by air ----------
  // Saemundsson's formula: true altitude in, lift out. Faded out below the horizon so it stays smooth.
  function refraction(alt) {
    const h = alt * R2D;
    if (h > 89.9) return 0;
    const x = Math.max(h, -1.2);
    let r = 1.02 / Math.tan((x + 10.3 / (x + 5.11)) * D2R) / 60;
    if (h < -1.2) r *= Math.exp((h + 1.2) / 1.6);
    return Math.max(0, r) * D2R;
  }
  const lift = (alt) => alt + refraction(alt);

  // ---------- size, brightness, phase ----------
  const RADIUS_KM = { sun: 695990, moon: 1737.4, mercury: 2440.5, venus: 6051.8, mars: 3396.2, jupiter: 71492, saturn: 60268, uranus: 25559, neptune: 24764 };
  const POLE = { // north poles, J2000
    mars: fromRaDec(317.681 * D2R, 52.887 * D2R), jupiter: fromRaDec(268.057 * D2R, 64.495 * D2R),
    saturn: fromRaDec(40.589 * D2R, 83.537 * D2R), uranus: fromRaDec(257.311 * D2R, -15.175 * D2R), neptune: fromRaDec(299.36 * D2R, 43.46 * D2R)
  };
  const angularRadius = (name, dist) => Math.asin(Math.min(1, RADIUS_KM[name] / AU_KM / dist));

  // Mallama and Hilton (2018), the formulas used by the Astronomical Almanac
  function planetMagnitude(name, r, d, aDeg, tilt, year) {
    const a = aDeg, base = 5 * Math.log10(r * d);
    switch (name) {
      case 'mercury': return -0.613 + base + a * (6.3280e-2 + a * (-1.6336e-3 + a * (3.3644e-5 + a * (-3.4265e-7 + a * (1.6893e-9 - a * 3.0334e-12)))));
      case 'venus': return a < 163.7 ? -4.384 + base + a * (-1.044e-3 + a * (3.687e-4 + a * (-2.814e-6 + a * 8.938e-9))) : 236.05828 + base - 2.81914 * a + 8.39034e-3 * a * a;
      case 'mars': return a <= 50 ? -1.601 + base + a * (0.02267 - a * 0.0001302) : -0.367 + base + a * (-0.02573 + a * 0.0003445);
      case 'jupiter': return -9.395 + base + a * (-3.7e-4 + a * 6.16e-4);
      case 'saturn': { const s = sin(abs(tilt)); return -8.914 + base - 1.825 * s + 0.026 * a - 0.378 * s * Math.exp(-2.25 * a); }
      case 'uranus': return -7.110 - 8.4e-4 * abs(tilt) * R2D + base + a * (6.587e-3 + a * 1.045e-4);
      case 'neptune': return (year > 2000 ? -7.00 : year < 1980 ? -6.89 : -6.89 - 0.0054 * (year - 1980)) + base + a * (7.944e-3 + a * 9.617e-5);
    }
    return 0;
  }
  // The full account of a body at a moment, seen from Earth's centre
  function facts(m, name) {
    const key = name + '*'; if (m.cache[key]) return m.cache[key];
    const g = geo(m, name), sun = geo(m, 'sun'), year = yearFromJd(m.jdUt), o = { name, dist: g.dist };
    o.angDiam = 2 * angularRadius(name, g.dist);
    if (name === 'sun') { o.mag = -26.74 + 5 * Math.log10(g.dist); o.elong = 0; o.lit = 1; m.cache[key] = o; return o; }
    o.elong = angle(g.v, sun.v);
    const fromSun = name === 'moon' ? sub(g.v, sun.v) : g.helio;   // Sun -> body
    o.sunDist = len(fromSun);
    o.phase = angle(scale(g.v, -1), scale(fromSun, -1));            // Sun-body-Earth angle
    o.lit = (1 + cos(o.phase)) / 2;
    if (name === 'moon') {
      const a = o.phase * R2D;
      o.mag = -12.73 + 0.026 * a + 4e-9 * a ** 4 + 5 * Math.log10(g.dist * AU_KM / 384400) + 5 * Math.log10(o.sunDist);
      o.waxing = eclipticLon(m, g.v) - eclipticLon(m, sun.v);
      o.waxing = mod(o.waxing, TAU) < PI;
      o.age = moonAge(m);
    } else {
      if (POLE[name]) o.tilt = Math.asin(clamp(-dot(POLE[name], unit(g.v)), -1, 1));
      o.mag = planetMagnitude(name, o.sunDist, g.dist, o.phase * R2D, o.tilt || 0, year);
    }
    m.cache[key] = o;
    return o;
  }

  // ecliptic longitude of date (apparent) for a J2000 vector
  function eclipticLon(m, v) { const e = mv(Rx(m.eps), mv(m.PN, v)); return mod(atan2(e[1], e[0]), TAU); }
  function ecliptic(m, v) { const e = unit(mv(Rx(m.eps), mv(m.PN, v))); return { lon: mod(atan2(e[1], e[0]), TAU), lat: Math.asin(clamp(e[2], -1, 1)) }; }
  function equatorial(m, v) { return toRaDec(mv(m.PN, v)); }
  // how far the Moon has gone round from new, 0..1
  function moonAge(m) { return mod(eclipticLon(m, geo(m, 'moon').v) - eclipticLon(m, geo(m, 'sun').v), TAU) / TAU; }

  // Moon-fixed axes (x to the middle of the near side, z north) as a matrix from J2000. Includes the slow
  // nodding and swaying that lets us peep round the edges.
  function moonAxes(m) {
    const T = m.T, a = moonArgs(T), I = 1.54242 * D2R;
    const ecl = mm(Rx(m.eps0), m.P);
    return mm(Rz(a.F + PI), mm(Rx(-I), mm(Rz(a.Om), ecl)));
  }

  // Jupiter's four big moons. Low-accuracy method, Meeus chapter 44. East-west (x, west positive) and
  // north-south (y) in units of Jupiter's radius; z > 0 is on the near side.
  function jupiterMoons(m) {
    const d = m.jdTt - J2000, g = geo(m, 'jupiter'), D = g.dist;
    const V = (172.74 + 0.00111588 * d) * D2R, M = (357.529 + 0.9856003 * d) * D2R;
    const N = (20.020 + 0.0830853 * d + 0.329 * sin(V)) * D2R, J = 66.115 + 0.9025179 * d - 0.329 * sin(V);
    const A = 1.915 * sin(M) + 0.020 * sin(2 * M), B = 5.555 * sin(N) + 0.168 * sin(2 * N);
    const K = (J + A - B) * D2R;
    const R = 1.00014 - 0.01671 * cos(M) - 0.00014 * cos(2 * M), r = 5.20872 - 0.25208 * cos(N) - 0.00611 * cos(2 * N);
    const del = sqrt(r * r + R * R - 2 * r * R * cos(K)), psi = Math.asin(R / del * sin(K)) * R2D;
    const lam = (34.35 + 0.083091 * d + 0.329 * sin(V) + B) * D2R;
    const DS = 3.12 * sin(lam + 42.8 * D2R);
    const DE = DS - 2.22 * sin(psi * D2R) * cos(lam + 22 * D2R) - 1.30 * (r - del) / del * sin(lam - 100.5 * D2R);
    const q = d - del / 173;
    let u1 = 163.8069 + 203.4058646 * q + psi - B, u2 = 358.4140 + 101.2916335 * q + psi - B, u3 = 5.7176 + 50.2345180 * q + psi - B, u4 = 224.8092 + 21.4879800 * q + psi - B;
    const G = (331.18 + 50.310482 * q) * D2R, H = (87.45 + 21.569231 * q) * D2R;
    const c1 = 0.473 * sin(2 * (u1 - u2) * D2R), c2 = 1.065 * sin(2 * (u2 - u3) * D2R), c3 = 0.165 * sin(G), c4 = 0.843 * sin(H);
    const r1 = 5.9057 - 0.0244 * cos(2 * (u1 - u2) * D2R), r2 = 9.3966 - 0.0882 * cos(2 * (u2 - u3) * D2R), r3 = 14.9883 - 0.0216 * cos(G), r4 = 26.3627 - 0.1939 * cos(H);
    u1 += c1; u2 += c2; u3 += c3; u4 += c4;
    const sD = sin(DE * D2R);
    return [['Io', u1, r1, 5.0], ['Europa', u2, r2, 5.3], ['Ganymede', u3, r3, 4.6], ['Callisto', u4, r4, 5.7]].map(([name, u, rr, mag]) => {
      u *= D2R; return { name, x: rr * sin(u), y: -rr * cos(u) * sD, z: rr * cos(u), mag: mag + 5 * Math.log10(D * r / (4.2 * 5.2)) };
    });
  }

  // ---------- rising, setting, twilight ----------
  // Altitude at which each thing counts as risen: refraction of 34 arcminutes, plus half the disc
  function horizonFor(name, dist) {
    if (name === 'sun') return -0.8333 * D2R;
    if (name === 'moon') return -(34 / 60) * D2R - angularRadius('moon', dist || 0.00257);
    return -(34 / 60) * D2R;
  }
  // body is a name, or a J2000 unit vector for a star
  function altitudeAt(jdUt, obs, body) {
    const m = moment(jdUt), p = place(m, obs);
    if (typeof body === 'string') return see(p, body);
    return altAzOf(p, starApparent(m, body));
  }
  function root(f, a, b, fa, fb, tol) {
    for (let i = 0; i < 60 && b - a > tol; i++) {
      let c = i % 3 === 2 ? (a + b) / 2 : a - fa * (b - a) / (fb - fa);
      if (!(c > a && c < b)) c = (a + b) / 2;
      const fc = f(c);
      if (fc === 0) return c;
      if ((fa < 0) === (fc < 0)) { a = c; fa = fc; } else { b = c; fb = fc; }
    }
    return (a + b) / 2;
  }
  // every crossing of altitude h0 between two moments: [{jd, up}]
  function crossings(obs, body, jd0, jd1, h0, stepMin) {
    const f = (jd) => { const s = altitudeAt(jd, obs, body); return s.alt - (h0 === undefined ? horizonFor(typeof body === 'string' ? body : 'star', s.dist) : h0); };
    const step = (stepMin || 12) / 1440, out = [];
    let a = jd0, fa = f(a), pa = null, fpa = 0;
    while (a < jd1 - 1e-9) {
      const b = Math.min(jd1, a + step), fb = f(b);
      if ((fa < 0) !== (fb < 0)) out.push({ jd: root(f, a, b, fa, fb, 2e-6), up: fb >= 0 });
      else if (pa !== null && fa * fb > 0 && fpa * fa > 0 && abs(fa) < 0.02 && (abs(fa) <= abs(fpa) && abs(fa) <= abs(fb))) {
        // a grazing dip between samples: look for the turning point
        let lo = pa, hi = b; const sgn = fa < 0 ? 1 : -1;
        for (let i = 0; i < 30; i++) { const x1 = lo + (hi - lo) / 3, x2 = hi - (hi - lo) / 3; if (sgn * f(x1) > sgn * f(x2)) hi = x2; else lo = x1; }
        const c = (lo + hi) / 2, fc = f(c);
        if ((fc < 0) !== (fa < 0)) {
          const r1 = root(f, pa, c, fpa, fc, 2e-6), r2 = root(f, c, b, fc, fb, 2e-6);
          out.push({ jd: r1, up: fc >= 0 }, { jd: r2, up: fb >= 0 });
        }
      }
      pa = a; fpa = fa; a = b; fa = fb;
    }
    return out.sort((x, y) => x.jd - y.jd);
  }
  // highest point between two moments
  function highest(obs, body, jd0, jd1) {
    const n = Math.max(8, Math.ceil((jd1 - jd0) * 48)); let best = -9, bj = jd0;
    for (let i = 0; i <= n; i++) { const jd = jd0 + (jd1 - jd0) * i / n, a = altitudeAt(jd, obs, body).alt; if (a > best) { best = a; bj = jd; } }
    let lo = Math.max(jd0, bj - (jd1 - jd0) / n), hi = Math.min(jd1, bj + (jd1 - jd0) / n);
    for (let i = 0; i < 26; i++) { const a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3; if (altitudeAt(a, obs, body).alt > altitudeAt(b, obs, body).alt) hi = b; else lo = a; }
    const jd = (lo + hi) / 2, s = altitudeAt(jd, obs, body); return { jd, alt: s.alt, az: s.az };
  }

  // Colour index to temperature (Ballesteros 2012), kelvin
  const starTemperature = (bv) => 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62));

  const api = {
    PI, TAU, D2R, R2D, AS2R, J2000, AU_KM, EARTH_KM, YEAR_MIN, YEAR_MAX, LIGHT_DAYS_PER_AU, PLANETS, BODIES, RADIUS_KM, POLE,
    mod, clamp, dot, cross, sub, add, scale, len, unit, angle, mv, mtv, mm, Rx, Ry, Rz, fromRaDec, toRaDec,
    jdFromMs, msFromJd, yearFromJd, deltaT, ttFromUt, precession, obliquity, nutation, gmst, helio, moonGeo, moment, geo, place, see, altAzOf, starApparent,
    refraction, lift, angularRadius, planetMagnitude, facts, eclipticLon, ecliptic, equatorial, moonAge, moonAxes, jupiterMoons,
    horizonFor, altitudeAt, crossings, highest, root, starTemperature
  };
  host.Astro = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
