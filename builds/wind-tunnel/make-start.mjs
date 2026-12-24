// Makes start.js: the opening picture. It lets the plain JavaScript tunnel run with the coin in it until
// the whirlpools are in full swing, then saves the wind and the ink at that moment.
// Run: node builds/wind-tunnel/make-start.mjs
import { createRequire } from 'module';
import { writeFileSync } from 'fs';
const require = createRequire(import.meta.url);
const S = require('./shapes.js'), M = require('./measure.js'), { InkMap } = require('./plain.js');
const n = 96, long = 2.2, ink = new InkMap(Math.round(128 * long), 128);
let t = 0, last = 0;
const r = M.trial(S.READY.coin(), { n, long, settle: 8, watch: 4, each(meter, air) {
  t = meter.age; ink.carry(air.ux, air.uy, air.w, n, t - last, 1); last = t;
} });
const a = r.air, w = a.w, h = a.h;
// wind at half resolution would lose the coin's edge, so keep it all, as whole numbers in 16 bits
const pack = (arrs, scale) => { const o = new Int16Array(arrs[0].length * arrs.length); arrs[0].forEach((_, i) => arrs.forEach((q, j) => { o[i * arrs.length + j] = Math.max(-32767, Math.min(32767, Math.round(q[i] * scale))); })); return Buffer.from(o.buffer).toString('base64'); };
const out = `// Made by make-start.mjs. The wind and the ink behind the coin, mid-flow, so the page opens with whirlpools.\nwindow.WINDSTART = ${JSON.stringify({ w, h, wind: pack([a.rho, a.ux, a.uy], 1e5), windScale: 1e5, iw: ink.w, ih: ink.h, long, ink: pack([ink.x, ink.y], 4e3), inkScale: 4e3 })};\n`;
writeFileSync(new URL('./start.js', import.meta.url), out);
console.log('start.js', (out.length / 1024).toFixed(0) + ' KB', 'drag', r.drag.toFixed(1), 'swing', r.swing.toFixed(1), 'mended', a.mended);
