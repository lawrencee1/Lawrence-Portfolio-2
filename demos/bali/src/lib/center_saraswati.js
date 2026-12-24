// Pura Taman Saraswati: the straight stone path between two lotus ponds, up to the brick and paras gate with golden doors.
// Local axes of the site: x to the east, z towards Jl Raya Ubud (z = 35 is the street edge). The path is x = -2..2.
import * as kit from './kit.js';
import { guardian } from './center_guardian.js';
import { Frame, S, C, LOTUS, KEY, PARAS, NEW, BRICK, mul, mix, sq, block, leaf, blob, tube, kori, mass, pillar, floor, lawn, apron, lit, hedge, stairs, lantern, pond, print, tiles, post, plinth, beams, innerGate, throne, far, rng } from './center.js';
import { kulkul, chair, table, sign, canang } from './center_things.js';
const PONDS = [[-19, 4.4, -2.75, 22.6], [2.75, 4.4, 10.6, 28.4], [11.1, 4.4, 17.6, 16]];
const TREE_Z = [25.4, 18.6, 11.8, 5.6], STATUE_Z = [21.9, 15.2, 8.6];

export function saraswati(f) {
  const { out, lod, W } = f, yAt = (x, z) => W.heightAt(x, z), K = o => ({ ...o, lod });
  const wall = (pts, o, near = true) => { const p = pts.map(q => f.w(...q)); if (lod > 1) { for (let i = 0; i + 1 < pts.length; i++) far.wall(f, ...pts[i], ...pts[i + 1], o.h); } else kit.wall(out, p, yAt, { ...o, lod: near ? lod : 1 }); };
  // ---- the temple behind the gate: walls, shrines, pavilions
  const gz = -3.6;
  if (lod > 1) far.wall(f, -19.7, gz, 19.7, gz, 2.5); else for (const [a, b] of [[-19.7, -12.9], [-9.1, -6], [6, 9.1], [12.9, 19.7]]) wall([[a, gz], [b, gz]], { h: 2.5 });
  if (lod < 2) wall([[-19.7, gz], [-19.7, -33.4], [19.7, -33.4], [19.7, gz]], { h: 2.1 }, false);
  if (lod > 1) { far.gate(f, 0, gz, 11, 15); far.meru(f, 4.5, -27, 3.2, 7); far.roof(f, -13.5, -13, 5.5, 9, 3.2, 2.2, C.ijuk); far.roof(f, 14, -13, 5.5, 8, 3.2, 2.2); far.roof(f, -11.5, 27, 17, 7.4, 3.3, 2.4); }
  else {
    const T = { lod: 1 }; f.kit(kit.meru, 4.5, -27, 0, { tiers: 7, s: 3, ...T }); f.kit(kit.meru, -3.5, -27.5, 0, { tiers: 5, s: 2.7, ...T }); throne(f, 13, -26.5, -.4, 7.6); // the inner court is closed: its towers are seen over the wall
    f.kit(kit.shrine, -9.5, -28.6, 0, { h: 3.4, ...T }); f.kit(kit.shrine, -13, -28.4, 0, { h: 3, ...T }); f.kit(kit.shrine, -16.4, -28, 0, { h: 2.8, roof: 'thatch', ...T }); f.kit(kit.shrine, 17.2, -21.5, -Math.PI / 2, { h: 2.8, ...T });
    f.kit(kit.bale, -14, -13, Math.PI / 2, { w: 8, d: 4.4, roof: 'ijuk', h: 2.5, floor: .7, ...T }); f.kit(kit.bale, 14.4, -13.5, -Math.PI / 2, { w: 7, d: 4.2, h: 2.5, floor: .6, ...T });
    if (!lod) for (const x of [-11, 11]) innerGate(f, x, gz, 0, { h: 4.9, back: false }); // side doors, shut like the great gate
  }
  for (const [k, x, z, s] of [['frangipani', -7.5, -8.5, 1.1], ['frangipaniPink', 8, -9, 1.05], ['palm', -17.6, -30.8, 1], ['palmB', 17.4, -31, .9], ['treeA', -8, -31.4, .8], ['frangipani', 9.4, -20, 1], ['shade', -17.5, -20.5, .75], ['areca', 17.9, -8.5, .9], ['frangipani', -2.4, -20.5, .9]]) f.tree(k, x, z, s);
  // ---- lotus ponds
  const near = (x, z) => { const a = Math.abs(x) - 2.75; return a < 1.2 ? .3 : a < 3 ? .62 : 1; };
  PONDS.forEach(([x0, z0, x1, z1], i) => pond(f, x0, z0, x1, z1, { seed: i + 3, keep: near, depth: .42, lotus: i === 2 ? .9 : 1 }));
  // ---- trees that lean over the path, on stone planters standing in the water
  TREE_Z.forEach((z, i) => { for (const s of [-1, 1]) { if (s < 0 && z > 22) continue; const x = s * 3.65, pink = (i + (s > 0 ? 1 : 0)) % 4 === 3; if (!lod) { const m = f.m('lmPit', x, z); sq(m, 0, 0, 1.35, 1.35, -.9, .1, [[1.05, 0, S.paras], [.05, .05], [.14, 0, LOTUS], [.05, -.03], [.02, -.25]], { color: PARAS }); const t = f.m('stone', x, z); block(t, 0, .3, 0, 1.05, .06, 1.05, S.paras, 0x3a2f22, 'b'); f.inst('fern', x + .3, .34, z + .3, i, .7); f.inst('blossoms', x, .38, z, i * 2, .8); } f.tree(pink ? 'frangipaniPink' : 'frangipani', x, z, 1.02 + (i % 2) * .14, { y: .3, rot: i * 1.7 + s, hit: false }); } });
  if (lod) { if (lod === 1) { far.gate(f, 0, gz, 12.6, 15); far.box(f, 0, 14.5, 4.4, 31, -.4, .16, NEW); far.roof(f, -11.5, 27, 17, 7.4, 3.3, 2.4); far.box(f, -11.5, 27, 14, 5, 0, 3.4, 0x6a4a34); far.box(f, 0, 1.6, 39, 5, -.4, .1, PARAS); far.roof(f, 15, 24.5, 9.4, 8.4, 3.5, 2.6); far.box(f, 15, 24.5, 7.4, 6.4, 0, 3.6, 0xb9a88a); } else far.roof(f, 15, 24.5, 9.4, 8.4, 3.5, 2.6); return; }

  // ---- the path
  floor(f, -2, 3.6, 2, 31.8, .05, { drape: 1, c: NEW }); floor(f, -.42, 3.6, .42, 31.8, .065, { drape: 1, c: mul(PARAS, .82) });
  floor(f, -19.4, -2, 19.4, 4.1, .05, { drape: 4, c: PARAS }); floor(f, -19.4, -33, 19.4, -4.4, .05, { drape: 5.7, c: mul(PARAS, .9) });
  const m = () => f.m(), curb = (z0, z1) => { for (const s of [-1, 1]) sq(m(), s * 2.2, (z0 + z1) / 2, .3, z1 - z0, -.7, 0, [[.95, 0, S.paras], [.03, .04], [.07, 0]], { color: mul(NEW, .95) }); };
  curb(4.4, 30.2); f.col(-2.35, 17.3, .5, 25.8); f.col(2.35, 17.3, .5, 25.8);
  // guardians and water spouts between the trees
  STATUE_Z.forEach((z, i) => { for (const s of [-1, 1]) {
    const p = f.m('lmPit', s * 2.95, z); sq(p, 0, 0, .86, .86, -.9, .1, [[1.2, 0, S.paras], [.04, -.05], [.16, 0, LOTUS], [.05, .06], [.07, 0]], { color: PARAS }); f.kit(guardian, s * 2.95, z, -s * Math.PI / 2, { h: 1.55, mirror: s > 0 }, .62);
    f.kit(kit.tedung, s * 2.95 + s * .5, z - .5, 0, { h: 3.1, r: .62, color: i % 2 ? 0xf2eee2 : 0xe8c840 }, .1); canang(f, s * 2.2, z + .7, .36);
    // stone fish that spits into the pond
    const x = s * 4.4, zz = z + 2.6, q = f.m('lmPit', x, zz); sq(q, 0, 0, .5, .5, -.9, .05, [[.75, 0, S.paras], [.06, .05], [.08, 0]], { color: PARAS }); tube(q, [[0, -.1, 0], [0, .25, -.1 * s], [s * .05, .55, 0], [s * .25, .62, 0], [s * .4, .5, 0]], t => .2 - .09 * t, mul(PARAS, .9), 0, 7); leaf(q, 0, .5, 0, -s, 0, .4, .3, PARAS); const w = f.m('lmPit', x, zz); w.a[3] = S.weave; w.a[0] = 0; tube(w, [[s * .4, .5, 0], [s * .75, .42, 0], [s * 1, .12, 0], [s * 1.1, -.42, 0]], t => .022 + .02 * t, 0xdfe9ea, S.weave, 4);
  } });
  for (const z of [28.6, 20.2, 13.4, 6.9]) for (const s of [-1, 1]) lantern(f, s * 2.25, z, .36, { h: .85, power: .55 });
  for (let i = 0; i < 9; i++) f.inst('blossoms', (i % 2 ? 1 : -1) * (.7 + (i * .37) % 1), .07 + f.g(0, 6 + i * 2.6), 6 + i * 2.6, i * 1.3, .9);
  // ---- the great gate
  const G = f.sub(0, gz), o = kori(G, { w: 4.9, d: 3, base: 1.62, body: 5.8, crown: 5, wings: [[2, 4.3, 2], [1.5, 2.9, 2]], dw: 1.65, dh: 3.3, glow: 95, step: 3.8, rise: 1.12, back: false }); const bz = o.D / 2;
  for (const s of [-1, 1]) { // guardians and umbrellas at the stairs, small towers where the wall begins
    lit(f, 110, 5, () => f.kit(guardian, s * 2.95, gz + bz + 1.7, 0, { h: 2.1, mirror: s > 0 })); f.kit(kit.tedung, s * 3.8, gz + bz + 1.9, 0, { h: 3.7, r: .78, color: 0xe8c840 }); f.kit(kit.tedung, s * 4.6, gz + bz + 1.1, 0, { h: 3.4, r: .72, color: 0xf2eee2 }); f.post(s * 2.95, gz + bz + 1.7, .55);
    lantern(f, s * 5.3, gz + bz + 2.2, 0, { h: 1.15, power: .9 }); f.tree('frangipani', s * 7.4, .4, 1.15, { rot: s + 1 }); f.inst('potCordyline', s * 9.2, .05, -.6, 0, 1.1); f.inst('potFrangipani', s * 12.9, .05, -.6, 0, 1); f.inst('croton', s * 6.6, .05, -1.8, s, .9); f.inst('fern', s * 8.2, .05, -2.2, s, 1); hedge(f, Math.min(s * 14.2, s * 17.4), -2.3, Math.max(s * 14.2, s * 17.4), -2.3, { h: .5, c: 0x4a6a24, flowers: 0xe8a02c, step: .34 });
  }
  f.lamp(0, 6.6, gz + 2.8, 0xffb060, 1.3); f.lamp(0, 3.4, gz + 3.8, 0xffc27a, 1.6);
  kulkul(f, -17.4, -6.6, { h: 9.4, w: 2.5 });
  apron(f, -6, 6, 31.8); apron(f, -19, -7.4, 31.8); apron(f, 10.8, 19.6, 31.6);
  // ---- street front: gate pillars, sign, low wall with a view over the lotus
  const zs = 31.2; for (const s of [-1, 1]) { pillar(f, s * 2.95, zs, { w: .9, h: 1.95, crown: 2 }); f.kit(guardian, s * 4.35, zs + 1.1, 0, { h: 1.9, mirror: s > 0 }, Math.min(0, f.g(s * 4.35, zs + 1.1))); f.kit(kit.tedung, s * 5.15, zs + .9, 0, { h: 3.2, r: .68, color: s > 0 ? 0xe8c840 : 0xf2eee2 }, Math.min(0, f.g(s * 5.15, zs + .9))); f.post(s * 4.35, zs + 1.1, .5); }
  wall([[3.6, zs], [10.6, zs]], { h: .95, pillar: 3.4 }); sign(f, 'saraswati', 7.6, 1.15, zs + .1, 2.9, .72, 0, { frame: PARAS, posts: false }); print(f.m('lmPrint'), 'dress', 4.1, 1.35, zs - .4 + .66, .55, .55, 0, {}); hedge(f, 3.8, 29.6, 10.2, 29.6, { h: .6, flowers: 0xe8508c });
  // ---- cafe terrace over the western pond
  { const x = -11.6, z = 26.9, w = 15.4, d = 6.4, t = .32; plinth(f, x, z, w + .4, d + .4, t, { solid: false }); const p = f.sub(x, z, 0, t), q = p.m(); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) post(q, (i / 5 - .5) * (w - .6), s * (d / 2 - .3), 0, 3, .17, { gold: true }); beams(p.m(), w - .6, d - .6, 2.96, .22, { gold: false, c: 0x6b4526 }); tiles(p, 0, 0, w + 1.6, d + 1.7, 3.05, 2.5, { over: [w - .6, d - .6] });
    const r = rng(5); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const X = (i / 4 - .5) * (w - 3), Z = s * 1.35; table(q, X, Z); for (const a of [0, 1, 2]) { const b = a * 2.1 + r(); chair(q, X + Math.sin(b) * .78, Z + Math.cos(b) * .78, b + Math.PI, 0x5c4630); } }
    for (const s of [-1, 1]) { block(q, s * (w / 2 - .3), 0, 0, .12, .75, d - 1, S.relief, PARAS, 'b'); } block(q, 0, .7, -d / 2 + .3, w - .6, .07, .07, S.wood, C.wood, ''); for (let i = 0; i < 40; i++) block(q, (i / 39 - .5) * (w - .8), 0, -d / 2 + .3, .05, .7, .05, S.wood, C.wood, 'tb'); sign(p, 'cafe', -3.4, 2.32, d / 2 + .05, 2.6, .62, 0, { posts: false }); for (const X of [-5, 0, 5]) p.lamp(X, 2.5, 0, 0xffc880, .8); for (const X of [-6.6, -2.2, 2.2, 6.6]) for (const s of [-1, 1]) { const q = p.m(); q.a[0] = 200; blob(q, X, 2.55, s * 1.35, .14, .16, .14, 0xf2dca8, S.weave, 7, 4); q.a[0] = 0; }
    f.col(x, z, w, d); wall([[-20, zs], [-3.7, zs]], { h: .8, pillar: 4 }); hedge(f, -5.7, 30.6, -4.3, 30.6, { h: .6, step: .34 }); hedge(f, -8.7, 30.6, -7.3, 30.6, { h: .6, step: .34 }); hedge(f, -14.7, 30.6, -13.3, 30.6, { h: .6, step: .34 }); f.tree('palmC', -20.2, 21.6, .9); }
  // ---- small brick coffee house on the corner of Jl Kajeng, garden behind it
  { const h = f.sub(15.2, 24.2), q = h.m(); plinth(h, 0, 0, 8, 7, .3); const w = 7.4, d = 6.4; sq(q, 0, 0, w, d, .3, 0, [[2.9, 0, S.brick, BRICK], [.06, .06], [.16, 0, KEY], [.06, .06]], { color: PARAS }); for (const a of [-1, 1]) for (const b of [-1, 1]) block(q, a * w / 2, .3, b * d / 2, .5, 2.95, .5, S.relief, PARAS, 'tb'); for (const X of [-2.2, 0, 2.2]) { block(q, X, .5, d / 2 + .02, 1.7, 2.3, .08, S.wood, 0x3a2a1c, 'n'); q.a[0] = 110; block(q, X, .62, d / 2 + .05, 1.45, 2.05, .05, S.wood, 0x3d4a48, 'n'); q.a[0] = 0; block(q, X, .5, d / 2 + .08, .07, 2.25, .05, S.wood, 0x3a2a1c, 'n'); } for (const Z of [-1.6, 1.6]) { q.a[0] = 110; block(q, -w / 2 - .02, .9, Z, .08, 1.6, 1.7, S.wood, 0x3d4a48, 'e'); q.a[0] = 0; } tiles(h, 0, 0, 9.4, 8.4, 3.45, 2.7, { over: [w, d] }); for (const X of [-2.6, 0, 2.6]) h.lamp(X, 2.6, d / 2 + .8, 0xffd090, .6); f.inst('potPalm', 10.9, .05, 28.8, 0, 1.1); f.inst('potCordyline', 19.4, .05, 28.7, 0, 1.1); wall([[10.6, zs], [20.2, zs - .2]], { h: .8, pillar: 4 }); }
  lawn(f, 11.2, 16.6, 19.6, 20.2); f.tree('frangipaniPink', 18.6, 18.4, 1); f.tree('palm', 19.4, 10.5, .95); f.inst('heliconia', 18.7, .06, 14.4, 0, 1); f.inst('heliconia', 18.9, .06, 7.4, 2, 1.1); f.tree('banana', 18.9, 5.2, 1); wall([[20.2, zs - .2], [20.2, 2.5]], { h: 1.6 }); wall([[20.2, -1.7], [20.2, gz]], { h: 1.6 }); floor(f, 19.4, -1.5, 23.9, 2.3, .06, { drape: 1.1, c: NEW }); // side way out to Jl Kajeng: the path does not end at the closed gate wall([[-20.2, 22.4], [-20.2, gz]], { h: 1.6 }); hedge(f, 18.1, 4.6, 18.1, 16, { h: .7 });
}
