/* plain names for the wheels, and how often each goes round */
(function () {
  const NAMES = {
    M2: 'Moon, twice a day', S2: 'Sun, twice a day', N2: 'Moon near and far', K1: 'Moon and Sun, north and south', O1: 'Moon north and south',
    P1: 'Sun north and south', K2: 'Moon and Sun, tilted, twice a day', Q1: 'Moon near and far, once a day', NU2: 'Moon’s path stretched',
    L2: 'Moon near and far, small', M4: 'Shallow water, four times a day', MS4: 'Shallow water, Moon and Sun', SA: 'The year', SSA: 'Half a year',
    MK3: 'Shallow water, three times a day', '2N2': 'Moon near and far, second', MN4: 'Shallow water, Moon near and far',
  };
  const name = k => NAMES[k] || 'A small wheel';
  if (typeof module !== 'undefined') module.exports = { NAMES, name }; else self.WheelNames = { NAMES, name };
})();
