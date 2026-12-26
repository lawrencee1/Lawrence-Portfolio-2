// The real calls: that they make sense, that there are enough of them, and that the nights are hard but fair.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WATCH, HOUSES, NIGHTS } from '../js/crew.js';
import { IDS } from './fixtures.mjs';
import { theCalls, campaign, table, singles } from './sim.mjs';

const { calls, real } = await theCalls(), skip = real ? false : 'js/calls.js is not there yet';
const by = Object.fromEntries(calls.map((c) => [c.id, c])), kin = WATCH.map((m) => m.id);

test('every call is complete', { skip }, () => {
  assert.equal(new Set(calls.map((c) => c.id)).size, calls.length);
  for (const c of calls) {
    const say = (ok, what) => assert.ok(ok, `${c.id}: ${what}`), amount = (v) => Number.isInteger(v) && v >= 1 && v <= 10;
    say(HOUSES.some((h) => h.id === c.house), 'house'); say(c.caller?.name && c.title && c.said, 'words'); say(c.need?.length === 5 && c.need.every(amount), 'need'); say(Number.isInteger(c.slots) && c.slots >= 1 && c.slots <= 4, 'places');
    say(c.wait >= 20 && c.wait <= 60 && c.work >= 8 && c.work <= 20, 'times'); say(c.min >= 1 && (c.max ?? 9) >= c.min, 'nights'); const marks = c.todo.join(' ').match(/\*[^*]+\*/g) || []; say(marks.length >= 1 && marks.length <= 4, 'marked words');
    if (c.limit) say(IDS.includes(c.limit.ability) && c.limit.text && c.limit.max >= c.need[IDS.indexOf(c.limit.ability)] - 1, 'limit'); if (c.mark) say(IDS.includes(c.mark.ability) && amount(c.mark.min) && c.mark.text, 'mark');
    if (c.about) say(kin.includes(c.about), 'about');
    for (const o of c.choice?.options || []) say(o.label && o.ok && (o.who ? kin.includes(o.who) : IDS.includes(o.ability) && amount(o.need) && o.bad), `option ${o.label}`);
    if (c.choice) say(c.choice.text && c.choice.options.some((o) => !o.who), 'choice');
    if (c.when) say(by[c.when.call] && by[c.when.call].min <= (c.max ?? 9), 'when'); for (const id of Object.values(c.after || {})) say(by[id] && (by[id].max ?? 9) >= c.min, `after ${id}`);
  }
});
test('no monster is the best single pick for more than a third of the one-place calls of a night', { skip }, () => {
  for (const { n, wins } of singles(calls)) assert.ok(wins[0].share <= 1 / 3 + 1e-9, `night ${n}: ${wins[0].id} ${Math.round(wins[0].share * 100)}%, closest first: ${wins[0].calls.join(' ')}`);
});
test('nobody calls twice in seven nights', { skip }, () => {
  for (const player of ['sensible', 'reckless']) for (let seed = 1; seed < 7; seed++) {
    const seen = campaign(player, seed, calls).slice(0, 7).flatMap((n) => [...n.review.worked, ...n.review.wrong, ...n.review.missed]);
    assert.equal(seen.length, NIGHTS.reduce((t, n) => t + n.calls, 0)); assert.equal(new Set(seen).size, seen.length, `${player} ${seed}`);
  }
});
test('hard but fair: sensible does well enough, the others clearly do not', { skip }, () => {
  const rows = table(calls, 16), share = (who, from, to) => { const r = rows[who].slice(from - 1, to); return r.reduce((t, x) => t + x.worked, 0) / r.reduce((t, x) => t + x.seen, 0); };
  const early = share('sensible', 1, 2), late = share('sensible', 3, 7); assert.ok(early > 0.7 && early < 0.9, `early ${early}`); assert.ok(late > 0.62 && late < 0.8, `late ${late}`);
  for (const who of ['reckless', 'biggest']) assert.ok(share(who, 1, 7) < share('sensible', 1, 7) - 0.25, who); assert.ok(share('random', 1, 7) < 0.4, 'random');
  const hurt = rows.sensible.slice(2, 7).reduce((t, x) => t + x.hurt, 0) / 5; assert.ok(hurt > 1 && hurt < 4.5, `hurt ${hurt}`);
});
