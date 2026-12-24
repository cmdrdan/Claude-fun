/* Paper snowflakes: a sheet folded into twelve layers. You cut the folded cone and see the sheet unfolded.
   In here the cone has its tip at (0, 0) and points up; it is 1 long and 30 degrees wide. */
(function (root) {
'use strict';
const HALF = Math.PI / 12, SIN = Math.sin(HALF), COS = Math.cos(HALF), APO = Math.cos(Math.PI / 6);
const LEFT = [-SIN, COS], RIGHT = [SIN * APO, COS * APO], CONE = [[0, 0], LEFT, RIGHT];
const R = 640, PW = Math.ceil(2 * SIN * R) + 8, PH = Math.ceil(COS * R) + 8, X0 = PW / 2, Y0 = PH - 4;

/* The cone with the cuts taken out, as a picture. Bits that no longer hang on fall away. Null if the sheet would come apart. */
function cone(cuts) {
  const c = document.createElement('canvas'); c.width = PW; c.height = PH; const g = c.getContext('2d', { willReadFrequently: true });
  const put = p => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(X0 + x * R, Y0 - y * R) : g.moveTo(X0 + x * R, Y0 - y * R)); g.closePath(); };
  g.fillStyle = '#fff'; put(CONE); g.fill(); g.globalCompositeOperation = 'destination-out'; for (const k of cuts) { put(k); g.fill('nonzero'); }
  const d = g.getImageData(0, 0, PW, PH), a = d.data, id = new Int32Array(PW * PH), found = []; const todo = new Int32Array(PW * PH);
  for (let s = 0; s < id.length; s++) {
    if (id[s] || a[s * 4 + 3] < 128) continue; const n = found.length + 1; let top = 0, size = 0, l = false, r = false, low = 9; todo[top++] = s; id[s] = n;
    while (top) { const i = todo[--top], x = i % PW, y = (i / PW) | 0, u = (x + .5 - X0) / R, v = (Y0 - y - .5) / R; size++; if (v < low) low = v; if (u * COS + v * SIN < 2.2 / R) l = true; if (v * SIN - u * COS < 2.2 / R) r = true;
      if (x > 0 && !id[i - 1] && a[i * 4 - 1] > 127) { id[i - 1] = n; todo[top++] = i - 1; } if (x < PW - 1 && !id[i + 1] && a[i * 4 + 7] > 127) { id[i + 1] = n; todo[top++] = i + 1; } if (y > 0 && !id[i - PW] && a[(i - PW) * 4 + 3] > 127) { id[i - PW] = n; todo[top++] = i - PW; } if (y < PH - 1 && !id[i + PW] && a[(i + PW) * 4 + 3] > 127) { id[i + PW] = n; todo[top++] = i + PW; } }
    found.push({ n, size, low, whole: l && r });
  }
  const keep = found.filter(f => f.whole).sort((x, y) => y.size - x.size)[0]; if (!keep || keep.size < R * R * .012) return null;
  if (found.length > 1) { for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) { const i = y * PW + x; if (id[i] === keep.n || !a[i * 4 + 3]) continue; if (id[i]) a[i * 4 + 3] = 0; else { let near = false; for (let q = -1; q < 2 && !near; q++) for (let w = -1; w < 2; w++) { const j = i + q * PW + w; if (id[j] === keep.n) { near = true; break; } } if (!near) a[i * 4 + 3] = 0; } } g.putImageData(d, 0, 0); }
  return { pic: c, low: keep.low, share: keep.size / (R * R * .5 * SIN * 2 * COS * APO) };
}
/* the whole sheet, twelve times round */
function open(pic, size) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), k = size / 2 / R * .985;
  for (let i = 0; i < 12; i++) {
    g.save(); g.translate(size / 2, size / 2); g.rotate(i * Math.PI / 6 + HALF); g.scale(i % 2 ? -k : k, k);
    g.beginPath(); g.moveTo(0, 3); g.lineTo(-SIN * R * 1.03 - 1.5, -COS * R * 1.03); g.lineTo(SIN * R * 1.03 + 1.5, -COS * R * 1.03); g.closePath(); g.clip(); g.drawImage(pic, -X0, -Y0); g.restore();
  }
  /* the creases catch a little light */
  g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 12; i++) { g.save(); g.translate(size / 2, size / 2); g.rotate(i * Math.PI / 6 + HALF); g.beginPath(); g.moveTo(0, 0); g.lineTo(-SIN * size, -COS * size); g.lineTo(SIN * size, -COS * size); g.closePath(); g.fillStyle = i % 2 ? 'rgba(127,82,221,.17)' : 'rgba(127,82,221,.03)'; g.fill(); g.restore(); }
  return c;
}
/* Cuts that make a handsome snowflake. Teeth bite in from the two long edges and leave a crooked branch between them. */
function invent(rnd = Math.random) {
  const at = (side, d, off = 0) => { const a = side * HALF; return [Math.sin(a) * d - Math.cos(a) * off * side, Math.cos(a) * d + Math.sin(a) * off * side]; }, cuts = [], pick = (a, b) => a + rnd() * (b - a);
  /* how far across the cone the branch runs, from one edge (0) to the other (1) */
  const lean = pick(.35, .65), wave = pick(.05, .16), turn = pick(0, 6), many = pick(5, 11), wide = d => 2 * SIN * d, thick = pick(.035, .06), bold = pick(.8, 2.3), airy = pick(.7, 1.6), branch = d => lean + wave * Math.sin(turn + d * many);
  for (const side of [-1, 1]) {
    let d = pick(.13, .2);
    while (d < .84) {
      const w = pick(.05, .125) * (.7 + d * .5) * (d < .3 ? Math.min(bold, 1.2) : bold), mid = d + w / 2, room = (side < 0 ? branch(mid) : 1 - branch(mid)) * wide(mid) - thick / 2, deep = Math.max(.015, room * pick(.72, 1)), tilt = pick(-.02, .06), k = rnd(); if (d + w > .9) break;
      if (k < .42) cuts.push([at(side, d, -.03), at(side, mid + tilt, deep), at(side, d + w, -.03)]);
      else if (k < .68) cuts.push([at(side, d, -.03), at(side, d + w * .05, deep * .5), at(side, mid + tilt, deep), at(side, d + w * .95, deep * .5), at(side, d + w, -.03)]);
      else if (k < .84) cuts.push([at(side, d, -.03), at(side, d + w * .4, deep * .35), at(side, d + w * .2 + tilt, deep), at(side, d + w * .75 + tilt, deep * .9), at(side, d + w * .7, deep * .3), at(side, d + w, -.03)]);
      else cuts.push(Array.from({ length: 11 }, (_, i) => { const t = i / 10 * Math.PI; return at(side, mid - Math.cos(t) * w / 2, -.004 + Math.sin(t) * deep * .9); }));
      d += w + pick(.028, .06) * airy;
    }
  }
  const r = rnd();
  if (r < .4) cuts.push([at(-1, .8, -.04), [pick(-.03, .03), pick(.9, .95)], at(1, .74, -.04), at(1, 1.15, -.1), at(-1, 1.15, -.1)]);
  else if (r < .75) cuts.push([at(-1, .93, -.04), [pick(-.06, 0), .78], [pick(.02, .06), .9], at(1, .77, -.04), at(1, 1.15, -.1), at(-1, 1.15, -.1)]);
  else cuts.push([at(-1, .74, -.04), at(-1, .82, .05), [-.02, .8], [.0, .95], at(1, .84, -.04), at(1, 1.15, -.1), at(-1, 1.15, -.1)]);
  const eye = pick(.03, .085); if (rnd() < .6) cuts.push(rnd() < .5 ? [[-.06, -.02], [-.06, eye], [.06, eye * 1.3], [.06, -.02]] : [[-.05, -.02], at(-1, eye * 1.35, -.01), [0, eye * .7], at(1, eye * 1.35, -.01), [.05, -.02]]);
  return cuts;
}

function Flakes(coneEl, nightEl, on) {
  const gc = coneEl.getContext('2d'), gn = nightEl.getContext('2d'), calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cuts = [], now = null, big = null, line = null, scraps = [], sky = [], sprites = [], shown = false, raf = 0, last = 0, grow = 1;
  let c = { w: 1, h: 1, k: 1, x: 0, y: 0 }, n = { w: 1, h: 1 };
  const fit = (el, g) => { const r = el.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); el.width = Math.max(1, Math.round(r.width * d)); el.height = Math.max(1, Math.round(r.height * d)); g.setTransform(d, 0, 0, d, 0, 0); return { w: r.width, h: r.height, d }; };
  function size() { c = fit(coneEl, gc); n = fit(nightEl, gn); c.k = Math.min((c.h - 36) / COS, (c.w - 48) / (2 * SIN)); c.x = c.w / 2; c.y = c.h / 2 + c.k * COS / 2; big = null; paint(); }
  const xy = ([x, y]) => [c.x + x * c.k, c.y - y * c.k], un = e => { const r = coneEl.getBoundingClientRect(); return [(e.clientX - r.left - c.x) / c.k, (c.y - (e.clientY - r.top)) / c.k]; };
  const trace = (g, p, f) => { g.beginPath(); p.forEach((q, i) => { const [x, y] = f(q); i ? g.lineTo(x, y) : g.moveTo(x, y); }); };
  function paint() {
    gc.clearRect(0, 0, c.w, c.h); now = now || cone(cuts);
    gc.save(); gc.shadowColor = 'rgba(43,18,64,.4)'; gc.shadowBlur = 14 * c.d; gc.shadowOffsetY = 5 * c.d; const s = c.k / R; gc.drawImage(now.pic, c.x - X0 * s, c.y - Y0 * s, PW * s, PH * s); gc.restore();
    if (line) { trace(gc, line, xy); gc.closePath(); gc.fillStyle = 'rgba(255,106,31,.28)'; gc.fill(); trace(gc, line, xy); gc.strokeStyle = '#2b1240'; gc.lineWidth = 2; gc.setLineDash([5, 4]); gc.stroke(); gc.setLineDash([]); }
    for (const q of scraps) { gc.save(); const [x, y] = xy(q.c); gc.translate(x + q.vx * q.t, y + 300 * q.t * q.t); gc.rotate(q.spin * q.t); gc.globalAlpha = Math.max(0, 1 - q.t * 1.1); trace(gc, q.p, ([u, v]) => [(u - q.c[0]) * c.k, -(v - q.c[1]) * c.k]); gc.closePath(); gc.fillStyle = '#fff'; gc.fill(); gc.restore(); }
  }
  function night(dt) {
    gn.fillStyle = '#24103a'; gn.fillRect(0, 0, n.w, n.h); const side = Math.min(n.w, n.h) * .84;
    if (!big) big = open(now.pic, Math.round(Math.min(1100, side * n.d)));
    for (const f of sky) { f.y += f.v * dt; f.a += f.s * dt; const r = f.r * Math.max(.7, Math.min(1.2, n.w / 800)); if (f.y * n.h > n.h + r * 2) { f.y = -r * 2 / n.h; f.x = Math.random(); } gn.save(); gn.globalAlpha = f.o; gn.translate(f.x * n.w + Math.sin(f.a * 1.7) * 14, f.y * n.h); gn.rotate(f.a); gn.drawImage(f.pic, -r, -r, 2 * r, 2 * r); gn.restore(); }
    gn.save(); gn.shadowColor = 'rgba(10,2,22,.75)'; gn.shadowBlur = 26 * n.d; gn.translate(n.w / 2, n.h / 2); const z = .9 + .1 * grow; gn.scale(z, z); gn.drawImage(big, -side / 2, -side / 2, side, side); gn.restore();
  }
  function tick(t) {
    raf = 0; if (!shown) return; const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; grow = Math.min(1, grow + dt * 5); if (scraps.length) { scraps.forEach(q => { q.t += dt; }); scraps = scraps.filter(q => q.t < 1); paint(); }
    night(calm() ? 0 : dt); if (!calm() || scraps.length || grow < 1) raf = requestAnimationFrame(tick);
  }
  const wake = () => { if (!raf && shown) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  function refresh() { now = cone(cuts); big = null; grow = calm() ? 1 : 0; paint(); wake(); }
  function add(p) {
    const next = [...cuts, p], made = cone(next); if (!made) { on.refused(); paint(); return false; }
    if (now && Math.abs(made.share - now.share) < .0004) { on.nothing(); paint(); return false; }
    cuts = next; if (!calm()) scraps.push({ p, c: p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length], [0, 0]), t: 0, vx: (Math.random() - .5) * 60, spin: (Math.random() - .5) * 6 }); now = made; big = null; grow = calm() ? 1 : 0; paint(); wake(); on.cut(made.share); return true;
  }
  const sprite = k => { const m = cone(k); return m && open(m.pic, 150); };
  const flying = (pic, y) => ({ pic, x: Math.random(), y, a: Math.random() * 6, v: .018 + Math.random() * .03, s: (Math.random() - .5) * .5, r: 22 + Math.random() * 30, o: .45 + Math.random() * .4 });
  function setSky(list) { sprites = list.map(sprite).filter(Boolean); sky = []; if (sprites.length) for (let i = 0; i < Math.min(26, 6 + sprites.length * 4); i++) sky.push(flying(sprites[i % sprites.length], Math.random() * 1.1 - .1)); wake(); }
  function release(k) { const s = sprite(k); if (!s) return; sprites.push(s); for (let i = 0; i < 5; i++) sky.push(flying(s, -.08 - i * .13)); if (sky.length > 34) sky.splice(0, sky.length - 34); wake(); }
  let pen = null;
  coneEl.addEventListener('pointerdown', e => { if (pen !== null) return; pen = e.pointerId; coneEl.setPointerCapture(pen); line = [un(e)]; e.preventDefault(); paint(); });
  coneEl.addEventListener('pointermove', e => { if (e.pointerId !== pen) return; for (const q of e.getCoalescedEvents ? e.getCoalescedEvents().concat(e) : [e]) { const p = un(q), z = line[line.length - 1]; if (Math.hypot(p[0] - z[0], p[1] - z[1]) * c.k > 2.5) line.push(p); } paint(); });
  const up = e => { if (e.pointerId !== pen) return; pen = null; const p = line; line = null; if (e.type === 'pointercancel' || p.length < 4) { paint(); return; } add(p.length > 90 ? p.filter((_, i) => i % Math.ceil(p.length / 90) === 0) : p); };
  coneEl.addEventListener('pointerup', up); coneEl.addEventListener('pointercancel', up);
  new ResizeObserver(() => { if (shown) size(), wake(); }).observe(nightEl);
  return {
    show(on) { shown = on; if (on) { size(); wake(); } }, add, undo() { if (!cuts.length) return false; cuts = cuts.slice(0, -1); refresh(); return true; }, clear() { cuts = []; refresh(); }, set(k) { cuts = k; if (!cone(cuts)) cuts = []; refresh(); },
    get cuts() { return cuts; }, setSky, release, invent() { for (let i = 0; i < 40; i++) { const k = invent(), m = cone(k); if (m && m.share > .3 && m.share < .7 && m.low < .14) return k; } return []; }
  };
}
root.Flakes = Flakes; root.Flakes.invent = invent; root.Flakes.cone = cone; root.Flakes.unfold = open; root.Flakes.CONE = CONE;
})(globalThis);
