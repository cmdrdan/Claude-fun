/* Sentences for the practice messages, all written for this hut, and the dealer that hides them.
   The same kind and number always give the same message. */
(function(root){
'use strict';
const C=typeof module!=='undefined'?require('./core.js'):root.Codes;
const BANK=[
'The harbour cat has learned to open the bread bin with one paw.',
'My grandmother knits a scarf every winter and gives it to the coldest neighbour.',
'We painted the kitchen yellow, and now it looks sunny even in the rain.',
'Someone has left a basket of plums on the bench by the ferry.',
'The baker lets the children shape the last loaf, so on Fridays it is always a dragon.',
'If you hold the shell to your ear you can hear your own heart and call it the sea.',
'The old tractor will not start until somebody sings to it.',
'There were eleven swans on the river this morning, and one very proud duck.',
'I have hidden the birthday cake in the boat shed, behind the red sails.',
'Our teacher keeps a snail in a glass jar and tells it the news every morning.',
'The lighthouse stairs have one hundred and ninety steps, and I counted every one of them twice.',
'When the power went out, the whole street came round with candles and soup.',
'The postman says the hill gets steeper every year, but it is the letters that are heavier.',
'She planted sunflowers along the railway line so the drivers would have something to wave at.',
'Bring the big umbrella, because the small one has a hole the shape of a heart.',
'The kite was in the tree for so long that a robin built a nest on its tail.',
'We found a map in the attic, and it leads to the attic.',
'My brother can whistle through a blade of grass loudly enough to stop a bus.',
'The museum has a room full of clocks, and no two of them agree.',
'Leave your muddy boots by the door and come and see what the hens have done.',
'The snowman wore my best hat until the thaw, and then the hedgehog had it.',
'A whale came into the bay at breakfast and stayed until the washing was dry.',
'Father built a chair with three legs, because he said that it could never wobble.',
'The library is open on Sunday if you knock and know the name of the dog.',
'Every evening the fisherman counts his nets, his fish and his blessings, in that order.',
'The orchestra lost its drummer, so the carpenter brought his hammer and did rather well.',
'There is a small green door in the garden wall, and the key has always been under the geranium.',
'We walked home along the beach by the light of one torch and a great many stars.',
'The apples from the crooked tree are the sweetest, and only the wasps and I know it.',
'Nobody could mend the piano until the blind tuner came and found a mouse in it.',
'I wrote your name on the frosty window, and by noon it had run away.',
'The village shop sells string, stamps, onions and good advice.',
'Two goats got into the town hall and voted against everything.',
'It took the four of us all summer to dig the pond, and the frogs moved in overnight.',
'The ferry was late because the captain had stopped to rescue a football.',
'On clear days you can see the island, and on foggy days you can smell its bakery.',
'My aunt keeps her buttons in a biscuit tin and her biscuits in the button drawer.',
'The bridge hums when the wind is in the west, and the cows gather underneath to listen.',
'Please water the tomatoes and tell the parrot that I shall be back on Tuesday.',
'The youngest player on the chess team is seven and has beaten the mayor twice.',
'We tied a bell to the goat, and now the goat goes to the church and stands by the bells.',
'The tailor made a coat with nine pockets for a boy who collects stones.',
'Every lamp in the valley was lit that night to show the lost walkers the way home.',
'An otter has moved in under the jetty and is charging us one fish a day.',
'The radio only works if someone stands by the window holding a spoon.',
'She sailed around the world with a sewing machine and came back with a quilt of flags.',
'My uncle talks to his bees, and he says that they are very good at keeping secrets.',
'The train stops at our station for one minute, which is just long enough to hand up a sandwich.',
'After the storm we found a wooden horse on the beach, with seaweed in its mane.',
'The choir practises in the swimming hall, because everyone sounds better there.',
'He carved a spoon for every guest at the wedding, and one extra, for whoever might come late.',
'The river has moved a little to the left this year, and nobody has told the bridge.',
'Grandfather can tell the time by the smell of the bakery and is never more than ten minutes out.',
'There is a rainbow over the car park, and three people have already parked beneath it.',
'We lost the oars, so we rowed back with a frying pan and a tennis racket.',
'The night nurse knows all the constellations and teaches them to anyone who cannot sleep.',
'The old oak has a letter box now, and somebody answers every letter.',
'Our football pitch slopes, so in the second half everybody is much better.',
'The farmer paints numbers on his sheep, but the lambs swap places when he is not looking.',
'I dropped my ring in the jam, and it came back to me in January, on toast.',
'The owl in the barn asks the same question every night, and the mice never answer.',
'We made a boat of newspaper, and it carried the headline all the way to the weir.',
'The dentist has a goldfish called Courage, and you may hold the bowl if you need to.',
'It rained for a week, and then every snail in the county went out for a walk.',
'The caretaker plays the violin in the empty school when he thinks the building is asleep.',
'A stranger mended our gate in the night and left a note that said it had been squeaking.',
'The moon was so bright that the cockerel got up, made a fool of himself, and went back to bed.',
'My sister is learning the trumpet, and our neighbours are learning to garden at the far end.',
'The ice on the lake sings before it cracks, so listen first and skate afterwards.',
'Somebody in the next compartment is peeling an orange, and the whole train is happier.',
'We keep an empty chair at the table for the friend we have not met yet.',
'The mountain hut has no lock, only a sign asking you to leave some firewood for the next person.',
'The puppy has eaten the instructions, so we shall have to build the wardrobe from memory.',
'There is a tortoise in the garden who has seen six kings, four queens and no reason to hurry.'
];
const KEYS='BREAD LEMON OTTER CANDLE TEAPOT MITTEN BUTTON PEBBLE ANCHOR WALNUT GINGER VIOLIN PARSNIP LANTERN PUDDING BISCUIT WHISTLE FEATHER HARBOUR MOON KITE SNOW TOAST PLUM WOOL MARBLE THIMBLE CARROT PILLOW HONEY'.split(' ');
/* the practice shelf: what each kind is called and what it is good for */
const SHELF=[
{id:'slide',name:'Slid alphabet',say:'Every letter moved the same number of places.'},
{id:'mix',name:'Mixed alphabet',say:'Each letter swapped for another. The gaps between words are left in.'},
{id:'mixfives',name:'Mixed alphabet, in fives',say:'No gaps, but you are told one word that is in it.'},
{id:'word',name:'Keyword',say:'Several slid alphabets taking turns.'},
{id:'grid',name:'Shuffled columns',say:'The right letters in the wrong order.'},
{id:'both',name:'Shuffled and slid',say:'Two locks, one on top of the other.'},
{id:'pad',name:'One sheet, used twice',say:'Two messages that give each other away.'},
{id:'wheel',name:'Wheel machine, one wheel',say:'Twenty-six places to start from.'},
{id:'wheels',name:'Wheel machine, three wheels',say:'You are told one word. The machine does the looking.'}];
const deal=(id,n)=>{
  const r=C.dice(C.nums(C.letters(id)).reduce((h,x)=>(h*31+x+7)>>>0,17)*7919+n*104729),pick=()=>{const s=C.shuffled(BANK,r);return s},p=pick(),len=t=>C.letters(t).length,kind={mixfives:'mix',wheel:'wheels'}[id]||id,w={kind};
  /* enough sentences to give the method something to hold on to */
  const take=(min,from=0)=>{let t=p[from],i=from+1;while(len(t)<min)t+=' '+p[i++];return t};
  const long=t=>{const u=[...new Set(C.words(t))].filter(x=>x.length>=6&&x.length<=12);return u.length?u[Math.floor(r()*u.length)]:C.words(t).sort((a,b)=>b.length-a.length)[0]};
  let word=null,row=0;
  if(id==='slide'){w.text=take(40);w.k=1+Math.floor(r()*25);w.gaps=r()<.5}
  if(id==='mix'){w.text=take(125);w.perm=C.mixed(r);w.gaps=true}
  if(id==='mixfives'){w.text=take(150);w.perm=C.mixed(r);w.gaps=false;word=long(w.text)}
  if(id==='word'){w.word=KEYS[Math.floor(r()*KEYS.length)];w.key=C.nums(w.word);w.text=take(30*w.word.length);w.gaps=r()<.5}
  if(id==='grid'||id==='both'){w.text=take(60);const L=len(w.text),fit=[5,6,7,8].filter(x=>L%x===0),n=fit.length?fit[Math.floor(r()*fit.length)]:5+Math.floor(r()*4);do w.order=C.shuffled(Array.from({length:n},(_,i)=>i),r);while(w.order.every((x,i)=>x===i));if(id==='both')w.k=1+Math.floor(r()*25)}
  if(id==='pad'){/* two sentences of the same length, so that every letter has a partner */
    let i=0;while(!p.some((x,j)=>j>i&&len(x)===len(p[i])))i++;w.text=p[i];w.text2=p.find((x,j)=>j>i&&len(x)===len(p[i]));
    w.sheet=Array.from({length:len(w.text)},()=>Math.floor(r()*26));row=r()<.5?0:1;word=long(row?w.text2:w.text)}
  if(id==='wheel'){w.text=take(60);w.set={order:[Math.floor(r()*3)],at:[Math.floor(r()*26)]};word=long(w.text)}
  if(id==='wheels'){w.text=take(60);w.set={order:C.shuffled([0,1,2],r),at:[0,1,2].map(()=>Math.floor(r()*26))};word=long(w.text)}
  const m=C.hide(w);
  const tools={slide:['strip'],mix:['alphabet'],mixfives:['alphabet','slip'],word:['turns'],grid:['grid'],both:['strip','grid'],pad:['pair'],wheel:['wheels'],wheels:['wheels']}[id];
  return Object.assign(m,{id:id+'-'+n,key:w,tools,tally:true,lumpsRow:true,swap:id==='wheels',word,wordRow:row,ask:null,fair:w.text,fair2:w.text2||null})};
const api={BANK,KEYS,SHELF,deal};
if(typeof module!=='undefined')module.exports=api;root.Practice=api;
})(typeof self!=='undefined'?self:globalThis);
