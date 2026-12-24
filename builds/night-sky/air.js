/* The air: why the sky is blue, why dusk is not, and how many stars are left over.
   Sunlight (or moonlight) is followed through a round atmosphere of air molecules, haze and ozone.
   Light scattered once is added up along each line of sight; light scattered many times uses the
   method of S. Hillaire (2020). The result is a table of sky brightness by direction and height of
   the Sun, in candela per square metre. The drawing code and the words on the page read the same table.
   During twilight the overall level is matched to the measured zenith brightness used by
   J. Thorstensen's skycalc, because light scattered three and more times is only approximated here. */
(function (root) {
  'use strict';
  const PI = Math.PI, D2R = PI / 180, exp = Math.exp, sqrt = Math.sqrt, max = Math.max, min = Math.min, abs = Math.abs;
  const RG = 6360, RT = 6460, H0 = 0.15;             // km: ground, top of the air, and the hill you stand on
  const NQ = 7, WAVE = [0.43, 0.47, 0.51, 0.55, 0.59, 0.63, 0.67];   // followed at seven wavelengths (micrometres)
  const BR = WAVE.map((w) => 1.24062e-3 / (w * w * w * w));          // scattering by air molecules per km
  const HR = 8, HM = 1.2, BM = 3.4e-3, BMX = 3.8e-3; // haze: scattering and loss per km on a clear evening
  const BO = [0.0454e-3, 0.2646e-3, 0.8609e-3, 1.881e-3, 2.526e-3, 1.728e-3, 0.7916e-3]; // ozone takes out the orange: the blue of the blue hour
  const G = 0.78;
  // sunlight above the air at each wavelength, turned into screen red, green and blue (lux)
  // from the solar spectrum and the CIE 1931 eye response
  const MIX = [[7736, -8325, -35672, 819, 91003, 74558, 14409], [-7695, 4126, 47352, 66562, 23825, -3534, -984], [65370, 67732, 7254, -7386, -4806, -1070, -169]];
  const SUN = [144528, 129652, 126925], SUNLUX = 132618;
  const mix = (w, k) => { const m = MIX[k]; let v = 0; for (let q = 0; q < NQ; q++) v += m[q] * w[q]; return v / SUNLUX; };
  const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

  const dR = (h) => exp(-h / HR), dM = (h) => exp(-h / HM), dO = (h) => max(0, 1 - abs(h - 25) / 15);

  // ---- how much light survives from height h towards direction mu (cosine from straight up) ----
  const TW = 128, TH = 40, TR = new Float32Array(TW * TH * NQ);
  const HMAX = sqrt(RT * RT - RG * RG);
  function toTop(r, mu) { return max(0, -r * mu + sqrt(max(0, r * r * (mu * mu - 1) + RT * RT))); }
  function hitsGround(r, mu) { return mu < 0 && r * r * (mu * mu - 1) + RG * RG >= 0; }
  function buildTransmittance() {
    for (let j = 0; j < TH; j++) {
      const rho = HMAX * (j / (TH - 1)), r = sqrt(rho * rho + RG * RG), dMin = RT - r, dMax = rho + HMAX;
      for (let i = 0; i < TW; i++) {
        const x = i / (TW - 1), d = dMin + x * x * (dMax - dMin);
        const mu = d <= 0 ? 1 : max(-1, min(1, (HMAX * HMAX - rho * rho - d * d) / (2 * r * d)));
        const n = 60; let a = 0, b = 0, c = 0;
        for (let k = 0; k < n; k++) {
          const t = d * (k + 0.5) / n, h = max(0, sqrt(r * r + t * t + 2 * r * mu * t) - RG);
          a += dR(h); b += dM(h); c += dO(h);
        }
        const s = d / n, o = (j * TW + i) * NQ;
        for (let q = 0; q < NQ; q++) TR[o + q] = exp(-(BR[q] * a + BMX * b + BO[q] * c) * s);
      }
    }
  }
  const tOut = [0, 0, 0];
  function transmit(r, mu, out) {
    if (hitsGround(r, mu)) { for (let q = 0; q < NQ; q++) out[q] = 0; return; }
    const rho = sqrt(max(0, r * r - RG * RG)), d = toTop(r, mu), dMin = RT - r, dMax = rho + HMAX;
    const x = sqrt(max(0, min(1, (d - dMin) / (dMax - dMin)))) * (TW - 1), y = min(1, rho / HMAX) * (TH - 1);
    const i = min(TW - 2, x | 0), j = min(TH - 2, y | 0), fx = x - i, fy = y - j, o = (j * TW + i) * NQ, o2 = o + TW * NQ;
    const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
    for (let q = 0; q < NQ; q++) out[q] = TR[o + q] * w00 + TR[o + NQ + q] * w10 + TR[o2 + q] * w01 + TR[o2 + NQ + q] * w11;
  }

  // ---- light scattered many times (Hillaire's closed form), by height and Sun height ----
  const MW = 36, MH = 12, MS = new Float32Array(MW * MH * NQ), zeros = () => new Float64Array(NQ);
  const msAlt = (x) => { const s = 2 * x - 1; return s * abs(s) * PI / 2; };
  const msX = (alt) => { const s = max(-1, min(1, alt / (PI / 2))); return 0.5 + 0.5 * (s < 0 ? -sqrt(-s) : sqrt(s)); };
  function* buildMulti() {
    const dirs = [], ND = 24;
    for (let i = 0; i < ND; i++) { const z = 1 - 2 * (i + 0.5) / ND, a = i * 2.399963; const s = sqrt(1 - z * z); dirs.push([s * Math.cos(a), s * Math.sin(a), z]); }
    const T = zeros(), n = 16, alb = 0.2;
    for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) {
      if (i % 8 === 0) yield;
      const hh = (j / (MH - 1)), r = RG + 0.02 + (RT - RG - 0.05) * hh * hh, a = msAlt(i / (MW - 1)), sx = Math.cos(a), sz = Math.sin(a);
      const L2 = zeros(), F = zeros();
      for (const d of dirs) {
        const gnd = hitsGround(r, d[2]);
        const D = gnd ? -r * d[2] - sqrt(max(0, r * r * (d[2] * d[2] - 1) + RG * RG)) : toTop(r, d[2]);
        const tau = zeros(); let t0 = 0;
        for (let k = 0; k < n; k++) {
          const f = (k + 1) / n, t1 = D * f * f, dt = t1 - t0, t = (t0 + t1) / 2; t0 = t1;
          const px = d[0] * t, py = d[1] * t, pz = r + d[2] * t, rr = sqrt(px * px + py * py + pz * pz), h = max(0, rr - RG);
          const mus = (px * sx + pz * sz) / rr; transmit(rr, mus, T);
          const a1 = dR(h), a2 = dM(h), a3 = dO(h);
          for (let q = 0; q < NQ; q++) {
            const sc = BR[q] * a1 + BM * a2, ex = BR[q] * a1 + BMX * a2 + BO[q] * a3 + 1e-12, st = exp(-ex * dt), w = exp(-tau[q]) * (1 - st) / ex;
            L2[q] += w * sc * T[q] / (4 * PI); F[q] += w * sc; tau[q] += ex * dt;
          }
        }
        if (gnd) {
          const px = d[0] * D, py = d[1] * D, pz = r + d[2] * D, mus = (px * sx + pz * sz) / RG;
          if (mus > 0) { transmit(RG + 0.01, mus, T); for (let q = 0; q < NQ; q++) L2[q] += exp(-tau[q]) * T[q] * mus * alb / PI; }
        }
      }
      for (let q = 0; q < NQ; q++) { const f = F[q] / ND; MS[(j * MW + i) * NQ + q] = (L2[q] / ND) / (1 - min(0.95, f)); }
    }
  }
  function multi(r, alt, out) {
    const x = msX(alt) * (MW - 1), y = sqrt(max(0, min(1, (r - RG) / (RT - RG)))) * (MH - 1);
    const i = min(MW - 2, x | 0), j = min(MH - 2, y | 0), fx = x - i, fy = y - j, o = (j * MW + i) * NQ, o2 = o + MW * NQ;
    for (let q = 0; q < NQ; q++) out[q] = (MS[o + q] * (1 - fx) + MS[o + NQ + q] * fx) * (1 - fy) + (MS[o2 + q] * (1 - fx) + MS[o2 + NQ + q] * fx) * fy;
  }

  // ---- the table: azimuth from the Sun, altitude, height of the Sun ----
  const NA = 24, NV = 40, NS = 56, STEPS = 30;
  const FLOOR = 1e-13;
  // light scattered once by air, once by haze, and many times: red green blue per lux of incoming light, as log2
  const T1 = new Float32Array(NA * NV * NS * 4), T2 = new Float32Array(NA * NV * NS * 4), T3 = new Float32Array(NA * NV * NS * 4);
  const sunSlice = (x) => { const k = x * (NS - 1); return (k <= 40 ? -20 + k * 0.75 : 10 + 80 * Math.pow((k - 40) / (NS - 41), 1.5)) * D2R; };
  const sliceOf = (alt) => { const a = max(-20, min(90, alt / D2R)); return (a <= 10 ? (a + 20) / 0.75 : 40 + (NS - 41) * Math.pow((a - 10) / 80, 1 / 1.5)); };
  const altOf = (v) => v * v * PI / 2, vOf = (alt) => sqrt(max(0, min(1, alt / (PI / 2))));
  const done = new Uint8Array(NS); let rays = null;

  function buildRays() { // the geometry of each line of sight does not depend on the Sun
    rays = [];
    for (let v = 0; v < NV; v++) {
      const alt = altOf(v / (NV - 1)), cx = Math.cos(alt), cz = Math.sin(alt), r0 = RG + H0, D = toTop(r0, cz);
      const s = [], tau = zeros(); let t0 = 0;
      for (let k = 0; k < STEPS; k++) {
        const f = (k + 1) / STEPS, t1 = D * Math.pow(f, 1.7), dt = t1 - t0, t = (t0 + t1) / 2; t0 = t1;
        const px = cx * t, pz = r0 + cz * t, r = sqrt(px * px + pz * pz), h = max(0, r - RG), a1 = dR(h), a2 = dM(h), a3 = dO(h), w = zeros();
        for (let q = 0; q < NQ; q++) { const ex = BR[q] * a1 + BMX * a2 + BO[q] * a3 + 1e-12; w[q] = exp(-tau[q]) * (1 - exp(-ex * dt)) / ex; tau[q] += ex * dt; }
        s.push({ px, pz, r, a1, a2, w });
      }
      rays.push(s);
    }
  }
  function sliceTable(k) {
    if (done[k]) return false;
    done[k] = 1; version++;
    const alt = sunSlice(k / (NS - 1)), sz = Math.sin(alt), sc = Math.cos(alt), T = zeros(), M = zeros(), R = zeros(), H = zeros(), N = zeros();
    const put = (tab, o, w) => { for (let c = 0; c < 3; c++) tab[o + c] = Math.log2(max(0, mix(w, c)) + FLOOR); };
    for (let v = 0; v < NV; v++) for (let a = 0; a < NA; a++) {
      const az = PI * a / (NA - 1), sx = sc * Math.cos(az), s = rays[v];
      R.fill(0); H.fill(0); N.fill(0);
      for (let i = 0; i < STEPS; i++) {
        const p = s[i], mus = (p.px * sx + p.pz * sz) / p.r, w = p.w, a1 = p.a1, a2 = p.a2;
        transmit(p.r, mus, T); multi(p.r, Math.asin(max(-1, min(1, mus))), M);
        for (let q = 0; q < NQ; q++) { const x = w[q] * T[q]; R[q] += x * a1; H[q] += x * a2; N[q] += w[q] * (a1 * BR[q] + a2 * BM) * M[q]; }
      }
      for (let q = 0; q < NQ; q++) { R[q] *= BR[q]; H[q] *= BM; }
      const o = ((k * NV + v) * NA + a) * 4;
      put(T1, o, R); put(T2, o, H); put(T3, o, N);
    }
    return true;
  }
  let ready = false, version = 0;
  function* prepare() { if (rays) return; yield; buildTransmittance(); yield; yield* buildMulti(); buildRays(); yield; }   // the slow first step, in small pieces
  function start() { if (!rays) { const g = prepare(); while (!g.next().done); } }
  // build the slices needed for these Sun heights now; returns true if anything changed
  function need(alts) { start(); let ch = false; for (const a of alts) { const k = sliceOf(a), i = min(NS - 2, k | 0); ch = sliceTable(i) || ch; ch = sliceTable(i + 1) || ch; } return ch; }
  function buildSome(ms) { start(); const t = Date.now(); for (let k = 0; k < NS; k++) if (!done[k]) { sliceTable(k); if (Date.now() - t > ms) return false; } ready = true; return true; }
  const isReady = () => ready;

  const phaseR = (c) => 3 / (16 * PI) * (1 + c * c);
  const phaseM = (c) => { const g = G; return 3 / (8 * PI) * (1 - g * g) * (1 + c * c) / ((2 + g * g) * Math.pow(max(1e-4, 1 + g * g - 2 * g * c), 1.5)); };

  function sample(T, a, v, s, q) {
    const i = min(NA - 2, a | 0), j = min(NV - 2, v | 0), k = min(NS - 2, s | 0), x = a - i, y = v - j, z = s - k;
    const g = (kk) => { const o = ((kk * NV + j) * NA + i) * 4 + q, o2 = o + NA * 4; return (T[o] * (1 - x) + T[o + 4] * x) * (1 - y) + (T[o2] * (1 - x) + T[o2 + 4] * x) * y; };
    return g(k) * (1 - z) + g(k + 1) * z;
  }
  // brightness of the sky lit by a source of 1 lux: [r,g,b] in cd/m2
  function scattered(viewAlt, dAz, srcAlt) {
    need([srcAlt]);
    const a = abs(((dAz + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI) / PI * (NA - 1), v = vOf(viewAlt) * (NV - 1), s = sliceOf(srcAlt);
    const c = Math.sin(viewAlt) * Math.sin(srcAlt) + Math.cos(viewAlt) * Math.cos(srcAlt) * Math.cos(dAz), pr = phaseR(c), pm = phaseM(c), o = [0, 0, 0], g = level(srcAlt), g1 = min(1, g);
    for (let q = 0; q < 3; q++) o[q] = g1 * (pr * Math.pow(2, sample(T1, a, v, s, q)) + pm * Math.pow(2, sample(T2, a, v, s, q))) + g * Math.pow(2, sample(T3, a, v, s, q));
    return o;
  }

  // ---- twilight level, matched to measurements ----
  // zenith brightness in magnitudes above a dark sky for the Sun between 0 and -18 degrees (skycalc)
  function zenithTwilightMag(sunDeg) { const y = (-sunDeg - 9) / 9; return ((2.0635175 * y + 1.246602) * y - 9.4084495) * y + 6.132725; }
  const DARK = 22.0;                                  // natural zenith sky, magnitudes per square arcsecond
  const cdOfMag = (m) => 10.8e4 * Math.pow(10, -0.4 * m), magOfCd = (l) => -2.5 * Math.log10(max(1e-9, l) / 10.8e4);
  const levelTab = [];
  // brightness overhead from light scattered once, and from light scattered many times
  function rawZenith(alt) {
    need([alt]);
    const s = sliceOf(alt), v = NV - 1.0001, a = (NA - 1) / 2, c = Math.sin(alt), pr = phaseR(c), pm = phaseM(c), one = [0, 0, 0], many = [0, 0, 0];
    for (let q = 0; q < 3; q++) { one[q] = pr * Math.pow(2, sample(T1, a, v, s, q)) + pm * Math.pow(2, sample(T2, a, v, s, q)); many[q] = Math.pow(2, sample(T3, a, v, s, q)); }
    return [lum(one) * SUNLUX, lum(many) * SUNLUX];
  }
  function level(alt) {
    const d = alt / D2R; if (d >= 0) return levelAt(0) * (1 - min(1, d / 6)) + min(1, d / 6);
    return levelAt(d);
  }
  function levelAt(d) {
    const x = min(18, -d), i = min(17, x | 0), f = x - i;
    for (const k of [i, i + 1]) if (levelTab[k] === undefined) {
      const want = cdOfMag(DARK - max(0.0, zenithTwilightMag(-k))) - cdOfMag(DARK) * 0.97;
      // too bright: turn everything down. Too dim: the missing light is light scattered many times.
      const [one, many] = rawZenith(-k * D2R);
      levelTab[k] = Math.log(want < one + many ? max(1e-12, want) / (one + many) : (want - one) / max(1e-14, many));
    }
    return exp(levelTab[i] * (1 - f) + levelTab[i + 1] * f);
  }

  // ---- everything that lights the night ----
  // how dark the place is: magnitudes per square arcsecond straight up on a moonless night
  const PLACES = { wild: 21.95, village: 21.2, town: 19.6, city: 18.0 };
  function manMade(zenithMag) { return max(0, cdOfMag(zenithMag) - cdOfMag(DARK)); }
  // light of lamps scattered back: brighter towards the horizon, more so over the town
  function lampShape(alt, dAzTown) { const s = Math.max(0, Math.sin(alt)); return 1 + 2.6 * Math.pow(1 - s, 3) + 2.2 * Math.pow(1 - s, 9) * Math.pow(max(0, Math.cos(dAzTown) * 0.5 + 0.5), 4); }
  function nightGlow(alt) { // airglow: a thin shell seen edge-on near the horizon, dimmed by the air
    const s = Math.max(0, Math.sin(alt)), van = 1 / sqrt(1 - 0.96 * (1 - s * s)), X = airmass(alt);
    return cdOfMag(DARK) * (0.45 + 0.55 * van) * Math.pow(10, -0.4 * 0.16 * (X - 1));
  }
  const airmass = (alt) => { const s = max(0, Math.sin(alt)); return 1 / (s + 0.025 * exp(-11 * s)); };
  const EXT = [0.13, 0.19, 0.30];                     // magnitudes lost per air mass: red, green, blue
  const extinction = (alt) => EXT[1] * airmass(alt);

  // light arriving from the Moon above the air, in lux (0.26 lux or so when full)
  const moonLux = (mag) => Math.pow(10, -0.4 * (mag + 13.98));

  // total sky brightness (cd/m2) in one direction
  // s: {sunAlt, sunAz, sunLeft (0..1 of the Sun uncovered), moonAlt, moonAz, moonLux, zenith, townAz}
  function skyBrightness(alt, az, s) {
    alt = max(0, alt);
    let l = nightGlow(alt) + manMade(s.zenith) * lampShape(alt, az - (s.townAz || 0));
    if (s.sunAlt > -20 * D2R) { const c = scattered(alt, az - s.sunAz, s.sunAlt); l += (s.sunLeft === undefined ? 1 : s.sunLeft) * SUNLUX * lum(c); }
    if (s.moonAlt > -8 * D2R && s.moonLux > 0) l += s.moonLux * lum(scattered(alt, az - s.moonAz, s.moonAlt));
    return l;
  }
  // Faintest star the unaided eye can pick out against a sky this bright (cd/m2). The laboratory thresholds
  // are those B. Schaefer (1990) fitted, one branch for night eyes and one for day eyes. In twilight and
  // daylight they hold only for someone staring at the exact spot, so up to 1.5 magnitudes are taken off.
  function faintest(l) {
    const b = max(1, l / 3.183e-6), g = Math.log10(b), night = g < 3.17;
    const i = night ? Math.pow(10, -9.8) * Math.pow(1 + sqrt(0.012589 * b), 2) : Math.pow(10, -8.35) * Math.pow(1 + sqrt(1.2589e-6 * b), 2);
    const x = max(0, min(1, (g - 3.17) / 2));
    return -16.57 - 2.5 * Math.log10(i) - 1.5 * x * x * (3 - 2 * x);
  }
  // how far above (or below) the limit of the eye something is, in magnitudes; faint things drown near the horizon
  const margin = (mag, alt, az, s) => faintest(skyBrightness(alt, az, s)) - mag - extinction(alt) + EXT[1];

  const api = { margin, version: () => version, NA, NV, NS, T1, T2, T3, SUN, G, BR, EXT, DARK, PLACES, lum, need, prepare, buildSome, isReady, scattered, level, sliceOf, vOf, zenithTwilightMag, cdOfMag, magOfCd, manMade, lampShape, nightGlow, airmass, extinction, moonLux, skyBrightness, faintest, SUNLUX,
    // colour of a 1-lux white source seen through the air at this altitude, as red green blue
    transmit: (alt) => { start(); const o = zeros(); transmit(RG + H0, Math.sin(alt), o); return [max(0, mix(o, 0)), max(0, mix(o, 1)), max(0, mix(o, 2))]; } };
  root.Air = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
