// The picture: sky, camera, lights, everything that stands on the planet, and what flies about.
import { THREE, paint, stand, softBox, toonRamp } from './kit.js';
import { Planet } from './planet.js';
import { blockShapes, bin, forkShape, guard, pipShape, raccoon, sign, teacup, umbrella } from './actors.js';
import { angle, anyDir, carry, clamp, cross, dice, dot, flat, mix, reach, toward, turn, unit, walk } from '../ball.js';
import { LIGHTS, spikeSoon, spikeUp } from '../rules.js';

const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const ease = (x) => 1 - (1 - x) ** 3;
const RAYS = 22, RINGS = 6;

const SKY = {
  vertexShader: 'varying vec2 vP; uniform float uAspect; void main(){ vP = position.xy * vec2(uAspect, 1.); gl_Position = vec4(position.xy, 1., 1.); }',
  // Printed fruit-wrapping tissue: moons, stars and dots on a slanted grid.
  fragmentShader: /* glsl */`precision highp float; varying vec2 vP; uniform vec2 uOff; uniform vec3 uA, uB; uniform float uDim;
    float star(vec2 p, float r){ float a = atan(p.x, p.y), n = 5.; float k = 6.28318 / n; float d = cos(floor(.5 + a / k) * k - a) * length(p); return smoothstep(.012, -.012, d - r * (.62 + .3 * cos(n * a))); }
    void main(){ vec2 p = vP * 1.55 + uOff; p = mat2(.92,.39,-.39,.92) * p; vec2 c = floor(p * 1.6), f = (fract(p * 1.6) - .5) / 1.6;
      float w = mod(c.x + c.y * 2., 3.), m = 0.;
      if (w < .5) m = smoothstep(.012, -.012, length(f) - .13) * smoothstep(-.012, .012, length(f - vec2(.065, .04)) - .115);
      else if (w < 1.5) m = star(f, .1); else m = smoothstep(.012, -.012, length(f) - .035) + smoothstep(.01, -.01, abs(length(f) - .085) - .012);
      vec3 col = mix(uA, uB, clamp(m, 0., 1.)); col *= 1. - .16 * dot(vP * vec2(.45, .55), vP * vec2(.45, .55));
      gl_FragColor = vec4(col * uDim, 1.); #include <colorspace_fragment>
    }`.replace('#include', '\n#include').replace('fragment>', 'fragment>\n'),
};

const BEAM = {
  vertexShader: 'attribute vec3 at; varying vec3 vAt; void main(){ vAt = at; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: /* glsl */`varying vec3 vAt; uniform float uRed, uAlert, uTime;
    void main(){ float side = min(vAt.x, 1. - vAt.x), far = vAt.y, end = vAt.z;
      vec3 c = mix(vec3(1., .92, .4), vec3(1., .16, .17), uRed);
      float a = mix(.74, .5, far) * mix(1., .68, uRed);
      if (uRed > .5) a += .26 * step(.5, fract(far * 7. - uTime * .9));
      float rim = max(smoothstep(.955, .985, end), smoothstep(.03, .012, side));
      c = mix(c, mix(vec3(1.), vec3(1., .85, .8), uRed), rim); a = max(a, rim * .95);
      float fill = step(far, uAlert) * step(.001, uAlert); c = mix(c, vec3(1., .33, .1), fill * (1. - rim)); a = max(a, fill * .82);
      gl_FragColor = vec4(c, a); #include <colorspace_fragment>
    }`.replace('#include', '\n#include').replace('fragment>', 'fragment>\n'),
};

export class Stage {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.quality = 2;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.5, 120);
    this.sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...SKY, depthTest: false, depthWrite: false, uniforms: { uAspect: { value: 1 }, uOff: { value: new THREE.Vector2() }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uDim: { value: 1 } } }));
    this.sky.frustumCulled = false; this.sky.renderOrder = -10;
    this.sun = new THREE.DirectionalLight('#fff6e2', 2.5);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.radius = 2.5;
    this.sun.shadow.bias = -0.0015; this.sun.shadow.normalBias = 0.03;
    this.hemi = new THREE.HemisphereLight('#ffffff', '#b9a4c8', 1.5);
    this.planet = new Planet(r);
    this.set = new THREE.Group();          // everything that belongs to one heist
    this.scene.add(this.sky, this.sun, this.sun.target, this.hemi, this.planet.group, this.set);

    this.hero = raccoon(); this.can = bin(); this.cup = teacup();
    this.scene.add(this.hero.root, this.can.root, this.cup.root);
    this.arrow = this.makeArrow(); this.scene.add(this.arrow);
    this.pad = new THREE.Mesh(new THREE.RingGeometry(1.45, 1.62, 40), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
    this.scene.add(this.pad);
    this.makeBits();
    this.look = { p: [0, 0, 1], up: [0, 1, 0] };
    this.off = [0, 0];
    this.view = { orbit: 0, zoom: 1 };     // 0 = over the shoulder, 1 = the whole planet
    this.shake = 0;
    this.eye = new THREE.Vector3();
    this.calm = false;
    this.resize();
  }

  setQuality(q) {
    this.quality = q;
    this.renderer.shadowMap.enabled = q > 0;
    this.sun.castShadow = q > 0;
    this.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
    this.resize();
  }

  resize() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, [1, 1.35, 2][this.quality]));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.sky.material.uniforms.uAspect.value = w / h;
    this.w = w; this.h = h;
    // Always show at least this much of the world, whatever the shape of the window.
    const tall = Math.tan((this.camera.fov * Math.PI) / 360) * 2;
    this.walkDist = Math.max(12.4 / tall, 9.2 / (tall * this.camera.aspect));
    this.orbitDist = (R) => Math.max((R * 3.3) / tall, (R * 2.55) / (tall * this.camera.aspect));
  }

  makeArrow() {
    const s = new THREE.Shape();
    s.moveTo(0, 0.42); s.lineTo(0.36, -0.16); s.lineTo(0, -0.02); s.lineTo(-0.36, -0.16); s.closePath();
    const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); g.scale(1, 1, -1);
    const back = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#2a2430', side: THREE.DoubleSide, depthWrite: false, transparent: true, opacity: 0.55 }));
    const top = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, depthWrite: false, transparent: true }));
    back.scale.setScalar(1.3); back.position.set(0, -0.01, -0.035); top.renderOrder = 3; back.renderOrder = 2;
    const o = new THREE.Group(); o.add(back, top); return o;
  }

  makeBits() {
    const n = this.nBits = 420;
    this.bits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshToonMaterial({ gradientMap: toonRamp() }), n);
    this.bits.frustumCulled = false;
    this.bits.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.bit = Array.from({ length: n }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 0, max: 1, g: 0 }));
    const c = new THREE.Color('#fff');
    for (let i = 0; i < n; i++) { this.bits.setColorAt(i, c); this.bits.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); }
    this.nextBit = 0;
    this.scene.add(this.bits);
  }
  /** Throw little drops: from place p (Vector3), n of them, colours, speed, size. */
  burst(p, n, colors, { speed = 4, size = 0.12, up = null, g = 9, life = 0.8, spread = 1 } = {}) {
    if (this.calm) n = Math.ceil(n / 3);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const k = this.nextBit; this.nextBit = (k + 1) % this.nBits;
      const b = this.bit[k];
      b.p.copy(p);
      b.v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.8) * spread);
      if (up) b.v.addScaledVector(up, speed * (0.5 + Math.random() * 0.6));
      b.life = b.max = life * (0.6 + Math.random() * 0.8); b.s = size * (0.5 + Math.random()); b.g = g;
      this.bits.setColorAt(k, c.set(colors[i % colors.length]));
    }
    this.bits.instanceColor.needsUpdate = true;
  }
  bitsStep(dt) {
    const m = new THREE.Matrix4();
    for (let i = 0; i < this.nBits; i++) {
      const b = this.bit[i];
      if (b.life <= 0) { if (b.s) { b.s = 0; this.bits.setMatrixAt(i, m.makeScale(0, 0, 0)); } continue; }
      b.life -= dt;
      const l = b.p.length() || 1;
      b.v.addScaledVector(b.p, (-b.g * dt) / l);
      b.p.addScaledVector(b.v, dt);
      const s = b.s * Math.min(1, Math.max(0, b.life / b.max) * 2.4);
      m.makeScale(s, s, s).setPosition(b.p);
      this.bits.setMatrixAt(i, m);
    }
    this.bits.instanceMatrix.needsUpdate = true;
  }

  /** Put up a heist. */
  build(heist, look, rotten) {
    const L = heist.level, R = L.R;
    this.R = R;
    this.planet.dress(look, rotten);
    this.sky.material.uniforms.uA.value.set(look.sky); this.sky.material.uniforms.uB.value.set(look.sky2);
    this.hemi.groundColor.set(look.sky);
    this.set.traverse((o) => { o.geometry?.dispose?.(); });
    this.set.clear();
    this.guards = heist.guards.map((g) => {
      const a = guard(g.kind);
      const beam = this.makeBeam(g.kind);
      const see = sign('!', '#e8202c', '#fff'), ask = sign('?', '#ffd23f', '#2a2430');
      a.root.add(see, ask); see.position.y = ask.position.y = g.kind === 'mill' ? 2.7 : 2.45;
      this.set.add(a.root, beam.mesh);
      return { ...a, beam, see, ask, step: 0 };
    });
    this.umbrellas = heist.picks.map((k, i) => { const u = umbrella(i); stand(u.root, k.v, anyDir(k.v), R); this.set.add(u.root); return { ...u, gone: 0 }; });
    const roll = dice(L.k * 13 + 5), one = new THREE.Object3D();
    const many = (shape, list, mat = paint(), cast = true) => {
      if (!list.length) return null;
      const m = new THREE.InstancedMesh(shape, mat, list.length);
      m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; this.set.add(m); return m;
    };
    for (const kind of ['cube', 'tin', 'cork']) {
      const list = L.blocks.filter((b) => b.kind === kind);
      const m = many(blockShapes[kind](), list);
      list.forEach((b, i) => {
        // Sugar cubes line up with their neighbour, so a row reads as a wall.
        const n = list.reduce((s, o) => (o !== b && angle(o.v, b.v) < (s ? angle(s.v, b.v) : 1.25 / R) ? o : s), null);
        const d = n ? toward(b.v, n.v) : turn(b.v, anyDir(b.v), roll() * 6);
        stand(one, b.v, d, R, -0.06); one.scale.setScalar(0.96 + roll() * 0.1); one.updateMatrix(); m.setMatrixAt(i, one.matrix);
      });
    }
    one.scale.setScalar(1);
    this.jams = L.jam.map((j, k) => {
      const pts = 30, pos = [], idx = [], base = anyDir(j.v), wob = roll() * 6;
      const ring = (f, lift) => { for (let i = 0; i < pts; i++) { const a = (i / pts) * Math.PI * 2; const q = walk(j.v, turn(j.v, base, a), ((j.r * f * (1 + 0.09 * Math.sin(a * 3 + wob) + 0.05 * Math.sin(a * 5))) / R)).p; pos.push(q[0] * (R + lift), q[1] * (R + lift), q[2] * (R + lift)); } };
      ring(1.02, 0.012); ring(0.93, 0.09); ring(0.5, 0.1); pos.push(j.v[0] * (R + 0.1), j.v[1] * (R + 0.1), j.v[2] * (R + 0.1));
      for (let r = 0; r < 2; r++) for (let i = 0; i < pts; i++) { const n = (i + 1) % pts, a = r * pts + i, b = r * pts + n; idx.push(a, b, a + pts, b, b + pts, a + pts); }
      for (let i = 0; i < pts; i++) idx.push(2 * pts + i, 2 * pts + ((i + 1) % pts), 3 * pts);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ color: '#7d1f56', specular: '#8a4a70', shininess: 60, side: THREE.DoubleSide })); m.receiveShadow = true; this.set.add(m); return m;
    });
    this.forks = many(forkShape(), L.spikes);
    this.holes = many(new THREE.CircleGeometry(0.34, 14).rotateX(-Math.PI / 2), L.spikes, new THREE.MeshBasicMaterial({ color: '#2a2430' }), false);
    L.spikes.forEach((s, i) => { stand(one, s.v, anyDir(s.v), R, 0.025); one.scale.set(1, 1, 0.55); one.updateMatrix(); this.holes.setMatrixAt(i, one.matrix); });
    one.scale.setScalar(1);
    this.pips = many(pipShape(), heist.pips);
    if (this.pips) this.pips.receiveShadow = false;
    this.pipPop = heist.pips.map(() => 0);
    this.look.p = L.start; this.look.up = L.up; this.lead = [0, 0, 0];
    this.view.orbit = 0;
    this.binUp = 1; this.fly = 0; this.happy = 0; this.boom = 0; this.splat = 0;
    this.hero.root.visible = true; this.can.root.visible = false; this.cup.root.visible = true; this.cup.root.scale.setScalar(1);
    this.set.visible = true; this.planet.whole.visible = true; this.planet.glow.visible = true;
    this.crack = 0;
  }

  makeBeam(kind) {
    const n = (RAYS + 1) * (RINGS + 1);
    const g = new THREE.BufferGeometry();
    const pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage), at = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', pos); g.setAttribute('at', at);
    const idx = [];
    for (let i = 0; i < RAYS; i++) for (let j = 0; j < RINGS; j++) { const a = i * (RINGS + 1) + j, b = a + RINGS + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    g.setIndex(idx);
    const m = new THREE.ShaderMaterial({ ...BEAM, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uRed: { value: kind === 'ketchup' ? 1 : 0 }, uAlert: { value: 0 }, uTime: { value: 0 } } });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 1;
    return { mesh, pos, at, kind };
  }
  drawBeam(b, g, blocks, R) {
    const L = LIGHTS[b.kind], full = L.range / R, H = R + 0.05;
    let o = 0;
    for (let i = 0; i <= RAYS; i++) {
      const u = i / RAYS, d = turn(g.p, g.d, L.half * (1 - 2 * u));
      let far = full;
      for (const k of blocks) { if (k.kind === 'none' && angle(k.v, g.p) < 0.01) continue; const a = reach(g.p, d, k.v, k.r / R); if (a < far) far = a; }
      for (let j = 0; j <= RINGS; j++) {
        const f = j / RINGS, w = walk(g.p, d, 0.03 + far * f).p;
        b.pos.array[o] = w[0] * H; b.pos.array[o + 1] = w[1] * H; b.pos.array[o + 2] = w[2] * H;
        b.at.array[o] = u; b.at.array[o + 1] = (far * f) / full; b.at.array[o + 2] = f; o += 3;
      }
    }
    b.pos.needsUpdate = b.at.needsUpdate = true;
  }

  /** Which way on the ground is "x right, y up" on the screen? */
  aim(x, y) {
    const { p, up } = this.look;
    return unit(mix(cross(up, p), x, up, y));
  }

  /** Where a place on the ground is on the screen, or null when it is behind the horizon. */
  spot(v, lift = 0) {
    const q = v3(v).multiplyScalar(this.R + lift);
    const seen = q.clone().normalize().dot(this.camera.position.clone().sub(q).normalize()) > 0.02;
    q.project(this.camera);
    return { x: (q.x * 0.5 + 0.5) * this.w, y: (0.5 - q.y * 0.5) * this.h, seen };
  }

  heistFrame(dt, t, H) {
    const R = this.R, me = H.me, on = H.phase === 'sneak' || H.phase === 'escape' || H.phase === 'caught';
    // --- raccoon and bin
    const hidden = me.hide, target = hidden;
    this.binUp += (1 - target - this.binUp) * Math.min(1, dt * 26);
    const drop = this.binUp;
    this.hero.root.visible = !this.fly && drop > 0.12 && H.phase !== 'done';
    this.happy = Math.max(0, this.happy - dt);
    stand(this.hero.root, me.p, me.d, R); this.hero.root.scale.setScalar(1.14);
    this.hero.move(dt, t, H.phase === 'caught' ? 0 : me.go, this.happy > 0 ? 1 : 0);
    if (H.phase === 'caught') this.hero.body.rotation.set(-0.5, t * 9, 0);
    this.can.root.visible = drop < 0.9 && !this.fly && H.phase !== 'caught' && H.phase !== 'done';
    stand(this.can.root, me.p, me.d, R, drop * 1.9);
    const rattle = me.lit ? 0.05 + 0.1 * (1 - me.cover) : 0;
    this.can.root.rotateZ(Math.sin(t * 47) * rattle); this.can.root.rotateX(Math.cos(t * 41) * rattle);
    this.can.root.scale.setScalar(1 - drop * 0.25);
    this.can.lid.position.y = 1.13 + (me.lit ? Math.abs(Math.sin(t * 23)) * 0.07 : 0.035 + 0.02 * Math.sin(t * 2)) + drop * 0.8;
    // --- cup
    const bob = Math.sin(t * 2.1) * 0.06;
    stand(this.cup.root, H.level.start, H.level.up, R, 0.12 + bob + this.fly);
    this.cup.root.rotateY(-0.6);
    stand(this.pad, H.level.start, H.level.up, R, 0.05); this.pad.rotateX(-Math.PI / 2);
    this.pad.visible = H.phase === 'escape' && !this.fly;
    if (this.pad.visible) this.pad.scale.setScalar(1 + ((t * 1.6) % 1) * 0.5);
    // --- arrow at your feet
    const goal = H.goal();
    this.arrow.visible = on && !!goal && angle(goal, me.p) * R > 2.2 && !me.lit;
    if (this.arrow.visible) {
      const d = toward(me.p, goal), w = walk(me.p, d, (1.15 + Math.sin(t * 6) * 0.08) / R);
      stand(this.arrow, w.p, w.d, R, 0.09);
      this.arrow.children[1].material.color.set(H.phase === 'escape' ? '#7dff9c' : '#ffffff');
    }
    // --- guards
    H.guards.forEach((g, i) => {
      const a = this.guards[i];
      if (g.out) {
        // knocked off the planet: up, away and spinning
        const k = g.out;
        a.root.visible = k < 1.6;
        const w = walk(g.p, g.push, (k * 5.5) / R);
        stand(a.root, w.p, w.d, R, k * 9 + 0.2);
        a.body.rotation.set(k * 13, k * 4, 0); a.root.scale.setScalar(Math.max(0.05, 1 - k * 0.45));
        a.beam.mesh.visible = a.see.visible = a.ask.visible = false;
        return;
      }
      stand(a.root, g.p, g.d, R);
      const walkK = g.still ? 0 : 1; a.step += dt * (H.phase === 'escape' ? 17 : 9) * walkK;
      const hop = Math.abs(Math.sin(a.step)) * walkK;
      a.body.position.y = hop * 0.1; a.body.rotation.set(0, 0, Math.sin(a.step) * 0.1 * walkK);
      a.body.scale.set(1 + 0.04 * (1 - hop) * walkK, 1 - 0.05 * (1 - hop) * walkK, 1 + 0.04 * (1 - hop) * walkK);
      const lights = H.phase === 'sneak' || H.phase === 'caught';
      a.beam.mesh.visible = lights;
      if (lights) {
        this.drawBeam(a.beam, g, H.level.blocks, R);
        const u = a.beam.mesh.material.uniforms; u.uAlert.value = Math.min(1, g.alert); u.uTime.value = t;
      }
      a.see.visible = lights && g.alert > 0.05; a.ask.visible = lights && !a.see.visible && !!g.fooled;
      if (a.see.visible) a.see.scale.setScalar(0.8 + Math.min(1, g.alert) * 0.55);
    });
    // --- umbrellas
    H.picks.forEach((k, i) => {
      const u = this.umbrellas[i];
      if (!k.taken) { u.top.rotation.y = t * 0.5 + i; stand(u.root, k.v, anyDir(k.v), R, Math.abs(Math.sin(t * 2 + i)) * 0.05); return; }
      u.gone += dt; u.root.visible = u.gone < 1.2;
      stand(u.root, k.v, anyDir(k.v), R, u.gone * u.gone * 16 + u.gone * 3); u.top.rotation.y += dt * 26; u.root.scale.setScalar(Math.max(0.01, 1 - u.gone * 0.5));
    });
    // --- forks and pips
    const one = this.dummy ||= new THREE.Object3D();
    if (this.forks) {
      H.level.spikes.forEach((s, i) => {
        const up = spikeUp(s, H.t), soon = spikeSoon(s, H.t);
        s.y = (s.y ?? 0) + ((up ? 1 : soon ? 0.22 : 0) - (s.y ?? 0)) * Math.min(1, dt * (up ? 30 : 12));
        const base = (this.fdir ||= new Map()); let d = base.get(s); if (!d) base.set(s, d = anyDir(s.v));
        one.scale.setScalar(1); stand(one, s.v, d, R, -1.42 + s.y * 1.42 + (soon ? Math.sin(t * 60) * 0.03 : 0)); one.updateMatrix(); this.forks.setMatrixAt(i, one.matrix);
      });
      this.forks.instanceMatrix.needsUpdate = true;
    }
    if (this.pips) {
      H.pips.forEach((c, i) => {
        if (c.taken) this.pipPop[i] = Math.min(1, this.pipPop[i] + dt * 5);
        const k = this.pipPop[i];
        stand(one, c.v, turn(c.v, anyDir(c.v), t * 2.2 + i), R, 0.34 + Math.sin(t * 3 + i) * 0.05 + k * 1.1); one.scale.setScalar((1.25 - k * 1.25) || 0.0001); one.updateMatrix(); this.pips.setMatrixAt(i, one.matrix);
      });
      this.pips.instanceMatrix.needsUpdate = true;
    }
    // --- cracks
    const want = H.phase === 'escape' ? 0.75 + 0.35 * (1 - H.left / H.leftMax) : ((H.picks.length - H.remaining) / H.picks.length) * 0.5;
    this.crack += (want - this.crack) * Math.min(1, dt * 9);
    this.planet.shared.uCrack.value = this.crack + this.boom * 0.5; this.boom *= Math.exp(-dt * 7);
    this.planet.shared.uBeat.value = H.phase === 'escape' ? 0.6 + 0.6 * Math.sin(t * 22) : 0;
    // --- camera follows, never twisting
    // It looks a little ahead of where you are going, so guards come into view early.
    this.lead ||= [0, 0, 0];
    const ahead = me.go > 0 ? me.d : [0, 0, 0], q = 1 - Math.exp(-dt * 2.4);
    this.lead = this.lead.map((x, i) => x + (ahead[i] - x) * q);
    const far = Math.hypot(...this.lead);
    const goalP = far > 0.02 ? walk(me.p, flat(me.p, this.lead), (far * 1.9) / R).p : me.p, k = 1 - Math.exp(-dt * 8);
    const a = angle(this.look.p, goalP);
    if (a > 1e-5) {
      const next = walk(this.look.p, toward(this.look.p, goalP), a * k).p;
      const right = cross(this.look.up, this.look.p), move = toward(this.look.p, next), m = a * k;
      this.off[0] += dot(move, right) * m * 0.75; this.off[1] += dot(move, this.look.up) * m * 0.75;
      this.look.up = carry(this.look.p, this.look.up, next); this.look.p = next;
    }
    if (H.phase === 'escape' && !this.calm) this.shake = Math.max(this.shake, 0.05 + 0.08 * (1 - H.left / H.leftMax));
  }

  cameraFrame(dt, t) {
    const R = this.R, P = v3(this.look.p), U = v3(this.look.up), o = ease(clamp(this.view.orbit, 0, 1));
    const D = this.walkDist * this.view.zoom;
    const tilt = 0.54;                                                   // how far back the camera leans while walking
    const near = P.clone().multiplyScalar(R + 0.4 + D * Math.cos(tilt)).addScaledVector(U, -D * Math.sin(tilt));
    const nearLook = P.clone().multiplyScalar(R + 0.2).addScaledVector(U, 0.9);
    const far = P.clone().multiplyScalar(R + 0.0 + this.orbitDist(R)), farLook = new THREE.Vector3().addScaledVector(U, R * 0.04);
    const eye = near.lerp(far, o), at = nearLook.lerp(farLook, o);
    if (this.shake > 0.001) {
      const s = this.calm ? 0 : this.shake; eye.addScaledVector(U, Math.sin(t * 71) * s).addScaledVector(U.clone().cross(P), Math.cos(t * 83) * s); this.shake *= Math.exp(-dt * 6);
    }
    this.camera.position.copy(eye); this.camera.up.copy(U); this.camera.lookAt(at);
    this.sky.material.uniforms.uOff.value.set(this.off[0] + t * 0.006, this.off[1]);
    // The sun sits over your left shoulder wherever you walk.
    const side = U.clone().cross(P);
    const aimAt = P.clone().multiplyScalar(R * (1 - o));
    this.sun.position.copy(aimAt).addScaledVector(P, 17).addScaledVector(U, 6.5).addScaledVector(side, -7.5);
    this.sun.target.position.copy(aimAt);
    const c = this.sun.shadow.camera, size = o > 0.5 ? R * 1.6 : Math.max(9.5, 7.2 * Math.max(1, this.camera.aspect * 0.8));
    if (c.right !== size) { c.left = c.bottom = -size; c.right = c.top = size; c.near = 1; c.far = 45; c.updateProjectionMatrix(); }
  }

  render() { this.renderer.render(this.scene, this.camera); }
}
export { v3, ease };
