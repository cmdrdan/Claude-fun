/* Clocks. A zone is an IANA name such as "Europe/London", or { minutes: 540 } for a plain offset from UTC.
   All zone rules, daylight saving included, come from the browser's own Intl database. */
(function (root) {
  'use strict';
  const cache = {};
  function parts(zone) {
    return cache[zone] || (cache[zone] = new Intl.DateTimeFormat('en-US-u-ca-gregory-nu-latn', { timeZone: zone, hourCycle: 'h23', era: 'short', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }));
  }
  // clock minus UTC, in milliseconds, at an instant
  function offset(zone, ms) {
    if (typeof zone !== 'string') return zone.minutes * 60000;
    if (zone === 'UTC') return 0;
    const o = {}; for (const p of parts(zone).formatToParts(new Date(ms))) o[p.type] = p.value;
    return Date.UTC(+o.year, +o.month - 1, +o.day, +o.hour % 24, +o.minute, +o.second) - Math.floor(ms / 1000) * 1000;
  }
  // what the wall clock shows
  function wall(zone, ms) {
    const d = new Date(ms + offset(zone, ms));
    return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes(), second: d.getUTCSeconds(), weekday: d.getUTCDay() };
  }
  // the instant when the wall clock shows this. In a spring gap the clock is moved on; in an autumn
  // overlap the first of the two is meant.
  function instant(zone, y, mo, d, h, mi, s) {
    const want = Date.UTC(y, mo - 1, d, h || 0, mi || 0, s || 0), day = 86400000;
    const a = offset(zone, want - day), b = offset(zone, want + day);
    const hits = [want - a, want - b].filter((t, i) => offset(zone, t) === [a, b][i]).sort((p, q) => p - q);
    return hits.length ? hits[0] : want - Math.min(a, b);
  }
  // the zone's own name at that moment, such as "Greenwich Mean Time", and its offset, such as "UTC+5:30"
  const names = {};
  function zoneName(zone, ms) {
    if (typeof zone !== 'string') return offsetText(zone, ms);
    if (zone === 'UTC') return 'Coordinated Universal Time';
    const f = names[zone] || (names[zone] = new Intl.DateTimeFormat('en-GB', { timeZone: zone, timeZoneName: 'long' }));
    const p = f.formatToParts(new Date(ms)).find((x) => x.type === 'timeZoneName');
    return p ? p.value : zone;
  }
  function offsetText(zone, ms) {
    const s = Math.round(offset(zone, ms) / 1000), a = Math.abs(s), h = Math.floor(a / 3600), m = Math.floor(a % 3600 / 60), q = a % 60;
    if (!s) return 'UTC';
    return 'UTC' + (s < 0 ? '\u2212' : '+') + h + (m || q ? ':' + String(m).padStart(2, '0') : '') + (q ? ':' + String(q).padStart(2, '0') : '');
  }
  // the whole-hour zone a ship would keep at this longitude
  const seaZone = (lon) => ({ minutes: Math.round(lon / 15) * 60 });

  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function time(zone, ms, rounded) { // 6:10 pm
    const w = wall(zone, rounded ? Math.round(ms / (rounded * 60000)) * rounded * 60000 : ms);
    return timeOf(w.hour, w.minute);
  }
  const timeOf = (h, m) => ((h + 11) % 12 + 1) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' am' : ' pm');
  function date(zone, ms, withYear) { const w = wall(zone, ms); return w.day + ' ' + MONTHS[w.month - 1] + (withYear === false ? '' : ' ' + w.year); }
  function longDate(zone, ms) { return DAYS[wall(zone, ms).weekday] + ' ' + date(zone, ms); }

  const api = { offset, wall, instant, zoneName, offsetText, seaZone, time, timeOf, date, longDate, DAYS, MONTHS };
  root.Clock = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
