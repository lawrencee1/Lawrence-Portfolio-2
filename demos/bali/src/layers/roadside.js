// Everything along the edge of a road that belongs to the ground: raised pavements, covered drains, stairs, zebra crossings and culverts.
// Meshes used: 'pavement' (uv = metres across, metres along; aux.x = what it is, see KIND) and 'concrete' (aux.x moss, aux.y wood, aux.z metal).
import { FLAG, ROAD, LAND, hash2, rng } from '../world.js';
export const WALK = 1.5, RISE = .15;                    // width and height of a full pavement
export const KIND = { slab: 0, kerb: 51, asphalt: 102, grate: 153, lid: 204, zebra: 255 };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// ---------------------------------------------------------------- how roads join
const memo = new WeakMap();
export const leave = (e, node) => { const P = e.P, n = e.n, a = node === e.a, i = a ? 0 : (n - 1) * 3, j = a ? 3 : (n - 2) * 3, x = P[j] - P[i], z = P[j + 2] - P[i + 2], l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
/** For edge e: the edges that simply carry on at each end (a, b), a set of both, and a smooth sideways direction for every point. */
export function conts(W, e) {
  let c = memo.get(e); if (c) return c; const pick = node => { const d = leave(e, node), o = W.nodeEdges[node].filter(f => f !== e && f.cls < 9); let best = null, bd = o.length === 1 ? .3 : -.8; for (const f of o) { const g = leave(f, node), q = d[0] * g[0] + d[1] * g[1]; if (q < bd) { bd = q; best = f; } } return best; };
  const a = pick(e.a), b = pick(e.b), n = e.n, P = e.P, T = new Float32Array(n * 2);
  for (let k = 0; k + 1 < n; k++) { const x = P[k * 3 + 3] - P[k * 3], z = P[k * 3 + 5] - P[k * 3 + 2], l = Math.hypot(x, z) || 1; T[k * 2] += x / l; T[k * 2 + 1] += z / l; T[k * 2 + 2] += x / l; T[k * 2 + 3] += z / l; }
  if (a) { const d = leave(a, e.a), q = leave(e, e.a); T[0] = q[0] - d[0]; T[1] = q[1] - d[1]; } if (b) { const d = leave(b, e.b), q = leave(e, e.b); T[n * 2 - 2] = d[0] - q[0]; T[n * 2 - 1] = d[1] - q[1]; }
  for (let k = 0; k < n; k++) { const l = Math.hypot(T[k * 2], T[k * 2 + 1]) || 1; T[k * 2] /= l; T[k * 2 + 1] /= l; }
  memo.set(e, c = { a, b, set: new Set([a, b].filter(Boolean)), T }); return c;
}
/** +1 or -1 per marked road, so that "left" and "right" stay the same where one mapped piece follows another drawn the other way round. */
let turn; export function facing(W, e) { if (!turn) { turn = new Map(); for (const r of W.edges) { if (!(r.flags & FLAG.marked) || turn.has(r.id)) continue; turn.set(r.id, 1); const q = [r]; while (q.length) { const f = q.pop(), c = conts(W, f), s = turn.get(f.id); for (const [g, node] of [[c.a, f.a], [c.b, f.b]]) if (g && !turn.has(g.id)) { turn.set(g.id, (node === f.b ? g.a : g.b) === node ? s : -s); q.push(g); } } } } return turn.get(e.id) || 1; }
/** How far road paint stops short of a node because other roads join there; 0 = it runs through. */
export function isJunction(W, e, node) { const c = conts(W, e), go = node === e.a ? c.a : c.b; let r = 0; for (const f of W.nodeEdges[node]) if (f !== e && f !== go && f.surf < 2 && (f.cls <= 4 || f.cls === 12 || f.cls === 6 && f.w >= 4)) r = Math.max(r, f.w / 2 + 3); return r; }
/** Where lane paint ends before a node: ahead of the rounded corners of every street that joins, and ahead of the end of the asphalt. 0 = it runs through. */
export function paintStop(W, e, node) {
  const c = conts(W, e), go = node === e.a ? c.a : c.b, d = leave(e, node); let r = go && go.flags & FLAG.marked && !go.surf ? 0 : 1;
  for (const f of W.nodeEdges[node]) { if (f === e || f === go || f.surf > 1 || !(f.cls <= 4 || f.cls === 12 || f.cls === 6 && f.w >= 4)) continue; const g = leave(f, node), q = clamp(d[0] * g[0] + d[1] * g[1], -.97, .97), a = Math.acos(q); r = Math.max(r, f.w / 2 + 1, Math.min(14, (f.w / 2 + e.w / 2 * q) / Math.sin(a) + 2.4 / Math.tan(a / 2) + .3)); }
  return r;
}
/** Point beside the road: s metres along, off metres outside its edge. side +1 = right of travel a to b. */
export function beside(W, e, s, side, off) { const D = e.D, P = e.P, T = conts(W, e).T; let k = 0, h = e.n - 2; while (k < h) { const m = (k + h + 1) >> 1; D[m] <= s ? k = m : h = m - 1; } const t = clamp((s - D[k]) / (D[k + 1] - D[k] || 1e-6), 0, 1), i = k * 3, tx = T[k * 2] + (T[k * 2 + 2] - T[k * 2]) * t, tz = T[k * 2 + 1] + (T[k * 2 + 3] - T[k * 2 + 1]) * t, l = Math.hypot(tx, tz) || 1, o = (e.w / 2 + off) * side / l; return [P[i] + (P[i + 3] - P[i]) * t - tz * o, P[i + 2] + (P[i + 5] - P[i + 2]) * t + tx * o]; }
const crossed = (W, e, x, z, max, small) => { const c = conts(W, e).set; return W.nearestRoad(x, z, max, { skip: f => f === e || c.has(f) || f.cls > (small ? 12 : 8) && f.cls !== 12 }); };
const fillet = (d, r) => d >= r ? 0 : r - Math.sqrt(r * r - (r - d) * (r - d));
// ---------------------------------------------------------------- pavements
/** Room for a pavement at s; 9 = none at all, or past the end of the road. */
const room = (W, e, side, s) => { if (s >= 0 && s <= e.len) for (const w of [WALK, 1.3, 1.1, .92, .76]) { const p = beside(W, e, s, side, w); if (W.buildingAt(p[0], p[1], .06) < 0 && !W.siteAt(p[0], p[1], .05)) return w; } return 9; };
/** The pavement at one point of a road side: null, or { a, b, h }: it lies a..b metres outside the road edge and stands h high. It narrows and widens over about two metres. */
function walkRow(W, e, side, s, wide = q => room(W, e, side, q)) {
  let b = room(W, e, side, s); if (b > WALK) return null; b = Math.min(b, wide(s - 1), wide(s + 1), wide(s - 2) + .3, wide(s + 2) + .3);
  const p = beside(W, e, s, side, .1), q = beside(W, e, s, side, b), r1 = crossed(W, e, p[0], p[1], 3), r2 = crossed(W, e, q[0], q[1], 3); let a = 0, h = RISE;
  for (const r of [r1, r2]) if (r) { if (r.edge < .04) return null; const R = Math.min(e.w, r.e.w) >= 4 ? 2.4 : 1.1; a = Math.max(a, fillet(r.edge, R)); if (r.e.cls > 4) h = Math.min(h, .03 + RISE * clamp(r.edge / 1.1, 0, .8)); if (r.e.flags & FLAG.sidewalk && r.e.id < e.id && r.edge < WALK) return null; }
  return b - a < .22 ? null : { a, b, h };
}
/** Height of the pavement above the ground at a point (0 when there is none). For the rider and for street furniture. */
export function pavementAt(W, x, z) { const r = W.nearestRoad(x, z, WALK, { skip: e => !(e.flags & FLAG.sidewalk) || e.flags & FLAG.bridge || e.cls > 8 }); if (!r || r.edge < 0) return 0; const q = walkRow(W, r.e, r.side, r.s); return q && r.edge >= q.a && r.edge <= q.b ? q.h : 0; }
const inside = (t, x, z) => x >= t.x0 && x < t.x1 && z >= t.z0 && z < t.z1;
/** Runs of rows along one side of an edge. row(s) gives an object or null; ends are found to the centimetre. Only pieces whose middle lies on the tile are passed on. */
function runs(t, W, e, side, step, row, emit) {
  const n = Math.max(1, Math.round(e.len / step)), d = e.len / n, R = []; const need = k => { const p = beside(W, e, clamp((k + .5) * d, 0, e.len), side, 0); return inside(t, p[0], p[1]); };
  const get = k => k < 0 || k > n ? null : R[k] !== undefined ? R[k] : R[k] = row(k * d);
  for (let k = 0; k < n; k++) {
    if (!need(k)) continue; let A = get(k), B = get(k + 1); if (!A && !B) continue; let sa = k * d, sb = sa + d, endA = !A || k === 0 && !conts(W, e).a, endB = !B || k === n - 1 && !conts(W, e).b;
    if (!A || !B) { let good = A ? sa : sb, bad = A ? sb : sa, g = A || B; for (let i = 0; i < 6; i++) { const m = (good + bad) / 2, r = row(m); if (r) { good = m; g = r; } else bad = m; } if (A) { B = g; sb = good; } else { A = g; sa = good; } if (sb - sa < .05) continue; }
    emit(A, sa, B, sb, endA, endB);
  }
}
/** Quad between two rows, facing up whichever side of the road it is on. */
const flat = (m, side, a, b, c, d, col, ua, ub, sa, sb, uc = ub, ud = ua) => side > 0 ? m.quad(a, b, c, d, col, [[ua, sa], [ub, sa], [uc, sb], [ud, sb]]) : m.quad(b, a, d, c, col, [[ub, sa], [ua, sa], [ud, sb], [uc, sb]]);
export function sidewalks(t, W, out) {
  const m = out.mesh('pavement').at(), G = (p, h) => [p[0], W.heightAt(p[0], p[1]) + h, p[1]];
  for (const e of W.edgesIn(t.x0 - 6, t.z0 - 6, t.x1 + 6, t.z1 + 6)) {
    if (!(e.flags & FLAG.sidewalk) || e.flags & FLAG.bridge || e.cls > 8) continue; const c = conts(W, e), ja = W.nodeEdges[e.a].length > 2 ? 0 : -99, jb = W.nodeEdges[e.b].length > 2 ? e.len : 1e4, name = W.roadName(e), main = e.cls <= 3, tact = main && /Raya|Monkey|Hanoman/.test(name), style = hash2(e.name * 3.7 + 1, 5), tone = [0xffffff, 0xf0e8dc, 0xe6e6e2, 0xf6e6da][(style * 4) | 0];
    for (const side of [-1, 1]) {
      const known = new Map(), wide = s => { const k = Math.round(s * 8); let v = known.get(k); if (v === undefined) known.set(k, v = room(W, e, side, s)); return v; }, row = s => walkRow(W, e, side, s, wide);
      runs(t, W, e, side, 1, row, (A, sa, B, sb, endA, endB) => {
        const at = (s, o, h) => G(beside(W, e, s, side, o), h), K = .14, k1 = Math.min(K, (A.b - A.a) / 2), k2 = Math.min(K, (B.b - B.a) / 2), near = Math.min(sa - ja, jb - sb) < 11 || style > .72, rnd = (hash2(sa + e.id, side) * 255) | 0;
        m.setAux(KIND.kerb, near ? 255 : 0, 0, rnd); const a0 = at(sa, A.a, -.12), b0 = at(sb, B.a, -.12), a1 = at(sa, A.a, A.h), b1 = at(sb, B.a, B.h), a2 = at(sa, A.a + k1, A.h), b2 = at(sb, B.a + k2, B.h), a3 = at(sa, A.b, A.h + .005), b3 = at(sb, B.b, B.h + .005), a4 = at(sa, A.b, -.35), b4 = at(sb, B.b, -.35);
        flat(m, side, a0, a1, b1, b0, 0xffffff, -RISE, 0, sa, sb); flat(m, side, a1, a2, b2, b1, 0xffffff, 0, K, sa, sb);
        m.setAux(KIND.slab, 0, tact && A.b > 1.2 && B.b > 1.2 ? 255 : 0, rnd); flat(m, side, a2, a3, b3, b2, tone, A.a + k1, A.b, sa, sb, B.b, B.a + k2); m.setAux(KIND.kerb, 0, 0, rnd); flat(m, side, a3, a4, b4, b3, 0xe8e2d6, A.b, A.b + .4, sa, sb);
        for (const [on, r, s, q] of [[endA, A, sa, 1], [endB, B, sb, -1]]) if (on) { const p = at(s, r.a, -.3), u = at(s, r.b, -.3), v = at(s, r.b, r.h), w = at(s, r.a, r.h); if (q * side < 0) m.quad(u, p, w, v, 0xffffff, [[r.b, s], [r.a, s], [r.a, s + .3], [r.b, s + .3]]); else m.quad(p, u, v, w, 0xffffff, [[r.a, s], [r.b, s], [r.b, s + .3], [r.a, s + .3]]); }
        // a drain grate near the kerb now and then
        if (Math.floor(sa / 7) !== Math.floor(sb / 7) && !A.a && !B.a && A.h > .14 && B.h > .14 && sb - sa > .9) { m.setAux(KIND.grate, 0, 0, rnd); const s0 = (sa + sb) / 2 - .3, s1 = s0 + .6; flat(m, side, at(s0, .2, RISE + .014), at(s0, .62, RISE + .014), at(s1, .62, RISE + .014), at(s1, .2, RISE + .014), 0xffffff, 0, .42, 0, .6); }
      });
    }
  }
  m.setAux();
}
// ---------------------------------------------------------------- got: the concrete drains with loose lids along streets without a pavement
export function drains(t, W, out) {
  const m = out.mesh('pavement').at(), IN = .08, WD = .5, H = .045;
  for (const e of W.edgesIn(t.x0 - 6, t.z0 - 6, t.x1 + 6, t.z1 + 6)) {
    if (e.flags & (FLAG.sidewalk | FLAG.bridge | FLAG.tunnel) || e.surf > 1 || e.cls > 6 && e.cls !== 12 || e.w < 2 || e.len < 6) continue; const pick = hash2(e.name < 0 ? e.id : e.name * 7.3, 3);
    for (const side of [-1, 1]) {
      if (e.cls > 4 && (pick < .5 ? 1 : -1) !== side) continue;
      const row = s => { const p = beside(W, e, s, side, IN - .05), q = beside(W, e, s, side, IN + WD + .05), l = W.landAt(q[0], q[1]); if (l !== LAND.yard && l !== LAND.garden || W.buildingAt(q[0], q[1], .03) >= 0 || W.siteAt(q[0], q[1], .1)) return null; const r = crossed(W, e, p[0], p[1], .5, true), r2 = crossed(W, e, q[0], q[1], .5, true); return r && r.edge < .1 || r2 && r2.edge < .1 ? null : 1; };
      runs(t, W, e, side, 2, row, (A, sa, B, sb, endA, endB) => {
        const at = (s, o, h) => { const p = beside(W, e, s, side, o); return [p[0], W.heightAt(p[0], p[1]) + h, p[1]]; }, rnd = (hash2(sa + e.id, side) * 255) | 0, a = at(sa, IN, -.1), b = at(sb, IN, -.1), a1 = at(sa, IN, H), b1 = at(sb, IN, H), a2 = at(sa, IN + WD, H), b2 = at(sb, IN + WD, H), a3 = at(sa, IN + WD, -.2), b3 = at(sb, IN + WD, -.2);
        m.setAux(KIND.lid, 0, 0, rnd); flat(m, side, a1, a2, b2, b1, 0xffffff, 0, WD, sa, sb); m.setAux(KIND.kerb, 0, 0, rnd); flat(m, side, a, a1, b1, b, 0xffffff, 0, .15, sa, sb); flat(m, side, a2, a3, b3, b2, 0xffffff, 0, .2, sa, sb);
        if (endA) side < 0 ? m.quad(at(sa, IN + WD, -.1), a, a1, a2, 0xffffff) : m.quad(a, at(sa, IN + WD, -.1), a2, a1, 0xffffff); if (endB) side < 0 ? m.quad(b, at(sb, IN + WD, -.1), b2, b1, 0xffffff) : m.quad(at(sb, IN + WD, -.1), b, b1, b2, 0xffffff);
      });
    }
  }
  m.setAux();
}
// ---------------------------------------------------------------- stairs
/** Highest ground under a tread. The ground is flat triangles, so the top is on the outline or at a map point inside it. */
function highest(W, e, s0, s1, h) {
  let y = -1e9; const at = (s, o) => { const p = beside(W, e, s, 1, o - h); y = Math.max(y, W.heightAt(p[0], p[1])); return p; }, n = Math.ceil((s1 - s0) / .12), k = Math.ceil(h * 2 / .12);
  for (let i = 0; i <= n; i++) for (const o of [-h, h]) at(s0 + (s1 - s0) * i / n, o); for (let i = 0; i <= k; i++) { at(s0, h * 2 * i / k - h); at(s1, h * 2 * i / k - h); }
  const c = W.cell, m = beside(W, e, (s0 + s1) / 2, 1, -h), gx = W.x0 + Math.round((m[0] - W.x0) / c) * c, gz = W.z0 + Math.round((m[1] - W.z0) / c) * c; if (Math.hypot(gx - m[0], gz - m[1]) < Math.hypot(h, (s1 - s0) / 2)) y = Math.max(y, W.heightAt(gx, gz)); return y;
}
export function steps(t, W, out) {
  const m = out.mesh('concrete').at();
  for (const e of W.edgesIn(t.x0 - 4, t.z0 - 4, t.x1 + 4, t.z1 + 4)) {
    if (e.cls !== ROAD.steps || e.flags & FLAG.bridge || e.len < 1) continue; const h = e.w / 2, c = [0xa39c8e, 0x98958c, 0x8f8576][(hash2(e.id, 1) * 3) | 0], hts = s => { let y = -1e9, lo = 1e9; for (const o of [-h, 0, h]) { const p = beside(W, e, s, 1, o - h), g = W.heightAt(p[0], p[1]); y = Math.max(y, g); lo = Math.min(lo, g); } return [y, lo]; };
    let s = 0; while (s < e.len - .05) {
      const g0 = hts(s)[0], ahead = Math.abs(hts(Math.min(e.len, s + 1))[0] - g0) / Math.min(1, e.len - s || 1), run = clamp(ahead > .06 ? .165 / ahead : 1.1, .27, t.lod ? 2.2 : 1.1) * (t.lod ? 2 : 1), s1 = Math.min(e.len, s + run), mid = beside(W, e, (s + s1) / 2, 1, -h);
      if (inside(t, mid[0], mid[1]) && W.roadDist(mid[0], mid[1], 2, { maxCls: 8 }) > .15 + (s1 - s) / 2) {
        const A = hts(s), B = hts(s1), y = highest(W, e, s, s1, h) + .025, lo = Math.min(A[1], B[1]) - .12, p = (q, o, y) => { const v = beside(W, e, q, 1, o - h); return [v[0], y, v[1]]; }, f = .96 + .08 * hash2(s, e.id), a = p(s, -h, y), b = p(s, h, y), d = p(s1, h, y), g = p(s1, -h, y); m.setAux(70 + 90 * hash2(e.id, s), 0, 0, f * 200);
        m.quad(a, b, d, g, c, [[-h, s], [h, s], [h, s1], [-h, s1]]); const a0 = p(s, -h, lo), b0 = p(s, h, lo), d0 = p(s1, h, lo), g0_ = p(s1, -h, lo), n = 0x857f72; m.quad(a0, b0, b, a, n); m.quad(d0, g0_, g, d, n); m.quad(b0, d0, d, b, n); m.quad(g0_, a0, a, g, n);
      } s = s1;
    }
  }
  m.setAux();
}
// ---------------------------------------------------------------- zebra crossings at the mapped spots
export function crossings(t, W, out) {
  const m = out.mesh('pavement').at(), done = [];
  for (const [k, x, z] of W.points) {
    if (k !== 'crossing' || !inside(t, x, z) || done.some(p => Math.hypot(p[0] - x, p[1] - z) < 7)) continue; const r = W.nearestRoad(x, z, 6, { skip: e => !(e.flags & FLAG.marked) || e.surf || e.flags & FLAG.bridge }); if (!r) continue; done.push([x, z]);
    // step back from a junction so that the bars lie on one road only
    const e = r.e; let s = clamp(r.s, 2, e.len - 2); const ja = isJunction(W, e, e.a), jb = isJunction(W, e, e.b); if (ja && s < ja + 1.5) s = ja + 1.5; if (jb && s > e.len - jb - 1.5) s = e.len - jb - 1.5; if (s < 1.6 || s > e.len - 1.6) continue;
    m.setAux(KIND.zebra, 0, 0, 128); const n = Math.floor((e.w - .5) / .9), at = (s, o) => { const p = beside(W, e, s, 1, o - e.w / 2); return [p[0], W.heightAt(p[0], p[1]) + .016, p[1]]; };
    for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * .9; for (let q = 0; q < 3; q++) { const a = s - 1.4 + q * .93, b = a + .93; flat(m, 1, at(a, o - .24), at(a, o + .24), at(b, o + .24), at(b, o - .24), 0xffffff, 0, .48, a, b); } }
  }
  m.setAux();
}
// ---------------------------------------------------------------- culverts: streams that slip under a street without a mapped bridge
export function culverts(t, W, out) {
  const seen = new Set();
  for (const v of W._cells(W.gW, t.x0, t.z0, t.x1, t.z1)) for (const c of v) {
    if (seen.has(c)) continue; seen.add(c); const w = W.waters[(c / 4096) | 0], k = c % 4096, a = w.P, i = k * 3, ax = a[i], az = a[i + 2], bx = a[i + 3] - ax, bz = a[i + 5] - az; if (w.kind !== 'river' && w.kind !== 'stream') continue;
    for (const e of W.edgesIn(Math.min(ax, ax + bx) - 1, Math.min(az, az + bz) - 1, Math.max(ax, ax + bx) + 1, Math.max(az, az + bz) + 1)) for (let j = 0; j + 1 < e.n; j++) {
      const q = e.P, m = j * 3, cx = q[m], cz = q[m + 2], dx = q[m + 3] - cx, dz = q[m + 5] - cz, D = bx * dz - bz * dx; if (Math.abs(D) < 1e-6) continue; const f = ((cx - ax) * dz - (cz - az) * dx) / D, u = ((cx - ax) * bz - (cz - az) * bx) / D; if (f < 0 || f >= 1 || u < 0 || u >= 1) continue;
      const x = ax + bx * f, z = az + bz * f, wy = a[i + 1] + (a[i + 4] - a[i + 1]) * f; if (!inside(t, x, z)) continue; const gy = W.heightAt(x, z); if (gy < wy + .5) continue; culvert(t, W, out, e, e.D[j] + u * Math.sqrt(dx * dx + dz * dz), w, k, f, x, z);
    }
  }
}
function culvert(t, W, out, e, s, w, k, f, x, z) {
  const m = out.mesh('concrete').at(), len = Math.max(2.4, w.w / 2 + 1.6), off = e.flags & FLAG.sidewalk ? WALK + .12 : .22, motor = e.cls <= 6 || e.cls === 12, H = motor ? .82 : .5;
  const walls = []; // low parapets on both sides of the street; a path gets either two or none
  for (const side of [-1, 1]) {
    const s0 = Math.max(0, s - len), s1 = Math.min(e.len, s + len); if (s1 - s0 < 1.5) continue; const A = beside(W, e, s0, side, off), B = beside(W, e, s1, side, off), M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
    if (W.buildingAt(M[0], M[1], .3) >= 0 || W.siteAt(M[0], M[1], 1)) continue; const o = crossed(W, e, M[0], M[1], 1); if (o && o.edge < .4) continue; if ([0, .2, .4, .6, .8, 1].some(k => W.roadDist(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, 1) < .05)) continue; /* a straight wall across a bend */ walls.push([A, B, M]);
  }
  if (motor || walls.length > 1) for (const [A, B, M] of walls) {
    const L = Math.hypot(B[0] - A[0], B[1] - A[1]), rot = Math.atan2(B[0] - A[0], B[1] - A[1]) - Math.PI / 2, g = [A, B, M].map(q => W.heightAt(...q)), y = Math.min(...g), yh = Math.max(...g);
    m.at(M[0], 0, M[1], rot); m.setAux(110, 0, 0, 90); m.box(0, (y - .6 + yh + H) / 2, 0, L, yh + H - y + .6, .2, 0xbab4a6); m.setAux(60, 0, 0, 90); m.box(0, yh + H + .05, 0, L + .1, .1, .32, 0xd2ccbe);
    for (const q of [-1, 1]) { m.box(q * L / 2, (y - .6 + yh + H + .12) / 2, 0, .34, yh + H - y + .72, .34, 0xc9c3b5); for (let b = 0; b < 3; b++) m.box(q * L / 2, yh + .16 + b * .26, 0, .36, .13, .36, 0x26262a, 'bt'); } out.collide(M[0], M[1], L + .3, .34, rot, y - 1, yh + H + .1);
  }
  // head walls where the water goes in and comes out
  const P = w.P; for (const dir of [-1, 1]) {
    let i = dir > 0 ? k + 1 : k, px = x, pz = z, go = 0; for (let g = 0; g < 14 && i >= 0 && i < w.n; g++, i += dir) { const qx = P[i * 3], qz = P[i * 3 + 2], l = Math.hypot(qx - px, qz - pz), n = Math.ceil(l / .7); let hit = false; for (let j = 1; j <= n && !hit; j++) { const X = px + (qx - px) * j / n, Z = pz + (qz - pz) * j / n, wy = P[i * 3 + 1]; go += l / n; if (go > 26) break; if (W.heightAt(X, Z) < wy + .15 && go > e.w / 2 + .4) { hit = true; if (W.buildingAt(X, Z, 1.2) >= 0 || W.roadDist(X, Z, 1) < .3 || W.siteAt(X, Z, 3)) break; const dx = (qx - px) / l, dz = (qz - pz) / l, rot = Math.atan2(dx, dz), bx = X - dx * 1.6, bz = Z - dz * 1.6, top = Math.max(W.heightAt(bx, bz) + .25, wy + 1.3), wd = w.w + 2.4, r = .85; m.at(bx, 0, bz, rot); m.setAux(200, 0, 0, 60); m.box(0, (top + wy - 1.2) / 2, 0, wd, top - wy + 1.2, .5, 0x8c8779); m.setAux(120, 0, 0, 60); m.box(0, top + .07, .03, wd + .2, .16, .66, 0xa29c8d); m.setAux(0, 0, 255, 0); const y0 = wy - .5; for (let b = 0; b < 8; b++) { const a0 = Math.PI * b / 8, a1 = a0 + Math.PI / 8; m.tri([0, y0, .27], [Math.cos(a0) * r, wy + .2 + Math.sin(a0) * r * .9, .27], [Math.cos(a1) * r, wy + .2 + Math.sin(a1) * r * .9, .27], 0x0b0c0a); } m.quad([-r, y0, .268], [r, y0, .268], [r, wy + .2, .268], [-r, wy + .2, .268], 0x0b0c0a); } } if (hit || go > 26) break; px = qx; pz = qz; }
  }
  m.at(); m.setAux();
}
/** Lumpy boulder. detail 0 = 20 faces, 1 = 80. */
export function rock(m, x, y, z, r, seed, color, detail = 0) {
  m.at(x, y, z, hash2(x, z) * 6.28); const t = 1.618, R = rng(seed), sx = .8 + R() * .5, sy = .5 + R() * .35, sz = .8 + R() * .5, V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(v => v.map(c => c / 1.902)); let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  if (detail) { const M = new Map(), mid = (a, b) => { const k = a < b ? a * 99 + b : b * 99 + a; if (!M.has(k)) { const p = V[a].map((c, i) => c + V[b][i]), l = Math.hypot(...p); V.push(p.map(c => c / l)); M.set(k, V.length - 1); } return M.get(k); }, G = []; for (const [a, b, c] of F) { const d = mid(a, b), e = mid(b, c), f = mid(c, a); G.push([a, d, f], [b, e, d], [c, f, e], [d, e, f]); } F = G; }
  const Q = V.map((v, i) => { const q = .78 + .44 * hash2(seed * 1.7 + i * .37, i * 1.13); return [v[0] * q * r * sx, v[1] * q * r * sy, v[2] * q * r * sz]; }), id = Q.map((p, i) => { const l = Math.hypot(...V[i].map((c, a) => c / [sx, sy, sz][a])) || 1; return m.v(...p, V[i][0] / sx / l, V[i][1] / sy / l, V[i][2] / sz / l, p[0] + p[2] * .4, p[1] + p[2] * .3, color); });
  for (const [a, b, c] of F) m.face(id[a], id[b], id[c]);
}
export { clamp, inside };
