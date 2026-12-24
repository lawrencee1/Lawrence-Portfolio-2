// The little things found on the path, as 3D shapes for their pictures.
import * as THREE from 'three';
import { TAU, build, ball, stick, cone, lathe, blade } from './kit.js';
const cyl = (r = 1, n = 28) => new THREE.CylinderGeometry(r, r, 1, n), torus = (r, t, a = TAU) => new THREE.TorusGeometry(r, t, 10, 30, a), box = () => new THREE.BoxGeometry(1, 1, 1), up = [Math.PI / 2, 0, 0];
const starShape = () => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? 0.45 : 1; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 4 }); };
export const FIND_PARTS = {
  button: () => [[cyl(), '#e0a93b', [0, 0, 0], [1, 0.16, 1], up], [torus(0.92, 0.12), '#f6cf6b', [0, 0, 0.08]], ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, y]) => [cyl(1, 12), '#6b4513', [x * 0.26, y * 0.26, 0.08], [0.12, 0.06, 0.12], up])],
  thimble: () => [[lathe([[0.72, 0], [0.8, 0.06], [0.7, 0.14], [0.56, 1], [0.42, 1.18], [0, 1.22]], 28), (x, y) => (y < 0.16 ? '#8d9bb0' : Math.floor(y * 9) % 2 ? '#dbe4ee' : '#b3c0d1')]],
  feather: () => [[stick(0.4, 1, 6), '#f7f1e3', [0, -0.5, 0], [0.03, 1.1, 0.03]], [blade(0.32, 0.25, 10), x => (x < 0 ? '#3f6fe8' : '#ffffff'), [0, 0, 0], [1, 1.6, 1]]],
  whistle: () => [[cyl(1, 18), '#a8d158', [0, 0, 0], [0.26, 1.7, 0.26], [0, 0, 1.1]], [cyl(1, 18), '#eaf2a6', [0.38, 0.19, 0], [0.29, 0.1, 0.29], [0, 0, 1.1]], [box(), '#3c5a1e', [-0.35, 0.02, 0.2], [0.22, 0.12, 0.16], [0, 0, -0.47]], [cyl(1, 18), '#3c5a1e', [-0.76, -0.385, 0], [0.18, 0.03, 0.18], [0, 0, 1.1]]],
  star: () => [[starShape(), '#ffb52e', [0, 0, 0], 1, [0, 0, 0.12]]],
  fossil: () => [[ball(24, 16), '#a49c8c', [0, 0, 0], [1, 0.86, 0.34]], ...Array.from({ length: 34 }, (_, i) => { const a = i * 0.42, r = 0.56 * Math.exp(-0.05 * i); return [ball(10, 8), i % 2 ? '#e9e1cd' : '#d3c9b1', [Math.cos(a) * r, Math.sin(a) * r, 0.3], [0.25 * r + 0.02, 0.25 * r + 0.02, 0.13]]; })],
  acorn: () => [[ball(22, 16), '#c98b3a', [0, 0, 0], [0.55, 0.72, 0.55]], [lathe([[0.62, 0.15], [0.68, 0.3], [0.5, 0.62], [0, 0.76]], 24), (x, y, z) => ((Math.floor(y * 11) + Math.floor(Math.atan2(z, x) * 4)) % 2 ? '#7d5330' : '#96683f')], [stick(0.7, 1, 6), '#5b3a1e', [0, 0.72, 0], [0.06, 0.28, 0.06], [0, 0, 0.2]]],
  marble: () => [[ball(36, 26), (x, y, z) => { const s = Math.sin(x * 4 + y * 5 + Math.sin(z * 5) * 1.6); return s > 0.45 ? '#ffffff' : s > -0.2 ? '#24b4a6' : '#1f6fd1'; }]],
  key: () => [[torus(0.36, 0.1), '#d9a441', [0, 0.68, 0]], [cyl(1, 12), '#d9a441', [0, -0.22, 0], [0.09, 1.15, 0.09]], [box(), '#d9a441', [0.17, -0.7, 0], [0.3, 0.11, 0.12]], [box(), '#d9a441', [0.14, -0.46, 0], [0.24, 0.11, 0.12]], [ball(10, 8), '#ffe19a', [0, 0.27, 0], 0.13]],
  ticket: () => [[box(), '#ff8f7a', [0, 0, 0], [1.6, 0.9, 0.05], [0, 0, 0.12]], [box(), '#fff4dd', [-0.16, -0.02, 0.03], [1.06, 0.66, 0.03], [0, 0, 0.12]], ...[0.16, 0, -0.16].map((y, i) => [box(), '#c0483c', [-0.18 - y * 0.1, y - 0.02, 0.05], [0.8 - i * 0.18, 0.06, 0.02], [0, 0, 0.12]]), [cyl(1, 14), '#c0483c', [0.6, 0.07, 0.03], [0.1, 0.05, 0.1], up]],
  seed: () => [[ball(16, 12), '#8a5a2b', [0, -0.55, 0], [0.22, 0.28, 0.16]], [blade(0.34, 0.3, 10), (x, y) => (Math.abs(x) < 0.03 ? '#c98b3a' : '#f0d79a'), [0, -0.45, 0], [1, 1.5, 1], [0, 0, -0.35]]],
  bead: () => [[lathe([[0.28, -0.5], [0.62, -0.42], [0.8, 0], [0.62, 0.42], [0.28, 0.5], [0.2, 0.36], [0.2, -0.36], [0.28, -0.5]], 32), (x, y, z) => (Math.abs(y) < 0.1 ? '#ffd23f' : Math.sin(Math.atan2(z, x) * 8) > 0.2 && Math.abs(y) < 0.36 ? '#ffffff' : '#2d4be0')]],
};
const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, clearcoat: 0.5, side: THREE.DoubleSide });
export const findMesh = id => new THREE.Mesh(build(FIND_PARTS[id]()), mat);
