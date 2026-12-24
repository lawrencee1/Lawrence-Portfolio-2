// A boxer driven by keys, mouse or a script instead of a webcam. It works the way a person does:
// fists travel along paths in space, hips lead the shoulders, shoulders lead the arm, and the arm
// angles follow from where the fist is (two-bone reach). Output is an ordinary BodyPose.
import * as THREE from '../../vendor/three/three.bundle.min.js';
import { makePose } from '../pose.js';

const UPPER = 0.30, FORE = 0.27, REACH = UPPER + FORE, HALF_SHOULDER = 0.19;    // a human's, in metres
const L = 0, R = 1, TAU = Math.PI * 2;

/* ---------- authored punches ---------- */

// Fist positions are metres from the middle of the shoulder line: +x right, +y up, -z forward.
const GUARD = [[-0.11, -0.09, -0.33], [0.115, -0.08, -0.22]];      // ready, but not hiding: covering up is what Space is for
// Channels after the fist: 3 aim (leave the moving guard), 4 elbow (0 hangs, 1 raised), 5 hip yaw,
// 6 chest yaw (+ turns left), 7 pitch (- leans in), 8 roll (+ leans left), 9..11 hip offset x, y, z.
const CH = 12;
const G = null;
// ms, fist, aim, elbow, hip, chest, pitch, roll, x, y, z
const SHEETS = {
  straightL: { load: 45, hit: 118, free: 205, rows: [
    [0, G],
    [45, [-0.115, 0.105, -0.285], 0.5, 0.05, 0.06, 0.07, 0, 0, 0, -0.012, 0.012],
    [85, [-0.07, 0.10, -0.47], 1, 0.22, -0.15, -0.15, -0.01, 0, 0, -0.012, -0.03],
    [118, [-0.015, 0.085, -0.665], 1, 0.36, -0.20, -0.32, -0.03, -0.02, 0, -0.01, -0.07],
    [146, [-0.012, 0.082, -0.668], 1, 0.36, -0.20, -0.33, -0.03, -0.02, 0, -0.01, -0.07],
    [220, [-0.05, 0.11, -0.46], 0.8, 0.15, -0.10, -0.12, -0.01, 0, 0, -0.004, -0.03],
    [330, G]] },
  straightR: { load: 55, hit: 142, free: 245, rows: [
    [0, G],
    [55, [0.12, 0.09, -0.155], 0.5, 0.05, -0.08, -0.10, 0, 0, 0.01, -0.016, 0.015],
    [100, [0.10, 0.11, -0.37], 1, 0.22, 0.42, 0.36, -0.03, 0, 0, -0.018, -0.03],
    [142, [0.010, 0.090, -0.622], 1, 0.42, 0.62, 0.95, -0.08, 0.03, -0.02, -0.02, -0.10],
    [174, [0.006, 0.086, -0.626], 1, 0.42, 0.64, 0.98, -0.08, 0.03, -0.02, -0.02, -0.10],
    [262, [0.07, 0.11, -0.40], 0.8, 0.18, 0.32, 0.40, -0.03, 0.01, -0.01, -0.008, -0.04],
    [395, G]] },
  hookL: { load: 110, hit: 220, free: 325, rows: [
    [0, G],
    [110, [-0.30, 0.03, -0.20], 1, 0.72, 0.22, 0.34, -0.04, 0.09, -0.03, -0.045, 0.01],
    [172, [-0.33, 0.07, -0.37], 1, 1, -0.22, -0.10, -0.05, 0.04, -0.01, -0.03, -0.02],
    [220, [0.02, 0.08, -0.50], 1, 1, -0.42, -0.62, -0.04, -0.05, 0.02, -0.012, -0.05],
    [254, [0.14, 0.07, -0.44], 1, 0.95, -0.46, -0.75, -0.03, -0.06, 0.02, -0.01, -0.05],
    [345, [0.01, 0.09, -0.34], 0.7, 0.45, -0.18, -0.32, -0.01, -0.02, 0.01, 0, -0.02],
    [475, G]] },
  hookR: { load: 120, hit: 234, free: 345, rows: [
    [0, G],
    [120, [0.31, 0.02, -0.12], 1, 0.72, -0.16, -0.24, -0.04, -0.09, 0.03, -0.045, 0.02],
    [182, [0.36, 0.07, -0.31], 1, 1, 0.32, 0.25, -0.05, -0.02, 0.01, -0.03, -0.02],
    [234, [-0.02, 0.08, -0.50], 1, 1, 0.68, 0.98, -0.05, 0.06, -0.02, -0.014, -0.06],
    [268, [-0.14, 0.07, -0.42], 1, 0.95, 0.72, 1.10, -0.04, 0.07, -0.02, -0.01, -0.06],
    [368, [0.03, 0.09, -0.27], 0.7, 0.45, 0.30, 0.45, -0.01, 0.02, -0.01, 0, -0.02],
    [510, G]] },
  uppercutL: { load: 100, hit: 200, free: 315, rows: [
    [0, G],
    [100, [-0.17, -0.20, -0.20], 1, 0.10, 0.10, 0.16, -0.12, 0.16, -0.035, -0.095, 0.01],
    [154, [-0.11, -0.10, -0.40], 1, 0.10, -0.20, -0.12, -0.06, 0.07, -0.02, -0.055, -0.02],
    [200, [-0.01, 0.17, -0.46], 1, 0.30, -0.35, -0.42, 0.04, -0.03, 0.01, 0.018, -0.05],
    [232, [0.01, 0.29, -0.40], 1, 0.34, -0.36, -0.46, 0.06, -0.04, 0.01, 0.024, -0.05],
    [325, [-0.06, 0.16, -0.34], 0.7, 0.18, -0.16, -0.20, 0.02, -0.01, 0, 0.004, -0.02],
    [455, G]] },
  uppercutR: { load: 110, hit: 216, free: 335, rows: [
    [0, G],
    [110, [0.18, -0.24, -0.12], 1, 0.10, -0.12, -0.16, -0.12, -0.18, 0.035, -0.105, 0.02],
    [168, [0.12, -0.12, -0.36], 1, 0.10, 0.26, 0.28, -0.07, -0.07, 0.02, -0.06, -0.01],
    [216, [0.01, 0.17, -0.47], 1, 0.30, 0.60, 0.85, 0.04, 0.04, -0.01, 0.018, -0.06],
    [250, [0, 0.30, -0.40], 1, 0.34, 0.62, 0.90, 0.06, 0.05, -0.01, 0.024, -0.06],
    [350, [0.07, 0.16, -0.26], 0.7, 0.18, 0.28, 0.38, 0.02, 0.01, 0, 0.004, -0.02],
    [495, G]] },
};
// Straight to the body: the same punch from bent knees, aimed low.
for (const side of ['L', 'R']) {
  const s = SHEETS['straight' + side], dip = [0, 0.55, 0.9, 1, 1, 0.55, 0];
  SHEETS['body' + side] = { load: s.load, hit: s.hit + 16, free: s.free + 30, rows: s.rows.map(([ms, fist, ...c], i) => {
    if (!fist) return [ms * 1.12, G];
    c[4] -= 0.26 * dip[i]; c[7] -= 0.17 * dip[i];
    return [ms * 1.12, [fist[0], fist[1] - 0.17 * dip[i], fist[2] + 0.012 * dip[i]], ...c];
  }) };
}

/** Sheets become smooth curves that never overshoot a key and come to rest at every turning point. */
function compile({ load, hit, free, rows }, hand) {
  const n = rows.length, t = new Float64Array(n), v = new Float64Array(n * CH), m = new Float64Array(n * CH);
  rows.forEach(([ms, fist, ...c], i) => {
    t[i] = ms / 1000;
    if (!fist) return;
    for (let k = 0; k < 3; k++) v[i * CH + k] = fist[k] - GUARD[hand][k];
    for (let k = 3; k < CH; k++) v[i * CH + k] = c[k - 3];
  });
  for (let i = 1; i < n - 1; i++) for (let k = 0; k < CH; k++) {
    const h0 = t[i] - t[i - 1], h1 = t[i + 1] - t[i];
    const d0 = (v[i * CH + k] - v[(i - 1) * CH + k]) / h0, d1 = (v[(i + 1) * CH + k] - v[i * CH + k]) / h1;
    if (d0 * d1 > 0) { const w0 = 2 * h1 + h0, w1 = h1 + 2 * h0; m[i * CH + k] = (w0 + w1) / (w0 / d0 + w1 / d1); }
  }
  return { n, t, v, m, load: load / 1000, hit: hit / 1000, free: free / 1000, end: t[n - 1] };
}
const MOVES = [{}, {}];
for (const name in SHEETS) { const hand = name.endsWith('L') ? L : R; MOVES[hand][name.slice(0, -1)] = compile(SHEETS[name], hand); }

function evaluate(move, time, out) {
  const { n, t, v, m } = move;
  if (time >= move.end) { out.fill(0); return; }
  let i = 0; while (i < n - 2 && time >= t[i + 1]) i++;
  const h = t[i + 1] - t[i], s = (time - t[i]) / h, s2 = s * s, s3 = s2 * s;
  const a = 2 * s3 - 3 * s2 + 1, b = (s3 - 2 * s2 + s) * h, c = 1 - a, d = (s3 - s2) * h, p = i * CH, q = p + CH;
  for (let k = 0; k < CH; k++) out[k] = a * v[p + k] + b * m[p + k] + c * v[q + k] + d * m[q + k];
}

/* ---------- the boxer ---------- */

/** Critically damped follower: smooth from any state, stable at any step length. */
class Follow {
  constructor(rate, x = 0) { this.w = rate; this.x = x; this.v = 0; }
  step(target, dt) {
    const e = Math.exp(-this.w * dt), d = this.x - target, k = this.v + this.w * d;
    this.x = target + (d + k * dt) * e; this.v = (this.v - this.w * k * dt) * e;
    return this.x;
  }
}

class Hand {
  constructor(side) {
    this.side = side; this.move = null; this.kind = ''; this.t = 0; this.held = false; this.heldFor = 0; this.speed = 1; this.gain = 1;
    this.next = null; this.nextHeld = false; this.nextAge = 0; this.nextGain = 1;
    this.now = new Float64Array(CH); this.prev = new Float64Array(CH); this.vel = new Float64Array(CH);
    this.off = new Float64Array(CH); this.offV = new Float64Array(CH); this.age = 1;
  }
  begin(kind, held, gain, speed) {
    // Whatever the hand was doing fades out over about a tenth of a second under the new move.
    this.off.set(this.now); this.offV.set(this.vel); this.age = 0;
    this.kind = kind; this.move = MOVES[this.side][kind]; this.t = 0; this.held = held; this.heldFor = 0; this.gain = gain; this.speed = speed;
  }
  step(dt) {
    this.prev.set(this.now);
    if (this.move) {
      if (this.held) this.heldFor += dt;
      this.t += dt * this.speed;
      if (this.held && this.t > this.move.load) this.t = this.move.load;
      evaluate(this.move, this.t, this.now);
      if (this.gain !== 1) for (let k = 5; k < CH; k++) this.now[k] *= this.gain;
      if (this.t >= this.move.end) { this.move = null; this.kind = ''; }
    } else this.now.fill(0);
    if (this.age < 0.5) {
      this.age += dt;
      const w = 34, e = Math.exp(-w * this.age);
      for (let k = 0; k < CH; k++) this.now[k] += (this.off[k] + (this.offV[k] + w * this.off[k]) * this.age) * e;
    }
    if (dt > 1e-5) for (let k = 0; k < CH; k++) this.vel[k] = (this.now[k] - this.prev[k]) / dt;
  }
  get committed() { return this.move !== null && this.t < this.move.hit + 0.018; }
  get free() { return this.move === null || this.t >= this.move.free; }
}

const clamp = THREE.MathUtils.clamp;
const NAMES = { jab: 'straight', cross: 'straight', punch: 'straight', straight: 'straight', hook: 'hook', uppercut: 'uppercut', body: 'body' };
const HOLDS = { duck: 0.42, slipL: 0.34, slipR: 0.34, back: 0.4, block: 0.7, pump: 0.5, stepIn: 0.2, stepOut: 0.2, stepL: 0.2, stepR: 0.2 };

export class Boxer {
  constructor(seed = 7) {
    this.hands = [new Hand(L), new Hand(R)];
    this.input = { lean: 0, duck: 0, back: 0, block: false, pump: false, x: 0, z: 0 };   // x, z: -1..1 walking
    this.timed = Object.fromEntries(Object.keys(HOLDS).map((k) => [k, 0]));
    this.lean = new Follow(17); this.duck = new Follow(15); this.back = new Follow(14); this.block = new Follow(24);
    this.pump = new Follow(16); this.vx = new Follow(18); this.vz = new Follow(18); this.energy = new Follow(2.5);
    this.x = 0; this.z = 0; this.stride = 0; this.time = 0; this.pumpPhase = 0; this.pumpLeft = 0; this.pumpRate = 2; this.pumpRest = 0;
    this.seed = seed;
    this.fists = [new THREE.Vector3(), new THREE.Vector3()];
    this.shoulder = new THREE.Vector3(); this.n = new THREE.Vector3(); this.pole = new THREE.Vector3(); this.headAt = new THREE.Vector3();
    this.euler = new THREE.Euler(0, 0, 0, 'ZXY');            // twist about the spine first, then lean
    this.rest = makePose(); this.out = makePose();
    this.step(0);
  }
  random() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }

  /** kind: straight | hook | uppercut | body. held: wait, loaded, until release(hand). */
  punch(kind, hand, held = false, gain = 1) {
    const h = this.hands[hand];
    if (h.free && !this.hands[1 - hand].committed) this.#go(h, kind, held, gain);
    else { h.next = kind; h.nextHeld = held; h.nextAge = 0; h.nextGain = gain; }
  }
  #go(h, kind, held, gain) { h.next = null; h.begin(kind, held, gain, 0.97 + 0.07 * this.random()); }
  release(hand) { const h = this.hands[hand]; h.held = false; h.nextHeld = false; }
  pumpOnce() { this.pumpLeft = Math.min(Math.floor(this.pumpLeft) + 1, 3); }

  /** One named action, as used by scripts: 'jabL', 'crossR', 'hookL', 'uppercutR', 'bodyR', 'duck', 'slipL', ... */
  act(name, ms, power = 1) {
    const m = /^(jab|cross|punch|straight|hook|uppercut|body)([LR])$/.exec(name);
    if (m) this.punch(NAMES[m[1]], m[2] === 'L' ? L : R, false, power);
    else if (name === 'leanBack') this.timed.back = (ms ?? 400) / 1000;
    else if (name in HOLDS) this.timed[name] = ms != null ? ms / 1000 : HOLDS[name];
    else console.warn('[boxer] unknown move:', name);
  }

  step(dt) {
    const i = this.input, d = this.timed, hands = this.hands;
    this.time += dt;
    for (const k in d) if (d[k] > 0) d[k] -= dt;

    for (const h of hands) if (h.next) {
      if (h.free && !hands[1 - h.side].committed) this.#go(h, h.next, h.nextHeld, h.nextGain);
      else if ((h.nextAge += dt) > 0.32 && !h.nextHeld) h.next = null;
    }
    hands[L].step(dt); hands[R].step(dt);

    const lean = clamp(i.lean + (d.slipR > 0 ? 1 : 0) - (d.slipL > 0 ? 1 : 0), -1, 1);
    this.lean.step(lean, dt);
    this.duck.step(d.duck > 0 ? 1 : i.duck, dt); this.back.step(d.back > 0 ? 1 : i.back, dt); this.block.step(i.block || d.block > 0 ? 1 : 0, dt);

    // Overhead pumps run whole strokes, faster the harder the player mashes.
    if (i.pump || d.pump > 0) this.pumpLeft = Math.max(this.pumpLeft, 1 - (this.pumpPhase % 1));
    this.pumpRate += ((this.pumpLeft > 1.05 ? 3.3 : 2.2) - this.pumpRate) * Math.min(1, dt * 10);
    if (this.pumpLeft > 0) {
      const go = Math.min(this.pumpLeft, this.pumpRate * dt);
      this.pumpPhase += go; this.pumpLeft -= go; this.pumpRest = 0.22;
      if (this.pumpLeft < 1e-6) { this.pumpLeft = 0; this.pumpPhase = Math.round(this.pumpPhase) % 1000; }
    } else this.pumpRest -= dt;
    this.pump.step(this.pumpLeft > 0 || this.pumpRest > 0 ? 1 : 0, dt);

    // Footwork: short of the edge of the space the steps get smaller.
    const mx = clamp(i.x + (d.stepR > 0 ? 1 : 0) - (d.stepL > 0 ? 1 : 0), -1, 1), mz = clamp(i.z + (d.stepOut > 0 ? 1 : 0) - (d.stepIn > 0 ? 1 : 0), -1, 1);
    const room = (p, m, lo, hi) => clamp((m > 0 ? hi - p : p - lo) / 0.12, 0, 1);
    this.x += this.vx.step(mx * 0.95 * room(this.x, mx, -0.5, 0.5), dt) * dt;
    this.z += this.vz.step(mz * 0.95 * room(this.z, mz, -0.5, 0.45), dt) * dt;
    this.stride += Math.hypot(this.vx.x, this.vz.x) * dt / 0.26;
    this.energy.step(hands[L].move || hands[R].move || mx || mz ? 1 : 0, dt);
    this.#compose();
  }

  #compose() {
    const o = this.out, a = this.hands[L].now, b = this.hands[R].now, T = this.time;
    const lean = this.lean.x, duck = this.duck.x, back = this.back.x, blk = clamp(this.block.x, 0, 1), up = clamp(this.pump.x, 0, 1);
    const live = 1 + 0.5 * this.energy.x, busy = Math.max(a[3], b[3], 0), still = 1 - 0.75 * Math.min(busy, 1);
    const beat = T * TAU * 1.62, breath = Math.sin(T * TAU * 0.27), stride = Math.sin(this.stride * Math.PI);
    const moving = Math.min(1, Math.hypot(this.vx.x, this.vz.x) / 0.6);

    const loose = 1 - 0.6 * blk, square = Math.max(blk * 0.65, up);
    let hip = -0.32 * (1 - square) + a[5] + b[5] - 0.10 * lean, chest = -0.42 * (1 - square) + a[6] + b[6] - 0.26 * lean;
    chest += 0.028 * Math.sin(beat * 0.5 + 0.6) * still * loose; hip += 0.02 * Math.sin(beat * 0.5) * still;
    chest = chest > 0.75 ? 0.75 + 0.3 * Math.tanh((chest - 0.75) / 0.3) : chest < -1.1 ? -1.1 + 0.3 * Math.tanh((chest + 1.1) / 0.3) : chest;
    const pitch = -0.07 + a[7] + b[7] - 0.36 * duck + 0.33 * back - 0.09 * blk + 0.10 * up + 0.012 * breath;
    const roll = a[8] + b[8] - 0.36 * lean + 0.018 * Math.sin(beat * 0.5) * still;

    const e = this.euler;
    o.torso.setFromEuler(e.set(pitch, chest, roll));
    o.pelvis.setFromEuler(e.set(pitch * 0.32, hip, roll * 0.3));
    o.head.setFromEuler(e.set(-0.07 + pitch * 0.38 + 0.22 * up - 0.05 * blk, chest * 0.13 - 0.05 * lean, roll * 0.5));

    const bounce = (0.5 - 0.5 * Math.cos(beat)) * 0.017 * live * still * loose * (1 - moving);
    const lift = 0.5 - 0.5 * Math.cos(this.pumpPhase * TAU);
    const low = bounce - 0.012 - 0.30 * duck - 0.05 * lean * lean - 0.035 * blk + a[10] + b[10] + 0.022 * moving * stride * stride + 0.02 * up * lift;
    o.root.set(
      this.x + 0.085 * lean + a[9] + b[9] + 0.012 * Math.sin(beat * 0.25) * still,
      low < -0.32 ? -0.32 + 0.1 * Math.tanh((low + 0.32) / 0.1) : low,        // knees only bend so far
      this.z + 0.05 * duck + 0.12 * back + a[11] + b[11]);

    // The guard is carried by the head, so it stays in place through slips and ducks.
    const head = this.headAt.set(0, 0.10, 0).applyQuaternion(o.torso), hq = this.n.set(0, 0.12, -0.02).applyQuaternion(o.head);
    head.add(hq); head.y -= 0.22; head.z += 0.02;
    for (let k = 0; k < 2; k++) {
      const s = k ? 1 : -1, g = GUARD[k], c = k ? b : a, other = Math.min(Math.max((k ? a : b)[3], 0), 1), f = this.fists[k];
      const aim = clamp(c[3], 0, 1), roam = (1 - blk) * (1 - up) * (1 - aim);
      const wob = T * (k ? 5.1 : 4.3) + k * 2;
      // guard, with small idle circles; the free hand pulls in tight while the other one punches
      f.set(g[0] + head.x - s * 0.018 * other, g[1] + head.y + 0.03 * other, g[2] + head.z + 0.035 * other * (1 - k));
      f.x += (0.007 * Math.sin(wob) - 0.004 * this.lean.v) * roam;
      f.y += (0.009 * Math.sin(wob * 0.73 + 1) - bounce * 0.9 + 0.006 * breath) * roam; f.z += 0.011 * Math.cos(wob * 0.9) * roam;
      // tight block: forearms upright in front of the face
      const hold = blk * (1 - aim);
      f.x += (s * 0.072 + head.x - f.x) * hold; f.y += (0.185 + head.y - f.y) * hold; f.z += (-0.235 + head.z - f.z) * hold;
      // overhead pump
      f.x += (s * (0.235 - 0.05 * lift) - f.x) * up; f.y += (0.10 + 0.44 * lift - f.y) * up; f.z += (-0.17 + 0.09 * lift - f.z) * up;
      // the punch itself
      f.x += (g[0] - f.x) * aim + c[0]; f.y += (g[1] - f.y) * aim + c[1]; f.z += (g[2] - f.z) * aim + c[2];
      const elbow = clamp(0.12 + c[4] - 0.10 * hold + 0.02 * Math.sin(wob * 0.6), 0, 1.05) * (1 - up) + 0.72 * up;
      this.#reach(k ? o.armR : o.armL, s, f, elbow, o.torso, aim);
    }
    o.conf = 1;
  }

  /** Two-bone reach from the shoulder to the fist, elbow swung toward a pole direction. */
  #reach(arm, s, fist, elbow, torso, aim) {
    const sh = this.shoulder.set(s * HALF_SHOULDER, 0, 0).applyQuaternion(torso), n = this.n.copy(fist).sub(sh), pole = this.pole;
    let d = n.length();
    n.divideScalar(d || 1);
    const soft = 0.94 * REACH, max = 0.992 * REACH;
    if (d > soft) d = soft + (max - soft) * Math.tanh((d - soft) / (max - soft));   // never locks the elbow straight
    if (d < 0.17) d = 0.13 + 0.04 * Math.exp((d - 0.17) / 0.04);
    pole.set(s * (0.30 + 0.72 * elbow), -1 + 1.14 * elbow, 0.12 + 0.16 * elbow);
    pole.addScaledVector(n, -pole.dot(n)).normalize();
    const cos = clamp((UPPER * UPPER + d * d - FORE * FORE) / (2 * UPPER * d), -1, 1), sin = Math.sqrt(1 - cos * cos);
    arm.u.copy(n).multiplyScalar(cos).addScaledVector(pole, sin).normalize();
    arm.f.copy(n).multiplyScalar(d).addScaledVector(arm.u, -UPPER).normalize();
    // Knuckles tip forward a little in the guard and line up with the forearm in a punch.
    const tip = 0.30 * (1 - aim);
    arm.h.copy(arm.f); arm.h.x -= s * tip * 0.35; arm.h.z -= tip; arm.h.normalize();
    arm.conf = 1;
  }

  write(out, now) {
    const o = this.out, r = this.rest;
    out.t = now; out.conf = 1; out.root.copy(o.root); out.pelvis.copy(o.pelvis); out.torso.copy(o.torso); out.head.copy(o.head);
    out.armL.u.copy(o.armL.u); out.armL.f.copy(o.armL.f); out.armL.h.copy(o.armL.h); out.armL.conf = 1;
    out.armR.u.copy(o.armR.u); out.armR.f.copy(o.armR.f); out.armR.h.copy(o.armR.h); out.armR.conf = 1;
    out.legL.u.copy(r.legL.u); out.legL.f.copy(r.legL.f); out.legL.conf = 0;       // conf 0: the robot does its own footwork
    out.legR.u.copy(r.legR.u); out.legR.f.copy(r.legR.f); out.legR.conf = 0;
    return out;
  }
}

/* ---------- sources: same sample(now, out) as the webcam solver ---------- */

/** Call update(dt) every frame for your own clock (slow motion, pause), or only sample(now, out) and time follows `now`. */
class Source {
  #last = -1; #fed = false;
  constructor(seed) { this.boxer = new Boxer(seed); }
  feed() {}
  #advance(dt) { dt = clamp(dt, 0, 0.1); this.feed(dt); this.boxer.step(dt); }
  update(dt) { this.#fed = true; this.#advance(dt); }
  sample(now, out) {
    if (!this.#fed && this.#last >= 0) this.#advance((now - this.#last) / 1000);
    this.#last = now; this.#fed = false;
    return this.boxer.write(out, now);
  }
}

/** Shown by the menus, so the text always matches what the keys do. */
export const CONTROLS = [
  ['Mouse', 'Lean left and right. Low on the screen ducks, high leans back.'],
  ['Click', 'Left and right punch. Hold, then let go for a hook. With Shift, an uppercut.'],
  ['J K', 'Left and right punch'], ['N M', 'Left and right hook'], ['U I', 'Left and right uppercut'],
  ['Space', 'Block'], ['Arrow keys', 'Slip left and right, duck, lean back'],
  ['W A S D', 'Step in, left, out, right'], ['R', 'Pump both fists to get back up'],
];
const PUNCH_KEYS = { KeyJ: ['straight', L], KeyK: ['straight', R], KeyU: ['uppercut', L], KeyI: ['uppercut', R], KeyN: ['hook', L], KeyM: ['hook', R] };
const HOLD_KEYS = new Set(['KeyA', 'KeyD', 'KeyW', 'KeyS', 'Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyR']);
const HOOK_AFTER = 0.17, HOLD_LIMIT = 0.9, TAP_STEP = 0.13;

export class VirtualSource extends Source {
  /** While true (the player is on the deck) every punch input pumps both fists overhead instead. */
  down = false;
  #enabled = true; #keys = new Set(); #tap = { KeyA: 0, KeyD: 0, KeyW: 0, KeyS: 0 }; #mx = 0; #my = 0; #rect = null; #off = new AbortController();

  constructor(el = document.body) {
    super();
    this.el = el;
    const on = (target, type, fn, extra) => target.addEventListener(type, fn, { signal: this.#off.signal, ...extra });
    on(window, 'keydown', this.#keydown); on(window, 'keyup', (e) => this.#keys.delete(e.code));
    on(window, 'blur', this.#letGo); on(window, 'resize', () => { this.#rect = null; });
    on(window, 'mousemove', (e) => this.#aim(e.clientX, e.clientY));
    on(document.documentElement, 'mouseleave', () => { this.#mx = this.#my = 0; });
    on(el, 'mousedown', (e) => { if (e.button !== 1 && !this.#onUi(e)) this.#press(e.button === 2 ? R : L, e.shiftKey); });
    on(window, 'mouseup', (e) => { if (e.button !== 1) this.#release(e.button === 2 ? R : L); });
    on(el, 'contextmenu', (e) => { if (this.#enabled && !this.#onUi(e)) e.preventDefault(); });
    // Touch: the left half of the screen is the left hand, sliding a finger down ducks.
    const touches = new Map();
    on(el, 'touchstart', (e) => {
      if (!this.#enabled || this.#onUi(e)) return;
      e.preventDefault();
      for (const t of e.changedTouches) { const hand = t.clientX < innerWidth / 2 ? L : R; touches.set(t.identifier, { hand, y: t.clientY }); this.#press(hand, false); }
    }, { passive: false });
    on(el, 'touchmove', (e) => { for (const t of e.changedTouches) { const s = touches.get(t.identifier); if (s) this.#my = clamp((t.clientY - s.y) / 90, -1, 1); } }, { passive: true });
    for (const type of ['touchend', 'touchcancel']) on(window, type, (e) => { for (const t of e.changedTouches) { const s = touches.get(t.identifier); if (s) { this.#release(s.hand); touches.delete(t.identifier); this.#my = 0; } } });
  }

  get enabled() { return this.#enabled; }
  /** Turn off while a menu is open: keys and clicks then behave normally. */
  set enabled(v) { this.#enabled = v; if (!v) this.#letGo(); }

  #onUi(e) { return !!e.target?.closest?.('button,a,input,select,textarea,label,summary,dialog,[data-ui]'); }
  #letGo = () => { this.#keys.clear(); this.#mx = this.#my = 0; this.boxer.release(L); this.boxer.release(R); };
  #aim(x, y) {
    const r = this.#rect ??= this.el.getBoundingClientRect();
    const x0 = Math.max(r.left, 0), y0 = Math.max(r.top, 0), w = Math.min(r.right, innerWidth) - x0, h = Math.min(r.bottom, innerHeight) - y0;   // the visible part
    this.#mx = clamp(((x - x0) / (w > 0 ? w : 1)) * 2 - 1, -1, 1); this.#my = clamp(((y - y0) / (h > 0 ? h : 1)) * 2 - 1, -1, 1);
  }
  #press(hand, shift) {
    if (!this.#enabled) return;
    if (this.down) this.boxer.pumpOnce(); else this.boxer.punch(shift ? 'uppercut' : 'straight', hand, true);
  }
  #release(hand) { this.boxer.release(hand); }

  #keydown = (e) => {
    if (!this.#enabled || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName)) return;
    const p = PUNCH_KEYS[e.code];
    if (!p && !HOLD_KEYS.has(e.code)) return;
    e.preventDefault();
    if (e.repeat) return;
    if (p) { if (this.down) this.boxer.pumpOnce(); else this.boxer.punch(p[0], p[1]); return; }
    this.#keys.add(e.code);
    if (e.code === 'KeyR') this.boxer.pumpOnce();
    if (e.code in this.#tap) this.#tap[e.code] = TAP_STEP;      // even a quick tap is a whole step
  };

  feed(dt) {
    const k = this.#keys, i = this.boxer.input, tap = this.#tap, on = (c) => (k.has(c) || tap[c] > 0 ? 1 : 0);
    const curve = (v, dead) => { const a = Math.max(0, (Math.abs(v) - dead) / (1 - dead)); return Math.sign(v) * Math.min(1, a * 1.35); };
    const side = (k.has('ArrowRight') ? 1 : 0) - (k.has('ArrowLeft') ? 1 : 0), tall = curve(this.#my, 0.3);
    i.lean = clamp(side + (side ? 0.2 : 0.9) * curve(this.#mx, 0.1), -1, 1);
    i.duck = k.has('ArrowDown') ? 1 : Math.max(0, tall); i.back = k.has('ArrowUp') ? 1 : Math.max(0, -tall) * 0.8;
    i.block = k.has('Space') && !this.down; i.pump = k.has('KeyR');
    i.x = on('KeyD') - on('KeyA'); i.z = on('KeyS') - on('KeyW');
    for (const c in tap) if (tap[c] > 0) tap[c] -= dt;
    // A click that turns into a hold becomes a loaded hook.
    for (const h of this.boxer.hands) if (h.held) {
      if (h.kind === 'straight' && h.heldFor > HOOK_AFTER) { const f = h.heldFor; h.begin('hook', true, 1, 1); h.heldFor = f; }
      if (h.kind === 'hook') h.gain = 1 + 0.18 * clamp((h.heldFor - 0.25) / 0.5, 0, 1);
      if (h.heldFor > HOLD_LIMIT) h.held = false;
    }
  }

  dispose() { this.#off.abort(); }
}

/** Plays [{at: ms, do: 'jabL', ms?, power?}, ...] in a loop. For demos, tests and the title screen. */
export class ScriptedSource extends Source {
  #at = 0; #i = 0;
  constructor(script, { loop = true, gap = 700, seed = 7 } = {}) {
    super(seed);
    this.script = [...script].sort((a, b) => a.at - b.at); this.loop = loop; this.done = false;
    const last = this.script.at(-1);
    this.length = last ? last.at + (last.ms ?? 500) + gap : 1000;
  }
  feed(dt) {
    this.#at += dt * 1000;
    for (;;) {
      while (this.#i < this.script.length && this.script[this.#i].at <= this.#at) { const s = this.script[this.#i++]; this.boxer.act(s.do, s.ms, s.power); }
      if (this.#at < this.length) return;
      if (!this.loop) { this.done = true; return; }
      this.#at -= this.length; this.#i = 0;
    }
  }
}

/** Half a minute of shadow boxing for the title screen. */
export const ATTRACT_SCRIPT = [
  { at: 1200, do: 'jabL' }, { at: 1900, do: 'jabL' }, { at: 2160, do: 'crossR' }, { at: 3100, do: 'slipR', ms: 380 }, { at: 3420, do: 'hookL' },
  { at: 4500, do: 'stepL', ms: 260 }, { at: 5200, do: 'jabL' }, { at: 5420, do: 'jabL' }, { at: 5700, do: 'bodyR' }, { at: 6250, do: 'hookL' },
  { at: 7500, do: 'block', ms: 800 }, { at: 8350, do: 'uppercutR' }, { at: 8720, do: 'hookL' }, { at: 9100, do: 'crossR' },
  { at: 10400, do: 'stepR', ms: 260 }, { at: 11000, do: 'duck', ms: 420 }, { at: 11380, do: 'uppercutL' }, { at: 11760, do: 'crossR' },
  { at: 13000, do: 'slipL', ms: 330 }, { at: 13380, do: 'slipR', ms: 330 }, { at: 13700, do: 'hookL' }, { at: 14060, do: 'crossR' },
  { at: 15400, do: 'stepIn', ms: 220 }, { at: 15700, do: 'jabL' }, { at: 15960, do: 'crossR' }, { at: 16300, do: 'hookL' }, { at: 16700, do: 'hookR' },
  { at: 17500, do: 'stepOut', ms: 220 }, { at: 18600, do: 'leanBack', ms: 380 }, { at: 19000, do: 'crossR' }, { at: 20400, do: 'pump', ms: 1300 },
];
