// The boxing with the finished robots: every kind of punch has to arrive, through a webcam too, and the balance has to hold.
//   node --test tests/fight.real.test.mjs            FIGHTS=80 for a finer balance table, TABLE=0 to skip it
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/three.bundle.min.js';
import { Fight } from '../js/fight/combat.js';
import { makeRng, solveArm } from '../js/fight/ai.js';
import { CameraRig } from '../js/stage/camera.js';
import { Robot } from '../js/robots/rig.js';
import { DESIGNS } from '../js/robots/designs.js';
import { ScriptedSource } from '../js/track/virtual.js';
import { makePose } from '../js/pose.js';
import { PoseSolver } from '../js/track/solver.js';
import * as Human from './solver-human.mjs';
import { Masher, KeyBoxer, Webcam, CamBoxer, bout } from './fight.people.mjs';

const DT = 1 / 60, FOES = ['bollard', 'tern', 'dredge'];

/** Throws `act` six times at an opponent who only stands in guard. */
function drill(foeId, act) {
  const fight = new Fight({ player: new Robot(DESIGNS.halyard), foe: new Robot(DESIGNS[foeId]), foeId, seed: 4 });
  const source = new ScriptedSource([0, 1, 2, 3, 4, 5].map((i) => ({ at: 3000 + i * 900, do: act })), { loop: false }), pose = makePose(), seen = { swing: 0, hit: 0, block: 0, names: new Set() };
  fight.startRound();
  for (let i = 1; i < 60 * 9; i++) {
    fight.brain.wait = fight.brain.defWait = 9; fight.brain.stepOut = false;
    fight.state.foe.health = fight.state.player.steam = 100;
    source.update(DT); source.sample(i * DT * 1000, pose);
    for (const e of fight.update(DT, i * DT * 1000, pose)) if (e.who === 'player' && e.type in seen) { seen[e.type]++; if (e.path) seen.names.add(e.path); }
  }
  return seen;
}

for (const foeId of FOES) test(`every punch reaches ${foeId}, once`, () => {
  for (const act of ['jabL', 'crossR', 'hookL', 'hookR', 'uppercutL', 'uppercutR', 'bodyL', 'bodyR']) {
    const s = drill(foeId, act);
    assert.ok(s.hit + s.block >= 5 && s.hit + s.block <= 6, `${act}: ${s.hit} hits and ${s.block} blocks from 6`);
    assert.ok(s.hit >= 2, `${act} is always blocked`);
    assert.ok(s.swing <= 7, `${act}: ${s.swing} swings from 6`);
    const path = /hook|uppercut/.exec(act)?.[0];
    if (path) assert.ok(s.names.has(path), `${act} was read as ${[...s.names]}`);
  }
});

for (const act of ['duck', 'slipL', 'slipR', 'leanBack', 'block', 'stepIn', 'stepL']) test(`${act} is not a punch`, () => {
  const s = drill('tern', act);
  assert.equal(s.hit + s.block, 0);
});

const V3 = THREE.Vector3, POLE = [new V3(-.35, -1, .1).normalize(), new V3(.35, -1, .1).normalize()], sh = new V3(), at = new V3();
/** Put a fist somewhere measured from its own shoulder: outward, up, forward (human metres). */
const fist = (p, side, out, up, ahead) => { const s = side ? 1 : -1; sh.set(s * .2, 0, 0).applyQuaternion(p.torso); solveArm(side ? p.armR : p.armL, sh, at.set(s * out, up, -ahead).add(sh), POLE[side], .29, .35); };
/** Somebody in front of the webcam, and an opponent who only stands there. */
function camera(foeId, draw, seconds, seed, opts) {
  const fight = new Fight({ player: new Robot(DESIGNS.halyard), foe: new Robot(DESIGNS[foeId]), foeId, seed }), cam = new Webcam(makeRng(seed), opts), pose = makePose(), seen = { swing: 0, hit: 0, block: 0 };
  fight.startRound();
  for (let i = 1; i < 60 * seconds; i++) {
    fight.brain.wait = fight.brain.defWait = 9; fight.brain.stepOut = false; fight.state.foe.health = fight.state.player.steam = 100;
    draw(pose, i * DT); for (const e of fight.update(DT, i * DT * 1000, cam.see(pose, DT))) if (e.who === 'player' && e.type in seen) seen[e.type]++;
  }
  return { ...seen, fight };
}

test('honest straights land through a late, shaky, short-sighted webcam', () => {
  const ease = (x) => (x = Math.min(1, Math.max(0, x)), x * x * (3 - 2 * x)), turn = new THREE.Euler();
  for (const foeId of FOES) for (const delay of [.06, .11]) {
    const s = camera(foeId, (p, t) => {
      const d = (t - 2) % 1, side = Math.floor(t - 2) & 1, k = t < 2 ? 0 : ease(d / .17) * (1 - ease((d - .22) / .26));      // one a second, left and right, the pace of a normal person
      p.torso.setFromEuler(turn.set(0, side ? .5 * k : -.3 * k, 0));
      for (const i of [0, 1]) { const q = i === side ? k : 0; fist(p, i, .02 - .16 * q, -.04 + .15 * q, .27 + .36 * q); }
    }, 26, 5, { delay });
    assert.ok(s.hit + s.block >= 20 && s.hit + s.block <= 24, `${foeId}, ${delay * 1000} ms late: ${s.hit} hits and ${s.block} blocks from 24`);
    assert.ok(s.hit >= 10, `${foeId}: only ${s.hit} clean`); assert.ok(s.swing <= 26, `${foeId}: ${s.swing} swings from 24`);
  }
});

test('slow pushes, waving and holding still do nothing through that webcam', () => {
  const still = {
    push(p, t) { fist(p, 1, -.10, .08, .40 + .22 * Math.sin(t * 2.4)); fist(p, 0, .02, -.1, .3); },
    wave(p, t) { fist(p, 1, -.02 + .20 * Math.sin(t * 4.5), .12, .46); fist(p, 0, .02, -.10, .30); },
    hold(p) { fist(p, 1, -.12, .08, .62); fist(p, 0, -.12, .08, .62); },
    guard(p) { fist(p, 0, -.05, .04, .30); fist(p, 1, -.05, .04, .26); },
  };
  for (const foeId of FOES) for (const [name, draw] of Object.entries(still)) for (const seed of [3, 9]) {
    const s = camera(foeId, draw, 14, seed); assert.equal(s.hit + s.block, 0, `${name} scored on ${foeId}: ${s.hit} hits, ${s.block} blocks`);
  }
});

test('one punch counts once all the way from the synthetic webcam through the real solver', () => {
  const { straight, hook, pulse, guard, wide, copyPose } = Human, moves = {
    jab: (t, p) => straight(p, 0, pulse(t % 1000, 100, 160, 30, 240)), cross: (t, p) => straight(p, 1, pulse(t % 1000, 100, 190, 30, 280)),
    hookL: (t, p) => hook(p, 0, pulse(t % 1000, 100, 240, 30, 280)), hookR: (t, p) => hook(p, 1, pulse(t % 1000, 100, 260, 30, 300)), guard() {},
  };
  for (const foeId of FOES) for (const [name, motion] of Object.entries(moves)) {
    const cam = new Human.Webcam({ seed: 7 }), solver = new PoseSolver(), fight = new Fight({ player: new Robot(DESIGNS.halyard), foe: new Robot(DESIGNS[foeId]), foeId, seed: 4, camera: true }), seen = { swing: 0, hit: 0, block: 0 };
    solver.beginCalibration(); let t = Human.play(solver, cam, (_, p) => copyPose(p, wide()), { ms: 2200 }); t = Human.play(solver, cam, () => {}, { from: t, ms: 2600 }); fight.startRound();
    const each = (now, pose) => { fight.brain.wait = fight.brain.defWait = 9; fight.brain.stepOut = false; fight.state.foe.health = fight.state.player.steam = 100; for (const e of fight.update(DT, now, pose)) if (e.who === 'player' && e.type in seen) seen[e.type]++; };
    t = Human.play(solver, cam, () => {}, { from: t, ms: 1500, hz: 60, each }); Human.play(solver, cam, motion, { from: t, ms: 12000, hz: 60, each });
    const n = seen.hit + seen.block, note = `${name} at ${foeId}: ${seen.swing} swings, ${seen.hit} hits and ${seen.block} blocks from 12`;
    if (name === 'guard') assert.equal(seen.swing + n, 0, note); else assert.ok(n >= 8 && n <= 13 && seen.swing >= 11 && seen.swing <= 13, note);
  }
});

test('an arm that is punching does not guard, and hands never stop working', () => {
  const fight = new Fight({ player: new Robot(DESIGNS.halyard), foe: new Robot(DESIGNS.dredge), foeId: 'dredge', seed: 4 }), man = new Masher(makeRng(2)); let mid = 0, winded = 0, low = 100, last = 0;
  fight.startRound();
  for (let i = 1; i < 60 * 24; i++) {
    fight.brain.wait = 9; fight.state.foe.health = fight.state.player.health = 100;
    const evs = fight.update(DT, i * DT * 1000, man.update(DT, fight)); low = Math.min(low, fight.state.player.steam);
    for (const side of [0, 1]) if (fight.me.swings[side].live && fight.me.swings[side].ext > .8 && fight.me.swings[side].travel > .1) { mid++; assert.ok(fight.engaged(fight.me, side)); }
    for (const e of evs) { if (e.type === 'winded' && e.who === 'player') winded++; if (e.type === 'swing' && e.who === 'player') last = i; }
  }
  assert.ok(mid > 40, `${mid} frames looked at`); assert.ok(winded >= 1 && low < 5, `never ran out of steam (${low.toFixed(0)})`);
  assert.ok(last > 60 * 22, 'the robot stopped copying a tired player');
});

test('throwing faster, or the same punch over and over, does less and less', () => {
  const run = (keys, every) => {
    const fight = new Fight({ player: new Robot(DESIGNS.halyard), foe: new Robot(DESIGNS.tern), foeId: 'tern', seed: 4 }), man = new Masher(makeRng(2), { keys, every }), all = []; fight.startRound();
    for (let i = 1; i < 60 * 30; i++) { fight.brain.wait = 9; fight.state.foe.health = 100; for (const e of fight.update(DT, i * DT * 1000, man.update(DT, fight))) if (e.type === 'hit' && e.who === 'player') all.push(e.damage); }
    return { total: all.reduce((a, b) => a + b, 0), each: all.reduce((a, b) => a + b, 0) / all.length };
  };
  const calm = run('JKNK', 62), mad = run('JKNK', 22), one = run('K', 62);
  assert.ok(mad.total < 1.15 * calm.total, `three times the punches did ${(mad.total / calm.total).toFixed(2)} times the damage`);
  assert.ok(one.each < .85 * run('K', 170).each, 'a repeated punch keeps its weight');
});

test('taking a punch shakes the picture more than landing one', () => {
  const push = new V3(0, 0, 1), feel = (e) => {
    const rig = new CameraRig(new THREE.PerspectiveCamera(36, 16 / 9, .05, 100), { reduced: false }); let most = 0; rig.mode = 'fight';
    const p = new Robot(DESIGNS.halyard), f = new Robot(DESIGNS.bollard); p.group.position.set(0, 0, .9); f.group.position.set(0, 0, -.9); f.group.rotation.y = Math.PI; p.applyPose(makePose(), DT); f.applyPose(makePose(), DT);
    const was = new V3(), from = new THREE.Quaternion(); for (let i = 0; i < 240; i++) rig.update(DT, { player: p, foe: f });
    was.copy(rig.camera.position); from.copy(rig.camera.quaternion); rig.impact(e);
    for (let i = 0; i < 30; i++) { rig.update(DT, { player: p, foe: f }); most = Math.max(most, from.angleTo(rig.camera.quaternion)); }
    return most;
  };
  const hit = { type: 'hit', punch: 'cross', heavy: false, strength: .6, dir: push }, given = feel({ ...hit, who: 'player', target: 'head' }), taken = feel({ ...hit, who: 'foe', target: 'head' });
  assert.ok(given > .001 && taken > 1.5 * given, `taken ${taken.toFixed(4)}, given ${given.toFixed(4)}`);
});

test('the balance: who beats whom', { skip: process.env.TABLE === '0' }, () => {
  const N = +(process.env.FIGHTS ?? 8), rows = [], win = {}, men = { masher: Masher, keyboard: KeyBoxer, webcam: CamBoxer };
  for (const foeId of FOES) for (const [name, Man] of Object.entries(men)) {
    const sum = { win: 0, sec: 0, rounds: 0, thrown: 0, hits: 0, blocks: 0, dodges: 0, damage: 0, downs: 0, 'foe per min': 0, 'foe hits': 0, 'foe damage': 0, 'foe downs': 0 };
    for (let i = 0; i < N; i++) {
      const { state: s, seconds } = bout({ Fight, foeId, man: new Man(makeRng(99 + i * 31)), seed: 1000 + i * 7919, camera: name === 'webcam' }), p = s.stats.player, f = s.stats.foe;
      sum.win += s.winner === 'player' ? 100 : 0; sum.sec += seconds; sum.rounds += s.round; sum.thrown += p.thrown; sum.hits += p.landed; sum.blocks += p.blocked; sum.dodges += p.dodged; sum.damage += p.damage; sum.downs += p.knockdowns;
      sum['foe per min'] += f.thrown / seconds * 60; sum['foe hits'] += f.landed; sum['foe damage'] += f.damage; sum['foe downs'] += f.knockdowns;
    }
    const row = { foe: foeId, player: name }; for (const k in sum) row[k] = +(sum[k] / N).toFixed(/downs|rounds/.test(k) ? 1 : 0);
    rows.push(row); win[`${foeId} ${name}`] = row.win;
  }
  console.table(rows);
  // The wanted figures, with room for luck when there are few fights.
  const luck = 100 / Math.sqrt(N);
  for (const [foeId, want] of [['bollard', 85], ['tern', 65], ['dredge', 45]]) assert.ok(Math.abs(win[`${foeId} webcam`] - want) <= 10 + luck, `a decent webcam boxer beats ${foeId} ${win[`${foeId} webcam`]}%, wanted about ${want}%`);
  for (const [foeId, most] of [['bollard', 25], ['tern', 8], ['dredge', 4]]) assert.ok(win[`${foeId} masher`] <= most + luck, `mashing beats ${foeId} ${win[`${foeId} masher`]}%`);
});
