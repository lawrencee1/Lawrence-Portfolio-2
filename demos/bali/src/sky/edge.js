// The land just outside the detailed map, so it does not end in a bare line: a belt of real trees with undergrowth that thins out over 1.3 km, and the roads that leave the map run on round a bend into it.
// Every tree is a picture of a plant from the flora layer on a card that turns to the camera (two triangles, natural size). Cards close to the rider are swapped for the real models.
// Up to 400 m out they stand on the last hills of the ground layer (makeGround repeats its shape); further out they stand on the far land and use its depth range (far.js),
// so ridges hide them properly and the near world always covers them.
import * as THREE from 'three'; import { getProp, getMaterial, toGeometry } from '../registry.js'; import { Mesh } from '../mesh.js'; import { treeShade } from '../lib/flora_shapes.js'; import { rng, noise2 } from '../world.js'; import { U, patch } from '../uniforms.js'; import { TREES, TREE_ID, tint } from '../lib/flora_spec.js'; import { farLook, whenPainted } from '../mats/flora.js';
const NEAR = 400, OUT = 1300, REAL = 82, RING = [0, 7, 20, 45, 85, 140, 215, 310, 420], K = RING.length, { min, max, floor, hypot, sin, cos, PI, abs } = Math, ss = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const table = o => { let s = 0; const a = Object.entries(o).map(([k, w]) => [s += w, k]); return u => { u *= s; for (const [t, k] of a) if (u < t) return k; return a[a.length - 1][1]; }; };
const WOOD = table({ treeA: 32, treeB: 15, treeC: 12, palm: 14, palmB: 10, bamboo: 7, mango: 5, banana: 5 }), OPEN = table({ palm: 38, palmB: 26, treeA: 14, banana: 14, mango: 8 }), UNDER = table({ shrub: 55, banana: 22, cane: 15, treeA: 8 });
/** Height of the ground outside the map, as layers/ground.js builds it up close: rings of triangles at RING metres from the border, one step every 8 m along it. */
function makeGround(W) {
  const hill = (x, z, d) => { const f = min(1, d / 40); return W.heightAt(min(W.x1, max(W.x0, x)), min(W.z1, max(W.z0, z))) + (noise2(x / 23, z / 23) - .3) * 7 * f + (noise2(x / 90 + 5, z / 90) - .5) * 14 * f - d * .03 - max(0, d - 260) * .12; };
  const side = (len, at) => { const n = len / 8, H = new Float32Array((n + 1) * K); for (let k = 0; k <= n; k++) for (let r = 0; r < K; r++) H[k * K + r] = hill(...at(k * 8, RING[r]), RING[r]); return H; }, X = W.x1 - W.x0, Z = W.z1 - W.z0;
  const N = side(X, (s, d) => [W.x0 + s, W.z0 - d]), S = side(X, (s, d) => [W.x1 - s, W.z1 + d]), L = side(Z, (s, d) => [W.x0 - d, W.z1 - s]), E = side(Z, (s, d) => [W.x1 + d, W.z0 + s]), ring = d => { let r = 0; while (r < K - 2 && RING[r + 1] <= d) r++; return r; };
  return (x, z) => {
    const a = max(W.x0 - x, x - W.x1), b = max(W.z0 - z, z - W.z1), d = max(a, b); if (d <= 0) return W.heightAt(x, z);
    if (a > 0 && b > 0) { const i = ring(a), j = ring(b), u = (a - RING[i]) / (RING[i + 1] - RING[i]), v = (b - RING[j]) / (RING[j + 1] - RING[j]), q = (g, h) => hill(x < W.x0 ? W.x0 - RING[g] : W.x1 + RING[g], z < W.z0 ? W.z0 - RING[h] : W.z1 + RING[h], max(RING[g], RING[h])); return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; }
    const [H, s] = b > 0 ? z < W.z0 ? [N, x - W.x0] : [S, W.x1 - x] : x < W.x0 ? [L, W.z1 - z] : [E, z - W.z0], k = min(H.length / K - 2, floor(s / 8)), u = s / 8 - k, r = ring(d), v = (d - RING[r]) / (RING[r + 1] - RING[r]), i = k * K + r, P = H[i], P1 = H[i + 1], C = H[i + K], C1 = H[i + K + 1];
    return u >= v ? P + u * (C - P) + v * (C1 - C) : P + v * (P1 - P) + u * (C1 - P1);
  };
}
/** Every road and path that reaches the border: [{ pts: [[x, z, dirx, dirz, s]...], hw, len, turn, path }]. It goes on for a few metres and then turns away between the trees. */
function roadsOut(W) {
  const list = [];
  for (const e of W.edges) for (const end of [0, 1]) {
    const i = end ? e.n - 1 : 0, x0 = e.P[i * 3], z0 = e.P[i * 3 + 2]; if (x0 > W.x0 + 1 && x0 < W.x1 - 1 && z0 > W.z0 + 1 && z0 < W.z1 - 1) continue; const D = [x0 - W.x0, W.x1 - x0, z0 - W.z0, W.z1 - z0], m = min(...D); if (m > .3 || e.len < 4 || list.some(q => hypot(q.pts[0][0] - x0, q.pts[0][1] - z0) < 1.5)) continue;
    const q = W.along(e, end ? e.len - 4 : 4), nrm = [-PI / 2, PI / 2, PI, 0][D.indexOf(m)]; let off = Math.atan2(x0 - q.x, z0 - q.z) - nrm; off = Math.atan2(sin(off), cos(off)); off = max(-1.1, min(1.1, off));
    const wide = e.w > 4.5, path = e.cls >= 8 || e.w < 2, len = wide ? 92 : path ? 28 : 64, R = wide ? 58 : path ? 24 : 42, turn = abs(off) > .3 ? -Math.sign(off) : (x0 * 7 + z0 * 3 | 0) % 2 ? 1 : -1, pts = []; let a = nrm + off, x = x0, z = z0;
    for (let s = 0; s <= len; s += 2) { pts.push([x, z, sin(a), cos(a), s]); x += sin(a) * 2; z += cos(a) * 2; if (s > 5 && s < R * 1.75) a += turn * 2 / R; if (s > 6 && x > W.x0 - 1 && x < W.x1 + 1 && z > W.z0 - 1 && z < W.z1 + 1) break; } list.push({ pts, hw: e.w / 2, len: pts[pts.length - 1][4], turn, path });
  }
  return list;
}
/** The road surface: a strip laid over the ground with soft sides and a soft end. */
function roadMesh(roads, ground) {
  const pos = [], col = [], idx = [];
  for (const { pts, hw, len, path } of roads) pts.forEach(([x, z, dx, dz, s], i) => {
    const c = path ? [.17, .125, .08] : [.072, .07, .066], fade = ss(0, 7, len - s), n = pos.length / 3;
    for (const [o, k] of [[-hw - .55, 0], [-hw + .1, 1], [hw - .1, 1], [hw + .55, 0]]) { const w = o + (k ? 0 : (noise2(x / 3 + o, z / 3) - .5) * .5), X = x + dz * w, Z = z - dx * w, y = max(ground(X, Z), (ground(X - dx, Z - dz) + ground(X + dx, Z + dz)) / 2), v = .86 + noise2(X / 2.3, Z / 2.3) * .28; pos.push(X, y + .05, Z); col.push(c[0] * v, c[1] * v, c[2] * v, k * fade); }
    if (i) for (let j = 0; j < 3; j++) { const p = n - 4 + j, q = n + j; idx.push(p, q, q + 1, p, q + 1, p + 1); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); g.computeVertexNormals(); { const n = g.attributes.normal.array; for (let i = 0; i < n.length; i += 3) if (n[i + 1] < 0) { n[i] *= -1; n[i + 1] *= -1; n[i + 2] *= -1; } }
  const o = new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: .93 }), 'edgeRoad', { color: 'diffuseColor.rgb*=1.-.45*uWet;', rough: 'roughnessFactor=mix(roughnessFactor,.3,uWet);' })); o.receiveShadow = true; return o;
}
const LIN = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2), N = 11, BLOCK = 1536;   // N numbers per tree: x, y, z, heading, size, height, red, green, blue, kind, random
export function makeEdge(W, yAt) {
  const ground = makeGround(W), roads = roadsOut(W), group = new THREE.Group(), r = rng(4711), bins = new Map(), real = {}, cells = new Map(); let tris = 0;
  for (const { pts, hw } of roads) for (const [x, z] of pts) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const k = (floor(x / 8) + i) * 4096 + floor(z / 8) + j, l = cells.get(k); if (l) l.push(x, z, hw); else cells.set(k, [x, z, hw]); }
  /** Metres to the side of the nearest road strip (up to 8). */
  const free = (x, z) => { const l = cells.get(floor(x / 8) * 4096 + floor(z / 8)); let d = 8; if (l) for (let k = 0; k < l.length; k += 3) d = min(d, hypot(l[k] - x, l[k + 1] - z) - l[k + 2]); return d; };
  const put = (kind, x, z, d, size = 1, dark = .03) => {
    const t = TREES[kind], a = r(), b = r(), s = size * (.82 + .36 * a); if (d < 95 && free(x, z) < (t.h * s < 3.2 ? .5 + t.w * s * .5 : t.r + 1.3) || d < 6 && W.roadDist(x, z, 3) < 2.2) return;
    const far = d > NEAR, k = (floor((x - W.x0 + 1536) / BLOCK) * 32 + floor((z - W.z0 + 1536) / BLOCK)) * 2 + (far ? 1 : 0); let q = bins.get(k); if (!q) bins.set(k, q = { a: new Float32Array(N * 1024), n: 0, far, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] }); if (q.n * N === q.a.length) { const w = new Float32Array(q.a.length * 2); w.set(q.a); q.a = w; }
    const y = far ? yAt(x, z) - .5 : ground(x, z) - .12 - (t.h < 5 ? .1 : min(.5, d * .012)), h = tint(x, z, r(), b, dark), i = q.n * N, w = q.a; w[i] = x; w[i + 1] = y; w[i + 2] = z; w[i + 3] = r() * 6.283; w[i + 4] = s; w[i + 5] = .92 + .18 * b; w[i + 6] = LIN[h >> 16 & 255]; w[i + 7] = LIN[h >> 8 & 255]; w[i + 8] = LIN[h & 255]; w[i + 9] = TREE_ID[kind]; w[i + 10] = a * 255;
    q.lo[0] = min(q.lo[0], x); q.hi[0] = max(q.hi[0], x); q.lo[1] = min(q.lo[1], y); q.hi[1] = max(q.hi[1], y + 28); q.lo[2] = min(q.lo[2], z); q.hi[2] = max(q.hi[2], z); if (d < REAL) (real[kind] ||= []).push(q, q.n); q.n++;
  };
  /** Jittered grid of S metres over everything between a and b metres outside the map: fn(x, z, d, u). */
  const around = (S, a, b, fn) => { for (let z = W.z0 - b; z < W.z1 + b; z += S) for (let x = W.x0 - b; x < W.x1 + b; x += S) { if (z > W.z0 && z < W.z1 - S && x > W.x0 && x < W.x1 - S) { x += floor((W.x1 - S - x) / S) * S; continue; } const px = x + r() * S, pz = z + r() * S, d = max(W.x0 - px, px - W.x1, W.z0 - pz, pz - W.z1), u = r(); if (d > a && d <= b) fn(px, pz, d, u); } };
  const wood = (x, z) => ss(.4, .58, noise2(x / 210 + 40, z / 420 + 9) * .65 + noise2(x / 80, z / 80) * .35);
  for (const { pts, hw, len, turn, path } of roads) for (let s = 5; s < len + 9; s += path ? 4 : 3.4) {   // both sides of every road out, thickest on the outside of the bend and across its end
    const q = pts[min(pts.length - 1, floor(s / 2))], over = max(0, s - len), side = (r() < .62 ? -turn : turn), o = over ? (r() - .5) * 9 : hw + 1.8 + r() * 4.2, x = q[0] + q[2] * over + q[3] * o * side, z = q[1] + q[3] * over - q[2] * o * side, d = max(W.x0 - x, x - W.x1, W.z0 - z, z - W.z1); if (d < 1.5) continue; const big = r() < .5; put(big ? WOOD(r()) : UNDER(r()), x, z, d, big ? .95 : 1.25); }
  // the belt itself. The first test only saves the noise lookups for the many spots that stay empty anyway.
  around(8.4, 2.5, 200, (x, z, d, u) => { if (d < 60) { if (u < .8) put(WOOD(r()), x, z, d, 1.06); return; } if (u > .94) return; const c = wood(x, z); if (u < .2 + .74 * c) put(c > .3 ? WOOD(r()) : OPEN(r()), x, z, d, 1.12); });
  around(11, 200, NEAR, (x, z, d, u) => { if (u > .86) return; const c = wood(x, z); if (u < .1 + .76 * c) put(c > .3 ? WOOD(r()) : OPEN(r()), x, z, d, 1.15); });
  around(5.6, 1, 50, (x, z, d, u) => { if (u < .66 - d * .005) { const k = UNDER(r()); put(k, x, z, d, k === 'shrub' ? 1.5 : k === 'treeA' ? .5 : 1, .08); } });
  around(18, NEAR, OUT, (x, z, d, u) => { if (u > .95 - d / OUT * .5) return; const c = wood(x, z); if (u < (.05 + .9 * c) * (1 - d / OUT * .5)) put(WOOD(r()), x, z, d, 1.18, .06); });
  // one draw per block of land: all kinds share one quad, the kind sits in the aux value of each tree
  const flat = { position: [new Float32Array(12), 3], normal: [new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3], uv: [new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2], color: [new Float32Array(12).fill(1), 3] }, idx = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1), wait = new THREE.MeshBasicMaterial();
  for (const k in flat) flat[k] = new THREE.BufferAttribute(...flat[k]);
  /** Copy tree q of list l into slot i of the instance buffers. */
  const write = (l, q, m, c, i) => { const [x, y, z, a, s, sy] = [l[q], l[q + 1], l[q + 2], l[q + 3], l[q + 4], l[q + 5]], o = i * 16, co = cos(a) * s, si = sin(a) * s; m[o] = co; m[o + 1] = 0; m[o + 2] = -si; m[o + 3] = 0; m[o + 4] = 0; m[o + 5] = s * sy; m[o + 6] = 0; m[o + 7] = 0; m[o + 8] = si; m[o + 9] = 0; m[o + 10] = co; m[o + 11] = 0; m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1; c[i * 3] = l[q + 6]; c[i * 3 + 1] = l[q + 7]; c[i * 3 + 2] = l[q + 8]; };
  const batch = (g, mat, n) => { const o = new THREE.InstancedMesh(g, mat, n); o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); o.matrixAutoUpdate = false; o.raycast = () => {}; group.add(o); return o; };
  for (const { a: l, n, far, lo, hi } of bins.values()) {
    const g = new THREE.BufferGeometry(), aux = new Uint8Array(n * 4); for (const a in flat) g.setAttribute(a, flat[a]); g.setIndex(idx); g.setAttribute('aux', new THREE.InstancedBufferAttribute(aux, 4, true)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 9, 0), 15);
    const o = batch(g, wait, n); o.visible = false; o.userData.near = !far; if (far) o.renderOrder = 899; for (let i = 0; i < n; i++) { write(l, i * N, o.instanceMatrix.array, o.instanceColor.array, i); aux[i * 4] = l[i * N + 9]; aux[i * 4 + 1] = aux[i * 4 + 2] = 100; aux[i * 4 + 3] = l[i * N + 10]; }
    o.boundingSphere = new THREE.Sphere(new THREE.Vector3((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2), hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 + 12); tris += n * 2;
  }
  const strip = roadMesh(roads, ground); strip.userData.near = true; strip.matrixAutoUpdate = false; strip.raycast = () => {}; group.add(strip); tris += strip.geometry.index.count / 3;
  whenPainted(ctx => {
    const hide = { value: new THREE.Vector3(1e9, 0, 0) }, near = farLook(ctx, 'floraEdge', 'if(dot(b.xz-uHide.xy,b.xz-uHide.xy)<uHide.z)transformed=vec3(0.);', { uHide: hide }), deep = farLook(ctx, 'floraDeep'), f = deep.onBeforeCompile;   // uHide: x, z and squared radius of the circle of real trees
    deep.onBeforeCompile = s => { f(s); s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z=(gl_Position.w*60012.-1440000.)/59988.;'); };
    for (const o of group.children) if (o.isInstancedMesh) { o.material = o.userData.near ? near : deep; o.visible = true; }
    // real models within R of the rider. New buffers reach the graphics card one frame later, so the cards are hidden, and the models shown, on the frame after a refill.
    const R = ctx.quality?.level === 'high' ? 125 : 100, CAP = 320, at = new THREE.Vector3(1e9), pools = Object.entries(real).map(([kind, l]) => { const { geometry, material } = getProp(kind, ctx).parts[0], o = batch(geometry, material, CAP); o.count = 0; o.frustumCulled = false; o.receiveShadow = true; const own = new Float32Array(l.length / 2 * N); for (let i = 0; i < l.length; i += 2) own.set(l[i].a.subarray(l[i + 1] * N, l[i + 1] * N + N), i / 2 * N); 
      const m = new Mesh(); treeShade(m, kind, 0, 0, 0, 0); const h = batch(toGeometry(m), getMaterial('floraShade', ctx), 1); h.instanceMatrix = o.instanceMatrix; h.instanceColor = null; h.count = 0; h.frustumCulled = false; h.castShadow = true; h.renderOrder = -5; return { o, h, l: own };   // its shadow: the same cut-out cards as in the tiles, on the same instance buffer
    }); let next = null;
    if (pools.length) { pools[0].o.renderOrder = -1000; pools[0].o.onBeforeRender = () => {
      if (next) { pools.forEach((p, i) => { p.o.count = p.h.count = next.n[i]; }); hide.value.copy(next.at); next = null; }
      const c = U.uCam.value; if (at.distanceToSquared(c) < 64) return; at.copy(c); const h = c.y - W.heightAt(min(W.x1, max(W.x0, c.x)), min(W.z1, max(W.z0, c.z))), r2 = max(0, R * R - h * h), out = max(W.x0 - c.x, c.x - W.x1, W.z0 - c.z, c.z - W.z1) > -R, n = [];
      for (const { o, l } of pools) { let i = 0; if (out) for (let q = 0; q < l.length && i < CAP; q += N) if ((l[q] - c.x) ** 2 + (l[q + 2] - c.z) ** 2 < r2) write(l, q, o.instanceMatrix.array, o.instanceColor.array, i++); n.push(i); if (i) o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true; }
      next = { n, at: new THREE.Vector3(c.x, c.z, r2) };
    }; }
  });
  return { group, tris };
}
