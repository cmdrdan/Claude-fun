/* The page: strips you can cut, tiles that move, lessons, puzzles and the bench for writing your own. */
(function () {
'use strict';
const C = Cryptic, B = Bench, KEY = 'cryptic.v1', main = document.getElementById('main'), live = document.getElementById('live');
const fresh = () => ({ at: 'start', level: {}, solved: {}, helped: {}, slots: {}, grids: {}, spot: {}, won: {}, mine: [], draft: { word: '', text: '' } });
let S = fresh(), onKey = null, leave = [];
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* works without it */ } };
self.claude?.hot?.snapshot?.(() => S);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const say = t => { live.textContent = ''; setTimeout(() => { live.textContent = t; }, 30); };

function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) { if (v === false || v == null) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat(3)) if (c != null && c !== false) e.append(c);
  return e;
}
const icon = d => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('width', 24); s.setAttribute('height', 24); s.innerHTML = d; return s; };
const later = (f, ms) => { const t = setTimeout(f, ms); leave.push(() => clearTimeout(t)); return t; };

/* ---------------- one clue on its strip, with the bench under it ---------------- */
/* o: mode 'show' (we work it together) or 'turn' (you solve it); entry {fill, isSolved}; id; ownCut */
function clueBox(clue, o) {
  const joke = clue.s[0] === 'cd', stages = joke ? [] : [{ t: 'cut' }]; if (C.signal(clue.c)) stages.push({ t: 'signal' }); clue.s.forEach((str, i) => { if (C.tellEarly(clue, str)) stages.push({ t: 'step', i, str, early: true }); stages.push({ t: 'step', i, str }); });
  const frames = B.frames(clue), ws = B.words(clue), jn = B.joins(clue), total = stages.length;
  let level = Math.min(S.level[clue.a] || 0, total), tries = 0, timers = [], playing = false;
  const strip = h('div', { class: 'strip' }), said = h('p', { class: 'said' }), bench = h('div', { class: 'bench', 'aria-hidden': 'true' }), told = h('ol', { class: 'told', tabindex: -1 }), acts = h('div', { class: 'acts' });
  const el = h('div', { class: 'clue' }, strip, said, o.slots || null, acts, bench, told);
  const tiles = new Map(); let frameNow = null, evenNow = false;

  function runs(from, to, cutting) {
    const out = []; const used = new Set(), sig = level > stages.findIndex(s => s.t === 'signal') && C.signal(clue.c);
    stages.slice(0, level).forEach(s => { if (s.t === 'step') { const n = C.step(s.str).r[0]; if (/^\d$/.test(n)) used.add(n); if (/^dd/.test(s.str)) used.clear(); } });
    for (let i = from; i <= to; i++) {
      /* keep neighbouring words of one kind inside one band of colour */
      const kindOf = k => k === 's' && sig ? 'run-s' : used.has(k) ? 'run-p' : '';
      ws[i].runs.forEach((r, j) => { const cls = kindOf(r.k); const last = out[out.length - 1]; if (last && last.dataset && last.dataset.k === r.k && r.k && !cutting) last.append(r.t); else out.push(h('span', { class: cls, 'data-k': r.k || null }, r.t)); });
      if (i < to) {
        if (cutting) { const n = ws[i].runs.length, w = out.splice(out.length - n, n); out.push(h('span', { class: 'tie' }, w, h('button', { class: 'gap', type: 'button', 'data-gap': i, 'aria-label': `Cut between “${ws[i].runs.map(r => r.t).join('')}” and “${ws[i + 1].runs.map(r => r.t).join('')}”`, onclick: () => cut(i) })), h('wbr')); }
        else { const last = out[out.length - 1], a = ws[i].runs[ws[i].runs.length - 1].k, b = ws[i + 1].runs[0].k; if (a && a === b) last.append(' '); else out.push(' '); }
      }
    }
    return out;
  }
  function drawStrip(anim) {
    const len = h('span', { class: 'len' }, `\u00a0(${clue.a.length})`), n = ws.length - 1;
    strip.className = 'strip' + (anim ? ' fresh' : '');
    if (level === 0 && !joke) strip.replaceChildren(h('div', { class: 'piece' }, h('div', null, runs(0, n, true), len)));
    else if (jn.at < 0) strip.replaceChildren(h('div', { class: 'piece isdef' }, h('div', null, runs(0, n), len)));
    else { const two = clue.s[0] === 'dd'; strip.replaceChildren(h('div', { class: 'piece l' + (two || jn.first ? ' isdef' : '') }, h('div', null, runs(0, jn.at))), h('div', { class: 'piece r' + (two || !jn.first ? ' isdef' : '') }, h('div', null, runs(jn.at + 1, n), len))); }
  }
  function cut(i) {
    if (jn.ok.includes(i)) { if (o.mode === 'show' || !jn.ok.length) S.level[clue.a] = 1; setLevel(1, true); return; }
    if (!jn.ok.length) { setLevel(1, true); return; }
    tries++; said.hidden = false; said.textContent = tries < 2 ? 'Not there. Look for the place where one hint stops and the other begins.' : 'Not there either. The right place is glowing.'; say(said.textContent);
    const p = strip.firstChild; p.classList.remove('no'); void p.offsetWidth; p.classList.add('no');
    if (tries >= 2) { const g = strip.querySelector(`[data-gap="${jn.at}"]`); if (g) g.classList.add('glow'); }
  }
  const lineFor = s => s.t === 'cut' ? C.tellCut(clue, !o.wordy) : s.t === 'signal' ? C.tellSignal(clue) : s.early ? C.tellEarly(clue, s.str) : C.tell(clue, s.str);

  /* the bench */
  function place(frame, first, even) {
    const W = bench.clientWidth || 300, groups = frame.groups.map(g => { const w = [[]]; g.tiles.forEach(t => { if (t.gap) w.push([]); w[w.length - 1].push(t); }); return w; });
    const units = groups.flatMap((g, i) => g.map((w, j) => ({ w, lead: j ? .45 : i ? .9 : 0 })));
    let size = Math.min(54, W / 6.2), lines;
    for (; size > 15; size -= 1) { lines = [[]]; let x = 0; for (const u of units) { const need = u.w.length * (size + 3); let lead = x ? u.lead * size : 0; if (x && x + lead + need > W) { lines.push([]); x = 0; lead = 0; } if (need > W) { x = Infinity; break; } lines[lines.length - 1].push({ u, x: x + lead }); x += lead + need; } if (x < Infinity && lines.length <= (size > 34 ? 1 : 3)) break; }
    const H = lines.length * (size * 1.08 + 10) + 22, base = bench.getBoundingClientRect(), keep = new Set(), pos = new Map();
    lines.forEach((ln, r) => ln.forEach(({ u, x }) => u.w.forEach((t, k) => pos.set(t.id, [x + k * (size + 3), 18 + r * (size * 1.08 + 10)]))));
    bench.style.height = H + 'px';
    const won = frame === frames[frames.length - 1];
    for (const g of frame.groups) for (const t of g.tiles) {
      keep.add(t.id); let e = tiles.get(t.id); const [x, y] = pos.get(t.id), to = `translate(${x}px,${y}px)`;
      if (!e) {
        e = h('div', { class: 'tile' }, t.ch); tiles.set(t.id, e); bench.append(e);
        if (!first && !calm()) {
          const src = strip.querySelector(`[data-k="${t.from}"]`), r = src && src.getBoundingClientRect();
          e.style.opacity = 0; e.style.width = e.style.height = size + 'px';
          e.style.transform = r ? `translate(${Math.min(r.left - base.left + 8 + (x % 60), W - size)}px,${r.bottom - base.top - 20}px) scale(.5)` : `translate(${x}px,${y - 22}px) scale(.6)`; void e.offsetWidth; e.style.opacity = 1;
        }
      }
      e.style.width = size + 'px'; e.style.height = size * 1.08 + 'px'; e.style.fontSize = size * .66 + 'px'; e.style.transform = to;
      e.className = 'tile' + (won ? ' won' : '') + (!even && frame.early && frame.groups[frame.groups.length - 1] === g && g.tiles.some(q => q.hot) && !t.hot ? ' cold' : '');
    }
    for (const [id, e] of tiles) if (!keep.has(id)) { tiles.delete(id); if (calm() || first) e.remove(); else { e.style.opacity = 0; e.style.transform += ' translateY(34px) rotate(14deg)'; setTimeout(() => e.remove(), 420); } }
    frameNow = frame; evenNow = even;
  }
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
  function bringTo(lv, anim) {
    clearTimers(); const step = stages[lv - 1];
    if (!step || step.t !== 'step') { if (lv < 1 || !stages.slice(0, lv).some(s => s.t === 'step')) { tiles.forEach(e => e.remove()); tiles.clear(); bench.style.height = 0; frameNow = null; } return; }
    const fs = frames.filter(f => f.step === step.i);
    if (step.early) { place(fs[0], !anim, true); return; }
    if (!anim || calm()) { place(fs[fs.length - 1], !anim); return; }
    /* catch up if the step before was cut short */
    fs.forEach((f, i) => { if (!i) place(f); else timers.push(setTimeout(() => place(f), 900 * i)); });
  }
  leave.push(clearTimers);

  function setLevel(lv, own) {
    const had = el.contains(document.activeElement) && !(o.slots && o.slots.contains(document.activeElement)); level = lv; S.level[clue.a] = lv; save(); drawStrip(own !== undefined); bringTo(lv, true); words(); buttons(); say(told.lastChild ? told.lastChild.textContent : ''); if (had && !el.contains(document.activeElement)) (acts.firstChild || told).focus({ preventScroll: true }); if (lv === total && o.onEnd) o.onEnd();
  }
  function words() {
    const lines = stages.slice(0, level).map(s => h('li', null, lineFor(s)));
    if (level === total && clue.after && (o.mode === 'show' || o.entry.isSolved())) lines.push(h('li', { class: 'remark' }, clue.after));
    told.replaceChildren(...lines);
    if (level === 0) said.textContent = o.first || (joke ? 'There is nothing to cut here. The whole clue is one definition.' : o.mode === 'show' ? 'Press the gap where you would cut this clue in two.' : 'Cut the clue if it helps, or type the answer.');
    else said.textContent = '';
    said.hidden = !said.textContent.trim();
  }
  function help() { if (!o.entry.isSolved()) S.helped[clue.a] = 1; setLevel(level + 1); reveal(); }
  /* keep the newest line clear of the keys on a phone */
  const reveal = () => { if (o.extra && document.documentElement.classList.contains('touch')) later(() => told.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }), 60); };
  function buttons() {
    const next = stages[level], out = [];
    if (o.mode === 'show') { if (next && next.t === 'cut') out.push(h('button', { class: 'btn quiet', type: 'button', onclick: () => setLevel(1, true) }, 'Cut it for me')); else if (next) out.push(h('button', { class: 'btn', type: 'button', onclick: () => setLevel(level + 1) }, next.t === 'signal' ? 'Find the signal' : level + 1 < total ? 'Next step' : joke ? 'Show the answer' : 'Finish the word')); }
    else if (o.entry.isSolved()) { if (next && !playing) out.push(h('button', { class: 'btn quiet', type: 'button', onclick: runAll }, 'Show why')); }
    else { out.push(next ? h('button', { class: 'btn quiet', type: 'button', onclick: help }, next.t === 'cut' ? 'Show the cut' : next.t === 'signal' ? 'Point out the signal' : level + 1 === total ? 'Show the answer' : 'Show a step') : h('button', { class: 'btn', type: 'button', onclick: () => { o.entry.fill(clue.a); reveal(); } }, 'Write it in')); }
    const had = acts.contains(document.activeElement); acts.replaceChildren(...out, ...(o.extra ? o.extra() : [])); acts.hidden = !acts.children.length; if (had && acts.firstChild) acts.firstChild.focus({ preventScroll: true });
  }
  function runAll() { if (level >= total) return; playing = true; const go = () => { setLevel(level + 1); if (level === total) playing = false; if (level < total) timers.push(setTimeout(go, !stages[level - 1].early && frames.filter(f => f.step === (stages[level - 1].i ?? -1)).length > 1 ? 2300 : 1500)); }; go(); }
  drawStrip(); words(); buttons();
  const ro = new ResizeObserver(() => { if (frameNow) place(frameNow, true, evenNow); }); ro.observe(bench); leave.push(() => ro.disconnect());
  requestAnimationFrame(() => bringTo(level, false));
  return { el, solved() { buttons(); words(); }, refresh() { buttons(); words(); }, tellThem(t) { said.hidden = false; said.textContent = t; say(t); } };
}

/* ---------------- squares for one answer ---------------- */
function slots(clue, onSolved) {
  const n = clue.a.length; let v = (S.slots[clue.a] || ' '.repeat(n)).padEnd(n).split(''), cur = S.solved[clue.a] ? -1 : Math.max(0, v.indexOf(' '));
  if (S.solved[clue.a]) v = clue.a.split('');
  const el = h('div', { class: 'slots', style: `--n:${n}`, role: 'group', 'aria-label': `Your answer, ${n} letters` });
  const draw = () => { el.className = 'slots' + (S.solved[clue.a] ? ' won' : ''); [...el.children].forEach((b, i) => { b.textContent = v[i].trim(); b.classList.toggle('on', i === cur); b.setAttribute('aria-label', `Letter ${i + 1}, ${v[i].trim() || 'empty'}`); }); };
  for (let i = 0; i < n; i++) el.append(h('button', { type: 'button', onclick: () => { if (!S.solved[clue.a]) { cur = i; draw(); } } }));
  const settle = () => {
    S.slots[clue.a] = v.join(''); const w = v.join('');
    if (w === clue.a) { S.solved[clue.a] = 1; cur = -1; onSolved(true); }
    else if (!w.includes(' ')) { el.classList.remove('no'); void el.offsetWidth; el.classList.add('no'); onSolved(false, w); }
    save();
  };
  const key = (k, typed) => {
    if (S.solved[clue.a]) return;
    if (k === 'back') { if (v[cur] !== ' ') v[cur] = ' '; else if (cur > 0) { cur--; v[cur] = ' '; } S.slots[clue.a] = v.join(''); save(); }
    else if (k === 'left') cur = Math.max(0, cur - 1); else if (k === 'right') cur = Math.min(n - 1, cur + 1);
    else if (/^[A-Z]$/.test(k)) { v[cur] = k; if (cur < n - 1) cur++; settle(); }
    draw(); if (typed) el.children[cur < 0 ? n - 1 : cur].focus({ preventScroll: true });
  };
  draw();
  return { el, key, fill(w) { v = w.split(''); settle(); draw(); } };
}
function keys(fix) {
  const key = (t, k, cls, label) => h('button', { type: 'button', class: cls, 'aria-label': label, onpointerdown: e => { e.preventDefault(); if (onKey) onKey(k || t); }, onclick: e => { if (e.detail === 0 && onKey) onKey(k || t); } }, cls ? icon('<path d="M9 5h12v14H9l-6-7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="m12.5 9.500 5 5m0-5-5 5" stroke="currentColor" stroke-width="2"/>') : t);
  return h('div', { class: 'keys ' + (fix ? 'fix' : 'in') }, ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'].map((r, i) => h('div', null, [...r].map(c => key(c)), i === 2 ? key('', 'back', 'wide', 'Rub out') : null)));
}

/* ---------------- views ---------------- */
const btn = (t, f, quiet) => h('button', { class: 'btn' + (quiet ? ' quiet' : ''), type: 'button', onclick: f }, t);
const lessonDone = l => !!S.solved[l.turn.a];
const nextUp = () => { const i = C.LESSONS.findIndex(l => !lessonDone(l)); if (i >= 0) return C.LESSONS[i].id; const p = C.PUZZLES.find(p => !S.won[p.id]); return p ? p.id : 'your-own'; };
const nameOf = id => { const l = C.LESSONS.findIndex(x => x.id === id); if (l >= 0) return `lesson ${l + 1}`; const p = C.PUZZLES.find(x => x.id === id); return p ? `the ${p.name.toLowerCase()}` : 'writing your own'; };

function start() {
  const begun = Object.keys(S.solved).length > 0, up = nextUp(), foot = h('div', { class: 'next', hidden: !(begun || S.level.SANTA >= 3) });
  const box = clueBox(C.HERO, { mode: 'show', wordy: true, entry: { isSolved: () => true }, first: 'This is a cryptic clue. It looks like a sentence, but it is really two hints stuck together. Press the gap where you think one hint ends and the other begins.', onEnd: () => { foot.hidden = false; } });
  foot.append(h('p', { class: 'say', style: 'margin:0' }, 'There are twelve kinds of clue to learn, one at a time. After them come four crosswords, and then you can write your own.'),
    h('div', { class: 'acts' }, btn(begun ? `Carry on with ${nameOf(up)}` : 'Begin lesson 1', () => go(up)), begun ? btn('Start all over again', again, true) : null));
  main.append(h('div', { class: 'page hero' }, h('h1', { class: 'title', tabindex: -1 }, h('div', { class: 'lift' }, h('span', null, 'How to read')), ' ', h('div', { class: 'lift' }, h('span', null, 'a cryptic'))), box.el, foot));
}
let sure = 0;
function again(e) { if (Date.now() - sure > 5000) { sure = Date.now(); e.target.textContent = 'Press again to rub out everything'; return; } const mine = S.mine; S = fresh(); S.mine = mine; save(); go('start'); }

function lesson(i) {
  const l = C.LESSONS[i], nx = C.LESSONS[i + 1] ? C.LESSONS[i + 1].id : C.PUZZLES[0].id, foot = h('div', { class: 'next' });
  const drawFoot = () => foot.replaceChildren(h('div', { class: 'acts', style: 'margin:0' }, h('button', { class: 'btn' + (S.solved[l.turn.a] ? '' : ' quiet'), type: 'button', onclick: () => go(nx) }, C.LESSONS[i + 1] ? `On to lesson ${i + 2}: ${C.LESSONS[i + 1].name.toLowerCase()}` : 'On to the first puzzle')));
  const show = clueBox(l.show, { mode: 'show', wordy: i < 4, entry: { isSolved: () => true } });
  let turn; const sl = slots(l.turn, (good, w) => {
    if (good) { sl.el.parentNode.className = 'done'; turn.solved(); drawFoot(); scale(); msg(`Yes. ${l.turn.a} it is.`); }
    else msg(`${w} fits the squares, but not the clue.`);
  });
  const msg = t => turn.tellThem(t);
  turn = clueBox(l.turn, { mode: 'turn', wordy: i < 4, slots: h('div', { class: S.solved[l.turn.a] ? 'done' : '' }, sl.el, keys()), entry: { isSolved: () => !!S.solved[l.turn.a], fill: sl.fill } });
  onKey = sl.key; drawFoot();
  main.append(h('div', { class: 'page lesson' }, h('div', { class: 'text' }, h('h1', { tabindex: -1 }, l.name), h('div', { class: 'say' }, l.say.map(t => h('p', null, t))),
    l.signals ? h('p', { class: 'sigs' }, 'Signals to watch for: ', l.signals.split(', ').flatMap(x => [h('mark', null, x), ' '])) : null,
    l.table ? h('dl', { class: 'short' }, l.table.map(([a, b]) => h('div', null, h('dt', null, a), h('dd', null, b)))) : null),
    h('div', { class: 'work' }, h('h2', null, 'One together'), show.el, h('h2', null, 'Your turn'), turn.el, foot)));
}

function puzzle(p) {
  const L = C.layout(p), at = (r, c) => r + ',' + c, G = S.grids[p.id] = S.grids[p.id] || {}, sq = {}, slotsAt = {};
  const all = [...L.across, ...L.down]; all.forEach(e => e.cells.forEach(([r, c]) => { (slotsAt[at(r, c)] = slotsAt[at(r, c)] || {})[e.dir] = e; }));
  let { r, c, dir } = S.spot[p.id] || { r: L.across[0].cells[0][0], c: L.across[0].cells[0][1], dir: 'across' }, box = null, boxFor = null, note = '';
  const now = () => slotsAt[at(r, c)][dir] || slotsAt[at(r, c)][dir === 'across' ? 'down' : 'across'], full = e => e.cells.every(([a, b]) => G[at(a, b)]), right = e => e.cells.every(([a, b], i) => G[at(a, b)] === e.word[i]);
  const sheet = h('div', { class: 'sheet', style: `--n:${L.W}`, role: 'group', 'aria-label': 'Crossword' }), which = h('div', { class: 'which' }), holder = h('div'), lists = h('div', { class: 'lists' }), cheer = h('div'), rows = new Map();
  for (let y = 0; y < L.H; y++) for (let x = 0; x < L.W; x++) {
    if (!L.on(y, x)) { sheet.append(h('div')); continue; }
    const b = h('button', { class: 'sq', type: 'button', tabindex: -1, onclick: () => { if (r === y && c === x && slotsAt[at(y, x)].across && slotsAt[at(y, x)].down) dir = dir === 'across' ? 'down' : 'across'; r = y; c = x; if (!slotsAt[at(r, c)][dir]) dir = dir === 'across' ? 'down' : 'across'; draw(); } }, L.num[at(y, x)] ? h('small', null, L.num[at(y, x)]) : null, h('span'));
    sq[at(y, x)] = b; sheet.append(b);
  }
  /* on a phone, keep the square you are writing in clear of the keys */
  const seen = () => { if (!document.documentElement.classList.contains('touch') || innerWidth >= 900) return; const b = sq[at(r, c)].getBoundingClientRect(); if (b.top < 64 || b.bottom > innerHeight - 200) sq[at(r, c)].scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); };
  const pick = e => { dir = e.dir;[r, c] = e.cells[0]; draw(); };
  const step = d => { const i = all.indexOf(now()); pick(all[(i + d + all.length) % all.length]); };
  for (const [t, es] of [['Across', L.across], ['Down', L.down]]) lists.append(h('div', null, h('h3', null, t), h('ol', null, es.map(e => { const b = h('button', { type: 'button', onclick: () => { pick(e); if (innerWidth < 900) main.querySelector('.pz').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' }); } }, h('b', null, e.n), h('span', null, `${C.plain(e.clue.c)} (${e.word.length})`)); rows.set(e, b); return h('li', null, b); }))));
  function draw() {
    const e = now(); dir = e.dir; S.spot[p.id] = { r, c, dir }; save();
    const inWord = new Set(e.cells.map(([a, b]) => at(a, b)));
    for (const k in sq) { const b = sq[k], on = k === at(r, c); b.lastChild.textContent = G[k] || ''; b.classList.toggle('word', inWord.has(k)); b.classList.toggle('on', on); b.tabIndex = on ? 0 : -1; const [y, x] = k.split(',').map(Number); b.setAttribute('aria-label', `Row ${y + 1}, column ${x + 1}, ${G[k] || 'empty'}`); }
    all.forEach(x => { rows.get(x).className = (S.solved[x.word] ? 'got' : '') + (x === e ? ' now' : ''); if (x === e) rows.get(x).setAttribute('aria-current', 'true'); else rows.get(x).removeAttribute('aria-current'); });
    if (boxFor !== e) {
      boxFor = e; const arrow = d => icon(`<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.500"/>`);
      which.replaceChildren(h('button', { type: 'button', 'aria-label': 'Clue before', onclick: () => step(-1) }, arrow('m15 4-8 8 8 8')), h('span', null, `${e.n} ${e.dir}`), h('button', { type: 'button', 'aria-label': 'Clue after', onclick: () => step(1) }, arrow('m9 4 8 8-8 8')));
      box = clueBox(e.clue, { mode: 'turn', first: ' ', entry: { isSolved: () => !!S.solved[e.word], fill: w => { e.cells.forEach(([a, b], i) => { G[at(a, b)] = w[i]; }); settle(); draw(); } }, extra: () => S.won[p.id] ? [] : [btn('Check letters', check, true)] });
      holder.replaceChildren(box.el);
    }
    if (note) { box.tellThem(note); note = ''; }
    sheet.classList.toggle('won', !!S.won[p.id]); if (S.won[p.id]) page.classList.add('done');
  }
  function check() { let n = 0; for (const k in sq) { const [y, x] = k.split(',').map(Number), bad = G[k] && G[k] !== p.grid[y][x]; sq[k].classList.toggle('bad', !!bad); if (bad) n++; } const s = box.el.querySelector('.said'), some = Object.keys(G).some(k => G[k]); s.hidden = false; s.textContent = !some ? 'There are no letters to check yet.' : n ? `${n} ${n > 1 ? 'letters are' : 'letter is'} wrong, and crossed out.` : 'Every letter so far is right.'; say(s.textContent); }
  function settle() {
    const hit = all.filter(e => !S.solved[e.word] && full(e) && right(e)); hit.forEach(e => { S.solved[e.word] = 1; });
    /* a rubbed-out word is not solved any more */
    for (const e of all) if (S.solved[e.word] && !right(e)) delete S.solved[e.word];
    note = hit.length ? `Yes. ${hit.map(e => e.word).join(' and ')} it is.` : !S.won[p.id] && all.every(full) ? 'The grid is full, but something is wrong. Try “Check letters”.' : ''; if (hit.length && box) box.solved();
    if (!S.won[p.id] && all.every(right)) { S.won[p.id] = 1; win(true); if (box) box.refresh(); scale(); }
    save();
  }
  function win(first) {
    const n = all.length, own = all.filter(e => !S.helped[e.word]).length, i = C.PUZZLES.indexOf(p), nx = C.PUZZLES[i + 1];
    cheer.replaceChildren(h('div', { class: 'cheer', role: 'status' }, h('h2', null, 'Solved'), h('p', null, own === n ? `All ${n} clues, and you did not ask for any help.` : `${n} clues, ${own ? own + ' of them' : 'none of them yet'} without help. To see how any clue works, pick it and press “Show why”.`), btn(nx ? `On to the ${nx.name.toLowerCase()}` : 'Now write your own', () => go(nx ? nx.id : 'your-own'))));
    if (first) cheer.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'center' });
  }
  onKey = (k, typed) => {
    const e = now(), i = e.cells.findIndex(([a, b]) => a === r && b === c), move = (dy, dx) => { let y = r + dy, x = c + dx; while (y >= 0 && x >= 0 && y < L.H && x < L.W && !L.on(y, x)) { y += dy; x += dx; } if (L.on(y, x)) { r = y; c = x; const want = dy ? 'down' : 'across'; if (slotsAt[at(r, c)][want]) dir = want; } };
    if (/^[A-Z]$/.test(k)) { if (S.won[p.id]) return; G[at(r, c)] = k; sq[at(r, c)].classList.remove('bad'); if (i < e.cells.length - 1) [r, c] = e.cells[i + 1]; settle(); }
    else if (k === 'back') { if (S.won[p.id]) return; if (!G[at(r, c)] && i > 0) [r, c] = e.cells[i - 1]; delete G[at(r, c)]; sq[at(r, c)].classList.remove('bad'); settle(); box.refresh(); }
    else if (k === 'left') move(0, -1); else if (k === 'right') move(0, 1); else if (k === 'up') move(-1, 0); else if (k === 'down') move(1, 0);
    else if (k === 'turn') { const o = slotsAt[at(r, c)][dir === 'across' ? 'down' : 'across']; if (o) dir = o.dir; } else if (k === 'enter') step(1);
    draw(); if (typed || sheet.contains(document.activeElement)) sq[at(r, c)].focus({ preventScroll: true }); if (!S.won[p.id]) seen();
  };
  const page = h('div', { class: 'page puzzling' }, h('h1', { tabindex: -1 }, p.name), h('div', { class: 'say' }, h('p', null, p.note)), cheer, h('div', { class: 'pz' }, h('div', { class: 'sheetbox' }, sheet, h('p', { class: 'typing' }, 'Enter goes to the next clue. Space changes direction.')), h('div', { class: 'side' }, which, holder, lists)), keys(true)); main.append(page);
  if (S.won[p.id]) win(); draw();
}

/* ---- writing your own ---- */
const HOW = {
  stir: w => [`Stir ${w[0]}`, 'mixed, broken, cooked, wild, strange', () => [`the word “${w[0].toLowerCase()}”, or other words with exactly its letters`]],
  turn: w => [`Turn ${w[0]} round`, 'back, returned, sent over', () => [`something that means ${w[0]}`]],
  walk: w => [`Walk the first letter of ${w[0]} to the end`, 'first going last, moving the head to the foot', () => [`something that means ${w[0]}`]],
  behead: w => [`Take the first letter off ${w[0]}`, 'headless, losing the head, not first', () => [`something that means ${w[0]}`]],
  dock: w => [`Take the last letter off ${w[0]}`, 'endless, nearly, short', () => [`something that means ${w[0]}`]],
  beside: w => ['Side by side', '', () => w.map(means)],
  'beside-turned': w => ['Side by side, with one turned round', 'back, returned, sent over', () => w.map(means)],
  inside: w => [`${w[1]} inside ${w[0]}`, 'in, holding, eating, round, keeping', () => w.map(means)],
  'stir-beside': w => ['Stir some, then put them side by side', 'mixed, broken, cooked, wild, strange', () => w.map(means)],
  hide: w => ['Hide it across two words', 'in, some, part of, a bit of', () => [`the words “${w.join(' ').toLowerCase()}”, or any words with it inside`]]
};
function means(p) { const t = p.replace(/[<*]/g, ''), s = B.SHORT[t]; return p.endsWith('*') ? `the letters of “${t.toLowerCase()}”, to be stirred` : s ? `${s.map(x => `“${x}”`).join(' or ')}, for ${t}` : `something that means ${t}${p.endsWith('<') ? ', to be turned round' : ''}`; }
function own() {
  const D = S.draft; let ways = [], chosen = null;
  const word = h('input', { class: 'field', id: 'w', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', style: 'max-width:300px;text-transform:uppercase;letter-spacing:.06em', value: D.word }), list = h('ul', { class: 'ways' }), need = h('div'), text = h('textarea', { class: 'field', id: 't', rows: 2, maxlength: 160 }), note = h('p', { class: 'said' }), kept = h('ul', { class: 'kept' }), info = h('p', { class: 'said' });
  text.value = D.text;
  const pieces = w => w.parts.map(p => h('span', null, [...p.replace(/[<*]/g, '')].map(ch => h('i', null, ch))));
  const find = () => {
    const v = C.letters(word.value); D.word = v; save(); chosen = null; need.replaceChildren();
    if (v.length > 8) { ways = []; list.replaceChildren(); info.textContent = `${v} has ${v.length} letters. This page can only take apart words of up to eight.`; return; }
    if (v.length < 3) { ways = []; list.replaceChildren(); info.textContent = 'Three letters or more.'; return; }
    ways = B.ways(v, CrypticWords); info.textContent = ways.length ? `${ways.length === 1 ? 'One way' : ways.length + ' ways'} to build ${v}. Pick one.` : `${v} does not come apart neatly. Use first letters instead: write ${v.length} words that start with ${[...v].join(', ')}, and add “at first”.`;
    list.replaceChildren(...ways.map(w => h('li', null, h('button', { type: 'button', 'aria-pressed': 'false', onclick: ev => { chosen = w; list.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === ev.currentTarget))); show(); } }, h('span', { class: 'bits', 'aria-label': w.parts.join(' and ').replace(/[<*]/g, '') }, pieces(w)), h('span', null, HOW[w.kind](w.parts)[0])))));
  };
  const show = () => { const [, sig, parts] = HOW[chosen.kind](chosen.parts); need.replaceChildren(h('h2', null, 'What your clue needs'), h('ol', { class: 'need' }, h('li', null, h('mark', { class: 'd' }, 'A definition'), ` of ${D.word}, right at the start or right at the end.`), sig ? h('li', null, h('mark', { class: 's' }, 'A signal'), `, such as: ${sig}.`) : null, parts().map(t => h('li', null, h('mark', { class: 'p' }, 'A part'), `: ${t}.`)), h('li', null, 'Then hide the join, so that it all reads like one ordinary sentence.'))); };
  const drawKept = () => kept.replaceChildren(...S.mine.map((m, i) => h('li', null, h('span', null, `${m.text} (${m.word.length})`), h('button', { type: 'button', 'aria-label': `Remove the clue for ${m.word}`, onclick: () => { S.mine.splice(i, 1); save(); drawKept(); } }, 'Remove'))));
  const keep = () => {
    const t = text.value.trim(), v = D.word; note.textContent = v.length < 3 ? 'Choose a word first.' : !t ? 'Write the clue first.' : (' ' + t.toUpperCase().replace(/[^A-Z]+/g, ' ') + ' ').includes(` ${v} `) ? `${v} is printed in your clue. That gives the game away.` : '';
    if (note.textContent) { say(note.textContent); return; }
    S.mine.push({ word: v, text: t }); text.value = D.text = ''; save(); drawKept(); note.textContent = 'Kept, on this device only. Read it to somebody.'; say(note.textContent);
  };
  let wait = 0, writing = 0;
  const flush = () => {
    if (wait || writing) save();
    clearTimeout(writing);
    writing = 0;
  };
  const hide = () => { if (document.hidden) flush(); };
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', hide);
  leave.push(() => {
    flush();
    clearTimeout(wait);
    removeEventListener('pagehide', flush);
    document.removeEventListener('visibilitychange', hide);
  });
  word.addEventListener('input', () => {
    D.word = C.letters(word.value);
    clearTimeout(wait);
    wait = setTimeout(() => { wait = 0; find(); }, 160);
  });
  text.addEventListener('input', () => {
    D.text = text.value;
    clearTimeout(writing);
    writing = setTimeout(flush, 160);
  });
  main.append(h('div', { class: 'page' }, h('h1', { tabindex: -1 }, 'Write your own'), h('div', { class: 'say' }, h('p', null, 'Setters start with the answer and look for ways to take it apart. Type any word of up to eight letters, and this page will look for you.')),
    h('h2', null, h('label', { for: 'w' }, 'Your word')), word, info, list, need, h('h2', null, h('label', { for: 't' }, 'Your clue')), text, h('div', { class: 'acts' }, btn('Keep this clue', keep)), note, kept));
  drawKept(); if (!D.word) word.value = 'CAROL'; find(); if (D.word === 'CAROL') info.textContent += ' Then try your street, your dinner or your cat.';
}

/* ---- moving about ---- */
const mini = '<path d="M3 3h18v18H3z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18" stroke="currentColor" stroke-width="1.500"/><path d="M9 9h6v6H9z" fill="currentColor"/>';
function scale() {
  const at = S.at, item = (id, inner, label, done, cls) => h('li', null, h('button', { type: 'button', class: (cls || '') + (done ? ' done' : ''), 'aria-label': label + (done ? ', done' : ''), title: label, 'aria-current': id === at ? 'page' : null, onclick: () => go(id) }, h('span', null, inner)));
  const ol = document.getElementById('scale'), x = ol.scrollLeft;
  ol.replaceChildren(item('start', 'Start', 'Start', false, 'home'), ...C.LESSONS.map((l, i) => item(l.id, i + 1, `Lesson ${i + 1}: ${l.name}`, lessonDone(l))), ...C.PUZZLES.map((p, i) => item(p.id, `Puzzle ${i + 1}`, p.name, S.won[p.id])), item('your-own', 'Write your own', 'Write your own', false));
  ol.scrollLeft = x; const c = ol.querySelector('[aria-current]'); if (c) ol.scrollLeft = c.offsetLeft + c.offsetWidth / 2 - ol.clientWidth / 2;
}
function go(id, quiet) {
  leave.forEach(f => f()); leave = []; onKey = null; main.replaceChildren(); S.at = id; save();
  const l = C.LESSONS.findIndex(x => x.id === id), p = C.PUZZLES.find(x => x.id === id);
  if (l >= 0) lesson(l); else if (p) puzzle(p); else if (id === 'your-own') own(); else { S.at = 'start'; start(); }
  scale(); if (!quiet) { scrollTo(0, 0); const t = main.querySelector('h1'); if (t) t.focus({ preventScroll: true }); }
}
addEventListener('keydown', e => {
  if (!onKey || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
  const onBtn = e.target.tagName === 'BUTTON' && !e.target.classList.contains('sq'), k = e.key;
  let m = /^[a-z]$/i.test(k) ? k.toUpperCase() : { Backspace: 'back', Delete: 'back', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[k];
  if (!m && !onBtn && k === ' ') m = 'turn'; if (!m && !onBtn && k === 'Enter') m = 'enter';
  if (!m) return; if (/^(up|down|turn|enter)$/.test(m) && !main.querySelector('.sheet')) return;
  e.preventDefault(); onKey(m, true);
});
const touch = () => document.documentElement.classList.add('touch');
if (matchMedia('(hover: none) and (pointer: coarse)').matches) touch(); else addEventListener('pointerdown', e => { if (e.pointerType === 'touch') touch(); });

function load(data) {
  let d = data; if (!d) try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { d = null; }
  if (d && typeof d === 'object' && d.level) S = Object.assign(fresh(), d);
  go(S.at, true);
}
if (self.claude?.hot?.ready) self.claude.hot.ready(load); else load(self.claude?.hot?.data);
})();
