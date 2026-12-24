/* The six weathers, journeys through a cloud, and what a flake says about its journey. */
(function (root) {
'use strict';
const S = root.Snow || require('./flake.js'), R = 180, GOAL = R - 6, same = { alpha: .08, theta: .025, kappa: .003, gamma: .00005 };
const KEYS = ['plate', 'ribs', 'star', 'paddle', 'twig', 'fern'];
/* rho: how damp the air is; beta: how much ice an edge has to gather before it takes hold; mu: how much melts back */
const AIR = { plate: { rho: .62, beta: 2, mu: .07 }, ribs: { rho: .42, beta: 1.5, mu: .015 }, star: { rho: .6, beta: 1.3, mu: .015 }, paddle: { rho: .7, beta: 1.7, mu: .1 }, twig: { rho: .5, beta: 1.3, mu: .06 }, fern: { rho: .8, beta: 1.3, mu: .1 } }; for (const k of KEYS) Object.assign(AIR[k], same);
/* the steering map: a six-sided field of 61 spots, one weather at each corner, mixtures in between */
const N = 4, SPOTS = []; for (let r = -N; r <= N; r++) for (let q = -N; q <= N; q++) if (Math.abs(q + r) <= N) SPOTS.push([q, r]);
const CORNER = { plate: [0, -N], twig: [N, -N], fern: [N, 0], paddle: [0, N], star: [-N, N], ribs: [-N, 0] }, spotAt = (q, r) => SPOTS.findIndex(s => s[0] === q && s[1] === r), far = (a, b) => { const q = a[0] - b[0], r = a[1] - b[1]; return Math.sqrt(q * q + r * r + q * r); };
const MIX = SPOTS.map(p => { const w = KEYS.map(k => { const d = far(p, CORNER[k]); return d < .01 ? 1e9 : 1 / (d * d * d); }), all = w.reduce((a, b) => a + b); return w.map(v => v / all); });
const AIRS = MIX.map(w => { const o = { ...same, rho: 0, beta: 0, mu: 0 }; KEYS.forEach((k, i) => { for (const f of ['rho', 'beta', 'mu']) o[f] += AIR[k][f] * w[i]; }); for (const f of ['rho', 'beta', 'mu']) o[f] = Math.round(o[f] * 1e5) / 1e5; return o; });
const mostly = spot => { const w = MIX[spot]; return KEYS[w.indexOf(Math.max(...w))]; };
/* a journey is a list of airs, one for each equal ring of the flake, the middle first */
const ring = (size, layers, goal = GOAL) => Math.min(layers - 1, Math.floor(size / (goal / layers)));
class Fall {
  constructor(airs, r = R) { this.airs = airs; this.goal = r - 6; this.flake = new S.Flake(r, airs[0]); }
  get layer() { return ring(this.flake.size, this.airs.length, this.goal); }
  get done() { return this.flake.size >= this.goal || this.flake.t > 90000; }
  /* grow for so many milliseconds, or up to a size */
  run(ms, upTo = 1e9) { const f = this.flake, t = Date.now(); while (!this.done && f.size < upTo) { for (let i = 0; i < 24 && !this.done && f.size < upTo; i++) { f.air(this.airs[this.layer]); f.step(); } if (Date.now() - t >= ms) break; } return this.done; }
}
const journey = names => names.map(k => AIR[k]);
/* a word: every letter is a spot on the map; the same word always gives the same flake */
const LETTERS = 'abcdefghijklmnopqrstuvwxyz0123456789'; const plainly = s => s.toLowerCase().normalize('NFD').replace(/ø/g, 'o').replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/ł/g, 'l').replace(/[^a-z0-9]/g, '').slice(0, 24), letterSpot = ch => (LETTERS.indexOf(ch) * 23 + 7) % 61;
/* a flake written down: one sign for every four rings */
const SIGN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz23456789-_=', code = spots => spots.map(s => SIGN[s]).join(''), decode = t => { const l = [...t.trim()].map(ch => SIGN.indexOf(ch)); return l.length > 1 && l.length <= 60 && l.every(v => v >= 0 && v < 61) ? l : null; };
const api = { R, GOAL, KEYS, AIR, SPOTS, CORNER, AIRS, MIX, spotAt, mostly, ring, Fall, journey, plainly, letterSpot, code, decode }; root.Weather = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
