// Fast writer for building geometry, on top of mesh.js. Everything a building is made of goes into ONE material ("arch"), which picks its surface
// (plaster, brick, roof tile, shop goods...) from a stack of drawn textures: attribute aux = (glow at night, moss and dirt, random, surface number).
/** Surfaces. Up to `door` they are neutral and take the vertex colour; from `door` on they carry their own colours and usually fill a face (uv 0..1). */
export const S = { plaster: 0, brick: 1, paras: 2, carve: 3, river: 4, wood: 5, shutter: 6, metal: 7, concrete: 8, tile: 9, thatch: 10, floor: 11, rafter: 12, gedek: 13, door: 14, window: 15, cloth: 16, cafe: 17, craft: 18, mart: 19, bits: 20 };
export const FULL = S.door, LAYERS = 21;
/** Metres covered by one repeat of each surface (1 = uv given directly). */
export const METRES = [3, .96, .9, 1, 1.7, .96, .8, 1, 4, 2, 1.5, 1.2, 1.2, .8, 1, 1, 1, 1, 1, 1, 1];
const LIN = new Uint8Array(256); for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = Math.round((c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4) * 255); }
export class Pen {
  constructor(mesh) { this.m = mesh; this.at(0, 0, 0, 0); this.rnd = 0; this.moss = 0; this.W = null; this.on(0, 0xffffff); }
  /** Local frame: origin and heading, local +z = (sin rot, cos rot). */
  at(x, y, z, rot) { this.bx = x; this.by = y; this.bz = z; this.brot = rot; return this.turn(0, 0, 0); }
  /** Sub-frame inside at(): origin moved to local (x, z), then turned by k quarter turns. Used to draw all four sides of a box as if each were the front. */
  turn(k, x = 0, z = 0) { const c = Math.cos(this.brot), s = Math.sin(this.brot); this.ox = this.bx + x * c + z * s; this.oy = this.by; this.oz = this.bz - x * s + z * c; const r = this.brot + k * Math.PI / 2; this.c = Math.cos(r); this.s = Math.sin(r); return this; }
  /** How near a rider can get to a local point: 0 = within 9 m (roads, lanes and paths all count), 1 = within 20 m, 2 = further off. High up counts as further.
      Small parts use it to leave out faces that would only be a pixel or two. Without a world (the sample sheet) everything is near. */
  reach(x = 0, z = 0, y = 0) { if (!this.W) return 0; const d = Math.max((y - 2) * 2, this.W.roadDist(this.ox + x * this.c + z * this.s, this.oz - x * this.s + z * this.c, 20)); return d < 9 ? 0 : d < 20 ? 1 : 2; }
  /** Choose surface and colour for what follows. */
  on(layer, color, glow = 0, moss = this.moss) { this.r = LIN[color >> 16 & 255]; this.g = LIN[color >> 8 & 255]; this.b = LIN[color & 255]; this.a0 = glow; this.a1 = moss; this.a3 = layer; return this; }
  v(x, y, z, nx, ny, nz, u, v) {
    const m = this.m; if (m.n === m.max) m._grow(); const i = m.n++, j = i * 3, k = i * 4, c = this.c, s = this.s;
    m.pos[j] = this.ox + x * c + z * s; m.pos[j + 1] = this.oy + y; m.pos[j + 2] = this.oz - x * s + z * c;
    m.nor[k] = (nx * c + nz * s) * 127; m.nor[k + 1] = ny * 127; m.nor[k + 2] = (nz * c - nx * s) * 127; m.uv[i * 2] = u; m.uv[i * 2 + 1] = v;
    m.col[k] = this.r; m.col[k + 1] = this.g; m.col[k + 2] = this.b; m.col[k + 3] = 255; m.aux[k] = this.a0; m.aux[k + 1] = this.a1; m.aux[k + 2] = this.rnd; m.aux[k + 3] = this.a3; return i;
  }
  /** Rain streaks on the last q wall faces: strength 0..255 at their top and at their foot (on walls the glow channel is free for this). */
  grad(top, foot, q = 1) { const m = this.m; for (let i = m.n - q * 4; i < m.n; i += 4) { let a = 1e9, b = -1e9; for (let j = 0; j < 4; j++) { const y = m.pos[(i + j) * 3 + 1]; if (y < a) a = y; if (y > b) b = y; } for (let j = 0; j < 4; j++) m.aux[(i + j) * 4] = foot + (top - foot) * (m.pos[(i + j) * 3 + 1] - a) / (b - a || 1); } }
  /** Creeper on the last face: how thick (0..1) at each of its four corners. Kept in the colour's fourth channel, 255 = none. */
  ivy(d) { const m = this.m; for (let j = 0; j < 4; j++) m.col[(m.n - 4 + j) * 4 + 3] = 255 - d[j] * 255; }
  _q(i) { this.m.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); }
  // Flat faces, uv in metres. F faces the front (+z), B the back, R +x, L -x, U up, D down.
  F(x0, x1, y0, y1, z) { const i = this.v(x0, y0, z, 0, 0, 1, x0, y0); this.v(x1, y0, z, 0, 0, 1, x1, y0); this.v(x1, y1, z, 0, 0, 1, x1, y1); this.v(x0, y1, z, 0, 0, 1, x0, y1); this._q(i); }
  B(x0, x1, y0, y1, z) { const i = this.v(x1, y0, z, 0, 0, -1, -x1, y0); this.v(x0, y0, z, 0, 0, -1, -x0, y0); this.v(x0, y1, z, 0, 0, -1, -x0, y1); this.v(x1, y1, z, 0, 0, -1, -x1, y1); this._q(i); }
  R(z0, z1, y0, y1, x) { const i = this.v(x, y0, z1, 1, 0, 0, -z1, y0); this.v(x, y0, z0, 1, 0, 0, -z0, y0); this.v(x, y1, z0, 1, 0, 0, -z0, y1); this.v(x, y1, z1, 1, 0, 0, -z1, y1); this._q(i); }
  L(z0, z1, y0, y1, x) { const i = this.v(x, y0, z0, -1, 0, 0, z0, y0); this.v(x, y0, z1, -1, 0, 0, z1, y0); this.v(x, y1, z1, -1, 0, 0, z1, y1); this.v(x, y1, z0, -1, 0, 0, z0, y1); this._q(i); }
  U(x0, x1, z0, z1, y) { const i = this.v(x0, y, z1, 0, 1, 0, x0, -z1); this.v(x1, y, z1, 0, 1, 0, x1, -z1); this.v(x1, y, z0, 0, 1, 0, x1, -z0); this.v(x0, y, z0, 0, 1, 0, x0, -z0); this._q(i); }
  D(x0, x1, z0, z1, y) { const i = this.v(x0, y, z0, 0, -1, 0, x0, z0); this.v(x1, y, z0, 0, -1, 0, x1, z0); this.v(x1, y, z1, 0, -1, 0, x1, z1); this.v(x0, y, z1, 0, -1, 0, x0, z1); this._q(i); }
  /** Front face showing one picture (part u0..u1, v0..v1 of the surface). */
  pic(x0, x1, y0, y1, z, u0 = 0, u1 = 1, v0 = 0, v1 = 1) { const i = this.v(x0, y0, z, 0, 0, 1, u0, v0); this.v(x1, y0, z, 0, 0, 1, u1, v0); this.v(x1, y1, z, 0, 0, 1, u1, v1); this.v(x0, y1, z, 0, 0, 1, u0, v1); this._q(i); }
  picR(z0, z1, y0, y1, x, u0 = 0, u1 = 1, v0 = 0, v1 = 1) { const i = this.v(x, y0, z1, 1, 0, 0, u0, v0); this.v(x, y0, z0, 1, 0, 0, u1, v0); this.v(x, y1, z0, 1, 0, 0, u1, v1); this.v(x, y1, z1, 1, 0, 0, u0, v1); this._q(i); }
  picL(z0, z1, y0, y1, x, u0 = 0, u1 = 1, v0 = 0, v1 = 1) { const i = this.v(x, y0, z0, -1, 0, 0, u0, v0); this.v(x, y0, z1, -1, 0, 0, u1, v0); this.v(x, y1, z1, -1, 0, 0, u1, v1); this.v(x, y1, z0, -1, 0, 0, u0, v1); this._q(i); }
  /** Box by its limits. no = string of faces to leave out: F B L R U D. The underside is left out unless no = ''. */
  box(x0, x1, y0, y1, z0, z1, no = 'D') { if (!no.includes('F')) this.F(x0, x1, y0, y1, z1); if (!no.includes('B')) this.B(x0, x1, y0, y1, z0); if (!no.includes('R')) this.R(z0, z1, y0, y1, x1); if (!no.includes('L')) this.L(z0, z1, y0, y1, x0); if (!no.includes('U')) this.U(x0, x1, z0, z1, y1); if (!no.includes('D')) this.D(x0, x1, z0, z1, y0); }
  /** Free quad a,b,c,d counter-clockwise from outside, u along a to b and v from a to d, in metres. v starts at 1.8 so that wall surfaces count as well above the splash zone. */
  quad(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, u0 = 0, v0 = 1.8) {
    const ex = bx - ax, ey = by - ay, ez = bz - az, fx = dx - ax, fy = dy - ay, fz = dz - az, el = Math.hypot(ex, ey, ez) || 1e-6, gx = cx - ax, gy = cy - ay, gz = cz - az;
    let nx = ey * gz - ez * gy, ny = ez * gx - ex * gz, nz = ex * gy - ey * gx, nl = Math.hypot(nx, ny, nz); if (nl < 1e-9) { nx = ey * fz - ez * fy; ny = ez * fx - ex * fz; nz = ex * fy - ey * fx; nl = Math.hypot(nx, ny, nz) || 1; } nx /= nl; ny /= nl; nz /= nl;
    const ux = ex / el, uy = ey / el, uz = ez / el, wx = ny * uz - nz * uy, wy = nz * ux - nx * uz, wz = nx * uy - ny * ux, i = this.v(ax, ay, az, nx, ny, nz, u0, v0);
    this.v(bx, by, bz, nx, ny, nz, u0 + el, v0); this.v(cx, cy, cz, nx, ny, nz, u0 + gx * ux + gy * uy + gz * uz, v0 + gx * wx + gy * wy + gz * wz); this.v(dx, dy, dz, nx, ny, nz, u0 + fx * ux + fy * uy + fz * uz, v0 + fx * wx + fy * wy + fz * wz); this._q(i);
  }
  tri(ax, ay, az, bx, by, bz, cx, cy, cz, u0 = 0, v0 = 1.8) {
    const ex = bx - ax, ey = by - ay, ez = bz - az, gx = cx - ax, gy = cy - ay, gz = cz - az, el = Math.hypot(ex, ey, ez) || 1e-6; let nx = ey * gz - ez * gy, ny = ez * gx - ex * gz, nz = ex * gy - ey * gx; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    const ux = ex / el, uy = ey / el, uz = ez / el, wx = ny * uz - nz * uy, wy = nz * ux - nx * uz, wz = nx * uy - ny * ux, i = this.v(ax, ay, az, nx, ny, nz, u0, v0);
    this.v(bx, by, bz, nx, ny, nz, u0 + el, v0); this.v(cx, cy, cz, nx, ny, nz, u0 + gx * ux + gy * uy + gz * uz, v0 + gx * wx + gy * wy + gz * wz); this.m.idx.push(i, i + 1, i + 2);
  }
  /** Tapered block: half sizes a,b at y0, c,d at y1, middle at x,z. */
  taper(x, z, y0, a, b, y1, c, d, top = true) {
    this.quad(x - a, y0, z + b, x + a, y0, z + b, x + c, y1, z + d, x - c, y1, z + d); this.quad(x + a, y0, z + b, x + a, y0, z - b, x + c, y1, z - d, x + c, y1, z + d);
    this.quad(x + a, y0, z - b, x - a, y0, z - b, x - c, y1, z - d, x + c, y1, z - d); this.quad(x - a, y0, z - b, x - a, y0, z + b, x - c, y1, z + d, x - c, y1, z - d); if (top && c > .01) this.U(x - c, x + c, z - d, z + d, y1);
  }
  /** Round, smooth: profile [[radius, y], ...] bottom to top around x,z. */
  lathe(x, z, prof, seg = 8) {
    const n = prof.length; let first = -1; for (let i = 0; i < n; i++) { const [r, y] = prof[i], a = prof[Math.max(0, i - 1)], b = prof[Math.min(n - 1, i + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1; for (let j = 0; j <= seg; j++) { const t = j / seg * 6.28319, q = this.v(x + Math.sin(t) * r, y, z + Math.cos(t) * r, Math.sin(t) * dy / l, -dr / l, Math.cos(t) * dy / l, t * Math.max(r, .1), y); if (first < 0) first = q; } }
    const w = seg + 1; for (let i = 0; i + 1 < n; i++) for (let j = 0; j < seg; j++) { const p = first + i * w + j; if (prof[i][0] > .001) this.m.idx.push(p, p + 1, p + w + 1); if (prof[i + 1][0] > .001) this.m.idx.push(p, p + w + 1, p + w); }
  }
}
