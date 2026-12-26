// Plays the seven nights many times with a few kinds of player and prints how it went.
// node demos/ronda/tests/sim.mjs [campaigns] [--fixtures: made-up calls] [--calls: how each call goes for the sensible player]
import { createNight, overlap, asked } from '../js/rules.js';
import { NIGHTS } from '../js/crew.js';
import { freshSave, crewFor, bondsOf, finishNight, letGo, teach, spend, bonus } from '../js/state.js';
import { book, rng, start, IDS } from './fixtures.mjs';

const sum = (a) => a.reduce((x, y) => x + y, 0);
const pick = (list, r) => list[Math.floor(r() * list.length)];
export async function theCalls(made = false) {
  if (!made) try { return { calls: (await import('../js/calls.js')).CALLS, real: true }; } catch (e) { if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; }
  return { calls: book(), real: false };
}
export function teamsOf(list, slots) {
  const out = [];
  const add = (team, from) => { if (team.length) out.push(team); if (team.length < slots) for (let i = from; i < list.length; i++) add([...team, list[i]], i + 1); };
  add([], 0);
  return out;
}
const waiting = (night) => night.calls.filter((c) => c.status === 'waiting').sort((a, b) => a.leftSeconds - b.leftSeconds);
const free = (night) => night.crew.filter((m) => m.free);
const send = (call, team) => ({ call, ids: team.map((m) => m.id) });
const anyway = (call, night, r) => pick(night.choices(call.id), r).index;

// What somebody understands who reads the marked words: which abilities, in one case out of eight one of them wrong, and never how much.
const HIGH = [4.5, 6.5, 8, 9], LOW = [1.8, 2.8, 3.8, 4.5];
function reads(call, r) {
  if (call.guess) return call.guess;
  const marks = Math.max(1, Math.min(4, (call.call.todo.join(' ').match(/\*[^*]+\*/g) || []).length));
  const top = call.need.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, marks).map((x) => x[1]);
  if (r() < 1 / 8) top[top.length - 1] = pick([0, 1, 2, 3, 4].filter((i) => !top.includes(i)), r);
  const big = Math.min(4, call.slots) - 1;
  return (call.guess = IDS.map((_, i) => (top.includes(i) ? HIGH[big] : LOW[big])));
}
function sensible(night, r) {
  const ready = free(night), open = waiting(night);
  if (!ready.length) return null;
  const hope = (call, team, all) => {
    const ids = team.map((m) => m.id), look = night.preview(call.id, ids), { limit, mark } = call.call, of = (a) => look.shape[IDS.indexOf(a)], need = reads(call, r).slice();
    if (limit && of(limit.ability) > limit.max) return -1;
    if (call.peek) need[IDS.indexOf(call.peek.ability)] = call.peek.amount;
    const seen = overlap(look.shape, need).share + (look.pair?.points || 0) / 100;
    return seen - 0.03 * (team.length - 1) - (all - team.length < 1 ? 0.06 : 0) - 0.12 * look.rivals.length - 0.05 * team.filter((m) => m.hurt).length - (team.some((m) => m.skips) ? 0.2 : 0)
      + (mark && of(mark.ability) >= mark.min ? 0.03 : 0);
  };
  let best = null;
  for (const call of open) {
    const now = teamsOf(ready, call.slots).filter((t) => night.canSend(call.id, t.map((m) => m.id)).ok).map((t) => [hope(call, t, ready.length), t]).sort((a, b) => b[0] - a[0])[0];
    if (!now) continue;
    const later = teamsOf(night.crew.filter((m) => m.free || m.state === 'resting' || m.state === 'back'), call.slots).reduce((m, t) => Math.max(m, hope(call, t, 9)), 0);
    if (call.leftSeconds > 12 && (now[0] < 0.55 || later > now[0] + 0.12)) continue; // the right one is nearly home
    if (now[0] < 0.45) continue; // better nobody than somebody hurt for nothing
    const value = now[0] + (call.leftSeconds < 15 ? 0.3 : 0);
    if (!best || value > best.value) best = { value, ...send(call, now[1]) };
  }
  return best;
}
// wait: seconds of the clock lost around a slip. The page stops the clock while it is open, so it is short.
export const PLAYERS = {
  random: { choose: anyway, go(night, r) {
    const call = pick(waiting(night), r);
    return call && free(night).length && r() < 0.5 && send(call, pick(teamsOf(free(night), call.slots), r));
  } },
  biggest: { choose: anyway, go(night) { // whoever has the most of everything
    const call = waiting(night)[0], list = free(night).sort((a, b) => sum(b.stats) - sum(a.stats));
    return call && list.length && send(call, list.slice(0, call.slots));
  } },
  reckless: { choose: anyway, go(night, r) { // always everybody that fits
    const call = waiting(night)[0], list = free(night).sort(() => r() - 0.5);
    return call && list.length && send(call, list.slice(0, call.slots));
  } },
  sensible: { careful: true, go: sensible, choose(call, night) {
    const options = night.choices(call.id), sure = options.find((o) => o.who), { shape } = night.preview(call.id, call.team);
    // the one that always works is hurt by it, so only when nobody there looks good enough, or when it costs nothing
    const best = Math.max(...options.filter((o) => !o.who).map((o) => shape[IDS.indexOf(call.call.choice.options[o.index].ability)]));
    if (sure && (!sure.cost || (sure.cost === 'hurt' && best < [4, 6, 8, 9][call.slots - 1]))) return sure.index;
    return options.filter((o) => !o.who).map((o) => [shape[IDS.indexOf(call.call.choice.options[o.index].ability)], o.index]).sort((a, b) => b[0] - a[0])[0][1];
  } },
};

// everybody spends points the same way: mostly more of what it is good at
function practise(m, train) {
  for (let left = m.points; left > 0; left--) {
    const order = IDS.map((id, i) => [m.stats[i], id]).sort((a, b) => b[0] - a[0]), first = (m.rank + left) % 3 ? order : [order[1], order[0], ...order.slice(2)];
    if (!first.some(([, id]) => train(m.id, id).ok)) return;
  }
}

export function playNight(n, player, seed, { calls, crew, bonds, history, refuse }) {
  const night = createNight({ n, crew, bonds, calls, history, refuse, seed }), r = rng(seed * 31 + n), p = PLAYERS[player];
  const use = { opened: 0, share: 0, hurt: 0, down: 0, size: 0, busy: 0, two: 0, ticks: 0, letDown: 0, limit: 0, choice: 0, choiceOk: 0, paid: 0, quiet: 0, shares: [] };
  let still = 0;
  let pause = 0;
  while (!night.over && night.t < 4000) {
    night.step(0.25);
    const live = night.calls.filter((c) => c.status !== 'done' && c.status !== 'missed').length;
    still = live || night.crew.some((m) => m.place) ? 0 : still + 0.25; use.quiet = Math.max(use.quiet, still);
    if (night.t > 8 && night.t < night.length - 40) { use.ticks++; use.busy += live; use.two += live >= 2; }
    if ((pause -= 0.25) > 0) continue;
    const ready = night.calls.find((c) => c.status === 'ready'), ask = night.calls.find((c) => c.status === 'choice');
    if (ready) {
      const { call } = ready, o = night.open(ready.id);
      use.opened++; use.hurt += o.hurt.length; use.down += o.down.length; use.letDown += !!o.letDown; use.limit += !!o.limit;
      if (o.byChoice) { use.choice++; use.choiceOk += o.outcome === 'ok'; use.paid += !!o.byChoice.who; }
      use.shares.push([call.id, o.share, o.outcome, o.byChoice ? 'choice' : o.limit ? 'limit' : '']); use.share += o.share;
      night.crew.forEach((m) => { if (!m.still) practise(m, night.train); });
      if (p.careful) {
        const down = night.crew.find((m) => m.down), hurt = night.crew.filter((m) => m.hurt && !m.down && !m.place);
        if (down) night.bell(down.id);
        if (hurt.length) night.bandage(hurt[0].id);
      }
      pause = 1;
    } else if (ask) { night.choose(ask.id, p.choose(ask, night, r)); pause = 1; } else {
      const act = p.go(night, r);
      if (!act) continue;
      if (night.send(act.call.id, act.ids).some((e) => e.type === 'left')) { use.size += act.ids.length; pause = 1.5; } else pause = 0.5;
    }
  }
  return { night, use };
}

export function campaign(player, seed, calls) {
  let save = freshSave();
  const out = [], r = rng(seed * 7);
  for (let n = 1; n <= 8; n++) {
    const { night, use } = playNight(n, player, seed * 100 + n, { calls, crew: crewFor(save, n), bonds: bondsOf(save), history: save.history, refuse: save.refuse });
    const end = finishNight(save, night);
    save = end.save;
    out.push({ ...end, use, t: night.t, stats: sum(crewFor(save, n).filter((m) => !m.still).map((m) => sum(m.stats))) });
    if (end.cut) letGo(save, player === 'sensible' ? end.cut.slice().sort((a, b) => sum(save.crew[a].stats) - sum(save.crew[b].stats))[0] : pick(end.cut, r)); // the weaker of the two
    if (end.teach) teach(save, pick(end.teach, r));
    if (end.review.bonus) bonus(save, end.review.best, IDS[Math.floor(r() * 5)]);
    for (const m of crewFor(save, n)) if (!m.still) practise(m, (id, a) => spend(save, id, a));
  }
  return out;
}

// Who is the best single pick, as they start, for the one-place calls each night can bring
export function singles(calls) {
  return NIGHTS.map(({ n, crew }) => {
    const list = calls.filter((c) => c.slots === 1 && c.min <= n && (c.max ?? 9) >= n && (!c.about || crew.includes(c.about))), wins = {};
    for (const c of list) {
      const rate = crew.map((id) => [c.limit && start(id)[IDS.indexOf(c.limit.ability)] > c.limit.max ? 0 : overlap(start(id), c.need.map((v, i) => asked(v, n, c, i))).share, id]), top = Math.max(...rate.map((x) => x[0]));
      const best = rate.filter((x) => x[0] > top - 1e-9).map((x) => x[1]);
      best.forEach((id) => (wins[id] ||= []).push({ id: c.id, part: 1 / best.length, by: top - Math.max(0, ...rate.filter((x) => !best.includes(x[1])).map((x) => x[0])) }));
    }
    return { n, count: list.length, wins: Object.entries(wins).map(([id, w]) => ({ id, share: sum(w.map((x) => x.part)) / list.length, calls: w.sort((a, b) => a.by - b.by).map((x) => x.id) })).sort((a, b) => b.share - a.share) };
  });
}

export function table(calls, runs = 60, players = Object.keys(PLAYERS)) {
  return Object.fromEntries(players.map((player) => {
    const all = Array.from({ length: runs }, (_, i) => campaign(player, i + 1, calls));
    return [player, Array.from({ length: 8 }, (_, i) => {
      const s = all.map((a) => a[i]), mean = (f) => sum(s.map(f)) / runs;
      const seen = mean((x) => x.review.worked.length + x.review.wrong.length + x.review.missed.length);
      return {
        seen, worked: mean((x) => x.review.worked.length), wrong: mean((x) => x.review.wrong.length), missed: mean((x) => x.review.missed.length), hurt: mean((x) => x.use.hurt), down: mean((x) => x.use.down),
        anyDown: mean((x) => +(x.use.down > 0)), share: mean((x) => x.use.share) / mean((x) => x.use.opened || 1), two: mean((x) => x.use.two) / (mean((x) => x.use.ticks) || 1), busy: mean((x) => x.use.busy) / (mean((x) => x.use.ticks) || 1), t: mean((x) => x.t),
        size: mean((x) => x.use.size) / mean((x) => x.use.opened || 1), scars: mean((x) => x.scars.length), letDown: mean((x) => x.use.letDown), choice: mean((x) => x.use.choiceOk) / (mean((x) => x.use.choice) || 1), choices: mean((x) => x.use.choice), limit: mean((x) => x.use.limit), paid: mean((x) => x.use.paid), quiet: Math.max(...s.map((x) => x.use.quiet)),
        grades: 'ABCDE'.split('').map((g) => s.filter((x) => x.review.grade === g).length / runs), stats: mean((x) => x.stats), s,
      };
    })];
  }));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const runs = Number(process.argv[2]) || 60, { calls, real } = await theCalls(process.argv.includes('--fixtures')), rows = table(calls, runs), pc = (v) => `${Math.round(v * 100)}%`;
  console.log(`${runs} campaigns each, ${calls.length} ${real ? 'real' : 'made-up'} calls. Share of calls that worked, then hurt / down per night.`);
  console.log('night'.padEnd(10) + [1, 2, 3, 4, 5, 6, 7].map((n) => String(n).padEnd(14)).join('') + 'long night');
  for (const [name, r] of Object.entries(rows)) console.log(name.padEnd(10) + r.map((x, i) => (i < 7 ? `${pc(x.worked / x.seen)} ${x.hurt.toFixed(1)}/${x.down.toFixed(1)}`.padEnd(14) : `${x.worked.toFixed(0)} worked, ${x.t.toFixed(0)} s`)).join(''));
  console.log('\nsensible, night by night');
  rows.sensible.forEach((x, i) => console.log(`${i + 1}  calls ${x.seen.toFixed(1)} wrong ${x.wrong.toFixed(1)} missed ${x.missed.toFixed(1)}  covered ${pc(x.share)}  team ${x.size.toFixed(1)}  two or more open ${pc(x.two)} (${x.busy.toFixed(1)})  a night with somebody down ${pc(x.anyDown)}  scars ${x.scars.toFixed(2)}  let down ${x.letDown.toFixed(1)}  choices ${x.choices.toFixed(1)} ${pc(x.choice)}, ${x.paid.toFixed(1)} paid for  longest quiet ${x.quiet.toFixed(0)} s  ${x.t.toFixed(0)} s  abilities ${x.stats.toFixed(0)}  A-E ${x.grades.map((v) => Math.round(v * 100)).join('/')}`));
  const cuts = {};
  rows.sensible[2].s.forEach((x) => (x.cut || []).forEach((id) => { cuts[id] = (cuts[id] || 0) + 1 / runs; }));
  console.log('up for the cut:', Object.entries(cuts).sort((a, b) => b[1] - a[1]).map(([id, v]) => `${id} ${pc(v)}`).join(', '));
  console.log('\nbest single pick for the one-place calls');
  for (const { n, count, wins } of singles(calls)) console.log(`${n}  ${String(count).padEnd(2)} calls  ${wins.map((w) => `${w.id} ${pc(w.share)}`).join(', ')}${wins[0].share > 1 / 3 + 1e-9 ? `   too many, closest first: ${wins[0].calls.join(' ')}` : ''}`);
  if (process.argv.includes('--calls')) {
    const by = {};
    rows.sensible.slice(0, 7).forEach((x) => x.s.forEach((y) => { y.use.shares.forEach(([id, share, how, why]) => { const b = (by[id] ||= { n: 0, share: 0, ok: 0, missed: 0, why }); b.n++; b.share += share; b.ok += how === 'ok'; }); y.review.missed.forEach((id) => { (by[id] ||= { n: 0, share: 0, ok: 0, missed: 0, why: '' }).missed++; }); }));
    for (const c of calls) { const b = by[c.id]; console.log(c.id.padEnd(14), String(c.min).padEnd(2), c.need.join(' ').padEnd(12), `${c.slots}p`, b ? `opened ${b.n} covered ${pc(b.share / (b.n || 1))} worked ${pc(b.ok / (b.n || 1))} missed ${b.missed} ${b.why}` : 'never seen'); }
  }
}
