// Geometry writer used inside the tile workers. No three.js here.
// const m = out.mesh('brick'); m.at(x, y, z, rot); m.box(0, 1, 0, 2, 2, 2, 0xaa5533);
// Colours are 0xRRGGBB (sRGB, as you would write in CSS). UVs are in metres unless you pass your own, so textures keep their real size.
const S2L = new Uint8Array(256); for (let i = 0; i < 256; i++) { const c = i / 255; S2L[i] = Math.round((c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4) * 255); }
export class Mesh {
  constructor() { this.max = 1024; this.n = 0; this.pos = new Float32Array(3072); this.nor = new Int8Array(4096); this.uv = new Float32Array(2048); this.col = new Uint8Array(4096); this.aux = new Uint8Array(4096); this.idx = []; this.at(); this.setAux(); }
  /** Local frame for everything that follows: origin and heading. Local +z points to (sin rot, cos rot). Pass scale to grow a whole assembly. */
  at(x = 0, y = 0, z = 0, rot = 0, scale = 1) { this.ox = x; this.oy = y; this.oz = z; this.c = Math.cos(rot); this.s = Math.sin(rot); this.k = scale; this.rot = rot; return this; }
  /** Four spare 0..255 values per vertex for shaders (attribute "aux", 0..1). Convention: x = glow at night, y = sway in wind, z = random, w = free. */
  setAux(x = 0, y = 0, z = 0, w = 0) { this.a = [x, y, z, w]; return this; }
  _grow() { const g = (a) => { const b = new a.constructor(a.length * 2); b.set(a); return b; }; this.pos = g(this.pos); this.nor = g(this.nor); this.uv = g(this.uv); this.col = g(this.col); this.aux = g(this.aux); this.max *= 2; }
  /** One vertex in local coordinates; returns its index. */
  v(x, y, z, nx, ny, nz, u, v, color = 0xffffff) {
    if (this.n === this.max) this._grow(); const i = this.n++, { c, s, k } = this; x *= k; y *= k; z *= k;
    this.pos[i * 3] = this.ox + x * c + z * s; this.pos[i * 3 + 1] = this.oy + y; this.pos[i * 3 + 2] = this.oz - x * s + z * c;
    this.nor[i * 4] = (nx * c + nz * s) * 127; this.nor[i * 4 + 1] = ny * 127; this.nor[i * 4 + 2] = (-nx * s + nz * c) * 127;
    this.uv[i * 2] = u; this.uv[i * 2 + 1] = v; this.col[i * 4] = S2L[color >> 16 & 255]; this.col[i * 4 + 1] = S2L[color >> 8 & 255]; this.col[i * 4 + 2] = S2L[color & 255]; this.col[i * 4 + 3] = 255; this.aux.set(this.a, i * 4); return i;
  }
  face(a, b, c) { this.idx.push(a, b, c); }
  /** Triangle, counter-clockwise from outside. Points are [x,y,z]. uvs optional [[u,v],...]. */
  tri(a, b, c, color, uvs) { const n = nrm(a, b, c), t = uvs || planar(n, a, b, c); this.face(this.v(...a, ...n, ...t[0], color), this.v(...b, ...n, ...t[1], color), this.v(...c, ...n, ...t[2], color)); return this; }
  /** Quad a,b,c,d counter-clockwise from outside. */
  quad(a, b, c, d, color, uvs) { const n = nrm(a, b, c), t = uvs || planar(n, a, b, c, d), i = this.v(...a, ...n, ...t[0], color), j = this.v(...b, ...n, ...t[1], color), k = this.v(...c, ...n, ...t[2], color), l = this.v(...d, ...n, ...t[3], color); this.face(i, j, k); this.face(i, k, l); return this; }
  /** Box by centre and size. skip: string of faces to leave out, from "tbnsew" (top, bottom, north -z, south +z, east +x, west -x). The bottom is skipped by default. */
  box(x, y, z, w, h, d, color, skip = 'b') {
    const a = x - w / 2, b = x + w / 2, c = y - h / 2, e = y + h / 2, f = z - d / 2, g = z + d / 2;
    if (!skip.includes('s')) this.quad([a, c, g], [b, c, g], [b, e, g], [a, e, g], color); if (!skip.includes('n')) this.quad([b, c, f], [a, c, f], [a, e, f], [b, e, f], color);
    if (!skip.includes('e')) this.quad([b, c, g], [b, c, f], [b, e, f], [b, e, g], color); if (!skip.includes('w')) this.quad([a, c, f], [a, c, g], [a, e, g], [a, e, f], color);
    if (!skip.includes('t')) this.quad([a, e, g], [b, e, g], [b, e, f], [a, e, f], color); if (!skip.includes('b')) this.quad([a, c, f], [b, c, f], [b, c, g], [a, c, g], color); return this;
  }
  /** Tapered box: bottom w0 x d0 at y0, top w1 x d1 at y1. */
  taper(x, y0, z, w0, d0, y1, w1, d1, color, top = true) {
    const p = (w, d, y) => [[x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2]], a = p(w0, d0, y0), b = p(w1, d1, y1);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; if (w1 < .01 && d1 < .01) this.tri(a[i], a[j], b[i], color); else this.quad(a[i], a[j], b[j], b[i], color); } if (top && w1 > .01) this.quad(b[0], b[1], b[2], b[3], color); return this;
  }
  /** Cylinder or cone standing on y0, smooth shaded. */
  cyl(x, y0, z, r0, y1, r1, color, seg = 8, cap = true) {
    const ny = (r0 - r1) / Math.hypot(y1 - y0, r0 - r1), h = Math.sqrt(1 - ny * ny), ids = [];
    for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), u = i / seg * Math.PI * 2 * Math.max(r0, r1); ids.push(this.v(x + s * r0, y0, z + c * r0, s * h, ny, c * h, u, y0, color), this.v(x + s * r1, y1, z + c * r1, s * h, ny, c * h, u, y1, color)); }
    for (let i = 0; i < seg; i++) { const [a, b, c, d] = ids.slice(i * 2, i * 2 + 4); this.face(a, c, d); if (r1 > .001) this.face(a, d, b); }
    if (cap && r1 > .001) { const m = this.v(x, y1, z, 0, 1, 0, 0, 0, color), t = []; for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; t.push(this.v(x + Math.sin(a) * r1, y1, z + Math.cos(a) * r1, 0, 1, 0, Math.sin(a) * r1, Math.cos(a) * r1, color)); } for (let i = 0; i < seg; i++) this.face(m, t[i], t[i + 1]); } return this;
  }
  /** Spin a profile [[radius, y], ...] (bottom to top) around the y axis. */
  lathe(x, z, prof, color, seg = 10) {
    const rows = prof.map(([r, y], i) => { const a = prof[Math.max(0, i - 1)], b = prof[Math.min(prof.length - 1, i + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1, row = []; for (let j = 0; j <= seg; j++) { const t = j / seg * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); row.push(this.v(x + s * r, y, z + c * r, s * dy / l, -dr / l, c * dy / l, t * Math.max(r, .2), y, color)); } return row; });
    for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < seg; j++) { this.face(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1]); this.face(rows[i][j], rows[i + 1][j + 1], rows[i + 1][j]); } return this;
  }
  /** Walls around a polygon [x,z,x,z,...] in either winding. */
  walls(poly, y0, y1, color) { const n = poly.length / 2, ccw = area(poly) > 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n, [a, b] = ccw ? [j, i] : [i, j], ax = poly[a * 2], az = poly[a * 2 + 1], bx = poly[b * 2], bz = poly[b * 2 + 1]; this.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], color); } return this; }
  /** Flat polygon facing up (ear clipping). y may be a number or a function (x,z). */
  cap(poly, y, color) { const f = typeof y === 'function' ? y : () => y, id = []; for (let i = 0; i < poly.length; i += 2) id.push(this.v(poly[i], f(poly[i], poly[i + 1]), poly[i + 1], 0, 1, 0, poly[i], poly[i + 1], color)); for (const [a, b, c] of earcut(poly)) this.face(id[a], id[b], id[c]); return this; }
  /** Straight or curved strip between two rows of points (left row, right row as seen walking forward), facing up. */
  strip(L, R, color, u0 = 0, u1 = 1) { let d = 0, p = null; for (let i = 0; i < L.length; i++) { if (i) d += Math.hypot(L[i][0] - L[i - 1][0], L[i][2] - L[i - 1][2]); const q = [this.v(...L[i], 0, 1, 0, u0, d, color), this.v(...R[i], 0, 1, 0, u1, d, color)]; if (p) { this.face(p[0], p[1], q[1]); this.face(p[0], q[1], q[0]); } p = q; } return this; }
  /** Near tiles pass their box: heavy meshes are cut in quarters, so what is behind the rider or outside the close shadow is skipped, and big triangles come first, so the wide shadow can stop before the fine carving. */
  split(t) {
    const I = this.idx, P = this.pos, q = [[], [], [], []], small = [[], [], [], []], cx = (t.x0 + t.x1) / 2, cz = (t.z0 + t.z1) / 2, cut = I.length > 24000;
    for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, d = (u, v) => (P[u] - P[v]) ** 2 + (P[u + 1] - P[v + 1]) ** 2 + (P[u + 2] - P[v + 2]) ** 2, k = cut ? (P[a] + P[b] + P[c] > cx * 3 ? 1 : 0) + (P[a + 2] + P[b + 2] + P[c + 2] > cz * 3 ? 2 : 0) : 0; (Math.max(d(a, b), d(b, c), d(c, a)) > .2 ? q : small)[k].push(I[i], I[i + 1], I[i + 2]); }
    const T = this.n > 65535 ? Uint32Array : Uint16Array, parts = []; q.forEach((l, k) => { const m = small[k]; if (l.length + m.length) { const o = new T(l.length + m.length); o.set(l); o.set(m, l.length); parts.push({ idx: o, big: l.length }); } }); return parts;
  }
  pack() { const n = this.n; return { pos: this.pos.slice(0, n * 3), nor: this.nor.slice(0, n * 4), uv: this.uv.slice(0, n * 2), col: this.col.slice(0, n * 4), aux: this.aux.slice(0, n * 4), idx: n > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx) }; }
}
export const nrm = (a, b, c) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
// metre-true UVs: u runs horizontally, v runs up the face
const planar = (n, ...p) => { const h = Math.hypot(n[0], n[2]); if (h < .2) return p.map(q => [q[0], -q[2]]); const ux = n[2] / h, uz = -n[0] / h, k = h < .98 ? 1 / h : 1; return p.map(q => [q[0] * ux + q[2] * uz, q[1] * k]); };
export const area = p => { let s = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) s += p[j] * p[i + 1] - p[i] * p[j + 1]; return s / 2; };
export function earcut(p) { // small polygons only; returns triangles that face up (+y)
  const n = p.length / 2, id = []; for (let i = 0; i < n; i++) id.push(i); if (area(p) > 0) id.reverse(); const out = [];
  const cr = (a, b, c) => (p[b * 2] - p[a * 2]) * (p[c * 2 + 1] - p[a * 2 + 1]) - (p[b * 2 + 1] - p[a * 2 + 1]) * (p[c * 2] - p[a * 2]);
  let guard = 0; while (id.length > 3 && guard++ < 4000) { let cut = false; for (let i = 0; i < id.length; i++) { const a = id[(i + id.length - 1) % id.length], b = id[i], c = id[(i + 1) % id.length]; if (cr(a, b, c) >= 0) continue; if (id.some(q => q !== a && q !== b && q !== c && cr(a, b, q) <= 0 && cr(b, c, q) <= 0 && cr(c, a, q) <= 0)) continue; out.push([a, b, c]); id.splice(i, 1); cut = true; break; } if (!cut) break; }
  for (let i = 1; i + 1 < id.length; i++) out.push([id[0], id[i], id[i + 1]]); return out;
}
/** What a layer writes into. */
export class Out {
  constructor() { this.meshes = {}; this.insts = {}; this.cols = []; this.tex = {}; this.lights = []; this.data = {}; }
  /** Get (or start) the mesh for a material name from src/mats/. */
  mesh(mat) { return this.meshes[mat] ||= new Mesh(); }
  /** Place a prop from src/props/. s = size, sy = height factor, tint multiplies its colour. tx/tz tilt it (radians). */
  inst(proto, x, y, z, rot = 0, s = 1, sy = 1, tint = 0xffffff, tx = 0, tz = 0) { (this.insts[proto] ||= []).push(x, y, z, rot, s, sy, S2L[tint >> 16 & 255] / 255, S2L[tint >> 8 & 255] / 255, S2L[tint & 255] / 255, tx, tz); }
  /** Something the bike cannot ride through: a turned box, w along its width, d along its depth. r = round (then w is the radius). */
  collide(x, z, w, d = 0, rot = 0, y0 = -1e3, y1 = 1e3) { this.cols.push(x, z, w, d, rot, y0, y1); }
  /** A lamp that shines at night: used for glow sprites and the nearest few real lights. */
  light(x, y, z, color = 0xffc070, power = 1) { this.lights.push(x, y, z, color, power); }
  pack(near) { const m = {}, i = {}, buf = []; for (const k in this.meshes) if (this.meshes[k].idx.length) { m[k] = this.meshes[k].pack(); for (const a of Object.values(m[k])) buf.push(a.buffer); if (near) { m[k].parts = this.meshes[k].split(near); for (const p of m[k].parts) buf.push(p.idx.buffer); } } for (const k in this.insts) { i[k] = new Float32Array(this.insts[k]); buf.push(i[k].buffer); } const cols = new Float32Array(this.cols), lights = new Float32Array(this.lights); buf.push(cols.buffer, lights.buffer); for (const k in this.tex) buf.push(this.tex[k].data.buffer); return [{ meshes: m, insts: i, cols, lights, tex: this.tex, data: this.data }, buf]; }
}
