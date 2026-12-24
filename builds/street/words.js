/* Names, and everything that is written on parcels. All of it made up. */
(function (root) {
'use strict';
const FIRST = 'Odile Tomasz Ines Bertil Wanda Pim Leocadia Rufus Noor Ambrose Yuki Dorothea Casimir Ottoline Femi Ludo Marguerite Anselm Priya Gustav Zelda Hamish Imogen Radek Safiya Percival Tove Lorenzo Aoife Barnaby Mireille Osric Kwame Hedda Ignatius Saoirse Emeka Philippa Jasper Xenia Ulla Fergus Beatriz Linus Olwen Mateus Rosalind Cyril Amara Eberhard'.split(' ');
const LAST = 'Marsh Ferro Toll Quist Okoro Achterberg Finch Dahl Castellan Tull Hollis Plum Wójcik Sparrow Adeyemi Vane Delacroix Pike Raman Holm Crumb MacNab Thistle Novak Haddad Buttle Lindgren Ricci Doyle Underhill Fontaine Webb Mensah Brandt Loom Kerrigan Obi Larkspur Moss Petrova Nygård Bell Salgado Frost Gwynne Pereira Tansy Wick Diallo Kessler'.split(' ');
/* what someone is known for: inside = what is in the parcel, look = what to look for, seen = how it is described */
const SIGNS = {
  cello: { inside: 'a set of cello strings', look: 'somebody playing the cello', seen: 'plays the cello', noise: 'The cello upstairs is lovely, but not every night.', gift: 'a small tin of rosin', thanks: 'The new strings sound like honey. Listen tonight.' },
  trumpet: { inside: 'oil for a trumpet', look: 'somebody playing the trumpet', seen: 'plays the trumpet', noise: 'The trumpet upstairs has learned one tune.', gift: 'a tin whistle', thanks: 'Much smoother now. I hope you like marches.' },
  piano: { inside: 'a cushion for a piano stool', look: 'somebody at the piano', seen: 'plays the piano', noise: 'The piano upstairs always stops one note too soon.', gift: 'a music box', thanks: 'I can play twice as long with this. Sorry, everyone.' },
  paint: { inside: 'six tubes of oil paint', look: 'somebody painting at an easel', seen: 'paints at an easel', gift: 'a small painting of your window', thanks: 'At last, the right blue. I have painted your window with it.' },
  cook: { inside: 'a very large soup ladle', look: 'somebody stirring a big pot', seen: 'stirs a big pot', gift: 'a jar of plum jam', thanks: 'There is always enough soup here for one more. That means you.' },
  dance: { inside: 'a record of tangos', look: 'somebody dancing', seen: 'dances', noise: 'Somebody upstairs is dancing again.', gift: 'a paper fan', thanks: 'I danced to it four times before breakfast.' },
  knit: { inside: 'nine balls of wool', look: 'somebody knitting', seen: 'knits', gift: 'a hat for an egg', thanks: 'Nine! I shall start with something for you.' },
  sew: { inside: 'bobbins for a sewing machine', look: 'somebody at a sewing machine', seen: 'sews at a machine', noise: 'The sewing machine upstairs sounds like a small train.', gift: 'a pincushion like a tomato', thanks: 'Now the wedding dress will be ready after all.' },
  stars: { inside: 'a map of the Moon', look: 'somebody with a telescope', seen: 'looks through a telescope', gift: 'a glass star', thanks: 'Clear skies tonight. You may borrow the telescope.' },
  type: { inside: 'ribbon for a typewriter', look: 'somebody at a typewriter', seen: 'types at a typewriter', gift: 'a book with your name in it', thanks: 'Chapter nine can go on. You are in it.' },
  iron: { inside: 'a cover for an ironing board', look: 'somebody ironing', seen: 'irons shirts', gift: 'a very flat handkerchief', thanks: 'Thirty shirts, and not one crease.' },
  bike: { inside: 'a saddle for an exercise bicycle', look: 'somebody on an exercise bicycle', seen: 'rides an exercise bicycle', gift: 'a bicycle bell', thanks: 'I have already ridden as far as the sea on it.' },
  juggle: { inside: 'three juggling balls', look: 'somebody juggling', seen: 'juggles', gift: 'a spare juggling ball', thanks: 'The old ones went out of the window. Look up when you walk past.' },
  plants: { inside: 'a brass watering can', look: 'somebody watering plants', seen: 'waters the plants', gift: 'a cutting in a pot', thanks: 'The fern says thank you too.' },
  ship: { inside: 'very small sails', look: 'somebody building a model ship', seen: 'builds a model ship', gift: 'a ship in a bottle', thanks: 'She sails on Friday. All the way round the table.' },
  jigsaw: { inside: 'a jigsaw puzzle, two thousand pieces, all sky', look: 'somebody doing a jigsaw puzzle', seen: 'does a jigsaw puzzle', gift: 'one odd piece of sky', thanks: 'Found the first corner. See you in March.' },
  upside: { inside: 'a book called Standing on Your Head', look: 'somebody standing on their head', seen: 'stands on their head', gift: 'an hourglass', thanks: 'Everything looks better this way up.' },
  baby: { inside: 'a rattle, and forty nappies', look: 'somebody rocking a baby', seen: 'rocks a baby', gift: 'a very small sock', thanks: 'You came at the right moment. Somebody here smiled at the rattle.' },
};
const PETS = { cat: ['twelve tins of cat food', 'a cat'], dog: ['a new lead for the dog', 'a dog'], bird: ['seed for a bird', 'a bird in a cage'], fish: ['food for goldfish', 'a fish bowl'] };
const NUM = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'], hour = t => { const m = 18 * 60 + t, h = Math.floor(m / 60) % 12; return m % 60 ? 'half past ' + NUM[h] : NUM[h]; };
const pickOne = (r, l) => l[Math.floor(r() * l.length)];
/* does this clue say what is inside the parcel? */
const inside = c => ['sign', 'music', 'pet', 'above', 'dogup', 'baby'].includes(c.kind);
/* one clue as words on a parcel. Guests come home from a supper too, so whoever writes about coming home says that it is from work. */
function say(c, r, names) {
  const y = c.ok ? names[c.who] : '', p = (...l) => pickOne(r, l);
  switch (c.kind) {
    case 'sign': return `Inside: ${SIGNS[c.sign].inside}.`;
    case 'music': return 'Inside: sheet music.';
    case 'pet': return `Inside: ${PETS[c.pet][0]}.`;
    case 'late': return p(`I am never home before ${hour(c.at)}.`, `Please ring after ${hour(c.at)}. I am at work until then.`);
    case 'early': return p(`I am in bed by ${hour(c.at)}, so please do not ring later than that.`, `Lights out by ${hour(c.at)}. I get up with the birds.`);
    case 'up': return p('Ring as late as you like. My light is still on at midnight.', 'I am still up at midnight.');
    case 'first': return p('I am always the first on my floor to go to bed.', 'Mine is the first light on my floor to go out for the night.');
    case 'last': return p('I am always the last on my floor to go to bed.', 'Everyone else on my floor is asleep before me.');
    case 'latest': return p('Everyone else on my floor is home from work before me.', 'I am the last on my floor to come home from work.');
    case 'top': return p('Top floor. Sorry about the stairs.', 'It is a long way up. I live on the top floor.');
    case 'bottom': return p('Bottom floor, so no stairs at all.', 'I live on the bottom floor. I hear everyone come in.');
    case 'lamp': return p('The street lamp shines on my side of the house.', 'I live on the side by the street lamp.');
    case 'tree': return p('I live on the side by the tree.', 'My side of the house has the tree. Mind the pigeons.');
    case 'above': return `Inside: earplugs. ${SIGNS[c.sign].noise}`;
    case 'dogup': return 'Inside: earplugs. The dog upstairs dreams out loud.';
    case 'baby': return 'Inside: soft slippers. I do not want to wake the baby downstairs.';
    case 'below': return p(`If I am out, leave it with ${y}, right below me.`, `${y} lives right below me and never complains.`);
    case 'over': return p(`If I am out, leave it with ${y}, right above me.`, `${y} lives right above me.`);
    case 'next': return p(`If I am out, leave it next door with ${y}.`, `${y} next door will take it if I am out.`);
    case 'floor': return `${y} and I live on the same floor.`;
    case 'guest': return p(`I am having supper at ${y}’s tonight.`, `Tonight I am at ${y}’s for supper.`);
    case 'host': return p(`${y} is coming to my place for supper tonight.`, `I have ${y} here for supper tonight.`);
    case 'call': return p(`${y} and I telephone each other every evening.`, `Do not ring while I am on the telephone with ${y}.`);
    case 'show': return p(`${y} and I watch the same programme every evening, each at home.`, `${y} and I never miss the same programme on television.`);
    case 'miss': return p(`${y} has always gone to bed before I get home from work.`, `When I come home from work, ${y} is already asleep.`);
  }
}
/* the same clue as advice: what to look for */
function look(c, names, me) {
  const y = c.ok ? names[c.who] : '';
  switch (c.kind) {
    case 'sign': return `Look for ${SIGNS[c.sign].look}.`; case 'music': return 'Look for anybody who plays an instrument.'; case 'pet': return `Look for ${PETS[c.pet][1]}.`;
    case 'late': return `Look for a window that stays dark until after ${hour(c.at)}.`; case 'early': return `Look for a light that goes out for the night before ${hour(c.at)}.`; case 'up': return 'Move the clock all the way to midnight and see whose light is still on.';
    case 'first': return 'On each floor, look for the first light to go out for the night.'; case 'last': return 'On each floor, look for the last light to go out.'; case 'latest': return 'On each floor, look for the last window to light up. Somebody who comes back from a supper was home before.';
    case 'top': return 'It has to be on the top floor.'; case 'bottom': return 'It has to be on the bottom floor.'; case 'lamp': return 'It has to be on the left, by the street lamp.'; case 'tree': return 'It has to be on the right, by the tree.';
    case 'above': return `Look for ${SIGNS[c.sign].look}, then look one floor down.`; case 'dogup': return 'Look for a dog, then look one floor down.'; case 'baby': return 'Look for somebody rocking a baby, then look one floor up.';
    case 'below': return `${y} lives right below ${me}.`; case 'over': return `${y} lives right above ${me}.`; case 'next': return `${y} lives next door to ${me}, on the same floor.`; case 'floor': return `${y} lives on the same floor as ${me}.`;
    case 'guest': return `Look for a light that goes out just as a guest sits down behind another window. The guest is ${me}, and ${y} is at home.`; case 'host': return `Look for a window with a guest at supper. The guest is ${y}, whose own light goes out meanwhile.`;
    case 'call': return 'Look for two people on the telephone at the same time.'; case 'show': return 'Look for two rooms that turn blue from the television at the same time.'; case 'miss': return `${me}’s light comes on only after ${y}’s has gone out for the night.`;
  }
}
/* what the words on tonight's parcels mean, to read again at any time */
function rules(kinds) {
  const has = (...l) => l.some(k => kinds.includes(k)), out = ['Drag the moon to move the clock. Tap a window to go up close.'];
  if (has('late', 'early', 'up', 'first', 'last', 'latest', 'miss', 'guest', 'host')) out.push('A dark window: nobody is in, or somebody is asleep.');
  if (has('below', 'over', 'above', 'dogup', 'baby')) out.push('“Right above” and “upstairs”: the window straight above. “Right below” and “downstairs”: the window straight below.');
  if (has('next')) out.push('“Next door”: the window beside, on the same floor.');
  if (has('guest', 'host')) out.push('A guest’s own window is dark during supper. You know guests by their clothes and hair.');
  if (has('call')) out.push('Two people who telephone each other pick up at the same moment.');
  if (has('show')) out.push('Two people who watch the same programme start at the same moment.');
  return out;
}
const FILLERS = { eat: 'eats supper', tea: 'drinks tea', sit: 'sits in an armchair', sweep: 'sweeps the floor', window: 'looks out of the window', pace: 'walks up and down', phone: 'is on the telephone', tv: 'watches television', dark: 'dark' };
const seen = d => d.startsWith('supper') ? 'eats supper with a guest' : FILLERS[d] || SIGNS[d].seen;
/* what someone looks like, so that a guest can be recognised by ear as well as by eye */
const TOPS = { '#d8342c': 'red', '#2e7fb8': 'blue', '#f08a24': 'orange', '#2f8f55': 'green', '#9a2f6e': 'plum', '#eef0f2': 'white', '#5b5fc7': 'violet', '#f09ab4': 'pink', '#8f9a2e': 'olive', '#1fb0a8': 'turquoise', '#453a50': 'black', '#f3e25e': 'lemon' };
const CUTS = { bob: 'a bob', short: 'short hair', bun: 'a bun', curls: 'curls', long: 'long hair', bald: 'a bald head', tail: 'a ponytail', cap: 'a cap', beard: 'a beard', tuft: 'spiky hair' };
const wears = o => `${/^[aeiou]/.test(TOPS[o.top]) ? 'an' : 'a'} ${TOPS[o.top]} top and ${CUTS[o.cut]}`;
function names(r, n) { const a = FIRST.slice(), b = LAST.slice(), out = []; while (out.length < n) { const f = a.splice(Math.floor(r() * a.length), 1)[0], l = b.splice(Math.floor(r() * b.length), 1)[0]; if (out.some(x => x[0] === f[0])) continue; out.push(f + ' ' + l); } return out; }
const api = { SIGNS, PETS, FILLERS, TOPS, CUTS, say, look, rules, inside, seen, names, hour, wears };
root.StreetWords = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
