import * as THREE from 'three';
export const mats = {
  plaster: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }),
  roofTile: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: THREE.DoubleSide }),
};
