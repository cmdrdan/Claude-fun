/* First plough out: the rules of the game, and nothing about drawing.
   A village is a set of corners joined by streets. A state is where the plough
   stands and what is left to clear. Moves never change a state, they return a
   new one, so undo is only a matter of going back to the state before. */
(function () {
  'use strict';

  const CREEP = 4;            // extra fuel for each crossing of a bridge past its limit
  const MAX_CORNERS = 26;
  const MAX_STREETS = 26;

  /* What each kind of street means. `need` is how many passes clear it. */
  const KINDS = {
    plain:   { need: 1 },
    oneway:  { need: 1 },                 // only from a to b
    hill:    { need: 1 },                 // a is the foot, b is the top; going up costs double
    wide:    { need: 2 },
    bakery:  { need: 1, n: 'by' },        // clear by this much fuel
    bus:     { need: 1, n: 'by' },        // every bus street clear by this much fuel
    drift:   { need: 1, n: 'for' },       // stays clear for this much fuel, then fills again
    bridge:  { need: 1, n: 'times' },     // this many safe crossings, then you must creep
    snowman: { need: 1 },                 // a second pass would bury him
    clear:   { need: 0 },                 // already clear, use it if you like
  };
  const KIND_LIST = Object.keys(KINDS);

  /* ---------- villages ---------- */

  function lengthOf(a, b, bend) {
    const dx = b.x - a.x, dy = b.y - a.y, chord = Math.sqrt(dx * dx + dy * dy);
    const h = Math.abs(bend || 0) * 0.5;  // height of the middle of the curve
    return Math.sqrt(chord * chord + (16 / 3) * h * h);
  }
  /* One measure of fuel for each half unit of road: one red snow pole. */
  function defaultCost(a, b, bend) { return Math.max(1, Math.round(2 * lengthOf(a, b, bend))); }

  /* Fills in everything the rest of the code wants to look up. */
  function prepare(raw) {
    const v = {
      name: raw.name || '',
      nodes: raw.nodes.map(p => ({ x: p.x, y: p.y })),
      depots: raw.depots.slice(),
      streets: raw.streets.map(s => {
        const kind = s.kind || 'plain';
        const o = { a: s.a, b: s.b, kind, bend: s.bend || 0, cost: s.cost, n: s.n || 0 };
        if (!o.cost) o.cost = defaultCost(raw.nodes[s.a], raw.nodes[s.b], o.bend);
        o.need = KINDS[kind].need;
        o.ab = kind === 'hill' ? o.cost * 2 : o.cost;
        o.ba = kind === 'oneway' ? 0 : o.cost;       // 0 means it cannot be driven that way
        return o;
      }),
    };
    for (const key of ['note', 'best', 'id', 'seed', 'new', 'route', 'rivers', 'date']) if (raw[key] !== undefined) v[key] = raw[key];
    v.at = v.nodes.map(() => []);
    v.streets.forEach((s, i) => {
      v.at[s.a].push({ street: i, to: s.b, cost: s.ab, forward: true });
      if (s.ba) v.at[s.b].push({ street: i, to: s.a, cost: s.ba, forward: false });
    });
    v.promises = [];
    const bus = [];
    v.streets.forEach((s, i) => {
      if (s.kind === 'bakery') v.promises.push({ type: 'bakery', streets: [i], by: s.n });
      if (s.kind === 'snowman') v.promises.push({ type: 'snowman', streets: [i], by: 0 });
      if (s.kind === 'bus') bus.push(i);
    });
    if (bus.length) v.promises.push({ type: 'bus', streets: bus, by: Math.min(...bus.map(i => v.streets[i].n)) });
    for (const i of bus) v.streets[i].n = v.promises[v.promises.length - 1].by;
    return v;
  }

  /* ---------- driving ---------- */

  function start(v) {
    return {
      at: v.depots[0], fuel: 0, moves: 0,
      left: v.streets.map(s => s.need),
      crossed: v.streets.map(() => 0),
      until: v.streets.map(() => -1),     // for drifting streets: the fuel up to which they stay clear
      broken: v.promises.map(() => false),
      done: false,
    };
  }

  function costOf(v, s, exit) {
    const st = v.streets[exit.street];
    if (st.kind === 'bridge' && s.crossed[exit.street] >= st.n) return exit.cost + CREEP;
    return exit.cost;
  }

  function exits(v, s) {
    return v.at[s.at].map(e => ({ street: e.street, to: e.to, forward: e.forward, cost: costOf(v, s, e) }));
  }

  function allClear(s) { for (const n of s.left) if (n > 0) return false; return true; }

  /* Drives one street from where the plough stands. Returns null if it cannot be done. */
  function move(v, s, street) {
    if (s.done) return null;
    const exit = v.at[s.at].find(e => e.street === street);
    if (!exit) return null;
    const fuel = s.fuel + costOf(v, s, exit);
    const t = {
      at: exit.to, fuel, moves: s.moves + 1,
      left: s.left.slice(), crossed: s.crossed.slice(), until: s.until.slice(), broken: s.broken.slice(), done: false,
    };
    const st = v.streets[street];
    if (st.kind === 'bridge') t.crossed[street]++;
    if (t.left[street] > 0) t.left[street]--;
    if (st.kind === 'drift') t.until[street] = fuel + st.n;
    v.streets.forEach((d, i) => {
      if (d.kind === 'drift' && t.until[i] >= 0 && t.until[i] < fuel) { t.until[i] = -1; t.left[i] = 1; }
    });
    v.promises.forEach((p, i) => {
      if (t.broken[i]) return;
      if (p.type === 'snowman') {
        if (street === p.streets[0] && s.left[street] === 0) t.broken[i] = true;
      } else if (fuel > p.by && p.streets.some(e => s.left[e] > 0)) t.broken[i] = true;
    });
    t.done = v.depots.includes(t.at) && allClear(t);
    return t;
  }

  /* 'kept', 'broken' or 'waiting' for each promise. */
  function promiseState(v, s) {
    return v.promises.map((p, i) => {
      if (s.broken[i]) return 'broken';
      if (p.type === 'snowman') return s.done ? 'kept' : 'waiting';
      return p.streets.every(e => s.left[e] === 0) ? 'kept' : 'waiting';
    });
  }
  function brokenCount(s) { let n = 0; for (const b of s.broken) if (b) n++; return n; }

  /* ---------- is this village fair? ---------- */

  function reach(v, from, back) {
    const seen = new Set([from]), todo = [from];
    while (todo.length) {
      const n = todo.pop();
      v.streets.forEach(s => {
        const go = (p, q) => { if (p === n && !seen.has(q)) { seen.add(q); todo.push(q); } };
        if (!back || s.kind !== 'oneway') go(s.a, s.b);
        if (back || s.kind !== 'oneway') go(s.b, s.a);
      });
    }
    return seen;
  }

  function curvePoint(v, s, t) {
    const a = v.nodes[s.a], b = v.nodes[s.b], u = 1 - t;
    const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.sqrt(dx * dx + dy * dy) || 1;
    const mx = cx - dy / len * s.bend, my = cy + dx / len * s.bend;   // bend moves the control point sideways
    return { x: u * u * a.x + 2 * u * t * mx + t * t * b.x, y: u * u * a.y + 2 * u * t * my + t * t * b.y };
  }
  function polyline(v, s, parts) {
    const n = s.bend ? (parts || 8) : 1, out = [];
    for (let i = 0; i <= n; i++) out.push(curvePoint(v, s, i / n));
    return out;
  }
  function segmentsCross(p, q, r, s) {
    const o = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    const d1 = o(p, q, r), d2 = o(p, q, s), d3 = o(r, s, p), d4 = o(r, s, q), e = 1e-6;
    return ((d1 > e && d2 < -e) || (d1 < -e && d2 > e)) && ((d3 > e && d4 < -e) || (d3 < -e && d4 > e));
  }
  function pointToSegment(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy;
    let t = l ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / l : 0;
    t = Math.max(0, Math.min(1, t));
    const x = a.x + dx * t - p.x, y = a.y + dy * t - p.y;
    return Math.sqrt(x * x + y * y);
  }

  /* Returns '' if the village is fair, or one plain sentence on what is wrong. */
  function problem(v) {
    if (!v.streets.length) return 'Draw a street or two first.';
    if (v.nodes.length > MAX_CORNERS) return 'That is too many corners. The most is ' + MAX_CORNERS + '.';
    if (v.streets.length > MAX_STREETS) return 'That is too many streets. The most is ' + MAX_STREETS + '.';
    if (!v.depots.length) return 'The plough needs a depot to start from.';
    if (v.depots.length > 2 || (v.depots.length === 2 && v.depots[0] === v.depots[1])) return 'There can be one or two depots.';
    for (const d of v.depots) if (!v.nodes[d]) return 'The depot is not on a corner.';
    for (const s of v.streets) {
      if (!v.nodes[s.a] || !v.nodes[s.b]) return 'A street leads to a corner that is not there.';
      if (s.a === s.b) return 'A street starts and ends at the same corner.';
      if (!(s.cost >= 1 && s.cost <= 60)) return 'A street has a length that makes no sense.';
      if (KINDS[s.kind].n && !(s.n >= 1 && s.n <= 999)) return 'A street is missing its number.';
    }
    if (!v.streets.some(s => s.need)) return 'Every street is already clear. There is nothing to plough.';
    if (reach(v, v.depots[0]).size < v.nodes.length || reach(v, v.depots[0], true).size < v.nodes.length) {
      const plain = new Set([v.depots[0]]), todo = [v.depots[0]];
      while (todo.length) {
        const n = todo.pop();
        for (const s of v.streets) for (const [p, q] of [[s.a, s.b], [s.b, s.a]]) if (p === n && !plain.has(q)) { plain.add(q); todo.push(q); }
      }
      return plain.size < v.nodes.length
        ? 'Some streets cannot be reached from the depot.'
        : 'The one-way streets trap the plough. Turn one round so it can always get home.';
    }
    const lines = v.streets.map(s => polyline(v, s));
    for (let i = 0; i < lines.length; i++) {
      for (let j = i + 1; j < lines.length; j++) {
        for (let p = 1; p < lines[i].length; p++) for (let q = 1; q < lines[j].length; q++) {
          if (segmentsCross(lines[i][p - 1], lines[i][p], lines[j][q - 1], lines[j][q])) return 'Two streets cross where there is no corner.';
        }
      }
      for (let n = 0; n < v.nodes.length; n++) {
        if (n === v.streets[i].a || n === v.streets[i].b) continue;
        for (let p = 1; p < lines[i].length; p++) {
          if (pointToSegment(v.nodes[n], lines[i][p - 1], lines[i][p]) < 0.2) return 'A street runs straight over a corner.';
        }
      }
    }
    for (let i = 0; i < v.nodes.length; i++) for (let j = i + 1; j < v.nodes.length; j++) {
      const dx = v.nodes[i].x - v.nodes[j].x, dy = v.nodes[i].y - v.nodes[j].y;
      if (dx * dx + dy * dy < 0.2) return 'Two corners are too close together.';
    }
    for (let i = 0; i < v.streets.length; i++) for (let j = i + 1; j < v.streets.length; j++) {
      const p = v.streets[i], q = v.streets[j];
      const same = (p.a === q.a && p.b === q.b && p.bend === q.bend) || (p.a === q.b && p.b === q.a && p.bend === -q.bend);
      if (same) return 'Two streets lie on top of each other.';
    }
    return '';
  }

  /* ---------- share codes ----------
     A code is "snow" + letters. Places are kept to a quarter of a unit. */

  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function checksum(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return ABC[h & 63] + ABC[(h >>> 6) & 63] + ABC[(h >>> 12) & 63];
  }
  function encode(v) {
    let out = 'A';                                     // version
    out += ABC[v.nodes.length] + ABC[v.depots.length] + ABC[v.streets.length];
    for (const p of v.nodes) out += ABC[Math.round(p.x * 4)] + ABC[Math.round(p.y * 4)];
    for (const d of v.depots) out += ABC[d];
    for (const s of v.streets) {
      out += ABC[s.a] + ABC[s.b] + ABC[KIND_LIST.indexOf(s.kind)] + ABC[Math.round((s.bend || 0) * 4) + 32] + ABC[s.cost];
      if (KINDS[s.kind].n) out += ABC[s.n >> 6] + ABC[s.n & 63];
    }
    const name = Array.from(v.name || '').slice(0, 30).join('');
    for (const byte of new TextEncoder().encode(name)) out += ABC[byte >> 6] + ABC[byte & 63];
    return 'snow' + out + checksum(out);
  }

  /* Returns { village } or { error: a kind sentence }. Never throws. */
  function decode(text) {
    const no = msg => ({ error: msg });
    if (typeof text !== 'string' || !text.trim()) return no('Paste a village code first. It starts with "snow".');
    // people paste codes with words around them or broken over two lines: take the first piece that adds up
    const found = [...text.matchAll(/snow([A-Za-z0-9_-]+)/g), ...text.replace(/\s+/g, '').matchAll(/snow([A-Za-z0-9_-]+)/g)];
    if (!found.length) return no('That does not look like a village code. They start with "snow".');
    const m = found.find(f => f[1].length > 7 && checksum(f[1].slice(0, -3)) === f[1].slice(-3)) || found.reduce((a, b) => (b[1].length > a[1].length ? b : a));
    if (m[1].length > 1200) return no('That code is far too long to be a village.');
    if (m[1].length < 8) return no('That code is cut short. Copy the whole of it and try again.');
    const body = m[1].slice(0, -3);
    if (body[0] !== 'A') return no('That code comes from a newer version of this game.');
    if (checksum(body) !== m[1].slice(-3)) return no('Some letters of that code are missing or changed. Copy the whole of it and try again.');
    let i = 1, bad = false;
    const next = () => { if (i >= body.length) { bad = true; return 0; } return ABC.indexOf(body[i++]); };
    const nodeCount = next(), depotCount = next(), streetCount = next();
    const raw = { nodes: [], depots: [], streets: [], name: '' };
    for (let k = 0; k < nodeCount; k++) raw.nodes.push({ x: next() / 4, y: next() / 4 });
    for (let k = 0; k < depotCount; k++) raw.depots.push(next());
    for (let k = 0; k < streetCount; k++) {
      const s = { a: next(), b: next(), kind: KIND_LIST[next()], bend: (next() - 32) / 4, cost: next() };
      if (!s.kind) return no('That code asks for a kind of street this game does not know.');
      if (KINDS[s.kind].n) s.n = next() * 64 + next();
      if (s.a >= nodeCount || s.b >= nodeCount) return no('That code has a street that leads nowhere.');
      raw.streets.push(s);
    }
    if (bad) return no('That code is cut short. Copy the whole of it and try again.');
    const bytes = [];
    while (i < body.length) bytes.push(next() * 64 + next());
    if (bad || bytes.some(b => b > 255)) return no('The name inside that code is garbled. Copy the whole of it and try again.');
    raw.name = Array.from(new TextDecoder().decode(new Uint8Array(bytes)).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '')).slice(0, 30).join('');
    if (raw.depots.some(d => d >= nodeCount)) return no('That code puts the depot nowhere.');
    const village = prepare(raw), wrong = problem(village);
    if (wrong) return no('That code opens, but the village in it does not work. ' + wrong);
    return { village };
  }

  /* ---------- small repeatable random numbers ---------- */

  function random(seed) {
    let a = seed >>> 0;
    const next = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    next.int = n => Math.floor(next() * n);
    next.pick = list => list[Math.floor(next() * list.length)];
    next.shuffle = list => { const l = list.slice(); for (let i = l.length - 1; i > 0; i--) { const j = next.int(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; };
    return next;
  }
  function hash(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13;
    return h >>> 0;
  }

  const api = {
    CREEP, KINDS, KIND_LIST, MAX_CORNERS, MAX_STREETS,
    prepare, start, exits, move, costOf, allClear, promiseState, brokenCount, problem,
    curvePoint, polyline, defaultCost, segmentsCross, pointToSegment, encode, decode, random, hash,
  };
  if (typeof globalThis !== 'undefined') globalThis.PloughCore = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
