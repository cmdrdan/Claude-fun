/* Words: what the game says. Kept apart, so that one thing has one name everywhere. */
(() => {
  'use strict';
  const node = typeof module !== 'undefined', B = node ? require('./bells.js') : globalThis.Bells, L = node ? require('./line.js') : globalThis.Line;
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
  const beats = B.write, where = side => ({ W: 'left', E: 'right', N: 'middle' })[side];
  /* advice(S, a): a piece of advice from Line.advise in words: what has happened, what to do, and why */
  function advice(S, a) {
    if (!a) return null; const t = a.train ? a.train.name : 'the train', T = cap(t);
    if (a.side) {
      const q = S.near[a.side], key = `on the ${where(a.side)} bell`, code = beats(a.code);
      return ({ 'answer offer': () => `${q.name} asks whether it may send you ${an(a.train.k.name)}. To say yes, ring the same back ${key}: ${code}.`, 'answer entering': () => `${q.name} says that ${t} is on its way to you. Ring back that you have heard it: ${code} ${key}.`, 'answer out': () => `${q.name} says that ${t} has arrived. Ring the same back ${key}: ${code}. That frees the line for the next train.`,
        'answer danger': () => `${q.name} rings danger, and nothing may go there now. Your signals say stop, so answer: ${code} ${key}.`, 'answer free': () => `${q.name} says that the line is free again. Ring the same back ${key}: ${code}.`, 'answer free2': () => `${q.name} says that the wagons are fetched. Ring the same back ${key}: ${code}.`,
        tell: () => `${T} has gone out. Tell ${q.name} that it is coming: ${code} ${key}.`, clear: () => `The last vehicle of ${t} is in, with its red lamp. So the section from ${q.name} is empty. Tell them: ${code} ${key}.`, lamp: () => `${T} has no red lamp at its end. Part of it must still be out there. Warn ${q.name}: ${code} ${key}.`,
        offer: () => `${T} wants to go on to ${q.name}. Ask whether the line is clear for ${an(a.train.k.name)}: ${code} ${key}.` })[a.why]();
    }
    const l = S.lever[a.lever], n = a.lever, name = lower(l.name);
    if (a.why === 'danger') return `Quick, stop everything that way: put lever ${n} back.`;
    if (!a.pull) return l.kind === 'gate' ? `No train needs the crossing now. Open the gates to the road: put lever ${n} back.` : l.kind === 'lock' ? `Put lever ${n} back. ${a.why === 'rest' ? 'No train needs the points now.' : 'It locks the points, and they have to move.'}` : l.kind === 'point' ? `Put lever ${n} back, so that the points lie straight.` : S.fell[n] || l.kind === 'far' ? `The train is past. Put lever ${n} back, ${name}, ${l.gate ? 'so that the gates can be opened' : 'ready for the next train'}.` : `Put lever ${n} back, ${name}. ${a.why === 'behind' ? 'A new train may only be sent while your signals say stop.' : 'It is in the way of the levers you need now.'}`;
    return l.kind === 'gate' ? `${a.train ? `${T} is coming. ` : ''}Shut the gates to the road: pull lever ${n}.` : l.kind === 'far' ? `Both signals are clear for ${t}, so pull lever ${n} too, the distant signal. Then the driver need not slow down.` : l.kind === 'lock' ? `Pull lever ${n}. It locks the points, so that they cannot move under the train.` : l.kind === 'point' ? `Pull lever ${n}, ${name}. It sets the way for ${t}.` : `Pull lever ${n}, ${name}. ${l.role === 'home' ? `It lets ${t} into your station.` : `It lets ${t} go on.`}`;
  }
  const cap = s => s[0].toUpperCase() + s.slice(1), lower = s => s[0].toLowerCase() + s.slice(1), an = s => (/^[aeiou]/.test(s) ? 'an ' : 'a ') + s;
  const half = m => { const h = Math.round(m * 2) / 2, w = Math.floor(h); return h === 0 ? 'no time' : h === 0.5 ? 'half a minute' : h > w ? `${w === 1 ? 'one' : w} and a half minutes` : `${w} minute${w === 1 ? '' : 's'}`; };
  /* state(S, tr): the state of a train in a few words, for the list */
  function state(S, tr) {
    const q = S.near[tr.from]; if (tr.at === 'far') return ''; if (tr.at === 'offered') return `${q.name} is asking`; if (tr.at === 'taken') return 'about to leave ' + q.name; if (tr.at === 'gone') return 'gone';
    if (tr.at === 'in') return tr.refuse ? 'will not go: wrong way' : tr.v < 1 ? 'waiting at your home signal' : 'on its way'; if (tr.start) return 'on its way to ' + S.near[tr.to].name; if (tr.v < 1 && tr.called >= 0 && !tr.wait) return 'at the platform'; return tr.v < 1 ? 'waiting for your starter' : tr.called >= 0 ? 'leaving' : 'coming in';
  }
  /* now(S): what is going on, for the moments in which nobody asks anything. The most pressing train is named, so that it never says "all quiet" while something is coming */
  function now(S) {
    const T = S.trains.filter(t => t.at !== 'gone'), name = t => cap(t.name), by = id => S.trains.find(t => t.id === id), stuck = T.find(t => t.at === 'in' && t.v < 1); if (stuck) return stuck.refuse ? `${name(stuck)} will not go. Your signal would send it the wrong way.` : `${name(stuck)} is waiting at your home signal.`;
    const st = T.find(t => t.at === 'here' && t.v < 1 && t.wait && !t.start && !L.blockedBy(S, t) && !(t.meets && !L.ready(S, t))); if (st) return `${name(st)} is waiting for your starter.`;
    const mute = T.find(t => t.start && !t.told); if (mute) return `${name(mute)} has gone out to ${S.near[mute.to].name}. They have not heard of it yet: ${beats('2')}.`;
    const come = T.filter(t => t.at === 'in').sort((a, b) => L.left(S, a) - L.left(S, b))[0]; if (come) return `${name(come)} is coming from ${S.near[come.from].name}. Your home signal ${L.ahead(S, come).list.some(a => a.sig.role === 'home' && a.off) ? 'is clear for it' : 'still says stop'}.`;
    for (const s in S.near) { const q = S.near[s], tr = q.in.train; if (tr && tr.arrived && tr.lamp && q.in.state === 'train') return `${name(tr)} has come in. ${q.name} does not know yet that the section is empty: ${beats('2-1')}.`; }
    const next = T.find(t => t.at === 'taken'); if (next) return `${name(next)} will leave ${S.near[next.from].name} in a moment.`;
    const here = T.find(t => t.at === 'here' && !t.start); if (here) { if (L.blockedBy(S, here)) return `${name(here)} waits until ${by(here.after).name} has gone past.`; if (here.meets && !L.ready(S, here)) return `${name(here)} waits for the people from ${by(here.meets).name}.`; return here.v < 1 ? `${name(here)} is at the platform.` : here.called >= 0 ? `${name(here)} is leaving the platform.` : `${name(here)} is running into your station.`; }
    const n = T.filter(t => t.at === 'far' || t.at === 'offered').length; const out = T.find(t => t.start && t.at === 'here'); return n ? `${out ? `${name(out)} is on its way to ${S.near[out.to].name}.` : 'All quiet.'} ${n === 1 ? 'One more train' : n + ' more trains'} to come.` : T.length === 1 ? `${name(T[0])} is on its way to ${S.near[T[0].to].name}. It is the last one.` : T.length ? 'The last trains are on their way.' : 'The last train is through.';
  }
  const HOW = [
    ['A line of railway is cut into sections, and only one train may be in a section. At each end of it sits somebody like you.', 'When a box next door has a train for you, it asks with its bell. You ring the same code back, and the train may come. For the next section, you ask. When the last vehicle of a train is in, with its red lamp, you tell the box it came from that the section is empty again.'],
    ['The home signal lets a train into your station, the starter lets it out. If the arm lies level, the signal is at danger: stop. If it slants, the signal is clear: go. The distant signal stands far out and tells the driver early whether both are clear.', 'Red levers move home signals and starters, yellow ones distant signals, black ones points, a blue one the lock on the points, the brown one the gates.', 'The levers hold each other: a signal cannot be cleared while the gates are open, and the gates cannot be opened while the signal is clear. If a lever is held, the game tells you which other lever holds it, and why.'],
    ['Ring by tapping the brass key in the right rhythm, or touch Codes and choose. Keys: A, G and L ring the bells from left to right; 1 to 9, then 0, -, = and Backspace move the levers; H is for What now, F for Faster.'],
    ['What is real: the bell codes are from the British rules of 1960, and the locking is worked out as it was for real levers. What is not: a short “attention” beat before most codes is left out, trains and sections are much shorter, the clock runs six times as fast, and every signal falls back by itself behind a train, which only some did. The places are invented.'],
  ];
  const api = { NEW, HOW, advice, beats, half, state, now, where, cap, lower, an }; if (node) module.exports = api; else globalThis.Words = api;
})();
