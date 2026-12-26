import test from 'node:test';
import assert from 'node:assert/strict';
import { FEARS, MONSTERS, PAIRS, HOUSES, NIGHTS, LONG_NIGHT, CALLS, RESULT } from '../js/content.js';
import { shadow, coverage } from '../js/rules.js';
import { teamsOf } from './sim.mjs';

const ids = MONSTERS.map((m) => m.id), fears = FEARS.map((f) => f.id);
const total = (c) => Object.values(c.need).reduce((a, b) => a + b, 0);
const marks = (text) => [...text.matchAll(/\*([^*]+)\*/g)].map((m) => m[1]);
const NAMES = /\b(dark|crawl|nois|star(e|ing)|huge|big(ger|gest)?\b|afraid|scar|fear|frighten|monster)/i;

test('the watch is complete and has skills from 0 to 5', () => {
  assert.deepEqual(ids, ['gorden', 'remah', 'kipas', 'potret', 'payung', 'bantal', 'laci', 'akar']);
  for (const m of MONSTERS) {
    assert.ok(m.skills.length === 5 && m.skills.every((v) => v >= 0 && v <= 5) && m.pace > 0);
    for (const s of [m.name, m.gloss, m.line, m.trick.name, m.trick.text]) assert.ok(s);
  }
});

test('pairs name two different members, once each', () => {
  const seen = new Set();
  for (const p of PAIRS) {
    assert.ok(ids.includes(p.a) && ids.includes(p.b) && p.a !== p.b && p.text && ['step', 'bicker'].includes(p.kind));
    const k = [p.a, p.b].sort().join(); assert.ok(!seen.has(k), k); seen.add(k);
  }
});

test('fourteen houses', () => {
  assert.deepEqual(HOUSES.map((h) => h.id), Array.from({ length: 14 }, (_, i) => 'h' + (i + 1)));
  assert.ok(HOUSES.every((h) => h.name && h.travel >= 4 && h.travel <= 16));
});

test('every case has needs that make sense for its room', () => {
  assert.ok(CALLS.length >= 60);
  for (const f of [(c) => c.id, (c) => c.kid.name, (c) => c.clue]) assert.equal(new Set(CALLS.map(f)).size, CALLS.length);
  const range = { 1: [4, 9], 2: [8, 14], 3: [13, 19] };
  for (const c of CALLS) {
    const n = Object.values(c.need);
    assert.ok(Object.keys(c.need).every((f) => fears.includes(f)) && n.length >= 1 && n.length <= 4, c.id);
    assert.ok(n.every((v) => Number.isInteger(v) && v >= 1 && v <= 9), c.id);
    assert.ok(total(c) >= range[c.slots][0] && total(c) <= range[c.slots][1], `${c.id} ${total(c)}`);
    assert.ok(c.min >= 1 && c.min <= 7 && c.kid.age >= 4 && c.kid.age <= 10, c.id);
    assert.ok(c.slots < 2 || c.min >= 2, c.id); assert.ok(c.slots < 3 || c.min >= 5, c.id);
  }
  assert.ok(CALLS.filter((c) => c.slots === 3).length >= 8);
});

test('the marked words: one for every need of 2 or more, in the same order, and never the name of the fear', () => {
  for (const c of CALLS) {
    const n = Object.values(c.need), main = n.filter((v) => v >= 2).length, m = marks(c.clue);
    assert.equal(m.length, main, `${c.id}: ${m}`); assert.ok(m.length >= 1 && m.length <= 3, c.id);
    assert.ok(n.slice(0, main).every((v) => v >= 2), `${c.id}: needs of 1 come last`);
    assert.equal(c.clue.split('*').length, main * 2 + 1, c.id);
    assert.ok(!NAMES.test(c.clue), c.clue); assert.ok(c.clue.replaceAll('*', '').length <= 145, `${c.id} is ${c.clue.length} long`);
  }
});

test('twists: two or three answers, each with one marked word that does not name the fear', () => {
  const list = CALLS.filter((c) => c.twist);
  assert.ok(list.length / CALLS.length > 0.25 && list.length / CALLS.length < 0.4);
  for (const c of list) {
    assert.ok(c.min >= 5 && c.twist.text && !c.twist.text.includes('*') && !NAMES.test(c.twist.text), c.id);
    assert.ok(c.twist.options.length === 2 || c.twist.options.length === 3, c.id);
    assert.equal(new Set(c.twist.options.map((o) => o.fear)).size, c.twist.options.length, c.id);
    for (const o of c.twist.options) {
      assert.ok(fears.includes(o.fear) && o.need >= 2 && o.need <= 9, c.id);
      assert.equal(marks(o.label).length, 1, o.label); assert.ok(!NAMES.test(o.label), o.label);
    }
  }
});

test('the copy keeps its voice', () => {
  const all = JSON.stringify([FEARS, MONSTERS, PAIRS, HOUSES, NIGHTS, LONG_NIGHT, CALLS, RESULT]);
  assert.ok(!/[\u2014\u2013!]/.test(all), 'no em-dashes, no exclamation marks'); assert.ok(!all.includes('undefined'));
  assert.ok(!/wail|candle left|half open|jumpy|neighbour/i.test(all), 'nothing left over from the first version');
});

test('one newcomer a night, all eight by night 5, and enough kids for each night', () => {
  assert.equal(NIGHTS.length, 7);
  NIGHTS.forEach((n, i) => {
    assert.ok(n.n === i + 1 && n.title && n.tip && n.length >= 120 && n.length <= 200);
    if (i) {
      assert.deepEqual(n.crew.filter((x) => !NIGHTS[i - 1].crew.includes(x)), n.newcomer ? [n.newcomer] : []);
      assert.ok(n.calls >= NIGHTS[i - 1].calls);
    }
    const pool = CALLS.filter((c) => c.min <= n.n);
    for (const [slots, want] of [[2, n.twos], [3, n.threes]]) assert.ok(pool.filter((c) => c.slots === slots).length >= want, `night ${n.n}`);
    assert.ok(pool.length >= n.calls + 4 && CALLS.filter((c) => c.min === n.n).length >= 8, `night ${n.n}`);
  });
  assert.equal(NIGHTS[4].crew.length, 8);
});

// the crew as it usually is by night n: points went into what each one is good at
function crewOn(n, grown) {
  return NIGHTS[n - 1].crew.map((id) => {
    const skills = MONSTERS.find((m) => m.id === id).skills.slice(), came = NIGHTS.findIndex((x) => x.crew.includes(id)) + 1;
    if (grown) skills[skills.indexOf(Math.max(...skills))] += Math.min([0, 0, 0, 1, 1, 2, 2, 3][n], n - came);
    return { id, skills };
  });
}
const picks = (c, grown) => teamsOf(crewOn(c.min, grown), c.slots).map((t) => coverage(c.need, shadow(t).fingers)).sort((a, b) => b - a);

test('the best pick is good, never perfect, and somebody else will nearly do', () => {
  const off = [], alone = [];
  for (const c of CALLS) {
    const fresh = picks(c, false), usual = picks(c, true);
    assert.ok(fresh[0] <= 0.95, `${c.id} is a sure thing: ${fresh[0]}`);
    if (usual[0] < 0.7 || (c.slots === 1 && usual[0] > 0.95)) off.push(`${c.id} ${usual[0].toFixed(2)}`);
    if (usual[1] < 0.38) alone.push(c.id);
  }
  assert.ok(off.length <= CALLS.length * 0.05, `out of range: ${off}`);
  assert.ok(alone.length <= CALLS.length * 0.2, `nobody else will do: ${alone}`);
});

test('there is a line for every way a visit can end', () => {
  for (const k of ['sleep', 'fail', 'giveup']) assert.ok(RESULT[k].length >= 4, k);
  for (const id of ids) for (const k of ['sleep', 'fail']) assert.ok(RESULT.by[id][k].length, `${id} ${k}`);
  assert.ok(RESULT.fail.every((l) => /boo|six out of ten/i.test(l)));
});
