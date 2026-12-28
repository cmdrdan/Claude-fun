/* Words: some things are not for you, they are for somebody further along the road. One person says a thing, and you may say it to another, or keep it to yourself. Nothing is counted, and nothing is asked of you. */
(function (root) {
'use strict';
const { Game: G, Ui: U, Folk, People } = root, F = G.flags, { TALK, said } = Folk, all = (...l) => async s => { for (const x of l) await s(x); }, three = (...l) => async () => { for (const x of l) await People.chorus(x); };
/* each word is a row of steps: who, what you may say to them (none: they begin), what they say, and what you then carry. next: not before another day */
const WORDS = {
  smell: [
    { who: 'sib', when: () => F.charcoal && F.met && F.met.anna, run: all('Does Anna Smith still go up there in the mornings, to smell the fire?', 'I made that. The smell. You can tell her, if you like.'), carry: 'For Anna Smith: Sib made the smell of the fire.' },
    { who: 'anna', ask: 'Sib made that smell. The fire.', run: all('Did Sib. I thought that it was only what a fire smells of.', 'Nine days on a stool with one leg, so that I can stand up there of a morning and be foolish.', 'Well. Then it is not so very foolish.') },
    { who: 'sib', next: 1, run: all('Anna Smith was here. She stood by the mound, and breathed in, and went home.', 'Nobody has ever done that before. I stayed awake for it.') } ],
  slate: [
    { who: 'jory', run: all('There is a slate loose, up over the benches. I am no good on a ladder.', 'If you should be talking to the Thatchers. Only if it comes up.'), carry: 'For the Thatchers: Jory has a loose slate. Only if it comes up.' },
    { who: 'thatchers', ask: 'It has come up. Jory has a loose slate.', run: three(['A slate.', 'We do straw.', 'A slate is only straw that has given up.'], ['We could go and look at it.', 'We are good at looking at a roof.', 'Tomorrow, then.']) },
    { who: 'jory', next: 1, run: all('The three of them came, and stood in the churchyard, and we all looked at it.', 'Then one of them went up and pushed it straight, with a thumb. It took no longer than it takes to say.', 'They were up there until dark. I do not think that they wanted to come down.') } ],
  feet: [
    { who: 'midwife', run: all('That Errand. Feet first, and running. I had to hold on with both hands.', 'I said, this one is going somewhere. I do not believe that anybody has ever passed it on.'), carry: 'For Errand, from the Midwife: feet first, and going somewhere.' },
    { who: 'errand', ask: 'The Midwife says that you were born feet first.', run: all('Was I? That explains it.', 'Did she say where I was going?', 'Somewhere. Good. I have been there. I am going again after dinner.') },
    { who: 'midwife', next: 1, run: all('Errand ran past my gate, and ran back, and stood still. I had never seen it before. I thought that something was the matter.', 'It was a thank you, for having held on. And then there was only the dust.') } ],
  button: [
    { who: 'nell', when: () => said('t-hob') || said('hob1'), run: all('My good coat has wanted a button since the spring. I do not get down as far as the field.', 'It is not important. It is only the wind that minds.'), carry: 'For Hob: Nell\u2019s good coat wants a button.' },
    { who: 'hob', ask: 'Nell Weaver wants a button for her good coat.', run: all('The blue one? I know that coat. She made it.', 'Horn. This one. I keep moving it to the back of the tray, so that nobody will buy it.', 'No, put that away. It is four a penny for people.'), carry: 'For Nell: a horn button from Hob, the good one.' },
    { who: 'nell', ask: 'This is from Hob, for your good coat.', run: all('That is horn. That is exactly the one.', 'I used to sew a button on while I was talking. Now I shall have to stop talking.', 'It will do us both good.') } ],
  fiddle: [
    { who: 'pell', run: all('That fiddle is behind the bar, under a cloth. On Thursdays, when he has gone home, I take the cloth off and tune it.', 'I would not mention that to Wat.'), carry: 'Not for Wat: Pell keeps his fiddle in tune.' },
    { who: 'wat', ask: 'Pell keeps your fiddle in tune.', run: all('I know. I can hear it from the bridge, on Thursdays.', 'The second string is a little flat. Do not mention it.'), carry: 'Not for Pell: the second string is a little flat.' },
    { who: 'pell', ask: 'Wat says that the second string is a little flat.', run: all('From where? From the bridge?', 'Then they did not get all of it.', 'Do not tell him that I said so.') } ],
  cup: [
    { who: 'latch', when: () => F.cup && F.cameBy !== 'under' && said('latch1'), ask: 'There is a cup in the old way, on a saucer.', run: all('Is there. Which way up?', 'Upside down. Against the dust. Yes. That is my mother.', 'She said that she would come back for it. I was seven. Leave it as it is, if you do not mind.') } ],
};
const at = id => { const w = F.words = F.words || {}; return w[id] === undefined ? (id === 'smell' && said('sibanna') ? 1 : 0) : w[id]; }, day = () => G.day();
const may = (id, i, e, list) => { if (F.training || F.ending || at(id) !== i) return false; const d = F.wordDay = F.wordDay || {}; if (e.next && !(day() > (d[id] || 0))) return false; if (e.ask && d['no-' + id] === day()) return false; return list.some(x => said(x.id)) && (!e.when || !!e.when()); };
/* they are put in front of the small talk, behind whatever a person has to say first */
G.ready.push(() => { for (const id in WORDS) WORDS[id].forEach((e, i) => { for (const who of e.who === 'thatchers' ? ['wick', 'reed', 'sedge'] : [e.who]) { const list = TALK[who]; if (!list) continue; list.unshift({ id: `word-${id}-${i}`, again: true, when: () => may(id, i, e, list), run: async s => {
  if (e.ask) { const k = await U.ask([e.ask, 'Say nothing of it.']); if (k) { F.wordDay['no-' + id] = day(); return; } } await e.run(s); F.words[id] = i + 1; F.wordDay[id] = day(); if (id === 'slate' && i === 1) F.slate = day() + 1; G.save(); } }); } }); });
const carried = () => Object.keys(WORDS).map(id => { const i = at(id), e = WORDS[id][i - 1]; return i < WORDS[id].length && e && e.carry || null; }).filter(Boolean);
/* the slate has been put straight: the day after they were told */ const mended = () => !!F.slate && day() >= F.slate;
root.Words = { WORDS, at, carried, mended };
})(typeof globalThis !== 'undefined' ? globalThis : this);
