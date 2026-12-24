/* Words on the screen: the prompt, speech and captions, panels, and the thumb controls. */
(function (root) {
'use strict';
const $ = s => document.querySelector(s), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const touch = () => document.body.classList.contains('touch');
/* the prompt: what the thing in front of you offers. text null hides it */
let shown = null; function prompt(text, key = 'E') { const s = text ? text + key : null; if (s === shown) return; shown = s; const p = $('#prompt'); p.hidden = !text; if (text) { $('#promptText').textContent = text; $('#promptKey').textContent = key; } }
/* a line of speech or a caption; lines wait for one another. Returns a promise that ends with the line */
const queue = []; let busy = null; const need = t => 1.5 + t.length * .052;
function say(text, who = '', secs) { return new Promise(done => { queue.push({ text, who, secs: secs || need(text), done }); if (!busy) next(); }); }
function next() { const q = queue.shift(); busy = q || null; const b = $('#say'); if (!q) { b.hidden = true; return; } b.hidden = false; b.classList.toggle('told', !q.who); $('#who').textContent = q.who; $('#who').hidden = !q.who; $('#line').textContent = q.text; busy.left = q.secs; }
function hush() { while (queue.length) queue.shift().done(); if (busy) { const b = busy; busy = null; b.done(); } $('#say').hidden = true; }
let skips = 0; function skip(byHand) { if (!busy) return false; if (byHand) skips++; const b = busy; busy = null; b.done(); next(); return true; }
/* time for reading only passes while no panel is open */
function tick(dt) { if (busy && $('#panel').hidden) { busy.left -= dt; if (busy.left <= 0) skip(); } }
/* a small help line that stays until it is changed: how to do the practice you are in */
let helpNow = '', nudgeNow = '', put = ''; const helped = () => { const t = helpNow || nudgeNow; if (t === put) return; put = t; const h = $('#help'); h.hidden = !t; h.textContent = t; }; function help(text) { helpNow = text || ''; helped(); }
/* the same strip, for a newcomer: shown only while no practice is using it */
function nudge(text) { nudgeNow = text || ''; helped(); }
/* choices under a line of speech: resolves with the index */
let drop = null; /* leaves the question that is open */
function ask(list) { if (drop) drop(); const m = root.Game && root.Game.mode; if (m && !m.walk) return Promise.resolve(list.length - 1); return new Promise(done => { drop = () => end(list.length - 1); const b = $('#asks'); b.textContent = ''; b.hidden = false; root.Game && root.Game.free(true); const end = i => { drop = null; root.Sound && root.Sound.play('tap', { v: .5 }); b.hidden = true; b.textContent = ''; removeEventListener('keydown', k, true); root.Game && root.Game.free(!$('#panel').hidden); done(i); }; list.forEach((t, i) => { const x = el('button', 'choice'); x.type = 'button'; x.append(el('kbd', '', String(i + 1)), el('span', '', t)); x.addEventListener('click', () => end(i)); b.append(x); }); const k = e => { if (!$('#panel').hidden) return; const i = Number(e.key) - 1; if (i >= 0 && i < list.length) { e.preventDefault(); e.stopPropagation(); end(i); return; } const all = [...b.children], at = all.indexOf(document.activeElement), go = /^(ArrowDown|ArrowRight)$/.test(e.code) ? 1 : /^(ArrowUp|ArrowLeft)$/.test(e.code) ? -1 : 0; if (go) { e.preventDefault(); all[at < 0 ? (go > 0 ? 0 : all.length - 1) : (at + go + all.length) % all.length].focus({ preventScroll: true }); } else if (at < 0 && /^(Space|Enter)$/.test(e.code)) e.preventDefault(); }; addEventListener('keydown', k, true); b.focus({ preventScroll: true }); }); } /* no answer is chosen at first: whoever is pressing Space to hear the next line must not answer by accident */
/* a sheet of paper over the game. fill(box, close) puts the contents in; closing resolves */
let shut = null; function panel(title, fill, cls = '') { return new Promise(done => { root.Sound && root.Sound.play('page', { v: .6 }); const p = $('#panel'), b = $('#sheet'); b.className = 'sheet ' + cls; b.textContent = ''; const h = el('h2', '', title); h.tabIndex = -1; b.append(h); const was = document.activeElement, close = v => { if (p.hidden) return; p.hidden = true; shut = null; b.textContent = ''; root.Game && root.Game.free(!$('#asks').hidden); $('#view').focus({ preventScroll: true }); done(v); }; shut = close; p.hidden = false; root.Game && root.Game.free(true); fill(b, close); b.scrollTop = 0; h.focus({ preventScroll: true }); }); }
const open = () => !$('#panel').hidden, close = () => shut && shut();
const button = (text, on, cls = 'btn') => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', on); return b; };
/* darkness for a moment: do something unseen in the middle */
function dark(mid, secs = .7) { return new Promise(done => { const d = $('#dark'); d.style.transitionDuration = secs / 2 + 's'; d.classList.add('on'); setTimeout(() => { try { mid && mid(); } finally { setTimeout(() => { d.classList.remove('on'); setTimeout(done, secs * 500); }, 80); } }, secs * 500 + 30); }); }
root.Ui = { $, el, prompt, say, hush, skip, tick, help, nudge, helping: () => !!helpNow, get skips() { return skips; }, ask, letGo: () => drop && drop(), panel, open, close, button, dark, touch, talking: () => !!busy };
})(typeof globalThis !== 'undefined' ? globalThis : this);
