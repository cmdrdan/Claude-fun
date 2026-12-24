/* Breaks messages using only what a player has: the letters that were sent, ordinary English, and now and then one guessed word.
   The page uses it to give true hints on a friend's message. The checks use it to show that every message can be broken. */
(function(root){
'use strict';
const node=typeof module!=='undefined',C=node?require('./core.js'):root.Codes,E=node?require('./english.js'):root.English,T=E.triple;
/* how badly a tally misses the shape of ordinary English when slid back k places; small is good */
const miss=(t,k)=>{let n=0,s=0;for(const x of t)n+=x;for(let p=0;p<26;p++){const e=E.share[p]/100*n,d=t[(p+k)%26]-e;s+=d*d/(e+.35)}return s/(n||1)};
/* the best slide of one tally, and how far ahead of the next best it is */
const fit=a=>{const t=C.tally(a),m=Array.from({length:26},(_,k)=>[miss(t,k),k]).sort((x,y)=>x[0]-y[0]);return{k:m[0][1],lead:m[1][0]/Math.max(m[0][0],1e-9),list:m.map(x=>x[1])}};
const slid=a=>{let best=null;for(const k of fit(a).list.slice(0,8)){const plain=C.slide(a,-k),s=E.score(plain);if(!best||s>best.s)best={k,plain,s}}return best};

/* mixed alphabet: start from the order of the tally, then swap letters as long as the message gets more English */
const mixed=(a,opt={})=>{const r=C.dice(opt.seed||5),t=C.tally(a),used=[];for(let i=0;i<26;i++)if(t[i])used.push(i);
  const byCount=Array.from({length:26},(_,i)=>i).sort((x,y)=>t[y]-t[x]),common=C.nums(E.order);let best=null;const n=a.length;
  const at=Array.from({length:26},()=>[]);for(let i=0;i<n-2;i++)for(const x of new Set([a[i],a[i+1],a[i+2]]))at[x].push(i);
  const fixed=opt.fixed||{};
  for(let go=0;go<(opt.tries||12);go++){
    const m=Array(26);byCount.forEach((c,i)=>m[c]=common[i]);
    if(go)for(let i=0;i<4+go*2;i++){const x=Math.floor(r()*26),y=Math.floor(r()*26);[m[x],m[y]]=[m[y],m[x]]}
    for(const c in fixed){const x=+c,y=m.indexOf(fixed[c]);[m[x],m[y]]=[m[y],m[x]]}
    const val=i=>T[m[a[i]]*676+m[a[i+1]]*26+m[a[i+2]]],v=new Float64Array(n);let s=0;for(let i=0;i<n-2;i++)s+=v[i]=val(i);
    for(let better=true;better;){better=false;
      for(let x=0;x<26;x++){if(x in fixed)continue;for(let y=x+1;y<26;y++){if(y in fixed||(!t[x]&&!t[y]))continue;[m[x],m[y]]=[m[y],m[x]];
        let d=0;const lx=at[x],ly=at[y];for(const i of lx)d+=val(i)-v[i];for(const i of ly){const p=a[i],q=a[i+1],z=a[i+2];if(p!==x&&q!==x&&z!==x)d+=val(i)-v[i]}
        if(d>1e-9){s+=d;for(const i of lx)v[i]=val(i);for(const i of ly)v[i]=val(i);better=true}else[m[x],m[y]]=[m[y],m[x]]}}}
    if(!best||s>best.s)best={s,map:m.slice()}}
  best.plain=a.map(x=>best.map[x]);best.s/=Math.max(1,n-2);return best};

/* keyword: how many strips. Lumpiness first, with the repeats as a second voice; short beats long when both will do */
const strips=(a,most=10)=>{const rep=C.repeats(a);let best=null;for(let n=2;n<=Math.min(most,Math.floor(a.length/8));n++){const l=C.lumpsBy(a,n),hit=rep.reduce((s,r)=>s+(r.gap%n?0:r.chunk.length-2),0)/Math.max(1,rep.reduce((s,r)=>s+r.chunk.length-2,0)),v=l+hit*.35-n*.012;if(!best||v>best.v)best={n,v}}return best?best.n:0};
/* with no number given: the likeliest one, or a smaller one that goes into it and reads as well */
const turned=(a,n)=>{if(!n){n=strips(a);let best=null;for(let d=1;d<=n;d++)if(n%d===0){const r=turned(a,d);if(!best||r.s>best.s+.02)best=r}return best}const cols=Array.from({length:n},(_,c)=>fit(a.filter((_,i)=>i%n===c)).list.slice(0,8)),key=cols.map(l=>l[0]);
  const sc=()=>E.score(C.turns(a,key,true));let s=sc();for(let pass=0;pass<4;pass++){let moved=false;for(let c=0;c<n;c++){const was=key[c];let keep=was;for(const k of cols[c]){key[c]=k;const v=sc();if(v>s+1e-9){s=v;keep=k;moved=true}}key[c]=keep}if(!moved)break}
  return{n,key,plain:C.turns(a,key,true),s}};

/* shuffled columns: which full grids are possible, and the best order of the columns in one of them */
const widths=(len,most=14)=>{const o=[];for(let n=2;n<=Math.min(most,len/2);n++)if(len%n===0)o.push(n);return o};
const pairs=(()=>{let t=null;return()=>{if(t)return t;t=new Float64Array(676);for(let i=0;i<676;i++){let s=0;for(let k=0;k<26;k++)s+=10**T[i*26+k];t[i]=Math.log10(s)}return t}})();
/* how well column y of the letters a, in columns of h, goes to the right of column x: the rows that get a stitch, more of them for a better pair */
const stitches=(a,h,x,y)=>{const P=pairs(),v=Array.from({length:h},(_,r)=>P[a[x*h+r]*26+a[y*h+r]]),k=Math.round(Math.max(0,Math.min(1,(v.reduce((s,q)=>s+q)/h+3)/.75))*h);return v.map((q,r)=>[q,r]).sort((p,q)=>q[0]-p[0]).slice(0,k).map(q=>q[1])};
const ordered=(a,n)=>{const h=a.length/n,P=pairs(),J=Array.from({length:n},(_,x)=>Array.from({length:n},(_,y)=>{let s=0;for(let r=0;r<h;r++)s+=P[a[x*h+r]*26+a[y*h+r]];return s/h}));
  let beam=Array.from({length:n},(_,i)=>({at:[i],s:0}));for(let d=1;d<n;d++){const next=[];for(const b of beam)for(let y=0;y<n;y++)if(!b.at.includes(y))next.push({at:b.at.concat(y),s:b.s+J[b.at[d-1]][y]});next.sort((x,y)=>y.s-x.s);beam=next.slice(0,600)}
  let best=null;for(const b of beam.slice(0,300)){const plain=C.grid(a,b.at),s=E.score(plain);if(!best||s>best.s)best={at:b.at,plain,s}}
  for(let go=true;go;){go=false;for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(i!==j){const at=best.at.slice();at.splice(j,0,at.splice(i,1)[0]);const plain=C.grid(a,at),s=E.score(plain);if(s>best.s+1e-9){best={at,plain,s};go=true}}}
  return best};
const gridded=(a,most)=>{let best=null;for(const n of widths(a.length,most||9)){if(n<3)continue;const b=ordered(a,n);if(!best||b.s>best.s)best=Object.assign(b,{n})}return best};

/* two messages on one sheet: walk along both at once, keeping the likeliest pairs of readings */
const paired=(a,b,opt={})=>{const n=Math.min(a.length,b.length),d=a.slice(0,n).map((x,i)=>C.mod(x-b[i],26)),known=opt.known||{},keep=opt.keep||1500;
  let beam=[{p:null,x:0,y:0,x1:0,y1:0,s:0}];
  for(let i=0;i<n;i++){const next=new Map();for(const q of beam)for(let y=0;y<26;y++){const x=(y+d[i])%26;if(known[i]!=null&&known[i]!==x)continue;
      const s=q.s+(i>1?T[q.x1*676+q.x*26+x]+T[q.y1*676+q.y*26+y]:0),k=((q.x*26+q.y)*26+y),o=next.get(k);if(!o||s>o.s)next.set(k,{p:q,x,y,x1:q.x,y1:q.y,s})}
    beam=[...next.values()].sort((u,v)=>v.s-u.s).slice(0,keep)}
  const o=[],e=[];for(let q=beam[0];q.p;q=q.p){o.unshift(q.x);e.unshift(q.y)}return{plain:o,plain2:e,s:beam[0].s/Math.max(1,2*(n-2))}};

/* wheels: a guessed word, tried at every place where no letter would become itself, from every start */
const stops=(a,word,order,opt={})=>{const w=C.nums(word),o=[];for(let i=opt.from||0;i<=Math.min(opt.to==null?1e9:opt.to,a.length-w.length);i++){if(w.some((x,j)=>x===a[i+j]))continue;for(const s of C.search(a,w,i,order)){o.push({at:C.spots(s,order.length),i,order});if(o.length>=(opt.most||400))return o}}return o};
const ORDERS=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]],SINGLE=[[0],[1],[2]];
const wheeled=(a,word,orders)=>{let best=null;for(const order of orders||SINGLE.concat(ORDERS))for(const s of stops(a,word,order)){const plain=C.wheels(a,{order,at:s.at}),v=E.score(plain);if(!best||v>best.s)best={order,at:s.at,plain,s:v,i:s.i}}return best};

/* everything at once, for a friend's message: returns {kind, plain, ...} or null. sure(plain) says whether the check line agrees. */
const solve=(m,sure)=>{const a=m.sent,ok=(kind,r)=>r&&(!sure||sure(r.plain))?Object.assign({kind},r):null,want=k=>!m.kind||m.kind===k;let r;
  if(want('slide')){for(let k=0;k<26;k++){const plain=C.slide(a,-k);if(sure&&sure(plain))return{kind:'slide',k,plain}}if(!sure&&(r=ok('slide',slid(a)))&&r.s>-4.2)return r}
  if(want('word')&&a.length>20){for(const n of [strips(a),2,3,4,5,6,7,8,9,10])if(n>1&&(r=ok('word',turned(a,n)))&&(sure||r.s>-4.1))return r}
  if(want('grid')&&(r=ok('grid',gridded(a)))&&(sure||r.s>-4))return r;
  if(want('both'))for(const k of fit(a).list.slice(0,sure?6:1)){r=gridded(C.slide(a,-k));if(r&&(r=ok('both',Object.assign(r,{k})))&&(sure||r.s>-4))return r}
  if(want('wheels')&&m.word&&(r=ok('wheels',wheeled(a,m.word)))&&(sure||r.s>-4.3))return r;
  if(want('mix')&&a.length>30){r=mixed(a,{tries:24});if(!sure)return r.s>-4?Object.assign({kind:'mix'},r):null;
    /* rare letters may still be swapped: try the near misses against the check line */
    const m=r.map,t=C.tally(a),swap=(x,y)=>{const q=m[x];m[x]=m[y];m[y]=q},test=()=>{const plain=a.map(x=>m[x]);return sure(plain)?{kind:'mix',map:m.slice(),plain}:null};let hit=test();if(hit)return hit;
    const rare=C.nums(C.ABC).filter(c=>t[c]<=a.length*.035),pairs2=rare.flatMap((x,i)=>rare.slice(i+1).filter(y=>t[x]||t[y]).map(y=>[x,y]));
    for(const [x,y] of pairs2){swap(x,y);if(hit=test())return hit;swap(x,y)}
    for(let i=0;i<pairs2.length;i++)for(let j=0;j<pairs2.length;j++){if(i===j)continue;swap(...pairs2[i]);swap(...pairs2[j]);if(hit=test())return hit;swap(...pairs2[j]);swap(...pairs2[i])}}
  return null};
const api={miss,fit,slid,mixed,strips,turned,widths,ordered,gridded,paired,stops,wheeled,ORDERS,solve,pairs,stitches};
if(node)module.exports=api;root.Crack=api;
})(typeof self!=='undefined'?self:globalThis);
