import test from 'node:test';
import assert from 'node:assert/strict';
import { createNight, shadow, coverage, pairOf, moonsFor, TUNE, IDS } from '../js/rules.js';
import { MONSTERS, HOUSES, NIGHTS, CALLS } from '../js/content.js';
import { table } from './sim.mjs';

const M = Object.fromEntries(MONSTERS.map((m) => [m.id, m]));
const team = (...ids) => ids.map((id) => ({ id, skills: M[id].skills }));
const fingers = (...ids) => shadow(team(...ids)).fingers;
const added = (...ids) => IDS.map((_, i) => ids.reduce((n, id) => n + M[id].skills[i], 0)); // plain sums, before anybody gets along or not
const mood = (list, by) => list.map((v) => (v ? Math.min(10, Math.max(0, v + by)) : 0));
const top = (id) => Math.max(...M[id].skills), CRAWL = M.remah.skills[1];
const kase = (need, slots = 1, more = {}) => ({ id: 'x', kid: { name: 'Tes', age: 7 }, clue: '', need, min: 1, slots, ...more });
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6, `${m || ''} ${a} is not ${b}`);
const mate = (night, id) => night.crew.find((m) => m.id === id);
const SURE = { crawl: 1 }, NEVER = { stare: 9 }; // Remah always manages the first, and never the second

function rig(call, k, house = 'h1') {
  return Object.assign(call, { case: k, houseId: house, slots: k.slots, twist: k.twist || null, patience: 1000, left: 1000, left01: 1 });
}
// A night with some calls of our own choosing on the line
function calls(list, { n = 7, seed = 1, crew } = {}) {
  const night = createNight({ n, seed, crew });
  while (night.calls.length < list.length) night.step(0.1);
  night.calls.forEach((c) => rig(c, kase({ dark: 5 }))); // the rest wait politely
  list.forEach(([k, house], i) => rig(night.calls[i], k, house));
  return { night, list: night.calls, call: night.calls[0] };
}
function until(night, type, about, max = 120) {
  const seen = [];
  for (let t = 0; t < max; t += 0.1) {
    const ev = night.step(0.1); seen.push(...ev);
    const hit = ev.find((e) => e.type === type && (!about || e.callId === about || e.team?.includes(about)));
    if (hit) return Object.assign(hit, { before: seen });
  }
  assert.fail(`no ${type}`);
}
function play(night, call, ids) { assert.equal(night.send(call.id, ids).length, 1, night.canSend(call.id, ids).why); until(night, 'ready', call.id); return night.open(call.id); }

// ---- the shadow and what it covers
test('skills add up, and a pair in step or a pair that bickers moves every finger', () => {
  assert.deepEqual(fingers('gorden'), M.gorden.skills);
  assert.deepEqual(fingers('gorden', 'remah'), added('gorden', 'remah'));
  const step = added('gorden', 'kipas'), bicker = added('remah', 'kipas');
  assert.ok(step.includes(0) && bicker.includes(1), 'the pairs still show both edges');
  assert.deepEqual(fingers('gorden', 'kipas'), step.map((v) => (v ? v + 1 : 0))); // in step: one more on what they have, nothing on what they lack
  assert.deepEqual(fingers('remah', 'kipas'), bicker.map((v) => Math.max(0, v - 1))); // bickering: one less, never under zero
  assert.equal(shadow(team('kipas', 'gorden')).pair.kind, 'step'); assert.equal(shadow(team('gorden', 'remah')).pair, null);
  assert.deepEqual(shadow([]).fingers, [0, 0, 0, 0, 0]); assert.equal(pairOf(['laci']), null);
});

test('three of them: each pair counts once', () => {
  const s = shadow(team('gorden', 'kipas', 'payung')); // one in step, one bickering
  assert.deepEqual(s.fingers, added('gorden', 'kipas', 'payung')); assert.deepEqual(s.pairs.map((p) => p.kind).sort(), ['bicker', 'step']); assert.ok(s.pair);
  assert.deepEqual(fingers('gorden', 'kipas', 'potret'), mood(added('gorden', 'kipas', 'potret'), 2)); // two in step
});

test('a finger never goes past ten', () => {
  const m = [{ id: 'payung', skills: [0, 0, 0, 0, 8] }, { id: 'akar', skills: [0, 0, 0, 0, 8] }];
  assert.equal(shadow(m).fingers[4], 10);
});

test('a shaken monster counts for less, never under zero', () => {
  const less = (id) => M[id].skills.map((v) => Math.max(0, v - 1));
  assert.ok(M.gorden.skills.includes(0)); assert.deepEqual(shadow([{ ...team('gorden')[0], shaken: true }]).fingers, less('gorden'));
  assert.deepEqual(shadow([...team('gorden'), { ...team('potret')[0], shaken: true }]).fingers, mood(M.gorden.skills.map((v, i) => v + less('potret')[i]), 1));
});

test('Laci copies the best skill of a partner, and has nothing to copy alone', () => {
  const dark = M.gorden.skills[0]; assert.equal(dark, top('gorden')); assert.equal(CRAWL, top('remah')); assert.ok(M.laci.skills.every((v) => v < dark - 1));
  assert.deepEqual(fingers('laci'), M.laci.skills);
  assert.deepEqual(fingers('laci', 'gorden'), added('laci', 'gorden').map((v, i) => (i ? v : dark * 2)));
  assert.equal(shadow([{ id: 'laci', skills: [1, 1, 2, 1, 2] }, { id: 'remah', skills: [1, 3, 1, 0, 0] }, { id: 'gorden', skills: [3, 0, 1, 1, 2] }]).fingers[1], 6, 'the first of the best, when two are as good');
  assert.equal(shadow([...team('laci'), { ...team('gorden')[0], shaken: true }]).fingers[0], (dark - 1) * 2, 'a shaken partner has less to copy');
  assert.equal(shadow([{ ...team('laci')[0], shaken: true }, ...team('gorden')]).fingers[0], dark * 2 - 1);
});

test('coverage is the covered share of the need', () => {
  const f = [4, 0, 1, 1, 2]; near(coverage({ dark: 4, noise: 2 }, f), 5 / 6); near(coverage([4, 0, 2, 0, 0], f), 5 / 6);
  near(coverage({ dark: 9, noise: 9 }, fingers('gorden')), (M.gorden.skills[0] + M.gorden.skills[2]) / 18); // more than enough of one never makes up for the other
  assert.equal(coverage({ dark: 4 }, f), 1); assert.equal(coverage({ dark: 1 }, f), 1); assert.equal(coverage({ crawl: 4 }, f), 0); assert.equal(coverage({}, [1, 1, 1, 1, 1]), 0);
});

// ---- one job, from the knock to the moth
test('a call goes from waiting to coming, busy, ready and done', () => {
  const { night, call } = calls([[kase(SURE), 'h2']]), remah = mate(night, 'remah');
  assert.equal(call.status, 'waiting'); assert.equal(night.open(call.id), null);
  assert.deepEqual(night.send(call.id, ['remah'])[0], { type: 'left', callId: call.id, houseId: 'h2', team: ['remah'] });
  assert.equal(call.status, 'coming'); assert.equal(remah.state, 'out'); assert.deepEqual(night.send(call.id, ['gorden']), []);
  const from = night.t; until(night, 'arrive', call.id); near(Math.round((night.t - from) * 5) / 5, HOUSES[1].travel / M.remah.pace, 'travel');
  assert.equal(call.status, 'busy'); assert.equal(remah.state, 'busy');
  night.step(TUNE.busy[0] / 2); assert.ok(call.busy01 > 0.4 && call.busy01 < 0.6);
  until(night, 'ready', call.id); assert.equal(call.busy01, 1);
  night.step(30); assert.equal(call.status, 'ready'); assert.equal(remah.state, 'busy', 'it stays until somebody opens the door');
  const o = night.open(call.id);
  assert.equal(o.outcome, 'sleep'); assert.equal(call.status, 'done'); assert.equal(call.outcome, 'sleep'); assert.equal(night.open(call.id), null);
  assert.deepEqual(o.need, [0, 1, 0, 0, 0]); assert.deepEqual(o.fingers, M.remah.skills); assert.equal(o.chance, 1); assert.equal(o.only, null); assert.equal(o.land.finger, 1); assert.ok(o.line);
  assert.equal(remah.state, 'back'); until(night, 'back', 'remah'); assert.equal(remah.state, 'resting');
  assert.match(night.canSend(night.calls[1].id, ['remah']).why, /breath/);
  const rest = night.t; until(night, 'rested', 'remah'); assert.ok(Math.abs(night.t - rest - TUNE.rest) < 0.25); assert.equal(remah.state, 'ready'); assert.equal(remah.rest01, 1);
});

test('the moth lands anywhere on the need, evenly, and the shadow decides', () => {
  const [dark, , noise] = M.gorden.skills, k = kase({ dark, noise: noise + 1, huge: 1 }), all = dark + noise + 2, chance = (all - 1) / all, land = [0, 0, 0, 0, 0]; let slept = 0; const runs = 1200;
  for (let seed = 1; seed <= runs; seed++) {
    const { night, call } = calls([[k]], { seed });
    const o = play(night, call, ['gorden']); land[o.land.finger]++; if (o.outcome === 'sleep') slept++;
    assert.ok(o.land.at >= 0 && o.land.at < o.need[o.land.finger]);
    assert.equal(o.outcome === 'sleep', o.land.at <= o.fingers[o.land.finger]); near(o.chance, chance);
  }
  assert.ok(Math.abs(slept / runs - chance) < 0.035, slept / runs);
  [dark, 0, noise + 1, 0, 1].map((v) => v / all).forEach((v, i) => assert.ok(Math.abs(land[i] / runs - v) < 0.05, `${land}`));
});

test('the same seed sends the moth to the same place, whoever goes', () => {
  const go = (id) => { const { night, call } = calls([[kase({ dark: 4, noise: 4 })]], { seed: 5 }); return play(night, call, [id]).land; };
  assert.deepEqual(go('gorden'), go('kipas'));
});

test('a twist waits for an answer, and then only that answer counts', () => {
  const k = kase({ dark: 2, crawl: 5 }, 1, { twist: { text: '', options: [{ label: '*a*', fear: 'crawl', need: CRAWL + 1 }, { label: '*b*', fear: 'dark', need: 9 }] } });
  const one = (i, seed) => {
    const { night, call } = calls([[k]], { seed });
    assert.equal(night.choose(call.id, i).ok, false);
    night.send(call.id, ['remah']); until(night, 'twist', call.id);
    assert.equal(call.status, 'twist'); assert.ok(call.busy01 < 0.6);
    for (let t = 0; t < 60; t++) assert.ok(!night.step(1).some((e) => e.callId === call.id)); // no clock on it
    assert.equal(night.open(call.id), null); assert.equal(night.choose(call.id, 7).ok, false);
    assert.equal(night.choose(call.id, i).ok, true); assert.equal(call.chosen, i); assert.equal(call.status, 'busy');
    until(night, 'ready', call.id); return night.open(call.id);
  };
  const a = one(0, 1); assert.equal(a.only, 1); assert.deepEqual(a.need, [2, CRAWL + 1, 0, 0, 0]); near(a.chance, CRAWL / (CRAWL + 1)); assert.equal(a.land.finger, 1);
  const b = one(1, 1); assert.equal(b.only, 0); assert.equal(b.need[0], 9); near(b.chance, M.remah.skills[0] / 9); assert.equal(b.land.finger, 0);
  let n = 0; for (let s = 1; s <= 200; s++) if (one(0, s).outcome === 'sleep') n++; assert.ok(Math.abs(n / 200 - CRAWL / (CRAWL + 1)) < 0.09);
});

// ---- what a job does to the team
test('a kid asleep teaches everybody who went, and a level gives a point to spend at once', () => {
  const { night, list } = calls([[kase(SURE), 'h1'], [kase(SURE, 2), 'h1'], [kase(NEVER), 'h2']]), remah = mate(night, 'remah');
  assert.deepEqual([remah.level, remah.xp, remah.xpNext, remah.points], [1, 0, 2, 0]); assert.equal(night.train('remah', 'crawl').ok, false);
  assert.deepEqual(play(night, list[0], ['remah']).xp, [{ id: 'remah', gained: 1, level: 1, up: false }]); until(night, 'rested', 'remah');
  assert.deepEqual(play(night, list[1], ['remah', 'gorden']).xp, [{ id: 'remah', gained: 1, level: 2, up: true }, { id: 'gorden', gained: 1, level: 1, up: false }]);
  assert.deepEqual([remah.level, remah.xp, remah.xpNext, remah.points], [2, 0, 3, 1]);
  assert.equal(night.train('remah', 'crawl').ok, true); assert.equal(remah.skills[1], CRAWL + 1); assert.equal(remah.points, 0); assert.equal(M.remah.skills[1], CRAWL);
  until(night, 'rested', 'remah'); assert.deepEqual(play(night, list[2], ['remah']).xp, [], 'a kid who is still up teaches nothing');
  remah.points = 9; remah.skills[1] = 8; assert.match(night.train('remah', 'crawl').why, /better/); assert.equal(night.train('nobody', 'dark').ok, false);
});

test('a job is done with the skills the team left with', () => {
  const { night, call } = calls([[kase({ crawl: 8 })]]), remah = mate(night, 'remah');
  night.send(call.id, ['remah']); remah.points = 1; night.train('remah', 'crawl'); until(night, 'ready', call.id);
  assert.equal(remah.skills[1], CRAWL + 1); assert.equal(night.open(call.id).fingers[1], CRAWL);
});

test('a job that goes wrong shakes the team, and sitting still puts it right', () => {
  const { night, list } = calls([[kase(NEVER, 2), 'h1'], [kase(SURE), 'h1']]), remah = mate(night, 'remah');
  const o = play(night, list[0], ['remah', 'bantal']);
  assert.equal(o.outcome, 'up'); assert.deepEqual(o.shaken, ['remah', 'bantal']); assert.deepEqual(o.hiding, []); assert.ok(remah.shaken); assert.equal(o.chance, 0);
  until(night, 'rested', 'remah'); assert.ok(remah.shaken && remah.free, 'it may go again, but it is weaker');
  assert.equal(play(night, list[1], ['remah']).fingers[1], CRAWL - 1); assert.ok(remah.shaken, 'walking about does not help');
  until(night, 'back', 'remah'); const from = night.t; while (remah.shaken) night.step(0.1);
  assert.ok(night.t - from > TUNE.calm - TUNE.rest * 1.2 && night.t - from <= TUNE.calm, 'the first sit counted as well');
});

test('shaken twice, it hides under the bench for a while, and comes out as good as new', () => {
  const { night, list } = calls([[kase(NEVER), 'h1'], [kase(NEVER), 'h1'], [kase(SURE), 'h1']]), remah = mate(night, 'remah');
  play(night, list[0], ['remah']); until(night, 'rested', 'remah');
  const o = play(night, list[1], ['remah']); assert.deepEqual(o.shaken, []); assert.deepEqual(o.hiding, ['remah']); assert.equal(remah.free, false);
  until(night, 'back', 'remah'); assert.equal(remah.state, 'hiding'); assert.match(night.canSend(list[2].id, ['remah']).why, /under the bench/);
  night.step(TUNE.hide / 2); assert.ok(Math.abs(remah.rest01 - 0.5) < 0.05); until(night, 'rested', 'remah'); assert.equal(remah.state, 'ready'); assert.equal(remah.shaken, false);
});

// ---- tricks
test('nobody who went with Gorden is shaken', () => {
  const { night, call } = calls([[kase({ crawl: 9, noise: 1 }, 2)]], { seed: 3 });
  const o = play(night, call, ['gorden', 'payung']); assert.equal(o.outcome, 'up'); assert.deepEqual(o.shaken, []); assert.equal(mate(night, 'payung').shaken, false); assert.equal(mate(night, 'gorden').shaken, false);
});

test('Remah can be out twice, not three times', () => {
  const { night, list } = calls([[kase(SURE), 'h13'], [kase(SURE), 'h14'], [kase(SURE), 'h12']]), remah = mate(night, 'remah');
  night.send(list[0].id, ['remah']); assert.equal(remah.free, true); night.send(list[1].id, ['remah']);
  assert.equal(remah.places.length, 2); assert.equal(remah.free, false); assert.match(night.canSend(list[2].id, ['remah']).why, /two places/);
  until(night, 'ready', list[1].id); night.open(list[0].id); night.open(list[1].id); until(night, 'back', 'remah'); assert.equal(remah.state, 'resting'); assert.equal(remah.free, false);
  while (remah.places.length) night.step(0.1); until(night, 'rested', 'remah'); assert.ok(remah.free);
});

test('Remah shaken on both jobs hides once', () => {
  const { night, list } = calls([[kase(NEVER), 'h1'], [kase(NEVER), 'h14']]), remah = mate(night, 'remah');
  night.send(list[0].id, ['remah']); night.send(list[1].id, ['remah']); until(night, 'ready', list[1].id);
  assert.deepEqual(night.open(list[0].id).shaken, ['remah']); assert.deepEqual(night.open(list[1].id).hiding, ['remah']);
  until(night, 'back', 'remah'); const from = night.t; until(night, 'rested', 'remah'); assert.ok(Math.abs(night.t - from - TUNE.hide) < 0.3); assert.equal(remah.places.length, 0);
});

test('waiting kids wait 30% longer while Kipas is out', () => {
  const drain = (id) => { const { night, list } = calls([[kase({ dark: 5 }), 'h14'], [kase({ dark: 5 }), 'h3']]); if (id) night.send(list[0].id, [id]); const from = list[1].left; night.step(5); return from - list[1].left; };
  near(drain(null), 5); near(drain('gorden'), 5); near(drain('kipas'), 5 / TUNE.white);
});

test('Potret reads a kid from the bench and then has to rest', () => {
  const { night, list } = calls([[kase({ dark: 5 }), 'h1'], [kase({ dark: 5 }), 'h2']]), potret = mate(night, 'potret');
  assert.ok(night.canRead(list[0].id).ok); assert.equal(night.read(list[0].id)[0].type, 'read'); assert.equal(list[0].read, true); assert.equal(list[1].read, false);
  assert.equal(potret.state, 'resting'); assert.equal(potret.free, false); assert.match(night.canRead(list[1].id).why, /rest/); assert.deepEqual(night.read(list[1].id), []);
  until(night, 'rested', 'potret'); assert.match(night.canRead(list[0].id).why, /has read/);
  night.send(list[0].id, ['potret']); assert.match(night.canRead(list[1].id).why, /bench/);
  const early = createNight({ n: 1, seed: 1 }); early.step(2); assert.match(early.canRead('c1').why, /not on the watch/);
});

test('whoever goes with Payung travels as fast as Payung', () => {
  const time = (...ids) => { const { night, call } = calls([[kase({ dark: 5 }, 2), 'h9']]), from = night.t; night.send(call.id, ids); until(night, 'arrive', call.id); return night.t - from; };
  const far = HOUSES[8].travel;
  assert.ok(Math.abs(time('laci', 'gorden') - far / 0.7) < 0.25, 'the slow one decides'); assert.ok(Math.abs(time('laci', 'payung') - far / 1.3) < 0.25);
});

test('everyone who went with Bantal rests half as long', () => {
  for (const id of ['remah', 'bantal']) {
    const { night, call } = calls([[kase(SURE, 2)]]), m = mate(night, id);
    play(night, call, ['remah', 'bantal']); until(night, 'back', id);
    const from = night.t; until(night, 'rested', id); assert.ok(Math.abs(night.t - from - TUNE.rest / 2) < 0.25, id);
  }
});

test('Akar can be sent on from the road, skips its rest, and arrives sooner', () => {
  const { night, list } = calls([[kase(SURE), 'h12'], [kase(SURE), 'h13']]), akar = mate(night, 'akar');
  night.send(list[0].id, ['akar']); assert.match(night.canSend(list[1].id, ['akar']).why, /still out/); until(night, 'ready', list[0].id); assert.equal(akar.free, false);
  night.open(list[0].id); assert.equal(akar.state, 'back'); assert.equal(akar.free, true); night.step(1);
  assert.equal(night.send(list[1].id, ['akar']).length, 1); assert.equal(akar.places.length, 1); assert.ok(akar.places[0].t01 > 0.5 && akar.places[0].t01 <= TUNE.short);
  const from = night.t; until(night, 'arrive', list[1].id); assert.ok(night.t - from < (HOUSES[12].travel / M.akar.pace) * 0.5);
  until(night, 'ready', list[1].id); night.open(list[1].id); until(night, 'back', 'akar'); assert.equal(akar.state, 'resting', 'unless it does come home');
  const k = calls([[kase(SURE), 'h12'], [kase(SURE), 'h13']]); play(k.night, k.list[0], ['kipas']); assert.match(k.night.canSend(k.list[1].id, ['kipas']).why, /still out/);
});

test('Akar shaken twice goes home first', () => {
  const { night, list } = calls([[kase({ noise: 9 }), 'h12'], [kase(SURE), 'h13']]), akar = mate(night, 'akar');
  akar.shaken = true; play(night, list[0], ['akar']); assert.equal(akar.free, false); assert.match(night.canSend(list[1].id, ['akar']).why, /enough/);
});

// ---- the rules of sending
test('it says why somebody cannot go', () => {
  const { night, list } = calls([[kase({ dark: 5 }), 'h1'], [kase({ dark: 5 }, 2), 'h2'], [kase({ dark: 5 }, 3), 'h3']]), why = (c, ...ids) => night.canSend(c.id, ids).why;
  assert.match(why(list[0], 'gorden', 'kipas'), /Only one/); assert.match(why(list[1], 'gorden', 'kipas', 'laci'), /Only two/); assert.match(why(list[2], 'gorden', 'kipas', 'laci', 'akar'), /Only three/);
  assert.equal(night.canSend(list[2].id, ['gorden', 'kipas', 'laci']).ok, true); assert.match(why(list[0]), /Pick/); assert.match(why(list[0], 'gorden', 'gorden'), /twice/);
  assert.match(why(list[0], 'nobody'), /Nobody/); assert.match(night.canSend('c99', ['gorden']).why, /Nobody/); assert.deepEqual(night.send('c99', ['gorden']), []);
  night.send(list[0].id, ['gorden']); assert.match(why(list[0], 'kipas'), /already on it/); assert.match(why(list[1], 'gorden'), /still out/);
});

test('patience stops once somebody is on the way, and runs out if nobody is', () => {
  const { night, list } = calls([[kase({ dark: 5 }), 'h14'], [kase({ dark: 5 }), 'h2']]);
  list[0].left = 3; list[1].left = 6; assert.ok(night.canSend(list[0].id, ['laci']).ok, 'far away is not a reason to refuse'); night.send(list[0].id, ['laci']);
  const e = until(night, 'giveup', list[1].id); assert.ok(e.line); assert.equal(list[1].outcome, 'up'); near(list[0].left, 3); assert.equal(night.score().up, 1); assert.match(night.canSend(list[1].id, ['gorden']).why, /up for good/);
});

// ---- the night
test('the night is over when the time is up and every job has been opened', () => {
  const night = createNight({ n: 1, seed: 2 });
  while (night.t < night.length - 1) night.step(0.5);
  for (const c of night.calls) if (c.status !== 'done') rig(c, kase(SURE));
  const last = night.calls.at(-1); Object.assign(last, { status: 'waiting', outcome: null }); rig(last, kase(SURE)); night.calls.filter((c) => c !== last).forEach((c) => Object.assign(c, { status: 'done', outcome: 'up' }));
  night.send(last.id, ['remah']); until(night, 'ready', last.id); night.step(60); assert.equal(night.over, false, 'it waits for you');
  night.open(last.id); assert.equal(night.over, false, 'first the page shows how it went'); assert.deepEqual(night.step(1), [{ type: 'over' }]); assert.equal(night.over, true); assert.deepEqual(night.step(1), []);
  assert.match(night.canSend(last.id, ['remah']).why, /over/); const s = night.score(); assert.deepEqual([s.asleep, s.up, s.seen, s.moons], [1, NIGHTS[0].calls - 1, NIGHTS[0].calls, 0]);
});

test('moons', () => assert.deepEqual([0, 0.34, 0.35, 0.59, 0.6, 0.79, 0.8, 1].map(moonsFor), [0, 0, 1, 1, 2, 2, 3, 3]));

test('the same seed gives the same night, whatever the player does', () => {
  const run = (seed, dt, n = 6, act) => {
    const night = createNight({ n, seed });
    for (let t = 0; t < 185; t += dt) { night.step(dt); if (act) for (const c of night.calls) { if (c.status === 'waiting') night.send(c.id, night.crew.filter((m) => m.free).slice(0, 1).map((m) => m.id)); if (c.status === 'twist') night.choose(c.id, 0); night.open(c.id); } }
    return night.calls.map((c) => [c.id, c.case.id, Math.round(c.patience * 100)]);
  };
  assert.deepEqual(run(4, 0.1), run(4, 0.1)); assert.deepEqual(run(4, 0.1), run(4, 1)); assert.deepEqual(run(4, 0.25), run(4, 0.25, 6, true)); assert.notDeepEqual(run(4, 0.1), run(5, 0.1));
  assert.deepEqual(run(4, 0.25, 8), run(4, 0.25, 8));
});

test('each night brings what it promises, and nobody twice', () => {
  for (let n = 1; n <= 7; n++) for (let seed = 1; seed <= 15; seed++) {
    const night = createNight({ n, seed }), plan = NIGHTS[n - 1], many = [0, 0];
    while (!night.over) { night.step(1); const open = night.calls.filter((c) => c.status !== 'done').map((c) => c.houseId); assert.equal(new Set(open).size, open.length); }
    assert.equal(night.calls.length, plan.calls); assert.equal(new Set(night.calls.map((c) => c.case.id)).size, plan.calls); assert.ok(night.calls.every((c) => c.case.min <= n));
    night.calls.forEach((c) => { if (c.slots > 1) many[c.slots - 2]++; }); assert.ok(many[0] >= plan.twos && many[1] === plan.threes, `night ${n}: ${many}`);
    assert.equal(night.calls.filter((c) => c.twist).length, plan.twists); assert.ok(night.calls[0].slots === 1 && !night.calls[0].twist && night.t < 250);
  }
});

test('kids from earlier nights stay away while there is anybody new', () => {
  const met = CALLS.filter((c) => c.min === 1).slice(0, 5).map((c) => c.id); let again = 0;
  for (let seed = 1; seed <= 30; seed++) { const night = createNight({ n: 1, seed, met }); while (!night.over) night.step(1); again += night.calls.filter((c) => met.includes(c.case.id)).length; }
  assert.ok(again < 15, `${again}`);
});

test('the Long Night gets busier and ends when five kids are up', () => {
  const night = createNight({ n: 8, seed: 1 }); assert.equal(night.endless, true); assert.equal(night.lives, 5);
  const ev = []; while (!night.over) ev.push(...night.step(0.5)); assert.equal(ev.at(-1).type, 'over'); assert.equal(night.score().up, 5); assert.equal(night.lives, 0);
  const calm = createNight({ n: 8, seed: 1 }), at = [];
  while (calm.t < 900) { for (const e of calm.step(0.5)) if (e.type === 'call') at.push(calm.t); calm.calls.forEach((c) => { if (c.status === 'waiting') Object.assign(c, { status: 'done', outcome: 'sleep' }); }); }
  assert.ok(at.filter((t) => t > 300 && t <= 420).length > at.filter((t) => t <= 120).length * 1.4); assert.ok(calm.calls.length > CALLS.length / 2 && calm.score().moons === 3);
  assert.ok(calm.calls.some((c) => c.slots === 3));
});

test('nothing breaks on odd input', () => {
  const night = createNight({ n: 3, seed: 1 });
  for (const dt of [0, -1, NaN, undefined]) assert.deepEqual(night.step(dt), []);
  assert.equal(night.choose('nope', 0).ok, false); assert.equal(night.open('nope'), null); assert.equal(night.score().share, 0); assert.equal(IDS.length, 5);
});

test('reading the clue beats strength, and both leave luck behind by the end', () => {
  const t = table(60, 7);
  for (let n = 1; n <= 7; n++) {
    const [r, s, c, g] = ['random', 'strongest', 'careless', 'reader'].map((k) => t[k][n - 1]);
    const say = `night ${n}: random ${r.moons.toFixed(2)} strongest ${s.moons.toFixed(2)} careless ${c.moons.toFixed(2)} reader ${g.moons.toFixed(2)}`;
    assert.ok(g.moons >= (n < 6 ? 2.25 : 1.9), say); assert.ok(r.moons <= (n > 1 ? 1.1 : 1.4), say);
    if (n > 1) assert.ok(g.share > s.share + 0.15, say);
    if (n < 5) assert.ok(c.share > s.share + 0.08 && c.moons > s.moons + 0.2, say);
    if (n < 4) assert.ok(c.moons >= 1.4 && c.moons <= 2.2, say);
  }
  assert.ok(t.reader[3].torn > 0.2, `night 4: somebody better is busy for ${t.reader[3].torn} of the jobs`);
});
