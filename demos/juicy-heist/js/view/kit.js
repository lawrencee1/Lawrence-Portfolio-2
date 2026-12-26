// Small modelling kit: every model is a few simple shapes baked into one mesh with painted corners.
import * as THREE from '../../vendor/three.module.min.js';
export { THREE };

let ramp;
export function toonRamp() {
  if (ramp) return ramp;
  const steps = [150, 150, 205, 205, 246, 255, 255, 255];
  ramp = new THREE.DataTexture(new Uint8Array(steps.flatMap((v) => [v, v, v, 255])), steps.length, 1);
  ramp.minFilter = ramp.magFilter = THREE.LinearFilter;
  ramp.needsUpdate = true;
  return ramp;
}
export const paint = (o = {}) => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp(), ...o });

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
/** One painted shape: geometry, colour, then where it goes. */
export function part(geo, color, { at = [0, 0, 0], rot = [0, 0, 0], size = 1, fn, sharp } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3), c = new THREE.Color(color), p = g.attributes.position;
  for (let i = 0; i < n; i++) {
    const j = i - (i % 3), mid = (k) => (p.array[j * 3 + k] + p.array[j * 3 + 3 + k] + p.array[j * 3 + 6 + k]) / 3;   // sharp: one colour per facet
    const cc = !fn ? c : c.set((sharp ? fn(mid(0), mid(1), mid(2), j) : fn(p.getX(i), p.getY(i), p.getZ(i), i)) || color);
    col.set([cc.r, cc.g, cc.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (Array.isArray(size)) S.set(...size); else S.setScalar(size);
  g.applyMatrix4(M.compose(V.set(...at), Q.setFromEuler(EU.set(...rot)), S));
  return g;
}
export function bake(parts) {
  const total = parts.reduce((s, g) => s + g.attributes.position.count, 0);
  const out = new THREE.BufferGeometry();
  for (const key of ['position', 'normal', 'color']) {
    const a = new Float32Array(total * 3);
    let o = 0;
    for (const g of parts) { a.set(g.attributes[key].array, o); o += g.attributes[key].array.length; }
    out.setAttribute(key, new THREE.BufferAttribute(a, 3));
  }
  return out;
}

export const ball = (r = 1, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
export const tube = (r1, r2, h, s = 18, open = false) => new THREE.CylinderGeometry(r1, r2, h, s, 1, open);
export const pill = (r, l, s = 12) => new THREE.CapsuleGeometry(r, l, 4, s);
export const cone = (r, h, s = 16) => new THREE.ConeGeometry(r, h, s);
export const torus = (r, t, s = 24, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 8, s, arc);
export const lathe = (pts, s = 22) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), s);
/** A box with soft corners. */
export function softBox(w, h, d, r = 0.1) {
  const g = new THREE.BoxGeometry(w, h, d, 4, 4, 4);
  const p = g.attributes.position, n = g.attributes.normal;
  const v = new THREE.Vector3(), k = new THREE.Vector3();
  const snap = (x, half) => { const e = half - r; return Math.abs(x) > half * 0.6 ? Math.sign(x) * (Math.abs(x) >= half - 1e-6 ? half : e) : x; };
  for (let i = 0; i < p.count; i++) {
    v.set(snap(p.getX(i), w / 2), snap(p.getY(i), h / 2), snap(p.getZ(i), d / 2));
    k.set(THREE.MathUtils.clamp(v.x, -w / 2 + r, w / 2 - r), THREE.MathUtils.clamp(v.y, -h / 2 + r, h / 2 - r), THREE.MathUtils.clamp(v.z, -d / 2 + r, d / 2 - r));
    v.sub(k);
    if (v.lengthSq() > 1e-9) { v.normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r); }
    p.setXYZ(i, k.x + v.x, k.y + v.y, k.z + v.z);
  }
  return g;
}

/** Stand an object on the ball: feet at p, looking along d. */
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), B = new THREE.Matrix4();
export function stand(o, p, d, R, lift = 0) {
  Y.set(...p); Z.set(...d); X.crossVectors(Y, Z);
  B.makeBasis(X, Y, Z);
  o.quaternion.setFromRotationMatrix(B);
  o.position.copy(Y).multiplyScalar(R + lift);
  return o;
}
