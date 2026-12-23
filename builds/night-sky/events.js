/* Moments worth jumping to: full Moons, eclipses seen from one place, planets drawing close,
   meteor nights, seasons, and the turning points of the planets. Nothing here is a stored list of dates
   except the meteor showers' own yearly rhythm. Long searches are generators, so the page can do them in
   slices: each yields the date it has reached, and returns its answer. finish() runs one to the end. */
(function (root) {
  'use strict';
  const A = typeof module !== 'undefined' ? require('./astro.js') : root.Astro;
  const Air = typeof module !== 'undefined' ? require('./air.js') : root.Air;
  const { D2R, R2D, TAU, PI } = A;
  const SYNODIC = 29.530588861;
  const finish = (g) => { let r = g.next(); while (!r.done) r = g.next(); return r.value; };
  const wrap = (x) => A.mod(x + PI, TAU) - PI;

  // smallest value of f between a and b, by golden section
  function minimum(f, a, b, tol) {
    const k = 0.6180339887; let c = b - k * (b - a), d = a + k * (b - a), fc = f(c), fd = f(d);
    while (b - a > tol) { if (fc < fd) { b = d; d = c; fd = fc; c = b - k * (b - a); fc = f(c); } else { a = c; c = d; fc = fd; d = a + k * (b - a); fd = f(d); } }
    const x = (a + b) / 2; return { x, y: f(x) };
  }

  // ---------- the Moon's phases ----------
  // phase: 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter. The first one after jd.
  function nextPhase(jd, phase) {
    const e = (t) => wrap((A.moonAge(A.moment(t)) - phase) * TAU);
    let t = jd + A.mod(phase - A.moonAge(A.moment(jd)), 1) * SYNODIC;
    for (let i = 0; i < 8; i++) { const d = e(t) / TAU * SYNODIC; t -= d; if (Math.abs(d) < 1e-7) break; }
    return t <= jd + 1e-6 ? nextPhase(jd + 5, phase) : t;
  }

  // ---------- eclipses of the Moon ----------
  // Earth's shadow is widened by 1% for the air around the Earth (Danjon's rule)
  function shadow(jd) {
    const m = A.moment(jd), s = A.geo(m, 'sun'), l = A.geo(m, 'moon');
    const pm = Math.asin(A.EARTH_KM / A.AU_KM / l.dist), ps = Math.asin(A.EARTH_KM / A.AU_KM / s.dist);
    const ss = A.angularRadius('sun', s.dist), sm = A.angularRadius('moon', l.dist), p = 1.01 * 0.99834 * pm + ps;
    return { sep: A.angle(l.v, A.scale(s.v, -1)), umbra: p - ss, penumbra: p + ss, moon: sm };
  }
  function lunarEclipseAt(full) { // details of the eclipse at this full Moon, or null
    const lat = A.ecliptic(A.moment(full), A.geo(A.moment(full), 'moon').v).lat;
    if (Math.abs(lat) > 1.7 * D2R) return null;
    const mid = minimum((t) => shadow(t).sep, full - 0.12, full + 0.12, 1e-5).x, s = shadow(mid);
    const mag = (s.umbra + s.moon - s.sep) / (2 * s.moon), pen = (s.penumbra + s.moon - s.sep) / (2 * s.moon);
    if (pen <= 0) return null;
    const cross = (g) => { const f = (t) => { const q = shadow(t); return q.sep - g(q); }; if (f(mid) >= 0) return null; const a = A.root(f, mid - 0.17, mid, f(mid - 0.17), f(mid), 1e-6), b = A.root(f, mid, mid + 0.17, f(mid), f(mid + 0.17), 1e-6); return [a, b]; };
    return { kind: mag >= 1 ? 'total' : mag > 0 ? 'partial' : 'faint', jd: mid, magnitude: mag, penumbral: pen, partial: cross((q) => q.umbra + q.moon), total: cross((q) => q.umbra - q.moon), faint: cross((q) => q.penumbra + q.moon) };
  }
  function* findLunarEclipse(jd, obs, limit) {
    let f = nextPhase(jd - 0.2, 0.5); const stop = limit || A.jdFromMs(Date.UTC(A.YEAR_MAX, 11, 31));
    while (f < stop) {
      const e = lunarEclipseAt(f);
      if (e && e.magnitude > 0.005 && e.partial[1] > jd) {
        let best = null; const n = 24;
        for (let i = 0; i <= n; i++) {
          const t = e.partial[0] + (e.partial[1] - e.partial[0]) * i / n, s = A.altitudeAt(t, obs, 'moon');
          if (s.alt > 0 && t >= jd - 0.02) { const depth = shadow(t).sep; if (!best || depth < best.depth) best = { jd: t, depth, alt: s.alt, az: s.az }; }
        }
        if (best) { // the greatest moment itself, when the Moon is up for it
          const s = A.altitudeAt(e.jd, obs, 'moon'); if (s.alt > 0 && e.jd >= jd) best = { jd: e.jd, alt: s.alt, az: s.az };
          e.best = best; const q = shadow(best.jd); e.seenMagnitude = (q.umbra + q.moon - q.sep) / (2 * q.moon); return e;
        }
      }
      f = nextPhase(f + 20, 0.5); yield f;
    }
    return null;
  }

  // ---------- eclipses of the Sun, from one place ----------
  const K_MOON = 0.2725076 * A.EARTH_KM;             // Moon's radius with its hills smoothed, km
  const K_DEEP = 0.272281 / 0.2725076;               // totality ends at the first valley: a slightly smaller Moon
  function sunMoon(jd, obs) {
    const p = A.place(A.moment(jd), obs), s = A.see(p, 'sun'), l = A.see(p, 'moon');
    const rs = A.angularRadius('sun', s.dist), rm = Math.asin(K_MOON / A.AU_KM / l.dist);
    return { sep: A.angle(s.enu, l.enu), rs, rm, alt: s.alt, az: s.az };
  }
  function covered(sep, rs, rm) { // fraction of the Sun's face hidden
    if (sep >= rs + rm) return 0;
    if (sep <= Math.abs(rs - rm)) return rm >= rs ? 1 : (rm * rm) / (rs * rs);
    const a = Math.acos(A.clamp((sep * sep + rs * rs - rm * rm) / (2 * sep * rs), -1, 1)), b = Math.acos(A.clamp((sep * sep + rm * rm - rs * rs) / (2 * sep * rm), -1, 1));
    return (rs * rs * (a - Math.sin(2 * a) / 2) + rm * rm * (b - Math.sin(2 * b) / 2)) / (PI * rs * rs);
  }
  function solarEclipseAt(newMoon, obs) {
    const m = A.moment(newMoon), lat = A.ecliptic(m, A.geo(m, 'moon').v).lat;
    if (Math.abs(lat) > 1.65 * D2R) return null;
    let a = newMoon - 0.17, b = newMoon + 0.17, best = 9, bt = newMoon;
    for (let i = 0; i <= 12; i++) { const t = a + (b - a) * i / 12, s = sunMoon(t, obs).sep; if (s < best) { best = s; bt = t; } }
    const mid = minimum((t) => sunMoon(t, obs).sep, bt - 0.03, bt + 0.03, 3e-6).x, s = sunMoon(mid, obs);
    if (s.sep >= s.rs + s.rm) return null;
    const cross = (g) => { const f = (t) => { const q = sunMoon(t, obs); return q.sep - g(q); }; const f0 = f(mid); if (f0 >= 0) return null; let w = 0.02; while (f(mid - w) < 0 && w < 0.2) w += 0.02; let u = 0.02; while (f(mid + u) < 0 && u < 0.2) u += 0.02; return [A.root(f, mid - w, mid, f(mid - w), f0, 1e-7), A.root(f, mid, mid + u, f0, f(mid + u), 1e-7)]; };
    const kind = s.sep <= s.rm - s.rs ? 'total' : s.sep <= s.rs - s.rm ? 'ring' : 'partial';
    return { kind, jd: mid, magnitude: kind === 'partial' ? (s.rs + s.rm - s.sep) / (2 * s.rs) : s.rm / s.rs, covered: covered(s.sep, s.rs, s.rm), alt: s.alt, az: s.az, partial: cross((q) => q.rs + q.rm), middle: kind === 'partial' ? null : cross((q) => Math.abs(q.rm * (kind === 'total' ? K_DEEP : 1) - q.rs)) };
  }
  // the next one with the Sun above the horizon; want: 'any' or 'total'
  function* findSolarEclipse(jd, obs, want, limit) {
    let n = nextPhase(jd - 0.4, 0); const stop = limit || A.jdFromMs(Date.UTC(A.YEAR_MAX, 11, 31));
    while (n < stop) {
      const e = solarEclipseAt(n, obs);
      if (e && e.partial[1] > jd && (want !== 'total' || e.kind === 'total')) {
        const up = (t) => A.altitudeAt(t, obs, 'sun').alt > -0.8 * D2R;
        if (want === 'total') { if (e.alt > 0) { e.best = { jd: e.jd, alt: e.alt, az: e.az, covered: 1 }; return e; } }
        else {
          let best = null;
          for (let i = 0; i <= 40; i++) { const t = i === 40 ? e.jd : e.partial[0] + (e.partial[1] - e.partial[0]) * i / 39; if (t < jd - 0.01 || !up(t)) continue; const q = sunMoon(t, obs), c = covered(q.sep, q.rs, q.rm); if (!best || c > best.covered) best = { jd: t, covered: c, alt: q.alt, az: q.az }; }
          if (best && best.covered > 0.01) { e.best = best; return e; }
        }
      }
      n = nextPhase(n + 20, 0); yield n;
    }
    return null;
  }

  // ---------- planets close together ----------
  const EYE = ['mercury', 'venus', 'mars', 'jupiter', 'saturn'];
  function* findClosePair(jd, obs, within) {
    const lim = (within || 2) * D2R, step = 1.5, stop = A.jdFromMs(Date.UTC(A.YEAR_MAX, 11, 1));
    const at = (t) => { const m = A.moment(t), o = {}; for (const b of EYE.concat('sun')) o[b] = A.geo(m, b).v; return o; };
    let p0 = at(jd - step), p1 = at(jd), t = jd, n = 0;
    while (t < stop) {
      const p2 = at(t + step), hits = [];
      for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) {
        const a = EYE[i], b = EYE[j], s0 = A.angle(p0[a], p0[b]), s1 = A.angle(p1[a], p1[b]), s2 = A.angle(p2[a], p2[b]);
        if (s1 <= s0 && s1 < s2 && s1 < lim + 2.2 * D2R) {
          const f = (x) => { const m = A.moment(x); return A.angle(A.geo(m, a).v, A.geo(m, b).v); }, r = minimum(f, t - step, t + step, 1e-3);
          if (r.y > lim || r.x < jd - 0.5) continue;
          const m = A.moment(r.x); if (A.facts(m, a).elong < 11 * D2R || A.facts(m, b).elong < 11 * D2R) continue;
          hits.push({ a, b, jd: r.x, sep: r.y });
        }
      }
      hits.sort((x, y) => x.jd - y.jd);
      for (const h of hits) { // is there a dark enough moment within a day when both are up?
        let best = null;
        for (let k = -72; k <= 72; k++) {
          const x = h.jd + k / 96; if (x < jd) continue;
          const m = A.moment(x), pl = A.place(m, obs), sun = A.see(pl, 'sun'); if (sun.alt > -1 * D2R) continue;
          const u = A.see(pl, h.a), v = A.see(pl, h.b), low = Math.min(u.alt, v.alt); if (low < 3 * D2R) continue;
          const mo = A.see(pl, 'moon'), env = { sunAlt: sun.alt, sunAz: sun.az, moonAlt: mo.alt, moonAz: mo.az, moonLux: Air.moonLux(A.facts(m, 'moon').mag), zenith: 21.2 };
          const clear = Math.min(Air.margin(A.facts(m, h.a).mag, u.alt, u.az, env), Air.margin(A.facts(m, h.b).mag, v.alt, v.az, env)); if (clear < 0.4) continue;
          const sep = A.angle(u.enu, v.enu), score = -sep / lim + Math.min(low, 0.35) * 1.2 + Math.min(clear, 3) * 0.12;
          if (!best || score > best.score) best = { jd: x, score, sep, alt: u.alt, az: u.az };
        }
        if (best) { h.best = best; return h; }
      }
      p0 = p1; p1 = p2; t += step; if (++n % 6 === 0) yield t;
    }
    return null;
  }

  // ---------- meteor showers ----------
  // Peak given as the Sun's ecliptic longitude (J2000), radiant, population index r, meteors an hour under a
  // perfect sky (ZHR), speed in km/s, parent. Figures as in the International Meteor Organization's calendar.
  // Showers drift and change over lifetimes, so they are only offered for 1950 to 2100.
  const SHOWERS = [
    ['Quadrantids', 283.15, 230, 49, 2.1, 80, 41, 'the small body 2003 EH1, probably a dead comet'],
    ['Lyrids', 32.32, 271, 34, 2.1, 18, 49, 'Comet Thatcher'],
    ['Eta Aquariids', 45.5, 338, -1, 2.4, 50, 66, "Halley's Comet"],
    ['Southern Delta Aquariids', 127.6, 340, -16, 2.5, 25, 41, 'probably Comet Machholz'],
    ['Perseids', 140.0, 48, 58, 2.2, 100, 59, 'Comet Swift-Tuttle'],
    ['Orionids', 208, 95, 16, 2.5, 20, 66, "Halley's Comet"],
    ['Leonids', 235.27, 152, 22, 2.5, 10, 71, 'Comet Tempel-Tuttle'],
    ['Geminids', 262.2, 112, 33, 2.6, 150, 35, 'the asteroid Phaethon'],
    ['Ursids', 270.7, 217, 76, 3.0, 10, 33, 'Comet Tuttle']
  ].map((s) => ({ name: s[0], peak: s[1] * D2R, radiant: A.fromRaDec(s[2] * D2R, s[3] * D2R), r: s[4], zhr: s[5], speed: s[6], parent: s[7] }));
  const showersValid = (jd) => { const y = A.yearFromJd(jd); return y >= 1950 && y <= 2100; };
  const sunLonJ2000 = (jd) => { const v = A.scale(A.helio('earth', A.ttFromUt(jd)), -1), e = A.mv(A.Rx(23.4392911 * D2R), v); return A.mod(Math.atan2(e[1], e[0]), TAU); };
  function nextSunLongitude(jd, lon) { // J2000 longitude
    let t = jd + A.mod(lon - sunLonJ2000(jd), TAU) / TAU * 365.2564;
    for (let i = 0; i < 6; i++) t += wrap(lon - sunLonJ2000(t)) / TAU * 365.2564;
    return t < jd ? nextSunLongitude(jd + 20, lon) : t;
  }
  // how the sky stands for a shower at one moment: radiant height, faintest star, meteors an hour
  function showerAt(sh, jd, obs, zenith) {
    const m = A.moment(jd), p = A.place(m, obs), sun = A.see(p, 'sun'), rad = A.altAzOf(p, sh.radiant);
    const mf = A.facts(m, 'moon'), mo = A.see(p, 'moon');
    const env = { sunAlt: sun.alt, sunAz: sun.az, moonAlt: mo.alt, moonAz: mo.az, moonLux: Air.moonLux(mf.mag), zenith: zenith || 21.2 };
    // judge the sky half way up, a quarter turn from the Moon
    const lm = Air.faintest(Air.skyBrightness(55 * D2R, mo.az + PI / 2, env)) - Air.EXT[1] * 0.2;
    // how far from the peak, in days: showers fade over a day or so (the Quadrantids in hours)
    const width = { Quadrantids: 0.25, Geminids: 0.9, Perseids: 1.0, Ursids: 0.5, Lyrids: 0.8, Leonids: 0.8 }[sh.name] || 3;
    const off = wrap(sunLonJ2000(jd) - sh.peak) * R2D / 0.9856, act = Math.exp(-Math.abs(off) / width * 0.9);
    const rate = rad.alt > 0 && sun.alt < -8 * D2R ? sh.zhr * act * Math.sin(rad.alt) * Math.pow(sh.r, Math.min(0, lm - 6.5)) : 0;
    return { rate, noMoon: rad.alt > 0 ? sh.zhr * act * Math.sin(rad.alt) * Math.pow(sh.r, Math.min(0, Air.faintest(Air.cdOfMag(env.zenith) * 1.1) - 6.5)) : 0, radiantAlt: rad.alt, radiantAz: rad.az, moonAlt: mo.alt, moonLit: mf.lit, sunAlt: sun.alt, faintest: lm };
  }
  // the best hour of the best night around one peak
  function showerNight(sh, peak, obs, zenith, from) {
    let best = null;
    for (let k = -36; k <= 36; k++) { const t = peak + k / 24; if (from && t < from) continue; const s = showerAt(sh, t, obs, zenith); if (s.rate > 0 && (!best || s.rate > best.rate)) best = Object.assign({ jd: t, shower: sh, peak }, s); }
    return best;
  }
  // every shower in the next year; the one with the most meteors an hour from here wins
  function* findMeteorNight(jd, obs, zenith) {
    if (!showersValid(jd)) return null;
    const all = [];
    for (const sh of SHOWERS) { const n = showerNight(sh, nextSunLongitude(jd - 1.2, sh.peak), obs, zenith, jd); if (n) all.push(n); yield n ? n.jd : jd; }
    all.sort((a, b) => b.rate - a.rate);
    return all.length ? { best: all[0], all: all.slice().sort((a, b) => a.jd - b.jd) } : null;
  }

  // ---------- the year ----------
  // q: 0 March equinox, 1 June solstice, 2 September equinox, 3 December solstice
  function nextSeason(jd, q) {
    const f = (t) => { const m = A.moment(t); return wrap(A.eclipticLon(m, A.geo(m, 'sun').v) - q * PI / 2); };
    let t = jd - f(jd) / TAU * 365.2422; if (t < jd - 0.001) t += 365.2422;
    for (let i = 0; i < 7; i++) t -= f(t) / TAU * 365.2422;
    return t <= jd ? nextSeason(jd + 30, q) : t;
  }

  // ---------- the wanderings of a planet ----------
  const lonOf = (name, t) => { const m = A.moment(t); return A.eclipticLon(m, A.geo(m, name).v); };
  // moments when the planet stops and turns against the stars: [{jd, back: true when it starts going backwards}]
  function* findStations(name, jd0, jd1) {
    const speed = (t) => wrap(lonOf(name, t + 0.25) - lonOf(name, t - 0.25)), step = name === 'mercury' ? 4 : 8, out = [];
    let a = jd0, fa = speed(a);
    while (a < jd1) { const b = Math.min(jd1, a + step), fb = speed(b); if ((fa < 0) !== (fb < 0)) out.push({ jd: A.root(speed, a, b, fa, fb, 1e-3), back: fb < 0 }); a = b; fa = fb; yield a; }
    return out;
  }
  // outer planets: opposite the Sun, closest and up all night
  function* findOpposition(name, jd) {
    const f = (t) => { const m = A.moment(t); return wrap(A.eclipticLon(m, A.geo(m, name).v) - A.eclipticLon(m, A.geo(m, 'sun').v) - PI); };
    let a = jd, fa = f(a);
    for (let i = 0; i < 120; i++) { const b = a + 10, fb = f(b); if (fa > 0 && fb <= 0 && fa - fb < 1.5) return A.root(f, a, b, fa, fb, 1e-4); a = b; fa = fb; yield a; }
    return null;
  }
  // Mercury and Venus: farthest from the Sun in the sky. evening: true when it follows the Sun down
  function* findElongation(name, jd) {
    const e = (t) => -A.facts(A.moment(t), name).elong; let a = jd, e0 = e(jd - 3), e1 = e(jd);
    for (let i = 0; i < 400; i++) {
      const e2 = e(a + 3);
      if (e1 <= e0 && e1 < e2 && -e1 > 15 * D2R) { const r = minimum(e, a - 3, a + 3, 1e-3), m = A.moment(r.x); if (r.x >= jd) return { jd: r.x, elong: -r.y, evening: wrap(A.eclipticLon(m, A.geo(m, name).v) - A.eclipticLon(m, A.geo(m, 'sun').v)) > 0 }; }
      e0 = e1; e1 = e2; a += 3; if (i % 8 === 0) yield a;
    }
    return null;
  }

  const api = { finish, minimum, nextPhase, shadow, lunarEclipseAt, findLunarEclipse, sunMoon, covered, solarEclipseAt, findSolarEclipse, findClosePair, SHOWERS, showersValid, showerAt, showerNight, findMeteorNight, nextSunLongitude, sunLonJ2000, nextSeason, findStations, findOpposition, findElongation, EYE };
  root.Events = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
