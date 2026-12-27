// Modelling kit: simple shapes baked into one painted mesh with a dark brush outline, on a world that bends away at the horizon.
import * as THREE from '../../vendor/three.module.min.js';
export { THREE };

/** Shared by everything that is drawn: how the road bends, how thick the outline is. */
export const G = { uBend: { value: new THREE.Vector2(0, 0.0011) }, uZ: { value: 0 }, uLine: { value: 0.0045 }, uAspect: { value: 1 }, uInk: { value: new THREE.Color('#1b1a4b') }, uFog: { value: new THREE.Color('#ffd9a8') }, uFar: { value: new THREE.Vector2(45, 125) } };

const HEAD = 'uniform vec2 uBend, uFar; uniform float uZ; varying float vFar;\n';
const PLACE = `vec4 mvPosition = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
    mvPosition = instanceMatrix * mvPosition;
  #endif
  vec4 bent = modelMatrix * mvPosition; float away = max(0., uZ - bent.z); float side = uBend.x * away * away;
  bent.x += side; bent.y -= uBend.y * away * away; vFar = smoothstep(uFar.x, uFar.y, away);
  mvPosition = viewMatrix * bent; gl_Position = projectionMatrix * mvPosition;`;
/** Give a material the bend and the soft fade into the sky. */
export function bent(m) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, G, m.userData.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}${m.userData.vHead || ''}`).replace('#include <project_vertex>', PLACE + (m.userData.vTail || ''));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uFog; varying float vFar;\n${m.userData.fHead || ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${m.userData.fColor || ''}`)
      .replace('#include <colorspace_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, uFog, vFar * .92);\n#include <colorspace_fragment>');
  };
  m.customProgramCacheKey = () => `bent${m.userData.key || ''}`;
  return m;
}
let ramp;
export function toonRamp() {
  if (ramp) return ramp;
  const steps = [168, 168, 178, 232, 246, 255, 255, 255];
  ramp = new THREE.DataTexture(new Uint8Array(steps.flatMap((v) => [v, v, v, 255])), steps.length, 1);
  ramp.minFilter = ramp.magFilter = THREE.LinearFilter; ramp.needsUpdate = true;
  return ramp;
}
const mats = {};
export const paint = () => (mats.paint ||= bent(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp() })));
export const glow = () => (mats.glow ||= bent(new THREE.MeshBasicMaterial({ vertexColors: true })));
export const line = () => (mats.line ||= new THREE.ShaderMaterial({
  side: THREE.BackSide, uniforms: { uBend: G.uBend, uFar: G.uFar, uZ: G.uZ, uLine: G.uLine, uAspect: G.uAspect, uInk: G.uInk, uFog: G.uFog },
  vertexShader: `${HEAD} attribute vec3 soft; uniform float uLine, uAspect;
    void main(){ vec3 transformed = position; ${PLACE}
      vec3 n = soft;
      #ifdef USE_INSTANCING
        n = mat3(instanceMatrix) * n;
      #endif
      n = normalize((viewMatrix * modelMatrix * vec4(n, 0.)).xyz);
      vec2 d = n.xy; float l = length(d); d = l > .001 ? d / l : vec2(0.);
      gl_Position.xy += d * vec2(1. / uAspect, 1.) * uLine * gl_Position.w * (1. - .75 * vFar) * min(1., 16. / gl_Position.w + .35); }`,
  fragmentShader: `uniform vec3 uInk, uFog; varying float vFar; void main(){ gl_FragColor = vec4(mix(uInk, uFog, vFar * .95), 1.);\n#include <colorspace_fragment>\n}`,
}));

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
/** Cut big triangles until no edge is longer than most, so that a painted pattern shows. */
function finer(g, most) {
  let P = Array.from(g.attributes.position.array), N = Array.from(g.attributes.normal.array);
  for (let round = 0; round < 6; round++) {
    const p2 = [], n2 = []; let cut = false;
    for (let i = 0; i < P.length; i += 9) {
      const v = [0, 3, 6].map((k) => [P[i + k], P[i + k + 1], P[i + k + 2], N[i + k], N[i + k + 1], N[i + k + 2]]), len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), e = [len(v[0], v[1]), len(v[1], v[2]), len(v[2], v[0])], k = e.indexOf(Math.max(...e));
      const put = (...t) => t.forEach((q) => { p2.push(q[0], q[1], q[2]); n2.push(q[3], q[4], q[5]); });
      if (e[k] <= most) { put(...v); continue; } cut = true; const a = v[k], b = v[(k + 1) % 3], c = v[(k + 2) % 3], m = a.map((x, j) => (x + b[j]) / 2); put(a, m, c); put(m, b, c);
    }
    P = p2; N = n2; if (!cut) break;
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return o;
}
/** One painted shape: geometry, colour (or a function of the place on it), then where it goes. */
export function part(geo, color, { at = [0, 0, 0], rot = [0, 0, 0], size = 1, fn, fine } = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone(); if (fine && fn) g = finer(g, fine);
  const p = g.attributes.position, n = p.count, col = new Float32Array(n * 3), c = new THREE.Color(color);
  for (let i = 0; i < n; i += 3) {
    if (fn) { const m = (k) => (p.array[i * 3 + k] + p.array[i * 3 + 3 + k] + p.array[i * 3 + 6 + k]) / 3; c.set(fn(m(0), m(1), m(2), i) || color); }
    for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (Array.isArray(size)) S.set(...size); else S.setScalar(size);
  g.applyMatrix4(M.compose(V.set(...at), Q.setFromEuler(EU.set(...rot)), S));
  return g;
}
export function bake(parts) {
  const total = parts.reduce((s, g) => s + g.attributes.position.count, 0), out = new THREE.BufferGeometry();
  const soft = new Float32Array(total * 3);
  let at = 0;
  for (const g of parts) {
    // corners that share a place share an outline direction, so the brush line has no gaps
    const p = g.attributes.position, n = g.attributes.normal, sum = new Map(), key = (i) => `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`;
    for (let i = 0; i < p.count; i++) { const k = key(i), s = sum.get(k) || [0, 0, 0, new Set()]; const t = `${n.getX(i).toFixed(2)},${n.getY(i).toFixed(2)},${n.getZ(i).toFixed(2)}`; if (!s[3].has(t)) { s[3].add(t); s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i); } sum.set(k, s); }
    for (let i = 0; i < p.count; i++) { const s = sum.get(key(i)); soft.set([s[0], s[1], s[2]], at + i * 3); }
    at += p.count * 3;
  }
  for (const name of ['position', 'normal', 'color']) {
    const a = new Float32Array(total * 3); let o = 0;
    for (const g of parts) { a.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(a, 3));
  }
  out.setAttribute('soft', new THREE.BufferAttribute(soft, 3));
  return out;
}
/** A painted mesh with its outline. */
export function mesh(parts, { shade = true, ink = true, mat } = {}) {
  const g = Array.isArray(parts) ? bake(parts) : parts, m = new THREE.Mesh(g, mat || paint());
  m.castShadow = shade;
  if (ink) { const l = new THREE.Mesh(g, line()); m.add(l); }
  return m;
}
/** Many copies of one shape, outline included. */
export function crowd(geo, n, { shade = false, ink = true, mat } = {}) {
  const m = new THREE.InstancedMesh(geo, mat || paint(), n); m.frustumCulled = false; m.castShadow = shade;
  const root = new THREE.Group(); root.add(m);
  if (ink) { const l = new THREE.InstancedMesh(geo, line(), n); l.instanceMatrix = m.instanceMatrix; l.frustumCulled = false; root.add(l); }
  const off = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < n; i++) m.setMatrixAt(i, off);
  root.userData.set = (i, matrix) => { m.setMatrixAt(i, matrix); m.instanceMatrix.needsUpdate = true; };
  return root;
}

export const ball = (r = 1, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);
export const tube = (r1, r2, h, s = 14, open = false) => new THREE.CylinderGeometry(r1, r2, h, s, 1, open);
export const pill = (r, l, s = 10) => new THREE.CapsuleGeometry(r, l, 3, s);
export const cone = (r, h, s = 12) => new THREE.ConeGeometry(r, h, s);
export const ring = (r, t, s = 20, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 6, s, arc);
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const lathe = (pts, s = 16) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), s);
/** A box with soft corners. */
export function soft(w, h, d, r = 0.08) {
  const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), k = new THREE.Vector3(), C = THREE.MathUtils.clamp;
  const snap = (x, half) => (Math.abs(x) > half * 0.7 ? Math.sign(x) * half : Math.sign(x) * (half - r));
  for (let i = 0; i < p.count; i++) {
    v.set(snap(p.getX(i), w / 2), snap(p.getY(i), h / 2), snap(p.getZ(i), d / 2));
    k.set(C(v.x, -w / 2 + r, w / 2 - r), C(v.y, -h / 2 + r, h / 2 - r), C(v.z, -d / 2 + r, d / 2 - r)); v.sub(k);
    if (v.lengthSq() > 1e-9) { v.normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r); }
    p.setXYZ(i, k.x + v.x, k.y + v.y, k.z + v.z);
  }
  return g;
}
/** A flat outline pushed out to a thickness. */
export function slab(points, depth) {
  const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }); g.translate(0, 0, -depth / 2); g.deleteAttribute('uv'); return g;
}
