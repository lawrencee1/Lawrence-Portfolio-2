import test from 'node:test';
import assert from 'node:assert/strict';
import { createNight, teamShape, overlap, inside, corner, bondKey, bondOf, useCalls, TUNE } from '../js/rules.js';
import { WATCH, NIGHTS, HOUSES, FRIENDS, RIVALS } from '../js/crew.js';
import { book, call, member, start, until, at, who, solo, rng, IDS } from './fixtures.mjs';

const near = (a, b, by = 0.02) => assert.ok(Math.abs(a - b) <= by, `${a} is not about ${b}`);
const EASY = [1, 1, 1, 1, 1], NEVER = [10, 10, 10, 10, 10];
const LOST = { limit: { ability: 'might', max: -1, text: '' } }; // goes wrong whoever comes
const everybody = (more = {}) => WATCH.map((m) => member(m.id, more[m.id]));
const jobs = (n, more = {}) => Array.from({ length: n }, (_, i) => call(`c${i}`, { house: `h${i + 1}`, wait: 200, ...more }));

// ---- the chart ----
test('share is the area of the overlap over the area of the need', () => {
  const r = rng(11);
  for (let k = 0; k < 6; k++) {
    const team = [0, 0, 0, 0, 0].map(() => Math.floor(r() * 11)), need = [0, 0, 0, 0, 0].map(() => 1 + Math.floor(r() * 10));
    let all = 0, both = 0;
    for (let i = 0; i < 60000; i++) { const p = { x: r() * 2 - 1, y: r() * 2 - 1 }; if (inside(need, p)) { all++; both += inside(team, p); } }
    near(overlap(team, need).share, both / all);
  }
  assert.equal(overlap([5, 5, 5, 5, 5], [5, 5, 5, 5, 5]).share, 1); assert.equal(overlap([9, 9, 9, 9, 9], [3, 7, 1, 2, 4]).share, 1);
  near(overlap([5, 5, 5, 5, 5], NEVER).share, 0.25, 1e-9);
  assert.equal(overlap([0, 0, 0, 0, 0], [3, 3, 3, 3, 3]).share, 0);
});
test('neighbouring abilities help each other, far ones do not', () => {
  assert.ok(overlap([8, 8, 1, 1, 1], [8, 8, 2, 2, 2]).share > overlap([8, 1, 8, 1, 1], [8, 8, 2, 2, 2]).share);
});
test('the first corner is straight up and the rest go clockwise', () => {
  near(corner(0).x, 0, 1e-9); near(corner(0).y, -1, 1e-9); assert.ok(corner(1).x > 0.9 && corner(4).x < -0.9 && corner(2).y > 0);
});

// ---- teams and powers ----
test('a team is everybody added up, and never more than 10', () => {
  const t = teamShape([member('laci'), member('akar'), member('gorden')], { slots: 3 });
  assert.deepEqual(t.shape, [10, 9, 3, 5, 6]); assert.deepEqual(t.parts.map((p) => p.id), ['laci', 'akar', 'gorden']);
  assert.deepEqual(teamShape([], { slots: 2 }).shape, [0, 0, 0, 0, 0]);
});
test('Remah is many when a place is empty', () => {
  assert.deepEqual(teamShape([member('remah')], { slots: 2 }).shape, start('remah').map((v) => v + 1));
  assert.deepEqual(teamShape([member('remah')], { slots: 1 }).shape, start('remah'));
  assert.deepEqual(teamShape([member('remah')], { empty: 1 }).shape, start('remah').map((v) => v + 1));
  assert.deepEqual(teamShape([member('remah', { power1: false })], { slots: 2 }).shape, start('remah'), 'not before its second night');
});
test('Gorden is stronger beside somebody hurt, once taught', () => {
  const two = (more) => teamShape([member('gorden', more), member('kipas', { hurt: true })], { slots: 2 }).shape[0];
  assert.equal(two({ power2: true }), two({}) + 2);
  assert.equal(teamShape([member('gorden', { power2: true, hurt: true })], { slots: 1 }).shape[0], 2, 'somebody else, not itself');
});
test('Payung is shut alone and open in company, and once taught it is what was asked', () => {
  const p = (more) => member('payung', more), open = WATCH.find((m) => m.id === 'payung').open, sum = (a, b) => a.map((v, i) => v + b[i]);
  assert.deepEqual(teamShape([p()], { slots: 2 }).shape, start('payung'));
  assert.deepEqual(teamShape([p(), member('bantal')], { slots: 2 }).shape, sum(open, start('bantal')));
  assert.deepEqual(teamShape([p(), member('bantal')], { slots: 2, open: false }).shape, sum(open, start('bantal')), 'only when taught');
  assert.deepEqual(teamShape([p({ power2: true }), member('bantal')], { slots: 2, open: false }).shape, sum(start('payung'), start('bantal')));
  assert.deepEqual(teamShape([p({ power2: true })], { slots: 1, open: true }).shape, open);
  assert.deepEqual(teamShape([p({ power1: false }), member('bantal')], { slots: 2 }).shape, sum(start('payung'), start('bantal')));
  const night = createNight({ n: 2, calls: jobs(2, { slots: 2, work: 30 }), seed: 1 }); until(night, () => night.calls.length === 2);
  assert.equal(who(night, 'payung').open, false); assert.deepEqual(night.preview('c0', ['payung', 'bantal']).shape, sum(open, start('bantal')));
  const id = night.calls[0].id; night.send(id, ['payung', 'bantal']);
  assert.equal(who(night, 'payung').open, true); assert.deepEqual(who(night, 'payung').stats, open); assert.deepEqual(night.preview(id, ['payung', 'bantal']).shape, sum(open, start('bantal')));
  until(night, () => at(night, id).status === 'ready'); night.open(id); until(night, () => !who(night, 'payung').place);
  assert.equal(who(night, 'payung').open, false); assert.deepEqual(who(night, 'payung').base, start('payung'));
});
test('Potret adds 2 for the team in a choice, once taught, and only there', () => {
  const c = call('a', { slots: 1, choice: { text: '', options: [{ label: 'Work it out', ability: 'comfort', need: 3, ok: '', bad: '' }] } });
  assert.equal(solo([c]).do('a', ['potret']).outcome, 'bad');
  const r = solo([c], { crew: everybody({ potret: { power2: true } }) }).do('a', ['potret']);
  assert.equal(r.outcome, 'ok'); assert.deepEqual([r.byChoice.need, r.byChoice.had, r.byChoice.ability, r.byChoice.who], [3, 3, 'comfort', null]);
  assert.deepEqual(r.shape, start('potret'));
});
test('Potret shows one exact need on every slip, only from the bench and from its second night', () => {
  const night = createNight({ n: 3, calls: jobs(3, { need: [1, 7, 6, 2, 5] }), seed: 3, ask: 1 }); until(night, () => night.calls.length === 3);
  for (const c of night.calls) { const i = IDS.indexOf(c.peek.ability); assert.equal(c.peek.amount, c.call.need[i]); assert.ok(c.peek.amount >= 5); }
  const [a, b] = night.calls, was = b.peek; night.send(a.id, ['potret']); assert.equal(b.peek, null); assert.equal(a.peek, null);
  until(night, () => a.status === 'ready'); night.open(a.id); until(night, () => who(night, 'potret').state === 'resting'); assert.equal(b.peek, null, 'not while it rests');
  until(night, () => who(night, 'potret').state === 'bench'); assert.deepEqual(b.peek, was);
  const early = createNight({ n: 2, calls: jobs(1), seed: 3 }); until(early, () => early.calls.length); assert.equal(early.calls[0].peek, null);
});
test('Gorden takes the fall: only Gorden is hurt', () => {
  const r = solo([call('a', { slots: 3, ...LOST })], { fair: true, seed: 5 }).do('a', ['bantal', 'gorden', 'remah']);
  assert.equal(r.outcome, 'bad'); assert.deepEqual(r.hurt, ['gorden']); assert.deepEqual(r.down, []);
  const first = solo([call('a', { slots: 2, ...LOST })], { n: 1, fair: true, seed: 5 }).do('a', ['bantal', 'gorden']);
  assert.deepEqual(first.hurt.sort(), ['bantal', 'gorden'], 'not on its first night');
});
test('Kipas may go again without its rest, and is down at once if that goes wrong', () => {
  const list = [call('a', { need: EASY, wait: 200 }), call('b', { ...LOST, house: 'h2', wait: 200 })], night = solo(list, { fair: true });
  night.do('a', ['kipas']); until(night, () => who(night, 'kipas').state === 'resting');
  assert.equal(who(night, 'kipas').free, true); assert.equal(who(night, 'kipas').skips, true); assert.match(night.preview('b', ['kipas']).notes.join(), /not rested/);
  const r = night.do('b', ['kipas']); assert.equal(r.outcome, 'bad'); assert.deepEqual([r.hurt, r.down], [[], ['kipas']]); assert.equal(who(night, 'kipas').state, 'down');
  const calm = solo(list, { fair: true }); calm.do('a', ['kipas']); until(calm, () => who(calm, 'kipas').state === 'bench');
  assert.deepEqual(calm.do('b', ['kipas']).hurt, ['kipas'], 'rested, it is only hurt');
  const other = solo(list, { fair: true }); other.do('a', ['remah']); until(other, () => who(other, 'remah').state === 'resting'); assert.match(other.canSend('b', ['remah']).why, /resting/);
  const first = solo(list, { n: 1 }); first.do('a', ['kipas']); until(first, () => who(first, 'kipas').state === 'resting'); assert.equal(who(first, 'kipas').free, false);
});
test('Bantal mends somebody hurt when the job works, and taught, its own first hurt does not count', () => {
  const list = [call('a', { ...LOST, slots: 2, wait: 300 }), call('b', { need: EASY, slots: 2, house: 'h2', wait: 300 }), call('c', { ...LOST, house: 'h3', wait: 300 })];
  const night = solo(list, { fair: true }); assert.deepEqual(night.do('a', ['remah']).hurt, ['remah']);
  const r = night.do('b', ['remah', 'bantal']); assert.deepEqual(r.mended, ['remah']); assert.equal(who(night, 'remah').hurt, false);
  const soft = solo(list, { fair: true, crew: everybody({ bantal: { power2: true } }) });
  assert.deepEqual(soft.do('a', ['bantal']).hurt, []); assert.equal(who(soft, 'bantal').hurt, false); assert.deepEqual(soft.do('c', ['bantal']).hurt, ['bantal']);
});
test('Laci holds it shut: one more try of 25 seconds, once a night, and only the end counts', () => {
  const list = [call('a', { ...LOST, slots: 2, wait: 300 }), call('b', { ...LOST, house: 'h2', wait: 300 })], night = solo(list, { n: 4, fair: true });
  const r = night.do('a', ['laci', 'akar']), c = at(night, 'a'); assert.equal(r.outcome, 'bad'); assert.equal(r.retry, true); assert.deepEqual(r.hurt.sort(), ['akar', 'laci']); assert.deepEqual(r.xp, []);
  assert.deepEqual([c.status, c.leftSeconds, c.left01, c.outcome, c.team.length], ['waiting', 25, 1, null, 0]); assert.deepEqual(night.review().wrong, []); assert.equal(night.log.length, 0);
  const again = night.do('a', ['remah']); assert.equal(again.retry, false); assert.deepEqual(night.review().wrong, ['a']); assert.deepEqual(night.log, [['a', 'bad']]);
  assert.equal(night.do('b', ['laci']).retry, false, 'only once');
  const lost = solo(list, { n: 4, fair: true }); lost.do('a', ['laci']); until(lost, () => at(lost, 'a').status === 'missed', 26); assert.deepEqual(lost.review().missed, ['a']);
  assert.equal(solo(list, { n: 3, fair: true }).do('a', ['laci']).retry, false, 'not on its first night');
});
test('Akar takes root: +1 might and nerve per 40 seconds on the bench, up to 3, used up by the next job', () => {
  const night = solo([call('a', { need: EASY, wait: 900 }), call('b', { need: EASY, house: 'h2', wait: 900 })], { n: 4 }), akar = who(night, 'akar');
  night.step(39); assert.deepEqual(akar.stats, start('akar')); night.step(1.5); assert.deepEqual(akar.stats, [5, 4, 1, 1, 2]); assert.deepEqual(akar.base, start('akar'));
  night.step(200); assert.deepEqual(akar.stats, [7, 6, 1, 1, 2]); assert.deepEqual(night.preview('a', ['akar']).shape, [7, 6, 1, 1, 2]);
  assert.deepEqual(night.do('a', ['akar']).shape, [7, 6, 1, 1, 2]); assert.deepEqual(akar.stats, start('akar'));
  until(night, () => akar.state === 'resting'); assert.equal(akar.free, false, 'it rests like the others'); assert.deepEqual(night.do('b', ['akar']).shape, start('akar'));
  const first = createNight({ n: 3, calls: jobs(1), seed: 1 }); first.step(100); assert.deepEqual(who(first, 'akar').stats, start('akar'));
});
test('the taught powers of Remah, Kipas, Akar and Laci', () => {
  const list = [call('a', { need: EASY, house: 'h14', wait: 300 }), call('b', { ...LOST, house: 'h2', wait: 300 })];
  const home = (id, crew) => { const n = solo(list, { n: 4, crew }); n.do('a', [id]); const from = n.t; until(n, () => !who(n, id).place); const back = n.t - from; until(n, () => who(n, id).state === 'bench'); return [back, n.t - from - back]; };
  near(home('remah', everybody({ remah: { power2: true } }))[0], home('remah', everybody())[0] / 2, 0.2);
  near(home('kipas', everybody())[1], TUNE.rest, 0.2); near(home('kipas', everybody({ kipas: { power2: true } }))[1], TUNE.rest / 2, 0.2);
  for (const power2 of [true, false]) {
    const n = solo(list, { n: 4, fair: true, crew: everybody({ akar: { power2 } }) }); n.do('b', ['akar']); until(n, () => !who(n, 'akar').place); n.step(89); assert.equal(who(n, 'akar').hurt, true); n.step(2); assert.equal(who(n, 'akar').hurt, !power2);
  }
  assert.equal(createNight({ n: 4, crew: everybody({ laci: { power2: true } }) }).items.bandage, 2); assert.equal(createNight({ n: 4, crew: everybody({ laci: { power2: true, still: true } }) }).items.bandage, 1);
});

// ---- bonds ----
test('friends start in step, rivals need 5 jobs, and the best pair adds 5, 10 or 15 points', () => {
  for (const [a, b] of FRIENDS) assert.equal(bondOf(a, b, {}).level, 1);
  for (const [a, b] of RIVALS) { assert.equal(bondOf(a, b, { [bondKey(a, b)]: 4 }).level, 0); assert.equal(bondOf(b, a, { [bondKey(a, b)]: 5 }).level, 1); }
  const team = [member('gorden'), member('kipas')], pair = (k) => teamShape(team, { slots: 2, bonds: { 'gorden+kipas': k } }).pair;
  assert.deepEqual([pair(0), pair(3), pair(6)].map((p) => [p.level, p.points]), [[1, 5], [2, 10], [3, 15]]); assert.equal(bondKey('kipas', 'gorden'), 'gorden+kipas');
  const need = [6, 7, 7, 5, 5]; near(solo([call('a', { slots: 2, need })]).do('a', ['gorden', 'kipas']).chance, overlap([5, 5, 5, 3, 4], need).share + 0.05, 1e-9);
});
test('rivals let each other down 40% of the time until 2 jobs have worked, and the weaker one does not count', () => {
  const c = call('a', { slots: 2, need: [5, 8, 5, 6, 3] }), crew = everybody({ gorden: { stats: [2, 6, 1, 2, 2] } });
  const seen = []; for (let seed = 0; seed < 400; seed++) seen.push(solo([c], { seed, crew }).do('a', seed % 2 ? ['gorden', 'payung'] : ['payung', 'gorden']));
  const down = seen.filter((r) => r.letDown); near(down.length / 400, 0.4, 0.07);
  for (const r of down) { assert.deepEqual(r.letDown, ['payung', 'gorden']); assert.deepEqual(r.shape, [2, 6, 1, 2, 2]); near(r.chance, overlap(r.shape, c.need).share, 1e-9); }
  assert.deepEqual(seen.find((r) => !r.letDown).shape, [6, 10, 2, 3, 3]);
  for (let seed = 0; seed < 60; seed++) assert.equal(solo([c], { seed, bonds: { 'gorden+payung': 2 } }).do('a', ['gorden', 'payung']).letDown, null);
  for (let seed = 0; seed < 60; seed++) assert.equal(solo([c], { seed }).do('a', ['gorden', 'kipas']).letDown, null, 'friends never do');
  assert.deepEqual(teamShape([member('gorden'), member('payung')], { slots: 2 }).rivals, [['gorden', 'payung']]); assert.deepEqual(teamShape([member('gorden'), member('payung')], { slots: 2, bonds: { 'gorden+payung': 2 } }).rivals, []);
});
test('every job that works adds one to every pair in the team, and a failure adds nothing', () => {
  const night = solo([call('a', { need: EASY, slots: 3, wait: 300 }), call('b', { ...LOST, slots: 2, house: 'h2', wait: 300 })], { fair: true, bonds: { 'gorden+kipas': 2, 'gorden+payung': 4 } });
  const r = night.do('a', ['gorden', 'kipas', 'payung']);
  assert.deepEqual(night.bonds, { 'gorden+kipas': 3, 'gorden+payung': 5, 'kipas+payung': 1 });
  const of = (a, b) => { const x = r.bond.find((y) => bondKey(...y.ids) === bondKey(a, b)); return [x.level, x.up, x.became]; };
  assert.deepEqual(of('gorden', 'kipas'), [2, true, false]); assert.deepEqual(of('gorden', 'payung'), [1, true, true]); assert.deepEqual(of('kipas', 'payung'), [0, false, false]);
  assert.deepEqual(night.do('b', ['gorden', 'kipas']).bond, []); assert.equal(night.bonds['gorden+kipas'], 3);
});

// ---- the odds ----
test('from 76% it simply works, until that has saved the player three times', () => {
  const need = [2, 5, 1, 2, 2], share = overlap(start('gorden'), need).share; assert.ok(share > 0.76 && share < 0.9, share);
  let lost = 0;
  for (let seed = 0; seed < 60; seed++) {
    const night = solo(jobs(14, { need, wait: 3000 }), { n: 7, seed });
    for (let i = 0; i < 14 && !who(night, 'gorden').hurt; i++) { const r = night.do(`c${i}`, ['gorden']); near(r.chance, share, 1e-9); if (r.outcome === 'bad') { lost++; assert.equal(night.saved, 3); } }
  }
  assert.ok(lost > 2, `after three, the true odds: ${lost}`);
  let plain = 0; for (let seed = 0; seed < 300; seed++) plain += solo([call('a', { need })], { seed, fair: true }).do('a', ['gorden']).outcome === 'ok'; near(plain / 300, share, 0.07);
});
test('a small chance is never under 15%, no overlap is no chance, and in between the number is true', () => {
  const rate = (need, id, runs = 700) => { let k = 0, r; for (let seed = 0; seed < runs; seed++) { r = solo([call('a', { need, choice: undefined })], { seed }).do('a', [id]); k += r.outcome === 'ok'; } return [k / runs, r.chance]; };
  const [low, told] = rate([9, 9, 9, 9, 9], 'gorden'); assert.ok(told > 0.01 && told < 0.12); near(low, 0.15, 0.045);
  const [mid, half] = rate([3, 5, 4, 3, 3], 'gorden'); assert.ok(half > 0.3 && half < 0.75, half); near(mid, half, 0.06);
  const zero = createNight({ n: 2, calls: [call('a', { need: [3, 3, 3, 3, 3] })], crew: [member('gorden', { stats: [0, 0, 0, 0, 0] })] }); until(zero, () => zero.calls.length); zero.send('a', ['gorden']); until(zero, () => zero.calls[0].status === 'ready'); const r = zero.open('a'); assert.deepEqual([r.chance, r.outcome], [0, 'bad']);
});
test('the firefly stops in the need, over the team when it worked and beside it when it did not', () => {
  for (let seed = 0; seed < 300; seed++) {
    const r = solo([call('a', { need: [3, 6, 4, 3, 3] })], { seed }).do('a', ['gorden']);
    assert.ok(inside(r.need, { x: r.spot.x * 0.999, y: r.spot.y * 0.999 })); assert.equal(inside(r.shape, r.spot), r.outcome === 'ok');
  }
});
test('it says where the team fell short, two at the most, the biggest first', () => {
  assert.deepEqual(solo([call('a', { need: [4, 9, 1, 3, 3] })]).do('a', ['gorden']).gap, [{ ability: 'nerve', need: 9, had: 4 }, { ability: 'might', need: 4, had: 2 }]);
  assert.deepEqual(solo([call('a', { need: EASY })]).do('a', ['gorden']).gap, []);
});
test('a limit goes wrong at once when the team is above it', () => {
  const c = call('a', { need: EASY, slots: 2, work: 20, limit: { ability: 'might', max: 4, text: '' } }), night = solo([c]);
  until(night, () => at(night, 'a')); night.send('a', ['gorden', 'kipas']); const ev = until(night, () => at(night, 'a').status === 'ready');
  assert.deepEqual(ev.map((e) => [e.type, e.by]), [['arrive', undefined], ['ready', 'limit']]);
  const r = night.open('a'); assert.equal(r.outcome, 'bad'); assert.deepEqual(r.limit, { ability: 'might', max: 4, had: 5 }); assert.deepEqual(r.hurt, ['gorden']);
  const fine = solo([c]).do('a', ['gorden', 'bantal']); assert.equal(fine.limit, null); assert.equal(fine.outcome, 'ok');
});
test('a mark is double experience, and experience is the need over 4', () => {
  const c = (min) => call('a', { need: [1, 4, 1, 1, 2], mark: { ability: 'nerve', min, text: '' } }), xp = (min) => solo([c(min)], { seed: 2 }).do('a', ['gorden']).xp[0];
  assert.deepEqual(xp(4), { id: 'gorden', gained: 4, double: true, rank: 1, up: false }); assert.deepEqual(xp(5), { id: 'gorden', gained: 2, double: false, rank: 1, up: false });
});
test('something comes up halfway, and there is no luck in it', () => {
  const c = call('a', { slots: 2, need: NEVER, choice: { text: '', options: [{ label: 'Hold it', ability: 'nerve', need: 6 }, { label: 'Catch it', ability: 'speed', need: 6 }, { label: 'Let Bantal', who: 'bantal' }, { label: 'Let Laci', who: 'laci' }] } });
  for (let seed = 0; seed < 25; seed++) {
    const run = (option, ids = ['gorden', 'bantal']) => solo([c], { seed }).do('a', ids, { option });
    assert.equal(run(0).outcome, 'ok'); assert.equal(run(1).outcome, 'bad'); const r = run(2); assert.equal(r.outcome, 'ok'); assert.equal(r.byChoice.who, 'bantal'); assert.equal(r.xp[0].gained, 13);
    assert.deepEqual(run(1).hurt, ['gorden']);
  }
  for (const [ids, more, hurt, down] of [[['kipas', 'bantal'], {}, ['bantal'], []], [['gorden', 'bantal'], {}, ['gorden'], []], [['kipas', 'bantal'], { bantal: { power2: true } }, [], []]]) {
    const n = solo([c, { ...c, id: 'b', house: 'h2', wait: 300 }], { crew: everybody(more) }); until(n, () => at(n, 'a')); n.send('a', ids); until(n, () => at(n, 'a').status === 'choice');
    const o = n.choices('a').find((x) => x.who), pays = hurt[0] || 'bantal'; assert.deepEqual([o.cost, o.pays], [hurt.length ? 'hurt' : null, pays]); n.choose('a', 2); until(n, () => at(n, 'a').status === 'ready');
    const r = n.open('a'); assert.deepEqual([r.outcome, r.hurt, r.down, r.mended], ['ok', hurt, down, []], 'it works, and it costs'); assert.equal(who(n, pays).hurt, !!hurt.length); assert.equal(r.bond.length, 1);
    if (!hurt.length) continue; // and a second time it is down
    until(n, () => ids.every((id) => who(n, id).free)); n.send('b', ids); until(n, () => at(n, 'b').status === 'choice'); assert.equal(n.choices('b').find((x) => x.who).cost, 'down'); n.choose('b', 2); until(n, () => at(n, 'b').status === 'ready'); assert.deepEqual(n.open('b').down, [pays]);
  }
  const night = solo([c]); until(night, () => at(night, 'a')); night.send('a', ['gorden', 'bantal']); const ev = until(night, () => at(night, 'a').status === 'choice'); assert.equal(ev.at(-1).type, 'choice'); near(at(night, 'a').work01, 0.5, 0.02);
  assert.deepEqual(night.choices('a').map((o) => [o.index, o.who]), [[0, null], [1, null], [2, 'bantal']]); assert.ok(!('need' in night.choices('a')[0]));
  assert.equal(night.choose('a', 3).ok, false, 'Laci is not there'); night.step(30); assert.equal(at(night, 'a').status, 'choice', 'it waits'); assert.equal(night.choose('a', 0).ok, true); assert.equal(night.choose('a', 1).ok, false);
});

// ---- what it costs ----
test('there and back: out, working, back, resting, bench, and a faster team is there sooner', () => {
  const night = solo([call('a', { need: EASY, house: 'h14', wait: 200, work: 10, slots: 2 }), call('z', { need: [9, 9, 9, 9, 9], wait: 300 })]), m = who(night, 'remah'), seen = [];
  until(night, () => at(night, 'a')); const from = night.t; night.send('a', ['remah']);
  const events = []; let there = 0; until(night, () => { if (seen.at(-1) !== m.state) seen.push(m.state); if (m.state === 'working' && !there) there = night.t; if (at(night, 'a').status === 'ready') night.open('a'); return m.state === 'bench'; });
  assert.deepEqual(seen, ['out', 'working', 'back', 'resting', 'bench']); near(there - from, HOUSES[13].travel * 10 / 11, 0.3, 'a place is empty: speed 5');
  const slow = solo([call('a', { need: EASY, house: 'h14', wait: 200, slots: 2 })]); until(slow, () => at(slow, 'a')); const t = slow.t; slow.send('a', ['remah', 'gorden']); until(slow, () => at(slow, 'a').status === 'working'); near(slow.t - t, HOUSES[13].travel * 10 / 7, 0.3);
  assert.equal(events.length, 0);
});
test('hurt is -1 in everything, hurt again is down for the night', () => {
  const night = solo(jobs(3, { ...LOST, wait: 300 }), { fair: true }), m = who(night, 'remah');
  assert.deepEqual(night.do('c0', ['remah']).hurt, ['remah']); assert.deepEqual(m.stats, [0, 1, 3, 2, 0]); assert.deepEqual(m.base, start('remah'));
  const r = night.do('c1', ['remah']); assert.deepEqual([r.hurt, r.down], [[], ['remah']]); assert.deepEqual([m.state, m.free, m.place], ['down', false, null]); assert.match(night.canSend('c2', ['remah']).why, /down/); assert.deepEqual(night.review().out, { remah: 1 });
});
test('a bandage from night 3 and a bell from night 5, one each', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 7].map((n) => createNight({ n, calls: [] }).items).map((i) => [i.bandage, i.bell]), [[0, 0], [0, 0], [1, 0], [1, 0], [1, 1], [1, 1]]);
  const night = solo(jobs(5, { ...LOST, wait: 900 }), { n: 5, fair: true });
  night.do('c0', ['remah']); assert.equal(night.bandage('remah').ok, false, 'still out'); until(night, () => who(night, 'remah').state === 'bench'); assert.equal(night.bandage('gorden').ok, false);
  assert.equal(night.bandage('remah').ok, true); assert.deepEqual(who(night, 'remah').stats, start('remah')); night.do('c1', ['remah']); until(night, () => who(night, 'remah').state === 'bench'); assert.equal(night.bandage('remah').ok, false, 'used up');
  night.do('c2', ['remah']); assert.equal(night.bandage('remah').ok, false); assert.equal(night.bell('kipas').ok, false); assert.equal(night.bell('remah').ok, true); assert.deepEqual([who(night, 'remah').state, who(night, 'remah').hurt], ['bench', true]);
  night.do('c3', ['remah']); assert.equal(who(night, 'remah').state, 'down'); assert.equal(night.bell('remah').ok, false); assert.deepEqual(night.review().out, { remah: 2 });
});
test('ranks take 6 + 4n, each gives a point, and points can be used at once', () => {
  const night = solo(jobs(3, { need: [8, 8, 8, 8, 8], slots: 4, wait: 300, mark: { ability: 'might', min: 0, text: '' }, choice: { text: '', options: [{ label: '', who: 'gorden' }] } })), m = who(night, 'gorden');
  assert.equal(m.xpNext, 10); assert.equal(night.train('gorden', 'might').ok, false); const r = night.do('c0', ['gorden']); assert.deepEqual(r.xp, [{ id: 'gorden', gained: 20, double: true, rank: 2, up: true }]); assert.deepEqual([m.rank, m.xp, m.xpNext, m.points], [2, 10, 14, 1]);
  assert.equal(night.train('gorden', 'magic').ok, false); assert.equal(night.train('gorden', 'might').ok, true); assert.equal(m.points, 0); assert.deepEqual(m.trained, [3, 4, 1, 2, 2]);
  night.do('c1', ['gorden']); assert.deepEqual([m.rank, m.xp], [3, 16]);
  const full = createNight({ n: 2, calls: [], crew: [member('gorden', { points: 1, stats: [10, 4, 1, 2, 2] }), member('payung', { points: 9, stats: [6, 1, 4, 4, 1] })] }); assert.equal(full.train('gorden', 'might').ok, false); assert.equal(who(full, 'gorden').points, 1);
  assert.equal(full.train('payung', 'might').ok, true); assert.equal(full.train('payung', 'might').ok, false, 'open it is at 10 already'); assert.equal(full.train('payung', 'speed').ok, true);
});
test('nobody sent in time is missed, and it counts', () => {
  const night = createNight({ n: 1, calls: jobs(2, { wait: 25 }), seed: 1 }), ev = until(night, () => night.over); assert.equal(ev.filter((e) => e.type === 'missed').length, 2); assert.equal(ev.at(-1).type, 'over');
  assert.equal(night.review().missed.length, 2); assert.equal(night.review().grade, 'E'); assert.equal(night.calls[0].outcome, null); assert.match(night.canSend('c0', ['gorden']).why, /over/);
  const mid = createNight({ n: 1, calls: jobs(2, { wait: 25 }), seed: 1 }); until(mid, () => mid.calls.some((c) => c.status === 'missed')); assert.match(mid.canSend(mid.calls[0].id, ['gorden']).why, /stopped/);
});
test('the friend of the one let go refuses until somebody else has been sent, and never goes with a rival again', () => {
  const crew = everybody({ laci: { still: true } }), refuse = { who: 'potret', night: 4 }, night = solo(jobs(4, { slots: 2, need: EASY, wait: 300 }), { n: 4, crew, refuse });
  until(night, () => night.calls.length === 4); assert.equal(night.canSend('c0', ['potret']).ok, false); const ev = night.send('c0', ['potret', 'gorden']); assert.deepEqual(ev.map((e) => [e.type, e.by]), [['refuse', 'potret']]); assert.equal(at(night, 'c0').status, 'waiting');
  night.do('c0', ['gorden']); assert.equal(night.canSend('c1', ['potret']).ok, true); assert.match(night.canSend('c1', ['potret', 'kipas']).why, /any more/); assert.equal(night.canSend('c1', ['potret', 'bantal']).ok, true);
  const later = solo(jobs(2, { slots: 2, wait: 300 }), { n: 6, crew, refuse }); until(later, () => later.calls.length === 2); assert.equal(later.canSend('c0', ['potret']).ok, true); assert.equal(later.canSend('c0', ['potret', 'kipas']).ok, false); assert.equal(later.canSend('c0', ['laci']).ok, false);
  assert.deepEqual([who(later, 'laci').state, who(later, 'laci').free], ['still', false]);
  const friends = createNight({ n: 6, crew, refuse, calls: jobs(1, { slots: 2 }), bonds: { 'kipas+potret': 5 } }); until(friends, () => friends.calls.length); assert.equal(friends.canSend('c0', ['potret', 'kipas']).ok, true, 'unless they get on by now');
});
test('canSend says why, in words', () => {
  const night = createNight({ n: 1, calls: jobs(2), seed: 1 }); until(night, () => night.calls.length === 2);
  for (const [ids, why] of [[[], /Pick/], [['gorden', 'kipas'], /room for one/], [['laci'], /not on the watch tonight/], [['zzz'], /Nobody by that name/]]) { const r = night.canSend('c0', ids); assert.equal(r.ok, false); assert.match(r.why, why); }
  assert.match(night.canSend('nope', ['gorden']).why, /Nobody is calling/); assert.deepEqual(night.send('c0', []), []); assert.equal(night.open('c0'), null);
  night.send('c0', ['gorden']); assert.match(night.canSend('c0', ['kipas']).why, /already on it/); assert.match(night.canSend('c1', ['gorden']).why, /still out/);
});
test('a night is graded A to E, names who did best, and only A and B give the extra point', () => {
  const night = solo(jobs(4, { need: EASY, wait: 300 })); for (let i = 0; i < 4; i++) night.do(`c${i}`, [i < 3 ? 'gorden' : 'remah']);
  const r = night.review(); assert.deepEqual([r.grade, r.best, r.bonus, r.worked.length], ['A', 'gorden', true, 4]);
  const grade = (ok, all) => { const n = solo(jobs(all, { need: EASY, wait: 600 })); until(n, () => n.calls.length === all); for (let i = 0; i < ok; i++) n.do(`c${i}`, ['gorden']); until(n, () => n.over, 900); return n.review(); };
  assert.deepEqual([grade(3, 4), grade(3, 5), grade(2, 4), grade(1, 4)].map((x) => x.grade + x.bonus), ['Btrue', 'Cfalse', 'Dfalse', 'Efalse']);
});

// ---- which calls, and when ----
const BOOK = book();
const comes = (o) => { const night = createNight({ calls: BOOK, ...o }), out = []; until(night, () => night.over, 900); night.calls.forEach((c) => out.push(c.id)); return { night, out }; };
test('the same seed gives the same night, another seed another one', () => {
  const run = (seed) => { const night = createNight({ n: 5, calls: BOOK, seed }), log = []; until(night, () => { const c = night.calls.find((x) => x.status === 'waiting'), m = night.crew.find((x) => x.free); if (c && m) night.send(c.id, [m.id]); const r = night.calls.find((x) => x.status === 'ready'), q = night.calls.find((x) => x.status === 'choice'); if (q) night.choose(q.id, 0); if (r) log.push(r.id, JSON.stringify(night.open(r.id))); return night.over; }, 900); return log.join(); };
  assert.equal(run(4), run(4)); assert.notEqual(run(4), run(5));
});
test('every night has its number of calls, inside their nights, with never two at one house', () => {
  for (const { n, calls } of NIGHTS) for (let seed = 1; seed < 9; seed++) {
    const night = createNight({ n, calls: BOOK, seed });
    until(night, () => { const live = night.calls.filter((c) => !['done', 'missed'].includes(c.status)).map((c) => c.houseId); assert.equal(new Set(live).size, live.length); return night.over; }, 900);
    assert.equal(night.calls.length, calls); assert.equal(new Set(night.calls.map((c) => c.id)).size, calls); for (const c of night.calls) assert.ok(c.call.min <= n && (c.call.max || 9) >= n, `${c.id} on night ${n}`); assert.ok(night.t < 340);
  }
});
test('it starts gently: one plain call first', () => {
  for (let seed = 1; seed < 12; seed++) { const night = createNight({ n: 1, calls: BOOK, seed }); night.step(12); assert.equal(night.calls.length, 1); const { need, choice, limit } = night.calls[0].call; assert.ok(!choice && !limit); assert.ok(need.reduce((a, b) => a + b) <= 16); }
});
test('from night 2 two call within 15 seconds, and the town is never empty for long, however fast it goes', () => {
  for (const n of [2, 3, 5, 7]) for (let seed = 1; seed < 8; seed++) {
    const night = createNight({ n, calls: BOOK, seed, ask: 0.1 }); let quiet = 0, most = 0;
    until(night, () => {
      const live = night.calls.filter((c) => !['done', 'missed'].includes(c.status)); quiet = live.length || night.crew.some((m) => m.place) ? 0 : quiet + 0.1; most = Math.max(most, quiet);
      for (const c of live) { const m = night.crew.find((x) => x.free); if (c.status === 'waiting' && m && night.t > 15) night.send(c.id, [m.id]); if (c.status === 'choice') night.choose(c.id, 0); if (c.status === 'ready') night.open(c.id); }
      if (night.t < 15) assert.ok(night.calls.length < 4); else if (night.t < 15.2) assert.ok(night.calls.length >= 2, `night ${n}: ${night.calls.length}`);
      return night.over;
    }, 900);
    assert.ok(most <= 12, `night ${n}: ${most} s of nothing`); assert.equal(night.calls.length, NIGHTS[n - 1].calls); assert.ok(night.over);
  }
});
test('from night 3 on calls overlap, and two at a time often want the same monsters', () => {
  const like = (a, b) => a.reduce((t, v, i) => t + v * b[i], 0) / Math.hypot(...a) / Math.hypot(...b); let two = 0, ticks = 0, close = 0, far = 0, k = 0;
  for (let seed = 1; seed < 16; seed++) for (const n of [3, 5, 7]) {
    const night = createNight({ n, calls: BOOK, seed }); until(night, () => { if (night.t > 10 && night.t < night.length - 45) { ticks++; two += night.calls.filter((c) => c.status === 'waiting').length > 1; } return night.over; }, 900);
    const list = night.calls; for (let i = 1; i < list.length; i++) { close += like(list[i].call.need, list[i - 1].call.need); far += like(list[i].call.need, list[(i + 5) % list.length].call.need); k++; }
  }
  assert.ok(two / ticks > 0.55, `two waiting ${two / ticks}`); assert.ok(close / k > far / k + 0.015, `${close / k} ${far / k}`);
});
test('a call that is due comes, and one that is not does not', () => {
  const list = [...jobs(20), call('worse', { house: 'h9', min: 3, when: { call: 'c0', was: 'missed' } }), call('next', { house: 'h10', min: 3 }), call('sad', { house: 'h11', min: 3 }), call('late', { house: 'h12', min: 5, when: { call: 'c0', was: 'missed' } })].map((c, i) => ({ ...c, house: `h${(i % 14) + 1}` }));
  list[1].after = { ok: 'next', bad: 'sad' };
  const has = (n, history) => { const { out } = comes({ n, calls: list, history, seed: 3 }); return ['worse', 'next', 'sad', 'late'].filter((id) => out.includes(id)); };
  assert.deepEqual(has(3, { c0: 'missed', c1: 'ok' }), ['worse', 'next']); assert.deepEqual(has(3, { c0: 'ok', c1: 'bad' }), ['sad']); assert.deepEqual(has(3, { c0: 'bad', c1: 'missed' }), ['sad'], 'nobody came: as bad as going wrong');
  assert.deepEqual(has(5, { c0: 'missed', c1: 'ok', worse: 'ok', next: 'ok' }), ['late'], 'and only once');
});
test('what happens tonight can bring a call tonight, in place of another', () => {
  const list = [...jobs(12, { min: 3 }), call('worse', { house: 'h14', min: 3, when: { call: 'c0', was: 'missed' } })]; list.slice(1, 12).forEach((c) => { c.need = [5, 5, 5, 5, 5]; }); list[0].wait = 25;
  const { night, out } = comes({ n: 3, calls: list, seed: 1 }); assert.equal(out[0], 'c0', 'the plainest first'); assert.ok(out.includes('worse')); assert.equal(out.length, 12); assert.equal(night.log.find((x) => x[0] === 'worse')[1], 'missed');
});
test('new kids first: nobody calls again while there is somebody new', () => {
  const list = Array.from({ length: 24 }, (_, i) => call(`c${i}`, { house: `h${(i % 14) + 1}` })), history = Object.fromEntries(list.slice(0, 10).map((c, i) => [c.id, i % 2 ? 'ok' : 'bad']));
  const { out } = comes({ n: 3, calls: list, history, seed: 2 }); assert.ok(out.every((id) => !history[id]));
  const short = comes({ n: 3, calls: list.slice(0, 18), history, seed: 2 }).out, old = short.filter((id) => history[id]); assert.equal(old.length, 4); assert.ok(old.every((id) => history[id] === 'bad'), 'those it went wrong for come first');
});
test('a call about somebody only comes while that one is on the watch', () => {
  const list = [...jobs(12), call('his', { about: 'laci', house: 'h13', max: 4 })], crew = everybody({ laci: { still: true } }); let with_ = 0, without = 0;
  for (let seed = 0; seed < 20; seed++) { with_ += comes({ n: 4, calls: list, seed }).out.includes('his'); without += comes({ n: 4, calls: list, seed, crew }).out.includes('his'); }
  assert.ok(with_ > 0); assert.equal(without, 0);
});
test('useCalls hands in the calls once', () => { useCalls(jobs(12)); assert.equal(createNight({ n: 1 }).calls.length, 0); const n = createNight({ n: 1 }); until(n, () => n.calls.length); assert.match(n.calls[0].id, /^c/); useCalls([]); });
test('the Long Night never runs dry, gets busier, and ends at five gone wrong or missed', () => {
  const night = createNight({ n: 8, calls: BOOK, seed: 2 }); assert.equal(night.lives, 5); const ev = until(night, () => night.over, 900); assert.equal(ev.filter((e) => e.type === 'missed').length, 5); assert.equal(night.lives, 0); assert.equal(night.review().bonus, false);
  const long = createNight({ n: 8, calls: BOOK.slice(0, 20), seed: 2 }); for (let i = 0; i < 9000 && !long.over; i++) { long.step(0.1); long.lives = 5; }
  assert.ok(long.calls.length > 30); assert.equal(new Set(long.calls.map((c) => c.id)).size, long.calls.length, 'every slip has its own id'); assert.ok(long.review().missed.every((id) => BOOK.some((c) => c.id === id)));
});
