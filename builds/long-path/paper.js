/* Paper: scissors and paper. A shape is a list of points in metres, y up; it is cut out once, with its grain, its bright edge and its shadow, and after that only moved. */
(() => {
  'use strict';
  const doc = typeof document !== 'undefined' ? document : null, sheet = (w, h) => { const c = doc.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  /* "x,y x,y! x,y": a closed outline; ! marks a sharp corner, everything else is rounded */
  const cache = new Map(), parse = s => { if (typeof s !== 'string') return s; let p = cache.get(s); if (!p) { p = s.trim().split(/\s+/).map(q => { const sharp = q.endsWith('!'), [x, y] = (sharp ? q.slice(0, -1) : q).split(',').map(Number); return [x, y, sharp ? 1 : 0]; }); cache.set(s, p); } return p; };
  /* draw a smooth line through the points; k pixels to a metre, y turned over */
  const trace = (g, pts, k, ox = 0, oy = 0, open = false) => {
    const n = pts.length, P = i => pts[open ? Math.max(0, Math.min(n - 1, i)) : (i + n) % n], X = p => ox + p[0] * k, Y = p => oy - p[1] * k;
    g.moveTo(X(pts[0]), Y(pts[0]));
    for (let i = 0; i < (open ? n - 1 : n); i++) { const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2), t = 1 / 6, ux = b[2] ? 0 : (c[0] - a[0]) * t, uy = b[2] ? 0 : (c[1] - a[1]) * t, vx = c[2] ? 0 : (d[0] - b[0]) * t, vy = c[2] ? 0 : (d[1] - b[1]) * t; g.bezierCurveTo(ox + (b[0] + ux) * k, oy - (b[1] + uy) * k, ox + (c[0] - vx) * k, oy - (c[1] - vy) * k, X(c), Y(c)); }
    if (!open) g.closePath();
  };
  const box = pts => pts.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [1e9, 1e9, -1e9, -1e9]);
  /* colours */
  const rgb = h => { if (Array.isArray(h)) return h; const v = parseInt(h.slice(1), 16); return [v >> 16, v >> 8 & 255, v & 255]; }, css = c => (Array.isArray(c) ? `rgb(${c.map(v => Math.round(Math.max(0, Math.min(255, v)))).join(',')})` : c);
  const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return A.map((v, i) => v + (B[i] - v) * t); }, dark = (c, t) => mix(c, '#1c1830', t), light = (c, t) => mix(c, '#fffaf0', t);
  /* how light a colour is to the eye, and the difference between two (4.5 is easy to read) */
  const lum = c => { const [r, g, b] = rgb(c).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }, contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  /* a paper you can write on: the colour, made a little lighter if neither ink would be readable, and the ink for it */
  const INK = '#241a30', PALE = '#fff8e8', label = c => { for (let t = 0; t < 1; t += 0.04) { const q = light(c, t); if (contrast(q, PALE) >= 4.7) return [css(q), PALE]; if (contrast(q, INK) >= 4.7) return [css(q), INK]; } return ['#ffffff', INK]; };
  /* a repeatable dice */
  const dice = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const hash = (a, b = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  /* the grain: fibres and specks, dark and light, laid over everything that is cut */
  let grainTile = null; const grain = () => {
    if (grainTile) return grainTile; const S = 256, c = sheet(S, S), g = c.getContext('2d'), im = g.createImageData(S, S), r = dice(11), soft = new Float32Array(S * S);
    for (let i = 0; i < S * S; i++) soft[i] = r() - 0.5; const at = (x, y) => soft[((y + S) % S) * S + (x + S) % S];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const v = at(x, y) * 0.5 + (at(x + 1, y) + at(x - 1, y) + at(x, y + 1) + at(x, y - 1)) * 0.32, i = (y * S + x) * 4, a = Math.min(1, Math.abs(v)) * 40; im.data[i] = im.data[i + 1] = im.data[i + 2] = v > 0 ? 255 : 20; im.data[i + 3] = a; }
    g.putImageData(im, 0, 0); g.lineWidth = 0.7;
    for (let i = 0; i < 90; i++) { const x = r() * S, y = r() * S, a = r() * 6.3, l = 6 + r() * 16; g.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,.13)' : 'rgba(30,20,40,.09)'; for (const [dx, dy] of [[0, 0], [S, 0], [0, S], [-S, 0], [0, -S]]) { g.beginPath(); g.moveTo(x + dx, y + dy); g.quadraticCurveTo(x + dx + Math.cos(a) * l * 0.5 + r() * 3, y + dy + Math.sin(a) * l * 0.5, x + dx + Math.cos(a) * l, y + dy + Math.sin(a) * l); g.stroke(); } }
    return (grainTile = c);
  };
  const rub = (g, w, h, a = 1) => { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = a; g.fillStyle = g.createPattern(grain(), 'repeat'); g.fillRect(0, 0, w, h); g.restore(); };
  /* cut one piece. part: { pts, fill, marks }. Gives { c, x, y }: the picture and where its corner lies from the creature's own zero, in pixels */
  let table = null; const scrap = (w, h) => { if (!table) table = sheet(512, 512); if (table.width < w || table.height < h) { table.width = Math.max(table.width, Math.ceil(w)); table.height = Math.max(table.height, Math.ceil(h)); } const g = table.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, Math.ceil(w) + 1, Math.ceil(h) + 1); return table; };
  const cut = (part, k, tint, shade = 1, onto = null) => {
    const pts = parse(part.pts), b = box(pts), pad = Math.ceil(4 + 7 * shade), w = (b[2] - b[0]) * k + pad * 2, h = (b[3] - b[1]) * k + pad * 2, ox = pad - b[0] * k, oy = pad + b[3] * k, body = onto ? scrap(w, h) : sheet(w, h), g = body.getContext('2d'), c = tint(part.fill);
    g.beginPath(); trace(g, pts, k, ox, oy); g.fillStyle = css(c); g.fill(); g.save(); g.clip();
    for (const m of part.marks || []) { g.beginPath(); if (m.r) { const q = parse(m.at)[0]; g.arc(ox + q[0] * k, oy - q[1] * k, m.r * k, 0, 7); } else trace(g, parse(m.pts), k, ox, oy, !!m.line); const col = css(tint(m.fill)); if (m.line) { g.strokeStyle = col; g.lineWidth = Math.max(0.8, m.line * k); g.lineCap = g.lineJoin = 'round'; g.stroke(); } else { g.fillStyle = col; g.fill(); } }
    /* the light catches the upper edge of the cut */
    g.beginPath(); trace(g, pts, k, ox + 0.6, oy + 1.1); g.rect(w + 9, -9, -w - 18, h + 18); g.fillStyle = 'rgba(255,252,240,.34)'; g.fill('evenodd'); g.beginPath(); trace(g, pts, k, ox - 0.4, oy - 1); g.rect(w + 9, -9, -w - 18, h + 18); g.fillStyle = 'rgba(24,16,44,.16)'; g.fill('evenodd');
    g.restore(); rub(g, w, h);
    const out = onto ? null : sheet(w, h), o = onto ? onto.g : out.getContext('2d'); o.save(); if (shade > 0) { o.shadowColor = `rgba(20,12,40,${0.34 * Math.min(1, 0.5 + shade / 2)})`; o.shadowBlur = 4 * shade + 1; o.shadowOffsetX = -1.6 * shade; o.shadowOffsetY = 2.6 * shade; } if (onto) { const a = Math.ceil(w), b = Math.ceil(h); o.drawImage(body, 0, 0, a, b, onto.x - ox, onto.y - oy, a, b); } else o.drawImage(body, 0, 0); o.restore(); return { c: out, x: -ox, y: -oy };
  };
  /* a puppet: pieces with a joint each. on: the piece it hangs on. swing: [how far, how fast, when] */
  let api; const kept = { all: new Set(), px: 0 }; class Puppet {
    constructor(def) { this.def = def; this.parts = def.parts.map((p, i) => ({ ...p, i, joint: p.at ? parse(p.at)[0] : [0, 0], up: p.on ? def.parts.findIndex(q => q.id === p.on) : -1 })); this.made = new Map(); const deep = p => (p.up < 0 ? 0 : 1 + deep(this.parts[p.up])); this.seq = [...this.parts].sort((a, b) => deep(a) - deep(b)); }
    /* the pieces of a puppet, cut for one size and one paper. They are kept until there are too many; then the ones not seen for longest go */
    sprites(k, tint, key, shade, until = Infinity) {
      const q = Math.max(2, Math.round(k * 4) / 4), name = `${q}|${key}`; let s = this.made.get(name); if (!s) this.made.set(name, s = { k: q, list: [], px: 0, of: this, name }); while (s.list.length < this.parts.length) { if (performance.now() >= until) return null; const c = cut(this.parts[s.list.length], q, tint, shade); s.list.push(c); s.px += c.c.width * c.c.height; kept.px += c.c.width * c.c.height; }
      s.at = performance.now(); kept.all.delete(s); kept.all.add(s); if (kept.px > 26e6) for (const o of kept.all) { if (kept.px < 20e6 || s.at - o.at < 3000) break; kept.all.delete(o); o.of.made.delete(o.name); kept.px -= o.px; } return s;
    }
    /* the angle of every piece at a moment; pose: angles given by hand, by id */
    draw(g, x, y, k, o = {}) {
      const { tint = c => c, key = '', t = 0, flip = false, pose = null, shade = 1, lie = 1, turn = 0, hide = null } = o, S = this.sprites(k * api.density, tint, key, shade * api.density), f = k / S.k, M = [];
      g.save(); g.translate(x, y); if (flip) g.scale(-1, 1); if (turn) g.rotate(-turn); if (lie !== 1) g.scale(1, lie); g.scale(f, f);
      const base = g.getTransform();
      for (const p of this.seq) { const sw = p.swing, a = pose && pose[p.id] !== undefined ? pose[p.id] : sw ? sw[0] * Math.sin(t * sw[1] + (sw[2] || 0)) : 0, m = p.up >= 0 ? DOMMatrix.fromMatrix(M[p.up]) : DOMMatrix.fromMatrix(base), jx = p.joint[0] * S.k, jy = -p.joint[1] * S.k; if (a) { m.translateSelf(jx, jy); m.rotateSelf(-a * 57.29578); m.translateSelf(-jx, -jy); } M[p.i] = m; }
      for (const p of this.order || (this.order = [...this.parts].sort((a, b) => (a.z || 0) - (b.z || 0) || a.i - b.i))) { if (hide && hide.includes(p.id)) continue; g.setTransform(M[p.i]); const s = S.list[p.i]; g.drawImage(s.c, s.x, s.y); }
      g.restore();
    }
  }
  api = { density: 1, sheet, parse, trace, box, rgb, css, mix, dark, light, lum, contrast, label, INK, PALE, dice, hash, grain, rub, cut, Puppet }; if (typeof module !== 'undefined') module.exports = api; else globalThis.Paper = api;
})();
