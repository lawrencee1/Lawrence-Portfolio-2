// Accuracy tests for the pose solver: a synthetic boxer with known poses, seen by a synthetic webcam
// (solver-human.mjs), plus one real photo. Run with: node --test tests/solver.test.mjs
// Every measured number is printed in a table at the end, next to the limit it has to meet.
//
// The synthetic webcam was corrected after watching the real MediaPipe on filmed people (solver.film.test.mjs):
// its wrists sit too close to the camera and its forearm depth says next to nothing. A fist's distance in a guard
// is therefore assumed, not measured, and a punch shows only once the elbow lifts or the forearm looks short. The
// limits for the forearm in a guard and for the first half of a punch are set for that evidence.
//
// Once calibrated, depth and the turn of the chest come from a small network (js/track/lift.js) that learned from
// filmed drawn people and never saw this boxer. The rules before it were tuned on him: they knew his guard and
// threw the glove out to full reach on the first sign of a punch. On the filmed people that habit made three times
// as many false punches, so a few limits here are wider than they once were: the last tenth of a straight punch (a
// fist is shown out when it is seen out, not when it is guessed), the end of a hook and the turn of the chest when
// the camera looks up steeply.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/three.bundle.min.js';
import { PoseSolver } from '../js/track/solver.js';
import * as H from './solver-human.mjs';

const { RAD, BODY, V, quat, pulse, guard, angle, qAngle, wristDir, extension } = H;
const HZ = 120, rows = [];
/** Notes a number for the table and checks it: below max, and above min when one is given. */
function check(what, value, unit, max, min = -Infinity) {
  rows.push([what, value, unit, min === -Infinity ? `< ${max}` : `${min} to ${max}`]);
  assert.ok(value <= max && value >= min, `${what}: ${value.toFixed(3)} ${unit}, wanted ${min} to ${max}`);
}
after(() => {
  const w = Math.max(...rows.map((r) => r[0].length));
  console.log(['', ...rows.map(([a, v, u, lim]) => `  ${a.padEnd(w)}  ${v.toFixed(Math.abs(v) < 10 ? 2 : 1).padStart(7)} ${u.padEnd(6)} ${lim}`), ''].join('\n'));
});

const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, rms = (a) => Math.sqrt(mean(a.map((x) => x * x)));
const peak = (a) => a.reduce((x, y) => (Math.abs(y) > Math.abs(x) ? y : x), 0);
const spread = (a) => { const m = mean(a); return rms(a.map((x) => x - m)); };

/** A solver that has been through calibration, or has only watched for four seconds. */
function ready(cam, { calibrate = true, options } = {}) {
  const s = new PoseSolver(); Object.assign(s.options, options);
  if (!calibrate) return { s, t: H.play(s, cam, () => {}, { ms: 4000 }) };
  s.beginCalibration();
  let t = H.play(s, cam, (_, p) => H.copyPose(p, H.wide()), { ms: 2200 });
  t = H.play(s, cam, () => {}, { from: t, ms: 2600 });
  assert.equal(s.calibration.step, 'done', `calibration stuck: ${s.calibration.hint}`);
  return { s, t };
}

/** Milliseconds by which curve b trails curve a (both at HZ), from the best fitting shift. */
function lag(a, b) {
  const miss = (k) => { let e = 0, n = 0; for (let i = 20; i < a.length - 20; i++) if (i + k >= 0 && i + k < b.length) { e += (b[i + k] - a[i]) ** 2; n++; } return e / n; };
  let k = -8; for (let i = -8; i < 25; i++) if (miss(i) < miss(k)) k = i;
  const x = miss(k - 1), y = miss(k), z = miss(k + 1);
  return (k + (x - z) / (2 * (x - 2 * y + z) || 1)) * 1000 / HZ;
}
/** When curve a first passes share q of its own top, against curve b reaching the same height. */
function crossing(a, b, q) {
  const goal = q * Math.max(...a), at = (c) => { const i = c.findIndex((x, n) => n && x >= goal && c[n - 1] < goal); return i < 0 ? 999 : (i - 1 + (goal - c[i - 1]) / (c[i] - c[i - 1])) * 1000 / HZ; };
  return at(b) - at(a);
}
const wristAt = (a) => a.u.clone().multiplyScalar(BODY.u).addScaledVector(a.f, BODY.f);

/** Throws punches and measures them. side 1 is the right hand. */
function punches(make, side, { cam: camOpt = {}, seeds = [1, 2, 3], reps = 4, out = 180, hold = 90, back = 240, ...opt } = {}) {
  const r = { l50: [], l90: [], lag: [], top: [], end: [], past: [], err: [], jump: [] }, home = wristAt(side ? guard().armR : guard().armL);
  for (const seed of seeds) {
    const cam = new H.Webcam({ seed: seed + 10, ...camOpt }); let { s, t } = ready(cam, opt);
    for (let i = 0; i < reps; i++) {
      const A = [], B = [], E = [], end = []; let top = 0, past = 0, jump = 0, real = 0, prev = null, was = null;
      const from = 250 + i * 7, held = from + out, full = make(guard(), side, 1), goal = wristDir(side ? full.armR : full.armL);
      const start = home.clone().normalize(), across = start.clone().cross(goal).normalize(), on = across.clone().cross(goal);   // the way the fist was going
      t = H.play(s, cam, (k, p) => make(p, side, pulse(k, from, out, hold, back)), { from: t + i * 3.3, ms: 1100, hz: HZ, each: (_, o, g, k) => {
        const a = side ? o.armR : o.armL, b = side ? g.armR : g.armL, wa = wristAt(a), wb = wristAt(b);
        A.push(wb.distanceTo(home)); B.push(wa.distanceTo(home)); E.push(wa.distanceTo(wb));
        if (k > from + out / 2 && k < held + hold + back / 2) { top = Math.max(top, extension(a)); past = Math.max(past, Math.asin(wa.clone().normalize().dot(on)) / RAD); }
        if (k > held + hold - 25 && k < held + hold + 5) end.push(angle(wristDir(a), wristDir(b)));
        if (prev) { jump = Math.max(jump, angle(a.f, prev)); real = Math.max(real, angle(b.f, was)); }
        prev = a.f.clone(); was = b.f.clone();
      } });
      r.l50.push(crossing(A, B, 0.5)); r.l90.push(crossing(A, B, 0.9)); r.lag.push(lag(A, B)); r.top.push(top); r.past.push(past);
      r.end.push(mean(end)); r.err.push(rms(E) * 100); r.jump.push(jump / real);
    }
  }
  return { l50: mean(r.l50), l90: mean(r.l90), lag: mean(r.lag), top: Math.min(...r.top), topMean: mean(r.top), end: mean(r.end), past: mean(r.past), err: mean(r.err), jump: mean(r.jump) };
}

/** Holds a guard and measures how still and how right the answer is. */
function rest({ cam: camOpt = {}, seeds = [1, 2, 3], ms = 4000, ...opt } = {}) {
  const r = { u: [], f: [], torso: [], head: [], root: [], bu: [], bf: [], pitch: [], roll: [], turn: [] };
  for (const seed of seeds) {
    const cam = new H.Webcam({ seed, ...camOpt }), { s, t } = ready(cam, opt), S = { u: [[], []], f: [[], []], torso: [], head: [], root: [] }, e = new THREE.Euler();
    H.play(s, cam, () => {}, { from: t + 400, ms, hz: 60, each: (_, o, g) => {
      for (let k = 0; k < 2; k++) {
        const a = k ? o.armR : o.armL, b = k ? g.armR : g.armL;
        S.u[k].push(a.u.clone()); S.f[k].push(a.f.clone()); r.bu.push(angle(a.u, b.u)); r.bf.push(angle(a.f, b.f));
      }
      S.torso.push(o.torso.clone()); S.head.push(o.head.clone()); S.root.push(o.root.clone());
      e.setFromQuaternion(o.torso, 'YXZ'); r.pitch.push(e.x / RAD + 6); r.turn.push(e.y / RAD + 14); r.roll.push(e.z / RAD);
    } });
    for (const j of ['u', 'f']) for (const v of S[j]) { const m = v.reduce((a, b) => a.add(b), V(0, 0, 0)).normalize(); r[j].push(rms(v.map((x) => angle(x, m)))); }
    for (const j of ['torso', 'head']) { const m = S[j].reduce((a, q) => a.set(a.x + q.x, a.y + q.y, a.z + q.z, a.w + q.w), new THREE.Quaternion(0, 0, 0, 0)).normalize(); r[j].push(rms(S[j].map((q) => qAngle(q, m)))); }
    r.root.push(1000 * Math.hypot(spread(S.root.map((v) => v.x)), spread(S.root.map((v) => v.y)), spread(S.root.map((v) => v.z))));
  }
  const o = {}; for (const k in r) o[k] = mean(r[k]);
  return o;
}

/** A body move: how late, how far, for one number read from the pose. */
function move(motion, get, { cam: camOpt = {}, seeds = [1, 2, 3], ...opt } = {}) {
  const L = [], top = []; let want = 0;
  for (const seed of seeds) {
    const cam = new H.Webcam({ seed: seed + 20, ...camOpt }), { s, t } = ready(cam, opt), A = [], B = [];
    H.play(s, cam, motion, { from: t + 300, ms: 1600, hz: HZ, each: (_, o, g) => { A.push(get(g)); B.push(get(o)); } });
    L.push(lag(A, B)); top.push(peak(B)); want = peak(A);
  }
  return { lag: mean(L), top: mean(top), want };
}
const headAt = (p, axis) => p.root[axis] + V(0, 0.6, 0).applyQuaternion(p.torso)[axis] - (axis === 'y' ? 0.6 : 0);
const pitch = (p) => new THREE.Euler().setFromQuaternion(p.torso, 'YXZ').x / RAD;
const slip = (side) => (t, p) => { const k = pulse(t, 300, 280, 250, 320); p.torso.multiply(quat(-8 * k, 0, -22 * side * k)); p.root.x = 0.08 * side * k; p.root.y = -0.04 * k; };
const duck = (t, p) => { const k = pulse(t, 300, 300, 300, 350); p.root.y = -0.28 * k; p.root.z = 0.03 * k; p.torso.multiply(quat(-10 * k, 0, 0)); };
const lean = (t, p) => { const k = pulse(t, 300, 320, 300, 350); p.root.z = 0.1 * k; p.torso.multiply(quat(-38 * k, 0, 0)); p.head.multiply(quat(10 * k, 0, 0)); };

const DESK = { seated: true, distance: 0.95, height: 0.95, tilt: 14 };   // hips and elbows near the edge, wide arms do not fit

// ================================================================ a real photo

// MediaPipe's answer for a photo of a man with both arms straight out, facing the camera (16:9 picture)
const PHOTO = {
  image: [0.472, 0.423, 1,  0.477, 0.409, 1,  0.48, 0.409, 1,  0.482, 0.408, 1,  0.473, 0.411, 1,  0.472, 0.411, 1,  0.472, 0.411, 1,  0.495, 0.411, 1,  0.479, 0.413, 1,  0.479, 0.435, 1,  0.473, 0.436, 1,  0.534, 0.476, 1,  0.462, 0.483, 1,  0.6, 0.478, 0.999,  0.401, 0.471, 0.993,  0.656, 0.466, 0.995,  0.344, 0.453, 0.993,  0.671, 0.463, 0.982,  0.326, 0.452, 0.976,  0.672, 0.459, 0.985,  0.325, 0.449, 0.98,  0.667, 0.46, 0.987,  0.33, 0.451, 0.984,  0.518, 0.687, 0.995,  0.472, 0.678, 0.999,  0.588, 0.79, 0.987,  0.389, 0.709, 0.994,  0.658, 0.886, 0.988,  0.384, 0.873, 0.988],
  world: [-0.099, -0.589, -0.215,  -0.093, -0.629, -0.216,  -0.092, -0.63, -0.215,  -0.092, -0.63, -0.214,  -0.114, -0.621, -0.197,  -0.114, -0.622, -0.198,  -0.114, -0.623, -0.198,  0.003, -0.636, -0.174,  -0.093, -0.612, -0.1,  -0.053, -0.573, -0.2,  -0.081, -0.564, -0.175,  0.182, -0.483, -0.102,  -0.153, -0.488, -0.069,  0.406, -0.478, -0.131,  -0.412, -0.487, -0.047,  0.645, -0.486, -0.213,  -0.621, -0.497, -0.155,  0.708, -0.492, -0.224,  -0.68, -0.501, -0.174,  0.713, -0.501, -0.256,  -0.677, -0.519, -0.203,  0.66, -0.487, -0.229,  -0.629, -0.499, -0.176,  0.108, 0.01, -0.032,  -0.108, -0.011, 0.033,  0.349, 0.236, -0.092,  -0.462, 0.047, -0.088,  0.681, 0.442, -0.018,  -0.459, 0.409, 0.007],
};
/** shift moves the man sideways in the picture (share of its width). MediaPipe's world landmarks stay the same then. */
function photo(world = PHOTO.world, shift = 0) {
  const image = new Float32Array(132), out = new Float32Array(132);
  for (let i = 0; i < 29; i++) { image.set([PHOTO.image[i * 3] + shift, PHOTO.image[i * 3 + 1], 0, PHOTO.image[i * 3 + 2]], i * 4); out.set([world[i * 3], world[i * 3 + 1], world[i * 3 + 2], PHOTO.image[i * 3 + 2]], i * 4); }
  return { type: 'pose', inferMs: 20, image, world: out };
}
test('real photo: arms straight out sideways, each on its own side', () => {
  // a second reading of the same photo at another size
  const other = PHOTO.world.slice();
  for (const [i, p] of [[11, [0.172, -0.498, -0.086]], [12, [-0.158, -0.494, -0.052]], [13, [0.406, -0.495, -0.119]], [14, [-0.432, -0.492, -0.033]], [15, [0.647, -0.486, -0.204]],
    [16, [-0.651, -0.504, -0.137]], [23, [0.105, 0.009, -0.031]], [24, [-0.105, -0.009, 0.032]], [0, [-0.109, -0.589, -0.195]]]) other.splice(i * 3, 3, ...p);
  // (he holds them 10 to 14 degrees forward in the model's own numbers, so 0 is not the right answer)
  for (const [name, world] of [['', PHOTO.world], [' (2nd reading)', other]]) {
    const s = new PoseSolver(), out = H.makePose(), frame = photo(world);
    for (let i = 0; i < 90; i++) { s.push({ ...frame, t: 100 + i * 33 }, 16 / 9); s.sample(140 + i * 33, out); }
    check(`photo${name}: left arm off straight left`, angle(wristDir(out.armL), V(-1, 0, 0)), 'deg', 20);
    check(`photo${name}: right arm off straight right`, angle(wristDir(out.armR), V(1, 0, 0)), 'deg', 20);
    check(`photo${name}: arm extension`, Math.min(extension(out.armL), extension(out.armR)), '', 1.001, 0.94);
    check(`photo${name}: trunk off upright`, angle(V(0, 1, 0).applyQuaternion(out.torso), V(0, 1, 0)), 'deg', 9);
    assert.ok(out.conf > 0.9 && out.armL.conf > 0.9 && out.armR.conf > 0.9);
  }
});

test('real photo: standing to one side gives the same pose', () => {
  const poses = [0, -0.226, 0.226].map((shift) => {
    const s = new PoseSolver(), out = H.makePose(), frame = photo(PHOTO.world, shift);
    for (let i = 0; i < 90; i++) { s.push({ ...frame, t: 100 + i * 33 }, 16 / 9); s.sample(140 + i * 33, out); }
    return out;
  });
  for (const [name, p] of [['left', poses[1]], ['right', poses[2]]]) {
    check(`photo, man at the ${name}: torso against middle`, qAngle(p.torso, poses[0].torso), 'deg', 6); check(`photo, man at the ${name}: head against middle`, qAngle(p.head, poses[0].head), 'deg', 9);
  }
});

// ================================================================ accuracy after calibration

test('a resting guard is steady and right', () => {
  const r = rest();
  check('guard: upper arm jitter', r.u, 'deg', 1.1); check('guard: forearm jitter', r.f, 'deg', 1.3);
  check('guard: torso jitter', r.torso, 'deg', 2); check('guard: head jitter', r.head, 'deg', 4.2); check('guard: root jitter', r.root, 'mm', 7);
  check('guard: upper arm error', r.bu, 'deg', 5); check('guard: forearm error', r.bf, 'deg', 8);
});

test('straight punches: fast, straight, on the right hand', () => {
  for (const [name, side] of [['jab (left)', 0], ['cross (right)', 1]]) {
    const r = punches(H.straight, side);
    check(`${name}: delay at half way`, r.l50, 'ms', side ? 92 : 78); check(`${name}: delay at 90 %`, r.l90, 'ms', 125);
    check(`${name}: extension at the peak`, r.top, '', 1.001, 0.96); check(`${name}: aim error when landed`, r.end, 'deg', 4);
    check(`${name}: overshoot`, r.past, 'deg', 9); check(`${name}: fist error, whole punch`, r.err, 'cm', 9);
    check(`${name}: largest step against truth`, r.jump, 'x', 4);     // on the recorded people it is under 2
  }
});

test('a straight punch at the camera reads as straight along -z', () => {
  const cam = new H.Webcam({ seed: 4, drop: 0 }), { s, t } = ready(cam); let ext = 0, off = 0, n = 0;
  H.play(s, cam, (k, p) => H.straight(p, 1, pulse(k, 200, 180, 900, 200)), { from: t, ms: 1100, each: (_, o, g, k) => { if (k > 700) { ext += extension(o.armR); off += angle(wristDir(o.armR), wristDir(g.armR)); n++; } } });
  check('held cross: extension', ext / n, '', 1.001, 0.97); check('held cross: aim error', off / n, 'deg', 4);
});

test('hooks', () => {
  for (const [name, side] of [['left hook', 0], ['right hook', 1]]) {
    const r = punches(H.hook, side, { out: 240, back: 280 });
    check(`${name}: delay at half way`, r.l50, 'ms', 98); check(`${name}: aim error when landed`, r.end, 'deg', 12);
    check(`${name}: overshoot`, r.past, 'deg', 9); check(`${name}: fist error, whole punch`, r.err, 'cm', 14);
  }
});

test('moving one hand leaves the other alone', () => {
  for (const side of [0, 1]) {
    const cam = new H.Webcam({ seed: 6 + side }), { s, t } = ready(cam); let own = 0, other = 0;
    H.play(s, cam, (k, p) => H.straight(p, side, pulse(k, 200, 180, 300, 240), { yaw: 0 }), { from: t, ms: 1100, each: (_, o, g) => {
      own = Math.max(own, extension(side ? o.armR : o.armL)); other = Math.max(other, angle(wristDir(side ? o.armL : o.armR), wristDir(side ? g.armL : g.armR)));
    } });
    assert.ok(own > 0.96); check(`${side ? 'left' : 'right'} hand while the ${side ? 'right' : 'left'} punches: error`, other, 'deg', 9);
  }
});

test('slips and ducks', () => {
  const l = move(slip(-1), (p) => headAt(p, 'x')), r = move(slip(1), (p) => headAt(p, 'x')), d = move(duck, (p) => p.root.y), b = move(lean, (p) => headAt(p, 'y')), a = move(lean, pitch);
  assert.ok(l.top < 0 && r.top > 0, 'slips go to the right side');
  check('slip left: head, share of the truth', l.top / l.want, '', 1.12, 0.88); check('slip right: head, share of the truth', r.top / r.want, '', 1.12, 0.88);
  check('slip: delay', (l.lag + r.lag) / 2, 'ms', 95);
  check('duck by the knees: depth, share of the truth', d.top / d.want, '', 1.12, 0.88); check('duck by the knees: delay', d.lag, 'ms', 75);
  check('duck by leaning: head, share of the truth', b.top / b.want, '', 1.25, 0.8); check('duck by leaning: angle, share of the truth', a.top / a.want, '', 1.15, 0.85); check('duck by leaning: delay', a.lag, 'ms', 100);
});

// ================================================================ cameras and places

test('camera height, tilt and roll are taken out', () => {
  for (const [name, cam] of [['level camera', { height: 1.3, tilt: 0 }], ['laptop looking up 22', { height: 0.75, tilt: 22 }], ['shelf looking down 10', { height: 1.6, tilt: -10 }], ['rolled 5', { roll: 5 }], ['player off to one side', { offX: 0.45 }], ['player off to the other', { offX: -0.45 }]]) {
    const r = rest({ cam, seeds: [1, 2], ms: 2000 }), p = punches(H.straight, 1, { cam, seeds: [1], reps: 2 });
    check(`${name}: trunk lean error`, Math.abs(r.pitch), 'deg', 6); check(`${name}: trunk tilt error`, Math.abs(r.roll), 'deg', 2);
    check(`${name}: trunk turn error`, Math.abs(r.turn), 'deg', 7.5); check(`${name}: cross aim error`, p.end, 'deg', 13); check(`${name}: cross extension`, p.top, '', 1.001, 0.95);
  }
});

test('other lenses, distances and frame rates', () => {
  for (const [name, cam] of [['60 degree lens', { hfov: 60, distance: 2.3 }], ['82 degree lens', { hfov: 82 }], ['close, 1.6 m', { distance: 1.6, tilt: 8, hfov: 78 }], ['far, 3 m', { distance: 3 }], ['4:3 camera', { aspect: 4 / 3, hfov: 56 }], ['20 fps', { fps: 20 }], ['twice the noise', { noise: 2 }], ['10 % lost frames', { drop: 0.1 }]]) {
    const r = rest({ cam, seeds: [2], ms: 2000 }), p = punches(H.straight, 0, { cam, seeds: [2], reps: 2 });
    check(`${name}: forearm jitter`, r.f, 'deg', 2.6); check(`${name}: jab extension`, p.top, '', 1.001, 0.94); check(`${name}: jab aim error`, p.end, 'deg', 9);
  }
});

test('at a desk: hips out of the picture', () => {
  const opt = { cam: DESK, calibrate: false, seeds: [1, 2] }, r = rest(opt), p = punches(H.straight, 0, { ...opt, reps: 3 });
  check('desk: trunk turn error', Math.abs(r.turn), 'deg', 8); check('desk: trunk tilt error', Math.abs(r.roll), 'deg', 3); check('desk: torso jitter', r.torso, 'deg', 3.2);
  check('desk: forearm error', r.bf, 'deg', 24); check('desk: jab extension', p.top, '', 1.001, 0.93); check('desk: jab delay at half way', p.l50, 'ms', 70);
  const d = move(duck, (q) => q.root.y, opt), s = move(slip(1), (q) => headAt(q, 'x'), opt);
  check('desk: duck, share of the truth', d.top / d.want, '', 1.2, 0.75); check('desk: slip, share of the truth', s.top / s.want, '', 1.2, 0.7);
});

test('without calibration', () => {
  const r = rest({ calibrate: false }), p = punches(H.straight, 1, { calibrate: false, seeds: [1, 2] });
  check('no calibration: upper arm error', r.bu, 'deg', 7); check('no calibration: forearm error', r.bf, 'deg', 8);
  check('no calibration: cross extension', p.top, '', 1.001, 0.95); check('no calibration: cross delay at half way', p.l50, 'ms', 80); check('no calibration: cross aim error', p.end, 'deg', 6);
});

test('legs are reported only when they are in the picture', () => {
  const far = new H.Webcam({ seed: 5, height: 0.9, distance: 3.6, tilt: 2 }), a = ready(far), out = H.makePose(), g = guard();
  far.joints(g); a.s.sample(a.t, out);
  assert.ok(a.s.status.legsVisible && out.legL.conf > 0.8 && out.legR.conf > 0.8);
  check('legs: worst error', Math.max(angle(out.legL.u, g.legL.u), angle(out.legR.u, g.legR.u), angle(out.legL.f, g.legL.f), angle(out.legR.f, g.legR.f)), 'deg', 12);
  const b = ready(new H.Webcam({ seed: 5 })); b.s.sample(b.t, out);
  assert.ok(!b.s.status.legsVisible && out.legL.conf === 0 && out.legR.conf === 0);
});

// ================================================================ things that go wrong

const rewrite = (fr, edit) => { const f = { ...fr, image: fr.image.slice(), world: fr.world.slice() }; edit(f.image, f.world); return f; };
const trade = (fr, list) => rewrite(fr, (im, w) => { for (const a of [im, w]) for (const i of list) for (let j = 0; j < 4; j++) { const x = a[i * 4 + j]; a[i * 4 + j] = a[i * 4 + 4 + j]; a[i * 4 + 4 + j] = x; } });
const worst = (o, g) => Math.max(angle(o.armL.f, g.armL.f), angle(o.armR.f, g.armR.f), angle(o.armL.u, g.armL.u), angle(o.armR.u, g.armR.u));

test('single wild frames and left/right mix-ups do not show', () => {
  for (const [name, mutate] of [
    ['wrist jumps for one frame', (fr, i) => (i === 20 || i === 50 ? rewrite(fr, (im, w) => { im[64] = im[65] = 0.9; w[65] += 0.6; }) : null)],
    ['whole body mirrored for 3 frames', (fr, i) => (i >= 20 && i < 23 ? trade(fr, [7, 11, 13, 15, 17, 19, 21, 23, 25, 27]) : null)],
    ['wrists traded for 2 frames', (fr, i) => (i >= 20 && i < 22 ? trade(fr, [15, 17, 19, 21]) : null)],
    ['a frame of NaN', (fr, i) => (i === 20 ? rewrite(fr, (im) => im.fill(NaN)) : null)],
  ]) {
    const cam = new H.Webcam({ seed: 5, drop: 0 }), { s, t } = ready(cam); let far = 0;
    H.play(s, cam, () => {}, { from: t, ms: 2300, mutate, each: (_, o, g) => { far = Math.max(far, worst(o, g)); } });
    check(`${name}: worst arm error`, far, 'deg', 11);
  }
});

test('leaving the picture: hold, ease to guard, quick return', () => {
  const cam = new H.Webcam({ seed: 5, drop: 0 }), { s, t } = ready(cam), at = {}; let step = 0, prev = null, back = 0;
  H.play(s, cam, (k, p) => H.straight(p, 1, pulse(k, 100, 180, 9000, 200)), { from: t, ms: 3500, mutate: (fr, i) => (i >= 20 && i < 65 ? { ...fr, world: null, image: null } : null), each: (_, o, g, k) => {
    const e = extension(o.armR), w = wristDir(o.armR); if (prev) step = Math.max(step, angle(w, prev)); prev = w;
    for (const q of [750, 1600]) if (!at[q] && k > q) at[q] = { e, conf: o.conf, tracking: s.status.tracking, hint: s.status.hint };
    if (!back && k > 2230 && worst(o, g) < 12 && e > 0.95 && o.conf > 0.5) back = k - 2230;
  } });
  assert.ok(at[750].e > 0.95, 'holds the last pose at first');
  assert.ok(at[1600].conf < 0.05 && !at[1600].tracking && at[1600].hint, 'then says so');
  check('lost for 1.5 s: extension after easing to guard', at[1600].e, '', 0.6);
  check('lost for 1.5 s: back on the player after', back || 9999, 'ms', 300); check('lost for 1.5 s: largest step in one drawn frame', step, 'deg', 15);
});

test('a hidden wrist or elbow', () => {
  let cam = new H.Webcam({ seed: 5, drop: 0 }), { s, t } = ready(cam), far = 0, low = 1, last;
  H.play(s, cam, () => {}, { from: t, ms: 3600, hide: (k) => (k > 600 && k < 2400 ? [16, 18, 20, 22] : null), each: (_, o, g) => { far = Math.max(far, worst(o, g)); low = Math.min(low, o.armR.conf); last = o.armR.conf; } });
  assert.ok(low < 0.05 && last > 0.9, 'confidence drops and returns'); check('wrist hidden for 1.8 s: worst arm error', far, 'deg', 12);
  cam = new H.Webcam({ seed: 5, drop: 0 }); ({ s, t } = ready(cam)); let top = 0;
  H.play(s, cam, (k, p) => H.straight(p, 1, pulse(k, 500, 180, 120, 240)), { from: t, ms: 1400, hide: (k) => (k > 200 ? [14] : null), each: (_, o) => { top = Math.max(top, extension(o.armR)); } });
  check('elbow hidden: cross extension', top, '', 1.001, 0.9);
});

// ================================================================ calibration and the interface

/** Same shape, numbers equal to within rounding. */
const near = (a, b) => (typeof a === 'number' ? Math.abs(a - b) < 3e-5 : a && typeof a === 'object' ? Object.keys(b).every((k) => near(a[k], b[k])) : a === b);

test('calibration: asks for the right thing, survives saving, never gets stuck', () => {
  const cam = new H.Webcam({ seed: 8 }), s = new PoseSolver();
  assert.equal(s.calibration.step, 'none');
  s.beginCalibration(); assert.equal(s.calibration.step, 'wide');
  let t = H.play(s, cam, () => {}, { ms: 1500 });
  assert.equal(s.calibration.step, 'wide'); assert.match(s.calibration.hint, /arms straight out/);
  t = H.play(s, cam, (_, p) => H.copyPose(p, H.wide()), { from: t, ms: 2200 }); assert.equal(s.calibration.step, 'guard');
  t = H.play(s, cam, () => {}, { from: t, ms: 2400 }); assert.equal(s.calibration.step, 'done');
  // lengths come out in the model's metres (0.94 of the synthetic boxer's)
  check('calibration: upper arm length error', 100 * Math.abs(mean(s.body.u) / (BODY.u * 0.94) - 1), '%', 6); check('calibration: forearm length error', 100 * Math.abs(mean(s.body.f) / (BODY.f * 0.94) - 1), '%', 6);

  const saved = JSON.parse(JSON.stringify(s.exportCalibration())), other = new PoseSolver();
  assert.ok(other.importCalibration(saved)); assert.equal(other.calibration.step, 'done'); assert.ok(near(other.exportCalibration(), saved));
  for (const bad of [null, {}, { v: 1, done: true }, { ...saved, u: ['a', 1] }]) assert.equal(new PoseSolver().importCalibration(bad), false);

  // arms do not fit at a desk: it says so, then goes on without them
  const d = new PoseSolver(), desk = new H.Webcam({ seed: 8, ...DESK }); d.beginCalibration();
  t = H.play(d, desk, (_, p) => H.copyPose(p, H.wide()), { ms: 3000 }); assert.match(d.calibration.hint, /Step back/);
  t = H.play(d, desk, (_, p) => H.copyPose(p, H.wide()), { from: t, ms: 6000 }); assert.equal(d.calibration.step, 'guard');
  H.play(d, desk, () => {}, { from: t, ms: 3000 }); assert.equal(d.calibration.step, 'done');
});

test('nobody there yet: a guard with no confidence, and a hint', () => {
  const s = new PoseSolver(), out = H.makePose(); s.push({ type: 'pose', t: 5, world: null, image: null }, 16 / 9);
  s.sample(20, out); assert.equal(out.conf, 0); assert.equal(s.status.tracking, false); assert.match(s.status.hint, /Step into view/);
  assert.ok(angle(out.armL.f, H.makePose().armL.f) < 8);
});
