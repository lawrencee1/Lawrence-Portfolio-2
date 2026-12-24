// The boxing on top of the punches: openings and the punch that belongs in them, setups, hurt states, tired arms,
// opponents that react, and the advice between rounds. All of it as somebody in front of a camera gets it.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/three.bundle.min.js';
import { makePose } from '../js/pose.js';
import { Fight, RULES } from '../js/fight/combat.js';
import { Opening, OPENING, Second } from '../js/fight/openings.js';
import { ROSTER } from '../js/fight/roster.js';
import { solveArm } from '../js/fight/ai.js';
import { Moves } from '../js/track/moves.js';
import { realRobot } from './fight.people.mjs';

const V3 = THREE.Vector3, DT = 1 / 60, FOES = ROSTER.map((r) => r.id), E = new THREE.Euler(0, 0, 0, 'YXZ');
const POLE = [new V3(-.35, -1, .1).normalize(), new V3(.35, -1, .1).normalize()], OUT = [new V3(-1, -.1, .1).normalize(), new V3(1, -.1, .1).normalize()], sh = new V3(), at = new V3();
/** Put a fist somewhere measured from its own shoulder: outward, up, forward (human metres). */
const fist = (p, side, out, up, ahead, wide) => { const s = side ? 1 : -1; sh.set(s * .2, 0, 0).applyQuaternion(p.torso); solveArm(side ? p.armR : p.armL, sh, at.set(s * out, up, -ahead).add(sh), (wide ? OUT : POLE)[side], .29, .35); };
const turn = (p, yaw, pitch = 0, roll = 0) => p.torso.setFromEuler(E.set(pitch, yaw, roll));
const smooth = (x) => (x = THREE.MathUtils.clamp(x, 0, 1), x * x * (3 - 2 * x));
const guard = (p) => { fist(p, 0, -.07, .16, .24); fist(p, 1, -.07, .16, .22); };

/**
 * One fight in which the opponent only does what the script says. `foe`: [[seconds, 'Rh Lh']], its combinations. `me`: [[seconds, 'Lj' | 'Rc' | 'Lh' | 'Lb', ...]].
 * `also(pose, t, launched)` moves the body on top of the raised guard; `launched` is how long ago its punch was sent.
 */
function ring(foeId, { foe = [], me = [], also = null, low = false, bare = -1, seconds = 6, seed = 3, setup = null, each = null, thinking = false, ...opts } = {}) {
  const fight = new Fight({ player: realRobot('halyard'), foe: realRobot(foeId), foeId, seed, camera: true, ...opts }), moves = new Moves(), all = [], todo = foe.slice(); let sent = 99;
  fight.startRound(); setup?.(fight);
  for (let i = 0; i < seconds / DT; i++) {
    const t = i * DT, p = makePose(), b = fight.brain; p.t = t * 1000; sent += DT;
    turn(p, 0); let yaw = 0; const go = [];
    for (const [when, m] of me) { const u = (t - when) / .17; if (u > 0 && u < 2.4) { const k = u < 1 ? Math.pow(u, 1.35) : 1 - smooth((u - 1) / 1.4); go.push([m, k]); yaw += (m[0] === 'L' ? -1 : 1) * (m[1] === 'j' ? .1 : .4) * k; } }
    turn(p, yaw); also?.(p, t, sent); guard(p); if (low) for (const s of [0, 1]) fist(p, s, .06, -.52, .10); if (bare >= 0) fist(p, bare, .06, -.52, .10);
    for (const [m, k] of go) { const s = m[0] === 'L' ? 0 : 1; if (m[1] === 'h') fist(p, s, .30 * Math.sin(k * Math.PI) - .22 * k, .1, .24 + .26 * k, true); else fist(p, s, -.07 - .10 * k, m[1] === 'b' ? .16 - .42 * k : .14 - .02 * k, .23 + .38 * k); }
    moves.apply(p, DT);
    if (!thinking) { b.wait = b.defWait = b.fakeWait = b.shellWait = 9; b.stepOut = false; b.weaveT = 9; }
    if (todo.length && t >= todo[0][0]) { b.queue = todo.shift()[1].split(' ').map((m) => ({ side: m[0] === 'L' ? 0 : 1, kind: m[1], feint: m[2] === '?' })); b.qi = b.qWait = 0; sent = 0; }
    const evs = fight.update(DT, t * 1000 + 1, p), n = evs.length; for (const e of evs) all.push({ ...e, t }); each?.(fight, t, all); for (const e of evs.slice(n)) all.push({ ...e, t });
  }
  const of = (type, who) => all.filter((e) => e.type === type && (!who || e.who === who));
  return { fight, all, of, state: fight.state };
}
/** A dodge that starts .42 s after the punch was announced, like a person who has to see it first. */
const DODGE = {
  right: (p, k) => { p.root.x = .12 * k; turn(p, 0, 0, -.35 * k); }, left: (p, k) => { p.root.x = -.12 * k; turn(p, 0, 0, .35 * k); },
  down: (p, k) => { p.root.y = -.30 * k; }, back: (p, k) => { p.root.z = .14 * k; turn(p, 0, .22 * k); },
};
const dodge = (how) => (p, t, sent) => DODGE[how](p, smooth((sent - .42) / .2) * (1 - smooth((sent - 1.7) / .3)));

/* ---------- the guard: this must never become a gamble again ---------- */

test('both gloves up stops every punch of every opponent, head and body', () => {
  for (const foeId of FOES) for (const m of ['Lj', 'Rc', 'Lh', 'Rh', 'Lu', 'Ru', 'Lb', 'Rb', 'Lj Rc Lh']) for (let seed = 1; seed <= 2; seed++) {
    const r = ring(foeId, { foe: [[2, m]], seed, seconds: 6 });
    assert.equal(r.of('hit', 'foe').length, 0, `${foeId} ${m} came through a raised guard`); assert.ok(r.of('block', 'foe').length >= 1, `${foeId} ${m} never arrived`);
    assert.ok(r.state.player.health > 97, `${foeId} ${m} cost ${(100 - r.state.player.health).toFixed(1)}`);
  }
});
test('heavy arms still block, half of it comes through, and it is announced first', () => {
  const tired = ring('bollard', { foe: [[2, 'Rh']], each: (f) => { f.state.player.steam = 0; } }), fresh = ring('bollard', { foe: [[2, 'Rh']] });
  const [b] = tired.of('block', 'foe'); assert.ok(b?.worn); assert.equal(tired.of('hit', 'foe').length, 0); assert.ok(!fresh.of('block', 'foe')[0].worn);
  assert.ok(100 - tired.state.player.health > 3 * (100 - fresh.state.player.health), 'a worn guard costs no more than a fresh one'); assert.ok(tired.state.player.health > 80);
  const long = ring('dredge', { foe: Array.from({ length: 24 }, (_, i) => [1.5 + i * 1.1, 'Rh Lb']), seconds: 30 }), strain = long.of('strain')[0], worn = long.of('block', 'foe').find((e) => e.worn);
  assert.ok(strain, 'nobody said the arms were getting tired'); assert.ok(!worn || worn.t > strain.t);
});
test('an arm that is out punching leaves its own side bare, the other glove still works', () => {
  let bareSide = 0, coverSide = 0;
  for (let seed = 1; seed <= 8; seed++) for (const [m, side] of [['Lh', 1], ['Rh', 0]]) {
    // It comes at the player's `side`. Held out there by hand, because a real punch would push the opponent off its plan.
    const run = (arm) => ring('bollard', { seed, foe: [[2, m]], each: (f) => { f.me.tied[arm] = .2; } }).of('hit', 'foe').length;
    bareSide += run(side); coverSide += run(1 - side);
  }
  assert.ok(bareSide >= 14, `bare side hit ${bareSide}/16`); assert.equal(coverSide, 0);
});

/* ---------- counters ---------- */

test('what each miss leaves open, and which punch belongs there', () => {
  const g = new Opening(), said = (arm, how) => { g.shut(); g.missed(arm, how, 1.4, 0); return `${g.hand} ${g.punch}`; };
  assert.deepEqual([said('L', 'right'), said('L', 'left'), said('R', 'left')], ['R cross', 'R cross', 'L hook']);
  assert.deepEqual([said('L', 'down'), said('R', 'down')], ['R uppercut', 'L uppercut']); assert.deepEqual([said('L', 'back'), said('R', 'back')], ['R cross', 'R cross']);
  g.shut(); g.missed('L', 'right', 1.4, 0);
  assert.deepEqual([g.fits('R', 'cross', 'head'), g.fits('R', 'hook', 'head'), g.fits('L', 'hook', 'head'), g.fits('R', 'cross', 'belly')], [2, 1, 0, 0]);
  assert.ok(!g.open('jab', .8, 'L', 'hook'), 'a small chance pushed a big one off the screen'); assert.equal(g.why, 'dodge');
  g.tick(.7); assert.ok(Math.abs(g.left - .5) < .01); g.tick(1); assert.ok(!g.on && g.left === 0);
  for (const [k, o] of Object.entries(OPENING)) assert.ok(o.worth[0] <= o.worth[1] && o.worth[1] <= o.worth[2], k);
});
test('a slip, a duck and a lean back each open their own punch on the screen, and only after the glove has gone by', () => {
  for (const foeId of FOES) for (const [how, m, want] of [['right', 'Lj', 'R cross'], ['left', 'Rc', 'L hook'], ['down', 'Lh', 'R uppercut'], ['back', 'Rh', 'R cross']]) {
    let gap = null; const r = ring(foeId, { foe: [[2, m]], also: dodge(how), each: (f, t, all) => { const g = f.state.foe.gap; if (g?.why === 'dodge' && !gap) gap = { t, is: `${g.hand} ${g.punch}`, how: g.how, side: g.side, target: g.target, left: g.left, seen: all.some((e) => e.type === 'dodge') }; } });
    assert.equal(r.of('hit', 'foe').length, 0, `${foeId} ${m} hit a dodge to the ${how}`); assert.equal(r.of('dodge', 'foe').length, 1, `${foeId} ${m} ${how}`);
    assert.ok(gap, `${foeId} ${m} ${how}: nothing opened`); assert.equal(gap.is, want, `${foeId} ${m} ${how}`); assert.equal(gap.how, how); assert.ok(gap.seen && gap.left > .9 && gap.target === 'head');
    assert.equal(r.state.foe.gap, null, 'it never closed');
  }
});
test('the right answer to a miss hits far harder than the same punch out of nowhere, a jab less', () => {
  const best = (foe, m) => { let sum = 0, n = 0, tags = new Set(); for (let seed = 1; seed <= 5; seed++) for (const e of ring('bollard', { seed, foe, me: [[3.62, m]], also: foe.length ? dodge('right') : null }).of('hit', 'player')) { sum += e.damage; n++; tags.add(e.tag); } return { each: sum / n, n, tags: [...tags] }; };
  const plain = best([], 'Rc'), answer = best([[2, 'Lj']], 'Rc'), jab = best([[2, 'Lj']], 'Lj');
  console.log(`  cross out of nowhere ${plain.each.toFixed(1)}, over a slipped jab ${answer.each.toFixed(1)} (${answer.tags}), a jab there ${jab.each.toFixed(1)} (${jab.tags})`);
  assert.ok(plain.n >= 3 && answer.n >= 4 && jab.n >= 3); assert.ok(answer.tags.includes('perfect')); assert.ok(answer.each > 1.6 * plain.each); assert.ok(jab.each < .6 * answer.each); assert.ok(!jab.tags.includes('perfect'));
});
test('whoever makes the first punch miss is not hit by the rest of the combination, and the sign goes away', () => {
  for (const foeId of FOES) for (let seed = 1; seed <= 4; seed++) {
    const r = ring(foeId, { seed, foe: [[2, 'Lj Rc Lh Rh']], also: (p, t, sent) => DODGE.right(p, smooth((sent - .42) / .2) * (1 - smooth((sent - 1.05) / .2))) }), [miss] = r.of('dodge', 'foe');
    assert.ok(miss, foeId); assert.equal(r.of('telegraph').filter((e) => e.t > miss.t).length, 0, `${foeId} kept announcing`);
    assert.equal([...r.of('hit', 'foe'), ...r.of('block', 'foe')].filter((e) => e.t > miss.t).length, 0, `${foeId} kept punching`);
    const announced = r.of('telegraph').length, came = r.of('dodge', 'foe').length + r.of('block', 'foe').length + r.of('hit', 'foe').length; assert.equal(r.of('cancel').length, announced - came, `${foeId}: ${announced} announced, ${came} came`);
  }
});

/* ---------- setups ---------- */

test('a jab opens the way for the other hand, a dig to the body for the head', () => {
  const second = (me) => { let sum = 0, n = 0, tags = new Set(); for (const foeId of FOES) for (let seed = 1; seed <= 3; seed++) { const hits = ring(foeId, { seed, me, setup: (f) => { f.brain.ghBias = -.3; } }).of('hit', 'player').filter((e) => e.t > 2.4 && e.target === 'head'); for (const e of hits) { sum += e.damage; n++; tags.add(e.tag); } } return { each: sum / Math.max(1, n), n, tags: [...tags] }; };
  const alone = second([[2.45, 'Rc']]), afterJab = second([[2, 'Lj'], [2.45, 'Rc']]), afterDig = second([[2, 'Lb'], [2.45, 'Rc']]);
  console.log(`  cross alone ${alone.each.toFixed(2)} (${alone.n}), after a jab ${afterJab.each.toFixed(2)} (${afterJab.n}, ${afterJab.tags}), after a dig ${afterDig.each.toFixed(2)} (${afterDig.n}, ${afterDig.tags})`);
  assert.ok(afterJab.tags.includes('setup') && afterJab.each > 1.15 * alone.each); assert.ok(afterDig.tags.includes('opened') && afterDig.each > 1.15 * alone.each);
});
test('no "now" sign while another punch is already on its way', () => {
  for (const foeId of FOES) for (let seed = 1; seed <= 3; seed++) ring(foeId, { seed, seconds: 12, foe: [[2, 'Lb Rh'], [5, 'Rh Lh Rh'], [8, 'Lj Rc Lh']], each: (f, t) => { const g = f.state.foe.gap; if (g?.why === 'block' && g.left === 1) assert.ok(!f.brain.at('wind'), `${foeId} at ${t.toFixed(2)}`); } });
});
test('punching while falling back, or straight up out of a deep duck, is weak and says so', () => {
  const f = new Fight({ player: realRobot('halyard'), foe: realRobot('tern'), foeId: 'tern', seed: 1, camera: true }), w = f.me.swings[1]; f.startRound(); f.update(DT, 1, makePose());
  const foot = (evading, z = 0, y = 0) => { f.state.player.evading = evading; f.guarding.pace.set(0, y, z); return f.footing(f.me, w, 'straight'); };
  assert.equal(foot(''), 1); assert.equal(foot('left'), 1); assert.equal(foot('back', .3), RULES.balance.back); assert.equal(foot('back', -.6), 1, 'coming back in with the punch is fine');
  w.rel.y = 0; assert.equal(foot('down'), RULES.balance.low); assert.equal(foot('down', 0, .8), 1, 'rising into it is fine'); f.state.player.evading = 'down'; assert.equal(f.footing(f.me, w, 'uppercut'), 1);
});

/* ---------- hurt, tired, slowed ---------- */

test('clean blows in a row buckle the knees, and the hurt fighter steadies when left alone', () => {
  const r = ring('tern', { seconds: 12, setup: (f) => { f.brain.rng = () => .99; }, each: (f, t) => { if (Math.abs(t - 2) < .009 || Math.abs(t - 2.3) < .009) f.shake(f.it, f.me, 9); } }), [hurt] = r.of('hurt'), [steady] = r.of('steady');
  assert.ok(hurt && hurt.who === 'player' && hurt.hurt === 'foe' && hurt.ms >= 2000); assert.ok(steady && steady.who === 'foe' && Math.abs(steady.t - hurt.t - hurt.ms / 1000) < .1);
  assert.equal(r.of('telegraph').length, 0); assert.equal(r.state.foe.hurt, 0);
});
test('a hurt player recovers twice as fast behind the gloves', () => {
  const time = (low) => { const r = ring('tern', { low, seconds: 9, each: (f, t) => { if (Math.abs(t - 2) < .009) f.buckle(f.me, f.it, RULES.daze.time.player); } }); return r.of('steady', 'player')[0].t - r.of('hurt', 'foe')[0].t; };
  const open = time(true), shut = time(false); assert.ok(Math.abs(open - RULES.daze.time.player) < .1, `${open}`); assert.ok(shut < .55 * open, `${shut} against ${open}`);
});
test('digs to the body take the legs, and it is said once, not every time', () => {
  const r = ring('tern', { seconds: 8, each: (f, t) => { if (t > 1 && Math.abs(t * 2 - Math.round(t * 2)) < .009) f.brain.onHit('belly', .6, false, false, true); } });
  assert.equal(r.of('slowed').length, 1); assert.ok(r.state.foe.legs < .55);
});
test('an opponent out of steam stops, hangs its hands and is worth hitting', () => {
  let looked = 0; const r = ring('dredge', { thinking: true, seconds: 9, setup: (f) => { f.state.foe.steam = 5; }, each: (f) => { if (f.brain.mood === 'tired' && f.brain.moodT > .5) { looked++; assert.equal(f.state.foe.look, 'tired'); assert.ok(f.state.foe.winded && f.state.foe.gap); assert.ok(!f.brain.at('strike')); } } });
  assert.ok(looked > 40); assert.equal(r.of('winded', 'foe').length, 1);
});
test('the same punch four times is read, and said', () => {
  const r = ring('tern', { me: [2, 2.9, 3.8, 4.7].map((t) => [t, 'Rc']), seconds: 7 }), [read] = r.of('read');
  assert.ok(read); assert.deepEqual([read.hand, read.punch], ['R', 'cross']); assert.ok(read.t > 4.6);
  const mixed = ring('tern', { me: [[2, 'Lj'], [2.9, 'Rc'], [3.8, 'Lj'], [4.7, 'Rc']], seconds: 7 }); assert.equal(mixed.of('read').length, 0);
});

/* ---------- words ---------- */

test('the corner says what really went wrong, in plain words, and not the same thing twice running', () => {
  const s = new Second('tern'), say = (n) => { s.clear(); Object.assign(s.n, n); return s.advice(); };
  assert.equal(say({ hit: 9, bare: 6, thrown: 30, landed: 12, body: 2 }).key, 'hands'); assert.notEqual(say({ hit: 9, bare: 6, caught: 5, thrown: 30, landed: 12, body: 2 }).key, 'hands');
  assert.equal(say({ hit: 9, caught: 6, thrown: 30 }).key === 'timing' || s.said !== 'hands', true); assert.equal(say({ chance: 6, taken: 1, thrown: 30 }).key, 'answer');
  assert.equal(say({ blocked: 30 }).key, 'move'); assert.equal(say({ thrown: 40, landed: 20, body: 4 }).text, ROSTER[1].tip);
  for (const r of ROSTER) for (const k of ['style', 'tip']) { assert.ok(r[k].length > 10 && r[k].length < 95, r[k]); assert.ok(!/[\u2013\u2014]/.test(r[k])); }
});
