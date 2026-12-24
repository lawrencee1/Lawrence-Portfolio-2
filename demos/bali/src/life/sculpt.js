// Small modelling tool for everything that moves: people, scooters, cars, animals, kites.
// Shapes are pushed as triangles; geometry() smooths them by angle and packs them for the instanced shaders in rig.js.
// State that sticks to every new triangle (set with S.set({...})):
//   t = bone (which moving part, see rig.js)   w = [w1,w2] or (x,y,z) => [w1,w2]   m = switch: >0 shown only when that bit is on, <0 hidden when it is on
//   slot = colour slot (0 = the colour c itself, others are filled per instance)   c = 0xRRGGBB   k = shade factor   cr = crease angle in degrees
import * as THREE from 'three';
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, D2R = Math.PI / 180;
export class Sculpt {
  /** q = 1 full detail, 0 = far version. */
  constructor(q = 1) { this.q = q; this.F = []; this.st = { t: 0, w: null, m: 0, slot: 0, c: 0xffffff, k: 1, cr: 50 }; this.X = null; this.group = 0; }
  set(o) { this.st = { ...this.st, ...o }; return this; }
  /** Pick a number by detail. */
  n(hi, lo) { return this.q ? hi : lo; }
  /** Place what follows: rotate (x then y then z, radians) and move. S.at() resets. */
  at(x, y, z, rx = 0, ry = 0, rz = 0, s = 1) { if (x === undefined) { this.X = null; return this; } const e = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s)), v = new THREE.Vector3(); this.X = p => v.set(...p).applyMatrix4(e).toArray(); return this; }
  _begin() { this.g0 = this.F.length; this.group++; }
  /** Close a primitive: turn its faces outward (unless open) and place it. */
  _end(open) {
    const f = this.F, a = this.g0; if (!open) { const c = [0, 0, 0]; let n = 0, v = 0; for (let i = a; i < f.length; i++) for (const p of f[i].p) { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; n++; } c[0] /= n; c[1] /= n; c[2] /= n; for (let i = a; i < f.length; i++) { const [p, q, r] = f[i].p; v += dot(sub(p, c), cross(sub(q, c), sub(r, c))); } if (v < 0) for (let i = a; i < f.length; i++) { f[i].p.reverse(); f[i].u.reverse(); } }
    if (this.X) for (let i = a; i < f.length; i++) f[i].p = f[i].p.map(this.X); for (let i = a; i < f.length; i++) { const s = f[i].s; if (typeof s.w === 'function') f[i].w = f[i].p.map(p => s.w(...p)); } return this;
  }
  _tri(a, b, c, ua, ub, uc, s = this.st) { const n = cross(sub(b, a), sub(c, a)); if (Math.hypot(...n) < 1e-10) return; this.F.push({ p: [a, b, c], u: [ua, ub, uc], s, g: this.group }); }
  _quad(a, b, c, d, ua, ub, uc, ud, s) { this._tri(a, b, c, ua, ub, uc, s); this._tri(a, c, d, ua, uc, ud, s); }
  tri(a, b, c) { this._begin(); this._tri(a, b, c, [a[0], a[1]], [b[0], b[1]], [c[0], c[1]]); return this._end(true); }
  quad(a, b, c, d) { this._begin(); const l = Math.hypot(...sub(b, a)), h = Math.hypot(...sub(d, a)); this._quad(a, b, c, d, [0, 0], [l, 0], [l, h], [0, h]); return this._end(true); }
  /** Skin over rows of points. pick(i, j) may return other state for the cell between row i,i+1 and column j,j+1. caps: [start, end]. */
  loft(R, { pick, closed = true, caps = [false, false], open = false } = {}) {
    this._begin(); const n = R[0].length, U = R.map(r => { let d = 0; const u = [0]; for (let j = 1; j <= n; j++) { d += Math.hypot(...sub(r[j % n], r[j - 1])); u.push(d); } return u; }), V = [0]; for (let i = 1; i < R.length; i++) { let d = 0; for (let j = 0; j < n; j++) d += Math.hypot(...sub(R[i][j], R[i - 1][j])); V.push(V[i - 1] + d / n); }
    const um = U.reduce((a, b) => a[n] > b[n] ? a : b), uv = (i, j) => [um[j], V[i]];
    for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < (closed ? n : n - 1); j++) { const o = pick?.(i, j), s = o ? { ...this.st, ...o } : this.st; if (o === false) continue; const k = (j + 1) % n; this._quad(R[i][j], R[i][k], R[i + 1][k], R[i + 1][j], uv(i, j), uv(i, j + 1), uv(i + 1, j + 1), uv(i + 1, j), s); }
    for (const e of [0, 1]) if (caps[e]) { const r = R[e ? R.length - 1 : 0], c = [0, 0, 0]; for (const p of r) { c[0] += p[0] / n; c[1] += p[1] / n; c[2] += p[2] / n; } for (let j = 0; j < n; j++) { const a = r[j], b = r[(j + 1) % n], u = p => [p[0] - c[0], p[1] + p[2] - c[1] - c[2]]; const o = pick?.(e ? R.length - 1 : -1, j), s = o ? { ...this.st, ...o } : this.st; e ? this._tri(a, b, c, u(a), u(b), [0, 0], s) : this._tri(b, a, c, u(b), u(a), [0, 0], s); } }
    return this._end(open);
  }
  /** Limb or body: path of [x, y, z, rx, rz = rx]. rx is measured sideways (x), rz across. round = domed ends. */
  tube(P, seg = 8, { round = [1, 1], pick, a0 = 0 } = {}) {
    const N = P.length, T = P.map((p, i) => unit(sub(P[Math.min(N - 1, i + 1)], P[Math.max(0, i - 1)]))), rows = [];
    const ring = (c, t, rx, rz) => { const ref = Math.abs(t[0]) > .9 ? [0, 0, 1] : [1, 0, 0], d = dot(ref, t), S = unit([ref[0] - t[0] * d, ref[1] - t[1] * d, ref[2] - t[2] * d]), F = cross(S, t), r = []; for (let j = 0; j < seg; j++) { const a = a0 + j / seg * Math.PI * 2, x = Math.sin(a) * rx, z = Math.cos(a) * rz; r.push([c[0] + S[0] * x + F[0] * z, c[1] + S[1] * x + F[1] * z, c[2] + S[2] * x + F[2] * z]); } return r; };
    const off = (p, t, d) => [p[0] + t[0] * d, p[1] + t[1] * d, p[2] + t[2] * d], idx = [];
    P.forEach((p, i) => { const rx = p[3], rz = p[4] ?? rx, r = Math.min(rx, rz); if (!i && round[0]) { rows.push(ring(off(p, T[0], -r * .8 * round[0]), T[0], 0, 0)); idx.push(0); if (this.q) { rows.push(ring(off(p, T[0], -r * .5 * round[0]), T[0], rx * .72, rz * .72)); idx.push(0); } } rows.push(ring(p, T[i], rx, rz)); idx.push(i); if (i === N - 1 && round[1]) { if (this.q) { rows.push(ring(off(p, T[i], r * .5 * round[1]), T[i], rx * .72, rz * .72)); idx.push(i); } rows.push(ring(off(p, T[i], r * .8 * round[1]), T[i], 0, 0)); idx.push(i); } });
    return this.loft(rows, { caps: [!round[0], !round[1]], pick: pick && ((i, j) => pick(idx[Math.max(0, i)], j)) });
  }
  ball(x, y, z, rx, ry = rx, rz = rx, seg = 8, rows = 5, pick) { const R = []; for (let i = 0; i <= rows; i++) { const a = i / rows * Math.PI, r = i && i < rows ? Math.sin(a) : 0, h = -Math.cos(a), o = []; for (let j = 0; j < seg; j++) { const b = j / seg * Math.PI * 2; o.push([x + Math.sin(b) * r * rx, y + h * ry, z + Math.cos(b) * r * rz]); } R.push(o); } return this.loft(R, { pick }); }
  /** Box by centre and size; b = bevel. */
  box(x, y, z, w, h, d, b = 0) {
    const X = w / 2, Y = h / 2, Z = d / 2; if (!b) { const r = s => [[x - X, y + s * Y, z + Z], [x + X, y + s * Y, z + Z], [x + X, y + s * Y, z - Z], [x - X, y + s * Y, z - Z]]; return this.loft([r(-1), r(1)], { caps: [true, true] }); }
    const r = (yy, e) => [[X - b - e, Z - e], [X - e, Z - b - e], [X - e, -Z + b + e], [X - b - e, -Z + e], [-X + b + e, -Z + e], [-X + e, -Z + b + e], [-X + e, Z - b - e], [-X + b + e, Z - e]].map(([a, c]) => [x + a, y + yy, z + c]); return this.loft([r(-Y, b * .8), r(-Y + b, 0), r(Y - b, 0), r(Y, b * .8)], { caps: [true, true] });
  }
  /** Disc, wheel or can along an axis ('x','y','z'), centred, length h. */
  can(x, y, z, r, h, seg = 12, ax = 'y', r1 = r, pick) { const ring = (s, q) => { const o = []; for (let j = 0; j < seg; j++) { const a = j / seg * Math.PI * 2, c = Math.cos(a) * q, n = Math.sin(a) * q; o.push(ax === 'y' ? [x + n, y + s, z + c] : ax === 'x' ? [x + s, y + c, z + n] : [x + n, y + c, z + s]); } return o; }; return this.loft([ring(-h / 2, r), ring(h / 2, r1)], { caps: [true, true], pick }); }
  /** Profile [[r, y], ...] spun around a vertical axis. */
  lathe(x, z, P, seg = 10, pick) { return this.loft(P.map(([r, y]) => { const o = []; for (let j = 0; j < seg; j++) { const a = j / seg * Math.PI * 2; o.push([x + Math.sin(a) * (r < .002 ? 0 : r), y, z + Math.cos(a) * (r < .002 ? 0 : r)]); } return o; }), { pick }); }
  /** Thin stick between two points. */
  rod(a, b, r = .01, seg = 5) { return this.tube([[...a, r], [...b, r]], seg, { round: [0, 0] }); }
  get tris() { return this.F.length; }
  geometry() {
    const F = this.F, key = p => Math.round(p[0] * 4e3) + ',' + Math.round(p[1] * 4e3) + ',' + Math.round(p[2] * 4e3), at = new Map(); for (const f of F) { f.n = cross(sub(f.p[1], f.p[0]), sub(f.p[2], f.p[0])); f.e = unit(f.n); for (const p of f.p) { const k = f.g + ':' + key(p); let l = at.get(k); if (!l) at.set(k, l = []); l.push(f); } }
    const seen = new Map(), pos = [], nor = [], uv = [], col = [], rig = [], slot = [], idx = [];
    for (const f of F) { const s = f.s, cc = Math.cos(s.cr * D2R); for (let i = 0; i < 3; i++) { const p = f.p[i], u = f.u[i], n = [0, 0, 0]; for (const g of at.get(f.g + ':' + key(p))) if (dot(g.e, f.e) > cc) { n[0] += g.n[0]; n[1] += g.n[1]; n[2] += g.n[2]; } const N = unit(n), w = f.w ? f.w[i] : s.w || [1, 1], k = [key(p), N.map(v => Math.round(v * 40)), Math.round(u[0] * 500), Math.round(u[1] * 500), s.c, s.slot, s.k, s.t, s.m, w[0].toFixed(2), w[1].toFixed(2)].join('|'); let id = seen.get(k); if (id === undefined) { id = pos.length / 3; seen.set(k, id); pos.push(...p); nor.push(...N.map(v => Math.round(v * 127)), 0); uv.push(...u); col.push(s.c >> 16 & 255, s.c >> 8 & 255, s.c & 255, Math.min(255, Math.round(s.k * 127))); rig.push(s.t, w[0], w[1], s.m); slot.push(s.slot); } idx.push(id); } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(nor), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(col), 4, true)); g.setAttribute('aRig', new THREE.BufferAttribute(new Float32Array(rig), 4)); g.setAttribute('aSlot', new THREE.BufferAttribute(new Float32Array(slot), 1)); g.setIndex(pos.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1)); g.userData.tris = F.length; return g;
  }
}
