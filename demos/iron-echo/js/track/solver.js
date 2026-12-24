// MediaPipe landmarks to BodyPose.
//
// Working space ("level" space): metres, origin at the camera, x = image right, y = down, z = away,
// turned so that gravity is exactly +y. Facing frame = (-x, -y, z).
//
// Two sources are fused for every joint:
//  - the picture: a joint lies on a known ray from the camera, and a bone of known length can only end
//    where a sphere cuts that ray. Exact when a limb points at the camera, useless when it lies flat.
//  - the model's own metric guess ("world" landmarks): fair when a limb lies flat, poor when it is
//    foreshortened. It is drawn relative to the line of sight, not to the camera's axis or to gravity.
import { makePose } from '../pose.js';
import { Track, Clock, smooth } from './filter.js';
import { Lift } from './lift.js';

const NOSE = 0, EAR = 7, SH = 11, EL = 13, WR = 15, PINKY = 17, INDEX = 19, HIP = 23, KNEE = 25, ANKLE = 27;
const N = 33, ROOT = 33, L = 0, R = 1;
const FOCAL = 1.25;            // focal length in picture heights: a typical webcam, about 71 degrees wide
const LEVEL = 0.05;            // a webcam usually looks up a little
const WIDE_LEAN = -0.28;       // with both arms out sideways the model draws an upright person leaning far at the camera ...
const STANCE = -0.33;          // turn of the shoulders in a usual guard, left fist in front
const GUARD_LEAN = -0.09;      // ... but in a guard it is honest, and a boxer leans forward about 5 degrees
const LOW = 0.035;            // the shoulder landmark sits on top of the shoulder, the arm turns in a joint this far below
const RAD = Math.PI / 180;

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const mix = (a, b, k) => a + (b - a) * k;
const norm = (x, y, z) => Math.sqrt(x * x + y * y + z * z);   // Math.hypot with three numbers leaves garbage behind
const pull = (dt, tau) => 1 - Math.exp(-dt / tau);   // share of the way covered in dt
/** Seen flat a bone cannot look longer than it is, so a longer look means the length was too short. */
const grow = (now, len, k) => (now > len * 1.02 && now < len * 1.35 ? (now - len) * k : 0);

// ---------------------------------------------------------------- small geometry on flat arrays

/**
 * How much farther than its parent (px,py,pz) is the child on the ray (a,b,1)?
 * Most likely depth given: bone length len (+-sLen), the model's guess qw (+-sw), the last answer qp (+-sp).
 * back > 0 makes answers behind the parent less likely.
 */
function boneDepth(px, py, pz, a, b, len, sLen, qw, sw, qp, sp, back) {
  const A = a * a + b * b + 1, cx = pz * a - px, cy = pz * b - py;
  const B = a * cx + b * cy, C = cx * cx + cy * cy;
  const disc = B * B - A * (C - len * len), root = disc > 0 ? Math.sqrt(disc) : 0;
  const wl = 1 / (sLen * sLen), ww = 1 / (sw * sw), wp = 1 / (sp * sp);
  let best = 0, least = Infinity;
  for (let side = -1; side <= 1; side += 2) {
    let q = (-B + side * root) / A, d = 0;
    for (let i = 0; i < 5; i++) {
      d = Math.sqrt(Math.max(1e-8, A * q * q + 2 * B * q + C));
      const slope = (A * q + B) / d;
      q -= ((d - len) * slope * wl + (q - qw) * ww + (q - qp) * wp) / (slope * slope * wl + ww + wp);
    }
    d = Math.sqrt(Math.max(1e-8, A * q * q + 2 * B * q + C));
    const cost = (d - len) ** 2 * wl + (q - qw) ** 2 * ww + (q - qp) ** 2 * wp + back * Math.max(0, q) * 10;
    if (cost < least) { least = cost; best = q; }
  }
  return best;
}

/**
 * The same question for an arm, where the model's depth is a hint at best. The picture and the bone length
 * decide, a guess q0 (+-s0) only leans on the answer: far from it the pull fades instead of growing.
 * Of the two places on the ray, one nearer and one farther than the parent, those behind `wall` lose.
 */
function settle(px, py, pz, a, b, len, sLen, q0, s0, qp, sp, wall) {
  const A = a * a + b * b + 1, cx = pz * a - px, cy = pz * b - py;
  const B = a * cx + b * cy, C = cx * cx + cy * cy;
  const disc = B * B - A * (C - len * len), root = disc > 0 ? Math.sqrt(disc) : 0;
  const wl = 1 / (sLen * sLen), wp = 1 / (sp * sp), s2 = s0 * s0;
  let best = 0, least = Infinity, held = 0; fresh.cost = Infinity;
  for (let start = 0; start < 3; start++) {
    let q = start === 2 ? q0 : (-B + (start ? root : -root)) / A, d = 0;
    for (let i = 0; i < 7; i++) {
      d = Math.sqrt(Math.max(1e-8, A * q * q + 2 * B * q + C));
      const slope = (A * q + B) / d, w0 = 2 / (s2 + (q - q0) ** 2), ww = q > wall ? WALL : 0;
      q -= clamp(((d - len) * slope * wl + (q - q0) * w0 + (q - qp) * wp + (q - wall) * ww) / (slope * slope * wl + w0 + wp + ww), -0.1, 0.1);
    }
    d = Math.sqrt(Math.max(1e-8, A * q * q + 2 * B * q + C));
    const now = (d - len) ** 2 * wl + 2 * Math.log(1 + (q - q0) ** 2 / s2) + Math.max(0, q - wall) ** 2 * WALL, cost = now + (q - qp) ** 2 * wp;
    if (cost < least) { least = cost; best = q; held = now; }
  }
  // the best answer if the last one is forgotten
  for (let start = 0; start < 3; start++) {
    let q = start === 2 ? q0 : (-B + (start ? root : -root)) / A;
    q = Math.min(q, wall);
    const now = (Math.sqrt(Math.max(1e-8, A * q * q + 2 * B * q + C)) - len) ** 2 * wl + 2 * Math.log(1 + (q - q0) ** 2 / s2);
    if (now < fresh.cost) { fresh.cost = now; fresh.q = q; }
  }
  fresh.gain = held - fresh.cost;
  return best;
}
const fresh = { q: 0, cost: 0, gain: 0 };
const WALL = 1 / (0.03 * 0.03);

/**
 * The same child one frame later: its ray moved, the bone did not stretch. Returns the depth offset that
 * keeps the length at d, starting from the last offset q. This turns precise movement in the picture into
 * depth, so the noisy depth guess can be averaged hard without making punches late.
 */
function glide(px, py, pz, a, b, q, d) {
  for (let i = 0; i < 2; i++) {
    const x = a * (pz + q) - px, y = b * (pz + q) - py, len = norm(x, y, q) || 1e-3;
    const slope = (x * a + y * b + q) / len, s = (slope < 0 ? -1 : 1) * Math.max(Math.abs(slope), 0.3);
    q -= clamp((len - d) / s, -0.12, 0.12);
  }
  return q;
}

/** The same angles from the parts of the axes that matter: heights of X and Y, and all of Z. */
function angles(xy, yy, zx, zy, zz, out) {
  out[0] = Math.atan2(zx, zz); out[1] = Math.asin(clamp(-zy, -1, 1)); out[2] = Math.atan2(xy, yy);
  return out;
}

/** Turn, nod and tilt (YXZ order) of the axes with this up and roughly this "own right", in the facing frame. */
function upright(ux, uy, uz, rx, ry, rz, out) {
  let l = norm(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l;
  const d = rx * ux + ry * uy + rz * uz; rx -= ux * d; ry -= uy * d; rz -= uz * d;
  l = norm(rx, ry, rz);
  if (l < 1e-4) { rx = 1; ry = 0; rz = 0; } else { rx /= l; ry /= l; rz /= l; }
  return angles(ry, uy, ry * uz - rz * uy, rz * ux - rx * uz, rx * uy - ry * ux, out);
}

const median = (list, n) => { const s = Array.from(list.subarray(0, n)).sort((a, b) => a - b); return s[n >> 1]; };

// ---------------------------------------------------------------- tuning

const ELBOW = { noise: 0.055, rest: 0.1, open: [1.7, 9], gate: [0.81, 2.1], reach: 0.98, rise: 0, surge: 0.0023, brake: 1.6, settle: 0.12, blend: 0.009 };
const FIST = { unit: false, noise: 0.018, rest: 0.351, open: [3.47, 7.24], gate: [0.438, 0.644], reach: 0.107, rise: 0.0908, surge: 0.00736, brake: 2.58, settle: 0.206, blend: 0.0143 };
// The network also says where the fist will be 40 and 80 ms on. Less than `calm` arm lengths is not a movement.
const LEAD = { calm: 0.0708, sure: 0.132, turn: [0.0236, 0.102], gain: 1.03, more: 0.167, big: [0.119, 0.315], yaw: 1.02, yawLed: 0.899, back: [0.0734, 0.9], home: [-0.123, 0.424], carry: 0.396 };
const HAND = { unit: false, noise: 0.25, rest: 0.9, open: [1.8, 4.5], gate: [2, 6], reach: 0.2, blend: 0.03 };
const T_YAW = { unit: false, noise: 0.00967, rest: 0.094, open: [1.98, 1.07], gate: [0.114, 0.671], reach: 1.19, rise: 1.16, surge: 0.024, brake: 1.19, settle: 0.226, blend: 0.019 };
const T_PITCH = { unit: false, noise: 0.012, rest: 0.12, open: [1.7, 2.5], gate: [0.28, 1.4], reach: 0.32, rise: 0.36, surge: 0.017, brake: 2.1, settle: 0.026, blend: 0.03 };
const T_ROLL = { unit: false, noise: 0.003, rest: 0.78, open: [1.3, 2.9], gate: [0.44, 0.57], reach: 0.18, rise: 0.38, surge: 0.015, brake: 1.1, settle: 0.12, blend: 0.03 };
const H_YAW = { unit: false, noise: 0.026, rest: 0.85, open: [2.4, 4], gate: [0.96, 1.2], reach: 0.1, rise: 0, surge: 0.0002, brake: 1.4, settle: 0.02, blend: 0.011 };
const H_PITCH = { unit: false, noise: 0.01, rest: 0.78, open: [1.9, 5.7], gate: [1.5, 3.8], reach: 0.39, rise: 0, surge: 0, brake: 0.7, settle: 0.089, blend: 0.03 };
const H_ROLL = { unit: false, noise: 0.024, rest: 0.62, open: [1.5, 2.5], gate: [1.5, 3.9], reach: 0.05, rise: 0.031, surge: 0, brake: 1.1, settle: 0.052, blend: 0.03 };
const HIPS = { unit: false, noise: 0.044, rest: 0.54, open: [2.1, 4.3], gate: [0.95, 1.5], reach: 0.12, rise: 0, surge: 0.0001, brake: 2.5, settle: 0.12, blend: 0.016 };
const ROOT_X = { unit: false, noise: 0.004, rest: 0.83, open: [1.1, 2.5], gate: [0.02, 0.1], reach: 0.2, rise: 0, surge: 0.0064, brake: 1.2, settle: 0.03, blend: 0.03 };
const ROOT_Y = { unit: false, noise: 0.002, rest: 0.1, open: [2.1, 2.8], gate: [0.12, 0.16], reach: 0.2, rise: 0, surge: 0.019, brake: 2.5, settle: 0.088, blend: 0.029 };
const DEPTH = { unit: false, noise: 0.022, rest: 0.13, open: [1.5, 2.5], gate: [0.21, 1], reach: 0.13, rise: 0.51, surge: 0.0019, brake: 0.93, settle: 0.088, blend: 0.023 };
const LEG = { noise: 0.08, rest: 0.35, open: [1.8, 4.5], gate: [0.6, 1.8], reach: 0.35, blend: 0.02 };
// How depth is settled, in metres (per camera frame where it is a movement)
const FUSE = {
  bones: 0.5,                              // the fist is half where the picture has it and half where the two bones, each at its own length, put it
  hum: 0.0031,                             // usual shiver of a joint at rest, the scale for the movements below
  upper: 0.024, fore: 0.022,               // trust in the bone lengths as seen in the picture
  guess: 0.05, apart: 2,                   // trust in the model's slope of the upper arm
  flat: 0.06,                              // how flat a forearm usually lies
  fist: 0.2, lower: 0.6, clear: 0.11,      // a guarding fist from the shoulder line: usually, more when held low, at least
  ahead: 0.04, rise: [0.04, 0.1],          // how far an elbow comes up out of the guard in a punch, seen this long ahead
  unsure: [0.025, 0.08],                   // the same while the guard is not measured yet
  lift: [0.03, 0.07],                      // a forearm that looks short is only a punch if the elbow came up too: otherwise it is a shaky picture
  run: [0.03, 0.23],                       // how far (m) the reach may be predicted beyond the last picture: at rest, in a proven punch
  home: [0.04, 0.12],                      // how close to the calibrated guard counts as being in it
  short: [0.2, 0.42],                      // a forearm that would have to point this much farther away than in guard points at the camera instead
  still: 0.006,                           // how much depth may change while the picture is still ...
  free: 5.1, dead: 0.011, linger: 0.033,   // ... and how much more per metre of movement beyond `dead`
  follow: [0.011, 0.017],                  // movement from which depth is carried along by the picture (see glide)
  wake: [0.0094, 0.013],                   // movement that opens the arm filters
  trunk: [0.025, 20],                      // still and free for the lean of the trunk
};
// the turn of the shoulders (see _yaw): rad, m
const TURN = { seen: 0.5, fool: 0.4, look: 0.1, thick: 0.25, width: 0.065, carry: 1.3, free: 0.2 };
export const TUNING = { FUSE, TURN, ELBOW, FIST, LEAD, HAND, T_YAW, T_PITCH, T_ROLL, H_YAW, H_PITCH, H_ROLL, HIPS, ROOT_X, ROOT_Y, DEPTH, LEG };

const HINT = {
  none: 'Step into view of the camera',
  elbows: 'Step back so I can see your elbows',
  hands: 'Step back so both hands fit in the picture',
  dark: 'More light on you would help',
  far: 'Come a little closer',
  side: 'Move to the middle of the picture',
  wide: 'Hold both arms straight out to your sides',
  straight: 'Stretch your arms out until they are straight',
  guard: 'Bring both fists up to your chin',
  still: 'Hold still',
  good: 'Good, hold it there',
};

const PLACE = [SH, SH + 1, HIP, HIP + 1, NOSE, EAR, EAR + 1], PLACE_W = [1, 1, 1, 1, 0.25, 0.3, 0.3];   // joints that place the body
const STEADY = [NOSE, SH, SH + 1, WR, WR + 1];   // joints that must be calm to "hold still"
const HANDS = [WR, PINKY, INDEX];
const CAL_MAX = 90;            // frames kept for one calibration step
const CUT_MAX = 7;             // seconds with the hands out of the picture before 'wide' is given up
const WIDE_KEYS = ['uL', 'uR', 'fL', 'fR', 'W', 'T', 'roll', 'pitch', 'z'];
const KNOWN = 14;              // numbers measured per arm in the guard, see _known
const GUARD_KEYS = ['head', 'headY', 'headR', 'lean', 'side'];
for (let i = 0; i < KNOWN; i++) GUARD_KEYS.push('aL' + i, 'aR' + i);

export class PoseSolver {
  constructor() {
    this.options = { smoothing: 0.35, predictMs: 45, focal: FOCAL, recentre: true };
    const guard = this.guard = makePose(), clock = this.clock = new Clock();
    const dir = (v, p) => new Track(3, clock, { ...p, home: [v.x, v.y, v.z] });
    // An arm is followed as: where the wrist is from the shoulder (aim), how far (reach) and where the elbow
    // points. A straight punch is almost all reach, a hook almost all aim, so looking ahead works for both,
    // and the arm's length is a natural end stop.
    const arm = (g) => ({
      u: dir(g.u, { ...ELBOW, stops: true }), w: new Track(3, clock, { ...FIST, stops: true, home: [0, 0, -0.3] }), h: new Track(3, clock, { ...HAND, home: [0, 0, 0] }),
      conf: 0, seen: 0, q: [0, 0], len: [0, 0], ready: false, held: 0, stuck: 0, front: 0, rise: 0, loose: 0, rest: 0, hum: FUSE.hum, pole: new Float64Array([0, -1, 0]), most: 1,
    });
    const leg = (g) => ({ u: dir(g.u, LEG), f: dir(g.f, LEG), conf: 0, q: [0, 0], ready: false });
    this.arms = [arm(guard.armL), arm(guard.armR)];
    this.legs = [leg(guard.legL), leg(guard.legR)];
    // Rotations are followed as turn, nod and tilt, because the camera sees each of them differently well:
    // tilt is nearly exact, turn and nod rest on noisy depth.
    const one = (p) => new Track(1, clock, { ...p, home: [0], hold: 0.35, ease: 0.8 });
    const turn = (y, p, r) => ({ yaw: one(y), pitch: one(p), roll: one(r) });
    this.torso = turn(T_YAW, T_PITCH, T_ROLL); this.head = turn(H_YAW, H_PITCH, H_ROLL); this.pelvis = turn(HIPS, HIPS, HIPS);
    this.root = { x: one(ROOT_X), y: one(ROOT_Y), z: one(DEPTH) };
    for (const a of this.arms) a.w.plan = new Float64Array(6);
    this.torso.yaw.plan = new Float64Array(2);
    this.all = [this.torso, this.head, this.pelvis, this.root].flatMap((o) => Object.values(o));
    for (const s of [...this.arms, ...this.legs]) for (const k of ['u', 'f', 'w', 'h']) if (s[k]) this.all.push(s[k]);

    this.I = new Float64Array(N * 2);      // picture position in heights from the centre, roll removed
    this.raw = new Float64Array(N * 2);    // the same before swaps are undone
    this.V = new Float64Array(N);          // visibility
    this.M = new Float64Array(N * 3);      // the model's body, level, metres, origin mid hip
    this.A = new Float64Array(N * 2);      // ray of each joint in level space: (a, b, 1)
    this.P = new Float64Array((N + 2) * 3);   // solved joints, level space, then the two joints the arms turn in
    this.lastI = new Float64Array(N * 2);  // last accepted picture positions, for swaps and teleports
    this.slowI = new Float64Array(N * 2);  // slowly averaged picture positions, for "hold still"
    this.lastA = new Float64Array(N * 2); this.lastM = new Float64Array(N * 3);
    this.jumpI = new Float64Array(N * 2);  // where a rejected jump landed
    this.map = new Uint8Array(N);          // landmark to read for each joint (undoes left/right swaps)
    this.T = new Float64Array(3);          // mid hip, level space
    this.tmp = new Float64Array(4); this.up = new Float64Array([0, 1, 0]); this.d3 = new Float64Array(3); this.known = new Float64Array(KNOWN); this.one = new Float64Array(1);
    this._cal = { step: 'none', progress: 0, hint: '' };
    this._stat = { tracking: false, quality: 0, hint: null, legsVisible: false, ageMs: Infinity };
    this.cal = {}; for (const k of [...WIDE_KEYS, ...GUARD_KEYS]) this.cal[k] = new Float64Array(CAL_MAX);
    this.calN = 0;
    this.body = {}; this.lift = new Lift();
    this._forget();
    this._defaults();
  }

  _defaults() {
    // typical proportions in the model's own metres
    Object.assign(this.body, {
      u: [0.262, 0.262], f: [0.25, 0.25], seen: [0.92, 0.92], back: [0.15, 0.15], thigh: [0.4, 0.4], shin: [0.39, 0.39], W: 0.355, T: 0.475,
      roll: 0, psi: 0, tilt: LEVEL, mid: 0, fit: 1, stood: 0, turn: STANCE, look: -0.1, slim: 0.9, headPitch: 0.1, headYaw: 0, headRoll: 0, side: 0, home: [null, null],
      hip: [0, 0, 0], sh: [0, 0, 0], centred: false, measured: false, levelled: 0,
    });
    this.settled = this.quiet = this.headT = 0;
    this._setHome();
  }

  _forget() {
    this.tPrev = -1; this.tGood = -1; this.misses = 0; this.size = 1; this.hipSeen = 0; this.quality = 0;
    this.interval = 0.033; this.age = 0.06; this.lifted = 0; this.swapped = 0; this.haveLast = false;
    this.slant = 0; this.yawQ = this.leanQ = this.nod = undefined; this.speed = 1; this.hintKey = null; this.hintTime = 0; this.showHint = null;
  }

  // ================================================================ per camera frame

  push(frame, aspect = 16 / 9) {
    const t = frame.t / 1000, { clock, options } = this;
    if (this.tPrev >= 0 && t <= this.tPrev) return;
    const dt = this.tPrev < 0 ? 0.033 : Math.min(0.25, t - this.tPrev);
    this.tPrev = t;
    this.interval += (Math.min(dt, 0.12) - this.interval) * 0.1;
    if (clock.shown >= 0) this.age += (clamp(clock.shown - t, 0, 0.3) - this.age) * 0.1;
    clock.still = clamp(options.smoothing, 0, 1);
    // The screen runs a steady distance behind the ideal moment so that the oldest frame still needs no
    // more than `cap` of prediction. Without this the pose would freeze just before each new frame.
    const wanted = this.age + this.interval + options.predictMs / 1000;
    for (const k of this.all) k.remember();
    clock.lead = options.predictMs / 1000 - Math.max(0, wanted - clock.cap);
    for (const k of this.all) k.link();

    if (!frame.world || !frame.image || !this._read(frame, aspect)) { this._miss(dt); return; }
    this.misses = 0; this.tGood = t;
    this._place(dt);
    // The network takes over once this player's guard is known, softly, so that nothing on screen jumps.
    this._wild(L, dt); this._wild(R, dt);
    this.lift.see(this, t);
    this.lifted = this.lift.ready && (this._cal.step === 'done' || (this._cal.step === 'none' && this.settled > 1.2)) ? Math.min(1, this.lifted + dt / 0.35) : 0;
    this._trunk(t);
    this._arm(L, t, dt); this._arm(R, t, dt);
    this._leg(L, t, dt); this._leg(R, t, dt);
    this._adapt(dt);
    this._judge(dt);
    this._calibrate(dt);
    this.lastI.set(this.I); this.lastA.set(this.A); this.lastM.set(this.M); this.haveLast = true;
  }

  _miss(dt) {
    this.misses++;
    if (this.misses > 6) { this.haveLast = false; this.leanQ = undefined; for (const a of this.arms) a.ready = false; }
    this.quality *= Math.exp(-dt / 0.25);
    if (this.misses > 2) this._hint(HINT.none, dt);
    const c = this._cal;
    if (c.step === 'wide' || c.step === 'guard') {
      if (this.misses > 2) c.progress = Math.max(0, c.progress - dt);
      if (this.misses > 5) { c.hint = HINT.none; this.calN = 0; c.progress = 0; }
    }
  }

  /** Copies the landmarks in, undoing left/right swaps. False when there is no usable person. */
  _read(frame, aspect) {
    const { map, I, V, M, A, body } = this, w = frame.world, im = frame.image, f = this.options.focal;
    for (let i = 0; i < N; i++) map[i] = i;
    const cr = Math.cos(body.roll), sr = Math.sin(body.roll);
    for (let i = 0; i < N; i++) {
      const x = (im[i * 4] - 0.5) * aspect, y = im[i * 4 + 1] - 0.5;
      I[i * 2] = x * cr + y * sr; I[i * 2 + 1] = y * cr - x * sr;
    }
    if (Math.min(im[SH * 4 + 3], im[(SH + 1) * 4 + 3]) < 0.4) return false;
    if (this.haveLast) this._unswap();
    if (I[map[SH] * 2] !== I[map[SH] * 2]) return false;                       // NaN guard

    // the model's body is drawn relative to the line of sight, so follow the sight line as it moves
    const mx = (I[SH * 2] + I[SH * 2 + 2] + I[HIP * 2] + I[HIP * 2 + 2]) / 4;
    const my = this.mid = (I[SH * 2 + 1] + I[SH * 2 + 3] + I[HIP * 2 + 1] + I[HIP * 2 + 3]) / 4;
    this.side = Math.atan2(mx, f);
    const turn = this.side, ct = Math.cos(turn), st = Math.sin(turn);
    const cc = Math.cos(body.tilt), sc = Math.sin(body.tilt);
    this.rawPitch = Math.atan2(  // lean of the model's torso before any correction
      (w[SH * 4 + 2] + w[SH * 4 + 6] - w[HIP * 4 + 2] - w[HIP * 4 + 6]),
      -((w[SH * 4 + 1] + w[SH * 4 + 5] - w[HIP * 4 + 1] - w[HIP * 4 + 5]) * cr - (w[SH * 4] + w[SH * 4 + 4] - w[HIP * 4] - w[HIP * 4 + 4]) * sr));
    // arms out sideways: the model's trunk leans at the camera, the player stands upright
    const tall = Math.abs(I[SH * 2 + 1] - I[HIP * 2 + 1]), reach = Math.min(Math.abs(I[WR * 2] - I[SH * 2]), Math.abs(I[WR * 2 + 2] - I[SH * 2 + 2]));
    this.open = smooth(reach / (tall + 1e-6), 0.65, 0.95);   // 1: both arms straight out
    const pitch = this._cal.step === 'wide' ? this.rawPitch : body.psi + (body.levelled ? this.open * WIDE_LEAN : 0) + Math.atan2(body.mid, f) - Math.atan2(my, f), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const { raw } = this;
    raw.set(I);
    for (let i = 0; i < N; i++) {
      const s = map[i], k = s * 4;
      I[i * 2] = raw[s * 2]; I[i * 2 + 1] = raw[s * 2 + 1];
      V[i] = Math.min(im[k + 3], w[k + 3]);
      const x = w[k] * cr + w[k + 1] * sr, y0 = w[k + 1] * cr - w[k] * sr, z0 = w[k + 2];
      const y = y0 * cp - z0 * sp, z = y0 * sp + z0 * cp;
      M[i * 3] = (x * ct + z * st) * this.size; M[i * 3 + 1] = y * this.size; M[i * 3 + 2] = (z * ct - x * st) * this.size;
      // ray through the picture, camera tilt removed
      const u = I[i * 2] / f, v = I[i * 2 + 1] / f, rz = v * sc + cc;
      A[i * 2] = u / rz; A[i * 2 + 1] = (v * cc - sc) / rz;
      if (!isFinite(u + v + x + y0 + z0 + V[i])) {       // a broken landmark is an unseen one, where it was last
        V[i] = 0; for (let j = i * 2; j < i * 2 + 2; j++) { I[j] = this.lastI[j]; A[j] = this.lastA[j]; } for (let j = i * 3; j < i * 3 + 3; j++) M[j] = this.lastM[j];
      }
    }
    return true;
  }

  /** The model sometimes calls the left side right for a moment, or trades two wrists that are close. */
  _unswap() {
    const { I, lastI, map } = this;
    const d = (i, j) => Math.hypot(I[i * 2] - lastI[j * 2], I[i * 2 + 1] - lastI[j * 2 + 1]);
    const wide = Math.abs(lastI[SH * 2] - lastI[SH * 2 + 2]);
    const same = d(SH, SH) + d(SH + 1, SH + 1) + d(HIP, HIP) + d(HIP + 1, HIP + 1);
    const cross = d(SH, SH + 1) + d(SH + 1, SH) + d(HIP, HIP + 1) + d(HIP + 1, HIP);
    if (cross < same * 0.45 && same > wide) {
      if (++this.swapped < 20) for (let i = 7; i < N; i += 2) { if (i === 9) continue; map[i] = i + 1; map[i + 1] = i; }
      return;
    }
    this.swapped = 0;
    const s = d(WR, WR) + d(WR + 1, WR + 1), c = d(WR, WR + 1) + d(WR + 1, WR);
    if (c < s * 0.3 && s > wide * 0.5) for (let i = WR; i <= 21; i += 2) { map[i] = i + 1; map[i + 1] = i; }
  }

  /** Where the body stands: the one position that puts the model's trunk on the picture's rays. */
  _place(dt) {
    const { V, M, A, P, T } = this;
    let axx = 0, axz = 0, ayz = 0, azz = 0, bx = 0, by = 0, bz = 0;
    const hipVis = Math.min(V[HIP], V[HIP + 1]) * smooth(0.52 - Math.max(this.I[HIP * 2 + 1], this.I[HIP * 2 + 3]) + 0.04, 0, 0.04);
    this.hipSeen += (smooth(hipVis, 0.35, 0.7) - this.hipSeen) * (1 - Math.exp(-dt / 0.12));
    for (let j = 0; j < PLACE.length; j++) {
      const i = PLACE[j], w = PLACE_W[j] * (i >= HIP ? this.hipSeen : V[i]);
      if (w < 0.02) continue;
      const a = A[i * 2], b = A[i * 2 + 1], X = M[i * 3], Y = M[i * 3 + 1], Z = M[i * 3 + 2];
      // (X + tx) - a (Z + tz) = 0 and (Y + ty) - b (Z + tz) = 0
      const ex = a * Z - X, ey = b * Z - Y;
      axx += w; axz -= w * a; ayz -= w * b; azz += w * (a * a + b * b);
      bx += w * ex; by += w * ey; bz -= w * (a * ex + b * ey);
    }
    // eliminate tx and ty
    const zz = azz - (axz * axz + ayz * ayz) / axx, rz = bz - (axz * bx + ayz * by) / axx;
    let z = clamp(rz / Math.max(1e-6, zz), 0.35, 7);
    if (!this.zReady || this.misses > 6) { this.z = z; this.zReady = true; }
    const r = Math.abs(z - this.z) / (0.02 * this.z);
    this.z += (z - this.z) * mix(1 - Math.exp(-dt / 0.2), 0.8, smooth(r, 1, 4));
    z = this.z;
    T[0] = (bx - axz * z) / axx; T[1] = (by - ayz * z) / axx; T[2] = z;

    // trunk joints sit on their rays at the model's depth
    for (let k = 0; k < 4; k++) {
      const i = k < 2 ? SH + k : HIP + k - 2, zi = z + M[i * 3 + 2];
      P[i * 3] = A[i * 2] * zi; P[i * 3 + 1] = A[i * 2 + 1] * zi; P[i * 3 + 2] = zi;
    }
  }

  _yaw() {
    const { body, arms, P } = this, cs = Math.cos(this.side), sn = Math.sin(this.side);
    // how much farther than in the guard a fist reaches toward the camera
    const out = (k) => { const a = arms[k], w = (WR + k) * 3, s = (ROOT + k) * 3; return a.ready ? (P[s + 2] - P[w + 2]) * cs + (P[s] - P[w]) * sn + a.w.home[2] : 0; };
    const l = out(0), r = out(1), reach = l - r, lead = body.turn > 0 ? -r : l;   // the front arm is the one that fools the model
    const thin = (y) => Math.sqrt(1 - (1 - TURN.thick) * Math.sin(y) ** 2), slim0 = body.slim / thin(body.turn);
    const cost = (y) => ((body.look + TURN.seen * (y - body.turn) + TURN.fool * lead - this.look) / TURN.look) ** 2
      + ((slim0 * thin(y) - this.slim) / TURN.width) ** 2 + ((y - body.turn + TURN.carry * reach) / TURN.free) ** 2;
    let best = 0, least = Infinity; const h = 0.12;
    for (let y = -1.32; y <= 1.33; y += h) { const c = cost(y); if (c < least) { least = c; best = y; } }
    const a = cost(best - h), b = cost(best + h), bend = a + b - 2 * least;
    return best + (bend > 1e-9 ? clamp((a - b) / bend / 2, -1, 1) * h : 0);
  }

  _trunk(t) {
    const { P, M, body, tmp, V, A } = this, s0 = SH * 3, s1 = s0 + 3, h0 = HIP * 3, h1 = h0 + 3, seen = this.hipSeen;
    // Turn of the shoulders. The model sees it, but only about half of it, and a raised arm fools it. So three
    // hints are weighed, all counted from the guard: the model, how narrow the shoulders look, and the arms:
    // a fist that reaches far out brings its shoulder along.
    {
      const zm = (P[s0 + 2] + P[s1 + 2]) / 2, I = this.I;
      this.look = Math.atan2(M[s0 + 2] - M[s1 + 2], M[s0] - M[s1]) + this.side;   // against the line of sight, like the other two
      this.slim = Math.hypot(A[SH * 2] - A[SH * 2 + 2], A[SH * 2 + 1] - A[SH * 2 + 3]) * zm * Math.cos(this.side) / body.W;
      this.nose = (I[0] - (I[SH * 2] + I[SH * 2 + 2]) / 2) / Math.max(0.02, Math.abs(I[SH * 2] - I[SH * 2 + 2]));
      const yaw = mix(this.lifted < 1 ? this._yaw() - this.side : 0, this.lift.yaw - body.side, this.lifted);
      this.yawQ = this.yawQ === undefined || this.misses > 6 ? yaw : this.yawQ + (yaw - this.yawQ) * mix(0.4, 1, smooth(Math.abs(yaw - this.yawQ), 0.08, 0.3));
      const off = Math.sin(this.yawQ) * body.W / 2;
      for (let k = 0; k < 2; k++) {
        const i = SH + k, z = zm + (k ? -off : off);
        P[i * 3] = A[i * 2] * z; P[i * 3 + 1] = A[i * 2 + 1] * z; P[i * 3 + 2] = z;
      }
    }
    const sx = (P[s0] + P[s1]) / 2, sy = (P[s0 + 1] + P[s1 + 1]) / 2, sz = (P[s0 + 2] + P[s1 + 2]) / 2;
    const rx = Math.max(0.03, P[s0] - P[s1]), ry = P[s0 + 1] - P[s1 + 1], rz = -Math.tan(this.yawQ) * rx;   // own right, facing frame
    const cs = Math.cos(body.side), sn = -Math.sin(body.side);

    // up, from the hips when they can be seen
    const hx = (P[h0] + P[h1]) / 2, hy = (P[h0 + 1] + P[h1 + 1]) / 2, hz = (P[h0 + 2] + P[h1 + 2]) / 2;
    let ux = -(sx - hx), uy = -(sy - hy), uz = sz - hz;
    const moved = this.haveLast ? Math.max(0, this._moved(SH, HIP) + this._moved(SH + 1, HIP + 1) - 0.012) * this.z / this.options.focal / 2 : 0;
    if (seen > 0.02) {   // a trunk that looks short is leaning: same reasoning as for a bone
      const fresh = this.leanQ === undefined, a = (A[SH * 2] + A[SH * 2 + 2]) / 2, b = (A[SH * 2 + 1] + A[SH * 2 + 3]) / 2;
      const q = boneDepth(hx, hy, hz, a, b, body.T, 0.03, uz, 0.035, fresh ? uz : this.leanQ, fresh ? 1 : FUSE.trunk[0] + FUSE.trunk[1] * moved, 0);
      uz = mix(uz, q, seen); this.leanQ = q;
    }
    let l = norm(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l;
    // otherwise from the shoulder line (side lean) and from the shoulders coming nearer (forward lean)
    const guess = Math.atan2(-(M[s0 + 2] + M[s1 + 2] - M[h0 + 2] - M[h1 + 2]), -(M[s0 + 1] + M[s1 + 1] - M[h0 + 1] - M[h1 + 1]));
    const near = body.centred ? Math.asin(clamp((body.sh[2] - sz) / body.T * 0.5, -0.4, 0.75)) : 0;
    const lean = clamp(0.35 * clamp(guess, -0.5, 0.8) + 0.8 * near, -0.35, 0.8);
    const roll = this.slant = clamp(Math.atan2(ry, Math.hypot(rx, rz)), -0.6, 0.6);
    const bx = -Math.sin(roll) * Math.cos(lean), by = Math.cos(roll) * Math.cos(lean), bz = -Math.sin(lean);
    ux = mix(bx, ux, seen); uy = mix(by, uy, seen); uz = mix(bz, uz, seen);
    l = norm(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l;
    this.lean = Math.atan2(-uz, uy); this.up[0] = ux; this.up[1] = uy; this.up[2] = uz;

    // facing frame, turned so that "forward" is from the player's neutral spot to the camera
    upright((ux * cs - uz * sn), uy, (ux * sn + uz * cs), (rx * cs - rz * sn), ry, (rx * sn + rz * cs), tmp);
    const lead = this.torso.yaw; lead.remember();
    this._turn(this.torso, t, mix(1.5, 1, seen));
    lead.led = this.lifted * LEAD.yawLed; for (let i = 0; i < 2; i++) lead.plan[i] = (this.lift.out[1][11 + i] - this.lift.out[0][11 + i]) / 2 * LEAD.yaw;
    const soon = smooth(Math.abs(lead.plan[1]), LEAD.turn[0], LEAD.turn[1]); lead.plan[0] *= soon; lead.plan[1] *= soon; lead.link();

    // pelvis: turn and tilt of the hip line, upright halfway to the trunk
    let px = P[h0] - P[h1], py = P[h0 + 1] - P[h1 + 1], pz = P[h1 + 2] - P[h0 + 2];
    l = norm(px, py, pz) || 1; px /= l; py /= l; pz /= l;
    const wl = norm(rx, ry, rz) || 1, share = 0.45;
    px = mix(mix(1, rx / wl, share), px, seen); py = mix(0, py * 0.8, seen); pz = mix(rz / wl * share, pz, seen);
    const vx = ux * 0.4, vy = 0.6 + uy * 0.4, vz = uz * 0.4;
    upright((vx * cs - vz * sn), vy, (vx * sn + vz * cs), (px * cs - pz * sn), py, (px * sn + pz * cs), tmp);
    this._turn(this.pelvis, t, mix(1.6, 1, seen));

    // root: the hips when seen, else the shoulders with the lean taken out
    const T0 = body.T, up0 = Math.cos(body.lean0 || 0), fw0 = -Math.sin(body.lean0 || 0);
    this.sx = sx + ux * T0; this.sy = sy; this.sz = sz; this.hx = hx; this.hy = hy; this.hz = hz;
    const b = body, dx = mix(this.sx - b.sh[0], hx - b.hip[0], seen), dy = mix(sy - b.sh[1] + (uy - up0) * T0, hy - b.hip[1], seen);
    const dz = mix(sz - b.sh[2] - (uz - fw0) * T0, hz - b.hip[2], seen);
    this.drop = dy;
    if (body.centred) {
      const fx = -dx, fz = dz;
      const { x, y, z } = this.root, one = this.one;
      one[0] = fx * cs - fz * sn; x.correct(one, t); one[0] = -dy; y.correct(one, t); one[0] = fx * sn + fz * cs; z.correct(one, t);
    }

    // head: ears give roll and turn, the nose gives turn and nod
    if (Math.max(V[EAR], V[EAR + 1]) > 0.5 && V[NOSE] > 0.5) {
      const e0 = EAR * 3, e1 = e0 + 3;
      let ex = M[e0] - M[e1], ey = M[e0 + 1] - M[e1 + 1], ez = M[e1 + 2] - M[e0 + 2];
      let nx = -(M[0] - (M[e0] + M[e1]) / 2), ny = -(M[1] - (M[e0 + 1] + M[e1 + 1]) / 2), nz = M[2] - (M[e0 + 2] + M[e1 + 2]) / 2;
      l = norm(ex, ey, ez) || 1; ex /= l; ey /= l; ez /= l;
      l = -norm(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;                 // backwards, the head's +z
      const c = (ex * nx + ey * ny + ez * nz) / 2;
      let X = ex - c * nx, Y = ey - c * ny, Z = ez - c * nz;
      nx -= c * ex; ny -= c * ey; nz -= c * ez;
      l = norm(X, Y, Z) || 1; X /= l; Y /= l; Z /= l;
      l = norm(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const o = X * nx + Y * ny + Z * nz; X -= o * nx; Y -= o * ny; Z -= o * nz;
      l = norm(X, Y, Z) || 1; X /= l; Y /= l; Z /= l;
      this.nod = Math.atan2(-ny, Math.hypot(nx, nz));
      // take the neutral nod out: turn about the head's own right axis
      const ch = Math.cos(-body.headPitch), shp = Math.sin(-body.headPitch);
      const yx = ny * Z - nz * Y, yy = nz * X - nx * Z, yz = nx * Y - ny * X;
      const ay = yy * ch + ny * shp;
      const cx = nx * ch - yx * shp, cy = ny * ch - yy * shp, cz = nz * ch - yz * shp;
      angles(Y, ay, cx * cs - cz * sn, cy, cx * sn + cz * cs, tmp);
      this.headY = tmp[0]; this.headR = tmp[2]; tmp[0] -= body.headYaw; tmp[2] -= body.headRoll;   // the model draws heads a little askew
      if (this._cal.step === 'wide' || this._cal.step === 'guard') {   // while calibrating the player looks at the screen
        const g = pull(clamp(t - this.headT, 0.01, 0.1), 0.2);
        body.headPitch += (clamp(this.nod, -0.5, 0.7) - body.headPitch) * g;
        body.headYaw += (clamp(this.headY, -0.3, 0.3) - body.headYaw) * g; body.headRoll += (clamp(this.headR, -0.2, 0.2) - body.headRoll) * g;
      }
      this.headT = t;
      this._turn(this.head, t);
    }
  }

  _turn(part, t, noisy = 1) {
    const { tmp, one } = this;
    noisy *= clamp((this.arms[0].hum + this.arms[1].hum) / 2 / FUSE.hum, 0.85, 3);   // a shaky picture shakes everything
    one[0] = clamp(tmp[0], -1.7, 1.7); part.yaw.correct(one, t, noisy);
    one[0] = clamp(tmp[1], -1.2, 1.2); part.pitch.correct(one, t, noisy);
    one[0] = clamp(tmp[2], -1.2, 1.2); part.roll.correct(one, t, noisy);
  }

  /** An arm that jumps further than an arm can is put back where it was, for one frame: a second one that agrees with
   *  the jump is believed. Done before anything looks at the arms, so that one hand's mistake cannot move the other. */
  _wild(side, dt) {
    const { V, I, A, M, lastI, lastA, lastM, jumpI } = this, arm = this.arms[side], s = SH + side, e = EL + side, w = WR + side, perH = this.z / this.options.focal, lim = Math.max(1, dt / 0.034), was = arm.held;
    arm.held = 0;
    if (!this.haveLast || !arm.ready || (this._moved(e, s) * perH * Math.min(1, V[e] * 1.5) <= 0.27 * lim * (0.5 + 0.5 * V[e]) && this._moved(w, s) * perH <= 0.4 * lim * (0.5 + 0.5 * V[w]))) return;
    const off = Math.hypot(I[w * 2] - jumpI[w * 2], I[w * 2 + 1] - jumpI[w * 2 + 1]) + Math.hypot(I[e * 2] - jumpI[e * 2], I[e * 2 + 1] - jumpI[e * 2 + 1]);
    if (was && (off * perH <= 0.3 || was > 3)) return;
    arm.held = was + 1;
    for (let j = -1; j < HANDS.length; j++) {
      const i = j < 0 ? e : HANDS[j] + side;
      for (let k = i * 2; k < i * 2 + 2; k++) { jumpI[k] = I[k]; I[k] = lastI[k]; A[k] = lastA[k]; }
      for (let k = 0; k < 3; k++) M[i * 3 + k] = M[s * 3 + k] + lastM[i * 3 + k] - lastM[s * 3 + k];
    }
  }

  _arm(side, t, dt) {
    const { P, M, A, V, I, body, d3 } = this, arm = this.arms[side];
    const s = SH + side, e = EL + side, w = WR + side, S = (ROOT + side) * 3, E = e * 3, W = w * 3;
    const elbow = smooth(V[e], 0.2, 0.55), wrist = smooth(V[w], 0.2, 0.5);
    const zs = P[s * 3 + 2], perH = zs / this.options.focal;         // metres per picture height at the shoulder
    const low = LOW * mix(1, 0.4, smooth(Math.abs(I[e * 2] - I[s * 2]) * perH / body.u[side], 0.5, 0.9));
    P[S] = P[s * 3] + this.up[0] * low; P[S + 1] = P[s * 3 + 1] + this.up[1] * low; P[S + 2] = zs - this.up[2] * low;
    arm.seen += ((elbow * 0.5 + 0.5) * wrist - arm.seen) * (1 - Math.exp(-dt / 0.1));

    // movement in the picture, relative to the shoulder: how free the depth is to change
    if (arm.held) return;       // one wild frame is ignored
    let moveU = 0, moveF = 0;
    if (this.haveLast) { moveU = this._moved(e, s) * perH * Math.min(1, V[e] * 1.5); moveF = this._moved(w, e) * perH * Math.min(1, V[w] * 1.5); }
    if (elbow < 0.05 && wrist < 0.05) { arm.conf = arm.seen; return; }

    const move = Math.max(moveU, moveF);
    // how much this camera shivers at rest: the calmest quarter of frames sets the scale for "movement"
    if (this.haveLast && Math.min(elbow, wrist) > 0.5) arm.hum = clamp(arm.hum * (move > arm.hum ? 1.012 : 0.964), 0.0018, 0.01);
    const calm = clamp(arm.hum / FUSE.hum, 0.75, 3.2) * (0.6 + 1.15 * this.clock.still);
    const wokeU = smooth(moveU, FUSE.wake[0] * calm, FUSE.wake[1] * calm), woke = smooth(move, FUSE.wake[0] * calm, FUSE.wake[1] * calm);
    // depth is held tight while the picture is still, and for a moment after a movement it may settle
    arm.loose = Math.max(move - FUSE.dead * calm, arm.loose * Math.exp(-dt / FUSE.linger));
    const near = FUSE.still + FUSE.free * arm.loose;
    const lenU = body.u[side], lenF = body.f[side], zj = P[S + 2], home = this._atHome(side), learned = this.lifted, net = this.lift.out[side], all = lenU + lenF;
    if (learned === 1) this._depth(e, S, net[0] * all, 1);
    else if (elbow > 0.3) {
      // the model reads the slope of the upper arm well, though it draws the arm too short
      const j = s * 3, k = lenU / (norm(M[E] - M[j], M[E + 1] - M[j + 1], M[E + 2] - M[j + 2]) || 1);
      // with both arms straight out they lie across the line of sight, though the model points them at the camera
      const guess = mix(M[E + 2] - M[j + 2], (M[j] - M[E]) * Math.tan(this.side), this.open) * k;
      // in quick moves its body trails its picture: where the two disagree, the picture counts
      const apart = Math.hypot((M[E] - M[j]) * k - A[e * 2] * (zs + guess) + P[j], (M[E + 1] - M[j + 1]) * k - A[e * 2 + 1] * (zs + guess) + P[j + 1]), trust = FUSE.guess + FUSE.apart * Math.max(0, apart - 0.03);
      const q = settle(P[S], P[S + 1], zj, A[e * 2], A[e * 2 + 1], lenU, FUSE.upper, mix(guess, home ? body.home[side][4] : 0, home), mix(trust, 0.02, home),
        arm.ready ? mix(arm.q[0], glide(P[S], P[S + 1], zj, A[e * 2], A[e * 2 + 1], arm.q[0], arm.len[0]), smooth(moveU, FUSE.follow[0] * calm, FUSE.follow[1] * calm)) : guess, arm.ready ? near : 1, 1);
      arm.q[0] = q;
      const z = zj + q; P[E] = A[e * 2] * z; P[E + 1] = A[e * 2 + 1] * z; P[E + 2] = z;
    } else {
      // elbow out of the picture: bend the arm to reach the wrist, elbow down and out
      const reach = lenU + lenF, z = zj + clamp(M[W + 2] - M[s * 3 + 2], -reach, reach * 0.5);
      const wx = A[w * 2] * z - P[S], wy = A[w * 2 + 1] * z - P[S + 1], wz = z - zj;
      const far = norm(wx, wy, wz) || 1e-3, d = clamp(far, Math.abs(lenU - lenF) + 0.02, reach * 0.995);
      const nx = wx / far, ny = wy / far, nz = wz / far, a = (lenU * lenU - lenF * lenF + d * d) / (2 * d), h = Math.sqrt(Math.max(0, lenU * lenU - a * a));
      let px = side === L ? 0.45 : -0.45, py = 1, pz = 0.25; const o = px * nx + py * ny + pz * nz; px -= o * nx; py -= o * ny; pz -= o * nz;
      const l = norm(px, py, pz) || 1;
      P[E] = P[S] + nx * a + px / l * h; P[E + 1] = P[S + 1] + ny * a + py / l * h; P[E + 2] = zj + nz * a + pz / l * h;
      arm.q[0] = P[E + 2] - zj;
    }
    if (learned > 0 && learned < 1) this._depth(e, S, net[0] * all, learned);
    arm.q[0] = P[E + 2] - zj;
    arm.len[0] = norm(P[E] - P[S], P[E + 1] - P[S + 1], P[E + 2] - zj);
    // without a fist the whole arm is held and then eases to guard: an elbow alone would swing around a hand that is not there
    if (wrist > 0.3 || arm.u.t < 0) { this._dir(S, E, d3); arm.u.correct(d3, t, mix(2, 1, elbow) * calm, wokeU); }

    if (wrist > 0.3) {
      let going = 0;            // 0..1: this is a punch on its way out
      if (learned < 1) {
      // The model draws nearly every forearm pointing half way at the camera, so its depth is not used.
      // One that looks short points at the camera; one that looks long lies flat, and a fist in front of
      // the face or chest is about a hand's breadth clear of it, never inside. The front fist is with the
      // front shoulder, the other one closer to the chin.
      const ze = P[E + 2], chest = zs, mx = (I[SH * 2] + I[SH * 2 + 2]) / 2, my = (I[SH * 2 + 1] + I[SH * 2 + 3]) / 2;
      const ex = (A[w * 2] - A[e * 2]) * ze, ey = (A[w * 2 + 1] - A[e * 2 + 1]) * ze, flat = Math.hypot(ex, ey);
      const steep = smooth(-ey / (flat + 1e-6), 0.5, 0.9), aw = A[w * 2], bw = A[w * 2 + 1], qa = aw * aw + bw * bw + 1, qb = aw * ex + bw * ey;
      const root = (len) => Math.sqrt(Math.max(0, qb * qb - qa * (flat * flat - len * len)));   // half the way between the two places
      let lenS = lenF * mix(1, body.seen[side], steep);
      // a punch lifts the elbow, though not out to the side
      const ahead = smooth(Math.abs(I[e * 2] - I[s * 2]) * perH / lenU, 0.8, 0.5), raised = (0.5 - (I[e * 2 + 1] - I[s * 2 + 1]) * perH / lenU) * ahead;
      const front = arm.front = this._cal.step === 'wide' ? 0 : smooth((root(lenS) - qb) / qa / lenS + 0.3 * raised - body.back[side], FUSE.short[0], FUSE.short[1]);
      // an elbow that comes up from the guard is a punch on its way, before the forearm looks short, unless both
      // come up together (a high guard)
      const rise = this._rise(side), soon = clamp((rise - arm.rise) / dt * FUSE.ahead, 0, 0.04); arm.rise = rise;
      const punch = ahead * smooth(rise + soon - Math.max(0, this._rise(1 - side)) * smooth(this.arms[1 - side].front, 1, 0.6), ...(this._cal.step === 'done' ? FUSE.rise : FUSE.unsure));
      const pointed = this._cal.step !== 'done' ? front : front * smooth(rise + soon, FUSE.lift[0], FUSE.lift[1]);
      const known = home * (1 - punch), lead = Math.max(pointed * (1 - known), punch); lenS = mix(lenS, lenF, punch);
      const over = smooth(Math.abs(I[w * 2] - mx) * perH, body.W * 0.9, body.W * 0.55) * smooth((my - I[w * 2 + 1]) * perH, 0.42, 0.28);
      const across = (1 - steep) * smooth((I[e * 2 + 1] - I[s * 2 + 1]) * perH / lenU, 0.55, 0.25);   // a hook
      const level = -ex * Math.tan(this.side);        // flat means across the line of sight
      const qw = mix(mix(mix(mix(level, clamp(chest - this._out(w, s) - ze, -0.15, 0.12), over), level - 0.05, across), -(qb + root(lenS)) / qa, lead), home ? body.home[side][5] : 0, known);
      let q = settle(P[E], P[E + 1], ze, A[w * 2], A[w * 2 + 1], lenS, FUSE.fore, qw, mix(FUSE.flat, 0.02, known),
        arm.ready ? mix(arm.q[1], glide(P[E], P[E + 1], ze, A[w * 2], A[w * 2 + 1], arm.q[1], arm.len[1]), smooth(moveF, FUSE.follow[0] * calm, FUSE.follow[1] * calm)) : qw, arm.ready ? near : 1, mix(1, chest - FUSE.clear - ze, over));
      // a wrong side, once taken, would be held for as long as the arm is still: look again now and then
      arm.stuck = arm.ready && fresh.gain > 1.5 && Math.abs(fresh.q - q) > 0.06 ? arm.stuck + dt : 0;
      if (arm.stuck > 0.15) { q = fresh.q; arm.stuck = 0; }
      arm.q[1] = q;
      const z = ze + q; P[W] = A[w * 2] * z; P[W + 1] = A[w * 2 + 1] * z; P[W + 2] = z;
      going = Math.max(pointed, punch);
      }
      if (learned > 0) { this._depth(w, S, net[1] * all, learned); arm.rise = this._rise(side); going = arm.front = mix(going, smooth(-net[1], 0.52, 0.74), learned); }
      arm.q[1] = P[W + 2] - P[E + 2]; arm.len[1] = norm(P[W] - P[E], P[W + 1] - P[E + 1], arm.q[1]);
      const cs = Math.cos(body.side), sn = -Math.sin(body.side);
      this._dir(E, W, d3);
      const fx = d3[0], fy = d3[1], fz = d3[2];                       // forearm as measured, before filtering
      const doubt = mix(2, 1, wrist) * calm;
      this._dir(S, E, d3);
      const bx = d3[0] * lenU + fx * lenF, by = d3[1] * lenU + fy * lenF, bz = d3[2] * lenU + fz * lenF, k = FUSE.bones * learned + 1 - learned;
      if (k < 1) this._to(S, W, all * 0.999, d3);
      d3[0] = mix(d3[0], bx, k); d3[1] = mix(d3[1], by, k); d3[2] = mix(d3[2], bz, k);
      const fist = arm.w; fist.remember(); fist.update(d3, t, doubt, woke);
      this._ahead(fist, net, all, side ? 1 : -1); fist.led = learned;
      fist.link();
      arm.most = learned === 1 ? all * 0.9995 : norm(d3[0], d3[1], d3[2]) + mix(FUSE.run[0], FUSE.run[1], going);   // without proof of a punch the fist does not run ahead of the picture
      // knuckles: how far the hand is cocked from the forearm. The model's guess is noisy, so it counts half.
      const a = (INDEX + side) * 3, b = (PINKY + side) * 3;
      const kx = -((M[a] + M[b]) / 2 - M[W]), ky = -((M[a + 1] + M[b + 1]) / 2 - M[W + 1]), kz = (M[a + 2] + M[b + 2]) / 2 - M[W + 2];
      const l = norm(kx, ky, kz) || 1, trust = 0.55 * Math.min(V[INDEX + side], V[PINKY + side]);
      d3[0] = ((kx * cs - kz * sn) / l - fx) * trust; d3[1] = (ky / l - fy) * trust; d3[2] = ((kx * sn + kz * cs) / l - fz) * trust;
      if (norm(d3[0], d3[1], d3[2]) < 0.75) arm.h.correct(d3, t);
    }
    arm.ready = wrist > 0.3;
    arm.conf = arm.seen;
  }

  /** Where the network sees the fist going, as far as that is believed. An arm on its way out is shown where it will be.
   *  One that is out usually comes back at once, but not always: the way back is only shown once it has begun. */
  _ahead({ plan, x, v }, net, all, g) {
    for (let i = 0; i < 6; i++) plan[i] = net[5 + i] * all * (i % 3 ? 1 : g);
    const go = norm(net[8], net[9], net[10]), far = all * go || 1;
    // the way home is back or in toward the shoulder: a low fist that rises is an uppercut, not a return
    const home = smooth(-(plan[3] * x[0] + plan[5] * x[2]) / far / (norm(x[0], 0, x[2]) || 1), LEAD.home[0], LEAD.home[1]);
    const begun = smooth((plan[3] * v[0] + plan[4] * v[1] + plan[5] * v[2]) / far, LEAD.back[0], LEAD.back[1]);
    const own = smooth(go, LEAD.calm, LEAD.sure), sure = own * (LEAD.gain + LEAD.more * smooth(go, LEAD.big[0], LEAD.big[1])) * mix(1, begun, home);
    // a glove that does little of its own goes where the chest carries it: shoulders and gloves must not turn at different times
    const turn = this.torso.yaw, rest = LEAD.carry * (1 - own);
    for (let j = 0; j < 2; j++) { const i = j * 3, a = turn.plan[j] * turn.led * rest; plan[i] = plan[i] * sure + a * x[2]; plan[i + 1] *= sure; plan[i + 2] = plan[i + 2] * sure - a * x[0]; }
  }

  /** Puts joint i on its ray at depth q from the shoulder joint S, a share k of the way from where it is now. Depth is
   *  counted along the line to the player's spot, as the network learned it. */
  _depth(i, S, q, k) {
    const { P, A, lift: { cs, sn } } = this, a = A[i * 2], b = A[i * 2 + 1], I = i * 3;
    let z = (P[S] * sn + P[S + 2] * cs + q) / (a * sn + cs); if (k < 1) z = mix(P[I + 2], z, k);
    P[I] = a * z; P[I + 1] = b * z; P[I + 2] = z;
  }

  /** From joint to joint in the facing frame, in metres. What the picture shows is right, so a reach longer than the arm gives up depth. */
  _to(from, to, most, out) {
    const { P, body } = this, x = -(P[to] - P[from]), y = -(P[to + 1] - P[from + 1]), z = P[to + 2] - P[from + 2], c = Math.cos(body.side), s = -Math.sin(body.side);
    const flat = x * c - z * s, deep = x * s + z * c, left = most * most - flat * flat - y * y;
    out[0] = flat; out[1] = y; out[2] = deep * deep > left ? Math.sign(deep) * Math.sqrt(Math.max(0, left)) : deep;
    if (left < 0) { const k = most / norm(flat, y, 0); out[0] *= k; out[1] *= k; }
  }

  /** How far joint i moved in the picture since the last frame, relative to joint j (picture heights). */
  _moved(i, j) {
    const { I, lastI } = this;
    return Math.hypot(I[i * 2] - I[j * 2] - lastI[i * 2] + lastI[j * 2], I[i * 2 + 1] - I[j * 2 + 1] - lastI[i * 2 + 1] + lastI[j * 2 + 1]);
  }

  _leg(side, t, dt) {
    const { P, M, A, V, I, body, d3 } = this, leg = this.legs[side], h = HIP + side, k = KNEE + side, a = ANKLE + side;
    const inside = Math.max(I[k * 2 + 1], I[a * 2 + 1]) < 0.505;
    const vis = inside ? smooth(Math.min(V[h], V[k], V[a]), 0.5, 0.75) * this.hipSeen : 0;
    leg.conf += (vis - leg.conf) * (1 - Math.exp(-dt / (vis > leg.conf ? 0.3 : 0.12)));
    if (leg.conf < 0.01) leg.conf = 0;
    if (vis < 0.3) { leg.ready = false; return; }
    let S = h * 3;
    for (let j = 0; j < 2; j++) {
      const c = j ? a : k, C = c * 3, len = (j ? body.shin : body.thigh)[side], qw = M[C + 2] - M[S + 2], z0 = P[S + 2];
      const q = boneDepth(P[S], P[S + 1], z0, A[c * 2], A[c * 2 + 1], len, 0.035, qw, 0.06, leg.ready ? leg.q[j] : qw, leg.ready ? 0.07 : 1, 0);
      leg.q[j] = q;
      const z = z0 + q; P[C] = A[c * 2] * z; P[C + 1] = A[c * 2 + 1] * z; P[C + 2] = z;
      this._dir(S, C, d3); (j ? leg.f : leg.u).correct(d3, t);
      S = C;
    }
    leg.ready = true;
  }

  /** Unit direction between two solved joints, in the facing frame. */
  _dir(from, to, out) {
    const { P } = this, x = -(P[to] - P[from]), y = -(P[to + 1] - P[from + 1]), z = P[to + 2] - P[from + 2];
    const c = Math.cos(this.body.side), s = -Math.sin(this.body.side), l = norm(x, y, z) || 1;
    out[0] = (x * c - z * s) / l; out[1] = y / l; out[2] = (x * s + z * c) / l;
  }

  // ================================================================ learning the player

  _modelLen(i, j) { const { M } = this; return norm(M[i * 3] - M[j * 3], M[i * 3 + 1] - M[j * 3 + 1], M[i * 3 + 2] - M[j * 3 + 2]); }

  /** Slow corrections that run all the time, and stand in for calibration when it was skipped. */
  _adapt(dt) {
    const { body, V, I, P } = this;
    this.settled += dt;
    const young = this.settled < 1.5, sh = this._modelLen(SH, SH + 1), trunk = this.trunkLen();
    if (body.measured) {
      // the model's idea of a metre breathes by a few percent: hold on to the calibrated size
      const now = (this.hipSeen > 0.5 ? (sh + trunk) / (body.W + body.T) : sh / body.W) / body.fit;
      this.size = clamp(this.size * (1 + (1 / now - 1) * pull(dt, this._cal.step === 'guard' ? 0.15 : 1.5)), 0.7, 1.35);
    } else {
      body.W += (sh - body.W) * pull(dt, young ? 0.4 : 6);
      if (this.hipSeen > 0.5) body.T += (trunk - body.T) * pull(dt, young ? 0.4 : 6);
    }
    for (let k = 0; k < 2; k++) {
      const arm = this.arms[k];
      if (Math.min(V[EL + k], V[WR + k]) > 0.6 && arm.held === 0 && arm.ready) {
        // seen flat a bone cannot look longer than it is; the model's own length pulls gently the other way
        const perH = P[(SH + k) * 3 + 2] / this.options.focal;
        const lu = Math.hypot(I[(EL + k) * 2] - I[(SH + k) * 2], I[(EL + k) * 2 + 1] - I[(SH + k) * 2 + 1]) * perH;
        const lf = Math.hypot(I[(WR + k) * 2] - I[(EL + k) * 2], I[(WR + k) * 2 + 1] - I[(EL + k) * 2 + 1]) * (perH + arm.q[0] / this.options.focal);
        if (body.measured) { body.u[k] = Math.min(body.u[k] + grow(lu, body.u[k], pull(dt, 0.5)) * 0.2, 0.42); body.f[k] = Math.min(body.f[k] + grow(lf, body.f[k], pull(dt, 0.5)) * 0.2, 0.42); }
        else {
          const ease = pull(dt, young ? 1 : 12), mu = Math.min(0.42, this._modelLen(SH + k, EL + k)), mf = Math.min(0.42, this._modelLen(EL + k, WR + k));
          body.u[k] = clamp(body.u[k] + grow(lu, body.u[k], pull(dt, 0.5)) + (mix(mu, 0.262 * body.W / 0.355, 0.5) - body.u[k]) * ease * (mu > body.u[k] ? 1 : 0.3), 0.17, 0.42);
          body.f[k] = clamp(body.f[k] + grow(lf, body.f[k], pull(dt, 0.5)) + (mix(mf, 0.25 * body.W / 0.355, 0.5) - body.f[k]) * ease * (mf > body.f[k] ? 1 : 0.3), 0.16, 0.42);
        }
      }
      // the guard this player keeps coming back to: where a returning fist will stop
      arm.rest = arm.ready && arm.w.openness < 0.05 && P[(WR + k) * 3 + 1] < P[(EL + k) * 3 + 1] ? arm.rest + dt : 0;
      if (arm.rest > 0.25) {
        const g = pull(dt, 0.8);
        arm.u.learnHome(g); arm.w.learnHome(g);
      }
      const leg = this.legs[k];
      if (leg.ready) {
        const g = pull(dt, young ? 0.5 : 4);
        body.thigh[k] += (this._modelLen(HIP + k, KNEE + k) - body.thigh[k]) * g; body.shin[k] += (this._modelLen(KNEE + k, ANKLE + k) - body.shin[k]) * g;
      }
    }
    if (body.levelled === 0) {   // no calibration: any quiet guard will do to learn what the arms look like in one
      this.quiet = this._guardProblem() ? 0 : this.quiet + dt;
      if (this.quiet > 0.3) for (let k = 0; k < 2; k++) this._keep(k, this._known(k, this.known), body.home[k] ? pull(dt, this.quiet < 1.5 ? 0.4 : 6) : 1);
    }
    if (body.levelled < 2) {
      // no calibration: assume the player usually stands nearly upright
      if (body.levelled === 0) { this._level(GUARD_LEAN, pull(dt, young ? 0.3 : 12)); if (this._cal.step !== 'wide') this._stance(pull(dt, young ? 0.3 : 12)); }
      if (body.levelled === 0) body.roll = clamp(body.roll + this.slant * pull(dt, young ? 0.6 : 15), -0.12, 0.12);
      if (this.nod !== undefined && body.levelled === 0) body.headPitch = clamp(body.headPitch + (clamp(this.nod, -0.4, 0.6) - body.headPitch) * pull(dt, young ? 0.3 : 15), -0.4, 0.6);
    }
    // neutral spot: found in the first steady moment, then followed very slowly
    if (!body.centred) { if (this.settled > 0.35) this._centre(1); }
    else if (body.levelled === 0 && this.settled < 1.2) this._centre(pull(dt, 0.25));
    else if (this.options.recentre) {
      const calm = this.speed < 0.25 && Math.abs(this.drop) < 0.07 && Math.abs(this.lean - (body.lean0 || 0)) < 0.2;
      if (calm) this._centre(pull(dt, 18));
    }
  }

  /**
   * In a guard the depths are known without asking the model: the upper arm slopes as the model says (it sees
   * that well) and the fist is in front of the chin. Leaves in `out` the directions of the two segments (0-5),
   * how long the raised forearm looks (6), how far behind it could also be (7), where elbow and wrist are in the
   * picture (8-11) and their depths (12, 13), so that the arm is known again whenever it comes back here.
   */
  _known(k, out) {
    const { P, A, M, body, up } = this, s = SH + k, j = s * 3, e = EL + k, E = e * 3, w = WR + k, zs = P[j + 2];
    const slope = (M[E + 2] - M[j + 2]) / (norm(M[E] - M[j], M[E + 1] - M[j + 1], M[E + 2] - M[j + 2]) || 1), lu = body.u[k];
    const sx = P[j] + up[0] * LOW, sy = P[j + 1] + up[1] * LOW, sz = zs - up[2] * LOW;
    const y = boneDepth(sx, sy, sz, A[e * 2], A[e * 2 + 1], lu, 0.01, slope * lu, 0.04, 0, 9, 1), ze = sz + y;
    this._face(A[e * 2] * ze - sx, A[e * 2 + 1] * ze - sy, y, out, 0);
    const aw = A[w * 2], bw = A[w * 2 + 1], ex = A[e * 2] * ze, ey = A[e * 2 + 1] * ze, zw = Math.min(zs - this._out(w, s), ze + 0.12), len = norm(aw * zw - ex, bw * zw - ey, zw - ze);
    this._face(aw * zw - ex, bw * zw - ey, zw - ze, out, 3);
    const dx = aw * ze - ex, dy = bw * ze - ey, qa = aw * aw + bw * bw + 1, qb = aw * dx + bw * dy;
    out[6] = len; out[7] = (Math.sqrt(Math.max(0, qb * qb - qa * (dx * dx + dy * dy - len * len))) - qb) / qa / len;
    out[8] = (A[e * 2] - A[s * 2]) * zs; out[9] = (A[e * 2 + 1] - A[s * 2 + 1]) * zs; out[10] = (aw - A[s * 2]) * zs; out[11] = (bw - A[s * 2 + 1]) * zs;
    out[12] = y; out[13] = zw - ze;
    return out;
  }

  /** Takes over a measured guard, a share g of the way. */
  _keep(k, m, g) {
    const { body } = this, h = body.home[k] || (body.home[k] = new Array(6).fill(0));
    body.seen[k] += (clamp(m[6] / body.f[k], 0.8, 1.05) - body.seen[k]) * g; body.back[k] += (clamp(m[7], -0.1, 0.35) - body.back[k]) * g;
    for (let i = 0; i < 6; i++) h[i] += (m[8 + i] - h[i]) * g;
  }

  /** How close (0 to 1) the arm is, in the picture, to where it was in the calibrated guard. */
  _atHome(k) {
    const h = this.body.home[k]; if (!h) return 0;
    const { A, P } = this, s = SH + k, e = EL + k, w = WR + k, zs = P[s * 3 + 2];
    const off = Math.max(Math.hypot((A[e * 2] - A[s * 2]) * zs - h[0], (A[e * 2 + 1] - A[s * 2 + 1]) * zs - h[1]), Math.hypot((A[w * 2] - A[s * 2]) * zs - h[2], (A[w * 2 + 1] - A[s * 2 + 1]) * zs - h[3]));
    return smooth(off, FUSE.home[1], FUSE.home[0]);
  }

  /** How far in front of the shoulder a guarding fist is: farther when it is held lower than the chin. */
  _out(w, s) { const { A, P } = this; return FUSE.fist + FUSE.lower * clamp((A[w * 2 + 1] - A[s * 2 + 1]) * P[s * 3 + 2] + 0.02, 0, 0.15); }

  /** How much higher the elbow is than in the guard, in metres. */
  _rise(k) {
    const { A, P, body } = this, s = SH + k, h = body.home[k];
    return this._cal.step === 'wide' ? 0 : (h ? h[1] : body.u[k] * 0.6) - (A[(EL + k) * 2 + 1] - A[s * 2 + 1]) * P[s * 3 + 2];
  }

  _face(x, y, z, out, at) {
    const c = Math.cos(this.body.side), s = -Math.sin(this.body.side), l = norm(x, y, z) || 1;
    out[at] = (-x * c - z * s) / l; out[at + 1] = -y / l; out[at + 2] = (z * c - x * s) / l;
  }

  trunkLen() {
    const { M } = this, s = SH * 3, h = HIP * 3;
    return norm(M[s] + M[s + 3] - M[h] - M[h + 3], M[s + 1] + M[s + 4] - M[h + 1] - M[h + 4], M[s + 2] + M[s + 5] - M[h + 2] - M[h + 5]) / 2;
  }

  /**
   * Turns the model's body and the camera level, a share k of the way. The model draws the body as seen along
   * the line of sight, so its lean says little about the camera. That comes from where the body is in the
   * picture: a webcam is usually a little below the chest of a standing player, and above that of a seated one.
   */
  _level(lean, k, raw = this.rawPitch, mid = this.mid) {
    const { body, I } = this, near = smooth(Math.max(I[HIP * 2 + 1], I[HIP * 2 + 3]), 0.38, 0.5);
    const rise = mix(mix(5, -4, near) * RAD, clamp(raw - lean, -0.3, 0.3), 0.25);
    body.psi += (clamp(raw - lean, -0.6, 0.6) - body.psi) * k; body.mid += (mid - body.mid) * k;
    body.tilt += (mix(rise + Math.atan2(mid, this.options.focal), LEVEL, mix(0.2, 0.5, near)) - body.tilt) * k;
  }

  /** What the guard shows about the player's stance and distance, taken over a share k of the way. */
  _stance(k) {
    const { body } = this;
    // fists up, the shoulders look narrower and the player seems farther away: it is the same spot, so correct the scale
    if (body.measured && body.stood) body.fit = clamp(body.fit * (1 + (body.stood / this.z - 1) * k), 0.8, 1.1);
    // Which way does the player stand? The model's turn and the nose over the shoulders say left or right foot
    // in front, and how narrow the shoulders look adds a little. The model is too unsure for more than that.
    const side = clamp((this.look + 3.5 * this.nose - 0.1) * 0.75, STANCE, -STANCE), thin = Math.acos(clamp(this.slim / 0.93, 0.5, 1)) - 0.45;
    body.turn += (side * (1 + clamp(thin, -0.3, 0.4) * smooth(Math.abs(side), 0.2, 0.33)) - body.turn) * k;
    body.look += (this.look - body.look) * k; body.slim += (this.slim - body.slim) * k;
  }

  _centre(k) {
    const { body } = this, g = body.centred ? k : 1, up = body.lean0 || 0;
    if (!body.centred) { body.lean0 = this.lean || 0; body.side = this.side; }
    else { body.lean0 = mix(up, this.lean, g); body.side = mix(body.side, this.side, g); }
    const h = body.hip, s = body.sh;
    h[0] = mix(h[0], this.hx, g); h[1] = mix(h[1], this.hy, g); h[2] = mix(h[2], this.hz, g);
    s[0] = mix(s[0], this.sx, g); s[1] = mix(s[1], this.sy, g); s[2] = mix(s[2], this.sz, g);
    body.centred = true;
  }

  // ================================================================ calibration

  beginCalibration() {
    const step = this._cal;
    this._defaults(); this.size = 1; this.body.turn = this.body.look = 0;   // arms out means facing the camera
    step.step = 'wide'; step.progress = 0; step.hint = HINT.wide; this.calN = 0; this.cutTime = 0;
  }

  /** Leave calibration early: sensible defaults take over and adapt by themselves. */
  /** Give up on the arms-out pose only: typical proportions stay, the guard is still learned. */
  skipStep() { if (this._cal.step === 'wide') this._toGuard(); else this.skipCalibration(); }
  skipCalibration() { this._cal.step = 'none'; this._cal.progress = 0; this._cal.hint = ''; this.settled = 0; }

  get calibration() { return this._cal; }

  _calibrate(dt) {
    const c = this._cal;
    // how fast the arms and trunk move in the picture (m/s), used to ask for stillness
    const { I, slowI } = this, k = 1 - Math.exp(-dt / 0.2);
    let far = 0;
    for (const i of STEADY) {
      const x = I[i * 2] - slowI[i * 2], y = I[i * 2 + 1] - slowI[i * 2 + 1];
      far = Math.max(far, Math.hypot(x, y)); slowI[i * 2] += x * k; slowI[i * 2 + 1] += y * k;
    }
    this.speed = far * this.z / this.options.focal / 0.2;
    if (c.step !== 'wide' && c.step !== 'guard') return;
    const wide = c.step === 'wide', why = wide ? this._wideProblem() : this._guardProblem();
    if (why) {
      // at a desk the hands never fit: go on without measuring, lengths are then learned while playing
      if (why === HINT.hands || why === HINT.elbows) this.cutTime += dt;
      if (wide && this.cutTime > CUT_MAX) { this._toGuard(); return; }
      c.hint = why; c.progress = Math.max(0, c.progress - dt / 1.2);
      if (c.progress === 0) this.calN = 0;
      return;
    }
    c.hint = HINT.good; c.progress = Math.min(1, c.progress + dt / 1.0);
    if (wide) this.body.look += (this.look - this.body.look) * pull(dt, 0.2);
    if (!wide) {   // the guard shows the camera's tilt best: settle that first, then measure the arms
      this._level(GUARD_LEAN, pull(dt, 0.12)); this._stance(pull(dt, 0.12));
      if (c.progress < 0.5) return;
    }
    this._note(wide);
    if (c.progress < 1 || this.calN < 8) return;
    if (wide) { this._learnWide(); this._toGuard(); }
    else { this._learnGuard(); c.step = 'done'; c.hint = ''; }
  }

  _toGuard() { const c = this._cal; c.step = 'guard'; c.progress = 0; c.hint = HINT.guard; this.calN = 0; this.cutTime = 0; }

  _framing() {
    const { V } = this;
    if (Math.min(V[EL], V[EL + 1]) < 0.5) return HINT.elbows;
    if (Math.min(V[WR], V[WR + 1]) < 0.45) return HINT.hands;
    return null;
  }

  _wideProblem() {
    const { I } = this, m = this.z / this.options.focal;
    const up = (i, s) => Math.abs(I[i * 2 + 1] - I[s * 2 + 1]) * m < 0.17;
    const raised = up(EL, SH) && up(EL + 1, SH + 1);
    const cut = this._framing(); if (cut) return cut;
    const spread = (k) => (I[(WR + k) * 2] - I[(SH + k) * 2]) * (k ? -1 : 1) * m;
    if (!raised || spread(0) < 0.2 || spread(1) < 0.2 || !up(WR, SH) || !up(WR + 1, SH + 1)) return HINT.wide;
    for (let k = 0; k < 2; k++) {
      const s = (SH + k) * 2, e = (EL + k) * 2, w = (WR + k) * 2;
      const ax = I[e] - I[s], ay = I[e + 1] - I[s + 1], bx = I[w] - I[e], by = I[w + 1] - I[e + 1];
      const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
      if ((ax * bx + ay * by) / (la * lb) < 0.88 || lb < la * 0.6) return HINT.straight;
    }
    return this.speed > 0.25 ? HINT.still : null;
  }

  _guardProblem() {
    const { I, V } = this, m = this.z / this.options.focal;
    if (Math.min(V[WR], V[WR + 1]) < 0.45) return HINT.guard;
    // elbows below the picture (a desk) are asked for, but not for ever
    if (Math.min(V[EL], V[EL + 1]) < 0.5 && this.cutTime < CUT_MAX) return HINT.elbows;
    const chin = mix(I[1], (I[SH * 2 + 1] + I[SH * 2 + 3]) / 2, 0.35), middle = (I[SH * 2] + I[SH * 2 + 2]) / 2;
    for (let k = 0; k < 2; k++) {
      const w = (WR + k) * 2;
      if (I[w + 1] > I[(EL + k) * 2 + 1] || Math.abs(I[w + 1] - chin) * m > 0.24 || Math.abs(I[w] - middle) * m > 0.36) return HINT.guard;
    }
    return this.speed > 0.22 ? HINT.still : null;
  }

  _note(wide) {
    const { cal, body, P, A } = this;
    if (this.calN >= CAL_MAX) return;
    const n = this.calN++;
    if (wide) {
      for (let k = 0; k < 2; k++) {
        // arms are flat to the picture: measure them at the depth of the shoulder
        const z = P[(SH + k) * 3 + 2], len = (i, j) => Math.hypot(A[i * 2] - A[j * 2], A[i * 2 + 1] - A[j * 2 + 1]) * z;
        cal[k ? 'uR' : 'uL'][n] = len(SH + k, EL + k); cal[k ? 'fR' : 'fL'][n] = len(EL + k, WR + k);
      }
      cal.z[n] = this.z; cal.pitch[n] = this.rawPitch; cal.W[n] = this._modelLen(SH, SH + 1); cal.T[n] = this.trunkLen();
      // wrists give a longer, steadier level than the shoulders alone
      const l = WR * 3, r = l + 3;
      cal.roll[n] = body.roll + this.slant * 0.6 + Math.atan2(P[l + 1] - P[r + 1], Math.hypot(P[l] - P[r], P[l + 2] - P[r + 2])) * 0.4;
    } else {
      cal.head[n] = this.nod || 0; cal.headY[n] = this.headY || 0; cal.headR[n] = this.headR || 0; cal.lean[n] = this.lean; cal.side[n] = this.side;
      for (let k = 0; k < 2; k++) { this._known(k, this.known); for (let j = 0; j < KNOWN; j++) cal[(k ? 'aR' : 'aL') + j][n] = this.known[j]; }
    }
  }

  _learnWide() {
    const { cal, body } = this, n = this.calN, get = (k) => median(cal[k], n);
    const sane = (x, lo, hi) => clamp(x, lo, hi);
    body.u[L] = sane(get('uL'), 0.16, 0.42); body.u[R] = sane(get('uR'), 0.16, 0.42);
    body.f[L] = sane(get('fL'), 0.15, 0.42); body.f[R] = sane(get('fR'), 0.15, 0.42);
    // people are close to symmetric: share half of any difference
    for (const b of [body.u, body.f]) { const m = (b[0] + b[1]) / 2; b[0] = mix(b[0], m, 0.5); b[1] = mix(b[1], m, 0.5); }
    for (let k = 0; k < 2; k++) body.f[k] = clamp(body.f[k], body.u[k] * 0.75, body.u[k] * 1.02);
    body.W = sane(get('W'), 0.24, 0.5); body.T = sane(get('T'), 0.3, 0.65);
    body.roll = clamp(get('roll'), -0.35, 0.35);
    this._level(WIDE_LEAN, 1, get('pitch')); body.levelled = 1; body.measured = true; body.stood = get('z'); this.size = 1;
    body.centred = false; this.settled = 0;
    for (const a of this.arms) a.ready = false;
  }

  _learnGuard() {
    const { cal, body, guard } = this, n = this.calN, get = (k) => median(cal[k], n);
    body.headPitch = clamp(get('head'), -0.5, 0.7); body.headYaw = clamp(get('headY'), -0.3, 0.3); body.headRoll = clamp(get('headR'), -0.2, 0.2); body.side = get('side'); body.lean0 = get('lean'); body.levelled = 2;
    // re-place the neutral spot next frame, now that the camera angle is settled
    body.centred = false; this.settled = 0.4;
    for (let k = 0; k < 2; k++) {
      const g = k ? guard.armR : guard.armL, p = k ? 'aR' : 'aL';
      g.u.set(get(p + 0), get(p + 1), get(p + 2)).normalize(); g.f.set(get(p + 3), get(p + 4), get(p + 5)).normalize(); g.h.copy(g.f);
      for (let i = 0; i < KNOWN; i++) this.known[i] = get(p + i);
      body.home[k] = null; this._keep(k, this.known, 1);
    }
    this._setHome();
  }

  _setHome() {
    const { guard, body, arms } = this;
    for (let k = 0; k < 2; k++) {
      const { u, f } = k ? guard.armR : guard.armL, a = body.u[k], b = body.f[k];
      arms[k].u.home.set([u.x, u.y, u.z]); this.d3[0] = u.x * a + f.x * b; this.d3[1] = u.y * a + f.y * b; this.d3[2] = u.z * a + f.z * b;
      arms[k].w.home.set(this.d3); arms[k].most = a + b;
    }
  }

  exportCalibration() {
    const { body, guard } = this, r = (x) => Math.round(x * 1e5) / 1e5, dir = (v) => [r(v.x), r(v.y), r(v.z)];
    return {
      v: 2, done: this._cal.step === 'done', measured: body.measured, u: body.u.map(r), f: body.f.map(r), W: r(body.W), T: r(body.T),
      roll: r(body.roll), psi: r(body.psi), tilt: r(body.tilt), mid: r(body.mid), fit: r(body.fit), turn: r(body.turn), look: r(body.look), slim: r(body.slim), seen: body.seen.map(r), back: body.back.map(r), headPitch: r(body.headPitch), headYaw: r(body.headYaw), headRoll: r(body.headRoll), home: body.home.map((h) => h && h.map(r)), lean0: r(body.lean0 || 0),
      guard: { armL: [dir(guard.armL.u), dir(guard.armL.f)], armR: [dir(guard.armR.u), dir(guard.armR.f)] },
    };
  }

  /** Restores body size and camera angle. The neutral spot is found again from the first steady second. */
  importCalibration(o) {
    const num = (x) => typeof x === 'number' && isFinite(x), pair = (a) => Array.isArray(a) && a.length === 2 && a.every((x) => num(x) && x > 0.1 && x < 0.6);
    if (!o || o.v !== 2 || !o.done || !pair(o.u) || !pair(o.f) || !['W', 'T', 'roll', 'psi', 'tilt', 'mid', 'headPitch'].every((k) => num(o[k]))) return false;
    this._defaults(); this.size = 1;
    Object.assign(this.body, { u: [...o.u], f: [...o.f], W: o.W, T: o.T, roll: o.roll, psi: o.psi, tilt: o.tilt, mid: o.mid, headPitch: o.headPitch, lean0: o.lean0 || 0, levelled: 2, measured: o.measured !== false });
    for (const k of ['armL', 'armR']) {
      const g = o.guard && o.guard[k];
      if (Array.isArray(g) && g.length === 2 && g.flat().every(num) && g.flat().length === 6) { this.guard[k].u.set(...g[0]).normalize(); this.guard[k].f.set(...g[1]).normalize(); this.guard[k].h.copy(this.guard[k].f); }
    }
    for (const k of ['fit', 'turn', 'look', 'slim', 'headYaw', 'headRoll']) if (num(o[k])) this.body[k] = o[k];
    for (const k of ['seen', 'back']) if (Array.isArray(o[k]) && o[k].length === 2 && o[k].every(num)) this.body[k] = [...o[k]];
    if (Array.isArray(o.home) && o.home.length === 2 && o.home.every((h) => Array.isArray(h) && h.length === 6 && h.every(num))) this.body.home = o.home.map((h) => [...h]);
    this._setHome();
    this._cal.step = 'done'; this._cal.progress = 1; this._cal.hint = '';
    return true;
  }

  // ================================================================ status

  _judge(dt) {
    const { V, I } = this;
    const arm = (V[EL] + V[EL + 1] + 2 * V[WR] + 2 * V[WR + 1]) / 6, core = Math.min(V[SH], V[SH + 1], V[NOSE]);
    const rate = smooth(1 / this.interval, 6, 20);
    const q = clamp(core * (0.35 + 0.65 * arm) * (0.5 + 0.5 * rate), 0, 1);
    this.quality += (q - this.quality) * (1 - Math.exp(-dt / 0.3));
    let hint = null;
    if (core < 0.65) hint = HINT.dark;
    else if (Math.min(V[EL], V[EL + 1]) < 0.35) hint = HINT.elbows;
    else if (Math.max(V[WR], V[WR + 1]) < 0.3) hint = HINT.hands;
    else if (Math.abs(I[SH * 2] - I[SH * 2 + 2]) < 0.075 && this.z > 3.6) hint = HINT.far;
    else if (Math.abs(I[0]) > 0.62) hint = HINT.side;
    this._hint(hint, dt);
  }

  /** A hint has to stay true for a moment before it is shown, and lingers a little. */
  _hint(h, dt) {
    if (h !== this.hintKey) { this.hintKey = h; this.hintTime = 0; }
    this.hintTime += dt;
    if (this.hintTime > (h ? 0.7 : 0.4)) this.showHint = h;
  }

  get status() {
    const s = this._stat, age = this.tGood < 0 ? Infinity : Math.max(0, this.clock.shown - this.tGood);
    s.ageMs = age * 1000; s.tracking = age < 0.5; s.quality = s.tracking ? this.quality : 0;
    s.hint = this.tGood < 0 || age > 0.8 ? HINT.none : this.showHint;
    s.legsVisible = s.tracking && Math.min(this.legs[0].conf, this.legs[1].conf) > 0.5;
    return s;
  }

  // ================================================================ per screen frame

  /** Upper arm and forearm directions that put the wrist `far` along n with the elbow on the side of e. */
  _bend(k, n, far, e, u, f, dt) {
    const lu = this.body.u[k], lf = this.body.f[k], nx = n[0], ny = n[1], nz = n[2], d = clamp(far, Math.abs(lu - lf) + 0.07, (lu + lf) * 0.9995);
    const a = (lu * lu - lf * lf + d * d) / (2 * d), h = Math.sqrt(Math.max(0, lu * lu - a * a));
    // a nearly straight arm has no clear elbow side: a little "down and out" keeps it from spinning ...
    let px = e[0] + (k ? 0.03 : -0.03), py = e[1] - 0.06, pz = e[2]; const o = px * nx + py * ny + pz * nz;
    px -= o * nx; py -= o * ny; pz -= o * nz;
    const clear = norm(px, py, pz) || 1e-6; px /= clear; py /= clear; pz /= clear;
    // ... and when the elbow does change sides it swings around instead of flipping over
    const c = this.arms[k].pole, oc = c[0] * nx + c[1] * ny + c[2] * nz;
    let cx = c[0] - oc * nx, cy = c[1] - oc * ny, cz = c[2] - oc * nz; const lc = norm(cx, cy, cz);
    if (lc > 0.05) {
      cx /= lc; cy /= lc; cz /= lc;
      const sx = ny * cz - nz * cy, sy = nz * cx - nx * cz, sz = nx * cy - ny * cx;       // a quarter turn on from c
      const turn = Math.atan2(px * sx + py * sy + pz * sz, px * cx + py * cy + pz * cz) * pull(dt, mix(0.06, 0.02, smooth(clear, 0.1, 0.45)));
      const ct = Math.cos(turn), st = Math.sin(turn);
      px = cx * ct + sx * st; py = cy * ct + sy * st; pz = cz * ct + sz * st;
    }
    c[0] = px; c[1] = py; c[2] = pz;
    const b = d - a;
    u.set(nx * a + px * h, ny * a + py * h, nz * a + pz * h).normalize();
    f.set(nx * b - px * h, ny * b - py * h, nz * b - pz * h).normalize();
  }

  sample(now, out) {
    const T = now / 1000, { arms, legs } = this, dt = this.clock.shown < 0 ? 1 : clamp(T - this.clock.shown, 0, 1), lost = this.tGood < 0 ? 1 : smooth(T - this.tGood, 0.25, 0.9);
    out.t = now;
    out.conf = this.tGood < 0 ? 0 : (1 - lost) * smooth(this.quality, 0.05, 0.6);
    const { x, y, z } = this.root;
    out.root.set(dead(x.at(T)[0], 0.008), dead(y.at(T)[0], 0.01), dead(z.at(T)[0], 0.03));
    toQuat(this.pelvis, T, out.pelvis); toQuat(this.torso, T, out.torso); toQuat(this.head, T, out.head);
    for (let k = 0; k < 2; k++) {
      const a = arms[k], o = k ? out.armR : out.armL;
      const w = a.w.at(T), far = norm(w[0], w[1], w[2]) || 1e-3; for (let i = 0; i < 3; i++) this.d3[i] = w[i] / far;
      this._bend(k, this.d3, Math.min(far, a.most), a.u.at(T), o.u, o.f, dt);
      const h = a.h.at(T); o.h.set(o.f.x + h[0], o.f.y + h[1], o.f.z + h[2]).normalize();
      o.conf = a.conf * (1 - Math.max(lost, a.w.fade(T)));
    }
    for (let k = 0; k < 2; k++) {
      const l = legs[k], o = k ? out.legR : out.legL, u = l.u.at(T), f = l.f.at(T);
      o.u.set(u[0], u[1], u[2]); o.f.set(f[0], f[1], f[2]); o.conf = l.conf * (1 - lost);
    }
    this.clock.shown = T;
    return out;
  }
}


function toQuat(part, T, out) {
  const y = part.yaw.at(T)[0] / 2, p = part.pitch.at(T)[0] / 2, r = part.roll.at(T)[0] / 2;
  const cy = Math.cos(y), sy = Math.sin(y), cp = Math.cos(p), sp = Math.sin(p), cr = Math.cos(r), sr = Math.sin(r);
  out.set(sp * cy * cr + cp * sy * sr, cp * sy * cr - sp * cy * sr, cp * cy * sr - sp * sy * cr, cp * cy * cr + sp * sy * sr);
}

/** Soft dead zone: nothing below r, no jump at the edge. */
function dead(x, r) { const a = Math.abs(x); return a <= r ? 0 : Math.sign(x) * (a - r * Math.exp((r - a) / (2 * r))); }
