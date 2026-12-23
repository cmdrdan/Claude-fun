/* assembler.js: turns instructions with names into the numbers the machine reads, and back. */
(function () {
  'use strict';

  // name, number, what may follow it, what it does in plain words
  const LIST = [
    { name: 'stop', takes: 'nothing', says: 'stop the machine' },
    { name: 'get', takes: 'value', says: 'put {v} in the hand' },
    { name: 'put', takes: 'row', says: 'copy the hand into {r}' },
    { name: 'add', takes: 'value', says: 'add {v} to the hand' },
    { name: 'sub', takes: 'value', says: 'take {v} away from the hand' },
    { name: 'and', takes: 'value', says: 'keep only the dots that are on in both the hand and {v}' },
    { name: 'or', takes: 'value', says: 'turn on the dots that are on in the hand or in {v}' },
    { name: 'xor', takes: 'value', says: 'flip the dots of the hand that are on in {v}' },
    { name: 'left', takes: 'nothing', says: 'move every dot in the hand one place left' },
    { name: 'right', takes: 'nothing', says: 'move every dot in the hand one place right' },
    { name: 'jump', takes: 'target', says: 'carry on from {r}' },
    { name: 'jumpzero', takes: 'target', says: 'if the hand is 0, carry on from {r}' },
    { name: 'jumpminus', takes: 'target', says: 'if the leftmost dot of the hand is on, carry on from {r}' },
    { name: 'point', takes: 'value', says: 'aim the finger at row {v}' },
    { name: 'wait', takes: 'nothing', says: 'rest until the next beat' }
  ];
  const OP = {}; LIST.forEach((o, i) => { o.op = i; OP[o.name] = o; });
  const THERE = 1 << 11, NUMBER = 1 << 10;
  const BUILT_IN = { sound: 238, buttons: 239, screen: 240 };
  const FREE = 238;       // rows a program may use
  const WORDS = new Set(['there', 'where', 'row']);

  // how many letters you would have to change to get from a to b
  function distance(a, b) {
    const d = [];
    for (let i = 0; i <= a.length; i++) { d[i] = [i]; for (let j = 1; j <= b.length; j++) d[i][j] = i === 0 ? j : Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); }
    for (let i = 1; i < a.length; i++) if (a.length === b.length && a[i] === b[i - 1] && a[i - 1] === b[i] && a.slice(0, i - 1) + a.slice(i + 1) === b.slice(0, i - 1) + b.slice(i + 1)) return 1;
    return d[a.length][b.length];
  }
  function nearest(word, options) {
    let best = null, score = Math.max(1, Math.floor(word.length / 3)) + 0.5;
    options.forEach(o => { const d = distance(word, o); if (d < score) { score = d; best = o; } });
    return best;
  }

  const isNumber = s => /^-?\d+$/.test(s);
  const isPicture = s => /^[.#]{2,}$/.test(s);
  function picture(s) { let n = 0; for (const ch of s) n = n * 2 + (ch === '#' ? 1 : 0); return n; }

  function assemble(text) {
    const errors = [], items = [], names = Object.assign(Object.create(null), BUILT_IN), nameLine = {};
    const fail = (line, message) => { if (!errors.some(e => e.line === line)) errors.push({ line, message }); };
    const lines = String(text).split(/\r?\n/);
    let row = 0;

    // First time through: note where each name lands.
    lines.forEach((raw, i) => {
      let s = raw.replace(/;.*$/, '').trim();
      if (!s) return;
      for (let m; (m = /^([^\s:]+)\s*:\s*/.exec(s));) {
        const name = m[1].toLowerCase();
        s = s.slice(m[0].length);
        if (!/^[a-z][a-z0-9_-]*$/.test(name)) fail(i, 'A name starts with a letter and has only letters and digits. “' + m[1] + '” does not.');
        else if (OP[name] || WORDS.has(name)) fail(i, '“' + name + '” already means something to the machine. Pick another name for this row.');
        else if (name in BUILT_IN) fail(i, '“' + name + '” is already the name of row ' + BUILT_IN[name] + '. Pick another name for this row.');
        else if (nameLine[name] !== undefined) fail(i, 'Two rows are both named “' + name + '”. The first is on line ' + (nameLine[name] + 1) + '.');
        else { names[name] = row; nameLine[name] = i; }
      }
      if (!s) return;
      const words = s.split(/[\s,]+/).filter(Boolean);
      if (words.every(w => isNumber(w) || isPicture(w))) words.forEach(w => { items.push({ line: i, row: row++, data: w }); });
      else items.push({ line: i, row: row++, words });
    });

    // Second time: every name is known, so every instruction can be turned into its number.
    const rows = new Array(256).fill(0), map = [];
    const known = Object.keys(names);
    const unknownName = (line, w) => {
      const near = nearest(w, known);
      fail(line, 'No row is named “' + w + '”.' + (near ? ' Did you mean “' + near + '”?' : ' To make one, add a line like “' + (/^[a-z][a-z0-9_-]*$/.test(w) ? w : 'total') + ': 0”.'));
    };
    items.forEach(it => {
      let word = 0;
      if (it.data !== undefined) {
        if (isPicture(it.data)) {
          if (it.data.length !== 16) fail(it.line, 'A picture of a row needs 16 marks. This one has ' + it.data.length + '.');
          else word = picture(it.data);
        } else {
          const n = +it.data;
          if (n > 65535 || n < -32768) fail(it.line, 'A row holds 16 digits in twos, so ' + it.data + ' will not fit. The largest number is 65535.');
          word = n & 65535;
        }
      } else {
        const w = it.words.map(x => x.toLowerCase()), op = OP[w[0]];
        if (!op) {
          const near = nearest(w[0], LIST.map(o => o.name));
          if (names[w[0]] !== undefined && w.length === 1) fail(it.line, '“' + w[0] + '” is the name of a row, not an instruction. Did you mean “get ' + w[0] + '”?');
          else fail(it.line, 'The machine has no instruction “' + it.words[0] + '”.' + (near ? ' Did you mean “' + near + '”?' : ''));
        } else word = op.op << 12 | operand(it, op, w.slice(1));
      }
      if (it.row < 256) rows[it.row] = word;
      map.push({ line: it.line, row: it.row, word, data: it.data !== undefined });
    });

    function operand(it, op, rest) {
      const L = it.line;
      if (op.takes === 'nothing') {
        if (rest.length) fail(L, '“' + op.name + '” needs nothing after it. Take “' + rest.join(' ') + '” away.');
        return 0;
      }
      if (!rest.length) {
        fail(L, op.takes === 'target' ? '“' + op.name + '” needs to know where to go: the name of a row.' : op.takes === 'row' ? '“put” needs to know where: the name of a row, or “there”.' : '“' + op.name + '” needs something after it: a number, or the name of a row.');
        return 0;
      }
      const a = rest[0];
      const more = n => { if (rest.length > n) fail(L, 'One thing at a time: “' + op.name + ' ' + rest.slice(0, n).join(' ') + '” is enough. If the rest is a note, put ; in front of it.'); };
      if (a === 'there') { more(1); return THERE; }
      if (a === 'row') {
        more(2);
        if (!isNumber(rest[1] || '') || +rest[1] < 0 || +rest[1] > 255) { fail(L, 'After “row” comes a number from 0 to 255.'); return 0; }
        return +rest[1];
      }
      if (a === 'where') {
        more(2);
        if (op.takes !== 'value') { fail(L, '“where” gives a row’s number. “' + op.name + '” wants the name itself: “' + op.name + ' ' + (rest[1] || 'name') + '”.'); return 0; }
        if (!rest[1]) { fail(L, 'After “where” comes the name of a row.'); return 0; }
        if (names[rest[1]] === undefined) { unknownName(L, rest[1]); return 0; }
        return NUMBER | (names[rest[1]] & 255);
      }
      if (isNumber(a) || isPicture(a)) {
        more(1);
        const n = isPicture(a) ? picture(a) : +a;
        if (op.takes === 'row') { fail(L, '“put” copies the hand into a row, so it needs a name. ' + a + ' is a number.'); return 0; }
        if (op.takes === 'target') { fail(L, '“' + op.name + '” needs the name of a row to go to, not a number.'); return 0; }
        if (n < 0) { fail(L, 'An instruction can carry a number from 0 to 255. ' + (op.name === 'add' ? 'To take away, use “sub ' + -n + '”.' : 'For ' + a + ', make a row such as “big: ' + a + '” and use its name.')); return 0; }
        if (n > 255) { fail(L, 'An instruction can carry a number up to 255. For ' + a + ', make a row such as “big: ' + a + '” and use its name.'); return 0; }
        return NUMBER | n;
      }
      more(1);
      if (names[a] === undefined) { unknownName(L, a); return 0; }
      return names[a] & 255;
    }

    if (row > FREE) fail(items.find(it => it.row === FREE).line, 'The program is too long. It needs ' + row + ' rows and ' + FREE + ' are free. The rest are the sound, the buttons and the screen.');
    errors.sort((a, b) => a.line - b.line);
    for (let r = FREE; r < 256; r++) rows[r] = 0;
    return { rows, map, names, used: row, errors, ok: errors.length === 0, lines };
  }

  /* One number back to words. names: row number -> name */
  function disassemble(word, names) {
    names = names || {};
    const op = LIST[word >> 12], low = word & 255, there = word & THERE, number = word & NUMBER, spare = word & 768;
    if (!op || spare || (there && number)) return String(word);
    if (op.takes === 'nothing') return word & 4095 ? String(word) : op.name;
    if (there) return low ? String(word) : op.name + ' there';
    if (number) return op.takes === 'value' ? op.name + ' ' + low : String(word);
    return op.name + ' ' + (names[low] || 'row ' + low);
  }

  /* What an instruction does, as a sentence. */
  function explain(word, names) {
    names = names || {};
    const op = LIST[word >> 12], low = word & 255;
    if (!op) return 'do nothing';
    const r = word & THERE ? 'the row the finger points at' : names[low] ? 'the row named ' + names[low] : 'row ' + low;
    const v = word & NUMBER ? 'the number ' + low : 'the number in ' + r;
    return op.says.replace('row {v}', word & NUMBER ? 'row ' + low : 'the row whose number is in ' + r).replace('{v}', v).replace('{r}', r);
  }

  const Assembler = { assemble, disassemble, explain, LIST, BUILT_IN, FREE, distance };
  if (typeof window !== 'undefined') window.Assembler = Assembler;
  if (typeof module !== 'undefined') module.exports = Assembler;
})();
