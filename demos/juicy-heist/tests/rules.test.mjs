import test from 'node:test';
import assert from 'node:assert/strict';
import { angle, dot, flat, reach, toward, walk } from '../js/ball.js';
import { BODY, Heist, lit, ready } from '../js/rules.js';
import { COUNT, level } from '../js/levels.js';
import { MAX_UP, fresh, join, perks, price, read, write } from '../js/save.js';
import { LANGS, allWords, speak, say } from '../js/words.js';
import { PLANETS } from '../js/planets.js';
import { play } from './bot.mjs';

const UP = [0, 1, 0], START = [0, 0, 1];
const empty = (more = {}) => ({ n: 1, k: 1, lap: 0, R: 8, start: START, up: UP, guards: [], blocks: [], spikes: [], jam: [], picks: [[0, 0, -1]], pips: [], escape: 9, ...more });
const run = (H, s, dir) => { for (let i = 0; i < s * 60; i++) H.step(1 / 60, typeof dir === 'function' ? dir(H) : dir); };

test('walking all the way round the ball brings you back', () => {
  let p = START, d = UP;
  for (let i = 0; i < 360; i++) ({ p, d } = walk(p, d, Math.PI / 180));
  assert.ok(angle(p, START) < 1e-6 && dot(d, UP) > 0.999999);
});
test('a look stops at a block and misses one beside it', () => {
  const b = walk(START, UP, 0.5).p;
  assert.ok(Math.abs(reach(START, UP, b, 0.1) - 0.4) < 1e-9);
  assert.equal(reach(START, [1, 0, 0], b, 0.1), Infinity);
});

const watcher = (kind, dist = 3) => { const at = walk(START, UP, dist / 8).p; return { kind, at, base: toward(at, START), faces: [0], hold: 5, phase: 0 }; };
test('yellow light: caught in the open, safe in the bin for a while', () => {
  const open = new Heist(empty({ guards: [watcher('mustard')] }));
  run(open, 0.3, [1, 0, 0]); run(open, 0.3, [-1, 0, 0]); run(open, 0.3, [1, 0, 0]); run(open, 0.4, [-1, 0, 0]);
  assert.ok(open.splats >= 1);
  const bin = new Heist(empty({ guards: [watcher('mustard')] }));
  bin.step(1 / 60, [1, 0, 0]); run(bin, 2, null);
  assert.equal(bin.splats, 0); assert.ok(bin.me.lit && bin.me.cover < 0.5);
  run(bin, 2, null);
  assert.equal(bin.splats, 1, 'the bin gives out in the end');
});
test('red light sees through the bin', () => {
  const H = new Heist(empty({ guards: [watcher('ketchup')] }));
  H.step(1 / 60, [1, 0, 0]); run(H, 1.2, null);
  assert.equal(H.splats, 1);
});
test('a block stops the light', () => {
  const g = watcher('mustard'), blocks = [{ v: walk(START, UP, 1.5 / 8).p, r: 0.7, kind: 'tin' }];
  assert.ok(lit('mustard', { p: g.at, d: g.base }, START, [], 8) > 0);
  assert.equal(lit('mustard', { p: g.at, d: g.base }, START, blocks, 8), 0);
});
test('a guard can be bonked from behind, a pepper mill never', () => {
  for (const [kind, n] of [['mustard', 1], ['ketchup', 1], ['mill', 0]]) {
    const at = walk(START, UP, 2 / 8), H = new Heist(empty({ guards: [{ kind, at: at.p, base: at.d, faces: [0], hold: 9, phase: 0 }] }));
    run(H, 0.6, (h) => toward(h.me.p, at.p));
    assert.equal(H.bonks, n, kind); assert.equal(H.splats, 0, kind);
  }
});
test('after a splat you come back to the last pick, keep it, and are safe until you move', () => {
  const near = walk(START, UP, 1.6 / 8).p, H = new Heist(empty({ picks: [near, [0, 0, -1]] }));
  run(H, 0.6, (h) => toward(h.me.p, near));
  assert.equal(H.remaining, 1);
  H.caught(-1); run(H, 3, null);
  assert.equal(H.phase, 'sneak'); assert.equal(H.remaining, 1); assert.ok(angle(H.me.p, near) * 8 < 1); assert.ok(H.me.grace > 1);
});
test('the last pick starts the escape; the cup ends it; being late costs a star', () => {
  const near = walk(START, UP, 2.5 / 8).p;
  const a = new Heist(empty({ picks: [near] }));
  run(a, 0.7, (h) => (h.phase === 'sneak' ? toward(h.me.p, near) : null));
  assert.equal(a.phase, 'escape');
  run(a, 1, (h) => toward(h.me.p, START));
  assert.ok(a.escaped && a.stars === 3);
  const b = new Heist(empty({ picks: [near] }));
  run(b, 0.7, (h) => (h.phase === 'sneak' ? toward(h.me.p, near) : null)); run(b, 10, null);
  assert.equal(b.phase, 'done'); assert.ok(!b.escaped); assert.equal(b.stars, 2);
});
test('nobody can walk through a block', () => {
  const b = { v: walk(START, UP, 1.5 / 8).p, r: 0.74, kind: 'tin' }, H = new Heist(empty({ blocks: [b] }));
  for (let i = 0; i < 240; i++) { H.step(1 / 60, flat(H.me.p, UP)); assert.ok(angle(H.me.p, b.v) * 8 > b.r + BODY - 0.01); }
});

test('every level is well formed: clear landing, reachable picks, nothing buried', () => {
  for (let n = 1; n <= COUNT * 2; n++) {
    const L = ready(level(n));
    assert.ok(L.picks.length >= 3 && L.picks.length <= 5 && L.escape >= 6, `level ${n}`);
    for (const k of L.picks) { assert.ok(angle(k, L.start) * L.R > 3, `pick too close in ${n}`); for (const b of L.blocks) assert.ok(angle(k, b.v) * L.R > b.r, `buried pick in ${n}`); }
    for (const b of L.blocks) assert.ok(angle(b.v, L.start) * L.R > 2.2, `blocked landing in ${n}`);
    for (const g of L.guards) assert.ok(g.table.dur > 0.5 && Number.isFinite(g.table.dur), `guard in ${n}`);
  }
});
test('the same level number always gives the same level', () => assert.deepEqual(level(23), level(23)));
for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 20, 40]) test(`the bot finishes level ${n} with three stars`, () => { const r = play(level(n)); assert.ok(r.ok && r.escaped && r.stars === 3, JSON.stringify(r)); });

test('saves survive a round trip, and rubbish never breaks the game', () => {
  const s = { ...fresh(), done: 12, at: 9, pips: 345, stars: { 1: 3, 2: 1 }, up: { paws: 2, bin: 0, knife: 6 } };
  assert.deepEqual(read(write(s)), s);
  for (const bad of ['', null, undefined, '{', '[]', '7', '{"done":-4,"at":999,"pips":"x","stars":{"99":3,"1":9},"up":{"paws":77}}']) { const r = read(bad); assert.ok(r.at >= 1 && r.at <= r.done + 1 && r.pips >= 0 && r.up.paws <= MAX_UP); }
  assert.ok(write({ ...s, stars: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i + 1, 3])) }).length < 2000);
});
test('joining two saves never loses progress', () => {
  const a = { ...fresh(), done: 3, at: 4, pips: 50, stars: { 1: 1, 2: 3 }, up: { paws: 1, bin: 0, knife: 0 } }, b = { ...fresh(), done: 9, at: 10, pips: 20, stars: { 1: 3, 9: 2 }, up: { paws: 0, bin: 4, knife: 0 } };
  const j = join(a, b);
  assert.deepEqual(j, join(b, a)); assert.equal(j.done, 9); assert.equal(j.pips, 50); assert.deepEqual(j.stars, { 1: 3, 2: 3, 9: 2 }); assert.deepEqual(j.up, { paws: 1, bin: 4, knife: 0 });
});
test('upgrades always help and always cost more', () => {
  for (let i = 1; i < MAX_UP; i++) assert.ok(price(i) > price(i - 1));
  const a = perks({ paws: 0, bin: 0, knife: 0 }), b = perks({ paws: 6, bin: 6, knife: 6 });
  assert.ok(b.speed > a.speed && b.cover > a.cover && b.blade > a.blade && b.time > a.time);
});
test('every language has every word, no long dashes, and unknown languages fall back to English', () => {
  const keys = Object.keys(allWords.en);
  for (const l of LANGS) { assert.deepEqual(Object.keys(allWords[l]).sort(), keys.slice().sort(), l); for (const w of Object.values(allWords[l])) assert.ok(w && !/[\u2013\u2014]/.test(w)); }
  for (const p of PLANETS) assert.ok(allWords.en[p.id]);
  assert.equal(speak('in-ID'), 'id'); assert.equal(speak('pt-BR'), 'pt'); assert.equal(speak('xx'), 'en'); assert.equal(say('run'), 'Run to the cup!');
});
