// Made-up calls to test the rules with, so the tests do not depend on what the real ones say.
import { ABILITIES, WATCH, HOUSES, NIGHTS } from '../js/crew.js';
import { createNight } from '../js/rules.js';

export function rng(a) { return () => { a = (a + 0x6d2b79f5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
export const IDS = ABILITIES.map((a) => a.id);
export const start = (id) => WATCH.find((m) => m.id === id).start;

// One plain call, with anything changed that a test needs
export const call = (id, more = {}) => ({
  id, house: 'h1', caller: { name: `Kid ${id}`, who: '8' }, title: id, said: 'It is in here.', todo: ['*Hold* it.'], need: [2, 4, 1, 2, 2], slots: 1, wait: 40, work: 10, min: 1, ...more,
});
export const member = (id, more = {}) => ({ id, stats: start(id).slice(), rank: 1, xp: 0, points: 0, ...more });

// A whole book of them: each need is what some team could do, a little more every night
export function book(seed = 5, per = [11, 11, 12, 12, 13, 14, 15]) {
  const r = rng(seed), out = [], pick = (a) => a[Math.floor(r() * a.length)];
  per.forEach((count, i) => {
    for (let k = 0; k < count; k++) {
      const n = i + 1, slots = Math.min(4, 1 + Math.floor(r() * (n === 1 ? 2.2 : n < 4 ? 3 : 3.8))), team = NIGHTS[i].crew.slice().sort(() => r() - 0.5).slice(0, slots);
      const need = IDS.map((_, a) => Math.max(1, Math.min(10, Math.round(team.reduce((t, id) => t + start(id)[a], 0) * (0.85 + n * 0.05) + r() * 1.4 - 0.7))));
      const strong = need.map((v, a) => [v, a]).sort((x, y) => y[0] - x[0]).slice(0, slots === 1 ? 2 : 3).map((x) => x[1]);
      const c = call(`n${n}k${k}`, { house: HOUSES[(k * 5 + i * 3) % 14].id, need, slots, wait: Math.round(28 + r() * 26), work: Math.round(8 + r() * 10), min: n, max: Math.min(7, n + 2), todo: [strong.map((a) => `*${IDS[a]}*`).join(' ')] });
      if (n > 1 && r() < 0.25) c.choice = { text: 'It moves.', options: strong.slice(0, 2).map((a) => ({ label: IDS[a], ability: IDS[a], need: Math.max(2, need[a] - 1), ok: 'It worked.', bad: 'It did not.' })) };
      else if (n > 1 && r() < 0.15) { const low = need.indexOf(Math.min(...need)); c.limit = { ability: IDS[low], max: need[low] + 3, text: 'Not too much.' }; }
      out.push(c);
    }
    if (i) { // a kid from last night, because of how that went
      out.push(call(`n${i + 1}bad`, { house: out.find((c) => c.id === `n${i}k0`).house, min: i + 1, need: [4, 4, 2, 2, 5], slots: 2, when: { call: `n${i}k0`, was: 'missed' } }));
      out.push(call(`n${i + 1}next`, { house: 'h9', min: i + 1, need: [2, 5, 3, 5, 3], slots: 2 }));
      out.find((c) => c.id === `n${i}k1`).after = { ok: `n${i + 1}next` };
    }
  });
  return out;
}

// Runs the clock until something is true, and keeps what happened
export function until(night, test, max = 400) {
  const events = [];
  for (let t = 0; t < max && !test(); t += 0.1) events.push(...night.step(0.1));
  return events;
}
export const at = (night, id) => night.calls.find((c) => c.id === id);
export const who = (night, id) => night.crew.find((m) => m.id === id);
// One night with just these calls: sends, waits and opens in one go
export function solo(calls, more = {}) {
  const night = createNight({ n: 2, calls, seed: 7, ask: 1, ...more });
  night.do = (id, ids, { open, option } = {}) => {
    until(night, () => at(night, id)?.status === 'waiting');
    until(night, () => ids.every((x) => who(night, x).free));
    const sent = night.send(id, ids, { open });
    if (!sent.some((e) => e.type === 'left')) throw new Error(`not sent: ${night.canSend(id, ids).why}`);
    until(night, () => ['ready', 'choice'].includes(at(night, id).status));
    if (at(night, id).status === 'choice') { night.choose(id, option ?? night.choices(id)[0].index); until(night, () => at(night, id).status === 'ready'); }
    return night.open(id);
  };
  return night;
}
