/* First plough out: the plan of a village, drawn flat.
   Used for the small pictures on the list, for "Why this is the best" and on the
   drawing board. Returns SVG as text. */
(function () {
  'use strict';
  const Core = typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./core.js') : globalThis.PloughCore;
  const U = 40, INK = '#1d2026', PAPER = '#f4f5f2', RED = '#b93a26', WASH = '#c3ccd4', DEEP = '#5d6c80', BLUE = '#34506b', GOLD = '#c98a1e';
  const f = n => Math.round(n * 10) / 10;

  const ICON = {
    bakery: '<path d="M3 15c-1-5 2-9 9-9s10 4 9 9c0 2-1 3-3 3H6c-2 0-3-1-3-3z" fill="#c07a2b"/><path d="M7 9l2 4M11.500 8l1.500 4.500M16 9l1 3.500" stroke="#f6e3bd" stroke-width="1.700" stroke-linecap="round" fill="none"/>',
    bus: '<path d="M2.500 7.500q0-2 2-2h15q2 0 2 2V17h-19z" fill="#1f5f55"/><path d="M4.500 8h4v4h-4zM10 8h4v4h-4zM15.500 8h4v4h-4z" fill="#f4f5f2"/><circle cx="7" cy="17.500" r="2.300" fill="#1d2026"/><circle cx="17" cy="17.500" r="2.300" fill="#1d2026"/>',
    drift: '<path d="M2 9h11q4 0 4-3t-3-3q-2 0-2.500 2M2 13h16q4 0 4 3t-3 3q-2.500 0-3-2M2 17h8q3 0 3 2.500t-2.500 2" fill="none" stroke="#34506b" stroke-width="2.100" stroke-linecap="round"/>',
    bridge: '<path d="M1.500 10.500Q12 2.500 22.500 10.500V14Q12 6.500 1.500 14z" fill="#1d2026"/><path d="M5 12v6M12 9v9M19 12v6" stroke="#1d2026" stroke-width="2"/><path d="M1.500 20.500q2.600-2 5.200 0t5.200 0 5.200 0 5.200 0" stroke="#34506b" stroke-width="1.800" fill="none"/>',
    snowman: '<circle cx="12" cy="16" r="6.500" fill="#f4f5f2" stroke="#1d2026" stroke-width="1.500"/><circle cx="12" cy="7" r="4.400" fill="#f4f5f2" stroke="#1d2026" stroke-width="1.500"/><circle cx="10.500" cy="6.500" r=".9" fill="#1d2026"/><circle cx="13.700" cy="6.500" r=".9" fill="#1d2026"/><path d="M7.500 10.800q4.500 2.500 9 0" stroke="#b93a26" stroke-width="2" fill="none"/>',
    wide: '<path d="M3 4h8v16H3zM13 4h8v16h-8z" fill="#1d2026"/><path d="M7 17V8M4.800 10.500L7 7.500l2.200 3M17 17V8M14.800 10.500L17 7.500l2.200 3" stroke="#f4f5f2" stroke-width="1.500" fill="none"/>',
  };
  const icon = (kind, size) => '<svg viewBox="0 0 24 24" width="' + (size || 20) + '" height="' + (size || 20) + '" aria-hidden="true">' + (ICON[kind] || '') + '</svg>';

  function shape(v) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const s of v.streets) for (const p of Core.polyline(v, s, 8)) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    return { x0, x1, y0, y1 };
  }
  function pathOf(v, s) {
    const a = v.nodes[s.a], b = v.nodes[s.b];
    if (!s.bend) return 'M' + f(a.x * U) + ' ' + f(a.y * U) + 'L' + f(b.x * U) + ' ' + f(b.y * U);
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.sqrt(dx * dx + dy * dy) || 1, mx = (a.x + b.x) / 2 - dy / l * s.bend, my = (a.y + b.y) / 2 + dx / l * s.bend;
    return 'M' + f(a.x * U) + ' ' + f(a.y * U) + 'Q' + f(mx * U) + ' ' + f(my * U) + ' ' + f(b.x * U) + ' ' + f(b.y * U);
  }
  function along(v, s, t) { const p = Core.curvePoint(v, s, t), q = Core.curvePoint(v, s, Math.min(1, t + 0.02)), r = Core.curvePoint(v, s, Math.max(0, t - 0.02)); return { x: p.x * U, y: p.y * U, a: Math.atan2(q.y - r.y, q.x - r.x) }; }

  /* o: { small, box, streets: [i], odd: [n], numbers: meet[], pairs: [{streets}], costs, driven: count per street, title } */
  function draw(v, o) {
    o = o || {};
    const b = o.box || shape(v), pad = o.small ? 0.42 : o.box ? 0.62 : 0.8, w = (b.x1 - b.x0 + pad * 2) * U, h = (b.y1 - b.y0 + pad * 2) * U;
    let out = '';
    const road = o.small ? 11 : 12;
    const lit = o.streets ? new Set(o.streets) : null;
    v.streets.forEach((s, i) => { if (s.kind === 'bridge' && o.small) { const p = along(v, s, 0.5), c = Math.cos(p.a), n = Math.sin(p.a), l = 14; out += '<path d="M' + f(p.x + n * l * 2) + ' ' + f(p.y - c * l * 2) + 'q' + f(-n * l * 0.5 + c * 6) + ' ' + f(c * l * 0.5 + n * 6) + ' ' + f(-n * l) + ' ' + f(c * l) + ('t' + f(-n * l) + ' ' + f(c * l)).repeat(3) + '" stroke="' + BLUE + '" stroke-width="' + 8 + '" fill="none" stroke-linecap="round"/>'; } });
    v.streets.forEach((s, i) => {      // the road, edged in shade so that it sits in the snow
      const d = pathOf(v, s), wide = s.kind === 'wide' ? 9 : 0;
      out += '<path d="' + d + '" fill="none" stroke="' + (o.small ? '#aab6c2' : '#a3b0be') + '" stroke-width="' + (road + wide + 6) + '" stroke-linecap="round"/>';
    });
    v.streets.forEach((s, i) => {
      const d = pathOf(v, s), wide = s.kind === 'wide' ? 9 : 0, done = o.driven ? o.driven[i] >= 1 : true, faint = lit && !lit.has(i);
      out += '<path data-street="' + i + '" d="' + d + '" fill="none" stroke="' + (done ? (faint ? '#596270' : s.kind === 'clear' ? '#596270' : INK) : PAPER) + '" stroke-width="' + (road + wide) + '" stroke-linecap="round"/>';
      if (lit && !faint) out += '<path d="' + d + '" fill="none" stroke="' + GOLD + '" stroke-width="' + (road + wide + 7) + '" stroke-linecap="round" opacity=".55"/><path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="' + (road + wide - 1) + '" stroke-linecap="round"/>';
      if (wide) out += '<path d="' + d + '" fill="none" stroke="' + (done ? PAPER : INK) + '" stroke-width="1.6" stroke-dasharray="7 6"/>';
    });
    for (const p of o.pairs || []) for (const i of p.streets) out += '<path d="' + pathOf(v, v.streets[i]) + '" fill="none" stroke="' + RED + '" stroke-width="6.5" stroke-linecap="round"/>';
    v.streets.forEach((s, i) => {
      const done = o.driven ? o.driven[i] >= 1 : true, col = done ? PAPER : INK;
      if (s.kind === 'oneway') for (const t of s.cost > 3 && !o.small ? [0.3, 0.7] : [0.5]) { const p = along(v, s, t); out += '<path transform="translate(' + f(p.x) + ' ' + f(p.y) + ') rotate(' + f(p.a * 57.296) + ')" d="M8 0L0 -5.200V-1.700H-8V1.700H0V5.200z" fill="' + col + '"/>'; }
      if (s.kind === 'hill') for (const t of [0.42, 0.5, 0.58]) { const p = along(v, s, t); out += '<path transform="translate(' + f(p.x) + ' ' + f(p.y) + ') rotate(' + f(p.a * 57.296) + ')" d="M-2 -4.500L2.500 0L-2 4.500" fill="none" stroke="' + col + '" stroke-width="2"/>'; }
    });
    v.nodes.forEach((n, i) => {
      const home = v.depots.includes(i), odd = o.odd && o.odd.includes(i);
      if (home) {
        let hx = n.x * U, hy = n.y * U;
        if (!o.small) {             // beside its corner, where there is most room
          const ways = v.streets.filter(s => s.a === i || s.b === i).map(s => { const q = Core.curvePoint(v, s, s.a === i ? 0.2 : 0.8); return Math.atan2(q.y - n.y, q.x - n.x); });
          let best = null;
          for (let k = 0; k < 24; k++) { const a = k / 24 * 2 * Math.PI, room = Math.min(...ways.map(w => { const d = Math.abs(a - w) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; })) + (hy + Math.sin(a) * 24 > (b.y1 + pad) * U - 12 || hy + Math.sin(a) * 24 < (b.y0 - pad) * U + 14 || hx + Math.cos(a) * 24 < (b.x0 - pad) * U + 12 || hx + Math.cos(a) * 24 > (b.x1 + pad) * U - 12 ? -2 : 0) - Math.abs(Math.cos(a)) * 0.05; if (!best || room > best.room) best = { room, a }; }
          hx += Math.cos(best.a) * 24; hy += Math.sin(best.a) * 24;
        }
        out += '<path d="M' + f(hx - 11) + ' ' + f(hy - 6) + 'l11 -9 11 9v15h-22z" fill="' + RED + '" stroke="' + PAPER + '" stroke-width="2"/>' + (o.small ? '' : '<path d="M' + f(hx - 5) + ' ' + f(hy + 8) + 'v-9h10v9" fill="' + PAPER + '"/>');
      }
      if (o.numbers) {
        const r = odd ? 11.5 : 9.5;
        out += '<circle cx="' + f(n.x * U) + '" cy="' + f(n.y * U) + '" r="' + r + '" fill="' + (odd ? RED : PAPER) + '" stroke="' + (odd ? PAPER : INK) + '" stroke-width="2"/><text x="' + f(n.x * U) + '" y="' + f(n.y * U + 4.6) + '" text-anchor="middle" font-size="13" fill="' + (odd ? PAPER : INK) + '">' + o.numbers[i] + '</text>';
      } else if (odd) out += '<circle cx="' + f(n.x * U) + '" cy="' + f(n.y * U) + '" r="8" fill="' + RED + '" stroke="' + PAPER + '" stroke-width="2"/>';
    });
    if (!o.small) v.streets.forEach((s, i) => {
      const p = along(v, s, 0.5), show = ICON[s.kind] || s.kind === 'hill' || (s.kind === 'oneway' && s.cost <= 3), n = Math.sin(p.a), c = Math.cos(p.a), side = c >= 0 ? 1 : -1;
      if (ICON[s.kind] && s.kind !== 'wide') out += '<g transform="translate(' + f(p.x + n * 17 * side - 9) + ' ' + f(p.y - c * 17 * side - 9) + ') scale(.75)">' + ICON[s.kind] + '</g>';
      if (o.costs) out += '<g transform="translate(' + f(p.x - n * (show ? 15 : 0) * side) + ' ' + f(p.y + c * (show ? 15 : 0) * side) + ')"><circle r="8" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1"/><text y="4.200" text-anchor="middle" font-size="11.500" fill="' + INK + '">' + s.cost + '</text></g>';
    });
    out += o.extra || '';
    return '<svg class="plan" viewBox="' + f((b.x0 - pad) * U) + ' ' + f((b.y0 - pad) * U) + ' ' + f(w) + ' ' + f(h) + '" ' + (o.title ? 'role="img" aria-label="' + o.title.replace(/"/g, '&quot;') + '"' : 'aria-hidden="true"') + '>' + out + '</svg>';
  }

  const api = { draw, shape, pathOf, along, icon, ICON, U, colors: { INK, PAPER, RED, WASH, DEEP, BLUE, GOLD } };
  if (typeof globalThis !== 'undefined') globalThis.PloughPlan = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
