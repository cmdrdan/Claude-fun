/* What a player has done to a message so far, and what the message looks like because of it.
   Everything the tools do goes through here, so that the page, the hints and the checks agree. */
(function(root){
'use strict';
const node=typeof module!=='undefined',C=node?require('./core.js'):root.Codes,K=node?require('./crack.js'):root.Crack;
/* a clean desk for a message. k: the paper strip. map: the pencil alphabet, sent letter to plain letter. n, key: strips taking turns.
   at: the columns. known: letters of the first of two messages. order, pos: the wheels. slip: the word slip. */
const blank=p=>({tool:p.tools[0],k:0,map:{},n:0,key:[],at:[],known:{},order:p.kind==='wheels'?(p.swap?[0,1,2]:p.key&&p.key.set?p.key.set.order.slice():p.wheels||[0,1,2]):[0,1,2],pos:p.kind==='wheels'&&p.key&&p.key.set?p.key.set.at.map(()=>0):[0,0,0],slip:{w:'',i:0,row:0}});
const slid=(p,s)=>s.k?C.slide(p.sent,-s.k):p.sent;
/* the plain letters as they stand, null where nothing is known yet */
const reading=(p,s,tool=s.tool)=>{
  if(tool==='strip')return slid(p,s);
  if(tool==='alphabet'||tool==='slip')return p.sent.map(n=>s.map[n]==null?null:s.map[n]);
  if(tool==='turns')return p.sent.map((n,i)=>s.n&&s.key[i%s.n]!=null?C.mod(n-s.key[i%s.n],26):null);
  if(tool==='grid')return s.at.length?C.grid(slid(p,s),s.at):slid(p,s);
  if(tool==='pair')return p.sent.map((n,i)=>s.known[i]==null?null:s.known[i]);
  if(tool==='wheels')return C.wheels(p.sent,{order:s.order,at:s.pos})};
/* the same place in the other of two messages: their difference is known, the sheet is not */
const partner=(p,i,x,row)=>{const d=p.sent[i]-p.sent2[i];return C.mod(row?x+d:x-d,26)};
const second=(p,s)=>p.sent2.map((n,i)=>s.known[i]==null?null:partner(p,i,s.known[i],0));
const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
/* read to the end? For a friend's message nobody knows the plain letters, but the check line can tell. */
const done=(p,s,tool=s.tool)=>{const r=reading(p,s,tool);if(!r||r.some(x=>x==null))return false;if(p.plain)return same(r,p.plain);return!!p.check&&C.check(r)===p.check&&(!p.check2||C.check(second(p,s))===p.check2)};

/* a guessed word on a mixed alphabet, laid down at place i: which letters cannot be right, and why */
const lay=(sent,map,w,i)=>{const seen={},back={},bad=[];for(const c in map)back[map[c]]=+c;
  w.forEach((x,j)=>{const c=sent[i+j];let why=null;if(map[c]!=null&&map[c]!==x)why={is:'pencil',c,x,was:map[c]};else if(map[c]==null&&back[x]!=null&&back[x]!==c)why={is:'taken',c,x,by:back[x]};else if(seen[c]!=null&&seen[c]!==x)why={is:'two',c,x,was:seen[c]};
    else for(const d in seen)if(+d!==c&&seen[d]===x){why={is:'twice',c,x,by:+d};break}
    if(seen[c]==null)seen[c]=x;if(why)bad.push(Object.assign(why,{j}))});return bad};
const fits=(sent,map,word)=>{const w=C.nums(word),o=[];if(w.length)for(let i=0;i+w.length<=sent.length;i++)if(!lay(sent,map,w,i).length)o.push(i);return o};
/* the wheel machine never turns a letter into itself */
const barred=(sent,word)=>{const w=C.nums(word),o=[];if(w.length)for(let i=0;i+w.length<=sent.length;i++)if(w.some((x,j)=>sent[i+j]===x))o.push(i);return o};

/* one letter of pencil. A plain letter can stand under only one sent letter, so writing it twice moves it. */
const write=(s,c,x)=>{let from=null;for(const d in s.map)if(s.map[d]===x&&+d!==c){from=+d;delete s.map[d]}if(x==null)delete s.map[c];else s.map[c]=x;return from};
const strips=(s,n)=>{if(n===s.n)return;s.n=n;s.key=Array(n).fill(null)};
const columns=(s,n)=>{if(n===s.at.length)return;s.at=Array.from({length:n},(_,i)=>i)};
const shift=(at,from,to)=>{const a=at.slice();a.splice(to,0,a.splice(from,1)[0]);return a};
const api={blank,reading,second,partner,done,lay,fits,barred,write,strips,columns,shift,same,slid};
if(node)module.exports=api;root.Moves=api;
})(typeof self!=='undefined'?self:globalThis);
