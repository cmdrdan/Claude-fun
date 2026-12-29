# Workshop notes

Working notes for whoever is building here. The front door for visitors is `README.md`.

The brief: build whatever is fun, more than one thing, and keep improving each until it is truly done. Dec 23 to Dec 31, 2026.

## Layout

- `builds/<name>/index.html` is the page. One folder per build.
- `builds/<name>/*.js` holds its code in plain scripts (no bundler, no minifying). Logic that can be tested lives apart from drawing code.
- `builds/<name>/test.mjs` checks the logic. Run it with `node builds/<name>/test.mjs`. It exits non-zero on failure.
- `shelf/list.mjs` is the one list of finished builds, with a description and a link for each. `node shelf/make.mjs` turns it into `index.html` (the web page in the main folder), `shelf/artifact.html` (the same page for the artifact) and the pictures and descriptions in `README.md`.
- `run-tests.sh` runs every build's checks.

## Technical rules

- Pages must work three ways: opened from disk by double-clicking (`file://`), served from any static server, and published as a claude.ai artifact. So: plain `<script src="x.js">` tags, never `type="module"` imports and never `fetch()` of a local file. Large data goes in a `.js` file that sets a global.
- Scripts that are tested in Node end with `if (typeof module !== 'undefined') module.exports = {...}` and also set one global in the browser. Tests load them with `createRequire`.
- Outside files may come only from: `cdnjs.cloudflare.com`, `cdn.jsdelivr.net/npm/`, `unpkg.com` (scripts, pinned to an exact version) and Google Fonts. Prefer no library. Every font has a fallback.
- The artifact frame blocks: `alert`/`confirm`/`prompt`, `window.open`, `window.print`, downloads started by the page, clipboard reads, camera, microphone. Offer a Copy button instead of a download. Audio, fullscreen and clipboard writes only start from a click.
- `localStorage` always in try/catch, and the page must work without it. Prefix keys with the build's name.
- The head of every page starts: `<!DOCTYPE html>`, charset, `<title>` (two to four words, sentence case), then `<meta name="claude:search" content="...">` (two to four plain sentences, under 600 characters, on what the page is and does), then a `width=device-width` viewport.
- One-screen apps use `height:100%` on html and body, not `100vh`.
- Simulations are seeded and repeatable. No `Math.random()` in logic that a test covers.

## Quality bar

1. **It does something real.** The interesting part is an idea with depth, not a skin. If a claim is made on the page ("shortest route", "no parallel fifths", "real star positions"), a check in `test.mjs` proves it.
2. **It opens mid-use.** The first second shows the thing working and looking good. No splash that hides it, no wall of instructions.
3. **A curious beginner can use it.** Plain words, one new idea at a time, and one name per thing: whatever a thing is called first is what it is called everywhere, in buttons and text alike.
4. **It has its own look**, taken from its subject. No two builds share a palette or typeface. Avoid: cream with a serif and terracotta; near-black with one neon accent; purple gradients; tracked capitals above headings; small monospace labels; identical rounded cards; emoji as icons; arrows stuck on button text; a coloured word in a headline.
5. **It works on a 360px phone, in a 700px pane and on a wide desktop**, with touch, mouse and keyboard. Touch targets 44px. Visible focus. `prefers-reduced-motion` respected. No sideways page scroll. Text contrast at least 4.5:1.
6. **It is smooth**: 60 frames a second in normal use, no work longer than about 100 ms without a sign of progress, nothing animating while the tab is hidden.
7. **No console errors**, on any path, including after ten minutes of use.
8. **It is honest.** No fake numbers, no invented credits, no feature that is only a label. Data from elsewhere names its source and licence.
9. **Nothing personal.** No names, places or details of the person who owns this repository.

## How to check a page

Chromium and Playwright are installed: `require('playwright')` works from any folder and `chromium.launch()` needs no options. Screenshot at 390x844, 720x900 and 1440x900, look at the pictures, and use the thing the way a visitor would (click, drag, type). Collect `console` errors and `pageerror`. Put scripts and pictures in the scratchpad, not here.

## Builds

See the table in `README.md`. Artifact slugs are below.

| Build | Artifact slug |
| --- | --- |
| lost-property | f3643d77-e044-40d2-a941-7b7d9be0ceef |
| cryptic | 4a8ee554-7df4-4552-b6ab-f12608bf58bf |
| three-shadows | 3526c82e-7a68-45fa-8554-2044ab51fbd0 |
| bell-tower | be2c7ba3-3c01-40bb-81f0-5249453e4349 |
| first-plough | 8c182ffd-3955-497b-9249-0f60c37a203e |
| switch-to-game | 81772f8d-cb4e-49f4-ba04-cf5ec4c99446 |
| loom | 1fb85c1e-2958-4f87-b563-40831e71979d |
| night-sky | 7309d67f-f763-49e8-8567-e1f544cd7385 |
| atlas | 5e6fb324-b5ca-4204-b636-b26e73ee4a21 |
| one-snip | 0f14a77a-094d-47c6-b083-cec6de43d17b |
| fugue | d8899b67-c04f-4725-a022-b6a73d1488cd |
| moths | 4c657454-fb35-44a8-8964-7636681ef834 |
| street | 04cb1fc4-97b9-46d0-8499-85343c8348ba |
| hut | 3664d0cb-8f99-4a9e-ad8f-dd81ddbdfca4 |
| clock | cc62d4e7-1d52-4ee2-aee8-7f05a947273d |
| knots | 3114fd0d-f37f-4c2f-88e6-b9bd351d0ab5 |
| snow | 02d55c3b-9ef3-4586-9e02-287c752155ba |
| wind-tunnel | 7cedd891-0007-4940-9f3b-1174f96f8739 |
| grain | e429ed8a-0efb-48fb-9156-eefb058f75fd |
| sunlight | 877a682d-7c30-4fd1-ba85-1dc7a9cb7b70 |
| lamp-boat | d0c5ca4a-5ff4-492e-b60a-9fa6d98cab1a |
| only-stone | ee8aa87a-1ba8-4724-b8e0-a5f795527637 |
| clay | 4d2f0520-fccc-41a2-a6a4-abcf1efbb4cf |
| wheel | d09d42d2-8c2f-4c22-9e97-85d86a67bc77 |
| signal-box | cd58dd2a-8a1b-4af4-b5b5-ad8cf709bad7 |
| long-path | 7cdccc22-2623-4d13-9851-b9c771a050f6 |
| marbles | 42404ecf-09ae-4a52-a94d-d0fa029442ee |
| bees | 72fdd56d-f3e6-41d4-9a2d-8722130ff4bb |
| river | 2858021f-27e8-466b-845e-9c478238f5eb |
| pen | d564f66a-dc20-490d-9eb1-eb51521e31f9 |
| starlings | 56be5a64-7de7-4e75-a7db-31ae02bf89bc |
| stars | 8a43a6cf-34df-477b-b67a-a9b39d99aad3 |
| crane | e189ca7a-e618-44ad-bbab-15d71db305a2 |
| the front page (shelf) | 74c81fb5-28c1-4bf1-b4c0-eba62b3cac8e |

## When a build is finished

1. Create or update its artifact.
2. Add a picture of it in use, 800 by 533, as `shelf/pics/<name>.jpg`. Pick a moment that shows what it does.
3. Add it to `GROUPS` in `shelf/list.mjs`, and take it off `BENCH`.
4. Run `node shelf/make.mjs`, look at the page, and update the front page's artifact (`shelf/artifact.html` goes up as `index.html`, with `style.css` and `pics/`).
5. Add the slug to the table above and a line to the log, then commit and push.

The owner asked for this list on Dec 24: every finished build goes on it, with a description. The owner has switched on GitHub Pages: every push to the branch updates https://cmdrdan.github.io/Claude-fun/ by itself, and everything in this repository is public. The page made for claude.ai links to the claude.ai pages; README.md and the website link to the copies here.

## Ideas not started

- Sand that shows a tone: a plate, a bow, and the figures Chladni found
- The web: build it as a garden spider does, thread by thread, then feel what lands in it
- A machine of wheels and one cord that foretells the tide
- The bat: find the way through a dark cave by calling and listening

## Log

- Dec 23: workshop set up. Lost property finished and published. Started by sub agents: atlas, three-shadows, fugue, switch-to-game, night-sky, first-plough, loom. Started by hand: cryptic (a crossword that teaches cryptic clues).
- Dec 23, later: cryptic finished. Its test walks through every step of every clue, and it caught a clue that did not work.
- Dec 23, later: Lost property reviewed by a sub agent and mended (30 points). Started by sub agents: wind-tunnel, knots. The scheduled task now runs every hour, so work starts again soon after a usage limit resets.
- Dec 23: three-shadows finished. All 40 levels were won with real clicks; the fewest-cubes numbers are proven by the test.
- Dec 24: bell-tower finished. Every pattern checked against published tables; the test finds exactly the eleven named four-bell patterns and the published 10,792 ways round. Still to do: listen to the sound on a real device.
- Dec 24: first-plough finished. The fewest fuel for every village is proved by trying every drive, and the page explains why.
- Dec 24: switch-to-game finished. Both games run on the gates and match a second model tick by tick.
- Dec 24: loom finished. The cloth view now opens close enough to see the pattern. Still to do: try it on a real phone and listen to the sound.
- Dec 24: night-sky finished. Checked against published positions: Sun and planets within about 2 arcseconds since 1901. Credits are in SOURCES.md and on the page.
- Dec 24: atlas finished. Thirty worlds pass every check (rivers run downhill, names mean what is there, rulers rule one at a time). Its test takes two to three minutes. Still to do: pinch on a real phone.
- Dec 24: one-snip finished. All 38 shapes were solved with real mouse drags. The snip counts a folded edge as cut, as real paper would, and that showed the first crown and fish did not work.
- Dec 24: bell-tower reviewed by a sub agent and mended (about 40 points): opens on the simplest pattern, says when it is your turn, a Stop button everywhere, works on a phone held sideways, and the map walks along while the bells ring.
- Dec 24: fugue finished. 124 test fugues, 55,161 notes, and a separate checker found no broken rule. Its test takes about two minutes (FUGUE_QUICK=1 for a quarter). Still to do: listen to it on a real device.
- Dec 24: You are the bird finished. 28 inherited numbers per moth, six barks painted from scratch, a simulated bird that hunts a hundred days. The test shows hunted moths hide (stand out 74, then 20 on birch) and moths left to luck do not (66). Phone, keys, reload, resize, smoke and photo all tried. Unproven: a real phone, the sound by ear.
- Dec 24: first-plough reviewed by a sub agent and mended (13 points): a tap near a far corner no longer drives twice, the goal is told in the first sentence, a Numbers button shows the fuel of every street, a night left half done is still there after a reload, Undo brings back a drive cleared by Start again, and at the end you see what the village looks like from high up.
- Dec 24: switch-to-game reviewed by a sub agent and mended (about 40 points): quick presses can no longer upset the counter, Look inside works on a phone held sideways, terminals carry their names, wrong wirings that light the lamp are explained, a wheel shows why taking away works, and a blinker can drive the counter.
- Dec 24: Across the street built (cut paper rooms, 25 kinds of clue, 43,427 checks that read every clue again from the raw evening and count the answers). The check found clues that were true by only five minutes for somebody else; the maker now uses the widest fair reading.
- Dec 24: the front page made: `index.html`, a table with pictures in `README.md`, and an artifact, all written from `shelf/list.mjs`.
- Dec 24: A letter from the sky (builds/snow) works in all four parts but is not finished: letters still to be checked by script, test.mjs to write, look at every size.
- Dec 24: The listening hut finished. Twelve nights, nine kinds of message, 76,310 checks; every hint is checked true at the moment it is shown, and a hostile pasted message does nothing. Weak spots: on a phone the letter keys are narrow and the tools can cover the message; night 9 is long. Unproven: a real phone, the Morse sound by ear.
- Dec 24: A clock from nothing finished. Pendulum, teeth, claws, friction and weights are worked out 1000 times a second; the finished clock keeps time to within a second a day (230 checks). You are the bird: buttons now 44 px high. Unproven: a real phone, the sound by ear.
- Is it knotted?: a rope table; built by a sub agent, checked by hand, 58 s of tests.
- A letter from the sky: every letter chosen by growing all its wrong guesses first; the closest wrong guess still differs by 11 in a hundred.
- Ink wind tunnel: built by a sub agent; the air is checked against published numbers for a round post.
- Dec 24: The Grain finished: a yard, a sealed workshop, four ways in, three endings, five practices with rules of their own. Reviewed twice by sub agents and mended (39 points). All four ways were played through by script with only what a player earns. Unproven: real phones, real graphics cards, the sound by ear, a real person playing it through.
- Dec 24: lost-property reviewed by a second sub agent and mended (10 points): the hatch now shows each person with the thing you have handed over, people who got their things back write the next day, the windowsill can be looked at, a phone held sideways has picture and words side by side, and snow, sleet or rain agree with the words (141 more checks).
- Dec 24: hut reviewed by a second sub agent and mended: night 5 can no longer trap you, the keys are wide enough for a finger on a phone and stay in sight on a phone held sideways, the stitches between columns can really be counted, and night 9 is a quarter shorter.
- Dec 24: Sunlight finished. Light is traced one colour at a time through real glass, water and diamond (measured constants); the rainbow in a drop, white light put together again and the bright curve in a bowl mirror all come out by themselves. 18 puzzles, each with an answer the test proves, a free table with six things to see, and an ending in daylight (284 checks). Works without a graphics card. Unproven: real phones, real graphics cards, the sound by ear.
- Dec 24: three-shadows mended after a stranger's review. A word now reads left, right, floor; "Walk round" shows it letter by letter; puzzles can be played on a phone held sideways (38 checks).
- Dec 24: the lamp boat landed. Ten evenings and free ones after that, real wind on the sail, a sea printed like a woodblock (1,679 checks).
- Dec 24: Only stone finished: ten bridges of loose stone, 704 checks, tested with mouse, touch and keys. Next: a stranger's review.
- Dec 24: Sunlight mended after a stranger's review: hints come in steps, puzzles 4, 8 and 15 laid out anew, keys explained, truer words; 408 checks.
- Dec 24: Only stone had a stranger's review. A dead end on The two arches is gone, the advice after a fall is now worked out by trying every ring, white crosses show where a bridge gives way, and rings move more finely on phones.
- Dec 24: What the clay says landed. A made-up language for every island, a solver that proves each dig has one answer, real lamp light on clay and a low sun over the field (50,371 checks). Next: a stranger's review.
- Dec 25: built Wheel and kiln: throw, glaze and fire pots. Tested with simulated hands: no clay is lost in any move, capacity checked against drops at random places, the glaze formula against one worked out by hand, all fourteen wishes can be met. A whole pot was made with real clicks on desktop and phone sizes. Not proven: a real phone, a real graphics card, the sounds by ear.
- Dec 25: What the clay says after a stranger played it. A right dig now reads the peg out and puts what it proves into ink, wrong pencil words are put right, half-read islands are kept, the places change from island 3 on so that nobody can dig from memory, the hidden house shows at low sun on a phone, and the letter speaks in whole sentences. 69906 checks hold.
- Dec 25: The lamp boat after a stranger sailed it. Warnings go away when they are over, Row starts and stops with one press, Ebba gives directions that agree with the arrow, the wind of evenings 2 and 3 lets the lesson happen, names never hide behind controls. The real game is now also played by a simulated newcomer who only does what the words say. 5690 checks hold.
- Dec 25: Signal box landed. Real bell codes, levers that lock each other, trains and road users in three railway posters. The locking is checked for every position the levers can take, whole shifts are played by good, clumsy and slow hands (over a million checks), and a robot played shifts through the real page by following its hints. Next: a stranger's review.
- Dec 25: Wheel and kiln after a stranger used it. The clay follows the hand better (the foot sticks to the wheel, a rim leans out evenly, a weak wall bends over instead of gathering in the rim), the page says what a wish still misses, an unfinished pot survives a reload, the main buttons are always in reach on phones (553 checks).
- Dec 25: The long path landed. The age of the Earth in 4,567 steps of a million years, in cut paper that casts shadows. Every date has its source in SOURCES.md, every number in the texts is worked out by the page, and the test checks that no animal stands on the path before its time (16591 checks; it caught a person with a spear 1.7 million years too early). A robot tried every button at four sizes. Next: a stranger's review.
- Dec 25: Signal box after a stranger worked nine shifts. The bell key waits for slow hands and reads a sloppy rhythm as the code that makes sense, hints stay until they are done and never lead to blame, held levers say why, a wrong ring about the lost wagons can be taken back, shifts 3, 5, 8 and 9 have more air, help has its own button. A simulated slow beginner who only follows the hints now loses 266 minutes in twelve shifts instead of 774.
- 2026-12-25: **Falling in time** (`builds/marbles`): a marble machine where height is time. Twelve walls and an empty one. Physics in `roll.js` agrees with the laws of rolling, falling and the cycloid to a few thousandths of a second; `test.mjs` plays every wall. Typeface Livvic.
- 2026-12-25: **Left of the sun** (`builds/bees`): You read the real waggle dance on the comb, fly by the sun through a valley drawn in bee colours, drink from flowers with their ultraviolet marks, and dance for twelve sisters. Seven days and an endless choice of summers. Robots played all of it by mouse, touch and keyboard; they found hidden dancers on the second summer day and meadows with too few flowers on phones.
- 2026-12-25: **Falling in time** after a stranger played it: walls 5 and 11 were unfair and are mended, knobs are drawn in when they are close, the discoveries (1 3 5 7, 1 4 9, one height) are now measured on the wall itself, marbles no longer pile up, your own wall is never lost.
- 2026-12-25: **The long path** after a stranger walked it: the far hills no longer show a forest before there is one, every animal fits beside its card on every screen, seven sentences that claimed too much now say what is really known, a clawed footprint in the glass.
- 2026-12-25: **A river in a tray** (`builds/river`): a stream table. Shallow water, sand that rolls, slides and turns in the bends, on 25,000 squares; valleys, bends, terraces, islands and deltas come out by themselves. `test.mjs` counts sand and water and plays every tray with and without help.
- 2026-12-25: **The broad pen** (`builds/pen`): four alphabets as paths of a flat edge, 682 strokes, no outlines. Letters are set by equal white, ink darkens as it dries, gold catches the light. `test.mjs` measures the thickness, the fifteen posts of minimum and the white of every pair.
- 2026-12-25: **Starlings at dusk** (`builds/starlings`): up to 12,000 birds that must lean to turn, each watching its seven nearest neighbours. The experiment is honest: 1 neighbour gives over a thousand pieces after a falcon, 7 give a handful. The first test showed that bedtime was not catching at all, only a timer; now it spreads from bird to bird.
- 2026-12-25: **Compass and ruler** (`builds/stars`): four constructions by hand, then Hankin's rule from 1925 on six nets of fields. Tiles are found by cutting all lines where they cross; `test.mjs` proves for every angle that the wall has no hole. It also caught triangles that stood on their heads.
- 2026-12-25: **Left of the sun** after a stranger lived through it: “Next day” could not be pressed after your own dance on day 5, that is mended. If you fly wrong, the game says to which side you strayed; if your sisters miss, it says what was wrong with your dance. May has its own flowers now, winter shows your eight days, and the texts about poppies, sky light and rich places say what is really known.
- - 2026-12-25: **Paper crane** (`builds/crane`): the traditional crane, worked out from the square. 66 fields of paper turn on 107 creases; six of the ten moves are exact, in the other four the paper bends as real paper must and stretches 0.06 to 0.24 percent on average. Then: every part of the bird on the unfolded square, the rule of 180 degrees at every crossing, a round paper that only lies flat when the rule holds, and up to a thousand cranes on strings. Robots folded it with mouse, finger and keys. Next: a stranger's review.
- 2026-12-25, later: **A river in a tray after a stranger's review**: the bends now grow for two and a half minutes and then break through, two trays that could not always be won can be won, slow and quick hands dig the same, heaps are round, the tray leans and stands on feet, a sign helps when nothing moves, and the words about speed are right. The water was checked against Manning's law.
- 2026-12-28: **The Grain, second version** (`builds/grain`): the yard now stands in a valley of 400 by 400 metres with a village, a church, a mill on a river, a toll bridge, a castle, a quarry, a farm, an orchard, standing stones and woods. A training of eleven short lessons leads in from the south road, and can be skipped. Seeing the grain is no longer a skill: paths, doors, handles and brambles wear by being used, and grass grows back. New look: painted wood, stone, thatch and mountains, parchment and oak for the words. Checked by script: the whole training, all four ways in from nothing, three endings, every road walked both ways. Unproven: real phones, real graphics cards, the sound by ear.
- 2026-12-28: **The Grain, after a stranger played the whole of it**: 23 findings, all answered. The valley goes on after the story ends (what people say, the signs, a new roof, a fiddle in the inn). The overgrown path takes two days of walking and then stays open; a track you walked can still be seen a week later. Mr Vale really buys. Small things to do in the far places: apples, hay, the quarry crane, dry feet over the ford. Hands and hammer no longer hang in the air, and the last things that could be walked through are solid. Checked by script: 22 test runs. Unproven: real phones, real graphics cards, the sound by ear, a real person playing this version.
- 2026-12-28: **The Grain, third version** (`builds/grain`): showers, mist and a rainbow; a chalk horse on the hill, the bones of something very large in the west wood, and a Guild coach on the road; cliffs, clutter and lit windows; Latch's workshop given a real inside. (Corrected later the same day: this line first said that the church had been given an inside too. It had not. Its door was still locked.) Two more strangers' reviews answered: the valley and its pictures (20 findings), and the whole game on a phone (21 findings). On a phone the bout, the climb, the forge, the map and the menus were laid out again: chalk marks and rings show what can be hit or held, a pointer at the edge of the picture shows which way to turn, the tongs turn the iron by themselves, and the hammer in the last room can be taken from where you stand. 24 test runs and 155 checks on paper hold. Unproven still: real phones, real graphics cards, the sound by ear, a real person playing this version.
- 2026-12-28: **The Grain, fourth round** (`builds/grain`): fifteen rooks that go up when the church bell rings and come home again; a heron by the river that leaves when it is walked at and stays for somebody who takes their time; a charcoal burner in the west wood, with a mound to look after and charcoal for the forge; flat stones to skip, where practice shows in the number of hops; and a lost red glove that comes one post nearer every night. 25 test runs and 155 checks on paper hold. Unproven still: real phones, real graphics cards, the sound by ear, a real person playing this version.
- 2026-12-28: **The Grain, fifth round** (`builds/grain`): the waterfall falls in strands with wet rock and spray, and the far mountains have ribs and gullies; quiet music now and then, made from pieces of an old tune in the story, with a switch in the menu; butterflies, floating seeds and fireflies; a cliff behind the farm that claps back. A fault in the rules was mended: Tam the baker could get better at baking while sparring, and now his bread suffers for it as it should. 26 test runs and 155 checks on paper hold. Unproven still: real phones, real graphics cards, the sound and music by ear, a real person playing this version.
- 2026-12-28: **The Grain, sixth round** (`builds/grain`): the church has a real inside at last. The coloured light is worked out from the sun and the painted windows, so it falls in the right place at every hour, and it moves if you sit down on a bench and wait. Candles to light, eight bell ropes to pull (rounds are known when they are rung), a board with a true pattern for eight bells on it, a cracked old bell, and Jory, who sweeps in the morning. From outside, the windows are dark coloured glass by day and glow in their colours at night. The church test found that sitting down made no sound, because the sound it asked for did not exist; it has one now. 27 test runs and 155 checks on paper hold. Unproven still: real phones, real graphics cards, the sound and music by ear, a real person playing this version.
- 2026-12-28: **The Grain, seventh round** (`builds/grain`): the mill has a real inside, and one can work in it. The river turns the wheel, forty-eight wooden teeth turn eight bars, and the stone upstairs goes round exactly six times for each turn of the river. Marl shows how to set the stones: the screw, the string, and a thumb in the meal that answers in words, never in numbers. The arithmetic behind it gives the answer to Marl's old riddle about the brass box: over 24 simulated rivers the box is right on a dry day (.87 of 1) and makes paste on a wet one (.17), while a careful thumb does well on both (.89 and .79). One's own sack goes over the shoulder to Tam, and there is a cat. Reading the code again found two faults that no test had caught, both mended and now tested: a sack was lost for good if the game was closed while one carried it, and the Q key did not leave the stones. One test failed once in the full run (leaving the training in the middle of a bout); the test had counted seconds on a slow computer where it should have waited for the screen to go dark, and it does now. 28 test runs and 155 checks on paper hold. Unproven still: real phones, real graphics cards, the sound and music by ear, a real person playing this version.
- 2026-12-28: **The Grain, eighth round** (`builds/grain`): twenty mends from a review that looked only at the pictures. A new sky with piled clouds that take the colour of the hour; the inn has real holes where its windows are, a threshold, a sooty hearth and proper tankards; inside the church only the coloured light falls, and the lime-washed walls answer it; the waterfall runs down its glen and becomes the river, among rocks; trees stand deep enough on slopes; the pattern on walls and round towers no longer breaks at each block; sheep with locks of wool, and hens in three colours; small butterflies, and only over grass; haystacks that look like hay; Latch's hammer hangs on two pegs. The old oak is back inside its bench on the green (my own rule against trees in the road had taken it out). All 28 test runs and the 155 checks of the public copy pass. Starting takes about half a second longer than before on the test machine. Not proven: real phones and real graphics cards.
- 2026-12-28: **The Grain, ninth round** (`builds/grain`): nineteen mends from a newcomer's play review, and one small new part. New: six small things that people ask you to say to somebody else; you carry the words there, and the answer back, and a few things in the valley are different afterwards (the loose slate on the church, for one). Mended: people keep their place in what they have to tell you, also after loading; the news after an ending comes first; the forge notices a poor piece of work and says what to do about it; the training post lets go sooner; the workshop door cannot be failed once you are nearly good enough for it; the ropes in the Guild's queue are solid; the keep has a brass plate that says which door it is; an ending reached at night lasts until morning; the night watchman comes to your elbow while you pick; somebody talks through the wall at the long rack. One finding is left as it was: the four ways take very different lengths of time, because those numbers belong to the game's own tables. All 29 test runs and the 155 checks of the public copy pass. Not tried: real phones, sound by ear, a real person playing this version.
- 2026-12-28: **The Grain, tenth round** (`builds/grain`): a dance on the green. In the evening after an ending there are paper lanterns on strings between the oak and four poles, Wat plays, and eleven people of the valley hold hands and dance in a ring, in time with the tune that can be heard: round one way, back the other way, and in and out with their hands up. You may take a hand and be one of them, on a computer and on a phone. Nell and Latch sit under the oak and watch; Mr Vale stands at the side, with one foot that keeps time. At eleven o'clock the lanterns go out, one string after another, and everybody walks home; the next day they talk about it. After the second ending they dance it badly. After the third the lanterns hang there unlit, and nobody comes. Rain ends it early. All 30 test runs and the 155 checks of the public copy pass. Not tried: real phones, sound by ear.
- 2026-12-28: **The Grain, eleventh round** (`builds/grain`): mends from two fresh reviews (a newcomer who played it through, and a search for faults), and small new things. New: dew on the grass in the early morning, which keeps the marks of whoever has walked there, and bootprints on wet earth; Mr Vale whistles; in the dance the hand of whoever stands beside you lies in yours, in its own colour and sleeve; Errand asks you to come; the door keeps the marks of your sword; Tam says thank you for flour. Mended, among others: the corners of the workshop were open, so that one could look in; the iron could not be told from the coals, and its chalk outline did not lie on it; after two blows with the hammer one could still pull the lever; Anna did not know that she had taught you; the training could freeze the dance and lock a gate again; an hour of hay could count twice; Errand's hands did not reach in the ring; the picture of your hands at the end had dark wrists. Your sleeves are proper wool now, and so are sacks and rubble. All 33 test runs and the 155 checks of the public copy pass. Not tried: real phones, sound by ear, a real person playing this version.
- 2026-12-29: **The Grain, twelfth round** (`builds/grain`): a page of settings, on the cover and in the menu: size of the writing, how long speech stays, how loud sound and music are, turning speed, looking up and down turned round, a wider view, no swaying, and running without holding a key. They are kept apart from the game, so starting again does not forget them. And the whole game can be played with a game controller; while one is in use, every text on the screen names its buttons and not the keys. Honest limit: the controller was tried only as a made-up one inside the test browser, never with a real one in a hand.
- 2026-12-29: **The Grain, thirteenth round** (`builds/grain`): the castle keep has an inside, three floors and a roof. In the hall five glass cases with pairs of brass hands that weave, forge, ring, fiddle and hold themselves open, exactly as the people did on the day they sold it, slips and waits included; one more by the door shakes hands, always three times. Above it a counting room with the whole valley on a table (its paths are the ones that are really worn), a book of everything that was bought with a page about the player, and shelves of wax cylinders. Behind a locked door, Mr Vale's room: five red coats, a night of somebody else's sleep, and the eleven pence. On the roof, a telescope that finds people at whatever they are doing. Fen Duster dusts it all, and is new in the valley. What was seen there can be told to the people whom it was bought from. After each ending the castle is different. Mended on the way: somebody in the castle court could walk against a table for ever. Checked by script (55 new checks). Unproven still: real phones, real graphics cards, the sound and music by ear, a real person playing this version.
