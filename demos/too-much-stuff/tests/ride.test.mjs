import test from 'node:test';
import assert from 'node:assert/strict';
import { REACH, REST, Ride } from '../js/rules.js';
import { HALF, LEG, PLACES, makeRoad } from '../js/route.js';
import { FIRST, RIDES, STUFF, UNLOCKS, WILD, opened, poolFor, rideFor } from '../js/stuff.js';
import { after, fresh, read, reward, write } from '../js/save.js';
import { SKINS, STARS, earned, nearest, risen, starred, starsOf } from '../js/rewards.js';
import { allWords } from '../js/words.js';
import { PLAYERS, dice, drive } from './driver.mjs';

const TALL = ['mattress', 'box', 'pot', 'melon', 'case', 'box'], KNOWN = Object.keys(STUFF);
const go = (events, items, want = 0, s = 12, ride = 'scooter') => { const R = new Ride({ events, length: 5000 }, { roll: dice(3), ride }), log = []; for (const i of items) R.add(i, true); for (let i = 0; i < s * 90 && R.phase !== 'done'; i++) { R.step(1 / 90, typeof want === 'function' ? want(R) : want); log.push(...R.drain()); } return { R, log, had: (t) => log.filter((e) => e.type === t).length }; };
const many = (o, f, n = 16) => Array.from({ length: n }, (_, i) => f(drive({ ...o, seed: i + 1 }))).sort((a, b) => a - b)[Math.floor(n / 2)];

test('it is fun early: over five metres tall within ten seconds', () => assert.ok(many(PLAYERS.normal, (r) => r.heights.filter(([s]) => s <= 10).pop()[1]) > 4.8));
test('skill decides how far you get, and every ride ends in a fall if you never settle', () => {
  const far = Object.fromEntries(Object.entries(PLAYERS).map(([k, o]) => [k, Array.from({ length: 60 }, (_, i) => drive({ ...o, seed: i + 1 }).z).reduce((a, b) => a + b, 0) / 60])), lazy = many({ steer: () => 0 }, (r) => r.z);
  assert.ok(far.careful > far.normal && far.normal > far.clumsy * 1.1 && far.clumsy > LEG, JSON.stringify(far)); assert.ok(lazy < far.normal, `never steering: ${lazy}`);
  assert.ok(many(PLAYERS.careful, (r) => (r.crash ? 1 : 0)) === 1);
});
test('tipping over ends the ride and leaves your things on the road', () => {
  const { R, had } = go([], [...TALL, 'house', 'lamp'], (r) => -Math.sign(r.B || 1) * 2.9 * Math.min(1, r.t), 40);          // always steering away from the lean
  assert.equal(had('over'), 1); assert.equal(R.phase, 'done'); assert.ok(R.crash.ids.length >= 6); assert.equal(R.items.length, 1);
});
test('your pile jumps back on when you reach it, and you get a moment to settle', () => {
  const ids = ['hens', 'box', 'pot', 'house', 'melon', 'case', 'granny'], { R, had } = go([{ z: 70, type: 'pile', x: 0, ids }], ['mattress'], 0, 9);
  assert.equal(had('pile'), 1); assert.ok(R.items.length >= 2 + ids.length); assert.equal(had('over'), 0);
  assert.equal(go([{ z: 70, type: 'pile', x: 2, ids }], ['mattress'], -2.5, 9).had('pilemiss'), 1);
});
test('a fork: left builds a village here, right rides on', () => {
  const f = [{ z: 60, type: 'fork', place: 3 }], a = go(f, TALL, -1.5, 14).R, b = go(f, TALL, 1.5, 9).R;
  assert.equal(a.settled, 3); assert.equal(a.phase, 'done'); assert.equal(b.settled, 0); assert.equal(b.phase, 'ride');
});
test('things do what their sign says', () => {
  const at = (type, more = {}) => [{ z: 60, type, ...more }], had = (ev, extra, what, want = 0, s = 7) => go(ev, [...TALL, ...extra], want, s).had(what);
  assert.equal(had(at('holes', { xs: [0] }), [], 'hole'), 1); assert.equal(had(at('holes', { xs: [0] }), ['balloons'], 'hole'), 0);
  assert.equal(had(at('cable'), [], 'snag'), 1); assert.equal(had(at('cable'), ['pole'], 'snag'), 0); assert.equal(had(at('cable'), [], 'snag', 2.6), 0, 'the side of the road is safe');
  assert.equal(had(at('river', { len: 13 }), [], 'jump'), 1); assert.equal(had(at('river', { len: 13 }), ['boat'], 'jump'), 0);
  assert.equal(had(at('cow', { x: 0.7 }), [], 'bump'), 1); assert.equal(had(at('cow', { x: 0.7 }), ['horn'], 'bump'), 0); assert.equal(had(at('cow', { x: 0.2 }), ['rocket'], 'blast'), 1);
  assert.equal(had(at('thief', { side: 1 }), [], 'stolen'), 1); assert.equal(had(at('thief', { side: 1 }), ['lamp'], 'stolen'), 0); assert.equal(had(at('thief', { side: 1 }), [], 'stolen', -1.5), 0);
  assert.equal(had(at('toss', { side: 1, id: 'box' }), [], 'missed', -2), 1); assert.equal(had(at('toss', { side: 1, id: 'box' }), ['magnet'], 'missed', 0.6), 0, 'the magnet pulls from your side of the road');
const stop = at('stop', { left: 'hens', right: 'bath' }), m = go(stop, ['octo'], 2.2, 8).R; assert.ok(m.has('hens') && m.has('bath'), 'the octopus takes both');
  assert.ok(go([], ['stall'], 0, 20).R.guests >= 3, 'people climb aboard the stall');
const worst = (extra) => { let m = 0; go(at('wind', { len: 70, f: 1.1 }), [...TALL, ...extra], (r) => { if (r.z > 62) m = Math.max(m, r.strain || 0); return 0; }, 9); return m; }; assert.ok(worst(['mill']) < worst(['pot']) * 0.6, 'the mill stops the wind');
});
const LOOSE = ['box', 'pot', 'melon', 'case', 'basket'], stack = (n, extra = []) => [...Array.from({ length: n }, (_, i) => LOOSE[i % 5]), ...extra];
/** Shoves every 2.5 seconds, harder each time. How long does the tower stand? */
const stand = (items, how, seed = 3, lesson = 0) => {
  const R = new Ride({ events: [], length: 9e5 }, { roll: dice(seed), lesson }), seen = [], log = []; for (const i of items) R.add(i, true); let want = 0, next = 2, hard = 0.8;
  while (R.phase === 'ride' && R.t < 90) { R.z = 500; if (R.t > next) { next = R.t + 2.5; R.jolt(hard); hard += 0.1; } seen.push(R.B); const L = seen[Math.max(0, seen.length - 16)]; if (how === 'under') want = Math.max(-3.1, Math.min(3.1, R.x + (Math.abs(L) > 0.06 ? Math.sign(L) * Math.min(1.6, Math.abs(L) * 4) : -R.x * 0.02))); R.step(1 / 60, want); log.push(...R.drain()); }
  return { t: R.t, log, R };
};
const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length, six = (f) => mean([1, 2, 3, 4, 5, 6].map(f));
test('getting under the lean saves the tower, holding still does not', () => { for (const n of [6, 12, 20]) { const still = six((s) => stand(stack(n), 'still', s).t), under = six((s) => stand(stack(n), 'under', s).t); assert.ok(under > still * 1.8, `${n} things: ${under} against ${still}`); } });
test('a tip leaves time to answer, and the closer the save the more people jump on', () => {
  const R = new Ride({ events: [], length: 9e5 }, { roll: dice(2) }); for (const i of stack(10)) R.add(i, true); R.B = R.crit * 1.02; let t = 0; while (R.phase === 'ride' && t < 9) { R.step(1 / 90, 0); t += 1 / 90; } assert.ok(t > 1.1 && t < 4, `fell after ${t}`);
  const save = (deep) => { const Q = new Ride({ events: [], length: 9e5 }, { roll: dice(2) }); for (const i of stack(5)) Q.add(i, true); Q.teeter = true; Q.B = Q.crit + (Q.fall - Q.crit) * deep; Q.slideAt = 99; Q.step(1 / 90, 0); Q.B = Q.crit * 0.5; Q.step(1 / 90, 0); return Q.drain().find((e) => e.type === 'phew'); };
  assert.deepEqual([0.1, 0.5, 0.85].map((d) => save(d).more), [1, 2, 5]);
});
test('one quick swipe never tips a short tower', () => { const R = new Ride({ events: [], length: 9e5 }, { roll: dice(2) }); for (const i of stack(5)) R.add(i, true); let want = -1.5; R.x = -1.5; for (let i = 0; i < 300; i++) { want = Math.min(1.5, want + 14 / 90); R.step(1 / 90, want); assert.ok(!R.teeter); } });
test('the first ride waits for you: the tower hangs until you have saved it', () => { const a = stand(stack(8), 'still', 3, 2); assert.equal(a.t >= 90, true); assert.ok(a.log.some((e) => e.type === 'teeter')); });
test('towers of every height clear the water when you hold still for it', () => {
  for (const n of [6, 12, 20, 28]) for (const before of [0, 0.8]) { let ok = 0; for (let s = 1; s <= 8; s++) { const { R } = (() => { const R = new Ride({ events: [{ z: 60, type: 'river', len: 13 }], length: 9000 }, { roll: dice(s) }); for (const i of stack(n)) R.add(i, true); R.z = 0; for (let i = 0; i < 90 * 7 && R.phase === 'ride'; i++) R.step(1 / 90, R.z < 40 ? before : before / 2); return { R }; })(); ok += R.phase === 'ride' ? 1 : 0; } assert.equal(ok, 8, `${n} things, ${before} m of steering first`); }
});
test('only a few things hold the tower up, and those really do', () => { const plain = six((s) => stand(stack(14, ['pot']), 'still', s).t); for (const id of ['granny', 'ufo', 'void', 'bath', 'elephant', 'hens', 'monkey']) { const with1 = six((s) => stand(stack(14, [id]), 'still', s).t); assert.ok(with1 > plain, `${id}: ${with1} against ${plain}`); } });
test('who helps against the road works once and then rests', () => {
  const two = (e, extra, what, z = 40) => go([{ z: 60, ...e }, { z: 60 + z, ...e }], [...TALL, 'box', 'pot', ...extra], 0, 9).had(what);
  assert.equal(two({ type: 'gate', x: 2.4 }, ['wreck'], 'smash'), 1); assert.equal(two({ type: 'gate', x: 2.4 }, ['wreck'], 'gate'), 1, 'the second wall hits');
  assert.equal(two({ type: 'holes', xs: [0] }, ['spring'], 'hop'), 1); assert.equal(two({ type: 'cable' }, ['pole'], 'lifted'), 1); assert.equal(two({ type: 'cow', x: 0 }, ['horn'], 'honk', 60), 1);
  const five = go([60, 80, 100, 120, 140].map((z) => ({ z, type: 'holes', xs: [0] })), [...TALL, 'box', 'pot', 'case', 'balloons'], 0, 11); assert.equal(five.had('float'), 3, 'three balloons, three holes'); assert.ok(five.had('hole') >= 1);
  for (const s of Object.values(REST)) assert.ok(s >= 12);
  const R = new Ride({ events: [], length: 9e5 }, { roll: dice(2) }); R.add('pole', true); R.tire('pole', 1); assert.ok(!R.awake('pole')); const log = []; for (let i = 0; i < 120; i++) { R.step(1 / 90, 0); log.push(...R.drain()); } assert.ok(R.awake('pole')); assert.ok(log.some((e) => e.type === 'rested' && e.id === 'pole'));
});
test('ignoring the road costs you, also with everything unlocked', () => {
  const avg = (o) => Array.from({ length: 40 }, (_, i) => drive({ ...PLAYERS.normal, ...o, seed: i + 1, limit: 200 }).time).reduce((a, b) => a + b, 0) / 40;
  for (const pop of [60, 900]) { const care = avg({ pop }), blind = avg({ pop, blind: true }); assert.ok(blind < care * 0.82, `${pop} people: ${blind} s against ${care} s`); }
});
test('every vehicle gives you something to balance soon, not only the scooter', () => {
  const say = Ride.prototype.say; for (const pop of [0, 60, 190, 900]) { const first = []; for (let i = 1; i <= 24; i++) { let t = 99; Ride.prototype.say = function (k, m) { if (k === 'teeter' && t === 99) t = this.t; say.call(this, k, m); }; drive({ ...PLAYERS.normal, seed: i, pop, limit: 60 }); first.push(t); } Ride.prototype.say = say; const mid = first.sort((a, b) => a - b)[12]; assert.ok(mid <= 20, `${rideFor(pop)}: first scare after ${mid} s`); }
});
test('you go to the edge to grab things, the middle takes nothing', () => {
  const toss = [{ z: 60, type: 'toss', side: 1, id: 'box' }], stop = [{ z: 60, type: 'stop', left: 'hens', right: 'bath' }], n = (x) => go(toss, TALL, x, 6).had('add');
  assert.equal(n(REACH + 0.3), 1); assert.equal(n(0.8), 0); assert.equal(n(-2.5), 0); const m = go(stop, TALL, 0, 8).R; assert.ok(!m.has('hens') && !m.has('bath')); assert.ok(go(stop, TALL, -2.2, 8).had('add') === 1);
});
test('at every stop you choose between help and something bigger or wilder', () => { for (let n = 1; n < 30; n++) for (const e of makeRoad({ roll: dice(n), pool: poolFor(n * 40) }).events) if (e.type === 'stop') assert.notEqual(WILD.has(e.left), WILD.has(e.right), `${e.left} or ${e.right}`); });
test('jump, smash, bounce, fly, copy: each does what its card says', () => {
  const cow = [{ z: 60, type: 'cow', x: 0 }], truck = [{ z: 60, type: 'truck', x: 0, v: 0 }], cable = [{ z: 60, type: 'cable' }], toss = [{ z: 60, type: 'toss', side: 1, id: 'box' }];
  assert.equal(go(cow, [...TALL, 'spring'], 0, 6).had('hop'), 1); assert.equal(go(cow, [...TALL, 'spring'], 0, 6).had('bump'), 0); assert.equal(go(truck, [...TALL, 'wreck'], 0, 6).had('smash'), 1);
  assert.ok(go(cable, ['tramp', ...TALL], 0, 8).had('bounce') >= 1); assert.equal(go([{ z: 32, type: 'cow', x: 0 }], [...TALL, 'jet'], 0, 6).had('bump'), 0, 'it flies over'); assert.equal(go([{ z: 150, type: 'cow', x: 0 }], [...TALL, 'jet'], 0, 14).had('bump'), 1, 'and then it rests'); assert.equal(go(toss, [...TALL, 'snake'], 2.2, 7).had('add'), 2, 'the snake doubles small things'); assert.equal(go([{ z: 60, type: 'stop', left: 'hens', right: 'bath' }], [...TALL, 'copy'], 2.2, 7).had('add'), 2, 'the copy machine doubles big ones');
});
test('roads: always something on the way, in order, fair choices, no two equal things', () => {
  for (let n = 1; n < 60; n++) {
    const pool = poolFor(n * 9), piles = [{ z: 410, x: 0, ids: ['box', 'pot', 'hens'] }], r = makeRoad({ roll: dice(n), pool, piles, fresh: pool.slice(5, 6), towns: [0, 9, 0, 40] }); let z = -1;
    for (const e of r.events) { assert.ok(e.z >= z, 'in order'); z = e.z; if (e.type === 'stop') { assert.ok(pool.includes(e.left) && pool.includes(e.right)); assert.notEqual(e.left, e.right); } if (e.type === 'gate') assert.ok(Math.abs(e.x) < HALF - 1.2); if (e.type === 'holes') assert.ok(e.xs.length < 3, 'a way through'); }
    if (pool[5]) { const s = r.events.find((e) => e.type === 'stop'); assert.ok([s.left, s.right].includes(pool[5]), 'new things show up at the first stop'); }
    for (let p = 1; p < 8; p++) assert.equal(r.events.filter((e) => e.type === 'fork' && e.z === p * LEG).length, 1);
    assert.ok(r.events.every((e) => e.type === 'pile' || Math.abs(e.z - 410) > 8 || e.type === 'fork' || e.local), 'the pile lies free');
  }
});
test('new things keep opening, and the first steps are close together', () => {
  const all = UNLOCKS.map(([, id]) => id); assert.equal(new Set([...FIRST, ...all]).size, FIRST.length + all.length); for (const id of all) assert.ok(STUFF[id] || RIDES[id]);
  assert.ok(UNLOCKS[0][0] <= 8); for (let i = 1; i < UNLOCKS.length; i++) assert.ok(UNLOCKS[i][0] > UNLOCKS[i - 1][0]);
  assert.equal(rideFor(0), 'scooter'); assert.equal(rideFor(50), 'cart'); assert.equal(rideFor(999), 'pickup'); assert.equal(opened(0).length, 0); assert.equal(PLACES.length, 6);
});
test('between rides: villages add people, piles wait, nothing is lost by a bad save', () => {
  const a = after(fresh(), { z: 500, crash: { z: 500, x: 1, ids: ['box', 'pot', 'hens'] }, settled: 0, folk: 5, tall: 9 }); assert.equal(a.pop, 0); assert.equal(a.piles.length, 1); assert.equal(a.best, 500);
  const b = after(a, { z: 300, crash: { z: 300, x: 0, ids: ['box', 'pot', 'case'] }, settled: 0, folk: 2, tall: 5 }); assert.deepEqual(b.piles.map((p) => p.z), [300, 500], 'the old pile still waits further on');
  const c = after(b, { z: 706, crash: null, settled: 2, folk: 7, tall: 12 }); assert.equal(c.pop, 14); assert.equal(c.towns[2], 14); assert.equal(c.piles.length, 0);
  assert.deepEqual(read(write(b), KNOWN), { ...fresh(), rides: 2, best: 500, tall: 9, piles: b.piles });
  for (const bad of ['', null, '{', '7', '{"v":2,"pop":"x","towns":5,"piles":[{"z":"a"},{"z":300,"ids":["nope","box"]}],"best":-4}', '{"v":1,"rides":4,"best":13}']) { const r = read(bad, KNOWN); assert.ok(r.pop === 0 && r.towns.length === 6 && r.piles.length === 0 && r.best >= 0); }
});
test('a save from the short-lived version by the metre keeps everything that was open', () => {
  const v3 = (o) => JSON.stringify({ v: 3, pop: 0, towns: [0, 6, 3, 0, 0, 0], piles: [{ z: 700, x: 0, ids: ['box', 'pot', 'hens'] }], best: 900, tall: 38.2, rides: 30, seen: 20, pic: '', ...o });
  for (const [pop, n] of [[0, 0], [10, 1], [260, 7], [1200, 13], [16000, 27]]) { const r = read(v3({ pop }), KNOWN); assert.equal(opened(r.pop).length, n, `${pop}`); assert.equal(r.rides, 30); assert.equal(r.piles.length, 1); assert.equal(r.tall, 38.2, 'an older record stays as it was'); }
  const pic = 'data:image/jpeg;base64,/9j/4AAQSk==', r = read(v3({ pop: 260, tall: 100, pic }), KNOWN); assert.ok(r.tall > 34 && r.tall < 44, `${r.tall}`); assert.equal(r.pic, pic);
  const again = read(write(r), KNOWN); assert.equal(again.tall, r.tall, 'only once'); assert.equal(again.pop, r.pop);
});
test('every language has every word', () => {
  const keys = (o) => Object.keys(o).sort(); for (const w of Object.values(allWords)) { assert.deepEqual(keys(w), keys(allWords.en)); assert.deepEqual(keys(w.n), keys(allWords.en.n)); assert.equal(w.places.length, 6); }
  for (const id of [...FIRST, ...UNLOCKS.map(([, i]) => i)]) assert.ok(allWords.en.n[id === 'house' ? 'hut' : id], id); assert.doesNotMatch(JSON.stringify(allWords), /[\u2013\u2014]/);
});

const career = (k, n = 40) => { let S = fresh(), wait = 0, worst = 0; const got = { things: 0, stars: 0, skins: 0 }; for (let i = 0; i < n; i++) { let R; const place = [1, 2, 2, 3, 9][(i * 7) % 5], r = drive({ ...PLAYERS[k], seed: 500 + i * 13, pop: S.pop, piles: S.piles, towns: S.towns, stars: starred(S.care), settle: (_, e) => e.place >= place, limit: 200, tap: (x) => { R = x; } }), was = S;
  S = after(S, { z: r.z, crash: r.crash, settled: r.settled, folk: r.folk, tall: r.best, took: R.took, caught: R.caught, saves: R.saves, backs: R.backs, great: R.great }); const a = opened(S.pop).length - opened(was.pop).length, b = risen(was.care, S.care).length, c = S.skins.length - was.skins.length; got.things += a; got.stars += b; got.skins += c; wait = a + b + c ? 0 : wait + 1; worst = Math.max(worst, wait); } return { S, worst, got }; };
test('something new keeps coming: never more than four rides without it, and plenty left after forty', () => { for (const k of ['clumsy', 'normal']) { const { worst, got } = career(k); assert.ok(worst <= 4, `${k} waited ${worst} rides`); assert.ok(got.stars >= 12 && got.stars < 65, `${k}: ${got.stars} stars`); assert.ok(got.skins >= 6 && got.skins < SKINS.length, `${k}: ${got.skins} skins`); } });
test('stars make you taller, but the road stays dangerous', () => {
  const stars = Object.fromEntries([...FIRST, ...UNLOCKS.map(([, i]) => i)].filter((i) => STUFF[i]).map((i) => [i, 3])), run = (o) => { const r = Array.from({ length: 44 }, (_, i) => drive({ ...PLAYERS.normal, pop: 900, seed: i + 1, limit: 200, ...o })); return ['time', 'best'].map((k) => r.reduce((a, x) => a + x[k], 0) / r.length); };
  const none = run({}), full = run({ stars }), blind = run({ stars, blind: true }); assert.ok(full[1] > none[1] * 1.1, `${full[1]} m against ${none[1]} m`); assert.ok(full[0] > none[0] * 0.88, `${full[0]} s against ${none[0]} s`); assert.ok(blind[0] < full[0] * 0.86, `${blind[0]} s against ${full[0]} s`);
});
test('skins: every goal can be reached, the nearest one is shown, nobody loses what was earned', () => {
  assert.equal(new Set(SKINS.map((k) => k.id)).size, SKINS.length); const S = { ...fresh(), tall: 23, best: 700 }; assert.deepEqual(earned(S), ['plain', 'banana', 'angkot', 'batik']); const R = reward(S); assert.deepEqual(R.skins, ['plain', 'banana', 'angkot', 'batik']); assert.deepEqual(R.fresh, ['banana', 'angkot', 'batik']); assert.equal(reward(R), R, 'only once');
  assert.equal(nearest({ ...R, stats: { ...R.stats, saves: 49 } }).id, 'cow'); assert.equal(nearest({ ...R, skins: SKINS.map((k) => k.id) }), null);
  const back = read(write({ ...R, skin: 'batik', care: { hens: 12, box: 9, nope: 3 }, car: 'cart' }), KNOWN); assert.equal(back.skin, 'batik'); assert.deepEqual(back.skins, R.skins); assert.deepEqual(back.care, { hens: 12 }); assert.equal(back.car, 'cart');
  const bad = read('{"v":2,"skin":"gold","skins":["gold<script>",7],"care":{"hens":"x"},"stats":{"saves":-4},"car":"tank"}', KNOWN); assert.equal(bad.skin, 'plain'); assert.deepEqual(bad.skins, ['plain']); assert.deepEqual(bad.care, {}); assert.equal(bad.stats.saves, 0); assert.equal(bad.car, '');
  assert.deepEqual([0, STARS[0] - 1, ...STARS, 99].map(starsOf), [0, 0, 1, 2, 3, 3]); assert.equal(STARS.length, 3); for (const w of Object.values(allWords)) for (const k of SKINS) { assert.ok(w.skin[k.id], k.id); if (k.what) assert.ok(w.goals[k.what].includes('#')); }
});
