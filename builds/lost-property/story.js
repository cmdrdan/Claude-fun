/* Lost property: all the words, and the facts the words commit to.
   Every fact and every clue carries the exact phrase that shows it to the player (q),
   so test.mjs can prove that each puzzle is solvable from what is on the page. */
(function (root) {
'use strict';

const TIMETABLE = [
  { line: 'Coast line', via: 'from Morrow, calling at Gannet Point and Pell Sands', times: ['16.10', '18.40', '21.14', '22.52'] },
  { line: 'Hill line', via: 'from Cairn Halt, calling at Upper Dene and Quarry Road', times: ['15.35', '17.25', '20.05', '22.20'] },
  { line: 'The Loop', via: 'Market, Infirmary, Mill Street and back here', times: ['every half hour until 23.30'] }
];

/* tag.by: A = Agnes Orme (nights, retired), P = Mr Pike (days) */
const ITEMS = [
  { id: 'umbDuck', name: 'Umbrella with a duck', arrives: 1,
    look: 'A black umbrella. The handle is carved as the head of a duck.',
    closer: [{ do: 'Look the duck in the eye', see: 'He has one glass eye. The other side is smooth wood, and always was. He looks as if he knows something about me.' }],
    tag: { by: 'A', text: 'Tue 23 Dec. Waiting room, stood in the corner facing the wall. I turned him round.' },
    facts: { kind: ['umbrella', 'black umbrella'], duck: [true, 'head of a duck'], oneEye: [true, 'one glass eye'], place: ['waiting room', 'Waiting room'] } },

  { id: 'umbStars', name: 'Black umbrella', arrives: 1,
    look: 'A black umbrella. Somebody has wound the handle in blue wool, very neatly.',
    closer: [{ do: 'Open it', see: 'The inside is painted with small white stars, hundreds of them, and not at random. Orion is there, with one star too many.' }],
    tag: { by: 'A', text: 'Mon 22 Dec. The 22.20 from Cairn Halt. I put it up to dry and then I sat under it for a bit.' },
    facts: { kind: ['umbrella', 'black umbrella'], woolHandle: [true, 'handle in blue wool'], inside: [true, 'The inside is painted'], line: ['Hill', 'from Cairn Halt'], train: ['22.20', '22.20'], day: ['Mon 22', 'Mon 22'] } },

  { id: 'umbGreen', name: 'Green umbrella', arrives: 1,
    look: 'A short green umbrella with a gold band. It looks expensive. It has hardly been opened.',
    closer: [{ do: 'Read the band', see: 'Engraved, in the sort of lettering you pay by the letter for: REMEMBER WHO GAVE YOU THIS.' }],
    tag: { by: 'A', text: 'Mon 22 Dec. The 21.14 from Morrow. Laid along the seat, very straight. Not dropped.' },
    facts: { kind: ['umbrella', 'green umbrella'], green: [true, 'green umbrella'], goldBand: [true, 'gold band'], line: ['Coast', 'from Morrow'], train: ['21.14', '21.14'], day: ['Mon 22', 'Mon 22'] } },

  { id: 'mitDarn', name: 'Small red mitten', arrives: 1,
    look: 'A red wool mitten, child size.',
    closer: [{ do: 'Look at the thumb', see: 'It has worn through and been mended in green.' }],
    tag: { by: 'A', text: 'Tue 23 Dec. The Loop, getting off at our end. Mended by someone who had run out of red.' },
    facts: { kind: ['mitten', 'wool mitten'], greenThumb: [true, 'mended in green'], child: [true, 'child size'], line: ['Loop', 'The Loop'] } },

  { id: 'mitSnow', name: 'Red mitten with a snowflake', arrives: 1,
    look: 'A red wool mitten, grown-up size, with a white snowflake on the back.',
    closer: [{ do: 'Look at the cuff', see: 'Toothmarks. Not a dog. A person.' }],
    tag: { by: 'A', text: 'Wed 24 Dec. The 16.10 from Morrow, just inside the door. That makes three years running.' },
    facts: { kind: ['mitten', 'wool mitten'], snowflake: [true, 'white snowflake'], adult: [true, 'grown-up size'], teeth: [true, 'Toothmarks'], line: ['Coast', 'from Morrow'] } },

  { id: 'gloRing', name: 'Brown leather glove', arrives: 1,
    look: 'A man’s brown leather glove, left hand. No lining. Good stitching.',
    closer: [{ do: 'Feel inside it', see: 'There is something hard at the very tip of the third finger. A ring. It won’t come out without a fight, and it isn’t my fight.' }],
    tag: { by: 'A', text: 'Mon 22 Dec. Floor of the 18.40 from Morrow. He will be back for this, and he will tell you it is only a glove.' },
    facts: { kind: ['glove', 'leather glove'], left: [true, 'left hand'], unlined: [true, 'No lining'], ring: [true, 'A ring.'], line: ['Coast', 'from Morrow'], train: ['18.40', '18.40'], day: ['Mon 22', 'Mon 22'] } },

  { id: 'gloFur', name: 'Brown glove, fur lining', arrives: 1,
    look: 'A man’s brown leather glove, left hand. Lined with rabbit fur.',
    closer: [{ do: 'Feel inside it', see: 'Warm already, which is the rabbit’s doing. Folded flat in the palm is a bus ticket with a telephone number on the back.' }],
    tag: { by: 'A', text: 'Fri 19 Dec. Bench under the clock. A man’s glove, but it was a woman who had been sitting there. I don’t ask.' },
    facts: { kind: ['glove', 'leather glove'], left: [true, 'left hand'], unlined: [false, 'Lined with rabbit fur'], ticket: [true, 'bus ticket with a telephone number'] } },

  { id: 'keyCork', name: 'Three keys and a cork', arrives: 1,
    look: 'Three keys going green, on a ring, with a large cork screwed to it.',
    closer: [{ do: 'Smell them', see: 'Salt and diesel.' }],
    tag: { by: 'A', text: 'Tue 23 Dec. The 16.10 from Morrow, luggage rack. Smells of harbour.' },
    facts: { kind: ['keys', 'Three keys'], floats: [true, 'large cork'], line: ['Coast', 'from Morrow'], train: ['16.10', '16.10'], day: ['Tue 23', 'Tue 23'] } },

  { id: 'keyWhistle', name: 'Two keys and a whistle', arrives: 1,
    look: 'Two door keys and a thin steel whistle, on a loop of string.',
    closer: [{ do: 'Blow the whistle', see: 'Nothing comes out at all. Somewhere outside, a long way off, a dog starts to bark.' }],
    tag: { by: 'A', text: 'Sat 20 Dec. The 17.25 from Cairn Halt. Whistle does not work. (Later: it does. Apologise to Mr Pike’s dog.)' },
    facts: { kind: ['keys', 'door keys'], whistle: [true, 'steel whistle'], silent: [true, 'Nothing comes out at all'], line: ['Hill', 'from Cairn Halt'], day: ['Sat 20', 'Sat 20'] } },

  { id: 'tinTeeth', name: 'Tobacco tin that rattles', arrives: 1,
    look: 'A flat tobacco tin, Old Harbour Flake. It rattles.',
    closer: [{ do: 'Open it', see: 'Teeth. A full set, top and bottom, smiling at nothing.' }],
    tag: { by: 'A', text: 'Tue 23 Dec. The 17.25 from Cairn Halt, window seat. Do not open near food.' },
    facts: { kind: ['tobacco tin', 'tobacco tin'], flake: [true, 'Old Harbour Flake'], teeth: [true, 'Teeth.'], line: ['Hill', 'from Cairn Halt'], day: ['Tue 23', 'Tue 23'] } },

  { id: 'tinFlies', name: 'Tobacco tin, very light', arrives: 1,
    look: 'A flat tobacco tin, Old Harbour Flake. It weighs nothing and makes no sound.',
    closer: [{ do: 'Open it', see: 'Fishing flies, in rows, hooked into a piece of blanket. Thirty small impossible insects. One of them seems to be made of hat. Ow.' }],
    tag: { by: 'A', text: 'Sat 20 Dec. The 20.05 from Cairn Halt. Mind your thumbs.' },
    facts: { kind: ['tobacco tin', 'tobacco tin'], flake: [true, 'Old Harbour Flake'], flies: [true, 'Fishing flies'], sharp: [true, 'Ow.'], line: ['Hill', 'from Cairn Halt'], day: ['Sat 20', 'Sat 20'] } },

  { id: 'watch', name: 'Gold wristwatch', arrives: 1,
    look: 'A man’s gold wristwatch. The strap has been cut down and given an extra hole, for a thin wrist.',
    closer: [{ do: 'Read the back', see: '“E., from the night shift.”' }, { do: 'Listen to it', see: 'Nothing. It has stopped at ten past four.' }],
    tag: { by: 'A', text: 'Sun 21 Dec. Ladies’ waiting room, beside the basin. Not running.' },
    facts: { kind: ['watch', 'gold wristwatch'], thin: [true, 'for a thin wrist'], engraved: ['E., from the night shift', 'E., from the night shift'], running: [false, 'stopped at ten past four'], stopped: ['ten past four', 'ten past four'], basin: [true, 'beside the basin'] } },

  { id: 'bookTides', name: 'Library book about tides', arrives: 1,
    look: 'A library book, “Tides and How to Read Them”. It has been stamped every three weeks for eleven years.',
    closer: [{ do: 'Read the margins', see: 'Two people have been arguing in pencil since page 4. One is neat. One presses so hard it comes through the paper. On page 90 the neat one has put: All right. You may be right about the moon.' }],
    tag: { by: 'A', text: 'Wed 24 Dec. The bench on platform 1. I read as far as page 90.' },
    facts: { kind: ['book', 'library book'], library: [true, 'library book'], sea: [true, 'Tides'], arguing: [true, 'arguing in pencil'], years: [11, 'eleven years'] } },

  { id: 'caseStones', name: 'Brown suitcase, heavy', arrives: 1,
    look: 'A brown suitcase with one strap. I can only just get it off the floor.',
    closer: [{ do: 'Open it', see: 'Stones. Each one is wrapped in newspaper and has a number. Number 14 looks exactly like number 15.' }],
    tag: { by: 'A', text: 'Tue 23 Dec. The 20.05 from Cairn Halt. It took two of us.' },
    facts: { kind: ['suitcase', 'brown suitcase'], strap: [true, 'one strap'], heavy: [true, 'only just get it off the floor'], stones: [true, 'Stones.'], line: ['Hill', 'from Cairn Halt'], train: ['20.05', '20.05'], day: ['Tue 23', 'Tue 23'] } },

  { id: 'caseSpeech', name: 'Brown suitcase, light', arrives: 4,
    look: 'A brown suitcase with one strap. I pick it up expecting more and nearly throw it.',
    closer: [{ do: 'Open it', see: 'A good suit, badly folded, and six sheets of paper headed GERALD: SOME REMARKS. Page three has been crossed out. Then, in different ink, the crossing-out has been crossed out.' }],
    tag: { by: 'P', text: 'Sat. Suitcase. 21.14 from Morrow.' },
    facts: { kind: ['suitcase', 'brown suitcase'], strap: [true, 'one strap'], heavy: [false, 'nearly throw it'], speech: [true, 'SOME REMARKS'], line: ['Coast', 'from Morrow'], train: ['21.14', '21.14'], day: ['Sat 27', 'Sat.'] } },

  { id: 'tin', name: 'Biscuit tin, top shelf', arrives: 1, mine: true,
    look: 'A biscuit tin, tied shut with a bootlace. It has been dusted recently. It has been dusted often.',
    closer: [{ do: 'Look at the knot', see: 'A granny knot, and then another granny knot on top of it. Whoever tied it had only just learned how.' }],
    tag: { by: 'A', text: '15 Nov 1956. One tin. Not lost. Handed over by a child of about seven, red coat, front tooth out, who would not give a name. Says the house is being cleared on Saturday and this is not to be cleared. Asked how long we keep things. I said as long as it takes. HOLD.' },
    facts: { kind: ['biscuit tin', 'biscuit tin'], hold: [true, 'HOLD'] } },

  /* ---- brought in by Mr Pike ---- */
  { id: 'queenPeg', name: 'White chess queen, small', arrives: 2,
    look: 'A white chess queen, no taller than the top of my thumb.',
    closer: [{ do: 'Turn her over', see: 'There is a peg underneath, for a board with holes in it.' }],
    tag: { by: 'P', text: 'Fri. Chess bit. 17.25 from Cairn Halt.' },
    facts: { kind: ['chess queen', 'chess queen'], white: [true, 'white chess queen'], peg: [true, 'a peg underneath'], line: ['Hill', 'from Cairn Halt'], train: ['17.25', '17.25'] } },

  { id: 'queenFelt', name: 'White chess queen, heavy', arrives: 2,
    look: 'A white chess queen, tall, and heavy for her size.',
    closer: [{ do: 'Turn her over', see: 'Green felt underneath, worn through on one side. She has been slid about a great deal.' }],
    tag: { by: 'P', text: 'Fri. Another chess bit. Bench, platform 2.' },
    facts: { kind: ['chess queen', 'chess queen'], white: [true, 'white chess queen'], peg: [false, 'Green felt underneath'], worn: [true, 'worn through on one side'], place: ['platform 2', 'platform 2'] } },

  { id: 'jar', name: 'Jam jar of water', arrives: 2,
    look: 'A jam jar, the lid on tight, half full of water.',
    closer: [{ do: 'Read the label', see: 'In crayon: SNO. And underneath, smaller: JANUARY. KEEP.' }],
    tag: { by: 'P', text: 'Fri. Jar of water. The Loop. Nearly drank it.' },
    facts: { kind: ['jar', 'jam jar'], snow: [true, 'SNO'], lastYear: [true, 'JANUARY'], line: ['Loop', 'The Loop'] } },

  { id: 'hat', name: 'Brown trilby', arrives: 3,
    look: 'A brown trilby, a bit worn at the front, where a person would take hold of it.',
    closer: [{ do: 'Look at the band', see: 'A small blue feather. Jay. The felt has been steamed into shape around it more than once.' }],
    tag: { by: 'P', text: 'Sat. Hat. Found on the lampshade in the last carriage, which came up from the coast on Christmas Eve and has been in the shed since.' },
    facts: { kind: ['hat', 'brown trilby'], brown: [true, 'brown trilby'], jay: [true, 'Jay.'], line: ['Coast', 'up from the coast on Christmas Eve'] } },

  { id: 'toyWorn', name: 'Knitted animal', arrives: 3,
    look: 'A knitted animal of some kind, loved until it is mostly an idea. It is grey, or it is now.',
    closer: [{ do: 'Look at the ears', see: 'One ear is wool. The other is a piece of striped sock.' }],
    tag: { by: 'P', text: 'Fri. Toy. Rat? The Loop.' },
    facts: { kind: ['toy', 'knitted animal'], worn: [true, 'mostly an idea'], sockEar: [true, 'striped sock'], grey: [true, 'It is grey'], line: ['Loop', 'The Loop'], day: ['Fri 26', 'Fri.'] } },

  { id: 'notebook', name: 'Pocket notebook', arrives: 3,
    look: 'A pocket notebook, curved from being sat on. Every page is times and birds.',
    closer: [{ do: 'Read a page', see: '“19.24, Upper Dene, heron. 19.41, signal, two crows having words. 19.50, Quarry Road, owl again.” Every entry is at a station or a signal. Nothing in between, as if the writer only had a hand free when the train stood still.' }],
    tag: { by: 'P', text: 'Fri. Notebook. Birds. Right at the front of the 20.05, Hill line.' },
    facts: { kind: ['book', 'notebook'], library: [false, 'Pocket notebook'], birds: [true, 'times and birds'], onlyStopped: [true, 'when the train stood still'], front: [true, 'Right at the front'] } },

  { id: 'toyRabbit', name: 'Yellow rabbit', arrives: 4,
    look: 'A knitted rabbit, bright yellow, sitting very upright.',
    closer: [{ do: 'Look at the label', see: 'The price is still on it. There is still tissue paper round one of its eyes.' }],
    tag: { by: 'P', text: 'Sun. Rabbit. New. Infirmary platform.' },
    facts: { kind: ['toy', 'knitted rabbit'], rabbit: [true, 'knitted rabbit'], unused: [true, 'The price is still on it'], place: ['Infirmary', 'Infirmary platform'] } },

  { id: 'cage', name: 'Birdcage', arrives: 4,
    look: 'A brass birdcage. Clean, and quite empty.',
    closer: [{ do: 'Try the door', see: 'It doesn’t shut. It has been tied open with ribbon, and by the look of the knot that was years ago.' }],
    tag: { by: 'P', text: 'Sat. Cage. 18.40 from Morrow. There was no bird in it when I found it.' },
    facts: { kind: ['birdcage', 'birdcage'], house: [true, 'birdcage'], open: [true, 'tied open'], line: ['Coast', 'from Morrow'] } },

  { id: 'flask', name: 'Dented flask', arrives: 5,
    look: 'A tartan flask with a dent in the side the size of a fist.',
    closer: [{ do: 'Look underneath', see: 'A.O., scratched with a pin.' }],
    tag: { by: 'P', text: 'Mon. Flask. Back of the staff shelf. Hers.' },
    facts: { kind: ['flask', 'tartan flask'], dent: [true, 'a dent in the side'], initials: ['A.O.', 'A.O., scratched'] } },

  { id: 'lens', name: 'Magnifying glass', arrives: 6,
    look: 'A round magnifying glass with a brass rim and a wooden handle.',
    closer: [{ do: 'Look through it', see: 'My thumb is a map of somewhere with a great many hills.' }],
    tag: { by: 'P', text: 'Mon. Magnifying glass. 20.05 from Cairn Halt.' },
    facts: { kind: ['magnifying glass', 'magnifying glass'], roundHandled: [true, 'wooden handle'], enlarges: [true, 'magnifying glass'], line: ['Hill', 'from Cairn Halt'], train: ['20.05', '20.05'] } },

  { id: 'mirror', name: 'Hand mirror', arrives: 6,
    look: 'A round hand mirror with a silver back and a wooden handle. There is a crack from top to bottom.',
    closer: [{ do: 'Look in it', see: 'It gives me two halves that don’t agree.' }, { do: 'Look at the back', see: 'Somebody has scratched little marks in the silver, in rows of twelve. Six full rows, and eight over.' }],
    tag: { by: 'P', text: 'Mon. Mirror. 21.14 from Morrow. It was like that.' },
    facts: { kind: ['mirror', 'hand mirror'], roundHandled: [true, 'wooden handle'], enlarges: [false, 'two halves'], cracked: [true, 'a crack from top to bottom'], months: [80, 'Six full rows, and eight over'], line: ['Coast', 'from Morrow'], train: ['21.14', '21.14'] } },

  { id: 'mouthpiece', name: 'Small leather case', arrives: 6,
    look: 'A leather case no bigger than a fist, with a brass popper.',
    closer: [{ do: 'Open it', see: 'A silver thing like an egg cup for a very small egg, lying in velvet. One side of the rim is worn down to the brass. It is the end of a trumpet, the end you kiss.' }],
    tag: { by: 'P', text: 'Tue. Case, small. The Loop, Mill Street end.' },
    facts: { kind: ['mouthpiece', 'the end of a trumpet'], trumpet: [true, 'the end of a trumpet'], eggcup: [true, 'an egg cup for a very small egg'], line: ['Loop', 'The Loop'] } }
];

/* Visitors. want: the item that is truly theirs (or null).
   clues: what they tell or show us, as a test on an item's facts, with the phrase that says so.
   reply: what comes back when their thing was posted to them.
   card: people who were handed their thing at the hatch and write the next day; true means the reply suits that as well. */
const VISITORS = [
  /* ---------------- night 1 ---------------- */
  { id: 'hobday', night: 1, name: 'Mr Hobday', want: 'umbDuck',
    note: 'Umbrella, black. Duck handle, one eye.',
    coat: { style: 'overcoat', c: '#7a6a4f', check: '#5d4f39', skin: '#d9a07c', extra: ['lead', 'hair'] },
    open: '“Evening. I didn’t think there’d be anybody in. I’ve lost my umbrella. And before you ask, black. I know. They’re all black.”',
    asks: [
      { q: 'Anything particular about it?', a: '“There’s a duck on the handle. Well. The handle is a duck. He’s only got the one eye, and that isn’t damage, he came like that. My wife says he’s winking.”' },
      { q: 'Where did you have it last?', a: '“Waiting room, Tuesday. I stood it in the corner where I could see it, and then I looked at something else.”' },
      { q: 'You’ve come out on Christmas night for an umbrella?', a: '“The dog needed walking.” Below the counter, something confirms this with its tail. “And there’s only so long a man can sit in a paper hat.”' }],
    right: '“There he is.” He turns the duck round to face him and checks the eye that isn’t there. “Right,” he says to it. “Home.” I can’t tell whether he means the duck or the dog.',
    wrong: { umbStars: '“That’s an umbrella, I’ll give you that. But mine looks back at you.”', umbGreen: '“I did say black,” he says.' },
    no: '“That’s not an umbrella, friend.”',
    none: '“Not here?” He thinks about it. “He’ll be somewhere warm, then. He’s no fool.” I write it in the book.',
    reply: 'A card: “He’s back in the hall stand, facing out. Obliged to you. Hobday. (And dog.)”',
    card: true,
    clues: [{ q: 'lost my umbrella', t: f => f.kind === 'umbrella' }, { q: 'The handle is a duck', t: f => f.duck }] },

  { id: 'wren', night: 1, name: 'Wren', want: 'mitDarn', child: true,
    note: 'Mitten, small, red. Thumb mended in green.',
    coat: { style: 'child', c: '#c8553d', hat: '#2f6f8f', bobble: '#f2e7cf', skin: '#e8b48f', hair: '#6b3f22', mitten: '#c0392b', thumb: '#3f8a4f' },
    open: 'A bobble hat, two eyes, and a nose resting on the counter. “I’ve lost a mitten. I’ve got the other one on, so you can see what it looks like.”',
    asks: [
      { q: 'Can I see that one?', a: 'She puts it on the counter without taking it off. Red wool, and the thumb has been mended in green. “They both got holes so Mum did them both. She’d run out of red. She says nobody looks at thumbs.”' },
      { q: 'Where did you lose it?', a: '“On the Loop, when we went to see Father Christmas at the Market. He was just a man. I was polite about it.”' },
      { q: 'Are you here all by yourself?', a: '“My dad’s over there pretending to read the timetable. I’m to do it myself. It’s practice.” What for? “He didn’t say.”' }],
    right: 'She looks at the thumb first. Then she puts it on, claps twice to test it, and calls to somebody across the hall, much louder than she needs to: “TOLD you they keep them.”',
    wrong: { mitSnow: '“That’s got a snowflake on it. I’d remember if I had a snowflake.”' },
    no: 'She looks at me with real concern. “That isn’t a mitten.”',
    none: '“Oh.” She considers the one she’s wearing. “I’ll leave this one on, then. So it knows.” I write it in the book.',
    reply: 'A drawing of two mittens holding hands. On the back, in a grown-up’s writing: “She has asked me to say she knew.”',
    card: true,
    clues: [{ q: 'lost a mitten', t: f => f.kind === 'mitten' }, { q: 'mended in green', t: f => f.greenThumb }] },

  { id: 'ferris', night: 1, name: 'Mr Ferris', want: null, later: 'hat',
    note: 'Hat, brown trilby, jay’s feather.',
    coat: { style: 'mac', c: '#a9a08c', skin: '#dba785', scarf: '#6d2f3a', extra: ['wet'] },
    open: '“A hat. Brown trilby, a bit gone at the front where I take hold of it. I had it on the last train up from the coast last night, and I hadn’t got it when I got home. In between those two things there was a brandy.”',
    asks: [
      { q: 'Could it be on a hook in the carriage?', a: '“It could be on anything in the carriage. I gave a speech, I think. People were very kind.”' },
      { q: 'Is there a name in it?', a: '“No name. There’s a feather. Jay, small and blue. My daughter put it there when she was six, and I’ve had the hat steamed round it twice since.”' },
      { q: 'Shall I put it in the book?', a: '“Do you do that? Agnes did that. Yes. Put it in the book.”' }],
    right: '',
    wrong: {},
    no: '“That’s very good of you. But no. It was definitely a hat.”',
    none: 'I write it in the book. Hat, brown, jay’s feather, Ferris, 9 Canal Row. “Somebody will have it,” he says. “It’s not a hat you’d steal.” He goes out with one hand flat on the top of his head, as if that might be next.',
    reply: 'A card, by hand, no stamp: “Hat received. Feather present. Went to bed in it. Ferris.”',
    clues: [{ q: 'Brown trilby', t: f => f.kind === 'hat' }, { q: 'Jay, small and blue', t: f => f.jay }] },

  /* ---------------- night 2 ---------------- */
  { id: 'lyle', night: 2, name: 'Mr Lyle', want: 'gloRing',
    note: 'Glove, brown, left. No lining. Do not telephone.',
    coat: { style: 'overcoat', c: '#2c3a57', skin: '#e0ae8b', scarf: '#b9b2a2', left: 'pocket' },
    open: '“A glove. Just a glove. Brown leather, the left. It isn’t valuable, it’s only a glove.” One of his hands is on the counter. The other one is staying in his pocket.',
    asks: [
      { q: 'What’s it like inside?', a: '“Plain. No lining.” He is listening to me pick things up. “Have you looked inside any of them at all? Not that it matters.”' },
      { q: 'When did you last have it?', a: '“Monday. The 18.40 from the coast. I took it off to do up my shoe, and everything came off. The glove came off.”' },
      { q: 'Is something wrong with your other hand?', a: '“No.” The pocket moves. “My wife’s asked me that as well. I’ve told her chilblains. I’ve been doing chilblains since Monday.”' }],
    right: 'He doesn’t put it on. He presses the third finger of it, through the leather, and stands quite still. “It’s only a glove,” he says. He turns his back for a moment, and when he turns round again there are two hands on the counter. He shakes mine with the new one.',
    wrong: { gloFur: 'He squeezes every finger of it, one after another, quick as a pickpocket. “No. No, that’s not it. That’s just a glove.”' },
    no: '“No,” he says, to the thing, and then to me.',
    none: '“Right. Well. Only a glove.” He gives me an address for the book, and then under it, in smaller letters: please do not telephone.',
    reply: 'A plain card in a plain envelope: “Received. Chilblains much improved. L.”',
    card: 'A plain card in a plain envelope: “Chilblains much improved. L.”',
    clues: [{ q: 'Brown leather, the left', t: f => f.kind === 'glove' && f.left }, { q: 'No lining', t: f => f.unlined }] },

  { id: 'sorley', night: 2, name: 'Bett Sorley', want: 'keyCork', gift: 'crab',
    note: 'Three keys. Should float.',
    coat: { style: 'oilskin', c: '#d8a31f', skin: '#c98a63', big: true, extra: ['wet'] },
    open: '“Keys. Boat shed, boat, other boat.” She puts both hands on the counter and they are the size of dinner plates. “I’ve looked everywhere I’ve been, and I’ve not been anywhere.”',
    asks: [
      { q: 'What’s on the ring with them?', a: '“What there ought to be on any ring of keys. You’d know, if you’d ever dropped a set off a jetty.”' },
      { q: 'Could they be in the harbour?', a: '“If they’d gone in the harbour I’d have had them back by teatime. They’d have come up. So it wasn’t the harbour. It was your train.”' },
      { q: 'Which train?', a: '“Afternoon one up from the coast, Tuesday. I came to see a man about an engine. It was a bad engine.”' }],
    right: 'She bounces the cork in her palm. “Floats,” she explains, as if to a child. Then, because I’ve been useful, she puts a paper parcel on the counter and goes. It’s a crab. I don’t know what to do with a crab.',
    wrong: { keyWhistle: '“And if I dropped those off a jetty?” She waits. “Exactly.”' },
    no: '“Does that look to you as if it’d open a boat shed?”',
    none: '“Well, they’re not at the bottom,” she says. “I know that much.” I write it in the book.',
    postGift: 'crab',
    reply: 'A parcel, damp. Inside it a crab, and on the paper, in grease pencil: “TA.”',
    clues: [{ q: '“Keys.', t: f => f.kind === 'keys' }, { q: 'They’d have come up', t: f => f.floats }] },

  { id: 'amory', night: 2, name: 'Mrs Amory', want: 'tinTeeth',
    note: 'Tobacco tin. He can’t eat without it.',
    coat: { notie: true, style: 'fur', c: '#5b2d48', fur: '#8d7560', skin: '#e6bb9d', extra: ['bag'] },
    open: '“It’s a tin,” she says, very quietly. “A tobacco tin. My husband’s. I’m not going to say what’s in it while there are people about.” There is nobody about.',
    asks: [
      { q: 'Could you give me a hint?', a: '“I’ll say this much. He hasn’t been able to eat his Christmas dinner, and it wasn’t the cooking.”' },
      { q: 'What sort of tobacco?', a: '“Old Harbour Flake. He gave up in the war, but he won’t see a tin wasted.”' },
      { q: 'Where did he leave it?', a: '“On the Hill train, Tuesday. He took them out for comfort. Took it out. And then he talked to a very nice young woman all the way from Upper Dene. She never understood a word, and she was too well brought up to say.”' }],
    right: 'She lifts the lid one inch, shuts it again, and lets out a breath. “He can have the pudding, then,” she says.',
    wrong: { tinFlies: 'She lifts the lid one inch and shuts it. “I don’t know what those are,” she says, “but I don’t think he could eat with them.”' },
    no: '“That isn’t a tin, dear.”',
    none: '“Then it’ll have to be soup again,” she says, and gives me the address in a whisper.',
    reply: 'A card with a robin on it: “Mr Amory is very grateful and has said so, clearly.”',
    card: true,
    clues: [{ q: 'A tobacco tin', t: f => f.kind === 'tobacco tin' }, { q: 'hasn’t been able to eat his Christmas dinner', t: f => f.teeth && f.kind === 'tobacco tin' }] },

  { id: 'grant', night: 2, name: 'A man in a good coat', want: null, takes: ['watch'],
    coat: { style: 'overcoat', c: '#b98a4e', skin: '#dda583', odd: true, scarf: '#3b3b46' },
    open: '“Watch. Gold. Gentleman’s. I’m in a bit of a hurry, so if you could just pass it over.”',
    asks: [
      { q: 'Is there anything engraved on it?', a: '“Engraved. Yes. Naturally there is.” There’s a pause, about as long as it takes to look at a ceiling. “My name. With love, and so on. From my mother.”' },
      { q: 'What time does it say?', a: '“The right time. It’s a very good watch. It’s never lost a minute.”' },
      { q: 'Where did you lose it?', a: '“On the train.” Which one? “The train,” he says, “that I was on.”' }],
    right: '',
    wrong: {},
    taken: '“That’s the one.” He puts it on without looking at the back. He’s through the doors before I’ve got the lid on my pen. The strap was too short for him. I saw that, and I didn’t say anything.',
    no: '“Do I look like I’d own that?”',
    none: '“It isn’t here,” I say, and we both look at the shelf. “Well,” he says, after a bit. “Worth asking.” He does his coat up slowly, and I notice that one of the buttons doesn’t match, and that he has noticed me noticing.',
    clues: [{ q: 'Watch. Gold.', t: f => f.kind === 'watch' }, { q: 'From my mother', t: f => /mother/.test(f.engraved || '') }, { q: 'never lost a minute', t: f => f.running !== false }] },

  /* ---------------- night 3 ---------------- */
  { id: 'adeyemi', night: 3, name: 'Mr Adeyemi', want: 'queenPeg', gift: 'sugar',
    note: 'White queen, from a travelling set.',
    coat: { style: 'overcoat', c: '#3d3f45', skin: '#6b4330', scarf: '#7d8f6a', extra: ['paper'] },
    open: '“I have lost a queen,” he says. “White. I would like it to be clear that I lost her on the floor, and not in the game.”',
    asks: [
      { q: 'Where were you playing?', a: '“On the 17.25, as always. I get on at Cairn Halt, and the other gentleman gets on at Quarry Road. This game has lasted since March. We don’t talk. We nod.”' },
      { q: 'What sort of set is it?', a: '“A small one, that does not mind corners. There is a bad bend before the viaduct. An ordinary set would be in everyone’s lap.”' },
      { q: 'What are you doing without her?', a: '“Tonight we used a sugar lump. He is winning against the sugar lump.”' }],
    right: 'He turns her over, finds the peg, and nods. “He had her in trouble,” he says. “He will have been hoping you didn’t find her.” He stands her up in his top pocket, where she can see out, and leaves me the sugar lump.',
    wrong: { queenFelt: '“This is a lady for a table,” he says, and hands her back base first. “She would not survive the viaduct.”' },
    no: '“A generous offer,” he says. “But she could not move diagonally in that.”',
    none: '“Then the sugar lump must do its duty,” he says, and spells his name for the book.',
    reply: 'A postcard of the viaduct: “She is back at work. He is no longer winning. A.”',
    card: true,
    clues: [{ q: 'lost a queen', t: f => f.kind === 'chess queen' }, { q: 'does not mind corners', t: f => f.peg }] },

  { id: 'halloran', night: 3, name: 'Mrs Halloran', want: 'umbStars',
    note: 'Umbrella, black. Open it to check.',
    coat: { slim: true, notie: true, style: 'overcoat', c: '#4a4660', skin: '#ebc3a6', scarf: '#d7d3c7', extra: ['wet'] },
    open: '“A black umbrella,” she says. “Perfectly plain. On the outside.”',
    asks: [
      { q: 'And on the inside?', a: '“You’d have to put it up to see. People say it’s bad luck indoors. I’ve only ever had it up indoors.”' },
      { q: 'What’s the handle like?', a: '“He wound it in wool for me, so it wouldn’t be cold to hold. He was always one for a cold hand.”' },
      { q: 'Which train were you on?', a: '“Monday. The last one down from the hills. I’d been to see where he is.”' }],
    right: 'She puts it up, there in the hall, and stands under it, looking. “He couldn’t go out at night, towards the end,” she says. “So I did them in white enamel, off a chart from the library, and I put it up over the bed. I got Orion wrong. He never said.” She takes it down. She goes out into the sleet carrying it closed.',
    wrong: { umbGreen: '“That’s green, love.”', umbDuck: '“He’s a handsome fellow. He isn’t mine.”' },
    no: '“No, love,” she says. “An umbrella.”',
    none: '“No. Well,” she says. “They’re all still up there, I suppose.” I write it in the book.',
    reply: 'A card with nothing on the front. Inside: “It is up over the bed again. Thank you. M. Halloran.”',
    card: true,
    clues: [{ q: 'A black umbrella', t: f => f.kind === 'umbrella' && !f.green }, { q: 'put it up to see', t: f => f.inside }] },

  { id: 'pruett', night: 3, name: 'Miss Pruett', want: 'bookTides', gift: 'pencil',
    note: 'Library book, sea in it. Pencil in the margins.',
    coat: { notie: true, style: 'duffel', c: '#6d6b3a', skin: '#dcae90', scarf: '#c9832e', extra: ['books'] },
    open: '“A library book. It was due on Wednesday. It has never been late before, not once, and I’d like that written down.”',
    asks: [
      { q: 'What’s it called?', a: '“Do you know, I haven’t looked at the cover in years. It’s got the sea in it.”' },
      { q: 'You’ve had it for years?', a: '“I have it three weeks, then he has it three weeks. Eleven years. I’ve never met him. He presses too hard with his pencil.”' },
      { q: 'Couldn’t you get another copy?', a: '“It wouldn’t have him in it,” she says. “Being wrong.”' }],
    right: 'She goes straight to the last page with writing on it, reads, and laughs once, through her nose. “Nonsense,” she says happily. She borrows my pencil, and then gives me hers for it, because mine is sharper.',
    wrong: { notebook: 'She reads a page, politely. “Herons,” she says. “No. Nobody’s disagreed with him at all.”' },
    no: '“I couldn’t take that back to the library,” she says. “They’d talk.”',
    none: '“He’ll think I’ve given in,” she says. She gives me the address, and then the library’s, and then the address again.',
    reply: 'A card in very neat pencil: “Returned. Late. Paid the fine. Kept the receipt. E. Pruett.”',
    clues: [{ q: 'A library book', t: f => f.kind === 'book' && f.library }, { q: 'It’s got the sea in it', t: f => f.sea }] },

  { id: 'dack', night: 3, name: 'Mr Dack', want: null, noneLabel: 'Go and have a proper look',
    coat: { style: 'greatcoat', c: '#5f6247', skin: '#d6a383', scarf: '#8b8b86' },
    open: '“I’m not sure you’re the right window,” he says. “It’s my brother. He got off at Mill Street to buy a paper, and the train went. That was in 1951.”',
    asks: [
      { q: 'What does he look like?', a: '“Like me, only he’d say better. Grey coat. He’d have had the paper.”' },
      { q: 'Did you go back for him?', a: '“I got off at the next stop and went back round. It’s a loop, you see. It only takes the half hour. There was the paper man, and there was the bench.”' },
      { q: 'Have you asked here before?', a: '“Every Christmas. She always looked. She’d go right to the back of the shelves and have a proper look, and then she’d come and tell me no.”' }],
    right: '',
    wrong: {},
    no: '“No,” he says, kindly. “He’s taller than that.”',
    none: 'I go right to the back of the shelves. I look behind the suitcase. I take as long as it would take to look for a man. “No,” I tell him. “Not tonight.” “No,” he says. “Well. Thank you for looking.”',
    clues: [{ q: 'It’s my brother', t: f => f.kind === 'brother' }] },

  /* ---------------- night 4 ---------------- */
  { id: 'moreau', night: 4, name: 'Dr Moreau', want: 'caseStones', gift: 'stone',
    note: 'Suitcase, brown, one strap. Very heavy.',
    coat: { notie: true, style: 'anorak', c: '#a4502c', skin: '#c99470', scarf: '#2f4a4c', extra: ['mud'] },
    open: '“A suitcase, please. Brown, with a strap. I had it on Tuesday and I have been thinking about it ever since.”',
    asks: [
      { q: 'What’s in it?', a: '“Nothing that anyone would want. That is what worries me. People throw it out. My own mother threw out most of the Devonian.”' },
      { q: 'Which train were you on?', a: '“Down from the hills, a little after eight. A gentleman lifted it on to the rack for me, and then I think he had to sit down.”' },
      { q: 'Can’t you collect some more?', a: '“Of course. They aren’t going anywhere. Four hundred million years they don’t go anywhere, and then I take them on one train.”' }],
    right: 'She tries the weight of it, and seems to hear good news. Then she takes out one of the parcels, reads the number, and gives it to me. “Fourteen,” she says. “I still have fifteen. Nobody can tell them apart. Please don’t tell anyone I said so.” So now I have a stone.',
    wrong: { caseSpeech: 'She lifts it with one finger. “This is only clothes,” she says, with pity.' },
    no: '“No, no,” she says. “Much older than that.”',
    none: '“They will be in somebody’s garden,” she says. “They will be a rockery.” I write it in the book.',
    postGift: 'stone',
    reply: 'A small heavy parcel. “No. 14, with thanks. All others present. I. Moreau.”',
    clues: [{ q: 'A suitcase, please. Brown, with a strap', t: f => f.kind === 'suitcase' && f.strap }, { q: 'I think he had to sit down', t: f => f.heavy }, { q: 'Down from the hills', t: f => f.line === 'Hill' }] },

  { id: 'peake', night: 4, name: 'Colin Peake', want: 'caseSpeech',
    note: 'Suitcase, brown, one strap. Some remarks in it.',
    coat: { style: 'anorak', c: '#3f6f73', skin: '#e9bb9c', scarf: '#d9c25a' },
    open: '“Suitcase. Brown. Strap. I don’t care about the suitcase.” He breathes. “Has anyone read what’s in it?”',
    asks: [
      { q: 'What is in it?', a: '“Some remarks.” I wait. “I’m best man. It’s on Wednesday. I’ve known him since we were five and I’ve never once said a nice thing to him. It took me a month.”' },
      { q: 'Which train were you on?', a: '“Last night, up from the coast. Quarter past nine it got in. We’d been to look at the hall. There’s a balcony. I hadn’t been told about a balcony.”' },
      { q: 'Couldn’t you do it from memory?', a: '“I’ve tried. All I can remember is the bit I took out.”' }],
    right: 'He finds page three and stands there with it. “Should I leave it in?” I say I haven’t read it. “It’s about when his dad died,” he says. Leave it in, I say. He folds it up very small, and puts it in his inside pocket, and then checks the pocket.',
    wrong: { caseStones: 'He takes the handle, pulls, and makes a small sound. “No,” he says, when he can. “Mine’s just words.”' },
    no: '“I can’t read that out,” he says.',
    none: '“I’ll have to say he’s all right,” he says, hollowly. “I’ll have to stand up and say, he’s all right.” I write it in the book, and underline it.',
    reply: 'A card with a bell on it: “Got it. Leaving page 3 in. Oh God. Colin.”',
    card: 'A card with a bell on it: “Page three still in. Oh God. Colin.”',
    clues: [{ q: 'Suitcase. Brown. Strap', t: f => f.kind === 'suitcase' && f.strap }, { q: 'up from the coast', t: f => f.line === 'Coast' }] },

  { id: 'strand', night: 4, name: 'Mr Strand', want: 'mitSnow',
    note: 'Mitten, red, his size. Don’t tell Joan.',
    coat: { style: 'overcoat', c: '#7f3b33', skin: '#d49c78', left: 'pinned', scarf: '#e4ddcc' },
    open: '“Mitten. Red.” He has one hand on the counter, and the other sleeve is pinned up, neatly, with a nappy pin. “Just the one. I know how that sounds. My sister knits me a pair every year, and every year I say, Joan. And every year she says, spare.”',
    asks: [
      { q: 'What size is it?', a: '“My size,” he says. “I’m short of a hand. I’m not short.”' },
      { q: 'How did you lose it?', a: '“Getting on at Pell Sands, Christmas Eve. I had it in my teeth while I found my ticket. You try it.”' },
      { q: 'What do you do with all the spares?', a: '“One’s an egg cosy. The mice had one. One’s on the tap in the yard, for the frost. That tap’s better dressed than I am.”' }],
    right: 'He has it on in a second, using his teeth. “That’s me till next Christmas,” he says, and gives me what must be a thumbs up. In a mitten it’s only a snowflake.',
    wrong: { mitDarn: '“That’s a child’s,” he says. “It’d do for a thumb.”' },
    no: '“Handy,” he says. “But no.”',
    none: '“Don’t tell Joan,” he says. “She’ll do me four.” I write it in the book.',
    reply: 'A small soft parcel: a mitten, red, with a snowflake. “Spare. Strand.”',
    clues: [{ q: '“Mitten. Red.”', t: f => f.kind === 'mitten' }, { q: 'I had it in my teeth', t: f => f.teeth && f.kind === 'mitten' }] },

  { id: 'hale', night: 4, name: 'Mr Hale', want: 'toyWorn',
    note: 'Toy rabbit, was yellow. One ear is a sock.',
    coat: { style: 'duffel', c: '#39506b', skin: '#e2b08f', extra: ['crumbs'] },
    open: '“It’s a rabbit,” he says. “A soft toy. I think it’s a rabbit. It’s my daughter’s. She’s in the car.” He puts both hands flat on the counter. “It’s been two nights.”',
    asks: [
      { q: 'What colour is it?', a: '“Yellow,” he says. “No. It was yellow when we bought it.”' },
      { q: 'Is it in good condition?', a: '“Lovely,” he says, quickly. And then, “It’s been through the wash twice. Both times it was an accident. It lost an ear, and my wife made it another one out of a sock.”' },
      { q: 'Where was it lost?', a: '“The Loop, on Friday. She was asleep, and I had her, and the bags, and the pushchair, and I remember thinking: I’ve got everything.”' }],
    right: 'He puts his face in it, and I read the timetable for a while. “It smells of everything,” he says. The car must be close. A minute later, through two sets of doors, I hear somebody very small shouting a name, over and over. It isn’t a rabbit’s name. It’s Kevin.',
    wrong: { toyRabbit: 'He holds it up to the light. He wants it so badly to be right. “That’s what it looked like,” he says. “At the start.” He gives it back. “She’d know, though.”' },
    no: '“I nearly said yes,” he says. “I’m that tired.”',
    none: '“Right,” he says. He doesn’t move. “I’ll just stand here a minute, if that’s all right. Before I go back to the car.” I write it in the book.',
    reply: 'A card in crayon, all one colour, no words. On the back: “That is Kevin. Thank you. Thank you. Hale.”',
    card: true,
    clues: [{ q: 'A soft toy', t: f => f.kind === 'toy' }, { q: 'out of a sock', t: f => f.sockEar }] },

  /* ---------------- night 5 ---------------- */
  { id: 'tom', night: 5, name: 'Wren and Tom', want: 'jar', child: true, gift: 'flake',
    note: 'Snow, last winter’s.',
    coat: { style: 'child', c: '#c8553d', hat: '#2f6f8f', bobble: '#f2e7cf', skin: '#e8b48f', hair: '#6b3f22', mitten: '#c0392b', thumb: '#3f8a4f', small: { hat: '#d2a63c', bobble: '#7b2f3b' } },
    open: 'The bobble hat again, and next to it another one, lower down, so that all I can see is the bobble. “This is Tom,” says Wren. “He’s lost something but he won’t say, because he thinks you’ll laugh.” The lower bobble shakes.',
    asks: [
      { q: 'I won’t laugh. What was it?', a: 'There is a conference. “It was snow,” Wren says. “It was last winter’s. He was keeping it.”' },
      { q: 'What is it now?', a: '“It’s still the same one,” says the lower bobble.' },
      { q: 'Where did you leave it?', a: '“On the Loop. He had it on his knee,” says Wren, “and then he had a biscuit on his knee.”' }],
    right: 'Two small mittens come up over the edge and take the jar the way you’d take a full bowl. “It’s the same one,” Tom says, when he has checked. I tell him we kept it out of the sun. “There isn’t any sun,” he says. “It’s winter.” But they leave me a paper snowflake, for the window.',
    wrong: { flask: '“He says that’s tea,” says Wren.' },
    /* her own mitten, if she never got it back */
    aside: { item: 'mitDarn', who: 'wren', text: 'Wren looks at the thumb. “That’s mine,” she says. “I told Tom you’d have it.” She puts it on. “Now do his.”' },
    no: 'The conference is brief. “He says no,” says Wren, “but he says you did try.”',
    none: '“He says it doesn’t matter,” says Wren, which isn’t what he said. I write it in the book.',
    postGift: 'flake',
    reply: 'An envelope with a paper snowflake in it, and a lot of glue.',
    clues: [{ q: 'It was snow', t: f => f.snow }, { q: 'last winter’s', t: f => f.lastYear }] },

  { id: 'fell', night: 5, name: 'Nan Fell', want: 'keyWhistle', gift: 'wool',
    note: 'Two keys and a whistle. Not broken.',
    coat: { notie: true, style: 'wax', c: '#4d5a3c', skin: '#c48a68', extra: ['mud', 'woolbits'] },
    open: '“Two keys and a whistle,” she says. “The whistle isn’t broken.”',
    asks: [
      { q: 'Why would I think it was broken?', a: '“Because you’ll have blown it. Everybody does. And you’ll have thought, that’s broken.” She waits. “And then something will have happened outside.”' },
      { q: 'Which train was it?', a: '“Down from Cairn Halt, Saturday before last. I come in on a Saturday for the company, and then I go home and get over it.”' },
      { q: 'What do you do up there?', a: '“Sheep,” she says.' }],
    right: 'She blows it, and there is no sound at all, and then there is a clatter of claws right across the hall, and something black and white sits down hard on the other side of the counter. “See,” says Nan Fell. She leaves a twist of wool behind. I don’t think she knows she does it.',
    wrong: { keyCork: '“What would I want with a cork?” she says. “They can’t throw a cork.”' },
    no: '“He’d not come to that,” she says.',
    none: '“I’ll have to shout, then,” she says. “I hate to shout.” I write it in the book.',
    postGift: 'wool',
    reply: 'An envelope with some wool in it. I don’t think there was meant to be any wool in it. “Ta. N. Fell.”',
    clues: [{ q: 'Two keys and a whistle', t: f => f.kind === 'keys' && f.whistle }] },

  { id: 'carrow', night: 5, name: 'Miss Carrow', want: 'tinFlies',
    note: 'Tobacco tin. Sharp.',
    coat: { notie: true, style: 'wax', c: '#73613c', skin: '#e3b799', scarf: '#5a7a8a' },
    open: '“Tobacco tin,” she says. “Old Harbour Flake. And before you say it, no, it is not my husband’s.”',
    asks: [
      { q: 'What’s in it?', a: '“If you’ve opened it, you’ll have said one of two things. You’ll have said ooh, or you’ll have said ow.”' },
      { q: 'Are you sure it isn’t your husband’s?', a: '“Never had one. I had a pike once, twenty-two pounds. I put it back. It’s the only one I think about.”' },
      { q: 'Where did you leave it?', a: '“Coming down from the hills, the Saturday before Christmas. After grayling. The river was up, and nothing was biting but me.”' }],
    right: 'She counts them with a fingertip that never quite touches. “Thirty,” she says. “All home. And one of you has bled on the mayfly.” I put my thumb in my pocket.',
    rightUnseen: 'She counts them with a fingertip that never quite touches. “Thirty,” she says. “All home. And one of you has bled on the mayfly.” It wasn’t me. The tag did say to mind your thumbs.',
    wrong: { tinTeeth: 'She looks for some time. “I’ve used most things as bait,” she says. “No.”' },
    no: '“You couldn’t catch a thing with that,” she says.',
    none: '“Then it’s worms,” she says, as another person might say, then it’s war. I write it in the book.',
    reply: 'A card with a trout on it: “Thirty of thirty. You bled on the mayfly. J. Carrow (Miss).”',
    clues: [{ q: 'Tobacco tin', t: f => f.kind === 'tobacco tin' }, { q: 'you’ll have said ow', t: f => f.sharp }] },

  { id: 'quill', night: 5, name: 'Mr Quill', want: 'cage',
    note: 'A small house. The door doesn’t shut.',
    coat: { slim: true, style: 'overcoat', c: '#8a8f79', skin: '#e4b594', scarf: '#c4493d', extra: ['seed'] },
    open: '“I’ve lost a house,” he says, and shows me with his hands how high: about as high as a teapot on a tin of biscuits. “It’s all right. Nobody was in.”',
    asks: [
      { q: 'Whose house is it?', a: '“He doesn’t live in it. He lives in the kitchen. He goes in it when he wants to think.”' },
      { q: 'Does the door lock?', a: '“It used to,” he says. “We don’t do that.”' },
      { q: 'Couldn’t he just fly away?', a: '“Where to?” says Mr Quill. “He has toast.”' }],
    right: 'He tries the little door, and it stays open, and he’s satisfied. “He’s been sitting in the colander,” he says. “He’s been very good about it.”',
    wrong: {},
    no: '“He couldn’t think in that,” he says.',
    none: '“I’ll tell him you’re looking,” he says. “He’ll be glad somebody is.” I write it in the book.',
    reply: 'A card with one tiny footprint in ink: “He is thinking. Quill.”',
    card: true,
    clues: [{ q: 'I’ve lost a house', t: f => f.house }, { q: '“It used to,” he says. “We don’t do that.”', t: f => f.open }] },

  { id: 'edie', night: 5, name: 'Edie Marsh', want: 'watch',
    note: 'Watch. Doesn’t go.',
    coat: { slim: true, notie: true, style: 'overcoat', c: '#73324a', skin: '#dba988', scarf: '#e9e2d2', extra: ['flour'] },
    open: '“I’ve not come about anything valuable,” she says. “It’s a watch. It doesn’t go.”',
    asks: [
      { q: 'Is there any writing on it?', a: '“There is. They all put in for it, fourteen of them. The whole shift. I don’t suppose there was one could spare it.”' },
      { q: 'When did it stop?', a: '“When the bakery did. Ten past four. That’s when the first trays came out, every night for twenty-six years, and on the last night I looked down and it had stopped. I know. I wouldn’t believe it either. I’ve never had it mended.”' },
      { q: 'Where did you take it off?', a: '“To wash my hands. You always took it off to wash your hands. You’d never get the flour out.”' }],
    right: 'She does the strap up by feel, without looking, on the inside of a very thin wrist. Then she looks. “Ten past four,” she says. “Plenty of time.”',
    wrong: {},
    no: '“That’s very nice,” she says. “But I’d not get it round my wrist.”',
    none: '“Ah, well,” she says. “It was never going to be on time.” I write it in the book.',
    noneGone: 'I have to tell her. I tell her all of it: the good coat, the odd button, the strap I saw was too short. She pats the counter, about where my hand would be. “He’ll look down at it one day,” she says, “and it’ll be ten past four.” I write it in the book anyway.',
    reply: 'A paper bag with two buns in it, still warm. “Ten past four. E.”',
    postGift: 'buns',
    card: true,
    clues: [{ q: 'It’s a watch', t: f => f.kind === 'watch' }, { q: 'It doesn’t go', t: f => f.running === false }, { q: 'Ten past four', t: f => f.stopped === 'ten past four' }] },

  /* ---------------- night 6 ---------------- */
  { id: 'bray', night: 6, name: 'Mr Bray', want: 'queenFelt',
    note: 'White queen, tall. Worn thin on one side.',
    coat: { style: 'mac', c: '#8f8574', skin: '#e7b999', scarf: '#46617a' },
    open: '“White queen,” he says. “Out of a chess set. I had her in my pocket on Friday, for company, and I sat down on platform 2.”',
    asks: [
      { q: 'You carry a chess queen about?', a: '“There’s a fellow I play on the train, on his little set. Then every night I go home and lay it all out on my dad’s big board, and try to see what he’s up to.”' },
      { q: 'What’s she like?', a: '“Tall. Gone thin underneath, on the one side. My dad was a slider. He never picked a piece up in his life.”' },
      { q: 'Who’s winning?', a: '“I was,” he says. “He was a queen down. There was a sugar lump. I felt terrible.”' }],
    right: 'He rubs the thin place with his thumb, the way his dad must have. “I’ve got him in seventeen moves,” he tells me. “Or he’s got me. I don’t even know the man’s name.” I do, but it doesn’t seem my place.',
    wrong: { queenPeg: '“That’s his!” he says, delighted. “That’s his, she’s off the train. No, no. You give her to him. It has to be fair.”' },
    no: '“He’d wonder what I was up to, with one of those,” he says.',
    none: '“Then I’m on the sugar as well,” he says. I write it in the book.',
    reply: 'A card: “She’s on the board. Sixteen moves. Bray.”',
    card: true,
    clues: [{ q: 'White queen', t: f => f.kind === 'chess queen' && f.white }, { q: 'Gone thin underneath, on the one side', t: f => f.worn && f.kind === 'chess queen' }] },

  { id: 'vance', night: 6, name: 'A woman holding the counter', want: 'umbGreen', kindNo: true,
    coat: { notie: true, style: 'overcoat', c: '#d6d0c2', skin: '#ecc5a8', scarf: '#9a9a94', grip: true },
    open: '“I’m only asking,” she says. “Is there a green umbrella? Short, with a gold band.” She has hold of the edge of the counter. “You can say no.”',
    asks: [
      { q: 'When did you lose it?', a: '“I didn’t lose it. I put it down. On the 21.14, Monday of last week. And then I got off, and I thought: well, there.”' },
      { q: 'Was it a present?', a: '“So I’d have something nice. And I was to think about that, he said, every time it rained.”' },
      { q: 'Do you want it back?', a: '“It’s a perfectly good umbrella,” she says.' }],
    right: '“Oh,” she says. “Yes. That’s the one.” She thanks me. She is very polite. She carries it away from her side, the way you’d carry somebody else’s coat.',
    wrong: {},
    no: '“No,” she says. “Thank you.” She hasn’t let go of the counter.',
    none: '“No,” I say. “Nothing like that has come in.” It’s on the shelf behind me. She can see it from there. “No,” she says. And then she lets go of the counter. It is sleeting outside and she goes out into it with nothing over her head, and she doesn’t hurry.',
    clues: [{ q: 'a green umbrella', t: f => f.kind === 'umbrella' && f.green }, { q: 'with a gold band', t: f => f.goldBand }] },

  { id: 'driver', night: 6, name: 'A man in railway uniform', want: 'notebook',
    note: 'Notebook, small. Herons.',
    coat: { style: 'uniform', c: '#27303f', skin: '#d29b78', extra: ['soot'] },
    open: '“Notebook,” he says. “Small. It’s not work.”',
    asks: [
      { q: 'What’s in it?', a: '“Observations.” He leans in and lowers his voice. “Herons, mainly.”' },
      { q: 'Where were you sitting?', a: '“At the front,” he says. He seems to find this very funny.' },
      { q: 'Do you write in it the whole way?', a: '“I should hope not,” he says. “There’s four hundred people behind me.”' }],
    right: 'He writes something in it there and then. I read it upside down: 21.40, hatch, one, seems settled. “There’s an owl at Quarry Road signal,” he says. “I’ll give her your regards.” An hour later, a long way up the line, something whistles twice for no reason.',
    wrong: { bookTides: '“I just drive past it,” he says. “I don’t need to know how it works.”' },
    no: '“Can’t write on that,” he says.',
    none: '“She’ll have to go uncounted, then,” he says. He doesn’t say who. I write it in the book.',
    reply: 'A page torn from a notebook: “22.31, Quarry Road signal, owl. Counted.”',
    clues: [{ q: '“Notebook,” he says', t: f => f.kind === 'book' && !f.library }, { q: 'Herons, mainly', t: f => f.birds }] },

  { id: 'scarf', night: 6, name: 'A woman in a green headscarf', want: 'lens', drawing: true,
    note: 'Something round, with a handle. Makes ants bigger.',
    coat: { notie: true, style: 'overcoat', c: '#94603c', skin: '#cf9a76', headscarf: '#2f7d5b' },
    open: 'She says something, warmly, in a language I haven’t got. I say something back in one she hasn’t. We nod. Then she takes a form off the counter, turns it over, and draws.',
    asks: [
      { q: 'Look at the drawing', a: 'An ant. Then a round thing with a handle. Then the same ant, enormous. She is good at ants.', drawing: true },
      { q: 'Hold my hands apart: how big?', a: 'She moves my hands closer together, until they’re about a saucer’s width apart, and pats them, as if to say, stay.' },
      { q: 'Point at the timetable', a: 'She runs a finger down the Hill line and stops at the 20.05. Then she looks very closely at something on her own sleeve, and is delighted by it.' }],
    right: 'She looks at my sleeve through it, and at the pencil, and then, one huge brown eye, at me. She says a word. I say it back, badly. She laughs, and writes it on the form under the ants. I’ve pinned it up by the heater. I have no idea what it says.',
    wrong: { mirror: 'She looks in it and straightens her scarf, to be polite. Then she shakes her head and taps the ant. The big ant.' },
    no: 'She laughs, and shakes her head, and adds a second, larger ant to the drawing in case I missed it.',
    none: 'I shake my head. She looks at me, and at the drawing, and pats my hand as though I’m the one who’s lost something. She writes an address in the book, in letters like small gates.',
    reply: 'A drawing of an ant, extremely large, wearing a crown.',
    card: true,
    notMine: 'The ant has been drawn on the paper again, larger.',
    clues: [{ q: 'a round thing with a handle', t: f => f.roundHandled }, { q: 'the same ant, enormous', t: f => f.enlarges }] },

  { id: 'agnes', night: 6, name: 'A woman with ink on her hand', real: 'Agnes Orme', want: 'flask', face: true,
    note: 'Flask, dented.',
    coat: { style: 'cardigan', c: '#7c8c99', skin: '#e5b898', face: true },
    open: 'The hands come first: small, with ink on the right one. Then she does what nobody does, and bends down, and looks in. “So you’re who they got,” she says.',
    asks: [
      { q: 'Are you Agnes Orme?', a: '“I was, for thirty-one years. I’ve finished now.” But she’s looking past me at the shelves, and her lips are moving. She’s counting. “They look well,” she says.' },
      { q: 'Have you lost something?', a: '“I don’t lose things. I left it. It fell off that heater in 1962 and it’s got a dent in it to prove it, and it’s kept tea hot for sixteen hours ever since. Before that it couldn’t do ten.”' },
      { q: 'Ask about the tin on the top shelf', a: '“Is it still there?” she says. “Good.” She doesn’t look at it. “I had the lid off that every spring, to let the air in. I always thought they’d come. Nineteen years.” Now she’s looking at me. “They’d be about your age.”' }],
    tell: { q: 'Say: I had a front tooth out', a: 'I say it to the counter, more or less. “I had a front tooth out.” She doesn’t say anything. After a moment she puts her hand through the hatch, flat, with the palm up. I don’t know what it’s for, so I put mine on it. “You took your time,” says Agnes Orme.' },
    right: 'She shakes it next to her ear. “There’s still tea in that,” she says, with respect. She does her cardigan up to go. “They’ll have told you this job is about the things,” she says, and then she straightens up, and she’s only a cardigan and a pair of hands again, and then she isn’t there.',
    wrong: { tin: '“No,” she says. “That’s not mine. I only minded it.”' },
    no: '“That’s not mine,” she says. “And it wants dusting.”',
    none: '“Is it not?” says Agnes. She looks at the shelf behind me, at the exact spot, for exactly long enough. “Have another look,” she says. “When I’ve gone.” She writes the entry in the book herself.',
    reply: 'A card in a hand I know: “Flask received. Tea still warm. You see? A.O.”',
    clues: [{ q: 'it’s got a dent in it', t: f => f.dent }, { q: 'kept tea hot', t: f => f.kind === 'flask' }] },

  /* ---------------- night 7 ---------------- */
  { id: 'penhale', night: 7, name: 'Mr Tranter', want: 'toyRabbit',
    note: 'Rabbit, brand new.',
    coat: { style: 'overcoat', c: '#66532f', skin: '#dba280', scarf: '#e7c65a' },
    open: '“I had a rabbit,” he says. “I took it to the Infirmary, and I came home a grandfather, and I hadn’t got it.”',
    asks: [
      { q: 'What’s it like?', a: '“It isn’t like anything yet. It’s brand new. That’s the whole point of it. It’s not been anybody’s.”' },
      { q: 'Where did you have it last?', a: '“I sat down on the platform on Sunday, and I told some people. I told quite a lot of people. I think I showed them the rabbit.”' },
      { q: 'What have they called the baby?', a: '“They haven’t. She’s been here three days and nobody can agree. My wife says, give her a chance to settle in.”' }],
    right: 'He takes the tissue paper off its eye with one fingernail, very carefully. “There,” he tells it. “Have a good look. You’re going to get into a terrible state.”',
    wrong: { toyWorn: 'He holds it with great respect. “This one’s done its work,” he says.' },
    no: '“That’s a bit old for her,” he says.',
    none: '“I’ll get her another,” he says, “and I’ll not put it down.” I write it in the book.',
    reply: 'A card with a stork on it: “Rabbit arrived. Baby still called Baby. Tranter.”',
    clues: [{ q: 'I had a rabbit', t: f => f.kind === 'toy' && f.rabbit }, { q: 'It’s brand new', t: f => f.unused }] },

  { id: 'dolly', night: 7, name: 'Desmond Vane', want: 'mirror',
    note: 'Hand mirror, silver, cracked.',
    coat: { style: 'panto', c: '#b0476e', fur: '#e9d9c8', skin: '#e0ab8a', extra: ['rings'] },
    open: '“I have nine minutes,” says a very deep voice, “and I am wearing a bustle.” The nails are half painted. “Hand mirror. Silver back. I am an Ugly Sister, and I cannot do it by feel.”',
    asks: [
      { q: 'Is it damaged at all?', a: '“It is cracked, and I’ll thank you not to suck your teeth. I’ve served six years and nine months for that mirror. I’m out in March.”' },
      { q: 'Wouldn’t a new one be easier?', a: '“And risk starting again?” he says. “At my age?”' },
      { q: 'Which train were you on?', a: '“Monday. The quarter past nine, up from Morrow, with a horse’s head on my knee. We’d played to eleven people and a dog. The dog laughed.”' }],
    right: '“Hello, you old horrors,” he says, to both halves. Then he turns it over, takes a pin out of somewhere I don’t enquire into, and scratches one more mark on the back, for December. “Three to go,” he says, and sweeps out. The bustle takes a moment longer.',
    wrong: { lens: 'He looks into it and screams, quite musically. “No, dear. I know there’s a lot of it.”' },
    no: '“I can’t see my face in that,” he says. “Which is a mercy, but it isn’t a help.”',
    none: '“Then I shall do it in a teaspoon,” he says, “as I did in the war.” I write it in the book.',
    reply: 'A signed photograph of an Ugly Sister: “Three to go! D.V.”',
    clues: [{ q: 'Hand mirror. Silver back', t: f => f.kind === 'mirror' }, { q: 'It is cracked', t: f => f.cracked }] },

  { id: 'ruth', night: 7, name: 'Ruth', want: 'gloFur',
    note: 'A man’s glove. Bus ticket inside.',
    coat: { notie: true, style: 'duffel', c: '#a8a35a', skin: '#8a5a3f', scarf: '#7a3f56' },
    open: '“I’m looking for a man’s glove,” she says. “I should say straight away that it isn’t mine, and I don’t know whose it is.”',
    asks: [
      { q: 'How did you come to have it?', a: '“I was waiting for a bus and it was bitter, and there was a man with gloves, and I hadn’t any. So he gave me the left one. And we each put the other hand in a pocket. Forty minutes, that bus.”' },
      { q: 'What did you talk about?', a: '“Soup,” she says.' },
      { q: 'Why do you want it back?', a: '“Because he wrote his number on my bus ticket, and I put it where I’d be certain not to lose it.”' }],
    right: 'She finds the ticket and reads it, and then she reads the clock. “Is this too late to ring somebody?” Not tonight, I say. There’s a telephone box across the hall. I can’t hear a word, but I can see the glove through the glass, going up and down and round. She talks with her hands.',
    wrong: { gloRing: 'She feels in the palm, and then in the fingers, and stops. “Oh,” she says. “Oh, no. Somebody’s in trouble.”' },
    no: '“It had fingers,” she says.',
    none: '“No,” she says. “Well. It was a very nice forty minutes.” I write it in the book.',
    reply: 'A card: “I rang. He said, is that you? R.”',
    clues: [{ q: 'a man’s glove', t: f => f.kind === 'glove' }, { q: 'wrote his number on my bus ticket', t: f => f.ticket }] },

  { id: 'nurse', night: 7, name: 'A nurse', clock: [22, 32], want: 'umbGreen', ifPresent: true,
    coat: { notie: true, style: 'cape', c: '#1f3a5f', skin: '#7a4c35', lining: '#b5382f', extra: ['wet'] },
    open: '“I’ve not lost anything,” she says. “I’m sorry. It’s only that it’s coming down like stairs out there, and I’m on at the Infirmary in twenty minutes, and the next train isn’t for thirty. I don’t suppose anybody’s left you something they didn’t want?”',
    asks: [
      { q: 'What would help?', a: '“Anything with a handle,” she says, “that goes up.”' },
      { q: 'Everything here belongs to somebody', a: '“Yes,” she says. “Of course. Sorry. I had to ask.” She starts to do up her cape.' },
      { q: 'You’re working at midnight?', a: '“Someone’s got to be there when they’re born,” she says. “There’s always one that wants to be first.”' }],
    right: 'She reads the band. Then she gets a roll of white tape out of her pocket, tears a bit off with her teeth, and sticks it over the words, all the way round. “There,” she says. “Now it’s just an umbrella.” It goes up with a bang like a cork.',
    wrong: { umbDuck: '“He’s got a name in your book,” she says, reading it upside down. “I couldn’t.”', umbStars: '“There’s a name in your book for that one,” she says, reading it upside down. “I couldn’t.”' },
    no: '“That doesn’t go up,” she says.',
    none: '“No,” she says. “Never mind. I’m washable.” I give her the newspaper I’ve been sitting on, and she goes off under the football results.',
    clues: [{ q: 'that goes up', t: f => f.kind === 'umbrella' }, { q: 'something they didn’t want', t: f => f.goldBand }] },

  { id: 'trumpet', night: 7, name: 'A man in a dinner jacket', want: 'mouthpiece',
    coat: { style: 'dinner', c: '#17181c', skin: '#5d3a28' },
    open: '“I’m on at midnight,” he says. “In the square. Just me. They’ve put up a little stage. And I’ve got the trumpet, and I haven’t got the bit that makes it a trumpet.”',
    asks: [
      { q: 'What does it look like?', a: '“Like an egg cup,” he says, “for a sparrow.”' },
      { q: 'Couldn’t you borrow one?', a: '“Could you borrow someone’s teeth?” he says, and I think of Mr Amory.' },
      { q: 'What happens without it?', a: '“Then it’s plumbing.”' }],
    right: 'He puts it straight to his lips, no trumpet, only that, and blows. It makes a rude little buzz, like a wasp in a tin. “That’s the note,” he says, and runs.',
    wrong: {},
    no: '“I can’t get a tune out of that,” he says. “I’ll be honest, I did think about it.”',
    none: '“Then I’ll have to sing it,” he says, and stands there for a moment, considering what he has just said.',
    clues: [{ q: 'the bit that makes it a trumpet', t: f => f.trumpet }, { q: 'Like an egg cup', t: f => f.eggcup }] }
];

/* sky: what is falling past the window, which has to agree with what people say about it */
const NIGHTS = [
  { day: 'Thursday 25 December', sky: 'snow', text: [
    'There are no trains on Christmas Day, which is why they started me on it. Nothing to go wrong, said the man on the telephone. On the first of January the railway is shutting this office, and whatever is still on the shelves goes in a van to Central, where it will be given a number and never seen again. So that’s the job. Seven nights. Give people their things.',
    'The hatch is lower than I remember hatches being. When somebody stands at it, all I get is a coat and a pair of hands. Only children have faces.'] },
  { day: 'Friday 26 December', sky: 'snow', text: [
    'I found the light switch in the dark, first go. Trains again tonight. Mr Pike, who does the days, has brought in three new things and has no opinion of them.',
    'The short tags are his. The others, the good ones, are in the hand of Agnes Orme, who did nights here for thirty-one years and finished on Christmas Eve. I’ve started reading them like post.'] },
  { day: 'Saturday 27 December', sky: 'sleet', text: [
    'It has been trying to snow since four o’clock. Mr Pike has left a hat on the counter.',
    'Somebody in the book wanted a hat. If a thing turns up after its owner has gone, I can pick it up and send it on to anyone whose name is in the book. There’s string for it, and brown paper, and the guards drop them off on the way. She thought of everything.'] },
  { day: 'Sunday 28 December', sky: 'snow', text: [
    'No late train from the coast on a Sunday. The heater has two settings, off and smell. A suitcase has come in that looks exactly like the other suitcase, and Mr Pike has put them side by side, I think as a joke. I hadn’t known he made them.'] },
  { day: 'Monday 29 December', sky: 'snow', text: [
    'A man came to measure the hatch for boarding up. He asked did I want it painted white or cream. I said, what do people usually have? He said people don’t usually.',
    'After he’d gone I stood at it for a while, on the inside, with my hands on the wood. There’s a dip worn in the counter on the other side. You can feel it if you reach through.'] },
  { day: 'Tuesday 30 December', sky: 'sleet', text: [
    'There’s a bit of wall behind the shelves I hadn’t looked at. Somebody painted it that green a long time ago, and there’s a paler square where a picture used to be, a ship I think. I don’t know why I think that.'] },
  { day: 'Wednesday 31 December', sky: 'rain', text: [
    'The van is booked for eight in the morning. Mr Pike has shaken my hand and gone home. He has left me a mince pie with a tag on it. The tag says: Wed. Pie. Yours.'] }
];

/* shown under the first visitor, where they are of some use */
const NOTES = [
  'Ask them things. Then try the shelves. Pick a thing up, look at it properly, and read its tag.',
  'When you’re sure, hand it over. If what they want isn’t here, say so.'
];

const RETURNED_WATCH = 'There is an envelope in the letter box, no stamp, no name. Inside is a gold watch. On the envelope, in capitals, pressed hard: IT DOESN’T EVEN GO.';

const TIN_NIGHTS = {
  1: 'I don’t need to read the tag. I read it anyway.',
  2: 'I’ve dusted it. That’s all I’ve done.',
  3: 'Still there.',
  4: 'Nobody has asked about it. Nobody is going to.',
  5: 'I got as far as putting my hand on the lid.',
  6: 'If she comes, I could ask her about it.',
  7: 'As long as it takes, it says.'
};
const TIN_AFTER = 'She’s been, and it’s still here.';

const FINALE = {
  empty: 'Twenty to twelve. There’s nobody at the hatch. There is one thing left on the shelves.',
  some: 'Twenty to twelve. There’s nobody at the hatch. There’s what’s left for the van. And there’s the tin.',
  go: { label: 'Take the tin round to the other side',
    text: [
      'I put the tin on the counter. Then I do what I’ve watched people do all week. I go out through the side door, and across the hall, and I stand at the hatch.',
      'It isn’t low at all from this side. It’s exactly where it always was. My hands go in the dip.',
      '“I’ve come for a tin,” I say.',
      'The knot takes me a while. I’d tied it twice, to be sure.',
      'A shaving brush. A pair of cufflinks shaped like trout. A betting slip for a horse called Patience, which lost. They were clearing the house on the Saturday, and I was seven, and this was what I could reach.',
      'And on the top, because it was put in last, a piece of card, in a hand I’d know anywhere by now.'],
    card: 'Aired every spring. Moth had the lining. Knots put back as found. A.O.',
    after: 'I go back round and fill in the book, because that’s the rule. Item: one tin. Held: nineteen years. Claimed by. And I write my name.',
    book: 'Held nineteen years. Claimed by me.' },
  leave: { label: 'Leave it for the van',
    text: [
      'I put it by the door, for the van. I get as far as the light switch.',
      'As long as it takes, she’d told me. It turns out that isn’t tonight.',
      'So I go back, and turn the tag over, and write on the other side: STILL NOT LOST. HOLD. And my initials, which I wouldn’t give her nineteen years ago.',
      'At eight I’ll sit it up in the front of the van, next to the driver, and I’ll tell him what she told me.'],
    card: null,
    after: 'There’s a line for it in the book. I fill in the date and leave the rest.',
    book: 'Wednesday 31 December.' }, /* the date, and the rest left, as she says */
  trumpetYes: 'At midnight I turn off the heater. It’s quiet enough to hear the square. One trumpet, on its own, a little flat with the cold. He holds the last note longer than he needs to. I think he’s just glad to have it.',
  trumpetNo: 'At midnight I turn off the heater. It’s quiet enough to hear the square. One man, on his own, singing it. He isn’t very good. Then you can hear the rest of them start to join in.',
  end: 'Then I put the light out, and find the door in the dark, first go.'
};

/* what people leave behind, on the windowsill, in the order it could come */
const GIFTS = {
  crab: { name: 'A crab', look: 'From Bett Sorley. It’s cooked. I checked, after a while. I’ve faced it towards the coast.' },
  sugar: { name: 'A sugar lump', look: 'From Mr Adeyemi. It was a white queen for one evening. It lost, but it stood where it was put.' },
  pencil: { name: 'A pencil', look: 'Miss Pruett’s, swapped for mine. It has been arguing about the sea for eleven years, and it needs sharpening.' },
  stone: { name: 'A stone', look: 'From Dr Moreau. Number fourteen. I’m not to tell anyone it looks like number fifteen.' },
  flake: { name: 'A paper snowflake', look: 'From Wren and Tom. It’s the kind that keeps.' },
  wool: { name: 'A twist of wool', look: 'Nan Fell left it behind without noticing. It smells of weather.' },
  buns: { name: 'A paper bag', look: 'From Edie Marsh. There were two buns in it. There’s one now.' },
  pie: { name: 'A mince pie', look: 'From Mr Pike. He has tied a tag on it, with string. On a pie.', tag: { by: 'P', text: 'Wed. Pie. Yours.' } }
};

const api = { TIMETABLE, ITEMS, VISITORS, NIGHTS, NOTES, RETURNED_WATCH, TIN_NIGHTS, TIN_AFTER, FINALE, GIFTS };
root.LostStory = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
