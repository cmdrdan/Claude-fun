/* Bell tower: the arithmetic of orders. An order is a list of bell numbers, first to strike first.
   A step takes one order to the next. In a step, a bell stays where it is or swaps with a neighbour.
   A step is written as the places that stay, the way ringers write it: "14" means places 1 and 4 stay, "x" means nobody does. */
(function (root) {
'use strict';
const rounds = n => Array.from({ length: n }, (_, i) => i + 1);
const key = o => o.join('');
const isRounds = o => o.every((b, i) => b === i + 1);
const factorial = n => n < 2 ? 1 : n * factorial(n - 1);

/* "x" or "14" -> list of left places that swap with the next one, counted from 0. Null if it cannot be done. */
function swaps(step, n) {
  const stay = new Set(step === 'x' || step === '-' ? [] : [...step].map(Number)), out = [];
  for (const p of stay) if (!(p >= 1 && p <= n)) return null;
  for (let i = 0; i < n;) { if (stay.has(i + 1)) { i++; continue; } if (i + 1 >= n || stay.has(i + 2)) return null; out.push(i); i += 2; }
  return out;
}
/* the other way: which places stay, given the swaps */
function name(sw, n) { const stay = []; for (let i = 0; i < n; i++) { if (sw.includes(i)) i++; else stay.push(i + 1); } return stay.length ? stay.join('') : 'x'; }
function apply(order, sw) { const o = order.slice(); for (const i of sw) { const t = o[i]; o[i] = o[i + 1]; o[i + 1] = t; } return o; }

/* "&x16x16x16,12" -> list of steps. "&" means: there and back again, turning on the last step. A comma adds the end piece. */
function read(text) {
  const split = s => s.replace(/[-x]/g, '.x.').split('.').filter(Boolean);
  return text.split(',').flatMap(part => { const there = part[0] === '&', s = split(there ? part.slice(1) : part); return there ? s.concat(s.slice(0, -1).reverse()) : s; });
}
/* All the orders from "start", using the steps once round. The first order is not included; the last one is. */
function once(start, steps) { let o = start; const out = []; for (const s of steps) { o = apply(o, typeof s === 'string' ? swaps(s, start.length) : s); out.push(o); } return out; }

/* Repeat a block of steps until the bells come home (or until "limit" orders).
   Gives every order from the first rounds up to, but not including, the last rounds. */
function course(n, steps, limit = 50000) {
  const sw = steps.map(s => typeof s === 'string' ? swaps(s, n) : s), orders = [rounds(n)]; let o = orders[0], blocks = 0;
  for (;;) { for (let i = 0; i < sw.length; i++) { o = apply(o, sw[i]); if (i === sw.length - 1 && isRounds(o)) return { orders, blocks: blocks + 1, home: true }; if (orders.length >= limit) return { orders, blocks, home: false }; orders.push(o); } blocks++; }
}
/* First order that has been rung before, or null. */
function repeat(orders) { const seen = new Map(); for (let i = 0; i < orders.length; i++) { const k = key(orders[i]); if (seen.has(k)) return { at: i, first: seen.get(k) }; seen.set(k, i); } return null; }
/* the longest run of one bell staying in one place, counted in orders, going round and round */
function longestStay(orders) { let best = 1; const n = orders[0].length, L = orders.length; for (let p = 0; p < n; p++) { let run = 1; for (let i = 1; i < L * 2; i++) { if (orders[i % L][p] === orders[(i - 1) % L][p]) { run++; if (run > best) best = Math.min(run, L); } else run = 1; } } return best; }

/* ---- the calls: at the end of a block the conductor may change the last step ---- */
function called(n, method, calls) {
  let o = rounds(n); const orders = [o], heads = [o];
  calls.forEach((c, i) => { const steps = method.steps.slice(); if (c !== 'p') steps[steps.length - 1] = c === 'b' ? method.bob : method.single; const got = once(o, steps); o = got[got.length - 1]; orders.push(...got); heads.push(o); });
  return { orders: orders.slice(0, -1), last: o, heads, home: isRounds(o) };
}
/* Look for calls that come home after exactly "target" orders with no repeat. "begun" = calls already made, to be kept.
   Gives the calls, or false if there is no way, or null if it gave up looking. */
function findCalls(n, method, target, kinds = ['p', 'b'], tries = 4e6, begun = []) {
  const L = method.steps.length, blocks = target / L, memo = new Map(), id = o => key(o);
  const lead = o => { const k = id(o); if (!memo.has(k)) memo.set(k, [o, ...once(o, method.steps.slice(0, -1))].map(key)); return memo.get(k); };
  const used = new Set(), calls = []; let left = tries, hit = null;
  const go = o => {
    if (left-- < 0) return true; if (calls.length === blocks) { if (isRounds(o)) { hit = calls.slice(); return true; } return false; }
    const mine = lead(o); for (const k of mine) if (used.has(k)) return false; mine.forEach(k => used.add(k));
    const last = mine[mine.length - 1].split('').map(Number);
    for (const c of begun[calls.length] ? [begun[calls.length]] : kinds) { calls.push(c); const end = c === 'p' ? method.steps[L - 1] : c === 'b' ? method.bob : method.single; if (go(apply(last, swaps(end, n)))) return true; calls.pop(); }
    mine.forEach(k => used.delete(k)); return false;
  };
  go(rounds(n)); return hit || (left < 0 ? null : false);
}

/* ---- the map: every order is a point, every allowed step a road ---- */
function allSwaps(n) { const out = []; const go = (i, sw) => { if (i >= n - 1) { if (sw.length) out.push(sw); return; } go(i + 1, sw); go(i + 2, [...sw, i]); }; go(0, []); return out; }
/* From here, can every order still be visited once and home reached? Used for hints and to say honestly when you are stuck. */
function* searchFinish(n, path, opts = {}) {
  const total = opts.total || factorial(n), sw = opts.steps || allSwaps(n), seen = new Set(path.map(key)), out = path.slice(); let left = opts.tries || 400000;
  const stayOk = p => { if (!opts.maxStay) return true; const L = p.length, m = opts.maxStay; if (L <= m) return true; const a = p.slice(L - m - 1); for (let i = 0; i < n; i++) if (a.every(o => o[i] === a[0][i])) return false; return true; };
  const free = o => sw.reduce((c, s) => c + (seen.has(key(apply(o, s))) ? 0 : 1), 0);
  function* go() {
    if (left % 128 === 0) yield;
    if (left-- < 0) return null; const o = out[out.length - 1];
    if (out.length === total) { if (!sw.some(s => isRounds(apply(o, s)))) return false; return !opts.maxStay || longestStay(out) <= opts.maxStay; }
    const next = sw.map(s => apply(o, s)).filter(x => !seen.has(key(x))).map(x => [free(x), x]).sort((a, b) => a[0] - b[0]);
    for (const [, x] of next) { out.push(x); seen.add(key(x)); if (stayOk(out)) { const r = yield* go(); if (r !== false) return r; } seen.delete(key(x)); out.pop(); }
    return false;
  };
  if (!stayOk(out)) return { can: false }; const r = yield* go(); return { can: r, path: r ? out : null };
}
function finish(n, path, opts) {
  const search = searchFinish(n, path, opts);
  let result;
  do result = search.next(); while (!result.done);
  return result.value;
}

/* ---- when each bell strikes ----
   Bells ring evenly, with a gap of one bell's length after every second order: that is how ringers do it, and it makes the rhythm. */
const when = (row, place, n) => row * n + place + Math.floor(row / 2);
const api = { rounds, key, isRounds, factorial, swaps, name, apply, read, once, course, repeat, longestStay, called, findCalls, allSwaps, finish, searchFinish, when };
root.Orders = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
