/* First plough out: the plain press.
   The same picture without a graphics card. It paints with ordinary canvas
   drawing: fewer papers and no wobble in the line, but the same snow. */
(function () {
  'use strict';
  function create(canvas) {
    const g = canvas.getContext('2d'), sheets = {}, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    let W = 1, H = 1, dpr = 1, land = null, field = null, image = null, map = null, snow = null, marks = null, scene = null;
    const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const css = (c, a) => 'rgba(' + c.map(v => Math.round(clamp(v, 0, 1) * 255)).join() + ',' + (a === undefined ? 1 : a) + ')';
    const hash = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

    return {
      kind: 'plain', lost: false, maxTexture: 4096,
      resize(w, h, ratio) { W = Math.round(w * ratio); H = Math.round(h * ratio); dpr = ratio; canvas.width = W; canvas.height = H; land = make(W, H); },
      land(sc, m) {
        scene = sc; map = sc.packMap(); snow = new Uint8Array(sc.gw * sc.gh * 4); sc.pack([0, 0, sc.gw - 1, sc.gh - 1], snow);
        field = make(sc.gw, sc.gh); image = new ImageData(sc.gw, sc.gh);
        // the marks as small as the field, so that they can be printed with it
        const c = make(sc.gw, sc.gh), k = c.getContext('2d', { willReadFrequently: true }); k.drawImage(m, 0, 0, sc.gw, sc.gh); marks = k.getImageData(0, 0, sc.gw, sc.gh).data;
      },
      snow(sc, box) {
        const w = box[2] - box[0] + 1, h = box[3] - box[1] + 1, buf = sc.pack(box, new Uint8Array(w * h * 4));
        for (let j = 0; j < h; j++) snow.set(buf.subarray(j * w * 4, (j + 1) * w * 4), ((box[1] + j) * sc.gw + box[0]) * 4);
      },
      sheet(ink, glow) { sheets.sheet = { ink, glow }; },
      back(ink) { sheets.back = { ink, glow: null }; },
      moving(i, ink, glow) { sheets['dyn' + i] = { ink, glow }; },
      ground(pal, rect) {
        const { gw, gh, T, view } = scene, d = image.data;
        const r = rect ? [clamp(Math.floor(rect[0] / T), 0, gw - 1), clamp(Math.floor(rect[1] / T), 0, gh - 1), clamp(Math.ceil(rect[2] / T), 0, gw - 1), clamp(Math.ceil(rect[3] / T), 0, gh - 1)] : [0, 0, gw - 1, gh - 1];
        const lx = pal.light[0], ly = pal.light[1], ll = Math.sqrt(lx * lx + ly * ly + 0.67), c = [0, 0, 0];
        const over = (b, t) => { c[0] += (b[0] - c[0]) * t; c[1] += (b[1] - c[1]) * t; c[2] += (b[2] - c[2]) * t; };
        const beam = pal.beam;
        for (let j = r[1]; j <= r[3]; j++) for (let i = r[0]; i <= r[2]; i++) {
          const o = (j * gw + i) * 4, road = (map[o] - 128) / 300, water = (map[o + 1] - 128) / 300, sx = -(snow[o] - 128) / 64 * 1.7, sy = -(snow[o + 1] - 128) / 64 * 1.7, bare = snow[o + 2] / 255;
          const n = hash(i, j) - 0.5, grain = hash(7, (j + ((hash(i >> 6, j >> 3) * 3) | 0)) | 0) - 0.5;
          const day = (sx * lx + sy * ly + 0.82) / Math.sqrt(sx * sx + sy * sy + 1) / ll * (ll / 0.82) + grain * 0.06 + n * 0.05;
          c[0] = pal.paper[0]; c[1] = pal.paper[1]; c[2] = pal.paper[2];
          if (road > 0.012) over(pal.wash, pal.washAmt * (0.72 + grain * 0.35));
          if (day < 0.87) over(pal.shade, 0.9);
          if (day < 0.54) over(pal.deep, 0.85);
          if (day > 1.14) over(pal.paper, 0.85);
          if (water < 0 && road > -0.004) { over(pal.water, 1); if (Math.abs((water * 13 % 1 + 1) % 1 - 0.5) > 0.45) over(pal.paper, 0.6); }
          if (bare > 0.42) { over(pal.ink, 1); if (bare > 0.93) over(pal.deep, 0.6); else if (bare < 0.66) over(pal.shade, 0.7); else if (n > 0.46) over(pal.deep, 0.5); }
          if (road > -0.01 && road < 0.012 && water < 0.01) over(pal.ink, 1);
          const k0 = marks[o] / 255, k1 = marks[o + 1] / 255, k2 = marks[o + 2] / 255;
          if (k0) over(pal.deep, k0 * 0.7 * (bare > 0.42 ? 0.4 : 1));
          if (k1) over(bare > 0.42 ? pal.paper : pal.ink, k1 * 0.9);
          if (k2 && bare < 0.42) over(pal.paper, k2 * 0.9);
          if (beam.on > 0) {
            const dx = (i * T - beam.x) / view.S, dy = (j * T - beam.y) / view.S / view.k, a = dx * beam.dx + dy * beam.dy, l = Math.abs(-dx * beam.dy + dy * beam.dx);
            if (a > 0 && a < 0.97 && l < 0.06 + a * 0.4) over(pal.warm, beam.on * (a < 0.53 ? 0.5 : 0.24) * (bare > 0.42 ? 0.5 : 0.8));
          }
          d[o] = c[0] * 255; d[o + 1] = c[1] * 255; d[o + 2] = c[2] * 255; d[o + 3] = 255;
        }
        field.getContext('2d').putImageData(image, 0, 0, r[0], r[1], r[2] - r[0] + 1, r[3] - r[1] + 1);
        const p = land.getContext('2d'); p.imageSmoothingEnabled = true; p.drawImage(field, 0, 0, gw, gh, 0, 0, gw * T * dpr, gh * T * dpr);
        const sky = view.sky * dpr, f = p.createLinearGradient(0, 0, 0, sky); f.addColorStop(0, css(pal.skyTop)); f.addColorStop(1, css(pal.skyLow)); p.fillStyle = f; p.fillRect(0, 0, W, sky);
        if (pal.sunUp > 0) { p.fillStyle = css(pal.sun, 0.92); p.beginPath(); p.arc(W * pal.sunAt, sky * (1.02 - pal.sunUp * 0.62), sky * 0.23, 0, 7); p.save(); p.clip(); p.fillRect(0, 0, W, sky); p.restore(); }
        if (pal.moon > 0) { p.fillStyle = css(pal.paper, 0.9 * pal.moon); p.beginPath(); p.arc(W * pal.moonAt, sky * (0.34 + (1 - pal.moon) * 0.8), sky * 0.13, 0, 7); p.save(); p.clip(); p.fillRect(0, 0, W, sky); p.restore(); }
      },
      frame(pal, quads) {
        g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(land, 0, 0);
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        for (const q of quads) {
          const s = sheets[q[0]]; if (!s || q[12] <= 0) continue;
          const w = s.ink.width, h = s.ink.height, flip = q[7] < 0, sx = (flip ? q[5] + q[7] : q[5]) * w, sy = q[6] * h, sw = Math.abs(q[7]) * w, sh = q[8] * h;
          const put = (img, a) => { g.globalAlpha = clamp(a, 0, 1); if (flip) { g.save(); g.translate(q[1] + q[3], q[2]); g.scale(-1, 1); g.drawImage(img, sx, sy, sw, sh, 0, 0, q[3], q[4]); g.restore(); } else g.drawImage(img, sx, sy, sw, sh, q[1], q[2], q[3], q[4]); };
          put(s.ink, q[12]); if (s.glow && q[13] > 0) put(s.glow, q[12] * q[13]);
        }
        g.globalAlpha = 1;
        if (pal.show < 1) { g.fillStyle = css(pal.margin, 1 - pal.show); g.fillRect(0, 0, W / dpr, H / dpr); }
      },
    };
  }
  globalThis.PloughPlain = { create };
})();
