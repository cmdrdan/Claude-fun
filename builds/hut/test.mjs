/* node test.mjs: every message can be read, can be broken with what the player has, and every hint is true when it is shown */
import { createRequire } from 'node:module';
const need=createRequire(import.meta.url),C=need('./core.js'),E=need('./english.js'),K=need('./crack.js'),M=need('./moves.js'),H=need('./hints.js'),S=need('./story.js'),P=need('./bank.js'),L=need('./lexicon.js');
let ok=0,bad=0;const is=(yes,what)=>{if(yes)ok++;else{bad++;if(bad<40)console.log('NOT RIGHT:',what)}};
const t0=Date.now(),lap=n=>{if(process.env.LAPS)console.log(n,Date.now()-t0,'ms')};
const A=n=>C.ABC[n],same=M.same,share=(a,b)=>{let n=0;for(let i=0;i<b.length;i++)if(a[i]===b[i])n++;return n/b.length};
const EXACT=process.env.SHORT?4:14;

/* ---- the codes go there and back ---- */
is(C.WHEELS.every(w=>new Set(w.wire).size===26&&/^[A-Z]{26}$/.test(w.wire)),'every wheel is a whole alphabet');
is([...C.MIRROR].every((c,i)=>c!==A(i)&&C.MIRROR[C.num(c)]===A(i)),'the mirror pairs every letter with another');
is(C.MORSE.length===26&&new Set(C.MORSE).size===26&&C.MORSE[C.num('S')]==='...'&&C.MORSE[C.num('O')]==='---'&&C.MORSE[C.num('Q')]==='--.-','Morse');
{const r=C.dice(99);for(let k=0;k<200;k++){
  const a=Array.from({length:1+Math.floor(r()*60)},()=>Math.floor(r()*26)),n=Math.floor(r()*26),perm=C.mixed(r),inv=C.inverse(perm),key=a.slice(0,1+Math.floor(r()*8));
  is(same(C.slide(C.slide(a,n),-n),a),'slide there and back');is(same(C.mix(C.mix(a,perm),inv),a)&&perm.every((v,i)=>v!==i),'mix there and back');is(same(C.turns(C.turns(a,key),key,true),a),'keyword there and back');
  const w=2+Math.floor(r()*8),b=a.concat(Array(C.mod(-a.length,w)).fill(23)),order=C.shuffled(Array.from({length:w},(_,i)=>i),r);is(same(C.grid(C.shuffle(b,order),C.place(order)),b),'columns there and back');
  const set=r()<.3?{order:[Math.floor(r()*3)],at:[n]}:{order:C.shuffled([0,1,2],r),at:[0,1,2].map(()=>Math.floor(r()*26))},c=C.wheels(a,set);is(same(C.wheels(c,set),a),'wheels there and back');is(c.every((x,i)=>x!==a[i]),'the machine never turns a letter into itself');
  /* the table and the drawing agree */
  const s=(C.start(set)+1)%26**set.order.length,p=C.path(set.order,C.spots(s,set.order.length),a[0]);is(p[p.length-1]===c[0],'the wires drawn are the wires used')}}
is(26n*0n===0n&&(()=>{let f=1n;for(let i=2n;i<=26n;i++)f*=i;return f>=400n*10n**24n&&f<410n*10n**24n})(),'about 400 million million million million alphabets');is([1,2,3,4,5,6,7].reduce((a,b)=>a*b)===5040&&26**3===17576,'5,040 orders and 17,576 starts');
is(E.order[0]==='E'&&Math.abs(E.share.reduce((a,b)=>a+b)-100)<.2,'E is the most common letter in the English that was counted');
lap('codes');

/* ---- the sentences ---- */
is(P.BANK.length>=60&&new Set(P.BANK).size===P.BANK.length,'at least sixty sentences, no two alike');is(P.BANK.every(t=>/^[A-Z].*[.]$/.test(t)&&C.letters(t).length>=40),'every sentence is a whole one');is(S.MESSAGES.length>=10&&S.MESSAGES.length<=14,'ten to fourteen messages');

/* ---- what a hint may claim, and whether it is so ---- */
const truth={
  slide:(c,p)=>p.kind==='slide'?same(C.slide(p.sent,-c.k),p.plain):c.k===(p.key.k||0),
  word:(c,p)=>p.gaps&&H.wordsOf(p.cut).filter(w=>C.text(p.sent.slice(w.i,w.i+w.n))===c.w).length===c.n,
  reads:(c,p)=>C.text(p.plain.slice(c.i,c.i+c.w.length))===c.w&&H.wordsOf(p.cut).some(w=>w.i===c.i&&w.n===c.w.length),
  has:(c,p)=>C.text(p.plain.slice(c.i,c.i+c.w.length))===c.w,
  hasIn:(c,p)=>C.text((c.r?p.plain2:p.plain).slice(c.i,c.i+c.w.length))===c.w,
  tallest:(c,p)=>{const t=C.tally(p.sent);return t.every(n=>n<=t[c.c])},
  count:(c,p)=>C.tally(p.sent)[c.c]===c.n,
  maps:(c,p)=>p.kind==='both'?C.mod(c.c-p.key.k,26)===c.x:p.sent.some(x=>x===c.c)&&p.sent.every((x,i)=>x!==c.c||p.plain[i]===c.x),
  not:(c,p)=>!truth.maps(c,p),
  oneOf:(c,p)=>c.cs.some(x=>truth.maps({c:x,x:c.x},p)),oneOfPlain:(c,p)=>c.xs.some(x=>truth.maps({c:c.c,x},p)),
  penciled:(c,p,s)=>Object.values(s.map).includes(c.x),
  wrong:(c,p,s)=>s.map[c.c]===c.x&&!truth.maps(c,p),
  wrongs:(c,p,s)=>Object.keys(s.map).filter(x=>p.sent.includes(+x)&&!truth.maps({c:+x,x:s.map[x]},p)).length===c.n,
  face:(c,p,s)=>{const r=M.reading(p,s,'alphabet');return C.text(r.slice(c.i,c.i+c.w.length)).replace(/\./g,'?')===c.w&&H.wordsOf(p.cut).some(w=>w.i===c.i&&w.n===c.w.length)},
  badIn:(c,p,s)=>{const r=M.reading(p,s,'alphabet');return p.plain.slice(c.i,c.i+c.n).some((x,j)=>r[c.i+j]!=null&&r[c.i+j]!==x)},
  wordAt:(c,p)=>H.wordsOf(p.cut).some(w=>w.i===c.i&&w.n===c.n),
  missing:(c,p,s)=>new Set(p.sent.slice(c.i,c.i+c.n).filter(x=>s.map[x]==null)).size===c.m,
  fits:(c,p,s)=>M.fits(p.sent,s.map,c.w).length===c.n&&c.n>0,
  chunk:(c,p)=>c.at.every(i=>C.text(p.sent.slice(i,i+c.w.length))===c.w)&&c.at[1]-c.at[0]===c.gap,
  divides:c=>c.gap%c.n===0,strips:(c,p)=>p.key.key.length===c.n,
  key:(c,p)=>p.key.key[c.c%p.key.key.length]===c.l,keyMaps:(c,p)=>C.mod(c.l-p.key.key[c.c%p.key.key.length],26)===c.x,
  keyFace:(c,p,s)=>c.w===s.key.map(k=>k==null?'?':A(k)).join('')&&[...c.w].every((l,i)=>l==='?'||l===p.key.word[i]),
  lies:(c,p,s)=>s.key[c.c]==null&&p.key.key[c.c%p.key.key.length]===0,
  largest:(c,p)=>{const g=C.repeats(p.sent).slice(0,5).map(r=>r.gap),f=[2,3,4,5,6,7,8,9,10].filter(k=>g.every(x=>x%k===0));return f.length>1&&Math.max(...f)===c.k&&c.k%p.key.key.length===0},
  offKey:(c,p,s)=>s.key[c.c]!=null&&s.key[c.c]!==p.key.key[c.c%p.key.key.length],unset:(c,p,s)=>s.key[c.c]==null,
  tallestIn:(c,p)=>{const t=C.tally(p.sent.filter((_,i)=>i%c.n===c.c));return t.every((n,i)=>i===c.l||n<t[c.l])},countIn:(c,p)=>C.tally(p.sent.filter((_,i)=>i%c.n===c.c))[c.l]===c.k,
  length:(c,p)=>p.sent.length===c.n,widths:(c,p)=>c.list.includes(p.key.order.length)&&c.list.every(n=>p.sent.length%n===0)&&[4,5,6,7,8,9,10].every(n=>c.list.includes(n)===(p.sent.length%n===0)),cols:(c,p)=>p.key.order.length===c.n,
  after:(c,p)=>p.key.order[c.y]===p.key.order[c.x]+1,
  pairs:(c,p)=>{const a=C.slide(p.sent,-(p.key.k||0)),h=a.length/p.key.order.length;let q=[];for(let r=0;r<h;r++)q.push(A(a[c.x*h+r])+A(a[c.y*h+r]));return q.filter(x=>x==='QU'||H.GOOD.includes(x)).length===c.n&&c.some.every(x=>q.includes(x))},
  padWrong:(c,p,s)=>Object.keys(s.known).filter(i=>s.known[i]!==p.plain[i]).length===c.n&&c.n>0,firstWrong:(c,p,s)=>s.known[c.i]!==p.plain[c.i]&&Object.keys(s.known).every(i=>+i>=c.i||s.known[i]===p.plain[i]),spanWrong:(c,p,s)=>{for(let i=c.a;i<=c.b;i++)if(s.known[i]==null||s.known[i]===p.plain[i])return false;return true},
  faceIn:(c,p,s)=>{const r=c.r?M.second(p,s):M.reading(p,s,'pair');return C.text(r.slice(c.i,c.i+c.w.length)).replace(/\./g,'?')===c.w&&H.wordsOf(c.r?p.cut2:p.cut).some(w=>w.i===c.i&&w.n===c.w.length)},
  wordIn:(c,p)=>H.wordsOf(c.r?p.cut2:p.cut).some(w=>w.i===c.i&&w.n===c.n),letterIn:(c,p)=>(c.r?p.plain2:p.plain)[c.i]===c.x,
  wheelAt:(c,p)=>same(C.wheels(p.sent,{order:p.key.set.order,at:c.at}),p.plain),wheelIn:(c,p)=>p.key.set.order[c.slot]===c.w,order:(c,p)=>same(c.order,p.key.set.order),orderWrong:(c,p,s)=>!same(s.order,p.key.set.order),orderRight:(c,p,s)=>same(s.order,p.key.set.order)};
const seen={};
const tested=(p,s,where)=>{const h=H.hint(p,s);is(h.lines.length>=1&&h.lines.length<=3,`${where}: one to three lines`);
  for(const l of h.lines){for(const c of l.claims){seen[c.is]=1;is(truth[c.is]&&truth[c.is](c,p,s),`${where}: “${l.say}” (${c.is})`)}is(!/undefined|NaN|null|\bno times\b/.test(l.say),`${where}: ${l.say}`);is(l.look.every(i=>i>=0&&i<p.sent.length),`${where}: points at the message`);
    /* a strip that lies at A until it is set cannot be slid there: the hint has to name the button instead */
    const c=l.claims.find(c=>c.is==='key'&&s.key[c.c]==null&&c.l===0);if(c)is(!l.say.startsWith('Slide')&&l.say.includes(`Strip ${c.c+1} `)&&l.say.includes('“Set it at A”'),`${where}: nobody is told to slide a strip to where it lies: “${l.say}”`)}return h};
/* does what the last line says, by its claim */
const obey=(p,s,h)=>{const l=h.lines[h.lines.length-1],c=l.claims.find(c=>['slide','maps','wrong','has','strips','key','cols','after','spanWrong','hasIn','letterIn','order','wheelAt'].includes(c.is));if(!c)return false;s.tool=h.tool;
  if(c.is==='slide')s.k=c.k;if(c.is==='maps')M.write(s,c.c,c.x);if(c.is==='wrong')M.write(s,c.c,null);
  if(c.is==='has'){if(p.kind==='mix')C.nums(c.w).forEach((x,j)=>M.write(s,p.sent[c.i+j],x));else s.slip.w=c.w}
  if(c.is==='strips')M.strips(s,c.n);if(c.is==='key')s.key[c.c]=c.l;if(c.is==='cols')M.columns(s,c.n);
  if(c.is==='after'){const from=s.at.indexOf(c.y);s.at.splice(from,1);s.at.splice(s.at.indexOf(c.x)+1,0,c.y)}
  if(c.is==='spanWrong')for(let i=c.a;i<=c.b;i++)delete s.known[i];if(c.is==='hasIn')C.nums(c.w).forEach((x,j)=>s.known[c.i+j]=c.r?M.partner(p,c.i+j,x,1):x);if(c.is==='letterIn')s.known[c.i]=c.r?M.partner(p,c.i,c.x,1):c.x;
  if(c.is==='order')s.order=c.order.slice();if(c.is==='wheelAt')s.pos=c.at.slice();return true};
const follow=(p,where,s=M.blank(p))=>{let n=0;for(;n<250;n++){const h=tested(p,s,where);if(h.id==='done'){s.tool=h.tool;break}if(!obey(p,s,h)){is(false,`${where}: the hint has no move`);break}}is(M.done(p,s),`${where}: following the hints reads it to the end`);return n};
/* a desk in some muddle, the way a player might leave it */
const muddle=(p,r)=>{const s=M.blank(p),any=n=>Math.floor(r()*n);s.k=r()<.5?any(26):p.key.k||0;for(let i=any(12);i>0;i--){const j=any(p.sent.length);M.write(s,p.sent[j],r()<.6&&p.plain?p.plain[j]:any(26))}
  if(p.kind==='word'){M.strips(s,r()<.6?p.key.key.length*(r()<.2?2:1):2+any(8));for(let i=0;i<s.n;i++)if(r()<.6)s.key[i]=r()<.6?p.key.key[i%p.key.key.length]:any(26)}
  if(p.key.order){M.columns(s,r()<.7?p.key.order.length:2+any(9));s.at=C.shuffled(s.at,r)}
  if(p.kind==='pad')for(let k=any(4);k>0;k--){const i=any(p.plain.length-8),right=r()<.6;for(let j=0;j<any(9);j++)s.known[i+j]=right?p.plain[i+j]:any(26)}
  if(p.kind==='wheels'){s.pos=s.pos.map(()=>any(26));if(s.order.length===3)s.order=C.shuffled([0,1,2],r);s.slip.w=r()<.5?p.word:'CAT'}return s};

/* ---- the story ---- */
const same3=(a,b)=>Math.round(share(a,b)*1000)/1000;
for(const m of S.MESSAGES){const p=S.deal(m),w=m.id;
  is(C.text(p.plain)===C.letters(m.text),`${w}: the plain letters are the text`);is(!p.filled,`${w}: nothing is filled up`);is(C.text(p.sent)!==C.text(p.plain),`${w}: it is hidden`);is(m.before&&m.idea&&m.after&&m.real,`${w}: has its words`);
  is(follow(p,w)>0,`${w}: not solved from the start`);{const r=C.dice(m.id.length*77+p.sent.length);for(let i=0;i<6;i++)follow(p,w+' from a muddle',muddle(p,r))}
  if(p.word&&p.kind!=='pad')is(C.text(p.plain).includes(p.word),`${w}: the guessed word is in it`)}
lap('story hints');
{const q=S.MESSAGES.map(S.deal),by=id=>q[S.MESSAGES.findIndex(m=>m.id===id)];
  /* sliding: every other place is far less like English */
  for(const id of ['m1','m2']){const p=by(id),r=K.slid(p.sent);is(same(r.plain,p.plain),`${id}: broken by the strip`);const v=Array.from({length:26},(_,k)=>E.score(C.slide(p.sent,-k))).sort((a,b)=>b-a);is(v[0]-v[1]>.8,`${id}: only one place on the strip gives English`)}
  is(K.fit(by('m2').sent).k===17&&K.fit(by('m2').sent).lead>1.5,'m2: the bars alone show the place');
  {const t=C.tally(by('m2').sent);is(C.mod(t.indexOf(Math.max(...t))-17,26)===4,'m2: the tallest bar is E')}
  /* mixed letters: the strip fails at every place, counting and swapping succeeds */
  for(const id of ['m3','m4']){const p=by(id);is(Math.max(...Array.from({length:26},(_,k)=>E.score(C.slide(p.sent,-k))))<-4.6,`${id}: no place on the strip gives English`);const r=K.mixed(p.sent,{tries:60});is(share(r.plain,p.plain)>=.97,`${id}: broken by counting and swapping (${same3(r.plain,p.plain)})`);is(E.score(p.plain)>=r.s-.02,`${id}: no other alphabet reads better`)}
  {const p=by('m3'),t=C.tally(p.sent);is(t.indexOf(Math.max(...t))===p.sent[p.plain.indexOf(4)],'m3: the tallest bar is E');const ws=H.wordsOf(p.cut).map(w=>C.text(p.sent.slice(w.i,w.i+w.n)));const three=ws.filter(w=>w.length===3),most=three.sort((a,b)=>three.filter(x=>x===b).length-three.filter(x=>x===a).length)[0];is(most===C.text([19,7,4].map(x=>p.sent[p.plain.indexOf(x)])),'m3: the three-letter word that keeps coming back is THE')}
  {const p=by('m4'),f=M.fits(p.sent,{},'PEPPER');is(f.includes(p.sent.length-6)&&f.length<=2,`m4: PEPPER can stand in ${f.length} place(s), the end is one`)}
  /* keywords */
  for(const [id,n] of [['m5',4],['m6',6]]){const p=by(id);is(C.lumps(p.sent)<1.35,`${id}: the bars are nearly flat`);const r=K.turned(p.sent);is(r.n===n,`${id}: the number of strips can be found`);is(same(r.plain,p.plain),`${id}: broken by columns`);is(C.lumpsBy(p.sent,n)>1.5&&[2,3,4,5,6,7,8,9,10].every(k=>k%n===0||C.lumpsBy(p.sent,k)<C.lumpsBy(p.sent,n)-.2),`${id}: the right number is the lumpiest`)}
  is(C.repeats(by('m5').sent).every(r=>r.gap%4===0)&&C.repeats(by('m5').sent)[0].chunk.length>=8,'m5: every repeat is a whole number of turns apart');
  {const g=C.repeats(by('m6').sent);is(g.some(r=>r.gap%6)&&g[0].gap%6===0,'m6: some repeats are chance, the longest is not')}
  /* columns */
  for(const id of ['m7','m8']){const p=by(id),n=p.key.order.length,k=K.fit(p.sent).k;is(k===(p.key.k||0),`${id}: the bars show the slide`);const a=C.slide(p.sent,-k),r=K.gridded(a,14);is(same(r.plain,p.plain)&&r.n===n,`${id}: broken by dragging columns`);
    /* one order against all the others with this number of columns: swap, move and turn over */
    let close=-9;for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(i!==j){const v=E.score(C.grid(a,M.shift(r.at,i,j)));if(v>close)close=v}is(r.s-close>.05,`${id}: moving any one column makes it worse`);
    /* the stitches: next to its right neighbour a column has as many as next to any other, or more */
    const h=a.length/n,sew=(x,y)=>K.stitches(a,h,x,y).length;for(let j=0;j<n-1;j++){const x=r.at[j],y=r.at[j+1];is(Array.from({length:n},(_,z)=>z).every(z=>z===x||z===y||sew(x,z)<=sew(x,y)),`${id}: column ${x+1} has the most stitches beside column ${y+1}`)}}
  is(K.widths(by('m7').sent.length).join()==='2,7,14','m7: only 2, 7 or 14 columns make a full grid');
  /* the sheet used twice */
  {const p=by('m9'),n=p.sent.length;is(p.sent2.length===n&&same(p.sent.slice(-6),p.sent2.slice(-6)),'m9: both end in the same six letters');is(C.lumps(p.sent)<1.35&&C.lumps(p.sent2)<1.35,'m9: each alone is flat');
    is(C.text(p.plain2).startsWith('GOODEVENINGSALT')&&C.words(S.MESSAGES[0].text).slice(0,3).join('')==='GOODEVENINGSALT','m9: it begins like the first message');
    /* with one alone any answer fits: here is a sheet that makes it say something else */
    const other=C.nums(C.letters(S.MESSAGES[2].text)).slice(0,n),sheet=p.sent.map((c,i)=>C.mod(c-other[i],26));is(same(sheet.map((k,i)=>(other[i]+k)%26),p.sent),'m9: alone, it could say anything');
    /* the method: at every step one of the two has a word begun, few of the known words can finish it, and the right one is among them */
    const V=new Map(L.WORDS);for(const w of ['HUT','PAD'])if(!V.has(w))V.set(w,-4.6);const pre=new Set();for(const w of V.keys())for(let i=1;i<=w.length;i++)pre.add(w.slice(0,i));
    const T=[C.text(p.plain),C.text(p.plain2)],W=[p.cut,p.cut2].map(H.wordsOf),can=(q,run)=>{let st=new Set([q]);for(const c of run){const nx=new Set();for(const x of st){if(pre.has(x+c))nx.add(x+c);if(V.has(x)&&pre.has(c))nx.add(c)}st=nx}return st.size>0};
    let at=15,most=0,steps=0;while(at<n-6){const o=[0,1].map(r=>{const w=W[r].filter(w=>w.i<=at).pop();return{r,w,have:at-w.i}}).filter(x=>x.have<x.w.n).sort((a,b)=>b.have-a.have)[0],q=[0,1].find(r=>r!==o.r),qw=W[q].filter(w=>w.i<=at).pop(),begun=T[o.r].slice(o.w.i,at),beside=T[q].slice(qw.i,at);is(o.have>0,`m9: a word is begun at letter ${at+1}`);
      let k=0,right=false;for(const w of V.keys())if(w.length>begun.length&&w.startsWith(begun)&&at+w.length-begun.length<=n){const run=[...w.slice(begun.length)].map((c,j)=>A(o.r?M.partner(p,at+j,C.num(c),1):M.partner(p,at+j,C.num(c),0))).join('');if(can(beside,run)){k++;if(w===T[o.r].slice(o.w.i,o.w.i+o.w.n))right=true}}
      is(right,`m9: the right word fits at letter ${at+1}`);most=Math.max(most,k);steps++;at=o.w.i+o.w.n}
    is(n<=80&&steps<=25,`m9: not too long (${n} letters each, ${steps} words to guess)`);is(most<=80,`m9: never more than 80 of ${V.size} words can finish a begun word (most was ${most})`);console.log(`The old sheet: ${steps} words to guess, never more than ${most} of ${V.size} known words fit`)}
  /* wheels */
  {const p=by('m10'),v=Array.from({length:26},(_,k)=>C.text(C.wheels(p.sent,{order:[0],at:[k]}).slice(-6)));is(v.filter(x=>x==='PEPPER').length===1&&v[p.key.set.at[0]]==='PEPPER','m10: one place on the wheel ends in PEPPER')}
  for(const id of ['m11','m12']){const p=by(id);let all=[];for(const o of K.ORDERS){const f=K.stops(p.sent,p.word,o);all=all.concat(f)}const right=all.filter(f=>same(C.wheels(p.sent,{order:f.order,at:f.at}),p.plain));is(right.length===1&&all.length===1,`${id}: ${p.word} stops the machine once in all six orders (${all.length})`);
    const short=K.stops(p.sent,'THE',p.key.set.order,{most:5000}).length;is(short>20,`${id}: a short word stops it far too often (${short})`)}
  is(K.stops(by('m12').sent,'SALTANDPEPPER',[0,1,2]).length===0,'m12: nothing in last time’s order');is(K.stops(by('m11').sent,'PEPPER',[0,1,2]).every(f=>E.score(C.wheels(by('m11').sent,f))<-4.5),'m11: PEPPER is not in it')}
lap('story broken');

/* ---- practice: every kind, a run of numbers ---- */
for(const {id} of P.SHELF){let read=0,n=EXACT;for(let i=0;i<n;i++){const p=P.deal(id,i),w=`practice ${p.id}`;is(same(P.deal(id,i).sent,p.sent),`${w}: the same number gives the same message`);if(p.word)is(C.text(p.wordRow?p.plain2:p.plain).includes(p.word),`${w}: the word ${p.word} is in it`);
    follow(p,w);const r=C.dice(i*31+7);for(let k=0;k<2;k++)follow(p,w+' from a muddle',muddle(p,r));
    let x=null;if(id==='slide')x=K.slid(p.sent);if(id==='mix')x=K.mixed(p.sent,{tries:40});if(id==='mixfives'){const at=C.text(p.plain).indexOf(p.word),fixed={};C.nums(p.word).forEach((l,j)=>fixed[p.sent[at+j]]=l);x=K.mixed(p.sent,{tries:40,fixed})}if(id==='word')x=K.turned(p.sent);if(id==='grid')x=K.gridded(p.sent);if(id==='both')x=K.gridded(C.slide(p.sent,-K.fit(p.sent).k));
    if(id==='wheel')x=K.wheeled(p.sent,p.word,[p.key.set.order]);if(id==='wheels')x=K.wheeled(p.sent,p.word,K.ORDERS);if(id==='pad'){is(p.sent.length===p.sent2.length,`${w}: the same length`);continue}
    const s=share(x.plain,p.plain);if(s>=(id.startsWith('mix')?.9:1))read++;else if(process.env.LAPS)console.log(w,'read',s.toFixed(2),p.sent.length)}
  if(id!=='pad'){const least=id.startsWith('mix')?.8:1;is(read>=n*least,`practice ${id}: the solver read ${read} of ${n}`)}}
for(const k of Object.keys(truth))is(seen[k]||['face'].includes(k),`the claim “${k}” was met and checked`);
lap('practice');

/* ---- write your own: every way there and back through the text a friend gets ---- */
{const r=C.dice(2024),texts=['Meet me by the ferry at six, and bring the big umbrella.','Café crème for Zoë, déjà vu for me','We’ll keep the kettle warm; don’t be late!',...P.BANK.slice(0,12)];
  for(const text of texts)for(const kind of C.KINDS)for(const gaps of [true,false])for(const tell of [true,false]){
    const t2=P.BANK[Math.floor(r()*40)+20],w={kind,text,gaps,k:1+Math.floor(r()*25),perm:C.mixed(r),key:C.nums('KETTLE'),order:C.shuffled([0,1,2,3,4,5],r),set:{order:C.shuffled([0,1,2],r),at:[3,1,4]},text2:t2,sheet:Array.from({length:300},()=>Math.floor(r()*26))};
    const m=C.hide(w),sent=C.pack(m,{tell,word:C.words(text)[0]}),u=C.unpack('> '+sent.split('\n').join('\r\n> ')),name=`write ${kind}${gaps?'':' in fives'}`;
    is(same(u.sent,m.sent),`${name}: the letters arrive`);is(u.check===C.check(m.plain),`${name}: the check line arrives`);is(!tell||u.kind===kind,`${name}: the way arrives`);is(u.word===C.words(text)[0],`${name}: the word arrives`);if(m.gaps&&m.cut.length>1&&!m.cut.every(n=>n===5))is(u.gaps&&same(u.cut,m.cut),`${name}: the gaps arrive`);
    const back={slide:()=>C.slide(u.sent,-w.k),mix:()=>C.mix(u.sent,C.inverse(w.perm)),word:()=>C.turns(u.sent,w.key,true),grid:()=>C.grid(u.sent,C.place(w.order)),both:()=>C.grid(C.slide(u.sent,-w.k),C.place(w.order)),pad:()=>u.sent.map((n,i)=>C.mod(n-w.sheet[i],26)),wheels:()=>C.wheels(u.sent,w.set)}[kind]();
    is(C.text(back).startsWith(C.letters(text))&&C.check(back)===u.check,`${name}: comes back whole`);if(kind==='pad')is(same(u.sent2,m.sent2)&&u.check2===C.check(m.plain2),`${name}: the second arrives`)}
  is(C.letters('Café crème, Zoë’s naïve œuf')==='CAFECREMEZOESNAIVEOEUF','accents become plain letters');
  for(const kind of C.KINDS){const m=C.hide({kind,text:P.BANK[3]+' '+P.BANK[4],text2:P.BANK[5]+' '+P.BANK[6]+' '+P.BANK[7],gaps:false,k:5,perm:C.mixed(r),key:[3,9,1],order:[2,0,3,1],set:{order:[1,0,2],at:[1,2,3]},sheet:Array.from({length:300},()=>Math.floor(r()*26))}),s=C.pack(m,{word:'OTTER'}),want=JSON.stringify(C.unpack(s));
    is(JSON.parse(want).kind===kind&&JSON.parse(want).check===C.check(m.plain),`${kind}: the lines around a message are understood`);is(JSON.stringify(C.unpack('Hello, look at this.\n\n> '+s.split('\n').join('\n> ')+'\n\nLove from me'))===want,`${kind}: words before and after a message do not get into it`);is(JSON.stringify(C.unpack(s.replace(/\n+/g,' ')))===want,`${kind}: a message whose lines ran together is still read`)}
  const loose=C.unpack('PXXM NENWRWP, BJUC!');is(C.text(loose.sent)==='PXXMNENWRWPBJUC'&&loose.gaps&&!loose.kind&&!loose.check,'any hidden text can be pasted');is(C.unpack('ZJVVP FLICZ XYK').gaps===false,'fives are not taken for words');
  /* the hut works out a friend’s message by itself when it has to give hints */
  let n=0,all=0;for(const kind of ['slide','word','grid','both','wheels','mix'])for(let i=0;i<4;i++){const text=P.BANK[i*5]+' '+P.BANK[i*5+1]+(kind==='slide'?'':' '+P.BANK[i*5+2]),w={kind,text,gaps:i%2===0,k:5+i,perm:C.mixed(r),key:C.nums(['LEMON','KITE','WALNUT','TOAST'][i]),order:C.shuffled([0,1,2,3,4,5],r),set:{order:C.shuffled([0,1,2],r),at:[8,i,4]}},m=C.hide(w),u=C.unpack(C.pack(m,{word:'THE'.length&&C.words(text).sort((a,b)=>b.length-a.length)[0]})),f=K.solve(u,q=>C.check(q)===u.check);all++;if(f&&same(f.plain,m.plain))n++;else if(process.env.LAPS)console.log('friend not read',kind,i)}
  is(n>=all-3,`the hut reads ${n} of ${all} friends’ messages by itself`)}
lap('write');
/* the gaps can be put back */
{const extra=new Set(P.BANK.concat(S.MESSAGES.map(m=>m.text)).flatMap(C.words));const n=P.BANK.filter(t=>L.gaps(C.letters(t),extra).join('')===C.letters(t)).length,m=P.BANK.filter(t=>L.gaps(C.letters(t),extra).join(' ')===C.words(t).join(' ')).length;is(n===P.BANK.length&&m>=P.BANK.length*.85,`gaps put back in ${m} of ${P.BANK.length} sentences`)}
lap('all');
console.log(bad?`${bad} checks failed, ${ok} passed`:`All ${ok} checks passed in ${((Date.now()-t0)/1000).toFixed(1)} seconds`);process.exit(bad?1:0);
