import test from 'node:test';
import assert from 'node:assert/strict';
import { REACH, Ride, SKY, drawn, growth } from '../js/rules.js';
import { HALF, LEG, PLACES, makeRoad } from '../js/route.js';
import { FIRST, OLD, RIDES, STUFF, UNLOCKS, opened, poolFor, rideFor } from '../js/stuff.js';
import { after, fresh, read, write } from '../js/save.js';
import { allWords } from '../js/words.js';
import { PLAYERS, dice, drive } from './driver.mjs';

const TALL = ['mattress', 'box', 'pot', 'melon', 'case', 'box'], KNOWN = Object.keys(STUFF);
const go = (events, items, want = 0, s = 12, ride = 'scooter') => { const R = new Ride({ events, length: 5000 }, { roll: dice(3), ride }), log = []; for (const i of items) R.add(i, true); for (let i = 0; i < s * 90 && R.phase !== 'done'; i++) { R.step(1 / 90, typeof want === 'function' ? want(R) : want); log.push(...R.drain()); } return { R, log, had: (t) => log.filter((e) => e.type === t).length }; };
const many = (o, f, n = 16) => Array.from({ length: n }, (_, i) => f(drive({ ...o, seed: i + 1 }))).sort((a, b) => a - b)[Math.floor(n / 2)];

test('it is fun early: over five metres tall within ten seconds', () => assert.ok(many(PLAYERS.normal, (r) => r.heights.filter(([s]) => s <= 10).pop()[1]) > 4.7));
test('skill decides how far you get, and every ride ends in a fall if you never settle', () => {
  const far = Object.fromEntries(Object.entries(PLAYERS).map(([k, o]) => [k, Array.from({ length: 60 }, (_, i) => drive({ ...o, seed: i + 1 }).z).reduce((a, b) => a + b, 0) / 60])), lazy = many({ steer: () => 0 }, (r) => r.z);
  assert.ok(far.careful > far.normal && far.normal > far.clumsy * 1.1 && far.clumsy > LEG, JSON.stringify(far)); assert.ok(lazy < far.normal, `never steering: ${lazy}`);
  assert.ok(many(PLAYERS.careful, (r) => (r.crash ? 1 : 0)) === 1);
});
test('tipping over ends the ride and leaves your things on the road', () => {
  let pushed = false; const { R, had } = go([], [...TALL, 'house', 'lamp'], (r) => { if (r.t > 1 && !pushed) { pushed = true; r.B = r.crit * 1.05; } return 0; }, 12);          // it tips, and nobody rides under it
  assert.equal(had('over'), 1); assert.equal(R.phase, 'done'); assert.ok(R.crash.ids.length >= 5); assert.equal(R.items.length, 1);
});
test('your pile jumps back on when you reach it, and you get a moment to settle', () => {
  const ids = ['hens', 'box', 'pot', 'house', 'melon', 'case', 'granny'], { R, had } = go([{ z: 70, type: 'pile', x: 0, ids }], ['mattress'], 0, 9);
  assert.equal(had('pile'), 1); assert.ok(R.items.length >= 2 + ids.length); assert.equal(had('over'), 0);
  assert.equal(go([{ z: 70, type: 'pile', x: 2, ids }], ['mattress'], -2.5, 9).had('pilemiss'), 1);
});
test('you have to go to the edge to grab things, the middle takes nothing', () => {
  const toss = [{ z: 60, type: 'toss', side: 1, id: 'box' }], stop = [{ z: 60, type: 'stop', left: 'hens', right: 'bath' }], n = (x) => go(toss, TALL, x, 6).had('add');
  assert.equal(n(REACH + 0.3), 1); assert.equal(n(0.8), 0); assert.equal(n(-2.5), 0);
  assert.ok(go(stop, TALL, -2.2, 6).R.has('hens')); assert.ok(go(stop, TALL, 2.2, 6).R.has('bath')); const m = go(stop, TALL, 0, 6).R; assert.ok(!m.has('hens') && !m.has('bath'));
});
test('things get bigger the higher you are, but it is drawn so that the road stays in view', () => {
  assert.equal(growth(5), 1); assert.ok(growth(100) > 3 && growth(100) < 8); for (const h of [5, 24, 60, 100, 300, 1000, 9000]) { assert.ok(drawn(h) <= h && drawn(h) < 66, `${h}`); assert.ok(drawn(h * 1.1) > drawn(h)); }
  const R = new Ride({ events: [], length: 9e5 }, { roll: dice(2) }); let n = 0; while (R.height < 100) { R.add(++n % 3 ? LOOSE[n % 5] : ['granny', 'bath', 'house', 'clock'][n % 4], true); R.layout(1); } assert.ok(n > 30 && n < 55, `space after ${n} things`); assert.ok(Math.abs(R.tall - drawn(R.height)) < 1);
  for (let i = 1; i < SKY.length; i++) assert.ok(SKY[i][0] > SKY[i - 1][0]);
});
test('things do what their sign says', () => {
  const at = (type, more = {}) => [{ z: 60, type, ...more }], had = (ev, extra, what, want = 0, s = 7) => go(ev, [...TALL, ...extra], want, s).had(what);
  assert.equal(had(at('holes', { xs: [0] }), [], 'hole'), 1); assert.equal(had(at('holes', { xs: [0] }), ['balloons'], 'hole'), 0);
  assert.equal(had(at('cable'), [], 'snag'), 1); assert.equal(had(at('cable'), ['pole'], 'snag'), 0); assert.equal(had(at('cable'), [], 'snag', 2.6), 0, 'the side of the road is safe');
  assert.equal(had(at('river', { len: 13 }), [], 'jump'), 1); assert.equal(had(at('river', { len: 13 }), ['boat'], 'jump'), 0);
  assert.equal(had(at('cow', { x: 0.7 }), [], 'bump'), 1); assert.equal(had(at('cow', { x: 0.7 }), ['horn'], 'bump'), 0); assert.equal(had(at('cow', { x: 0.2 }), ['rocket'], 'blast'), 1);
  assert.equal(had(at('thief', { side: 1 }), [], 'stolen'), 1); assert.equal(had(at('thief', { side: 1 }), ['lamp'], 'stolen'), 0); assert.equal(had(at('thief', { side: 1 }), [], 'stolen', -1.5), 0);
  assert.equal(had(at('toss', { side: 1, id: 'box' }), [], 'missed', -2), 1); assert.equal(had(at('toss', { side: 1, id: 'box' }), ['magnet'], 'missed', -2), 0);
  const stop = at('stop', { left: 'hens', right: 'bath' }), m = go(stop, ['magnet'], 1, 8).R; assert.ok(m.has('hens') && m.has('bath'), 'the magnet takes both');
  assert.ok(go([], ['stall'], 0, 20).R.guests >= 3, 'people climb aboard the stall');
const worst = (extra) => { let m = 0; go(at('wind', { len: 70, f: 1.1 }), [...TALL, ...extra], (r) => { if (r.z > 62) m = Math.max(m, r.strain || 0); return 0; }, 9); return m; }; assert.ok(worst(['mill']) < worst(['pot']) * 0.6, 'the mill stops the wind');
});
const LOOSE = ['box', 'pot', 'melon', 'case', 'basket'], stack = (n, extra = []) => [...Array.from({ length: n }, (_, i) => LOOSE[i % 5]), ...extra];
/** Shoves every 2.5 seconds, harder each time. How long does the tower stand? */
const stand = (items, how, seed = 3, lesson = 0) => {
  const R = new Ride({ events: [], length: 9e5 }, { roll: dice(seed), lesson }), seen = [], log = []; for (const i of items) R.add(i, true); let want = 0, next = 2, hard = 0.8;
  while (R.phase === 'ride' && R.t < 90) { R.z = 500; if (R.t > next) { next = R.t + 2.5; R.jolt(hard); hard += 0.1; } seen.push(R.B); const L = seen[Math.max(0, seen.length - 16)]; if (how === 'shake') want = R.teeter ? Math.sin(R.t * 22) * 1.3 : 0; if (how === 'under') want = Math.max(-3.1, Math.min(3.1, R.x + (Math.abs(L) > 0.06 ? Math.sign(L) * Math.min(1.6, Math.abs(L) * 4) : -R.x * 0.02))); R.step(1 / 60, want); log.push(...R.drain()); }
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
test('shaking your finger is not balancing', () => { for (const n of [6, 14]) { const still = six((s) => stand(stack(n), 'still', s).t), shake = six((s) => stand(stack(n), 'shake', s).t); assert.ok(shake < still * 1.35, `${shake} against ${still}`); } });
test('the first ride waits for you: the tower hangs until you have saved it', () => { const a = stand(stack(8), 'still', 3, 2); assert.equal(a.t >= 90, true); assert.ok(a.log.some((e) => e.type === 'teeter')); });
test('towers of every height clear the water when you hold still for it', () => {
  for (const n of [6, 12, 20, 28]) for (const before of [0, 0.8]) { let ok = 0; for (let s = 1; s <= 8; s++) { const { R } = (() => { const R = new Ride({ events: [{ z: 60, type: 'river', len: 13 }], length: 9000 }, { roll: dice(s) }); for (const i of stack(n)) R.add(i, true); R.z = 0; for (let i = 0; i < 90 * 7 && R.phase === 'ride'; i++) R.step(1 / 90, R.z < 40 ? before : before / 2); return { R }; })(); ok += R.phase === 'ride' ? 1 : 0; } assert.equal(ok, 8, `${n} things, ${before} m of steering first`); }
});
test('the power-ups that hold a tower really do', () => { const plain = six((s) => stand(stack(14, ['pot']), 'still', s).t); for (const id of ['granny', 'snake', 'sumo', 'ufo', 'octo', 'seal', 'cement', 'void', 'giraffe', 'bath', 'walker', 'elephant', 'hens', 'monkey']) { const with1 = six((s) => stand(stack(14, [id]), 'still', s).t); assert.ok(with1 > plain, `${id}: ${with1} against ${plain}`); } });
test('jump, smash, bounce, fly, copy: each does what its card says', () => {
  const cow = [{ z: 60, type: 'cow', x: 0 }], truck = [{ z: 60, type: 'truck', x: 0, v: 0 }], cable = [{ z: 60, type: 'cable' }], toss = [{ z: 60, type: 'toss', side: 1, id: 'box' }];
  assert.equal(go(cow, [...TALL, 'spring'], 0, 6).had('hop'), 1); assert.equal(go(cow, [...TALL, 'spring'], 0, 6).had('bump'), 0); assert.equal(go(truck, [...TALL, 'wreck'], 0, 6).had('smash'), 1);
  assert.ok(go(cable, ['tramp', ...TALL], 0, 8).had('bounce') >= 1); assert.equal(go(cow, [...TALL, 'jet'], 0, 6).had('bump'), 0); assert.equal(go(toss, [...TALL, 'copy'], 2, 7).had('add'), 2);
});
test('roads: always something on the way, in order, fair choices, no two equal things', () => {
  for (let n = 1; n < 60; n++) {
    const pool = poolFor(n * 9), piles = [{ z: 410, x: 0, ids: ['box', 'pot', 'hens'] }], r = makeRoad({ roll: dice(n), pool, piles, fresh: pool.slice(5, 6), towns: [0, 9, 0, 40] }); let z = -1;
    for (const e of r.events) { assert.ok(e.z >= z, 'in order'); z = e.z; if (e.type === 'stop') { assert.ok(pool.includes(e.left) && pool.includes(e.right)); assert.notEqual(e.left, e.right); } if (e.type === 'gate') assert.ok(Math.abs(e.x) < HALF - 1.2); if (e.type === 'holes') assert.ok(e.xs.length < 3, 'a way through'); }
    if (pool[5]) { const s = r.events.find((e) => e.type === 'stop'); assert.ok([s.left, s.right].includes(pool[5]), 'new things show up at the first stop'); }
    for (let p = 1; p < 8; p++) assert.equal(r.events.filter((e) => e.type === 'arch' && e.z === p * LEG).length, 1);
    const t = r.events.filter((e) => e.type === 'toss' && e.z < 90); assert.equal(t.length, 6); assert.notEqual(t[0].side, t[5].side, 'first one edge, then the other'); assert.ok(r.events.filter((e) => e.type === 'toss' && e.z < 1000).length >= 28, 'plenty to grab');
    assert.ok(r.events.every((e) => e.type === 'pile' || Math.abs(e.z - 410) > 8 || ['arch', 'stop'].includes(e.type)), 'the pile lies free');
  }
});
test('new things keep opening, and the first steps are close together', () => {
  const all = UNLOCKS.map(([, id]) => id); assert.equal(new Set([...FIRST, ...all]).size, FIRST.length + all.length); for (const id of all) assert.ok(STUFF[id] || RIDES[id]);
  assert.ok(UNLOCKS[0][0] <= 10, 'the first ride opens something'); for (let i = 1; i < UNLOCKS.length; i++) assert.ok(UNLOCKS[i][0] > UNLOCKS[i - 1][0]);
  assert.equal(rideFor(0), 'scooter'); assert.equal(rideFor(200), 'cart'); assert.equal(rideFor(1800), 'pickup'); assert.equal(opened(0).length, 0); assert.equal(PLACES.length, 6);
});
test('between rides: every metre brings a visitor, piles wait, old saves keep what they opened', () => {
  const a = after(fresh(), { z: 500, crash: { z: 500, x: 1, ids: ['box', 'pot', 'hens'] }, tall: 9.4 }); assert.equal(a.pop, 9); assert.equal(a.tall, 9.4); assert.equal(a.piles.length, 1); assert.equal(a.best, 500); assert.equal(a.towns[1], 3, 'a place you reached grows');
  const b = after(a, { z: 300, crash: { z: 300, x: 0, ids: ['box', 'pot', 'case'] }, tall: 5 }); assert.deepEqual(b.piles.map((p) => p.z), [300, 500], 'the old pile still waits further on'); assert.equal(b.tall, 9.4);
  const c = after(b, { z: 706, crash: null, tall: 112 }); assert.equal(c.pop, 9 + 5 + 112); assert.equal(c.piles.length, 0); assert.equal(c.tall, 112);
  const pic = 'data:image/jpeg;base64,/9j/4AAQSk=='; assert.deepEqual(read(write({ ...b, pic }), KNOWN), { ...fresh(), pop: 14, towns: b.towns, rides: 2, best: 500, tall: 9.4, piles: b.piles, pic });
  assert.equal(read(write({ ...b, pic: 'data:image/svg+xml,<svg onload=alert(1)>' }), KNOWN).pic, '', 'only a photo is a photo');
  // a save from the version with villages: whatever was open stays open
  for (const pop of [0, 4, 60, 188, 500, 900]) { const n = OLD.filter((x) => x <= pop).length, r = read(JSON.stringify({ v: 2, pop, tall: 38.2, rides: 20, seen: 9, piles: [], towns: [0, 9, 0, 0, 0, 0], best: 900 }), KNOWN); assert.equal(opened(r.pop).length, n, `${pop}`); assert.equal(r.tall, 38.2); }
  for (const bad of ['', null, '{', '7', '{"v":2,"pop":"x","towns":5,"piles":[{"z":"a"},{"z":300,"ids":["nope","box"]}],"best":-4}', '{"v":1,"rides":4,"best":13}']) { const r = read(bad, KNOWN); assert.ok(r.pop === 0 && r.towns.length === 6 && r.piles.length === 0 && r.best >= 0 && r.pic === ''); }
});
test('every language has every word', () => {
  const keys = (o) => Object.keys(o).sort(); for (const w of Object.values(allWords)) { assert.deepEqual(keys(w), keys(allWords.en)); assert.deepEqual(keys(w.n), keys(allWords.en.n)); assert.equal(w.places.length, 6); }
  for (const id of [...FIRST, ...UNLOCKS.map(([, i]) => i)]) assert.ok(allWords.en.n[id === 'house' ? 'hut' : id], id); assert.doesNotMatch(JSON.stringify(allWords), /[\u2013\u2014]/);
});
