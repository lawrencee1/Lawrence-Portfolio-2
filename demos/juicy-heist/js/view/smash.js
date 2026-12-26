// Taking the fruit apart. Each piece is a real body with speed, spin and the fruit's own pull. Used after every heist and in the kitchen.
import { THREE, ball, bake, paint, part } from './kit.js';
import { CORE, cutBall } from './planet.js';

const V = () => new THREE.Vector3();
const rnd = (a = 1) => (Math.random() - 0.5) * 2 * a;

export class Smash {
  constructor(stage) {
    this.stage = stage;
    const { planet } = stage;
    const [outer, inner] = cutBall();
    this.group = new THREE.Group();
    this.group.visible = false;
    stage.scene.add(this.group);
    const make = (c, layer) => {
      const g = new THREE.BufferGeometry(), n = c.pos.length, p = new Float32Array(n);
      for (let i = 0; i < n; i += 3) { p[i] = c.pos[i] - c.mid.x; p[i + 1] = c.pos[i + 1] - c.mid.y; p[i + 2] = c.pos[i + 2] - c.mid.z; }
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(c.nor, 3)); g.setAttribute('home', new THREE.BufferAttribute(c.pos, 3));
      const m = new THREE.Mesh(g, planet.mat);
      m.castShadow = m.receiveShadow = true;
      this.group.add(m);
      return { m, layer, dir: c.dir, mid: c.mid, wide: c.wide * (layer ? 0.55 : 0.9), v: V(), w: V(), on: true, alive: true, cool: 0, over: [] };
    };
    this.pieces = [...outer.map((c) => make(c, 0)), ...inner.map((c) => make(c, 1))];
    for (const q of this.pieces) if (q.layer) q.over = this.pieces.filter((o) => !o.layer && o.dir.dot(q.dir) > 0.86);
    const cg = new THREE.IcosahedronGeometry(CORE, 5);
    cg.setAttribute('home', new THREE.BufferAttribute(cg.attributes.position.array.slice(), 3));
    this.core = { m: new THREE.Mesh(cg, planet.mat), hits: 0, alive: true, cool: 0 };
    this.core.m.castShadow = this.core.m.receiveShadow = true;
    this.group.add(this.core.m);
    this.turn = new THREE.Quaternion();
    this.spin = V();
    this.meat = [];
    this.meatShape = bake([part(ball(0.6, 14, 10), '#8a4a26', { fn: (x, y, z, i) => ((i * 977) % 7 === 0 ? '#6d3417' : null) }), part(ball(0.5, 12, 8), '#d8352a', { at: [0, 0.22, 0], size: [1.05, 0.7, 1.05] })]);
    this.kernelShape = bake([part(ball(0.32, 12, 8), '#ffc22e', { size: [0.8, 1.1, 0.6] }), part(ball(0.16, 8, 6), '#fff3cf', { at: [0, -0.24, 0] })]);
    this.meatMat = paint();
    this.kernels = [];
  }

  /** Start from the whole fruit. cracked = how far the pieces already sit apart. */
  start(R) {
    this.R = R; this.t = 0; this.freed = 0; this.gone = 0; this.pay = 0; this.pull = null; this.cored = false; this.healing = 0;
    this.turn.identity(); this.spin.set(0, 0, 0);
    this.group.visible = true;
    for (const q of this.pieces) { q.on = q.alive = true; q.cool = 0; q.m.visible = true; q.m.scale.setScalar(R); q.m.quaternion.identity(); q.v.set(0, 0, 0); }
    Object.assign(this.core, { hits: 0, alive: true, cool: 0 }); this.core.m.visible = true; this.core.m.scale.setScalar(R);
    this.stage.planet.whole.visible = this.stage.planet.glow.visible = false;
    this.clearTools();
    this.place();
  }
  clearTools() { for (const o of [...this.meat, ...this.kernels]) this.stage.scene.remove(o.m); this.meat = []; this.kernels = []; }
  stop() { this.group.visible = false; this.clearTools(); }
  /** Everything grows back (kitchen only). */
  regrow() { this.healing = 1; this.clearTools(); for (const q of this.pieces) { q.from = q.alive ? q.m.position.clone() : q.dir.clone().applyQuaternion(this.turn).multiplyScalar(this.R * 2.6); q.fromQ = q.m.quaternion.clone(); q.fromS = q.alive ? 1 : 0; q.m.visible = true; } }

  get total() { return this.pieces.length; }
  get share() { return this.freed / this.total; }
  colors() { const l = this.stage.planet.look; return [l.flesh, l.pith, l.a, l.flesh, l.core]; }

  place() {
    const R = this.R, q = V();
    for (const p of this.pieces) if (p.on) { q.copy(p.mid).applyQuaternion(this.turn).multiplyScalar(R * 1.012); p.m.position.copy(q); p.m.quaternion.copy(this.turn); }
    this.core.m.quaternion.copy(this.turn);
  }

  free(p, push) {
    if (!p.on) return;
    p.on = false; this.freed++; this.pay++;
    p.v.copy(push); p.w.set(rnd(5), rnd(5), rnd(5)); p.cool = 0.16;
    this.stage.burst(p.m.position, 5, this.colors(), { speed: 4, size: 0.15, g: 5, life: 0.7 });
    this.on?.('slice', p.layer);
  }
  pop(p) {
    if (!p.alive) return;
    if (p.on) { p.on = false; this.freed++; this.pay++; }
    p.alive = false; p.m.visible = false; this.gone++; this.pay++;
    this.stage.burst(p.m.position, 11, this.colors(), { speed: 6, size: 0.24, g: 6, life: 0.95 });
    this.on?.('pop', p.layer);
  }
  exposed(p) { if (!p.layer) return true; if (!p.over.length) return true; return p.over.filter((o) => !o.on).length >= p.over.length * 0.5; }
  get coreOpen() { const inner = this.pieces.filter((p) => p.layer); return inner.filter((p) => !p.on).length > inner.length * 0.45; }

  /** A finger went from a to b (pixels). Cuts what lies under the line. width in pixels. */
  slice(a, b, width = 14) {
    const { camera, w, h } = this.stage;
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
    if (len < 1) return 0;
    const right = V().setFromMatrixColumn(camera.matrixWorld, 0), up = V().setFromMatrixColumn(camera.matrixWorld, 1);
    const push = right.multiplyScalar(dx / len).addScaledVector(up, -dy / len);
    const toCam = V(), s = V();
    const px = (h / 2) / Math.tan((camera.fov * Math.PI) / 360);
    let hits = 0;
    const near = (pos, rad) => {
      s.copy(pos).project(camera);
      const x = (s.x * 0.5 + 0.5) * w, y = (0.5 - s.y * 0.5) * h;
      const k = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (len * len)));
      return Math.hypot(x - a.x - dx * k, y - a.y - dy * k) < (rad * px) / camera.position.distanceTo(pos) + width;
    };
    for (const p of this.pieces) {
      if (!p.alive || p.cool > 0) continue;
      if (p.on) {
        toCam.copy(camera.position).sub(p.m.position).normalize();
        s.copy(p.dir).applyQuaternion(this.turn);
        if (s.dot(toCam) < 0.12 || !this.exposed(p)) continue;
        if (!near(p.m.position, p.wide * this.R * 0.62)) continue;
        this.free(p, s.clone().multiplyScalar(3.5 + Math.random() * 3).addScaledVector(push, 4.5)); hits++;
      } else if (near(p.m.position, p.wide * this.R * 0.7)) { this.pop(p); hits++; }
    }
    if (this.core.alive && this.core.cool <= 0 && this.coreOpen && near(this.core.m.position, CORE * this.R * 0.8)) { this.hitCore(); hits++; }
    this.spin.addScaledVector(V().crossVectors(camera.position, push).normalize(), Math.min(0.5, len * 0.0016));
    return hits;
  }
  hitCore() {
    const c = this.core; c.hits++; c.cool = 0.17;
    this.stage.burst(c.m.position, 12, [this.stage.planet.look.core, '#ffffff'], { speed: 7, size: 0.2, g: 4 });
    this.stage.shake = 0.18;
    if (c.hits >= 3) {
      c.alive = false; c.m.visible = false; this.cored = true; this.pay += 20;
      this.stage.burst(c.m.position, 70, [...this.colors(), '#ffffff', '#ffd84a'], { speed: 13, size: 0.3, g: 3, life: 1.3 });
      this.stage.shake = 0.5;
      for (const p of this.pieces) if (p.alive) { const d = p.m.position.clone().normalize(); if (p.on) this.free(p, d.multiplyScalar(9 + Math.random() * 6)); else p.v.addScaledVector(d, 8); }
      this.on?.('core');
    } else this.on?.('knock', c.hits);
  }
  blast(at, rad, power) {
    const d = V();
    for (const p of this.pieces) {
      if (!p.alive) continue;
      d.copy(p.m.position).sub(at); const l = d.length();
      if (l > rad) continue;
      const k = 1 - l / rad; d.normalize().addScaledVector(p.m.position.clone().normalize(), 0.8);
      if (p.on) { if (this.exposed(p) || k > 0.45) this.free(p, d.multiplyScalar(power * (0.4 + k))); } else if (k > 0.5) this.pop(p); else p.v.addScaledVector(d, power * k);
    }
    if (this.core.alive && this.core.m.position.distanceTo(at) < rad * 0.95 && this.coreOpen) this.hitCore();
    this.stage.shake = Math.max(this.stage.shake, 0.35);
  }
  /** Where on the fruit is the finger? Returns a point on it, or on the flat sheet through its middle. */
  touch(x, y) {
    const { camera, w, h } = this.stage;
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((x / w) * 2 - 1, 1 - (y / h) * 2), camera);
    const o = V();
    return ray.ray.intersectSphere(new THREE.Sphere(V(), this.R * 0.96), o) || ray.ray.intersectPlane(new THREE.Plane(camera.position.clone().normalize(), 0), o) || o;
  }
  meatball(x, y) {
    const to = this.touch(x, y), m = new THREE.Mesh(this.meatShape, this.meatMat);
    m.scale.setScalar(1.7); m.castShadow = true;
    const from = to.clone().add(this.stage.camera.position.clone().multiplyScalar(0.45)).add(V().setFromMatrixColumn(this.stage.camera.matrixWorld, 1).multiplyScalar(this.R * 1.7)).add(V().setFromMatrixColumn(this.stage.camera.matrixWorld, 0).multiplyScalar(rnd(this.R)));
    this.stage.scene.add(m); this.meat.push({ m, from, to, k: 0 }); this.on?.('throw');
  }
  kernel(x, y) {
    const at = this.touch(x, y), m = new THREE.Mesh(this.kernelShape, this.meatMat);
    m.position.copy(at).multiplyScalar(1.05); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), at.clone().normalize()); m.scale.setScalar(1.5);
    this.stage.scene.add(m); this.kernels.push({ m, home: m.position.clone().applyQuaternion(this.turn.clone().invert()), t: 1.25 }); this.on?.('plant');
  }

  frame(dt, t) {
    this.t += dt;
    const R = this.R, q = new THREE.Quaternion(), a = V();
    if (this.healing > 0) {
      this.healing = Math.max(0, this.healing - dt * 1.5);
      const k = 1 - this.healing, e = k * k * (3 - 2 * k);
      for (const p of this.pieces) { a.copy(p.mid).applyQuaternion(this.turn).multiplyScalar(R * 1.012); p.m.position.lerpVectors(p.from, a, e); p.m.quaternion.slerpQuaternions(p.fromQ, this.turn, e); p.m.scale.setScalar(R * (p.fromS + (1 - p.fromS) * e) || 0.001); }
      if (!this.healing) { const s = this.spin.clone(), tq = this.turn.clone(); this.start(R); this.turn.copy(tq); this.spin.copy(s); }
      return;
    }
    const idle = 0.22, sp = this.spin.length();
    if (sp > 2.2) this.spin.multiplyScalar(2.2 / sp);
    this.spin.multiplyScalar(Math.exp(-dt * 1.1));
    const up = V().copy(this.stage.camera.up);
    const w = this.spin.clone().addScaledVector(up, idle), wl = w.length();
    if (wl > 1e-5) this.turn.premultiply(q.setFromAxisAngle(w.multiplyScalar(1 / wl), wl * dt));
    this.place();
    this.core.cool -= dt;
    const beat = this.coreOpen && this.core.alive ? 1 + 0.06 * Math.sin(t * 12) : 1;
    this.core.m.scale.setScalar(R * beat);
    for (const p of this.pieces) {
      p.cool -= dt;
      if (p.on || !p.alive) continue;
      const pos = p.m.position, l = pos.length() || 1;
      if (this.pull) {
        a.copy(this.pull).sub(pos); const d = a.length();
        if (this.sucking || d < R * 1.5) { p.v.addScaledVector(a, (this.sucking ? 9 : 14) * dt / Math.max(0.6, this.sucking ? 1 : d * 0.5)); if (!this.sucking) p.v.addScaledVector(V().crossVectors(this.stage.camera.position, a).normalize(), 26 * dt); p.v.multiplyScalar(Math.exp(-dt * 2)); if (d < (this.sucking ? 1.6 : 1.5)) { this.pop(p); continue; } }
      }
      if (!this.sucking) {
        const g = l > R * 1.25 ? 7 : 2.2;
        p.v.addScaledVector(pos, (-g * dt) / l);
        if (l < R * 0.92) { const inward = p.v.dot(pos) / l; if (inward < 0) p.v.addScaledVector(pos, (-1.5 * inward) / l); p.v.addScaledVector(pos, (6 * dt) / l); }
        p.v.multiplyScalar(Math.exp(-dt * 0.55));
      }
      pos.addScaledVector(p.v, dt);
      const s = p.w.length(); if (s > 1e-4) p.m.quaternion.premultiply(q.setFromAxisAngle(a.copy(p.w).multiplyScalar(1 / s), s * dt));
      if (this.sucking) p.m.scale.setScalar(Math.max(R * 0.25, p.m.scale.x * (1 - dt * 0.9)));
    }
    if (this.pull && !this.sucking) for (const p of this.pieces) if (p.on && p.alive && this.exposed(p) && p.m.position.distanceTo(this.pull) < R * 0.55 && Math.random() < dt * 9) this.free(p, a.copy(this.pull).sub(p.m.position).add(p.m.position.clone().normalize().multiplyScalar(5)));
    if (this.pull && !this.sucking && this.core.alive && this.coreOpen && this.core.cool <= 0 && this.core.m.position.distanceTo(this.pull) < R) this.hitCore();
    for (const m of this.meat) {
      m.k += dt * 2.3; m.m.position.lerpVectors(m.from, m.to, Math.min(1, m.k * m.k)); m.m.rotation.set(m.k * 7, m.k * 5, 0);
      if (m.k >= 1) { this.stage.scene.remove(m.m); m.done = true; this.blast(m.to, R * 0.72, 9); this.stage.burst(m.to, 26, ['#d8352a', '#8a4a26', ...this.colors()], { speed: 9, size: 0.26, g: 5 }); this.on?.('boom'); }
    }
    this.meat = this.meat.filter((m) => !m.done);
    for (const k of this.kernels) {
      k.t -= dt; a.copy(k.home).applyQuaternion(this.turn); k.m.position.copy(a).addScaledVector(a, Math.sin(k.t * 50) * 0.004 * (1.4 - k.t));
      k.m.scale.setScalar(1.5 + Math.max(0, 0.6 - k.t) * 1.2);
      if (k.t <= 0) { this.stage.scene.remove(k.m); k.done = true; this.blast(k.m.position, R * 0.52, 8); this.stage.burst(k.m.position, 34, ['#fffdf2', '#fff3cf', '#ffe9a8'], { speed: 9, size: 0.42, g: 4, life: 1.2 }); this.on?.('boom'); for (const o of this.kernels) if (!o.done && o.m.position.distanceTo(k.m.position) < R * 0.9) o.t = Math.min(o.t, 0.09); }
    }
    this.kernels = this.kernels.filter((k) => !k.done);
  }
  /** Everything loose rushes to this place (the cup). */
  suck(to) { this.pull = to; this.sucking = true; for (const p of this.pieces) if (p.on && p.alive) this.free(p, p.m.position.clone().normalize().multiplyScalar(4)); }
  hold(at) { this.pull = at; this.sucking = false; }
}
