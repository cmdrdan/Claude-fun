/* Bells: the code that signal boxes spoke with each other, and an ear for it. A code is written as groups of beats: 3-1 is three beats, a pause, one beat.
   The codes are those of the British regulations of 1960. */
(() => {
  'use strict';
  const CODES = {
    '4': ['offer', 'express', 'Is the line clear for an express?'],
    '3-1': ['offer', 'stop', 'Is the line clear for a stopping train?'],
    '3': ['offer', 'goods', 'Is the line clear for a goods train?'],
    '3-1-1': ['offer', 'fast', 'Is the line clear for a fast goods train?'],
    '2-3': ['offer', 'light', 'Is the line clear for an engine on its own?'],
    '2': ['entering', null, 'Train entering section'],
    '2-1': ['arrived', null, 'Train out of section'],
    '4-5': ['nolamp', null, 'Train passed without tail lamp'],
    '6': ['danger', null, 'Obstruction, danger'],
  };
  const groups = c => c.split('-').map(Number), beats = c => groups(c).reduce((a, b) => a + b, 0);
  /* when each beat of a code falls, in seconds */
  const BEAT = 0.26, REST = 0.62;
  function times(c) { const r = []; let t = 0; for (const g of groups(c)) { for (let i = 0; i < g; i++) { r.push(t); t += BEAT; } t += REST - BEAT; } return r; }
  const long = c => { const t = times(c); return t[t.length - 1]; };
  /* read(at): what did these taps say? at: the moment of each tap, in seconds. People tap fast or slowly, so only the rhythm counts: a pause is a gap clearly longer than the other gaps.
     likely: the codes that would make sense right now; a rhythm that lies between two codes is read as the one of these. Returns a code, or null when it is none of the known ones. */
  function read(at, known = Object.keys(CODES), likely = []) {
    const n = at.length, gap = []; for (let i = 1; i < n; i++) gap.push(at[i] - at[i - 1]);
    let best = null, most = 0;
    for (const c of known) {
      if (beats(c) !== n) continue; const g = groups(c); let i = 0, within = 0, pause = Infinity;
      g.forEach((k, j) => { for (let q = 1; q < k; q++) within = Math.max(within, gap[i++]); if (j < g.length - 1) pause = Math.min(pause, gap[i++]); });
      let s; if (g.length === 1) { const lo = Math.min(...gap, 9), hi = Math.max(...gap, 0); s = n < 2 || hi < lo * 1.55 || hi < 0.19 ? 3 : 0.5; } else s = within ? pause / within : pause > 0.45 ? 2 : 1.1; if (g.length > 1 && s < 1.25) s = 0.4 * s; if (s > 1.2 && likely.includes(c)) s *= 3;
      if (s > most) { most = s; best = c; }
    }
    return best;
  }
  /* patience(at, likely): how many seconds to wait after the last tap before the code is read. Somebody who has rung what is expected gets a quick answer; somebody who is only half way through may take a long pause. */
  function patience(at, likely = []) {
    const n = at.length, gap = []; for (let i = 1; i < n; i++) gap.push(at[i] - at[i - 1]); const own = Math.min(2.2, 3.4 * Math.min(0.5, ...gap)), done = likely.includes(read(at, undefined, likely)), more = likely.some(c => beats(c) > n);
    return done ? (more ? Math.max(1.2, own) : 0.8) : more ? 2.4 : Math.max(1, own);
  }
  const NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
  const write = c => { const g = groups(c); return g.length === 1 ? `${g[0]} beat${g[0] === 1 ? '' : 's'}` : g.join(', pause, '); };
  const say = c => groups(c).map(g => NUM[g]).join(', pause, ');
  const api = { CODES, groups, beats, times, long, read, patience, write, say, BEAT, REST }; if (typeof module !== 'undefined') module.exports = api; else globalThis.Bells = api;
})();
