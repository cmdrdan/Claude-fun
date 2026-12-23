/* What to say about a thing in the sky: plain words, every number computed for the moment shown. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined';
  const A = node ? require('./astro.js') : root.Astro, Air = node ? require('./air.js') : root.Air, T = node ? require('./tonight.js') : root.Tonight;
  const C = node ? require('./catalogue.js') : root.Catalogue, K = node ? require('./clock.js') : root.Clock;
  const { R2D, D2R } = A;
  const LY = 3.261564;                                 // light years in a parsec
  const comma = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const ordinal = (n) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  const minus = (s) => String(s).replace('-', '\u2212');
  const mag = (m) => minus(m.toFixed(1));
  const sig = (x, n) => { const p = Math.pow(10, Math.floor(Math.log10(x)) - n + 1); return Math.round(x / p) * p; };
  const year = (y) => y > 0 ? String(y) : (1 - y) + ' BC';

  function starColour(bv) {
    if (!(bv === bv)) return null;
    const c = Math.round((A.starTemperature(bv) - 273) / 100) * 100;
    const name = bv < -0.1 ? 'blue-white' : bv < 0.12 ? 'white with a touch of blue' : bv < 0.42 ? 'white' : bv < 0.62 ? 'pale yellow-white' : bv < 0.9 ? 'yellow' : bv < 1.3 ? 'golden orange' : 'orange-red';
    const why = c > 6300 ? 'hotter than the Sun, which is about 5,500 \u00b0C. The hotter a star, the bluer it glows.' : c < 5000 ? 'cooler than the Sun, which is about 5,500 \u00b0C. The cooler a star, the redder it glows.' : 'much like the Sun, which is about 5,500 \u00b0C.';
    return T.cap(name) + ': its surface is about ' + comma(sig(c, 2)) + ' \u00b0C, ' + why;
  }
  // how trustworthy a distance is: Hipparcos measured angles to about half a thousandth of an arcsecond
  const slop = (pc) => 0.0005 * pc;

  function star(S, i, now) {
    const o = { id: 'star:' + i, title: C.starName(S, i), rows: [] }, m = S.mag[i];
    if (i >= S.bright) {
      o.sub = 'Too faint for the eye alone'; o.text = 'Magnitude ' + m.toFixed(1) + '. Binoculars would show it as a point of light. Beyond its place, brightness and colour, this page carries no facts about stars this faint.';
      const col = starColour(S.bv[i]); if (col) o.rows.push(['Colour', col]); return o;
    }
    const con = C.byCon[S.cons[S.con[i]]], pc = S.pc[i], ly = pc * LY;
    o.sub = 'A star in ' + con.name + ', ' + con.meaning; o.text = C.STORY[S.name[i]] || '';
    const rank = i + 1; // stars are stored brightest first
    let b = 'Magnitude ' + mag(m); if (rank <= 100) b += ', the ' + (rank === 1 ? '' : ordinal(rank) + ' ') + 'brightest star of the night'; else if (m > 5.5) b += ', near the limit of the eye'; b += '. Smaller numbers are brighter, and about 6.5 is the faintest the eye can see.';
    o.rows.push(['How bright', b]);
    if (pc) {
      const s = slop(pc), rough = s > 0.12; const d = s < 0.012 ? sig(ly, 3) : s < 0.12 ? sig(ly, 2) : sig(ly, s > 0.3 ? 1 : 2);
      o.rows.push(['How far', (rough ? 'Very roughly ' : s > 0.012 ? 'About ' : '') + (d < 20 ? (+d.toPrecision(3)) : comma(d)) + ' light years' + (rough ? '. It is so far away that measurements disagree' : '') + '.']);
      const left = now - ly, err = Math.max(1, ly * s), y0 = Math.floor(left);
      const ev = C.yearEvent(y0, Math.min(Math.max(1.5, err * 0.6), 60)); const show = err > 40 ? Math.round(y0 / 50) * 50 : err > 8 ? Math.round(y0 / 10) * 10 : y0;
      o.rows.push(['The light you see', 'left it ' + (err > 3 ? 'around ' : 'in ') + year(show) + (ev ? (Math.abs(ev[0] - y0) < 1 && err <= 3 ? ', the year ' : ', about when ') + ev[1] : '') + '.']);
      const L = Math.pow(10, -0.4 * (m - 5 * Math.log10(pc / 10) - 4.83)); if (!rough) o.rows.push(['Really', L > 1.5 ? 'It gives off about ' + comma(sig(L, L < 20 ? 2 : 1)) + ' times as much visible light as the Sun.' : L > 0.66 ? 'It gives off about as much light as the Sun.' : 'It gives off only about ' + (L > 0.02 ? Math.round(L * 100) + '%' : (L * 100).toPrecision(1) + '%') + ' of the light of the Sun. It looks bright because it is near.']);
    } else o.rows.push(['How far', 'Too far for a reliable measurement in this catalogue: at least a thousand light years.']);
    const col = starColour(S.bv[i]); if (col) o.rows.push(['Colour', col]);
    if (!S.name[i] && S.hip[i]) o.rows.push(['In the catalogue', 'Hipparcos star number ' + S.hip[i] + '.']);
    return o;
  }

  const ABOUT = {
    mercury: 'The smallest planet and the closest to the Sun. It only shows low in twilight, for a week or two at a time.',
    venus: 'About the size of the Earth, wrapped in bright cloud. It outshines everything in the night but the Moon.',
    mars: 'A small, cold desert. It is orange because its dust is full of rust.',
    jupiter: 'The largest planet, wider than eleven Earths. Zoom in and its four big moons line up beside it, as binoculars would show them.',
    saturn: 'The one with the rings. Zoom in far and you see them, as a small telescope would show them.',
    uranus: 'A cold giant with a greenish tint. It can just be seen by eye if you know exactly where to look.',
    neptune: 'The farthest planet. You need a small telescope to find it.'
  };
  const REDDEN = { mercury: 'Pinkish grey: dark bare rock.', venus: 'White: we see only cloud, never the ground.', mars: 'Orange: iron rust in the dust and rock.', jupiter: 'Cream with brown bands: clouds of ammonia ice.', saturn: 'Pale gold: a haze of ammonia ice.', uranus: 'Pale blue-green: methane gas swallows the red in sunlight.', neptune: 'Blue: methane gas swallows the red in sunlight.' };
  function span(au) { const s = au * A.LIGHT_DAYS_PER_AU * 1440; return s < 90 ? Math.round(s) + ' minutes' : (s / 60).toFixed(1) + ' hours'; }
  function planet(id, m, zone) {
    const f = A.facts(m, id), ms = A.msFromJd(m.jdUt), o = { id, title: T.TITLE[id], sub: 'A planet', text: ABOUT[id], rows: [] };
    let b = 'Magnitude ' + mag(f.mag); b += f.mag < -1.5 ? ', brighter than every star.' : f.mag < 0 ? ', as bright as the brightest stars.' : f.mag < 1.6 ? ', like one of the bright stars.' : f.mag < 5 ? ', easy to miss.' : f.mag < 6.4 ? ', at the limit of the eye.' : ', too faint for the eye alone.';
    o.rows.push(['How bright', b + ' It does not twinkle much, because it is a tiny disc and not a point.']);
    o.rows.push(['How far', comma(sig(f.dist * A.AU_KM / 1e6, 3)) + ' million km today, or ' + f.dist.toFixed(2) + ' times as far as the Sun.']);
    o.rows.push(['The light you see', 'left the Sun, bounced off ' + T.TITLE[id] + ' and took ' + span(f.dist) + ' to reach you. It left the planet at ' + K.time(zone, ms - f.dist * A.LIGHT_DAYS_PER_AU * 86400000) + '.']);
    if (id === 'venus' || id === 'mercury') o.rows.push(['Shape', 'From here ' + Math.round(f.lit * 100) + '% of its disc is sunlit, so a telescope shows it ' + (f.lit < 0.4 ? 'as a crescent.' : f.lit < 0.6 ? 'as a half circle.' : 'as an almost full disc.')]);
    if (id === 'saturn') o.rows.push(['Rings', 'Tilted ' + Math.abs(f.tilt * R2D).toFixed(0) + ' degrees towards us at this date.' + (Math.abs(f.tilt * R2D) < 3 ? ' Almost edge-on, so they are hard to see.' : '')]);
    o.rows.push(['Colour', REDDEN[id]]);
    return o;
  }
  function moon(m, zone, env) {
    const f = A.facts(m, 'moon'), d = env.moon.dist * A.AU_KM, o = { id: 'moon', title: 'The Moon', sub: T.cap(T.phaseName(f.age)) + ', ' + Math.round(f.lit * 100) + '% lit', rows: [] };
    o.text = f.age < 0.02 || f.age > 0.98 ? 'It is nearly in line with the Sun, so its lit side faces away from us.' : f.age < 0.5 ? 'It grows a little every night until it is full.' : 'It shrinks a little every night and rises later and later.';
    if (env.moonShade < 0.97) { o.sub = 'In eclipse'; o.text = env.shadow.sep < env.shadow.umbra - env.shadow.moon ? 'It is wholly inside the Earth\u2019s shadow. The red light on it has leaked through our air: it is the light of every sunrise and sunset on Earth at once.' : 'The Earth\u2019s round shadow is crossing it.'; }
    o.rows.push(['How far', comma(Math.round(d / 100) * 100) + ' km from where you stand.' + (d < 364000 ? ' That is close, so it looks a little large.' : d > 401000 ? ' That is far, so it looks a little small.' : '')]);
    o.rows.push(['The light you see', 'is sunlight that left the Moon ' + (d / 299792.458).toFixed(1) + ' seconds ago.']);
    o.rows.push(['Size', 'Half a degree across, a quarter of a thumb\u2019s width at arm\u2019s length. It looks larger near the horizon, but that is a trick of the mind.']);
    o.rows.push(['Colour', A.lift(env.moon.alt) < 12 * D2R && env.moon.alt > 0 ? 'Yellow to orange now: low down, its light crosses so much air that the blue is lost on the way.' : 'Grey rock, about as dark as an old road. It looks white only because the night around it is black.']);
    return o;
  }
  function sun(m, env) {
    const f = A.facts(m, 'sun'), o = { id: 'sun', title: 'The Sun', sub: 'Our star', rows: [] };
    o.text = env.hidden > 0.005 ? 'The Moon is covering ' + Math.round(env.hidden * 100) + '% of it. It is drawn here as it looks through eclipse glasses. Outside, never look at it without them, except when it is totally covered.' : 'Never look straight at the real one: it burns the eye before it hurts.';
    if (env.total) o.text = 'Totally eclipsed. The pearly light round the black Moon is the corona, the Sun\u2019s thin outer air, a million degrees hot. Only now, while the Sun is wholly covered, can you look at it without eclipse glasses.';
    o.rows.push(['How far', (f.dist * A.AU_KM / 1e6).toFixed(1) + ' million km today.']);
    o.rows.push(['The light you see', 'left it ' + (f.dist * A.LIGHT_DAYS_PER_AU * 1440).toFixed(1) + ' minutes ago.']);
    o.rows.push(['Colour', env.sunAlt < 8 * D2R ? 'Yellow to red now: its light crosses so much air near the horizon that the blue is scattered away.' : 'White. It only looks yellow or red when it is low.']);
    return o;
  }
  function mist(id, now) {
    const f = C.MIST.find((x) => x.id === id), o = { id: 'mist:' + id, title: f.name, sub: T.cap(('aeiou'.includes(f.kind[0]) ? 'an ' : 'a ') + f.kind), text: f.text, rows: [] };
    if (f.mag < 50) o.rows.push(['How bright', 'About magnitude ' + mag(f.mag) + ' in all, but spread out, so it needs a dark sky.']);
    o.rows.push(['How far', (f.ly >= 1e6 ? (f.ly / 1e6).toFixed(1) + ' million' : comma(f.ly)) + ' light years, roughly.']);
    if (f.mag < 50) o.rows.push(['The light you see', f.ly > 1e6 ? 'left it ' + (f.ly / 1e6).toFixed(1) + ' million years ago, before there were any modern humans.' : f.ly > 30000 ? 'left it about ' + comma(f.ly) + ' years ago, when people already looked up but none could write.' : f.ly > 9000 ? 'left it about ' + comma(f.ly) + ' years ago, before anyone could write.' : 'left it around ' + year(Math.round((now - f.ly) / 50) * 50) + (() => { const e = C.yearEvent(Math.round(now - f.ly), Math.min(60, f.ly * 0.05)); return e ? ', about when ' + e[1] : ''; })() + '.']);
    return o;
  }
  function figure(id, S) {
    const f = C.byCon[id], o = { id: 'figure:' + id, title: f.name, sub: T.cap(f.meaning) + ', a constellation', text: f.note, rows: [] };
    const k = S.cons.indexOf(id); let b = -1; for (let i = 0; i < S.bright; i++) if (S.con[i] === k) { b = i; break; }
    if (b >= 0) o.rows.push(['Brightest star', C.starName(S, b) + ', magnitude ' + mag(S.mag[b]) + '.']);
    o.rows.push(['Real or not', 'The stars of a constellation are at very different distances. They only look like neighbours from here.']);
    return o;
  }
  const milky = () => ({ id: 'milkyway', title: 'The Milky Way', sub: 'Our own galaxy, seen from inside', text: 'A flat disc of a few hundred billion stars, too many and too faint to see one by one. The dark lanes are clouds of dust.', rows: [['How far', 'The brightest clouds, towards the Archer, are thousands of light years away. The centre lies about 27,000 light years off, behind them.'], ['On this page', 'Its brightness follows real outlines drawn by an observer, with fine detail from the density of real stars.']] });

  const api = { star, planet, moon, sun, mist, figure, milky, starColour, comma, mag, minus, sig, year };
  root.Cards = api;
  if (node) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
