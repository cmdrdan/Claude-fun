/* Hints. Each one is a list of lines, from a nudge to the next concrete move, worked out from the message and from what the player has done.
   Every line carries what it claims in a form the checks can test: {say, claims, look}. look: places in the message to point at. */
(function(root){
'use strict';
const node=typeof module!=='undefined',C=node?require('./core.js'):root.Codes,E=node?require('./english.js'):root.English,K=node?require('./crack.js'):root.Crack,M=node?require('./moves.js'):root.Moves,L=node?require('./lexicon.js'):root.Lexicon;
const A=n=>C.ABC[n],NUM=['no','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen'],num=n=>NUM[n]||String(n),cap=s=>s[0].toUpperCase()+s.slice(1),
  times=n=>n===1?'once':n===2?'twice':num(n)+' times',list=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1],
  nth=n=>['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth','eleventh','twelfth'][n-1]||n+(n%10===1&&n%100!==11?'st':n%10===2&&n%100!==12?'nd':n%10===3&&n%100!==13?'rd':'th');
const range=(i,n)=>Array.from({length:n},(_,j)=>i+j),top=t=>t.reduce((b,x,i)=>x>t[b]?i:b,0);
const vowel=x=>'AEIOFHLMNRSX'.includes(A(x))?'an '+A(x):'a '+A(x);
/* the words of the plain message with their places */
const wordsOf=cut=>{let i=0;return cut.map(n=>{const r={i,n};i+=n;return r})};
const line=(say,claims,look)=>({say,claims:claims||[],look:look||[]});

/* ---- the paper strip ---- */
const strip=(p,s,k)=>{const plain=C.slide(p.sent,-k),out=[],set=line(`Slide the strip until ${A(0)} sits under ${A(k)}.`,[{is:'slide',k}]);
  if(!p.tally&&p.gaps){const ws=wordsOf(p.cut),the=ws.filter(w=>C.text(plain.slice(w.i,w.i+w.n))==='THE'),pick=the.length?the:ws.filter(w=>w.n===2||w.n===3).slice(0,1),w=pick[0];
    if(w){const c=C.text(p.sent.slice(w.i,w.i+w.n)),n=ws.filter(v=>v.n===w.n&&C.text(p.sent.slice(v.i,v.i+v.n))===c).length,look=ws.filter(v=>C.text(p.sent.slice(v.i,v.i+v.n))===c).flatMap(v=>range(v.i,v.n));
      out.push(line(`Slide a little at a time, and watch one short word. ${c} is a good one. When it turns into a real word, look at the rest.`,[{is:'word',w:c,n}],look));
      if(the.length)out.push(line(`The most common word of three letters is THE. Could ${c} be THE?`,[{is:'reads',i:w.i,w:'THE'}],look));
      out.push(line(`Slide the strip until ${A(plain[w.i])} sits under ${A(p.sent[w.i])}.`,[{is:'slide',k}]));return out}}
  const t=C.tally(p.sent),c=top(t),e=C.mod(4+k,26);
  out.push(line('Compare the bars above the ruler with the bars below. Look for the tallest one, and for places where several are missing side by side.'));
  if(c===e)out.push(line(`The tallest bar in the message is ${A(c)}. In most English writing that is E.`,[{is:'tallest',c},{is:'maps',c,x:4}]),line(`Slide the strip until E sits under ${A(c)}.`,[{is:'slide',k}]));
  else out.push(line(`The tallest bar in the message is ${A(c)}, but it is not E this time. Match the whole shape, not just one bar.`,[{is:'tallest',c},{is:'not',c,x:4}]),set);
  return out};

/* ---- the pencil alphabet and the word slip ---- */
const part=(cut,plain,seen)=>{/* words with something missing: the easiest to finish first */
  return wordsOf(cut).map(w=>{const miss=new Set();for(let i=w.i;i<w.i+w.n;i++)if(!seen(i))miss.add(plain[i]);return{...w,miss:[...miss]}}).filter(w=>w.miss.length).sort((a,b)=>a.miss.length-b.miss.length||(b.n-b.miss.length)-(a.n-a.miss.length)||a.i-b.i)};
const face=(i,n,at)=>range(i,n).map(j=>{const x=at(j);return x==null?'?':A(x)}).join('');
const alphabet=(p,s)=>{const plain=p.plain,truth={};p.sent.forEach((c,i)=>truth[c]=plain[i]);const now=i=>s.map[p.sent[i]],ws=wordsOf(p.cut),t=C.tally(p.sent);
  const wrong=Object.keys(s.map).map(Number).filter(c=>truth[c]!=null&&s.map[c]!==truth[c]);
  if(wrong.length){const c=wrong.sort((a,b)=>t[b]-t[a])[0],w=ws.filter(w=>range(w.i,w.n).some(i=>p.sent[i]===c)).sort((a,b)=>range(b.i,b.n).filter(i=>now(i)!=null).length/b.n-range(a.i,a.n).filter(i=>now(i)!=null).length/a.n||b.n-a.n)[0],f=face(w.i,w.n,now);
    return[line(wrong.length===1?'One of your pencil letters is wrong. Read the message through and see where it stops making sense.':`${cap(num(wrong.length))} of your pencil letters are wrong. Read the message through and see where it stops making sense.`,[{is:'wrongs',n:wrong.length}]),
      line(p.gaps?`This word cannot be right: ${f}. Something in it is wrong.`:`Look at this stretch: ${f}. It is one whole word, and something in it is wrong.`,[{is:'face',i:w.i,w:f},{is:'badIn',i:w.i,n:w.n}],range(w.i,w.n)),
      line(`${A(c)} is not ${A(s.map[c])}. Rub it out.`,[{is:'wrong',c,x:s.map[c]}],p.sent.flatMap((x,i)=>x===c?[i]:[]))]}
  const has=x=>Object.values(s.map).includes(x),sentFor=x=>+Object.keys(truth).find(c=>truth[c]===x);
  if(!has(4)&&plain.includes(4)){const e=sentFor(4),c=top(t);
    if(c===e)return[line('Look at the bars over the pencil alphabet. One letter is used more than any other.',[{is:'tallest',c}]),line(`${A(c)} comes ${times(t[c])}. In most English writing the most common letter is E.`,[{is:'count',c,n:t[c]},{is:'maps',c,x:4}]),line(`Write E under ${A(c)}.`,[{is:'maps',c,x:4}])];
    const rank=t.map((n,i)=>[n,i]).sort((a,b)=>b[0]-a[0]).slice(0,5).map(x=>x[1]);
    return[line(`The tallest bar is ${A(c)}, but it is not E this time. E is another tall one.`,[{is:'tallest',c},{is:'not',c,x:4}]),...(rank.includes(e)?[line(`E is one of these five: ${list(rank.slice().sort((a,b)=>a-b).map(A))}.`,[{is:'oneOf',x:4,cs:rank}])]:[]),line(`Write E under ${A(e)}. It comes ${times(t[e])}.`,[{is:'maps',c:e,x:4},{is:'count',c:e,n:t[e]}])]}
  if(!p.gaps&&p.word){const at=C.text(plain).lastIndexOf(p.word),w=C.nums(p.word);if(at>=0&&w.some((x,j)=>now(at+j)==null)){const f=M.fits(p.sent,s.map,p.word),end=at+w.length===plain.length;
    return[line(p.ask||`You know one word that is in this message: ${p.word}. Put it on the word slip.`,p.ask?[]:[{is:'has',i:at,w:p.word}]),
      line(`Type ${p.word} on the word slip. It can stand in ${f.length===1?'only one place':num(f.length)+' places'}${end?', and one of them is the very end':''}.`.replace('only one place, and one of them is the very end','only one place: the very end'),[{is:'fits',w:p.word,n:f.length},{is:'has',i:at,w:p.word}]),
      line(end?`${p.word} is the end of the message. Move the slip there and write it in.`:`${p.word} begins at letter ${at+1}. Move the slip there and write it in.`,[{is:'has',i:at,w:p.word}],range(at,w.length))]}}
  if(p.gaps){const one=ws.filter(w=>w.n===1&&now(w.i)==null)[0];if(one){const c=p.sent[one.i],x=plain[one.i],k=ws.filter(w=>w.n===1&&p.sent[w.i]===c).length;
      if(x===0||x===8){const other=x?0:8,known=has(other);return[line('Look for words of one letter. English has only two of them.',[{is:'word',w:A(c),n:k}],ws.filter(w=>w.n===1).map(w=>w.i)),line(known?`${A(c)} stands alone ${times(k)}. The two words of one letter are A and I, and you have already used ${A(other)}.`:`${A(c)} stands alone ${times(k)}. It must be A or I.`,known?[{is:'word',w:A(c),n:k},{is:'penciled',x:other}]:[{is:'word',w:A(c),n:k},{is:'oneOfPlain',c,xs:[0,8]}]),line(`Write ${A(x)} under ${A(c)}.`,[{is:'maps',c,x}])]}}
    const the=ws.filter(w=>C.text(plain.slice(w.i,w.i+w.n))==='THE');if(the.length>1&&range(the[0].i,2).some(i=>now(i)==null)){const w=the[0],c=C.text(p.sent.slice(w.i,w.i+3)),look=the.flatMap(v=>range(v.i,3)),miss=range(w.i,2).find(i=>now(i)==null);
      return[line('Look for a word of three letters that keeps coming back.',[],look),line(`${c} comes ${times(the.length)}. The most common word of three letters in English is THE.`,[{is:'word',w:c,n:the.length},{is:'reads',i:w.i,w:'THE'}],look),line(`Write ${A(plain[miss])} under ${A(p.sent[miss])}.`,[{is:'maps',c:p.sent[miss],x:plain[miss]}])]}}
  const w=part(p.cut,plain,i=>now(i)!=null)[0],f=face(w.i,w.n,now),i=range(w.i,w.n).find(j=>now(j)==null),c=p.sent[i],x=plain[i],look=range(w.i,w.n);
  return[line(p.gaps?`Look at this word: ${f}. What could it be?`:`Look at this stretch: ${f}. It is one whole word.`,[{is:'face',i:w.i,w:f},{is:'wordAt',i:w.i,n:w.n}],look),
    line(w.miss.length===1?`Only one letter is missing there, and it comes ${times(t[c])} in the message.`:`${cap(num(w.miss.length))} letters are missing there. The first of them comes ${times(t[c])} in the message.`,[{is:'missing',i:w.i,n:w.n,m:w.miss.length},{is:'count',c,n:t[c]}],look),line(`Write ${A(x)} under ${A(c)}.`,[{is:'maps',c,x}],look)]};

/* ---- strips taking turns ---- */
const turning=(p,s)=>{const key=p.key.key,n=key.length;
  if(!s.n||s.n%n){const reps=C.repeats(p.sent),good=reps.filter(r=>r.gap%n===0).sort((a,b)=>b.chunk.length-a.chunk.length)[0],fit=range(2,9).filter(k=>reps.slice(0,5).every(r=>r.gap%k===0)),big=fit.length>1&&fit[fit.length-1]%n===0,out=[];
    out.push(line(good?'Look at the chunks that come twice. How far apart are they? The number of strips has to go into that distance a whole number of times.'+(big?' More than one number fits every distance here, so take the largest.':''):'Try a few numbers of strips, and look for the one that makes the bars lumpy.',good&&big?[{is:'largest',k:fit[fit.length-1]}]:[]));
    if(good)out.push(line(`${good.chunk} comes twice, ${good.gap} letters apart. So ${n} strips would do: ${good.gap} is ${n} times ${good.gap/n}.`,[{is:'chunk',w:good.chunk,at:good.at,gap:good.gap},{is:'divides',n,gap:good.gap}],good.at.flatMap(i=>range(i,good.chunk.length))));
    out.push(line(`Set the number of strips to ${n}.`,[{is:'strips',n}]));return out}
  const want=c=>key[c%n],off=range(0,s.n).filter(c=>s.key[c]!=null&&s.key[c]!==want(c)),un=range(0,s.n).filter(c=>s.key[c]==null),right=s.n-off.length-un.length;
  const c=off.length?off[0]:un[0],col=p.sent.filter((_,i)=>i%s.n===c),t=C.tally(col),big=top(t),e=C.mod(4+want(c),26),lies=!off.length&&!want(c),out=[],every=`every ${nth(s.n)} letter`;
  if(!off.length&&s.n===n&&right>=n/2&&right<n&&p.key.word){const f=range(0,n).map(j=>s.key[j]==null?'?':A(s.key[j])).join('');out.push(line(`Look at the letters above A. So far they spell ${f}. It is a word. Which one?`,[{is:'keyFace',w:f}]))}
  else out.push(line(off.length?`Strip ${c+1} is not in the right place yet. It reads ${every}, and those letters do not look like English.`:lies?`Strip ${c+1} reads ${every}. Compare its bars with the bars of ordinary English before you slide it.`:`Strip ${c+1} reads ${every}. Slide it until its bars match the bars of ordinary English.`,off.length?[{is:'offKey',c}]:[{is:'unset',c}],p.sent.flatMap((_,i)=>i%s.n===c?[i]:[])));
  if(big===e&&t.filter(v=>v===t[big]).length===1)out.push(line(e===4?`The tallest bar of strip ${c+1} is E, and it stands for itself.`:`The tallest bar of strip ${c+1} is ${A(big)}, and it is E.`,[{is:'tallestIn',n:s.n,c,l:big},{is:'keyMaps',c,l:big,x:4}]));
  else out.push(line(`E is not the tallest bar of strip ${c+1}. There, ${e===4?'E stands for itself and comes':`E is hidden as ${A(e)}, which comes`} ${times(t[e]).replace('no times','not at all')}.`,[{is:'keyMaps',c,l:e,x:4},{is:'countIn',n:s.n,c,l:e,k:t[e]}]));
  /* a strip whose letter is A has nowhere to slide to: it only has to be set */
  out.push(line(lies?`Strip ${c+1} already lies in the right place, with A under A. Press “Set it at A”.`:`Slide strip ${c+1} until A sits under ${A(want(c))}.`,[{is:'key',c,l:want(c)}].concat(lies?[{is:'lies',c}]:[])));return out};

/* ---- the column grid ---- */
const GOOD='TH HE IN ER AN RE ON AT EN ND TI ES OR TE OF ED IS IT AL AR ST TO NT NG SE HA OU LE VE ME LL'.split(' ');
const columns=(p,s)=>{const order=p.key.order,n=order.length,a=M.slid(p,s),want=C.place(order),h=a.length/n;
  if(s.at.length!==n){const w=K.widths(a.length),other=w.filter(x=>x>=4&&x<=10);
    return[line(`There are ${a.length} letters. A full grid with no empty corner must have a number of columns that goes into ${a.length} exactly.`,[{is:'length',n:a.length}]),line(other.length>1?`Try ${list(other.map(String)).replace(/ and (\d+)$/,' or $1')} columns. With the right number, every row gets its fair share of vowels.`:`Only one number between 4 and 10 will do.`,[{is:'widths',list:other}]),line(`Make it ${n} columns.`,[{is:'cols',n}])]}
  /* join up neighbours: the pair of columns with the most telling rows that does not stand together yet */
  let best=null;for(let j=0;j<n-1;j++){const x=want[j],y=want[j+1],i=s.at.indexOf(x);if(s.at[i+1]===y)continue;let v=0,rows=[];for(let r=0;r<h;r++){const q=A(a[x*h+r])+A(a[y*h+r]),g=GOOD.indexOf(q);if(g>=0){v+=1;rows.push([g,r,q])}if(q==='QU'){v+=5;rows.push([-1,r,q])}}rows.sort((u,w)=>u[0]-w[0]);if(!best||v>best.v)best={v,x,y,rows}}
  if(!best)return[line('Every column has the right neighbour.')];
  const {x,y,rows}=best,nx=x+1,ny=y+1,out=[];
  out.push(line(rows.length&&rows[0][0]<4?'Look for a T that needs an H, or an H that needs an E, and see which two columns give you that pair in more than one row.':'Look for two columns that make good pairs in several rows at once. The stitches between the columns show where that happens.'));
  if(rows.length){const u=[...new Set(rows.map(r=>r[2]))].slice(0,3),r=rows.filter(q=>u.includes(q[2]));out.push(line(`Try column ${nx} with column ${ny} to the right of it. In ${rows.length===1?'one row':num(rows.length)+' rows'} they make a common pair: ${list(u)}${rows.length>u.length?', for example':''}.`,[{is:'after',x,y},{is:'pairs',x,y,n:rows.length,some:u}]))}
  out.push(line(`Put column ${ny} right after column ${nx}.`,[{is:'after',x,y}]));return out};

/* ---- two messages on one sheet ---- */
const pair=(p,s)=>{const plain=[p.plain,p.plain2],cut=[p.cut,p.cut2],n=plain[0].length,side=['top','bottom'],known=i=>s.known[i]!=null,got=range(0,n).filter(known),wrong=got.filter(i=>s.known[i]!==plain[0][i]);
  if(wrong.length){let a=wrong[0],b=a;while(wrong.includes(b+1))b++;const span=a===b?`letter ${a+1}`:`letters ${a+1} to ${b+1}`;
    return[line('Some of what you have written does not make sense in both messages at once. Read the two lines again.',[{is:'padWrong',n:wrong.length}]),line(`The trouble starts at letter ${a+1}.`,[{is:'firstWrong',i:a}],[a]),line(`Rub out ${span}.`,[{is:'spanWrong',a,b}],range(a,b-a+1))]}
  if(!got.length){const r=p.wordRow||0,i=C.text(plain[r]).indexOf(p.word),many=C.text(plain[0]).includes(p.word)&&C.text(plain[1]).includes(p.word);
    return[line(p.ask||`You know one word that is in there somewhere: ${p.word}. Put it on the word slip and move it along. Watch what the other message says.`,p.ask?[]:[{is:'hasIn',r,i,w:p.word}]),
      line(p.ask?`Pepper begins with “Good evening, Salt”. Type GOODEVENINGSALT for the ${side[r]} message.`:`${p.word} is in the ${side[r]} message.`,[{is:'hasIn',r,i,w:p.word}]),line(i?`It begins at letter ${i+1} of the ${side[r]} message.`:`Lay it at the very beginning of the ${side[r]} message, and write it in.`,[{is:'hasIn',r,i,w:p.word}],range(i,p.word.length))]}
  /* the word most nearly finished, in either message */
  const c=[0,1].flatMap(r=>wordsOf(cut[r]).map(w=>({...w,r,have:range(w.i,w.n).filter(known).length}))).filter(w=>w.have<w.n);
  c.sort((a,b)=>(b.have/b.n)-(a.have/a.n)||b.have-a.have||a.n-b.n);
  let w=c[0];if(!w.have){const edge=v=>(known(v.i-1)||known(v.i+v.n));w=c.find(edge)||w}
  const f=face(w.i,w.n,i=>known(i)?plain[w.r][i]:null),look=range(w.i,w.n);let i=look.find(j=>!known(j)&&(known(j-1)));if(i==null)i=look.filter(j=>!known(j)).reverse().find(j=>known(j+1));if(i==null)i=look.find(j=>!known(j));
  return[line(w.have?`Look at the ${side[w.r]} message, at letter ${w.i+1}. A word there is begun but not finished: ${f.replace(/\?+$/,'…').replace(/^\?+/,'…')}`:`The next word to find is in the ${side[w.r]} message, at letter ${w.i+1}.`,w.have?[{is:'faceIn',r:w.r,i:w.i,w:f}]:[{is:'wordIn',r:w.r,i:w.i,n:w.n}],look),
    line(w.have?`The whole word has ${num(w.n)} letters: ${f}`:`It has ${num(w.n)} letter${w.n===1?'':'s'}, and it begins with ${A(plain[w.r][w.i])}.`,[{is:'wordIn',r:w.r,i:w.i,n:w.n}].concat(w.have?[{is:'faceIn',r:w.r,i:w.i,w:f}]:[{is:'letterIn',r:w.r,i:w.i,x:plain[w.r][w.i]}]),look),
    line(`Letter ${i+1} of the ${side[w.r]} message is ${A(plain[w.r][i])}.`,[{is:'letterIn',r:w.r,i,x:plain[w.r][i]}],[i])]};

/* ---- the wheel machine ---- */
const machine=(p,s)=>{const set=p.key.set,W=C.WHEELS,name=i=>W[i].name,at=p.word?C.text(p.plain).lastIndexOf(p.word):-1,end=at+(p.word||'').length===p.sent.length;
  if(set.order.length===1)return[line('Turn the wheel one place at a time and watch the message. One place out of 26 turns all of it into English.'),
    at>=0?line(end&&p.id==='m10'?`Watch only the last ${num(p.word.length)} letters. Pepper always ends in the same way: they should read ${p.word}.`:`${p.word} is in it. It begins at letter ${at+1}. Watch that place while you turn.`,[{is:'has',i:at,w:p.word}],range(at,p.word.length)):line('Watch the first few letters only. It is quicker than reading everything.'),
    line(`Turn the wheel to ${A(set.at[0])}.`,[{is:'wheelAt',at:set.at}])];
  if(p.word&&s.slip.w!==p.word)return[line(p.ask||`You know one word that is in this message. Put it on the word slip.`),line(`The word is ${p.word}. Type it on the word slip, then let the machine look for it.`,[{is:'has',i:at,w:p.word}])];
  if(!M.same(s.order,set.order))return[line('If the machine finds nothing for a word you are sure of, then the wheels stand in the wrong order. Swap two of them and let it look again.',[{is:'orderWrong'}]),line(`${name(set.order[0])} belongs on the left.`,[{is:'wheelIn',slot:0,w:set.order[0]}]),line(`The order is ${list(set.order.map(name))}, from left to right.`,[{is:'order',order:set.order}])];
  return[line('The wheels stand in the right order, and the word on the slip is right. Let the machine look for it.',[{is:'orderRight'},...(p.word?[{is:'has',i:at,w:p.word}]:[])]),line(`When the machine stops, read what the whole message says. ${p.word?`The right stop has ${p.word} at letter ${at+1}.`:''}`,p.word?[{is:'has',i:at,w:p.word}]:[]),line(`Turn the wheels to ${set.at.map(A).join(' ')}.`,[{is:'wheelAt',at:set.at}])]};

/* the hint for this message as it stands. Returns {id, tool, lines}; tool is the one the hint is about. */
const hint=(p,s)=>{let tool,lines;const kind=p.kind,read=p.tools.find(t=>M.done(p,s,t));if(read)return{id:'done',tool:read,lines:[line('You have read it all.')]};
  if(kind==='slide'){tool='strip';lines=strip(p,s,p.key.k)}
  else if(kind==='mix'){lines=alphabet(p,s);tool='alphabet'}
  else if(kind==='word'){tool='turns';lines=turning(p,s)}
  else if(kind==='pad'){tool='pair';lines=pair(p,s)}
  else if(kind==='wheels'){tool='wheels';lines=machine(p,s)}
  else{const k=p.key.k||0;if(s.k!==k){tool='strip';lines=kind==='grid'?[line('Put the paper strip back where it began. These letters were never slid, only shuffled.',[{is:'slide',k:0}])]:strip(p,s,k)}
    else{tool='grid';lines=columns(p,s);if(kind==='both')lines[0]=line(lines[0].say,lines[0].claims.concat({is:'slide',k}),lines[0].look)}}
  return{id:tool+':'+lines[lines.length-1].say,tool,lines}};
const api={hint,wordsOf,GOOD,num,nth,list,times,vowel};
if(node)module.exports=api;root.Hints=api;
})(typeof self!=='undefined'?self:globalThis);
