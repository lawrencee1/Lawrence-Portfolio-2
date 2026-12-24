// The people who play the game, for the balance table: a key masher, a keyboard player who defends and
// a boxer in front of a webcam (30 pictures a second, late, noisy, and short on depth).
import * as THREE from '../vendor/three/three.bundle.min.js';
import { makePose, copyPose, blendPose } from '../js/pose.js';
import { solveArm } from '../js/fight/ai.js';
import { Boxer } from '../js/track/virtual.js';
import { Robot } from '../js/robots/rig.js';
import { DESIGNS } from '../js/robots/designs.js';
import { Person, play } from './fight.stand-in.mjs';

const V3 = THREE.Vector3, { clamp, lerp } = THREE.MathUtils;
const smooth = (x) => (x = clamp(x, 0, 1), x * x * (3 - 2 * x));
const KEYS = { J: ['straight', 0], K: ['straight', 1], N: ['hook', 0], M: ['hook', 1], U: ['uppercut', 0], I: ['uppercut', 1] };

/** Presses punch keys in a fixed order, one every `every` frames, and never does anything else. */
export class Masher {
  constructor(rng, { keys = 'JKNIJM', every = 28 } = {}) { this.boxer = new Boxer(1 + Math.floor(rng() * 1e6)); this.keys = keys; this.gap = every / 60; this.t = rng() * .3 - .5; this.i = 0; this.pose = makePose(); this.punches = 0; }
  hear() {}
  update(dt, fight) {
    const b = this.boxer, s = fight.state, down = s.phase === 'down' && s.downWho === 'player';
    if ((this.t += dt) >= this.gap) { this.t -= this.gap; const k = KEYS[this.keys[this.i++ % this.keys.length]]; if (down) b.pumpOnce(); else { b.punch(k[0], k[1]); this.punches++; } }
    b.step(dt); return b.write(this.pose, 0);
  }
}

/** Plays with the keys but watches the other machine: sees most punches coming, a quarter of a second late, blocks or moves, and answers. */
export class KeyBoxer {
  constructor(rng, { react = .25, sees = .62 } = {}) { this.boxer = new Boxer(1 + Math.floor(rng() * 1e6)); this.rng = rng; this.react = react; this.sees = sees; this.t = 0; this.wait = 1; this.plan = []; this.todo = []; this.pose = makePose(); this.busy = 0; this.guard = 0; this.move = { t: 0, key: '' }; this.punches = 0; }
  hear(ev) { this.todo.push({ at: this.t + this.react * (.85 + .4 * this.rng()), since: this.t, ev }); }
  update(dt, fight) {
    const { boxer: b, rng } = this, s = fight.state, down = s.phase === 'down' && s.downWho === 'player', i = b.input; this.t += dt;
    while (this.todo.length && this.todo[0].at <= this.t) this.answer(this.todo[0].ev, this.t - this.todo.shift().since);
    this.guard = Math.max(0, this.guard - dt); this.move.t = Math.max(0, this.move.t - dt); this.busy = Math.max(0, this.busy - dt);
    if (down) { if (this.busy <= 0) { b.pumpOnce(); this.busy = .19; } }
    else if (s.phase === 'fighting' && (this.wait -= dt) <= 0 && this.guard <= 0 && this.move.t <= 0) {
      if (!this.plan.length) { if (s.player.steam < 30) this.wait = .8; else { const x = rng(), up = s.foe.guard > .6; this.plan = up ? (x < .35 ? ['N'] : x < .7 ? ['J', 'I'] : ['J', 'N']) : x < .3 ? ['J', 'K'] : x < .5 ? ['J'] : x < .7 ? ['K', 'N'] : x < .85 ? ['J', 'J', 'K'] : ['J', 'I']; } }
      if (this.wait <= 0) { const k = KEYS[this.plan.shift()]; b.punch(k[0], k[1]); this.punches++; this.wait = this.plan.length ? .24 : .85 + .9 * rng(); }
    }
    const on = this.move.t > 0 ? this.move.key : '';
    i.block = this.guard > 0; i.duck = on === 'down' ? 1 : 0; i.back = on === 'up' ? 1 : 0; i.lean = on === 'left' ? -1 : on === 'right' ? 1 : 0;
    b.step(dt); return b.write(this.pose, 0);
  }
  answer(ev, late) {
    const { rng } = this;
    if (ev.type === 'dodge') { if (rng() < .75) { this.plan = rng() < .5 ? ['K'] : ['N', 'K']; this.wait = 0; this.move.t = 0; } return; }
    if (rng() > this.sees) return;
    const left = Math.max(.2, ev.ms / 1000 - late + .1), x = rng(); this.plan.length = 0; this.wait = Math.max(this.wait, .3);
    if (x < .6 || ev.punch === 'jab') { this.guard = left; return; }
    this.move.t = left; this.move.key = ev.punch === 'hook' ? 'down' : ev.punch === 'body' || ev.punch === 'uppercut' ? 'up' : rng() < .5 ? 'left' : 'right';
  }
}

/** The same body seen by a webcam: whole pictures only, late, shaky, arms read short, then smoothed. */
export class Webcam {
  constructor(rng, { delay = .06 + .05 * rng(), fps = 30, shake = 1 } = {}) {
    this.rng = rng; this.delay = delay; this.gap = 1 / fps; this.shake = shake; this.t = 0; this.next = 0; this.queue = Array.from({ length: 12 }, () => ({ at: Infinity, pose: makePose() })); this.n = 0;
    this.a = makePose(); this.b = makePose(); this.out = makePose(); this.k = 1; this.short = [1, 1]; this.was = [0, 0]; this.slow = new Float64Array(24);
  }
  gauss() { return Math.sqrt(-2 * Math.log(1 - this.rng())) * Math.cos(2 * Math.PI * this.rng()); }
  see(pose, dt) {
    this.t += dt;
    if (this.t >= this.next) {
      this.next += this.gap; const q = this.queue[this.n++ % 12]; q.at = this.t + this.delay - this.gap + .008 * (this.rng() - .5); this.spoil(copyPose(q.pose, pose));
    }
    for (const q of this.queue) if (q.at <= this.t) { q.at = Infinity; copyPose(this.a, this.b); copyPose(this.b, q.pose); this.k = 0; }
    this.k = Math.min(1, this.k + dt / this.gap);
    copyPose(TMP, this.a); blendPose(TMP, this.b, this.k);
    return blendPose(this.out, TMP, 1 - Math.exp(-dt / .012));
  }
  spoil(p) {
    const w = this.slow, n = this.shake; for (let i = 0; i < 24; i++) w[i] = w[i] * .8 + .6 * this.gauss();
    let j = 0; const jit = (i) => (.6 * this.gauss() + .8 * w[i]) * n;
    for (const k of [0, 1]) {
      const arm = k ? p.armR : p.armL, f = F.copy(arm.u).multiplyScalar(.29).addScaledVector(arm.f, .35), ext = f.length() / .64;
      if (ext > .7 && this.was[k] <= .7) this.short[k] = .85 + .15 * this.rng(); this.was[k] = ext;       // each straight comes up a little shorter than it was
      const pole = P.copy(arm.u).multiplyScalar(.29).addScaledVector(f, -.45); if (pole.lengthSq() < 1e-4) pole.set(k ? .3 : -.3, -1, 0);
      f.multiplyScalar(lerp(1, this.short[k], smooth((ext - .55) / .35)));
      f.x += .012 * jit(j++); f.y += .012 * jit(j++); f.z += .025 * jit(j++);
      solveArm(arm, ZERO, f, pole.normalize(), .29, .35);
    }
    E.set(.02 * jit(j++), .035 * jit(j++), .015 * jit(j++)); p.torso.multiply(Q.setFromEuler(E)); p.root.x += .008 * jit(j++); p.root.y += .008 * jit(j++); p.root.z += .02 * jit(j++);
    return p;
  }
}
const TMP = makePose(), F = new V3(), P = new V3(), ZERO = new V3(), E = new THREE.Euler(), Q = new THREE.Quaternion();

/** About one good punch a second, real defence a quarter of a second late, through that webcam. */
export class CamBoxer extends Person {
  constructor(rng, opts = {}) { super('boxer', rng, { latency: 0, ...opts }); this.cam = new Webcam(rng, opts); this.hands = [new V3(-.02, 0, -.30), new V3(.02, .02, -.26)]; }
  update(dt, ...rest) { super.update(dt, ...rest); return this.cam.see(this.pose, dt); }
  /** People punch at the height of their own face and only partly allow for a taller or shorter machine. */
  think(dt, fight, foe) {
    const was = this.punch; super.think(dt, fight, foe); const p = this.punch; if (!p || p === was) return;
    const k = fight.me.robot.scale, low = p.aim.y + 1.44 < (foe.volumes.chest.c.y + .1) / k, real = foe.volumes.head.c.y / k - fight.me.shoulderY / k;
    p.aim.y = low ? -.24 : lerp(.09, clamp(real, -.1, .35), .4); p.aim.y += (this.rng() - .5) * .14;
  }
}
/** Stands in a normal guard and only looks on. */
export class Idler extends Person { constructor(rng) { super('idle', rng); } }

const pool = {};
/** The finished robots, kept between fights because building one takes longer than a round. */
export function realRobot(id) {
  const r = pool[id] ??= new Robot(DESIGNS[id]); r.visual = pool.nothing ??= {};
  r.group.position.set(0, 0, 0); r.group.rotation.set(0, 0, 0); r.reset(); return r;
}
/** One whole bout with the finished robots. */
export function bout({ Fight, foeId, man, seed, ...opts }) {
  return play({ Fight, foeId, seed, person: man, Robot: function (id) { return realRobot(id); }, ...opts });
}
