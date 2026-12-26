// Small helpers shared by everything that is drawn.
import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));

export function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y, z = 0) { // -1 to 1
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), f = t => t * t * (3 - 2 * t);
  const u = f(x - xi), v = f(y - yi), w = f(z - zi);
  const c = (i, j, k) => hash(xi + i, yi + j, zi + k);
  const l = k => lerp(lerp(c(0, 0, k), c(1, 0, k), u), lerp(c(0, 1, k), c(1, 1, k), u), v);
  return lerp(l(0), l(1), w) * 2 - 1;
}

export const col = c => new THREE.Color(c);

// One mesh from many simple shapes: [geometry, colour, position, scale, rotation]. A shape may
// also carry a function (x, y, z) => colour in place of a flat colour.
export function build(parts) {
  const pos = [], nor = [], rgb = [], idx = [];
  const m = new THREE.Matrix4(), n = new THREE.Matrix3(), v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  for (const [geo, color, p = [0, 0, 0], s = 1, r = [0, 0, 0]] of parts) {
    const sc = typeof s === 'number' ? [s, s, s] : s;
    m.compose(new THREE.Vector3(...p), q.setFromEuler(e.set(...r)), new THREE.Vector3(...sc));
    n.getNormalMatrix(m);
    const P = geo.attributes.position, N = geo.attributes.normal, base = pos.length / 3;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i);
      if (typeof color === 'function') c.set(color(v.x, v.y, v.z)); else c.set(color);
      v.applyMatrix4(m); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(n).normalize(); nor.push(v.x, v.y, v.z);
      rgb.push(c.r, c.g, c.b);
    }
    if (geo.index) for (const i of geo.index.array) idx.push(base + i);
    else for (let i = 0; i < P.count; i++) idx.push(base + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  g.setIndex(idx);
  return g;
}

// Shapes the props are made from.
export const ball = (w = 14, h = 10) => new THREE.SphereGeometry(1, w, h);
export const stick = (top = 1, bottom = 1, n = 7) => new THREE.CylinderGeometry(top, bottom, 1, n).translate(0, 0.5, 0);
export const cone = (n = 9) => new THREE.ConeGeometry(1, 1, n).translate(0, 0.5, 0);
export const lathe = (pts, n = 14) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n);
export function rock(seed, detail = 1) {
  const g = new THREE.IcosahedronGeometry(1, detail), P = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i);
    v.multiplyScalar(1 + 0.22 * noise(v.x * 1.6 + seed, v.y * 1.6, v.z * 1.6));
    P.setXYZ(i, v.x, v.y * 0.72, v.z);
  }
  g.computeVertexNormals();
  return g;
}
// Hand-painted look: dabs of lighter and darker colour, worked out from the position in the world.
export function painted(m, size = 1, strength = 1) {
  const before = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    before?.call(m, s, r);
    s.vertexShader = 'varying vec3 dabP;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n dabP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = `varying vec3 dabP;
      float dh(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float dn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(dh(i),dh(i+vec3(1,0,0)),f.x),mix(dh(i+vec3(0,1,0)),dh(i+vec3(1,1,0)),f.x),f.y),mix(mix(dh(i+vec3(0,0,1)),dh(i+vec3(1,0,1)),f.x),mix(dh(i+vec3(0,1,1)),dh(i+vec3(1,1,1)),f.x),f.y),f.z); }
      ` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 q=dabP*${size.toFixed(2)}; float far=smoothstep(60.,14.,length(vViewPosition));
        float a=dn(q*vec3(2.2,3.4,2.2)+dn(q*5.)*1.4), b=dn(q*vec3(9.,5.,9.)+3.), c=dn(q*vec3(30.,17.,30.));
        float d=(smoothstep(.55,.62,a)-smoothstep(.45,.38,a))*.07+((smoothstep(.6,.68,b)-smoothstep(.4,.32,b))*.055+(c-.5)*.09)*far;
        diffuseColor.rgb*=1.+d*${(strength * 1.5).toFixed(2)}; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.09,1.03,.88),smoothstep(.55,.62,a)*.5); }`);
  };
  m.customProgramCacheKey = () => `painted${size}/${strength}`;
  return m;
}
// A leaf that bends over: grows up from the ground, tip leans towards +z.
export function blade(width = 0.08, bend = 0.5, n = 5) {
  const pos = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, w = width * Math.sin(Math.PI * Math.min(1, 0.18 + t * 0.82)) , y = Math.sin(t * bend * 1.6) / (bend * 1.6), z = (1 - Math.cos(t * bend * 1.6)) / (bend * 1.6);
    pos.push(-w, y, z, 0, y - w * 0.35, z + w * 0.2, w, y, z);
    if (i < n) { const a = i * 3; for (const k of [0, 1]) idx.push(a + k, a + k + 1, a + k + 3, a + k + 1, a + k + 4, a + k + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  // Leaves are lit from above on both faces, which keeps them soft.
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: pos.length }, (_, i) => [0, 0.92, 0.38][i % 3]), 3));
  return g;
}
