// The model behind every tree name, the size of its far picture, and its cheap shadow. Worker-safe.
import * as G from './flora_geo.js'; import { TREES, TREE_ID } from './flora_spec.js';
export const SHAPE = {
  palm: () => G.palm(3), palmB: () => G.palm(8, { h: 19.4, bend: 1.7, L: 4.8, fronds: 20, nuts: 5, r0: .24, nut: 0xb5772c }), palmC: () => G.palm(21, { h: 6.6, bend: 1.3, L: 4.9, fronds: 20, nuts: 6, r0: .3, dead: 1, nut: 0xc88a30, full: 1 }),
  areca: () => G.areca(5), cane: () => G.cane(6), traveller: () => G.traveller(7), banyan: () => G.banyan(4), giant: () => G.giant(9), treeA: () => G.treeA(12), treeB: () => G.treeB(13), treeC: () => G.treeC(14), tulip: () => G.tulip(15), shade: () => G.shade(16), mango: () => G.mango(17), jackfruit: () => G.jackfruit(18),
  frangipani: () => G.frangipani(24), frangipaniPink: () => G.frangipani(31, true), banana: () => G.banana(26), bamboo: () => G.bamboo(27), papaya: () => G.papaya(28), bougainPink: () => G.bougain(29, 0xe0428c), bougainOrange: () => G.bougain(30, 0xf08a3c), bougainWhite: () => G.bougain(32, 0xfaf5ea), shrub: () => G.shrub(33),
};
/** Views in the far-picture atlas: [elevation, azimuth]. */
export const VIEWS = [[.1, 0], [.1, Math.PI / 2], [.1, Math.PI], [.1, -Math.PI / 2], [.62, 0], [.62, 2.0944], [.62, 4.1888], [1.2, 0]], ROWS = Object.keys(TREES).length;
const sizes = new Map();
/** [half width, height, lowest y] of the picture of a tree. */
export function picture(kind) { let d = sizes.get(kind); if (d) return d; const m = SHAPE[kind](); let R = 0, y0 = 0, y1 = 0; for (let i = 0; i < m.n; i++) { R = Math.max(R, Math.hypot(m.pos[i * 3], m.pos[i * 3 + 2])); y0 = Math.min(y0, m.pos[i * 3 + 1]); y1 = Math.max(y1, m.pos[i * 3 + 1]); } y0 = Math.max(y0, -.15); sizes.set(kind, d = [R * 1.03, (y1 - y0) * 1.02, y0]); return d; }
/** Shadow of one tree: two upright cards and one lying in the crown, cut out with the far pictures. m = out.mesh('floraShade'). Six triangles instead of hundreds in the shadow pass. */
export function treeShade(m, kind, x, y, z, rot, s = 1, sy = 1) {
  const key = Math.round(x * 5) * 1e5 + Math.round(z * 5); if ((m.shaded ||= new Set()).has(key)) return; m.shaded.add(key);   // never two shadows for one tree
  const [R, H, y0] = picture(kind), id = TREE_ID[kind], h = H / 2 * Math.cos(.1) + R * Math.sin(.1), cy = (y0 + H / 2) * sy, h2 = H / 2 * Math.cos(1.2) + R * Math.sin(1.2), w = TREES[kind].h > 9 ? .8 : .66; m.at(x, y, z, rot, s);
  const quad = (p, f) => { const e = 1 / 128, a = p.map((q, i) => m.v(...q, 0, 1, 0, (f + (i === 1 || i === 2 ? 1 - e : e)) / 8, (id + (i > 1 ? 1 - e : e)) / ROWS)); m.face(a[0], a[1], a[2]); m.face(a[0], a[2], a[3]); };
  quad([[-R, cy - h * sy, 0], [R, cy - h * sy, 0], [R, cy + h * sy, 0], [-R, cy + h * sy, 0]], 0); quad([[0, cy - h * sy, R], [0, cy - h * sy, -R], [0, cy + h * sy, -R], [0, cy + h * sy, R]], 1); quad([[-R, H * w * sy, h2], [R, H * w * sy, h2], [R, H * w * sy, -h2], [-R, H * w * sy, -h2]], 7); m.at();
}
