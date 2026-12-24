// Pura Desa Ubud, the village temple: high carved walls on the main street, split gate, great roofed gate, and the tall merus of the inner court.
// Local axes: x to the east, z towards Jl Raya Ubud. Holiest side = north-east.
import * as kit from './kit.js';
import { guardian } from './center_guardian.js';
import { S, C, PARAS, NEW, BRICK, mul, sq, block, stairs, kori, carvedWall, floor, lawn, apron, lit, hedge, lantern, pavilion, throne, far } from './center.js';
import { kulkul, sign, canang } from './center_things.js';
const Q = Math.PI / 2;
export function puradesa(f) {
  const { out, lod, W } = f, yAt = (x, z) => W.heightAt(x, z), K = o => ({ ...o, lod }), wall = (pts, h) => { if (lod) { for (let i = 0; i + 1 < pts.length; i++) far.wall(f, ...pts[i], ...pts[i + 1], h); } else kit.wall(out, pts.map(q => f.w(...q)), yAt, { h, t: .42, lod: 1 }); };
  for (const [k, x, z, s] of [['frangipani', 5.4, 14.2, 1.05], ['frangipani', -5, 9.4, 1], ['frangipaniPink', 9.8, 6.6, .9], ['frangipani', 7.6, -1.6, 1], ['frangipani', -5.6, -1.4, 1], ['palm', -12.4, -16.6, .95], ['treeA', 12.2, 1, .6]]) f.tree(k, x, z, s);
  f.tree('banyan', -12, 21.4, .5, { rot: 2.2, y: f.g(-12, 21.4) }); wall(lod > 1 ? [[14, -18.6], [14, 18]] : [[-14, 18], [-14, -18.6], [14, -18.6], [14, 18]], 2.8);
  const MERU = [[3.2, -15, 7, 3.2], [-2.6, -15.4, 5, 2.8], [-7.6, -15.6, 3, 2.5], [-11.4, -15.4, 3, 2.1]];
  if (lod > 1) { far.gate(f, 0, 3, 9.6, 13); far.wall(f, -14, 18, 14, 18, 3.2); for (const [x, z, n, w] of MERU.slice(0, 2)) far.meru(f, x, z, w, n); far.roof(f, 10.2, 11.4, 6, 9.6, 3.4, 2.4); return; }
  if (lod) { far.gate(f, 0, 3, 9.6, 13); far.gate(f, -2.6, 18, 2.8, 8.4); far.gate(f, 2.6, 18, 2.8, 8.4); far.wall(f, -14, 18, -4, 18, 3.2); far.wall(f, 4, 18, 14, 18, 3.2); for (const [x, z, n, s] of MERU) far.meru(f, x, z, s, n); far.box(f, 11, -15, 2.8, 2.8, 0, 7, PARAS); far.roof(f, 10.2, 11.4, 6, 9.6, 3.4, 2.4); far.roof(f, -10.4, -7, 6, 8.6, 3.2, 2.2, C.ijuk); far.box(f, -11, 13.6, 2.8, 2.8, 0, 9, 0x9a5a42); far.roof(f, -11, 13.6, 4.4, 4.4, 9, 2.4); return; }
  // ---- floors
  floor(f, -13.7, -18.2, 13.7, 2, .05, { drape: 5.5, c: mul(PARAS, .92) }); floor(f, -2, 4, 2, 22, .06, { drape: 1.5, c: NEW }); floor(f, -13.7, 3.6, 13.7, 6.2, .05, { drape: 5.5, c: PARAS }); floor(f, -14, 18.3, 14, 21.6, .045, { drape: 1.6, c: mul(NEW, .95) }); for (const s of [-1, 1]) lawn(f, s < 0 ? -13.6 : 2.1, 6.3, s < 0 ? -2.1 : 13.6, 17.6, .05, null, .25);
  // ---- street front
  apron(f, -3.2, 3.2, 21.4);
  lit(f, 85, 11, () => f.kit(kit.candiBentar, 0, 18, 0, K({ gap: 2.2, h: 8.6 }))); f.col(0, 18, 8.4, 2.2); carvedWall(f, -14, 18, -4, 18, { h: 3.3, drop: 1.2 }); carvedWall(f, 4, 18, 14, 18, { h: 3.3, drop: 1.2 }); stairs(f.m(), 0, 20.3, 2.4, .3, { n: 2, run: .36 });
  for (const s of [-1, 1]) { const y = f.g(s * 3.2, 20.2); f.kit(guardian, s * 3.2, 20.2, 0, { h: 2.2, mirror: s > 0 }, y); f.post(s * 3.2, 20.2, .6); f.kit(kit.tedung, s * 4.2, 20, 0, { h: 3.6, r: .76, color: 0xe8c840 }, y); f.kit(kit.tedung, s * 5, 19.7, 0, { h: 3.3, r: .7, color: 0xf2eee2 }, y); lantern(f, s * 6.2, 19.8, f.g(s * 6.2, 19.8), { h: 1.1, power: .8 }); }
  sign(f, 'puradesa', 9.4, 1.1, 18.36, 3.6, .9, 0, { posts: false, frame: PARAS, glow: 120 }); f.lamp(9.4, 2.4, 19.4, 0xffc070, .6); hedge(f, 5.6, 19, 13.6, 19, { h: .5, flowers: 0xe8508c, y: 0 });
  // ---- outer court: drum tower, meeting pavilions
  kulkul(f, -11, 13.6, { h: 11.4, w: 2.9, dark: true }); { const p = pavilion(f, 10.4, 11.4, -Q, { w: 8, d: 4.2, base: .6, h: 2.7, nx: 4, back: false, rise: 2.2, lite: true }); p.lamp(0, 2.8, 0, 0xffc880, .7); }
  const T = { lod: 1 }; f.kit(kit.bale, -9.6, 8.6, 0, { w: 5.4, d: 3, roof: 'ijuk', h: 2.3, floor: .6, ...T }); f.col(-9.6, 8.6, 5.4, 3);
  // ---- great gate and the wall between the courts
  const G = f.sub(0, 3), o = kori(G, { w: 4, d: 2.5, base: 1.3, body: 4.7, crown: 5, wings: [[1.7, 3.5, 2], [1.3, 2.4, 2]], dw: 1.35, dh: 2.7, glow: 80, step: 3.2, back: false }), bz = o.D / 2; carvedWall(f, -14, 3, -5.2, 3, { h: 2.9 }); carvedWall(f, 5.2, 3, 14, 3, { h: 2.9 });
  for (const s of [-1, 1]) { G.kit(guardian, s * 2.6, bz + 1.4, 0, { h: 1.9, mirror: s > 0 }); G.kit(kit.tedung, s * 3.4, bz + 1.4, 0, { h: 3.4, r: .74, color: 0xe8c840 }); G.inst('potFrangipani', s * 4.8, .05, bz + 1.2, 0, .9); G.inst('croton', s * 7, .05, 1, s, .9); } G.lamp(0, 5.2, bz + 1.2, 0xffb060, 1.2);
  // ---- inner court, seen only over the walls
  for (const [x, z, tiers, s] of MERU) f.kit(kit.meru, x, z, 0, { tiers, s, ...T }); throne(f, 11, -15, -.5, 7.2); for (const [z, h, roof] of [[-10, 3, 'ijuk'], [-6.8, 2.8, 'thatch'], [-3.8, 2.7, 'ijuk']]) f.kit(kit.shrine, 12, z, -Q, { h, roof, ...T });
  f.kit(kit.bale, -10.4, -7, Q, { w: 7, d: 4.2, roof: 'ijuk', h: 2.5, floor: .7, ...T }); f.kit(kit.bale, 3.4, -6.6, 0, { w: 4.4, d: 3.4, roof: 'ijuk', h: 2.3, floor: .7, ...T }); for (const [x, z, c] of [[1.2, -12.4, 0xe8c840], [5.2, -12.4, 0xf2eee2], [-4.4, -13, 0xe8c840], [9.2, -12.8, 0xe8c840]]) f.kit(kit.tedung, x, z, 0, { h: 3.4, r: .7, color: c, ...T });
  f.inst('cordyline', 6.6, .05, -16.6, 0, 1); f.inst('fern', -5, .05, -17, 0, 1); for (const [x, z] of [[0, 20.9], [0, 6.6]]) canang(f, x, z, f.g(x, z) + .08);
}
