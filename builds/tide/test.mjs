/* node test.mjs : does the machine say what the page says it says? */
import { createRequire } from 'node:module';
globalThis.self = globalThis; const need = createRequire(import.meta.url);
const T = need('./tide.js'), M = need('./machine.js'), HARBOURS = need('./harbours.js'), F = need('./noaa.json'), { STEPS } = need('./lessons.js');
let ok = 0, bad = 0; const is = (yes, what) => { if (yes) ok++; else { bad++; console.log('NOT RIGHT:', what); } }, near = (a, b, d, what) => is(Math.abs(a - b) <= d, `${what}: ${a}, expected ${b}`);
const HOUR = 36e5, DAY = 864e5, wheels = h => h.wheels.map(([name, amp, phase]) => ({ name, amp, phase })), at = s => Date.parse(s.replace(' ', 'T') + ':00Z');

/* 1. every wheel turns at the speed NOAA gives it */
for (const [name, sp] of Object.entries(F.speeds)) near(T.speed(name), sp, 1e-5, `speed of ${name} (NOAA gives it to ${(String(sp).split('.')[1] || '').length} places)`);
is(HARBOURS.every(h => h.wheels.every(w => T.WHEELS[w[0]])), 'the machine has every wheel each harbour needs');
is(HARBOURS.length === 10 && HARBOURS.every(h => h.wheels.length >= 30 && h.wheels.length <= 34), 'ten harbours, between 30 and 34 wheels each');

/* 2. hour by hour against NOAA's own predictions: 3 cm at eight harbours, 7 cm at Seattle and Juneau */
const worst = {};
for (const h of HARBOURS) for (const key of ['20270101', '20360701']) {
  const f = F[`${h.id}_${key}`], t0 = at(f.start), P = T.prepare(wheels(h), t0), mid = T.node(T.sky(Date.UTC(new Date(t0).getUTCFullYear(), 6, 2))); let e = 0, ex = 0;
  f.mm.forEach((v, i) => { const t = t0 + i * HOUR, z = T.fast(P, t); e = Math.max(e, Math.abs(z * 1000 - v)); if (i % 97 === 0) ex = Math.max(ex, Math.abs(T.height(wheels(h), t, T.sky(t), mid) - z)); });
  worst[h.name] = Math.max(worst[h.name] || 0, e);
  is(e <= (['9447130', '9452210'].includes(h.id) ? 70 : 30), `${h.name} ${key}: ${e.toFixed(0)} mm from NOAA at worst`);
  is(ex < 1e-6, `${h.name} ${key}: the quick sum and the full sum agree (${(ex * 1000).toFixed(4)} mm)`);
  /* high and low waters: every one found, half within 5 minutes, nine in ten within 21, and the right height even where the time is vague */
  const got = T.turns(P, t0, t0 + 30 * DAY), want = f.turns.filter(x => at(x[0]) >= t0 + HOUR && at(x[0]) <= t0 + 30 * DAY - HOUR), late = [];
  let miss = 0, dz = 0;
  for (const [s, mm, type] of want) { const w = at(s), m = got.find(g => Math.abs(g.at - w) < 3 * HOUR && g.high === (type === 'H')); if (!m) miss++; else { late.push(Math.abs(m.at - w) / 6e4); dz = Math.max(dz, Math.abs(m.z * 1000 - mm)); } }
  late.sort((a, b) => a - b);
  is(miss === 0, `${h.name} ${key}: every one of NOAA's ${want.length} high and low waters is found (${miss} missing)`);
  is(late[late.length >> 1] <= 5 && late[Math.floor(late.length * 0.9)] <= 21, `${h.name} ${key}: half within 5 minutes, nine in ten within 21 (${late[late.length >> 1].toFixed(1)}, ${late[Math.floor(late.length * 0.9)].toFixed(1)})`);
  if (!['8729840', '8771450', '1612340'].includes(h.id)) is(late[late.length - 1] <= 12, `${h.name} ${key}: where the tide is big, every one within 12 minutes (${late[late.length - 1].toFixed(1)})`);
  is(dz <= (['9447130', '9452210'].includes(h.id) ? 70 : 30), `${h.name} ${key}: heights of high and low water within the same margin (${dz.toFixed(0)} mm)`);
}
is(Object.values(worst).filter(e => e <= 30).length >= 8, 'eight harbours within 3 cm');

/* 3. the same moment always gives the same tide */
{ const h = HARBOURS[0], t = Date.UTC(2031, 4, 6, 7, 30); near(T.height(wheels(h), t), T.height(wheels(h), t), 0, 'repeatable'); }

/* 4. the machine: the cord never stretches, and the pen rises by twice the sum of the slides */
{
  const m = M.hang(M.place(8, { x0: 14, x1: 700, fixY: 120, movY: 210, crankY: 40, penX: 820, rho: 14, rhoC: 9 }), 400);
  const long = pts => { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return s; };
  const L0 = long(M.cord(m, new Array(8).fill(0), 400));
  for (let k = 0; k < 50; k++) {
    const downs = Array.from({ length: 8 }, (_, i) => 40 * Math.sin(k * 1.7 + i * 2.3));
    const pts = M.cord(m, downs, 400), y = pts[pts.length - 1][1];
    near(long(pts) / L0, 1, 1e-4, 'the cord keeps its length');
    near(400 - y, 2 * downs.reduce((a, b) => a + b), 1e-9, 'the pen rises by twice the slides');
    near(pts[pts.length - 1][0], 820, 1e-9, 'the pen hangs straight down');
  }
}

/* 5. what the steps say */
const hrs = name => 360 / T.speed(name);
near(hrs('M2') * 60, 12 * 60 + 25, 0.5, 'the Moon’s wheel: once every 12 hours 25 minutes');
near((2 * hrs('M2') - 24) * 60, 50, 1, 'each high water about 50 minutes later than the day before');
near(hrs('S2'), 12, 1e-9, 'the Sun’s wheel: every 12 hours exactly');
near(360 / (T.speed('S2') - T.speed('M2')) / 24, 14.8, 0.05, 'springs every 14.8 days');
near(360 / (T.speed('M2') - T.speed('N2')) / 24, 27.6, 0.05, 'nearest every 27.6 days');
{
  const h = HARBOURS.find(h => h.id === '9414290'), t0 = Date.UTC(2027, 0, 1), P = T.prepare(wheels(h), t0).filter(w => ['M2', 'S2', 'N2', 'K1', 'O1'].includes(w.name));
  const hi = T.turns(P, t0, t0 + 30 * DAY).filter(e => e.high); let diff = 0; for (let i = 1; i < hi.length; i++) diff = Math.max(diff, Math.abs(hi[i].z - hi[i - 1].z));
  is(diff > 0.3, `with the once-a-day wheels, San Francisco’s two high waters differ (by up to ${diff.toFixed(2)} m)`);
  const P3 = T.prepare(wheels(h), t0).filter(w => ['M2', 'S2'].includes(w.name)), d = []; for (let k = 0; k < 30; k++) { const e = T.turns(P3, t0 + k * DAY, t0 + (k + 1) * DAY).filter(e => e.high); if (e.length) d.push(e[0].z); }
  is(Math.max(...d) - Math.min(...d) > 0.2, 'Moon and Sun together make springs and neaps');
}
{
  const h = HARBOURS.find(h => h.id === '8729840'), t0 = Date.UTC(2027, 0, 1), P = T.prepare(wheels(h), t0), A = Object.fromEntries(h.wheels.map(w => [w[0], w[1]]));
  is(A.K1 + A.O1 > 3 * (A.M2 + A.S2), 'in Pensacola the once-a-day wheels are much bigger');
  let run = 0, best = 0; for (let k = 0; k < 60; k++) { const n = T.turns(P, t0 + k * DAY, t0 + (k + 1) * DAY).filter(e => e.high).length; run = n === 1 ? run + 1 : 0; best = Math.max(best, run); }
  is(best >= 5, `Pensacola has days on end with one high water (${best} in a row)`);
}
is(STEPS.every(s => s.harbour === null || HARBOURS.some(h => h.id === s.harbour)) && STEPS.every(s => s.on === 'all' || s.on.every(n => T.WHEELS[n])), 'every step names a real harbour and real wheels');
is(STEPS.length === 7, 'seven steps');

console.log(`${ok} right, ${bad} not right`); console.log('worst mm:', JSON.stringify(Object.fromEntries(Object.entries(worst).map(([k, v]) => [k, Math.round(v)]))));
process.exit(bad ? 1 : 0);
