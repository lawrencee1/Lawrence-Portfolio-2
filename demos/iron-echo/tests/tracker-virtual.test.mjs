// node --test tests/tracker-virtual.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { makePose } from '../js/pose.js';
import { Boxer, ScriptedSource, ATTRACT_SCRIPT } from '../js/track/virtual.js';

const DIRS = [['armL', 'u'], ['armL', 'f'], ['armL', 'h'], ['armR', 'u'], ['armR', 'f'], ['armR', 'h']];
const copy = (p) => ({ root: p.root.clone(), pelvis: p.pelvis.clone(), torso: p.torso.clone(), head: p.head.clone(), dirs: DIRS.map(([a, k]) => p[a][k].clone()) });
export function audit(step, frames, dtOf) {
  const p = makePose(), worst = { arm: 0, torso: 0, root: 0, what: '' };
  let last = null;
  for (let i = 0; i < frames; i++) {
    const dt = dtOf(i); step(i, dt, p);
    const c = copy(p);
    for (const [j, v] of c.dirs.entries()) { assert.ok(Math.abs(v.length() - 1) < 1e-6, `unit ${DIRS[j]} at ${i}: ${v.length()}`); }
    for (const q of [c.pelvis, c.torso, c.head]) assert.ok(Math.abs(q.length() - 1) < 1e-6, 'unit quaternion');
    assert.ok([c.root.x, c.root.y, c.root.z].every(Number.isFinite), 'finite root');
    assert.ok(Math.abs(c.root.x) < 0.8 && c.root.y > -0.6 && c.root.y < 0.12 && Math.abs(c.root.z) < 0.8, `root in range ${c.root.toArray()}`);
    if (last && dt > 0) {
      c.dirs.forEach((v, j) => { const w = v.angleTo(last.dirs[j]) / dt; if (w > worst.arm) { worst.arm = w; worst.what = DIRS[j].join('.') + '@' + i; } });
      worst.torso = Math.max(worst.torso, c.torso.angleTo(last.torso) / dt); worst.root = Math.max(worst.root, c.root.distanceTo(last.root) / dt);
    }
    last = c;
  }
  return worst;
}
const sane = (w, label) => { console.log(label, w); assert.ok(w.arm < 60, 'arm speed'); assert.ok(w.torso < 28, 'torso speed'); assert.ok(w.root < 5, 'root speed'); };

for (const name of ['jabL', 'crossR', 'hookL', 'hookR', 'uppercutL', 'uppercutR', 'bodyL', 'bodyR', 'duck', 'slipL', 'slipR', 'block', 'leanBack', 'pump', 'stepIn', 'stepL'])
  test(name, () => {
    const s = new ScriptedSource([{ at: 100, do: name }], { loop: false });
    let now = 0; sane(audit((i, dt, p) => s.sample(now += dt * 1000, p), 1500, () => 1 / 500), name);
  });

test('attract script loops without a seam', () => {
  const s = new ScriptedSource(ATTRACT_SCRIPT); let now = 0;
  sane(audit((i, dt, p) => s.sample(now += dt * 1000, p), 60 * 45, () => 1 / 60), 'attract');
});

test('random mashing at uneven frame rates stays smooth', () => {
  const b = new Boxer(3); let seed = 11; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const kinds = ['straight', 'hook', 'uppercut', 'body'];
  sane(audit((i, dt, p) => {
    if (rnd() < 0.10) b.punch(kinds[(rnd() * 4) | 0], rnd() < 0.5 ? 0 : 1, rnd() < 0.3);
    if (rnd() < 0.15) { b.release(0); b.release(1); }
    if (rnd() < 0.03) b.input.lean = rnd() * 2 - 1; if (rnd() < 0.02) b.input.duck = rnd() < 0.5 ? 0 : 1;
    if (rnd() < 0.02) b.input.block = rnd() < 0.4; if (rnd() < 0.004) b.pumpOnce();
    if (rnd() < 0.02) { b.input.x = ((rnd() * 3) | 0) - 1; b.input.z = ((rnd() * 3) | 0) - 1; }
    b.step(dt); b.write(p, 0);
  }, 40000, () => [1 / 144, 1 / 60, 1 / 60, 1 / 30, 0.05][(rnd() * 5) | 0]), 'mash');
});
