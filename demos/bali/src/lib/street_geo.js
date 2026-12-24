// Small shape helpers for street furniture: smooth tubes, lofts and picture cards. Works on mesh.js Mesh objects, in the worker and on the page.
import { uv } from './street_goods.js';
/** Small painted patterns of the "street" material (aux.w). NOTINT keeps a part of a prop out of its instance tint. */
export const PAT = { plain: 0, poleng: 1, stripe: 2, wood: 3, concrete: 4, gloss: 5, weave: 6, tin: 7, signal: 8, bamboo: 9 }, NOTINT = 128;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** Smooth surface through rows of rings P[i][j]. Rings are closed (first point repeated last). Normals come from the neighbours. color may be a function (i, j). */
export function grid(m, P, color) {
  const I = P.length, J = P[0].length, f = typeof color === 'function' ? color : () => color, id = P.map((row, i) => row.map((p, j) => {
    const dj = sub(row[j + 1] || row[1], row[j - 1] || row[J - 2]), di = sub(P[Math.min(I - 1, i + 1)][j], P[Math.max(0, i - 1)][j]), n = unit(cross(dj, di)); return m.v(...p, ...n, j / (J - 1), i / (I - 1), f(i, j)); }));
  for (let i = 0; i + 1 < I; i++) for (let j = 0; j + 1 < J; j++) { m.face(id[i][j], id[i][j + 1], id[i + 1][j + 1]); m.face(id[i][j], id[i + 1][j + 1], id[i + 1][j]); }
  return m;
}
/** Round tube through points. r: number or r(i / last). u runs around, v along in metres. */
export function tube(m, pts, r, color, seg = 6) {
  const n = pts.length, R = typeof r === 'function' ? r : () => r, id = []; let A = null, d = 0;
  pts.forEach((p, i) => { const T = unit(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])); A = A ? unit(sub(A, T.map(v => v * (A[0] * T[0] + A[1] * T[1] + A[2] * T[2])))) : unit(cross(Math.abs(T[1]) > .9 ? [0, 0, 1] : [0, 1, 0], T)); const B = cross(T, A), q = R(i / (n - 1)), row = []; if (i) d += Math.hypot(...sub(p, pts[i - 1]));
    for (let j = 0; j <= seg; j++) { const t = j / seg * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), v = [0, 1, 2].map(k => A[k] * c + B[k] * s); row.push(m.v(p[0] + v[0] * q, p[1] + v[1] * q, p[2] + v[2] * q, ...v, j / seg * q * 6.3, d, color)); } id.push(row); });
  for (let i = 0; i + 1 < n; i++) for (let j = 0; j < seg; j++) { m.face(id[i][j], id[i][j + 1], id[i + 1][j + 1]); m.face(id[i][j], id[i + 1][j + 1], id[i + 1][j]); } return m;
}
export const bar = (m, a, b, r, color, seg = 5) => tube(m, [a, b], r, color, seg);
/** Body along z: sections [z, y, halfWidth, halfHeight, power=2.6, x=0]. power 2 = round, 6 = boxy. */
export function loft(m, secs, color, seg = 10, caps = true) {
  const S = v => Math.sign(v), P = secs.map(([z, y, a, b, p = 2.6, x = 0]) => Array.from({ length: seg + 1 }, (_, j) => { const t = (j + .5) / seg * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); return [x + a * S(c) * Math.abs(c) ** (2 / p), y + b * S(s) * Math.abs(s) ** (2 / p), z]; })); grid(m, P, color);
  if (caps) for (const e of [0, 1]) { const q = P[e ? P.length - 1 : 0], s = secs[e ? secs.length - 1 : 0], col = typeof color === 'function' ? color(e ? P.length - 1 : 0, 0) : color, o = m.v(s[5] || 0, s[1], s[0], 0, 0, e ? 1 : -1, 0, 0, col), r = q.map(p => m.v(...p, 0, 0, e ? 1 : -1, p[0], p[1], col)); for (let j = 0; j < seg; j++) e ? m.face(o, r[j], r[j + 1]) : m.face(o, r[j + 1], r[j]); } return m;
}
/** Body standing up: sections [y, z, halfWidth, halfDepth, power=2.6, x=0] from bottom to top. */
export function loftY(m, secs, color, seg = 10, cap = true) {
  const S = v => Math.sign(v), P = secs.map(([y, z, a, b, p = 2.6, x = 0]) => Array.from({ length: seg + 1 }, (_, j) => { const t = (j + .5) / seg * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); return [x + a * S(c) * Math.abs(c) ** (2 / p), y, z - b * S(s) * Math.abs(s) ** (2 / p)]; })); grid(m, P, color);
  if (cap) { const q = P[P.length - 1], s = secs[secs.length - 1], o = m.v(s[5] || 0, s[0], s[1], 0, 1, 0, 0, 0, color), r = q.map(p => m.v(...p, 0, 1, 0, p[0], p[2], color)); for (let j = 0; j < seg; j++) m.face(o, r[j], r[j + 1]); } return m;
}
/** Wheel around the x axis at (x, y, z): tyre of radius r and width w with a hub. */
export function wheel(m, x, y, z, r, w, tyre = 0x1b1b1c, hub = 0x9a9ca0, seg = 10) {
  const rows = [[-w * .4, r * .68], [-w / 2, r * .95], [w / 2, r * .95], [w * .4, r * .68]].map(([dx, q]) => Array.from({ length: seg + 1 }, (_, j) => { const t = j / seg * Math.PI * 2; return [x + dx, y + Math.cos(t) * q, z + Math.sin(t) * q]; })); grid(m, rows, tyre);
  for (const s of [-1, 1]) { const o = m.v(x + s * w * .55, y, z, s, 0, 0, 0, 0, hub), e = Array.from({ length: seg + 1 }, (_, j) => { const t = j / seg * Math.PI * 2; return m.v(x + s * w * .3, y + Math.cos(t) * r * .67, z + Math.sin(t) * r * .67, s, 0, 0, 0, 0, hub); }); for (let j = 0; j < seg; j++) s > 0 ? m.face(o, e[j], e[j + 1]) : m.face(o, e[j + 1], e[j]); } return m;
}
/** A picture from the goods sheet on a quad: a b c d = bottom left, bottom right, top right, top left. */
export function card(m, name, a, b, c, d, color = 0xffffff) { const [u0, v0, u1, v1] = uv(name); return m.quad(a, b, c, d, color, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); }
/** Upright card centred on x,z with its bottom at y, turned by yaw, leaning back by `lean` metres at the top. */
export function stand(m, name, x, y, z, w, h, yaw = 0, lean = 0, color) { const c = Math.cos(yaw) * w / 2, s = Math.sin(yaw) * w / 2, lx = -Math.sin(yaw) * lean, lz = -Math.cos(yaw) * lean; return card(m, name, [x - c, y, z + s], [x + c, y, z - s], [x + c + lx, y + h, z - s + lz], [x - c + lx, y + h, z + s + lz], color); }
/** Flat card facing up. */
export const flat = (m, name, x, y, z, w, d, color) => card(m, name, [x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2], color);
