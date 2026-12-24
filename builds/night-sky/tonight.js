/* The sky at one moment as the eye would have it, and the night's best sights put into plain words.
   Everything said here is worked out from the same numbers that draw the picture. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined';
  const A = node ? require('./astro.js') : root.Astro, Air = node ? require('./air.js') : root.Air;
  const E = node ? require('./events.js') : root.Events, C = node ? require('./catalogue.js') : root.Catalogue, K = node ? require('./clock.js') : root.Clock;
  const { D2R, R2D, PI, TAU } = A;

  // ---------- words ----------
  const WINDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  const compass = (az) => WINDS[Math.round(A.mod(az, TAU) / (PI / 4)) % 8];
  const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
  // altitude (radians, as seen) in fists held at arm's length: one fist is about ten degrees
  function fists(alt) {
    const d = alt * R2D; if (d < 2.5) return 'right on'; if (d < 7.5) return 'half a fist above';
    const h = Math.round(d / 5) / 2, w = Math.floor(h);
    return (h === 1 ? 'one fist' : h === w ? NUM[w] + ' fists' : (w === 1 ? 'one and a half' : NUM[w] + ' and a half') + ' fists') + ' above';
  }
  function where(alt, az) { // "three fists above the south-west horizon"
    const d = alt * R2D;
    if (d > 80) return 'almost straight overhead';
    if (d > 67) return 'very high in the ' + compass(az);
    return fists(alt) + ' the ' + compass(az) + ' horizon';
  }
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const list = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const TITLE = { sun: 'the Sun', moon: 'the Moon', mercury: 'Mercury', venus: 'Venus', mars: 'Mars', jupiter: 'Jupiter', saturn: 'Saturn', uranus: 'Uranus', neptune: 'Neptune' };
  const LOOK = { mercury: 'small and shy, never far from the Sun', venus: 'brighter than any star, steady and white', mars: 'steady and orange', jupiter: 'very bright, steady and cream-coloured', saturn: 'steady, pale gold, like a bright star that does not twinkle', uranus: 'a faint greenish dot at the very edge of sight', neptune: 'out of reach without a telescope' };
  function phaseName(age) { // age 0..1
    if (age < 0.02 || age > 0.98) return 'new Moon'; if (age < 0.235) return 'waxing crescent Moon'; if (age < 0.265) return 'first quarter Moon'; if (age < 0.455) return 'waxing gibbous Moon'; if (age < 0.485) return 'almost full Moon';
    if (age < 0.515) return 'full Moon'; if (age < 0.545) return 'just past full Moon'; if (age < 0.735) return 'waning gibbous Moon'; if (age < 0.765) return 'last quarter Moon'; return 'waning crescent Moon';
  }

  // ---------- one moment ----------
  // zenith: how dark the place is (magnitudes per square arcsecond on a moonless night)
  function moment(jd, obs, zenith, townAz) {
    const m = A.moment(jd), p = A.place(m, obs), sun = A.see(p, 'sun'), moon = A.see(p, 'moon'), mf = A.facts(m, 'moon');
    const rs = A.angularRadius('sun', sun.dist), rm = A.angularRadius('moon', moon.dist), sep = A.angle(sun.enu, moon.enu);
    const hidden = sep < rs + rm ? E.covered(sep, rs, rm) : 0;
    // light the Moon loses inside the Earth's shadow, averaged over its face
    let shade = 1; const sh = E.shadow(jd);
    if (sh.sep < sh.penumbra + sh.moon) { let s = 0, n = 0; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { if (i * i + j * j > 17) continue; n++; const q = Math.hypot(sh.sep + i / 4.2 * sh.moon, j / 4.2 * sh.moon); s += q < sh.umbra ? 3e-5 : A.clamp((q - sh.umbra) / (sh.penumbra - sh.umbra), 0, 1); } shade = Math.max(3e-5, s / n); }
    const env = { jd, m, p, sun, moon, moonFacts: mf, sunAlt: A.lift(sun.alt), sunAz: sun.az, sunLeft: Math.max(0, 1 - hidden), hidden, moonAlt: A.lift(moon.alt), moonAz: moon.az, moonLux: Air.moonLux(mf.mag) * shade, moonShade: shade, shadow: sh, zenith, townAz: townAz || 0 };
    env.total = hidden >= 1 && sun.alt > -0.02 ? 1 : 0;
    return env;
  }
  // sky brightness, totality included
  function bright(alt, az, env) { const l = Air.skyBrightness(alt, az, env); if (!env.total) return l; const s = Math.max(0, Math.sin(alt)); return l + 5.6 * Math.exp(-16 * s) + 0.3; }
  const margin = (mag, alt, az, env) => Air.faintest(bright(alt, az, env)) - mag - Air.extinction(alt) + Air.EXT[1];

  // ---------- the night around a moment ----------
  function night(jd, obs) {
    const now = A.altitudeAt(jd, obs, 'sun').alt, h = -0.8333 * D2R;
    if (now > h) { // daytime: the night to come
      const x = A.crossings(obs, 'sun', jd, jd + 1.2, undefined, 20), set = x.find((c) => !c.up);
      if (!set) return { from: jd - 0.5, to: jd + 0.5, never: 'sets', set: null, rise: null };
      const y = A.crossings(obs, 'sun', set.jd + 0.001, set.jd + 1.3, undefined, 20).find((c) => c.up);
      return { from: set.jd, to: y ? y.jd : set.jd + 1, set: set.jd, rise: y ? y.jd : null };
    }
    const b = A.crossings(obs, 'sun', jd - 1.2, jd, undefined, 20).filter((c) => !c.up).pop(), f = A.crossings(obs, 'sun', jd, jd + 1.2, undefined, 20).find((c) => c.up);
    if (!b && !f) return { from: jd - 0.5, to: jd + 0.5, never: 'rises', set: null, rise: null };
    return { from: b ? b.jd : (f.jd - 1), to: f ? f.jd : b.jd + 1, set: b ? b.jd : null, rise: f ? f.jd : null };
  }
  // when the sky is truly dark: the Sun more than 18 degrees down
  function darkness(n, obs) {
    const x = A.crossings(obs, 'sun', n.from, n.to, -18 * D2R, 15), end = x.find((c) => !c.up), start = x.filter((c) => c.up).pop();
    return { from: end ? end.jd : null, to: start ? start.jd : null };
  }

  // the clock favours the evening: how willingly people are outside at this hour
  function handy(hour) { return hour >= 17 && hour < 22.5 ? 1 : hour >= 22.5 ? 1 - (hour - 22.5) * 0.12 : hour < 1 ? 0.78 : hour < 5 ? 0.45 : hour < 9 ? 0.62 : 0.85; }

  const SHOWPIECES = [ // well-known figures worth pointing at: id, star that leads to it, what to say
    ['Ori', 'Alnilam', 'Three stars in a row for the belt, a red star above on one side and a blue-white one below on the other.'],
    ['Sco', 'Antares', 'A red heart and a long hooked tail: one of the few figures that looks like its name.'],
    ['Cru', 'Acrux', 'Small, bright and unmistakable. Its long arm points towards the south pole of the sky.'],
    ['UMa', 'Megrez', 'Its seven brightest stars are the Plough, or Big Dipper. The two at the open end of the pan point to the Pole Star.'],
    ['Cas', 'Schedar', 'Five stars in a clear W or M.'],
    ['Leo', 'Regulus', 'A backwards question mark of stars, with Regulus as the dot.'],
    ['Cyg', 'Sadr', 'A long cross flying down the Milky Way.'],
    ['Tau', 'Aldebaran', 'An orange eye in a V of stars, with the tiny cluster of the Pleiades a little way off.'],
    ['Gem', 'Pollux', 'Two bright stars side by side, the heads of the twins.'],
    ['Sgr', 'Kaus Media', 'A teapot of stars, with the centre of our Galaxy just beyond the spout.'],
    ['Peg', 'Markab', 'Look for a great empty square of four stars.'],
    ['Cen', 'Hadar', 'Its two brightest stars point the way to the Southern Cross.'],
    ['Boo', 'Arcturus', 'A kite with orange Arcturus at its tail.'],
    ['Lyr', 'Vega', 'Tiny, but hanging from one of the brightest stars there is.'],
    ['Aur', 'Capella', 'A big ring of stars with golden Capella in it.'],
    ['Car', 'Canopus', 'The keel of an old ship, with the second brightest star of the night.']
  ];
  const HAZES = ['lmc', 'm31', 'm42', 'm45', 'omega', 'smc', 'm44', 'carina', 'double', 'm7'];

  /* The list. S: stars from Catalogue.unpackStars(). Returns {night, items:[{id, kind, title, text, jd, alt, az, v}], hidden}
     A generator: it yields now and then so a page can stay smooth. */
  function* sights(jd, obs, zone, zenith, S, townAz) {
    const n = night(jd, obs), items = [], step = 10 / 1440, times = [], ms = (j) => A.msFromJd(j), clock = (j) => K.time(zone, ms(j), 5);
    for (let t = n.from; t <= n.to + 1e-6; t += step) times.push(t);
    const envs = [];
    for (const t of times) { const e = moment(t, obs, zenith, townAz), w = K.wall(zone, ms(t)); e.hour = w.hour + w.minute / 60; e.seen = {}; for (const b of ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus']) e.seen[b] = A.see(e.p, b); envs.push(e); if (envs.length % 6 === 0) yield; }
    const darkest = envs.reduce((a, e) => e.sunAlt < a.sunAlt ? e : a, envs[0]);

    // the best moment for something, given its height and brightness at each time
    function best(at, mag, lowest) {
      let b = null, first = null, last = null;
      envs.forEach((e, i) => {
        const s = at(e, i); if (!s) return; const alt = A.lift(s.alt); if (alt < (lowest || 3) * D2R) return;
        const g = margin(mag(e), alt, s.az, e); if (g < 0.35) return;
        if (first === null) first = i; last = i;
        const score = handy(e.hour) * (0.35 + 0.65 * Math.min(1, alt / (38 * D2R))) * (0.45 + 0.55 * Math.min(1, g / 2.5));
        if (!b || score > b.score) b = { i, jd: e.jd, alt, az: s.az, score, margin: g, env: e };
      });
      if (b) { b.first = envs[first].jd; b.last = envs[last].jd; b.untilEnd = last >= envs.length - 5; b.fromStart = first <= 8; }
      return b;
    }

    // eclipses during this night
    const full = E.nextPhase(n.from - 1, 0.5);
    if (full < n.to + 0.3) { const e = E.lunarEclipseAt(full); if (e && e.magnitude > 0.01 && e.partial[1] > n.from && e.partial[0] < n.to) { let t = A.clamp(e.jd, n.from, n.to), s = A.altitudeAt(t, obs, 'moon'); if (s.alt < 0) { for (const e2 of envs) if (e2.jd > e.partial[0] && e2.jd < e.partial[1] && e2.moon.alt > 0) { t = e2.jd; s = e2.moon; break; } } if (s.alt > 0) items.push({ id: 'moon', kind: 'eclipse', title: (e.kind === 'total' ? 'A total' : 'A partial') + ' eclipse of the Moon', text: 'The Moon slides into the Earth\u2019s shadow from ' + clock(e.partial[0]) + ' and is out again at ' + clock(e.partial[1]) + '. ' + (e.kind === 'total' ? 'It is copper red all over from ' + clock(e.total[0]) + ' to ' + clock(e.total[1]) + '. ' : '') + 'At ' + clock(t) + ' it is ' + where(A.lift(s.alt), s.az) + '.', jd: t, alt: s.alt, az: s.az, score: 9 }); } }
    yield;

    // the Moon
    { const b = best((e) => e.moonAlt > 4 * D2R ? e.moon : null, (e) => -8);
      const ref = b ? b.env : darkest, f = ref.moonFacts, name = phaseName(f.age);
      if (b && f.lit > 0.015) {
        const rs = A.crossings(obs, 'moon', n.from, n.to, undefined, 20), up = rs.find((c) => c.up), down = rs.find((c) => !c.up); let near = null;
        for (const q of ['jupiter', 'venus', 'saturn', 'mars', 'mercury']) { const s = ref.seen[q], sep = A.angle(s.enu, ref.moon.enu); if (s.alt > 0.03 && sep < 7 * D2R && margin(A.facts(ref.m, q).mag, A.lift(s.alt), s.az, ref) > 0.35 && (!near || sep < near.sep)) near = { q, sep, s }; }
        let t = f.lit > 0.985 ? 'Fully lit' : Math.round(f.lit * 100) + '% lit'; t = cap(where(b.alt, b.az)) + ' at ' + clock(b.jd) + '. ' + t + (up && down ? (up.jd < down.jd ? ', up from ' + clock(up.jd) + ' to ' + clock(down.jd) : ', down at ' + clock(down.jd) + ' and back at ' + clock(up.jd)) : up ? ', rising at ' + clock(up.jd) : down ? ', setting at ' + clock(down.jd) : ', up all night') + '.';
        if (f.lit > 0.6) t += ' Its light hides the faint stars.';
        items.push({ id: 'moon', kind: 'moon', title: cap(name), text: t, jd: b.jd, alt: b.alt, az: b.az, score: 2.1 + (f.lit < 0.35 ? 0.4 : 0) });
        if (near) items.push({ id: near.q, kind: 'pair', title: 'The Moon beside ' + TITLE[near.q], text: 'They are only ' + apart(near.sep) + ' apart. ' + cap(where(b.alt, b.az)) + ' at ' + clock(b.jd) + '.', jd: b.jd, alt: b.alt, az: b.az, score: 4 });
      } }
    yield;

    // planets
    const seen = [], lost = [];
    for (const q of ['venus', 'jupiter', 'saturn', 'mars', 'mercury']) {
      const b = best((e) => e.seen[q], (e) => A.facts(e.m, q).mag);
      if (!b) { lost.push(q); continue; }
      seen.push(q);
      const f = A.facts(b.env.m, q); let t = cap(where(b.alt, b.az)) + ' at ' + clock(b.jd) + ': ' + LOOK[q] + '.';
      if (n.never && !(b.fromStart && b.untilEnd)) t += ' In view until about ' + clock(b.last) + '.'; else if (!b.fromStart && b.untilEnd) t += ' In view from ' + clock(b.first) + ' until dawn.'; else if (b.fromStart && b.untilEnd) t += ' In view all night.'; else if (b.fromStart) t += ' In view until ' + clock(b.last) + '.'; else t += ' In view from ' + clock(b.first) + ' to ' + clock(b.last) + '.';
      items.push({ id: q, kind: 'planet', title: TITLE[q], text: t, jd: b.jd, alt: b.alt, az: b.az, mag: f.mag, score: b.score * (3.4 - 0.32 * f.mag) + (q === 'mercury' ? 0.3 : 0) });
      yield;
    }
    for (let i = 0; i < seen.length; i++) for (let j = i + 1; j < seen.length; j++) {
      const sep = A.angle(darkest.seen[seen[i]].enu, darkest.seen[seen[j]].enu); if (sep > 4 * D2R) continue;
      const it = items.find((x) => x.id === seen[i] && x.kind === 'planet'); if (it) items.push(Object.assign({}, it, { kind: 'pair', title: TITLE[seen[i]] + ' and ' + TITLE[seen[j]] + ' together', text: 'Only ' + apart(sep) + ' apart. ' + cap(where(it.alt, it.az)) + ' at ' + clock(it.jd) + '.', score: 4.5 }));
    }

    // meteors
    if (E.showersValid(jd)) for (const sh of E.SHOWERS) {
      const pk = E.nextSunLongitude(jd - 3, sh.peak); if (Math.abs(pk - jd) > 3) continue; yield;
      let b = null; envs.forEach((e, i) => { if (i % 3) return; const s = E.showerAt(sh, e.jd, obs, zenith); if (s.rate > 2.5 && (!b || s.rate > b.rate)) b = Object.assign({ jd: e.jd }, s); });
      if (b) items.push({ id: 'shower:' + sh.name, kind: 'meteors', title: 'Shooting stars: the ' + sh.name, text: 'Expect about ' + roundRate(b.rate) + ' an hour around ' + clock(b.jd) + ', anywhere in the sky.' + (b.noMoon > b.rate * 1.6 ? ' Without the Moon it would be about ' + roundRate(b.noMoon) + '.' : '') + ' They are crumbs of ' + sh.parent + '.', jd: b.jd, alt: b.radiantAlt, az: b.radiantAz, v: sh.radiant, score: 1.2 + b.rate / 14 });
    }

    // the Milky Way, if there is any true darkness
    { let b = null; const plane = []; for (let l = 0; l < 360; l += 15) plane.push({ l, v: galactic(l) });
      envs.forEach((e, i) => { if (i % 3 || e.sunAlt > -15 * D2R) return; for (const q of plane) { const s = A.altAzOf(e.p, q.v); if (s.alt < 18 * D2R) continue; const rich = 0.45 + 0.8 * Math.exp(-Math.pow(A.mod(q.l + 180, 360) - 180, 2) / 2400) + 0.35 * Math.exp(-Math.pow(q.l - 78, 2) / 500) + 0.3 * Math.exp(-Math.pow(q.l - 290, 2) / 700); const contrast = rich * 2.6e-4 / Air.skyBrightness(s.alt, s.az, e), sc = contrast * handy(e.hour) * (0.5 + 0.5 * Math.min(1, s.alt / 0.8)); if (contrast > 0.42 && (!b || sc > b.sc)) b = { sc, jd: e.jd, alt: s.alt, az: s.az, v: q.v, l: q.l }; } });
      if (b) items.push({ id: 'milkyway', kind: 'mist', title: 'The Milky Way', text: 'A band of pale mist, at its best ' + where(b.alt, b.az) + ' at ' + clock(b.jd) + '. Give your eyes 20 minutes in the dark.', jd: b.jd, alt: b.alt, az: b.az, v: b.v, score: 1.1 + b.sc * 0.9 }); }
    yield;

    // misty spots and star patterns
    let hz = 0;
    const mists = HAZES.map((id) => C.MIST.find((x) => x.id === id)).map((f) => { const b = best((e) => A.altAzOf(e.p, f.v), () => f.mag + (f.id === 'm45' ? 1 : f.kind === 'galaxy' ? 2 : 1.2), 15); return b && { f, b }; }).filter(Boolean).sort((a, b) => b.b.score * (6.4 - b.f.mag) - a.b.score * (6.4 - a.f.mag));
    for (const { f, b } of mists) { if (hz++ >= 2) break; items.push({ id: 'mist:' + f.id, kind: 'mist', title: f.name.startsWith('Large') || f.name.startsWith('Small') || /Galaxy|Nebula|Pleiades|Cluster$/.test(f.name) ? 'The ' + f.name : f.name, text: cap(where(b.alt, b.az)) + ' at ' + clock(b.jd) + '. ' + f.text.split('. ')[0].replace(/\.$/, '') + '.', jd: b.jd, alt: b.alt, az: b.az, v: f.v, score: 0.9 * b.score + 0.25 }); }
    yield;
    const byName = {}; for (const i in S.name) byName[S.name[i]] = +i;
    const figs = SHOWPIECES.map(([id, star, say], k) => { const i = byName[star], v = [S.pos[i * 3], S.pos[i * 3 + 1], S.pos[i * 3 + 2]], f = C.byCon[id], b = best((e) => A.altAzOf(e.p, v), () => 2.4, 12); return b && { f, b, v, say, rank: b.score * (1.15 - 0.03 * k) }; }).filter(Boolean).sort((a, b) => b.rank - a.rank);
    figs.slice(0, 3).forEach((g, k) => items.push({ id: 'figure:' + g.f.id, kind: 'figure', title: g.f.name + ', ' + g.f.meaning, text: cap(where(g.b.alt, g.b.az)) + ' at ' + clock(g.b.jd) + '. ' + g.say, jd: g.b.jd, alt: g.b.alt, az: g.b.az, v: g.v, score: g.rank * 1.05 - k * 0.08 }));
    items.sort((a, b) => b.score - a.score);
    // one entry for each thing: a pair replaces the plain entry of its planet only if room is short
    const out = items.slice(0, 9);
    return { night: n, items: out, lost, darkest: darkest.sunAlt };
  }
  const roundRate = (r) => r < 8 ? Math.max(1, Math.round(r)) : r < 40 ? Math.round(r / 5) * 5 : Math.round(r / 10) * 10;
  function apart(sep) { // plain words for a small angle
    const d = sep * R2D; if (d < 0.35) return 'half a Moon-width or less'; if (d < 0.75) return 'about one Moon-width'; if (d < 1.4) return 'about two Moon-widths'; if (d < 2.6) return 'a thumb\u2019s width at arm\u2019s length'; if (d < 4.5) return 'two thumb-widths at arm\u2019s length'; return 'half a fist at arm\u2019s length';
  }
  function galactic(l) { // a point on the middle line of the Milky Way
    const c = Math.cos(l * D2R), s = Math.sin(l * D2R); return [-0.0548755604 * c + 0.4941094279 * s, -0.8734370902 * c - 0.4448296300 * s, -0.4838350155 * c + 0.7469822445 * s];
  }

  const api = { WINDS, compass, fists, where, cap, list, TITLE, LOOK, phaseName, moment, bright, margin, night, darkness, handy, sights, apart, roundRate, galactic };
  root.Tonight = api;
  if (node) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
