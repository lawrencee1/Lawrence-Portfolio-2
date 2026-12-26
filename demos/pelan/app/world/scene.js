// The garden: a snail in the middle, bare ground around it, and green that spreads as things grow.
import * as THREE from 'three';
import { TAU, clamp, lerp, smooth, damp, noise, ball, col, painted } from './kit.js';
import { grass, daisy, poppy, bell, clover, redcap, bluecap, fern, bush, glow, CREATURES, leafMaterial } from './plants.js';
import { Snail } from './snail.js';
import { Sky } from './sky.js';

const GOLD = 2.399963, FRONT = 0.95, REACH = 1.12; // plants stand in a spiral, like seeds in a sunflower
const rnd = i => { const x = Math.sin(i * 127.1 + 31.7) * 43758.5453; return x - Math.floor(x); };
const groundY = (x, z) => { const r = Math.hypot(x, z); return 0.05 * noise(x * 0.6, z * 0.6) * smooth(0.8, 2.5, r); };
const spot = i => { const a = i * GOLD, r = REACH + 0.34 * Math.sqrt(i) + 0.08 * (rnd(i) - 0.5); return [Math.cos(a) * r, Math.sin(a) * r, r]; };
const FAMILY = [['daisy', 'poppy', 'bell', 'clover'], ['redcap', 'bluecap'], ['fern', 'bush']]; // each habit has its own kind of plant
const HOME = { gembol: [2.5, 2.3], lampu: [-2.2, 2.7], kodok: [-1.25, 3.2], jangkrik: [1.55, 3.6], tua: [2.95, 4.3], awan: [-2.75, 4.4] }; // angle from the front, distance

export class Scene {
  static async open(canvas, o) { const pause = () => new Promise(r => setTimeout(r)), snail = new Snail(); await pause(); return new this(canvas, { ...o, snail }); }

  constructor(canvas, { calm = false, snail }) {
    this.calm = calm; this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap; this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 400); this.time = { value: 0 };
    this.sky = new Sky(this.scene, Math.min(innerWidth, innerHeight) < 700 ? 1024 : 2048);
    this.snail = snail; this.snail.sleep(true, true); this.scene.add(this.snail.group); this.asleep = true;
    this.green = { value: 1.3 }; this.want = 1.3; this.makeGround(); this.makeKinds(); this.makeDrops(); this.makeFlies(); this.makeNap(); this.guests = {};
    this.items = []; this.sprouts = []; this.spin = this.spinV = this.tilt = 0; this.insets = { top: 0, bottom: 0, right: 0 }; this.cover = { top: 0, bottom: 0, right: 0 }; this.look0 = new THREE.Vector3(0, 0.42, 0); this.ratio = Math.min(2, devicePixelRatio || 1); this.running = true;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.touch(); });
    this.drag(canvas); this.resize(); addEventListener('resize', () => this.resize());
  }
  touch() { this.busyTill = performance.now() + 2500; }

  makeGround() {
    const g = new THREE.PlaneGeometry(1, 1, 72, 60), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const a = (P.getX(i) + 0.5) * TAU, r = 90 * Math.pow(P.getY(i) + 0.5, 2.1), x = Math.cos(a) * r, z = Math.sin(a) * r; P.setXYZ(i, x, groundY(x, z), z); }
    g.computeVertexNormals();
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    m.onBeforeCompile = s => {
      s.uniforms.green = this.green;
      s.fragmentShader = 'uniform float green;\n' + s.fragmentShader.replace('#include <map_fragment>', `
        { float r=length(dabP.xz), w=dn(dabP*2.1)*.9+dn(dabP*6.)*.35; float k=smoothstep(green+.55,green-.35,r+(w-.6)*1.1);
          vec3 bare=mix(vec3(.50,.56,.33),vec3(.62,.64,.40),dn(dabP*1.3)), moss=mix(vec3(.24,.45,.13),vec3(.36,.56,.16),dn(dabP*3.));
          diffuseColor.rgb=mix(bare,moss,k); }`);
    };
    const mesh = new THREE.Mesh(g, painted(m, 0.9)); mesh.receiveShadow = true; this.scene.add(mesh);
  }
  makeKinds() {
    const leaf = leafMaterial(this.time), solid = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); this.solid = solid;
    const shine = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#ffd27a', emissiveIntensity: 0.55 });
    this.kinds = { grass: [grass(), leaf], daisy: [daisy(), leaf], poppy: [poppy(), leaf], bell: [bell(), leaf], clover: [clover(), leaf], redcap: [redcap(), solid], bluecap: [bluecap(), solid], fern: [fern(), leaf], bush: [bush(), leaf], glow: [glow(), shine] };
    this.beds = {};
  }

  // What to draw, how big and where. The same place in the garden always gives the same plant.
  look(item) {
    const i = item.at, [x, z, r] = spot(i), a = Math.atan2(z, x), front = Math.cos(a - FRONT), list = FAMILY[item.family ?? 0];
    const kind = item.kind === 'grass' ? 'grass' : item.kind === 'gift' ? 'glow' : list[Math.floor(rnd(i + 0.5) * list.length)];
    let size = { grass: 0.95, daisy: 1.15, poppy: 1.1, bell: 1.2, clover: 1.15, redcap: 0.52, bluecap: 0.5, fern: 0.95, bush: 1, glow: 1.25 }[kind] * (0.82 + 0.4 * rnd(i + 0.2));
    if (front > 0.55 && r < 2.6) size *= 0.66; // nothing tall between you and the snail
    for (const id in this.guests) { const g = this.guests[id].position; if (Math.hypot(g.x - x, g.z - z) < 0.6) size *= 0.45; }
    return { kind, x, z, size, turn: rnd(i + 0.8) * TAU };
  }
  // Puts the whole garden in place. `fresh` is the place of a plant that should grow while you watch.
  plant(items, visitors, fresh = []) {
    this.touch();
    for (const v of visitors) if (!this.guests[v.id]) this.invite(v.id, this.ready);
    for (const id in this.guests) if (!visitors.some(v => v.id === id)) { this.scene.remove(this.guests[id]); this.guests[id].geometry.dispose(); delete this.guests[id]; }
    if (items.some(x => x.at === fresh[0] && x.kind !== 'grass')) { const p = spot(fresh[0]), a = Math.atan2(p[1], p[0]), aside = Math.asin(Math.min(0.5, 0.6 / p[2])), near = [a + aside, a - aside].map(x => FRONT + Math.atan2(Math.sin(x - FRONT), Math.cos(x - FRONT))).sort((x, y) => Math.abs(x - FRONT) - Math.abs(y - FRONT))[0]; this.show = { a: near, x: p[0], z: p[1], t: 0 }; }
    this.items = items; const last = items.at(-1); this.want = 1.45 + (last ? spot(items.reduce((m, x) => Math.max(m, x.at), 0))[2] - 0.35 : 0);
    if (!this.ready) this.green.value = this.want;
    for (const s of this.sprouts) this.scene.remove(s.mesh); this.sprouts = [];
    const beds = {}, o = (this._o ??= new THREE.Object3D());
    for (const item of items) {
      const l = this.look(item);
      if (fresh.includes(item.at) && !this.calm) { const m = new THREE.Mesh(...this.kinds[l.kind]); m.position.set(l.x, groundY(l.x, l.z), l.z); m.rotation.y = l.turn; m.castShadow = true; m.scale.setScalar(0.001); this.scene.add(m); this.sprouts.push({ mesh: m, size: l.size, t: -0.25 - 0.35 * this.sprouts.length }); continue; }
      o.position.set(l.x, groundY(l.x, l.z) - 0.01, l.z); o.rotation.set(0, l.turn, 0); o.scale.setScalar(l.size); o.updateMatrix(); (beds[l.kind] ??= []).push(o.matrix.clone());
    }
    for (const k in this.beds) { this.scene.remove(this.beds[k]); this.beds[k].dispose(); } this.beds = {};
    for (const k in beds) { const m = new THREE.InstancedMesh(...this.kinds[k], beds[k].length); beds[k].forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = true; m.receiveShadow = true; m.computeBoundingSphere(); this.beds[k] = m; this.scene.add(m); }
    this.ready = true;
  }
  invite(id, arriving) {
    const [a, r] = HOME[id], t = FRONT + a, m = new THREE.Mesh(CREATURES[id](), this.solid), x = Math.cos(t) * r, z = Math.sin(t) * r; m.position.set(x, groundY(x, z), z); m.rotation.y = Math.PI / 2 - FRONT; m.castShadow = true;
    m.userData.size = id === 'tua' ? 1.05 : 0.9; m.userData.t = arriving && !this.calm ? -1.2 : 9; m.scale.setScalar(arriving && !this.calm ? 0.001 : m.userData.size); this.guests[id] = m; this.scene.add(m);
  }
  wake(on, now) { this.touch(); this.asleep = !on; this.snail.sleep(!on, now || this.calm); }
  cheer() { this.touch(); if (this.calm) return; this.snail.cheer(); for (const d of this.dropAt) { const a = Math.random() * TAU, f = 0.4 + Math.random(); d.p.set(0, 0.5, 0); d.v.set(Math.cos(a) * f, 1.7 + Math.random() * 1.8, Math.sin(a) * f); d.t = 0; d.s = 0.02 + Math.random() * 0.03; } this.drops.visible = true; }
  setInsets(i) { this.touch(); Object.assign(this.insets, i); if (!this.cam) Object.assign(this.cover, this.insets); }
  resize() { this.w = innerWidth; this.h = innerHeight; this.drawn = 0; this.touch(); this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(this.w, this.h, false); this.camera.aspect = this.w / this.h; this.sky.starU.px.value = this.ratio; }
  drag(el) {
    let id = null, x = 0, y = 0;
    el.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; x = e.clientX; y = e.clientY; el.setPointerCapture(id); this.held = true; });
    el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; this.spinV = (e.clientX - x) * 0.006; this.spin += this.spinV; this.tilt = clamp(this.tilt + (e.clientY - y) * 0.004, -0.15, 0.6); x = e.clientX; y = e.clientY; });
    const up = e => { if (e.pointerId === id) { id = null; this.held = false; this.touch(); } }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }

  makeDrops() { this.drops = new THREE.InstancedMesh(ball(8, 6), new THREE.MeshPhysicalMaterial({ color: '#9fe4ff', roughness: 0.05, clearcoat: 1, emissive: '#2aa0d8', emissiveIntensity: 0.35 }), 30); this.dropAt = Array.from({ length: 30 }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), t: 9, s: 0 })); this.drops.frustumCulled = false; this.drops.visible = false; this.scene.add(this.drops); }
  makeFlies() {
    const n = 46, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('s', new THREE.BufferAttribute(Float32Array.from({ length: n }, (_, i) => i / n), 1)); this.flyU = { on: { value: 0 }, time: this.time, px: { value: 1 } };
    this.flies = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.flyU,
      vertexShader: 'attribute float s; uniform float time,px; varying float a; void main(){ float k=s*97.; vec3 p=vec3(sin(k*1.7+time*.23)*4.2,.35+1.3*fract(k*.37)+.25*sin(time*.7+k),cos(k*2.3+time*.19)*4.2); a=pow(.5+.5*sin(time*(1.2+s)+k*4.),3.); vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=px*80./-m.z; }',
      fragmentShader: 'uniform float on; varying float a; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(1.,.93,.55,on*a*(smoothstep(1.,0.,d)*.35+smoothstep(.28,.1,d))); }' }));
    this.flies.frustumCulled = false; this.scene.add(this.flies);
  }
  makeNap() {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 64; g.font = '52px "Bagel Fat One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.lineJoin = 'round'; g.strokeStyle = '#1b2350'; g.strokeText('Z', 32, 34); g.fillStyle = '#fff'; g.fillText('Z', 32, 34);
    const map = new THREE.CanvasTexture(c); this.zs = [0, 1, 2].map(i => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0 })); s.userData.i = i; this.scene.add(s); return s; });
  }

  frame(now) {
    if (!this.running || this.lost) return;
    this.adapt(Math.min(0.25, (now - (this.tick || now)) / 1000)); this.tick = now;
    const busy = performance.now() < (this.busyTill || 0) || this.held || !this.cam || this.drops.visible || this.sprouts.length > 0 || !!this.show || Math.abs(this.want - this.green.value) > 0.01;
    if (!busy && (this.calm || now - (this.drawn || 0) < 31)) return; // idle: half speed, or a still picture with less motion
    this.drawn = now; const dt = Math.min(0.1, (now - (this.last || now)) / 1000); this.last = now;
    const t = (this.time.value += this.calm ? 0 : dt), s = this.snail; s.still = this.calm; s.update(dt); s.group.rotation.y = Math.PI / 2 - FRONT - 0.62;
    this.green.value = this.calm ? this.want : damp(this.green.value, this.want, 1.6, dt);
    let grown = false;
    for (const p of this.sprouts) { p.t += dt; const k = clamp(p.t / 0.9), e = k <= 0 ? 0.001 : 1 + Math.pow(2, -9 * k) * Math.sin((k * 9 - 0.75) * TAU / 3) * -1; p.mesh.scale.set(p.size * e, p.size * e, p.size * e); if (p.t > 1.1) grown = true; }
    if (grown && this.sprouts.every(p => p.t > 1.1)) this.plant(this.items, Object.keys(this.guests).map(id => ({ id })));
    for (const id in this.guests) { const g = this.guests[id], u = g.userData; u.t += dt; if (u.t < 1.5) g.scale.setScalar(Math.max(0.001, u.size * smooth(0, 0.7, u.t))); const fly = id === 'awan' || id === 'lampu'; g.position.y = groundY(g.position.x, g.position.z) + (fly ? 0.12 + 0.07 * Math.sin(t * 1.7) : 0.025 * Math.max(0, Math.sin(t * 0.9 + g.position.x * 3) - 0.7)); g.scale.y = g.scale.x * (1 + 0.02 * Math.sin(t * 2 + g.position.z)); }

    for (const k in this.cover) this.cover[k] = this.calm ? this.insets[k] : damp(this.cover[k], this.insets[k], 6, dt);
    const clear = Math.max(140, this.h - this.cover.top - this.cover.bottom), fit = this.h / clear, wide = clamp((this.w - this.cover.right) / clear, 0.45, 2.2), size = this.green.value;
    const far = (3.35 + 1.1 * Math.min(3.2, size - 1.3)) * fit * Math.max(1, 1.08 / wide), up = 0.13 + 0.042 * Math.min(6, size - 1.3) + this.tilt * 0.6, sh = this.show, a = (sh ? sh.a : FRONT) - this.spin; if (sh && (sh.t += dt) > 3) this.show = null;
    // While something grows the view turns to it. Plants far out pull the view further.
    const c = (this.cam ??= { d: far, up, a }), k = this.calm ? 1 : 1 - Math.exp(-(this.held ? 14 : 2.6) * dt); c.d = lerp(c.d, far, k); c.up = lerp(c.up, clamp(up, 0.05, 1.1), k); c.a = lerp(c.a, a, k);
    if (!this.held) { this.spin += this.spinV; this.spinV *= Math.exp(-4 * dt); this.spin = damp(this.spin, 0, 0.5, dt); this.tilt = damp(this.tilt, 0, 0.5, dt); }
    const y = 0.42; const L = this.look0, lk = sh ? clamp(0.34 + (Math.hypot(sh.x, sh.z) - 5) * 0.07, 0.34, 0.66) : 0; L.x = lerp(L.x, sh ? sh.x * lk : 0, k); L.z = lerp(L.z, sh ? sh.z * lk : 0, k); this.camera.position.set(L.x + Math.cos(c.a) * Math.cos(c.up) * c.d, y + Math.sin(c.up) * c.d, L.z + Math.sin(c.a) * Math.cos(c.up) * c.d); this.camera.lookAt(L.x, y, L.z);
    this.camera.setViewOffset(this.w, this.h, this.cover.right / 2, (this.cover.bottom - this.cover.top) / 2, this.w, this.h);
    const d = new Date(), hour = this.hour ?? d.getHours() + d.getMinutes() / 60; this.sky.setHour(hour, c.a, c.a); this.scene.fog.near = c.d * 0.95 + size * 0.5; this.scene.fog.far = c.d + size * 1.2 + 9;
    this.flyU.on.value = this.sky.night; this.flies.visible = this.sky.night > 0.05; this.flyU.px.value = this.ratio;
    if (this.drops.visible) { const o = this._o; let live = false; this.dropAt.forEach((d, i) => { d.t += dt; d.v.y -= 6.5 * dt; d.p.addScaledVector(d.v, dt); if (d.t < 1.25) live = true; o.position.copy(d.p); o.rotation.set(0, 0, 0); o.scale.setScalar(Math.max(1e-4, d.s * smooth(1.25, 0.7, d.t))); o.updateMatrix(); this.drops.setMatrixAt(i, o.matrix); }); this.drops.instanceMatrix.needsUpdate = true; this.drops.visible = live; }
    const big = clamp(c.d / 5, 1, 1.6); this.zs.forEach(z => { const f = (t * 0.3 + z.userData.i / 3) % 1, away = -(0.15 + f * 0.55) * big; z.position.set(Math.cos(c.a + 1.6) * away, 0.9 + f * 0.95 * big, Math.sin(c.a + 1.6) * away); z.scale.setScalar((0.12 + f * 0.16) * big); z.material.opacity = s.tuck * (this.calm ? 0.9 : Math.sin(f * Math.PI)); z.visible = s.tuck > 0.05; });
    this.beat = (this.beat || 0) + 1; this.renderer.shadowMap.autoUpdate = false; if (busy || this.beat % 3 === 0) this.renderer.shadowMap.needsUpdate = true;
    this.sky.follow(this._mid ??= new THREE.Vector3(), Math.min(11, size + 1.6), this.camera, t); this.renderer.render(this.scene, this.camera);
  }
  // Lowers the sharpness by itself on slow phones, and takes it back when that did not help.
  adapt(dt) {
    if (this.hold || dt <= 0 || dt > 0.24) return;
    this.slow = this.slow ? lerp(this.slow, dt, 0.04) : dt; this.frames = (this.frames || 0) + 1; if (this.frames < 90 || this.slow < 1 / 36) return; this.frames = 0;
    if (this.before && this.slow > this.before * 0.92) { this.ratio = this.wasRatio; this.hold = true; this.resize(); return; }
    if (this.ratio <= 1) return; this.before = this.slow; this.wasRatio = this.ratio; this.ratio = Math.max(1, this.ratio * 0.8); this.resize();
  }
  start() { const loop = n => { requestAnimationFrame(loop); this.frame(n); }; requestAnimationFrame(loop); }
}
