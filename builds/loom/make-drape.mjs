/* Drops a square of cloth over a rail, once, and writes down where it came to
   rest. The page only reads the result (drape-data.js). Run with
     node builds/loom/make-drape.mjs
   Points on a grid, held at their distances, falling, kept out of the rail and
   out of each other. */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const NU = 88, NV = 116, d = 0.0735, N = NU * NV, R = 0.3;
let s = 11; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const x = new Float64Array(N * 3), v0 = new Float64Array(N * 3), id = (i, j) => j * NU + i;

/* Start gathered on the rail: ripples across, so that it hangs in folds. */
const squeeze = 0.66, ph = Array.from({ length: 5 }, () => rnd() * 6.28);
const ripple = u => 0.55 * Math.sin(u * 2.05 + ph[0]) + 0.35 * Math.sin(u * 3.3 + ph[1]) + 0.22 * Math.sin(u * 5.1 + ph[2]);
{
  // walk along the ripple so that the cloth keeps its true width
  const W = (NU - 1) * d; let amp = 0.2; const at = [];
  const len = a => { let l = 0, y0 = a * ripple(0); for (let k = 1; k <= 4000; k++) { const X = W * squeeze * k / 4000, y = a * ripple(X); l += Math.hypot(W * squeeze / 4000, y - y0); y0 = y; } return l; };
  let lo = 0, hi = 3; for (let k = 0; k < 40; k++) { amp = (lo + hi) / 2; if (len(amp) > W) hi = amp; else lo = amp; }
  let l = 0, X0 = 0, y0 = amp * ripple(0); at.push([0, y0]); let need = d;
  for (let k = 1; k <= 40000 && at.length < NU; k++) { const X = W * squeeze * k / 40000, y = amp * ripple(X), q = Math.hypot(X - X0, y - y0); l += q; while (l >= need && at.length < NU) { at.push([X, y]); need += d; } X0 = X; y0 = y; }
  while (at.length < NU) at.push([W * squeeze, amp * ripple(W * squeeze)]);
  const tilt = 0.1;
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
    const k = id(i, j) * 3, X = at[i][0] - W * squeeze / 2, z = (j - NV * 0.56) * d, y = 0.42 + (at[i][1] + 1.2 * amp) * 0.8;
    x[k] = X * Math.cos(tilt) + z * Math.sin(tilt); x[k + 1] = y + rnd() * 0.01; x[k + 2] = -X * Math.sin(tilt) + z * Math.cos(tilt);
  }
}
const p = Float64Array.from(x);
const cons = []; const link = (a, b, k, rest) => cons.push([a, b, rest == null ? d * Math.hypot((a % NU) - (b % NU), Math.floor(a / NU) - Math.floor(b / NU)) : rest, k]);
for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
  if (i + 1 < NU) link(id(i, j), id(i + 1, j), 1); if (j + 1 < NV) link(id(i, j), id(i, j + 1), 1);
  if (i + 1 < NU && j + 1 < NV) { link(id(i, j), id(i + 1, j + 1), 0.12); link(id(i + 1, j), id(i, j + 1), 0.12); }
  if (i + 2 < NU) link(id(i, j), id(i + 2, j), 0.10); if (j + 2 < NV) link(id(i, j), id(i, j + 2), 0.10);
  if (i + 5 < NU) link(id(i, j), id(i + 5, j), 0.012); if (j + 5 < NV) link(id(i, j), id(i, j + 5), 0.02);
}
const T = 1 / 60, steps = 900, thick = d * 0.92, cell = thick;
for (let t = 0; t < steps; t++) {
  const drag = t < 700 ? 0.985 : 0.94;
  for (let i = 0; i < N; i++) for (let a = 0; a < 3; a++) { const k = i * 3 + a, v = (x[k] - p[k]) * drag; p[k] = x[k]; x[k] += v + (a === 1 ? -9.8 * T * T * 0.35 : 0); }
  for (let it = 0; it < 26; it++) {
    for (let c = 0; c < cons.length; c++) {
      const [a, b, L, k] = cons[(it & 1) ? cons.length - 1 - c : c], A = a * 3, B = b * 3, dx = x[B] - x[A], dy = x[B + 1] - x[A + 1], dz = x[B + 2] - x[A + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9;
      if (k < 1 && k > 0.05 && k < 0.115 && l > L) continue;       // bending only pushes
      const f = (l - L) / l * 0.5 * k; x[A] += dx * f; x[A + 1] += dy * f; x[A + 2] += dz * f; x[B] -= dx * f; x[B + 1] -= dy * f; x[B + 2] -= dz * f;
    }
    if (it % 6 === 5) collide();
    for (let i = 0; i < N; i++) {                                   // the rail lies along x
      const k = i * 3, y = x[k + 1], z = x[k + 2], l = Math.hypot(y, z), Q = R + 0.035;
      if (l < Q) { const q = Q / (l || 1e-9); x[k + 1] = y * q; x[k + 2] = z * q; const fr = 0.55; x[k] += (p[k] - x[k]) * fr; x[k + 1] += (p[k + 1] - x[k + 1]) * fr; x[k + 2] += (p[k + 2] - x[k + 2]) * fr; }
    }
  }
}
function collide() {
  const H = new Map(), key = (a, b, c) => (a + 512) * 1048576 + (b + 512) * 1024 + (c + 512);
  for (let i = 0; i < N; i++) { const k = i * 3, q = key(Math.floor(x[k] / cell), Math.floor(x[k + 1] / cell), Math.floor(x[k + 2] / cell)); const l = H.get(q); if (l) l.push(i); else H.set(q, [i]); }
  for (let i = 0; i < N; i++) {
    const k = i * 3, a = Math.floor(x[k] / cell), b = Math.floor(x[k + 1] / cell), c = Math.floor(x[k + 2] / cell), iu = i % NU, iv = (i / NU) | 0;
    for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (let w = -1; w < 2; w++) {
      const l = H.get(key(a + u, b + v, c + w)); if (!l) continue;
      for (const j of l) { if (j <= i) continue; if (Math.abs(j % NU - iu) < 3 && Math.abs(((j / NU) | 0) - iv) < 3) continue; const m = j * 3, dx = x[m] - x[k], dy = x[m + 1] - x[k + 1], dz = x[m + 2] - x[k + 2], q = dx * dx + dy * dy + dz * dz; if (q >= thick * thick || q < 1e-12) continue; const L = Math.sqrt(q), f = (thick - L) / L * 0.5; x[k] -= dx * f; x[k + 1] -= dy * f; x[k + 2] -= dz * f; x[m] += dx * f; x[m + 1] += dy * f; x[m + 2] += dz * f; }
    }
  }
}
let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < N; i++) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], x[i * 3 + a]); hi[a] = Math.max(hi[a], x[i * 3 + a]); }
let worst = 0; for (const [a, b, L, k] of cons) if (k === 1) worst = Math.max(worst, Math.abs(Math.hypot(x[a * 3] - x[b * 3], x[a * 3 + 1] - x[b * 3 + 1], x[a * 3 + 2] - x[b * 3 + 2]) / L - 1));
const span = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]), q = Int16Array.from(x, (v, i) => Math.round((v - (lo[i % 3] + hi[i % 3]) / 2) / span * 65000));
const mid = [0, 1, 2].map(a => +((lo[a] + hi[a]) / 2).toFixed(4));
const text = `/* Made by make-drape.mjs: a cloth of ${NU} by ${NV} points, dropped over a rail. */\n(typeof globalThis !== 'undefined' ? globalThis : this).DrapeData = {nu:${NU},nv:${NV},step:${d},rail:${R},span:${span.toFixed(5)},mid:[${mid}],data:"${Buffer.from(q.buffer).toString('base64')}"};\n`;
writeFileSync(fileURLToPath(new URL('./drape-data.js', import.meta.url)), text);
console.log('box', lo.map(v => v.toFixed(2)), hi.map(v => v.toFixed(2)), 'worst stretch', worst.toFixed(3), 'bytes', text.length);
