/* The pages: the story, practice, writing your own, and reading a friend's. And what is remembered between visits. */
(function(){
'use strict';
const C=Codes,M=Moves,H=Hints,el=Desk.el,$=id=>document.getElementById(id),KEY='hut.v1',ALL=Story.MESSAGES,main=$('page');
let S={v:2,page:'story',at:'m1',read:{},work:{},prac:{id:null,n:{},done:{},work:null},write:{text:'',text2:'',way:'slide',k:7,word:'KETTLE',cols:'LANTERN',seed:11,at:[4,11,8],order:[0,1,2],gaps:true,tell:true,give:null},friend:{text:'',work:null,read:false}};
let warned = false;
function storageNotice() {
  if (document.getElementById('storage-notice')) return;
  const notice = document.createElement('div');
  notice.id = 'storage-notice';
  notice.setAttribute('role', 'status');
  notice.style.cssText = 'position:fixed;top:4px;left:50%;transform:translateX(-50%);background:#fff6de;color:#302318;padding:6px 12px;z-index:9999;pointer-events:none';
  notice.textContent = 'Could not save. Recent changes may last only this visit.';
  document.body.append(notice);
  setTimeout(() => notice.remove(), 7000);
}
let timer=0;const save=()=>{clearTimeout(timer);timer=setTimeout(keep,150)},keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){if (!warned) { warned = true; storageNotice(); }}};
let desk=null;const clear=()=>{if(desk){desk.destroy();desk=null}main.innerHTML='';main.className=''};
const para=(cls,t)=>{const p=el('p',cls);p.textContent=t;return p},btn=(cls,t,f)=>{const b=el('button',cls,t);b.onclick=f;return b};
const top=()=>scrollTo({top:0,behavior:'auto'}),land=()=>{top();const h=main.querySelector('h2');if(h){h.tabIndex=-1;h.focus({preventScroll:true})}},sides=(l,r)=>{const a=el('div','side-l'),b=el('div','side-r');a.append(...l);b.append(...r);main.append(a,b)};
const known=new Set(Practice.BANK.concat(ALL.map(m=>m.text+' '+(m.text2||''))).flatMap(C.words));

/* ---- the window and the line of slips ---- */
const allRead=()=>ALL.every(m=>S.read[m.id]),here=id=>{const i=ALL.findIndex(m=>m.id===id);return i===0||!!S.read[ALL[i-1].id]};
let shown='';const look=(id,read)=>{const k=id+read;if(k===shown)return;shown=k;const v=$('view');v.innerHTML=Scene.draw(id,read);v.setAttribute('aria-label','Through the window: '+Scene.words(id,read))};
const line=()=>{const box=$('line'),l=el('div','string',`<svg viewBox="0 0 100 16" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0C33 19 67 19 100 0"/></svg>`);box.innerHTML='';box.append(l);box.hidden=S.page!=='story';ALL.forEach((m,i)=>{const t=(i+.5)/ALL.length,sag=4*t*(1-t),old=m.id==='m9',on=here(m.id),read=!!S.read[m.id],slot=el('div','peg');slot.style.setProperty('--sag',sag.toFixed(3));
    if(on||old){const b=el('button','leaf'+(old?' old':'')+(read?' read':''),`<b>${old&&!on?'':i+1}</b><span aria-hidden="true"></span>`);b.setAttribute('aria-label',old?`The old sheet${read?', read':''}`:`${m.night}${read?', read':', new'}`);b.title=old?'The old sheet':m.night;if(S.at===m.id)b.setAttribute('aria-current','true');b.style.setProperty('--lean',((i*37%7)-3)*.8+'deg');b.onclick=()=>open(m.id);slot.append(b)}l.append(slot)});
  const c=l.querySelector('[aria-current]');if(c&&box.scrollWidth>box.clientWidth)box.scrollLeft=c.parentNode.offsetLeft-box.clientWidth/2+30};

/* ---- the story ---- */
const fairCopy=(p,extra)=>{const d=el('div','fair'+(extra||''));for(const t of [p.fair,p.fair2].filter(Boolean))d.append(para(null,t));return d};
const open=(id,fresh)=>{S.at=id;save();story(fresh);land()};
const story=fresh=>{
  clear();const m=ALL.find(x=>x.id===S.at)||ALL[0],i=ALL.indexOf(m),p=Story.deal(m),read=!!S.read[m.id];S.at=m.id;line();main.className='story';
  if(m.id==='m9'&&!here('m9')){look(ALL.slice().reverse().find(x=>here(x.id)&&x.id!=='m9').id,false);main.className='story wall';const s=el('section','sheet old');main.append(title(m),para('before',m.wall));const g=el('div','msg');for(const f of C.fives(C.text(p.sent)))g.append(el('span','w',[...f].map(c=>`<span class="c"><b>${c}</b><i></i></span>`).join('')));s.append(g);main.append(s,para('note','Flat bars, no repeats, nothing to hold on to. The paper strip, the pencil alphabet and the strips in turn all fail on it. Leave it where it hangs for now. The other messages may help.'),btn('go back','Back to the new message',()=>open(ALL.slice().reverse().find(x=>here(x.id)&&x.id!=='m9').id)));return}
  look(m.id,read);
  if(read){after(m,p);return}
  const sheet=el('section','sheet'+(m.id==='m9'?' old':'')),bench=el('section','bench');sheet.setAttribute('aria-label','The message');bench.setAttribute('aria-label','Tools');
  main.append(title(m));sides([para('before',m.before),sheet],[para('note',m.idea),bench]);
  const s=S.work[m.id]=S.work[m.id]||M.blank(p);desk=Desk(sheet,bench,p,s,{save,done(){S.read[m.id]=1;delete S.work[m.id];save();setTimeout(()=>{if(S.page==='story'&&S.at===m.id){look(m.id,true);story();land()}},Desk.calm()?300:1500)}});
  if(fresh&&!Desk.calm())sheet.classList.add('coming')};
const title=m=>{const h=el('h2');h.textContent=m.night;h.tabIndex=-1;return h};
const after=(m,p)=>{const i=ALL.indexOf(m),next=ALL[i+1];main.className='story readout';const s=el('section','sheet');s.append(fairCopy(p));main.append(title(m));const side=el('section','then');side.append(para('after',m.after));
  if(next)side.append(btn('go',S.read[next.id]?'Next message':next.id==='m9'?'Take down the old sheet':'Wait for the next message',()=>open(next.id,true)));else side.append(btn('go','Write back',()=>go('write')));
  const real=el('div','real','<h3>From the real world</h3>');real.append(para(null,m.real));side.append(real,btn('plain','Break this one again',()=>reopen(m)));sides([s],[side])};
/* breaking a message again must not hide the ones that came after it */
const reopen=m=>{clear();const p=Story.deal(m),sheet=el('section','sheet'+(m.id==='m9'?' old':'')),bench=el('section','bench'),s=M.blank(p);main.className='story';main.append(title(m));sides([para('before',m.before),sheet],[para('note',m.idea),bench]);look(m.id,false);desk=Desk(sheet,bench,p,s,{save(){},done(){setTimeout(()=>{if(S.page==='story'&&S.at===m.id){story();land()}},Desk.calm()?300:1500)}});land()};

/* ---- practice ---- */
const practice=()=>{
  clear();const Q=S.prac,k=Practice.SHELF.find(x=>x.id===Q.id);main.className='practice';
  if(!k){main.append(el('h2',null,'Practice'),para('lead','As many messages as you like, of any kind you like. The sentences were written for this hut.'));const ul=el('ul','shelf');for(const x of Practice.SHELF){const n=Q.done[x.id]||0,li=el('li'),b=el('button',null,`<b>${x.name}</b><span>${x.say}</span><em>${n?H.num(n)+' read':''}</em>`);b.onclick=()=>{Q.id=x.id;Q.work=null;save();practice();land()};li.append(b);ul.append(li)}main.append(ul);return}
  const n=Q.n[k.id]||0,p=Practice.deal(k.id,n),sheet=el('section','sheet'),bench=el('section','bench'),h=el('h2');h.textContent=k.name;main.className='story practising';
  const more=(cls,t)=>btn(cls,t,()=>{Q.n[k.id]=n+1;Q.work=null;Q.read=false;save();practice();land()}),links=el('div','links');links.append(btn('plain','All kinds',()=>{Q.id=null;Q.work=null;Q.read=false;save();practice();land()}));
  if(Q.read){links.append(more('go','Another one'));sheet.append(fairCopy(p));main.className='story readout';const side=el('section','then');side.append(para('after',(Q.done[k.id]||1)<2?'That is your first of this kind. There is always another.':`That makes ${H.num(Q.done[k.id])} of this kind. There is always another.`),links);main.append(h);sides([sheet],[side]);return}
  links.append(more('plain','A different one'));const word=p.word?(p.kind==='pad'?` You know one word that is in one of the two: ${p.word}.`:` You know one word that is in it: ${p.word}.`):'';main.append(h);sides([para('before',k.say+word),sheet],[links,bench]);
  Q.work=Q.work||M.blank(p);desk=Desk(sheet,bench,p,Q.work,{save,done(){Q.done[k.id]=(Q.done[k.id]||0)+1;Q.read=true;Q.work=null;save();setTimeout(()=>{if(S.page==='practice'){practice();land()}},Desk.calm()?300:1500)}})};

/* ---- write your own ---- */
const WAYS=[['slide','Slid alphabet','Every letter moves the same number of places.',15],['mix','Mixed alphabet','Every letter is swapped for another.',80],['word','Keyword','Several slid alphabets take turns.',120],['grid','Shuffled columns','The letters stay, their order changes.',30],['both','Shuffled and slid','Two locks, one on top of the other.',40],['pad','One sheet, used twice','Two messages that give each other away.',40],['wheels','Wheel machine','Three turning wheels. Give your friend a word.',25]];
const hidden=W=>{const r=C.dice(W.seed),w={kind:W.way,text:W.text,gaps:W.gaps,k:W.k,perm:C.mixed(r),key:C.nums(C.letters(W.word)||'A'),order:C.orderOf(C.letters(W.cols).length>1?C.letters(W.cols):'AB'),set:{order:W.order,at:W.at},text2:W.text2};
  if(w.kind==='pad'){let a=C.letters(w.text),b=C.letters(w.text2);if(a&&b){const n=Math.max(a.length,b.length);w.text+=' '+'X'.repeat(n-a.length);w.text2+=' '+'X'.repeat(n-b.length)}w.sheet=Array.from({length:Math.max(a.length,b.length)},()=>Math.floor(r()*26))}return C.hide(w)};
const write=()=>{
  clear();main.className='write';const W=S.write,done=allRead();if(done)look('end',true);
  const left=el('section','form'),right=el('section','out');main.append(el('h2',null,done?'Write back':'Write your own'),para('lead',done?'The rock is listening, and so are your friends. Type a message, choose a way to hide it, and copy it out.':'Type a message, choose a way to hide it, and copy it out. A friend can paste it into their own hut, under Read, and break it.'),left,right);
  const area=(label,k,rows)=>{const l=el('label','field',`<span>${label}</span>`),t=el('textarea');t.rows=rows;t.value=W[k];t.maxLength=600;t.spellcheck=true;t.oninput=()=>{W[k]=t.value;save();draw()};l.append(t);return l};
  left.append(area('Your message','text',3));const second=area('The second message, on the same sheet','text2',3);left.append(second);
  const ways=el('div','ways');ways.setAttribute('role','radiogroup');ways.setAttribute('aria-label','How to hide it');for(const [id,name,sayIt] of WAYS){const l=el('label',null,`<input type="radio" name="way" value="${id}"${W.way===id?' checked':''}><span><b>${name}</b> ${sayIt}</span>`);l.firstChild.onchange=()=>{W.way=id;W.give=null;save();set();draw()};ways.append(l)}left.append(ways);
  const own=el('div','own'),opts=el('div','opts');left.append(own,opts);
  const text=(label,k,max)=>{const l=el('label','field short',`<span>${label}</span>`),t=el('input');t.type='text';t.maxLength=max;t.value=W[k];t.autocomplete='off';t.oninput=()=>{W[k]=C.letters(t.value);save();draw()};t.onblur=()=>t.value=W[k];l.append(t);return l};
  const tick=(label,k)=>{const l=el('label','tick'),t=el('input');t.type='checkbox';t.checked=W[k];t.onchange=()=>{W[k]=t.checked;save();draw()};l.append(t,el('span',null,label));return l};
  const newSeed=()=>{const a=new Uint32Array(1);try{crypto.getRandomValues(a)}catch(e){a[0]=Date.now()}W.seed=a[0]||1;save();draw()};
  const set=()=>{own.innerHTML='';opts.innerHTML='';second.hidden=W.way!=='pad';
    if(W.way==='slide'||W.way==='both'){const r=Desk.Ruler({name:'How far to slide',get:()=>W.k,set:k=>{W.k=k;save();r.draw(true);draw()},letters:()=>[],bars:false});own.append(r.box);r.draw()}
    if(W.way==='mix')own.append(btn('plain','Mix the letters again',newSeed));if(W.way==='pad')own.append(btn('plain','Tear off another sheet',newSeed));
    if(W.way==='word')own.append(text('The keyword','word',10));if(W.way==='grid'||W.way==='both')own.append(text('A word to shuffle by, one column for each letter','cols',10));
    if(W.way==='wheels'){const d=el('div','starts','<span>Where the wheels start</span>');W.order.forEach((w,j)=>{const l=el('label',null,`<span>${C.WHEELS[w].name}</span>`),q=el('select');q.innerHTML=[...C.ABC].map((c,i)=>`<option value="${i}"${W.at[j]===i?' selected':''}>${c}</option>`).join('');q.onchange=()=>{W.at[j]=+q.value;save();draw()};l.append(q);d.append(l)});own.append(d,btn('plain','Put the wheels in another order',()=>{const o=Crack.ORDERS;W.order=o[(o.findIndex(x=>x.join()===W.order.join())+1)%6].slice();save();set();draw()}))}
    if(['slide','mix','word','wheels'].includes(W.way))opts.append(tick('Leave the gaps between the words','gaps'));opts.append(tick('Tell your friend which way it was hidden','tell'))};
  const facts=el('p','facts'),chips=el('div','chips'),code=el('pre','code'),acts=el('div','links'),said=el('p','told');said.setAttribute('role','status');const copy=btn('go','Copy it',async()=>{const t=code.textContent;let ok=false;try{await navigator.clipboard.writeText(t);ok=true}catch(e){try{const a=el('textarea');a.value=t;a.style.cssText='position:fixed;opacity:0';document.body.append(a);a.select();ok=document.execCommand('copy');a.remove()}catch(e2){}}said.textContent=ok?'Copied. Paste it into a letter to your friend.':'Copying is blocked here. Select the text and copy it by hand.'}),tryIt=btn('plain','Try to read it yourself',()=>{S.friend={text:code.textContent,work:null,read:false};go('read',true)});
  acts.append(copy,tryIt);if(done)acts.append(btn('plain','Tap it out to the rock',()=>rock()));right.append(facts,chips,code,acts,said);
  let m=null;const draw=()=>{const two=W.way==='pad',n=C.letters(W.text).length,n2=C.letters(W.text2).length,ready=n&&(!two||n2);facts.classList.toggle('empty',!ready);copy.disabled=tryIt.disabled=!ready;said.textContent='';acts.hidden=!ready;
    if(!ready){facts.textContent=two&&n?'Now write the second message. The hut will hide both with the same sheet.':'What you write appears here, hidden.';chips.innerHTML='';code.hidden=true;m=null;return}
    m=hidden(W);const least=W.way==='word'?25*Math.max(1,C.letters(W.word).length):WAYS.find(w=>w[0]===W.way)[3],lost=/\d/.test(W.text+(two?W.text2:''));facts.textContent=`${m.sent.length} letters. ${n<least?`That is short. This way is kinder to your friend with ${least} or more.`:'Long enough to be broken fairly.'}${lost?' Numbers are left out, so write them as words.':''}${two&&n!==n2?' The shorter message is filled up with X.':''}${m.filled?` The grid is filled up with ${m.filled===1?'one X':H.num(m.filled)+' letters X'}.`:''}`;
    const words=[...new Set(C.words(W.text+(two?' '+W.text2:'')))].filter(x=>x.length>3&&x.length<13&&!/^X+$/.test(x)).slice(0,14),needs=two||W.way==='wheels'||W.way==='mix'&&!W.gaps;if(W.give&&!words.includes(W.give))W.give=null;const give=W.give||(W.give!==''&&needs?words.slice().sort((a,b)=>b.length-a.length)[0]:null);
    chips.innerHTML='';if(words.length){chips.append(el('span',null,'Give your friend one word to start from:'));for(const w of words){const b=btn('chip',w,()=>{W.give=give===w?'':w;save();draw()});b.setAttribute('aria-pressed',give===w);chips.append(b)}}
    code.hidden=false;code.textContent=C.pack(m,{tell:W.tell,word:give||null})};
  /* the hut can send, now that it has a key: the lamp on the rock answers */
  const rock=()=>{if(!m)return;said.textContent='You tap it out, letter by letter.';const b=$('view').querySelector('.beam');top();setTimeout(()=>{if(b&&S.page==='write'){b.classList.remove('blink');void b.getBoundingClientRect();b.classList.add('blink')}said.textContent='Across the water, the lamp on Pepper Rock blinks twice. They have it.'},1400)};
  set();draw()};

/* ---- a friend's message ---- */
const friendly=u=>{const tools=u.sent2?['pair']:{slide:['strip'],mix:['alphabet','slip'],word:['turns'],grid:['grid'],both:['strip','grid'],wheels:['wheels']}[u.kind]||['strip','alphabet','slip','turns','grid','wheels'];
  const p=Object.assign(u,{tools,tally:true,lumpsRow:true,swap:true,wheels:[0,1,2]});if(p.sent2){const n=Math.min(p.sent.length,p.sent2.length);p.sent=p.sent.slice(0,n);p.sent2=p.sent2.slice(0,n);p.gaps=false}return p};
const general=p=>{const w=p.word;if(p.sent2)return{id:'g-pad',tool:'pair',lines:[{say:w?`One of the two says ${w} somewhere. Put it on the word slip.`:'Guess a word that people often write, such as THANK or TOMORROW, and put it on the word slip.'},{say:'Move the slip along and watch the other message. The tall bars on the track are the places where it looks most like English.'},{say:'If nothing fits in the top message, try the same word in the bottom one.'}]};
  if(p.kind==='wheels')return{id:'g-wheels',tool:'wheels',lines:[{say:w?`${w} is in it. Put it on the word slip and let the machine look.`:'The machine needs a word to look for. Ask your friend for one, or guess a long one.'},{say:'If it never stops, swap two wheels and let it look again. There are six orders.'}]};
  return{id:'g-'+(p.kind||'any'),tool:null,lines:[{say:'Look at the bars first. They tell you what was done to the letters.'},{say:'The shape of English, slid along: use the paper strip. The shape of English, not slid at all: the letters are only shuffled, so use the column grid.'},{say:'Tall and short bars in no usual order: a mixed alphabet. Nearly flat bars: strips in turn, or the wheel machine.'}]}};
const few=u=>u.sent.length<4||!!u.sent2&&u.sent2.length<4;
const reader=()=>{
  clear();const F=S.friend;main.className='write reading';const u=F.text?C.unpack(F.text):null;
  if(!u||few(u)||!F.open){const box=el('section','form'),l=el('label','field','<span>The message</span>'),t=el('textarea');t.rows=8;t.value=F.text;t.placeholder='Paste it here';t.maxLength=6000;t.oninput=()=>{F.text=t.value;F.work=null;F.read=false;save();b.disabled=few(C.unpack(t.value))};l.append(t);const b=btn('go','Put it on the desk',()=>{F.open=true;save();reader();land()});b.disabled=few(C.unpack(F.text||''));box.append(l,b);main.append(el('h2',null,'Read a friend’s message'),para('lead','Paste what your friend sent. Any hidden text will do, from this hut or from somewhere else, as long as it is made of letters.'),box);return}
  const p=friendly(u),links=el('div','links'),sheet=el('section','sheet'),bench=el('section','bench');links.append(btn('plain','Another message',()=>{S.friend={text:'',work:null,read:false,open:false};save();reader();land()}));main.className='story practising';
  const told=()=>{const r=F.read,a=Lexicon.gaps(r,known).join(' ').toLowerCase(),b=F.read2?Lexicon.gaps(F.read2,known).join(' ').toLowerCase():null;return{fair:p.gaps?C.show(C.nums(r),p.cut).toLowerCase():a,fair2:b}};
  if(F.read){main.className='story readout';sheet.append(fairCopy(told()));const side=el('section','then');side.append(para('after',p.check?'You have read it, every letter. The check line agrees.':'Your reading, written out.'),p.gaps?'':para('small','The letters came without gaps, so the hut has guessed where the words end.'),links);links.append(btn('go','Write one back',()=>go('write')));main.append(el('h2',null,'A friend’s message'));sides([sheet],[side]);return}
  const ways=p.kind?`It was hidden this way: ${C.NAMES[p.kind]}.`:'Nobody has said how it was hidden, so all the tools are on the desk.';main.append(el('h2',null,'A friend’s message'));sides([para('before',ways+(p.word?` One word is in ${p.sent2?'one of the two':'it'}: ${p.word}.`:'')),sheet],[links,bench]);
  const finish=()=>{F.read=C.text(M.reading(p,F.work));F.read2=p.sent2?C.text(M.second(p,F.work)):null;save()};if(!p.check)links.append(btn('plain','I have read it',()=>{const r=M.reading(p,F.work);if(r.some(x=>x==null)){desk&&(bench.querySelector('.told').textContent='Some letters are still missing.');return}finish();reader();land()}));
  let truth;const work=()=>{if(truth!==undefined)return truth;truth=null;if(p.check&&!p.sent2){const f=Crack.solve(p,q=>C.check(q)===p.check);if(f){const w=Lexicon.gaps(C.text(f.plain),known),key={k:f.k||0,key:f.key,set:f.order&&{order:f.order,at:f.at}};if(f.at&&!f.order)key.order=C.place(f.at);truth=Object.assign({},p,{kind:f.kind,plain:f.plain,key,cut:p.gaps?p.cut:w.map(x=>x.length),ask:null})}}return truth};
  F.work=F.work||M.blank(p);desk=Desk(sheet,bench,p,F.work,{save,hint:s=>{const q=work();return q?H.hint(q,s):general(p)},done(){finish();setTimeout(()=>{if(S.page==='read'){reader();land()}},Desk.calm()?300:1500)}})};

/* ---- moving about ---- */
const PAGES={story,practice,write,read:reader};
const go=(page,openIt)=>{S.page=PAGES[page]?page:'story';if(page==='read'&&openIt)S.friend.open=true;save();document.querySelectorAll('[data-page]').forEach(b=>b.dataset.page===S.page?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));$('window').hidden=!(S.page==='story'||S.page==='write'&&allRead());document.body.dataset.page=S.page;line();PAGES[S.page]();top()};
document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>go(b.dataset.page));
document.addEventListener('visibilitychange',()=>{document.body.classList.toggle('asleep',document.hidden);if(document.hidden)keep()});addEventListener('pagehide',keep);

const start=d=>{if(!d)try{d=JSON.parse(localStorage.getItem(KEY))}catch(e){d=null}
  if(d&&typeof d==='object'&&d.read){if(!(d.v>=2)&&d.work)delete d.work.m9;/* the old sheet has had other words since then */for(const k of Object.keys(S))if(d[k]!=null&&typeof d[k]===typeof S[k])S[k]=typeof S[k]==='object'&&!Array.isArray(S[k])?Object.assign(S[k],d[k]):d[k]}
  if(!ALL.some(m=>m.id===S.at)||!here(S.at)&&S.at!=='m9')S.at=(ALL.find(m=>!S.read[m.id])||ALL[0]).id;go(S.page)};
self.claude?.hot?.snapshot?.(()=>S);
if(self.claude?.hot?.ready)self.claude.hot.ready(start);else start(self.claude?.hot?.data);
self.Hut={S:()=>S,desk:()=>desk,open,go};
})();
