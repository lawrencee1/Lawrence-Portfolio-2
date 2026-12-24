// Ubud's ordinary buildings, compound walls and family shrine corners. The design rules are in lib/arch*.js; this file only decides which tile draws what, and at what detail.
import { BKIND } from '../world.js';
import { Pen, S } from '../lib/archPen.js';
import { plan, face } from '../lib/archPlan.js';
import { wallRuns, yardShrines, shopUnits, SHOP_SET, SHOP_H } from '../lib/arch.js';
import { house, hotel, hall, bale, roof } from '../lib/archHouse.js';
import { shop } from '../lib/archShop.js';
import { compoundWall, sanggah } from '../lib/archWall.js';
import { farTown } from '../lib/archFar.js';
import { shade, BRICK } from '../lib/archParts.js';
export function build(t, W, out) {
  const P = new Pen(out.mesh('arch')); if (t.lod > 1) return farTown(P, t, W); if (!t.lod) P.W = W; const inside = (x, z) => x >= t.x0 && x < t.x1 && z >= t.z0 && z < t.z1;
  for (const i of W.buildingsIn(t.x0, t.z0, t.x1, t.z1)) {
    const b = W.building(i), p = plan(b, W, t.lod); if (t.lod < 2 && b.kind !== BKIND.shop && b.kind !== BKIND.hotel && b.kind !== BKIND.hall) face(p, W);
    P.rnd = p.rnd; P.moss = p.moss; P.at(b.x, p.y, b.z, p.rot); if (t.lod) { far(P, p, t.lod); continue; }
    (b.kind === BKIND.shop ? shop : b.kind === BKIND.hotel ? hotel : b.kind === BKIND.hall ? hall : b.kind === BKIND.bale || b.kind === BKIND.shed ? bale : house)(P, p, out); solid(p, out, W);
  }
  if (t.lod > 1) return;
  for (const e of W.edgesIn(t.x0 - 40, t.z0 - 40, t.x1 + 40, t.z1 + 40)) for (const r of wallRuns(e, W)) { const m = r.pts[r.pts.length >> 1]; if (inside(m[0], m[1])) compoundWall(P, r, W, out, t.lod); }
  for (const q of yardShrines(t.x0, t.z0, t.x1, t.z1, W)) if (inside(q.x, q.z)) sanggah(P, out, q, W, t.lod);
}
/** The map has a handful of buildings drawn across a lane (covered passages, stairs under a terrace). The lane wins, so nobody gets stuck. */
function crossed(p, r, W) {
  const c = Math.cos(p.rot), s = Math.sin(p.rot), h = Math.hypot(r.x1 - r.x0, r.z1 - r.z0) / 2, at = (x, z, m) => W.roadDist(p.b.x + x * c + z * s, p.b.z - x * s + z * c, m); if (at((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, h) > h - 1) return false;
  for (let x = r.x0 + .6; x < r.x1; x += 1.1) for (let z = r.z0 + .6; z < r.z1; z += 1.1) if (at(x, z, .5) < 0) return true; return false;
}
/** What the bike bumps into. */
function solid(p, out, W) {
  const { b } = p; for (const r of p.rects) { if (crossed(p, r, W)) continue; const o = b.kind === BKIND.shop ? { ...r, z1: r.wing ? r.z1 : r.z1 - SHOP_SET } : p.K === BKIND.hall && p.style === 'open' ? null : { x0: r.x0 + p.ov * .8, x1: r.x1 - p.ov * .8, z0: r.z0 + p.ov * .8, z1: r.z1 - p.ov * .8 }; if (!o) continue; const x = (o.x0 + o.x1) / 2, z = (o.z0 + o.z1) / 2, c = Math.cos(p.rot), s = Math.sin(p.rot); out.collide(b.x + x * c + z * s, b.z - x * s + z * c, o.x1 - o.x0, o.z1 - o.z0, p.rot, p.lo, p.y + p.H + 1); }
}
/** Buildings a few streets away (lod 1) or across the valley (lod 2): walls, real roof shape and colours, openings as pictures. */
function far(P, p, lod) {
  const { b, u, st } = p, shopK = b.kind === BKIND.shop, open = p.style === 'open' && b.kind === BKIND.hall, small = b.kind === BKIND.bale || b.kind === BKIND.shed;
  for (const [n, r] of p.rects.entries()) {
    const m = Math.min(r.x1 - r.x0, r.z1 - r.z0), ov = Math.min(p.ov, m * .2), t = p.roof === 'tier' ? .42 : p.roof === 'sheet' ? p.t : Math.min(p.t, 3.7 / (m / 2) + .06), flat = p.roof === 'flat', w = { x0: r.x0 + ov, x1: r.x1 - ov, z0: r.z0 + ov, z1: r.z1 - ov }; if (shopK) { w.x0 = r.x0 + .12; w.x1 = r.x1 - .12; w.z0 = r.z0 + .15; w.z1 = n ? r.z1 - .15 : r.z1 - SHOP_SET; }
    if (lod > 1 && small) { P.on(p.roof === 'thatch' ? S.thatch : p.roof === 'sheet' ? S.metal : S.tile, p.roof === 'sheet' ? p.sheet : p.col, 0, p.moss); P.turn(0, (r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2); P.taper(0, 0, p.E - .4, (r.x1 - r.x0) / 2, (r.z1 - r.z0) / 2, p.E + m * .3, .01, .01, false); continue; }
    roof(P, { ...p, ov }, flat ? w : r, lod, shopK ? p.H - .1 : p.H - ov * (flat ? 0 : t)); P.turn(0); const lo = p.lo - p.y - .5, top = p.H + (shopK && !flat ? .06 : 0);
    if (small && p.style === 'bale') { P.on(S.brick, BRICK); P.box(w.x0, w.x1, lo, 0, w.z0, w.z1, 'D'); P.on(S.wood, p.wood); for (const x of [w.x0 + .1, w.x1 - .1]) P.box(x - .08, x + .08, 0, p.H, w.z1 - .2, w.z1 - .04, 'UDB'); P.B(w.x0, w.x1, 0, p.H, w.z0); P.F(w.x0, w.x1, 0, p.H, w.z0 + .1); continue; }
    if (open && lod < 2) { P.on(S.paras, p.trim); P.box(w.x0, w.x1, lo, 0, w.z0, w.z1, 'D'); P.on(S.wood, shade(p.wood, .8)); P.box(w.x0 + 1.5, w.x1 - 1.5, 0, p.H, w.z0 + 1, w.z1 - 1.5, 'UD'); for (const x of [w.x0 + .3, w.x1 - .3]) P.box(x - .15, x + .15, 0, p.H, w.z1 - .4, w.z1 - .1, 'UDB'); continue; }
    P.on(...p.wall); P.R(w.z0, w.z1, lo, top, w.x1); P.L(w.z0, w.z1, lo, top, w.x0); P.B(w.x0, w.x1, lo, top, w.z0); if (!(shopK && lod === 1 && !n)) P.F(w.x0, w.x1, lo, top, w.z1); if (lod > 1) continue;
    // openings as single pictures
    if (shopK && !n) { const z = w.z1; P.F(w.x0, w.x1, 2.88, top, z); P.on(S.paras, p.trim); P.F(w.x0, w.x1, lo, .1, z); const U = shopUnits(b, r), pk = b.place?.kind; for (const [i, q] of U.entries()) { const v = (u[(i * 3 + 7) % 14] * (13 + i * 5)) % 1; P.on(v > .84 ? S.shutter : pk === 'cafe' || pk === 'food' || v < .2 ? S.cafe : pk === 'grocery' ? S.mart : v < .5 ? S.craft : S.cloth, v > .84 ? 0x9fa4a4 : 0xb4aca0, 230); P.pic(q.x - q.w / 2 + .15, q.x + q.w / 2 - .15, .1, 2.88, z, 0, 1, 0, 1); } P.on(...p.wall); P.F(w.x0, w.x1, .1, 2.88, z - .06); for (let s = 1; s < st; s++) { P.on(S.window, p.up === 'flush' ? 0xffffff : 0xa8a098, u[s] < .5 ? 255 : 0); const m2 = Math.max(1, Math.round((w.x1 - w.x0) / 3.4)); P.pic(w.x0 + .5, w.x1 - .5, SHOP_H + (s - 1) * 3.05 + .3, SHOP_H + (s - 1) * 3.05 + 2.4, z + .03, 0, m2 * .5, .5, 1); } continue; }
    if (small) { P.on(S.door, 0xffffff); P.pic(-.45, .45, 0, 1.9, w.z1 + .03, .5, 1); continue; }
    const lv = b.kind === BKIND.hotel ? 3.1 : 2.95, wt = b.kind === BKIND.villa || b.kind === BKIND.hotel ? .5 : 0, gl = u[3] < .6 ? 255 : 0, W2 = w.x1 - w.x0, D2 = w.z1 - w.z0; for (let s = 0; s < st; s++) { const y = s * lv; P.on(S.window, 0xf0ece4, gl); const f = Math.max(1, Math.round(W2 / 3)); P.pic(w.x0 + W2 * .12, w.x1 - W2 * .12, y + (wt ? .1 : .8), y + 2.1, w.z1 + .03, wt, wt + (f > 1 ? f * .5 : .5), wt ? .5 : 0, wt ? 1 : .5); if (b.kind === BKIND.hotel) P.pic(-w.x1 * 0 + w.x0 + W2 * .06, w.x1 - W2 * .06, y + .1, y + 2.2, w.z1 + .035, .5, .5 + Math.max(1, Math.round(W2 / 4)) * .5, .5, 1); if (D2 > 5) { P.picR(w.z0 + D2 * .3, w.z0 + D2 * .62, y + .9, y + 2, w.x1 + .03, wt, wt + .5, wt ? .5 : 0, wt ? 1 : .5); P.picL(w.z0 + D2 * .3, w.z0 + D2 * .62, y + .9, y + 2, w.x0 - .03, wt, wt + .5, wt ? .5 : 0, wt ? 1 : .5); } }
    if (!shopK && b.kind !== BKIND.hotel && !n) { P.on(S.door, 0xffffff); P.pic(-.6 + (w.x0 + w.x1) / 2, .6 + (w.x0 + w.x1) / 2, 0, 2.05, w.z1 + .05, 0, .5); }
  }
}
