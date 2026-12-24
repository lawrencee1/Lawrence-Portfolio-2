// The small network that tells how deep each elbow and wrist is (js/track/lift.js).
// Run with: node --test tests/lift.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Lift, INPUTS } from '../js/track/lift.js';
import { NET } from '../js/track/lift-weights.js';
import { PoseSolver } from '../js/track/solver.js';
import * as H from './solver-human.mjs';

const ARM = 54;      // cm, a usual arm: the network answers in arm lengths
const swap = (i) => (i === 0 ? 0 : i < 7 ? (i < 4 ? i + 3 : i - 3) : i & 1 ? i + 1 : i - 1);
/** The same frame in a mirror: left is right, and the picture runs the other way. */
function mirror(fr) {
  const f = { ...fr, image: new Float32Array(132), world: new Float32Array(132) };
  for (let i = 0; i < 33; i++) for (let j = 0; j < 4; j++) {
    const a = fr.image[swap(i) * 4 + j], b = fr.world[swap(i) * 4 + j];
    f.image[i * 4 + j] = j ? a : 1 - a; f.world[i * 4 + j] = j ? b : -b;
  }
  return f;
}
/** Plays frames of a boxer into a new solver and hands each answer over. */
function watch(motion, { ms = 2500, edit = (f) => f, noise = 0, each } = {}) {
  const cam = new H.Webcam({ seed: 3, drop: 0, noise }), s = new PoseSolver(), pose = H.makePose(), out = H.makePose();
  for (let t = 0, i = 0; t < ms; t += 1000 / 30, i++) {
    H.copyPose(pose, H.guard()); motion(t, pose); s.push(edit(cam.frame(pose, t), i), cam.aspect); s.sample(t + 40, out);
    if (each) each(s, t, out);
  }
  return s;
}
const answers = (s) => s.lift.out.map((o) => [...o]);
const jab = (t, p) => H.straight(p, 0, H.pulse(t, 2000, 180, 90, 240));

test('the weights fit the network, and others are turned down', () => {
  let from = INPUTS; for (const { w, b } of NET) { assert.equal(w.length, from * b.length); from = b.length; }
  assert.equal(from, 13); assert.ok(NET.every((l) => [...l.w, ...l.b].every(Number.isFinite)));
  assert.ok(new Lift().net);
  assert.equal(new Lift([{ w: new Array(47 * 8).fill(0), b: new Array(8).fill(0) }]).net, null);
  // without weights the solver goes on in the old way
  const s = new PoseSolver(); s.lift = new Lift(null); const cam = new H.Webcam({ seed: 3 }), out = H.makePose();
  H.play(s, cam, () => {}, { ms: 3000 }); s.sample(3000, out); assert.equal(s.lifted, 0); assert.ok(H.extension(out.armR) > 0.2 && out.armR.conf > 0.5);
});

test('a mirrored boxer gives mirrored answers', () => {
  const a = [], b = [];
  watch(jab, { each: (s) => a.push(answers(s)) }); watch(jab, { edit: mirror, each: (s) => b.push(answers(s)) });
  // each arm's answers are in terms of "own side", so they change places and are otherwise the same
  a.forEach(([l, r], i) => { for (let j = 0; j < 13; j++) { assert.ok(Math.abs(l[j] - b[i][1][j]) < 0.02, `left ${j} at ${i} ${l[j]} ${b[i][1][j]}`); assert.ok(Math.abs(r[j] - b[i][0][j]) < 0.02, `right ${j} at ${i}`); } });
});

test('a still player gives a still answer, a shaky picture hardly moves it', () => {
  for (const [noise, most] of [[0, 0.05], [1, 2.5]]) {
    const z = [[], []]; watch(() => {}, { noise, ms: 4000, each: (s, t) => { if (t > 1500) z.forEach((a, k) => a.push(s.lift.out[k][1] * ARM)); } });
    for (const a of z) { const m = a.reduce((x, y) => x + y) / a.length, sd = Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length); assert.ok(sd < most, `wrist depth wanders ${sd.toFixed(2)} cm`); }
  }
});

test('a fist that goes at the camera is seen to come, and to go on coming', () => {
  const z = {}; let soon = 0; watch(jab, { ms: 2350, each: (s, t) => { z[t < 1900 ? 'guard' : 'out'] = s.lift.out[0][1]; if (t > 2030 && t < 2130) soon = Math.min(soon, s.lift.out[0][10]); } });
  assert.ok(z.out < -0.8 && z.guard > -0.65, `guard ${z.guard}, out ${z.out}`); assert.ok(soon < -0.1, `80 ms ahead: ${soon}`);
});

test('nothing that comes out of a camera makes it answer with nonsense', () => {
  const spoil = {
    'NaN in the wrists': (f) => { for (const i of [15, 16, 19, 20]) f.image[i * 4] = f.world[i * 4 + 2] = NaN; },
    'nothing sure': (f) => { for (let i = 13; i < 33; i++) f.image[i * 4 + 3] = f.world[i * 4 + 3] = 0; },
    'all in one point': (f) => { for (let i = 13; i < 33; i++) { f.image[i * 4] = f.image[i * 4 + 1] = 0.5; f.world[i * 4] = f.world[i * 4 + 1] = f.world[i * 4 + 2] = 0; } },
    'far outside': (f) => { for (let i = 13; i < 23; i++) { f.image[i * 4] = 40; f.world[i * 4 + 2] = -9; } },
  };
  for (const [what, edit] of Object.entries(spoil)) {
    const all = (o) => [o.armL.u, o.armL.f, o.armR.u, o.armR.f, o.root].every((v) => [v.x, v.y, v.z].every(Number.isFinite)) && [o.torso, o.head].every((q) => Number.isFinite(q.x + q.y + q.z + q.w));
    watch(jab, { ms: 4000, edit: (f, i) => { if (i > 50 && i < 80) edit(f); return f; }, each: (s, t, out) => {
      assert.ok(answers(s).flat().every((v) => Number.isFinite(v) && Math.abs(v) < 6), `${what}: network at ${t}`); assert.ok(all(out), `${what}: pose at ${t}`);
      if (t > 3500) assert.ok(H.angle(H.wristDir(out.armR), H.wristDir(H.guard().armR)) < 20, `${what}: right again afterwards`);
    } });
  }
});

test('nothing jumps when the network takes over, or when a hand or elbow is lost and found', () => {
  const cam = new H.Webcam({ seed: 7, drop: 0 }), s = new PoseSolver(), last = [null, null]; const step = {}; let when = '', t = 0;
  const wrist = (a) => a.u.clone().multiplyScalar(28).addScaledVector(a.f, 25), each = (_, o) => [o.armL, o.armR].forEach((a, k) => {
    const w = wrist(a); if (last[k] && when) step[when] = Math.max(step[when] || 0, w.distanceTo(last[k])); last[k] = w;
  });
  s.beginCalibration();
  t = H.play(s, cam, (_, p) => H.copyPose(p, H.wide()), { ms: 2200, hz: 60, each }); t = H.play(s, cam, () => {}, { from: t, ms: 900, hz: 60, each });
  when = 'taking over'; t = H.play(s, cam, () => {}, { from: t, ms: 2000, hz: 60, each }); assert.equal(s.calibration.step, 'done'); assert.equal(s.lifted, 1);
  for (const [name, ids] of [['elbow', [14]], ['wrist', [16, 18, 20, 22]], ['hips', [23, 24]]]) {
    when = name; t = H.play(s, cam, () => {}, { from: t, ms: 2400, hz: 60, each, hide: (k) => (k % 1200 > 300 && k % 1200 < 800 ? ids : null) });
  }
  for (const [name, cm] of Object.entries(step)) assert.ok(cm < 2.5, `${name}: a step of ${cm.toFixed(1)} cm in one drawn frame`);
});

test('it is quick', () => {
  const cam = new H.Webcam({ seed: 3 }), s = new PoseSolver(), frames = Array.from({ length: 1500 }, (_, i) => cam.frame(H.guard(), i * 33));
  for (const f of frames.slice(0, 300)) s.push(f, cam.aspect);
  const t = performance.now(); for (const f of frames.slice(300)) s.push(f, cam.aspect);
  const each = (performance.now() - t) / 1200; assert.ok(each < 1, `${each.toFixed(3)} ms for a camera frame`); console.log(`  one camera frame through the solver: ${each.toFixed(3)} ms`);
});
