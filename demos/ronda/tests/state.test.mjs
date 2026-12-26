import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, loadSave, saveSave, crewFor, applyNight, train, KEY } from '../js/state.js';
import { createNight } from '../js/rules.js';
import { MONSTERS } from '../js/content.js';

const box = (text) => { const m = new Map(text === undefined ? [] : [[KEY, text]]); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const score = (moons, share = moons / 3, asleep = 6) => ({ moons, share, asleep, seen: 9 });
const points = (s) => Object.values(s.crew).reduce((a, c) => a + c.points, 0);

test('a save comes back as it went in', () => {
  const s = freshSave(), b = box();
  applyNight(s, 1, score(2), [{ id: 'gorden', skills: [5, 0, 1, 1, 2], level: 2, xp: 1, points: 0 }]); s.met = ['sari']; s.taught = 3;
  assert.equal(saveSave(b, s), true); assert.deepEqual(loadSave(b), s);
});

test('a save from the first version keeps its nights, notes and skills, and its practice becomes points', () => {
  const crew = Object.fromEntries(MONSTERS.map((m) => [m.id, { skills: m.skills.slice(), candles: 3 }]));
  crew.bantal.skills[0] += 1; crew.kipas.candles = 4;
  const old = { v: 1, next: 4, practice: 43, muted: true, met: ['sari', 'putu'], taught: { read: true }, nights: { 1: { moons: 3, share: 1, asleep: 7, seen: 7 } }, crew };
  const s = loadSave(box(JSON.stringify(old)));
  assert.equal(s.v, 2); assert.equal(s.next, 4); assert.equal(s.muted, true); assert.deepEqual(s.met, old.met); assert.deepEqual(s.taught, old.taught);
  assert.deepEqual(s.nights, old.nights); assert.deepEqual(s.crew.bantal.skills, crew.bantal.skills);
  assert.equal(points(s), 8); assert.equal(s.crew.akar.points, 0, 'only those who have been on the watch'); assert.ok(s.crew.gorden.points === 2 && s.crew.laci.points === 1);
  assert.ok(!('practice' in s) && !('candles' in s.crew.kipas)); assert.ok(Object.values(s.crew).every((c) => c.level === 1 && c.xp === 0));
  const b = box(); saveSave(b, s); assert.deepEqual(loadSave(b), s, 'and only once');
});

test('broken or missing saves never throw', () => {
  for (const t of [undefined, '', '{', 'null', '[]', '5', '"hi"', '{"crew":5,"nights":[1],"next":"x","practice":-3}', '{"crew":{"gorden":{"skills":[99,"a",null],"level":-4,"xp":80,"points":"x"}}}']) {
    const s = loadSave(box(t));
    assert.equal(s.next, 1); assert.equal(points(s), 0); assert.equal(Object.keys(s.crew).length, 8);
    for (const m of MONSTERS) { const c = s.crew[m.id]; assert.ok(c.skills.length === 5 && c.skills.every((v, i) => v >= m.skills[i] && v <= 8) && c.level === 1 && c.xp <= 1); }
  }
  assert.deepEqual(loadSave(null), freshSave()); assert.equal(saveSave(null, freshSave()), false);
  assert.equal(saveSave({ setItem() { throw new Error('full'); } }, freshSave()), false);
  assert.deepEqual(loadSave({ getItem() { throw new Error('private'); } }), freshSave());
});

test('the next night always opens, the best night counts, and the crew keeps what it learned', () => {
  const s = freshSave();
  assert.equal(applyNight(s, 1, score(0)), s); assert.equal(s.next, 2);
  applyNight(s, 1, score(3)); applyNight(s, 1, score(1)); assert.equal(s.nights[1].moons, 3); assert.equal(s.next, 2);
  applyNight(s, 7, score(1)); assert.equal(s.next, 8); applyNight(s, 8, score(1)); assert.equal(s.next, 8);
  applyNight(s, 8, score(0, 0, 30)); applyNight(s, 8, score(3, 1, 4)); assert.equal(s.nights[8].asleep, 30);
  const night = createNight({ n: 5, crew: crewFor(s, 5), seed: 1 });
  Object.assign(night.crew[2], { level: 3, xp: 2, points: 1 }); night.crew[2].skills[2] += 1; night.crew[2].shaken = true;
  applyNight(s, 5, score(2), night.crew); assert.deepEqual(s.crew.kipas, { skills: night.crew[2].skills, level: 3, xp: 2, points: 1 });
});

test('points left over are spent between nights, and it says why not', () => {
  const s = freshSave(), from = MONSTERS[0].skills[0]; s.crew.gorden.points = 9 - from; assert.ok(from < 8);
  for (let v = from + 1; v <= 8; v++) { const r = train(s, 'gorden', 'dark'); assert.ok(r.ok && r.save === s); assert.equal(s.crew.gorden.skills[0], v); }
  assert.match(train(s, 'gorden', 'dark').why, /better/); assert.equal(s.crew.gorden.points, 1);
  assert.equal(train(s, 'gorden', 'juggling').ok, false); assert.equal(train(s, 'nobody', 'dark').ok, false); assert.match(train(s, 'remah', 'dark').why, /learn/);
  assert.equal(MONSTERS[0].skills[0], from, 'the originals stay as they were');
});

test('the crew for a night is who is on, with what they have learned', () => {
  const s = freshSave(); s.crew.bantal.points = 1; train(s, 'bantal', 'dark'); s.crew.kipas.level = 2;
  const was = (id) => MONSTERS.find((m) => m.id === id).skills[0], c = crewFor(s, 1); assert.deepEqual(c.map((m) => m.id), ['gorden', 'remah', 'kipas', 'bantal']);
  assert.equal(c[3].skills[0], was('bantal') + 1); assert.equal(c[2].level, 2); c[0].skills[0] = 0; assert.equal(s.crew.gorden.skills[0], was('gorden'));
  assert.equal(crewFor(s, 5).length, 8); assert.equal(crewFor(s, 12).length, 8);
});
