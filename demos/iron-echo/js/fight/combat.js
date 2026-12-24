// The boxing: spacing, contacts, damage, steam, rounds and knockdowns. Pure logic, no DOM.
// Rule of the house: nothing is invented. A blow needs a real fist, really moving at the target, and
// a defence is a real forearm in the way or a real head that is no longer there.
import * as THREE from '../../vendor/three/three.bundle.min.js';
import { makePose, copyPose } from '../pose.js';
import { Defence, cover } from './defence.js';
import { Brain, makeRng, toLocal, toWorld } from './ai.js';
import { fighter } from './roster.js';
import { Opening, OPENING, Second } from './openings.js';

const { clamp, lerp } = THREE.MathUtils;
const V3 = THREE.Vector3;
const smooth = (x) => (x = clamp(x, 0, 1), x * x * (3 - 2 * x));
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

/** Everything worth turning. Speeds are human metres per second relative to the chest. */
export const RULES = {
  start: 1.7,           // a fist this fast, heading for the target, is a punch being thrown
  hit: 2.0,             // slowest peak speed that can score
  push: 1.45,           // and it has to keep that up: a slow reach with one jumpy camera frame is not a punch
  full: 5.8,            // peak speed of a perfect punch
  travel: .12,          // it must have come at least this far
  // The player's hands come from a camera, so theirs have to look like a punch in more ways than speed:
  life: .03,            // it lasts longer than a flicker in the picture (seconds)
  hook: 2.9, sweep: 1.7,   // a turning body carries a resting glove sideways at walking pace. A hook is faster: peak, and sustained
  again: .25,           // nobody throws the same hand twice within this
  // Measured against the turning chest: both arms doing much the same is a guard going up or down, and an arm that
  // hardly moves by itself is only being carried by a slip or a turn. Neither is a punch.
  pair: [.6, .5], carried: [1.0, .3],
  over: .32, under: -.42, // a hand that starts above the head or hanging down is only on its way back to guard
  damage: { jab: 3.3, cross: 5.0, hook: 5.6, uppercut: 6.4, body: 4.4 },   // points out of 100
  part: { head: 1, chest: .66, belly: 1 },
  drain: { head: 1.5, chest: 4, belly: 8 },                                // steam taken by the blow
  heavy: .72, chip: .09, counter: 1.2, openFor: .8,                         // counter: anything that lands while they are open. The right answer is worth more, see openings.js
  steamPunch: 1.0, steamSwing: 4.2, steamRest: 13, steamBusy: 3.6,
  tired: .22, low: 36,                                                     // what a punch is worth with an empty tank, and the steam at which it starts to fade
  tied: .20,            // an arm that has just punched is no guard until it is home again (seconds)
  oneHand: .58,         // what the other glove covers meanwhile
  trade: 1.22,          // caught with an arm out
  rush: { over: 2.4, from: 3.4, cost: .34, soft: 2.1 },                     // punches in the last breath or two, how many are free, what the rest cost in steam and in weight
  stale: [1, 1, .80, .64, .50, .40],                                       // the same punch again and again
  // A blow is a body behind a fist: how much of its weight comes from the hand's speed, a long arm and the turn of the trunk.
  form: { base: .48, speed: .40, reach: .14, turn: .30 }, turned: { straight: [.14, .30], hook: .34, uppercut: .26 },    // the turn that counts as all of it: jab, cross, hook, uppercut (radians)
  balance: { back: .60, low: .78 },                                        // punching while falling away, or an upright punch from the bottom of a duck
  walkedOnto: .35,                                                         // a head coming forward this fast (human m/s) runs into the punch
  blind: .62,           // what the opponent's guard is still worth against the other hand, just after a jab
  // Hurt: clean damage taken faster than it wears off (seconds) buckles the knees for a while. Covering up or getting away clears it sooner.
  daze: { fade: 1.7, player: 19, foe: [12, 13], rest: 7, time: { player: 3.4, foe: 1.6, camera: 2.5 }, power: .78, clear: 2, finish: 15, up: 1.3 },
  ring: 2.6, margin: .42, foeScale: .86,
  // Defence for a player in front of a camera: they see a punch late and move a whole body, so they get clear rules.
  // A raised guard stops everything. It is paid for in steam, a jab little and a dig to the ribs a lot, and some of it still comes through.
  // With the tank empty the arms are too heavy to hold: the gloves still take it, but half of it goes through (worn).
  wall: { cost: { jab: 4.5, cross: 8, hook: 10, uppercut: 11, body: 11 }, chip: { jab: .03, cross: .06, hook: .09, uppercut: .16, body: .16 }, worn: .50, strain: 30, hide: [4, 4] },
  warn: { scale: 1.10, add: .20, open: .45 },                               // more warning before a punch, and a longer opening after a dodge
};

// Human arm used to read the player's own fist speed straight from the pose.
const ARM = { half: .19, u: .29, f: .26, h: .09, all: .64 };
const WEIGHT = { jab: .46, cross: .64, hook: .72, uppercut: .92, body: .62 };   // how hard an opponent's punch looks and feels
const HEFT = { jab: .72, cross: .90, hook: .92, uppercut: 1.02, body: .86 };      // the same for the player's, where the arm speed says the rest
const UNDER = { jab: 1, cross: 1, hook: .92, uppercut: .62, body: .75 };            // how much of a guard still counts against each of its punches
const HANDS = ['L', 'R'], PARTS = ['head', 'chest', 'belly'];

const a3 = new V3(), b3 = new V3(), c3 = new V3(), d3 = new V3(), e3 = new V3(), f3 = new V3(), p3 = new V3(), dirW = new V3();
const eul = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion();

/** Follows one hand through its punches. A swing goes live once, and scores at most once. */
class Swing {
  constructor(side) {
    this.side = side; this.s = side ? 1 : -1;
    this.rel = new V3(); this.prev = new V3(); this.vel = new V3(); this.start = new V3(); this.at = new V3(); this.mean = new V3(); this.push = new V3(); this.arm = new V3(); this.own = new V3();
    this.headWas = new V3(); this.reset();
  }
  reset() {
    this.ready = this.live = this.spent = this.told = this.paid = this.seen = this.wide = this.beaten = false; this.armed = true; this.hookT = 9;
    this.speed = this.hold = this.age = this.load = this.sure = this.firm = this.since = this.top = this.travel = this.ext = this.extWas = this.yaw = this.yaw0 = this.turn = this.slow = this.away = this.out = 0;
    this.life = this.pairT = 0; this.gap = 9; this.near = 9; this.ended = false; this.bent = this.draw = this.how = ''; this.vel.set(0, 0, 0); this.push.set(0, 0, 0);
  }

  /** `toHead`, `toBody`: from this fighter's chest to the targets, facing frame, human metres. */
  track(pose, dt, toHead, toBody, other = null, careful = false) {
    const arm = this.side ? pose.armR : pose.armL;
    this.ended = false;
    a3.copy(arm.u).multiplyScalar(ARM.u).addScaledVector(arm.f, ARM.f).addScaledVector(arm.h, ARM.h);
    this.ext = clamp(a3.length() / ARM.all, 0, 1);
    c3.copy(a3).applyQuaternion(q.copy(pose.torso).conjugate());
    this.rel.set(this.s * ARM.half, 0, 0).applyQuaternion(pose.torso).add(a3);
    eul.setFromQuaternion(pose.torso);
    this.yaw = eul.y * this.s;                       // positive = this shoulder is forward
    if (!this.ready || dt <= 0) { if (!this.ready) { this.prev.copy(this.rel); this.arm.copy(c3); this.ready = true; } return; }
    b3.subVectors(c3, this.arm).divideScalar(dt); this.arm.copy(c3); if (b3.lengthSq() < 22 * 22) this.own.lerp(b3, ease(30, dt));
    a3.subVectors(this.rel, this.prev).divideScalar(dt);
    this.prev.copy(this.rel);
    if (a3.lengthSq() > 22 * 22) { this.live = false; this.vel.set(0, 0, 0); this.push.set(0, 0, 0); this.hold = this.load = 0; return; }   // tracking jumped, no arm moves like that
    this.vel.lerp(a3, ease(45, dt));
    this.push.lerp(a3, ease(12, dt)); this.sure = this.push.length();
    this.speed = this.vel.length();
    if (this.speed >= this.hold) { this.hold = this.speed; this.age = 0; } else if ((this.age += dt) > .11) this.hold *= Math.exp(-dt / .07);

    const sp = Math.max(this.speed, 1e-4), out = this.out = this.vel.x * this.s / sp;      // out: toward its own side, where no punch ever goes
    const to = Math.max(this.vel.dot(b3.subVectors(toHead, this.rel).normalize()), this.vel.dot(b3.subVectors(toBody, this.rel).normalize())) / sp;
    if (!this.armed && (this.speed < 1.1 || this.rel.z > this.at.z + .13)) this.armed = true;          // pulled back, not just swept on through

    this.hookT += dt; this.gap += dt;
    const me = this.own.length(), os = other ? other.own.length() : 0, [slow, share] = RULES.carried;
    // One arm stretching well past the other is a punch, whatever the other hand does meanwhile. A guard going up keeps both bent.
    const reaching = careful && this.ext > .56 && this.ext > other.ext + .12 && this.ext > this.extWas + .5 * dt; this.extWas = this.ext;
    if (reaching) this.pairT = 0;
    else this.pairT = careful && ((os > RULES.pair[0] * me && me > .8 && this.own.dot(other.own) > RULES.pair[1] * me * os) || (me < slow && me < share * sp)) ? .06 : this.pairT - dt;
    if (other && this.live && !this.told && this.pairT > 0) { this.live = false; this.load = 0; }
    const mayStart = !other || (this.pairT <= 0 && this.gap > RULES.again && this.rel.y < RULES.over && this.rel.y > RULES.under && !(other.live && other.told && !other.spent));
    if (!this.live) {
      // Drawing the hand out or down with a bent arm is how hooks and uppercuts begin.
      const down = -this.vel.y / sp;
      this.since += dt;
      // A hook often goes home the way it came, out to the side and in again. That is one punch, not two.
      if (this.hookT > .5) this.wide = false; else if (out > .5 && this.speed > 3 && this.ext > .7) this.wide = true;
      const draw = this.since > .3 && this.speed > 1.3 && this.ext < .92 ? (out > .5 ? 'hook' : down > .45 && this.ext < .72 ? 'uppercut' : '') : '';
      if (draw) this.draw = draw;
      this.load = clamp(this.load + dt * (draw ? 14 : -4), 0, 1);
      // Coming back to guard goes backwards or outwards, dipping goes down. None of them is a punch.
      if (mayStart && this.armed && !this.wide && this.speed > RULES.start && (to > .2 || (careful && to > -.5 && this.load > .3 && this.draw === 'uppercut' && down < -.5)) && down < .7 && (out < .5 || this.load > .3) && this.vel.z < .05 * sp) {
        this.live = true; this.life = 0; this.camera = !!other; this.bent = this.load > .3 ? this.draw : ''; this.load = 0; this.spent = this.told = this.paid = this.beaten = false; this.how = ''; this.start.copy(this.rel); this.yaw0 = this.yaw;
        this.top = this.speed; this.firm = this.turn = this.travel = this.slow = this.away = 0; this.near = 9; this.mean.set(0, 0, 0);
        if (this.push.dot(this.vel) < 0) this.push.set(0, 0, 0);          // the dip before an uppercut does not count against it
      }
      return;
    }
    this.travel = this.rel.distanceTo(this.start); this.since = 0; this.life += dt;
    this.top = Math.max(this.top, this.speed); this.firm = Math.max(this.firm, this.sure);
    this.turn = Math.max(this.turn, this.yaw - this.yaw0);
    this.mean.lerp(this.vel, ease(22, dt));
    if (this.told && this.shape() === 'hook') this.hookT = 0;
    this.slow = this.speed < 1.1 || this.speed < .3 * this.top ? this.slow + dt : 0;
    this.away = to < -.15 || out > .5 ? this.away + dt : 0;
    // A hook curls back toward its owner at the end while the step that carries it is still arriving.
    if (this.slow > .101 || this.away > (out < .5 && (this.hookT <= 0 || (this.camera && (this.bent === 'uppercut' || (this.told && this.shape() === 'uppercut')))) ? .10 : .03)) { this.live = false; this.ended = true; }
  }
  /** Through a camera: is it more than a flicker or a glove carried round by a turning body? */
  get proven() { return !this.camera || (this.life >= RULES.life && (this.shape() !== 'hook' || (this.hold >= RULES.hook && this.firm >= RULES.sweep))); }
  get scoring() { return this.live && !this.spent && this.proven && this.out < .5 && this.hold >= RULES.hit && this.firm >= RULES.push && this.travel >= RULES.travel; }
  land() { this.spent = true; this.armed = false; this.at.copy(this.rel); }

  /** Shape of the path so far: straight, hook or uppercut. */
  shape() {
    const v = this.mean, n = v.length() || 1, across = Math.abs(v.x) / n, up = v.y / n, on = -v.z / n;
    if (this.bent === 'uppercut' && up > .2 && this.ext < .8) return 'uppercut';
    // A straight at a tall head rises too, but an uppercut starts from a dropped hand or goes nearly straight up.
    if (up > .62 && up > across && (up > .84 || this.start.y < -.15) && (this.ext < .8 || (this.ext < .9 && this.rel.y - this.start.y > .2))) return 'uppercut';
    if ((across > .62 && this.ext < .93) || (across > .8 && on < .5) || (this.bent === 'hook' && this.ext < .72)) return 'hook';
    return 'straight';
  }
}

/** One side of the fight: robot, tracked hands, last frame's volumes, condition. */
class Corner {
  constructor(who, robot) {
    this.who = who; this.robot = robot; this.pos = new V3(); this.yaw = who === 'player' ? 0 : Math.PI; this.yawV = 0; this.aim = this.yaw; this.aimV = 0;
    this.vel = new V3(); this.kick = new V3(); this.body = new V3(); this.lunge = 0; this.lungeV = 0; this.side = 0; this.sideV = 0; this.shift = new V3();
    this.swings = [new Swing(0), new Swing(1)];
    this.prev = { head: new V3(), chest: new V3(), belly: new V3(), fistL: new V3(), fistR: new V3(), foreLa: new V3(), foreLb: new V3(), foreRa: new V3(), foreRb: new V3() };
    this.toHead = new V3(); this.toBody = new V3();
    this.tied = [0, 0]; this.rush = 0; this.same = 0; this.key = ''; this.keyT = this.heavyT = 9; this.winded = false;
    this.open = 0; this.daze = this.hurtT = this.hurtFor = this.dazeWait = 0; this.sinceSwing = 9; this.knockdowns = 0; this.roundKnockdowns = 0; this.roundDamage = 0;
  }
  remember() {
    const v = this.robot.volumes, p = this.prev;
    p.head.copy(v.head.c); p.chest.copy(v.chest.c); p.belly.copy(v.belly.c); p.fistL.copy(v.fistL.c); p.fistR.copy(v.fistR.c);
    p.foreLa.copy(v.foreL.a); p.foreLb.copy(v.foreL.b); p.foreRa.copy(v.foreR.a); p.foreRb.copy(v.foreR.b);
  }
}

const tally = () => ({ thrown: 0, landed: 0, blocked: 0, dodged: 0, heavy: 0, damage: 0, knockdowns: 0, topSpeed: 0, bestCombo: 0 });

export class Fight {
  constructor({ player, foe, foeId, roundSeconds = 75, rounds = 3, assist = 1, practice = false, restSeconds = 20, seed, rng, camera = false }) {
    this.foeId = foeId; this.tune = fighter(foeId).tune; this.practice = practice; this.camera = camera; this.assist = clamp(assist, 0, 1);
    this.roundSeconds = roundSeconds; this.rounds = rounds; this.restSeconds = restSeconds;
    this.rng = rng ?? makeRng(seed ?? (Math.random() * 2 ** 32));
    this.brain = new Brain(foeId, this.rng, { practice, warn: camera ? RULES.warn : null });
    this.me = new Corner('player', player); this.it = new Corner('foe', foe); this.corners = [this.me, this.it];
    this.foePose = makePose(); this.events = [];
    this.state = {
      phase: 'intro', round: 1, rounds, clock: roundSeconds, count: 0, riseProgress: 0, combo: 0, downWho: null, practice,
      player: { health: 100, steam: 100, guard: 0, open: false, winded: false, hurt: 0, hands: [false, false], wall: false, worn: false, evading: '', evade: 0 }, foe: { health: 100, steam: 100, guard: 0, open: false, winded: false, hurt: 0, phase: 1, gap: null, look: '', legs: 1 },
      winner: null, how: null, advice: null, score: { player: 0, foe: 0 }, stats: { player: tally(), foe: tally() },
    };
    this.chance = new Opening(); this.strained = false; this.second = new Second(foeId); this.guarding = new Defence(); this.busyHand = (i) => this.engaged(this.me, i); this.foeHand = (i) => this.engaged(this.it, i);
    this.view = { dodge: new V3(), past: new V3(), evades: (side) => this.evades(side), self: foe, other: player, lastPose: this.foePose, phase: 'intro', active: false, won: false, health: 1, steam: 1, otherHealth: 1, otherGuard: 0, otherRush: 0, otherWinded: false, otherOpen: 0, late: 0, behind: 0, hiding: 0, bare: false, otherHurt: false, round: 1, lunge: 0, otherHeadY: 2, gap: 3, reach: 1.4, now: 0 };
    this.last = null; this.unseen = 0; this.grace = this.hurry = this.wantSide = 0; this.timer = 0; this.comboT = 0; this.pump = 0; this.pumpY = [0, 0]; this.foeUpAt = 0; this.lead = -.2;
    this.place(player, 1.7, 0); this.place(foe, -1.7, Math.PI);
    this.me.pos.set(0, 0, 1.7); this.it.pos.set(0, 0, -1.7);
    for (const r of [player, foe]) { if (r.down) r.rise(1); r.applyPose(this.foePose, 1 / 60); }
    for (const c of this.corners) { c.remember(); this.locate(c, this.foePose); }
    this.size();
  }
  place(robot, z, yaw) { robot.group.position.set(0, 0, z); robot.group.rotation.set(0, yaw, 0); }

  /** Arm lengths and heights, read from the robots themselves so any proportions work. */
  size() {
    for (const c of this.corners) {
      const v = c.robot.volumes, d = c.robot.design.dims, wrist = Math.min(v.foreL.a.distanceTo(v.fistL.c), v.foreL.b.distanceTo(v.fistL.c));
      c.arm = d.upperArm + v.foreL.a.distanceTo(v.foreL.b) + wrist; c.half = d.shoulderW / 2;
      c.shoulderY = v.foreL.a.y - this.foePose.armL.u.y * d.upperArm;
      c.headY = v.head.c.y; c.front = this.frontOf(c);
    }
    this.headY = this.me.headY; this.foeHead = new V3(0, this.it.headY, -.1);
    this.reach = this.punchGap(); this.extra = 0; this.level = this.me.shoulderY + .08 * this.me.robot.scale;      // height at which the player's straights arrive
  }
  /** Distance between the two bodies at which an honest, not quite straight arm lands on the head. */
  punchGap() {
    const { me, it } = this, r = .9 * me.arm, dy = clamp(this.foeHead.y - me.shoulderY, -.7 * r, .7 * r);
    const touch = me.robot.volumes.fistL.r + it.robot.volumes.head.r;
    return Math.sqrt(r * r - dy * dy) + .28 * me.half + .55 * touch - Math.min(0, this.foeHead.z);
  }

  /** How far in front of the hips the leading glove is held. */
  frontOf(c) {
    const { fistL, fistR } = c.robot.volumes;
    return Math.max(-toLocal(a3, fistL.c, c.body, c.yaw).z, -toLocal(a3, fistR.c, c.body, c.yaw).z) + fistL.r;
  }

  /** The player changed between camera and keyboard in the middle of a fight. */
  useCamera(on) { this.camera = on; this.brain.warn = on ? RULES.warn : null; this.guarding.clear(); }
  /** The opponent is measured out differently for somebody who fights with their whole body. */
  get cam() { return this.camera ? this.tune.cam : this.tune.keys; }

  startRound() {
    const s = this.state;
    if (s.phase !== 'intro' && s.phase !== 'rest') return;
    if (s.phase === 'rest') { s.round++; for (const w of ['player', 'foe']) { s[w].steam = 100; s[w].health = Math.min(100, s[w].health + 10); } }
    for (const c of this.corners) { c.roundKnockdowns = 0; c.roundDamage = c.rush = c.same = 0; c.daze = c.hurtT = c.dazeWait = 0; c.winded = false; c.tied.fill(0); c.swings.forEach((w) => w.reset()); }
    s.phase = 'fighting'; s.clock = this.roundSeconds; s.combo = 0; this.chance.shut(); this.strained = false; this.second.clear(); this.grace = 0; this.hurry = 1.2; this.brain.reset();
    // Emitted by the next update, so callers can start a round from anywhere.
    this.opening = true;
  }

  emit(type, data) { this.events.push(Object.assign({ type }, data)); }

  update(dt, now, playerPose) {
    this.events.length = 0;
    // Slow motion slows the robots but not the person: read the player's speed on the real clock.
    const gap = this.last === null ? 0 : (now - this.last) / 1000, real = gap > .12 ? 0 : Math.max(gap, 0);
    this.last = now;
    // A very fast screen gives steps too short to measure a speed from: add them up until there is something to see.
    this.unseen = gap > .12 ? 0 : this.unseen + real; const seen = this.unseen > .004 ? this.unseen : 0; if (seen) this.unseen = 0;
    if (gap > .12) for (const w of this.me.swings) w.ready = w.live = false;
    if (dt <= 0) return this.events;

    const s = this.state, { me, it, brain, view } = this;
    if (this.opening) { this.opening = false; this.emit('round', { n: s.round }); this.emit('bell', { start: true }); }
    this.grace = Math.max(0, this.grace - dt); this.hurry = Math.max(0, this.hurry - dt);
    const fighting = s.phase === 'fighting';

    this.move(dt, playerPose);
    view.phase = s.phase; view.active = fighting && this.grace <= 0; view.won = s.winner === 'foe' || (s.phase === 'down' && s.downWho === 'player');
    view.health = s.foe.health / 100; view.steam = s.foe.steam / 100; view.otherHealth = s.player.health / 100;
    view.otherRush = me.rush; view.otherWinded = me.winded; view.otherOpen = me.tied[0] > 0 || me.tied[1] > 0 ? 1 : 1 - s.player.guard;
    // The last stretch of a round, and most of all of the last round, is fought harder.
    view.late = this.practice ? 0 : smooth((28 - s.clock) / 12) * (s.round === this.rounds ? 1 : .55); view.behind = clamp((me.roundDamage - it.roundDamage) / 25, -1, 1);
    // Hiding behind the gloves, or standing there with both hands down: the opponent sees either.
    view.hiding = this.practice || !this.camera ? 0 : smooth((me.sinceSwing - RULES.wall.hide[0]) / RULES.wall.hide[1]) * (s.player.guard > .5 ? 1 : 0);
    view.bare = !s.player.hands[0] && !s.player.hands[1] && s.player.guard < .25 && me.sinceSwing > .8; view.otherHurt = me.hurtT > 0;
    view.otherGuard = s.player.guard; view.otherHeadY = this.headY; view.gap = this.gap; view.reach = this.reach; view.round = s.round; view.lunge = it.lunge; view.now = now; view.level = this.level;
    brain.update(dt, view, this.foePose);
    if (brain.cue && fighting) this.emit('telegraph', { who: 'foe', punch: brain.cue.punch, hand: brain.cue.hand, ms: brain.cue.ms });
    if (brain.wise && fighting) {
      const { hand, kind } = brain.wise, punch = kind === 'straight' ? (HANDS.indexOf(hand) === this.leadHand(me) ? 'jab' : 'cross') : kind;
      this.second.add('read'); this.second.punch = punch; this.emit('read', { who: 'foe', hand, punch });
    }
    if (brain.phase2 && s.foe.phase === 1) { s.foe.phase = 2; this.emit('phase', { who: 'foe', n: 2 }); }

    me.robot.applyPose(playerPose, dt); it.robot.applyPose(this.foePose, dt);
    this.locate(me, playerPose); this.locate(it, this.foePose);
    this.read(me, it, playerPose, seen); this.read(it, me, this.foePose, dt);
    s.foe.guard = cover(it.robot, this.foeHand);
    this.defence(dt, playerPose);

    if (fighting && this.grace <= 0) {
      for (let i = 0; i < 2; i++) { this.resolve(me, it, me.swings[i]); this.resolve(it, me, it.swings[i]); }
    }
    me.remember(); it.remember();
    this.condition(dt);
    for (let i = 0; i < 2; i++) if (brain.dropped[i]) { brain.dropped[i] = false; if (fighting) this.emit('cancel', { who: 'foe', hand: HANDS[i] }); }
    this.referee(dt, playerPose, real ? seen : dt);
    return this.events;
  }

  /* ---------- feet ---------- */

  /** Where a fighter's hips really are on the deck: the group plus the steps in the pose. */
  locate(c, pose) {
    const k = c.robot.scale;
    a3.set(pose.root.x * k, 0, pose.root.z * k);
    toWorld(c.body, a3, c.robot.group.position, c.robot.group.rotation.y);
  }

  move(dt, playerPose) {
    const { me, it, brain, tune } = this, s = this.state, fighting = s.phase === 'fighting';
    this.locate(me, playerPose); this.locate(it, this.foePose);
    // Lunges are laid on top of where the fighters stand, along the line between those spots. Measuring that line
    // from the lunged bodies instead would feed back on itself and shake the pair at close quarters.
    a3.subVectors(it.body, me.body).setY(0); this.gap = a3.length();
    a3.sub(it.shift).add(me.shift); const stand = Math.max(.01, a3.length()), ax = a3.x / stand, az = a3.z / stand;
    if (!it.robot.down) { toLocal(b3, it.robot.volumes.head.c, it.body, it.yaw); this.foeHead.lerp(b3.setX(0), ease(2, dt)); }
    if (!me.robot.down) this.headY = lerp(this.headY, Math.max(me.robot.volumes.head.c.y, this.headY - .02), ease(.8, dt));
    this.reach = lerp(this.reach, this.punchGap(), ease(1.5, dt));
    // Resting guards must not tangle: remember how far each one sticks out while nobody is punching.
    for (const c of this.corners) if (!c.robot.down && !c.swings[0].live && !c.swings[1].live && !(c === it && brain.busy)) c.front = lerp(c.front, this.frontOf(c), ease(2, dt));
    // Nor may the opponent stand so close that its own jab lands with a bent arm.
    const jab = brain.jabRange(me.robot.volumes.head) - .10 * it.robot.scale, room = clamp(Math.max(me.front + it.front + .16, jab), this.reach, this.reach + .55);
    this.extra = lerp(this.extra, room - this.reach, ease(3, dt));     // stood back that much for the gloves' sake, so a punch steps in that much

    // The gap both want, before anyone lunges.
    let want = room + (fighting ? brain.move.gap * it.robot.scale : .35);
    if (s.phase === 'down') want = this.reach + 1.0; else if (s.phase === 'rest') want = this.reach + 1.3; else if (s.phase === 'intro') want = Math.max(want, 3.1);
    const off = stand - want, pace = tune.walk * (.45 + .55 * brain.legs) * (this.practice ? .8 : 1) * (it.open > 0 ? .3 : 1);

    // Opponent: closes or gives ground, circles; drifts home when it is near the ropes.
    const kIn = clamp(off * 3, -pace, pace), circle = fighting ? brain.move.circle : 0;
    c3.set(-ax * kIn - az * circle, 0, -az * kIn + ax * circle);
    this.steer(it, c3, 5, dt, .9);
    // Player: slow, gentle steps that keep the opponent in range and the pair off the ropes.
    const far = clamp((off - .12) * 1.6, 0, this.hurry > 0 ? .9 : .5);
    c3.set(ax * far, 0, az * far);
    if (off < -.15) c3.set(ax, 0, az).multiplyScalar(clamp((off + .15) * 1.2, -.45, 0));
    this.steer(me, c3, 3, dt, .35);

    // Never inside each other, whoever stepped.
    const mv = me.robot.volumes.chest, iv = it.robot.volumes.chest, air = Math.hypot(iv.c.x - mv.c.x, iv.c.z - mv.c.z) - mv.r - iv.r, least = .30 + .5 * Math.max(0, it.half - .42), near = least + .04 - air;
    if (near > 0) { const push = near * ease(16, dt) + Math.max(0, .08 - air) * .5; it.pos.x += ax * push * .8; it.pos.z += az * push * .8; me.pos.x -= ax * push * .2; me.pos.z -= az * push * .2; }
    for (const c of this.corners) {
      const r = Math.hypot(c.pos.x, c.pos.z), max = RULES.ring - RULES.margin;
      if (r > max) { const k = max / r; c.pos.x = lerp(c.pos.x, c.pos.x * k, ease(14, dt)); c.pos.z = lerp(c.pos.z, c.pos.z * k, ease(14, dt)); }
    }

    // Lunges: the opponent's come from its brain, the player's only ever finish a punch already on its way.
    const wantLunge = fighting ? this.playerLunge() : 0, was = me.lunge, fast = this.closeIn ? 6.5 : 5, quick = fast * dt;
    this.spring(me, 'lunge', wantLunge, wantLunge > me.lunge ? (this.closeIn ? 32 : 23) : 6.5, dt);
    me.lunge = clamp(me.lunge, was - quick, was + quick); me.lungeV = clamp(me.lungeV, -fast, fast);
    this.spring(me, 'side', fighting ? this.wantSide : 0, this.wantSide ? 18 : 4, dt); me.sideV = clamp(me.sideV, -2, 2);
    const tight = Math.max(0, air + me.lunge + it.lunge - least);
    if (me.lunge > tight) me.lunge = Math.max(lerp(me.lunge, tight, ease(12, dt)), was - quick);
    const step = fighting ? brain.move.lunge : 0, roomLeft = Math.max(0, tight - me.lunge);
    it.lunge = lerp(it.lunge, Math.min(step, roomLeft), ease(step > roomLeft ? 14 : 40, dt));

    // Face each other, turning smoothly.
    for (const c of this.corners) {
      const sx = c === me ? 1 : -1, aim = Math.atan2(-ax * sx, -az * sx), d = Math.atan2(Math.sin(aim - c.yaw), Math.cos(aim - c.yaw)), w = c === me ? 5 : 7;
      // Follow the circling itself, not just the error, or the player always faces a step behind.
      const drift = clamp(Math.atan2(Math.sin(aim - c.aim), Math.cos(aim - c.aim)) / dt, -1, 1); c.aim = aim; c.aimV = lerp(c.aimV, drift, ease(4, dt));
      c.yawV += (d * w * w + 2 * w * (c.aimV - c.yawV)) * Math.min(dt, .02); c.yawV = clamp(c.yawV, -1.6, 1.6); c.yaw += c.yawV * dt;
      const g = c.robot.group;
      c.shift.set(ax * sx * c.lunge - az * c.side, 0, az * sx * c.lunge + ax * c.side);
      g.position.addVectors(c.pos, c.shift); g.rotation.y = c.yaw;
    }
  }
  steer(c, vel, accel, dt, home) {
    const r = Math.hypot(c.pos.x, c.pos.z), edge = smooth((r - 1.35) / .8) * home;
    if (r > .01) { vel.x -= c.pos.x / r * edge; vel.z -= c.pos.z / r * edge; }
    c.vel.lerp(vel, ease(accel, dt));
    c.pos.x += (c.vel.x + c.kick.x) * dt; c.pos.z += (c.vel.z + c.kick.z) * dt;
    c.kick.multiplyScalar(Math.exp(-5 * dt));
  }
  spring(o, key, target, w, dt) {
    const j = o[key] - target, k = o[key + 'V'] + j * w, e = Math.exp(-w * dt);
    o[key] = target + (j + k * dt) * e; o[key + 'V'] = (o[key + 'V'] - k * w * dt) * e;
  }

  /** How far the player's robot steps in so that the punch being thrown right now can arrive. */
  playerLunge() {
    const { me, it } = this;
    const max = this.extra + .08 + .32 * this.assist;
    let best = 0;
    this.wantSide = 0; this.closeIn = false;         // hooks and uppercuts have further to step and less time for it
    for (const w of me.swings) {
      const early = !w.live && w.load > .25;
      if (!early && (!w.live || w.travel < .04)) continue;
      const v = me.robot.volumes, fist = w.side ? v.fistR : v.fistL, shape = early || (w.bent && w.ext < .8) ? 'bent' : w.shape(), t = it.robot.volumes;
      const target = early || shape === 'uppercut' || fist.c.y > t.chest.c.y + .5 * t.chest.r ? t.head : t.chest;
      toLocal(a3, target.c, me.body, me.yaw); toLocal(b3, fist.c, me.body, me.yaw);
      // A straight still has the rest of the arm to come; a hook or uppercut only a little.
      const left = shape === 'straight' ? Math.max(0, .92 - w.ext) * me.arm * .8 : .06 * me.robot.scale;
      const short = (-a3.z) - (-b3.z + left) - .72 * (fist.r + target.r) + me.lunge;
      // People aim at the middle of their own picture, so a straight may start a hand's width off line. Where the head was at launch, not where it slipped to.
      if (shape === 'straight') { toLocal(a3, w.headWas, me.body, me.yaw); this.wantSide = clamp(a3.x - b3.x + me.side, -.24, .24) * this.assist; }
      // An uppercut goes up on the player's own side of the middle: step across so that it comes up under the chin.
      else if (this.camera && (early ? w.draw === 'uppercut' || w.rel.y < -.12 : w.bent === 'uppercut' || w.shape() === 'uppercut')) { toLocal(a3, t.head.c, me.body, me.yaw); this.wantSide = clamp(a3.x - b3.x + me.side, -.40, .40) * (.5 + .5 * this.assist); }
      if (shape !== 'straight') this.closeIn = true;
      best = Math.max(best, Math.min(short, shape === 'straight' ? max : max * 1.4) * (early ? .8 : 1));       // hooks are thrown from closer in
    }
    return best;
  }

  /* ---------- reading hands ---------- */

  read(c, o, pose, dt) {
    const k = c.robot.scale, v = c.robot.volumes, t = o.robot.volumes, yaw = c.robot.group.rotation.y;
    toLocal(c.toHead, t.head.c, v.chest.c, yaw).divideScalar(k); toLocal(c.toBody, t.belly.c, v.chest.c, yaw).divideScalar(k);
    c.toHead.y -= .16; c.toBody.y -= .16;            // the pose is measured from the shoulder line
    c.sinceSwing += dt; c.keyT += dt; c.heavyT += dt; c.rush *= Math.exp(-dt / RULES.rush.over);
    for (const w of c.swings) {
      const was = w.live;
      w.track(pose, dt, c.toHead, c.toBody, c === this.me ? c.swings[1 - w.side] : null, c === this.me && this.camera);
      c.tied[w.side] = w.live && w.travel > .1 && w.ext > .6 ? RULES.tied * (c === this.me ? .3 + .7 * this.tune.toll : 1) : Math.max(0, c.tied[w.side] - dt);
      if (w.live && !was) { w.headWas.copy(t.head.c); w.seen = false; }
      if (c === this.me && w.live && !w.seen && w.travel > .045 && this.state.phase === 'fighting') { w.seen = true; this.brain.onThreat(HANDS[w.side], w.shape()); }
      if (w.live && !w.told && w.proven && w.out < .5 && w.hold >= RULES.hit && w.travel >= .09 && (c === this.me || this.brain.dangerous(w.side))) {
        w.told = true; w.gap = 0; c.sinceSwing = 0; if (c === this.me) c.rush++;
        if (this.state.phase === 'fighting') {
          this.state.stats[c.who].thrown++; if (c === this.me) this.second.add('thrown');
          this.emit('swing', { who: c.who, hand: HANDS[w.side], speed: w.speed });
        }
      }
      if (w.told && !w.paid && (w.ended || w.spent)) {
        w.paid = true;
        if (this.state.phase !== 'fighting') continue;
        this.state.stats[c.who].topSpeed = Math.max(this.state.stats[c.who].topSpeed, w.top);
        const q = clamp((w.top - RULES.hit) / (RULES.full - RULES.hit), 0, 1);
        this.spend(c.who, c === this.me ? (RULES.steamPunch + RULES.steamSwing * (.25 + .75 * q)) * (1 + RULES.rush.cost * (.3 + .7 * this.tune.toll) * Math.max(0, c.rush - RULES.rush.from)) * (w.spent ? 1 : 1.3) : this.tune.steamCost * 100 * (this.practice ? .4 : 1));
      }
    }
    if (c === this.me) { eul.setFromQuaternion(pose.torso); this.lead += (eul.y - this.lead) * ease(.25, dt); }
  }

  /** True while this arm is punching or on its way back: it guards nothing. */
  engaged(c, side) { return c === this.me ? c.tied[side] > 0 : this.brain.tied(side); }
  fresh(c) { return lerp(c === this.me ? lerp(.55, RULES.tired, this.tune.toll) : RULES.tired, 1, smooth(this.state[c.who].steam / RULES.low)); }

  defence(dt, pose) {
    const p = this.state.player, g = this.guarding.update(dt, this.me.robot, pose, this.busyHand), k = this.me.robot.scale, yaw = this.me.robot.group.rotation.y;
    p.guard = g.guard; p.hands = g.hands; p.wall = g.wall; p.worn = g.wall && p.winded; p.evading = g.evading; p.evade = g.evade;
    toWorld(this.view.dodge, b3.copy(g.away).multiplyScalar(k), ZERO, yaw);
    // which way a beaten glove goes by: past the shoulder the head left, over a duck, short of a lean back
    b3.set(p.evading === 'right' ? .16 : p.evading === 'left' ? -.16 : 0, p.evading === 'down' ? -.14 : 0, p.evading === 'back' ? .20 : 0);
    toWorld(this.view.past, b3.multiplyScalar(k), ZERO, yaw);
  }
  /** Does the dodge the player is in right now beat this punch? Ducking under a body shot or an uppercut does not. */
  evades(side) { const e = this.state.player.evading, n = this.brain.punchOf(side); return !!e && !(e === 'down' && (n === 'uppercut' || n === 'body')); }

  /* ---------- contact ---------- */

  resolve(c, o, w) {
    const v = c.robot.volumes, t = o.robot.volumes, fist = w.side ? v.fistR : v.fistL, from = w.side ? c.prev.fistR : c.prev.fistL;
    const foe = c === this.it, k = o.robot.scale, assist = this.assist;
    const beaten = foe && this.camera && this.evades(w.side); if (beaten) { w.beaten = true; w.how = this.state.player.evading; }
    if (w.scoring && !beaten && (!foe || this.brain.dangerous(w.side))) {
      // A head that has really moved since the launch gets the benefit of a close call.
      const pad = foe ? -(.02 + .06 * smooth(this.brain.slipped(w.side, o.robot) / k / .12 - 1)) * k * (.4 + .6 * assist) : .055 * k * assist, fr = fist.r * (foe ? RULES.foeScale : 1);
      const wall = foe ? (.02 + .06 * assist * this.state.player.guard) * k : -.015 * k * assist;
      // People punch at their own face height; a shorter or taller machine gets a little leeway up and down.
      const slack = foe ? 0 : .10 * c.robot.scale * assist, shape = foe ? '' : w.shape(), yaw = c.robot.group.rotation.y;
      // Hooks go round a guard, uppercuts up the middle and body shots under it. The bent ones are thrown from a guessed distance.
      const past = shape === 'uppercut' ? .55 : shape === 'hook' ? .8 : fist.c.y < Math.min(this.level - .13 * c.robot.scale, t.head.c.y - .6 * t.head.r) ? .62 : 1, deep = shape === 'uppercut' || shape === 'hook' ? .14 * k * assist : 0, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
      // Gloves hanging low are an invitation, not a guard: punches brush past them.
      // Nor can anyone punch and hide at once: while one arm is out, the other glove covers only its own side.
      const solid = (this.engaged(o, 0) || this.engaged(o, 1) ? (foe ? lerp(1, RULES.oneHand, this.tune.toll) : RULES.oneHand) : 1) * (!foe ? lerp(.4, 1, smooth(this.brain.guardLevel / .65)) * (this.brain.shelled && shape === 'hook' ? 1.1 : past) * (this.chance.why === 'jab' && this.chance.on && this.chance.hand === HANDS[w.side] ? RULES.blind : 1)
        : lerp(.7, 1, this.fresh(o)) * UNDER[this.brain.punchOf(w.side)] * (this.brain.targetOf(w.side) === 'head' ? lerp(.4, 1, smooth((this.state.player.guard - .2) / .4)) : .9));
      toWorld(e3, w.vel, ZERO, yaw).normalize();
      const steps = clamp(Math.ceil((from.distanceTo(fist.c) + o.prev.head.distanceTo(t.head.c)) / (.3 * fist.r)), 1, 24);
      for (let i = 1; i <= steps; i++) {
        const u = i / steps;
        p3.lerpVectors(from, fist.c, u);
        // Gloves and forearms first: they are in front.
        for (let side = 0; side < 2; side++) {
          if (this.engaged(o, side)) continue;                         // a hand that is punching is not guarding
          const gf = side ? t.fistR : t.fistL, ga = side ? t.foreR : t.foreL;
          a3.lerpVectors(side ? o.prev.fistR : o.prev.fistL, gf.c, u);
          b3.lerpVectors(side ? o.prev.foreRa : o.prev.foreLa, ga.a, u); c3.lerpVectors(side ? o.prev.foreRb : o.prev.foreLb, ga.b, u);
          const onFist = p3.distanceTo(a3) < (fr + gf.r * .92) * solid + wall, onArm = !onFist && distToSegment(p3, b3, c3, d3) < (fr + ga.r) * solid + wall;
          if (!onFist && !onArm) continue;
          const at = onFist ? a3 : d3;
          if (e3.dot(b3.subVectors(at, p3)) > -.02 * k) return this.blocked(c, o, w, at);     // stepping in past a glove is not hitting it
        }
        for (const part of PARTS) {
          const b = t[part];
          a3.lerpVectors(o.prev[part], b.c, u);
          const gx = a3.x - p3.x, gz = a3.z - p3.z, give = clamp(gx * fx + gz * fz, 0, deep);
          if (Math.hypot(gx - fx * give, Math.max(0, Math.abs(p3.y - a3.y) - (part === 'head' ? slack : 0)), gz - fz * give) > fr + b.r + pad) continue;
          dirW.subVectors(fist.c, from).addScaledVector(b3.subVectors(b.c, o.prev[part]), -1);
          if (dirW.lengthSq() < 1e-8) toWorld(dirW, w.vel, ZERO, c.robot.group.rotation.y);
          dirW.normalize();
          // Sliding past, not into it. An uppercut slides up the face by nature: seen through a camera it is often known for
          // one only when the glove is already level with the chin.
          const rising = this.camera && !foe && shape === 'uppercut' && part === 'head' && w.vel.y > .5;
          if (!rising && dirW.dot(b3.subVectors(a3, p3).normalize()) < .12) continue;
          // Grazing the chest on the way to the head is a head shot that has not arrived yet.
          if (part !== 'head') {
            // A fist at throat height beside the jaw has hit the head, whichever of the two it touched first.
            c3.lerpVectors(o.prev.head, t.head.c, u);
            if (!foe && part === 'chest' && p3.y > a3.y + .5 * b.r && p3.y > c3.y - t.head.r - .7 * fr - slack && Math.hypot(c3.x - p3.x, c3.z - p3.z) < t.head.r + fr + pad + .10 * k) { a3.copy(c3); return this.landed(c, o, w, 'head', a3, t.head.r); }
            c3.lerpVectors(o.prev.head, t.head.c, u).sub(p3);
            const along = c3.dot(dirW);
            if (along > 0 && along < .7 * k && Math.sqrt(Math.max(0, c3.lengthSq() - along * along)) < t.head.r + fr * .55) continue;
          }
          // Gloves up: it lands on them. Each one looks after its own side, so an arm that is out punching leaves that side bare.
          if (foe && this.camera && this.state.player.wall && !this.engaged(o, 1 - w.side)) return this.blocked(c, o, w, a3);
          return this.landed(c, o, w, part, a3, b.r);
        }
      }
    }
    if (w.live || w.ended) {
      const goal = foe ? this.brain.aimOf(w.side) : w.headWas;
      if (goal) w.near = Math.min(w.near, fist.c.distanceTo(goal));
      if (w.beaten && !w.spent && w.told && this.brain.past(w.side)) this.dodged(c, o, w);          // clearly gone by: the answer need not wait for the arm to stop
      if (w.ended && !w.spent && w.told && goal) {
        const gone = foe ? this.brain.slipped(w.side, o.robot) : t.head.c.distanceTo(w.headWas) - .04 * k;
        if (w.beaten || (gone > .12 * k && w.near < fist.r + t.head.r + (foe ? 0 : .10 * k))) this.dodged(c, o, w);
      }
    }
  }

  spend(who, amount) { const s = this.state[who]; s.steam = clamp(s.steam - amount, 0, 100); }

  blow(c, w) {
    const foe = c === this.it;
    // Rises quickly at first: an ordinary arm through a webcam should be worth most of a perfect one.
    const speed = Math.pow(clamp((Math.min(w.hold, 2.3 * w.firm) - RULES.hit) / (RULES.full - RULES.hit), 0, 1), .7);
    const shape = w.shape(), ext = shape === 'straight' ? smooth((w.ext - .5) / .4) : smooth((w.ext - .3) / .25) * smooth((1.05 - w.ext) / .12);
    // The turn of the trunk since the punch began. A jab needs little of it, a cross or a hook lives on it.
    const F = RULES.form, need = RULES.turned[shape], turn = clamp(w.turn / (shape === 'straight' ? need[w.side === this.leadHand(c) ? 0 : 1] : need), 0, 1);
    if (!foe && shape === 'straight' && w.vel.y > -.25 * w.speed) this.level = lerp(this.level, (w.side ? c.robot.volumes.fistR : c.robot.volumes.fistL).c.y, .2);
    // Tired, hurried or copied punches carry little. Counted here so that a glove in the way counts too.
    if (!foe) { const key = HANDS[w.side] + shape; c.same = key === c.key && c.keyT < 2.6 ? Math.min(c.same + 1, 5) : 0; c.key = key; c.keyT = 0; }
    const fresh = this.fresh(c) * (foe ? 1 : RULES.stale[c.same] * Math.pow(Math.min(1, RULES.rush.from / Math.max(.1, c.rush)), RULES.rush.soft * lerp(.35, 1, this.tune.toll)));      // so throwing faster never does more harm
    const foot = this.footing(c, w, shape), base = foot * (c.hurtT > 0 ? RULES.daze.power : 1);
    return { shape, fresh, foot, form: base * (F.base + F.speed * speed + F.reach * ext + F.turn * turn), power: base * (foe ? WEIGHT[this.brain.punchOf(w.side)] * (.6 + .05 * fighter(this.foeId).stats.power) * (.75 + .25 * speed) : clamp(.08 + .40 * speed + .12 * ext + .22 * turn, 0, 1)) * lerp(.3, 1, fresh) };
  }
  /** 1 with the weight under them. Falling back, or reaching up from the bottom of a duck, leaves only the arm. */
  footing(c, w, shape) {
    const e = this.state.player.evading, g = this.guarding; if (c === this.it || !e) return 1;
    if (e === 'back' && g.pace.z > -.25) return RULES.balance.back;
    return e === 'down' && shape === 'straight' && w.rel.y > -.2 && g.pace.y < .2 ? RULES.balance.low : 1;
  }

  landed(c, o, w, part, centre, radius) {
    const s = this.state, foe = c === this.it, D = RULES.daze, b = this.blow(c, w), kind = this.kindOf(c, w, b.shape), gap = this.chance, hand = HANDS[w.side];
    const punch = part === 'head' || (part === 'chest' && kind === 'uppercut') ? kind : 'body', low = part === 'belly' || (part === 'chest' && w.rel.y < -.10);      // a dig, not a punch at the head that fell short on a tall machine
    const early = !foe && b.fresh > .6 && (this.camera ? this.brain.early : this.brain.loading);      // beating a punch to it counts too
    // Caught with an arm out, or walking on to it.
    const caught = foe && (this.engaged(o, 0) || this.engaged(o, 1) || this.guarding.pace.z < -RULES.walkedOnto) ? lerp(1, RULES.trade, this.tune.toll) : 1;
    let worth = caught, tag = caught > 1.05 ? 'caught' : '', fit = 0;
    if (early) { worth = RULES.trade; tag = 'early'; }
    if (o.open > 0 && RULES.counter > worth) { worth = o.winded ? 1.15 : RULES.counter; tag = 'counter'; }
    if (!foe && gap.on && b.fresh > .45) { fit = gap.fits(hand, kind, part); if (gap.worth(fit) > worth) { worth = gap.worth(fit); tag = gap.why === 'dodge' ? (fit === 2 ? 'perfect' : 'counter') : TAG[gap.why]; } }
    const base = part === 'head' ? RULES.damage[kind] : lerp(RULES.damage.body, RULES.damage[kind], .35);
    const raw = base * RULES.part[part] * b.form * b.fresh * worth * (fit ? 1 : lerp(1, .55, smooth(s[o.who].guard * (part === 'head' ? 1 : 0))));      // through a guard it loses its weight, through an opening it does not
    const damage = raw * (foe ? this.tune.power * this.cam.power * this.brain.warm * (this.brain.enraged ? 1.15 : 1) * (this.practice ? .2 : 1) : (part === 'head' ? 1 : this.tune.belly) / (this.tune.health * this.cam.health)), counter = worth > 1.1;
    // A heavy shot is an event, so the second one of a flurry never is.
    let strength = clamp(b.power * (foe ? (counter ? 1.12 : 1) * (w.side ? 1.06 : .93) : (1 + .34 * (worth - 1)) * HEFT[part === 'head' ? kind : 'body']) * (foe && this.practice ? .5 : 1), .05, 1);
    if (c.heavyT < .9) strength = Math.min(strength, RULES.heavy); const heavy = strength > RULES.heavy; if (heavy) c.heavyT = 0;
    if (b.foot < 1 && !tag) tag = 'weak';
    w.land(); this.hurt(o, damage, c);
    this.spend(o.who, RULES.drain[part] * (.5 + strength) * (foe && this.practice ? .3 : 1));
    const st = s.stats[c.who]; st.landed++; if (heavy) st.heavy++;
    if (foe) {
      const out = this.engaged(o, 0) || this.engaged(o, 1), [l, r] = s.player.hands;
      this.second.add('hit'); if (out) this.second.add('caught'); else if (!l && !r) this.second.add('bare');
      s.combo = 0; this.brain.onLanded(w.side);
    } else {
      this.second.add('landed'); if (low) this.second.add('body'); if (b.foot < 1) this.second.add('weak'); if (fit && gap.why === 'dodge') this.second.add('taken');
      s.combo++; this.comboT = 1.7; st.bestCombo = Math.max(st.bestCombo, s.combo); this.brain.onHit(part, strength, heavy, counter, low);
      if (counter) o.open = Math.max(o.open, .25);
      if (fit && gap.why !== 'hurt') { gap.shut(); this.brain.blindT = 0; }                    // taken. The next one has to be earned again
      this.setUp(w, kind, low, b);
    }
    const point = p3.clone().sub(centre).setLength(radius).add(centre), dir = dirW.clone();
    o.kick.addScaledVector(b3.copy(dir).setY(0), (o === this.me ? .5 : .85) * strength);
    this.emit('hit', { who: c.who, target: part, part, punch, path: b.shape, hand, strength, speed: w.top, point, dir, heavy, counter, tag, damage });
    const left = s[o.who].health;
    if (left <= 0 || (heavy && !this.practice && left < (!foe && o.hurtT > 0 ? D.finish : 9))) this.fell(o, c); else this.shake(o, c, foe ? damage : raw);
  }

  /** What a punch of the player's opens for the next one: a jab hides the other hand, a dig to the body brings the gloves down. */
  setUp(w, kind, low, b) {
    if (this.me.rush > RULES.rush.from || b.fresh < .5 || (this.camera && this.brain.loading)) return;
    const other = w.side ? 'L' : 'R', next = 1 - w.side === this.leadHand(this.me) ? 'hook' : 'cross';
    if (low && kind !== 'uppercut') this.chance.open('body', OPENING.body.secs, other, next);
    else if (kind === 'jab') { this.chance.open('jab', OPENING.jab.secs, other, next); this.brain.onJab(other, OPENING.jab.secs); }
  }

  blocked(c, o, w, at) {
    const b = this.blow(c, w), foe = c === this.it, s = this.state;
    w.land();
    const kind = this.kindOf(c, w, b.shape), wall = foe && this.camera && s.player.wall, thrown = foe ? this.brain.punchOf(w.side) : '', worn = wall && s.player.worn, W = RULES.wall;
    const chip = RULES.damage[kind] * b.form * b.fresh * (wall ? (worn ? W.worn : W.chip[thrown]) : RULES.chip) * (foe ? this.tune.power * (worn ? this.cam.power : 1) * (this.practice ? .2 : 1) : 1 / (this.tune.health * this.cam.health));
    this.hurt(o, Math.min(chip, Math.max(0, s[o.who].health - 1)), c);         // nobody is knocked out through a guard
    this.spend(o.who, wall ? W.cost[thrown] * (.6 + .6 * b.power) : (1.2 + 2.6 * b.power) * (o === this.it ? .55 : 1)); if (!foe) this.spend(c.who, 1.2);       // hitting a wall is work
    s.stats[o.who].blocked++;
    if (foe) {
      this.brain.onBlocked(w.side); this.second.add('blocked');
      // A big punch that dies on the gloves has a long way home: the side it came from is open for whoever answers at once.
      // Only after the last one of a combination. A sign that says "now" with another punch on its way would be a trap.
      if (this.camera && thrown !== 'jab' && !worn && this.brain.finished) { const near = w.side ? 0 : 1; this.chance.open('block', OPENING.block.secs, HANDS[near], near === this.leadHand(this.me) ? 'hook' : 'cross'); }
      if (wall && !this.strained && s.player.steam < W.strain) { this.strained = true; this.second.add('strain'); this.emit('strain', { who: 'player' }); }
    } else { this.brain.onAnswer(.45); if (kind === 'jab') this.setUp(w, kind, false, b); }
    const point = p3.clone().lerp(at, .5), dir = toWorld(new V3(), w.vel, ZERO, c.robot.group.rotation.y).normalize();
    this.emit('block', { who: c.who, target: 'arms', punch: kind, hand: HANDS[w.side], strength: b.power, worn, point, dir });
  }

  dodged(c, o, w) {
    const s = this.state, foeSwung = c === this.it, how = foeSwung ? w.how || s.player.evading : '';
    w.spent = true; s.stats[o.who].dodged++;
    c.open = RULES.openFor * (foeSwung ? this.tune.whiff + .2 + (this.camera ? RULES.warn.open : 0) : .7);
    if (foeSwung) { this.second.add('chance'); this.brain.onWhiff(w.side); this.chance.missed(HANDS[w.side], how, c.open, this.leadHand(this.me)); } else this.brain.onAnswer(1);
    this.emit('dodge', { who: c.who, by: o.who, hand: HANDS[w.side], how });
  }

  /** The player's punches are named by the path of the fist, the opponent's by what it meant to throw. */
  kindOf(c, w, shape) {
    if (c === this.it) { const n = this.brain.punchOf(w.side); return n === 'body' ? 'hook' : n; }
    return shape === 'straight' ? (w.side === this.leadHand(c) ? 'jab' : 'cross') : shape;
  }
  /** Orthodox unless the player's chest says otherwise for a good while. */
  leadHand(c) { return c === this.me && this.lead > .16 ? 1 : 0; }

  hurt(o, damage, c) {
    const s = this.state, h = s[o.who];
    h.health = Math.max(this.practice ? 25 : 0, h.health - damage);
    c.roundDamage += damage; s.stats[c.who].damage += damage;
  }
  /** Clean blows add up faster than they wear off: the knees go. Whoever is hurt has to live through the next few seconds. */
  shake(o, c, weight) {
    const D = RULES.daze, foe = o === this.it; if (o.hurtT > 0 || o.dazeWait > 0 || (this.practice && !foe)) return;
    o.daze += weight;
    if (o.daze > (foe ? D.foe[0] + D.foe[1] * this.tune.poise : D.player) * (.65 + .35 * this.state[o.who].health / 100)) this.buckle(o, c, foe ? (this.camera ? D.time.camera : D.time.foe) : D.time.player);
  }
  buckle(o, c, seconds) {
    o.daze = 0; o.hurtT = o.hurtFor = seconds; this.state[o.who].hurt = 1;
    if (o === this.it) { this.brain.rock(seconds); const rear = this.leadHand(this.me) ? 'L' : 'R'; this.chance.open('hurt', seconds, rear, 'cross'); }
    this.emit('hurt', { who: c.who, hurt: o.who, ms: Math.round(seconds * 1000) });
  }

  /* ---------- condition, count and clock ---------- */

  condition(dt) {
    const s = this.state, p = s.player, D = RULES.daze, gap = this.chance, brain = this.brain;
    gap.tick(dt); if (gap.why === 'hurt' && this.it.hurtT <= 0) gap.shut();
    if (s.phase === 'fighting' && brain.covering && !gap.on) gap.open('high', .3, 'R', 'body', 'body');
    if (s.phase === 'fighting' && this.it.winded) gap.open('tired', .3, this.leadHand(this.me) ? 'L' : 'R', 'cross');
    s.foe.gap = gap.on && s.phase === 'fighting' ? gap : null; s.foe.legs = brain.legs; s.foe.look = this.it.hurtT > 0 ? 'hurt' : brain.mood === 'tired' || this.it.winded ? 'tired' : this.it.open > 0 ? 'open' : brain.shelled || brain.covering ? 'covering' : brain.legs < .5 ? 'slowed' : '';
    if (p.steam > 55) this.strained = false;
    if (brain.heavyLegs) { brain.heavyLegs = false; this.emit('slowed', { who: 'foe' }); }
    for (const c of this.corners) {
      const h = s[c.who], foe = c === this.it;
      c.daze *= Math.exp(-dt / D.fade); c.dazeWait = Math.max(0, c.dazeWait - dt);
      if (c.hurtT > 0 && s.phase === 'fighting' && (c.hurtT -= dt * (!foe && (p.wall || p.evading) ? D.clear : 1)) <= 0) { c.hurtT = 0; c.dazeWait = D.rest; this.emit('steady', { who: c.who }); }
      h.hurt = c.hurtT > 0 ? clamp(c.hurtT / c.hurtFor, 0, 1) : 0;
      c.open = Math.max(0, c.open - dt); h.open = c.open > 0;
      if (s.phase === 'down') continue;
      // Out of steam: nothing is switched off, but nothing works well either until it has breathed.
      if (!c.winded && (foe ? brain.mood === 'tired' : h.steam < 3) && !this.practice) { c.winded = true; if (!foe) this.second.add('winded'); if (s.phase === 'fighting') this.emit('winded', { who: c.who }); } else if (c.winded && (foe ? brain.mood !== 'tired' : h.steam > 30)) c.winded = false;
      if (c.winded || (foe && this.brain.rocked)) c.open = Math.max(c.open, .05);
      h.winded = c.winded;
      if (!c.robot.down) c.robot.setPower(clamp(.35 + .65 * h.steam / RULES.low, .35, 1));
      const rest = smooth((c.sinceSwing - .35) / .7) * (1 - (foe ? .35 : lerp(.35, .7, this.view.hiding)) * h.guard);      // arms held up for long get no rest
      h.steam = clamp(h.steam + dt * (foe ? this.tune.steamRegen * 100 * (c.winded ? 2.6 : lerp(.5, 1.25, rest)) : lerp(RULES.steamBusy, RULES.steamRest, rest)), 0, 100);
      if (this.practice) h.health = Math.min(100, h.health + dt * (foe ? 9 : 5));
    }
    if (this.comboT > 0 && (this.comboT -= dt) <= 0) s.combo = 0;
  }

  fell(o, c) {
    if (this.practice) return;
    const s = this.state;
    s.phase = 'down'; s.downWho = o.who; s.count = 0; s.riseProgress = 0; s.combo = 0; s[o.who].health = 0;
    o.knockdowns++; o.roundKnockdowns++; s.stats[c.who].knockdowns++;
    this.timer = 0; this.upFor = 0; this.out = o.roundKnockdowns >= 3;
    if (o === this.it) {
      const t = this.tune, chance = t.rise[o.knockdowns - 1] ?? .12;
      this.foeUpAt = !this.out && this.rng() < chance ? lerp(t.riseAt[0], t.riseAt[1], this.rng()) + .5 * (o.knockdowns - 1) : 99;
      if (this.foeUpAt > 9.4 && this.foeUpAt < 99) this.foeUpAt = 9.4;
    }
    for (const x of this.corners) { x.swings.forEach((w) => { w.live = false; }); x.hurtT = x.daze = 0; }
    this.chance.shut(); this.emit('down', { who: c.who, fallen: o.who, last: this.out });
  }

  referee(dt, pose, real) {
    const s = this.state;
    if (s.phase === 'fighting') {
      if (this.practice) return;
      s.clock = Math.max(0, s.clock - dt);
      if (s.clock <= 0) this.endRound();
      return;
    }
    if (s.phase === 'rest' && s.clock > 0) {
      s.clock = Math.max(0, s.clock - dt);
      if (s.clock <= 0) this.emit('ready', {});            // rest is over: the caller decides when to call startRound()
    }
    if (s.phase !== 'down') return;
    const o = s.downWho === 'foe' ? this.it : this.me;
    this.timer += dt;
    if (o === this.it) s.riseProgress = clamp((this.timer - this.foeUpAt + 1.5) / 1.5, 0, 1);
    else if (!this.out) this.pumping(pose, real);
    if (s.riseProgress >= 1) {
      // Held at 1 for a breath, so the robot is really on its feet before anyone swings.
      if ((this.upFor += dt) < .45 || (o.robot.down && this.upFor < 1.8)) return;
      const n = o.knockdowns - 1, t = this.tune;
      s[o.who].health = o === this.it ? 100 * (t.riseHealth[n] ?? .2) : [45, 32][n] ?? 22;
      s[o.who].steam = Math.max(s[o.who].steam, 60);
      s.phase = 'fighting'; this.grace = 1.1; this.brain.reset(); this.brain.wait = 1.4; s.count = 0;
      // On their feet, but not steady yet.
      if (o === this.it) this.brain.rock(this.grace + RULES.daze.up); o.hurtT = o.hurtFor = this.grace + RULES.daze.up; s[o.who].hurt = 1;
      this.emit('up', { who: o.who });
      return;
    }
    const n = Math.min(10, Math.floor(this.timer - .4));
    if (n > s.count) {
      s.count = n; this.emit('count', { n });
      if (n >= 10) this.finish(o === this.me ? 'foe' : 'player', 'knockout');
    } else if (this.out && this.timer > 2.6) this.finish(o === this.me ? 'foe' : 'player', 'knockout');
  }

  /** Both fists pumping overhead lift the machine; standing still lets it sink back. */
  pumping(pose, dt) {
    if (dt <= 0) return;
    let least = 9;
    for (let i = 0; i < 2; i++) {
      const arm = i ? pose.armR : pose.armL, y = arm.u.y * ARM.u + arm.f.y * ARM.f + arm.h.y * ARM.h, v = Math.abs(y - this.pumpY[i]) / dt;
      this.pumpY[i] = y;
      least = Math.min(least, y > .02 && v > .4 ? Math.min(v, 3.5) : 0);
    }
    this.pump += (least - this.pump) * ease(7, dt);
    const s = this.state, need = 3.4 * (1 + .55 * (this.me.knockdowns - 1));
    s.riseProgress = clamp(s.riseProgress + (this.pump > .15 ? this.pump / need : -.07) * dt, 0, 1);
  }

  endRound() {
    const s = this.state, { me, it } = this;
    // Ten to the better round, nine to the other, one off for every knockdown.
    const ahead = me.roundDamage - it.roundDamage;
    s.score.player += Math.max(6, (ahead >= 0 ? 10 : 9) - me.roundKnockdowns); s.score.foe += Math.max(6, (ahead <= 0 ? 10 : 9) - it.roundKnockdowns);
    s.combo = 0; s.advice = this.second.advice(); this.emit('bell', { start: false });
    if (s.round < this.rounds) { s.phase = 'rest'; s.clock = this.restSeconds; return; }
    const d = s.score.player - s.score.foe || s.stats.player.damage - s.stats.foe.damage;
    this.finish(d >= 0 ? 'player' : 'foe', 'points');
  }
  finish(winner, how) {
    const s = this.state;
    s.phase = 'over'; s.winner = winner; s.how = how; s.foe.gap = null; if (how === 'knockout') s.advice = this.second.advice();
    this.emit('over', { winner, how });
  }
}

const ZERO = new V3();
const TAG = { hurt: 'finish', block: 'answer', body: 'opened', jab: 'setup', high: 'under', tired: 'finish' };      // how a punch that used an opening is told to the page

/** Distance from p to segment ab, closest point written to out. */
function distToSegment(p, a, b, out) {
  out.subVectors(b, a);
  const t = clamp(f3.subVectors(p, a).dot(out) / Math.max(1e-9, out.lengthSq()), 0, 1);
  return out.multiplyScalar(t).add(a).distanceTo(p);
}
