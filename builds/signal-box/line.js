/* Line: everything that happens on the railway. Trains and their drivers, the boxes next door with their bells, the gates and the road, and what the levers may do right now.
   Nothing here draws or sounds; it only reports what happened. Times are in seconds. The clock on the wall runs six times as fast. */
(() => {
  'use strict';
  const node = typeof module !== 'undefined', F = node ? require('./frame.js') : globalThis.Frame, B = node ? require('./bells.js') : globalThis.Bells, X = node ? require('./boxes.js') : globalThis.Boxes;
  const SECTION = 2000, SIGHT = 330, BRAKE = 20, HARD = 62, SLOW = 62, CLOCK = 6;
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const hour = (S, t) => { const m = Math.floor(S.shift.start + t * CLOCK / 60); return `${Math.floor(m / 60) % 24}.${String(m % 60).padStart(2, '0')}`; };
  function make(shift, seed = 1) {
    const box = shift.box, S = { box, shift, t: 0, f: F.make(box), fell: [], lever: [], near: {}, trains: [], gate: { pos: 0 }, road: [], events: [], notes: [], book: [], over: false, danger: null, seed: (seed * 7919) >>> 0, cars: 0 };
    for (const l of box.levers) { S.lever[l.n] = l; S.fell[l.n] = false; }
    for (const s in box.near) S.near[s] = { side: s, name: box.near[s], in: { state: 'blocked', train: null }, out: { state: 'blocked', train: null, used: false, told: true }, queue: [], now: null, reply: [] };
    for (const q of shift.trains) {
      const k = X.KIND[q.kind], cars = k.cars(box), dir = q.from === 'W' ? 1 : -1, tr = { ...q, k, cars, dir, v: 0, at: 'far', path: [[0, first(q)]], clear: false, called: -1, lost2: 0, missing: 0, lamp: !q.lost, home: false, start: false, offered: false };
      if (q.lost) { tr.missing = q.lost; } tr.len = length(cars.slice(0, cars.length - tr.missing)); tr.x = homeX(box, q.from) - dir * SECTION; tr.path[0][0] = tr.x - dir * 4000; tr.free = free(box, q); tr.due = q.t + free(box, q, true); S.trains.push(tr);
    }
    S.trains.forEach(tr => { tr.name = `the ${hour(S, tr.due)}`; });
    if (shift.opening) { // the very first picture: an express from the early shift thunders through, and its signals still stand
      const k = X.KIND.express, cars = k.cars(box); S.trains.unshift({ id: 'z', kind: 'express', from: 'W', to: 'E', t: 1e4, k, cars, dir: 1, v: k.v, at: 'here', path: [[-4000, 'east']], clear: true, called: -1, missing: 0, lamp: true, home: true, start: false, offered: true, told: true, len: length(cars), x: 600, free: 0, due: 0, name: 'the express', extra: true }); S.near.E.out = { state: 'clear', train: S.trains[0], used: false, told: true };
      S.f.out[4] = S.f.out[2] = S.f.out[3] = true; S.fell[2] = true; S.gate.pos = 1; S.gate.stop = true; for (const [kind, dir, u, hue] of [['cart', 1, 0.325, 0.2], ['cycle', 1, 0.25, 0.3], ['motor', -1, 0.511, 0.1], ['sheep', -1, 0.585, 0.5]]) S.road.push({ id: ++S.cars, kind, dir, u, v: 0, wait: 0, hue }); S.next = 14;
    }
    return S;
  }
  const length = cars => cars.reduce((a, c) => a + X.CAR[c] + X.GAP, -X.GAP), first = q => q.from === 'W' ? 'east' : q.from === 'E' ? 'west' : 'branch';
  const homeX = (box, from) => { const dir = from === 'W' ? 1 : -1, on = first({ from }); return box.levers.find(l => l.role === 'home' && l.dir === dir && l.on === on).x; };
  const random = S => { S.seed = (S.seed + 0x6D2B79F5) >>> 0; let t = S.seed; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const emit = (S, type, data) => S.events.push({ type, ...data });
  const say = (S, text, tone) => emit(S, 'say', { text, tone });
  const note = (S, text) => { S.notes.push({ t: S.t, text }); };
  const enter = (S, text, train, side) => S.book.push({ t: S.t, text, train: train && train.id, side });

  /* free(box, q): how long this train needs from being offered until it is out at the last signal, if nothing ever holds it up. half: only as far as its stop, or the middle of the station */
  const FREE = new Map();
  function free(box, q, half) {
    const key = box.id + q.kind + q.from + q.to + q.calls + !!half; if (FREE.has(key)) return FREE.get(key);
    const k = X.KIND[q.kind], dir = q.from === 'W' ? 1 : -1, hx = homeX(box, q.from), side = q.to === 'N', out = box.levers.find(l => l.role === 'start' && l.dir === dir && l.out === q.to && (q.from !== 'N' || l.on === 'branch') && (q.from !== 'E' || l.on === 'west')), stop = box.stops.find(s => s.dir === dir), mid = q.calls ? stop.x : (hx + out.x) / 2;
    let t = 10, x = hx - dir * SECTION, v = k.v, wait = q.calls ? 7 : 0, dt = 1 / 30; const j = box.junctions.find(j => j.dir === dir && (q.from === 'N' ? j.on === 'branch' : side && j.lever));
    while ((out.x - x) * dir > 0 && t < 400) {
      let top = k.v; const d = (stop.x - x) * dir; if (j) { const a = (j.at - x) * dir; if (a > 0) top = Math.min(top, Math.sqrt(SLOW * SLOW + 2 * BRAKE * a)); else if (a > -500) top = SLOW; } if (wait > 0) { if (half && d < 1.5) break; if (d < 1.5) { v = 0; wait -= dt; } else top = Math.min(top, Math.sqrt(2 * 26 * d) + 2); } else if (half && (mid - x) * dir < 0) break;
      if (!(wait > 0 && d < 1.5)) { v = Math.min(top, v + k.up * dt); x += dir * v * dt; } t += dt;
    }
    FREE.set(key, t); return t;
  }

  /* ---------- where things stand ---------- */
  const tail = tr => tr.x - tr.dir * tr.len, trackAt = (tr, x) => { let r = tr.path[0][1]; for (const [a, id] of tr.path) if ((x - a) * tr.dir >= 0) r = id; return r; };
  const about = tr => tr.at === 'in' || tr.at === 'here' || tr.at === 'out';
  /* over(S, zone): the train that covers any part of these stretches of track */
  function over(S, zone, but) {
    for (const tr of S.trains) {
      if (!about(tr) || tr === but) continue;
      for (let i = 0; i < tr.path.length; i++) {
        const from = tr.path[i][0], to = i + 1 < tr.path.length ? tr.path[i + 1][0] : tr.x, a = tr.dir > 0 ? Math.max(from, tail(tr)) : to, b = tr.dir > 0 ? to : Math.min(from, tail(tr)); if (b <= a) continue;
        for (const [id, za, zb] of zone) if (id === tr.path[i][1] && b > za && a < zb) return tr;
      }
    }
    return null;
  }
  const off = (S, n) => S.f.out[n] && !S.fell[n] && (S.lever[n].kind !== 'far' || S.box.needs[n].every(m => !S.fell[m]));
  /* ahead(S, tr): the stop signals in front of a train, nearest first, along the way the points lie now */
  function ahead(S, tr) {
    const list = []; let x = tr.x, id = trackAt(tr, tr.x), turn = null; for (let guard = 0; guard < 6; guard++) {
      let bestD = Infinity, sig = null, jun = null;
      for (const l of S.box.levers) if (l.kind === 'stop' && l.dir === tr.dir && l.on === id) { const d = (l.x - x) * tr.dir; if (d > 0 && d < bestD) { bestD = d; sig = l; jun = null; } }
      for (const j of S.box.junctions) if (j.dir === tr.dir && j.on === id && (!j.lever || S.f.out[j.lever])) { const d = (j.at - x) * tr.dir; if (d > 0 && d < bestD) { bestD = d; jun = j; sig = null; } }
      if (!sig && !jun) break; if (jun) { if (!turn) turn = (jun.at - tr.x) * tr.dir; x = jun.to; id = jun.into; continue; }
      const arms = S.box.levers.filter(l => l.kind === 'stop' && l.dir === tr.dir && l.on === id && l.x === sig.x), up = arms.find(l => off(S, l.n)); list.push({ sig, arms, off: !!up, up, d: (sig.x - tr.x) * tr.dir }); x = sig.x; if (list.length > 1) break;
    }
    return { list, turn };
  }
  /* would this arm send the train the wrong way? */
  const wrong = (S, tr, arm) => arm && arm.role === 'home' && S.near.N && tr.from === 'W' && (!!arm.side) !== (tr.to === 'N');

  /* ---------- the levers ---------- */
  const fastIn = (S, zone0) => S.trains.find(tr => tr.at === 'in' && tr.v > 5 && !tr.home && (() => { const l = S.lever[homeOf(S, tr)], d = (l.x - tr.x) * tr.dir; return d > 0 && d < tr.v * tr.v / (2 * HARD) + 24 && zone0(l); })());
  const homeOf = (S, tr) => S.box.levers.find(l => l.role === 'home' && l.dir === tr.dir && l.on === first(tr)).n;
  /* held(S, n): what else, apart from the other levers, keeps lever n from moving now */
  function held(S, n) {
    const l = S.lever[n], out = S.f.out[n]; let tr;
    if (l.kind === 'stop' && !out) {
      if (l.gate && S.gate.pos < 1) return 'The gates are not across the road yet.';
      if (l.role === 'home' && (tr = over(S, l.zone))) return `${cap(tr.name)} is still in the station.`;
      if (l.side && S.box.single) { const q = S.near[S.box.single]; if (q.in.state !== 'blocked' || q.in.train) return `A train from ${q.name} is on its way, and it needs the branch platform.`; }
      if (l.role === 'start') { const q = S.near[l.out]; if (q.out.state !== 'clear' || q.out.used) return `${q.name} has not said that the line is clear. Offer the train first.`; }
    }
    if (l.kind === 'point' || l.kind === 'lock') { if ((tr = over(S, l.zone))) return `${cap(tr.name)} stands over the points.`; if ((tr = fastIn(S, h => h.on === 'east' || l.n === 10))) return `${cap(tr.name)} is too close to be stopped.`; }
    if (l.kind === 'gate' && out) { const g = S.box.gates; for (const h of S.box.levers) if (h.role === 'home') { const a = Math.min(h.x, h.dir > 0 ? g.x1 : g.x0), b = Math.max(h.x, h.dir > 0 ? g.x1 : g.x0); if ((tr = over(S, [[h.on, a - 5, b + 5]]))) return `${cap(tr.name)} is on the crossing.`; } if ((tr = fastIn(S, () => true))) return `${cap(tr.name)} is too close to be stopped.`; }
    return null;
  }
  // the points come before the lock that holds them
  const blocks = (S, n) => F.why(S.f, n).sort((a, b) => (S.lever[a[0]].kind === 'lock') - (S.lever[b[0]].kind === 'lock'));
  function pull(S, n) {
    if (S.over) return false; const w = blocks(S, n), l = S.lever[n]; if (w.length) { emit(S, 'held', { n, by: w, text: lockText(S, n, w) }); return false; }
    const h = held(S, n); if (h) { emit(S, 'held', { n, by: [], text: h }); return false; }
    if (S.f.out[n] && l.kind === 'stop' && !S.fell[n]) for (const tr of S.trains) if (tr.at === 'in' || tr.at === 'here') { const a = ahead(S, tr).list.find(q => q.up === l); if (a && a.d < tr.v * tr.v / (2 * BRAKE) && tr.v > 20 && !S.danger) { note(S, `You put lever ${n} back in the face of ${tr.name}.`); } }
    F.move(S.f, n); if (!S.f.out[n]) S.fell[n] = false; emit(S, 'lever', { n, out: S.f.out[n] }); return true;
  }
  function lockText(S, n, w) {
    const out = S.f.out[n], [m, how] = w[0], a = S.lever[m];
    if (how === 'pull') return `Lever ${n} is held. First pull lever ${m}, ${lower(a.name)}.`;
    return `Lever ${n} is held${out ? '' : ''}. First put lever ${m} back, ${lower(a.name)}.`;
  }
  const lower = s => s[0].toLowerCase() + s.slice(1);

  /* ---------- the bells ---------- */
  const shut = S => q => q.in.state === 'blocked' && !q.in.train;
  /* mayAccept: what keeps you from saying "line clear" to the box next door */
  function mayAccept(S, q) {
    if (q.in.state !== 'blocked' || q.in.train) return 'The last train from there is not out of the section yet.';
    const dir = q.side === 'W' ? 1 : -1, on = q.side === 'W' ? 'east' : q.side === 'E' ? 'west' : 'branch';
    for (const l of S.box.levers) if (S.f.out[l.n] && l.dir === dir && ((l.kind === 'far') || (l.role === 'home' && l.on === on))) return `First put lever ${l.n} back, ${lower(l.name)}. It still stands for the last train.`;
    if (q.side === 'N') { if (q.out.state !== 'blocked' || q.out.train) return 'The branch has only one track, and it is not free.'; const tr = over(S, [['branch', 340, 1010]]) || S.trains.find(t => t.to === 'N' && (t.at === 'here' || (t.at === 'in' && t.home))); if (tr) return `${cap(tr.name)} is standing at the branch platform.`; }
    return null;
  }
  const facts = (S, tr) => `${tr.k.name}`;
  /* ring(S, side, code): you ring this code to the box next door */
  function ring(S, side, code) {
    if (S.over) return false; const q = S.near[side], m = q.now; emit(S, 'rung', { side, code });
    // the same code can answer their question or ask yours. While their train cannot be taken in, it asks yours.
    const mine = kind => S.trains.filter(t => t.to === side && !t.start && !t.offered && t.at !== 'far' && t.at !== 'offered' && (!kind || t.kind === kind)).sort((a, b) => rank(S, a) - rank(S, b));
    if (m && m.code === code && !(m.type === 'offer' && mayAccept(S, q) && mine(m.train.kind).length)) return answer(S, q, m);
    const what = B.CODES[code] && B.CODES[code][0];
    if (!what) { say(S, `${q.name} does not know that code.`, 'no'); return false; }
    if (what === 'offer') {
      if (m && m.type !== 'offer') { say(S, `${q.name} waits for an answer first: ${B.say(m.code)}.`, 'no'); return false; }
      const kind = B.CODES[code][1], can = mine(), tr = mine(kind)[0];
      if (!tr) { const o = can[0]; say(S, o ? `No ${X.KIND[kind].name} is on its way to ${q.name}. Next is ${o.name}, ${an(o.k.name)}: ${B.say(o.k.code)}.` : `There is no train for ${q.name} yet.`, 'no'); return false; }
      if (q.out.state !== 'blocked' || q.out.train) { say(S, `${q.name} does not answer. The last train is still in the section.`, 'no'); return false; }
      if (side === 'N' && (q.in.state !== 'blocked' || q.in.train)) { say(S, 'Tarnside does not answer. The branch has only one track, and a train is coming.', 'no'); return false; }
      if (S.danger && S.danger.side === side) { say(S, `${q.name} does not answer. The line is not free yet.`, 'no'); return false; }
      tr.offered = true; q.out.train = tr; q.out.used = false; q.reply.push({ t: S.t + 1.1 + B.long(code) + random(S) * 0.6, code, then: () => { q.out.state = 'clear'; say(S, `${q.name} answers. The line is clear for ${tr.name}.`, 'yes'); enter(S, 'line clear', tr, side); } }); return true;
    }
    if (what === 'entering') {
      const tr = S.trains.find(t => t.to === side && t.start && !t.told); if (!tr) { say(S, `No train has gone out to ${q.name} just now.`, 'no'); return false; }
      tr.told = true; q.out.told = true; q.reply.push({ t: S.t + 1 + B.long(code), code, then: () => { q.out.state = 'train'; enter(S, 'entering section', tr, side); } }); return true;
    }
    if (what === 'arrived') {
      const tr = q.in.train; if (!tr || q.in.state !== 'train') { say(S, `There is no train in the section from ${q.name}.`, 'no'); return false; }
      if (!tr.arrived) { say(S, `Too early. The last vehicle of ${tr.name} has not passed the home signal.`, 'no'); if (tr.at === 'in') note(S, `You called ${tr.name} out of the section too early.`); return false; }
      if (tr.missing) { S.over = true; S.end = 'wagons'; emit(S, 'end', {}); return true; }
      q.reply.push({ t: S.t + 0.9 + B.long(code), code, then: () => { q.in.state = 'blocked'; q.in.train = null; enter(S, 'out of section', tr, side); } }); q.in.state = 'freeing'; return true;
    }
    if (what === 'nolamp') {
      const tr = q.in.train; if (!tr || !tr.arrived || !tr.missing || q.in.state !== 'train') { say(S, `The last train from ${q.name} carried its tail lamp.`, 'no'); return false; }
      q.in.state = 'wagons'; tr.reported = true; q.reply.push({ t: S.t + 1.2 + B.long(code), code, then: () => { say(S, `${q.name} has understood and sends an engine for the wagons. Nothing else will come from there until they are fetched.`, 'yes'); enter(S, 'no tail lamp', tr, side); q.fetch = S.t + 26; } }); return true;
    }
    if (what === 'danger') { say(S, 'There is no danger on the line. That code would stop everything.', 'no'); return false; }
    return false;
  }
  const an = s => (/^[aeiou]/.test(s) ? 'an ' : 'a ') + s;
  const rank = (S, tr) => (tr.at === 'here' ? 0 : tr.at === 'in' ? 1e5 : 2e5) - (tr.x * tr.dir) * 1 + tr.t * 0.01;
  function answer(S, q, m) {
    const tr = m.train;
    if (m.type === 'offer') { const no = mayAccept(S, q); if (no) { say(S, no, 'no'); return false; } q.in.state = 'clear'; q.in.train = tr; tr.at = 'taken'; tr.go = Math.max(S.t + 2.5, tr.t + 10); enter(S, 'accepted', tr, q.side); }
    if (m.type === 'entering') { q.in.state = 'train'; }
    if (m.type === 'out') { if (q.out.train === tr) { q.out.state = 'blocked'; q.out.train = null; } }
    if (m.type === 'danger') {
      const bad = S.box.levers.filter(l => S.f.out[l.n] && !S.fell[l.n] && ((l.kind === 'stop' && l.role === 'start' && l.out === q.side) || (l.kind === 'far' && S.box.needs[l.n].some(k => S.lever[k].out === q.side)))); if (bad.length) { say(S, `First put your signals back: lever ${bad.map(l => l.n).join(', then ')}.`, 'no'); return false; }
      S.danger.answered = true; S.danger.free = S.t + 24; q.out.state = 'blocked'; if (q.out.train && !q.out.train.start) { q.out.train.offered = false; q.out.train = null; } note(S, `Obstruction on the line: answered in ${Math.round(S.t - m.t)} seconds.`); say(S, `Everything towards ${q.name} stands at danger. Now wait until the line is free.`, 'yes');
    }
    if (m.type === 'free') { S.danger = null; }
    q.now = null; emit(S, 'answered', { side: q.side, code: m.code, what: m.type }); return true;
  }
  // news goes before an open question: a box that waits for your answer asks again afterwards
  const call = (S, q, type, code, train) => { if (type !== 'offer' && q.now && q.now.type === 'offer') { q.queue.unshift(q.now); q.now = null; } const i = type === 'offer' ? q.queue.length : q.queue.findIndex(m => m.type === 'offer'); q.queue.splice(i < 0 ? q.queue.length : i, 0, { type, code, train }); };

  /* ---------- time ---------- */
  function step(S, dt) {
    if (S.over) return; S.t += dt; const box = S.box;
    // the boxes next door
    for (const s in S.near) {
      const q = S.near[s];
      if (q.reply.length && S.t >= q.reply[0].t) { const r = q.reply.shift(); if (q.reply.length) q.reply[0].t = Math.max(q.reply[0].t, S.t + 1.2 + B.long(r.code)); emit(S, 'ring', { side: s, code: r.code, reply: true }); r.then(); }
      if (q.fetch && S.t > q.fetch) { q.fetch = 0; const tr = q.in.train; tr.missing = 0; q.in.state = 'blocked'; q.in.train = null; call(S, q, 'free2', '2-1', tr); }
      const tr = S.trains.find(t => t.from === s && t.at === 'far'); if (tr && S.t >= tr.t && !S.trains.some(t => t.from === s && t.at === 'offered') && !q.queue.some(m => m.type === 'offer') && !(q.in.state === 'wagons') && !(box.single === s && (q.out.train || q.out.state !== 'blocked'))) { tr.at = 'offered'; call(S, q, 'offer', tr.k.code, tr); }
      if (!q.now && q.queue.length && !q.reply.length && S.t > (q.quiet || 0)) { q.now = q.queue.shift(); q.now.t = S.t; q.now.next = S.t + 17; talk(S, q); }
      else if (q.now && S.t > q.now.next) { q.now.next = S.t + 17; talk(S, q, true); }
      if (q.now) q.quiet = S.t + 1.4;
    }
    const D = S.shift.danger; if (D && !S.danger && !S.dangerDone) { const tr = S.trains.find(t => t.id === D.train); if (tr.at === 'in' && (tr.x - S.lever[homeOf(S, tr)].x) * tr.dir > -1050) { const q = S.near[D.from]; S.dangerDone = true; S.danger = { side: D.from }; if (q.now) q.queue.unshift(q.now); q.now = null; q.queue.unshift({ type: 'danger', code: '6' }); } }
    if (S.danger && S.danger.answered && S.danger.free && S.t > S.danger.free) { S.danger.free = 0; call(S, S.near[S.danger.side], 'free', '2-1'); }
    // the gates and the road
    if (box.gates) {
      const want = S.f.out[box.gates.lever], busy = S.road.some(c => c.u > 0.3291 && c.u < 0.5059); S.gate.stop = want || S.gate.pos > 0;
      if (want && !(busy && S.gate.pos === 0)) S.gate.pos = Math.min(1, S.gate.pos + dt / 2.2); else if (!want) S.gate.pos = Math.max(0, S.gate.pos - dt / 2.2); road(S, dt);
    }
    for (const tr of S.trains) train(S, tr, dt);
    if (!S.over && S.trains.every(t => t.at === 'gone') && Object.values(S.near).every(q => !q.now && !q.queue.length && !q.reply.length)) { S.over = true; S.end = 'done'; emit(S, 'end', {}); }
  }
  function talk(S, q, again) {
    const m = q.now, tr = m.train; emit(S, 'ring', { side: q.side, code: m.code, again });
    const text = { offer: () => `${q.name} asks: is the line clear for ${an(tr.k.name)}?`, entering: () => `${q.name} says: ${tr.name} is entering the section.`, out: () => `${q.name} says: ${tr.name} has arrived, the section is empty.`, danger: () => `${q.name} rings six: danger. ${S.shift.danger.what}!`, free: () => `${q.name} says: the line is free again.`, free2: () => `${q.name} says: the wagons are fetched, the section is empty.` }[m.type]();
    emit(S, 'call', { side: q.side, code: m.code, text, what: m.type, again });
  }
  function train(S, tr, dt) {
    const box = S.box, dir = tr.dir;
    if (tr.at === 'taken') { if (S.t >= tr.go) { tr.at = 'in'; tr.v = tr.k.v; call(S, S.near[tr.from], 'entering', '2', tr); } return; }
    if (tr.at === 'gone' || tr.at === 'far' || tr.at === 'offered') return;
    // how fast may the driver go?
    let top = tr.k.v, by = '', stop = false; const id = trackAt(tr, tr.x), A = ahead(S, tr);
    if (tr.path.some((p, i) => X.JOIN[p[1]] && (tail(tr) - (i + 1 < tr.path.length ? tr.path[i + 1][0] : tr.x)) * dir < 0)) top = Math.min(top, SLOW);
    if (A.turn !== null && A.list.length && (A.list[0].off || !A.list[0].arms.some(l => l.role === 'home'))) top = Math.min(top, Math.sqrt(SLOW * SLOW + 2 * BRAKE * A.turn));
    let hard = false, trust = true; tr.refuse = false; tr.wait = null;
    for (const a of A.list) {
      let go = a.off; const near = a.d < SIGHT; if (!near) go = tr.clear && trust; else if (a.off && wrong(S, tr, a.up)) { go = false; tr.refuse = true; } if (go) continue;
      const w = Math.sqrt(2 * BRAKE * Math.max(0, a.d - 13)); if (w < top) { top = w; by = 'signal'; tr.wait = a.sig.n; } if (near && tr.v * tr.v / (2 * BRAKE) > a.d + 2) hard = true; trust = false; break;
    }
    const st = tr.calls && tr.called < 0 && (tr.start || !box.stops.some(s => s.dir === dir && s.on.includes(id)) ? null : box.stops.find(s => s.dir === dir && s.on.includes(id)));
    if (st) { const d = (st.x - tr.x) * dir; if (d > -4) { const w = d < 0.6 ? 0 : Math.sqrt(2 * 26 * d) + 1.5; if (w < top) { top = w; by = 'stop'; } if (d < 0.8 && tr.v < 9) { tr.v = 0; tr.called = S.t; emit(S, 'stopped', { train: tr }); } } }
    if (tr.called >= 0 && !tr.off) { top = 0; by = 'stop'; const a = A.list[0], other = tr.meets && S.trains.find(o => o.id === tr.meets); if (S.t > tr.called + 7 && a && a.off) { tr.off = true; emit(S, 'whistle', { train: tr, short: true }); if (other && !(other.called >= 0 && S.t > other.called + 5) && !other.start) { tr.missed = true; note(S, `${cap(tr.name)} left without the passengers from ${other.name}.`); say(S, `${cap(tr.name)} leaves without the passengers from ${other.name}.`, 'no'); } } else if (S.t > tr.called + 7) tr.wait = a && a.sig.n; }
    if (tr.v > top) tr.v = Math.max(top, tr.v - (hard ? HARD : by === 'signal' ? 30 : 60) * dt); else tr.v = Math.min(top, tr.v + tr.k.up * dt); if (tr.v < 0.35 && top < 2) tr.v = 0;
    if (tr.v === 0 && by === 'signal' && !tr.stood) { tr.stood = S.t; if (tr.at === 'in') emit(S, 'whistle', { train: tr }); } if (tr.v > 5) tr.stood = 0; if (tr.stood && S.t - tr.stood > 14) { tr.stood = S.t; emit(S, 'whistle', { train: tr }); }
    const x0 = tr.x; tr.x += dir * tr.v * dt; const passed = x => (x - x0) * dir > 0 && (x - tr.x) * dir <= 0;
    // what the front passes
    for (const l of box.levers) {
      if (l.dir !== dir || !passed(l.x)) continue;
      if (l.kind === 'far' && first(tr) === S.lever[l.homes[0]].on && !tr.home) tr.clear = off(S, l.n);
      if (l.kind === 'stop' && l.on === id) {
        if (S.f.out[l.n] && !S.fell[l.n]) S.fell[l.n] = true; else if (!box.levers.some(m => m.x === l.x && m.on === l.on && m.dir === dir && off(S, m.n)) && !tr.ran && !box.levers.some(m => m !== l && m.x === l.x && m.on === l.on && m.dir === dir && S.f.out[m.n])) { tr.ran = true; note(S, `${cap(tr.name)} could not stop in time and ran past lever ${l.n}’s signal.`); }
        if (l.role === 'home') { tr.home = true; tr.at = 'here'; }
        if (l.role === 'start') leave(S, tr, l);
      }
    }
    for (const j of box.junctions) if (j.dir === dir && passed(j.at) && trackAt(tr, x0) === j.on && (!j.lever || S.f.out[j.lever])) { tr.path.push([j.at, j.by], [j.to, j.into]); emit(S, 'points', { x: j.at }); }
    // what the end passes
    const c = box.clear[tr.from], e = tail(tr); if (!tr.arrived && tr.home && (e - c[1]) * dir > 0) { tr.arrived = true; emit(S, 'arrived', { train: tr }); }
    if (tr.at === 'here' && tr.start && (e - (dir > 0 ? 1290 : -10)) * dir > 0) tr.at = 'out';
    if (tr.at === 'out' && (e - (dir > 0 ? 1290 : -10)) * dir > SECTION * 0.55) { tr.at = 'gone'; if (tr.told !== true) { tr.told = true; note(S, `You never told ${S.near[tr.to].name} that ${tr.name} was on its way.`); } call(S, S.near[tr.to], 'out', '2-1', tr); }
  }
  function leave(S, tr, l) {
    tr.start = true; const q = S.near[l.out]; if (q.out.train && q.out.train !== tr) { q.out.train.offered = false; note(S, `${cap(tr.name)} went out while ${q.name} was expecting ${q.out.train.name}.`); } q.out.train = tr; q.out.used = true; q.out.told = false; tr.offered = true;
    tr.late = tr.extra ? 0 : Math.max(0, (S.t - tr.t - tr.free) * CLOCK / 60); enter(S, 'left', tr, l.out); emit(S, 'left', { train: tr });
  }

  /* ---------- the road ---------- */
  const RIDE = { cart: 0.05, motor: 0.11, bus: 0.085, cycle: 0.07, hay: 0.042, sheep: 0.034, walker: 0.036 };
  function road(S, dt) {
    if (!S.next) S.next = S.t + 2 + random(S) * 4; const rate = S.shift.road || 0;
    if (rate && S.t > S.next) { S.next = S.t + (0.35 + random(S) * 1.3) / rate; const kinds = Object.keys(RIDE), kind = kinds[Math.floor(random(S) * kinds.length)], dir = random(S) < 0.5 ? 1 : -1; if (S.road.filter(c => c.dir === dir).length < 6) S.road.push({ id: ++S.cars, kind, dir, u: dir > 0 ? -0.06 : 1, v: RIDE[kind], wait: 0, hue: random(S) }); }
    for (const c of S.road) {
      const line = c.dir > 0 ? 0.325 : 0.51; let lim = Infinity; const d = (line - c.u) * c.dir; if (S.gate.stop && d >= -0.004) lim = d;
      for (const o of S.road) if (o !== c && o.dir === c.dir && (o.u - c.u) * c.dir > 0) lim = Math.min(lim, (o.u - c.u) * c.dir - 0.062);
      const go = Math.min(RIDE[c.kind] * dt, Math.max(0, lim)); c.go = go > RIDE[c.kind] * dt * 0.2; if (!c.go && S.gate.stop) c.wait += dt; c.u += c.dir * go;
    }
    S.waited = Math.max(S.waited || 0, ...S.road.map(c => c.wait)); S.road = S.road.filter(c => c.u > -0.1 && c.u < 1.02);
  }

  /* ---------- a good signalman ---------- */
  /* advise(S): the next sensible thing to do: { lever } or { side, code }, and why. Null: nothing to do but watch. The game uses it for its hints, the test works whole shifts with it. */
  function advise(S) {
    if (S.over) return null; const act = S.trains.filter(t => (t.at === 'taken' || t.at === 'in' || t.at === 'here') && !t.start);
    /* way(tr): the signal that lets this train out, and whether it may go. mayGo decides who has the points when two trains want them differently: whoever has them keeps them */
    const inTo = tr => { const on = first(tr), homes = S.box.levers.filter(l => l.role === 'home' && l.dir === tr.dir && l.on === on), side = tr.to === 'N' || (tr.loop && !!S.box.tracks.loop); return homes.find(l => !!l.side === !!side) || homes[0]; };
    const way = tr => { const home = inTo(tr), at = tr.home ? trackAt(tr, tr.x + tr.dir * 200) : home.side ? (S.box.tracks.loop ? 'loop' : 'branch') : first(tr), real = at === 'cin' ? (S.box.tracks.loop ? 'loop' : 'branch') : at === 'cb' ? 'west' : at, out = S.box.levers.find(l => l.role === 'start' && l.dir === tr.dir && l.on === (tr.from === 'N' ? 'branch' : real) && l.out === tr.to), q = S.near[tr.to]; return { home, out, may: q.out.state === 'clear' && !q.out.used && q.out.train === tr && !blockedBy(S, tr) && !(tr.meets && !ready(S, tr)) }; };
    const live = n => { const l = S.lever[n]; if (!S.f.out[n]) return false; if (l.kind === 'point') return act.some(t => { if (!t.home) return false; const w = way(t); return w.may && w.out && (S.box.needs[w.out.n] || []).includes(n); }); if (l.kind === 'far') return off(S, n) && S.trains.some(t => t.at === 'in' && t.dir === l.dir && first(t) === S.lever[l.homes[0]].on && !t.home); if (l.kind !== 'stop' || S.fell[n]) return false; return S.trains.some(t => (t.at === 'in' || t.at === 'here') && !t.start && ahead(S, t).list.some(a => a.up === l)); };
    let seen; const want = (n, pos, why, force) => { if (S.f.out[n] === pos || seen.has(n)) return null; seen.add(n); if (!pos && !force && live(n)) return null; const w = blocks(S, n); for (const [m, how] of w) { const r = want(m, how === 'pull', why, force); if (r) return r; } if (w.length || held(S, n)) return null; return { lever: n, pull: pos, why }; };
    const go = (n, pos, why, force) => { seen = new Set(); return want(n, pos, why, force); }; let r;
    // answers, then news, for both neighbours
    for (const s in S.near) { const q = S.near[s], m = q.now; if (!m) continue; if (m.type === 'danger') { for (const l of S.box.levers) if (l.kind === 'far' && S.f.out[l.n] && S.box.needs[l.n].some(k => S.lever[k].out === s) && (r = go(l.n, false, 'danger', true))) return r; for (const l of S.box.levers) if (l.role === 'start' && l.out === s && S.f.out[l.n] && !S.fell[l.n] && (r = go(l.n, false, 'danger', true))) return r; } if (m.type !== 'offer' || !mayAccept(S, q)) return { side: s, code: m.code, why: 'answer ' + m.type, train: m.train }; const dir = s === 'W' ? 1 : -1, on = first({ from: s }); for (const l of S.box.levers) if (S.f.out[l.n] && l.dir === dir && (l.kind === 'far' || (l.role === 'home' && l.on === on)) && !S.trains.some(t => t.from === s && t.at === 'in' && !t.home) && (r = go(l.n, false, 'behind', true))) return r; }
    for (const s in S.near) { const q = S.near[s]; if (q.reply.length) continue; const out = S.trains.find(t => t.to === s && t.start && !t.told); if (out) return { side: s, code: '2', why: 'tell', train: out }; const tr = q.in.train; if (tr && tr.arrived && q.in.state === 'train') return tr.missing ? { side: s, code: '4-5', why: 'lamp', train: tr } : { side: s, code: '2-1', why: 'clear', train: tr }; }
    // signals back behind a train
    for (const l of S.box.levers) if (l.kind === 'far' && S.f.out[l.n] && !off(S, l.n) && (r = go(l.n, false, 'behind'))) return r;
    for (const l of S.box.levers) if (l.kind === 'stop' && S.fell[l.n] && (r = go(l.n, false, 'behind'))) return r;
    // offer the next train on
    const next = {}; for (const s in S.near) { const c = act.filter(t => t.to === s && !blockedBy(S, t)).sort((a, b) => rank(S, a) - rank(S, b)); next[s] = c[0]; const q = S.near[s]; if (c[0] && !c[0].offered && !q.reply.length && q.out.state === 'blocked' && !q.out.train && !(S.danger && S.danger.side === s) && !(s === 'N' && (q.in.train || q.in.state !== 'blocked')) && (!q.now || q.now.type === 'offer')) return { side: s, code: c[0].k.code, why: 'offer', train: c[0] }; }
    // the way in and the way out for every train that is near
    for (const tr of act.slice().sort((a, b) => a.x * a.dir - b.x * b.dir).reverse()) {
      const on = first(tr), { home, out, may } = way(tr), d = (home.x - tr.x) * tr.dir;
      if (!tr.home) {
        if (tr.at !== 'in' || d > 760 + tr.v * 8) continue; const ahead1 = S.trains.some(o => o !== tr && o.at === 'in' && !o.home && first(o) === on && (o.x - tr.x) * tr.dir > 0); if (ahead1) continue;
        if (!off(S, home.n)) { if ((r = go(home.n, true, 'in'))) return { ...r, train: tr }; continue; }
      }
      if (out && may && !off(S, out.n) && (r = go(out.n, true, 'out'))) return { ...r, train: tr };
      if (!tr.home && !tr.calls) { const far = S.box.levers.find(l => l.kind === 'far' && l.dir === tr.dir && l.homes.includes(home.n)); if (far && (far.x - tr.x) * tr.dir > 0 && S.box.needs[far.n].every(m => off(S, m)) && !S.f.out[far.n] && (r = go(far.n, true, 'far'))) return { ...r, train: tr }; }
    }
    // the road
    const g = S.box.gates; if (g && S.f.out[g.lever] && !act.some(t => t.at === 'in' && !t.home && (S.lever[homeOf(S, t)].x - t.x) * t.dir < 1000 + t.v * 8) && !act.some(t => t.at === 'here' && (tail(t) - (t.dir > 0 ? g.x1 : g.x0)) * t.dir < 0) && (r = go(g.lever, false, 'road'))) return r;
    for (const l of S.box.levers) if (l.kind === 'lock' && S.f.out[l.n] && !act.some(t => t.at === 'in' && t.dir > 0) && (r = go(l.n, false, 'rest'))) return r;
    return null;
  }
  const blockedBy = (S, tr) => { const o = tr.after && S.trains.find(q => q.id === tr.after); return !!(o && !o.start); };
  const ready = (S, tr) => { const o = S.trains.find(q => q.id === tr.meets); return !o || o.start || (o.called >= 0 && S.t > o.called + 5); };
  /* sum(S): how the shift went */
  function sum(S) { const lost = S.trains.reduce((a, t) => a + (t.late || 0), 0); return { lost, late: S.trains.filter(t => !t.extra).map(t => ({ name: t.name, late: t.late || 0 })), road: (S.waited || 0) * CLOCK / 60, notes: S.notes }; }
  /* par(shift): how the same shift goes when it is worked by the book */
  const PAR = new Map(); function par(shift) { if (!PAR.has(shift)) { const S = make(shift); let next = 1; while (!S.over && S.t < 900) { step(S, 1 / 20); S.events.length = 0; if (S.t < next) continue; const a = advise(S); if (a) { next = S.t + (a.lever ? 0.7 : 1.4); a.lever ? pull(S, a.lever) : ring(S, a.side, a.code); } } PAR.set(shift, sum(S)); } return PAR.get(shift); }
  const api = { make, par, step, pull, ring, held, why: blocks, advise, off, over, ahead, tail, trackAt, about, hour, sum, mayAccept, free, blockedBy, ready, lower, cap, an, SECTION, CLOCK }; if (node) module.exports = api; else globalThis.Line = api;
})();
