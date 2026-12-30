/* The page: keeps the time, the place and the direction you face, and joins everything together. */
(function () {
  'use strict';
  const A = Astro, T = Tonight, E = Events, C = Catalogue, K = Clock, X = Cards;
  const { D2R, R2D, PI, TAU } = A;
  const $ = (id) => document.getElementById(id);
  const DAY = 86400000, MIN_T = Date.UTC(A.YEAR_MIN, 0, 1), MAX_T = Date.UTC(A.YEAR_MAX, 11, 31, 23, 59);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const store = { get(k) { try { return JSON.parse(localStorage.getItem('night-sky.' + k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem('night-sky.' + k, JSON.stringify(v)); } catch (e) { /* private window: fine */ } } };

  const stars = C.unpackStars();
  const canvas = $('sky'), names = $('names'), ink = names.getContext('2d');
  let R = null, failed = '';
  try { R = Render.create(canvas); if (!R) failed = 'This browser cannot draw the sky (it needs WebGL 2). The lists still work.'; } catch (e) { failed = 'The sky could not be drawn here. The lists still work.'; console.warn(e); }

  // ---------- state ----------
  const state = { place: null, t: Date.now(), live: true, rate: 1, zenith: Air.PLACES.village, dark: 'village', lines: true, labels: true, mode: 'sky', pick: null, track: false, tab: null };
  const view = { az: PI, alt: 24 * D2R, fov: 75 * D2R, sx: 0, sy: 0, tx: 0, ty: 0 };
  let W = 1, H = 1, dpr = 1, quality = 1, scene = null, land = null, move = null, adapt = null, landKey = '', starYear = 2000, airVersion = -1;

  // ---------- work done in slices, so the picture never stutters ----------
  const jobs = {};
  function run(key, gen, done, step) { jobs[key] = { gen, done, step }; }
  function stop(key) { delete jobs[key]; }
  function work(budget) {
    const t = performance.now();
    for (const k in jobs) { const j = jobs[k]; while (performance.now() - t < budget) { const r = j.gen.next(); if (jobs[k] !== j) break; if (r.done) { delete jobs[k]; j.done(r.value); break; } if (j.step) j.step(r.value); } if (performance.now() - t > budget) return; }
  }

  // ---------- time and place ----------
  const jdNow = () => A.jdFromMs(state.t);
  function setTime(ms, live) { state.t = A.clamp(ms, MIN_T, MAX_T); state.live = !!live; nightKey = ''; dirtyRibbon(); }
  function customPlace(lat, lon, zone) { return { name: (Math.abs(lat).toFixed(1) + '\u00b0 ' + (lat < 0 ? 'south' : 'north') + ', ' + Math.abs(lon).toFixed(1) + '\u00b0 ' + (lon < 0 ? 'west' : 'east')), custom: true, lat, lon, zone: zone || K.seaZone(lon), land: Math.abs(lat) > 66 ? 'ice' : Math.abs(lat) > 52 ? 'fir' : Math.abs(lat) < 16 ? 'palm' : Math.abs(lat) < 31 ? 'desert' : 'green' }; }
  function setPlace(p, quiet) {
    state.place = p; land = Land.build(p); landKey = ''; adapt = null; nightKey = '';
    if (!quiet) { store.set('place', p.custom ? { lat: p.lat, lon: p.lon, zone: p.zone } : p.name); }
    dirtyRibbon();
  }
  function setDark(d) { state.dark = d; state.zenith = Air.PLACES[d]; nightKey = ''; store.set('dark', d); }
  function leafNow() { // are the broad-leaved trees green, turning or bare?
    const m = K.wall(state.place.zone, state.t).month, a = Math.abs(state.place.lat); if (a < 27 || state.place.land === 'dry') return [1, 'green'];
    const q = state.place.lat > 0 ? m : (m + 5) % 12 + 1; return q >= 5 && q <= 9 ? [1, 'green'] : q === 10 ? [1, 'gold'] : q === 4 || q === 11 ? [0.5, q === 4 ? 'spring' : 'gold'] : [0, 'bare'];
  }

  // ---------- the view ----------
  const camera = (az, alt) => { const f = [Math.sin(az) * Math.cos(alt), Math.cos(az) * Math.cos(alt), Math.sin(alt)], r = [Math.cos(az), -Math.sin(az), 0]; return [...r, ...A.cross(r, f), ...f]; };
  let cam = camera(PI, 0.4), kpx = 1000;               // pixels per unit of the projection
  function frameView() {
    cam = camera(view.az, view.alt); kpx = Math.sqrt(W * H) / 2 / Math.tan(view.fov / 4);
  }
  function toPixel(e) { // east-north-up (as seen) to css pixels
    const z = cam[6] * e[0] + cam[7] * e[1] + cam[8] * e[2]; if (z < -0.5) return null;
    const x = cam[0] * e[0] + cam[1] * e[1] + cam[2] * e[2], y = cam[3] * e[0] + cam[4] * e[1] + cam[5] * e[2];
    return [W / 2 + view.sx + x / (1 + z) * kpx, H / 2 + view.sy - y / (1 + z) * kpx];
  }
  function fromPixel(px, py) { const x = (px - W / 2 - view.sx) / kpx, y = -(py - H / 2 - view.sy) / kpx, r = x * x + y * y, c = [2 * x / (1 + r), 2 * y / (1 + r), (1 - r) / (1 + r)]; return A.mtv(cam, c); }
  const azAlt = (e) => ({ az: A.mod(Math.atan2(e[0], e[1]), TAU), alt: Math.asin(A.clamp(e[2], -1, 1)) });
  function raise(e) { if (state.mode === 'paths') return e; const l = Math.hypot(e[0], e[1]), a = A.lift(Math.asin(A.clamp(e[2], -1, 1))); return l < 1e-9 ? e : [e[0] / l * Math.cos(a), e[1] / l * Math.cos(a), Math.sin(a)]; }
  const seen = (v) => raise(A.unit(A.mv(scene.toSky, v)));     // J2000 direction to where it appears
  function lookAt(az, alt, fov, ms) {
    alt = A.clamp(alt, -10 * D2R, 88 * D2R); const from = { az: view.az, alt: view.alt, fov: view.fov }; let d = A.mod(az - from.az + PI, TAU) - PI;
    fov = fov || view.fov; const far = Math.hypot(d * Math.cos(alt), alt - from.alt); const time = calm.matches ? 0 : ms === undefined ? 500 + Math.min(1300, far * 700 + Math.abs(Math.log(fov / from.fov)) * 330) : ms;
    move = { from, d, alt, fov, t: 0, time }; spin = null; if (!time) stepMove(1);
  }
  function stepMove(dt) {
    if (!move) return; move.t += dt; const u = move.time ? Math.min(1, move.t / move.time) : 1, s = u * u * u * (u * (u * 6 - 15) + 10);
    view.az = A.mod(move.from.az + move.d * s, TAU); view.alt = move.from.alt + (move.alt - move.from.alt) * s; view.fov = Math.exp(Math.log(move.from.fov) * (1 - s) + Math.log(move.fov) * s);
    if (u >= 1) move = null;
  }
  const FOV_MIN = 0.045 * D2R, FOV_MAX = 165 * D2R;
  const homeFov = () => 75 * D2R;

  // ---------- the eye ----------
  const LEVELS = [[-4.2, 0.0024], [-3.7, 0.0028], [-3.35, 0.0044], [-3, 0.0070], [-2, 0.015], [-1, 0.036], [0, 0.080], [1, 0.14], [2, 0.21], [3, 0.30], [4.3, 0.38]];
  function toneFor(l) { // adapted brightness in cd/m2 to the four numbers the drawing uses
    const g = A.clamp(Math.log10(l), -4.2, 4.3); let i = 0; while (i < LEVELS.length - 2 && LEVELS[i + 1][0] < g) i++;
    const a = LEVELS[i], b = LEVELS[i + 1], u = (g - a[0]) / (b[0] - a[0]), day = A.clamp((g + 2.6) / 2.2, 0, 1);
    const contrast = g < -3 ? 0.98 + 0.92 * Math.min(1, (-3 - g) / 0.7) : g < -1.5 ? 0.98 - 0.24 * (g + 3) / 1.5 : g < 1.5 ? 0.74 : 0.74 + 0.2 * Math.min(1, (g - 1.5) / 1.5);
    return [l, Math.exp(Math.log(a[1]) * (1 - u) + Math.log(b[1]) * u), contrast, 0.42 + 0.60 * day];
  }
  function hueFor(l) { const n = A.clamp((-0.6 - Math.log10(l)) / 2, 0, 1); return [1 - 0.42 * n, 1, 1 + 0.62 * n]; }
  function screenColour(c, t) { // the same as tone() in shaders.js
    const Y = Math.max(1e-9, Air.lum(c)), D = 1 - Math.exp(-t[1] * Math.pow(Y / t[0], t[2])), k = t[3] * (1 - 0.55 * D * D), h = hueFor(t[0]);
    return c.map((x, i) => Math.pow(A.clamp((h[i] + (x / Y - h[i]) * k) * D, 0, 1), 1 / 2.2));
  }
  function skyColour(alt, az, env) {
    const s = Math.max(0, Math.sin(alt)), n = Air.nightGlow(alt), m = Air.manMade(env.zenith) * Air.lampShape(alt, az - env.townAz), o = [n * .98 + m * 1.32, n + m * .98, n * 1.02 + m * .62];
    if (env.sunAlt > -0.34 && env.sunLeft > 0) Air.scattered(alt, az - env.sunAz, env.sunAlt).forEach((x, i) => { o[i] += x * Air.SUNLUX * env.sunLeft; });
    if (env.moonAlt > -0.14) Air.scattered(alt, az - env.moonAz, env.moonAlt).forEach((x, i) => { o[i] += x * env.moonLux; });
    if (env.total) [[9, .19], [5.2, .27], [2.6, .52]].forEach((q, i) => { o[i] += q[0] * Math.exp(-16 * s) + q[1]; });
    return o;
  }

  // ---------- light falling on the land ----------
  function daylight(env) {
    const amb = [0, 0, 0], n = 5; for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) { const a = Math.asin((i + 0.5) / n), c = skyColour(a, env.sunAz + (j + 0.5) / 6 * TAU, env); for (let q = 0; q < 3; q++) amb[q] += c[q] * Math.sin(a) * TAU / (n * 6); }
    const direct = [0, 0, 0]; if (env.sunAlt > -0.012 && env.sunLeft > 0) { const t = Air.transmit(Math.max(0.0005, env.sunAlt)); for (let q = 0; q < 3; q++) direct[q] += t[q] * Air.SUNLUX * env.sunLeft * Math.min(1, 0.25 + Math.max(0, Math.sin(env.sunAlt)) * 1.1); }
    if (env.moonAlt > 0) { const t = Air.transmit(env.moonAlt); for (let q = 0; q < 3; q++) direct[q] += t[q] * env.moonLux * Math.min(1, 0.25 + Math.sin(env.moonAlt)); }
    return { amb, direct };
  }

  const PCOL = {}; A.PLANETS.forEach((p) => { PCOL[p] = Render.PLANET_INK[p][0]; });
  const IDENT = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const eclFrame = (() => { const e = A.Rx(23.4392911 * D2R); return [-e[3], -e[4], -e[5], e[0], e[1], e[2], e[6], e[7], e[8]]; })(); // ecliptic north up, longitude running left
  function flatten(e) { if (state.mode === 'paths') return 1; const a = Math.asin(A.clamp(e[2], -1, 1)); return 0.02 / Math.max(0.008, A.lift(a + 0.01) - A.lift(a - 0.01)); } // how much the air squashes a disc, upside down
  function poleAxes(pole, d) { const a = A.unit(A.cross(pole, Math.abs(A.dot(pole, d)) > 0.999 ? [1, 0, 0] : d)), b = A.cross(pole, a); return [...a, ...b, ...pole]; }

  // ---------- build one frame's scene ----------
  function build(real) {
    const jd = jdNow(), path = state.mode === 'paths', env = T.moment(jd, state.place, state.zenith, land.townAz), p = env.p, m = env.m;
    const toSky = path ? eclFrame : p.toSky;
    const s = scene = { env, m, p, jd, toSky, space: path, dpr, beta: path ? [0, 0, 0] : m.beta, time: real / 1000, discs: [], wander: [], lines: [] };
    const month = K.wall(state.place.zone, state.t).month, warm = state.place.lat > 0 ? month : (month + 5) % 12 + 1; s.thaw = state.place.land === 'ice' && Math.abs(state.place.lat) < 82 && warm > 5 && warm < 10; s.white = state.place.land === 'fir' && Math.abs(state.place.lat) > 50 && (warm < 4 || warm > 11); s.snow = s.thaw || warm < 5 || warm > 10 ? 1 : 0;
    s.gain = A.clamp(3.0 * Math.log10(homeFov() / view.fov), 0, 6.2); s.grow = 1 + A.clamp(Math.log2(homeFov() / view.fov) * 0.05, -0.05, 0.3);
    // what the eye has settled to
    let sum = 0, low = 1e9, n = 0; for (const [a, d] of [[88, 0], [45, 0], [45, 90], [45, 180], [45, 270], [14, 0], [14, 90], [14, 180], [14, 270]]) { const l = T.bright(a * D2R, env.sunAz + d * D2R, env); sum += Math.log(l); low = Math.min(low, l); n++; }
    for (const [x, y] of [[0, 0], [-0.3, 0], [0.3, 0], [0, 0.25], [0, -0.2]]) { const q = azAlt(fromPixel(W / 2 + view.sx + x * W, H / 2 + view.sy - y * H)); sum += Math.log(T.bright(Math.max(0.05, q.alt), q.az, env)) * 1.5; n += 1.5; } // and what it is turned to
    const want = path ? 2.2e-4 : Math.exp(sum / n); if (adapt === null) adapt = want; else adapt = Math.exp(Math.log(adapt) + (Math.log(want) - Math.log(adapt)) * (state.rate > 100 ? 0.5 : 0.16));
    s.tone = toneFor(adapt); s.hue = hueFor(adapt); s.eyeLimit = path ? 6.6 : Air.faintest(low); s.faintest = s.eyeLimit + s.gain; s.nightness = path ? 1 : A.clamp((s.eyeLimit - 1.2) / 3, 0, 1);
    s.twinkle = path || calm.matches || state.rate > 100 ? 0 : 1; s.wayStrength = 1.2;
    const down = (v) => { const e = A.unit(A.mv(toSky, v)); return e; };
    const sunSeen = raise(env.sun.enu), moonSeen = raise(env.moon.enu), rs = A.angularRadius('sun', env.sun.dist), rm = A.angularRadius('moon', env.moon.dist);
    const lv = (alt) => { const g = Air.level(alt); return [Air.sliceOf(alt), Math.min(1, g), g]; }, light = daylight(env);
    s.env2 = { sun: { dir: sunSeen, true: env.sun.enu, radius: rs, alt: env.sunAlt }, moon: { dir: moonSeen, true: env.moon.enu, radius: rm }, sunLux: path || env.sunAlt < -0.345 ? 0 : Air.SUNLUX * env.sunLeft, moonLux: path ? 0 : env.moonLux, sunAir: lv(env.sunAlt), moonAir: lv(env.moonAlt), lamp: path ? 0 : Air.manMade(state.zenith), townAz: land.townAz, total: env.total, eclPole: down([0, -0.3977772, 0.9174821]), amb: light.amb, direct: light.direct, shimmer: calm.matches ? 0 : 1 };
    const pixel = 2 / (kpx * dpr); // radians per real pixel in the middle of the view

    s.bodies = {};
    for (const id of A.PLANETS) {
      const b = path ? { v: A.geo(m, id).v } : A.see(p, id), f = A.facts(m, id), u = A.unit(b.v), rad = A.angularRadius(id, f.dist), px = rad / pixel / dpr, big = A.clamp((px - 1.1) / 1.6, 0, 1), e = A.unit(A.mv(toSky, b.v));
      s.bodies[id] = { id, v: u, enu: e, mag: f.mag, px, f };
      if (path && id !== paths.id) continue;
      if (big < 1) s.wander.push({ v: u, mag: f.mag + big * 5, col: PCOL[id], still: true });
      if (big > 0 && e[2] > -0.05) {
        const pole = down(A.POLE[id] || [0, -0.3977772, 0.9174821]), clear = path ? 1 : A.clamp(T.margin(f.mag, Math.asin(e[2]), Math.atan2(e[0], e[1]), env) / 4 + 0.1, 0, 1);
        s.discs.push({ what: 2, dir: e, seen: raise(e), radius: rad, reach: rad * (id === 'saturn' ? 2.5 : 1.2), light: down(A.scale(f.sunDist ? A.geo(m, id).helio : [1, 0, 0], -1)), axes: poleAxes(pole, e), bright: clear * big, kind: [id === 'jupiter' ? 1 : id === 'saturn' ? 2 : 0, id === 'jupiter' ? 0.069 : id === 'saturn' ? 0.108 : 0, flatten(e), 0], ink: Render.PLANET_INK[id][0], ink2: Render.PLANET_INK[id][1], ring: id === 'saturn' ? [1.24, 2.27, 0, 0] : [0, 0, 0, 0] });
      }
      if (id === 'jupiter' && s.gain > 1.6) {
        const N = A.unit(A.sub(A.POLE.jupiter, A.scale(u, A.dot(A.POLE.jupiter, u)))), W2 = A.scale(A.cross(N, u), -1); s.moons = [];
        for (const q of A.jupiterMoons(m)) { if (q.z < 0 && Math.hypot(q.x, q.y) < 1) continue; const v = A.unit(A.add(u, A.add(A.scale(W2, q.x * rad), A.scale(N, q.y * rad)))); s.wander.push({ v, mag: q.mag, col: [1, .95, .88], still: true }); s.moons.push({ name: q.name, v }); }
      }
    }
    if (!path && env.sun.alt > -0.04) s.discs.push({ what: 0, dir: env.sun.enu, seen: sunSeen, radius: rs, reach: env.total ? rs * 9 : 0.19, air: Air.transmit(Math.max(0.0005, env.sunAlt)), other: env.moon.enu, otherR: rm, left: env.sunLeft, glare: 0.9, bright: 1, axes: poleAxes(down([0.1218, -0.4228, 0.8980]), env.sun.enu) });
    if (!path && env.moon.alt > -0.03 && env.hidden < 0.0001) {
      const toSun = A.unit(A.sub(env.sun.v, env.moon.v)), axis = A.unit(A.mv(toSky, A.sub(A.scale(A.unit(A.geo(m, 'sun').v), -A.geo(m, 'moon').dist), p.here))), k = A.geo(m, 'moon').dist / env.moon.dist;
      const lit = env.moonFacts.lit, dim = A.clamp((s.eyeLimit + 2) / 6, 0, 1);
      const ax = A.mm(A.moonAxes(m), [toSky[0], toSky[3], toSky[6], toSky[1], toSky[4], toSky[7], toSky[2], toSky[5], toSky[8]]);
      s.discs.push({ what: 1, dir: env.moon.enu, seen: moonSeen, radius: rm, reach: 0.17, light: down(toSun), air: Air.transmit(Math.max(0.0005, env.moonAlt)), axes: ax, bright: 4300, kind: [0.5 * Math.pow(1 - lit, 1.2) + 0.0005, Math.max(1.3, 3900 * Math.max(0.12, lit) * env.moonShade) * Math.pow(Air.transmit(Math.max(0.0005, env.moonAlt))[1] / 0.85, 0.7), 0, 0], glare: 0.34 * Math.pow(lit, 0.7) * dim * Math.min(1, env.moonShade * 1.2), shadow: axis, shadowR: [env.shadow.umbra * k, env.shadow.penumbra * k, 0, 0] });
    }
    for (const q of s.wander) q.enu = seen(q.v);         // worked out here, where numbers have more digits
    s.pixel = pixel; return s;
  }

  // ---------- lines ----------
  function segment(a, b, ta, tb, tint, alpha) { return [...a, ta, ...b, tb, ...tint, alpha]; }
  const starVec = (i) => [stars.pos[i * 3], stars.pos[i * 3 + 1], stars.pos[i * 3 + 2]];
  const trim = (i) => 4 + Math.max(0, 4 - stars.mag[i]) * 1.5;
  function figureLines(f, tint, alpha) { const d = []; for (const l of f.lines) for (let i = 1; i < l.length; i++) d.push(...segment(starVec(l[i - 1]), starVec(l[i]), trim(l[i - 1]), trim(l[i]), tint, alpha)); return d; }
  function makeLines() { const d = []; for (const f of C.figures) d.push(...figureLines(f, [0.50, 0.63, 0.78], 1)); R.setLines('figs', new Float32Array(d)); }
  function pickLines() { const f = state.pick && state.pick.startsWith('figure:') ? C.byCon[state.pick.slice(7)] : null; R.setLines('pick', new Float32Array(f ? figureLines(f, [0.86, 0.86, 0.80], 1) : [])); }

  // ---------- finding things by id ----------
  const bodyIds = ['sun', 'moon'].concat(A.PLANETS);
  function vecOf(id) {
    if (bodyIds.includes(id)) return A.unit(state.mode === 'paths' ? A.geo(scene.m, id).v : A.see(scene.p, id).v);
    const [k, q] = id.split(':');
    if (k === 'star') return A.starApparent(scene.m, starVec(+q)); if (k === 'mist') return C.MIST.find((x) => x.id === q).v; if (k === 'figure') return C.byCon[q].v; if (k === 'shower') return E.SHOWERS.find((x) => x.name === q).radiant;
    if (k === 'milkyway') { let b = null; for (let l = 0; l < 360; l += 10) { const v = T.galactic(l), a = A.altAzOf(scene.p, v).alt * (l < 40 || l > 320 ? 1.4 : 1); if (!b || a > b.a) b = { a, v }; } return b.v; }
    return null;
  }
  const magOf = (id) => bodyIds.includes(id) ? A.facts(scene.m, id).mag : id.startsWith('star:') ? stars.mag[+id.slice(5)] : id.startsWith('mist:') ? C.MIST.find((x) => x.id === id.slice(5)).mag : 2;
  function titleOf(id) { if (bodyIds.includes(id)) return T.TITLE[id]; const [k, q] = id.split(':'); return k === 'star' ? C.starName(stars, +q) : k === 'mist' ? C.MIST.find((x) => x.id === q).name : k === 'figure' ? C.byCon[q].name : k === 'shower' ? 'the ' + q : 'the Milky Way'; }
  const bodyArg = (id) => bodyIds.includes(id) ? id : id.startsWith('star:') ? starVec(+id.slice(5)) : vecOf(id);

  // ---------- picking ----------
  function pickAt(x, y) {
    let best = null; const reach = 26, take = (id, v, mag, bonus) => { const e = seen(v); if (state.mode === 'sky' && e[2] < Math.sin(land.skyline(Math.atan2(e[0], e[1])) * D2R)) return; const q = toPixel(e); if (!q) return; const d = Math.hypot(q[0] - x, q[1] - y); if (d > reach + (bonus || 0)) return; const s = Math.max(0, d - (bonus || 0)) + mag * 2.6; if (!best || s < best.s) best = { id, s }; };
    const env = scene.env;
    if (state.mode === 'sky') { const px = (r) => r / scene.pixel / dpr; take('sun', env.sun.v, -9, px(0.0047)); if (env.hidden < 0.5) take('moon', env.moon.v, -8, px(0.0046)); }
    for (const id in scene.bodies) { const b = scene.bodies[id]; if (state.mode === 'paths' && id !== paths.id) continue; if (visibleMag(b.mag, seen(b.v)) > 0 || b.px > 2) take(id, b.v, Math.min(b.mag, 2) - 2, b.px); }
    const lim = scene.faintest, c = fromPixel(x, y), cosR = Math.cos(Math.min(0.5, reach * 2.4 / kpx + 0.01));
    const inv = A.mtv(scene.toSky, state.mode === 'paths' ? c : (() => { const q = azAlt(c), a = q.alt - A.refraction(q.alt); return [Math.sin(q.az) * Math.cos(a), Math.cos(q.az) * Math.cos(a), Math.sin(a)]; })());
    for (let i = 0; i < stars.n; i++) { if (stars.mag[i] > lim) break; const k = i * 3; if (stars.pos[k] * inv[0] + stars.pos[k + 1] * inv[1] + stars.pos[k + 2] * inv[2] < cosR) continue; const v = starVec(i); if (visibleMag(stars.mag[i], seen(v)) < 0) continue; take('star:' + i, v, Math.min(stars.mag[i], 6)); }
    if (scene.nightness > 0.5) for (const f of C.MIST) { if (f.mag < 50 && visibleMag(f.mag + 1, seen(f.v)) < 0) continue; take('mist:' + f.id, f.v, f.glow ? 0.5 : 3.6, f.glow ? Math.min(60, f.major / 120 * D2R / scene.pixel / dpr) : 0); }
    if (!best && scene.nightness > 0.75) { const g = galOf(inv); if (Math.abs(g.b) < 7 && T.bright(azAlt(c).alt, azAlt(c).az, env) < 6e-4 && azAlt(c).alt > 0.05) best = { id: 'milkyway', s: 0 }; }
    return best ? best.id : null;
  }
  function galOf(v) { const x = -0.0548755604 * v[0] - 0.8734370902 * v[1] - 0.4838350155 * v[2], y = 0.4941094279 * v[0] - 0.4448296300 * v[1] + 0.7469822445 * v[2], z = -0.8676661490 * v[0] - 0.1980763734 * v[1] + 0.4559837762 * v[2]; return { l: A.mod(Math.atan2(y, x) * R2D, 360), b: Math.asin(A.clamp(z, -1, 1)) * R2D }; }
  // magnitudes to spare for the eye (plus the help of zooming) at a seen direction
  function visibleMag(mag, e) { if (state.mode === 'paths') return scene.faintest - mag; if (e[2] < 0) return -9; const q = azAlt(e); return T.margin(mag, q.alt, q.az, scene.env) + scene.gain; }

  // ---------- names on the sky ----------
  const FACE = '"Ysabeau Office", "Gill Sans", Optima, Candara, sans-serif';
  const boxes = []; let fade = {};
  function label(text, x, y, size, style, alpha, align, dy, key, force) {
    ink.font = style + ' ' + size + 'px ' + FACE; const w = ink.measureText(text).width, ox = align === 'center' ? -w / 2 : align === 'right' ? -w - 11 : 11, left = W > 820 && state.tab ? 380 : 8, by = y + (dy || 0); let bx = x + ox; if (force && x > left && x < W) bx = A.clamp(bx, left, W - w - 8);
    let ok = !(bx < -w || bx > W || by < -20 || by > H + 20); const pad = 5;
    if (ok && !force) for (const b of boxes) if (bx < b[2] + pad && bx + w > b[0] - pad && by - size * 0.8 < b[3] + 3 && by + size * 0.25 > b[1] - 3) { ok = false; break; }
    const f = fade[key] === undefined ? (ok ? 0 : 0) : fade[key]; const g = fade[key] = A.clamp(f + (ok ? 0.12 : -0.2), 0, 1);
    if (ok) boxes.push([bx, by - size * 0.8, bx + w, by + size * 0.25]);
    if (g <= 0.01) return;
    ink.globalAlpha = alpha * g; ink.fillText(text, bx, by);
  }
  let keepOff = [];                                    // the parts of the window covered by words and buttons
  const lightInk = () => document.body.classList.contains('lightsky');
  function drawNames() {
    ink.setTransform(dpr2, 0, 0, dpr2, 0, 0); ink.clearRect(0, 0, W, H); boxes.length = 0; ink.textBaseline = 'alphabetic'; for (const r of keepOff) boxes.push(r);
    const s = scene, night = s.nightness, sky = state.mode === 'sky', pale = lightInk(); ink.fillStyle = pale ? '#14202c' : '#eef1f4'; ink.shadowColor = pale ? 'rgba(255,255,255,.55)' : 'rgba(4,8,18,.75)'; ink.shadowBlur = 5;
    const above = (e) => !sky || e[2] > Math.sin(land.skyline(Math.atan2(e[0], e[1])) * D2R);
    // the chosen thing: a fine ring and its name
    if (state.pick) { const v = vecOf(state.pick), e = v && seen(v), q = e && toPixel(e); if (q && e[2] > -0.02 && !state.pick.startsWith('figure:') && state.pick !== 'milkyway') {
      const b = s.bodies[state.pick], r = Math.max(15, state.pick === 'moon' || state.pick === 'sun' ? s.env2[state.pick].radius / s.pixel / dpr + 9 : b ? b.px * (state.pick === 'saturn' ? 2.4 : 1) + 11 : state.pick.startsWith('mist:') ? Math.min(90, C.MIST.find((x) => x.id === state.pick.slice(5)).major / 120 * D2R / s.pixel / dpr + 8) : 0);
      ink.globalAlpha = 0.85; ink.strokeStyle = ink.fillStyle; ink.lineWidth = 1.25; ink.beginPath(); ink.arc(q[0], q[1], r, 0, TAU); ink.stroke();
      const t = T.cap(titleOf(state.pick)); const lf = q[0] > W - 190 - r; label(t, q[0] + (lf ? -r + 4 : r - 4), q[1], 18, '560', 1, lf ? 'right' : 'left', 6, 'pick', true); boxes.push([q[0] - r, q[1] - r, q[0] + r, q[1] + r]); } }
    if (sky) { // the points of the compass, on the horizon
      const wide = view.fov > 100 * D2R; T.WINDS.forEach((w, i) => { if (wide && i % 2) return; const a = i * PI / 4, q = toPixel([Math.sin(a) * Math.cos(-0.028), Math.cos(a) * Math.cos(-0.028), Math.sin(-0.028)]); if (!q) return; ink.save(); ink.fillStyle = '#f6efe9'; ink.shadowColor = 'rgba(0,0,0,.7)'; label(T.cap(w), q[0], q[1], i % 2 ? 16 : 19, i % 2 ? '450' : '560', 0.86, 'center', 5, 'w' + i); ink.restore(); });
    }
    if (!state.labels) { drawPathNotes(); drawMeteors(); ink.globalAlpha = 1; return; }
    const put = (id, name, v, mag, size, style, alpha, need) => { if (state.pick === id) return; const e = seen(v); if (!above(e)) return; const q = toPixel(e); if (!q || q[0] < -60 || q[1] < -30 || q[0] > W + 60 || q[1] > H + 30) return; const g = visibleMag(mag, e); if (g < need) return; const b = s.bodies[id]; const off = b && b.px > 6 ? b.px * (id === 'saturn' ? 2.3 : 1) : 0; label(name, q[0] + off, q[1], size, style, alpha * Math.min(1, (g - need) / 0.6 + 0.25), 'left', sky || !b ? 5 : -12, id); };
    if (sky) { if (state.pick !== 'moon' && s.env.moon.alt > 0 && s.env.hidden < 0.01 && s.env.moonFacts.lit > (s.env.sunAlt > -0.07 ? 0.08 : 0.01)) { const q = toPixel(seen(s.env.moon.v)); if (q && above(seen(s.env.moon.v))) label('Moon', q[0] + 0.0046 / s.pixel / dpr, q[1], 17, '480', 0.95, 'left', 5, 'moon'); } if (state.pick !== 'sun' && s.env.sun.alt > 0) { const q = toPixel(seen(s.env.sun.v)); if (q && above(seen(s.env.sun.v))) label('Sun', q[0] + 0.0047 / s.pixel / dpr + 16, q[1], 17, '480', 0.95, 'left', 5, 'sun'); } }
    for (const id in s.bodies) { if (!sky && id !== paths.id) continue; const b = s.bodies[id]; put(id, T.TITLE[id], b.v, b.mag, 17, '480', 0.95, id === 'uranus' || id === 'neptune' ? 1.2 : 0.2); }
    if (s.moons && s.bodies.jupiter.px > 3) for (const q of s.moons) put('jm' + q.name, q.name, q.v, 5, 14.5, '430', 0.75, 0.3);
    drawPathNotes();
    const deep = Math.log2(homeFov() / view.fov); // how far zoomed in
    const lim = 1.25 + Math.max(0, deep) * 1.35 + (W < 600 ? -0.4 : 0);
    if (night > 0.05) for (let i = 0; i < 700; i++) { if (stars.mag[i] > lim) break; const nm = stars.name[i]; if (!nm && deep < 2.5) continue; if (nm === 'Toliman' && deep < 7) continue; put('star:' + i, nm || C.starName(stars, i), starVec(i), stars.mag[i], 15, '400', 0.72, 0.6); }
    if (night > 0.4 && deep > 1.2) for (const f of C.MIST) if (f.mag < 50) put('mist:' + f.id, f.name, f.v, f.mag + 1, 15, 'italic 400', 0.7, 0.2);
    const show = (e) => { if (!sky) return 1; const q = azAlt(e); return A.clamp((Air.faintest(T.bright(q.alt, q.az, s.env)) - 0.9) / 2.5, 0, 1); };
    if (view.fov > 9 * D2R && s.env.sunAlt < -0.03 || !sky) { const size = W < 600 ? 15.5 : 18; for (const f of C.figures) { const e = seen(f.v); if (!above(e)) continue; const q = toPixel(e); if (!q) continue; const main = figureWeight(f); if (main < (view.fov > 95 * D2R ? 3 : view.fov > 55 * D2R ? 2 : 1)) continue; if (state.pick === 'figure:' + f.id) label(f.name, q[0], q[1], size + 2, 'italic 560', 1, 'center', 5, 'f' + f.id, true); else { const g = show(e); if (g > 0.08) label(f.name, q[0], q[1], size, 'italic 400', 0.66 * g, 'center', 5, 'f' + f.id); } } }
    drawMeteors();
    ink.globalAlpha = 1; ink.shadowBlur = 0;
  }
  const weightCache = {};
  function figureWeight(f) { if (weightCache[f.id]) return weightCache[f.id]; let b = 0; const s = new Set(); f.lines.forEach((l) => l.forEach((i) => s.add(i))); s.forEach((i) => { if (stars.mag[i] < 3.05) b++; }); return (weightCache[f.id] = b >= 4 || ['Cru', 'Cyg', 'Lyr', 'Tau', 'Leo', 'Gem'].includes(f.id) ? 3 : b >= 1 ? 2 : 1); }

  // ---------- shooting stars, at their true rate for the moment ----------
  const streaks = []; let rates = { key: '', list: [] }; const chance = Land.random(20261223);
  function meteorRates() {
    const key = Math.round(jdNow() * 96) + state.dark + state.place.name; if (rates.key === key) return rates.list;
    const l = [{ rate: scene.env.sunAlt < -0.2 ? 6 * Math.pow(2.5, Math.min(0, scene.eyeLimit - 6.5)) : 0, from: null, speed: 40 }];
    if (E.showersValid(scene.jd) && scene.env.sunAlt < -0.14) for (const sh of E.SHOWERS) { const d = Math.abs(A.mod(E.sunLonJ2000(scene.jd) - sh.peak + PI, TAU) - PI); if (d > 0.12) continue; const q = E.showerAt(sh, scene.jd, state.place, state.zenith); if (q.rate > 0.3) l.push({ rate: q.rate, from: sh.radiant, speed: sh.speed }); }
    rates = { key, list: l }; return l;
  }
  function stepMeteors(dt) {
    if (state.mode !== 'sky' || !scene || scene.env.sunAlt > -0.12) { streaks.length = 0; return; }
    if (streaks.length < 12) for (const r of meteorRates()) if (chance() < Math.min(0.2, r.rate / 3600 * dt / 1000 * Math.min(state.rate, 700))) {
      const az = chance() * TAU, alt = Math.asin(0.12 + 0.85 * chance()), a = [Math.sin(az) * Math.cos(alt), Math.cos(az) * Math.cos(alt), Math.sin(alt)]; let d;
      if (r.from) { const c = A.unit(A.mv(scene.p.toSky, r.from)), away = A.sub(a, A.scale(c, A.dot(a, c))); d = A.scale(A.unit(away), Math.max(0.03, A.len(away) * 0.2)); } else { const w = chance() * TAU, u = A.unit(A.cross(a, [0, 0, 1])); d = A.scale(A.add(A.scale(u, Math.cos(w)), A.scale(A.cross(a, u), Math.sin(w))), 0.12); }
      streaks.push({ a, d, t: 0, life: 260 + chance() * 380, power: 0.35 + 0.65 * Math.pow(chance(), 2) });
    }
    for (let i = streaks.length - 1; i >= 0; i--) if ((streaks[i].t += dt) > streaks[i].life * 1.6) streaks.splice(i, 1);
  }
  function drawMeteors() {
    if (state.mode !== 'sky') return; for (const m of streaks) { const u = Math.min(1, m.t / m.life), tail = Math.max(0, u - 0.55), out = m.t > m.life ? 1 - (m.t - m.life) / (m.life * 0.6) : 1; const h = A.unit(A.add(m.a, A.scale(m.d, u))), b = A.unit(A.add(m.a, A.scale(m.d, tail))); if (h[2] < 0.02) continue; const p = toPixel(b), q = toPixel(h); if (!p || !q) continue; const g = ink.createLinearGradient(p[0], p[1], q[0], q[1]); g.addColorStop(0, 'rgba(210,225,255,0)'); g.addColorStop(1, 'rgba(245,250,255,1)'); ink.globalAlpha = m.power * out; ink.strokeStyle = g; ink.lineWidth = 1 + 1.3 * m.power; ink.lineCap = 'round'; ink.beginPath(); ink.moveTo(p[0], p[1]); ink.lineTo(q[0], q[1]); ink.stroke(); }
  }

  // ---------- planet paths ----------
  const paths = { id: 'mars', from: 0, to: 0, points: [], stations: [], playing: false, back: null };
  const PATH_PAD = { mercury: 26, venus: 60, mars: 120, jupiter: 110, saturn: 110 };
  function startPath(id) {
    note('Working out the path of ' + T.TITLE[id] + '.'); const jd = state.mode === 'paths' ? A.jdFromMs(paths.back.t) : jdNow();
    run('path', (function* () {
      const st = yield* E.findStations(id, jd - 130, Math.min(A.jdFromMs(MAX_T) - 5, jd + 900)); let i = st.findIndex((x, k) => x.back && st[k + 1] && st[k + 1].jd > jd); if (i < 0) return null;
      const pad = PATH_PAD[id], a = Math.max(A.jdFromMs(MIN_T) + 2, st[i].jd - pad), b = Math.min(A.jdFromMs(MAX_T) - 2, st[i + 1].jd + pad), pts = [], n = 260;
      for (let k = 0; k <= n; k++) { const t = a + (b - a) * k / n, m = A.moment(t); pts.push({ jd: t, v: A.unit(A.geo(m, id).v) }); if (k % 8 === 0) yield; }
      return { a, b, pts, st: [st[i], st[i + 1]] };
    })(), (r) => {
      if (!r) { note('No turn of ' + T.TITLE[id] + ' could be found inside the years this page covers.'); return; }
      if (state.mode !== 'paths') paths.back = { t: state.t, live: state.live, az: view.az, alt: view.alt, fov: view.fov, rate: state.rate };
      Object.assign(paths, { id, from: r.a, to: r.b, points: r.pts, stations: r.st, playing: true }); state.mode = 'paths'; state.rate = 0; state.live = false; state.t = A.msFromJd(r.a); state.pick = null; state.track = false; pickLines();
      let c = [0, 0, 0]; for (const q of r.pts) c = A.add(c, q.v); c = A.unit(c); let ext = 0; for (const q of r.pts) ext = Math.max(ext, A.angle(c, q.v));
      const e = azAlt(A.mv(eclFrame, c)); move = null; view.az = e.az; view.alt = e.alt; const free = W > 820 && document.body.classList.contains('open') ? W - 372 : W; view.fov = A.clamp(4 * Math.atan(Math.sqrt(W * H) * Math.tan(ext / 2) / (0.78 * free / 2) / 2), 14 * D2R, 130 * D2R); adapt = null;
      $('paths').hidden = false; $('ribbonWrap').hidden = true; note(''); if (W <= 820 && state.tab) shut(); layout(); if (state.tab === 'paths') showTab('paths');
    });
  }
  function endPath() {
    stop('path'); if (state.mode !== 'paths') return; const b = paths.back; state.mode = 'sky'; state.t = b.t; state.live = b.live; state.rate = 1; state.pick = null; Object.assign(view, { az: b.az, alt: b.alt, fov: b.fov }); adapt = null; $('paths').hidden = true; $('ribbonWrap').hidden = false; R && R.setLines('path', new Float32Array(0)); layout(); if (state.tab === 'paths') showTab('paths');
  }
  function stepPath(dt) {
    if (state.mode !== 'paths') return; let jd = A.jdFromMs(state.t);
    if (paths.playing) { jd += (paths.to - paths.from) * dt / 26000; if (jd >= paths.to) { jd = paths.to; paths.playing = false; $('pathPlay').textContent = 'Play again'; } state.t = A.msFromJd(jd); }
    const d = [], back = paths.stations, P = paths.points; let last = null;
    for (const q of P) { if (last && last.jd < jd) { const end = q.jd <= jd ? q.v : A.unit(A.geo(scene.m, paths.id).v), rev = last.jd >= back[0].jd && last.jd < back[1].jd; d.push(...segment(last.v, end, 0, 0, rev ? [0.98, 0.60, 0.40] : [0.80, 0.86, 0.92], 0.95)); } last = q; }
    if (R) R.setLines('path', new Float32Array(d));
    $('pathDate').value = Math.round((jd - paths.from) / (paths.to - paths.from) * 1000); $('pathWhen').textContent = K.date('UTC', state.t); if (paths.playing) $('pathPlay').textContent = 'Pause';
  }
  function drawPathNotes() {
    if (state.mode !== 'paths') return; const jd = jdNow(); let lastM = -1;
    const at = (t) => { const f = (t - paths.from) / (paths.to - paths.from) * (paths.points.length - 1), i = A.clamp(Math.floor(f), 0, paths.points.length - 2), u = f - i; return A.unit(A.add(A.scale(paths.points[i].v, 1 - u), A.scale(paths.points[i + 1].v, u))); };
    paths.stations.forEach((q, i) => { if (q.jd > jd) return; const p = toPixel(seen(at(q.jd))); if (!p) return; let dy = -13; for (const o of paths.points) { if (Math.abs(o.jd - q.jd) < 20) continue; const w = toPixel(seen(o.v)); if (w && Math.abs(w[0] - p[0]) < 14) { if (w[1] < p[1]) dy = 25; break; } } label((i ? 'Goes on: ' : 'Turns back: ') + K.date('UTC', A.msFromJd(q.jd), false), p[0], p[1], 15.5, '520', 0.95, i ? 'left' : 'right', dy, 'st' + i, true); ink.globalAlpha = 0.95; ink.beginPath(); ink.arc(p[0], p[1], 3.2, 0, TAU); ink.fill(); });
    for (let t = paths.from; t <= Math.min(jd, paths.to); t += 1) { const w = K.wall('UTC', A.msFromJd(t)); if (w.day !== 1 || w.month === lastM) continue; lastM = w.month; const p = toPixel(seen(at(t))); if (!p) continue; ink.globalAlpha = 0.8; ink.beginPath(); ink.arc(p[0], p[1], 2, 0, TAU); ink.fill(); label(K.MONTHS[w.month - 1].slice(0, 3), p[0], p[1], 14.5, '430', 0.78, 'center', 18, 'mo' + t); }
  }

  // ---------- the ribbon of the night ----------
  let ribbonKey = '', ribbon = null, nightKey = '';
  function dirtyRibbon() { ribbonKey = ''; }
  function makeRibbon() {
    if ($('ribbon').clientWidth < 40) return;           // hidden behind the notebook on a phone
    const z = state.place.zone, w = K.wall(z, state.t), before = w.hour < 12, key = [state.place.name, w.year, w.month, w.day, before, state.dark, $('ribbon').clientWidth].join(); if (key === ribbonKey) return; ribbonKey = key;
    const noon = K.instant(z, w.year, w.month, w.day, 12, 0) - (before ? DAY : 0), nw = K.wall(z, noon), from = K.instant(z, nw.year, nw.month, nw.day, 12, 0), next = new Date(Date.UTC(nw.year, nw.month - 1, nw.day + 1)), to = K.instant(z, next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate(), 12, 0);
    const c = $('band'), cw = $('ribbon').clientWidth, ch = $('ribbon').clientHeight, d = Math.min(2, devicePixelRatio || 1); const g = c.getContext('2d');
    const r = ribbon = { from, to, cw }; const n = 96, place = state.place, zen = state.zenith;
    run('ribbon', (function* () {
      const cols = []; for (let i = 0; i <= n; i++) { const e = T.moment(A.jdFromMs(from + (to - from) * i / n), place, zen, 0); e.townAz = 0; const pick = [[55, 90], [18, 50], [2, 20]].map(([a, q]) => skyColour(a * D2R, e.sunAz + q * D2R, e)); const mean = Math.exp((Math.log(T.bright(PI / 2 - .01, 0, e)) + Math.log(T.bright(0.5, e.sunAz + PI / 2, e))) / 2), t = toneFor(mean); t[1] *= 1.7; cols.push({ c: pick.map((x) => 'rgb(' + screenColour(x, t).map((v) => Math.round(v * 255)).join() + ')'), moon: e.moonAlt, lit: e.moonFacts.lit, light: Air.lum(screenColour(pick[1], t)) > 0.5 }); if (i % 6 === 0) yield; }
      return cols;
    })(), (cols) => {
      if (ribbon !== r) return; const sw = cw / n; c.width = cw * d; c.height = ch * d; g.scale(d, d);
      const tiny = document.createElement('canvas'); tiny.width = n + 1; tiny.height = 4; const tg = tiny.getContext('2d'); cols.forEach((q, i) => [0, 1, 1, 2].forEach((k, y) => { tg.fillStyle = q.c[k]; tg.fillRect(i, y, 1, 1); })); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(tiny, 0.5, 0.5, n, 3, 0, 0, cw, ch);
      g.beginPath(); let on = false; cols.forEach((q, i) => { const y = ch * (0.96 - 0.84 * q.moon / (PI / 2)), x = i * sw; if (q.moon > 0) { if (on) g.lineTo(x, y); else g.moveTo(x, y); on = true; } else on = false; }); g.strokeStyle = 'rgba(255,250,235,' + (0.35 + 0.55 * cols[48].lit) + ')'; g.lineWidth = 1.6; g.stroke();
      g.font = '500 14px ' + FACE; g.textBaseline = 'bottom'; [[15, '3 pm'], [18, '6 pm'], [21, '9 pm'], [24, 'midnight'], [27, '3 am'], [30, '6 am'], [33, '9 am']].forEach(([h, t]) => { if (cw < 420 && h % 6) return; const dd = new Date(Date.UTC(nw.year, nw.month - 1, nw.day + (h >= 24 ? 1 : 0))), ms = K.instant(z, dd.getUTCFullYear(), dd.getUTCMonth() + 1, dd.getUTCDate(), h % 24, 0), x = (ms - from) / (to - from) * cw, k = cols[A.clamp(Math.round(x / cw * n), 0, n)]; g.fillStyle = k.light ? '#10151c' : '#fff'; g.shadowColor = k.light ? 'rgba(255,255,255,.6)' : 'rgba(0,0,0,.8)'; g.shadowBlur = 3; const tw = g.measureText(t).width; g.fillText(t, x - tw / 2, ch - 5); g.shadowBlur = 0; g.globalAlpha = 0.6; g.fillRect(x - 0.5, 0, 1, 5); g.globalAlpha = 1; });
    });
  }
  function moveHand() { if (!ribbon) return; const u = A.clamp((state.t - ribbon.from) / (ribbon.to - ribbon.from), 0, 1); $('hand').style.left = u * 100 + '%'; const el = $('ribbon'), w = K.wall(state.place.zone, state.t), v = w.hour * 60 + w.minute; if (el.getAttribute('aria-valuenow') !== String(v)) { el.setAttribute('aria-valuenow', v); el.setAttribute('aria-valuetext', K.timeOf(w.hour, w.minute)); } }

  // ---------- words over the sky ----------
  let topKey = '';
  function drawTop() {
    const z = state.place.zone, key = Math.floor(state.t / 60000) + state.place.name + state.mode + (state.rate > 100); if (key === topKey) return; topKey = key;
    if (state.mode === 'paths') { $('lead').textContent = T.TITLE[paths.id] + ' among the stars'; $('placeName').hidden = true; $('dateName').textContent = K.date('UTC', state.t); $('zoneName').textContent = 'The stars are held still, so only the planet moves. Orange: the backward part.'; return; }
    $('lead').textContent = 'The sky over'; $('placeName').hidden = false; $('placeName').textContent = state.place.name; $('dateName').textContent = K.longDate(z, state.t) + ', ' + K.time(z, state.t);
    $('zoneName').textContent = clockWords(z, state.t);
  }
  function clockWords(z, t) { // which clock is being shown
    const off = K.offsetText(z, t), nm = K.zoneName(z, t); if (typeof z !== 'string') return 'Clock: ' + off + ', from the longitude'; if (z === 'UTC') return 'Clock: UTC';
    return 'Clock: ' + (state.place.custom ? z.split('/').pop().replace(/_/g, ' ') : state.place.name) + ' time, ' + off + (/^(GMT|UTC)/.test(nm) ? '' : ' (' + nm + ')');
  }
  let glassKey = '';
  function drawGlass() { const f = view.fov / homeFov(), t = f > 0.62 ? '' : f > 0.2 ? 'A closer look' : f > 0.055 ? 'As through binoculars: fainter stars appear' : f > 0.012 ? 'As through a strong spotting scope' : 'As through a telescope'; if (t !== glassKey) { glassKey = t; $('glass').textContent = t; } }
  let msg = ''; function note(t) { msg = t; const b = document.querySelector('.busy'); if (b) b.textContent = t; }

  // ---------- light or dark page ----------
  function dress() {
    const day = state.mode === 'sky' && scene.env.sunAlt > -3 * D2R && !scene.env.total, b = document.body.classList; if (b.contains('day') !== day) { b.toggle('day', day); b.toggle('night', !day); }
    const up = view.alt + (H / 2) / kpx * 1.6, c = state.mode === 'paths' ? [0, 0, 0] : screenColour(skyColour(A.clamp(up, 0.1, 1.5), view.az, scene.env), scene.tone), lin = c.map((x) => Math.pow(x, 2.2)), light = Air.lum(lin) > 0.20; if (b.contains('lightsky') !== light) b.toggle('lightsky', light);
  }

  // ---------- the loop ----------
  let last = 0, spin = null, slow = 0, frames = 0, dpr2 = 1;
  function size() {
    W = innerWidth; H = innerHeight; const base = Math.min(2, devicePixelRatio || 1); dpr = Math.max(0.6, base * quality); dpr2 = base;
    const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } if (names.width !== Math.round(W * dpr2) || names.height !== Math.round(H * dpr2)) { names.width = Math.round(W * dpr2); names.height = Math.round(H * dpr2); }
    layout(); dirtyRibbon();
  }
  function layout() { // keep the middle of the view in the middle of the free part of the window
    keepOff = ['top', 'foot'].map((q) => { const r = $(q).getBoundingClientRect(); return [r.left - 4, r.top, q === 'top' ? Math.max(...[...$(q).children].map((c) => { const g = document.createRange(); g.selectNodeContents(c); return g.getBoundingClientRect().right; })) + 8 : r.right, r.bottom + 4]; });
    const phone = W <= 820, open = document.body.classList.contains('open'), foot = $('foot').getBoundingClientRect().height; document.documentElement.style.setProperty('--tabsH', (phone ? $('tabs').getBoundingClientRect().height + 8 + 12 : 0) + 'px');
    const pb = phone && open ? $('panel').getBoundingClientRect().height + 64 : foot; view.tx = !phone && open ? 186 : 0; view.ty = -pb / 2 * (phone ? 0.86 : 0.55);
  }
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(250, now - last || 16); last = now; if (document.hidden) return; frames++;
    if (state.live) { state.t = Date.now(); if (state.t > MAX_T) state.t = MAX_T; } else if (state.mode === 'sky' && state.rate) { state.t += dt * state.rate; if (playEnd && state.t >= playEnd) { state.t = playEnd; pausePlay(); } if (state.t > MAX_T) { state.t = MAX_T; pausePlay(); } }
    stepMove(dt); if (spin && !move) { view.az = A.mod(view.az + spin[0] * dt, TAU); view.alt = A.clamp(view.alt + spin[1] * dt, -25 * D2R, 89 * D2R); spin[0] *= Math.exp(-dt / 170); spin[1] *= Math.exp(-dt / 170); if (Math.hypot(...spin) < 1e-6) spin = null; }
    const ease = calm.matches ? 1 : 1 - Math.exp(-dt / 130); view.sx += (view.tx - view.sx) * ease; view.sy += (view.ty - view.sy) * ease;
    if (state.track && state.pick && scene && !move) { const v = vecOf(state.pick), q = v && azAlt(seen(v)); if (q && q.alt > -0.01) { view.az = q.az; view.alt = Math.min(q.alt, 88 * D2R); } }
    frameView(); build(now); stepPath(dt); stepMeteors(dt);
    const yr = A.yearFromJd(scene.jd); if (Math.abs(yr - starYear) > 2) { starYear = yr; C.place(stars, yr); if (R) { R.moveStars(); makeLines(); pickLines(); } }
    if (R) paint(now);
    drawNames(); drawTop(); drawGlass(); dress(); if (state.mode === 'sky') { makeRibbon(); moveHand(); }
    if (frames > 2) work(state.rate > 100 ? 4 : 8);
    if (frames % 12 === 0) refresh();
    // keep it smooth: draw fewer pixels if frames come late
    if (document.visibilityState === 'visible' && frames > 40) { slow = slow * 0.94 + dt * 0.06; if (slow > 27 && quality > 0.5) { quality *= 0.82; slow = 17; size(); } }
  }
  function paint(now) {
    if (Air.version() !== airVersion) { airVersion = Air.version(); R.uploadAir(); }
    const lf = leafNow(), lk = state.place.name + lf[1]; if (landKey !== lk && state.mode === 'sky') { landKey = lk; run('trees', R.setLand(land, lf[0]), () => {}); }
    const w = K.wall(state.place.zone, state.t), hour = w.hour + w.minute / 60, L = state.place.land, half = Math.max(W, H) / 2 / kpx;
    const lowest = view.alt - 2 * Math.atan((H / 2 + Math.abs(view.sy)) / kpx) - (view.fov > 90 * D2R ? 0.6 : half * 0.3);
    const gust = calm.matches ? 0 : 0.75 + 0.35 * Math.sin(now / 5300) + 0.2 * Math.sin(now / 1900);
    R.draw({ view: { cam, proj: [kpx / (W / 2), kpx / (H / 2), view.sx / (W / 2), -view.sy / (H / 2)], pixel: scene.pixel, lowest }, env: scene.env2, toSky: scene.toSky, tone: scene.tone, hue: scene.hue, dpr, time: now / 1000, gain: scene.gain, grow: scene.grow, snow: scene.snow, thaw: scene.thaw, white: scene.white, twinkle: scene.twinkle, faintest: scene.faintest, beta: scene.beta, wander: scene.wander, discs: scene.discs, wayStrength: scene.wayStrength, space: scene.space, landAlpha: scene.space ? 0 : 1,
      lines: [{ name: 'figs', width: 1.1, fade: true, alpha: state.lines ? (state.mode === 'paths' ? 0.24 : 0.30) : 0 }, { name: 'pick', width: 1.5, alpha: 0.62 * Math.max(0.25, scene.nightness) }, { name: 'path', width: 2.2, alpha: 1 }],
      snow: L === 'ice' || L === 'fir' ? 1 : 0, dry: L === 'green' ? (lf[1] === 'bare' ? 0.35 : 0.1) : L === 'dry' ? 0.5 : 0, wind: gust, hour, leafInk: lf[1] === 'gold' ? [0.16, 0.085, 0.02] : null, lampCount: { wild: 0, village: 58, town: 330, city: 700 }[state.dark], lampSize: state.dark === 'city' ? 0.8 : 1, train: train(now, hour) });
  }
  function train(now, hour) { // a late train crosses the valley now and then
    if (state.dark === 'wild' || calm.matches || ['ice', 'desert'].includes(state.place.land) || hour > 0.5 && hour < 5 || scene.env.sunAlt > -0.05) return null;
    const cyc = 210000, u = (now + 178000) % cyc / 42000; if (u > 1) return null; const a = land.townAz - 0.75 + u * 1.5, o = []; for (let i = 0; i < 11; i++) { const az = a - i * 0.0042, dim = 0.5 + 0.5 * Math.sin(az * 90); o.push({ az, alt: -0.62 + 0.10 * Math.sin(az * 4), size: i ? 0.42 : 0.62, a: 0.75 * Math.min(1, dim * 3) * Math.min(1, u * 12, (1 - u) * 12), c: i ? [1, 0.84, 0.56] : [1, 0.97, 0.9] }); } return o;
  }

  // ---------- play the night ----------
  let playEnd = 0;
  function togglePlay() { if (state.rate > 1) { pausePlay(); return; } const n = T.night(jdNow(), state.place), a = A.msFromJd(n.from), b = A.msFromJd(n.to); state.live = false; if (state.t < a || state.t > b - 60000) setTime(a); playEnd = b; state.rate = (b - a) / 60000; $('play').textContent = 'Pause'; $('play').setAttribute('aria-pressed', 'true'); }
  function pausePlay() { state.rate = 1; playEnd = 0; $('play').textContent = 'Play the night'; $('play').setAttribute('aria-pressed', 'false'); }
  function goTo(ms, id, fov) { pausePlay(); if (state.mode === 'paths') endPath(); setTime(ms); adapt = null; frameView(); build(performance.now()); if (id) focus(id, fov); }
  function focus(id, fov, keep) { // turn to face something, leaving the horizon in the picture when it is low
    state.pick = id; state.track = !!keep || !!fov && fov < 6 * D2R; if (R) pickLines(); const v = vecOf(id); if (!v) return; const q = azAlt(seen(v)); if (q.alt < -0.01) return false;
    const f = fov || Math.max(view.fov, 42 * D2R), half = 2 * Math.atan((H / 2 - Math.abs(view.ty)) / (Math.sqrt(W * H) / 2 / Math.tan(f / 4))) ; lookAt(q.az, fov && fov < 30 * D2R ? q.alt : Math.max(q.alt - half * 0.12, Math.min(q.alt, half - 7 * D2R)), Math.min(f, FOV_MAX)); return true;
  }

  // ---------- the notebook ----------
  const page = $('page'), panel = $('panel');
  const el = (tag, attrs, ...kids) => { const n = document.createElement(tag); for (const k in attrs || {}) { if (k === 'on') n.addEventListener('click', attrs.on); else if (attrs[k] !== null && attrs[k] !== undefined && attrs[k] !== false) n.setAttribute(k, attrs[k]); } for (const c of kids) if (c !== null && c !== undefined) n.append(c); return n; };
  function open(tab) { state.tab = tab; panel.hidden = false; document.body.classList.add('open'); document.querySelectorAll('#tabs button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tab === tab)); layout(); }
  function shut() { state.tab = null; panel.hidden = true; document.body.classList.remove('open'); document.querySelectorAll('#tabs button').forEach((b) => b.setAttribute('aria-pressed', 'false')); layout(); dirtyRibbon(); store.set('open', false); }
  function fill(...kids) { const cross = el('button', { class: 'close', type: 'button', 'aria-label': 'Close the notebook', on: () => { shut(); canvas.focus({ preventScroll: true }); } }); cross.innerHTML = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 3l12 12M15 3L3 15"/></svg>'; page.replaceChildren(cross, ...kids.filter(Boolean)); page.scrollTop = 0; }
  function showTab(tab) { ({ tonight: pageTonight, find: pageFind, moments: pageMoments, paths: pagePaths, place: pagePlace })[tab](); }

  let list = null;
  function nightNow() { // work the list out again when the night, the place or the darkness changes
    const z = state.place.zone, w = K.wall(z, state.t - 12 * 3600000), key = [state.place.name, state.place.lat, state.dark, w.year, w.month, w.day].join(); if (key === nightKey) return; nightKey = key; list = null;
    run('sights', T.sights(jdNow(), state.place, z, state.zenith, stars, land.townAz), (r) => { list = r; list.key = key; if (state.tab === 'tonight') pageTonight(); if (first) { first(r); first = null; } });
  }
  let first = null;
  function pageTonight() {
    open('tonight'); const z = state.place.zone, kids = [el('h2', {}, 'What you can see tonight')];
    if (!list) { fill(...kids, el('p', { class: 'soft' }, 'Reading the sky.')); return; }
    const n = list.night, a = A.msFromJd(n.from), b = A.msFromJd(n.to);
    const wa = K.wall(z, a), wb = K.wall(z, b); let s = n.never === 'sets' ? 'The Sun does not set here at this time of year.' : n.never === 'rises' ? 'The Sun does not rise here at this time of year.' : 'Night of ' + (wa.month === wb.month ? wa.day : K.date(z, a, false)) + ' to ' + K.date(z, b, false) + ', sunset ' + K.time(z, a) + ', sunrise ' + K.time(z, b) + '.';
    kids.push(el('p', { class: 'soft' }, s));
    const ol = el('ol', { class: 'sights' }); for (const it of list.items) ol.append(el('li', {}, el('button', { type: 'button', on: () => { goTo(A.msFromJd(it.jd), it.id === 'milkyway' ? null : it.id); if (it.id === 'milkyway') { state.pick = null; pickLines(); lookAt(it.az, Math.min(it.alt, 60 * D2R), 90 * D2R); } } }, el('strong', {}, T.cap(it.title)), it.text)));
    if (!list.items.length) kids.push(el('p', {}, n.never === 'sets' ? 'The sky stays too bright for stars. The Sun just circles above the horizon. Pick a date in winter from Moments.' : 'The sky stays too bright to see much.'));
    kids.push(ol); const lost = list.lost.map((q) => T.TITLE[q]); 
    kids.push(el('p', { class: 'note' }, 'A fist at arm\u2019s length covers about ten degrees of sky. Nine fists reach from the horizon to straight overhead.' + (lost.length && n.never !== 'sets' ? ' Not tonight: ' + T.list(lost) + ', too close to the Sun or hidden by its glare.' : '') + ' The list assumes a clear sky.'));
    fill(...kids);
  }

  function pageFind() {
    open('find'); const box = el('input', { type: 'search', placeholder: 'A star, planet or constellation', 'aria-label': 'Search the sky', autocomplete: 'off', spellcheck: 'false' }), out = el('ul', { class: 'things' });
    const all = [...bodyIds.map((id) => ({ id, name: T.cap(T.TITLE[id]).replace('The ', ''), kind: id === 'moon' ? 'moon' : id === 'sun' ? 'star' : 'planet' }))]; for (const i in stars.name) if (stars.mag[i] < 4.6) all.push({ id: 'star:' + i, name: stars.name[i], kind: 'star in ' + C.byCon[stars.cons[stars.con[i]]].name }); C.figures.forEach((f) => all.push({ id: 'figure:' + f.id, name: f.name, kind: f.meaning })); C.MIST.forEach((f) => all.push({ id: 'mist:' + f.id, name: f.name, kind: f.kind })); all.push({ id: 'milkyway', name: 'Milky Way', kind: 'our galaxy' });
    const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u00f8/g, 'o');
    const also = { 'pole star': 'Polaris', 'north star': 'Polaris', plough: 'Ursa Major', 'big dipper': 'Ursa Major', 'southern cross': 'Crux', 'seven sisters': 'Pleiades', 'alpha centauri': 'Rigil Kentaurus', 'evening star': 'Venus', 'morning star': 'Venus', teapot: 'Sagittarius', 'summer triangle': 'Vega', 'dog star': 'Sirius' };
    function draw() {
      const q = plain(box.value.trim()); let hit; if (!q) hit = all.filter((x) => bodyIds.includes(x.id) || ['Orion', 'Ursa Major', 'Cassiopeia', 'Crux', 'Scorpius', 'Sirius', 'Polaris', 'Betelgeuse', 'Vega', 'Pleiades', 'Andromeda Galaxy', 'Large Magellanic Cloud', 'Milky Way'].includes(x.name)); else { const al = Object.keys(also).filter((k) => k.startsWith(q)).map((k) => also[k]); hit = all.filter((x) => al.includes(x.name) || plain(x.name).includes(q) || plain(x.kind).includes(q)); hit.sort((a, b) => (plain(b.name).startsWith(q) - plain(a.name).startsWith(q)) || 0); }
      out.replaceChildren(...hit.slice(0, 40).map((x) => { const v = vecOf(x.id), s = azAlt(seen(v)); return el('li', {}, el('button', { type: 'button', on: () => find(x.id) }, x.name, el('span', {}, s.alt > 0.02 ? (dimmed(x.id, v) || 'up, ' + T.compass(s.az)) : 'below the horizon'))); })); if (!hit.length) out.append(el('li', { class: 'wait' }, 'Nothing by that name here. Try a planet, a bright star or a constellation.'));
    }
    box.addEventListener('input', draw); box.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const b = out.querySelector('button'); if (b) b.click(); } });
    const kids = [el('h2', {}, 'Find it for me'), el('p', { class: 'soft' }, 'Choose something and the view turns to it, or you learn when it rises.'), box, out, el('fieldset', {}, el('legend', {}, 'Written on the sky'), el('div', { class: 'choice' }, toggle('Lines', 'lines'), toggle('Names', 'labels')))]; draw(); fill(...kids);
  }
  // why a thing that is up cannot be seen just now, or nothing if it can
  function dimmed(id, v) { const k = id.split(':')[0]; if (id === 'sun' || id === 'moon' || id === 'milkyway' || k === 'figure' || k === 'shower' || magOf(id) > 50) return ''; if (visibleMag(magOf(id) + (k === 'mist' ? 1 : 0), seen(v)) - scene.gain >= 0) return ''; return magOf(id) > 5.6 ? 'up, but too faint' : 'up, but the sky is too bright'; }
  function toggle(text, key) { const b = el('button', { type: 'button', 'aria-pressed': state[key], on: () => { state[key] = !state[key]; b.setAttribute('aria-pressed', state[key]); store.set(key, state[key]); } }, text); return b; }
  function find(id) { if (state.mode === 'paths') endPath(); const v = vecOf(id), q = azAlt(seen(v)); if (q.alt > 0) focus(id, id.startsWith('mist:') ? 24 * D2R : undefined); else { state.pick = null; state.track = false; if (R) pickLines(); } card(id); }

  // the page about one thing
  function card(id) {
    const k = id.split(':'), z = state.place.zone, yr = A.yearFromJd(scene.jd); let c;
    if (id === 'moon') c = X.moon(scene.m, z, scene.env); else if (id === 'sun') c = X.sun(scene.m, scene.env); else if (bodyIds.includes(id)) c = X.planet(id, scene.m, z); else if (k[0] === 'star') c = X.star(stars, +k[1], yr); else if (k[0] === 'mist') c = X.mist(k[1], yr); else if (k[0] === 'figure') c = X.figure(k[1], stars); else if (k[0] === 'milkyway') c = X.milky(); else { const sh = E.SHOWERS.find((x) => x.name === k[1]); c = { title: 'The ' + sh.name, sub: 'A meteor shower', text: 'The meteors can appear anywhere, but their tracks all point back to this spot. They are crumbs of ' + sh.parent + ', hitting the air at ' + sh.speed + ' km a second.', rows: [] }; }
    open('card'); const place = el('p', { class: 'wherenow' }), acts = el('div', { class: 'row' }), dl = el('dl', { class: 'facts' }); for (const [a, b] of c.rows) dl.append(el('dt', {}, a), el('dd', {}, b));
    fill(el('h2', {}, c.title), el('p', { class: 'soft' }, c.sub + '.'), c.text ? el('p', {}, c.text) : null, place, acts, dl);
    const v = vecOf(id), s = azAlt(seen(v)), up = s.alt > 0.015, planetPath = ['mercury', 'venus', 'mars', 'jupiter', 'saturn'].includes(id);
    if (state.mode === 'paths') { place.hidden = true; return; }
    const hid = up ? dimmed(id, v) : '';
    place.textContent = up ? T.cap(T.where(s.alt, s.az)) + ' now' + (hid ? hid.slice(2) + ' to see it by eye.' : '.') : 'Below the horizon now.';
    if (up) { acts.append(el('button', { type: 'button', class: 'btn', on: () => { focus(id, undefined, true); } }, 'Keep it in view')); if (['moon', 'jupiter', 'saturn', 'venus', 'mars'].includes(id) || k[0] === 'mist') acts.append(el('button', { type: 'button', class: 'btn', on: () => { const r = id === 'moon' ? 1.6 * D2R : k[0] === 'mist' ? A.clamp(C.MIST.find((x) => x.id === k[1]).major / 60 * 4.5 * D2R, 4 * D2R, 50 * D2R) : { jupiter: 0.16, saturn: 0.055, venus: 0.05, mars: 0.045 }[id] * D2R; focus(id, r, true); } }, 'Zoom in')); }
    if (planetPath) acts.append(el('button', { type: 'button', class: 'btn', on: () => { startPath(id); pagePaths(); } }, 'Show its path'));
    // rising and setting, worked out in slices
    const arg = bodyArg(id), jd = scene.jd, ob = state.place;
    run('rise', (function* () { const h = id === 'sun' || id === 'moon' ? undefined : -0.567 * D2R, out = []; for (let i = 0; i < 6; i++) { out.push(...A.crossings(ob, arg, jd + i * 0.18, jd + (i + 1) * 0.18, h, 18)); yield; } return out; })(), (r) => {
      if (!place.isConnected) return; const nx = r.find((q) => q.up !== up) || r[0]; const at = (q) => K.time(z, A.msFromJd(q.jd)), sm = (q) => K.wall(z, A.msFromJd(q.jd)).day === K.wall(z, state.t).day ? '' : ' tomorrow';
      if (up) place.append(nx ? ' It sets at ' + at(nx) + sm(nx) + '.' : ' It never sets here' + (bodyIds.includes(id) ? ' today.' : '.'));
      else if (nx) { place.textContent = 'Below the horizon now. It rises at ' + at(nx) + sm(nx) + ' in the ' + T.compass(A.altitudeAt(nx.jd, ob, arg).az) + '.'; acts.prepend(el('button', { type: 'button', class: 'btn main', on: () => goWhenUp(id, nx.jd) }, 'Go to when it is up')); }
      else { place.textContent = bodyIds.includes(id) ? 'It does not rise here today.' : 'It never rises here. You would have to travel ' + (arg[2] > 0 ? 'north' : 'south') + ' to see it.'; if (typeof arg !== 'string') { const far = (p) => { const a = Math.cos((p.lon - ob.lon) * D2R) * Math.cos(p.lat * D2R) * Math.cos(ob.lat * D2R) + Math.sin(p.lat * D2R) * Math.sin(ob.lat * D2R); return -a; }, dec = Math.asin(arg[2]) * R2D, there = PLACES.filter((p) => 90 - Math.abs(p.lat - dec) > 30 && Math.abs(p.lat) < 60).sort((a, b) => far(a) - far(b))[0]; if (there) acts.append(el('button', { type: 'button', class: 'btn main', on: () => { setPlace(there); const t = A.crossings(there, arg, jdNow(), jdNow() + 1.05, -0.567 * D2R, 18).find((q) => q.up); goWhenUp(id, t ? t.jd : jdNow()); } }, 'See it from ' + there.name)); } }
    });
  }
  function goWhenUp(id, rise) { // a moment when it is well up and, if it can be, the sky is dark
    const arg = bodyArg(id), ob = state.place; let best = null; for (let i = 1; i <= 100; i++) { const jd = rise + i / 96, e = T.moment(jd, ob, state.zenith, land.townAz), s = typeof arg === 'string' ? A.see(e.p, arg) : A.altAzOf(e.p, A.starApparent(e.m, arg)); if (s.alt < 0.05) { if (best) break; continue; } const g = id === 'moon' || id === 'sun' ? 3 : T.margin(magOf(id), A.lift(s.alt), s.az, e), sc = Math.min(1, s.alt / 0.5) + Math.min(2, Math.max(-3, g)) - i * 0.004; if (!best || sc > best.sc) best = { sc, jd }; }
    goTo(A.msFromJd(best ? best.jd : rise + 0.04), id); card(id);
  }

  // ---------- moments ----------
  function pageMoments() {
    open('moments'); const w = K.wall(state.place.zone, state.t), two = (n) => String(n).padStart(2, '0');
    const d = el('input', { type: 'date', min: A.YEAR_MIN + '-01-01', max: A.YEAR_MAX + '-12-31', value: w.year + '-' + two(w.month) + '-' + two(w.day) }), t = el('input', { type: 'time', value: two(w.hour) + ':' + two(w.minute) }), ans = el('div', { 'aria-live': 'polite' }), err = el('p', { class: 'soft', role: 'status' });
    const showDate = () => { const q = K.wall(state.place.zone, state.t); d.value = String(q.year).padStart(4, '0') + '-' + two(q.month) + '-' + two(q.day); t.value = two(q.hour) + ':' + two(q.minute); };
    const go = () => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d.value), h = /^(\d\d):(\d\d)/.exec(t.value || '21:00'); if (!m || +m[1] < A.YEAR_MIN || +m[1] > A.YEAR_MAX) { err.textContent = 'Please choose a date between the years ' + A.YEAR_MIN + ' and ' + A.YEAR_MAX + '.'; return; } err.textContent = ''; goTo(K.instant(state.place.zone, +m[1], +m[2], +m[3], +h[1], +h[2])); };
    const ask = (name, gen, say) => el('li', {}, el('button', { type: 'button', on: () => { if (state.mode === 'paths') endPath(); ans.replaceChildren(el('p', { class: 'busy' }, 'Searching ahead.')); ans.scrollIntoView({ block: 'nearest' }); run('moment', gen(), (r) => { const a = say(r); ans.replaceChildren(el('div', { class: 'answer' }, el('strong', {}, a[0]), a[1])); ans.scrollIntoView({ block: 'nearest' }); if (a[2]) { goTo(A.msFromJd(a[2]), a[3], a[4]); showDate(); } }, (jd) => { const b = ans.querySelector('.busy'); if (b && jd) b.textContent = 'Searching ahead. Reached ' + Math.floor(A.yearFromJd(jd)) + '.'; }); } }, name));
    const z = () => state.place.zone, day = (jd) => K.longDate(z(), A.msFromJd(jd)), tm = (jd) => K.time(z(), A.msFromJd(jd)), here = state.place.custom ? 'this spot' : state.place.name, jd0 = () => jdNow() + 0.04, none = ['Nothing found', 'There is none from here before the year ' + (A.YEAR_MAX + 1) + ', where this page stops.'];
    const once = (f) => function* () { yield; return f(); };
    const items = [
      ask('Next full Moon', once(() => E.nextPhase(jd0(), 0.5)), (r) => { const n = nearNight(r); return [day(r), 'The Moon is exactly full at ' + tm(r) + '.' + (Math.abs(n - r) > 0.02 ? ' It is ' + (A.altitudeAt(r, state.place, 'moon').alt < 0 ? 'below the horizon' : 'daytime') + ' here just then, so this is the nearest night hour, ' + tm(n) + '.' : ''), n, 'moon']; }),
      ask('Next eclipse of the Moon', () => E.findLunarEclipse(jd0(), state.place), (r) => r ? [day(r.best.jd), (r.kind === 'total' ? 'A total eclipse. The Moon is wholly in shadow from ' + tm(r.total[0]) + ' to ' + tm(r.total[1]) + '.' : 'A partial eclipse. At most ' + Math.round(r.magnitude * 100) + '% of the Moon\u2019s width is in shadow.') + ' Seen from ' + here + ', the best moment is ' + tm(r.best.jd) + ', ' + T.where(A.lift(r.best.alt), r.best.az) + '. The faint eclipses that only graze the outer shadow are left out.', r.best.jd, 'moon', 9 * D2R] : none),
      ask('Next eclipse of the Sun', () => E.findSolarEclipse(jd0(), state.place, 'any'), sunSay), ask('Next total eclipse of the Sun right here', () => E.findSolarEclipse(jd0(), state.place, 'total'), sunSay),
      ask('Next time two planets are close', () => E.findClosePair(jd0(), state.place, 3), (r) => r ? [day(r.best.jd), T.cap(T.TITLE[r.a]) + ' and ' + T.TITLE[r.b] + ' are ' + T.apart(r.best.sep) + ' apart, at ' + (r.best.sep * R2D).toFixed(1) + ' degrees. Look at ' + tm(r.best.jd) + ', ' + T.where(A.lift(r.best.alt), r.best.az) + '.', r.best.jd, r.a, 24 * D2R] : none),
      ask('Best night for shooting stars', () => E.findMeteorNight(jd0(), state.place, state.zenith), (r) => { if (!r) return ['Not for these years', 'Meteor showers drift and change, so this page only predicts them from 1950 to 2100.']; const b = r.best, moon = b.moonLit < 0.12 ? 'The Moon is a thin crescent or new, so the sky is dark.' : b.moonAlt < 0 ? 'The Moon is ' + Math.round(b.moonLit * 100) + '% lit but below the horizon at the best hour.' : 'The Moon is ' + Math.round(b.moonLit * 100) + '% lit and up, which spoils it: without the Moon it would be about ' + T.roundRate(b.noMoon) + '.'; return ['The ' + b.shower.name + ', ' + day(b.jd), 'The best of the coming year from ' + here + '. Expect about ' + T.roundRate(b.rate) + ' an hour around ' + K.time(z(), A.msFromJd(b.jd), 5) + ', with an open view of the sky. ' + moon + ' Meteors cross the picture as often as they would in life.', b.jd, 'shower:' + b.shower.name, 90 * D2R]; }),
      ask('Next equinox or solstice', once(() => { const a = [0, 1, 2, 3].map((q) => ({ q, jd: E.nextSeason(jd0(), q) })).sort((x, y) => x.jd - y.jd)[0]; return a; }), (r) => [day(r.jd), ['The March equinox: day and night are almost equal everywhere.', 'The June solstice: the longest day in the north, the shortest in the south.', 'The September equinox: day and night are almost equal everywhere.', 'The December solstice: the shortest day in the north, the longest in the south.'][r.q] + ' It falls at ' + tm(r.jd) + '.', r.jd])];
    fill(el('h2', {}, 'Moments'), el('p', { class: 'soft' }, 'Each one is worked out for ' + here + ', starting from the date shown.'), el('ul', { class: 'things' }, ...items), ans, el('h3', {}, 'A date of your own'), el('div', { class: 'pair' }, el('label', { class: 'field' }, 'Date', d), el('label', { class: 'field' }, 'Time', t)), el('div', { class: 'row' }, el('button', { type: 'button', class: 'btn main', on: go }, 'Go there')), err, el('p', { class: 'note' }, 'Any date from ' + A.YEAR_MIN + ' to ' + A.YEAR_MAX + '. Far from today the slowing of the Earth is not known exactly, so eclipse times drift by up to a few minutes by the last century.'));
  }
  function sunSay(r) {
    if (!r) return ['None before 2401', 'No eclipse of that kind is visible from here before the end of the year ' + A.YEAR_MAX + ', where this page stops.']; const z = state.place.zone, tm = (jd) => K.time(z, A.msFromJd(jd)), b = r.best, full = r.kind === 'total' && b.covered >= 0.9999, len = r.middle ? Math.round((r.middle[1] - r.middle[0]) * 86400) : 0, ls = len >= 60 ? Math.floor(len / 60) + ' min ' + len % 60 + ' s' : len + ' seconds', pc = Math.min(99, Math.floor(b.covered * 100));
    return [K.longDate(z, A.msFromJd(b.jd)), (full ? 'A total eclipse. The Sun is wholly covered for ' + ls + ', from ' + K.time(z, A.msFromJd(r.middle[0])) + '.' : r.kind === 'ring' && Math.abs(b.jd - r.jd) < 0.01 ? 'A ring eclipse: for ' + ls + ' a bright ring is left around the Moon.' : 'A partial eclipse here. At most ' + pc + '% of the Sun\u2019s face is covered.') + ' It runs from ' + tm(r.partial[0]) + ' to ' + tm(r.partial[1]) + (full && Math.abs(b.jd - r.jd) < 0.01 ? '' : ', at its best at ' + tm(b.jd)) + ', ' + T.where(A.lift(b.alt), b.az) + '. Outside, use eclipse glasses' + (full ? ' until the moment it is wholly covered.' : ' the whole time.'), b.jd, 'sun', full ? 16 * D2R : 7 * D2R];
  }
  function nearNight(jd) { let best = null; for (let i = -48; i <= 48; i++) { const t = jd + i / 96, m = A.moment(t), p = A.place(m, state.place), s = A.see(p, 'sun').alt, l = A.see(p, 'moon').alt; if (s < -8 * D2R && l > 14 * D2R || i === 0 && s < -4 * D2R && l > 0.03) { if (!best || Math.abs(i) < best.i) best = { i: Math.abs(i), t }; } } return best ? best.t : jd; }

  // ---------- paths page ----------
  function pagePaths() {
    open('paths'); const id = state.mode === 'paths' ? paths.id : null, names2 = ['mercury', 'venus', 'mars', 'jupiter', 'saturn'];
    const kids = [el('h2', {}, 'How the planets wander'), el('p', { class: 'soft' }, 'Hold the stars still, let the months run, and a planet draws a loop.'), el('div', { class: 'choice', style: 'margin:14px 0 4px' }, ...names2.map((q) => el('button', { type: 'button', 'aria-pressed': q === id, on: () => startPath(q) }, T.TITLE[q])))];
    kids.push(el('p', { class: 'busy', role: 'status', style: 'min-height:0;margin:10px 0 0' }, msg));
    if (!id) kids.push(el('p', {}, 'The word planet comes from the Greek for wanderer. Night by night they creep along among the stars, mostly eastwards, but now and then each one stops, goes back for some weeks and starts again.'), el('p', {}, 'Choose one to see its next turn. Mars is a good one to start with: its loop is wide, and it shines brightest just as it runs backwards.'));
    if (id) { const n = T.TITLE[id], z = 'UTC', d = (q) => K.date(z, A.msFromJd(q.jd)), inner = id === 'mercury' || id === 'venus'; kids.push(el('h3', {}, 'Why it turns back'), el('p', {}, inner ? n + ' runs round the Sun on a track inside ours, and every so often it laps us. As it sweeps past it seems to stop, slide backwards against the far stars and go on again, though it never really turns.' : 'The Earth runs round the Sun on a track inside that of ' + n + ', and faster, so we keep overtaking it. While we pass, ' + n + ' seems to stop and slide backwards against the far stars, just as a slower car seems to drift back when you overtake it.'), el('p', {}, 'This time ' + n + ' turns back on ' + d(paths.stations[0]) + ' and goes on from ' + d(paths.stations[1]) + '. The backward part is drawn in orange.')); }
    fill(...kids);
  }

  // ---------- place page ----------
  function pagePlace() {
    open('place'); const box = el('input', { type: 'search', placeholder: 'A city', 'aria-label': 'Search the cities', autocomplete: 'off', spellcheck: 'false' }), out = el('ul', { class: 'things' }), plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u00f8/g, 'o');
    const go = (p) => { const keepNight = state.live; setPlace(p); if (state.mode === 'paths') endPath(); if (keepNight) openTonight(); else { build(performance.now()); faceBest(); } pagePlace(); };
    function draw() { const q = plain(box.value.trim()), hit = q ? PLACES.filter((p) => plain(p.name).includes(q) || plain(p.country).includes(q)) : PLACES; out.replaceChildren(...hit.map((p) => el('li', {}, el('button', { type: 'button', 'aria-current': p.name === state.place.name || null, on: () => go(p) }, p.name, el('span', {}, p.country))))); if (!hit.length) out.append(el('li', { class: 'wait' }, 'Not on this list. Type its latitude and longitude below.')); }
    box.addEventListener('input', draw); box.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const b = out.querySelector('button'); if (b) b.click(); } });
    const la = el('input', { type: 'number', min: -89.9, max: 89.9, step: 'any', value: state.place.lat }), lo = el('input', { type: 'number', min: -180, max: 180, step: 'any', value: state.place.lon }), zs = el('select', {}), err = el('p', { class: 'soft', role: 'status' }); const mine = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    [['', 'From the longitude'], ['UTC', 'UTC']].concat(mine !== 'UTC' ? [[mine, 'This device: ' + mine.replace(/_/g, ' ')]] : []).concat((() => { try { return Intl.supportedValuesOf('timeZone').map((q) => [q, q.replace(/_/g, ' ')]); } catch (e) { return PLACES.map((p) => [p.zone, p.zone]); } })()).forEach(([v, t]) => zs.append(el('option', { value: v }, t)));
    const use = () => { const a = parseFloat(la.value), b = parseFloat(lo.value); if (!(Math.abs(a) <= 89.9 && b >= -180 && b <= 180)) { err.textContent = 'Latitude runs from \u221289.9 to 89.9 (at the poles themselves every direction is the same) and longitude from \u2212180 to 180. South and west are negative.'; return; } go(customPlace(a, b, zs.value || null)); };
    const darks = [['city', 'City'], ['town', 'Town'], ['village', 'Village'], ['wild', 'Wilderness']], dsay = { city: 'A few dozen stars, planets and the Moon.', town: 'The main constellations. No Milky Way.', village: 'Over a thousand stars and a pale Milky Way.', wild: 'As dark as the Earth gets.' }, dp = el('p', { class: 'soft', style: 'margin-top:7px' }, dsay[state.dark]);
    const dk = el('div', { class: 'choice' }, ...darks.map(([k, t]) => el('button', { type: 'button', 'data-k': k, 'aria-pressed': state.dark === k, on: () => { setDark(k); dk.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === k)); dp.textContent = dsay[k]; } }, t)));
    draw(); out.style.cssText = 'max-height:250px;overflow-y:auto;overscroll-behavior:contain;border-bottom:1px solid var(--rule)';
    const about = el('details', { class: 'note' }, el('summary', { style: 'min-height:44px;cursor:pointer;font-weight:600;color:var(--ink);padding-top:9px' }, 'How true is this?')); about.append(...truth());
    fill(el('h2', {}, 'Where you stand'), box, out, el('fieldset', {}, el('legend', {}, 'How dark is it there?'), dk, dp), el('h3', {}, 'Anywhere else'), el('div', { class: 'pair' }, el('label', { class: 'field' }, 'Latitude', la), el('label', { class: 'field' }, 'Longitude', lo)), el('label', { class: 'field' }, 'Clock', zs), el('div', { class: 'row' }, el('button', { type: 'button', class: 'btn main', on: use }, 'Stand here')), err, about);
  }
  function truth() {
    const p = (...t) => el('p', {}, ...t), a = (u, t) => el('a', { href: u, target: '_blank', rel: 'noopener' }, t);
    return [p('The Sun, Moon and planets are worked out on this page. Checked against the positions of NASA\u2019s Jet Propulsion Laboratory from 1900 to 2050, the Moon is right to within 5 arcseconds and the planets to within 3. That is more than ten times finer than the eye can see. The years offered are 1600 to 2400; near the ends of that span the Moon may be off by up to 10 arcseconds, and the clock by some minutes, because nobody can foretell exactly how the turning of the Earth will slow.'),
      p('The brightness of the sky comes from a model of sunlight and moonlight in clear air, matched to measured twilight. How many stars are left over follows from it. Clouds, the space station and other satellites are not shown. The hill, the trees and the lights in the valley are invented.'),
      p('The Moon\u2019s seas are painted at their real places; its smallest craters are made up. The corona round an eclipsed Sun is a painting: its real shape cannot be known ahead.'),
      p('Stars: ', a('https://github.com/astronexus/HYG-Database', 'HYG database v4.1'), ' by David Nash, ', a('https://creativecommons.org/licenses/by-sa/4.0/', 'CC BY-SA 4.0'), ', cut at magnitude 8 and packed. ' + X.comma(stars.n) + ' stars.'),
      p('Constellation lines and Milky Way outlines: ', a('https://github.com/ofrohn/d3-celestial', 'd3-celestial'), ', \u00a9 2015 Olaf Frohn, BSD licence. The outlines are Jose R. Vieira\u2019s Milky Way Outline Catalog; the fine mottling comes from the density of the real stars. The star and Milky Way files here are shared under CC BY-SA 4.0.'),
      p('Planets: VSOP87 (Bretagnon and Francou). Moon: ELP/MPP02 (Chapront and Francou). The shortened number tables were taken from the astronomia package (MIT licence). Planet brightness: Mallama and Hilton. Meteor showers: International Meteor Organization. Lettering: Ysabeau Office by Christian Thalmann, Open Font License.')];
  }

  // ---------- opening ----------
  function pickTonight() { // now if it is dark here, or this evening once the first stars are out
    const now = Date.now(), jd = A.jdFromMs(now), s = A.altitudeAt(jd, state.place, 'sun').alt; if (s < -8 * D2R) setTime(now, true); else { const c = A.crossings(state.place, 'sun', jd, jd + 1, -9.5 * D2R, 15).find((q) => !q.up); if (c) setTime(A.msFromJd(c.jd)); else setTime(now, true); }
  }
  function openTonight() {
    pausePlay(); pickTonight(); adapt = null; frameView(); build(performance.now()); faceBest();
  }
  function faceBest() { // the brightest planet that is up, or Orion or the Cross, or the Moon
    let best = null; for (const id of ['venus', 'jupiter', 'saturn', 'mars']) { const q = azAlt(seen(vecOf(id))); if (q.alt < 7 * D2R || visibleMag(magOf(id), seen(vecOf(id))) < 0.5) continue; const s = -magOf(id) + 3 * Math.min(1, q.alt / 0.5); if (!best || s > best.s) best = { s, q }; }
    if (!best) for (const id of ['figure:Ori', 'figure:Cru', 'figure:Sco', 'figure:UMa', 'moon']) { const q = azAlt(seen(vecOf(id))); if (q.alt > 12 * D2R && scene.nightness > 0.2) { best = { q }; break; } }
    const q = best ? best.q : { az: state.place.lat >= 0 ? PI : 0, alt: 0.4 }; move = null; spin = null; view.az = q.az; view.fov = homeFov(); view.alt = A.clamp(q.alt * 0.55 + 9 * D2R, 17 * D2R, 34 * D2R); if (W < H) { view.alt = A.clamp(q.alt * 0.6 + 8 * D2R, 20 * D2R, 42 * D2R); view.fov = 82 * D2R; }
  }

  // ---------- hands ----------
  const touch = new Map(); let pinch = null, downAt = null;
  const turn = (dx, dy) => { const k = 2 / kpx, c = Math.max(0.12, Math.cos(view.alt)); return [-dx * k / c, dy * k]; };
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); touch.set(e.pointerId, [e.clientX, e.clientY]); move = null; spin = null; if (touch.size === 1) downAt = { x: e.clientX, y: e.clientY, t: performance.now(), far: 0, v: [0, 0], last: performance.now() }; if (touch.size === 2) { const [a, b] = [...touch.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), fov: view.fov, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; if (downAt) downAt.far = 99; } });
  canvas.addEventListener('pointermove', (e) => {
    const p = touch.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; touch.set(e.pointerId, [e.clientX, e.clientY]);
    if (touch.size === 1 && downAt) { downAt.far = Math.max(downAt.far, Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y)); if (downAt.far < 5) return; state.track = false; canvas.classList.add('dragging'); const [a, b] = turn(dx, dy); view.az = A.mod(view.az + a, TAU); view.alt = A.clamp(view.alt + b, -25 * D2R, 89 * D2R); const n = performance.now(), q = Math.max(4, n - downAt.last); downAt.last = n; downAt.v = [downAt.v[0] * 0.6 + a / q * 0.4, downAt.v[1] * 0.6 + b / q * 0.4]; }
    else if (touch.size === 2 && pinch) { const [a, b] = [...touch.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], t = turn(m[0] - pinch.m[0], m[1] - pinch.m[1]); pinch.m = m; view.az = A.mod(view.az + t[0], TAU); view.alt = A.clamp(view.alt + t[1], -25 * D2R, 89 * D2R); zoomTo(pinch.fov * pinch.d / Math.max(20, d), m[0], m[1]); }
  });
  const lift = (e) => {
    if (!touch.has(e.pointerId)) return; touch.delete(e.pointerId); canvas.classList.remove('dragging'); if (touch.size < 2) pinch = null; if (touch.size) { const q = [...touch.values()][0]; downAt = { x: q[0], y: q[1], t: 0, far: 99, v: [0, 0], last: performance.now() }; return; }
    if (downAt && e.type === 'pointerup') { if (downAt.far < 6) tap(e.clientX, e.clientY); else if (performance.now() - downAt.last < 60 && !calm.matches) spin = downAt.v.slice(); } downAt = null;
  };
  canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
  function zoomTo(fov, x, y) { fov = A.clamp(fov, FOV_MIN, FOV_MAX); const a = azAlt(fromPixel(x, y)); view.fov = fov; frameView(); const b = azAlt(fromPixel(x, y)); if (!state.track && Math.abs(view.alt) < 80 * D2R) { let d = A.mod(a.az - b.az + PI, TAU) - PI; if (Math.abs(d) < 0.6) view.az = A.mod(view.az + d, TAU); view.alt = A.clamp(view.alt + a.alt - b.alt, -25 * D2R, 89 * D2R); frameView(); } }
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); move = null; spin = null; zoomTo(view.fov * Math.exp(A.clamp(e.deltaY * (e.deltaMode ? 24 : 1), -240, 240) * 0.0017), e.clientX, e.clientY); }, { passive: false });
  function tap(x, y) { const id = pickAt(x, y); if (id) { state.pick = id; state.track = false; if (R) pickLines(); card(id); } else { state.pick = null; state.track = false; if (R) pickLines(); if (state.tab === 'card') pageTonight(); } }
  canvas.addEventListener('keydown', (e) => { const k = e.key, s = view.fov * 0.09; let used = true; if (k === 'ArrowLeft') { state.track = false; view.az = A.mod(view.az - s / Math.max(0.2, Math.cos(view.alt)), TAU); } else if (k === 'ArrowRight') { state.track = false; view.az = A.mod(view.az + s / Math.max(0.2, Math.cos(view.alt)), TAU); } else if (k === 'ArrowUp') { state.track = false; view.alt = Math.min(89 * D2R, view.alt + s); } else if (k === 'ArrowDown') { state.track = false; view.alt = Math.max(-25 * D2R, view.alt - s); } else if (k === '+' || k === '=') zoomTo(view.fov / 1.2, W / 2 + view.sx, H / 2 + view.sy); else if (k === '-' || k === '_') zoomTo(view.fov * 1.2, W / 2 + view.sx, H / 2 + view.sy); else if (k === 'Enter') tap(W / 2 + view.sx, H / 2 + view.sy); else if (k === ' ') togglePlay(); else used = false; if (used) { e.preventDefault(); if (k !== 'Enter' && k !== ' ') { move = null; spin = null; } } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && state.tab) { shut(); canvas.focus({ preventScroll: true }); } });
  panel.addEventListener('pointermove', (e) => { const r = panel.getBoundingClientRect(); panel.style.setProperty('--tx', (e.clientX - r.left) + 'px'); panel.style.setProperty('--ty', (e.clientY - r.top) + 'px'); });

  const rib = $('ribbon'); const scrub = (e) => { const r = rib.getBoundingClientRect(), u = A.clamp((e.clientX - r.left) / r.width, 0, 1); if (!ribbon) return; pausePlay(); state.live = false; state.t = A.clamp(ribbon.from + (ribbon.to - ribbon.from) * Math.min(u, 0.99999), MIN_T, MAX_T); };
  rib.addEventListener('pointerdown', (e) => { rib.setPointerCapture(e.pointerId); rib.dataset.on = '1'; scrub(e); }); rib.addEventListener('pointermove', (e) => { if (rib.dataset.on) scrub(e); }); ['pointerup', 'pointercancel'].forEach((n) => rib.addEventListener(n, () => { delete rib.dataset.on; }));
  rib.addEventListener('keydown', (e) => { const d = { ArrowLeft: -10, ArrowRight: 10, ArrowDown: -10, ArrowUp: 10, PageUp: 60, PageDown: -60 }[e.key]; if (!d) return; e.preventDefault(); pausePlay(); state.live = false; state.t = A.clamp(state.t + d * 60000, MIN_T, MAX_T); });
  const stepDay = (n) => { const z = state.place.zone, w = K.wall(z, state.t), d = new Date(Date.UTC(w.year, w.month - 1, w.day + n)); pausePlay(); setTime(K.instant(z, d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), w.hour, w.minute, w.second)); };
  $('play').addEventListener('click', togglePlay); $('before').addEventListener('click', () => stepDay(-1)); $('after').addEventListener('click', () => stepDay(1)); $('now').addEventListener('click', () => { pausePlay(); setTime(Date.now(), true); });
  $('placeName').addEventListener('click', pagePlace); $('dateName').addEventListener('click', () => { if (state.mode === 'sky') pageMoments(); });
  $('pathPlay').addEventListener('click', () => { if (paths.playing) { paths.playing = false; $('pathPlay').textContent = 'Play'; } else { if (jdNow() >= paths.to - 0.5) state.t = A.msFromJd(paths.from); paths.playing = true; } }); $('pathEnd').addEventListener('click', endPath);
  $('pathDate').addEventListener('input', (e) => { paths.playing = false; $('pathPlay').textContent = 'Play'; state.t = A.msFromJd(paths.from + (paths.to - paths.from) * e.target.value / 1000); });
  document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => { if (state.tab === b.dataset.tab) shut(); else { store.set('open', true); showTab(b.dataset.tab); page.focus({ preventScroll: true }); } }));
  addEventListener('resize', size); if (window.ResizeObserver) new ResizeObserver(() => layout()).observe($('foot'));
  function uploadSky() {
    R.setStars(stars);
    R.setMist(C.MIST);
    makeLines();
    pickLines();
    run('face', MoonFace.paint(1024, 512), data => { if (R) R.moonFace(data, 1024, 512); });
  }
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    stop('trees');
    stop('face');
    R = null;
    note('Waiting for the sky to return.');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    try {
      R = Render.create(canvas);
      if (!R) throw new Error('WebGL unavailable');
      landKey = '';
      airVersion = -1;
      size();
      uploadSky();
      note('');
    } catch {
      R = null;
      note('Please reload to draw the sky again.');
    }
  });

  function refresh() { if (state.mode === 'sky' && state.rate < 100) nightNow(); }

  // ---------- go ----------
  function* begin() { // in small steps, so the first picture comes without the page freezing
    const p = store.get('place'), d = store.get('dark'); if (d && Air.PLACES[d]) { state.dark = d; state.zenith = Air.PLACES[d]; } for (const k of ['lines', 'labels']) if (store.get(k) === false) state[k] = false;
    const known = typeof p === 'string' && PLACES.find((q) => q.name === p); let custom = null; try { if (p && typeof p === 'object' && isFinite(p.lat) && isFinite(p.lon)) { custom = customPlace(p.lat, p.lon, p.zone); K.offset(custom.zone, Date.now()); } } catch (e) { custom = null; }
    setPlace(known || custom || PLACES[0], true); $('placeName').textContent = state.place.name; size(); frameView(); yield;
    yield* Air.prepare(); pickTonight(); yield;
    for (const id of ['sun', 'moon']) { const a = A.altitudeAt(jdNow(), state.place, id).alt; if (a > -20 * D2R) { Air.need([a]); yield; } }
    adapt = null; frameView(); build(performance.now()); yield; faceBest(); yield;
    if (R) { uploadSky(); } else { $('glass').textContent = failed; $('glass').style.display = 'block'; }
    run('air', (function* () { while (!Air.buildSome(3)) yield; })(), () => {});
    yield; if (W > 820 && store.get('open') !== false) pageTonight(); view.sx = view.tx; view.sy = view.ty; nightNow();
  }
  (function boot(steps) {
    const next = () => { const t = performance.now(); let r; do r = steps.next(); while (!r.done && performance.now() - t < 12); if (!r.done) return setTimeout(next, 0); document.body.inert = false; document.body.classList.remove('waking'); expose(); requestAnimationFrame(frame); };
    document.body.inert = true; setTimeout(next, 0);
  })(begin());
  function expose() { // a handle for checking the page from outside
  window.NightSky = { state, view, goTo: (iso, id, fov) => goTo(Date.parse(iso), id, fov && fov * D2R), setPlace: (n) => { setPlace(PLACES.find((p) => p.name === n)); }, setDark, lookAt: (az, alt, fov) => { move = null; view.az = az * D2R; view.alt = alt * D2R; if (fov) view.fov = fov * D2R; }, get scene() { return scene; }, get list() { return list; }, startPath, endPath, card, pickAt, toPixel, seen, vecOf, busy: () => Object.keys(jobs), settle: () => { quality = 1; slow = -1e9; size(); adapt = null; for (let i = 0; i < 40; i++) { build(performance.now()); refresh(); makeRibbon(); if (!Object.keys(jobs).length) break; work(1e9); } if (move) { move.t = move.time; stepMove(1); } view.sx = view.tx; view.sy = view.ty; frameView(); adapt = null; } };
  }
})();
