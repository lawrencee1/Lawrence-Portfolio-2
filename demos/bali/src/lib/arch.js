// How Ubud's ordinary buildings and compound walls are laid out. Pure functions of the map: no geometry here, no DOM, no three.js.
// Others may import: signBand(b, W), shopUnits(b), floorY(b, W), wallRuns(edge, W), yardShrines(x0, z0, x1, z1, W).
import { rng, hash2, LAND, ROAD, FLAG, BKIND } from '../world.js';

/** Local building coordinates to map: [x, z]. Local +z is the front, +x is to the left when you stand outside and look at the front. */
export const toMap = (b, x, z) => { const c = Math.cos(b.rot), s = Math.sin(b.rot); return [b.x + x * c + z * s, b.z - x * s + z * c]; };
export const SHOP_SET = .3;        // the ground-floor face of a shop stands this far behind the front of its footprint
export const SHOP_H = 3.75;        // floor to floor on the ground floor of a shop
/** Height of the ground floor of building b (metres above sea like W.heightAt). Everything of the building is drawn relative to this. */
export function floorY(b, W) {
  const g = (x, z) => W.heightAt(...toMap(b, x, z)), w = b.w / 2, d = b.d / 2;
  if (b.kind === BKIND.shop) return Math.max(g(-w, d + .2), g(-w / 2, d + .2), g(0, d + .2), g(w / 2, d + .2), g(w, d + .2)) + .14;
  const top = Math.max(g(-w, -d), g(w, -d), g(w, d), g(-w, d), g(0, 0), g(0, d), g(0, -d), g(w, 0), g(-w, 0)), r = hash2(b.x, b.z);
  return top + (b.kind === BKIND.shed ? .08 : b.kind === BKIND.bale ? .12 + r * .4 : b.kind === BKIND.hotel || b.kind === BKIND.hall ? .3 : .22 + r * r * .55);
}
/** Building b as rectangles in its local frame: [{x0,x1,z0,z1}, ...], the main one first (for a shop: the one on the street). L shapes become two or three. Second value: how much of the footprint they cover. */
export function rectsOf(b) {
  const full = { x0: -b.w / 2, x1: b.w / 2, z0: -b.d / 2, z1: b.d / 2 }; if (b.fit > .85 || b.w * b.d < 34 || b.poly.length < 10) return [[full], b.fit];
  const c = Math.cos(b.rot), s = Math.sin(b.rot), n = b.poly.length / 2, X = [], Z = []; for (let i = 0; i < n; i++) { const x = b.poly[i * 2] - b.x, z = b.poly[i * 2 + 1] - b.z; X.push(x * c - z * s); Z.push(x * s + z * c); }
  const grid = a => { const v = [...a].sort((p, q) => p - q), o = [v[0]]; for (const q of v) if (q - o[o.length - 1] > 1.3) o.push(q); o[o.length - 1] = Math.max(o[o.length - 1], v[v.length - 1]); return o; }, gx = grid(X), gz = grid(Z), nx = gx.length - 1, nz = gz.length - 1;
  const inside = (x, z) => { let r = false; for (let i = 0, j = n - 1; i < n; j = i++) if (Z[i] > z !== Z[j] > z && x < (X[j] - X[i]) * (z - Z[i]) / (Z[j] - Z[i]) + X[i]) r = !r; return r; };
  const on = []; let total = 0; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { let k = 0; for (const u of [.2, .5, .8]) for (const v of [.2, .5, .8]) k += inside(gx[i] + (gx[i + 1] - gx[i]) * u, gz[j] + (gz[j + 1] - gz[j]) * v); on[j * nx + i] = k > 5 ? 1 : 0; }
  const out = [], area = b.fit * b.w * b.d;
  for (let q = 0; q < 4; q++) { let best = null, bv = 6; for (let j0 = 0; j0 < nz; j0++) for (let i0 = 0; i0 < nx; i0++) { let i1 = nx; for (let j1 = j0; j1 < nz && i1 > i0; j1++) { let i = i0; while (i < i1 && on[j1 * nx + i]) i++; i1 = i; const w = gx[i1] - gx[i0], d = gz[j1 + 1] - gz[j0], a = w * d; if (i1 > i0 && a > bv && w > 2 && d > 2) { bv = a; best = [i0, j0, i1, j1 + 1]; } } } if (!best) break; const [a, e, f, g] = best; for (let j = e; j < g; j++) for (let i = a; i < f; i++) on[j * nx + i] = 0; out.push({ x0: gx[a], x1: gx[f], z0: gz[e], z1: gz[g] }); total += bv; if (total > area * .93) break; }
  if (!out.length) return [[full], b.fit];
  if (b.kind === BKIND.shop) out.sort((p, q) => (q.z1 * 2 + (q.x1 - q.x0) * .5) - (p.z1 * 2 + (p.x1 - p.x0) * .5));
  const m = out[0]; for (const r of out.slice(1)) { // let the wings run into the main part, so the roofs meet in a valley
    const k = Math.min(r.x1 - r.x0, r.z1 - r.z0) / 2, ox = Math.min(r.x1, m.x1) - Math.max(r.x0, m.x0), oz = Math.min(r.z1, m.z1) - Math.max(r.z0, m.z0); r.wing = true;
    if (oz > 1.5 && Math.abs(r.x0 - m.x1) < .4) r.x0 -= k; else if (oz > 1.5 && Math.abs(r.x1 - m.x0) < .4) r.x1 += k; else if (ox > 1.5 && Math.abs(r.z0 - m.z1) < .4) r.z0 -= k; else if (ox > 1.5 && Math.abs(r.z1 - m.z0) < .4) r.z1 += k; else r.wing = false; }
  return [out, total / area];
}
/** Shop units along the front of a shop building, each about 3.4 to 5.6 m wide: [{x, w}] in local coordinates. */
export function shopUnits(b, r = rectsOf(b)[0][0]) { const W = r.x1 - r.x0 - .3, n = Math.max(1, Math.round(W / 4.5)), w = W / n; return Array.from({ length: n }, (_, i) => ({ x: r.x0 + .15 + (i + .5) * w, w, i })); }
/** The clean strip above a shop's ground floor where the street builder hangs signs, in the building's local frame:
 *  {x, y, w, h, z, units, base}. x,y = middle of the strip, z = its face (hang signs at z + a few cm, facing +z). y counts from floorY(b, W); pass W and `base` is that height.
 *  In world space: at(b.x, base, b.z, b.rot) and then local (x, y, z). Null for buildings that are not shops. */
export function signBand(b, W) { if (b.kind !== BKIND.shop) return null; const r = rectsOf(b)[0][0]; return { x: (r.x0 + r.x1) / 2, y: 3.27, h: .62, w: r.x1 - r.x0 - .5, z: r.z1 - SHOP_SET + .06, units: shopUnits(b, r), base: W ? floorY(b, W) : undefined }; }

// ---------------------------------------------------------------- compound walls (penyengker) with a gate (angkul-angkul) per compound
const LIVED = new Set([LAND.yard, LAND.garden]);
/** Distance from the road's edge to the middle of the wall. */
export const wallSet = e => (e.flags & FLAG.sidewalk ? 1.9 : e.cls === ROAD.living_street ? .3 : .45) + .2;
const OPEN = [-12, 2, 14]; // no compound walls or family shrines this close to the statue at the palace crossroads (x, z, radius)
const nearStatue = (x, z) => Math.hypot(x - OPEN[0], z - OPEN[1]) < OPEN[2];
/** Compound walls along one road: [{pts: [[x,z],...], gates: [{x, z, rot, w, car}], h, style, seed, side}], one item per family compound.
 *  pts = middle line of the wall. Leave gate.w metres open at each gate (car = a wide metal car gate). gate.rot faces the road. style: 'brick' | 'plaster' | 'stone' | 'paras'. Cached. */
export function wallRuns(e, W) {
  const cache = W._wallRuns ||= new Map(); let out = cache.get(e.id); if (out) return out; cache.set(e.id, out = []);
  if (e.cls > 6 && e.cls !== ROAD.unclassified || e.flags & (FLAG.bridge | FLAG.tunnel) || e.len < 4 || (e.cls === ROAD.service && e.len < 25)) return out;
  const off = e.w / 2 + wallSet(e), skip = { skip: o => o === e };
  for (const side of [-1, 1]) {
    const at = s => { const p = W.along(e, s), nx = -p.dz * side, nz = p.dx * side; return { x: p.x + nx * off, z: p.z + nz * off, nx, nz, s }; };
    const clear = (p, pad) => {
      if (nearStatue(p.x, p.z)) return false;
      if (!W.inWorld(p.x, p.z, 4) || W.buildingAt(p.x, p.z, pad) >= 0 || W.siteAt(p.x, p.z, 1)) return false;
      const r = W.nearestRoad(p.x, p.z, 3, skip); if (r && r.edge < (r.e.cls >= 7 && r.e.cls !== 12 ? .75 : wallSet(r.e) - .08)) return false;
      const own = W.nearestRoad(p.x, p.z, 3, { skip: o => o !== e }); if (own && own.edge < off - e.w / 2 - .25) return false;   // inside of a sharp bend
      return !W.nearestWater(p.x, p.z, 1.3);
    };
    const wanted = p => {
      if (!LIVED.has(W.landAt(p.x, p.z)) || !LIVED.has(W.landAt(p.x + p.nx * 4, p.z + p.nz * 4))) return false;
      const shop = (d, pad) => { const i = W.buildingAt(p.x + p.nx * d, p.z + p.nz * d, pad); return i >= 0 && W.bMeta[i * 4] === BKIND.shop; }; if (shop(1.5, 1.1) || shop(4, .6)) return false;   // never wall off a shop front
      return W.buildingAt(p.x + p.nx * 3, p.z + p.nz * 3, 2.6) >= 0 || W.buildingAt(p.x + p.nx * 9, p.z + p.nz * 9, 5) >= 0 || W.buildingAt(p.x + p.nx * 16, p.z + p.nz * 16, 5) >= 0;
    };
    const L = []; let run = null; for (let s = .5; s < e.len; s += 1) { const p = at(s); if (clear(p, .55) && wanted(p)) (run ||= []).push(p); else if (run) { L.push(run); run = null; } } if (run) L.push(run);
    for (const r of L) {
      // grow both ends until they touch whatever stopped them, so there is no gap beside a house
      let a = r[0].s, b = r[r.length - 1].s; for (let k = 0; k < 6 && a > .2 && clear(at(a - .25), .12); k++) a -= .25; for (let k = 0; k < 6 && b < e.len - .2 && clear(at(b + .25), .12); k++) b += .25;
      if (b - a < 1.6) continue;
      const seed = Math.floor(hash2(r[0].x, r[0].z) * 1e6) + e.id, R = rng(seed), n = Math.max(1, Math.round((b - a) / (21 + R() * 9)));
      for (let i = 0; i < n; i++) {  // one compound after another
        const s0 = a + (b - a) * i / n, s1 = a + (b - a) * (i + 1) / n, len = s1 - s0, pts = [], gates = [], u = R(), car = len > 11 && R() < .2, gw = car ? 3.4 : 2.5;
        if (len > gw + .3 && (len > 7 || R() < .65)) { let best = null, bv = -1; for (let k = 0; k < 7; k++) { const s = s0 + gw / 2 + .1 + (len - gw - .2) * (k ? R() : .5), p = at(s), v = (W.buildingAt(p.x + p.nx * 2.2, p.z + p.nz * 2.2, 1.1) < 0 ? 2 : 0) + (W.buildingAt(p.x + p.nx * 5, p.z + p.nz * 5, 1) < 0 ? 1 : 0) + (k ? 0 : .3); if (v > bv) { bv = v; best = p; } } if (bv >= 1) gates.push({ x: best.x, z: best.z, rot: Math.atan2(-best.nx, -best.nz), w: gw, car, s: best.s }); }
        const m = Math.max(1, Math.ceil(len)); for (let k = 0; k <= m; k++) { const p = at(s0 + len * k / m); pts.push([p.x, p.z]); }
        out.push({ pts: thin(pts, .07), gates, h: 1.65 + R() * .45, style: u < .42 ? 'brick' : u < .68 ? 'plaster' : u < .84 ? 'paras' : 'stone', seed: seed + i * 13, side });
      }
    }
  }
  return out;
}
/** Drop points that lie on a straight line (within tol). */
function thin(p, tol) { const keep = [p[0]]; let a = 0; for (let i = 1; i < p.length; i++) { const [ax, az] = p[a], [bx, bz] = p[i], l = Math.hypot(bx - ax, bz - az) || 1; let bad = false; for (let k = a + 1; k < i; k++) if (Math.abs((p[k][0] - ax) * (bz - az) - (p[k][1] - az) * (bx - ax)) / l > tol) { bad = true; break; } if (bad) { keep.push(p[i - 1]); a = i - 1; } } keep.push(p[p.length - 1]); return keep; }

// ---------------------------------------------------------------- family temple corners (sanggah), in the north-east of a compound where there is room
/** One possible family shrine corner per 32 m cell: [{x, z, r, n, seed}] with r = free half-size and n = number of shrines. Fronts face south-west into the yard. */
export function yardShrines(x0, z0, x1, z1, W) {
  const cache = W._sanggah ||= new Map(), out = [];
  for (let cz = Math.floor(z0 / 32); cz * 32 < z1; cz++) for (let cx = Math.floor(x0 / 32); cx * 32 < x1; cx++) {
    const k = cx * 4096 + cz; let v = cache.get(k); if (v === undefined) cache.set(k, v = pickShrine(cx * 32, cz * 32, W)); if (v) out.push(v);
  }
  return out;
}
function pickShrine(x0, z0, W) {
  let best = null, bv = -1e9; const h = hash2(x0 + 3, z0 + 7); if (h < .12) return null;
  for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) {
    const x = x0 + 4 + i * 4, z = z0 + 4 + j * 4, v = x - z + hash2(x, z) * 6; if (v < bv || nearStatue(x, z) || W.landAt(x, z) !== LAND.yard || !W.isFree(x, z, 2.7) || W.roadDist(x, z, 5) < 4.9) continue;
    if (W.buildingAt(x - 5, z + 5, 5) < 0 || W.slopeAt(x, z, 2) > .16) continue;   // a house of the same family close by, to the south-west
    bv = v; best = { x, z };
  }
  if (!best) return null; const room = W.isFree(best.x, best.z, 3.3); return { ...best, r: room ? 2.6 : 2, n: 2 + (h > .45) + (room && h > .7), seed: Math.floor(h * 1e6) };
}
