/* panels.js: the parts of the page that are not a wiring board: the counting lamps, the memory,
   the processor, the program editor, the screen. */
(function () {
  'use strict';
  const { Assembler, Programs, Computer, Draw, Look } = window;
  const { INK, LAMP, LEVELS } = Draw;

  const calm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const k in attrs || {}) { const v = attrs[k]; if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v; else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v); else if (v === true) e.setAttribute(k, ''); else if (v !== false && v !== undefined && v !== null) e.setAttribute(k, v); }
    kids.flat().forEach(x => { if (x !== null && x !== undefined) e.append(x); });
    return e;
  }
  /* A list of things to try, ticked off as they happen. */
  function Goals(list) {
    const el = h('ol', { class: 'goals' }), items = list.map(t => { const li = h('li', {}, h('span', { class: 'mark', 'aria-hidden': 'true' }), h('span', { text: t })); el.append(li); return { li, ok: false }; });
    const set = (i, ok) => { if (items[i].ok === ok) return; items[i].ok = ok; items[i].li.classList.toggle('ok', ok); items[i].li.setAttribute('aria-label', list[i] + (ok ? ' (done)' : '')); };
    return { el, set, has: i => items[i].ok, all: () => items.every(x => x.ok) };
  }
  function lamps(n, group) {
    const el = h('span', { class: 'lamps' }), dots = [];
    for (let i = n - 1; i >= 0; i--) { const d = h('i', { class: group && group.includes(i) ? 'gap' : '' }); dots[i] = d; el.append(d); }
    return { el, show(v) { for (let i = 0; i < n; i++) dots[i].classList.toggle('on', !!(v >> i & 1)); } };
  }
  function stepper(label, get, set, min, max) {
    const out = h('output', {}), box = h('span', { class: 'stepper' }, label ? h('b', { text: label }) : null,
      h('button', { type: 'button', 'aria-label': (label || 'number') + ': one less', text: '−', onclick: () => { const v = get(); set(v <= min ? max : v - 1); show(); } }), out,
      h('button', { type: 'button', 'aria-label': (label || 'number') + ': one more', text: '+', onclick: () => { const v = get(); set(v >= max ? min : v + 1); show(); } }));
    const show = () => { out.textContent = get(); }; show();
    return { el: box, show };
  }

  /* ---------- step 4 ---------- */
  function count(host, ctx) {
    const on = Array(8).fill(0), total = h('output', { class: 'huge' }), sum = h('p', { class: 'sum' }), row = h('div', { class: 'eight' }), btn = [];
    const targets = [5, 19, 100, 255], goals = Goals(['Make 5', 'Make 19', 'Make 100', 'Make the largest number that eight digits can hold']);
    for (let i = 7; i >= 0; i--) {
      const b = h('button', { type: 'button', role: 'switch', 'aria-checked': 'false', 'aria-label': 'digit worth ' + (1 << i), onclick: () => { on[i] ^= 1; show(); } }, h('small', { text: 1 << i }), h('i', {}), h('b', { text: '0' }));
      btn[i] = b; row.append(b);
    }
    const show = () => {
      let n = 0; const parts = [];
      for (let i = 7; i >= 0; i--) { btn[i].setAttribute('aria-checked', on[i] ? 'true' : 'false'); btn[i].lastChild.textContent = on[i]; if (on[i]) { n += 1 << i; parts.push(1 << i); } }
      total.textContent = n; sum.textContent = parts.length > 1 ? parts.join(' + ') + ' = ' + n : parts.length ? 'only the ' + n : 'nothing is on';
      targets.forEach((t, i) => { if (t === n) goals.set(i, true); });
      if (goals.all()) ctx.done();
    };
    host.append(h('div', { class: 'board count' }, total, row, sum));
    ctx.side.append(h('p', { class: 'ask', text: 'Tap the lamps to turn digits on and off. Try to make each of these numbers.' }), goals.el);
    show();
  }

  /* ---------- step 11 ---------- */
  function memory(host, ctx) {
    const E = ctx.engine, m = () => E.machine; let row = 0, value = 0, last = -1;
    E.auto = false; E.speed = 0; E.load({ rows: new Array(256).fill(0), names: {} });
    const pick = r => { row = r; const I = m().inputs; m().setNumber(I.load, 1); m().setNumber(I.loadRow, r); m().settle(); rs.show(); look(); };
    const goals = Goals(['Write 9 in row 2', 'Write 5 in row 6', 'Go back to row 2: it still says 9']);
    const look = () => { const a = m().row(2) === 9, b = m().row(6) === 5; if (a) goals.set(0, true); if (b) goals.set(1, true); if (a && b && row === 2 && last === 6) { goals.set(2, true); ctx.done(); } };
    const cv = h('canvas', { class: 'cells', role: 'img', 'aria-label': 'sixteen rows of memory' }), says = h('p', { class: 'says', 'aria-live': 'polite' });
    const rs = stepper('row', () => row, v => pick(v), 0, 15), vs = stepper('number', () => value, v => { value = v; m().setNumber(m().inputs.loadData, v); m().settle(); }, 0, 99);
    const write = h('button', { type: 'button', class: 'press', text: 'Write', onclick: () => { const I = m().inputs; m().setNumber(I.loadData, value); m().settle(); m().setNumber(I.loadWrite, 1); m().settle(); m().setNumber(I.loadWrite, 0); m().settle(); last = row; look(); } });
    host.append(h('div', { class: 'board memory' }, cv, says, h('div', { class: 'controls' }, rs.el, vs.el, write)));
    ctx.side.append(h('p', { class: 'ask', text: 'Pick a row, set a number, and press Write.' }), goals.el);
    const c = cv.getContext('2d'); let W = 0, H = 0, P = 0, X = 0;
    const size = () => { const w = Math.min(560, host.clientWidth - 24); if (w === W || w < 50) return; W = w; X = 44; P = (W - X - 8) / 16; const rh = Math.min(30, Math.max(22, P)); H = rh * 16 + 54; const d = Math.min(2, devicePixelRatio || 1); cv.width = W * d; cv.height = H * d; cv.style.width = W + 'px'; cv.style.height = H + 'px'; c.setTransform(d, 0, 0, d, 0, 0); cv.rh = rh; };
    cv.addEventListener('click', e => { const r = cv.getBoundingClientRect(), i = Math.floor((e.clientY - r.top) / cv.rh); if (i >= 0 && i < 16) pick(i); });
    pick(0);
    return { frame() {
      size(); if (!W) return; const g = E.glow, cells = m().cells, rh = cv.rh; c.clearRect(0, 0, W, H);
      for (let r = 0; r < 16; r++) {
        const y = r * rh; if (r === row) { c.fillStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.roundRect(0, y, W, rh, 6); c.fill(); }
        c.fillStyle = '#fff'; c.font = (r === row ? '700 ' : '500 ') + '14px ' + Draw.FONT; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText(r, 28, y + rh / 2 + 1);
        for (let i = 0; i < 16; i++) { c.beginPath(); c.arc(X + (15.5 - i) * P, y + rh / 2, Math.min(P, rh) * 0.36, 0, 7); c.fillStyle = LAMP[Math.round(g[cells[r * 16 + i]] * (LEVELS - 1))]; c.fill(); c.strokeStyle = 'rgba(255,255,255,' + (r === row ? 0.9 : 0.3) + ')'; c.lineWidth = 1; c.stroke(); }
      }
      // what the picked row says comes out at the bottom
      const out = m().root.at('memory').pin('out'), y = 16 * rh + 30;
      for (let i = 0; i < 16; i++) { const x = X + (15.5 - i) * P, v = Math.round(g[out[i]] * (LEVELS - 1)); c.strokeStyle = Draw.WIRE[v]; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x, 16 * rh); c.lineTo(x, y); c.stroke(); c.beginPath(); c.arc(x, y, Math.min(P, rh) * 0.4, 0, 7); c.fillStyle = LAMP[v]; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.stroke(); }
      const t = 'Row ' + row + ' says ' + m().number(out) + '.'; if (says.textContent !== t) says.textContent = t;
    }, leave() { m().setNumber(m().inputs.load, 0); m().settle(); } };
  }

  /* ---------- a window onto the processor ---------- */
  function CpuView(engine) {
    const cv = h('canvas', { class: 'cpuview', role: 'img', 'aria-label': 'the processor, working' }), c = cv.getContext('2d'); let W = 0, H = 0, x = null;
    const root = engine.machine.root, all = Look.area(root, 'cpu'), p = new Draw.Painter(c, engine.defs, engine.glow); p.val = engine.machine.circuit.val;
    return { el: cv, frame() {
      const w = cv.parentNode.clientWidth; if (!w) return;
      const part = w < 620 ? 0.42 : 0.7, hh = Math.round(w * all.h / (all.w * part));
      if (w !== W) { W = w; H = hh; const d = Math.min(2, devicePixelRatio || 1); cv.width = W * d; cv.height = H * d; cv.style.width = '100%'; cv.style.height = H + 'px'; cv.d = d; }
      const m = engine.machine, z = H / all.h, doing = m.number(m.wires.turn), want = part === 1 ? all.x + all.w / 2 : doing ? all.x + all.w * (1 - part / 2) : all.x + all.w * part / 2;
      x = x === null || calm.matches ? want : x + (want - x) * 0.09;
      c.setTransform(cv.d, 0, 0, cv.d, 0, 0); c.fillStyle = INK.panel; c.fillRect(0, 0, W, H); p.frame(W, H, cv.d);
      p.piece(root, W / 2 - x * z, -all.y * z, z, true);
    } };
  }
  function Registers(engine, list) {
    const names = list || ['place', 'instruction', 'hand'], wide = { place: 8, instruction: 16, hand: 16, finger: 8 }, el = h('div', { class: 'registers' }), r = names.map(n => { const l = lamps(wide[n], n === 'instruction' ? [11, 7] : null), v = h('b', {}); el.append(h('div', { class: 'reg' }, h('span', { text: n }), l.el, v)); return { n, l, v, was: -1 }; });
    return { el, frame() { const s = engine.machine.state(); r.forEach(q => { const v = s[q.n]; if (v !== q.was) { q.was = v; q.v.textContent = v; q.l.show(v); } }); } };
  }

  /* ---------- step 12 ---------- */
  function processor(host, ctx) {
    const E = ctx.engine, m = E.machine, start = { 0: 0x1014, 1: 0x3015, 2: 0x2016, 3: 0, 20: 9, 21: 5, 22: 0 };
    const rowsOf = () => { const a = new Array(256).fill(0); for (const k in now) a[k] = now[k]; return a; };
    let now = Object.assign({}, start), running = false, said = '', queue = 0;
    E.auto = false; E.speed = 0;
    const load = () => { E.load({ rows: rowsOf(), names: {} }); queue = 0; tell('Place is 0. The next tick reads row 0.'); };
    const say = h('p', { class: 'says', 'aria-live': 'polite' }), tell = t => { if (t !== said) { said = t; say.textContent = t; } };
    const goals = Goals(['Tick through the program once and see 14 arrive in row 22', 'Change one number so that row 22 ends up holding 4']);
    const VERB = { 0: 'stop', 1: 'get', 2: 'put', 3: 'add', 4: 'sub' }, EASY = { 0: 'stop', 1: 'copy row {r} into the hand', 2: 'copy the hand into row {r}', 3: 'add row {r} to the hand', 4: 'take row {r} away from the hand' };
    const list = h('div', { class: 'rows' }), lines = {};
    const words = w => (EASY[w >> 12] || Assembler.explain(w)).replace('{r}', w & 255);
    Object.keys(start).map(Number).forEach(r => {
      const order = r < 4, l = lamps(16, order ? [11, 7] : null), num = h('span', { class: 'num' }), text = h('span', { class: 'words' }), line = h('div', { class: order ? 'row' : 'row value' }, h('b', { text: 'row ' + r }), l.el, num);
      const set = v => { now[r] = v; m.writeRow(r, v); show(); };
      let a, b;
      if (order) {
        a = stepper('what to do', () => now[r] >> 12, v => set(v << 12 | now[r] & 4095), 0, 4); b = stepper('row', () => now[r] & 255, v => set(now[r] & ~255 | v), 0, 255);
        line.append(text, h('span', { class: 'edit' }, a.el, b.el));
      } else { a = stepper('', () => now[r], v => set(v), 0, 99); line.append(h('span', { class: 'words', text: r === 22 ? 'the answer' : 'a number' }), h('span', { class: 'edit' }, a.el)); }
      const show = () => { const v = now[r]; l.show(v); num.textContent = v; if (order) text.textContent = words(v); a.show(); if (b) b.show(); };
      lines[r] = { line, show, was: now[r] }; list.append(line); show();
    });
    const view = CpuView(E), regs = Registers(E);
    const tick = h('button', { type: 'button', class: 'press', text: 'Tick', onclick: () => { if (running) go(false); if (!m.stopped() && queue < 2) { queue++; E.step(); } } });
    const run = h('button', { type: 'button', text: 'Run', onclick: () => go(!running) }), go = v => { running = v; run.textContent = v ? 'Pause' : 'Run'; E.speed = v ? 1 : 0; };
    host.append(h('div', { class: 'board proc' }, h('div', { class: 'viewbox' }, view.el), regs.el, say, h('div', { class: 'controls' }, tick, run, h('button', { type: 'button', text: 'Back to the start', onclick: () => { go(false); load(); } }), h('button', { type: 'button', text: 'Put the numbers back', onclick: () => { go(false); now = Object.assign({}, start); Object.values(lines).forEach(l => l.show()); load(); } })), list));
    ctx.side.append(h('p', { class: 'ask', text: 'Press Tick and watch one half of an instruction happen. Then try the second task.' }), goals.el, h('p', { class: 'key', html: 'The first four digits say what to do:<br><b>0</b> stop, <b>1</b> get, <b>2</b> put, <b>3</b> add, <b>4</b> sub (take away)' }));
    load();
    E.onTick = () => {
      queue = Math.max(0, queue - 1);
      const s = m.state(), i = s.instruction;
      if (s.turn) { const r = s.place + 255 & 255; tell('Read: row ' + r + ' went into instruction, and place moved on to ' + s.place + '. It says: ' + words(i) + '.' + (m.stopped() ? ' So the machine stops here.' : '')); }
      else { const o = i >> 12; tell('Done: ' + words(i) + '. ' + (o === 2 ? 'Row ' + (i & 255) + ' now holds ' + s.hand + '.' : o === 0 ? '' : 'The hand holds ' + s.hand + '.') + ' Next, read row ' + s.place + '.'); }
      [20, 21, 22].forEach(r => { const v = m.row(r); if (now[r] !== v) { now[r] = v; lines[r].show(); } });
      if (m.stopped()) { go(false); if (m.row(22) === 14) goals.set(0, true); if (m.row(22) === 4 && m.row(20) === 9 && m.row(21) === 5) goals.set(1, true); if (goals.has(1)) ctx.done(); }
    };
    return { frame() { view.frame(); regs.frame(); const s = m.state(), at = s.turn ? s.place + 255 & 255 : s.place; for (const r in lines) lines[r].line.classList.toggle('now', +r === at && !(s.turn === 0 && m.stopped())); tick.disabled = m.stopped(); }, leave() { E.onTick = null; } };
  }

  /* ---------- the editor ---------- */
  function Editor(o) {
    const area = h('textarea', { spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', autocorrect: 'off', wrap: 'off', 'aria-label': o.label || 'program' }), back = h('pre', { 'aria-hidden': 'true' }), gut = h('pre', { class: 'gutter', 'aria-hidden': 'true' }), band = h('div', { class: 'band', hidden: true });
    const inner = h('div', { class: 'code' }, band, back, area), el = h('div', { class: 'editor' }, h('div', { class: 'gut' }, gut), inner), problems = h('div', { class: 'problems', role: 'status' });
    const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    let asm = null, lineOf = {}, timer = 0;
    const known = new Set(Assembler.LIST.map(x => x.name));
    const paint = () => {
      const bad = {}; asm.errors.forEach(e => { bad[e.line] = 1; });
      const at = {}; asm.map.forEach(x => { if (!at[x.line]) at[x.line] = x; });
      back.innerHTML = asm.lines.map((l, i) => {
        const cut = l.indexOf(';'), code = cut < 0 ? l : l.slice(0, cut), note = cut < 0 ? '' : l.slice(cut);
        const body = esc(code).replace(/^(\s*)([^\s:]+:)/, '$1<u>$2</u>').replace(/(^|\s)([a-z]+)(?=\s|$)/g, (q, a, w) => known.has(w) ? a + '<b>' + w + '</b>' : q);
        return (bad[i] ? '<mark>' : '') + body + (note ? '<i>' + esc(note) + '</i>' : '') + (bad[i] ? '</mark>' : '');
      }).join('\n') + '\n';
      gut.textContent = asm.lines.map((l, i) => at[i] ? String(at[i].row).padStart(3) + String(at[i].word).padStart(6) : '').join('\n') + '\n';
      problems.innerHTML = ''; problems.hidden = !asm.errors.length;
      asm.errors.slice(0, 3).forEach(e => problems.append(h('button', { type: 'button', onclick: () => goTo(e.line) }, h('b', { text: at[e.line] ? 'Row ' + at[e.line].row + '. ' : 'The pink line. ' }), e.message)));
      lineOf = {}; asm.map.forEach(x => { lineOf[x.row] = x.line; });
    };
    const read = () => { asm = Assembler.assemble(area.value); paint(); return asm; };
    const LH = 21, goTo = line => { const y = line * LH; inner.scrollTop = Math.max(0, y - inner.clientHeight / 2); let p = 0; for (let i = 0; i < line; i++) p = area.value.indexOf('\n', p) + 1; area.focus({ preventScroll: true }); area.setSelectionRange(p, (area.value.indexOf('\n', p) + 1 || area.value.length + 1) - 1); };
    const size = () => { const n = asm.lines.length, w = asm.lines.reduce((a, l) => Math.max(a, l.length), 20); area.style.height = back.style.height = (n + 1) * LH + 'px'; area.style.width = back.style.width = w + 3 + 'ch'; };
    area.addEventListener('input', () => { read(); size(); clearTimeout(timer); timer = setTimeout(() => o.onEdit(asm, area.value), 450); });
    area.addEventListener('keydown', e => { if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && area.dataset.typed) { e.preventDefault(); area.setRangeText('  ', area.selectionStart, area.selectionEnd, 'end'); area.dispatchEvent(new Event('input')); } if (e.key.length === 1 || e.key === 'Enter' || e.key === 'Backspace') area.dataset.typed = 1; if (e.key === 'Escape') { delete area.dataset.typed; area.blur(); } });
    inner.addEventListener('scroll', () => { gut.style.transform = 'translateY(' + -inner.scrollTop + 'px)'; });
    let bandAt = -1;
    return {
      el, problems, set(text) { area.value = text; read(); size(); }, get: () => area.value, asm: () => asm, goTo,
      mark(row, follow) { const l = lineOf[row]; if (l === undefined) { band.hidden = true; bandAt = -1; return; } if (l === bandAt) return; bandAt = l; band.hidden = false; band.style.top = l * LH + 'px'; if (follow && document.activeElement !== area) { const y = l * LH; if (y < inner.scrollTop + LH || y > inner.scrollTop + inner.clientHeight - 3 * LH) inner.scrollTop = Math.max(0, y - inner.clientHeight / 3); } }
    };
  }
  /* The rows that hold values, and what is in them now. */
  function Watch(engine) {
    const el = h('div', { class: 'watch' }); let items = [];
    return { el, set(asm) { el.innerHTML = ''; items = asm.map.filter(x => x.data).map(x => { const name = Object.keys(asm.names).find(n => asm.names[n] === x.row); return name && x.row < 238 ? { row: x.row, name, was: -1 } : null; }).filter(Boolean).slice(0, 24); items.forEach(i => { i.v = h('b', {}); el.append(h('span', {}, i.name + ' ', i.v)); }); }, frame() { items.forEach(i => { const v = engine.machine.row(i.row); if (v !== i.was) { i.was = v; i.v.textContent = v; } }); } };
  }
  function Reference() {
    const t = h('dl', { class: 'reference' });
    Assembler.LIST.forEach(o => { const arg = { nothing: '', value: ' x', row: ' x', target: ' x' }[o.takes]; t.append(h('dt', { text: o.name + arg }), h('dd', { text: { stop: 'Stop the machine.', get: 'Copy x into the hand.', put: 'Copy the hand into row x.', add: 'Add x to the hand.', sub: 'Take x away from the hand.', and: 'Keep only the dots that are on in both the hand and x.', or: 'Turn on the dots that are on in the hand or in x.', xor: 'Flip the hand’s dots wherever x has one on.', left: 'Move every dot in the hand one place left.', right: 'Move every dot in the hand one place right.', jump: 'Carry on from row x.', jumpzero: 'Do the same, but only if the hand holds 0.', jumpminus: 'Do the same, but only if the leftmost dot in the hand is on.', point: 'Aim the finger at the row whose number is x.', wait: 'Rest until the next beat. There are 60 a second.' }[o.name] })); });
    return h('details', { class: 'more' }, h('summary', { text: 'All fifteen instructions' }), t, h('p', { html: 'For x, write a number up to 255, or the name of a row to use what is in it. <b>there</b> means the row the finger points at. <b>row 250</b> means that very row. <b>where name</b> gives a row’s number. Anything after ; is a note for people.' }));
  }

  /* ---------- step 13 ---------- */
  function names(host, ctx) {
    const E = ctx.engine, m = E.machine; let running = false;
    E.auto = false; E.speed = 0;
    const goals = Goals(['Fill in the two missing lines, press Run, and let the answer reach 42']);
    const note = h('p', { class: 'says', 'aria-live': 'polite' });
    const ed = Editor({ label: 'program that multiplies', onEdit: (a, text) => { go(false); ctx.keep(text); if (a.ok) load(a); else note.textContent = ''; } });
    const load = a => { E.load(a); watch.set(a); note.textContent = 'Ready at row 0.'; };
    const regs = Registers(E), watch = Watch(E);
    const run = h('button', { type: 'button', class: 'press', text: 'Run', onclick: () => { if (!running) { const a = ed.asm(); if (!a.ok) { note.textContent = 'One line needs a change first.'; ed.goTo(a.errors[0].line); return; } if (m.stopped()) load(a); } go(!running); } });
    const go = v => { running = v; run.textContent = v ? 'Pause' : 'Run'; E.speed = v ? 24 : 0; if (v) note.textContent = 'Running, 24 ticks a second.'; };
    const one = h('button', { type: 'button', text: 'One tick', onclick: () => { go(false); E.step(); } }), back = h('button', { type: 'button', text: 'Back to the start', onclick: () => { go(false); const a = ed.asm(); if (a.ok) load(a); } }), fresh = h('button', { type: 'button', text: 'Undo all my changes', onclick: () => { go(false); ed.set(Programs.TIMES); ctx.keep(null); load(ed.asm()); } });
    host.append(h('div', { class: 'board prog' }, ed.el, ed.problems, h('div', { class: 'controls' }, run, one, back, fresh), note, watch.el, regs.el));
    const hint = h('p', { class: 'hinttext', hidden: true }), hints = ['Each time round, the machine has to take one away from turns. To do that it must get turns, take away 1, and put the result back.', 'Above “sub 1”, write: get turns. Below it, write: put turns.']; let k = 0;
    ctx.side.append(h('p', { class: 'ask', text: 'This program should work out 6 times 7 by adding 6 again and again. The part that counts the turns has two lines missing. Click in the program and type them.' }), goals.el, h('button', { type: 'button', class: 'quiet', text: 'Hint', onclick: () => { hint.hidden = false; hint.textContent = hints[Math.min(k++, 1)]; } }), hint, Reference());
    ed.set(ctx.saved() || Programs.TIMES); if (ed.asm().ok) load(ed.asm());
    E.onTick = () => {
      const n = ed.asm().names;
      if (!m.stopped()) { if (running && m.ticks > 90 && n.turns !== undefined && m.row(n.turns) === 7) note.textContent = 'It goes round and round, because turns is still 7. Nothing is counting down.'; return; }
      go(false);
      if (n.answer === undefined) { note.textContent = 'The machine has stopped.'; return; }
      const v = m.row(n.answer);
      if (v === 42) {
        // did it work it out, or was it told? try the same program with 5 in place of 6
        const rows = ed.asm().rows.slice(); let ok = n.six !== undefined; if (ok) { rows[n.six] = 5; const f = new Computer.Fast(rows); for (let i = 0; i < 20000 && !f.stopped(); i++) f.tick(); ok = f.row(n.answer) === 35; }
        note.textContent = ok ? 'It stopped, and the answer is 42.' : 'The answer row holds 42, but the program did not get there by adding six. Try it with 5 in the row named six: it should give 35.';
        if (ok) { goals.set(0, true); ctx.done(); }
      } else note.textContent = 'It stopped with ' + v + ' in answer.';
    };
    return { frame() { regs.frame(); watch.frame(); const s = m.state(); ed.mark(s.turn ? s.place + 255 & 255 : s.place, running); one.disabled = m.stopped(); }, leave() { E.onTick = null; } };
  }

  /* ---------- the lamps of the screen ---------- */
  function ScreenView(engine, o) {
    o = o || {}; const cv = h('canvas', { class: 'screen', role: 'img', 'aria-label': 'the screen: sixteen rows of sixteen lamps' }), c = cv.getContext('2d'); let S = 0;
    const size = () => { const s = Math.floor(Math.min(o.max || 420, cv.parentNode.clientWidth)); if (s === S || s < 40) return; S = s; const d = Math.min(2, devicePixelRatio || 1); const q = o.edge || 0; cv.width = S * d; cv.height = (S - q) * d; cv.style.width = S + 'px'; cv.style.height = S - q + 'px'; c.setTransform(d, 0, 0, d, 0, 0); };
    const dot = e => { const r = cv.getBoundingClientRect(), q = o.edge || 0, p = (r.width - q) / 16.6; return [Math.max(0, Math.min(15, Math.floor((e.clientX - r.left - q - p * 0.3) / p))), Math.max(0, Math.min(15, Math.floor((e.clientY - r.top - p * 0.3) / p)))]; };
    return { el: cv, dot, frame() { size(); if (!S) return; c.clearRect(0, 0, S, S); const q = o.edge || 0, p = (S - q) / 16.6; if (q) { c.font = '600 12.5px ' + Draw.FONT; c.fillStyle = '#fff'; c.textAlign = 'right'; c.textBaseline = 'middle'; for (let r = 0; r < 16; r++) c.fillText(240 + r, q - 5, p * (r + 0.85)); } Look.screen(c, engine, q + p * 0.3, p * 0.3, p * 16); } };
  }

  /* ---------- step 14 ---------- */
  function screenPanel(host, ctx) {
    const E = ctx.engine, m = E.machine; let row = 247, running = false, seen = [], painting = null;
    E.auto = false; E.speed = 'full'; E.load(Assembler.assemble('stop'));
    const goals = Goals(['Draw something', 'Put one number in row 242 so that only its leftmost and rightmost dots are on', 'Change one word in the program, and the dot slides left']);
    const scr = ScreenView(E, { max: 450, edge: 34 }), readout = h('p', { class: 'says', 'aria-live': 'polite' });
    let dots = 0;
    const show = () => { const v = m.row(row); readout.textContent = 'Row ' + row + ' holds ' + v + '.'; rs.show(); if (document.activeElement !== field) field.value = v; if (m.row(242) === 32769) goals.set(1, true); check(); };
    const flip = e => { const [x, y] = scr.dot(e), r = 240 + y, bit = 1 << 15 - x, v = m.row(r); if (painting === null) painting = v & bit ? 0 : 1; const nv = painting ? v | bit : v & ~bit; if (nv !== v) { m.writeRow(r, nv); dots++; } row = r; show(); if (dots) goals.set(0, true); };
    scr.el.style.touchAction = 'none';
    scr.el.addEventListener('pointerdown', e => { painting = null; scr.el.setPointerCapture(e.pointerId); flip(e); }); scr.el.addEventListener('pointermove', e => { if (painting !== null && e.buttons) flip(e); }); ['pointerup', 'pointercancel'].forEach(t => scr.el.addEventListener(t, () => { painting = null; }));
    const field = h('input', { type: 'text', inputmode: 'numeric', 'aria-label': 'number for this row' }), put = () => { const n = parseInt(field.value, 10); if (!(n >= 0 && n <= 65535)) { readout.textContent = 'A row can hold a number from 0 to 65,535.'; return; } m.writeRow(row, n); field.blur(); show(); };
    field.addEventListener('keydown', e => { if (e.key === 'Enter') put(); });
    const rs = stepper('row', () => row, v => { row = v; show(); }, 240, 255);
    const check = () => { if (goals.all()) ctx.done(); };
    const ed = Editor({ label: 'program that slides a dot', onEdit: (a, t) => { ctx.keep(t); if (a.ok && running) begin(); } });
    const begin = () => { const a = ed.asm(); if (!a.ok) return; running = true; seen = []; E.load(a); run.textContent = 'Stop'; };
    const run = h('button', { type: 'button', class: 'press', text: 'Run', onclick: () => { if (running) { running = false; run.textContent = 'Run'; E.load(Assembler.assemble('stop')); show(); } else begin(); } });
    host.append(h('div', { class: 'board paint' }, h('div', { class: 'screenbox' }, scr.el), readout, h('div', { class: 'controls' }, rs.el, h('span', { class: 'typed' }, field, h('button', { type: 'button', text: 'Put it in', onclick: put })), h('button', { type: 'button', text: 'Clear', onclick: () => { for (let r = 240; r < 256; r++) m.writeRow(r, 0); show(); } })), ed.el, ed.problems, h('div', { class: 'controls' }, run, h('button', { type: 'button', text: 'Undo all my changes', onclick: () => { ed.set(Programs.SLIDE); ctx.keep(null); if (running) begin(); } }))));
    ctx.side.append(h('p', { class: 'ask', text: 'Tap or draw on the screen, then work down this list.' }), goals.el, h('p', { text: 'The leftmost dot of a row is worth 32,768. Each dot to its right is worth half as much, down to 1.' }), h('p', { text: 'The program under the screen slides a dot along row 250. “Wait” makes the machine rest until the next beat. There are 60 beats a second. In its last line the row named dot is drawn as a picture: # is on and . is off.' }), Reference());
    ed.set(ctx.saved() || Programs.SLIDE); show();
    E.onTick = () => { if (!running) return; const v = m.row(250); if (v && v !== seen[seen.length - 1]) { seen.push(v); const n = seen.length; if (n > 4 && [1, 2, 3].every(i => seen[n - i] === seen[n - i - 1] * 2)) { goals.set(2, true); check(); } if (n > 40) seen.shift(); } };
    return { frame() { scr.frame(); if (running) { const s = m.state(); ed.mark(s.turn ? s.place + 255 & 255 : s.place, false); } }, leave() { E.onTick = null; } };
  }

  window.Panels = { h, Goals, count, memory, processor, names, screen: screenPanel, Editor, Watch, Registers, Reference, ScreenView, CpuView, lamps, stepper };
})();
