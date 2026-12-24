// Pieces that buildings are put together from: roofs, windows, doors, posts, railings, stairs, things on roofs. All draw with a Pen in its current frame.
import { S } from './archPen.js';
export const WOOD = 0x5b3a22, PARAS = 0x8f8a7e, BRICK = 0x9f6249, GOLD = 0xc9982f;
export const shade = (c, k) => { const f = v => Math.max(0, Math.min(255, Math.round(v * k))); return f(c >> 16 & 255) << 16 | f(c >> 8 & 255) << 8 | f(c & 255); };
export const mix = (a, b, t) => { const f = s => Math.round((a >> s & 255) * (1 - t) + (b >> s & 255) * t) << s; return f(16) | f(8) | f(0); };

/** Frame with the ridge along local x for a rectangle x0..x1, z0..z1: returns [half length, half width]. */
export function along(P, r) { const w = r.x1 - r.x0, d = r.z1 - r.z0, x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2; if (w >= d) { P.turn(0, x, z); return [w / 2, d / 2]; } P.turn(1, x, z); return [d / 2, w / 2]; }
/** Cap along a ridge or hip from a to b: a raised rib with two faces, w wide. */
function rib(P, ax, ay, az, bx, by, bz, w, h) { let sx = bz - az, sz = ax - bx; const l = Math.hypot(sx, sz) || 1; sx *= w / 2 / l; sz *= w / 2 / l; P.quad(ax - sx, ay - .03, az - sz, bx - sx, by - .03, bz - sz, bx, by + h, bz, ax, ay + h, az); P.quad(bx + sx, by - .03, bz + sz, ax + sx, ay - .03, az + sz, ax, ay + h, az, bx, by + h, bz); }
const CURL = [[-.3, .06, .1], [.04, .05, .1], [.27, .2, .085], [.3, .46, .055], [.14, .6, .015]];
/** Upturned end ornament (ikut celedu) at x,y,z leaning out along dx,dz. */
export function tail(P, x, y, z, dx, dz, s, full = true) {
  const far = P.reach(x, z, y); if (far > 1) { const q = [[-.02, .06], [.3, .3], [.16, .6], [.12, .26]].map(([a, b]) => [x + dx * a * s, y + b * s, z + dz * a * s]); P.quad(...q[0], ...q[1], ...q[2], ...q[3]); P.quad(...q[3], ...q[2], ...q[1], ...q[0]); return; } if (far) full = false; // far from any road: a flat horn, or a plainer curl
  const sx = dz, sz = -dx, C = full ? CURL : [CURL[1], CURL[2], CURL[4]]; for (let i = 0; i + 1 < C.length; i++) {
    const [a, b, w] = C[i], [c, d, v] = C[i + 1], tx = c - a, ty = d - b, l = Math.hypot(tx, ty), nx = -ty / l, ny = tx / l, h = w * 1.5, k = v * 1.5; // n points to the inside of the curl
    const ox = (a + 0) * s, oy = b * s, px = c * s, py = d * s, ix = (a + nx * h) * s, iy = (b + ny * h) * s, jx = (c + nx * k) * s, jy = (d + ny * k) * s, W = w * s, V = v * s;
    P.quad(x + dx * ox + sx * W, y + oy, z + dz * ox + sz * W, x + dx * px + sx * V, y + py, z + dz * px + sz * V, x + dx * jx, y + jy, z + dz * jx, x + dx * ix, y + iy, z + dz * ix);
    P.quad(x + dx * px - sx * V, y + py, z + dz * px - sz * V, x + dx * ox - sx * W, y + oy, z + dz * ox - sz * W, x + dx * ix, y + iy, z + dz * ix, x + dx * jx, y + jy, z + dz * jx);
    if (full) P.quad(x + dx * ox - sx * W, y + oy, z + dz * ox - sz * W, x + dx * px - sx * V, y + py, z + dz * px - sz * V, x + dx * px + sx * V, y + py, z + dz * px + sz * V, x + dx * ox + sx * W, y + oy, z + dz * ox + sz * W);
  }
}
/** Crown (murda) on a roof point. */
export function crown(P, x, y, z, s, full = true) { if (full && P.reach(x, z, y)) full = false; P.taper(x, z, y - .12 * s, .2 * s, .2 * s, y + .1 * s, .15 * s, .15 * s, true); if (full) P.taper(x, z, y + .1 * s, .1 * s, .1 * s, y + .26 * s, .19 * s, .19 * s, true); P.taper(x, z, y + (full ? .26 : .1) * s, .15 * s, .15 * s, y + .72 * s, .01, .01, false); }
/** Hip roof over a half size hw x hd (hw >= hd) with the eave edge at height y and slope t. o: layer, col, cap (cap colour), th = edge thickness, sof = depth of open rafters seen from below (0 = none, -1 = one flat underside: you only see a sloping one from close by, but the shadow under the eave needs something there), front = plainer ornaments at the back, orn = 0..3 how much ornament, wood. Returns the ridge height. */
export function hip(P, hw, hd, y, t, o) {
  const { layer = S.tile, col = 0xa8502f, cap = shade(col, .82), th = .1, sof = .8, orn = 2, wood = WOOD, moss = P.moss } = o || {}; let r = hw - hd; if (r < .3) r = 0; const e = y + th, Y = e + hd * t, u = P.rnd * .4;
  P.on(layer, col, 0, moss);
  if (r) { P.quad(-hw, e, hd, hw, e, hd, r, Y, 0, -r, Y, 0, u); P.quad(hw, e, -hd, -hw, e, -hd, -r, Y, 0, r, Y, 0, u); } else { P.tri(-hw, e, hd, hw, e, hd, 0, Y, 0, u); P.tri(hw, e, -hd, -hw, e, -hd, 0, Y, 0, u); }
  P.tri(hw, e, hd, hw, e, -hd, r, Y, 0, u); P.tri(-hw, e, -hd, -hw, e, hd, -r, Y, 0, u);
  if (th) { P.on(layer, shade(col, .8), 0, moss); P.pic(-hw, hw, y, e, hd, 0, hw * 2, 0, th); P.picR(-hd, hd, y, e, hw, 0, hd * 2, 0, th); P.picL(-hd, hd, y, e, -hw, 0, hd * 2, 0, th); const i = P.v(hw, y, -hd, 0, 0, -1, 0, 0); P.v(-hw, y, -hd, 0, 0, -1, hw * 2, 0); P.v(-hw, e, -hd, 0, 0, -1, hw * 2, th); P.v(hw, e, -hd, 0, 0, -1, 0, th); P._q(i); }
  if (sof < 0) { P.on(S.rafter, wood, 0, 0); P.D(-hw, hw, -hd, hd, y); } else if (sof) { const q = Math.min(sof, hd), b = y + q * t; P.on(S.rafter, wood, 0, 0); P.quad(hw, y, hd, -hw, y, hd, -hw + q, b, hd - q, hw - q, b, hd - q); P.quad(-hw, y, -hd, hw, y, -hd, hw - q, b, -hd + q, -hw + q, b, -hd + q); P.quad(hw, y, -hd, hw, y, hd, hw - q, b, hd - q, hw - q, b, -hd + q); P.quad(-hw, y, hd, -hw, y, -hd, -hw + q, b, -hd + q, -hw + q, b, hd - q); }
  if (orn > 0) {
    const w = orn > 1 ? .26 : .22; P.on(S.concrete, cap, 0, moss >> 2); if (r) rib(P, -r, Y, 0, r, Y, 0, w + .06, .12); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) rib(P, a * hw, e, b * hd, a * r, Y, 0, w, .1);
    if (orn > 1) { const s = Math.min(.95, .3 + hd * .11), n = Math.SQRT1_2; for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) tail(P, a * hw, e, b * hd, a * n, b * n, s, orn > 2 && !(o.front && b < 0)); if (r) { tail(P, r, Y, 0, 1, 0, s * 1.15, orn > 2); tail(P, -r, Y, 0, -1, 0, s * 1.15, orn > 2); if (r > 1.4 && orn > 2) crown(P, 0, Y + .08, 0, s * .9, true); } else crown(P, 0, Y, 0, s * 1.1, orn > 2); }
  }
  return Y;
}
/** Grass roof: thick edge, no hip caps, a dark ridge roll. */
export function thatch(P, hw, hd, y, t, o = {}) { const th = .24, Y = hip(P, hw, hd, y, t, { layer: S.thatch, col: o.col, th, sof: o.sof ?? .8, orn: 0, wood: o.wood, moss: o.moss }), r = Math.max(0, hw - hd); if (o.orn !== 0) { P.on(S.thatch, 0x3a322a, 0, 0); if (r > .3) { rib(P, -r - .25, Y - .05, 0, r + .25, Y - .05, 0, .7, .2); } P.on(S.tile, 0x8a4a30, 0, 60); if (r > 1.6) { crown(P, -r, Y + .1, 0, .6, false); crown(P, r, Y + .1, 0, .6, false); } else crown(P, 0, Y, 0, .8, false); } return Y; }
/** Single slope or gable in corrugated sheet. gable: ridge along x. */
export function sheet(P, hw, hd, y, t, { col = 0x9a9a94, gable = false, wood = 0x6b5a48 } = {}) {
  if (gable) { const Y = y + hd * t; for (const s of [1, -1]) { P.on(S.metal, col); s > 0 ? P.quad(-hw, y, hd, hw, y, hd, hw, Y, 0, -hw, Y, 0) : P.quad(hw, y, -hd, -hw, y, -hd, -hw, Y, 0, hw, Y, 0); P.on(S.rafter, wood); s > 0 ? P.quad(hw, y - .03, hd, -hw, y - .03, hd, -hw, Y - .03, 0, hw, Y - .03, 0) : P.quad(-hw, y - .03, -hd, hw, y - .03, -hd, hw, Y - .03, 0, -hw, Y - .03, 0); } return Y; }
  const Y = y + hd * 2 * t; P.on(S.metal, col); P.quad(-hw, y, hd, hw, y, hd, hw, Y, -hd, -hw, Y, -hd); P.on(S.rafter, wood); P.quad(hw, y - .03, hd, -hw, y - .03, hd, -hw, Y - .03, -hd, hw, Y - .03, -hd); return Y;
}
/** Window: type 0 carved shutters, 1 louvres, 2 curtained casement, 3 dark sliding glass. Middle x, sill y. */
export function window_(P, x, y, w, h, z, type, glow, det, trim = PARAS) {
  if (det && z > -99) { const far = P.reach(x, z, y); det = far > 1 ? -1 : far ? Math.min(det, 1) : det; }
  P.on(S.window, 0xffffff, glow); P.pic(x - w / 2, x + w / 2, y, y + h, z + .025, (type & 1) * .5, (type & 1) * .5 + .5, (type >> 1) * .5, (type >> 1) * .5 + .5); if (!det) return; P.on(S.paras, trim); if (det < 0) { P.F(x - w / 2 - .09, x + w / 2 + .09, y - .1, y, z + .06); P.F(x - w / 2 - .09, x + w / 2 + .09, y + h, y + h + .13, z + .06); return; }
  P.box(x - w / 2 - .09, x + w / 2 + .09, y - .1, y, z, z + .12, 'BDRL'); P.box(x - w / 2 - .09, x + w / 2 + .09, y + h, y + h + .13, z, z + .14, det > 1 ? 'BU' : 'BURL'); if (det > 1) for (const s of [-1, 1]) P.box(x + s * (w / 2 + .045) - .045, x + s * (w / 2 + .045) + .045, y, y + h, z, z + .09, 'BUD' + (s > 0 ? '' : '')); }
/** Door: carved = true for the gilded double door under a carved crest. Sill at y. */
export function door(P, x, y, w, h, z, carved, det, trim = PARAS, glow = 0) {
  P.on(S.door, 0xffffff, glow); P.pic(x - w / 2, x + w / 2, y, y + h, z + .03, carved ? 0 : .5, carved ? .5 : 1, 0, 1); if (!det) return; const o = w / 2 + .16;
  if (P.reach(x, z, y)) { P.on(S.paras, trim); for (const s of [-1, 1]) P.F(x + s * (w / 2 + .08) - .08, x + s * (w / 2 + .08) + .08, y, y + h, z + .06); P.box(x - o - .06, x + o + .06, y + h, y + h + .16, z, z + .2, 'BDRL'); if (carved) { P.on(S.carve, trim); P.pic(x - o, x + o, y + h + .16, y + h + .46, z + .1, 0, o * 1.7, 0, .25); } return; }
  P.on(S.paras, trim); for (const s of [-1, 1]) P.box(x + s * (w / 2 + .08) - .08, x + s * (w / 2 + .08) + .08, y, y + h, z, z + .13, 'BUD'); P.box(x - o - .06, x + o + .06, y + h, y + h + .16, z, z + .2, 'B');
  if (carved) { P.on(S.carve, trim); P.pic(x - o, x + o, y + h + .16, y + h + .46, z + .1, 0, o * 1.7, 0, .25); if (det > 1) { P.on(S.paras, trim); P.taper(x, z + .05, y + h + .46, o * .72, .09, y + h + .74, .05, .04, true); for (const s of [-1, 1]) P.taper(x + s * o, z + .06, y + h + .16, .1, .08, y + h + .62, .02, .02, false); } } }
/** Strip of carved relief. row: 0 scrolls, 1 diamonds, 2 lotus petals, 3 beads. */
export function frieze(P, x0, x1, y, h, z, row, col = PARAS) { P.on(S.carve, col); P.pic(x0, x1, y, y + h, z, 0, (x1 - x0) / (h * 4), row * .25 + .003, row * .25 + .247); }
/** Post with stone foot and spread head. */
export function post(P, x, z, y0, y1, w, det, wood = WOOD, foot = PARAS) { const h = w / 2; if (det > 1 && P.reach(x, z, y0)) det = 1; if (det > 1) { P.on(S.paras, foot); P.taper(x, z, y0, h * 2.1, h * 2.1, y0 + .32, h * 1.45, h * 1.45, true); } P.on(S.wood, wood); P.box(x - h, x + h, y0 + (det > 1 ? .3 : 0), y1, z - h, z + h, 'UD'); if (det > 1) P.taper(x, z, y1 - .28, h, h, y1, h * 2.3, h * 2.3, false); }
/** Railing between x0 and x1 at height y: 'steel' bars, 'carved' solid panel, 'stone' balusters, 'wood' slats. Seen from the front. */
export function rail(P, x0, x1, y, z, kind, col = 0x3a3a3c) {
  const w = x1 - x0, H = kind === 'carved' ? .8 : .95; if (w < .3) return;
  if (kind === 'carved') { P.on(S.carve, col); P.pic(x0, x1, y + .1, y + H - .08, z + .03, 0, w / 2.3, .25, .5); P.on(S.wood, shade(col, .8)); P.B(x0, x1, y, y + H, z); P.box(x0, x1, y, y + .1, z, z + .07, 'BDRL'); P.box(x0, x1, y + H - .08, y + H, z - .03, z + .08, 'RL'); return; }
  const L = kind === 'stone' ? S.paras : kind === 'wood' ? S.wood : S.shutter, k = [1, 1.8, 3][P.reach((x0 + x1) / 2, z, y)], step = (kind === 'stone' ? .29 : kind === 'wood' ? .22 : .2) * k, b = (kind === 'stone' ? .055 : kind === 'wood' ? .045 : .014) * (k > 1 ? 1.5 : 1), n = Math.min(40, Math.max(1, Math.round(w / step))); P.on(L, col);
  P.box(x0, x1, y + H - .07, y + H, z - .04, z + .04, 'DRLB'); P.F(x0, x1, y + .06, y + .12, z); for (let i = 0; i < n; i++) { const x = x0 + (i + .5) * w / n; P.F(x - b, x + b, y + .1, y + H - .07, z); }
}
/** Steps down from y1 at z towards the front, w wide, until the ground (yb). */
export function steps(P, x, z, w, yb, y1, layer, col) { const n = Math.min(14, Math.ceil((y1 - yb) / (P.reach(x, z) ? .3 : .19))); if (n < 1) return 0; const rise = (y1 - yb) / n, run = n > 6 ? .25 : .3; P.on(layer, col); for (let i = 1; i < n; i++) { const t = y1 - rise * i, a = z + run * (i - 1); P.box(x - w / 2, x + w / 2, yb - .3, t, a, a + run, 'BD'); } return run * (n - 1); }
/** Water tank on a small steel stand. */
export function tank(P, x, y, z, kind, stand) { const c = [0xd9772b, 0x2f6fae, 0xc3c7c8][kind], r = .52; if (stand) { P.on(S.shutter, 0x55585a); for (const a of [-1, 1]) for (const b of [-1, 1]) P.box(x + a * .45 - .03, x + a * .45 + .03, y, y + stand, z + b * .45 - .03, z + b * .45 + .03, 'UD'); P.box(x - .55, x + .55, y + stand, y + stand + .06, z - .55, z + .55, ''); } const b = y + stand + .06; P.on(kind === 2 ? S.shutter : S.plaster, c, 0, 0); P.lathe(x, z, [[r, b], [r, b + .95], [r * .8, b + 1.12], [.16, b + 1.2], [.16, b + 1.27], [0, b + 1.27]], 9); }
/** Satellite dish facing local -z and up. */
export function dish(P, x, y, z) { P.on(S.plaster, 0xc9c9c4, 0, 0); P.box(x - .025, x + .025, y, y + .5, z - .025, z + .025, 'D'); const n = 8, c = [x, y + .62, z + .02], q = []; for (let i = 0; i < n; i++) { const a = i / n * 6.2832; q.push([x + Math.cos(a) * .42, y + .72 + Math.sin(a) * .34, z - .16 + Math.sin(a) * .22]); } for (let i = 0; i < n; i++) { const a = q[i], b = q[(i + 1) % n]; P.tri(...b, ...a, ...c); P.tri(...a, ...b, c[0], c[1] - .02, c[2] + .02); } }
/** Solar panels lying on a slope: frame corners from x0,z0 (low) with rise t. */
export function solar(P, x0, x1, z0, z1, y0, y1) { P.on(S.floor, 0x1c2b4a, 0, 0); P.quad(x0, y0, z0, x1, y0, z0, x1, y1, z1, x0, y1, z1); P.on(S.shutter, 0xb9bcbc, 0, 0); P.quad(x0 - .04, y0 - .05, z0 + .02, x1 + .04, y0 - .05, z0 + .02, x1, y0, z0, x0, y0, z0); }
/** Steel bars left sticking out of a column for the floor that may come one day. */
export function rebar(P, x, y, z) { P.on(S.concrete, 0x9b968c, 0, 40); P.box(x - .14, x + .14, y, y + .5, z - .14, z + .14); P.on(S.metal, 0x7a4a34, 0, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) { const X = x + a * .09, Z = z + b * .09, w = .012; P.F(X - w, X + w, y + .5, y + 1.15, Z + w); P.B(X - w, X + w, y + .5, y + 1.15, Z - w); P.R(Z - w, Z + w, y + .5, y + 1.15, X + w); P.L(Z - w, Z + w, y + .5, y + 1.15, X - w); } }
