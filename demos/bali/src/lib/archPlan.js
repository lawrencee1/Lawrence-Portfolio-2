// Decides what each building looks like: kind of roof, colours, storeys, which way it faces. The same answer at every level of detail, so nothing changes colour as you ride closer.
import { rng, noise2, BKIND } from '../world.js';
import { S } from './archPen.js';
import { rectsOf, floorY, SHOP_H } from './arch.js';
import { mix, shade } from './archParts.js';
const pick = (r, list) => { let t = 0; for (const [w] of list) t += w; r *= t; for (const [w, v] of list) if ((r -= w) <= 0) return v; return list[list.length - 1][1]; };
const TILES = [[.2, 0xa8603f], [.26, 0x985238], [.24, 0x854a35], [.13, 0x6f4738], [.07, 0x5a4a41], [.07, 0x7b766e], [.03, 0x626466]];
const PAINT = [[.26, 0xe6dcc6], [.2, 0xeeeae0], [.12, 0xd9bd86], [.1, 0xcfa07e], [.08, 0xb7b1a5], [.07, 0xb9c4a4], [.07, 0xe3c9a0], [.05, 0xc77f5c], [.05, 0xa9bcbf]];
const MOD = [[.4, 0xefece4], [.2, 0xbab6ac], [.15, 0x8d8a83], [.15, 0xe2d6bf], [.1, 0x7d786e]];
const WOODS = [[.5, 0x5b3a22], [.25, 0x74492a], [.15, 0x3d2a1c], [.1, 0x8a6238]];
const near = (c, r) => mix(c, r < .5 ? 0x3a2a1e : 0xfff2dc, Math.abs(r - .5) * .16);
export const kindOf = p => p.b.place?.kind || '';
export function plan(b, W, lod) {
  const R = rng(b.id * 7 + 3), K = b.kind, u = Array.from({ length: 14 }, R), pk = b.place?.kind || '', [rects] = rectsOf(b), m0 = rects[0], area = b.w * b.d * b.fit, big = Math.min(m0.x1 - m0.x0, m0.z1 - m0.z0);
  const p = { b, K, u, R, W, rects, st: b.floors, det: lod ? 0 : b.roadDist < 10 || u[12] < .1 ? 2 : 1, rnd: u[0] * 255 | 0, rot: b.rot };
  p.y = floorY(b, W); const g = (x, z) => { const c = Math.cos(p.rot), s = Math.sin(p.rot); return W.heightAt(b.x + x * c + z * s, b.z - x * s + z * c); }; p.g = g;
  let lo = 1e9; for (const x of [-b.w / 2, 0, b.w / 2]) for (const z of [-b.d / 2, 0, b.d / 2]) lo = Math.min(lo, g(x, z)); p.lo = Math.min(lo, p.y - .1) - .25 - lod * lod * .5; p.drop = p.y - lo;
  // compounds share their roofs: colour follows the place more than the house
  const q = noise2(b.x / 26 + 7.3, b.z / 26 - 3.1), hood = (q * 1.4 - .2) * .62 + u[1] * .38; p.col = near(pick(Math.min(.999, Math.max(0, hood)), TILES), u[2]); p.age = Math.min(1, .15 + u[3] * .55 + noise2(b.x / 90, b.z / 90) * .4); p.wood = pick(u[4], WOODS);
  const old = u[5];
  if (K === BKIND.shop) {
    p.style = pk === 'grocery' || pk === 'bank' ? 'modern' : pick(u[6], [[.38, 'bali'], [.3, 'plain'], [.14, 'wood'], [.18, 'modern']]); if (p.st > 1 && rects.length === 1 && big < 4.2) p.st = Math.min(p.st, 2);
    p.roof = p.style === 'modern' ? (u[7] < .8 ? 'flat' : 'tile') : pick(u[7], [[p.st > 1 ? .56 : .7, 'tile'], [.34, 'flat'], [.05, 'thatch']]);
    p.paint = pick(u[8], p.style === 'modern' ? MOD : PAINT); p.age *= .75; p.H = SHOP_H + (p.st - 1) * 3.05; p.ov = .5; p.wall = p.style === 'bali' && u[9] < .4 ? [S.brick, 0x9f6249] : [S.plaster, p.paint]; p.up = pick(u[10], [[.5, 'balcony'], [.32, 'flush'], [pk === 'cafe' || pk === 'food' ? 1 : .18, 'open']]);
  } else if (K === BKIND.hotel) {
    p.style = 'hotel'; p.roof = u[7] < .8 ? 'tile' : 'flat'; p.paint = pick(u[8], [[.4, 0xe6dcc6], [.3, 0xeeeae0], [.2, 0xd9bd86], [.1, 0xb7b1a5]]); p.wall = [S.plaster, p.paint]; p.H = p.st * 3.1 + .1; p.ov = .9;
  } else if (K === BKIND.hall) {
    p.style = b.roadDist < 25 && u[6] < .5 ? 'open' : 'closed'; p.roof = p.style === 'open' ? 'tier' : u[7] < .55 ? 'tile' : u[7] < .8 ? 'sheet' : 'flat'; p.paint = pick(u[8], PAINT); p.wall = u[9] < .3 ? [S.brick, 0x9f6249] : [S.plaster, p.paint]; p.H = p.st * 3.2 + (p.style === 'open' ? .9 : .5); p.ov = 1; p.sheet = [0x8f9894, 0x9a5a44, 0x4d6b80, 0xa9a9a2][u[13] * 4 | 0];
  } else if (K === BKIND.bale || K === BKIND.shed) {
    const kitchen = K === BKIND.shed || u[6] < .42; p.style = kitchen ? 'hut' : 'bale'; p.roof = kitchen ? (u[7] < .62 ? 'sheet' : 'tile') : u[7] < .55 ? 'tile' : 'thatch'; p.H = 2.25 + u[8] * .35; p.ov = Math.min(.5, big * .13); p.wall = u[9] < .35 ? [S.gedek, 0xb99a68] : u[9] < .7 ? [S.plaster, pick(u[8], PAINT)] : [S.concrete, 0xa39e93]; p.sheet = [0x9b9a93, 0x8a5a48, 0x6f7f86, 0xa8a49a, 0x7d4a3a][u[13] * 5 | 0];
  } else if (K === BKIND.villa) {
    p.style = u[6] < .3 ? 'modern' : 'tropic'; p.roof = p.style === 'modern' ? (u[7] < .7 ? 'flat' : 'tile') : big > 13 ? 'tile' : u[7] < .4 ? 'thatch' : 'tile'; p.paint = pick(u[8], MOD); p.wall = p.style === 'tropic' && u[9] < .35 ? [S.wood, 0x8a6238] : [S.plaster, p.paint]; p.accent = u[10] < .5 ? [S.river, 0x8d8a84] : [S.paras, 0x9a9488]; p.H = p.st * 3 + .1; p.ov = Math.min(1.05, big * .13);
  } else {
    p.style = pick(u[6], [[.42, 'bata'], [.36, 'plain'], [.22, 'mix']]); p.roof = pick(u[7], [[.82, 'tile'], [big > 5 ? .1 : .02, 'flat'], [big < 6 ? .05 : .01, 'sheet'], [big < 9 ? .05 : 0, 'thatch']]); p.paint = pick(u[8], PAINT); p.wall = p.style === 'bata' ? [S.brick, near(0x9f6249, u[9])] : [S.plaster, p.paint]; p.H = 2.75 + u[9] * .3 + (p.st - 1) * 2.95; p.ov = Math.min(.95, Math.max(.4, big * .13)); p.sheet = [0x9b9a93, 0x8a5a48, 0x6f7f86][u[13] * 3 | 0];
  }
  p.t = p.roof === 'thatch' ? .88 + u[11] * .15 : p.roof === 'sheet' ? .2 : (K === BKIND.house || K === BKIND.bale ? .66 : .56) + u[11] * .14; if (p.roof === 'thatch') p.col = mix(0x8a7448, 0x6b6250, old); if (p.style === 'modern' && p.roof === 'tile') p.col = shade(0x66615c, .92 + u[2] * .3);
  p.trim = p.style === 'modern' ? shade(p.paint, .8) : mix(PARAS_, 0xb5b0a4, u[13]); p.cap = u[13] < .3 ? mix(p.col, 0xb9b3a6, .75) : shade(p.col, .86); p.moss = p.age * 200 | 0;
  p.orn = p.style === 'modern' || p.style === 'hut' ? 1 : p.det > 1 ? 3 : 2; p.E = p.H - p.ov * p.t; return p;
}
const PARAS_ = 0x8f8a7e;
/** Turn a free-standing house so that its front looks into the open yard (or to the road when that is close), and return the free distance in front. */
export function face(p, W) {
  const { b } = p; if (p.rects.length > 1) return; let best = 0, bv = -1e9; for (let k = 0; k < 4; k++) {
    const r = b.rot + k * Math.PI / 2, s = Math.sin(r), c = Math.cos(r), d = (k & 1 ? b.w : b.d) / 2, w = k & 1 ? b.d : b.w; let free = 0; for (const f of [1, 2.2, 3.6, 5.5]) { const i = W.buildingAt(b.x + s * (d + f), b.z + c * (d + f), .3); if (i >= 0 && i !== b.id) break; free++; }
    const drop = p.y - W.heightAt(b.x + s * (d + 1), b.z + c * (d + 1)), v = free + (k ? 0 : b.roadDist < 9 ? 1.4 : .4) + Math.min(1, w / ((k & 1 ? b.w : b.d) || 1) - .6) * 1.1 - Math.max(0, drop - .9) * 1.6; if (v > bv) { bv = v; best = k; p.free = free; } }
  if (!best) return; p.rot = b.rot + best * Math.PI / 2; if (best & 1) { const r = p.rects[0], w = r.x1, d = r.z1; p.rects = [{ x0: -d, x1: d, z0: -w, z1: w }]; }
}
