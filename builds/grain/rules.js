/* The rules: three tables, four body axes, five skills. No drawing here. */
(function (root) {
'use strict';
const AXES = [
  { key: 'Hands', neg: 'Fine', pos: 'Heavy', col: 'HandsPull' },
  { key: 'Frame', neg: 'Lean', pos: 'Dense', col: 'FramePull' },
  { key: 'Nerve', neg: 'Keen', pos: 'Dulled', col: 'NervePull' },
  { key: 'Attunement', neg: 'Attuned', pos: 'Grounded', col: 'AttunementPull' },
];
const SEED = {
  tuning: [
    { Name: 'DriftRate', Value: 0.02 },
    { Name: 'ReturnRate', Value: 0.05 },
    { Name: 'BodyRange', Value: 0.4 },
    { Name: 'BodyFloor', Value: 0.6 },
    { Name: 'AxisMin', Value: -1 },
    { Name: 'AxisMax', Value: 1 },
    { Name: 'GameHoursPerRealMinute', Value: 1 },
    { Name: 'RecentCreditClearHours', Value: 12 },
    { Name: 'DoorPickThreshold', Value: 35 },
    { Name: 'DoorBreakThreshold', Value: 40 },
    { Name: 'DoorClimbThreshold', Value: 30 },
    { Name: 'DoorTraceThreshold', Value: 30 },
  ],
  skills: [
    { Name: 'Swordwork', DisplayName: 'Swordwork', HandsPull: 0.7, FramePull: 0.5, NervePull: 0.4, AttunementPull: 0, StartingSkill: 0, MaxSkill: 100 },
    { Name: 'Lockwork', DisplayName: 'Lockwork', HandsPull: -0.8, FramePull: 0, NervePull: -0.4, AttunementPull: 0, StartingSkill: 0, MaxSkill: 100 },
    { Name: 'Travel', DisplayName: 'Travel', HandsPull: 0, FramePull: -0.8, NervePull: 0, AttunementPull: 0, StartingSkill: 0, MaxSkill: 100 },
    { Name: 'Smithing', DisplayName: 'Smithing', HandsPull: 0.6, FramePull: 0.2, NervePull: 0, AttunementPull: 0.5, StartingSkill: 0, MaxSkill: 100 },
    { Name: 'Grainsight', DisplayName: 'Grain-sight', HandsPull: 0, FramePull: 0, NervePull: -0.5, AttunementPull: -0.8, StartingSkill: 0, MaxSkill: 100 },
  ],
  events: [
    { Name: 'Sword_HitHostile', Skill: 'Swordwork', Description: 'Landed a hit on a target that can fight back', UseValue: 1.8, RequiresHostileTarget: true, RequiresAtOrAboveSkill: false, BlockedAboveSkill: 100, RepeatCredit: false },
    { Name: 'Sword_TrainingPost', Skill: 'Swordwork', Description: 'Struck the training post', UseValue: 0.8, RequiresHostileTarget: false, RequiresAtOrAboveSkill: false, BlockedAboveSkill: 20, RepeatCredit: true },
    { Name: 'Lock_Opened', Skill: 'Lockwork', Description: 'Opened a lock rated at or above effective skill', UseValue: 2.5, RequiresHostileTarget: false, RequiresAtOrAboveSkill: true, BlockedAboveSkill: 100, RepeatCredit: false },
    { Name: 'Lock_PracticeRack', Skill: 'Lockwork', Description: 'Opened a practice lock on the rack', UseValue: 1.2, RequiresHostileTarget: false, RequiresAtOrAboveSkill: true, BlockedAboveSkill: 30, RepeatCredit: false },
    { Name: 'Travel_Climb', Skill: 'Travel', Description: 'Completed a climb', UseValue: 2, RequiresHostileTarget: false, RequiresAtOrAboveSkill: false, BlockedAboveSkill: 100, RepeatCredit: false },
    { Name: 'Travel_Encumbered', Skill: 'Travel', Description: 'Ran while over-encumbered (per 10 seconds)', UseValue: 0.6, RequiresHostileTarget: false, RequiresAtOrAboveSkill: false, BlockedAboveSkill: 100, RepeatCredit: true },
    { Name: 'Travel_RoughGround', Skill: 'Travel', Description: 'Sustained run over rough ground (per 10 seconds)', UseValue: 0.4, RequiresHostileTarget: false, RequiresAtOrAboveSkill: false, BlockedAboveSkill: 100, RepeatCredit: true },
    { Name: 'Smith_ItemComplete', Skill: 'Smithing', Description: 'Completed an item rated at or above effective skill', UseValue: 2.5, RequiresHostileTarget: false, RequiresAtOrAboveSkill: true, BlockedAboveSkill: 100, RepeatCredit: false },
    { Name: 'Grain_TraceRevealed', Skill: 'Grainsight', Description: 'Revealed a genuinely hidden trace', UseValue: 2.5, RequiresHostileTarget: false, RequiresAtOrAboveSkill: false, BlockedAboveSkill: 100, RepeatCredit: false },
  ],
};
const WAYS = [
  { key: 'pick', skill: 'Lockwork', need: 'DoorPickThreshold' },
  { key: 'break', skill: 'Swordwork', need: 'DoorBreakThreshold' },
  { key: 'climb', skill: 'Travel', need: 'DoorClimbThreshold' },
  { key: 'trace', skill: 'Grainsight', need: 'DoorTraceThreshold' },
];
const COLS = {
  tuning: ['Name', 'Value', 'Notes'],
  skills: ['Name', 'DisplayName', 'HandsPull', 'FramePull', 'NervePull', 'AttunementPull', 'StartingSkill', 'MaxSkill'],
  events: ['Name', 'Skill', 'Description', 'UseValue', 'RequiresHostileTarget', 'RequiresAtOrAboveSkill', 'BlockedAboveSkill', 'RepeatCredit'],
};
const clone = o => JSON.parse(JSON.stringify(o)), num = (v, d) => (v === '' || v === null || !Number.isFinite(Number(v)) ? d : Number(v));

class Person {
  constructor(tables) { this.tables = tables || clone(SEED); this.reset(); }
  reset() {
    this.t = 0; this.axes = {}; AXES.forEach(a => (this.axes[a.key] = 0)); this.skills = {}; this.tables.skills.forEach(s => (this.skills[s.Name] = num(s.StartingSkill, 0)));
    this.recent = {}; this.peak = {}; this.uses = {}; this.track = []; this.mark('start');
  }
  tune(name, d = 0) { const r = this.tables.tuning.find(x => x.Name === name); return r ? num(r.Value, d) : d; }
  skillRow(name) { return this.tables.skills.find(s => s.Name === name); }
  /* how well the body suits a skill: -1 not at all, 0 neither way, 1 made for it */
  suits(name) { const s = this.skillRow(name); let n = 0, d = 0; for (const a of AXES) { const p = num(s[a.col], 0); n += this.axes[a.key] * p; d += Math.abs(p); } return d ? n / d : 0; }
  fit(name) { return Math.max(this.tune('BodyFloor', .6), 1 + this.tune('BodyRange', .4) * this.suits(name)); }
  able(name) { return this.skills[name] * this.fit(name); }
  /* how far along a way into the workshop: 1 means it opens */
  way(key) { const w = WAYS.find(x => x.key === key), need = this.tune(w.need, 35); return need > 0 ? this.able(w.skill) / need : 1; }
  /* time passes: every axis eases toward the middle */
  pass(hours) { if (!(hours > 0)) return; const f = Math.pow(1 - Math.min(.999, Math.max(0, this.tune('ReturnRate', .05))), hours); for (const a of AXES) this.axes[a.key] *= f; const before = Math.floor(this.t * 4); this.t += hours; if (Math.floor(this.t * 4) !== before) this.mark(null); }
  /* would this use count, and if not, why not */
  counts(event, target, rating) {
    const e = this.tables.events.find(x => x.Name === event); if (!e) return { ok: false, why: 'unknown' };
    if (this.skills[e.Skill] > num(e.BlockedAboveSkill, 100)) return { ok: false, why: 'outgrown', e };
    if (e.RequiresAtOrAboveSkill && rating !== undefined && rating < this.able(e.Skill)) return { ok: false, why: 'easy', e };
    if (!e.RepeatCredit && target !== undefined && this.recent[target] !== undefined && this.t - this.recent[target] < this.tune('RecentCreditClearHours', 12)) return { ok: false, why: 'recent', e };
    return { ok: true, e };
  }
  /* one meaningful use */
  use(event, target, rating) {
    const c = this.counts(event, target, rating); if (!c.ok) return c;
    const e = c.e, s = this.skillRow(e.Skill), k = e.Skill, max = num(s.MaxSkill, 100), was = { skill: this.skills[k], able: this.able(k) }, others = {}; for (const o of this.tables.skills) others[o.Name] = this.able(o.Name);
    this.skills[k] += num(e.UseValue, 0) * Math.max(0, 1 - this.skills[k] / Math.max(1e-6, max));
    const drift = this.tune('DriftRate', .02), lo = this.tune('AxisMin', -1), hi = this.tune('AxisMax', 1);
    for (const a of AXES) { const p = num(s[a.col], 0); if (!p) continue; const pole = p > 0 ? 1 : -1; this.axes[a.key] = Math.min(hi, Math.max(lo, this.axes[a.key] + (pole - this.axes[a.key]) * Math.abs(p) * drift)); }
    if (!e.RepeatCredit && target !== undefined) this.recent[target] = this.t;
    this.uses[event] = (this.uses[event] || 0) + 1; for (const o of this.tables.skills) this.peak[o.Name] = Math.max(this.peak[o.Name] || 0, this.able(o.Name));
    this.mark(event); return { ok: true, e, was, now: { skill: this.skills[k], able: this.able(k) }, others };
  }
  /* how much of a skill the body has mislaid since its best: 0 none, .2 a fifth */
  rust(name) { const p = this.peak[name] || 0; return p > 0 ? Math.max(0, 1 - this.able(name) / p) : 0; }
  mark(event) { this.track.push([+this.t.toFixed(3), ...AXES.map(a => +this.axes[a.key].toFixed(4)), ...this.tables.skills.map(s => +this.skills[s.Name].toFixed(2)), event]); if (this.track.length > 1500) this.track = this.track.filter((r, i) => i % 2 === 0 || r[r.length - 1]); if (this.track.length > 3000) this.track = this.track.filter((r, i, a) => i % 2 === 0 || i > a.length - 400); /* a very long game keeps its shape, not every step */ }
  /* what the yard calls you */
  leads() { let best = null, v = 0; for (const s of this.tables.skills) { const x = this.able(s.Name); if (x > v) { v = x; best = s.Name; } } return v >= 8 ? { skill: best, able: v } : null; }
  save() { return clone({ t: this.t, axes: this.axes, skills: this.skills, recent: this.recent, peak: this.peak, uses: this.uses, track: this.track, tables: JSON.stringify(this.tables) === JSON.stringify(SEED) ? undefined : this.tables }); }
  load(d) { if (!d || !d.axes || !d.skills) return false; if (d.tables && ['tuning', 'skills', 'events'].every(k => Array.isArray(d.tables[k]))) this.tables = clone(d.tables); this.t = num(d.t, 0); for (const a of AXES) this.axes[a.key] = Math.min(1, Math.max(-1, num(d.axes[a.key], 0))); for (const s of this.tables.skills) this.skills[s.Name] = Math.max(0, num(d.skills[s.Name], num(s.StartingSkill, 0))); this.recent = { ...d.recent }; this.peak = { ...d.peak }; this.uses = { ...d.uses }; this.track = Array.isArray(d.track) ? clone(d.track) : []; return true; }
}

/* the tables as CSV */
const toCSV = (tables, which) => { const cell = v => { const s = typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }; return [COLS[which].join(',')].concat(tables[which].map(r => COLS[which].map(c => cell(r[c])).join(','))).join('\n') + '\n'; };
function split(text) { const rows = [[]]; let cell = '', q = false; for (let i = 0; i < text.length; i++) { const c = text[i]; if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; } else if (c === '"') q = true; else if (c === ',') { rows[rows.length - 1].push(cell); cell = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; rows[rows.length - 1].push(cell); cell = ''; rows.push([]); } else cell += c; } rows[rows.length - 1].push(cell); return rows.filter(r => r.some(x => x.trim() !== '')); }
/* reads one CSV and says which table it was; throws with a plain sentence when it cannot */
function fromCSV(text) {
  const rows = split(String(text)); if (rows.length < 2) throw new Error('That has no rows in it.'); const head = rows[0].map(x => x.trim()); if (!head[0] || head[0] === '---') head[0] = 'Name';
  const which = head.includes('UseValue') ? 'events' : head.includes('HandsPull') ? 'skills' : head.includes('Value') ? 'tuning' : null; if (!which) throw new Error('The first line should hold the column names, such as Name, Value, Notes.');
  const out = rows.slice(1).map(r => { const o = {}; COLS[which].forEach(c => { const i = head.indexOf(c), v = i < 0 ? undefined : (r[i] || '').trim(); if (['Name', 'DisplayName', 'Notes', 'Skill', 'Description'].includes(c)) o[c] = v || ''; else if (/^Requires|^Repeat/.test(c)) o[c] = /^(true|1|yes)$/i.test(v || ''); else { const n = Number(v); if (v === undefined || v === '' || !Number.isFinite(n)) throw new Error(`${r[0] || 'A row'} needs a number under ${c}.`); o[c] = n; } }); if (which === 'skills' && !o.DisplayName) o.DisplayName = o.Name; return o; });
  const must = SEED[which].map(r => r.Name).filter(n => !out.some(r => r.Name === n)); if (must.length) throw new Error(`This table is missing ${must.join(', ')}.`); const known = n => SEED.skills.some(s => s.Name === n), odd = which === 'skills' ? out.find(r => !known(r.Name)) : which === 'events' ? out.find(r => !known(r.Skill)) : null; if (odd) throw new Error(`The game has no skill called ${which === 'skills' ? odd.Name : odd.Skill}.`); return { which, rows: out };
}
const api = { AXES, SEED, WAYS, COLS, Person, toCSV, fromCSV, clone }; root.Rules = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
