/* The pattern book: real structures, drafted for a loom whose treadles lift
   the shafts. test.mjs checks each one for the thing that makes it what it is. */
(function (root) {
  'use strict';
  const D = root.Draft || require('./draft.js');
  const { dye, makeDraft, straight, mirrored } = D;

  const digits = s => Array.from(s.replace(/[^0-9a-g]/g, ''), c => parseInt(c, 17));
  const press = a => (typeof a === 'string' ? digits(a) : a).map(t => t ? 1 << (t - 1) : 0);
  const rep = (a, n) => [].concat(...Array.from({ length: n }, () => a));
  const runs = pairs => [].concat(...pairs.map(([n, c]) => Array(n).fill(c)));
  /* A small repeat is laid out several times, so there is room to change it. */
  const tile = (a, least) => rep(a, Math.max(1, Math.ceil(least / a.length)));
  const TWILL22 = [[1, 2], [2, 3], [3, 4], [1, 4]];

  function draft(o) {
    const th = typeof o.threading === 'string' ? digits(o.threading) : o.threading;
    const tr = Array.isArray(o.treadling) || typeof o.treadling === 'string' ? press(o.treadling) : o.treadling.masks;
    const wc = o.warpColors || [0], fc = o.weftColors || [1];
    const W = D.lcm(th.length, wc.length), H = D.lcm(tr.length, fc.length);
    const least = o.least || 16;
    const wide = tile(rep(th, W / th.length), least), high = tile(rep(tr, H / tr.length), least);
    return makeDraft(Object.assign({}, o, { threading: wide, treadling: high, palette: o.colours.map(c => c[0] === '#' ? c : dye(c)), warpColors: wc, weftColors: fc }));
  }

  /* ---- satin counting ---- */
  const satinTie = (n, step, face) => Array.from({ length: n }, (_, r) => {
    const s = r * step % n + 1;
    return face === 'warp' ? straight(n).filter(x => x !== s) : [s];
  });

  /* ---- damask and twill blocks ---- */
  function unitThreading(profile, per) { return [].concat(...profile.map(b => straight(per).map(s => s + b * per))); }

  /* ---- tartan: a count such as "DB/22 K2 DB2" turns at the first and last stripe ---- */
  function sett(count) {
    const s = count.trim().split(/\s+/).map(x => { const m = x.match(/^([A-Z]+)\/?(\d+)$/); return [+m[2], m[1]]; });
    return s.concat(s.slice(1, -1).reverse());
  }
  function tartan(count, names, colours) {
    const list = runs(sett(count)).map(c => names.indexOf(c));
    return draft({ threading: '1234', tieup: TWILL22, treadling: '1234', shafts: 4, colours, warpColors: list, weftColors: list, perCm: 14, fibre: 'wool' });
  }

  /* ---- summer and winter ---- */
  const SW = {
    unit: b => [1, b + 3, 2, b + 3],
    /* rows: which blocks show the pattern weft */
    treadles(rows, blocks) {
      const all = straight(blocks).map(b => b + 2), t = [[1, 2], all];
      for (const r of rows) for (const tie of [1, 2]) t.push([tie].concat(all.filter(s => !r[s - 3])));
      return t;
    }
  };
  function summerWinter() {
    const rows = [[1, 0, 0, 1], [0, 1, 0, 1], [0, 0, 1, 0], [1, 1, 0, 1]], prof = [0, 1, 2, 3, 3, 2, 1, 0], again = [0, 1, 2, 3, 3, 2, 1, 0];
    const tr = [], fc = [], ft = [];
    for (const r of again) for (let i = 0; i < 4; i++) { tr.push(3 + r * 2 + i % 2, i % 2 + 1); fc.push(1, 0); ft.push(1.25, 0.62); }
    return draft({ threading: [].concat(...prof.map(SW.unit)), tieup: SW.treadles(rows, 4), treadling: tr, shafts: 6, colours: ['wool', 'indigo'], weftColors: fc, weftThick: ft, set: { rowGap: 0.72, warpWide: 0.92, weftWide: 0.86 }, perCm: 9, fibre: 'cotton' });
  }

  /* ---- overshot: pattern rows with a plain row between each ---- */
  function overshot(o) {
    const tr = [], fc = [], ft = []; let i = 0;
    for (const [t, n] of o.rows) for (let k = 0; k < n; k++) { tr.push(t, (o.tabby || [5, 6])[i++ % 2]); fc.push(1, 0); ft.push(1.5, 0.55); }
    return draft({ threading: o.threading, tieup: o.tieup, treadling: tr, shafts: 4, colours: o.colours, weftColors: fc, weftThick: ft, set: { rowGap: 0.78, warpWide: 0.84, weftWide: 0.98 }, perCm: 9, fibre: 'wool' });
  }

  /* ---- krokbragd: three rows make one line of pattern ---- */
  function krokbragd() {
    // each line gives the colours seen on shafts 1, 2 and 3
    const R = 0, W = 1, Y = 2, B = 3, G = 4;
    const lines = [[R, R, R], [R, R, R], [B, B, B], [W, B, B], [W, W, B], [Y, W, W], [Y, Y, W], [Y, Y, W], [Y, W, W], [W, W, B], [W, B, B], [B, B, B], [R, R, R], [R, R, R], [W, R, R], [W, R, G], [W, G, G], [G, G, R], [G, R, Y], [R, R, Y]];
    const all = [].concat(...lines.map(l => [l, l]));
    return draft({ threading: '1232', tieup: [[2, 3], [1, 3], [1, 2]], treadling: '123', shafts: 3, colours: ['madder', 'wool', 'weld', 'indigodark', 'green'], warpColors: [1], weftColors: [].concat(...all), set: { rowGap: 0.24, warpWide: 0.5, weftWide: 0.8 }, perCm: 4, fibre: 'wool' });
  }

  const BOOK = [
    {
      id: 'plain', group: 'Over one, under one', name: 'Plain weave', shafts: 2,
      text: ['Every weft thread goes over one warp thread and under the next, and the next row does the opposite.', 'It has the most crossings a cloth can have, so it is firm and hard to pull out of shape: shirts, sheets, sails and canvas.', 'Look for a fine chequer with no line running any way.'],
      make: () => draft({ threading: '12', tieup: [[1], [2]], treadling: '12', shafts: 2, colours: ['linen', 'wool'], fibre: 'linen', perCm: 10 })
    },
    {
      id: 'basket', group: 'Over one, under one', name: 'Basket weave',
      text: ['Plain weave done in pairs: two warp threads and two rows act as one.', 'Fewer crossings make it softer and looser than plain weave. Hopsack jackets are woven this way.', 'Look for small squares, each made of two threads side by side.'],
      make: () => draft({ threading: '1122', tieup: [[1], [2]], treadling: '1122', shafts: 2, colours: ['indigo', 'indigolight'], fibre: 'cotton', perCm: 9 })
    },
    {
      id: 'rep', group: 'Over one, under one', name: 'Rep weave',
      text: ['The warp threads are packed so closely that the weft cannot be seen at all, and a thick row takes turns with a thin one.', 'Dense and heavy, good for rugs and table mats. The pattern comes from which colour of warp is lifted over the thick row.', 'Look for firm ridges across the cloth and blocks that change places.'],
      make: () => {
        const A = rep([1, 2], 6), B = rep([3, 4], 6);
        const th = A.concat(B, A, B, rep([3, 4], 6), A, B, A), tr = [], ft = [];
        const block = (thick, thin, n) => { for (let i = 0; i < n; i++) { tr.push(thick, thin); ft.push(1.6, 0.32); } };
        block(1, 2, 5); block(2, 1, 5); block(1, 2, 2); block(2, 1, 5); block(1, 2, 5); block(2, 1, 2);
        return draft({ threading: th.slice(0, 48), tieup: [[1, 4], [2, 3]], treadling: tr, shafts: 4, colours: ['madder', 'weld', 'walnut'], warpColors: [0, 1], weftColors: [2], weftThick: ft, set: { rowGap: 2, warpWide: 2.1, weftWide: 1.8 }, perCm: 10, fibre: 'cotton' });
      }
    },
    {
      id: 'krokbragd', group: 'Over one, under one', name: 'Krokbragd',
      text: ['A weft-faced weave on only three shafts: the warp is widely spaced and the rows are beaten down until they hide it.', 'Three rows make one line of pattern, and each of the three shows on its own shaft, so colour alone does the drawing. Thick and warm, good for rugs and covers.', 'Look for small upright tongues of colour that fit into each other, and long floats on the back.'],
      make: krokbragd
    },
    {
      id: 'twill', group: 'Twills', name: 'Two-and-two twill',
      text: ['Each thread goes over two and under two, and every row starts one thread further along.', 'It bends more easily than plain weave and can be packed closer, so it makes warm cloth that hangs well: blankets, tweed, jackets.', 'Look for the slanting lines. They lean the same way on both sides once you turn the cloth over.'],
      make: () => draft({ threading: '1234', tieup: TWILL22, treadling: '1234', shafts: 4, colours: ['wool', 'green'], perCm: 8 })
    },
    {
      id: 'denim', group: 'Twills', name: 'Denim twill',
      text: ['Each warp thread goes over three rows and under one, so nearly all of the face is warp.', 'With an indigo warp and an undyed weft this is the twill of jeans: hard wearing, blue outside and pale inside.', 'Look for steep lines on the face, then turn it over and see the colour go.'],
      make: () => draft({ threading: '1234', tieup: [[1, 2, 3], [2, 3, 4], [1, 3, 4], [1, 2, 4]], treadling: '1234', shafts: 4, colours: ['indigo', 'wool'], fibre: 'cotton', perCm: 16, set: { rowGap: 1.25, warpWide: 1.12, weftWide: 1.05 } })
    },
    {
      id: 'broken', group: 'Twills', name: 'Broken twill',
      text: ['A three-and-one twill with two of its four rows swapped, so the slanting line never gets going.', 'It feels as supple as twill but does not twist to one side, and is often used for work clothes and blankets.', 'Look for a scattered surface where you would expect stripes.'],
      make: () => draft({ threading: '1234', tieup: [[1, 2, 3], [2, 3, 4], [1, 3, 4], [1, 2, 4]], treadling: '1243', shafts: 4, colours: ['moorit', 'linen'], fibre: 'wool', perCm: 9, set: { rowGap: 1.15, warpWide: 1.08, weftWide: 1.02 } })
    },
    {
      id: 'herringbone', group: 'Twills', name: 'Herringbone',
      text: ['A two-and-two twill whose threading turns round every eight threads, skipping a shaft as it turns.', 'The skip puts opposite threads side by side, so no float grows longer than two and the cloth lies flat. A favourite for coats.', 'Look for the clean cut where two slants meet and do not quite line up.'],
      make: () => draft({ threading: '1234 1234 2143 2143', tieup: TWILL22, treadling: '1234', shafts: 4, colours: ['wool', 'walnut'], perCm: 9 })
    },
    {
      id: 'point', group: 'Twills', name: 'Point twill',
      text: ['A two-and-two twill whose threading runs up the shafts and straight back down, like a mirror.', 'The slants meet in true points, at the price of a float of three where they turn. Good for scarves and borders.', 'Look for the zigzag, and compare its sharp points with herringbone.'],
      make: () => draft({ threading: '1234 1234 321 4321 432'.replace(/ /g, ''), tieup: TWILL22, treadling: '1234', shafts: 4, colours: ['weld', 'indigodark'], perCm: 8 })
    },
    {
      id: 'rosepath', group: 'Twills', name: 'Rosepath',
      text: ['An eight-thread threading that goes 1 2 3 4 1 4 3 2, much used in Scandinavia.', 'Four shafts and the same few treadles give a whole family of small diamonds and zigzags, so it is a good threading to play with.', 'Look for the little diamond with a dot in it, framed by a crossing line.'],
      make: () => draft({ threading: '12341432', tieup: TWILL22, treadling: '12341432', shafts: 4, colours: ['wool', 'madder'], perCm: 7 })
    },
    {
      id: 'gooseeye', group: 'Twills', name: 'Goose eye',
      text: ['The slant runs through the four shafts almost twice before it turns, and the rows turn in the same way.', 'It makes diamonds inside diamonds from an ordinary two-and-two tie-up. A classic for blankets and towels.', 'Look for the rings of the eye, one inside the next.'],
      make: () => draft({ threading: '12341234321432', tieup: TWILL22, treadling: '12341234321432', shafts: 4, colours: ['wool', 'indigo'], perCm: 7 })
    },
    {
      id: 'diamond8', group: 'Twills', name: 'Eight-shaft diamond',
      text: ['With eight shafts a twill can mix long and short steps: here over three, under one, over one, under three.', 'The threading and the rows both mirror, so the lines close into large diamonds with fine ones inside.', 'Look for thick and thin lines running side by side.'],
      make: () => draft({ threading: mirrored(straight(8)), tieup: straight(8).map(t => [0, 1, 2, 4].map(k => (t - 1 + k) % 8 + 1)), treadling: mirrored(straight(8)), shafts: 8, colours: ['wool', 'logwood'], perCm: 8 })
    },
    {
      id: 'houndstooth', group: 'Checks and tartans', name: 'Houndstooth',
      text: ['An ordinary two-and-two twill, with four dark threads and four light ones in both directions.', 'Nothing in the weave knows about teeth. They appear because the slant of the twill cuts across the edge of each colour.', 'Look for the hooks at two corners of every square.'],
      make: () => draft({ threading: '1234', tieup: TWILL22, treadling: '1234', shafts: 4, colours: ['wool', 'black'], warpColors: runs([[4, 1], [4, 0]]), weftColors: runs([[4, 1], [4, 0]]), perCm: 7 })
    },
    {
      id: 'shepherd', group: 'Checks and tartans', name: 'Shepherd\u2019s check',
      text: ['The same twill with six dark and six light threads. Counts differ from mill to mill, but the squares are always even.', 'At this size the squares read as squares and the teeth shrink to a rough edge. A plain, useful check for shawls and jackets.', 'Look at a mixed square: dark and light slants of equal width.'],
      make: () => draft({ threading: '1234', tieup: TWILL22, treadling: '1234', shafts: 4, colours: ['wool', 'walnut'], warpColors: runs([[6, 1], [6, 0]]), weftColors: runs([[6, 1], [6, 0]]), perCm: 8 })
    },
    {
      id: 'gunclub', group: 'Checks and tartans', name: 'Gun club check',
      text: ['A shepherd\u2019s check in which the dark squares take turns between two colours.', 'The light ground stays the same, so the cloth looks quiet from far off and lively close to. Woven for country jackets.', 'Look for the squares where the two dark colours meet.'],
      make: () => draft({ threading: '1234', tieup: TWILL22, treadling: '1234', shafts: 4, colours: ['wool', 'greendark', 'madderlight'], warpColors: runs([[6, 1], [6, 0], [6, 2], [6, 0]]), weftColors: runs([[6, 1], [6, 0], [6, 2], [6, 0]]), perCm: 9 })
    },
    {
      id: 'glen', group: 'Checks and tartans', name: 'Prince of Wales check',
      text: ['Four-and-four stripes take turns with two-and-two stripes in both directions, over a two-and-two twill, with a fine coloured line on top.', 'Without the coloured line it is usually called a glen check. The two names are often used for the same cloth.', 'Look for four kinds of square: houndstooth, fine check, and two sorts of narrow stripe.'],
      make: () => {
        const four = rep(runs([[4, 1], [4, 0]]), 5), two = rep(runs([[2, 1], [2, 0]]), 8);
        const list = four.concat(two); list[40 + 14] = 2; list[40 + 15] = 2; list[40 + 18] = 2; list[40 + 19] = 2;
        return draft({ threading: '1234', tieup: TWILL22, treadling: '1234', shafts: 4, colours: ['wool', 'black', 'madder'], warpColors: list, weftColors: list, perCm: 11 });
      }
    },
    {
      id: 'blackwatch', group: 'Checks and tartans', name: 'Black Watch tartan',
      text: ['The Government sett: blue, black and green in a two-and-two twill. The stripes run DB/22 K2 DB2 K2 DB2 K16 G16 K2 G16 K16 DB16 K2 DB/2 and turn back at both ends.', 'The same order is used for warp and weft, which is what makes a check a tartan.', 'Look for the pairs of thin black lines, and for squares where two colours mix thread by thread.'],
      source: 'Sett in the proportions of Scottish Register of Tartans no. 277.',
      count: 'DB/22 K2 DB2 K2 DB2 K16 G16 K2 G16 K16 DB16 K2 DB/2',
      make: () => tartan('DB/22 K2 DB2 K2 DB2 K16 G16 K2 G16 K16 DB16 K2 DB/2', ['DB', 'K', 'G'], ['#2b4478', '#17161a', '#2a6344'])
    },
    {
      id: 'stewart', group: 'Checks and tartans', name: 'Royal Stewart tartan',
      text: ['The red sett: R/72 B8 K12 Y4 K4 W4 K4 G16 R8 K4 R4 W/4, turning back at both ends.', 'One repeat is 212 threads wide, so a narrow scarf shows it only a few times. Wide cloth such as a kilt or blanket lets it breathe.', 'Look for how few pure colours there are: only where a stripe crosses itself.'],
      source: 'Sett in the proportions of Scottish Register of Tartans no. 3958.',
      count: 'R/72 B8 K12 Y4 K4 W4 K4 G16 R8 K4 R4 W/4',
      make: () => tartan('R/72 B8 K12 Y4 K4 W4 K4 G16 R8 K4 R4 W/4', ['R', 'B', 'K', 'Y', 'W', 'G'], ['#b01c22', '#28417a', '#17161a', '#dfb431', '#ece5d6', '#1f5c3e'])
    },
    {
      id: 'logcabin', group: 'Checks and tartans', name: 'Log cabin',
      text: ['Only plain weave. Dark and light threads take turns, and at each block two of the same colour sit side by side and swap the order.', 'It makes a bold pattern on the simplest loom there is, so it is a favourite first project.', 'Look for upright pinstripes in one block and level ones in the next.'],
      make: () => {
        const list = rep([1, 0], 8).concat(rep([0, 1], 8));
        return draft({ threading: '12', tieup: [[1], [2]], treadling: '12', shafts: 2, colours: ['wool', 'indigodark'], warpColors: list, weftColors: list, perCm: 7 });
      }
    },
    {
      id: 'shadow', group: 'Checks and tartans', name: 'Shadow weave',
      text: ['Dark and light threads take turns in both directions, and each light thread hangs two shafts away from the dark one before it.', 'Most of it is plain weave. Where the order shifts, a float of two draws a fine outline.', 'Look for the pattern to fade and come back as you move away.'],
      make: () => {
        const seq = [1, 1, 2, 2, 3, 3, 4, 4, 1, 1, 4, 4, 3, 3, 2, 2], pairs = [].concat(...seq.map(s => [s, (s + 1) % 4 + 1]));
        return draft({ threading: pairs, tieup: TWILL22, treadling: pairs, shafts: 4, colours: ['wool', 'cochineal'], warpColors: [1, 0], weftColors: [1, 0], perCm: 8 });
      }
    },
    {
      id: 'satin5', group: 'Satin and damask', name: 'Five-end satin',
      text: ['Each warp thread goes over four rows and under one, and no two of those single crossings ever touch.', 'With so few crossings, spread so evenly, the threads lie smooth and catch the light. Good for linings and dress cloth, not for hard wear.', 'Look for shine and no slanting line. Tilt the light and it changes.'],
      make: () => draft({ threading: '12345', tieup: satinTie(5, 2, 'warp'), treadling: '12345', shafts: 5, colours: ['cochineal', 'cochineal'], weftColors: [1], fibre: 'silk', perCm: 24, set: { rowGap: 1.25, warpWide: 1.62, weftWide: 0.95 } })
    },
    {
      id: 'satin8', group: 'Satin and damask', name: 'Eight-end satin',
      text: ['The same idea on eight shafts: over seven, under one, with each crossing three threads on from the last.', 'Longer floats give more shine and a heavier drape, and snag more easily.', 'Look for the back. It is nearly all weft, a cloth of the other colour.'],
      make: () => draft({ threading: '12345678', tieup: satinTie(8, 3, 'warp'), treadling: '12345678', shafts: 8, colours: ['weld', 'madder'], fibre: 'silk', perCm: 30, set: { rowGap: 1.3, warpWide: 1.7, weftWide: 1 } })
    },
    {
      id: 'damask', group: 'Satin and damask', name: 'Damask blocks',
      text: ['Five-end satin in some squares and its reverse in the others. Both use one colour of thread.', 'The pattern is made only of light: warp and weft lie at right angles and shine at different moments. Used for table linen.', 'Look at it from two directions, or turn it over: the squares swap.'],
      make: () => {
        const prof = [0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 1, 1], five = straight(5), warpA = satinTie(5, 2, 'warp'), weft = satinTie(5, 2, 'weft');
        const tie = [0, 1].flatMap(b => five.map((_, r) => {
          const w = warpA[r], f = weft[(r + 1) % 5];
          return b === 0 ? w.concat(f.map(s => s + 5)) : f.concat(w.map(s => s + 5));
        }));
        return draft({ threading: unitThreading(prof, 5), tieup: tie, treadling: unitThreading(prof, 5), shafts: 10, colours: ['#d8d3c4', '#d8d3c4'], weftColors: [1], fibre: 'linen', perCm: 18, set: { rowGap: 1, warpWide: 1.08, weftWide: 1.08 } });
      }
    },
    {
      id: 'twillblocks', group: 'Satin and damask', name: 'Twill blocks',
      text: ['Three-and-one twill in some squares and one-and-three in the others, so warp and weft take turns to show.', 'It needs four shafts for each block and gives a firm, flat, two-sided cloth. Good for towels and blankets.', 'Look at the edges of the squares: they are clean because every thread changes there.'],
      make: () => {
        const prof = [0, 0, 0, 0, 1, 1, 1, 1], w = [[1, 2, 3], [2, 3, 4], [1, 3, 4], [1, 2, 4]], f = [[2], [3], [4], [1]];
        const tie = [0, 1].flatMap(b => [0, 1, 2, 3].map(r => b === 0 ? w[r].concat(f[r].map(s => s + 4)) : f[r].concat(w[r].map(s => s + 4))));
        return draft({ threading: unitThreading(prof, 4), tieup: tie, treadling: unitThreading(prof, 4), shafts: 8, colours: ['wool', 'indigo'], fibre: 'cotton', perCm: 9 });
      }
    },
    {
      id: 'waffle', group: 'Texture and lace', name: 'Waffle weave',
      text: ['Long warp floats and long weft floats form the walls of a square, and each float inside is shorter than the one before.', 'After washing the floats pull in and the cloth folds into deep cells that hold water and warm air. Good for towels.', 'Look for the pit in the middle of each cell. The other side has cells too, set half a step across.'],
      make: () => draft({ threading: mirrored(straight(6)), tieup: straight(6).map(t => straight(6).filter(s => s === t || t - s >= 2)), treadling: mirrored(straight(6)), shafts: 6, colours: ['#d9cfb8', '#d9cfb8'], weftColors: [1], fibre: 'cotton', perCm: 7, relief: 1 })
    },
    {
      id: 'huck', group: 'Texture and lace', name: 'Huck lace',
      text: ['Plain weave in which groups of five threads are let off some crossings, so small floats of warp and weft stand side by side.', 'The floats pull together in the wash and open tiny holes between the groups. Light and pretty in linen, for curtains and cloths.', 'Look for the holes at the corners where four groups meet.'],
      make: () => draft({ threading: [2, 3, 2, 3, 2, 1, 4, 1, 4, 1], tieup: [[2, 4], [1, 4], [1, 3], [2, 3]], treadling: '1212134343', shafts: 4, colours: ['#e4dcc8', '#e4dcc8'], weftColors: [1], fibre: 'linen', perCm: 9, set: { rowGap: 1, warpWide: 0.74, weftWide: 0.74 } })
    },
    {
      id: 'mockleno', group: 'Texture and lace', name: 'Mock leno',
      text: ['Threads work in threes. Inside a group they hold each other close, and between groups they push apart.', 'It gives an airy cloth with a real grid of holes, without the crossed warp threads of true leno.', 'Look for bundles of three with light coming through between them.'],
      make: () => draft({ threading: '121343', tieup: [[1, 4], [1, 2], [2, 3], [3, 4]], treadling: '121343', shafts: 4, colours: ['wool', 'indigolight'], fibre: 'cotton', perCm: 8, set: { rowGap: 1, warpWide: 0.74, weftWide: 0.74 } })
    },
    {
      id: 'mso', group: 'Texture and lace', name: 'M\u2019s and O\u2019s',
      text: ['Two blocks on four shafts. While one weaves nearly plain, the other lets the weft float over four threads and under four.', 'The floating block draws in and the plain one swells into a rounded shape. An old way to weave linen towels.', 'Look for squares that seem to have become circles.'],
      make: () => {
        const A = digits('12123434'), B = digits('13132424');
        return draft({ threading: A.concat(A, B, B), tieup: [[1, 2], [3, 4], [1, 3], [2, 4]], treadling: rep([1, 2], 8).concat(rep([3, 4], 8)), shafts: 4, colours: ['wool', 'indigolight'], fibre: 'linen', perCm: 9 });
      }
    },
    {
      id: 'honeycomb', group: 'Texture and lace', name: 'Honeycomb',
      text: ['Fine rows weave one set of squares while they float behind the other, and a thick row marks each change.', 'With nothing to hold it straight, the thick thread bends round the woven squares. Purely for looks: cushions and hangings.', 'Look for a straight thread that has become a wave.'],
      make: () => {
        const tr = [], fc = [], ft = [];
        const cell = (a, b) => { for (let i = 0; i < 4; i++) { tr.push(a, b); fc.push(0, 0); ft.push(0.75, 0.75); } }, line = () => { tr.push(1, 2); fc.push(1, 1); ft.push(1.5, 1.5); };
        line(); cell(3, 4); line(); cell(5, 6);
        return draft({ threading: rep([1, 2], 4).concat(rep([3, 4], 4)), tieup: [[1, 3], [2, 4], [1, 3, 4], [2, 3, 4], [1, 2, 3], [1, 2, 4]], treadling: tr, shafts: 4, colours: ['wool', 'madder'], weftColors: fc, weftThick: ft, fibre: 'wool', perCm: 7, set: { rowGap: 0.9, warpWide: 0.9, weftWide: 0.88 } });
      }
    },
    {
      id: 'bedford', group: 'Texture and lace', name: 'Bedford cord',
      text: ['Each row weaves one cord and floats behind the next, then the rows change over. Two plain threads mark the line between cords.', 'The hidden floats pull the face into rounded ribs that run the length of the cloth. Strong and smart, for trousers and upholstery.', 'Look at the back, where all the floats are kept.'],
      make: () => draft({ threading: [1, 2].concat(rep([3, 4], 5), [1, 2], rep([5, 6], 5)), tieup: [[1, 3, 5, 6], [2, 3, 4, 5], [1, 4, 5, 6], [2, 3, 4, 6]], treadling: '1234', shafts: 6, colours: ['#c6b48f', '#c6b48f'], weftColors: [1], fibre: 'cotton', perCm: 14, set: { rowGap: 0.95, warpWide: 1.12, weftWide: 0.9 } })
    },
    {
      id: 'summerwinter', group: 'Block patterns', name: 'Summer and winter',
      text: ['A thick pattern thread takes turns with a fine plain row, and every fourth warp thread ties it down.', 'No float is longer than three, however large the pattern, and each new block costs only one more shaft. This is the weave used to weave a word.', 'Look at both sides: one mostly dark, the other mostly light.'],
      make: summerWinter
    },
    {
      id: 'honeysuckle', group: 'Block patterns', name: 'Honeysuckle overshot',
      text: ['A thick wool thread skips over a plain linen or cotton cloth. Honeysuckle is a well known 26-thread overshot threading on four shafts.', 'Overshot was a favourite for American bed coverlets. The plain rows between keep the cloth sound even if the wool wears away.', 'Look for three tones: solid floats, plain ground, and the half tone where the two are mixed.'],
      source: 'Threading as in The Weaver, vol. 3 no. 3, after M. M. Atwater\u2019s Shuttle-Craft Book.',
      make: () => overshot({
        threading: '43214343232121212323434123', tieup: [[1, 2], [1, 4], [3, 4], [2, 3], [1, 3], [2, 4]], colours: ['wool', 'indigo'],
        rows: [[1, 1], [2, 1], [3, 1], [4, 1], [1, 3], [2, 3], [3, 6], [2, 3], [1, 3], [4, 1], [3, 1], [2, 1], [1, 1]]
      })
    },
    {
      id: 'monksbelt', group: 'Block patterns', name: 'Monk\u2019s belt',
      text: ['The simplest overshot: two blocks that are exact opposites, so there are no half tones.', 'A coloured thread floats over one block or the other on a plain ground. Used for borders, curtains and table runners.', 'Look for a crisp two-tone pattern of small and large squares.'],
      source: 'Threading as in Dryad leaflet no. 89.',
      make: () => overshot({
        threading: '12343434121212341212123434341234', tieup: [[3, 4], [1, 2], [1, 3], [2, 4]], tabby: [3, 4], colours: ['wool', 'madder'],
        rows: [[1, 2], [2, 6], [1, 6], [2, 2], [1, 6], [2, 6], [1, 2], [2, 2]]
      })
    },
    {
      id: 'doublesquares', group: 'Two cloths at once', name: 'Double weave squares',
      text: ['Two plain cloths, one dark and one light, woven at the same time. At every square they pass through each other and change places.', 'Between the squares the layers are quite separate, so each square is a small pocket. Warm, and the same on both sides with colours swapped.', 'Look for solid colour. No other weave here gives squares with no mixing at all.'],
      make: () => {
        const prof = [0, 0, 0, 0, 1, 1, 1, 1];
        // Dark threads are on odd shafts, light on even. Rows go dark, light, dark, light.
        // The cloth on top lifts one of its own threads; the cloth below lifts all of the top one as well.
        const A = [[1], [1, 3, 2], [3], [1, 3, 4]];            // dark on top
        const B = [[2, 4, 1], [2], [2, 4, 3], [4]];            // light on top
        const plus = a => a.map(s => s + 4);
        const tie = A.map((a, i) => a.concat(plus(B[i]))).concat(B.map((b, i) => b.concat(plus(A[i]))));
        return draft({ threading: unitThreading(prof, 4), tieup: tie, treadling: unitThreading(prof, 4), shafts: 8, colours: ['wool', 'indigodark'], warpColors: [1, 0], weftColors: [1, 0], fibre: 'wool', perCm: 14, set: { rowGap: 1, warpWide: 1.75, weftWide: 1.75 } });
      }
    },
    {
      id: 'double', group: 'Two cloths at once', name: 'Double weave, two layers',
      text: ['Half of the threads weave a cloth on top and the other half weave a second one underneath, on the same loom at the same time.', 'Nothing joins them, so they come apart in the hand. Weavers join them at one edge for double width, or at both for a tube.', 'Look at Checks: this is the one cloth in the book that does not hold together.'],
      make: () => draft({ threading: '1234', tieup: [[1], [1, 2, 3], [3], [1, 3, 4]], treadling: '1234', shafts: 4, colours: ['weld', 'indigo'], warpColors: [1, 0], weftColors: [1, 0], fibre: 'wool', perCm: 14, set: { rowGap: 1, warpWide: 1.8, weftWide: 1.8 } })
    }
  ];

  const cache = {};
  function get(id) {
    const b = BOOK.find(x => x.id === id);
    if (!b) return null;
    if (!cache[id]) { const d = b.make(); d.name = b.name; cache[id] = d; }
    return D.cloneDraft(cache[id]);
  }
  const api = { BOOK, get, SW, sett, runs, rep, press, digits, satinTie, TWILL22 };
  root.Library = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
