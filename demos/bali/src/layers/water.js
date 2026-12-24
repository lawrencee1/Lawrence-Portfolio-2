// Rivers and streams in their gorges, small channels, swimming pools and ponds.
// 'river' mesh: uv = metres across, metres along the flow; aux.x = rapids, aux.y = depth (255 = 1.5 m), aux.z = 255 where the sheet fades out: into another river, or over a wide shallow. 'pool' mesh: aux.x = pond (1) or tiled pool (0), aux.y = closeness of the rim.
import { hash2, rng, LAND } from '../world.js';
import { area, Mesh } from '../mesh.js';
import { inside, rock } from './roadside.js';
const DROP = .3; // the water stands this far below the mapped bank line
export function build(t, W, out) { if (t.lod < 2) { flow(t, W, out); channels(t, W, out); } pools(t, W, out); }
/** Cross-sections of a river: at every map point, and half way between two (k + .5), how far the water reaches to both sides before it meets the bank. */
const cache = new Map();
function section(W, w, k) {
  const id = w.id * 8192 + k * 2; let c = cache.get(id); if (c) return c; const P = w.P, half = k % 1, j = Math.floor(k), A = half && section(W, w, j), B = half && section(W, w, j + 1), a = (half ? j : Math.max(0, k - 1)) * 3, b = Math.min(w.n - 1, j + 1) * 3; let dx = half ? A.dx + B.dx : P[b] - P[a], dz = half ? A.dz + B.dz : P[b + 2] - P[a + 2]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  const x = half ? (A.x + B.x) / 2 : P[k * 3], z = half ? (A.z + B.z) / 2 : P[k * 3 + 2], g = W.heightAt(x, z), y = half ? (A.y + B.y) / 2 : Math.min(P[k * 3 + 1] - DROP, g + .95), reach = o => { const m = w.w / 2 + 6.5; let d = .5; while (d < m && W.heightAt(x - dz * d * o, z + dx * d * o) < y + .06) d += .5; return d + .25; };
  c = { x, z, y, dx, dz, L: reach(-1), R: reach(1), g }; cache.set(id, c); return c;
}
function flow(t, W, out) {
  const m = out.mesh('river').at(), U = t.lod ? [-1, -.62, 0, .62, 1] : [-1, -.72, -.36, 0, .36, .72, 1];
  for (const w of W.waters) {
    if (w.kind !== 'river' && w.kind !== 'stream') continue; const P = w.P, down = P[1] >= P[w.n * 3 - 2]; let s = 0;
    for (let k = 0; k + 1 < w.n; k++) {
      const i = k * 3, l = Math.hypot(P[i + 3] - P[i], P[i + 5] - P[i + 2]), s0 = s; s += l; if (!inside(t, (P[i] + P[i + 3]) / 2, (P[i + 2] + P[i + 5]) / 2)) continue; const A = section(W, w, k), B = section(W, w, k + 1);
      if (A.g > A.y + 1.2 && B.g > B.y + 1.2) continue;                      // under a street
      const fall = q => { const a = Math.max(0, q - 1), b = Math.min(w.n - 1, q + 1); return Math.max(0, Math.min(1, (Math.abs(section(W, w, a).y - section(W, w, b).y) / 10 - .025) / .12)); }, lift = w.id % 7 * .006;
      const row = (C, d, q) => U.map(u => { const o = u < 0 ? u * C.L : u * C.R, x = C.x - C.dz * o, z = C.z + C.dx * o, dep = Math.max(0, Math.min(1, (C.y - W.heightAt(x, z)) / 1.5)); m.setAux(fall(Math.min(w.n - 1, Math.max(0, q))) * 255, dep * 255, q < 0 || q >= w.n || Math.abs(u) === 1 && dep > .08 ? 255 : 0, hash2(w.id, 1) * 255); return m.v(x, C.y + lift, z, 0, 1, 0, down ? o : -o, down ? d : -d, 0xffffff); });
      const R = t.lod ? [row(A, s0, k), row(B, s, k + 1)] : [row(A, s0, k), row(section(W, w, k + .5), s0 + l / 2, k), row(B, s, k + 1)], on = (C, d) => { const x = C.x + C.dx * d, z = C.z + C.dz * d; return { ...C, x, z, y: Math.min(C.y, W.heightAt(x, z) + .5) }; }; if (k === 0) R.unshift(row(on(A, -5), s0 - 5, -1)); if (k === w.n - 2) R.push(row(on(B, 5), s + 5, w.n)); // run on a little under the river it joins
      for (let v = 0; v + 1 < R.length; v++) { const a = R[v], b = R[v + 1]; for (let q = 0; q + 1 < U.length; q++) { m.face(a[q], a[q + 1], b[q + 1]); m.face(a[q], b[q + 1], b[q]); } }
      if (t.lod === 0) rocks(W, out, A, B, k + w.id * 1000, fall(k), l); else if (k % 3 === 0) boulder(W, out, A, B, k + w.id * 1000, .5, rng(k + w.id * 77), 0);
    }
  }
  m.setAux();
}
const STONE = [0x77736a, 0x8a857a, 0x6a675d, 0x5d5b52];
function boulder(W, out, A, B, seed, f, r, detail) { const o = (r() < .5 ? -1 : 1) * (.55 + r() * .6), w = o < 0 ? A.L + (B.L - A.L) * f : A.R + (B.R - A.R) * f, x = A.x + (B.x - A.x) * f - A.dz * o * w, z = A.z + (B.z - A.z) * f + A.dx * o * w, q = .3 + r() * r() * 1.25, y = Math.max(W.heightAt(x, z), A.y - .35); if (W.roadDist(x, z, 3) < 1) return; const m = out.mesh('concrete'); m.setAux(110 + 130 * r(), 0, 0, 0); rock(m, x, y, z, q, seed + r() * 99, STONE[(r() * 4) | 0], q > .9 && detail ? 1 : 0); m.setAux(); m.at(); }
function rocks(W, out, A, B, seed, fall, l) {
  const r = rng(seed), n = 2 + (r() < .5 + fall * .5 ? 1 : 0) + (r() < fall ? 2 : 0); for (let i = 0; i < n; i++) boulder(W, out, A, B, seed, r(), r, 1);
  if (fall > .55 && r() < .6) for (let i = -2; i <= 2; i++) { const o = i / 2.4 + (r() - .5) * .25, x = A.x - A.dz * o * (o < 0 ? A.L : A.R), z = A.z + A.dx * o * (o < 0 ? A.L : A.R), m = out.mesh('concrete'); if (W.roadDist(x, z, 3) < 1) continue; m.setAux(150, 0, 0, 0); rock(m, x, A.y - .12, z, .3 + r() * .5, seed * 7 + i, STONE[(r() * 4) | 0], 0); m.setAux(); m.at(); }
}
/** Drains and ditches: a narrow open channel with concrete lips, or bare earth banks out in the fields. */
function channels(t, W, out) {
  for (const w of W.waters) {
    if (w.kind === 'river' || w.kind === 'stream') continue; const P = w.P; let s = 0; const h = w.w / 2;
    for (let k = 0; k + 1 < w.n; k++) {
      const i = k * 3, ax = P[i], az = P[i + 2], bx = P[i + 3], bz = P[i + 5], l = Math.hypot(bx - ax, bz - az) || 1, s0 = s; s += l; const mx = (ax + bx) / 2, mz = (az + bz) / 2; if (!inside(t, mx, mz) || W.roadDist(mx, mz, 2) < .4 || W.buildingAt(mx, mz, .5) >= 0) continue; const dx = (bx - ax) / l, dz = (bz - az) / l, p = (x, z, o, y) => [x - dz * o, W.heightAt(x - dz * o, z + dx * o) + y, z + dx * o];
      const m = out.mesh('river').at(), lv = Math.max(W.heightAt(ax, az), W.heightAt(ax - dz * h, az + dx * h), W.heightAt(ax + dz * h, az - dx * h)) + .06, lb = Math.max(W.heightAt(bx, bz), W.heightAt(bx - dz * h, bz + dx * h), W.heightAt(bx + dz * h, bz - dx * h)) + .06; m.setAux(20, 120, 0, 0);
      m.quad([ax + dz * h, lv, az - dx * h], [ax - dz * h, lv, az + dx * h], [bx - dz * h, lb, bz + dx * h], [bx + dz * h, lb, bz - dx * h], 0xffffff, [[-h, s0], [h, s0], [h, s], [-h, s]]); m.setAux(); if (t.lod) continue;
      const c = out.mesh('concrete').at(), rural = W.landAt(mx, mz) !== LAND.yard; c.setAux(rural ? 235 : 150, 0, 0, 60); for (const q of [-1, 1]) { const o = q * (h + .09), y = .15; const a = [ax - dz * o, lv + y - .06, az + dx * o], b = [bx - dz * o, lb + y - .06, bz + dx * o], e = q * .1, L = [[a[0] + dz * e, a[1], a[2] - dx * e], [a[0] - dz * e, a[1], a[2] + dx * e], [b[0] - dz * e, b[1], b[2] + dx * e], [b[0] + dz * e, b[1], b[2] - dx * e]], D = L.map(v => [v[0], v[1] - .35, v[2]]), col = rural ? 0x6f6a50 : 0x9a9486; if (q > 0) { c.quad(L[0], L[1], L[2], L[3], col); c.quad(D[3], D[0], L[0], L[3], col); c.quad(D[1], D[2], L[2], L[1], col); } else { c.quad(L[1], L[0], L[3], L[2], col); c.quad(D[0], D[3], L[3], L[0], col); c.quad(D[2], D[1], L[1], L[2], col); } } c.setAux();
    }
  }
}
// ---------------------------------------------------------------- pools and ponds
function grow(p, d) { // move every side of a polygon outwards by d
  const n = p.length / 2, s = area(p) > 0 ? 1 : -1, q = []; for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, b = (i + 1) % n; let x1 = p[i * 2] - p[a * 2], z1 = p[i * 2 + 1] - p[a * 2 + 1], x2 = p[b * 2] - p[i * 2], z2 = p[b * 2 + 1] - p[i * 2 + 1]; const l1 = Math.hypot(x1, z1) || 1, l2 = Math.hypot(x2, z2) || 1; x1 /= l1; z1 /= l1; x2 /= l2; z2 /= l2; let nx = (z1 + z2) * s, nz = -(x1 + x2) * s; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; const c = Math.max(.45, nx * z1 * s - nz * x1 * s); q.push(p[i * 2] + nx * d / c, p[i * 2 + 1] + nz * d / c); } return q;
}
const contains = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
function pools(t, W, out) {
  W.pools.forEach((raw, id) => {
    let cx = 0, cz = 0; const n = raw.length / 2; for (let i = 0; i < n; i++) { cx += raw[i * 2] / n; cz += raw[i * 2 + 1] / n; } if (!inside(t, cx, cz) || W.siteAt(cx, cz, 0)) return;
    const A = Math.abs(area(raw)); if (t.lod === 2 && A < 60) return; const land = W.landAt(cx, cz), pond = A > 420 || (land === LAND.jungle || land === LAND.paddy || land === LAND.grass) && A > 90 && hash2(cx, cz) < .6; let hi = -1e9, lo = 1e9;
    for (let i = 0; i < n; i++) { const g = W.heightAt(raw[i * 2], raw[i * 2 + 1]); hi = Math.max(hi, g); lo = Math.min(lo, g); } hi = Math.max(hi, W.heightAt(cx, cz)); const bb = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) { bb[0] = Math.min(bb[0], raw[i * 2]); bb[1] = Math.min(bb[1], raw[i * 2 + 1]); bb[2] = Math.max(bb[2], raw[i * 2]); bb[3] = Math.max(bb[3], raw[i * 2 + 1]); } for (let u = 1; u < 6; u++) for (let v = 1; v < 6; v++) { const x = bb[0] + (bb[2] - bb[0]) * u / 6, z = bb[1] + (bb[3] - bb[1]) * v / 6; if (contains(raw, x, z)) hi = Math.max(hi, W.heightAt(x, z)); } hi = Math.min(hi, lo + 3.5);
    const y = hi + (t.lod === 2 ? .8 : t.lod ? .2 : .06), m = out.mesh('pool').at(), rimW = pond ? .5 : .38, tone = Math.round(hash2(cx + 1, cz) * 255); m.setAux(pond ? 255 : 0, 0, tone, 0); Mesh.prototype.cap.call(m, raw, y, 0xffffff); m.setAux(); if (t.lod === 2) return;
    // stone rim: inner lip, flat top, outer wall down to the ground
    const c = out.mesh('concrete').at(), O = grow(raw, rimW), top = y + .07, s = area(raw) > 0, col = pond ? 0x77736a : [0xb9b2a2, 0xa39a88, 0xc4bca9, 0x8d8a80][(hash2(cx, cz + 2) * 4) | 0], wall = hi - lo > .8 ? 0x8a8578 : col; c.setAux(pond ? 210 : 50, 0, 0, 80);
    for (let i = 0; i < n; i++) { const [a, b] = s ? [(i + 1) % n, i] : [i, (i + 1) % n], ia = [raw[a * 2], top, raw[a * 2 + 1]], ib = [raw[b * 2], top, raw[b * 2 + 1]], oa = [O[a * 2], top, O[a * 2 + 1]], ob = [O[b * 2], top, O[b * 2 + 1]], dn = (p, v) => [p[0], v, p[2]], low = Math.min(W.heightAt(oa[0], oa[2]), W.heightAt(ob[0], ob[2])) - .4; c.quad(oa, ob, ib, ia, col); c.quad(dn(ib, y - .3), dn(ia, y - .3), ia, ib, col); c.quad(dn(oa, low), dn(ob, low), ob, oa, wall); if (Math.hypot(oa[0] - ob[0], oa[2] - ob[2]) > 1 && !(W.roadDist((oa[0] + ob[0]) / 2, (oa[2] + ob[2]) / 2, 2) < .4)) out.collide((oa[0] + ob[0]) / 2, (oa[2] + ob[2]) / 2, Math.hypot(oa[0] - ob[0], oa[2] - ob[2]), .3, Math.atan2(ob[0] - oa[0], ob[2] - oa[2]) - Math.PI / 2, low, top + .4); }
    c.setAux();
  });
}
