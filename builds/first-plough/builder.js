/* First plough out: the drawing board. Draw streets from dot to dot and the
   fewest fuel is worked out at once. */
(function () {
  'use strict';
  const Core = globalThis.PloughCore, Solver = globalThis.PloughSolver, Plan = globalThis.PloughPlan, U = Plan.U;
  const COLS = 6, ROWS = 5;
  const TOOLS = [
    ['plain', 'Street', 'Drag from dot to dot to draw a street.'],
    ['bend', 'Bend', 'Tap a street to bend it, and again to bend it more.'],
    ['oneway', 'One-way', 'Draw a one-way street, or tap a street. Tap it again to turn it round.'],
    ['hill', 'Hill', 'Draw a hill from foot to top, or tap a street. Tap it again to turn it round.'],
    ['wide', 'Wide road', 'Two passes, one for each side.'],
    ['bakery', 'Baker', 'This street must be clear before the fuel passes its number.'],
    ['bus', 'Bus route', 'Every bus street must be clear before the fuel passes one number.'],
    ['drift', 'Windy road', 'Stays clear for so much fuel, then fills again.'],
    ['bridge', 'Old bridge', 'So many cheap crossings, then ' + Core.CREEP + ' more fuel each time.'],
    ['snowman', 'Snowman', 'One pass is fine. A second would bury him.'],
    ['clear', 'Already clear', 'Drive it if you like, but you need not.'],
    ['depot', 'Depot', 'Tap a corner to put a depot there. There can be two.'],
    ['rub', 'Rub out', 'Tap a street to take it away.'],
  ];
  const TOOL_ICON = {
    plain: '<path d="M4 20Q8 8 20 4" stroke="#1d2026" stroke-width="5" fill="none" stroke-linecap="round"/>',
    bend: '<path d="M4 18Q12 -4 20 18" stroke="#1d2026" stroke-width="3.500" fill="none" stroke-linecap="round"/><path d="M4 18h16" stroke="#8796a6" stroke-width="2" stroke-dasharray="3 3"/>',
    oneway: '<path d="M2 9.500h11V4l9 8-9 8v-5.500H2z" fill="#1d2026"/>',
    hill: '<path d="M2 20L12 4l10 16z" fill="#1d2026"/><path d="M8.500 10L12 4l3.500 6-1.800 1.800L12 10l-1.700 1.800z" fill="#f4f5f2"/>',
    clear: '<path d="M4 20L20 4" stroke="#7b8794" stroke-width="6" stroke-linecap="round"/>',
    depot: '<path d="M3 21V10l9-7 9 7v11z" fill="#b93a26"/><path d="M8 21v-8h8v8" fill="#f4f5f2"/>',
    rub: '<path d="M4 16L14 5l6 5-9 10H7z" fill="#c9a2a0" stroke="#1d2026" stroke-width="1.600"/><path d="M9 10.500l6 5" stroke="#1d2026" stroke-width="1.600"/>',
  };

  function create(o) {
    const $ = id => document.getElementById(id), board = $('board');
    const B = { tool: 'plain', streets: [], depots: [], picked: -1, from: null, to: null, cursor: null, past: [], job: null, village: null, answer: null };
    const same = (p, q) => p && q && p.x === q.x && p.y === q.y;
    const example = () => { B.streets = [[1, 3, 1, 1], [1, 1, 2.0, 0], [2, 0, 4, 1], [4, 1, 4, 3], [4, 3, 1, 3], [1, 1, 4, 1]].map(q => ({ a: { x: q[0], y: q[1] }, b: { x: q[2], y: q[3] }, kind: 'plain', bend: 0, n: 0 })); B.depots = [{ x: 1, y: 3 }]; };

    function village() {
      const nodes = [], at = p => { let i = nodes.findIndex(q => same(p, q)); if (i < 0) { nodes.push({ x: p.x, y: p.y }); i = nodes.length - 1; } return i; };
      const streets = B.streets.map(s => ({ a: at(s.a), b: at(s.b), kind: s.kind, bend: s.bend, n: s.n }));
      const depots = B.depots.map(d => nodes.findIndex(q => same(d, q))).filter(i => i >= 0);
      return Core.prepare({ name: $('town').value.trim(), nodes, depots, streets });
    }
    function take(v) {
      const off = { x: Math.floor(Math.min(...v.nodes.map(n => n.x))), y: Math.floor(Math.min(...v.nodes.map(n => n.y))) }, spot = n => ({ x: v.nodes[n].x - off.x, y: v.nodes[n].y - off.y });
      B.streets = v.streets.map(s => ({ a: spot(s.a), b: spot(s.b), kind: s.kind, bend: s.bend, n: s.n })); B.depots = v.depots.map(spot); $('town').value = v.name || '';
    }
    const keep = () => { B.past.push(JSON.stringify([B.streets, B.depots])); if (B.past.length > 80) B.past.shift(); };
    function undo() { const p = B.past.pop(); if (!p) return; [B.streets, B.depots] = JSON.parse(p); B.picked = -1; work(); }

    /* ---------- what a stroke or a tap does ---------- */
    const FIRST = { bakery: 10, bus: 14, drift: 8, bridge: 1 };
    const count = kind => { const n = Core.KINDS[kind].n; if (!n) return 0; const other = kind === 'bus' && B.streets.find(s => s.kind === 'bus'); return other ? other.n : FIRST[kind]; };
    function connect(p, q) {
      if (same(p, q)) return;
      const i = B.streets.findIndex(s => (same(s.a, p) && same(s.b, q)) || (same(s.a, q) && same(s.b, p)));
      if (B.tool === 'depot') return depot(q);
      if (i >= 0 && B.tool !== 'plain') return tapStreet(i, p);
      if (B.tool === 'rub') return;
      const kind = Core.KINDS[B.tool] ? B.tool : 'plain';
      // a second street between the same two corners has to go another way round
      const twins = B.streets.filter(s => (same(s.a, p) && same(s.b, q)) || (same(s.a, q) && same(s.b, p))), used = twins.map(s => (same(s.a, p) ? s.bend : -s.bend)), bend = [0, 0.75, -0.75].find(b => !used.includes(b));
      if (bend === undefined) { draw(); return tell('There are already three streets there.'); }
      if (B.streets.length >= Core.MAX_STREETS) { draw(); return tell('That is as many streets as the board can hold.'); }
      keep(); part(p); part(q); B.streets.push({ a: p, b: q, kind, bend, n: count(kind) }); B.picked = B.streets.length - 1;
      if (!B.depots.length) B.depots = [{ x: p.x, y: p.y }];
      work();
    }
    /* A new street that starts in the middle of an old one makes a corner there. */
    const SPLIT = ['plain', 'oneway', 'hill', 'wide', 'clear', 'bus'];
    function part(e) {
      if (B.streets.some(s => same(s.a, e) || same(s.b, e))) return;
      for (let i = B.streets.length - 1; i >= 0; i--) { const s = B.streets[i]; if (s.bend || !SPLIT.includes(s.kind) || B.streets.length >= Core.MAX_STREETS - 1) continue; if (Core.pointToSegment(e, s.a, s.b) < 0.01) B.streets.splice(i, 1, { ...s, b: { x: e.x, y: e.y } }, { ...s, a: { x: e.x, y: e.y } }); }
    }
    function tapStreet(i, from) {
      const s = B.streets[i]; keep(); B.picked = i;
      if (B.tool === 'rub') { B.streets.splice(i, 1); B.picked = -1; } else if (B.tool === 'bend') { const steps = [0, 0.5, 1, -0.5, -1], k = steps.indexOf(s.bend); s.bend = steps[(k + 1) % steps.length]; } else if (B.tool === 'depot') { B.past.pop(); return; } else {
        const turn = (B.tool === 'oneway' || B.tool === 'hill') && s.kind === B.tool;
        if (from ? !same(s.a, from) && (B.tool === 'oneway' || B.tool === 'hill') : turn) { [s.a, s.b] = [s.b, s.a]; s.bend = -s.bend; }
        if (s.kind !== B.tool) { const n = count(B.tool); s.kind = B.tool; s.n = n; }
      }
      work();
    }
    function depot(p) {
      if (!B.streets.some(s => same(s.a, p) || same(s.b, p))) return tell('A depot needs a corner. Draw a street there first.');
      const i = B.depots.findIndex(d => same(d, p)); keep();
      if (i >= 0) { if (B.depots.length > 1) B.depots.splice(i, 1); else B.past.pop(); } else { B.depots.push({ x: p.x, y: p.y }); if (B.depots.length > 2) B.depots.shift(); }
      work();
    }
    function tell(text) { $('build-say').textContent = text; }

    /* ---------- the sum, live ---------- */
    function work() {
      if (B.job) B.job.dead = true;
      const v = B.village = village(); B.answer = null; o.store.data.draft = B.streets.length ? Core.encode(v) : ''; o.store.save();
      const wrong = Core.problem(v);
      $('build-play').disabled = true; $('build-code').value = ''; $('copy').disabled = true;
      if (wrong) { $('build-best').textContent = B.streets.length ? 'Not a village yet' : 'An empty valley'; tell(wrong); } else {
        $('build-best').textContent = 'Counting…'; tell('');
        B.job = o.think(v, null, (a, search) => {
          if (B.village !== v) return;
          if (!a && search.over) { $('build-best').textContent = 'Nobody could finish'; tell('The wind fills a road again before the plough can be home. Let the windy road stay clear for longer.'); return; }
          $('build-code').value = Core.encode(v); $('copy').disabled = false; $('build-play').disabled = false;
          if (!a) { $('build-best').textContent = 'Too tangled to prove'; tell('This one has more ways to drive it than can be counted here. You can still play it, but without a fewest to beat.'); return; }
          B.answer = a; v.best = a.fuel;
          const p = Solver.pairing(v);
          $('build-best').textContent = 'Fewest fuel ' + a.fuel;
          tell(a.broken ? 'Even the best drive lets someone down. Give the baker or the bus more time, or move the snowman.' : 'Every street once costs ' + p.once + (a.fuel > p.once ? ', and ' + (a.fuel - p.once) + ' more is spent on driving again.' + (v.depots.length === 1 && v.streets.every(s => s.kind === 'plain') ? ' At a red corner an odd number of streets meet, so one of them must be driven twice.' : '') : ', and nothing has to be driven again.'));
        }, 160000);
      }
      draw();
    }

    function draw() {
      const v = B.village; let extra = '', under = '';
      const wide = Math.max(COLS - 1, ...v.nodes.map(n => n.x)), high = Math.max(ROWS - 1, ...v.nodes.map(n => n.y));
      for (let y = 0; y <= high; y++) for (let x = 0; x <= wide; x++) under += '<circle cx="' + x * U + '" cy="' + y * U + '" r="2.600" fill="#8494a5"/>';
      if (B.picked >= 0 && B.streets[B.picked]) extra += '<path d="' + Plan.pathOf(v, v.streets[B.picked]) + '" fill="none" stroke="' + Plan.colors.GOLD + '" stroke-width="2.500" stroke-dasharray="4 4"/>';
      if (B.from) { extra += '<circle cx="' + B.from.x * U + '" cy="' + B.from.y * U + '" r="10" fill="none" stroke="' + Plan.colors.RED + '" stroke-width="3"/>'; if (B.to) extra += '<path d="M' + B.from.x * U + ' ' + B.from.y * U + 'L' + B.to.x * U + ' ' + B.to.y * U + '" stroke="' + Plan.colors.RED + '" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 8"/>'; }
      if (B.cursor && document.activeElement === board) extra += '<circle cx="' + B.cursor.x * U + '" cy="' + B.cursor.y * U + '" r="14" fill="none" stroke="' + Plan.colors.INK + '" stroke-width="2.500"/>';
      const meet = v.nodes.map(() => 0); v.streets.forEach(s => { meet[s.a] += s.need; meet[s.b] += s.need; });
      const odd = meet.map((n, i) => (n % 2 ? i : -1)).filter(i => i >= 0);
      const box = { x0: 0, y0: 0, x1: wide, y1: high };
      let svg = v.streets.length ? Plan.draw(v, { box, costs: true, odd, extra }) : '<svg class="plan" viewBox="' + -0.62 * U + ' ' + -0.62 * U + ' ' + (wide + 1.24) * U + ' ' + (high + 1.24) * U + '">' + extra + '</svg>';
      svg = svg.replace(/(<svg[^>]*>)/, '$1' + under);
      board.innerHTML = svg;
      const s = B.streets[B.picked], n = s && Core.KINDS[s.kind].n;
      $('number-row').hidden = !n;
      if (n) $('number-say').textContent = { bakery: 'Clear by', bus: 'Clear by', drift: 'Stays clear for', bridge: 'Cheap crossings' }[s.kind] + ' ' + s.n;
      $('build-undo').disabled = !B.past.length;
    }
    function step(d) { const s = B.streets[B.picked]; if (!s) return; keep(); const n = Math.max(1, Math.min(300, s.n + d)); for (const q of s.kind === 'bus' ? B.streets.filter(t => t.kind === 'bus') : [s]) q.n = n; work(); }

    /* ---------- fingers ---------- */
    function place(e) { const svg = board.querySelector('svg'), m = svg.getScreenCTM(); if (!m) return { x: 0, y: 0 }; return { x: (e.clientX - m.e) / m.a / U, y: (e.clientY - m.f) / m.d / U }; }
    const dot = (p, reach) => { let best = null; const v = B.village, list = []; for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) list.push({ x, y }); for (const n of v.nodes) list.push(n); for (const q of list) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < reach && (!best || d < best.d)) best = { d, x: q.x, y: q.y }; } return best && { x: best.x, y: best.y }; };
    function streetAt(p) { let best = null; B.village.streets.forEach((s, i) => { const l = Core.polyline(B.village, s, 10); for (let k = 1; k < l.length; k++) { const d = Core.pointToSegment(p, l[k - 1], l[k]); if (!best || d < best.d) best = { d, i }; } }); return best && best.d < 0.3 ? best.i : -1; }
    const TAPS = ['bend', 'rub'];
    let down = null;
    board.addEventListener('pointerdown', e => {
      if (e.button) return; const p = place(e), d = dot(p, 0.36); down = { p, d, id: e.pointerId };
      try { board.setPointerCapture(e.pointerId); } catch (x) { /* fine without it */ }
      if (d && !TAPS.includes(B.tool) && B.tool !== 'depot' && !B.from) { B.from = d; down.fresh = true; draw(); }
    });
    board.addEventListener('pointermove', e => { if (!down || down.id !== e.pointerId || !B.from) return; const d = dot(place(e), 0.45); if (d && !same(d, B.to)) { B.to = d; draw(); } });
    board.addEventListener('pointerup', e => {
      if (!down || down.id !== e.pointerId) return; const p = place(e), end = dot(p, 0.45), start = down; down = null;
      if (B.tool === 'depot') { const q = dot(p, 0.5); if (q) depot(q); return; }
      if (TAPS.includes(B.tool)) { const i = streetAt(p); if (i >= 0) tapStreet(i); return; }
      if (B.from) {
        const from = B.from;
        if (end && !same(end, from)) { B.from = B.to = null; connect(from, end); return; }
        if (start.fresh && B.tool !== 'plain' && !B.streets.some(s => same(s.a, from) || same(s.b, from))) { const i = streetAt(p); if (i >= 0) { B.from = B.to = null; tapStreet(i); return; } }
        if (start.fresh) { B.to = null; draw(); return; }          // one tap on a dot: wait for the second
        B.from = B.to = null; draw(); return;
      }
      const i = streetAt(p); if (i >= 0) { if (B.tool === 'plain' && B.streets[i].kind === 'plain') { B.picked = i; draw(); } else tapStreet(i); }
    });
    board.addEventListener('pointercancel', () => { down = null; B.from = B.to = null; draw(); });
    board.addEventListener('keydown', e => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (d) { e.preventDefault(); const c = B.cursor || { x: 0, y: 0 }; B.cursor = { x: Math.max(0, Math.min(COLS - 1, Math.round(c.x) + d[0])), y: Math.max(0, Math.min(ROWS - 1, Math.round(c.y) + d[1])) }; if (B.from) B.to = B.cursor; draw(); }
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const c = B.cursor || (B.cursor = { x: 0, y: 0 }); if (B.tool === 'depot') { depot(c); return; } if (!B.from) { B.from = c; draw(); } else { const f = B.from; B.from = B.to = null; if (same(f, c)) draw(); else connect(f, c); } }
      if (e.key === 'z' || e.key === 'Backspace') { e.preventDefault(); undo(); }
    });
    board.addEventListener('focus', () => { if (B.village) draw(); }); board.addEventListener('blur', () => { if (B.village) draw(); });

    /* ---------- the rest of the page ---------- */
    $('tools-row').innerHTML = TOOLS.map(t => '<button type="button" class="tool" data-tool="' + t[0] + '" aria-pressed="false">' + (TOOL_ICON[t[0]] ? '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">' + TOOL_ICON[t[0]] + '</svg>' : Plan.icon(t[0], 24)) + '<span>' + t[1] + '</span></button>').join('');
    const choose = t => { B.tool = t; B.from = B.to = null; $('tools-row').querySelectorAll('.tool').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === t)); $('tool-say').textContent = TOOLS.find(q => q[0] === t)[2]; if (B.village) draw(); };
    $('tools-row').addEventListener('click', e => { const b = e.target.closest('.tool'); if (b) choose(b.dataset.tool); });
    $('less').addEventListener('click', () => step(-1)); $('more').addEventListener('click', () => step(1));
    $('build-undo').addEventListener('click', undo);
    $('wipe').addEventListener('click', () => { if (!B.streets.length) return; keep(); B.streets = []; B.depots = []; B.picked = -1; $('town').value = ''; work(); });
    $('town').addEventListener('input', () => { if (!Core.problem(B.village)) { B.village.name = $('town').value.trim(); $('build-code').value = Core.encode(B.village); o.store.data.draft = $('build-code').value; o.store.save(); } });
    $('build-play').addEventListener('click', () => { const v = B.village; if (Core.problem(v)) return; o.play(v); });
    $('copy').addEventListener('click', async () => {
      const f = $('build-code'); let ok = false;
      try { await navigator.clipboard.writeText(f.value); ok = true; } catch (e) { f.focus(); f.select(); try { ok = document.execCommand('copy'); } catch (x) { ok = false; } }
      $('copy').textContent = ok ? 'Copied' : 'Select and copy'; setTimeout(() => { $('copy').textContent = 'Copy code'; }, 1800);
    });
    const openCode = () => { const r = Core.decode($('paste').value); $('paste-say').textContent = r.error || ''; if (r.village) { keep(); take(r.village); B.picked = -1; $('paste').value = ''; work(); tell('Opened' + (r.village.name ? ' ' + r.village.name : '') + '. ' + $('build-say').textContent); $('builder').scrollTop = 0; } };
    $('paste-open').addEventListener('click', openCode); $('paste').addEventListener('keydown', e => { if (e.key === 'Enter') openCode(); });

    if (o.store.data.draft) { const r = Core.decode(o.store.data.draft); if (r.village) take(r.village); else example(); } else example();
    choose('plain');
    return { show() { B.from = B.to = null; work(); }, B };
  }
  globalThis.PloughBuilder = { create };
})();
