// A traveller on the road network: a short chain of road edges with a position that can be sampled ahead and behind, so corners come out round.
import { FLAG } from '../world.js';
const P0 = { x: 0, y: 0, z: 0, dx: 0, dz: 1, e: null };
export class Track {
  constructor(W, pick, lat) { this.W = W; this.pick = pick; this.lat = lat; this.E = []; this.D = []; this.i = 0; this.s = 0; }
  /** Start on edge e, dir +1 = from a to b, s metres after its start (in travel direction). */
  reset(e, dir, s) { this.E = [e]; this.D = [dir]; this.i = 0; this.s = s; this.extend(); return this; }
  get e() { return this.E[this.i]; } get dir() { return this.D[this.i]; }
  /** Node the traveller is heading for. */
  node(i = this.i) { return this.D[i] > 0 ? this.E[i].b : this.E[i].a; }
  /** Keep at least `far` metres of road planned ahead. */
  extend(far = 26) { let l = this.E[this.i].len - this.s; for (let k = this.i + 1; k < this.E.length; k++) l += this.E[k].len; let g = 0; while (l < far && g++ < 14) { const k = this.E.length - 1, n = this.pick(this.E[k], this.D[k], this.node(k)); if (!n) break; this.E.push(n.e); this.D.push(n.dir); l += n.e.len; } this.left = l; if (this.i > 3) { this.E.splice(0, this.i - 3); this.D.splice(0, this.i - 3); this.i = 3; } }
  /** Move on. Returns false when the road ends. */
  go(ds) { this.s += ds; while (this.s > this.E[this.i].len) { if (this.i + 1 >= this.E.length) { this.s = this.E[this.i].len; this.extend(); if (this.i + 1 >= this.E.length) return false; } this.s -= this.E[this.i].len; this.i++; } this.extend(); return true; }
  turnBack() { const e = this.e, d = this.dir, s = this.s; this.reset(e, -d, Math.max(0, e.len - s)); }
  /** Point ds metres ahead (negative = behind), moved sideways by lat(edge) metres to the right of travel. */
  at(ds, o = P0, extra = 0) {
    let i = this.i, s = this.s + ds; while (s > this.E[i].len && i + 1 < this.E.length) s -= this.E[i++].len; while (s < 0 && i > 0) s += this.E[--i].len;
    const e = this.E[i], d = this.D[i], D = e.D, P = e.P; let q = d > 0 ? s : e.len - s; q = q < 0 ? 0 : q > e.len ? e.len : q; let k = 0, h = e.n - 2; while (k < h) { const m = (k + h + 1) >> 1; D[m] <= q ? k = m : h = m - 1; }
    const l = D[k + 1] - D[k] || 1e-6, t = (q - D[k]) / l, j = k * 3, dx = (P[j + 3] - P[j]) / l * d, dz = (P[j + 5] - P[j + 2]) / l * d, a = this.lat ? this.lat(e, d) + extra : extra, over = ds >= 0 ? Math.max(0, s - e.len) : Math.min(0, s);
    o.x = P[j] + (P[j + 3] - P[j]) * t - dz * a + dx * over; o.z = P[j + 2] + (P[j + 5] - P[j + 2]) * t + dx * a + dz * over; o.dx = dx; o.dz = dz; o.e = e; o.y = e.flags & FLAG.bridge ? Math.max(P[j + 1] + (P[j + 4] - P[j + 1]) * t, this.W.heightAt(o.x, o.z)) : NaN; return o;
  }
}
/** Choose the next road: options at the node filtered by ok(e, dir), straight on and same name preferred. weight(e, dir) may change the odds. */
export function chooser(W, rnd, ok, weight, back = false) {
  const end = (e, node, o) => { const a = e.a === node, k = a ? 0 : (e.n - 2) * 3, P = e.P, x = P[k + 3] - P[k], z = P[k + 5] - P[k + 2], l = Math.hypot(x, z) || 1; o[0] = (a ? x : -x) / l; o[1] = (a ? z : -z) / l; }, u = [0, 0], v = [0, 0];
  return (e, dir, node) => { const L = W.nodeEdges[node]; let sum = 0; const C = []; end(e, node, u); for (const f of L) { if (f === e || f.a === f.b) continue; const d = f.a === node ? 1 : -1; if (!ok(f, d)) continue; end(f, node, v); const c = -(u[0] * v[0] + u[1] * v[1]); let w = (c > .85 ? 5 : c > .2 ? 2 : c > -.6 ? 1 : .15) * (f.name >= 0 && f.name === e.name ? 2.5 : 1) * weight(f, d); if (w <= 0) continue; sum += w; C.push(f, d, w); } if (!C.length) return back ? { e, dir: -dir } : null; let r = rnd() * sum; for (let i = 0; i < C.length; i += 3) if ((r -= C[i + 2]) <= 0) return { e: C[i], dir: C[i + 1] }; return { e: C[C.length - 3], dir: C[C.length - 2] }; };
}
/** Picks places on the roads within R metres of a point, more often where w(edge) = number per metre is high. Long roads are cut into pieces of at most 40 m. */
const MID = new Map(); // middle points of the pieces
export class RoadPool {
  constructor() { this.L = []; this.A = []; this.sum = 0; this.o = { e: null, s: 0 }; }
  fill(W, x, z, R, w) { this.L.length = this.A.length = 0; this.sum = 0; this.R = R; for (const e of W.edgesIn(x - R, z - R, x + R, z + R)) { const q = w(e); if (q <= 0) continue; let c = MID.get(e); if (!c) { const n = Math.ceil(e.len / 40), l = e.len / n; c = []; for (let i = 0; i < n; i++) { const m = W.along(e, (i + .5) * l); c.push(m.x, m.z); } MID.set(e, c); } const n = c.length / 2, l = e.len / n; for (let i = 0; i < n; i++) { if ((c[i * 2] - x) ** 2 + (c[i * 2 + 1] - z) ** 2 > R * R) continue; this.sum += q * l; this.L.push([e, i * l, l]); this.A.push(this.sum); } } return this.sum; }
  pick(rnd) { const r = rnd() * this.sum, { o } = this; let a = 0, b = this.A.length - 1; while (a < b) { const m = (a + b) >> 1; this.A[m] < r ? a = m + 1 : b = m; } const [e, s, l] = this.L[a]; o.e = e; o.s = s + rnd() * l; return o; }
}
