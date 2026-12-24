/* How to read a cryptic: every clue, with its full working.
   In a clue, {d:...} is the definition, {s:...} is the signal, {1:...} {2:...} are wordplay parts. Anything left bare is glue.
   Steps, in order. Capitals are letters on the bench.
     syn n X      part n means X                abbr n X   part n is shortened to X      lit n X   part n is used as it stands
     ana n X      stir the letters of part n    hid n X    X is hidden in part n         init n X  first letters of part n
     rev X Y      turn X round                  in X Y Z   put X inside Y                join X+Y Z  side by side
     cut X Y      X loses a letter or more      move X Y   first letter goes to the end  snd X Y   X sounds like Y
     half n X     the second half of part n     dd         two definitions               cd        one joking definition        */
(function (root) {
'use strict';
const HERO = { a: 'SANTA', c: '{1:Satan} {s:reformed}: {d:he brings presents}', s: ['ana 1 SANTA'], after: 'Most cryptic clues are like this: a definition at one end, and instructions for building the word at the other.' };
const LESSONS = [
  { id: 'two-meanings', name: 'Two meanings',
    say: ['A cryptic clue is two hints stuck together, with the join painted over. Each hint leads to the same answer.',
      'In the simplest kind, both hints are ordinary definitions. Your job is to find the join. The number at the end tells you how many letters.'],
    show: { a: 'SPRING', c: '{1:Season} to {2:jump}', s: ['dd'], after: 'Spring is a season, and to spring is to jump. The little “to” belongs with “jump”.' },
    turn: { a: 'MAIL', c: '{1:Post} {2:armour}', s: ['dd'], after: 'Chain mail, and the mail that comes through the door.' } },
  { id: 'stirred-letters', name: 'Stirred letters',
    say: ['From here on, only one of the two hints is a definition. It is always at the very start or the very end of the clue. The rest is wordplay: instructions for building the answer.',
      'Here the instruction is: take these letters and stir them. A signal word tells you to do it. Anything that sounds like mess, cooking, damage or change can be the signal. Setters, the people who write crosswords, call this an anagram.'],
    signals: 'mixed, broken, cooked, wild, repaired, strange, dancing, off, out, new',
    show: { a: 'SPARE', c: '{s:Stewed} {1:pears} {d:left over}', s: ['ana 1 SPARE'], after: 'Something spare is something left over. PARSE and SPEAR use the same letters, but the definition rules them out.' },
    turn: { a: 'STEAK', c: '{d:Meat} from {s:battered} {1:skate}', s: ['ana 1 STEAK'], after: 'In a chip shop, battered means one thing. In a crossword, it means the other.' } },
  { id: 'hidden-in-plain-sight', name: 'Hidden in plain sight',
    say: ['Sometimes the answer is sitting in the clue, already spelled out. It may run across the gap between two words, or sit inside one long word.',
      'The signal is something like “in”, “some of” or “part of”. When a clue has oddly chosen words in it, look for this first.'],
    signals: 'in, some, part of, a bit of, held by, seen in',
    show: { a: 'MARTIN', c: '{d:Bird} {s:in} {1:smart inn}', s: ['hid 1 MARTIN'], after: 'A martin is a small bird, a cousin of the swallow. Why would an inn be smart? Because the setter needed the letters.' },
    turn: { a: 'STEW', c: '{d:Meal} made from {s:some} {1:honest ewes}', s: ['hid 1 STEW'], after: 'Poor ewes.' } },
  { id: 'first-letters', name: 'First letters',
    say: ['The signal here is a phrase about beginnings, such as “at first” or “for starters”. It means: take only the first letter of each word.',
      'Count the words near the signal. If there are as many words as letters in the answer, you may have found one.'],
    signals: 'at first, for starters, leaders of, heads of, openers',
    show: { a: 'TIDE', c: '{1:Taking its driftwood elsewhere}, {s:at first}, {d:it goes in and out}', s: ['init 1 TIDE'], after: 'Here the wordplay is about the sea as well. When both hints talk about the same thing, the setter goes home happy.' },
    turn: { a: 'CAKE', c: '{1:Children always keep eating}, {s:for starters}, {d:something sweet}', s: ['init 1 CAKE'], after: 'They do.' } },
  { id: 'side-by-side', name: 'Side by side',
    say: ['Many long words are two short words standing next to each other. The clue defines each short word, one after the other, and then the whole.',
      'There is often no signal at all. The parts are just placed in order, unless a word such as “after”, “following” or “before” tells you to change it. Setters call this a charade, after the party game.',
      'A small word such as “is”, “for”, “in” or “from” may stand between the wordplay and the definition. It joins them, and gives no letters.'],
    show: { a: 'HEDGEHOG', c: '{1:Border} {2:pig} is {d:prickly character}', s: ['syn 1 HEDGE', 'syn 2 HOG', 'join HEDGE+HOG HEDGEHOG'], after: 'Border and pig belong to different parts, though they pretend to be together. Pulling apart words that seem to belong together is most of the skill.' },
    turn: { a: 'PANTRY', c: '{1:Criticise} {2:effort} for {d:food store}', s: ['syn 1 PAN', 'syn 2 TRY', 'join PAN+TRY PANTRY'], after: 'To pan a film is to criticise it. A try is an effort.' } },
  { id: 'short-for', name: 'Short for something',
    say: ['Words in a clue can stand for their usual abbreviations. “Right” may be only R, “street” ST and “one” I, as in Roman numbers.',
      'Two come from written music: quiet is P and loud is F. There are not very many, and the same ones come round again and again.'],
    table: [['right', 'R'], ['left', 'L'], ['quiet', 'P'], ['loud', 'F'], ['nothing', 'O'], ['one', 'I'], ['five', 'V'], ['doctor', 'DR'], ['street', 'ST'], ['old', 'O'], ['good', 'G'], ['cold', 'C'], ['hot', 'H'], ['time', 'T'], ['small', 'S'], ['unknown', 'X, Y or Z'], ['nurse', 'EN'], ['soldier', 'GI'], ['book', 'B'], ['energy', 'E'], ['university', 'U'], ['penny', 'P'], ['daughter', 'D'], ['journalist', 'ED']],
    show: { a: 'PLANE', c: '{1:Quiet} {2:road} for {d:something that flies}', s: ['abbr 1 P', 'syn 2 LANE', 'join P+LANE PLANE'], after: 'You will meet that P again. It is in a great many clues.' },
    turn: { a: 'FLIGHT', c: '{1:Loud} {2:lamp} for {d:a set of stairs}', s: ['abbr 1 F', 'syn 2 LIGHT', 'join F+LIGHT FLIGHT'], after: 'A flight of stairs.' } },
  { id: 'one-inside-another', name: 'One inside another',
    say: ['Now one part goes inside the other, instead of beside it. The signal tells you which is the outside: words like “holding”, “eating”, “round” and “keeping”.',
      'Or it tells you which is the inside: “in”, “within”, “entering”. So “hot in cat” puts H inside CAT.',
      'You have met “in” before, as a signal for hidden words. One signal can have several jobs, so try each of them.'],
    signals: 'in, holding, eating, keeping, round, about, outside, pocketing, catching',
    show: { a: 'CHAT', c: '{1:Cat} {s:holding} {2:hot} {d:conversation}', s: ['lit 1 CAT', 'abbr 2 H', 'in H CAT CHAT'], after: 'Sometimes a word in the clue is used exactly as it stands. Cat really does mean CAT.' },
    turn: { a: 'COAST', c: '{1:Actors} {s:round} {2:old} {d:seaside}', s: ['syn 1 CAST', 'abbr 2 O', 'in O CAST COAST'], after: 'The cast of a play, with old in the middle. Read as a sentence, it is a sad little tour in the off season.' } },
  { id: 'back-to-front', name: 'Back to front',
    say: ['Some words make another word when you read them backwards. The signal is anything that suggests going back, turning round or returning.',
      'In a clue that runs down the grid, “up” does the same job.'],
    signals: 'back, returned, turned, sent over, about, up',
    show: { a: 'STOP', c: '{s:Send back} {1:pots}? {d:Don’t!}', s: ['lit 1 POTS', 'rev POTS STOP'], after: 'Punctuation in a cryptic clue is there to mislead you. You can ignore nearly all of it.' },
    turn: { a: 'REGAL', c: '{1:Drink} {s:returned}, {d:fit for a king}', s: ['syn 1 LAGER', 'rev LAGER REGAL'], after: 'Every setter finds this pair sooner or later.' } },
  { id: 'say-it-aloud', name: 'Say it aloud',
    say: ['When a clue says “we hear”, “say” or “on the radio”, one part sounds the same as the answer but is spelled differently.',
      'Notice which word the signal is touching. That is the one you hear. The other hint gives the one you write down.'],
    signals: 'we hear, say, aloud, on the radio, reportedly, in speech',
    show: { a: 'BEAR', c: '{d:Large animal} is {1:naked}, {s:we hear}', s: ['syn 1 BARE', 'snd BARE BEAR'], after: 'The signal touches “naked”, so BARE is what we hear and BEAR is what we write.' },
    turn: { a: 'TALE', c: '{d:Story} of {1:an animal’s back end}, {s:say}', s: ['syn 1 TAIL', 'snd TAIL TALE'], after: '“Say” is one of the slyest signals, because we hardly see it when we read.' } },
  { id: 'lose-a-letter', name: 'Lose a letter',
    say: ['Take a word and knock a letter off it. “Headless” or “losing the first” takes off the front. “Endless” or “nearly all” takes off the back. “Heartless” takes out the middle. “Not right” takes out an R.',
      'If a clue is about something without a head, it is probably not a horror story.'],
    signals: 'headless, endless, nearly, almost, short, heartless, not right',
    show: { a: 'HOST', c: '{s:Headless} {1:ghost} is {d:one giving the party}', s: ['lit 1 GHOST', 'cut GHOST HOST'], after: 'All right, it is a bit of a horror story.' },
    turn: { a: 'PART', c: '{s:Endless} {1:party} is {d:only a bit}', s: ['lit 1 PARTY', 'cut PARTY PART'], after: 'Endless parties usually are.' } },
  { id: 'only-joking', name: 'Only joking',
    say: ['A few clues have no wordplay and no join. The whole clue is one definition, told as a joke, and often it ends with a question mark.',
      'There is nothing to take apart. Read it slowly, and ask what else each word could mean.'],
    show: { a: 'CLOCK', c: '{d:It hangs on the wall with its hands in front of its face}', s: ['cd'], after: 'Hands and a face, but not that kind.' },
    turn: { a: 'POSTBOX', c: '{d:It stands in a British street in a red coat, with its mouth full of letters}', s: ['cd'], after: 'Crossword people hear the word “letters” and think of the alphabet. The setter is counting on it.' } },
  { id: 'all-together', name: 'All together now',
    say: ['Real clues mix these. Look for the definition at one end, look for a signal, and build the rest a piece at a time. You do not have to see it all at once.',
      'If you have the answer but not the reason, write it in lightly. The reason often turns up later, on the stairs.'],
    show: { a: 'SNOWMAN', c: '{1:Small} {2:present}, {3:chap}: {d:one who’ll be gone by spring}', s: ['abbr 1 S', 'syn 2 NOW', 'syn 3 MAN', 'join S+NOW+MAN SNOWMAN'], after: 'The present is not the sort with a ribbon. The present is NOW.' },
    turn: { a: 'STOCKING', c: '{1:Feeding the fire}, {s:catching} {2:cold}, {d:one hung up at Christmas}', s: ['syn 1 STOKING', 'abbr 2 C', 'in C STOKING STOCKING'], after: 'That is every kind you need. The first puzzle is waiting.' } }
];

const PUZZLES = [
  { id: 'puzzle-1', name: 'First puzzle', note: 'Ten clues, all of kinds you have met.',
    grid: ['JOY.GUY', 'U...R..', 'DUBIOUS', 'G.L.U.T', 'EXAMPLE', '..M...A', 'USE.OIL'],
    across: [
      { a: 'JOY', c: '{s:Leaders of} {1:jolly old Yarmouth} getting {d:great pleasure}', s: ['init 1 JOY'] },
      { a: 'GUY', c: '{1:Fellow} with {2:a rope for the tent}', s: ['dd'], after: 'A guy rope holds a tent up.' },
      { a: 'DUBIOUS', c: '{1:Call} {2:promises to pay} {d:suspect}', s: ['syn 1 DUB', 'syn 2 IOUS', 'join DUB+IOUS DUBIOUS'], after: 'To dub someone is to call them something. An IOU is a promise to pay.' },
      { a: 'EXAMPLE', c: '{d:Instance} of {1:old flame} having {2:quite enough}', s: ['syn 1 EX', 'syn 2 AMPLE', 'join EX+AMPLE EXAMPLE'] },
      { a: 'USE', c: '{d:Employ} {s:some} {1:bus engineers}', s: ['hid 1 USE'] },
      { a: 'OIL', c: '{d:Slippery stuff} {s:in} {1:boiler}', s: ['hid 1 OIL'] }],
    down: [
      { a: 'JUDGE', c: '{d:One whose sentences can go on for years}', s: ['cd'] },
      { a: 'GROUP', c: '{d:Band} {1:go up}, {s:keeping} {2:right}', s: ['lit 1 GOUP', 'abbr 2 R', 'in R GOUP GROUP'], after: 'The R goes between the G and the O.' },
      { a: 'BLAME', c: '{d:Point the finger at} {1:book} that’s {2:feeble}', s: ['abbr 1 B', 'syn 2 LAME', 'join B+LAME BLAME'], after: 'A lame excuse is a feeble one.' },
      { a: 'STEAL', c: '{d:Pinch} {1:metal}, {s:we hear}', s: ['syn 1 STEEL', 'snd STEEL STEAL'] }] },
  { id: 'puzzle-2', name: 'Second puzzle', note: 'Fourteen clues. The definitions start to hide.',
    grid: ['FALSE.ARE', 'A.O.....X', 'V.GAP.SET', 'O.I.A.T.E', 'UNCERTAIN', 'R.A.T.T.S', 'ILL.YOU.I', 'T.....T.V', 'END.THESE'],
    across: [
      { a: 'FALSE', c: '{1:Fleas} {s:jumping}? {d:Not real!}', s: ['ana 1 FALSE'] },
      { a: 'ARE', c: '{d:Exist} in {1:an age} {s:going backwards}', s: ['syn 1 ERA', 'rev ERA ARE'] },
      { a: 'GAP', c: '{1:Good}, {2:a} {3:quiet} {d:opening}', s: ['abbr 1 G', 'lit 2 A', 'abbr 3 P', 'join G+A+P GAP'] },
      { a: 'SET', c: '{1:Hardened} {2:part of a tennis match}', s: ['dd'], after: 'Jelly sets.' },
      { a: 'UNCERTAIN', c: '{1:Centaur in} {s:rough}? {d:Not sure}', s: ['ana 1 UNCERTAIN'], after: 'The “in” is part of the letters, not part of the golf.' },
      { a: 'ILL', c: '{1:I will, in short}, be {d:sick}', s: ['syn 1 ILL'], after: 'I’LL. Apostrophes are ignored in a crossword.' },
      { a: 'YOU', c: '{d:The reader}’s {1:letter}, {s:we hear}', s: ['syn 1 U', 'snd U YOU'], after: 'The letter is U. The reader is you.' },
      { a: 'END', c: '{d:Close} {1:friend}’s {s:second half}', s: ['half 1 END'] },
      { a: 'THESE', c: '{d:The ones nearby} are {1:the} {2:Home Counties}', s: ['lit 1 THE', 'abbr 2 SE', 'join THE+SE THESE'], after: 'The Home Counties are in the south-east of England: SE.' }],
    down: [
      { a: 'FAVOURITE', c: '{1:Support} {2:it} with {3:energy}, as {d:one likely to win}', s: ['syn 1 FAVOUR', 'lit 2 IT', 'abbr 3 E', 'join FAVOUR+IT+E FAVOURITE'] },
      { a: 'EXTENSIVE', c: '{d:Vast} {1:exits, even} {s:after rebuilding}', s: ['ana 1 EXTENSIVE'] },
      { a: 'LOGICAL', c: '{d:Making sense}, as {1:pub} {s:takes in} {2:American soldier}', s: ['syn 1 LOCAL', 'abbr 2 GI', 'in GI LOCAL LOGICAL'], after: 'In Britain your nearest pub is your local.' },
      { a: 'PARTY', c: '{1:Some} {2:unknown} {d:do}', s: ['syn 1 PART', 'abbr 2 Y', 'join PART+Y PARTY'], after: 'A do is a party. Three small words, and not one of them means what it says.' },
      { a: 'STATUTE', c: '{1:Time} {s:inside} {2:monument}? {d:It’s the law}', s: ['abbr 1 T', 'syn 2 STATUE', 'in T STATUE STATUTE'] }] },
  { id: 'puzzle-3', name: 'Third puzzle', note: 'Eighteen clues, at the level of a friendly newspaper.',
    grid: ['INDEX.SHARP', 'N.I.....N.L', 'DATUM.VAGUE', 'E.T.E...L.A', 'PROGRAMME.S', 'E...I.E...A', 'N.SITUATION', 'D.H...N.S.T', 'EVENT.TASTE', 'N.L.....U.S', 'TALKS.SHEET'],
    across: [
      { a: 'INDEX', c: '{1:Finger} {2:list at the back of the book}', s: ['dd'], after: 'Your index finger is the one you point with.' },
      { a: 'SHARP', c: '{1:Small} {2:instrument}, {d:slightly too high}?', s: ['abbr 1 S', 'syn 2 HARP', 'join S+HARP SHARP'], after: 'A note that is a little too high is sharp.' },
      { a: 'DATUM', c: '{s:Stir} {1:mud at} {d:a point of reference}', s: ['ana 1 DATUM'], after: 'Map-makers measure heights from a datum. It is also one single piece of data.' },
      { a: 'VAGUE', c: '{1:Five} with {2:fever}? {d:Not clear}', s: ['abbr 1 V', 'syn 2 AGUE', 'join V+AGUE VAGUE'], after: 'Ague is an old word for a shivering fever.' },
      { a: 'PROGRAMME', c: '{1:Professional} has {2:a small weight} for {d:show}', s: ['syn 1 PRO', 'syn 2 GRAMME', 'join PRO+GRAMME PROGRAMME'], after: 'A pro is a professional.' },
      { a: 'SITUATION', c: '{s:Changing} {1:into a suit} for {d:a job}', s: ['ana 1 SITUATION'], after: 'Newspapers used to list jobs under “Situations vacant”.' },
      { a: 'EVENT', c: '{1:Level} {2:time} for {d:a race, perhaps}', s: ['syn 1 EVEN', 'abbr 2 T', 'join EVEN+T EVENT'] },
      { a: 'TASTE', c: '{1:State} {s:prepared} to {d:try}', s: ['ana 1 TASTE'] },
      { a: 'TALKS', c: '{1:Stem}’s {s:first going last} for {d:lectures}', s: ['syn 1 STALK', 'move STALK TALKS'], after: 'A new trick: the first letter walks round to the back.' },
      { a: 'SHEET', c: '{1:That woman} and {2:the film alien}’s {d:bed cover}', s: ['syn 1 SHE', 'syn 2 ET', 'join SHE+ET SHEET'], after: 'E.T. turns up in crosswords far more often than he ever phoned home.' }],
    down: [
      { a: 'INDEPENDENT', c: '{1:At home}, {2:relying on others}, but {d:free}', s: ['syn 1 IN', 'syn 2 DEPENDENT', 'join IN+DEPENDENT INDEPENDENT'], after: 'If you are in, you are at home. The clue seems to argue with itself, which is often a sign that it is two hints.' },
      { a: 'DITTO', c: '{1:Inspector} {2:on the wagon} has {3:nothing}, {d:the same again}', s: ['abbr 1 DI', 'abbr 2 TT', 'abbr 3 O', 'join DI+TT+O DITTO'], after: 'DI is Detective Inspector, and TT is teetotal: someone on the wagon drinks no alcohol.' },
      { a: 'SHELL', c: '{1:Bombard} {2:part of an egg}', s: ['dd'] },
      { a: 'MERIT', c: '{d:Deserve} {s:new} {1:timer}', s: ['ana 1 MERIT'] },
      { a: 'MEANT', c: '{d:Planned} for {2:worker} {s:to follow} {1:me}', s: ['lit 1 ME', 'syn 2 ANT', 'join ME+ANT MEANT'], after: 'Workers in crosswords are nearly always ants or bees.' },
      { a: 'ANGLE', c: '{1:Fish} in {2:the corner}', s: ['dd'], after: 'To angle is to fish with a rod.' },
      { a: 'ISSUE', c: '{1:Is} {2:Susan, for short}, {d:the problem}?', s: ['lit 1 IS', 'syn 2 SUE', 'join IS+SUE ISSUE'] },
      { a: 'PLEASANTEST', c: '{1:Countryman} {s:pocketing} {2:pound} {3:is, in French}, {d:most agreeable}', s: ['syn 1 PEASANT', 'abbr 2 L', 'in L PEASANT PLEASANT', 'syn 3 EST', 'join PLEASANT+EST PLEASANTEST'], after: 'The pound sign is a fancy L.' }] },
  { id: 'puzzle-4', name: 'Fourth puzzle', note: 'Twenty-five clues. Take the holidays over it.',
    grid: ['INITIAL.START', 'M.T.N...P.U..', 'ALCOVES.LITRE', 'G.H.A.E.I.O.N', 'IDYLLIC.TOPIC', 'N...I.O...S.O', 'ADDED.N.BAYOU', 'T.R...D.E...N', 'IMAGE.ANCIENT', 'O.U.N.R.A.I.E', 'NIGHT.YOUNGER', '..H.R...S.H.E', 'PETTY.TREATED'],
    across: [
      { a: 'INITIAL', c: '{1:Sign} {2:first}', s: ['dd'], after: 'To initial a document is to sign it, briefly.' },
      { a: 'START', c: '{1:Street} {2:paintings}? {d:It’s a beginning}', s: ['abbr 1 ST', 'syn 2 ART', 'join ST+ART START'] },
      { a: 'ALCOVES', c: '{1:Gangster}’s {2:little bays} providing {d:recesses}', s: ['syn 1 AL', 'syn 2 COVES', 'join AL+COVES ALCOVES'], after: 'Al Capone is the crossword’s only gangster.' },
      { a: 'LITRE', c: '{1:Tiler} {s:mixed} {d:a certain volume}', s: ['ana 1 LITRE'] },
      { a: 'IDYLLIC', c: '{s:Crushed} {1:icy dill} is {d:perfectly charming}', s: ['ana 1 IDYLLIC'] },
      { a: 'TOPIC', c: '{d:Subject} {1:to} {2:photo}', s: ['lit 1 TO', 'syn 2 PIC', 'join TO+PIC TOPIC'] },
      { a: 'ADDED', c: '{1:Notice} {2:daughter}: {3:journalist} {d:said more}', s: ['syn 1 AD', 'abbr 2 D', 'abbr 3 ED', 'join AD+D+ED ADDED'], after: 'An ad is a notice in the paper.' },
      { a: 'BAYOU', c: '{1:Brown}, {2:old} {3:university} in {d:Louisiana swamp}', s: ['syn 1 BAY', 'abbr 2 O', 'abbr 3 U', 'join BAY+O+U BAYOU'], after: 'A bay horse is brown. Brown is also an old university, but not one in a swamp.' },
      { a: 'IMAGE', c: '{1:One} {2:wizard}’s {d:likeness}', s: ['abbr 1 I', 'syn 2 MAGE', 'join I+MAGE IMAGE'] },
      { a: 'ANCIENT', c: '{1:Enact in} {s:new version} what’s {d:very old}', s: ['ana 1 ANCIENT'] },
      { a: 'NIGHT', c: '{d:Dark time} for a {s:headless} {1:horseman}', s: ['syn 1 KNIGHT', 'cut KNIGHT NIGHT'] },
      { a: 'YOUNGER', c: '{d:Not so old}, with {1:a brood} {s:before} {2:the late Queen}', s: ['syn 1 YOUNG', 'abbr 2 ER', 'join YOUNG+ER YOUNGER'], after: 'ER stands for Elizabeth Regina. Regina is Latin for queen.' },
      { a: 'PETTY', c: '{1:Attractive}, but {s:not right}? That’s {d:small-minded}', s: ['syn 1 PRETTY', 'cut PRETTY PETTY'], after: 'Right is R, and “not right” tells you to leave it out.' },
      { a: 'TREATED', c: '{1:Rated ET} {s:terrible}, but was {d:given something nice}', s: ['ana 1 TREATED'] }],
    down: [
      { a: 'IMAGINATION', c: '{1:One} {2:set of wise men} has {3:people} {d:seeing what isn’t there}', s: ['abbr 1 I', 'syn 2 MAGI', 'syn 3 NATION', 'join I+MAGI+NATION IMAGINATION'], after: 'The Magi are the wise men in the Christmas story.' },
      { a: 'ITCHY', c: '{s:Some} {1:twitchy} {d:feeling you want to scratch}', s: ['hid 1 ITCHY'] },
      { a: 'INVALID', c: '{1:Popular} and {2:sound}, but {d:not acceptable}', s: ['syn 1 IN', 'syn 2 VALID', 'join IN+VALID INVALID'], after: 'Popular is IN, as in the in crowd. A sound argument is a valid one.' },
      { a: 'SPLIT', c: '{1:Cut} {s:round} {2:penny} {d:in two}', s: ['syn 1 SLIT', 'abbr 2 P', 'in P SLIT SPLIT'] },
      { a: 'AUTOPSY', c: '{1:You spat} {s:wildly} in {d:examination, too late to help}', s: ['ana 1 AUTOPSY'] },
      { a: 'ENCOUNTERED', c: '{d:Met} {1:nurse} at {2:the bar} with {3:journalist}', s: ['abbr 1 EN', 'syn 2 COUNTER', 'abbr 3 ED', 'join EN+COUNTER+ED ENCOUNTERED'], after: 'EN is an enrolled nurse, and ED is an editor.' },
      { a: 'SECONDARY', c: '{1:Moment} by {2:a} {3:railway} that’s {d:not the main one}', s: ['syn 1 SECOND', 'lit 2 A', 'abbr 3 RY', 'join SECOND+A+RY SECONDARY'] },
      { a: 'BECAUSE', c: '{d:Since} {1:to live} is to have {2:a reason}', s: ['syn 1 BE', 'syn 2 CAUSE', 'join BE+CAUSE BECAUSE'] },
      { a: 'DRAUGHT', c: '{1:Doctor}, {2:anything} for {d:a drink}?', s: ['abbr 1 DR', 'syn 2 AUGHT', 'join DR+AUGHT DRAUGHT'], after: 'Aught is an old word for anything, the opposite of naught.' },
      { a: 'ENTRY', c: '{1:Absent Ryan} {s:hides} {d:a way in}', s: ['hid 1 ENTRY'] },
      { a: 'EIGHT', c: '{d:Rowing crew} {1:had dinner}, {s:we’re told}', s: ['syn 1 ATE', 'snd ATE EIGHT'], after: 'Eight people row in an eight.' }] }
];

/* ---- reading a clue ---- */
function parse(c) {
  const parts = []; const re = /\{(d|s|\d):([^}]*)\}|([^{]+)/g; let m;
  while ((m = re.exec(c))) parts.push(m[1] ? { k: m[1], t: m[2] } : { k: '', t: m[3] });
  return parts;
}
const plain = c => parse(c).map(p => p.t).join('');
const letters = t => t.normalize('NFD').toUpperCase().replace(/[^A-Z]/g, '');
const part = (c, n) => parse(c).find(p => p.k === String(n)).t;
const signal = c => { const p = parse(c).find(x => x.k === 's'); return p ? p.t : ''; };
function step(str) { const [op, ...r] = str.split(' '); return { op, r, out: r[r.length - 1] }; }

/* what a signal means, and what a step does, in plain words */
const MEANS = { ana: 'stir some letters', hid: 'the answer is hiding inside some words', init: 'take only first letters', half: 'keep only half', rev: 'turn something round', in: 'one thing goes inside another', cut: 'something loses a letter', move: 'a letter changes places', snd: 'say something aloud', join: 'this is the order to put things in' };
const signalOp = clue => { const ops = clue.s.map(x => step(x).op); return ops.find(o => MEANS[o] && o !== 'join') || 'join'; };
const tellSignal = clue => signal(clue.c) ? `“${signal(clue.c)}” is the signal. It means: ${MEANS[signalOp(clue)]}.` : '';
function tellCut(clue, brief) {
  const k = clue.s[0];
  if (k === 'dd') return 'Both hints are definitions.' + (brief ? ' There is no wordplay in this one.' : '');
  if (k === 'cd') return 'There is nothing to cut. The whole clue is the definition.';
  return `The definition is “${parse(clue.c).find(p => p.k === 'd').t}”.` + (brief ? '' : ' The other hint tells you how to build the answer.');
}
const listed = xs => xs.length < 3 ? xs.join(' and ') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1];
function tell(clue, str) {
  const { op, r, out } = step(str), q = n => '“' + part(clue.c, n) + '”';
  switch (op) {
    case 'dd': return `${q(1)} and ${q(2)} can both mean ${clue.a}.`;
    case 'cd': return `Read it as a joke, and it describes a ${clue.a}.`;
    case 'syn': return `${q(r[0])} means ${out}.`;
    case 'abbr': return `${q(r[0])} stands for ${out}.`;
    case 'lit': return `${q(r[0])} is used just as it stands: ${out}.`;
    case 'ana': return `Stir the letters of ${q(r[0])} and you get ${out}.`;
    case 'hid': return `${q(r[0])} is hiding ${out}.`;
    case 'init': return `The first letters of ${q(r[0])} give ${out}.`;
    case 'half': return `The second half of ${q(r[0])} is ${out}.`;
    case 'rev': return `${r[0]} backwards is ${out}.`;
    case 'in': return `Put ${r[0]} inside ${r[1]} and you get ${out}.`;
    case 'join': return `Side by side, ${listed(r[0].split('+'))} make ${out}.`;
    case 'cut': return `${r[0]} loses a letter and becomes ${out}.`;
    case 'move': return `The first letter of ${r[0]} walks to the end, and you get ${out}.`;
    case 'snd': return `${r[0]} sounds like ${out}.`;
  }
  return '';
}
/* some steps begin by laying out the letters of the clue, before anything is chosen or stirred */
const EARLY = { ana: 'These are the letters to stir', hid: 'The answer is hiding in these letters', init: 'Take one letter from each of these words', half: 'Only half of this is wanted' };
const tellEarly = (clue, str) => { const { op, r } = step(str); return EARLY[op] ? `${EARLY[op]}: “${part(clue.c, r[0])}”.` : ''; };
/* number the grid, and join each clue to its squares */
function layout(p) {
  const g = p.grid, H = g.length, W = g[0].length, on = (r, c) => r >= 0 && c >= 0 && r < H && c < W && g[r][c] !== '.';
  const num = {}, across = [], down = []; let n = 0;
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    if (!on(r, c)) continue;
    const a = !on(r, c - 1) && on(r, c + 1), d = !on(r - 1, c) && on(r + 1, c);
    if (!a && !d) continue;
    num[r + ',' + c] = ++n;
    if (a) { const cells = []; for (let k = c; on(r, k); k++) cells.push([r, k]); across.push({ n, dir: 'across', cells, word: cells.map(([x, y]) => g[x][y]).join('') }); }
    if (d) { const cells = []; for (let k = r; on(k, c); k++) cells.push([k, c]); down.push({ n, dir: 'down', cells, word: cells.map(([x, y]) => g[x][y]).join('') }); }
  }
  const tie = (list, clues) => list.map(e => ({ ...e, clue: clues.find(x => x.a === e.word) }));
  return { W, H, num, across: tie(across, p.across), down: tie(down, p.down), on };
}
const api = { HERO, LESSONS, PUZZLES, MEANS, parse, plain, letters, part, signal, signalOp, step, tell, tellEarly, tellCut, tellSignal, layout };
root.Cryptic = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
