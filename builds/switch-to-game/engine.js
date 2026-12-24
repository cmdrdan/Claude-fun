/* engine.js: keeps the one computer on this page running in step with the clock on the wall.

   At full speed the clock ticks as often as the program needs, up to 360 ticks in a sixtieth of a
   second, or fewer if this device cannot keep up. In slow
   motion each tick is let out a few waves at a time, so you can watch it travel. Either way every
   tick is worked out gate by gate by sim.js. */
(function () {
  'use strict';
  const { Computer, Assembler, Blocks } = window;
  const FULL = 'full';

  function Engine(user) {
    this.user = user || {};
    this.speed = FULL;           // 'full', or ticks a second, or 0 for stopped
    this.glow = null;
    this.held = 0;               // buttons under the reader's finger
    this.auto = false;           // the page presses the buttons itself
    this.beat = 0; this.creepLeft = 0; this.askTick = 0;
    this.onSound = null; this.onTick = null;
    this.rate = { ticks: 0, at: 0, shown: 0 };
    this.program = null; this.names = {};
    this.make();
  }
  const E = Engine.prototype;

  /* Build the computer, out of the reader's own pieces where they have made them. */
  E.make = function () {
    const mine = Object.keys(this.user).filter(k => k !== 'switch' && k !== 'nand');
    let m = null;
    this.ownPieces = false;
    if (mine.length) {
      try { m = new Computer.Machine(Blocks.makeDefs(this.user)); if (this.trust(m)) this.ownPieces = true; else m = null; } catch (e) { m = null; }
    }
    this.machine = m || new Computer.Machine(Blocks.makeDefs());
    this.glow = new Float32Array(this.machine.circuit.n);
    this.sum = new Float32Array(this.machine.circuit.n);
    this.glow.set(this.machine.circuit.val);
    this.defs = this.machine.built.defs;
  };
  /* A trial run beside the plain JavaScript model before we rely on a new build. */
  E.trust = function (m) {
    const rows = []; let s = 7; for (let i = 0; i < 256; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; rows.push(s >> 9 & 65535); }
    m.load(rows);
    const f = new Computer.Fast(rows); Object.assign(f, m.state());
    for (let i = 0; i < 240; i++) { m.tick(); f.tick(); const a = m.state(); if (a.hand !== f.hand || a.place !== f.place || a.instruction !== f.instruction || a.finger !== f.finger || a.turn !== f.turn) return false; }
    for (let r = 0; r < 256; r++) if (m.row(r) !== f.row(r)) return false;
    return true;
  };

  E.load = function (asm) {
    this.program = asm; this.names = asm.names || {};
    this.machine.press(0); this.machine.load(asm.rows); this.creepLeft = 0; this.beat = 0; this.autoWait = 40; this.autoHold = 0;
    this.lastSound = 0;
  };
  E.loadText = function (text) { const a = Assembler.assemble(text); if (a.ok) this.load(a); return a; };
  E.restart = function () { if (this.program) this.load(this.program); };
  E.press = function (bits) { this.held = bits; if (bits) this.auto = false; };
  E.step = function () { this.askTick++; };           // one tick, by hand

  const samples = 12;
  E.frame = function (now) {
    const m = this.machine, dt = Math.min(100, now - (this.now || now)); this.now = now;
    this.beat = Math.min(2, this.beat + dt * 0.06);     // sixty beats a second
    let watching = 1, did = 0;
    const c = m.circuit, sum = this.sum, val = c.val, n = c.n;
    const push = () => { const b = this.auto ? (this.autoHold > 0 ? 2 : 0) : this.held; if (m.buttons() !== b) m.press(b); };
    if (this.speed === FULL && !this.askTick) {
      if (m.half) m.finishTick();
      const stopAt = performance.now() + 9;
      let left = Math.min(560, Math.round(dt / 16.7 * 360)), took = 0;
      sum.fill(0); watching = 0;
      const sample = () => { for (let i = 0; i < n; i++) sum[i] += val[i]; watching++; };
      while (left > 0) {
        push(); c.settle(3000);
        if (m.stopped()) break;
        if (m.resting()) {
          if (this.beat < 1) break;
          this.beat -= 1; if (this.auto) this.autopilot();
          push();
        }
        const chunk = watching < samples ? 5 : 40;
        for (let i = 0; i < chunk && left > 0; i++) { m.tick(); did++; left--; this.after(); if (m.resting() || m.stopped()) break; }
        if (watching < samples) sample();
        if ((took++ & 3) === 3 && performance.now() > stopAt) break;
      }
      if (!watching) sample();
      this.blend(dt, watching, 60);
    } else {
      push();
      const hand = this.askTick > 0;
      let speed = hand ? Math.max(2.2, this.speed === FULL ? 0 : this.speed) : this.speed;
      if (speed > 0 && !m.stopped() || m.half) {
        if (speed <= 12) {
          // slow motion: spread the waves of a tick over its share of the time
          const waves = Math.max(1, Math.round((this.typical || 170) * speed * dt / 1000 * 1.25));
          if (this.pause > 0) this.pause -= dt;
          else if (m.half || c.pending || !m.resting() || this.beat >= 1) {
            if (!m.half && m.resting()) { this.beat -= 1; if (this.auto) this.autopilot(); push(); }
            const w0 = c.waves;
            if (m.creep(waves)) { did++; this.after(); if (hand) this.askTick--; this.pause = speed <= 3 ? 140 / speed : 0; this.typical = 170; }
          }
        } else {
          this.owed = Math.min(60, (this.owed || 0) + speed * dt / 1000);
          while (this.owed >= 1) { this.owed--; if (m.stopped()) break; if (m.resting()) { if (this.beat < 1) continue; this.beat -= 1; if (this.auto) this.autopilot(); push(); } m.tick(); did++; this.after(); }
        }
      } else if (hand) this.askTick = 0;
      if (!m.half) c.settle(3000);
      sum.set(val); this.blend(dt, 1, speed <= 12 ? 45 : 90);
    }
    if (this.auto && this.autoHold > 0) this.autoHold -= dt * 0.06;
    this.rate.ticks += did; if (now - this.rate.at > 1000) { this.rate.shown = Math.round(this.rate.ticks * 1000 / (now - this.rate.at)); this.rate.ticks = 0; this.rate.at = now; }
    const snd = m.row(Computer.SOUND); if (snd !== this.lastSound) { this.lastSound = snd; if (this.onSound) this.onSound(snd); }
    return did;
  };
  E.after = function () { if (this.onTick) this.onTick(this.machine); };
  /* Lamps do not jump: each wire's brightness follows how much of the frame it was on for. */
  E.blend = function (dt, count, slow) { const a = 1 - Math.exp(-dt / slow), g = this.glow, s = this.sum, k = 1 / count; for (let i = 0; i < g.length; i++) g[i] += (s[i] * k - g[i]) * a; };

  /* Plays the block game a little like a person would, by looking at the screen rows. */
  E.autopilot = function () {
    const n = this.names, m = this.machine;
    if (this.autoHold > 0) return;
    if (this.autoWait > 0) { this.autoWait--; return; }
    if (n.block === undefined || n.level === undefined || n.lost === undefined) return;
    if (m.row(n.lost)) { this.autoHold = 5; this.autoWait = 90; this.slip = 0; return; }
    const block = m.row(n.block), below = m.row(m.row(n.level) + 1 & 255), dots = x => { let k = 0; while (x) { k += x & 1; x >>= 1; } return k; };
    if (this.slip === undefined) this.slip = 0;
    const want = below === 65535 ? 0x0ff0 : below, miss = dots(block) - dots(block & want);
    if (miss === this.slip && m.row(n.count) <= 2) {
      this.autoHold = 5; this.autoWait = 26;
      this.dice = (Math.imul(this.dice || 12345, 1103515245) + 12345) & 0x7fffffff;
      const r = (this.dice >> 8) % 100; this.slip = r < 74 ? 0 : 1;
    }
  };

  window.Engine = Engine;
})();
