// One-way streets: arrows painted on the road, a blue sign where the street begins and a no-entry sign where it ends. Part of the ground layer, close tiles only.
// Traffic on a one-way street runs from node a to node b (see life/traffic.js).
import { FLAG } from '../world.js';
import { net, within } from '../lib/street_net.js';
import { KIND, beside, conts, inside, paintStop, pavementAt } from './roadside.js';
const cache = new WeakMap(), GAP = 60, BLUE = 0x14429a, RED = 0xc3221b, WHITE = 0xf3f1ea, BACK = 0x8b8f92;
const motor = e => e.cls <= 6 || e.cls === 12, is = e => e.flags & FLAG.oneway && !(e.flags & (FLAG.bridge | FLAG.tunnel)) && e.cls <= 4 && e.w >= 4 && e.surf < 2;
/** Arrows [x, y, z, edge, s] and signs { x, z, rot, no } of the whole map, worked out once per worker. */
function plan(W) {
  const next = e => { const c = conts(W, e).b, o = W.nodeEdges[e.b].filter(f => f !== e && is(f) && f.a === e.b); return o.find(f => f.name === e.name && f.name >= 0) || o.find(f => f === c); };
  const has = new Set(), all = W.edges.filter(is), arrows = [], signs = [], used = new Set(), cross = W.points.filter(p => p[0] === 'crossing'); for (const e of all) { const f = next(e); if (f) has.add(f.id); }
  for (const e0 of [...all.filter(e => !has.has(e.id)), ...all]) { // second round: rings, which have no start
    const chain = []; let L = 0; for (let e = e0; e && !used.has(e.id); e = next(e)) { used.add(e.id); chain.push([e, L]); L += e.len; } if (L < 45) continue;
    const n = Math.max(1, Math.round((L - 26) / GAP)); for (let i = 0; i <= n; i++) for (const d of [0, 3, -3, 6, -6, 9, -9, 13, -13]) { // clear of junctions and zebra crossings
      const s = 14 + (L - 28) * i / n + d; if (s < 0 || s > L) continue; const [e, o] = chain.findLast(c => c[1] <= s), q = s - o; if (q < paintStop(W, e, e.a) + 2.2 || q > e.len - paintStop(W, e, e.b) - 2.2) continue;
      const p = beside(W, e, q, 1, -e.w / 2), r = W.nearestRoad(p[0], p[1], 9, { skip: f => f === e || !motor(f) || conts(W, e).set.has(f) }); if (r && r.edge < 3 || cross.some(c => Math.hypot(c[1] - p[0], c[2] - p[1]) < 5)) continue; arrows.push([p[0], 0, p[1], e, q]); break;
    }
    if (has.has(e0.id)) continue; const e1 = chain.at(-1)[0], a = place(W, chain, paintStop(W, e0, e0.a) + .3, 1, -1); if (a) signs.push(a);
    if (W.nodeEdges[e1.b].some(f => f !== e1 && motor(f) && (!(f.flags & FLAG.oneway) || f.b === e1.b))) { const z = place(W, chain, L - paintStop(W, e1, e1.b) - .3, -1, 1); if (z) signs.push(z); } // only where someone could turn in the wrong way
  }
  return { arrows, signs };
}
/** First free spot for a sign from S metres along the street onwards, on the driver's left if there is room. dir 1 = read by traffic going along the street, -1 = by traffic that must not come in. */
function place(W, chain, S, dir, first) {
  const N = net(W), lists = [N.poles, N.penjor, N.posts, N.mirrors, N.signals];
  for (let k = 0; k < 30; k++) for (const side of [first, -first]) for (const off of [.34, .5, .8, 1.2]) {
    const s = S + dir * k * .6, at = chain.findLast(c => c[1] <= s); if (!at) return null; const [e, o] = at, q = s - o; if (q > e.len) return null; const [x, z] = beside(W, e, q, side, off);
    if (!W.inWorld(x, z, 3) || W.roadDist(x, z, .5) < .3 || W.buildingAt(x, z, .38) >= 0 || W.siteAt(x, z, .4) || lists.some(l => within(l, x - 1, z - 1, x + 1, z + 1).length)) continue;
    const p = W.along(e, q); return { x, z, no: dir < 0, rot: Math.atan2(-p.dx * dir, -p.dz * dir) };
  } return null;
}
const disc = (m, y, z, r, col, front) => { const P = i => { const a = i / 14 * Math.PI * 2 * front; return [Math.cos(a) * r, y + Math.sin(a) * r, z]; }; for (let i = 1; i < 13; i++) m.tri(P(0), P(i), P(i + 1), col); };
export function oneways(t, W, out) {
  let p = cache.get(W); if (!p) cache.set(W, p = plan(W)); const pv = out.mesh('pavement').at(), m = out.mesh('concrete').at();
  pv.setAux(KIND.zebra, 0, 0, 128); for (const [x, , z, e, s] of p.arrows) if (inside(t, x, z)) {
    const v = (a, o) => { const q = beside(W, e, s + a, 1, o - e.w / 2); return [q[0], W.heightAt(q[0], q[1]) + .02, q[1]]; }, uv = (...l) => l.map(([a, o]) => [o + 1, s + a]);
    for (const [a, b] of [[-1.7, -.6], [-.6, .5]]) pv.quad(v(a, -.09), v(a, .09), v(b, .09), v(b, -.09), 0xffffff, uv([a, -.09], [a, .09], [b, .09], [b, -.09]));
    for (const q of [-1, 1]) { const l = [[.5, 0], [.5, .36 * q], [1.7, 0]]; if (q < 0) l.reverse(); pv.tri(...l.map(c => v(...c)), 0xffffff, uv(...l)); }
  }
  pv.setAux();
  for (const { x, z, rot, no } of p.signs) if (inside(t, x, z)) {
    m.at(x, W.heightAt(x, z) + pavementAt(W, x, z), z, rot); m.setAux(0, 0, 200, 90); m.cyl(0, -.15, 0, .03, 2.68, .03, BACK, 6); m.setAux(0, 0, 0, 90); const y = 2.35, r = .3, f = .04;
    if (no) { disc(m, y, f, r, RED, 1); disc(m, y, f - .008, r, BACK, -1); m.quad([-.21, y - .055, f + .008], [.21, y - .055, f + .008], [.21, y + .055, f + .008], [-.21, y + .055, f + .008], WHITE); }
    else { m.box(0, y, f - .01, r * 2, r * 2, .02, BACK, 's'); m.quad([-r, y - r, f], [r, y - r, f], [r, y + r, f], [-r, y + r, f], BLUE); const g = f + .008; m.quad([-.045, y - .21, g], [.045, y - .21, g], [.045, y + .03, g], [-.045, y + .03, g], WHITE); m.tri([-.15, y + .03, g], [.15, y + .03, g], [0, y + .22, g], WHITE); }
    m.at(); out.collide(x, z, .06);
  }
  m.at(); m.setAux();
}
