// A test driver. `lag` is how late it reacts (seconds), `shake` how messy its finger is, `care` how gently it steers.
import { REACH, Ride, TUNE, pace } from '../js/rules.js';
import { HALF, LEG, makeRoad } from '../js/route.js';
import { FIRST, opened, poolFor, rideFor } from '../js/stuff.js';

export const PLAYERS = { careful: { lag: 0.16, shake: 0.12 }, normal: { lag: 0.24, shake: 0.35 }, clumsy: { lag: 0.36, shake: 0.9, care: 0.75 } };
export const dice = (seed) => { let s = (seed * 7919) % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

export function drive({ lag = 0.25, shake = 0.25, seed = 1, care = 1, settle = () => false, pop = 0, piles = [], fresh = [], towns = [], steer = null, save = true, lesson = 0, blind = false, stars = {}, tap = null, extra = [], limit = 500 } = {}) {
  const roll = dice(seed), route = makeRoad({ roll, pool: poolFor(pop), piles, fresh, towns }), R = new Ride(route, { roll, ride: rideFor(pop), lesson, stars }), dt = 1 / 60, plan = [], count = {}, heights = [];
  for (const id of extra) R.add(id, true); tap?.(R);
  let want = 0, wob = 0, last = '';
  while (R.phase !== 'done' && R.t < limit) {
    const lean = (R.B + R.Bv * 0.22) / R.crit; let goal = 0, best = 9e9; const see = 2.1 * R.speed;
    const near = R.live.filter((e) => e.z - R.z > -1 && e.z - R.z < see + 8 && !e.done && (!blind || ['toss', 'stop', 'fork', 'pile'].includes(e.type))), when = (e) => (e.z - R.z) / Math.max(4, R.speed - (e.v || 0));
    if (steer) goal = steer(R); else for (let x = -HALF + 0.6; x <= HALF - 0.6; x += 0.2) {
      let c = Math.abs(x - R.x) * 0.35 + Math.abs(x) * 0.12;
      if (save && Math.abs(lean) > 0.55) c += Math.max(0, Math.min(1.9, Math.abs(lean) * 1.3) - (x - R.x) * Math.sign(lean)) * (Math.abs(lean) > 0.95 ? 26 : 5);        // get under it
      for (const e of near) {
        const u = 1 + 3 * Math.max(0, 1 - when(e) / 2.1);
        if (e.type === 'holes') for (const h of e.xs) c += Math.abs(h - x) < 0.95 ? 6 * u : 0;
        if (['cow', 'truck', 'bike'].includes(e.type) && Math.abs(e.x - x) < 1.45) c += 9 * u;
        if (e.type === 'log' && Math.abs(e.x - x) < 2.1) c += 9 * u;
        if (e.type === 'ducks' && Math.abs((e.x ?? -2.2 * e.dir) + e.dir * when(e) - x) < 1.4) c += 5 * u;
        if (e.type === 'gate') c += Math.max(0, Math.abs(x - e.x) - 0.35) * 9 * u;
        if (e.type === 'cable' && !R.awake('pole') && Ride.cableAt(e, x) < R.height + 0.35) c += 6 * u;
        if (e.type === 'branch' && !R.awake('pole') && e.side * x > -1.1) c += 6 * u;
        if (e.type === 'thief' && !R.awake('lamp') && !R.has('monkey') && e.side * x > -1.2) c += 5 * u;
        if (e.type === 'toss') c += e.side * x < (R.has('magnet') ? 0.4 : REACH + 0.2) ? 3 : 0;
        if (e.type === 'pile') c += Math.abs(x - e.x) > 1.2 ? 14 * u : 0;
        if (e.type === 'stop') c += Math.abs(x) < REACH + 0.2 ? 8 : 0;
        if (e.type === 'fork') c += (settle(R, e) ? x > -0.9 : x < 0.9) ? 20 : 0;
      }
      if (c < best) { best = c; goal = x; }
    }
    plan.push(goal); goal = plan.length > Math.round(lag / dt) ? plan.shift() : 0;
    wob += (roll() - 0.5) * shake * 0.6; wob *= 0.97;
    want += Math.max((-9 / care) * dt, Math.min((9 / care) * dt, goal + wob - want));
    R.step(dt, want);
    for (const e of R.drain()) { count[e.type] = (count[e.type] || 0) + 1; if (['bump', 'gate', 'snag', 'hole', 'down', 'wind', 'stolen'].includes(e.type)) last = `${e.type}${e.what ? ':' + e.what : ''}@${Math.round(R.z)}`; if (e.type === 'over') count.last = last; if (e.type === 'add') heights.push([Math.round(R.t), +R.height.toFixed(1)]); if (e.type === 'over') count.why = e.why; }
  }
  return { time: R.t, z: R.z, things: R.items.length, height: R.height, best: R.best, lost: R.lost, saves: R.saves, folk: R.folk, settled: R.settled, crash: R.crash, count, heights };
}
const median = (l) => l.slice().sort((a, b) => a - b)[Math.floor(l.length / 2)];
if (process.argv[1]?.endsWith('driver.mjs')) {
  if (process.argv[2]) Object.assign(TUNE, JSON.parse(process.argv[2]));
  console.log('ONE RIDE, never settling, nothing unlocked');
  for (const [name, o] of Object.entries(PLAYERS)) {
    const all = Array.from({ length: 24 }, (_, i) => drive({ ...o, seed: i + 1 })), why = {}; all.forEach((r) => { why[r.count.why || 'end'] = (why[r.count.why || 'end'] || 0) + 1; });
    const q = (f) => median(all.map(f));
    console.log(name.padEnd(8), 'ends at', Math.round(q((r) => r.z)), 'm after', Math.round(q((r) => r.time)), 's (', Math.round(Math.min(...all.map((r) => r.time))), 'to', Math.round(Math.max(...all.map((r) => r.time))), ') tallest', q((r) => r.best).toFixed(1), 'phew', q((r) => r.saves), 'people', q((r) => r.folk), 'at 10 s', q((r) => r.heights.filter(([s]) => s <= 10).pop()?.[1] ?? 0), 'm', JSON.stringify(why));
  }
  for (const [plan, settle] of [['STOPS EARLY', (R, e) => e.place >= 1 && R.folk >= 4], ['GREEDY', (R, e) => e.place >= 3]]) {
    console.log(`\n${plan}: twelve rides in a row`);
    for (const [name, o] of Object.entries(PLAYERS)) {
      let pop = 0, piles = [], towns = [], known = 0, built = 0, got = 0; const line = [], when = [];
      for (let i = 0; i < 12; i++) {
        const pool = poolFor(pop), fresh = pool.slice(FIRST.length + known); known = pool.length - FIRST.length;
        const r = drive({ ...o, seed: 100 + i * 7, pop, piles, fresh, towns, settle });
        const hit = r.count.pile || 0; got += hit; piles = piles.filter((p) => p.z > r.z); if (r.crash && r.crash.ids.length > 2) piles = [...piles, r.crash].slice(-3);
        const won = r.settled ? r.folk * r.settled : 0; const before = opened(pop).length; pop += won; built += won ? 1 : 0; if (opened(pop).length > before) when.push(i + 1); if (won) towns[r.settled] = (towns[r.settled] || 0) + won;
        line.push(`${r.settled ? '+' + won : 'x'}${hit ? '*' : ''} ${Math.round(r.z)}m ${r.best.toFixed(0)}up`);
      }
      console.log(' ', name.padEnd(8), 'people', String(pop).padStart(3), 'villages', built, 'piles won back', got, 'new things after rides', when.join(','), '|', line.join(', '));
    }
  }
}
