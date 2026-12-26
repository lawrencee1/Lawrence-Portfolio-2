import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import * as G from '../app/state.js';
import { HABITS, VISITORS, MOST } from '../app/content.js';

const at = (d, h = 10) => new Date(2026, 0, d, h).getTime(), key = d => G.dayKey(at(d));
const fresh = (n = 1) => { const s = G.newSave(at(1)); for (let i = 0; i < n; i++) G.addHabit(s, { title: 'Habit ' + i, after: 'I wake up', tiny: 'small' }, at(1)); return s; };

test('a late night counts as the evening before, and days cross months', () => {
  assert.equal(G.dayKey(at(5, 1)), '2026-01-04'); assert.equal(G.dayKey(at(5, 4)), '2026-01-05');
  assert.equal(G.addDays('2026-02-28', 1), '2026-03-01'); assert.equal(G.diffDays('2026-03-01', '2026-04-01'), 31);
});
test('a visit grows grass once a day, a habit grows one plant a day', () => {
  const s = fresh(); assert.ok(G.visit(s, at(1))); assert.ok(!G.visit(s, at(1, 20)));
  assert.ok(G.tick(s, 'h1', 'full', key(1))); assert.equal(G.tick(s, 'h1', 'full', key(1)), null);
  assert.deepEqual(G.garden(s).map(x => x.kind), ['grass', 'plant']); assert.ok(G.doneAll(s, key(1)));
});
test('the tiny version counts the same', () => { const s = fresh(); G.tick(s, 'h1', 'tiny', key(1)); assert.equal(G.count(s, 'h1'), 1); });
test('undo takes back one plant and gives the same spot again', () => {
  const s = fresh(); G.visit(s, at(1)); const a = G.tick(s, 'h1', 'full', key(1)).at; assert.ok(G.untick(s, 'h1', key(1)));
  assert.equal(G.garden(s).length, 1); assert.equal(G.tick(s, 'h1', 'full', key(1)).at, a); assert.ok(!G.untick(s, 'h9', key(1)));
});
test('missing days takes nothing away, and coming back gives a little extra, once', () => {
  const s = fresh(); G.visit(s, at(1)); G.tick(s, 'h1', 'full', key(1)); const before = JSON.stringify(G.garden(s));
  assert.ok(!G.wasAway(s, key(2))); assert.ok(G.wasAway(s, key(6))); assert.equal(JSON.stringify(G.garden(s)), before);
  assert.equal(G.tick(s, 'h1', 'full', key(6)).gift, true); assert.equal(G.garden(s).filter(x => x.kind === 'gift').length, 1);
  G.untick(s, 'h1', key(6)); assert.equal(JSON.stringify(G.garden(s)), before);
  G.tick(s, 'h1', 'full', key(6)); assert.equal(G.garden(s).filter(x => x.kind === 'gift').length, 1); assert.equal(G.tick(s, 'h1', 'full', key(7)).gift, false);
});
test('filling in the past brings no second welcome gift', () => { const s = fresh(); G.tick(s, 'h1', 'full', key(1)); G.tick(s, 'h1', 'full', key(9)); assert.equal(G.tick(s, 'h1', 'full', key(8)).gift, false); });
test('yesterday can be filled in, and nothing already growing moves', () => {
  const s = fresh(); G.tick(s, 'h1', 'full', key(1)); G.tick(s, 'h1', 'full', key(3)); const old = G.garden(s).map(x => x.at);
  G.tick(s, 'h1', 'full', key(2)); const now = G.garden(s).map(x => x.at); assert.ok(old.every(x => now.includes(x))); assert.equal(G.count(s, 'h1'), 3);
});
test('no two things ever share a spot', () => {
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, s = fresh(3);
  for (let i = 1; i < 400; i++) { const d = 1 + Math.floor(rnd() * 60), id = 'h' + (1 + Math.floor(rnd() * 3)); if (rnd() < 0.3) G.visit(s, at(d)); rnd() < 0.65 ? G.tick(s, id, 'full', key(d)) : G.untick(s, id, key(d)); const p = G.garden(s).map(x => x.at); assert.equal(new Set(p).size, p.length); assert.ok(p.every(x => x < s.next)); }
});
test('three habits at most, and a stopped one keeps what it grew', () => {
  const s = fresh(3); assert.equal(G.addHabit(s, { title: 'Four' }, at(1)), null); assert.equal(MOST, 3);
  G.tick(s, 'h2', 'full', key(1)); G.stopHabit(s, 'h2', at(2)); assert.equal(G.active(s).length, 2); assert.equal(G.total(s), 1); assert.equal(G.tick(s, 'h2', 'full', key(2)), null);
  assert.equal(G.addHabit(s, { title: 'New' }, at(2)).id, 'h4'); assert.equal(G.addHabit(s, { title: ' ' }, at(2)), null);
});
test('visitors arrive at their number and stay', () => {
  const s = fresh(); let came = []; for (let i = 1; i <= 100; i++) { const v = G.tick(s, 'h1', 'full', G.addDays('2026-01-01', i)).visitor; if (v) came.push(v.id); }
  assert.deepEqual(came, VISITORS.map(v => v.id)); assert.equal(G.visitors(s).length, VISITORS.length);
});
test('the question comes at 30, 44, 58 days', () => { assert.deepEqual(Array.from({ length: 70 }, (_, i) => i).filter(G.askAuto), [30, 44, 58]); });
test('a climb from the first Pelan becomes a garden, nothing lost', () => {
  const old = { v: 1, created: at(1), sound: false, quests: [1, 2, 3, 4].map(i => ({ id: 'q' + i, title: 'Q' + i, after: 'I wake up', tiny: 't', from: key(1), gone: null })), log: { [key(1)]: { q: { q1: { how: 'full' }, q4: { how: 'tiny' } } }, [key(3)]: { q: { q1: { how: 'full' } }, focus: 25 } } };
  const s = G.readSave(JSON.stringify(old), at(4)); assert.equal(G.total(s), 3); assert.equal(G.active(s).length, 3); assert.equal(s.habits.length, 4); assert.equal(s.sound, false); assert.equal(G.garden(s).length, 5);
  assert.deepEqual(G.readSave(JSON.stringify(s), at(4)), s);
});
test('saves survive a round trip, and damaged ones are repaired or refused', () => {
  const good = () => { const s = fresh(2); G.visit(s, at(1)); G.tick(s, 'h1', 'full', key(1)); G.tick(s, 'h2', 'tiny', key(4)); return JSON.parse(JSON.stringify(s)); };
  assert.deepEqual(G.readSave(JSON.stringify(good()), at(5)), good());
  for (const bad of ['', 'x', '[]', '{}', 'null', '{"v":9}', '{"v":2,"habits":{},"days":{}}', '{"v":2,"habits":[],"days":[]}', '{"v":1}']) assert.equal(G.readSave(bad, at(1)), null, bad);
  const harm = [s => { s.days[key(1)] = null; }, s => { s.days.x = {}; }, s => { s.days[key(2)] = {}; }, s => { s.days[key(1)].done = 5; }, s => { s.days[key(1)].done.h1 = 1; }, s => { s.days[key(1)].done.h1.at = 'a'; }, s => { s.days[key(4)].done.h2.at = 0; }, s => { s.habits.push(null, s.habits[0]); }, s => { s.habits[0].from = 4; }, s => { s.next = -3; }, s => { s.next = 1e300; }, s => { s.seen = 4; }, s => { s.sound = 'x'; }, s => { s.created = 'x'; }];
  harm.forEach((h, i) => { const s = good(); h(s); const r = G.readSave(JSON.stringify(s), at(5)); assert.ok(r, 'case ' + i); assert.deepEqual(G.readSave(JSON.stringify(r), at(5)), r, 'case ' + i); G.visit(r, at(6)); G.tick(r, 'h1', 'full', key(6)); const p = G.garden(r).map(x => x.at); assert.ok(p.every(Number.isInteger)); assert.equal(new Set(p).size, p.length, 'case ' + i); });
});
test('habits line up with the day, and evening ones wait for the evening', () => {
  const s = G.newSave(at(1)); for (const after of ['I get into bed', 'I pour my coffee', 'I finish lunch']) G.addHabit(s, { title: after, after }, at(1));
  assert.deepEqual(G.byDay(G.active(s)).map(h => h.id), ['h2', 'h3', 'h1']); const [bed, coffee] = s.habits;
  assert.ok(!G.isTime(bed, at(1, 9))); assert.ok(G.isTime(bed, at(1, 21))); assert.ok(G.isTime(bed, at(2, 1))); assert.ok(G.isTime(coffee, at(1, 9))); assert.ok(G.isTime({ after: 'I water the plants' }, at(1, 5))); assert.equal(G.when({ after: 'I get out of bed' })[1], 4);
});
test('undo finds the last tick of the day', () => { const s = fresh(3); G.tick(s, 'h2', 'full', key(1)); G.tick(s, 'h1', 'full', key(1)); assert.equal(G.latest(s, key(1)), 'h1'); assert.equal(G.latest(s, key(2)), null); });
test('the suggestions fit their fields', () => { for (const h of HABITS) { assert.ok(h.title.length <= 48 && h.tiny.length <= 48); assert.ok(G.when(h)[0], h.after); } });
test('the offline list names every file the app needs', () => {
  const root = new URL('../', import.meta.url), list = eval(readFileSync(new URL('sw.js', root), 'utf8').match(/const FILES = (\[[\s\S]*?\]);/)[1]);
  for (const f of list) assert.ok(existsSync(new URL(f, root)), f);
  for (const f of readdirSync(new URL('app/', root), { recursive: true })) if (f.endsWith('.js')) assert.ok(list.includes('app/' + f.replaceAll('\\', '/')), f);
});
