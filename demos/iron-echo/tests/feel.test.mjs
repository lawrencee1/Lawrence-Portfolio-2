// node --test tests/feel.test.mjs : the parts of effects, camera and sound that can be checked without a screen.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/three.bundle.min.js';
import { Fx } from '../js/stage/fx.js';
import { CameraRig } from '../js/stage/camera.js';
import { AudioEngine } from '../js/audio.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Just the parts of a robot the camera reads. slip, duck and fall move the volumes. */
function robot(height, z, turned) {
  const s = height / 1.75, group = new THREE.Group(); group.position.z = z; if (turned) group.rotation.y = Math.PI;
  const r = { group, down: false, slip: 0, duck: 0, fall: 0, volumes: { head: { c: V(), r: 0.13 * s }, chest: { c: V(), r: 0.24 * s }, belly: { c: V(), r: 0.19 * s }, fistL: { c: V(), r: 0.1 * s, v: V(), ext: 0.3 }, fistR: { c: V(), r: 0.1 * s, v: V(), ext: 0.3 }, foreL: { a: V(), b: V(), r: 0.08 * s }, foreR: { a: V(), b: V(), r: 0.08 * s } } };
  r.pose = () => {
    const side = turned ? -1 : 1, up = 1 - r.fall, v = r.volumes, at = (o, x, y, f) => o.set(x * side * s, y * s, z - f * side * s);
    at(v.head.c, r.slip * 0.3, (1.62 - r.duck * 0.35) * up + 0.15 * r.fall, -0.9 * r.fall + 0.05); at(v.chest.c, r.slip * 0.18, (1.25 - r.duck * 0.3) * up + 0.15 * r.fall, -0.5 * r.fall); at(v.belly.c, 0, 0.95 * up + 0.15 * r.fall, 0);
    at(v.fistL.c, -0.12, 1.4 * up + 0.1, 0.35); at(v.fistR.c, 0.12, 1.4 * up + 0.1, 0.3); at(v.foreR.a, 0.3, 1.1 * up + 0.1, 0.1); at(v.foreL.a, -0.3, 1.1 * up + 0.1, 0.1); r.down = r.fall > 0.5;
  };
  r.pose(); return r;
}
const setup = (h = 2.3, aspect = 16 / 9) => { const cam = new THREE.PerspectiveCamera(40, aspect, 0.1, 100); return { cam, rig: new CameraRig(cam, { reduced: false }), player: robot(2.6, 0.9), foe: robot(h, -0.9, true) }; };
const run = (s, seconds, dt = 1 / 60, each) => { for (let t = 0; t < seconds; t += dt) { s.player.pose(); s.foe.pose(); s.rig.update(dt, s); each?.(t); } };
const toSegment = (p, a, b) => { const d = b.clone().sub(a), k = THREE.MathUtils.clamp(p.clone().sub(a).dot(d) / d.lengthSq(), 0, 1); return a.clone().addScaledVector(d, k).distanceTo(p); };

test('fight shot: everything in frame and the opponent\'s head never covered', () => {
  for (const h of [2.3, 2.6, 2.85, 3.2]) for (const aspect of [16 / 9, 4 / 3, 21 / 9]) {
    const s = setup(h, aspect); s.rig.mode = 'fight'; run(s, 2);
    for (const slip of [-1, 0, 1]) for (const duck of [0, 1]) {
      s.player.slip = slip; s.player.duck = duck; run(s, 1.5);
      const H = s.foe.volumes.head, P = s.player.volumes, n = H.c.clone().project(s.cam);
      assert.ok(Math.abs(n.x) < 0.85 && n.y < 0.86 && n.y > -0.2, `head in frame ${h} ${aspect}: ${n.x.toFixed(2)} ${n.y.toFixed(2)}`);
      for (const b of [P.head, P.chest]) assert.ok(toSegment(b.c, s.cam.position, H.c) > b.r, `head clear, foe ${h}, slip ${slip}, duck ${duck}, aspect ${aspect}`);
    }
  }
});
test('upright phone: both heads in frame', () => {
  const s = setup(2.3, 390 / 780); s.rig.mode = 'fight'; run(s, 3);
  for (const r of [s.player, s.foe]) { const n = r.volumes.head.c.clone().project(s.cam); assert.ok(Math.abs(n.x) < 0.95 && Math.abs(n.y) < 0.95, n.toArray().join()); }
});
test('mode changes are smooth and never fly through a robot', () => {
  const s = setup(), last = V(), vel = V(), step = V(), modes = ['title', 'mirror', 'fight', 'down', 'fight', 'victory', 'title', 'fight', 'mirror'];
  let first = 2;
  for (const m of modes) {
    s.rig.mode = m; s.foe.fall = m === 'down' || m === 'victory' ? 1 : 0;
    run(s, 3, 1 / 60, () => {
      const p = s.cam.position; assert.ok(Number.isFinite(p.x + p.y + p.z + s.cam.quaternion.w + s.cam.fov), m);
      step.subVectors(p, last); if (!first) { assert.ok(step.length() < 0.3, `${m}: ${step.length().toFixed(2)} m in one frame`); assert.ok(step.distanceTo(vel) < 0.03, `${m}: jerked by ${step.distanceTo(vel).toFixed(3)} m at ${s.rig.modeT.toFixed(2)} s`); } else first--;
      last.copy(p); vel.copy(step);
      for (const r of [s.player, s.foe]) if (!r.fall) assert.ok(Math.hypot(p.x - r.group.position.x, p.z - r.group.position.z) > 0.9, `${m}: too close`);
      assert.ok(p.y > 0.25);
    });
  }
});
/** A first person fight, with a note of what the camera asks the player's robot to show. */
const inside = (h, aspect = 16 / 9, reduced = false) => {
  const s = setup(h, aspect); s.rig = new CameraRig(s.cam, { reduced }); s.rig.mode = 'fight'; s.rig.view = 'first';
  s.hidden = false; s.player.lookOut = (on) => { s.hidden = on; }; return s;
};
const headTop = (s) => { const H = s.foe.volumes.head, p = H.c.clone(); p.y += H.r; return p.project(s.cam); };
test('first person: the opponent stays in the picture and under the health bars', () => {
  for (const h of [2.3, 2.6, 2.85, 3.2]) for (const aspect of [16 / 9, 4 / 3, 21 / 9, 390 / 844]) {
    const s = inside(h, aspect); run(s, 1.5);
    for (const slip of [-1, 0, 1]) for (const duck of [0, 1]) {
      s.player.slip = slip; s.player.duck = duck; run(s, 1.2); const n = headTop(s), label = `foe ${h}, aspect ${aspect.toFixed(2)}, slip ${slip}, duck ${duck}: ${n.x.toFixed(2)} ${n.y.toFixed(2)}`;
      assert.ok(n.z < 1 && Math.abs(n.x) < 0.8 && n.y > 0 && n.y < (aspect < 1 ? 0.5 : 0.61), label);
    }
  }
});
test('first person: a slip and a duck move the eye with the head, and the aim stays level', () => {
  const s = inside(2.6); run(s, 1.5); const from = s.cam.position.clone(), head = s.player.volumes.head.c.clone(), seen = headTop(s).x;
  s.player.slip = 1; run(s, 1); const moved = s.player.volumes.head.c.x - head.x;
  assert.ok(Math.abs(s.cam.position.x - from.x - moved) < 0.02 && moved > 0.2, `slip ${moved}`);
  assert.ok(headTop(s).x < seen - 0.03, 'the opponent moves across the picture'); assert.ok(Math.abs(s.cam.rotation.reorder('YXZ').z) < 0.08, 'hardly any roll');
  s.player.slip = 0; s.player.duck = 1; run(s, 1); assert.ok(from.y - s.cam.position.y > 0.35, 'duck');
});
test('first person: gloves held right up to the face never reach the lens', () => {
  const s = inside(2.6); run(s, 1);
  for (const z of [0.1, -0.05, -0.2, -0.35]) for (const y of [-0.3, 0, 0.15]) {
    const pose = s.player.pose, P = s.player.volumes; s.player.pose = () => { pose(); for (const [k, x] of [['fistL', -0.16], ['fistR', 0.16]]) P[k].c.copy(P.head.c).add(V(x, y, z)); };
    run(s, 1); for (const k of ['fistL', 'fistR']) assert.ok(s.cam.position.distanceTo(P[k].c) > P[k].r + 0.1, `${k} at ${y} ${z}`); s.player.pose = pose;
  }
});
test('first person: only in a fight, and everything is put back on the way out', () => {
  const s = inside(2.6); run(s, 1); assert.ok(s.rig.inside && s.hidden && s.cam.near === 0.05);
  for (const m of ['down', 'victory', 'mirror', 'title']) {
    s.rig.mode = m; run(s, 1 / 60); assert.ok(!s.rig.inside && !s.hidden, `${m}: robot whole at once`); assert.equal(s.cam.near, 0.1);
    assert.ok(s.cam.position.distanceTo(s.player.volumes.head.c) > 1, `${m}: a clean cut, not a flight out of the head`);
    s.rig.mode = 'fight'; run(s, 0.5); assert.ok(s.rig.inside && s.hidden, `back from ${m}`);
  }
  const last = s.cam.position.clone(); let step = 0;                    // V in the middle of a fight
  for (const v of ['behind', 'first', 'behind']) { s.rig.view = v; run(s, 0.6, 1 / 60, () => { step = Math.max(step, s.cam.position.distanceTo(last)); last.copy(s.cam.position); }); assert.equal(s.hidden, v === 'first', v); }
  assert.ok(step < 0.45, `no jump: ${step.toFixed(2)} m in one frame`);
  s.rig.view = 'first'; run(s, 1); s.rig.dispose?.(); assert.ok(!s.hidden, 'dispose');
});
test('first person: a blow turns the view for a moment, much less with reduced motion', () => {
  const turn = (reduced) => {
    const s = inside(2.6, 16 / 9, reduced); s.rig.sway = 0; run(s, 2); const q = s.cam.quaternion.clone(); let most = 0;
    s.rig.impact({ type: 'hit', who: 'foe', strength: 1, dir: V(1, 0, 0.3).normalize(), point: V(0, 2, 1) }); run(s, 1.5, 1 / 60, () => { most = Math.max(most, q.angleTo(s.cam.quaternion)); });
    assert.ok(q.angleTo(s.cam.quaternion) < 0.01, 'settles'); return most;
  };
  const full = turn(false), calm = turn(true); assert.ok(full > 0.03 && full < 0.25, `full ${full.toFixed(3)}`); assert.ok(calm < full * 0.5, `calm ${calm.toFixed(3)}`);
});
test('shake and punch-in settle, and do not depend on the frame rate', () => {
  const at = [];
  for (const dt of [1 / 30, 1 / 60, 1 / 144]) {
    const s = setup(); s.rig.mode = 'fight'; s.rig.sway = 1; run(s, 2, dt); const fov = s.cam.fov; s.rig.shake(1); s.rig.punchIn(1); let min = fov; run(s, 0.4, dt, () => { min = Math.min(min, s.cam.fov); });
    assert.ok(fov - min > 3 && fov - min < 9, `kick ${fov - min}`); run(s, 1.2, dt); assert.equal(s.rig.trauma, 0); assert.ok(Math.abs(s.cam.fov - fov) < 0.1); at.push(s.cam.position.clone());
  }
  assert.ok(at[0].distanceTo(at[2]) < 0.05, `${at[0].distanceTo(at[2])}`);
});
test('works alone, with a zero step, and a frozen clock', () => {
  const s = setup(); s.foe = null; const view = { player: s.player, foe: null };
  for (const m of ['title', 'mirror', 'fight', 'down', 'victory']) { s.rig.mode = m; for (const dt of [0, 0.016, 0.05, 0]) s.rig.update(dt, view); assert.ok(Number.isFinite(s.cam.position.length()), m); }
});
test('effects: few draw calls, no leaks, lights stay put', () => {
  const scene = new THREE.Scene(), fx = new Fx(scene, { reduced: false }), n = scene.children.length, p = V(0, 2, 0), d = V(0, 0, -1);
  assert.ok(scene.children.filter((c) => c.isMesh).length <= 8); assert.equal(scene.children.filter((c) => c.isPointLight).length, 2);
  for (let i = 0; i < 400; i++) { if (i % 9 === 0) { fx.sparks(p, d, 1); fx.shock(p, 1); fx.oil(p, d); fx.steam(p, d, 1); fx.splash(p, 1); } fx.update(1 / 60); }
  assert.equal(scene.children.length, n); for (const s of fx.pools) { assert.ok(s.high <= s.count); assert.ok(s.data.every(Number.isFinite)); }
  for (let i = 0; i < 900; i++) fx.update(1 / 60);
  for (const s of fx.pools) assert.equal(s.mesh.visible, false); assert.ok(fx.lamps.every((l) => l.intensity === 0)); assert.equal(fx.time, 0);
  fx.sparks(p, V(0, 0, 0), 0.5); fx.sparks(p, V(0, 1, 0), 0.5); fx.sparks(p, undefined, NaN); fx.clear();
});
test('sound engine is silent, not broken, where there is no audio', async () => {
  const a = new AudioEngine(); a.play('jab'); a.music('fight'); a.volume = 0.5; a.muted = true; a.update(0.016, { excitement: 1, danger: 1 }); a.motor(1); assert.equal(await a.unlock(), false);
});
