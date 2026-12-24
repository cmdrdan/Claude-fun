// Checks for "Tonight's sky". Run: node builds/night-sky/test.mjs
// Expected values come from three places, named beside each check:
//   Meeus   worked examples in Jean Meeus, Astronomical Algorithms, 2nd edition
//   JPL     positions and rise times made with Skyfield and JPL's DE421, and ERFA's moon98, kept in test-reference.json
//   known   widely published dates and times of real events
// Each line prints the largest error found next to the error allowed. No expected value was changed to make a check pass.
import { createRequire } from 'module';
const need = createRequire(import.meta.url);
const A = need('./astro.js'), Air = need('./air.js'), E = need('./events.js'), K = need('./clock.js'), PLACES = need('./places.js'), C = need('./catalogue.js'), T = need('./tonight.js'), X = need('./cards.js');
const REF = need('./test-reference.json'), RAW = need('./stars.js'), MoonFace = need('./moonface.js');
const { D2R, R2D, TAU, PI } = A, AS = 3600 * R2D;
let bad = 0, count = 0;
const near = (name, err, allowed, unit) => { count++; const ok = Number.isFinite(err) && Math.abs(err) <= allowed; if (!ok) bad++; console.log((ok ? '  ok    ' : '  FAIL  ') + name + ': off by ' + (+Math.abs(err).toPrecision(3)) + ', allowed ' + allowed + ' ' + unit); };
const yes = (name, ok, note) => { count++; if (!ok) bad++; console.log((ok ? '  ok    ' : '  FAIL  ') + name + (note !== undefined && note !== '' ? ': ' + note : '')); };
const part = (t) => console.log('\n' + t);
const jd = (y, mo, d, h = 0, mi = 0, s = 0) => { const t = new Date(0); t.setUTCFullYear(y, mo - 1, 1); return A.jdFromMs(t.getTime() + ((d - 1) * 86400 + h * 3600 + mi * 60 + s) * 1000); };
const atTD = (t) => A.moment(t - A.deltaT(A.yearFromJd(t)) / 86400);       // a moment given in dynamical time
const turn = (x) => A.mod(x + PI, TAU) - PI, hms = (h, m, s) => (h + m / 60 + s / 3600) * 15 * D2R, dms = (g, d, m, s) => g * (d + m / 60 + s / 3600) * D2R;
const place = (n) => { const p = PLACES.find((q) => q.name === n); if (!p) throw new Error('no place ' + n); return p; };
const iso = (t) => new Date(A.msFromJd(t)).toISOString().slice(0, 19).replace('T', ' ');
const raDec = (m, v, ra, de) => { const q = A.equatorial(m, v); return [turn(q.ra - ra) * Math.cos(de) * AS, (q.dec - de) * AS]; };

part('Time and the turning Earth');
near('Meeus 7.a, 1957 October 4.81 is JD 2436116.31', jd(1957, 10, 4, 19, 26, 24) - 2436116.31, 1e-6, 'days');
near('Meeus 12.a, mean sidereal time 1987 April 10', turn(A.gmst(jd(1987, 4, 10)) - hms(13, 10, 46.3668)) / TAU * 86400, 0.001, 's');
near('Meeus 12.a, apparent sidereal time', turn(A.moment(jd(1987, 4, 10)).gast - hms(13, 10, 46.1351)) / TAU * 86400, 0.005, 's');
near('Meeus 12.b, mean sidereal time at 19:21 UT', turn(A.gmst(jd(1987, 4, 10, 19, 21)) - hms(8, 34, 57.0896)) / TAU * 86400, 0.001, 's');
{ const t = (2446895.5 - A.J2000) / 36525, n = A.nutation(t); near('Meeus 22.a, nutation in longitude \u22123.788"', n.dpsi * AS + 3.788, 0.03, '"'); near('Meeus 22.a, nutation in tilt +9.443"', n.deps * AS - 9.443, 0.03, '"'); near('Meeus 22.a, tilt of the axis', (A.obliquity(t) - dms(1, 23, 26, 27.407)) * AS, 0.06, '"'); }
{ // Theta Persei, precession and aberration, with its own motion added first
  const y = 28.86705, ra = hms(2, 44, 11.986) + 0.03425 * y / 240 * D2R, de = dms(1, 49, 13, 42.48) - 0.0895 * y / 3600 * D2R, m = atTD(2462088.69), v = A.fromRaDec(ra, de);
  const q = A.toRaDec(A.mv(m.P, v)); near('Meeus 21.b, Theta Persei carried to 2028, mean place', Math.hypot(turn(q.ra - hms(2, 46, 11.331)) * Math.cos(de) * AS, (q.dec - dms(1, 49, 20, 54.54)) * AS), 0.1, '"');
  near('Meeus 23.a, Theta Persei as seen, 2028 November 13.19', Math.hypot(...raDec(m, A.starApparent(m, v), hms(2, 46, 14.390), dms(1, 49, 21, 7.45))), 0.15, '"'); }

part('Sun, Moon and planets against Meeus');
{ const m = atTD(jd(1992, 10, 13)), s = A.geo(m, 'sun'); near('25.b, the Sun on 1992 October 13', Math.hypot(...raDec(m, s.v, hms(13, 13, 30.749), dms(-1, 7, 47, 1.74))), 0.6, '"'); near('25.b, its distance 0.99760853', s.dist - 0.99760853, 2e-6, 'AU'); }
{ const m = atTD(jd(1992, 4, 12)), g = A.geo(m, 'moon'); near('47.a, the Moon on 1992 April 12 (example says 134.688\u00b0, 13.768\u00b0)', Math.hypot(...raDec(m, g.v, 134.688470 * D2R, 13.768368 * D2R)), 10, '" (the example itself is good to 10")'); near('47.a, its distance 368,409.7 km', g.dist * A.AU_KM - 368409.7, 10, 'km'); near('48.a, lit fraction 0.6786', A.facts(m, 'moon').lit - 0.6786, 0.001, ''); }
{ const m = atTD(jd(1992, 12, 20)), g = A.geo(m, 'venus'); near('33.a, Venus on 1992 December 20', Math.hypot(...raDec(m, g.v, hms(21, 4, 41.454), dms(-1, 18, 53, 16.84))), 1, '"'); near('41.a, lit fraction of Venus 0.647', A.facts(m, 'venus').lit - 0.647, 0.001, ''); }
{ const m = A.moment(jd(1987, 4, 10, 19, 21)), p = A.place(m, { lat: 38 + 55 / 60 + 17 / 3600, lon: -(77 + 3 / 60 + 56 / 3600) }), g = A.geo(m, 'venus'); near('13.b, Venus on 1987 April 10', Math.hypot(...raDec(m, g.v, hms(23, 9, 16.641), dms(-1, 6, 43, 11.61))), 1, '"');
  const h = A.altAzOf(p, g.v); near('13.b, its height at Washington 15.1249\u00b0', h.alt * R2D - 15.1249, 0.001, '\u00b0'); near('13.b, its bearing 68.0337\u00b0 west of south', h.az * R2D - 248.0337, 0.001, '\u00b0'); }
{ const m = A.moment(jd(2003, 8, 28, 3, 17)), p = A.place(m, { lat: 33.356111, lon: -116.8625, height: 1706 }), s = A.see(p, 'mars'); near('40.a, Mars seen from Palomar, 2003 August 28', Math.hypot(...raDec(m, s.v, hms(22, 38, 8.54), dms(-1, 15, 46, 30))), 1.2, '"'); }
{ const m = atTD(jd(1992, 12, 16)); near('45.a, tilt of Saturn\u2019s rings 16.442\u00b0', Math.abs(A.facts(m, 'saturn').tilt) * R2D - 16.442, 0.05, '\u00b0'); }
{ const m = A.moment(jd(1992, 12, 16)), q = A.jupiterMoons(m), want = [[-3.44, 0.21], [7.44, 0.25], [1.24, 0.65], [7.08, 1.10]]; near('44.a, Jupiter\u2019s four big moons', Math.max(...q.map((o, i) => Math.max(Math.abs(o.x - want[i][0]), Math.abs(Math.abs(o.y) - want[i][1])))), 0.02, 'Jupiter radii'); }
near('49.a, new Moon 1977 February 18, 3:37:42 TD', (() => { const t = E.nextPhase(jd(1977, 2, 10), 0); return (A.ttFromUt(t) - jd(1977, 2, 18, 3, 37, 42)) * 86400; })(), 20, 's');
near('49.b, last quarter 2044 January 21, 23:48:17 TD', (() => { const t = E.nextPhase(jd(2044, 1, 15), 0.75); return (A.ttFromUt(t) - jd(2044, 1, 21, 23, 48, 17)) * 86400; })(), 20, 's');
near('27.a, June solstice 1962, 21:24:42 TD', (A.ttFromUt(E.nextSeason(jd(1962, 5, 1), 1)) - jd(1962, 6, 21, 21, 24, 42)) * 86400, 30, 's');
[[0, 3, 20, 7, 36, 19], [1, 6, 21, 1, 48, 46], [2, 9, 22, 17, 28, 40], [3, 12, 21, 13, 38, 30]].forEach(([q, mo, d, h, mi, s]) => near('table 27.E, ' + ['March equinox', 'June solstice', 'September equinox', 'December solstice'][q] + ' 2000', (A.ttFromUt(E.nextSeason(jd(2000, mo, 1), q)) - jd(2000, mo, d, h, mi, s)) * 86400, 30, 's'));

part('Against JPL\u2019s DE421, 90 random moments and places from 1901 to 2050');
{ const w = {}, r = {}, d = {}; let g = 0, dt = 0;
  for (const [t, lat, lon, dT, gast, b] of REF.sky) { const m = A.moment(t), p = A.place(m, { lat, lon }); g = Math.max(g, Math.abs(turn(m.gast - gast * PI / 12)) / TAU * 86400); dt = Math.max(dt, Math.abs(A.deltaT(A.yearFromJd(t)) - dT));
    for (const k in b) { const s = A.see(p, k), [al, az, di] = b[k], e = A.angle([Math.cos(al * D2R) * Math.sin(az * D2R), Math.cos(al * D2R) * Math.cos(az * D2R), Math.sin(al * D2R)], s.enu) * AS; w[k] = Math.max(w[k] || 0, e); r[k] = (r[k] || 0) + e * e; d[k] = Math.max(d[k] || 0, Math.abs(s.dist / di - 1)); } }
  near('sidereal time', g, 0.03, 's'); near('slowing of the Earth\u2019s spin (delta T)', dt, 2.5, 's');
  const cap = { sun: 1, moon: 5, mercury: 1.5, venus: 1.5, mars: 2, jupiter: 2, saturn: 2, uranus: 3, neptune: 3 };
  for (const k in w) near('direction of ' + T.TITLE[k] + ' (typical ' + Math.sqrt(r[k] / REF.sky.length).toFixed(2) + '")', w[k], cap[k], '"'); near('distances', Math.max(...Object.values(d)), 5e-5, 'as a fraction'); }
{ let w = 0; for (const [t, ...v] of REF.moon98) w = Math.max(w, A.angle(A.moonGeo(t), v) * AS); near('the Moon from 1600 to 2400 against ERFA moon98', w, 12, '"'); }
near('32 years of the Moon\u2019s phases', Math.max(...REF.phases.map(([t, q]) => Math.abs(E.nextPhase(t - 3, q / 4) - t) * 86400)), 30, 's');
near('50 years of equinoxes and solstices', Math.max(...REF.seasons.map(([t, q]) => Math.abs(E.nextSeason(t - 5, q) - t) * 86400)), 60, 's');
{ const w = { sun: 0, moon: 0 }; let n = 0, lost = 0;
  for (const r of REF.rises) for (const b of ['sun', 'moon']) { const c = A.crossings(r, b, r.jd, r.jd + 1, undefined, 10); for (const [dir, up] of [['up', true], ['down', false]]) { const mine = c.filter((x) => x.up === up).map((x) => x.jd), theirs = r[b + '_' + dir]; if (mine.length !== theirs.length) { lost++; console.log('        differs:', r.n, iso(r.jd), b, dir, mine.map(iso), theirs.map(iso)); continue; } theirs.forEach((t, i) => { n++; w[b] = Math.max(w[b], Math.abs(mine[i] - t) * 1440); }); } }
  yes('the same risings and settings at 10 places on 6 days', lost === 0, n + ' compared'); near('sunrise and sunset', w.sun, 0.5, 'minutes'); near('moonrise and moonset', w.moon, 1, 'minutes'); }

part('Sunrise and sunset as published, to the minute');
for (const [n, y, mo, d, up, down] of [['London', 2024, 6, 21, '4:43 am', '9:21 pm'], ['London', 2024, 12, 21, '8:04 am', '3:53 pm'], ['New York', 2024, 6, 20, '5:25 am', '8:30 pm'], ['New York', 2024, 12, 21, '7:17 am', '4:32 pm'], ['Sydney', 2024, 12, 21, '5:41 am', '8:05 pm']]) {
  const p = place(n), t = A.jdFromMs(K.instant(p.zone, y, mo, d, 0, 0)), c = A.crossings(p, 'sun', t, t + 1); const mins = (s) => { const m = /(\d+):(\d+) (am|pm)/.exec(s); return (m[1] % 12 + (m[3] === 'pm' ? 12 : 0)) * 60 + +m[2]; }; const err = (x, s) => { const w = K.wall(p.zone, A.msFromJd(x.jd)); return w.hour * 60 + w.minute + w.second / 60 - mins(s); };
  near(n + ', ' + d + ' ' + K.MONTHS[mo - 1] + ' ' + y + ', up ' + up + ', down ' + down, Math.max(Math.abs(err(c.find((x) => x.up), up)), Math.abs(err(c.find((x) => !x.up), down))), 2, 'minutes'); }

part('Eclipses and meetings (known)');
for (const [what, from, t, mag, len] of [['14 March 2025, total', jd(2025, 3, 1), jd(2025, 3, 14, 6, 58, 43), 1.178, 65], ['27 July 2018, total', jd(2018, 7, 10), jd(2018, 7, 27, 20, 21, 44), 1.609, 103], ['8 November 2022, total', jd(2022, 11, 1), jd(2022, 11, 8, 10, 59, 11), 1.359, 85], ['28 October 2023, partial', jd(2023, 10, 20), jd(2023, 10, 28, 20, 14, 5), 0.122, 0]]) {
  const e = E.lunarEclipseAt(E.nextPhase(from, 0.5)); near('eclipse of the Moon, ' + what + ', middle at ' + iso(e.jd), (e.jd - t) * 1440, 0.5, 'minutes'); near('   its depth', e.magnitude - mag, 0.006, 'Moon widths'); near('   minutes wholly in shadow', (e.total ? (e.total[1] - e.total[0]) * 1440 : 0) - len, 1.5, 'minutes'); }
const sunEclipse = (n, from, want) => E.finish(E.findSolarEclipse(from, place(n), want || 'any'));
for (const [n, from, y, mo, d, secs] of [['Dallas', jd(2024, 4, 1), 2024, 4, 8, 232], ['Burgos', jd(2026, 8, 1), 2026, 8, 12, 104], ['Luxor', jd(2027, 7, 20), 2027, 8, 2, 380]]) {
  const e = sunEclipse(n, from), w = new Date(A.msFromJd(e.jd)), len = e.middle ? (e.middle[1] - e.middle[0]) * 86400 : 0; yes('total eclipse of the Sun at ' + n, e.kind === 'total' && w.getUTCFullYear() === y && w.getUTCMonth() + 1 === mo && w.getUTCDate() === d, iso(e.jd)); near('   seconds of totality', len - secs, 6, 's'); }
yes('Madrid, 12 August 2026, just misses totality', (() => { const e = sunEclipse('Madrid', jd(2026, 8, 1)); return e.kind === 'partial' && e.covered > 0.99; })());
yes('next total eclipses of the Sun: Paris 2081, New York 2079, London 2151, Sydney 2028', [['Paris', 2081], ['New York', 2079], ['London', 2151], ['Sydney', 2028]].every(([n, y]) => Math.floor(A.yearFromJd(sunEclipse(n, jd(2026, 12, 23), 'total').jd)) === y));
{ const t = E.minimum((q) => { const m = A.moment(q); return A.angle(A.geo(m, 'jupiter').v, A.geo(m, 'saturn').v); }, jd(2020, 12, 18), jd(2020, 12, 25), 1e-4); near('Jupiter and Saturn closest on 21 December 2020 about 18:20 UT', (t.x - jd(2020, 12, 21, 18, 20)) * 24, 0.5, 'hours'); near('   0.102 degrees apart', t.y * R2D - 0.102, 0.002, '\u00b0'); }
for (const [y, mo, d] of [[2003, 8, 28], [2018, 7, 27], [2020, 10, 13], [2025, 1, 16], [2027, 2, 19]]) { const t = E.finish(E.findOpposition('mars', jd(y, mo, d) - 60)); yes('Mars opposite the Sun on ' + d + ' ' + K.MONTHS[mo - 1] + ' ' + y, iso(t).startsWith(y + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0')), iso(t)); }
for (const [q, mo, d, h, mi] of [[0, 3, 20, 14, 46], [1, 6, 21, 8, 24], [2, 9, 23, 0, 5], [3, 12, 21, 20, 50]]) near('2026 ' + ['March equinox', 'June solstice', 'September equinox', 'December solstice'][q], (E.nextSeason(jd(2026, mo, 1), q) - jd(2026, mo, d, h, mi)) * 1440, 1.5, 'minutes');
{ const st = E.finish(E.findStations('mars', jd(2024, 11, 1), jd(2025, 4, 1))); yes('Mars turned back late on 6 December 2024 and went on from 24 February 2025 (UT)', st.length === 2 && st[0].back && Math.abs(st[0].jd - jd(2024, 12, 6, 23)) < 0.5 && Math.abs(st[1].jd - jd(2025, 2, 24, 2)) < 0.5, st.map((s) => iso(s.jd)).join(', ')); }
{ const r = E.finish(E.findMeteorNight(jd(2026, 12, 24), place('Greenwich'), Air.PLACES.wild)); yes('the best meteor night of 2027 from Greenwich is a real shower at its peak', ['Perseids', 'Geminids', 'Quadrantids'].includes(r.best.shower.name), r.best.shower.name + ' ' + iso(r.best.jd) + ', Moon ' + Math.round(r.best.moonLit * 100) + '% lit');
  const g = r.all.find((q) => q.shower.name === 'Geminids'); yes('moonlight never helps meteors', r.all.every((q) => q.rate <= q.noMoon + 1e-9)); yes('Geminids fall on 13 to 15 December', !g || /-12-1[3-5]/.test(iso(g.jd)), g && iso(g.jd)); }

part('No nonsense anywhere, any year');
{ let n = 0, wrong = 0, wild = 0; const rnd = (() => { let s = 77; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(), sane = (...v) => { n += v.length; for (const x of v) if (!Number.isFinite(x)) wrong++; };
  const t0 = jd(1600, 1, 1), t1 = jd(2400, 12, 31), spots = [[90, 0], [-90, 0], [89.99, 180], [-89.99, -180], [0, 0], [0, 180], [66.56, 25]];
  for (let i = 0; i < 1400; i++) { const t = i === 0 ? t0 : i === 1 ? t1 : t0 + (t1 - t0) * rnd(), [lat, lon] = i % 2 ? spots[(i >> 1) % spots.length] : [rnd() * 180 - 90, rnd() * 360 - 180], obs = { lat, lon }, e = T.moment(t, obs, 21.2, 1); if (Math.abs(e.sun.v[0]) > 1.02 || e.sun.dist < 0.98 || e.sun.dist > 1.02 || e.moon.dist * A.AU_KM < 349000 || e.moon.dist * A.AU_KM > 414000) wild++;
    sane(e.sunAlt, e.sunAz, e.moonAlt, e.moonAz, e.moonLux, e.sunLeft, e.moonShade, T.bright(rnd() * 1.5, rnd() * 6, e)); for (const b of A.PLANETS) { const s = A.see(e.p, b), f = A.facts(e.m, b); sane(s.alt, s.az, s.dist, f.mag, f.lit, f.elong); if (b === 'venus' && (f.mag > -2.6 || f.mag < -5.05)) wild++; if (b === 'jupiter' && (f.mag > -1.5 || f.mag < -3)) wild++; if ((b === 'mercury' && f.elong > 28.5 * D2R) || (b === 'venus' && f.elong > 48 * D2R)) wild++; } }
  yes('1,400 random moments from 1600 to 2400, half of them at the poles and the date line', wrong === 0, n + ' numbers, none broken'); yes('distances, brightness and angle from the Sun stay in their known ranges', wild === 0, wild + ' outside'); }
{ const p = { lat: 90, lon: 0 }; const s = E.finish(T.sights(jd(2026, 6, 21), { ...p, name: 'x' }, 'UTC', 21.2, C.unpackStars(), 0)), w = E.finish(T.sights(jd(2026, 12, 21), p, 'UTC', 21.2, C.unpackStars(), 0)); yes('the North Pole has no night in June and no day in December', s.night.never === 'sets' && w.night.never === 'rises' && w.items.length > 3, w.items.length + ' sights in the polar night'); }
yes('Troms\u00f8 has no sunset in June and no sunrise in December', T.night(jd(2027, 6, 21), place('Troms\u00f8')).never === 'sets' && T.night(jd(2026, 12, 23), place('Troms\u00f8')).never === 'rises');

part('Clocks');
{ const c = (z, ...a) => new Date(K.instant(z, ...a)).toISOString().slice(0, 16);
  yes('London, summer and winter', c('Europe/London', 2026, 7, 1, 12, 0) === '2026-07-01T11:00' && c('Europe/London', 2026, 1, 1, 12, 0) === '2026-01-01T12:00');
  yes('London skips from 1:00 to 2:00 on 29 March 2026: 1:30 is read as 2:30', c('Europe/London', 2026, 3, 29, 1, 30) === '2026-03-29T01:30' && K.time('Europe/London', K.instant('Europe/London', 2026, 3, 29, 1, 30)) === '2:30 am');
  yes('New York has 1:30 am twice on 1 November 2026: the first is meant', c('America/New_York', 2026, 11, 1, 1, 30) === '2026-11-01T05:30');
  yes('Lord Howe Island moves its clock by half an hour', K.offset('Australia/Lord_Howe', Date.UTC(2026, 0, 1)) - K.offset('Australia/Lord_Howe', Date.UTC(2026, 6, 1)) === 1800000);
  yes('Kathmandu is 5 hours 45 minutes ahead', K.offsetText('Asia/Kathmandu', Date.UTC(2026, 5, 1)) === 'UTC+5:45'); yes('a ship at 150 degrees west', K.offsetText(K.seaZone(-150), 0) === 'UTC\u221210');
  let n = 0, wrong = 0; for (const p of PLACES) for (const y of [1700, 1950, 2026, 2399]) for (let m = 1; m <= 12; m++) { const w = K.wall(p.zone, K.instant(p.zone, y, m, 15, 21, 5)); n++; if (w.year !== y || w.month !== m || w.day !== 15 || w.hour !== 21 || w.minute !== 5) wrong++; } yes('9:05 pm on the 15th of every month, all ' + PLACES.length + ' places, four centuries, there and back', wrong === 0, n + ' tried');
  yes('places lie in both halves of the world', PLACES.filter((p) => p.lat < 0).length >= 25 && PLACES.filter((p) => p.lat > 0).length >= 25, PLACES.filter((p) => p.lat < 0).length + ' south, ' + PLACES.filter((p) => p.lat > 0).length + ' north');
  const off = PLACES.filter((p) => p.lat > -89).map((p) => [p.name, Math.abs(((K.offset(p.zone, Date.UTC(2026, 0, 10)) / 3600000 - p.lon / 15 + 36) % 24) - 12)]).sort((a, b) => b[1] - a[1])[0]; yes('no place is mislaid: every clock is within 4 hours of its longitude (the South Pole keeps New Zealand time, so it is left out)', off[1] < 4, off[0] + ' is the farthest off, ' + off[1].toFixed(1) + ' h'); }

part('Stars and constellations');
const S = C.unpackStars();
{ const by = (n) => +Object.keys(S.name).find((i) => S.name[i] === n), dir = (i) => [S.pos[i * 3], S.pos[i * 3 + 1], S.pos[i * 3 + 2]];
  // Hipparcos catalogue places, J2000
  let w = 0; for (const [n, h, m, s, g, d, mi, se, mag] of [['Sirius', 6, 45, 8.917, -1, 16, 42, 58.02, -1.44], ['Vega', 18, 36, 56.336, 1, 38, 47, 1.28, 0.03], ['Polaris', 2, 31, 49.095, 1, 89, 15, 50.79, 1.97], ['Betelgeuse', 5, 55, 10.305, 1, 7, 24, 25.43, 0.45], ['Acrux', 12, 26, 35.896, -1, 63, 5, 56.73, 0.77]]) { const i = by(n); w = Math.max(w, A.angle(dir(i), A.fromRaDec(hms(h, m, s), dms(g, d, mi, se))) * AS); if (Math.abs(S.mag[i] - mag) > 0.06) w = 1e9; } near('Sirius, Vega, Polaris, Betelgeuse and Acrux stand where Hipparcos measured them', w, 8, '"');
  yes('stars come brightest first, Sirius leading', S.name[0] === 'Sirius' && S.mag.every((m, i) => !i || m >= S.mag[i - 1] - 1e-6), S.n + ' stars'); yes('8,000 to 10,000 stars down to magnitude 6.5, as counted by star catalogues', S.bright > 8000 && S.bright < 10000, S.bright);
  const F = C.figures; let short = 9, long = 0, dup = 0, miss = 0; for (const f of F) { const seen = new Set(); for (const l of f.lines) for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i]; if (!(a >= 0 && a < S.n && b >= 0 && b < S.n) || a === b) miss++; else { const g = A.angle(dir(a), dir(b)) * R2D; short = Math.min(short, g); long = Math.max(long, g); } const k = Math.min(a, b) + '-' + Math.max(a, b); if (seen.has(k)) dup++; seen.add(k); } }
  yes('88 constellations, every line ends on a star that is in the list', F.length === 88 && miss === 0); yes('no line is drawn twice or is absurdly long', dup === 0 && long < 32, 'from ' + short.toFixed(2) + '\u00b0 to ' + long.toFixed(1) + '\u00b0');
  const dipper = ['Dubhe', 'Merak', 'Phecda', 'Megrez', 'Alioth', 'Mizar', 'Alkaid'].map(by), uma = new Set(C.byCon.UMa.lines.flat()), ori = ['Betelgeuse', 'Bellatrix', 'Alnitak', 'Alnilam', 'Mintaka', 'Rigel', 'Saiph'].map(by), O = new Set(C.byCon.Ori.lines.flat()), cru = ['Acrux', 'Gacrux', 'Mimosa', 'Imai'].map(by), Q = new Set(C.byCon.Cru.lines.flat());
  yes('the Plough\u2019s seven stars, Orion\u2019s seven and the Southern Cross\u2019s four are all joined up', dipper.every((i) => uma.has(i)) && ori.every((i) => O.has(i)) && cru.every((i) => Q.has(i)));
  const m = A.moment(jd(2026, 12, 23, 22)), p = A.place(m, place('Greenwich')), pol = A.altAzOf(p, A.starApparent(m, dir(by('Polaris')))); near('Polaris stands as high as Greenwich lies north, within its own small circle', pol.alt * R2D - 51.48, 0.7, '\u00b0');
  const cross = ['Acrux', 'Gacrux'].map((n) => A.highest(place('Greenwich'), dir(by(n)), m.jdUt, m.jdUt + 1).alt); yes('the Southern Cross never rises at Greenwich', cross.every((a) => a < 0));
  yes('a star too far for a real distance gets none', Object.values(S.pc).every((d) => d === 0 || (d > 1.2 && d < 1200))); }
{ const t = A.starTemperature; near('a star of the Sun\u2019s colour (B\u2212V 0.653) glows at about 5,772 K', t(0.653) - 5772, 120, 'K'); yes('bluer means hotter', t(-0.2) > t(0) && t(0) > t(0.6) && t(0.6) > t(1.5)); }

part('Light in the air');
while (!Air.buildSome(1e9)) { /* the page does this in slices */ }
{ const env = (sun, moon) => ({ sunAlt: sun * D2R, sunAz: 0, sunLeft: 1, moonAlt: (moon === undefined ? -40 : moon) * D2R, moonAz: 0, moonLux: moon === undefined ? 0 : 0.27, zenith: 22, townAz: 0, total: 0 }), Z = 89 * D2R, up = (e) => Air.faintest(Air.skyBrightness(Z, 0, e));
  near('faintest star in a perfect dark sky, magnitude 6.6', up(env(-40)) - 6.6, 0.15, 'mag'); const dusk = [-3, -6, -9, -12, -18].map((s) => up(env(s))); yes('more stars come out all through dusk', dusk.every((x, i) => !i || x > dusk[i - 1]), dusk.map((x) => x.toFixed(1)).join(', '));
  yes('at noon no star shows, and Venus at her best only just', up(env(60)) < -3.5 && up(env(60)) > -5, up(env(60)).toFixed(1)); yes('a full Moon hides the faint stars', up(env(-40, 50)) < up(env(-40)) - 1.2, up(env(-40, 50)).toFixed(1));
  yes('a city hides more than a village', Air.faintest(Air.skyBrightness(Z, 0, { ...env(-40), zenith: Air.PLACES.city })) < Air.faintest(Air.skyBrightness(Z, 0, { ...env(-40), zenith: Air.PLACES.village })) - 1.2);
  const noon = Air.scattered(Z, 0, 50 * D2R), low = Air.scattered(1 * D2R, 0, 0.5 * D2R), blue = Air.scattered(Z, 0, -4 * D2R); yes('blue overhead at noon, orange at sunset, deep blue overhead in dusk', noon[2] > noon[0] * 1.8 && low[0] > low[2] * 2 && blue[2] > blue[0] * 1.5);
  near('refraction at the horizon, 34 arcminutes', (A.lift(-34 / 60 * D2R)) * R2D * 60, 1.5, 'arcminutes'); }

part('Words');
{ yes('fists and compass', T.where(30 * D2R, 225 * D2R) === 'three fists above the south-west horizon' && T.where(85 * D2R, 0) === 'almost straight overhead' && T.compass(359 * D2R) === 'north', T.where(30 * D2R, 225 * D2R));
  let lines = 0, broken = [], high = 0; for (const n of ['Greenwich', 'Sydney', 'Quito', 'Reykjavik', 'Santiago', 'Singapore', 'Troms\u00f8']) for (let k = 0; k < 9; k++) { const p = place(n), t = jd(2026, 12, 23) + k * 41.3, r = E.finish(T.sights(t, p, p.zone, 21.2, S, 1)); for (const q of r.items) { lines++; if (/undefined|NaN|null|  /.test(q.title + q.text) || !/\.$/.test(q.text)) broken.push(q.title + ': ' + q.text); const e = T.moment(q.jd, p, 21.2, 1); if (!(q.alt > 0.03) || (e.sunAlt > 0.02 && q.id !== 'sun' && q.id !== 'moon')) high++; } }
  yes('every line of the evening list, 63 nights', !broken.length, lines + ' lines' + (broken.length ? ', for instance ' + broken[0] : '')); yes('everything on it is really above the horizon and after sunset', high === 0, high + ' wrong');
  const m = A.moment(jd(2026, 12, 23, 20)), cards = []; for (let i = 0; i < 400; i++) cards.push(X.star(S, i, 2026.97)); for (const b of A.PLANETS) cards.push(X.planet(b, m, 'Europe/London')); for (const f of C.MIST) cards.push(X.mist(f.id, 2027)); for (const f of C.figures) cards.push(X.figure(f.id, S));
  const all = cards.map((c) => [c.title, c.sub, c.text, ...c.rows.flat()].join(' ')); yes('the pages about 400 stars, 7 planets, the misty patches and 88 constellations', all.every((s) => !/undefined|NaN|null|Infinity/.test(s)), all.length + ' pages');
  const sir = X.star(S, 0, 2026.97).rows.map((r) => r.join(' ')).join(' '); yes('Sirius is 8.6 light years away and its light left in 2018', /8\.6 light years/.test(sir) && /left it in 2018/.test(sir)); }

part('The Moon\u2019s painted face');
{ const g = MoonFace.paint(512, 256); let r = g.next(); while (!r.done) r = g.next(); const at = (la, lo) => { let s = 0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) s += r.value[Math.floor((90 - la + i * 0.7) / 180 * 256) * 512 + Math.floor((lo + 180 + j * 0.7) / 360 * 512)]; return s / 25; }; const dark = [[33, -16], [28, 17.5], [8.5, 30], [17, 59], [-24.4, -38.6], [18, -57]].map((q) => at(...q)), pale = [[-43.3, -11.2], [-60, 20], [-20, 10], [25, 100], [-10, 5]].map((q) => at(...q)); yes('the six largest dark seas are darker than the highlands', Math.max(...dark) < Math.min(...pale) - 40, 'seas up to ' + Math.max(...dark).toFixed(0) + ', highlands from ' + Math.min(...pale).toFixed(0)); }

console.log('\n' + (bad ? bad + ' of ' + count + ' checks FAILED' : 'All ' + count + ' checks passed'));
process.exit(bad ? 1 : 0);
