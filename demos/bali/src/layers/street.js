// Street life: signs with the real place names, shopfront goods, offerings, penjor, power poles and cables, parked scooters, street furniture, the football field.
// lod 0 = everything, lod 1 = poles, penjor and sign colours, lod 2 = nothing. Text is painted on the page: the worker only says where each name goes (lib/street_signs.js).
import { FLAG, ROAD, BKIND, rng, hash2 } from '../world.js';
import { signBand, floorY, wallRuns, wallSet, shopUnits, SHOP_SET, toMap } from '../lib/arch.js';
import { net, within, standY, footY } from '../lib/street_net.js';
import { SignSheet, signLook, SUB, PLAIN } from '../lib/street_signs.js';
import { PAT, bar, tube, card, stand } from '../lib/street_geo.js';
import { shrine } from '../lib/kit.js';
const PAINT = [0xd8d4cc, 0x1f2124, 0xb3261e, 0x7fb6c4, 0xf1e3c0, 0x3a5f8a, 0x8b8f94, 0xe07a4a, 0x5a7a5c, 0xe8b6b0, 0xf4f2ec, 0x6a1f2a, 0x2a4a44], CARS = [0xe8e8e6, 0xe8e8e6, 0x1f2124, 0xa9adb2, 0x7a1f22, 0x2f3f52], CLOTHS = [0xc8302a, 0x2f7a52, 0x2a5f9a, 0xe0a82a, 0xd8d0c0], UMBUL = [0xd8302a, 0xf0c030, 0xf4f0e4, 0x2f6ab0, 0x2f8a4a, 0xe07a20];
const pick = (r, a) => a[Math.floor(r() * a.length)], paveOf = e => e.flags & FLAG.sidewalk ? 1.6 : .3;

export function build(t, W, out, opts) { if (t.lod === 2) return; (t.lod ? far : near)(t, W, out, net(W), opts); }

// ------------------------------------------------------------------ middle distance
function far(t, W, out, N) {
  for (const p of within(N.poles, t.x0, t.z0, t.x1, t.z1)) out.inst('poleFar', p.x, W.heightAt(p.x, p.z), p.z, p.rot + Math.PI / 2, 1, p.big ? 1 : .84);
  for (const p of within(N.penjor, t.x0, t.z0, t.x1, t.z1)) out.inst('penjorFar', p.x, W.heightAt(p.x, p.z), p.z, p.rot, p.s);
  const m = out.mesh('street'); for (const i of W.buildingsIn(t.x0, t.z0, t.x1, t.z1)) { if (W.bMeta[i * 4] !== BKIND.shop) continue; const b = W.building(i), q = signBand(b, W); if (!q) continue; m.at(b.x, q.base, b.z, b.rot); for (const s of shopSigns(b, q)) { const L = signLook(s.kind, s.seed, s.name); m.setAux(L.glow * .5, 0, 0, 0); const w = s.w / 2, y = q.y, z = q.z + .1; m.quad([s.x - w, y - .3, z], [s.x + w, y - .3, z], [s.x + w, y + .3, z], [s.x - w, y + .3, z], L.bg); } }
}
/** Which names go above which shop units. A place name sits in the middle, neighbours without a name on the map get everyday words. */
function shopSigns(b, q) {
  const U = q.units, r = rng(b.id * 5 + 1), out = [], n = U.length, from = b.place ? n >> 1 : -1, span = b.place ? (n === 2 ? 2 : n >= 5 ? 2 : 1) : 0;
  if (b.place) { const a = U[n === 2 ? 0 : from], z = U[Math.min(n - 1, (n === 2 ? 0 : from) + span - 1)], w = Math.min(5.4, (z.x + z.w / 2 - a.x + a.w / 2) * .88); out.push({ name: b.place.name, kind: b.place.kind, x: (a.x + z.x) / 2, w: Math.max(w, 1.8), seed: b.id * 7 + 3, real: true, unit: a.i, span }); }
  const far = Math.hypot(b.x, b.z) > 1500; for (const u of U) { if (b.place && u.i >= out[0].unit && u.i < out[0].unit + out[0].span) continue; const h = r(), [name, kind] = PLAIN[Math.floor((far ? r() ** .8 : r() ** 1.15) * PLAIN.length)]; if (h < (b.place ? .62 : .8)) out.push({ name, kind, x: u.x, w: Math.min(3.4, u.w * (.55 + r() * .3)), seed: b.id * 7 + 31 + u.i * 13, unit: u.i, span: 1 }); }
  return out;
}

// ------------------------------------------------------------------ close by
function near(t, W, out, N, opts) {
  const m = out.mesh('street'), g = out.mesh('goods'), sheet = new SignSheet(out.mesh('signs')), taken = [], S = { t, W, out, m, g, sheet, rich: opts?.q !== 'low' };
  S.free = (x, z, r) => !taken.some(p => (p[0] - x) ** 2 + (p[1] - z) ** 2 < (p[2] + r) ** 2); S.take = (x, z, r) => taken.push([x, z, r]);
  S.put = (name, x, z, rot = 0, o = {}) => out.inst(name, x, o.y ?? standY(W, x, z), z, rot, o.s || 1, o.sy || 1, o.tint ?? 0xffffff, o.tx || 0, o.tz || 0);
  const box = [t.x0, t.z0, t.x1, t.z1]; S.gateUse = new Map();
  poles(S, within(N.poles, ...box)); for (const s of within(N.spans, ...box)) cables(S, s);
  for (const p of within(N.posts, ...box)) namePost(S, p); for (const p of within(N.mirrors, ...box)) { S.put('mirror', p.x, p.z, p.rot); out.collide(p.x, p.z, .06); S.take(p.x, p.z, .3); }
  for (const p of within(N.signals, ...box)) signal(S, p); for (const p of within(N.penjor, ...box)) { out.inst('penjor', p.x, footY(W, p), p.z, p.rot, p.s); out.collide(p.x, p.z, .09); S.take(p.x, p.z, .3); }
  for (const p of W.points) if (p[1] >= t.x0 && p[1] < t.x1 && p[2] >= t.z0 && p[2] < t.z1) point(S, p);
  const later = []; for (const i of W.buildingsIn(...box)) { const k = W.bMeta[i * 4]; if (k === BKIND.shop) shop(S, W.building(i)); else if (W.bRef[i * 3 + 1] >= 0) later.push(W.building(i)); }
  gates(S); for (const b of later) placeAtGate(S, b); kerbParking(S); field(S);
  const T = sheet.done(); if (T) out.tex.signs = T;
}

// ---- power poles, lamps and the famous tangle of cables
function poles(S, list) {
  const { W, out, g } = S; for (const p of list) {
    footY(W, p);    const r = rng(p.seed), type = p.trafo ? 'poleTrafo' : p.big ? 'pole' : 'poleSmall', k = p.h / (p.big ? 9 : 7.2); out.inst(type, p.x, p.y, p.z, p.rot + Math.PI / 2, 1, k); out.collide(p.x, p.z, p.big ? .17 : .14); S.take(p.x, p.z, .35);
    if (p.lamp) { const y = p.y + (p.big ? 6.1 : 4.9) * k, s = p.big ? 1 : .62; out.inst('lampArm', p.x, y, p.z, p.rot, s); out.light(p.x + Math.sin(p.rot) * 1.72 * s, y + .4 * s, p.z + Math.cos(p.rot) * 1.72 * s, p.big ? 0xffd9a0 : 0xffc27a, p.big ? 1 : .6); }
    if (r() < .34) { g.at(p.x, p.y, p.z, p.rot + (r() < .5 ? 1 : -1) * Math.PI / 2); g.setAux(0); const y = 1.15 + r() * .4, q = p.big ? .16 : .13, u = r() < .5 ? 'flyers0' : 'flyers1'; stand(g, u, 0, y, q, .42, .42); }
    else if (p.big && r() < .3) { g.at(p.x, p.y, p.z, p.rot + Math.PI / 2 * (r() < .5 ? 1 : -1)); g.setAux(0); stand(g, r() < .7 ? 'road0' : 'road1', 0, 2.25, .17, .52, .52); }
    if (S.rich) drops(S, p, r);
  }
}
function rope(S, a, b, sag, thick, seg, seed, color = 0x141416, wob = 0) {
  const c = S.out.mesh('cables'); c.at(); c.setAux(0, 90, seed & 255, 0); const L = Math.hypot(b[0] - a[0], b[2] - a[2]), ids = []; const P = i => { const t = i / seg; return [a[0] + (b[0] - a[0]) * t + (wob ? Math.sin(t * 19 + seed) * wob : 0), a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t) + (wob ? Math.cos(t * 23 + seed * 2) * wob : 0), a[2] + (b[2] - a[2]) * t]; };
  for (let i = 0; i <= seg; i++) { const p = P(i), q = P(Math.min(seg, i + .5)), o = P(Math.max(0, i - .5)), d = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], l = Math.hypot(...d) || 1; for (const s of [-1, 1]) ids.push(c.v(...p, d[0] / l, d[1] / l, d[2] / l, s, thick, color)); if (i) { const k = ids.length - 4; c.face(ids[k], ids[k + 1], ids[k + 3]); c.face(ids[k], ids[k + 3], ids[k + 2]); } }
  return L;
}
function cables(S, { a, b, seed }) {
  footY(S.W, a); footY(S.W, b);  const r = rng(seed + 9), arm = (p, u, y) => { const t = p.rot + Math.PI / 2; return [p.x + Math.cos(t) * u, p.y + y * p.h / (p.big ? 9 : 7.2), p.z - Math.sin(t) * u]; }, flip = Math.cos(a.rot - b.rot) < 0 ? -1 : 1, L = Math.hypot(a.x - b.x, a.z - b.z), sg = L * .016;
  const line = (u, ya, yb, sag, th, seg, col, wob) => rope(S, arm(a, u * (a.big ? 1 : .5), ya), arm(b, u * flip * (b.big ? 1 : .5), yb), sag, th, seg, seed + ya * 10 + u * 100 | 0, col, wob), hi = p => p.big ? 8.93 : 7.17, lo = p => p.big ? 8.13 : 6.9, tel = p => p.big ? 6.75 : 5.2;
  for (const u of [-.74, 0, .74]) line(u, hi(a), hi(b), sg * (1 + r() * .3), .013, 6, 0x3a3b3d); if (a.big && b.big) for (const u of [-.5, .5]) line(u, lo(a), lo(b), sg * 1.3, .016, 6, 0x222224);
  const n = (a.big && b.big ? 6 : 3) + Math.floor(r() * 3); for (let i = 0; i < n; i++) line((r() - .5) * .2, tel(a) - r() * .5, tel(b) - r() * .5, L * (.018 + r() * .03), .014 + r() * r() * .03, S.rich ? 9 : 6, 0x121214, r() < .35 ? .05 : 0);
  if (r() < .5) line(.05, tel(a), tel(b), L * .024, .055, 9, 0x101012, .02);
}
function drops(S, p, r) { // thin wires from the pole to the nearest houses
  const { W } = S, c = W.buildingsIn(p.x - 17, p.z - 17, p.x + 17, p.z + 17).map(i => [Math.hypot(W.bRect[i * 5] / 10 - p.x, W.bRect[i * 5 + 1] / 10 - p.z), i]).sort((a, b) => a[0] - b[0]).slice(0, 3); for (const [, i] of c) if (r() < .75) { const b = W.building(i); if (b.kind === BKIND.shed) continue; const [x, z] = toMap(b, (r() - .5) * b.w * .8, b.d / 2 - .1), y = W.heightAt(b.x, b.z) + b.floors * 3.1 - .1 - r() * .4, L = Math.hypot(x - p.x, z - p.z); if (L < 24) rope(S, [p.x, p.y + (p.big ? 7.2 : 6) - r() * .8, p.z], [x, y, z], L * .05, .012, 5, i); }
}

// ---- signs on posts
function street(S, x, y, z, rot, w, h, c, it, glow = 0) { // a thin two-sided plate
  const { m, sheet } = S; m.at(x, y, z, rot); m.setAux(0, 0, 0, 0); m.box(0, 0, 0, w, h, .025, c, 'ns'); for (const f of [1, -1]) { sheet.m.at(x, y, z, rot + (f < 0 ? Math.PI : 0)); sheet.quad(it, [-w / 2, -h / 2, .014], [w / 2, -h / 2, .014], [w / 2, h / 2, .014], [-w / 2, h / 2, .014], glow); }
}
function post(S, x, y, z, h, r = .03, c = 0x8a9094) { S.m.at(x, y, z); S.m.setAux(0, 0, 0, 0); S.m.cyl(0, -.1, 0, r, h, r, c, 6); S.out.collide(x, z, r + .03); S.take(x, z, .25); }
const roadLabel = n => n.replace(/^Jalan /, 'JL. ').replace(/^Gang /, 'GG. ').toUpperCase();
function namePost(S, p) { footY(S.W, p); post(S, p.x, p.y, p.z, 2.5); p.plates.forEach((q, i) => { const t = roadLabel(S.W.names[q.name]), w = Math.min(1.35, .5 + t.length * .042); street(S, p.x + Math.cos(q.rot) * .04, p.y + 2.36 - i * .27, p.z - Math.sin(q.rot) * .04, q.rot, w, .23, 0x14529a, S.sheet.add({ t, k: 'street', seed: p.seed + i }, w, .23, 190)); });
  if (p.seed % 5 === 0) for (const [dx, dz] of [[1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3], [1.6, 1.6], [-1.6, 1.6]]) { const x = p.x + dx, z = p.z + dz; if (S.W.isFree(x, z, .55) && S.free(x, z, .5)) { const r = S.W.nearestRoad(x, z, 9), a = r ? Math.atan2(r.x - x, r.z - z) : 0; shrine(S.out, x, standY(S.W, x, z), z, a, { h: 1.9, roof: 'ijuk', cloth: 'poleng' }); S.out.collide(x, z, .4); S.take(x, z, .55); S.put('canang', x + Math.sin(a) * .55, z + Math.cos(a) * .55); break; } } }
function signal(S, p) {
  footY(S.W, p);  const { m, out } = S; m.at(p.x, p.y, p.z, p.rot); m.setAux(0, 0, 0, 0); m.cyl(0, 0, 0, .075, 5.4, .06, 0x3b3f42, 8); for (let k = 0; k < 4; k++) m.cyl(0, .1 + k * .3, 0, .085, .25 + k * .3, .085, k % 2 ? 0xf0f0ec : 0x1c1c1e, 8, false); tube(m, [[0, 5.2, 0], [-.8, 5.55, 0], [-2.5, 5.6, 0]], .04, 0x3b3f42, 5);
  for (const [x, y] of [[0, 2.55], [-2.5, 4.62]]) { m.setAux(0, 0, 0, 0); m.box(x, y + .47, .1, .36, 1.0, .18, 0x18191a, ''); [0xff2a1a, 0xffb020, 0x20e070].forEach((c, i) => { m.setAux(0, 0, p.i, PAT.signal); const cy = y + .79 - i * .31, o = m.v(x, cy, .2, 0, 0, 1, 0, 0, c), e = Array.from({ length: 11 }, (_, k) => m.v(x + Math.cos(k * .6283) * .12, cy + Math.sin(k * .6283) * .12, .195, 0, 0, 1, 0, 0, c)); for (let k = 0; k < 10; k++) m.face(o, e[k], e[k + 1]); m.setAux(0, 0, 0, 0); m.box(x, cy + .13, .26, .27, .02, .14, 0x18191a, ''); }); }
  out.collide(p.x, p.z, .1); S.take(p.x, p.z, .4); out.light(p.x, p.y + 3.2, p.z, 0xff8a50, .25);
}
/** A name board on one or two legs beside the road, set across the street so riders can read it. */
function boardOnPost(S, x, z, along, place, seed, kind) {
  const r = rng(seed), L = signLook(kind, seed, place), tall = r() < .4, w = tall ? .74 : 1.15, h = tall ? .95 : .52, y = standY(S.W, x, z), rot = along + (r() - .5) * .3, top = 1.9 + r() * .5; if (!S.free(x, z, .35) || S.W.roadDist(x + Math.cos(rot) * w * .42, z - Math.sin(rot) * w * .42, 1) < .1 || S.W.roadDist(x - Math.cos(rot) * w * .42, z + Math.sin(rot) * w * .42, 1) < .1) return false;
  const it = S.sheet.add({ t: place, s: pick(r, SUB[kind] || SUB.shop), k: 'hang', kind, seed, shape: tall && r() < .4 ? 2 : 0 }, w, h, 150); for (const s of [-1, 1]) post(S, x + Math.cos(rot) * s * w * .42, y, z - Math.sin(rot) * s * w * .42, top + h * .5, .025, L.look === 'wood' || L.look === 'carved' ? 0x4a2f1d : 0x3a3d40); street(S, x + Math.sin(rot) * .04, y + top, z + Math.cos(rot) * .04, rot, w, h, L.bg, it, L.glow * .6); return true;
}

// ---- shops
// name: [depth, width]. What stands outside each kind of shop; the first list needs little room, the second a real forecourt.
const SIZE = { railDress: [.5, 1.5], railShirt: [.5, 1.35], railSarong: [.5, 1.35], bagRail: [.48, 1.5], dreams: [.2, 1.5], shelf: [.32, 1.5], shelfB: [.32, 1.5], cloths: [.62, 1.4], carvings: [.6, 1.5], silver: [.56, 1.2], paintings: [.3, 1.7], etalase: [.6, 1.4], fridge: [.62, .7], fridgeB: [.62, .7], coconuts: [.5, 1], fruits: [1, 1.95], gas: [.45, .6], petrol: [.34, .9], potPalm: [.6, .9], potLeaf: [.55, .8], potSnake: [.5, .6], potBloom: [.6, .9], potCroton: [.55, .8], bench: [.5, 1.5], fern: [.1, .7], aboard: [.45, .7], meja: [1.35, 1.9], kopi: [1.45, 1.6] };
const WARES = { shop: ['railDress', 'railShirt', 'railSarong', 'bagRail', 'dreams', 'cloths', 'shelf', 'railDress', 'aboard', 'potSnake'], craft: ['carvings', 'paintings', 'paintings', 'silver', 'shelf', 'dreams', 'bagRail', 'carvings', 'fern'], cafe: ['kopi', 'kopi', 'potPalm', 'potLeaf', 'bench', 'aboard', 'fern', 'fern', 'potSnake'], food: ['meja', 'meja', 'etalase', 'fridgeB', 'coconuts', 'fruits', 'aboard', 'fern', 'potCroton', 'fridge'], grocery: ['fridge', 'fridgeB', 'gas', 'petrol', 'fruits', 'shelfB', 'coconuts'], spa: ['potPalm', 'bench', 'aboard', 'potLeaf', 'potBloom', 'fern', 'shelfB', 'potSnake'], rental: ['aboard', 'potCroton', 'bench', 'fridge', 'petrol', 'aboard'], stay: ['potPalm', 'potBloom', 'bench', 'potLeaf', 'aboard', 'fern'], bank: ['potSnake', 'potPalm'], market: ['fruits', 'cloths', 'bagRail', 'railSarong', 'carvings'] };
const SOLID = new Set(['railDress', 'railShirt', 'railSarong', 'shelf', 'shelfB', 'cloths', 'carvings', 'silver', 'etalase', 'fridge', 'fridgeB', 'coconuts', 'fruits', 'petrol', 'bench']);
/** What lib/archShop.js builds behind this unit: 'open', 'glass' or 'shut', and on which side its door is (-1, 1, or 0 = no fixed door). */
function unitLook(b, i, n) { const R = rng(b.id * 7 + 3), u = Array.from({ length: 14 }, R), v = (u[(i * 3 + 7) % 14] * (13 + i * 5)) % 1, k = b.place?.kind, own = k && i === n >> 1; const type = own ? (v < .7 && !/grocery|bank|spa/.test(k) ? 'open' : 'glass') : v < .46 ? 'open' : v < .72 ? 'glass' : 'shut'; return { type, door: type === 'glass' ? (v < .36 ? -1 : 1) : 0 }; }
function shop(S, b) {
  const { W, out, m, g, sheet } = S, q = signBand(b, W), r = rng(b.id * 11 + 5), face = q.z, base = q.base, Z = q.z - .06 + SHOP_SET, wide = q.w + .5, [fx, fz] = toMap(b, q.x, Z), road = W.nearestRoad(fx, fz, 26, { maxCls: ROAD.pedestrian }), gap = road ? road.edge : 26, [ax, az] = toMap(b, q.x, Z + 1), other = W.buildingAt(ax, az);
  const pave = road ? paveOf(road.e) : .3, blocked = other >= 0 && other !== b.id, room = gap - (pave > 1 ? .95 : .35) + SHOP_SET - .04;   // room = free depth in front of the shop face
  const F = { face, base, Z, gap, pave, room, y: (x, z, lz) => lz < face + .36 ? base : standY(W, x, z) + (gap > 2.2 && lz < Z + gap - 1.7 ? .05 : 0) };   // the shop's own step is .42 deep at floor height, then its apron
  const signs = shopSigns(b, q); for (const s of signs) {
    const L = signLook(s.kind, s.seed, s.name), rr = rng(s.seed + 2), h = L.look === 'banner' ? .66 : .5 + rr() * .12, w = Math.max(1.3, Math.min(s.w, h * (5 + s.name.length * .28))), y = q.y, th = L.look === 'box' ? .16 : .05; s.L = L;
    m.at(b.x, base, b.z, b.rot); m.setAux(0, 0, 0, 0); m.box(s.x, y, face + th / 2, w, h, th, L.look === 'box' ? 0x3a3b3e : L.bg, 'ns'); sheet.m.at(b.x, base, b.z, b.rot); const z = face + th + .003, it = sheet.add({ t: s.name, s: pick(rr, SUB[s.kind] || SUB.shop), k: 'board', kind: s.kind, seed: s.seed }, w, h); sheet.quad(it, [s.x - w / 2, y - h / 2, z], [s.x + w / 2, y - h / 2, z], [s.x + w / 2, y + h / 2, z], [s.x - w / 2, y + h / 2, z], L.glow);
    if (L.glow > 200 && s.real) { const [lx, lz] = toMap(b, s.x, face + .7); out.light(lx, base + y, lz, 0xfff0d0, .35); }
    // a second sign that sticks out over the pavement
    if (rr() < (s.real ? .78 : .34) && gap > .75) { const hw = Math.min(.5 + rr() * .3, gap - .35), sq = rr(), shape = sq < .3 ? 1 : sq < .5 ? 2 : 0, hh = shape === 1 ? hw : sq > .75 ? hw * .62 : hw * (1.05 + rr() * .35), side = rr() < .5 ? -1 : 1, u = q.units[Math.min(q.units.length - 1, s.unit + (side > 0 ? s.span - 1 : 0))], sx = u.x + side * (u.w / 2 - .12), top = 3.6, H = sheet.add({ t: s.name, s: hh > .5 && shape !== 1 ? pick(rr, SUB[s.kind] || SUB.shop) : '', k: 'hang', kind: s.kind, seed: s.seed + (rr() < .6 ? 0 : 5), shape }, hw, hh, 170);
      m.at(b.x, base, b.z, b.rot); m.setAux(0, 0, 0, 0); m.box(sx, top + .04, face + hw / 2 + .1, .025, .025, hw + .22, 0x26262a, ''); m.box(sx, top - .12, face + .02, .03, .4, .03, 0x26262a, ''); for (const f of [1, -1]) { sheet.m.at(b.x, base, b.z, b.rot); const x = sx + f * .012, z0 = face + .15, z1 = z0 + hw; f > 0 ? sheet.quad(H, [x, top - hh, z1], [x, top - hh, z0], [x, top, z0], [x, top, z1], L.glow) : sheet.quad(H, [x, top - hh, z0], [x, top - hh, z1], [x, top, z1], [x, top, z0], L.glow); } }
  }
  if (blocked) return;
  if (gap > 5.5 && b.place && road) { const s = signs[0], k = pave + .35, d = Math.hypot(road.x - fx, road.z - fz) || 1, off = (road.e.w / 2 + k) / d, x = road.x + (fx - road.x) * off + road.dirx * 1.6, z = road.z + (fz - road.z) * off + road.dirz * 1.6; if (W.isFree(x, z, .25)) boardOnPost(S, x, z, Math.atan2(road.dirx, road.dirz), s.name, s.seed, s.kind); }
  awnings(S, b, q, signs, gap, r);
  for (const u of q.units) { const s = signs.find(s => u.i >= s.unit && u.i < s.unit + s.span); front(S, b, u, s ? s.kind : r() < .5 ? 'shop' : null, s, F, unitLook(b, u.i, q.units.length), r); }
  // scooters on the forecourt
  const yard = gap - (pave > 1 ? 1.65 : .35); if (yard > 1.2) { const deep = yard > 1.95, rent = signs.some(s => s.kind === 'rental'), step = deep ? .78 : 2.05, n = Math.floor((wide - .6) / step), tight = yard < 3.4; let run = r() < .5; for (let i = 0; i < n; i++) { if (r() < .28) run = !run; if (!run && !rent) continue; const lx = q.x + (i + .5) * step - n * step / 2; if (tight && q.units.some(u => Math.abs(lx - u.x) < .62)) continue; if (n > 6 && r() < .25) continue; park(S, ...toMap(b, lx, Z + yard - (deep ? .98 : .42)), b.rot + (deep ? (rent || r() < .8 ? 0 : Math.PI) + (r() - .5) * .16 : Math.PI / 2), r, yard > 2.3 ? .05 : 0); }
    if (yard > 6.4 && wide > 7 && r() < .4) { const [cx, cz] = toMap(b, q.x + (r() - .5) * (wide - 5), Z + 3.1); if (S.free(cx, cz, 2) && W.buildingAt(cx, cz, 1.4) < 0) { S.put('carVan', cx, cz, b.rot, { tint: pick(r, CARS) }); out.collide(cx, cz, 1.75, 4.3, b.rot); S.take(cx, cz, 2.1); } } }
}
function park(S, x, z, rot, r, up = 0) { const { W } = S, ex = Math.sin(rot) * .85, ez = Math.cos(rot) * .85; if (!S.free(x, z, .36) || W.buildingAt(x, z, .3) >= 0 || W.siteAt(x, z, .5) || W.roadDist(x, z, 1) < .3 || [1, -1].some(q => W.roadDist(x + ex * q, z + ez * q, 1) < .12 || W.buildingAt(x + ex * q, z + ez * q, .05) >= 0)) return false; S.put(pick(r, ['scooterA', 'scooterA', 'scooterB', 'scooterB', 'scooterC']), x, z, rot, { tint: pick(r, PAINT), tz: -.1, y: standY(W, x, z) + up }); S.out.collide(x, z, .6, 1.75, rot); S.take(x, z, .4); return true; }
function awnings(S, b, q, signs, gap, r) { // cloth canopies and rows of little lamps under the sign
  const { m, out } = S; if (gap < .9) return; for (const u of q.units) { const s = signs.find(s => u.i >= s.unit && u.i < s.unit + s.span), k = r(); m.at(b.x, q.base, b.z, b.rot);
    if (k < .34) { const w = u.w * .94 / 2, z0 = q.z, D = Math.min(1.25, gap - .2), y0 = 2.92, y1 = 2.5, c = [0xb23a2c, 0x2f6a4a, 0x2f5a84, 0xd9a23a, 0xe9e2d0, 0x6a4a34][Math.floor(r() * 6)], pat = c === 0xe9e2d0 || r() < .4 ? 0 : PAT.stripe; m.setAux(0, 0, 70, pat); m.quad([u.x - w, y1, z0 + D], [u.x + w, y1, z0 + D], [u.x + w, y0, z0], [u.x - w, y0, z0], c, [[0, 0], [u.w, 0], [u.w, 1], [0, 1]]); m.quad([u.x + w, y1 - .012, z0 + D], [u.x - w, y1 - .012, z0 + D], [u.x - w, y0 - .012, z0], [u.x + w, y0 - .012, z0], c, [[0, 0], [u.w, 0], [u.w, 1], [0, 1]]); m.setAux(0, 40, 70, pat); m.quad([u.x - w, y1 - .2, z0 + D], [u.x + w, y1 - .2, z0 + D], [u.x + w, y1, z0 + D], [u.x - w, y1, z0 + D], c, [[0, 0], [u.w, 0], [u.w, .2], [0, .2]]); m.quad([u.x + w, y1 - .2, z0 + D - .01], [u.x - w, y1 - .2, z0 + D - .01], [u.x - w, y1, z0 + D - .01], [u.x + w, y1, z0 + D - .01], c, [[0, 0], [u.w, 0], [u.w, .2], [0, .2]]); m.setAux(0, 0, 0, 0); for (const a of [-1, 1]) bar(m, [u.x + a * w, 2.35, z0], [u.x + a * w, y1, z0 + D], .012, 0x55585a, 4); }
    else if (s && k < .62 && (s.kind === 'cafe' || s.kind === 'food' || s.kind === 'stay')) { const w = u.w * .92, n = Math.round(w / .42), z = q.z + Math.min(.5, gap * .5), A = toMap(b, u.x - w / 2, z), B = toMap(b, u.x + w / 2, z); rope(S, [A[0], q.base + 2.86, A[1]], [B[0], q.base + 2.86, B[1]], .22, .012, 6, b.id); m.setAux(255, 0, 0, 0); for (let i = 1; i < n; i++) { const t = i / n; m.taper(u.x - w / 2 + w * t, 2.76 - .88 * t * (1 - t), z, .035, .035, 2.84 - .88 * t * (1 - t), .05, .05, 0xffe2a8, false); } const [lx, lz] = toMap(b, u.x, z); out.light(lx, q.base + 2.6, lz, 0xffc070, .5); }
  }
}
function front(S, b, u, kind, s, F, look, r) { // what stands outside one shop unit, left and right of its door
  const { W, m, g, out, sheet } = S, { face, base, Z, gap, pave, room } = F, L = WARES[kind] || ['potLeaf', 'fern', 'bench'], near = [];
  for (const side of [-1, 1]) {
    if (r() < (kind ? .06 : .6) || (look.type === 'shut' && r() < .75)) continue; const wide = u.w / 2 - .5, door = look.door === side; let it = null; for (let k = 0; k < 9 && !it; k++) { const n = pick(r, L), z = SIZE[n]; if (z[0] <= room && z[1] <= wide + .5 && !near.includes(n) && !(door && n !== 'fern')) it = n; } if (!it) continue; near.push(it);
    const [dep, w] = SIZE[it], lx = u.x + side * (u.w / 2 - .12 - w / 2), lz = face + .04 + dep / 2, [x, z] = toMap(b, lx, lz); if (!S.free(x, z, .2) || W.roadDist(x, z, 1) < .3) continue; const y = F.y(x, z, lz);
    if (it === 'fern') { const [hx, hz] = toMap(b, lx, face + .3); if (gap > .6) S.put('hangFern', hx, hz, r() * 6, { y: base + 2.12 }); continue; }
    if (it === 'aboard') { aboard(S, x, z, y, b.rot + (r() - .5) * .5, kind, s, b.id * 3 + u.i); continue; }
    if (it === 'paintings') { g.at(b.x, base, b.z, b.rot); g.setAux(0); let px = lx - .75; for (let k = 0; k < 3; k++) { const pw = .42 + r() * .36, ph = pw * .75, up = r() < .3 && look.type !== 'open'; stand(g, `paint${Math.floor(r() * 8)}`, px + pw / 2, up ? 1.35 : .02, face + (up ? .05 : .26 + k * .012), pw * (up ? 1.2 : 1), ph * (up ? 1.2 : 1), 0, up ? 0 : ph * .28); if (up) stand(g, `paint${Math.floor(r() * 8)}`, px + pw / 2, .02, face + .24, pw, ph, 0, ph * .25); px += pw + .04; } S.take(x, z, .4); continue; }
    if (it === 'kopi') { seat(S, x, z, b.rot, r, 'chair', y, r() < .45 && room > 2.4); continue; } if (it === 'meja') { const c = pick(r, CLOTHS); S.put('tableLong', x, z, b.rot, { y, tint: c }); out.collide(x, z, 1.6, .7, b.rot); const st = pick(r, [0xc8302a, 0x2a6fc0, 0x2f8a4a, 0xe0862a]); for (const [a, o] of [[-.5, .56], [.05, .56], [.55, .56], [-.3, -.56], [.4, -.56]]) if (r() < .8) { const [sx, sz] = toMap(b, lx + a, lz + o); if (W.roadDist(sx, sz, 1) > (pave > 1 ? .8 : .3)) S.put('stool', sx, sz, r() * 3, { y, tint: st }); } S.take(x, z, .9); continue; }
    S.put(it, x, z, b.rot, { y, s: /^pot/.test(it) ? .82 + r() * .3 : 1 }); if (SOLID.has(it)) out.collide(x, z, w, dep, b.rot); else if (/^pot/.test(it)) out.collide(x, z, .24); S.take(x, z, Math.min(w / 2, .55));
  }
  // offerings by the door, on the step or on the pavement in front of it
  if (r() < .74) { const low = r() < .5 && gap > .9, lz = low ? face + .42 + .16 + r() * .1 : face + .28, [x, z] = toMap(b, u.x + (look.door ? look.door * u.w * .1 : 0) + (r() - .5) * .7, lz); if (S.free(x, z, .14) && W.roadDist(x, z, 1) > .15) S.put(r() < .2 && !low ? 'canangs' : 'canang', x, z, 0, { s: .9 + r() * .3, y: F.y(x, z, lz) }); }
  if (pave > 1 && r() < .16) { const [x, z] = toMap(b, u.x + (r() - .5) * u.w * .6, Z + gap - .3); if (S.free(x, z, .2) && W.roadDist(x, z, 1) > .15) S.put('canang', x, z); }
}
function aboard(S, x, z, y, rot, kind, s, seed) { const { m, sheet, out } = S, w = .52, h = .82, it = sheet.add({ t: s && s.real ? s.name : '', k: 'chalk', kind: kind || 'shop', seed }, w, h, 185); m.setAux(0, 0, 0, PAT.wood); for (const f of [0, 1]) { m.at(x, y, z, rot + f * Math.PI); m.quad([w / 2, .06, .24], [-w / 2, .06, .24], [-w / 2, h + .06, .03], [w / 2, h + .06, .03], 0x3a271a); for (const a of [-1, 1]) m.quad([a * w / 2 - .02, 0, .26], [a * w / 2 + .02, 0, .26], [a * w / 2 + .02, h + .08, .035], [a * w / 2 - .02, h + .08, .035], 0x6a4527); sheet.m.at(x, y, z, rot + f * Math.PI); sheet.quad(it, [-w / 2, .06, .25], [w / 2, .06, .25], [w / 2, h + .06, .04], [-w / 2, h + .06, .04]); } out.collide(x, z, .5, .45, rot); S.take(x, z, .35); }
function seat(S, x, z, rot, r, chair, y, shade) { const { out } = S, c = pick(r, [0x8a5a34, 0x5a3a24, 0xd8d0be, 0x3a4a44]), n = 2 + Math.floor(r() * 1.6); S.put('table', x, z, rot, { y, tint: c }); out.collide(x, z, .36); for (let i = 0; i < n; i++) { const a = rot + Math.PI / 2 + i * Math.PI * 2 / n * (n === 2 ? 1 : 1) + (r() - .5) * .3, cx = x + Math.sin(a) * .62, cz = z + Math.cos(a) * .62; if (S.W.roadDist(cx, cz, 1) > .5 && S.W.buildingAt(cx, cz) < 0) S.put(chair, cx, cz, a + Math.PI, { y, tint: c }); } if (shade) { S.put('parasol', x, z, 0, { y, tint: pick(r, [0xf0ead8, 0xb23a2c, 0x2f6a4a, 0xe0b040]) }); } S.take(x, z, .9); }

// ---- gates in the compound walls: offerings, pots, penjor, and the boards of homestays, spas and studios inside
function gates(S) {
  const { W, t, out } = S; S.gates = []; for (const e of W.edgesIn(t.x0 - 6, t.z0 - 6, t.x1 + 6, t.z1 + 6)) for (const run of wallRuns(e, W)) for (const q of run.gates) {
    const G = { ...q, e, run }; S.gates.push(G); if (q.x < t.x0 || q.x >= t.x1 || q.z < t.z0 || q.z >= t.z1) continue; const r = rng(Math.floor(hash2(q.x, q.z) * 1e6)), at = (a, o) => [q.x + Math.cos(q.rot) * a + Math.sin(q.rot) * o, q.z - Math.sin(q.rot) * a + Math.cos(q.rot) * o], room = wallSet(e);
    const o = Math.min(.42, room - .12); if (r() < .85) { const [x, z] = at((r() < .5 ? -1 : 1) * (q.w / 2 - .5), o); S.put(r() < .22 ? 'canangs' : 'canang', x, z, 0); } if (r() < .3) { const [x, z] = at(0, o); S.put('canang', x, z, 0); }
    if (room > 1 && r() < .45) for (const s of [-1, 1]) { const [x, z] = at(s * (q.w / 2 + .45), .5); if (S.free(x, z, .3)) { S.put(r() < .5 ? 'potCroton' : 'potBloom', x, z, 0, { s: .7 + r() * .2 }); out.collide(x, z, .2); S.take(x, z, .3); } }
    if (e.cls >= 4 && e.cls <= 5 && e.w >= 2.4 && !q.car && hash2(e.name * 5.3 + 2, 1.7) < .3 && r() < .6) { const [x, z] = at(q.w / 2 + .3, .28); if (S.free(x, z, .25) && W.roadDist(x, z, 1) > .08) { S.put('penjor', x, z, q.rot, { s: .8 + r() * .12 }); out.collide(x, z, .08); S.take(x, z, .3); } }
  }
}
function placeAtGate(S, b) {
  const { W, m, sheet } = S, name = b.place.name, kind = b.place.kind, seed = b.id * 7 + 3; let best = null, bd = 42; for (const q of S.gates) { const d = Math.hypot(q.x - b.x, q.z - b.z) + (q.e === b.edge ? 0 : 9) + ((b.x - q.x) * Math.sin(q.rot) + (b.z - q.z) * Math.cos(q.rot) > 0 ? 60 : 0); if (d < bd) { bd = d; best = q; } }
  if (best) {
    const n = S.gateUse.get(best) || 0; S.gateUse.set(best, n + 1); const L = signLook(kind, seed, name), r = rng(seed), P = best.run.pts, side = n % 2 ? -1 : 1, off = side * (best.w / 2 + (r() < .5 ? .62 : .8)), x = best.x + Math.cos(best.rot) * off, z = best.z - Math.sin(best.rot) * off, ends = Math.min(Math.hypot(P[0][0] - x, P[0][1] - z), Math.hypot(P[P.length - 1][0] - x, P[P.length - 1][1] - z)), k = Math.floor(n / 2); if (k > 3) return; const y = W.heightAt(x, z), it = { t: name, s: pick(r, SUB[kind] || SUB.shop), kind, seed };
    if (n < 2 && (r() < .6 || ends < .5) && W.roadDist(x + Math.sin(best.rot) * .24, z + Math.cos(best.rot) * .24, 1) > .1) { // hung from a post, square to the road
      const w = .68, h = r() < .5 ? .5 : .78, top = best.run.h + .55 + h, px = x + Math.sin(best.rot) * .24, pz = z + Math.cos(best.rot) * .24, a = best.rot + Math.PI / 2, H = sheet.add({ ...it, k: 'hang' }, w, h, 165); post(S, px, y, pz, top + .1, .028, 0x3b2c20); street(S, px + Math.sin(best.rot) * (w / 2 + .03), y + top - h / 2, pz + Math.cos(best.rot) * (w / 2 + .03), a, w, h, L.bg, H, L.glow * .7);
    } else { const w = .95, h = .36, yy = y + Math.min(1.35, best.run.h - .35) - k * .4, zf = .21, X = x + Math.sin(best.rot) * zf, Z = z + Math.cos(best.rot) * zf; if (yy < y + .2) return; m.at(X, yy, Z, best.rot); m.setAux(0, 0, 0, 0); m.box(0, 0, 0, w, h, .04, L.bg, 'ns'); sheet.m.at(X, yy, Z, best.rot); sheet.quad(sheet.add({ ...it, k: 'board' }, w, h, 180), [-w / 2, -h / 2, .021], [w / 2, -h / 2, .021], [w / 2, h / 2, .021], [-w / 2, h / 2, .021], L.glow * .6); }
    return;
  }
  const fx = b.x + Math.sin(b.rot) * b.d / 2, fz = b.z + Math.cos(b.rot) * b.d / 2, road = W.nearestRoad(fx, fz, 30, { maxCls: ROAD.pedestrian }); if (!road) return; const d = Math.hypot(fx - road.x, fz - road.z) || 1, nx = (fx - road.x) / d, nz = (fz - road.z) / d; for (const along of [1.4, -1.4, 3, -3, 0]) for (const o of road.e.flags & FLAG.sidewalk ? [1.95, .4] : [.35, .8]) { const x = road.x + nx * (road.e.w / 2 + o) + road.dirx * along, z = road.z + nz * (road.e.w / 2 + o) + road.dirz * along; if (W.isFree(x, z, .22) && S.free(x, z, .4)) return boardOnPost(S, x, z, Math.atan2(road.dirx, road.dirz), name, seed, kind); }
}

// ---- scooters along the right-hand kerb of one-way shopping streets
function kerbParking(S) {
  const { W, t, out } = S; for (const e of W.edgesIn(t.x0, t.z0, t.x1, t.z1)) { if (!(e.flags & FLAG.oneway) || e.w < 5 || e.cls > 3 || e.flags & FLAG.bridge || e.len < 24) continue; const r = rng(e.id * 3 + 1); let run = 0, gap = 4 + r() * 8; for (let s = 9; s < e.len - 9; s += 2.02) { if (run <= 0) { gap -= 2; if (gap < 0) { run = 3 + Math.floor(r() * 6); gap = 5 + r() * 16; } } else run--; const flip = r(), c = r(); if (run <= 0) continue; const p = W.along(e, s), o = e.w / 2 - .4, x = p.x - p.dz * o, z = p.z + p.dx * o; if (x < t.x0 || x >= t.x1 || z < t.z0 || z >= t.z1) continue; if (W.buildingAt(p.x - p.dz * (e.w / 2 + 3.5), p.z + p.dx * (e.w / 2 + 3.5), 1) < 0 || W.nearestRoad(x, z, 5, { skip: q => q === e || q.a === e.a && q.b === e.b })?.edge < 3) continue;
    if (!S.free(x, z, .3)) continue; const rot = Math.atan2(p.dx, p.dz) + (flip < .1 ? Math.PI : 0) + (c - .5) * .12; out.inst(c < .4 ? 'scooterA' : c < .85 ? 'scooterB' : 'scooterC', x, W.heightAt(x, z), z, rot, 1, 1, PAINT[Math.floor(flip * PAINT.length)], 0, -.1); out.collide(x, z, .6, 1.8, rot); S.take(x, z, .5); } }
}

// ---- single things from the map
function point(S, [kind, x, z, name]) {
  const { W, out, sheet } = S, r = rng(Math.floor(hash2(x, z) * 1e6)), road = W.nearestRoad(x, z, 15), away = road ? Math.atan2(road.x - x, road.z - z) : 0;
  const settle = (pad, lo = .3, max = 6) => { for (let R = 0; R < max; R += .5) for (let a = 0; a < (R ? 10 : 1); a++) { const t = away + Math.PI + a * .6283, X = x + Math.sin(t) * R, Z = z + Math.cos(t) * R; if (W.isFree(X, Z, pad) && W.roadDist(X, Z, lo + 1) >= lo && S.free(X, Z, pad)) return [X, Z]; } return null; };
  const face = (X, Z) => { const q = W.nearestRoad(X, Z, 20); return q ? Math.atan2(q.x - X, q.z - Z) : 0; };
  if (kind === 'bus_stop') { const p = settle(.3, .3); if (!p) return; const y = standY(W, ...p), a = face(...p), P = W.nearestRoad(...p, 15), al = P ? Math.atan2(P.dirx, P.dirz) : 0; post(S, p[0], y, p[1], 2.7, .035, 0x2f5f9a); street(S, p[0], y + 2.45, p[1], al, .62, .62, 0x16529c, sheet.add({ t: 'BUS STOP', k: 'plain', bg: 0x16529c, fg: 0xffffff, seed: 1 }, .62, .62, 150)); if (name) { const n = sheet.add({ t: name, k: 'plain', bg: 0xf4f2ea, fg: 0x1d3f6e, seed: 2 }, .9, .22, 190); street(S, p[0], y + 2.0, p[1], al, .9, .22, 0xf4f2ea, n); } const q = [p[0] - Math.sin(a) * 1.3 + Math.cos(a) * 1.9, p[1] - Math.cos(a) * 1.3 - Math.sin(a) * 1.9]; if (W.isFree(...q, 1.5) && S.free(...q, 1.4)) { S.put('shelter', ...q, a); out.collide(...q, 2.9, 1.1, a); S.take(...q, 1.6); } }
  else if (kind === 'atm') { let R = W.buildingAt(x, z) >= 0 ? W.building(W.buildingAt(x, z)) : null, p = null; if (R) { const [fx, fz] = toMap(R, 0, R.d / 2 + 1); const q = W.nearestRoad(fx, fz, 20); if (q) for (const s of [.32, -.32, 0, .45, -.45]) { const c = toMap(R, s * R.w, R.d / 2 + .95); if (W.isFree(...c, .74) && W.roadDist(...c, 3) > (paveOf(q.e) > 1 ? 1.9 : 1) && S.free(...c, .7)) { p = c; break; } } } else p = settle(.8, 1.7, 5); if (!p) return; const a = R ? R.rot : face(...p), y = W.heightAt(...p); S.put('atm', ...p, a, { y }); out.collide(...p, 1.4, 1.4, a); S.take(...p, 1); const t = name ? name.replace(/^ATM /, '') : 'ATM', it = sheet.add({ t, k: 'plain', bg: 0xf2f4f5, fg: 0x23364a, seed: 3 }, 1.4, .34, 140); sheet.m.at(p[0], y + 2.3, p[1], a); sheet.quad(it, [-.7, -.17, .755], [.7, -.17, .755], [.7, .17, .755], [-.7, .17, .755], 255); out.light(p[0] + Math.sin(a), y + 1.8, p[1] + Math.cos(a), 0xe8f4ff, .6); }
  else if (kind === 'bench') { const p = settle(.4, .3, 4); if (p) { const a = face(...p); S.put('bench', ...p, a); out.collide(...p, 1.5, .45, a); S.take(...p, .8); } }
  else if (kind === 'waste_basket') { const p = settle(.3, .3, 4); if (p) { S.put('bin', ...p, face(...p)); out.collide(...p, .28); S.take(...p, .35); } }
  else if (kind === 'information') { const p = settle(.4, .4, 7); if (!p) return; const y = standY(W, ...p), a = face(...p); for (const s of [-1, 1]) post(S, p[0] + Math.cos(a) * s * .55, y, p[1] - Math.sin(a) * s * .55, 2, .04, 0x4a2f1d); const it = sheet.add({ t: name || 'Tourist Information', k: 'board', kind: 'craft', seed: 5 }, 1.2, .8, 170); street(S, p[0] + Math.sin(a) * .06, y + 1.45, p[1] + Math.cos(a) * .06, a, 1.2, .8, 0x4a2d1a, it); }
  else if (kind === 'parking' || kind === 'motorcycle_parking') lot(S, x, z, kind === 'parking', road, r);
  else if (kind === 'bicycle_rental') { const p = settle(.7, .5, 9); if (p) { const a = face(...p); for (let i = 0; i < 6; i++) { const X = p[0] + Math.cos(a) * (i - 2.5) * .55, Z = p[1] - Math.sin(a) * (i - 2.5) * .55; if (W.isFree(X, Z, .35) && S.free(X, Z, .2)) { S.put('bicycle', X, Z, a + (r() - .5) * .12, { tint: pick(r, PAINT), tz: -.09 }); S.take(X, Z, .22); } } } }
}
function lot(S, x, z, cars, road, r) { // a parking area: neat rows, square to the nearest road
  const { W, t, out, sheet } = S, big = W.nearestRoad(x, z, 40), a = big ? Math.atan2(big.dirx, big.dirz) : -.2, c = Math.cos(a), s = Math.sin(a), at = (u, v) => [x + u * s + v * c, z + u * c - v * s]; let n = 0; const max = cars ? 9 : 26;
  const put = (u, v, car) => { const [X, Z] = at(u, v), pad = car ? 1.25 : .55; if (n >= max || !W.isFree(X, Z, pad) || !S.free(X, Z, car ? 1.6 : .36) || W.slopeAt(X, Z) > .12 || W.landAt(X, Z) === 1 || W.landAt(X, Z) === 5) return; if (car && (!W.isFree(...at(u, v + 1.6), .9) || !W.isFree(...at(u, v - 1.6), .9))) return; n++; const rot = a + Math.PI / 2 + (r() - .5) * .08 + (r() < .3 ? Math.PI : 0); if (car) { S.put('carVan', X, Z, rot, { tint: pick(r, CARS), y: W.heightAt(X, Z) }); out.collide(X, Z, 1.75, 4.3, rot); S.take(X, Z, 1.7); } else park(S, X, Z, rot, r); };
  if (cars) for (const v of [-6.5, 0, 6.5]) for (let i = -4; i <= 4; i++) if (r() < .62) put(i * 2.6, v, true); for (const v of cars ? [-3.2, 9.6] : [-2.4, 0, 2.4]) for (let i = -8; i <= 8; i++) if (r() < .8) put(i * .74, v, false);
  if (n && big) for (const o of [.5, 1.8]) { const k = big.e.w / 2 + o, d = Math.hypot(x - big.x, z - big.z) || 1, X = big.x + (x - big.x) / d * k, Z = big.z + (z - big.z) / d * k; if (W.isFree(X, Z, .2) && S.free(X, Z, .3)) { const y = standY(W, X, Z); post(S, X, y, Z, 2.6); for (const f of [0, 1]) { S.g.at(X, y, Z, a + f * Math.PI); S.g.setAux(0); stand(S.g, 'road2', 0, 2.0, .035, .5, .5); } break; } }
}

// ---- Lapangan Astina, the football field, with its volleyball net and food carts
function field(S) {
  const { W, t, m, out, g } = S, C = { x: -84, z: 330, a: -.136 }, c = Math.cos(C.a), s = Math.sin(C.a), at = (u, v) => [C.x + u * c + v * s, C.z - u * s + v * c], mine = (x, z) => x >= t.x0 && x < t.x1 && z >= t.z0 && z < t.z1; if (t.x1 < -140 || t.x0 > -30 || t.z1 < 285 || t.z0 > 380) return secondField(S);
  goal(S, ...at(-31, -2), C.a + Math.PI / 2); goal(S, ...at(29, 4), C.a - Math.PI / 2);
  const line = (u0, v0, u1, v1) => { const n = Math.ceil(Math.hypot(u1 - u0, v1 - v0) / 4); for (let i = 0; i < n; i++) { const p = at(u0 + (u1 - u0) * i / n, v0 + (v1 - v0) * i / n), q = at(u0 + (u1 - u0) * (i + 1) / n, v0 + (v1 - v0) * (i + 1) / n); if (!mine(...p)) continue; const l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / l * .05, nz = (q[0] - p[0]) / l * .05, P = (x, z) => [x, W.heightAt(x, z) + .025, z]; m.at(); m.setAux(0, 0, 0, 0); m.quad(P(p[0] + nx, p[1] + nz), P(q[0] + nx, q[1] + nz), P(q[0] - nx, q[1] - nz), P(p[0] - nx, p[1] - nz), 0xd9dccb); } };
  // volleyball
  const vb = [21, 20]; for (const [a, b, d, e] of [[-4.5, -9, 4.5, -9], [-4.5, 9, 4.5, 9], [-4.5, -9, -4.5, 9], [4.5, -9, 4.5, 9]]) line(vb[0] + b * .72, vb[1] + a * .8, vb[0] + e * .72, vb[1] + d * .8);
  { const [x, z] = at(...vb); if (mine(x, z)) { const y = W.heightAt(x, z), h = C.a + Math.PI / 2; m.at(x, y, z, h); m.setAux(0, 0, 0, 0); for (const q of [-1, 1]) { m.cyl(q * 4, -.2, 0, .045, 2.5, .045, 0x3f6f9a, 6); out.collide(...at(vb[0], vb[1] + q * 4), .08); } for (let i = 0; i <= 4; i++) m.box(0, 1.5 + i * .225, 0, 8, i === 4 ? .05 : .012, .01, 0xf0f0ea, 'ew'); for (let i = -19; i < 20; i++) m.box(i * .2, 1.95, 0, .01, .9, .01, 0xd8d8d0, 'tbew'); } }
  // low fence along Monkey Forest street and Dewisita, with openings
  const E = [[-37.5, 27, -37.5, -22], [-37.5, -22, 34, -28.5]]; for (const [u0, v0, u1, v1] of E) { const L = Math.hypot(u1 - u0, v1 - v0), n = Math.round(L / 2.4); let p = null; for (let i = 0; i <= n; i++) { const q = at(u0 + (u1 - u0) * i / n, v0 + (v1 - v0) * i / n), ok = W.roadDist(...q, 3) > .5 && W.buildingAt(...q, .3) < 0 && i % 9 !== 5; if (ok && mine(...q)) { m.at(q[0], standY(W, ...q), q[1], C.a); m.setAux(0, 0, 40, PAT.concrete); m.box(0, .4, 0, .16, 1, .16, 0xd6d0c0); m.box(0, .92, 0, .2, .06, .2, 0xa8402f); } if (ok && p && mine(...p)) { const A = [p[0], standY(W, ...p), p[1]], B = [q[0], standY(W, ...q), q[1]]; m.at(); m.setAux(0, 0, 0, 0); for (const y of [.42, .76]) bar(m, [A[0], A[1] + y, A[2]], [B[0], B[1] + y, B[2]], .025, 0x2f7a52, 5); out.collide((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.hypot(q[0] - p[0], q[1] - p[1]), .12, Math.atan2(-(q[1] - p[1]), q[0] - p[0])); } p = ok ? q : null; } }
  // banners, carts, benches at the edge
  const r = rng(77); for (let i = 0; i < 7; i++) { const [x, z] = at(-36.3, 22 - i * 6.6); if (mine(x, z) && W.isFree(x, z, .3)) { S.put('umbul', x, z, C.a + (i % 2 ? .3 : -.2), { tint: UMBUL[i % 6], y: W.heightAt(x, z) }); out.collide(x, z, .06); } }
  for (const [u, v, k, a] of [[-35, -17, 'cart', -.3], [-34.6, 11, 'cart', .2], [-34.8, 3, 'bench', 0], [-10, -23.5, 'bench', 1.6], [6, -25, 'bench', 1.6], [-33, -20.5, 'bin', 0], [32, -22, 'bin', 0]]) { const [x, z] = at(u, v); if (!mine(x, z) || !W.isFree(x, z, .5)) continue; const h = C.a + (a > 1 ? 0 : Math.PI / 2 + a); S.put(k, x, z, h, { y: W.heightAt(x, z) }); out.collide(x, z, k === 'bin' ? .3 : 1.5, k === 'bin' ? 0 : .7, h); if (k === 'cart') { const st = pick(r, [0xc8302a, 0x2a6fc0]); for (let i = 0; i < 3; i++) { const [X, Z] = at(u + 1.2, v - .8 + i * .8); S.put('stool', X, Z, i, { tint: st, y: W.heightAt(X, Z) }); } const [X, Z] = at(u - .1, v + .9); S.put('parasol', X, Z, 0, { tint: 0xe0b040, y: W.heightAt(X, Z) }); } }
}
function secondField(S) { const { t } = S; if (t.x1 < -345 || t.x0 > -260 || t.z1 < 1720 || t.z0 > 1804) return; goal(S, -302, 1731, 0); goal(S, -302, 1793, Math.PI); }
function goal(S, x, z, rot) { // a goal with a slack net, opening towards rot
  const { t, W, m, out } = S; if (x < t.x0 || x >= t.x1 || z < t.z0 || z >= t.z1) return; const y = W.heightAt(x, z), w = 5.4, h = 2.2; m.at(x, y, z, rot); m.setAux(0, 0, 0, PAT.gloss); const c = 0xf0f0ea; for (const a of [-1, 1]) { bar(m, [a * w / 2, -.1, 0], [a * w / 2, h, 0], .055, c, 7); bar(m, [a * w / 2, h, 0], [a * w / 2, 0, -1.5], .02, 0xb8bab4, 4); const px = x + Math.cos(rot) * a * w / 2, pz = z - Math.sin(rot) * a * w / 2; out.collide(px, pz, .08); } bar(m, [-w / 2, h, 0], [w / 2, h, 0], .055, c, 7); m.setAux(0, 0, 0, 0);
  for (let i = 0; i <= 18; i++) { const u = (i / 18 - .5) * w; m.quad([u - .008, 0, -1.5], [u + .008, 0, -1.5], [u + .008, h, 0], [u - .008, h, 0], 0xe4e6de); m.quad([u + .008, 0, -1.5], [u - .008, 0, -1.5], [u - .008, h, 0], [u + .008, h, 0], 0xe4e6de); } for (let i = 1; i < 8; i++) { const v = i / 8; m.box(0, h * v, -1.5 * (1 - v), w, .016, .016, 0xe4e6de, 'ew'); }
}
