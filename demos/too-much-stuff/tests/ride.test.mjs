import test from 'node:test';
import assert from 'node:assert/strict';
import { Ride } from '../js/rules.js';
import { HALF, RIDE, remix } from '../js/route.js';
import { STUFF } from '../js/stuff.js';
import { allWords } from '../js/words.js';
import { drive } from './driver.mjs';

const dice = (seed) => { let s = seed * 7919; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const road = (events, length = 400) => ({ length, zones: [{ z: 0, name: 'village' }], events });
const go = (events, items, want = 0, s = 12) => { const R = new Ride(road(events), { roll: dice(3) }), log = []; for (const i of items) R.add(i, true); for (let i = 0; i < s * 90; i++) { R.step(1 / 90, typeof want === 'function' ? want(R) : want); log.push(...R.drain()); } return { R, log, had: (t) => log.filter((e) => e.type === t).length }; };
const avg = (o, f) => { const all = Array.from({ length: 10 }, (_, i) => drive({ ...o, seed: i + 1, pick: i % 2 ? () => 'left' : () => 'right' })); return all.reduce((s, r) => s + f(r), 0) / all.length; };

test('the ride is about three minutes and the tower grows from the first seconds', () => {
  const r = drive({ seed: 4 });
  assert.ok(r.time > 150 && r.time < 200, `${r.time} s`);
  assert.ok(r.heights.some(([s, h]) => s < 30 && h > 4.5), 'over 4.5 m within 30 seconds');
  assert.ok(r.best > 10, `${r.best} m`);
});
test('it is fair: careful players keep most things, clumsy ones still arrive with a tower', () => {
  const careful = avg({ lag: 0.18, shake: 0.12, care: 1.5 }, (r) => r.things), clumsy = avg({ lag: 0.4, shake: 1, care: 0.7 }, (r) => r.things);
  assert.ok(careful > 13, `careful ${careful}`); assert.ok(clumsy > 6 && clumsy < careful, `clumsy ${clumsy}`);
  assert.ok(avg({}, (r) => r.saves) > 2, 'close calls happen');
});
test('the first sack never falls, however wild you ride', () => {
  const { R } = go([], ['mattress', 'box', 'pot', 'melon', 'house', 'house', 'lamp'], (r) => (Math.floor(r.t * 2.2) % 2 ? 2.8 : -2.8), 20);
  assert.ok(R.lost > 0); assert.equal(R.items[0].id, 'rice');
});
test('things do what their sign says', () => {
  const tall = ['mattress', 'box', 'pot', 'melon', 'case', 'box'], hole = [{ z: 60, type: 'holes', xs: [0] }], cable = [{ z: 60, type: 'cable' }], river = [{ z: 60, type: 'river', len: 13 }];
  assert.equal(go(hole, tall).had('hole'), 1); assert.equal(go(hole, [...tall, 'balloons']).had('hole'), 0);
  assert.equal(go(cable, tall).had('snag'), 1); assert.equal(go(cable, [...tall, 'pole']).had('snag'), 0);
  assert.equal(go(cable, tall, 2.6).had('snag'), 0, 'the side of the road is safe');
  assert.equal(go(river, tall).had('jump'), 1); assert.equal(go(river, [...tall, 'boat']).had('jump'), 0);
  assert.equal(go([{ z: 60, type: 'cow', x: 0.7 }], tall).had('bump'), 1); assert.equal(go([{ z: 60, type: 'cow', x: 0.7 }], [...tall, 'horn']).had('bump'), 0);
  assert.ok(go([], ['stall'], 0, 20).R.guests >= 2, 'people climb aboard the stall');
  const m = new Ride(road([]), { roll: dice(1) }); for (const i of ['monkey', ...tall]) m.add(i, true); const n = m.items.length; m.drop(n - 1); assert.equal(m.items.length, n, 'the monkey puts it back');
  const wild = (r) => (Math.floor(r.t * 1.7) % 2 ? 1.6 : -1.6); assert.ok(go([], ['hens', ...tall], wild, 16).had('flap') >= 1, 'hens help');
  assert.ok(go([], ['granny', 'bath', ...tall], wild, 16).R.lost <= go([], ['pot', 'pot', ...tall], wild, 16).R.lost, 'granny and water steady the tower');
});
test('every road is well formed and every ride offers real choices', () => {
  for (let n = 0; n < 40; n++) {
    const r = remix(RIDE, n, dice(n + 1)); let z = -1;
    for (const e of r.events) { assert.ok(e.z >= z, 'in order'); z = e.z; if (e.type === 'stop') { assert.ok(STUFF[e.left]?.big && STUFF[e.right]?.big); assert.notEqual(e.left, e.right); } if (e.type === 'toss') assert.ok(STUFF[e.id]); if (e.type === 'gate') assert.ok(Math.abs(e.x) < HALF - 1.2); }
  }
});
test('every language has every word', () => { const k = Object.keys(allWords.en).sort(); for (const w of Object.values(allWords)) assert.deepEqual(Object.keys(w).sort(), k); assert.doesNotMatch(JSON.stringify(allWords), /[\u2013\u2014]/); });
