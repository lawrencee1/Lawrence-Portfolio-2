// Family compound walls, their gates (angkul-angkul) and the shrine corner of the family temple (sanggah).
import { rng } from '../world.js';
import { S } from './archPen.js';
import * as A from './archParts.js';
import * as kit from './kit.js';
const { shade, mix } = A, LOOK = { brick: [S.brick, A.BRICK], plaster: [S.plaster, 0xe0d6c0], paras: [S.paras, 0x96917f], stone: [S.river, 0x8d8a84] };
const PAINTS = [0xe6dcc6, 0xe9e5da, 0xd9bd86, 0xcfa07e, 0xb7b1a5, 0xd8c9a8];
/** One compound's wall. lod 0: panels, pillars, tiled coping and gate; lod 1: a plain strip. */
export function compoundWall(P, run, W, out, lod) {
  const R = rng(run.seed), pts = run.pts, D = [0]; for (let i = 1; i < pts.length; i++) D.push(D[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const L = D[D.length - 1], g = run.gates[0];
  const at = s => { let k = 0; while (k < D.length - 2 && D[k + 1] < s) k++; const t = (s - D[k]) / (D[k + 1] - D[k] || 1); return [pts[k][0] + (pts[k + 1][0] - pts[k][0]) * t, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * t]; };
  const look = [...LOOK[run.style]], u = R(), knob = R(), tiled = R() < .45, trim = mix(0x8f8a7e, 0xb4aea1, R()), tile = [0x985238, 0x854a35, 0x6f4738, 0x7b766e][R() * 4 | 0]; if (run.style === 'plaster') look[1] = PAINTS[u * 6 | 0]; P.rnd = u * 255; P.moss = 90 + R() * 130;
  // stretches between gates
  let gs = -1; if (g) { let bd = 1e9; for (let s = 0; s <= L; s += .25) { const [x, z] = at(s), d = (x - g.x) ** 2 + (z - g.z) ** 2; if (d < bd) { bd = d; gs = s; } } } const cut = g ? [[0, gs - g.w / 2 + .06], [gs + g.w / 2 - .06, L]] : [[0, L]], flip = g ? g.rot : null;
  for (const [a, b] of cut) {
    if (b - a < .25) continue; const stops = [a, ...D.filter(d => d > a + .3 && d < b - .3), b]; let first = true;
    for (let i = 0; i + 1 < stops.length; i++) { const s0 = stops[i], s1 = stops[i + 1], n = Math.max(1, Math.round((s1 - s0) / (lod ? 8 : 4.5))), p0 = at(s0), p1 = at(s1); let ry = 1e9, ry1 = -1e9;
      for (let k = 0; k < n; k++) {
        const q0 = at(s0 + (s1 - s0) * k / n + 1e-4), q1 = at(s0 + (s1 - s0) * (k + 1) / n - 1e-4), dx = q1[0] - q0[0], dz = q1[1] - q0[1], len = Math.hypot(dx, dz) + .01, x = (q0[0] + q1[0]) / 2, z = (q0[1] + q1[1]) / 2, ya = W.heightAt(...q0), yb = W.heightAt(...q1), ym = W.heightAt(x, z), hi = Math.max(ya, yb, ym), lo = Math.min(ya, yb, ym) - .35, h = run.h, w = len / 2, t = .16; ry = Math.min(ry, lo); ry1 = Math.max(ry1, hi + h);
        P.at(x, hi, z, Math.atan2(dx, dz) + (run.side < 0 ? -Math.PI / 2 : Math.PI / 2)); const y0 = lo - hi; P.on(...look);
        if (lod) { P.F(-w, w, y0, h, t); P.B(-w, w, y0, h, -t); P.on(S.tile, tiled ? tile : trim); P.U(-w, w, -t - .08, t + .08, h); continue; }
        P.F(-w, w, y0, h - .1, t); P.B(-w, w, y0, h - .1, -t); P.on(S.paras, trim); P.F(-w, w, y0, .32, t + .05); P.F(-w, w, h - .34, h - .1, t + .035);
        if (tiled) { P.on(S.tile, tile, 0, P.moss); P.quad(-w, h - .1, t + .2, w, h - .1, t + .2, w, h + .16, 0, -w, h + .16, 0); P.quad(w, h - .1, -t - .2, -w, h - .1, -t - .2, -w, h + .16, 0, w, h + .16, 0); P.on(S.paras, shade(tile, .8)); P.box(-w, w, h + .1, h + .22, -.07, .07, 'BDRL'); }
        else { P.box(-w, w, h - .1, h + .06, -t - .1, t + .1, 'DRL'); }
        for (const e of first ? [-1, 1] : [1]) { const X = e * w, r = .21, T = h + .22; P.on(run.style === 'brick' ? S.paras : look[0], run.style === 'brick' ? trim : look[1]); P.box(X - r, X + r, y0, T, -r, r, 'UBD'); P.on(S.paras, trim); if (knob < .45) { P.box(X - r - .08, X + r + .08, T, T + .1, -r - .08, r + .08, 'D'); if (knob < .2) P.taper(X, 0, T + .1, .1, .1, T + .34, .02, .02, false); } else P.taper(X, 0, T, r + .07, r + .07, T + .24, .03, .03, false); } first = false;
      }
      if (!lod) out.collide((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, s1 - s0, .4, Math.atan2(p1[0] - p0[0], p1[1] - p0[1]) - Math.PI / 2, ry, ry1);
    }
  }
  if (g) gate(P, g, W, out, lod, { look, trim, tile, h: run.h, R });
}
/** Ornate narrow doorway up a few steps, under its own little roof. */
function gate(P, g, W, out, lod, o) {
  const s = Math.sin(g.rot), c = Math.cos(g.rot), { R, look, trim, tile } = o, gy = W.heightAt(g.x + s * .7, g.z + c * .7), iy = W.heightAt(g.x - s * 1.4, g.z - c * 1.4), y = Math.min(gy, iy);
  if (g.car) { // car port gate: two square pillars and a sliding panel
    P.at(g.x, y, g.z, g.rot); const w = g.w / 2; if (lod) { P.on(S.wood, 0x5b3a22); P.F(-w, w, 0, 1.8, 0); P.B(-w, w, 0, 1.8, -.05); return; }
    for (const e of [-1, 1]) { P.on(...look); P.box(e * w - .26, e * w + .26, -.4, 2.35, -.26, .26, 'UD'); P.on(S.paras, trim); P.box(e * w - .32, e * w + .32, -.4, .4, -.31, .31, 'D'); P.box(e * w - .36, e * w + .36, 2.35, 2.5, -.36, .36, 'D'); P.taper(e * w, 0, 2.5, .26, .26, 2.85, .05, .05, false); out.collide(g.x + e * w * c, g.z - e * w * s, .55, .55, g.rot, y - 1, y + 2.5); }
    const steel = R() < .55; P.on(steel ? S.shutter : S.wood, steel ? 0x3a4246 : 0x6b4528); P.box(-w + .2, w - .2, .08, 1.95, -.16, -.1, 'DU'); P.on(S.shutter, steel ? 0x55606a : 0x4a3020); P.box(-w + .2, w - .2, 1.93, 2.02, -.18, -.06, ''); for (let i = 1; i < 4; i++) P.F(-w + i * w / 2 - .03, -w + i * w / 2 + .03, .08, 1.95, -.08); out.collide(g.x - s * .13, g.z - c * .13, g.w - .4, .15, g.rot, y - 1, y + 2); return; }
  const up = Math.max(.34, iy - gy + .1), fy = gy + Math.min(1.5, up), back = .42, roof = R(), wood = R() < .5, H = 2.15 + R() * .2, pw = .62, ow = .5; P.at(g.x - s * back, fy, g.z - c * back, g.rot); const drop = Math.min(y, gy) - fy - .4, d = .4, X = ow + pw;
  const body = look[0] === S.river ? [S.paras, trim] : look, thatch = roof < .16, solid = roof > .86, col = thatch ? 0x7a6a4c : tile;
  if (lod) { P.on(...body); P.box(-X, X, drop, H + .3, -d, d, 'UD'); P.on(S.door, 0xffffff); P.pic(-ow, ow, 0, H, d + .02, 0, .5); P.turn(0); P.on(thatch ? S.thatch : S.tile, col); P.taper(0, 0, H + .3, X + .3, d + .4, H + 1.05, .3, .02, false); return; }
  // threshold and steps
  P.on(S.paras, trim); P.box(-X - .12, X + .12, drop, 0, -d - .08, d + .08, 'D'); const len = A.steps(P, 0, d + .08, ow * 2 + .5, Math.min(gy - fy, -.1), 0, S.paras, shade(trim, .95)); for (const e of [-1, 1]) if (R() < .8) { P.on(S.paras, trim); P.taper(e * (ow + .42), d + .2, gy - fy - .2, .17, .2, .16, .14, .16); }
  for (const e of [-1, 1]) { const a = e < 0 ? -X : ow, b = e < 0 ? -ow : X, m = (a + b) / 2; P.on(...body); P.box(a, b, 0, H, -d, d, 'UD'); P.on(S.paras, trim); P.box(a - .07, b + .07, 0, .42, -d - .01, d + .06, 'BD'); P.box(a - .03, b + .03, .42, .54, d - .1, d + .03, 'BDRL'); P.box(a - .06, b + .06, H - .22, H, -d - .01, d + .06, 'BU'); if (body[0] !== S.paras) { P.F(a + .1, b - .1, .72, H - .42, d + .025); } A.frieze(P, a + .12, b - .12, .8, .34, d + .035, 0, trim); P.on(S.paras, shade(trim, .55)); P.F(m - .13, m + .13, 1.28, 1.6, d + .04); P.on(S.paras, trim); P.box(m - .2, m + .2, 1.18, 1.27, d, d + .17, 'BD'); P.box(m - .2, m + .2, 1.6, 1.68, d, d + .13, 'BU'); }
  // lintel, carved panel, stepped cornice
  P.on(S.paras, trim); P.box(-ow, ow, H - .28, H, -d, d, 'RLU'); P.box(-X - .1, X + .1, H, H + .12, -d - .1, d + .1, ''); P.on(...body); P.box(-X + .08, X - .08, H + .12, H + .38, -d + .04, d - .04, 'UD'); A.frieze(P, -X + .1, X - .1, H + .13, .24, d - .03, 0, trim); P.on(S.paras, trim); P.box(-X - .04, X + .04, H + .38, H + .48, -d - .01, d + .04, 'BD');
  // door: shut, or both leaves swung in
  const open = R() < .38; if (!open) { A.door(P, 0, 0, ow * 2, H - .28, -.06, R() < .75, 0); P.on(S.wood, 0x5b3a22); P.B(-ow, ow, 0, H - .28, -.08); } else { P.on(S.door, 0xffffff); const q = R() < .75 ? 0 : .5; P.picR(-d - .52, -d + .02, 0, H - .28, -ow + .05, q, q + .25); P.picL(-d - .52, -d + .02, 0, H - .28, ow - .05, q + .25, q + .5); P.on(S.wood, 0x5b3a22); P.L(-d - .52, -d + .02, 0, H - .28, -ow + .01); P.R(-d - .52, -d + .02, 0, H - .28, ow - .01); }
  if (solid) { P.on(S.paras, trim); for (let i = 0; i < 3; i++) { const k = 1 - i * .27; P.box(-X * k * .9, X * k * .9, H + .48 + i * .3, H + .66 + i * .3, -d * k, d * k, 'D'); P.box(-X * k - .02, X * k + .02, H + .66 + i * .3, H + .78 + i * .3, -d * k - .08, d * k + .08, ''); for (const e of [-1, 1]) A.tail(P, e * X * k, H + .78 + i * .3, d * k * .9, e, 0, .32, false); } A.crown(P, 0, H + 1.42, 0, .7, true); }
  else { P.on(S.wood, 0x6b4a30); for (const e of [-1, 1]) for (const f of [-1, 1]) P.box(e * (X - .25) - .05, e * (X - .25) + .05, H + .48, H + .66, f * (d - .12) - .05, f * (d - .12) + .05, 'UD'); if (thatch) A.thatch(P, X + .3, d + .38, H + .5, .95, { col, sof: .5 }); else A.hip(P, X + .32, d + .42, H + .56, .8, { col, cap: shade(col, .85), sof: .5, orn: 3, wood: 0x6b4a30, front: true }); }
  // screen wall behind the opening (aling-aling), a traditional guard for the house that also keeps the yard private
  if (open || R() < .4) { const z = -2.3; const [wx, wz] = [g.x - s * (back - z), g.z - c * (back - z)]; if (W.buildingAt(wx, wz, 1.1) < 0 && W.roadDist(wx, wz, 2) > 1.2) { const by = W.heightAt(wx, wz) - fy; P.on(...body); P.box(-.95, .95, by - .3, by + 1.55, z - .14, z + .14, 'UD'); P.on(S.paras, trim); P.box(-1.03, 1.03, by + 1.55, by + 1.7, z - .22, z + .22, 'D'); P.box(-.55, .55, by + 1.7, by + 1.85, z - .14, z + .14, 'D'); P.box(-1, 1, by - .3, by + .3, z - .15, z + .2, 'BD'); A.frieze(P, -.75, .75, by + .55, .62, z + .15, 0, trim); out.collide(wx, wz, 2, .35, g.rot, y - 1, fy + by + 1.6); } }
  const h0 = y - 1, h1 = fy + H; for (const e of [-1, 1]) out.collide(g.x - s * back + e * (ow + pw / 2) * c, g.z - c * back - e * (ow + pw / 2) * s, pw, .9, g.rot, h0, h1); out.collide(g.x - s * back, g.z - c * back, ow * 2, .3, g.rot, h0, h1);
  if (R() < .5) out.light(g.x + s * .1, fy + H - .35, g.z + c * .1, 0xffc27a, .45);
}
/** Family shrines on a raised stone yard inside a low wall, in the north-east corner of the compound. q from yardShrines(). */
export function sanggah(P, out, q, W, lod) {
  const R = rng(q.seed), y = Math.max(...[[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map(([a, b]) => W.heightAt(q.x + a * q.r, q.z + b * q.r))) + .12, r = q.r, trim = mix(0x8f8a7e, 0xb0aa9c, R()), rot = 0; P.at(q.x, y, q.z, 0); P.rnd = R() * 255; P.moss = 150;
  P.on(S.paras, trim); P.box(-r, r, -1.1, .1, -r, r, 'D'); const spots = [[r * .52, -r * .55], [-r * .1, -r * .6], [r * .55, r * .12], [-r * .62, -r * .5]].slice(0, q.n);
  if (lod) { P.on(S.brick, A.BRICK); P.box(-r, r, .1, 1, -r, -r + .2, 'DL'); P.box(r - .2, r, .1, 1, -r, r, 'DB'); spots.forEach(([x, z], i) => { P.on(S.paras, trim); P.box(x - .3, x + .3, .1, 1.7, z - .3, z + .3, 'UD'); P.on(S.thatch, 0x2c2723); for (const [i, j] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) P.tri(x + i * .62, 1.6, z + j * .62, x - j * -.62, 1.6, z - i * .62, x, 2.5, z); }); return; }
  P.on(S.floor, 0x9c968a); P.U(-r + .15, r - .15, -r + .15, r - .15, .115);
  const far = W.roadDist(q.x, q.z, 24) >= 24, wl = (x0, x1, z0, z1, no) => { P.on(S.brick, A.BRICK); P.box(x0, x1, .1, .95, z0, z1, 'UD' + no); P.on(S.paras, trim); P.box(x0 - .05, x1 + .05, .95, 1.06, z0 - .05, z1 + .05, 'D' + no); }; wl(-r, r, -r, -r + .2, ''); wl(r - .2, r, -r + .2, r, 'B'); wl(-r, -.55, r - .2, r, 'R'); wl(.55, r - .2, r - .2, r, 'RL'); wl(-r, -r + .2, -r + .2, r - .2, 'FB');
  for (const e of [-1, 1]) { P.on(S.brick, A.BRICK); P.box(e * .72 - .2, e * .72 + .2, .1, 1.5, r - .32, r + .1, 'UD'); P.on(S.paras, trim); P.box(e * .72 - .26, e * .72 + .26, 1.5, 1.62, r - .38, r + .16, 'D'); P.taper(e * .72, r - .11, 1.62, .18, .18, 2.0, .02, .02, false); }
  spots.forEach(([x, z], i) => { const h = i === 0 ? 2.7 + R() * .5 : 2 + R() * .5, X = q.x + x, Z = q.z + z; if (i === 1 && q.n > 3 && R() < .5) kit.meru(out, X, y + .1, Z, rot, { tiers: R() < .7 ? 3 : 1, s: 1.05, lod: 1 }); else kit.shrine(out, X, y + .1, Z, rot, { h, roof: R() < .72 ? 'ijuk' : 'tile', cloth: ['yellow', 'poleng', 'yellow', 'white'][R() * 4 | 0], lod: far && i ? 2 : 1 }); });
  out.collide(q.x, q.z, r * 2 + .1, r * 2 + .1, 0, y - 2, y + 2.5);
}
