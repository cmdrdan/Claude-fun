/* Atlas of nowhere: what is true in a given year.
   The history is a record of changes. These functions read that record. */
(function (root) {
  const factory = function when(A) {
    'use strict';

    const alive = (o, y) => o.founded <= y && (o.end === null || o.end === undefined || o.end > y);
    const open = (o, y) => o.year <= y && (o.end === null || o.end === undefined || o.end > y);
    const last = (log, y) => { let v = -1; for (const e of log) { if (e[0] > y) break; v = e[1]; } return v; };
    const realmOf = (t, y) => (alive(t, y) ? last(t.realmLog, y) : -1);
    const capital = (R, y) => last(R.capitals, y);
    const ruler = (R, y) => { for (let i = R.rulers.length - 1; i >= 0; i--) if (R.rulers[i].from <= y) return R.rulers[i]; return null; };
    function pop(t, y) { // counted every fifth year; in between, the line between two counts
      if (!alive(t, y)) return 0; const k = (y - t.founded) / 5, i = Math.min(t.hist.length - 1, Math.floor(k)), j = Math.min(t.hist.length - 1, i + 1);
      return t.hist[i] + (t.hist[j] - t.hist[i]) * Math.min(1, Math.max(0, k - i));
    }
    // 0 hamlet, 1 village, 2 town, 3 big town, 4 city
    const rank = (p) => (p < 900 ? 0 : p < 3000 ? 1 : p < 9000 ? 2 : p < 26000 ? 3 : 4);
    const RANK = ['hamlet', 'village', 'town', 'big town', 'city'];

    /* who works each piece of land, moved forward or back to any year */
    function keeper(w) {
      const L = w.history.cellLog, n = w.mesh.n, cell = new Int16Array(n).fill(-1), K = { year: -1, at: 0, cell, to };
      function to(y) {
        if (y < K.year) { cell.fill(-1); K.at = 0; }
        let c = 0; while (K.at < L.year.length && L.year[K.at] <= y) { cell[L.cell[K.at]] = L.town[K.at]; K.at++; c++; }
        K.year = y; return c;
      }
      return K;
    }
    // the realm that holds each cell in that year, -1 for nobody
    function lands(w, K, y, out) {
      K.to(y); out = out || new Int16Array(w.mesh.n); const T = w.history.towns, r = T.map((t) => realmOf(t, y));
      for (let i = 0; i < out.length; i++) out[i] = K.cell[i] < 0 ? -1 : r[K.cell[i]];
      return out;
    }

    // every town that could be reached by road or ship from the oldest one, in that year
    function reached(w, y) {
      const H = w.history, T = H.towns.filter((t) => alive(t, y)); if (!T.length) return new Set(); let first = T[0]; for (const t of T) if (t.founded < first.founded) first = t;
      const nb = {}; for (const r of [...H.roads, ...H.lanes]) if (open(r, y)) { (nb[r.a] = nb[r.a] || []).push(r.b); (nb[r.b] = nb[r.b] || []).push(r.a); }
      const seen = new Set([first.id]), st = [first.id]; while (st.length) for (const j of nb[st.pop()] || []) if (!seen.has(j) && alive(H.towns[j], y)) { seen.add(j); st.push(j); } return seen;
    }

    A.when = { alive, open, last, realmOf, capital, ruler, pop, rank, RANK, keeper, lands, reached };
  };
  (root.ATLAS_PARTS = root.ATLAS_PARTS || []).push(factory);
  factory(root.ATLAS = root.ATLAS || {});
  if (typeof module !== 'undefined') module.exports = root.ATLAS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
