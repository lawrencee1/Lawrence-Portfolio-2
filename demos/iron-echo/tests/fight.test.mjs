// node --test tests/fight.test.mjs            TABLE=0 skips the slow part
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/three.bundle.min.js';
import { makePose, copyPose } from '../js/pose.js';
import { Fight } from '../js/fight/combat.js';
import { makeRng, solveArm } from '../js/fight/ai.js';
import { ROSTER, PLAYER, fighter } from '../js/fight/roster.js';
import { StandIn, Person, play } from './fight.stand-in.mjs';

const V3 = THREE.Vector3, FOES = ROSTER.map((r) => r.id), DT = 1 / 60;
const count = (evs, type, who) => evs.filter((e) => e.type === type && (!who || e.who === who)).length;

/** A player who holds one drawn pose per moment: draw(pose, t, state) moves the arms and hips. */
class Puppet {
  constructor(draw) { this.draw = draw; this.pose = makePose(); this.t = 0; }
  hear() {}
  update(dt, fight) { this.t += dt; this.draw(this.pose, this.t, fight); return this.pose; }
}
const POLE = [new V3(-.35, -1, .1).normalize(), new V3(.35, -1, .1).normalize()], sh = new V3(), at = new V3();
/** Put a fist somewhere measured from its own shoulder: outward, up, forward (human metres). */
function fist(pose, side, out, up, ahead) {
  const s = side ? 1 : -1; sh.set(s * .2, 0, 0).applyQuaternion(pose.torso);
  solveArm(side ? pose.armR : pose.armL, sh, at.set(s * out, up, -ahead).add(sh), POLE[side], .29, .35);
}
const relaxed = (p) => { fist(p, 0, .06, -.52, .10); fist(p, 1, .06, -.52, .10); };
const covered = (p) => { fist(p, 0, -.07, .14, .24); fist(p, 1, -.07, .14, .22); };

/** A fight in which the opponent only does what the script says. */
function scripted(foeId, draw, { seed = 3, moves = null, at: when = 2.5, seconds = 5, hold = true, high = false, ...opts } = {}) {
  const player = new StandIn('halyard'), foe = new StandIn(foeId), fight = new Fight({ player, foe, foeId, seed, ...opts }), man = new Puppet(draw), all = [];
  fight.startRound(); let now = 1000, sent = false; man.launch = Infinity;
  for (let t = 0; t < seconds; t += DT) {
    now += DT * 1000;
    if (hold) fight.brain.wait = 9;
    if (hold) { fight.brain.defWait = 9; fight.brain.ghBias = .6; fight.brain.ghBiasT = high ? 1 : 0; fight.brain.stepOut = false; }
    if (moves && !sent && t >= when) { sent = true; man.launch = man.t; fight.brain.queue = moves; fight.brain.qi = 0; fight.brain.qWait = 0; }
    for (const e of fight.update(DT, now, man.update(DT, fight))) all.push({ ...e, t });
  }
  return { fight, all, player, foe };
}
const move = (text) => [{ side: text[0] === 'L' ? 0 : 1, kind: text[1], feint: text[2] === '?' }];

test('roster is complete and plainly written', () => {
  assert.deepEqual(FOES, ['bollard', 'tern', 'dredge']);
  for (const r of [...ROSTER, PLAYER]) {
    for (const k of ['power', 'speed', 'armour', 'reach', 'temper']) assert.ok(r.stats[k] >= 0 && r.stats[k] <= 10);
    for (const k of ['name', 'title', 'line']) { assert.ok(r[k].length > 3); assert.ok(!/[\u2013\u2014]/.test(r[k])); }
  }
  assert.equal(fighter('tern').name, 'Tern');
});

let worstYaw = 0;
test('poses are sound: finite, unit length, no joint ever snaps; feet stay in the ring and apart', () => {
  let worst = 0, turn = 0, stride = 0, closest = 9, widest = 0;
  for (const foeId of FOES) for (let i = 0; i < 4; i++) {
    const last = makePose(); let first = true, yaw = 0; const pos = new V3();
    play({ Fight, foeId, style: ['boxer', 'idle', 'flail', 'jab'][i], seed: 50 + i, rng: makeRng(7 + i), limit: 120,
      watch(fight, evs, dt) {
        const p = fight.foePose, me = fight.me.robot.group, it = fight.it.robot.group;
        for (const a of ['armL', 'armR']) for (const k of ['u', 'f', 'h']) {
          const v = p[a][k]; assert.ok(Math.abs(v.length() - 1) < 1e-4, `${a}.${k} is not a unit vector`);
          if (!first) worst = Math.max(worst, Math.acos(Math.min(1, v.dot(last[a][k]))) / dt);
        }
        for (const k of ['pelvis', 'torso', 'head']) { assert.ok(Math.abs(p[k].length() - 1) < 1e-4); if (!first) turn = Math.max(turn, p[k].angleTo(last[k]) / dt); }
        assert.ok(p.root.length() < .8);
        for (const n of [me.position.x, me.position.z, it.position.x, it.position.z, me.rotation.y, it.rotation.y, fight.state.player.health, fight.state.foe.health, fight.state.player.steam, fight.state.foe.steam]) assert.ok(Number.isFinite(n));
        for (const e of evs) for (const n of [e.strength, e.damage, e.speed]) if (n !== undefined) assert.ok(Number.isFinite(n));
        for (const e of evs) if (e.dir) assert.ok(Math.abs(e.dir.length() - 1) < 1e-3);
        if (!first) { stride = Math.max(stride, pos.distanceTo(me.position) / dt); worstYaw = Math.max(worstYaw, Math.abs(me.rotation.y - yaw) / dt); }
        const V = [fight.me.robot.volumes, fight.it.robot.volumes];
        if (fight.state.phase === 'fighting') closest = Math.min(closest, V[0].chest.c.distanceTo(V[1].chest.c) - V[0].chest.r - V[1].chest.r);
        widest = Math.max(widest, Math.hypot(me.position.x, me.position.z), Math.hypot(it.position.x, it.position.z));
        pos.copy(me.position); yaw = me.rotation.y; copyPose(last, p); first = false;
      } });
  }
  console.log(`  joints up to ${worst.toFixed(1)} rad/s, torso ${turn.toFixed(1)} rad/s, player steps up to ${stride.toFixed(2)} m/s and turns ${worstYaw.toFixed(2)} rad/s, chests never nearer than ${closest.toFixed(2)} m, widest ${widest.toFixed(2)} m`);
  assert.ok(worst < 36); assert.ok(turn < 16); assert.ok(closest > 0); assert.ok(widest < 2.62); assert.ok(worstYaw < 1.7); assert.ok(stride < 8);
});

test('same seed, same fight', () => {
  const run = () => play({ Fight, foeId: 'tern', style: 'boxer', seed: 11, rng: makeRng(4) });
  const a = run(), b = run();
  assert.equal(a.seconds, b.seconds); assert.deepEqual(a.state.stats, b.state.stats);
});

test('waving slowly, holding an arm out, fidgeting and dancing score nothing', () => {
  const noise = makeRng(8), still = {
    wave(p, t) { fist(p, 1, -.02 + .20 * Math.sin(t * 5), .12, .48); fist(p, 0, .02, -.10, .30); },
    hold(p) { fist(p, 1, -.12, .08, .62); fist(p, 0, -.12, .08, .62); },
    push(p, t) { fist(p, 1, -.10, .08, .40 + .22 * Math.sin(t * 2.4)); fist(p, 0, .02, -.1, .3); },
    fidget(p, t) { if (Math.round(t * 60) % 2) return; for (const s of [0, 1]) fist(p, s, .02 + (noise() - .5) * .03, -.08 + (noise() - .5) * .03, .30 + (noise() - .5) * .03); },
    dance(p, t) { p.root.set(.15 * Math.sin(t * 6), -.08 + .08 * Math.sin(t * 12), .1 * Math.sin(t * 5)); fist(p, 0, .02, -.1, .3); fist(p, 1, .02, -.1, .3); },
  };
  for (const foeId of FOES) for (const [name, draw] of Object.entries(still)) {
    const { fight, all } = scripted(foeId, draw, { seconds: 14 });
    assert.equal(count(all, 'hit', 'player') + count(all, 'block', 'player'), 0, `${name} touched ${foeId}`);
    assert.equal(fight.state.foe.health, 100);
  }
});

/** Straight right thrown at t0: out in `s` seconds, then left hanging in the air. */
const straight = (t0, s = .2, back = Infinity) => (p, t) => {
  const k = Math.min(1, Math.max(0, (t - t0) / s)) * (t > t0 + s + back ? Math.max(0, 1 - (t - t0 - s - back) / .25) : 1), e = k * k * (3 - 2 * k);
  p.torso.setFromEuler(new THREE.Euler(0, -.2 + .55 * e, 0)); fist(p, 0, .0, -.06, .28);
  fist(p, 1, .02 - .20 * e, -.08 + .22 * e, .24 + .38 * e);
};
test('one punch lands once, and has to be pulled back before the next', () => {
  for (const foeId of FOES) for (const assist of [0, .5, 1]) {
    const one = scripted(foeId, straight(3), { assist, seconds: 6 }), n = count(one.all, 'hit', 'player') + count(one.all, 'block', 'player');
    assert.ok(n <= 1, `${foeId} was touched ${n} times by one punch`);
    if (assist === 1) assert.equal(n, 1, `an honest right hand never reached ${foeId}`);
    assert.equal(count(one.all, 'swing', 'player'), 1);
  }
});

test('slow motion does not turn a slow hand into a punch', () => {
  const player = new StandIn('halyard'), foe = new StandIn('bollard'), fight = new Fight({ player, foe, foeId: 'bollard', seed: 2 }), p = makePose();
  fight.startRound(); let now = 0, hits = 0;
  for (let i = 0; i < 900; i++) {
    now += DT * 1000; fight.brain.wait = 9; fist(p, 1, -.10, .10, .42 + .2 * Math.sin(now * .0024)); fist(p, 0, 0, -.1, .3);
    hits += count(fight.update(i % 60 < 20 ? DT * .12 : DT, now, p), 'swing', 'player');
  }
  assert.equal(hits, 0);
});

test('fast hands never pass through: every frame rate sees the same punch', () => {
  for (const hz of [20, 30, 60, 144]) {
    const player = new StandIn('halyard'), foe = new StandIn('bollard'), fight = new Fight({ player, foe, foeId: 'bollard', seed: 2 }), man = new Puppet(straight(3, .13));
    fight.startRound(); let now = 0, touched = 0;
    for (let t = 0; t < 4; t += 1 / hz) { now += 1000 / hz; fight.brain.wait = 9; fight.brain.defWait = 9; const evs = fight.update(1 / hz, now, man.update(1 / hz, fight)); touched += count(evs, 'hit', 'player') + count(evs, 'block', 'player'); }
    assert.equal(touched, 1, `at ${hz} Hz`);
  }
});

test('a duck under a hook takes no damage; standing there does', () => {
  for (const foeId of FOES) {
    let stood = 0, slipped = 0, clean = 0;
    for (let i = 0; i < 12; i++) for (const m of ['Lh', 'Rh']) {
      const still = scripted(foeId, relaxed, { seed: i + 1, moves: move(m), seconds: 4 });
      stood += count(still.all, 'hit', 'foe');
      const duck = scripted(foeId, function (p, t) {
        relaxed(p); const d = t - this.launch, k = d > .38 && d < 1.3 ? Math.min(1, (d - .38) / .2) : 0;
        p.root.y = -.27 * k; p.torso.setFromEuler(new THREE.Euler(-.2 * k, 0, 0));
      }, { seed: i + 1, moves: move(m), seconds: 4 });
      if (!count(duck.all, 'hit', 'foe') && duck.fight.state.player.health === 100) clean++;
      slipped += count(duck.all, 'dodge', 'foe');
    }
    console.log(`  ${foeId}: standing still was hit ${stood}/24, ducking stayed clean ${clean}/24 (${slipped} seen as dodges)`);
    assert.ok(stood >= 22); assert.equal(clean, 24); assert.ok(slipped >= 20);
  }
});

test('a raised guard blocks a straight; low hands do not', () => {
  for (const foeId of FOES) for (const m of ['Lj', 'Rc']) {
    let open = 0, shut = 0, hurt = 0;
    for (let i = 0; i < 12; i++) {
      open += count(scripted(foeId, relaxed, { seed: i + 1, moves: move(m), seconds: 4 }).all, 'hit', 'foe');
      const g = scripted(foeId, covered, { seed: i + 1, moves: move(m), seconds: 4 });
      shut += count(g.all, 'block', 'foe'); hurt = Math.max(hurt, 100 - g.fight.state.player.health);
    }
    assert.ok(open >= 11, `${foeId} ${m} hit low hands ${open}/12`); assert.equal(shut, 12, `${foeId} ${m} blocked ${shut}/12`); assert.ok(hurt < 1.5, `chip ${hurt}`);
  }
});

test('stepping back makes it fall short, and the opponent is open after a miss', () => {
  for (const foeId of FOES) {
    let hits = 0, open = 0;
    for (let i = 0; i < 12; i++) {
      const r = scripted(foeId, function (p, t) { relaxed(p); const d = t - this.launch; p.root.z = .42 * Math.min(1, Math.max(0, (d - .30) / .22)); }, { seed: i + 1, moves: move('Rc'), seconds: 4 });
      hits += count(r.all, 'hit', 'foe'); if (r.fight.state.foe.open || count(r.all, 'dodge', 'foe')) open++;
    }
    assert.ok(hits <= 1, `${foeId} still landed ${hits}/12`); assert.ok(open >= 9, `${foeId} open ${open}/12`);
  }
});

test('punches are named by the path of the fist', () => {
  const e = new THREE.Euler(), path = {
    cross: straight(3),
    jab: (p, t) => { const k = Math.min(1, Math.max(0, (t - 3) / .18)); fist(p, 1, 0, -.06, .26); fist(p, 0, .02 - .2 * k, -.06 + .2 * k, .26 + .36 * k); },
    hook: (p, t) => { const k = Math.min(1, Math.max(0, (t - 3) / .24)), a = 1.35 * (1 - k) - .5 * k; p.torso.setFromEuler(e.set(0, -.4 + .8 * k, 0)); fist(p, 0, 0, -.06, .26); fist(p, 1, .36 * Math.sin(a) - .05, .12, .18 + .32 * Math.cos(a)); },
    uppercut: (p, t) => { const k = Math.min(1, Math.max(0, (t - 3) / .22)); p.torso.setFromEuler(e.set(0, -.2 + .5 * k, 0)); fist(p, 0, 0, -.06, .26); fist(p, 1, .02 - .18 * k, -.42 + .64 * k, .26 + .16 * k); },
    body: (p, t) => { const k = Math.min(1, Math.max(0, (t - 3) / .2)); p.root.y = -.12 * k; p.torso.setFromEuler(e.set(-.1 * k, -.2 + .5 * k, 0)); fist(p, 0, 0, -.06, .26); fist(p, 1, .02 - .2 * k, -.14 - .22 * k, .24 + .34 * k); },
  };
  for (const [name, draw] of Object.entries(path)) {
    let landed = null;
    for (let seed = 1; seed < 9 && !landed; seed++) landed = scripted('bollard', draw, { seconds: 4, seed, high: name === 'body' }).all.find((x) => x.type === 'hit' && x.who === 'player');
    assert.ok(landed, `${name} never got through`); assert.equal(landed.punch, name);
  }
});

test('better form hits harder, body shots drain steam, an empty tank never disables you', () => {
  const damage = (draw, prep) => { const player = new StandIn('halyard'), foe = new StandIn('bollard'), fight = new Fight({ player, foe, foeId: 'bollard', seed: 2 }), man = new Puppet(draw); fight.startRound(); let now = 0, d = 0;
    for (let t = 0; t < 4; t += DT) { now += DT * 1000; fight.brain.wait = 9; fight.brain.defWait = 9; prep?.(fight); for (const x of fight.update(DT, now, man.update(DT, fight))) if (x.type === 'hit' && x.who === 'player') d = x.damage; } return { d, fight }; };
  const arm = (p, t) => { const k = Math.min(1, Math.max(0, (t - 3) / .2)); fist(p, 0, 0, -.06, .28); fist(p, 1, .02 - .2 * k, -.08 + .22 * k, .24 + .38 * k); };
  const whole = damage(straight(3)).d, armOnly = damage(arm).d, slow = damage(straight(3, .34)).d, empty = damage(straight(3), (f) => { f.state.player.steam = 0; }).d;
  console.log(`  cross: full body ${whole.toFixed(2)}, arm only ${armOnly.toFixed(2)}, slower ${slow.toFixed(2)}, no steam ${empty.toFixed(2)}`);
  assert.ok(whole > armOnly && whole > slow && armOnly > .5 * whole && slow > .5 * whole); assert.ok(empty > .3 * whole && empty < .6 * whole);
});

test('knockdown: pumping both fists gets you up, standing still does not, the third in a round ends it', () => {
  const run = (pump) => {
    const player = new StandIn('halyard'), foe = new StandIn('dredge'), fight = new Fight({ player, foe, foeId: 'dredge', seed: 5 }), p = makePose(), log = [], rose = [];
    fight.startRound(); let now = 0, fell = 0;
    for (let t = 0; t < 80 && fight.state.phase !== 'over'; t += DT) {
      now += DT * 1000; const down = fight.state.phase === 'down';
      if (!down && t > 1) { fight.state.player.health = Math.min(fight.state.player.health, 1); fell = t; }
      const y = down && pump ? .30 + .20 * Math.sin(t * 10) : down ? .4 : -.5; fist(p, 0, 0, y, .1); fist(p, 1, 0, y, .1);
      for (const e of fight.update(DT, now, p)) { log.push(e); if (e.type === 'up') rose.push(t - fell); }
    }
    return { log, rose, s: fight.state };
  };
  const lazy = run(false), keen = run(true);
  assert.equal(count(lazy.log, 'count'), 10); assert.equal(lazy.s.winner, 'foe'); assert.equal(count(lazy.log, 'up'), 0);
  assert.equal(count(keen.log, 'down'), 3); assert.equal(count(keen.log, 'up'), 2); assert.equal(keen.log.at(-1).how, 'knockout');
  console.log(`  up after ${keen.rose.map((x) => x.toFixed(1)).join(' s, then ')} s`);
  assert.ok(keen.rose[1] > keen.rose[0] && keen.rose[1] < 9);
});

test('rounds, bells, rest and a decision on points', () => {
  const seen = [], { state } = play({ Fight, foeId: 'tern', style: 'block', seed: 3, rng: makeRng(1), watch: (f, evs) => { for (const e of evs) if (['bell', 'round', 'over'].includes(e.type)) seen.push(e.type + (e.n ?? e.how ?? (e.start ? '+' : '-'))); } });
  assert.deepEqual(seen, ['round1', 'bell+', 'bell-', 'round2', 'bell+', 'bell-', 'round3', 'bell+', 'bell-', 'overpoints']);
  assert.equal(state.phase, 'over'); assert.equal(state.winner, 'foe'); assert.ok(state.score.foe > state.score.player);
});

test('practice has no clock, no knockdowns and light hands', () => {
  for (const style of ['boxer', 'idle']) {
    const { state, seconds } = play({ Fight, foeId: 'bollard', style, practice: true, seed: 3, rng: makeRng(2), limit: 150 });
    assert.ok(seconds >= 150); assert.equal(state.phase, 'fighting'); assert.equal(state.clock, 75); assert.ok(state.player.health > 24 && state.foe.health > 24);
  }
});

// The balance table with the finished robots and real kinds of players is in fight.real.test.mjs. This is the floor under it.
test('standing still, hiding, only jabbing and flailing lose', { skip: process.env.TABLE === '0' }, () => {
  const N = +(process.env.FIGHTS ?? 12), rows = [];
  for (const foeId of FOES) for (const style of ['idle', 'block', 'jab', 'flail']) {
    const sum = { sec: 0, win: 0, thrown: 0, damage: 0, 'foe per min': 0, 'foe damage': 0 };
    for (let i = 0; i < N; i++) {
      const r = play({ Fight, foeId, style, seed: 1000 + i * 7919, rng: makeRng(99 + i * 31) }), { player: p, foe: f } = r.state.stats;
      sum.sec += r.seconds; sum.win += r.state.winner === 'player' ? 100 : 0; sum.thrown += p.thrown; sum.damage += p.damage; sum['foe per min'] += f.thrown / r.seconds * 60; sum['foe damage'] += f.damage;
      if (style === 'idle') assert.equal(r.state.winner, 'foe');
    }
    const row = { foe: foeId, player: style }; for (const k in sum) row[k] = Math.round(sum[k] / N); rows.push(row);
    if (style === 'idle') assert.ok(row.sec > 25 && row.sec < 100, `idle lasts ${row.sec} s against ${foeId}`);
    assert.ok(row.win <= (foeId === 'bollard' ? 35 : 15), `${style} beats ${foeId} ${row.win}%`);
  }
  console.table(rows);
});
