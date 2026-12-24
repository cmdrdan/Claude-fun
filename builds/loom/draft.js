/* The draft: threading, tie-up, treadling and colours, and everything that can
   be worked out from them. No drawing here, so all of it can be tested.

   Directions used everywhere on the page:
     warp thread 0 is at the left, row 0 is at the bottom (woven first).
   up[row * width + thread] is 1 where the warp thread lies over the weft. */
(function (root) {
  'use strict';

  const MAX_SHAFTS = 16, MAX_TREADLES = 16, MAX_THREADS = 480;

  /* The dye pots. Names are what the colour comes from. */
  const DYES = [
    { id: 'wool', name: 'Undyed wool', hex: '#e7dfcd' },
    { id: 'linen', name: 'Undyed linen', hex: '#c9b896' },
    { id: 'grey', name: 'Grey fleece', hex: '#8f8a82' },
    { id: 'moorit', name: 'Brown fleece', hex: '#7b5a43' },
    { id: 'black', name: 'Iron black', hex: '#26221f' },
    { id: 'weld', name: 'Weld', hex: '#dcb22e' },
    { id: 'madderlight', name: 'Light madder', hex: '#d0714f' },
    { id: 'madder', name: 'Madder', hex: '#a5301f' },
    { id: 'cochineal', name: 'Cochineal', hex: '#8f1537' },
    { id: 'walnut', name: 'Walnut', hex: '#54371f' },
    { id: 'indigolight', name: 'Light indigo', hex: '#7ba0bd' },
    { id: 'indigo', name: 'Indigo', hex: '#2f5583' },
    { id: 'indigodark', name: 'Deep indigo', hex: '#1b2a4c' },
    { id: 'green', name: 'Weld over indigo', hex: '#47703b' },
    { id: 'greendark', name: 'Dark green', hex: '#1d4531' },
    { id: 'logwood', name: 'Logwood', hex: '#4c3760' }
  ];
  const dye = id => (DYES.find(d => d.id === id) || DYES[0]).hex;

  /* What to call a colour: the pot it came from, or the plain word for it. */
  function colourName(hex) {
    const pot = DYES.find(d => d.hex.toLowerCase() === hex.toLowerCase()); if (pot) return pot.name;
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), c = hi - lo, l = (hi + lo) / 2;
    if (l < 0.13) return 'Black'; if (c < 0.09 || c / (1 - Math.abs(2 * l - 1)) < 0.12) return l > 0.86 ? 'White' : l > 0.6 ? 'Pale grey' : l > 0.3 ? 'Grey' : 'Dark grey';
    const h = (hi === r ? ((g - b) / c + 6) % 6 : hi === g ? (b - r) / c + 2 : (r - g) / c + 4) * 60;
    if (h > 18 && h < 70 && c < 0.28 && l > 0.45) return l > 0.74 ? 'Cream' : 'Fawn';
    const base = h < 14 || h >= 340 ? 'red' : h < 42 ? (l < 0.45 ? 'brown' : 'orange') : h < 68 ? 'yellow' : h < 170 ? 'green' : h < 200 ? 'blue-green' : h < 258 ? 'blue' : h < 300 ? 'purple' : 'pink';
    const w = l < 0.27 && base !== 'brown' ? 'dark ' + base : l > 0.72 ? 'pale ' + base : base; return w[0].toUpperCase() + w.slice(1);
  }

  const FIBRES = {
    wool: { name: 'Wool' }, linen: { name: 'Linen' },
    cotton: { name: 'Cotton' }, silk: { name: 'Silk' }
  };

  /* Three ways to set a cloth. Everything is measured in widths of the space
     one warp thread has: `rowGap` is the space one row has, `warpWide` and
     `weftWide` are how wide the threads lie. */
  const SETS = {
    balanced: { rowGap: 1, warpWide: 1, weftWide: 1 },
    warp: { rowGap: 1.75, warpWide: 1.9, weftWide: 1.3 },
    weft: { rowGap: 0.46, warpWide: 0.62, weftWide: 0.92 }
  };

  const mod = (a, n) => ((a % n) + n) % n;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const gcd = (a, b) => b ? gcd(b, a % b) : a;
  const lcm = (a, b) => a / gcd(a, b) * b;

  /* ---------- making a draft ---------- */

  function maskOf(list) { let m = 0; for (const s of list) if (s > 0) m |= 1 << (s - 1); return m; }
  function listOf(mask) { const out = []; for (let i = 0; i < 31; i++) if (mask >> i & 1) out.push(i + 1); return out; }

  /* threading: shaft number for each warp thread (0 = not on a shaft)
     tieup: for each treadle, a bit mask of the shafts it lifts
     treadling: for each row, a bit mask of the treadles pressed */
  function makeDraft(o) {
    const d = {
      name: o.name || 'Untitled',
      shafts: o.shafts, treadles: o.treadles || o.tieup.length,
      threading: Array.from(o.threading),
      tieup: Array.from(o.tieup, t => Array.isArray(t) ? maskOf(t) : t),
      treadling: Array.from(o.treadling),
      palette: Array.from(o.palette || [dye('wool'), dye('indigo')]),
      warpColors: o.warpColors ? Array.from(o.warpColors) : null,
      weftColors: o.weftColors ? Array.from(o.weftColors) : null,
      warpThick: o.warpThick ? Array.from(o.warpThick) : null,
      weftThick: o.weftThick ? Array.from(o.weftThick) : null,
      fibre: o.fibre || 'wool',
      set: Object.assign({}, SETS.balanced, typeof o.set === 'string' ? SETS[o.set] : o.set || {}),
      perCm: o.perCm || 8
    };
    const W = d.threading.length, H = d.treadling.length;
    const fit = (arr, n, dflt) => Array.from({ length: n }, (_, i) => arr && arr.length ? arr[i % arr.length] : dflt);
    d.warpColors = fit(d.warpColors, W, 0);
    d.weftColors = fit(d.weftColors, H, Math.min(1, d.palette.length - 1));
    d.warpThick = fit(d.warpThick, W, 1);
    d.weftThick = fit(d.weftThick, H, 1);
    while (d.tieup.length < d.treadles) d.tieup.push(0);
    return d;
  }
  function cloneDraft(d) {
    const c = Object.assign({}, d);
    for (const k of ['threading', 'tieup', 'treadling', 'palette', 'warpColors', 'weftColors', 'warpThick', 'weftThick']) c[k] = d[k].slice();
    c.set = Object.assign({}, d.set);
    return c;
  }

  /* Which shafts are up when these treadles are pressed. */
  function lift(d, treadleMask) {
    let m = 0;
    for (let t = 0; t < d.treadles; t++) if (treadleMask >> t & 1) m |= d.tieup[t];
    return m;
  }

  /* The cloth: threading x tie-up x treadling, as weavers work it out by hand. */
  function drawdown(d) {
    const w = d.threading.length, h = d.treadling.length, up = new Uint8Array(w * h);
    for (let p = 0; p < h; p++) {
      const m = lift(d, d.treadling[p]);
      for (let e = 0; e < w; e++) {
        const s = d.threading[e];
        up[p * w + e] = s && (m >> (s - 1) & 1) ? 1 : 0;
      }
    }
    return { w, h, up };
  }

  /* The other side: left and right change places, and over becomes under. */
  function reverseSide(c) {
    const up = new Uint8Array(c.up.length);
    for (let p = 0; p < c.h; p++) for (let e = 0; e < c.w; e++) up[p * c.w + e] = 1 - c.up[p * c.w + (c.w - 1 - e)];
    return { w: c.w, h: c.h, up };
  }

  /* ---------- floats ---------- */

  /* Every run of one thread passing over (or under) others, on both sides.
     `repeats` treats the block as going on for ever in both directions. */
  function floats(c, repeats) {
    const wrap = repeats !== false;
    const all = [];
    function scan(n, get, cb) {
      let first = -1;
      if (wrap) {
        for (let i = 0; i < n; i++) if (get(i) !== get(mod(i - 1, n))) { first = i; break; }
        if (first < 0) { cb(0, Infinity, get(0)); return; }
      } else first = 0;
      let i = 0;
      while (i < n) {
        const a = wrap ? mod(first + i, n) : i, v = get(a);
        let L = 1;
        while (i + L < n && get(wrap ? mod(a + L, n) : a + L) === v) L++;
        cb(a, L, v); i += L;
      }
    }
    for (let e = 0; e < c.w; e++) scan(c.h, p => c.up[p * c.w + e], (a, L, v) => all.push({ kind: 'warp', side: v ? 'face' : 'back', thread: e, start: a, length: L }));
    for (let p = 0; p < c.h; p++) scan(c.w, e => c.up[p * c.w + e], (a, L, v) => all.push({ kind: 'weft', side: v ? 'back' : 'face', thread: p, start: a, length: L }));
    const best = (kind, side) => all.reduce((m, f) => (!kind || f.kind === kind) && (!side || f.side === side) && f.length > m ? f.length : m, 0);
    return { all, longest: best(), best };
  }

  /* ---------- does it hold together? ---------- */

  /* Clapham's test (Bull. London Math. Soc. 12, 1980). Sort the row sums up and
     the column sums down. A set of s weft threads and t warp threads can be
     lifted clean off exactly when E(s,t) = t(m-s) - C(t) + R(s) is 0. */
  function clapham(c) {
    const m = c.h, n = c.w, r = new Array(m).fill(0), k = new Array(n).fill(0);
    for (let p = 0; p < m; p++) for (let e = 0; e < n; e++) if (c.up[p * n + e]) { r[p]++; k[e]++; }
    r.sort((a, b) => a - b); k.sort((a, b) => b - a);
    let C = 0;
    for (let t = 0; t <= n; t++) {
      if (t) C += k[t - 1];
      let R = 0;
      for (let s = 0; s <= m; s++) {
        if (s) R += r[s - 1];
        if ((s === 0 && t === 0) || (s === m && t === n)) continue;
        if (t * (m - s) - C + R === 0) return false;
      }
    }
    return true;
  }

  /* The layers themselves, top first. If a thread is lifted, whatever lies over
     it must come too; following that rule both ways splits the threads into
     groups (strongly connected components), and each group is one layer. */
  function layers(c) {
    const { w, h, up } = c, N = w + h;                 // 0..w-1 warp, w.. weft
    const over = (a, b) => a < w ? up[(b - w) * w + a] === 1 : up[(a - w) * w + b] === 0; // does a lie over b
    // Tarjan without recursion; edges run from a thread to those lying over it.
    const idx = new Int32Array(N).fill(-1), low = new Int32Array(N), on = new Uint8Array(N), comp = new Int32Array(N).fill(-1);
    const st = [], groups = []; let id = 0;
    const range = a => a < w ? [w, N] : [0, w];
    for (let s = 0; s < N; s++) {
      if (idx[s] >= 0) continue;
      const work = [[s, range(s)[0]]]; idx[s] = low[s] = id++; st.push(s); on[s] = 1;
      while (work.length) {
        const f = work[work.length - 1], a = f[0], end = range(a)[1];
        let went = false;
        while (f[1] < end) {
          const b = f[1]++;
          if (!over(b, a)) continue;
          if (idx[b] < 0) { idx[b] = low[b] = id++; st.push(b); on[b] = 1; work.push([b, range(b)[0]]); went = true; break; }
          if (on[b] && idx[b] < low[a]) low[a] = idx[b];
        }
        if (went) continue;
        work.pop();
        if (work.length) { const q = work[work.length - 1][0]; if (low[a] < low[q]) low[q] = low[a]; }
        if (low[a] === idx[a]) {
          const g = { warp: [], weft: [] }; let b;
          do { b = st.pop(); on[b] = 0; comp[b] = groups.length; if (b < w) g.warp.push(b); else g.weft.push(b - w); } while (b !== a);
          g.warp.sort((x, y) => x - y); g.weft.sort((x, y) => x - y);
          groups.push(g);
        }
      }
    }
    return { groups, comp, holds: groups.length === 1 };
  }

  /* ---------- how a draft differs from another ---------- */

  function changedCells(a, b) {
    const A = drawdown(a), B = drawdown(b), out = [];
    if (A.w !== B.w || A.h !== B.h) return null;
    const pa = a.palette, pb = b.palette;
    let crossings = 0;
    const warp = new Set(), weft = new Set();
    for (let p = 0; p < A.h; p++) for (let e = 0; e < A.w; e++) {
      const i = p * A.w + e;
      if (A.up[i] !== B.up[i]) { out.push(i); crossings++; warp.add(e); weft.add(p); }
      else {
        const ca = A.up[i] ? pa[a.warpColors[e]] : pa[a.weftColors[p]], cb = B.up[i] ? pb[b.warpColors[e]] : pb[b.weftColors[p]];
        if (ca !== cb) out.push(i);
      }
    }
    return { cells: out, crossings, warp: warp.size, weft: weft.size };
  }

  /* ---------- changing a draft ---------- */

  const PARTS = {
    threading: ['threading', 'warpColors', 'warpThick'],
    treadling: ['treadling', 'weftColors', 'weftThick']
  };
  const mirrored = a => a.length < 2 ? a.slice() : a.concat(a.slice(1, -1).reverse());

  function editPart(d, part, how) {
    const c = cloneDraft(d);
    if (part === 'tieup') {
      if (how === 'mirror') { c.tieup = c.tieup.map((_, t) => t < d.treadles ? d.tieup[d.treadles - 1 - t] : 0); return c; }
      if (how === 'left' || how === 'right') {
        const n = d.shafts, full = n >= 31 ? 0x7fffffff : (1 << n) - 1;
        c.tieup = d.tieup.map(m => how === 'right' ? ((m << 1) | (m >> (n - 1))) & full : ((m >> 1) | ((m & 1) << (n - 1))) & full);
        return c;
      }
      if (how === 'swap') { const full = (1 << d.shafts) - 1; c.tieup = d.tieup.map(m => ~m & full); return c; }
      return c;
    }
    for (const k of PARTS[part]) {
      const a = d[k];
      if (how === 'mirror') c[k] = mirrored(a);
      else if (how === 'repeat') c[k] = a.concat(a);
      else if (how === 'left') c[k] = a.slice(1).concat(a[0]);
      else if (how === 'right') c[k] = [a[a.length - 1]].concat(a.slice(0, -1));
      else if (how === 'more') c[k] = a.concat(a[a.length - 1]);
      else if (how === 'fewer') c[k] = a.length > 1 ? a.slice(0, -1) : a.slice();
    }
    if (how === 'more') {
      if (part === 'threading') c.threading[c.threading.length - 1] = mod(d.threading[d.threading.length - 1], d.shafts) + 1;
      else {
        const last = d.treadling[d.treadling.length - 1], t = last ? 31 - Math.clz32(last) : -1;
        c.treadling[c.treadling.length - 1] = 1 << mod(t + 1, d.treadles);
      }
    }
    if (c.threading.length > MAX_THREADS || c.treadling.length > MAX_THREADS) return null;
    return c;
  }

  function straight(n, count) { return Array.from({ length: count || n }, (_, i) => i % n + 1); }
  function point(n) { return mirrored(straight(n)); }

  function setShafts(d, n) {
    n = clamp(n, 2, MAX_SHAFTS);
    const used = Math.max(0, ...d.threading);
    if (n < used) return { problem: `Shaft ${used} still holds ${count(d.threading.filter(s => s === used).length, 'warp thread')}. Move them to another shaft first.` };
    const c = cloneDraft(d); c.shafts = n;
    c.tieup = c.tieup.map(m => m & ((1 << n) - 1));
    return { draft: c };
  }
  function setTreadles(d, n) {
    n = clamp(n, 1, MAX_TREADLES);
    let used = 0; for (const m of d.treadling) used = Math.max(used, m ? 32 - Math.clz32(m) : 0);
    if (n < used) return { problem: `Treadle ${used} is still pressed in ${count(d.treadling.filter(m => m >> (used - 1) & 1).length, 'row')}. Change those rows first.` };
    const c = cloneDraft(d); c.treadles = n;
    c.tieup = Array.from({ length: n }, (_, t) => d.tieup[t] || 0);
    return { draft: c };
  }
  const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  /* Undo and redo by keeping whole drafts; they are small. */
  function History(first, limit) {
    let past = [], now = first, next = [];
    return {
      get now() { return now; },
      push(d) { past.push(now); if (past.length > (limit || 200)) past.shift(); now = d; next = []; return d; },
      replace(d) { now = d; return d; },
      undo() { if (!past.length) return null; next.push(now); now = past.pop(); return now; },
      redo() { if (!next.length) return null; past.push(now); now = next.pop(); return now; },
      reset(d) { past = []; next = []; now = d; return d; },
      get canUndo() { return past.length > 0; }, get canRedo() { return next.length > 0; }
    };
  }

  /* ---------- planning a piece ---------- */

  /* All lengths in centimetres. `shrink` is the share lost in weaving and
     washing, `waste` the warp that never becomes cloth. */
  function yarnPlan(d, o) {
    const perCm = o.perCm || d.perCm, rowsPerCm = o.rowsPerCm || perCm / avgRowGap(d);
    const k = 1 / (1 - clamp(o.shrink == null ? 0.1 : o.shrink, 0, 0.6));
    const W = d.threading.length, H = d.treadling.length;
    const wovenWidth = o.width * k, wovenLength = o.length * k;
    let ends = Math.max(1, Math.round(wovenWidth * perCm));
    if (o.wholeRepeats) ends = Math.max(1, Math.round(ends / W)) * W;
    const rows = Math.max(1, Math.round(wovenLength * rowsPerCm));
    const warpEach = wovenLength * (o.pieces || 1) + (o.waste == null ? 60 : o.waste);
    const byColour = d.palette.map(hex => ({ hex, warp: 0, weft: 0 }));
    for (let i = 0; i < ends; i++) byColour[d.warpColors[i % W]].warp += warpEach / 100;
    const rowLen = ends / perCm + 2;                    // a little to turn at each edge
    for (let p = 0; p < rows; p++) byColour[d.weftColors[p % H]].weft += rowLen * (o.pieces || 1) / 100;
    const warp = ends * warpEach / 100, weft = rows * rowLen * (o.pieces || 1) / 100;
    const merged = [];                                  // two threads of one colour come off one cone
    for (const c of byColour) { const m = merged.find(x => x.hex.toLowerCase() === c.hex.toLowerCase()); if (m) { m.warp += c.warp; m.weft += c.weft; } else merged.push(c); }
    return { ends, rows, repeats: ends / W, warpEach, warp, weft, total: warp + weft, widthOnLoom: ends / perCm, byColour: merged };
  }
  function avgRowGap(d) { return d.set.rowGap * d.weftThick.reduce((a, b) => a + b, 0) / d.weftThick.length; }

  /* ---------- WIF, the weavers' exchange format ---------- */

  const hexToRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const rgbToHex = c => '#' + c.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');

  function toWIF(d) {
    const L = [], sec = n => { L.push('', `[${n}]`); }, key = (k, v) => L.push(`${k}=${v}`);
    const W = d.threading.length, H = d.treadling.length;
    const unit = 1 / d.perCm, n4 = v => String(+v.toFixed(6));
    const thickW = d.warpThick.some(t => t !== 1), thickF = d.weftThick.some(t => t !== 1);
    L.push('[WIF]'); key('Version', '1.1'); key('Date', 'April 20, 1997'); key('Developers', 'wif@mhsoft.com'); key('Source Program', 'The loom'); key('Source Version', '1');
    sec('CONTENTS');
    for (const k of ['COLOR PALETTE', 'TEXT', 'WEAVING', 'WARP', 'WEFT', 'TIEUP', 'COLOR TABLE', 'THREADING', 'WARP COLORS', 'TREADLING', 'WEFT COLORS']) key(k, 'true');
    if (thickW) { key('WARP SPACING', 'true'); key('WARP THICKNESS', 'true'); }
    if (thickF) { key('WEFT SPACING', 'true'); key('WEFT THICKNESS', 'true'); }
    sec('COLOR PALETTE'); key('Entries', d.palette.length); key('Range', '0,255');
    sec('TEXT'); key('Title', d.name.replace(/[\r\n]+/g, ' '));
    sec('WEAVING'); key('Shafts', d.shafts); key('Treadles', d.treadles); key('Rising Shed', 'true');
    sec('WARP'); key('Threads', W); key('Color', d.warpColors[0] + 1); key('Units', 'Centimeters'); key('Spacing', n4(unit)); key('Thickness', n4(unit * d.set.warpWide));
    sec('WEFT'); key('Threads', H); key('Color', d.weftColors[0] + 1); key('Units', 'Centimeters'); key('Spacing', n4(unit * d.set.rowGap)); key('Thickness', n4(unit * d.set.weftWide));
    sec('TIEUP'); d.tieup.forEach((m, t) => { if (t < d.treadles) key(t + 1, listOf(m).join(',') || '0'); });
    sec('COLOR TABLE'); d.palette.forEach((h, i) => key(i + 1, hexToRgb(h).join(',')));
    sec('THREADING'); d.threading.forEach((s, i) => key(i + 1, s));
    sec('WARP COLORS'); d.warpColors.forEach((c, i) => key(i + 1, c + 1));
    if (thickW) { sec('WARP SPACING'); d.warpThick.forEach((t, i) => key(i + 1, n4(unit * t))); sec('WARP THICKNESS'); d.warpThick.forEach((t, i) => key(i + 1, n4(unit * d.set.warpWide * t))); }
    sec('TREADLING'); d.treadling.forEach((m, i) => key(i + 1, listOf(m).join(',') || '0'));
    sec('WEFT COLORS'); d.weftColors.forEach((c, i) => key(i + 1, c + 1));
    if (thickF) { sec('WEFT SPACING'); d.weftThick.forEach((t, i) => key(i + 1, n4(unit * d.set.rowGap * t))); sec('WEFT THICKNESS'); d.weftThick.forEach((t, i) => key(i + 1, n4(unit * d.set.weftWide * t))); }
    return L.join('\n') + '\n';
  }

  /* Reads what it can. Returns {draft, notes} or {problem}. */
  function fromWIF(text) {
    if (typeof text !== 'string' || !text.trim()) return { problem: 'There is nothing here yet. Paste the whole text of a WIF file, from [WIF] to the end.' };
    if (text.length > 4e6) return { problem: 'This text is far longer than any draft this loom can hold.' };
    const S = {}, notes = [];
    let cur = null, lines = 0;
    for (let raw of text.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/)) {
      const line = raw.trim();
      if (!line || line[0] === ';') continue;
      const h = line.match(/^\[\s*([^\]]+?)\s*\]?\s*(;.*)?$/);
      if (line[0] === '[' && h) { cur = h[1].toLowerCase().replace(/[\s_-]+/g, ' ').replace('tie up', 'tieup').replace('lift plan', 'liftplan').replace(/colour/g, 'color'); S[cur] = S[cur] || {}; continue; }
      if (!cur) continue;
      const q = line.match(/^([^=:]+?)\s*[=:]\s*(.*)$/);
      if (!q) continue;
      let v = q[2];
      if (cur !== 'text' && cur !== 'notes') v = v.replace(/;.*$/, '').trim();
      S[cur][q[1].trim().toLowerCase().replace(/\s+/g, ' ')] = v; lines++;
    }
    if (!lines || !(S.threading || S.weaving || S.wif)) return { problem: 'This does not read as a WIF file. A WIF file is plain text with parts such as [WEAVING], [THREADING] and [TIEUP].' };
    const ints = v => (String(v == null ? '' : v).match(/-?\d+/g) || []).map(Number);
    const num = v => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : null; };
    const bool = v => v == null ? null : /^(true|on|yes|1)$/i.test(String(v).trim());
    const sect = n => S[n] || {};
    const maxKey = o => Object.keys(o).reduce((m, k) => /^\d+$/.test(k) ? Math.max(m, +k) : m, 0);
    const maxVal = o => Object.keys(o).reduce((m, k) => /^\d+$/.test(k) ? Math.max(m, 0, ...ints(o[k])) : m, 0);

    const threading = sect('threading'), tie = sect('tieup'), tread = sect('treadling'), plan = sect('liftplan');
    if (!maxKey(threading)) return { problem: 'This file has no [THREADING] part, so there is no telling which shaft each warp thread hangs on.' };
    const useTie = maxKey(tie) > 0 && maxKey(tread) > 0;
    if (!useTie && !maxKey(plan)) return { problem: maxKey(tread) ? 'This file has a treadling but no [TIEUP] part, so the treadles are tied to nothing.' : 'This file has no [TREADLING] or [LIFTPLAN] part, so there are no rows to weave.' };

    const W = ints(sect('warp').threads)[0] || maxKey(threading), H = ints(sect('weft').threads)[0] || maxKey(useTie ? tread : plan);
    const shafts = Math.max(ints(sect('weaving').shafts)[0] || 0, maxVal(threading), useTie ? maxVal(tie) : maxVal(plan));
    if (shafts > MAX_SHAFTS) return { problem: `This draft needs ${shafts} shafts. This loom has ${MAX_SHAFTS}.` };
    if (W > MAX_THREADS || H > MAX_THREADS) {
      if (W > 20000 || H > 20000) return { problem: 'This draft is far larger than this loom can hold.' };
    }
    const w = Math.min(W, MAX_THREADS), h = Math.min(H, MAX_THREADS);
    if (w < W) notes.push(`The draft has ${W} warp threads. The first ${w} are kept.`);
    if (h < H) notes.push(`The draft has ${H} rows. The first ${h} are kept.`);

    let doubled = 0, loose = 0;
    const T = Array.from({ length: w }, (_, i) => {
      const a = ints(threading[i + 1]).filter(s => s > 0);
      if (a.length > 1) doubled++;
      if (!a.length) loose++;
      return a[0] || 0;
    });
    if (doubled) notes.push(`${count(doubled, 'warp thread')} hung on more than one shaft. Here each thread keeps its first shaft only.`);
    if (loose) notes.push(`${count(loose, 'warp thread')} ${loose === 1 ? 'is' : 'are'} on no shaft and will always lie under.`);

    let rising = bool(sect('weaving')['rising shed']);
    if (rising === null) { rising = true; notes.push('The file does not say whether treadles lift or lower the shafts. Lifting is assumed.'); }
    const full = (1 << shafts) - 1;
    let tieup, treadling, treadles;
    if (useTie) {
      treadles = Math.max(ints(sect('weaving').treadles)[0] || 0, maxVal(tread), maxKey(tie));
      if (treadles > MAX_TREADLES) {
        // Keep the treadles that are used, if they fit.
        const used = [...new Set([].concat(...Array.from({ length: h }, (_, i) => ints(tread[i + 1]).filter(t => t > 0))))].sort((a, b) => a - b);
        if (used.length > MAX_TREADLES) return { problem: `This draft presses ${used.length} different treadles. This loom has ${MAX_TREADLES}.` };
        const at = new Map(used.map((t, i) => [t, i]));
        tieup = used.map(t => maskOf(ints(tie[t]))); treadles = used.length;
        treadling = Array.from({ length: h }, (_, i) => ints(tread[i + 1]).filter(t => t > 0).reduce((m, t) => m | 1 << at.get(t), 0));
        notes.push('Treadles the rows never press were left out.');
      } else {
        tieup = Array.from({ length: treadles }, (_, t) => maskOf(ints(tie[t + 1])));
        treadling = Array.from({ length: h }, (_, i) => maskOf(ints(tread[i + 1])));
      }
      if (!rising) {
        // A sinking tie-up lowers its shafts; lifting all the others weaves the same cloth.
        const single = treadling.every(m => (m & (m - 1)) === 0);
        if (single) tieup = tieup.map(m => ~m & full);
        else {
          const lifts = treadling.map(m => { let s = 0; for (let t = 0; t < treadles; t++) if (m >> t & 1) s |= tieup[t]; return m ? ~s & full : 0; });
          const p = planToTreadles(lifts, shafts); tieup = p.tieup; treadling = p.treadling; treadles = p.tieup.length;
        }
        notes.push('The file is for a loom whose treadles lower the shafts. It has been turned round to lift them, and weaves the same cloth.');
      }
    } else {
      const lifts = Array.from({ length: h }, (_, i) => { const m = maskOf(ints(plan[i + 1])); return rising ? m : ~m & full; });
      const p = planToTreadles(lifts, shafts); tieup = p.tieup; treadling = p.treadling; treadles = tieup.length;
      notes.push(p.levers ? 'The file is a lift plan with many different lifts, so each treadle here lifts one shaft and several are pressed together.' : 'The file is a lift plan. Each different lift has been given its own treadle.');
      if (!rising) notes.push('Its shafts lower rather than lift. It has been turned round and weaves the same cloth.');
    }

    // colours
    const table = sect('color table'), range = ints(sect('color palette').range), lo = range.length > 1 ? range[0] : 0, hi = range.length > 1 && range[1] > range[0] ? range[1] : 255;
    const palette = [], where = new Map();
    const colour = v => {
      const a = ints(v); if (!a.length) return null;
      const n = a[0];
      if (where.has(n)) return where.get(n);
      let rgb = ints(table[n]);
      if (rgb.length < 3 && a.length >= 4) rgb = a.slice(1);
      if (rgb.length < 3) return null;
      const hex = rgbToHex(rgb.slice(0, 3).map(x => (x - lo) * 255 / (hi - lo)));
      let at = palette.indexOf(hex); if (at < 0) { at = palette.length; palette.push(hex); }
      where.set(n, at); return at;
    };
    let missing = 0;
    const colours = (part, dflt, n, fall) => {
      const o = sect(part), base = colour(dflt);
      return Array.from({ length: n }, (_, i) => { const c = o[i + 1] != null ? colour(o[i + 1]) : base; if (c != null) return c; missing++; return base != null ? base : fall; });
    };
    const wc = colours('warp colors', sect('warp').color, w, 'a'), fc = colours('weft colors', sect('weft').color, h, 'b');
    if (missing) {
      let light = -1, dark = -1;
      const put = hex => { let i = palette.indexOf(hex); if (i < 0) { i = palette.length; palette.push(hex); } return i; };
      for (let i = 0; i < w; i++) if (wc[i] === 'a') wc[i] = light < 0 ? light = put(dye('wool')) : light;
      for (let i = 0; i < h; i++) if (fc[i] === 'b') fc[i] = dark < 0 ? dark = put(dye('indigo')) : dark;
      if (light >= 0 || dark >= 0) notes.push('Some threads had no colour in the file. They are shown in undyed wool and indigo.');
    }

    // spacing gives the set; thickness is used only if there is no spacing
    const unitCm = u => /inch/i.test(u || '') ? 2.54 : /deci/i.test(u || '') ? 2.54 / 720 : 1;
    const uw = unitCm(sect('warp').units), uf = unitCm(sect('weft').units);
    const rel = (spacing, thick, base, n) => {
      const o = maxKey(sect(spacing)) ? sect(spacing) : sect(thick);
      const a = Array.from({ length: n }, (_, i) => num(o[i + 1]) || base || 1), mean = median(a);
      return a.map(v => +clamp(v / mean, 0.12, 8).toFixed(3));
    };
    const ws = num(sect('warp').spacing), fs = num(sect('weft').spacing);
    const wt = num(sect('warp').thickness), ft = num(sect('weft').thickness);
    const perCm = ws ? clamp(1 / (ws * uw), 1, 60) : 8;
    const set = Object.assign({}, SETS.balanced);
    if (ws && fs) set.rowGap = clamp(fs * uf / (ws * uw), 0.2, 3);
    set.warpWide = ws && wt ? clamp(wt / ws, 0.5, 2.4) : 1;
    set.weftWide = ws && fs ? clamp((ft ? ft * uf : fs * uf) / (ws * uw), 0.2, 3) : 1;

    const title = (sect('text').title || '').trim();
    const draft = makeDraft({
      name: title && title !== '?' ? title.slice(0, 60) : 'From a WIF file', shafts: Math.max(2, shafts), treadles, threading: T, tieup, treadling, palette, warpColors: wc, weftColors: fc,
      warpThick: rel('warp spacing', 'warp thickness', ws || wt, w), weftThick: rel('weft spacing', 'weft thickness', fs || ft, h), perCm: +perCm.toFixed(2), set
    });
    return { draft, notes };
  }
  function median(a) { const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1] || 1; }

  /* Give each different lift its own treadle, or fall back to one lever a shaft. */
  function planToTreadles(lifts, shafts) {
    const kinds = [];
    for (const m of lifts) if (m && !kinds.includes(m)) kinds.push(m);
    if (kinds.length <= MAX_TREADLES) return { tieup: kinds.length ? kinds : [0], treadling: lifts.map(m => m ? 1 << kinds.indexOf(m) : 0), levers: false };
    return { tieup: Array.from({ length: shafts }, (_, i) => 1 << i), treadling: lifts.slice(), levers: true };
  }

  /* ---------- rows woven by hand ---------- */

  /* Which key presses which treadle: 1 to 9, then 0, then the letters after it. */
  const KEYS = '1234567890qwerty';

  /* What to do next, in plain words. o: {touch, own: {pressed, drafted}} where
     `own` is the row just woven, if it was not the one the draft had there. */
  function nextRow(n, treadles, o) {
    o = o || {}; const t = listOf(treadles), and = a => a.length < 2 ? String(a[0]) : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1], keys = t.map(i => KEYS[i - 1].toUpperCase());
    if (o.own) { const say = m => { const l = listOf(m); return l.length ? and(l) : 'nothing'; }; return `You pressed ${say(o.own.pressed)} where the draft has ${say(o.own.drafted)}. Row ${n} is next: press ${t.length ? and(t) : 'nothing'}, or go your own way.`; }
    if (!t.length) return `Row ${n} is next. It needs no treadle, so choose Weave the next row.`;
    if (t.length > 3) return `Row ${n} is next. It needs ${t.length} treadles at once, so choose Weave the next row.`;
    if (t.length > 1) return `Row ${n} is next: press treadles ${and(t)} together${o.touch ? '' : `, or hold the keys ${and(keys)}`}.`;
    return `Row ${n} is next: press treadle ${t[0]}.${o.touch ? '' : t[0] < 10 ? ' The number keys work too.' : ` The ${keys[0]} key works too.`}`;
  }

  /* Rows as short lists, to be kept between visits, and back again. Anything
     that does not fit the draft gives null. */
  const threadingKey = d => [d.shafts, d.threading.join('.'), d.warpColors.map(i => d.palette[i]).join('')].join('|');
  function packRows(d, rows, o) { return Object.assign({ key: threadingKey(d), rows: rows.map(r => [r.treadles, r.lift, r.hex, r.thick, r.mine ? 1 : 0, r.own ? 1 : 0]) }, o); }
  function readRows(d, kept) {
    if (!kept || !Array.isArray(kept.rows) || kept.rows.length > 600 || kept.key !== threadingKey(d)) return null;
    const whole = v => Number.isInteger(v) && v >= 0, good = r => Array.isArray(r) && whole(r[0]) && whole(r[1]) && r[1] < 2 ** d.shafts && r[0] < 2 ** MAX_TREADLES && /^#[0-9a-f]{6}$/i.test(r[2]) && r[3] > 0 && r[3] < 20;
    if (!kept.rows.every(good) || !whole(kept.dropped)) return null;
    return { rows: kept.rows.map(r => ({ treadles: r[0], lift: r[1], hex: r[2], thick: r[3], mine: !!r[4], own: !!r[5] })), dropped: kept.dropped, side: kept.side === 1 ? 1 : -1 };
  }

  const api = { colourName, KEYS, nextRow, packRows, readRows,
    MAX_SHAFTS, MAX_TREADLES, MAX_THREADS, DYES, FIBRES, SETS, dye, mod, clamp, lcm, gcd, maskOf, listOf, count,
    makeDraft, cloneDraft, lift, drawdown, reverseSide, floats, clapham, layers, changedCells, editPart, mirrored, straight, point,
    setShafts, setTreadles, History, yarnPlan, avgRowGap, toWIF, fromWIF, planToTreadles, hexToRgb, rgbToHex
  };
  root.Draft = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
