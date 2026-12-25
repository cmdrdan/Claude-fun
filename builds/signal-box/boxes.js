/* Boxes: three signal boxes along one invented line, and the shifts to be worked in them.
   Trains run to the right (dir 1, "east") or to the left (dir -1, "west"). x is measured along the picture, 0 to 1280; a section of line reaches 2000 further on each side.
   Levers: kind far (distant signal), stop (home or starter), point, lock, gate. */
(() => {
  'use strict';
  const L = (n, kind, name, more) => ({ n, kind, name, ...more });
  const HONEY = {
    id: 'honeyfield', name: 'Honeyfield Crossing', near: { W: 'Larkham', E: 'Wickend' },
    tracks: { east: 422, west: 460 },
    levers: [
      L(1, 'far', 'East distant', { x: -260, dir: 1, homes: [2], all: [2, 3] }), L(2, 'stop', 'East home', { x: 470, dir: 1, on: 'east', role: 'home', zone: [['east', 470, 1215]], gate: true, into: 'E' }), L(3, 'stop', 'East starter', { x: 1215, dir: 1, on: 'east', role: 'start', out: 'E' }),
      L(4, 'gate', 'Gates'),
      L(5, 'stop', 'West starter', { x: 65, dir: -1, on: 'west', role: 'start', out: 'W' }), L(6, 'stop', 'West home', { x: 810, dir: -1, on: 'west', role: 'home', zone: [['west', 65, 810]], gate: true }), L(7, 'far', 'West distant', { x: 1540, dir: -1, homes: [6], all: [5, 6] })],
    needs: { 1: [2, 3], 2: [4], 6: [4], 7: [5, 6] }, bars: [], holds: {},
    junctions: [], gates: { lever: 4, x0: 585, x1: 695 },
    stops: [{ dir: 1, on: ['east'], x: 1165, from: 740, to: 1185 }, { dir: -1, on: ['west'], x: 110, from: 90, to: 545 }],
    clear: { W: ['east', 540], E: ['west', 740] }, coaches: 5,
  };
  const GULL = {
    id: 'gullcliff', name: 'Gullcliff', near: { W: 'Sandle', E: 'Marram' },
    tracks: { loop: 366, east: 422, west: 460 },
    levers: [
      L(1, 'far', 'East distant', { x: -480, dir: 1, homes: [2], all: [2, 8] }), L(2, 'stop', 'East home', { x: 190, dir: 1, on: 'east', role: 'home', zone: [['east', 190, 935], ['cin', 230, 360]] }), L(3, 'stop', 'Home to loop', { x: 190, dir: 1, on: 'east', role: 'home', side: true, zone: [['east', 190, 300], ['cin', 230, 360], ['loop', 340, 935]] }),
      L(4, 'lock', 'Lock on 5', { zone: [['east', 188, 330], ['cin', 230, 360]] }), L(5, 'point', 'Points to loop', { zone: [['east', 188, 330], ['cin', 230, 360]] }), L(6, 'point', 'Points from loop', { zone: [['cout', 940, 1060], ['east', 960, 1080]] }),
      L(7, 'stop', 'Loop starter', { x: 935, dir: 1, on: 'loop', role: 'start', out: 'E' }), L(8, 'stop', 'East starter', { x: 935, dir: 1, on: 'east', role: 'start', out: 'E' }),
      L(9, 'stop', 'West starter', { x: 65, dir: -1, on: 'west', role: 'start', out: 'W' }), L(10, 'stop', 'West home', { x: 1120, dir: -1, on: 'west', role: 'home', zone: [['west', 65, 1120]] }), L(11, 'far', 'West distant', { x: 1800, dir: -1, homes: [10], all: [9, 10] })],
    needs: { 1: [2, 8], 2: [4], 3: [4, 5], 7: [6], 11: [9, 10] }, bars: [[2, 5], [8, 6]], holds: { 4: [5] },
    junctions: [{ at: 230, dir: 1, on: 'east', lever: 5, by: 'cin', to: 360, into: 'loop' }, { at: 935, dir: 1, on: 'loop', lever: 0, by: 'cout', to: 1060, into: 'east' }],
    stops: [{ dir: 1, on: ['east', 'loop'], x: 905, from: 440, to: 925 }, { dir: -1, on: ['west'], x: 110, from: 90, to: 545 }],
    clear: { W: ['east', 270], E: ['west', 1040] }, coaches: 5,
  };
  const FELL = {
    id: 'fell', name: 'Fell Junction', near: { W: 'Slatebeck', E: 'Highmoor', N: 'Tarnside' },
    tracks: { branch: 366, east: 422, west: 460 },
    levers: [
      L(1, 'far', 'East distant', { x: -480, dir: 1, homes: [2], all: [2, 6] }), L(2, 'stop', 'East home', { x: 190, dir: 1, on: 'east', role: 'home', zone: [['east', 190, 935], ['cin', 230, 360], ['cb', 240, 400]] }), L(3, 'stop', 'Home to branch', { x: 190, dir: 1, on: 'east', role: 'home', side: true, zone: [['east', 190, 300], ['cin', 230, 360], ['cb', 240, 400], ['branch', 340, 935]] }),
      L(4, 'lock', 'Lock on 5', { zone: [['east', 188, 330], ['cin', 230, 360]] }), L(5, 'point', 'Points to branch', { zone: [['east', 188, 330], ['cin', 230, 360]] }),
      L(6, 'stop', 'East starter', { x: 935, dir: 1, on: 'east', role: 'start', out: 'E' }), L(7, 'stop', 'Branch starter', { x: 935, dir: 1, on: 'branch', role: 'start', out: 'N' }), L(8, 'stop', 'Branch home', { x: 1010, dir: -1, on: 'branch', role: 'home', zone: [['branch', 340, 1010], ['cin', 230, 360]] }),
      L(9, 'stop', 'Branch to west', { x: 430, dir: -1, on: 'branch', role: 'start', out: 'W' }), L(10, 'point', 'Points to west', { zone: [['cb', 240, 400], ['east', 188, 385], ['cin', 230, 360], ['west', 225, 330], ['branch', 380, 431]] }),
      L(11, 'stop', 'West starter', { x: 430, dir: -1, on: 'west', role: 'start', out: 'W' }), L(12, 'stop', 'West home', { x: 1010, dir: -1, on: 'west', role: 'home', zone: [['west', 430, 1010]] }), L(13, 'far', 'West distant', { x: 1690, dir: -1, homes: [12], all: [11, 12] })],
    needs: { 1: [2, 6], 2: [4], 3: [4, 5], 9: [10], 13: [11, 12] }, bars: [[2, 5], [2, 10], [3, 10], [3, 8], [7, 8], [10, 11]], holds: { 4: [5] },
    junctions: [{ at: 230, dir: 1, on: 'east', lever: 5, by: 'cin', to: 360, into: 'branch' }, { at: 400, dir: -1, on: 'branch', lever: 0, by: 'cb', to: 240, into: 'west' }],
    stops: [{ dir: 1, on: ['east', 'branch'], x: 905, from: 455, to: 925 }, { dir: -1, on: ['branch'], x: 465, from: 455, to: 925 }, { dir: -1, on: ['west'], x: 465, from: 455, to: 925 }],
    clear: { W: ['east', 270], E: ['west', 930], N: ['branch', 930] }, single: 'N', coaches: 4,
  };
  /* joined(track, x): how high a joining line lies between two tracks */
  const JOIN = { cin: [230, 422, 360, 366], cout: [935, 366, 1060, 422], cb: [240, 460, 400, 366] };
  const yOf = (box, track, x) => {
    const j = JOIN[track]; if (j) { const k = Math.max(0, Math.min(1, (x - j[0]) / (j[2] - j[0]))), e = k * k * (3 - 2 * k); return j[1] + (j[3] - j[1]) * e; }
    if (track === 'branch' && x > 950) { const k = Math.min(1.6, (x - 950) / 330); return 366 - 34 * k * k; }
    return box.tracks[track];
  };
  /* The cars of each kind of train, engine first. */
  const CAR = { pacific: 128, tank: 74, mogul: 106, coach: 86, wagon: 40, tarp: 40, fish: 48, van: 48 }, GAP = 4;
  const KIND = {
    express: { code: '4', name: 'express', v: 150, up: 17, cars: box => ['pacific', ...Array(box.coaches).fill('coach')] },
    stop: { code: '3-1', name: 'stopping train', v: 112, up: 26, cars: () => ['tank', 'coach', 'coach', 'coach'] },
    goods: { code: '3', name: 'goods train', v: 72, up: 13, cars: () => ['mogul', 'wagon', 'tarp', 'wagon', 'wagon', 'tarp', 'wagon', 'van'] },
    fast: { code: '3-1-1', name: 'fast goods train', v: 105, up: 15, cars: () => ['mogul', 'fish', 'fish', 'fish', 'fish', 'van'] },
    light: { code: '2-3', name: 'engine on its own', v: 100, up: 24, cars: () => ['tank'] },
  };
  /* Shifts. A train: kind, from, to, t (seconds after the start when the next box offers it), calls (it stops at the platform).
     loop: better put it in the loop. after: it should leave only after that other train. meets: people change from that train into this one. */
  const T = (id, kind, from, to, t, more) => ({ id, kind, from, to, t, calls: kind === 'stop', ...more });
  const SHIFTS = [
    { box: HONEY, name: 'The first train', start: 485, road: 0.05, opening: true, trains: [T('a', 'stop', 'W', 'E', 27), T('b', 'stop', 'W', 'E', 104)] },
    { box: HONEY, name: 'Both ways', start: 610, road: 0.07, trains: [T('a', 'stop', 'E', 'W', 3), T('b', 'express', 'W', 'E', 40), T('c', 'stop', 'W', 'E', 92), T('d', 'express', 'E', 'W', 118)] },
    { box: HONEY, name: 'Market day', start: 540, road: 0.16, trains: [T('a', 'goods', 'W', 'E', 3), T('b', 'stop', 'E', 'W', 28), T('c', 'express', 'W', 'E', 84), T('d', 'fast', 'E', 'W', 104), T('e', 'stop', 'W', 'E', 140), T('f', 'express', 'E', 'W', 172), T('g', 'stop', 'E', 'W', 212)] },
    { box: GULL, name: 'The loop', start: 665, trains: [T('a', 'goods', 'W', 'E', 3, { loop: true, after: 'b' }), T('b', 'express', 'W', 'E', 36), T('c', 'stop', 'E', 'W', 80)] },
    { box: GULL, name: 'Holiday Saturday', start: 590, trains: [T('a', 'stop', 'W', 'E', 3, { loop: true, after: 'b' }), T('b', 'express', 'W', 'E', 30), T('c', 'stop', 'E', 'W', 56), T('d', 'goods', 'W', 'E', 118, { loop: true, after: 'f' }), T('e', 'fast', 'E', 'W', 142), T('f', 'express', 'W', 'E', 164), T('g', 'express', 'E', 'W', 212), T('h', 'stop', 'W', 'E', 252)] },
    { box: GULL, name: 'The last wagon', start: 890, trains: [T('a', 'goods', 'W', 'E', 3, { loop: true, after: 'c', lost: 3 }), T('b', 'stop', 'E', 'W', 22), T('c', 'express', 'W', 'E', 58), T('d', 'fast', 'E', 'W', 88)] },
    { box: FELL, name: 'The branch', start: 700, trains: [T('a', 'stop', 'W', 'N', 3), T('b', 'stop', 'E', 'W', 40), T('c', 'stop', 'N', 'W', 104), T('d', 'express', 'W', 'E', 128)] },
    { box: FELL, name: 'The connection', start: 970, trains: [T('a', 'stop', 'W', 'N', 3, { meets: 'b' }), T('b', 'stop', 'E', 'W', 14), T('c', 'express', 'W', 'E', 66), T('d', 'goods', 'E', 'W', 100), T('e', 'stop', 'N', 'W', 144, { meets: 'f' }), T('f', 'stop', 'W', 'E', 138), T('g', 'express', 'E', 'W', 200)] },
    { box: FELL, name: 'Snow', start: 1070, night: true, trains: [T('a', 'stop', 'N', 'W', 3), T('b', 'express', 'W', 'E', 34), T('c', 'stop', 'E', 'W', 74), T('d', 'stop', 'W', 'N', 118), T('e', 'express', 'E', 'W', 146), T('f', 'goods', 'W', 'E', 176)], danger: { from: 'E', train: 'b', what: 'Sheep on the line' } },
  ];
  /* another(n): any number of further days, each always the same for the same number. The first ones leave more time between the trains */
  function another(n) {
    let s = (n * 2654435761) >>> 0; const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    for (let i = 0; i < 5; i++) rnd(); const box = [HONEY, GULL, FELL][n % 3], trains = [], m = 9 + Math.floor(rnd() * 3); let t = 3, last = { W: -99, E: -99, N: -99 }; const ease = 1.35 - Math.min(n, 18) * 0.02;
    for (let i = 0; i < m; i++) {
      let from = rnd() < 0.5 ? 'W' : 'E', to = from === 'W' ? 'E' : 'W', kind = ['express', 'stop', 'stop', 'goods', 'fast', 'light'][Math.floor(rnd() * 6)];
      if (box === FELL && rnd() < 0.34) { kind = rnd() < 0.85 ? 'stop' : 'light'; if (rnd() < 0.5) { from = 'W'; to = 'N'; } else { from = 'N'; to = 'W'; } }
      t = Math.max(t, last[from] + 34 * ease); trains.push(T('abcdefghijkl'[i], kind, from, to, Math.round(t))); last[from] = t; t += (17 + rnd() * 24) * ease;
    }
    if (box === GULL) trains.forEach((a, i) => { const b = trains.slice(i + 1).find(q => q.from === 'W'); if (a.from === 'W' && b && b.kind === 'express' && b.t - a.t < 58 && (a.kind === 'goods' || a.kind === 'stop') && !a.loop) { a.loop = true; a.after = b.id; } });
    return { box, name: `Day ${n}`, start: 480 + Math.floor(rnd() * 10) * 60, road: box === HONEY ? 0.09 + rnd() * 0.08 : 0, night: rnd() < 0.3 && box === FELL, trains };
  }
  const api = { SHIFTS, BOXES: [HONEY, GULL, FELL], KIND, CAR, GAP, JOIN, yOf, another }; if (typeof module !== 'undefined') module.exports = api; else globalThis.Boxes = api;
})();
