/* Atlas of nowhere: the page. Grows a world in a worker, shows the land while
   it forms, then lets you move over the map and through its thousand years. */
(function () {
  'use strict';
  const A = window.ATLAS, $ = (id) => document.getElementById(id), { clamp, lerp, TAU } = A.core, h = A.stories.h;
  const FIRST = 'quill';
  const WORDS = 'heron lantern salt moss ember thistle anchor marrow pewter juniper cinder oyster bramble kettle raven sorrel tallow umber willow yarrow amber beacon clover driftwood elder fathom gannet harbour indigo jackdaw kelp larch mistral nettle otter plover quartz rowan sable teasel vesper wren zephyr almanac bobbin candle dovetail eelgrass furrow gimbal hazel inkwell jetsam kestrel limpet mallow narwhal orchard parsnip rudder saffron tinder undertow velvet walnut yonder basalt copper damson errand fennel gable hollow iris jasper knot loam marigold nutmeg oxbow pebble quiver ripple siskin tidemark upland verdigris whistle yeoman acorn biscuit cobble dormouse estuary flint gosling hearth island jigsaw kiln lichen meadow north oatmeal puddle quince russet spindle thimble urchin vinegar wicker yawl zither'.split(' ');
  const calm = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const sheet = $('sheet'), ctx = sheet.getContext('2d'), page = $('page'), slider = $('year'), SEA = `rgb(${A.art.SEA})`;
  const make = (w, hh) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; };

  let W = null, S = null, N = null, K = null, tale = null, landBox = null, size = { w: 0, h: 0 }, dpr = 1, inset = { t: 0, r: 0, b: 0, l: 0 }, narrow = false;
  const view = { x: 650, y: 500, s: 0.5 }; let fly = null, glide = null, zoomTo = null, home = { x: 650, y: 500, s: 0.8 };
  let year = 0, playing = null, pick0 = null, chosen = null, ring = 0;

  /* ================= growing a world ================= */
  const LOGIC = ['core', 'land', 'tongue', 'places', 'chronicle', 'history', 'world'];
  let job = 0, worker = null, grow = null; // grow: what has arrived so far for the world being made
  const GROUND = ['seed', 'mesh', 'z', 'surf', 'sea', 'flow', 'rivers', 'riverOf', 'lakes', 'lakeOf', 'slope', 'biome', 'temp', 'rain', 'wood', 'shore', 'peakM', 'volcano'];

  function startWorker() {
    try {
      const src = 'self.ATLAS={};' + window.ATLAS_PARTS.filter((f) => LOGIC.includes(f.name)).map((f) => '(' + f.toString() + ')(self.ATLAS);').join('\n') + `
        const GROUND=${JSON.stringify(GROUND)};
        onmessage=function(e){const id=e.data.id,g=ATLAS.world.grow(e.data.word);let s,mesh=false;
          for(;;){s=g.next();if(s.done)break;const v=s.value;
            if(v.stage==='land'){if(!mesh){postMessage({id,k:'mesh',mesh:v.mesh});mesh=true;}const z=Float32Array.from(v.z),sea=Uint8Array.from(v.sea);postMessage({id,k:'land',z,sea,it:v.it,of:v.of},[z.buffer,sea.buffer]);}
            else if(v.stage==='ground'){const o={};GROUND.forEach(function(k){o[k]=v.w[k];});postMessage({id,k:'ground',w:o});}
            else postMessage({id,k:v.stage,year:v.year,towns:v.towns});}
          postMessage({id,k:'done',w:s.value});};`;
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      try {
        const w = new Worker(url);
        w.onmessage = (e) => got(e.data);
        w.onerror = (e) => {
          e.preventDefault();
          if (worker !== w) return;
          w.terminate();
          worker = false;
          if (grow && !grow.done) inSlices();
        };
        return w;
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch (e) { return false; }
  }
  function inSlices() { const id = grow.id, g = A.world.grow(grow.word); let mesh = false; grow.step = () => { const s = g.next(); if (grow.id !== id) return false; if (s.done) { got({ id, k: 'done', w: s.value }); grow.step = null; return false; } const v = s.value; if (v.stage === 'land') { if (!mesh) { mesh = true; got({ id, k: 'mesh', mesh: v.mesh }); } got({ id, k: 'land', z: Float32Array.from(v.z), sea: Uint8Array.from(v.sea), it: v.it, of: v.of }); } else if (v.stage === 'ground') got({ id, k: 'ground', w: Object.assign({}, v.w) }); else got({ id, k: v.stage, year: v.year, towns: v.towns }); return true; }; tick(); }

  function begin(word) {
    word = A.world.clean(word); stop(); job++; const old = grow; grow = { id: job, word, frames: [], shown: -1, when: 0, say: '', first: !old };
    $('word').value = word; $('name').textContent = 'Growing'; $('meaning').textContent = `A world from the word \u201c${word}\u201d`; document.title = 'Atlas of nowhere'; tip(null); chosen = null; pick0 = null; zoomTo = fly = glide = null;
    try { const h = '#' + encodeURIComponent(word); if (location.hash !== h) history[W ? 'pushState' : 'replaceState'](null, '', h); } catch (e) { /* not allowed in some frames */ }
    page.textContent = ''; page.append(h('div', { class: 'busy' }, h('h2', {}, 'The sea floor is rising'), h('p', { id: 'said', role: 'status' }, 'Laying out the sheet.'), h('div', { class: 'bar' }, h('i', { id: 'did' })))); page.scrollTop = 0; slider.disabled = $('play').disabled = true; year = 0; shownYear = -1; slider.value = 0; setYearText(0); ticks();
    if (worker && old && !old.done) { worker.terminate(); worker = null; }
    if (worker === null) worker = startWorker(); if (worker) worker.postMessage({ id: job, word }); else inSlices(); tick();
  }
  const said = (t, p) => { const a = $('said'), b = $('did'); if (a) a.textContent = t; if (b) b.style.width = Math.round(p * 100) + '%'; };
  function got(m) {
    if (!grow || m.id !== grow.id) return; const G = grow;
    if (m.k === 'mesh') { G.mesh = m.mesh; }
    else if (m.k === 'land') G.frames.push(m);
    else if (m.k === 'ground') { G.ground = m.w; }
    else if (m.k === 'names') G.say = 'Naming the rivers and the hills.';
    else if (m.k === 'history') { G.say = `Year ${m.year}. ${m.towns ? m.towns + ' towns so far.' : 'Nobody has landed yet.'}`; G.part = 0.45 + m.year / 1000 * 0.5; }
    else if (m.k === 'done') { G.done = m.w; }
    tick();
  }
  // the growing itself, a piece per frame
  function growing(now) {
    const G = grow; if (!G || G.over) return false; let busy = false;
    if (G.step) { G.step(); busy = true; }
    if (G.mesh && !G.grid) { G.grid = A.art.rasterMap(G.mesh, 0.5); G.pic = make(G.grid.W, G.grid.H); G.img = G.pic.getContext('2d').createImageData(G.grid.W, G.grid.H); G.H = new Float32Array(G.grid.W * G.grid.H); const f = whole(); if (G.first) Object.assign(view, f); else flyTo(f.x, f.y, f.s, 500); return true; }
    if (G.grid && G.shown < G.frames.length - 1) {
      busy = true; if (now - G.when > (calm.matches ? 0 : 42)) { G.when = now; G.shown = calm.matches ? G.frames.length - 1 : G.shown + 1; const q = G.frames[G.shown]; A.art.formingPicture(G.mesh, G.grid, q.z, q.sea, G.H, G.img); G.pic.getContext('2d').putImageData(G.img, 0, 0); G.up = true; const e = $('did') && document.querySelector('.busy h2'); if (e && G.shown > 1) e.textContent = 'Rain is cutting the valleys'; said(`${Math.round(q.it / q.of * 100)}% of the rain has fallen.`, q.it / q.of * 0.42); }
      return true;
    }
    if (G.ground && !G.prep && !G.S) { G.prep = A.art.prepare(G.ground, make, G.grid); }
    if (G.prep) { const s = G.prep.next(); if (s.done) { G.S = s.value; G.prep = null; } busy = true; }
    if (G.say) said(G.say, G.part || 0.44);
    if (G.done && G.S && !G.prep) { G.over = true; open(G); busy = true; }
    return busy || !G.over;
  }

  function open(G) {
    const w = G.done; W = w; S = G.S; S.w = w; S.sites = w.history.towns.map((t) => ({ x: t.x, y: t.y })); S.levels = {}; N = A.paint.network(w); K = A.when.keeper(w); tiles.clear(); under = G.pic; underFade = 1; over = null; overOld = null; task = null; warm = null;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const m = w.mesh; for (let i = 0; i < m.n; i++) if (!w.sea[i]) { x0 = Math.min(x0, m.x[i]); x1 = Math.max(x1, m.x[i]); y0 = Math.min(y0, m.y[i]); y1 = Math.max(y1, m.y[i]); } landBox = [x0 - 14, y0 - 22, x1 + 14, y1 + 14];
    tale = A.stories.make(w, { open: show, go: goTo, year: (y) => { if (y !== undefined) { stop(); setYear(y); } return Math.round(year); } });
    $('name').textContent = w.name.text; $('meaning').textContent = `\u201c${w.name.gloss}\u201d, in the tongue of the ${w.peoples[w.name.tongue].name.text}`; document.title = 'Atlas of nowhere'; sheet.setAttribute('aria-label', `Map of ${w.name.text}. Drag to move, scroll or pinch to zoom, click a name for its story. Arrow keys move, plus and minus zoom.`);
    slider.disabled = $('play').disabled = false; layoutPage(); rose(); fillChronicle(); trail.length = 0; const at = restYear(w); setYear(0);
    flyTo(home.x, home.y, home.s, 900); if (calm.matches) setYear(at); else playing = { rate: at / 5.2, till: at, opening: true }; playLook(); tick();
  }
  // rest at a year with plenty going on: many realms, and something large that has just happened
  function restYear(w) { const H = w.history; let best = 1000, bs = -1; for (const e of H.events) if (e.main && e.w > 2 && e.year > 520 && e.year < 960) { const n = H.realms.filter((R) => A.when.alive(R, e.year)).length, s = n + (['war', 'fall', 'rise', 'plague'].includes(e.kind) ? 2 : 0) + (H.wars.some((q) => q.from <= e.year && (q.end === null || q.end >= e.year)) ? 1.5 : 0) + e.year / 900; if (s > bs) { bs = s; best = e.year; } } return best; }

  /* ================= the view ================= */
  function whole() { const w = size.w - inset.l - inset.r, hh = size.h - inset.t - inset.b, s = Math.min(w / 1240, hh / 940); return { x: 650 + (inset.r - inset.l) / 2 / s, y: 500 + (inset.b - inset.t) / 2 / s, s }; }
  function fit() { const [x0, y0, x1, y1] = landBox || [200, 150, 1100, 850], p = narrow ? 18 : 34, w = size.w - inset.l - inset.r - 2 * p, hh = size.h - inset.t - inset.b - 2 * p, s = clamp(Math.min(w / (x1 - x0), hh / (y1 - y0)), 0.16, 2.2); return { x: (x0 + x1) / 2 + (inset.r - inset.l) / 2 / s, y: (y0 + y1) / 2 + (inset.b - inset.t) / 2 / s, s }; }
  const hold = (v) => { v.s = clamp(v.s, home.s * 0.72, 11); v.x = clamp(v.x, 0, 1300); v.y = clamp(v.y, 0, 1000); return v; };
  const sx = (x) => (x - view.x) * view.s + size.w / 2, sy = (y) => (y - view.y) * view.s + size.h / 2;
  const goal = () => (fly ? fly.b : zoomTo ? { x: view.x, y: view.y, s: zoomTo.s } : view), step = (s) => clamp(Math.round(2 * Math.log2(s)), -5, 7);
  function flyTo(x, y, s, ms) {
    const b = hold({ x, y, s }), a = { x: view.x, y: view.y, s: view.s }, d = Math.hypot(b.x - a.x, b.y - a.y) * Math.min(a.s, b.s) / Math.max(200, size.w), r = Math.abs(Math.log(b.s / a.s)); glide = zoomTo = null; if (calm.matches || (d < 0.002 && r < 0.004)) { Object.assign(view, b); fly = null; moved(); return tick(); }
    fly = { a, b, t: 0, ms: ms || clamp(420 + d * 520 + r * 260, 420, 1500), dip: clamp((d - 0.9) * 0.3, 0, 0.55) }; tick();
  }
  function zoomBy(f, px, py, smooth) { fly = glide = null; const s0 = zoomTo ? zoomTo.s : view.s, s = clamp(s0 * f, home.s * 0.72, 11); if (!smooth || calm.matches) { zoomAt(s, px, py); zoomTo = null; } else zoomTo = { s, px, py }; tick(); }
  function zoomAt(s, px, py) { const x = view.x + (px - size.w / 2) / view.s, y = view.y + (py - size.h / 2) / view.s; view.s = s; view.x = x - (px - size.w / 2) / s; view.y = y - (py - size.h / 2) / s; hold(view); moved(); }
  function moved() { scaleBar(); }

  /* ================= tiles ================= */
  const Z = 256, tiles = new Map(); let aux = null, under = null, underFade = 0, warm = null, born = 0;
  const tkey = (L, x, y) => L + '/' + x + '/' + y;
  function wanted(v, L, pad) { const k = Math.pow(2, L / 2), t = Z / k, x0 = Math.floor((v.x - size.w / 2 / v.s) / t - pad), x1 = Math.floor((v.x + size.w / 2 / v.s) / t + pad), y0 = Math.floor((v.y - size.h / 2 / v.s) / t - pad), y1 = Math.floor((v.y + size.h / 2 / v.s) / t + pad), a = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) a.push([x, y]); return { a, t }; }
  function tileWork(v, pad) { // draw one missing tile, nearest the middle first
    const L = step(v.s); if (!S.levels[L]) { if (!warm || warm.L !== L) warm = { L, g: A.art.levelSteps(S, L) }; if (warm.g.next().done) warm = null; return true; }
    const { a, t } = wanted(v, L, pad); let best = null, bd = 1e18; for (const [x, y] of a) { if (tiles.has(tkey(L, x, y))) continue; const d = ((x + 0.5) * t - v.x) ** 2 + ((y + 0.5) * t - v.y) ** 2; if (d < bd) { bd = d; best = [x, y]; } }
    if (!best) return false; const n = Math.ceil(Z * dpr); if (!aux || aux.width !== n) aux = make(n, n); const c = make(n, n); A.art.drawTile(S, c.getContext('2d'), L, best[0], best[1], Z, dpr, aux); tiles.set(tkey(L, best[0], best[1]), { c, L, x: best[0], y: best[1], born: performance.now(), used: ++born });
    const most = Math.max(90, a.length * 3); if (tiles.size > most) { const old = [...tiles].sort((p, q) => p[1].used - q[1].used); for (let i = 0; i < old.length - most; i++) tiles.delete(old[i][0]); } return true;
  }
  function drawTiles(now) {
    const L = step(view.s), { a, t } = wanted(view, L, 0); let whole1 = true, fading = false; const list = [];
    for (const [x, y] of a) { const q = tiles.get(tkey(L, x, y)); if (!q) { whole1 = false; continue; } q.used = ++born; const f = calm.matches ? 1 : clamp((now - q.born) / 260, 0, 1); if (f < 1) { whole1 = false; fading = true; } list.push([q, f, t]); }
    const paintTile = (q, f, t2) => { const x0 = Math.round(sx(q.x * t2) * dpr), y0 = Math.round(sy(q.y * t2) * dpr), x1 = Math.round(sx((q.x + 1) * t2) * dpr), y1 = Math.round(sy((q.y + 1) * t2) * dpr); if (x1 < 0 || y1 < 0 || x0 > sheet.width || y0 > sheet.height) return; ctx.globalAlpha = f; ctx.drawImage(q.c, x0, y0, x1 - x0, y1 - y0); };
    if (!whole1) { // other steps stand in until this one is drawn
      if (under && underFade > 0) { const m = 1300, n = 1000; ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = true; ctx.drawImage(under, sx(0) * dpr, sy(0) * dpr, m * view.s * dpr, n * view.s * dpr); }
      const other = []; for (const q of tiles.values()) if (q.L !== L) other.push(q); other.sort((p, q) => Math.abs(q.L - L) - Math.abs(p.L - L) || p.L - q.L); for (const q of other) paintTile(q, 1, Z / Math.pow(2, q.L / 2));
    }
    for (const [q, f, t2] of list) paintTile(q, f, t2); ctx.globalAlpha = 1; return fading;
  }

  /* ================= the layer that changes with the year ================= */
  let over = null, overOld = null, task = null, inkV = 0, lastTask = 0; const spare = [];
  const MARGIN = 0.13;
  function stale(v) { // does the current layer still serve this view and year?
    if (!over) return true; const y = Math.floor(year); if (over.year !== y || over.L !== step(v.s) || over.ink !== inkV) return true;
    const x0 = v.x - size.w / 2 / v.s, y0 = v.y - size.h / 2 / v.s, x1 = x0 + size.w / v.s, y1 = y0 + size.h / v.s, e = 0.5 / v.s; if (x0 < over.v.x - e || y0 < over.v.y - e || x1 > over.v.x + over.w / over.v.s + e || y1 > over.v.y + over.h / over.v.s + e) return true;
    return !zoomTo && !touching && Math.abs(Math.log(over.v.s / v.s)) > 0.004 && !playing;
  }
  function overWork(now) {
    const v = goal();
    if (!task) { if (!stale(v)) return false; if (playing && over && now - lastTask < 85) return true; lastTask = now; const y = Math.floor(year); task = { at: 0, year: y, L: step(v.s), ink: inkV, w: size.w * (1 + 2 * MARGIN), h: size.h * (1 + 2 * MARGIN), v: { s: v.s, x: v.x - size.w * (0.5 + MARGIN) / v.s, y: v.y - size.h * (0.5 + MARGIN) / v.s } }; }
    const T = task, same = over && over.year === T.year;
    if (T.at === 0) { T.at = 1; if (same) { T.lands = over.lands; T.regs = over.regs; } else { T.lands = A.when.lands(W, K, T.year); T.regs = A.paint.regions(W, T.lands); return true; } }
    if (T.at === 1) { T.at = 2; if (same && over.L === T.L && over.ink === T.ink) T.plan = over.plan; else { const keep = {}; if (over && over.L === T.L) for (const l of over.plan.labels) if (l.slot !== undefined) keep[l.id] = l.slot; T.plan = A.labels.layout(W, T.L, Object.assign({ year: T.year, realms: T.lands, keep }, T.L <= step(home.s) ? sheetEdge() : null)); return true; } }
    const cw = Math.ceil(T.w * dpr), ch = Math.ceil(T.h * dpr);
    if (T.at === 2) { T.at = 3; const pair = spare.pop() || [make(cw, ch), make(cw, ch)]; for (const c of pair) if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; } [T.wash, T.top] = pair; A.paint.drawRealms(T.wash.getContext('2d'), S, T.regs, T.v, dpr); return true; }
    A.paint.drawOver(T.top.getContext('2d'), S, N, T.plan, T.year, T.v, dpr, { regs: T.regs }); task = null; if (overOld) spare.push([overOld.wash, overOld.top]); overOld = over; over = T; T.born = performance.now(); T.fade = calm.matches || !overOld ? (overOld ? 0 : 400) : overOld.L !== T.L ? 240 : playing ? 90 : overOld.year !== T.year ? 200 : 0; T.swap = overOld && overOld.L !== T.L; if (spare.length > 2) spare.length = 2; return true;
  }
  function sheetEdge() { const x0 = home.x - (size.w / 2 - inset.l) / home.s, y0 = home.y - (size.h / 2 - inset.t) / home.s, x1 = home.x + size.w / 2 / home.s, y1 = home.y + size.h / 2 / home.s, ox = home.x - size.w / 2 / home.s, oy = home.y - size.h / 2 / home.s, out = { frame: [x0, y0, x1, y1] }; { const b = $('map').getBoundingClientRect(); out.block = ['plaque', 'tools', 'scale'].map((k) => { const r = $(k).getBoundingClientRect(); return [ox + (r.left - b.left - 8) / home.s, oy + (r.top - b.top - 8) / home.s, ox + (r.right - b.left + 8) / home.s, oy + (r.bottom - b.top + 8) / home.s]; }); } return out; }
  function drawOver(now) {
    if (!over) return false; const put = (o, f) => { if (f <= 0) return; const k = view.s / o.v.s * dpr / dpr, x = sx(o.v.x) * dpr, y = sy(o.v.y) * dpr, w = o.w * dpr * k, hh = o.h * dpr * k; ctx.globalAlpha = f; ctx.globalCompositeOperation = 'multiply'; const same = Math.abs(k - 1) < 0.0005, X = same ? Math.round(x) : x, Y = same ? Math.round(y) : y; if (same) { ctx.drawImage(o.wash, X, Y); ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(o.top, X, Y); } else { ctx.drawImage(o.wash, X, Y, w, hh); ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(o.top, X, Y, w, hh); } ctx.globalAlpha = 1; };
    const f = over.fade ? clamp((now - over.born) / over.fade, 0, 1) : 1; if (overOld && f < 1) put(overOld, over.swap ? 1 - f : 1); put(over, f); if (f >= 1 && overOld) { spare.push([overOld.wash, overOld.top]); overOld = null; } return f < 1;
  }

  /* ================= one frame ================= */
  let raf = 0, last = 0, touching = false;
  function tick() { if (!raf) raf = requestAnimationFrame(frame); }
  function frame(now) {
    raf = 0; const dt = Math.min(60, now - (last || now)); last = now; let live = false;
    if (fly) { fly.t = Math.min(1, fly.t + dt / fly.ms); const u = fly.t, e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(2 - 2 * u, 3) / 2, a = fly.a, b = fly.b, s = Math.exp(lerp(Math.log(a.s), Math.log(b.s), e)) * (1 - fly.dip * Math.sin(Math.PI * e)); const k = Math.abs(b.s / a.s - 1) < 0.01 ? e : (1 - Math.pow(a.s / b.s, e)) / (1 - a.s / b.s); view.x = lerp(a.x, b.x, fly.dip ? e : k); view.y = lerp(a.y, b.y, fly.dip ? e : k); view.s = s; if (u >= 1) { Object.assign(view, b); fly = null; } moved(); live = true; }
    if (glide) { view.x -= glide.x * dt / view.s; view.y -= glide.y * dt / view.s; const d = Math.exp(-dt / 260); glide.x *= d; glide.y *= d; hold(view); if (Math.hypot(glide.x, glide.y) < 0.02) glide = null; live = true; }
    if (zoomTo) { const s = Math.exp(lerp(Math.log(view.s), Math.log(zoomTo.s), 1 - Math.exp(-dt / 70))); const end = Math.abs(Math.log(zoomTo.s / s)) < 0.003; zoomAt(end ? zoomTo.s : s, zoomTo.px, zoomTo.py); if (end) zoomTo = null; live = true; }
    if (playing) { const y = Math.min(playing.till, year + dt / 1000 * playing.rate); setYear(y, true); if (y >= playing.till) stop(); live = true; }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.fillStyle = SEA; ctx.fillRect(0, 0, sheet.width, sheet.height); const G = grow;
    if (G && !G.over) { if (G.up) { ctx.imageSmoothingEnabled = true; ctx.drawImage(G.pic, sx(0) * dpr, sy(0) * dpr, 1300 * view.s * dpr, 1000 * view.s * dpr); } }
    else if (W) { if (drawTiles(now)) live = true; if (drawOver(now)) live = true; if (marks(now)) live = true; }
    // then spend what is left of the frame on work that is waiting
    const t0 = performance.now(); let more = false;
    if (G && !G.over) more = growing(now); else if (W) for (;;) { more = overWork(now) && (task || !playing); if (!more) more = tileWork(goal(), 0); if (!more && !live) more = tileWork(goal(), 0.35); if (!more || performance.now() - t0 > 7) break; }
    if (live || more || (playing && !document.hidden)) tick();
  }

  /* ================= marks: what is going on this year, and what was chosen ================= */
  const SIGN = { war: 0, take: 0, crush: 0, balk: 0, held: 0, held2: 0, fell: 0, fall: 0, plague: 1, spread: 1, famine: 1, eruption: 2, fire: 2, flood: 3, storm: 3, pirate: 3, quake: 4, rise: 5, free: 5, union: 5, strike: 6, minetown: 6 };
  function sign(k, x, y, r) {
    const g = ctx; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = k === 1 ? '#14263b' : '#f5d547'; g.fill(); g.lineWidth = r * 0.13; g.strokeStyle = '#14263b'; g.stroke(); g.lineCap = g.lineJoin = 'round'; g.lineWidth = r * 0.2; const u = r * 0.56; g.beginPath();
    if (k === 0) { g.moveTo(x - u, y - u); g.lineTo(x + u, y + u); g.moveTo(x + u, y - u); g.lineTo(x - u, y + u); g.moveTo(x - u, y + u * 0.35); g.lineTo(x - u * 0.35, y + u); g.moveTo(x + u, y + u * 0.35); g.lineTo(x + u * 0.35, y + u); g.stroke(); }
    else if (k === 1) { g.fillStyle = '#f3f6ef'; g.arc(x, y - u * 0.2, u * 0.86, 0, TAU); g.rect(x - u * 0.46, y + u * 0.3, u * 0.92, u * 0.66); g.fill(); g.fillStyle = '#14263b'; g.beginPath(); g.arc(x - u * 0.34, y - u * 0.14, u * 0.24, 0, TAU); g.arc(x + u * 0.34, y - u * 0.14, u * 0.24, 0, TAU); g.fill(); }
    else if (k === 2) { g.moveTo(x, y + u); g.bezierCurveTo(x - u * 1.5, y + u * 0.6, x - u * 0.6, y - u * 0.3, x - u * 0.1, y - u * 1.15); g.bezierCurveTo(x + u * 0.1, y - u * 0.4, x + u * 1.5, y + u * 0.2, x, y + u); g.fillStyle = '#d8432b'; g.fill(); g.lineWidth = r * 0.1; g.stroke(); }
    else if (k === 3) { for (const d of [-0.5, 0.1, 0.7]) { g.moveTo(x - u, y + d * u); g.quadraticCurveTo(x - u * 0.5, y + (d - 0.55) * u, x, y + d * u); g.quadraticCurveTo(x + u * 0.5, y + (d + 0.55) * u, x + u, y + d * u); } g.strokeStyle = '#17597a'; g.stroke(); }
    else if (k === 4) { g.moveTo(x - u * 0.2, y - u * 1.1); g.lineTo(x + u * 0.35, y - u * 0.3); g.lineTo(x - u * 0.35, y + u * 0.2); g.lineTo(x + u * 0.25, y + u * 1.1); g.stroke(); }
    else if (k === 5) { g.moveTo(x - u, y + u * 0.7); g.lineTo(x - u, y - u * 0.5); g.lineTo(x - u * 0.45, y + u * 0.1); g.lineTo(x, y - u * 0.8); g.lineTo(x + u * 0.45, y + u * 0.1); g.lineTo(x + u, y - u * 0.5); g.lineTo(x + u, y + u * 0.7); g.closePath(); g.fillStyle = '#d8432b'; g.fill(); g.lineWidth = r * 0.12; g.stroke(); }
    else { g.moveTo(x - u * 0.7, y + u * 0.8); g.lineTo(x + u * 0.4, y - u * 0.5); g.moveTo(x - u * 0.5, y - u * 0.7); g.quadraticCurveTo(x + u * 0.5, y - u * 1.1, x + u * 0.95, y + u * 0.2); g.stroke(); }
  }
  let mains = [];
  function marks(now) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); const span = playing ? (playing.opening ? 26 : 9) : 0.5, y = year; let live = false;
    for (const e of mains) { if (e.year > y || e.year < y - span || !(e.kind in SIGN) || (chosen && chosen.e === e.id)) continue; const age = (y - e.year) / span, x = sx(e.x), yy = sy(e.y) - 22; if (x < -30 || yy < -30 || x > size.w + 30 || yy > size.h + 30) continue; ctx.globalAlpha = playing ? clamp(1.3 - age * 1.3, 0, 1) : 1; sign(SIGN[e.kind], x, yy, narrow ? 9 : 11); } ctx.globalAlpha = 1;
    if (chosen) { const f = calm.matches ? 1 : clamp((now - ring) / 520, 0, 1), e = 1 - Math.pow(1 - f, 3), r = lerp(90, 25, e); if (f < 1) live = true;
      if (chosen.path) { ctx.save(); const k = view.s * dpr; ctx.setTransform(k, 0, 0, k, (size.w / 2 - view.x * view.s) * dpr, (size.h / 2 - view.y * view.s) * dpr); ctx.lineCap = ctx.lineJoin = 'round'; ctx.globalAlpha = 0.7 * e; ctx.strokeStyle = '#14263b'; ctx.lineWidth = 11 / view.s; ctx.stroke(chosen.path); ctx.globalAlpha = e; ctx.strokeStyle = '#f5d547'; ctx.lineWidth = 7 / view.s; ctx.stroke(chosen.path); ctx.strokeStyle = '#1c5c70'; ctx.lineWidth = 2 / view.s; ctx.stroke(chosen.path); ctx.restore(); }
      else if (chosen.x !== undefined) { const x = sx(chosen.x), yy = sy(chosen.y); ctx.globalAlpha = e; ctx.lineWidth = 6; ctx.strokeStyle = '#14263b'; ctx.beginPath(); ctx.arc(x, yy, r, 0, TAU); ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = '#f5d547'; ctx.stroke(); if (chosen.sign !== undefined) sign(chosen.sign, x + 18, yy - 20, 11); } ctx.globalAlpha = 1; }
    return live;
  }

  /* ================= finding what is under the pointer ================= */
  function find(px, py, wide) {
    if (!W || !over || (grow && !grow.over)) return null; const P = over.plan, X = (view.x + (px - size.w / 2) / view.s) * P.s, Y = (view.y + (py - size.h / 2) / view.s) * P.s, near = wide ? 13 : 5, H = W.history, y = Math.floor(year);
    let best = null, bd = 1e9; for (const q of P.icons) { const dx = Math.max(q.b[0] - X, 0, X - q.b[2]), dy = Math.max(q.b[1] - Y, 0, Y - q.b[3]), d = Math.hypot(dx, dy); if (d < near && d < bd) { bd = d; best = q.town; } }
    const town = (id) => { const t = H.towns[id], n = A.chronicle.nameAt(t, y); return { k: 'town', id, name: n.text, note: `\u201c${n.gloss}\u201d` + (A.when.alive(t, y) ? `, ${A.chronicle.commas(Math.round(A.when.pop(t, y) / 10) * 10)} people` : ', empty') }; }; if (best !== null) return town(best);
    for (const l of P.labels) if (X > l.x0 - near && X < l.x1 + near && Y > l.y0 - near && Y < l.y1 + near) { if (l.glyphs && !l.boxes.some((b) => X > b[0] - near - 3 && X < b[2] + near + 3 && Y > b[1] - near && Y < b[3] + near)) continue; if (l.k === 'town') return town(l.ref); if (l.k === 'realm') { const R = H.realms[l.ref]; return { k: 'realm', id: R.id, name: 'The ' + R.long, note: `\u201c${R.name.gloss}\u201d` }; } const f = W.features[l.ref]; return { k: 'place', id: f.id, name: f.label, note: `\u201c${f.name.gloss}\u201d` }; }
    const mx = X / P.s, my = Y / P.s, reach = (wide ? 11 : 6) / view.s; let rv = null, rd = reach; for (const v of S.rivers) { if (W.rivers[v.id].feature === undefined || mx < v.x0 - reach || mx > v.x1 + reach || my < v.y0 - reach || my > v.y1 + reach) continue; for (let i = 1; i < v.q.length; i++) { const a = v.q[i - 1], b = v.q[i], dx = b.x - a.x, dy = b.y - a.y, t = clamp(((mx - a.x) * dx + (my - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1), d = Math.hypot(a.x + dx * t - mx, a.y + dy * t - my); if (d < rd) { rd = d; rv = v; } } }
    if (rv) { const f = W.features[W.rivers[rv.id].feature]; return { k: 'place', id: f.id, name: f.label, note: `\u201c${f.name.gloss}\u201d` }; }
    if (mx < 0 || my < 0 || mx > 1300 || my > 1000) return null; const c = A.core.nearest(W.mesh, mx, my); if (W.sea[c]) return null; if (W.lakeOf[c] >= 0) { const f = W.features.find((q) => q.kind === 'lake' && q.lake === W.lakeOf[c] && !q.nameless); return f ? { k: 'place', id: f.id, name: f.label, note: `\u201c${f.name.gloss}\u201d` } : null; }
    const R = over.lands[c], g = tale.ground(c), land = `${g}, ${A.chronicle.commas(Math.round(W.surf[c] / 10) * 10)} m up, ${A.chronicle.commas(Math.round(W.rain[c] / 10) * 10)} mm of rain a year`; return R >= 0 ? { k: 'realm', id: R, name: 'The ' + H.realms[R].long, note: land.replace(/^./, (q) => q.toUpperCase()), ground: true } : { name: 'Nobody\u2019s land', note: land.replace(/^./, (q) => q.toUpperCase()), ground: true };
  }
  function tip(q, px, py) { const t = $('tip'); if (!q) { t.hidden = true; return; } t.hidden = false; t.textContent = ''; t.append(h('b', {}, q.name), q.note); const b = t.getBoundingClientRect(), x = clamp(px + 16, 6, size.w - b.width - 6), y = py + 22 + b.height > size.h ? py - b.height - 14 : py + 20; t.style.transform = `translate(${Math.round(x)}px,${Math.round(Math.max(4, y))}px)`; }

  /* ================= pointer, wheel and keys ================= */
  const pts = new Map(); let grip = null, hover = 0, tipFor = 0;
  const at = (e) => { const b = sheet.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  sheet.addEventListener('pointerdown', (e) => { if (e.button > 0) return; try { sheet.setPointerCapture(e.pointerId); } catch (q) { /* already gone */ } const p = at(e); pts.set(e.pointerId, p); fly = glide = zoomTo = null; touching = true; tip(null); if (playing && playing.opening) stop(); if (pts.size === 1) grip = { t: performance.now(), p0: p, p, moved: 0, vx: 0, vy: 0, lt: performance.now(), type: e.pointerType }; else if (pts.size === 2) { const [a, b] = [...pts.values()]; grip = { two: true, d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], moved: 99 }; } });
  sheet.addEventListener('pointermove', (e) => {
    const p = at(e); if (!pts.has(e.pointerId)) { if (e.pointerType === 'mouse') { hover = p; if (!tipFor) tipFor = requestAnimationFrame(() => { tipFor = 0; if (!hover || pts.size || fly) return; const q = find(hover[0], hover[1], false); tip(q, hover[0], hover[1]); sheet.classList.toggle('over', !!(q && q.k)); }); } return; }
    pts.set(e.pointerId, p); if (!grip) return;
    if (grip.two) { if (pts.size < 2) return; const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; view.x -= (m[0] - grip.m[0]) / view.s; view.y -= (m[1] - grip.m[1]) / view.s; zoomAt(clamp(view.s * d / grip.d, home.s * 0.72, 11), m[0], m[1]); grip.d = d; grip.m = m; tick(); return; }
    const dx = p[0] - grip.p[0], dy = p[1] - grip.p[1], t = performance.now(); grip.moved = Math.max(grip.moved, Math.hypot(p[0] - grip.p0[0], p[1] - grip.p0[1])); if (grip.moved < 5) return; sheet.classList.add('held'); view.x -= dx / view.s; view.y -= dy / view.s; hold(view); const q = Math.max(1, t - grip.lt); grip.vx = lerp(grip.vx, dx / q, 0.4); grip.vy = lerp(grip.vy, dy / q, 0.4); grip.lt = t; grip.p = p; tick();
  });
  function lift(e) {
    if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId); const g = grip; if (pts.size) { grip = { t: 0, p0: [...pts.values()][0], p: [...pts.values()][0], moved: 99, vx: 0, vy: 0, lt: performance.now() }; return; } grip = null; touching = false; sheet.classList.remove('held'); if (!g || e.type === 'pointercancel') return tick();
    if (g.moved < 5 && performance.now() - g.t < 700) { const q = find(g.p0[0], g.p0[1], g.type !== 'mouse'); if (q && q.k) { stop(); show(q.k, q.id); if (g.type !== 'mouse') { tip(q, g.p0[0], g.p0[1]); clearTimeout(tip.t); tip.t = setTimeout(() => tip(null), 2600); } } else if (q) { tip(q, g.p0[0], g.p0[1]); clearTimeout(tip.t); tip.t = setTimeout(() => tip(null), 2600); } else { chosen = null; } }
    else if (!g.two && performance.now() - g.lt < 60 && Math.hypot(g.vx, g.vy) > 0.12 && !calm.matches) glide = { x: g.vx, y: g.vy }; tick();
  }
  sheet.addEventListener('pointerup', lift); sheet.addEventListener('pointercancel', lift); sheet.addEventListener('pointerleave', () => { hover = 0; if (!pts.size) { tip(null); sheet.classList.remove('over'); } });
  sheet.addEventListener('wheel', (e) => { e.preventDefault(); tip(null); if (playing && playing.opening) stop(); const p = at(e), d = e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 300 : 1); zoomBy(Math.exp(-clamp(d, -240, 240) * (e.ctrlKey ? 0.011 : 0.0022)), p[0], p[1], true); }, { passive: false });
  sheet.addEventListener('dblclick', (e) => { const p = at(e); zoomBy(2, p[0], p[1], true); });
  sheet.addEventListener('keydown', (e) => { const d = 90 / view.s, mv = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[e.key]; if (mv) { e.preventDefault(); const g = goal(); flyTo(g.x + mv[0], g.y + mv[1], g.s, 220); } else if (e.key === '+' || e.key === '=') zoomBy(1.5, size.w / 2, size.h / 2, true); else if (e.key === '-' || e.key === '_') zoomBy(1 / 1.5, size.w / 2, size.h / 2, true); else if (e.key === '0') flyTo(home.x, home.y, home.s); else if (e.key === ' ') { e.preventDefault(); toggle(); } else if (e.key === 'Enter') { const q = find(size.w / 2, size.h / 2, true); if (q && q.k) show(q.k, q.id); } });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && trail.length) back(); });
  $('in').onclick = () => zoomBy(1.6, size.w / 2, size.h / 2, true); $('out').onclick = () => zoomBy(1 / 1.6, size.w / 2, size.h / 2, true); $('rose').onclick = () => flyTo(home.x, home.y, home.s);

  /* ================= years ================= */
  function setYearText(y) { const t = 'Year ' + y; $('yearout').textContent = t; slider.value = y; slider.setAttribute('aria-valuetext', t); }
  let shownYear = -1, again = 0;
  function setYear(y, moving) { year = clamp(y, 0, 1000); const q = Math.floor(year); if (q !== shownYear) { shownYear = q; setYearText(q); ticks(); syncBook(!moving); for (const g of page.querySelectorAll('[data-follow]')) g.follow && g.follow(); if (!moving && trail.length) { clearTimeout(again); again = setTimeout(redo, 140); } } tick(); }
  function stop() { if (!playing) return; playing = null; playLook(); setYear(Math.floor(year)); if (trail.length) redo(); tick(); }
  function toggle() { if (!W || (grow && !grow.over)) return; if (playing) return stop(); if (year >= 999.5) setYear(0); playing = { rate: 15, till: 1000 }; chosen = null; if (trail.length === 0) free = 0; playLook(); tick(); }
  function playLook() { const on = !!playing; $('playpath').setAttribute('d', on ? 'M4 3h4.5v14H4zM11.5 3H16v14h-4.5z' : 'M5 3l12 7-12 7z'); $('playtext').textContent = on ? 'Pause' : 'Play'; $('play').setAttribute('aria-label', on ? 'Pause the years' : 'Play the years'); }
  $('play').onclick = toggle; slider.addEventListener('input', () => { playing = null; playLook(); chosen = null; free = 0; setYear(+slider.value); }); slider.addEventListener('keydown', (e) => { if (e.key === ' ') { e.preventDefault(); toggle(); } });

  let souls = null;
  function ticks() {
    const c = $('ticks'), b = c.parentElement.getBoundingClientRect(), w = Math.round(b.width), hh = Math.round(b.height); if (!w) return; if (c.width !== Math.round(w * dpr) || c.height !== Math.round(hh * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(hh * dpr); }
    const g = c.getContext('2d'), x = (y) => 1 + y / 1000 * (w - 2), base = hh - 25; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, hh);
    if (W && souls && !(grow && !grow.over)) { const top = souls.top * 1.04; const area = (to) => { g.beginPath(); g.moveTo(x(0), base); for (let i = 0; i < souls.n.length && i * 10 <= to; i++) g.lineTo(x(i * 10), base - souls.n[i] / top * (base - 4)); g.lineTo(x(Math.min(to, 1000)), base - lerp(souls.n[Math.floor(to / 10)], souls.n[Math.min(100, Math.ceil(to / 10))], to % 10 / 10) / top * (base - 4)); g.lineTo(x(to), base); g.closePath(); g.fill(); }; g.fillStyle = '#d3e0dc'; area(1000); g.fillStyle = '#6fa9b5'; area(Math.floor(year));
      g.fillStyle = '#bf351d'; for (const q of W.history.wars) { const a = x(q.from), e = x(q.end === null ? 1000 : q.end); g.fillRect(a, base - 3, Math.max(2, e - a), 3); } }
    for (let i = 0; i < 20; i++) { g.fillStyle = i & 1 ? '#14263b' : '#fff'; g.fillRect(x(i * 50), base, x(i * 50 + 50) - x(i * 50), 7); } g.strokeStyle = '#14263b'; g.lineWidth = 1.4; g.strokeRect(x(0), base, w - 2, 7);
    g.fillStyle = '#44566b'; g.font = '13px Cabin, "Gill Sans", "Trebuchet MS", sans-serif'; g.textBaseline = 'alphabetic'; const by = w > 420 ? 100 : w > 200 ? 250 : 500; for (let y = 0; y <= 1000; y += by) { g.textAlign = y === 0 ? 'left' : y === 1000 ? 'right' : 'center'; g.fillText(String(y), x(y), hh - 3); }
    const px = x(Math.floor(year)); g.strokeStyle = '#14263b'; g.lineWidth = 1.6; g.fillStyle = '#d8432b'; g.beginPath(); g.moveTo(px, base + 9); g.lineTo(px - 7.5, base - 6); g.lineTo(px - 7.5, base - 19); g.lineTo(px + 7.5, base - 19); g.lineTo(px + 7.5, base - 6); g.closePath(); g.fill(); g.stroke();
  }

  /* ================= the book ================= */
  const trail = []; let rows = [], nowRow = null, bookEl = null, listTop = 0, free = 0;
  function fillChronicle() {
    const H = W.history; mains = H.events.filter((e) => e.main).sort((a, b) => a.year - b.year || a.id - b.id); souls = { n: [], top: 1 }; for (let y = 0; y <= 1000; y += 10) { let s = 0; for (const t of H.towns) s += A.when.pop(t, y); souls.n.push(s); souls.top = Math.max(souls.top, s); }
    bookEl = h('div', {}); bookEl.append(h('div', { class: 'head' }, h('h2', {}, 'The chronicle of ' + W.name.text), h('p', {}, 'Click a year to go there. Click a name to read about it.'))); let L = null, cent = -1; rows = [];
    for (const e of mains) { const c = Math.floor((e.year - 1) / 100); if (c !== cent) { cent = c; bookEl.append(h('h3', { class: 'century' }, c <= 0 ? 'The first hundred years' : `From ${c * 100} to ${c * 100 + 100}`)); L = h('ul', { class: 'log' }); bookEl.append(L); } const el = tale.entry(e); L.append(el); rows.push({ y: e.year, el, id: e.id }); }
    bookEl.append(h('p', { class: 'last' }, 'The chronicle stops at the year 1000. The next page is ruled, but nobody has written on it.'));
    page.textContent = ''; page.append(bookEl); page.scrollTop = 0; nowRow = null;
  }
  function syncBook(jump) {
    if (!rows.length) return; const y = Math.floor(year); let k = -1; for (let i = 0; i < rows.length; i++) { const on = rows[i].y <= y; if (on) k = i; if (rows[i].on !== on) { rows[i].on = on; rows[i].el.classList.toggle('later', !on); } }
    if (chosen && chosen.e !== undefined) { const i = rows.findIndex((r) => r.id === chosen.e); if (i >= 0) k = i; } const el = k >= 0 ? rows[k].el : null; if (nowRow !== el) { if (nowRow) nowRow.classList.remove('now'); if (el) el.classList.add('now'); nowRow = el; }
    if (!trail.length && (jump || performance.now() > free)) { const to = el ? el.offsetTop - page.clientHeight * (narrow ? 0.12 : 0.28) : 0; page.scrollTop = to; }
  }
  for (const k of ['wheel', 'touchmove', 'pointerdown']) page.addEventListener(k, () => { free = performance.now() + 5000; }, { passive: true });
  function goTo(id) { const e = W.history.events[id]; stop(); if (trail.length) { trail.length = 0; page.textContent = ''; page.append(bookEl); } chosen = { e: id, x: e.x, y: e.y, sign: SIGN[e.kind] }; ring = performance.now(); setYear(e.year); syncBook(true); if (e.x !== undefined && e.x !== null) flyTo(e.x, e.y, Math.max(view.s, home.s * 2.1)); }
  function show(k, id) {
    stop(); if (!trail.length) listTop = page.scrollTop; else trail[trail.length - 1].top = page.scrollTop; const t = trail[trail.length - 1]; if (!t || t.k !== k || t.id !== id) trail.push({ k, id, top: 0 }); if (trail.length > 30) trail.shift(); redo(0); page.focus({ preventScroll: true });
    const p = tale.where(k, id); chosen = null; if (k === 'place') { const f = W.features[id]; if (f.kind === 'river') { const P = new Path2D(); for (const v of S.rivers) if (v.id === f.river) v.q.forEach((q, i) => P[i ? 'lineTo' : 'moveTo'](q.x, q.y)); chosen = { path: P }; } }
    if (!chosen && p && p.x !== undefined) chosen = { x: p.x, y: p.y }; ring = performance.now();
    if (p && p.x !== undefined) { const x = sx(p.x), y = sy(p.y), out = x < inset.l + 40 || y < inset.t + 40 || x > size.w - 40 || y > size.h - 40 - inset.b; if (out) flyTo(p.x, p.y, Math.max(view.s, home.s * 1.25)); else if (k !== 'place' && k !== 'people' && view.s < home.s * 1.5) flyTo(p.x, p.y, home.s * 1.9); } tick();
  }
  function redo(top) { const t = trail[trail.length - 1]; if (!t || !tale) return; const keep = top === 0 ? 0 : page.scrollTop; const nav = h('div', {}, trail.length > 1 && h('button', { class: 'back', type: 'button', onclick: back }, 'Back'), h('button', { class: 'back', type: 'button', onclick: () => { trail.length = 1; back(); } }, 'Back to the chronicle')); page.textContent = ''; page.append(h('div', { class: 'story' }, nav, tale.page(t.k, t.id))); page.scrollTop = keep; }
  function back() { trail.pop(); chosen = null; const t = trail[trail.length - 1]; if (t) { redo(0); page.scrollTop = t.top; } else { page.textContent = ''; page.append(bookEl); page.scrollTop = listTop; syncBook(false); } tick(); }

  /* ================= the furniture of the sheet ================= */
  function scaleBar() {
    const c = $('scale'), w = c.clientWidth, hh = c.clientHeight; if (!w || !W) return; const per = view.s * 2; let n = 1; for (const q of [1, 2, 5, 10, 20, 50, 100, 200, 400]) if (q * per <= w - 52) n = q; const key = n + '/' + per.toFixed(2) + '/' + w + '/' + dpr; if (c.key === key) return; c.key = key; if (c.width !== w * dpr) { c.width = w * dpr; c.height = hh * dpr; }
    const g = c.getContext('2d'), L = n * per; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, hh); const y = hh - 14, x0 = 4; for (let i = 0; i < 4; i++) { g.fillStyle = i & 1 ? '#f3f6ef' : '#14263b'; g.fillRect(x0 + L * i / 4, y, L / 4, 6); } g.strokeStyle = '#f3f6ef'; g.lineWidth = 3; g.strokeRect(x0 - 1.5, y - 1.5, L + 3, 9); g.strokeStyle = '#14263b'; g.lineWidth = 1.2; g.strokeRect(x0, y, L, 6);
    g.font = '15px ' + A.paint.FONT; g.lineJoin = 'round'; g.strokeStyle = 'rgba(18,63,80,.9)'; g.lineWidth = 3.5; g.fillStyle = '#fff'; const t = `${n} ${n === 1 ? 'mile' : 'miles'}`; g.textAlign = 'left'; g.strokeText(t, x0, y - 6); g.fillText(t, x0, y - 6);
  }
  function rose() {
    const c = $('rosepic'), g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 184, 184); g.translate(92, 96); const I = '#14263b', C = '#f3f6ef';
    g.beginPath(); g.arc(0, 0, 54, 0, TAU); g.fillStyle = C; g.fill(); g.lineWidth = 3; g.strokeStyle = I; g.stroke(); g.beginPath(); g.arc(0, 0, 48, 0, TAU); g.lineWidth = 6; g.strokeStyle = '#f5d547'; g.stroke(); g.lineWidth = 1.6; g.strokeStyle = I; g.beginPath(); g.arc(0, 0, 44, 0, TAU); g.stroke();
    const pt = (a, r, w, col) => { for (const q of [1, -1]) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(a) * r, -Math.cos(a) * r); g.lineTo(Math.sin(a + q * 0.7854) * w, -Math.cos(a + q * 0.7854) * w); g.closePath(); g.fillStyle = q > 0 ? col : C; g.fill(); g.lineWidth = 1.6; g.strokeStyle = I; g.stroke(); } }; for (let k = 0; k < 4; k++) pt(k * TAU / 4 + TAU / 8, 33, 10, '#7fb3bd'); for (let k = 0; k < 4; k++) pt(k * TAU / 4, k === 0 ? 51 : 43, 12, k === 0 ? '#d8432b' : I);
    g.font = '26px ' + A.paint.FONT; g.textAlign = 'center'; g.fillStyle = '#fff'; g.strokeStyle = '#123f50'; g.lineWidth = 6; g.lineJoin = 'round'; g.strokeText('N', 0, -60); g.fillText('N', 0, -60);
    if (W) { const a = W.wind.a; g.save(); g.rotate(a); g.strokeStyle = '#fff'; g.lineCap = 'round'; for (const [y, l] of [[-13, 18], [0, 24], [13, 18]]) { g.beginPath(); g.moveTo(-88, y + 3); g.quadraticCurveTo(-88 + l * 0.35, y - 7, -88 + l * 0.6, y); g.quadraticCurveTo(-88 + l * 0.8, y + 5, -88 + l, y - 1); g.lineWidth = 7; g.strokeStyle = '#123f50'; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); } g.restore(); $('rose').title = `The wind blows from the ${W.windName}`; $('rose').setAttribute('aria-label', `Show the whole map. The wind blows from the ${W.windName}.`); }
  }
  /* the plaque sits in whichever corner has least land in it, as map-makers do,
     and the sheet is nudged to keep the land out from under it */
  function settle(p) {
    const f = fit(); if (narrow || !W) return { v: f, at: 'tl' }; const pw = p.offsetWidth + 22, ph = p.offsetHeight + 22, m = W.mesh, [x0, y0, x1, y1] = landBox, X = [], Y = []; for (let i = 0; i < m.n; i += 3) if (!W.sea[i] && W.shore[i] < 14) { X.push(m.x[i]); Y.push(m.y[i]); }
    let best = null; for (const k of [1.03, 1, 0.96, 0.92, 0.88]) { const s = f.s * k, sw = size.w / s, sh = size.h / s, rx = Math.max(0, (sw - (x1 - x0)) / 2 - 40 / s), ry = Math.max(0, (sh - (y1 - y0)) / 2 - 14 / s); for (const dx of [0, -0.5, 0.5, -1, 1]) for (const dy of [0, -0.5, 0.5, -1, 1]) { const cx = (x0 + x1) / 2 + dx * rx, cy = (y0 + y1) / 2 + dy * ry, n = { tl: 0, tr: 0, bl: 0, br: 0 }; for (let i = 0; i < X.length; i++) { const x = (X[i] - cx) * s + size.w / 2, y = (Y[i] - cy) * s + size.h / 2, l = x < pw, r = x > size.w - pw, t = y < ph, q = y > size.h - ph; if (l && t) n.tl++; if (r && t) n.tr++; if (l && q) n.bl++; if (r && q) n.br++; } for (const at in n) { const cost = n[at] * 0.09 + (1.03 - k) * 14 + (Math.abs(dx) + Math.abs(dy)) * 0.25 + { tl: 0, tr: 0.2, bl: 0.9, br: 1.1 }[at]; if (!best || cost < best.cost) best = { cost, at, v: { x: cx, y: cy, s } }; } } }
    return best;
  }
  function layoutPage() {
    const b = $('map').getBoundingClientRect(), p = $('plaque'); size = { w: b.width, h: b.height }; dpr = Math.min(2, window.devicePixelRatio || 1); narrow = matchMedia('(max-width: 899px)').matches; const cw = Math.round(b.width * dpr), ch = Math.round(b.height * dpr); if (sheet.width !== cw || sheet.height !== ch) { sheet.width = cw; sheet.height = ch; }
    inset = narrow ? { t: p.offsetHeight, r: 0, b: 0, l: 0 } : { t: 0, r: 0, b: 0, l: 0 }; if (!W || (grow && !grow.over && grow.done !== W)) { home = whole(); } const spot = landBox && !(grow && !grow.over && grow.done !== W) ? settle(p) : null; if (spot) home = spot.v;
    if (narrow) { delete p.dataset.at; $('tools').dataset.side = 'r'; $('scale').style.left = ''; $('scale').style.right = ''; }
    else { const at = spot ? spot.at : 'tl'; p.dataset.at = at; $('tools').dataset.side = at === 'br' ? 'l' : 'r'; $('scale').style.left = at === 'bl' ? 'auto' : at === 'br' ? '130px' : ''; $('scale').style.right = at === 'bl' ? '130px' : ''; }
    $('scale').key = ''; ticks(); moved();
  }

  $('grow').addEventListener('submit', (e) => { e.preventDefault(); $('word').blur(); begin($('word').value); });
  $('other').onclick = () => { let w; do w = WORDS[Math.floor(Math.random() * WORDS.length)]; while (grow && w === grow.word); begin(w); };
  $('copy').onclick = async () => { const b = $('copy'), t = grow ? grow.word : FIRST; let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch (e) { try { const i = $('word'), v = i.value; i.value = t; i.select(); ok = document.execCommand('copy'); i.value = v; } catch (q) { ok = false; } } b.textContent = ok ? 'Copied' : 'Copy it by hand'; clearTimeout(b.t); b.t = setTimeout(() => { b.textContent = 'Copy word'; }, 1600); };
  $('taller').onclick = () => { const on = $('atlas').classList.toggle('tall'); $('taller').setAttribute('aria-expanded', on); $('taller').textContent = on ? 'Show more of the map' : 'Show more of the chronicle'; };
  let sizing = 0; const resized = () => { cancelAnimationFrame(sizing); sizing = requestAnimationFrame(() => { const was = size.w, wasHome = Math.abs(view.s / home.s - 1) < 0.02 && !fly; layoutPage(); if (was !== size.w || true) { tiles.forEach((t) => { if (t.c.width !== Math.ceil(Z * dpr)) tiles.clear(); }); } if (wasHome && W) Object.assign(view, home); else if (grow && !grow.over) Object.assign(view, whole()); over = overOld = task = null; spare.length = 0; tick(); }); };
  if (window.ResizeObserver) new ResizeObserver(resized).observe($('map')); else addEventListener('resize', resized);
  document.addEventListener('visibilitychange', () => { last = 0; if (!document.hidden) tick(); });
  if (document.fonts && document.fonts.load) Promise.all(['20px Fondamento', 'italic 20px Fondamento'].map((f) => document.fonts.load(f, 'a\u00e2\u0103'))).then(() => { inkV++; $('scale').key = ''; moved(); rose(); ticks(); tick(); }, () => {});

  let first = ''; try { first = decodeURIComponent(location.hash.slice(1)); } catch (e) { first = ''; }
  layoutPage(); Object.assign(view, whole()); playLook(); begin(first || FIRST);
  addEventListener('hashchange', () => { let q = ''; try { q = decodeURIComponent(location.hash.slice(1)); } catch (e) { q = ''; } if (q && A.world.clean(q) !== grow.word) begin(q); });
})();
