// Plays every night many times with a few kinds of player and prints how it went.
// node demos/ronda/tests/sim.mjs [campaigns] [--more: details per night]
import { createNight, shadow, coverage, IDS } from '../js/rules.js';
import { freshSave, crewFor, applyNight } from '../js/state.js';
import { MONSTERS } from '../js/content.js';

function rng(a) { return () => { a = (a + 0x6d2b79f5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
const pick = (list, r) => list[Math.floor(r() * list.length)];
const sum = (a) => a.reduce((x, y) => x + y, 0);
const waiting = (night) => night.calls.filter((c) => c.status === 'waiting').sort((a, b) => a.left - b.left);
export function teamsOf(list, slots) {
  const out = [];
  const add = (team, from) => { if (team.length) out.push(team); if (team.length < slots) for (let i = from; i < list.length; i++) add([...team, list[i]], i + 1); };
  add([], 0);
  return out;
}
const pace = Object.fromEntries(MONSTERS.map((m) => [m.id, m.pace]));

// what somebody who reads the marked words can guess: which fears, not how much of each
const guess = (call) => {
  if (call.read) return IDS.map((f) => call.case.need[f] || 0);
  const main = IDS.filter((f) => call.case.need[f] >= 2), size = [5.5, 10.5, 15.5][call.slots - 1] / main.length;
  return IDS.map((f) => (main.includes(f) ? size : 0));
};
const highest = (call, night) => { // the option whose word points at the team's longest finger
  const f = shadow(call.team.map((id) => night.crew.find((m) => m.id === id))).fingers;
  return call.twist.options.map((o, i) => [f[IDS.indexOf(o.fear)], i]).sort((a, b) => b[0] - a[0])[0][1];
};
const chance = (call, night, r) => Math.floor(r() * call.twist.options.length);

// wait, look: seconds of the clock lost around a slip and around opening a finished job. The page stops the clock while
// either is open, so these are small.
export const PLAYERS = {
  random: { wait: 1, look: 0.5, twist: chance, go(night, r) {
    const call = pick(waiting(night), r), free = night.crew.filter((m) => m.free);
    return call && free.length && [call, pick(teamsOf(free, call.slots), r)];
  } },
  // fills the room with whoever has the most skill in total
  strongest: { wait: 1, look: 0.5, twist: chance, go(night) {
    const call = waiting(night)[0], free = night.crew.filter((m) => m.free).sort((a, b) => sum(b.skills) - sum(a.skills));
    return call && free.length && [call, free.slice(0, call.slots)];
  } },
  // reads the first marked word, sends the best free one for that, and adds whoever is nearest
  careless: { wait: 4, look: 1, twist: chance, go(night, r) {
    const call = pick(waiting(night), r), free = night.crew.filter((m) => m.free);
    if (!call || !free.length) return null;
    const f = IDS.indexOf(Object.keys(call.case.need)[0]);
    free.sort((a, b) => b.skills[f] - a.skills[f]);
    return [call, free.slice(0, 1 + Math.floor(r() * call.slots))];
  } },
  // reads every marked word, minds pairs and shaken monsters, and waits a little when the right one is nearly back
  reader: { wait: 2, look: 1, twist: highest, go: (night) => careful(night, 0.12) },
};
export function careful(night, patience) {
  for (const call of waiting(night)) {
    const need = guess(call), rate = (t) => coverage(need, shadow(t).fingers) - 0.06 * (t.length - 1) - 0.004 * Math.max(...t.map((m) => 10 / pace[m.id]));
    const best = (list) => teamsOf(list, call.slots).map((t) => [rate(t), t]).sort((a, b) => b[0] - a[0])[0];
    const now = best(night.crew.filter((m) => m.free));
    const soon = best(night.crew.filter((m) => m.free || m.state === 'resting' || m.state === 'back'));
    if (soon && call.left > 14 && (!now || soon[0] > now[0] + patience)) continue;
    if (!now || (now[0] < 0.3 && call.left > 8)) continue;
    const kids = night.calls.filter((c) => c.status === 'waiting').length;
    if (!call.read && kids < 3 && call.slots > 1 && !now[1].some((m) => m.id === 'potret') && night.canRead(call.id).ok) { night.read(call.id); return 'read'; }
    return [call, now[1]];
  }
  return null;
}

// everybody spends points the same way: more of what the monster is already good at, then the next thing
export function practise(crew, train) {
  for (const m of crew) while (m.points > 0) {
    const order = IDS.map((f, i) => [m.skills[i], f]).sort((a, b) => b[0] - a[0]);
    const next = m.level % 3 ? order[0] : order[1];
    if (!train(m.id, next[0] < 8 ? next[1] : order.find((x) => x[0] < 8)[1]).ok) break;
  }
}

export function playNight(n, player, seed, crew) {
  const night = createNight({ n, crew, seed }), r = rng(seed * 31 + n), p = PLAYERS[player];
  const use = { size: 0, sent: 0, chance: 0, opened: 0, wait: 0, giveup: 0, shaken: 0, hiding: 0, short: 0, ticks: 0, twist: 0, twistOk: 0, torn: 0 };
  let busy = 0;
  while (!night.over && night.t < 3000) {
    for (const e of night.step(0.25)) {
      if (e.type === 'giveup') use.giveup++;
      if (e.type === 'call') { // is somebody clearly better out or resting just now?
        const call = night.calls.find((c) => c.id === e.callId), top = (list) => Math.max(0, ...teamsOf(list, call.slots).map((t) => coverage(call.case.need, shadow(t).fingers)));
        if (top(night.crew) > top(night.crew.filter((m) => m.free)) + 0.1) use.torn++;
      }
    }
    use.ticks++; if (night.crew.filter((m) => m.free).length < 2 && waiting(night).length) use.short++;
    if ((busy -= 0.25) > 0) continue;
    const twist = night.calls.find((c) => c.status === 'twist'), ready = night.calls.find((c) => c.status === 'ready');
    if (ready) {
      const o = night.open(ready.id); busy = p.look; use.opened++; use.chance += o.chance; use.shaken += o.shaken.length; use.hiding += o.hiding.length;
      if (o.only !== null) { use.twist++; use.twistOk += o.chance; }
      practise(night.crew, night.train);
    } else if (twist) { night.choose(twist.id, p.twist(twist, night, r)); busy = p.look; } else {
      const act = p.go(night, r);
      if (act === 'read') busy = 2;
      else if (act) {
        if (!night.send(act[0].id, act[1].map((m) => m.id)).length) continue;
        busy = p.wait; use.sent++; use.size += act[1].length; }
    }
  }
  return { ...night.score(), t: night.t, use, crew: night.crew };
}

export function campaign(player, seed, nights = 8) {
  const save = freshSave(), out = [];
  for (let n = 1; n <= nights; n++) {
    const s = playNight(n, player, seed * 100 + n, crewFor(save, n));
    out.push(s); applyNight(save, n, s, s.crew);
  }
  return out;
}

export function table(runs = 60, nights = 8, players = Object.keys(PLAYERS)) {
  const rows = {};
  for (const player of players) {
    const all = Array.from({ length: runs }, (_, i) => campaign(player, i + 1, nights));
    rows[player] = Array.from({ length: nights }, (_, i) => {
      const s = all.map((a) => a[i]), mean = (f) => sum(s.map(f)) / runs, use = (k) => mean((x) => x.use[k]);
      return { share: mean((x) => x.share), moons: mean((x) => x.moons), seen: mean((x) => x.seen), asleep: mean((x) => x.asleep), t: mean((x) => x.t),
        spread: [0, 1, 2, 3].map((k) => s.filter((x) => x.moons === k).length / runs), level: mean((x) => sum(x.crew.map((m) => m.level)) / x.crew.length),
        cover: use('chance') / use('opened'), size: use('size') / use('sent'), giveup: use('giveup'), shaken: use('shaken'), hiding: use('hiding'), short: use('short') / use('ticks'), torn: use('torn') / mean((x) => x.seen), twist: use('twistOk') / (use('twist') || 1) };
    });
  }
  return rows;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const runs = Number(process.argv[2]) || 100, rows = table(runs);
  console.log(`${runs} campaigns each. share asleep / average moons. Seven nights, then the Long Night (kids asleep).`);
  console.log('night'.padEnd(11) + [1, 2, 3, 4, 5, 6, 7].map((n) => String(n).padEnd(11)).join('') + 'long');
  for (const [name, r] of Object.entries(rows)) {
    console.log(name.padEnd(11) + r.slice(0, 7).map((x) => `${Math.round(x.share * 100)}% ${x.moons.toFixed(1)}`.padEnd(11)).join('') + `${r[7].asleep.toFixed(0)} ${r[7].moons.toFixed(1)}`);
  }
  if (process.argv.includes('--more')) for (const [name, r] of Object.entries(rows)) r.forEach((x, i) => console.log(name.padEnd(9), i + 1,
    `kids ${x.seen.toFixed(1)} cover ${Math.round(x.cover * 100)}% twist ${Math.round(x.twist * 100)}% team ${x.size.toFixed(1)} gaveup ${x.giveup.toFixed(1)} shaken ${x.shaken.toFixed(1)} hid ${x.hiding.toFixed(1)} short ${Math.round(x.short * 100)}% torn ${Math.round(x.torn * 100)}% level ${x.level.toFixed(1)} secs ${x.t.toFixed(0)} moons ${x.spread.map((v) => Math.round(v * 100)).join('/')}`));
}
