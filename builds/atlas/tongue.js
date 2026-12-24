/* Atlas of nowhere: the languages.
   A mother tongue is a sound inventory, syllable shapes and a set of roots with
   meanings. A daughter tongue is the mother tongue put through an ordered list of
   sound changes, so names in neighbouring lands sound like cousins. A name is two
   or three roots joined and worn down together. */
(function (root) {
  const factory = function tongue(A) {
    'use strict';
    const { rng } = A.core;

    /* every meaning the languages have a word for, with how it reads in a gloss */
    const MEAN = ('river mouth ford meeting harbour lake sea bay cape island strand hill mountain peak ridge pass valley spring wood field marsh heath plain well rock salt snow ice ' +
      'home fort market bridge tower mine shrine hearth gate folk land ' +
      'cold warm white black red green grey gold silver iron tin copper high low long broad deep old new first great little north south east west wind rain mist fire smoke sun dry bitter still swift twin three lost far ' +
      'wolf bear deer seal heron horse goat eagle salmon gull ox boar hare bee crane otter whale snake ' +
      'oak pine birch willow palm olive vine reed heather barley apple thorn').split(' ');

    const PROTO = [
      { name: 'flint', on: 'p t k b d g m n s h l r w y sk st br dr gr kr tr'.split(' '), co: 'k n r l s rn ld nd rk st t m'.split(' '), v: 'a a e i o u u ei au'.split(' '), sh: ['CVC', 'CVC', 'CVC', 'CV', 'VC'], pv: 'a o u e' },
      { name: 'rill', on: 'l r n m t k s f th v y w g d b'.split(' '), co: 'n l r s n th m'.split(' '), v: 'a e e i i o ia ai ie'.split(' '), sh: ['CV', 'CVC', 'CVCV', 'VC', 'CVC'], pv: 'a e i' },
      { name: 'crag', on: 'k g kh t d b m r l s sh n dr kr gl br'.split(' '), co: 'kh k g n r l m rt sh rg nn'.split(' '), v: 'a a o o u e i oa'.split(' '), sh: ['CVC', 'CVC', 'CVC', 'CVCV'], pv: 'a o i' },
      { name: 'still', on: 'k t p l m n s h v y r j'.split(' '), co: 'n l r s k t'.split(' '), v: 'a a e i i o u ae oe'.split(' '), sh: ['CVC', 'CV', 'CVC', 'CVCV', 'VC'], pv: 'a i u' },
      { name: 'ember', on: 'z k g b d t ch ts m n l r s sh h'.split(' '), co: 'r n rr z k sh l ts rd ng'.split(' '), v: 'a a e i o u ai'.split(' '), sh: ['CVC', 'CVCV', 'VCV', 'CVC', 'CV'], pv: 'a e o' },
      { name: 'wave', on: 'p t k m n l h w f v r'.split(' '), co: [], v: 'a a e i o u ai au oa'.split(' '), sh: ['CV', 'CV', 'CVCV', 'VCV', 'CVCV'], pv: 'a u o' },
      { name: 'dust', on: 'q k kh z s sh t d b f m n r l h j'.split(' '), co: 'r l m n b d q sh z f rd'.split(' '), v: 'a a a i i u aa u'.split(' '), sh: ['CVC', 'CVC', 'CVC', 'CV', 'CVCV'], pv: 'a i u' },
      { name: 'height', on: 'q k p t ch l ll n ny m s w y h'.split(' '), co: 'y n s q k r m'.split(' '), v: 'a a i i u u o'.split(' '), sh: ['CVC', 'CVC', 'CV', 'CVCV'], pv: 'a u i' },
      { name: 'birch', on: 'v z zh b d g k p t s sl zl m n r l st gr br dr ch vl'.split(' '), co: 'v n r l k sk st g d m zh ts'.split(' '), v: 'a e i o o u Y a e'.split(' '), sh: ['CVC', 'CVC', 'CVC', 'CV'], pv: 'o a e' },
      { name: 'bronze', on: 'p t k ph th kh s l r m n d g b str kl pr'.split(' '), co: 's n r l ks m nt'.split(' '), v: 'a e e i o o u eu ai aa'.split(' '), sh: ['CVC', 'CVCV', 'VC', 'CVC', 'VCV'], pv: 'o i a' }
    ];

    const VOW = new Set('a e i o u Y ae oe ue aa ee ii oo uu ei ai au ia ie oa eu ou uo ea'.split(' '));
    const isV = (t) => VOW.has(t);
    const STOP = new Set('p t k b d g q ch j ts'.split(' ')), LIQ = new Set('l r w y'.split(' ')), NAS = new Set('m n ng ny'.split(' '));
    const son = (t) => LIQ.has(t) || NAS.has(t) || t === 'rr' || t === 'll';

    /* sound changes. Each takes and returns a list of sounds. */
    const every = (w, fn) => { const o = []; for (let i = 0; i < w.length; i++) { const q = fn(w[i], w[i - 1], w[i + 1], i, w); if (q === null) continue; if (Array.isArray(q)) o.push(...q); else o.push(q === undefined ? w[i] : q); } return o; };
    const map = (o) => (t) => o[t];
    const front = (t) => t === 'i' || t === 'e' || t === 'ii' || t === 'ee' || t === 'ei' || t === 'ie' || t === 'ia';
    const syl = (w) => w.filter(isV).length;
    const CHANGES = {
      shift: { say: 'p, t and k softened to f, th and h', f: (w) => every(w, (t, a) => (a === 's' || (a && !isV(a) && !son(a)) ? undefined : { p: 'f', t: 'th', k: 'h' }[t])) },
      voice: { say: 'p, t and k became b, d and g between vowels', f: (w) => every(w, (t, a, b) => (a && b && isV(a) && isV(b) ? { p: 'b', t: 'd', k: 'g', s: 'z', f: 'v' }[t] : undefined)) },
      soften: { say: 'b and g wore down to v and y between vowels', f: (w) => every(w, (t, a, b) => (a && b && isV(a) && isV(b) ? { b: 'v', g: 'y', d: 'dh', m: 'v' }[t] : undefined)) },
      palatal: { say: 'k and g became ch and j before i and e', f: (w) => every(w, (t, a, b) => (b && front(b) ? { k: 'ch', g: 'j', q: 'ch', kh: 'sh' }[t] : undefined)) },
      hush: { say: 's became sh before i', f: (w) => every(w, (t, a, b) => (t === 's' && b && (b === 'i' || b === 'ii' || b === 'ia' || b === 'ie') ? 'sh' : undefined)) },
      clip: { say: 'short vowels at the end of a word were lost', f: (w) => (syl(w) > 1 && isV(w[w.length - 1]) && w[w.length - 1].length === 1 ? w.slice(0, -1) : w) },
      squeeze: { say: 'the middle vowel of long words dropped out', f: (w) => { const v = []; w.forEach((t, i) => { if (isV(t)) v.push(i); }); if (v.length < 3) return w; const k = v[1]; if (w[k].length > 1 || !w[k - 1] || !w[k + 1] || isV(w[k - 1]) || isV(w[k + 1])) return w; if (w[k - 2] && !isV(w[k - 2])) return w; if (w[k + 2] && !isV(w[k + 2])) return w; return w.filter((_, i) => i !== k); } },
      umlaut: { say: 'a, o and u moved forward when an i followed', f: (w) => { const o = w.slice(); for (let i = 0; i < w.length; i++) if (isV(w[i])) { let j = i + 1; while (j < w.length && !isV(w[j])) j++; if (j < w.length && j > i + 1 && (w[j][0] === 'i' || w[j] === 'Y')) { const q = { a: 'e', o: 'oe', u: 'ue', aa: 'ae', uu: 'ue', au: 'oe' }[w[i]]; if (q) o[i] = q; } } return o; } },
      harden: { say: 'b, d and g hardened at the end of a word', f: (w) => { const o = w.slice(), l = o.length - 1, q = { b: 'p', d: 't', g: 'k', z: 's', v: 'f', zh: 'sh' }[o[l]]; if (q) o[l] = q; return o; } },
      flatten: { say: 'ai and au flattened to e and o', f: (w) => every(w, map({ ai: 'e', au: 'o', ei: 'i', eu: 'u', oa: 'o' })) },
      break: { say: 'e and o broke into ie and uo in the first syllable', f: (w) => { const i = w.findIndex(isV); if (i < 0 || !w[i + 1]) return w; const q = { e: 'ie', o: 'uo' }[w[i]]; if (!q) return w; const o = w.slice(); o[i] = q; return o; } },
      raise: { say: 'o rose to u, and e to i, at the end of a word', f: (w) => { const o = w.slice(); for (let i = o.length - 1; i >= 0; i--) if (isV(o[i])) { const q = { o: 'u', e: 'i', oo: 'uu', ee: 'ii' }[o[i]]; if (q && syl(w) > 1) o[i] = q; break; } return o; } },
      darkL: { say: 'l turned to u after a vowel, before another consonant', f: (w) => every(w, (t, a, b, i, W) => { if (t === 'l' && a && b && isV(a) && !isV(b) && a.length === 1 && a !== 'u') return null; const n = W[i + 1], nn = W[i + 2]; if (isV(t) && t.length === 1 && t !== 'u' && n === 'l' && nn && !isV(nn)) return { a: 'au', o: 'ou', e: 'eu', i: 'ie', Y: 'Y' }[t]; return undefined; }) },
      rho: { say: 's became r between vowels', f: (w) => every(w, (t, a, b) => (a && b && isV(a) && isV(b) && (t === 's' || t === 'z') ? 'r' : undefined)) },
      dropH: { say: 'h fell silent', f: (w) => every(w, (t, a) => (t === 'h' ? (a && isV(a) ? undefined : null) : undefined)) },
      prop: { say: 'words could no longer start with s and a consonant', f: (w) => (w[0] === 's' && w[1] && !isV(w[1]) ? ['e', ...w] : w) },
      vtow: { say: 'w became v', f: (w) => every(w, map({ w: 'v' })) },
      gw: { say: 'w at the start of a word became gw', f: (w) => (w[0] === 'w' ? ['g', ...w] : w) },
      lull: { say: 'r became l at the start of a word', f: (w) => (w[0] === 'r' ? ['l', ...w.slice(1)] : w) },
      lengthen: { say: 'a vowel grew long where r had stood before a consonant', f: (w) => every(w, (t, a, b, i, W) => { if (t === 'r' && a && b && isV(a) && !isV(b) && a.length === 1 && a !== 'Y') return null; if (isV(t) && t.length === 1 && t !== 'Y' && b === 'r' && W[i + 2] && !isV(W[i + 2])) return t + t; return undefined; }) }
    };

    const SPELL = [
      { k: ['k', 'k', 'c'], ch: ['ch', 'tch'], sh: ['sh', 'sh', 'sch'], kh: ['kh', 'ch', 'gh'], th: ['th', 'th'], ph: ['ph', 'f'], zh: ['zh', 'j'], j: ['j', 'dj'], y: ['y', 'j'], w: ['w'], dh: ['dh', 'd'], ny: ['ny', '\u00f1'], q: ['q'], ts: ['ts', 'tz'], uo: ['uo', 'ou'], ks: ['x', 'ks'], v: ['v'], f: ['f'] }
    ];

    // keep joined roots sayable: at most two consonants meet, and only pairs a mouth can manage
    function mend(w, link) {
      const o = [];
      for (let i = 0; i < w.length; i++) {
        const t = w[i], a = o[o.length - 1], b = o[o.length - 2];
        if (a !== undefined) {
          if (t === a) continue;
          if (isV(t) && isV(a)) {
            if (a.length > 1 && t.length > 1) { o.push('y'); o.push(t); continue; }
            if (a.length + t.length > 2) { if (a.length === 1) o[o.length - 1] = t; continue; }
            if (a === 'i') { o.push(t); continue; }
            if ((a + t) === 'ai' || (a + t) === 'au' || (a + t) === 'ei' || (a + t) === 'ia' || (a + t) === 'eu') { o[o.length - 1] = a + t; continue; }
            o.push(a === 'u' || a === 'o' ? 'v' : 'y'); o.push(t); continue;
          }
          if (!isV(t) && !isV(a)) {
            const tail = i === w.length - 1 || !w.slice(i + 1).some(isV);
            if (b !== undefined && !isV(b)) { // third in a row
              const ok = (son(b) || b === 's') && (STOP.has(a) || a === 'f' || a === 'th') && (t === 'r' || t === 'l') && !tail;
              if (!ok) { if (!tail) o.push(link); else continue; }
            } else if (b === undefined) { // word start
              const ok = (a === 's' && (STOP.has(t) || t === 'l' || t === 'n' || t === 'm')) || ((STOP.has(a) || a === 'f' || a === 'th' || a === 'v' || a === 'z') && (t === 'r' || t === 'l' || t === 'w'));
              if (!ok) o.push(link);
            } else {
              const ok = son(a) || (a === 's' && STOP.has(t)) || (!tail && (t === 'r' || t === 'l' || (son(t) && a !== 'h')) && a.length === 1) || ((a === 'k' || a === 'p') && (t === 's' || t === 't')) || (a === 'f' && t === 't') || (a === 'kh' && t === 't');
              if (tail && son(a) && son(t) && !(a === 'r' && t !== 'r')) { continue; }
              if (tail && NAS.has(a) && !son(t) && !(a === 'n' ? ['t', 'd', 'k', 'g', 's', 'th', 'z', 'ts', 'ch', 'sh'].includes(t) : a === 'm' && (t === 'p' || t === 'b'))) { continue; }
              if (tail && (t === 'h' || t === 'w' || t === 'v' && a !== 'r' && a !== 'l')) { continue; }
              if (!ok) { if (tail) continue; if (STOP.has(a) && STOP.has(t)) { o[o.length - 1] = t; continue; } o.push(link); }
              if (a === 'n' && (t === 'p' || t === 'b')) o[o.length - 1] = 'm';
              if (a === 'm' && (t === 't' || t === 'd' || t === 'k' || t === 'g')) o[o.length - 1] = 'n';
            }
          }
        }
        o.push(t);
      }
      return o;
    }

    const RUDE = /fuc|fuk|shit|cunt|cock|dick|dik$|nig|fag|rape|anus|anal|cum|tit|twat|slut|whor|hor[ae]$|kike|spic|coon|puss|piss|poo|sex|jap|nazi|hitl|penis|pen[iy]s|vagi|gook|homo|wank|arse|^ass|asshol|bitch|damn|crap|negr|turd|fart|puta|merd|shoah|jihad|allah|jesu|muha|boob|dildo|porn|kum|suk|sak$|kak|kaka|satan|gay|lesb|tard|gimp|jeho|jeov|yahw|chink/i;
    const ENGLISH = new Set('anon null nil nan test admin sand bad mad sad ham man men the and are was his her our not son sun hen den ten pen tan ban can fan ran van war far bar car tar her nun gun bun run fun pun rum gum sum hum mum mud bud cut hut nut but put gut rut not hot pot lot dot got rot cat rat bat hat mat fat sat pat kit bit hit lit sit wit pit fit wet set get net let pet bet met yet hell help kill sick rank bank tank dank lamp damp camp ramp bark dark mark park lard bald main pain rain gain vain mail tail sail hail nail bail rail fail male tale sale pale gale bale hale lane mane cane pane sane tart hart dart cart mint hint lint tint bone lone tone zone stone gone done none one gore tore core sore bore more lore rust dust must bust gust lust tusk dusk husk musk london paris rome milan oslo berlin'.split(' '));

    function makeProto(r, prof) {
      const words = {}, used = new Set();
      const lexC = prof.on, coda = prof.co, wordV = prof.v;
      const mk = (shape) => { const w = []; for (let i = 0; i < shape.length; i++) { const c = shape[i]; if (c === 'V') w.push(r.pick(wordV)); else { const end = i === shape.length - 1 || shape[i + 1] !== 'V'; let t = end && coda.length ? r.pick(coda) : r.pick(lexC); splitC(t).forEach((q) => w.push(q)); } } return w; };
      for (const key of MEAN) {
        let w, k, g = 0;
        do { const sh = r.pick(prof.sh); w = mend(mk(coda.length ? sh : sh.replace(/C$/, '')), 'a'); k = w.join(''); g++; } while (g < 60 && (used.has(k) || w.length < 2 || !w.some(isV)));
        used.add(k); words[key] = w;
      }
      return { prof, words };
    }
    function splitC(t) { // clusters are written together in the lists above
      const one = new Set('kh sh ch th ph zh ts ng ny ll rr dh ks'.split(' '));
      if (t === 'ks') return ['k', 's'];
      if (one.has(t) || t.length === 1) return [t];
      if (t === 'str') return ['s', 't', 'r'];
      if (t === 'nn') return ['n'];
      return [t.slice(0, t.length - 1), t.slice(-1)].flatMap((q) => (q.length ? [q] : []));
    }

    /* one culture's language */
    function makeTongue(r, proto, id, avoid) {
      const pool = Object.keys(CHANGES).filter((k) => !(avoid || []).includes(k)); r.shuffle(pool);
      const n = r.irange(3, 5), rules = pool.slice(0, n);
      // order matters in sound change, so keep the shuffled order but let trimming come last
      rules.sort((a, b) => (a === 'clip' || a === 'squeeze' ? 1 : 0) - (b === 'clip' || b === 'squeeze' ? 1 : 0));
      const sp = {}; for (const k in SPELL[0]) sp[k] = r.pick(SPELL[0][k]);
      Object.assign(sp, r.pick([{ ae: '\u00e4', oe: '\u00f6', ue: '\u00fc' }, { ae: '\u00e6', oe: '\u00f8', ue: 'y' }, { ae: 'ae', oe: 'eo', ue: 'ui' }]));
      Object.assign(sp, r.pick([{ aa: '\u00e1', ee: '\u00e9', ii: '\u00ed', oo: '\u00f3', uu: '\u00fa' }, { aa: 'aa', ee: 'ee', ii: 'ie', oo: 'oo', uu: 'ou' }, { aa: 'ah', ee: 'eh', ii: 'i', oo: 'oh', uu: 'uh' }, { aa: '\u00e2', ee: '\u00ea', ii: '\u00ee', oo: '\u00f4', uu: '\u00fb' }]));
      sp.Y = 'y';
      if (sp.k === 'c') { sp.kh = 'gh'; sp.ch = 'ch'; }
      if (sp.y === 'j') { sp.j = 'dj'; sp.zh = 'zh'; }
      
      if (sp.kh === 'ch' && sp.ch === 'ch') sp.ch = 'tch';
      const link = r.pick(proto.prof.pv.split(' ')), headFirst = r.chance(0.3), tail = r.chance(0.4) ? r.pick(['a', 'e', 'en', 'is', 'o', 'ur', 'in', 'ar', 'os', 'un', 'i']) : '';
      const L = { id, proto, rules, sp, link, headFirst, tail, cache: {} };
      L.wear = (w) => { let o = mend(w, link); for (const k of rules) o = CHANGES[k].f(o); return mend(o, link); };
      L.spell = (w) => {
        let s = w.map((t, i) => { if (t === 'k' && sp.k === 'c' && w[i + 1] && (front(w[i + 1]) || w[i + 1] === 'Y' || w[i + 1] === 'ae' || w[i + 1] === 'oe' || w[i + 1] === 'ue')) return 'k'; if (t === 'y' && !(w[i + 1] && isV(w[i + 1])) && !(w[i - 1] && isV(w[i - 1]))) return 'y'; if (t === 'y' && !(w[i + 1] && isV(w[i + 1]))) return 'y'; return sp[t] !== undefined ? sp[t] : t; }).join('');
        return s.replace(/yy/g, 'y').replace(/jj/g, 'j').replace(/(.)\1\1/g, '$1$1').replace(/cs/g, 'x').replace(/iy(?=[aeiou])/g, 'y').replace(/uu(?=[aeio])/g, 'u');
      };
      L.word = (key) => L.cache[key] || (L.cache[key] = L.spell(L.wear(proto.words[key])));
      // keys: gloss order, for example ['cold','river','mouth']
      L.compound = (keys, plain) => {
        const order = headFirst ? keys.slice().reverse() : keys; let w = [];
        for (const k of order) w = w.concat(proto.words[k]);
        let o = L.wear(w);
        if (tail && !plain && o.length < 8 && !isV(o[o.length - 1])) o = mend(o.concat(tail.split('').length > 1 ? [tail[0], ...tail.slice(1)] : [tail]), link);
        return cap(L.spell(o));
      };
      // a personal name: sounds of this tongue, no meaning claimed
      const endsF = r.pick([['a', 'i'], ['e', 'a'], ['i', 'is'], ['a', 'en'], ['u', 'a'], ['ia', 'e']]), endsM = r.pick([['o', 'an'], ['ur', 'ar'], ['en', 'os'], ['', 'o'], ['ik', 'im'], ['', 'on']]);
      const names = new Set();
      L.person = (sex) => {
        for (let g = 0; g < 900; g++) {
          const p = proto.prof, sh = r.pick(g < 80 ? ['CVC', 'CVC', 'CVCVC', 'VC'] : ['CVCVC', 'VCVC', 'CVCV', 'CVCCV']), w = [];
          for (let i = 0; i < sh.length; i++) { if (sh[i] === 'V') w.push(r.pick(p.v)); else splitC(i === sh.length - 1 && p.co.length && r.chance(0.6) ? r.pick(p.co) : r.pick(p.on)).forEach((q) => w.push(q)); }
          const e = r.pick(sex === 'f' ? endsF : endsM); if (e === 'ia') w.push('i', 'a'); else e.split('').forEach((q) => w.push(q));
          const s = cap(L.spell(L.wear(w))); const low = s.toLowerCase();
          if (s.length < 3 || s.length > (g < 80 ? 8 : 9) || names.has(low) || RUDE.test(low) || ENGLISH.has(low)) continue;
          names.add(low); return s;
        }
        return cap(L.word(r.pick(MEAN)));
      };
      const given = { f: [], m: [] };
      L.given = (sex) => { // a people reuses a small stock of names, as peoples do
        const g = given[sex]; if (g.length < 11) { g.push(L.person(sex)); return g[g.length - 1]; }
        return r.pick(g);
      };
      return L;
    }
    const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

    function edits(a, b) { // small edit distance, stops caring past 2
      if (Math.abs(a.length - b.length) > 2) return 3;
      let p = []; for (let j = 0; j <= b.length; j++) p.push(j);
      for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c.push(Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))); p = c; }
      return p[b.length];
    }

    /* the register of place names: no two alike */
    function register() {
      const used = [], set = new Set(), first = {};
      return {
        used,
        alike(s) { return first[s.toLowerCase().slice(0, 4)] || 0; },
        ok(s, loose) { // loose: only refuse the very same name
          const low = s.toLowerCase(); if (loose) return s.length > 2 && s.length < 18 && !set.has(low) && !RUDE.test(low) && !ENGLISH.has(low);
          if (s.length < 3 || s.length > 13 || set.has(low) || RUDE.test(low) || ENGLISH.has(low)) return false;
          for (const u of used) if (edits(u, low) < 2) return false;
          return true;
        },
        add(s) { const low = s.toLowerCase(), f = low.slice(0, 4); set.add(low); used.push(low); first[f] = (first[f] || 0) + 1; }
      };
    }

    function family(seed, n) { // n tongues from two or three mother tongues
      const r = rng(seed + '/tongues'), profs = r.shuffle(PROTO.slice()), nm = n > 4 ? 3 : 2, protos = [];
      for (let i = 0; i < nm; i++) protos.push(makeProto(r, profs[i]));
      const out = [];
      for (let i = 0; i < n; i++) { const p = i < nm ? i : (i === nm ? 0 : r.int(nm)); const L = makeTongue(r, protos[p], i, out.filter((o) => o.pi === p).flatMap((o) => o.rules.slice(0, 2))); L.pi = p; out.push(L); }
      return out;
    }

    A.tongue = { MEAN, CHANGES, family, register, cap, edits, RUDE };
  };
  (root.ATLAS_PARTS = root.ATLAS_PARTS || []).push(factory);
  factory(root.ATLAS = root.ATLAS || {});
  if (typeof module !== 'undefined') module.exports = root.ATLAS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
