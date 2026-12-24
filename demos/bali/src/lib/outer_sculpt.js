// Sculpting tools and carved figures for the outer landmarks: tubes, blobs, rocks, and the monkeys, dragons and guardians made from them.
// Everything is written in local coordinates of a Mesh frame (m.at(...)). Runs in the tile worker: no three.js, no DOM.
// The material is 'oStone' (mats/landmarks_outer.js). Its aux channels: x = glow at night, y = sway, z = surface kind (KIND), w = how mossy.
import { hash2 } from '../world.js';
export const KIND = { stone: 0, ashlar: 40, plaster: 80, shingle: 120, check: 160, wood: 200, bark: 250 };
export const C = { grey: 0x8a867c, dark: 0x5f5d56, pale: 0xb5afa2, white: 0xe9e6dc, moss: 0x55632f, brick: 0x9c5540, wood: 0x573f2d, gold: 0xc9982f, black: 0x24221f, red: 0x8c2f26, soil: 0x5a4632 };
const TAU = Math.PI * 2, norm = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
/** Mix two 0xRRGGBB colours. */
export const mix = (a, b, t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; let o = 0; for (const s of [16, 8, 0]) { const p = a >> s & 255, q = b >> s & 255; o |= Math.round(p + (q - p) * t) << s; } return o; };
export const shade = (c, k) => mix(c, k > 1 ? 0xffffff : 0, Math.abs(k - 1));
const colAt = (c, ...a) => typeof c === 'function' ? c(...a) : c;
/** Choose the surface for what follows: kind from KIND, moss 0..1, glow 0..1. */
export const surf = (m, kind = 0, moss = 0, glow = 0, sway = 0) => m.setAux(glow * 255, sway * 255, kind, moss * 255);

const lerpA = (a, t) => { const f = t * (a.length - 1), i = Math.min(a.length - 2, f | 0); return a[i] + (a[i + 1] - a[i]) * (f - i); };
/** Smooth tube through points. rad = number, array (spread evenly) or (t 0..1) => radius. flat squashes it sideways (1 = round). col = colour or (x,y,z,nx,ny,nz) => colour. */
export function tube(m, pts, rad, col, seg = 6, { caps = true, flat = 1, up = [0, 1, 0] } = {}) {
  const n = pts.length, R = i => typeof rad === 'function' ? rad(i / (n - 1)) : Array.isArray(rad) ? lerpA(rad, i / (n - 1)) : rad, rows = []; let N = null, len = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], p = pts[i], T = norm(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (i) len += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]);
    if (!N) { N = Math.abs(T[0] * up[0] + T[1] * up[1] + T[2] * up[2]) > .9 ? [0, 0, 1] : up; } const d = N[0] * T[0] + N[1] * T[1] + N[2] * T[2]; N = norm(N[0] - T[0] * d, N[1] - T[1] * d, N[2] - T[2] * d);
    const B = [T[1] * N[2] - T[2] * N[1], T[2] * N[0] - T[0] * N[2], T[0] * N[1] - T[1] * N[0]], r = R(i), row = [];
    for (let j = 0; j <= seg; j++) { const t = j / seg * TAU, c = Math.cos(t), s = Math.sin(t) * flat, nx = N[0] * c + B[0] * s, ny = N[1] * c + B[1] * s, nz = N[2] * c + B[2] * s, x = p[0] + nx * r, y = p[1] + ny * r, z = p[2] + nz * r, u = norm(nx, ny, nz); row.push(m.v(x, y, z, ...u, j / seg * TAU * r, len, colAt(col, x, y, z, ...u))); }
    row.p = p; row.T = T; row.r = r; rows.push(row);
  }
  for (let i = 0; i + 1 < n; i++) for (let j = 0; j < seg; j++) { const a = rows[i], b = rows[i + 1]; if (a.r > .001) m.face(a[j], a[j + 1], b[j + 1]); if (b.r > .001) m.face(a[j], b[j + 1], b[j]); }
  if (caps) for (const [row, k] of [[rows[0], -1], [rows[n - 1], 1]]) if (row.r > .02) { const e = row.p.map((v, q) => v + row.T[q] * k * row.r * .6), c = m.v(...e, ...row.T.map(v => v * k), 0, 0, colAt(col, ...e, ...row.T.map(v => v * k))); for (let j = 0; j < seg; j++) k > 0 ? m.face(row[j], row[j + 1], c) : m.face(row[j + 1], row[j], c); }
  return m;
}
/** Smooth curve through points (Catmull-Rom), n steps per piece: feed the result to tube(). */
export function curve(p, n = 4) { const o = []; for (let i = 0; i + 1 < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n; o.push(b.map((_, q) => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))); } } o.push(p[p.length - 1]); return o; }
/** Ellipsoid. yaw and pitch turn it. */
export function ball(m, x, y, z, rx, ry, rz, col, { seg = 8, rings = 5, yaw = 0, pitch = 0 } = {}) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), rows = [], turn = (a, b, c) => { const y1 = b * cp - c * sp, z1 = b * sp + c * cp; return [a * cy + z1 * sy, y1, -a * sy + z1 * cy]; };
  for (let i = 0; i <= rings; i++) { const f = i / rings * Math.PI - Math.PI / 2, cf = Math.cos(f), sf = Math.sin(f), row = []; for (let j = 0; j <= seg; j++) { const t = j / seg * TAU, a = Math.sin(t) * cf, b = sf, c = Math.cos(t) * cf, p = turn(a * rx, b * ry, c * rz), n = norm(...turn(a / rx, b / ry, c / rz)); row.push(m.v(x + p[0], y + p[1], z + p[2], ...n, t * rx, f * ry, colAt(col, x + p[0], y + p[1], z + p[2], ...n))); } rows.push(row); }
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = rows[i], b = rows[i + 1]; if (i) m.face(a[j], a[j + 1], b[j + 1]); if (i < rings - 1) m.face(a[j], b[j + 1], b[j]); } return m;
}
/** Rough boulder standing on y (centre at y + ry * sit). */
export function rock(m, x, y, z, rx, ry, rz, seed, col = C.grey, { seg = 7, rings = 5, sit = .5 } = {}) {
  const P = []; for (let i = 0; i <= rings; i++) { const f = i / rings * Math.PI - Math.PI / 2, row = []; for (let j = 0; j < seg; j++) { const t = (j + (i % 2) * .5) / seg * TAU, k = i === 0 || i === rings ? .9 : .72 + hash2(seed * 7.7 + i * 3.1, j * 5.3 + seed) * .5; row.push([x + Math.sin(t) * Math.cos(f) * rx * k, y + ry * sit + Math.sin(f) * ry * k, z + Math.cos(t) * Math.cos(f) * rz * k]); } P.push(row); }
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = P[i][j], b = P[i][(j + 1) % seg], c = P[i + 1][(j + 1) % seg], d = P[i + 1][j], s = i % 2; if (s) { if (i) m.tri(a, b, c, col); if (i < rings - 1) m.tri(a, c, d, col); } else { if (i) m.tri(a, b, d, col); if (i < rings - 1) m.tri(b, c, d, col); } } return m;
}
/** Stepped plinth: list of [width, height] slabs from the ground up. Returns the top height. */
export function plinth(m, x, y, z, slabs, col, depth = 1) { for (const [w, h] of slabs) { m.box(x, y + h / 2, z, w, h, w * depth, col); y += h; } return y; }

// ---------------------------------------------------------------- figures (front = +z)
const body = (base, moss = .4) => (x, y, z, nx, ny) => mix(shade(base, .78 + .22 * Math.min(1, y * 1.6 + .3) + ny * .06), C.moss, moss * Math.max(0, ny - .35) * .8);
/** Seated long-tailed macaque in mossy stone, about h high. pose: 'sit' | 'baby' | 'fruit' | 'pray'. q = 1 full, 0 coarse. */
export function monkey(m, x, y, z, rot, { h = 1, pose = 'sit', col = C.grey, moss = .55, q = 1, cloth = false } = {}) {
  m.at(x, y, z, rot, h); surf(m, KIND.stone, moss); const c = body(col), s = q ? 7 : 5, B = (a, b, d, e, f, g, k = c, o) => ball(m, a, b, d, e, f, g, k, { seg: s, rings: q ? 5 : 4, ...o }), T = (p, r, k = c) => tube(m, q ? curve(p, 2) : p, r, k, q ? 6 : 4), dk = shade(col, .35), r3 = (a, b, d) => t => t < .5 ? a + (b - a) * t * 2 : b + (d - b) * (t * 2 - 1);
  B(0, .24, -.04, .25, .24, .24); T([[0, .2, -.05], [0, .45, -.03], [0, .66, .03]], r3(.23, .2, .15)); B(0, .43, .1, .15, .17, .12);          // seat, back, belly
  B(0, .84, .06, .145, .15, .15); B(0, .79, .19, .085, .07, .08); B(0, .895, .165, .11, .028, .05);                                           // skull, muzzle, brow
  if (q) { B(0, .8, .262, .03, .018, .02, dk); B(0, .755, .245, .05, .008, .03, dk); for (const k of [-1, 1]) B(k * .052, .862, .193, .022, .02, .018, dk); tube(m, [[0, .97, .1], [0, 1.05, .02], [0, 1.02, -.05]], [.06, .045, .005], c, 5); }
  for (const k of [-1, 1]) {
    B(k * .155, .85, .03, .022, .05, .045);                                                                                                     // ears
    T([[k * .13, .2, 0], [k * .25, .44, .2], [k * .19, .06, .24]], r3(.13, .09, .055)); B(k * .19, .04, .31, .06, .04, .12);                    // legs and feet
    const hand = pose === 'pray' ? [k * .03, .56, .27] : pose === 'fruit' && k > 0 ? [.06, .66, .25] : pose === 'baby' ? [k * .1, .36, .27] : [k * .23, .47, .27];
    T([[k * .17, .63, .02], [k * .27, .44, .06], hand], r3(.075, .06, .042)); B(...hand, .05, .045, .055);
  }
  tube(m, curve([[0, .08, -.24], [.22, .05, -.34], [.38, .05, -.12], [.4, .06, .14]], q ? 4 : 2), t => .05 - t * .025, c, q ? 5 : 4);          // tail along the plinth
  if (pose === 'baby') { B(.02, .4, .27, .085, .1, .08); B(.02, .54, .28, .07, .07, .07); if (q) { B(.02, .52, .345, .035, .028, .03); for (const k of [-1, 1]) B(.02 + k * .072, .55, .27, .012, .025, .02); } }
  if (pose === 'fruit') B(.06, .71, .28, .06, .055, .055, mix(col, 0xb08a3a, .35));
  if (cloth) { surf(m, KIND.check); m.lathe(0, -.03, [[.275, .16], [.27, .27], [.25, .37]], 0xffffff, 10); } m.at(); return m;
}
/** Open-mouthed dragon head facing +z at the origin of the frame. size = head length in metres. Used by naga() and the spouts. */
function dragonHead(m, x, y, z, yaw, pitch, k, col, q) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), L = (a, b, c) => { b *= k; a *= k; c *= k; const b1 = b * cp + c * sp, c1 = -b * sp + c * cp; return [x + a * cy + c1 * sy, y + b1, z - a * sy + c1 * cy]; };
  const B = (a, b, c, rx, ry, rz, cl = col, o = {}) => ball(m, ...L(a, b, c), rx * k, ry * k, rz * k, cl, { seg: q ? 7 : 5, rings: 4, yaw, pitch: -pitch, ...o }), T = (p, r, cl = col, s = 5) => tube(m, p.map(v => L(...v)), Array.isArray(r) ? r.map(v => v * k) : r * k, cl, s), wh = 0xb9b3a2, red = mix(C.red, C.grey, .35);
  B(0, .06, 0, .3, .27, .34); T([[0, .12, .12], [0, .16, .42], [0, .2, .66], [0, .27, .74]], [.23, .19, .15, .06], col, 7); T([[0, -.1, .08], [0, -.2, .34], [0, -.2, .56], [0, -.13, .64]], [.17, .13, .1, .04], col, 6);  // skull, upper jaw curling up, lower jaw
  T([[0, -.04, .2], [0, -.06, .5], [0, -.02, .72], [0, .05, .8]], [.07, .06, .04, .005], red, 4);                                              // tongue
  for (const s of [-1, 1]) {
    B(s * .17, .27, .2, .085, .085, .085, wh); if (q) B(s * .2, .28, .265, .035, .035, .035, C.black); T([[s * .1, .33, .32], [s * .25, .4, .16], [s * .3, .46, -.06]], [.05, .06, .01]);                                    // bulging eye and brow
    T([[s * .13, .06, .6], [s * .14, -.06, .63], [s * .13, -.13, .6]], [.035, .025, .004], wh, 4); if (q) { T([[s * .1, -.13, .5], [s * .12, 0, .56], [s * .12, .06, .53]], [.03, .02, .004], wh, 4); for (let i = 0; i < 3; i++) T([[s * .17, .04, .24 + i * .11], [s * .17, -.05, .25 + i * .11]], [.026, .004], wh, 4); }
    T([[s * .24, .1, .02], [s * .44, .2, -.14], [s * .5, .42, -.26], [s * .42, .56, -.3]], [.11, .12, .08, .01]); T([[s * .22, -.04, 0], [s * .4, -.06, -.16], [s * .46, .08, -.32]], [.09, .08, .01]);                       // ear wings
  }
  for (let i = 0; i < 4; i++) T([[0, .24 + i * .02, .04 - i * .1], [0, .5 - i * .03, -.06 - i * .13], [0, .62 - i * .05, -.2 - i * .14]], [.09, .06, .006], mix(col, C.gold, .25), 4);                                        // crown flames
}
/** Naga along a line of points; head at the first point, tail at the last. r = body radius. */
export function naga(m, pts, r, { col = C.grey, moss = .6, q = 1, headYaw, headPitch = -.1, head = 3.4, tail = true } = {}) {
  surf(m, KIND.stone, moss); const c = body(col, .5), p = curve(pts, q ? 4 : 2), n = p.length; tube(m, p, t => r * (t < .1 ? .78 + t * 2.2 : 1 - Math.max(0, t - .55) * 1.5), c, q ? 8 : 5);
  if (q) for (let i = 2; i < n - 1; i += 1) { const a = p[i - 1], b = p[i], t = i / n, k = r * (1 - Math.max(0, t - .55) * 1.4), d = norm(b[0] - a[0], b[1] - a[1], b[2] - a[2]); tube(m, [[b[0] - d[0] * k * .5, b[1] + k * .85, b[2] - d[2] * k * .5], [b[0] + d[0] * k * .5, b[1] + k * 1.55, b[2] + d[2] * k * .5]], [k * .34, .005], c, 4); }
  const a = p[1], b = p[0], yaw = headYaw ?? Math.atan2(b[0] - a[0], b[2] - a[2]); dragonHead(m, b[0], b[1], b[2], yaw, headPitch, r * head, c, q);
  if (tail) { const e = p[n - 1], f = p[n - 2], d = norm(e[0] - f[0], 0, e[2] - f[2]); for (const s of [-.5, 0, .5]) tube(m, [[e[0], e[1], e[2]], [e[0] + d[0] * r * 1.4 + d[2] * s * r, e[1] + r * 1.7, e[2] + d[2] * r * 1.4 - d[0] * s * r], [e[0] + d[0] * r * (1.1 + s), e[1] + r * 3.4, e[2] + d[2] * r * (1.1 + s)]], [r * .45, r * .5, .005], c, 5); } return m;
}
/** Komodo dragon statue lying along +z, len metres from nose to tail, head raised. */
export function komodo(m, x, y, z, rot, { len = 2.6, col = C.grey, moss = .6, q = 1, spout = false } = {}) {
  m.at(x, y, z, rot, len / 2.6); surf(m, KIND.stone, moss); const c = body(col, .5), T = (p, r, s = 6, k = c) => tube(m, q ? curve(p, 3) : p, r, k, s);
  T([[.35, .07, -1.45], [.05, .1, -1.15], [-.12, .2, -.7], [0, .34, -.25], [.02, .42, .25], [0, .6, .62], [0, .82, .86]], t => t < .3 ? .035 + t * .42 : t < .72 ? .16 + Math.sin((t - .3) / .42 * Math.PI) * .09 : .15 - (t - .72) * .1, q ? 9 : 6);
  T([[0, .84, .82], [0, .9, 1.02], [0, .87, 1.27]], [.125, .13, .06], q ? 8 : 5); T([[0, .78, .9], [0, .75, 1.05], [0, .74, 1.2]], [.09, .075, .04], 5); T([[0, .79, 1.1], [.02, .77, 1.36], [.05, .72, 1.46]], [.03, .018, .004], 4, mix(C.red, C.grey, .4)); // head, jaw, tongue
  for (const s of [-1, 1]) { ball(m, s * .1, .96, 1.02, .035, .035, .04, C.black, { seg: 5, rings: 3 }); for (const [a, b] of [[.35, .3], [-.5, .24]]) { T([[s * .12, b + .06, a], [s * .36, b + .08, a - .05], [s * .4, .06, a + .1]], [.1, .075, .055], 5); T([[s * .4, .05, a + .06], [s * .44, .035, a + .28]], [.06, .02], 5); } }
  if (q) for (let i = 0; i < 12; i++) { const t = i / 11, zz = -1 + t * 1.75, yy = t < .45 ? .2 + t * .75 : t < .75 ? .56 : .56 + (t - .75) * 1.5; tube(m, [[t < .3 ? -.05 : 0, yy - .04, zz], [t < .3 ? -.05 : 0, yy + .12, zz - .06]], [.05, .004], c, 4); } m.at(); return m;
}
/** Rangda, the widow-witch who guards the Pura Dalem: long mane, tusks, tongue to the waist, clawed hands. h = height. */
export function rangda(m, x, y, z, rot, { h = 2.2, col = C.grey, moss = .5, q = 1, mirror = 1 } = {}) {
  m.at(x, y, z, rot, h); surf(m, KIND.stone, moss); const c = body(col, .45), hair = shade(col, .72), wh = 0xb9b3a2, T = (p, r, s = 6, k = c) => tube(m, q ? curve(p, 2) : p, r, k, s), B = (a, b, d, e, f, g, k = c) => ball(m, a, b, d, e, f, g, k, { seg: q ? 8 : 5, rings: q ? 5 : 4 });
  for (const s of [-1, 1]) { T([[s * .08, .42, 0], [s * .17, .24, .07], [s * .13, .03, .02]], [.095, .08, .055]); B(s * .14, .025, .08, .055, .03, .1); }                                                               // legs apart, big feet
  B(0, .42, 0, .15, .1, .12); T([[0, .4, 0], [0, .55, .01], [0, .68, 0]], [.13, .125, .13], 8); B(0, .47, .07, .1, .08, .08); for (const s of [-1, 1]) T([[s * .06, .64, .1], [s * .075, .54, .15], [s * .07, .46, .15]], [.035, .045, .03], 5);
  B(0, .82, .02, .13, .125, .12); B(0, .8, .11, .045, .035, .04); B(0, .755, .1, .088, .038, .055); surf(m, KIND.stone, 0); B(0, .765, .118, .062, .024, .042, C.black); for (let i = -2; i <= 2; i++) m.box(i * .022, .785, .152 - Math.abs(i) * .008, .017, .022, .012, wh, '');                                                  // head, broad nose, open jaw with a row of teeth
  tube(m, [[0, .755, .14], [0, .725, .185], [0, .65, .18], [0, .585, .165], [0, .55, .18]], [.03, .042, .046, .038, .006], mix(C.red, col, .15), 6, { flat: .3 }); surf(m, KIND.stone, moss);                                                                                                                                              // wide hanging tongue
  for (const s of [-1, 1]) {
    B(s * .056, .846, .118, .028, .023, .028, 0x857f70); if (q) B(s * .054, .842, .143, .01, .011, .008, C.black); T([[s * .012, .853, .152], [s * .055, .876, .152], [s * .11, .915, .1]], [.018, .025, .01], 5); tube(m, [[s * .05, .765, .15], [s * .066, .795, .172], [s * .07, .83, .165]], [.013, .011, .002], wh, 4); T([[s * .12, .84, 0], [s * .2, .9, -.01], [s * .22, .98, -.03]], [.05, .045, .005], 4);
    const up = s * mirror > 0, hd = up ? [s * .34, .86, .12] : [s * .27, .5, .2]; T([[s * .13, .67, 0], [s * .28, up ? .66 : .56, .03], hd], [.06, .05, .035]); B(...hd, .04, .045, .035); if (q) for (let i = -1; i <= 1; i++) tube(m, [[hd[0] + i * .022, hd[1] + .02, hd[2] + .02], [hd[0] + i * .045, hd[1] + (up ? .13 : -.02), hd[2] + (up ? .06 : .13)]], [.013, .002], wh, 4);
  }
  const n = q ? 21 : 9, hc = shade(mix(col, 0xb0a58c, .35), .95); for (let i = 0; i < n; i++) { const a = (i / (n - 1) - .5) * 4.9 + Math.PI, X = Math.sin(a), Z = Math.cos(a), k = hash2(i, h), l = .16 + k * .2, o = .2 + (i % 2) * .05; tube(m, [[X * .05, .95, Z * .06], [X * .13, .985 + (i % 2) * .03, Z * .12], [X * (o - .01), .87, Z * .18], [X * (o + .035), .62, Z * .2], [X * (o + .03 + k * .08), l, Z * .24 - .03]], [.024, .031, .035, .031, .003], i % 2 ? hc : hair, 4); }   // wild mane standing out from the head
  for (let i = -2; i <= 2; i++) T([[i * .04, .93, .06], [i * .075, 1.03 - Math.abs(i) * .025, .05]], [.035, .003], 4, mix(col, C.gold, .3)); m.at(); return m;
}
/** Arjuna drawing his bow: slim crowned archer in pleated cloth. h = height of the figure. */
export function arjuna(m, x, y, z, rot, { h = 3.2, col = C.white, q = 1 } = {}) {
  m.at(x, y, z, rot, h); surf(m, KIND.stone, .06); const c = (px, py, pz, nx, ny) => shade(col, .86 + .1 * ny + .06 * Math.min(1, py)), go = mix(col, C.gold, .12), T = (p, r, s = 8, k = c) => tube(m, q ? curve(p, 3) : p, r, k, q ? s : 5), B = (a, b, d, e, f, g, k = c, o) => ball(m, a, b, d, e, f, g, k, { seg: q ? 10 : 6, rings: q ? 7 : 4, ...o });
  T([[-.05, .5, 0], [-.13, .29, .05], [-.17, .05, .02]], [.075, .056, .034]); T([[.05, .5, 0], [.16, .3, .02], [.24, .05, -.05]], [.075, .056, .034]); B(-.18, .02, .07, .035, .024, .075); B(.27, .02, -.02, .035, .024, .075, c, { yaw: .7 });          // wide archer's stance
  T([[0, .47, 0], [0, .55, .005], [0, .64, .01], [0, .75, 0]], [.088, .07, .086, .06], 10); B(0, .705, 0, .125, .055, .062);                                                                                                                     // waist to shoulders
  T([[0, .74, 0], [0, .8, .005]], [.036, .032]); B(-.01, .855, .012, .05, .062, .055); B(-.02, .845, .064, .012, .012, .016); T([[0, .9, 0], [0, .955, -.02], [0, 1, -.07], [0, 1.0, -.12], [0, .95, -.13]], [.052, .046, .036, .026, .004], 7, go); m.lathe(0, 0, [[.053, .885], [.066, .9], [.058, .925], [.05, .93]], go, 10); // head and curled hair crown
  T([[-.115, .72, 0], [-.27, .715, .03], [-.42, .72, .05]], [.04, .031, .023], 7); B(-.44, .72, .052, .028, .034, .026); T([[.115, .72, 0], [.24, .7, -.06], [.12, .735, .055]], [.04, .031, .022], 7); B(.1, .738, .064, .026, .024, .026);           // arms: bow hand out, string hand at the cheek
  for (const s of [-1, 1]) m.at(x, y, z, rot, h).lathe(s * .185, .01, [[.001, .7], [.046, .7], [.046, .735], [.001, .735]], go, 7);
  const bow = []; for (let i = -6; i <= 6; i++) { const t = i / 6; bow.push([-.45 + .13 * t * t - (Math.abs(t) > .85 ? .03 : 0), .72 + t * .36, .055]); } tube(m, bow, t => .014 + .008 * Math.sin(t * Math.PI), go, 6); tube(m, [bow[0], [.09, .738, .072], bow[12]], .003, go, 4); tube(m, [[-.56, .72, .06], [.1, .738, .07]], .006, go, 4); T([[-.55, .72, .06], [-.62, .72, .06]], [.018, .001], 4, go);
  m.lathe(0, 0, [[.1, .33], [.13, .32], [.125, .36], [.105, .45], [.092, .53], [.098, .545], [.085, .56]], shade(col, .9), 14); for (let i = -1; i <= 1; i++) T([[i * .02, .53, .09], [i * .03, .4, .135], [i * .05, .24, .13], [i * .06, .13, .15]], [.026, .035, .03, .004], 5, go);           // pleated cloth, hanging sash
  T([[.05, .55, -.06], [.17, .42, -.16], [.3, .36, -.2], [.4, .42, -.24]], [.03, .04, .035, .004], 5, go); T([[.04, .72, -.05], [.1, .82, -.1], [.12, .92, -.12]], [.032, .034, .03], 6, go); for (let i = 0; i < 3; i++) T([[.11 + i * .015, .9, -.115], [.12 + i * .03, 1, -.13]], [.006, .004], 4, go); m.at(); return m;
}
/** Carved flame leaf (karang) used to crown walls and corners. */
export function flame(m, x, y, z, w, h, col, yaw = 0) { const c = Math.cos(yaw), s = Math.sin(yaw), P = (a, b, d) => [x + a * w * c + d * w * s, y + b * h, z - a * w * s + d * w * c]; for (const k of [-1, 1]) tube(m, [P(k * .1, 0, 0), P(k * .42, .34, 0), P(k * .3, .66, 0), P(k * .46, .84, 0)], [w * .16, w * .15, w * .09, .004], col, 4); tube(m, [P(0, 0, 0), P(0, .5, .06), P(0, .82, 0), P(.03, 1, 0)], [w * .2, w * .19, w * .1, .004], col, 5); return m; }

// ---------------------------------------------------------------- small furniture
/** Stone path lantern with a lit chamber. */
export function lantern(out, x, y, z, rot, h = 1.35, lod = 0) { const m = out.mesh('oStone').at(x, y, z, rot, h / 1.35); surf(m, KIND.stone, .6); m.box(0, .06, 0, .42, .3, .42, C.grey).taper(0, .2, 0, .26, .26, .74, .18, .18, C.grey).box(0, .79, 0, .38, .1, .38, C.grey); surf(m, 0, 0, .9); m.box(0, .95, 0, .2, .24, .2, 0xe9b765, 'tb'); surf(m, KIND.stone, .7); for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(a * .12, .95, b * .12, .07, .24, .07, C.grey, 'tb'); m.taper(0, 1.06, 0, .56, .56, 1.22, .24, .24, C.grey).taper(0, 1.22, 0, .2, .2, 1.38, .02, .02, C.grey); m.at(); if (!lod) out.light(x, y + h * .72, z, 0xffb45e, .5); }
/** Carved rubbish bin: a squat frog-mouthed stone drum. */
export function bin(m, x, y, z, rot) { m.at(x, y, z, rot); surf(m, KIND.stone, .35); m.lathe(0, 0, [[.27, -.1], [.32, .12], [.33, .4], [.28, .62], [.31, .68], [.31, .74]], C.grey, 10); m.lathe(0, 0, [[.31, .74], [.24, .74], [.22, .5], [.001, .5]], C.black, 10); for (const s of [-1, 1]) { ball(m, s * .13, .78, .16, .08, .08, .08, C.grey, { seg: 6, rings: 4 }); ball(m, s * .14, .8, .225, .03, .03, .03, C.black, { seg: 5, rings: 3 }); } tube(m, [[-.2, .5, .25], [0, .44, .335], [.2, .5, .25]], .03, C.dark, 5); m.at(); }
/** Two-post board. w wide, h high panel; id = text panel from outer_signs.js. */
export function board(out, S, x, y, z, rot, id, { w = 1.6, foot = .9, post = .12, frame = C.wood, roof = false, stone = false, glow = 0, both = false } = {}) {
  const s = S[id], h = w * s.h / s.w, m = out.mesh('oStone').at(x, y, z, rot); surf(m, stone ? KIND.stone : KIND.wood, stone ? .6 : .1); const c = stone ? C.grey : frame;
  if (stone) { m.box(0, foot / 2 - .2, 0, w + .5, foot + .4, .5, c).box(0, foot + h / 2, -.06, w + .24, h + .24, .22, c); } else { for (const k of [-1, 1]) m.box(k * (w / 2 - .08), (foot + h) / 2 + .05, -.09, post, foot + h + .5, post, c); m.box(0, foot + h / 2, -.03, w + .1, h + .1, .05, c, ''); }
  if (roof) { surf(m, KIND.shingle, .3); const W = w / 2 + .3, t = foot + h + .28; m.quad([-W, t, .4], [W, t, .4], [W, t + .32, -.06], [-W, t + .32, -.06], 0x5a4a38); m.quad([W, t, -.52], [-W, t, -.52], [-W, t + .32, -.06], [W, t + .32, -.06], 0x5a4a38); m.quad([W, t - .02, .4], [-W, t - .02, .4], [-W, t + .28, -.06], [W, t + .28, -.06], C.wood); m.quad([-W, t - .02, -.52], [W, t - .02, -.52], [W, t + .28, -.06], [-W, t + .28, -.06], C.wood); }
  panel(out, s, 0, foot + h / 2, stone ? .06 : 0, x, y, z, rot, w, glow); if (both) panel(out, s, 0, foot + h / 2, .07, x, y, z, rot + Math.PI, w, glow); m.at();
}
/** Just the lettered face of a sign, centred at local (lx,ly,lz) of the frame. */
export function panel(out, s, lx, ly, lz, x, y, z, rot, w, glow = 0) { const h = w * s.h / s.w, g = out.mesh('oSign').at(x, y, z, rot).setAux(glow * 255), a = s.x / 1024, b = (s.x + s.w) / 1024, c = 1 - (s.y + s.h) / 1024, d = 1 - s.y / 1024; g.quad([lx - w / 2, ly - h / 2, lz + .01], [lx + w / 2, ly - h / 2, lz + .01], [lx + w / 2, ly + h / 2, lz + .01], [lx - w / 2, ly + h / 2, lz + .01], 0xffffff, [[a, c], [b, c], [b, d], [a, d]]); }
