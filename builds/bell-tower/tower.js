/* The tower, cut open: bells above, ropes below. A bell really does turn a full circle, mouth up to mouth up, once for every order. */
(function (root) {
'use strict';
const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const C = { wall: '#e9b3a6', loft: '#d9978a', beam: '#7c3a40', ink: '#1f2a5c', bronze: '#a5672f', shine: '#d69a55', shade: '#7a4620', wool: '#fdf3ec', red: '#c3243f', blue: '#2f62b5', rope: '#f6e3d3', wood: '#8f4a45' };
/* the swing: angle in turns of the wheel at u = 0 (one strike) to u = 1 (the next). It hangs at the top a while, then rushes through the bottom. */
const TOP = 172, K = 1.35, flat = x => Math.tanh(K * x) / Math.tanh(K);
const HIT = 118, phase = Math.atanh(HIT / TOP * Math.tanh(K)) / K, start = Math.asin(phase);
const swing = u => TOP * flat(Math.sin(start + Math.PI * u));

class Tower {
  constructor(canvas) { this.cv = canvas; this.g = canvas.getContext('2d'); this.w = this.h = 0; this.flash = new Map(); }
  size(w, h) { const d = Math.min(2.5, window.devicePixelRatio || 1); this.w = w; this.h = h; this.d = d; this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d); this.wool = null; }
  geometry(N) {
    const { w, h } = this, cell = Math.min((w - 16) / N, h * .44, 128), left = (w - cell * N) / 2, loft = clamp(h * .47, 84, 190), size = Math.min(cell / 1.72, loft / 1.95);
    return { cell, left, loft, size, x: b => left + cell * (b - .5), axle: loft - size * .98 - 4, beam: Math.max(7, h * .03) };
  }
  /* which bell was tapped? */
  hit(x, N) { const G = this.geometry(N), b = Math.floor((x - G.left) / G.cell) + 1; return b >= 1 && b <= N ? b : 0; }
  sprite(w, h) {
    const key = w + 'x' + h; if (this.wool && this.wool.key === key) return this.wool; const d = this.d, c = document.createElement('canvas'), pad = 3; c.width = (w + pad * 2) * d; c.height = (h + pad * 2) * d; const g = c.getContext('2d'); g.scale(d, d); g.translate(pad, pad);
    const r = w / 2, shape = () => { g.beginPath(); g.moveTo(w * .3, 0); g.lineTo(w * .7, 0); g.bezierCurveTo(w, h * .06, w, h * .1, w, h * .16); g.lineTo(w, h * .84); g.bezierCurveTo(w, h * .93, w * .85, h * .96, w * .66, h); g.lineTo(w * .34, h); g.bezierCurveTo(w * .15, h * .96, 0, h * .93, 0, h * .84); g.lineTo(0, h * .16); g.bezierCurveTo(0, h * .1, 0, h * .06, w * .3, 0); g.closePath(); };
    g.save(); shape(); g.clip(); const step = Math.max(5, h / 9), cols = [C.red, C.wool, C.blue, C.wool]; for (let i = -3, y = -w * 2; y < h + w; i++, y += step) { g.fillStyle = cols[((i % 4) + 4) % 4]; g.beginPath(); g.moveTo(-2, y + w * .7); g.lineTo(w + 2, y); g.lineTo(w + 2, y + step + .4); g.lineTo(-2, y + step + w * .7 + .4); g.closePath(); g.fill(); }
    const s = g.createLinearGradient(0, 0, w, 0); s.addColorStop(0, 'rgba(31,20,60,.34)'); s.addColorStop(.35, 'rgba(255,255,255,.16)'); s.addColorStop(1, 'rgba(31,20,60,.42)'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.restore();
    /* the fluff */
    g.lineWidth = .7; let q = 5; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < h * 1.6; i++) { const side = rnd() < .5 ? 0 : w, y = h * .1 + rnd() * h * .8; g.strokeStyle = ['rgba(195,36,63,.6)', 'rgba(253,243,236,.75)', 'rgba(47,98,181,.6)'][i % 3]; g.beginPath(); g.moveTo(side, y); g.lineTo(side + (side ? 1 : -1) * (.6 + rnd() * 1.6), y + (rnd() - .5) * 2.4); g.stroke(); }
    return this.wool = { key, c, w: w + pad * 2, h: h + pad * 2, pad };
  }
  bell(x, y, size, deg, up) {
    const g = this.g; g.save(); g.translate(x, y);
    /* the wheel, seen nearly edge on would be a line; here it is turned to face us */
    const R = size * .82; g.lineWidth = Math.max(1.4, size * .055); g.strokeStyle = C.wood; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke();
    g.rotate(deg * Math.PI / 180); g.lineWidth = Math.max(1, size * .035); g.beginPath(); for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + TAU / 8; g.moveTo(0, 0); g.lineTo(Math.cos(a) * R, Math.sin(a) * R); } g.stroke();
    g.scale(size, size); g.translate(0, .3);
    const body = () => { g.beginPath(); g.moveTo(-.16, -.46); g.bezierCurveTo(-.32, -.44, -.31, -.28, -.325, -.05); g.bezierCurveTo(-.335, .16, -.4, .26, -.5, .36); g.lineTo(-.485, .42); g.lineTo(.485, .42); g.lineTo(.5, .36); g.bezierCurveTo(.4, .26, .335, .16, .325, -.05); g.bezierCurveTo(.31, -.28, .32, -.44, .16, -.46); g.closePath(); };
    /* clapper */ g.fillStyle = C.ink; const sway = clamp(-deg / 60, -1, 1) * .16; g.beginPath(); g.arc(sway * 1.3, .47, .075, 0, TAU); g.fill(); g.lineWidth = .05; g.strokeStyle = C.ink; g.beginPath(); g.moveTo(0, 0); g.lineTo(sway * 1.3, .45); g.stroke();
    const m = g.createLinearGradient(-.5, 0, .5, 0); m.addColorStop(0, C.shade); m.addColorStop(.3, C.shine); m.addColorStop(.55, C.bronze); m.addColorStop(1, C.shade); g.fillStyle = m; body(); g.fill();
    if (up > 0) { g.fillStyle = `rgba(255,238,205,${.62 * up})`; body(); g.fill(); }
    g.strokeStyle = 'rgba(60,28,20,.55)'; g.lineWidth = .022; for (const [a, b] of [[-.27, .315], [.2, .385], [.27, .43]]) { g.beginPath(); g.moveTo(-b, a); g.lineTo(b, a); g.stroke(); }
    g.fillStyle = C.beam; g.fillRect(-.24, -.56, .48, .13); g.restore();
  }
  /* state: { N, beat, piece, follow, mine, hot } */
  draw(st) {
    const g = this.g, { w, h, d } = this, N = st.N, G = this.geometry(N); if (!w) return; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
    g.fillStyle = C.loft; g.fillRect(0, 0, w, G.loft); /* louvres in the loft wall */ g.fillStyle = 'rgba(255,226,214,.22)'; const lw = Math.min(150, w * .2); for (const cx of w > 700 ? [w * .5 - w * .36, w * .5, w * .5 + w * .36] : [w * .5]) for (let i = 0; i < 5; i++) g.fillRect(cx - lw / 2, G.loft * .12 + i * G.loft * .15, lw, G.loft * .07);
    g.fillStyle = C.wood; g.fillRect(0, G.axle - 2, w, 4);
    const chamber = h - G.loft, sh = clamp(chamber * .32, 34, 78), sw = clamp(sh * .24, 9, 19), low = h - sh - Math.max(10, chamber * .13), high = G.loft + G.beam + chamber * .06, S = this.sprite(Math.round(sw), Math.round(sh)), P = st.piece, len = N + .5;
    for (let b = 1; b <= N; b++) {
      const x = G.x(b), size = G.size * (.8 + .2 * (b - 1) / Math.max(1, N - 1)); let deg = -TOP, glow = 0;
      if (P) {
        let r = Math.max(-1, Math.floor(st.beat / len) - 1), s = r < 0 ? P.strikeAt(0, b) - len : P.strikeAt(r, b), n = P.strikeAt(r + 1, b);
        while (st.beat >= n && n !== Infinity) { r++; s = n; n = P.strikeAt(r + 1, b); }
        if (n === Infinity) n = s + len; let u = (st.beat - s) / (n - s);
        if (b === st.mine && st.done && r >= 0 && st.done.has(r) === false && !st.wait) u = Math.min(u, .3);
        u = clamp(u, 0, 1); deg = swing(u) * (((r % 2) + 2) % 2 ? 1 : -1); glow = r >= 0 && st.beat >= s ? Math.max(0, 1 - (st.beat - s) / 1.1) : 0;
        if (r < 0 && st.beat < P.strikeAt(0, b) - len * .72) deg = TOP;
      }
      this.bell(x, G.axle, size, deg, glow);
      /* the rope: one turn of the wheel lifts it by one drop of the sally */
      const lift = clamp((TOP - deg) / (TOP * 2), 0, 1), dip = Math.sin(clamp(lift * 3.2, 0, 1) * Math.PI) * sh * .16, y = low + (high - low) * lift + dip, picked = b === st.follow || b === st.mine;
      if (picked) { g.fillStyle = 'rgba(253,243,236,.42)'; g.fillRect(x - G.cell * .46, G.loft + G.beam, G.cell * .92, chamber); }
      g.strokeStyle = C.rope; g.lineWidth = Math.max(2, sw * .22); g.lineCap = 'round'; g.beginPath(); g.moveTo(x, G.axle + size * .8); g.lineTo(x, y + 2); g.moveTo(x, y + sh - 2);
      const tail = y + sh + chamber * .42, floor = h - 5; if (tail > floor) { const over = Math.min(tail - floor, chamber * .4); g.lineTo(x, floor - 4); g.quadraticCurveTo(x + 1, floor, x + 5, floor); g.lineTo(x + 5 + Math.min(over * .5, G.cell * .3), floor - 1); } else { g.lineTo(x, tail - 14); g.quadraticCurveTo(x + 7, tail, x + 5, tail - 16); } g.stroke();
      g.drawImage(S.c, x - S.w / 2, y - S.pad, S.w, S.h);
    }
    /* the floor of the loft, with a number under each bell */
    g.fillStyle = C.beam; g.fillRect(0, G.loft, w, G.beam); const f = clamp(G.cell * .3, 14, 21); g.font = `700 ${f}px Laila, Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let b = 1; b <= N; b++) { const x = G.x(b), on = b === st.mine || b === st.follow; g.beginPath(); g.arc(x, G.loft + G.beam / 2, f * .78, 0, TAU); g.fillStyle = on ? C.ink : C.beam; g.fill(); g.fillStyle = '#fff4ec'; g.fillText(b, x, G.loft + G.beam / 2 + f * .07); }
  }
}
root.Tower = Tower; Tower.C = C; Tower.swing = swing;
})(typeof globalThis !== 'undefined' ? globalThis : this);
