// A plain capsule robot for testing the rig without the real designs.
import * as THREE from '../vendor/three/three.bundle.min.js';

export const DUMMY_DIMS = {
  hipW: 0.42, shoulderW: 0.92, shoulderY: 0.58, torsoLen: 0.68, neckLen: 0.10, headR: 0.20, upperArm: 0.46, foreArm: 0.44, gloveLen: 0.30, gloveR: 0.16,
  thigh: 0.60, shin: 0.58, footLen: 0.42, ankleH: 0.12, armR: 0.085, chestR: 0.36,
};

export function dummyDesign(dims = DUMMY_DIMS, id = 'dummy', tint = 0x5f8f80) {
  return { id, name: id, dims, build(b, d) {
    const lamb = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.2 });
    const M = { body: lamb(tint), left: lamb(0x3f6fb0), right: lamb(0xb0483f), dark: lamb(0x30363a), lamp: new THREE.MeshBasicMaterial({ color: 0xffc04a }), cream: lamb(0xe6dcc0) };
    const put = (bone, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; bone.add(m); return m; };
    const limb = (bone, len, r, mat) => { put(bone, new THREE.CapsuleGeometry(r, Math.max(0.01, len - r), 4, 10), mat, 0, -len / 2); put(bone, new THREE.BoxGeometry(r * 0.7, len * 0.55, r * 0.5), M.cream, 0, -len / 2, -r * 0.95); };
    put(b.pelvis, new THREE.BoxGeometry(d.hipW, 0.24, d.hipW * 0.62), M.dark);
    put(b.waist, new THREE.CylinderGeometry(d.chestR * 0.6, d.chestR * 0.6, 0.18, 14), M.dark);
    put(b.chest, new THREE.BoxGeometry(d.shoulderW * 0.72, d.torsoLen * 0.85, d.chestR * 1.3), M.body, 0, d.torsoLen * 0.52);
    put(b.chest, new THREE.BoxGeometry(d.shoulderW * 0.4, d.torsoLen * 0.3, 0.05), M.cream, 0, d.torsoLen * 0.62, -d.chestR * 0.66);
    put(b.neck, new THREE.CylinderGeometry(0.09, 0.11, d.neckLen * 1.3, 10), M.dark, 0, d.neckLen * 0.5);
    put(b.head, new THREE.SphereGeometry(d.headR, 18, 14), M.body, 0, d.headR); put(b.head, new THREE.SphereGeometry(d.headR * 0.45, 14, 10), M.lamp, 0, d.headR, -d.headR * 0.75);
    for (const k of ['L', 'R']) {
      const c = k === 'L' ? M.left : M.right, s = k === 'L' ? -1 : 1;
      put(b['shoulder' + k], new THREE.SphereGeometry(d.armR * 2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.body, s * 0.02, 0.0);
      limb(b['upper' + k], d.upperArm, d.armR, c); limb(b['fore' + k], d.foreArm, d.armR * 1.05, c);
      put(b['glove' + k], new THREE.SphereGeometry(d.gloveR, 14, 10), c, 0, -d.gloveLen / 2).scale.set(0.85, 1, 0.95);
      put(b['glove' + k], new THREE.SphereGeometry(d.gloveR * 0.4, 10, 8), M.cream, -s * 0.03, -d.gloveLen * 0.35, -d.gloveR * 0.95);   // thumb
      limb(b['thigh' + k], d.thigh, d.armR * 1.25, c); limb(b['shin' + k], d.shin, d.armR * 1.1, c);
      put(b['foot' + k], new THREE.BoxGeometry(d.footLen * 0.46, d.ankleH, d.footLen), c, 0, -d.ankleH / 2, -d.footLen * 0.18);
    }
    return { update() {}, setDamage() {}, dispose() {} };
  } };
}

const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const turn = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
const arm = (a, u, f, h) => { a.u.copy(V(...u)); a.f.copy(V(...f)); a.h.copy(h ? V(...h) : a.f); };

/** Named boxing poses, written onto a guard pose. */
export const POSES = {
  guard() {},
  jab(p) { p.torso.copy(turn(-0.05, -0.35, 0)); p.pelvis.copy(turn(0, -0.2, 0)); p.root.z = -0.06; arm(p.armL, [0.06, -0.02, -1], [0.05, 0.05, -1]); },
  cross(p) { p.torso.copy(turn(-0.1, 0.70, 0)); p.pelvis.copy(turn(0, 0.6, 0)); p.root.z = -0.08; arm(p.armR, [-0.05, 0.02, -1], [-0.08, 0.08, -1]); },
  hookL(p) { p.torso.copy(turn(0, -0.6, 0)); p.pelvis.copy(turn(0, -0.45, 0)); arm(p.armL, [-0.72, -0.05, -0.68], [0.94, 0.08, -0.32]); },
  uppercutR(p) { p.torso.copy(turn(0.05, 0.45, 0)); p.pelvis.copy(turn(0, 0.4, 0)); p.root.y = -0.03; arm(p.armR, [-0.05, -0.62, -0.78], [-0.12, 0.90, -0.42]); },
  duck(p) { p.root.y = -0.34; p.root.z = 0.08; p.torso.copy(turn(-0.45, 0, 0)); p.head.copy(turn(-0.1, 0, 0)); },
  slipR(p) { p.root.x = 0.12; p.root.y = -0.06; p.torso.copy(turn(-0.15, 0.25, -0.38)); p.head.copy(turn(0, 0.05, -0.25)); },
  tpose(p) { arm(p.armL, [-1, 0, 0], [-1, 0, 0]); arm(p.armR, [1, 0, 0], [1, 0, 0]); },
  overhead(p) { arm(p.armL, [-0.25, 0.95, -0.1], [0.1, 1, 0]); arm(p.armR, [0.25, 0.95, -0.1], [-0.1, 1, 0]); },
};
