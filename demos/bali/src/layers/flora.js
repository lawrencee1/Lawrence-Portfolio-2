// Where every tree and plant stands. Trees come from two jittered grids over the whole map plus rows along roads, fields and temples, always from the same seeds,
// so all three detail levels show the same trees in the same places: real models up close (lod 0), pictures of them in one light mesh further away (lod 1 and 2).
import { LAND, FLAG, noise2 } from '../world.js';
import { TREES, farTree, tint } from '../lib/flora_spec.js'; import { treeShade } from '../lib/flora_shapes.js'; import { channelSide } from '../lib/fields.js'; import { wallSet } from '../lib/arch.js';
const { yard, paddy, jungle, grass, garden, water, cemetery, sanctuary, ridge } = LAND;
/** Repeatable 0..1 from whole numbers. */
const hash = (i, j, k) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 974634777) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); h = Math.imul(h ^ h >>> 15, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const table = o => { let s = 0; const a = Object.entries(o).map(([k, w]) => [s += w, k]); return u => { u *= s; for (const [t, k] of a) if (u < t) return k; return a[a.length - 1][1]; }; };
const FOREST = table({ treeA: 30, treeB: 23, treeC: 11, tulip: 4, palm: 11, palmB: 9, bamboo: 7, banana: 5 }), PALMS = table({ palm: 44, palmB: 40, banana: 8, treeA: 8 }), GROVE = table({ bamboo: 70, treeA: 20, palm: 10 }), SACRED = table({ giant: 60, banyan: 5, treeB: 16, treeC: 6, treeA: 10, palm: 3 }),
  YARD = table({ palm: 13, palmB: 5, palmC: 9, areca: 7, mango: 14, jackfruit: 9, frangipani: 12, frangipaniPink: 4, treeA: 8, banana: 8, cane: 4, papaya: 4, treeC: 3, traveller: 2, tulip: 1.5 }), LANE = table({ frangipani: 26, frangipaniPink: 9, palm: 12, palmC: 6, areca: 10, mango: 12, jackfruit: 8, treeA: 5, bougainPink: 6, bougainOrange: 3, bougainWhite: 2 }), LOW = table({ frangipani: 9, frangipaniPink: 4, bougainPink: 8, bougainOrange: 5, bougainWhite: 4, banana: 15, papaya: 8, cane: 11, shrub: 20, areca: 9, palmC: 4 }),
  HEDGEROW = table({ frangipani: 22, frangipaniPink: 8, bougainPink: 17, bougainOrange: 9, bougainWhite: 6, banana: 12, areca: 8, papaya: 5, cane: 7, palmC: 6 }), BUND = table({ palm: 48, palmB: 26, palmC: 12, banana: 7, papaya: 3, treeA: 4 }), STREET = table({ shade: 56, treeC: 12, frangipani: 14, mango: 9, treeA: 9 }), UNDER = table({ banana: 18, shrub: 58, cane: 8, treeA: 16 });
const PAD = { giant: 2.7, banyan: 4, shade: .6, banana: 1.7, bamboo: 2.2, cane: 1.6, bougainPink: 1.5, bougainOrange: 1.5, bougainWhite: 1.5, shrub: 1.1, traveller: 1.4, papaya: .9, areca: .9 };
const grey = v => Math.round(v * 255) * 0x10101;
let onMain = false;   // was the last road found by room() a bigger one? Those have their own row of street trees.
/** Distance to the nearest road edge (up to 8 m) if a plant fits here, otherwise -1. */
function room(W, x, z, pad) { if (!W.inWorld(x, z, 1) || (x > -872 && x < -860 && z > -300 && z < -286)) return -1;   // the box is the entrance steps of Pura Gunung Lebah, just outside its site
  const R = Math.max(8, pad + .1), q = W.nearestRoad(x, z, R), d = q ? q.edge : R; onMain = !!q && q.e.cls <= 3; return d <= pad || W.buildingAt(x, z, Math.min(pad, 1.6)) >= 0 || W.siteAt(x, z, Math.max(1, pad)) || inPool(W, x, z) ? -1 : d; }
const pools = new WeakMap();
function inPool(W, x, z) { let b = pools.get(W); if (!b) pools.set(W, b = W.pools.map(p => { let a = 1e9, c = 1e9, d = -1e9, e = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); d = Math.max(d, p[i]); c = Math.min(c, p[i + 1]); e = Math.max(e, p[i + 1]); } return [a - 1, c - 1, d + 1, e + 1]; })); return b.some(q => x > q[0] && x < q[2] && z > q[1] && z < q[3]); }
// Gates of the places on the main street, in the axes of their site: no tree of ours may stand in front of them.
const GATES = { market: [[0, 17.6]], puradesa: [[0, 18]], palace: [[12, 35.2], [-25, 30.2]], saraswati: [[0, 31.2]], wantilan: [[0, 13]] }, gates = new WeakMap();
function hidesGate(W, x, z, r) { let g = gates.get(W); if (!g) gates.set(W, g = Object.entries(GATES).flatMap(([id, P]) => { const s = W.site(id), c = Math.cos(s?.rot), n = Math.sin(s?.rot); return s ? P.map(([u, v]) => [s.x + u * c + v * n, s.z - u * n + v * c]) : []; })); return g.some(q => Math.hypot(q[0] - x, q[1] - z) < r); }
/** In or against the irrigation channel that runs along one side of a road through the fields. */
function inChannel(W, x, z, pad) { if (W.landAt(x, z) !== paddy && !near(W, x, z, 4.5, l => l === paddy) && W.landAt(x + 3.2, z + 3.2) !== paddy && W.landAt(x - 3.2, z - 3.2) !== paddy && W.landAt(x + 3.2, z - 3.2) !== paddy && W.landAt(x - 3.2, z + 3.2) !== paddy) return false; const r = W.nearestRoad(x, z, 3.2, { skip: e => e.flags & 3 || e.len < 12 }); return !!r && r.edge < 1.35 + pad && r.side === channelSide(r.e); }
/** Places where a tree would be in the way, whatever row or grid it came from: gates, streams, channels, the forest paths. */
const inTheWay = (W, k, x, z) => { const T = TREES[k] || TREES.banyan; return hidesGate(W, x, z, Math.max(11.5, 5.5 + T.w * .8)) || !!W.nearestWater(x, z, .7 + T.r) || inChannel(W, x, z, .75 + T.r) || W.landAt(x, z) === sanctuary && W.roadDist(x, z, 4) < 1.6 + T.r * .5; };
const near = (W, x, z, d, f) => f(W.landAt(x + d, z)) || f(W.landAt(x - d, z)) || f(W.landAt(x, z + d)) || f(W.landAt(x, z - d));
/** All trees with their root inside the rectangle: put(kind, x, z, rot, s, sy, tint, distance to the road). lod 2 leaves out the knee-high ones. */
function trees(W, x0, z0, x1, z1, lod, put) {
  const inside = (x, z) => x >= x0 && x < x1 && z >= z0 && z < z1;
  const add = (k, x, z, a, b, c, d, { size = 1, dark = 0, roadD, clear = 0 } = {}) => {
    const t = TREES[k], pad = PAD[k] ?? Math.max(1.1, t.r * 3); let s = size * (.82 + .36 * a), sy = .92 + .18 * b;
    // a bougainvillea stays on its own side of the compound wall, all of it
    if (k.startsWith('bougain')) for (let n = 0; ; n++) { const q = W.nearestRoad(x, z, 5), o = q ? wallSet(q.e) + .2 + t.w * s - q.edge : 0; if (o < .01) break; if (n > 1) return; const l = q.edge + q.e.w / 2 || 1; x += (x - q.x) / l * (o + .02); z += (z - q.z) / l * (o + .02); roadD = undefined; }
    if (lod === 2 && t.h * s < 2.2) return; const e = roadD ?? room(W, x, z, Math.max(clear, pad * Math.min(1, s))); if (e < 0) return;
    if (e < 2 && /frangi|mango/.test(k)) s = Math.max(s, 1.05); put(k, x, z, c * 6.283, s, sy, /bougain/.test(k) ? grey(.92 + .08 * a) : tint(x, z, d, b, dark), e);
  };
  // --- grid 1, 10 m: the canopy. Grid 2, 7.5 m: small garden trees and the layer below the canopy.
  for (const [G, seed] of [[10, 0], [7.5, 40]]) for (let j = Math.floor(z0 / G) - 1; j <= Math.floor(z1 / G) + 1; j++) for (let i = Math.floor(x0 / G) - 1; i <= Math.floor(x1 / G) + 1; i++) {
    let x = (i + .1 + .8 * hash(i, j, seed)) * G, z = (j + .1 + .8 * hash(i, j, seed + 1)) * G; const p = hash(i, j, seed + 2); if (x < x0 - 5 || x > x1 + 5 || z < z0 - 5 || z > z1 + 5) continue; const L = W.landAt(x, z), big = !seed, u = hash(i, j, seed + 3), a = hash(i, j, seed + 4), b = hash(i, j, seed + 5), c = hash(i, j, seed + 6), d = hash(i, j, seed + 7);
    if (L === paddy) { // never out in the fields: palms on the rim only, pulled towards the edge
      if (p > (big ? .5 : .16)) continue; const q = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([e, f]) => { const l = W.landAt(x + e * 6, z + f * 6); return l !== paddy && l !== water; }); if (!q) continue; for (let n = 0; n < 3 && W.landAt(x, z) === paddy; n++) { x += q[0] * 1.6; z += q[1] * 1.6; } if (inside(x, z)) add(big ? BUND(u) : 'shrub', x, z, a, b, c, d); continue;
    }
    if (!inside(x, z)) continue;
    if (L === jungle || L === sanctuary) {
      const holy = L === sanctuary; if (p > (big ? holy ? .72 : .95 : holy ? .34 : lod ? .22 : .42)) continue; if (W.nearestWater(x, z, big ? 2.6 : 1.8)) continue;
      // bridges: no crown may poke through the deck
      const br = W.nearestRoad(x, z, 11, { skip: e => !(e.flags & FLAG.bridge) }); let k, size = 1, dark = holy ? .12 : .05; const n = noise2(x / 74 + 9, z / 74);
      if (!big) { k = holy && u < .8 ? 'shrub' : UNDER(u); size = k === 'treeA' ? .5 : k === 'shrub' ? 1.35 : 1; dark += .06; } else k = holy ? SACRED(u) : n > .74 ? GROVE(u) : n < .24 ? PALMS(u) : FOREST(u);
      if (!holy && near(W, x, z, 13, l => l === ridge)) { if (big && u < .6) { k = u < .3 ? 'treeA' : 'banana'; size = k === 'treeA' ? .5 : .9; } else if (big) k = u > .85 ? 'palmB' : 'shrub'; }   // the ridge walk keeps its views
      if (br) { const top = W.heightAt(x, z) + TREES[k].h * size * 1.1; if (br.edge < TREES[k].w * size + .5 && top > br.y - .6) { if (br.edge < 2 || W.heightAt(x, z) + 1.8 > br.y) continue; k = 'shrub'; size = 1.2; } }
      add(k, x, z, a, b, c, d, { size, dark, clear: holy ? 1.6 : 0 }); continue;   // the forest paths stay clear
    }
    if (L === yard) {
      if (p > (big ? .84 : .66)) continue; const e = room(W, x, z, .9); if (e < (big ? onMain ? 3.6 : 2.7 : 3.5)) continue; let k = !big ? LOW(u) : e < 5 ? LANE(u) : YARD(u); const pad = PAD[k] ?? Math.max(1.1, TREES[k].r * 3); if (e <= pad || pad > .9 && W.buildingAt(x, z, Math.min(1.6, pad)) >= 0) { k = u < .4 ? 'areca' : u < .7 ? 'papaya' : 'shrub'; } add(k, x, z, a, b, c, d, { roadD: e }); continue;
    }
    if (L === ridge) { if (big && p < .16 && near(W, x, z, 9, l => l !== ridge)) add(u < .65 ? 'palmB' : 'treeA', x, z, a, b, c, d, { size: u < .65 ? .9 : .5 }); continue; }
    if (L === cemetery) { if (p < .3) add(u < .75 ? 'frangipani' : 'treeC', x, z, a, b, c, d, { size: 1.1 }); continue; }
    if (L === grass || L === garden) { if (p < (big ? .42 : .3)) add(big ? YARD(u) : LOW(u), x, z, a, b, c, d); }
  }
  // --- along roads: palms beside lanes that cross the fields, shade trees on the main streets
  for (const e of W.edgesIn(x0 - 6, z0 - 6, x1 + 6, z1 + 6)) {
    if (e.flags & (FLAG.bridge | FLAG.tunnel) || e.len < 8) continue; const main = e.cls <= 3, name = main ? W.roadName(e) : '', leafy = /Raya Ubud|Monkey Forest/.test(name), step = main ? leafy ? 19 : 30 : 8.5;
    for (let s = step * (.3 + .5 * hash(e.id, 1, 9)), n = 0; s < e.len - 3; s += step, n++) {
      const q = W.along(e, s); if (q.x < x0 - 6 || q.x > x1 + 6 || q.z < z0 - 6 || q.z > z1 + 6) continue;
      for (const side of [-1, 1]) { const h = k => hash(e.id * 2 + (side > 0), n, k + 90), o = e.w / 2 + (main ? 1.05 + h(0) * .5 : 1.3 + h(0) * 1.6), x = q.x - q.dz * o * side, z = q.z + q.dx * o * side; if (!inside(x, z)) continue; const L = W.landAt(x, z);
        if (L === paddy || L === grass) { if (h(1) < (main ? .5 : .2 + .4 * noise2(q.x / 60, q.z / 60))) add(BUND(h(2)), x, z, h(3), h(4), h(5), h(6)); }
        else if (main && L === yard && h(1) < (leafy ? .5 : .3) && W.roadDist(x, z, 1.2) > .8 && W.buildingAt(x, z, .45) < 0 && !W.siteAt(x, z, 1.5)) { const k = STREET(h(2)); add(k, x, z, h(3), h(4), h(5), h(6), { size: k === 'shade' ? .86 : k === 'frangipani' ? 1.1 : .9, roadD: 1 }); }
        else if (!main && L === yard && e.cls < 9 && h(1) < .55) { const k = HEDGEROW(h(2)), f = wallSet(e) + 1.1 + h(7) * .5; add(k, q.x - q.dz * (e.w / 2 + f) * side, q.z + q.dx * (e.w / 2 + f) * side, h(3), h(4), h(5), h(6), { size: k.startsWith('bougain') ? 1.18 : 1.05 }); } } // just behind the compound wall, spilling over it
    }
  }
  // --- frangipani around the outside of temples and landmarks, and a sacred banyan beside some temples (inside belongs to their builders)
  for (const t of W.sites) {
    const R = Math.hypot(t.w, t.d) / 2 + 12; if (t.w < 12 || t.x + R < x0 || t.x - R > x1 || t.z + R < z0 || t.z - R > z1) continue; const c = Math.cos(t.rot), n = Math.sin(t.rot), id = Math.round(t.x * 7 + t.z * 13), P = 2 * (t.w + t.d), at = (u, v) => [t.x + u * c + v * n, t.z - u * n + v * c];
    if (t.kind === 'temple' && hash(id, 0, 200) < .6) for (const [u, v] of [[1, -1], [-1, -1], [1, 1], [-1, 1]]) { const [x, z] = at(u * (t.w / 2 + 4.6), v * (t.d / 2 - 3)); if (room(W, x, z, 2.3) > 0 && W.landAt(x, z) !== paddy) { if (inside(x, z)) put(lod ? 'banyan' : 'banyanTemple', x, z, id, .62 + .16 * hash(id, 1, 200), 1, tint(x, z, .5, .5, .06), 3); break; } }
    for (let s = 4, k = 0; s < P; s += 7.5, k++) { if (hash(id, k, 210) > .5) continue; const o = 2.3 + hash(id, k, 211) * 1.6, w = t.w / 2, h = t.d / 2, [u, v] = s < t.w ? [s - w, -h - o] : s < t.w + t.d ? [w + o, s - t.w - h] : s < 2 * t.w + t.d ? [w - (s - t.w - t.d), h + o] : [-w - o, h - (s - 2 * t.w - t.d)], [x, z] = at(u, v); if (inside(x, z) && W.landAt(x, z) !== paddy) add(hash(id, k, 212) < .72 ? 'frangipani' : hash(id, k, 212) < .85 ? 'frangipaniPink' : 'palmC', x, z, hash(id, k, 213), hash(id, k, 214), hash(id, k, 215), .8); }
  }
}
// ---------------------------------------------------------------- near ground: ferns, taro, pots, hedges, creepers, fallen leaves
const WET = table({ taro: 34, fern: 34, heliconia: 16, alang: 16 }), STEEP = table({ fern: 46, vines: 26, shrubS: 28 }), DAMP = table({ fern: 34, shrubS: 20, taro: 12, heliconia: 12, alang: 13, cordylineGreen: 9 }), SHADE = table({ fern: 54, shrubS: 20, taro: 26 }), BED = table({ fern: 14, shrubS: 15, croton: 16, cordyline: 12, cordylineGreen: 8, heliconia: 13, taro: 8, potPalm: 5, potCordyline: 4, potFern: 4 }), VERGE = table({ alang: 30, fern: 17, croton: 11, cordyline: 9, potCordyline: 9, potFrangipani: 9, potFern: 9, hedge: 3, hedgeCroton: 2, hedgeRed: 1 });
function understorey(t, W, out, q) {
  const G = 3.7, dens = q === 'low' ? .5 : 1; let count = 0; const max = 520 * dens;
  const small = (k, x, z, rot, s, sy, col, o = 0, tx = 0, tz = 0) => { if (inChannel(W, x, z, k === 'shrubS' ? .7 : .35)) return; out.inst(k === 'shrubS' ? 'shrub' : k, x, W.heightAt(x, z) + o, z, rot, s, sy, col, tx, tz); count++; };
  const flat = (k, x, z, rot, s, up) => { const n = W.normalAt(x, z, 1), c = Math.cos(rot), v = Math.sin(rot), a = n[0] * c - n[2] * v, b = n[0] * v + n[2] * c; small(k, x, z, rot, s, 1, 0xffffff, up, Math.atan2(b, n[1]), -Math.atan2(a, n[1])); };
  for (let j = Math.floor(t.z0 / G); j <= Math.floor(t.z1 / G); j++) for (let i = Math.floor(t.x0 / G); i <= Math.floor(t.x1 / G); i++) {
    const x = (i + hash(i, j, 300)) * G, z = (j + hash(i, j, 301)) * G; if (x < t.x0 || x >= t.x1 || z < t.z0 || z >= t.z1) continue; const p = hash(i, j, 302) / dens, L = W.landAt(x, z), u = hash(i, j, 303), a = hash(i, j, 304), b = hash(i, j, 305), rot = hash(i, j, 306) * 6.283;
    if (L === jungle || L === sanctuary) {
      if (p > .6) continue; const holy = L === sanctuary, r = W.nearestRoad(x, z, 13), d = r ? r.edge : 13; if (p > (d < 9 ? holy ? .54 : .6 : holy ? .2 : .17)) continue;
      if (holy && d < 1.5 && u < .7 && d > -1.2 && !(r.e.flags & FLAG.bridge)) { flat(u < .55 ? 'litter' : 'blossoms', x, z, rot, .8 + a * .7, .02); continue; } if (d < .45 + (holy ? .5 : 0) || count > max || W.buildingAt(x, z, .4) >= 0 || W.siteAt(x, z, .6)) continue;
      const sl = W.slopeAt(x, z, 1.5), wd = L === water ? 0 : W.nearestWater(x, z, 5)?.dist ?? 9; if (wd < .4) continue; const k = sl > .62 ? STEEP(u) : wd < 4 ? WET(u) : holy ? SHADE(u) : DAMP(u); if (k === 'shrubS' && (holy && d < 1.7 || wd < .8)) continue; const col = tint(x, z, a, b, holy ? .12 : .06);
      if (k === 'vines') { const gx = W.heightAt(x + 1, z) - W.heightAt(x - 1, z), gz = W.heightAt(x, z + 1) - W.heightAt(x, z - 1); small(k, x, z, Math.atan2(-gx, -gz), .8 + a * .5, 1, col, .35, Math.atan(Math.hypot(gx, gz) / 2) - Math.PI / 2 + .12); } else small(k, x, z, rot, (k === 'fern' ? 1 : .85) + a * .55, 1, col, -.04); continue;
    }
    if (L === yard || L === grass || L === garden) {
      if (p > .34) continue; const r = W.nearestRoad(x, z, 6), d = r ? r.edge : 6; if (d < .35 || p > (d < 1.7 ? .34 : .24) || count > max || r && d < 1.9 && r.e.flags & FLAG.sidewalk || W.buildingAt(x, z, .55) >= 0 || W.siteAt(x, z, .8) || inPool(W, x, z) || W.nearestWater(x, z, .7)) continue;
      const k = d < 1.7 ? VERGE(u) : BED(u), hedge = k.startsWith('hedge'); if (d < .75 && !/alang|fern|pot/.test(k)) continue; small(k, x, z, hedge && r ? Math.atan2(r.dirx, r.dirz) + Math.PI / 2 : rot, k === 'shrubS' ? .6 + a * .5 : k === 'alang' ? .45 + a * .4 : .8 + a * .4, 1, /pot|croton/i.test(k) ? 0xffffff : tint(x, z, a, b), -.02); continue;
    }
    if (L === paddy) { if (p > .3 || count > max) continue; const r = W.nearestRoad(x, z, 2.2); if (r && r.edge > .25 && r.edge < 1.5) small(u < .7 ? 'alang' : u < .86 ? 'fern' : 'taro', x, z, rot, .45 + a * .45, 1, tint(x, z, a, b), -.04); }
  }
}
/** Trees that other layers placed by name (this layer runs last): give them their shadow up close, and move far ones into the shared far mesh. */
function adopt(t, out) {
  const g = c => Math.round(255 * Math.min(1, c) ** (1 / 2.2));
  for (const k of Object.keys(TREES).concat('banyanTemple')) for (const n of t.lod ? [k, k + '1', k + '2'] : [k]) { const a = out.insts[n], q = TREES[k] ? k : 'banyan'; if (!a) continue; for (let i = 0; i < a.length; i += 11) t.lod ? farTree(out.mesh('floraFar'), q, a[i], a[i + 1], a[i + 2], a[i + 3], a[i + 4], a[i + 5], g(a[i + 6]) << 16 | g(a[i + 7]) << 8 | g(a[i + 8]), .5) : treeShade(out.mesh('floraShade'), q, a[i], a[i + 1], a[i + 2], a[i + 3], a[i + 4], a[i + 5]); if (t.lod) delete out.insts[n]; }
}
export function build(t, W, out, opts) {
  adopt(t, out);
  const m = t.lod ? out.mesh('floraFar') : null, sh = t.lod ? null : out.mesh('floraShade');
  trees(W, t.x0, t.z0, t.x1, t.z1, t.lod, (k, x, z, rot, s, sy, col, edge) => {
    if (inTheWay(W, k, x, z)) return;
    const y = W.heightAt(x, z) - .12; if (m) return farTree(m, k, x, y, z, rot, s, sy, col, hash(x * 10 | 0, z * 10 | 0, 5)); out.inst(k, x, y, z, rot, s, sy, col);
    treeShade(sh, TREES[k] ? k : 'banyan', x, y, z, rot, s, sy); const T = TREES[k] || TREES.banyan; if (edge < 6 && T.r) out.collide(x, z, T.r * s, 0, 0, y - 1, y + 6); if (/^frangi/.test(k) && W.slopeAt(x, z, 1.5) < .3 && hash(x * 10 | 0, z * 10 | 0, 6) < .55) out.inst('blossoms', x + Math.sin(rot) * 1.1, y + .16, z + Math.cos(rot) * 1.1, rot, 1.1);
  });
  if (!t.lod) understorey(t, W, out, opts?.q);
}
