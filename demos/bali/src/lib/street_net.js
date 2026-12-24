// Where the street furniture of the whole map stands: power poles and their cables, street name posts, mirrors, traffic lights, penjor along the bigger roads.
// Worked out once per worker from the road map, so it always agrees between tiles. Pure functions of the map: no DOM, no three.js.
import { hash2, rng, FLAG } from '../world.js';
import { pavementAt } from '../layers/roadside.js';
const cache = new WeakMap(), CELL = 128;
/** Height to stand on: the ground, or the raised pavement where there is one. */
export const standY = (W, x, z) => W.heightAt(x, z) + pavementAt(W, x, z);
/** The same for a pole or post from the lists below; worked out when first asked for. */
export const footY = (W, p) => p.y ??= standY(W, p.x, p.z);
/** Traffic light state at time t (seconds) for approach i: 0 red, 1 amber, 2 green. One approach at a time, 14 s each. */
export function signalState(t, i, n = 3) { const c = ((t / 14 - i) % n + n) % n; return c < .82 ? 2 : c < 1 ? 1 : 0; }

export function net(W) { let n = cache.get(W); if (!n) cache.set(W, n = make(W)); return n; }
/** Things of one list inside a rectangle. */
export function within(list, x0, z0, x1, z1) { const o = []; for (let j = Math.floor(z0 / CELL); j * CELL < z1; j++) for (let i = Math.floor(x0 / CELL); i * CELL < x1; i++) for (const p of list.get(i * 4096 + j) || []) if (p.x >= x0 && p.x < x1 && p.z >= z0 && p.z < z1) o.push(p); return o; }
const index = a => { const m = new Map(); for (const p of a) { const k = Math.floor(p.x / CELL) * 4096 + Math.floor(p.z / CELL); let l = m.get(k); if (!l) m.set(k, l = []); l.push(p); } return m; };

function make(W) {
  const poles = [], spans = [], penjor = [], posts = [], mirrors = [], signals = [];
  const near = index([]), put = (p) => { const k = Math.floor(p.x / CELL) * 4096 + Math.floor(p.z / CELL); let l = near.get(k); if (!l) near.set(k, l = []); l.push(p); };
  const crowded = (x, z, r) => within(near, x - r, z - r, x + r, z + r).some(p => Math.hypot(p.x - x, p.z - z) < r);
  const clear = (x, z, pad, road) => W.inWorld(x, z, 3) && W.roadDist(x, z, road + .05) >= road && W.buildingAt(x, z, pad) < 0 && !W.siteAt(x, z, pad + .4);
  // ---- roads joined end to end into long lines, so poles keep an even spacing past junctions
  const used = new Set(), ok = e => !used.has(e.id) && !(e.flags & FLAG.tunnel) && (e.cls <= 4 || (e.cls === 5 && e.name >= 0) || (e.cls === 5 && e.len > 60) || e.cls === 12);
  const dirAt = (e, node) => { const a = e.a === node, p = W.along(e, a ? 0 : e.len); return a ? [p.dx, p.dz] : [-p.dx, -p.dz]; };   // pointing away from the node
  const next = (e, node) => { const d = dirAt(e, node); let best = null, bv = .55; for (const f of W.nodeEdges[node]) if (f !== e && ok(f) && f.a !== f.b) { const g = dirAt(f, node), v = -(d[0] * g[0] + d[1] * g[1]) + (f.name === e.name && f.name >= 0 ? .6 : 0) - Math.abs(f.cls - e.cls) * .1; if (v > bv) { bv = v; best = f; } } return best; };
  for (const e0 of [...W.edges].sort((a, b) => a.cls - b.cls || b.len - a.len)) {
    if (!ok(e0)) continue; used.add(e0.id); const chain = [[e0, false]];
    for (const fwd of [true, false]) for (let g = 0, [e, r] = fwd ? chain[chain.length - 1] : chain[0], node = fwd !== r ? e.b : e.a; g < 400; g++) { const f = next(e, node); if (!f) break; used.add(f.id); const rev = fwd ? f.b === node : f.a === node; fwd ? chain.push([f, rev]) : chain.unshift([f, rev]); node = f.a === node ? f.b : f.a; e = f; }
    walkChain(chain);
  }
  function walkChain(chain) {
    const off = []; let L = 0; for (const [e] of chain) { off.push(L); L += e.len; } if (L < 22) return;
    const at = s => { let k = 0; while (k + 1 < chain.length && off[k + 1] <= s) k++; const [e, r] = chain[k], q = s - off[k], p = W.along(e, r ? e.len - q : q); return r ? { ...p, dx: -p.dx, dz: -p.dz, e } : { ...p, e }; };
    const e0 = chain[0][0], R = rng(e0.id * 7 + 3), side = R() < .5 ? 1 : -1, gap = e0.cls <= 4 ? 31 : 36, id = poles.length; let prev = null, k = 0;
    for (let s = 6 + R() * 8; s < L; s += gap + R() * 5, k++) {
      let hit = null;
      for (const ds of [0, 2, -2, 4, -4, 7, -7, 10, -10]) { const q = s + ds; if (q < 1 || q > L - 1) continue; const p = at(q); if (p.e.flags & FLAG.bridge) continue; for (const o of p.e.flags & FLAG.sidewalk ? [.32, 1.75] : [.2, .5, 1]) { const x = p.x - p.dz * side * (p.e.w / 2 + o), z = p.z + p.dx * side * (p.e.w / 2 + o); if (clear(x, z, .2, .14) && !crowded(x, z, 9)) { hit = { x, z, p }; break; } } if (hit) break; }
      if (!hit) continue; const { p } = hit, big = p.e.cls <= 3;
      const o = { x: hit.x, z: hit.z, y: null, rot: Math.atan2(p.dz * side, -p.dx * side), h: big ? 8.6 + R() * .8 : 7 + R() * .6, big, cls: p.e.cls, trafo: big && k % 5 === 2, lamp: p.e.cls <= 2 || (p.e.cls <= 4 ? k % 2 === 0 : k % 3 === 0), seed: (e0.id * 131 + k * 17) & 65535, id: poles.length, ends: 0 };
      poles.push(o); put(o); if (prev && Math.hypot(prev.x - o.x, prev.z - o.z) < 82) link(prev, o); prev = o;
    }
    // penjor on the other side of some streets
    const nm = W.roadName(e0), h = hash2(e0.name * 3.7 + 1, 5.1); if (e0.cls <= 4 && e0.name >= 0 && (h < .3 || /Raya Ubud$|Suweta|Monkey Forest|Hanoman|Dewisita|Sri Wedari/.test(nm))) {
      const from = hash2(e0.name, 9.3) * 40; for (let s = 9 + from % 12; s < L - 6; s += 15 + R() * 9) {
        const p = at(s); if (p.e.flags & FLAG.bridge || p.e.w > 9) continue; if (nm && hash2(Math.floor(s / 170) + e0.name * 11, 2.2) > .55) continue;   // some stretches have them, some do not
        const lat = p.e.w / 2 + (p.e.flags & FLAG.sidewalk ? .42 : .3), x = p.x + p.dz * side * lat, z = p.z - p.dx * side * lat; if (!clear(x, z, .3, .2) || crowded(x, z, 5)) continue;
        const o = { x, z, y: null, rot: Math.atan2(-p.dz * side, p.dx * side), s: .86 + R() * .2, seed: R() }; penjor.push(o); put(o);
      }
    }
    // the first and last pole tap into a line nearby
    for (const o of [poles[id], poles[poles.length - 1]]) if (o && poles.length > id) { let b = null, bd = 46; for (const q of within(near, o.x - 46, o.z - 46, o.x + 46, o.z + 46)) if (q.ends !== undefined && q.id < id) { const d = Math.hypot(q.x - o.x, q.z - o.z); if (d < bd) { bd = d; b = q; } } if (b) link(b, o); }
  }
  function link(a, b) { spans.push({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, a, b, seed: (a.id * 53 + b.id * 7) & 65535 }); a.ends++; b.ends++; }
  // ---- junctions: a post with the street names, mirrors at blind corners
  for (let n = 0; n < W.nodeEdges.length; n++) {
    const E = W.nodeEdges[n].filter(e => e.cls <= 8 && !(e.flags & FLAG.bridge)); if (E.length < 3) continue; const p0 = W.along(E[0], E[0].a === n ? 0 : E[0].len), names = new Map(); for (const e of E) if (e.name >= 0 && !names.has(e.name) && e.len > 4) names.set(e.name, dirAt(e, n));
    const dirs = E.map(e => ({ e, a: Math.atan2(...dirAt(e, n)) })).sort((a, b) => a.a - b.a), corners = [];
    for (let i = 0; i < dirs.length; i++) { const a = dirs[i], b = dirs[(i + 1) % dirs.length], w = (b.a - a.a + Math.PI * 2) % (Math.PI * 2) || Math.PI * 2; if (w > 2.9 && dirs.length > 2 && w < 3.6) corners.push({ m: a.a + w / 2, flat: true, w }); else if (w < 2.9) corners.push({ m: a.a + w / 2, w }); }
    const spot = (c, road, pad) => { for (let r = 2.2; r < 9; r += .35) { const x = p0.x + Math.sin(c.m) * r, z = p0.z + Math.cos(c.m) * r, d = W.roadDist(x, z, 2); if (d >= road && d < road + .8) return clear(x, z, pad, road) && !crowded(x, z, 1.3) ? { x, z } : null; } return null; };
    if (names.size >= 2 || (names.size === 1 && E.some(e => e.name < 0 && e.cls <= 5) && hash2(p0.x, p0.z) < .4)) for (const c of corners.filter(c => !c.flat)) {
      const s = spot(c, .3, .25); if (!s || crowdedPost(s.x, s.z, names)) continue; const plates = [...names].slice(0, 3).map(([id, d]) => ({ name: id, rot: Math.atan2(-d[1], d[0]) })); posts.push({ ...s, y: null, plates, seed: n }); put(s); break;
    }
    const lane = E.find(e => e.cls >= 4 && e.w <= 4), main = E.find(e => e.cls <= 4 && e !== lane); if (lane && main && hash2(p0.x + 9, p0.z) < .42) { const d = dirAt(lane, n), c = corners.find(c => c.flat); if (c) { const s = spot({ m: Math.atan2(-d[0], -d[1]) }, .22, .15); if (s) { mirrors.push({ ...s, y: null, rot: Math.atan2(p0.x + d[0] * 5 - s.x, p0.z + d[1] * 5 - s.z) }); put(s); } } }
  }
  function crowdedPost(x, z, names) { return posts.some(p => Math.abs(p.x - x) < 45 && Math.abs(p.z - z) < 45 && [...names.keys()].every(k => p.plates.some(q => q.name === k))); }
  // ---- the three lights by the Arjuna statue
  W.points.filter(p => p[0] === 'traffic_signals').forEach(([, x, z], i) => {
    const r = W.nearestRoad(x, z, 12, { maxCls: 4 }); if (!r) return; let best = null, bd = 1e9; for (let a = 0; a < 32; a++) for (const q of [.35, .8, 1.4, 2.2]) { const t = a / 32 * Math.PI * 2, R = r.e.w / 2 + q, px = r.x + Math.sin(t) * R, pz = r.z + Math.cos(t) * R, d = Math.abs((px - r.x) * r.dirx + (pz - r.z) * r.dirz) + q + (((px - r.x) * r.dirz - (pz - r.z) * r.dirx) * ((r.x - 964) * r.dirx + (r.z - 249) * r.dirz) > 0 ? 6 : 0); if (d < bd && clear(px, pz, .15, .3)) { bd = d; best = { x: px, z: pz }; } }
    if (!best) return; const J = { x: 964, z: 249 }, away = [r.x - J.x, r.z - J.z], s = r.dirx * away[0] + r.dirz * away[1] > 0 ? 1 : -1; signals.push({ ...best, y: null, rot: Math.atan2(r.dirx * s, r.dirz * s), i, road: r }); put(best);
  });
  return { poles: index(poles), spans: index(spans), penjor: index(penjor), posts: index(posts), mirrors: index(mirrors), signals: index(signals), count: { poles: poles.length, spans: spans.length, penjor: penjor.length, posts: posts.length, mirrors: mirrors.length, signals: signals.length } };
}
