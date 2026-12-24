/* The codes themselves. Letters are numbers 0 to 25 inside, and a plain string of A to Z outside.
   Nothing here knows about the page. */
(function(root){
'use strict';
const ABC='ABCDEFGHIJKLMNOPQRSTUVWXYZ',num=c=>c.charCodeAt(0)-65,mod=(a,n)=>((a%n)+n)%n;
const nums=s=>Array.from(s,num),text=a=>a.map(n=>n==null?'.':ABC[n]).join('');
/* a repeatable source of chance */
const dice=seed=>{let s=(seed>>>0)||1;return()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}};
const shuffled=(a,rnd)=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};

/* any writing, turned into capital words with one gap between them; numbers and signs fall away */
const words=t=>String(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ß/g,'ss').replace(/æ/gi,'ae').replace(/ø/gi,'o').replace(/œ/gi,'oe').replace(/['’‘]/g,'').toUpperCase().split(/[^A-Z]+/).filter(Boolean);
const letters=t=>words(t).join('');
const fives=s=>s.match(/.{1,5}/g)||[];

/* ---- slid alphabet: every letter moves the same number of places ---- */
const slide=(a,k)=>a.map(n=>mod(n+k,26));
/* ---- mixed alphabet: perm[plain] is the letter that is sent ---- */
const mix=(a,perm)=>a.map(n=>perm[n]);
/* a mixed alphabet in which no letter stands for itself */
const mixed=rnd=>{for(;;){const p=shuffled(nums(ABC),rnd);if(p.every((v,i)=>v!==i))return p}};
/* ---- keyword: several slid alphabets taking turns ---- */
const turns=(a,key,back)=>a.map((n,i)=>mod(n+(back?-1:1)*key[i%key.length],26));
/* ---- shuffled columns: write the message in rows, send it column by column in the order given ---- */
const shuffle=(a,order)=>{const n=order.length,o=[];for(const c of order)for(let i=c;i<a.length;i+=n)o.push(a[i]);return o};
/* the grid as it is rebuilt: piece p of the sent letters stands at place at.indexOf(p) */
const grid=(a,at)=>{const n=at.length,h=a.length/n,o=[];for(let r=0;r<h;r++)for(let c=0;c<n;c++)o.push(a[at[c]*h+r]);return o};
const place=order=>order.map((_,j)=>order.indexOf(j));
/* a word gives an order: its letters in alphabet order, ties from the left */
const orderOf=w=>[...w].map((c,i)=>[c,i]).sort((x,y)=>x[0]<y[0]?-1:x[0]>y[0]?1:x[1]-y[1]).map(x=>x[1]);

/* ---- the wheel machine: up to three wheels and a mirror. Each wheel is a mixed alphabet that turns.
   A letter goes in through the wheels, turns round at the mirror and comes back another way, so the
   same setting both hides and reveals, and no letter ever comes out as itself. ---- */
const WHEELS=[
  {name:'Oak',wire:'GRVALDFUETWNPQYKOHCZIXMBSJ'},
  {name:'Ash',wire:'KMGRFUXOAVYEBWHZJQPIDCNLST'},
  {name:'Elm',wire:'XGYRMSJEDPZHUQNBOWVILFTAKC'}],
MIRROR='LQDCFEJTWGMAKVUYBZXHONISPR';
const inverse=a=>{const o=Array(26);a.forEach((v,i)=>o[v]=i);return o};
const wire=WHEELS.map(w=>nums(w.wire)),erif=wire.map(inverse),mirror=nums(MIRROR);
/* set: {order:[slow, middle, fast], at:[a,b,c]}; a machine with one wheel has lists of one */
const start=set=>set.at.reduce((s,p)=>s*26+p,0),turnsIn=set=>26**set.order.length;
const spots=(s,n)=>{const o=Array(n);for(let i=n-1;i>=0;i--){o[i]=s%26;s=Math.floor(s/26)}return o};
/* the places one letter visits: in, after each wheel, the mirror, and back. For the drawing and for the work. */
const path=(order,at,n)=>{const o=[n];for(let i=order.length-1;i>=0;i--){n=mod(wire[order[i]][mod(n+at[i],26)]-at[i],26);o.push(n)}
  n=mirror[n];o.push(n);for(let i=0;i<order.length;i++){n=mod(erif[order[i]][mod(n+at[i],26)]-at[i],26);o.push(n)}return o};
/* every alphabet the machine can make, one after another: 26 or 17,576 of them */
const books={};
const book=order=>{const id=order.join('');if(books[id])return books[id];const n=order.length,total=26**n,b=new Uint8Array(total*26),t=new Uint8Array(26);
  if(n===1){for(let s=0;s<26;s++)for(let l=0;l<26;l++){const p=path(order,[s],l);b[s*26+l]=p[p.length-1]}return books[id]=b}
  const [x,y,z]=order;
  for(let i=0;i<26;i++)for(let j=0;j<26;j++){for(let l=0;l<26;l++){let v=mod(wire[y][(l+j)%26]-j,26);v=mod(wire[x][(v+i)%26]-i,26);v=mirror[v];v=mod(erif[x][(v+i)%26]-i,26);t[l]=mod(erif[y][(v+j)%26]-j,26)}
    for(let k=0;k<26;k++){const s=((i*26+j)*26+k)*26;for(let l=0;l<26;l++){let v=(wire[z][(l+k)%26]-k+26)%26;b[s+l]=(erif[z][(t[v]+k)%26]-k+26)%26}}}
  return books[id]=b};
/* the fast wheel turns before each letter */
const wheels=(a,set)=>{const b=book(set.order),total=turnsIn(set);let s=start(set);return a.map(n=>{s=(s+1)%total;return b[s*26+n]})};
/* every start at which these sent letters, from place i on, could be this word */
const search=(sent,word,i,order)=>{const b=book(order),total=b.length/26,o=[];next:for(let s=0;s<total;s++){for(let j=0;j<word.length;j++)if(b[(s+i+j+1)%total*26+sent[i+j]]!==word[j])continue next;o.push(s)}return o};

/* ---- counting ---- */
const tally=a=>{const t=Array(26).fill(0);for(const n of a)if(n!=null)t[n]++;return t};
/* how alike two letters picked from the message are: about 1.7 for English in any one alphabet, 1 when every letter is as common as the rest */
const lumps=a=>{const t=tally(a),n=a.length;return n>1?26*t.reduce((s,x)=>s+x*(x-1),0)/(n*(n-1)):0};
/* the same, averaged over n alphabets taking turns */
const lumpsBy=(a,n)=>{let s=0;for(let c=0;c<n;c++)s+=lumps(a.filter((_,i)=>i%n===c));return s/n};
/* chunks of three letters or more that come more than once: [{chunk, at:[..], gap}] longest first */
const repeats=a=>{const s=text(a),seen=new Map(),o=[];for(let i=0;i<=s.length-3;i++){const g=s.slice(i,i+3);if(seen.has(g))seen.get(g).push(i);else seen.set(g,[i])}
  const used=new Set();
  for(const at of seen.values())for(let x=0;x<at.length;x++)for(let y=x+1;y<at.length;y++){let i=at[x],j=at[y];if(used.has(i+','+j))continue;let n=3;while(j+n<s.length&&s[i+n]===s[j+n])n++;for(let k=0;k<=n-3;k++)used.add((i+k)+','+(j+k));o.push({chunk:s.slice(i,i+n),at:[i,j],gap:j-i})}
  return o.sort((p,q)=>q.chunk.length-p.chunk.length||p.at[0]-q.at[0])};
/* the shape of a word or a chunk: PEPPER is 0 1 0 0 1 2 */
const shape=a=>{const m=new Map();return a.map(x=>{if(!m.has(x))m.set(x,m.size);return m.get(x)}).join(' ')};

/* ---- make a message. what: {kind, text, gaps, and the key: k | perm | key | order | sheet | set}
   Back comes the sent letters, the plain letters and how the words are cut. ---- */
const KINDS=['slide','mix','word','grid','both','pad','wheels'];
const hide=w=>{
  const ws=words(w.text),plain=nums(ws.join('')),o={kind:w.kind,plain,cut:ws.map(x=>x.length),gaps:!!w.gaps};let a=plain;
  if(w.kind==='slide')a=slide(a,w.k);
  else if(w.kind==='mix')a=mix(a,w.perm);
  else if(w.kind==='word')a=turns(a,w.key);
  else if(w.kind==='grid'||w.kind==='both'){const n=w.order.length;while(a.length%n)a=a.concat(23);o.filled=a.length-plain.length;o.plain=a;if(o.filled)o.cut=o.cut.concat(o.filled);a=shuffle(a,w.order);if(w.kind==='both')a=slide(a,w.k);o.gaps=false}
  else if(w.kind==='wheels')a=wheels(a,w.set);
  else if(w.kind==='pad'){const w2=words(w.text2),b=nums(w2.join(''));o.plain2=b;o.cut2=w2.map(x=>x.length);o.gaps=false;o.sent2=b.map((n,i)=>(n+w.sheet[i])%26);a=a.map((n,i)=>(n+w.sheet[i])%26)}
  o.sent=a;return o};

/* ---- Morse, for the ear ---- */
const MORSE='.- -... -.-. -.. . ..-. --. .... .. .--- -.- .-.. -- -. --- .--. --.- .-. ... - ..- ...- .-- -..- -.-- --..'.split(' ');

/* ---- a message as text, to give to a friend ---- */
const MARKS='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/* four signs worked out from the plain letters: enough to know a right answer, not enough to find one */
const check=plain=>{let h=0x811c9dc5;for(const n of plain){h^=n+1;h=Math.imul(h,0x01000193)>>>0}h^=h>>>15;h=Math.imul(h,0x2c1b3c6d)>>>0;h^=h>>>12;let s='';for(let i=0;i<4;i++){s+=MARKS[h&31];h>>>=5}return s};
const HEAD='A message for the listening hut',NAMES={slide:'slid alphabet',mix:'mixed alphabet',word:'keyword',grid:'shuffled columns',both:'shuffled and slid',pad:'one sheet, used twice',wheels:'wheel machine'};
const show=(a,cut)=>{if(!cut)return fives(text(a)).join(' ');const s=text(a),o=[];let i=0;for(const n of cut){o.push(s.slice(i,i+n));i+=n}return o.join(' ')};
const pack=(m,opt={})=>{const o=[HEAD];if(opt.tell!==false)o.push('Way: '+NAMES[m.kind]);if(opt.word)o.push('A word that is in it: '+opt.word);
  o.push('',show(m.sent,m.gaps&&m.cut));if(m.kind==='pad')o.push('','Second message:',show(m.sent2));
  o.push('','Check: '+check(m.plain)+(m.kind==='pad'?' '+check(m.plain2):''));return o.join('\n')};
/* reads it back, whatever stands before and after it, even when the lines have run together. Also takes any old hidden text with no lines around it. */
const unpack=t=>{const o={kind:null,word:null,check:null,check2:null,sent:[],sent2:null,cut:[],gaps:false};let s=String(t).replace(/^[ \t]*>[ \t>]*/gm,''),m,two=null;
  const lift=(re,f)=>{if(m=re.exec(s))f(m)},out=()=>{s=s.slice(0,m.index)+'\n'+s.slice(m.index+m[0].length)};
  lift(new RegExp(HEAD.replace(/ /g,'\\s+'),'i'),m=>s=s.slice(m.index+m[0].length));
  lift(/\bcheck:\s*([A-Z2-9]{4})\b(?:[ \t]+([A-Z2-9]{4})\b)?/i,m=>{o.check=m[1].toUpperCase();o.check2=m[2]?m[2].toUpperCase():null;s=s.slice(0,m.index)});
  lift(new RegExp('\\bway:\\s*('+KINDS.map(k=>NAMES[k]).join('|')+')','i'),m=>{o.kind=KINDS.find(k=>NAMES[k]===m[1].toLowerCase());out()});
  lift(/\ba word that is in it:\s*([a-z]+)/i,m=>{o.word=m[1].toUpperCase();out()});
  lift(/\bsecond message:/i,m=>{two=words(s.slice(m.index+m[0].length));s=s.slice(0,m.index)});
  const c=words(s);o.sent=nums(c.join(''));o.cut=c.map(x=>x.length);if(two&&two.length)o.sent2=nums(two.join(''));else o.check2=null;
  const n=o.cut;o.gaps=!o.sent2&&n.length>1&&!(n.slice(0,-1).every(x=>x===5)&&n[n.length-1]<=5);
  if(o.sent2)o.kind=o.kind||'pad';return o};

const api={ABC,num,nums,text,mod,dice,shuffled,words,letters,fives,slide,mix,mixed,inverse,turns,shuffle,grid,place,orderOf,WHEELS,MIRROR,path,wheels,search,book,start,spots,tally,lumps,lumpsBy,repeats,shape,KINDS,hide,MORSE,check,pack,unpack,show,NAMES,HEAD};
if(typeof module!=='undefined')module.exports=api;root.Codes=api;
})(typeof self!=='undefined'?self:globalThis);
