// The plant list shared by the tile layer (worker) and the props (page). No DOM, no three.js here.
import { noise2 } from '../world.js';
// Order = row in the far-tree picture atlas, so add new kinds at the end. r = trunk radius for the bike to bump into, w = crown radius, h = height (metres, before instance scale).
export const TREES = {
  palm: { h: 15, w: 4.6, r: .3 }, palmB: { h: 20, w: 4.4, r: .3 }, palmC: { h: 8, w: 4.4, r: .32 }, areca: { h: 9.5, w: 2, r: .12 }, cane: { h: 4, w: 2, r: .5 }, traveller: { h: 6.5, w: 3.4, r: .3 },
  banyan: { h: 21, w: 13, r: 2.2 }, giant: { h: 30, w: 9, r: 1.3 }, treeA: { h: 14, w: 6, r: .35 }, treeB: { h: 21, w: 6, r: .4 }, treeC: { h: 17, w: 8, r: .4 }, tulip: { h: 18, w: 5.4, r: .35 },
  shade: { h: 12, w: 8, r: .42 }, mango: { h: 8.5, w: 4.2, r: .3 }, jackfruit: { h: 10, w: 3.4, r: .28 }, frangipani: { h: 4.8, w: 2.9, r: .2 }, frangipaniPink: { h: 4.8, w: 2.9, r: .2 },
  banana: { h: 4.6, w: 2.4, r: .5 }, bamboo: { h: 14, w: 6, r: 1 }, papaya: { h: 4.6, w: 1.5, r: .14 }, bougainPink: { h: 2.6, w: 1.3, r: .2 }, bougainOrange: { h: 2.6, w: 1.3, r: .2 }, bougainWhite: { h: 2.6, w: 1.3, r: .2 }, shrub: { h: 1.5, w: 1.2, r: 0 },
};
export const TREE_ID = Object.fromEntries(Object.keys(TREES).map((k, i) => [k, i]));
const rgb = (r, g, b) => Math.min(255, r * 255) << 16 | Math.min(255, g * 255) << 8 | Math.min(255, b * 255);
/** Never one flat green: brightness and warmth drift slowly over the land and jump a little from tree to tree. a, b: 0..1 of its own. */
export const tint = (x, z, a, b, dark = 0) => { const w = noise2(x / 46, z / 46) * .6 + b * .4, l = .84 + .16 * a - dark; return rgb(l * (.84 + .2 * w), l * (.93 + .06 * w), l * (.98 - .26 * w)); };
/** Write one far-away tree (a picture that turns to the camera) into the tile mesh "floraFar". Two triangles. */
export function farTree(m, kind, x, y, z, rot, s, sy, tint, rnd = 0) {
  const nx = Math.sin(rot), nz = Math.cos(rot); m.setAux(TREE_ID[kind], Math.min(255, s * 100), Math.min(255, sy * 100), rnd * 255); const id = [];
  // all four corners sit on the root; only the bounding box is widened (the shader takes these offsets off again)
  for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) id.push(m.v(x + (u ? 8 : -8), y + (v ? 24 : 0), z, nx, 0, nz, u, v, tint)); m.face(id[0], id[1], id[2]); m.face(id[0], id[2], id[3]);
}
