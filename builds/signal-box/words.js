/* Words: what the game says. Kept apart, so that one thing has one name everywhere. */
(() => {
  'use strict';
  const node = typeof module !== 'undefined', B = node ? require('./bells.js') : globalThis.Bells;
  /* what is new in each shift: a sentence for the list, and one for the beginning */
  const NEW = [
    ['Bells, gates, and two signals.', 'The early shift has gone home, and the box is yours. The express is through. People are waiting at the gates.'],
    ['Trains from both sides, and the distant signal.', 'Trains come from both sides now. Between them runs an express that should not have to slow down.'],
    ['Seven trains and a busy road.', 'Market day. Half the county wants to cross, and seven trains want to pass.'],
    ['Points, and a loop in which a slow train can wait.', 'A goods train comes first, and an express is right behind it. Let the goods train wait in the loop.'],
    ['Eight trains. Two of them have to be overtaken.', 'Everybody is going to the sea today. Look at the list of trains, and decide who waits in the loop.'],
    ['Watch the last vehicle of every train.', 'Every train carries a red lamp on its last vehicle. No lamp means that something is still out there on the line.'],
    ['A branch line with only one track.', 'Here a branch line leaves for Tarnside. It has only one track, so one train at a time.'],
    ['People change from one train to the other.', 'Two trains meet here, and people want to change. Do not let the first one go too early.'],
    ['Night, snow, and something on the line.', 'It has been snowing since noon. Be ready for anything.'],
  ];
  const beats = c => { const g = B.groups(c); return g.length === 1 ? `${g[0]} beats` : g.join(', pause, '); };
  const where = side => ({ W: 'left', E: 'right', N: 'middle' })[side];
  /* advice(S, a): a piece of advice from Line.advise in words */
  function advice(S, a) {
    if (!a) return null; const t = a.train && a.train.name;
    if (a.side) {
      const q = S.near[a.side], key = `on the ${where(a.side)} bell`;
      return ({ 'answer offer': () => `Say yes to ${q.name}. Ring the same code back ${key}: ${beats(a.code)}.`, 'answer entering': () => `Answer ${q.name}: ${beats(a.code)} ${key}.`, 'answer out': () => `Answer ${q.name}: ${beats(a.code)} ${key}. Then the line there is free for the next train.`, 'answer danger': () => `Your signals are back. Now answer ${q.name}: ${beats(a.code)} ${key}.`, 'answer free': () => `Answer ${q.name}: ${beats(a.code)} ${key}.`, 'answer free2': () => `Answer ${q.name}: ${beats(a.code)} ${key}.`,
        tell: () => `${cap(t)} has gone out. Tell ${q.name} that it is coming: ${beats(a.code)} ${key}.`, clear: () => `The last vehicle of ${t} is in, with its red lamp. Tell ${q.name} that the section is empty: ${beats(a.code)} ${key}.`, lamp: () => `${cap(t)} has no red lamp at its end. Part of it must still be out there. Warn ${q.name}: ${beats(a.code)} ${key}.`, offer: () => `Ask ${q.name} whether the line is clear for ${t}, ${an(a.train.k.name)}: ${beats(a.code)} ${key}.` })[a.why]();
    }
    const l = S.lever[a.lever], n = a.lever, last = { home: `It lets ${t || 'the train'} into your station.`, start: `It lets ${t || 'the train'} go on.` }[l.role];
    if (a.why === 'danger') return `Quick, stop everything that way: put lever ${n} back.`;
    if (!a.pull) return l.kind === 'gate' ? `No train is near. Open the gates to the road: put lever ${n} back.` : l.kind === 'lock' ? `Put lever ${n} back. It locks the points, and they have to move.` : l.kind === 'point' ? `Put lever ${n} back, so that the points lie straight.` : `The train is past. Put lever ${n} back, ${lower(l.name)}.`;
    return l.kind === 'gate' ? `Shut the gates to the road: pull lever ${n}.` : l.kind === 'far' ? `All signals behind it are clear, so pull lever ${n}, the distant signal. Then the driver need not slow down.` : l.kind === 'lock' ? `Pull lever ${n}. It locks the points, so that they cannot move under the train.` : l.kind === 'point' ? `Pull lever ${n} to set the points for ${t || 'the train'}.` : `Pull lever ${n}, ${lower(l.name)}. ${last}`;
  }
  const cap = s => s[0].toUpperCase() + s.slice(1), lower = s => s[0].toLowerCase() + s.slice(1), an = s => (/^[aeiou]/.test(s) ? 'an ' : 'a ') + s;
  const half = m => { const h = Math.round(m * 2) / 2, w = Math.floor(h); return h === 0 ? 'no time' : h === 0.5 ? 'half a minute' : h > w ? `${w === 1 ? 'one' : w} and a half minutes` : `${w} minute${w === 1 ? '' : 's'}`; };
  /* where(S, tr): the state of a train in a few words, for the list */
  function state(S, tr) {
    const q = S.near[tr.from]; if (tr.at === 'far') return ''; if (tr.at === 'offered') return `${q.name} is asking`; if (tr.at === 'taken') return 'about to leave ' + q.name; if (tr.at === 'gone') return 'gone';
    if (tr.at === 'in') return tr.refuse ? 'will not go: wrong way' : tr.v < 1 ? 'waiting at your home signal' : 'on its way'; if (tr.start) return 'on its way to ' + S.near[tr.to].name; if (tr.v < 1 && tr.called >= 0 && !tr.wait) return 'at the platform'; return tr.v < 1 ? 'waiting for your starter' : 'coming in';
  }
  const HOW = [
    ['A line of railway is cut into sections, and only one train may be in a section. At each end of it sits somebody like you.', 'When a box next door has a train for you, it asks with its bell. You ring the same code back, and the train may come. For the next section, you ask.'],
    ['The home signal lets a train into your station, the starter lets it out. The distant signal stands far out and tells the driver early whether both are clear.', 'The levers hold each other: a signal cannot be cleared while the gates are open, and the gates cannot be opened while the signal is clear. If a lever is held, the game tells you by which.'],
    ['Ring by tapping the key in the right rhythm, or touch Codes and choose. Keys: A, G and L ring the bells from left to right; 1 to 9, then 0, -, = and Backspace move the levers; H is for What now, F for Faster.'],
    ['What is real: the bell codes are from the British rules of 1960, and the locking is worked out as it was for real levers. What is not: a short “attention” beat before most codes is left out, trains and sections are much shorter, the clock runs six times as fast, and every signal falls back by itself behind a train, which only some did. The places are invented.'],
  ];
  const api = { NEW, HOW, advice, beats, half, state, where, cap, lower, an }; if (node) module.exports = api; else globalThis.Words = api;
})();
