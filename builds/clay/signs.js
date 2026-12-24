/* The signs. The oldest real writing began as small pictures that were turned on their side and worn down to a few strokes by generations of hurried writers.
   Here the same happens to every island's signs, each island in its own way.
   A shape is a list of strokes on a square of 100: L straight, S smooth, O ring (x y r), D dot (x y). */
(function () {
  'use strict';
  const G = typeof module !== 'undefined' ? require('./lang.js') : globalThis.Lang, { rng } = G;
  const SHAPES = {
    fish: [['S 10,50 38,26 70,48 92,28', 'S 10,50 38,74 70,52 92,72', 'D 30,47'], ['L 8,50 74,50', 'L 28,34 28,66', 'L 44,28 44,72', 'L 60,36 60,64', 'L 92,30 74,50 92,70']],
    goat: [['L 32,46 50,90 68,46 32,46', 'S 38,46 18,34 26,8', 'S 62,46 82,34 74,8'], ['L 16,52 68,52 84,36', 'L 22,52 22,88', 'L 62,52 62,88', 'S 84,36 76,12 56,20']],
    bird: [['S 14,30 32,64 64,64 92,30', 'L 14,30 2,40', 'S 38,46 54,28 78,18', 'L 48,65 48,90'], ['S 6,34 30,20 50,56', 'S 94,34 70,20 50,56', 'L 50,56 50,88']],
    jar: [['S 36,14 38,28 16,52 32,88', 'S 64,14 62,28 84,52 68,88', 'L 32,88 68,88', 'L 28,14 72,14'], ['L 16,18 50,90 84,18 16,18', 'L 28,42 72,42']],
    boat: [['S 6,46 24,76 76,76 94,46', 'L 50,76 50,12', 'L 50,16 78,50 50,50'], ['S 4,48 50,92 96,48', 'L 4,48 96,48', 'L 34,48 34,24', 'L 66,48 66,24']],
    tree: [['L 50,94 50,10', 'L 50,62 18,38', 'L 50,62 82,38', 'L 50,38 30,18', 'L 50,38 70,18'], ['O 50,34 26', 'L 50,60 50,94', 'L 34,94 66,94']],
    house: [['L 8,48 50,10 92,48', 'L 20,48 20,90 80,90 80,48'], ['L 40,88 12,88 12,14 88,14 88,88 62,88']],
    stone: [['L 32,92 36,28 52,8 64,26 68,92 32,92'], ['L 14,72 26,34 58,22 86,46 78,78 14,72']],
    well: [['O 50,50 36', 'O 50,50 14'], ['L 16,16 84,16 84,84 16,84 16,16', 'O 50,50 15']],
    water: [['S 6,28 28,16 50,28 72,40 94,28', 'S 6,52 28,40 50,52 72,64 94,52', 'S 6,76 28,64 50,76 72,88 94,76'], ['S 28,6 16,28 28,50 40,72 28,94', 'S 62,6 50,28 62,50 74,72 62,94']],
    sea: [['L 6,24 94,24', 'S 6,54 28,40 50,54 72,68 94,54', 'S 6,82 28,68 50,82 72,96 94,82'], ['S 4,70 24,20 46,30 42,56', 'S 46,70 66,20 90,30 84,56', 'L 4,88 96,88']],
    hill: [['S 4,84 32,26 50,16 68,26 96,84', 'L 4,84 96,84'], ['L 4,86 30,26 50,62 72,14 96,86']],
    sun: [['O 50,50 32', 'D 50,50'], ['O 50,50 17', 'L 50,4 50,20', 'L 50,80 50,96', 'L 4,50 20,50', 'L 80,50 96,50']],
    moon: [['S 66,8 26,26 26,74 66,92', 'S 66,8 50,34 50,66 66,92'], ['S 10,40 28,84 72,84 90,40', 'S 10,40 34,58 66,58 90,40']],
    sunrise: [['L 6,72 94,72', 'S 24,72 34,40 66,40 76,72', 'L 50,28 50,6', 'L 26,34 14,18', 'L 74,34 86,18'], ['L 6,90 94,90', 'O 50,54 20', 'L 34,22 50,8 66,22']],
    sunset: [['L 6,28 94,28', 'S 24,28 34,60 66,60 76,28', 'L 50,72 50,94'], ['L 6,10 94,10', 'O 50,46 20', 'L 34,78 50,92 66,78']],
    shadow: [['L 28,8 28,62', 'L 28,62 90,92', 'L 8,62 48,62'], ['L 10,40 60,90', 'L 10,10 90,90', 'L 40,10 90,60']],
    man: [['O 50,18 13', 'L 50,31 50,62', 'L 50,62 28,94', 'L 50,62 72,94', 'L 18,44 82,44'], ['L 50,8 50,60', 'L 50,60 26,94', 'L 50,60 74,94', 'L 22,30 78,30']],
    woman: [['O 50,18 13', 'L 50,31 20,80 80,80 50,31', 'L 40,80 40,96', 'L 60,80 60,96'], ['L 50,8 50,34', 'L 50,34 18,92 82,92 50,34']],
    child: [['O 50,44 12', 'L 50,56 50,76', 'L 50,76 34,94', 'L 50,76 66,94', 'S 28,60 50,66 72,60'], ['S 20,50 20,92 80,92 80,50', 'O 50,58 14']],
    we: [['O 32,24 11', 'O 68,24 11', 'S 10,88 32,40 50,72 68,40 90,88'], ['L 24,14 24,88', 'L 76,14 76,88', 'S 24,44 50,64 76,44']],
    you: [['O 36,22 12', 'L 36,34 36,92', 'L 36,54 90,54', 'L 74,40 90,54 74,68'], ['S 12,14 50,62 88,14', 'L 50,62 50,94', 'D 50,20']],
    big: [['L 50,4 96,92 4,92 50,4'], ['L 50,96 50,6', 'L 16,38 50,6 84,38', 'L 16,64 50,32 84,64'], ['S 6,60 50,8 94,60', 'S 6,92 50,40 94,92']],
    small: [['L 50,38 70,74 30,74 50,38'], ['L 50,80 50,42', 'L 32,60 50,42 68,60'], ['S 30,66 50,40 70,66']],
    give: [['L 4,66 56,66', 'L 56,66 88,44', 'L 56,66 96,66', 'L 56,66 88,88', 'D 72,26'], ['L 14,16 14,84', 'L 14,50 90,50', 'L 66,28 90,50 66,72']],
    see: [['S 4,50 30,20 70,20 96,50', 'S 4,50 30,80 70,80 96,50', 'O 50,50 13'], ['O 50,34 26', 'D 50,34', 'L 32,58 20,92', 'L 68,58 80,92']],
    go: [['L 34,6 52,50 22,94', 'L 52,50 82,94'], ['S 6,84 26,58 50,64 72,36 94,16', 'L 70,10 94,16 88,42']],
    step: [['S 34,92 22,62 34,34 56,28 74,42 66,66 56,92 34,92', 'D 32,14', 'D 50,8', 'D 68,16'], ['L 34,6 34,82 88,82', 'L 34,54 62,82']],
    not: [['L 14,14 86,86', 'L 86,14 14,86'], ['L 6,50 94,50', 'L 34,14 66,86'], ['S 14,86 14,14 86,14 86,86', 'L 30,50 70,50']],
    of: [['S 62,18 34,34 34,66 62,82'], ['L 50,26 50,74', 'D 50,8'], ['S 30,34 42,66 58,34 70,66']],
    to: [['L 32,16 68,50 32,84'], ['L 50,14 50,86', 'L 34,66 50,86 66,66'], ['S 32,22 66,22 66,78 32,78']],
    does: [['D 50,30', 'D 50,70'], ['O 50,50 16'], ['L 32,28 50,68 68,28']],
    many: [['D 28,68', 'D 50,30', 'D 72,68'], ['O 32,50 14', 'O 68,50 14'], ['S 16,62 32,34 48,62 64,34 80,62']],
    group: [['O 50,50 26'], ['S 20,86 20,16 80,16 80,86'], ['L 14,24 50,82 86,24'], ['S 78,30 50,8 18,34 26,78 62,80 66,48 44,46']]
  };
  // smaller words get less room
  const SLIM = { of: 0.62, to: 0.62, does: 0.6, many: 0.78, small: 0.74 };

  const parse = s => { const k = s[0], n = s.slice(2).split(/[ ,]+/).map(Number); if (k === 'O') { const pts = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI * 2 - 1.2; pts.push([n[0] + Math.cos(a) * n[2], n[1] + Math.sin(a) * n[2]]); } return { k: 'S', ring: true, pts }; } const pts = []; for (let i = 0; i < n.length; i += 2) pts.push([n[i], n[i + 1]]); return { k, pts }; };
  // a smooth line through the points
  function smooth(p, m = 6) { if (p.length < 3) return p; const out = []; for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; for (let j = 0; j < m; j++) { const t = j / m, u = t * t, w = u * t; out.push([0, 1].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * w))); } } out.push(p[p.length - 1]); return out; }
  // fewer corners: keep only points that stand out by more than e
  function plain(p, e) { if (p.length < 3) return p; const [a, b] = [p[0], p[p.length - 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let far = 0, at = 0; for (let i = 1; i < p.length - 1; i++) { const d = l < 1 ? Math.hypot(p[i][0] - a[0], p[i][1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / l; if (d > far) { far = d; at = i; } } return far <= e ? [a, b] : [...plain(p.slice(0, at + 1), e).slice(0, -1), ...plain(p.slice(at), e)]; }

  const HANDS = ['reed', 'wedge', 'stick', 'knob', 'curl'];
  // How the writers of this island write. The first island keeps its signs close to the pictures.
  function hand(seed, level) { const r = rng(seed * 31 + 11), kind = level === 0 ? 'reed' : HANDS[Math.floor(r() * 5)]; return { seed, level, kind, turn: level === 0 ? 0 : [0, 0, 1, 3][Math.floor(r() * 4)], flip: level > 0 && r() < 0.4, lean: level === 0 ? 0 : (r() - 0.5) * 0.4, flat: level === 0 ? 1 : 0.86 + r() * 0.2, worn: level === 0 ? 0 : level === 1 ? 0.25 : 0.2 + r() * 0.5, wide: 7.5 + r() * 2.5 }; }

  function build(h, name, alt, r) {
    const src = SHAPES[name], list = src[alt % src.length].map(parse); let S = list; const small = SLIM[name]; if (h.worn && list.length > 2 && !small && r() < h.worn) S = list.filter((_, i) => i !== list.length - 1);
    const wob = h.level === 0 ? 1.2 : 3, bend = [r() * 6, r() * 6], jig = ([x, y]) => [x + Math.sin(y / 23 + bend[0]) * wob, y + Math.sin(x / 21 + bend[1]) * wob];
    const spin = ([x, y]) => { x -= 50; y -= 50; if (h.flip) x = -x; if (!small || name === 'small') for (let i = 0; i < h.turn; i++) [x, y] = [-y, x]; x += -y * h.lean; y *= h.flat; return [x + 50, y + 50]; };
    const out = []; for (const s of S) {
      if (s.k === 'D') { out.push({ k: 'dot', pts: [spin(jig(s.pts[0]))] }); continue; } let p = s.k === 'S' ? smooth(s.pts) : s.pts; p = p.map(q => spin(s.k === 'S' ? jig(q) : jig(q)));
      if (h.kind === 'reed') out.push({ k: 'line', pts: p }); else if (h.kind === 'wedge') { const q = plain(p, s.ring ? 9 : 10); for (let i = 1; i < q.length; i++) out.push({ k: 'wedge', pts: [q[i - 1], q[i]] }); }
      else if (h.kind === 'stick') { const q = plain(p, 9).map(([x, y]) => [Math.round(x / 14) * 14 + 1, Math.round(y / 14) * 14 + 1]).filter((z, i, a) => !i || z[0] !== a[i - 1][0] || z[1] !== a[i - 1][1]); if (q.length > 1) out.push({ k: 'line', pts: q }); else out.push({ k: 'dot', pts: q }); }
      else if (h.kind === 'knob') { const q = plain(p, 7); out.push({ k: 'line', pts: q }); if (!s.ring) for (const z of [q[0], q[q.length - 1]]) out.push({ k: 'dot', pts: [z] }); }
      else { const q = smooth(plain(p, 5), 7); if (!s.ring && q.length > 1) { const a = q[q.length - 2], b = q[q.length - 1], w = Math.atan2(b[1] - a[1], b[0] - a[0]), side = r() < 0.5 ? -1 : 1; for (let i = 1; i <= 6; i++) { const t = w + side * i * 0.62; const z = q[q.length - 1]; q.push([z[0] + Math.cos(t) * 4.6, z[1] + Math.sin(t) * 4.6]); } } out.push({ k: 'line', pts: q }); }
    } return fitIn(out, small || 1);
  }
  // sit in the middle of the square, and never leave it
  function fitIn(S, size) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const s of S) for (const [x, y] of s.pts) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } const w = c - a, h = d - b, k = Math.min(1, 90 / w, 90 / h); const P = S.map(s => ({ k: s.k, pts: s.pts.map(([x, y]) => [(x - (a + c) / 2) * k + 50, (y - (b + d) / 2) * k + 50]) })); return { strokes: P, w: Math.max(size === 1 ? 52 : 34, w * k), h: h * k }; }

  // a coarse picture of a sign, to tell whether two signs could be taken for each other
  function look(g) { const n = 10, m = new Float32Array(n * n); const dot = (x, y, v) => { const X = x / 100 * n - 0.5, Y = y / 100 * n - 0.5; for (let j = Math.floor(Y) - 1; j <= Y + 2; j++) for (let i = Math.floor(X) - 1; i <= X + 2; i++) if (i >= 0 && j >= 0 && i < n && j < n) m[j * n + i] += v * Math.exp(-((X - i) ** 2 + (Y - j) ** 2) / 0.9); }; for (const s of g.strokes) { if (s.k === 'dot') { dot(s.pts[0][0], s.pts[0][1], 1.6); continue; } for (let i = 1; i < s.pts.length; i++) { const [a, b] = [s.pts[i - 1], s.pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(l / 5)); for (let j = 0; j < k; j++) dot(a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k, l / k / 10); } } let q = 0; for (const v of m) q += v * v; q = Math.sqrt(q) || 1; return m.map(v => v / q); }
  const like = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

  const TOO_CLOSE = 0.86, FIRST = { child: 1, water: 0, sun: 0, moon: 0, not: 0, step: 0 }; // on the first island the signs are the ones closest to pictures
  /* All the signs of one language: a map from the name of a sign to its strokes. No two may look too much alike. */
  function make(seed, level, names) {
    const h = hand(seed, level), out = { hand: h, of: {} }, seen = [], bigAlt = level === 0 ? 0 : Math.floor(rng(seed + 77)() * 3);
    for (const name of names) { const base = Object.values(G.GROUP).includes(name) ? 'group' : name; let best = null; for (let k = 0; k < 24; k++) { const r = rng(seed * 97 + k * 13 + [...name].reduce((s, c) => s * 31 + c.charCodeAt(0), 7) % 9973), alt = base === 'big' || base === 'small' ? bigAlt : level === 0 && k < 12 ? (FIRST[base] || 0) : Math.floor(r() * SHAPES[base].length), g = build(k > 11 ? { ...h, turn: (h.turn + k) % 4, worn: 0 } : h, base, alt, r), l = look(g), worst = seen.reduce((m, q) => Math.max(m, like(l, q)), 0); if (!best || worst < best.worst) best = { g, l, worst }; if (worst < (level === 0 ? 0.92 : TOO_CLOSE)) break; } seen.push(best.l); out.of[name] = best.g; out.worst = Math.max(out.worst || 0, best.worst); } return out;
  }
  // three strokes for three: up to four in a row
  function strokes(n) { const rows = n <= 4 ? [n] : n <= 8 ? [Math.ceil(n / 2), Math.floor(n / 2)] : [4, 4, n - 8], S = [], gap = 17, tall = rows.length === 1 ? 62 : rows.length === 2 ? 38 : 26, most = Math.max(...rows); rows.forEach((m, j) => { const y0 = 50 + (j - (rows.length - 1) / 2) * (tall + 9) - tall / 2; for (let i = 0; i < m; i++) { const x = 50 + (i - (most - 1) / 2) * gap; S.push({ k: 'line', pts: [[x, y0], [x + 1.5, y0 + tall]] }); } }); return { strokes: S, w: (most - 1) * gap + 14, h: 90 }; }

  // draw a sign with a 2D pen: x, y is its middle, s its height; line(width) is set by the caller's style
  function draw(c, g, x, y, s, wide, flip) { const k = s / 100, q = ([a, b]) => [x + (flip ? 50 - a : a - 50) * k, y + (b - 50) * k]; c.lineCap = c.lineJoin = 'round'; for (const t of g.strokes) { if (t.k === 'dot') { const [a, b] = q(t.pts[0]); c.beginPath(); c.arc(a, b, wide * k * 0.86, 0, 7); c.fill(); } else if (t.k === 'wedge') { const [a, b] = t.pts.map(q), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], w = wide * k * 1.25, m = Math.min(l * 0.42, w * 1.7); c.beginPath(); c.moveTo(a[0] - u[1] * w, a[1] + u[0] * w); c.lineTo(a[0] + u[1] * w, a[1] - u[0] * w); c.lineTo(a[0] + u[0] * m + u[1] * w * 0.3, a[1] + u[1] * m - u[0] * w * 0.3); c.lineTo(b[0], b[1]); c.lineTo(a[0] + u[0] * m - u[1] * w * 0.3, a[1] + u[1] * m + u[0] * w * 0.3); c.closePath(); c.fill(); } else { c.lineWidth = wide * k; c.beginPath(); t.pts.map(q).forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); } } }

  // the same sign as a small svg, in the colour of the text around it
  function svg(g, wide, flip, size = 44) { const f = ([x, y]) => (flip ? 100 - x : x).toFixed(1) + ' ' + y.toFixed(1), w = Math.max(40, g.w + 14), n = v => v.toFixed(1); let s = ''; for (const t of g.strokes) { if (t.k === 'dot') { const [a, b] = t.pts[0]; s += `<circle cx="${n(flip ? 100 - a : a)}" cy="${n(b)}" r="${n(wide * 0.86)}" fill="currentColor"/>`; } else if (t.k === 'wedge') { const [a, b] = t.pts, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], W = wide * 1.25, m = Math.min(l * 0.42, W * 1.7), P = [[a[0] - u[1] * W, a[1] + u[0] * W], [a[0] + u[1] * W, a[1] - u[0] * W], [a[0] + u[0] * m + u[1] * W * 0.3, a[1] + u[1] * m - u[0] * W * 0.3], b, [a[0] + u[0] * m - u[1] * W * 0.3, a[1] + u[1] * m + u[0] * W * 0.3]]; s += `<path d="M${P.map(f).join('L')}z" fill="currentColor"/>`; } else s += `<path d="M${t.pts.map(f).join('L')}" fill="none" stroke="currentColor" stroke-width="${n(wide)}" stroke-linecap="round" stroke-linejoin="round"/>`; } return `<svg viewBox="${n(50 - w / 2)} 0 ${n(w)} 100" width="${n(size * w / 100)}" height="${size}" aria-hidden="true">${s}</svg>`; }
  const api = { svg, SHAPES, HANDS, make, strokes, draw, look, like, TOO_CLOSE, smooth }; if (typeof module !== 'undefined') module.exports = api; else globalThis.Signs = api;
})();
