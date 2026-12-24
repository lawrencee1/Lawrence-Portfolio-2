// Where the rice terraces are, and how high. Pure maths on the map: runs in the tile workers and on the page (terraceHeight for the bike). No three.js, no DOM.
// The idea: smooth the ground height, cut it into steps (contour lines become terrace edges), then divide each step along its length into plots.
// Every plot has a label (a seed made from its step and place), so any tile at any detail level finds the same plot with the same crop.
import { LAND, hash2, noise2 } from '../world.js';
export const STEP = .9, LIFT = .1;                 // tallest terrace step in metres; how far a terrace floats above the highest ground under it
export const CROP = { flooded: 0, young: 1, deep: 2, gold: 3, stubble: 4, burnt: 5, marigold: 6, mud: 7 };
// canopy colours, sRGB: a, b = the range between plots
const COLORS = [[0x74884a, 0x7f9350], [0x7a9c42, 0x8aac4e], [0x4b7a36, 0x5c8a3c], [0xb59d4c, 0xa39a4a], [0xa98f5a, 0x9b8352], [0x443d34, 0x50483c], [0xcf8a2c, 0xc67a22], [0x5b4a33, 0x66543a]];
const mix2 = (a, b, t) => { let o = 0; for (const s of [16, 8, 0]) o |= Math.round((a >> s & 255) + ((b >> s & 255) - (a >> s & 255)) * t) << s; return o; };
export const shade = (c, k) => { let o = 0; for (const s of [16, 8, 0]) o |= Math.max(0, Math.min(255, Math.round((c >> s & 255) * k))) << s; return o; };
const ih = (a, b, c) => { let h = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 974634777) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); h = Math.imul(h ^ h >>> 15, 2246822519); return h ^ h >>> 16; };
const LO = 1 / 65536;
function blur(s, nx, nz, r) { // box blur, running sums
  const a = new Float32Array(s.length), b = new Float32Array(s.length), k = 1 / (2 * r + 1), lim = (v, n) => v < 0 ? 0 : v >= n ? n - 1 : v;
  for (let z = 0; z < nz; z++) { const o = z * nx; let q = 0; for (let i = -r; i <= r; i++) q += s[o + lim(i, nx)]; for (let x = 0; x < nx; x++) { a[o + x] = q * k; q += s[o + lim(x + r + 1, nx)] - s[o + lim(x - r, nx)]; } }
  for (let x = 0; x < nx; x++) { let q = 0; for (let i = -r; i <= r; i++) q += a[lim(i, nz) * nx + x]; for (let z = 0; z < nz; z++) { b[z * nx + x] = q * k; q += a[lim(z + r + 1, nz) * nx + x] - a[lim(z - r, nz) * nx + x]; } } return b;
}
/** Smoothed heights, made once per world (about 80 ms). hs = just enough to make tidy contours, hb = the lie of the land. */
function prep(W) { return W._fields ||= (() => { const { nx, nz, H } = W; const hs = blur(blur(H, nx, nz, 2), nx, nz, 2), up = hs.map((v, i) => Math.max(0, H[i] - v) * 1.25), e = blur(up, nx, nz, 1); for (let i = 0; i < hs.length; i++) hs[i] += Math.min(.5, e[i]); return { hs, hb: blur(blur(hs, nx, nz, 5), nx, nz, 5) }; })(); }
const bil = (W, A, x, z) => { let fx = (x - W.x0) / W.cell, fz = (z - W.z0) / W.cell; fx = Math.min(W.nx - 1.01, Math.max(0, fx)); fz = Math.min(W.nz - 1.01, Math.max(0, fz)); const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * W.nx + i; return (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + W.nx] * (1 - u) + A[k + W.nx + 1] * u) * v; };
const grad = (W, F, x, z, o) => { const e = 9; o[0] = (bil(W, F.hb, x + e, z) - bil(W, F.hb, x - e, z)) / (2 * e); o[1] = (bil(W, F.hb, x, z + e) - bil(W, F.hb, x, z - e)) / (2 * e) - .006; return o; };
const G = [0, 0], D = 50, R = { lab: 0, top: 0, sx: 0, sz: 0, k: 0 };
/** Plot at a point, ignoring roads and houses: fills R (label, top height, seed position). */
function label(W, F, x, z) {
  grad(W, F, x, z, G); const sl = Math.hypot(G[0], G[1]), nxx = G[0] / sl, nzz = G[1] / sl, n = sl > .045 ? 1 : sl > .0225 ? 2 : sl > .015 ? 3 : 4;
  const hs = bil(W, F.hs, x, z) + .16 * noise2(x / 27, z / 27), k = Math.floor(hs / STEP * n), key = k * 7 + n, gi = Math.floor(x / D), gj = Math.floor(z / D); let best = 1e9, bi = 0, bj = 0;
  for (let j = gj - 2; j <= gj + 2; j++) for (let i = gi - 2; i <= gi + 2; i++) { const h = ih(i, j, key), dx = x - (i + (h >>> 16) * LO) * D, dz = z - (j + (h & 65535) * LO) * D, b = dx * nxx + dz * nzz, a = dz * nxx - dx * nzz, d = a * a + b * b * .15; if (d < best) { best = d; bi = i; bj = j; } }
  const h = ih(bi, bj, key); R.lab = ih(h, key, 77) | 1; R.top = (k + 1) / n * STEP + LIFT; R.sx = (bi + (h >>> 16) * LO) * D; R.sz = (bj + (h & 65535) * LO) * D; R.k = key; return R;
}
/** What a plot looks like: crop, colour, row direction (radians), random 0..1, step height. */
function describe(W, F, r) {
  const u = noise2(r.sx / 150 + 7, r.sz / 150), q = (r.lab >>> 1 & 1023) / 1023, q2 = (r.lab >>> 11 & 1023) / 1023, q3 = (r.lab >>> 21 & 1023) / 1023; let t = u * 2.1 + q * .42; t -= Math.floor(t);
  const crop = q2 > .987 ? 6 : q2 > .974 ? 5 : q2 > .94 ? 7 : t < .25 ? 0 : t < .5 ? 1 : t < .74 ? 2 : t < .92 ? 3 : 4; grad(W, F, Math.min(W.x1 - 9, Math.max(W.x0 + 9, r.sx)), Math.min(W.z1 - 9, Math.max(W.z0 + 9, r.sz)), G);
  let th = Math.atan2(-G[0], G[1]); th = ((th % Math.PI) + Math.PI) % Math.PI; const [a, b] = COLORS[crop];
  return { lab: r.lab, top: r.top, crop, th, rnd: q, color: shade(mix2(a, b, q3), .93 + .14 * q) };
}
/** Land use a terrace may cover. */
const paddy = (W, F, x, z) => { if (W.landAt(x, z) !== LAND.paddy || !W.inWorld(x, z, 2)) return false; const e = 4; return Math.hypot(bil(W, F.hs, x + e, z) - bil(W, F.hs, x - e, z), bil(W, F.hs, x, z + e) - bil(W, F.hs, x, z - e)) < .25 * 2 * e; };
/** The side (+1 right, -1 left of travel) of a road that gets the irrigation channel, so the field keeps a wider margin there. */
export const channelSide = e => ih(e.id, 5, 9) & 1 ? 1 : -1;
/** Plot labels on a square of n x n cells of c metres starting at x0,z0 (multiples of c), with m extra cells all round.
 *  lab/top are per cell (0 = no field). plots: label -> description. Corner arrays P (x,z), deg (how many plot edges meet), keep (needed for the outline). */
export function raster(W, x0, z0, n, c, m, outline = true) {
  const F = prep(W), w = n + 2 * m, ox = x0 - m * c, oz = z0 - m * c, ok = new Uint8Array(w * w); let any = 0;
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) if (paddy(W, F, ox + (i + .5) * c, oz + (j + .5) * c)) { ok[j * w + i] = 1; any++; }
  const res = { W, x0, z0, n, c, m, w, ox, oz, lab: new Int32Array(w * w), top: new Float32Array(w * w), plots: new Map(), any }; if (!any) return res;
  // cut out roads, buildings, streams, temples
  const S = w * c, seg = (ax, az, bx, bz, l, r) => { const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1e-9, p = Math.max(l, r), i0 = Math.max(0, Math.floor((Math.min(ax, bx) - p - ox) / c)), i1 = Math.min(w - 1, Math.ceil((Math.max(ax, bx) + p - ox) / c)), j0 = Math.max(0, Math.floor((Math.min(az, bz) - p - oz) / c)), j1 = Math.min(w - 1, Math.ceil((Math.max(az, bz) + p - oz) / c));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = ox + (i + .5) * c - ax, z = oz + (j + .5) * c - az; let t = (x * dx + z * dz) / L; t = t < 0 ? 0 : t > 1 ? 1 : t; if (Math.hypot(x - dx * t, z - dz * t) < (dx * z - dz * x > 0 ? r : l)) ok[j * w + i] = 0; } };
  for (const e of W.edgesIn(ox - 4, oz - 4, ox + S + 4, oz + S + 4)) { const h = e.w / 2, s = channelSide(e), P = e.P; for (let k = 0; k + 1 < e.n; k++) { const i = k * 3; seg(P[i], P[i + 2], P[i + 3], P[i + 5], h + (s < 0 ? 2.6 : 1.7), h + (s > 0 ? 2.6 : 1.7)); } }
  for (const g of W._cells(W.gW, ox - 10, oz - 10, ox + S + 10, oz + S + 10)) for (const v of g) { const q = W.waters[(v / 4096) | 0], i = (v % 4096) * 3, p = q.w / 2 + 2.5; seg(q.P[i], q.P[i + 2], q.P[i + 3], q.P[i + 5], p, p); }
  const box = (x, z, bw, d, rot, pad) => { const co = Math.cos(rot), si = Math.sin(rot), r = Math.hypot(bw, d) / 2 + pad, i0 = Math.max(0, Math.floor((x - r - ox) / c)), i1 = Math.min(w - 1, Math.ceil((x + r - ox) / c)), j0 = Math.max(0, Math.floor((z - r - oz) / c)), j1 = Math.min(w - 1, Math.ceil((z + r - oz) / c)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = ox + (i + .5) * c - x, dz = oz + (j + .5) * c - z; if (Math.abs(dx * co - dz * si) < bw / 2 + pad && Math.abs(dx * si + dz * co) < d / 2 + pad) ok[j * w + i] = 0; } };
  const seen = new Set(); for (const g of W._cells(W.gB, ox - 4, oz - 4, ox + S + 4, oz + S + 4)) for (const i of g) if (!seen.has(i)) { seen.add(i); const r = W.bRect, k = i * 5; box(r[k] / 10, r[k + 1] / 10, r[k + 2] / 10, r[k + 3] / 10, r[k + 4] / 1e4, 2.6); }
  for (const s of W.sites) if (Math.abs(s.x - ox - S / 2) < S / 2 + 80 && Math.abs(s.z - oz - S / 2) < S / 2 + 80) box(s.x, s.z, s.w, s.d, s.rot, 2.5);
  // no scraps: keep only ground where a 3 x 3 block of cells fits
  { const a = new Uint8Array(w * w), fit = k => ok[k - w - 1] && ok[k - w] && ok[k - w + 1] && ok[k - 1] && ok[k] && ok[k + 1] && ok[k + w - 1] && ok[k + w] && ok[k + w + 1]; for (let j = 1; j < w - 1; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i; if (ok[k] && fit(k)) for (let v = -w; v <= w; v += w) a[k + v - 1] = a[k + v] = a[k + v + 1] = 1; } ok.set(a); }
  const { lab, top, plots } = res;
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const q = j * w + i; if (!ok[q]) continue; const r = label(W, F, ox + (i + .5) * c, oz + (j + .5) * c); lab[q] = r.lab; top[q] = r.top; if (!plots.has(r.lab)) plots.set(r.lab, describe(W, F, r)); }
  if (outline) { tidy(res); corners(res); } return res;
}
// Remove slivers and single cells: a cell with few equal neighbours joins the most common plot around it (the higher one wins a tie, so the ground never pokes through).
function tidy(r) {
  const { w, lab, top } = r, off = [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1], id = new Int32Array(8), ct = new Int32Array(8), tp = new Float32Array(8);
  for (let pass = 0; pass < 2; pass++) { const L = lab.slice(), T = top.slice();
    for (let j = 1; j < w - 1; j++) for (let i = 1; i < w - 1; i++) { const q = j * w + i, a = L[q]; let u = 0, own = 0; if (a) { for (let k = 0; k < 8; k++) if (L[q + off[k]] === a) own++; if (own > 3) continue; }
      for (let k = 0; k < 8; k++) { const b = L[q + off[k]]; if (b === a) continue; let s = 0; while (s < u && id[s] !== b) s++; if (s === u) { id[u] = b; ct[u] = 0; tp[u++] = T[q + off[k]]; } ct[s]++; }
      if (!a) continue; let bs = -1; for (let s = 0; s < u; s++) if (ct[s] > own && (bs < 0 || ct[s] > ct[bs] || (ct[s] === ct[bs] && tp[s] > tp[bs]))) bs = s; if (bs >= 0 && ct[bs] >= 3) { lab[q] = id[bs]; top[q] = id[bs] ? tp[bs] : 0; } } }
}
// Turn the staircase between plots into smooth curves by relaxing the cell corners that lie on an edge.
function corners(r) {
  const { w, c, ox, oz, lab } = r, v = w + 1, N = v * v, P = r.P = new Float32Array(N * 2), he = r.he = new Uint8Array(N), ve = r.ve = new Uint8Array(N), deg = r.deg = new Uint8Array(N), keep = r.keep = new Uint8Array(N), at = (i, j) => i < 0 || j < 0 || i >= w || j >= w ? 0 : lab[j * w + i];
  for (let j = 0; j < v; j++) for (let i = 0; i < v; i++) { const k = j * v + i; P[k * 2] = ox + i * c; P[k * 2 + 1] = oz + j * c; if (i < w && at(i, j - 1) !== at(i, j)) { he[k] = 1; deg[k]++; deg[k + 1]++; } if (j < w && at(i - 1, j) !== at(i, j)) { ve[k] = 1; deg[k]++; deg[k + v]++; } }
  let Q = P.slice(), A = P, B = Q; const on = []; for (let j = 1; j < v - 1; j++) for (let i = 1; i < v - 1; i++) if (deg[j * v + i]) on.push(j * v + i);
  for (let it = 0; it < 6; it++) { for (const k of on) { let x = 0, z = 0; if (he[k]) { x += A[k * 2 + 2]; z += A[k * 2 + 3]; } if (he[k - 1]) { x += A[k * 2 - 2]; z += A[k * 2 - 1]; } if (ve[k]) { x += A[(k + v) * 2]; z += A[(k + v) * 2 + 1]; } if (ve[k - v]) { x += A[(k - v) * 2]; z += A[(k - v) * 2 + 1]; } const d = 1 / deg[k]; B[k * 2] = A[k * 2] * .45 + x * d * .55; B[k * 2 + 1] = A[k * 2 + 1] * .45 + z * d * .55; } [A, B] = [B, A]; }
  // drop every other corner where the edge is nearly straight; the rule looks only at neighbours, so both sides of a tile border agree
  const tol = c * c * .0025, ou = Math.round(ox / c), ov = Math.round(oz / c); r.par = (ou + ov) & 1; for (const k of on) { keep[k] = 1; const i = k % v, j = (k / v) | 0; if (deg[k] !== 2 || !((i + j + ou + ov) & 1)) continue; const [a, b] = nbs(r, k), ax = P[a * 2], az = P[a * 2 + 1], dx = P[b * 2] - ax, dz = P[b * 2 + 1] - az, x = P[k * 2] - ax, z = P[k * 2 + 1] - az; if ((dx * z - dz * x) ** 2 / (dx * dx + dz * dz + 1e-6) < tol) keep[k] = 0; }
}
/** Corners joined to corner k by a plot edge. */
export function nbs(r, k) { const v = r.w + 1, o = []; if (r.he[k]) o.push(k + 1); if (r.ve[k]) o.push(k + v); if (r.he[k - 1]) o.push(k - 1); if (r.ve[k - v]) o.push(k - v); return o; }
/** Cells (indices into lab, or -1) left and right of the lattice edge from corner a to corner b. */
export function sides(r, a, b) { const v = r.w + 1, k = Math.min(a, b), i = k % v, j = (k / v) | 0, w = r.w; let l, q; if (Math.abs(a - b) === 1) { l = (j - 1) * w + i; q = j * w + i; } else { l = j * w + i; q = j * w + i - 1; } return a < b ? [l, q] : [q, l]; }
/** Horizontal reach of the bank below a terrace edge that is dh high. */
export const bankOut = dh => .2 + .3 * dh;

// ---------------------------------------------------------------- height for the bike
const chunks = new Map();
/** Height of the field surface at a point: the flat plot, the low ridge around it, or the grass bank down to the ground. null = not in a field, use the ground. */
export function terraceHeight(W, x, z) {
  const S = 32, ci = Math.floor(x / S), cj = Math.floor(z / S), key = ci * 4096 + cj; let r = chunks.get(key);
  if (r === undefined) { r = raster(W, ci * S, cj * S, 16, 2, 9); if (!r.any || !r.plots.size) r = null; chunks.set(key, r); if (chunks.size > 80) chunks.delete(chunks.keys().next().value); }
  if (!r) return null; const { w, c, P, lab, top, he, ve } = r, v = w + 1, ic = Math.floor((x - r.ox) / c), jc = Math.floor((z - r.oz) / c); let bd = 9, bl = -1, br = -1, side = 0;
  for (let j = jc - 2; j <= jc + 3; j++) for (let i = ic - 2; i <= ic + 3; i++) { const k = j * v + i; for (const b of [he[k] ? k + 1 : 0, ve[k] ? k + v : 0]) { if (!b) continue; const ax = P[k * 2], az = P[k * 2 + 1], dx = P[b * 2] - ax, dz = P[b * 2 + 1] - az, px = x - ax, pz = z - az; let t = (px * dx + pz * dz) / (dx * dx + dz * dz + 1e-9); t = t < 0 ? 0 : t > 1 ? 1 : t; const d = Math.hypot(px - dx * t, pz - dz * t); if (d < bd) { bd = d; [bl, br] = sides(r, k, b); side = dx * pz - dz * px; } } }
  if (bl < 0) { const q = jc * w + ic; return lab[q] ? top[q] : null; }
  // side > 0 means the point is to the right of the edge (right = +z when walking +x)
  const me = side > 0 ? br : bl, ot = side > 0 ? bl : br, g = W.heightAt(x, z), hm = lab[me] ? top[me] : g, ho = lab[ot] ? top[ot] : g; if (!lab[me] && !lab[ot]) return null; const up = Math.max(hm, ho);
  if (hm >= ho) return hm + (bd < .2 ? .18 : bd < .42 ? .18 * (.42 - bd) / .22 : 0); const reach = bankOut(up - hm); if (bd < reach) return hm + (up + .18 - hm) * (1 - bd / reach); return lab[me] ? hm : null;
}
/** Crop at a point (see CROP) or -1. For the life and audio builders: frogs like flooded plots, ducks like stubble. */
export function cropAt(W, x, z) { const F = prep(W); return paddy(W, F, x, z) ? describe(W, F, label(W, F, x, z)).crop : -1; }
