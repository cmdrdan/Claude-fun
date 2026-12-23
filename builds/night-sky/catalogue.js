/* What is up there: unpacks the stars, knows the names, the misty patches, and the short stories. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined';
  const A = node ? require('./astro.js') : root.Astro;
  const RAW = node ? require('./stars.js') : root.SKY_STARS;
  const FIG = node ? require('./figures.js') : root.SKY_FIGURES;
  const D2R = A.D2R;

  function bytes(b64) {
    if (typeof atob === 'function') { const s = atob(b64), n = s.length, u = new Uint8Array(n); for (let i = 0; i < n; i++) u[i] = s.charCodeAt(i); return u; }
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  // Bright stars (to magnitude 6.5), 19 bytes each: right ascension and declination (3 bytes each), magnitude
  // (x1000 + 2000), colour index ((B-V + 0.4) x 50, 255 unknown), yearly drift in right ascension and
  // declination (milliarcseconds), distance (5000 log2(parsecs / 0.5), 0 unknown), constellation, Hipparcos number.
  // Faint stars, 8 bytes each: position, magnitude ((m - 6) x 100), colour index.
  function unpackStars() {
    const n = RAW.count, nb = RAW.bright, a = bytes(RAW.a), b = bytes(RAW.b);
    const S = { n, bright: nb, pos: new Float32Array(n * 3), mag: new Float32Array(n), bv: new Float32Array(n), pmra: new Int16Array(nb), pmde: new Int16Array(nb), pc: new Float32Array(nb), con: new Uint8Array(nb), hip: new Int32Array(nb), ra: new Float64Array(n), de: new Float64Array(n), name: {}, desig: {}, cons: RAW.con.split(' ') };
    const u24 = (u, o) => u[o] | u[o + 1] << 8 | u[o + 2] << 16, i16 = (u, o) => (u[o] | u[o + 1] << 8) << 16 >> 16;
    for (let i = 0; i < n; i++) {
      let u = a, o = i * 19;
      if (i >= nb) { u = b; o = (i - nb) * 8; }
      S.ra[i] = u24(u, o) / 16777216 * A.TAU; S.de[i] = (u24(u, o + 3) / 16777215 * 180 - 90) * D2R;
      let c;
      if (i < nb) {
        S.mag[i] = ((u[o + 6] | u[o + 7] << 8) - 2000) / 1000; c = u[o + 8];
        S.pmra[i] = i16(u, o + 9); S.pmde[i] = i16(u, o + 11);
        const d = u[o + 13] | u[o + 14] << 8; S.pc[i] = d ? 0.5 * Math.pow(2, d / 5000) : 0;
        S.con[i] = u[o + 15]; S.hip[i] = u24(u, o + 16);
      } else { S.mag[i] = u[o + 6] / 100 + 6; c = u[o + 7]; }
      S.bv[i] = c === 255 ? NaN : c / 50 - 0.4;
    }
    for (const t of RAW.names.split(';')) { const p = t.split(':'); S.name[+p[0]] = p[1]; }
    for (const t of RAW.desig.split(';')) { const p = t.split(':'); S.desig[+p[0]] = [p[1], p[2]]; }
    place(S, 2000);
    return S;
  }
  // move the stars along their own slow drifts to a given year
  function place(S, year) {
    const t = (year - 2000) / 1000 * A.AS2R;
    for (let i = 0; i < S.n; i++) {
      const ra = S.ra[i], de = S.de[i], cr = Math.cos(ra), sr = Math.sin(ra), cd = Math.cos(de), sd = Math.sin(de);
      let x = cd * cr, y = cd * sr, z = sd;
      if (i < S.bright && t) { const p = S.pmra[i] * t, q = S.pmde[i] * t; x += -sr * p - sd * cr * q; y += cr * p - sd * sr * q; z += cd * q; const l = Math.sqrt(x * x + y * y + z * z); x /= l; y /= l; z /= l; }
      S.pos[i * 3] = x; S.pos[i * 3 + 1] = y; S.pos[i * 3 + 2] = z;
    }
    S.year = year;
  }

  const GREEK = { Alp: 'Alpha', Bet: 'Beta', Gam: 'Gamma', Del: 'Delta', Eps: 'Epsilon', Zet: 'Zeta', Eta: 'Eta', The: 'Theta', Iot: 'Iota', Kap: 'Kappa', Lam: 'Lambda', Mu: 'Mu', Nu: 'Nu', Xi: 'Xi', Omi: 'Omicron', Pi: 'Pi', Rho: 'Rho', Sig: 'Sigma', Tau: 'Tau', Ups: 'Upsilon', Phi: 'Phi', Chi: 'Chi', Psi: 'Psi', Ome: 'Omega' };
  const figures = FIG.map((f) => ({ id: f[0], name: f[1], meaning: f[2], ra: f[3] * D2R, dec: f[4] * D2R, v: A.fromRaDec(f[3] * D2R, f[4] * D2R), lines: f[5].split(';').map((s) => s.split(',').map(Number)), note: f[6] }));
  const byCon = {}; figures.forEach((f) => { byCon[f.id] = f; });

  // The name people would use, or a plain description
  function starName(S, i) {
    if (S.name[i]) return S.name[i];
    if (i >= S.bright) return 'A faint star';
    const con = byCon[S.cons[S.con[i]]], d = S.desig[i];
    if (d && d[0]) { const [g, k] = d[0].split('-'); if (GREEK[g]) return GREEK[g] + (k ? ' ' + k : '') + ' in ' + con.name; }
    if (d && d[1]) return 'Star ' + d[1] + ' in ' + con.name;
    return 'A star in ' + con.name;
  }

  // One or two sentences for the stars people ask about
  const STORY = {
    Sirius: 'The brightest star of the night, mostly because it is close. A dead star the size of the Earth circles it.',
    Canopus: 'The second brightest star of the night, hidden for good from most of Europe and the northern United States. Spacecraft use it to find their way.',
    Arcturus: 'An old giant that has run out of fuel at its centre and swollen to about 25 times the width of the Sun.',
    'Rigil Kentaurus': 'Alpha Centauri, the nearest star system to ours. It is three stars; the eye sees the light of the two large ones as one.',
    Toliman: 'The smaller partner of Alpha Centauri. To the eye the two are one point of light.',
    Vega: 'It will be the pole star in about 12,000 years, as the Earth slowly wobbles.',
    Capella: 'Really two yellow giants circling each other every 104 days, too close together to see apart.',
    Rigel: 'A blue supergiant, one of the most powerful stars you can see with your own eyes.',
    Procyon: 'The name is Greek for "before the dog", because it rises just ahead of Sirius.',
    Achernar: 'It spins so fast that it is far wider round the middle than from pole to pole.',
    Betelgeuse: 'A red supergiant so wide that in the Sun\'s place it would swallow Mars. One day, perhaps in 100,000 years, it will explode.',
    Hadar: 'One of the two Pointers that show the way to the Southern Cross.',
    Altair: 'It turns once in about nine hours. The Sun takes nearly a month.',
    Acrux: 'The foot of the Southern Cross and its brightest star. A telescope splits it in two.',
    Aldebaran: 'The eye of the bull. It only seems to belong to the V of stars around it, which is more than twice as far away.',
    Spica: 'Two hot stars circling so closely that they pull each other into egg shapes.',
    Antares: 'The name means "rival of Mars", for its colour. It is a red supergiant hundreds of times wider than the Sun.',
    Pollux: 'The nearest giant star to us. A planet bigger than Jupiter circles it.',
    Castor: 'It looks like one star and is really six, in three pairs.',
    Fomalhaut: 'A young star with a wide ring of dust around it.',
    Deneb: 'Its distance is hard to measure, but it is certainly enormous: it outshines the Sun tens of thousands of times over.',
    Regulus: 'The heart of the lion, almost exactly on the path the Sun and planets follow, so the Moon sometimes covers it.',
    Polaris: 'The Pole Star. It is not especially bright. It is special because the Earth\'s axis points almost straight at it, so it hardly moves all night.',
    Mizar: 'Look closely: a faint companion, Alcor, sits beside it. Splitting the two is an old test of eyesight.',
    Alcor: 'The faint companion of Mizar in the handle of the Plough. An old test of eyesight.',
    Algol: 'The Demon Star. Every 2 days and 21 hours a dimmer companion passes in front and it fades to a third of its light for a few hours.',
    Mira: 'A pulsing red giant. Over 11 months it swells and shrinks, from easily seen to far too faint for the eye. The page draws it at one fixed brightness.',
    Dubhe: 'With Merak it makes the pair that points to the Pole Star.',
    Merak: 'With Dubhe it makes the pair that points to the Pole Star.',
    Alnitak: 'The eastern star of Orion\'s belt.',
    Alnilam: 'The middle star of Orion\'s belt, and the farthest and most powerful of the three.',
    Mintaka: 'The western star of Orion\'s belt. It lies almost on the celestial equator, so it rises due east and sets due west from anywhere on Earth.',
    Alcyone: 'The brightest of the Pleiades, a family of stars born together about 100 million years ago.',
    Thuban: 'The pole star when the pyramids were being built.',
    Kochab: 'One of the two Guardians that circle the Pole Star.',
    Albireo: 'Through a small telescope it splits into a gold star and a blue one.',
    Shaula: 'The sting at the end of the Scorpion\'s tail.',
    Gacrux: 'The top of the Southern Cross, and the nearest red giant to us.',
    Mimosa: 'A hot blue star, second brightest in the Southern Cross.',
    Bellatrix: 'Orion\'s other shoulder.',
    Saiph: 'Orion\'s other knee. It is as hot as Rigel, and so looks blue-white.',
    Alphard: 'The name is Arabic for "the solitary one": there is no other bright star near it.',
    Denebola: 'The tail of the lion.',
    Alpheratz: 'One corner of the Great Square of Pegasus, though it belongs to Andromeda.',
    Enif: 'The nose of the winged horse, an orange supergiant.',
    Peacock: 'It had no English name until the 1930s, when Britain\'s Royal Air Force needed one for its navigators.',
    Avior: 'It had no English name until the 1930s, when Britain\'s Royal Air Force needed one for its navigators.'
  };

  // Things that look like mist: [id, name, short kind, ra, dec, long axis, short axis (arcminutes), tilt, magnitude, light years, text, glow]
  const MIST = [
    ['m31', 'Andromeda Galaxy', 'galaxy', 10.685, 41.269, 170, 50, 35, 3.4, 2.5e6, 'A whole galaxy like ours, larger than the Milky Way. This is the farthest thing most people can see with their own eyes.', 1],
    ['m33', 'Triangulum Galaxy', 'galaxy', 23.462, 30.660, 60, 38, 23, 5.7, 2.7e6, 'A smaller galaxy than ours, for very dark nights only.', 1],
    ['lmc', 'Large Magellanic Cloud', 'galaxy', 80.894, -69.756, 520, 400, 170, 0.6, 160000, 'A small galaxy that keeps ours company. It looks like a torn-off piece of the Milky Way.', 1],
    ['smc', 'Small Magellanic Cloud', 'galaxy', 13.187, -72.829, 250, 140, 45, 2.3, 200000, 'A dwarf galaxy, companion of the Milky Way and of the Large Cloud.', 1],
    ['m42', 'Orion Nebula', 'cloud of gas', 83.822, -5.391, 45, 38, 0, 4.0, 1340, 'A cloud of gas where stars are being born, lit by the young stars inside it. It is the middle spot of Orion\'s sword.', 1],
    ['m45', 'Pleiades', 'cluster of stars', 56.75, 24.117, 110, 110, 0, 1.5, 440, 'The Seven Sisters. Most people count six; the whole family has more than a thousand stars, about 100 million years old.', 0],
    ['m44', 'Beehive Cluster', 'cluster of stars', 130.10, 19.67, 80, 80, 0, 4.0, 610, 'To the eye a small cloud. Binoculars turn it into dozens of stars.', 1],
    ['hyades', 'Hyades', 'cluster of stars', 66.75, 15.87, 330, 330, 0, 0.5, 153, 'The V of the Bull\'s face, the nearest star cluster of its size to us.', 0],
    ['double', 'Double Cluster', 'pair of star clusters', 35.2, 57.14, 65, 32, 90, 4.0, 7500, 'Two clusters side by side in Perseus, one misty patch to the eye.', 1],
    ['omega', 'Omega Centauri', 'globular cluster', 201.697, -47.480, 30, 27, 0, 3.9, 17000, 'A ball of about ten million stars, probably the core of a small galaxy that ours swallowed.', 1],
    ['tuc47', '47 Tucanae', 'globular cluster', 6.024, -72.081, 26, 26, 0, 4.1, 14700, 'A ball of about a million old stars, right beside the Small Magellanic Cloud.', 1],
    ['m13', 'Hercules Cluster', 'globular cluster', 250.423, 36.461, 16, 16, 0, 5.8, 22200, 'A ball of several hundred thousand stars. In 1974 astronomers beamed a radio greeting at it.', 1],
    ['m22', 'Sagittarius Cluster', 'globular cluster', 279.100, -23.905, 22, 22, 0, 5.1, 10600, 'One of the nearest of the great star balls.', 1],
    ['m7', "Ptolemy's Cluster", 'cluster of stars', 268.46, -34.79, 70, 70, 0, 4.4, 980, 'A bright knot by the Scorpion\'s sting, noted by Ptolemy nearly 1,900 years ago.', 1],
    ['m6', 'Butterfly Cluster', 'cluster of stars', 265.08, -32.25, 25, 25, 0, 4.7, 1600, 'A small sparkling group just above the Scorpion\'s sting.', 1],
    ['m8', 'Lagoon Nebula', 'cloud of gas', 270.92, -24.38, 70, 36, 90, 5.2, 4100, 'A glowing cloud above the spout of the Teapot, where stars are forming.', 1],
    ['carina', 'Carina Nebula', 'cloud of gas', 161.27, -59.87, 90, 80, 0, 3.4, 8500, 'Larger and brighter than the Orion Nebula, but only for southern skies.', 1],
    ['ic2602', 'Southern Pleiades', 'cluster of stars', 160.74, -64.40, 100, 100, 0, 1.9, 490, 'A loose bright cluster around the star Theta Carinae.', 0],
    ['m35', "Cluster at the Twins' feet", 'cluster of stars', 92.27, 24.33, 26, 26, 0, 5.4, 2800, 'A faint patch by the foot of Castor.', 1],
    ['m41', 'Cluster below Sirius', 'cluster of stars', 101.5, -20.76, 36, 36, 0, 4.9, 2300, 'A misty spot four degrees, two thumbs, under Sirius.', 1],
    ['coalsack', 'Coalsack', 'cloud of dust', 187.8, -62.9, 390, 270, 90, 99, 600, 'Not a hole in the Milky Way but a cloud of cold dust in front of it. Aboriginal Australians see it as the head of an emu.', 0]
  ].map((f) => ({ id: f[0], name: f[1], kind: f[2], v: A.fromRaDec(f[3] * D2R, f[4] * D2R), ra: f[3] * D2R, dec: f[4] * D2R, major: f[5], minor: f[6], tilt: f[7] * D2R, mag: f[8], ly: f[9], text: f[10], glow: f[11] }));

  // Years people know, for "the light you see left it when..."
  const YEARS = [[-2560, 'the Great Pyramid was being built'], [-1750, 'Hammurabi was writing down his laws in Babylon'], [-1325, 'Tutankhamun was buried'], [-776, 'the first recorded Olympic Games were held'], [-508, 'Athens was becoming a democracy'], [-323, 'Alexander the Great died'], [-221, 'China was first united under one emperor'], [-44, 'Julius Caesar was killed'],
    [79, 'Vesuvius buried Pompeii'], [105, 'paper was first described in China'], [150, 'Ptolemy was drawing up his star list in Alexandria'], [330, 'Constantinople became the capital of Rome'], [476, 'the last Roman emperor of the west was removed'], [537, 'Hagia Sophia was finished'], [622, 'Muhammad moved to Medina'], [762, 'Baghdad was founded'], [800, 'Charlemagne was crowned emperor'], [868, 'the oldest dated printed book was made in China'], [964, 'al-Sufi wrote his Book of Fixed Stars'], [1066, 'William of Normandy won the Battle of Hastings'], [1088, 'the University of Bologna began'], [1150, 'Angkor Wat was being finished'], [1215, 'Magna Carta was sealed'], [1271, 'Marco Polo set out for China'], [1325, 'the Aztecs founded Tenochtitlan'], [1347, 'the Black Death reached Europe'], [1420, 'Ulugh Beg was building his observatory in Samarkand'], [1450, 'Machu Picchu was being built'], [1453, 'Constantinople fell to the Ottomans'], [1492, 'Columbus reached the Americas'], [1522, 'the first ship to sail round the world came home'], [1543, 'Copernicus put the Sun at the centre'], [1572, 'Tycho Brahe saw a new star blaze up'], [1609, 'Galileo turned a telescope to the sky'], [1632, 'the Taj Mahal was begun'], [1666, 'the Great Fire burned London'], [1687, 'Newton explained gravity'], [1704, 'Newton published his book on light'], [1721, 'Bach finished the Brandenburg Concertos'], [1758, "Halley's Comet came back as he had foretold"], [1769, 'James Watt patented his steam engine'], [1776, 'the United States declared independence'], [1781, 'William Herschel found Uranus'], [1789, 'the French Revolution began'], [1804, 'Haiti became independent'], [1815, 'Napoleon lost at Waterloo'], [1824, "Beethoven's Ninth Symphony was first played"], [1838, 'the distance to a star was first measured'], [1846, 'Neptune was found'], [1859, 'Darwin published On the Origin of Species'], [1869, 'the Suez Canal opened'], [1876, 'Alexander Graham Bell made the first telephone call'], [1889, 'the Eiffel Tower opened'], [1895, 'X-rays were discovered'], [1903, 'the Wright brothers flew'], [1912, 'the Titanic sank'], [1922, "Tutankhamun's tomb was opened"], [1928, 'penicillin was discovered'], [1930, 'Pluto was found'], [1937, 'the Golden Gate Bridge opened'], [1945, 'the Second World War ended'], [1947, 'India and Pakistan became independent'], [1953, 'Everest was climbed for the first time'], [1957, 'Sputnik was launched'], [1961, 'Yuri Gagarin became the first person in space'], [1969, 'people first walked on the Moon'], [1977, 'the two Voyager spacecraft were launched'], [1981, 'the first Space Shuttle flew'], [1986, "Halley's Comet last came by"], [1989, 'the Berlin Wall came down'], [1990, 'the Hubble telescope was launched'], [1994, 'Nelson Mandela became president'], [1997, 'the first small rover drove on Mars'], [2001, 'Wikipedia began'], [2004, 'two rovers landed on Mars'], [2008, 'the Large Hadron Collider was switched on'], [2012, 'the Curiosity rover landed on Mars'], [2015, 'a spacecraft first flew past Pluto'], [2019, 'the first picture of a black hole was shown'], [2022, 'the Webb telescope sent its first pictures']];
  function yearEvent(year, slack) { let b = null; for (const y of YEARS) { const d = Math.abs(y[0] - year); if (d <= slack && (!b || d < b[2])) b = [y[0], y[1], d]; } return b; }

  const api = { unpackStars, place, starName, figures, byCon, STORY, MIST, YEARS, yearEvent, GREEK };
  root.Catalogue = api;
  if (node) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
