// The world plus the small pictures the shop and the pockets need.
import * as THREE from 'three';
import { World as Base } from './world.js';
import { findMesh } from './finds.js';
import { paintShell } from './snail.js';
export class World extends Base {
  picture(kind, name) {
    if (kind === 'find') return this.thumb(findMesh(name), { tilt: 0.22, turn: 0.45, zoom: 1.12 });
    if (kind === 'hat') { const m = this.snail.hats[name].clone(); m.visible = true; m.position.set(0, 0, 0); return this.thumb(m, { tilt: name === 'leaf' ? 0.5 : 0.3, turn: 0.5, zoom: 1.12 }); }
    const t = new THREE.CanvasTexture(paintShell(name, 768, 128)); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping;
    const mat = this.snail.shellMat.clone(); mat.map = t; mat.emissiveMap = null; mat.emissive.set('#000'); const m = new THREE.Mesh(this.snail.shell.geometry, mat), c = this.thumb(m, { tilt: 0.1, turn: 1.05, zoom: 1.12 }); t.dispose(); mat.dispose(); return c;
  }
}
