// Houses, villas, hotels, halls and pavilions at full detail. p = plan(), P = Pen. Heights count from the floor (p.y).
import { BKIND } from '../world.js';
import { S } from './archPen.js';
import * as A from './archParts.js';
const { along, hip, thatch, sheet, shade, mix, PARAS } = A;
/** Split a big rectangle into cells, so a large plan gets several modest roofs instead of one giant pyramid. */
export function cells(r, max = 14) {
  const w = r.x1 - r.x0, d = r.z1 - r.z0, m = Math.min(w, d), L = Math.max(w, d), a = m > max ? Math.round(m / (max * .72)) : 1, s = m / a, b = L / s > 3.3 ? Math.round(L / s / 2.2) : 1, out = []; const nx = w >= d ? b : a, nz = w >= d ? a : b;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) out.push({ x0: r.x0 + w * i / nx, x1: r.x0 + w * (i + 1) / nx, z0: r.z0 + d * j / nz, z1: r.z0 + d * (j + 1) / nz }); return out;
}
/** The roof over one rectangle (its eave outline). lod 0 has everything, 1 slopes with edges, 2 only slopes. */
export function roof(P, p, r, lod = 0, y = p.E) {
  if (p.roof === 'flat') return flat(P, p, r, lod);
  for (const c of cells(r)) {
    const [hw, hd] = along(P, c), t = Math.min(p.t, 3.7 / hd + .06), far = lod ? 2 : P.reach(0, 0, 0), sof = lod > 1 ? 0 : lod || far && p.drop < 2.6 ? -1 : Math.min(hd, p.ov + .12);
    if (p.roof === 'thatch') thatch(P, hw, hd, y, t, { col: p.col, moss: p.moss, sof: lod > 1 ? 0 : sof, wood: 0x8a6a44, orn: lod ? 0 : 1 });
    else if (p.roof === 'sheet') { if (lod > 1) { P.on(S.metal, p.sheet); P.quad(-hw, y, hd, hw, y, hd, hw, y + hd * p.t, 0, -hw, y + hd * p.t, 0); P.quad(hw, y, -hd, -hw, y, -hd, -hw, y + hd * p.t, 0, hw, y + hd * p.t, 0); } else sheet(P, hw, hd, y, p.t, { col: p.sheet, gable: true });
      const x = hw - p.ov, b = hd - p.ov, g = y + p.ov * p.t - .04, Y = y + hd * p.t - .04; P.on(...p.wall); P.tri(x, g, b, x, g, -b, x, Y, 0); P.tri(-x, g, -b, -x, g, b, -x, Y, 0); }
    else if (p.roof === 'tier') { // two-storey pavilion roof (wantilan): skirt, clerestory, top
      const k = Math.min(hd * .42, 4), t2 = .42; hip(P, hw, hd, y, t2, { col: p.col, cap: p.cap, sof: lod > 1 ? 0 : k, orn: lod ? 0 : 2, th: lod > 1 ? 0 : .1 }); const y2 = y + k * t2 + 1; P.on(S.wood, 0x4a3020); const a = hw - k - .1, b = hd - k - .1; P.F(-a, a, y2 - 1.4, y2 + .5, b); P.B(-a, a, y2 - 1.4, y2 + .5, -b); P.R(-b, b, y2 - 1.4, y2 + .5, a); P.L(-b, b, y2 - 1.4, y2 + .5, -a); hip(P, a + .9, b + .9, y2, .62, { col: p.col, cap: p.cap, sof: lod > 1 ? 0 : .9, orn: lod ? 0 : 3, th: lod > 1 ? 0 : .1 });
    } else hip(P, hw, hd, far > 1 ? y + .1 : y, t, { col: p.col, cap: p.cap, moss: p.moss, th: far > 1 ? 0 : .1, sof: lod > 1 ? 0 : sof, orn: lod ? 0 : hd < 1.3 ? 1 : p.orn, wood: p.roofWood || 0x7a5a40 });
  }
}
/** Flat concrete roof with a parapet, and the things people keep up there. */
function flat(P, p, r, lod) {
  P.turn(0); const { x0, x1, z0, z1 } = r, u = p.u, y = p.H, modern = p.style === 'modern' && p.K !== BKIND.shop, h = modern ? .3 : .55 + u[13] * .5, w = x1 - x0, d = z1 - z0, t = .16; P.on(S.concrete, 0x9a968d, 0, p.moss); P.U(x0, x1, z0, z1, y + .03); if (lod > 1) return;
  if (modern) { P.on(S.plaster, p.paint); P.box(x0, x1, y - .12, y + h, z0, z1, 'UD'); P.on(S.plaster, shade(p.paint, .8)); P.D(x0, x1, z0, z1, y - .12); }
  P.on(...p.wall); const o = lod ? 'BD' : 'D'; if (!modern) { P.box(x0, x1, y, y + h, z1 - t, z1, lod ? 'D' : 'D'); P.box(x0, x1, y, y + h, z0, z0 + t, 'D'); P.box(x0, x0 + t, y, y + h, z0 + t, z1 - t, 'FBD'); P.box(x1 - t, x1, y, y + h, z0 + t, z1 - t, 'FBD'); P.grad(255, 205, 16); } else { P.on(S.concrete, 0x9a968d, 0, p.moss); P.U(x0 + .2, x1 - .2, z0 + .2, z1 - .2, y + h + .01); } if (lod) return;
  if (!modern) { P.on(S.paras, p.trim); P.box(x0 - .05, x1 + .05, y + h, y + h + .07, z1 - t - .04, z1 + .06, ''); P.box(x0 - .05, x0 + t + .04, y + h, y + h + .07, z0, z1 - t, 'F'); P.box(x1 - t - .04, x1 + .05, y + h, y + h + .07, z0, z1 - t, 'F'); }
  const top = y + (modern ? h : .03), m = Math.min(w, d); if (m < 2.6) return;
  if (m > 12) { const n = Math.min(3, Math.round(w * d / 260)); for (let i = 0; i < n; i++) pavilion(P, p, x0 + w * (i + .5) / n, z0 + d * (.35 + .3 * ((i * 7 + p.rnd) % 3) / 2), Math.min(5.5, m * .36), Math.min(4.6, m * .32), top); }
  else if (m > 5 && u[9] > .45) { const bx = x0 + w * .72, bz = z0 + 1.7; P.on(...p.wall); P.box(bx - 1.2, bx + 1.2, top, top + 2.2, bz - 1.3, bz + 1.1, 'UD'); A.door(P, bx, top, .85, 1.95, bz + 1.1, false, 0); P.turn(0, bx, bz - .1); hip(P, 1.5, 1.5, top + 2.1, .55, { col: p.col, sof: 0, orn: 1 }); P.turn(0); }
  if (u[11] < .55) A.tank(P, x0 + w * .22, top, z0 + d * .24, u[12] < .5 ? 0 : u[12] < .72 ? 1 : 2, u[10] < .6 ? 1.1 : .25); if (u[2] < .22 && !modern) for (const [a, b] of [[x0 + .3, z0 + .3], [x1 - .3, z0 + .3], [x0 + .3, z1 - .3], [x1 - .3, z1 - .3]]) A.rebar(P, a, y + h, b);
  if (u[4] < .14) A.dish(P, x0 + w * .8, top, z0 + d * .3); if (u[6] < .1 && m > 4) for (let i = 0; i < 3; i++) A.solar(P, x0 + 1 + i * 1.08, x0 + 2 + i * 1.08, z1 - 2.6, z1 - .9, top + .2, top + .7);
}
/** Small open pavilion on a roof or terrace. */
export function pavilion(P, p, x, z, w, d, y) { P.turn(0, x, z); P.on(S.floor, 0xa88a6a); P.box(-w / 2, w / 2, y, y + .16, -d / 2, d / 2); for (const a of [-1, 1]) for (const b of [-1, 1]) A.post(P, a * (w / 2 - .3), b * (d / 2 - .3), y + .16, y + 2.5, .14, 1, p.wood); const [hw, hd] = w >= d ? [w / 2 + .35, d / 2 + .35] : (P.turn(1, x, z), [d / 2 + .35, w / 2 + .35]); hip(P, hw, hd, y + 2.35, .62, { col: p.col, cap: p.cap, sof: hd, orn: 2 }); }

/** Everything under the floor: a stone base down to the lowest ground, or posts when the land falls away steeply. */
export function base(P, p, r, lod, lay = [S.paras, PARAS], lip = .06) {
  P.turn(0); const { x0, x1, z0, z1 } = r, b = p.lo - p.y; if (p.drop > 2.6 && !lod && (p.K === BKIND.villa || p.K === BKIND.house || p.K === BKIND.hotel)) {
    P.on(S.concrete, 0x9a958a); P.box(x0, x1, -.32, 0, z0, z1, ''); const nx = Math.max(1, Math.round((x1 - x0) / 3.6)), nz = Math.max(1, Math.round((z1 - z0) / 3.6)); P.on(S.concrete, 0xa09b90); for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const x = x0 + .25 + (x1 - x0 - .5) * i / nx, z = z0 + .25 + (z1 - z0 - .5) * j / nz, g = p.g(x, z) - p.y; if (g < -.4) P.box(x - .16, x + .16, g - .4, -.3, z - .16, z + .16, 'UD'); }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; P.on(S.river, 0x8a8780); P.box(cx - (x1 - x0) * .3, cx + (x1 - x0) * .3, b, -.3, cz - (z1 - z0) * .3, cz + (z1 - z0) * .3, 'UD'); return; }
  P.on(...lay); P.F(x0, x1, b, 0, z1); P.B(x0, x1, b, 0, z0); P.R(z0, z1, b, 0, x1); P.L(z0, z1, b, 0, x0); if (!lod && lip) { P.on(S.paras, p.trim); if (P.reach((x0 + x1) / 2, (z0 + z1) / 2)) P.U(x0, x1, z0, z1, 0); else P.box(x0 - lip, x1 + lip, -.13, 0, z0 - lip, z1 + lip, 'D'); }
}
/** Walls of a rectangle w seen from side k (0 front, 1 right, 2 back, 3 left): moves the pen there and returns {h: half width, z: face, a, b: extent}. */
function side(P, w, k) { const cx = (w.x0 + w.x1) / 2, cz = (w.z0 + w.z1) / 2, hx = (w.x1 - w.x0) / 2, hz = (w.z1 - w.z0) / 2; P.turn(k, cx, cz); return k & 1 ? { h: hz, z: hx } : { h: hx, z: hz }; }
const G = p => (p.u[13] * 7919 * 31 % 1); // repeatable extra random
/** House, villa and the wings of anything. */
export function house(P, p, out) {
  const { K, u, det, st } = p, villa = K === BKIND.villa, tropic = villa || p.style === 'tropic', bata = p.style === 'bata', mixd = p.style === 'mix', big = p.rects[0].x1 - p.rects[0].x0;
  p.rects.forEach((r, n) => {
    const main = !n, W = r.x1 - r.x0, D = r.z1 - r.z0, ov = Math.min(p.ov, Math.min(W, D) * .2), t = Math.min(p.t, 3.7 / (Math.min(W, D) / 2) + .06), E = p.H - ov * (p.roof === 'flat' ? 0 : t); if (p.roof === 'flat' && !villa) roof(P, p, { x0: r.x0 + ov - .1, x1: r.x1 - ov + .1, z0: r.z0 + ov - .1, z1: r.z1 - ov + .1 }, 0); else roof(P, p, r, 0, E);
    const deep = D - ov * 2, ver = main && st === 1 && deep > 4.2 && W > 4.4 && (villa || u[10] < .72) ? Math.min(2.4, deep * .3) : 0;
    const o = { x0: r.x0 + ov, x1: r.x1 - ov, z0: r.z0 + ov, z1: r.z1 - ov }, w = { ...o, z1: o.z1 - ver }, yb = -.02, top = p.roof === 'flat' ? p.H : p.H - .02;
    // --- base and floor
    const pl = .14; base(P, p, { x0: o.x0 - pl, x1: o.x1 + pl, z0: o.z0 - pl, z1: o.z1 + pl }, 0, villa ? p.accent : bata ? [S.brick, p.wall[1]] : u[8] < .3 ? [S.river, 0x8d8a84] : [S.paras, p.trim]);
    if (ver) { P.turn(0); P.on(S.floor, villa ? 0x9a7650 : [0xb7583c, 0xc9c0ae, 0x8c4a34][u[6] * 3 | 0]); P.U(o.x0 - .05, o.x1 + .05, w.z1, o.z1 + .1, .012); }
    // --- walls
    for (let k = 0; k < 4; k++) {
      const f = side(P, w, k), h = f.h, z = f.z, glow = (u[k] * 97 % 1) < .62 ? 255 : 0; P.on(...(villa && k === 1 ? p.accent : p.wall)); P.F(-h, h, yb, top, z); if (p.roof === 'flat') P.grad(190, 20);
      if (r.wing && k !== 0 && h < 1.5) continue;
      if (!villa) { P.on(S.paras, p.trim); P.F(-h - .05, h + .05, yb, .42, z + .05); if (det > 1) P.box(-h - .05, h + .05, .42, .47, z, z + .05, 'FBLRD'); }
      if ((bata || mixd) && det) { P.on(mixd ? S.brick : S.paras, mixd ? A.BRICK : p.trim); for (const s of [-1, 1]) P.F(s > 0 ? h - .36 : -h - .05, s > 0 ? h + .05 : -h + .36, .42, top, z + .05); A.frieze(P, -h - .06, h + .06, p.H - .34 - (st > 1 ? 0 : 0), .28, z + .06, 0, p.trim); }
      for (let s = 0; s < st; s++) {
        const y = s * 2.95; if (s) { P.on(S.paras, p.trim); if (det) P.box(-h - .07, h + .07, y - .1, y + .1, z, z + .08, 'BDRL'); }
        if (k === 0 && villa) { // wide glass doors under the terrace roof
          const m = Math.max(1, Math.floor(h * 2 * .86 / 1.75)), a = h * 2 * .86 / m; for (let i = 0; i < m; i++) A.window_(P, -h * .86 + (i + .5) * a, y + .04, a - .06, 2.3, z, 3, glow, 0); if (det) { P.on(S.wood, p.wood); P.box(-h * .86, h * .86, y + 2.34, y + 2.46, z, z + .1, 'BU'); P.box(-h * .86 - .1, -h * .86, y, y + 2.46, z, z + .1, 'BUD'); P.box(h * .86, h * .86 + .1, y, y + 2.46, z, z + .1, 'BUD'); }
          if (s) { A.rail(P, -h, h, y, z + .45, u[9] < .5 ? 'steel' : 'wood', u[9] < .5 ? 0x3a3a3c : p.wood); P.on(S.concrete, 0xa39e93); P.box(-h, h, y - .16, y, z, z + .5, ''); }
        } else if (k === 0 && main) {
          const dw = Math.min(1.25, h * .8), dh = 2.05; A.door(P, 0, y + .01, dw, dh, z, !s && u[11] < .74, det, p.trim); const room = h - dw / 2 - .3; if (room > 1) for (const e of [-1, 1]) A.window_(P, e * (dw / 2 + .3 + room / 2), y + .85, Math.min(1.25, room * .62), 1.15, z, p.wt ?? (p.wt = u[12] < .4 ? 0 : u[12] < .65 ? 1 : 2), glow, det, p.trim);
          if (s) { P.on(S.concrete, 0xa39e93); P.box(-h, h, y - .16, y, z, z + .95, 'B'); A.rail(P, -h, h, y, z + .88, u[4] < .4 ? 'stone' : u[4] < .7 ? 'steel' : 'wood', u[4] < .4 ? 0xb3aea2 : u[4] < .7 ? 0x3f4244 : p.wood); }
        } else { const c = Math.min(det > 1 ? 4 : 3, Math.floor(h * 2 / (k === 2 ? 3.6 : 2.9))); for (let i = 0; i < c; i++) if ((u[(k * 3 + i) % 14] * 57 % 1) < .8) A.window_(P, (i + .5) / c * h * 2 - h, y + .9, .95, 1.1, z, villa ? 3 : p.wt ?? (p.wt = u[12] < .4 ? 0 : u[12] < .65 ? 1 : 2), glow, det > 1 ? 1 : 0, p.trim); }
      }
    }
    // --- veranda: posts, beam, ceiling
    if (ver) {
      P.turn(0); const c = p.roof === 'flat' ? p.H - .3 : p.H - .22, zf = o.z1 - .12, span = o.x1 - o.x0 - .24, m = Math.max(2, Math.round(span / (villa ? 3 : 2.5)) + 1); P.on(S.gedek, villa ? 0xc4a878 : 0xa98e66); P.D(o.x0, o.x1, w.z1, o.z1, c); P.on(S.wood, p.wood); P.box(o.x0, o.x1, c - .02, c + .2, zf - .09, zf + .09, ''); for (const e of [-1, 1]) { const x = e < 0 ? o.x0 + .09 : o.x1 - .09; P.box(x - .09, x + .09, c - .02, c + .2, w.z1, zf - .09, 'FB'); }
      for (let i = 0; i < m; i++) A.post(P, o.x0 + .12 + span * i / (m - 1), zf, .01, c, .15, det, p.wood, p.trim); if (det > 1 && !villa && G(p) < .5) { P.on(S.paras, p.trim); for (const e of [-1, 1]) { const a = e < 0 ? o.x0 + .1 : .85, b2 = e < 0 ? -.85 : o.x1 - .1; if (b2 - a > .8) P.box(a, b2, .01, .5, zf - .1, zf + .1, 'D'); } }
      if (u[5] < .55 && out) { const q = P; out.light(q.ox + ((o.x0 + o.x1) / 2) * q.c + (o.z1 - ver / 2) * q.s, p.y + c - .25, q.oz - ((o.x0 + o.x1) / 2) * q.s + (o.z1 - ver / 2) * q.c, 0xffc27a, .55); }
    }
    // --- steps
    if (main) { P.turn(0); const zf = o.z1 + pl, x = (o.x0 + o.x1) / 2, gy = p.g(x, zf + .5) - p.y; if (gy < -.12) { const sw = villa ? 2.6 : 1.7; const len = A.steps(P, x, zf, Math.min(sw, W * .6), Math.max(gy, -2.6), 0, villa ? S.concrete : S.paras, villa ? 0xa8a296 : p.trim); if (det > 1 && bata && gy > -1.2) for (const e of [-1, 1]) { P.on(S.paras, p.trim); P.taper(x + e * (sw / 2 + .16), zf + .22, gy - .3, .17, .24, .12, .15, .2); } } }
  });
  if (p.roof !== 'flat' && u[2] < .05) { P.turn(0); A.dish(P, p.rects[0].x0 + .6, p.E + .35, p.rects[0].z1 - .8); }
}
/** Hotels: long wings, a balcony for every room. */
export function hotel(P, p, out) {
  const { u, det, st } = p; p.rects.forEach((r, n) => {
    const ov = Math.min(p.ov, Math.min(r.x1 - r.x0, r.z1 - r.z0) * .16), t = Math.min(p.t, 3.7 / (Math.min(r.x1 - r.x0, r.z1 - r.z0) / 2) + .06), w = { x0: r.x0 + ov, x1: r.x1 - ov, z0: r.z0 + ov, z1: r.z1 - ov }; roof(P, p, p.roof === 'flat' ? w : r, 0, p.H - ov * t); base(P, p, { x0: w.x0 - .1, x1: w.x1 + .1, z0: w.z0 - .1, z1: w.z1 + .1 }, 0, [S.paras, p.trim]);
    for (let k = 0; k < 4; k++) {
      const { h, z } = side(P, w, k), L = h * 2, bays = L > 7 ? Math.min(14, Math.round(L / 4.1)) : 0, bw = L / (bays || 1), dep = bays ? Math.min(1.25, z * .25) : 0; if (!bays) { P.on(...p.wall); P.F(-h, h, -.02, p.H, z); for (let s = 0; s < st; s++) if (h > 1.4) A.window_(P, 0, s * 3.1 + .9, 1.1, 1.2, z, 3, 255 * (G(p) < .5), det); continue; }
      P.on(...p.wall); for (let i = 0; i <= bays; i++) { const x = -h + i * bw, a = i ? x - .14 : x, b = i < bays ? x + .14 : x; P.box(a, b, -.02, p.H, z - dep, z, 'BUD' + (i ? '' : 'L') + (i < bays ? '' : 'R')); }
      P.F(-h, h, p.H - .55, p.H, z - .02); for (let s = 0; s < st; s++) { const y = s * 3.1; P.on(...p.wall); P.F(-h, h, y, y + 3.1, z - dep); P.on(S.plaster, shade(p.paint, .72)); P.D(-h, h, z - dep, z, y + 2.94); P.on(S.floor, 0xb8a688); P.U(-h, h, z - dep, z, y + .02); if (s) { P.on(S.plaster, p.trim); P.F(-h, h, y - .16, y + .02, z + .02); }
        for (let i = 0; i < bays; i++) { const x = -h + (i + .5) * bw, q = (u[(i + s * 5 + k) % 14] * (31 + i * 7)) % 1; A.window_(P, x, y + .04, Math.min(2.3, bw - .7), 2.25, z - dep, q < .3 ? 2 : 3, q < .55 ? 255 : 0, 0); if (s) A.rail(P, x - bw / 2 + .14, x + bw / 2 - .14, y, z - .06, u[4] < .4 ? 'stone' : u[4] < .7 ? 'steel' : 'wood', u[4] < .4 ? 0xb3aea2 : u[4] < .7 ? 0x3f4244 : p.wood); } }
    }
    if (!n) { P.turn(0); const zf = w.z1 + .1, gy = p.g(0, zf + .6) - p.y; A.steps(P, (w.x0 + w.x1) / 2, zf, 3, Math.max(gy, -2.4), 0, S.floor, 0xb0a691); if (out) { const y = p.y + 2.6, x = (w.x0 + w.x1) / 2, z = w.z1 + .4; out.light(P.ox + x * P.c + z * P.s, y, P.oz - x * P.s + z * P.c, 0xffc27a, .9); } }
  });
}
/** Halls: open pavilion (wantilan, banjar) with a two-step roof, or a plain big building. */
export function hall(P, p, out) {
  const open = p.style === 'open'; p.rects.forEach((r, n) => {
    const W = r.x1 - r.x0, D = r.z1 - r.z0, ov = Math.min(p.ov, Math.min(W, D) * .1), t = p.roof === 'tier' ? .42 : p.roof === 'sheet' ? p.t : Math.min(p.t, 3.7 / (Math.min(W, D) / 2) + .06), w = { x0: r.x0 + ov, x1: r.x1 - ov, z0: r.z0 + ov, z1: r.z1 - ov }; roof(P, p, p.roof === 'flat' ? w : r, 0, p.H - ov * t); base(P, p, w, 0, [S.paras, p.trim]);
    if (open && !n) { P.turn(0); P.on(S.floor, 0xb9ab92); P.U(w.x0, w.x1, w.z0, w.z1, .015); const ww = w.x1 - w.x0 - .6, dd = w.z1 - w.z0 - .6, nx = Math.max(2, Math.round(ww / 4)), nz = Math.max(2, Math.round(dd / 4)); for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) if (i === 0 || j === 0 || i === nx || j === nz) A.post(P, w.x0 + .3 + ww * i / nx, w.z0 + .3 + dd * j / nz, .01, p.H, .24, 2, p.wood, p.trim); else if (i % 2 && j % 2) A.post(P, w.x0 + .3 + ww * i / nx, w.z0 + .3 + dd * j / nz, .01, p.H + 1.6, .3, 1, p.wood, p.trim);
      P.on(...p.wall); P.box(w.x0 + 1.5, w.x1 - 1.5, 0, p.H, w.z0 + .4, w.z0 + .6, 'UD'); P.turn(0); if (out) out.light(p.b.x, p.y + 3, p.b.z, 0xffd9a0, 1); return; }
    for (let k = 0; k < 4; k++) { const { h, z } = side(P, w, k); P.on(...p.wall); P.F(-h, h, -.02, p.H, z); P.on(S.paras, p.trim); P.F(-h - .04, h + .04, -.02, .6, z + .05); const m = Math.min(8, Math.max(1, Math.round(h * 2 / 4.2))); for (let i = 0; i <= m; i++) P.box(-h + i * h * 2 / m - .17, -h + i * h * 2 / m + .17, 0, p.H, z, z + .12, 'BUD'); for (let i = 0; i < m; i++) { const x = -h + (i + .5) * h * 2 / m; if (!k && i === (m >> 1)) A.door(P, x, .01, 2, 2.4, z, p.u[11] < .5, 2, p.trim); else for (let s = 0; s < p.st; s++) A.window_(P, x, s * 3.2 + 1.1, 1.7, 1.3, z, p.u[12] < .5 ? 2 : 3, p.u[(i + k) % 14] < .4 ? 255 : 0, 1, p.trim); } }
    if (!n) { P.turn(0); const gy = p.g(0, w.z1 + .6) - p.y; A.steps(P, (w.x0 + w.x1) / 2, w.z1, 3, Math.max(gy, -2.4), 0, S.paras, p.trim); }
  });
}
/** Small things: open pavilions to sit in (bale), kitchens, sheds. */
export function bale(P, p) {
  const r = p.rects[0], { u } = p, W = r.x1 - r.x0, D = r.z1 - r.z0, ov = p.ov, o = { x0: r.x0 + ov, x1: r.x1 - ov, z0: r.z0 + ov, z1: r.z1 - ov }, wx = o.x1 - o.x0, wd = o.z1 - o.z0; roof(P, p, r, 0);
  if (p.style === 'bale') {
    base(P, p, { x0: o.x0 - .1, x1: o.x1 + .1, z0: o.z0 - .1, z1: o.z1 + .1 }, 0, u[6] < .7 ? [S.brick, A.BRICK] : [S.paras, p.trim]); P.turn(0); P.on(S.floor, 0xb7583c); P.U(o.x0, o.x1, o.z0, o.z1, .012); const h = p.H, nx = wx > 3.6 ? 3 : 2, nz = wd > 3.6 ? 3 : 2; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if (i === 0 || j === 0 || i === nx - 1 || j === nz - 1) A.post(P, o.x0 + .1 + (wx - .2) * i / (nx - 1), o.z0 + .1 + (wd - .2) * j / (nz - 1), .01, h, .13, 2, p.wood, p.trim);
    P.on(S.wood, p.wood); P.box(o.x0, o.x1, h - .16, h, o.z1 - .16, o.z1 - .04, 'U'); P.box(o.x0, o.x1, h - .16, h, o.z0 + .04, o.z0 + .16, 'U'); P.box(o.x0 + .04, o.x0 + .16, h - .16, h, o.z0, o.z1, 'UFB'); P.box(o.x1 - .16, o.x1 - .04, h - .16, h, o.z0, o.z1, 'UFB'); // sleeping platform and back wall
    P.on(S.wood, shade(p.wood, 1.25)); P.box(o.x0 + .25, o.x1 - .25, .42, .52, o.z0 + .2, o.z0 + .2 + wd * .55, ''); if (u[9] < .6) { P.on(S.brick, A.BRICK); P.box(o.x0, o.x1, 0, h - .1, o.z0 - .02, o.z0 + .14, 'UD'); } return; }
  base(P, p, o, 0, [S.concrete, 0x928d82], 0); for (let k = 0; k < 4; k++) { const { h, z } = side(P, o, k); P.on(...p.wall); P.F(-h, h, -.02, p.H, z); if (!k) { A.door(P, h > 1.3 ? -h * .4 : 0, .01, .85, 1.9, z, false, 0); if (h > 1.3) A.window_(P, h * .45, .95, .8, .8, z, 1, 0, 0); } else if (h > 1.1 && u[k] < .6) A.window_(P, 0, 1, .8, .8, z, 1, 0, 0); }
}
