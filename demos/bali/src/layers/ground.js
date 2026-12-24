// The ground: terrain mesh plus three small "what is here" textures that the ground shader (mats/ground.js) turns into asphalt, paving, soil and grass.
//   groundA: distance to asphalt | to concrete and paving | to a roadside pavement | to the centre line of a marked road (signed, -4..4 m)
//   groundC: asphalt: lane paint (0 none, .4 edge lines only, over .5 centre line too), paving: position along the road (slab joints) | kind of paving | distance to water | closeness of a building wall
//   groundB: paddy | jungle | grass | distance to a dirt path (half the size)
import { LAND, FLAG, noise2 } from '../world.js';
import { WALK, conts, facing, leave, paintStop, sidewalks, drains, steps, crossings, culverts } from './roadside.js';
import { bridges } from './bridges.js';
import { oneways } from './oneway.js';
export const DLO = -2, DSPAN = 5.1;                     // distances are stored from -2 m (inside) to 3.1 m (outside), 2 cm steps
const F2 = w => new Float32Array(w * w), enc = d => Math.max(0, Math.min(255, Math.round((d - DLO) / DSPAN * 255))), byte = v => Math.max(0, Math.min(255, Math.round(v * 255)));
export function build(t, W, out, opts) {
  terrain(t, W, out.mesh('ground')); splat(t, W, out);
  bridges(t, W, out);
  if (t.lod === 0) { sidewalks(t, W, out); drains(t, W, out); crossings(t, W, out); oneways(t, W, out); }
  if (t.lod < 2) { steps(t, W, out); culverts(t, W, out); }
}
// ---------------------------------------------------------------- terrain
const TINT = { [LAND.pitch]: 0xe4ffc8, [LAND.ridge]: 0xfff3b8, [LAND.sanctuary]: 0xd8e6cc, [LAND.garden]: 0xe9f5dc, [LAND.plaza]: 0xfff6ea };
/** Terrain grid. lod 1 cells next to a stream are split once more so that the channel keeps its shape. Edges get a skirt that hides seams; at the end of the world the ground rolls on for 400 m. */
function terrain(t, W, m) {
  const seg = 32, w = seg * 2 + 1, st = t.size / seg / 2, id = new Int32Array(w * w).fill(-1), fine = new Uint8Array(seg * seg), e = Math.max(2, st);
  const vert = (i, j) => { const k = j * w + i; if (id[k] < 0) { const x = t.x0 + i * st, z = t.z0 + j * st, n = W.normalAt(x, z, e); id[k] = m.v(x, W.heightAt(x, z), z, ...n, x, z, TINT[W.landAt(x, z)] || 0xffffff); } return id[k]; };
  if (t.lod === 1) for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) { const x = t.x0 + (i * 2 + 1) * st, z = t.z0 + (j * 2 + 1) * st; if (W.nearestWater(x, z, 9, ['river', 'stream'])) fine[j * seg + i] = 1; }
  const F = (i, j) => i >= 0 && j >= 0 && i < seg && j < seg && fine[j * seg + i];
  for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) {
    const a = i * 2, b = j * 2, q = (x, y) => vert(a + x, b + y);
    if (F(i, j)) for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { const p = q(x, y), r = q(x + 1, y), s = q(x, y + 1), u = q(x + 1, y + 1); m.face(p, s, u); m.face(p, u, r); }
    else if (F(i - 1, j) || F(i + 1, j) || F(i, j - 1) || F(i, j + 1)) { const r = [q(0, 0)]; if (F(i - 1, j)) r.push(q(0, 1)); r.push(q(0, 2)); if (F(i, j + 1)) r.push(q(1, 2)); r.push(q(2, 2)); if (F(i + 1, j)) r.push(q(2, 1)); r.push(q(2, 0)); if (F(i, j - 1)) r.push(q(1, 0)); const c = q(1, 1); for (let k = 0; k < r.length; k++) m.face(c, r[k], r[(k + 1) % r.length]); }
    else { const p = q(0, 0), r = q(2, 0), s = q(0, 2), u = q(2, 2); m.face(p, s, u); m.face(p, u, r); }
  }
  // borders: north, south, west, east. Walk each so that "outside" is on the left.
  const drop = 1 + st * 1.2, E = 2;
  const sides = [[t.z0 <= W.z0 + E, 0, -1, k => [k, 0]], [t.z1 >= W.z1 - E, 0, 1, k => [w - 1 - k, w - 1]], [t.x0 <= W.x0 + E, -1, 0, k => [0, w - 1 - k]], [t.x1 >= W.x1 - E, 1, 0, k => [w - 1, k]]];
  const RING = [0, 7, 20, 45, 85, 140, 215, 310, 420];
  const beyond = (x, z, d) => { const cx = Math.min(W.x1, Math.max(W.x0, x)), cz = Math.min(W.z1, Math.max(W.z0, z)), f = Math.min(1, d / 40); return W.heightAt(cx, cz) + (noise2(x / 23, z / 23) - .3) * 7 * f + (noise2(x / 90 + 5, z / 90) - .5) * 14 * f - d * .03 - Math.max(0, d - 260) * .12; };
  for (const [edge, dx, dz, at] of sides) {
    const ks = []; for (let k = 0; k < w; k++) { const [i, j] = at(k); if (id[j * w + i] >= 0 && (!edge || k % 4 === 0)) ks.push([i, j]); }
    if (!edge) { let p = null; for (const [i, j] of ks) { const v = id[j * w + i], o = m.pos, u = m.v(o[v * 3], o[v * 3 + 1] - drop, o[v * 3 + 2], m.nor[v * 4] / 127, m.nor[v * 4 + 1] / 127, m.nor[v * 4 + 2] / 127, 0, 0); if (p) { m.face(p[0], v, u); m.face(p[0], u, p[1]); } p = [v, u]; } continue; }
    let prev = null; for (const [i, j] of ks) { const x = t.x0 + i * st, z = t.z0 + j * st, col = RING.map((d, r) => r ? m.v(x + dx * d, beyond(x + dx * d, z + dz * d, d), z + dz * d, (noise2(x / 9, z / 9 + d) - .5) * .5, .9, (noise2(x / 9 + 7, z / 9 + d) - .5) * .5, 0, 0) : m.v(x, W.heightAt(x, z), z, ...W.normalAt(x, z, e), 0, 0)); if (prev) for (let r = 0; r + 1 < RING.length; r++) { m.face(prev[r], col[r], col[r + 1]); m.face(prev[r], col[r + 1], prev[r + 1]); } prev = col; }
  }
  // the four corners of the world
  for (const [sx, x0, on] of [[-1, W.x0, t.x0 <= W.x0 + E], [1, W.x1, t.x1 >= W.x1 - E]]) for (const [sz, z0, on2] of [[-1, W.z0, t.z0 <= W.z0 + E], [1, W.z1, t.z1 >= W.z1 - E]]) if (on && on2) {
    const G = RING.map(a => RING.map(b => { const x = x0 + sx * a, z = z0 + sz * b; return m.v(x, beyond(x, z, a && b ? Math.max(a, b) : Math.max(a, b)), z, 0, 1, 0, 0, 0); }));
    for (let a = 0; a + 1 < RING.length; a++) for (let b = 0; b + 1 < RING.length; b++) { const p = G[a][b], q = G[a + 1][b], r = G[a][b + 1], s = G[a + 1][b + 1]; if (sx * sz > 0) { m.face(p, r, s); m.face(p, s, q); } else { m.face(p, s, r); m.face(p, q, s); } }
  }
}
// ---------------------------------------------------------------- splat textures
class Grid {
  constructor(t, N) { this.N = N; this.px = t.size / (N - 2); this.x0 = t.x0 - .5 * this.px; this.z0 = t.z0 - .5 * this.px; this.D = new Float32Array(N * N); this.S = new Float32Array(N * N); this.X = new Float32Array(N * N); this.Z = new Float32Array(N * N); this.st = new Int32Array(N * N); this.k = 0; this.list = new Int32Array(N * N); }
  /** fn(texel, distance, s, awayX, awayZ) for every texel within r of the line P (x,y,z triples), with s = distance along it. */
  line(P, n, r, fn, skip) {
    const { N, px, x0, z0, D, S, X, Z, st, list } = this, stamp = ++this.k; let c = 0, s0 = 0; const r2 = r * r;
    for (let k = 0; k + 1 < n; k++) {
      const i = k * 3, ax = P[i], az = P[i + 2], dx = P[i + 3] - ax, dz = P[i + 5] - az, l2 = dx * dx + dz * dz || 1e-9, l = Math.sqrt(l2), s1 = s0; s0 += l; if (skip && skip(k)) continue;
      const u0 = Math.max(0, Math.ceil((Math.min(ax, ax + dx) - r - x0) / px)), u1 = Math.min(N - 1, Math.floor((Math.max(ax, ax + dx) + r - x0) / px)), v0 = Math.max(0, Math.ceil((Math.min(az, az + dz) - r - z0) / px)), v1 = Math.min(N - 1, Math.floor((Math.max(az, az + dz) + r - z0) / px));
      for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) {
        const x = x0 + u * px - ax, z = z0 + v * px - az; let f = (x * dx + z * dz) / l2; f = f < 0 ? 0 : f > 1 ? 1 : f; const ex = x - dx * f, ez = z - dz * f, d = ex * ex + ez * ez; if (d > r2) continue; const q = v * N + u;
        if (st[q] !== stamp) { st[q] = stamp; list[c++] = q; } else if (d >= D[q]) continue; D[q] = d; S[q] = s1 + l * f; X[q] = ex; Z[q] = ez;
      }
    }
    for (let i = 0; i < c; i++) { const q = list[i], d = Math.sqrt(D[q]), g = d > 1e-4 ? 1 / d : 0; fn(q, d, S[q], X[q] * g, Z[q] * g); }
  }
}
const segAt = (e, s) => { const D = e.D; let k = 0, h = e.n - 2; while (k < h) { const m = (k + h + 1) >> 1; D[m] <= s ? k = m : h = m - 1; } return k; };
/** Rounded corner where two roads meet: distance to both joined with a fillet of radius r. */
const round = (a, b, r) => { const u = Math.max(0, r - a), v = Math.max(0, r - b); return Math.max(r, Math.min(a, b)) - Math.sqrt(u * u + v * v); };
const SLABS = new Set(['saraswati']); // courts paved with the same slabs as the street in front, others get blocks
export const isDirt = e => e.surf >= 2, isPaved = e => !isDirt(e) && (e.surf === 1 || e.cls === 5 || e.cls === 7 || e.cls >= 9 && e.cls !== 12);
function splat(t, W, out) {
  const N = 256, G = new Grid(t, N), n2 = N * N, A = new Uint8Array(n2 * 4), C = new Uint8Array(n2 * 4), F = v => new Float32Array(n2).fill(v), px = G.px, FAR = 9, R = 3.2 + px;
  const road = F(FAR), pave = F(FAR), walk = F(FAR), mid = F(FAR), rx = F(0), rz = F(0), dashR = F(0), dashP = F(1), kind = F(0), wat = F(FAR), ao = F(0);
  const E = W.edgesIn(t.x0 - R - 6, t.z0 - R - 6, t.x1 + R + 6, t.z1 + R + 6), wave = (e, s) => { const p = period(e); return Math.abs((s / p % 1) * 2 - 1); };
  const period = e => e.len / Math.max(1, Math.round(e.len / 8)), whole = (e, st) => { const p = period(e), f = st / p % 1, left = f > .75 ? 1.25 - f : f < .25 ? .25 - f : 0; return left * p < 2 ? st + left * p : st; }; // no stubs: a dash cut to under two metres is left out
  const asphalt = f => !isDirt(f) && !isPaved(f) && f.cls !== 8, soft = (n, go) => { const l = W.nodeEdges[n].filter(asphalt); return l.length > 1 ? Math.max(...l.map(f => f.w / 2)) + .4 : go && asphalt(go) ? 0 : -1e3; };
  // no road on the ground under a bridge deck; the furthest tiles leave the small bridges out, so there only the high part is skipped
  const lift = e => e.flags & FLAG.bridge ? k => { const p = e.P, i = k * 3, a = p[i + 1] - W.heightAt(p[i], p[i + 2]), b = p[i + 4] - W.heightAt(p[i + 3], p[i + 5]); return t.lod < 2 ? Math.max(a, b) > .38 : Math.min(a, b) > .6; } : null;
  for (const e of E) if (!isDirt(e) && !isPaved(e)) {
    const h = e.w / 2, mk = e.flags & FLAG.marked, ja = mk ? paintStop(W, e, e.a) : 0, jb = mk ? paintStop(W, e, e.b) : 0, big = e.w >= 4, sg = mk ? facing(W, e) : 1, one = e.flags & FLAG.oneway, ca = mk && whole(e, ja), cb = mk && whole(e, jb);
    const c = conts(W, e), cut = [c.a && isPaved(c.a) && leave(e, e.a), c.b && isPaved(c.b) && leave(e, e.b)]; // where block paving takes over the asphalt ends in a straight line
    G.line(e.P, e.n, h + R, (q, d, s, x, z) => {
      let b = d - h; const a = road[q]; for (const k of [0, 1]) if (cut[k]) { const w = k ? e.len - s : s; if (w < 3) b = Math.max(b, w > .001 ? -w : -d * (x * cut[k][0] + z * cut[k][1])); } let f = Math.min(a, b); if (a < 2.5 && b < 2.5) { const c = rx[q] * x + rz[q] * z; if (c < .75) f = Math.min(f, f + (round(a, b, big ? 2.4 : 1.2) - f) * Math.min(1, (.75 - c) * 2)); }
      if (b < a) { rx[q] = x; rz[q] = z; } road[q] = f;
      if (mk && d < Math.abs(mid[q])) { const i = Math.min(e.n - 2, segAt(e, s)) * 3, P = e.P; mid[q] = (P[i + 3] - P[i]) * z - (P[i + 5] - P[i + 2]) * x > 0 ? d * sg : -d * sg; dashR[q] = s < ja || e.len - s < jb || d - h > -.05 && !t.lod ? 0 : one || s < ca || e.len - s < cb ? .4 : .4 + .2 * wave(e, s); }
      if (e.flags & FLAG.sidewalk) walk[q] = Math.min(walk[q], b - WALK);
    }, lift(e));
  }
  for (const e of E) if (isPaved(e)) {
    const h = e.w / 2, ty = W.roadName(e) === 'Jalan Kajeng' && e.surf !== 1 ? .5 : e.surf === 1 ? 1 : 0, main = e.surf === 1 && e.cls <= 4, go = conts(W, e), sa = main && soft(e.a, go.a), sb = main && e.len - soft(e.b, go.b); // a street of blocks runs through: side lanes of asphalt stop at its edge
    G.line(e.P, e.n, h + R, (q, d, s, x, z) => { const b = d - h; if (main && s > sa + .02 && s < sb - .02) road[q] = Math.max(road[q], Math.min(-b, s - sa, sb - s)); const a = road[q]; if (b < pave[q]) { pave[q] = b; dashP[q] = wave(e, s); kind[q] = ty; } if (a < 1.2 && b < 1.2 && rx[q] * x + rz[q] * z < .7 && e.cls < 9) pave[q] = Math.min(pave[q], round(a, b, 1.1)); if (e.flags & FLAG.sidewalk) walk[q] = Math.min(walk[q], b - WALK); }, lift(e));
  }
  for (const w of W.waters) if (w.kind === 'river' || w.kind === 'stream') { const p = w.P; let near = false; for (let k = 0; k < w.n && !near; k += 3) near = p[k * 3] > t.x0 - 30 && p[k * 3] < t.x1 + 30 && p[k * 3 + 2] > t.z0 - 30 && p[k * 3 + 2] < t.z1 + 30; if (near) { const D = [0]; for (let k = 1; k < w.n; k++) D.push(D[k - 1] + Math.hypot(p[k * 3] - p[k * 3 - 3], p[k * 3 + 2] - p[k * 3 - 1])); const e = { D, n: w.n }; G.line(p, w.n, w.w / 2 + 2.4 + R, (q, d, s) => { const k = segAt(e, s), f = (s - D[k]) / (D[k + 1] - D[k] || 1), y = p[k * 3 + 1] + (p[k * 3 + 4] - p[k * 3 + 1]) * f, g = W.heightAt(G.x0 + (q % N) * px, G.z0 + ((q / N) | 0) * px); wat[q] = Math.min(wat[q], Math.max(d - w.w / 2 - 2.4, (g - y - .1) * 1.6)); }); } }
  // paved courts of temples and landmarks
  for (const s of W.sites) { if (s.level === false || Math.abs(s.x - t.x0 - t.size / 2) > t.size / 2 + 80 || Math.abs(s.z - t.z0 - t.size / 2) > t.size / 2 + 80) continue; const c = Math.cos(s.rot), n = Math.sin(s.rot), r = (s.w + s.d) / 2; for (let v = Math.max(0, Math.floor((s.z - r - G.z0) / px)); v < Math.min(N, (s.z + r - G.z0) / px); v++) for (let u = Math.max(0, Math.floor((s.x - r - G.x0) / px)); u < Math.min(N, (s.x + r - G.x0) / px); u++) { const x = G.x0 + u * px - s.x, z = G.z0 + v * px - s.z, d = Math.max(Math.abs(x * c - z * n) - s.w / 2, Math.abs(x * n + z * c) - s.d / 2), q = v * N + u; if (d < pave[q]) { pave[q] = d; kind[q] = SLABS.has(s.id) ? .75 : 1; dashP[q] = 1; } } }
  // darker, dirtier ground along the foot of buildings
  if (t.lod < 2) { const ids = new Set(); for (const v of W._cells(W.gB, t.x0 - 2, t.z0 - 2, t.x1 + 2, t.z1 + 2)) for (const i of v) ids.add(i); const P = []; for (const i of ids) { const a = W.bOff[i], b = W.bOff[i + 1]; for (let k = a, j = b - 1; k < b; j = k++) { P[0] = W.bXZ[j * 2] / 10; P[2] = W.bXZ[j * 2 + 1] / 10; P[3] = W.bXZ[k * 2] / 10; P[5] = W.bXZ[k * 2 + 1] / 10; G.line(P, 2, 1.5, (q, d) => { ao[q] = Math.max(ao[q], 1 - d / 1.5); }); } } }
  for (let q = 0; q < n2; q++) { const i = q * 4, r = road[q] < .3 || road[q] < pave[q] + .3; A[i] = enc(road[q]); A[i + 1] = enc(pave[q]); A[i + 2] = enc(walk[q]); A[i + 3] = byte(mid[q] / 8 + .5); C[i] = byte(r ? dashR[q] : dashP[q]); C[i + 1] = byte(kind[q]); C[i + 2] = enc(wat[q]); C[i + 3] = byte(ao[q]); }
  // land classes change every 4 m; blend between the map points and let the shader fray the borders
  const M = t.lod === 2 ? 256 : 128, H = new Grid(t, M), B = new Uint8Array(M * M * 4), dirt = new Float32Array(M * M).fill(FAR), qx = H.px, L = LAND;
  for (const e of E) if (isDirt(e)) { const h = e.w / 2; H.line(e.P, e.n, h + 3.2 + qx, (q, d) => { dirt[q] = Math.min(dirt[q], d - h); }, lift(e)); }
  const P = new Float32Array(16), J = new Float32Array(16), S = new Float32Array(16); P[L.paddy] = 1; J[L.jungle] = J[L.sanctuary] = J[L.water] = 1; J[L.garden] = .22; S[L.grass] = S[L.ridge] = S[L.pitch] = S[L.cemetery] = 1; S[L.garden] = .72;
  const i0 = Math.round((t.x0 - W.x0) / W.cell) - 1, j0 = Math.round((t.z0 - W.z0) / W.cell) - 1, w = t.size / W.cell + 4, K = [F2(w), F2(w), F2(w)], cl = (i, j) => W.land[Math.max(0, Math.min(W.nz - 1, j)) * W.nx + Math.max(0, Math.min(W.nx - 1, i))];
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { let a = 0, b = 0, c = 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const l = cl(i0 + i + x, j0 + j + y), k = (x ? 1 : 2) * (y ? 1 : 2) / 16; a += P[l] * k; b += J[l] * k; c += S[l] * k; } const q = j * w + i; K[0][q] = a; K[1][q] = b; K[2][q] = c; }
  for (let v = 0; v < M; v++) for (let u = 0; u < M; u++) {
    const x = (H.x0 + u * qx - W.x0) / W.cell - i0, z = (H.z0 + v * qx - W.z0) / W.cell - j0, i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, a = j * w + i, o = (v * M + u) * 4;
    for (let c = 0; c < 3; c++) { const k = K[c]; B[o + c] = byte((k[a] * (1 - f) + k[a + 1] * f) * (1 - g) + (k[a + w] * (1 - f) + k[a + w + 1] * f) * g); } B[o + 3] = enc(dirt[v * M + u]);
  }
  out.tex.groundA = { data: A, w: N, h: N }; out.tex.groundC = { data: C, w: N, h: N }; out.tex.groundB = { data: B, w: M, h: M };
}
