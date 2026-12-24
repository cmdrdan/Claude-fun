// Makes start.js: the opening picture. It lets the plain JavaScript tunnel run with the coin in it until
// the whirlpools are in full swing, then saves the wind and the ink at that moment.
// Run: node builds/wind-tunnel/make-start.mjs
import { createRequire } from 'module';
import { writeFileSync } from 'fs';
const require = createRequire(import.meta.url);
const S = require('./shapes.js'), M = require('./measure.js'), { InkMap } = require('./plain.js');
const n = 96, rows = 128, long = 4.2, near = 2.3, from = 2.2, ink = new InkMap(Math.round(rows * long), rows);
let t = 0, last = 0;
const r = M.trial(S.READY.coin(), { n, long, settle: 11, watch: 3, each(meter, air) {
  t = meter.age; ink.carry(air.ux, air.uy, air.w, n, t - last, 1); last = t;
} });
const a = r.air;
// Whole numbers in 16 bits. Near the coin every cell is kept. Further down, where only very wide windows look,
// one number stands for a square of four.
const pack = (o, scale) => Buffer.from(Int16Array.from(o, (v) => Math.max(-32767, Math.min(32767, Math.round(v * scale)))).buffer).toString('base64');
const part = (arrs, W, x0, w, y0, h, by) => {
  const o = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const q of arrs) { let s = 0; for (let j = 0; j < by; j++) for (let i = 0; i < by; i++) s += q[(y0 + y * by + j) * W + x0 + x * by + i]; o.push(s / by / by); } return o;
};
const wind = [a.rho, a.ux, a.uy], inks = [ink.x, ink.y], ww = Math.round(near * n), iw = Math.round(near * rows), wx = Math.round(from * n), ix = Math.round(from * rows);
const fw = Math.floor((long * n - wx) / 2), fi = Math.floor((ink.w - ix) / 2);
const out = `// Made by make-start.mjs. The wind and the ink behind the coin, mid-flow, so the page opens with whirlpools.\nwindow.WINDSTART = ${JSON.stringify({
  n, rows, near, from, long, windScale: 1e5, inkScale: 4e3,
  wind: pack(part(wind, a.w, 1, ww, 1, n, 1), 1e5), farWind: pack(part(wind, a.w, 1 + wx, fw, 1, n / 2, 2), 1e5),
  ink: pack(part(inks, ink.w, 0, iw, 0, rows, 1), 4e3), farInk: pack(part(inks, ink.w, ix, fi, 0, rows / 2, 2), 4e3),
})};\n`;
writeFileSync(new URL('./start.js', import.meta.url), out);
console.log('start.js', (out.length / 1024).toFixed(0) + ' KB', 'drag', r.drag.toFixed(1), 'swing', r.swing.toFixed(1), 'mended', a.mended);
