/* What a player may set: the size of the writing, how long speech stays, how looking and running work, how loud it is.
   Kept apart from the game itself, so that "Start again" forgets the valley and not these. */
(function (root) {
'use strict';
const { Game: G, Ui: U } = root, look = G.look, KEY = 'the-grain-settings', FIRST = { speed: 1, invert: false, wide: 0, sway: null, run: 'hold', big: 1, talk: 1, sound: true, loud: 1, music: true, soft: 1, shake: true };
const ok = { speed: v => v >= .3 && v <= 3, invert: v => typeof v === 'boolean', wide: v => v === 0 || v === 1, sway: v => v === null || typeof v === 'boolean', run: v => /^(hold|once|always)$/.test(v), big: v => v >= 1 && v <= 1.6, talk: v => v >= 1 && v <= 4, sound: v => typeof v === 'boolean', loud: v => v > 0 && v <= 1, music: v => typeof v === 'boolean', soft: v => v > 0 && v <= 1, shake: v => typeof v === 'boolean' };
for (const k in FIRST) if (look[k] === undefined) look[k] = FIRST[k];
const take = o => { if (o) for (const k in ok) if (o[k] !== undefined && ok[k](o[k])) look[k] = o[k]; };
let mine = false; try { const o = /[?&]lab/.test(location.search) ? null : JSON.parse(localStorage.getItem(KEY) || 'null'); if (o) { mine = true; take(o); } } catch (e) { /* nothing kept */ }
/* an older game kept a few of these inside itself: they are taken from there once */
G.settings = o => { if (!mine) take(o); apply(); };
function keep() { mine = true; if (G.flags.lab && !G.flags.visit) return; try { const o = {}; for (const k in FIRST) o[k] = look[k]; localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* no storage: they hold until the page is closed */ } }
function apply() { const d = document.documentElement; d.style.setProperty('--big', look.big); d.classList.toggle('large', look.big > 1); document.body.classList.toggle('calm', G.calm.matches); if (G.renderer) G.resize(); if (root.Sound && root.Sound.level) root.Sound.level(look.sound ? look.loud : 0, look.soft); }

/* name, what may be chosen: [text, what it sets]; `now` says which is chosen */
const is = (k, v) => () => look[k] === v, LIST = () => [
  ['Size of the writing', [['Normal', { big: 1 }], ['Large', { big: 1.2 }], ['Largest', { big: 1.4 }]]],
  ['Speech stays', [['Normal', { talk: 1 }], ['Longer', { talk: 1.7 }], ['Much longer', { talk: 3 }]]],
  ['Sounds', [['Off', { sound: false }], ['Quiet', { sound: true, loud: .35 }], ['Full', { sound: true, loud: 1 }]]],
  ['Music', [['Off', { music: false }], ['Quiet', { music: true, soft: .4 }], ['Full', { music: true, soft: 1 }]]],
  ['Turning', [['Slow', { speed: .6 }], ['Normal', { speed: 1 }], ['Fast', { speed: 1.5 }]]],
  ['Looking up and down', [['Normal', { invert: false }], ['Turned round', { invert: true }]]],
  ['How much you see', [['Normal', { wide: 0 }], ['Wider', { wide: 1 }]]],
  ['The picture sways as you walk', [['Yes', { sway: true }], ['No', { sway: false }]], () => (G.calm.matches ? 1 : 0)],
  !U.touch() && !(root.Pad && root.Pad.on) && ['Running', [['Hold Shift', { run: 'hold' }], ['Press Shift once', { run: 'once' }], ['Always', { run: 'always' }]]],
  root.Pad && root.Pad.shakes && ['The controller shakes', [['Yes', { shake: true }], ['No', { shake: false }]]],
].filter(Boolean);
function page(from) {
  return U.panel('Settings', (b, close) => {
    LIST().forEach(([name, list, now], i) => {
      const row = U.el('div', 'set'), id = 'set' + i, h = U.el('p', 'name', name), g = U.el('div', 'opts'); h.id = id; g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-labelledby', id);
      const at = now ? now() : list.findIndex(([, o]) => Object.keys(o).every(k => is(k, o[k])()));
      list.forEach(([text, o], n) => { const l = U.el('label', 'opt'), r = U.el('input'); r.type = 'radio'; r.name = id; r.checked = n === at; r.addEventListener('change', () => { if (!r.checked) return; Object.assign(look, o); apply(); keep(); if (o.sound && root.Sound) root.Sound.play('tap', { v: .7 }); }); l.append(r, U.el('span', '', text)); g.append(l); }); row.append(h, g); b.append(row);
    });
    const s = U.el('div', 'stack last'); s.append(U.button(from ? 'Back to the menu' : 'Back', () => { close(); if (from) setTimeout(from, 0); })); b.append(s);
  }, 'sets');
}
/* they can be set before the game begins, too */
const first = U.$('#setB'); first.addEventListener('click', () => page().then(() => first.focus({ preventScroll: true }))); addEventListener('keydown', e => { if (!G.started && e.code === 'Escape' && U.open()) U.close(); });
G.begun(() => { if (!mine) keep(); apply(); }); apply();
root.Settings = { page, apply, keep, FIRST, get kept() { return mine; } };
})(typeof globalThis !== 'undefined' ? globalThis : this);
