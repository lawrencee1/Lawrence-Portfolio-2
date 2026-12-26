import test from 'node:test';
import assert from 'node:assert/strict';
import { FEARS, MONSTERS, PAIRS, HOUSES, NIGHTS, LONG_NIGHT, CALLS, RESULT } from '../js/content.js';
import { forecast } from '../js/rules.js';

const ids = MONSTERS.map((m) => m.id), fears = FEARS.map((f) => f.id);

test('the watch is complete and has skills from 0 to 5', () => {
  assert.deepEqual(ids, ['gorden', 'remah', 'kipas', 'potret', 'payung', 'bantal', 'laci', 'akar']);
  for (const m of MONSTERS) {
    assert.equal(m.skills.length, 5);
    assert.ok(m.skills.every((v) => v >= 0 && v <= 5) && m.pace > 0);
    for (const s of [m.name, m.gloss, m.line, m.trick.name, m.trick.text]) assert.ok(s);
  }
});

test('pairs name two different members, once each', () => {
  const seen = new Set();
  for (const p of PAIRS) {
    assert.ok(ids.includes(p.a) && ids.includes(p.b) && p.a !== p.b && p.text);
    assert.ok(['step', 'bicker'].includes(p.kind));
    const k = [p.a, p.b].sort().join(); assert.ok(!seen.has(k), k); seen.add(k);
  }
  assert.ok(PAIRS.some((p) => p.kind === 'step') && PAIRS.some((p) => p.kind === 'bicker'));
});

test('fourteen houses, and next door works both ways', () => {
  assert.deepEqual(HOUSES.map((h) => h.id), Array.from({ length: 14 }, (_, i) => 'h' + (i + 1)));
  for (const h of HOUSES) {
    assert.ok(h.travel >= 4 && h.travel <= 16 && h.next.length);
    for (const n of h.next) assert.ok(HOUSES.find((x) => x.id === n).next.includes(h.id), `${h.id} and ${n}`);
  }
});

test('every case is solvable data: weights of 3, a known nerve, and a night', () => {
  assert.ok(CALLS.length >= 60);
  assert.equal(new Set(CALLS.map((c) => c.id)).size, CALLS.length);
  assert.equal(new Set(CALLS.map((c) => c.kid.name)).size, CALLS.length);
  assert.equal(new Set(CALLS.map((c) => c.clue)).size, CALLS.length);
  for (const c of CALLS) {
    assert.ok(Object.keys(c.fears).every((f) => fears.includes(f)), c.id);
    assert.equal(Object.values(c.fears).reduce((a, b) => a + b, 0), 3, c.id);
    assert.ok([1, 2, 3].includes(c.nerve) && [1, 2].includes(c.slots) && c.min >= 1 && c.min <= 7, c.id);
    assert.ok(c.kid.age >= 4 && c.kid.age <= 10, c.id);
    if (c.twist) {
      assert.ok(c.min >= 5 && c.twist.text && c.twist.options.length >= 2 && c.twist.options.length <= 3, c.id);
      for (const o of c.twist.options) assert.ok(o.label && fears.includes(o.fear) && o.need >= 1 && o.need <= 5, c.id);
    }
  }
  const share = CALLS.filter((c) => c.twist).length / CALLS.length;
  assert.ok(share > 0.25 && share < 0.4, `twists ${share}`);
});

test('a clue never names the fear, and the copy keeps its voice', () => {
  for (const c of CALLS) {
    assert.ok(!/\b(dark|crawl|nois|star(e|ing)|huge|afraid|scar|fear|frighten|monster)/i.test(c.clue), c.clue);
    assert.ok(c.clue.length <= 130, `${c.id} is ${c.clue.length} long`);
  }
  const all = JSON.stringify([FEARS, MONSTERS, PAIRS, HOUSES, NIGHTS, LONG_NIGHT, CALLS, RESULT]);
  assert.ok(!/[\u2014\u2013!]/.test(all), 'no em-dashes, no exclamation marks');
  assert.ok(!all.includes('undefined'));
});

test('one newcomer a night, all eight by night 5, and enough kids for each night', () => {
  assert.equal(NIGHTS.length, 7);
  NIGHTS.forEach((n, i) => {
    assert.equal(n.n, i + 1); assert.ok(n.title && n.tip);
    if (i) {
      const fresh = n.crew.filter((x) => !NIGHTS[i - 1].crew.includes(x));
      assert.deepEqual(fresh, n.newcomer ? [n.newcomer] : []);
      assert.ok(n.calls >= NIGHTS[i - 1].calls);
    }
    const pool = CALLS.filter((c) => c.min <= n.n);
    assert.ok(pool.length >= n.calls + 4, `night ${n.n}`);
    assert.ok(CALLS.filter((c) => c.min === n.n).length >= 6, `new kids on night ${n.n}`);
    assert.ok(n.length >= (i < 2 ? 110 : 150) && n.length <= 200); // the first two are short, so nobody sits waiting
  });
  assert.equal(NIGHTS[0].hidden, 0); assert.equal(NIGHTS[0].twos + NIGHTS[0].twists, 0);
  assert.equal(NIGHTS[4].crew.length, 8);
});

test('nearly every case has two reasonable answers and somebody tempting who is wrong', () => {
  const lonely = [], easy = [];
  for (const c of CALLS) {
    const crew = NIGHTS[c.min - 1].crew.map((id) => ({ ...MONSTERS.find((m) => m.id === id), burnt: 0 }));
    const teams = crew.map((m) => [m]);
    if (c.slots === 2) crew.forEach((a, i) => crew.slice(i + 1).forEach((b) => teams.push([a, b])));
    const odds = teams.flatMap((team) => (team.some((m) => m.id === 'payung') ? [false, true] : [false])
      .map((half) => ({ team, half, f: forecast({ call: c, team, half }) })));
    if (odds.filter((o) => o.f.chance.sleep >= 0.4).length < 2) lonely.push(c.id);
    const tempting = odds.some((o) => !o.half && o.f.chance.sleep < 0.36
      && o.team.some((m) => fears.some((f, i) => c.fears[f] && m.skills[i] >= 2)));
    if (!tempting) easy.push(c.id);
  }
  assert.ok(lonely.length <= CALLS.length * 0.12, `one answer only: ${lonely}`);
  assert.ok(easy.length <= CALLS.length * 0.08, `nobody tempting: ${easy}`);
});

test('there is a line for every way a visit can end', () => {
  for (const k of ['sleep', 'giggle', 'wail', 'muffled', 'soft', 'giveup', 'woken']) assert.ok(RESULT[k].length >= 2, k);
  for (const id of ids) for (const k of ['sleep', 'giggle', 'wail']) assert.ok(RESULT.by[id][k].length, `${id} ${k}`);
});
