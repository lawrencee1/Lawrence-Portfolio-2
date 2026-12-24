// The map: real Ubud data in local metres. Used by both the page and the tile workers, so no DOM and no three.js here.
// x = east, z = south, y = up. Origin = the Ubud Palace crossroads. North is -z.
export const LAND = { yard: 0, paddy: 1, jungle: 2, grass: 3, garden: 4, water: 5, pitch: 6, cemetery: 7, sanctuary: 8, ridge: 9, plaza: 10 };
export const ROAD = { trunk: 0, primary: 1, secondary: 2, tertiary: 3, residential: 4, living_street: 5, service: 6, pedestrian: 7, track: 8, footway: 9, path: 10, steps: 11, unclassified: 12 };
const SHUT = [[-114, -97], [-104, -125], [230, -573], [460, 1570]];
const RAMP = [[-843, -296]], CLIMB = .24;          // paths that start at a bridge high above the ground: they get a stone ramp of this slope (find new ones with tools/bumps.mjs)
export const FLAG = { bridge: 1, tunnel: 2, oneway: 4, sidewalk: 8, marked: 16, covered: 32 };
export const BKIND = { house: 0, shop: 1, villa: 2, hotel: 3, bale: 4, hall: 5, shed: 6 };
const T = { i2: Int16Array, u1: Uint8Array, i4: Int32Array, f4: Float32Array };

export async function fetchPack(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  let buf = await r.arrayBuffer(); const m = new Uint8Array(buf, 0, 2);
  if (m[0] === 0x1f && m[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return buf;
}

export class World {
  constructor(buf) {
    const n = new DataView(buf).getUint32(4, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n))), A = {};
    for (const [k, t, off, len] of J.sections) A[k] = new T[t](buf, 8 + n + off, len);
    Object.assign(this, { J, x0: J.x0, z0: J.z0, x1: J.x1, z1: J.z1, cell: J.cell, nx: J.nx, nz: J.nz, names: J.names, placeNames: J.places, points: J.points, sites: J.sites, pools: J.pools, fields: J.fields, sanctuary: J.sanctuary });
    this.land = A.land;
    // Names from the open map: one spelling mistake and capitals put right. Temples of one family or clan stand here without their name, because they are private places.
    for (const q of this.sites) if (q.kind === 'temple' && q.name) q.name = /\b(merajan|sanggah|dadia|panti|paibon)\b/i.test(q.name) ? 'Pura' : q.name.replace('Ngrurah', 'Ngurah').replace(/(^|\s)(pura|dalem|desa|alit|padangtegal|pengosekan)\b/g, (m, a, w) => a + w[0].toUpperCase() + w.slice(1));
    const { nx, nz } = this, H = this.H = new Float32Array(nx * nz), q = new Int32Array(nx * nz), r = A.height;
    for (let i = 0; i < nx * nz; i++) {
      const x = i % nx, z = (i / nx) | 0;
      q[i] = r[i] + (z ? (x ? q[i - 1] + q[i - nx] - q[i - nx - 1] : q[i - nx]) : x ? q[i - 1] : 0);
      H[i] = q[i] / 50;
    }
    // --- roads: edges[] with points {x,z,y} in flat arrays
    const em = A.edgeMeta; this.edges = []; let o = 0;
    this.nodeEdges = Array.from({ length: J.nodes }, () => []);
    for (let i = 0; i * 8 < em.length; i++) {
      const [a, b, cls, w, flags, name, surf, cnt] = em.subarray(i * 8, i * 8 + 8), P = new Float32Array(cnt * 3), D = new Float32Array(cnt);
      for (let k = 0; k < cnt; k++) { P[k * 3] = A.edgeXZ[(o + k) * 2] / 10; P[k * 3 + 2] = A.edgeXZ[(o + k) * 2 + 1] / 10; P[k * 3 + 1] = A.edgeY[o + k] / 50; if (k) D[k] = D[k - 1] + Math.hypot(P[k * 3] - P[k * 3 - 3], P[k * 3 + 2] - P[k * 3 - 1]); }
      o += cnt;
      const e = { id: i, a, b, cls, w: w / 10, flags, name, surf, n: cnt, P, D, len: D[cnt - 1] };
      this.edges.push(e); this.nodeEdges[a].push(e); if (b !== a) this.nodeEdges[b].push(e);
    }
    // --- buildings: struct of arrays, sorted by 128 m tile
    const bm = A.bldMeta; const nb = this.nb = bm.length / 4; this.bMeta = bm; this.bRef = A.bldRef; this.bRect = A.bldRect; this.bXZ = A.bldXZ;
    this.bOff = new Uint32Array(nb + 1); for (let i = 0; i < nb; i++) this.bOff[i + 1] = this.bOff[i] + bm[i * 4 + 2];
    this.placeXZ = A.placeXZ;
    // --- rivers and channels
    this.waters = []; o = 0;
    for (let i = 0; i * 3 < A.waterMeta.length; i++) {
      const [k, w, cnt] = A.waterMeta.subarray(i * 3, i * 3 + 3), P = new Float32Array(cnt * 3);
      for (let j = 0; j < cnt; j++) { P[j * 3] = A.waterXZ[(o + j) * 2] / 10; P[j * 3 + 1] = A.waterY[o + j] / 50; P[j * 3 + 2] = A.waterXZ[(o + j) * 2 + 1] / 10; }
      o += cnt; this.waters.push({ id: i, kind: J.waterClasses[k], w: w / 10, n: cnt, P });
    }
    this._index();
    // paths on the map that run through a closed temple court: the gate and walls there stay solid, and the easy ride does not pick them (find new ones with tools/blocked.mjs)
    for (const [x, z] of SHUT) { const r = this.nearestRoad(x, z, 4, { skip: e => e.cls < 9 }); if (r) r.e.shut = true; }
    this.ramps = []; for (const [x, z] of RAMP) { const r = this.nearestRoad(x, z, 4, { skip: e => e.flags & 1 }); if (!r) continue; const e = r.e, end = r.s > e.len / 2, m0 = this.along(e, end ? e.len : 0), at = s => this.along(e, end ? e.len - s : s); let run = 1; while (run < Math.min(24, e.len - 1)) { const m = at(run); if (this.heightAt(m.x, m.z) > m0.y - CLIMB * run) break; run += .25; } this.ramps.push(e.ramp = { e, end, x: m0.x, z: m0.z, y: m0.y, run }); }
  }
  // ---------------------------------------------------------------- spatial index (32 m cells)
  _index() {
    const C = this.C = 32, gx = this.gx = Math.ceil((this.x1 - this.x0) / C) + 1, gz = this.gz = Math.ceil((this.z1 - this.z0) / C) + 1;
    this.gE = new Array(gx * gz); this.gB = new Array(gx * gz); this.gW = new Array(gx * gz);
    const put = (g, x0, z0, x1, z1, v) => {
      const a = Math.max(0, Math.floor((x0 - this.x0) / C)), b = Math.min(gx - 1, Math.floor((x1 - this.x0) / C)), c = Math.max(0, Math.floor((z0 - this.z0) / C)), d = Math.min(gz - 1, Math.floor((z1 - this.z0) / C));
      for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) (g[j * gx + i] ||= []).push(v);
    };
    for (const e of this.edges) for (let k = 0; k + 1 < e.n; k++) { const p = e.P, i = k * 3, h = e.w / 2 + 1; put(this.gE, Math.min(p[i], p[i + 3]) - h, Math.min(p[i + 2], p[i + 5]) - h, Math.max(p[i], p[i + 3]) + h, Math.max(p[i + 2], p[i + 5]) + h, e.id * 4096 + k); }
    for (const w of this.waters) for (let k = 0; k + 1 < w.n; k++) { const p = w.P, i = k * 3; put(this.gW, Math.min(p[i], p[i + 3]), Math.min(p[i + 2], p[i + 5]), Math.max(p[i], p[i + 3]), Math.max(p[i + 2], p[i + 5]), w.id * 4096 + k); }
    for (let i = 0; i < this.nb; i++) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let k = this.bOff[i]; k < this.bOff[i + 1]; k++) { const x = this.bXZ[k * 2] / 10, z = this.bXZ[k * 2 + 1] / 10; a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); } put(this.gB, a, b, c, d, i); }
  }
  *_cells(g, x0, z0, x1, z1) {
    const { C, gx, gz } = this, a = Math.max(0, Math.floor((x0 - this.x0) / C)), b = Math.min(gx - 1, Math.floor((x1 - this.x0) / C)), c = Math.max(0, Math.floor((z0 - this.z0) / C)), d = Math.min(gz - 1, Math.floor((z1 - this.z0) / C));
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const v = g[j * gx + i]; if (v) yield v; }
  }
  // ---------------------------------------------------------------- ground
  /** Ground height. Matches the near terrain mesh exactly (each 4 m cell is split along its x0z0 to x1z1 diagonal). */
  heightAt(x, z) {
    const { nx, nz, cell, H } = this; let fx = (x - this.x0) / cell, fz = (z - this.z0) / cell;
    fx = fx < 0 ? 0 : fx > nx - 1.001 ? nx - 1.001 : fx; fz = fz < 0 ? 0 : fz > nz - 1.001 ? nz - 1.001 : fz;
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * nx + i, a = H[k], d = H[k + nx + 1];
    return u > v ? a + (H[k + 1] - a) * u + (d - H[k + 1]) * v : a + (H[k + nx] - a) * v + (d - H[k + nx]) * u;
  }
  normalAt(x, z, e = 2) { const gx = (this.heightAt(x + e, z) - this.heightAt(x - e, z)) / (2 * e), gz = (this.heightAt(x, z + e) - this.heightAt(x, z - e)) / (2 * e), l = 1 / Math.hypot(gx, 1, gz); return [-gx * l, l, -gz * l]; }
  slopeAt(x, z, e = 3) { return Math.hypot(this.heightAt(x + e, z) - this.heightAt(x - e, z), this.heightAt(x, z + e) - this.heightAt(x, z - e)) / (2 * e); }
  /** Land class id at a point (see LAND). */
  landAt(x, z) { const i = Math.round((x - this.x0) / this.cell), j = Math.round((z - this.z0) / this.cell); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? LAND.jungle : this.land[j * this.nx + i]; }
  inWorld(x, z, pad = 0) { return x > this.x0 + pad && x < this.x1 - pad && z > this.z0 + pad && z < this.z1 - pad; }
  // ---------------------------------------------------------------- roads
  /** Closest road point within max metres, or null. `edge` = distance from the road's edge (negative = on the road).
   *  opts.maxCls limits to bigger roads (e.g. ROAD.service), opts.skip(e) filters. dirx/dirz = unit direction of travel a to b; side = +1 when the point is to the right of it. */
  nearestRoad(x, z, max = 40, opts) {
    let best = null, bd = max;
    for (const v of this._cells(this.gE, x - max, z - max, x + max, z + max)) for (const c of v) {
      const e = this.edges[(c / 4096) | 0]; if (opts && ((opts.maxCls !== undefined && e.cls > opts.maxCls) || (opts.skip && opts.skip(e)))) continue;
      const k = c % 4096, p = e.P, i = k * 3, ax = p[i], az = p[i + 2], dx = p[i + 3] - ax, dz = p[i + 5] - az, l2 = dx * dx + dz * dz || 1e-9; let t = ((x - ax) * dx + (z - az) * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz) - e.w / 2;
      if (d < bd) { bd = d; const l = Math.sqrt(l2); best ||= {}; best.e = e; best.k = k; best.t = t; best.x = px; best.z = pz; best.y = p[i + 1] + (p[i + 4] - p[i + 1]) * t; best.s = e.D[k] + l * t; best.edge = d; best.dirx = dx / l; best.dirz = dz / l; best.side = dx * (z - az) - dz * (x - ax) > 0 ? 1 : -1; }
    }
    return best;
  }
  /** Distance to the closest road edge, up to max. Negative on the road. */
  roadDist(x, z, max = 20, opts) { const r = this.nearestRoad(x, z, max, opts); return r ? r.edge : max; }
  /** Unique edges with a piece in the rectangle. */
  edgesIn(x0, z0, x1, z1) { const s = new Set(); for (const v of this._cells(this.gE, x0, z0, x1, z1)) for (const c of v) s.add((c / 4096) | 0); return [...s].map(i => this.edges[i]); }
  /** Point at distance s along edge e: {x,y,z,dx,dz}. */
  along(e, s) { const D = e.D, P = e.P; let k = 0, h = e.n - 2; while (k < h) { const m = (k + h + 1) >> 1; D[m] <= s ? k = m : h = m - 1; } const l = D[k + 1] - D[k] || 1e-6, t = Math.min(1, Math.max(0, (s - D[k]) / l)), i = k * 3, dx = P[i + 3] - P[i], dz = P[i + 5] - P[i + 2]; return { x: P[i] + dx * t, y: P[i + 1] + (P[i + 4] - P[i + 1]) * t, z: P[i + 2] + dz * t, dx: dx / l, dz: dz / l }; }
  roadName(e) { return e && e.name >= 0 ? this.names[e.name] : ''; }
  /** Height a wheel rolls on: the road deck on bridges, otherwise the ground. y = current height, so you can also pass under a bridge. */
  /** Height of a stone ramp at a point beside or on it, or null. */
  rampAt(x, z) { for (const p of this.ramps) { if ((x - p.x) ** 2 + (z - p.z) ** 2 > (p.run + 2) ** 2) continue; const r = this.nearestRoad(x, z, .35, { skip: e => e !== p.e }), s = r && (p.end ? p.e.len - r.s : r.s); if (r && s <= p.run) return p.y - CLIMB * s; } return null; }
  /** What a wheel or a foot stands on. Pass y = about 1.2 m above the wheels: a bridge deck higher than that is overhead, so you ride under it. */
  surfaceAt(x, z, y = 1e9) { const p = this.rampAt(x, z); if (p !== null && y > p - .6) return Math.max(p, this.heightAt(x, z)); const g = this.heightAt(x, z), r = this.nearestRoad(x, z, 3, { skip: e => !(e.flags & 1) }); if (!r || r.y <= g - .5 || y <= r.y - .6) return g; const past = (r.k === 0 && r.t === 0) || (r.k === r.e.n - 2 && r.t === 1) ? Math.abs((x - r.x) * r.dirx + (z - r.z) * r.dirz) : 0; if (r.edge >= 1.2 && !(past > .5 && this.nearestRoad(x, z, .1, { maxCls: 6, skip: e => e.flags & 1 }))) return g; // the slope past the end is as wide as the street that meets it, and never covers the stairs beside it
    if (r.e.cls >= 7 && r.y - g < 1) { const m = this.nearestRoad(x, z, .1, { maxCls: 6 }); if (m && m.edge < 0) return m.e.flags & 1 ? Math.max(g, m.y) : g; } // a foot bridge ends in a street: the street decides the height
    return Math.max(g, r.y - past * .32); } // past its end the deck slopes down to the ground
  // ---------------------------------------------------------------- water
  nearestWater(x, z, max = 40, kinds) {
    let best = null, bd = max;
    for (const v of this._cells(this.gW, x - max, z - max, x + max, z + max)) for (const c of v) {
      const w = this.waters[(c / 4096) | 0]; if (kinds && !kinds.includes(w.kind)) continue; const p = w.P, i = (c % 4096) * 3, dx = p[i + 3] - p[i], dz = p[i + 5] - p[i + 2], t = Math.min(1, Math.max(0, ((x - p[i]) * dx + (z - p[i + 2]) * dz) / (dx * dx + dz * dz || 1e-9))), d = Math.hypot(x - p[i] - dx * t, z - p[i + 2] - dz * t) - w.w / 2;
      if (d < bd) { bd = d; best = { w, dist: d, y: p[i + 1] + (p[i + 4] - p[i + 1]) * t }; }
    }
    return best;
  }
  // ---------------------------------------------------------------- buildings
  /** Building i as an object. rot: the front faces (sin rot, cos rot), towards its road. w = width along the front, d = depth. fit = how rectangular (1 = a perfect rectangle). */
  building(i) {
    const m = this.bMeta, f = this.bRef, r = this.bRect, poly = []; for (let k = this.bOff[i]; k < this.bOff[i + 1]; k++) poly.push(this.bXZ[k * 2] / 10, this.bXZ[k * 2 + 1] / 10);
    const pl = f[i * 3 + 1];
    return { id: i, kind: m[i * 4], floors: m[i * 4 + 1], fit: m[i * 4 + 3] / 255, edge: this.edges[f[i * 3]], roadDist: f[i * 3 + 2] / 10, place: pl >= 0 ? { name: this.placeNames[pl], kind: this.J.placeKinds[this.placeXZ[pl * 3 + 2]] } : null, x: r[i * 5] / 10, z: r[i * 5 + 1] / 10, w: r[i * 5 + 2] / 10, d: r[i * 5 + 3] / 10, rot: r[i * 5 + 4] / 1e4, poly };
  }
  /** Ids of buildings whose centre is in the rectangle (each building belongs to exactly one tile). */
  buildingsIn(x0, z0, x1, z1) { const s = new Set(); for (const v of this._cells(this.gB, x0, z0, x1, z1)) for (const i of v) { const x = this.bRect[i * 5] / 10, z = this.bRect[i * 5 + 1] / 10; if (x >= x0 && x < x1 && z >= z0 && z < z1) s.add(i); } return [...s]; }
  /** Building id covering the point, or -1. pad grows the footprint. */
  buildingAt(x, z, pad = 0) {
    for (const v of this._cells(this.gB, x - pad, z - pad, x + pad, z + pad)) for (const i of v) {
      let inside = false, near = 1e9; const a = this.bOff[i], b = this.bOff[i + 1];
      for (let k = a, j = b - 1; k < b; j = k++) { const xi = this.bXZ[k * 2] / 10, zi = this.bXZ[k * 2 + 1] / 10, xj = this.bXZ[j * 2] / 10, zj = this.bXZ[j * 2 + 1] / 10; if (zi > z !== zj > z && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside; if (pad) { const dx = xj - xi, dz = zj - zi, t = Math.min(1, Math.max(0, ((x - xi) * dx + (z - zi) * dz) / (dx * dx + dz * dz || 1e-9))); near = Math.min(near, Math.hypot(x - xi - dx * t, z - zi - dz * t)); } }
      if (inside || near < pad) return i;
    }
    return -1;
  }
  // ---------------------------------------------------------------- landmark and temple sites
  /** Site whose ground covers the point (pad grows it), or null. rot as for buildings. */
  siteAt(x, z, pad = 0) { for (const s of this.sites) { const dx = x - s.x, dz = z - s.z; if (Math.abs(dx) + Math.abs(dz) > s.w + s.d + pad * 2) continue; const c = Math.cos(s.rot), n = Math.sin(s.rot); if (Math.abs(dx * c - dz * n) < s.w / 2 + pad && Math.abs(dx * n + dz * c) < s.d / 2 + pad) return s; } return null; }
  site(id) { return this.sites.find(s => s.id === id); }
  /** Is this spot free for a tree, a pole, a stall...? Clear of roads, buildings, water and sites. */
  isFree(x, z, pad = 1) { return this.inWorld(x, z, 1) && this.roadDist(x, z, pad + .1) > pad && this.buildingAt(x, z, pad) < 0 && !this.siteAt(x, z, pad); }
}
/** Small fast seeded random: const r = rng(seed); r() gives 0..1. */
export function rng(seed) { let a = (seed * 2654435761) >>> 0 || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
/** Repeatable 0..1 from a position. */
export function hash2(x, z) { let h = Math.imul(Math.floor(x * 10) | 0, 374761393) + Math.imul(Math.floor(z * 10) | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
/** Smooth value noise, 0..1. */
export function noise2(x, z) { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), h = (a, b) => hash2(a + .05, b + .05); return (h(i, j) * (1 - s) + h(i + 1, j) * s) * (1 - t) + (h(i, j + 1) * (1 - s) + h(i + 1, j + 1) * s) * t; }
