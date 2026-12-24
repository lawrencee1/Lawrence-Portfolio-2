// The town seen from half a kilometre away (lod 2). Neighbouring houses melt into one roofed block, small huts are only a roof,
// and a wall is drawn only where nothing stands in front of it. Colours and heights come from the same plan() as close up.
import { BKIND } from '../world.js';
import { S } from './archPen.js';
import { plan } from './archPlan.js';
const SURF = { tile: S.tile, tier: S.tile, thatch: S.thatch, sheet: S.metal, flat: S.concrete };
/** One box per footprint rectangle: middle, half sizes (a along its own x), heading, eave height, how far the roof rises, lowest ground. */
function boxes(b, W) {
  const p = plan(b, W, 2), c = Math.cos(p.rot), s = Math.sin(p.rot), whole = b.w * b.d * b.fit, out = [], small = b.kind === BKIND.bale || b.kind === BKIND.shed;
  for (const r of p.rects) {
    const w = r.x1 - r.x0, d = r.z1 - r.z0; if (out.length && w * d < whole * .2) continue; const x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2, m = Math.min(w, d) / 2, flat = p.roof === 'flat', t = p.roof === 'tier' ? .62 : p.roof === 'sheet' ? p.t : Math.min(p.t, 3.7 / m + .06), ov = Math.min(p.ov, m * .4);
    out.push({ x: b.x + x * c + z * s, z: b.z - x * s + z * c, a: w / 2, b: d / 2, rot: p.rot, y: p.y + p.H - (flat ? 0 : ov * t), rise: flat ? 0 : m * t, lo: p.lo, ov: flat || b.kind === BKIND.shop ? .1 : ov, area: w * d, st: b.floors, flat, layer: SURF[p.roof], col: p.roof === 'sheet' ? p.sheet : flat ? 0x9a968d : p.col, moss: p.moss, rnd: p.rnd, wall: p.wall, small });
  }
  return out;
}
/** Box around two boxes in the frame of the bigger one, or null when that would cover too much empty ground, a lane, or very different heights. */
function join(A, B, W) {
  if (A.area < B.area) [A, B] = [B, A]; if (A.flat !== B.flat || Math.abs(A.y - B.y) > 2.8 || Math.abs(A.st - B.st) > 1) return null;
  const c = Math.cos(A.rot), s = Math.sin(A.rot), dx = B.x - A.x, dz = B.z - A.z, u = dx * c - dz * s, v = dx * s + dz * c, q = B.rot - A.rot, cq = Math.abs(Math.cos(q)), sq = Math.abs(Math.sin(q)); if (Math.min(cq, sq) > .5) return null;
  const ha = cq * B.a + sq * B.b, hb = sq * B.a + cq * B.b, x0 = Math.min(-A.a, u - ha), x1 = Math.max(A.a, u + ha), z0 = Math.min(-A.b, v - hb), z1 = Math.max(A.b, v + hb), w = x1 - x0, d = z1 - z0, area = A.area + B.area;
  if (area < w * d * .47 || Math.min(w, d) > 20 || Math.max(w, d) > 48) return null;
  for (const t of [.35, .5, .65]) if (W.roadDist(A.x + dx * t, A.z + dz * t, .6) < .2) return null;
  const x = (x0 + x1) / 2, z = (z0 + z1) / 2, k = B.area / area, mid = (a, b) => a + (b - a) * k;
  return { ...A, x: A.x + x * c + z * s, z: A.z - x * s + z * c, a: w / 2, b: d / 2, y: mid(A.y, B.y), rise: Math.min(Math.max(A.rise, B.rise) * 1.12, Math.min(w, d) * .4), lo: Math.min(A.lo, B.lo), area, small: A.small && B.small };
}
/** Merge neighbours, nearest first, until nothing fits any more. */
function merge(list, W) {
  for (let pass = 0; pass < 4; pass++) {
    const grid = new Map(), key = (x, z) => Math.floor(x / 20) * 4096 + Math.floor(z / 20); list.forEach((q, i) => { const k = key(q.x, q.z); (grid.get(k) || grid.set(k, []).get(k)).push(i); });
    const gone = new Uint8Array(list.length), out = []; let n = 0;
    list.forEach((q, i) => {
      if (gone[i]) return; gone[i] = 1; let best = -1, bd = 28, bj = null; for (let ex = -1; ex <= 1; ex++) for (let ez = -1; ez <= 1; ez++) for (const j of grid.get(key(q.x + ex * 20, q.z + ez * 20)) || []) { if (gone[j]) continue; const d = Math.hypot(list[j].x - q.x, list[j].z - q.z); if (d >= bd) continue; const J = join(q, list[j], W); if (J) { best = j; bd = d; bj = J; } }
      if (best >= 0) { gone[best] = 1; out.push(bj); n++; } else out.push(q);
    });
    list = out; if (n < 3) break;
  }
  return list;
}
const N = 256, CELL = 2; // map of what stands where in the tile, in storeys, 2 m per square
export function farTown(P, t, W) {
  let list = []; for (const i of W.buildingsIn(t.x0, t.z0, t.x1, t.z1)) list.push(...boxes(W.building(i), W)); list = merge(list, W); const tall = new Uint8Array(N * N);
  for (const q of list) { const c = Math.cos(q.rot), s = Math.sin(q.rot); for (let u = -q.a + .8; u < q.a; u += 1.5) for (let v = -q.b + .8; v < q.b; v += 1.5) { const i = (q.x + u * c + v * s - t.x0) / CELL | 0, j = (q.z - u * s + v * c - t.z0) / CELL | 0; if (i >= 0 && j >= 0 && i < N && j < N) tall[j * N + i] = Math.max(tall[j * N + i], q.st); } }
  for (const q of list) {
    if (q.b > q.a) { [q.a, q.b] = [q.b, q.a]; q.rot += Math.PI / 2; } const { a, b } = q; P.rnd = q.rnd; P.at(q.x, q.y, q.z, q.rot);
    // roof: four sides, with a ridge only when it is long enough to see
    P.on(q.layer, q.col, 0, q.moss); if (q.flat) P.U(-a, a, -b, b, .4); else { const r = a > b * 1.35 ? a - b : 0, Y = q.rise; if (r) { P.quad(-a, 0, b, a, 0, b, r, Y, 0, -r, Y, 0); P.quad(a, 0, -b, -a, 0, -b, -r, Y, 0, r, Y, 0); } else { P.tri(-a, 0, b, a, 0, b, 0, Y, 0); P.tri(a, 0, -b, -a, 0, -b, 0, Y, 0); } P.tri(a, 0, b, a, 0, -b, r, Y, 0); P.tri(-a, 0, -b, -a, 0, b, -r, Y, 0); }
    if (q.small || q.area < 80 && q.st < 2 && !q.flat) continue;
    // walls: only those that look out over open ground, or stand taller than what is in front
    P.on(...q.wall); const c = P.c, s = P.s, wa = a - q.ov, wb = b - q.ov, lo = q.lo - q.y, top = q.flat ? .4 : q.ov * q.rise / b;
    const hid = (x, z) => { const i = (q.x + x * c + z * s - t.x0) / CELL | 0, j = (q.z - x * s + z * c - t.z0) / CELL | 0; return i >= 0 && j >= 0 && i < N && j < N && tall[j * N + i] >= q.st; };
    const open = (x, z, nx, nz, l) => { for (const e of [-.5, .5]) { let h = false; for (let g = 3; g < 17; g += 2) if (hid(x + nx * g + nz * e * l, z + nz * g + nx * e * l)) { h = true; break; } if (!h) return true; } return false; };
    if (open(0, b, 0, 1, a)) P.F(-wa, wa, lo, top, wb); if (open(0, -b, 0, -1, a)) P.B(-wa, wa, lo, top, -wb); if (open(a, 0, 1, 0, b)) P.R(-wb, wb, lo, top, wa); if (open(-a, 0, -1, 0, b)) P.L(-wb, wb, lo, top, -wa);
  }
}
