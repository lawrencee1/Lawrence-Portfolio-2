// Drawing helpers for the Balinese building kit: surfaces, square mouldings, curved leaves, rounded bodies, tubes and roofs.
// Everything solid goes into the one 'stone' material; the surface is picked per face with aux.w (see mats/stone.js).
export const S = { paras: 0, brick: 1, carved: 2, band: 3, wood: 4, prada: 5, gold: 6, poleng: 7, fibre: 8, slab: 9, weave: 10, relief: 11, grain: 12, karang: 13 };
/** Friezes for `sq` steps: lotus petals, wave scroll, key pattern, beads. */
export const LOTUS = 100, SCROLL = 101, KEY = 102, BEADS = 103;
export const C = { brick: 0xa9573c, stone: 0x9a9283, stone2: 0x7f7b70, wood: 0x5b3a22, dark: 0x33241a, tile: 0x8f462b, ijuk: 0x2c2723, thatch: 0x8a7448, gold: 0xc9982f, red: 0x8e2417, green: 0x2f5a3a, yellow: 0xe8c840, white: 0xf2eee2, black: 0x1b1a19 };
/** Darken (f < 1) or brighten a colour. */
export const mul = (c, f) => { const q = s => Math.min(255, Math.round((c >> s & 255) * f)); return q(16) << 16 | q(8) << 8 | q(0); };
export const mix = (a, b, t) => { const q = s => Math.round((a >> s & 255) * (1 - t) + (b >> s & 255) * t); return q(16) << 16 | q(8) << 8 | q(0); };
/** Choose the surface for the faces that follow. */
export const surf = (m, s, glow = 0, sway = 0, rnd = 0) => { m.a = [glow, sway, rnd, s]; return m; };
/** Wraps a kit piece so it always leaves the shared meshes in their default state for the next builder. */
export const piece = f => (out, x, y, z, rot = 0, o = {}) => { f(out, x, y, z, rot, o || {}); for (const k of ['stone', 'cloth']) if (out.meshes[k]) out.meshes[k].a = [0, 0, 0, 0]; };
export const start = (out, x, y, z, rot, mat = 'stone') => surf(out.mesh(mat).at(x, y, z, rot), 0);
/** Four corners, one normal, explicit uvs. The fast path for everything below. */
export function q4(m, ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, nx, ny, nz, au, av, bu, bv, cu, cv, du, dv, c) { const i = m.v(ax, ay, az, nx, ny, nz, au, av, c); m.v(bx, by, bz, nx, ny, nz, bu, bv, c); m.v(cx, cy, cz, nx, ny, nz, cu, cv, c); m.v(dx, dy, dz, nx, ny, nz, du, dv, c); m.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); }
/** Square lathe: walks a moulding profile up around a block of w x d centred on cx, cz, starting at height y standing out by e.
 *  path = [[up, out, surface, colour], ...]. up = 0 makes a ledge. `flat` -1 or 1 keeps the left or right side perfectly plain and upright (the inside of a split gate).
 *  sides = which faces to draw, from "fbrl" (front +z, back, right +x, left). Returns [y, e] at the top. */
export function sq(m, cx, cz, w, d, y, e, path, { flat = 0, sides = 'fbrl', cap = true, color = C.stone, layer = 0 } = {}) {
  const F = sides.includes('f'), B = sides.includes('b'), R = sides.includes('r'), L = sides.includes('l'), hw = w / 2, hd = d / 2; let lay, col = color;
  const side = (x, dir, z0a, z0b, z1a, z1b, y0, y1, x1, no, nu, c, u, v0, v1) => dir > 0 ? q4(m, x, y0, z0b, x, y0, z0a, x1, y1, z1a, x1, y1, z1b, no, nu, 0, -z0b * u, v0, -z0a * u, v0, -z1a * u, v1, -z1b * u, v1, c) : q4(m, x, y0, z0a, x, y0, z0b, x1, y1, z1b, x1, y1, z1a, -no, nu, 0, z0a * u, v0, z0b * u, v0, z1b * u, v1, z1a * u, v1, c);
  for (const st of path) {
    const y1 = y + st[0], e1 = e + st[1], f = lay = st[2] ?? layer; col = st[3] ?? color; const l = Math.hypot(st[0], st[1]); if (l < 1e-6) continue;
    const no = st[0] / l, nu = -st[1] / l, up = Math.abs(nu) > .8, band = f >= 100, u = band ? 1 / (4 * l) : 1; m.a[3] = band ? S.band : f; const c = nu < -.5 ? mul(col, .72) : col, r = 3 - (f - 100), v0 = band ? r / 4 + .004 : up ? 0 : y, v1 = band ? (r + 1) / 4 - .004 : up ? l : y1;
    const x0 = cx - hw - (flat < 0 ? 0 : e), x1 = cx + hw + (flat > 0 ? 0 : e), X0 = cx - hw - (flat < 0 ? 0 : e1), X1 = cx + hw + (flat > 0 ? 0 : e1), f0 = cz + hd + e, f1 = cz + hd + e1, b0 = cz - hd - e, b1 = cz - hd - e1;
    if (F) q4(m, x0, y, f0, x1, y, f0, X1, y1, f1, X0, y1, f1, 0, nu, no, x0 * u, v0, x1 * u, v0, X1 * u, v1, X0 * u, v1, c);
    if (B) q4(m, x1, y, b0, x0, y, b0, X0, y1, b1, X1, y1, b1, 0, nu, -no, -x1 * u, v0, -x0 * u, v0, -X0 * u, v1, -X1 * u, v1, c);
    if (R && !(flat > 0 && !st[0])) { if (flat > 0) m.a[3] = 0; side(x1, 1, b0, f0, b1, f1, y, y1, X1, flat > 0 ? 1 : no, flat > 0 ? 0 : nu, flat > 0 ? mul(C.stone, .92) : c, flat > 0 ? 1 : u, flat > 0 ? y : v0, flat > 0 ? y1 : v1); if (flat > 0) m.a[3] = band ? S.band : f; }
    if (L && !(flat < 0 && !st[0])) { if (flat < 0) m.a[3] = 0; side(x0, -1, b0, f0, b1, f1, y, y1, X0, flat < 0 ? 1 : no, flat < 0 ? 0 : nu, flat < 0 ? mul(C.stone, .92) : c, flat < 0 ? 1 : u, flat < 0 ? y : v0, flat < 0 ? y1 : v1); }
    y = y1; e = e1;
  }
  if (cap && (hw + e) > .004) { const x0 = cx - hw - (flat < 0 ? 0 : e), x1 = cx + hw + (flat > 0 ? 0 : e), a = cz - hd - e, b = cz + hd + e; m.a[3] = lay >= 100 ? 0 : lay; q4(m, x0, y, b, x1, y, b, x1, y, a, x0, y, a, 0, 1, 0, x0, -b, x1, -b, x1, -a, x0, -a, col); }
  return [y, e];
}
/** Plain box with a surface and colour, given by its lowest height. skip as in Mesh.box. */
export const block = (m, x, y, z, w, h, d, s, c, skip = 'b') => { m.a[3] = s; m.box(x, y + h / 2, z, w, h, d, c, skip); };
/** Curled stone leaf or flame standing at x, y, z and leaning out along (ox, oz): belly out, neck in, tip flicked out by curl. The spiky outline of every Balinese roof edge and gate. */
export function leaf(m, x, y, z, ox, oz, h, w, c = C.stone, s = 0, curl = .55) {
  m.a[3] = s; const px = -oz, pz = ox, t = w * .42, P = (o, k, u) => [x + ox * o + px * k, y + u, z + oz * o + pz * k], d = mul(c, .8); let L = P(-t * .4, w / 2, 0), M = P(t, 0, 0), R = P(-t * .4, -w / 2, 0);
  for (const [o, f, k, u] of h > .16 ? [[.12, .5, .46, .34], [.02 + curl * .3, .36, .3, .7]] : [[.1, .42, .42, .5]]) { const a = P(w * o, w * k, h * u), b = P(w * (o + f), 0, h * (u - .03)), e = P(w * o, -w * k, h * u); m.quad(L, M, b, a, c); m.quad(M, R, e, b, c); m.quad(R, L, a, e, d); L = a; M = b; R = e; }
  const n = P(w * curl, 0, h); m.tri(L, M, n, c); m.tri(M, R, n, c); m.tri(R, L, n, d);
}
/** Flat pointed flame from a to b lying against a wall whose normal is n, with a raised spine. */
export function spike(m, a, b, w, c, s = 0, n = [0, 0, 1], t = .35) {
  m.a[3] = s; const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, p = [(d[1] * n[2] - d[2] * n[1]) / l * w / 2, (d[2] * n[0] - d[0] * n[2]) / l * w / 2, (d[0] * n[1] - d[1] * n[0]) / l * w / 2], at = (k, f, o) => [a[0] + d[0] * k + p[0] * f + n[0] * o, a[1] + d[1] * k + p[1] * f + n[1] * o, a[2] + d[2] * k + p[2] * f + n[2] * o], q = w * t;
  const L = at(0, -.7, 0), R = at(0, .7, 0), M = at(0, 0, q), L1 = at(.45, -1, 0), R1 = at(.45, 1, 0), M1 = at(.45, 0, q * 1.2), T = at(1, 0, q * .5); m.quad(M, R, R1, M1, c); m.quad(L, M, M1, L1, c); m.tri(M1, R1, T, c); m.tri(L1, M1, T, c);
}
const FAN = [[-.42, 0], [.42, 0], [.52, .42], [.34, .78], [0, 1], [-.34, .78], [-.52, .42]];
/** Pointed plaque with a carved leaf mask (karang) standing against a wall that faces (ox, oz): the ornament in the middle of every storey. */
export function fan(m, x, y, z, ox, oz, h, w, c = C.stone) {
  m.a[3] = S.karang; const D = h * .1, V = (u, v, o, nu, nv, k) => { const l = 1 / Math.hypot(nu, nv, k); return m.v(x + oz * u * w + ox * o, y + v * h, z - ox * u * w + oz * o, (oz * nu + ox * k) * l, nv * l, (oz * k - ox * nu) * l, u * .94 + .5, .02 + v * .96, c); };
  const o = V(0, .42, D * 2.6, 0, 0, 1), rim = FAN.map(([u, v]) => V(u, v, D * (1 + v * .9), u * .9, (v - .42) * .7, 1)); for (let i = 0; i < 7; i++) m.face(o, rim[i], rim[(i + 1) % 7]);
  for (let i = 1; i < 7; i++) { const a = FAN[i], b = FAN[(i + 1) % 7], nu = (b[1] - a[1]) * h, nv = -(b[0] - a[0]) * w, e = V(a[0], a[1], D * (1 + a[1] * .9), nu, nv, 0), f = V(b[0], b[1], D * (1 + b[1] * .9), nu, nv, 0), g = V(b[0], b[1], -D, nu, nv, 0), k = V(a[0], a[1], -D, nu, nv, 0); m.face(e, k, g); m.face(e, g, f); }
}
/** Leaves on the corners of a square of half sizes hw, hd. flat as in sq. */
export function corners(m, cx, cz, hw, hd, y, h, w, c, { flat = 0, s = 0, curl } = {}) { const k = Math.SQRT1_2; for (const a of [-1, 1]) if (a !== flat) for (const b of [-1, 1]) leaf(m, cx + a * hw, y, cz + b * hd, a * k, b * k, h, w, c, s, curl); }
/** Rounded body: ellipsoid with radii rx, ry, rz. */
export function blob(m, x, y, z, rx, ry, rz, c, s = 0, seg = 8, rings = 5) {
  m.a[3] = s; const w = seg + 1; let i0 = 0;
  for (let j = 0; j <= rings; j++) { const t = -Math.PI / 2 + j / rings * Math.PI, cy = Math.sin(t), r = Math.cos(t); for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, sx = Math.sin(a) * r, sz = Math.cos(a) * r, nx = sx / rx, ny = cy / ry, nz = sz / rz, l = 1 / Math.hypot(nx, ny, nz), k = m.v(x + sx * rx, y + cy * ry, z + sz * rz, nx * l, ny * l, nz * l, a * (rx + rz) / 2, y + cy * ry, c); if (!i && !j) i0 = k; } }
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = i0 + j * w + i, b = a + w; if (j) m.face(a, a + 1, b + 1); if (j < rings - 1) m.face(a, b + 1, b); }
}
/** Tube along points [[x,y,z],...]; r = number or function of 0..1; c = colour or function of 0..1. Ends are pinched shut when the radius is 0. */
export function tube(m, pts, r, c, s = 0, seg = 6, squash = 1) {
  m.a[3] = s; const n = pts.length, R = typeof r === 'function' ? r : () => r, K = typeof c === 'function' ? c : () => c, ids = []; let sx, sy, sz, len = 0;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2], l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; if (i) len += Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]);
    if (!i) { [sx, sy, sz] = Math.abs(ty) > .9 ? [1, 0, 0] : [tz, 0, -tx]; } const d = sx * tx + sy * ty + sz * tz; sx -= tx * d; sy -= ty * d; sz -= tz * d; l = Math.hypot(sx, sy, sz) || 1; sx /= l; sy /= l; sz /= l; const ux = ty * sz - tz * sy, uy = tz * sx - tx * sz, uz = tx * sy - ty * sx, rr = R(i / (n - 1)), cc = K(i / (n - 1)), row = [];
    for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2, co = Math.cos(a), si = Math.sin(a) * squash, nx = sx * co + ux * si, ny = sy * co + uy * si, nz = sz * co + uz * si; row.push(m.v(p[0] + nx * rr, p[1] + ny * rr, p[2] + nz * rr, nx, ny, nz, a * Math.max(rr, .03), len, cc)); } ids.push(row);
  }
  for (let i = 0; i + 1 < n; i++) for (let j = 0; j < seg; j++) { const a = ids[i][j], b = ids[i][j + 1], e = ids[i + 1][j], f = ids[i + 1][j + 1]; m.face(a, b, f); m.face(a, f, e); }
}
/** Four-sided roof with real thickness, hollow slopes and lifted corners.
 *  w, d = eaves; y = lowest edge; rise = to the top; rw, rd = size of the flat top (ridge); thick = edge thickness; sag = hollow of the slope; lift = how much the corners rise; under = [w, d] of the wall below for the ceiling. */
export function roof(m, cx, cz, w, d, y, rise, { rw = 0, rd = 0, thick = .2, sag = .25, lift = .1, n = 4, rows = 3, color = C.ijuk, s = S.fibre, under = [w * .5, d * .5], ceil = C.dark, round = .5, edge = 1.15 } = {}) {
  const P = [[-.35 * thick, 0, 0], [0, thick, 0]]; for (let i = 1; i <= rows; i++) { const t = i / rows; P.push([0, thick + (rise - thick) * (t * (1 - sag) + t * t * sag), t]); }
  const at = (side, u, k) => { const [ins, h, t] = P[k], a = (side & 1 ? d : w) / 2 + ins, b = (side & 1 ? w : d) / 2 + ins, ra = (side & 1 ? rd : rw) / 2, rb = (side & 1 ? rw : rd) / 2, p = (a + (ra - a) * t) * u, o = b + (rb - b) * t, l = lift * Math.abs(u) ** 3 * (1 - t) ** 2; return side === 0 ? [cx + p, y + h + l, cz + o] : side === 1 ? [cx + o, y + h + l, cz - p] : side === 2 ? [cx - p, y + h + l, cz - o] : [cx - o, y + h + l, cz + p]; };
  m.a[3] = s; const N = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  for (let q = 0; q < 4; q++) { const [ox, oz] = N[q], len = q & 1 ? d : w, slant = Math.hypot((q & 1 ? w - rw : d - rd) / 2, rise);
    for (let k = 0; k + 1 < P.length; k++) { const e = k === 0, ids = []; // the trimmed edge first, then the slope
      for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1; for (const kk of [k, k + 1]) { const p = at(q, u, kk), a = at(q, u, Math.max(e ? 0 : 1, kk - 1)), b = at(q, u, Math.min(e ? 1 : P.length - 1, kk + 1)); let up = b[1] - a[1], out = (a[0] - b[0]) * ox + (a[2] - b[2]) * oz; const cr = round * Math.abs(u) ** 5; let nx = ox * up + oz * u * cr * up, nz = oz * up - ox * u * cr * up, ny = out; if (e) ny = -.25 * up; const l = 1 / (Math.hypot(nx, ny, nz) || 1); ids.push(m.v(p[0], p[1], p[2], nx * l, ny * l, nz * l, u * len / 2, e ? kk * thick : thick + P[kk][2] * slant, e ? mul(color, edge * (kk ? 1 : .7)) : color)); } }
      for (let i = 0; i < n; i++) { const a = ids[i * 2], b = ids[i * 2 + 1], c = ids[i * 2 + 2], g = ids[i * 2 + 3]; m.face(a, c, g); if (k < P.length - 2 || (q & 1 ? rd : rw) > .001) m.face(a, g, b); } } }
  if (under) { m.a[3] = S.wood; const a = w / 2 - .35 * thick, b = d / 2 - .35 * thick, e = Math.min(a, under[0] / 2), f = Math.min(b, under[1] / 2), h = y + Math.min(rise * .25, (a - e) * .3); const g = (p, q, r, t) => m.quad(p, q, r, t, ceil), y0 = y + .01 + lift;
    g([cx - a, y0, cz + b], [cx - e, h, cz + f], [cx + e, h, cz + f], [cx + a, y0, cz + b]); g([cx + a, y0, cz - b], [cx + e, h, cz - f], [cx - e, h, cz - f], [cx - a, y0, cz - b]); g([cx + a, y0, cz + b], [cx + e, h, cz + f], [cx + e, h, cz - f], [cx + a, y0, cz - b]); g([cx - a, y0, cz - b], [cx - e, h, cz - f], [cx - e, h, cz + f], [cx - a, y0, cz + b]); }
}
/** Point on a smooth curve through pts, t from 0 to 1 (Catmull-Rom), and `curve` = n points along it. */
export function curve(pts, n) { const o = [], k = pts.length - 1; for (let i = 0; i <= n; i++) { const f = i / n * k, a = Math.min(k - 1, Math.floor(f)), t = f - a, p = [pts[Math.max(0, a - 1)], pts[a], pts[a + 1], pts[Math.min(k, a + 2)]]; o.push([0, 1, 2].map(j => .5 * (2 * p[1][j] + (p[2][j] - p[0][j]) * t + (2 * p[0][j] - 5 * p[1][j] + 4 * p[2][j] - p[3][j]) * t * t + (3 * p[1][j] - p[0][j] - 3 * p[2][j] + p[3][j]) * t ** 3))); } return o; }
