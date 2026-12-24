// The morning market in the yard behind the art market: sellers' places on ground cloths and low tables, with fruit, vegetables, flowers for offerings,
// baskets and crates, some under big umbrellas. Everything is a handful of triangles, because there are many of them.
import { S, mul, mix, block, blob, tube, sheet, rng, Frame } from './center.js';
import { Out } from '../mesh.js';
const TARPS = [0x2f62a0, 0xd9762c, 0x3f7f55, 0x3a6fae, 0xb8433a], CRATES = [0xb23a2c, 0x2c5f9e, 0x3a7d4a, 0xd19a2c, 0x7a5a3a], SHADES = [[0xc23a30, 0xf0ead8], [0x2f7f5a, 0xe9d36a], [0x2f62a0, 0xf0ead8], [0xd9862c, 0xc23a30], [0x2f7f5a, 0x2f7f5a], [0x8a3f7a, 0xe9b04a]];
/** Fruit and vegetables: colour, size. */
const FRUIT = { mangosteen: [0x4a1f38, .062], snakefruit: [0x6b4022, .058], orange: [0xdb8a2a, .066], mango: [0x9fae3c, .078], dragon: [0xc22f62, .08], tomato: [0xc8321f, .058], lime: [0x6f9a35, .05], coconut: [0x6f8f3a, .12], papaya: [0xd19a35, .1], aubergine: [0x4b2a5c, .07], rambutan: [0xb52a24, .056] }, NAMES = Object.keys(FRUIT);

/** Round basket with a small pile: a ring of fruit and one on top. */
function heap(m, x, y, z, R, name, r) {
  const [c, k] = FRUIT[name], n = k > .09 ? 3 : 5, w = mix(0xb08a4e, 0x8a6a3c, r()); m.a[3] = S.weave; m.lathe(x, z, [[R * .78, y], [R, y + .1], [.01, y + .06]], w, 6);
  for (let i = 0; i <= n; i++) { const t = i === n, a = i / n * 6.283 + r() * .3, q = t ? 0 : R * .56; blob(m, x + Math.cos(a) * q, y + .08 + k * (t ? 1.9 : .8), z + Math.sin(a) * q, k * 1.25, k * (name === 'papaya' || name === 'aubergine' ? .85 : 1.1), k * (name === 'papaya' || name === 'aubergine' ? 1.9 : 1.25), mul(c, .82 + r() * .36), S.weave, 5, 2); }
}
/** Comb of small bananas lying down. */
function bananas(m, x, y, z, a, r) { const c = mix(0xdcb93c, 0x9fae3c, r() * .7); for (let i = 0; i < 4; i++) { const q = a + (i - 1.5) * .34, s = Math.sin(q), k = Math.cos(q); tube(m, [[x, y + .1, z], [x + s * .11, y + .1, z + k * .11], [x + s * .2, y + .03, z + k * .2]], t => .034 - t * .014, c, S.weave, 3); } }
/** Flat basket heaped with loose petals and flower heads for offerings. */
function petals(m, l, x, y, z, R, c, r) {
  m.a[3] = S.weave; m.lathe(x, z, [[R * .82, y], [R, y + .11]], 0xa9853f, 7); m.a[3] = S.grain; m.lathe(x, z, [[R * .96, y + .09], [R * .62, y + .155], [.01, y + .175]], c, 7); l.setAux();
  for (let i = 0; i < 7; i++) { const a = i * 2.4 + r(), q = Math.sqrt((i + .5) / 7) * R * .86, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q, Y = y + .18 - (q / R) ** 2 * .07, s = .035 + r() * .02; l.tri([X - s, Y - .01, Z - s * .6], [X + s, Y, Z - s * .4], [X, Y + s * .7, Z + s], mix(c, i % 3 ? 0xffffff : 0xf3d23a, .18 + r() * .3)); }
}
/** Bundle of leaves: water spinach, long beans, banana leaf, palm leaf for weaving. */
function greens(l, x, y, z, a, len, c, r) { l.setAux(); const s = Math.sin(a), k = Math.cos(a); for (let i = 0; i < 7; i++) { const o = (i - 3) * .045, b = (i - 3) * .09, h = .05 + (3 - Math.abs(i - 3)) * .025, w = .05 + r() * .02, S1 = Math.sin(a + b), K1 = Math.cos(a + b), X = x + k * o, Z = z - s * o, E = [X + S1 * len, y + .03, Z + K1 * len], M = [X + S1 * len * .6, y + h + .03, Z + K1 * len * .6]; l.tri([X, y + h, Z], [M[0] - K1 * w, M[1], M[2] + S1 * w], E, mul(c, .8 + r() * .4)); l.tri([X, y + h, Z], E, [M[0] + K1 * w, M[1], M[2] - S1 * w], mul(c, .7 + r() * .4)); } }
/** Plastic or wooden crates in a stack, with something in the top one. */
function crates(m, x, z, y, n, c, r, fill) { for (let i = 0; i < n; i++) { const X = x + (r() - .5) * .05, Y = y + i * .27, k = mul(c, i % 2 ? .88 : 1); block(m, X, Y, z, .54, .255, .38, S.weave, k, i < n - 1 ? 'b' : 'tb'); for (const s of [-1, 1]) block(m, X, Y + .1, z + s * .192, .4, .05, .01, S.weave, mul(k, .5), s > 0 ? 'tbnew' : 'tbsew'); } const Y = y + (n - 1) * .27; m.a[3] = S.weave; m.quad([x - .25, Y + .2, z + .17], [x + .25, Y + .2, z + .17], [x + .25, Y + .2, z - .17], [x - .25, Y + .2, z - .17], mul(FRUIT[fill][0], .6)); for (let i = 0; i < 4; i++) blob(m, x + (i % 2 - .5) * .24 + (i >> 1) * .04, Y + .23, z + ((i >> 1) - .5) * .17, .1, .08, .08, mul(FRUIT[fill][0], .85 + r() * .3), S.weave, 5, 2); }
/** Nested bamboo baskets, or a pile of lidded square ones. */
function baskets(m, x, z, y, n, r, square) {
  for (let i = 0; i < n; i++) { const c = mix(0xc09a58, 0x8f6a38, r()), Y = y + i * (square ? .2 : .085); if (square) { block(m, x + (r() - .5) * .03, Y, z, .3 - i * .02, .15, .3 - i * .02, S.weave, c, 'b'); block(m, x, Y + .12, z, .325 - i * .02, .07, .325 - i * .02, S.weave, mul(c, .84), 'b'); } else { m.a[3] = S.weave; m.lathe(x, z, i < n - 1 ? [[.24, Y + .16], [.29, Y + .24]] : [[.2, Y], [.29, Y + .24], [.25, Y + .23], [.18, Y + .06]], c, 8); if (!i) m.lathe(x, z, [[.2, Y], [.27, Y + .2]], c, 8); } }
}
/** Rolled-down sack of rice, dried chilli or beans. */
function sack(m, x, z, y, c) { m.a[3] = S.weave; m.lathe(x, z, [[.17, y], [.21, y + .38], [.19, y + .45]], 0xd8cdb4, 7); m.a[3] = S.grain; m.lathe(x, z, [[.19, y + .43], [.01, y + .5]], c, 7); }
/** Low table with a printed cloth. */
function bench(m, p, x, z, w, d, h, cloth) { block(m, x, 0, z, w, h, d, S.wood, 0x7a5230, 'tb'); block(m, x, h - .05, z, w + .08, .05, d + .08, S.wood, 0x8a6238, 'b'); sheet(p, cloth, x, h + .008, z, w + .02, d + .02, 0xffffff, true); }
/** Large market umbrella, a little tilted, in two colours. */
export function umbrella(f, x, z, y, [a, b], r, { R = 1.25, h = 2.15 } = {}) {
  const s = f.m('stone', 0, 0, 0, y), t = r() * 6.28, lx = Math.sin(t) * .16, lz = Math.cos(t) * .16; s.a[3] = S.wood; s.cyl(x, 0, z, .2, .16, .2, 0x8d877b, 6); s.cyl(x, .1, z, .026, h + .4, .026, 0xd8d2c4, 4); const c = f.m('cloth', 0, 0, 0, y); c.a = [0, 0, 0, S.weave];
  const P = i => { const q = (i + .5) / 8 * 6.283, X = Math.cos(q), Z = Math.sin(q); return [x + X * R, h - (X * lx + Z * lz) * 1.6, z + Z * R]; }, A = [x, h + .48, z]; for (let i = 0; i < 8; i++) { const k = i % 2 ? a : b, p = P(i), q = P(i + 1); c.tri(A, q, p, k); c.quad([p[0], p[1] - .16, p[2]], [q[0], q[1] - .16, q[2]], q, p, mul(k, .88)); }
}
/** One seller's place, 2.2 m wide and 1.4 m deep, open to local +z. kind: fruit, greens, flowers, baskets, table, crates. shade = umbrella colours, or 0. */
export function pitch(f, x, z, rot, kind, seed, shade = 0) {
  const r = rng(seed * 97 + 5), p = f.sub(x, z, rot, Math.max(0, f.g(x, z)) + .06), y = .012, any = () => NAMES[r() * NAMES.length | 0], cl = () => `cloth${[0, 1, 2, 3, 5, 6, 8, 9, 11, 12, 14][r() * 11 | 0]}`; let m = p.m(), l; const w = 2.1, d = 1.3;
  if (kind !== 'table') { if (r() < .5) { sheet(p.m('lmPrint'), cl(), -.53, 0, 0, 1.05, d, 0xffffff); sheet(p.m('lmPrint'), cl(), .53, .002, .03, 1.05, d, 0xffffff); } else { const c = TARPS[r() * 5 | 0], q = p.m('cloth'); q.a = [0, 0, 0, S.weave]; q.quad([-w / 2, 0, d / 2], [w / 2, 0, d / 2 - .05], [w / 2 - .06, 0, -d / 2], [-w / 2 + .05, 0, -d / 2 + .04], c); } } m = p.m();
  if (kind === 'fruit') { for (let i = 0; i < 3; i++) heap(m, [-.76, -.14, -.46][i], y, [.3, .32, -.28][i], .27, any(), r); bananas(m, .5, y, .24, .15, r); crates(m, .66, -.42, 0, 1 + (r() * 2 | 0), CRATES[r() * 5 | 0], r, any()); }
  else if (kind === 'greens') { l = p.m('lmLeaf'); for (let i = 0; i < 5; i++) greens(l, -.86 + i * .2, y + (i % 2) * .05, .02, (r() - .5) * .3, .5, [0x4f8a35, 0x6b9a3c, 0x3f7434][i % 3], r); m = p.m(); for (let i = 0; i < 4; i++) blob(m, .28 + (i % 3) * .26, i > 2 ? .24 : .11, i > 2 ? .26 : .32, .13, .11, .13, mix(0x9fbf6a, 0xd6dfae, r()), S.weave, 6, 3); heap(m, -.5, y, -.32, .28, r() < .5 ? 'tomato' : 'aubergine', r); sack(m, .32, -.36, 0, r() < .5 ? 0xa32418 : 0xe9e2cc); }
  else if (kind === 'flowers') { l = p.m('lmLeaf'); m = p.m(); const F = [0xe88a1f, 0xd94a86, 0xf3ecd8, 0x7a62b8, 0xf0c332, 0xc2324a, 0x9fb84a]; for (let i = 0; i < 5; i++) petals(m, l, [-.74, -.1, .54, -.44, .22][i], y, i < 3 ? .3 : -.28, .29, F[(i + seed) % 7], r); block(m, .98, 0, -.3, .22, .2, .3, S.weave, 0xa8b04e, 'b'); block(m, .97, .2, -.29, .2, .12, .26, S.weave, 0xbcc060, 'b'); }
  else if (kind === 'baskets') { baskets(m, -.68, .1, 0, 5, r, false); baskets(m, -.02, .3, 0, 2, r, true); baskets(m, .6, .12, 0, 3, r, false); baskets(m, 0, -.32, 0, 4, r, true); }
  else if (kind === 'crates') { crates(m, -.7, -.2, 0, 2, CRATES[r() * 5 | 0], r, any()); crates(m, -.06, -.24, 0, 3, CRATES[r() * 5 | 0], r, any()); crates(m, .6, -.2, 0, 1, CRATES[r() * 5 | 0], r, any()); for (let i = 0; i < 3; i++) blob(m, -.5 + i * .29, .11, .4, .13, .12, .13, mul(FRUIT.coconut[0], .8 + r() * .35), S.weave, 6, 3); sack(m, .95, .3, 0, 0xe9e2cc); }
  else { bench(m, p.m('lmPrint'), 0, .1, 1.9, .8, .42, cl()); m = p.m(); heap(m, -.58, .43, .2, .25, any(), r); l = p.m('lmLeaf'); m = p.m(); petals(m, l, .2, .43, .24, .21, 0xe88a1f, r); petals(m, l, .75, .43, .2, .19, 0xd94a86, r); bananas(m, -.14, .43, -.1, .2, r); greens(l, .4, .43, -.2, .9, .4, 0x6b9a3c, r); m = p.m(); crates(m, .5, -.56, 0, 2, CRATES[r() * 5 | 0], r, any()); }
  { const q = p.m(), X = kind === 'table' ? -.4 : (r() - .5) * .8; q.a[3] = S.weave; q.taper(X, 0, -.86, .3, .3, .26, .24, .24, [0xb23a2c, 0x2c5f9e, 0x3a7d4a, 0xe6e2da][r() * 4 | 0]);  const [a, b] = p.w(X, -.86); f.seats?.push({ x: a, y: p.y, z: b, yaw: p.rot, kind, at: X, pole: NaN }); } // the seller's stool; the people of src/life/ sit there, see `seats`
  if (shade) { const X = (r() - .5) * .5; umbrella(p, X, -.78, 0, shade, r, { R: 1.2 + r() * .15 }); if (f.seats) f.seats[f.seats.length - 1].pole = X; }
  p.col(0, -.12, 2.15, 1.55);
}
/** Lay out the yard: one row along the back of the market, two loose rows beside the lane. lane(x) = z of the middle of the public path; 1.75 m stays clear on both sides of it. */
export function morning(f, lane) {
  const K = ['fruit', 'flowers', 'greens', 'table', 'crates', 'baskets'], r = rng(2207); let n = 0; const put = (x, z, rot, k) => { const u = r(); pitch(f, x + (r() - .5) * .3, z, rot + (r() - .5) * .14, K[k], n + 1, u < .6 ? SHADES[n % 6] : 0); n++; };
  // rows as [x, kind]: by the walls of the market, then on both sides of the lane. The way to the parking court stays open at x = 7 to 11 and west of the scooters
  for (const [x, k] of [[8.9, 1], [12.3, 0], [15.8, 5], [19.4, 3], [23.4, 2], [-9.2, 2], [-13.2, 1], [-18, 4]]) put(x, 4.75, Math.PI, k);
  for (const [x, k] of [[4.4, 1], [.8, 0], [-3, 5]]) put(x, 3.72, Math.PI, k);
  for (const [x, k] of [[2.4, 3], [5.9, 4], [12.7, 3], [16.4, 1], [20.3, 0], [24.2, 2], [-11, 0], [-15, 3], [-19, 2], [-23.4, 1]]) put(x, lane(x) - 2.6 - r() * .15, .07, k);
  for (const [x, k] of [[-15.4, 0], [-20.6, 1]]) put(x, lane(x) + 2.5 + r() * .1, Math.PI + .07, k);
}
/** The middle of the public path through the yard. */
export const LANE = x => .35 + x * .0735;
/** Where the sellers sit: runs the layout once and throws the drawing away, so the places always match the stools. { x, y, z, yaw, kind, at = stool and pole = umbrella pole, sideways in the seller's place } */
export function seats(W, s) { const f = new Frame(new Out(), s.x, s.y ?? W.heightAt(s.x, s.z), s.z, s.rot, 0, W); f.seats = []; morning(f, LANE); return { f, seats: f.seats }; }
