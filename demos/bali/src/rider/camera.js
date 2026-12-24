// Three views: a chase camera on a soft spring, the view from the saddle, and a wide view with a long lens. It never goes through walls or the ground.
import * as THREE from 'three';
import { clamp, wrap, ease } from './physics.js';
export const VIEWS = ['chase', 'first', 'wide'];
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export class Cam {
  constructor(ctx, walls) { this.ctx = ctx; this.walls = walls; this.view = 'chase'; this.still = matchMedia('(prefers-reduced-motion: reduce)'); this.yaw = 0; this.oy = 0; this.op = 0; this.idle = 9; this.zoom = 1; this.d = 4; this.fov = 58; this.py = 0; this.look = new THREE.Vector3(); this.fresh = true; this.blend = 1; this.from = { p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 60 }; this.o = new THREE.Object3D(); this.slope = 0; this.up = 0; this.t = 0; }
  snap() { this.fresh = true; this.blend = 1; }
  /** Glide from wherever the camera is now (after the intro, the map or a photo). */
  glide() { const c = this.ctx.camera; this.from.p.copy(c.position); this.from.q.copy(c.quaternion); this.from.fov = c.fov; this.blend = 0; this.fresh = true; }
  cycle() { const c = this.ctx.camera; this.view = VIEWS[(VIEWS.indexOf(this.view) + 1) % VIEWS.length]; this.oy = this.op = 0; this.from.p.copy(c.position); this.from.q.copy(c.quaternion); this.from.fov = c.fov; const p = this.ctx.player.pos; this.blend = c.position.distanceTo(p) > 25 ? 1 : this.view === 'first' ? .45 : .2; this.fresh = true; this.ctx.emit('view', this.view); }
  update(dt, ride, rig, look) {
    const c = this.ctx.camera, calm = this.still.matches, v = Math.abs(ride.v), W = this.ctx.world, wide = this.view === 'wide', first = this.view === 'first', tall = c.aspect < .8; this.t += dt;
    if (look.dx || look.dy) { this.oy += look.dx; this.op = clamp(this.op + look.dy, first ? -.9 : -.42, first ? .9 : 1.1); look.dx = look.dy = 0; this.idle = 0; } else this.idle += dt; if (look.held) this.idle = 0; if (look.zoom) { this.zoom = clamp(this.zoom * Math.exp(look.zoom), .55, 2.2); look.zoom = 0; }
    if (this.idle > 1.3 && (v > 1 || this.idle > 30)) { const k = ease(dt, 1.8); this.oy = wrap(this.oy) * (1 - k); this.op *= 1 - k; }
    if (this.fresh) { this.yaw = ride.h; this.py = ride.y; this.slope = ride.slope; } this.yaw = wrap(this.yaw + wrap(ride.h - this.yaw) * ease(dt, first ? 14 : 2.2 + Math.min(v, 8) * .22)); this.py += (ride.y - this.py) * ease(dt, first ? 30 : 10); this.slope += (ride.slope - this.slope) * ease(dt, 2.5);
    const p = this.o; let fov, roll = 0; const jig = calm ? 0 : 1;
    if (first) {
      const e = rig.eyeW, y = this.yaw + this.oy; p.position.copy(e); p.position.x -= Math.sin(this.yaw) * .13; p.position.z -= Math.cos(this.yaw) * .13; p.position.y += .05 + this.py - ride.y - (calm ? ride.bob : ride.bob * .55); fov = tall ? 86 : 77; const g = (this._g ||= new THREE.Vector3()).copy(rig.m.grip); g.x = 0; g.applyMatrix4(rig.root.matrix); const low = Math.atan2(p.position.y - g.y, Math.hypot(g.x - p.position.x, g.z - p.position.z)), pt = -clamp(low - fov * Math.PI / 360 + .13, .24, .46) /* the bar stays in the picture on every bike */ + this.op + Math.atan(this.slope) * .75; this.look.set(p.position.x + Math.sin(y) * Math.cos(pt), p.position.y + Math.sin(pt), p.position.z + Math.cos(y) * Math.cos(pt)); fov += jig * 9 * ss(4, 13, v); roll = jig * ride.lean * .4;
    } else {
      const drift = wide && !calm ? Math.sin(this.t * .13) * .5 + .28 : wide ? .3 : 0, y = this.yaw + this.oy + drift, pit = clamp((wide ? .24 : .235) + this.op - Math.atan(this.slope) * .55, -.2, 1.35), D0 = (wide ? 10.5 : 3.75 + v * .085) * this.zoom * (tall ? 1.18 : 1), ph = wide ? 1.1 : 1.32, px = ride.x, pz = ride.z, py = this.py + ph; let sx = Math.sin(y) * Math.cos(pit), sy = Math.sin(pit), sz = Math.cos(y) * Math.cos(pit);
      const room = (sx, sy, sz) => { for (let d = .5; d <= D0; d += .3) { const x = px - sx * d, z = pz - sz * d, h = py + sy * d; if (this.walls.blocked(x, z, .3, h - .25, h + .25, false) || h < W.heightAt(x, z) + .3) return Math.max(.9, d - .35); } return D0; }; let free = room(sx, sy, sz);
      // a wall right behind: look over it from higher up instead of pressing the camera against the rider
      let up = 0; if (free < 2.3) for (let q = .3, best = free; q < 1.1; q += .25) { const e = Math.min(1.4, pit + q), f = room(Math.sin(y) * Math.cos(e), Math.sin(e), Math.cos(y) * Math.cos(e)); if (f > best + .25) { best = f; up = e - pit; if (f >= 2.3) break; } } if (this.fresh) this.up = up; this.up += (up - this.up) * ease(dt, up > this.up ? 7 : 1.6); if (this.up > .01) { const e = pit + this.up; sx = Math.sin(y) * Math.cos(e); sy = Math.sin(e); sz = Math.cos(y) * Math.cos(e); free = room(sx, sy, sz); }
      if (this.fresh) this.d = free; this.d += (free - this.d) * ease(dt, free < this.d ? 16 : 2.4); const d = Math.min(this.d, free + .4); p.position.set(px - sx * d, py + sy * d, pz - sz * d); const g = W.heightAt(p.position.x, p.position.z) + .42; if (p.position.y < g) p.position.y = g; if (d < 2.4) p.position.y += (2.4 - d) * .28;
      const ahead = wide ? .6 : .9 + v * .16, tx = px + Math.sin(this.yaw) * ahead * Math.cos(this.oy), tz = pz + Math.cos(this.yaw) * ahead * Math.cos(this.oy); this.look.set(tx, this.py + (wide ? 1.05 : 1.28) + this.slope * ahead * .8, tz); fov = wide ? (tall ? 52 : 36) : (tall ? 70 : 56) + jig * 13 * ss(4, 13, v);
      if (jig) { const s = Math.min(1, v / 9), t = this.t; roll = wide ? 0 : ride.lean * .1; p.position.y += Math.sin(t * 1.9) * .008 * s + ride.shake * .35; p.position.x += Math.sin(t * 1.3 + 1) * .010 * s; }
    }
    p.up.set(0, 1, 0); c.up.set(0, 1, 0); const m = this._m ||= new THREE.Matrix4(); m.lookAt(p.position, this.look, p.up); p.quaternion.setFromRotationMatrix(m); if (roll) p.quaternion.multiply((this._q ||= new THREE.Quaternion()).setFromAxisAngle(this._z ||= new THREE.Vector3(0, 0, 1), -roll));
    if (this.fresh) this.fov = fov; this.fov += (fov - this.fov) * ease(dt, 3); this.fresh = false;
    if (this.blend < 1) { this.blend = Math.min(1, this.blend + dt / (calm ? .01 : 1.15)); const k = ss(0, 1, this.blend); c.position.lerpVectors(this.from.p, p.position, k); c.position.y = Math.max(c.position.y, W.heightAt(c.position.x, c.position.z) + .35); c.quaternion.slerpQuaternions(this.from.q, p.quaternion, k); this._fov(this.from.fov + (this.fov - this.from.fov) * k); } else { c.position.copy(p.position); c.quaternion.copy(p.quaternion); this._fov(this.fov); }
  }
  _fov(f) { const c = this.ctx.camera; if (Math.abs(c.fov - f) > .02) { c.fov = f; c.updateProjectionMatrix(); } }
}
