// Puts the ride on the screen: the camera that backs away as you grow, the leaning tower, people, falling things, and what flies up there.
import { G, THREE, ball, bent, cone, crowd, mesh, part, tube } from './kit.js';
import { MAKE, VEHICLE, arrow, astro, balloon, bead, bird, flag, mood, moonball, person, plane, puffs, ringed, sat, shuttle, snakeHead, ufo } from './models.js';
import { World } from './world.js';
import { STUFF } from '../stuff.js';

const V = () => new THREE.Vector3(), ease = (k) => k * k * (3 - 2 * k), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const SHIRTS = ['#ff2e7e', '#17a84a', '#ff8a1f', '#a06be8', '#35b8f0', '#ffd21f'], CLOTHS = ['#2456e0', '#ea2a2a', '#17b3a3', '#7c4a2a'], HATS = ['', 'cone', 'scarf', 'cap', 'bun'];

export class Show {
  constructor(canvas) {
    const r = this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; this.quality = 2;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(38, 1, 0.5, 260);
    this.world = new World(this.scene);
    this.garage = {}; this.bike = this.vehicle('scooter');
    this.tower = []; this.loose = []; this.bits(); this.shake = 0; this.calm = false; this.H = 2.4; this.beam = this.makeBeam(); this.look = V(); this.hint = arrow(); this.hint.visible = false; this.scene.add(this.hint); this.coil = crowd(bead(), 150, { shade: true }); this.scene.add(this.coil); this.coilHead = snakeHead(); this.coilHead.visible = false; this.scene.add(this.coilHead); this.saucer = ufo(); this.saucer.visible = false; this.scene.add(this.saucer); this.saucerY = 0; this.resize();
  }
  resize() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
    this.gl.setPixelRatio(Math.min(devicePixelRatio || 1, [1, 1.35, 2][this.quality])); this.gl.setSize(w, h, false);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); G.uAspect.value = w / h; G.uLine.value = clamp(3.4 / h, 0.0032, 0.0062); this.w = w; this.h = h;
  }
  lower() { if (!this.quality) return; this.quality--; if (!this.quality) { this.gl.shadowMap.enabled = false; this.world.sun.castShadow = false; this.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); } this.resize(); }

  vehicle(kind) { for (const g of Object.values(this.garage)) g.root.visible = false; if (!this.garage[kind]) { this.garage[kind] = VEHICLE[kind](); this.scene.add(this.garage[kind].root); } this.garage[kind].root.visible = true; return this.garage[kind]; }
  start(ride, route, opts) {
    for (const o of [...this.tower, ...this.loose]) this.scene.remove(o.root);
    this.tower = []; this.loose = []; this.guests = []; this.H = ride.tall + 0.6; this.over = null; this.pr = opts?.tall || 0; this.beaten = false; this.source = null; this.stage = 'ride'; this.close = 1;
    this.bike = this.vehicle(ride.kind);
    this.world.reset(route, opts); this.sync(ride, true); this.look.set(0, 1.4, 0);
  }

  bits() {
    const n = 220, m = this.dots = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), bent(new THREE.MeshToonMaterial()), n); m.material.userData.key = 'dots'; m.frustumCulled = false; this.scene.add(m);
    this.dot = Array.from({ length: n }, () => ({ life: 0, p: V(), v: V(), s: 0, g: 9 })); this.nd = 0; const c = new THREE.Color(); for (let i = 0; i < n; i++) { m.setColorAt(i, c); m.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); }
  }
  puff(x, y, z, n, cols, { v = 3, s = 0.14, g = 9, up = 1.5, life = 0.8 } = {}) {
    if (this.calm) n = Math.ceil(n / 3); const c = new THREE.Color();
    for (let i = 0; i < n; i++) { const k = this.nd++ % this.dot.length, d = this.dot[k]; d.p.set(x, y, z); d.v.set((Math.random() - 0.5) * 2 * v, Math.random() * v * up, (Math.random() - 0.5) * 2 * v - (this.speed || 0) * 0.55); d.life = d.max = life * (0.6 + Math.random() * 0.8); d.s = s * (0.5 + Math.random()); d.g = g; this.dots.setColorAt(k, c.set(cols[i % cols.length])); } this.dots.instanceColor.needsUpdate = true;
  }
  makeBeam() { const m = new THREE.Mesh(new THREE.ConeGeometry(4.2, 34, 24, 1, true).translate(0, -17, 0).rotateX(Math.PI / 2 - 0.2), new THREE.MeshBasicMaterial({ color: '#fff2a0', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide })); m.visible = false; this.scene.add(m); return m; }

  // ---------------------------------------------- people at the roadside
  holder(id, side, k) {
    const g = new THREE.Group(), p = person({ shirt: SHIRTS[k % 6], cloth: CLOTHS[k % 4], skin: k, hat: HATS[k % 5], arms: 'up' }), it = MAKE[id](k), big = STUFF[id].big;
    p.root.scale.setScalar(1.55); it.root.position.y = 2.0; it.root.scale.setScalar(big ? 1.35 : 1.12); g.add(p.root, it.root); g.position.x = side * 3.95; g.rotation.y = side * -0.35;
    return { g, p, it, side };
  }
  ahead(e) {
    if (e.type === 'stop') this.world.show(e, (root, o) => { const a = this.holder(e.left, -1, e.n), b = this.holder(e.right, 1, e.n + 3); root.add(a.g, b.g); o.tick = (t) => { for (const h of [a, b]) { const j = Math.abs(Math.sin(t * 6 + h.side)) * (e.done ? 0.35 : 0.14); h.g.position.y = j; h.p.tick(t); h.it.tick?.(t, 0, { above: 1, lift: 0 }); if (e.took && (e.took === 'left') === (h.side < 0)) h.it.root.visible = false; } }; });
    else if (e.type === 'toss') this.world.show(e, (root, o) => { const h = this.holder(e.id, e.side, e.n * 2 + 1); root.add(h.g); o.tick = (t) => { h.g.position.y = Math.abs(Math.sin(t * 6)) * 0.16; h.p.tick(t); if (e.took2) h.it.root.visible = false; }; });
    else if (e.type === 'pile') this.world.show(e, (root, o) => {
      // what you lost here last time, still waiting
      const heap = new THREE.Group(); heap.position.x = e.x; root.add(heap); const list = e.ids.slice(-12).map((id, k) => { const m = MAKE[id](k), a = k * 2.4, r = 0.35 + (k % 4) * 0.33; m.root.position.set(Math.sin(a) * r, Math.floor(k / 5) * 0.55, Math.cos(a) * r * 0.8); m.root.rotation.set((k % 3 - 1) * 0.35, a, (k % 2 ? 1 : -1) * 0.4); m.root.scale.setScalar(0.92); heap.add(m.root); return m; });
      o.tick = (t) => { heap.visible = !e.got; heap.scale.setScalar(1 + Math.sin(t * 6) * 0.04); if (e.z - (this.zNow || 0) < 60) list.forEach((m) => m.tick?.(t, 0, { above: 1, lift: 0, flap: 0, honk: 0, grab: 0 })); };
    });
    else if (e.type === 'best') this.world.show(e, (root) => { const f = flag('#ffd21f'); f.position.x = 4.3; f.scale.setScalar(1.2); root.add(f); });
    else if (!['bend', 'wind'].includes(e.type)) this.world.show(e);
  }

  // ---------------------------------------------- the tower
  /** Match what we draw with what the rules say is on the scooter. */
  sync(ride, now) {
    const want = new Set(ride.items.map((i) => i.uid));
    this.tower = this.tower.filter((o) => want.has(o.uid));
    ride.items.forEach((i, k) => {
      let o = this.tower.find((q) => q.uid === i.uid);
      if (!o) { const m = MAKE[i.id](i.uid); o = { uid: i.uid, id: i.id, h: i.h, ...m, fly: now ? 1 : 0, land: 1, info: { above: 0, lift: 0, flap: 0, honk: 0, grab: 0 } }; const side = ride.x < 0 ? -1 : 1; o.from = this.source ? V().set(this.source.x + (Math.random() - 0.5) * 2, 0.6, -this.source.z) : V().set(side * 4.2, 2.6, -ride.z); if (this.source) o.quick = true; this.scene.add(o.root); }
      o.k = k; this.tower[k] = o;
    });
  }
  fall(list, ride) {
    for (const i of list) {
      const n = this.tower.findIndex((q) => q.uid === i.uid), o = n >= 0 ? this.tower.splice(n, 1)[0] : null; if (!o) continue;
      const dir = Math.sign(i.at.a) || 1;
      o.p = V().set(i.at.x, i.at.y, -ride.z); const end = ride.phase === 'over'; o.v = V().set(dir * (end ? 0.4 + Math.random() * 2 : 2.2 + Math.random() * 2.2), 2 + Math.random() * 2.5, -ride.speed * (end ? 0.5 + Math.random() * 0.35 : 0.62 + Math.random() * 0.2)); o.end = end; o.w = V().set((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 4, -dir * (2 + Math.random() * 4)); o.life = ride.phase === 'over' ? 60 : 3.4; o.fly = 1;
      if (STUFF[i.id].folk) { const c = mesh([part(ball(1.15, 16, 8), '#ff2e7e', { size: [1, 0.55, 1], fn: (x, y, z) => (Math.floor((Math.atan2(x, z) / Math.PI) * 5 + 10) % 2 ? '#fff6e0' : null) }), part(tube(0.012, 0.012, 1.3, 4), '#fff6e0', { at: [-0.5, -0.6, 0], rot: [0, 0, -0.5] }), part(tube(0.012, 0.012, 1.3, 4), '#fff6e0', { at: [0.5, -0.6, 0], rot: [0, 0, 0.5] })]); c.position.y = i.h + 1.5; o.root.add(c); o.chute = true; o.w.multiplyScalar(0.05); }
      this.loose.push(o);
    }
  }
  /** A thief pulls the top thing up into the tree. */
  stolen(uid, e, ride) { const n = this.tower.findIndex((q) => q.uid === uid); if (n < 0) return; const o = this.tower.splice(n, 1)[0]; o.p = o.root.position.clone(); o.v = V().set(e.side * 2.5, 9, -ride.speed * 0.25); o.w = V().set(0, 6, 0); o.life = 1.3; o.fly = 1; o.up = true; this.loose.push(o); }
  tell(what) { for (const o of this.tower) { if (what === 'flap' && o.id === 'hens') o.info.flap = 1; if (what === 'honk' && o.id === 'horn') o.info.honk = 0.8; if (what === 'caught' && o.id === 'monkey') o.info.grab = 0.8; if (what === 'lifted' && o.id === 'pole') o.info.liftGoal = 1.8; const w = { stomp: ['sumo', 0.5], bounce: ['tramp', 1], hop: ['spring', 0.8], smash: ['wreck', 0.6], jet: ['jet', 5.7], eaten: ['void', 0.8] }[what]; if (w && o.id === w[0]) o.info[what === 'eaten' ? 'eat' : what] = w[1]; } }
  seat(ride, n) {
    n = Math.min(n, 14);
    // guests sit on the edge of things, left and right in turn
    while (this.guests.length < n) { const k = this.guests.length, p = person({ shirt: SHIRTS[(k * 5) % 6], cloth: CLOTHS[(k * 3) % 4], skin: k, hat: HATS[(k * 2) % 5], sit: true, arms: k % 2 ? 'wave' : 'lap', small: 0.78 }); this.guests.push(p); p.pop = 0; }
    while (this.guests.length > n) this.guests.pop().root.removeFromParent();
    this.guests.forEach((p, k) => { const o = this.tower[Math.min(this.tower.length - 1, 1 + ((k * 2) % Math.max(1, this.tower.length - 1)))]; if (o && p.root.parent !== o.root) { o.root.add(p.root); p.root.position.set((k % 2 ? 1 : -1) * 0.78, o.h * 0.72, 0.28); p.root.rotation.y = (k % 2 ? 1 : -1) * 0.7; } });
  }

  frame(dt, t, ride) {
    this.speed = ride.speed; this.zNow = ride.z; this.xNow = ride.x; const z = -ride.z, B = this.bike; if (this.over) this.over.t += dt;
    B.root.position.set(ride.x, ride.y, z); B.tilt.rotation.z = -ride.vx * 0.035; B.root.rotation.y = -ride.vx * 0.06; B.tilt.position.y = Math.abs(Math.sin(t * 21)) * 0.025 * Math.min(1, ride.speed / 6); B.tilt.rotation.x = ride.air > 0 ? 0.12 : 0;
    B.head.rotation.z = this.over ? Math.sin(t * 5) * 0.35 : ride.vx * 0.05; for (const w of B.wheels) w.rotation.x -= ride.speed * dt * 3;
    const spots = ride.tower(); let whole = 0; for (const o of ride.items) whole += o.d; mood.up += ((ride.teeter || this.cheer > 0 || this.over ? 1 : 0) - mood.up) * Math.min(1, dt * 12); this.cheer = Math.max(0, (this.cheer || 0) - dt);
    const fat = this.fat = 1 + 0.5 * clamp((ride.height - 30) / 130, 0, 1);      // very tall towers are drawn a little fatter, so you can still see what is in them
    this.tower.forEach((o, k) => {
      const s = spots[k], it = ride.items[k]; if (!s || !it) return; whole -= it.d;
      const bx = s.x - Math.sin(s.a) * it.d * 0.5, by = s.y - Math.cos(s.a) * it.d * 0.5;
      if (o.fly < 1) { o.fly = Math.min(1, o.fly + dt * (o.quick ? 4.4 : 3.1)); const e = o.fly; o.root.position.set(o.from.x + (bx - o.from.x) * e, o.from.y + (by - o.from.y) * e + Math.sin(e * Math.PI) * 2.4, o.from.z + (z + 0.32 - o.from.z) * e); o.root.rotation.set(0, (1 - e) * 5, 0); if (o.fly >= 1) { o.land = 0; this.landed?.(o, bx, by, z); } }
      else { o.root.position.set(bx, by, z + 0.32); o.root.rotation.set(0, 0, -s.a); }
      // new things land with a squash that runs down the tower
      o.land = Math.min(1, o.land + dt * 3.2); const q = Math.sin(o.land * Math.PI * 3) * (1 - o.land) * 0.3; const grow = o.fly < 1 ? 1.12 + (it.s - 1.12) * o.fly * o.fly : it.s; o.root.scale.set((1 + q) * grow * fat, (1 - q) * grow, (1 + q) * grow * fat);
      const small = it.s * fat < 0.62; if (small !== !!o.small) { o.small = small; o.root.traverse((c) => { if (c.userData.ink) c.visible = !small; if (c.isMesh) { c.userData.cast ??= c.castShadow; c.castShadow = !small && c.userData.cast; } }); }      // tiny ones far below need no outline: a tall tower stays quick to draw
      const I = o.info; I.above = whole; I.flap = Math.max(0, I.flap - dt); I.honk = Math.max(0, I.honk - dt); I.grab = Math.max(0, I.grab - dt); for (const q of ['stomp', 'bounce', 'hop', 'smash', 'jet', 'eat']) I[q] = Math.max(0, (I[q] || 0) - dt); I.panic = ride.strain > 0.75 ? 1 : 0; I.liftGoal = Math.max(0, (I.liftGoal || 0) - dt * 2); I.lift += ((I.liftGoal ? 1.6 : 0) - I.lift) * Math.min(1, dt * 12);
      o.tick?.(t, s.a, I);
      if (o.steam && Math.random() < dt * 5) this.puff(bx - 0.45, by + 0.95, z + 0.45, 1, ['#ffffff'], { v: 0.5, s: 0.12, g: -2, life: 1 });
    });
    this.guests?.forEach((p, k) => p.tick(t, spots[0] ? spots[Math.min(spots.length - 1, 1)].a : 0, k));
    this.crazy(dt, t, ride, spots, z);
    const lampK = this.tower.findIndex((o) => o.id === 'lamp'); this.beam.visible = lampK >= 0 && this.world.night > 0.15 && this.tower[lampK].fly >= 1 && this.stage === 'ride';
    if (this.beam.visible) { const o = this.tower[lampK].root; this.beam.position.set(o.position.x, o.position.y + 1.85, o.position.z); this.beam.rotation.y = Math.sin(t * 0.9) * 0.12; this.beam.material.opacity = 0.24 * this.world.night; }
    for (const o of this.loose) {
      o.life -= dt; if (o.chute) { o.v.y = Math.max(-1.5, o.v.y - 9 * dt); o.v.multiplyScalar(1 - dt * 0.9); } else o.v.y -= (o.up ? 4 : 20) * dt;
      o.p.addScaledVector(o.v, dt); const low = 0.02;
      if (o.p.y < low) { o.p.y = low; if (o.v.y < -2.5 && !o.chute) this.puff(o.p.x, 0.2, o.p.z, 5, ['#ffe6b8', '#ffffff'], { v: 2 }); o.v.y *= -0.42; o.v.x *= 0.7; o.v.z *= 0.6; o.w.multiplyScalar(0.55); if (o.chute) o.v.set(0, 0, 0); }
      o.root.position.copy(o.p); o.root.rotation.x += o.w.x * dt; o.root.rotation.y += o.w.y * dt; o.root.rotation.z += o.w.z * dt; if (!o.end && o.p.z > z + 5.5) o.life = 0;          // never between you and the road
      if (o.life <= 0) this.scene.remove(o.root);
    }
    this.loose = this.loose.filter((o) => o.life > 0);
    const m = new THREE.Matrix4(); this.dot.forEach((d, i) => { if (d.life <= 0) { if (d.s) { d.s = 0; this.dots.setMatrixAt(i, m.makeScale(0, 0, 0)); } return; } d.life -= dt; d.v.y -= d.g * dt; d.p.addScaledVector(d.v, dt); const s = d.s * Math.min(1, (d.life / d.max) * 2.5); this.dots.setMatrixAt(i, m.makeScale(s, s, s).setPosition(d.p)); }); this.dots.instanceMatrix.needsUpdate = true;
    if (ride.speed > 4 && ride.y <= 0 && Math.random() < dt * 14) this.puff(ride.x + (Math.random() - 0.5) * 0.4, 0.1, z + 0.7, 1, ['#ffffff', '#ffe6b8'], { v: 0.5, s: 0.1, g: -1, life: 0.6 });
    const top = spots[spots.length - 1]; this.heaven(dt, t, ride, top, z); this.record(t, ride, z);
    { const h = this.hint, on = this.teach && ride.teeter && ride.phase === 'ride' && !this.over, s = Math.sign(ride.B) || 1; h.visible = on; if (on) { const k = 1 + Math.sin(t * 22) * 0.12; h.position.set(ride.x + s * (1.25 + Math.abs(Math.sin(t * 11)) * 0.3), 0.35 + ride.y, z + 0.9); h.rotation.set(0.5, s < 0 ? Math.PI : 0, 0); h.scale.setScalar(k * Math.min(1.7, 0.95 + this.H * 0.035)); } }
    this.swing = top ? (top.topX - ride.x) * 0.34 : 0; this.camera(dt, t, ride); this.world.frame(dt, t, ride, this.cam.position);
  }

  /** The snake that winds round the tower and the saucer that holds its top. */
  crazy(dt, t, ride, spots, z) {
    const on = this.stage === 'ride' && !this.over, k0 = on ? this.tower.findIndex((o) => o.id === 'snake' && o.fly >= 1) : -1, d = this.coilDummy ||= new THREE.Object3D(), n = 150;
    if (k0 >= 0 || this.coiled) {
      this.long = k0 >= 0 ? Math.min(1, (this.long || 0) + dt * 0.8) : 0; const from = Math.max(0, k0 - 3), to = spots.length - 1, bottom = k0 >= 0 ? spots[from] : null; let used = 0, lastP = null;
      if (k0 >= 0) { let H = 0; const seg = []; for (let k = from; k <= to; k++) { seg.push([H, ride.items[k], spots[k]]); H += ride.items[k].d; } const beads = Math.min(n, Math.ceil((H / 1.35) * 17)), show = Math.ceil(beads * this.long);
        for (let i = 0, k = 0; i < show; i++) { const h = (i / beads) * H; while (k < seg.length - 1 && h > seg[k + 1][0]) k++; const [h0, it, s] = seg[k], f = h - h0 - it.d / 2, a = (i / 17) * Math.PI * 2 + t * 0.25, r = 0.98 * it.s * (this.fat || 1) + Math.sin(t * 3 + i * 0.4) * 0.03, bx = s.x + Math.sin(s.a) * f + Math.cos(s.a) * Math.sin(a) * r, by = s.y + Math.cos(s.a) * f - Math.sin(s.a) * Math.sin(a) * r, bz = z + 0.32 + Math.cos(a) * r * 0.78; d.position.set(bx, by, bz); d.rotation.set(0, a, -s.a); d.scale.setScalar(Math.min(1, (show - i) / 6 + 0.75) * Math.min(1, i / 8 + 0.35) * Math.max(0.7, it.s)); d.updateMatrix(); this.coil.userData.set(i, d.matrix); used++; lastP = [bx, by, bz, a]; }
        if (lastP) { this.coilHead.visible = true; this.coilHead.position.set(lastP[0], lastP[1] + 0.25, lastP[2] + 0.1); this.coilHead.rotation.set(0.1, Math.sin(t * 1.3) * 0.6, Math.sin(t * 2) * 0.15); this.coilHead.scale.setScalar(1.25); } }
      d.scale.setScalar(0); d.updateMatrix(); for (let i = used; i < (this.coiled || 0); i++) this.coil.userData.set(i, d.matrix); this.coiled = used; if (!used) this.coilHead.visible = false;
    }
    const has = on && ride.has('ufo'), top = spots[spots.length - 1], u = this.saucer; u.visible = has && !!top; if (!u.visible) return;
    const act = ride.beam > 0, gy = top.topY + (act ? 2.6 : 4.6); this.saucerY += (gy - this.saucerY) * Math.min(1, dt * (act ? 12 : 3)); if (this.saucerY < 2) this.saucerY = gy; const gx = act ? ride.x + (top.topX - ride.x) * 0.5 : top.topX * 0.4 + Math.sin(t * 1.1) * 1.4;
    u.position.set(u.position.x + (gx - u.position.x) * Math.min(1, dt * 9), this.saucerY + Math.sin(t * 3) * 0.12, z + 0.2); u.rotation.y = t * 1.5; u.rotation.z = Math.sin(t * 2) * 0.1; u.userData.beam.visible = act; u.userData.beam.material.opacity = 0.28 + Math.sin(t * 30) * 0.08;
  }

  camera(dt, t, ride) {
    const pr = 0.98 + (this.pr - 0.98) * ride.q, near = this.pr > 8 && !this.beaten && pr > ride.tall && pr < ride.tall * 1.3 + 1, goal = this.over ? 3 : Math.max(3.0, (near ? pr + this.H * 0.07 : ride.tall) + 0.6);      // your record comes into view when it is within reach
    this.H += (goal - this.H) * Math.min(1, dt * (goal > this.H + 6 ? 3 : 1.7)); this.close += ((this.stage === 'title' ? 1 : 0) - this.close) * Math.min(1, dt * 1.7);
    const tall = 2 * Math.tan((this.cam.fov * Math.PI) / 360), H = this.H, asp = this.cam.aspect;
    let D = Math.max((H * 1.12 + 6.4) / tall, 9.8 / (tall * asp)), yaw = -0.15, pitch = 0.32, midY = H * 0.5 + 0.95 - D * tall * 0.075, ahead = 2.2;
    if (asp > 1) { D = (H * 1.15 + 5.4) / tall; yaw = -0.4; midY = H * 0.5 + 0.3; }
    if (this.close > 0.01) { const k = ease(clamp(this.close, 0, 1)); D += (Math.max(6.4 / tall, 5.4 / (tall * asp)) - D) * k; yaw += (-0.62 - yaw) * k; pitch += (0.2 - pitch) * k; midY += (1.55 - midY) * k; ahead *= 1 - k; }
    if (this.over) { const k = ease(clamp(this.over.t / 1.1, 0, 1)), W = Math.max(8.5 / tall, 9.4 / (tall * asp)); D += (W - D) * k; yaw += (-0.55 + this.over.t * 0.05 - yaw) * k; pitch += (0.42 - pitch) * k; midY += (0.2 - midY) * k; ahead += (1.5 - ahead) * k; }
    const x = ride.x * 0.12 + (this.stage === 'ride' && !this.over ? this.swing || 0 : 0);                                     // the camera hardly follows, so both sides of the road stay in view
    this.look.x += (x - this.look.x) * Math.min(1, dt * 5); this.look.y += (midY - this.look.y) * Math.min(1, dt * 3);
    const z = -ride.z - ahead, s = this.calm ? 0 : this.shake; this.shake *= Math.exp(-dt * 6);
    this.cam.position.set(this.look.x + Math.sin(yaw) * Math.cos(pitch) * D + Math.sin(t * 77) * s, this.look.y + Math.sin(pitch) * D + Math.cos(t * 91) * s, z + Math.cos(yaw) * Math.cos(pitch) * D);
    this.cam.lookAt(this.look.x, this.look.y, z);
  }

  // ---------------------------------------------- what you meet on the way up (only the birds ever pass in front of the tower)
  heaven(dt, t, ride, top, z) {
    const all = this.fliers ||= [
      [bird('#ffffff'), 14, 120, 0.2, 0.9, 1.7], [bird('#ffd21f'), 17, 120, 0.26, 1.0, 1.7], [bird('#35b8f0'), 20, 120, 0.22, 1.13, 1.7], [bird('#ff2e7e'), 23, 120, 0.3, 0.8, 1.7],
      [puffs(), 34, 110, 0.42, 0.16, 1.5, -0.1], [puffs(), 38, 110, 0.36, 0.13, 1.2, -0.28], [puffs(), 42, 110, 0.4, 0.19, 1.35, -0.2], [balloon(), 32, 110, 0.3, 0.22, 1.1, -0.12], [plane(), 60, 160, 0.42, 0.75, 1.0, -0.06],
      [sat(), 105, 1e9, 0.36, 0.3, 1.0, -0.05], [astro(), 125, 1e9, 0.27, 0.38, 1.7, -0.1], [shuttle(), 170, 1e9, 0.42, 0.5, 1.1, -0.15], [moonball(), 235, 700, 0, 0, 1.25, -0.13], [ringed(), 390, 1e9, 0, 0, 1.2, -0.3], [ufo(), 520, 1e9, 0.4, 0.6, 1.2, -0.2],
    ].map(([g, from, to, r, sp, s, dy = 0.03], k) => { g.visible = false; this.scene.add(g); if (g.userData.beam) g.userData.beam.visible = false; return { g, from, to, r, sp, s, dy, k, on: 0 }; });
    const h = ride.height, show = this.stage === 'ride' && !!top && !this.over, H = this.H;
    for (const f of all) {
      f.on += ((show && h > f.from && h < f.to ? 1 : 0) - f.on) * Math.min(1, dt * 1.6); f.g.visible = f.on > 0.02; if (!f.g.visible) continue;
      const a = t * f.sp + f.k * 1.7, size = f.s * (0.75 + H * 0.02) * Math.min(1, f.on * 1.1);
      if (f.r) { const r = H * f.r; f.g.position.set(top.topX * 0.6 + Math.cos(a) * r, top.topY + H * f.dy + Math.sin(t * 1.3 + f.k) * 0.4 + (f.k < 4 ? 0.8 + f.k * 0.25 : 0), f.k < 4 ? z + Math.sin(a) * r * 0.7 : z - 3 - (1 + Math.sin(a)) * r * 0.4); f.g.rotation.y = f.k < 4 || f.g.userData.tick ? -a : f.g.rotation.y + dt * 0.3; if (f.from === 125) f.g.rotation.set(Math.sin(t * 0.7) * 0.4, Math.sin(t * 0.4) * 0.7, Math.sin(t * 0.5) * 0.5); if (f.from === 170) f.g.rotation.set(0, 0, -0.9); }
      else f.g.position.set(top.topX * 0.3 + (f.from < 300 ? -0.23 : 0.24) * H, top.topY + H * f.dy, z - 9);
      f.g.scale.setScalar(size); f.g.userData.tick?.(t); f.g.userData.w?.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * Math.sin(t * 13 + f.k) * 0.8; });
    }
  }
  /** Your record, as a line across the sky. */
  record(t, ride, z) {
    if (!this.line) { const g = this.line = new THREE.Group(), c = document.createElement('canvas'); c.width = 512; c.height = 128; this.tag = { c, tex: new THREE.CanvasTexture(c), for: -1 }; this.tag.tex.colorSpace = THREE.SRGBColorSpace;
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vU; uniform float uT; void main(){ if (fract(vU.x * 14. - uT) > .58) discard; gl_FragColor = vec4(1., .82, .12, 1.); }' }));
      const label = new THREE.Mesh(new THREE.PlaneGeometry(4, 1), new THREE.MeshBasicMaterial({ map: this.tag.tex, transparent: true, depthWrite: false })); g.add(dash, label); g.renderOrder = -5; dash.renderOrder = -5; label.renderOrder = -4; this.scene.add(g); }
    const y = 0.98 + (this.pr - 0.98) * ride.q + ride.y, on = this.stage === 'ride' && !this.over && this.pr > 8 && !this.beaten && y < this.H * 1.22 + 2; this.line.visible = on; if (!on) return;
    if (this.tag.for !== this.pr) { this.tag.for = this.pr; const x = this.tag.c.getContext('2d'); x.clearRect(0, 0, 512, 128); x.font = '74px Sigmar, "Arial Black", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 22; x.strokeStyle = '#1b2f9e'; const w = `PR ${this.pr < 100 ? this.pr.toFixed(1) : Math.round(this.pr)} m`; x.strokeText(w, 256, 70, 470); x.fillStyle = '#ffd21f'; x.fillText(w, 256, 70, 470); this.tag.tex.needsUpdate = true; }
    const W = this.H * 0.75 + 7, [dash, label] = this.line.children; this.line.position.set(this.look.x, y, z - 1.6); dash.scale.set(W * 1.6, 0.1 + this.H * 0.006, 1); dash.material.uniforms.uT.value = t; label.scale.setScalar(W * 0.085); label.position.set(-W * 0.17, -W * 0.052, 0.1);
  }

  /** A picture of the tower as it stands now. Call it right after drawing. */
  photo() {
    const c = this.film ||= document.createElement('canvas'), src = this.gl.domElement, a = Math.min(src.width / src.height, 0.62), w = src.height * a; c.width = 236; c.height = Math.round(236 / a);
    c.getContext('2d').drawImage(src, (src.width - w) / 2, 0, w, src.height, 0, 0, c.width, c.height); return c;
  }

  /** Small pictures of every thing and vehicle, for the cards. */
  icons(ids) {
    const out = {}; let gl; const keep = [G.uZ.value, G.uAspect.value, G.uLine.value, G.uBend.value.x, G.uInk.value.clone()];
    try {
      const c = document.createElement('canvas'); gl = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true }); gl.setPixelRatio(1); gl.setSize(150, 150, false);
      const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 40), sun = new THREE.DirectionalLight('#fff', 2.6); sun.position.set(-3, 6, 6); sc.add(sun, new THREE.HemisphereLight('#fff', '#d8c0e0', 1.8)); G.uZ.value = -1e4; G.uAspect.value = 1; G.uLine.value = 0.02; G.uBend.value.x = 0; G.uInk.value.set('#1b2f9e');
      for (const id of ids) { const o = VEHICLE[id] ? VEHICLE[id]() : MAKE[id](0); o.tick?.(0.3, 0, { above: 0.3, lift: 0, flap: 0, honk: 0, grab: 0 }); o.root.rotation.y = VEHICLE[id] ? 2.5 : -0.35; sc.add(o.root); o.root.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o.root), m = b.getCenter(V()), z = b.getSize(V()), r = Math.max(z.x, z.y) * 0.57; cam.left = cam.bottom = -r; cam.right = cam.top = r; cam.position.set(m.x, m.y + 3.2, m.z + 12); cam.lookAt(m); cam.updateProjectionMatrix(); gl.render(sc, cam); out[id] = c.toDataURL('image/png'); sc.remove(o.root); }
    } catch { /* the cards work without pictures */ } finally { [G.uZ.value, G.uAspect.value, G.uLine.value, G.uBend.value.x] = keep; G.uInk.value.copy(keep[4]); gl?.dispose(); gl?.forceContextLoss?.(); }
    return out;
  }
  render() { this.gl.render(this.scene, this.cam); }
}
