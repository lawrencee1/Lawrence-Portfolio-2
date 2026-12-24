// Balinese building kit, used by temples, landmarks and house gates. Every function: (out, x, y, z, rot, options).
// x,y,z = middle of the item on the ground, rot = where its front faces (sin rot, cos rot). Every piece takes lod: 0 full detail, 1 light, 2 a few faces.
// Everything solid lands in the 'stone' material (surface chosen per face), tile roofs in 'roofTile', hanging cloth in 'cloth'. Only `wall` adds colliders.
// Statues are in kit_figures.js, umbrellas, flags, offerings and lanterns in kit_things.js; both are exported from here too.
import { S, C, LOTUS, SCROLL, KEY, BEADS, mul, mix, surf, piece, start, sq, block, leaf, fan, corners, roof } from './kit_core.js';
import { bhoma, naga } from './kit_figures.js';
export * from './kit_figures.js'; export * from './kit_things.js'; export { S as SURF, C as KITCOLORS } from './kit_core.js';
const BRICK = C.brick, STONE = C.stone;

/** The stepped crown of a gate: n shrinking storeys, each a brick neck under a flaring stone cornice with curled leaves. X(w) = centre of a block w wide. */
function crown(m, X, w, d, y, H, n, { flat = 0, brick = true, lod = 0, shrink = 1.16, s = S.carved } = {}) {
  let sum = 0; for (let i = 0; i < n; i++) sum += .86 ** i;
  for (let i = 0; i < n; i++) {
    const k = H / sum * .86 ** i, f = 1 - i / (n + .3), wi = w * f ** shrink, di = d * (.3 + .7 * f), B = brick ? BRICK : mul(STONE, .93), b = brick ? S.brick : s;
    if (lod) { sq(m, X(wi), 0, wi, di, y, 0, [[k * .5, 0, b, B], [k * .1, k * .14], [k * .22, 0], [k * .18, -k * .2]], { flat, cap: i === n - 1 }); y += k; continue; }
    const prof = (a, up) => [[k * .1, 0], [0, -k * .05], [k * .3, 0, a ? b : brick ? S.brick : 0, B], [0, k * .05], [k * .07, k * .07], [k * .15, 0, i % 2 ? SCROLL : LOTUS], [0, k * .08], [k * .09, 0], [k * .04, -k * .04], [0, -k * .1], [k * (.13 + up), 0, S.carved], [0, -k * .06], [k * .12, 0]];
    sq(m, X(wi), 0, wi, di, y, k * .04, prof(0, 0), { flat }); const wj = wi * (flat ? .62 : .5), dj = di + k * .2; sq(m, X(wj), 0, wj, dj, y, k * .04, prof(1, .07), { flat });
    const e = k * .1, top = y + k * .73; if (flat) for (const z of [-1, 1]) { const g = X(wi) * 2 - X(0), o = -flat; leaf(m, g + o * e, top, z * (di / 2 + e * .7), o * .75, z * .66, k * .62, k * .3); } else corners(m, X(wi), 0, wi / 2 + e * .7, di / 2 + e * .7, top, k * .62, k * .3, STONE);
    for (const z of [-1, 1]) { fan(m, X(wj) + (flat ? -flat * wj * .18 : 0), top + k * .02, z * (dj / 2 + e * .3), 0, z, k * .66, k * .74); if (!flat && wj > k * 1.2) for (const a of [-1, 1]) leaf(m, X(wj) + a * wj * .5, top, z * (dj / 2 + e * .7), a * .5, z * .86, k * .42, k * .26); }
    y += k;
  }
  return y;
}
/** Half a pointed cap, its tip on the smooth inner edge of a split gate. */
function halfPeak(m, x, s, w, d, y, y1) { m.a[3] = 0; const p = [[x, y, d], [x + s * w, y, d], [x + s * w, y, -d], [x, y, -d]], t = [x, y1, 0]; for (let i = 0; i < 4; i++) { const a = p[i], b = p[(i + 1) % 4]; s > 0 ? m.tri(a, b, t, STONE) : m.tri(b, a, t, STONE); } }
/** Split gate: one tower cut down the middle, the two inner faces smooth. gap = opening width, h = height, brick = brick panels in stone (true) or all stone. Total width about gap + h * 0.9. */
export const candiBentar = piece((out, x, y, z, rot, { gap = 2.2, h = 6, brick = true, lod = 0 }) => {
  const m = start(out, x, y, z, rot), k = h / 100, B = brick ? BRICK : mul(STONE, .93), b = brick ? S.brick : S.carved;
  for (const s of [-1, 1]) {
    const flat = -s, xi = s * gap / 2, X = w => xi + s * w / 2, at = c => () => xi + s * c;
    if (lod > 1) { sq(m, X(40 * k), 0, 40 * k, 24 * k, -.4, 2 * k, [[.4 + 36 * k, -3 * k, 0, mix(B, STONE, .4)]], { flat }); sq(m, X(27 * k), 0, 27 * k, 17 * k, 30 * k, 0, [[30 * k, -1 * k, 0, mix(B, STONE, .5)]], { flat }); sq(m, X(17 * k), 0, 17 * k, 13 * k, 60 * k, 0, [[40 * k, -5.5 * k]], { flat }); continue; }
    if (lod) { sq(m, X(40 * k), 0, 40 * k, 24 * k, -.4, 4 * k, [[.4 + 4 * k, 0], [0, -2 * k], [6 * k, 0, b, B], [0, 2 * k], [3 * k, 0], [0, -4 * k]], { flat }); sq(m, X(30 * k), 0, 30 * k, 20 * k, 13 * k, 0, [[26 * k, 0, b, B], [2 * k, 2 * k], [4 * k, 0], [0, -2 * k]], { flat }); sq(m, X(35 * k) + s * 17 * k, 0, 10 * k, 14 * k, 13 * k, 0, [[17 * k, 0, b, B], [2 * k, 1.5 * k], [3 * k, 0], [9 * k, -4 * k]]); crown(m, X, 29 * k, 18 * k, 45 * k, 49 * k, 5, { flat, brick, lod }); halfPeak(m, xi, s, 6 * k, 3 * k, 93 * k, h); continue; }
    sq(m, X(40 * k), 0, 40 * k, 24 * k, -.5, 4.4 * k, [[.5 + 2.6 * k, 0], [0, -1 * k], [1.4 * k, 0], [1 * k, -1.4 * k], [0, -.5 * k], [3.6 * k, 0, b, B], [0, .5 * k], [1 * k, 1.2 * k], [1.7 * k, 0, LOTUS], [0, .8 * k], [1.2 * k, 0], [.5 * k, -.6 * k]], { flat }); // plinth, 13 k high
    sq(m, X(30 * k), 0, 30 * k, 18 * k, 13 * k, 1.2 * k, [[1.6 * k, 0], [.8 * k, -.9 * k], [0, -.3 * k], [23.6 * k, 0, S.brick === b ? b : 0, B], [0, .5 * k], [1.2 * k, 0, BEADS], [.8 * k, .8 * k], [2 * k, 0, SCROLL], [0, .9 * k], [1.6 * k, 0], [.4 * k, -.5 * k]], { flat });
    for (const a of [1.5 * k, 28.6 * k]) sq(m, xi + s * a, 0, 3 * k, 19.2 * k, 15.4 * k, 0, [[1 * k, .3 * k], [0, -.3 * k], [21.4 * k, 0], [1.2 * k, .4 * k]], { flat: a < 2 * k ? flat : 0, cap: false }); // stone frame of the brick panel
    sq(m, X(20 * k), 0, 20 * k, 23 * k, 13 * k, 1 * k, [[2.6 * k, 0], [.8 * k, -.8 * k], [2.4 * k, 0, KEY], [0, -.5 * k], [18 * k, 0, b, B], [0, .5 * k], [.8 * k, .7 * k], [2.4 * k, 0, LOTUS], [0, .9 * k], [1.7 * k, 0], [.5 * k, -.6 * k], [2.4 * k, 0, S.carved], [0, .4 * k], [1 * k, 0]], { flat });
    for (const f of [-1, 1]) { block(m, X(20 * k), 20.6 * k, f * 11.4 * k, 11.6 * k, 2 * k, 2.6 * k, 0, STONE, ''); fan(m, X(20 * k), 22.4 * k, f * 11.6 * k, 0, f, 15.4 * k, 13 * k, mul(STONE, 1.04)); }
    sq(m, xi + s * 35 * k, 0, 11 * k, 13.5 * k, 13 * k, .6 * k, [[1.6 * k, 0], [0, -.6 * k], [11.4 * k, 0, b, B], [0, .5 * k], [.8 * k, .7 * k], [1.8 * k, 0, SCROLL], [0, .7 * k], [1.2 * k, 0]]); // shoulder with its own small crown
    { const e = 1.4 * k; for (const f of [-1, 1]) leaf(m, xi + s * (40.5 * k + e), 29.8 * k, f * (6.7 * k + e), s * .75, f * .66, 6 * k, 3.4 * k); const t = crown(m, at(34.6 * k), 9.6 * k, 11.5 * k, 29.8 * k, 12.6 * k, 2, { brick }); leaf(m, xi + s * 34.6 * k, t - 1 * k, 0, s, 0, 7 * k, 3.6 * k, STONE, 0, .3); }
    const t = crown(m, X, 28.6 * k, 17 * k, 44.7 * k, 44.1 * k, 5, { flat, brick }); sq(m, X(5.6 * k), 0, 5.6 * k, 5.4 * k, t, 0, [[1 * k, 0], [0, .9 * k], [1 * k, 0], [0, -1 * k], [1.4 * k, 0, S.carved], [0, .5 * k], [.6 * k, 0], [0, .5 * k], [.8 * k, 0]], { flat }); halfPeak(m, xi, s, 6.6 * k, 3.7 * k, t + 4.7 * k, h);
  }
});
/** Door leaves in a carved and gilded frame, standing on y with its back at z. Used by gates, shrine towers and halls. dir = 1 front, -1 back. */
export function door(m, x, y, z, w, h, { dir = 1, lod = 0, color = C.red } = {}) {
  if (lod) return block(m, x, y, z, w * 1.12, h * 1.04, w * .16, S.prada, color);
  const f = w * .11, d = w * .1, F = (a, b, c, e, g, s, col) => block(m, x + a, y + b, z + dir * g / 2, c, e, g, s, col, dir > 0 ? 'bn' : 'bs');
  F(0, 0, w, h, d * .5, S.wood, C.dark); for (const s of [-1, 1]) { F(s * w * .26, h * .03, w * .43, h * .9, d * 1.1, S.prada, color); F(s * w * .26, h * .1, w * .3, h * .32, d * 1.5, S.prada, C.green); F(s * w * .26, h * .52, w * .3, h * .34, d * 1.5, S.prada, C.green); F(s * (w / 2 + f / 2), 0, f, h, d * 2, S.prada, C.wood); F(s * (w / 2 + f * 1.5), 0, f, h * 1.02, d * 1.3, S.relief, C.wood); }
  F(0, 0, w * .05, h * .95, d * 1.9, S.gold, C.gold); F(0, h * .95, w + f * 2, f * 1.1, d * 2.2, S.prada, C.wood); F(0, h * .95 + f * 1.1, w + f * 4.4, f * .8, d * 2.8, S.relief, C.wood);
}
/** Roofed ceremonial gate with closed carved door, stairs and Bhoma face. w = door width; whole gate about h * 0.7 wide. stairs: true, 'front' or false. back = also dress the far side. dragons = naga along the stairs. The door sill is h * 0.09 above the ground. */
export const koriAgung = piece((out, x, y, z, rot, { h = 9, w = 1.5, brick = true, stairs = true, back = true, dragons = false, lod = 0 }) => {
  const m = start(out, x, y, z, rot), k = h / 100, B = brick ? BRICK : mul(STONE, .93), b = brick ? S.brick : S.carved, fl = 9 * k, X = c => () => c;
  if (lod > 1) { sq(m, 0, 0, 62 * k, 20 * k, -.4, 0, [[.4 + 36 * k, -2 * k, 0, mix(B, STONE, .4)]]); sq(m, 0, 0, 36 * k, 23 * k, 0, 0, [[56 * k, -1 * k, 0, mix(B, STONE, .4)], [24 * k, -4 * k], [20 * k, -7 * k]]); return; }
  const hd = 29 * k, zf = 12.4 * k;
  if (lod) { sq(m, 0, 0, 62 * k, 25 * k, -.4, 2 * k, [[.4 + 9 * k, 0]]); sq(m, 0, 0, 36 * k, 22 * k, fl, 0, [[37 * k, 0, b, B], [2 * k, 2 * k], [3 * k, 0], [0, -2 * k]]); for (const s of [-1, 1]) { sq(m, s * 24 * k, 0, 15 * k, 16 * k, fl, 0, [[25 * k, 0, b, B], [2 * k, 1.5 * k], [3 * k, 0], [9 * k, -4 * k]]); door(m, 0, fl, s * 10.6 * k, w, hd, { lod }); } crown(m, X(0), 34 * k, 21 * k, 51 * k, 40 * k, 4, { brick, lod }); sq(m, 0, 0, 5 * k, 5 * k, 91 * k, 0, [[9 * k, -2.4 * k]]); return; }
  sq(m, 0, 0, 66 * k, 24 * k, -.5, 2.6 * k, [[.5 + 2 * k, 0], [0, -.8 * k], [1 * k, -1 * k], [0, -.4 * k], [3 * k, 0, b, B], [0, .4 * k], [.8 * k, .9 * k], [1.3 * k, 0, LOTUS], [0, .6 * k], [.9 * k, 0]]);
  sq(m, 0, 0, 36 * k, 21 * k, fl, 1 * k, [[2 * k, 0], [.8 * k, -.8 * k], [0, -.2 * k], [33 * k, 0, brick ? b : 0, B], [0, .5 * k], [.8 * k, .8 * k], [2.4 * k, 0, SCROLL], [0, 1 * k], [1.6 * k, 0], [.6 * k, -.6 * k]]);
  for (const s of [-1, 1]) for (const a of [16.6, 12.2]) sq(m, s * a * k, 0, 2.8 * k, 22.6 * k, fl + 2.6 * k, 0, [[1.2 * k, .4 * k], [0, -.4 * k], [30.6 * k, 0, a < 14 ? S.carved : 0], [1 * k, .5 * k]], { cap: false });
  for (const f of back ? [1, -1] : [1]) { // portal, carved stone surround, Bhoma
    for (const s of [-1, 1]) sq(m, s * (w / 2 + w * .22 + 1.8 * k), f * (zf - 1.2 * k), 3.6 * k, 4 * k, fl, .5 * k, [[2 * k, 0], [0, -.5 * k], [hd - 3 * k, 0, S.carved, mul(STONE, 1.05)], [.8 * k, .6 * k], [1.6 * k, 0, BEADS], [0, .4 * k], [1 * k, 0]]);
    door(m, 0, fl, f * (zf - 1.8 * k), w, hd, { dir: f }); sq(m, 0, f * (zf - 1.2 * k), w * 1.44 + 7 * k, 4 * k, fl + hd + 1.4 * k, .4 * k, [[1 * k, .6 * k], [2 * k, 0, SCROLL], [0, .6 * k], [1 * k, 0], [0, -1 * k], [1.4 * k, 0]]);
    const c = Math.cos(rot), n = Math.sin(rot), Z = f * (zf + 1.6 * k); bhoma(out, x + n * Z, y + fl + hd + 12.6 * k, z + c * Z, rot + (f < 0 ? Math.PI : 0), { s: 23 * k }); m.at(x, y, z, rot);
    if (stairs && (f > 0 || stairs !== 'front')) { const st = Math.max(2, Math.round(fl / .19)), run = .28, D = st * run, sw = w + 9 * k; surf(m, 0); for (let i = 0; i < st; i++) block(m, 0, 0, f * (12 * k + 2.2 * k + D - run * (i + .5)), sw, fl * (i + 1) / st, run + .001, S.paras, mul(STONE, i % 2 ? .94 : 1), 'b'); for (const s of [-1, 1]) { const cx = s * (sw / 2 + 2 * k), z0 = 14 * k; m.a[3] = 0; const e = f * (z0 + D + 1 * k), t0 = fl + 3 * k, t1 = 5 * k, a = cx - 2 * k, bb = cx + 2 * k, zz = f * z0; const Qd = f > 0 ? (p, q, r, t) => m.quad(p, q, r, t, STONE) : (p, q, r, t) => m.quad(q, p, t, r, STONE); Qd([a, t1, e], [bb, t1, e], [bb, t0, zz], [a, t0, zz]); Qd([bb, 0, e], [bb, 0, zz], [bb, t0, zz], [bb, t1, e]); Qd([a, 0, zz], [a, 0, e], [a, t1, e], [a, t0, zz]); Qd([a, 0, e], [bb, 0, e], [bb, t1, e], [a, t1, e]); sq(m, cx, e + f * 1.6 * k, 4.8 * k, 4.8 * k, -.3, .4 * k, [[.3 + 1.6 * k, 0], [0, -.4 * k], [4 * k, 0, S.carved], [.6 * k, .6 * k], [1 * k, 0]]); if (dragons) { const q = f * (z0 + D + 3 * k); naga(out, x + c * cx + n * q, y + 5.6 * k, z - n * cx + c * q, rot + (f < 0 ? Math.PI : 0), { len: D + 2 * k, rise: fl - 3.4 * k, h: 15 * k }); m.at(x, y, z, rot); surf(m, 0); } else leaf(m, cx, 7 * k, e + f * 1.6 * k, 0, f, 7 * k, 4.6 * k, STONE, S.carved, .5); } }
  }
  for (const s of [-1, 1]) {
    const c = s * 24.6 * k; sq(m, c, 0, 15 * k, 16 * k, fl, .8 * k, [[1.8 * k, 0], [.6 * k, -.8 * k], [20.4 * k, 0, brick ? b : 0, B], [0, .5 * k], [.8 * k, .7 * k], [2 * k, 0, LOTUS], [0, .8 * k], [1.4 * k, 0], [.5 * k, -.5 * k]]);
    for (const f of [-1, 1]) { const zz = f * 8 * k; block(m, c, fl + 4.4 * k, zz, 8.6 * k, 15 * k, 1.8 * k, S.carved, mul(STONE, 1.04)); block(m, c, fl + 6.2 * k, zz, 4.6 * k, 9.4 * k, 1.84 * k, 0, 0x2a2723); block(m, c, fl + 4.4 * k, zz + f * 1.2 * k, 7 * k, 1.6 * k, 2.8 * k, 0, STONE, ''); fan(m, c, fl + 18.4 * k, zz + f * .6 * k, 0, f, 6.4 * k, 10 * k); sq(m, c, zz + f * 1.5 * k, 2 * k, 1.4 * k, fl + 6 * k, 0, [[3 * k, 0, S.carved], [2.4 * k, -.35 * k], [1.2 * k, -.3 * k]], { color: mul(STONE, 1.1) }); } // niche with a small figure
    crown(m, X(c), 14 * k, 14.5 * k, fl + 27.5 * k, 19 * k, 2, { brick }); leaf(m, c, fl + 45.6 * k, 0, s, 0, 8 * k, 4 * k, STONE, 0, .15);
    sq(m, s * 35 * k, 0, 7 * k, 12 * k, fl, .5 * k, [[1.6 * k, 0], [0, -.5 * k], [11 * k, 0, b, B], [.8 * k, .8 * k], [1.6 * k, 0, SCROLL], [0, .6 * k], [1.2 * k, 0], [0, -1.4 * k], [2.4 * k, 0], [.8 * k, .5 * k], [1 * k, 0]]); corners(m, s * 35 * k, 0, 4 * k, 6.4 * k, fl + 16 * k, 5 * k, 2.8 * k); leaf(m, s * 35 * k, fl + 20 * k, 0, s, 0, 7 * k, 3.4 * k, STONE, 0, .2);
  }
  const t = crown(m, X(0), 34 * k, 20 * k, 50.2 * k, 41 * k, 4, { brick }), g = 100 * k - t; surf(m, 0); sq(m, 0, 0, 4.6 * k, 4.6 * k, t, 0, [[g * .12, 0], [0, .8 * k], [g * .1, 0, BEADS], [0, -.9 * k], [g * .14, .7 * k], [g * .1, 0], [g * .54, -2.7 * k]]); corners(m, 0, 0, 2.4 * k, 2.4 * k, t + g * .2, g * .5, 1.8 * k, STONE);
});
/** Tiered shrine tower, tiers = 1,3,5,7,9,11 black palm-fibre roofs. s = base width. Height about s * (1.2 + tiers * 0.45). */
export const meru = piece((out, x, y, z, rot, { tiers = 5, s = 3, brick = true, lod = 0, thatch = false }) => {
  const m = start(out, x, y, z, rot), B = brick ? BRICK : mul(STONE, .93), b = brick ? S.brick : S.carved, n = Math.max(1, tiers), W = i => s * (1.36 - .84 * i / Math.max(n, 3)), col = thatch ? C.thatch : C.ijuk, u = s / 100;
  if (lod > 1) sq(m, 0, 0, s, s, -.4, 0, [[.4 + .62 * s, 0, 0, mix(B, STONE, .5)]], { cap: false });
  else if (lod) sq(m, 0, 0, s, s, -.4, 6 * u, [[.4 + .1 * s, 0], [0, -7 * u], [.36 * s, 0, b, B], [0, 7 * u], [.16 * s, 0]]);
  else { sq(m, 0, 0, s * .92, s * .92, -.4, 10 * u, [[.4 + 5 * u, 0], [0, -3 * u], [4 * u, 0], [3 * u, -4 * u], [0, -2 * u], [14 * u, 0, b, B], [0, 2 * u], [3 * u, 3 * u], [6 * u, 0, LOTUS], [0, 2 * u], [4 * u, 0], [0, -7 * u], [10 * u, 0, S.carved, mul(STONE, 1.04)], [0, 2 * u], [3 * u, 3 * u], [5 * u, 0, BEADS], [0, 2 * u], [4 * u, 0]]); corners(m, 0, 0, s * .52, s * .52, 38 * u, 15 * u, 9 * u, STONE); for (const a of [-1, 1]) for (const c of [-1, 1]) sq(m, a * s * .44, c * s * .44, 9 * u, 9 * u, 9 * u, 0, [[16 * u, 0]], { cap: false }); for (const [a, c] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { fan(m, a * s * .505, 38 * u, c * s * .505, a, c, 15 * u, 26 * u); fan(m, a * s * .46, 12 * u, c * s * .46, a, c, 13 * u, 24 * u, mul(STONE, 1.05)); } }
  let h = .62 * s; const bw = .6 * s;
  if (lod < 2) { sq(m, 0, 0, bw, bw, h - .02, 0, lod ? [[.46 * s, 0, S.prada, C.wood]] : [[4 * u, 4 * u, S.relief, C.wood], [0, -4 * u], [32 * u, 0, S.prada, mix(C.wood, C.red, .35)], [4 * u, 3 * u, S.relief, C.wood], [6 * u, 3 * u, S.prada, C.wood]], { cap: false }); if (!lod) { for (const a of [-1, 1]) for (const c of [-1, 1]) block(m, a * bw * .53, h, c * bw * .53, 5 * u, 44 * u, 5 * u, S.relief, C.wood); door(m, 0, h + 3 * u, bw / 2 - 1 * u, .24 * s, .28 * s); } }
  h += .36 * s; let sum = 0; for (let i = 0; i < n; i++) sum += 1.12 - .24 * i / n; const unit = .45 * s * n / sum;
  for (let i = 0; i < n; i++) {
    const p = unit * (1.12 - .24 * i / n), w = W(i), last = i === n - 1, nw = last ? w * .1 : W(i + 1) * .5, rise = last ? p * 1.25 : p * .76, th = p * .27;
    if (lod > 1) { m.a[3] = S.fibre; m.taper(0, h, 0, w, w, h + rise, nw, nw, col, false); if (i === n - 1) sq(m, 0, 0, s * .34, s * .34, .6 * s, 0, [[h - .6 * s, -s * .1, S.fibre, C.dark]], { cap: false }); }
    else roof(m, 0, 0, w, w, h, rise, { rw: nw, rd: nw, thick: th, sag: .3, lift: p * (lod ? 0 : .12), n: lod ? 1 : 4, rows: lod ? 1 : 3, color: col, edge: 1.35, under: lod ? null : [i ? w * .5 : bw, i ? w * .5 : bw] });
    if (!last && lod < 2) { sq(m, 0, 0, nw * .94, nw * .94, h + rise * .8, 0, [[p * 1.32 - rise * .8, 0, S.prada, mix(C.wood, C.red, .3)]], { cap: false }); if (!lod) for (const a of [-1, 1]) for (const c of [-1, 1]) block(m, a * nw * .47, h + rise * .8, c * nw * .47, 4 * u, p * 1.32 - rise * .8, 4 * u, S.gold, C.gold); }
    h += last ? rise : p;
  }
  if (lod < 2) { m.a[3] = 0; m.lathe(0, 0, [[4.5 * u, h - 3 * u], [6 * u, h], [3 * u, h + 3 * u], [5 * u, h + 7 * u], [2.4 * u, h + 11 * u], [0, h + 20 * u]], lod ? STONE : mul(STONE, 1.05), lod ? 4 : 8); }
});
/** Small household or field shrine with a little roof. roof: 'ijuk' | 'thatch' | 'tile'. cloth = wrapped in 'yellow', 'white' or 'poleng' cloth, or '' for none. */
export const shrine = piece((out, x, y, z, rot, { h = 2.4, roof: R = 'ijuk', cloth = 'yellow', brick = false, lod = 0 }) => {
  const m = start(out, x, y, z, rot), k = h / 100, B = brick ? BRICK : mul(STONE, .95), col = R === 'tile' ? C.tile : R === 'thatch' ? C.thatch : C.ijuk, cc = cloth === 'white' ? C.white : cloth === 'poleng' ? 0xffffff : C.yellow, cs = cloth === 'poleng' ? S.poleng : S.weave;
  if (lod > 1) { sq(m, 0, 0, 27 * k, 27 * k, -.2, 0, [[.2 + 72 * k, -1 * k]], { cap: false }); m.a[3] = R === 'tile' ? 0 : S.fibre; m.taper(0, 72 * k, 0, 48 * k, 48 * k, 98 * k, .02, .02, col); return; }
  if (lod) { sq(m, 0, 0, 24 * k, 24 * k, -.3, 5 * k, [[.3 + 8 * k, 0], [0, -4 * k], [36 * k, 0, 0, B], [0, 4 * k], [6 * k, 0]]); if (cloth) sq(m, 0, 0, 27 * k, 27 * k, 18 * k, 0, [[16 * k, 0, cs, cc]], { cap: false }); block(m, 0, 50 * k, 0, 21 * k, 24 * k, 21 * k, S.prada, C.wood); (R === 'tile' ? out.mesh('roofTile').at(x, y, z, rot) : surf(m, S.fibre)).taper(0, 72 * k, 0, 48 * k, 48 * k, 98 * k, 2 * k, 2 * k, col); return; }
  sq(m, 0, 0, 24 * k, 24 * k, -.3, 7 * k, [[.3 + 4 * k, 0], [0, -1.6 * k], [3 * k, 0], [2 * k, -2.4 * k], [0, -1.4 * k], [24 * k, 0, brick ? S.brick : S.carved, B], [0, 1.4 * k], [2.4 * k, 2.4 * k], [4 * k, 0, LOTUS], [0, 1.6 * k], [3 * k, 0], [0, -3 * k], [5 * k, 0]]); corners(m, 0, 0, 16 * k, 16 * k, 42 * k, 9 * k, 5 * k, STONE);
  if (cloth) { sq(m, 0, 0, 27 * k, 27 * k, 13 * k, 1.4 * k, [[17 * k, -.8 * k, cs, cc]], { cap: false }); sq(m, 0, 0, 27 * k, 27 * k, 26 * k, 1.4 * k, [[5 * k, 0, S.weave, cloth === 'yellow' ? C.white : C.yellow]], { cap: false }); }
  sq(m, 0, 0, 20 * k, 20 * k, 50 * k, 1.6 * k, [[1.6 * k, 0, S.relief, C.wood], [0, -1.6 * k], [18 * k, 0, S.prada, mix(C.wood, C.red, .3)], [2 * k, 2 * k, S.relief, C.wood], [2.4 * k, 0, S.gold, C.gold]], { cap: false }); block(m, 0, 52 * k, 10 * k, 10 * k, 16 * k, 1.4 * k, S.prada, C.red); block(m, 0, 52 * k, 10.4 * k, .8 * k, 16 * k, 1.6 * k, S.gold, C.gold);
  const r = R === 'tile' ? out.mesh('roofTile').at(x, y, z, rot) : m; roof(r, 0, 0, 50 * k, 50 * k, 71 * k, 25 * k, { rw: 3 * k, rd: 3 * k, thick: (R === 'tile' ? 2 : 5.4) * k, sag: .3, lift: 1.6 * k, n: 2, rows: 2, color: col, edge: 1.35, under: null }); surf(m, S.wood); m.quad([-23 * k, 72 * k, -23 * k], [23 * k, 72 * k, -23 * k], [23 * k, 72 * k, 23 * k], [-23 * k, 72 * k, 23 * k], C.dark); sq(m, 0, 0, 4 * k, 4 * k, 95 * k, 0, [[1.4 * k, .6 * k], [3.6 * k, -2.5 * k]]);
});
/** Open pavilion: raised base, carved posts, hip roof. w along the front, d deep. roof: 'tile' | 'thatch' | 'ijuk'. posts = per long side. floor = base height. tiers = stacked roofs (tumpang). */
export const bale = piece((out, x, y, z, rot, { w = 6, d = 4, h = 2.6, floor = .6, roof: R = 'tile', posts = 3, tiers = 1, brick = true, stairs = true, carved = true, lod = 0 }) => {
  const m = start(out, x, y, z, rot), B = brick ? BRICK : mul(STONE, .95), b = brick ? S.brick : 0, tile = R === 'tile', col = tile ? C.tile : R === 'thatch' ? C.thatch : C.ijuk, r = tile ? out.mesh('roofTile').at(x, y, z, rot) : m, top = floor + h;
  if (lod) sq(m, 0, 0, w, d, -.3, 0, [[.3 + floor, 0, b, B]]); else { sq(m, 0, 0, w, d, -.4, .06, [[.4 + floor * .16, 0], [0, -.06], [floor * .5, 0, b, B], [0, .05], [floor * .14, 0], [0, .06], [floor * .2, 0]], { cap: false }); m.a[3] = S.slab; m.quad([-w / 2 - .11, floor, d / 2 + .11], [w / 2 + .11, floor, d / 2 + .11], [w / 2 + .11, floor, -d / 2 - .11], [-w / 2 - .11, floor, -d / 2 - .11], 0x9a958a); if (stairs && floor > .3) { const n = Math.round(floor / .18); for (let i = 0; i < n - 1; i++) block(m, 0, 0, d / 2 + .11 + .28 * (n - 1.5 - i), Math.min(1.4, w * .3), floor * (i + 1) / n, .281, 0, STONE); } }
  if (lod > 1) { block(m, 0, floor, 0, w * .8, h, d * .8, S.wood, mul(C.dark, .9), 'bt'); }
  else { const pw = .15, pc = carved ? C.wood : 0x6b4a30; for (let i = 0; i < posts; i++) for (const s of [-1, 1]) { const px = (i / (posts - 1) - .5) * (w - .5), pz = s * (d / 2 - .25); if (lod) { block(m, px, floor, pz, pw, h, pw, S.wood, pc, 'bt'); continue; }
      sq(m, px, pz, .2, .2, floor, .06, [[.1, 0], [.08, -.05], [.08, 0]], { cap: false }); sq(m, px, pz, pw, pw, floor + .26, .02, [[.12, 0, carved ? S.prada : S.wood, pc], [.05, -.02, S.wood, pc], [h - 1.02, 0, S.wood, pc], [.05, .02, S.wood, pc], [.2, 0, carved ? S.prada : S.wood, pc], [.32, .12, carved ? S.relief : S.wood, pc]], { cap: false }); }
    if (!lod) for (const s of [-1, 1]) { block(m, 0, top - .16, s * (d / 2 - .25), w - .2, .16, .13, S.wood, pc, ''); block(m, s * (w / 2 - .25), top - .15, 0, .13, .15, d - .2, S.wood, pc, ''); } }
  let y0 = top - .12, W = w + 1.4, D = d + 1.4; for (let i = 0; i < tiers; i++) {
    const last = i === tiers - 1, rh = Math.min(W, D) * .42, rw = Math.max(.2, last ? W - D : W * .52), rd = last ? .12 : D * .52;
    if (lod > 1) r.taper(0, y0, 0, W, D, y0 + rh, rw, rd, col); else roof(r, 0, 0, W, D, y0, rh, { rw, rd, thick: tile ? .1 : .24, sag: tile ? .1 : .16, lift: lod ? 0 : tile ? .08 : .12, n: lod ? 1 : 4, rows: lod ? 1 : 2, color: col, s: tile ? 0 : S.fibre, round: tile ? 0 : .5, edge: tile ? .8 : 1.3, under: null });
    if (!lod) { m.a[3] = S.wood; const a = W / 2 - .05, c = D / 2 - .05, e = w / 2 - .2, f = d / 2 - .2, q = y0 + .02 + (tile ? .08 : .12), t = y0 + (i ? .1 : .4); if (!i) { m.quad([-a, q, c], [-e, t, f], [e, t, f], [a, q, c], C.dark); m.quad([a, q, -c], [e, t, -f], [-e, t, -f], [-a, q, -c], C.dark); m.quad([a, q, c], [e, t, f], [e, t, -f], [a, q, -c], C.dark); m.quad([-a, q, -c], [-e, t, -f], [-e, t, f], [-a, q, c], C.dark); m.quad([-e, t, -f], [e, t, -f], [e, t, f], [-e, t, f], mul(C.wood, .7)); } else m.quad([-a, q, -c], [a, q, -c], [a, q, c], [-a, q, c], C.dark);
      if (tile) ridges(m, W, D, y0, rh, rw, rd, last); else if (last) sq(m, 0, 0, rw * .9, .12, y0 + rh - .1, .05, [[.16, .05, S.fibre, mul(col, .9)], [.08, -.12, S.fibre, mul(col, .9)]]); if (!last) { sq(m, 0, 0, rw * .96, rd * .96, y0 + rh - .15, 0, [[.6, 0, S.prada, mix(C.wood, C.red, .3)]], { cap: false }); } }
    y0 += rh + .3; W *= .55; D *= .55;
  }
});
/** Raised ridge tiles, curled corner ornaments and the pot-shaped crown of a tile roof (in the 'stone' material, terracotta). */
export function ridges(m, W, D, y, rise, rw, rd, crown = true, c = 0x94482c) {
  m.a[3] = 0; for (const a of [-1, 1]) for (const b of [-1, 1]) { const p = [a * W / 2, y + .1 + .08, b * D / 2], q = [a * rw / 2, y + rise, b * rd / 2], dx = p[0] - q[0], dz = p[2] - q[2], l = Math.hypot(dx, dz), px = -dz / l * .09, pz = dx / l * .09, mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2 - rise * .03, mz = (p[2] + q[2]) / 2; let o = p; for (const t of [[mx, my, mz], q]) { const L = r => [r[0] + px, r[1] - .02, r[2] + pz], R = r => [r[0] - px, r[1] - .02, r[2] - pz], T = r => [r[0], r[1] + .1, r[2]]; m.quad(R(o), R(t), T(t), T(o), c); m.quad(L(t), L(o), T(o), T(t), c); o = t; } leaf(m, p[0] - dx / l * .12, p[1] + .02, p[2] - dz / l * .12, dx / l, dz / l, .34, .16, c, 0, .7); }
  if (rw > .25) { block(m, 0, y + rise - .04, 0, rw + .1, .16, .16, 0, c); if (crown) for (const a of [-1, 1]) leaf(m, a * rw / 2, y + rise + .06, 0, a, 0, .36, .18, c, 0, .7); } if (crown) sq(m, 0, 0, .22, .22, y + rise + .04, .04, [[.1, 0], [.05, -.07], [.1, .1], [.08, 0], [.26, -.13]], { color: c });
}
/** Wall along a line of points [[x,z],...], following the ground (yAt(x,z)). Brick panels, stepped stone cap and corner pillars. foot = how far the base goes below yAt. */
export function wall(out, pts, yAt, { h = 1.9, t = .35, brick = true, pillar = 4, lod = 0, ends = true, foot = .5, collide = true } = {}) {
  const m = surf(out.mesh('stone'), 0), B = brick ? BRICK : mul(STONE, .93), b = brick ? S.brick : 0, post = (x, z, y, rot, big) => { m.at(x, y, z, rot); if (lod) { block(m, 0, -.5, 0, .5, h + .9, .5, 0, STONE); return; } const e = big ? .06 : 0; sq(m, 0, 0, .4, .4, -.6, .07 + e, [[.6 + .22, 0], [0, -.05], [h - .42, 0, brick ? S.brick : S.carved, B], [0, .05], [.12, 0, BEADS], [0, .06], [.08, 0], [0, -.09], [.14, 0], [.05, -.05], [.2, -.15]]); if (big) leaf(m, 0, h + .2, 0, .7, .7, .34, .2, STONE, 0, .1); };
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < .05) continue; const n = Math.max(1, Math.round(L / (lod ? Math.max(pillar * 2, 8) * lod : pillar))), rot = Math.atan2(bx - ax, bz - az) - Math.PI / 2, l = L / n;
    for (let k = 0; k < n; k++) {
      const P = f => [ax + (bx - ax) * f, az + (bz - az) * f], [x, z] = P((k + .5) / n), p0 = P(k / n), p1 = P((k + 1) / n), y0 = yAt(...p0), y1 = yAt(...p1), y = Math.max(y0, y1) * .5 + Math.min(y0, y1) * .5, dn = Math.abs(y1 - y0) / 2 + foot; m.at(x, y, z, rot);
      if (lod > 1) { sq(m, 0, 0, l, t, -dn, 0, [[dn + h + .12, 0, 0, mix(B, STONE, .35)]], { sides: 'fb' }); continue; }
      if (lod) { sq(m, 0, 0, l, t, -dn, 0, [[dn + h, 0, b, B], [0, .08], [.14, 0]], { sides: 'fb' }); if (k || ends) post(...p0, y0, rot); continue; }
      sq(m, 0, 0, l, t, -dn, .06, [[dn + .2, 0], [.03, -.06], [h - .33, 0, b, B], [0, .05], [.1, 0], [0, .06], [.09, 0], [.05, -.08], [.1, 0], [.07, -.1]], { sides: 'fb' }); if (k || ends) post(...p0, y0, rot, !k);
    }
    if (ends) { const y = yAt(bx, bz); post(bx, bz, y, rot, true); } if (collide) out.collide((ax + bx) / 2, (az + bz) / 2, L, t, rot);
  }
  surf(m, 0);
}
/** Stone steps rising towards the back (local -z). w wide, n steps. */
export const steps = piece((out, x, y, z, rot, { w = 2, n = 4, rise = .17, run = .3, lod = 0 }) => { const m = start(out, x, y, z, rot); if (lod) return void m.quad([-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, rise * n, -run * n], [-w / 2, rise * n, -run * n], STONE); for (let i = 0; i < n; i++) sq(m, 0, -run * (i + .5), w, run, i ? rise * i - .02 : -.2, 0, [[(i ? .02 : .2) + rise - .05, 0], [0, .025], [.05, 0]], { sides: 'frl', color: mul(STONE, i % 2 ? .95 : 1.02) }); });
