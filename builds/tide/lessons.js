/* The steps of the page, one new idea in each. `on` lists the wheels that turn; 'all' means every wheel of the harbour. */
(function () {
  const STEPS = [
    { id: 'machine', title: 'A machine that knows the tide', harbour: '9414290', on: 'all',
      text: 'Each wheel at the top turns at the pace of one rhythm of the Moon or the Sun. One cord runs under every sliding pulley, so the pen at its end adds them all up and writes the tide of San Francisco. Turn the handle, or press Play.' },
    { id: 'moon', title: 'One wheel: the Moon', harbour: '9414290', on: ['M2'],
      text: 'The Moon pulls the sea into one bulge on its side of the Earth and another on the far side. The Earth turns under both, so this wheel goes round once every 12 hours 25 minutes. Each high water comes about 50 minutes later than the one a day before.' },
    { id: 'sun', title: 'The Sun’s wheel', harbour: '9414290', on: ['M2', 'S2'],
      text: 'The Sun makes two smaller bulges, every 12 hours exactly. Every 14.8 days the two wheels are up together and the tides are big: spring tides. A week later one is up while the other is down, and the tides are small: neap tides.' },
    { id: 'near', title: 'Near and far', harbour: '9414290', on: ['M2', 'S2', 'N2'],
      text: 'The Moon’s path is not a circle. Once every 27.6 days it comes closest, and then it pulls harder. This third wheel makes the spring tides of one fortnight bigger than those of the next.' },
    { id: 'tilt', title: 'Once a day', harbour: '9414290', on: ['M2', 'S2', 'N2', 'K1', 'O1'],
      text: 'The Moon and the Sun are seldom over the equator. When the Moon is far north or south, a place sits in a big bulge on one side of the Earth and a small bulge on the other. Two wheels that turn about once a day give that, and now the two high waters of a day are not the same.' },
    { id: 'gulf', title: 'Only one tide a day', harbour: '8729840', on: 'all',
      text: 'In Pensacola, on the Gulf of Mexico, the twice-a-day wheels are tiny and the once-a-day wheels are big. For days at a time there is only one high water a day. The wheels are the same everywhere; only their sizes and settings belong to the harbour.' },
    { id: 'yours', title: 'Your harbour', harbour: null, on: 'all',
      text: 'Pick a harbour and a day. The table below the paper gives the times of high and low water, worked out by the machine. Switch wheels off to see what each one adds.' },
  ];
  if (typeof module !== 'undefined') module.exports = { STEPS }; else self.STEPS = STEPS;
})();
