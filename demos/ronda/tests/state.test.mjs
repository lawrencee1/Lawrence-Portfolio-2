import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, loadSave, saveSave, crewFor, bondsOf, finishNight, letGo, teach, spend, bonus, KEY } from '../js/state.js';
import { createNight, experience } from '../js/rules.js';
import { WATCH, NIGHTS } from '../js/crew.js';
import { book, start, until, who } from './fixtures.mjs';

const box = (start = {}) => { const m = new Map(Object.entries(start)); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const copy = (x) => JSON.parse(JSON.stringify(x)), BOOK = book();
// plays a night to its end: sends whoever is free, or nobody
function play(save, n, { idle = false, seed = 3, before } = {}) {
  const night = createNight({ n, crew: crewFor(save, n), bonds: bondsOf(save), calls: BOOK, history: save.history, refuse: save.refuse, seed });
  until(night, () => {
    if (idle) return night.over;
    const c = night.calls.find((x) => x.status === 'waiting'), free = night.crew.filter((m) => m.free && !m.hurt).slice(0, c?.slots);
    if (c && free.length && night.canSend(c.id, free.map((m) => m.id)).ok) night.send(c.id, free.map((m) => m.id));
    const q = night.calls.find((x) => x.status === 'choice'), r = night.calls.find((x) => x.status === 'ready'); if (q) night.choose(q.id, 0); if (r) night.open(r.id);
    return night.over;
  }, 1500);
  before?.(night);
  return night;
}
const settle = (save, end) => { if (end.cut) letGo(save, end.cut[0]); if (end.teach) teach(save, end.teach[0]); };

test('a save comes back as it went in, with the notes of the page', () => {
  const s = freshSave(), b = box(); finishNight(s, play(s, 1)); s.told = { first: true, talk: ['a'] }; s.extra = 5; s.muted = true;
  assert.equal(saveSave(b, s), true); assert.deepEqual(loadSave(b), s); assert.deepEqual(Object.keys(loadSave(b).history), Object.keys(s.history));
});
test('a save of the older game keeps only the sound setting', () => {
  const old = JSON.stringify({ v: 2, next: 6, muted: true, nights: { 1: { moons: 3 } }, crew: { gorden: { skills: [5, 1, 1, 1, 1], level: 4 } } });
  assert.deepEqual(loadSave(box({ 'ronda.v1': old })), { ...freshSave(), muted: true }); assert.deepEqual(loadSave(box({ [KEY]: old })), { ...freshSave(), muted: true });
});
test('broken or missing saves never throw and always give a game that runs', () => {
  const ok = freshSave(), bad = { ...copy(ok), next: 99, bonds: { 'gorden+zzz': 4, 'kipas+gorden': 2, a: 1 }, history: { x: 'ok', y: 'no' }, refuse: { who: 'zzz' }, due: { cut: ['laci', 5], teach: 'x' }, nights: { 1: 5, 2: { grade: 'Z', worked: 'a' } } };
  bad.crew.gorden = { stats: [99, 'a', null, -4, 2], rank: -1, xp: 1e9, points: 'x', still: 'yes' }; bad.crew.laci = 7;
  for (const t of ['', '{', 'null', '[]', '5', '"hi"', '{"v":2}', '{"v":2,"crew":5}', '{"v":2,"crew":{"gorden":{"stats":5}}}', JSON.stringify(bad)]) {
    const s = loadSave(box({ [KEY]: t })); for (const n of [1, 5, 8]) { assert.equal(crewFor(s, n).length, n === 1 ? 5 : 8); createNight({ n, crew: crewFor(s, n), bonds: bondsOf(s), calls: BOOK, history: s.history, refuse: s.refuse }).step(5); }
  }
  const s = loadSave(box({ [KEY]: JSON.stringify(bad) })); assert.deepEqual(s.crew.gorden.stats, [10, 4, 1, 0, 2]); assert.deepEqual([s.crew.gorden.rank, s.crew.gorden.xp, s.crew.gorden.still], [1, 9, false]); assert.deepEqual(s.bonds, { 'gorden+kipas': 2 }); assert.deepEqual(s.history, { x: 'ok' }); assert.equal(s.refuse, null); assert.equal(s.due.cut, null); assert.equal(s.nights[2].grade, 'E');
  assert.deepEqual(loadSave({ getItem() { throw new Error('no'); } }), freshSave()); assert.deepEqual(loadSave(null), freshSave()); assert.equal(saveSave({ setItem() { throw new Error('full'); } }, ok), false);
});
test('a finished night is written once: crew, bonds, history, the record, and the next night opens', () => {
  const s = freshSave(), night = play(s, 1), end = finishNight(s, night); assert.equal(s.next, 2); assert.equal(end.save, s); assert.equal(Object.keys(s.history).length, 8); assert.ok(Object.keys(s.bonds).length);
  assert.deepEqual(s.nights[1], { grade: end.review.grade, worked: end.review.worked.length, wrong: end.review.wrong.length, missed: end.review.missed.length }); for (const m of night.crew) assert.deepEqual([s.crew[m.id].rank, s.crew[m.id].xp], [m.rank, m.xp]);
  const was = copy(s), again = finishNight(s, night); assert.deepEqual(copy(s), was, 'the same night again changes nothing'); assert.deepEqual([again.cut, again.teach, again.review.bonus], [null, null, false]);
  finishNight(s, play(s, 1, { seed: 9 })); assert.deepEqual(copy(s), was, 'nor does playing it once more');
  const half = createNight({ n: 2, crew: crewFor(s, 2), calls: BOOK }); half.step(60); finishNight(s, half); assert.deepEqual(copy(s), was, 'nor does half a night');
});
test('history is in the order things ended, and a call that comes again moves to the end', () => {
  const s = freshSave(); s.next = 2; const night = play(s, 2); s.history = { [night.log.at(-1)[0]]: 'bad', other: 'ok' }; finishNight(s, night); assert.deepEqual(Object.entries(s.history), [['other', 'ok'], ...night.log]);
});
test('the first power comes with the second night on the watch', () => {
  const s = freshSave(), has = (n) => crewFor(s, n).filter((m) => m.power1).map((m) => m.id); assert.deepEqual(has(1), []); assert.deepEqual(has(2), NIGHTS[0].crew); assert.deepEqual(has(3), NIGHTS[1].crew); assert.equal(has(4).length, 8); assert.equal(has(8).length, 8);
});
test('a newcomer starts level with the last one on the watch', () => {
  const s = freshSave(); finishNight(s, play(s, 1)); const least = Math.min(...NIGHTS[0].crew.map((id) => experience(s.crew[id]))); assert.equal(experience(s.crew.potret), least); assert.equal(s.crew.potret.points, s.crew.potret.rank - 1); assert.deepEqual(s.crew.potret.stats, start('potret')); assert.equal(experience(s.crew.laci), 0, 'not before its first night');
});
test('after night 3 one of the two that worked hardest goes still, and its friend feels it', () => {
  const s = freshSave(); let end; for (let n = 1; n <= 3; n++) { end = finishNight(s, play(s, n)); if (end.teach) teach(s, end.teach[0]); }
  const most = NIGHTS[1].crew.map((id) => s.crew[id].jobs * 1000 + experience(s.crew[id])).sort((a, b) => b - a); assert.ok(most[0] > 2000); assert.deepEqual(end.cut.map((id) => s.crew[id].jobs * 1000 + experience(s.crew[id])), most.slice(0, 2)); assert.equal(end.teach, null);
  const fresh = freshSave(); fresh.next = 3; const late = play(fresh, 3, { idle: true, before: (n) => { who(n, 'laci').jobs = 9; who(n, 'akar').jobs = 9; who(n, 'remah').jobs = who(n, 'bantal').jobs = 2; who(n, 'bantal').xp = 4; who(n, 'gorden').xp = 9; } });
  assert.deepEqual(finishNight(fresh, late).cut, ['bantal', 'remah'], 'jobs, then experience, and nobody who came that night');
  const b = box(); saveSave(b, s); assert.deepEqual(loadSave(b).due.cut, end.cut, 'still to decide after a reload');
  assert.equal(letGo(s, WATCH.find((m) => !end.cut.includes(m.id)).id).ok, false);
  s.due.cut = ['laci', 'akar']; s.crew.potret.stats = [1, 3, 1, 5, 1]; s.crew.laci.stats = [5, 2, 1, 2, 2]; const r = letGo(s, 'laci'); assert.deepEqual([r.ok, r.inherits], [true, { id: 'potret', ability: 'might' }]); assert.deepEqual(s.crew.potret.stats, [2, 3, 1, 5, 1]);
  assert.equal(s.crew.laci.still, true); assert.deepEqual(s.refuse, { who: 'potret', night: 4 }); assert.equal(letGo(s, 'akar').ok, false, 'only one');
  const four = createNight({ n: 4, crew: crewFor(s, 4), calls: BOOK, refuse: s.refuse }); assert.equal(who(four, 'laci').state, 'still'); assert.equal(who(four, 'potret').refuses, true); assert.equal(spend(s, 'laci', 'might').ok, false);
  finishNight(s, play(s, 4)); assert.equal(s.crew.laci.still, true, 'for good'); assert.ok(!s.due.teach.includes('laci'));
  const full = freshSave(); full.due.cut = ['laci', 'akar']; full.crew.potret.stats = [10, 3, 1, 5, 1]; full.crew.laci.stats = [9, 8, 1, 2, 2]; assert.equal(letGo(full, 'laci').inherits.ability, 'nerve', 'no more than 10');
});
test('after nights 2, 4 and 6 one of two learns, and the other never asks again', () => {
  const s = freshSave(), offered = []; for (let n = 1; n <= 6; n++) { const end = finishNight(s, play(s, n)); assert.equal(!!end.teach, [2, 4, 6].includes(n), `night ${n}`); if (end.teach) { assert.equal(end.teach.length, 2); offered.push(...end.teach); assert.equal(teach(s, 'nobody').ok, false); assert.equal(teach(s, end.teach[1]).ok, true); assert.equal(s.crew[end.teach[1]].power2, true); assert.equal(s.crew[end.teach[0]].power2, false); assert.equal(teach(s, end.teach[0]).ok, false); } if (end.cut) letGo(s, end.cut[0]); }
  assert.equal(new Set(offered).size, 6); assert.equal(s.next, 7);
});
test('down on two nights running, or late, is a scar for good, and the bell in time saves it', () => {
  const down = (id) => (night) => { who(night, id).down = true; }, s = freshSave(); finishNight(s, play(s, 1, { idle: true, before: down('gorden') })); assert.equal(s.crew.gorden.downs, 1); assert.deepEqual(s.crew.gorden.stats, start('gorden'));
  const end = finishNight(s, play(s, 2, { idle: true, before: down('gorden') })); assert.deepEqual(end.scars, ['gorden']); assert.deepEqual(s.crew.gorden.stats, [2, 3, 1, 2, 2]); assert.deepEqual([s.crew.gorden.scar, s.crew.gorden.downs], [1, 0]); assert.deepEqual(crewFor(s, 3)[0].stats, [2, 3, 1, 2, 2]);
  settle(s, end); settle(s, finishNight(s, play(s, 3, { idle: true, before: down('kipas') }))); settle(s, finishNight(s, play(s, 4, { idle: true }))); settle(s, finishNight(s, play(s, 5, { idle: true, before: down('kipas') }))); assert.equal(s.crew.kipas.scar, 0, 'not two running');
  assert.deepEqual(finishNight(s, play(s, 6, { idle: true, before: down('remah') })).scars, ['remah']); s.crew.remah.scar = 2; const last = finishNight(s, play(s, 7, { idle: true, before: down('remah') })); assert.deepEqual(last.stilled, ['remah']); assert.equal(s.crew.remah.still, true, 'broken too often'); assert.equal(s.next, 8);
});
test('points and the extra one', () => {
  const s = freshSave(); assert.equal(spend(s, 'gorden', 'might').ok, false); s.crew.gorden.points = 1; assert.equal(spend(s, 'gorden', 'zzz').ok, false); assert.equal(spend(s, 'gorden', 'might').ok, true); assert.deepEqual([s.crew.gorden.stats[0], s.crew.gorden.points], [3, 0]);
  assert.equal(bonus(s, 'gorden', 'might').ok, false); s.due.bonus = true; s.crew.gorden.stats[0] = 10; const r = bonus(s, 'gorden', 'might'); assert.equal(r.ok, false); assert.equal(r.save, s); assert.equal(s.due.bonus, true); assert.equal(bonus(s, 'bantal', 'comfort').ok, true); assert.equal(s.crew.bantal.stats[4], 6); assert.equal(bonus(s, 'bantal', 'comfort').ok, false);
});
test('the Long Night keeps only its best', () => {
  const s = freshSave(); s.next = 8; const was = copy(s), end = finishNight(s, play(s, 8)); assert.deepEqual([end.cut, end.teach, end.review.bonus], [null, null, false]); const best = s.nights[8]; assert.equal(best.worked, end.review.worked.length); assert.deepEqual({ ...copy(s), nights: {} }, was);
  finishNight(s, play(s, 8, { idle: true })); assert.deepEqual(s.nights[8], best);
});
