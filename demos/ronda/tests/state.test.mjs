import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, loadSave, saveSave, crewFor, applyNight, spend, COST, KEY } from '../js/state.js';
import { MONSTERS } from '../js/content.js';

const box = (text) => { const m = new Map(text === undefined ? [] : [[KEY, text]]); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), m }; };
const score = (moons, share = moons / 3, practice = 6) => ({ moons, share, practice, asleep: practice, seen: 9 });

test('a save comes back as it went in', () => {
  const s = freshSave(), b = box();
  applyNight(s, 1, score(2)); s.seenHelp = true;
  assert.equal(saveSave(b, s), true); assert.deepEqual(loadSave(b), s);
});

test('broken, old or missing saves never throw', () => {
  for (const t of [undefined, '', '{', 'null', '[]', '5', '"hi"', '{"crew":5,"nights":[1],"next":"x","practice":-3}', '{"crew":{"gorden":{"skills":[9,"a",null],"candles":99}}}']) {
    const s = loadSave(box(t));
    assert.equal(s.next, 1); assert.equal(s.practice, 0); assert.equal(Object.keys(s.crew).length, 8);
    for (const m of MONSTERS) assert.ok(s.crew[m.id].skills.length === 5 && s.crew[m.id].skills.every((v, i) => v >= m.skills[i] && v <= 5) && [3, 4].includes(s.crew[m.id].candles));
  }
  assert.deepEqual(loadSave(null), freshSave()); assert.equal(saveSave(null, freshSave()), false);
  assert.equal(saveSave({ setItem() { throw new Error('full'); } }, freshSave()), false);
  assert.deepEqual(loadSave({ getItem() { throw new Error('private'); } }), freshSave());
});

test('the next night always opens, the best night counts, practice adds up', () => {
  const s = freshSave();
  assert.equal(applyNight(s, 1, score(0)), s); assert.equal(s.next, 2);
  applyNight(s, 1, score(3)); applyNight(s, 1, score(1)); assert.equal(s.nights[1].moons, 3); assert.equal(s.next, 2); assert.equal(s.practice, 18);
  applyNight(s, 7, score(1)); assert.equal(s.next, 8); applyNight(s, 8, score(1)); assert.equal(s.next, 8);
  applyNight(s, 8, { ...score(0), asleep: 30 }); applyNight(s, 8, score(0)); assert.equal(s.nights[8].asleep, 30);
});

test('practice buys a skill or a 4th candle, and says why not', () => {
  const s = freshSave(); s.practice = 50;
  assert.equal(spend(s, 'gorden', 'dark').ok, true); assert.equal(s.crew.gorden.skills[0], 5); assert.equal(s.practice, 50 - COST.skill);
  assert.match(spend(s, 'gorden', 'dark').why, /better/); assert.equal(s.practice, 50 - COST.skill);
  assert.equal(spend(s, 'gorden', 'candle').ok, true); assert.equal(s.crew.gorden.candles, 4); assert.equal(spend(s, 'gorden', 'candle').ok, false);
  assert.equal(spend(s, 'nobody', 'dark').ok, false); assert.equal(spend(s, 'gorden', 'juggling').ok, false);
  s.practice = 1; const r = spend(s, 'remah', 'noise'); assert.equal(r.ok, false); assert.match(r.why, /takes 5 practice/); assert.equal(r.save, s);
  assert.equal(MONSTERS[0].skills[0], 4, 'the originals stay as they were');
});

test('the crew for a night is who is on, with what they have learned', () => {
  const s = freshSave(); s.practice = 20; spend(s, 'bantal', 'dark'); spend(s, 'kipas', 'candle');
  const c = crewFor(s, 1); assert.deepEqual(c.map((m) => m.id), ['gorden', 'remah', 'kipas', 'bantal']);
  assert.equal(c[3].skills[0], 3); assert.equal(c[2].candles, 4); c[0].skills[0] = 0; assert.equal(s.crew.gorden.skills[0], 4);
  assert.equal(crewFor(s, 5).length, 8); assert.equal(crewFor(s, 8).length, 8); assert.equal(crewFor(s, 12).length, 8);
});
