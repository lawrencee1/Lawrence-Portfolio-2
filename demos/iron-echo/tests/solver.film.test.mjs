// The pose solver against real MediaPipe output. Two people were drawn in 3D from known poses, filmed by a
// webcam as a laptop has it (blur, noise, 30 fps), and the real pose model ran on those pictures. solver.film.json
// holds what it answered and the true poses: arms out, guard, then punches, hooks, uppercuts, slips, leans and steps.
// The film is played back with a 60 ms camera delay at 60 Hz, as in the game. Run: node --test tests/solver.film.test.mjs
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../vendor/three/three.bundle.min.js';
import { makePose, copyPose } from '../js/pose.js';
import { PoseSolver } from '../js/track/solver.js';

const FILM = JSON.parse(fs.readFileSync(new URL('./solver.film.json', import.meta.url))), J = FILM.joints, DELAY = 60, DEG = 180 / Math.PI, rows = [];
function check(what, value, unit, max, min = -Infinity) {
  rows.push(`  ${what.padEnd(62)} ${value.toFixed(Math.abs(value) < 10 ? 2 : 1).padStart(6)} ${unit.padEnd(4)} ${min === -Infinity ? `< ${max}` : `${min} to ${max}`}`);
  assert.ok(value <= max && value >= min, `${what}: ${value.toFixed(3)} ${unit}, wanted ${min} to ${max}`);
}
after(() => console.log(['', ...rows, ''].join('\n')));
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, angle = (a, b) => a.angleTo(b) * DEG, turn = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.dot(b)))) * DEG;
const unpack = (s, T) => { const b = Buffer.from(s, 'base64'); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };

/** Camera frames as the tracker delivers them, and the true pose at any time. */
function open(clip) {
  const pos = unpack(clip.pos, Int16Array), vis = unpack(clip.vis, Uint8Array), tr = unpack(clip.truth, Int16Array), n = tr.length / 23, frames = [];
  for (let i = 0; i < n; i++) {
    const image = new Float32Array(132), world = new Float32Array(132);
    J.forEach((j, k) => {
      const o = (i * J.length + k) * 5, v = vis[i * J.length + k] / 255;
      image.set([pos[o] / FILM.image, pos[o + 1] / FILM.image, 0, v], j * 4); world.set([pos[o + 2] / FILM.world, pos[o + 3] / FILM.world, pos[o + 4] / FILM.world, v], j * 4);
    });
    frames.push({ type: 'pose', t: i * 1000 / FILM.fps, inferMs: 20, image, world });
  }
  const at = (i, p) => {
    let o = i * 23; const v3 = (v) => v.set(tr[o++], tr[o++], tr[o++]), q4 = (q) => q.set(tr[o++], tr[o++], tr[o++], tr[o++]).normalize();
    for (const a of [p.armL, p.armR]) { v3(a.u).normalize(); v3(a.f).normalize(); }
    q4(p.torso); q4(p.head); v3(p.root).divideScalar(FILM.root); return p;
  }, a = makePose(), b = makePose();
  const truth = (t) => {
    const x = Math.min(n - 1.001, Math.max(0, t * FILM.fps / 1000)), i = Math.floor(x), k = x - i; at(i, a); at(i + 1, b);
    for (const s of ['armL', 'armR']) { a[s].u.lerp(b[s].u, k).normalize(); a[s].f.lerp(b[s].f, k).normalize(); }
    a.torso.slerp(b.torso, k); a.head.slerp(b.head, k); a.root.lerp(b.root, k); return a;
  };
  return { frames, truth, end: (n - 1) * 1000 / FILM.fps };
}

for (const clip of FILM.clips) test(`filmed player, ${clip.name}: the robot does what the player does`, () => {
  const { frames, truth, end } = open(clip), s = new PoseSolver(), rec = [], name = clip.name; let i = 0, done = 0, guard = 0;
  s.beginCalibration();
  for (let t = 0; t < end; t += 1000 / 60) {
    while (i < frames.length && frames[i].t + DELAY <= t) s.push(frames[i++], clip.aspect);
    const p = s.sample(t, makePose()), step = s.calibration.step; if (!guard && step === 'guard') guard = t; if (!done && step === 'done') done = t;
    rec.push([t, copyPose(makePose(), p)]);
  }
  check(`${name}: arms out measured after`, guard / 1000, 's', 1.9); check(`${name}: guard measured after`, (done - clip.guardAt) / 1000, 's', 1.7);
  const wrist = (a) => a.u.clone().multiplyScalar(clip.upper).addScaledVector(a.f, clip.fore);
  let late = 0, least = Infinity;
  for (let L = 0; L <= 160; L += 5) {
    const e = mean(rec.filter(([t]) => t > clip.play).map(([t, p]) => { const q = truth(t - L); return wrist(p.armL).distanceTo(wrist(q.armL)) + wrist(p.armR).distanceTo(wrist(q.armR)); }));
    if (e < least) { least = e; late = L; }
  }
  // from the true movement to the drawn frame: camera 60 ms, about 15 to 25 ms of the detector's own, and the solver
  check(`${name}: delay`, late, 'ms', 90);
  const over = (from, to) => {
    const r = { u: [], f: [], w: [], torso: [], fist: [[], []] };
    for (const [t, p] of rec) if (t > from && t < to) {
      const q = truth(t - late); r.torso.push(turn(p.torso, q.torso));
      ['armL', 'armR'].forEach((k, n) => { r.u.push(angle(p[k].u, q[k].u)); r.f.push(angle(p[k].f, q[k].f)); r.w.push(100 * wrist(p[k]).distanceTo(wrist(q[k]))); r.fist[n].push(wrist(p[k])); });
    }
    const shake = r.fist.map((v) => { const m = v.reduce((x, y) => x.add(y), new THREE.Vector3()).divideScalar(v.length); return 100 * Math.sqrt(mean(v.map((x) => x.distanceToSquared(m)))); });
    return { u: mean(r.u), f: mean(r.f), w: mean(r.w), torso: mean(r.torso), shake: Math.max(...shake) };
  };
  const w = over(400, clip.wideEnd - 60), g = over(done + 400, clip.play), p = over(clip.play, end);
  check(`${name}, arms out: upper arm off`, w.u, 'deg', 8); check(`${name}, arms out: forearm off`, w.f, 'deg', 8);
  check(`${name}, guard: upper arm off`, g.u, 'deg', 13); check(`${name}, guard: forearm off`, g.f, 'deg', 9); check(`${name}, guard: fist off`, g.w, 'cm', 6);
  check(`${name}, guard: torso off`, g.torso, 'deg', 8); check(`${name}, guard: fist shake`, g.shake, 'cm', 1);
  check(`${name}, playing: fist off`, p.w, 'cm', 8); check(`${name}, playing: torso off`, p.torso, 'deg', 9);
  // straight punches, held against the true fist: how far forward, and where it points when it is there
  const reach = [], aim = [];
  for (const [what, from, to] of clip.events) if (/^(jab|cross)/.test(what)) {
    const k = `arm${what.at(-1)}`; let far = [0], real = [0];
    for (const [t, pose] of rec) if (t > from + 40 && t < to + 40) {
      const a = wrist(pose[k]), b = wrist(truth(t - late)[k]); if (-a.z > far[0]) far = [-a.z, a]; if (-b.z > real[0]) real = [-b.z, b];
    }
    reach.push(far[0] / real[0]); aim.push(angle(far[1], real[1]));
  }
  check(`${name}, straight punches: reach, share of the truth`, mean(reach), '', 1.08, 0.92); check(`${name}, straight punches: least reach`, Math.min(...reach), '', 1.1, 0.88);
  check(`${name}, straight punches: aim off`, mean(aim), 'deg', 9);
});
