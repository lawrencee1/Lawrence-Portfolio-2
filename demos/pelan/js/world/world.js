// Puts the mountain, the snail and the sky together, and moves the camera between the screens.
import * as THREE from 'three';
import { TAU, clamp, lerp, smooth, damp, ball, col } from './kit.js';
import { makeMountain, makeTrail, onPath, heading, slope, stepsToU, uToSteps, trailOff, LENGTH, TOP } from './mountain.js';
import { makeProps } from './props.js';
import { Snail, TRAILS } from './snail.js';
import { Sky } from './sky.js';
import { MOUNTAIN, STOPS } from '../content.js';

const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));

export class World {
  // Building the mountain takes a moment on a phone. The pauses let taps through in between.
  static async open(canvas, { calm = false } = {}) {
    const pause = () => new Promise(r => setTimeout(r)), time = { value: 0 }, parts = { time };
    parts.mountain = makeMountain(); await pause(); parts.props = makeProps(time); await pause(); parts.trail = makeTrail(); parts.snail = new Snail(); await pause();
    return new this(canvas, { calm, parts });
  }
  constructor(canvas, { calm, parts }) {
    this.calm = calm;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 400);
    this.time = parts.time;
    this.sky = new Sky(this.scene, Math.min(innerWidth, innerHeight) < 700 ? 1024 : 2048);
    this.props = parts.props; this.trail = parts.trail; this.snail = parts.snail;
    this.scene.add(parts.mountain, this.props.group, this.trail, this.snail.group);
    this.makeFog(); this.makeDrops(); this.makeFlies(); this.makeNap();
    this.steps = 0; this.shown = 0; this.mode = 'today'; this.tourAt = 0; this.spin = 0; this.spinV = 0; this.tilt = 0; this.zoom = 1;
    this.insets = { top: 0, right: 0, bottom: 0, left: 0 }; this.cover = { ...this.insets };
    this.mist = 0; this.mistNow = 0; this.focusOn = 0;
    this.cam = null; this.ratio = Math.min(2, devicePixelRatio || 1); this.slow = 0; this.running = true;
    // With less motion the scene is a still picture. It is drawn only for a moment after something changes.
    for (const k of ['crawl', 'place', 'setMode', 'setInsets', 'dress', 'sleep', 'cheer', 'setRings', 'tour', 'resize']) { const f = this[k]; this[k] = (...a) => { this.touch(); return f.apply(this, a); }; }
    this.hour = null; this.setHour();
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.touch(); this.onrestore?.(); });
    this.drag(canvas); this.resize();
    addEventListener('resize', () => this.resize());
  }

  // ---- what the screens can ask for ----
  dress(w) {
    this.snail.dress(w);
    if (w.trail) { const [a, b] = TRAILS[w.trail] || TRAILS.silver, u = this.trail.material.uniforms; u.a.value.set(a); u.b.value.set(b); u.rainbow.value = w.trail === 'rainbow' ? 1 : 0; }
  }
  setRings(n) { this.snail.size = 1 + Math.min(0.28, (n - 1) * 0.02); }
  place(steps) { this.steps = this.shown = steps; }
  crawl(steps) { this.steps = steps; if (this.calm) this.shown = steps; }
  setMode(mode) { if (mode !== this.mode) { this.mode = mode; this.spin = this.spinV = this.tilt = 0; this.zoom = 1; } }
  setInsets(i) { Object.assign(this.insets, i); if (!this.cam) Object.assign(this.cover, this.insets); }
  setHour(h) { this.fixedHour = h; }
  setMist(x) { if (Math.abs(x - this.mist) > 0.01) { this.touch(); this.mist = x; } }
  touch() { this.busyTill = performance.now() + 2500; }
  tour(p) { this.tourAt = clamp(p); this.snail.wantTuck = p > 0.37 && p < 0.5 ? 1 : 0; this.mist = 0.55 * smooth(0.5, 0.55, p) * (1 - smooth(0.6, 0.68, p)); }
  sleep(on, now) { this.snail.sleep(on, now); this.napping = on; }
  cheer() { this.snail.cheer(); this.burst(); }

  resize() {
    const w = innerWidth, h = innerHeight; this.w = w; this.h = h; this.drawn = 0; // the next frame must be drawn, a resized canvas is empty
    this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.sky.starU.px.value = this.ratio;
  }

  drag(el) {
    const touch = new Map(); let gap = 0;
    el.addEventListener('pointerdown', e => { touch.set(e.pointerId, [e.clientX, e.clientY]); el.setPointerCapture(e.pointerId); this.held = true; });
    el.addEventListener('pointermove', e => {
      const was = touch.get(e.pointerId); if (!was) return;
      const dx = e.clientX - was[0], dy = e.clientY - was[1]; touch.set(e.pointerId, [e.clientX, e.clientY]);
      if (this.mode === 'tour') return;
      if (touch.size === 2) { const [a, b] = [...touch.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) this.zoom = clamp(this.zoom * gap / d, 0.45, 1.25); gap = d; return; }
      this.spinV = dx * 0.006; this.spin += this.spinV; this.tilt = clamp(this.tilt + dy * 0.004, -0.35, 0.6);
    });
    const up = e => { touch.delete(e.pointerId); gap = 0; if (!touch.size) this.held = false; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => { if (this.mode === 'climb') { this.zoom = clamp(this.zoom * Math.exp(e.deltaY * 0.001), 0.45, 1.25); e.preventDefault(); } }, { passive: false });
  }

  // ---- extras ----
  makeFog() {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 128;
    const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(0.5, 'rgba(255,255,255,.38)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    const map = new THREE.CanvasTexture(c); this.fogs = [];
    for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false, opacity: 0, fog: false })); s.userData = { a: i * 2.4, d: 0.9 + (i % 9) * 0.42, y: 0.15 + (i * 7 % 10) / 10 * 1.7, s: 2.2 + (i * 5 % 7) * 0.36, at: (i * 5 % 14) / 14 }; s.renderOrder = 5; this.fogs.push(s); this.scene.add(s); }
  }
  makeDrops() {
    this.drops = new THREE.InstancedMesh(ball(8, 6), new THREE.MeshPhysicalMaterial({ color: '#9fe4ff', roughness: 0.05, clearcoat: 1, emissive: '#2aa0d8', emissiveIntensity: 0.35 }), 40);
    this.dropAt = Array.from({ length: 40 }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), t: 9, s: 0 })); this.drops.frustumCulled = false; this.drops.visible = false; this.scene.add(this.drops);
  }
  burst() {
    if (this.calm) return;
    for (const d of this.dropAt) { const a = Math.random() * TAU, f = 0.5 + Math.random() * 1.1; d.p.copy(this.snail.group.position).add(new THREE.Vector3(0, 0.45, 0)); d.v.set(Math.cos(a) * f, 1.8 + Math.random() * 1.9, Math.sin(a) * f); d.t = 0; d.s = 0.02 + Math.random() * 0.035; }
    this.drops.visible = true;
  }
  makeFlies() {
    const n = 60, pos = new Float32Array(n * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('s', new THREE.BufferAttribute(Float32Array.from({ length: n }, (_, i) => i / n), 1));
    this.flyU = { on: { value: 0 }, time: this.time, px: { value: this.ratio || 1 } };
    this.flies = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.flyU,
      vertexShader: 'attribute float s; uniform float time,px; varying float a; void main(){ float k=s*97.; vec3 p=vec3(sin(k*1.7+time*.23)*3.4,.35+1.4*fract(k*.37)+.25*sin(time*.7+k),cos(k*2.3+time*.19)*3.4); a=pow(.5+.5*sin(time*(1.2+s)+k*4.),3.); vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=px*70./-m.z; }',
      fragmentShader: 'uniform float on; varying float a; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(1.,.93,.55,on*a*(smoothstep(1.,0.,d)*.35+smoothstep(.28,.1,d))); }' }));
    this.flies.frustumCulled = false; this.scene.add(this.flies);
  }
  makeNap() {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 64; g.font = '52px "Bagel Fat One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.lineJoin = 'round'; g.strokeStyle = '#1b2350'; g.strokeText('Z', 32, 34); g.fillStyle = '#fff'; g.fillText('Z', 32, 34);
    const map = new THREE.CanvasTexture(c); this.zs = [0, 1, 2].map(i => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0 })); s.userData.i = i; this.snail.group.add(s); return s; });
  }

  // Where each screen puts the camera, relative to the snail or the mountain.
  view() {
    const u = stepsToU(this.shown), p = this.snail.group.position, cx = this.w - this.cover.left - this.cover.right, cy = this.h - this.cover.top - this.cover.bottom;
    const fit = this.h / Math.max(120, cy) , wide = clamp(cx / cy, 0.45, 2.2), room = fit * Math.max(1, 1.12 / wide); // keep the subject inside the part that is not covered
    const v = { a: u, r: 0, y: 0, look: new THREE.Vector3(), fov: 34, shadow: 5, near: 9, far: 60 };
    const orbit = (centre, angle, tilt, dist) => { v.eye = new THREE.Vector3(centre.x + Math.cos(angle) * Math.cos(tilt) * dist, centre.y + Math.sin(tilt) * dist, centre.z + Math.sin(angle) * Math.cos(tilt) * dist); v.look.copy(centre); };
    const mid = new THREE.Vector3(p.x, p.y + 0.48, p.z), nose = Math.PI / 2 - heading(u);
    if (this.mode === 'today') orbit(mid, nose - 0.55 - this.spin, 0.13 + this.tilt * 0.6, 3.9 * room * this.zoom);
    if (this.mode === 'focus') { orbit(mid, u + 0.75 - this.spin + 0.12 * Math.sin(this.time.value * 0.05), 0.15 + this.tilt * 0.6, 4.6 * room * this.zoom); v.near = 5; v.far = 34; }
    if (this.mode === 'shell') { orbit(new THREE.Vector3(p.x, p.y + 0.46, p.z), nose - 0.7 - this.spin, 0.12 + this.tilt * 0.5, 3.6 * room * this.zoom); }
    if (this.mode === 'climb') { orbit(new THREE.Vector3(0, 7.6, 0), u + 0.45 - this.spin, 0.26 + this.tilt * 0.6, 50 * fit * Math.max(1, 1.02 / wide) * this.zoom); v.shadow = 26; v.near = 60 * fit; v.far = 170 * fit; }
    if (this.mode === 'tour') {
      const t = this.tourAt, far = Math.sin(Math.PI * smooth(0.03, 0.2, t)) * 1.5 + 3.2 * smooth(0.12, 0.3, t) - 1.2 * smooth(0.5, 0.7, t), end = smooth(0.87, 1, t);
      orbit(mid, nose - lerp(0.6, 0.85, smooth(0, 0.3, t)) , lerp(0.1, 0.2, smooth(0, 0.3, t)), (4.1 + far) * room);
      if (end > 0) { const e = v.eye.clone(), l = v.look.clone(), a = u + 0.5; orbit(new THREE.Vector3(0, 8.4, 0), a, 0.2, 50 * fit * Math.max(1, 1.02 / wide)); const ang = Math.atan2(e.z, e.x), q = ang + wrapAngle(a - ang) * end, r = lerp(Math.hypot(e.x, e.z), Math.hypot(v.eye.x, v.eye.z), end * end); v.eye.set(Math.cos(q) * r, lerp(e.y, v.eye.y, end), Math.sin(q) * r); v.look.lerpVectors(l, v.look, end); v.shadow = lerp(5, 26, end); v.near = lerp(9, 60 * fit, end); v.far = lerp(60, 170 * fit, end); }
    }
    return v;
  }

  // ---- every frame ----
  frame(now) {
    if (!this.running || this.lost) return;
    this.adapt(Math.min(0.25, (now - (this.tick || now)) / 1000)); this.tick = now;
    // Full speed while something happens, half speed when idle, a quarter in a long quiet focus session.
    const quiet = performance.now() - (this.busyTill || 0), busy = quiet < 0 || this.held || this.jump || this.whole || this.drops.visible || Math.abs(this.steps - this.shown) > 0.05;
    if (!busy && now - (this.drawn || 0) < (this.focusOn && quiet > 6e4 ? 64 : 31)) return;
    if (this.calm && !busy) return;
    this.drawn = now;
    const raw = Math.min(0.25, (now - (this.last || now)) / 1000), dt = Math.min(0.1, raw); this.last = now;
    const t = (this.time.value += this.calm ? 0 : dt); this.snail.still = this.calm;

    // walking
    if (this.mode === 'tour') { this.shown = damp(this.shown, lerp(70, MOUNTAIN - 30, smooth(0, 0.9, this.tourAt) * 0.5 + clamp(this.tourAt / 0.9) * 0.5), this.calm ? 40 : 4, dt); }
    const gap = this.mode === 'tour' ? (this.shown - (this.was ?? this.shown)) / Math.max(dt, 1e-3) : this.steps - this.shown;
    if (this.mode !== 'tour') { const speed = clamp(Math.abs(gap) * 0.9, 7, 260) * dt; this.shown = Math.abs(gap) <= speed ? this.steps : this.shown + Math.sign(gap) * speed; }
    this.was = this.shown;
    this.snail.moving = damp(this.snail.moving, Math.abs(gap) > 0.05 ? 1 : this.focusOn, 5, dt);
    const u = stepsToU(this.shown), s = this.snail.group;
    onPath(u, trailOff(u), s.position); s.position.y -= 0.03; s.rotation.set(-Math.atan(slope(u)), heading(u), 0, 'YXZ');
    this.snail.update(dt);
    this.trail.material.uniforms.end.value = Math.max(0, this.shown / MOUNTAIN * LENGTH - 0.25); this.trail.material.uniforms.time.value = t;
    this.props.drifting(t, this.cam?.a);
    for (const id in this.props.stops) { const x = this.props.stops[id]; if (x.stop.kind === 'friend') { const near = clamp(1 - Math.abs(this.shown - x.stop.at) / 120); x.mesh.position.y = (id === 'awan' || id === 'lampu' ? 0.07 * Math.sin(t * 1.8) : 0.03 * near * Math.abs(Math.sin(t * 3.2))); x.mesh.scale.y = 1 + 0.02 * Math.sin(t * 2.1); } }

    // light
    const clock = new Date(), hour = this.fixedHour ?? clock.getHours() + clock.getMinutes() / 60;
    for (const k in this.cover) this.cover[k] = damp(this.cover[k], this.insets[k], 6, dt);
    const v = this.view();
    // The camera swings around the mountain instead of cutting through it.
    const want = { a: Math.atan2(v.eye.z, v.eye.x), r: Math.hypot(v.eye.x, v.eye.z), y: v.eye.y, look: v.look, shadow: v.shadow, near: v.near, far: v.far };
    if (!this.cam || this.jump) { this.cam = { ...want, look: v.look.clone() }; this.jump = false; }
    const c = this.cam, rate = this.held ? 14 : this.mode === 'tour' ? 5 : 3.2, k = this.calm ? 1 : 1 - Math.exp(-rate * dt);
    c.a += wrapAngle(want.a - c.a) * k; c.r = lerp(c.r, want.r, k); c.y = lerp(c.y, want.y, k); c.look.lerp(want.look, k); c.near = lerp(c.near, want.near, k); c.far = lerp(c.far, want.far, k); c.shadow = Math.abs(c.shadow - want.shadow) < 0.5 ? want.shadow : lerp(c.shadow, want.shadow, k);
    if (!this.held) { this.spin += this.spinV; this.spinV *= Math.exp(-4 * dt); if (this.mode === 'climb' && !this.calm) this.spin -= dt * 0.012; }
    this.camera.position.set(Math.cos(c.a) * c.r, Math.max(0.35, c.y), Math.sin(c.a) * c.r); this.camera.lookAt(c.look);
    const dx = (this.cover.right - this.cover.left) / 2, dy = (this.cover.bottom - this.cover.top) / 2;
    this.camera.setViewOffset(this.w, this.h, dx, dy, this.w, this.h);

    this.sky.setHour(hour, c.a, Math.atan2(this.camera.position.z - c.look.z, this.camera.position.x - c.look.x));
    this.mistNow = damp(this.mistNow, this.mist, 1.4, dt);
    const m = this.mistNow, F = this.scene.fog; F.near = lerp(c.near, 0.5, m); F.far = lerp(c.far, 11, m); this.sky.uniforms.haze.value = m * 0.92;
    const face = this.scene.fog.color;
    this.fogs.forEach((f, i) => { const d = f.userData, a = d.a + t * 0.035 * (i % 2 ? 1 : -1), on = smooth(d.at * 0.75, d.at * 0.75 + 0.25, m); f.visible = on > 0.01; if (!f.visible) return; const away = (1 - on) * 2.2; f.position.set(s.position.x + Math.cos(a) * (d.d + away), s.position.y + d.y + away * 0.3, s.position.z + Math.sin(a) * (d.d + away)); f.scale.setScalar(d.s); f.material.opacity = on * 0.5; f.material.color.copy(face).lerp(col('#ffffff'), 0.35 * (1 - this.sky.night)); });
    this.flies.position.copy(s.position); this.flyU.on.value = this.sky.night * (1 - m); this.flies.visible = this.sky.night > 0.05; this.flyU.px.value = this.ratio;
    this.props.puffMaterial.emissiveIntensity = lerp(0.45, 0.12, this.sky.night);
    this.trail.material.uniforms.light.value = lerp(1, 0.8, this.sky.night);

    if (this.drops.visible) { const o = this._o ??= new THREE.Object3D(); let live = false; this.dropAt.forEach((d, i) => { d.t += dt; d.v.y -= 6.5 * dt; d.p.addScaledVector(d.v, dt); const size = d.s * smooth(1.25, 0.7, d.t); if (d.t < 1.25) live = true; o.position.copy(d.p); o.scale.setScalar(Math.max(1e-4, size)); o.updateMatrix(); this.drops.setMatrixAt(i, o.matrix); }); this.drops.instanceMatrix.needsUpdate = true; this.drops.visible = live; }
    this.zs.forEach(z => { const f = (t * 0.32 + z.userData.i / 3) % 1, on = this.snail.tuck; z.position.set(0.18 + f * 0.35, 0.72 + f * 0.75, 0.05); z.scale.setScalar(0.2 + f * 0.24); z.material.opacity = on * Math.sin(f * Math.PI) * 0.95; z.visible = on > 0.05; });

    // Shadows over the whole mountain barely move, so they are redrawn less often.
    const S = this.renderer.shadowMap; S.autoUpdate = !!this.whole || !!this.held; if (!S.autoUpdate && (this.beat = (this.beat || 0) + 1) % (c.shadow < 12 ? 2 : 4) === 0) S.needsUpdate = true;
    this.sky.follow(c.shadow > 12 ? this._mid ??= new THREE.Vector3(0, 6, 0) : s.position, c.shadow, this.camera, t);
    // The part behind the panel is never seen, so it is not drawn.
    const hidden = this.whole || this.mode === 'tour' ? 0 : Math.floor(Math.max(0, Math.min(this.cover.bottom, this.insets.bottom) - 60)); this.renderer.setScissorTest(hidden > 0); if (hidden) this.renderer.setScissor(0, hidden, this.w, this.h - hidden);
    this.renderer.render(this.scene, this.camera);
    this.onframe?.(this);
  }

  // Lowers the sharpness by itself on slow phones.
  adapt(dt) {
    if (this.hold || dt <= 0 || dt > 0.24) return;
    this.slow = this.slow ? lerp(this.slow, dt, 0.04) : dt; this.frames = (this.frames || 0) + 1;
    if (this.frames < 90 || this.slow < 1 / 36) return;
    this.frames = 0;
    if (this.before && this.slow > this.before * 0.92) { this.ratio = this.wasRatio; this.hold = true; this.resize(); return; } // it did not help, so pixels are not the limit (battery saver, for one)
    if (this.ratio <= 1) return;
    this.before = this.slow; this.wasRatio = this.ratio; this.ratio = Math.max(1, this.ratio * 0.8); this.resize();
  }

  // Screen position of a stop, and whether it faces the camera. Used for the pins on the map.
  pin(id, up = 1.1) {
    const x = this.props.stops[id], p = (this._p ??= new THREE.Vector3()).copy(x.group.position); p.y += up;
    const a = Math.atan2(p.z, p.x), face = Math.cos(a - this.cam.a) * Math.hypot(p.x, p.z) + (x.stop.kind === 'summit' ? 9 : 0);
    p.project(this.camera);
    return { x: (p.x + 1) / 2 * this.w, y: (1 - p.y) / 2 * this.h, front: face > 0.4 };
  }
  snailPin(up = 1.25) { const p = (this._q ??= new THREE.Vector3()).copy(this.snail.group.position); p.y += up; const a = Math.atan2(p.z, p.x), face = Math.cos(a - this.cam.a); p.project(this.camera); return { x: (p.x + 1) / 2 * this.w, y: (1 - p.y) / 2 * this.h, front: face > 0.02 }; }
  // A small picture of one thing (a shell, a hat, a find), drawn with the same renderer.
  thumb(mesh, { size = 192, tilt = 0.25, turn = 0.6, zoom = 1 } = {}) {
    const s = this._ts ??= (() => { const x = new THREE.Scene(), d = new THREE.DirectionalLight('#fff4dd', 2.3), h = new THREE.HemisphereLight('#eaf4ff', '#b89a86', 1.5); d.position.set(2, 3, 3); x.add(d, h); return x; })();
    const rt = new THREE.WebGLRenderTarget(size, size, { samples: 4, colorSpace: THREE.SRGBColorSpace }), cam = new THREE.PerspectiveCamera(24, 1, 0.01, 50), hold = new THREE.Group();
    hold.add(mesh); s.add(hold); const box = new THREE.Box3().setFromObject(hold), mid = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
    const d = r / Math.sin(0.2) / zoom; cam.position.set(mid.x + Math.sin(turn) * Math.cos(tilt) * d, mid.y + Math.sin(tilt) * d, mid.z + Math.cos(turn) * Math.cos(tilt) * d); cam.lookAt(mid);
    const old = this.renderer.getRenderTarget(), alpha = this.renderer.getClearAlpha(), color = this.renderer.getClearColor(new THREE.Color());
    this.renderer.setRenderTarget(rt); this.renderer.setClearColor(0, 0); this.renderer.clear(); this.renderer.render(s, cam);
    const px = new Uint8Array(size * size * 4); this.renderer.readRenderTargetPixels(rt, 0, 0, size, size, px);
    this.renderer.setRenderTarget(old); this.renderer.setClearColor(color, alpha); s.remove(hold); rt.dispose();
    const c = document.createElement('canvas'), g = c.getContext('2d'), img = g.createImageData(size, size); c.width = c.height = size;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const a = ((size - 1 - y) * size + x) * 4, b = (y * size + x) * 4, al = px[a + 3]; for (let k = 0; k < 3; k++) img.data[b + k] = al ? Math.min(255, px[a + k] * 255 / al) : 0; img.data[b + 3] = al; }
    g.putImageData(img, 0, 0);
    // Crop to the thing itself, so flat and tall things fill their picture equally.
    let x0 = size, y0 = size, x1 = 0, y1 = 0; for (let i = 3, n = 0; i < img.data.length; i += 4, n++) if (img.data[i] > 8) { const x = n % size, y = (n / size) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, k = size * 0.92 / Math.max(w, h), o = document.createElement('canvas'); if (w < 2 || h < 2) return c; o.width = o.height = size;
    const q = o.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(c, x0, y0, w, h, (size - w * k) / 2, (size - h * k) / 2, w * k, h * k); return o;
  }
  // One still of the scene at a given size, for the postcard.
  capture(w, h) {
    const keep = [this.w, this.h, this.ratio, { ...this.cover }, this.mode, this.spin, this.tilt, this.zoom], el = this.renderer.domElement;
    this.renderer.setPixelRatio(1); this.renderer.setSize(w, h, false); this.w = w; this.h = h; this.camera.aspect = w / h;
    this.mode = 'today'; this.spin = this.tilt = 0; this.zoom = 1; Object.assign(this.cover, { top: h * 0.16, bottom: h * 0.2, left: 0, right: 0 }); const ins = { ...this.insets }; Object.assign(this.insets, this.cover); const cam = this.cam; this.jump = true;
    this.renderStill(); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(el, 0, 0);
    [this.w, this.h, this.ratio, , this.mode, this.spin, this.tilt, this.zoom] = keep; Object.assign(this.cover, keep[3]); Object.assign(this.insets, ins); this.cam = cam; this.resize(); this.renderStill();
    return c;
  }
  renderStill() { this.whole = true; const n = this.last || performance.now(), f = this.onframe; this.onframe = null; this.frame(n); this.last = n; this.onframe = f; this.whole = false; }
  start() { const loop = n => { this.raf = requestAnimationFrame(loop); this.frame(n); }; this.raf = requestAnimationFrame(loop); }
}
