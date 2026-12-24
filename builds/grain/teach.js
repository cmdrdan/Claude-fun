/* What a newcomer is told, one thing at a time, each only until it has been done once; and what you notice about your own body when practice has changed it. */
(function (root) {
'use strict';
const { Game: G, Ui: U, Hands: H, Folk } = root, F = G.flags, me = G.me, you = G.you, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)); const taught = () => (F.taught = F.taught || {});

/* ---------- how to play ---------- */
let yaw = null, x0 = 0, z0 = 0, walked = 0, turned = 0, saw = 0, shown = '', shownFor = 0, rest = 0, acts = 0, skips = 0, menuFor = 0, was = null;
const keysOr = (a, b) => (U.touch() ? b : a), LESSONS = [
  /* id, when it may be shown, when it is learnt, what it says; a lesson with `gives` seconds goes away for a while if nobody takes it */
  { id: 'walk', when: () => !G.mode, done: () => walked > 1.5 && turned > .7, say: () => (walked > 1.5 ? keysOr(document.pointerLockElement ? 'Move the mouse to look round.' : 'Drag with the mouse to look round, or use J and L.', 'Drag on the right to look round.') : turned > .7 ? keysOr('W A S D to walk.', 'Left thumb walks.') : keysOr(document.pointerLockElement ? 'W A S D to walk, mouse to look round.' : 'W A S D to walk. Drag with the mouse to look round.', 'Left thumb walks. Drag on the right to look round.')) },
  { id: 'use', when: () => !G.mode && G.near && !Folk.talking, done: () => G.acts > acts, say: () => keysOr('E to talk, or to use what you look at.', 'Tap to talk, or to use what you look at.') },
  { id: 'next', when: () => Folk.talking && U.talking(), done: () => U.skips > skips, gives: 6, say: () => keysOr('Space for the next line.', 'Tap for the next line.') },
  { id: 'sight', when: () => !G.mode && Folk.said('tam1') && !Folk.talking && !U.talking() && me.zone === 0 && !G.near, done: () => saw > .8, gives: 25, say: () => keysOr('Hold F to see the grain: gold on whatever has been used a great deal.', 'Press See the grain: gold on whatever has been used a great deal.') },
  { id: 'menu', when: () => !G.mode && menuFor > 0 && !U.talking(), done: () => false, gives: 9, once: true, say: () => keysOr('M for the menu. How things stand is in there.', 'How things stand is in the Menu.') },
];
function teach(dt) {
  const t = taught(); if (yaw === null) { yaw = me.yaw; x0 = me.x; z0 = me.z; acts = G.acts; skips = U.skips; if ((F.mins || 0) > 2 || F.lab) for (const l of LESSONS) t[l.id] = t[l.id] || 1; }
  if (!G.mode) { const d = Math.hypot(me.x - x0, me.z - z0); if (d < 1) walked += d; if (!G.turning) turned += Math.min(.3, Math.abs(Folk.wrap(me.yaw - yaw))); } yaw = me.yaw; x0 = me.x; z0 = me.z; if (G.sight > .6 && !G.glow) saw += dt;
  if (was && !G.mode && /post|lock|climb|smith|fight/.test(was)) menuFor = 1; was = G.mode ? G.mode.name : null; if (rest > 0) rest -= dt;
  let l = null; for (const q of LESSONS) { if (t[q.id]) continue; if (q.done()) { t[q.id] = 1; continue; } if (!l && q.when() && !(q.gives && rest > 0)) l = q; }
  const asking = !U.$('#asks').hidden, id = l && !asking ? l.id : ''; if (id !== shown) { shown = id; shownFor = 0; } U.nudge(id ? l.say() : ''); if (id && !U.helping()) { shownFor += dt; if (l.gives && shownFor > l.gives) { if (l.once || t[id + 'n'] >= 2) t[id] = 1; else { t[id + 'n'] = (t[id + 'n'] || 0) + 1; rest = 50; } } }
}

/* ---------- coming back to a practice with a body that has been elsewhere ----------
   Said when the axis that this practice leans on has moved by a noticeable step since you last did it: [towards -1, towards +1] */
const BACK = {
  Swordwork: { Hands: ['The hilt is thicker than you left it. No. It is the hand that is smaller.', 'The hilt fits. It has been waiting for these hands.'] },
  Lockwork: { Hands: ['Your fingers are there before you are.', 'The pick has grown thin while you were away. It was like that all along.'] },
  Travel: { Frame: ['There is less of you to pull up than there was.', 'There is more of you to pull up than there was. The wall says nothing.'] },
  Smithing: { Hands: ['The hammer weighed less than this. You are nearly sure.', 'The hammer comes up almost by itself.'] },
}, OF = { post: 'Swordwork', fight: 'Swordwork', lock: 'Lockwork', climb: 'Travel', smith: 'Smithing' }, STEP = .15; let nowIn = null, inFor = 0;
G.used((ev, r) => { const k = r.e && r.e.Skill; if (!k || !BACK[k]) return; F.bodyAt = F.bodyAt || {}; const o = (F.bodyAt[k] = {}); for (const a in BACK[k]) o[a] = +you.axes[a].toFixed(3); });
function comeBack(dt) {
  const n = G.mode ? G.mode.name : null; if (n !== nowIn) { nowIn = n; inFor = 0; } else inFor += dt; if (!n || inFor < 0 || inFor < .7 || U.talking()) return; inFor = -1e9; const k = OF[n], old = k && F.bodyAt && F.bodyAt[k]; if (!old) return;
  for (const a in BACK[k]) { const d = you.axes[a] - old[a]; if (Math.abs(d) >= STEP) { old[a] = +you.axes[a].toFixed(3); U.say(BACK[k][a][d > 0 ? 1 : 0]); return; } }
}

/* ---------- looking at your own hands ----------
   When they have changed by a good step since you last looked, you hold them up for a moment, wherever you are standing */
const LOOK = .22; let up = 0, calm = 0; function handWords(now, old) { if (Math.abs(now) < .12) return 'You look at your hands. They are very nearly the pair you came with.'; const more = Math.abs(now) > Math.abs(old), first = !F.handsSeen; if (now > old) return now < 0 ? 'You look at your hands. Some of the weight has come back.' : first ? 'You look at your hands. They are thicker than the pair you came in with.' : more ? 'You look at your hands. Thicker again. Nobody asked you.' : 'You look at your hands. They are thicker than they were.'; return now > 0 ? 'You look at your hands. They are not so heavy as they were.' : first ? 'You look at your hands. They are finer than the pair you came in with.' : 'You look at your hands. Finer again. You could thread a needle with them.'; }
function handsUp(dt) {
  if (up > 0) { up -= dt; if (H.st.held !== 'both') { up = 0; return; } if (up <= 0) H.hold('none'); return; }
  const busy = G.mode || U.open() || U.talking() || Folk.talking || me.load || G.glow || G.sight > .1 || me.zone || H.st.held !== 'none' || !U.$('#asks').hidden || me.y > 1.2; calm = busy ? 0 : calm + dt; if (calm < 1.1) return; const now = you.axes.Hands, old = F.handsAt || 0; if (Math.abs(now - old) < LOOK) return;
  const line = handWords(now, old); F.handsAt = +now.toFixed(3); F.handsSeen = 1; up = 3.4; calm = 0; H.hold('both'); if (G.cam.aspect < .8) { /* a narrow window: further off, so that they stand side by side */ H.R.to([.27, -.17, -.82], [1.25, -.1, -.1], 'open', 9); H.L.to([.27, -.175, -.82], [1.22, -.08, -.16], 'open', 9); } U.say(line, '', 4);
}
G.every(dt => { teach(dt); comeBack(dt); handsUp(dt); }); G.begun(() => { yaw = null; if (F.handsAt === undefined) F.handsAt = 0; });
root.Teach = { LESSONS, BACK, handWords, get showing() { return shown; } };
})(typeof globalThis !== 'undefined' ? globalThis : this);
