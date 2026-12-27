// Puts the ride on the screen: the camera that backs away as you grow, the leaning tower, people, falling things, the first village.
import { G, THREE, bake, ball, bent, cone, crowd, glow, mesh, part, tube } from './kit.js';
import { MAKE, VEHICLE, arrow, astro, balloon, bead, bird, flag, lane, lights, moonball, party, person, plane, puffs, ringed, sat, shuttle, snakeHead, ufo, villa, zed } from './models.js';
import { HALF } from '../route.js';
import { REACH } from '../rules.js';
import { LOOK, starShape } from './skins.js';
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
    this.tower = []; this.loose = []; this.bits(); this.shake = 0; this.calm = false; this.H = 2.4; this.beam = this.makeBeam(); this.look = V(); this.stars = crowd(bake([part(starShape(), '#ffd21f')]), 60); this.scene.add(this.stars); this.zeds = [0, 1, 2, 3].map(() => { const z = zed(); z.visible = false; this.scene.add(z); return z; }); this.hint = arrow(); this.hint.visible = false; this.scene.add(this.hint); this.coil = crowd(bead(), 150, { shade: true }); this.scene.add(this.coil); this.coilHead = snakeHead(); this.coilHead.visible = false; this.scene.add(this.coilHead); this.saucer = ufo(); this.saucer.visible = false; this.scene.add(this.saucer); this.saucerY = 0; this.birds = ['#ffffff', '#ffd21f', '#35b8f0', '#ff2e7e'].map((c) => { const b = bird(c); b.visible = false; b.scale.setScalar(1.7); this.scene.add(b); return b; }); this.resize();
  }
  resize() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
    this.gl.setPixelRatio(Math.min(devicePixelRatio || 1, [1, 1.35, 2][this.quality])); this.gl.setSize(w, h, false);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); G.uAspect.value = w / h; G.uLine.value = clamp(3.4 / h, 0.0032, 0.0062); this.w = w; this.h = h;
  }
  lower() { if (!this.quality) return; this.quality--; if (!this.quality) { this.gl.shadowMap.enabled = false; this.world.sun.castShadow = false; this.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); } this.resize(); }

  vehicle(kind, skin = this.skin || 'plain') { for (const g of Object.values(this.garage)) g.root.visible = false; const k = `${kind} ${skin}`; if (!this.garage[k]) { this.garage[k] = VEHICLE[kind](kind === 'scooter' ? undefined : LOOK[skin], undefined, LOOK[skin]); this.scene.add(this.garage[k].root); } this.garage[k].root.visible = true; return this.garage[k]; }
  /** Another coat of paint, or another vehicle, right where it stands. */
  wear(skin, kind) { this.skin = skin; this.bike = this.vehicle(kind); }
  start(ride, route, opts) {
    for (const o of [...this.tower, ...this.loose]) this.scene.remove(o.root);
    for (const d of this.build?.done || []) this.scene.remove((d.o || d).root);          // nothing of the last village stays on the road
    if (this.town) this.scene.remove(this.town);
    this.tower = []; this.loose = []; this.guests = []; this.H = ride.height + 0.6; this.build = null; this.over = null; this.source = null; this.stage = 'ride'; this.close = 1; this.town = null;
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

  // ---------------------------------------------- where you have to be, painted on the road
  /** The edge of the road, or a whole half where it goes two ways. It lights up while you are on it. */
  paintLane(root, side, len, from = REACH - 0.25) {
    const make = (key, opacity) => bent(Object.assign(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity, depthWrite: false }), { userData: { key } })), m = this.lanes ||= [[make('l1', 0.035), make('l2', 0.1)], [make('l3', 0.26), make('l4', 0.8)]];
    const parts = lane(side < 0 ? -HALF : from, side < 0 ? -from : HALF, len).map((g, i) => { const l = new THREE.Mesh(g, m[i][0]); l.position.z = len; l.renderOrder = 1 + i; l.frustumCulled = false; root.add(l); return l; });
    return (x, near) => parts.forEach((l, i) => { l.material = m[i][near && side * x > (from > 1 ? REACH : 0) ? 1 : 0]; });
  }
  // ---------------------------------------------- people at the roadside
  holder(id, side, k) {
    const g = new THREE.Group(), p = person({ shirt: SHIRTS[k % 6], cloth: CLOTHS[k % 4], skin: k, hat: HATS[k % 5], arms: 'up' }), it = MAKE[id](k);
    p.root.scale.setScalar(1.5); it.root.position.y = 1.95; g.add(p.root, it.root); g.position.x = side * 3.95; g.rotation.y = side * -0.35;
    return { g, p, it, side };
  }
  ahead(e) {
    if (e.type === 'stop') this.world.show(e, (root, o) => { const a = this.holder(e.left, -1, e.n), b = this.holder(e.right, 1, e.n + 3), la = this.paintLane(root, -1, 26), lb = this.paintLane(root, 1, 26); root.add(a.g, b.g); o.tick = (t) => { const near = e.z - this.zNow < 60 && !e.done; la(this.xNow, near); lb(this.xNow, near); for (const h of [a, b]) { const j = Math.abs(Math.sin(t * 6 + h.side)) * (e.done ? 0.35 : 0.14); h.g.position.y = j; h.p.tick(t); h.it.tick?.(t, 0, { above: 1, lift: 0 }); if (e.took && (e.took === 'left') === (h.side < 0)) h.it.root.visible = false; } }; });
    else if (e.type === 'toss') this.world.show(e, (root, o) => { const h = this.holder(e.id, e.side, e.n * 2 + 1), l = this.paintLane(root, e.side, 13); root.add(h.g); o.tick = (t) => { l(this.xNow, e.z - this.zNow < 40 && !e.done); h.g.position.y = Math.abs(Math.sin(t * 6)) * 0.16; h.p.tick(t); if (e.took2) h.it.root.visible = false; }; });
    else if (e.type === 'pile') this.world.show(e, (root, o) => {
      // what you lost here last time, still waiting
      const heap = new THREE.Group(); heap.position.x = e.x; root.add(heap); const list = e.ids.slice(-12).map((id, k) => { const m = MAKE[id](k), a = k * 2.4, r = 0.35 + (k % 4) * 0.33; m.root.position.set(Math.sin(a) * r, Math.floor(k / 5) * 0.55, Math.cos(a) * r * 0.8); m.root.rotation.set((k % 3 - 1) * 0.35, a, (k % 2 ? 1 : -1) * 0.4); m.root.scale.setScalar(0.92); heap.add(m.root); return m; });
      o.tick = (t) => { heap.visible = !e.got; heap.scale.setScalar(1 + Math.sin(t * 6) * 0.04); if (e.z - (this.zNow || 0) < 60) list.forEach((m) => m.tick?.(t, 0, { above: 1, lift: 0, flap: 0, honk: 0, grab: 0 })); };
    });
    else if (e.type === 'fork') this.world.show(e, (root, o) => { const la = this.paintLane(root, -1, 34, 0.1), lb = this.paintLane(root, 1, 34, 0.1); o.tick = () => { const near = !e.done; la(this.xNow, near); lb(this.xNow, near); }; });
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
  tell(what) { for (const o of this.tower) { if (what === 'flap' && o.id === 'hens') o.info.flap = 1; if (what === 'honk' && o.id === 'horn') o.info.honk = 0.8; if (what === 'caught' && o.id === 'monkey') o.info.grab = 0.8; if (what === 'lifted' && o.id === 'pole') o.info.liftGoal = 1.8; const w = { bounce: ['tramp', 1], hop: ['spring', 0.8], smash: ['wreck', 0.6], jet: ['jet', 5.7], eaten: ['void', 0.8] }[what]; if (w && o.id === w[0]) o.info[what === 'eaten' ? 'eat' : what] = w[1]; } }
  /** Rested and ready again: it jumps up with a little cloud. */
  wake(id) { for (const o of this.tower) if (o.id === id && o.fly >= 1) { o.land = 0; const p = o.root.position; this.puff(p.x, p.y + 0.5, p.z + 0.5, 8, ['#ffffff', '#ffd21f'], { v: 2.4, s: 0.11, g: 2, life: 0.7 }); } }
  seat(ride, n) {
    // guests sit on the edge of things, left and right in turn
    while (this.guests.length < n) { const k = this.guests.length, p = person({ shirt: SHIRTS[(k * 5) % 6], cloth: CLOTHS[(k * 3) % 4], skin: k, hat: HATS[(k * 2) % 5], sit: true, arms: k % 2 ? 'wave' : 'lap', small: 0.78 }); this.guests.push(p); p.pop = 0; }
    while (this.guests.length > n) this.guests.pop().root.removeFromParent();
    this.guests.forEach((p, k) => { const o = this.tower[Math.min(this.tower.length - 1, 1 + ((k * 2) % Math.max(1, this.tower.length - 1)))]; if (o && p.root.parent !== o.root) { o.root.add(p.root); p.root.position.set((k % 2 ? 1 : -1) * 0.78, o.h * 0.72, 0.28); p.root.rotation.y = (k % 2 ? 1 : -1) * 0.7; } });
  }

  frame(dt, t, ride) {
    this.speed = ride.speed; this.zNow = ride.z; this.xNow = ride.x; const z = -ride.z, B = this.bike; if (this.over) this.over.t += dt;
    B.root.position.set(ride.x, ride.y, z); B.tilt.rotation.z = -ride.vx * 0.035; B.root.rotation.y = -ride.vx * 0.06; B.tilt.position.y = Math.abs(Math.sin(t * 21)) * 0.025 * Math.min(1, ride.speed / 6); B.tilt.rotation.x = ride.air > 0 ? 0.12 : 0;
    { const k = this.open || 0; if (k > 0.01) B.root.rotation.y += (t * 0.8) % (Math.PI * 2) * Math.min(1, k * 1.2); for (const o of this.tower) o.root.visible = k < 0.3; for (const g of this.guests || []) g.root.visible = k < 0.3; }      // there it turns on the spot, without its load
    B.head.rotation.z = this.over ? Math.sin(t * 5) * 0.35 : ride.vx * 0.05; for (const w of B.wheels) w.rotation.x -= ride.speed * dt * 3;
    let naps = 0; const spots = ride.tower(); let whole = 0; for (const o of ride.items) whole += o.h;
    this.tower.forEach((o, k) => {
      const s = spots[k]; if (!s) return; whole -= o.h;
      const bx = s.x - Math.sin(s.a) * o.h * 0.5, by = s.y - Math.cos(s.a) * o.h * 0.5;
      if (o.fly < 1) { o.fly = Math.min(1, o.fly + dt * (o.quick ? 4.4 : 3.1)); const e = o.fly; o.root.position.set(o.from.x + (bx - o.from.x) * e, o.from.y + (by - o.from.y) * e + Math.sin(e * Math.PI) * 2.4, o.from.z + (z + 0.32 - o.from.z) * e); o.root.rotation.set(0, (1 - e) * 5, 0); if (o.fly >= 1) { o.land = 0; this.landed?.(o, bx, by, z); } }
      else { o.root.position.set(bx, by, z + 0.32); o.root.rotation.set(0, 0, -s.a); }
      // new things land with a squash that runs down the tower
      o.land = Math.min(1, o.land + dt * 3.2); const q = Math.sin(o.land * Math.PI * 3) * (1 - o.land) * 0.3; const size = 1 + 0.1 * (ride.items[k]?.star || 0); o.root.scale.set((1 + q) * size, (1 - q) * size, (1 + q) * size);
      const it = ride.items[k], I = o.info, tired = ride.rest[o.id] > 0 || it?.left === 0; I.left = it?.left; o.nap = (o.nap || 0) + ((tired ? 1 : 0) - (o.nap || 0)) * Math.min(1, dt * 6); if (o.nap > 0.01 && o.fly >= 1) { o.root.scale.multiplyScalar(1 - 0.2 * o.nap); o.root.rotation.z += 0.16 * o.nap * (k % 2 ? 1 : -1); const zz = this.zeds[naps]; if (zz && o.nap > 0.5) { naps++; const f = (t * 0.55 + k * 0.37) % 1, s = k % 2 ? 1 : -1; zz.visible = true; zz.position.set(bx + s * (1.15 + f * 0.4), by + it.h * 0.5 + f * 0.9, z + 0.6); zz.rotation.z = Math.sin(t * 3 + k) * 0.2; zz.scale.setScalar(Math.sin(f * Math.PI) * (0.75 + this.H * 0.03)); } }      // who has just helped slumps down and rests
      I.above = whole; I.flap = Math.max(0, I.flap - dt); I.honk = Math.max(0, I.honk - dt); I.grab = Math.max(0, I.grab - dt); for (const q of ['stomp', 'bounce', 'hop', 'smash', 'jet', 'eat']) I[q] = Math.max(0, (I[q] || 0) - dt); I.panic = ride.strain > 0.75 ? 1 : 0; if (o.id === 'sumo' && !I.stomp && Math.abs(ride.vx) > 3.2) I.stomp = 0.5; I.liftGoal = Math.max(0, (I.liftGoal || 0) - dt * 2); I.lift += ((I.liftGoal ? 1.6 : 0) - I.lift) * Math.min(1, dt * 12);
      o.tick?.(t, s.a, I);
      if (o.steam && Math.random() < dt * 5) this.puff(bx - 0.45, by + 0.95, z + 0.45, 1, ['#ffffff'], { v: 0.5, s: 0.12, g: -2, life: 1 });
    });
    { const d = this.coilDummy ||= new THREE.Object3D(); let n = 0; this.tower.forEach((o, k) => { const it = ride.items[k], s = spots[k]; if (!it?.star || !s || o.fly < 1) return; for (let i = 0; i < it.star && n < 60; i++) { const u = (i - (it.star - 1) / 2) * 0.36, v = -it.h * 0.5 + 0.2; d.position.set(s.x + Math.cos(s.a) * u + Math.sin(s.a) * v, s.y - Math.sin(s.a) * u + Math.cos(s.a) * v, z + 0.32 + 0.66); d.rotation.set(0, 0, -s.a); d.scale.setScalar(1 + Math.sin(t * 4 + k + i) * 0.08); d.updateMatrix(); this.stars.userData.set(n++, d.matrix); } }); d.scale.setScalar(0); d.updateMatrix(); for (let i = n; i < (this.starN || 0); i++) this.stars.userData.set(i, d.matrix); this.starN = n; }
    for (let i = naps; i < 4; i++) this.zeds[i].visible = false;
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
    if (ride.speed > 4 && ride.y <= 0 && Math.random() < dt * 14) { const l = LOOK[this.skin] || {}, d = l.dust || ['#ffffff', '#ffe6b8']; this.puff(ride.x + (Math.random() - 0.5) * 0.4, 0.1, z + 0.7, 1, [d[Math.floor(Math.random() * d.length)]], { v: 0.5, s: 0.1 * (l.big || 1.1), g: -1, life: l.dust ? 0.85 : 0.6 }); }
    const top = spots[spots.length - 1]; this.heaven(dt, t, ride, top, z); this.birds.forEach((b, k) => { b.visible = this.stage === 'ride' && !!top && this.H > 11.5 + k * 2.5 && !this.build && !this.over; if (!b.visible) return; const a = t * (0.9 + k * 0.13) + k * 1.7, r = 1.7 + (k % 2) * 0.7; b.position.set(top.topX + Math.cos(a) * r, top.topY + 0.9 + Math.sin(t * 2 + k) * 0.3 + k * 0.25, z + Math.sin(a) * r); b.rotation.y = -a; b.userData.w.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * Math.sin(t * 13 + k) * 0.8; }); });
    { const h = this.hint, on = ride.teeter && ride.phase === 'ride' && !this.over, s = Math.sign(ride.B) || 1; h.visible = on; if (on) { const k = 1 + Math.sin(t * 22) * 0.12; h.position.set(ride.x + s * (1.25 + Math.abs(Math.sin(t * 11)) * 0.3), 0.35 + ride.y, z + 0.9); h.rotation.set(0.5, s < 0 ? Math.PI : 0, 0); h.scale.setScalar(k * Math.min(1.7, 0.95 + this.H * 0.035)); } }
    this.swing = top ? (top.topX - ride.x) * 0.34 : 0; this.topX = top?.topX; this.camera(dt, t, ride); this.world.frame(dt, t, ride, this.cam.position);
    if (this.build) this.village(dt, t, ride);
  }

  /** The snake that winds round the tower and the saucer that holds its top. */
  crazy(dt, t, ride, spots, z) {
    const on = this.stage === 'ride' && !this.over && !this.build, k0 = on ? this.tower.findIndex((o) => o.id === 'snake' && o.fly >= 1) : -1, d = this.coilDummy ||= new THREE.Object3D(), n = 150;
    if (k0 >= 0 || this.coiled) {
      this.long = k0 >= 0 ? Math.min(1, (this.long || 0) + dt * 0.8) : 0; const from = Math.max(0, k0 - 3), to = spots.length - 1, bottom = k0 >= 0 ? spots[from] : null; let used = 0, lastP = null;
      if (k0 >= 0) { let H = 0; const seg = []; for (let k = from; k <= to; k++) { seg.push([H, ride.items[k], spots[k]]); H += ride.items[k].h; } const beads = Math.min(n, Math.ceil((H / 1.35) * 17)), show = Math.ceil(beads * this.long);
        for (let i = 0, k = 0; i < show; i++) { const h = (i / beads) * H; while (k < seg.length - 1 && h > seg[k + 1][0]) k++; const [h0, it, s] = seg[k], f = h - h0 - it.h / 2, a = (i / 17) * Math.PI * 2 + t * 0.25, r = 0.98 + Math.sin(t * 3 + i * 0.4) * 0.03, bx = s.x + Math.sin(s.a) * f + Math.cos(s.a) * Math.sin(a) * r, by = s.y + Math.cos(s.a) * f - Math.sin(s.a) * Math.sin(a) * r, bz = z + 0.32 + Math.cos(a) * r * 0.78; d.position.set(bx, by, bz); d.rotation.set(0, a, -s.a); d.scale.setScalar(Math.min(1, (show - i) / 6 + 0.75) * Math.min(1, i / 8 + 0.35)); d.updateMatrix(); this.coil.userData.set(i, d.matrix); used++; lastP = [bx, by, bz, a]; }
        if (lastP) { this.coilHead.visible = true; this.coilHead.position.set(lastP[0], lastP[1] + 0.25, lastP[2] + 0.1); this.coilHead.rotation.set(0.1, Math.sin(t * 1.3) * 0.6, Math.sin(t * 2) * 0.15); this.coilHead.scale.setScalar(1.25); } }
      d.scale.setScalar(0); d.updateMatrix(); for (let i = used; i < (this.coiled || 0); i++) this.coil.userData.set(i, d.matrix); this.coiled = used; if (!used) this.coilHead.visible = false;
    }
    const has = on && ride.has('ufo'), top = spots[spots.length - 1], u = this.saucer; u.visible = has && !!top; if (!u.visible) return;
    const act = ride.beam > 0, gy = top.topY + (act ? 2.6 : 4.6); this.saucerY += (gy - this.saucerY) * Math.min(1, dt * (act ? 12 : 3)); if (this.saucerY < 2) this.saucerY = gy; const gx = act ? ride.x + (top.topX - ride.x) * 0.5 : top.topX * 0.4 + Math.sin(t * 1.1) * 1.4;
    u.position.set(u.position.x + (gx - u.position.x) * Math.min(1, dt * 9), this.saucerY + Math.sin(t * 3) * 0.12, z + 0.2); u.rotation.y = t * 1.5; u.rotation.z = Math.sin(t * 2) * 0.1; u.userData.beam.visible = act; u.userData.beam.material.opacity = 0.28 + Math.sin(t * 30) * 0.08;
  }

  camera(dt, t, ride) {
    const goal = this.over ? 3 : Math.max(3.0, ride.height + 0.6); this.H += (goal - this.H) * Math.min(1, dt * (goal > this.H + 6 ? 3 : 1.7)); this.close += ((this.stage === 'title' ? 1 : 0) - this.close) * Math.min(1, dt * 1.7);
    const tall = 2 * Math.tan((this.cam.fov * Math.PI) / 360), H = this.H, asp = this.cam.aspect;
    let D = Math.max((H * 1.12 + 6.4) / tall, 9.8 / (tall * asp)), yaw = -0.15, pitch = 0.32, midY = H * 0.5 + 0.95 - D * tall * 0.075, ahead = 2.2;
    if (asp > 1) { D = (H * 1.15 + 5.4) / tall; yaw = -0.4; midY = H * 0.5 + 0.3; }
    if (this.close > 0.01) { const k = ease(clamp(this.close, 0, 1)); D += (Math.max(6.4 / tall, Math.min(17, 5.4 / (tall * asp))) - D) * k; yaw += (-0.62 - yaw) * k; pitch += (0.2 - pitch) * k; midY += (1.55 - midY) * k; ahead *= 1 - k; }
    this.open = (this.open || 0) + ((this.shop ? 1 : 0) - (this.open || 0)) * Math.min(1, dt * 5); if (this.open > 0.01) { const k = this.open, near = Math.max(4.2 / tall, 4.6 / (tall * Math.min(asp, 1))); D += (near - D) * k; midY += (1.0 - midY) * k; yaw += (-0.5 - yaw) * k; if (asp > 1) this.aside = D * tall * asp * 0.24 * k; else { midY -= D * tall * 0.235 * k; this.aside = 0; } } else this.aside = 0;      // in the garage: close by, and up or to the left, where nothing covers it
    if (this.over) { const k = ease(clamp(this.over.t / 1.1, 0, 1)), W = Math.max(8.5 / tall, 9.4 / (tall * asp)); D += (W - D) * k; yaw += (-0.55 + this.over.t * 0.05 - yaw) * k; pitch += (0.42 - pitch) * k; midY += (0.2 - midY) * k; ahead += (1.5 - ahead) * k; }
    if (this.build) { const k = ease(clamp(this.build.t / 3, 0, 1)), W = Math.max(13.5 / tall, 13.8 / (tall * asp)); D += (W - D) * k; yaw += (-0.42 + Math.min(this.build.t, 16) * 0.045 - yaw) * k; pitch += (0.36 - pitch) * k; midY += ((asp > 1 ? 1.6 : 0.4) - midY) * k; ahead += (2.2 - ahead) * k; }
    let x = ride.x * 0.12 + (this.stage === 'ride' && !this.over && !this.build ? this.swing || 0 : 0);          // the camera hardly follows, so both sides of the road stay in view
    if (this.stage === 'ride' && !this.over && !this.build && this.topX !== undefined) { const half = (D * tall * asp * 0.5) * 0.62, off = this.topX - x; if (Math.abs(off) > half) x += Math.sign(off) * (Math.abs(off) - half); }          // but the top of a leaning tower never leaves the picture
    x += (this.aside || 0); this.look.x += (x - this.look.x) * Math.min(1, dt * 5); this.look.y += (midY - this.look.y) * Math.min(1, dt * 3);
    const z = -ride.z - ahead, s = this.calm ? 0 : this.shake; this.shake *= Math.exp(-dt * 6);
    this.cam.position.set(this.look.x + Math.sin(yaw) * Math.cos(pitch) * D + Math.sin(t * 77) * s, this.look.y + Math.sin(pitch) * D + Math.cos(t * 91) * s, z + Math.cos(yaw) * Math.cos(pitch) * D);
    this.cam.lookAt(this.look.x, this.look.y, z); if (!this.calm && ride.phase === 'ride') this.cam.rotateZ(clamp(ride.B, -0.5, 0.5) * 0.1);
  }

  // ---------------------------------------------- the end: put it all down, and a village grows around it
  unload(ride) {
    const g = this.town = new THREE.Group(); this.scene.add(g); g.position.set(0, 0, -ride.z - 6);
    this.build = { t: 0, n: 0, left: [...this.tower].reverse(), done: [], folk: [], homes: [], rocket: 0, people: ride.folk };
    // enough homes for everyone who came along
    const n = clamp(Math.round(ride.folk / 2) + 2, 4, 9);
    for (let k = 0; k < n; k++) { const a = -1.25 + (2.5 * k) / (n - 1), h = villa(k), r = 8.4 + (k % 2) * 2.4; h.position.set(Math.sin(a) * r * 1.02, 0, -Math.cos(a) * r + 1.5); h.rotation.y = -a * 0.75; h.scale.setScalar(0.001); g.add(h); this.build.homes.push({ h, k: 0, at: 1.3 + k * 0.34 }); }
    const fire = this.build.fire = party(); fire.position.set(0, 0.05, -1.5); fire.scale.setScalar(0.001); g.add(fire);
    this.build.wires = [[-3.6, -3.4, 0.35, 7], [3.8, -3.6, -0.35, 7]].map(([x, z, ry, w]) => { const l = lights(w); l.position.set(x, 0, z); l.rotation.y = ry; l.scale.setScalar(0.001); g.add(l); return l; });
  }
  village(dt, t, ride) {
    const b = this.build, zero = -ride.z - 6, each = 0.24; b.t += dt; const spring = (k) => 1 + Math.sin(k * 11) * (1 - k) * 0.3;
    while (b.n < b.left.length && b.t > 0.6 + b.n * each) {
      const o = b.left[b.n], k = b.n++, big = STUFF[o.id].big, a = k * 2.399 + 0.4, r = (big ? 3.4 : 2.6) + ((k * 7) % 5) * 0.62;
      this.tower = this.tower.filter((q) => q !== o); ride.items = ride.items.filter((i) => i.uid !== o.uid);
      b.done.push({ o, from: o.root.position.clone(), to: V().set(Math.sin(a) * r * 1.15, 0.06, zero - 1.4 + Math.cos(a) * r * 0.95), k: 0, ry: Math.sin(a) * 0.4 });
    }
    for (const d of b.done) {
      if (d.k < 1) { d.k = Math.min(1, d.k + dt * 1.9); d.o.root.position.lerpVectors(d.from, d.to, d.k); d.o.root.position.y += Math.sin(d.k * Math.PI) * 2.6; d.o.root.rotation.set(0, d.ry + (1 - d.k) * 6, 0); if (d.k >= 1) { d.at = t; this.puff(d.to.x, 0.2, d.to.z, 7, ['#ffe6b8', '#ffffff'], { v: 2 }); this.settled?.(d); } }
      else { const q = Math.max(0, 1 - (t - d.at) * 2.4), w = Math.sin(q * 9) * q * 0.2; d.o.root.scale.set(1 + w, 1 - w, 1 + w); d.o.tick?.(t, 0, { above: 0.8, lift: 0, flap: 0, honk: 0, grab: 0 }); }
    }
    for (const h of b.homes) if (b.t > h.at && h.k < 1) { if (!h.k) { this.puff(this.town.position.x + h.h.position.x, 0.3, this.town.position.z + h.h.position.z + 1, 9, ['#ffe6b8', '#ffffff'], { v: 3 }); this.settled?.(); } h.k = Math.min(1, h.k + dt * 1.6); const s = 1.08 * Math.min(1, h.k * 2.6) * spring(h.k); h.h.scale.set(s, s * (2 - spring(h.k)), s); }
    const late = clamp((b.t - 3.4) * 1.5, 0.001, 1); b.fire.scale.setScalar(late * 1.25); b.fire.userData.flame.scale.set(1 + Math.sin(t * 13) * 0.08, 1 + Math.sin(t * 17) * 0.16, 1); for (const l of b.wires) l.scale.setScalar(clamp((b.t - 2.6) * 1.4, 0.001, 1));
    // everyone comes to the fire
    const want = Math.min(16, b.people + 2, Math.floor((b.t - 2.4) * 5)); while (b.folk.length < want) { const n = b.folk.length, a = n * 0.72 + 0.3, r = 2.35 + (n % 3) * 0.55, p = person({ shirt: SHIRTS[n % 6], cloth: CLOTHS[n % 4], skin: n, hat: HATS[n % 5], arms: n % 3 ? 'up' : 'wave' }); p.root.position.set(Math.sin(a) * r, 0.06, -1.5 + Math.cos(a) * r); p.root.rotation.y = Math.sin(a) * 0.5; p.born = t; this.town.add(p.root); b.folk.push(p); }
    b.folk.forEach((p, k) => { p.tick(t, 0, k); p.root.scale.setScalar(1.35 * Math.min(1, (t - p.born) * 4)); p.root.position.y = 0.06 + Math.abs(Math.sin(t * 5.9 + (k % 2) * 1.5)) * 0.3; });
    if (b.t > 4.4 && (b.rocket -= dt) < 0) { b.rocket = 0.55 + Math.random() * 0.5; const c = ['#ff2e7e', '#ffd21f', '#35b8f0', '#7dff8e', '#ff8a1f', '#ffffff']; this.speed = 0; const x = (Math.random() - 0.5) * 13; this.puff(x, 9 + Math.random() * 4, this.town.position.z - 9, 26, [c[(Math.random() * 6) | 0], c[(Math.random() * 6) | 0]], { v: 6.5, s: 0.24, g: 2.4, up: 0.4, life: 1.5 }); this.boom?.(); }
    if (!b.over && b.t > Math.max(5.6, 0.6 + b.left.length * each + 1.6)) { b.over = true; this.finished?.(); }
  }
  // ---------------------------------------------- what you meet on the way up, always behind the tower
  heaven(dt, t, ride, top, z) {
    const all = this.fliers ||= [      // what, from and to how many metres, how far out, how fast, how big, how far below the top
      [balloon(), 17, 44, 0.3, 0.22, 1.1, -0.12], [puffs(), 19, 46, 0.42, 0.16, 1.5, -0.1], [puffs(), 22, 46, 0.36, 0.13, 1.2, -0.28], [puffs(), 25, 46, 0.4, 0.19, 1.35, -0.2], [plane(), 25, 52, 0.42, 0.75, 1.0, -0.06],
      [sat(), 33, 1e9, 0.36, 0.3, 1.0, -0.05], [moonball(), 37, 80, 0, 0, 1.25, -0.13], [astro(), 41, 1e9, 0.27, 0.38, 1.7, -0.1], [shuttle(), 47, 1e9, 0.42, 0.5, 1.1, -0.15], [ringed(), 56, 1e9, 0, 0, 1.2, -0.3], [ufo(), 68, 1e9, 0.4, 0.6, 1.2, -0.2],
    ].map(([g, from, to, r, sp, s, dy], k) => { g.visible = false; this.scene.add(g); if (g.userData.beam) g.userData.beam.visible = false; return { g, from, to, r, sp, s, dy, k, on: 0 }; });
    const h = ride.height, show = this.stage === 'ride' && !!top && !this.over && !this.build && ride.phase === 'ride', H = this.H;
    for (const f of all) {
      f.on += ((show && h > f.from && h < f.to ? 1 : 0) - f.on) * Math.min(1, dt * 1.6); f.g.visible = f.on > 0.02 && !!top; if (!f.g.visible) continue;
      const a = t * f.sp + f.k * 1.7;
      if (f.r) { const r = H * f.r; f.g.position.set(top.topX * 0.6 + Math.cos(a) * r, top.topY + H * f.dy + Math.sin(t * 1.3 + f.k) * 0.4, z - 3 - (1 + Math.sin(a)) * r * 0.4); f.g.rotation.y = f.g.userData.tick ? -a : f.g.rotation.y + dt * 0.3; if (f.from === 41) f.g.rotation.set(Math.sin(t * 0.7) * 0.4, Math.sin(t * 0.4) * 0.7, Math.sin(t * 0.5) * 0.5); if (f.from === 47) f.g.rotation.set(0, 0, -0.9); }
      else f.g.position.set(top.topX * 0.3 + (f.from < 50 ? -0.23 : 0.24) * H, top.topY + H * f.dy, z - 9);
      f.g.scale.setScalar(f.s * (0.75 + H * 0.02) * Math.min(1, f.on * 1.1)); f.g.userData.tick?.(t);
    }
  }
  /** A picture of the tower as it stands now. Call it right after drawing. */
  photo() {
    const c = this.film ||= document.createElement('canvas'), src = this.gl.domElement, a = Math.min(src.width / src.height, 0.62), w = src.height * a; c.width = 208; c.height = Math.round(208 / a);
    c.getContext('2d').drawImage(src, (src.width - w) / 2, 0, w, src.height, 0, 0, c.width, c.height); return c;
  }

  /** Small pictures of every thing and vehicle, for the cards. */
  icons(ids) {
    const out = {}; let gl; const keep = [G.uZ.value, G.uAspect.value, G.uLine.value, G.uBend.value.x, G.uInk.value.clone()];
    try {
      const c = document.createElement('canvas'); gl = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true }); gl.setPixelRatio(1); gl.setSize(150, 150, false);
      const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 40), sun = new THREE.DirectionalLight('#fff', 2.6); sun.position.set(-3, 6, 6); sc.add(sun, new THREE.HemisphereLight('#fff', '#d8c0e0', 1.8)); G.uZ.value = -1e4; G.uAspect.value = 1; G.uLine.value = 0.02; G.uBend.value.x = 0; G.uInk.value.set('#1b2f9e');
      for (const id of ids) { const [kind, skin] = id.split(' '), ride = VEHICLE[kind], look = LOOK[skin], o = ride ? ride(kind === 'scooter' ? undefined : look, undefined, look) : MAKE[id](0); o.tick?.(0.3, 0, { above: 0.3, lift: 0, flap: 0, honk: 0, grab: 0 }); o.root.rotation.y = ride ? 2.5 : -0.35; sc.add(o.root); o.root.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o.root), m = b.getCenter(V()), z = b.getSize(V()), r = Math.max(z.x, z.y) * 0.57; cam.left = cam.bottom = -r; cam.right = cam.top = r; cam.position.set(m.x, m.y + 3.2, m.z + 12); cam.lookAt(m); cam.updateProjectionMatrix(); gl.render(sc, cam); out[id] = c.toDataURL('image/png'); sc.remove(o.root); }
    } catch { /* the cards work without pictures */ } finally { [G.uZ.value, G.uAspect.value, G.uLine.value, G.uBend.value.x] = keep; G.uInk.value.copy(keep[4]); gl?.dispose(); gl?.forceContextLoss?.(); }
    return out;
  }
  render() { this.gl.render(this.scene, this.cam); }
}
