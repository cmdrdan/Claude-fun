/* node test.mjs : is the clock what the page says it is? */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
globalThis.self = globalThis; const need = createRequire(import.meta.url), M = need('./mech.js'), P = need('./parts.js'), B = need('./bell.js'); need('./steps.js');
const { STEPS, START, REG, perDay } = globalThis.Steps, RAD = M.RAD, TAU = M.TAU;
let ok = 0, bad = 0; const is = (yes, what) => { if (yes) ok++; else { bad++; console.log('NOT RIGHT:', what); } }, near = (a, b, d, what) => is(Math.abs(a - b) <= d, `${what}: ${a}, expected ${b}`);
const GOOD = { N: 30, L: REG, a: 60, b: 64, c: 90, d: 96, mass: 15, slow: true, nut: 0 }, secs = s => Math.round(s / M.DT);
const clock = (q, deg = 3) => { const m = new M.Machine(P.machine({ ...START, ...q })); m.th = deg * RAD; m.free(); return m; };
/* seconds gained in a day, measured the way the page measures it */
function speed(q, settle = 900, over = 600) { const m = clock(q); m.run(secs(settle)); const t = m.crossed, n = m.crossings; m.run(secs(over)); const k = m.crossings - n; return k < 3 ? null : (k / (m.crossed - t) * 3600 / (q.N * P.slower(q)) - 1) * 86400; }

/* 1. a pendulum alone: the time of a swing against the exact formula, narrow and very wide */
for (const L of [0.25, 0.6, 0.994, 1.5]) for (const deg of [1, 5, 20, 40, 60, 90]) {
  const m = new M.Machine({ wheel: false, anchor: false, mass: 0, L, air: 0, wind: 0 }); m.Ip = m.p.bob * L * L; m.th = -deg * RAD; m.run(secs(4)); const t = m.crossed, n = m.crossings; m.run(secs(40));
  near((m.crossed - t) / (m.crossings - n) / M.exactPeriod(L, deg * RAD), 1, 3e-6, `period at ${L} m and ${deg} degrees`);
}
for (const x of [0.02, 0.1, 0.3]) near(M.exactPeriod(1, x) / M.smallPeriod(1), 1 + x * x / 16 + 11 * x ** 4 / 3072, x ** 6 / 300, 'the exact formula against its known series');
is(M.exactPeriod(0.6, 40 * RAD) > M.exactPeriod(0.6, 5 * RAD), 'a wide swing is slower'); is(M.exactPeriod(0.6, 40 * RAD) / M.exactPeriod(0.6, 5 * RAD) < 1.035, 'but only a touch');
near(M.lengthFor(2) * 100, 99.4, 0.05, 'the length for one second'); near(M.smallPeriod(4) / M.smallPeriod(1), 2, 1e-12, 'four times as long, twice as slow'); near(Math.PI * Math.sqrt(0.994 / 9.81), 1, 0.0005, 'the formula shown in step 7');

/* 2. energy never comes from nowhere */
{ const m = new M.Machine({ wheel: false, anchor: false, mass: 0, air: 0, wind: 0 }); m.th = 0.5; m.run(2); const e = m.energy().swing; let lo = 9, hi = 0; for (let i = 0; i < secs(600); i++) { m.step(); const x = m.energy().swing; lo = Math.min(lo, x); hi = Math.max(hi, x); } near(lo / e, 1, 3e-6, 'free swing keeps its energy (least)'); near(hi / e, 1, 3e-6, 'free swing keeps its energy (most)'); }
for (const q of [{ N: 24, L: 0.6 }, GOOD, { ...GOOD, mass: 40 }, { N: 60, L: 0.6, mass: 0.1 }]) {
  const m = clock(q), all = () => { const e = m.energy(); return e.swing + e.wheel + e.weight; }, lost = () => Object.values(m.spent).reduce((a, b) => a + b, 0); m.run(secs(5)); const e0 = all() + lost(), k0 = m.spent.knock, h0 = m.h; let up = 0, k = m.spent.knock, r = m.spent.rub;
  for (let i = 0; i < secs(180); i++) { m.step(); const gone = m.spent.knock + m.spent.rub; if (gone < k + r) up += k + r - gone; k = m.spent.knock; r = m.spent.rub; }
  const used = m.p.mass * m.p.g * (h0 - m.h); near((all() + lost() - e0) / used, 0, 0.0005, `every joule accounted for with ${m.p.mass} kg`); is(up / used < 1e-4, `claws and teeth never add energy (${(up / used).toExponential(1)} of what the weight gave)`); is(m.spent.knock > k0 && m.spent.air > 0 && m.spent.rub > 0 && m.spent.pivot > 0, 'air, rubbing and knocks all take some');
}
{ const m = clock({ ...START, mass: 0 }); m.run(5); let e = m.energy(), top = e.swing + e.wheel, rise = 0; for (let i = 0; i < secs(120); i++) { m.step(); e = m.energy(); const x = e.swing + e.wheel; if (x > top) rise += x - top; top = x; } is(rise < 1e-5, `with no weight the clock only ever loses energy (${rise})`); }

/* 3. one tooth for each two swings, and solid things stay solid: two simulated hours, then every wheel on offer */
function watch(q, time, what) {
  const m = clock(q); m.run(secs(4)); let sides = 0, last = -1, thin = 1, worst = 0; const n0 = m.crossings; m.onTick = k => { if (k.side === last) sides++; last = k.side; }; let base = null; m.onCross = () => { const x = m.ph / m.e.pitch; if (base === null) base = x - m.crossings; worst = Math.max(worst, Math.abs(x - m.crossings - base)); };
  const c0 = m.count; for (let i = 0; i < secs(time); i++) { m.step(); if (m.near[0] < thin) thin = m.near[0]; if (m.near[1] < thin) thin = m.near[1]; if (m.h < 0.01) m.h = M.FLOOR_DROP; }
  is(m.crossings - n0 > time / 3 && worst < 0.2, `${what}: exactly one tooth for every two swings (${m.crossings - n0} teeth, off by ${worst.toFixed(3)} at most)`); is(sides === 0, `${what}: the claws take turns`); near(m.count - c0, 2 * (m.crossings - n0), 2, `${what}: two ticks for each tooth`); is(thin > -5e-6, `${what}: claw and tooth never pass into each other (${(thin * 1e6).toFixed(2)} thousandths of a millimetre)`);
}
watch(GOOD, 7200, 'the finished clock, two hours');
for (const N of [20, 24, 28, 30, 32, 36, 40, 60]) watch({ ...GOOD, N, mass: N === 60 ? 25 : 15 }, 240, N + ' teeth');
for (const L of [0.2, 0.4, 0.8, 1.08]) watch({ L, mass: 0.05 }, 200, `a pendulum of ${L} m`);

/* 4. it keeps time */
near(speed(GOOD, 900, 1800), 0, 1, 'the finished clock, seconds a day'); near(REG * 100, 99.4, 0.1, 'and its length is the one the page names');
/* 5. the nut, and the way the page teaches to use it */
{ const a = speed(GOOD), b = speed({ ...GOOD, nut: 1 }), shown = 0.7 / 994 / 2 * 86400; near(b - a, shown, 0.3, 'one turn of the nut'); near(shown, 30, 0.6, 'the 30 seconds in the text');
  for (const L of [0.99, 1]) { let nut = 0; for (let i = 0; i < 4; i++) { const d = speed({ ...GOOD, L, nut }, 300, 300); if (Math.abs(d) < 5) break; nut -= Math.round(d / 30.4 * 8) / 8; } near(speed({ ...GOOD, L, nut }), 0, 5, `set with the nut, starting from ${L} m`); } }
/* 6. too light a weight and it stops: the choices offered in steps 6 and 10 */
const lives = (q, time) => { const m = clock(q); let t = 0; m.onTick = k => { t = k.t; }; for (let i = 0; i < time; i++) { m.run(1000); if (m.h < 0.03) m.h = M.FLOOR_DROP; } return m.t - t < 10; };
for (const [g, yes] of [[5, false], [10, false], [20, true], [50, true], [100, true]]) is(lives({ mass: g / 1000 }, 1800) === yes, `step 6: ${g} g ${yes ? 'keeps it going' : 'is too light'}`);
for (const [kg, yes] of [[0.05, false], [1, false], [15, true], [40, true]]) is(lives({ ...GOOD, mass: kg }, 1200) === yes, `step 10: ${kg} kg ${yes ? 'keeps it going' : 'is too light'}`);
is(lives({ ...GOOD, rub: 0.25 }, 600), 'dry claws still run'); is(!lives({ ...GOOD, air: 0.1 }, 1200), 'thick air stops it');

/* 7. the wheels */
is(P.slower(GOOD) === 60 && P.twelve(GOOD) === 12 && P.slowest(GOOD) === 720, 'exactly 60, 12 and 720');
{ const T = [48, 56, 60, 64, 72, 80], two = []; for (const a of T) for (const b of T) if (a * b === 60 * 64) two.push(a + 'x' + b); is(two.join() === '48x80,60x64,64x60,80x48', 'the pairs that make an hour: ' + two); const F = [80, 90, 96, 100], tw = []; for (const c of F) for (const d of F) if (P.twelve({ c, d }) === 12) tw.push(c + 'x' + d); is(tw.join() === '90x96,96x90', 'the pairs that make twelve: ' + tw); }
is(60 / 2 === 30 && M.escapement(30).N === 30, 'two ticks a tooth, thirty teeth, sixty seconds');
/* drawn teeth fit into each other: roll each pair by one tooth and look for overlap */
function fits(nb, ns, mod) {
  const big = P.bigTooth(nb, mod), small = P.smallTooth(nb, ns, mod), rb = nb * mod / 2, rs = ns * mod / 2, d = rb + rs, wide = (t, r) => { if (r <= t[0][0]) return 9; for (let i = 1; i < t.length; i++) if (r <= t[i][0]) { const f = (r - t[i - 1][0]) / (t[i][0] - t[i - 1][0]); return t[i - 1][1] + f * (t[i][1] - t[i - 1][1]); } return -9; }; let worst = 0;
  const inside = (t, n, turn, x, y) => { const r = Math.hypot(x, y); let a = (Math.atan2(y, x) - turn) / TAU * n; a = (a - Math.round(a)) * TAU / n; const w = wide(t, r); return w === 9 ? t[0][0] - r : (w - Math.abs(a)) * r; };
  for (let u = 0; u < 1; u += 0.05) { const ab = u * TAU / nb, as = P.mesh([0, 0], ab, nb, [d, 0], ns); for (const [x, y] of P.outline(nb, big)) { const X = x * Math.cos(ab) - y * Math.sin(ab) - d, Y = x * Math.sin(ab) + y * Math.cos(ab); if (Math.hypot(X, Y) < rs + 2 * mod) worst = Math.max(worst, inside(small, ns, as, X, Y)); } for (const [x, y] of P.outline(ns, small)) { const X = x * Math.cos(as) - y * Math.sin(as) + d, Y = x * Math.sin(as) + y * Math.cos(as); worst = Math.max(worst, inside(big, nb, ab, X, Y)); } }
  return worst;
}
for (const [nb, ns, mod] of [[48, 8], [56, 8], [60, 8], [64, 8], [72, 8], [80, 8], [96, 8], [90, 30, P.MOD2], [96, 24, P.MOD2], [80, 40, P.MOD2], [100, 20, P.MOD2], [78, 8, 0.0022], [48, 8, 0.0016]]) { const w = fits(nb, ns, mod || P.MOD); is(w < 6e-5, `teeth of ${nb} and ${ns} overlap by ${(w * 1000).toFixed(3)} mm`); }

/* 8. the first two steps: it falls faster and faster, and a brake either lets it run away or sticks */
function fall(brake) { const m = new M.Machine({ ...P.machine(START), pendulum: false, anchor: false }), f = brake * 0.4 * 0.079; m.brake = f * 0.3; m.brakeStatic = f * 0.47; let q = 0; const at = []; for (let i = 0; i < 30000 && m.h > 0; i++) { m.step(); if (m.ph > q * TAU / 2) { at.push(m.t); q++; } } return { m, down: m.h <= 0, gaps: at.slice(1).map((t, i) => t - at[i]) }; }
{ const f = fall(0), p = f.m.p, a = (p.mass * p.g * p.drum - p.pivot) / (p.wheelI + p.mass * p.drum ** 2) * p.drum; near(f.m.t, Math.sqrt(2 * M.FLOOR_DROP / a), 0.003, 'the time of the fall'); is(f.gaps.every((g, i) => !i || g < f.gaps[i - 1] + 0.002), 'each half turn is quicker than the last');
  for (let b = 0; b <= 1.001; b += 0.02) { const r = fall(b); is(!r.down || r.gaps[0] > 3 * r.gaps.at(-1), `brake at ${b.toFixed(2)}: it runs away or it sticks`); } is(fall(0.28).down && !fall(0.8).down, 'both can happen'); }
/* 9. numbers in the words */
{ const day = M.FLOOR_DROP / (P.DRUM * TAU) * 12; near(day, 24, 0.7, 'one winding lasts a day'); const lifts = 3600 * TAU * 0.01 / 60 / M.FLOOR_DROP; near(Math.floor(lifts), 8, 0, 'lifts in an hour, step 9'); is(P.machine({ ...GOOD }).down === 720, 'the slow end is 720 times slower');
  const m = new M.Machine({ ...P.machine(START), wheel: false, anchor: false, mass: 0 }); m.th = 0.09; m.run(secs(300)); const w = Math.sqrt(2 * m.energy().swing / m.mgL) / RAD; is(w > 0.4 && w < 1.5, `step 4: after five minutes ${w.toFixed(2)} degrees`); }
is(perDay(0.4).startsWith('It is right'), 'words for a good clock'); is(perDay(-43) === 'It loses 43 seconds a day', 'words for a slow clock');
is(STEPS.length === 12 && STEPS.every(s => s.name && s.text && s.task && s.answer && s.solve), 'twelve whole steps');

/* 10. the bell counts, hour after hour for a day, and stops at each notch */
{ const b = new B.Bell(); let n = 0; b.onRing = () => n++; const got = []; for (let h = 1; h <= 24; h++) { n = 0; for (let i = 0; i < 230000; i++) b.step(((i / 1000 - 200) / 3600 + 1) % 1); got.push(n); is(b.asleep && b.hour === ((h - 1) % 12) + 1, `the count lever is home after ${h}`); } is(got.join() === [...Array(24)].map((_, i) => i % 12 + 1).join(), 'the bell strikes 1 to 12, twice: ' + got); is(b.h > 0.05, 'on one winding'); const e = b.energy(); near(B.DROP * 6 * M.G - e > 0 ? 1 : 0, 1, 0, 'the bell only spends'); }

/* 11. the page asks for nothing from outside but its typefaces */
for (const f of ['index.html', 'style.css', 'app.js', 'draw.js', 'steps.js', 'sound.js', 'bell.js', 'parts.js', 'mech.js']) { const u = readFileSync(new URL(f, import.meta.url), 'utf8').match(/https?:\/\/[^\s"')]+/g) || []; is(u.every(x => /^https:\/\/fonts\.(googleapis|gstatic)\.com/.test(x)), `${f} reaches out only for typefaces: ${u}`); }
console.log(bad ? `${bad} checks failed, ${ok} passed` : `All ${ok} checks passed`); process.exit(bad ? 1 : 0);
