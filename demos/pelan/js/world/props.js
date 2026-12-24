// Plants, stones, the creatures at the stops and the gates. Everything is built from simple shapes.
import * as THREE from 'three';
import { TAU, lerp, clamp, noise, seeded, build, ball, stick, cone, lathe, blade, rock } from './kit.js';
import { onPath, onWall, wallHeight, heading, stepsToU, uToSteps, LENGTH, HALF, TOP } from './mountain.js';
import { MOUNTAIN, REGIONS, STOPS } from '../content.js';

const PI = Math.PI;
function tuft(n, colors, h = 0.32, w = 0.03, seed = 1, spread = 0.09, bend = 0.7) {
  const r = seeded(seed), parts = [];
  for (let i = 0; i < n; i++) { const a = r() * TAU, d = r() * spread, s = h * (0.6 + r() * 0.6); parts.push([blade(w / h, bend, 4), (x, y) => (y > 0.6 ? colors[1] : colors[0]), [Math.cos(a) * d, 0, Math.sin(a) * d], s, [0, r() * TAU, 0]]); }
  return build(parts);
}
function fern(colors, n = 7, size = 0.5) {
  const parts = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + (i % 2) * 0.2, s = size * (0.85 + (i % 3) * 0.13);
    for (let k = 1; k < 8; k++) { // leaflets along a bent stem
      const t = k / 8, y = Math.sin(t * 1.5) * 0.62 * s, z = (1 - Math.cos(t * 1.7)) * 0.75 * s, w = Math.sin(PI * (0.15 + t * 0.85)) * 0.3 * s;
      for (const side of [-1, 1]) parts.push([blade(0.22, 0.4, 1), colors[k % 2], [Math.cos(a) * side * 0.004 + Math.sin(a) * z, y, Math.cos(a) * z], w, [1.25 - t * 0.5, a + side * 1.25, 0]]);
    }
  }
  return build(parts);
}
// Pelan's own fungi: ringed caps like cut wood, frilled at the rim.
function mushroom(rings, stem = '#fff3dc', tall = 1, flat = 1) {
  const cap = lathe([[0.45, tall - 0.08], [0.47, tall - 0.02], [0.44, tall + 0.09 * flat], [0.36, tall + 0.19 * flat], [0.24, tall + 0.26 * flat], [0.12, tall + 0.3 * flat], [0, tall + 0.31 * flat]], 16), P = cap.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), d = Math.hypot(x, z), a = Math.atan2(z, x), rim = clamp((d - 0.3) / 0.17); P.setXYZ(i, x * (1 + 0.05 * rim * Math.sin(a * 7)), P.getY(i) + 0.035 * rim * Math.sin(a * 7), z * (1 + 0.05 * rim * Math.sin(a * 7))); }
  cap.computeVertexNormals();
  return build([[lathe([[0.15, 0], [0.12, 0.05], [0.075, tall * 0.5], [0.1, tall]], 8), stem], [lathe([[0.08, tall + 0.03], [0.3, tall - 0.01], [0.455, tall - 0.08]], 16), '#ffd9b8'],
    [cap, (x, y, z) => rings[Math.min(rings.length - 1, Math.round(Math.hypot(x, z) / 0.47 * (rings.length - 1)))]]]);
}
function flower(petal, heart, tall = 0.3, n = 5) {
  const parts = [[stick(1, 1, 5), '#4d8f35', [0, 0, 0], [0.012, tall, 0.012]], [ball(6, 4), heart, [0, tall + 0.01, 0], [0.035, 0.028, 0.035]], [blade(0.2, 0.6, 3), '#5ea63e', [0, 0.02, 0], tall * 0.7, [0.5, 1, 0]]];
  for (let i = 0; i < n; i++) { const a = i / n * TAU; parts.push([ball(5, 3), petal, [Math.cos(a) * 0.055, tall, Math.sin(a) * 0.055], [0.042, 0.014, 0.03], [0, -a, 0.25]]); }
  return build(parts);
}
function bamboo(n, tall, seed) {
  const r = seeded(seed), parts = [], tube = (a, b) => new THREE.CylinderGeometry(a, b, 1, 6, 1, true).translate(0, 0.5, 0);
  for (let i = 0; i < n; i++) {
    const x = (r() - 0.5) * 0.7, z = (r() - 0.5) * 0.4, h = tall * (0.75 + r() * 0.4), tx = (r() - 0.5) * 0.12, tz = (r() - 0.5) * 0.12, w = 0.05 + r() * 0.025, seg = 9;
    for (let k = 0; k < seg; k++) {
      const y = k / seg * h, px = x + tx * y, pz = z + tz * y;
      parts.push([tube(0.94, 1), k % 2 ? '#a8d158' : '#8cc152', [px, y, pz], [w, h / seg * 0.97, w]], [tube(1, 1), '#e9f0a6', [px, y + h / seg * 0.95, pz], [w * 1.13, h / seg * 0.06, w * 1.13]]);
      if (k > 3) for (let j = 0; j < 3; j++) parts.push([blade(0.11, 0.7, 2), j % 2 ? '#3fae7b' : '#74c365', [px, y + h / seg, pz], 0.4 + r() * 0.25, [0.9 + r() * 0.8, r() * TAU, 0]]);
    }
  }
  return build(parts);
}
function rice(seed) {
  const r = seeded(seed), parts = [];
  for (let i = 0; i < 9; i++) parts.push([blade(0.07, 0.9, 4), (x, y) => (y > 0.7 ? '#f2d45c' : '#a5cc3e'), [(r() - 0.5) * 0.14, 0, (r() - 0.5) * 0.14], 0.34 + r() * 0.12, [0, r() * TAU, 0]]);
  return build(parts);
}
const cloud = () => build([[ball(9, 6), '#ffffff', [0, 0.1, 0], [0.62, 0.42, 0.46]], [ball(7, 5), '#ffffff', [0.52, 0, 0.05], [0.42, 0.3, 0.36]], [ball(7, 5), '#ffffff', [-0.55, -0.02, 0], [0.45, 0.31, 0.36]], [ball(7, 5), '#ffffff', [0.12, 0.3, -0.04], [0.36, 0.3, 0.32]], [ball(6, 4), '#ffffff', [-0.9, -0.08, 0.04], [0.24, 0.17, 0.2]], [ball(6, 4), '#ffffff', [0.9, -0.08, 0], [0.25, 0.18, 0.2]]]);
function crystal(a, b) {
  const r = seeded(5), parts = [], g = new THREE.CylinderGeometry(0.55, 1, 1, 6).translate(0, 0.5, 0).toNonIndexed(); g.computeVertexNormals();
  const tip = new THREE.ConeGeometry(0.55, 0.5, 6).translate(0, 0.25, 0).toNonIndexed(); tip.computeVertexNormals();
  for (let i = 0; i < 5; i++) { const t = [(r() - 0.5) * 0.9, r() * TAU, (r() - 0.5) * 0.9], h = 0.25 + r() * 0.4, w = 0.05 + r() * 0.05, up = new THREE.Vector3(0, h, 0).applyEuler(new THREE.Euler(...t)); parts.push([g, i % 2 ? a : b, [0, 0, 0], [w, h, w], t], [tip, '#ffffff', up.toArray(), [w, w * 2.4, w], t]); }
  return build(parts);
}

// ---- the creatures ----
const eye = (x, y, z, s = 0.05) => [[ball(12, 10), '#fffdf7', [x, y, z], s], [ball(10, 8), '#1c1430', [x, y, z + s * 0.5], s * 0.68], [ball(6, 5), '#ffffff', [x + s * 0.25, y + s * 0.35, z + s * 1.08], s * 0.2]];
export const CREATURES = {
  gembol: () => build([[ball(18, 14), '#3b2a6b', [0, 0.2, 0], [0.22, 0.17, 0.27]], [ball(14, 10), '#5a45a0', [0, 0.27, -0.03], [0.17, 0.12, 0.21]], [ball(14, 10), '#2a1d50', [0, 0.18, 0.26], [0.14, 0.12, 0.12]], ...eye(-0.07, 0.24, 0.34), ...eye(0.07, 0.24, 0.34), [cone(6), '#2a1d50', [0, 0.25, 0.36], [0.03, 0.13, 0.03], [0.5, 0, 0]],
    ...[-1, 1].flatMap(s => [-0.12, 0.04, 0.18].map(z => [stick(1, 0.7, 5), '#2a1d50', [s * 0.32, 0, z], [0.02, 0.2, 0.02], [0, 0, s * 0.42]])), [rock(3, 2), '#b98548', [-0.62, 0.27, 0.22], [0.32, 0.38, 0.32]], [rock(8, 1), '#d6a563', [-0.7, 0.45, 0.36], 0.09]]),
  lampu: () => build([[ball(14, 10), '#f6e3c1', [0, 0.55, 0], [0.1, 0.1, 0.2], [-0.5, 0, 0]], [ball(14, 10), '#fff6e3', [0, 0.68, 0.14], 0.11], ...eye(-0.055, 0.7, 0.22, 0.048), ...eye(0.055, 0.7, 0.22, 0.048), ...[-1, 1].flatMap(s => [[ball(16, 10), '#ffb35c', [s * 0.26, 0.68, -0.04], [0.25, 0.19, 0.02], [0.1, s * 0.4, s * 0.35]], [ball(12, 8), '#e85d75', [s * 0.3, 0.7, -0.02], [0.09, 0.08, 0.025], [0.1, s * 0.4, s * 0.35]], [ball(14, 8), '#ffd48a', [s * 0.19, 0.47, -0.05], [0.16, 0.14, 0.02], [0.1, s * 0.4, 0]], [blade(0.2, 0.9, 5), '#c98a4b', [s * 0.04, 0.76, 0.16], 0.22, [0.2, s * 0.8, 0]]])]),
  kodok: () => build([[ball(18, 14), '#58b947', [0, 0.2, 0], [0.26, 0.2, 0.26]], [ball(14, 10), '#e9f5b8', [0, 0.16, 0.08], [0.2, 0.15, 0.2]], [ball(16, 12), '#6bcb55', [0, 0.36, 0.1], [0.23, 0.13, 0.19]], ...eye(-0.12, 0.48, 0.14, 0.075), ...eye(0.12, 0.48, 0.14, 0.075), [new THREE.TorusGeometry(0.11, 0.009, 6, 14, PI), '#22602a', [0, 0.36, 0.275], 1, [0.1, 0, PI]], ...[-1, 1].flatMap(s => [[ball(12, 8), '#4aa53b', [s * 0.25, 0.1, -0.04], [0.1, 0.1, 0.2]], [ball(10, 6), '#6bcb55', [s * 0.24, 0.025, 0.2], [0.09, 0.025, 0.1]], [ball(10, 8), '#ff9aa0', [s * 0.17, 0.35, 0.23], [0.035, 0.022, 0.02]]])]),
  jangkrik: () => build([[ball(14, 10), '#c98b3a', [0, 0.24, -0.05], [0.11, 0.11, 0.28], [-0.15, 0, 0]], [ball(12, 8), '#e6b45c', [0, 0.31, -0.1], [0.09, 0.06, 0.27], [-0.15, 0, 0]], [ball(14, 10), '#dba14a', [0, 0.33, 0.25], 0.13], ...eye(-0.07, 0.38, 0.33, 0.055), ...eye(0.07, 0.38, 0.33, 0.055), ...[-1, 1].flatMap(s => [[stick(1, 0.6, 5), '#8f5a22', [s * 0.13, 0.17, -0.02], [0.028, 0.44, 0.028], [-0.75, 0, s * -0.2]], [stick(0.7, 0.5, 5), '#8f5a22', [s * 0.24, 0, -0.42], [0.018, 0.5, 0.018], [0.2, 0, s * 0.06]], [stick(1, 1, 4), '#8f5a22', [s * 0.05, 0.43, 0.27], [0.008, 0.5, 0.008], [0.8, 0, s * -0.4]], [stick(1, 0.6, 5), '#8f5a22', [s * 0.16, 0, 0.14], [0.014, 0.24, 0.014], [0, 0, s * 0.35]]]), [new THREE.TorusGeometry(0.045, 0.007, 6, 12, PI), '#4a2c10', [0, 0.3, 0.375], 1, [0, 0, PI]]]),
  awan: () => build([[ball(18, 14), '#ffffff', [0, 0.62, 0], [0.34, 0.27, 0.26]], [ball(14, 10), '#ffffff', [0.29, 0.55, 0], [0.22, 0.17, 0.2]], [ball(14, 10), '#ffffff', [-0.3, 0.54, 0], [0.23, 0.17, 0.2]], [ball(14, 10), '#ffffff', [0.08, 0.81, -0.02], [0.2, 0.17, 0.18]], ...eye(-0.09, 0.63, 0.23, 0.045), ...eye(0.09, 0.63, 0.23, 0.045), [new THREE.TorusGeometry(0.04, 0.008, 6, 12, PI), '#5a5488', [0, 0.57, 0.262], 1, [0, 0, PI]], ...[-1, 1].map(s => [ball(10, 8), '#ffb3c4', [s * 0.16, 0.57, 0.215], [0.04, 0.025, 0.02]])]),
  tua: () => build([[ball(20, 12), (x, y, z) => (noise(x * 3.5, y * 3.5, z * 3.5) > 0.05 ? '#7d6a35' : '#5d5a2c'), [0, 0.3, -0.05], [0.42, 0.33, 0.48]], [ball(20, 8), '#c9b27a', [0, 0.2, -0.05], [0.45, 0.09, 0.51]], [ball(14, 10), '#a5b36b', [0, 0.36, 0.5], [0.14, 0.13, 0.16]], [stick(1, 1.3, 8), '#95a35e', [0, 0.2, 0.34], [0.08, 0.2, 0.08], [0.6, 0, 0]], ...eye(-0.08, 0.41, 0.6, 0.042), ...eye(0.08, 0.41, 0.6, 0.042), ...[-1, 1].flatMap(s => [[ball(10, 8), '#95a35e', [s * 0.32, 0.08, 0.24], [0.1, 0.1, 0.13]], [ball(10, 8), '#95a35e', [s * 0.31, 0.08, -0.34], [0.1, 0.1, 0.12]], [ball(8, 6), '#e9e4cf', [s * 0.075, 0.462, 0.61], [0.04, 0.012, 0.02], [0, 0, s * -0.3]]]), [new THREE.TorusGeometry(0.05, 0.007, 6, 12, PI), '#4b5227', [0, 0.335, 0.655], 1, [0.1, 0, PI]]]),
};

const smoothRock = s => { const g = rock(s, 4), P = g.attributes.position, N = g.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).normalize(); N.setXYZ(i, v.x, v.y, v.z); } return g; };
function gate(a, b) { // one tall stone by the wall, an arm over the path, a low stone on the open side
  return build([[smoothRock(2), a, [-1.0, 0.55, 0], [0.3, 1.1, 0.3]], [smoothRock(4), b, [-0.35, 1.36, 0], [0.98, 0.3, 0.32]], [smoothRock(9), b, [-1.12, 0.05, 0.2], 0.24], [stick(1, 1, 6), '#5b3a28', [0.36, 1.08, 0], [0.012, 0.2, 0.012]], [stick(1, 1, 10), '#c4392b', [0.36, 1.1, 0], [0.055, 0.025, 0.055]], [stick(1, 1, 10), '#c4392b', [0.36, 0.875, 0], [0.055, 0.025, 0.055]]]);
  return build([[rock(2, 2), a, [-1.0, 0.45, 0], [0.24, 0.85, 0.24]], [rock(6, 2), a, [1.0, 0.45, 0], [0.24, 0.85, 0.24]], [rock(4, 2), b, [0, 1.3, 0], [1.3, 0.3, 0.3]], [rock(9, 1), a, [-1.12, 0.05, 0.16], 0.24], [rock(5, 1), b, [1.18, 0.05, -0.12], 0.22], [ball(10, 8), '#fff1b8', [0, 1.2, 0.2], [0.11, 0.11, 0.05]], [ball(10, 8), '#fff1b8', [0, 1.2, -0.2], [0.11, 0.11, 0.05]]]);
}
const post = () => build([[stick(0.85, 1, 7), '#8a5a35', [0, 0, 0], [0.035, 0.5, 0.035]], [new THREE.BoxGeometry(1, 1, 1), '#e9c58c', [0.05, 0.46, 0], [0.34, 0.16, 0.035], [0, 0, 0.06]], [ball(8, 6), '#e23d4f', [0, 0.53, 0], 0.045]]);

// Plants in the wind. The higher the vertex, the more it sways.
export function leafMaterial(time, glow = 0) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    s.uniforms.windTime = time;
    s.vertexShader = 'uniform float windTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position;
      #ifdef USE_INSTANCING
        float ph=instanceMatrix[3].x*1.3+instanceMatrix[3].z*1.7; float hh=max(0.,position.y);
        transformed.x+=hh*hh*.09*sin(windTime*1.6+ph)+hh*.018*sin(windTime*4.1+ph*2.); transformed.z+=hh*hh*.06*cos(windTime*1.3+ph);
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;'); // both faces of a leaf catch the same light
  };
  m.customProgramCacheKey = () => 'leaf';
  if (glow) m.emissive = new THREE.Color('#ffffff').multiplyScalar(glow);
  return m;
}

// What grows where: [prop, place, how many per unit of path, smallest, largest]
const PLANTING = {
  moss: [['grass', 'in', 3, 0.7, 1.4], ['grass', 'out', 2.2, 0.5, 0.95], ['grass', 'wall', 6, 0.8, 1.7], ['fern', 'in', 0.75, 0.8, 1.5], ['fern', 'wall', 1.5, 0.8, 2], ['daisy', 'wall', 1.2, 0.8, 1.4], ['daisy', 'in', 0.6, 0.8, 1.3], ['daisy', 'out', 0.7, 0.5, 0.9], ['stone', 'in', 0.5, 0.1, 0.28], ['stone', 'out', 0.3, 0.05, 0.12], ['redcap', 'in', 0.14, 0.3, 0.6]],
  caps: [['redcap', 'in', 0.75, 0.5, 1.5], ['redshelf', 'wall', 1.1, 0.5, 1.5], ['bluecap', 'in', 0.6, 0.5, 1.2], ['blueshelf', 'wall', 0.9, 0.5, 1.3], ['redcap', 'out', 0.5, 0.18, 0.4], ['bluecap', 'out', 0.5, 0.15, 0.35], ['grassred', 'in', 2, 0.6, 1.2], ['grassred', 'wall', 3, 0.7, 1.5], ['grassred', 'out', 1.8, 0.5, 0.9], ['stone', 'in', 0.4, 0.1, 0.25]],
  terrace: [['rice', 'step', 15, 0.8, 1.25], ['rice', 'in', 2.6, 0.7, 1.2], ['rice', 'out', 1.8, 0.5, 0.85], ['poppy', 'out', 0.6, 0.6, 1], ['poppy', 'in', 0.5, 0.7, 1.1], ['stone', 'out', 0.3, 0.05, 0.12]],
  bamboo: [['bamboo', 'in', 0.8, 0.7, 1.05], ['fernblue', 'in', 0.8, 0.6, 1.2], ['fernblue', 'wall', 1, 0.7, 1.5], ['grassblue', 'out', 2.4, 0.5, 1], ['grassblue', 'in', 2, 0.6, 1.2], ['stone', 'in', 0.4, 0.1, 0.25]],
  cloud: [['crystal', 'in', 0.6, 0.6, 1.3], ['crystal', 'wall', 0.6, 0.6, 1.6], ['puff', 'wall', 0.35, 0.35, 0.7], ['bell', 'in', 1.1, 0.7, 1.2], ['bell', 'wall', 1.6, 0.7, 1.3], ['bell', 'out', 1.1, 0.5, 0.85], ['stonelilac', 'in', 0.8, 0.1, 0.35], ['stonelilac', 'out', 0.5, 0.05, 0.12]],
  crater: [['emberplant', 'in', 1, 0.6, 1.2], ['emberplant', 'wall', 1.3, 0.6, 1.5], ['emberplant', 'out', 1, 0.4, 0.75], ['stonedark', 'in', 1.2, 0.12, 0.45], ['stonedark', 'out', 0.6, 0.05, 0.14], ['stonedark', 'wall', 0.7, 0.15, 0.4], ['poppy', 'in', 0.5, 0.7, 1]],
};

export function makeProps(time) {
  const leaf = leafMaterial(time), solid = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), white = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#8f93c9', emissiveIntensity: 0.35 });
  const kinds = { redshelf: [mushroom(['#ffe0a3', '#ff9f45', '#f0602f', '#ff9f45', '#b23a5a'], '#fff3dc', 0.16), solid], blueshelf: [mushroom(['#d9fff2', '#57cdbd', '#2c8fa6', '#57cdbd', '#3a4f9a'], '#efe9ff', 0.14, 0.75), solid],
    grass: [tuft(9, ['#5d9440', '#a9cc6a'], 0.36, 0.022), leaf], grassred: [tuft(6, ['#a3623f', '#eeb072'], 0.3, 0.03, 4), leaf], grassblue: [tuft(7, ['#1f7d6a', '#7fdcab'], 0.36, 0.028, 6), leaf],
    fern: [fern(['#4c8a45', '#78b05a'], 6), leaf], fernblue: [fern(['#23836c', '#3fae86']), leaf],
    daisy: [flower('#fffaf0', '#ffc531'), leaf], poppy: [flower('#ff5a4a', '#5a1f35', 0.34, 4), leaf], bell: [flower('#8f7bf0', '#fff2b0', 0.26, 6), leaf],
    redcap: [mushroom(['#ffe0a3', '#ff9f45', '#f0602f', '#ff9f45', '#b23a5a']), solid], bluecap: [mushroom(['#d9fff2', '#57cdbd', '#2c8fa6', '#57cdbd', '#3a4f9a'], '#efe9ff', 0.8, 0.75), solid],
    rice: [rice(3), leaf], bamboo: [bamboo(4, 2.5, 2), leaf], crystal: [crystal('#b7b2ff', '#8fd6ff'), solid], puff: [cloud(), white],
    stone: [build([[rock(1, 2), (x, y) => (y > 0.3 ? '#9fb76a' : '#9a9c92')]]), solid], stonelilac: [build([[rock(2, 2), '#8f88c2']]), solid], stonedark: [build([[rock(3, 2), (x, y) => (y > 0.42 ? '#ff9b54' : '#4a2a3a')]]), solid],
    emberplant: [tuft(8, ['#d2453c', '#ffc867'], 0.36, 0.03, 8, 0.07, 0.55), leaf],
  };
  const spots = Object.fromEntries(Object.keys(kinds).map(k => [k, []])), r = seeded(20), p = new THREE.Vector3(), q = new THREE.Vector3();
  const busy = STOPS.map(s => stepsToU(s.at)); // keep the ledge clear around a stop
  const o = new THREE.Object3D();
  REGIONS.forEach((reg, i) => {
    const end = REGIONS[i + 1]?.at ?? MOUNTAIN, len = (end - reg.at) / MOUNTAIN * LENGTH;
    for (const [kind, place, per, a, b] of PLANTING[reg.id]) for (let n = Math.round(len * per); n > 0; n--) {
      const u = stepsToU(lerp(reg.at, end, r())), s = lerp(a, b, r() * r()), near = Math.min(...busy.map(x => Math.abs(x - u))) * (3 + 13 * (1 - u / 19));
      o.rotation.set(0, r() * TAU, 0); o.scale.setScalar(s);
      if (place === 'in' || place === 'out') {
        if (near < 0.75 && (place === 'in' || s > 0.3)) continue;
        onPath(u, place === 'in' ? -(0.74 + r() * 0.24) : 0.72 + r() * 0.24, p);
        if (kind === 'bamboo') { onPath(u, -0.98, p); o.rotation.set(0, -u + PI / 2, 0); }
      } else {
        if (wallHeight(u) < 1.4) continue;
        const v = place === 'step' ? (Math.floor(r() * 5) + 0.18 + r() * 0.3) / 5 : 0.1 + r() * 0.78;
        onWall(u, v, p); onWall(u, Math.min(1, v + 0.03), q);
        const steep = (q.y - p.y) / (Math.hypot(q.x - p.x, q.z - p.z) + 1e-4);
        if (place === 'wall' && kind !== 'puff') { const lean = kind.includes('shelf') ? 0.35 : clamp(Math.atan(steep) * (kind.includes('cap') || kind === 'bamboo' ? 0.45 : 0.8), 0, 1.15); o.rotation.set(lean, PI / 2 - u, 0, 'YXZ'); }
        p.y -= 0.03;
      }
      o.position.copy(p); o.updateMatrix(); const M = o.matrix.clone(); M.part = Math.floor(u / 1.6); spots[kind].push(M);
    }
  });
  // The meadow around the foot of the mountain, and the flat top.
  for (let n = 0; n < 700; n++) { const a = r() * TAU, d = 18.6 + r() * 9, k = r(); o.position.set(Math.cos(a) * d, -0.05, Math.sin(a) * d); o.rotation.set(0, r() * TAU, 0); o.scale.setScalar(0.8 + r() * 1.3); o.updateMatrix(); spots[k < 0.62 ? 'grass' : k < 0.8 ? 'daisy' : k < 0.94 ? 'fern' : 'stone'].push(o.matrix.clone()); if (k >= 0.94) spots.stone.at(-1).scale(new THREE.Vector3(0.25, 0.25, 0.25)); }
  for (let n = 0; n < 26; n++) { const a = n / 26 * TAU + r() * 0.2; o.position.set(Math.cos(a) * 1.72, TOP - 0.02, Math.sin(a) * 1.72); o.rotation.set(0, r() * TAU, 0); o.scale.setScalar(0.5 + r() * 0.6); o.updateMatrix(); spots[n % 3 ? 'emberplant' : 'stonedark'].push(o.matrix.clone()); if (!(n % 3)) spots.stonedark.at(-1).scale(new THREE.Vector3(0.3, 0.3, 0.3)); }

  for (let i = 0; i < 6; i++) { const a = 18.85 + (i % 2) * 0.05, d = 2.15 + i * 0.36; if (i === 2 || i === 3) continue; o.position.set(Math.cos(a) * d, TOP, Math.sin(a) * d); o.rotation.set(0, i * 2, 0); o.scale.setScalar(0.12 + (i % 3) * 0.05); o.updateMatrix(); spots.stonedark.push(o.matrix.clone()); } // where the path meets the top

  const still = solid.clone(); const group = new THREE.Group(), tall = new Set(['redcap', 'bluecap', 'bamboo', 'crystal', 'fern', 'fernblue', 'stone', 'stonedark', 'stonelilac']);
  // One batch per stretch of path, so the far side of the mountain is skipped in close views.
  for (const [k, list] of Object.entries(spots)) {
    const parts = new Map(); for (const x of list) { const id = x.part ?? 'm' + Math.floor((Math.atan2(x.elements[14], x.elements[12]) / TAU + 0.5) * 5); (parts.get(id) ?? parts.set(id, []).get(id)).push(x); }
    for (const some of parts.values()) {
      const m = new THREE.InstancedMesh(kinds[k][0], kinds[k][1], some.length);
      some.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = tall.has(k); m.receiveShadow = true; m.computeBoundingSphere(); group.add(m);
    }
  }

  // Someone or something waits at every stop.
  const stops = {};
  const caps = { caps: ['#8d4660', '#ff9f45'], terrace: ['#a9793f', '#c3d84a'], bamboo: ['#24725f', '#a8d158'], cloud: ['#8f88c2', '#ffffff'], crater: ['#5b2c3d', '#ee7d3b'] };
  for (const s of STOPS) {
    const u = stepsToU(s.at), g = new THREE.Group(); let mesh;
    if (s.kind === 'friend') {
      mesh = new THREE.Mesh(CREATURES[s.id](), s.id === 'awan' ? white : still); onPath(u + 0.75 / Math.max(3, 16 - u * 0.65), -0.62, g.position);
      g.rotation.y = PI / 2 - (u + 0.75); g.scale.setScalar(s.id === 'tua' ? 1.15 : 1.05);
    } else if (s.kind === 'gate') {
      mesh = new THREE.Mesh(gate(...caps[s.id.slice(5)]), still); onPath(u, 0, g.position); g.rotation.y = heading(u);
      const lamp = new THREE.Mesh(ball(14, 10), new THREE.MeshBasicMaterial({ color: '#ffd98a' })); lamp.scale.set(0.11, 0.13, 0.11); lamp.position.set(0.36, 1, 0); g.add(lamp);
    } else if (s.kind === 'summit') {
      mesh = new THREE.Mesh(build([[stick(0.8, 1, 8), '#fff4e0', [0, 0, 0], [0.04, 1.7, 0.04]], [ball(10, 8), '#ffd23f', [0, 1.72, 0], 0.08], [(() => { const f = new THREE.PlaneGeometry(1, 1, 24, 1).translate(0.5, 0, 0), P = f.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i); P.setXYZ(i, x, P.getY(i) * (1 - 0.72 * x), 0.09 * Math.sin(x * 7) * x); } f.computeVertexNormals(); return f; })(), (x) => Math.floor(x * 6.99) % 2 ? '#ff5d8f' : '#2d4be0', [0.03, 1.43, 0], [0.95, 0.46, 1]]]), solid);
      g.position.set(Math.cos(u - 0.5) * 1.95, TOP - 0.05, Math.sin(u - 0.5) * 1.95); g.rotation.y = -(u + 0.6); g.scale.setScalar(0.78);
    } else { mesh = new THREE.Mesh(post(), still); onPath(u, -0.72, g.position); g.rotation.y = PI / 2 - (u + 0.6); }
    mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); group.add(g);
    stops[s.id] = { group: g, mesh, u, stop: s };
  }

  // Clouds: a sea of them below, a belt around the ridge, a few that wander.
  const puffs = new THREE.InstancedMesh(cloud(), white, 74), drift = [];
  for (let i = 0; i < 74; i++) {
    const belt = i < 12, sea = i >= 24, a = r() * TAU;
    drift.push({ a, r: belt ? 9.2 + r() * 3.2 : sea ? 31 + r() * 22 : 20 + r() * 16, y: belt ? 10.6 + r() * 3 : sea ? -3.4 + r() * 3.4 : 7 + r() * 16, s: belt ? 0.6 + r() * 0.6 : sea ? 3.2 + r() * 4 : 1.1 + r() * 1.9, v: (belt ? 0.012 : 0.004) * (0.6 + r()) });
  }
  const drifting = (t, cam) => { drift.forEach((c, i) => { const a = c.a + t * c.v, front = cam === undefined || i >= 24 ? 0 : Math.min(1, Math.max(0, (Math.cos(a - cam) - 0.45) * 3)); // clouds step aside in front of the mountain
    o.position.set(Math.cos(a) * c.r, c.y + 0.12 * Math.sin(t * 0.4 + i), Math.sin(a) * c.r); o.rotation.set(0, PI / 2 - a, 0); o.scale.setScalar(c.s * (1 - front) + 1e-4); o.updateMatrix(); puffs.setMatrixAt(i, o.matrix); }); puffs.instanceMatrix.needsUpdate = true; };
  drifting(0); puffs.frustumCulled = false; group.add(puffs);
  return { group, stops, drifting, puffMaterial: white };
}
