// Dodges, made readable. A person in a living room slips a punch by turning the shoulders a little or leaning a
// hand's width; on a big machine seen from across the room that hardly shows, and a pure turn does not move the
// head at all. This takes the pose as tracked and carries the dodge through: a turn of the body takes the head
// off the line, a lean goes a bit further. Punches also turn the body, so nothing is added while an arm is out.
import * as THREE from '../../vendor/three/three.bundle.min.js';

const { clamp } = THREE.MathUtils;
const smooth = (x) => (x = clamp(x, 0, 1), x * x * (3 - 2 * x)), ease = (rate, dt) => 1 - Math.exp(-rate * dt);
export const HEAD = 0.67;                 // the head above the hips in human metres
export const TUNE = { turn: [0.20, 0.42], most: 0.24, lean: 1.25, rest: 0.05, out: [0.80, 0.62], hold: 0.22 };

const q = new THREE.Quaternion(), v = new THREE.Vector3(), e = new THREE.Euler(0, 0, 0, 'YXZ'), X = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);

/** Where the head is, from the pose alone (human metres, facing frame). */
export function headOf(pose, out) { return out.set(0, HEAD, 0).applyQuaternion(pose.torso).add(pose.root); }

export class Moves {
  constructor() { this.clear(); }
  clear() { this.yaw = null; this.side = 0; this.busy = 0; this.extra = 0; this.t = -1; }

  /** Changes `pose` in place. Safe to call several times for the same moment. */
  apply(pose, dt = null) {
    if (dt === null) { dt = this.t < 0 ? 0 : clamp((pose.t - this.t) / 1000, 0, 0.1); this.t = pose.t; }
    e.setFromQuaternion(pose.torso); const yaw = e.y;
    if (this.yaw === null) this.yaw = yaw;
    let out = 0;
    for (const a of [pose.armL, pose.armR]) { v.copy(a.u).multiplyScalar(0.53).addScaledVector(a.f, 0.47); out = Math.max(out, v.length()); }
    this.busy = Math.max(smooth((out - TUNE.out[1]) / (TUNE.out[0] - TUNE.out[1])), this.busy - dt / TUNE.hold);
    const turn = yaw - this.yaw, calm = 1 - clamp(this.busy, 0, 1);
    // the usual stance is learned slowly, and hardly at all while turned away or punching
    this.yaw += turn * ease(Math.abs(turn) < 0.2 ? 0.8 * calm : 0.12, dt);
    const turned = -Math.sign(turn) * Math.min(TUNE.most, Math.max(0, Math.abs(turn) - TUNE.turn[0]) * TUNE.turn[1]) * calm;   // facing right takes the head right
    headOf(pose, v); this.side += (v.x - this.side) * ease(Math.abs(v.x - this.side) < 0.08 ? 0.8 : 0.1, dt);
    const lean = v.x - this.side, more = Math.sign(lean) * Math.max(0, Math.abs(lean) - TUNE.rest) * (TUNE.lean - 1);
    const want = clamp((Math.sign(turned) === Math.sign(lean) || Math.abs(lean) < 0.09 ? turned : 0) + more, -0.3, 0.3);
    this.extra += (want - this.extra) * ease(22, dt);
    const x = this.extra; if (Math.abs(x) < 0.002) return pose;
    // half by leaning the trunk, half by shifting the hips, so it looks like a slip and not like a slide
    pose.root.x += x * 0.45; q.setFromAxisAngle(Z, -x * 0.55 / HEAD); pose.torso.premultiply(q);
    q.setFromAxisAngle(Z, -x * 0.25 / HEAD); pose.head.premultiply(q); pose.pelvis.premultiply(q);
    return pose;
  }
}
