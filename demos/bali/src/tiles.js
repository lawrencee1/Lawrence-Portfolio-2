// Streams map tiles around the camera. Three detail levels in a quadtree:
//   lod 0: 128 m tiles, full detail, close by   lod 1: 256 m, simplified   lod 2: 512 m, whole area, silhouettes only
import * as THREE from 'three';
import { getMaterial, getProp } from './registry.js';
export const SIZES = [128, 256, 512];
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), Sc = new THREE.Vector3();
export class Tiles {
  constructor(ctx, { only } = {}) {
    this.ctx = ctx; this.W = ctx.world; this.root = new THREE.Group(); ctx.scene.add(this.root); this.nodes = new Map(); this.queue = []; this.pools = new Map(); this.stats = { built: 0, ms: 0, cost: {} }; this.frustum = new THREE.Frustum(); this.dirty = true; this.lastYaw = 0; this.lastPos = new THREE.Vector3(1e9);
    const n = Math.max(1, Math.min(ctx.quality.workers, (navigator.hardwareConcurrency || 4) - 1));
    this.workers = Array.from({ length: n }, () => { const w = new Worker(new URL('./tile.worker.js', import.meta.url), { type: 'module' }); w.busy = true; w.onmessage = e => this._msg(w, e.data); w.onerror = e => ctx.fail?.(e.message); w.postMessage({ type: 'init', url: ctx.packUrl, only }); return w; });
    for (let z = this.W.z0; z < this.W.z1; z += 512) for (let x = this.W.x0; x < this.W.x1; x += 512) this._node(x, z, 2);
  }
  _node(x, z, lod) { const id = `${lod}:${x}:${z}`; let n = this.nodes.get(id); if (!n) { n = { id, x, z, lod, size: SIZES[lod], state: 0, group: null, kids: null, cx: x + SIZES[lod] / 2, cz: z + SIZES[lod] / 2 }; this.nodes.set(id, n); } return n; }
  _kids(n) { if (!n.kids) { const h = n.size / 2; n.kids = [[0, 0], [h, 0], [0, h], [h, h]].map(([a, b]) => this._node(n.x + a, n.z + b, n.lod - 1)); } return n.kids; }
  _dist(n, p) { return Math.hypot(Math.max(n.x - p.x, 0, p.x - n.x - n.size), Math.max(n.z - p.z, 0, p.z - n.z - n.size)); }
  _msg(w, m) {
    if (m.type === 'fail') return this.ctx.fail?.(m.error); w.busy = false;
    if (m.type === 'tile') { const n = this.nodes.get(m.id); this.stats.built++; this.stats.ms += m.ms; for (const k in m.cost) this.stats.cost[k] = (this.stats.cost[k] || 0) + m.cost[k]; if (n) { n.pending = m.p; n.state = 2; } }
    this._pump();
  }
  _pump() { for (const w of this.workers) if (!w.busy && this.queue.length) { const n = this.queue.shift(); if (n.state !== 1) continue; w.busy = true; w.postMessage({ id: n.id, tile: { x0: n.x, z0: n.z, size: n.size, x1: n.x + n.size, z1: n.z + n.size, lod: n.lod }, opts: { q: this.ctx.quality.level } }); } }
  _mount(n) {
    const g = n.group = new THREE.Group(), p = n.pending; n.pending = null; n.p = { insts: p.insts, cols: p.cols, lights: p.lights, data: p.data }; g.visible = false;
    for (const k in p.meshes) {
      const a = p.meshes[k], b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(a.pos, 3)); b.setAttribute('normal', new THREE.BufferAttribute(a.nor, 4, true)); b.setAttribute('uv', new THREE.BufferAttribute(a.uv, 2)); b.setAttribute('color', new THREE.BufferAttribute(a.col, 4, true)); b.setAttribute('aux', new THREE.BufferAttribute(a.aux, 4, true)); b.setIndex(new THREE.BufferAttribute(a.idx, 1)); b.computeBoundingSphere();
      const mat = getMaterial(k, this.ctx, n, p.tex), o = new THREE.Mesh(b, mat); o.name = k; o.castShadow = n.lod === 0 && mat.userData.cast !== false; o.receiveShadow = n.lod < 2 && mat.userData.receive !== false; o.renderOrder = mat.userData.order || 0; o.matrixAutoUpdate = false; g.add(o);
      for (const t of ['position', 'normal', 'uv', 'color', 'aux']) b.attributes[t].onUpload(function () { this.array = null; }); b.index.onUpload(function () { this.array = null; });
    }
    g.matrixAutoUpdate = false; this.root.add(g); n.state = 3; this.dirty = true;
  }
  _drop(n) { if (n.group) { this.root.remove(n.group); n.group.traverse(o => { if (o.geometry) { o.geometry.dispose(); if (o.material.userData.perTile) { o.material.userData.dispose?.(); o.material.dispose(); } } }); n.group = null; } n.p = null; n.pending = null; n.state = 0; this.dirty = true; }
  _want(n) { if (n.state === 0) { n.state = 1; this.queue.push(n); } }
  /** Decide which nodes to show. A parent stays visible until all four children are ready, so there are never holes. */
  _visit(n, p, show) {
    const r = this.ctx.quality.ranges, split = n.lod > 0 && this._dist(n, p) < r[n.lod - 1] * (n.kids?.[0].state === 3 ? 1.12 : 1); this._want(n); n.seen = this.tick;
    if (split) { const k = this._kids(n); for (const c of k) this._want(c), c.seen = this.tick; if (k.every(c => c.state === 3)) { for (const c of k) this._visit(c, p, show); return; } for (const c of k) if (c.lod > 0) this._visit(c, p, null); }
    if (show && n.state === 3) show.push(n);
  }
  update(camera, dt, budget = 5) {
    const p = camera.position; this.tick = (this.tick || 0) + 1;
    if (this.tick % 8 === 1 || this.dirty) {
      const show = []; for (const n of [...this.nodes.values()]) if (n.lod === 2) this._visit(n, p, show);
      const on = new Set(show); for (const n of this.nodes.values()) { if (n.group && n.group.visible !== on.has(n)) { n.group.visible = on.has(n); this.dirty = true; } if (n.lod < 2 && n.seen !== this.tick && n.state && this._dist(n, p) > this.ctx.quality.ranges[n.lod] * 1.5 + 60) { if (n.state === 1) { n.state = 0; const i = this.queue.indexOf(n); if (i >= 0) this.queue.splice(i, 1); } else this._drop(n); } }
      this.shown = show; this.queue.sort((a, b) => (b.lod - a.lod) * 60 * (this.stats.built < 63 ? 1e3 : 0) + this._dist(a, p) - this._dist(b, p)); this._pump();
    }
    const t = performance.now(); for (const n of this.nodes.values()) if (n.state === 2) { this._mount(n); if (performance.now() - t > budget) break; }
    this._instances(camera);
  }
  // Props: one instanced draw per prop part, refilled when the view changes enough
  _instances(camera) {
    const yaw = Math.atan2(camera.matrixWorld.elements[8], camera.matrixWorld.elements[10]), moved = this.lastPos.distanceToSquared(camera.position) > 64, turned = Math.abs(Math.atan2(Math.sin(yaw - this.lastYaw), Math.cos(yaw - this.lastYaw))) > .16;
    if (!this.dirty && !moved && !turned) return; this.dirty = false; this.lastYaw = yaw; this.lastPos.copy(camera.position);
    this.frustum.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const fx = -Math.sin(yaw), fz = -Math.cos(yaw), half = Math.cos(Math.min(Math.PI, (camera.fov * camera.aspect * .5 + 16) * Math.PI / 180)), p = camera.position;
    const by = new Map(); for (const n of this.shown || []) { if (!n.p) continue; const d = this._dist(n, p); if (d > 90) { const dx = n.cx - p.x, dz = n.cz - p.z, R = n.size * .72, l = Math.hypot(dx, dz); if ((dx * fx + dz * fz + R) / (l + 1e-3) < half) continue; } for (const k in n.p.insts) { let a = by.get(k); if (!a) by.set(k, a = []); a.push(n.p.insts[k]); } }
    for (const [k, list] of by) { let c = 0; for (const a of list) c += a.length / 11; const pool = this._pool(k, c); if (!pool) continue; let i = 0; const m0 = pool.mats.array, c0 = pool.cols.array;
      for (const a of list) for (let j = 0; j < a.length; j += 11, i++) { const s = a[j + 4], sy = s * a[j + 5]; if (a[j + 9] || a[j + 10]) { E.set(a[j + 9], a[j + 3], a[j + 10], 'YXZ'); M.compose(V.set(a[j], a[j + 1], a[j + 2]), Q.setFromEuler(E), Sc.set(s, sy, s)).toArray(m0, i * 16); } else { const co = Math.cos(a[j + 3]) * s, si = Math.sin(a[j + 3]) * s, o = i * 16; m0[o] = co; m0[o + 1] = 0; m0[o + 2] = -si; m0[o + 3] = 0; m0[o + 4] = 0; m0[o + 5] = sy; m0[o + 6] = 0; m0[o + 7] = 0; m0[o + 8] = si; m0[o + 9] = 0; m0[o + 10] = co; m0[o + 11] = 0; m0[o + 12] = a[j]; m0[o + 13] = a[j + 1]; m0[o + 14] = a[j + 2]; m0[o + 15] = 1; } c0[i * 3] = a[j + 6]; c0[i * 3 + 1] = a[j + 7]; c0[i * 3 + 2] = a[j + 8]; }
      for (const o of pool.meshes) { o.count = c; o.visible = true; } for (const b of [pool.mats, pool.cols]) { b.clearUpdateRanges(); b.addUpdateRange(0, c * b.itemSize); b.needsUpdate = true; } }
    for (const [k, pool] of this.pools) if (pool && !by.has(k)) for (const o of pool.meshes) o.visible = false;
  }
  _pool(k, count) {
    let p = this.pools.get(k); if (p === null) return null; if (p && p.cap >= count) return p; const proto = getProp(k, this.ctx); if (!proto) { this.pools.set(k, null); return null; }
    if (p) for (const o of p.meshes) { this.root.remove(o); o.dispose(); }
    const cap = Math.ceil(count * 1.5) + 16, mats = new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16), cols = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); mats.setUsage(THREE.DynamicDrawUsage); cols.setUsage(THREE.DynamicDrawUsage);
    p = { cap, mats, cols, meshes: proto.parts.map(({ geometry, material }) => { const o = new THREE.InstancedMesh(geometry, material, 0); o.instanceMatrix = mats; o.instanceColor = cols; o.frustumCulled = false; o.castShadow = proto.cast !== false; o.receiveShadow = proto.receive !== false; o.name = `prop:${k}`; this.root.add(o); return o; }) }; this.pools.set(k, p); return p;
  }
  /** Nearby lod 0 data for physics, lamps and crowds: calls fn(tileData) for each loaded near tile around x,z. */
  near(x, z, r, fn) { for (const n of this.nodes.values()) if (n.lod === 0 && n.p && this._dist(n, { x, z }) < r) fn(n.p, n); }
  get idle() { return !this.queue.length && this.workers.every(w => !w.busy) && ![...this.nodes.values()].some(n => n.state === 1 || n.state === 2); }
}
