// BodyPose: the one shape that every driver (webcam, keyboard, opponent AI) produces and every
// robot consumes. All directions live in the fighter's FACING FRAME:
//   +x = the fighter's own right, +y = up, -z = forward (toward the opponent).
// Directions are absolute in that frame, NOT relative to a parent bone, so a robot limb ends up
// parallel to the human limb whatever the proportions are. Distances are human metres.
import * as THREE from '../vendor/three/three.bundle.min.js';

const v = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const arm = (u, f, h = f) => ({ u: u.clone(), f: f.clone(), h: h.clone(), conf: 1 });
const leg = (u, f) => ({ u: u.clone(), f: f.clone(), conf: 0 });

/** Neutral boxing guard, orthodox stance (left hand leads). */
export function makePose() {
  return {
    t: 0,                              // performance.now() of the moment this pose describes
    conf: 1,                           // 0..1 overall confidence
    root: new THREE.Vector3(),         // hip offset from the neutral stance; y < 0 is a duck, z < 0 a step in
    pelvis: new THREE.Quaternion(),    // identity = square to the opponent, upright
    torso: new THREE.Quaternion(),     // chest orientation (absolute in the facing frame)
    head: new THREE.Quaternion(),      // head orientation (absolute in the facing frame)
    armL: arm(v(-0.28, -0.88, -0.38), v(0.24, 0.72, -0.65)),   // u: shoulder to elbow, f: elbow to wrist,
    armR: arm(v(0.28, -0.92, -0.26), v(-0.26, 0.80, -0.54)),   // h: wrist to knuckles
    legL: leg(v(-0.10, -0.96, -0.26), v(-0.04, -0.97, 0.24)),  // conf 0 = not seen, robot steps by itself
    legR: leg(v(0.14, -0.98, 0.10), v(0.06, -0.93, 0.36)),
  };
}

const ARMS = ['armL', 'armR'], LEGS = ['legL', 'legR'];

export function copyPose(dst, src) {
  dst.t = src.t; dst.conf = src.conf; dst.root.copy(src.root);
  dst.pelvis.copy(src.pelvis); dst.torso.copy(src.torso); dst.head.copy(src.head);
  for (const k of ARMS) { dst[k].u.copy(src[k].u); dst[k].f.copy(src[k].f); dst[k].h.copy(src[k].h); dst[k].conf = src[k].conf; }
  for (const k of LEGS) { dst[k].u.copy(src[k].u); dst[k].f.copy(src[k].f); dst[k].conf = src[k].conf; }
  return dst;
}

const axis = new THREE.Vector3(), q = new THREE.Quaternion();
/** Rotate unit vector a toward unit vector b by fraction k along the great circle, in place. */
export function slerpDir(a, b, k) {
  const d = THREE.MathUtils.clamp(a.dot(b), -1, 1), ang = Math.acos(d);
  if (ang < 1e-5) return a.copy(b);
  axis.crossVectors(a, b);
  if (axis.lengthSq() < 1e-10) axis.set(a.y, -a.x, 0.01);  // opposite vectors: any perpendicular axis
  return a.applyQuaternion(q.setFromAxisAngle(axis.normalize(), ang * k)).normalize();
}

/** Move dst toward src by fraction k (0..1), in place. Arms can use their own fraction. */
export function blendPose(dst, src, k, kArms = k) {
  dst.t = src.t; dst.conf += (src.conf - dst.conf) * k; dst.root.lerp(src.root, k);
  dst.pelvis.slerp(src.pelvis, k); dst.torso.slerp(src.torso, k); dst.head.slerp(src.head, k);
  for (const n of ARMS) { slerpDir(dst[n].u, src[n].u, kArms); slerpDir(dst[n].f, src[n].f, kArms); slerpDir(dst[n].h, src[n].h, kArms); dst[n].conf += (src[n].conf - dst[n].conf) * k; }
  for (const n of LEGS) { slerpDir(dst[n].u, src[n].u, k); slerpDir(dst[n].f, src[n].f, k); dst[n].conf += (src[n].conf - dst[n].conf) * k; }
  return dst;
}
