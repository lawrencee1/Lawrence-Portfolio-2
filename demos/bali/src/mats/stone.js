// Stone, brick, fibre roofs, cloth. Simple stand-ins: the kit owner replaces them, keeping the names.
import * as THREE from 'three';
export const mats = {
  stone: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92 }),
  ijuk: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
  thatch: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
  cloth: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide }),
};
