// A bot that plays a level with the real rules: it follows the route the solver found, then runs for the cup.
import { angle, toward } from '../js/ball.js';
import { Heist } from '../js/rules.js';
import { solve, way } from '../tools/solve.mjs';

export function play(L, perks) {
  const plan = solve(L, { trace: true, limit: 55, N: 1300 });
  if (plan.time == null) return { ok: false, why: plan.why };
  const H = new Heist(L, perks), dt = 1 / 60, end = plan.steps.at(-1);
  const go = (v, close) => H.step(dt, angle(H.me.p, v) * H.R > close ? toward(H.me.p, v) : null);
  let i = 0;
  while (H.phase === 'sneak' && H.t < end.t + 1.5) {
    while (i < plan.steps.length - 1 && plan.steps[i].t < H.t + dt) i++;
    go(i === plan.steps.length - 1 && H.t > end.t ? H.goal() : plan.steps[i].p, 0.1);
  }
  const sneak = H.t, taken = H.picks.length - H.remaining;
  if (H.phase === 'escape') {
    const path = way(L, H.me.p, L.start);
    while (H.phase === 'escape') { while (path.length > 1 && angle(H.me.p, path[0]) * H.R < 0.45) path.shift(); go(path[0], 0); }
  }
  return { ok: taken === H.picks.length, taken, of: H.picks.length, splats: H.splats, sneak, escaped: H.escaped, stars: H.stars, bonks: H.bonks, pips: H.got, left: H.left, how: plan.how };
}
