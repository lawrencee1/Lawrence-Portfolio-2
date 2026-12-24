// Puri Saren Agung, the palace of Ubud. Split gate on the crossroads corner, the paved front court where Legong is danced every night in front of
// the great carved gate, a garden court beside it, family courts with gilded pavilions behind, and the family temple in the north-east.
// Local axes: x to the east, z towards Jl Raya Ubud, Jl Suweta on the west side.
import * as kit from './kit.js';
import { guardian } from './center_guardian.js';
import { S, C, LOTUS, SCROLL, KEY, PARAS, NEW, BRICK, mul, mix, sq, block, leaf, blob, tube, kori, innerGate, carvedWall, floor, lawn, apron, lit, hedge, stairs, lantern, pond, print, sheet, tiles, post, plinth, beams, pavilion, throne, splitGate, far, rng } from './center.js';
import { kulkul, chair, table, sign, canang, gangsa, reyong, gongs } from './center_things.js';
const Q = Math.PI / 2, ST = 0xa39b8d;
/** Pavilions of the family courts: x, z, rot, w, d, storey options. */
const HALLS = [
  [-14.5, -5.6, 0, 13, 7, { base: 1.2, h: 3.2, nx: 6, rise: 3.3, glow: 70 }], [-24.2, .6, Q, 7.6, 4.6, { back: false }], [-4.6, .4, -Q, 7.6, 4.6, {}],
  [10.5, -6.2, 0, 10, 6, { base: 1, nx: 5, rise: 2.9 }], [25.4, -1.6, -Q, 8, 5, {}], [24.6, 15.8, -Q, 8.4, 5, { back: false }], [6.4, 15.6, Q, 7.6, 4.8, {}],
  [-21.6, -25.4, 0, 9, 5.6, { base: .9 }], [-9.4, -25.8, 0, 9.4, 5.4, { base: .9 }], [1.6, -20.8, -Q, 8, 5, {}],
];
const GATES = [[12, 7, 0, 6.8], [-21.5, -13, 0, 5.8], [4, -13, 0, 5.8]];
const TREES = [['frangipani', -27.4, 21.8, 1.1], ['frangipani', -2.8, 23.4, 1.1], ['frangipaniPink', -4, 32.6, 1], ['mango', -17, 33.4, .8], ['palm', 28.4, 33.6, .9], ['frangipani', 3.6, 31.4, 1.05], ['frangipani', 18, 32.6, 1], ['treeB', 28, 9.2, .6], ['palmB', 1.4, 9.4, .7], ['mango', -20.6, 3.2, .75], ['frangipani', -9.6, 4.2, .9], ['frangipaniPink', -19, -10.6, .9], ['frangipani', 3, 3.6, 1], ['shade', 18.6, 1.4, .62], ['palmC', 28, 4.6, .9],
  ['jackfruit', -25.6, -17.4, .9], ['mango', -15.4, -18.2, .9], ['palm', -2.8, -29.2, .9], ['treeB', -26, -30.4, .7], ['banana', 6.4, -29.8, 1], ['banana', -5, -16.6, 1], ['frangipani', 13, -18.4, 1], ['frangipaniPink', 25.4, -17.6, .9], ['treeC', 29, -24.5, .6]];

export function palace(f) {
  const { out, lod, W } = f, yAt = (x, z) => W.heightAt(x, z), K = o => ({ ...o, lod });
  const wall = (pts, h = 2.4, near = false) => { if (lod > 1) { for (let i = 0; i + 1 < pts.length; i++) far.wall(f, ...pts[i], ...pts[i + 1], h); } else kit.wall(out, pts.map(q => f.w(...q)), yAt, { h, t: .4, lod: near ? lod : Math.max(1, lod) }); }; // near = beside a court that visitors can enter
  for (const [k, x, z, s] of TREES) f.tree(k, x, z, s);
  { const [x, z] = f.w(-35, 22.5); if (W.roadDist(x, z, 9) > 2.2 && W.buildingAt(x, z, 2) < 0) f.tree('banyan', -35, 22.5, .56, { rot: 1, y: f.g(-35, 22.5) }); }   // the great tree on the corner of Jl Suweta
  // walls shared by every level of detail
  if (lod > 1) { far.wall(f, -27.8, 14.4, -27.8, -31.4); far.wall(f, -27.8, -31.4, 29.4, -31.4); far.wall(f, 29.4, -31.4, 29.6, 35.4); }
  else { wall([[-27.8, 14.4], [-27.8, 7]], 2.4, true); wall([[-27.8, 7], [-27.8, -31.4], [29.4, -31.4], [28.2, -22.4], [28.2, -11.6], [29.6, -9], [29.6, 7]]); wall([[29.6, 7], [29.6, 35.4]], 2.4, true); }
  if (lod) {
    far.wall(f, -30.2, 25, -30.2, 16, 2.6); far.wall(f, -19.6, 35.4, 29.6, 35.4, 2.8); far.wall(f, -27.8, 7, 29.6, 7, 2.6); far.wall(f, -27.8, -13, 28.2, -13, 2.2);
    if (lod === 1) { far.wall(f, -.6, 7, -.6, 35, 2.4); far.wall(f, -1, -13, -1, 7, 2.2); far.wall(f, 8.6, -13, 8.6, -31, 2.2); far.gate(f, 12, 35.4, 4.4, 7); for (const [x, z, , h] of GATES) far.gate(f, x, z, h * .6, h); far.box(f, -11, 25.6, 12, 6, 0, .7, 0x4a2020); far.gate(f, -27.6, 27.6, 2.6, 6.4, -Q / 2); far.gate(f, -22.6, 32.6, 2.6, 6.4, -Q / 2); }
    far.gate(f, -14.5, 7, 9.4, 13.4); far.roof(f, -1.2, 31.6, 4, 4, 9, 2.6); far.box(f, -1.2, 31.6, 2.4, 2.4, 0, 9.1, 0x9a5a42);
    for (const [x, z, r, w, d, o] of HALLS) { const s = Math.abs(r) > 1, a = (s ? d : w) + 1.7, b = (s ? w : d) + 1.7, y = (o.base || .8) + (o.h || 2.9); lod > 1 ? far.roof(f, x, z, a, b, y, o.rise || 2.5) : far.bale(f, x, z, a, b, y, o.rise || 2.5); }
    far.roof(f, -4.6, 16.4, 6.6, 11.4, 3.6, 2.4); far.meru(f, 20.4, -27.6, 2.9, 7); far.meru(f, 15, -27.8, 2.5, 5); if (lod === 1) { far.meru(f, 11.4, -27.8, 2.1, 3); far.box(f, 25.6, -27.4, 2.6, 2.6, 0, 6.6, PARAS); far.roof(f, -24.6, 15, 5.4, 7.8, 3.4, 2); } return;
  }

  // ---- floors: paved courts and lawns
  floor(f, -27.8, 7, -.8, 30, .04, { drape: 1.8, c: mul(NEW, .97), glow: (x, z) => 255 * Math.max(0, 1 - Math.hypot((x + 14.5) * .8, z - 14) / 13) }); floor(f, -19.4, 30, -.8, 35.4, .04, { drape: 2, c: mul(NEW, .97) }); floor(f, -29.8, 16.6, -27.8, 24.8, .04, { drape: 2, c: mul(NEW, .97) }); floor(f, -27.8, 24.8, -19.4, 30, .055, { drape: 1.4, c: NEW });
  floor(f, 10.6, -12.8, 13.4, 35.4, .06, { drape: 4, c: PARAS }); floor(f, 0, -2.2, 29.4, 2, .055, { drape: 6, c: PARAS }); floor(f, -27.6, -2.4, -1, 2.4, .055, { drape: 6, c: PARAS }); floor(f, -15.9, -2.2, -13.1, 6.6, .06, { drape: 4, c: PARAS }); floor(f, -22.9, -22.6, -20.1, -13, .06, { drape: 4, c: PARAS }); floor(f, -27.6, -22.6, 8.4, -20, .055, { drape: 6, c: PARAS }); floor(f, 9, -31, 28, -13.2, .05, { drape: 6, c: mul(PARAS, .93) });
  for (const [a, b, c, d] of [[.2, 7.4, 10.5, 35], [-27.4, 2.5, -16, 6.6], [-13, 2.5, -1.2, 6.6], [-27.4, -12.6, -1.2, -2.5], [0, 2.1, 10.5, 6.6], [13.5, 2.1, 29.2, 6.6], [0, -12.6, 10.5, -2.3], [13.5, -12.6, 28, -2.3], [-27.4, -31, 8.4, -22.7], [-27.4, -19.9, -23, -13.4], [-20, -19.9, 8.4, -13.4]]) lawn(f, a, b, c, d, .05, null, b > 7 ? 2.4 : 5); lawn(f, 13.5, 7.4, 29.2, 35, .05, [15.3, 22.3, 27.7, 29.9]);

  // ---- corner gate on the crossroads, walls to the street
  const cg = f.sub(-25, 30.2, -Q / 2); apron(cg, -4.6, 4.6, 1.1, { max: 16 }); apron(f, 9.2, 14.8, 36.2); apron(f, -18.5, -9, 35.8); lit(f, 80, 9, () => f.kit(kit.candiBentar, -25, 30.2, -Q / 2, K({ gap: 3.3, h: 6.8 }), Math.min(0, f.g(-25, 30.2)))); for (const s of [-1, 1]) { cg.col(s * 3.1, 0, 2.9, 2); cg.kit(guardian, s * 2.7, 2.1, 0, { h: 1.9, mirror: s > 0 }, cg.g(s * 2.7, 2.1)); cg.post(s * 2.7, 2.1, .5); cg.kit(kit.tedung, s * 3.7, 2, 0, { h: 3.3, r: .7, color: s > 0 ? 0xe8c840 : 0xf2eee2 }, cg.g(s * 3.7, 2)); lantern(cg, s * 2.1, -1.9, 0, { h: 1.05, power: .8 }); }
  carvedWall(f, -30.2, 25.1, -28.2, 27.1, { h: 2.7, leaves: 1.2 }); carvedWall(f, -21.8, 33.3, -19.6, 35.4, { h: 2.7, leaves: 1.2 }); carvedWall(f, -30.2, 16, -30.2, 25.1, { h: 2.7 }); wall([[-30.2, 16], [-27.8, 14.4]], 2.6, true);
  carvedWall(f, -19.6, 35.4, -3, 35.4, { h: 2.8, drop: 1.6 }); carvedWall(f, .6, 35.4, 9.4, 35.4, { h: 2.8, drop: 1.6 }); carvedWall(f, 14.6, 35.4, 29.6, 35.4, { h: 2.8, drop: 1.6 });
  sign(f, 'palace', -12, 1.05, 35.76, 3.6, .9, 0, { posts: false, frame: ST, glow: 130 }); f.lamp(-12, 2.3, 36.6, 0xffc070, .7);
  lit(f, 80, 9, () => f.kit(kit.koriAgung, 12, 35.2, 0, K({ h: 7.2, w: 1.3 }), -.15)); f.col(12, 35.2, 5, 2); for (const s of [-1, 1]) { f.kit(guardian, 12 + s * 2.6, 37.1, 0, { h: 1.7, mirror: s > 0 }, f.g(12 + s * 2.6, 37.1)); f.kit(kit.tedung, 12 + s * 3.3, 37, 0, { h: 3, r: .62, color: 0xe8c840 }, f.g(12 + s * 3.3, 37)); }
  kulkul(f, -1.2, 32.6, { h: 11.6, w: 3 });
  // ---- the great gate behind the dance floor
  const G = f.sub(-14.5, 7), o = kori(G, { w: 4.6, d: 2.8, base: 1.15, body: 5.3, crown: 5, wings: [[2, 4.1, 3], [1.6, 2.8, 2]], dw: 1.65, dh: 3.05, stone: ST, glow: 95, step: 4.2, rise: .92, back: false }), bz = o.D / 2;
  carvedWall(f, -27.8, 7, -20.2, 7, { h: 3.1, glow: 70, stone: ST, panel: 1.9, leaves: 1.1 }); carvedWall(f, -8.8, 7, -.6, 7, { h: 3.1, glow: 70, stone: ST, panel: 1.9, leaves: 1.1 });
  for (const s of [-1, 1]) {
    lit(G, 110, 5, () => G.kit(guardian, s * 3.1, bz + 1.5, 0, { h: 2.2, mirror: s > 0 })); G.post(s * 3.1, bz + 1.5, .6); G.kit(kit.tedung, s * 4, bz + 1.5, 0, { h: 3.9, r: .85, color: 0xe8c840 }); G.kit(kit.tedung, s * 4.9, bz + 1, 0, { h: 3.6, r: .78, color: 0xf2eee2 }); G.kit(kit.tedung, s * 5.9, bz + .4, 0, { h: 3.3, r: .7, color: 0xb22a20 });
    G.inst('potFrangipani', s * 5.6, .05, bz + 1.8, 0, .9); G.inst('potCordyline', s * 6.8, .05, bz + 1, 0, 1); G.inst('croton', s * 9.4, .05, 1.4, s, .9); hedge(G, s * 11 - .7, 1.1, s * 11 + .7, 1.1, { h: .5, c: 0x4a6a24, flowers: 0xe8a02c, step: .34 }); lantern(G, s * 2.6, bz + 3.2, 0, { h: .9, power: .8 });
    // stage lights on bamboo poles
    const q = G.m(); q.a[3] = S.wood; q.cyl(s * 7.2, 0, bz + 6.4, .05, 4.3, .04, 0x9a7a45, 6); q.a[0] = 255; block(q, s * 7.1, 4.1, bz + 6.3, .34, .24, .3, S.wood, 0xffe2a8, ''); q.a[0] = 0; G.lamp(s * 6.4, 4.1, bz + 5.4, 0xffc070, 2.2); G.post(s * 7.2, bz + 6.4, .1);
  }
  G.lamp(0, 5.4, bz + 1.6, 0xffb060, 2); G.lamp(0, 1.4, bz + 4, 0xffc27a, 1.6);
  { const p = f.m('lmPrint'); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) sheet(p, 'rug', -17.6 + i * 3.1, .062 + f.g(-14.5, 15) * 0, 14.2 + j * 3.1, 3.06, 3.06); }
  // ---- gamelan under its pavilion, facing the dancers; the great gongs on the other side
  { const p = pavilion(f, -4.6, 16.4, -Q, { w: 10, d: 5, base: .5, h: 2.9, nx: 5, back: false, rise: 2.4, glow: 110, stairW: 3 }), m = p.m('lmLit', 0, 0, 0, .5); for (let i = 0; i < 4; i++) { gangsa(m, -3.4 + i * 1.6, 1.3, 0, 1.15, 150); gangsa(m, -3.4 + i * 1.6, .1, 0, 1.15, 150); } reyong(m, 3.3, .6, 0, 2.3, 9, 150); reyong(m, -1.4, -1.3, 0, 2.6, 10, 150); for (const X of [1.4, 2.1]) { m.a[0] = 150; m.a[3] = S.prada; tube(m, [[X - .32, .28, -1.1], [X, .3, -1.1], [X + .32, .28, -1.1]], t => .15 + .03 * Math.sin(t * 3.1), C.red, S.prada, 8); m.a[0] = 0; } for (const X of [-3, 0, 3]) p.lamp(X, 3, 0, 0xffc880, 1);
    const g = pavilion(f, -24.6, 15.2, Q, { w: 6.4, d: 4, base: .5, h: 2.8, nx: 4, back: false, rise: 2, glow: 110, stairW: 2.4 }); gongs(g.m('lmLit', 0, -.6, 0, .5), 0, 0, 0, 150); gangsa(g.m('lmLit', 0, 0, 0, .5), -1.2, .9, 0, 1.2, 150); gangsa(g.m('lmLit', 0, 0, 0, .5), 1.2, .9, 0, 1.2, 150); g.lamp(0, 2.9, .4, 0xffc880, 1); }
  // ---- chairs set out for the evening, ticket table by the gate
  { const m = f.m(), y = .06; for (let j = 0; j < 6; j++) for (let i = 0; i < 17; i++) { if (i === 8) continue; chair(m, -17.4 + i * .68, 24 + j * .98, Math.PI + (((i * 7 + j * 13) % 5) - 2) * .03, j < 2 ? 0x8a1f1f : 0x2f4a6a, y); } f.col(-12, 26.4, 11.6, 6);
    const t = f.sub(-20.4, 28.6, -1.9); block(t.m(), 0, 0, 0, 1.6, .76, .7, S.wood, 0x6b4526); print(t.m('lmPrint'), 'cloth5', 0, .37, .36, 1.6, .72); sign(t, 'tickets', 0, 1.7, -.3, 1.5, .4, 0, { glow: 160 }); chair(t.m(), 0, -.75, 0, 0x5c4630); t.col(0, 0, 1.7, .9); t.lamp(0, 2.4, .4, 0xffd090, .5); const b = f.sub(-29.2, 28.6, -Q / 2); }
  { const b = f.sub(-21.2, 35.2, -Q / 2 * .5, f.g(-21.2, 36.6)); b.kit(kit.tedung, 2.4, 1.5, 0, { h: 2.9, r: .6, color: 0xf2eee2 }); const e = f.sub(-17.4, 36.6, 0, f.g(-17.4, 36.6)); block(e.m(), 0, .55, 0, 1.24, 1.34, .08, S.wood, C.wood, ''); for (const s of [-1, 1]) block(e.m(), s * .56, 0, 0, .08, 1.9, .08, S.wood, C.wood, 'b'); print(e.m('lmPrint'), 'legong', 0, 1.22, .05, 1.14, 1.24, 0, { glow: 120 }); e.post(0, 0, .5); }
  // ---- court walls and inner gates
  carvedWall(f, -.6, 7.4, -.6, 20, { h: 2.5, leaves: 2 }); carvedWall(f, -.6, 24, -.6, 31, { h: 2.5, leaves: 2 }); splitGate(f, -.6, 22, Q, { gap: 1.6, h: 4.6 });
  wall([[0, 7], [9.4, 7]], 2.4, true); wall([[14.6, 7], [29.6, 7]], 2.4, true); wall([[-27.8, -13], [-23.6, -13]], 2.2); wall([[-19.4, -13], [1.9, -13]], 2.2); wall([[6.1, -13], [17.4, -13]], 2.2); wall([[22, -13], [28.2, -13]], 2.2); wall([[-.8, -12.8], [-.8, -3]], 2.2); wall([[-.8, 3], [-.8, 6.8]], 2.2); wall([[8.6, -13.2], [8.6, -31.2]], 2.2);
  for (const [x, z, r, h] of GATES) innerGate(f, x, z, r, { h, lite: z < 0, back: false }); innerGate(f, 19.7, -13, 0, { h: 6.6, dw: 1.15, lite: true });
  // ---- pavilions
  for (const [x, z, r, w, d, o] of HALLS) { pavilion(f, x, z, r, { w, d, lite: z < 7, ...o }); f.lamp(x, (o.base || .8) + 2.6, z, 0xffc880, .7); }
  // ---- garden court: lily pond with a small statue island
  pond(f, 15.6, 22.6, 27.4, 29.6, { seed: 21, depth: .4, lotus: .8, keep: (x, z) => Math.hypot(x - 21.5, z - 26) < 1.8 ? 0 : .9 }); { const i = f.m('lmPit', 21.5, 26); sq(i, 0, 0, 1.6, 1.6, -.8, .15, [[.95, 0, S.paras], [.05, .05], [.16, 0, LOTUS], [.06, -.06], [.4, 0, S.relief], [.06, .08], [.1, 0]], { color: PARAS }); f.kit(guardian, 21.5, 26, 0, { h: 1.6 }, .98); }
  for (const [x, z, r] of [[15, 31, 0], [17, 31, 0], [24, 31.2, 0], [26, 31.2, 0], [10, 27, Q], [10, 29, Q], [10, 31, Q], [14, 12, Q], [14, 14, Q], [14, 16, Q], [10, 12, Q], [10, 10, Q], [-12.4, 4, Q], [-16.6, 4, Q], [-12.4, 5.8, Q], [-16.6, 5.8, Q], [10, 4.4, Q], [14, 4.4, Q], [-23.4, -15, Q], [-19.6, -15, Q], [-23.4, -17, Q], [-19.6, -17, Q]]) if (z < 7) f.inst('hedge', x, .05, z, r, .85); else hedge(f, x - (r ? 0 : .7), z - (r ? .7 : 0), x + (r ? 0 : .7), z + (r ? .7 : 0), { h: .62, y: .03, step: .34 });
  for (const [n, x, z] of [['potCordyline', 9.6, 33], ['potCordyline', 14.4, 33], ['heliconia', 28, 24], ['heliconia', 2, 12.6], ['croton', 27.6, 12], ['fern', 15, 29.9], ['fern', 27.9, 27], ['heliconia', -26.4, 4.6], ['croton', -22, 5.2], ['fern', -8, -1.8], ['cordyline', -2, -10], ['cordyline', -26.6, -10.4], ['potFern', -20.4, -1.4], ['potFern', -8.4, -1.4], ['potCordyline', -17, -.6], ['potCordyline', -12, -.6], ['croton', 4, -11], ['heliconia', 27, -9.6], ['fern', 16.6, 4], ['taro', 24, 5], ['croton', -13, -14.6], ['heliconia', -26, -28.6], ['cordylineGreen', -15.4, -29.6], ['taro', 5.8, -26]]) f.inst(n, x, .06, z, x, 1);
  for (const [x, z] of [[-8.6, 33.4], [-22.4, 9.6], [-6, 9.8], [3.4, 24.6], [9.2, 21]]) lantern(f, x, z, 0, { h: 1.05, power: .6 });
  for (const [x, z] of [[-25, 31.9], [12, 36.9], [-14.5, 11], [19.7, -11.2]]) canang(f, x, z, f.g(x, z) + .07);
  // ---- family temple (merajan) in the north-east: only its towers show above the walls, so the light versions do
  const T = { lod: 1 }; throne(f, 25.6, -27.6, -.5, 6.8); for (const [x, tiers, s] of [[20.4, 7, 2.7], [15.6, 5, 2.4], [11.6, 3, 2.1]]) f.kit(kit.meru, x, -27.7, 0, { tiers, s, ...T });
  for (const [x, z, h, rf] of [[25.8, -22.4, 2.7, 'ijuk'], [25.8, -19.6, 2.5, 'thatch'], [25.8, -16.8, 2.4, 'ijuk']]) f.kit(kit.shrine, x, z, -Q, { h, roof: rf, ...T }); f.kit(kit.bale, 12.8, -20.6, Q, { w: 6, d: 3.6, roof: 'ijuk', h: 2.3, ...T }); f.kit(kit.tedung, 18.4, -26, 0, { h: 3.2, color: 0xe8c840, ...T }); f.kit(kit.tedung, 22.4, -26, 0, { h: 3.2, color: 0xf2eee2, ...T });
}
