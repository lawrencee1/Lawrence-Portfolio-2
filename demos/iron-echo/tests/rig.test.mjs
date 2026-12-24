// node --test tests/rig.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/three.bundle.min.js';
import { Robot } from '../js/robots/rig.js';
import { makePose, blendPose, copyPose } from '../js/pose.js';
import { dummyDesign, DUMMY_DIMS, POSES } from './rig-dummy.mjs';

const DT = 1 / 60, DEG = 180 / Math.PI, SIDES = ['L', 'R'], V = (...a) => new THREE.Vector3(...a);
const SHAPES = {
  dummy: DUMMY_DIMS,
  squat: { hipW: 0.52, shoulderW: 1.15, shoulderY: 0.60, torsoLen: 0.74, neckLen: 0.05, headR: 0.22, upperArm: 0.40, foreArm: 0.40, gloveLen: 0.34, gloveR: 0.20, thigh: 0.44, shin: 0.42, footLen: 0.44, ankleH: 0.13, armR: 0.11, chestR: 0.46 },
  tall: { hipW: 0.36, shoulderW: 0.80, shoulderY: 1.98, torsoLen: 0.70, neckLen: 0.16, headR: 0.17, upperArm: 0.54, foreArm: 0.52, gloveLen: 0.26, gloveR: 0.13, thigh: 0.72, shin: 0.70, footLen: 0.42, ankleH: 0.10, armR: 0.065, chestR: 0.30 },
};
const designs = Object.entries(SHAPES).map(([k, d]) => dummyDesign(d, k));
try { designs.push(...Object.values((await import('../js/robots/designs.js')).DESIGNS)); } catch (e) { console.log('# real designs not tested:', e.code ?? e.message); }

const make = (design = designs[0]) => new Robot(design);
const run = (r, pose, sec, each) => { for (let i = 0, n = Math.round(sec / DT); i < n; i++) { each?.(i, i * DT); r.applyPose(pose, DT); } };
const dirOf = (bone, axis = V(0, -1, 0)) => axis.applyQuaternion(bone.getWorldQuaternion(new THREE.Quaternion()));
const named = (n) => { const p = makePose(); POSES[n](p); return p; };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, spread = () => rnd() * 2 - 1;
const randDir = () => { const v = V(spread(), spread(), spread()); return v.lengthSq() > 0.01 ? v.normalize() : randDir(); };
const finite = (r) => { r.group.updateMatrixWorld(true); for (const [n, b] of Object.entries(r.bones)) assert.ok(b.matrixWorld.elements.every(Number.isFinite), `${n} is not finite`); for (const v of Object.values(r.volumes)) for (const x of [v.c, v.v, v.a, v.b]) if (x) assert.ok(Number.isFinite(x.x + x.y + x.z)); };
/** Lowest point of the sole box, and the world position of the toe pivot. */
const sole = (r, k) => {
  const f = r.bones['foot' + k], b = r.box.foot; f.updateWorldMatrix(true, false); let low = Infinity;
  for (const x of [-1, 1]) for (const z of [-1, 1]) low = Math.min(low, V(b.c.x + x * b.h.x, -r.sole, b.c.z + z * b.h.z).applyMatrix4(f.matrixWorld).y);
  return { low, toe: V(0, -r.sole, -r.toeZ).applyMatrix4(f.matrixWorld) };
};

test('arms, chest and head end up exactly where the pose says', () => {
  for (const design of designs) {
    const r = make(design); r.group.position.set(0.4, 0, 1.6); r.group.rotation.y = 0.7; let worst = 0;
    const check = (p, label) => {
      for (const k of SIDES) for (const [bone, d] of [['upper', 'u'], ['fore', 'f']]) {
        const e = dirOf(r.bones[bone + k]).angleTo(p['arm' + k][d].clone().applyQuaternion(r.group.quaternion)) * DEG; worst = Math.max(worst, e);
        assert.ok(e < 0.5, `${design.id} ${label} ${bone}${k} is off by ${e.toFixed(2)} deg`);
      }
      const gq = r.group.quaternion;
      for (const [b, q] of [['chest', p.torso], ['head', p.head]]) { const e = r.bones[b].getWorldQuaternion(new THREE.Quaternion()).angleTo(gq.clone().multiply(q)) * DEG; assert.ok(e < 0.5, `${design.id} ${label} ${b} off by ${e.toFixed(2)}`); }
    };
    for (const n in POSES) { r.selfCollide = false; const p = named(n); run(r, p, 0.9); check(p, n); }
    for (let i = 0; i < 40; i++) {
      const p = makePose(); for (const k of SIDES) { const a = p['arm' + k]; a.u.copy(randDir()); a.f.copy(randDir()); a.h.copy(a.f); }
      p.torso.setFromEuler(new THREE.Euler(spread() * 0.4, spread() * 0.7, spread() * 0.4)); run(r, p, 0.9); check(p, 'random ' + i); finite(r);
    }
  }
});

test('self collision leaves ordinary punches alone and only nudges a guard', () => {
  for (const design of designs) for (const n of ['jab', 'cross', 'tpose', 'overhead']) {
    const r = make(design), p = named(n); run(r, p, 0.9);
    const hand = n === 'jab' ? ['L'] : n === 'cross' ? ['R'] : SIDES;
    for (const k of hand) assert.ok(dirOf(r.bones['fore' + k]).angleTo(p['arm' + k].f) * DEG < 0.5, `${design.id} ${n} ${k}`);
  }
  const r = make(), p = makePose(); p.armR.u.set(-0.35, 0.2, -0.9).normalize(); p.armR.f.set(-0.4, 0.55, 0.75).normalize(); p.armR.h.copy(p.armR.f); // fist into own face
  r.selfCollide = false; run(r, p, 0.5); const before = r.volumes.fistR.c.distanceTo(r.volumes.head.c); r.selfCollide = true; run(r, p, 0.5);
  const after = r.volumes.fistR.c.distanceTo(r.volumes.head.c); assert.ok(after > before + 0.03, `${before} to ${after}`);
});

test('left is left, right is right, joints bend the right way', () => {
  for (const design of designs) {
    const r = make(design);
    for (const n of ['guard', 'jab', 'cross', 'hookL', 'uppercutR', 'duck', 'slipR']) {
      const p = named(n); run(r, p, 0.9); r.group.updateMatrixWorld(true);
      const at = (b) => r.bones[b].getWorldPosition(V());
      assert.ok(at('shoulderR').x > at('shoulderL').x && at('thighR').x > at('thighL').x, 'sides');
      for (const k of SIDES) {
        const elbow = V(0, -1, 0).applyQuaternion(r.bones['fore' + k].quaternion), knee = V(0, -1, 0).applyQuaternion(r.bones['shin' + k].quaternion);
        assert.ok(elbow.z < 0.02 && Math.abs(elbow.x) < 0.12, `${design.id} ${n} elbow ${k} ${elbow.toArray()}`); assert.ok(knee.z > -0.01 && Math.abs(knee.x) < 0.02, `${design.id} ${n} knee ${k} ${knee.toArray()}`);
        assert.ok(dirOf(r.bones['thigh' + k], V(0, 0, -1)).z < 0.1, `${design.id} ${n} knee ${k} faces forward`);
      }
    }
    const g = named('guard'); run(r, g, 0.9); const f = r.volumes;
    for (const k of SIDES) assert.ok(f['fist' + k].c.z < f.head.c.z - 0.2, `${design.id} fist ${k} is in front of the face`);
    assert.ok(r.bones.footL.getWorldPosition(V()).z < r.bones.footR.getWorldPosition(V()).z - 0.2, 'left foot leads');
  }
});

test('volumes match the bones, in the world, for a robot facing the other way', () => {
  for (const design of designs) {
    const r = make(design), d = design.dims, p = named('cross'); r.group.position.set(0.3, 0, -1.2); r.group.rotation.y = Math.PI; run(r, p, 0.9); r.group.updateMatrixWorld(true);
    const W = r.volumes, near = (a, b, l) => assert.ok(a.distanceTo(b) < 1e-3, `${design.id} ${l} ${a.toArray()} ${b.toArray()}`);
    near(W.head.c, V(0, d.headR, 0).applyMatrix4(r.bones.head.matrixWorld), 'head');
    for (const k of SIDES) {
      near(W['fist' + k].c, V(0, -d.gloveLen / 2, 0).applyMatrix4(r.bones['glove' + k].matrixWorld), 'fist' + k);
      near(W['fore' + k].a, r.bones['fore' + k].getWorldPosition(V()), 'elbow'); near(W['fore' + k].b, r.bones['glove' + k].getWorldPosition(V()), 'wrist');
    }
    assert.ok(W.fistR.c.z > r.group.position.z + 0.6, 'the cross goes toward +Z'); assert.ok(W.fistR.ext > 0.95 && W.fistL.ext < 0.8);
    assert.ok(W.head.c.y > W.chest.c.y && W.chest.c.y > W.belly.c.y && W.belly.c.y > 0.4);
  }
});

test('nothing jumps while the pose sweeps, even through straight and folded arms', () => {
  for (const design of designs) {
    const r = make(design), p = makePose(), keys = ['guard', 'jab', 'guard', 'cross', 'hookL', 'guard', 'uppercutR', 'tpose', 'overhead', 'guard', 'duck', 'slipR', 'tpose', 'jab'], prev = {}, q = new THREE.Quaternion();
    run(r, p, 0.5); let worst = 0, who = '';
    const watch = (label, limit) => { for (const n in r.bones) { r.bones[n].getWorldQuaternion(q); if (prev[n]) { const e = prev[n].angleTo(q); if (e > worst) { worst = e; who = `${design.id} ${n} ${label}`; } prev[n].copy(q); } else prev[n] = q.clone(); } assert.ok(worst < limit, `${who} jumped ${(worst * DEG).toFixed(1)} deg in a frame`); };
    for (const n of keys) { const to = named(n), from = copyPose(makePose(), p); for (let i = 1; i <= 20; i++) { const k = i / 20; copyPose(p, from); blendPose(p, to, k * k * (3 - 2 * k)); r.applyPose(p, DT); watch(n, 0.45); } }
    // A straight arm with tracking noise around the locked elbow must not spin.
    for (let i = 0; i < 240; i++) {
      const a = i / 240 * Math.PI * 2; p.armR.u.set(Math.sin(a), 0.4 * Math.cos(a), -1).normalize(); p.armR.f.copy(p.armR.u).add(V(spread(), spread(), spread()).multiplyScalar(0.03)).normalize(); p.armR.h.copy(p.armR.f);
      r.applyPose(p, DT); watch('locked elbow', i > 10 ? 0.45 : 9); if (i === 10) worst = 0;
    }
  }
});

test('feet: planted feet never slide or sink, and they keep up with walking, circling and turning', () => {
  const walks = {
    forward: (r, p, t) => { p.root.z = -0.9 * Math.min(t, 1.5); },
    fast: (r, p, t) => { r.group.position.z -= 1.9 * r.stride * DT * Math.min(1, t / 0.2); },
    circle: (r, p, t) => { r.group.position.x = Math.sin(t) * 1.4; r.group.position.z = Math.cos(t) * 1.4; r.group.rotation.y = t; },
    shuffle: (r, p, t) => { p.root.x = 0.5 * Math.sin(t * 3); p.root.z = 0.25 * Math.sin(t * 2.1); },
    spin: (r, p, t) => { r.group.rotation.y = t * 1.5; },
    cross: (r, p, t) => { blendPose(p, named('cross'), 0.5 - 0.5 * Math.cos(t * 7)); },
    duck: (r, p, t) => { p.root.y = -0.4 * Math.max(0, Math.sin(t * 4)); },
  };
  for (const design of designs) for (const [name, walk] of Object.entries(walks)) {
    const r = make(design), p = makePose(); let steps = [], prev = null, air = 0; r.onStep = (f, s, at) => { steps.push(f); assert.ok(s > 0 && s <= 1 && Math.abs(at.y) < 1e-6); };
    run(r, p, 0.3);
    for (let i = 0; i < 180; i++) {
      walk(r, p, i * DT); r.applyPose(p, DT); r.group.updateMatrixWorld(true);
      const now = {}; for (const k of SIDES) { const s = now[k] = sole(r, k); s.down = !r.foot[k].swing; assert.ok(s.low > -0.012, `${design.id} ${name} foot ${k} sinks ${s.low.toFixed(3)} at ${i}`); if (s.down) assert.ok(s.toe.y < 0.012, `${design.id} ${name} planted toe ${k} floats ${s.toe.y.toFixed(3)} at ${i}`); }
      if (prev) for (const k of SIDES) if (now[k].down && prev[k].down) { const d = now[k].toe.distanceTo(prev[k].toe); assert.ok(d < 0.003, `${design.id} ${name} foot ${k} slides ${(d * 1000).toFixed(1)} mm at ${i}`); }
      if (!now.L.down && !now.R.down) air++; prev = now;
      const mid = now.L.toe.clone().add(now.R.toe).multiplyScalar(0.5), hip = r.bones.pelvis.getWorldPosition(V()); mid.y = hip.y = 0;
      assert.ok(mid.distanceTo(hip) < 0.62 * r.scale, `${design.id} ${name} body left the feet behind: ${mid.distanceTo(hip).toFixed(2)} at ${i}`);
    }
    if (!['cross', 'duck'].includes(name)) { assert.ok(steps.length >= 2, `${design.id} ${name} took ${steps.length} steps`); if (['fast', 'circle'].includes(name)) assert.ok(steps.filter((s, i) => i && s === steps[i - 1]).length <= 1, `${design.id} ${name} alternates: ${steps.join('')}`); }
    assert.ok(air < 30, `${design.id} ${name} airborne for ${air} frames`);
  }
});

test('standing still means standing still', () => {
  const r = make(), p = makePose(); let steps = 0; r.onStep = () => steps++; run(r, p, 6, (i) => { p.root.x = 0.02 * Math.sin(i * 0.3); p.root.z = 0.015 * Math.sin(i * 0.17); }); assert.equal(steps, 0);
});

test('legs in view: the robot takes the player stance and lifts a raised knee without sinking', () => {
  for (const design of designs) {
    const r = make(design), p = makePose(); p.legL.conf = p.legR.conf = 1; run(r, p, 1.5);
    p.legR.u.set(0.1, -0.35, -0.93).normalize(); p.legR.f.set(0, -0.98, 0.15).normalize(); run(r, p, 0.8); r.group.updateMatrixWorld(true);
    assert.ok(sole(r, 'R').low > 0.07 * r.stride, `${design.id} knee is up`); assert.ok(sole(r, 'L').low > -0.01);
    assert.ok(dirOf(r.bones.thighR).angleTo(p.legR.u) * DEG < 14, `${design.id} thigh follows, off by ${dirOf(r.bones.thighR).angleTo(p.legR.u) * DEG}`);
    let prev = null; const down = makePose().legR, up = { u: p.legR.u.clone(), f: p.legR.f.clone() };
    run(r, p, 1, (i) => { const k = Math.min(1, i / 12); p.legR.u.lerpVectors(up.u, down.u, k).normalize(); p.legR.f.lerpVectors(up.f, down.f, k).normalize(); const s = sole(r, 'R'); if (prev) assert.ok(s.toe.distanceTo(prev) < 0.16, `${design.id} ${s.toe.distanceTo(prev)}`); prev = s.toe; assert.ok(s.low > -0.012, `${design.id} ${s.low}`); });
  }
});

test('fist velocity: true speed, no spikes on the first frame, after a jump, or when hit', () => {
  const r = make(), p = makePose(); r.applyPose(p, DT); assert.equal(r.volumes.fistR.v.length(), 0);
  const from = named('guard'), to = named('jab'); let peak = 0, slow = 0, t = 0; run(r, from, 0.3);
  const reach = V().copy(to.armL.u).multiplyScalar(0.46).addScaledVector(to.armL.f, 0.44 + 0.15).sub(V().copy(from.armL.u).multiplyScalar(0.46).addScaledVector(from.armL.f, 0.59));
  for (let i = 1; i <= 12; i++) { copyPose(p, from); blendPose(p, to, i / 12); p.t = t += 1000 * DT; r.applyPose(p, DT); peak = Math.max(peak, -r.volumes.fistL.v.z); }
  assert.ok(peak > 3 && peak < 12, `jab peaks at ${peak.toFixed(1)} m/s for a ${reach.length().toFixed(2)} m reach`);
  // The same punch in quarter-speed slow motion reads the same.
  run(r, from, 0.5); for (let i = 1; i <= 12; i++) { copyPose(p, from); blendPose(p, to, i / 12); p.t = t += 1000 * DT; r.applyPose(p, DT * 0.25); slow = Math.max(slow, -r.volumes.fistL.v.z); } assert.ok(Math.abs(slow - peak) < 1.5, `${slow} and ${peak}`);
  run(r, from, 0.5); r.group.position.set(3, 0, 3); r.group.rotation.y = 2; r.applyPose(from, DT); assert.ok(r.volumes.fistL.v.length() < 0.05, 'teleport');
  p.armR.u.set(0, 1, 0); p.armR.f.set(0, 1, 0); r.applyPose(p, DT); assert.ok(r.volumes.fistR.v.length() < 12, 'tracking jump ' + r.volumes.fistR.v.length());
  run(r, from, 0.5); r.react('head', V(0, 0, 1), 1); r.react('arms', V(1, 0, 0), 1); let hit = 0; run(r, from, 0.4, () => { hit = Math.max(hit, r.volumes.fistL.v.length()); }); assert.ok(hit < 0.3, 'being hit is not a punch ' + hit);
});

test('hit reactions go the right way and are over in 0.45 s', () => {
  for (const design of designs) for (const facing of [0, Math.PI]) {
    const r = make(design), p = makePose(); r.group.rotation.y = facing; const world = (x, y, z) => V(x, y, z).applyQuaternion(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), facing));
    const home = () => { run(r, p, 0.6); return r.volumes.head.c.clone(); }, back = world(0, 0, 1);
    for (const part of ['head', 'chest', 'belly', 'arms']) {
      const h0 = home(), c0 = r.volumes.chest.c.clone(), q0 = r.bones.head.getWorldQuaternion(new THREE.Quaternion()), cq0 = r.bones.chest.getWorldQuaternion(new THREE.Quaternion()), f0 = dirOf(r.bones.foreL); r.react(part, back, 1);
      let head = 0, chest = 0, move = 0, arm = 0, lean = 0; run(r, p, 0.45, () => { head = Math.max(head, r.bones.head.getWorldQuaternion(new THREE.Quaternion()).angleTo(q0)); chest = Math.max(chest, r.bones.chest.getWorldQuaternion(new THREE.Quaternion()).angleTo(cq0)); move = Math.max(move, r.volumes.chest.c.clone().sub(c0).dot(back)); arm = Math.max(arm, dirOf(r.bones.foreL).angleTo(f0)); lean = Math.max(lean, r.volumes.head.c.clone().sub(h0).dot(back)); });
      if (part === 'head') assert.ok(head > 0.35 && head < 1.1 && lean > 0.04, `${design.id} head snap ${head} ${lean}`); if (part === 'chest') assert.ok(move > 0.05 && chest > 0.1); if (part === 'belly') assert.ok(chest > 0.25); if (part === 'arms') assert.ok(arm > 0.12, `${arm}`);
      const left = r.bones.head.getWorldQuaternion(new THREE.Quaternion()).angleTo(q0) * DEG; assert.ok(left < 2.5, `${design.id} ${part} still off by ${left}`);
    }
    home(); r.react('head', world(-1, 0, 0), 1); let yaw = 0; run(r, p, 0.12, () => { yaw = Math.min(yaw, world(1, 0, 0).dot(dirOf(r.bones.head, V(0, 0, -1)))); }); assert.ok(yaw < -0.2, 'a blow travelling to its left turns the face left');
    for (let i = 0; i < 30; i++) { r.react('head', back, 1); r.react('belly', back, 1); run(r, p, DT); } finite(r); assert.ok(r.volumes.head.c.y > 1);
  }
});

// Lowest point: every vertex for the plain robots; for the real ones the outline the rig measured, which leaves out aerials, tails and chains.
const lowest = (r) => { r.group.updateMatrixWorld(true); let low = [Infinity, ''];
  if (!SHAPES[r.id]) {
    for (const [n, b] of [['pelvis', 'pelvis'], ['chest', 'chest'], ['head', 'head'], ['footL', 'foot'], ['footR', 'foot']]) { const p = r.box[b].pts; for (let i = 0; i < p.length; i += 3) { const y = V(p[i], p[i + 1], p[i + 2]).applyMatrix4(r.bones[n].matrixWorld).y; if (y < low[0]) low = [y, n]; } }
    for (const k of SIDES) for (const [n, rad] of [['fore', r.dims.armR], ['glove', r.dims.armR], ['shin', r.dims.kneeR]]) { const y = r.bones[n + k].getWorldPosition(V()).y - rad; if (y < low[0]) low = [y, n + k]; }
    return low;
  }
 for (const n in r.bones) for (const m of r.bones[n].children) if (m.isMesh) { const g = m.geometry; g.computeBoundingSphere(); const a = g.attributes.position, v = V(); for (let i = 0; i < a.count; i += 3) { v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); if (v.y < low[0]) low = [v.y, n]; } } return low; };

test('knockdown: falls, hits, settles above the deck, rises, sinks back, stands and hands over', () => {
  for (const design of designs) for (const [dx, dz] of [[0, 1], [-0.7, 0.7], [1, 0.1], [0, -1]]) {
    const r = make(design), p = makePose(), label = `${design.id} ${dx},${dz}`, prev = {}, at = V(), hits = []; r.onImpact = (s, q) => hits.push([r.fallT, s, q.y]);
    run(r, p, 0.4); assert.equal(r.down, false); const wrists = [];
    let worst = 0, who = '';
    const watch = (tag, limit) => { r.group.updateMatrixWorld(true); for (const n in r.bones) { r.bones[n].getWorldPosition(at); if (prev[n]) { const e = prev[n].distanceTo(at); if (e > worst) { worst = e; who = `${tag} ${n}`; } prev[n].copy(at); } else prev[n] = at.clone(); } assert.ok(worst < limit * Math.max(1, r.scale / 1.49), `${label} ${who} moved ${worst.toFixed(3)} in a frame`); };
    watch('stand', 1); r.fall(V(dx, 0, dz)); assert.equal(r.down, true);
    run(r, p, 1.4, () => watch('fall', 0.30)); finite(r); watch('fall', 0.30);
    assert.ok(hits.length >= 3 && hits.some((h) => h[1] === 1) && hits.every((h) => h[0] < 1.3 && h[2] === 0), `${label} impacts ${JSON.stringify(hits)}`);
    assert.ok(r.volumes.head.c.y < 0.36 * r.height && r.volumes.chest.c.y < 0.30 * r.height, `${label} is lying down ${r.volumes.head.c.y} ${r.volumes.chest.c.y}`);
    const low = lowest(r); assert.ok(low[0] > -0.06 * r.scale, `${label} ${low[1]} is ${low[0].toFixed(3)} under the deck`);
    const rest = r.volumes.head.c.clone(); run(r, p, 0.5, () => watch('settle', 0.30)); watch('settle', 0.30); assert.ok(r.volumes.head.c.distanceTo(rest) < 0.05, 'settled');
    worst = 0; for (const go of [0.3, 0.7, 0.4, 0, 0.55, 0.9]) { r.rise(go); run(r, p, 0.5, () => watch('rise', 0.25)); assert.equal(r.down, true); finite(r); const l = lowest(r); assert.ok(l[0] > -0.07 * r.scale, `${label} rise ${go} ${l[1]} ${l[0].toFixed(3)}`); }
    worst = 0; r.rise(1); let frames = 0; while (r.down && frames++ < 120) { r.applyPose(p, DT); watch('stand up', 0.2); }
    assert.equal(r.down, false, 'stands'); assert.ok(frames < 100, `took ${frames}`); r.setPower(1); run(r, p, 1.5, () => watch('live', 0.16));
    assert.ok(dirOf(r.bones.foreL).angleTo(p.armL.f) * DEG < 6, 'live again'); assert.ok(r.volumes.fistR.v.length() < 0.1);
  }
});

test('bad input never breaks it', () => {
  const r = make(), zero = V(), nan = V(NaN, 1, 0);
  const cases = [(p) => { for (const k of SIDES) for (const d of ['u', 'f', 'h']) p['arm' + k][d].copy(zero); }, (p) => { p.armL.u.copy(nan); p.armR.f.copy(nan); p.root.x = NaN; p.torso.set(NaN, 0, 0, 1); p.head.set(0, 0, 0, 0); },
    (p) => { p.armL.f.copy(p.armL.u); p.armL.h.copy(p.armL.u); p.armR.f.copy(p.armR.u).negate(); p.armR.h.copy(p.armR.u); }, (p) => { p.armL.u.set(0, 1, 0); p.armL.f.set(0, 1, 0); p.armR.u.set(0, 1, 0); p.armR.f.set(0, -1, 0); },
    (p) => { for (const k of SIDES) { p['leg' + k].conf = 1; p['leg' + k].u.set(0, 1, 0); p['leg' + k].f.set(0, 1, 0); } }, (p) => { p.legL.conf = NaN; p.legR.u.copy(zero); p.legR.conf = 1; }, (p) => { p.root.set(9, -9, 9); }, (p) => { p.root.y = 5; }];
  for (const make2 of cases) { const p = makePose(); make2(p); run(r, p, 0.3); finite(r); run(r, makePose(), 0.3); finite(r); }
  r.applyPose(makePose(), NaN); r.applyPose(makePose(), 0); r.applyPose(makePose(), 9); r.react('head', V(), 1); r.react('chest', nan, NaN); r.react('belly', V(0, 1, 0), 2); run(r, makePose(), 0.2); finite(r);
  r.fall(V()); run(r, makePose(), 0.2); r.rise(NaN); run(r, makePose(), 1.5); finite(r); r.reset(); assert.equal(r.down, false); finite(r);
  assert.ok(dirOf(r.bones.foreL).angleTo(makePose().armL.f) * DEG < 0.5, 'reset is clean');
});

test('cost', () => {
  const r = make(), p = makePose(); run(r, p, 5); const t0 = process.hrtime.bigint(); run(r, p, 50, (i) => { p.root.x = Math.sin(i * 0.05) * 0.5; }); const us = Number(process.hrtime.bigint() - t0) / 1000 / 3000;
  console.log(`# applyPose ${us.toFixed(0)} us`); assert.ok(us < 600);
});

test('seen from inside: arms move only in the picture, and the robot comes back exactly', () => {
  for (const design of designs) {
    const r = make(design), twin = make(design), p = named('guard'); let seen = 0;
    run(r, p, 1, () => { for (const k of SIDES) r.drawArm(k, 0.3, V(0, -0.2, 0.2)); }); run(twin, p, 1);     // drawn moved on every step: nothing may add up
    r.lookOut(true); r.group.traverse((o) => { if (o.userData.unseen) seen++; }); assert.ok(seen >= 3, `${design.id}: ${seen} parts out of the picture`);
    for (const k of SIDES) {
      assert.ok(!r.bones['glove' + k].children.some((o) => o.userData.unseen), 'gloves stay');
      r.drawArm(k, 0, V(0, -0.2, 0.2)); r.group.updateMatrixWorld(true); twin.group.updateMatrixWorld(true);
      const at = (x, n) => x.bones[n + k].getWorldPosition(V()); assert.ok(at(r, 'upper').distanceTo(at(twin, 'upper')) > 0.2); assert.ok(at(r, 'glove').distanceTo(at(twin, 'glove')) < 1e-4, `${design.id}: the glove did not move`);
    }
    r.lookOut(false); seen = 0; r.group.traverse((o) => { if (o.userData.unseen) seen++; }); assert.equal(seen, 0);
    r.group.updateMatrixWorld(true); // Loose chains swing on their own, so they are left out.
    const all = (o, out = []) => { if (o.name !== 'dangle') { out.push(...o.matrixWorld.elements); o.children.forEach((c) => all(c, out)); } return out; }, a = all(r.group), b = all(twin.group);
    assert.equal(a.length, b.length); assert.ok(a.every((v, i) => Math.abs(v - b[i]) < 1e-5), `${design.id}: something was left moved`);
  }
});
