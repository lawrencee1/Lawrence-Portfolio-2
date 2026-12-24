// The opponent's brain: decides what to do and draws it as a BodyPose, sixty times a second.
// Every arm is a fist path in space solved back to elbow and shoulder, so punches really travel to
// where the player was when they were launched, and a head that has moved is really missed.
// Local space here = the robot's own facing frame in world metres, origin at its group.
import * as THREE from '../../vendor/three/three.bundle.min.js';
import { slerpDir } from '../pose.js';
import { fighter } from './roster.js';

const { clamp, lerp } = THREE.MathUtils;
const V3 = THREE.Vector3;
const smooth = (x) => (x = clamp(x, 0, 1), x * x * (3 - 2 * x));

/** Small seedable random source (mulberry32). */
export function makeRng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** World point into the facing frame of a group turned by `yaw`, and back. */
export function toLocal(out, p, pos, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw), x = p.x - pos.x, z = p.z - pos.z;
  return out.set(x * c - z * s, p.y - pos.y, x * s + z * c);
}
export function toWorld(out, p, pos, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw), { x, z } = p;
  return out.set(x * c + z * s + pos.x, p.y + pos.y, z * c - x * s + pos.z);
}

const D = new V3(), P = new V3(), E = new V3();
/** Two-bone arm: directions that put the fist at `target`. `pole` is where the elbow wants to be. */
export function solveArm(arm, shoulder, target, pole, l1, l2) {
  D.subVectors(target, shoulder);
  const d = clamp(D.length(), Math.abs(l1 - l2) + 0.12 * l1, 0.996 * (l1 + l2));
  if (D.lengthSq() < 1e-8) D.set(0, 0, -1); else D.normalize();
  P.copy(pole).addScaledVector(D, -pole.dot(D));
  if (P.lengthSq() < 1e-6) P.set(0, -1, 0).addScaledVector(D, D.y);
  P.normalize();
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  E.copy(D).multiplyScalar(a).addScaledVector(P, h);
  arm.u.copy(E).normalize();
  arm.f.copy(D).multiplyScalar(d).sub(E).normalize();
  arm.h.copy(arm.f);
  return arm;
}

/** Critically damped spring: smooth position and velocity whatever the target does. */
class Spring {
  constructor(x = 0) { this.x = x; this.v = 0; }
  to(target, w, dt) {
    const j = this.x - target, k = this.v + j * w, e = Math.exp(-w * dt);
    this.x = target + (j + k * dt) * e;
    this.v = (this.v - k * w * dt) * e;
    return this.x;
  }
}

// Shapes of the punches. Offsets are (outward, up, back) in human metres; outward is away from the
// body's middle on the punching side. `ctrl` bends the path on its way into the target.
const PUNCH = {
  j: { name: 'jab', high: 0.1, near: 0.5, rise: 0.2, at: 'head', wind: [.03, -.05, -.17], ctrl: null, pole: [.35, -1, .15], yaw: [.16, .34], lean: [-.02, .08], dip: [.01, .01], roll: 0 },
  c: { name: 'cross', high: 0.1, near: 0.5, rise: 0.25, at: 'head', wind: [.10, -.05, -.07], ctrl: null, pole: [.5, -1, .2], yaw: [.42, .60], lean: [-.05, .12], dip: [.03, .02], roll: .05 },
  h: { name: 'hook', high: 0.35, near: 0.25, rise: 0.75, at: 'head', wind: [.34, -.02, -.02], ctrl: [.44, .02, .06], pole: [1, -.05, .35], yaw: [.62, .66], lean: [-.02, .06], dip: [.05, .01], roll: .10 },
  u: { name: 'uppercut', high: 0, near: 0.7, rise: 0, at: 'head', wind: [.07, -.46, -.05], ctrl: [.03, -.40, .30], pole: [.25, -1, .5], yaw: [.42, .42], lean: [.16, -.10], dip: [.17, -.02], roll: .14 },
  b: { name: 'body', high: 0, near: 0.3, rise: 0.0, at: 'belly', wind: [.24, -.32, -.02], ctrl: [.32, -.04, .14], pole: [.9, -.7, .4], yaw: [.46, .50], lean: [.14, .24], dip: [.16, .13], roll: .12 },
};
export const punchName = (kind) => PUNCH[kind].name;

const parseCombo = ([weight, text], phase = 1) => ({
  weight, phase, moves: text.split(' ').map((m) => ({ side: m[0] === 'L' ? 0 : 1, kind: m[1], feint: m[2] === '?' })),
});

class Hand {
  constructor(side) {
    this.side = side; this.s = side ? 1 : -1;
    this.gx = new Spring(); this.gy = new Spring(); this.gz = new Spring();
    this.fist = new V3(); this.pole = new V3(this.s * .3, -1, 0);
    this.shoulder = new V3(); this.guard = new V3();
    // the punch in flight, reused
    this.kind = 'j'; this.def = PUNCH.j; this.stage = 'none';   // none | wind | strike | back
    this.t = 0; this.wind = .5; this.strike = .15; this.recover = .35; this.lock = .2;
    this.feint = false; this.locked = false; this.touched = false; this.miss = 0;
    this.from = new V3(); this.back = new V3(); this.end = new V3(); this.err = new V3();
    this.aim = new V3();                                        // world point the punch was launched at
    this.spot = new V3(); this.stand = new V3();                // same, and the target itself, from the player's own feet
  }
  at(stage) { return this.hands[0].stage === stage || this.hands[1].stage === stage; }
  get busy() { return this.stage !== 'none'; }
}

const T = new V3(), W = new V3(), C = new V3(), S = new V3(), H = new V3(), e3 = new THREE.Euler(0, 0, 0, 'YXZ');
const CALM = new Set(['intro', 'rest', 'cheer']);

export class Brain {
  constructor(foeId, rng = Math.random, { practice = false, warn = null } = {}) {
    this.id = foeId; this.rng = rng; this.practice = practice;
    /** For a player in front of a camera: longer warnings, and punches aimed at where they usually stand (RULES.warn). */
    this.warn = warn;
    const t = this.tune = fighter(foeId).tune;
    this.combos = t.combos.map((c) => parseCombo(c)).concat((t.phase2?.extra ?? []).map((c) => parseCombo(c, 2)));
    this.hands = [new Hand(0), new Hand(1)];
    this.s = Object.fromEntries(['x', 'y', 'z', 'yaw', 'pitch', 'roll', 'hip', 'hy', 'hp', 'gh', 'rise', 'ear'].map((k) => [k, new Spring()]));
    this.s.gh.x = t.guard;
    /** What the feet should do, read by Fight: extra gap (m), circling speed (m/s), lunge (m). */
    this.move = { gap: .3, circle: 0, lunge: 0 };
    /** Hands whose announced punch will not come after all. Read and cleared by Fight. */
    this.dropped = [false, false];
    /** Telegraph of this update, or null. Read by Fight. */
    this.cue = null; this._cue = { punch: 'jab', hand: 'L', ms: 0 };
    this.time = 0; this.mood = 'guard'; this.moodT = 0;
    this.wait = t.first; this.queue = null; this.qi = 0; this.qWait = 0;
    this.phase2 = false; this.enraged = false; this.warm = 1;
    this.ghBias = 0; this.ghBiasT = 0; this.openT = 0; this.hurtT = 0; this.steady = 0; this.pressure = 0; this.escapeT = 0; this.escapeWait = 0;
    this.block = 0; this.def = { type: '', side: 1, t: 0, delay: 0, on: false }; this.defWait = 0;
    this.rep = { key: '', n: 0, last: -9, every: 1, planned: 0 }; this.habitDuck = 0; this.quiet = 0;
    // Rhythm of the player's hands: how evenly spaced they are (0..1), the beat, and which hand is due next.
    this.drum = { even: 0, beat: .6, last: -9, hand: 'L', planned: 0 }; this.shell = 0; this.shellWait = 0; this.answer = 0;
    /** Ebb and flow: 'probe' feels for an opening, 'press' walks forward throwing, 'breathe' steps off. `heat` is who has the upper hand, -1..1. */
    this.tide = 'probe'; this.tideT = 3; this.heat = 0; this.weaveT = 2; this.fakeT = 0; this.fakeWait = 2; this.rockT = this.rockFor = 0;
    /** 1 fresh, less with every dig to the body: slower feet, fewer slips. Comes back slowly. */
    this.legs = 1; this.slow = this.heavyLegs = false; this.breather = 0; this.foldT = 0; this.bareT = 0;
    this.blindT = 0; this.blindHand = ''; this.read = null; this.wise = null;
    this.stepOut = false; this.stepT = t.first + 1; this.circleDir = rng() < .5 ? -1 : 1; this.circleT = 2; this.circleV = new Spring();
    this.lunge = new Spring(); this.breath = rng() * 6; this.beat = rng() * 6; this.wander = rng() * 50;
    // body measurements, learned from the robot's own volumes
    this.cal = { ready: false, l1: .4, l2: .5, half: .25, up: .7, o: new V3(), headY: 2 };
    this.prevU = [new V3(), new V3()]; this.prevRot = new THREE.Quaternion(); this.prevRoot = new V3();
    this.prevPos = new V3(); this.prevYaw = 0;
  }

  /* ---------- what happened, told by Fight ---------- */

  /** The player has started a real punch with this hand; kind is 'straight' | 'hook' | 'uppercut'. */
  onThreat(hand, kind) {
    const r = this.rep, key = hand + kind, gap = this.time - r.last;
    if (key === r.key && gap < 2.5) { r.n = Math.min(6, r.n + 1); r.every = lerp(r.every, gap, .5); } else { r.key = key; r.n = 0; r.every = .8; }
    r.last = this.time; r.planned = 0; this.quiet = 0;
    if (r.n === 3) this.read = { hand, kind };                     // four the same in a row: it has seen enough of that one
    const d = this.drum, g = this.time - d.last;
    if (g > 1.3) d.even *= .4; else { d.even = clamp(d.even + (Math.abs(g - d.beat) < .2 * d.beat ? .17 : -.34), 0, 1); d.beat = lerp(d.beat, g, .4); }
    d.last = this.time; d.hand = hand; d.planned = 0;
    this.defend(hand, kind, this.tune.react * (1 - .12 * r.n));
  }
  onHit(part, strength, heavy, counter, low = part !== 'head') {
    const t = this.tune, head = part === 'head';
    this.pressure += .15 + 1.2 * strength; this.heat = Math.max(-1, this.heat - .10 - .28 * strength);
    this.ghBias = head ? .55 * t.cover : -.42; this.ghBiasT = head ? 1.1 : 1.3;
    this.openT = Math.max(0, this.openT - .25);
    const poise = t.poise + (this.phase2 ? .15 : 0);
    // Halfway through a punch it takes a real one to stop it. Taps on a machine that is already coming only cost the player a guard.
    const late = this.warn && this.loading;
    if (!head) {
      if (low) this.foldT = .5;                                    // a real dig bends it in the middle, a punch that dropped a little does not
      this.legs = Math.max(.25, this.legs - (.07 + .16 * strength) * t.belly * (low ? 1 : .3));
      if (this.legs < .55 && !this.slow) this.slow = this.heavyLegs = true;
    }
    if ((late ? heavy || strength > poise + .2 : strength > poise || heavy || (counter && strength > .3)) && this.steady <= 0) {
      this.steady = 1.1 + t.poise;                               // cannot be frozen by a stream of punches
      this.hurtT = .24 + .38 * strength;
      this.queue = null; this.wait = Math.max(this.wait, .3);
      for (const h of this.hands) if (h.stage === 'wind') this.pull(h, .3);
    }
    if (this.mood === 'taunt') this.setMood('guard');
    if (head && this.rng() > t.cover) { this.stepOut = true; this.stepT = .7; }           // some cover up, some leave
  }
  /** The knees go. Called by Fight, which keeps the count of clean damage. */
  rock(seconds) {
    this.rockT = this.rockFor = seconds; this.queue = null; this.shell = this.block = this.escapeT = 0; this.def.on = false; this.wait = Math.max(this.wait, seconds + .15); this.stepOut = true; this.stepT = seconds + .5;
    this.tide = 'breathe'; this.tideT = seconds + .8; if (this.mood !== 'guard') this.setMood('guard');
    for (const h of this.hands) if (h.stage === 'wind') this.pull(h, .3);
  }
  /** A jab in the face or on the gloves: for a moment it does not see what the other hand is doing. The third lazy one in a row blinds nobody. */
  onJab(other, seconds) { if (this.rep.n < 2) { this.blindT = seconds; this.blindHand = other; } }
  /** My own punch: landed, blocked or slipped. */
  onLanded(side) { this.hands[side].touched = true; this.heat = Math.min(1, this.heat + .22); }
  onBlocked(side) { this.hands[side].touched = true; this.openT = Math.max(this.openT, .18); }
  onWhiff(side) {
    const whiff = this.tune.whiff + (this.warn?.open ?? 0);
    this.openT = Math.max(this.openT, whiff); this.queue = null;
    if (this.warn) for (const h of this.hands) if (h.stage === 'wind') this.pull(h, .35);       // the rest of the combination dies with it: who got out of the way may hit back
    this.hands[side].recover *= 1.35; this.wait = Math.max(this.wait, whiff + .15);
  }
  /** The player's punch was slipped or stopped cold: a fighter with nerve answers it. */
  onAnswer(chance) {
    if (this.queue || this.hurtT > 0 || this.openT > 0 || this.rng() > this.tune.nerve * chance) return;
    this.wait = Math.min(this.wait, .02); this.answer = .5; if (this.mood !== 'guard') this.setMood('guard');
  }
  /** True while both gloves are up on purpose. */
  get shelled() { return this.shell > 0 || this.block > 0; }
  /** About to launch: hit it now and it feels it. */
  get early() { for (const h of this.hands) if (!h.feint && h.stage === 'wind' && h.wind - h.t < (this.warn ? .32 : .5 * h.wind)) return true; return false; }
  /** Committed to a punch. */
  get loading() { for (const h of this.hands) if (!h.feint && ((h.stage === 'wind' && h.wind - h.t < (this.warn ? .32 : .5 * h.wind)) || h.stage === 'strike')) return true; return false; }
  /** An arm that is punching or still coming home guards nothing. */
  tied(side) { const h = this.hands[side]; return h.stage === 'strike' || (h.stage === 'wind' && h.t > .4 * h.wind) || (h.stage === 'back' && h.t < .6 * h.recover); }
  /** World point a hand was launched at, or null when it is not punching. */
  aimOf(side) { const h = this.hands[side]; return h.busy && h.locked && !h.feint ? h.aim : null; }
  /** How far the target has moved by itself since the launch (metres), steps of the whole robot not counted. */
  slipped(side, other) {
    const h = this.hands[side], v = other.volumes;
    return H.subVectors((h.def.at === 'head' ? v.head : v.belly).c, other.group.position).distanceTo(h.stand);
  }
  targetOf(side) { return this.hands[side].def.at; }
  punchOf(side) { return this.hands[side].def.name; }
  striking(side) { return this.hands[side].stage === 'strike'; }
  /** True while this hand can still do harm: striking or just arrived, and not yet spent. */
  dangerous(side) { const h = this.hands[side]; return !h.touched && !h.feint && (h.stage === 'strike' || (h.stage === 'back' && h.t < .08)); }
  /** Nothing more on its way for now. */
  get finished() { return !this.at('wind') && (!this.queue || this.qi >= this.queue.length); }
  /** This hand has gone all the way and touched nothing. */
  past(side) { const h = this.hands[side]; return !h.touched && !h.feint && h.stage === 'back' && h.t >= .02; }
  get open() { return this.openT > 0 || this.rocked; }
  get rocked() { return this.rockT > 0; }
  /** Both gloves up around the ears on purpose, or still there after a knock on the head: nothing gets in upstairs. */
  get covering() { return this.rockT <= 0 && !this.busy && (this.shell > .2 || this.escapeT > .2 || (this.ghBiasT > .2 && this.ghBias > .3)) && this.guardLevel > .8; }
  /** 0 hanging low, 1 covering the face. */
  get guardLevel() { return this.s.gh.x; }
  at(stage) { return this.hands[0].stage === stage || this.hands[1].stage === stage; }
  get busy() { return this.hands[0].busy || this.hands[1].busy; }

  reset() {
    for (const h of this.hands) if (h.busy) this.pull(h, .35);
    this.queue = null; this.wait = this.tune.first; this.def.on = false; this.openT = this.hurtT = this.pressure = 0;
    this.setMood('guard'); this.stepOut = false; this.stepT = this.tune.first + 1.5; this.quiet = 0;
    this.shell = this.shellWait = this.answer = this.rockT = this.heat = this.foldT = this.bareT = this.blindT = 0; this.legs = Math.max(this.legs, .7); this.tide = 'probe'; this.tideT = 2.5 + 2 * this.rng(); this.drum.even = 0;
  }

  /* ---------- the frame ---------- */

  update(dt, view, out) {
    this.time += dt; this.cue = null; this.wise = this.read; this.read = null;
    this.measure(view, dt);
    const fighting = view.phase === 'fighting' && view.active;
    this.timers(dt, view);
    if (fighting) this.think(dt, view); else if (view.phase !== 'fighting') this.idle(view);
    this.punches(dt, view);
    this.pose(dt, view, out);
    return out;
  }

  /** Learn shoulder positions and arm lengths from the volumes of the last applied pose. */
  measure(view, dt) {
    const { self } = view, v = self.volumes, c = this.cal, first = !c.ready, L = v.foreL, R = v.foreR;
    if (first) {
      this.prevPos.copy(self.group.position); this.prevYaw = self.group.rotation.y;
      const { dims } = self.design;
      c.l1 = dims.upperArm; c.l2 = L.a.distanceTo(L.b) + Math.min(L.b.distanceTo(v.fistL.c), L.a.distanceTo(v.fistL.c));
      c.up = dims.shoulderY < dims.torsoLen * 1.2 ? dims.shoulderY : dims.torsoLen * .92;   // above the waist, not the deck
    }
    if (self.down) return;
    const k = first ? 1 : 1 - Math.exp(-7 * dt);
    if (first && this.prevU[0].lengthSq() === 0) { this.prevU[0].copy(view.lastPose.armL.u); this.prevU[1].copy(view.lastPose.armR.u); this.prevRot.copy(view.lastPose.torso); this.prevRoot.copy(view.lastPose.root); }
    // The elbow is the end of the forearm further from the fist.
    const eL = L.a.distanceToSquared(v.fistL.c) > L.b.distanceToSquared(v.fistL.c) ? L.a : L.b;
    const eR = R.a.distanceToSquared(v.fistR.c) > R.b.distanceToSquared(v.fistR.c) ? R.a : R.b;
    toLocal(S, eL, this.prevPos, this.prevYaw).addScaledVector(this.prevU[0], -c.l1);
    toLocal(H, eR, this.prevPos, this.prevYaw).addScaledVector(this.prevU[1], -c.l1);
    c.half += (S.distanceTo(H) / 2 - c.half) * k;
    S.add(H).multiplyScalar(.5).sub(T.set(0, c.up, 0).applyQuaternion(this.prevRot)).addScaledVector(this.prevRoot, -self.scale);
    c.o.lerp(S, k);
    const headY = v.head.c.y - this.prevRoot.y * self.scale;
    c.headY = first ? headY : lerp(c.headY, Math.max(headY, c.headY - .02), 1 - Math.exp(-1.2 * dt));
    c.ready = true;
  }

  timers(dt, view) {
    const drop = (k) => { if (this[k] > 0) this[k] = Math.max(0, this[k] - dt); };
    drop('ghBiasT'); drop('openT'); drop('hurtT'); drop('escapeT'); drop('escapeWait'); drop('defWait'); drop('steady'); drop('shell'); drop('shellWait'); drop('answer'); drop('rockT'); drop('fakeT'); drop('foldT'); drop('blindT');
    this.legs = Math.min(1, this.legs + .035 * dt); if (this.legs > .8) this.slow = false; drop('breather');
    this.heat *= Math.exp(-.22 * dt); if (this.time - this.drum.last > 1.3) this.drum.even = Math.max(0, this.drum.even - dt);
    this.moodT += dt; this.quiet += dt;
    this.pressure = Math.max(0, this.pressure - .55 * dt);
    this.block = Math.max(0, this.block - dt);
    this.habitDuck = Math.max(0, this.habitDuck - .05 * dt);
    if (this.tune.phase2 && !this.phase2 && view.health < this.tune.phase2.at) { this.phase2 = true; this.wait = 1.1; this.queue = null; this.setMood('taunt'); }
    if (view.health < .24) this.enraged = true;        // cornered: everybody swings harder at the end
  }

  setMood(m) { this.mood = m; this.moodT = 0; }

  idle(view) {
    this.queue = null; this.def.on = false;
    for (const h of this.hands) if (h.stage === 'wind' || h.stage === 'strike') this.pull(h, .4);
    const m = view.phase === 'intro' ? 'intro' : view.won ? 'cheer' : view.phase === 'fighting' ? 'guard' : 'rest';
    if (this.mood !== m) this.setMood(m);
    this.move.gap = .35; this.move.circle = 0;
  }

  /* ---------- decisions ---------- */

  think(dt, view) {
    const t = this.tune, rng = this.rng, p2 = this.phase2 ? t.phase2 : null, tired = view.steam < .22;
    const warm = this.warm = t.warm[Math.min(view.round, t.warm.length) - 1];          // it takes a round to work somebody out
    if (CALM.has(this.mood)) this.setMood('guard');
    if (this.mood === 'taunt' && this.moodT > 1.25) this.setMood('guard');
    // Out of steam: hands down, a step back, blowing. Everybody gets there who throws a lot, and sooner with a few digs to the body.
    if (tired && this.mood === 'guard' && !this.queue && this.breather <= 0 && this.rockT <= 0) this.setMood('tired');
    if (this.mood === 'tired' && ((view.steam > .6 && this.moodT > 1.4) || this.moodT > 3)) { this.setMood('guard'); this.breather = 9; }

    // The player keeps throwing the same punch on the same beat: be gone before it arrives.
    const r = this.rep, d = this.drum;
    if (r.n >= 2 && !r.planned && this.time > r.last + r.every - .20 && this.time < r.last + r.every + .25) {
      r.planned = 1;
      if (rng() < t.learn * r.n * 1.6) this.defend(r.key[0], r.key.slice(1), 0, true);
    }
    // Different punches on an even beat are no harder to read: move on the beat, answer in the gap.
    if (d.even > .5 && !d.planned && this.time > d.last + d.beat - .17 && this.time < d.last + d.beat + .2) {
      d.planned = 1;
      if (rng() < t.read * d.even) this.defend(d.hand === 'L' ? 'R' : 'L', 'straight', 0, true);
    }
    // Light feet keep the head moving in range, punch or no punch.
    if (t.weave && (this.weaveT -= dt) <= 0) { this.weaveT = (.6 + 1.2 * rng()) / (t.weave * this.legs); if (!this.stepOut && !this.busy) this.defend(rng() < .5 ? 'L' : 'R', 'straight', 0, true); }

    // A storm of punches: let it break on the gloves, then answer through it.
    if (view.otherRush > t.shell.at / warm && this.shellWait <= 0 && this.shell <= 0 && this.rockT <= 0 && !this.at('strike')) {
      this.shell = lerp(t.shell.hold[0], t.shell.hold[1], rng()); this.shellWait = this.shell + t.shell.rest * (1 - .6 * d.even); this.queue = null;
      for (const h of this.hands) if (h.stage === 'wind') this.pull(h, .2);
      this.wait = this.shell; this.answer = this.shell + .5; if (this.mood !== 'guard') this.setMood('guard');
      if (rng() < t.shell.leave) { this.stepOut = true; this.stepT = this.shell; }
    }
    if (this.shell > 0 && view.otherWinded) { this.shell = 0; this.wait = 0; this.stepOut = false; }
    // Too much coming in clean: shell up and leave.
    if (this.pressure > 2.1 && this.rockT <= 0 && this.escapeWait <= 0) {
      this.escapeT = .9; this.escapeWait = 4.5; this.pressure = .6; this.stepOut = true; this.stepT = 1.3;
      if (!this.at('strike')) { this.queue = null; this.wait = Math.max(this.wait, .7 - .4 * t.nerve); }
    }

    // Feet: the tide sets the distance, with small steps in and out on top, circling all the time.
    if ((this.tideT -= dt) <= 0) this.turn(view);
    if ((this.stepT -= dt) <= 0) { this.stepOut = !this.stepOut; this.stepT = this.stepOut ? .5 + rng() * .7 : lerp(t.stay[0], t.stay[1], rng()); }
    if ((this.circleT -= dt) <= 0) { this.circleT = 1.8 + rng() * 3.2; if (rng() < .6) this.circleDir *= -1; }
    const attacking = this.queue || this.busy, away = this.tide === 'breathe' || this.stepOut;
    this.move.gap = attacking || (this.tide === 'press' && !this.stepOut) ? t.inOut[0] : away ? t.inOut[1] : lerp(t.inOut[0], t.inOut[1], .35);
    // Half a step in with a dip and a twitch of the shoulders, and nothing behind it.
    if (!attacking && this.mood === 'guard' && this.shell <= 0 && this.rockT <= 0 && this.tide !== 'breathe' && (this.fakeWait -= dt) <= 0) { this.fakeWait = (1.1 + 1.7 * rng()) / (.6 + t.nerve); this.fakeT = .3; }
    if (this.fakeT > 0) this.move.gap = t.inOut[0] - .10;
    if (this.mood === 'tired') this.move.gap = t.inOut[1];
    this.move.circle = this.circleV.to(attacking || this.mood === 'taunt' ? 0 : this.circleDir * t.circle * this.legs * (this.tide === 'breathe' ? 1.6 : 1), 3, dt);

    this.bareT = view.bare ? this.bareT + dt : 0;              // hands down in front of it for more than a moment: it comes
    if (this.queue) return this.runCombo(dt, view);
    const push = this.tide === 'press' ? t.tide.push : this.tide === 'breathe' ? 1.7 : 1;
    const tempo = (p2 ? p2.pause : 1) / warm * (this.enraged ? .75 : 1) * push * (1 - .3 * view.late) * (view.otherWinded ? lerp(1, .5, warm) : 1) * (this.practice ? 1.5 : 1)
      * (this.warn ? t.cam.pause : 1) * (view.otherHurt ? .55 : 1) * (this.bareT > .6 ? .6 : 1) * (1 - .4 * view.hiding) * (1.45 - .45 * this.legs);
    this.wait -= dt / (this.answer > 0 ? 1 : tempo);
    if (this.wait > 0 || this.shell > 0 || this.rockT > 0 || this.hurtT > 0 || this.openT > 0 || this.escapeT > 0 || this.mood !== 'guard' || view.gap > view.reach + .55 + (t.inOut[1] > .4 ? .2 : 0)) return;

    if (this.quiet > 4.5 && view.health > .5 && this.heat > -.2 && rng() < .3 && !this.practice) { this.setMood('taunt'); this.quiet = 0; this.wait = 1.2 + rng() * .5; return; }
    // Pick a combination, leaning away from what the player covers and toward what they leave open.
    // In front of a camera the gloves are up nearly all the time: more digs, but not only digs, or ducking is never worth it.
    let sum = 0, pick = null;
    for (let pass = 0; pass < 2; pass++) {
      let left = pass ? rng() * sum : 0;
      for (const c of this.combos) {
        if (c.phase === 2 && !p2) continue;
        let w = c.weight;
        for (const m of c.moves) {
          if (view.otherGuard > .6) w *= m.kind === 'b' ? (this.warn ? 1.2 : 1.7) : m.kind === 'u' || m.kind === 'h' ? 1.3 : m.kind === 'j' ? .8 : .9;
          if (view.hiding > .3) w *= m.kind === 'b' ? 1.25 : m.kind === 'j' ? .7 : 1.1;             // digs at whoever only hides
          if (this.bareT > .6 || view.otherHurt) w *= m.kind === 'b' ? .4 : m.kind === 'j' ? .8 : 1.3;
          if (this.habitDuck > .5) w *= m.kind === 'u' ? 2 : m.kind === 'b' ? 1.4 : 1;
        }
        if (this.answer > 0) w *= c.moves[0].feint ? .1 : c.moves.length > 1 ? 2 : 1;                // no games when there is an opening
        else if (this.tide === 'press') w *= c.moves.length > 1 ? 1.6 : .8; else w *= c.moves.length > 2 ? .5 : c.moves[0].feint ? 1.7 : 1.2;
        if (this.enraged) w *= c.moves.length > 1 ? .6 : 1.5;
        if (view.steam < .45 && c.moves.length > 2) w *= .3;
        if (!pass) sum += w; else if ((left -= w) <= 0) { pick = c; break; }
      }
    }
    this.queue = (pick ?? this.combos[0]).moves; this.qi = 0; this.qWait = 0;
    this.wait = lerp(t.pause[0], t.pause[1], rng());
    if (this.answer > 0) { this.answer = 0; this.steady = Math.max(this.steady, .5 + .55 * this.queue.length); }       // braced: taps will not stop this one
  }

  /** The fight swells and falls back. Whoever has the upper hand, the clock and the cards decide what comes next. */
  turn(view) {
    const t = this.tune, rng = this.rng, eager = t.tide.press + (view.otherHurt ? .5 : 0) + .3 * view.hiding + .3 * this.heat + .35 * view.late + .15 * view.behind + (view.otherWinded ? .5 : 0) + (this.phase2 ? .15 : 0);
    const was = this.tide;
    this.tide = was === 'press' ? (rng() < .3 + .3 * view.late ? 'probe' : 'breathe') : rng() < eager ? 'press' : was === 'breathe' ? 'probe' : 'breathe';
    this.tideT = (this.tide === 'press' ? lerp(3.2, 6, rng()) * (1 + .4 * view.late) : this.tide === 'breathe' ? lerp(1.3, 2.4, rng()) * (1 - .4 * view.late) : lerp(2, 4, rng())) * t.tide.long;
    if (this.tide === 'press') { this.stepOut = false; this.stepT = this.tideT; this.wait = Math.min(this.wait, .3); }
  }

  runCombo(dt, view) {
    if (this.qi >= this.queue.length) { if (!(this.at('wind') || this.at('strike'))) this.queue = null; return; }
    if ((this.qWait -= dt) > 0) return;
    const m = this.queue[this.qi], h = this.hands[m.side];
    if (h.busy) return;
    if (view.steam < .06 && this.qi) { this.queue = null; return; }
    this.launch(h, m, this.qi > 0, view);
    this.qi++;
    this.qWait = m.feint ? h.wind * .55 : h.wind + h.strike + this.tune.link;
  }

  launch(h, m, chained, view) {
    const t = this.tune, rng = this.rng, tempo = (this.phase2 ? 1 / t.phase2.tempo : 1) * (this.practice ? 1.3 : 1) * (view.steam < .2 ? 1.12 : 1);
    h.kind = m.kind; h.def = PUNCH[m.kind]; h.feint = m.feint; h.stage = 'wind'; h.t = 0; h.locked = h.touched = false; h.miss = 0;
    h.strike = t.strike[m.kind] * Math.min(1.15, tempo);
    // `tele` is the whole warning, first twitch to impact.
    h.wind = Math.max(.35, t.tele[m.kind] * tempo * (chained ? t.chain : 1)) - (m.feint ? .08 : 0);
    if (this.warn && !m.feint) h.wind = h.wind * this.warn.scale + this.warn.add * (chained ? .55 : 1);
    h.recover = t.recover * (m.kind === 'j' ? .85 : 1);
    h.lock = h.wind * t.lock;
    h.from.copy(h.fist);
    const e = t.aimError * view.other.scale, a = rng() * 6.283, q = Math.sqrt(rng()) * e;
    h.err.set(Math.cos(a) * q, Math.sin(a) * q, 0);
    if (!m.feint) { this.cue = this._cue; this.cue.punch = h.def.name; this.cue.hand = h.side ? 'R' : 'L'; this.cue.ms = Math.round((h.wind + h.strike) * 1000); }
  }
  pull(h, seconds) { if (h.stage === 'wind' && !h.feint) this.dropped[h.side] = true; h.stage = 'back'; h.t = 0; h.recover = seconds; h.end.copy(h.fist); h.from.copy(h.fist); }

  defend(hand, kind, delay, sure = false) {
    const t = this.tune, d = this.def;
    if (this.defWait > 0 || d.on || this.rockT > 0 || this.openT > 0 || this.hurtT > 0 || this.mood === 'tired' || this.mood === 'taunt') return;
    for (const h of this.hands) if (h.stage === 'strike' || (h.stage === 'wind' && h.t > h.wind * .4)) return;
    const chance = (t.defend + (this.phase2 ? t.phase2.defend : 0) + t.learn * this.rep.n) * (this.practice ? .4 : 1);
    if (!sure && this.rng() > chance * (.35 + .65 * this.legs) * (this.blindT > 0 && hand === this.blindHand ? .35 : 1)) return;
    let x = this.rng(), type = 'block';
    for (const k of ['slip', 'duck', 'back']) if ((x -= t.mix[k]) < 0) { type = k; break; }
    if (type === 'duck' && kind === 'uppercut') type = 'back';
    if (type === 'slip' && kind === 'hook') type = this.rng() < .5 ? 'duck' : 'block';
    d.type = type; d.delay = delay; d.t = 0; d.on = true;
    d.side = hand === 'R' ? 1 : -1;    // the player's right hand comes from my left: lean to my right, outside it
    this.defWait = .5 + .4 * this.rng();
  }

  /* ---------- fists ---------- */

  aimPoint(h, view, out) {
    const v = view.other.volumes, b = h.def.at === 'head' ? v.head : v.belly;
    out.copy(b.c);
    // Finish on the near face of the target, so stepping back half a pace makes it fall short.
    H.subVectors(view.self.volumes.chest.c, b.c).setY(0).normalize();
    out.y += b.r * h.def.high; out.addScaledVector(H, b.r * h.def.near);
    // It punches at the spot the player boxes from. Following every lean would make dodging a guess at its timing.
    if (this.warn && view.dodge) out.addScaledVector(view.dodge, -1);
    return out;
  }

  punches(dt, view) {
    const { self } = view, pos = self.group.position, yaw = self.group.rotation.y, k = self.scale, slow = this.hurtT > 0 ? .6 : 1;
    let need = 0;
    for (const h of this.hands) {
      if (!h.busy) continue;
      h.t += dt * (h.stage === 'wind' ? slow : 1);
      const { def, s } = h;
      if (!h.locked) {
        this.aimPoint(h, view, h.aim);
        if (h.t >= h.lock || h.stage !== 'wind') {
          h.locked = true;
          h.stand.subVectors((def.at === 'head' ? view.other.volumes.head : view.other.volumes.belly).c, view.other.group.position);
          h.aim.x += h.err.x * Math.cos(yaw); h.aim.z -= h.err.x * Math.sin(yaw); h.aim.y += h.err.y;
          if (view.other.volumes.head.c.y < view.otherHeadY - .13 * view.other.scale) this.habitDuck = Math.min(1.5, this.habitDuck + .4);
          h.spot.subVectors(h.aim, view.other.group.position);
        }
      } else {
        h.aim.addVectors(h.spot, view.other.group.position);   // the feet are ours to move, not the player's fault
        // Beaten by a dodge: let the glove be seen to miss.
        if (this.warn && h.stage === 'strike' && !h.touched) { h.miss = Math.min(1, h.miss + dt * 9 * (view.evades?.(h.side) ? 1 : 0)); if (h.miss) h.aim.addScaledVector(view.past, -h.miss); }
      }
      // Pull-back point follows the shoulder, which is turning away with the torso.
      h.back.set(s * def.wind[0], def.wind[1], def.wind[2]).multiplyScalar(k).add(h.shoulder);
      toLocal(T, h.aim, pos, yaw);
      h.back.y += (T.y - h.back.y) * def.rise;                 // loops over a tall opponent's gloves instead of into them
      const dur = h.wind;
      if (h.stage === 'wind') {
        const e = smooth(h.t / (dur * (h.feint ? .55 : .8)));
        h.fist.lerpVectors(h.guard, h.back, e).add(W.subVectors(h.from, h.guard).multiplyScalar(1 - smooth(h.t / (dur * .35))));
        if (h.feint && h.t > dur * .62) this.pull(h, .22);
        else if (h.t >= dur) { h.stage = 'strike'; h.t = 0; h.from.copy(h.fist); }
      } else if (h.stage === 'strike') {
        const x = Math.min(1, h.t / h.strike), e = Math.pow(x, this.tune.ease);
        if (def.ctrl) {
          C.set(s * def.ctrl[0], def.ctrl[1], def.ctrl[2]).multiplyScalar(k).add(T);
          const a = (1 - e) * (1 - e), b = 2 * e * (1 - e), c = e * e;
          h.fist.set(a * h.from.x + b * C.x + c * T.x, a * h.from.y + b * C.y + c * T.y, a * h.from.z + b * C.z + c * T.z);
        } else h.fist.lerpVectors(h.from, T, e);
        if (h.touched || h.t >= h.strike + .05) { h.stage = 'back'; h.t = 0; h.end.copy(h.fist); }
      } else {
        const e = smooth(h.t / h.recover);
        h.fist.lerpVectors(h.end, h.guard, e);
        h.fist.y -= Math.sin(e * Math.PI) * .05 * k;
        if (h.t >= h.recover) h.stage = 'none';
      }
      if ((h.stage === 'wind' && h.t > h.wind * .25 && !h.feint) || h.stage === 'strike')
        need = Math.max(need, (view.lunge ?? this.lunge.x) + Math.hypot(T.x, T.z) - this.range(def, s, T.y - h.shoulder.y, k));
    }
    const holding = (this.at('wind') || this.at('strike'));
    this.move.lunge = this.lunge.to(clamp(need, 0, .8 * k), holding ? 11 : 6, dt);
  }
  /** From the hips to the target when this punch arrives: arm nearly straight, shoulder turned in, body leaning. */
  range(def, s, dy, k) {
    const c = this.cal;
    return this.level(dy) * (def.ctrl ? .80 : .93) + c.half * Math.sin(def.yaw[1] - s * .24) + c.up * Math.sin(.07 + def.lean[1] + 1.1 * (this.hunch || 0)) + .05 * k;
  }
  /** Hips to the near side of a head from which the lead hand arrives long. Read by Fight for the spacing. */
  jabRange(head) { const c = this.cal; return c.ready ? this.range(PUNCH.j, -1, head.c.y - c.o.y - c.up, 1.5) + head.r * .5 : 0; }
  /** How far the arm reaches level with the deck when the target is dy higher or lower. */
  level(dy) { const r = this.cal.l1 + this.cal.l2; return Math.sqrt(Math.max(.2 * r * r, r * r - dy * dy)); }

  /* ---------- body ---------- */

  pose(dt, view, out) {
    const t = this.tune, st = this.s, { self, other } = view, k = self.scale, c = this.cal, tired = this.mood === 'tired' ? 1 : clamp((.35 - view.steam) * 2, 0, .6);
    const wind = 1 - .35 * tired;
    this.beat += dt * t.bob[1] * 6.283 * wind; this.breath += dt * (2.2 + 3.5 * tired); this.wander += dt;
    const w1 = Math.sin(this.wander * .83) * .6 + Math.sin(this.wander * 1.71 + 2) * .4, sw = Math.sin(this.beat * (t.sway[1] / t.bob[1]) * .5 + 1);
    const bounce = Math.abs(Math.sin(this.beat * .5));

    let x = sw * t.sway[0] + .015 * w1, y = -.03 - t.bob[0] * bounce, z = 0, yaw = -.24 + .05 * w1, pitch = -.07 - .035 * tired - .02 * Math.sin(this.breath) * (1 + tired), roll = -sw * t.sway[0] * 1.1;
    let gh = t.guard, fast = 1, stoop = 1, hunch = 0, spread = 0, knock = 0, drop = 0, lift = 0;

    // After a dig the gloves go down to where it hurts. After a jab they only come up once it can see again.
    const dug = this.ghBiasT > 0 && this.ghBias < 0, blind = this.blindT > 0;
    if (this.ghBiasT > 0 && (dug || !blind)) gh += this.ghBias;
    if (this.escapeT > 0 || this.shell > 0) { gh = 1.05; pitch -= .12; y -= .05; if (this.shell > 0) fast = 1.7; }
    if (this.hurtT > 0) { if (!dug && !blind) gh = Math.max(gh, t.guardUp); pitch -= .05; z += .06; roll += .08 * Math.sin(this.wander * 9); }
    if (view.health < .3 && !this.enraged) gh += .22;
    if (this.openT > 0) { gh = -.15; pitch -= .10; z -= .03; roll += .10 * sw; }
    if (this.foldT > 0) { const w = Math.sin(Math.min(1, (.5 - this.foldT) / .12, this.foldT / .38) * Math.PI / 2); pitch -= .20 * w; y -= .05 * w; z += .05 * w; }      // doubled over by a dig to the body
    // Hands drop, the whole machine sways, and only late does it find its guard again.
    if (this.rockT > 0) { const w = smooth(this.rockT * 2.5); gh = lerp(gh, this.rockT > .45 * this.rockFor ? -.12 : .55, w); y -= .10 * w; roll += .24 * w * Math.sin(this.rockT * 8); x += .11 * w * Math.sin(this.rockT * 8 + .6); pitch += .07 * w * Math.sin(this.rockT * 5); drop = .35 * w * smooth((this.rockT / this.rockFor - .35) * 6); }
    if (this.fakeT > 0) { const w = Math.sin(this.fakeT / .3 * Math.PI); y -= .07 * w; pitch -= .10 * w; yaw += .16 * w * this.circleDir; z -= .07 * w; }
    if (this.block > 0) { gh = 1.05; fast = 2; pitch -= .06; y -= .03; }
    if (this.mood === 'tired') { gh = -.25; pitch -= .16; drop = .5; }
    if (this.mood === 'taunt') {
      stoop = .25; const beat = Math.sin(this.moodT * 13);
      if (this.id === 'tern') { drop = 1; roll += .22 * Math.sin(this.moodT * 7); x += .08 * Math.sin(this.moodT * 7); pitch += .1; }
      else if (this.id === 'dredge') { spread = smooth(this.moodT * 3) * smooth((1.25 - this.moodT) * 4); pitch += .24 * spread; }
      else { knock = .5 + .5 * beat; gh = .1; }
    }
    if (this.mood === 'intro') { stoop = .5; if (this.id === 'bollard') knock = Math.max(0, Math.sin(this.time * 5)) * (Math.sin(this.time * .8) > .3); else gh += .1; }
    if (this.mood === 'rest') { drop = .8; stoop = .6; pitch += .05; }
    if (this.mood === 'cheer') { lift = smooth(this.moodT * 1.6); stoop = 0; pitch += .12; y += .02 * Math.sin(this.time * 6); }

    // Slips, ducks and pull-backs.
    const d = this.def;
    if (d.on) {
      if (d.delay > 0) d.delay -= dt; else {
        d.t += dt; fast = 1.7;
        if (d.type === 'block') { this.block = .42; d.on = false; }
        else {
          if (d.type === 'slip') { x += d.side * .17; roll -= d.side * .46; y -= .08; yaw += d.side * .12; }
          else if (d.type === 'duck') { y -= .27; pitch -= .30; }
          else { z += .20; pitch += .20; }
          if (d.t > .36) d.on = false;
        }
      }
    }

    // Punches are thrown with the whole body: load away, then turn through the target.
    for (const h of this.hands) {
      if (!h.busy) continue;
      const { def, s } = h, load = h.stage === 'wind' ? smooth(h.t / (h.wind * .75)) : 0;
      const go = h.stage === 'strike' ? 1 : h.stage === 'back' && !h.feint ? 1 - smooth(h.t / (h.recover * .7)) : 0;
      const real = h.feint ? .75 : 1;
      yaw += s * (go * def.yaw[1] - load * def.yaw[0] * real); pitch -= go * def.lean[1] + load * def.lean[0] * real;
      y -= go * def.dip[1] + load * def.dip[0] * real; roll += s * def.roll * (go - load * real); x += s * .05 * (load - go); z += .04 * load - .06 * go;
      if (h.stage === 'strike') fast = Math.max(fast, 2.6); else if (h.stage === 'wind') fast = Math.max(fast, 1.1);
    }

    // Tall machines stoop so that both heads are in range of each other's fists.
    const over = clamp((c.headY - view.otherHeadY - .10 * other.scale) / k, 0, .34) * st.rise.to(stoop, 5, dt);
    y -= over * .72; pitch -= over * 1.15; hunch = over;

    const q = Math.min(23, t.quick * fast * (this.hurtT > 0 ? .8 : 1));
    out.root.set(st.x.to(x, q, dt), st.y.to(y, q, dt), st.z.to(z, q, dt));
    st.yaw.to(clamp(yaw, -1.05, .95), q * 1.15, dt); st.pitch.to(clamp(pitch, -.75, .4), q, dt); st.roll.to(roll, q, dt); st.hip.to(yaw * .55, q * .9, dt);
    out.torso.setFromEuler(e3.set(st.pitch.x, st.yaw.x, st.roll.x));
    out.pelvis.setFromEuler(e3.set(st.pitch.x * .25, st.hip.x, st.roll.x * .3));

    // Eyes stay on the player.
    toLocal(H, other.volumes.head.c, self.group.position, self.group.rotation.y);
    toLocal(S, self.volumes.head.c, self.group.position, self.group.rotation.y);
    H.sub(S);
    const look = Math.hypot(H.x, H.z) || 1;
    st.hy.to(clamp(Math.atan2(-H.x, Math.max(.2, -H.z)), -.6, .6) + st.yaw.x * .12, 14, dt);
    st.hp.to(clamp(Math.atan2(H.y, look), -.6, .35) - .08 + .25 * (lift + spread) - .12 * tired, 12, dt);
    out.head.setFromEuler(e3.set(st.hp.x, st.hy.x, st.roll.x * .45));

    // Shoulders for this very torso, then the guard, then the arms.
    st.gh.to(clamp(gh, -.3, 1.1), t.quick * .8 * fast, dt);
    const g = st.gh.x, up = clamp(g, 0, 1.1), low = 1 - up, ear = st.ear.to(this.shelled ? 1 : 0, 14, dt);      // on purpose the gloves go to the ears, so that hooks meet them too
    for (const h of this.hands) {
      const s = h.s, style = h.side ? t.rear : t.lead;
      h.shoulder.set(s * c.half, c.up, 0).applyQuaternion(out.torso).add(c.o).addScaledVector(out.root, k);
      // The high guard is hung on the head, the low guard on the shoulders.
      const lag = this.beat * .5 + h.side * 1.4;
      T.set(s * (.105 + .05 * ear), -.045, -.215 + .05 * ear).multiplyScalar(k).add(S); if (view.level) T.y = clamp(view.level, S.y - .17 * k, S.y + .15 * k);      // held where the punches come in, which is not the same for a tall and a short machine
      W.set(s * -.02 + s * style[0], -.17 + style[1] + Math.min(0, g) * .5, -.33 + style[2] + .5 * hunch).multiplyScalar(k).add(h.shoulder);
      W.lerp(T, up);
      W.x += Math.sin(lag) * .014 * k * (1 + low); W.y += Math.cos(lag * 2) * .012 * k * (1 + tired); W.z += Math.sin(lag + 1) * .016 * k;
      if (drop) W.lerp(C.set(s * .10, -.52, -.12).multiplyScalar(k).add(h.shoulder), drop);
      if (knock || (this.mood === 'taunt' && this.id === 'bollard')) W.lerp(C.set(s * (.16 - .09 * knock), -.12, -.36).multiplyScalar(k).add(T.set(0, h.shoulder.y, 0)), .85);
      if (spread) W.lerp(C.set(s * .42, .10, -.12).multiplyScalar(k).add(h.shoulder), spread);
      if (lift) W.lerp(C.set(s * .10, .46 + .05 * Math.sin(this.time * 6 + h.side), -.08).multiplyScalar(k).add(h.shoulder), lift);
      const gq = Math.min(32, t.quick * 1.15 * fast);
      if (this.time <= dt * 1.5) { h.gx.x = W.x; h.gy.x = W.y; h.gz.x = W.z; }
      h.guard.set(h.gx.to(W.x, gq, dt), h.gy.to(W.y, gq, dt), h.gz.to(W.z, gq, dt));
      if (!h.busy) h.fist.copy(h.guard);

      let mix = 0;
      if (h.stage === 'wind') mix = smooth(h.t / (h.wind * .7)); else if (h.stage === 'strike') mix = 1; else if (h.stage === 'back') mix = 1 - smooth(h.t / (h.recover * .8));
      const p = h.def.pole;
      h.pole.set(s * lerp(.34 + .5 * spread + .25 * lift, p[0], mix), lerp(-1, p[1], mix), lerp(.05, p[2], mix)).normalize();
      const arm = h.side ? out.armR : out.armL, pu = this.prevU[h.side];
      const uu = C.copy(arm.u), ff = H.copy(arm.f), hh = E2.copy(arm.h);
      solveArm(arm, h.shoulder, h.fist, h.pole, c.l1, c.l2);
      // Machines have a top speed: no joint may snap, whatever the plan says.
      const max = t.armRate * dt;
      limit(uu, arm.u, max * .8); limit(ff, arm.f, max * 1.25); limit(hh, arm.h, max * 1.25);
      arm.u.copy(uu); arm.f.copy(ff); arm.h.copy(hh); arm.conf = 1;
      pu.copy(uu);
    }
    out.legL.conf = out.legR.conf = 0; out.conf = 1; out.t = view.now ?? 0;
    this.prevRot.copy(out.torso); this.prevRoot.copy(out.root);
    this.prevPos.copy(self.group.position); this.prevYaw = self.group.rotation.y;
    this.hunch = hunch;
  }
}

const E2 = new V3();
function limit(from, to, max) {
  const a = Math.acos(clamp(from.dot(to), -1, 1));
  return slerpDir(from, to, a > max ? max / a : 1);
}
