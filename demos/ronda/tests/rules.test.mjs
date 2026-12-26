import test from 'node:test';
import assert from 'node:assert/strict';
import { createNight, forecast, pairOf, moonsFor, TUNE } from '../js/rules.js';
import { MONSTERS, HOUSES, NIGHTS, CALLS } from '../js/content.js';
import { table, PLAYERS } from './sim.mjs';

const M = Object.fromEntries(MONSTERS.map((m) => [m.id, m]));
const crewOf = (ids = MONSTERS.map((m) => m.id), candles = 3) => ids.map((id) => ({ id, skills: M[id].skills.slice(), candles }));
const team = (...ids) => ids.map((id) => ({ id, skills: M[id].skills, burnt: 0 }));
const kase = (fears, nerve = 2, slots = 1, more = {}) => ({ id: 'x', kid: { name: 'Tes', age: 7 }, clue: '', fears, nerve, min: 1, slots, ...more });
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6, `${m || ''} ${a} is not ${b}`);
const mate = (night, id) => night.crew.find((m) => m.id === id);

// A quiet night with one call of our choosing on the line
function oneCall(k, { n = 7, seed = 1, house = 'h2', ids, candles } = {}) {
  const night = createNight({ n, crew: crewOf(ids, candles), seed });
  let ev = [];
  while (!night.calls.length) ev = night.step(0.1);
  assert.equal(ev[0].type, 'call');
  const call = night.calls[0];
  rig(call, k, house);
  return { night, call };
}
function rig(call, k, house) {
  Object.assign(call, { case: k, houseId: house, slots: k.slots, twist: k.twist || null, band: TUNE.bands[k.nerve].slice(), known: Object.keys(k.fears), seen: Object.keys(k.fears), patience: 1000, left: 1000, left01: 1 });
  return call;
}
// Runs until something of this type happens to this call
function until(night, type, callId, max = 60) {
  const seen = [];
  for (let t = 0; t < max; t += 0.1) {
    const ev = night.step(0.1); seen.push(...ev);
    const hit = ev.find((e) => e.type === type && (!callId || e.callId === callId));
    if (hit) return Object.assign(hit, { before: seen });
  }
  assert.fail(`no ${type}`);
}
const WAIL = kase({ huge: 3 }, 1, 2); // Payung full is 100 for a jumpy kid: always a wail
const GIGGLE = kase({ dark: 3 }, 3);  // Kipas has nothing here: always a giggle

test('fright is weight times skill, and a partner adds half', () => {
  near(forecast({ call: kase({ dark: 2, noise: 1 }), team: team('gorden') }).mid, 60);
  near(forecast({ call: kase({ dark: 2, noise: 1 }), team: team('gorden', 'kipas') }).mid, (4 * 2 + 4.5) / 3 * 20);
  near(forecast({ call: kase({ dark: 3 }), team: team('gorden', 'payung') }).mid, 100, 'capped at 5');
  assert.equal(forecast({ call: kase({ dark: 3 }), team: [] }).chance.sleep, 0);
});

test('chances add up to one, for every case and every pair', () => {
  for (const c of CALLS) for (const a of MONSTERS) for (const b of MONSTERS) for (const seen of [undefined, [], Object.keys(c.fears).slice(0, 1)]) {
    const f = forecast({ call: c, team: a === b ? team(a.id) : team(a.id, b.id), half: a.id === 'payung', seen });
    near(f.chance.giggle + f.chance.sleep + f.chance.wail, 1, c.id);
    assert.ok(Object.values(f.chance).every((v) => v >= 0 && v <= 1) && f.lo <= f.mid && f.mid <= f.hi);
  }
});

test('the strongest is often the wrong one', () => {
  const f = (id, half) => forecast({ call: kase({ dark: 3 }, 1), team: team(id), half }).chance;
  assert.equal(f('gorden').wail, 1); assert.equal(f('bantal').sleep, 1);
});

test('the forecast never gives away what is hidden', () => {
  const a = kase({ dark: 1, noise: 2 }), b = kase({ dark: 1, huge: 1, stare: 1 });
  const f = (k, ...ids) => forecast({ call: k, team: team(...ids), seen: ['dark'] });
  for (const ids of [['kipas'], ['payung', 'laci'], ['gorden', 'kipas']]) assert.deepEqual(f(a, ...ids), f(b, ...ids));
  assert.equal(f(a, 'kipas').unknown, 2);
  const open = forecast({ call: a, team: team('kipas') }), shut = f(a, 'kipas');
  assert.ok(shut.hi - shut.lo > open.hi - open.lo); assert.equal(open.unknown, 0);
  assert.deepEqual(forecast({ call: kase({ dark: 3 }), team: team('laci'), seen: [] }), forecast({ call: kase({ huge: 3 }), team: team('laci'), seen: [] }));
  // and a live call with a gap behaves the same way, whatever is passed as seen
  for (let seed = 1; seed < 30; seed++) {
    const night = createNight({ n: 6, crew: crewOf(), seed });
    for (let i = 0; i < 60; i++) night.step(1);
    for (const c of night.calls.filter((x) => x.outcome === null || x.known.length < Object.keys(x.case.fears).length)) {
      const shown = c.known.reduce((sum, k) => sum + c.case.fears[k], 0);
      assert.equal(forecast({ call: { ...c, seen: [] }, team: team('laci') }).unknown, 3 - shown);
    }
  }
});

test('candles, pairs in step and pairs that bicker change how sure a team is', () => {
  const width = (t) => { const f = forecast({ call: kase({ dark: 1, noise: 1, stare: 1 }), team: t }); return f.hi - f.lo; };
  near(width(team('kipas')), 2 * TUNE.spread);
  near(width(team('kipas').map((m) => ({ ...m, burnt: 2 }))), 2 * (TUNE.spread + 2 * TUNE.spreadBurnt));
  near(width(team('gorden', 'kipas')), 2 * (TUNE.spread + TUNE.spreadStep));
  near(width(team('potret', 'laci')), 2 * (TUNE.spread + TUNE.spreadBicker));
  assert.equal(pairOf(['kipas', 'gorden']).kind, 'step'); assert.equal(pairOf(['laci', 'potret']).kind, 'bicker');
  assert.equal(pairOf(['laci']), null); assert.equal(pairOf(['bantal', 'gorden']), null);
});

test('Payung half open is half the fright, and only Payung has a half', () => {
  const k = kase({ huge: 3 }, 1);
  near(forecast({ call: k, team: team('payung') }).mid, 100); near(forecast({ call: k, team: team('payung'), half: true }).mid, 50);
  near(forecast({ call: k, team: team('gorden'), half: true }).mid, 40);
  const { night, call } = oneCall(kase({ huge: 2, dark: 1 }, 1));
  assert.equal(night.send(call.id, ['payung'], { half: true })[0].type, 'left'); assert.equal(call.half, true);
  assert.equal(until(night, 'result', call.id).outcome, 'sleep');
});

test('Bantal turns a slightly too big fright into a good one', () => {
  const k = kase({ dark: 2, crawl: 1 }, 1, 2); // Bantal and Potret land just over the band
  const f = forecast({ call: k, team: team('bantal', 'potret') }), g = forecast({ call: k, team: team('bantal') });
  assert.equal(f.soft, TUNE.soft); assert.equal(forecast({ call: k, team: team('gorden') }).soft, 0); assert.ok(g.chance.sleep > 0.7);
  let soft = 0, over = 0;
  for (let seed = 1; seed < 80; seed++) {
    const { night, call } = oneCall(kase({ dark: 2, huge: 1 }, 1, 2), { seed });
    mate(night, 'bantal').skills[0] = 3; // aim 40 + 0: near the top of the band
    mate(night, 'bantal').skills[4] = 1;
    night.send(call.id, ['bantal']);
    const e = until(night, 'result', call.id);
    if (e.fright > e.band[1] && e.fright <= e.band[1] + TUNE.soft) { over++; if (e.outcome === 'sleep' && e.soft) soft++; }
  }
  assert.ok(over > 3); assert.equal(soft, over);
});

test('Laci is a bit of everything alone, and doubles its partner in company', () => {
  const k = kase({ stare: 2, noise: 1 }, 3, 2);
  near(forecast({ call: k, team: team('laci') }).mid, (1 * 2 + 2) / 3 * 20);
  near(forecast({ call: k, team: team('laci', 'potret') }).mid, (5 * 2 + 2) / 3 * 20); // 4 + half of a borrowed 4, capped
  near(forecast({ call: k, team: team('potret', 'bantal') }).mid, (4 * 2 + 1) / 3 * 20);
  // it borrows what helps on this job, not the best skill overall
  near(forecast({ call: kase({ dark: 3 }, 3, 2), team: team('laci', 'payung') }).mid, 3 * 20);
});

test('Gorden keeps a wail indoors, anybody else wakes next door', () => {
  const a = oneCall(WAIL);
  a.night.send(a.call.id, ['payung']);
  const loud = until(a.night, 'result', a.call.id), woken = loud.before.find((e) => e.type === 'woken');
  assert.equal(loud.outcome, 'wail'); assert.equal(loud.muffled, false); assert.equal(a.call.outcome, 'up');
  assert.ok(HOUSES.find((h) => h.id === 'h2').next.includes(woken.houseId)); assert.equal(woken.from, 'h2');
  const next = a.night.calls.find((c) => c.id === woken.callId);
  assert.ok(next.woken && next.status === 'waiting' && next.houseId === woken.houseId); assert.notEqual(next.case.id, a.call.case.id);
  const b = oneCall(WAIL);
  b.night.send(b.call.id, ['payung', 'gorden']);
  const quiet = until(b.night, 'result', b.call.id);
  assert.equal(quiet.outcome, 'wail'); assert.equal(quiet.muffled, true); assert.ok(!quiet.before.some((e) => e.type === 'woken'));
  assert.equal(b.night.score().wails, 1);
});

test('a neighbour who is already up cannot be woken again', () => {
  const night = createNight({ n: 7, crew: crewOf(), seed: 3 });
  while (night.calls.length < 3) night.step(0.1);
  const [a, b, c] = night.calls;
  rig(a, WAIL, 'h1'); rig(b, kase({ dark: 3 }), 'h2'); rig(c, kase({ dark: 3 }), 'h5'); // h1 only has h2 and h5
  night.send(a.id, ['payung']);
  assert.equal(until(night, 'result', a.id).before.some((e) => e.type === 'woken'), false);
});

test('a giggle reopens a call once, with less patience, and then that is it', () => {
  const { night, call } = oneCall(GIGGLE);
  night.send(call.id, ['kipas']);
  const one = until(night, 'result', call.id);
  assert.equal(one.outcome, 'giggle'); assert.equal(one.reopened, true);
  assert.equal(call.status, 'waiting'); assert.equal(call.reopened, true); near(call.left, 1000 * TUNE.reopen); assert.deepEqual(call.team, []);
  assert.match(night.canSend(call.id, ['kipas']).why, /still out/);
  assert.ok(night.canSend(call.id, ['potret']).ok);
  night.send(call.id, ['potret']);
  const two = until(night, 'result', call.id);
  assert.equal(two.reopened, false); assert.equal(call.status, 'done'); assert.equal(call.outcome, 'up');
  assert.match(night.canSend(call.id, ['gorden']).why, /up for good/);
});

test('a visit fills in the gaps on the slip', () => {
  const { night, call } = oneCall(kase({ dark: 2, stare: 1 }, 3));
  call.known = ['dark']; call.seen = ['dark'];
  night.send(call.id, ['kipas']); until(night, 'result', call.id);
  assert.deepEqual(call.seen.slice().sort(), ['dark', 'stare']);
});

test('Remah can be out twice, not three times, and the second half is as fresh as the first', () => {
  const night = createNight({ n: 7, crew: crewOf(), seed: 5 });
  while (night.calls.length < 3) night.step(0.1);
  night.calls.forEach((c, i) => rig(c, kase({ crawl: 2, dark: 1 }), ['h13', 'h14', 'h11'][i]));
  const [a, b, c] = night.calls, remah = mate(night, 'remah');
  night.send(a.id, ['remah']); assert.equal(remah.free, true); assert.equal(remah.burnt, 0); assert.equal(remah.candles, 2);
  night.send(b.id, ['remah']); assert.equal(remah.places.length, 2); assert.equal(remah.free, false);
  assert.match(night.canSend(c.id, ['remah']).why, /two places/); assert.deepEqual(night.send(c.id, ['remah']), []);
  until(night, 'result', b.id); until(night, 'back');
  assert.equal(night.calls.slice(0, 2).every((x) => x.status !== 'coming'), true);
  assert.equal(remah.places.length, 1); assert.equal(remah.free, true);
  // the others only go once
  night.send(c.id, ['gorden']);
  assert.match(night.canSend(c.id, ['kipas']).why, /already on the way/);
});

test('Remah can go straight back to a kid who giggled', () => {
  const { night, call } = oneCall(GIGGLE);
  night.send(call.id, ['remah']); until(night, 'result', call.id);
  assert.equal(night.send(call.id, ['remah']).length, 1);
  const first = night.t; until(night, 'result', call.id);
  assert.ok(night.t - first > HOUSES[1].travel / M.remah.pace, 'the second half has to walk there');
});

test('Akar can be sent on from the road, on the same candle, and arrives sooner', () => {
  const { night, call } = oneCall(kase({ crawl: 3 }, 2), { house: 'h12' });
  while (night.calls.length < 2) night.step(0.1);
  const far = rig(night.calls[1], kase({ crawl: 3 }, 2), 'h13'), akar = mate(night, 'akar');
  night.send(call.id, ['akar']);
  assert.match(night.canSend(far.id, ['akar']).why, /still out/); assert.equal(akar.free, false);
  until(night, 'result', call.id); assert.equal(akar.free, false);
  while (akar.places[0].phase !== 'back') night.step(0.1);
  assert.equal(akar.free, true); assert.equal(akar.candles, 2);
  akar.candles = 0; // even with nothing left on the bench
  assert.equal(night.send(far.id, ['akar']).length, 1);
  assert.equal(akar.candles, 0); assert.equal(akar.places.length, 1); assert.equal(akar.places[0].houseId, 'h13');
  assert.ok(akar.places[0].t01 > 0.5 && akar.places[0].t01 <= TUNE.short);
  const from = night.t; until(night, 'arrive', far.id);
  assert.ok(night.t - from < (HOUSES[12].travel / M.akar.pace) * 0.5);
  // everybody else has to come home first
  const k = oneCall(GIGGLE, { house: 'h12' });
  k.night.send(k.call.id, ['kipas']); until(k.night, 'result', k.call.id); k.night.step(2);
  assert.match(k.night.canSend(k.call.id, ['kipas']).why, /still out/);
});

test('Potret fills in a slip for a candle, from the bench only', () => {
  const { night, call } = oneCall(kase({ dark: 1, noise: 2 }));
  assert.match(night.canRead(call.id).why, /no gaps/);
  call.known = ['dark']; call.seen = ['dark'];
  const potret = mate(night, 'potret');
  assert.ok(night.canRead(call.id).ok); assert.equal(night.read(call.id)[0].type, 'read');
  assert.equal(potret.candles, 2); assert.deepEqual(call.seen, ['dark', 'noise']); assert.deepEqual(call.known, ['dark']);
  assert.equal(night.canRead(call.id).ok, false); assert.deepEqual(night.read(call.id), []);
  call.seen = ['dark']; potret.candles = 0; assert.match(night.canRead(call.id).why, /candles/);
  potret.candles = 2; night.send(call.id, ['potret']);
  while (night.calls.length < 2) night.step(0.1);
  const other = night.calls[1]; other.seen = [];
  assert.match(night.canRead(other.id).why, /bench/);
  const n1 = createNight({ n: 1, crew: crewOf(NIGHTS[0].crew), seed: 1 }); n1.step(2);
  assert.match(n1.canRead('c1').why, /not on the watch/);
});

test('waiting kids wait 30% longer while Kipas is out', () => {
  const drain = (id) => {
    const night = createNight({ n: 7, crew: crewOf(), seed: 8 });
    while (night.calls.length < 2) night.step(0.1);
    rig(night.calls[0], kase({ noise: 3 }), 'h14'); const w = rig(night.calls[1], kase({ dark: 3 }), 'h3');
    if (id) night.send(night.calls[0].id, [id]);
    const from = w.left; night.step(5); return from - w.left;
  };
  near(drain(null), 5); near(drain('gorden'), 5); near(drain('kipas'), 5 / TUNE.white);
});

test('patience stops once somebody is on the way, so it is never too late while the ring shows', () => {
  const { night, call } = oneCall(kase({ dark: 3 }), { house: 'h14' });
  call.left = 0.5; assert.ok(night.canSend(call.id, ['laci']).ok, 'a kid waits once somebody has set off, so the ring never lies');
  night.send(call.id, ['payung']); night.step(8); near(call.left, 0.5); assert.equal(call.status, 'coming');
  const b = oneCall(kase({ dark: 3 })); b.call.left = 1;
  const e = until(b.night, 'giveup', b.call.id); assert.ok(e.line.includes('Tes') || e.line.length > 5);
  assert.equal(b.call.outcome, 'up'); assert.equal(b.night.score().up, 1);
});

test('a pair arrives when the slow one does, and a slot is a slot', () => {
  const { night, call } = oneCall(kase({ dark: 1, huge: 2 }, 3, 2), { house: 'h9' });
  const from = night.t; night.send(call.id, ['payung', 'laci']);
  until(night, 'arrive', call.id); near(Math.round((night.t - from) * 5) / 5, Math.round((HOUSES[8].travel / M.laci.pace) * 5) / 5);
  const one = oneCall(kase({ dark: 3 }));
  assert.match(one.night.canSend(one.call.id, ['gorden', 'kipas']).why, /Only one/);
  assert.match(one.night.canSend(one.call.id, []).why, /Pick/);
  assert.equal(one.night.canSend(one.call.id, ['kipas', 'kipas']).ok, false);
  assert.equal(one.night.canSend(one.call.id, ['nobody']).ok, false);
  assert.equal(one.night.canSend('c99', ['kipas']).ok, false);
});

test('candles burn on a job, relight on the bench, and at none nobody goes', () => {
  const { night, call } = oneCall(kase({ noise: 1, dark: 2 }, 3));
  const kipas = mate(night, 'kipas');
  night.send(call.id, ['kipas']); assert.equal(kipas.candles, 2); assert.equal(kipas.burnt, 1);
  until(night, 'result', call.id); assert.equal(kipas.relight01, 0, 'not while it is out');
  until(night, 'back'); night.step(TUNE.relight / 2); assert.ok(kipas.relight01 > 0.45 && kipas.relight01 < 0.6);
  assert.equal(until(night, 'relight').team[0], 'kipas'); assert.equal(kipas.candles, 3);
  kipas.candles = 0; assert.match(night.canSend(call.id, ['kipas']).why, /no candles/); assert.deepEqual(night.send(call.id, ['kipas']), []);
  const spare = createNight({ n: 1, crew: crewOf(NIGHTS[0].crew, 4), seed: 1 });
  spare.step(2); spare.send('c1', ['remah']); assert.equal(spare.crew[1].max, 4); assert.equal(spare.crew[1].candles, 3); assert.equal(spare.crew[1].burnt, 0);
});

test('a twist waits for an answer, and a good answer helps', () => {
  const twist = { text: '', options: [{ label: 'a', fear: 'dark', need: 4 }, { label: 'b', fear: 'huge', need: 3 }, { label: 'c', fear: 'crawl', need: 4 }] };
  const k = kase({ dark: 2, noise: 1 }, 2, 1, { twist });
  const { night, call } = oneCall(k);
  night.send(call.id, ['gorden']); until(night, 'twist', call.id);
  assert.equal(call.status, 'twist'); assert.deepEqual([0, 1, 2].map((i) => night.optionOdds(call.id, i)), ['likely', 'even', 'unlikely']);
  for (let i = 0; i < 100; i++) assert.ok(!night.step(1).some((e) => e.callId === call.id)); // no clock on it
  assert.deepEqual(night.choose(call.id, 9), []);
  const [e] = night.choose(call.id, 0); assert.equal(e.type, 'result'); assert.equal(e.twist.label, 'a');
  assert.deepEqual(night.choose(call.id, 0), []);
  const share = (i) => { let n = 0; for (let seed = 1; seed <= 150; seed++) { const x = oneCall(k, { seed }); x.night.send(x.call.id, ['gorden']); until(x.night, 'twist', x.call.id); if (x.night.choose(x.call.id, i)[0].outcome === 'sleep') n++; } return n / 150; };
  assert.ok(share(0) > share(2) + 0.15);
});

test('the dice agree with the forecast', () => {
  const k = kase({ dark: 1, noise: 2 }, 1); let sleep = 0; const runs = 400;
  for (let seed = 1; seed <= runs; seed++) { const { night, call } = oneCall(k, { seed }); night.send(call.id, ['kipas']); if (until(night, 'result', call.id).outcome === 'sleep') sleep++; }
  assert.ok(Math.abs(sleep / runs - forecast({ call: k, team: team('kipas') }).chance.sleep) < 0.07);
});

test('the night is over when the time is up and every call is settled', () => {
  const night = createNight({ n: 1, crew: crewOf(NIGHTS[0].crew), seed: 2 });
  const ev = []; while (night.t < night.length) ev.push(...night.step(0.5));
  assert.equal(ev.filter((e) => e.type === 'call').length, NIGHTS[0].calls);
  const last = night.calls.at(-1); last.status = 'waiting'; last.outcome = null; last.left = 6; last.patience = 40;
  assert.equal(night.over, false); assert.ok(!night.step(5).some((e) => e.type === 'over'));
  assert.ok(night.step(3).some((e) => e.type === 'over')); assert.equal(night.over, true);
  assert.deepEqual(night.step(5), []); assert.match(night.canSend(last.id, ['remah']).why, /over/);
  const s = night.score(); assert.equal(s.asleep, 0); assert.equal(s.up, s.seen); assert.equal(s.moons, 0);
});

test('moons', () => assert.deepEqual([0, 0.39, 0.4, 0.65, 0.84, 0.85, 1].map(moonsFor), [0, 0, 1, 2, 2, 3, 3]));

test('the same seed gives the same night, however it is stepped', () => {
  const play = (seed, dt, n = 6) => {
    const night = createNight({ n, crew: crewOf(), seed }), log = [];
    for (let t = 0; t < 200; t += dt) for (const e of night.step(dt)) if (e.type === 'call' || e.type === 'giveup') log.push([e.type, e.callId, e.houseId, e.line]);
    return { log, kids: night.calls.map((c) => [c.case.id, c.houseId, c.known, Math.round(c.patience * 100)]) };
  };
  assert.deepEqual(play(4, 0.1), play(4, 0.1)); assert.deepEqual(play(4, 0.1).kids, play(4, 1).kids);
  assert.notDeepEqual(play(4, 0.1).kids, play(5, 0.1).kids); assert.deepEqual(play(4, 0.1, 8), play(4, 0.1, 8));
  // what the player does changes how it goes, not who is on the list
  const a = createNight({ n: 5, crew: crewOf(), seed: 9 }), b = createNight({ n: 5, crew: crewOf(), seed: 9 });
  for (let t = 0; t < 170; t++) { a.step(1); b.step(1); const c = b.calls.find((x) => x.status === 'waiting' && b.canSend(x.id, ['payung']).ok); if (c) b.send(c.id, ['payung']); b.calls.forEach((x) => x.status === 'twist' && b.choose(x.id, 0)); }
  assert.deepEqual(a.calls.map((c) => c.case.id), b.calls.filter((c) => !c.woken).map((c) => c.case.id));
});

test('early nights are plain: no gaps on night 1, no pairs, no twists before their time', () => {
  for (let n = 1; n <= 7; n++) for (let seed = 1; seed <= 12; seed++) {
    const night = createNight({ n, crew: crewOf(NIGHTS[n - 1].crew), seed });
    while (!night.over) night.step(1);
    const gaps = night.calls.filter((c) => c.known.length < Object.keys(c.case.fears).length).length;
    assert.equal(night.calls.length, NIGHTS[n - 1].calls);
    assert.ok(night.calls.every((c) => c.case.min <= n)); assert.equal(new Set(night.calls.map((c) => c.case.id)).size, night.calls.length);
    if (n < 2) assert.equal(gaps, 0); if (n < 4) assert.ok(night.calls.every((c) => c.slots === 1)); if (n < 5) assert.ok(night.calls.every((c) => !c.twist));
    if (n > 4) assert.ok(night.calls.filter((c) => c.twist).length === NIGHTS[n - 1].twists);
    assert.ok(!night.calls[0].twist && night.calls[0].slots === 1 && night.t < 235);
    const open = new Set(); for (const c of night.calls) if (c.status !== 'done') { assert.ok(!open.has(c.houseId)); open.add(c.houseId); }
  }
});

test('the Long Night gets busier and ends when five kids are up', () => {
  const night = createNight({ n: 8, crew: crewOf(), seed: 1 }), at = [];
  assert.equal(night.endless, true); assert.equal(night.lives, 5);
  while (!night.over) night.step(0.5);
  assert.equal(night.score().up, 5); assert.equal(night.lives, 0); assert.equal(night.score().moons, 0);
  const calm = createNight({ n: 8, crew: crewOf(), seed: 1 });
  while (calm.t < 420) { for (const e of calm.step(0.5)) if (e.type === 'call') at.push(calm.t); calm.calls.forEach((c) => { if (c.status === 'waiting') { c.status = 'done'; c.outcome = 'sleep'; } }); }
  assert.ok(at.filter((t) => t > 300 && t <= 420).length > at.filter((t) => t <= 120).length * 1.4);
  assert.ok(calm.calls.length > 40 && calm.score().asleep === calm.calls.length);
});

test('nothing breaks on odd input', () => {
  const night = createNight({ n: 3, crew: crewOf(NIGHTS[2].crew), seed: 1 });
  for (const dt of [0, -1, NaN, undefined]) assert.deepEqual(night.step(dt), []);
  assert.deepEqual(night.send('nope', ['kipas']), []); assert.deepEqual(night.choose('nope', 0), []); assert.equal(night.optionOdds('nope', 0), 'unlikely');
  assert.equal(night.score().share, 0); assert.equal(night.score().moons, 0);
});

test('thinking beats strength, and both beat luck', () => {
  for (const k of ['careless', 'reader']) delete PLAYERS[k];
  const t = table(10);
  for (let n = 2; n <= 7; n++) {
    const [r, s, g] = ['random', 'strongest', 'sensible'].map((k) => t[k][n - 1]);
    assert.ok(g.share > s.share + 0.12, `night ${n}: sensible ${g.share} strongest ${s.share}`);
    assert.ok(g.moons >= 1.7 && r.moons <= 1.3, `night ${n}: sensible ${g.moons} random ${r.moons}`);
  }
});

test('kids from earlier nights stay away while there is anybody new', () => {
  let back = 0, all = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const met = [];
    for (let n = 1; n <= 3; n++) {
      const night = createNight({ n, crew: crewOf(NIGHTS[n - 1].crew), seed, met: met.slice() });
      while (!night.over) night.step(1);
      const ids = night.calls.map((c) => c.case.id);
      back += ids.filter((id) => met.includes(id)).length; all += ids.length; met.push(...ids);
    }
  }
  assert.ok(back / all < 0.03, `${back} of ${all} came back`);
});

test('a guess moves the forecast, and the forecast alone never tells if the guess is right', () => {
  const { night, call } = oneCall(kase({ dark: 2, noise: 1 }));
  call.known = ['dark']; call.seen = ['dark'];
  const team = [night.crew.find((m) => m.id === 'gorden')];
  const blind = forecast({ call, team, seen: call.seen });
  const right = forecast({ call: { fears: { dark: 2, noise: 1 }, nerve: 2 }, team }), wrong = forecast({ call: { fears: { dark: 3 }, nerve: 2 }, team });
  assert.ok(blind.unknown === 1 && right.unknown === 0 && wrong.unknown === 0);
  assert.ok(right.mid !== wrong.mid && blind.hi - blind.lo > right.hi - right.lo);
});
