// A test driver. `lag` is how late it reacts (seconds), `shake` how messy its finger is.
import { Ride, TUNE } from '../js/rules.js';
import { HALF, RIDE } from '../js/route.js';

export function drive({ lag = 0.25, shake = 0.25, pick = null, seed = 1, care = 1, route = RIDE } = {}) {
  let s = seed * 7919; const roll = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const R = new Ride(route, { roll }), dt = 1 / 60, plan = [], count = {}, heights = [];
  let want = 0, wob = 0, stops = 0;
  while (R.phase !== 'done' && R.t < 400) {
    let goal = R.x * 0.3, best = 9e9;
    const near = R.live.filter((e) => e.z - R.z > -1 && e.z - R.z < 30 && !e.done);
    const stop = near.find((e) => e.type === 'stop');
    for (let x = -HALF + 0.6; x <= HALF - 0.6; x += 0.2) {
      let c = Math.abs(x - R.x) * 0.35 + Math.abs(x) * 0.12;
      for (const e of near) {
        const u = 1 + (30 - (e.z - R.z)) / 12;
        if (e.type === 'holes') for (const h of e.xs) c += Math.abs(h - x) < 0.95 ? 6 * u : 0;
        if ((e.type === 'cow' || e.type === 'truck') && Math.abs(e.x - x) < 1.45) c += 9 * u;
        if (e.type === 'ducks' && Math.abs((e.x ?? -2.2 * e.dir) + e.dir * ((e.z - R.z) / R.speed) - x) < 1.4) c += 5 * u;
        if (e.type === 'gate') c += Math.max(0, Math.abs(x - e.x) - 0.35) * 9 * u;
        if (e.type === 'cable' && !R.has('pole') && Ride.cableAt(e, x) < R.height + 0.35) c += 5 * u;
        if (e.type === 'branch' && !R.has('pole') && e.side * x > -1.1) c += 5 * u;
        if (e.type === 'toss') c += e.side * x < 0.3 ? 4 : 0;
      }
      if (stop) c += (pick ? (pick(stop, stops) === 'left' ? x > -0.8 : x < 0.8) : (stops % 2 ? x > -0.8 : x < 0.8)) ? 12 : 0;
      if (c < best) { best = c; goal = x; }
    }
    plan.push(goal); if (plan.length > Math.round(lag / dt)) goal = plan.shift(); else goal = 0;
    wob += (roll() - 0.5) * shake * 0.6; wob *= 0.97;
    want += Math.max(-7 / care * dt, Math.min(7 / care * dt, goal + wob - want));
    R.step(dt, want);
    for (const e of R.drain()) { count[e.type] = (count[e.type] || 0) + 1; if (e.type === 'add') { heights.push([Math.round(R.t), +R.height.toFixed(1)]); } if (e.type === 'ahead' && e.e.type === 'stop') stops++; }
  }
  return { time: R.t, things: R.items.length, height: R.height, best: R.best, lost: R.lost, saves: R.saves, folk: R.folk, count, heights, ids: R.items.map((i) => i.id) };
}
if (process.argv[1]?.endsWith('driver.mjs')) {
  if (process.argv[2]) Object.assign(TUNE, JSON.parse(process.argv[2]));
  for (const [name, o] of [['careful', { lag: 0.18, shake: 0.12, care: 1.5 }], ['normal', { lag: 0.25, shake: 0.35 }], ['clumsy', { lag: 0.4, shake: 1.0, care: 0.7 }]]) {
    const all = Array.from({ length: 12 }, (_, i) => drive({ ...o, seed: i + 1, pick: i % 3 === 0 ? () => 'left' : i % 3 === 1 ? () => 'right' : null })), avg = (f) => (all.reduce((s, r) => s + f(r), 0) / all.length).toFixed(1);
    console.log(name.padEnd(8), 'time', avg((r) => r.time), 'things', avg((r) => r.things), 'height', avg((r) => r.height), 'best', avg((r) => r.best), 'lost', avg((r) => r.lost), 'falls', avg((r) => r.count.fall || 0), 'phew', avg((r) => r.saves), 'folk', avg((r) => r.folk));
    if (name === 'normal') console.log(JSON.stringify(all[2].count), all[2].heights.map((h) => h.join('s:')).join(' '), all[2].ids.join(' '));
  }
}
