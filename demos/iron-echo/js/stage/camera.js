// The camera operator. Each mode proposes a place, a point to look at and a lens; springs smooth it,
// mode changes are flown along an arc around the ring, then shake and the punch-in go on top.
import * as THREE from '../../vendor/three/three.bundle.min.js';

const { clamp, lerp, smoothstep, degToRad } = THREE.MathUtils;
const DEG = Math.PI / 180, TAU = Math.PI * 2;
const V = () => new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0), ZERO = V();

/** Critically damped spring on a vector: no overshoot, whatever the frame rate. */
class Spring3 {
  constructor() { this.x = V(); this.v = V(); }
  set(to) { this.x.copy(to); this.v.set(0, 0, 0); return this.x; }
  to(target, time, dt) {
    const w = 2 / Math.max(time, 1e-4), k = w * dt, e = 1 / (1 + k + 0.48 * k * k + 0.235 * k * k * k);
    for (const a of AXES) { const d = this.x[a] - target[a], t = (this.v[a] + w * d) * dt; this.v[a] = (this.v[a] - w * t) * e; this.x[a] = target[a] + (d + t) * e; }
    return this.x;
  }
}
class Spring1 {
  constructor(x = 0) { this.x = x; this.v = 0; }
  to(target, time, dt) {
    const w = 2 / Math.max(time, 1e-4), k = w * dt, e = 1 / (1 + k + 0.48 * k * k + 0.235 * k * k * k), d = this.x - target, t = (this.v + w * d) * dt;
    this.v = (this.v - w * t) * e; return (this.x = target + (d + t) * e);
  }
}
const AXES = ['x', 'y', 'z'];

/** Smooth noise in -1..1: three sines that never line up. Cheap, and it does not buzz. */
const wobble = (t, seed) => 0.5 * Math.sin(t * 1.0 + seed * 12.9) + 0.32 * Math.sin(t * 2.17 + seed * 78.2) + 0.18 * Math.sin(t * 4.31 + seed * 37.7);

const YAW = 50, PITCH = 16;      // fight view on an ordinary screen: behind the player's right shoulder, far enough round to see both pairs of fists
// Scratch
const mid = V(), fwd = V(), right = V(), want = V(), look = V(), eye = V(), a = V(), b = V(), bx = V(), by = V(), bz = V(), lean = V(), cylA = { a: 0, r: 0, y: 0 }, cylB = { a: 0, r: 0, y: 0 };
const pad = { c: V(), r: 0.3 };                   // the player's near shoulder, a ball like the other volumes
const euler = new THREE.Euler(0, 0, 0, 'YXZ'), qShake = new THREE.Quaternion();

/** How close the sight line from e to t passes to a ball, as clear space in metres (negative = hidden). */
function clearance(e, t, ball, targetR) {
  a.subVectors(t, e); b.subVectors(ball.c, e);
  const k = clamp(b.dot(a) / a.lengthSq(), 0, 1);
  // The target is seen as a cone from the eye, so its radius counts in proportion to where the ball is.
  return a.multiplyScalar(k).sub(b).length() - ball.r - targetR * k;
}

export class CameraRig {
  /** options: reduced (motion), sway, blendTime. `mode` is written by the game; see the shots below for what each one does. */
  constructor(camera, options = {}) {
    this.camera = camera;
    this.mode = 'title';
    this.reduced = options.reduced ?? (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false);
    this.sway = options.sway ?? 1;          // how much the camera ducks and slips with the player (0..1)
    this.blendTime = options.blendTime ?? 1.25;
    this.framing = { x: 0, y: 0 };          // slide the subject across the screen, -1..1 of half a screen (menus beside the robot)
    this.focus = null;                      // robot to film in 'down' and 'victory'; worked out from who is standing if left null
    this.minHeight = 0.32;
    this.maxRadius = Infinity;              // clamp from the ring centre, if the arena needs one
    this.t = 0; this.modeT = 0; this._mode = null; this.trauma = 0; this.shakeT = 0;
    this.pos = new Spring3(); this.aim = new Spring3(); this.fov = new Spring1(40); this.kick = new Spring1(0); this.shove = new Spring3(); this.standP = new Spring3(); this.standF = new Spring3();
    this.fromPos = V(); this.fromAim = V(); this.fromVel = V(); this.fromFov = 40; this.blend = 1; this.blendFor = 1;
    this.yaw = 26; this.pitch = 6; this.yawFix = new Spring1(0); this.pitchFix = new Spring1(0); this.dist = new Spring1(5);
    this.headRest = new WeakMap(); this.leanS = new Spring3(); this.roll = new Spring1(0); this._cut = true;
    this.outPos = V(); this.outAim = V(0, 1.4, 0); this.outFov = 40; this.shiftS = { x: new Spring1(0), y: new Spring1(0) };
    this.orbit = 0.55;
  }

  /** Impact shake. amount 0..1 adds up; the picture moves with its square, so small hits stay small. */
  shake(amount) { this.trauma = Math.min(1, this.trauma + amount); }
  /** A quick push of the lens toward the hit, back in a quarter of a second. */
  punchIn(amount) { this.kick.v -= clamp(amount, 0, 1) * (this.reduced ? 55 : 215); }
  /** Extra: knock the camera along a world direction (0..1). */
  shoveBy(dir, amount) { this.shove.v.addScaledVector(dir, amount * (this.reduced ? 0.4 : 1.7)); }
  /** Extra: the next update jumps to the current mode without flying there. */
  cut() { this._cut = true; }
  /** Extra: the whole recipe for a Fight event. `who` is the attacker, so a foe's hit is one the player takes: that one is felt. */
  impact(e) {
    const taken = e.who === 'foe', s = e.strength ?? 0;
    if (e.type === 'hit') {
      this.shake(taken ? 0.34 + (e.heavy ? 0.42 : 0.26) * s : (e.heavy ? 0.2 : 0.06) + 0.2 * s); if (!taken) this.punchIn(e.heavy ? 0.4 + 0.4 * s : 0.2 * s); this.shoveBy(e.dir, (taken ? 1 : 0.35) * s);
    } else if (e.type === 'block') { this.shake((taken ? 0.14 : 0.04) + 0.12 * s); if (e.dir && taken) this.shoveBy(e.dir, 0.3 * s); }
    else if (e.type === 'down') this.shake(0.7);
  }

  update(dt, { player, foe = null }) {
    const cam = this.camera; this.t += dt; this.modeT += dt;
    const wide = smoothstep(cam.aspect, 0.5, 1.45);                     // 0 = upright phone, 1 = ordinary screen
    if (this.mode !== this._mode) this._enter(player, foe);
    this._track(player, dt); if (foe) this._track(foe, dt);

    this[{ title: '_title', mirror: '_mirror', fight: foe ? '_fight' : '_mirror', down: '_down', victory: '_victory' }[this.mode] || '_title'](player, foe, dt, wide);
    // Each mode has left its wish in want, look, this.wantFov and this.ease.
    want.y = Math.max(want.y, this.minHeight);
    const flat = Math.hypot(want.x, want.z); if (flat > this.maxRadius) { want.x *= this.maxRadius / flat; want.z *= this.maxRadius / flat; }
    if (this._fresh) { this.pos.set(want); this.aim.set(look); this.fov.x = this.wantFov; this.fov.v = 0; this._fresh = false; }
    else { this.pos.to(want, this.ease, dt); this.aim.to(look, this.ease * 0.75, dt); this.fov.to(this.wantFov, this.ease, dt); }

    this.outPos.copy(this.pos.x); this.outAim.copy(this.aim.x); this.outFov = this.fov.x;
    if (this.blend < 1) this._fly(dt, player, foe);
    this._place(dt);
  }

  // ------------------------------------------------------------------------------------------
  _enter(player, foe) {
    const first = this._mode === null || this._cut;
    this._mode = this.mode; this.modeT = 0; this._fresh = true; this._cut = false; this._who = null; this.turn = 0;
    if (first) { this.blend = 1; return; }
    this.fromPos.copy(this.outPos); this.fromAim.copy(this.outAim); this.fromFov = this.outFov; this.fromVel.copy(this.pos.v).clampLength(0, 2);
    this.blend = 0; this.blendFor = this.blendTime * (this.mode === 'down' ? 0.75 : 1);
  }
  /** Fly from the old shot to the new one round the ring, never through the robots. */
  _fly(dt, player, foe) {
    this.fromVel.multiplyScalar(Math.exp(-3 * dt)); this.fromPos.addScaledVector(this.fromVel, dt);
    this._centre(player, foe, mid);
    polar(this.fromPos, mid, cylA); polar(this.outPos, mid, cylB);
    const turn = ((cylB.a - cylA.a + Math.PI * 3) % TAU) - Math.PI;
    if (this.blend === 0) this.blendFor *= 0.8 + 1.1 * Math.abs(turn) / Math.PI;     // half way round the ring takes twice as long
    this.blend = Math.min(1, this.blend + dt / this.blendFor);
    const e = this.blend, k = e * e * e * (e * (6 * e - 15) + 10);
    const angle = cylA.a + turn * k, bulge = Math.sin(Math.PI * k) * Math.min(1, Math.abs(turn)) * 1.1;
    const r = lerp(cylA.r, cylB.r, k) + bulge;
    this.outPos.set(mid.x + Math.sin(angle) * r, lerp(cylA.y, cylB.y, k) + bulge * 0.35, mid.z + Math.cos(angle) * r);
    this.outAim.lerpVectors(this.fromAim, this.outAim, k); this.outFov = lerp(this.fromFov, this.outFov, k);
  }
  /** Final transform: aim, framing shift, lean, shove, shake, lens. */
  _place(dt) {
    const cam = this.camera, calm = this.reduced ? 0.12 : 1;
    this.shove.to(ZERO, 0.16, dt); this.kick.to(0, 0.13, dt);
    cam.position.copy(this.outPos).add(this.shove.x);
    cam.up.copy(UP); cam.lookAt(this.outAim);
    const fov = clamp(this.outFov + this.kick.x, 12, 80), tanV = Math.tan(degToRad(fov) / 2);
    const sx = this.shiftS.x.to(this.framing.x, 0.5, dt), sy = this.shiftS.y.to(this.framing.y, 0.5, dt);
    this.trauma = Math.max(0, this.trauma - dt * 1.55); this.shakeT += dt * (15 + 13 * this.trauma);
    const s = this.trauma * this.trauma * calm, t = this.shakeT;
    euler.set(wobble(t, 1) * s * 1.9 * DEG - Math.atan(sy * tanV), wobble(t, 2) * s * 1.7 * DEG + Math.atan(sx * tanV * cam.aspect), wobble(t, 3) * s * 2.6 * DEG + this.roll.x);
    cam.quaternion.multiply(qShake.setFromEuler(euler));
    cam.translateX(wobble(t, 4) * s * 0.035); cam.translateY(wobble(t, 5) * s * 0.035);
    if (Math.abs(cam.fov - fov) > 1e-3) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
  }

  // Shots --------------------------------------------------------------------------------------
  /** Over the player's right shoulder. The angle opens until the foe's head and fists are clear. */
  _fight(player, foe, dt, wide) {
    const P = player.volumes, F = foe.volumes;
    // Film where the two stand, not every lunge: steps are followed gently, so the picture stays calm from across a room.
    const calm = this.reduced ? 0.8 : 0.42; if (this._fresh) { this.standP.set(player.group.position); this.standF.set(foe.group.position); }
    const at = this.standP.to(player.group.position, calm, dt), foeAt = this.standF.to(foe.group.position, calm, dt);
    fwd.subVectors(foeAt, at).setY(0); if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1); fwd.normalize();
    right.crossVectors(fwd, UP);
    const tallP = this._rest(player).top, tallF = this._rest(foe).top;
    const yaw = lerp(32, YAW, wide), pitch = lerp(23, PITCH, wide);

    // Point of interest: between the two, at the height that shares the picture evenly between head room and feet.
    mid.lerpVectors(at, foeAt, lerp(0.42, 0.46, wide)); mid.y = 0.6 * Math.max(tallF + 0.08, tallP) + 0.4 * 0.14 * Math.min(tallF, tallP);

    // Measure how much the player's head, chest and near shoulder cover what matters, and turn away from it.
    pad.c.copy(P.chest.c).addScaledVector(right, P.chest.r * 0.95).lerp(P.foreR.a, 0.25); pad.r = P.chest.r * 0.55; pad.c.y = P.chest.c.y + P.chest.r * 0.35;
    this._dir(yaw + this.yawFix.x, pitch + this.pitchFix.x); eye.copy(mid).addScaledVector(bz, this.dist.x);
    let hidden = this._hidden(eye, P, F), dy = 0, dp = 0;
    if (hidden > 0) {
      this._dir(yaw + this.yawFix.x + 2, pitch + this.pitchFix.x); eye.copy(mid).addScaledVector(bz, this.dist.x); dy = hidden - this._hidden(eye, P, F);
      this._dir(yaw + this.yawFix.x, pitch + this.pitchFix.x + 2); eye.copy(mid).addScaledVector(bz, this.dist.x); dp = hidden - this._hidden(eye, P, F);
      const l = Math.hypot(dy, dp) || 1; dy /= l; dp /= l;
      this.yawWant = clamp((this.yawWant || 0) + dy * hidden * 260 * dt, -8, lerp(9, 14, wide)); this.pitchWant = clamp((this.pitchWant || 0) + Math.max(0, dp) * hidden * 200 * dt, 0, 8);
    } else { const ease = Math.exp(-0.45 * dt); this.yawWant = (this.yawWant || 0) * ease; this.pitchWant = (this.pitchWant || 0) * ease; }
    this.yawFix.to(this.yawWant, 0.45, dt); this.pitchFix.to(this.pitchWant, 0.45, dt);
    const drift = this.reduced ? 0 : 1.1 * Math.sin(this.t * 0.31);
    this._dir(yaw + this.yawFix.x + drift, pitch + this.pitchFix.x);

    // Back off until everything that matters fits below the health bars. Standing heights, so a duck does not zoom.
    const fov = lerp(50, 36, wide), tv = Math.tan(degToRad(fov) / 2), th = tv * this.camera.aspect;
    let d = 0;
    a.copy(foeAt).setY(tallF + 0.08); d = Math.max(d, fit(a, th * 0.8, tv * 0.68));
    a.copy(foeAt).setY(tallF * 0.14); d = Math.max(d, fit(a, th * 0.8, tv * 0.96));
    a.copy(foeAt).setY(tallF * 0.6).addScaledVector(bx, tallF * 0.3); d = Math.max(d, fit(a, th * 0.9, tv));
    a.copy(at).setY(tallP + 0.04); d = Math.max(d, fit(a, th * 0.9, tv * 0.68));
    a.copy(at).setY(tallP * 0.14); d = Math.max(d, fit(a, th * 0.9, tv * lerp(1.4, 1, wide)));
    a.copy(at).setY(tallP * 0.62).addScaledVector(bx, -tallP * 0.27); d = Math.max(d, fit(a, th * 0.96, tv));
    this.dist.to(d, this._fresh ? 1e-4 : 0.5, dt);

    // The camera rides with the player's head: a third of a slip, half of a duck, and a breath of roll.
    this._lean(player, dt);
    const g = this.sway * (this.reduced ? 0.4 : 1), slip = lean.dot(right);
    want.copy(mid).addScaledVector(bz, this.dist.x).addScaledVector(right, slip * 0.34 * g).addScaledVector(fwd, lean.dot(fwd) * 0.2 * g); want.y += lean.y * 0.42 * g;
    look.copy(mid).addScaledVector(right, slip * 0.1 * g); look.y += lean.y * 0.1 * g;
    this.roll.to(-slip * 0.055 * g, 0.2, dt);
    this.wantFov = fov; this.ease = 0.2;
  }
  _hidden(e, P, F) {
    let h = 0;
    const need = (t, r, w, space) => { h += w * Math.max(0, space - Math.min(clearance(e, t, P.head, r), clearance(e, t, P.chest, r), clearance(e, t, pad, r))); };
    need(F.head.c, F.head.r * 0.9, 1, 0.07);
    // Fists only matter while they are on their way in, not when they have arrived.
    if (F.fistL.ext > 0.25 && F.fistL.ext < 0.85) need(F.fistL.c, F.fistL.r * 0.5, 0.6, 0.02);
    if (F.fistR.ext > 0.25 && F.fistR.ext < 0.85) need(F.fistR.c, F.fistR.r * 0.5, 0.6, 0.02);
    return h;
  }

  /** Slow low orbit, as if from a small boat going round the barge. */
  _title(player, foe, dt, wide) {
    this.orbit += dt * (this.reduced ? 0.012 : 0.055);
    const top = this._rest(player).top;
    this._centre(player, foe, mid);
    const swing = Math.PI + 0.85 * Math.sin(this.orbit * 1.0), r = this._distanceFor(top * (foe ? 1.5 : 1.12), 34, wide) + 0.35 * Math.sin(this.orbit * 0.7);
    want.set(mid.x + Math.sin(swing) * r, 0.62 + 0.2 * Math.sin(this.orbit * 1.7), mid.z + Math.cos(swing) * r);
    look.copy(mid).setY(top * 0.56);
    this.roll.to(this.reduced ? 0 : 0.012 * Math.sin(this.t * 0.4), 0.5, dt);
    this.wantFov = 34; this.ease = 0.5;
  }
  /** Facing the player's robot, three-quarter, arms out at full stretch still in frame. */
  _mirror(player, foe, dt, wide) {
    const top = this._rest(player).top, span = armSpan(player, top), drift = this.reduced ? 0 : Math.sin(this.t * 0.16);
    const angle = Math.PI + (0.34 + 0.13 * drift) * (0.45 + 0.55 * wide), fov = 34, tv = Math.tan(degToRad(fov) / 2), th = tv * this.camera.aspect;
    const r = Math.max(top * 1.2 / 2 / (tv * 0.92), (span / 2 + 0.12) * 0.97 / (th * 0.94)) + 0.25;
    angleAround(player.group, angle, r, want); want.y = top * 0.56 + 0.12 * drift;
    look.copy(player.group.position).setY(top * 0.535);
    this.roll.to(0, 0.4, dt); this.wantFov = fov; this.ease = 0.45;
  }
  /** On the deck beside whoever fell, the other one standing over them. */
  _down(player, foe, dt, wide) {
    const who = this._chosen(player, foe) || this._fallen(player, foe), other = who === player ? foe : player, W = who.volumes;
    if (who !== this._who) { this._who = who; if (this.modeT > 0.05) { this.fromPos.copy(this.outPos); this.fromAim.copy(this.outAim); this.fromFov = this.outFov; this.blend = 0; this.blendFor = this.blendTime; } this._fresh = true; }
    if (other) fwd.subVectors(other.group.position, who.group.position).setY(0); else fwd.set(0, 0, 1).applyQuaternion(who.group.quaternion);
    if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1); fwd.normalize(); right.crossVectors(fwd, UP);
    a.lerpVectors(W.chest.c, W.head.c, 0.4); const top = this._rest(who).top, low = clamp(a.y / (top * 0.72), 0, 1), creep = this.reduced ? 0 : Math.min(this.modeT * 0.05, 0.5);
    b.copy(who.group.position).setY(a.y).lerp(a, 0.7);
    // Rising again: the lens climbs with them.
    const far = (lerp(2.1, 2.9, low) + (1 - wide) * 2.0 - creep) * top / 2.6;
    want.copy(b).addScaledVector(fwd, -far * 0.82).addScaledVector(right, far * 0.62); want.y = lerp(0.36, 1.0, low);
    look.copy(b).addScaledVector(fwd, 0.55 * (1 - 0.4 * low)); look.y = lerp(0.85, top * 0.55, low);
    this.roll.to(this.reduced ? 0 : 0.05 * (1 - low), 0.6, dt);
    this.wantFov = lerp(58, 46, wide); this.ease = 0.38;
  }
  /** Rising arc round the winner. */
  _victory(player, foe, dt, wide) {
    const who = this._chosen(player, foe) || (foe && this._height(foe) > this._height(player) ? foe : player), top = this._rest(who).top;
    if (who !== this._who) { this._who = who; if (this.modeT > 0.05) this._fresh = true; }
    this.turn += dt * (this.reduced ? 0.02 : 0.2 / (1 + this.modeT * 0.035));
    const k = 1 - Math.exp(-this.modeT * 0.3), r = this._distanceFor(top * lerp(1.12, 1.34, k), 36, wide);
    // Sweep across the winner's front and back again. If the other one is still standing there, stay to the side of it.
    const other = who === player ? foe : player, blocked = other && this._height(other) > 0.6;
    angleAround(who.group, blocked ? Math.PI - 1.2 - 0.22 * Math.cos(this.turn) : Math.PI - 0.75 * Math.cos(this.turn), r, want); want.y = lerp(0.5, top * 1.12, k * k);
    look.copy(who.group.position).setY(top * lerp(0.66, 0.6, k));
    this.roll.to(0, 0.5, dt); this.wantFov = 36; this.ease = 0.4;
  }

  // Helpers ------------------------------------------------------------------------------------
  /** Fills bx, by, bz: camera axes for a yaw to the right of straight behind and a pitch, in degrees. */
  _dir(yaw, pitch) {
    const y = yaw * DEG, p = pitch * DEG;
    bz.copy(fwd).multiplyScalar(-Math.cos(y)).addScaledVector(right, Math.sin(y)).multiplyScalar(Math.cos(p)); bz.y = Math.sin(p);
    bx.crossVectors(UP, bz).normalize(); by.crossVectors(bz, bx);
  }
  _distanceFor(height, fov, wide) { return height / 2 / Math.tan(degToRad(fov) / 2) * lerp(1.45, 1.06, wide); }
  _centre(player, foe, out) { out.copy(player.group.position); if (foe && this.mode !== 'mirror') out.lerp(foe.group.position, 0.5); return out.setY(0); }
  /** Each robot's head at rest: a slow average, plus its standing height, learned while it is upright. */
  _rest(robot) {
    let r = this.headRest.get(robot);
    if (!r) {
      const h = robot.volumes.head, d = robot.design?.dims, tall = d ? (d.shoulderY || 0) + (d.neckLen || 0) + (d.headR || 0) * 2 : 0;
      r = { local: V().copy(h.c).sub(robot.group.position), top: Math.max(tall, h.c.y + h.r, 1.6), fall: 0 }; this.headRest.set(robot, r);
    }
    return r;
  }
  _track(robot, dt) {
    const r = this._rest(robot), h = robot.volumes.head; a.subVectors(h.c, robot.group.position);
    const y = h.c.y + h.r, k = 1 - Math.exp(-dt / (y > r.top * 0.85 ? 1.6 : 14));    // ducks are not the new normal; a fall never is
    r.local.lerp(a, k); r.top += (Math.max(y, r.top * 0.9) - r.top) * (1 - Math.exp(-dt / (y > r.top ? 1.5 : 9)));
  }
  _lean(robot, dt) { const r = this._rest(robot); lean.subVectors(robot.volumes.head.c, robot.group.position).sub(r.local).clampLength(0, 0.9); lean.copy(this.leanS.to(lean, 0.1, dt)); }
  _chosen(player, foe) { return this.focus && (this.focus === player || this.focus === foe) ? this.focus : null; }
  _height(robot) { return (robot.volumes.head.c.y + robot.volumes.head.r) / this._rest(robot).top; }
  _fallen(player, foe) {
    if (!foe) return player;
    if (robotDown(player) !== robotDown(foe)) return robotDown(player) ? player : foe;
    const d = this._height(player) - this._height(foe); if (this._who && Math.abs(d) < 0.12) return this._who;   // no flicker while they are level
    return d < 0 ? player : foe;
  }
  dispose() { this.headRest = new WeakMap(); }
}

function robotDown(r) { const d = r.down; return typeof d === 'number' ? d > 0 : !!d; }
/** Distance from mid at which world point q sits inside the given half-tangents, camera axes bx by bz. */
function fit(q, th, tv) { q.sub(mid); return q.dot(bz) + Math.max(Math.abs(q.dot(bx)) / th, Math.abs(q.dot(by)) / tv); }
function polar(p, c, out) { const x = p.x - c.x, z = p.z - c.z; out.a = Math.atan2(x, z); out.r = Math.hypot(x, z); out.y = p.y; }
/** Point at `angle` round a robot, where PI is straight in front of its face. */
function angleAround(group, angle, r, out) { fwd.set(0, 0, 1).applyQuaternion(group.quaternion).setY(0).normalize(); const f = Math.atan2(fwd.x, fwd.z) + angle; return out.set(group.position.x + Math.sin(f) * r, 0, group.position.z + Math.cos(f) * r); }
function armSpan(robot, top) { const d = robot.design?.dims; return d?.upperArm ? d.shoulderW + 2 * (d.upperArm + d.foreArm + (d.gloveLen || 0.2)) : top * 1.05; }
