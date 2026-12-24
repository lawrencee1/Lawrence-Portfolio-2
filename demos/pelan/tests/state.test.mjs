import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../js/state.js';
import { STOPS, REGIONS, ITEMS, FINDS, PATHS, MOUNTAIN, IDEAS, SIZES } from '../js/content.js';

const at = (d, h = 10) => new Date(2026, 0, d, h).getTime(); // January 2026, local time
const never = () => 0.99;
const all = [0, 1, 2, 3, 4, 5, 6];
function fresh(n = 2, size = 'm') {
  const s = G.newSave(at(1));
  for (let i = 0; i < n; i++) G.addQuest(s, { title: 'Quest ' + i, size, tiny: 'tiny', days: all }, at(1));
  s.ready = true;
  return s;
}

test('a late night still counts as the day before', () => {
  assert.equal(G.dayKey(at(5, 1)), '2026-01-04');
  assert.equal(G.dayKey(at(5, 4)), '2026-01-05');
  assert.equal(G.dayKey(at(1, 0)), '2025-12-31');
});

test('day maths crosses months and clock changes', () => {
  assert.equal(G.addDays('2026-02-28', 1), '2026-03-01');
  assert.equal(G.addDays('2026-03-28', 2), '2026-03-30');
  assert.equal(G.diffDays('2026-03-01', '2026-04-01'), 31);
});

test('finishing a quest pays once and moves the snail', () => {
  const s = fresh();
  const ev = G.complete(s, 'q1', 'full', at(1), never);
  assert.equal(ev[0].steps, 20);
  assert.equal(s.steps, 20); assert.equal(s.dew, 7);
  assert.deepEqual(G.complete(s, 'q1', 'full', at(1), never), []);
  assert.equal(s.steps, 20);
});

test('the tiny version pays part, and counts the same for the habit', () => {
  const a = fresh(), b = fresh();
  G.complete(a, 'q1', 'full', at(1), never); G.complete(b, 'q1', 'tiny', at(1), never);
  assert.equal(b.steps, 12);
  assert.equal(G.strength(a, a.quests[0], '2026-01-01'), G.strength(b, b.quests[0], '2026-01-01'));
});

test('finishing the whole day gives the day bonus once', () => {
  const s = fresh();
  G.complete(s, 'q1', 'full', at(1), never);
  const ev = G.complete(s, 'q2', 'full', at(1), never);
  assert.ok(ev.some(e => e.type === 'full'));
  assert.equal(s.steps, 55);
});

test('undo gives everything back, and redoing does not pay a stop or a find twice', () => {
  const s = fresh(); s.steps = s.total = 30;
  G.complete(s, 'q1', 'full', at(1), () => 0); // passes Wet Stone at 40, and finds something
  const dew = s.dew, finds = JSON.stringify(s.finds);
  assert.ok(s.stops['1:wetstone']);
  assert.ok(G.undo(s, 'q1', at(1)));
  assert.equal(s.steps, 30); assert.equal(s.dew, dew - 7);
  const ev = G.complete(s, 'q1', 'full', at(1), () => 0);
  assert.ok(!ev.some(e => e.type === 'stop' || e.type === 'find'));
  assert.equal(s.dew, dew); assert.equal(JSON.stringify(s.finds), finds);
  G.complete(s, 'q2', 'full', at(1), never);
  G.undo(s, 'q2', at(1));
  assert.equal(s.steps, 50); assert.equal(s.total, 50);
  assert.equal(G.undo(s, 'q2', at(1)), false);
});

test('missing days means a nap: nothing is lost and the first quest back pays double', () => {
  const s = fresh();
  G.complete(s, 'q1', 'full', at(1), never);
  const steps = s.steps, dew = s.dew;
  assert.equal(G.napDays(s, '2026-01-02'), 0);
  assert.equal(G.napDays(s, '2026-01-05'), 3);
  assert.equal(s.steps, steps); assert.equal(s.dew, dew);
  const ev = G.complete(s, 'q1', 'full', at(5), never);
  assert.equal(ev[0].woke, true); assert.equal(ev[0].steps, 40);
  assert.equal(G.complete(s, 'q2', 'full', at(5), never)[0].steps, 20);
});

test('days off are not missed days', () => {
  const s = G.newSave(at(1));
  G.addQuest(s, { title: 'Weekday thing', days: [1, 2, 3, 4, 5] }, at(1));
  G.complete(s, 'q1', 'full', at(2), never); // Friday
  assert.equal(G.napDays(s, '2026-01-05'), 0); // Monday
  assert.equal(G.napDays(s, '2026-01-06'), 1); // Tuesday, Monday was missed
});

test('66 days in a row reach 95 percent, and one miss barely matters', () => {
  const s = fresh(1);
  for (let i = 1; i <= 66; i++) G.complete(s, 'q1', 'full', at(i), never);
  const x = G.strength(s, s.quests[0], G.dayKey(at(66)));
  assert.ok(Math.abs(x - 0.95) < 0.001, String(x));
  const y = G.strength(s, s.quests[0], G.dayKey(at(68))); // day 67 missed, day 68 not over yet
  assert.ok(y > 0.93 && y < x);
});

test('an unfinished today is not a miss', () => {
  const s = fresh(1);
  G.complete(s, 'q1', 'full', at(1), never);
  assert.equal(G.strength(s, s.quests[0], '2026-01-01'), G.strength(s, s.quests[0], '2026-01-02'));
});

test('gates offer a path, and the path rule applies', () => {
  const s = fresh(1); s.steps = 490;
  G.complete(s, 'q1', 'full', at(1), never);
  const gate = G.openGate(s);
  assert.equal(gate.id, 'gate-caps');
  G.choosePath(s, 'caps', 'stream'); G.choosePath(s, 'caps', 'sun'); // the first choice stays
  assert.equal(s.paths.caps, 'stream'); assert.equal(G.openGate(s), null);
  assert.equal(G.reward(s, s.quests[0], 'tiny', '2026-01-02').steps, 20);
  s.paths.caps = 'sun';
  assert.equal(G.reward(s, s.quests[0], 'full', '2026-01-02').dew, 10);
});

test('focus uses the clock, counts whole minutes and can stop early', () => {
  const s = fresh(), t = at(1);
  G.startFocus(s, 25, 'q1', t);
  assert.equal(G.focusLeft(s.focus, t + 5 * 6e4), 20 * 6e4);
  G.pauseFocus(s, t + 5 * 6e4); G.resumeFocus(s, t + 15 * 6e4);
  assert.equal(G.focusLeft(s.focus, t + 15 * 6e4), 20 * 6e4);
  G.driftFocus(s, 2 * 6e4);
  assert.equal(G.focusLeft(s.focus, t + 15 * 6e4), 22 * 6e4);
  const ev = G.endFocus(s, t + 25.5 * 6e4);
  assert.equal(ev[0].minutes, 13); assert.equal(ev[0].done, false); assert.equal(s.steps, 13);
  G.startFocus(s, 5, null, t);
  assert.equal(G.endFocus(s, t + 9e6)[0].steps, 10); // never more than was set, plus 5 for finishing
  G.startFocus(s, 5, null, t);
  assert.equal(G.endFocus(s, t + 3e4)[0].minutes, 0);
  assert.equal(s.focus, null);
});

test('reaching the top pays once, and the next mountain starts at the bottom with everything kept', () => {
  const s = fresh(1); s.steps = MOUNTAIN - 5; s.total = 9000;
  const ev = G.complete(s, 'q1', 'full', at(1), never);
  assert.ok(ev.some(e => e.type === 'stop' && e.stop.id === 'summit'));
  assert.equal(s.steps, MOUNTAIN);
  assert.ok(s.own.includes('shell:sunrise'));
  const dew = s.dew;
  assert.ok(G.nextMountain(s));
  assert.equal(s.steps, 0); assert.equal(s.mountain, 2); assert.equal(s.dew, dew); assert.equal(s.total, 9020);
  assert.equal(G.nextMountain(s), false);
});

test('the shop checks the price and never sells gifts', () => {
  const s = fresh(); s.dew = 100;
  assert.equal(G.buy(s, 'hat:party'), false);
  assert.equal(G.buy(s, 'hat:leaf'), false);
  assert.equal(G.wear(s, 'hat:flower'), false);
  assert.ok(G.buy(s, 'hat:flower')); assert.equal(s.dew, 20);
  assert.equal(G.buy(s, 'hat:flower'), false);
  assert.ok(G.wear(s, 'hat:flower')); assert.equal(s.wear.hat, 'flower');
});

test('camp comes after a week and suggests shrinking what did not happen', () => {
  const s = fresh();
  assert.equal(G.campDue(s, '2026-01-07'), false); assert.equal(G.campDue(s, '2026-01-08'), true);
  for (let i = 1; i <= 7; i++) G.complete(s, 'q1', 'full', at(i), never);
  G.complete(s, 'q2', 'full', at(2), never);
  const [a, b] = G.campReport(s, '2026-01-08');
  assert.deepEqual([a.did, a.hint, b.did, b.hint], [7, 'grow', 1, 'shrink']);
  G.finishCamp(s, '  a   note ', at(8));
  assert.equal(s.camps[0].note, 'a note'); assert.equal(G.campDue(s, '2026-01-14'), false);
});

test('a stopped quest leaves the list and keeps its history', () => {
  const s = fresh();
  G.complete(s, 'q1', 'full', at(1), never);
  G.dropQuest(s, 'q1', at(3));
  assert.equal(G.questsOn(s, '2026-01-03').length, 1);
  assert.equal(G.questsOn(s, '2026-01-01').length, 2);
  assert.equal(G.totals(s).quests, 1);
});

test('saves survive a round trip, and junk is refused or cleaned', () => {
  const s = fresh(); G.complete(s, 'q1', 'full', at(1), never);
  assert.deepEqual(G.readSave(JSON.stringify(s), at(2)), s);
  for (const bad of ['', 'nope', '[]', '{}', 'null', '{"v":9,"quests":[],"log":{}}']) assert.equal(G.readSave(bad, at(1)), null);
  const odd = G.readSave({ v: 1, quests: [{ id: 'q7', title: ' x ' }, null, {}], log: {}, dew: -4, steps: 'a', wear: { shell: 'nope' }, own: ['shell:nope'] }, at(1));
  assert.equal(odd.quests.length, 1); assert.equal(odd.seq, 8); assert.equal(odd.dew, 0); assert.equal(odd.steps, 0);
  assert.equal(odd.wear.shell, 'cobalt'); assert.ok(!odd.own.includes('shell:nope'));
});

test('a gift moves the snail and opens stops', () => {
  const s = fresh(); const ev = G.gift(s, 40, at(1));
  assert.equal(s.steps, 40); assert.ok(ev.some(e => e.type === 'stop'));
});

test('the content fits together', () => {
  let last = 0;
  for (const x of STOPS) {
    assert.ok(x.at > last, x.id); last = x.at;
    if (x.item) { assert.ok(ITEMS[x.item], x.item); assert.equal(ITEMS[x.item].gift, x.name); }
    if (x.find) assert.ok(FINDS[x.find]);
    if (x.kind === 'gate') { assert.equal(REGIONS.find(r => 'gate-' + r.id === x.id).at, x.at); x.paths.forEach(p => assert.ok(PATHS[p])); }
  }
  assert.equal(last, MOUNTAIN);
  for (const i of IDEAS) { assert.ok(SIZES[i.size]); assert.ok(i.title.length <= 48 && i.tiny.length <= 48 && i.after.length <= 40); }
});
