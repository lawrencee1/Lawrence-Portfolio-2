// The heist itself: walking, hiding, lights, guards, picks. Knows nothing about the screen, so it can be tested and solved.
import { angle, anyDir, between, carry, clamp, dot, flat, mix, reach, toward, turn, unit, walk, cross } from './ball.js';

export const LIGHTS = {
  mustard: { range: 4.7, half: 0.42, fooled: true, bonk: true },
  ketchup: { range: 4.3, half: 0.46, fooled: false, bonk: true },
  mill: { range: 6.6, half: 0.17, fooled: true, bonk: false },
};
export const BODY = 0.42;            // the raccoon's size on the ground
export const GUARD_BODY = 0.46;
export const SPEED = 4.7;            // world units a second
export const COVER = 2.6;            // seconds the bin survives in a yellow light
const TURN = 4.4;                    // guards turn this many radians a second
const REACH_PICK = 0.95, REACH_PIP = 1.05, REACH_CUP = 1.25, REACH_BONK = 1.0;

/** Turn a guard's orders into a timetable: where it is and where it looks at every moment of one round. */
export function timetable(g, R) {
  const legs = [];
  const add = (leg) => { if (leg.dur > 1e-4) legs.push(leg); };
  if (g.spin) return { legs, dur: (Math.PI * 2) / Math.abs(g.spin) };
  if (g.faces) {
    const base = g.base || anyDir(g.at);
    g.faces.forEach((a, i) => {
      const b = g.faces[(i + 1) % g.faces.length];
      let diff = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      if (g.faces.length > 2 && Math.abs(Math.abs(diff) - Math.PI) < 1e-6) diff = Math.PI;
      add({ kind: 'hold', p: g.at, d: turn(g.at, base, a), dur: g.hold ?? 1.2 });
      add({ kind: 'turn', p: g.at, d: turn(g.at, base, a), by: diff, dur: Math.abs(diff) / (TURN * 0.7) });
    });
  } else if (g.ring) {
    const { c, r } = g.ring;
    add({ kind: 'ring', c, r: r / R, d0: anyDir(c), way: g.ring.way || 1, dur: (Math.sin(r / R) * R * Math.PI * 2) / (g.speed ?? 1.7) });
  } else {
    const stops = g.loop ? [...g.route, g.route[0]] : [...g.route, ...g.route.slice(0, -1).reverse()];
    let dirOut = null;
    const first = toward(stops[0], stops[1]);
    for (let i = 0; i < stops.length - 1; i++) {
      const a = stops[i], b = stops[i + 1];
      const d = toward(a, b), len = angle(a, b);
      if (dirOut) {
        const by = between(a, dirOut, d);
        add({ kind: 'turn', p: a, d: dirOut, by: Math.abs(by) > 3.1 ? Math.PI : by, dur: Math.abs(by) / TURN });
      }
      add({ kind: 'walk', p: a, d, len, dur: (len * R) / (g.speed ?? 1.7) });
      dirOut = walk(a, d, len).d;
      const ends = g.loop ? false : i === g.route.length - 2 || i === stops.length - 2;
      if (ends || g.stop) add({ kind: 'hold', p: b, d: dirOut, dur: g.hold ?? 0.6 });
    }
    const by = between(stops[0], dirOut, first);
    add({ kind: 'turn', p: stops[0], d: dirOut, by: Math.abs(by) > 3.1 ? Math.PI : by, dur: Math.abs(by) / TURN });
  }
  return { legs, dur: legs.reduce((s, l) => s + l.dur, 0) };
}

/** Where guard g is at its own clock time. */
export function pose(g, clock) {
  if (g.spin) return { p: g.at, d: turn(g.at, g.base || anyDir(g.at), clock * g.spin), still: true };
  let t = ((clock % g.table.dur) + g.table.dur) % g.table.dur;
  for (const l of g.table.legs) {
    if (t <= l.dur || l === g.table.legs[g.table.legs.length - 1]) {
      const k = clamp(t / l.dur, 0, 1);
      if (l.kind === 'walk') { const w = walk(l.p, l.d, l.len * k); return { p: w.p, d: w.d }; }
      if (l.kind === 'turn') return { p: l.p, d: turn(l.p, l.d, l.by * (k * k * (3 - 2 * k))), still: true };
      if (l.kind === 'ring') {
        const out = turn(l.c, l.d0, l.way * k * Math.PI * 2);
        const w = walk(l.c, out, l.r);
        return { p: w.p, d: turn(w.p, w.d, (l.way * Math.PI) / 2) };
      }
      return { p: l.p, d: l.d, still: true };
    }
    t -= l.dur;
  }
}

/** Can a light at pose {p,d} touch place q? 0 = no, otherwise 1 (far) up to 2 (very near).
 *  `grow` makes the light that much bigger all round; the solver uses it to keep a safe distance. */
export function lit(kind, at, q, blocks, R, grow = 0) {
  const L = LIGHTS[kind];
  const a = angle(at.p, q), dist = a * R;
  if (dist > L.range + grow || dist < 1e-4) return 0;
  const way = toward(at.p, q);
  const off = Math.acos(clamp(dot(way, at.d), -1, 1));
  if (off > L.half + (grow ? grow / Math.max(dist, 0.5) : 0)) return 0;
  for (const b of blocks) if (reach(at.p, way, b.v, Math.max(0.1, b.r - grow * 0.6) / R) < a) return 0;
  return 2 - dist / L.range;
}

/** Push a walker of the given size out of every block. */
export function pushOut(p, size, blocks, R) {
  for (let n = 0; n < 3; n++) {
    let moved = false;
    for (const b of blocks) {
      const need = (b.r + size) / R;
      if (dot(p, b.v) > Math.cos(need)) {
        p = walk(b.v, toward(b.v, p), need + 1e-5).p;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return p;
}

export const spikeUp = (s, t) => (((t + s.phase) % s.every) + s.every) % s.every < s.up;
export const spikeSoon = (s, t) => (((t + s.phase) % s.every) + s.every) % s.every > s.every - 0.38;

/** Get a level from levels.js ready to play. */
export function ready(level) {
  const guards = level.guards.map((g) => ({ ...g, table: timetable(g, level.R) }));
  return { ...level, guards };
}

export class Heist {
  constructor(level, perks = {}) {
    this.level = level.guards.every((g) => g.table) ? level : ready(level);
    this.R = level.R;
    this.speed = SPEED * (perks.speed ?? 1);
    this.coverMax = COVER * (perks.cover ?? 1);
    this.knock = perks.pips ?? 1;
    this.t = 0;
    this.phase = 'sneak';           // sneak, caught, escape, done
    this.events = [];
    this.me = { p: level.start, d: level.up, still: 0, hide: 0, begun: false, cover: 1, burnt: false, grace: 0, wade: false, go: 0 };
    this.guards = this.level.guards.map((g, i) => {
      const at = pose(g, g.phase || 0);
      return { ...g, i, clock: g.phase || 0, p: at.p, d: at.d, alert: 0, sees: 0, out: 0, fled: false, wander: 0 };
    });
    this.picks = this.level.picks.map((v) => ({ v, taken: false }));
    this.pips = this.level.pips.map((v) => ({ v, taken: false }));
    this.got = 0;                    // pips
    this.splats = 0;
    this.bonks = 0;
    this.left = 0;                   // seconds left in the escape
    this.wait = 0;
    this.back = level.start;         // where you come back after a splat
    this.escaped = false;
  }

  say(type, more) { this.events.push({ type, ...more }); }
  drain() { const e = this.events; this.events = []; return e; }
  get remaining() { return this.picks.filter((p) => !p.taken).length; }
  get hidden() { return this.me.hide >= 1 && !this.me.burnt; }

  /** The next place worth walking to: the nearest pick, or the cup when they are all out. */
  goal() {
    if (this.phase === 'escape') return this.level.start;
    let best = null, far = 9;
    for (const k of this.picks) if (!k.taken) { const a = angle(this.me.p, k.v); if (a < far) { far = a; best = k.v; } }
    return best;
  }

  /** dir: direction on the ground (unit vector) or null when the finger is up. */
  step(dt, dir) {
    if (this.phase === 'done') return;
    this.t += dt;
    if (this.phase === 'caught') {
      this.guardsStep(dt, true);
      this.wait -= dt;
      if (this.wait <= 0) this.comeBack();
      return;
    }
    this.walkStep(dt, dir);
    if (this.phase === 'escape') this.panicStep(dt); else this.guardsStep(dt, false);
    if (this.phase === 'caught') return;
    this.touchStep();
    if (this.phase === 'escape') {
      this.left -= dt;
      if (angle(this.me.p, this.level.start) * this.R < REACH_CUP) this.finish(true);
      else if (this.left <= 0) this.finish(false);
    }
  }

  walkStep(dt, dir) {
    const me = this.me;
    if (dir) {
      me.begun = true;
      if (me.still > 0.15 && me.hide > 0) this.say('unhide');
      me.still = 0;
      me.hide = 0;
      me.go = Math.min(1, me.go + dt * 9);
      if (me.grace > 1) me.grace = 1;
      dir = flat(me.p, dir);
      me.wade = this.level.jam.some((j) => angle(me.p, j.v) * this.R < j.r);
      const sp = this.speed * (me.wade ? 0.5 : 1) * (0.55 + 0.45 * me.go);
      const w = walk(me.p, dir, (sp * dt) / this.R);
      const p = pushOut(w.p, BODY, this.level.blocks, this.R);
      const want = flat(p, w.d);
      const old = carry(me.p, me.d, p);
      const by = between(p, old, want);
      me.d = turn(p, old, clamp(by, -14 * dt, 14 * dt));
      me.p = p;
    } else {
      me.go = 0;
      const was = me.hide;
      me.still += dt;
      if (!me.burnt && me.begun) me.hide = clamp((me.still - 0.05) / 0.13, 0, 1);
      if (was < 1 && me.hide >= 1 && this.t > 0.3) this.say('hide');
    }
    if (me.grace > 0) me.grace -= dt;
    if (me.burnt && me.cover > 0.35) me.burnt = false;
  }

  guardsStep(dt, frozen) {
    const me = this.me;
    let underLight = false;
    for (const g of this.guards) {
      if (g.out) { g.out += dt; continue; }
      const see = !frozen && me.grace <= 0 ? lit(g.kind, g, me.p, this.level.blocks, this.R) : 0;
      const L = LIGHTS[g.kind];
      const fooled = see && L.fooled && this.hidden;
      g.fooled = !!fooled;
      if (fooled) underLight = true;
      if (see && !fooled) {
        if (g.alert === 0) this.say('spotted', { i: g.i });
        g.alert += dt * (see > 1.62 ? 7 : 1.1 + see * 1.9);
        g.sees = 0.35;
      } else {
        g.alert = Math.max(0, g.alert - dt * 1.7);
        g.sees = Math.max(0, g.sees - dt);
      }
      if (g.alert >= 1 && !frozen) { this.caught(g.i); return; }
      if (g.alert > 0.12 && see && !fooled) {
        const by = between(g.p, g.d, toward(g.p, me.p));   // it stops and looks at you
        if (g.kind !== 'mill') g.look = (g.look || 0) + clamp(by, -2.2 * dt, 2.2 * dt);
      } else {
        g.clock += dt;
        if (g.look) g.look = Math.abs(g.look) < 0.02 ? 0 : g.look * Math.exp(-dt * 6);
      }
      const at = pose(g, g.clock);
      g.p = at.p;
      g.d = g.look ? turn(at.p, at.d, g.look) : at.d;
      g.still = !!at.still;
    }
    if (underLight) {
      me.cover -= dt / this.coverMax;
      if (me.cover <= 0) { me.cover = 0; me.burnt = true; me.hide = 0; this.say('burnt'); }
    } else me.cover = Math.min(1, me.cover + dt / 1.6);
    me.lit = underLight;
  }

  panicStep(dt) {
    this.me.cover = 1;
    this.me.lit = false;
    for (const g of this.guards) {
      if (g.out) { g.out += dt; continue; }
      g.alert = 0;
      if (g.kind === 'mill') { g.d = turn(g.p, g.d, dt * 9); continue; }
      g.wander -= dt;
      if (g.wander <= 0) { g.wander = 0.4 + ((g.i * 37 + Math.floor(this.t * 10)) % 10) / 12; g.veer = (((g.i * 53 + Math.floor(this.t * 7)) % 11) - 5) * 0.7; }
      const d = turn(g.p, g.d, g.veer * dt);
      const w = walk(g.p, d, (3.1 * dt) / this.R);
      const p = pushOut(w.p, GUARD_BODY, this.level.blocks, this.R);
      if (angle(p, w.p) > 1e-4) g.veer = 4;
      g.d = flat(p, w.d);
      g.p = p;
      g.still = false;
    }
  }

  touchStep() {
    const me = this.me, R = this.R;
    for (const g of this.guards) {
      if (g.out || !LIGHTS[g.kind].bonk || me.grace > 0.6) continue;
      if (angle(me.p, g.p) * R > REACH_BONK) continue;
      if (this.phase !== 'escape' && g.alert > 0.55) continue;
      if (this.hidden && g.kind === 'ketchup' && this.phase !== 'escape') continue;
      g.out = 1e-6;
      g.push = flat(g.p, mix(toward(me.p, g.p), 1, me.d, 0.6));
      this.bonks++;
      const pay = Math.round((g.kind === 'ketchup' ? 8 : 5) * this.knock);
      this.got += pay;
      this.say('bonk', { i: g.i, pay });
      if (me.hide > 0) { me.hide = 0; me.still = -0.25; }
    }
    if (me.grace <= 0) for (const s of this.level.spikes) {
      if (spikeUp(s, this.t) && angle(me.p, s.v) * R < s.r + 0.2) { this.say('ouch'); this.caught(-1); return; }
    }
    for (const c of this.pips) if (!c.taken && angle(me.p, c.v) * R < REACH_PIP) { c.taken = true; this.got += this.knock; this.say('pip', { v: c.v }); }
    if (this.phase !== 'sneak') return;
    this.picks.forEach((k, i) => {
      if (k.taken || angle(me.p, k.v) * R > REACH_PICK) return;
      k.taken = true;
      this.back = me.p;
      const n = this.remaining;
      this.say('pick', { i, left: n });
      if (!n) {
        this.phase = 'escape';
        this.left = this.leftMax = this.level.escape;
        me.grace = 0;
        this.say('escape');
      }
    });
  }

  caught(by) {
    this.phase = 'caught';
    this.wait = 1.05;
    this.splats++;
    this.say('caught', { by });
  }

  comeBack() {
    const me = this.me;
    this.phase = this.remaining ? 'sneak' : 'escape';
    me.d = carry(me.p, me.d, this.back);
    me.p = this.back;
    Object.assign(me, { still: 1, hide: 1, cover: 1, burnt: false, grace: 99 });   // safe until you move, then for one second
    for (const g of this.guards) { g.alert = 0; g.sees = 0; g.look = 0; }
    this.say('back');
  }

  finish(ok) {
    this.phase = 'done';
    this.escaped = ok;
    this.say('done', { ok });
  }

  /** 3 = no splats and out in time, 2 = one slip, 1 = got there. */
  get stars() { return clamp(3 - this.splats - (this.escaped ? 0 : 1), 1, 3); }
}
