// Village temples (pura): 51 real ones in and around Ubud, each on its own flattened ground (W.sites, kind 'temple').
// Plan of a Balinese temple: a split gate leads into the outer yard with the drum tower and pavilions; a roofed gate with closed doors guards the raised inner yard,
// where shrines and tiered towers stand along the far wall and the side nearer to the mountain or the sunrise, with the throne of the highest god in the north-east corner.
import { rng } from '../world.js';
import * as K from '../lib/kit.js';
import { surf, q4 } from '../lib/kit_core.js'; import { treeShade } from '../lib/flora_shapes.js';
const plans = new Map(), Y = 0xe8c840, WH = 0xf4f0e4;
/** How grand a temple is, from its name: village and royal temples are bigger than market, clan or cemetery ones. */
const rank = n => /puseh|desa|batur|gunung|batukaru|batu karu|swargan/i.test(n) ? .85 : /penataran|dalem|taman|ulun|pucak/i.test(n) ? .6 : .3;
/** Everything that stands in a temple, decided once so all detail levels agree. Local x runs along the front, z points out of the gate. */
function plan(W, s) {
  if (plans.has(s)) return plans.get(s);
  const r = rng(Math.abs(Math.round(s.x * 7.3 + s.z * 13.1)) + 5), pick = a => a[Math.floor(r() * a.length)], { w, d } = s, c = Math.cos(s.rot), n = Math.sin(s.rot), P = (x, z) => [s.x + x * c + z * n, s.z - x * n + z * c], G = (x, z) => W.heightAt(...P(x, z));
  const items = [], walls = [], paths = [], rich = Math.min(1, Math.max(0, rank(s.name || '') + (r() - .5) * .5)), brick = r() < .66, small = d < 20 || w < 14, roof = r() < .75 ? 'ijuk' : 'thatch', poleng = /dalem|prajapati|merajapati/i.test(s.name || '');
  const put = (f, x, z, rot, o = {}, { y, max = 2, col, near } = {}) => { items.push({ f, x, z, y: y ?? G(x, z), rot, o, max, near }); if (col) items[items.length - 1].col = col; };
  // the north-east (kaja-kangin) corner in local terms: which side wall is nearer to the mountain and the sunrise
  const east = (c + n > 0 ? 1 : -1), hw = w / 2 - .35, zf = d / 2 - .45, zb = -d / 2 + .35;
  const gh = small ? 3.6 + rich * .8 : 5.2 + rich * 1.7, gap = small ? 1.6 : 2, gx = small ? 0 : (r() - .5) * w * .1, wh = small ? 1.6 : 1.9 + rich * .25, gw = gap / 2 + gh * .42;
  const zi = small ? zf : d / 2 - Math.max(9, d * (.36 + r() * .06)), kh = 6.2 + rich * 2.2, kw = kh * .33, fl = kh * .09;
  // --- front
  put('candiBentar', gx, zf, 0, { gap, h: gh, brick }); for (const q of [-1, 1]) items.push({ col: [gh * .43, gh * .27], x: gx + q * (gap / 2 + gh * .22), z: zf, rot: 0, max: 0 });
  walls.push({ pts: [[-hw, zi], [-hw, zf], [gx - gw, zf]], h: wh }, { pts: [[gx + gw, zf], [hw, zf], [hw, zi]], h: wh });
  const room = q => { const p = P(gx + q * (gap / 2 + gh * .24), d / 2 + 1.4); return W.roadDist(p[0], p[1], 4) > .8; }; for (const q of [-1, 1]) if (room(q)) { const gz = zf + gh * .14 + .75; put('guardian', gx + q * (gap / 2 + gh * .22), gz, 0, { h: small ? 1.3 : 1.7 + rich * .3, mirror: q < 0 }, { max: 1, col: [.8, .8] }); if (rich > .45) put('tedung', gx + q * (gap / 2 + gh * .22 + .75), gz - .1, 0, { h: 2.9, r: .62, color: q < 0 ? WH : Y }, { max: 1 }); }
  if (r() < .55) for (const q of [-1, 1]) if (room(q)) put('umbul', gx + q * (gw + .5), zf + .7, q < 0 ? Math.PI : 0, { h: 5.4, color: pick([Y, WH, 0xb23a2c]), trim: WH }, { max: 1 });
  const sx = gx + (r() < .5 ? -1 : 1) * (gw + 1.25); if (Math.abs(sx) + 1 < hw) items.push({ sign: true, x: sx, z: zf + .2, rot: 0, y: G(sx, zf) + wh * .5, max: 0 });
  paths.push([gx, d / 2 + 5, gx, zi + (small ? -d * .35 : 1.2), gap * .92]);
  // --- the raised inner yard
  let top = -1e9; const za = small ? zb : zi; for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) top = Math.max(top, G(-hw + 2 * hw * i / 6, zb + (za - zb) * j / 6)); const yk = small ? 0 : G(0, zi), yi = small ? top + .06 : Math.max(top + .12, yk + fl - .1); let zone = small ? zf - gh * .14 - 1 : zi - kh * .11;
  if (small) walls.push({ pts: [[-hw, zf], [-hw, zb], [hw, zb], [hw, zf]], h: wh }), walls.shift(), walls.shift(), walls.push({ pts: [[-hw, zf], [gx - gw, zf]], h: wh }, { pts: [[gx + gw, zf], [hw, zf]], h: wh });
  else {
    put('koriAgung', 0, zi, 0, { h: kh, w: 1.15 + rich * .25, brick, stairs: 'front', dragons: rich > .72 }, { y: yk, col: [kh * .7, kh * .25] }); const kd = Math.round(fl / .19) * .28 + kh * .15;
    walls.push({ pts: [[-kw, zi], [-hw, zi], [-hw, zb], [hw, zb], [hw, zi], [kw, zi]], h: wh * .86, y: yi, foot: yi - top + 1.6 });
    for (const q of [-1, 1]) { put('guardian', q * (1.75 + kh * .06), zi + kd + .1, 0, { h: 1.45 + rich * .3, mirror: q > 0 }, { max: 0, col: [.7, .7] }); put('tedung', q * (2.5 + kh * .07), zi + kh * .16 + .4, 0, { h: 3, r: .65, color: q > 0 ? Y : WH, tiers: rich > .6 ? 2 : 1 }, { max: 1 }); put('lantern', q * (kh * .4 + .8), zi + .9, 0, { h: 1.15 }, { max: 0 }); }
    // --- outer yard: drum tower in a front corner, music pavilion, a place to wait, a frangipani
    const side = r() < .5 ? -1 : 1, od = zf - zi, kz = zf - 1.9, ks = 7 + rich * 1.6; put('kulkul', side * (hw - ks * .19 - .3), kz, 0, { h: ks, brick, roof }, { col: [ks * .32, ks * .32] });
    const bw = Math.min(5.6, hw - 3.4), bd = Math.min(3.4, od * .4); put('bale', -side * (hw - bd / 2 - .9), zi + od / 2 + .3, -side * -Math.PI / 2, { w: Math.min(bw, od - 3), d: bd, h: 2.3, floor: .55, posts: 3, roof: r() < .7 ? 'tile' : roof, brick }, { col: [Math.min(bw, od - 3), bd] });
    if (od > 9.5) put('bale', side * (hw - 2), zi + 2.6, -side * Math.PI / 2, { w: 2.8, d: 2.4, h: 2.1, floor: .5, posts: 2, roof: 'tile', brick }, { col: [2.8, 2.4] }); items.push({ tree: 1.0 + r() * .25, x: side * (hw - 2.4 - r()), z: zi + od * .52, rot: r() * 6, max: 2, col: [.5, 0] });
  }
  // --- shrines: the far wall, then the sacred side wall, with the lotus throne in the corner between them
  const yo = { y: yi }, back = zb + 1.5, px = east * (hw - 1.9), ph = small ? 2.6 + rich : 4 + rich * 1.4, cloth = () => poleng && r() < .5 ? 'poleng' : r() < .72 ? 'yellow' : 'white';
  const p0 = ph * .33 + .5, toW = [[0, 1], [-east, 0]].map(([a, b]) => [a, b, a * c + b * n]).sort((a, b) => a[2] - b[2])[0]; // the throne looks west if it can
  put('padmasana', px, zb + p0 + .2, Math.atan2(toW[0], toW[1]), { h: ph }, { ...yo, col: [ph * .6, ph * .6] }); for (const q of [-1, 1]) put('tedung', px - east * (p0 + .3) * (q > 0 ? 1 : .2), zb + p0 + (q > 0 ? .1 : ph * .42 + .5), 0, { h: 2.7, r: .55, color: q > 0 ? Y : WH }, { ...yo, max: 1 });
  // Meru roofs follow the rank of the deity: 9 and 11 belong to the highest temples, and we do not know these shrines, so village temples stay at 3 to 7.
  const main = small ? (rich > .4 ? 3 : 1) : rich > .82 ? 7 : rich > .55 ? 5 : 3, row = [], ms = small ? 1.5 : 2.1 + rich * .35; row.push(['meru', ms * 1.4, { tiers: main, s: ms, brick }]); if (!small && rich > .35) row.push(['meru', 2.5, { tiers: main > 5 ? 5 : 3, s: 1.75, brick }]); if (rich > .72) row.push(['meru', 2.3, { tiers: 3, s: 1.6, brick }]);
  const free = 2 * hw - p0 * 2 - 1.2; let used = row.reduce((a, b) => a + b[1], 0); while (used + 1.7 < free) { const big = r() < .35, h = big ? 3.1 : 2.3 + r() * .5; row.push(['shrine', big ? 1.9 : 1.6, { h, roof: r() < .8 ? roof : 'tile', cloth: cloth(), brick: brick && r() < .5 }]); used += row[row.length - 1][1]; } if (row.length > 2) row.splice(0, 0, row.pop()); if (row.length > 4) row.splice(1, 0, row.pop());
  let x = -east * (hw - .5); const slack = (free - used) / row.length; for (const [f, wd, o] of row) { x += east * (wd + slack) / 2; put(f, x, zb + Math.max(1.3, (o.s || 1) * .72 + .35), 0, o, { ...yo, col: [wd * .6, wd * .6] }); if (f === 'meru' && o.tiers > 3 && !small) for (const q of [-1, 1]) put('tedung', x + q * (o.s * .78), zb + o.s * 1.35 + .5, 0, { h: 2.8, r: .5, color: q > 0 ? Y : WH }, { ...yo, max: 0 }); x += east * (wd + slack) / 2; }
  let z = zb + p0 * 2 + 1.6; const zend = zone - 1.4; while (z < zend) { const h = 2.2 + r() * .7; if (r() < .85) put(r() < .1 && rich > .5 ? 'ganesha' : 'shrine', east * (hw - 1.15), z, -east * Math.PI / 2, { h, roof: r() < .8 ? roof : 'tile', cloth: cloth(), brick: brick && r() < .4 }, { ...yo, col: [1, 1] }); z += 1.75 + r() * .5; }
  if (!small) { const L = Math.min(6.4, (zone - zb) * .42), bx = -east * (hw - 2.6), bz = (zb + zone) / 2 + 1.6; put('bale', bx, bz, east * Math.PI / 2, { w: L, d: 3, h: 2.2, floor: .5, posts: 4, roof: r() < .5 ? roof : 'tile', brick }, { ...yo, col: [L, 3] });
    if ((zone - zb) > 15 && rich > .4) put('bale', east * .4, zone - 3.4, 0, { w: 4.4, d: 3, h: 2.3, floor: .45, posts: 3, roof, brick }, { ...yo, col: [4.4, 3] }); put('offerings', east * (hw - p0 * 2 - 1.6), zb + 4.4, 0, { w: 1.7, n: 3 }, { ...yo, max: 0 }); if (r() < .7) items.push({ tree: .85 + r() * .3, x: -east * (hw - 1.8), z: zb + 4.6, y: yi, rot: r() * 6, max: 2 }); }
  else if (r() < .8) items.push({ tree: .75 + r() * .2, x: -east * (hw - 1.6), z: zf - 2.6, y: yi, rot: r() * 6, max: 2 });
  for (const q of [-1, 1]) put('lantern', q * 1.75, zb + 4.75, 0, { h: 1.05 }, { ...yo, max: 0 }); // stone lanterns light the shrines at night
  // a tall bamboo penjor bending over the road beside some gates, and checked cloth round the trunk of the tree in the inner yard
  if (r() < .45) { const q = sx > gx ? -1 : 1, x = gx + q * (gw + 1.7), g = P(x, zf + 1.1); if (Math.abs(x) < hw && W.roadDist(g[0], g[1], 4) > .35) items.push({ prop: 'penjor', x, z: zf + 1.1, rot: 0, max: 1, s: .9 + r() * .15, col: [.2, .2] }); }
  for (const i of items.filter(i => i.tree && i.y !== undefined)) if (r() < .6) put('polengWrap', i.x, i.z, i.rot, { r: .17 * i.tree, h: .5 * i.tree, r2: .15 * i.tree }, { y: i.y + .22 * i.tree, max: 0 });
  const o = { s, P, G, c, n, items, walls, paths, yi, hw, zb, zi: small ? zf - gh * .12 : zi, small, brick }; plans.set(s, o); return o;
}
export function temple(out, W, s, lod) {
  const p = plan(W, s), { P, G } = p, L = { lod };
  for (const w of p.walls) K.wall(out, w.pts.map(q => P(...q)), w.y === undefined ? (x, z) => W.heightAt(x, z) : () => w.y, { h: w.h, foot: w.foot ?? .6, brick: p.brick, lod, pillar: 3.6 });
  for (const i of p.items) { if (lod > i.max) continue; const [x, z] = P(i.x, i.z), y = i.y ?? G(i.x, i.z), rot = s.rot + (i.rot || 0); if (i.col && !lod) out.collide(x, z, i.col[0], i.col[1], rot); if (i.tree) { out.inst(lod ? 'frangipani' + lod : i.x > 0 ? 'frangipani' : 'frangipaniPink', x, y, z, rot, i.tree); if (!lod) treeShade(out.mesh('floraShade'), 'frangipani', x, y, z, rot, i.tree); } else if (i.prop) out.inst(lod ? i.prop + 'Far' : i.prop, x, y, z, rot, i.s); else if (i.sign) sign(out, x, y, z, rot, W, s); else if (i.f) K[i.f](out, x, y, z, rot, { ...i.o, ...L }); }
  if (lod > 1) return; const m = out.mesh('stone').at(s.x, 0, s.z, s.rot), { hw, zb, zi, yi } = p;
  // swept ground of the inner yard with a paved walk, and the stone path in from the road
  surf(m, K.SURF.grain, 0, 150); const top = (x0, x1, z0, z1, y, c) => q4(m, x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z0, 0, 1, 0, x0, -z1, x1, -z1, x1, -z0, x0, -z0, c); top(-hw, hw, zb, zi, yi, 0x7d705c); if (lod) return surf(m, 0); surf(m, K.SURF.slab, 0, 60); top(-1.1, 1.1, zb + 2.4, zi, yi + .03, 0xa09a8e); top(-hw + 1.2, hw - 1.2, zb + 2.4, zb + 4, yi + .035, 0xa09a8e);
  for (const [x0, z0, x1, z1, w] of p.paths) { const n = Math.ceil(Math.abs(z1 - z0) / 1.2); let a = null; for (let i = 0; i <= n; i++) { const z = z0 + (z1 - z0) * i / n, q = P(x0, z); if (W.roadDist(q[0], q[1], 3) < .12) { a = null; continue; } const b = [-w / 2, 0, w / 2].map(o => G(x0 + o, z) + .045); if (a && (!p.small || a[1] > yi - .3)) for (const k of [0, 1]) { const l = x0 + (k - 1) * w / 2, r = l + w / 2; q4(m, l, a[0][k], a[1], r, a[0][k + 1], a[1], r, b[k + 1], z, l, b[k], z, 0, 1, 0, l, -a[1], r, -a[1], r, -z, l, -z, 0x9a948a); } a = [b, z]; } } surf(m, 0);
}
/** Stone board with the temple's real name. The letters are drawn by the 'templeSign' material: one row per temple of the tile. */
function sign(out, x, y, z, rot, W, s) {
  const m = surf(out.mesh('stone').at(x, y, z, rot), 0); m.box(0, .02, 0, 1.9, .74, .1, 0x5c5952, ''); m.box(0, .72, .2, .05, .04, .4, 0x2a2622, ''); m.box(0, .61, .4, .24, .1, .16, 0x2a2622, 'b'); surf(m, K.SURF.weave, 255); m.box(0, .6, .4, .18, .02, .11, 0xf0d8a8, ''); surf(m, 0); // with a small lamp above it
  const all = templesIn(W, out.tileBox), i = all.indexOf(s), n = Math.max(1, all.length); if (i < 0) return;
  out.light(x + Math.sin(rot) * .42, y + .56, z + Math.cos(rot) * .42, 0xffc27a, .45); out.mesh('templeSign').at(x, y, z, rot).quad([-.88, -.28, .062], [.88, -.28, .062], [.88, .32, .062], [-.88, .32, .062], 0xffffff, [[0, 1 - (i + 1) / n], [1, 1 - (i + 1) / n], [1, 1 - i / n], [0, 1 - i / n]]);
}
export const templesIn = (W, t) => W.sites.filter(s => s.kind === 'temple' && s.x >= t.x0 && s.x < t.x1 && s.z >= t.z0 && s.z < t.z1);
export function build(tile, W, out) { out.tileBox = tile; for (const s of templesIn(W, tile)) temple(out, W, s, tile.lod); }
