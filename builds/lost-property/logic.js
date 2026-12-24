/* Lost property: the rules. No drawing and no page code here, so it can be tested. */
(function (root) {
'use strict';
const S = root.LostStory || (typeof require === 'function' ? require('./story.js') : null);
const item = id => S.ITEMS.find(i => i.id === id);
const visitor = id => S.VISITORS.find(v => v.id === id);
const facts = i => { const f = {}; for (const k in i.facts) f[k] = i.facts[k][0]; f.kind = i.facts.kind[0]; return f; };
const NIGHT_COUNT = S.NIGHTS.length;
const PATIENCE = 3; /* after this many wrong things a visitor leaves a name in the book */

function fresh() {
  return { v: 1, night: 1, turn: 0, phase: 'intro', where: {}, who: {}, book: [], asked: {}, wrongs: 0,
    seen: {}, gifts: [], mail: [], told: false, looked: false, watchBack: false, ending: null, said: null };
}
const clone = s => JSON.parse(JSON.stringify(s));
const queue = night => S.VISITORS.filter(v => v.night === night);
const now = s => s.phase === 'visit' || s.phase === 'served' ? queue(s.night)[s.turn] || null : null;
const shelf = s => S.ITEMS.filter(i => i.arrives <= s.night && !s.where[i.id]);
const onShelf = (s, id) => shelf(s).some(i => i.id === id);
const arrivals = s => S.ITEMS.filter(i => i.arrives === s.night && s.night > 1);

/* What the visitor should truly be told: an item id, or null for "it isn't here". */
function truth(s, v) {
  if (v.want && onShelf(s, v.want)) return v.want;
  return null;
}
function openNight(s0) { const s = clone(s0); s.phase = 'visit'; s.turn = 0; s.wrongs = 0; s.asked = {}; s.said = null; return s; }

function ask(s0, n) { const s = clone(s0); if (!s.asked[n]) s.asked[n] = Object.keys(s.asked).length + 1; if (n === 'tell') s.told = true; return s; }

function canAsk(s, v) {
  const list = v.asks.map((a, n) => ({ n: String(n), q: a.q, a: a.a, drawing: a.drawing }));
  if (v.tell && s.asked['2']) list.push({ n: 'tell', q: v.tell.q, a: v.tell.a });
  return list;
}

function serve(s, text, how) { s.phase = 'served'; s.said = { text, how }; return s; }

function give(s0, id) {
  const s = clone(s0), v = now(s);
  if (!v || s.phase !== 'visit' || !onShelf(s, id)) return s0;
  if (id === v.want) {
    s.where[id] = 'home'; s.who[id] = v.id;
    if (v.gift && !s.gifts.includes(v.gift)) s.gifts.push(v.gift);
    return serve(s, v.rightUnseen && !s.seen[id] ? v.rightUnseen : v.right, 'right');
  }
  if (v.aside && v.aside.item === id) { s.where[id] = 'home'; s.who[id] = v.aside.who; s.book = s.book.filter(b => b !== v.aside.who); s.said = { text: v.aside.text, how: 'aside', item: id }; return s; }
  if (v.takes && v.takes.includes(id)) { s.where[id] = 'taken'; s.who[id] = v.id; return serve(s, v.taken, 'taken'); }
  s.wrongs++;
  const line = (v.wrong && v.wrong[id]) || v.no;
  if (s.wrongs >= PATIENCE) {
    const t = nothing(s);
    t.said.before = line;
    return t;
  }
  s.said = { text: line, how: 'wrong', item: id };
  return s;
}

/* "It isn't here." */
function nothing(s0) {
  const s = clone(s0), v = now(s);
  if (!v || s.phase !== 'visit') return s0;
  const wanted = v.want || v.later;
  const inBook = wanted && !v.kindNo && !v.ifPresent && v.id !== 'trumpet';
  if (inBook && !s.book.includes(v.id)) s.book.push(v.id);
  const gone = v.noneGone && s.where[v.want] === 'taken';
  return serve(s, gone ? v.noneGone : v.none, 'none');
}

function next(s0) {
  const s = clone(s0);
  if (s.phase !== 'served') return s0;
  s.said = null; s.wrongs = 0; s.asked = {};
  if (s.turn + 1 < queue(s.night).length) { s.turn++; s.phase = 'visit'; }
  else s.phase = s.night < NIGHT_COUNT ? 'closing' : 'finale';
  return s;
}

/* Send a thing by post to somebody whose name is in the book. */
function send(s0, id, vid) {
  const s = clone(s0), v = visitor(vid);
  if (!onShelf(s, id) || !s.book.includes(vid) || item(id).mine) return s0;
  const right = id === (v.want || v.later);
  if (right) { s.where[id] = 'home'; s.who[id] = vid; s.book = s.book.filter(b => b !== vid); }
  else s.where[id] = 'post';
  s.mail.push({ item: id, to: vid, right, night: s.night });
  return s;
}

function nextNight(s0) {
  const s = clone(s0);
  if (s.phase !== 'closing') return s0;
  s.night++; s.phase = 'intro'; s.turn = 0; s.said = null;
  for (const id in s.where) if (s.where[id] === 'post') delete s.where[id];
  for (const v of [...s.mail.filter(m => m.right && m.night === s.night - 1).map(m => visitor(m.to)), ...thankful(s)]) if (v.postGift && !s.gifts.includes(v.postGift)) s.gifts.push(v.postGift);
  if (s.night === NIGHT_COUNT && s.where.watch === 'taken') { delete s.where.watch; delete s.who.watch; s.watchBack = true; }
  return s;
}
/* What stands on the windowsill. Mr Pike's pie is there on the last night whatever kind of week it was. */
const sill = s => s.night === NIGHT_COUNT ? s.gifts.concat('pie') : s.gifts;
/* Sending things on is explained on the third night. Before that it is offered only where it would do some good. */
const waitingFor = s => s.book.filter(b => { const v = visitor(b); return onShelf(s, v.want || v.later); });
const canSend = s => s.book.length > 0 && (s.night > 2 || waitingFor(s).length > 0);
/* People who were handed the right thing last night and have written since. */
const thankful = s => queue(s.night - 1).filter(v => v.card && s.where[v.want] === 'home' && s.who[v.want] === v.id && !s.mail.some(m => m.item === v.want && m.right));
/* Letters that arrived since last night. */
const called = v => (v.real || v.name).replace(/^A /, 'a ');
const listed = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0];
function letters(s) {
  const came = s.mail.filter(m => m.night === s.night - 1), out = came.filter(m => m.right).map(m => ({ to: [m.to], right: true, text: visitor(m.to).reply }));
  for (const v of thankful(s)) out.push({ to: [v.id], right: true, text: v.card === true ? v.reply : v.card });
  const back = came.filter(m => !m.right), who = [...new Set(back.map(m => m.to))].map(visitor), own = who.filter(v => v.notMine), rest = who.filter(v => !v.notMine);
  if (back.length) out.push({ to: who.map(v => v.id), right: false, text: (back.length > 1 ? 'The parcels for ' : 'The parcel for ') + listed(who.map(called)) + (back.length > 1 ? ' have come back.' : ' has come back.') +
    (rest.length > 1 ? ` “Not mine,” say the notes. ${called(rest[0]).replace(/^a /, 'A ')} has added: “Beautifully wrapped, though.”` : rest.length ? (own.length ? ` The note from ${called(rest[0])} says: ` : ' A note says: ') + '“Not mine. Beautifully wrapped, though.”' : '') + own.map(v => ' ' + v.notMine).join('') });
  return out;
}
function finish(s0, how) { const s = clone(s0); if (s.phase !== 'finale') return s0; s.ending = how; s.phase = 'end'; s.where.tin = how === 'go' ? 'home' : 'held'; return s; }

function tally(s) {
  const all = S.ITEMS.filter(i => !i.mine && i.arrives <= s.night);
  const home = all.filter(i => s.where[i.id] === 'home');
  const left = all.filter(i => s.where[i.id] !== 'home');
  return { all, home, left };
}
const api = { fresh, item, visitor, facts, queue, now, shelf, onShelf, arrivals, truth, openNight, ask, canAsk, give, nothing, next, send, nextNight, letters, finish, tally, sill, waitingFor, canSend, NIGHT_COUNT, PATIENCE };
root.LostLogic = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
