// Blocks and dodges: what counts as one, what does not, and in which direction.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/three.bundle.min.js';
import { makePose } from '../js/pose.js';
import { Moves, headOf } from '../js/track/moves.js';
import { Defence } from '../js/fight/defence.js';
import { Robot } from '../js/robots/rig.js';
import { DESIGNS } from '../js/robots/designs.js';

const e = new THREE.Euler(0, 0, 0, 'YXZ'), DT = 1 / 60;
/** Stand, move for 0.5 s with `act(pose, k)` where k goes 0..1, and report what was seen. */
function play(act, { facing = 0, hz = 60, seconds = 0.5 } = {}) {
  const moves = new Moves(), guard = new Defence(), robot = new Robot(DESIGNS.halyard), seen = new Set(); let walls = 0, n = 0, most = 0;
  robot.group.rotation.y = facing;
  for (let i = 0; i < hz * (2 + seconds); i++) {
    const p = makePose(), t = i / hz, k = Math.min(1, Math.max(0, (t - 2) / 0.2)); p.t = t * 1000;
    guardArms(p); act(p, k, t - 2); moves.apply(p); robot.applyPose(p, 1 / hz); guard.update(1 / hz, robot, p);
    if (t > 2) { n++; if (guard.wall) walls++; if (guard.evading) seen.add(guard.evading); most = Math.max(most, Math.abs(headOf(p, new THREE.Vector3()).x)); }
  }
  return { seen: [...seen], wall: walls / n, most };
}
function guardArms(p, up = 0) {
  for (const [a, s] of [[p.armL, -1], [p.armR, 1]]) { a.u.set(s * .12, -.92 + .5 * up, -.36 - .2 * up).normalize(); a.f.set(-s * .10, .93, -.34).normalize(); a.h.copy(a.f); }
}
const turn = (p, yaw, pitch = 0, roll = 0) => p.torso.setFromEuler(e.set(pitch, yaw, roll));

test('turning the shoulders is a slip toward the side the chest turns to', () => {
  const right = play((p, k) => turn(p, -.62 * k)), left = play((p, k) => turn(p, .62 * k));
  assert.deepEqual(right.seen, ['right']); assert.deepEqual(left.seen, ['left']);
  assert.ok(right.most > .13 && right.most < .32, `head went ${right.most.toFixed(2)} m`);
});
test('a small sway of the shoulders is not a dodge', () => assert.deepEqual(play((p, k, t) => turn(p, .15 * Math.sin(t * 9))).seen, []));
test('turning into a punch is not a slip', () => {
  const r = play((p, k) => { turn(p, .8 * k); p.armR.u.lerp(new THREE.Vector3(0, .1, -1), Math.min(1, k * 1.6)).normalize(); p.armR.f.lerp(new THREE.Vector3(0, .1, -1), Math.min(1, k * 1.6)).normalize(); });
  assert.ok(r.most < .13, `head went ${r.most.toFixed(2)} m`);
});
test('leaning, ducking and leaning back each have their own name', () => {
  assert.deepEqual(play((p, k) => { p.root.x = .1 * k; turn(p, 0, 0, -.2 * k); }).seen, ['right']);
  assert.deepEqual(play((p, k) => { p.root.y = -.22 * k; }).seen, ['down']);
  assert.deepEqual(play((p, k) => { p.root.z = .08 * k; turn(p, 0, .2 * k); }).seen, ['back']);
});
test('both fists by the face hold the guard, whichever way the robot faces', () => {
  for (const facing of [0, 1.1, Math.PI]) assert.ok(play(() => {}, { facing }).wall > .98, `facing ${facing}`);
});
test('one shaky picture does not drop the guard, lowering the hands does', () => {
  const low = (p) => { for (const a of [p.armL, p.armR]) { a.u.set(0, -1, 0); a.f.set(0, -1, -.1).normalize(); } };
  assert.ok(play((p, k, t) => { if (t > .2 && t < .28) low(p); }).wall > .98);
  assert.ok(play((p, k, t) => { if (t > .1) low(p); }).wall < .6);
});
test('standing somewhere else becomes the usual place', () => {
  const guard = new Defence(), robot = new Robot(DESIGNS.halyard), p = makePose(); guardArms(p); robot.applyPose(p, DT); guard.update(DT, robot, p);
  p.root.x = .3; for (let i = 0; i < 60; i++) guard.update(DT, robot, p); assert.equal(guard.evading, 'right');
  for (let i = 0; i < 60 * 12; i++) guard.update(DT, robot, p); assert.equal(guard.evading, '');
});
