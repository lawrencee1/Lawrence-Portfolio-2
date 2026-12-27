// The road and everything beside it, built in short pieces ahead of the scooter. Also the sky, which turns from dawn to dusk.
import { G, THREE, ball, bent, bake, cone, crowd, box, glow, mesh, paint, part, soft, tube } from './kit.js';
import { SCENE, arch, cow, duck, flag, holeShape, log, person, pillar, scooter, thief, truck, villa, warning } from './models.js';
import { CLEAR, HALF, LEG, PLACES, nameOf, placeAt } from '../route.js';
import { Ride } from '../rules.js';

const LONG = 20, PIECES = 9;
// each place has its own light: top of the sky, bottom of the sky, sunlight, how strong, shade light, outline ink, how dark, sun colour, sun height, how far you see
const LOOK = {
  village: ['#6fb7e8', '#ffd0b0', '#ffe2b8', 2.4, '#c9b6e8', '#2a2358', 0, '#fffbe0', 22, 125], rice: ['#2fa8ef', '#d8f3ff', '#fff6df', 2.8, '#bcd4ff', '#1d1f55', 0, '#fffbe0', 46, 130],
  town: ['#f0567a', '#ffc24d', '#ffc27a', 2.5, '#e8a0c8', '#33184a', 0.2, '#ffe36b', 27, 125], coast: ['#3a2a86', '#ff7a6b', '#ffa28c', 2.0, '#b09af0', '#160f3a', 0.5, '#ffd34a', 9, 130],
  mount: ['#7fc4cf', '#e6f1e2', '#fff3dc', 2.5, '#a9c6c0', '#24344a', 0, '#ffffff', 40, 98], rain: ['#0c1040', '#3a3f96', '#aebcff', 1.7, '#8f96f0', '#080826', 1, '#dfe6ff', 38, 105],
};
const POOL = { palm: 46, bush: 46, home: 16, hut: 8, rice: 120, janur: 16, shop: 14, shop2: 14, post: 14, rock: 30, sail: 6, pine: 26 };

export class World {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group(); scene.add(this.root);
    const road = new THREE.PlaneGeometry(HALF * 2 + 0.7, 190, 6, 76); road.rotateX(-Math.PI / 2); road.translate(0, 0, -78);
    const m = new THREE.MeshToonMaterial({ color: '#ffffff' });
    m.userData = { key: 'road', uniforms: { uEnd: this.uEnd = { value: 1e6 }, uWet: this.uWet = { value: 0 } }, vHead: 'varying vec2 vRoad;', vTail: '\n vRoad = vec2((modelMatrix * vec4(transformed, 1.)).x, (modelMatrix * vec4(transformed, 1.)).z);', fHead: 'varying vec2 vRoad; uniform float uEnd, uWet;',
      fColor: `if (-vRoad.y > uEnd) discard; float rx = abs(vRoad.x); vec3 tar = mix(vec3(.235, .22, .37), vec3(.07, .08, .26), uWet); float shine = uWet * smoothstep(.62, .9, fract(sin(floor(vRoad.y * 1.4) * 7.1 + floor(vRoad.x * 1.2) * 3.3) * 91.7)); tar += shine * vec3(.035, .045, .13); float patch_ = step(.55, fract(sin(floor(vRoad.y / 7.) * 12.98) * 437.5)); tar *= 1. + .07 * patch_;
        diffuseColor.rgb = rx > 3.5 ? (fract(vRoad.y / 2.4) < .5 ? vec3(.92, .12, .13) : vec3(1., .93, .8)) : (rx < .075 && fract(vRoad.y / 5.) < .5 ? vec3(1., .82, .2) : tar);` };
    this.roadMesh = new THREE.Mesh(road, bent(m)); this.roadMesh.receiveShadow = true; this.roadMesh.frustumCulled = false; scene.add(this.roadMesh);
    this.ground = new THREE.MeshToonMaterial({ vertexColors: true, side: THREE.DoubleSide }); this.ground.userData = { key: 'ground' }; bent(this.ground);
    this.pools = {};
    for (const [k, n] of Object.entries(POOL)) { const c = crowd(SCENE[k](), n, { ink: k !== 'rice' }); scene.add(c); this.pools[k] = { set: c.userData.set, free: Array.from({ length: n }, (_, i) => i) }; }
    this.sky = this.makeSky(); scene.add(this.sky);
    this.sun = new THREE.DirectionalLight('#fff', 2.6); this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.bias = -0.0012; this.sun.shadow.normalBias = 0.05;
    const c = this.sun.shadow.camera; c.left = -15; c.right = 15; c.top = 22; c.bottom = -12; c.near = 1; c.far = 70;
    this.hemi = new THREE.HemisphereLight('#fff', '#c9a0c0', 1.7); scene.add(this.sun, this.sun.target, this.hemi);
    this.things = new Map(); this.off = new THREE.Matrix4().makeScale(0, 0, 0); this.dummy = new THREE.Object3D();
    this.holeGeo = holeShape();
  }

  makeSky() {
    const g = new THREE.Group(), m = this.skyMat = new THREE.ShaderMaterial({ depthWrite: false, depthTest: false, uniforms: { uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uT: { value: 0 }, uUp: this.uUp = { value: 0 }, uAsp: G.uAspect },
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 1., 1.); }',
      // painted in broad strokes, like the sky on a truck
      fragmentShader: `varying vec2 vP; uniform vec3 uA, uB; uniform float uT, uUp, uAsp; float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } void main(){ float y = vP.y * .5 + .5 + .012 * sin(vP.x * uAsp * 5. + vP.y * 9.); y = clamp((y - .42) / .58, 0., 1.); float s = floor(y * 7. + .5) / 7.; vec3 c = mix(uB, uA, mix(y, s, .75));
        // the higher the tower, the further down space comes: blue, violet, then black with stars
        float h = vP.y * .5 + .5 + .01 * sin(vP.x * uAsp * 6.), top = mix(1.5, .5, uUp), k = clamp((h - top + .3) / .42, 0., 1.); k = mix(k, floor(k * 6. + .5) / 6., .7);
        c = mix(c, vec3(.16, .11, .5), smoothstep(0., .5, k) * .92); c = mix(c, vec3(.012, .01, .06), smoothstep(.42, 1., k));
        vec2 g = vec2(vP.x * uAsp, vP.y) * 17., id = floor(g), f = fract(g) - .5; float r = hash(id); if (r > .8) { vec2 o = (vec2(hash(id + 3.), hash(id + 7.)) - .5) * .7; float d = length(f - o), z = .035 + .07 * hash(id + 11.); c += vec3(1., .95, .8) * smoothstep(z, z * .35, d) * smoothstep(.55, .95, k) * (.65 + .35 * sin(uT * 2.5 + r * 90.)); }
        gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n}` });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; q.renderOrder = -20; g.add(q);
    const back = this.back = new THREE.Group(); g.add(back);
    const flat = (color) => new THREE.MeshBasicMaterial({ color, depthWrite: false });
    this.hillMats = [flat('#fff'), flat('#fff'), flat('#fff')];
    const hill = (pts, mat, z) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); const h = new THREE.Mesh(new THREE.ShapeGeometry(s), mat); h.position.z = z; h.renderOrder = -12 - z / 100; back.add(h); return h; };
    this.disc = new THREE.Mesh(new THREE.CircleGeometry(11, 40), flat('#fff6c8')); this.disc.position.set(34, 26, -175); this.disc.renderOrder = -16; back.add(this.disc);
    hill([[-120, -60], [-62, -10], [-34, 24], [-28, 27], [-22, 24], [-14, 27], [-8, 24], [24, -12], [90, -60]], this.hillMats[0], -165).renderOrder = -15;
    hill([[-30, -60], [6, -14], [34, 6], [40, 8], [48, 4], [80, -16], [130, -60]], this.hillMats[1], -160).renderOrder = -14;
    this.clouds = Array.from({ length: 5 }, (_, i) => { const c = new THREE.Group(), mat = this.cloudMat ||= flat('#ffffff'); for (const [x, y, r] of [[0, 0, 4], [4.6, -0.6, 3], [-4.6, -0.7, 2.8], [1.6, 1.8, 3]]) { const b = new THREE.Mesh(new THREE.CircleGeometry(r, 20), mat); b.position.set(x, y, 0); b.renderOrder = -13; c.add(b); } c.position.set(-60 + i * 30, 26 + ((i * 7) % 4) * 6, -150); c.scale.set(1.3, 0.62, 1); back.add(c); return c; });
    return g;
  }

  reset(route, { towns = [], best = 0 } = {}) {
    for (const p of this.pieces || []) this.drop(p);
    for (const o of this.things.values()) this.scene.remove(o.root);
    this.things.clear();
    this.route = route; this.towns = towns; this.best = best; this.uEnd.value = 1e6; this.pieces = []; this.made = -1; this.look = null;
    for (let i = -1; i < PIECES - 1; i++) this.piece(i);
    this.made = PIECES - 2;
  }
  /** The road stops here: a village will stand on it. */
  stopRoad(z) { this.uEnd.value = Math.ceil(z); }
  rand(i, k) { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); }

  /** One 20 metre piece of land with what grows on it. */
  piece(i) {
    const z0 = i * LONG, n = placeAt(z0 + 1), name = nameOf(n), open = n > 0 && z0 + 1 - n * LEG < CLEAR, pos = [], col = [], c = new THREE.Color();
    const quad = (a, b, d, e, color) => { pos.push(...a, ...b, ...d, ...b, ...e, ...d); c.set(color); for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b); };
    const N = 5, step = LONG / N;
    const strip = (x0, y0, x1, y1, color, wave = 0) => { for (let k = 0; k < N; k++) { const za = z0 + k * step, zb = za + step, w = (z, x) => x + (Math.abs(x) > 5.5 ? wave * Math.sin(z * 0.16 + Math.abs(x)) : 0); quad([w(za, x0), y0, -za], [w(za, x1), y1, -za], [w(zb, x0), y0, -zb], [w(zb, x1), y1, -zb], typeof color === 'function' ? color(k) : color); } };
    const E = HALF + 0.32;
    // the open field at the start of a place: here a village can stand
    const field = { village: ['#d8b06a', '#7ccf48', '#4fb03e'], rice: ['#c99a5a', '#8fd93f', '#4fae45'], town: ['#e8c7a0', '#d9a878', '#b98f6a'], coast: ['#f7dc98', '#f2cf86', '#7cc84a'], mount: ['#b9a98f', '#9cc07a', '#7f8f86'], rain: ['#8f86c0', '#6f68ac', '#4c4890'] }[name];
    strip(-E, -0.03, E, -0.03, field[0]);
    if (open) for (const s of [-1, 1]) { strip(s * E, -0.01, s * 8, 0, (k) => ((k + i) % 2 ? field[0] : field[0])); strip(s * 8, 0, s * 24, 0.05, (k) => ((k + i) % 2 ? field[1] : field[0])); if (name === 'coast' && s > 0) { strip(24, 0.05, 27, -0.3, '#ffffff', 1.1); strip(27, -0.3, 95, -0.4, '#1f86d0'); } else strip(s * 24, 0.05, s * 60, 2.2, field[2], 0.8); }
    else if (name === 'rice') {
      for (const s of [-1, 1]) { let x = E, y = -0.02; strip(s * x, y, s * 5, y, '#8b5a36'); x = 5; for (let k = 0; k < 7; k++) { const ny = y + (s < 0 ? 0.85 : -0.8) * (k ? 1 : 0.5), w = 3 + k * 0.7; strip(s * x, y, s * x, ny, s < 0 ? '#7a4d2c' : '#5e8f2c', 0.9); strip(s * x, ny, s * (x + w), ny, (q) => ((q + k + i) % 4 === 0 ? '#7fd3e6' : k % 2 ? '#6cc63a' : '#8fd93f'), 0.9); x += w; y = ny; } }
    } else if (name === 'town' || name === 'rain') { const wet = name === 'rain'; for (const s of [-1, 1]) { strip(s * E, 0.0, s * 6.2, 0.0, (k) => ((k + i) % 2 ? (wet ? '#7d77b8' : '#e8c7a0') : wet ? '#6b65a6' : '#dcb48a')); strip(s * 6.2, 0, s * 60, 0, wet ? '#45417f' : '#b98f6a'); } }
    else if (name === 'mount') {
      strip(-E, 0, -5, 0, '#a89a86'); strip(-5, 0, -5.6, 3.6, (k) => ((k + i) % 2 ? '#9a8fb0' : '#8b80a4'), 0.5); strip(-5.6, 3.6, -8.5, 4.4, '#8fb873', 0.7); strip(-8.5, 4.4, -10, 10, (k) => ((k + i) % 2 ? '#8b80a4' : '#7d7298'), 0.8); strip(-10, 10, -30, 17, '#6f9f68', 0.9);
      strip(E, 0, 5.2, 0, '#a89a86'); strip(5.2, 0, 6.4, -7, (k) => ((k + i) % 2 ? '#8b80a4' : '#7d7298'), 0.6); strip(6.4, -7, 14, -10, '#6f9f68', 0.8); strip(14, -10, 70, -22, '#5b8f63', 0.8);
    }
    else if (name === 'coast') { strip(-E, 0, -7, 0, '#f2cf86'); strip(-7, 0, -13, 0.7, '#7cc84a', 0.8); strip(-13, 0.7, -45, 3.2, '#4fae45', 0.8); strip(E, 0, 7.5, -0.12, '#f7dc98'); strip(7.5, -0.12, 9.2, -0.3, '#ffffff', 1.1); strip(9.2, -0.3, 20, -0.4, '#3cc9d6', 1.1); strip(20, -0.4, 90, -0.4, '#1f86d0'); }
    else for (const s of [-1, 1]) { strip(s * E, 0, s * 5.4, 0, '#d8b06a'); strip(s * 5.4, 0, s * 14, 0.05, (k) => ((k + i) % 2 ? '#79cf45' : '#6bc33f'), 0.6); strip(s * 14, 0.05, s * 45, 1.2, '#4fb03e'); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, this.ground); m.receiveShadow = true; m.frustumCulled = false; this.root.add(m);
    const piece = { i, m, used: [] }, R = (k) => this.rand(i, k);
    const plant = (kind, x, z, y = 0, ry = 0, s = 1) => { const p = this.pools[kind], n = p.free.pop(); if (n === undefined) return; const d = this.dummy; d.position.set(x, y, -z); d.rotation.set(0, ry, 0); d.scale.setScalar(s); d.updateMatrix(); p.set(n, d.matrix); piece.used.push([kind, n]); };
    const quiet = (z) => this.route.events.some((e) => (['stop', 'toss', 'cable', 'branch', 'gate', 'thief', 'fork'].includes(e.type) && Math.abs(e.z - z) < 5) || (e.type === 'river' && z > e.z - 4 && z < e.z + e.len + 4));
    if (i < 0) return this.keep(piece);          // behind the start stands nothing: that is where the camera is
    if (open) {
      // your own village, if you built one here
      const folk = this.towns[n % PLACES.length] || 0, at = Math.round((z0 - n * LEG) / LONG);
      if (folk && at > 0) { const homes = Math.min(5, Math.ceil(folk / 12)); piece.homes = []; for (let k = 0; k < homes; k++) { const s = (k + at) % 2 ? 1 : -1, h = villa(k * 2 + at * 3 + n); h.position.set(s * (8.2 + (k >> 1) * 3.4), 0, -z0 - 4 - k * 3.4); h.rotation.y = -s * 0.75; h.scale.setScalar(1.12); this.scene.add(h); piece.homes.push(h); } }
      if (at === 0) for (const s of [-1, 1]) plant('palm', s * 9, z0 + 14, 0, s, 0.9);
      return this.keep(piece);
    }
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) {
      const z = z0 + 2 + k * 10 + R(k + s * 9) * 5, r = R(k * 3 + s * 5 + 40), side = s < 0 ? Math.PI / 2 : -Math.PI / 2;
      if (name === 'village') { if (r < 0.42) plant('home', s * (9.5 + R(k + 60) * 1.5), z, 0, side + 0.25 * s); else if (r < 0.75) plant('palm', s * (7.2 + r * 5), z, 0, r * 9, 0.9 + r * 0.3); if (!quiet(z)) plant(R(k + 70 + s) < 0.3 ? 'janur' : 'bush', s * 5.3, z + 3, 0, s > 0 ? Math.PI : 0); }
      if (name === 'rice') { for (let q = 0; q < 4; q++) plant('rice', s * (6 + q * 0.9), z + q * 2.1, s < 0 ? 0.42 : -0.4, q); if (r < 0.32) plant('hut', s * (13 + r * 9), z, s < 0 ? 2.1 : -2, 0.4); else if (r < 0.6) plant('palm', s * (10 + r * 14), z, s < 0 ? 1.4 : -1.4, r * 9); if (!quiet(z) && r > 0.8) plant('janur', s * 4.6, z, 0, s > 0 ? Math.PI : 0); }
      if (name === 'mount') { if (s > 0) { if (!quiet(z)) plant('rock', 5.0, z, 0, r * 9, 0.62); plant('pine', 11 + r * 6, z + 4, -9.4, r * 5, 1.5); } else { plant('pine', -7.1, z, 3.9, r * 5, 0.75 + r * 0.3); if (r < 0.5) plant('bush', -4.7, z + 3, 0, 0, 0.7); } }
      if (name === 'town' || name === 'rain') { plant(r < 0.5 ? 'shop' : 'shop2', s * 8.6, z0 + 4 + k * 10, 0, side); if (!quiet(z)) plant(r < 0.55 ? 'post' : 'palm', s * 5.1, z, 0, s > 0 ? Math.PI : 0, r < 0.55 ? 1 : 0.8); }
      if (name === 'coast') { if (s < 0) { plant('palm', -8.5 - r * 5, z, 0.2, r * 9); if (r < 0.5) plant('bush', -6, z + 3); } else if (r < 0.35) plant('rock', 8.4, z, -0.3, r * 9); else if (r > 0.82) plant('sail', 19 + r * 16, z, -0.35, r * 9); }
    }
    return this.keep(piece);
  }
  keep(p) { this.pieces.push(p); return p; }
  drop(p) { for (const h of p.homes || []) this.scene.remove(h); this.root.remove(p.m); p.m.geometry.dispose(); for (const [k, n] of p.used) { this.pools[k].set(n, this.off); this.pools[k].free.push(n); } }

  /** Something comes into view on the road. */
  show(e, extra) {
    const root = new THREE.Group(), o = { e, root, tick: null }; root.position.z = -e.z;
    if (e.type === 'holes') for (const x of e.xs) { const h = new THREE.Mesh(this.holeGeo, paint()); h.position.set(x, 0.02, 0); h.receiveShadow = true; root.add(h); const w = warning(e.n + Math.round(x)); w.position.set(x, 0, -0.05); root.add(w); (o.signs ||= []).push(w); }
    if (o.signs) o.tick = (t) => o.signs.forEach((w, i) => { w.rotation.z = Math.sin(t * 2.4 + i) * 0.05; });
    if (e.type === 'cow') { const c = cow(); c.rotation.y = e.x > 0 ? 2.2 : -2.0; root.add(c); o.tick = (t) => { c.position.x = e.x; c.rotation.z = Math.sin(t * 2) * 0.02; root.position.z = -e.z; }; }
    if (e.type === 'ducks') { const all = [0, 1, 2, 3, 4].map((k) => { const d = duck(); d.scale.setScalar(k ? 0.75 : 1.25); d.rotation.y = e.dir * Math.PI / 2; root.add(d); return d; }); o.tick = (t) => all.forEach((d, k) => { const hop = e.done || e.moved ? 0.5 : 0.08; d.position.set((e.x ?? -2.2 * e.dir) - e.dir * k * 0.62, Math.abs(Math.sin(t * 9 + k)) * hop, Math.sin(k * 2) * 0.12); d.rotation.z = Math.sin(t * 9 + k) * 0.12; }); }
    if (e.type === 'truck') { const c = truck(e.n); root.add(c); o.tick = (t) => { root.position.z = -e.z; c.position.set(e.x, Math.abs(Math.sin(t * 12)) * 0.03, 0); }; }
    if (e.type === 'gate') { for (const s of [-1, 1]) { const p = pillar(); p.position.x = e.x + s * 2.15; root.add(p); if (Math.abs(e.x + s * 3.4) < 5.4) { const w = mesh([part(box(Math.max(0.6, 5 - Math.abs(e.x + s * 2.6)), 1.3, 0.6), '#e9a36a', { at: [0, 0.65, 0] })]); w.position.x = e.x + s * (2.6 + Math.max(0.6, 5 - Math.abs(e.x + s * 2.6)) / 2); root.add(w); } } }
    if (e.type === 'cable') this.cable(e, root, o);
    if (e.blown) root.visible = false;
    if (e.type === 'branch') {
      const s = e.side, y = e.low + 0.15, parts = [part(tube(0.3, 0.45, y + 1.2, 9), '#8a5a3a', { at: [s * 5.2, (y + 1.2) / 2, 0] }), part(tube(0.14, 0.24, 5.4, 8), '#8a5a3a', { at: [s * 2.7, y + 0.12, 0], rot: [0, 0, Math.PI / 2 + s * 0.05] })];
      for (let k = 0; k < 7; k++) parts.push(part(ball(0.75, 9, 7), k % 2 ? '#2fae3f' : '#128a3c', { at: [s * (0.5 + k * 0.8), y + 0.35 + (k % 3) * 0.35, ((k * 3) % 3 - 1) * 0.5], size: [1.1, 0.75, 1] }));
      parts.push(part(ball(1.5, 10, 8), '#128a3c', { at: [s * 5.3, y + 1.7, 0], size: [1.2, 0.9, 1.1] })); root.add(mesh(parts));
    }
    if (e.type === 'river') {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(60, e.len, 20, 6).rotateX(-Math.PI / 2), bent(Object.assign(new THREE.MeshToonMaterial({ color: '#35b8e8' }), { userData: { key: 'water' } }))); w.position.set(0, 0.035, -e.len / 2); w.receiveShadow = true; root.add(w);
      const foam = [mesh([part(box(60, 0.05, 0.35), '#ffffff')], { ink: false, shade: false }), mesh([part(box(60, 0.05, 0.35), '#ffffff')], { ink: false, shade: false })]; foam[0].position.set(0, 0.05, -0.1); foam[1].position.set(0, 0.05, -e.len + 0.1); root.add(...foam);
      const ramp = (z, r) => { const m = mesh([part(soft(6.4, 0.18, 2.6, 0.06), '#d99a55', { fn: (x) => (Math.floor(x / 0.8 + 50) % 2 ? '#c4853f' : null) })]); m.position.set(0, 0.3, z); m.rotation.x = r; root.add(m); }; ramp(1.1, 0.23); ramp(-e.len - 1.1, -0.23);
      o.tick = (t) => { foam[0].position.z = -0.1 + Math.sin(t * 2) * 0.12; };
    }
    if (e.type === 'bike') { const col = [['#ff8a1f', '#17a84a'], ['#17a84a', '#ffd21f'], ['#a06be8', '#ea2a2a'], ['#ffd21f', '#2456e0']][e.n % 4], b = scooter(...col); b.root.rotation.y = Math.PI; root.add(b.root); o.tick = (t) => { root.position.z = -e.z; b.root.position.set(e.x, Math.abs(Math.sin(t * 15)) * 0.03, 0); b.root.rotation.z = Math.sin(t * 5) * 0.05; }; }
    if (e.type === 'log') { const l = log(); root.add(l); o.tick = (t, dt) => { root.position.z = -e.z; l.position.set(e.x, 0.66 + Math.abs(Math.sin(t * 7)) * 0.14, 0); l.rotation.x += dt * 9; }; }
    if (e.type === 'thief') { const m = thief(e.side); root.add(m); o.tick = (t) => { const k = m.userData.m; k.rotation.z = Math.sin(t * 2.6) * 0.3; k.position.y = 5.15 + (e.took ? 1.5 : Math.sin(t * 3) * 0.12); }; }
    if (e.type === 'fork') { root.add(arch()); }
    if (e.type === 'pile') { const f = flag('#ff2e7e'); f.position.set(-1.1, 0, 0.2); root.add(f); }
    if (extra) extra(root, o);
    this.scene.add(root); this.things.set(e.n, o); return o;
  }
  cable(e, root, o) {
    const pts = []; for (let k = 0; k <= 16; k++) { const x = -5.4 + (10.8 * k) / 16; pts.push(new THREE.Vector3(x, Ride.cableAt(e, x) + Math.max(0, Math.abs(x) - 2.5) * 0.35, 0)); }
    const cv = new THREE.CatmullRomCurve3(pts), top = pts[0].y;
    const g = new THREE.TubeGeometry(cv, 24, 0.05, 5); const parts = [part(g, '#fff6e0')];
    for (let k = 1; k < 24; k++) { const p = cv.getPoint(k / 24); parts.push(part(cone(0.27, 0.48, 3), Math.abs(p.x) < 1.75 ? (k % 2 ? '#ea2a2a' : '#ff6a3a') : k % 2 ? '#17a84a' : '#8be04a', { at: [p.x, p.y - 0.24, 0], rot: [Math.PI, 0, 0], size: [1, 1, 0.12] })); }
    const line = mesh(parts); root.add(line);
    for (const s of [-1, 1]) root.add(mesh([part(tube(0.12, 0.17, top + 0.4, 8), '#fff6e0', { at: [s * 5.4, (top + 0.4) / 2, 0], fn: (x, y) => (Math.floor((y + 40) / 0.7) % 2 ? '#ea2a2a' : null) }), part(ball(0.2, 8, 6), '#ffd21f', { at: [s * 5.4, top + 0.5, 0] })]));
    o.tick = (t) => { line.position.y += ((o.lift || 0) - line.position.y) * 0.2; line.rotation.x = o.hit ? Math.sin(t * 14) * 0.3 * Math.max(0, 1 - (t - o.hit)) : Math.sin(t * 2) * 0.04; };
  }

  frame(dt, t, ride, eye) {
    const now = Math.floor(ride.z / LONG);
    while (this.made < now + PIECES - 2) { this.made++; this.piece(this.made); if (this.pieces.length > PIECES) this.drop(this.pieces.shift()); }
    this.roadMesh.position.z = -Math.floor(ride.z / 5) * 5 + 5;
    for (const [k, o] of this.things) { o.tick?.(t, dt); if (o.e.z + (o.e.len || 0) < ride.z - 26) { this.scene.remove(o.root); o.root.traverse((q) => { if (q.geometry && q.geometry !== this.holeGeo) q.geometry.dispose(); }); this.things.delete(k); } }
    // the light of this place, melting into the next one
    const n = placeAt(ride.z), into = ride.z - n * LEG, A0 = LOOK[nameOf(n)], B0 = LOOK[nameOf(n + 1)], k = Math.max(0, Math.min(1, (into - LEG + 70) / 70));
    const L = this.now ||= { c: Array.from({ length: 6 }, () => new THREE.Color()), v: [] }, C1 = this.c1 ||= new THREE.Color(), first = !this.look; this.look = true;
    [0, 1, 2, 4, 5, 7].forEach((q, i) => L.c[i].set(A0[q]).lerp(C1.set(B0[q]), k)); const num = (q) => A0[q] + (B0[q] - A0[q]) * k;
    this.skyMat.uniforms.uA.value.copy(L.c[0]); this.skyMat.uniforms.uB.value.copy(L.c[1]); G.uFog.value.copy(L.c[1]); this.sun.color.copy(L.c[2]); this.sun.intensity = num(3); this.hemi.groundColor.copy(L.c[3]); G.uInk.value.copy(L.c[4]);
    this.skyMat.uniforms.uT.value = t; { const go = ride.phase === 'ride' ? Math.max(0, Math.min(1, (ride.height - 20) / 22)) : 0; this.uUp.value += (go - this.uUp.value) * Math.min(1, dt * 1.2); }      // from 20 metres up the sky turns into space
    this.night = num(6); this.hemi.intensity = 1.85 - this.night * 0.15; G.uFar.value.set(num(9) * 0.36, num(9)); this.rain = Math.max(0, Math.min(1, (nameOf(n) === 'rain' ? 1 - k : nameOf(n + 1) === 'rain' ? k : 0))); this.uWet.value = this.rain;
    const A = L.c[0], B = L.c[1]; this.hillMats[0].color.copy(B).lerp(A, 0.55).lerp(C1.set('#3c5fb8'), 0.3); this.hillMats[1].color.copy(B).lerp(C1.set(this.night > 0.6 ? '#2c2a7c' : '#2f9a6a'), 0.5); this.cloudMat.color.set('#ffffff').lerp(B, 0.35 + this.night * 0.4);
    const h = num(8) - 6; this.disc.position.y = first ? h : this.disc.position.y + (h - this.disc.position.y) * Math.min(1, dt * 1.2); this.disc.material.color.copy(L.c[5]);
    this.back.position.set(eye.x, 0, eye.z); this.clouds.forEach((c, i) => { c.position.x = ((-60 + i * 30 + t * 0.5 + 90) % 180) - 90; });
    if (this.rain > 0.02) this.wet(dt, eye, ride); else if (this.drops) this.drops.visible = false;
    // the road bends in curves
    G.uBend.value.x += ((ride.curve || 0) * 0.0003 - G.uBend.value.x) * Math.min(1, dt * 1.6); G.uZ.value = -ride.z;
    this.sun.position.set(ride.x - 11, 24, -ride.z + 13); this.sun.target.position.set(ride.x, 0, -ride.z - 2);
  }

  /** Rain: thin bright strokes falling past the camera. */
  wet(dt, eye, ride) {
    const n = 170; if (!this.drops) { const m = this.drops = new THREE.InstancedMesh(new THREE.BoxGeometry(0.025, 1.0, 0.025), new THREE.MeshBasicMaterial({ color: '#c9d6ff', transparent: true, opacity: 0.55 }), n); m.frustumCulled = false; this.scene.add(m); this.drop3 = Array.from({ length: n }, () => [Math.random() * 30 - 15, Math.random() * 26, Math.random() * 40]); }
    this.drops.visible = true; const d = this.dummy, show = Math.floor(n * this.rain); d.rotation.set(0.35, 0, 0); d.scale.setScalar(1);
    this.drop3.forEach((p, i) => { p[1] -= dt * 30; if (p[1] < 0) { p[1] += 26; p[0] = Math.random() * 30 - 15; p[2] = Math.random() * 40; } d.position.set(eye.x + p[0], p[1], eye.z - 6 - p[2]); d.scale.setScalar(i < show ? 1 : 0); d.updateMatrix(); this.drops.setMatrixAt(i, d.matrix); }); this.drops.instanceMatrix.needsUpdate = true; d.scale.setScalar(1);
  }
}
