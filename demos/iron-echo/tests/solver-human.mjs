// A synthetic boxer in front of a synthetic webcam, for solver.test.mjs.
// Known BodyPoses go through forward kinematics to joints, through a pinhole camera to a picture, and
// then through a model of MediaPipe's habits, measured by running it on photos and on filmed 3D people whose
// pose is known (see solver.film.test.mjs for a real recording): world landmarks drawn relative to the line of
// sight; a trunk that leans far at the camera while both arms are out sideways, and hardly in a guard; a
// shoulder point on top of the shoulder, not in the joint; about half of the shoulders' turn; upper arms with
// the right slope but squashed depth; forearms that point about half way at the camera whatever they do. Noise
// as measured by perturbing a photo: the whole body rocks toward and away from the camera by a degree or two,
// depth within a limb is good to 1 to 2 cm, hips are the least steady in the picture, part of the noise is slow.
import * as THREE from '../vendor/three/three.bundle.min.js';
import { makePose, copyPose } from '../js/pose.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const RAD = Math.PI / 180;

export function rng(seed) {
  let a = seed >>> 0;
  const u = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  u.gauss = () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());
  return u;
}

export const BODY = { W: 0.37, hipW: 0.22, T: 0.5, u: 0.285, f: 0.262, hand: 0.09, thigh: 0.42, shin: 0.41, hipY: 0.95 };

// ---------------------------------------------------------------- poses
const minJerk = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * k * (10 - 15 * k + 6 * k * k); };
/** 0 to 1 to 0: out over `out` ms, held, back. */
export const pulse = (t, start, out, hold, back) => (t < start + out + hold ? minJerk((t - start) / out) : 1 - minJerk((t - start - out - hold) / back));

export const quat = (pitch, yaw, roll) => new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch * RAD, yaw * RAD, roll * RAD, 'YXZ'));

export function guard() {
  const p = makePose();
  p.torso.copy(quat(-6, -14, 0)); p.pelvis.copy(quat(-2, -10, 0)); p.head.copy(quat(0, 0, 0));
  return p;
}
export function wide() {
  const p = makePose();
  for (const [a, s] of [[p.armL, -1], [p.armR, 1]]) { a.u.set(s, -0.02, -0.03).normalize(); a.f.set(s, 0.03, -0.05).normalize(); a.h.copy(a.f); }
  return p;
}

const wristOf = (p, k) => {      // wrist relative to the shoulder
  const a = k ? p.armR : p.armL; return a.u.clone().multiplyScalar(BODY.u).addScaledVector(a.f, BODY.f);
};
/** Bend an arm so that the wrist is at w (relative to the shoulder), elbow toward `pole`. */
function reach(p, k, w, pole) {
  const a = k ? p.armR : p.armL, d = Math.min(w.length(), (BODY.u + BODY.f) * 0.999), n = w.clone().normalize();
  const x = (BODY.u ** 2 - BODY.f ** 2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, BODY.u ** 2 - x * x));
  const o = pole.clone().addScaledVector(n, -pole.dot(n)).normalize();
  const e = n.clone().multiplyScalar(x).addScaledVector(o, h);
  a.u.copy(e).normalize(); a.f.copy(n.multiplyScalar(d)).sub(e).normalize(); a.h.copy(a.f);
}

/** A straight punch. k = 1 is the right hand. s = how far out, 0..1. */
export function straight(p, k, s, { yaw = k ? 34 : -10, up = 0.02, across = 0.06 } = {}) {
  const from = wristOf(guard(), k), side = k ? 1 : -1, len = (BODY.u + BODY.f) * 0.99;
  const to = V(-side * across, up, -1).normalize().multiplyScalar(len);
  const w = from.lerp(to, s); w.y += Math.sin(Math.PI * s) * 0.015;
  reach(p, k, w, V(side * 0.35, -1, 0.1));
  p.torso.copy(quat(-6 - 4 * s, -14 + yaw * s, 0)); p.pelvis.copy(quat(-2, -10 + yaw * 0.6 * s, 0));
  return p;
}
export function hook(p, k, s) {
  const side = k ? 1 : -1, g = guard(), a = k ? p.armR : p.armL, b = k ? g.armR : g.armL;
  const mid = { u: V(side * 0.8, -0.25, -0.1).normalize(), f: V(side * 0.1, 0.25, -0.95).normalize() };
  const end = { u: V(side * 0.55, -0.05, -0.83).normalize(), f: V(-side * 0.9, 0.1, -0.35).normalize() };
  const k1 = Math.min(1, s * 2), k2 = Math.max(0, s * 2 - 1);
  for (const j of ['u', 'f']) a[j].copy(b[j]).lerp(mid[j], k1).normalize().lerp(end[j], k2).normalize();
  a.h.copy(a.f); p.torso.copy(quat(-6, -14 - side * -30 * s, 0)); p.pelvis.copy(quat(-2, -10 + side * 20 * s, 0));
  return p;
}
export { reach, V, makePose, copyPose };

// ---------------------------------------------------------------- the camera and the landmark model
export class Webcam {
  constructor({ height = 1.0, distance = 2.1, tilt = 12, roll = 0, hfov = 70, aspect = 16 / 9, fps = 30, delay = 60, jitter = 4, noise = 1,
    drop = 0.02, seed = 1, seated = false, bias = 1, spread = 16, high = 0.04, squash = 1, offX = 0 } = {}) {
    Object.assign(this, { height, distance, tilt: tilt * RAD, rollA: roll * RAD, aspect, fps, delay, jitter, noise, drop, seated, bias: bias * RAD, spread: spread * RAD, high, squash, offX });
    this.f = aspect / 2 / Math.tan(hfov / 2 * RAD);
    this.r = rng(seed); this.slow = new Float64Array(33 * 6); this.sm = null;
    this.J = Array.from({ length: 33 }, () => V(0, 0, 0));
  }

  joints(p) {
    const { J } = this, B = BODY, hipY = this.seated ? 0.62 : B.hipY;
    const hip = V(this.offX + p.root.x, hipY + p.root.y, p.root.z);
    const at = (i, base, x, y, z, q) => { J[i].set(x, y, z); if (q) J[i].applyQuaternion(q); J[i].add(base); };
    for (let k = 0; k < 2; k++) {
      const s = k ? 1 : -1, a = k ? p.armR : p.armL, l = k ? p.legR : p.legL;
      at(23 + k, hip, s * B.hipW / 2, 0, 0, p.pelvis); at(11 + k, hip, s * B.W / 2, B.T, 0, p.torso);
      J[13 + k].copy(J[11 + k]).addScaledVector(a.u, B.u); J[15 + k].copy(J[13 + k]).addScaledVector(a.f, B.f);
      const side = V(0, 1, 0).cross(a.h).normalize().multiplyScalar(0.03);
      J[19 + k].copy(J[15 + k]).addScaledVector(a.h, B.hand).add(side); J[17 + k].copy(J[15 + k]).addScaledVector(a.h, B.hand).sub(side); J[21 + k].copy(J[15 + k]).addScaledVector(a.h, 0.05);
      if (this.seated) { J[25 + k].copy(J[23 + k]).add(V(s * 0.05, -0.02, -B.thigh)); J[27 + k].copy(J[25 + k]).add(V(0, -B.shin, 0)); }
      else { // feet stay put: knees fold forward to take up any duck
        const foot = V(this.offX + s * 0.16, 0.12, k ? 0.16 : -0.16), d = foot.clone().sub(J[23 + k]), len = Math.min(d.length(), (B.thigh + B.shin) * 0.999), n = d.normalize();
        const x = (B.thigh ** 2 - B.shin ** 2 + len * len) / (2 * len), h = Math.sqrt(Math.max(0, B.thigh ** 2 - x * x));
        const o = V(s * 0.2, 0, -1).addScaledVector(n, -V(s * 0.2, 0, -1).dot(n)).normalize();
        J[25 + k].copy(J[23 + k]).addScaledVector(n, x).addScaledVector(o, h); J[27 + k].copy(foot);
        l.u.copy(J[25 + k]).sub(J[23 + k]).normalize(); l.f.copy(foot).sub(J[25 + k]).normalize();
      }
      J[29 + k].copy(J[27 + k]).add(V(0, -0.06, 0.05)); J[31 + k].copy(J[27 + k]).add(V(0, -0.07, -0.14));
    }
    const neck = V(0, B.T + 0.1, -0.02).applyQuaternion(p.torso).add(hip);
    const h = (i, x, y, z) => at(i, neck, x, y, z, p.head);
    h(0, 0, 0.075, -0.13); h(7, -0.075, 0.09, 0); h(8, 0.075, 0.09, 0);
    for (let i = 1; i < 7; i++) h(i, (i < 4 ? -1 : 1) * (0.015 + 0.012 * ((i - 1) % 3)), 0.115, -0.1);
    h(9, -0.025, 0.035, -0.105); h(10, 0.025, 0.035, -0.105);
    // someone standing to one side turns to face the camera
    if (this.offX) { const turn = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.atan2(this.offX, this.distance)); for (const j of J) { j.x -= this.offX; j.applyQuaternion(turn); j.x += this.offX; } }
    return J;
  }

  /** The frame MediaPipe would send for pose p. */
  frame(p, t, { hide = null } = {}) {
    const J = this.joints(p), { r, f, aspect, slow } = this, n = this.noise, top = V(0, this.high, 0).applyQuaternion(p.torso);
    const apart = Math.min(1, Math.max(0, (Math.min(-p.armL.u.x - p.armL.f.x, p.armR.u.x + p.armR.f.x) - 0.6) / 1.2));   // arms out sideways, 0 to 1
    J[11].add(top); J[12].add(top);
    const image = new Float32Array(132), world = new Float32Array(132);
    const c = Math.cos(this.tilt), s = Math.sin(this.tilt), cr = Math.cos(this.rollA), sr = Math.sin(this.rollA);
    const cam = J.map((j) => {   // x right, y down, z away; the camera stands at z = -distance looking at +z, tilted up
      const x = -j.x, y = this.height - j.y, z = j.z + this.distance, yc = y * c + z * s, zc = z * c - y * s;
      return V(x * cr - yc * sr, x * sr + yc * cr, zc);
    });
    // the model sees a crop around the body, so its axes follow the line of sight to the crop
    const mid = cam[23].clone().add(cam[24]).multiplyScalar(0.5), aim = mid.clone().multiplyScalar(0.65).add(cam[11].clone().add(cam[12]).multiplyScalar(0.175));
    const az = Math.atan2(aim.x, aim.z), el = Math.atan2(aim.y, Math.hypot(aim.x, aim.z));
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(el * 0.9 + this.bias + this.spread * apart, -az, 0, 'XYZ'));
    const rel = cam.map((j) => j.clone().sub(mid).applyQuaternion(q).multiplyScalar(0.94));
    const sq = this.squash, deep = (rel[11].z - rel[12].z) * 0.25;            // half of the turn of the shoulders is lost
    for (const [i, z] of [[11, -deep], [12, deep]]) { rel[i].z += z; rel[i + 2].z += z; rel[i + 4].z += z; for (const j of [6, 8, 10]) rel[i + j].z += z; }
    for (const k of [0, 1]) for (const [a, b] of [[11, 13], [13, 15], [15, 17], [15, 19], [15, 21]]) {
      const d = rel[b + k].clone().sub(J[a + k].rel || rel[a + k]), flat = Math.hypot(d.x, d.y) / Math.max(0.05, d.length());
      rel[b + k].dz = d.z * ((1 - 0.32 * sq) + 0.22 * sq * flat);           // depth is squashed most when the limb points at the lens
      if (b === 15) rel[b + k].dz = d.z * (1 - 0.65 * sq) - 0.12 * sq * Math.min(1, flat * 1.5);   // and a forearm nearly always comes at it
    }
    for (const k of [0, 1]) { const e = rel[13 + k], w = rel[15 + k]; const ez = rel[11 + k].z + e.dz, wz = ez + w.dz; for (const i of [17, 19, 21]) rel[i + k].z = wz + rel[i + k].dz; w.z = wz; e.z = ez; }
    const rock = (0.6 * r.gauss() + 1.5 * (this.rockSlow = (this.rockSlow || 0) * 0.8 + 0.6 * r.gauss())) * RAD * n;
    const hiddenArm = [0, 1].map((k) => Math.max(0, 1 - Math.hypot(cam[15 + k].x / cam[15 + k].z - cam[11 + k].x / cam[11 + k].z, cam[15 + k].y / cam[15 + k].z - cam[11 + k].y / cam[11 + k].z) * this.distance / 0.12));
    const dz = [];
    for (let i = 0; i < 33; i++) {
      const limb = i >= 13 && i <= 22, k = i * 6, amp = i === 23 || i === 24 ? 0.4 : 1, hip = i === 23 || i === 24 ? 2.5 : 1;
      for (let j = 0; j < 6; j++) slow[k + j] = slow[k + j] * 0.8 + 0.6 * r.gauss();                       // slow wander, unit size
      const g = (j, a, b) => (a * r.gauss() + b * slow[k + j]) * n * amp;
      const u = f * cam[i].x / cam[i].z + g(0, 0.0012, 0.0014) * hip, v = f * cam[i].y / cam[i].z + g(1, 0.0012, 0.0014) * hip;
      // depth noise adds up along the arm: shoulder, elbow, wrist, hand
      const zn = (i < 11 ? 0.003 : i < 13 ? 0.0035 : i < 15 ? 0.008 : 0.01) * (1 + (limb ? 1.5 * hiddenArm[(i + 1) % 2] : 0));
      dz[i] = g(4, zn, zn * 1.1) + (i >= 17 && i < 23 ? dz[15 + (i + 1) % 2] : limb ? dz[i - 2] : 0);
      image[i * 4] = u / aspect + 0.5; image[i * 4 + 1] = v + 0.5; image[i * 4 + 2] = rel[i].z;
      world[i * 4] = rel[i].x + g(2, 0.003, 0.004); world[i * 4 + 1] = rel[i].y + g(3, 0.003, 0.004); world[i * 4 + 2] = rel[i].z + dz[i] + rel[i].y * rock;
      const out = Math.max(Math.abs(u) - aspect / 2, Math.abs(v) - 0.5);
      let vis = out < -0.01 ? 0.985 : out < 0.05 ? 0.6 - 6 * out : 0.02;
      if (hide && hide.includes(i)) vis = 0.08;
      image[i * 4 + 3] = world[i * 4 + 3] = vis;
    }
    // hips that cannot be seen are made up: roughly below the shoulders, with a wandering twist
    if (image[23 * 4 + 3] < 0.3) for (const i of [23, 24]) { world[i * 4 + 2] += 0.05 * slow[i * 6 + 4]; world[i * 4] += 0.03 * slow[i * 6 + 2]; }
    // MediaPipe smooths a little between video frames
    if (!this.sm) this.sm = { image: image.slice(), world: world.slice() };
    else for (let i = 0; i < 132; i++) {
      if (i % 4 === 3) continue;
      image[i] = this.sm.image[i] += (image[i] - this.sm.image[i]) * 0.88; world[i] = this.sm.world[i] += (world[i] - this.sm.world[i]) * 0.8;
    }
    return { type: 'pose', t, inferMs: 20, world, image };
  }
}

/**
 * Plays motion(t, pose) in front of the camera into the solver, drawing at `hz`.
 * each(now, out, truth) is called for every drawn frame. mutate(frame, i) can spoil a camera frame.
 */
export function play(solver, cam, motion, { from = 0, ms = 1000, hz = 120, each, mutate, hide } = {}) {
  const truth = makePose(), seen = makePose(), out = makePose(), queue = [], step = 1000 / hz;
  let shot = from, n = 0;
  for (let now = from; now < from + ms; now += step) {
    while (shot <= now) {
      motion(shot - from, copyPose(seen, guard()));
      let fr = cam.frame(seen, shot, { hide: hide && hide(shot - from) });
      if (cam.r() < cam.drop) fr = { ...fr, world: null, image: null };
      if (mutate) fr = mutate(fr, n) || fr;
      queue.push([shot + cam.delay + (cam.r() - 0.5) * 2 * cam.jitter, fr]);
      shot += 1000 / cam.fps; n++;
    }
    while (queue.length && queue[0][0] <= now) solver.push(queue.shift()[1], cam.aspect);
    solver.sample(now, out);
    if (each) { motion(now - from, copyPose(truth, guard())); each(now, out, truth, now - from); }
  }
  return from + ms;
}

export const angle = (a, b) => Math.acos(Math.min(1, Math.max(-1, a.dot(b)))) / RAD;
export const qAngle = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.dot(b)))) / RAD;
/** Shoulder to wrist distance over arm length, with the synthetic arm's proportions. */
export const extension = (arm) => arm.u.clone().multiplyScalar(BODY.u).addScaledVector(arm.f, BODY.f).length() / (BODY.u + BODY.f);
export const wristDir = (arm) => arm.u.clone().multiplyScalar(BODY.u).addScaledVector(arm.f, BODY.f).normalize();
