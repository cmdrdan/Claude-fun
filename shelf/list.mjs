/* Every finished build, in one place. After a change here run: node shelf/make.mjs
   It writes index.html (the web page), shelf/artifact.html (the same page with other links) and the table in README.md. */
const link = id => 'https://claude.ai/artifact/' + id;
export const GROUPS = [
  { name: 'Games', about: 'Something to win, or at least to finish.', builds: [
    { dir: 'grain', title: 'The Grain', open: link('VB8Uemn6sjD4k13UJDtE5i'), text: 'A first-person game, drawn like a wood engraving. An old locksmith is shut in his workshop with a machine that takes his skill away. There are four ways in: pick the lock, break the door, go over the roof, or see what nobody else can see. You get better only at what you do, and your hands change with it. About twenty minutes.' },
    { dir: 'hut', title: 'The listening hut', open: link('7iaFKH5A5Sg3FBM2qa1WKm'), text: 'Secret messages reach a small hut on the coast, and you break them yourself: slide a paper strip, guess a word, drag columns, turn the wheels of a machine. Twelve nights, each with one new idea, and then hidden messages to send to a friend.' },
    { dir: 'lost-property', title: 'Lost property', open: link('X4C7bAARvUVa1P15LGBtiS'), text: 'A short story game. You run a railway lost property office for its last seven nights. People come to the hatch, you ask them questions, and you give them their things back.' },
    { dir: 'street', title: 'Across the street', open: link('1bLCvsKZWjundGEDvFx5To'), text: 'The post left the neighbours’ parcels at your house, with names but no windows. Watch the house opposite from six to midnight, work out who lives where, and carry the parcels over. A week of evenings, then as many more as you like.' },
    { dir: 'first-plough', title: 'First plough out', open: link('JJNQ1JCQnoRkiTRLgV3GqK'), text: 'Drive the snowplough through a sleeping village and clear every street on the least fuel. Thirty-six villages, a new one each day, and a board to draw your own.' },
    { dir: 'moths', title: 'You are the bird', open: link('ASA7C6V4tcRbch7a2GKeV9'), text: 'Twenty moths sleep on a tree and you eat the ones you can see. The rest have young. Within days the moths look like bark, and you have made them that way.' },
  ] },
  { name: 'Things to find out', about: 'You start with no knowledge, and one new idea comes at a time.', builds: [
    { dir: 'wind-tunnel', title: 'Ink wind tunnel', open: link('GRkg9CMGaS1c6Q4VSnWPHA'), text: 'Draw any shape, and simulated air flows round it at once in fine lines of red and blue ink. The page measures the drag and the lift. Seven ready shapes each hide one surprise, and eight challenges ask you to slip through the wind, catch it, or shelter a pinwheel from it.' },
    { dir: 'snow', title: 'A letter from the sky', open: link('1MJ1n6uycJifZnrk9TNRdB'), text: 'A snowflake keeps the weather it fell through, from the middle outwards, so you can read one like a letter. Name the weather of each layer, let your own flake fall, and compare the two. There are 28 letters, a new one every day, a sky to steer your own flake through, and the flake of your name.' },
    { dir: 'knots', title: 'Is it knotted?', open: link('74Xi8njRBC72qqkP4vRDEc'), text: 'Draw a closed loop with one finger and it becomes a real rope. Pull it about: either it falls open into a plain ring, or the page paints it in colours and shows why it never can. There are ten puzzles, and a drawer to fill with all 35 knots of up to eight crossings.' },
    { dir: 'clock', title: 'A clock from nothing', open: link('SEqBqEo9m2RcgvrGJXmwJk'), text: 'Build a pendulum clock in twelve short steps, starting with a weight on a string. Each new part answers a problem you can see, and a wrong part really makes the clock stop. At the end it shows the true time and strikes the hours.' },
    { dir: 'switch-to-game', title: 'From switch to game', open: link('GzF8pwote218Rzn8Rrob9o'), text: 'Start with one electric switch. In fourteen steps you wire up gates, memory and a processor, and at the end you play a game on the computer you built. All 41,408 gates really work.' },
    { dir: 'cryptic', title: 'How to read a cryptic', open: link('ACzYtzsRsyttCFibc1okf8'), text: 'Cryptic crossword clues look like nonsense until somebody shows you the trick. Cut each clue in two, watch the letters move, then solve four crosswords and write a clue of your own.' },
    { dir: 'bell-tower', title: 'Bell tower', open: link('QV3PBU8jW8zUVf7QAvZcp8'), text: 'English church bells ring numbers, not tunes. Listen, take a rope and ring in time, and find all 24 orders of four bells.' },
    { dir: 'night-sky', title: 'Tonight’s sky', open: link('FCv5y3vu7zH4hL7FbghrYk'), text: 'The real sky above a painted hill, for 111 places and any night from the year 1600 to 2400. Find the planets, let the night run, and jump to eclipses and full Moons.' },
  ] },
  { name: 'Things to make', about: 'You give it a word, a tune or a few letters, and something comes out.', builds: [
    { dir: 'atlas', title: 'Atlas of nowhere', open: link('CfMx8nG9DGRfJJRaG1ZPBe'), text: 'Type any word and it grows into an island world: worn down by rain, named in invented languages, with a thousand years of history that you can slide through on the map.' },
    { dir: 'loom', title: 'The loom', open: link('4vBb1M6U7PXToPMpib881A'), text: 'Weave on a wooden loom in 3D, change the pattern square by square, and look at the cloth from a folded blanket down to single threads. Thirty-five patterns, and it can weave your own words.' },
    { dir: 'fugue', title: 'Fugue machine', open: link('TjrvHqTwNxdtA9aBfAGuDW'), text: 'Give it a short tune, or just a word. It writes a fugue on it, a piece in which three or four voices chase the same tune, plays it on a pipe organ, and explains what each voice is doing.' },
    { dir: 'three-shadows', title: 'Three shadows', open: link('7ZgBoQbA1JgvK6gt1PtY9D'), text: 'Pick any three letters and carve one wooden block that throws all three as shadows. Then forty puzzles with small cubes.' },
    { dir: 'one-snip', title: 'One snip', open: link('2s1XnDuAii2HvsMBchzTza'), text: 'Fold a sheet of paper so that one straight snip cuts out a whole star, a heart or a letter H. Thirty-eight shapes, a blank sheet, and paper snowflakes.' },
  ] },
];
/* being built now: no link until it is finished */
export const BENCH = [];
