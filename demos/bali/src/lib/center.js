// Shared pieces for the landmarks in the middle of Ubud: a local frame that knows the site's axes, hero gates, roofs, sunken lotus ponds, paving.
// Runs in the tile worker: no three.js, no DOM. Uses the drawing helpers of the shared kit (kit_core.js).
import { S, LOTUS, SCROLL, KEY, BEADS, C, mul, mix, surf, sq, block, leaf, corners, blob, tube, roof, curve } from './kit_core.js';
import { padmasana } from './kit_figures.js';
import { TREES, farTree } from './flora_spec.js';
import { rng, hash2 } from '../world.js';
import { uvOf } from './center_atlas.js';
export { S, LOTUS, SCROLL, KEY, BEADS, C, mul, mix, sq, block, leaf, corners, blob, tube, roof, curve, rng, hash2 };
export const PARAS = 0x9b9488, NEW = 0xb3aa9a, BRICK = 0xa8614a, GRASS = 0x55762f;

/** A place with its own axes: x to the right along the front as seen from inside looking out, y up from the ground of the place, z towards the front. */
export class Frame {
  constructor(out, x, y, z, rot = 0, lod = 0, W = null) { Object.assign(this, { out, x, y, z, rot, lod, W, c: Math.cos(rot), s: Math.sin(rot) }); }
  /** Local to map coordinates. */
  w(x, z) { return [this.x + x * this.c + z * this.s, this.z - x * this.s + z * this.c]; }
  /** Ground at a local point, counted from the frame's own zero. */
  g(x, z) { return this.W.heightAt(...this.w(x, z)) - this.y; }
  sub(x, z, rot = 0, y = 0) { const [a, b] = this.w(x, z); return new Frame(this.out, a, this.y + y, b, this.rot + rot, this.lod, this.W); }
  /** Mesh writer in this frame. */
  m(mat = 'stone', x = 0, z = 0, rot = 0, y = 0) { const [a, b] = this.w(x, z); return surf(this.out.mesh(mat).at(a, this.y + y, b, this.rot + rot), 0); }
  /** Call a kit piece: f.kit(kit.bale, x, z, rot, options, y). */
  kit(fn, x, z, rot = 0, o = {}, y = 0) { const [a, b] = this.w(x, z); fn(this.out, a, this.y + y, b, this.rot + rot, o); }
  inst(n, x, y, z, rot = 0, s = 1, sy = 1, tint = 0xffffff, tx = 0, tz = 0) { const [a, b] = this.w(x, z); this.out.inst(n, a, this.y + y, b, this.rot + rot, s, sy, tint, tx, tz); }
  col(x, z, w, d, rot = 0) { if (this.lod) return; const [a, b] = this.w(x, z); this.out.collide(a, b, w, d, this.rot + rot); }
  post(x, z, r) { if (this.lod) return; const [a, b] = this.w(x, z); this.out.collide(a, b, r); }
  lamp(x, y, z, color = 0xffb868, power = 1) { if (this.lod > 1) return; const [a, b] = this.w(x, z); this.out.light(a, this.y + y, b, color, power); }
  /** Garden tree or plant from the shared plant list; turns into a flat picture far away. */
  tree(kind, x, z, s = 1, { y = 0, rot, sy = 1, tint = 0xffffff, hit = true } = {}) {
    const [a, b] = this.w(x, z), r = rot ?? hash2(a, b) * 6.28, t = TREES[kind]; if (!t) return;
    if (!this.lod) { this.out.inst(kind, a, this.y + y, b, r, s, sy, tint); if (hit && t.r) this.out.collide(a, b, t.r * s); }
    else if (t.h * s > (this.lod > 1 ? 9 : 2)) farTree(this.out.mesh('floraFar'), kind, a, this.y + y, b, r, s, sy, tint, hash2(b, a));
  }
}
/** Point reader for a printed picture on an upright board: centre x,y,z, size w x h, facing local +z turned by rot. back = also draw the back. */
export function print(m, name, x, y, z, w, h, rot = 0, { glow = 0, sway = 0, tint = 0xffffff, lean = 0 } = {}) {
  const [a, b, c, d] = uvOf(name), co = Math.cos(rot), si = Math.sin(rot), P = (u, v) => [x + u * w / 2 * co, y + v * h / 2, z - u * w / 2 * si + v * lean]; m.setAux(glow, 0, 0, 0);
  const n = [si, 0, co], q = [[-1, -1, a, b], [1, -1, c, b], [1, 1, c, d], [-1, 1, a, d]].map(([u, v, s, t]) => { m.a[1] = v < 0 ? sway : 0; return m.v(...P(u, v), ...n, s, t, tint); }); m.face(q[0], q[1], q[2]); m.face(q[0], q[2], q[3]);
}
/** Sheet lying flat (carpet, cloth on a table). */
export function sheet(m, name, x, y, z, w, d, tint = 0xffffff, turn = false) { const [a, b, c, e] = uvOf(name); m.setAux(); const uv = turn ? [[a, b], [a, e], [c, e], [c, b]] : [[a, b], [c, b], [c, e], [a, e]], q = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([u, v], i) => m.v(x + u * w / 2, y, z + v * d / 2, 0, 1, 0, ...uv[i], tint)); m.face(q[0], q[1], q[2]); m.face(q[0], q[2], q[3]); }

/** Flat or draped floor over a local rectangle. Follows the ground when drape is set. mat code: S.slab paving, or grass through colour. */
export function floor(f, x0, z0, x1, z1, y, { s = S.slab, c = PARAS, mat = 'stone', drape = 0, glow = null } = {}) {
  const m = f.m(glow ? 'lmLit' : mat), nx = drape ? Math.max(1, Math.round((x1 - x0) / drape)) : 1, nz = drape ? Math.max(1, Math.round((z1 - z0) / drape)) : 1; m.a[3] = s; const id = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz; if (glow) m.a[0] = glow(x, z); id.push(m.v(x, y + (drape ? f.g(x, z) : 0), z, 0, 1, 0, x, -z, c)); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = id[j * (nx + 1) + i], b = a + 1, c2 = a + nx + 1, d = c2 + 1; m.face(a, c2, d); m.face(a, d, b); } m.a[0] = 0;
}
/** Lawn: a soft, slightly uneven green sheet with small tufts. hole = [x0, z0, x1, z1] leaves a gap, for a pond. tufts = 0 for courts that nobody can enter. */
export function lawn(f, x0, z0, x1, z1, y = .05, hole = null, tufts = 1) {
  if (hole) { const [a, b, c, d] = hole; for (const q of [[x0, z0, x1, b], [x0, d, x1, z1], [x0, b, a, d], [c, b, x1, d]]) if (q[2] > q[0] && q[3] > q[1]) lawn(f, ...q, y, null, tufts); return; }
  const m = f.m('lmLeaf'), st = tufts ? 2.4 : 5, nx = Math.max(1, Math.round((x1 - x0) / st)), nz = Math.max(1, Math.round((z1 - z0) / st)), id = []; m.setAux(0, 0, 255, 0);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz, [a, b] = f.w(x, z), h = hash2(a, b), edge = !i || !j || i === nx || j === nz; id.push(m.v(x, y + Math.max(0, f.g(x, z)) + (edge ? 0 : .02 + h * .04), z, (h - .5) * .2, 1, (hash2(b, a) - .5) * .2, 0, 0, mix(0x4e652a, 0x74883a, h))); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = id[j * (nx + 1) + i], b = a + 1, c = a + nx + 1, d = c + 1; m.face(a, c, d); m.face(a, d, b); }
  const r = rng(Math.abs(f.x * 31 + x0 * 7 + z0 * 131) | 0), n = Math.min(400, (x1 - x0) * (z1 - z0) * .7 * tufts | 0); m.setAux(0, 10, 0, 0); for (let i = 0; i < n; i++) { const x = x0 + .1 + r() * (x1 - x0 - .2), z = z0 + .1 + r() * (z1 - z0 - .2), k = .07 + r() * .1, t = mix(0x3f5f26, 0x86a04a, r()), a = r() * 6.3, c = Math.cos(a) * .05, q = Math.sin(a) * .05; m.tri([x - c, y, z - q], [x + c, y, z + q], [x + q * .8, y + k, z - c * .8], t); m.tri([x - q, y, z + c], [x + q, y, z - c], [x - c * .9, y + k * .8, z - q * .9], mul(t, .85)); }
}
/** Paving from a building's front (z0) to the edge of the pavement, whatever shape the road has. Straight sides, follows the ground. */
export function apron(f, x0, x1, z0, { road = 1.75, max = 12, step = 1, y = .09, c = NEW } = {}) {
  const { W } = f, top = (x, z) => Math.max(f.g(x, z), f.g(x - .4, z - .4), f.g(x + .4, z - .4), f.g(x - .4, z + .4), f.g(x + .4, z + .4)), nx = Math.max(1, Math.round((x1 - x0) / step)), E = []; let far = 0; for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx; let z = z0; while (z < z0 + max && W.roadDist(...f.w(x, z + .3), road + 1) > road) z += .3; E.push(z); far = Math.max(far, z - z0); }
  const nz = Math.max(1, Math.round(far / step)), m = f.m(), id = []; m.a[3] = S.slab; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx, z = z0 + (E[i] - z0) * j / nz; id.push(m.v(x, top(x, z) + y, z, 0, 1, 0, x, -z, c)); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = id[j * (nx + 1) + i], b = a + 1, d = a + nx + 1; m.face(a, d, d + 1); m.face(a, d + 1, b); } m.a[3] = 0;
}
/** Draw kit pieces so that floodlights reach them in the evening: everything fn writes goes to the lit stone, brightest at the foot. h = height where the light has faded. */
export function lit(f, glow, h, fn) {
  const M = f.out.meshes, s = M.stone, m = f.out.mesh('lmLit'), n = m.n, y0 = f.y; M.stone = m; fn(); if (s) M.stone = s; else delete M.stone;
  for (let i = n; i < m.n; i++) if (!m.aux[i * 4]) m.aux[i * 4] = glow * Math.max(.12, 1 - (m.pos[i * 3 + 1] - y0) / h);
}
/** Low clipped hedge or flower bed along a line, as a row of leafy tufts. */
export function hedge(f, x0, z0, x1, z1, { h = .55, c = 0x35571f, flowers = 0, step = .42, y = 0 } = {}) {
  const m = f.m('lmLeaf'), L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / step)), r = rng((f.x + x0) * 31 + z0 * 7 + 5);
  for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n + (r() - .5) * .14, z = z0 + (z1 - z0) * i / n + (r() - .5) * .14, k = h * (.8 + r() * .5), g = y + Math.max(0, f.g(x, z)); m.setAux(0, 18, 0, 0);
    for (let q = 0; q < 7; q++) { const a = q * .9 + r() * .6, l = k * (.55 + r() * .5), ox = Math.cos(a), oz = Math.sin(a), w = l * .3, t = mix(c, 0x86a548, r() * .55), b = [x, g, z], e = [x + ox * l * .55, g + k * (.75 + r() * .5), z + oz * l * .55]; m.tri(b, [x + ox * l * .4 - oz * w, g + k * .5, z + oz * l * .4 + ox * w], e, t); m.tri(b, e, [x + ox * l * .4 + oz * w, g + k * .5, z + oz * l * .4 - ox * w], mul(t, .8)); }
    if (flowers && r() < .7) for (let q = 0; q < 2; q++) { const a = r() * 6.3, X = x + Math.cos(a) * k * .3, Z = z + Math.sin(a) * k * .3, Y = g + k * (.95 + r() * .25), s = .06; m.tri([X - s, Y, Z], [X + s, Y, Z + s], [X, Y + s, Z - s], flowers); m.tri([X, Y, Z + s], [X + s, Y + s, Z], [X - s, Y, Z - s], mul(flowers, .85)); }
  }
}

// ---------------------------------------------------------------- gates
const CORNICE = [[.07, .06], [.16, 0, SCROLL], [.05, .07], [.13, .05, LOTUS], [.06, .05], [.05, 0], [.03, -.1]], NECK = [[.05, .05], [.1, .04, LOTUS], [.05, .05], [.05, 0], [.02, -.07]];
/** One upright block of a gate: moulded foot, brick field with carved corner posts, cornice and a stepped crown with stone flames. Returns the height of its top. */
export function mass(m, cx, cz, w, d, y, h, { flat = 0, crown = 3, rise = .62, shrink = .72, brick = BRICK, stone = PARAS, foot = true, tip = true, sides = 'fbrl', glow = 0 } = {}) {
  m.a[0] = glow; let e = 0, t = y; const G0 = glow; const O = { flat, cap: false, color: stone, sides };
  if (foot) [t, e] = sq(m, cx, cz, w, d, y, .2, [[.2, 0, S.paras], [.05, -.05], [.17, 0, LOTUS], [.06, -.08], [.07, 0, S.paras], [.04, -.07]], O);
  const top = y + h, field = top - .4 - t; sq(m, cx, cz, w, d, t, 0, [[field, 0, S.brick, brick]], O);
  const pw = Math.min(.34, w * .2), px = w / 2 - pw / 2 + .03, pz = d / 2 - .1; m.a[3] = S.relief;
  for (const a of [-1, 1]) if (a !== flat) { for (const b of [-1, 1]) if (sides.includes(b > 0 ? 'f' : 'b')) block(m, cx + a * px, t, cz + b * pz, pw, field, .28, S.relief, stone, 'tb'); block(m, cx + a * (w / 2 + .02), t + field * .36, cz, .1, field * .28, d * .42, S.relief, stone, 'b'); }
  if (w > 1.1 && h > 2) for (const b of [-1, 1]) if (sides.includes(b > 0 ? 'f' : 'b')) block(m, cx, t + field * .3, cz + b * (d / 2 + .01), w * .34, field * .36, .12, S.relief, stone, '');
  [t, e] = sq(m, cx, cz, w, d, t + field, 0, CORNICE, { ...O, cap: true });
  let W = w, D = d; const lw = Math.min(.5, w * .3); corners(m, cx, cz, W / 2 + .06, D / 2 + .06, t - .04, lw * 1.5, lw, stone, { flat });
  for (let i = 0; i < crown; i++) {
    m.a[0] = G0 * (1 - i * .13); const nw = W * shrink, nd = D * Math.max(shrink, .78), r = rise * (1 - i * .09), cc = flat ? cx + flat * (w - nw) / 2 : cx, f0 = { ...O }; const k = Math.min(.44, nw * .34);
    if (i < crown - 1 || nw > .5) { if (sides.includes('f')) leaf(m, cc, t - .02, cz + nd / 2 + .08, 0, 1, k * 1.3, k * 1.25, stone, 0); if (sides.includes('b')) leaf(m, cc, t - .02, cz - nd / 2 - .08, 0, -1, k * 1.3, k * 1.25, stone, 0); }
    [t, e] = sq(m, cc, cz, nw, nd, t, .04, [[.07, 0, S.paras], [.03, -.04], [Math.max(.1, r - .5), 0, S.brick, brick], ...NECK], { ...f0, cap: true });
    corners(m, cc, cz, nw / 2 + .04, nd / 2 + .04, t - .03, k * 1.5, k, stone, { flat }); if (nw > 1.5) for (const a of flat ? [-flat] : [-1, 1]) { leaf(m, cc + a * (nw / 2 + .05), t - .03, cz, a, 0, k * 1.3, k, stone); for (const b of [-1, 1]) leaf(m, cc + a * nw * .27, t - .03, cz + b * (nd / 2 + .04), a * .3, b, k * 1.15, k * .8, stone); } W = nw; D = nd; cx = cc; w = nw;
  }
  if (tip) { const r = Math.min(W, D) * .3; if (!flat) { m.a[3] = 0; m.lathe(cx, cz, [[r * 1.3, t], [r * 1.35, t + r * .5], [r * .6, t + r * .8], [r * .95, t + r * 1.5], [r * .75, t + r * 2.1], [r * .3, t + r * 2.6], [.01, t + r * 4]], stone, 8); t += r * 4; } }
  return t;
}
/** Two carved door leaves with frame, gold studs and pull rings. Opening w x h, standing on y, face at z. */
export function door(m, x, y, z, w, h, { glow = 0, c = C.red } = {}) {
  m.a[0] = glow; block(m, x, y, z - .1, w + .3, h + .15, .1, S.wood, C.dark, 'bn'); for (const s of [-1, 1]) { block(m, x + s * (w / 2 + .07), y, z, .15, h + .12, .16, S.prada, c, 'bn'); block(m, x + s * w / 4, y + .03, z - .02, w / 2 - .04, h - .04, .07, S.prada, 0x9c2a18, 'bn'); block(m, x + s * w / 4, y + h * .3, z + .02, w * .3, h * .5, .06, S.gold, C.gold, 'bn'); block(m, x + s * w / 4, y + h * .34, z + .05, w * .2, h * .42, .04, S.prada, c, 'bn'); blob(m, x + s * .09, y + h * .47, z + .08, .045, .07, .03, C.gold, S.gold, 6, 3); }
  block(m, x, y, z + .03, .07, h, .06, S.gold, C.gold, 'bn'); block(m, x, y + h, z, w + .3, .16, .18, S.gold, C.gold, 'n'); m.a[0] = 0;
}
/** Bhoma: the guardian face above a gate door, with hands spread and a crown of leaves. s = width of the face with hands. */
export function bhoma(m, x, y, z, s = 2, c = PARAS, { glow = 0 } = {}) {
  m.a[0] = glow; const u = s / 2, B = (X, Y, Z, a, b, d, col = c, seg = 8, r = 5, k = 0) => blob(m, x + X * u, y + Y * u, z + Z * u, a * u, b * u, d * u, col, k, seg, r), d = mul(c, .82);
  B(0, .32, .08, .40, .36, .28); B(-.2, .2, .22, .17, .15, .16); B(.2, .2, .22, .17, .15, .16); B(0, .06, .2, .3, .13, .2, d);
  for (const q of [-1, 1]) {
    B(q * .17, .42, .29, .1, .085, .09, mix(c, 0xffffff, .12), 8, 5); B(q * .17, .412, .368, .034, .034, .02, mul(c, .55), 6, 3);
    tube(m, [[-.02, .52, .36], [.1, .6, .38], [.24, .59, .34], [.38, .48, .22]].map(p => [x + q * p[0] * u, y + p[1] * u, z + p[2] * u]), t => (.055 - .03 * t) * u, d, 0, 5);
    leaf(m, x + q * .24 * u, y - .02 * u, z + .33 * u, 0, 1, -.2 * u, .1 * u, 0xe9e2d0, 0, .5); leaf(m, x + q * .42 * u, y + .2 * u, z + .1 * u, q, .2, .42 * u, .26 * u, c, 0, .7);   // tusk, ear
    B(q * .74, .2, .12, .15, .17, .1); for (let i = 0; i < 4; i++) { const a = -.5 + i * .36; tube(m, [[.72 + i * .05, .3, .14], [.7 + Math.sin(a) * .2 + i * .04, .44, .2], [.72 + Math.sin(a) * .3 + i * .04, .54, .16]].map(p => [x + q * p[0] * u, y + p[1] * u, z + p[2] * u]), t => (.045 - .02 * t) * u, c, 0, 5); }
    tube(m, [[.4, .02, .05], [.6, -.04, .1], [.74, .1, .1]].map(p => [x + q * p[0] * u, y + p[1] * u, z + p[2] * u]), .09 * u, c, 0, 6);
    for (let i = 0; i < 3; i++) leaf(m, x + q * (.2 + i * .24) * u, y + (.62 - i * .1) * u, z + .02, q * .8, .6, (.5 - i * .08) * u, .32 * u, c, 0, .4);
  }
  B(0, .3, .36, .1, .09, .1); for (let i = -2; i <= 2; i++) block(m, x + i * .075 * u, y + .02 * u, z + .36 * u, .06 * u, .08 * u, .05 * u, 0, 0xe9e2d0, 'tn');
  leaf(m, x, y + .62 * u, z + .1, 0, 1, .74 * u, .46 * u, c, 0, .35); m.a[0] = 0;
}
/** Stairs climbing towards local -z from z (front of the lowest step), with stone cheeks that end in a curl. Returns the z of the top edge. */
export function stairs(m, x, z, w, rise, { n = Math.max(1, Math.round(rise / .17)), run = .3, cheek = .42, c = PARAS, y = 0 } = {}) {
  for (let i = 0; i < n; i++) { const h = rise * (i + 1) / n; block(m, x, y, z - run * (i + .5), w, h, run + (i < n - 1 ? .02 : 0), S.slab, mul(c, i % 2 ? .96 : 1.03), i ? 'bn' : 'bn'); }
  if (cheek) for (const s of [-1, 1]) { const X = x + s * (w / 2 + cheek / 2), L = run * n; m.a[3] = 0; const a = X - cheek / 2, b = X + cheek / 2, y0 = y + .42, y1 = y + rise + .3, zf = z + .15, zb = z - L;
    m.quad([a, y, zf], [b, y, zf], [b, y0, zf], [a, y0, zf], c); m.quad([a, y0, zf], [b, y0, zf], [b, y1, zb], [a, y1, zb], c); m.quad([b, y, zf], [b, y, zb], [b, y1, zb], [b, y0, zf], c); m.quad([a, y, zb], [a, y, zf], [a, y0, zf], [a, y1, zb], c);
    tube(m, [[X, y0 + .5, zf - .5], [X, y0 + .42, zf - .1], [X, y0 + .1, zf + .16], [X, y + .1, zf + .1], [X, y + .12, zf - .1]], t => .2 - t * .09, c, 0, 6); }
  return z - run * n;
}
/** Great roofed gate (kori agung) drawn by hand for the main temples: carved gold doors, Bhoma, stepped wings and a crown of five or more storeys. Front = +z, centred on the frame. */
export function kori(f, { w = 4.2, d = 2.6, base = 1.3, body = 4.7, crown = 5, wings = [[1.7, 3.5, 2], [1.3, 2.3, 2]], dw = 1.35, dh = 2.7, brick = BRICK, stone = PARAS, glow = 0, step = 3.2, back = true, rise = .98 } = {}) {
  const M = glow ? 'lmLit' : 'stone', m = f.m(M); let W = w; for (const q of wings) W += q[0] * 2; const D = d + .9, run = .3, n = Math.round(base / .17);
  // platform with stairs in front and behind
  m.a[0] = glow * .6; sq(m, 0, 0, W + 1, D, -.6, .16, [[.75, 0, S.paras], [.05, -.05], [base - .55, 0, S.brick, brick], [.08, .06], [.16, 0, KEY], [.07, .07], [.09, 0]], { cap: true, color: stone });
  m.a[0] = glow * .6; stairs(m, 0, D / 2 + run * n, step, base, { n, c: stone }); if (back) stairs(f.m(M, 0, 0, Math.PI), 0, D / 2 + run * n, step, base, { n, c: stone }); f.m(M).a[0] = 0;
  // wings, lowest outside
  let x = w / 2; wings.forEach(([ww, h, cr], i) => { for (const s of [-1, 1]) mass(m, s * (x + ww / 2), 0, ww + .04, d * (.8 - i * .14), base, h, { crown: cr, flat: -s, brick, stone, rise: .52, tip: false, glow }); x += ww; });
  const top = mass(m, 0, 0, w, d, base, body, { crown, rise: rise, shrink: .79, brick, stone, glow });
  for (const q of back ? [0, Math.PI] : [0]) { const p = f.m(M, 0, 0, q), z = d / 2; p.a[0] = glow; // portal: three nested frames, lintel, doors
    for (const s of [-1, 1]) { sq(p, s * (dw / 2 + .55), z + .02, .62, .74, base, .06, [[.18, 0, S.paras], [.05, -.04], [dh - .15, 0, S.relief], [.08, .05], [.14, 0, LOTUS], [.06, .06], [.08, 0]], { color: stone, sides: 'frl' }); block(p, s * (dw / 2 + .16), base, z + .16, .2, dh + .1, .3, S.carved, mul(stone, 1.06), 'bn'); leaf(p, s * (dw / 2 + .6), base + dh + .4, z + .4, s * .5, .85, .75, .5, stone); }
    block(p, 0, base, z + .02, dw + .3, .1, .9, S.slab, stone); sq(p, 0, z + .05, dw + 1.5, .68, base + dh + .16, 0, [[.06, .05], [.24, 0, SCROLL], [.07, .08], [.16, .05, LOTUS], [.07, .04], [.06, -.02], [.16, -.3], [.16, 0, S.carved], [.06, .06], [.06, 0]], { color: stone, sides: 'frl' });
    door(p, 0, base + .1, z + .14, dw, dh, { glow: glow ? glow * 1.6 : 0 }); if (!q) bhoma(p, 0, base + dh + 1.06, z + .42, Math.min(2.5, w * .56), mul(stone, 1.04), { glow }); f.m(M); }
  f.m(M).a[0] = 0; f.col(0, 0, W + 1, D); f.col(0, D / 2 + run * n / 2, step + .9, run * n); return { top, W: W + 1, D };
}
/** Tall ornate wall between two local points: stone foot, brick field with carved panels, cornice and a row of stone flames. */
export function carvedWall(f, x0, z0, x1, z1, { h = 2.6, t = .5, panel = 2.4, leaves = 1.6, brick = BRICK, stone = PARAS, glow = 0, both = true, drop = .8 } = {}) {
  const L = Math.hypot(x1 - x0, z1 - z0), rot = Math.atan2(x1 - x0, z1 - z0) - Math.PI / 2, m = f.m(glow ? 'lmLit' : 'stone', (x0 + x1) / 2, (z0 + z1) / 2, rot), sides = both ? 'fbrl' : 'frl'; m.a[0] = glow; f.col((x0 + x1) / 2, (z0 + z1) / 2, L, t, rot);
  sq(m, 0, 0, L, t, -drop, .12, [[drop + .34, 0, S.paras], [.05, -.04], [.15, 0, LOTUS], [.05, -.06], [h - 1.06, 0, S.brick, brick], [.05, .05], [.15, 0, SCROLL], [.06, .07], [.1, 0, S.paras], [.06, -.1], [.1, -.1]], { color: stone, sides });
  const n = Math.max(1, Math.round(L / panel)), ph = h - 1.25; for (let i = 0; i < n; i++) for (const s of both ? [1, -1] : [1]) { const x = (i + .5) / n * L - L / 2; block(m, x, .62, s * t / 2, Math.min(1.5, L / n * .6), ph, .12, S.relief, mul(stone, 1.03), s > 0 ? 'bn' : 'bs'); if (i) block(m, i / n * L - L / 2, .54, s * t / 2, .3, h - 1.06, .16, S.relief, stone, s > 0 ? 'tbn' : 'tbs'); }
  const k = leaves ? Math.max(1, Math.round(L / leaves)) : 0; for (let i = 0; i < k; i++) leaf(m, (i + .5) / k * L - L / 2, h + .02, 0, 0, 1, .42, .4, stone, 0, .3); m.a[0] = 0;
}
/** Small split gate made of two upright halves with stepped crowns: for openings inside a compound. gap = opening, h = height. The stone keeps bikes out, the opening is free. */
export function splitGate(f, x, z, rot = 0, { gap = 1.5, h = 4.2, w = h * .3, d = h * .2, brick = BRICK, stone = PARAS } = {}) {
  const p = f.sub(x, z, rot), m = p.m(), b = h * .56; for (const s of [-1, 1]) { mass(m, s * (gap / 2 + w / 2), 0, w, d, -.3, b + .3, { crown: 4, flat: -s, rise: h * .125, shrink: .7, brick, stone, tip: false }); sq(m, s * (gap / 2 + w * 1.3), 0, w * .6, d * .8, -.3, .05, [[b * .62 + .3, 0, S.brick, brick], [.06, .07], [.14, 0, LOTUS], [.06, -.06], [.24, -.16]], { color: stone }); p.col(s * (gap / 2 + w * .8), 0, w * 1.6, d); }
}
/** Lighter gate for inner courts: a roofed block with a gilded door, two low shoulders and a few steps. h = total height. back = also dress the far side. lite = plain faces, for places nobody can enter. */
export function innerGate(f, x, z, rot = 0, { h = 6, dw = 1.05, dh = 2.1, brick = BRICK, stone = PARAS, back = true, lite = false } = {}) {
  const p = f.sub(x, z, rot), m = p.m(), w = dw + 1.5, b = .4, body = dh + .95; p.col(0, 0, w + 2, 1.6);
  if (lite) { // same outline, plain faces: for courts behind a wall
    sq(m, 0, 0, w + 2, 1.5, -.5, .06, [[.9, 0, S.paras]], { color: stone }); let y = b + body, W = w, D = 1.3; sq(m, 0, 0, w, 1.3, b, 0, [[body - .4, 0, S.brick, brick], [.08, .1], [.2, 0, LOTUS], [.12, .06]], { color: stone }); const k = (h - b - body) / 3.9;
    for (const s of [-1, 1]) { sq(m, s * (w / 2 + .45), 0, .92, 1, b, 0, [[body * .62 - .3, 0, S.brick, brick], [.08, .08], [.16, 0, SCROLL], [.06, -.05], [.4, -.25]], { color: stone }); block(m, 0, b, s * .68, dw + .7, dh + .3, .14, S.relief, stone, s > 0 ? 'bn' : 'bs'); block(m, 0, b, s * .74, dw, dh, .1, S.prada, C.red, s > 0 ? 'bn' : 'bs'); }
    for (let i = 0; i < 3; i++) { corners(m, 0, 0, W / 2 + .1, D / 2 + .1, y - .03, .6 - i * .12, .36 - i * .07, stone); W *= .72; D *= .78; sq(m, 0, 0, W, D, y, 0, [[k - .32, 0, S.brick, brick], [.06, .08], [.18, 0, LOTUS], [.08, -.06]], { color: stone }); y += k; } m.a[3] = 0; m.taper(0, y, 0, .5, .5, y + k * .9, .03, .03, stone, false); return; }
  sq(m, 0, 0, w + 2, 1.5, -.5, .1, [[.62, 0, S.paras], [.05, -.03], [.13, 0, KEY], [.1, .04]], { color: stone }); const F = back ? [0, Math.PI] : [0]; for (const q of F) stairs(p.m('stone', 0, 0, q), 0, .75 + .84, dw + .7, b, { n: 2, run: .3, cheek: .24, c: stone });
  p.m(); mass(m, 0, 0, w, 1.3, b, body, { crown: 3, rise: (h - b - body) / 3.9, brick, stone, foot: false }); for (const s of [-1, 1]) mass(m, s * (w / 2 + .45), 0, .92, 1, b, body * .62, { crown: 1, flat: -s, rise: .4, brick, stone, foot: false, tip: false });
  for (const q of F) { const g = p.m('stone', 0, 0, q); for (const s of [-1, 1]) block(g, s * (dw / 2 + .26), b, .68, .26, dh + .1, .26, S.relief, stone, 'bn'); sq(g, 0, .66, dw + .9, .3, b + dh + .1, 0, [[.05, .05], [.18, 0, SCROLL], [.06, .06], [.05, 0], [.2, -.2, S.carved]], { color: stone, sides: 'frl' }); door(g, 0, b, .72, dw, dh); }
}
/** Free-standing gate pillar with a stepped crown and a lamp niche. */
export function pillar(f, x, z, { w = .95, h = 2.3, crown = 3, brick = BRICK, stone = PARAS, y = 0 } = {}) { const m = f.m('stone', x, z, 0, y); mass(m, 0, 0, w, w, -.5, h + .5, { crown, brick, stone, rise: .42, foot: false }); sq(m, 0, 0, w, w, -.1, .14, [[.34, 0, S.paras], [.05, -.05], [.14, 0, LOTUS], [.06, -.07]], { cap: false, color: stone }); f.col(x, z, w + .2, w + .2); }

/** Padmasana seen over a wall: the kit's light one with its stone flames, white and yellow cloth and golden sun. h = height. */
export function throne(f, x, z, rot, h) {
  f.kit(padmasana, x, z, rot, { h, lod: Math.max(1, f.lod) }); if (f.lod) return; const m = f.m('stone', x, z, rot), k = h / 100, zb = -13 * k;
  corners(m, 0, 0, 23 * k, 23 * k, 35 * k, 10 * k, 6 * k, PARAS); for (const s of [-1, 1]) for (const [a, y, l] of [[14, 68, 12], [14, 82, 9], [8, 94, 7]]) leaf(m, s * a * k, y * k, zb, s, 0, l * k, l * .55 * k, PARAS); for (const s of [-1, 1]) block(m, s * 13.4 * k, 58 * k, 0, 3.6 * k, 8 * k, 26 * k, S.carved, PARAS, 'b');
  block(m, 0, 74 * k, zb + 3.2 * k, 9 * k, 11 * k, .6 * k, S.gold, C.gold, 'n'); sq(m, 0, 0, 33 * k, 33 * k, 46 * k, 0, [[5 * k, 0, S.weave, C.white], [2 * k, .5 * k, S.weave, C.yellow]], { cap: false });
}

// ---------------------------------------------------------------- roofs and halls
/** Clay-tile hip roof with ridge caps, curled corner ends and a finial. w, d = eaves. ridge = length of the ridge along x (0 for a pyramid). flatTop [w, d] cuts it for a second tier. */
export function tiles(f, x, z, w, d, y, rise, { ridge = Math.max(0, w - d), cut = null, c = C.tile, over = [w * .7, d * .7], trim = true, thick = .16, lift = .08, sag = .12, deco = 1, lite = false } = {}) {
  const [rw, rd] = cut || [ridge, 0], m = f.m('roofTile', x, z); m.setAux(); roof(m, 0, 0, w, d, y, rise, { rw, rd, thick, sag, lift, n: 2, rows: lite ? 1 : 2, color: c, s: 0, under: null, round: 0, edge: .8 });
  const q = f.m('stone', x, z), a = w / 2 - .06, b = d / 2 - .06, e = Math.min(a, over[0] / 2), g = Math.min(b, over[1] / 2), h = y + Math.min(rise * .3, .9), y0 = y + .01; q.a[3] = S.wood; const cc = 0x4a3324;
  q.quad([-a, y0, b], [-e, h, g], [e, h, g], [a, y0, b], cc); q.quad([a, y0, -b], [e, h, -g], [-e, h, -g], [-a, y0, -b], cc); q.quad([a, y0, b], [e, h, g], [e, h, -g], [a, y0, -b], cc); q.quad([-a, y0, -b], [-e, h, -g], [-e, h, g], [-a, y0, b], cc);
  if (!trim) return y + rise; const rc = mul(c, .72), t = y + thick, P = (u, v, k) => [u * (w / 2 + (rw / 2 - w / 2) * k), t + (rise - thick) * (k * (1 - sag) + k * k * sag) + .05 + lift * (1 - k) ** 2, v * (d / 2 + (rd / 2 - d / 2) * k)];
  for (const u of [-1, 1]) for (const v of [-1, 1]) { tube(q, [P(u, v, 0), P(u, v, .5), P(u, v, 1)], .1, rc, 0, 4); if (deco) { const n = Math.SQRT1_2, p = P(u, v, 0); leaf(q, p[0] - u * .1, p[1] - .04, p[2] - v * .1, u * n, v * n, .5 * deco, .34 * deco, mul(c, .9), 0, .8); } }
  const top = y + rise + .05; if (cut) return y + rise; if (rw > .3) { tube(q, [[-rw / 2, top, 0], [rw / 2, top, 0]], .13, rc, 0, 5); for (const u of [-1, 1]) leaf(q, u * rw / 2, top, 0, u, 0, .6 * deco, .4 * deco, mul(c, .9), 0, .5); }
  q.a[3] = 0; if (lite) q.taper(0, top - .05, 0, .3, .3, top + .7, .03, .03, mul(c, .95), false); else if (deco) q.lathe(0, 0, [[.2, top], [.24, top + .12], [.1, top + .22], [.17, top + .4], [.12, top + .55], [.05, top + .68], [.01, top + .95]].map(([r, h2]) => [r * deco, top + (h2 - top) * deco]), mul(c, .95), 7); return top;
}
/** Timber post with stone foot, carved gold collar and brackets under the beam. */
export function post(m, x, z, y, h, t = .16, { gold = true, glow = 0, foot = .34, c = C.wood, lite = false } = {}) {
  if (lite) { block(m, x, y, z, t, h, t, S.wood, c, 'tb'); block(m, x, y + h - .34, z, t + .1, .3, t + .1, S.prada, C.red, 'tb'); return; } m.a[0] = glow; if (foot) sq(m, x, z, t * 1.5, t * 1.5, y, .08, [[foot * .4, 0, S.paras], [foot * .25, -.05], [foot * .35, 0]], { cap: true, color: PARAS });
  block(m, x, y + foot * .9, z, t, h - foot * .9, t, S.wood, c, 'tb'); if (gold) { block(m, x, y + h * .36, z, t + .04, h * .16, t + .04, S.prada, C.red, 'tb'); block(m, x, y + h - .34, z, t + .1, .3, t + .1, S.prada, C.red, 'tb'); block(m, x, y + h * .52, z, t + .05, .05, t + .05, S.gold, C.gold, ''); } m.a[0] = 0;
}
/** Rectangular beam ring on top of posts. */
export function beams(m, w, d, y, t = .2, { gold = true, glow = 0, c = C.wood } = {}) { m.a[0] = glow; for (const s of [-1, 1]) { block(m, 0, y, s * d / 2, w + .3, t, .16, gold ? S.prada : S.wood, gold ? C.red : c, ''); block(m, s * w / 2, y, 0, .16, t, d + .3, gold ? S.prada : S.wood, gold ? C.red : c, ''); } m.a[0] = 0; }
/** Raised platform of brick and carved stone with a slab floor. */
export function plinth(f, x, z, w, d, h, { brick = BRICK, stone = PARAS, solid = true, lite = false } = {}) { const m = f.m('stone', x, z); if (lite) sq(m, 0, 0, w, d, -.6, .06, [[.52 + h, 0, S.brick, brick], [0, .08], [.08, 0]], { color: stone }); else sq(m, 0, 0, w, d, -.6, .12, [[.7, 0, S.paras], [.04, -.05], [Math.max(.05, h - .38), 0, S.brick, brick], [.05, .05], [.12, 0, KEY], [.05, .06], [.02, 0, S.slab]], { color: stone }); if (solid) f.col(x, z, w + .2, d + .2); }
/** Palace pavilion with carved gold posts. back = close the back and half the sides with a painted brick wall and a door. lite = roof and outline only a little simpler, posts and base plain: for courts nobody can enter. */
export function pavilion(f, x, z, rot, { w = 8, d = 5.4, base = .8, h = 2.9, nx = 4, nz = 3, back = true, rise = 2.5, roofC = C.tile, glow = 0, doorC = C.red, stairW = 2, lite = false } = {}) {
  const p = f.sub(x, z, rot), M = glow ? 'lmLit' : 'stone'; plinth(p, 0, 0, w, d, base, { lite }); if (!lite) stairs(p.m(), 0, d / 2 + .12 + Math.round(base / .17) * .28, stairW, base, { run: .28 });
  const q = p.m(M), pw = w - .7, pd = d - .7; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { if (back && j === 0) continue; if (i && i < nx - 1 && j && j < nz - 1) continue; post(q, (i / (nx - 1) - .5) * pw, (j / (nz - 1) - .5) * pd, base, h, .17, { glow, lite }); }
  if (back && lite) { block(q, 0, base, -pd / 2, pw + .2, h, .3, S.brick, BRICK, 'tb'); for (const s of [-1, 1]) block(q, s * pw / 2, base, -pd * .28, .3, h, pd * .44, S.brick, BRICK, 'tb'); block(q, 0, base, -pd / 2 + .2, 1.4, 2.3, .1, S.prada, doorC, 'bn'); }
  else if (back) { const bz = -pd / 2, bh = h; block(q, 0, base, bz, pw + .2, bh, .3, S.brick, BRICK, 'tb'); for (const s of [-1, 1]) { block(q, s * pw / 2, base, bz + pd * .22, .3, bh, pd * .44, S.brick, BRICK, 'tb'); block(q, s * pw / 2, base, bz, .42, bh, .42, S.relief, PARAS, 'tb'); block(q, s * pw * .27, base + .8, bz + .17, 1, 1.25, .08, S.prada, doorC, 'n'); block(q, s * pw * .27, base + .92, bz + .21, .74, 1, .05, S.wood, 0x2a1b12, 'n'); } door(q, 0, base + .05, bz + .22, 1.05, 2.1, { glow }); sq(q, 0, bz + .16, 1.7, .2, base + 2.3, 0, [[.05, .05], [.16, 0, SCROLL], [.06, .08], [.05, 0], [.12, -.12, S.prada, C.red]], { sides: 'frl' }); sq(q, 0, bz, pw + .2, .3, base, .05, [[.3, 0, S.paras], [.05, -.05]], { cap: false }); }
  beams(p.m(M), pw, pd, base + h - .02, .26, { glow }); tiles(p, 0, 0, w + 1.7, d + 1.7, base + h - .1, rise, { c: roofC, over: [pw, pd], lite }); return p;
}
/** Small stone lantern with a real light at night. */
export function lantern(f, x, z, y = 0, { h = .95, power = .5 } = {}) { const m = f.m('stone', x, z, 0, y); sq(m, 0, 0, .2, .2, -.2, .06, [[.3, 0, S.paras], [.05, -.05], [h * .4, 0], [.05, .06], [.04, 0]], { color: PARAS }); const t = h * .4 + .24; m.a[0] = 190; block(m, 0, t, 0, .16, .2, .16, S.paras, 0xffdf9a, 'tb'); m.a[0] = 0; sq(m, 0, 0, .2, .2, t + .2, .1, [[.05, 0], [.16, -.18]], { color: PARAS }); f.lamp(x, y + t + .1, z, 0xffb050, power); }

// ---------------------------------------------------------------- sunken lotus pond
/** Pond below ground level inside a local rectangle. Water, walls and lotus use materials that draw before the terrain; lmLid then keeps the terrain out of the hole.
 *  rim = coping height above the frame, depth = water below the frame. keep(x, z) -> 0..1 thins the lotus. */
export function pond(f, x0, z0, x1, z1, { depth = .45, rim = .22, lotus = 1, seed = 1, keep = () => 1, tint = 0x11190c, curb = .34, rimSides = 'nsew' } = {}) {
  const lod = f.lod, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  if (lod) { const m = f.m('lmLeaf'); m.setAux(); const y = lod > 1 ? .5 : .28, n = lod > 1 ? 1 : 4, r = rng(seed); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = x0 + w * i / n, b = z0 + d * j / n; m.quad([a, y, b + d / n], [a + w / n, y, b + d / n], [a + w / n, y, b], [a, y, b], mix(0x2f4a28, 0x6d8f4a, r() * .7 + .1)); } return; }
  const P = f.m('lmPond'); P.setAux(); P.quad([x0, -depth, z1], [x1, -depth, z1], [x1, -depth, z0], [x0, -depth, z0], tint);
  const q = f.m('lmPit'), Y = .06, c = mul(PARAS, .72); q.a[3] = S.paras; const g = -depth - .3; q.quad([x0, g, z0], [x1, g, z0], [x1, Y, z0], [x0, Y, z0], c); q.quad([x1, g, z1], [x0, g, z1], [x0, Y, z1], [x1, Y, z1], c); q.quad([x0, g, z1], [x0, g, z0], [x0, Y, z0], [x0, Y, z1], c); q.quad([x1, g, z0], [x1, g, z1], [x1, Y, z1], [x1, Y, z0], c);
  const l = f.m('lmLid'); l.setAux(); l.quad([x0, Y, z1], [x1, Y, z1], [x1, Y, z0], [x0, Y, z0], 0);
  const m = f.m(), k = curb, R = (x, z, a, b) => sq(m, x, z, a, b, -.3, 0, [[.3 + rim - .1, 0, S.paras], [.03, .04], [.07, 0]], { color: PARAS }); if (rimSides.includes('n')) R(cx, z0 - k / 2, w + 2 * k, k); if (rimSides.includes('s')) R(cx, z1 + k / 2, w + 2 * k, k); if (rimSides.includes('w')) R(x0 - k / 2, cz, k, d); if (rimSides.includes('e')) R(x1 + k / 2, cz, k, d); f.col(cx, cz, w + 2 * k, d + 2 * k);
  if (lotus) lotusField(f, x0, z0, x1, z1, -depth, lotus, seed, keep);
}
const petal = (m, x, y, z, a, tilt, l, w, c, c2) => { const ox = Math.cos(a), oz = Math.sin(a), h = Math.sin(tilt) * l, o = Math.cos(tilt) * l, P = (r, k, u) => [x + ox * r - oz * k, y + u, z + oz * r + ox * k], nx = -ox * Math.sin(tilt), ny = Math.cos(tilt), nz = -oz * Math.sin(tilt), A = m.v(...P(0, 0, 0), nx, ny, nz, 0, 0, c), B = m.v(...P(o * .55, w, h * .42), nx, ny, nz, 0, 0, c), D = m.v(...P(o * .55, -w, h * .42), nx, ny, nz, 0, 0, c), E = m.v(...P(o, 0, h), nx, ny, nz, 0, 0, c2); m.face(A, D, E); m.face(A, E, B); };
/** Round lotus leaves (floating and raised), pink flowers and buds. */
export function lotusField(f, x0, z0, x1, z1, y, dense, seed, keep) {
  const m = f.m('lmLotus'), r = rng(seed * 97 + 3), n = Math.round((x1 - x0) * (z1 - z0) * 1.55 * dense);
  for (let i = 0; i < n; i++) {
    const x = x0 + .35 + r() * (x1 - x0 - .7), z = z0 + .35 + r() * (z1 - z0 - .7), k = keep(x, z), clump = hash2(Math.floor((x + f.x) / 2.4) * 2.4, Math.floor((z + f.z) / 2.4) * 2.4); if (r() > k * (.35 + clump)) continue;
    const up = r() < .55 * k ? .12 + r() * .5 * k : .015 + r() * .02, R = (up > .1 ? .27 : .2) + r() * .2, seg = 8, tx = (r() - .5) * (up > .1 ? .5 : .02), tz = (r() - .5) * (up > .1 ? .5 : .02), t = mix(up > .1 ? 0x5c8440 : 0x3f6a35, r() < .12 ? 0xb39a44 : 0x8db262, r() * .6); m.setAux(0, up > .1 ? 14 : 0, 0, 0);
    if (R < .47 && R + up < .9 && (x - R < x0 || x + R > x1 || z - R < z0 || z + R > z1)) { /* leaves may lean over the rim a little */ }
    const c0 = m.v(x, y + up - (up > .1 ? .07 : 0), z, 0, 1, 0, 0, 0, mul(t, .8)), id = []; for (let q = 0; q <= seg; q++) { const a = q / seg * 6.283 + clump * 6, cx = Math.cos(a) * R, cz = Math.sin(a) * R; id.push(m.v(x + cx, y + up + cx * tx + cz * tz + (up > .1 ? (q % 2 ? .02 : -.01) : 0), z + cz, -tx, 1, -tz, q, 1, t)); } for (let q = 0; q < seg; q++) m.face(c0, id[q + 1], id[q]);
    if (up > .1) { m.setAux(); const s = .012; m.tri([x - s, y, z], [x + s, y, z], [x, y + up - .06, z], 0x5d7a3a); }
  }
  const nf = Math.round((x1 - x0) * (z1 - z0) * .17 * dense); for (let i = 0; i < nf; i++) {
    const x = x0 + .5 + r() * (x1 - x0 - 1), z = z0 + .5 + r() * (z1 - z0 - 1); if (r() > keep(x, z) + .15) continue; const h = y + .32 + r() * .42, s = .75 + r() * .5, bud = r() < .3, pink = mix(0xf3a6bf, 0xe5638f, r()), pale = 0xfbe3ea; m.setAux(0, 16, 0, 0); const q = .012; m.tri([x - q, y, z], [x + q, y, z], [x, h, z], 0x6d8a45);
    if (bud) { for (let p = 0; p < 4; p++) petal(m, x, h, z, p * 1.571, 1.35, .17 * s, .045 * s, pale, pink); continue; }
    for (let p = 0; p < 8; p++) petal(m, x, h, z, p * .785, .45 + (p % 2) * .12, .2 * s, .06 * s, pale, pink); for (let p = 0; p < 6; p++) petal(m, x, h + .01, z, p * 1.047 + .4, 1.05, .17 * s, .05 * s, pale, pink); m.setAux(); const c = m.v(x, h + .07 * s, z, 0, 1, 0, 0, 0, 0xe9c23c); const ring = []; for (let p = 0; p < 6; p++) ring.push(m.v(x + Math.cos(p * 1.047) * .035 * s, h + .055 * s, z + Math.sin(p * 1.047) * .035 * s, 0, 1, 0, 0, 0, 0xd8b03a)); for (let p = 0; p < 6; p++) m.face(c, ring[(p + 1) % 6], ring[p]);
  }
}

// ---------------------------------------------------------------- simple shapes for far away
const FAR = { brick: 0x9a5a42, stone: 0x837d70 };
export const far = {
  box(f, x, z, w, d, y0, y1, c) { const m = f.m('stone', x, z); m.box(0, (y0 + y1) / 2, 0, w, y1 - y0, d, c, 'b'); },
  roof(f, x, z, w, d, y, rise, c = C.tile, cut) { const m = f.m(c === C.tile ? 'roofTile' : 'stone', x, z); m.setAux(0, 0, 0, c === C.tile ? 0 : S.fibre); if (cut) m.taper(0, y, 0, w, d, y + rise, cut[0], cut[1], c, false); else m.taper(0, y, 0, w, d, y + rise, Math.max(.05, w - d), Math.max(.05, d - w), c, false); },
  wall(f, x0, z0, x1, z1, h = 2.2, c = FAR.brick) { const L = Math.hypot(x1 - x0, z1 - z0), m = f.m('stone', (x0 + x1) / 2, (z0 + z1) / 2, Math.atan2(x1 - x0, z1 - z0) - Math.PI / 2); m.box(0, h / 2 - .4, 0, L, h + .8, .4, c, f.lod > 1 ? 'bew' : 'b'); },
  gate(f, x, z, w, h, rot = 0) { const m = f.m('stone', x, z, rot); m.box(0, h * .26, 0, w, h * .52, w * .4, FAR.brick, f.lod > 1 ? 'tb' : 'b'); if (f.lod > 1) { m.taper(0, h * .52, 0, w * .6, w * .42, h, .05, .05, FAR.stone, false); return; } m.taper(0, h * .52, 0, w * .62, w * .42, h * .8, w * .34, w * .3, FAR.stone); m.taper(0, h * .8, 0, w * .3, w * .26, h, .05, .05, FAR.stone, false); m.box(0, h * .26, w * .21, w * .16, h * .28, .1, 0xa9762a, 'bn'); },
  bale(f, x, z, w, d, y, rise, c = C.tile) { const m = f.m('stone', x, z); m.box(0, .3, 0, w * .8, .9, d * .8, FAR.brick, 'bt'); if (f.lod < 2) m.box(0, y * .55, 0, w * .62, y * .9, d * .5, 0x3a2a20, 'bt'); this.roof(f, x, z, w, d, y, rise, c); },
  /** Tiered tower: every roof is drawn up close to the far level, only two from a long way off. */
  meru(f, x, z, s, tiers) { const m = f.m('stone', x, z); m.box(0, s * .4, 0, s, s * .8, s, FAR.brick, 'bt'); m.a[3] = S.fibre; let h = s * .9; const n = f.lod > 1 ? 2 : tiers, st = s * (1.2 + tiers * .45) - h; for (let i = 0; i < n; i++) { const w = s * (1.4 - .85 * i / Math.max(n, 3)); m.taper(0, h, 0, w, w, h + st / n * .85, w * .4, w * .4, C.ijuk, false); h += st / n; } },
};
