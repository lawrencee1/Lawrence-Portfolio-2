// Plants as props. Trees have three names: palm (close up), palm1 and palm2 (a far picture of the same tree, two triangles).
// Tree shadows do not come from the props but from the tile mesh "floraShade" (three picture cards per tree): add treeShade() from lib/flora_shapes.js beside a tree you place yourself.
import * as G from '../lib/flora_geo.js'; import { TREES, TREE_ID } from '../lib/flora_spec.js'; import { SHAPE } from '../lib/flora_shapes.js'; import { Mesh } from '../mesh.js'; import { toGeometry } from '../registry.js'; import { floraMat, farMat } from '../mats/flora.js';
const SMALL = {
  banyanTemple: () => G.banyan(4, { cloth: true }), fern: () => G.fern(40), taro: () => G.taro(41), heliconia: () => G.heliconia(42), cordyline: () => G.cordyline(43), cordylineGreen: () => G.cordyline(44, 0x4a7a30, 0xa0c050), croton: () => G.shrub(45, { cell: 'croton', dark: 0xa8a8a0, light: 0xffffff, n: 10, R: .5, h: 1.2 }), alang: () => G.alang(46),
  hedge: () => G.hedge(47), hedgeCroton: () => G.hedge(48, 1), hedgeRed: () => G.hedge(49, 2), vines: () => G.vines(50), hangRoots: () => G.roots(51), litter: () => G.litter(52), blossoms: () => G.litter(53, 'blossom'), potCordyline: () => G.pot(54, 0), potFrangipani: () => G.pot(55, 1), potFern: () => G.pot(56, 2), potPalm: () => G.pot(57, 3),
};
const CASTS = new Set(['banyanTemple', 'heliconia', 'hedge', 'hedgeCroton', 'hedgeRed', 'potPalm', 'potFrangipani']), geo = new Map();
export const treeGeometry = n => { if (!geo.has(n)) geo.set(n, toGeometry(SHAPE[n]())); return geo.get(n); };
const farCard = n => { const m = new Mesh(); m.setAux(TREE_ID[n], 100, 100, 128); const id = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => m.v(0, 0, 0, 0, 0, 1, u, v)); m.face(id[0], id[1], id[2]); m.face(id[0], id[2], id[3]); return toGeometry(m); };
export const props = {};
for (const n of Object.keys(TREES)) { props[n] = ctx => ({ parts: [{ geometry: treeGeometry(n), material: floraMat(ctx) }], cast: false }); props[n + '1'] = props[n + '2'] = ctx => ({ parts: [{ geometry: farCard(n), material: farMat(ctx) }], cast: false, receive: false }); }
for (const n in SMALL) props[n] = ctx => ({ parts: [{ geometry: toGeometry(SMALL[n]()), material: floraMat(ctx) }], cast: CASTS.has(n) });
