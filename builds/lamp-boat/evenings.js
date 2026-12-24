/* Ten evenings. Each one brings one new thing. An angle for the wind is where it comes from, in degrees as on a compass.
   go: the lamps, in order (any: in any order). way: a course that works, for the old keeper and for the test.
   says: what Ebba says, and when: a list of [moment, words]; a moment is 'start', 'lit:<lamp>', 'near:<lamp>', 'home', 'end', or a number of seconds since the last lamp. */
(function (root) {
'use strict';
const S = root.Sail || require('./sail.js'), W = root.World || require('./world.js');
const EVENINGS = [
  { id: 'steer', name: 'You steer', wind: 315, speed: 5.2, dusk: [0, .9], go: ['near'], hands: 'steer', fleet: 1, come: 'east',
    intro: 'I have kept these lamps for forty years. This week I show you how, and then the boat is yours. Tonight I hold the rope and you steer.',
    says: [['start', 'See the red and white lamp on the rock? Steer for it. Left and right, that is all.'], ['near:near', 'Come close by. I have a long pole.'], ['lit:near', 'There. Now a boat can see that rock in the dark. Take us home, to the lamp on the quay.'], ['near:home', 'I let the rope go, and she stops by herself.']],
    end: 'That is the whole job. You go out, you light it, you come home.' },
  { id: 'rope', name: 'You hold the rope', wind: 285, speed: 5.6, dusk: [.1, 1.1], go: ['near', 'steeple'], hands: 'rope', fleet: 2, come: 'east',
    intro: 'Tonight I steer and you hold the rope. It lets the sail out and pulls it in. The wind will come from a new side on every leg.',
    says: [['start', 'Let the rope out until the sail flaps. Then pull until it just stops. That is all there is to know about ropes.'], ['lit:near', 'Now we go north. Every time I turn, the rope is wrong again. Let out, pull in, look.'], ['lit:steeple', 'And home. The wind is on our other side now, and the sail goes over by itself.'], ['near:home', 'Let it all go. A sail that flaps is a brake.']],
    end: 'You felt it, did you not? When it is right she leans a little and goes quiet.' },
  { id: 'both', name: 'Both at once', wind: 5, speed: 5.8, dusk: [.1, 1.3], go: ['farm', 'near'], hands: 'both', fleet: 3, come: 'east',
    intro: 'Tonight you do both. I shall sit here and look at the gulls.',
    says: [['start', 'Farm Island, over there in the east. Steer first. Then see to the rope.'], ['lit:farm', 'They can come home by boat now, instead of waiting for the morning. Near Rock next.'], ['lit:near', 'And home. Let the rope out as we turn away from the wind.'], ['near:home', 'Let the rope go in good time. She needs four lengths to stop.']],
    end: 'You stopped looking at your hands. I saw it.' },
  { id: 'zigzag', name: 'Against the wind', wind: 52, speed: 6, dusk: [.2, 1.4], go: ['near', 'steeple'], hands: 'both', fleet: 4, come: 'east', aim: 'wind', way: { near: 35, steeple: 60 },
    intro: 'The wind comes straight from Near Rock tonight. No boat can sail straight into the wind. We shall zigzag.',
    says: [['start', 'Pull the rope well in and go as near to the wind as she will. When the sail flaps however hard you pull, you are too near.'], [22, 'Now turn, right through the wind and out on the other side. Steer hard and do not stop half way.'], ['lit:near', 'And again to the Steeple. Long legs are quicker than short ones.'], ['lit:steeple', 'Home is easy. The wind does it all.']],
    end: 'It is twice the way and three times the work. But you can get anywhere now.' },
  { id: 'behind', name: 'The wind behind you', wind: 136, speed: 6.4, dusk: [.3, 1.6], go: ['sheep', 'bird'], hands: 'both', fleet: 5, come: 'west',
    intro: 'Tonight the wind is behind us. It feels like no wind at all, and that is just when you must look out.',
    says: [['start', 'All the rope out. If the wind gets behind the sail, it flies across. Heads down when it does.'], ['lit:sheep', 'Bird Island now. The wind comes from the side again, so pull in.'], ['lit:bird', 'The gulls will not sleep now. Close to the wind all the way home.']],
    end: 'You ducked before I shouted. Good.' },
  { id: 'gusts', name: 'Dark water', wind: 20, speed: 8, gust: .95, dusk: [.2, 1.5], go: ['farm', 'steeple'], hands: 'both', fleet: 6, come: 'east', reef: true,
    intro: 'Gusts tonight. You can see them come: dark patches that run over the water.',
    says: [['start', 'When a dark patch reaches us she leans hard. Let the rope out a little, and she stands up again.'], [30, 'Too much for you? Fold the sail smaller. There is no shame in a small sail.'], ['lit:farm', 'The Steeple next. Watch the water, not the sail.'], ['lit:steeple', 'The wind behind us, and gusts. Hold your course and keep your head down.']],
    end: 'My hands hurt, and I did nothing. That is what it is to watch.' },
  { id: 'shadow', name: 'Behind the hill', wind: 315, speed: 6.4, gust: .2, dusk: [.3, 1.7], go: ['bird', 'sheep'], hands: 'both', fleet: 7, come: 'west', reef: true,
    intro: 'Both lamps stand behind a hill tonight, and behind a hill there is hardly any wind.',
    says: [['start', 'Where the water is smooth, there is no wind. Come in fast and glide the last bit.'], ['near:bird', 'Feel that? The hill has taken it. If she stops, row.'], ['lit:bird', 'Straight out again, to where the water is rough. Then to Sheep Island.'], ['lit:sheep', 'Home. I can smell somebody’s supper.']],
    end: 'I used to curse that hill. Now I think it only wants you to slow down.' },
  { id: 'stream', name: 'The stream', wind: 8, speed: 6.2, gust: .2, stream: 1.05, dusk: [.4, 1.8], go: ['sheep', 'west'], hands: 'both', fleet: 8, come: 'west', reef: true, via: { west: [[-116, 90], [-200, 54], [-310, 72]], home: [[-330, 30], [-150, 30]] },
    intro: 'Tonight we go through the Narrows, and there the sea itself runs like a river, from west to east.',
    says: [['start', 'Sheep Island first. That one you know.'], ['lit:sheep', 'Now the Narrows. The stream is against us, and it is strongest in the middle. Keep near the shore, where it is weak.'], ['lit:west', 'And back. Now it is our friend: ride the middle.']],
    end: 'Did you see the land go by? That was the sea, not us.' },
  { id: 'colours', name: 'Red and green', wind: 300, speed: 6, gust: .2, dusk: [1.7, 2.6], from: 'farm', go: ['teeth'], hands: 'both', fleet: 9, come: 'east', reef: true, burning: ['near', 'farm', 'steeple', 'bird', 'teeth', 'far', 'sheep', 'west'], via: { teeth: [[424, 20], [420, -180]], home: [[420, -170], [400, -20]] }, tend: 'The Teeth',
    intro: 'We slept at Farm Island, and it is dark. The lamp on the Teeth burns low and wants oil, and there are rocks all round it.',
    says: [['start', 'Go north until you see it well. That lamp has three colours. White means deep water.'], ['colour:1', 'Red: too far to the left. Come right until it is white.'], ['colour:2', 'Green: too far to the right. Come left until it is white.'], ['lit:teeth', 'Out by the same way, with the light behind you. Then home. Every lamp has its own rhythm, so you always know which one you see.']],
    end: 'I drew those colours myself, the winter after we lost a boat there. None since.' },
  { id: 'all', name: 'All the lamps', wind: 248, speed: 6, gust: .35, stream: -.7, dusk: [0, 2.7], go: ['near', 'farm', 'steeple', 'teeth', 'far', 'bird', 'west', 'sheep'], any: true, alone: true, hands: 'both', fleet: 12, come: 'west', reef: true, via: { teeth: [[424, -70], [420, -180]] },
    intro: 'My knee says I stay ashore tonight, and you do not need me. All eight lamps. Go round whichever way the wind likes best.',
    says: [],
    end: 'I counted them from the window. Eight. So I walked down and lit the ninth for you.' },
];
/* what Ebba notices: [what, words], said when it has been so for a while */
const NOTES = {
  flap: ['The sail is flapping. Pull the rope in.', 'Listen to it flap. Pull.'], tight: ['Too tight. Let the rope out until the sail just flaps, then pull a little.', 'She is held too tight. Let out.'], stuck: ['We point straight into the wind. Row her round.', 'Stuck in the wind. Take the oars.'], close: ['Too near the wind. Steer away from it a little.', 'She will not go nearer than this. Steer away.'],
  lean: ['Let the rope out! Out!', 'Rope! Let it out!'], over: ['Over we go. Hold on. She comes up again, she always has.', 'Wet again. No matter, she floats.'], ground: ['We are aground. Take the oars.', 'That was a stone. Row us off.'], swing: ['Heads down!', 'There goes the sail. Head down!'], fast: ['Too fast. Go round again, and let the rope go sooner.', 'We went by. Turn, and come back slowly.'], good: ['That is it. Leave it there.', 'Just so.', 'She likes that.'],
};
const NOTES_ALONE = { flap: 'The sail is flapping. Pull the rope in.', tight: 'Too tight. Let the rope out a little.', stuck: 'Stuck in the wind. Row her round.', close: 'Too near the wind. Steer away from it.', lean: 'Let the rope out!', over: 'Over she goes, and up again.', ground: 'Aground. Row.', swing: '', fast: 'Too fast. Come back slowly.', good: '' };
/* the ways the fishing boats come home */
const COME = { east: [[560, -40], [330, 80], [218, 205], [188, 280], [60, 322]], west: [[-20, -420], [150, -330], [165, -140], [30, 40], [-62, 214], [-22, 312]] };
const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'], windName = deg => COMPASS[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
const D = Math.PI / 180;
function own(seed) { /* an evening of any kind, always the same for the same number */ const r = i => S.hash(seed, i), wind = Math.round(r(1) * 72) * 5 % 360, k = r(2), speed = [5, 6.2, 7.4][k * 3 | 0], ids = W.LAMPS.filter(l => l.id !== 'home').map(l => [r(l.note + 20), l.id]).sort((a, b) => a[0] - b[0]).slice(0, 3).map(q => q[1]), gust = r(3) < .4 ? .6 : .15, along = Math.abs(Math.cos(wind * D)) < .75, stream = r(4) < .6 && !along ? (r(5) < .5 ? -.6 : .6) : 0; return { id: 'any', seed, name: 'Any evening', wind, speed, gust, stream, dusk: [r(6) * 1.2, 2.4], go: ids, any: true, alone: true, hands: 'both', fleet: 4 + (r(7) * 7 | 0), come: r(8) < .5 ? 'east' : 'west', reef: true, says: [], intro: `The wind comes from the ${windName(wind)} and it is ${['light', 'fresh', 'strong'][k * 3 | 0]}${gust > .4 ? ', with gusts' : ''}.${stream ? ` The stream in the Narrows runs ${stream > 0 ? 'east' : 'west'}.` : ''} Three lamps: ${ids.map(i => W.lamp(i).name).join(', ')}.`, end: '' }; }
const api = { own, EVENINGS, NOTES, NOTES_ALONE, COME, COMPASS, windName };
root.Evenings = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
