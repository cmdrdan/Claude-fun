/* The view from the window: one drawing whose sky, sea and small happenings change with the story. */
(function(root){
'use strict';
/* sky top, sky low, far land, sea far, sea near, rock, stones, snow */
const LIGHT={
  dusk:['#3c4468','#d98f77','#4d4a68','#57648a','#313a5e','#1f2138','#17172a'],
  night:['#141a33','#2c3a5f','#1c2442','#1f2d50','#141d38','#0d1226','#0a0d1d'],
  rain:['#3a4250','#6b7480','#475060','#4c5a68','#333f4d','#20262f','#181c24'],
  clear:['#1b2350','#6a5a8a','#2b2f5c','#35407a','#1f2750','#12162f','#0e1025'],
  fog:['#8d8f98','#b5b2ae','#a0a0a4','#9599a0','#7c828c','#6b6f79','#3c3f47'],
  gale:['#20262f','#474c52','#262b33','#2b353f','#1a222b','#0f1318','#0b0e13'],
  snow:['#5b6a86','#c4c6cf','#8e97ab','#7f8ca6','#56647f','#3a4358','#e6e8ec'],
  moon:['#18244a','#4a5f8f','#2c3d68','#334a7a','#1e2d55','#151d38','#cdd5e6'],
  old:['#7b6a78','#e8b48f','#8b7480','#8d8396','#5f5a75','#3a3548','#2a2635'],
  late:['#10142c','#273257','#181e3b','#1c284b','#111935','#0b0f22','#080b19'],
  dawn:['#5a5f8c','#f3b98f','#6d6384','#8a83a0','#5a5f86','#332f49','#3a3548'],
  home:['#1a1f45','#7c4f6e','#2c2850','#2f3767','#1c2348','#11132b','#0d0e20']};
/* what stands in each view: before the message is read, and what is new once it is */
const VIEWS={
  m1:[{light:'dusk'},{lamp:1,mine:1}],m2:[{light:'night',lamp:1,mine:1,stars:1},{seals:1}],m3:[{light:'rain',lamp:1,mine:1,rain:1},{}],
  m4:[{light:'clear',lamp:1,mine:1,stars:1,person:1,moon:1},{}],m5:[{light:'fog',lamp:1,mine:1,fog:1},{}],m6:[{light:'gale',lamp:1,mine:1,rain:2,waves:1},{}],
  m7:[{light:'snow',lamp:1,mine:1,snow:1,white:1},{}],m8:[{light:'moon',lamp:1,mine:1,stars:1,moon:1,white:1,search:1},{}],m9:[{light:'old',lamp:0,white:0,boat:1},{}],
  m10:[{light:'night',lamp:1,mine:1,stars:1,seals:1},{}],m11:[{light:'late',lamp:1,mine:1,stars:1,moon:1},{}],m12:[{light:'dawn',lamp:1,stones:1,meet:1},{}],
  end:[{light:'home',lamp:2,mine:1,stars:1,stones:0,seals:1},{}]};
const dots=(n,seed,f)=>{let s=seed,o='';const r=()=>(s=(s*16807)%2147483647)/2147483647;for(let i=0;i<n;i++)o+=f(r(),r(),r(),i);return o};
const draw=(v,id)=>{const [top,low,far,sea,near,rock,shore]=LIGHT[v.light],lamp='#ffd98a',H=148;
  const stars=v.stars?dots(70,11,(x,y,z)=>`<circle cx="${(x*1440).toFixed()}" cy="${(y*H*.8).toFixed()}" r="${(.5+z*1).toFixed(1)}" fill="#f4ecd6" opacity="${(.35+z*.55).toFixed(2)}"/>`):'';
  const bands=dots(26,5,(x,y,z,i)=>{const yy=H+6+y*62;return`<rect x="${(x*1440-60).toFixed()}" y="${yy.toFixed(1)}" width="${(40+z*150).toFixed()}" height="${(1+y*2).toFixed(1)}" rx="1" fill="${i%3?far:low}" opacity="${i%3?.55:.3}"/>`});
  const X=930;/* the rock */
  const glow=v.lamp?`<g class="beam">${v.light==='fog'?`<circle cx="${X}" cy="66" r="54" fill="${lamp}" opacity=".28"/><circle cx="${X}" cy="66" r="26" fill="${lamp}" opacity=".5"/>`:`<path d="M${X} 66 L${X-760} 20 L${X-760} 96 Z" fill="url(#beam-${id})"/><path d="M${X} 66 L${X+560} 34 L${X+560} 92 Z" fill="url(#beam2-${id})"/><circle cx="${X}" cy="66" r="20" fill="${lamp}" opacity=".35"/>`}</g>`:'';
  const path=v.lamp&&v.light!=='fog'?dots(16,23,(x,y,z,i)=>`<rect x="${(X-22+x*44-i*.6).toFixed(1)}" y="${(H+4+i*4).toFixed(1)}" width="${(8+z*26).toFixed(1)}" height="1.8" fill="${lamp}" opacity="${(.75-i*.035).toFixed(2)}"/>`):'';
  const win=(x,y,on,c='')=>`<rect x="${x}" y="${y}" width="6" height="7" fill="${on?lamp:rock}"${on?'':' opacity=".8"'} class="${c}"/>`;
  const snowcap=v.white?`<path d="M${X-92} 138q20-16 44-17q30-12 56-8q34 2 60 15q12 4 22 10q-40-8-84-9q-52-2-98 9z" fill="${shore}"/><path d="M${X+16} 99l19-13 20 13z" fill="${shore}"/>`:'';
  const house=`<path d="M${X-112} ${H+2}q8-12 26-16q18-17 44-18q32-10 62-6q36 3 58 16q22 5 34 24z" fill="${rock}"/>
    <path d="M${X-9} 116l3-44h12l3 44z" fill="${v.light==='fog'?'#7d818b':v.light==='snow'||v.light==='dawn'||v.light==='old'?'#efe6da':'#8b8fa6'}"/><path d="M${X-7.6} 100h15.200l-.5-9h-14.200z" fill="${rock}"/><rect x="${X-9}" y="70" width="18" height="3" fill="${rock}"/><rect x="${X-5}" y="60" width="10" height="10" fill="${v.lamp?lamp:rock}"/><path d="M${X-8} 60l8-8 8 8z" fill="${rock}"/>
    <path d="M${X+18} 118v-19l17-12 18 12v19z" fill="${rock}"/><rect x="${X+44}" y="84" width="5" height="10" fill="${rock}"/>${win(X+25,103,v.lamp,v.search?'one':'')}${win(X+38,103,v.lamp>1||v.search||v.light==='home',v.search?'two':'')}`;
  const seal=(x,y,s,f)=>`<g transform="translate(${x} ${y}) scale(${f?-s:s} ${s})"><ellipse cx="22" cy="15" rx="34" ry="5" fill="${shore}"/><path d="M1 10q-4-10 1-17q3-5 8-4q5 2 4 8q-1 4 3 6q8 5 18 3q8-2 12-9q2-3 6-2q3 1 1 5q4 0 4 3q-1 3-6 3q-5 9-18 11q-22 3-33-7z" fill="#666c92"/><circle cx="6" cy="-6" r="1.200" fill="${shore}"/></g>`;
  const seals=v.seals?seal(540,192,1)+seal(650,197,.8,1)+seal(716,194,.7):'';
  const person=v.person?`<g fill="${low}"><circle cx="${X-34}" cy="110" r="2.600"/><path d="M${X-37.5} 126l1.200-13h4.600l1.200 13z"/><rect x="${X-31}" y="114" width="7" height="6"/></g>`:'';
  const boat=v.boat?`<g transform="translate(640 160)"><path d="M0 0h52l-8 10h-36z" fill="${rock}"/><rect x="24" y="-26" width="2.500" height="26" fill="${rock}"/><path d="M27-25v20h17z" fill="#efe1d2"/><circle cx="12" cy="-3" r="3" fill="${rock}"/><circle cx="19" cy="-4" r="3.500" fill="${rock}"/></g>`:'';
  /* the causeway, stone by stone, and two lanterns that find each other */
  const stones=v.stones?dots(21,41,(x,y,z,i)=>{const t=1-Math.pow(1-i/20,1.350),xx=410+t*430,yy=196-t*46+Math.sin(t*5)*3;return`<ellipse cx="${xx.toFixed()}" cy="${yy.toFixed(1)}" rx="${(12-t*8+z*2).toFixed(1)}" ry="${(4-t*2.400).toFixed(1)}" fill="${rock}"/>`}):'';
  const who=(x,y,s,c)=>`<g class="${c}"><g transform="translate(${x} ${y}) scale(${s})"><circle cx="0" cy="-19" r="4" fill="${shore}"/><path d="M-5.500 0l2-15h7l2 15z" fill="${shore}"/><circle cx="9" cy="-9" r="8" fill="${lamp}" opacity=".45"/><circle cx="9" cy="-9" r="3" fill="#fff1c4"/></g></g>`;
  const meet=v.meet?who(640,172,1,'walk-a')+who(664,170,.92,'walk-b'):'';
  const shoreline=`<path d="M0 220V196q70-14 150-8q90 4 150 12q80 8 130 6q60 0 110 6q120 8 260 4q180-6 320 0q160 8 320-6v10z" fill="${shore}"/><path d="M0 220V176q60-22 128-16q70 8 118 30q30 12 40 30z" fill="${rock}"/>`;
  const village=`<path d="M0 ${H}v-26q90-18 170-12q110 6 190 30q30 6 60 8z" fill="${far}"/><path d="M1180 ${H}q60-22 140-26q70-4 120 6v20z" fill="${far}"/>${[[96,122],[118,126],[150,120],[196,130],[232,134],[268,138]].map(([x,y],i)=>`<path d="M${x-5} ${y}h14v-7l-7-6-7 6z" fill="${near}"/>${v.light==='old'||v.light==='dawn'&&i%2?'':`<rect x="${x}" y="${y-6}" width="3.500" height="4" fill="${lamp}" opacity=".9"/>`}`).join('')}`;
  const waves=v.waves?dots(18,77,(x,y,z)=>{const xx=x*1440,yy=H+8+y*50,w=20+y*40;return`<path d="M${xx.toFixed()} ${yy.toFixed()}q${(w/3).toFixed()}-${(6+y*9).toFixed()} ${(w/1.6).toFixed()}-1q-${(w/4).toFixed()}-3-${(w/1.6).toFixed()} 1z" fill="#c9d0d4" opacity="${(.35+z*.4).toFixed(2)}"/>`}):'';
  const fall=v.rain?`<g class="rain">${dots(v.rain*60,31,(x,y)=>`<path d="M${(x*1500).toFixed()} ${(y*300-60).toFixed()}l${-6*v.rain} 18" stroke="#dfe6ee" stroke-width="1" opacity=".38"/>`)}</g>`:v.snow?`<g class="snow">${dots(90,57,(x,y,z)=>`<circle cx="${(x*1440).toFixed()}" cy="${(y*300-70).toFixed()}" r="${(1+z*1.700).toFixed(1)}" fill="#fff" opacity=".85"/>`)}</g>`:'';
  const moon=v.moon?`<circle cx="${id==='m8'?560:1180}" cy="60" r="17" fill="#f6ecd0"/>${dots(8,9,(x,y,z,i)=>`<rect x="${((id==='m8'?560:1180)-14+x*28).toFixed()}" y="${H+5+i*5}" width="${(6+z*18).toFixed()}" height="1.600" fill="#f6ecd0" opacity=".45"/>`)}`:'';
  return`<svg viewBox="0 0 1440 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>
    <linearGradient id="sky-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${low}"/></linearGradient><linearGradient id="sea-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sea}"/><stop offset="1" stop-color="${near}"/></linearGradient>
    <linearGradient id="beam-${id}" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="${lamp}" stop-opacity=".5"/><stop offset="1" stop-color="${lamp}" stop-opacity="0"/></linearGradient><linearGradient id="beam2-${id}"><stop offset="0" stop-color="${lamp}" stop-opacity=".42"/><stop offset="1" stop-color="${lamp}" stop-opacity="0"/></linearGradient></defs>
    <rect width="1440" height="${H+1}" fill="url(#sky-${id})"/>${stars}${v.moon?moon.split('<rect')[0]:''}${village}<rect y="${H}" width="1440" height="${220-H}" fill="url(#sea-${id})"/>${bands}${v.moon?moon.slice(moon.indexOf('<rect')):''}${path}${glow}${house}${snowcap}${person}${waves}${boat}${stones}${meet}${shoreline}${seals}${v.fog?`<rect width="1440" height="220" fill="#c9c7c3" opacity=".34"/><rect y="96" width="1440" height="60" fill="#d8d6d1" opacity=".3"/>`:''}${fall}
    ${v.mine?`<g class="mine"><ellipse cx="420" cy="222" rx="150" ry="70" fill="${lamp}" opacity=".16"/><ellipse cx="420" cy="224" rx="74" ry="40" fill="${lamp}" opacity=".26"/></g><g transform="translate(420 220)"><path d="M-13 0h26l-3-9h-20z" fill="#7a4a24"/><path d="M-9-9q-6-14 2-26h14q8 12 2 26z" fill="#fff0bf"/><path d="M-3-12q-4-9 3-16q7 7 3 16z" fill="#f2a63a"/><path d="M-8-35h16l-3-6h-10z" fill="#7a4a24"/></g>`:''}</svg>`};
const view=(id,read)=>{const v=VIEWS[id]||VIEWS.end;return Object.assign({},v[0],read?v[1]:null)};
const words=(id,read)=>{const v=view(id,read),o=[];o.push({dusk:'Dusk over the sea',night:'Night over the sea',rain:'Rain over the sea',clear:'A clear night over the sea',fog:'Fog over the sea',gale:'A gale at sea',snow:'Snow falling on a flat sea',moon:'Moonlight on snow and sea',old:'An early morning, fifty years ago',late:'A dark, still night',dawn:'Dawn, with the tide far out',home:'Evening over the sea'}[v.light]);
  o.push(v.lamp>1?'two lights on Pepper Rock':v.lamp?'the lamp lit on Pepper Rock':'Pepper Rock, dark');if(v.mine)o.push('your own lamp on the sill');if(v.seals)o.push('seals on the stones');if(v.meet)o.push('two people with lanterns meeting on the causeway');if(v.boat)o.push('a small boat leaving');return o.join(', ')+'.'};
const api={draw:(id,read)=>draw(view(id,read),id),words,VIEWS};
if(typeof module!=='undefined')module.exports=api;root.Scene=api;
})(typeof self!=='undefined'?self:globalThis);
