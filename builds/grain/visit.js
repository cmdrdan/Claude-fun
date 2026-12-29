/* Visits. The guide (guide.html) has a button for each place in it, and that opens index.html?go=<key>: the game begins there, at the right hour of the right day, with the right things behind one.
   Nothing of a visit is kept, and a game that is kept is neither read nor touched: F.lab stops the saving, F.visit is the key. */
(function (root) {
'use strict';
const { Game: G, Ui: U, Land: L } = root, F = G.flags, you = G.you, me = G.me;
const at = (day, h) => day * 24 + h - 9, DRY = { cloud: .34, rain: 0, wet: 0, wind: .22, mist: 0, snow: 0, flakes: 0 };
/* hands and body: [Hands, Frame, Nerve, Attunement], -1 is the fine end */
const body = (axes, skills) => { ['Hands', 'Frame', 'Nerve', 'Attunement'].forEach((k, i) => { if (axes[i] !== undefined) you.axes[k] = axes[i]; }); for (const k in skills) you.skills[k] = you.peak[k] = skills[k]; };
const over = (end, days, h) => { /* an ending, on the second day after noon, so that the evening after it is the dance */ F.ending = end; F.endAt = at(1, 14); F.printed = 1; F.stood = 1; F.inside = 1; you.t = at(1 + days, h); };
/* name: on the cover. at: x, z, and what one looks at (x, y, z). day (0 is the first), h: the hour. y, zone: when it is not the ground. set: before the game begins, then: after it */
const FINE = [-.9, -.6, -.5, 0], STRONG = [.9, .8, .4, 0], BOTH = { Lockwork: 34, Swordwork: 34, Smithing: 34, Travel: 34 }, CH = () => root.Town.CH;
const LIST = {
  green: { name: 'The green, on an ordinary morning', at: [10, 58], look: [-10, 3, 38], h: 10.4 },
  yard: { name: 'The locksmith\'s yard, and four ways in', at: [1.6, 9.6], look: [-1, 2.2, -4], h: 9.6 },
  fine: { name: 'The yard, with a picklock\'s hands', at: [9.4, 5], look: [12.2, .9, 1.6], h: 9.6, set: () => body(FINE, BOTH) },
  strong: { name: 'The yard, with a smith\'s hands', at: [9.4, 5], look: [12.2, .9, 1.6], h: 9.6, set: () => body(STRONG, BOTH) },
  church: { name: 'Inside the church', at: () => [CH().x - 3.4, CH().z], look: () => [CH().x + 8, 4.7, CH().z], y: () => CH().y + .06, h: 9.4 },
  mill: { name: 'The mill, while there is corn', at: [-39.2, 56.4], look: [-43, 1.6, 59.5], y: .1, h: 10.5, set() { F.millTaught = 1; } },
  bones: { name: 'Somebody very large', at: [-117.5, 53.5], look: [-108, 2.6, 34], h: 10.6 },
  stones: { name: 'The stones on the hill', at: [-52, 166], look: [-66, 24, 150], h: 16.6 },
  boat: { name: 'The ferry stage, with the boat afloat', at: () => { const b = root.Boat.stage('bridge'); return [b.fx, b.fz]; }, look: () => { const b = root.Boat.stage('bridge'); return [b.bx, b.y, b.bz]; }, day: 2, h: 9.5, set() { F.boat = 2; F.boatSeen = 1; F.fareAt = 1e9; root.Boat.lay(); }, then: () => root.Boat.lay() },
  hall: { name: 'The hall in the castle', at: [134, -112.4], look: [134.4, 28.8, -120], y: 27.4, h: 11 },
  roof: { name: 'The roof of the castle', at: [136.6, -114.4], look: [128, 42, -60], y: 44.2, h: 10.5 },
  cave: { name: 'Under the quarry', at: [76.6, -92.5], look: [76.6, -6.4, -98.4], zone: 2, y: (x, z) => root.Cave.O.y + root.Cave.floor(x - root.Cave.O.x, z - root.Cave.O.z), h: 11 },
  inn: { name: 'The Other Half, in the evening', at: [12.6, 34.6], look: [18, 1.3, 34], y: .4, h: 20.2 },
  beacon: { name: 'The hill in the east, before dark', at: [164.5, 25.5], look: [159, 37.4, 20], h: 19.4 },
  ball: { name: 'The Big House, at a quarter to midnight', at: [-45, -64.5], look: [-45, 8.5, -80], h: 23.7, sky: { cloud: .12 } },
  snow: { name: 'The green, on the morning after the snow', at: [10, 58], look: [-10, 3, 38], day: 5, h: 7.6, sky: null, set() { F.snowT = 4 * 24 + 23.3; F.snows = 1; } },
  dance: { name: 'The evening after an ending', at: [8.6, 53], look: [.4, 1.3, 45.5], set: () => over('back', 0, 20.1), h: 20.1, sky: { cloud: .15 } },
  spring: { name: 'The orchard, in the next spring', say: 'Half a year has gone by. The grass has come back over everything, but for the ways that somebody walked. There is somebody at the gate of the yard, too, with a bag.', at: [39, 47], look: [53, 3, 46], h: 9.2, sky: { cloud: .3 }, set() { over('back', 150, 9.2); F.spring = 1; F.snowT = at(6, 0); F.snowEnd = 1; F.snows = 1; F.lanes = [[[44.2, 47.2], [43.6, 45.3], [43.5, 43.3], [42.3, 41.7], [41, 40.2], [40.1, 38.4], [38.9, 37], [37.4, 35.7], [36.1, 34.2], [34.7, 32.7], [33.3, 31.3], [31.9, 29.9], [30.4, 28.5], [29, 27.1], [27.4, 25.7], [25.8, 24.6], [23.1, 23.1]], [[61.7, 41.3], [60.5, 39.7], [59.5, 38], [58.6, 36.3], [57.1, 35], [56.6, 33], [56, 30.2], [55.2, 27.3], [54.5, 24.4], [54.2, 21.5], [54.2, 18.5], [54.2, 15.5], [53.9, 12.6], [53, 10.8], [52.4, 8], [51.7, 5], [50.8, 2.1], [49.9, -0.7], [49, -3.5], [48.1, -7.4], [47, -11.3], [45.8, -15], [44.6, -18.8], [43.5, -23.7], [42.3, -26.4], [40.2, -29.8]]]; } },
  ringing: { name: 'The evening after that one', at: () => [CH().x - 5.6, CH().z], look: () => [CH().x - 9.4, CH().y + 1.6, CH().z], y: () => CH().y + .06, set() { over('back', 1, 18.4); F.dances = 1; F.snowT = at(1, 0) + 9 - 60; F.snowEnd = 1; }, h: 18.4 },
};
const key = (() => { const k = new URLSearchParams(location.search).get('go'); return k && Object.prototype.hasOwnProperty.call(LIST, k) ? k : ''; })(), here = key ? LIST[key] : null;
function set() { F.lab = true; F.visit = key; F.skipped = 1; F.trained = 1; you.t = at(here.day || 0, here.h); if (here.set) here.set(); stand(); G.coverHour = here.h; G.coverAt = { x: me.x, y: me.y + me.eye, z: me.z, yaw: me.yaw, pitch: me.pitch }; if (here.sky !== null && root.Weather) root.Weather.force = { ...DRY, ...here.sky }; }
function stand() { const v = q => (typeof q === 'function' ? q() : q), [x, z] = v(here.at), y = here.y === undefined ? L.h(x, z) : typeof here.y === 'function' ? here.y(x, z) : here.y; G.put(x, y, z, 0, here.zone || 0); if (here.look) { const [a, b, c] = v(here.look); me.yaw = Math.atan2(x - a, z - c); me.pitch = Math.atan2(b - y - me.eye, Math.hypot(a - x, c - z)); } }
if (here) G.begun(() => { stand(); if (here.then) here.then(); if (here.say) setTimeout(() => U.say(here.say), 1200); });
/* the way to the guide on the first page. In an artifact there is no guide: the search part of the address does not reach it */
const door = a => { if (!a) return; a.hidden = /claude/.test(location.hostname); if (here) { a.textContent = 'Back to the guide'; a.href = 'guide.html#' + key; } };
root.Visit = { LIST, key, here, set, door, back: () => { location.href = 'guide.html#' + key; } };
})(typeof globalThis !== 'undefined' ? globalThis : this);
