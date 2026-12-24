// A lighter stone guardian (dwarapala) for the middle of Ubud: the same pose, height and dress as kit.guardian for half the triangles.
// Hidden parts are left out, round parts share one smooth body, and small details have fewer sides. Same call as the kit, so either can stand in for the other.
import { S, C, LOTUS, mul, piece, start, sq, block, leaf, spike, blob, tube } from './kit_core.js';
const G = S.grain, STONE = C.stone, PALE = mul(C.stone, 1.18), EYE = 0xe9e4d4, PUP = 0x1d1a18, WHITE = 0xffffff, SASH = 0xa8322a;
/** x,y,z = ground under the plinth, h = total height. mirror = holds the club in the other hand. */
export const guardian = piece((out, x, y, z, rot, { h = 2, mirror = false, lod = 0 }) => {
  const m = start(out, x, y, z, rot), u = h / 100, q = mirror ? -1 : 1, P = p => p.map(v => v * u);
  const B = (a, b, c, d, e, f, k = STONE, t = G, g = 5, r = 3) => blob(m, a * u, b * u, c * u, d * u, e * u, f * u, k, t, g, r), T = (p, r, c = STONE, t = G, g = 5) => tube(m, p.map(P), typeof r === 'function' ? k => r(k) * u : r * u, c, t, g), K = (a, b, w, c, s) => spike(m, P(a), P(b), w * u, c, s);
  if (lod) { m.taper(0, -.2, 0, 44 * u, 44 * u, 20 * u, 40 * u, 40 * u, STONE); m.a[3] = S.poleng; m.taper(0, 20 * u, 0, 36 * u, 32 * u, 46 * u, 28 * u, 24 * u, C.white, false); m.a[3] = 0; m.taper(0, 46 * u, 0, 30 * u, 24 * u, h, 5 * u, 5 * u, STONE, false); return; }
  sq(m, 0, 0, 42 * u, 42 * u, -.3, 3 * u, [[.3 + 3 * u, 0], [2 * u, -3 * u], [9 * u, -1 * u, S.carved], [3 * u, 2.6 * u, LOTUS], [3 * u, 1 * u]]);
  // legs: broad feet, shin and knee in one bend, thighs under the checked cloth
  for (const s of [-1, 1]) { B(s * 14, 22.5, 12, 5, 3.6, 8.4); T([[s * 14, 23, 7], [s * 16.4, 33, 10], [s * 17.8, 41.4, 12.4], [s * 17.4, 47.4, 9]], t => [4.8, 5.6, 6.8, 0][Math.round(t * 3)]); T([[s * 17.8, 40, 11], [s * 14.6, 38, 3], [s * 6, 33, -6]], t => 6.6 + t * 2.4, WHITE, S.poleng, 6); }
  m.a[3] = S.poleng; m.lathe(0, -1 * u, [[13 * u, 20 * u], [18 * u, 30 * u], [14.6 * u, 45 * u]], WHITE, 8); m.a[3] = S.weave; m.lathe(0, 0, [[14.4 * u, 43 * u], [15.8 * u, 45.4 * u], [14 * u, 48.6 * u]], SASH, 8);
  block(m, 0, 20.4 * u, 14 * u, 8.6 * u, 24 * u, 2 * u, S.poleng, WHITE, 'tbn'); block(m, 0, 27 * u, 14.6 * u, 4 * u, 17 * u, 2 * u, S.weave, SASH, 'tbn');
  // belly and chest in one smooth body
  T([[0, 45, 1], [0, 50.5, 2.4], [0, 56, 1], [0, 62.5, -.6], [0, 69, -.4]], t => [13, 14.6, 12.4, 14.4, 7.4][Math.round(t * 4)], STONE, G, 8); for (const s of [-1, 1]) B(s * 6.6, 61, 7, 7.4, 5.6, 7);
  m.a[3] = S.carved; m.lathe(0, 0, [[13.6 * u, 64.4 * u], [9.4 * u, 70.4 * u]], PALE, 7);
  // head: skull and jaw, hair, bulging eyes, open mouth with teeth and tusks
  B(0, 78, 2, 10, 9.6, 10, STONE, G, 7, 4); B(0, 72.4, 4.4, 9.2, 5.8, 8.2, STONE, G, 6); B(0, 75, -5, 11.6, 10.4, 7.8, mul(STONE, .8), S.fibre, 6); B(0, 77, 12.4, 3.7, 2.9, 3.9);
  for (const s of [-1, 1]) { B(s * 4.1, 80, 10, 3.6, 3.6, 3, PALE); B(s * 4.1, 79.8, 12.1, 1.5, 1.5, 1.2, PUP, G, 5, 2); }
  block(m, 0, 70.6 * u, 11 * u, 9.6 * u, 2.6 * u, 3 * u, 0, 0x33201b, 'tbnew'); block(m, 0, 72.2 * u, 12 * u, 8 * u, 1.1 * u, 2 * u, 0, EYE, 'tbnew');
  for (const s of [-1, 1]) { K([s * 3.6, 71, 13.2], [s * 4.4, 75.4, 13.6], 1.8, EYE); T([[s * .8, 74.6, 13.8], [s * 5, 74.2, 12.8], [s * 9.6, 77, 8.6]], t => 1.6 - t * 1.4, mul(STONE, .7), G, 3); T([[s * 1.2, 83.4, 11.8], [s * 5, 85.6, 10.4], [s * 8.8, 83.2, 6.4]], t => 1.6 - t * .7, mul(STONE, .8), G, 3); B(s * 11, 76.4, 1.6, 2.8, 5.8, 3.4, STONE, S.carved, 4); K([s * 11, 78, 1.8], [s * 14.4, 87.4, 1.4], 4.6, PALE, S.carved); }
  // crown
  m.a[3] = S.carved; m.lathe(0, 0, [[10.8 * u, 83.5 * u], [12.2 * u, 86.4 * u], [9.4 * u, 89 * u], [9.8 * u, 91 * u], [6 * u, 94 * u], [0, h]], PALE, 7); leaf(m, 0, 84.6 * u, 10.6 * u, 0, 1, 10 * u, 7 * u, PALE, S.carved, .2); for (const s of [-1, 1]) K([s * 8, 84.6, 8.4], [s * 10.4, 92.4, 9.4], 6, PALE, S.carved);
  // arms: one hand on the club, the other on the knee
  T([[q * 13.4, 64.6, 0], [q * 24.6, 58, 1], [q * 25, 47.4, 9], [q * 20.6, 46, 18]], t => 5.9 - t * 1.8); B(q * 21, 46, 17.4, 4.4, 4.4, 4.6, STONE, G, 5); T([[q * 21, 21, 18], [q * 21, 53, 17], [q * 21, 64, 16.4], [q * 21, 73, 16], [q * 21, 77, 15.8]], t => [2, 2.4, 5.4, 4.6, 0][Math.round(t * 4)], mul(STONE, .86));
  T([[-q * 13.4, 64.6, 0], [-q * 25, 58, -1], [-q * 25.8, 49, 5], [-q * 17.6, 46, 15]], t => 5.9 - t * 1.8); B(-q * 17.6, 46.2, 15.4, 4.4, 2.8, 5, STONE, G, 5);
});
