/* Atlas of nowhere: the pages of the book beside the map.
   Everything written here is read out of the world: a name's parts, who held a
   town and when, how many people lived there, which events touched it. */
(function (root) {
  const factory = function stories(A) {
    'use strict';
    const { nameAt, commas, about, TITLE, WORK, title, full } = A.chronicle, W = A.when;

    function h(tag, at, ...kids) {
      const e = document.createElement(tag); for (const k in at || {}) { const v = at[k]; if (v === undefined || v === null || v === false) continue; if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); }
      const put = (c) => { if (c === null || c === undefined || c === false || c === '') return; if (Array.isArray(c)) c.forEach(put); else e.append(c); }; put(kids); return e;
    }
    const list = (a) => a.flatMap((x, i) => (i === 0 ? [x] : i === a.length - 1 ? [' and ', x] : [', ', x]));
    const miles = (n) => (n < 20 ? String(Math.max(1, Math.round(n))) : commas(Math.round(n / 5) * 5)) + (Math.round(n) === 1 ? ' mile' : ' miles');
    const NICE = { iron: 'iron', tin: 'tin', copper: 'copper', silver: 'silver', gold: 'gold', salt: 'salt' };
    const HOW = { old: 'of old age', fever: 'of a fever', chill: 'of a chill', fall: 'in a fall', stairs: 'on the stairs', horse: 'thrown by a horse', feast: 'after a feast', murder: 'by murder', battle: 'in battle', plague: 'of plague', rope: 'by the rope' };
    const COUNTRY = { wood: 'wood', desert: 'desert', steppe: 'dry grassland', heath: 'moorland', marsh: 'marsh' };
    const GROUND = ['sea', 'lake', 'snow', 'tundra', 'pine forest', 'broadleaf wood', 'meadow', 'moor', 'marsh', 'dry grassland', 'desert', 'scrub', 'savanna', 'jungle'];

    /* api: { open(kind, id), go(event), year(), redraw() } */
    function make(w, api) {
      const H = w.history, X = w.mesh.x, Y = w.mesh.y, by = {};
      H.events.forEach((e) => { const seen = {}; e.refs.forEach((r) => { const k = r.k + r.id; if (seen[k] || r.k === 'event') return; seen[k] = 1; (by[k] = by[k] || []).push(e.id); }); });
      const link = (k, id, text) => h('a', { class: 'ref', href: '#', onclick: (ev) => { ev.preventDefault(); ev.stopPropagation(); api.open(k, id); } }, text), jump = (id, text) => h('a', { class: 'ref', href: '#', onclick: (ev) => { ev.preventDefault(); ev.stopPropagation(); api.go(id); } }, text);
      const town = (t, y) => link('town', t.id, nameAt(t, y === undefined ? api.year() : y).text);
      const realm = (R, long) => link('realm', R.id, long === false ? R.name.text : 'the ' + R.long), person = (p) => link('person', p.id, full(p));
      const place = (f) => link('place', f.id, f.label), people = (p) => link('people', p.id, p.name.text), war = (q) => link('war', q.id, q.name);
      const quote = (s) => '\u201c' + s + '\u201d';

      function sentence(parts) { return parts.map((p) => (typeof p === 'string' ? p : p.k === 'event' ? jump(p.id, p.s) : link(p.k, p.id, p.s))); }
      const brief = (e) => { const s = e.parts.map((p) => (typeof p === 'string' ? p : p.s)).join(''), m = s.match(/^.{18,}?[.?!](?= |$)/); return m ? m[0] : s; };

      /* one line of the chronicle */
      function entry(e, cls) {
        let more = null; const box = h('div', { class: 'text' }, sentence(e.parts)), causes = e.causes.filter((c) => H.events[c] && c !== e.id);
        if (e.why || causes.length) {
          const b = h('button', { class: 'why', type: 'button', 'aria-expanded': 'false', 'aria-label': 'Why did this happen?', onclick: (ev) => {
            ev.stopPropagation(); if (more) { more.remove(); more = null; b.setAttribute('aria-expanded', 'false'); return; }
            more = h('div', { class: 'because' }, e.why && h('p', {}, e.why), causes.slice(0, 4).map((c) => { const q = H.events[c]; return h('p', {}, jump(q.id, String(q.year)), ' ', brief(q)); })); box.append(more); b.setAttribute('aria-expanded', 'true');
          } }, 'Why?'); box.append(' ', b);
        }
        const li = h('li', { class: 'entry' + (e.w > 2 ? ' big' : '') + (cls ? ' ' + cls : ''), 'data-id': e.id }, h('button', { class: 'when', type: 'button', 'aria-label': 'Go to year ' + e.year, onclick: (ev) => { ev.stopPropagation(); api.go(e.id); } }, String(e.year)), box);
        li.addEventListener('click', (ev) => { if (ev.target.closest('button,a') || String(getSelection())) return; api.go(e.id); }); return li;
      }
      const events = (key, title, limit) => { const a = by[key] || []; if (!a.length) return null; const L = h('ul', { class: 'log' }); const show = (n) => { L.textContent = ''; a.slice(0, n).forEach((i) => L.append(entry(H.events[i]))); if (n < a.length) L.append(h('li', {}, h('button', { class: 'back', type: 'button', onclick: () => show(a.length) }, `Show all ${a.length}`))); }; show(a.length > (limit || 40) + 8 ? limit || 40 : a.length); return [h('h3', {}, title), L]; };

      /* what a name is made of */
      function roots(n) {
        const P = w.peoples[n.tongue]; if (!P || !n.keys.length) return null; const T = P.tongue;
        return [h('h3', {}, 'The name'), h('p', {}, h('b', {}, n.text), ' is ', people(P), ' for ', quote(n.gloss), '. The parts, before the sounds ran together:'),
          h('ul', { class: 'roots' }, (T.headFirst ? n.keys.slice().reverse() : n.keys).map((k) => h('li', {}, h('b', {}, T.words[k]), ' ' + k)))];
      }
      const head = (name, gloss, pic) => h('div', { class: 'title' }, pic, h('div', {}, h('h2', {}, name), gloss && h('p', { class: 'gloss' }, gloss)));
      const shield = (R) => { const c = h('canvas', { width: 156, height: 186, 'aria-hidden': 'true' }), g = c.getContext('2d'); A.paint.arms(g, R, 6, 6, 143); return c; };

      const stands = { mouth: (s) => { const r = w.rivers[s.river]; return r && r.feature !== undefined ? ['at the mouth of ', place(w.features[r.feature])] : ['at a river mouth']; }, ford: (s) => { const r = w.rivers[s.river]; return r && r.feature !== undefined ? ['at a ford on ', place(w.features[r.feature])] : ['at a ford']; }, meeting: () => ['where two rivers meet'], harbour: () => ['on a natural harbour'], lake: (s) => { const f = w.features.find((q) => q.kind === 'lake' && q.lake === s.lake); return f ? ['on the shore of ', place(f)] : ['by a lake']; }, cape: (s) => ['behind ', place(w.features[s.feature])], pass: () => ['in a pass through the hills'], mine: (s) => { const d = w.deposits[s.deposit]; return d ? ['near ' + NICE[d.kind] + ' in the ground'] : null; }, hill: () => ['on a hill'], well: () => ['at a well in dry country'], wood: () => ['at the edge of a wood'], field: () => ['on good farmland'], island: () => ['on an island'], strand: () => ['on an open beach'] };

      /* people through the years, with the realms that held the town as a strip below */
      function graph(t) {
        const n = t.hist.length, W0 = 400, H0 = 92, top = Math.max(...t.hist, 100) * 1.08, x = (y) => y / 1000 * W0, yy = (p) => 70 - p / top * 62; let d = `M${x(t.founded)},70`; for (let i = 0; i < n; i++) d += `L${x(Math.min(1000, t.founded + i * 5)).toFixed(1)},${yy(t.hist[i]).toFixed(1)}`; d += `L${x(t.end === null ? 1000 : t.end)},70Z`;
        const S = 'http://www.w3.org/2000/svg', svg = document.createElementNS(S, 'svg'), add = (tag, a) => { const e = document.createElementNS(S, tag); for (const k in a) e.setAttribute(k, a[k]); svg.append(e); return e; };
        svg.setAttribute('viewBox', `0 0 ${W0} ${H0}`); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('class', 'graph'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', `People in ${nameAt(t, 1000).text} from year ${t.founded} to ${t.end === null ? 1000 : t.end}. The most was ${commas(t.peak)}.`);
        add('rect', { x: 0, y: 70, width: W0, height: 1.2, fill: '#14263b' }); add('path', { d, fill: '#7fb3bd' });
        t.realmLog.forEach(([y, r], i) => { if (r < 0) return; const e = i + 1 < t.realmLog.length ? t.realmLog[i + 1][0] : t.end === null ? 1000 : t.end; const b = add('rect', { x: x(y), y: 74, width: Math.max(1, x(e) - x(y)), height: 12, fill: A.art.HUES[H.realms[r].hue % 9][0], stroke: '#14263b', 'stroke-width': 0.7, 'vector-effect': 'non-scaling-stroke' }); const q = document.createElementNS(S, 'title'); q.textContent = `${H.realms[r].long}, ${y} to ${e}`; b.append(q); });
        const now = add('line', { x1: 0, x2: 0, y1: 2, y2: 90, stroke: '#bf351d', 'stroke-width': 2, 'vector-effect': 'non-scaling-stroke' }); const set = () => { const v = x(api.year()); now.setAttribute('x1', v); now.setAttribute('x2', v); }; set(); svg.follow = set; svg.setAttribute('data-follow', ''); return svg;
      }

      const PAGE = {
        town(id) {
          const t = H.towns[id], y = api.year(), n = nameAt(t, y), on = W.alive(t, y), p = W.pop(t, y), R = W.realmOf(t, y), P = w.peoples[t.people], par = t.parent !== null && t.parent !== undefined ? H.towns[t.parent] : null, out = [head(n.text, quote(n.gloss))];
          if (y < t.founded) out.push(h('p', {}, `In ${y} there is nothing here yet. It is founded in `, h('a', { class: 'ref', href: '#', onclick: (ev) => { ev.preventDefault(); api.year(t.founded); } }, String(t.founded)), '.'));
          else if (!on) out.push(h('p', {}, `Nobody lives here in ${y}. The last people left in ${t.end}.`));
          else out.push(h('p', {}, `A ${W.RANK[W.rank(p)]} of about ${about(p)} people in ${y}. `, R >= 0 ? (W.capital(H.realms[R], y) === id ? ['It is the capital of ', realm(H.realms[R]), '.'] : ['It belongs to ', realm(H.realms[R]), '.']) : 'It belongs to nobody but itself.'));
          if (on && !W.reached(w, y).has(id)) out.push(h('p', {}, `In ${y} no road or ship joined it to the oldest towns. It lay across the water from them, and nobody had made the crossing regular.`));
          const K = Object.keys(t.sites).map((k) => stands[k] && stands[k](t.sites[k])).filter(Boolean), f = t.by !== null && t.by !== undefined && t.by >= 0 ? H.persons[t.by] : null;
          out.push(h('p', {}, `Founded in ${t.founded}`, f && [' by ', person(f)], par && [', from ', town(par, t.founded)], '. ', K.length ? ['It stands ', list(K.slice(0, 3)), '.'] : ''));
          out.push(h('h3', {}, 'How many lived here, and under whom'), graph(t)); out.push(h('p', {}, `The most it ever held was about ${about(t.peak)}.`));
          out.push(roots(n)); if (t.names.length > 1) out.push(h('p', {}, 'Other names: ', list(t.names.filter((q) => q !== n).map((q) => `${q.text}, ${quote(q.gloss)}, from ${q.year}`)), '.'));
          const wk = t.works.filter((q) => q.year); if (wk.length) out.push(h('h3', {}, 'Built here'), h('ul', { class: 'plain' }, wk.map((q) => h('li', {}, `${q.year} `, WORK[q.kind].charAt(0).toUpperCase() + WORK[q.kind].slice(1), q.by >= 0 && q.by !== undefined ? [' by ', person(H.persons[q.by])] : '', q.end ? `, gone by ${q.end}` : ''))));
          const L = t.links.map((l) => { const r = (l.kind === 'road' ? H.roads : H.lanes)[l.id]; return r && W.open(r, y) ? { l, r } : null; }).filter(Boolean), len = (r) => { let s = 0; for (let i = 1; i < r.cells.length; i++) s += Math.sqrt((X[r.cells[i]] - X[r.cells[i - 1]]) ** 2 + (Y[r.cells[i]] - Y[r.cells[i - 1]]) ** 2); return s / 2; };
          if (L.length) out.push(h('h3', {}, `Ways out of town in ${y}`), h('ul', { class: 'plain' }, L.map((q) => ({ ...q, d: len(q.r) })).sort((a, b) => a.d - b.d).map((q) => h('li', {}, town(H.towns[q.l.to]), h('span', { class: 'n' }, ` ${miles(q.d)} by ${q.l.kind === 'road' ? 'road' : 'sea'}`)))));
          out.push(events('town' + id, 'What happened here')); return out;
        },
        realm(id) {
          const R = H.realms[id], y = api.year(), on = R.founded <= y && (R.end === null || R.end > y), out = [head('The ' + R.long, quote(R.name.gloss), shield(R))], T = H.towns.filter((t) => W.realmOf(t, y) === id), cap = W.capital(R, on ? y : R.founded), P = w.peoples[R.people];
          const END = { conquest: 'conquered', union: 'joined to another realm', empty: 'emptied' };
          out.push(h('p', {}, `Founded in ${R.founded} at `, town(H.towns[R.capitals[0][1]], R.founded), ' by the ', people(P), '. ', R.end === null ? 'It still stood in the year 1000.' : `It ended in ${R.end}${END[R.endWhy] ? ', ' + END[R.endWhy] : ''}.`));
          if (on) { const q = W.ruler(R, y), s = T.reduce((a, t) => a + W.pop(t, y), 0); out.push(h('p', {}, `In ${y} it had ${T.length === 1 ? 'one town' : T.length + ' towns'} and about ${about(s)} people, ruled from `, town(H.towns[cap]), q ? [' by ', title(R, H.persons[q.p]) + ' ', person(H.persons[q.p])] : '', '.')); if (T.length > 1) out.push(h('p', {}, 'Its towns: ', list(T.sort((a, b) => W.pop(b, y) - W.pop(a, y)).slice(0, 14).map((t) => town(t))), T.length > 14 ? ` and ${T.length - 14} more` : '', '.')); }
          out.push(roots(R.name)); if (R.capitals.length > 1) out.push(h('p', {}, 'It was ruled from ', list(R.capitals.map(([yr, t]) => h('span', {}, town(H.towns[t], yr), ` from ${yr}`))), '.'));
          out.push(h('h3', {}, 'Who ruled it'), h('ul', { class: 'plain' }, R.rulers.map((q) => { const p = H.persons[q.p], to = q.to === null || q.to === undefined ? (p.died || 1000) : q.to; return h('li', {}, h('span', { class: 'n' }, `${q.from} to ${to} `), title(R, p) + ' ', person(p), p.epithet ? ' ' + p.epithet : '', q.child ? h('span', { class: 'n' }, ', a child at first') : ''); })));
          const ws = H.wars.filter((q) => q.a === id || q.b === id); if (ws.length) out.push(h('h3', {}, 'Its wars'), h('ul', { class: 'plain' }, ws.map((q) => h('li', {}, h('span', { class: 'n' }, `${q.from} `), war(q), ' against ', realm(H.realms[q.a === id ? q.b : q.a], false), q.winner === id ? ', won' : q.winner >= 0 && q.winner !== null && q.winner !== undefined ? ', lost' : ', no winner'))));
          out.push(events('realm' + id, 'Its history', 30)); return out;
        },
        person(id) {
          const p = H.persons[id], out = [head(full(p) + (p.epithet ? ' ' + p.epithet : ''))], R = H.realms.filter((q) => q.rulers.some((z) => z.p === id)), par = p.parent !== undefined && p.parent !== null && p.parent >= 0 ? H.persons[p.parent] : null, he = p.sex === 'f' ? 'She' : 'He';
          const ROLE = { founder: 'a founder of towns', prospector: 'a finder of ore', physician: 'a physician', engineer: 'an engineer', general: 'a general', navigator: 'a navigator', rebel: 'a rebel', mapper: 'a map-maker', prophet: 'a prophet', poet: 'a poet', pirate: 'a pirate', historian: 'a historian', counter: 'the one who counted the island', heir: 'an heir' };
          out.push(h('p', {}, `Born in ${p.born}${p.home >= 0 && H.towns[p.home] ? '' : ''}, `, p.died === null || p.died > 1000 ? 'and alive in the year 1000' : `died in ${p.died}${p.how && HOW[p.how] ? ' ' + HOW[p.how] : ''}, aged ${p.died - p.born}`, '. ', R.length ? '' : ROLE[p.role] ? `Remembered as ${ROLE[p.role]}.` : ''));
          for (const q of R) for (const z of q.rulers.filter((k) => k.p === id)) out.push(h('p', {}, `${title(q, p)} of `, realm(q), ` from ${z.from} to ${z.to === null || z.to === undefined ? Math.min(1000, p.died || 1000) : z.to}${z.child ? ', and crowned as a child' : ''}.`));
          if (par) out.push(h('p', {}, `${he} was the child of `, person(par), '.')); const kids = p.kids ? p.kids.filter((k) => k.id >= 0).map((k) => person(H.persons[k.id])) : []; if (kids.length) out.push(h('p', {}, kids.length > 1 ? 'Children on record: ' : 'Child on record: ', list(kids), '.'));
          if (p.traits && p.traits.length) out.push(h('p', {}, `People said ${he.toLowerCase()} was ${list(p.traits).join('')}.`)); out.push(events('person' + id, 'In the chronicle')); return out;
        },
        war(id) {
          const q = H.wars[id], a = H.realms[q.a], b = H.realms[q.b], out = [head(q.name.charAt(0).toUpperCase() + q.name.slice(1), `${q.from} to ${q.end === null ? 1000 : q.end}`)];
          out.push(h('p', {}, 'Begun by ', realm(a), ' against ', realm(b), '. ', q.winner !== null && q.winner !== undefined && q.winner >= 0 ? ['Won by ', realm(H.realms[q.winner]), '. '] : 'Nobody won it. ', `About ${about(q.dead)} people were killed.`));
          if (q.took.length) out.push(h('p', {}, 'Towns that changed hands: ', list([...new Set(q.took)].map((t) => town(H.towns[t], q.from))), '.')); if (q.back && q.back.length) out.push(h('p', {}, 'Given back at the peace: ', list([...new Set(q.back)].map((t) => town(H.towns[t], q.from))), '.'));
          out.push(events('war' + id, 'How it went')); return out;
        },
        place(id) {
          const f = w.features[id], P = w.peoples[f.people], out = [head(f.label, quote(f.name.gloss))], c = f.cell, near = (cells, d) => { const S = new Set(cells); const m = w.mesh; for (let k = 0; k < d; k++) for (const i of [...S]) for (let e = m.off[i]; e < m.off[i + 1]; e++) S.add(m.nbr[e]); return H.towns.filter((t) => S.has(t.cell)); }, sq = (cells) => cells.length * w.mesh.step * w.mesh.rowH * 0.25, y = api.year();
          if (f.kind === 'river') { const v = w.rivers[f.river], inn = w.rivers.filter((q) => q.into === v.id && q.end === 'river' && q.feature !== undefined).map((q) => place(w.features[q.feature])), mouth = v.cells[v.cells.length - 2] >= 0 ? v.cells[v.cells.length - 2] : v.cells[0], to = v.end === 'river' ? w.rivers[v.into] : null, lk = v.end === 'lake' ? w.features.find((q) => q.kind === 'lake' && q.lake === w.lakeOf[v.mouth]) : null;
            out.push(h('p', {}, `It runs ${miles(v.len / 2)} from a spring ${commas(Math.round(w.surf[v.spring] / 10) * 10)} metres up to `, to ? (to.feature !== undefined ? place(w.features[to.feature]) : 'a larger river') : lk ? place(lk) : v.end === 'lake' ? 'a lake' : 'the sea', `, and gathers the rain of about ${commas(Math.max(10, Math.round(w.drain[mouth] * 0.25 / 10) * 10))} square miles.`)); if (inn.length) out.push(h('p', {}, 'Streams that join it: ', list(inn), '.'));
            const T = near(v.cells.filter((i) => i >= 0), 1).filter((t) => W.alive(t, y)); if (T.length) out.push(h('p', {}, `Towns on its banks in ${y}: `, list(T.map((t) => town(t))), '.')); }
          else if (f.kind === 'range' || f.kind === 'peak') { out.push(h('p', {}, f.kind === 'peak' ? `${commas(f.high)} metres high${f.fire ? ', and a volcano' : ''}.` : `A range about ${miles(f.spine ? f.spine.len / 2 : 20)} long. Its highest point is ${commas(f.high)} metres.`)); }
          else if (f.kind === 'pass') out.push(h('p', {}, `A road crosses the high ground here, ${commas(f.high || Math.round(w.surf[c]))} metres up.`));
          else if (f.kind === 'lake') { const l = w.lakes[f.lake]; out.push(h('p', {}, `About ${commas(Math.max(1, Math.round(sq(f.cells))))} square miles of water, ${commas(Math.round(l.level))} metres above the sea. ${l.closed ? 'No river leaves it, so it is salt.' : 'A river runs out of it, so it is fresh.'}`)); }
          else if (f.kind === 'sea') out.push(h('p', {}, 'Open water. ', h('span', {}, `The nearest land is ${miles(f.room / 2)} from the middle of the name.`)));
          else if (f.kind === 'island') { out.push(h('p', {}, `An island of about ${commas(Math.round(sq(f.cells)))} square miles.`)); const T = H.towns.filter((t) => t.land === f.land && W.alive(t, y)); out.push(h('p', {}, T.length ? [`Lived on in ${y} at `, list(T.map((t) => town(t))), '.'] : `Nobody lived there in ${y}.`)); }
          else if (COUNTRY[f.kind]) { let r = 0, t = 0; for (const i of f.cells) { r += w.rain[i]; t += w.temp[i]; } r /= f.cells.length; t /= f.cells.length; out.push(h('p', {}, `About ${commas(Math.round(sq(f.cells) / 10) * 10)} square miles of ${COUNTRY[f.kind]}. It gets ${commas(Math.round(r / 10) * 10)} mm of rain a year, and the average over the year is ${Math.round(t)} \u00b0C.`)); }
          else if (f.kind === 'bay' || f.kind === 'gulf') { const T = near(f.cells, 2).filter((t) => W.alive(t, y)); out.push(h('p', {}, 'Water with land on most sides of it. ', T.length ? [`Towns on its shore in ${y}: `, list(T.map((t) => town(t))), '.'] : `No town stood on its shore in ${y}.`)); }
          else if (f.kind === 'cape') out.push(h('p', {}, 'A point of land with the sea on most sides of it.')); else if (f.kind === 'strait') out.push(h('p', {}, 'Narrow water between two shores.'));
          out.push(h('p', {}, 'Named by the ', people(P), '.'), roots(f.name)); out.push(events('place' + id, 'What happened here')); return out;
        },
        people(id) {
          const P = w.peoples[id], T = P.tongue, kin = w.peoples.filter((q) => q.tongue.family === T.family), other = w.peoples.filter((q) => q.tongue.family !== T.family), cols = [P, ...kin.filter((q) => q !== P), ...other], y = api.year(), mine = H.towns.filter((t) => t.people === id && W.alive(t, y)), first = H.towns[P.town], out = [head('The ' + P.name.text, quote(P.name.gloss))];
          out.push(h('p', {}, `They came ${P.way === 'sea' ? 'by sea' : 'to this shore'} in the year ${P.arrive} and founded `, town(first, P.arrive), '. ', mine.length ? `In ${y} there were ${mine.length} towns founded by them.` : ''));
          out.push(h('h3', {}, 'Their language')); out.push(h('p', {}, kin.length > 1 ? ['It is a sister of the language of the ', list(kin.filter((q) => q !== P).map(people)), '. Both grew out of one older language and drifted apart as the sounds changed:'] : 'No other people on the map speaks a related language. It has drifted from its older form:'));
          out.push(h('ul', { class: 'plain' }, T.rules.map((k) => h('li', {}, A.tongue.CHANGES[k].say.replace(/^./, (c) => c.toUpperCase()) + '.')))); out.push(h('p', {}, T.headFirst ? 'The describing word comes last, so \u201ccold river\u201d is said \u201criver cold\u201d.' : 'The describing word comes first, as in \u201ccold river\u201d.'));
          out.push(h('h3', {}, 'The same words across the map'), h('table', { class: 'words' }, h('thead', {}, h('tr', {}, h('th', {}, ''), cols.slice(0, 4).map((q) => h('th', {}, q === P ? q.name.text : link('people', q.id, q.name.text))))), h('tbody', {}, ['river', 'sea', 'mountain', 'wood', 'cold', 'white', 'wolf', 'home', 'mouth', 'land'].map((k) => h('tr', {}, h('td', {}, k), cols.slice(0, 4).map((q) => h('td', {}, q.tongue.words[k])))))));
          out.push(h('h3', {}, 'Named by them'), h('p', {}, list(w.features.filter((f) => f.name.tongue === id && !f.nameless).slice(0, 14).map((f) => h('span', {}, place(f), ` (${f.name.gloss.toLowerCase()})`))), '.')); return out;
        }
      };
      const where = (k, id) => { if (k === 'town') return H.towns[id]; if (k === 'place') return w.features[id]; if (k === 'realm') { const R = H.realms[id], c = W.capital(R, api.year()); return H.towns[c >= 0 ? c : R.capitals[0][1]]; } if (k === 'war') return H.events[H.wars[id].ev]; if (k === 'people') return H.towns[w.peoples[id].town]; return null; };
      return { page: (k, id) => PAGE[k](id), entry, where, by, ground: (c) => GROUND[w.biome[c]], h };
    }

    A.stories = { make, h, miles };
  };
  (root.ATLAS_PARTS = root.ATLAS_PARTS || []).push(factory);
  factory(root.ATLAS = root.ATLAS || {});
  if (typeof module !== 'undefined') module.exports = root.ATLAS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
