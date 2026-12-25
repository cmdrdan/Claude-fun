/* Sky: where the sun stands, and the pattern that its light makes in blue sky. Directions are [east, north, up]. Angles in degrees; azimuth from north, clockwise. */
(() => {
  'use strict';
  const R = Math.PI / 180, wrap = a => ((a + 180) % 360 + 360) % 360 - 180, turn = a => (a % 360 + 360) % 360;
  /* hour: the time by the sun, 12 is when it stands in the south. day: day of the year */
  const sun = (hour, day = 172, lat = 50) => { const dec = 23.44 * Math.sin(2 * Math.PI * (day - 80.5) / 365.25) * R, h = 15 * (hour - 12) * R, f = lat * R, up = Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(h)), az = Math.atan2(-Math.cos(dec) * Math.sin(h), Math.sin(dec) * Math.cos(f) - Math.cos(dec) * Math.sin(f) * Math.cos(h)); return { az: turn(az / R), up: up / R }; };
  const dir = (az, up = 0) => [Math.sin(az * R) * Math.cos(up * R), Math.cos(az * R) * Math.cos(up * R), Math.sin(up * R)], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  /* light scattered once in clean air swings at right angles to the plane of sun, eye and sky: along circles around the sun. It is strongest a quarter turn away from the sun */
  const swing = (v, s) => { const c = dot(v, s), x = cross(v, s), l = Math.hypot(...x) || 1; return { along: x.map(q => q / l), much: (1 - c * c) / (1 + c * c) }; };
  const api = { sun, dir, dot, cross, swing, wrap, turn }; if (typeof module !== 'undefined') module.exports = api; else globalThis.Sky = api;
})();
