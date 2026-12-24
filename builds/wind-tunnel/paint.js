// How the ink looks. The painter for the graphics card is here as text; page.js hands it to gpu.js.
(function () {
'use strict';
window.INKPAINT = `
uniform sampler2D D; uniform vec2 grid; uniform vec4 air, view, time;   // time: how far the wind has gone, clock, lines per width, thickness
uniform vec3 water, sumi, second;
out vec4 o;
float hash(float n){ return fract(sin(n * 127.1 + 11.7) * 43758.5453); }
float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1,0)), f.x), mix(hash2(i + vec2(0,1)), hash2(i + 1.0), f.x), f.y); }
vec2 shift(vec2 uv){   // smooth reading of the ink map
  vec2 p = uv * grid - 0.5, i = floor(p), f = p - i, f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0, w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0, w3 = f3 / 6.0, w2 = 1.0 - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3, a = (i - 0.5 + w1 / g0) / grid, b = (i + 1.5 + w3 / g1) / grid;
  return pull(g0.y * (g0.x * texture(D, a) + g1.x * texture(D, vec2(b.x, a.y))) + g1.y * (g0.x * texture(D, vec2(a.x, b.y)) + g1.x * texture(D, b)));
}
void main(){
  vec2 s = gl_FragCoord.xy; s.y = view.y - s.y;                       // from the top left, in pixels
  vec2 x = view.z > 0.5 ? vec2(s.y, view.x - s.x) / view.x : s / view.y;  // tunnel coordinates
  float px = 1.0 / (view.z > 0.5 ? view.x : view.y);
  vec2 d = shift(x * grid.y / grid);
  vec2 home = vec2(x.x - time.x - d.x, x.y - d.y);                    // where this air came from
  // how fast the starting line changes from pixel to pixel: measured over a texel or so, to stay smooth
  // (both sides are measured on their own, or the middle of a tight fold would look flat and leave white specks)
  vec2 q = x * grid.y / grid, e = 0.8 / grid;
  float at = pull(texture(D, q)).y, e1 = 0.8 / grid.y;
  vec4 near = vec4(pull(texture(D, q - vec2(e.x, 0.0))).y, pull(texture(D, q + vec2(e.x, 0.0))).y, pull(texture(D, q - vec2(0.0, e.y))).y, pull(texture(D, q + vec2(0.0, e.y))).y);
  vec4 by = abs(vec4(at - near.x, near.y - at, e1 - (at - near.z), e1 - (near.w - at))) * 0.5 / e1;
  // the lines wander a little, as if poured by hand; air that has dawdled behind a shape loses its wobbles
  float calm = exp(-3.0 * d.x * d.x);
  float n = time.z, y = home.y * n + calm * (0.55 * (noise(home * vec2(1.3, 5.0)) - 0.5) + 0.35 * (noise(home * vec2(3.1, 13.0) + 7.0) - 0.5));
  float k = floor(y), a = abs(y - k - 0.5);
  float g = max(length(by.xz + by.yw) * px * n, 1e-5);
  float who = hash(k), run = mix(0.5, noise(vec2(home.x * 2.2 + k * 17.3, k * 3.7)), calm);
  float thick = view.w * time.w * (0.35 + 0.55 * who * who + 0.75 * run * run);   // half the line's thickness, in pixels
  float line = 1.0 - smoothstep(thick - 0.6, thick + 0.7, a / g);
  float crowd = smoothstep(0.2, 0.5, g);                              // too tight to tell apart: let the inks run together
  float tone = min(0.86, 2.0 * thick * g);
  float ink = mix(line, tone, crowd);
  float red = mix(step(0.74, hash(floor(k / 3.0) + 3.0)), 0.26, smoothstep(0.4, 1.2, g));
  vec3 col = mix(water, mix(sumi, second, red), ink);
  o = vec4(col, 1.0);
}`;
})();

// Everything painted over the ink: the lacquered shapes, the arrow, the pinwheel, the handles, the small charts.
(function () {
'use strict';
const C = { sumi: '#141f3a', soft: '#45506b', paper: '#f7f9f8', lacquer: '#8c1d3f', deep: '#5d0f2a', shine: '#c65a78', hair: '#b9c5ca', board: '#141f3a', boardShine: '#5b6885' };

function pathOf(shape) {
  if (shape.path) return shape.path;
  const p = new Path2D();
  for (const r of shape.outline()) {
    const n = r.length / 2, mid = (i, j) => [(r[2 * i] + r[2 * j]) / 2, (r[2 * i + 1] + r[2 * j + 1]) / 2];
    p.moveTo(...mid(n - 1, 0));
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, m = mid(i, j); p.quadraticCurveTo(r[2 * i], r[2 * i + 1], m[0], m[1]); }
    p.closePath();
  }
  return (shape.path = p);
}
// ctx is set so that one unit is one tunnel-width; `tall` means the wind blows down the screen
function shape(ctx, s, S, tall, picked) {
  const p = pathOf(s), base = s.fixed ? C.board : C.lacquer;
  // light comes from the top left of the screen, whatever way the tunnel or the shape is turned
  const a = (tall ? -Math.PI / 2 : 0) - s.turn, lx = Math.cos(a), ly = Math.sin(a), off = (dx, dy) => [(dx * lx - dy * ly) / s.size, (dx * ly + dy * lx) / s.size];
  ctx.save();
  ctx.translate(s.x, s.y); ctx.rotate(s.turn); ctx.scale(s.size, s.size); ctx.translate(-s.cx, -s.cy);
  const lift = (picked ? 7 : 3.5) / S, drop = off(lift * 0.7, lift);
  ctx.save(); ctx.translate(...drop); ctx.fillStyle = 'rgba(20,31,58,.28)'; ctx.fill(p, 'evenodd'); ctx.restore();
  ctx.fillStyle = base; ctx.fill(p, 'evenodd');
  ctx.save(); ctx.clip(p, 'evenodd');
  const t = Math.max(1.6 / S, 0.0032) / s.size;
  let o = off(1.2 * t * s.size, 1.6 * t * s.size);
  ctx.lineWidth = 2.2 * t; ctx.strokeStyle = s.fixed ? C.boardShine : C.shine; ctx.translate(...o); ctx.globalAlpha = 0.75; ctx.stroke(p); ctx.translate(-2 * o[0], -2 * o[1]);
  ctx.strokeStyle = s.fixed ? '#060b18' : C.deep; ctx.globalAlpha = 0.9; ctx.stroke(p);
  ctx.restore(); ctx.restore();
}
function arrow(ctx, x, y, vx, vy, S) {
  const len = Math.hypot(vx, vy); if (len < 14 / S) return;
  const ux = vx / len, uy = vy / len, w = 3.4 / S, h = Math.min(15 / S, len * 0.5), b = len - h;
  const P = (a, n) => [x + ux * a - uy * n, y + uy * a + ux * n];
  ctx.beginPath(); ctx.moveTo(...P(0, w * 0.55)); ctx.lineTo(...P(b, w * 0.75)); ctx.lineTo(...P(b - 2 / S, h * 0.52)); ctx.lineTo(...P(len, 0));
  ctx.lineTo(...P(b - 2 / S, -h * 0.52)); ctx.lineTo(...P(b, -w * 0.75)); ctx.lineTo(...P(0, -w * 0.55)); ctx.closePath();
  ctx.lineJoin = 'round'; ctx.lineWidth = 3.4 / S; ctx.strokeStyle = C.sumi; ctx.stroke(); ctx.fillStyle = C.paper; ctx.fill();
}
function pinwheel(ctx, p, angle, S) {
  const r = p.r * 1.25;
  ctx.save(); ctx.translate(p.x, p.y);
  ctx.setLineDash([5 / S, 6 / S]); ctx.lineWidth = 1.6 / S; ctx.strokeStyle = C.sumi; ctx.beginPath(); ctx.arc(0, 0, p.clear, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(0, 0, r * 1.16, 0, 7); ctx.fillStyle = 'rgba(247,249,248,.82)'; ctx.fill();
  ctx.rotate(angle); ctx.lineJoin = 'round'; ctx.lineWidth = 1.2 / S;
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(r * 0.15, -r * 0.75, r * 0.78, -r * 0.78); ctx.quadraticCurveTo(r * 0.62, -r * 0.3, 0, 0);
    ctx.fillStyle = i % 2 ? C.lacquer : C.sumi; ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(r * 0.78, -r * 0.78); ctx.lineTo(r * 0.8, 0); ctx.closePath(); ctx.fillStyle = C.paper; ctx.fill(); ctx.strokeStyle = C.sumi; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(0, 0, r * 0.14, 0, 7); ctx.fillStyle = C.sumi; ctx.fill(); ctx.restore();
}
// the line that shapes must stay past in a challenge
function limit(ctx, x, S) {
  ctx.save(); ctx.lineCap = 'round'; ctx.setLineDash([0.1 / S, 11 / S]);
  for (const [w, col] of [[4.6, C.paper], [2.6, C.sumi]]) { ctx.lineWidth = w / S; ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(x, 0.004); ctx.lineTo(x, 1); ctx.stroke(); }
  ctx.restore();
}
function knob(ctx, x, y, S, kind, turn) {
  ctx.save(); ctx.translate(x, y); ctx.scale(1 / S, 1 / S); ctx.rotate(turn);
  ctx.beginPath(); ctx.arc(0, 0, 16, 0, 7); ctx.fillStyle = C.paper; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = C.sumi; ctx.stroke();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
  if (kind === 'turn') { ctx.arc(0, 0, 7, -2.4, 1.7); ctx.moveTo(-9.2, -5.2); ctx.lineTo(-5.2, -4.8); ctx.lineTo(-4.6, -9); }
  else { ctx.moveTo(-7, 0); ctx.lineTo(7, 0); ctx.moveTo(-3.5, -3.5); ctx.lineTo(-7, 0); ctx.lineTo(-3.5, 3.5); ctx.moveTo(3.5, -3.5); ctx.lineTo(7, 0); ctx.lineTo(3.5, 3.5); }
  ctx.stroke(); ctx.restore();
}
// the last few seconds of a number, as a pen trace. The dashed line is `base`.
function trace(cv, list, lo, hi, base, span) {
  const d = Math.min(3, window.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight, c = cv.getContext('2d');
  if (!W) return;
  if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
  c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H);
  const y = (v) => H - 3 - (H - 6) * Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
  c.strokeStyle = C.hair; c.lineWidth = 1; c.beginPath(); c.moveTo(0, y(base)); c.lineTo(W, y(base)); c.stroke();
  if (list.length < 2) return;
  const end = list[list.length - 1][0];
  c.strokeStyle = C.sumi; c.lineWidth = 1.7; c.lineJoin = 'round'; c.beginPath();
  list.forEach(([t, v], i) => { const x = W - 3 - (end - t) / span * (W - 3); i ? c.lineTo(x, y(v)) : c.moveTo(x, y(v)); });
  c.stroke(); const v = list[list.length - 1][1]; c.fillStyle = C.lacquer; c.beginPath(); c.arc(W - 3, y(v), 2.6, 0, 7); c.fill();
}
// The challenge's ruler: worse on the left, better on the right.
function ruler(cv, o) {
  const d = Math.min(3, window.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight, c = cv.getContext('2d');
  if (!W) return;
  if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
  c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H);
  const [a, b] = o.ends, x = (v) => 6 + (W - 12) * Math.max(0, Math.min(1, (v - a) / (b - a))), y = 22;
  c.font = '600 13px ' + o.font; c.textBaseline = 'alphabetic'; c.lineCap = 'round';
  c.strokeStyle = C.hair; c.lineWidth = 5; c.beginPath(); c.moveTo(x(a), y); c.lineTo(x(b), y); c.stroke();
  if (o.done > 0) { c.strokeStyle = '#7d8aa3'; c.beginPath(); c.moveTo(x(a), y); c.lineTo(x(a) + (x(b) - x(a)) * o.done, y); c.stroke(); }
  const xp = x(o.pass), xh = x(o.hard);
  for (const [v, t, al] of [[xp, 'pass ' + o.pass, xh - xp < 96 ? 'right' : 'center'], [xh, 'hard ' + o.hard, xh - xp < 96 ? 'left' : 'center']]) {
    c.strokeStyle = C.sumi; c.lineWidth = 2; c.beginPath(); c.moveTo(v, y - 7); c.lineTo(v, y + 7); c.stroke();
    c.fillStyle = C.sumi; c.textAlign = al; const w = c.measureText(t).width; let q = v + (al === 'right' ? 3 : al === 'left' ? -3 : 0);
    if (al === 'left') q = Math.min(q, W - w); if (al === 'right') q = Math.max(q, w); if (al === 'center') q = Math.max(w / 2, Math.min(W - w / 2, q));
    c.fillText(t, q, 11);
  }
  if (o.live != null && o.state) { c.fillStyle = C.soft; c.font = '400 13px ' + o.font; const w = c.measureText(o.state).width, left = [o.last, o.best].every((v) => v == null || x(v) > w + 48); c.textAlign = left ? 'left' : 'right'; c.fillText(o.state, left ? 2 : W - 2, 42); }
  const mark = (v, t, fill, r) => { c.beginPath(); c.arc(x(v), y, r, 0, 7); c.fillStyle = fill; c.fill(); c.lineWidth = 2; c.strokeStyle = C.sumi; c.stroke(); if (t) { c.fillStyle = C.soft; c.font = '400 13px ' + o.font; const w = c.measureText(t).width; c.textAlign = 'center'; c.fillText(t, Math.max(w / 2, Math.min(W - w / 2, x(v))), 42); } };
  const near = o.best != null && o.last != null && Math.abs(x(o.best) - x(o.last)) < 74;
  if (o.last != null) mark(o.last, near ? '' : 'last try', C.paper, 4.5);
  if (o.best != null) mark(o.best, near && o.last !== o.best ? 'best, last' : 'your best', C.lacquer, 5);
  if (o.live != null) { c.strokeStyle = C.lacquer; c.lineWidth = 3; c.beginPath(); c.moveTo(x(o.live), y - 9); c.lineTo(x(o.live), y + 9); c.stroke(); }
}
window.PAINT = { C, pathOf, shape, arrow, pinwheel, limit, knob, trace, ruler };
})();
