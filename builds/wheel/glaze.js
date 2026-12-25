/* Glaze is glass that has to stay on a pot. Three jobs: quartz makes the glass, melters (chalk, ash, the potash in feldspar) let it melt,
   and the alumina in clay keeps it stiff enough not to run off. Potters count these in molecules, with the melters set to one: the Seger formula (Hermann Seger, 1886).
   R. T. Stull fired a whole chart of such mixtures in 1912 and saw where they come out glossy, matt or crackled. This file follows the outlines of that chart. */
(function () {
  'use strict';
  const OX = ['SiO2', 'Al2O3', 'K2O', 'CaO', 'MgO', 'Fe', 'Cu', 'Co', 'Sn'], K = OX.length, MOL = { SiO2: 60.08, Al2O3: 101.96, K2O: 94.2, CaO: 56.08, MgO: 40.3 }, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  /* What stays of one gram of each powder after the fire. Feldspar: potash feldspar as in the books. Ash: an average washed wood ash; every tree gives another one. */
  const POWDER = {
    feldspar: { name: 'Feldspar', does: 'a rock that melts by itself', o: { SiO2: 0.648, Al2O3: 0.183, K2O: 0.169 }, rgb: [0.86, 0.80, 0.76] },
    quartz: { name: 'Quartz', does: 'makes the glass', o: { SiO2: 1 }, rgb: [0.93, 0.93, 0.92] },
    chalk: { name: 'Chalk', does: 'helps everything melt', o: { CaO: 0.56 }, rgb: [0.97, 0.97, 0.95] },
    clay: { name: 'White clay', does: 'keeps the glaze on the pot', o: { SiO2: 0.465, Al2O3: 0.395 }, rgb: [0.91, 0.89, 0.85] },
    ash: { name: 'Wood ash', does: 'melts well and likes to run', o: { CaO: 0.38, K2O: 0.06, MgO: 0.07, SiO2: 0.17, Al2O3: 0.03, Fe: 0.026 }, rgb: [0.62, 0.60, 0.57] },
    iron: { name: 'Iron rust', does: 'honey to black, sea green in smoke', o: { Fe: 1 }, rgb: [0.52, 0.16, 0.08] }, copper: { name: 'Copper', does: 'green, red in smoke', o: { Cu: 1 }, rgb: [0.16, 0.17, 0.16] }, cobalt: { name: 'Cobalt', does: 'blue, and very strong', o: { Co: 1 }, rgb: [0.14, 0.14, 0.18] }, tin: { name: 'Tin', does: 'white, hides the clay', o: { Sn: 1 }, rgb: [0.95, 0.94, 0.90] }
  };
  const BASE = ['feldspar', 'quartz', 'chalk', 'clay', 'ash'], COLOUR = ['iron', 'copper', 'cobalt', 'tin'];
  // the buckets that stand ready. The colours come on top of a hundred parts of the rest, as potters write it
  const READY = {
    clear: { name: 'Clear', feldspar: 38, quartz: 32, chalk: 19, clay: 11 },
    pale: { name: 'A little iron', feldspar: 42, quartz: 30, chalk: 18, clay: 10, iron: 1.8 },
    dark: { name: 'Much iron', feldspar: 42, quartz: 24, chalk: 17, clay: 17, iron: 9 },
    copper: { name: 'Copper', feldspar: 41, quartz: 30, chalk: 19, clay: 10, copper: 1.1, tin: 0.8 },
    cobalt: { name: 'Cobalt', feldspar: 40, quartz: 29, chalk: 19, clay: 12, cobalt: 0.7 },
    tin: { name: 'White', feldspar: 40, quartz: 26, chalk: 20, clay: 14, tin: 8 },
    ash: { name: 'Ash', feldspar: 30, quartz: 12, clay: 16, ash: 42 },
    stone: { name: 'Matt', feldspar: 38, quartz: 4, chalk: 23, clay: 35, tin: 3 }
  };
  // a recipe as a row of oxides, for one gram of dry powder
  function melt(r) { const v = new Float32Array(K); let base = 0; for (const p of BASE) base += r[p] || 0; if (!base) return v; for (const p of [...BASE, ...COLOUR]) { const g = (r[p] || 0) / base; if (g) for (const o in POWDER[p].o) v[OX.indexOf(o)] += g * POWDER[p].o[o]; } return v; }
  function powder(r) { const c = [0, 0, 0]; let s = 0; for (const p of [...BASE, ...COLOUR]) { const g = (r[p] || 0) * (p === 'iron' ? 3.2 : p === 'cobalt' || p === 'copper' ? 5 : 1); s += g; for (let i = 0; i < 3; i++) c[i] += g * POWDER[p].rgb[i]; } return s ? c.map(a => a / s) : [0.9, 0.9, 0.9]; }

  // molecules, with the melters together set to one
  function seger(v, at = 0) { const k = v[at + 2] / MOL.K2O, c = v[at + 3] / MOL.CaO, m = v[at + 4] / MOL.MgO, f = k + c + m || 1e-9; return { S: v[at] / MOL.SiO2 / f, A: v[at + 1] / MOL.Al2O3 / f, K: k / f, C: c / f, M: m / f }; }
  // how much the glass shrinks while it cools, in millionths for each degree (sums by West and Gerrow). Stoneware shrinks by about 6.5; a glaze that wants to shrink more is too small for its pot and cracks into a net
  function swell(v, at = 0) { const s = v[at] + v[at + 1] + v[at + 2] + v[at + 3] + v[at + 4] || 1; return 100 * (0.035 * v[at] + 0.063 * v[at + 1] + 0.331 * v[at + 2] + 0.148 * v[at + 3] + 0.026 * v[at + 4]) / s; }
  // when it is melted through, in degrees
  const ripe = q => 1165 + 27 * Math.max(0, q.S - 2.8) + 210 * Math.max(0, q.A - 0.3) - 60 * Math.max(0, 0.45 - Math.abs(q.K - 0.35)) * 0.4 + (q.S < 1.6 ? 60 * (1.6 - q.S) : 0) + (q.K < 0.08 ? 30 : 0);
  /* What the fire makes of it. heat: the highest degrees. Returns: done 0..1 (0 still powder), run (how easily it flows), gloss 0..1, craze 0..1 */
  function fate(v, heat, at = 0) {
    const q = seger(v, at), T = ripe(q), over = heat - T, done = ease(-55, 10, over), ratio = q.S / Math.max(0.02, q.A), stiff = 0.35 + q.A * 1.9 + q.S * 0.075, run = done * Math.exp(clamp(over, -80, 220) / 46) * 0.040 / (stiff * stiff * stiff) * (1 + (v[at + 6] + v[at + 5] * 0.6) * 3);
    const matt = Math.max(1 - ease(4.6, 6.8, ratio), 1 - ease(1.4, 2.2, q.S)), gloss = done * (1 - 0.92 * matt); return { q, T, over, done, run, gloss, ratio, craze: ease(7.35, 8.3, swell(v, at)) * done * (1 - matt * 0.8) };
  }
  /* Colour. How much red, green and blue light one millimetre of glaze swallows. smoke: 0 clear fire, 1 smoky fire.
     Smoke takes oxygen away: rust yellow iron turns sea green, and green copper turns red. The numbers are set by eye, after what potters find. */
  function drink(v, h, smoke, q, out = [0, 0, 0], at = 0) {
    const s = v[at] + v[at + 1] + v[at + 2] + v[at + 3] + v[at + 4] || 1, fe = 100 * v[at + 5] / s, cu = 100 * v[at + 6] / s, co = 100 * v[at + 7] / s; let r = 0.02, g = 0.015, b = 0.03;
    if (fe > 0.01) { const thin = ease(0.1, 0.5, h), sm = smoke * (fe > 5 ? 0.10 + 0.90 * thin : 1), much = 1 + (fe / 5.2) ** 2.4 * 0.75; const rust = fe > 5 ? 1 - ease(0.34, 0.60, h) : 0, ox = [0.085 * (1 - 0.88 * rust), 0.27 * (1 - 0.76 * rust), 0.80], re = [0.37, 0.120, 0.172]; r += fe * much * (ox[0] * (1 - sm) + re[0] * sm); g += fe * much * (ox[1] * (1 - sm) + re[1] * sm); b += fe * much * (ox[2] * (1 - sm) + re[2] * sm); if (fe > 5) { const d = (fe - 5) * 0.28 * thin * (1 - 0.85 * rust); r += d; g += d * 1.1; b += d * 1.2; } }
    if (cu > 0.005) { const al = ease(0.3, 0.7, q ? q.K : 0.3), sm = ease(0.35, 0.8, smoke), keep = ease(0.12, 0.5, h), ox = [1.25, 0.20, 0.62 - 0.40 * al], c = Math.min(cu, 5); const liver = Math.max(0, cu - 1.4) * 0.9; r += c * ox[0] * (1 - sm) + sm * keep * (0.62 * Math.min(1, cu) + liver * 0.8); g += c * ox[1] * (1 - sm) + sm * keep * (3.6 * Math.min(1.3, cu) + liver); b += c * ox[2] * (1 - sm) + sm * keep * (2.9 * Math.min(1.3, cu) + liver); }
    if (co > 0.002) { const c = Math.min(co, 4); r += c * 4.4; g += c * 2.35; b += c * 0.42; } out[0] = r; out[1] = g; out[2] = b; return out;
  }
  // how milky it is: tin, and everything that is not quite glass
  function milk(v, f, at = 0) { const s = v[at] + v[at + 1] + v[at + 2] + v[at + 3] + v[at + 4] || 1; return Math.min(3.4, 22 * v[at + 8] / s) + (1 - f.gloss) * 0.85 * f.done + (1 - f.done) * 3 + 0.04; }
  // colours for the brush: much colour stirred into a little glaze, so that it holds on
  const BRUSH = { cobalt: { cobalt: 9 }, iron: { iron: 42 }, copper: { copper: 13 }, tin: { tin: 60 } }; for (const k in BRUSH) Object.assign(BRUSH[k], { name: POWDER[k].name, feldspar: 48, quartz: 20, chalk: 17, clay: 15 });
  // the other way round: a glass with these molecules, as weights
  const from = q => { const v = new Float32Array(K); v[0] = q.S * MOL.SiO2; v[1] = q.A * MOL.Al2O3; v[2] = q.K * MOL.K2O; v[3] = q.C * MOL.CaO; v[4] = q.M * MOL.MgO; return v; };
  const BODY = { pale: { name: 'Pale clay', wet: [0.335, 0.305, 0.275], dry: [0.72, 0.68, 0.62], bisque: [0.80, 0.66, 0.56], clear: [0.83, 0.76, 0.65], smoky: [0.70, 0.665, 0.615], speck: 0.25 }, dark: { name: 'Dark clay', wet: [0.215, 0.135, 0.10], dry: [0.55, 0.40, 0.32], bisque: [0.64, 0.33, 0.21], clear: [0.45, 0.24, 0.155], smoky: [0.255, 0.20, 0.175], speck: 0.8 } };
  const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), bodyOf = (b, smoke) => mix(BODY[b].clear, BODY[b].smoky, ease(0.2, 0.75, smoke));
  // the colour you see on a body under this much glaze, without shine: red, green, blue from 0 to 1 (light, not screen values)
  function seen(v, h, heat, smoke, body) { const f = fate(v, heat), k = drink(v, h, smoke, f.q), o = 1 - Math.exp(-milk(v, f) * h * 2.2), way = h * 2.35, b = bodyOf(body, smoke); return [0, 1, 2].map(i => b[i] * 0.97 * Math.exp(-k[i] * way) * (1 - o) + [0.93, 0.93, 0.90][i] * Math.exp(-k[i] * way * 0.32) * o); }
  const css = c => 'rgb(' + c.map(a => Math.round(255 * Math.pow(clamp(a, 0, 1), 1 / 2.2))).join(',') + ')';
  // lightness, colourfulness and hue (OKLab), and a plain name
  function lch([r, g, b]) { const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.6300 * b), L = 0.2105 * l + 0.7936 * m - 0.0041 * s, A = 1.978 * l - 2.4286 * m + 0.4506 * s, B = 0.0259 * l + 0.7828 * m - 0.8087 * s; return { L, C: Math.hypot(A, B), h: (Math.atan2(B, A) * 180 / Math.PI + 360) % 360 }; }
  function nameOf(c) { const { L, C, h } = lch(c); if (L < 0.33) return C > 0.055 && (h < 90 || h > 350) && L > 0.17 ? 'dark brown' : 'black'; if (C < 0.028) return L > 0.86 ? 'white' : L > 0.55 ? 'grey' : 'dark grey'; if (C < 0.055 && L > 0.86 && h > 50 && h < 120) return 'cream'; if (h < 48 || h > 335) return L < 0.42 && h > 24 && h < 60 ? 'dark brown' : 'red'; if (h < 78) return L < 0.55 ? 'brown' : 'orange brown'; if (h < 112) return L < 0.5 ? 'dark brown' : L < 0.78 ? 'honey' : 'straw yellow'; if (h < 138) return L < 0.6 ? 'olive' : 'yellow green'; if (h < 165) return 'green'; if (h < 215) return 'sea green'; if (h < 300) return L < 0.5 ? 'deep blue' : 'blue'; return 'violet'; }
  const api = { OX, K, POWDER, BASE, COLOUR, READY, BRUSH, BODY, from, melt, powder, seger, swell, ripe, fate, drink, milk, seen, css, lch, nameOf, bodyOf, ease, mix }; if (typeof module !== 'undefined') module.exports = api; else globalThis.Glaze = api;
})();
