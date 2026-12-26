// Everything that can grow or move in: plants, stones and the creatures. Built from simple shapes.
import * as THREE from 'three';
import { TAU, noise, clamp, seeded, build, ball, stick, cone, lathe, blade, rock } from './kit.js';

const PI = Math.PI;
function tuft(n, colors, h = 0.32, w = 0.03, seed = 1, spread = 0.09, bend = 0.7) {
  const r = seeded(seed), parts = [];
  for (let i = 0; i < n; i++) { const a = r() * TAU, d = r() * spread, s = h * (0.6 + r() * 0.6); parts.push([blade(w / h, bend, 4), (x, y) => (y > 0.6 ? colors[1] : colors[0]), [Math.cos(a) * d, 0, Math.sin(a) * d], s, [0, r() * TAU, 0]]); }
  return build(parts);
}
function fronds(colors, n = 7, size = 0.5) {
  const parts = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + (i % 2) * 0.2, s = size * (0.85 + (i % 3) * 0.13);
    parts.push([blade(0.04, 1, 6), colors[0], [0, 0, 0], s, [0, a, 0]]); // the stem they sit on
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


// ---- what grows ----
export const grass = () => tuft(9, ['#5d9440', '#a9cc6a'], 0.34, 0.022);
export const daisy = () => flower('#fffaf0', '#ffc531');
export const poppy = () => flower('#ff5a4a', '#5a1f35', 0.36, 4);
export const bell = () => flower('#8f7bf0', '#fff2b0', 0.27, 6);
export const clover = () => flower('#ff9ec4', '#ffe9f2', 0.24, 7);
export const redcap = () => mushroom(['#ffe0a3', '#ff9f45', '#f0602f', '#ff9f45', '#b23a5a']);
export const bluecap = () => mushroom(['#d9fff2', '#57cdbd', '#2c8fa6', '#57cdbd', '#3a4f9a'], '#efe9ff', 0.8, 0.75);
export const fern = () => fronds(['#4c8a45', '#78b05a'], 6);
export const bush = () => tuft(12, ['#2f8a5b', '#8fdc9c'], 0.4, 0.05, 6, 0.1, 0.8);
export const glow = () => flower('#ffd98a', '#fffbe6', 0.4, 8);
