// The mountain: one ledge that winds three times around a hill, with a wall up to the next loop.
// `u` is the angle walked so far. Everything that stands on the mountain asks this file where to go.
import * as THREE from 'three';
import { TAU, clamp, lerp, smooth, noise, col, painted } from './kit.js';
import { MOUNTAIN, REGIONS } from '../content.js';

const U = 3 * TAU, H = 17.5, R0 = 16.5, R1 = 3.3;
export const HALF = 1.15; // half the width of the ledge
export const TOP = H;

const R = u => (u < 0 ? R0 - u * 0.9 : R0 + (R1 - R0) * Math.pow(Math.min(1, u / U), 0.9));
const Y = u => { // climbs evenly, then levels out just before the top
  const x = clamp(u / U), k = 0.92, a = 1.04;
  if (x < k) return H * a * x;
  const t = (x - k) / (1 - k), rest = 1 - a * k; // ends flat enough to roll onto the summit
  return H * (a * k + a * (1 - k) * t + (rest - a * (1 - k)) * t * t);
};

// Steps are spread evenly over the length of the path.
const N = 600, table = [0], A = 0.32, Z = U - 0.25;
for (let i = 1; i <= N; i++) { const u = lerp(A, Z, (i - 0.5) / N); table.push(table[i - 1] + R(u) * (Z - A) / N); }
export const LENGTH = table[N];
export function stepsToU(steps) {
  const want = clamp(steps / MOUNTAIN) * LENGTH;
  let a = 0, b = N;
  while (b - a > 1) { const m = (a + b) >> 1; table[m] <= want ? a = m : b = m; }
  return lerp(A, Z, (a + (want - table[a]) / (table[b] - table[a])) / N);
}
export function uToSteps(u) {
  const x = clamp((u - A) / (Z - A)) * N, i = Math.min(N - 1, Math.floor(x));
  return lerp(table[i], table[i + 1], x - i) / LENGTH * MOUNTAIN;
}

const wobble = u => 0.16 * Math.sin(u * 5.1) + 0.1 * Math.sin(u * 11.7);
const edge = (u, side) => R(u) + side * HALF + (u > U ? 0 : 0.14 * noise(u * 6, side * 9));

// A point on the ledge. `off` runs from -1 (wall) to 1 (drop).
export function onPath(u, off = 0, out = new THREE.Vector3()) {
  const r = R(u) + off * HALF;
  return out.set(Math.cos(u) * r, Y(u) + 0.03 + 0.03 * noise(u * 9, off * 3), Math.sin(u) * r);
}
// Which way the path runs, as an angle for rotation.y (a model that faces +z walks along the path).
export function heading(u) {
  const a = onPath(u - 0.01), b = onPath(u + 0.01);
  return Math.atan2(b.x - a.x, b.z - a.z);
}
export const slope = u => (Y(u + 0.02) - Y(u - 0.02)) / (0.04 * R(u));

// Where the wall ends: the drop of the loop above, or the flat top for the last loop.
function wallTop(u) {
  const w = u + TAU;
  if (w <= U) { const lip = smooth(0, 0.5, U - w); return [edge(w, 1) + 0.12, Y(w) + 0.05 - 0.25 * lip]; }
  return [lerp(R(U) + HALF + 0.12, R(U) - HALF, smooth(0, TAU, w - U)), H + 0.05];
}
const terraced = steps => smooth(1240, 1400, steps) * (1 - smooth(2320, 2460, steps));
export function onWall(u, s, out = new THREE.Vector3()) {
  const r0 = edge(u, -1), y0 = Y(u) + 0.04, [r1, y1] = wallTop(u), h = y1 - y0;
  const t = u > 0 ? terraced(uToSteps(u)) : 0;
  const n = 5, k = Math.min(n - 1, Math.floor(s * n)), f = s * n - k;
  const ys = lerp(s, (k + smooth(0.52, 0.98, f)) / n, t), rs = lerp(Math.pow(s, 1.25), (k + smooth(0, 0.6, f)) / n, t);
  const bump = Math.sin(Math.PI * clamp(s)) * Math.min(1, h * 0.5) * (1 - t * 0.85);
  const r = lerp(r0, r1, rs) + bump * (0.75 * noise(u * 3.6, (y0 + s * h) * 0.9, 3) + 0.34 * noise(u * 10, (y0 + s * h) * 2.1, 8) + 0.1 * noise(u * 26, (y0 + s * h) * 4.5, 2));
  return out.set(Math.cos(u) * r, y0 + ys * h, Math.sin(u) * r);
}
export const wallHeight = u => wallTop(u)[1] - Y(u);

const LOOK = {
  moss: { path: '#e2cf95', grass: '#86b05c', wall: '#648a4a', low: '#48704a' },
  caps: { path: '#e6bfa0', grass: '#c2805f', wall: '#9a5470', low: '#6d3c62' },
  terrace: { path: '#ecd9a0', grass: '#a8bf5e', wall: '#b98a58', low: '#8a6040' },
  bamboo: { path: '#d5d8a4', grass: '#3fa27a', wall: '#24725f', low: '#17504c' },
  cloud: { path: '#efe0f2', grass: '#b3bdf0', wall: '#938ad3', low: '#6a62ad' },
  crater: { path: '#f3c9a2', grass: '#ee7d3b', wall: '#a3525a', low: '#6d3a4e' },
};
for (const l of Object.values(LOOK)) for (const k in l) l[k] = col(l[k]);
const mix = new THREE.Color();
function tint(steps, key, out) {
  let i = 0; REGIONS.forEach((r, k) => { if (steps >= r.at) i = k; });
  out.copy(LOOK[REGIONS[i].id][key]);
  const next = REGIONS[i + 1], prev = REGIONS[i - 1];
  if (next && next.at - steps < 45) out.lerp(LOOK[next.id][key], 0.5 * smooth(45, 0, next.at - steps));
  if (prev && steps - REGIONS[i].at < 45) out.lerp(LOOK[prev.id][key], 0.5 * smooth(45, 0, steps - REGIONS[i].at));
  return out;
}
export const regionColor = (steps, key) => '#' + tint(steps, key, new THREE.Color()).getHexString();

export function makeMountain() {
  const WALL = 26, ledge = [[1.1, -0.22], [1, -0.04], [0.8, 0], [0.55, 0.01], [0.3, 0], [0, 0], [-0.3, 0], [-0.55, 0.01], [-0.8, 0.03], [-1, 0.06]];
  const COLS = ledge.length + WALL + 5, ROWS = 720;
  const pos = [], rgb = [], idx = [], p = new THREE.Vector3(), c = new THREE.Color(), d = new THREE.Color(), end = onPath(U), water = col('#9adfe0');
  for (let i = 0; i <= ROWS; i++) {
    const u = lerp(-TAU, U, i / ROWS), steps = uToSteps(u), above = uToSteps(Math.min(U, u + TAU));
    const cos = Math.cos(u), sin = Math.sin(u);
    ledge.forEach(([off, dy]) => {
      const r = Math.abs(off) >= 1 ? edge(u, Math.sign(off)) + (Math.abs(off) - 1) * 1.2 * Math.sign(off) : R(u) + off * HALF;
      const y = Y(u) + dy + 0.03 * noise(u * 9, off * 3);
      pos.push(cos * r, y, sin * r);
      const worn = u < 0.15 ? 0 : smooth(0.78, 0.42, Math.abs(off - wobble(u)) + 0.18 * noise(u * 26, off * 4));
      tint(steps, 'grass', c).lerp(tint(steps, 'path', d), worn);
      if (off > 1) c.lerp(tint(steps, 'wall', d), 0.6);
      c.offsetHSL(0, 0, 0.035 * noise(u * 40, off * 7));
      rgb.push(c.r, c.g, c.b);
    });
    for (let k = 1; k <= WALL; k++) {
      const s = k / WALL;
      onWall(u, s, p); pos.push(p.x, p.y, p.z);
      tint(steps, 'low', c).lerp(tint(steps, 'wall', d), smooth(0, 0.45, s)).lerp(tint(above, 'wall', d), smooth(0.4, 0.9, s));
      const t = terraced(steps), f = (s * 5) % 1;
      if (t > 0) { c.lerp(tint(steps, 'grass', d), t * (f < 0.5 && s < 0.97 ? 0.9 : 0.1)); if (f > 0.12 && f < 0.42 && s < 0.97) c.lerp(water, 0.8 * t); }
      c.lerp(tint(above, 'grass', d), smooth(0.86, 0.97, s + 0.09 * noise(u * 14, s)));
      c.lerp(tint(steps, 'grass', d), 0.75 * smooth(0.1, 0, s + 0.05 * noise(u * 14, 4)));
      c.offsetHSL(0, 0, 0.05 * noise(u * 9, p.y * 2.2) + 0.03 * noise(u * 34, p.y * 6));
      rgb.push(c.r, c.g, c.b);
    }
    // The flat top, with a shallow bowl in the middle. Only the last loop needs it.
    const [rt, yt] = wallTop(u), last = u + TAU > U;
    for (let k = 1; k <= 5; k++) {
      const s = k / 5, r = last ? [lerp(rt, 1.8, 0.5), 1.8, 1.45, 1.1, 0][k - 1] : rt, y = last ? yt - 0.03 - 0.55 * smooth(1.75, 1.1, r) : yt;
      pos.push(cos * r, y, sin * r);
      tint(MOUNTAIN, 'grass', c).lerp(tint(MOUNTAIN, 'path', d), Math.max(smooth(2.1, 1.5, r), smooth(1.9, 0.9, Math.hypot(cos * r - end.x, sin * r - end.z))));
      rgb.push(c.r, c.g, c.b);
    }
    if (i < ROWS) for (let k = 0; k < COLS - 1; k++) { const a = i * COLS + k, b = a + COLS; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  g.setIndex(idx); g.computeVertexNormals();
  // Cut into slices that share the same points, so the far side can be skipped.
  const skin = painted(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), slices = [], CUT = 24, per = idx.length / CUT;
  for (let i = 0; i < CUT; i++) {
    const part = new THREE.BufferGeometry(), some = idx.slice(i * per, (i + 1) * per), box = new THREE.Box3();
    for (const k in g.attributes) part.setAttribute(k, g.attributes[k]);
    for (const v of some) box.expandByPoint(p.fromArray(pos, v * 3));
    part.setIndex(some); part.boundingBox = box; part.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(part, skin); m.castShadow = m.receiveShadow = true; slices.push(m);
  }

  // The meadow it stands in, rolling off into the clouds.
  const m = new THREE.PlaneGeometry(1, 1, 90, 44), P = m.attributes.position, mc = [];
  for (let i = 0; i < P.count; i++) {
    const a = (P.getX(i) + 0.5) * TAU, r = 14 + Math.pow(P.getY(i) + 0.5, 1.5) * 34;
    const hill = smooth(22, 34, r) * (1.6 * noise(Math.cos(a) * r * 0.12 + 5, Math.sin(a) * r * 0.12 + 5) + 0.3) - smooth(32, 48, r) * 9;
    P.setXYZ(i, Math.cos(a) * r, -0.05 + hill, Math.sin(a) * r);
    c.copy(LOOK.moss.grass).lerp(LOOK.moss.wall, 0.35 + 0.35 * noise(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3));
    mc.push(c.r, c.g, c.b);
  }
  m.setAttribute('color', new THREE.Float32BufferAttribute(mc, 3)); m.computeVertexNormals();
  const meadow = new THREE.Mesh(m, painted(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 0.6));
  meadow.receiveShadow = true;

  const pool = new THREE.Mesh(new THREE.CircleGeometry(1.5, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#59c3d8', roughness: 0.12, metalness: 0.1, emissive: '#0f5d78', emissiveIntensity: 0.4 }));
  pool.position.y = H - 0.22;

  const group = new THREE.Group(); group.add(...slices, meadow, pool);
  return group;
}

// The shining trail behind the snail, from the first step to where it stands.
export function makeTrail() {
  const SEG = 1500, pos = [], len = [], idx = [], p = new THREE.Vector3();
  for (let i = 0; i <= SEG; i++) {
    const u = stepsToU(i / SEG * MOUNTAIN);
    for (const side of [-1, 1]) {
      onPath(u, trailOff(u) + side * (0.13 + 0.025 * noise(i * 0.4, side * 5)), p);
      pos.push(p.x, p.y + 0.005, p.z); len.push(i / SEG * LENGTH, side);
    }
    if (i < SEG) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('walk', new THREE.Float32BufferAttribute(len, 2)); g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { time: { value: 0 }, end: { value: 0 }, light: { value: 1 }, a: { value: col('#e9f4ff') }, b: { value: col('#a8c9e8') }, rainbow: { value: 0 } }]),
    vertexShader: `attribute vec2 walk; varying vec2 w; varying vec3 view; 
      #include <fog_pars_vertex>
      void main(){ w=walk; vec4 mvPosition=modelViewMatrix*vec4(position,1.); view=mvPosition.xyz; gl_Position=projectionMatrix*mvPosition; 
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform float time,end,light,rainbow; uniform vec3 a,b; varying vec2 w; varying vec3 view;
      #include <fog_pars_fragment>
      vec3 hue(float h){ return .62+.38*cos(6.2832*(h+vec3(0.,.33,.67))); }
      float h2(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
      void main(){ if(w.x>end) discard;
        float sheen=.5+.5*sin(w.x*3.1+w.y*1.3+length(view)*.9);
        vec3 c=mix(b,a,sheen); c=mix(c,hue(w.x*.16+w.y*.05),rainbow);
        vec2 cell=floor(vec2(w.x*9.,(w.y+1.)*2.5)); float tw=h2(cell); float on=step(.86,tw)*pow(.5+.5*sin(time*2.2+tw*60.),6.);
        vec2 q=fract(vec2(w.x*9.,(w.y+1.)*2.5))-.5; c=c*light+on*smoothstep(.45,.05,length(q))*vec3(1.);
        float head=smoothstep(end,end-1.2,w.x);
        gl_FragColor=vec4(c+(1.-head)*.12,(.86-.22*abs(w.y))*smoothstep(1.02,.86,abs(w.y)));
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 2;
  return mesh;
}
// The snail does not walk in a perfect line, and its trail follows the same drift.
export const trailOff = u => 0.18 * Math.sin(u * 7.3) + 0.08 * Math.sin(u * 17.1);
