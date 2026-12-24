// Trees just outside the detailed area, so the map does not end in a bare line: simple crowns and palms in clumps that thin out over 1.3 km.
// Up to 400 m out they stand on the last hills of the ground layer (NEAR below repeats its height formula); further out they stand on the far land and
// use its depth range (far.js), so ridges hide them properly and the near world always covers them.
import * as THREE from 'three'; import { rng, noise2 } from '../world.js';
const shape = (tris, colours, normals) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3)); if (normals) g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3)); else g.computeVertexNormals(); return g; };
function crownShape() { // a lumpy half ball that stands on the ground
  const rows = [[0, .60, .30], [.34, 1, .55], [.74, .74, 1]], N = 7, p = [], c = [], n = [], at = (i, j) => { const [y, r] = rows[j], a = (i % N + j * .5) / N * Math.PI * 2, q = r * .5 * (.84 + .32 * ((i % N * 5 + j * 3) % 7) / 6); return [Math.sin(a) * q, y + (j ? ((i % N * 3 + j) % 4) * .04 : 0), Math.cos(a) * q]; };
  const put = (v, k) => { p.push(...v); c.push(k, k, k); const l = Math.hypot(v[0], v[1] - .3, v[2]) || 1; n.push(v[0] / l, (v[1] - .3) / l, v[2] / l); }, top = [.03, 1, -.02];
  for (let i = 0; i < N; i++) { for (let j = 0; j < 2; j++) { const k = rows[j][2], m = rows[j + 1][2]; put(at(i, j), k); put(at(i + 1, j), k); put(at(i, j + 1), m); put(at(i + 1, j), k); put(at(i + 1, j + 1), m); put(at(i, j + 1), m); } put(at(i, 2), 1); put(at(i + 1, 2), 1); put(top, 1.2); }
  return shape(p, c, n);
}
function palmShape() { // two crossed slivers for the trunk, nine bent leaves
  const p = [], c = [], n = [], tri = (a, b, d, k) => { p.push(...a, ...b, ...d); for (let i = 0; i < 3; i++) { c.push(...k); n.push(0, 1, 0); } };
  for (const [x, z] of [[.022, 0], [0, .022]]) { tri([-x, 0, -z], [x, 0, z], [x * .6, .9, z * .6], [1.1, .85, .65]); tri([-x, 0, -z], [x * .6, .9, z * .6], [-x * .6, .9, -z * .6], [1.1, .85, .65]); }
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + .2, x = Math.sin(a), z = Math.cos(a), w = .06, r = .23, up = .95 + (i % 3) * .03; tri([0, .9, 0], [x * r - z * w, up, z * r + x * w], [x * r + z * w, up, z * r - x * w], [1.2, 1.25, .8]); tri([x * r - z * w, up, z * r + x * w], [x * .47, .74 + (i % 2) * .07, z * .47], [x * r + z * w, up, z * r - x * w], [.8, .9, .55]); }
  return shape(p, c, n);
}
const NEAR = 400;
export function makeEdge(W, yAt) {
  const hill = (x, z, d) => { const f = Math.min(1, d / 40); return W.heightAt(Math.min(W.x1, Math.max(W.x0, x)), Math.min(W.z1, Math.max(W.z0, z))) + (noise2(x / 23, z / 23) - .3) * 7 * f + (noise2(x / 90 + 5, z / 90) - .5) * 14 * f - d * .03 - Math.max(0, d - 260) * .12; };
  const plain = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), mat = plain.clone(); mat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z=(gl_Position.w*60012.-1440000.)/59988.;'); };
  const geo = [crownShape(), palmShape()], group = new THREE.Group(), r = rng(4711), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), Z = new THREE.Vector3(), col = new THREE.Color(), OUT = 1300, S = 30, bins = new Map(); let tris = 0;
  for (let z = W.z0 - OUT; z < W.z1 + OUT; z += S) for (let x = W.x0 - OUT; x < W.x1 + OUT; x += S) {
    const px = x + r() * S, pz = z + r() * S, d = Math.hypot(Math.max(W.x0 - px, 0, px - W.x1), Math.max(W.z0 - pz, 0, pz - W.z1)), a = r(), b = r(), e = r(); if (d <= 4 || d > OUT) continue;
    const wood = noise2(px / 210 + 40, pz / 420 + 9) * .65 + noise2(px / 80, pz / 80) * .35; if (a > (wood > .54 ? .95 : wood > .44 ? .3 : .07) * (1 - d / OUT * .7)) continue;
    const out = Math.max(W.x0 - px, 0, px - W.x1, W.z0 - pz, pz - W.z1), near = out < NEAR ? 1 : 0, palm = b < .26 ? 1 : 0, h = palm ? 12 + e * 8 : 7 + e * 8, w = palm ? h * .62 : h * (1 + b * .7), key = `${Math.floor((px - W.x0) / 1700)},${Math.floor((pz - W.z0) / 1700)}${near ? ',1' : ',0'},${palm}`; if (!bins.has(key)) bins.set(key, []); bins.get(key).push([px, (near ? hill(px, pz, out) - 1.6 : yAt(px, pz)) - .8, pz, r() * 6.3, w, h, e]);
  }
  for (const [k, list] of bins) { const [, , near, palm] = k.split(',').map(Number), o = new THREE.InstancedMesh(geo[palm], near ? plain : mat, list.length); o.userData.near = !!near; list.forEach(([x, y, z, a, w, h, e], i) => { o.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(Y, a), Z.set(w, h, w))); o.setColorAt(i, palm ? col.setRGB(.10 + e * .05, .17 + e * .05, .04) : col.setRGB(.045 + e * .05, .095 + e * .055, .022 + e * .015)); }); o.computeBoundingSphere(); o.matrixAutoUpdate = false; o.renderOrder = near ? 0 : 899; o.raycast = () => {}; group.add(o); tris += list.length * geo[palm].attributes.position.count / 3; }
  return { group, tris };
}
