// A bare skeleton that honours the Robot contract (volumes from a BodyPose), plus bot players that
// move like people do: they react late, arrive through a laggy webcam, and tire of nothing.
import * as THREE from '../vendor/three/three.bundle.min.js';
import { makePose, copyPose, blendPose } from '../js/pose.js';
import { solveArm, toLocal } from '../js/fight/ai.js';

const V3 = THREE.Vector3, { clamp, lerp } = THREE.MathUtils;
const smooth = (x) => (x = clamp(x, 0, 1), x * x * (3 - 2 * x));

export const HEIGHT = { halyard: 2.6, bollard: 2.3, tern: 2.85, dredge: 3.2 };
// Real proportions when the designs are there, a fair guess when they are not.
const known = await import('../js/robots/designs.js').then((m) => m.DESIGNS, () => ({}));
const LIMB = { halyard: 1, bollard: 1.02, tern: 1.12, dredge: 1.06 };
export function dimsFor(id) {
  if (known[id]) return known[id].dims;
  const k = HEIGHT[id] / 1.75, a = k * LIMB[id];
  return { hipW: .24 * k, shoulderW: .56 * k, shoulderY: .42 * k, torsoLen: .52 * k, neckLen: .05 * k, headR: .138 * k, upperArm: .31 * a, foreArm: .28 * a, gloveLen: .24 * k, gloveR: .115 * k,
    thigh: .37 * k, shin: .36 * k, footLen: .28 * k, ankleH: .10 * k, armR: .067 * k, chestR: .21 * k, waistY: .04 * k };
}

const q = new THREE.Quaternion(), a = new V3(), b = new V3(), up = new V3(0, 1, 0);
export class StandIn {
  constructor(id) {
    this.design = { id, dims: dimsFor(id) }; this.scale = HEIGHT[id] / 1.75; this.group = new THREE.Object3D(); this.bones = {};
    const s = () => ({ c: new V3(), r: 0 }), f = () => ({ c: new V3(), r: 0, v: new V3(), ext: 0 }), l = () => ({ a: new V3(), b: new V3(), r: 0 });
    this.volumes = { head: s(), chest: s(), belly: s(), fistL: f(), fistR: f(), foreL: l(), foreR: l() };
    this.joints = { shoulderL: new V3(), shoulderR: new V3(), hip: new V3(), waist: new V3(), neck: new V3() };
    this.down = false; this.kick = new V3(); this.last = [new V3(), new V3()];
  }
  applyPose(p, dt) {
    const d = this.design.dims, k = this.scale, v = this.volumes, j = this.joints, waist = d.thigh + d.shin + d.ankleH + (d.waistY ?? 0) - .03 * k;
    q.setFromAxisAngle(up, this.group.rotation.y);
    const out = (t) => t.applyQuaternion(q).add(this.group.position);
    const origin = a.set(p.root.x * k, waist + p.root.y * k, p.root.z * k).clone();
    out(j.waist.copy(origin)); out(j.hip.copy(origin).add(b.set(0, -.12 * k, 0)));
    const at = (t, x, y, z) => out(t.set(x, y, z).applyQuaternion(p.torso).add(origin));
    at(v.chest.c, 0, d.torsoLen * .64, -.02 * k); v.chest.r = d.chestR; at(v.belly.c, 0, d.torsoLen * .16, -.03 * k); v.belly.r = d.chestR * .88;
    j.neck.set(0, d.torsoLen + d.neckLen, 0).applyQuaternion(p.torso).add(origin);
    v.head.c.set(0, d.headR, -.02 * k).applyQuaternion(p.head).add(j.neck); out(v.head.c); out(j.neck); v.head.r = d.headR;
    v.head.c.addScaledVector(this.kick, 1); this.kick.multiplyScalar(Math.exp(-9 * dt));
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, arm = i ? p.armR : p.armL, f = i ? v.fistR : v.fistL, l = i ? v.foreR : v.foreL, sh = i ? j.shoulderR : j.shoulderL;
      sh.set(s * d.shoulderW / 2, d.shoulderY, 0).applyQuaternion(p.torso).add(origin);
      l.a.copy(sh).addScaledVector(arm.u, d.upperArm); l.b.copy(l.a).addScaledVector(arm.f, d.foreArm);
      f.c.copy(l.b).addScaledVector(arm.h, d.gloveLen * .55); f.r = d.gloveR; l.r = d.armR;
      f.ext = f.c.distanceTo(sh) / (d.upperArm + d.foreArm + d.gloveLen * .55);
      out(sh); out(l.a); out(l.b); out(f.c);
      b.subVectors(f.c, v.chest.c); f.v.subVectors(b, this.last[i]).divideScalar(Math.max(dt, 1e-3)); this.last[i].copy(b);
    }
  }
  react(part, dir, strength) { if (part === 'head') this.kick.addScaledVector(dir, .14 * strength * this.scale); }
  setDamage() {} setPower() {} fall() { this.down = true; } rise(p) { if (p >= 1) this.down = false; } dispose() {}
}

/* ---------- people ---------- */

const L1 = .29, L2 = .35;                    // shoulder to elbow, elbow to fist, human metres
const GUARD = [new V3(-.02, -.10, -.32), new V3(.02, -.08, -.28)];       // from each shoulder
const HIGH = [new V3(.06, .13, -.24), new V3(-.06, .13, -.22)];
const e = new THREE.Euler(0, 0, 0, 'YXZ'), t1 = new V3(), t2 = new V3(), t3 = new V3(), pole = new V3();

export class Person {
  constructor(style, rng, { latency = .1, react = .25 } = {}) {
    this.style = style; this.rng = rng; this.latency = latency; this.react = react; this.t = 0;
    this.pose = makePose(); this.seen = makePose(); this.ring = Array.from({ length: 24 }, makePose); this.i = 0;
    this.fist = [GUARD[0].clone(), GUARD[1].clone()]; this.punch = null; this.plan = []; this.wait = 1; this.guard = 0; this.dodge = { type: '', t: 9, side: 1, hold: .4 }; this.todo = [];
    this.body = { x: 0, y: 0, z: 0, yaw: -.25, pitch: 0, roll: 0 }; this.phase = 0;
    this.punches = 0;
  }
  /** Things worth reacting to, heard `react` seconds late. */
  hear(ev) { this.todo.push({ at: this.t + this.react * (.85 + .4 * this.rng()), since: this.t, ev }); }

  update(dt, fight, robot, foe) {
    this.t += dt; const { rng, style } = this, down = fight.state.phase === 'down' && fight.state.downWho === 'player';
    while (this.todo.length && this.todo[0].at <= this.t) this.answer(this.todo[0].ev, this.t - this.todo.shift().since);
    this.guard = Math.max(0, this.guard - dt); this.dodge.t += dt;

    if (style !== 'idle' && !down && fight.state.phase === 'fighting') this.think(dt, fight, foe);
    // Body.
    const bt = { x: 0, y: 0, z: 0, yaw: -.25, pitch: -.04, roll: 0 }, d = this.dodge;
    if (d.t < d.hold) { if (d.type === 'duck') { bt.y = -.30; bt.pitch = -.22; } else if (d.type === 'slip') { bt.x = d.side * .14; bt.roll = -d.side * .42; bt.y = -.06; } else if (d.type === 'back') bt.z = .32; }
    const pu = this.punch;
    if (pu) { const s = pu.side ? 1 : -1, go = pu.t > pu.w && pu.t < pu.w + pu.s + .05 ? 1 : pu.t <= pu.w ? -.4 : 0; bt.yaw += s * .5 * go * pu.form; }
    for (const k in bt) this.body[k] += (bt[k] - this.body[k]) * (1 - Math.exp(-(pu ? 20 : 13) * dt));
    const p = this.pose, B = this.body;
    p.root.set(B.x, B.y, B.z); p.torso.setFromEuler(e.set(B.pitch, B.yaw, B.roll)); p.pelvis.setFromEuler(e.set(0, B.yaw * .5, 0)); p.head.setFromEuler(e.set(B.pitch * .4, 0, B.roll * .5));

    // Fists, measured from the shoulders.
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, target = t1.copy(style === 'idle' ? GUARD[i] : this.guard > 0 || style === 'block' ? HIGH[i] : (this.hands ?? GUARD)[i]);
      if (style === 'idle') target.y -= .06;
      let rate = 14;
      if (down && style !== 'idle') { target.set(s * .04, .26 + .24 * Math.sin(this.t * 2 * Math.PI * 1.7), -.12); rate = 25; }
      else if (style === 'flail') { target.copy(this.flail(i)); rate = 30; }
      else if (pu && pu.side === i) {
        const sh = t2.set(s * .2, 0, 0).applyQuaternion(p.torso), aim = t3.copy(pu.aim).sub(sh);
        pu.t += dt;
        if (pu.t < pu.w) target.copy(pu.kind === 'h' ? t1.set(s * .22, -.02, -.16) : pu.kind === 'u' ? t1.set(s * .02, -.34, -.16) : t1.set(s * .02, -.10, -.24)), rate = 22;
        else if (pu.t < pu.w + pu.s) {
          const u = Math.pow((pu.t - pu.w) / pu.s, 1.35), from = pu.from ??= this.fist[i].clone();
          if (pu.kind === 'c') target.lerpVectors(from, aim, u);
          else { const c = pu.kind === 'h' ? t2.set(aim.x + s * .32, aim.y, aim.z * .95) : t2.set(aim.x, aim.y - .34, aim.z * .95); target.copy(from).multiplyScalar((1 - u) * (1 - u)).addScaledVector(c, 2 * u * (1 - u)).addScaledVector(aim, u * u); }
          rate = 200;
        } else rate = 16;
        if (pu.t > pu.w + pu.s + pu.r) { this.punch = null; }
      }
      this.fist[i].lerp(target, 1 - Math.exp(-rate * dt));
      const hook = pu && pu.side === i && pu.kind === 'h';
      pole.set(s * (hook ? 1 : .35), hook ? -.1 : -1, .1).normalize();
      const sh = t2.set(s * .2, 0, 0).applyQuaternion(p.torso);
      solveArm(i ? p.armR : p.armL, sh, t3.copy(this.fist[i]).add(sh), pole, L1, L2);
    }
    // The webcam: late, and rounded off by the filter.
    copyPose(this.ring[this.i], p); this.i = (this.i + 1) % 24;
    blendPose(this.seen, this.ring[(this.i - 1 - Math.round(this.latency / dt) + 48) % 24], 1 - Math.exp(-dt / .035));
    return this.seen;
  }

  flail(i) {
    const f = 2.1 + i * .27, a = this.t * 2 * Math.PI * f + i * 2.4, n = Math.sin(this.t * 1.7 + i) * .5;
    return t3.set((i ? 1 : -1) * (.10 + .16 * Math.sin(a * .5 + n * 3)), -.05 + .22 * Math.sin(a * .73 + 1), -.30 - .24 * Math.sin(a));
  }

  answer(ev, late) {
    if (ev.type === 'dodge' && this.style === 'boxer') { if (this.rng() < .75) { this.plan = this.rng() < .5 ? ['Rc'] : ['Lh', 'Rc']; this.wait = 0; this.dodge.t = 9; } return; }
    if (ev.type !== 'telegraph' || this.style !== 'boxer') return;
    const x = this.rng(), d = this.dodge;
    if (x < .42) return;                                                 // did not see it
    this.plan.length = 0; this.wait = Math.max(this.wait, .35);
    if (x < .76 || ev.punch === 'jab') { this.guard = ev.ms / 1000 + .1; return; }
    d.t = 0; d.hold = Math.max(.25, ev.ms / 1000 - late + .06); d.side = this.rng() < .5 ? -1 : 1;
    d.type = ev.punch === 'hook' ? 'duck' : ev.punch === 'body' ? 'back' : ev.punch === 'uppercut' ? (this.rng() < .6 ? 'back' : 'slip') : this.rng() < .6 ? 'slip' : 'duck';
  }

  think(dt, fight, foe) {
    const { rng, style } = this;
    if (style === 'flail' || style === 'block') return;
    this.wait -= dt;
    if (this.punch || this.wait > 0 || this.guard > 0 || this.dodge.t < this.dodge.hold - .1) return;
    const st = fight.state, box = style === 'boxer';
    if (!this.plan.length) {
      if (box && st.player.steam < 25) { this.wait = .8; return; }
      const x = rng(), covered = st.foe.guard > .6;
      this.plan = !box ? [rng() < .5 ? 'Lc' : 'Lc'] : covered ? (x < .5 ? ['Lb', 'Rc'] : x < .8 ? ['Lc', 'Rb'] : ['Lh']) : x < .3 ? ['Lc', 'Rc'] : x < .5 ? ['Lc'] : x < .7 ? ['Rc', 'Lh'] : x < .85 ? ['Lc', 'Lc', 'Rc'] : ['Lc', 'Ru'];
    }
    const m = this.plan.shift(), side = m[0] === 'L' ? 0 : 1; let kind = m[1]; const body = kind === 'b'; if (body) kind = 'c';
    // Aim where the machine in front is, as seen from inside this one, with a human amount of error.
    const me = fight.me ?? fight.corners[0], v = foe.volumes, k = me.robot.scale, aim = new V3(), err = box ? .07 : .06;
    toLocal(aim, (body ? v.chest : v.head).c, me.body, me.yaw).divideScalar(k); aim.y -= 1.44 + this.body.y; aim.z -= 0;
    aim.x += (rng() - .5) * 2 * err; aim.y += (rng() - .5) * 2 * err;
    this.punch = { side, kind, t: 0, w: .09, s: (kind === 'c' ? .17 : .21) * (.9 + .3 * rng()), r: .20, aim, form: box ? .75 + .4 * rng() : .5, from: null };
    this.punches++;
    this.wait = this.plan.length ? .02 : box ? .60 + .9 * rng() : .5 + .5 * rng();
  }
}

/** One whole fight at 60 Hz. `watch(fight, events, dt)` is called every step. */
export function play({ Fight, foeId, style, seed, rng, watch, Robot = StandIn, person, hz = 60, limit = 1200, ...opts }) {
  const player = new Robot('halyard'), foe = new Robot(foeId), man = person ?? new Person(style, rng);
  const fight = new Fight({ player, foe, foeId, seed, ...opts }), dt = 1 / hz;
  let now = 1000, t = 0, rest = 0;
  fight.startRound();
  while (t < limit && fight.state.phase !== 'over') {
    now += dt * 1000; t += dt;
    const pose = man.update(dt, fight, player, foe), evs = fight.update(dt, now, pose);
    for (const ev of evs) {
      if (ev.type === 'telegraph' || (ev.type === 'dodge' && ev.who === 'foe')) man.hear(ev);
      if (ev.type === 'hit') (ev.who === 'player' ? foe : player).react(ev.target, ev.dir, ev.strength);
      if (ev.type === 'down') (ev.who === 'player' ? foe : player).fall(ev.dir);
    }
    if (fight.state.phase === 'down') (fight.state.downWho === 'player' ? player : foe).rise(fight.state.riseProgress);
    watch?.(fight, evs, dt, pose, now);
    if (fight.state.phase === 'rest' && (rest += dt) > 1) { rest = 0; fight.startRound(); }
  }
  return { fight, seconds: t, state: fight.state };
}
