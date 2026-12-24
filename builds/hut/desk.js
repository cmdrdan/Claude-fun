/* One message on the desk: the sheet of letters on one side, the tools on the other.
   Every tool changes the same small record of what the player has done (see moves.js), and the whole sheet is written again. */
(function(root){
'use strict';
const C=root.Codes,E=root.English,K=root.Crack,M=root.Moves,H=root.Hints,A=n=>C.ABC[n];
const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const el=(tag,cls,html)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;if(tag==='button')e.type='button';return e};
const TOOLS={strip:'Paper strip',alphabet:'Pencil alphabet',slip:'Word slip',turns:'Strips in turn',grid:'Column grid',pair:'Word slip',wheels:'Wheel machine'};
const ICON={left:'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.500 4l-6 6 6 6"/></svg>',right:'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.500 4l6 6-6 6"/></svg>',up:'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 12.500l6-6 6 6"/></svg>',down:'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 7.500l6 6 6-6"/></svg>',swap:'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 7h13l-3.500-3.500M17 13H4l3.500 3.500"/></svg>',rub:'<svg viewBox="0 0 26 20" aria-hidden="true"><path d="M9 3h14v14H9l-7-7zM13 7l6 6M19 7l-6 6"/></svg>'};
const say=(n,w)=>`${n===1?'one':n<13?H.num(n):n.toLocaleString('en')} ${w}${n===1?'':'s'}`;

/* the ruler with a paper strip in it. get() is the place (null when not set yet), set(k) moves it, letters() are the ones its bars count */
const Ruler=({get,set,letters,bars,name,end})=>{
  const box=el('div','ruler'+(bars?' barred':''));box.tabIndex=0;box.setAttribute('role','slider');box.setAttribute('aria-label',name);box.setAttribute('aria-valuemin',0);box.setAttribute('aria-valuemax',25);
  box.innerHTML=(bars?'<div class="bars up" aria-hidden="true">'+'<i><s></s></i>'.repeat(26)+'</div>':'')+`<div class="wood" aria-hidden="true">${[...C.ABC].map(c=>`<span>${c}</span>`).join('')}</div><div class="slot" aria-hidden="true"><div class="tape">${(C.ABC+C.ABC+C.ABC).replace(/./g,c=>`<span>${c}${bars?'<s></s>':''}</span>`)}</div></div>`;
  const tape=box.querySelector('.tape'),up=[...box.querySelectorAll('.bars s')],down=[...tape.querySelectorAll('s')];let last=0,drag=null;
  const put=(k,glide)=>{tape.style.transition=glide&&Math.abs(k-last)<14&&!calm()?'transform .16s ease-out':'none';tape.style.transform=`translateX(${(k-26)/78*100}%)`;last=k};
  const draw=glide=>{const k=get();box.classList.toggle('unset',k==null);if(!drag)put(k||0,glide);box.setAttribute('aria-valuenow',k||0);box.setAttribute('aria-valuetext',k==null?'not set yet':`A sits under ${A(k)}`);
    if(bars){const t=C.tally(letters()),most=Math.max(...t,1);up.forEach((s,i)=>s.style.height=(t[i]/most*100).toFixed(1)+'%');down.forEach((s,i)=>s.style.height=(E.share[i%26]/E.share[4]*36).toFixed(1)+'px')}};
  box.onpointerdown=e=>{if(e.button)return;box.setPointerCapture(e.pointerId);drag={x:e.clientX,k:get()||0,w:box.clientWidth/26,moved:false};box.classList.add('held')};
  box.onpointermove=e=>{if(!drag)return;const d=(e.clientX-drag.x)/drag.w;if(!drag.moved&&Math.abs(d)<.25)return;drag.moved=true;const f=C.mod(drag.k+d,26);put(f>25.5?f-26:f,false);const k=C.mod(Math.round(f),26);if(k!==get())set(k,'drag')};
  const drop=e=>{if(!drag)return;const still=!drag.moved&&e.type==='pointerup';drag=null;box.classList.remove('held');draw(true);if(still&&get()==null)set(0);end&&end()};box.onpointerup=drop;box.onpointercancel=drop;
  box.onkeydown=e=>{const d={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1}[e.key];if(d||(e.key==='Enter'||e.key===' ')&&get()==null){e.preventDefault();e.stopPropagation();set(C.mod((get()||0)+(d||0),26))}};
  return{box,draw}};

/* p: the message. s: what has been done (kept by the page). on: {save, done, tell} */
const Desk=(sheet,bench,p,s,on)=>{
  const two=!!p.sent2,n=p.sent.length,past=[];let sel=null,strip=0,sorted=false,look=[],lookRow=null,hint=null,dead=false,stops=null,busy=0,hit=null,playing=null,openCount=false;
  if(p.tools.indexOf(s.tool)<0)s.tool=p.tools[0];

  /* ---- the sheet ---- */
  sheet.innerHTML='';bench.innerHTML='';
  const head=el('div','head'),msg=el('div','msg'+(two?' two':'')+(two?'':n<100?' short':n<165?' mid':'')),finds=el('div','finds'),read=el('p','unseen');
  head.innerHTML=`<p class="size">${two?`Two messages, ${n} letters each`:`${n} letters`}</p>`;const ear=el('button','plain','Listen'),anew=el('button','plain','Start again');ear.setAttribute('aria-pressed','false');head.append(ear,anew);
  sheet.append(msg,read,head,finds);
  const cells=[];{let i=0;const cut=p.gaps?p.cut:C.fives(C.text(p.sent)).map(x=>x.length);
    for(const len of cut){const w=el('span','w');for(let j=0;j<len;j++,i++){const c=el('span','c');c.dataset.i=i;c.innerHTML=two?`<b>${A(p.sent[i])}</b><i></i><i class="lo"></i><b>${A(p.sent2[i])}</b>`:`<b>${A(p.sent[i])}</b><i></i>`;const it=c.querySelectorAll('i');cells.push({c,a:it[0],b:it[1],ta:'',tb:'',k:'c'});w.append(c)}msg.append(w)}}
  const grid=el('div','grid');grid.hidden=true;msg.after(grid);

  /* ---- the bench ---- */
  const bar=el('div','bar'),tabs=el('div','tabs'),acts=el('div','acts'),undo=el('button','plain undo','<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 3L3 7l4 4M3 7h8a5 5 0 0 1 0 10H7"/></svg><span>Undo</span>'),ask=el('button','ask','Hint'),told=el('p','told'),box=el('div','tool'),hints=el('ol','hints'),keys=el('div','keys');
  told.setAttribute('role','status');hints.setAttribute('aria-live','polite');acts.append(undo,ask);bar.append(tabs,acts);bench.append(bar,hints,told,box,keys);tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Tools');
  for(const t of p.tools){const b=el('button','tab',TOOLS[t]);b.dataset.t=t;b.onclick=()=>take(t);tabs.append(b)}if(p.tools.length<2){tabs.classList.add('one')}
  const tell=t=>{if(told.textContent!==t)told.textContent=t};
  /* on a narrow screen the tools lie over the foot of the page: keep the letters that matter above them */
  const narrow=()=>getComputedStyle(bench).position==='sticky'&&innerWidth<1000&&innerHeight>520,floor=()=>narrow()?bench.getBoundingClientRect().top:innerHeight,glide=()=>calm()?'auto':'smooth';
  const show=i=>{const q=(grid.hidden?cells[i].c:grid).getBoundingClientRect(),f=floor();if(q.top<14||q.bottom>f-10)scrollBy({top:q.top-Math.max(20,(f-q.height)*.45),behavior:glide()})};
  /* the message and the tool in hand should both be in view while they are used */
  const bring=()=>{const t=sheet.getBoundingClientRect().top,b=bench.getBoundingClientRect(),d=innerWidth<1000?(t>floor()*.4?t-12:0):b.bottom>innerHeight?Math.min(b.bottom-innerHeight+12,b.top-12):0;if(d>0)scrollBy({top:d,behavior:glide()})};
  bench.addEventListener('pointerdown',e=>{if(narrow()&&!e.target.closest('.bar'))bring()});bench.addEventListener('click',e=>{if(!narrow()&&!e.target.closest('.acts'))bring()});
  /* on a phone the tools can be folded down to their names, so that the note and the whole message can be read. They unfold as soon as one is wanted. */
  const folded=()=>bench.classList.contains('folded'),fold=on=>{bench.classList.toggle('folded',on);names()},unfold=()=>{if(folded()){fold(false);part.draw&&part.draw()}},
    names=()=>tabs.querySelectorAll('.tab').forEach(b=>b.setAttribute('aria-pressed',!folded()&&b.dataset.t===s.tool));

  /* ---- changes, each of which can be taken back ---- */
  const KEEP=['k','map','n','key','at','known','order','pos','slip'],snap=()=>JSON.stringify(KEEP.map(k=>s[k]));let lastKind='';
  const change=(kind,f)=>{const was=snap();f();if(snap()===was)return false;if(kind!==lastKind||!/^(drag|slip|type)/.test(kind)){past.push(was);if(past.length>200)past.shift()}lastKind=kind;look=[];freshHint();paint(true);on.save();if(M.done(p,s)){finish()}return true};
  const untouched=()=>{const b=M.blank(p);return KEEP.every(k=>JSON.stringify(b[k])===JSON.stringify(s[k]))};
  anew.onclick=()=>{past.push(snap());const b=M.blank(p);KEEP.forEach(k=>s[k]=b[k]);sel=null;hit=null;stops=null;lastKind='';look=[];freshHint();layTool();paint();on.save();opening();tell('A clean start. Undo brings your work back.')};
  undo.onclick=()=>{if(!past.length)return;const v=JSON.parse(past.pop());KEEP.forEach((k,i)=>s[k]=v[i]);lastKind='';look=[];hit=null;freshHint();paint(true);on.save();tell('Taken back.')};
  const finish=()=>{if(dead)return;dead=true;quiet();told.textContent='';cells.forEach(({c},i)=>c.style.setProperty('--d',Math.min(i*7,900)+'ms'));msg.classList.add('won');grid.classList.add('won');on.done()};
  const take=t=>{if(s.tool===t){if(folded()){unfold();bring()}else if(narrow())fold(true);return}fold(false);s.tool=t;lastKind='';look=[];stops=null;hit=null;layTool();paint();on.save();opening();bring()};

  /* ---- writing the sheet ---- */
  const paint=glide=>{
    const t=s.tool,r=t==='strip'&&!s.k?p.sent.map(()=>null):M.reading(p,s),r2=two?M.second(p,s):null,isGrid=t==='grid'&&s.at.length>0;msg.hidden=isGrid;grid.hidden=!isGrid;
    const word=(t==='slip'||t==='pair')?C.nums(s.slip.w):[],at=s.slip.i,bad=t==='slip'&&word.length?new Set(M.lay(p.sent,s.map,word,at).map(b=>b.j)):null;
    for(let i=0;i<n;i++){const q=cells[i];let k='c',a=r[i]==null?'':A(r[i]),b=r2&&r2[i]!=null?A(r2[i]):'';
      if(t==='alphabet'&&sel===p.sent[i])k+=' sel';if(t==='turns'&&s.n&&i%s.n===strip)k+=' turn';if(t==='wheels'&&hit&&i>=hit.i&&i<hit.i+hit.n)k+=' slip';
      if((t==='slip'||t==='pair')&&i>=at&&i<at+word.length){const x=word[i-at];if(t==='slip'){a=A(x);k+=' slip'+(bad.has(i-at)?' bad':'')}else{k+=s.slip.row?' slip low':' slip high';if(s.slip.row){b=A(x);a=A(M.partner(p,i,x,1))}else{a=A(x);b=A(M.partner(p,i,x,0))}}}
      else if((t==='slip'||t==='pair')&&!word.length&&i===at)k+=t==='pair'?(s.slip.row?' caret low':' caret high'):' caret';
      if(look.includes(i))k+=two&&lookRow!=null?(lookRow?' look-low':' look-high'):' look';if(playing&&playing.i===i)k+=' heard';
      if(q.ta!==a)q.a.textContent=q.ta=a;if(two&&q.tb!==b)q.b.textContent=q.tb=b;if(q.k!==k)q.c.className=q.k=k}
    read.textContent=two?`So far the top message reads: ${dots(r)}. The bottom message reads: ${dots(r2)}.`:`So far it reads: ${dots(r)}.`;
    undo.disabled=!past.length;anew.disabled=untouched();if(isGrid)drawGrid(r);part.draw&&part.draw(glide);if(!finds.hidden)finds.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',sel!=null&&b.dataset.c===A(sel)))};
  const dots=r=>r.some(x=>x!=null)?(p.gaps?H.wordsOf(p.cut).map(w=>C.text(r.slice(w.i,w.i+w.n))).join(' '):C.text(r)).replace(/\.{2,}/g,' … ').replace(/ {2,}/g,' '):'nothing yet';

  /* tapping and dragging on the sheet */
  const cellAt=e=>{const t=document.elementFromPoint(e.clientX,e.clientY),c=t&&t.closest&&t.closest('.c');return c&&msg.contains(c)?{i:+c.dataset.i,low:two&&e.clientY>c.getBoundingClientRect().top+c.offsetHeight/2}:null};let slide=null;
  msg.onpointerdown=e=>{const g=cellAt(e);if(!g||e.button)return;if((s.tool==='slip'||s.tool==='pair')&&s.slip.w&&g.i>=s.slip.i&&g.i<s.slip.i+s.slip.w.length&&(!two||g.low===!!s.slip.row)){slide={off:g.i-s.slip.i};msg.setPointerCapture(e.pointerId);e.preventDefault()}};
  msg.onpointermove=e=>{if(!slide)return;const g=cellAt(e);if(g)part.go(g.i-slide.off,'slip')};msg.onpointerup=msg.onpointercancel=()=>{if(slide)setTimeout(()=>slide=null)};
  msg.onclick=e=>{if(slide)return;const g=cellAt(e);if(!g)return;if(folded()&&['alphabet','slip','pair'].includes(s.tool)){unfold();show(g.i)}if(s.tool==='alphabet')pickLetter(p.sent[g.i]);else if(s.tool==='slip'||s.tool==='pair'){if(two&&g.low!==!!s.slip.row)change('slip',()=>{s.slip.row=g.low?1:0});part.go(g.i)}else if(s.tool==='turns'&&s.n){strip=g.i%s.n;paint();part.told()}else if(s.tool==='wheels')part.trace(g.i);if(part.keys&&innerWidth>=1000)bring()};

  /* ---- things the hut has counted ---- */
  const count=()=>{finds.innerHTML='';const show=(s.tool==='alphabet'||s.tool==='slip')&&!two;finds.hidden=!show;if(!show)return;const rows=[],ws=p.gaps?H.wordsOf(p.cut).map(w=>({...w,t:C.text(p.sent.slice(w.i,w.i+w.n))})):[],by=l=>{const m=new Map();for(const x of l){if(!m.has(x.t))m.set(x.t,[]);m.get(x.t).push(x)}return[...m].sort((a,b)=>b[1].length-a[1].length)};
    const one=by(ws.filter(w=>w.n===1));if(one.length)rows.push(['Words of one letter',one]);const three=by(ws.filter(w=>w.n===3)).filter(x=>x[1].length>1);if(three.length)rows.push(['Three letters, more than once',three.slice(0,4)]);
    const d=[];for(let i=0;i<n-1;i++)if(p.sent[i]===p.sent[i+1]&&(!p.gaps||!ws.some(w=>w.i===i+1)))d.push({i,n:2,t:A(p.sent[i])+A(p.sent[i+1])});if(d.length)rows.push([p.gaps?'Double letters':'The same letter twice',by(d).slice(0,6)]);
    for(const [name,l] of rows){const q=el('p',null,`<span>${name}</span>`);for(const [t,at] of l){const b=el('button','find',`${t}${at.length>1?`<small>${at.length}</small>`:''}`);b.dataset.c=t[0];b.setAttribute('aria-label',`${[...t].join(' ')}, ${H.times(at.length)}`);b.onclick=()=>{look=at.flatMap(x=>Array.from({length:x.n},(_,j)=>x.i+j));if(s.tool==='alphabet')pickLetter(p.sent[at[0].i],true);else paint();unfold();show(look[0])};q.append(b)}finds.append(q)}};

  /* ---- keys of our own, so that a phone never covers the message ---- */
  const press=x=>{if(dead)return;if(part.key){unfold();part.key(x)}};
  /* ten keys in a row are too narrow for a finger on a phone, so there they stand in the order of the alphabet, fewer to a row */
  const slim=matchMedia('(max-width:999px)'),flat=matchMedia('(max-height:520px) and (min-width:640px)'),small=matchMedia('(max-width:639px)'),layKeys=()=>{keys.innerHTML='';keys.classList.toggle('az',slim.matches);for(const row of slim.matches?[C.ABC+'<']:['QWERTYUIOP','ASDFGHJKL','ZXCVBNM<']){const r=el('div','row');for(const c of row){const b=el('button','key'+(c==='<'?' rub':''),c==='<'?ICON.rub:`<span>${c}</span>`);b.dataset.k=c;if(c==='<')b.setAttribute('aria-label','Rub out');b.onclick=()=>press(c==='<'?'Backspace':c);r.append(b)}keys.append(r)}};layKeys();
  const used=set=>keys.querySelectorAll('.key').forEach(b=>b.classList.toggle('used',!!set&&set.has(b.dataset.k)));
  const typed=e=>{if(dead||e.ctrlKey&&e.key.toLowerCase()!=='z'||e.metaKey&&e.key.toLowerCase()!=='z'||e.altKey)return;const t=e.target;if(t.matches&&t.matches('input,textarea,select'))return;
    if((e.ctrlKey||e.metaKey)){e.preventDefault();undo.click();return}
    if(/^[a-z]$/i.test(e.key)){e.preventDefault();press(e.key.toUpperCase())}else if(e.key==='Backspace'||e.key==='Delete'){e.preventDefault();press('Backspace')}
    else if(e.key==='Enter'&&!(t.matches&&t.matches('button,summary,[role=slider],[role=spinbutton]'))){part.enter&&part.enter()}else if(/^Arrow/.test(e.key)&&part.arrow&&!(t.closest&&t.closest('[role=slider],[role=spinbutton],.col'))){if(part.arrow(e.key.slice(5)))e.preventDefault()}};
  document.addEventListener('keydown',typed);

  const pickLetter=(c,quietly)=>{sel=c;if(!quietly)look=[];paint();const k=C.tally(p.sent)[c],x=s.map[c];tell(`${A(c)} comes ${H.times(k)}.${x==null?' Which letter could it be?':` You have ${A(x)} under it.`}`)};

  /* ---- the tools ---- */
  let part={};
  const step=(back,fwd,a,b)=>{const q=el('div','step'),l=el('button','nudge',ICON.left),r=el('button','nudge',ICON.right);l.setAttribute('aria-label',a);r.setAttribute('aria-label',b);l.onclick=back;r.onclick=fwd;q.append(l,r);return q};
  const make={
    strip(){const r=Ruler({name:'Paper strip',get:()=>s.k,set:(k,how)=>{change(how||'strip',()=>s.k=k)},letters:()=>p.sent,bars:p.tally,end:()=>lastKind=''}),q=el('div','under'),by=el('p','reads');q.append(step(()=>r.move(-1),()=>r.move(1),'Slide one place left','Slide one place right'),by);r.move=d=>change('drag1',()=>s.k=C.mod(s.k+d,26));box.append(r.box,q);
      part={keys:false,draw:g=>{r.draw(g);by.textContent=s.k?`A sits under ${A(s.k)}`:'The strip has not moved'},arrow:d=>d==='Left'?(r.move(-1),true):d==='Right'?(r.move(1),true):false}},
    alphabet(){const abc=el('div','abc'),foot=el('div','foot'),sort=el('button','plain',''),t=C.tally(p.sent),most=Math.max(...t,1),order=()=>sorted?C.nums(C.ABC).sort((a,b)=>t[b]-t[a]||a-b):C.nums(C.ABC);let btn=[];
      const lay=()=>{abc.innerHTML='';btn=[];for(const c of order()){const b=el('button','l',`<span class="bar"><s style="height:${(t[c]/most*100).toFixed(0)}%"></s></span><b>${A(c)}</b><i></i>`);b.classList.toggle('none',!t[c]);b.onclick=()=>pickLetter(c);btn[c]=b;abc.append(b)}sort.textContent=sorted?'A to Z':'Tallest first'};
      sort.onclick=()=>{sorted=!sorted;lay();paint()};if(small.matches){sort.classList.add('sort');keys.firstChild.append(sort)}else foot.append(sort);foot.append(el('p','common',`Common in English: <b>${E.order.slice(0,8).split('').join(' ')}</b>`));box.append(abc,foot);lay();
      part={keys:true,draw:()=>{for(let c=0;c<26;c++){const x=s.map[c],b=btn[c];b.children[2].textContent=x==null?'':A(x);b.classList.toggle('sel',sel===c);b.setAttribute('aria-label',`${A(c)}, comes ${H.times(t[c]).replace('no times','not at all')}${x==null?'':`, stands for ${A(x)}`}`)}used(new Set(Object.values(s.map).map(A)))},
        key:k=>{if(sel==null){tell('Choose a letter in the message first, then press what it stands for.');return}if(k==='Backspace'){change('map',()=>M.write(s,sel,null));tell(`${A(sel)} is rubbed out.`);return}const x=C.num(k);let from=null;change('map',()=>{from=M.write(s,sel,x)});if(!dead)tell(from!=null?`${k} moved from ${A(from)} to ${A(sel)}. One letter cannot stand for two.`:x===sel?`${k} for ${k}. Possible, but not in this hut: the mixed letters always change places.`:`${A(sel)} is now ${k}, ${H.times(t[sel])}.`)},
        arrow:d=>{const o=order(),i=sel==null?0:C.mod(o.indexOf(sel)+({Left:-1,Right:1,Up:-13,Down:13}[d]),26);pickLetter(o[i]);return true}}},
    slip(){placer(false)},pair(){placer(true)},
    turns(){const top=el('div','count'),tiles=el('div','tiles'),r=Ruler({name:'Strip',get:()=>s.n?s.key[strip]:0,set:(k,how)=>{if(s.n)change(how?'drag'+strip:'key',()=>s.key[strip]=k)},letters:()=>s.n?p.sent.filter((_,i)=>i%s.n===strip):p.sent,bars:true,end:()=>lastKind=''}),q=el('div','under'),by=el('p','reads'),again=el('button','plain','Change the number'),type=el('button','plain','Type the word'),here=el('button','plain','Set it at A');
      const reps=C.repeats(p.sent).slice(0,5),from=2,to=10,set=k=>{strip=0;openCount=false;change('n',()=>M.strips(s,k));part.told();show(0)};
      const nums=Array.from({length:to-from+1},(_,i)=>i+from);top.innerHTML=`<table><caption>${reps.length?'How many strips? A big dot means that the number goes into the distance exactly. Press a number to try it.':'How many strips? No chunk comes twice, so go by the lumps. Press a number to try it.'}</caption><thead><tr><th scope="col"><span class="unseen">Repeated chunk, and its </span><span class="dist">distance</span></th>${nums.map(k=>`<th scope="col"><button type="button" data-n="${k}" aria-label="${k} strips">${k}</button></th>`).join('')}</tr></thead><tbody>${reps.map((x,j)=>`<tr><th scope="row"><button type="button" data-r="${j}"><b>${x.chunk.length>5?x.chunk.slice(0,4)+'…':x.chunk}</b> ${x.gap}</button></th>${nums.map(k=>`<td>${x.gap%k?'<u aria-label="no"></u>':`<em aria-label="${x.gap} is ${k} times ${x.gap/k}"></em>`}</td>`).join('')}</tr>`).join('')}${p.lumpsRow?`<tr class="lumps"><th scope="row">Lumps</th>${nums.map(k=>{const v=C.lumpsBy(p.sent,k);return`<td><s style="height:${Math.max(2,Math.min(30,(v-.95)*32)).toFixed(0)}px" aria-label="${v.toFixed(1)}"></s></td>`}).join('')}</tr>`:''}</tbody></table>`;
      top.onclick=e=>{const d=e.target.closest('td');if(d){set(nums[d.cellIndex-1]);return}const b=e.target.closest('button');if(!b)return;if(b.dataset.n)set(+b.dataset.n);else{const x=reps[+b.dataset.r];look=x.at.flatMap(i=>Array.from({length:x.chunk.length},(_,j)=>i+j));paint();tell(`${x.chunk} comes at letter ${x.at[0]+1} and again at letter ${x.at[1]+1}: ${x.gap} apart.`);show(look[0])}};
      again.onclick=()=>{openCount=!openCount;paint()};here.onclick=()=>change('key',()=>s.key[strip]=0);type.onclick=()=>{part.keys=!part.keys;keys.hidden=!part.keys;box.classList.toggle('typing',part.keys);type.textContent=part.keys?'Slide the strips':'Type the word';if(part.keys)tell('Every strip has a letter, the one above its A. Can you guess the word they spell? Type it.');else told()};
      r.move=d=>change('drag'+strip,()=>s.key[strip]=C.mod((s.key[strip]||0)+d,26));q.append(step(()=>r.move(-1),()=>r.move(1),'Slide one place left','Slide one place right'),by,here);const more=el('div','foot');more.append(again,type);box.append(top,tiles,r.box,q,more);
      const told=()=>{if(!s.n)tell('');else tell(`Strip ${strip+1} reads every ${s.n===1?'':H.nth(s.n)+' '}letter, starting with the ${H.nth(strip+1)}.`)};
      part={keys:false,told,draw:g=>{const on=!!s.n;if(strip>=s.n)strip=0;box.classList.toggle('counting',!on||openCount);tiles.hidden=r.box.hidden=q.hidden=more.hidden=!on;again.textContent=openCount?'Back to the strips':'Change the number';top.querySelectorAll('[data-n]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.n===s.n));
          if(on){if(tiles.children.length!==s.n){tiles.innerHTML='';for(let i=0;i<s.n;i++){const b=el('button','tile');b.onclick=()=>{strip=i;lastKind='';paint();told()};tiles.append(b)}}[...tiles.children].forEach((b,i)=>{b.textContent=s.key[i]==null?'?':A(s.key[i]);b.setAttribute('aria-pressed',i===strip);b.setAttribute('aria-label',`Strip ${i+1}, ${s.key[i]==null?'not set':'letter '+A(s.key[i])}`)});r.draw(g);const k=s.key[strip];here.hidden=k!=null;by.textContent=k==null?'Not set yet':`Strip ${strip+1}: A sits under ${A(k)}`}},
        key:k=>{if(!s.n)return;if(k==='Backspace'){if(s.key[strip]==null&&strip)strip--;change('type',()=>s.key[strip]=null);paint()}else{const was=strip;change('type',()=>s.key[was]=C.num(k));if(!dead){strip=(was+1)%s.n;paint();told()}}},
        arrow:d=>{if(!s.n)return false;if(d==='Left')r.move(-1);else if(d==='Right')r.move(1);else{strip=C.mod(strip+(d==='Up'?-1:1),s.n);lastKind='';paint();told()}return true}}},
    grid(){const w=K.widths(n,14),q=el('div','widths','<p>How many columns?</p>'),row=el('div','picks'),by=el('p','reads');for(const k of w){const b=el('button','pick',String(k));b.setAttribute('aria-label',`${k} columns, ${n/k} rows`);b.onclick=()=>{change('cols',()=>M.columns(s,k));gridTell();if(narrow())scrollBy({top:sheet.getBoundingClientRect().top-12,behavior:glide()})};b.dataset.n=k;row.append(b)}
      if(!w.length)row.append(el('p','reads',`${n} letters do not fill any grid evenly.`));q.append(row);box.append(q,by);
      part={keys:false,draw:()=>{row.querySelectorAll('.pick').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.n===s.at.length));by.textContent=s.at.length?`${s.at.length} columns, ${n/s.at.length} rows. Read across.`:p.tools.includes('strip')&&s.k?`These are the letters as the paper strip leaves them, with A under ${A(s.k)}.`:'';by.hidden=!by.textContent}}},
    wheels(){machine()}};
  const layTool=()=>{box.innerHTML='';keys.querySelectorAll('.sort').forEach(b=>b.remove());box.className='tool t-'+s.tool;part={};make[s.tool]();keys.hidden=!part.keys;if(s.tool!=='alphabet')used(null);bench.dataset.tool=s.tool;names();count()};

  /* ---- the word slip: a guessed word laid on the sheet. On a mixed alphabet it must agree with itself;
     on two messages it turns the other one into something, and that is the sign. ---- */
  const placer=(pad)=>{
    const top=el('div','slipbar'),word=el('div','word'),write=el('button','go','Write it in'),track=el('div','track'),row=el('div','track-row'),next=el('button','plain',pad?'Next blank':'Next fit'),c=document.createElement('canvas');
    word.setAttribute('role','textbox');word.setAttribute('aria-label','The word on the slip');word.setAttribute('aria-readonly','true');top.append(word,write);track.append(c);track.setAttribute('role','slider');track.tabIndex=0;track.setAttribute('aria-label','Where the slip lies');track.setAttribute('aria-valuemin',1);
    let side=null;if(pad){side=el('div','side');for(const r of [0,1]){const b=el('button','pick',(r?'Bottom':'Top')+'<span> message</span>');b.onclick=()=>{change('slip',()=>s.slip.row=r);b.blur();where()};side.append(b)}tabs.querySelectorAll('.side').forEach(b=>b.remove());tabs.classList.add('pad');tabs.append(side)}
    {const st=step(()=>go(s.slip.i-1),()=>go(s.slip.i+1),'Move the slip back one letter','Move the slip on one letter');row.append(st.firstChild,track,st.lastChild,next)}box.append(top,row);
    const max=()=>Math.max(0,n-Math.max(1,s.slip.w.length)),go=(i,kind='slip')=>{i=Math.max(0,Math.min(max(),i));if(i!==s.slip.i)change(kind,()=>s.slip.i=i);where();if(!slide&&!dead)show(s.slip.i)};
    /* pad: how much like English the other message would be, place by place */
    let marks=null,key='';const work=()=>{const w=s.slip.w,k=w+'|'+s.slip.row+'|'+JSON.stringify(pad?s.known:s.map);if(k===key)return marks;key=k;const x=C.nums(w);if(!w)return marks=null;
      if(!pad)return marks={fits:M.fits(p.sent,s.map,w)};
      const other=s.slip.row?M.reading(p,s):M.second(p,s),v=[];for(let i=0;i<=n-x.length;i++){const a=[];for(let j=i-1;j>=Math.max(0,i-3)&&other[j]!=null;j--)a.unshift(other[j]);x.forEach((l,j)=>a.push(M.partner(p,i+j,l,s.slip.row)));for(let j=i+x.length;j<i+x.length+3&&other[j]!=null;j++)a.push(other[j]);v.push(a.length>2?E.score(a):-5)}return marks={v}};
    const where=no=>{const w=s.slip.w;if(dead)return;if(!w){tell(pad?`Type a word you think is in the ${s.slip.row?'bottom':'top'} message.`:'Type a word you think is in the message.');return}
      const m=work();if(pad){const x=C.nums(w),o=x.map((l,j)=>A(M.partner(p,s.slip.i+j,l,s.slip.row))).join(''),v=m.v[s.slip.i];tell(x.length<3?`Then the ${s.slip.row?'top':'bottom'} message would say ${o} there.`:`Then the ${s.slip.row?'top':'bottom'} message would say ${o} there. ${v>-3.75?'That could be English.':v>-4.6?'Hard to say.':'That does not look like English.'}`);return}
      const bad=M.lay(p.sent,s.map,C.nums(w),s.slip.i),b=bad[0];if(!b){tell(`${w} can stand here. It fits in ${say(m.fits.length,'place')}.`);return}
      const c0=A(b.c),x=A(b.x);tell({pencil:`${no?'It cannot be written in here':'Not here'}: ${c0} is already ${A(b.was??0)}, and this would make it ${x}.`,taken:`${no?'It cannot be written in here':'Not here'}: ${x} already stands under ${A(b.by??0)}.`,two:`${no?'It cannot be written in here':'Not here'}: ${c0} would have to be both ${A(b.was??0)} and ${x}.`,twice:`${no?'It cannot be written in here':'Not here'}: ${x} would stand under both ${A(b.by??0)} and ${c0}.`}[b.is]+(m.fits.length?'':' It fits nowhere, so this word is not in the message.'))};
    const paintTrack=()=>{const W=track.clientWidth,Hh=track.clientHeight,d=devicePixelRatio||1;if(!W)return;if(c.width!==Math.round(W*d)||c.height!==Math.round(Hh*d)){c.width=W*d;c.height=Hh*d}const g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,W,Hh);const m=work(),len=Math.max(1,s.slip.w.length),x=i=>(i+.5)/n*W;
      g.fillStyle='rgba(63,39,23,.28)';for(let i=0;i<n;i++)g.fillRect(x(i)-.5,Hh-5,1,4);if(m&&m.fits){g.fillStyle='#3d2e8f';for(const i of m.fits){g.fillRect(x(i)-1.500,5,3,Hh-10)}}
      if(m&&m.v){g.fillStyle='#3d2e8f';m.v.forEach((v,i)=>{const h=Math.max(0,Math.min(1,(v+5)/1.900));g.globalAlpha=.25+.75*h;g.fillRect(x(i)-W/n*.36,Hh-5-h*(Hh-10),Math.max(1.500,W/n*.72),h*(Hh-10))});g.globalAlpha=1}
      g.strokeStyle='#2a190d';g.lineWidth=2;g.strokeRect(x(s.slip.i)-W/n/2,1.500,Math.max(4,W/n*len),Hh-3);track.setAttribute('aria-valuemax',max()+1);track.setAttribute('aria-valuenow',s.slip.i+1);track.setAttribute('aria-valuetext',`letter ${s.slip.i+1}`)};
    const jump=e=>{const b=track.getBoundingClientRect();go(Math.floor((e.clientX-b.left)/b.width*n-Math.max(1,s.slip.w.length)/2+.5),'slip')};let held=false;track.onpointerdown=e=>{held=true;track.setPointerCapture(e.pointerId);jump(e)};track.onpointermove=e=>{if(held)jump(e)};track.onpointerup=track.onpointercancel=()=>held=false;track.onkeydown=e=>{const d={ArrowLeft:-1,ArrowRight:1}[e.key];if(d){e.preventDefault();e.stopPropagation();go(s.slip.i+d)}};
    next.onclick=()=>{if(pad){const from=s.slip.i+Math.max(1,s.slip.w.length);let i=Array.from({length:n},(_,j)=>(from+j)%n).find(j=>s.known[j]==null);if(i!=null)go(i);return}const m=work();if(!m||!m.fits.length){where();return}go(m.fits.find(i=>i>s.slip.i)??m.fits[0]);show(s.slip.i)};
    const commit=()=>{const w=C.nums(s.slip.w),i=s.slip.i;if(!w.length){tell('Type a word first.');return}
      if(pad){change('commit',()=>{w.forEach((x,j)=>s.known[i+j]=s.slip.row?M.partner(p,i+j,x,1):x);s.slip.w='';s.slip.i=Math.min(n-1,i+w.length)});if(!dead)tell('Written in both. Now look for a word that has been begun but not finished.');return}
      const bad=M.lay(p.sent,s.map,w,i);if(bad.length){where(true);word.classList.remove('no');void word.offsetWidth;word.classList.add('no');return}const fresh=new Set(w.filter((x,j)=>s.map[p.sent[i+j]]==null)).size;change('commit',()=>{w.forEach((x,j)=>M.write(s,p.sent[i+j],x));s.slip.w=''});if(!dead)tell(`Written in: ${say(fresh,'new letter')} for the pencil alphabet, and every place they come in the message.`)};write.onclick=commit;
    part={keys:true,go,draw:()=>{const w=s.slip.w;word.innerHTML=[...w].map(l=>`<span>${l}</span>`).join('')+(w?'':'<em>Type a word</em>');word.setAttribute('aria-label',`The word on the slip: ${w||'empty'}`);write.disabled=!w;next.hidden=!pad&&!w;if(side)[...side.children].forEach((b,r)=>b.setAttribute('aria-pressed',r===s.slip.row));requestAnimationFrame(paintTrack)},
      key:k=>{if(k==='Backspace'){if(s.slip.w){change('type',()=>s.slip.w=s.slip.w.slice(0,-1))}else if(pad&&s.slip.i>0){const i=s.slip.i-1;change('type',()=>{delete s.known[i];s.slip.i=i})}where();return}if(s.slip.w.length>=20||(pad?s.slip.i+s.slip.w.length>=n:s.slip.w.length>=n))return;change('type',()=>{s.slip.w+=k;s.slip.i=Math.min(s.slip.i,max())});where()},
      enter:commit,arrow:d=>{if(d==='Left')go(s.slip.i-1);else if(d==='Right')go(s.slip.i+1);else if(pad){change('slip',()=>s.slip.row=d==='Down'?1:0);where()}else return false;return true},told:where}};

  /* ---- the column grid ---- */
  let cols=[];
  const drawGrid=()=>{const a=M.slid(p,s),k=s.at.length,h=n/k;grid.style.setProperty('--n',k);grid.classList.toggle('many',k>9);
    if(cols.length!==k||grid.dataset.k!==`${k}|${s.k}`){grid.dataset.k=`${k}|${s.k}`;grid.innerHTML='';cols=Array.from({length:k},(_,x)=>{const c=el('div','col',`<b>${x+1}</b>${Array.from({length:h},(_,r)=>`<i>${A(a[x*h+r])}</i>`).join('')}<u></u>`);c.tabIndex=0;c.setAttribute('role','button');c.dataset.x=x;hold(c,x);grid.append(c);return c});grid.style.setProperty('--h',h)}
    s.at.forEach((x,j)=>{const c=cols[x];if(!c.classList.contains('held'))c.style.transform=`translateX(${j*100}%)`;c.style.setProperty('--z',k-j);const y=s.at[j+1];const sew=y==null?'':K.stitches(a,h,x,y).map(r=>`<s style="top:${r*30+13}px"></s>`).join('');if(c.sewn!==sew)c.lastChild.innerHTML=c.sewn=sew;c.setAttribute('aria-label',`Column ${x+1}, place ${j+1} of ${k}: ${Array.from({length:h},(_,r)=>A(a[x*h+r])).join(' ')}. Left and right arrows move it.`)})};
  const gridTell=()=>{if(!s.at.length||dead)return;const a=M.slid(p,s),h=n/s.at.length;let q=0;for(let j=0;j<s.at.length-1;j++)q+=K.stitches(a,h,s.at[j],s.at[j+1]).length;tell(q?`${q} ${q===1?'stitch':'stitches'} in all. The more there are between two columns, the better those two go together.`:'No stitches at all, so no two of these columns go together as they are.')};
  const hold=(c,x)=>{let d=null;c.onpointerdown=e=>{if(e.button||dead)return;c.setPointerCapture(e.pointerId);d={x:e.clientX,w:c.offsetWidth,j:s.at.indexOf(x)};c.classList.add('held');c.focus({preventScroll:true})};
    c.onpointermove=e=>{if(!d)return;const dx=e.clientX-d.x,j=Math.max(0,Math.min(s.at.length-1,d.j+Math.round(dx/d.w)));c.style.transform=`translateX(${Math.max(-.4*d.w,Math.min((s.at.length-.6)*d.w,d.j*d.w+dx))}px)`;const now=s.at.indexOf(x);if(j!==now){change('drag'+x,()=>s.at=M.shift(s.at,now,j));gridTell()}};
    c.onpointerup=c.onpointercancel=()=>{if(!d)return;d=null;lastKind='';c.classList.remove('held');drawGrid()};
    c.onkeydown=e=>{const m={ArrowLeft:-1,ArrowRight:1}[e.key];if(!m)return;e.preventDefault();e.stopPropagation();const j=s.at.indexOf(x),t=j+m;if(t<0||t>=s.at.length)return;change('col',()=>s.at=M.shift(s.at,j,t));gridTell();c.focus()}};

  /* ---- the wheel machine ---- */
  const machine=()=>{const many=s.order.length>1,drums=el('div','drums'),slipbar=el('div','slipbar'),word=el('div','word'),go=el('button','go','Let it look'),list=el('div','stops'),inside=el('details','inside','<summary>See inside the machine</summary><p></p><svg viewBox="0 0 520 190" role="img"></svg>');let traced=0;
    const D=s.order.map((_,j)=>{const d=el('div','drum'),face=el('div','face','<span></span><b></b><span></span>'),up=el('button','nudge',ICON.up),dn=el('button','nudge',ICON.down),nm=el('p');face.tabIndex=0;face.setAttribute('role','spinbutton');face.setAttribute('aria-valuemin',0);face.setAttribute('aria-valuemax',25);
      const turn=(q,kind)=>{hit=null;stops=null;list.innerHTML='';change(kind||'turn'+j,()=>s.pos=s.pos.map((v,i)=>i===j?C.mod(v+q,26):v));if(!dead)tell(`${C.WHEELS[s.order[j]].name} is at ${A(s.pos[j])}. The last letters read ${C.text(M.reading(p,s).slice(-6))}.`)};
      up.onclick=()=>turn(1);dn.onclick=()=>turn(-1);let h=null;face.onpointerdown=e=>{h={y:e.clientY};face.setPointerCapture(e.pointerId)};face.onpointermove=e=>{if(!h)return;const q=Math.trunc((e.clientY-h.y)/22);if(q){h.y+=q*22;turn(q,'drag'+j)}};face.onpointerup=face.onpointercancel=()=>h=null;
      face.onkeydown=e=>{const q={ArrowUp:1,ArrowDown:-1}[e.key];if(q){e.preventDefault();e.stopPropagation();turn(q)}};const b=el('div','ends');b.append(up,dn);d.append(face,b,nm);d.face=face;d.nm=nm;d.up=up;d.dn=dn;return d});
    D.forEach((d,j)=>{drums.append(d);if(p.swap&&j<D.length-1){const b=el('button','nudge swap',ICON.swap);b.onclick=()=>{hit=null;stops=null;list.innerHTML='';change('swap',()=>{const o=s.order.slice();[o[j],o[j+1]]=[o[j+1],o[j]];s.order=o});if(!dead)tell(`The wheels now stand ${H.list(s.order.map(i=>C.WHEELS[i].name))}. Let it look again.`)};b.dataset.j=j;drums.append(b)}});
    box.append(drums);if(many){word.setAttribute('role','textbox');word.setAttribute('aria-readonly','true');slipbar.append(word,go);box.append(slipbar,list)}inside.open=innerWidth>=1000;box.append(inside);inside.ontoggle=()=>wires();
    /* one machine, one letter: the way in through the wheels, round the mirror, and out */
    const wires=()=>{if(!inside.open)return;const k=s.order.length,total=26**k,st=(C.start({at:s.pos})+traced+1)%total,at=C.spots(st,k),way=C.path(s.order,at,p.sent[traced]),W=k>1?520:360,y=i=>8+i*6.900,bw=k>1?96:170,gap=k>1?34:40,x0=W-54,right=j=>x0-(k-1-j)*(bw+gap)-gap*.4,w=C.WHEELS;let o='';
      for(let j=0;j<k;j++){const r=right(j),l=r-bw,wr=C.nums(w[s.order[j]].wire);o+=`<rect x="${l}" y="2" width="${bw}" height="186" rx="5" fill="#b67f3b"/>`;let q='';for(let i=0;i<26;i++)q+=`M${r} ${y(i).toFixed(1)}L${l} ${y(C.mod(wr[(i+at[j])%26]-at[j],26)).toFixed(1)}`;o+=`<path d="${q}" stroke="#3f2717" stroke-width=".7" opacity=".5" fill="none"/>`}
      const pts=[],pt2=[];let x=W-30;pts.push([x,y(way[0])]);for(let j=k-1,q=0;j>=0;j--,q++){pts.push([right(j),y(way[q])],[right(j)-bw,y(way[q+1])])}const ml=right(0)-bw,m1=way[k],m2=way[k+1];for(let j=0,q=k+1;j<k;j++,q++){pt2.push([right(j)-bw,y(way[q])],[right(j),y(way[q+1])])}pt2.push([W-30,y(way[way.length-1])]);
      o+=`<path d="M${pts.map(a=>a.map(v=>v.toFixed(1)).join(' ')).join('L')}" stroke="#3d2e8f" stroke-width="3" fill="none" stroke-linejoin="round"/><path d="M${ml} ${y(m1).toFixed(1)}C${ml-Math.min(ml,60)} ${y(m1).toFixed(1)} ${ml-Math.min(ml,60)} ${y(m2).toFixed(1)} ${ml} ${y(m2).toFixed(1)}" stroke="#8f1d3f" stroke-width="3" fill="none"/><path d="M${pt2.map(a=>a.map(v=>v.toFixed(1)).join(' ')).join('L')}" stroke="#8f1d3f" stroke-width="3" fill="none" stroke-dasharray="7 4" stroke-linejoin="round"/>`;
      const tag=(i,c,f)=>`<circle cx="${W-18}" cy="${Math.max(13,Math.min(177,y(i)))}" r="12" fill="${f}"/><text x="${W-18}" y="${Math.max(13,Math.min(177,y(i)))+5}" text-anchor="middle" font-size="15" fill="#fff">${c}</text>`;let a=way[0],z=way[way.length-1];if(Math.abs(a-z)<4){const u=(a+z)/2;const lo=a<z;a=u+(lo?-1.900:1.900);z=u+(lo?1.900:-1.900)}o+=tag(a,A(way[0]),'#3d2e8f')+tag(z,A(way[way.length-1]),'#8f1d3f');
      inside.querySelector('svg').setAttribute('viewBox',`0 0 ${W} 190`);inside.querySelector('svg').innerHTML=o;inside.querySelector('svg').setAttribute('aria-label',`The wires inside, with the way of letter ${traced+1}`);inside.querySelector('p').textContent=`Letter ${traced+1}: ${A(way[0])} goes in on the right, turns round at the mirror on the left, and comes out as ${A(way[way.length-1])}.`};
    const showStops=()=>{list.innerHTML='';if(!stops)return;for(const f of stops.slice(0,12)){const t=C.text(C.wheels(p.sent,{order:s.order,at:f.at})),b=el('button','stop',`<b>${f.at.map(A).join(' ')}</b> ${t.slice(0,16)}…`);b.onclick=()=>choose(f);list.append(b)}if(stops.length>12)list.append(el('p','reads',`and ${(stops.length-12).toLocaleString('en')} more. A longer word would stop it less often.`))};
    const choose=f=>{hit={i:f.i,n:s.slip.w.length};change('stop',()=>s.pos=f.at.slice());if(!dead){paint();tell(`Start ${f.at.map(A).join(' ')} gives ${s.slip.w} at letter ${f.i+1}. Read the rest. If it is not English, this stop is only chance.`)}};
    const search=()=>{const w=s.slip.w;if(busy)return;if(w.length<3){tell('Give it a word of at least three letters. The longer the word, the better.');return}const x=C.nums(w),bar=new Set(M.barred(p.sent,w)),places=Array.from({length:Math.max(0,n-x.length+1)},(_,i)=>i).filter(i=>!bar.has(i)),order=s.order.slice(),found=[],run=++busy;hit=null;stops=null;list.innerHTML='';
      if(!places.length){busy=0;tell(`${w} cannot stand anywhere in this message.`);return}const t0=performance.now(),span=calm()?0:1300;let q=0;go.disabled=true;drums.classList.add('spin');
      const frame=()=>{if(busy!==run||!box.isConnected){return}const due=span?Math.min(places.length,Math.ceil((performance.now()-t0)/span*places.length)):places.length,t1=performance.now();while(q<due&&performance.now()-t1<10){for(const v of C.search(p.sent,x,places[q],order))found.push({at:C.spots(v,order.length),i:places[q]});q++}
        if(q<places.length){D.forEach((d,j)=>faceOf(d,Math.floor(performance.now()/(j===2?22:j===1?90:260))%26));tell(`Looking for ${w}: place ${q} of ${places.length}.`);requestAnimationFrame(frame);return}
        busy=0;go.disabled=false;drums.classList.remove('spin');paint();const tried=`It tried 17,576 starts at ${say(places.length,'place')}${bar.size?` and skipped ${bar.size} where a letter would have become itself`:''}.`;
        if(!found.length){stops=null;tell(`${tried} It never stopped. Either ${w} is not in this message${p.swap?', or the wheels stand in the wrong order':''}.`);if(!p.swap)tell(`${tried} It never stopped, so ${w} is not in this message.`);return}
        found.forEach(f=>f.v=E.score(C.wheels(p.sent,{order,at:f.at})));found.sort((a,b)=>b.v-a.v);stops=found;showStops();if(found.length===1)choose(found[0]);else tell(`${tried} It stopped ${H.times(found.length)}. Only one can be right. Which of them reads like English?`)};frame()};
    go.onclick=search;const faceOf=(d,v)=>{const f=d.face.children;f[0].textContent=A(C.mod(v+1,26));f[1].textContent=A(v);f[2].textContent=A(C.mod(v-1,26))};
    part={keys:many,trace:i=>{traced=i;inside.open=true;wires();const o=M.reading(p,s)[i];tell(`Letter ${i+1}: ${A(p.sent[i])} comes out as ${A(o)}.`)},draw:()=>{if(busy)return;D.forEach((d,j)=>{const nm=C.WHEELS[s.order[j]].name;faceOf(d,s.pos[j]);d.nm.textContent=nm;d.face.setAttribute('aria-label',`${nm} wheel`);d.face.setAttribute('aria-valuenow',s.pos[j]);d.face.setAttribute('aria-valuetext',A(s.pos[j]));d.up.setAttribute('aria-label',`Turn ${nm} on to ${A(C.mod(s.pos[j]+1,26))}`);d.dn.setAttribute('aria-label',`Turn ${nm} back to ${A(C.mod(s.pos[j]-1,26))}`)});
        drums.querySelectorAll('.swap').forEach(b=>{const j=+b.dataset.j;b.setAttribute('aria-label',`Swap ${C.WHEELS[s.order[j]].name} and ${C.WHEELS[s.order[j+1]].name}`)});if(many){const w=s.slip.w;word.innerHTML=[...w].map(l=>`<span>${l}</span>`).join('')+(w?'':'<em>Type a word</em>');word.setAttribute('aria-label',`The word on the slip: ${w||'empty'}`);go.disabled=!w}wires()},
      key:k=>{if(!many)return;if(busy)stopLooking();hit=null;stops=null;list.innerHTML='';change('type',()=>s.slip.w=k==='Backspace'?s.slip.w.slice(0,-1):(s.slip.w+k).slice(0,20));if(!dead)tell(s.slip.w?`${s.slip.w}: ${say(s.slip.w.length,'letter')}.`:'')},enter:()=>many&&search(),arrow:()=>false}};
  const stopLooking=()=>{busy=0;const g=box.querySelector('.go');if(g)g.disabled=false;const d=box.querySelector('.drums');if(d)d.classList.remove('spin')};

  /* ---- hints, one line at a time ---- */
  const freshHint=()=>{if(!hint)return;const h=source();if(!h||h.id!==hint.id){hint=null;hints.innerHTML='';ask.textContent='Hint';ask.disabled=false}};
  const source=()=>{try{return on.hint?on.hint(s):p.plain?H.hint(p,s):null}catch(e){return null}};
  const takeUp=t=>hints.append(el('li','take',`Take up the ${TOOLS[t].toLowerCase()} for this.`));
  ask.onclick=()=>{if(dead)return;const h=source();if(!h||h.id==='done'||!h.lines.length){hints.innerHTML='';hints.append(el('li',null,'The hut has no hint for this one.'));return}
    if(!hint||hint.id!==h.id){hint={id:h.id,shown:0};hints.innerHTML='';const same=h.tool===s.tool||(p.kind==='mix'&&['alphabet','slip'].includes(s.tool));if(!same&&h.tool&&TOOLS[h.tool])takeUp(h.tool)}
    if(hint.shown>=h.lines.length)return;const l=h.lines[hint.shown++],li=el('li');
    /* with the pencil alphabet and the word slip on one desk, say at the end which of the two the hint needs */
    if(p.kind==='mix'&&hint.shown===h.lines.length&&p.tools.includes('slip')){const t=l.claims.some(c=>c.is==='maps'||c.is==='wrong')?'alphabet':'slip';if(['alphabet','slip'].includes(s.tool)&&s.tool!==t)takeUp(t)}
    li.textContent=l.say;hints.append(li);look=l.look||[];const about=k=>((l.claims||[]).find(c=>c[k]!=null)||{})[k];lookRow=about('r');if(s.tool==='turns'&&s.n&&about('c')!=null&&about('c')!==strip){strip=about('c');lastKind='';part.told()}paint();const more=hint.shown<h.lines.length;ask.textContent=more?'More':'Hint';ask.disabled=!more;li.scrollIntoView({block:'nearest'});if(innerWidth>=1000)bring();if(look.length&&!msg.hidden)show(look[0])};

  /* ---- the message as it sounded ---- */
  let ctx=null;const quiet=()=>{if(!playing)return;clearTimeout(playing.t);try{playing.g.gain.cancelScheduledValues(0);playing.g.gain.value=0;playing.o.stop()}catch(e){}playing=null;ear.textContent='Listen';ear.setAttribute('aria-pressed','false');if(!dead)paint()};
  const listen=()=>{if(playing){quiet();return}try{ctx=ctx||new(root.AudioContext||root.webkitAudioContext)();ctx.resume&&ctx.resume();const o=ctx.createOscillator(),g=ctx.createGain(),u=.062;o.type='sine';o.frequency.value=620;g.gain.value=0;o.connect(g).connect(ctx.destination);o.start();playing={o,g,i:-1};ear.textContent='Stop';ear.setAttribute('aria-pressed','true');
      const gaps=new Set();{let i=0;for(const w of msg.children){i+=w.children.length;gaps.add(i)}}
      const next=i=>{if(!playing)return;if(i>=n){quiet();return}playing.i=i;paint();let t=ctx.currentTime+.02;const t0=t;for(const m of C.MORSE[p.sent[i]]){const len=m==='-'?3*u:u;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.16,t+.006);g.gain.setValueAtTime(.16,t+len-.006);g.gain.linearRampToValueAtTime(0,t+len);t+=len+u}playing.t=setTimeout(()=>next(i+1),(t-t0+(gaps.has(i+1)?6:2)*u)*1000)};next(0)}catch(e){playing=null;tell('This browser cannot make the sound.')}};
  ear.onclick=listen;const hide=()=>{if(document.hidden)quiet()};document.addEventListener('visibilitychange',hide);

  const opening=()=>{if(s.tool==='alphabet')tell('Choose a letter, then press the key it stands for.');else if(part.told)part.told();else if(s.tool==='grid')s.at.length?gridTell():tell('');else if(s.tool==='wheels')tell('');else tell('')};
  layTool();paint();opening();if(narrow()&&untouched()&&(bench.offsetHeight>innerHeight*.42||sheet.getBoundingClientRect().top+scrollY>innerHeight-bench.offsetHeight+60))fold(true);
  const turned=()=>{if(dead)return;layKeys();layTool();paint();if(sel==null)opening();if(!narrow())fold(false)};for(const m of [slim,flat,small])m.addEventListener('change',turned);
  /* a wide side taller than the window sticks by its foot, so that the keys can always be reached */
  const sized=new ResizeObserver(()=>{if(dead)return;part.draw&&part.draw();const q=bench.parentNode;if(q)q.style.top=innerWidth<1000?'':Math.min(12,innerHeight-q.offsetHeight-12)+'px'});sized.observe(box);sized.observe(bench);
  return{p,s,quiet,listen,redraw:()=>paint(),reading:()=>M.reading(p,s),destroy(){quiet();dead=true;busy=0;document.removeEventListener('keydown',typed);document.removeEventListener('visibilitychange',hide);for(const m of [slim,flat,small])m.removeEventListener('change',turned);sized.disconnect()}}};
root.Desk=Desk;root.Desk.Ruler=Ruler;root.Desk.el=el;root.Desk.TOOLS=TOOLS;root.Desk.calm=calm;
})(self);
