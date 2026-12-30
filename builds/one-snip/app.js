/* The page: words, buttons, the list of shapes, and what is remembered. */
(function () {
'use strict';
const $ = id => document.getElementById(id), KEY = 'onesnip.v1', P = Paper, ALL = Shapes.ALL, BLANK = { id: 'blank', name: 'Blank sheet', ink: [], cut: [], best: 0, say: 'Nothing is printed on this one. Fold it any way you like, snip once, and see what you get.' };
let S = { page: 'snip', at: 'line', done: {}, flakes: [], flake: [], sound: false };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* works without it */ } };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen'], word = n => WORDS[n] || String(n), cap = s => s[0].toUpperCase() + s.slice(1);
const say = t => { $('say').textContent = t; };
const shape = () => S.at === 'blank' ? BLANK : ALL.find(s => s.id === S.at) || ALL[0];

/* ---- sound: paper and scissors, made from noise ---- */
let ctx = null, noise = null;
function rustle(ms, from, to, loud) {
  if (!S.sound) return; try {
    ctx = ctx || new (self.AudioContext || self.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume();
    if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); let v = 0; for (let i = 0; i < d.length; i++) { v = Math.random() < .08 ? Math.random() * 2 - 1 : v * .7; d[i] = v * .6 + (Math.random() * 2 - 1) * .25; } }
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime; n.buffer = noise; n.loop = true; f.type = 'bandpass'; f.Q.value = .8; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + ms / 1000); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + ms / 5000); g.gain.exponentialRampToValueAtTime(.0008, t + ms / 1000); n.connect(f).connect(g).connect(ctx.destination); n.start(t, Math.random() * .8); n.stop(t + ms / 1000 + .05);
  } catch (e) { /* silence is fine */ }
}

/* ---- the table ---- */
const table = Table($('table'), {
  fold(undone) { rustle(undone ? 260 : 320, 900, 3200, .25); state(); }, click() { rustle(40, 4000, 5000, .08); }, opening() { rustle(260, 1200, 3800, .16); },
  snipping() { rustle(200, 5200, 2600, .3); setTimeout(() => rustle(220, 5600, 2400, .3), 260); buttons(); },
  missed() { say('The scissors missed the paper. Start beside it and drag right across.'); }, tapped(snip) { if (snip) say('Drag right across the paper to snip it.'); else say('Drag the paper to fold it. To snip it, start beside the paper and drag across.'); },
  focused(i, n) { say(`Fold ${i} of ${n}. Press Enter to make it.`); }, undone() { state(); },
  cut(res, good) {
    const s = shape(), n = table.folds.length, many = res.pieces.length;
    if (s === BLANK) say(many === 1 ? 'The paper is still in one piece. Undo, and try another line.' : `${cap(word(many))} pieces from one snip, with ${plural(n, 'fold')}.`);
    else if (good) {
      const old = S.done[s.id], floor = Math.ceil(Math.log2(P.lines(P.sheet(Shapes.SHEET), s.cut).length)); S.done[s.id] = old === undefined ? n : Math.min(old, n); save(); rustle(500, 700, 5200, .22);
      say(n < s.best ? `You did it in ${plural(n, 'fold')}. We only knew a way with ${word(s.best)}!` : n > s.best ? `That is it, with ${plural(n, 'fold')}. It can be done with ${word(s.best)}.` : !n ? 'That is it. Now for shapes that need folding first.' : floor === n ? `That is it, with ${plural(n, 'fold')}. No one can do it with fewer.` : `That is it, with ${plural(n, 'fold')}. We know no way with fewer.`);
      if (ALL.every(k => S.done[k.id] !== undefined) && old === undefined) say('That was the last shape. In the 1990s mathematicians proved that any drawing made of straight lines can be cut out with one snip, if you fold cleverly enough.');
      list();
    } else say('Those are not the printed lines. Undo tapes the paper together again.');
    buttons();
  }
});
function state() {
  const s = shape(), n = table.folds.length, k = P.lines(table.stack, s.cut).length, go = table.ready();
  if (s === BLANK) { if (n) say('Fold again, or snip whenever you like.'); else say(s.say); }
  else if (go && n) say('Every line now lies on one line. Snip along it: drag across from beside the paper.');
  else if (!n) say(s.say || 'Cut out the printed shape with one straight snip. Fold the paper first.');
  else if (k === 1) say('All on one line, but a snip there would cut more than the printed lines.');
  else say(`The printed lines now lie along ${word(k)} different lines. Bring them all onto one.`);
  buttons();
}
function buttons() {
  const s = shape(), n = table.folds.length, won = table.cut && s !== BLANK && P.sameLines(table.cut.cuts, s.cut);
  $('count').textContent = s === BLANK ? (n ? `${plural(n, 'fold')}.` : 'No folds yet.') : `${n ? plural(n, 'fold') : 'No folds yet'}${s.best ? `. It can be done with ${word(s.best)}.` : '.'}`;
  $('undo').disabled = !n && !table.cut; $('fresh').disabled = !n && !table.cut; $('hint').hidden = s === BLANK || !!table.cut; $('hint').textContent = table.hinted ? 'Fold it for me' : 'Hint'; $('next').hidden = !won;
}
const nextShape = () => { const i = ALL.indexOf(shape()); return ALL.slice(i + 1).concat(ALL.slice(0, i + 1)).find(k => S.done[k.id] === undefined) || ALL[(i + 1) % ALL.length]; };
function open(id, quiet) { S.at = id; save(); const s = shape(); $('name').textContent = s.name; table.load(s); state(); list(); if (!quiet) { const c = $('table'); c.focus({ preventScroll: true }); if (innerWidth < 860) scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } }
let busyHint = false;
function hint() {
  if (table.busy || table.cut || busyHint) return; const s = shape();
  if (table.hinted) { const l = table.hinted; table.hint(null); table.fold(P.gentle(table.stack, l)); return; }
  const go = table.ready(); if (go) { say('Nothing left to fold. Start beside the paper, by the scissors, and drag along the line.'); return; }
  const left = Math.max(1, Math.max(s.best, table.folds.length + 1) - table.folds.length), r = P.solve(table.stack, s.cut, Math.min(5, left + 1), { limit: 9000 }) || P.solve(table.stack, s.cut, 3, { keen: false, limit: 5000 });
  if (r && r.folds.length) { table.hint(r.folds[0]); say(`Fold along the dotted line. After that ${r.folds.length - 1 ? `${word(r.folds.length - 1)} more will do` : 'you can snip'}.`); buttons(); }
  else say(table.folds.length ? 'We see no way on from here. Undo a fold and try another.' : 'Look for a line where one half of the shape is the mirror picture of the other.');
}
$('undo').onclick = () => { table.undo(); state(); }; $('fresh').onclick = () => open(S.at); $('hint').onclick = hint; $('next').onclick = () => open(nextShape().id);
$('sound').onclick = () => { S.sound = !S.sound; $('sound').setAttribute('aria-pressed', S.sound); save(); rustle(320, 900, 3200, .25); };

/* ---- the list ---- */
function list() {
  const box = $('shapes'), top = box.scrollTop, pts = p => p.map(q => q.map(v => +v.toFixed(2)).join()).join(' '), C = Table.COLOURS;
  const pic = s => { const d = S.done[s.id] !== undefined, hole = s.ink.map(p => 'M' + p.map(q => q.map(v => +v.toFixed(2)).join(' ')).join('L') + 'Z').join('');
    if (s === BLANK) return '<svg viewBox="0 0 8 8" aria-hidden="true"></svg>';
    if (d && !s.nest) return `<svg viewBox="0 0 8 8" aria-hidden="true"><path fill="${C.FRONT}" fill-rule="evenodd" d="M0 0H8V8H0Z${hole}"/></svg>`;
    if (d) return `<svg viewBox="0 0 8 8" aria-hidden="true"><path fill="${C.FRONT}" fill-rule="evenodd" d="M0 0H8V8H0Z${hole}"/></svg>`;
    return `<svg viewBox="0 0 8 8" aria-hidden="true">${s.ink.map((p, i) => `<polygon points="${pts(p)}" fill="${s.nest && i ? C.FRONT : C.PRINT[i % C.PRINT.length]}"/>`).join('')}</svg>`; };
  if (box.querySelector('button')) {
    const shapes = new Map([...ALL, BLANK].map(s => [s.id, s]));
    for (const button of box.querySelectorAll('button')) {
      const id = button.dataset.id, done = S.done[id] !== undefined;
      if (id === S.at) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
      if (button.classList.contains('done') === done) continue;
      button.classList.toggle('done', done);
      button.setAttribute('aria-label', button.title + (done ? ', cut out' : ''));
      button.innerHTML = pic(shapes.get(id));
    }
    return;
  }
  box.innerHTML = Shapes.SETS.concat({ name: 'And', shapes: [BLANK] }).map(set => `<h3>${set.shapes[0] === BLANK ? 'Blank sheet' : set.name}</h3><div class="row">${set.shapes.map(s => `<button type="button" data-id="${s.id}" title="${s.name}" aria-label="${s.name}${S.done[s.id] !== undefined ? ', cut out' : ''}"${s.id === S.at ? ' aria-current="true"' : ''}${S.done[s.id] !== undefined ? ' class="done"' : ''}>${pic(s)}</button>`).join('')}</div>`).join('');
  box.scrollTop = top;
}
$('shapes').onclick = e => { const b = e.target.closest('button'); if (b) open(b.dataset.id); };

/* ---- snowflakes ---- */
const START = 'The paper is folded into a cone, twelve layers thick. Draw a shape on it with your finger or mouse, and that shape is cut out of every layer.';
const fsay = t => { $('fsay').textContent = t; }, fbuttons = () => { $('fundo').disabled = $('fnew').disabled = $('fkeep').disabled = !flakes.cuts.length; $('fclear').hidden = !S.flakes.length; S.flake = flakes.cuts; save(); };
const flakes = Flakes($('cone'), $('night'), {
  cut(share) { rustle(200, 5200, 2600, .28); fsay(share < .32 ? 'Getting thin. Paper this fine wants careful fingers.' : flakes.cuts.length < 2 ? 'One cut, twelve layers. Cuts on the two long edges open into diamonds and stars.' : flakes.cuts.length < 4 ? 'The tip of the cone is the middle of the snowflake, and the wide end is its rim.' : 'Let it snow when you like it.'); fbuttons(); },
  refused() { fsay('That cut would make the snowflake fall apart. Leave some paper between the two long edges.'); }, nothing() { fsay('There is no paper there. Draw across the white.'); }
});
const tidyCuts = k => k.map(p => p.map(q => q.map(v => +v.toFixed(3))));
$('fkeep').onclick = () => { const k = tidyCuts(flakes.cuts); S.flakes.push(k); S.flakes = S.flakes.slice(-20); flakes.release(k); flakes.clear(); fbuttons(); fsay('There it goes. Here is a fresh sheet.'); };
$('fmake').onclick = () => { flakes.set(flakes.invent()); rustle(420, 5200, 2600, .28); fbuttons(); fsay('No two are the same. Add cuts of your own, or let it snow.'); };
$('fundo').onclick = () => { flakes.undo(); fbuttons(); fsay(flakes.cuts.length ? 'Back in.' : START); }; $('fnew').onclick = () => { flakes.clear(); fbuttons(); fsay(START); }; $('fclear').onclick = () => { S.flakes = []; flakes.setSky([]); fbuttons(); fsay('A clear night.'); };

/* ---- moving about ---- */
let skied = false;
function page(p) {
  S.page = p; save(); $('snip').hidden = p !== 'snip'; $('flake').hidden = p !== 'flake'; for (const [id, k] of [['tab-snip', 'snip'], ['tab-flake', 'flake']]) if (k === p) $(id).setAttribute('aria-current', 'page'); else $(id).removeAttribute('aria-current');
  flakes.show(p === 'flake'); if (p === 'flake') { if (!skied) { skied = true; if (S.flake.length) flakes.set(S.flake); flakes.setSky(S.flakes); fsay(START); } fbuttons(); } else place();
}
$('tab-snip').onclick = () => page('snip'); $('tab-flake').onclick = () => page('flake');
/* on a phone the buttons sit under the paper */
function place() { const st = document.querySelector('.stage'); $('snip').style.setProperty('--below', innerWidth < 860 ? st.offsetTop + st.offsetHeight + 6 + 'px' : '0px'); }
new ResizeObserver(place).observe($('snip')); addEventListener('resize', place);

function start(d) {
  if (!d) try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { d = null; }
  if (d && typeof d === 'object' && d.done) S = Object.assign(S, d); if (!Array.isArray(S.flakes)) S.flakes = []; if (!Array.isArray(S.flake)) S.flake = [];
  $('sound').setAttribute('aria-pressed', !!S.sound); open(shape().id, true); page(S.page === 'flake' ? 'flake' : 'snip');
}
self.claude?.hot?.snapshot?.(() => S);
if (self.claude?.hot?.ready) self.claude.hot.ready(start); else start(self.claude?.hot?.data);
self.OneSnip = { table, flakes, S: () => S, open };
})();
