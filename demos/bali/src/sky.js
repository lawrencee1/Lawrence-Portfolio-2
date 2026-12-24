// Placeholder light. To be replaced by sky, sun, weather, horizon and post-processing.
import * as THREE from 'three';
export function create(ctx) {
  const { scene, camera, renderer } = ctx; scene.background = new THREE.Color(0xa9c9e2); scene.fog = new THREE.Fog(0xa9c9e2, 400, 2600);
  scene.add(new THREE.HemisphereLight(0xcfe4ff, 0x5a5236, 1.6)); const sun = new THREE.DirectionalLight(0xfff0d8, 3.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06; const c = sun.shadow.camera; c.left = c.bottom = -90; c.right = c.top = 90; c.far = 500; scene.add(sun, sun.target);
  return { update() { const p = ctx.focus || camera.position, s = 180 / 2048; const x = Math.round(p.x / s) * s, z = Math.round(p.z / s) * s; sun.target.position.set(x, p.y, z); sun.position.set(x + 90, p.y + 170, z + 70); }, render() { renderer.render(scene, camera); } };
}
