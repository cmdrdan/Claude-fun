/* Atlas of nowhere: where the lettering goes.
   Labels are placed for one zoom step at a time and then grow and shrink with
   the map until the next step, so two that do not touch at the step never touch
   between steps. Important names choose first; the rest fit round them. */
(function (root) {
  const factory = function labels(A) {
    'use strict';
    const { nearest, clamp, lerp } = A.core;

    /* widths of the lettering (Fondamento, in hundredths of the size), so the
       layout is the same in a test as on the page */
    const CH = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,-'’()&øØæÆðþÞđßłŁ";
    const WR = [69, 60, 68, 76, 55, 53, 80, 81, 36, 35, 80, 55, 108, 89, 86, 60, 86, 70, 56, 61, 84, 72, 106, 81, 61, 61, 45, 55, 46, 57, 43, 36, 47, 54, 28, 26, 52, 27, 76, 56, 54, 55, 58, 43, 41, 33, 57, 52, 75, 53, 56, 44, 72, 37, 54, 54, 66, 54, 63, 48, 59, 63, 24, 23, 24, 58, 19, 22, 46, 46, 106, 54, 86, 66, 91, 55, 54, 60, 57, 62, 30, 55];
    const table = {}; [...CH].forEach((c, i) => { table[c] = WR[i] / 100; });
    const adv = (c) => { if (table[c] !== undefined) return table[c]; const b = c.normalize('NFD')[0]; return (table[c] = table[b] !== undefined ? table[b] : 0.6); };
    const width = (t) => { let s = 0; for (const c of t) s += adv(c); return s; };

    /* boxes already taken */
    function Field() {
      const C = 48, M = new Map();
      const each = (b, f) => { for (let i = Math.floor(b[0] / C); i <= Math.floor(b[2] / C); i++) for (let j = Math.floor(b[1] / C); j <= Math.floor(b[3] / C); j++) if (f(i * 65536 + j)) return true; return false; };
      return {
        hits: (b, pad) => { const x0 = b[0] - pad, y0 = b[1] - pad, x1 = b[2] + pad, y1 = b[3] + pad; return each([x0, y0, x1, y1], (k) => { const q = M.get(k); if (q) for (const o of q) if (o[0] < x1 && o[2] > x0 && o[1] < y1 && o[3] > y0) return true; return false; }); },
        add: (b) => { each(b, (k) => { let q = M.get(k); if (!q) M.set(k, (q = [])); q.push(b); return false; }); }
      };
    }
    const any = (F, bs, pad) => { for (const b of bs) if (F.hits(b, pad)) return true; return false; };

    /* letters set along a path, one by one. p is a flat list of points in pixels */
    function along(p, text, size, gap, start, lift) {
      const n = p.length / 2, cum = [0]; for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.sqrt((p[2 * i] - p[2 * i - 2]) ** 2 + (p[2 * i + 1] - p[2 * i - 1]) ** 2));
      const out = [], boxes = []; let d = start, i = 1, bend = 0, turn = 0, first = null, prev = null;
      const at = (t) => { while (i < n - 1 && cum[i] < t) i++; while (i > 1 && cum[i - 1] > t) i--; const k = (t - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]); return [lerp(p[2 * i - 2], p[2 * i], k), lerp(p[2 * i - 1], p[2 * i + 1], k)]; };
      for (const c of text) {
        const w = adv(c) * size, mid = d + w / 2; if (mid > cum[n - 1] || mid < 0) return null;
        const h = Math.max(w * 0.5, size * 0.55), a = at(Math.max(0, mid - h)), b = at(Math.min(cum[n - 1], mid + h)), q = at(mid), dx = b[0] - a[0], dy = b[1] - a[1], L = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / L, uy = dy / L;
        const x = q[0] + uy * lift, y = q[1] - ux * lift, ang = Math.atan2(uy, ux);
        if (prev !== null) { let da = ang - prev; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; if (Math.abs(da) > 0.42) return null; bend += Math.abs(da); turn = Math.max(turn, Math.abs(ang - first)); } else first = ang; prev = ang;
        if (c !== ' ') { out.push({ c, x, y, a: ang }); const hw = w / 2, hh = size * 0.42, ex = Math.abs(ux) * hw + Math.abs(uy) * hh, ey = Math.abs(uy) * hw + Math.abs(ux) * hh; boxes.push([x - ex, y - ey, x + ex, y + ey]); }
        d += w + gap;
      }
      return { glyphs: out, boxes, bend, turn, end: d - gap };
    }
    // an evenly spaced, softened copy of a line
    function ease(p, step, rounds) {
      const n = p.length / 2, o = [p[0], p[1]]; let carry = 0; for (let i = 1; i < n; i++) { let ax = p[2 * i - 2], ay = p[2 * i - 1]; const bx = p[2 * i], by = p[2 * i + 1], L = Math.sqrt((bx - ax) ** 2 + (by - ay) ** 2); let d = step - carry; while (d <= L) { o.push(ax + (bx - ax) * d / L, ay + (by - ay) * d / L); d += step; } carry = L - (d - step); }
      if (o.length < 6) return p.slice(); const m = o.length / 2;
      for (let k = 0; k < rounds; k++) { let px = o[0], py = o[1]; for (let i = 1; i < m - 1; i++) { const x = o[2 * i], y = o[2 * i + 1]; o[2 * i] = x * 0.5 + (px + o[2 * i + 2]) * 0.25; o[2 * i + 1] = y * 0.5 + (py + o[2 * i + 3]) * 0.25; px = x; py = y; } }
      return o;
    }
    const flip = (p) => { const o = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i], p[i + 1]); return o; };

    /* town pictures: half width and height in pixels for each rank */
    const ICON = [[4, 4], [6.5, 5.5], [9.5, 7.5], [13, 10], [17, 13]], TEXT = [11.5, 12.5, 14.5, 17, 20];
    const grow = (L) => clamp(Math.pow(2, L * 0.07), 0.86, 1.25), near = (L) => grow(L) * clamp(1 + 0.27 * (L - 2), 1, 2.4); // towns get larger and fuller close to

    /* the axis of a realm: a gentle curve through its land */
    function axis(w, cells) {
      const X = w.mesh.x, Y = w.mesh.y, n = cells.length; let mx = 0, my = 0; for (const i of cells) { mx += X[i]; my += Y[i]; } mx /= n; my /= n;
      let a = 0, b = 0, c = 0; for (const i of cells) { const dx = X[i] - mx, dy = Y[i] - my; a += dx * dx; b += dx * dy; c += dy * dy; }
      c *= 0.86; const T = (a - c) / 2, D = Math.sqrt(T * T + b * b); let ux = b, uy = (a + c) / 2 + D - a; if (Math.abs(ux) + Math.abs(uy) < 1e-6) { ux = 1; uy = 0; } const L = Math.sqrt(ux * ux + uy * uy); ux /= L; uy /= L; if (ux < 0) { ux = -ux; uy = -uy; }
      if (uy > 0.86 || uy < -0.86) { const q = uy > 0 ? 0.86 : -0.86; ux = Math.sqrt(1 - q * q); uy = q; } // never quite upright
      let s2 = 0, s3 = 0, s4 = 0, v0 = 0, v2 = 0, lo = 1e9, hi = -1e9; for (const i of cells) { const t = (X[i] - mx) * ux + (Y[i] - my) * uy, v = (Y[i] - my) * ux - (X[i] - mx) * uy; s2 += t * t; s4 += t * t * t * t; v0 += v; v2 += v * t * t; if (t < lo) lo = t; if (t > hi) hi = t; }
      const den = n * s4 * 1.25 - s2 * s2, C = den > 0 ? (n * v2 - s2 * v0) / den : 0, C0 = (v0 - C * s2) / n, half = (hi - lo) / 2, k = clamp(C, -0.5 / half, 0.5 / half);
      return { mx, my, ux, uy, lo, hi, C: k, C0, pts: (dt, dv) => { const p = []; for (let q = 0; q <= 24; q++) { const t = lerp(lo - half * 0.12, hi + half * 0.12, q / 24) + dt, v = C0 + k * t * t + dv; p.push(mx + ux * t - uy * v, my + uy * t + ux * v); } return p; } };
    }

    /* o: { year, realms: cell -> realm id or -1, borders: bool, quick: bool } */
    function layout(w, L, o) {
      const s = Math.pow(2, L / 2), W = A.when, H = w.history, y = o.year, m = w.mesh, F = Field(), Fi = Field(), out = [], icons = [], g = grow(L), gi = near(L);
      const cellAt = (px, py) => nearest(m, clamp(px / s, 1, m.W - 1), clamp(py / s, 1, m.H - 1));
      const wetAt = (px, py) => px < 0 || py < 0 || px > m.W * s || py > m.H * s || w.sea[cellAt(px, py)] === 1;
      const put = (l, boxes) => { for (const b of boxes) F.add(b); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const b of boxes) { x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); } l.boxes = boxes; l.x0 = x0; l.y0 = y0; l.x1 = x1; l.y1 = y1; out.push(l); return l; };
      const flat = (l, x, yy) => { l.x = x; l.y = yy; return l; }; // x: middle of the text, y: baseline
      const box = (text, size, x, yy, tall) => { const h = width(text) * size / 2; return [x - h, yy - size * (tall ? 0.8 : 0.7), x + h, yy + size * 0.22]; };

      /* 1. which towns are shown */
      const T = []; for (const t of H.towns) if (W.alive(t, y)) { const p = W.pop(t, y), R = W.realmOf(t, y), cap = R >= 0 && W.capital(H.realms[R], y) === t.id, k = W.rank(p); T.push({ t, p, k, cap, v: (cap ? 14000 : 0) + p + t.peak * 0.25 }); }
      T.sort((a, b) => b.v - a.v || a.t.id - b.t.id);
      const minK = L <= -3 ? 3 : L <= -1 ? 2 : L <= 1 ? 1 : 0, roomy = L <= -3 ? 13 : L <= 0 ? 7 : 3;
      let shown = 0; const least = L <= -3 ? 4 : L <= -1 ? 9 : 16;
      for (const q of T) {
        if (!q.cap && q.k < minK && shown >= least) continue; const d = ICON[q.k], hw = d[0] * (q.k > 1 ? 1.1 : 1) + (q.k > 1 ? 1.6 : 0), x = q.t.x * s, yy = q.t.y * s, b = [x - hw * gi, yy - d[1] * gi * 1.5, x + hw * gi, yy + d[1] * gi * 0.6], light = L >= 1 && q.t.works.some((z) => z.kind === 'light' && W.open(z, y)); if (light) b[2] += 9 * gi; if (Fi.hits(b, roomy)) continue; Fi.add(b); F.add(b);
        icons.push({ town: q.t.id, x, y: yy, k: q.k, cap: q.cap, light, b, g: gi }); shown++;
      }

      if (o.block) for (const q of o.block) F.add([q[0] * s, q[1] * s, q[2] * s, q[3] * s]); // the plaque, buttons and scale bar

      /* 2. realms, set wide across their land */
      if (o.realms && o.borders !== false) {
        const by = new Map(); for (let i = 0; i < m.n; i++) { const R = o.realms[i]; if (R >= 0) { if (!by.has(R)) by.set(R, []); by.get(R).push(i); } }
        // a realm in pieces is named on its largest piece
        const piece = (cells) => { const all = new Set(cells); let best = []; for (const c of cells) { if (!all.has(c)) continue; const g = [c]; all.delete(c); for (let k = 0; k < g.length; k++) for (let e = m.off[g[k]]; e < m.off[g[k] + 1]; e++) { const j = m.nbr[e]; if (all.has(j)) { all.delete(j); g.push(j); } } if (g.length > best.length) best = g; } return best; };
        const list = [...by].map(([R, cells]) => [R, piece(cells)]).sort((a, b) => b[1].length - a[1].length || a[0] - b[0]);
        for (const [R, cells] of list) {
          const area = cells.length * m.step * m.rowH * s * s; if (area < 2600) continue; const G = axis(w, cells), text = H.realms[R].name.text.toLocaleUpperCase('en'), len = (G.hi - G.lo) * s, em = width(text); let best = null;
          for (const f of [0.115, 0.098, 0.082, 0.068, 0.056]) {
            const size = clamp(Math.sqrt(area) * f * Math.min(1, 7 / text.length + 0.25), 9.5, 46), gap = clamp((len * 0.62 - em * size) / Math.max(1, text.length - 1), size * 0.06, size * 0.85), tw = em * size + gap * (text.length - 1); if (tw > len * 1.02) continue;
            for (const dv of [0, 0.1, -0.1, 0.2, -0.2, 0.32, -0.32, 0.45, -0.45]) for (const dt of [0, 0.1, -0.1, 0.2, -0.2]) {
              const p = G.pts(dt * (G.hi - G.lo), dv * Math.sqrt(area) / s * 0.6).map((v) => v * s); let tot = 0; for (let i = 2; i < p.length; i += 2) tot += Math.sqrt((p[i] - p[i - 2]) ** 2 + (p[i + 1] - p[i - 1]) ** 2);
              const a = along(p, text, size, gap, (tot - tw) / 2, 0); if (!a || any(F, a.boxes, 2.5)) continue; let off = 0; for (const q of a.glyphs) { if (o.realms[cellAt(q.x, q.y)] !== R) off++; } if (off > text.length * 0.34) continue;
              const cost = off * 1.4 + Math.abs(dv) * 6 + Math.abs(dt) * 5 + (0.115 - f) * 90; if (!best || cost < best.cost) best = { cost, a, size };
            }
            if (best) break;
          }
          if (best) put({ id: 'r' + R, k: 'realm', ref: R, kind: 'realm', text, size: best.size, glyphs: best.a.glyphs, hue: H.realms[R].hue }, best.a.boxes);
        }
      }

      const cut = (b, x, yy) => o.frame && (b[0] < o.frame[0] * s + 3 && x > o.frame[0] * s || b[2] > o.frame[2] * s - 3 && x < o.frame[2] * s || b[1] < o.frame[1] * s + 3 && yy > o.frame[1] * s); // would run off the sheet
      /* 3. towns: eight places round each picture, best first */
      const town = (q) => {
        const t = H.towns[q.town], name = A.chronicle.nameAt(t, y).text, size = (q.cap ? Math.max(15, TEXT[q.k]) : TEXT[q.k]) * g, tw = width(name) * size, dx = q.b[2] - q.x + 3, up = q.y - q.b[1], dn = q.b[3] - q.y; let best = null;
        const C = [[dx + tw / 2, size * 0.24, 0], [-dx - tw / 2, size * 0.24, 1.2], [dx * 0.75 + tw / 2, -up * 0.75, 1], [dx * 0.75 + tw / 2, dn + size * 0.55, 1.1], [0, dn + size * 0.86, 1.5], [0, -up - size * 0.3, 1.4], [-dx * 0.75 - tw / 2, -up * 0.75, 2], [-dx * 0.75 - tw / 2, dn + size * 0.55, 2.1]];
        const had = o.keep && o.keep['t' + t.id];
        C.forEach((c, i) => {
          const x = q.x + c[0], yy = q.y + c[1], b = box(name, size, x, yy); if (F.hits(b, 1.6)) return; let wet = 0, rv = 0; for (let k = 0; k < 7; k++) { const px = lerp(b[0], b[2], k / 6), py = yy - size * 0.25; if (wetAt(px, py)) wet++; else { const e = cellAt(px, py); if (w.riverOf[e] >= 0 && w.flow[e] > 3000) rv++; if (o.realms && k && o.realms[e] !== o.realms[t.cell]) rv += 0.4; } }
          const cost = c[2] + Math.min(wet, 7 - wet) * 1.1 + rv * 0.35 + (t.coast && wet < 4 ? 0.8 : 0) - (had === i ? 1.6 : 0); if (cut(b, q.x, q.y)) return; if (!best || cost < best.cost) best = { cost, x, y: yy, b, i, wet };
        });
        if (best) put(flat({ id: 't' + t.id, k: 'town', ref: t.id, kind: 'town', text: name, size, cap: q.cap, slot: best.i, wet: best.wet > 6 }, best.x, best.y), [best.b]); return !!best;
      };
      for (const q of icons) if (q.cap || q.k >= 3) town(q);

      /* 4. what the land itself is called */
      const feat = w.features.filter((f) => f.name && !f.nameless), kind = (k) => feat.filter((f) => f.kind === k);
      const arc = (f, text, size, x, yy, bow) => { const h = width(text) * size * 0.62, p = []; for (let k = 0; k <= 16; k++) { const u = k / 8 - 1; p.push(x + u * h, yy + (u * u - 0.33) * bow * h); } let tot = 0; for (let i = 2; i < p.length; i += 2) tot += Math.sqrt((p[i] - p[i - 2]) ** 2 + (p[i + 1] - p[i - 1]) ** 2); const gap = size * 0.12, tw = width(text) * size + gap * (text.length - 1); return along(p, text, size, gap, (tot - tw) / 2, 0); };
      for (const f of kind('sea')) { let done = false; for (const less of [1, 0.78, 0.6]) {
        const em = width(f.label), size = clamp(f.room * s * 1.5 / em, 12, 40) * less, hw = em * size * 0.6; if (done || size < 11 || hw > f.room * s * 1.7) continue; const spots = [[0, 0], [0, -0.3], [0, 0.3], [0.3, 0], [-0.3, 0]];
        // when the whole sheet is in view, keep sea names inside its edges and clear of the plaque
        if (o.frame) { const [a, b, c, d] = o.frame, pad = hw + 12, x0 = f.x * s, y0 = f.y * s, X = clamp(x0, a * s + pad, Math.max(a * s + pad, c * s - pad)), Y = clamp(y0, b * s + size * 1.4, d * s - size * 1.4), r = f.room * s; spots.length = 0; for (const e of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.5, -1.5]) for (const k of [0, 0.5, -0.5, 1, -1]) { const xx = clamp(X + k * r, a * s + pad, Math.max(a * s + pad, c * s - pad)), yy = clamp(Y + e * r, b * s + size * 1.4, d * s - size * 1.4); spots.push([(xx - x0) / r, (yy - y0) / r]); } }
        for (const [dx, dy] of spots) { if (done) break; const a = arc(f, f.label, size, (f.x + dx * f.room) * s, (f.y + dy * f.room) * s, -0.1); if (!a || any(F, a.boxes, size * 0.9) || a.glyphs.some((q) => { const r = size * 0.62, p = Math.max(3, r / 3); for (let v = -r; v <= r * 0.8; v += p) for (let u = -r; u <= r; u += p) if (!wetAt(q.x + u, q.y + v)) return true; return false; })) continue; put({ id: 'f' + f.id, k: 'feature', ref: f.id, kind: 'sea', text: f.label, size, glyphs: a.glyphs, wet: true }, a.boxes); done = true; }
      } }
      const AREA = { range: [11.5, 23, 0.9], wood: [11.5, 19, 0.5], desert: [12, 24, 0.9], steppe: [12, 22, 0.7], heath: [11.5, 18, 0.5], marsh: [11, 15, 0.2], island: [11.5, 20, 0.2] };
      const area = (f) => {
        const A0 = AREA[f.kind], em = width(f.label); if (!f.spine) return false; const len = f.spine.len * s; let size = clamp(len / em * 0.62, A0[0], A0[1]) * Math.sqrt(g); if (em * size > len * (f.kind === 'island' || f.kind === 'marsh' ? 1.25 : 1.0)) return false;
        const gap = clamp((len * 0.7 - em * size) / (f.label.length - 1), 0, size * A0[2]), tw = em * size + gap * (f.label.length - 1), wide = Math.max(f.spine.wide * s, size * 0.8), base = []; f.spine.pts.forEach((p) => base.push(p[0] * s, p[1] * s));
        // stretch both ends a little so that letters can overhang
        const n = base.length, ex = (a, b) => [base[a] + (base[a] - base[b]) * 2.2, base[a + 1] + (base[a + 1] - base[b + 1]) * 2.2], line = [...ex(0, 2), ...base, ...ex(n - 2, n - 4)]; let best = null;
        for (const dv of [0, 0.45, -0.45, 0.9, -0.9]) for (const dt of [0, 0.12, -0.12, 0.24, -0.24]) {
          const p = []; for (let i = 0; i < line.length; i += 2) p.push(line[i] - f.spine.uy * dv * wide + 0, line[i + 1] + f.spine.ux * dv * wide); let tot = 0; for (let i = 2; i < p.length; i += 2) tot += Math.sqrt((p[i] - p[i - 2]) ** 2 + (p[i + 1] - p[i - 1]) ** 2);
          const a = along(p, f.label, size, gap, (tot - tw) / 2 + dt * len, 0); if (!a || any(F, a.boxes, 1.6)) continue; let sea = 0; for (const q of a.glyphs) if (wetAt(q.x, q.y)) sea++; const cost = Math.abs(dv) * 2 + Math.abs(dt) * 6 + sea * (f.kind === 'island' ? 0.1 : 0.8) + a.bend; if (sea > a.glyphs.length * 0.4 && f.kind !== 'island') continue; if (!best || cost < best.cost) best = { cost, a };
        }
        if (!best) return false; put({ id: 'f' + f.id, k: 'feature', ref: f.id, kind: f.kind, text: f.label, size, glyphs: best.a.glyphs }, best.a.boxes); return true;
      };
      // a name beside a small thing: pr is the space it needs, wantWet true for water
      const beside = (f, size, spots, wantWet) => { const em = width(f.label) * size; let best = null; spots.forEach((c, i) => { const x = f.x * s + c[0], yy = f.y * s + c[1] + size * 0.24, px = x + (c[2] || 0) * em / 2, b = box(f.label, size, px, yy); if (F.hits(b, 1.8) || cut(b, f.x * s, f.y * s)) return; let wet = 0; for (let k = 0; k < 7; k++) if (wetAt(lerp(b[0], b[2], k / 6), yy - size * 0.24)) wet++; const bad = wantWet === null ? Math.min(wet, 7 - wet) : wantWet ? 7 - wet : wet; if (bad > 3 && wantWet !== null) return; const cost = i * 0.3 + bad * 1.5; if (!best || cost < best.cost) best = { cost, x: px, y: yy, b, wet }; }); if (!best) return false; put(flat({ id: 'f' + f.id, k: 'feature', ref: f.id, kind: f.kind, text: f.label, size, wet: best.wet > 6 }, best.x, best.y), [best.b]); return true; };
      for (const f of kind('range')) area(f);
      const isl = (f) => { if (area(f)) return; const r = Math.sqrt(f.size / 3.14) * m.step * s; if (r < 5 || L < 0 && r < 16) return; beside(f, 12 * g, [[0, r + 12], [r + 6, 0, 1], [-r - 6, 0, -1], [0, -r - 10], [r * 0.7 + 4, r * 0.7 + 6, 1], [-r * 0.7 - 4, r * 0.7 + 6, -1]], null); };
      for (const f of kind('island')) isl(f);
      const water = (f) => {
        const r = Math.sqrt(f.size / 3.14) * m.step * s, em = width(f.label), size = clamp(r * 1.7 / em, 11.5, 22) * Math.sqrt(g); if (r < (f.kind === 'lake' ? 7 : 15)) return; const h = r * 0.35;
        if (f.kind === 'lake') { if (em * size < r * 1.9 && beside(f, size, [[0, 0], [0, h], [0, -h]], null)) return; if (L < -1 && r < 12) return; const e = r * 1.05 + 5; beside(f, 12 * g, [[e, 0, 1], [-e, 0, -1], [0, e + 6], [0, -e - 4], [e * 0.7, e * 0.7, 1], [-e * 0.7, e * 0.7, -1], [e * 0.7, -e * 0.7, 1]], null); return; }
        beside(f, size, [[0, 0], [0, h], [0, -h], [h, 0], [-h, 0], [r * 0.3, 0, 1], [-r * 0.3, 0, -1], [0, 2 * h], [0, -2 * h]], true);
      };
      for (const f of kind('gulf')) water(f); for (const f of kind('lake')) water(f); for (const f of kind('bay')) water(f);

      /* 5. rivers, along the bank */
      const river = (f) => {
        const v = w.rivers[f.river]; let p = [], run = []; for (const c of [...v.cells, -1]) { if (c >= 0 && w.lakeOf[c] < 0 && !w.sea[c]) run.push(m.x[c] * s, m.y[c] * s); else { if (run.length > p.length) p = run; run = []; } } if (p.length < 8) return; // the longest stretch without a lake in it
        const size = clamp(10.6 + Math.sqrt(v.flow) * 0.012, 11.2, 16) * g, tw = width(f.label) * size + size * 0.05 * f.label.length; let q = ease(p, 5, Math.round(7 + size * 0.5)); let tot = (q.length / 2 - 1) * 5; if (tot < tw * 1.25) return;
        const reps = Math.max(1, Math.floor(tot / 760)); let n = 0; for (let r = 0; r < reps; r++) {
          let best = null; for (const fwd of [q, flip(q)]) for (const side of [1, -1]) for (let st = tot * r / reps + 6; st < tot * (r + 1) / reps - tw * (reps > 1 ? 0 : 1) - 4 && st + tw < tot; st += Math.max(9, tot / 60)) {
            const lift = side * (size * 0.5 + clamp(Math.sqrt(v.flow) * 0.011 * Math.sqrt(s), 1, 6)), a = along(fwd, f.label, size, size * 0.05, st, lift); if (!a) continue; const G = a.glyphs, dx = G[G.length - 1].x - G[0].x; if (dx < tw * 0.12 || a.turn > 1.25) continue; if (any(F, a.boxes, 1.4)) continue;
            const mid = (st + tw / 2) / tot, cost = a.bend * 2.2 + a.turn + Math.abs(mid - (r + 0.5) / reps) * 1.6 * reps + (side < 0 ? 0.35 : 0) + (1 - dx / tw) * 2; if (!best || cost < best.cost) best = { cost, a };
          }
          if (best) put({ id: 'f' + f.id + (n++ ? '.' + n : ''), k: 'feature', ref: f.id, kind: 'river', text: f.label, size, glyphs: best.a.glyphs }, best.a.boxes);
        }
      };
      const rv = kind('river'), nr = L < -2 ? 2 : L < 0 ? 5 : L < 1 ? 10 : 99; rv.slice(0, nr).forEach(river);
      for (const q of icons) if (!q.cap && q.k === 2) town(q);

      /* 6. everything else, as room allows */
      for (const f of kind('peak')) { if (L < 1 && f.rank > 0 && !f.fire) continue; if (L < -1) continue; const u = 13 * g + 8 * Math.max(0, s - 1); beside(f, 11.5 * g, [[0, -u - 8], [u, -4, 1], [-u, -4, -1], [0, 15]], null); }
      for (const k of ['desert', 'steppe', 'wood', 'heath', 'marsh']) for (const f of kind(k)) area(f);
      for (const f of kind('strait')) if (L >= 0) beside(f, 12 * g, [[0, 0], [8, 0, 1], [-8, 0, -1], [0, 14], [0, -14]], true);
      for (const f of kind('cape')) if (L >= -1) { const [a, b] = f.out || [1, 0], n = Math.sqrt(a * a + b * b) || 1, x = a / n, yy = b / n, d = 7 + 2 * s; const side = Math.abs(x) < 0.35 ? 0 : x > 0 ? 1 : -1; beside(f, 12 * g, [[x * d + side * 2, yy * (d + 5), side], [x * d * 1.6, yy * (d + 14), side], [side * 9, yy * 6, side], [0, yy > 0 ? 18 + d : -14 - d, 0]], true); }
      for (const f of kind('pass')) if (L >= 1) beside(f, 11.5 * g, [[0, 12], [8, 0, 1], [-8, 0, -1]], null);
      for (const q of icons) if (!q.cap && q.k < 2) town(q);
      if (L >= 1) for (const t of H.towns) if (t.end !== null && t.end !== undefined && t.end <= y) {
        const x = t.x * s, yy = t.y * s, b = [x - 8 * g, yy - 8 * g, x + 7 * g, yy + 3 * g]; if (F.hits(b, 1)) continue; F.add(b); icons.push({ town: t.id, x, y: yy, k: 0, ruin: true, b, g });
        const text = A.chronicle.nameAt(t, y).text + ' (gone)', size = 11.5 * g, tw = width(text) * size; for (const [cx, cy] of [[tw / 2 + 11 * g, 3], [-tw / 2 - 12 * g, 3], [0, 15 * g], [0, -13 * g]]) { const bb = box(text, size, x + cx, yy + cy); if (F.hits(bb, 1.6)) continue; put(flat({ id: 't' + t.id, k: 'town', ref: t.id, kind: 'ruin', text, size }, x + cx, yy + cy), [bb]); break; }
      }
      return { L, s, year: y, icons, labels: out };
    }

    A.labels = { width, adv, layout, Field, ICON, grow };
  };
  (root.ATLAS_PARTS = root.ATLAS_PARTS || []).push(factory);
  factory(root.ATLAS = root.ATLAS || {});
  if (typeof module !== 'undefined') module.exports = root.ATLAS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
