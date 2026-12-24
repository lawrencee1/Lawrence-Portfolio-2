// Side and back walls of shophouses, the ones a rider sees above and between the neighbours: concrete frame with a different filling on each floor, damp foot,
// rain streaks, drain pipe, cooling units, windows with sills, vent blocks, now and then a creeper or a faded painted field. Everything varies with the building id.
import { rng } from '../world.js';
import { S } from './archPen.js';
import { shade, mix } from './archParts.js';
const RAW = [0xa9a398, 0xb3aa9a, 0x9d998f, 0xb8b0a2], FIELD = [0x86a39c, 0xb98a62, 0xb7a467, 0x92758a, 0x9caf8a, 0x7f95a8, 0xc39a86], MAX = 60;
/** Main finish of the side walls, as [surface, colour]: old paint, bare render, concrete block or brick. The same at every level of detail. */
export function sideLook(p) {
  if (p.side) return p.side; const R = rng(p.b.id * 13 + 5), q = R(), v = .93 + R() * .1; if (p.wall[0] === S.brick) return p.side = q < .7 ? p.wall : [S.plaster, RAW[R() * 4 | 0]];
  return p.side = q < .6 ? [S.plaster, shade(p.paint, v)] : q < .82 ? [S.plaster, RAW[R() * 4 | 0]] : q < .95 ? [S.paras, shade(0xa39d92, v)] : [S.brick, shade(0xa2694f, v)];
}
/** Lowest storey that is not covered by a neighbour (or by another part of the same building). */
function openFrom(P, p, h, z) {
  const W = P.W; let low = 9; for (const x of [-.7, 0, .7]) { let n = 0; for (const d of [.7, 2]) { const i = W.buildingAt(P.ox + x * h * P.c + (z + d) * P.s, P.oz - x * h * P.s + (z + d) * P.c, 0); if (i >= 0) n = Math.max(n, i === p.b.id ? p.st : W.bMeta[i * 4 + 1]); } low = Math.min(low, n); } return low;
}
/** One wall in the pen's current frame (the wall is the front): half width h, face at z, from lo up to top. ys = floor height of every storey, k = which side, n = which wing. */
export function blindWall(P, p, h, z, lo, top, ys, k, n = 0) {
  const st = p.st, flat = p.roof === 'flat', look = sideLook(p), from = P.W ? openFrom(P, p, h, z) : 0, road = P.W ? P.W.roadDist(P.ox + (z + 1) * P.s, P.oz + (z + 1) * P.c, 40) : 5, wet = flat ? 225 : 165, m0 = P.moss; if (from >= st) { P.on(...look); P.F(-h, h, lo, top, z); return; }
  const R = rng(p.b.id * 31 + k * 7 + n * 3 + 1), moss = Math.min(255, m0 * 1.3 + 50 + R() * 50 | 0), near = road < 26, y1 = s => s < st - 1 ? ys[s + 1] : top, H = top - Math.max(lo, -1); let left = MAX;
  // creeper: grows from one lower corner; how thick it is goes into the vertices, the shader draws the leaves
  const ivy = near && from < 1 && R() < .17 ? .74 + R() * .26 : 0, e = R() < .5 ? -1 : 1, thin = .25 + R() * .6, V = y => Math.max(0, 1 - thin * Math.max(0, y) / H), D = x => ivy * (1 - (1 - e * x / h) / 2);
  const F = (x0, x1, a, b, zz, t, f) => { P.F(x0, x1, a, b, zz); left -= 2; P.grad(t, f); if (ivy) P.ivy([D(x0) * V(a), D(x1) * V(a), D(x1) * V(b), D(x0) * V(b)]); };
  // filling: mostly the main finish, some floors done later in something else
  const other = () => R() < .5 ? [S.plaster, RAW[R() * 4 | 0]] : R() < .5 ? [S.plaster, shade(p.paint, .85 + R() * .2)] : R() < .65 ? [S.paras, 0xa39d92] : [S.brick, 0xa2694f];
  for (let s = 0; s < st; s++) { const L = s && R() < .42 ? other() : look; P.on(L[0], shade(L[1], .94 + R() * .1), 0, moss); F(-h, h, s ? ys[s] : lo, y1(s), z, s === st - 1 ? wet : 95, s === st - 1 ? wet * .3 : 10); }
  if (!near) return;
  const m = Math.max(1, Math.min(4, Math.round(h / 2))), bw = 2 * h / m, X = i => -h + bw * i, grey = R() < .62 || look[0] !== S.plaster, fc = grey ? mix(0x98938a, look[1], .15) : shade(look[1], .82), bz = z + .036;
  // a big field of old paint, long bleached by the sun
  if (!ivy && look[0] === S.plaster && R() < .24) { const s = Math.min(st - 1, Math.max(from, st > 2 ? 1 : 0)); P.on(S.plaster, mix(FIELD[R() * FIELD.length | 0], look[1], .35 + R() * .25), 0, moss); F(X(0) + .2, X(Math.max(1, Math.ceil(m * .6))), Math.max(.45, ys[s]), y1(s) - .3, z + .018, s === st - 1 ? wet * .85 : 90, 15); }
  // concrete frame and foot
  P.on(S.plaster, fc, 0, moss); for (let s = from; s < st; s++) F(-h, h, y1(s) - .3, y1(s) + (s < st - 1 ? .08 : 0), bz, s === st - 1 ? wet : 130, s === st - 1 ? wet * .9 : 60);
  for (let i = 0; i <= m; i++) { const w = i % m ? .15 : .28; F(Math.max(-h, X(i) - w), Math.min(h, X(i) + w), from ? ys[from] : lo, top, bz - .004, wet * .9, 20); }
  if (!from) { P.on(S.paras, shade(p.trim, .86), 0, 255); F(-h, h, lo, .5, z + .055, 40, 90); }
  // drain pipe beside a column
  const px = X(R() * (m + 1) | 0), pd = px > h - .5 ? -.42 : .42, pc = [0xa9aaa5, 0x8e989c, 0x9a6d55, 0xc2beb2][R() * 4 | 0]; P.on(S.plaster, pc, 0, 0); P.box(px + pd - .05, px + pd + .05, from ? ys[from] : lo, top, z, z + .11, 'BUD'); left -= 6;
  // openings, then the cooling units next to them
  const wt = p.sideWin ??= 1 + (R() * 3 | 0), wood = R() < .5 ? p.wood : 0xd8d3c6, busy = road < 16, spots = []; for (let s = from; s < st; s++) for (let i = 0; i < m; i++) spots.push([R() + (s ? 0 : .35), s, i]); spots.sort((a, b) => a[0] - b[0]);
  let cold = busy ? 1 + (R() < .5) : 0; for (const [q, s, i] of spots) {
    if (left < 10 || q > .78) break; const x = X(i + .5), y = ys[s], t = R(), ww = Math.min(1.35, bw - 1.2); if (ww < .6 || ivy && D(x) > .45) continue;
    if (t < .62) { // window: surround (the other pictures bring their own frame), picture, sill
      const hh = 1.2 + R() * .15, a = y + .95, g = R() < .4 ? 255 : 0; if (wt > 2) { P.on(S.wood, wood, 0, 0); P.F(x - ww / 2 - .07, x + ww / 2 + .07, a - .02, a + hh + .07, z + .04); left -= 2; } P.on(S.window, 0xffffff, g); P.pic(x - ww / 2, x + ww / 2, a, a + hh, z + .06, (wt & 1) * .5, (wt & 1) * .5 + .5, (wt >> 1) * .5, (wt >> 1) * .5 + .5); P.on(S.plaster, mix(fc, 0xc9c3b6, .5), 0, moss >> 1); P.box(x - ww / 2 - .14, x + ww / 2 + .14, a - .13, a, z, z + .16, s ? 'BURL' : 'BDRL'); left -= 6;
      if (cold && left >= 10 && bw > 2.9) { cold--; const c = x + (ww / 2 + .6) * (R() < .5 ? -1 : 1), b = y + (s ? .55 : 1.9); if (Math.abs(c) < h - .5) unit(P, c, b, z, y + .1); left -= 10; }
    } else if (t < .84) { P.on(S.bits, mix(0xffffff, look[1], .4)); P.pic(x - .75, x + .75, y + 1.75, y + 2.35, z + .045, .5, 1, 0, .5); left -= 2; } // vent blocks
    else { P.on(S.bits, 0xffffff, R() < .3 ? 255 : 0); P.pic(x - .36, x + .36, y + 1.6, y + 2.2, z + .045, 0, .5, .5, 1); left -= 2; }                              // small bathroom window
  }
}
/** Outdoor cooling unit on the wall, with its pipe running down. */
function unit(P, x, y, z, y0) { P.on(S.bits, 0xffffff); P.pic(x - .4, x + .4, y, y + .56, z + .32, 0, .5, 0, .5); P.on(S.plaster, 0xc9c8c0, 0, 90); P.box(x - .4, x + .4, y, y + .56, z, z + .32, 'FBU'); P.on(S.plaster, 0xd6d3c8, 0, 60); P.F(x + .24, x + .31, Math.min(y0, y - .3), y, z + .05); }
