// Plays every night many times with a few kinds of player and prints how it went.
// node demos/ronda/tests/sim.mjs [runs] [--plain: nobody spends practice] [--more: details per night]
import { createNight, forecast, TUNE } from '../js/rules.js';
import { freshSave, crewFor, applyNight, spend } from '../js/state.js';
import { NIGHTS } from '../js/content.js';

function rng(a) { return () => { a = (a + 0x6d2b79f5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
const teamOf = (night, ids) => ids.map((id) => { const m = night.crew.find((x) => x.id === id); return { id, skills: m.skills, burnt: m.burnt }; });

// every team that may go to this call right now
function options(night, call) {
  const ids = night.crew.filter((m) => m.free).map((m) => m.id), out = [];
  const add = (t) => { if (night.canSend(call.id, t).ok) { out.push({ ids: t, half: false }); if (t.includes('payung')) out.push({ ids: t, half: true }); } };
  ids.forEach((a, i) => { add([a]); if (call.slots === 2) ids.slice(i + 1).forEach((b) => add([a, b])); });
  return out;
}
const odds = (night, call, o, seen) => forecast({ call, team: teamOf(night, o.ids), half: o.half, seen });
const open = (night) => night.calls.filter((c) => c.status === 'waiting').sort((a, b) => a.left - b.left);
const pick = (list, r) => list[Math.floor(r() * list.length)];

// `wait`: seconds a player needs to read a slip and decide. `go` sends at most one team.
export const PLAYERS = {
  random: { wait: 4, go(night, r) {
    const call = pick(open(night), r), o = call && pick(options(night, call), r);
    return o && [call, o];
  }, twist: (night, call, r) => Math.floor(r() * call.twist.options.length) },

  // sends whoever would give the biggest fright
  strongest: { wait: 4, go(night) {
    for (const call of open(night)) {
      const o = options(night, call).filter((x) => !x.half).map((x) => [odds(night, call, x).mid, x]).sort((a, b) => b[0] - a[0])[0];
      if (o) return [call, o[1]];
    }
  }, twist: best },

  // looks at the slip, not at the nerve or the candles, and is slow about it
  careless: { wait: 8, go(night, r) {
    const call = pick(open(night), r);
    if (!call) return;
    const list = options(night, call).map((x) => [odds(night, call, x), x]).filter(([f]) => f.mid > f.band[0] - 12 && f.mid < f.band[1] + 12);
    const o = pick(list.length ? list.map((x) => x[1]) : options(night, call), r);
    return o && [call, o];
  }, twist: (night, call, r) => Math.floor(r() * call.twist.options.length) },

  // only believes the dial: waits for a decent match, keeps the rare ones back, lets Potret read when it is free
  sensible: { wait: 6, go: (night) => sensible(night, false), twist: best },

  // the same player, who also reads the clue and gets it right three times in four
  reader: { wait: 7, go: (night) => sensible(night, true), twist: best },
};
function best(night, call) {
  const v = { likely: 2, even: 1, unlikely: 0 };
  return call.twist.options.map((_, i) => [v[night.optionOdds(call.id, i)], i]).sort((a, b) => b[0] - a[0])[0][1];
}
function sensible(night, reads) {
  for (const call of open(night)) {
    const gaps = call.seen.length < Object.keys(call.case.fears).length;
    const solved = reads && gaps && (call.id.charCodeAt(1) * 7 + night.seedling) % 4 !== 0;
    const seen = solved ? Object.keys(call.case.fears) : undefined;
    const list = options(night, call).map((o) => ({ o, f: odds(night, call, o, seen) }))
      .map((x) => ({ ...x, p: x.f.chance.sleep, v: x.f.chance.sleep - 0.1 * (x.o.ids.length - 1) - 0.1 * x.f.chance.wail }))
      .sort((a, b) => b.v - a.v);
    if (gaps && !solved && (!list.length || list[0].p < 0.7) && night.canRead(call.id).ok) return ['read', call];
    if (!list.length) continue;
    const need = call.left > 20 ? 0.75 : call.left > 13 ? 0.5 : 0.25;
    if (list[0].p >= need) return [call, list[0].o];
  }
}

export function playNight(n, player, seed, crew) {
  const night = createNight({ n, crew, seed }), r = rng(seed * 31 + n), p = PLAYERS[player];
  night.seedling = seed;
  let busy = 0;
  const count = { sleep: 0, giggle: 0, wail: 0, giveup: 0 };
  while (!night.over && night.t < 3000) {
    for (const e of night.step(0.25)) { if (e.type === 'result') count[e.outcome]++; if (e.type === 'giveup') count.giveup++; }
    for (const c of night.calls) if (c.status === 'twist') night.choose(c.id, p.twist(night, c, r)).forEach((e) => { if (e.type === 'result') count[e.outcome]++; });
    if ((busy -= 0.25) > 0) continue;
    const act = p.go(night, r);
    if (!act) continue;
    if (act[0] === 'read') { night.read(act[1].id); busy = 2; continue; }
    night.send(act[0].id, act[1].ids, { half: act[1].half });
    busy = p.wait;
  }
  return { ...night.score(), t: night.t, count };
}

// practice goes on the same modest list for everyone: a candle here, a skill there
const WISH = [['kipas', 'candle'], ['gorden', 'candle'], ['bantal', 'dark'], ['potret', 'candle'], ['laci', 'noise'], ['payung', 'candle'], ['bantal', 'crawl'], ['akar', 'candle'], ['laci', 'huge'], ['remah', 'candle']];
export function campaign(player, seed, practise = true) {
  const save = freshSave(), out = [];
  let w = 0;
  for (let n = 1; n <= 8; n++) {
    const s = playNight(n, player, seed * 100 + n, crewFor(save, n));
    out.push(s); applyNight(save, n, s);
    while (practise && w < WISH.length && spend(save, ...WISH[w]).ok) w++;
  }
  return out;
}

export function table(runs = 200, practise = true) {
  const rows = {};
  for (const player of Object.keys(PLAYERS)) {
    const all = Array.from({ length: runs }, (_, i) => campaign(player, i + 1, practise));
    rows[player] = Array.from({ length: 8 }, (_, i) => {
      const s = all.map((a) => a[i]), mean = (f) => s.reduce((x, y) => x + f(y), 0) / runs;
      return { share: mean((x) => x.share), moons: mean((x) => x.moons), seen: mean((x) => x.seen), asleep: mean((x) => x.asleep), t: mean((x) => x.t),
        spread: [0, 1, 2, 3].map((k) => s.filter((x) => x.moons === k).length / runs),
        wails: mean((x) => x.wails), giggles: mean((x) => x.count.giggle), giveups: mean((x) => x.count.giveup) };
    });
  }
  return rows;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const runs = Number(process.argv[2]) || 100, rows = table(runs, !process.argv.includes('--plain'));
  console.log(`${runs} campaigns each. share asleep / average moons. ${NIGHTS.length} nights, then the Long Night (kids asleep).`);
  console.log('night'.padEnd(11) + [1, 2, 3, 4, 5, 6, 7].map((n) => String(n).padEnd(11)).join('') + 'long');
  for (const [name, r] of Object.entries(rows)) {
    console.log(name.padEnd(11) + r.slice(0, 7).map((x) => `${Math.round(x.share * 100)}% ${x.moons.toFixed(1)}`.padEnd(11)).join('') + `${r[7].asleep.toFixed(0)} ${r[7].moons.toFixed(1)}`);
  }
  if (process.argv.includes('--more')) for (const name of Object.keys(rows)) rows[name].forEach((x, i) =>
    console.log(name, i + 1, `kids ${x.seen.toFixed(1)} wails ${x.wails.toFixed(1)} giggles ${x.giggles.toFixed(1)} gaveup ${x.giveups.toFixed(1)} secs ${x.t.toFixed(0)} moons0-3 ${x.spread.map((v) => Math.round(v * 100)).join('/')}`));
}
