// Looks up materials and props by name. Each area keeps its own file in mats/ and props/; add yours to the lists below.
import * as THREE from 'three';
import * as groundM from './mats/ground.js'; import * as buildingsM from './mats/buildings.js'; import * as stoneM from './mats/stone.js'; import * as streetM from './mats/street.js'; import * as floraM from './mats/flora.js'; import * as fieldsM from './mats/fields.js'; import * as landmarksM from './mats/landmarks.js';
import * as streetP from './props/street.js'; import * as floraP from './props/flora.js'; import * as fieldsP from './props/fields.js'; import * as landmarksP from './props/landmarks.js';
const MATS = Object.assign({}, ...[groundM, buildingsM, stoneM, streetM, floraM, fieldsM, landmarksM].map(m => m.mats)), PROPS = Object.assign({}, ...[streetP, floraP, fieldsP, landmarksP].map(m => m.props));
const mc = new Map(), pc = new Map(); let fallback;
export function getMaterial(name, ctx, node, tex) {
  const f = MATS[name]; if (!f) { console.warn('no material', name); return fallback ||= new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xff00ff }); }
  if (f.perTile) { const m = f(ctx, node, tex); m.userData.perTile = true; return m; }
  if (!mc.has(name)) { const m = f(ctx); m.name = name; mc.set(name, m); } return mc.get(name);
}
/** A prop is { parts: [{geometry, material}], cast, receive }. Geometry may lack the aux attribute; it is filled with zeros. */
export function getProp(name, ctx) {
  if (pc.has(name)) return pc.get(name); const f = PROPS[name]; if (!f) { console.warn('no prop', name); pc.set(name, null); return null; }
  const p = f(ctx); for (const { geometry: g } of p.parts) { const n = g.attributes.position.count; if (!g.attributes.aux) g.setAttribute('aux', new THREE.BufferAttribute(new Uint8Array(n * 4), 4, true)); if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(n * 4).fill(255), 4, true)); } pc.set(name, p); return p;
}
export const propNames = () => Object.keys(PROPS), matNames = () => Object.keys(MATS);
/** Turn a mesh.js Mesh into a three.js geometry (for props, dynamic things and the dev sheet). */
export function toGeometry(mesh) { const a = mesh.pack(), b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(a.pos, 3)); b.setAttribute('normal', new THREE.BufferAttribute(a.nor, 4, true)); b.setAttribute('uv', new THREE.BufferAttribute(a.uv, 2)); b.setAttribute('color', new THREE.BufferAttribute(a.col, 4, true)); b.setAttribute('aux', new THREE.BufferAttribute(a.aux, 4, true)); b.setIndex(new THREE.BufferAttribute(a.idx, 1)); return b; }
