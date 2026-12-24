// The skeleton. Copies a BodyPose onto a robot, keeps its feet planted on the deck, and layers the
// weight of the machine (springs, steps, knockdowns) on top without ever delaying the arms.
//
// Everything is worked out in GROUP SPACE (the fighter's facing frame, metres) from absolute bone
// orientations, then written to the bones as local rotations. Feet are the one thing remembered in
// world space, because they must stay put on the deck while the group moves and turns.
import * as THREE from '../../vendor/three/three.bundle.min.js';
import { makePose, copyPose, slerpDir } from '../pose.js';

const { clamp, lerp, smoothstep, degToRad } = THREE.MathUtils;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), DOWN = V(0, -1, 0), AHEAD = V(0, 0, -1), IDENT = Q();
const PI = Math.PI, SIDES = ['L', 'R'], HUMAN = 1.75;
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
const wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI));

// Scratch. Each helper owns its own so callers never clash.
const a1 = V(), a2 = V(), a3 = V(), a4 = V(), a5 = V(), a6 = V(), h1 = V(), h2 = V(), h3 = V(), s1 = V();
const q1 = Q(), q2 = Q(), q3 = Q(), hq = Q(), m1 = new THREE.Matrix4();

/** Rotation taking unit a onto unit b by the shortest way; `spare` is the axis when they are opposite. */
function swing(out, a, b, spare) {
  h1.crossVectors(a, b);
  const sin = h1.length(), cos = a.dot(b);
  if (sin > 1e-6) return out.setFromAxisAngle(h1.divideScalar(sin), Math.atan2(sin, cos));
  return cos > 0 ? out.identity() : out.setFromAxisAngle(spare, PI);
}
/** Rotation vector (axis times angle) to quaternion. */
function rotor(out, v) { const a = v.length(); return a < 1e-7 ? out.identity() : out.setFromAxisAngle(h1.copy(v).divideScalar(a), a); }
/** Orientation of a limb bone: local -Y along dir, local X along the hinge. Hinge must be square to dir. */
function frame(out, dir, hinge) { h1.copy(dir).negate(); h2.crossVectors(hinge, h1); return out.setFromRotationMatrix(m1.makeBasis(hinge, h1, h2)); }
/** Remove the part of v along unit n and normalise. False when nothing is left. */
function square(v, n) { v.addScaledVector(n, -v.dot(n)); const l = v.length(); if (l < 1e-4) return false; v.divideScalar(l); return true; }
/** How far below a bone's origin its meshes reach in orientation q, from the outline points measured at build time. */
function depth(part, q) {
  const rx = 2 * (q.x * q.y + q.w * q.z), ry = 1 - 2 * (q.x * q.x + q.z * q.z), rz = 2 * (q.y * q.z - q.w * q.x), p = part.pts;
  let low = 0; for (let i = 0; i < p.length; i += 3) low = Math.min(low, rx * p[i] + ry * p[i + 1] + rz * p[i + 2]);
  return -low;
}
/**
 * Tilt a unit direction up just enough that a limb of length len from height y0 ends at or above minY.
 * mem[key] is the last compass bearing: near vertical the bearing means nothing, and following it would whip the limb round.
 */
function clearDeck(dir, y0, len, minY, side, mem, key, dt) {
  const flat = Math.hypot(dir.x, dir.z), aim = flat > 1e-3 ? Math.atan2(dir.x, dir.z) : side * PI / 2, was = mem[key];
  const az = mem[key] = Number.isFinite(was) ? wrap(was + clamp(wrap(aim - was), -11 * dt, 11 * dt)) : aim;
  const y = Math.max(dir.y, Math.min((minY - y0) / len, 0.97)), k = Math.sqrt(Math.max(0, 1 - y * y));
  dir.set(Math.sin(az) * k, y, Math.cos(az) * k);
}
/** The same for the flat sole of a foot. */
function soleDepth(q, sole, toe, heel, half) {
  const rx = 2 * (q.x * q.y + q.w * q.z), ry = 1 - 2 * (q.x * q.x + q.z * q.z), rz = 2 * (q.y * q.z - q.w * q.x);
  return Math.abs(rx) * half + ry * sole + Math.max(rz * toe, -rz * heel);
}
/** Leans a body part about the fall axis and twists it, eased in from where it was. */
const topple = (out, from, axis, lean, twist, k) => out.copy(from).slerp(q2.setFromAxisAngle(axis, lean).multiply(q3.setFromAxisAngle(Y, twist)), k);

/** Height of the knee for a two-bone leg, and how far down (-1) or up (1) its pole points. */
function kneeHeight(hip, ankle, pole, t, n) {
  a1.subVectors(ankle, hip); const d = clamp(a1.length(), Math.abs(t - n) + 0.12 * (t + n), (t + n) * 0.9995); a1.normalize();
  a2.copy(pole); if (!square(a2, a1)) return Infinity;
  const cos = clamp((t * t + d * d - n * n) / (2 * t * d), -1, 1);
  return hip.y + t * (a1.y * cos + a2.y * Math.sqrt(1 - cos * cos));
}
/** Key track [[time, value, ease]]: ease 0 smooth, 1 falls into the key, 2 slows into it. */
function track(keys, t) {
  let i = 1; const n = keys.length;
  if (t <= keys[0][0]) return keys[0][1];
  while (i < n && keys[i][0] < t) i++;
  if (i === n) return keys[n - 1][1];
  const a = keys[i - 1], b = keys[i], k = (t - a[0]) / (b[0] - a[0]);
  return lerp(a[1], b[1], b[2] === 1 ? k * k : b[2] === 2 ? k * (2 - k) : k * k * (3 - 2 * k));
}

/** Under-damped spring on a vector, solved exactly so a slow frame can never make it explode. */
class Spring {
  constructor(freq, ratio) { this.x = V(); this.v = V(); this.w = freq; this.z = ratio; }
  /** Push so that the first swing peaks near `peak`. */
  kick(dir, peak) { const z = this.z, r = Math.sqrt(1 - z * z); this.v.addScaledVector(dir, peak * this.w * Math.exp(z / r * Math.acos(z))); }
  step(dt, soft = 1, limit = Infinity) {
    const w = this.w * soft, z = this.z, wd = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * dt), c = Math.cos(wd * dt) * e, s = Math.sin(wd * dt) * e / wd;
    const { x, v } = this, k = z * w, w2 = w * w;
    a1.copy(x).multiplyScalar(c + k * s).addScaledVector(v, s);
    v.multiplyScalar(c - k * s).addScaledVector(x, -w2 * s);
    x.copy(a1).clampLength(0, limit);
  }
  rest() { this.x.set(0, 0, 0); this.v.set(0, 0, 0); }
}

// One full body configuration in group space. Live tracking, the fall and the rise all produce one.
const makeBody = () => {
  const arm = () => ({ u: DOWN.clone(), f: DOWN.clone(), h: DOWN.clone() });
  const leg = () => ({ a: V(), pole: V(0, 0, -1), q: Q() });             // ankle, knee direction, foot orientation
  return { pelvis: V(), pq: Q(), cq: Q(), hq: Q(), armL: arm(), armR: arm(), legL: leg(), legR: leg() };
};
function copyBody(d, s) {
  d.pelvis.copy(s.pelvis); d.pq.copy(s.pq); d.cq.copy(s.cq); d.hq.copy(s.hq);
  for (const k of SIDES) {
    const a = d['arm' + k], b = s['arm' + k], l = d['leg' + k], m = s['leg' + k];
    a.u.copy(b.u); a.f.copy(b.f); a.h.copy(b.h); l.a.copy(m.a); l.pole.copy(m.pole); l.q.copy(m.q);
  }
  return d;
}
function mixBody(d, a, b, k, lift) {
  d.pelvis.lerpVectors(a.pelvis, b.pelvis, k); d.pq.slerpQuaternions(a.pq, b.pq, k); d.cq.slerpQuaternions(a.cq, b.cq, k); d.hq.slerpQuaternions(a.hq, b.hq, k);
  for (const n of SIDES) {
    const o = d['arm' + n], p = a['arm' + n], q = b['arm' + n], l = d['leg' + n], m = a['leg' + n], r = b['leg' + n];
    slerpDir(o.u.copy(p.u), q.u, k); slerpDir(o.f.copy(p.f), q.f, k); slerpDir(o.h.copy(p.h), q.h, k);
    l.a.lerpVectors(m.a, r.a, k); l.a.y += Math.min(m.a.distanceTo(r.a) * 0.5, 1) * lift * Math.sin(PI * k);
    slerpDir(l.pole.copy(m.pole), r.pole, k); l.q.slerpQuaternions(m.q, r.q, k);
  }
  return d;
}

// Knockdown timing, seconds. The knees give, catch for a beat, then the whole weight goes.
const HIT_DECK = 1.2, SETTLED = 1.35;
const FALL = {
  back: {
    drop: [[0, 1, 0], [0.2, 0.80, 0], [0.32, 0.74, 0], [0.66, -0.1, 1]],               // pelvis height, share of standing
    travel: [[0, 0, 0], [0.32, 0.12, 0], [0.70, 0.80, 0], [1.0, 1, 2]],
    hips: [[0, 0, 0], [0.32, 0.12, 0], [0.64, 0.66, 1], [0.92, 1.50, 1], [1.02, 1.42, 2], [1.14, 1.53, 1]],   // tilt, radians
    chest: [[0, 0, 0], [0.13, 0.20, 2], [0.34, 0.04, 0], [0.64, 0.50, 1], [0.90, 1.56, 1], [1.02, 1.40, 2], [1.15, 1.56, 1]],
    head: [[0, 0, 0], [0.09, 0.50, 2], [0.34, -0.30, 0], [0.86, 1.02, 1], [0.97, 1.70, 1], [1.08, 1.42, 2], [1.2, 1.56, 1]],
    twist: [[0, 0, 0], [0.75, 1, 0]],
  },
  front: {
    drop: [[0, 1, 0], [0.22, 0.86, 0], [0.50, 0.60, 1], [0.60, 0.62, 2], [0.92, -0.1, 1]],
    travel: [[0, 0, 0], [0.3, 0.10, 0], [0.52, 0.42, 0], [0.95, 1, 0]],
    hips: [[0, 0, 0], [0.35, 0.08, 0], [0.56, 0.22, 0], [0.94, 1.55, 1], [1.03, 1.46, 2], [1.14, 1.56, 1]],
    chest: [[0, 0, 0], [0.13, 0.15, 2], [0.34, 0.02, 0], [0.56, 0.42, 1], [0.90, 1.56, 1], [1.02, 1.44, 2], [1.15, 1.56, 1]],
    head: [[0, 0, 0], [0.1, 0.35, 2], [0.4, 0.25, 0], [0.6, 0.6, 0], [0.96, 1.45, 1], [1.06, 1.28, 2], [1.18, 1.42, 1]],
    twist: [[0, 0, 0], [0.75, 1, 0]],
  },
};

/** One loose limb of the falling robot: two particles hung from a joint, with the deck under them. */
class Limb {
  constructor(side, leg, la, lb, rE, rW) {
    Object.assign(this, { side, leg, la, lb, rE, rW, fold: leg ? 0.34 : 0.32 });
    this.e = V(); this.w = V(); this.pe = V(); this.pw = V(); this.root = V(); this.proot = V(); this.hinge = X.clone();
  }
  start(root, e, w, dt, vel) {
    this.root.copy(root); this.proot.copy(root); this.e.copy(e); this.w.copy(w);
    this.pe.copy(e).addScaledVector(vel, -dt); this.pw.copy(w).addScaledVector(vel, -dt);
  }
  /** `give` is the share of each correction the far joint takes: near 0 keeps a foot planted while its knee buckles. */
  step(h, root, calm, stick, give) {
    for (let i = 0; i < 2; i++) {
      const p = i ? this.w : this.e, o = i ? this.pw : this.pe, r = i ? this.rW : this.rE;
      a1.subVectors(p, o).multiplyScalar(calm).clampLength(0, 7 * h);
      if (p.y <= r + 0.004) { a1.x *= stick; a1.z *= stick; }
      o.copy(p); p.add(a1); p.y -= 9.8 * h * h;
    }
    for (let i = 0; i < 4; i++) {
      a1.subVectors(this.e, root); this.e.copy(root).addScaledVector(a1, this.la / (a1.length() || 1));
      a1.subVectors(this.w, this.e); a1.multiplyScalar(this.lb / (a1.length() || 1) - 1);
      this.w.addScaledVector(a1, give); this.e.addScaledVector(a1, give - 1);
      a1.subVectors(this.w, root); const d = a1.length() || 1, min = this.fold * (this.la + this.lb);
      if (d < min) this.w.addScaledVector(a1, (min - d) / d * 0.2 * give);
      // Elbows only fold forward and knees only fold back: keep the middle joint on its own side.
      a2.copy(a1).divideScalar(d); a3.crossVectors(a2, this.hinge); if (this.leg) a3.negate();
      const out = a1.subVectors(this.e, root).dot(a3);
      if (out < 0) { this.e.addScaledVector(a3, -0.7 * out); this.w.addScaledVector(a3, 0.5 * give * out); }
      if (this.e.y < this.rE) this.e.y = this.rE;
      if (this.w.y < this.rW) this.w.y = this.rW;
    }
    // Pushes from the joints must not kick a leg up: this much steel only goes down.
    if (this.leg) { this.pe.y = Math.max(this.pe.y, this.e.y - 0.4 * h); this.pw.y = Math.max(this.pw.y, this.w.y - 0.4 * h); }
  }
}

export class Robot {
  constructor(design) {
    this.design = design; this.id = design.id;
    this.onStep = null;                                                  // (foot 'L'|'R', strength 0..1, point)
    this.onImpact = null;                                                // (strength 0..1, point)
    this.selfCollide = true;
    const D = this.dims = this.#dims(design);
    this.#bones(D);
    this.group.name = design.id || 'robot'; this.group.updateMatrixWorld(true);
    this.visual = design.build?.(this.bones, design.dims) || {};
    this.#measureMeshes(D);

    this.time = 0; this.power = this.wantPower = 1; this.damage = 0; this.effort = 0; this.sting = 0;
    this.pose = makePose(); this.fresh = true; this.lastPoseT = 0;
    this.mode = 'live'; this.fallT = 0; this.prog = 0; this.progV = 0; this.wantProg = 0;
    this.live = makeBody(); this.from = makeBody(); this.drop = makeBody(); this.lying = makeBody();
    this.sit = makeBody(); this.kneel = makeBody(); this.out = makeBody();
    this.gi = new THREE.Matrix4(); this.gq = Q(); this.gqi = Q(); this.gyaw = 0;

    // Hit springs settle inside 0.45 s so control never leaves the player.
    this.headHit = new Spring(21, 0.38); this.chestHit = new Spring(19, 0.42); this.bodyHit = new Spring(18, 0.48);
    this.armHit = { L: new Spring(24, 0.42), R: new Spring(24, 0.42) };
    this.heft = new Spring(13, 0.45); this.settle = new Spring(15, 0.5); this.neckLag = V(); this.shift = V();

    const joint = () => ({ L: V(), R: V() });
    this.at = { waist: V(), neck: V(), head: V(), skull: V(), chest: V(), belly: V(), shoulder: joint(), elbow: joint(), wrist: joint(), fist: joint(), hip: joint(), knee: joint(), ankle: joint() };
    this.roll = { L: { u: DOWN.clone(), x: X.clone(), ready: false }, R: { u: DOWN.clone(), x: X.clone(), ready: false } };
    this.bearing = { L: {}, R: {} }; this.kneeSide = { L: -1, R: 1 }; this.kneeWas = { L: V(NaN), R: V(NaN) };
    this.armAt = { L: { q: Q(), p: V(), f: Q() }, R: { q: Q(), p: V(), f: Q() } };   // the arms as posed, before drawArm
    this.twist = { L: 0, R: 0 }; this.extend = { L: 0, R: 0 };
    this.rel = joint(); this.relV = joint(); this.relReady = false;
    this.legUp = { L: 0, R: 0 }; this.swinging = 0;
    this.foot = {};
    for (const [i, k] of SIDES.entries()) this.foot[k] = {
      key: k, side: i ? 1 : -1, rest: V(), restYaw: degToRad(i ? -38 : -10), toe: V(), yaw: 0, from: V(), fromYaw: 0, to: V(), toYaw: 0, spot: V(), want: V(), wantYaw: 0,
      going: V(), was: V(NaN), swing: false, s: 0, time: 0.25, tall: 0, reach: 0, off: 0, heel: 0, pitch: 0, height: 0, still: 0, air: 0, fk: V(), fkUp: 0, fkPole: V(0, 0, -1), bent: 0, turn: 0,
    };
    this.lastFoot = 'R'; this.prevCentre = V(); this.drift = V(); this.speed = this.pace = this.sink = 0; this.centre = V(); this.homeHeld = false;
    this.limbs = {
      armL: new Limb(-1, false, D.upperArm, D.foreArm, D.armR, D.armR), armR: new Limb(1, false, D.upperArm, D.foreArm, D.armR, D.armR),
      legL: new Limb(-1, true, D.thigh, D.shin, D.kneeR, D.ankleH * 0.9), legR: new Limb(1, true, D.thigh, D.shin, D.kneeR, D.ankleH * 0.9),
    };
    const ball = (r) => ({ c: V(), r }), fist = () => ({ c: V(), r: D.gloveR, v: V(), ext: 0 }), rod = () => ({ a: V(), b: V(), r: D.armR });
    this.volumes = { head: ball(D.headR), chest: ball(D.chestR), belly: ball(D.chestR * 0.86), fistL: fist(), fistR: fist(), foreL: rod(), foreR: rod() };
    this.state = { effort: 0, hurt: 0, powered: 1, t: 0 };
    this.point = V();
    this.applyPose(this.pose, 0); this.fresh = true;
  }

  /* ---------- building ---------- */

  #dims(design) {
    const d = { ...design.dims }, legs = d.thigh + d.shin + (d.ankleH ??= 0.1);
    d.gloveLen ??= d.foreArm * 0.6; d.neckLen ??= 0.08; d.armR ??= d.foreArm * 0.22; d.footLen ??= d.shin * 0.6; d.kneeR ??= d.armR * 1.15;
    // shoulderY may be given from the deck or from the waist; bones need it from the waist.
    const fromDeck = d.shoulderY > d.torsoLen * 1.35;
    d.shoulderUp = fromDeck ? d.torsoLen * 0.84 : (d.shoulderY ?? d.torsoLen * 0.84);
    const size = design.height ?? d.height ?? { halyard: 2.6, bollard: 2.3, tern: 2.85, dredge: 3.2 }[design.id];
    const guess = size ? size - d.torsoLen - d.neckLen - 2 * d.headR - legs : 0.07 * legs;
    d.waistY ??= clamp(fromDeck ? d.shoulderY - d.shoulderUp - legs : guess, 0.05 * legs, 0.24 * legs);
    this.height = size ?? legs + d.waistY + d.torsoLen + d.neckLen + 2 * d.headR;
    const s = this.scale = this.height / HUMAN, reach = d.thigh + d.shin;
    this.legLen = reach; this.stride = Math.min(s, reach / 0.80);              // short legs take short, quick steps
    this.mass = clamp(Math.sqrt(this.stride / 1.40), 0.8, 1.25) * (d.heft ?? 1);
    // Boxing stance: left foot ahead, about shoulder width, a working bend in the knees.
    this.wide = Math.min(Math.max(d.shoulderW * 0.86, d.hipW * 1.1), d.hipW + reach * 0.42); this.deep = Math.min(0.44 * s, reach * 0.52);
    this.stand = d.ankleH + Math.sqrt((0.955 * reach) ** 2 - ((this.wide - d.hipW) / 2) ** 2 - (this.deep / 2) ** 2);
    return d;
  }

  #bones(d) {
    const B = this.bones = {}, add = (name, parent, x, y, z) => { const b = B[name] = new THREE.Object3D(); b.name = name; b.position.set(x, y, z); parent.add(b); return b; };
    this.group = new THREE.Group();
    const root = add('root', this.group, 0, 0, 0), pelvis = add('pelvis', root, 0, d.thigh + d.shin + d.ankleH, 0);
    add('waist', pelvis, 0, d.waistY, 0);                                // extra: half way between pelvis and chest, for a belly section
    const chest = add('chest', pelvis, 0, d.waistY, 0);
    add('head', add('neck', chest, 0, d.torsoLen, 0), 0, d.neckLen, 0);
    for (const k of SIDES) {
      const s = k === 'L' ? -1 : 1;
      add('shoulder' + k, chest, s * d.shoulderW / 2, d.shoulderUp, 0);
      add('glove' + k, add('fore' + k, add('upper' + k, chest, s * d.shoulderW / 2, d.shoulderUp, 0), 0, -d.upperArm, 0), 0, -d.foreArm, 0);
      add('foot' + k, add('shin' + k, add('thigh' + k, pelvis, s * d.hipW / 2, 0, 0), 0, -d.thigh, 0), 0, -d.shin, 0);
    }
  }

  /** Read how big the finished parts really are, so soles meet the deck and a fallen robot lies on its back plate, not in the deck. */
  #measureMeshes(d) {
    const own = new Set(Object.values(this.bones)), at = V();
    this.group.updateMatrixWorld(true);
    const dirs = []; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) if (x || y || z) dirs.push(V(x, y, z).normalize());
    // Box and outline of the meshes on one bone. The outermost few percent are skipped: an aerial or a loose chain must not hold a robot up.
    const fit = (bone, x0, y0, z0, x1, y1, z1, loose = 1.7) => {
      const c = V((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), h = V((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2), seen = [], v = V();
      bone.getWorldPosition(at);
      const scan = (o) => {
        if (own.has(o) && o !== bone) return;
        const pos = o.isMesh && o.visible && o.geometry?.attributes?.position;
        if (pos) for (let n = o.isInstancedMesh ? o.count : 1, k = 0; k < n; k++) {
          m1.identity(); if (o.isInstancedMesh) o.getMatrixAt(k, m1); m1.premultiply(o.matrixWorld);
          for (let i = 0, step = Math.max(1, Math.floor(pos.count * n / 3000)); i < pos.count; i += step) {
            v.fromBufferAttribute(pos, i).applyMatrix4(m1).sub(at);
            if (Math.abs(v.x - c.x) < h.x * loose && Math.abs(v.y - c.y) < h.y * loose && Math.abs(v.z - c.z) < h.z * loose) seen.push(v.x, v.y, v.z);
          }
        }
        for (const child of o.children) scan(child);
      };
      scan(bone);
      if (seen.length < 60) { seen.length = 0; for (const n of dirs) seen.push(c.x + Math.sign(n.x) * h.x, c.y + Math.sign(n.y) * h.y, c.z + Math.sign(n.z) * h.z); }
      const total = seen.length / 3, skip = total > 200 ? Math.floor(total * 0.012) : 0, pts = [], lo = V(Infinity, Infinity, Infinity), hi = V(-Infinity, -Infinity, -Infinity);
      for (const n of dirs) {
        const order = Array.from({ length: total }, (_, i) => i).map((i) => [seen[i * 3] * n.x + seen[i * 3 + 1] * n.y + seen[i * 3 + 2] * n.z, i]).sort((p, q) => q[0] - p[0]), i = order[skip][1] * 3;
        pts.push(seen[i], seen[i + 1], seen[i + 2]); v.set(seen[i], seen[i + 1], seen[i + 2]); lo.min(v); hi.max(v);
      }
      return { c: lo.clone().add(hi).multiplyScalar(0.5), h: hi.clone().sub(lo).multiplyScalar(0.5), pts: Float32Array.from(pts) };
    };
    const B = this.bones, r = d.chestR, hw = d.hipW / 2 + d.armR;
    this.box = {
      pelvis: fit(B.pelvis, -hw, -d.hipW * 0.32, -d.hipW * 0.36, hw, d.waistY, d.hipW * 0.36),
      chest: fit(B.chest, -d.shoulderW / 2, 0, -r * 0.8, d.shoulderW / 2, d.torsoLen, r * 0.8),
      head: fit(B.head, -d.headR, 0, -d.headR, d.headR, d.headR * 2, d.headR),
      foot: fit(B.footL, -d.footLen * 0.24, -d.ankleH, -d.footLen * 0.68, d.footLen * 0.24, d.ankleH * 0.4, d.footLen * 0.32, 1.25),
    };
    this.box.waist = B.waist.children.length ? fit(B.waist, -r * 0.7, -0.1, -r * 0.7, r * 0.7, 0.1, r * 0.7) : null;
    this.crown = Math.max(0, this.box.head.c.y + this.box.head.h.y - 2 * d.headR);     // how far a cap or a visor stands above the head's ball
    const f = this.box.foot; f.c.x = 0;
    this.sole = d.ankleH;
    this.toeZ = Math.max(f.h.z - f.c.z, d.footLen * 0.4); this.heelZ = Math.max(f.h.z + f.c.z, d.footLen * 0.12);
  }

  /* ---------- public ---------- */

  get down() { return this.mode !== 'live'; }

  applyPose(pose, dt) {
    dt = dt > 0 ? Math.min(dt, 0.05) : 0;
    this.time += dt;
    this.#read(pose);
    const g = this.group;
    g.updateWorldMatrix(true, false); this.gi.copy(g.matrixWorld).invert();
    g.matrixWorld.decompose(a1, this.gq, a2); this.gqi.copy(this.gq).conjugate();
    a1.copy(AHEAD).applyQuaternion(this.gq); this.gyaw = Math.atan2(-a1.x, -a1.z);

    this.power += (this.wantPower - this.power) * damp(5, dt);
    const soft = 0.72 + 0.28 * this.power;
    this.headHit.step(dt, soft, 0.95); this.chestHit.step(dt, soft, 0.7); this.bodyHit.step(dt, soft, 0.22 * this.scale);
    this.armHit.L.step(dt, soft, 0.6); this.armHit.R.step(dt, soft, 0.6);
    this.heft.step(dt, 1, 0.05 * this.scale); this.settle.step(dt, 1, 0.05 * this.scale);
    this.neckLag.lerp(this.headHit.x, damp(26, dt));                     // the neck follows the skull late: that is the whip

    this.#live(dt);
    const body = this.mode === 'live' ? this.live : this.#downed(dt);
    this.#solve(body, dt, this.mode === 'live');
    this.#track(pose, dt);
    for (const k of SIDES) { const A = this.armAt[k], u = this.bones['upper' + k]; A.q.copy(u.quaternion); A.p.copy(u.position); A.f.copy(this.bones['fore' + k].quaternion); }
    this.fresh = false;

    const st = this.state;
    this.sting *= 1 - damp(4, dt);
    st.effort = this.effort; st.hurt = Math.min(1, this.damage + this.sting * 0.5); st.powered = this.power; st.t = this.time * 1000;
    this.visual.update?.(dt, st);
    return this;
  }

  /** `point` (world, optional) refines the twist: a blow off the centre line turns the body more. */
  react(part, dir, strength = 0.5, point = null) {
    if (this.down || !dir) return;
    const d = a5.copy(dir).applyQuaternion(this.gqi), k = clamp(strength || 0, 0, 1);
    if (!(d.lengthSq() > 1e-8)) d.set(0, 0, 1); d.normalize();
    const amp = (0.3 + 0.7 * k) * (1.25 - 0.25 * this.power), s = this.scale;
    let off = 0;                                                         // which side of the body was struck, -1..1
    if (point) { a6.copy(point).applyMatrix4(this.gi).sub(this.at.chest); off = clamp(a6.x / (this.dims.chestR || 1), -1, 1); }
    const tip = a6.set(d.z, 0, -d.x), yaw = -d.x - off * d.z * 0.6;      // tip: the axis that leans the body along the blow
    this.sting = Math.max(this.sting, k);
    if (part === 'head') {
      a4.copy(tip).multiplyScalar(0.85); a4.x += d.y * 0.9; a4.y += yaw * 0.95;
      this.headHit.kick(a4, 0.62 * amp);
      a4.copy(tip).multiplyScalar(0.6); a4.y += yaw * 0.6; this.chestHit.kick(a4, 0.15 * amp);
      this.bodyHit.kick(d, 0.045 * s * amp);
    } else if (part === 'belly') {
      a4.copy(tip).multiplyScalar(-1); a4.y += yaw * 0.35; this.chestHit.kick(a4, 0.40 * amp);
      this.headHit.kick(a4.copy(tip).multiplyScalar(-1), 0.30 * amp);
      this.bodyHit.kick(a4.copy(d).addScaledVector(Y, -0.55), 0.095 * s * amp);
    } else if (part === 'arms') {
      for (const n of SIDES) { a4.crossVectors(this.pose['arm' + n].f, d); this.armHit[n].kick(a4, 0.30 * amp); }
      a4.copy(tip).multiplyScalar(0.5); a4.y += yaw * 0.5; this.chestHit.kick(a4, 0.10 * amp);
      this.bodyHit.kick(d, 0.04 * s * amp);
    } else {
      a4.copy(tip).multiplyScalar(0.55); a4.y += yaw * 0.9; this.chestHit.kick(a4, 0.30 * amp);
      this.headHit.kick(a4.copy(tip).multiplyScalar(-0.6), 0.22 * amp);  // the head stays behind for a moment
      this.bodyHit.kick(d, 0.085 * s * amp);
    }
    if (part !== 'arms') for (const n of SIDES) { a4.crossVectors(this.pose['arm' + n].f, d); this.armHit[n].kick(a4, 0.09 * amp); }
  }

  setDamage(level) { this.damage = clamp(level || 0, 0, 1); this.visual.setDamage?.(this.damage); }
  setPower(level) { this.wantPower = clamp(Number.isFinite(level) ? level : 1, 0, 1); }

  fall(dir) {
    if (this.down) return;
    const d = this.fallDir = (this.fallDir || V()).copy(dir || Z).applyQuaternion(this.gqi).setY(0);
    if (!(d.lengthSq() > 1e-6)) d.set(0, 0, 1); d.normalize();
    this.prone = d.z < -0.3;
    // Knocked sideways, the body turns part of the way so it still lands on its back (or face), a little on one side.
    this.fallYaw = 0.86 * (this.prone ? Math.atan2(-d.x, -d.z) : Math.atan2(d.x, d.z));
    this.fallAxis = (this.fallAxis || V()).set(d.z, 0, -d.x);
    this.mode = 'fall'; this.fallT = 0; this.prog = this.progV = this.wantProg = 0;
    this.touched = 0; for (const k of SIDES) { const b = this.bearing[k]; b.u = b.f = b.h = NaN; this.kneeSide[k] = this.foot[k].side; }
    copyBody(this.from, this.out0 || this.live); copyBody(this.drop, this.from);
    const A = this.at, vel = a4.copy(d).multiplyScalar(0.8 * this.scale), arms = a5.copy(d).multiplyScalar(0.7 * this.scale); arms.y = 0.9 * this.scale;
    for (const k of SIDES) {
      this.limbs['arm' + k].start(A.shoulder[k], A.elbow[k], A.wrist[k], 1 / 120, arms);
      this.limbs['leg' + k].start(A.hip[k], A.knee[k], A.ankle[k], 1 / 120, vel.multiplyScalar(k === 'L' ? 1 : 0.2));
    }
    this.wantPower = Math.min(this.wantPower, 0.15);
  }

  rise(progress) { if (this.down) this.wantProg = clamp(Number.isFinite(progress) ? progress : 0, 0, 1); }

  /** Extra: true while the camera looks out of this robot's eyes. Head, chest and shoulder plates leave the picture; the arms and every shadow stay. */
  lookOut(on) {
    const mark = (o) => { if (o === this.bones.upperL || o === this.bones.upperR) return; if (o.isMesh) o.userData.unseen = on; o.children.forEach(mark); };
    mark(this.bones.chest);
    if (!on) for (const k of SIDES) this.drawArm(k, 0, a5.set(0, 0, 0));
  }
  /** Extra: the shoulder joint in the world. */
  shoulderAt(k, out) { return out.copy(this.at.shoulder[k]).applyMatrix4(this.group.matrixWorld); }
  /**
   * Extra, for the picture seen through this robot's eyes: draws an arm turned about the upright by `open` radians, with its shoulder end moved
   * by `shift` (world). The upper arm stretches to meet the elbow; forearm and glove are untouched. Lasts until the next applyPose, `volumes` do not move.
   */
  drawArm(k, open, shift) {
    const B = this.bones, up = B['upper' + k], fore = B['fore' + k], A = this.armAt[k], len = this.dims.upperArm;
    if (!A.mesh) { A.mesh = up.children.find((o) => o.isMesh) || new THREE.Object3D(); A.rams = (this.visual.rams || []).filter((r) => r.child === fore); A.lug = A.rams.map((r) => r.a.y); }
    q1.copy(this.gq).multiply(B.pelvis.quaternion).multiply(B.chest.quaternion).conjugate(); a1.copy(shift).applyQuaternion(q1);
    q2.setFromAxisAngle(Y, open).multiply(A.q);                                      // the arm as it would be, turned out
    a2.set(0, -1, 0).applyQuaternion(q2); a3.copy(a2).multiplyScalar(len).sub(a1);   // its direction, and the way from the moved shoulder to the elbow
    const reach = Math.max(a3.length(), 0.05), more = reach - len; swing(q3, a2, a3.divideScalar(reach), X);
    up.position.copy(A.p).add(a1); up.quaternion.copy(q3).multiply(q2);
    fore.position.y = -reach; fore.quaternion.copy(up.quaternion).conjugate().multiply(q2).multiply(A.f); A.mesh.scale.y = reach / len;
    for (let i = 0; i < A.rams.length; i++) { const r = A.rams[i]; r.a.y = r.cyl.position.y = A.lug[i] - more; r.update(); }
  }

  /** Extra: straight back to a clean standing robot (new round, rematch). */
  reset() {
    this.mode = 'live'; this.fresh = true; this.relReady = false; this.wantPower = this.power = 1; this.sting = 0; this.effort = 0;
    this.prog = this.progV = this.wantProg = 0; this.homeHeld = false;
    for (const s of [this.headHit, this.chestHit, this.bodyHit, this.armHit.L, this.armHit.R, this.heft, this.settle]) s.rest();
    this.neckLag.set(0, 0, 0); this.shift.set(0, 0, 0); this.roll.L.ready = this.roll.R.ready = false;
    this.applyPose(this.pose, 0);
  }

  dispose() { this.visual.dispose?.(); this.group.removeFromParent(); }

  /* ---------- reading the pose ---------- */

  /** Copy the pose, keeping the last good value of anything missing, zero or not a number. */
  #read(src) {
    const P = this.pose; if (!src || src === P) return;
    const dir = (d, s) => { const l = s ? s.lengthSq() : 0; if (l > 1e-6 && l < 1e6) d.copy(s).multiplyScalar(1 / Math.sqrt(l)); };
    const rot = (d, s) => { const l = s ? s.lengthSq() : 0; if (l > 1e-6 && l < 1e6) d.copy(s).normalize(); };
    const r = src.root; if (r && Number.isFinite(r.x + r.y + r.z)) P.root.copy(r).clampLength(0, 3);
    rot(P.pelvis, src.pelvis); rot(P.torso, src.torso); rot(P.head, src.head);
    for (const k of SIDES) {
      const a = P['arm' + k], b = src['arm' + k], l = P['leg' + k], m = src['leg' + k];
      dir(a.u, b?.u); dir(a.f, b?.f); dir(a.h, b?.h);
      dir(l.u, m?.u); dir(l.f, m?.f); l.conf = m?.conf > 0 ? Math.min(m.conf, 1) : 0;
    }
  }

  /* ---------- live body ---------- */

  #live(dt) {
    const P = this.pose, S = this.live, s = this.scale, live = this.mode === 'live';
    S.hq.copy(P.head); S.cq.copy(P.torso); S.pq.copy(P.pelvis);
    // Past about 35 degrees of twist the hips give way and follow the chest.
    const wind = S.pq.angleTo(S.cq); if (wind > 0.6) S.pq.slerp(S.cq, 0.7 * (wind - 0.6) / wind);
    const strain = S.cq.angleTo(S.hq); if (strain > 1.5) S.hq.slerp(S.cq, (strain - 1.5) / strain);

    // A hurt machine sags and trembles a little; a sound one holds the pose exactly.
    const weak = live ? smoothstep(1 - this.power, 0.15, 1) : 0, t = this.time;
    if (weak > 0) {
      a1.set(-0.11 - 0.02 * Math.sin(t * 2.3), 0.02 * Math.sin(t * 1.7), 0.025 * Math.sin(t * 1.3) + 0.006 * Math.sin(t * 31)).multiplyScalar(weak);
      S.cq.premultiply(rotor(hq, a1)); S.hq.premultiply(rotor(hq, a1.multiplyScalar(1.2)));
    }
    S.cq.premultiply(rotor(hq, this.chestHit.x)); S.hq.premultiply(rotor(hq, this.headHit.x));
    S.pq.premultiply(rotor(hq, a1.copy(this.chestHit.x).multiplyScalar(0.3)));
    const sway = this.heft.x; S.cq.premultiply(rotor(hq, a1.set(sway.z, 0, -sway.x).multiplyScalar(0.75 / s)));

    const breath = Math.sin(t * (1.9 + weak * 1.6)) * (0.0035 + 0.007 * weak) * s;
    S.pelvis.set(P.root.x * s, 0, P.root.z * s);
    this.centre.copy(S.pelvis);
    const low = this.dims.ankleH + 0.40 * this.legLen, want = this.stand + P.root.y * s;
    S.pelvis.y = (want < low + 0.1 * s ? low + 0.1 * s * Math.exp((want - low - 0.1 * s) / (0.1 * s)) : want) + breath - 0.03 * s * weak;
    S.pelvis.add(this.bodyHit.x).add(this.heft.x).add(this.shift); S.pelvis.y += this.settle.x.y;

    this.#feet(dt, live);

    for (const k of SIDES) {
      const a = S['arm' + k], b = P['arm' + k];
      a.u.copy(b.u); a.f.copy(b.f); a.h.copy(b.h);
      const x = this.armHit[k].x;
      if (x.lengthSq() > 1e-8) { rotor(q1, x); a.f.applyQuaternion(q1); a.h.applyQuaternion(q1); a.u.applyQuaternion(rotor(q1, a1.copy(x).multiplyScalar(0.55))); }
    }
  }

  /** Group space ankle and orientation of a planted or swinging foot. Heel lift pivots on the toes, toe lift on the heel. */
  #ankle(f, leg) {
    const p = f.pitch, y = f.yaw + f.turn, c = Math.cos(p), n = Math.sin(p);
    let up, back;                                                        // ankle relative to the toe pivot
    if (p >= 0) { up = this.sole * c + this.toeZ * n; back = this.toeZ * c - this.sole * n; }
    else { up = this.sole * c - this.heelZ * n; back = this.toeZ + this.heelZ - this.heelZ * c - this.sole * n; }
    leg.a.set(f.toe.x + Math.sin(y) * back, up + f.height, f.toe.z + Math.cos(y) * back);
    leg.a.applyMatrix4(this.gi);
    const yl = wrap(y - this.gyaw);
    leg.q.setFromAxisAngle(Y, yl).multiply(hq.setFromAxisAngle(X, -p));
    leg.pole.set(-Math.sin(yl), 0, -Math.cos(yl));
  }

  /** Where this foot would stand if it could: toe point and yaw in the world. */
  #home(f, out) {
    const yl = f.restYaw, a = a1.set(this.centre.x + f.rest.x, 0, this.centre.z + f.rest.z), w = this.legUp[f.key];
    if (w > 0) { a.x = lerp(a.x, f.fk.x, w); a.z = lerp(a.z, f.fk.z, w); }
    a.x -= Math.sin(yl) * this.toeZ; a.z -= Math.cos(yl) * this.toeZ; a.y = 0;
    f.wantYaw = yl + this.gyaw;
    return out.copy(a).applyMatrix4(this.group.matrixWorld);
  }

  #feet(dt, live) {
    const { foot: F, dims: D, stride: s, live: S, pose: P } = this, L = F.L, R = F.R, reach = this.legLen;
    L.rest.set(-this.wide / 2, 0, -this.deep / 2); R.rest.set(this.wide / 2, 0, this.deep / 2);
    for (const k of SIDES) {
      const f = F[k], hip = this.at.hip[k].set(f.side * D.hipW / 2, 0, 0).applyQuaternion(S.pq).add(S.pelvis), l = P['leg' + k];
      // Legs in view: work out where the player's own foot would be on this robot.
      this.legUp[k] += ((live ? smoothstep(l.conf, 0.6, 0.8) : 0) - this.legUp[k]) * damp(8, dt);
      if (this.legUp[k] < 1e-3) this.legUp[k] = 0;
      f.fk.copy(hip).addScaledVector(l.u, D.thigh).addScaledVector(l.f, D.shin);
      a1.subVectors(f.fk, hip); a2.copy(a1).normalize(); f.fkPole.copy(l.u);
      f.bent = square(f.fkPole, a2) ? 1 - smoothstep(Math.abs(l.u.dot(a2)), 0.96, 0.998) : 0;
    }
    const both = Math.min(this.legUp.L, this.legUp.R), ground = lerp(D.ankleH, Math.min(L.fk.y, R.fk.y), both);

    const c = a4.copy(this.centre).applyMatrix4(this.group.matrixWorld);
    let jump = this.fresh || c.distanceTo(this.prevCentre) > 0.35 * s;
    if (dt > 0 && !jump) {
      a1.subVectors(c, this.prevCentre).divideScalar(dt); a1.y = 0;
      this.drift.lerp(a1, damp(16, dt));
    } else if (jump) this.drift.set(0, 0, 0);
    this.prevCentre.copy(c);
    const speed = this.speed = this.drift.length() / s; this.pace += (Math.min(speed, 2) - this.pace) * damp(4.5, dt);   // pace ignores a quick lean
    const sure = smoothstep(Math.min(speed, this.pace), 0.15, 0.5), rush = clamp((speed - 0.4) / 1.6, 0, 1);

    if (jump || !live) {
      if (jump || !this.homeHeld) for (const k of SIDES) { const f = F[k]; this.#home(f, f.toe); f.yaw = f.wantYaw; f.swing = false; f.s = 0; f.height = 0; f.pitch = f.heel = f.reach = f.turn = f.air = f.still = 0; f.was.x = NaN; f.going.set(0, 0, 0); }
      this.homeHeld = !live && this.prog > 0.3;
    } else this.homeHeld = false;

    if (live && !jump && dt > 0) {
      let pick = null, best = 1;
      for (const k of SIDES) {
        const f = F[k], o = k === 'L' ? R : L; this.#home(f, f.want);
        if (Number.isFinite(f.was.x)) f.going.lerp(a1.subVectors(f.want, f.was).divideScalar(dt), damp(16, dt)); f.was.copy(f.want);
        f.air += (smoothstep((f.fk.y - ground) / s, 0.07, 0.17) * this.legUp[k] - f.air) * damp(18, dt);
        if (f.air < 1e-3) f.air = 0;
        if (f.air > 0.25) { f.toe.lerp(f.want, damp(25 * f.air, dt)); f.yaw += wrap(f.wantYaw - f.yaw) * damp(10, dt); f.swing = false; f.height = f.pitch = 0; }
        f.still += dt;
        if (f.swing || f.air > 0.25) continue;
        const ex = f.want.x - f.toe.x, ez = f.want.z - f.toe.z, err = Math.hypot(ex, ez) / s;
        const skew = Math.abs(wrap(f.wantYaw - f.yaw));
        f.off = err > 0.08 || skew > 0.2 ? f.off + dt : 0;                // a small error only earns a step if it stays
        const patience = 1 - smoothstep(f.off, 0.5, 1.1), slack = this.legUp[k] > 0.5 ? 0.08 : lerp(lerp(0.08, 0.17, patience), 0.10, sure);
        let score = Math.max(err / slack, skew / lerp(0.2, 0.42, patience));
        if (this.lastFoot !== k) score *= 1 + 0.6 * sure;                  // on the move, take turns
        if (score <= 1) continue;
        // The foot nearest the direction of travel leads off.
        score += (Math.min(f.still, o.still) > 0.3 ? 0.5 * sure : 0) * Math.sign((f.toe.x - o.toe.x) * this.drift.x + (f.toe.z - o.toe.z) * this.drift.z) + (this.lastFoot === k ? -0.35 : 0);
        const free = !o.swing && o.air < 0.25;
        if ((free || (o.swing && o.s > 0.72 && err > 0.30)) && score > best) { best = score; pick = f; }
      }
      if (pick) {
        const f = pick, dist = Math.hypot(f.want.x - f.toe.x, f.want.z - f.toe.z) / s;
        f.swing = true; f.s = 0; f.still = 0; f.from.copy(f.toe); f.fromYaw = f.yaw; f.to.copy(f.want); f.toYaw = f.wantYaw; this.lastFoot = f.key;
        f.time = lerp(0.29, 0.155, Math.max(rush, clamp((dist - 0.3) / 0.6, 0, 1))) * this.mass;
        f.tall = (0.035 + 0.13 * Math.min(dist, 0.5)) * s; f.bite = clamp(0.25 + dist * 0.8 + speed * 0.15, 0.25, 1);
        f.lead = Math.sign((f.want.x - f.toe.x) * -Math.sin(this.gyaw) + (f.want.z - f.toe.z) * -Math.cos(this.gyaw));
      }
      for (const k of SIDES) {
        const f = F[k]; if (!f.swing) continue;
        const o = k === 'L' ? R : L, late = smoothstep(Math.hypot(o.want.x - o.toe.x, o.want.z - o.toe.z) / s, 0.26, 0.5);
        f.s = Math.min(1, f.s + dt / f.time * (1 + late));                 // hurry when the standing leg is running out of length
        // Aim where the body will be when it stands on this foot, not where it is now.
        a1.copy(f.going).multiplyScalar(smoothstep(f.going.length() / s, 0.15, 0.5) * f.time * (1 - f.s + 0.5)).clampLength(0, 0.34 * s).add(f.want);
        const k2 = damp(f.s < 0.85 ? 28 : 6, dt); f.to.lerp(a1, k2); f.toYaw += wrap(f.wantYaw - f.toYaw) * k2;
        const g = smoothstep(f.s, 0.12, 0.94);
        f.toe.lerpVectors(f.from, f.to, g); f.toe.y = 0; f.yaw = f.fromYaw + wrap(f.toYaw - f.fromYaw) * g;
        f.height = f.tall * Math.sin(PI * clamp((f.s - 0.08) / 0.92, 0, 1)) ** 1.3;
        const off = Math.sin(PI * clamp(f.s / 0.55, 0, 1)), on = Math.sin(PI * clamp((f.s - 0.5) / 0.5, 0, 1));
        f.pitch = f.lead >= 0 ? 0.42 * off - 0.20 * on : 0.18 * off + 0.22 * on;     // heel strikes going in, toes first backing off
        if (f.s >= 1) {
          f.swing = false; f.height = f.pitch = 0; f.toe.copy(f.to).setY(0); f.yaw = f.toYaw = wrap(f.toYaw);
          this.settle.v.y -= 0.16 * s * f.bite * this.mass;
          this.onStep?.(k, f.bite, this.point.set(f.toe.x + Math.sin(f.yaw) * this.toeZ * 0.6, 0, f.toe.z + Math.cos(f.yaw) * this.toeZ * 0.6));
        }
      }
      // The body rides over whichever foot is carrying it.
      const st = L.swing && !R.swing ? R : R.swing && !L.swing ? L : null; a1.set(0, 0, 0);
      if (st) { a1.set(st.rest.x, 0, st.rest.z).multiplyScalar(0.22).clampLength(0, 0.055 * s); a1.y = -0.012 * s; }
      this.shift.lerp(a1, damp(11, dt));
    } else if (!live) this.shift.multiplyScalar(1 - damp(6, dt));

    // Turning into a punch: the driving foot pivots on its toes and the heel comes up.
    const hipYaw = Math.atan2(2 * (S.pq.w * S.pq.y + S.pq.x * S.pq.z), 1 - 2 * (S.pq.x * S.pq.x + S.pq.y * S.pq.y)), duck = clamp(-P.root.y - 0.12, 0, 0.3);
    let need = 0;
    for (const k of SIDES) {
      const f = F[k], leg = S['leg' + k], drive = live ? clamp(f.side * hipYaw, 0, 0.9) : 0, planted = f.swing ? 1 - f.s : 1 - f.air;
      f.turn += ((f.swing ? 0 : f.side * drive * (k === 'R' ? 0.75 : 0.5) * planted) - f.turn) * damp(16, dt);
      const lift = (drive * (k === 'R' ? 0.55 : 0.22) + (k === 'R' ? 0.9 : 0.35) * duck + f.reach) * planted;
      f.heel += (clamp(lift, 0, 0.62) - f.heel) * damp(20, dt);
      const swingPitch = f.pitch; f.pitch = Math.max(-0.3, swingPitch + f.heel); this.#ankle(f, leg); f.pitch = swingPitch;

      const w = this.legUp[k], hip = this.at.hip[k];
      a2.copy(AHEAD).applyQuaternion(S.pq).setY(0).normalize();
      leg.pole.multiplyScalar(0.6).addScaledVector(a2, 0.4).addScaledVector(X, f.side * 0.10); if (w * f.bent > 0) leg.pole.lerp(f.fkPole, w * f.bent);
      if (f.air > 0) {
        a1.copy(f.fk); a1.y = Math.max(a1.y + (D.ankleH - ground) * (1 - smoothstep(a1.y - ground, 0.1 * s, 0.3 * s)), leg.a.y); leg.a.lerp(a1, f.air);
        leg.q.multiply(hq.setFromAxisAngle(X, -0.35 * f.air)); 
        leg.a.y = Math.max(leg.a.y, soleDepth(leg.q, this.sole, this.toeZ, this.heelZ, this.box.foot.h.x));
      }
      // Never let a foot be left so far behind that the leg could not hold the body up.
      const max = 0.985 * reach, far = 0.78 * max, dx = leg.a.x - hip.x, dz = leg.a.z - hip.z, h = Math.hypot(dx, dz);
      if (h > far) {
        const pull = (h - far) / h; leg.a.x -= dx * pull; leg.a.z -= dz * pull;
        if (!f.air) f.toe.sub(a1.set(dx * pull, 0, dz * pull).applyQuaternion(this.gq));
      }
      // A long stance is shared: the heel comes up for half of it, the hips sink for the rest.
      const top = Math.sqrt(max * max - Math.min(h, far) ** 2);
      if (!f.swing) f.reach = clamp(0.55 * (hip.y - this.sole - top) / this.toeZ, 0, 0.5);
      if (f.swing) {                                                     // sink toward the landing during the step, not at the moment of it
        a1.set(f.to.x + Math.sin(f.toYaw) * this.toeZ, 0, f.to.z + Math.cos(f.toYaw) * this.toeZ).addScaledVector(this.drift, -f.time * (1 - f.s)).applyMatrix4(this.gi);
        need = Math.max(need, (hip.y - this.sole - Math.sqrt(max * max - Math.min(Math.hypot(a1.x - hip.x, a1.z - hip.z), far) ** 2)) * smoothstep(f.s, 0.15, 1));
      } else need = Math.max(need, hip.y - leg.a.y - top);
    }
    this.sink = jump ? need : Math.max(need, this.sink + (need - this.sink) * damp(8, dt)); S.pelvis.y -= this.sink;
  }

  /* ---------- body to bones ---------- */

  /** Hinge axis of the elbow. Taken from the plane of the arm when it is bent, carried along unchanged when it is straight. */
  #hinge(k, u, f, dt) {
    const r = this.roll[k], x = r.x;
    a1.crossVectors(u, f); const sin = a1.length(), w = smoothstep(sin, 0.06, 0.34);
    if (!r.ready) {
      if (sin > 0.15) x.copy(a1).divideScalar(sin); else { x.crossVectors(u, a2.set(0, 0.8, -0.6)); if (!square(x, u)) x.copy(X); }
      r.ready = true;
    } else {
      x.applyQuaternion(swing(q3, r.u, u, x));
      let aim = null, rate = 0;
      if (w > 0 && u.dot(f) > -0.995) { aim = a1.divideScalar(sin); rate = 60 * w * w; }
      else if (u.y < 0.5) { aim = a2.crossVectors(u, a3.set(0, 0.8, -0.6)); if (square(aim, u)) rate = 1.5; else aim = null; }  // straight: drift to elbow down
      if (aim) {
        // Turn about the arm itself so a reversed reading rolls round instead of flipping through.
        const ang = Math.atan2(a4.crossVectors(x, aim).dot(u), x.dot(aim));
        x.applyQuaternion(q3.setFromAxisAngle(u, clamp(ang * damp(rate, dt), -22 * dt, 22 * dt)));
      }
    }
    if (!square(x, u)) { x.crossVectors(u, Math.abs(u.y) < 0.9 ? Y : AHEAD); square(x, u); }
    r.u.copy(u);
    return x;
  }

  /** Push a glove out of the robot's own head and chest. Adds to `out`; smooth everywhere, zero when clear. */
  #pushOut(glove, c, r, out) {
    a1.subVectors(glove, c); const gap = r - a1.length();
    if (gap <= 0) return;
    a1.z -= r * 0.45;                                                    // favour the front, where a guard belongs
    out.addScaledVector(a1.normalize(), Math.min(gap, 0.13 * this.scale));
  }

  #solve(S, dt, live) {
    const { at: A, dims: D, bones: B, scale: s } = this;
    this.out0 = S;
    if (!live) this.#clearTorso(S);

    A.waist.set(0, D.waistY, 0).applyQuaternion(S.pq).add(S.pelvis);
    A.neck.set(0, D.torsoLen, 0).applyQuaternion(S.cq).add(A.waist);
    const nq = q2.copy(S.cq).slerp(S.hq, 0.5); if (live) nq.premultiply(rotor(hq, a1.copy(this.neckLag).multiplyScalar(0.25)));
    A.head.set(0, D.neckLen, 0).applyQuaternion(nq).add(A.neck);
    A.skull.set(0, D.headR, 0).applyQuaternion(S.hq).add(A.head);
    A.chest.set(0, D.torsoLen * 0.6, 0).applyQuaternion(S.cq).add(A.waist);
    A.belly.set(0, D.torsoLen * 0.08, 0).applyQuaternion(S.cq).add(A.waist);

    B.root.position.set((this.foot.L.toe.x + this.foot.R.toe.x) / 2, 0, (this.foot.L.toe.z + this.foot.R.toe.z) / 2).applyMatrix4(this.gi).setY(0);
    B.pelvis.position.subVectors(S.pelvis, B.root.position); B.pelvis.quaternion.copy(S.pq);
    q1.copy(S.pq).conjugate(); B.chest.quaternion.copy(q1).multiply(S.cq); B.waist.quaternion.identity().slerp(B.chest.quaternion, 0.5);
    const cqi = hq.copy(S.cq).conjugate(); B.neck.quaternion.multiplyQuaternions(cqi, nq);
    B.head.quaternion.copy(nq).conjugate().multiply(S.hq);

    for (const k of SIDES) {
      const side = k === 'L' ? -1 : 1, arm = S['arm' + k], { u, f, h } = arm;
      // Collar bone: the joint rides up with a raised arm and forward with a punch.
      const l = a5.copy(u).applyQuaternion(hq.copy(S.cq).conjugate()), long = clamp((a1.copy(u).multiplyScalar(D.upperArm).addScaledVector(f, D.foreArm).length() / (D.upperArm + D.foreArm) - 0.7) / 0.3, 0, 1);
      const up = Math.max(0, l.y + 0.25), fwd = Math.max(0, -l.z);
      const jx = side * (D.shoulderW / 2 - 0.02 * s * up), jy = D.shoulderUp + 0.045 * s * up, jz = -0.05 * s * fwd * long;
      const sh = A.shoulder[k].set(jx, jy, jz).applyQuaternion(S.cq).add(A.waist);
      // The pad takes a share of the lift: outwards for a hook, forwards for a jab.
      const out = l.x * side;
      a4.set(0.62 * clamp(-l.z, -0.35, 1) + this.heft.x.z / s * 1.6, 0, side * (0.78 * clamp(out * 0.8 + Math.max(0, l.y) * 0.6, -0.12, 1)) - this.heft.x.x / s);
      B['shoulder' + k].position.set(jx, jy, jz); B['shoulder' + k].quaternion.setFromAxisAngle(Z, a4.z).multiply(q1.setFromAxisAngle(X, a4.x));

      if (!live) clearDeck(u, sh.y, D.upperArm, D.armR, side, this.bearing[k], 'u', dt);
      const el = A.elbow[k].copy(sh).addScaledVector(u, D.upperArm);
      if (!live) clearDeck(f, el.y, D.foreArm, D.armR, side, this.bearing[k], 'f', dt);
      const wr = A.wrist[k].copy(el).addScaledVector(f, D.foreArm);
      const bend = f.angleTo(h); if (bend > 0.9) slerpDir(h, f, 1 - 0.9 / bend);
      if (!live) clearDeck(h, wr.y, D.gloveLen * 0.5, D.gloveR * 0.92, side, this.bearing[k], 'h', dt);
      const fist = A.fist[k].copy(wr).addScaledVector(h, D.gloveLen * 0.5);
      if (live && this.selfCollide) {
        const d = a6.set(0, 0, 0);
        this.#pushOut(fist, A.skull, D.headR + D.gloveR * 0.82, d); this.#pushOut(fist, A.chest, D.chestR * 0.92 + D.gloveR * 0.6, d); this.#pushOut(fist, A.belly, D.chestR * 0.8 + D.gloveR * 0.6, d);
        if (d.lengthSq() > 1e-10) {
          d.clampLength(0, 0.17 * s); a3.copy(wr).add(d);
          el.addScaledVector(d, 0.4); u.subVectors(el, sh).normalize(); el.copy(sh).addScaledVector(u, D.upperArm);
          f.subVectors(a3, el).normalize(); wr.copy(el).addScaledVector(f, D.foreArm); fist.copy(wr).addScaledVector(h, D.gloveLen * 0.5);
        }
      }
      const x = this.#hinge(k, u, f, dt);
      frame(q1, u, x);                                                   // upper arm
      q2.copy(q1).premultiply(swing(q3, u, f, x));                       // forearm: the same frame swung by the elbow
      // The fist turns over as the arm goes out, thumb in, unless the arm just hangs.
      const ext = this.extend[k] = Math.min(1, sh.distanceTo(wr) / (D.upperArm + D.foreArm)), over = 1.35 * smoothstep(ext, 0.72, 1) * smoothstep(f.y, -0.95, -0.35);
      this.twist[k] = this.fresh ? over : this.twist[k] + (over - this.twist[k]) * damp(30, dt);
      q3.copy(q2).premultiply(swing(hq, f, h, x)).premultiply(hq.setFromAxisAngle(h, -side * this.twist[k]));
      B['upper' + k].position.set(jx, jy, jz); B['upper' + k].quaternion.copy(hq.copy(S.cq).conjugate()).multiply(q1);
      B['fore' + k].quaternion.copy(q1).conjugate().multiply(q2); B['glove' + k].quaternion.copy(q2).conjugate().multiply(q3);
      this.#leg(k, S, live, dt);
    }
    this.#volumes();
  }

  /** Two-bone IK from hip to ankle; the knee goes toward the pole and never through the deck. */
  #leg(k, S, live, dt) {
    const { at: A, dims: D, bones: B } = this, side = k === 'L' ? -1 : 1, leg = S['leg' + k], t = D.thigh, n = D.shin;
    const hip = A.hip[k].set(side * D.hipW / 2, 0, 0).applyQuaternion(S.pq).add(S.pelvis), an = A.ankle[k].copy(leg.a);
    if (!live) {
      const near = 0.40 * (t + n) - a1.subVectors(an, hip).length();     // a foot dragged past its own hip goes round the outside, not through it
      if (near > 0 && this.mode !== 'fall') an.add(a1.set(side, 0, 0).applyQuaternion(S.pq).multiplyScalar(near));
      an.y = Math.max(an.y, depth(this.box.foot, leg.q));
    }
    const a = a1.subVectors(an, hip); let d = a.length();
    if (d < 1e-4) { a.copy(DOWN); d = 1e-4; } else a.divideScalar(d);
    d = clamp(d, Math.abs(t - n) + 0.12 * (t + n), (t + n) * 0.9995);
    const p = a2.copy(leg.pole); if (!square(p, a) && !square(p.copy(AHEAD).applyQuaternion(S.pq), a)) { p.copy(Y); square(p, a); }
    const cos = clamp((t * t + d * d - n * n) / (2 * t * d), -1, 1), sin = Math.sqrt(1 - cos * cos), m = Math.sqrt(Math.max(1e-6, 1 - a.y * a.y));
    if (!live && sin > 1e-3) {
      const low = ((D.kneeR - 0.05 * t * smoothstep(-p.y / m, 0.3, 0.6) - hip.y) / t - a.y * cos) / sin / m;         // how upward the knee has to point to clear the deck
      if (p.y / m < low) {
        const lift = Math.min(low, 1); a3.copy(Y).addScaledVector(a, -a.y).divideScalar(m); a4.crossVectors(a, a3);
        const lean = p.dot(a4); if (Math.abs(lean) > 0.3) this.kneeSide[k] = Math.sign(lean);
        p.copy(a3).multiplyScalar(lift).addScaledVector(a4, this.kneeSide[k] * Math.sqrt(1 - lift * lift));
      }
      const was = this.kneeWas[k];                                       // a knee may swing over fast, but it may not blink across
      if (Number.isFinite(was.x) && square(was, a)) { const turn = was.angleTo(p), top = (this.mode === 'fall' ? 16 : 13) * dt; if (turn > top) p.copy(slerpDir(was, p, top / turn)); }
      was.copy(p);
    } else this.kneeWas[k].x = NaN;
    const knee = A.knee[k].copy(hip).addScaledVector(a, t * cos).addScaledVector(p, t * sin);
    an.copy(hip).addScaledVector(a, d);
    const x = a3.crossVectors(a, p);
    a4.subVectors(knee, hip).divideScalar(t); frame(q1, a4, x);
    a4.subVectors(an, knee).normalize(); frame(q2, a4, x);
    B['thigh' + k].quaternion.copy(S.pq).conjugate().multiply(q1); B['shin' + k].quaternion.copy(q1).conjugate().multiply(q2);
    B['foot' + k].quaternion.copy(q2).conjugate().multiply(leg.q);
  }

  #volumes() {
    const A = this.at, W = this.volumes, g = this.group.matrixWorld;
    W.head.c.copy(A.skull).applyMatrix4(g); W.chest.c.copy(A.chest).applyMatrix4(g); W.belly.c.copy(A.belly).applyMatrix4(g);
    for (const k of SIDES) {
      const f = W['fist' + k], r = W['fore' + k];
      f.c.copy(A.fist[k]).applyMatrix4(g); f.ext = this.extend[k];
      r.a.copy(A.elbow[k]).applyMatrix4(g); r.b.copy(A.wrist[k]).applyMatrix4(g);
    }
  }

  /** Fist velocity relative to the chest, from the player's pose alone so a hit reaction can never read as a punch. */
  #track(pose, dt) {
    const P = this.pose, D = this.dims, s = this.scale, now = pose?.t;
    // In slow motion dt shrinks but the player does not: use the pose's own clock when it runs longer.
    let step = dt; const gone = (now - this.lastPoseT) / 1000; if (gone > dt && gone < 0.12) step = gone;
    if (Number.isFinite(now)) this.lastPoseT = now;
    let work = 0;
    for (const k of SIDES) {
      const side = k === 'L' ? -1 : 1, a = P['arm' + k], fist = this.volumes['fist' + k], rel = this.rel[k], v = this.relV[k];
      a1.set(side * D.shoulderW / 2, D.shoulderUp - D.torsoLen * 0.6, 0).applyQuaternion(P.torso)
        .addScaledVector(a.u, D.upperArm).addScaledVector(a.f, D.foreArm).addScaledVector(a.h, D.gloveLen * 0.5);
      if (this.fresh || !this.relReady || this.down) v.set(0, 0, 0);
      else if (step > 1e-4) {
        a2.subVectors(a1, rel).divideScalar(step); const fast = a2.length() / s;
        if (fast > 22) a2.set(0, 0, 0);                                  // no arm moves like that: tracking jumped, so it is not a punch
        a3.copy(v); v.lerp(a2, damp(1 / 0.022, step));
        if (fast <= 22 && !this.down) {                                  // heavy arms: starting and stopping a fist rocks the body behind it
          a3.sub(v); a3.y *= 0.4; this.heft.v.addScaledVector(a3, 0.085);
        }
        work = Math.max(work, fast);
      }
      rel.copy(a1); fist.v.copy(v).applyQuaternion(this.gq);
    }
    this.relReady = true;
    const e = clamp(work / 7 + this.speed * 0.25, 0, 1);
    this.effort += (e - this.effort) * damp(e > this.effort ? 14 : 1.6, dt);
  }

  /* ---------- knockdown ---------- */

  #downed(dt) {
    this.fallT += dt;
    if (this.mode === 'fall') {
      this.#collapse(dt);
      if (this.fallT < SETTLED || this.wantProg < 0.005) return this.drop;
      copyBody(this.lying, this.drop); this.mode = 'rise'; this.prog = this.progV = 0;
    }
    // Progress jumps with every pump of the fists; the machine follows with its own inertia.
    const w = 9, x = this.prog - this.wantProg, e = Math.exp(-w * dt), j = (this.progV + w * x) * dt, top = lerp(0.7, 1.05, clamp(this.prog * 2, 0, 1));
    const next = clamp(this.wantProg + (x + j) * e, this.prog - top * dt, this.prog + top * dt);
    this.prog = clamp(next, 0, 1); this.progV = clamp((this.progV - w * j) * e, -top, top);
    this.wantPower = Math.max(this.wantPower, Math.min(1, 0.2 + this.prog));
    if (this.wantProg >= 1 && this.prog > 0.995) {
      this.mode = 'live'; this.wantProg = this.prog = 0; this.relReady = false; this.homeHeld = false;
      for (const k of SIDES) this.foot[k].still = 0;
      return this.live;
    }
    this.#riseKeys();
    const p = this.prog, O = this.out;
    if (p < 0.34) {
      const k = smoothstep(p, 0, 0.34); mixBody(O, this.lying, this.sit, k, 0);
      // Legs swing round the hip, by the outside when they have far to go, so a foot never cuts through the joint.
      for (const n of SIDES) {
        const from = this.#hip(this.lying, n, a4).sub(this.lying['leg' + n].a).negate(), to = this.#hip(this.sit, n, a5).sub(this.sit['leg' + n].a).negate(), l0 = from.length(), l1 = to.length();
        from.divideScalar(l0 || 1); to.divideScalar(l1 || 1); const far = 0.7 * (1 - from.dot(to)) * Math.sin(PI * k);
        const side = n === 'L' ? -1 : 1, way = from.x * side < -0.2 ? -side : side;
        slerpDir(from, to, k); from.x += way * far; from.normalize();
        O['leg' + n].a.copy(this.#hip(O, n, a6)).addScaledVector(from, lerp(l0, l1, k));
      }
    }
    else if (p < 0.68) {
      const k = smoothstep(p, 0.34, 0.68), mid = Math.sin(PI * k); mixBody(O, this.sit, this.kneel, k, this.prone ? 0.30 : 0.05);
      // One leg has to pass under the body: swing its knee out wide and lift the hips so it fits.
      const leg = this.prone ? O.legL : O.legR; leg.pole.x += (this.prone ? -1.2 : 2.2) * mid; leg.pole.normalize(); O.pelvis.y += 0.10 * this.legLen * mid;
    }
    else mixBody(O, this.kneel, this.live, smoothstep(p, 0.68, 1), 0.22);
    // Kneeling: the knee carries weight, so it holds the hips up instead of sinking or sliding aside.
    const bear = this.prone ? smoothstep(p, 0, 0.12) : smoothstep(p, 0.34, 0.5);
    for (let i = 0; i < 4; i++) {
      const k = SIDES[i & 1], leg = O['leg' + k], y = kneeHeight(this.#hip(O, k, a5), leg.a, leg.pole, this.dims.thigh, this.dims.shin);
      O.pelvis.y += Math.max(0, (this.dims.kneeR - y) * smoothstep(-a2.y, 0.1, 0.5) * bear);
    }
    // Straining motors: a tremble that peaks while the weight is coming up.
    const shake = Math.sin(this.time * 47) * Math.sin(PI * p) * 0.006;
    O.cq.multiply(hq.setFromAxisAngle(Z, shake)); O.pelvis.y += shake * 0.4 * this.scale;
    return O;
  }

  #hip(S, k, out) { return out.set((k === 'L' ? -1 : 1) * this.dims.hipW / 2, 0, 0).applyQuaternion(S.pq).add(S.pelvis); }

  #collapse(dt) {
    const S = this.drop, F = this.from, K = this.prone ? FALL.front : FALL.back, D = this.dims, A = this.at, t = this.fallT, d = this.fallDir, L = this.legLen;
    const yaw = this.fallYaw * track(K.twist, t), blend = smoothstep(t, 0, 0.22), tilt = this.fallAxis;
    topple(S.pq, F.pq, tilt, track(K.hips, t), yaw * 0.9, blend); topple(S.cq, F.cq, tilt, track(K.chest, t), yaw * 1.08, blend); topple(S.hq, F.hq, tilt, track(K.head, t), yaw * 1.15 + this.fallYaw * 0.15 * blend, blend);
    const go = track(K.travel, t) * (this.prone ? 0.62 : 0.60) * L;
    S.pelvis.set(F.pelvis.x + d.x * go, F.pelvis.y * track(K.drop, t), F.pelvis.z + d.z * go);
    this.#clearTorso(S);

    // Loose limbs, in fixed slices so the flop is the same at any frame rate.
    A.waist.set(0, D.waistY, 0).applyQuaternion(S.pq).add(S.pelvis);
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, calm = t > 1.9 ? 0.9 : 0.994, loose = smoothstep(t, 0.36, 0.62);
    if (dt > 0) for (const key in this.limbs) {
      const m = this.limbs[key], k = key[3], side = m.side;
      if (m.leg) { a5.set(side * D.hipW / 2, 0, 0).applyQuaternion(S.pq).add(S.pelvis); m.hinge.copy(X).applyQuaternion(S.pq); }
      else { a5.set(side * D.shoulderW / 2, D.shoulderUp, 0).applyQuaternion(S.cq).add(A.waist); m.hinge.copy(this.roll[k].x); }
      if (m.leg) m.rW = Math.max(D.ankleH * 0.6, depth(this.box.foot, S['leg' + k].q));
      m.proot.copy(m.root); m.root.copy(a5);
      for (let i = 1; i <= n; i++) { a6.lerpVectors(m.proot, m.root, i / n); m.step(h, a6, calm, m.leg ? lerp(0.1, 0.75, loose) : 0.8, m.leg ? lerp(0.06, 0.6, loose) : 0.6); }
      if (!m.leg) {                                                      // arms stay outside the chest
        for (let i = 0; i < 2; i++) {
          const p = i ? m.w : m.e; a1.subVectors(p, A.waist).applyQuaternion(hq.copy(S.cq).conjugate());
          const edge = D.shoulderW * 0.46 + D.armR * 0.6;
          if (a1.y < D.torsoLen && a1.y > -0.2 * L && a1.x * side < edge && Math.abs(a1.z) < D.chestR) { a1.x += (side * edge - a1.x) * 0.25; p.copy(a1.applyQuaternion(S.cq)).add(A.waist); }
        }
        const arm = S['arm' + k];
        arm.u.subVectors(m.e, m.root).normalize(); arm.f.subVectors(m.w, m.e).normalize();
        slerpDir(arm.h, arm.f, damp(14, dt));
      } else {
        const leg = S['leg' + k];
        leg.a.copy(m.w); a1.subVectors(m.w, m.root); const len = a1.length() || 1; a1.divideScalar(len);
        a2.subVectors(m.e, m.root); a2.addScaledVector(a1, -a2.dot(a1)); const bent = a2.length() / m.la;
        a3.crossVectors(m.hinge, a1);
        if (bent > 1e-3) a2.multiplyScalar(smoothstep(bent, 0.05, 0.3) / (bent * m.la)); else a2.set(0, 0, 0);
        a2.addScaledVector(a3, 0.2); if (a2.lengthSq() > 1e-6) slerpDir(leg.pole, a2.normalize(), damp(32, dt));
        // Sole flat while the foot still stands, then it hangs from the shin.
        a4.subVectors(m.w, m.e).normalize(); const flat = smoothstep(-a4.y, 0.35, 0.8) * (t < 0.7 ? 1 : 0);
        a3.crossVectors(a4, leg.pole); if (!square(a3, a4)) { a3.copy(X); square(a3, a4); }
        frame(q1, a4, a3).multiply(q2.setFromAxisAngle(X, this.prone ? -1.15 : -0.42)); q1.slerp(F['leg' + k].q, flat);
        leg.q.slerp(q1, damp(13, dt));
      }
    }

    // First contact of the hips, the back and the bounce each get a report.
    const low = S.pelvis.y - depth(this.box.pelvis, S.pq), top = A.waist.y - depth(this.box.chest, S.cq);
    if (this.touched < 1 && (this.prone ? Math.min(A.knee.L.y, A.knee.R.y) < D.kneeR * 1.3 || t > 0.62 : low < 0.02 || t > 0.67)) { this.touched = 1; this.#thud(0.6, S.pelvis); }
    if (this.touched < 2 && t > 0.8 && top < 0.015) { this.touched = 2; this.#thud(1, A.chest); }
    if (this.touched === 2 && t > HIT_DECK - 0.05) { this.touched = 3; this.#thud(0.3, A.chest); }
  }

  #thud(strength, at) { this.sting = Math.max(this.sting, strength); this.onImpact?.(strength, this.point.copy(at).setY(0).applyMatrix4(this.group.matrixWorld)); }

  /** Keep hips, chest and head on top of the deck: lean the spine first, lift the body only for what is left. */
  #clearTorso(S) {
    const D = this.dims, box = this.box;
    S.pelvis.y = Math.max(S.pelvis.y, depth(box.pelvis, S.pq));
    if (box.waist) S.pelvis.y = Math.max(S.pelvis.y, depth(box.waist, q3.copy(S.pq).slerp(S.cq, 0.5)) - a1.set(0, D.waistY, 0).applyQuaternion(S.pq).y);
    for (let i = 0; i < 3; i++) {
      a1.set(0, D.waistY, 0).applyQuaternion(S.pq); const waist = S.pelvis.y + a1.y;
      const sink = depth(box.chest, S.cq) - waist; if (sink <= 0) break;
      if (i < 2) { S.pelvis.y += sink * 0.45; this.#tipUp(S.cq, sink * 0.55 / (D.torsoLen * 0.7)); } else S.pelvis.y += sink;
    }
    for (let i = 0; i < 3; i++) {
      a1.set(0, D.waistY, 0).applyQuaternion(S.pq); a2.set(0, D.torsoLen, 0).applyQuaternion(S.cq);
      a3.set(0, D.neckLen, 0).applyQuaternion(q3.copy(S.cq).slerp(S.hq, 0.5));
      const sink = depth(box.head, S.hq) - (S.pelvis.y + a1.y + a2.y + a3.y); if (sink <= 0) break;
      if (i < 2) this.#tipUp(S.hq, sink / (D.headR + D.neckLen * 0.5)); else S.pelvis.y += sink;
    }
  }
  /** Rotate so the bone's own up axis lifts by `angle`. */
  #tipUp(q, angle) {
    a4.copy(Y).applyQuaternion(q); a5.crossVectors(a4, Y); const l = a5.length();
    if (l > 1e-3) q.premultiply(hq.setFromAxisAngle(a5.divideScalar(l), Math.min(angle, 0.5)));
  }

  /** The two poses between lying and standing: propped on one arm, then down on the right knee. */
  #riseKeys() {
    const { sit: I, kneel: N, live: W, lying: G, dims: D, legLen: L } = this, lf = W.legL.a, reachBack = 0.80 * D.thigh;
    // Kneeling on the right knee behind the planted left foot.
    N.pelvis.set(lerp(lf.x, W.legR.a.x, 0.52), D.kneeR + D.thigh * 0.97, lf.z + reachBack);
    N.pq.setFromAxisAngle(X, -0.12); N.cq.setFromAxisAngle(X, -0.42).multiply(hq.setFromAxisAngle(Y, -0.12)); N.hq.setFromAxisAngle(X, -0.05);
    N.armL.u.set(-0.16, -0.72, -0.68).normalize(); N.armL.f.set(0.16, -0.38, -0.91).normalize(); N.armL.h.copy(N.armL.f);
    N.armR.u.set(0.30, -0.93, 0.05).normalize(); N.armR.f.set(-0.05, -0.80, -0.60).normalize(); N.armR.h.copy(N.armR.f);
    N.legL.a.copy(lf); N.legL.q.copy(W.legL.q); N.legL.pole.set(-0.18, 0.2, -1).normalize();
    N.legR.q.setFromAxisAngle(X, -1.2); const up = depth(this.box.foot, N.legR.q), rise = clamp((up - D.kneeR) / D.shin, -0.4, 0.6), side = D.hipW / 2 + 0.03 * L;
    N.legR.a.set(N.pelvis.x + side, up, N.pelvis.z + D.thigh * 0.06 + D.shin * Math.sqrt(1 - rise * rise)); N.legR.pole.set(0.1, -0.75, -0.65).normalize();

    I.pelvis.lerpVectors(G.pelvis, N.pelvis, 0.30); const yaw = this.fallYaw * 0.35;
    if (this.prone) {                                                    // pushed up on both arms, knees under
      I.pelvis.y = D.kneeR + D.thigh * 0.80;
      I.pq.setFromAxisAngle(Y, yaw).multiply(hq.setFromAxisAngle(X, -0.95)); I.cq.setFromAxisAngle(Y, yaw).multiply(hq.setFromAxisAngle(X, -1.12)); I.hq.setFromAxisAngle(Y, yaw).multiply(hq.setFromAxisAngle(X, -0.55));
      for (const k of SIDES) {
        const side2 = k === 'L' ? -1 : 1, arm = I['arm' + k], leg = I['leg' + k];
        arm.u.set(side2 * 0.30, -0.94, 0.05).normalize(); arm.f.set(side2 * -0.05, -0.95, -0.28).normalize(); arm.h.copy(arm.f).lerp(AHEAD, 0.35).normalize();
        leg.q.setFromAxisAngle(X, -1.25); leg.a.set(I.pelvis.x + side2 * D.hipW * 0.55, depth(this.box.foot, leg.q), I.pelvis.z + D.shin * 0.98); leg.pole.set(side2 * 0.12, -0.8, -0.6).normalize();
      }
      return;
    }
    I.pelvis.y = Math.max(G.pelvis.y, depth(this.box.pelvis, IDENT) * 0.9);
    I.pq.setFromAxisAngle(Y, yaw).multiply(hq.setFromAxisAngle(X, 0.34)); I.cq.setFromAxisAngle(Y, yaw - 0.30).multiply(hq.setFromAxisAngle(X, 0.10)); I.hq.setFromAxisAngle(Y, yaw * 0.5).multiply(hq.setFromAxisAngle(X, -0.10));
    q1.setFromAxisAngle(Y, this.fallYaw * 0.6);
    I.armR.u.set(0.40, -0.62, 0.68).normalize().applyQuaternion(q1); I.armR.f.set(0.15, -0.93, -0.34).normalize().applyQuaternion(q1); I.armR.h.copy(I.armR.f);
    I.armL.u.set(-0.24, -0.50, -0.83).normalize(); I.armL.f.set(0.10, 0.18, -0.98).normalize(); I.armL.h.copy(I.armL.f);
    I.legL.a.copy(lf); I.legL.q.copy(W.legL.q); I.legL.pole.set(-0.15, 0.9, -0.5).normalize();
    I.legR.a.set(I.pelvis.x + D.hipW * 0.65, 0, I.pelvis.z - 0.62 * L); I.legR.q.setFromAxisAngle(Y, -0.5).multiply(hq.setFromAxisAngle(X, 0.25)); I.legR.a.y = depth(this.box.foot, I.legR.q);
    I.legR.pole.set(0.40, 0.85, -0.35).normalize();
  }
}
