// Impact effects. Every particle is written into a GPU buffer once, at birth, and the vertex shader
// works out where it is from its age (ballistics, bounces, drag). Nothing is simulated per frame on
// the CPU except a handful of tumbling paint chips. Five draw calls when everything is alive at
// once, none when the air is clear.
import * as THREE from '../../vendor/three/three.bundle.min.js';

const GRAVITY = 9.2, FLOOR = 0.014;
const SPARK = 0, OIL = 1, WATER = 2, AIR = 3;           // streak kinds
const STAR = 0, RING = 1, GLOW = 2, WAVE = 3;           // flash kinds
const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
const clamp01 = (x) => Math.min(1, Math.max(0, x));

/** A ring of instanced quads: interleaved, written at birth, drawn only while something lives. */
class Pool {
  constructor(scene, count, stride, layout, base, material, renderOrder) {
    this.count = count; this.stride = stride; this.cursor = 0; this.high = 0; this.lastDeath = -1; this.from = -1; this.to = 0; this.wrapped = false;
    this.data = new Float32Array(count * stride);
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, stride, 1).setUsage(THREE.DynamicDrawUsage);
    const g = this.geometry = new THREE.InstancedBufferGeometry();
    g.index = base.index; g.setAttribute('position', base.attributes.position);
    let o = 0;
    for (const [name, size] of layout) { g.setAttribute(name, new THREE.InterleavedBufferAttribute(this.buffer, size, o)); o += size; }
    g.instanceCount = 1;                                 // one unborn instance, so shaders compile on the first frames
    this.data[3] = 1e9;
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = renderOrder; this.mesh.matrixAutoUpdate = false;
    scene.add(this.mesh);
  }
  /** Offset of the next free slot. The caller fills in all `stride` numbers. */
  next(deathTime) {
    if (this.cursor >= this.count) { this.cursor = 0; this.wrapped = this.from >= 0; }
    if (this.from < 0) this.from = this.cursor;
    const i = this.cursor++;
    this.to = this.cursor;
    if (this.cursor > this.high) this.high = this.cursor;
    if (deathTime > this.lastDeath) this.lastDeath = deathTime;
    return i * this.stride;
  }
  /** Send what was written since the last commit to the GPU, only the touched part. */
  commit() {
    if (this.from < 0) return;
    const s = this.stride;
    if (this.wrapped) { this.buffer.clearUpdateRanges(); this.buffer.addUpdateRange(0, this.high * s); }
    else this.buffer.addUpdateRange(this.from * s, (this.to - this.from) * s);
    this.buffer.needsUpdate = true;
    this.from = -1; this.wrapped = false;
    this.geometry.instanceCount = this.high; this.mesh.visible = true;
  }
  reset() { this.cursor = this.high = 0; this.lastDeath = -1; this.from = -1; this.wrapped = false; this.mesh.visible = false; }
}

const COMMON = /* glsl */`
  uniform float uTime, uPixel;
  uniform vec4 uLamp[2];                 // xyz + intensity of the two flash lights
  uniform vec3 uLampColor[2];
  float hash(float n){ return fract(sin(n * 91.345) * 47453.5453); }
  #define DEAD { gl_Position = vec4(2., 2., 2., 1.); return; }`;

const streakVert = /* glsl */`
  ${COMMON}
  attribute vec4 aP, aV, aC, aK;         // place + birth, speed + life, colour + width, kind drag bounce shutter
  varying vec4 vCol; varying vec3 vUv;
  void main(){
    vCol = vec4(0.); vUv = vec3(0.);
    float age = uTime - aP.w, life = aV.w;
    if (age < 0. || age >= life) DEAD
    float kind = aK.x, k = max(aK.y, .001), rest = aK.z;
    float ex = exp(-k * age);
    vec3 p = aP.xyz, v = aV.xyz;
    p.xz += v.xz * (1. - ex) / k; v.xz *= ex;
    // Vertical flight with up to four bounces off the deck, solved exactly.
    float t = age, y = max(p.y, ${FLOOR}), vy = v.y, bounces = 0.;
    for (int i = 0; i < 4; i++) {
      float hit = (vy + sqrt(vy * vy + 2. * ${GRAVITY} * (y - ${FLOOR}))) / ${GRAVITY};
      if (t < hit) break;
      t -= hit; vy = -(vy - ${GRAVITY} * hit) * rest; y = ${FLOOR}; bounces += 1.;
    }
    p.y = y + vy * t - .5 * ${GRAVITY} * t * t; v.y = vy - ${GRAVITY} * t;
    if (p.y < ${FLOOR}) { p.y = ${FLOOR}; v.y = 0.; }

    float shutter = min(aK.w, bounces > 0. ? min(t, age) + .004 : age);
    vec3 head = (viewMatrix * vec4(p, 1.)).xyz, tail = (viewMatrix * vec4(p - v * shutter, 1.)).xyz;
    float left = 1. - age / life, w = aC.w;
    float px = uPixel * -head.z * .75;    // never thinner than a pixel and a half: dim instead, so nothing crawls
    float dim = min(1., w / px); w = max(w, px);
    vec2 along = head.xy - tail.xy; float len = length(along);
    along = len > 1e-4 ? along / len : vec2(0., 1.);
    vec3 at = mix(tail, head, position.y);
    at.xy += (vec2(-along.y, along.x) * position.x + along * (position.y * 2. - 1.)) * w;
    vUv = vec3(position.x, position.y, kind);

    if (kind < .5) {                      // hot metal: white, orange, dull red, gone
      float T = pow(left, .75) * pow(.86, bounces);
      vec3 c = mix(vec3(.9, .07, .008), vec3(5., 1.3, .13), smoothstep(.12, .5, T));
      c = mix(c, vec3(9.5, 4.9, 1.7), smoothstep(.5, 1., T));
      float n = hash(aP.x * 13.1 + aP.w + aV.x);
      c *= smoothstep(0., .14, left) * (.72 + .28 * sin(age * (60. + 90. * n) + n * 40.));
      vCol = vec4(c * aC.rgb * dim, 0.);
    } else if (kind < 1.5) vCol = vec4(aC.rgb, .95 * dim);
    else {
      vec3 lit = aC.rgb;
      for (int i = 0; i < 2; i++) { vec3 d = uLamp[i].xyz - p; lit += aC.rgb * uLampColor[i] * uLamp[i].w * .5 / (1. + 2. * dot(d, d)); }
      vCol = vec4(lit, .12) * dim * (kind < 2.5 ? smoothstep(0., .25, left) : left * left);
    }
    gl_Position = projectionMatrix * vec4(at, 1.);
  }`;
const streakFrag = /* glsl */`
  varying vec4 vCol; varying vec3 vUv;
  void main(){
    float x = vUv.x * vUv.x, y = vUv.y;
    float cap = smoothstep(0., .12, 1. - y);
    vec4 c;
    if (vUv.z < .5) c = vCol * (exp(-x * 5.) - .0067) * y * (.35 + .65 * y) * (.4 + .6 * cap);
    else if (vUv.z < 1.5) {               // oil: black, with one wet highlight down its side
      float a = smoothstep(1., .55, x) * smoothstep(0., .3, y) * cap;
      c = vec4(vCol.rgb + vec3(.34, .36, .38) * smoothstep(.16, .0, abs(vUv.x + .35)) * y, 1.) * vCol.a * a;
    } else c = vCol * (1. - x) * smoothstep(0., .5, y) * cap;
    gl_FragColor = c;
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const smokeVert = /* glsl */`
  ${COMMON}
  attribute vec4 aP, aV, aS, aC;         // place + birth, speed + life, size grow spin seed, colour + density
  varying vec2 vUv, vCorner; varying vec4 vCol; varying float vErode;
  void main(){
    vUv = vCorner = vec2(0.); vCol = vec4(0.); vErode = 1.;
    float age = uTime - aP.w, life = aV.w;
    if (age < 0. || age >= life) DEAD
    float n = age / life, drag = 3.4, ex = 1. - exp(-drag * age);
    vec3 p = aP.xyz + aV.xyz * ex / drag;
    p.y = max(p.y + .42 * age * age / (1. + age), aS.x * .5);
    p.x += .16 * age * age;               // the wind is always off the sea
    vec4 mv = viewMatrix * vec4(p, 1.);
    float size = aS.x + aS.y * sqrt(age), a = aS.w * 6.28 + aS.z * ex;
    vCorner = position.xy;
    vUv = position.xy * .3 + vec2(aS.w * 7.3, aS.w * 3.1 + age * .05);
    mv.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * size;
    vec3 lit = aC.rgb * (.72 + .28 * smoothstep(-1., 1., position.y));
    for (int i = 0; i < 2; i++) { vec3 d = uLamp[i].xyz - p; lit += (aC.rgb + .06) * uLampColor[i] * uLamp[i].w * .34 / (1. + 2.5 * dot(d, d)); }
    // Thin out close to the lens so a burst never blanks the screen.
    vCol = vec4(lit, aC.a * smoothstep(0., .06, n) * (1. - n) * smoothstep(.7, 2.2, -mv.z));
    vErode = n;
    gl_Position = projectionMatrix * mv;
  }`;
const smokeFrag = /* glsl */`
  uniform sampler2D uNoise;
  varying vec2 vUv, vCorner; varying vec4 vCol; varying float vErode;
  void main(){
    float r = dot(vCorner, vCorner);
    if (r > 1.) discard;
    float n = texture2D(uNoise, vUv).r * .62 + texture2D(uNoise, vUv * 2.7 + .37).r * .38;
    float body = 1. - r;                  // wisps: the noise eats in from the rim, faster as it ages
    float cut = .16 + vErode * .42, a = smoothstep(cut, cut + .3, body * .55 + (n - .5) * 1.15 + .12) * smoothstep(0., .25, body) * vCol.a;
    float shade = .5 + .9 * n + .25 * vCorner.y;
    gl_FragColor = vec4(vCol.rgb * shade * a, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const flashVert = /* glsl */`
  ${COMMON}
  attribute vec4 aP, aS, aC;             // place + birth, size life kind seed, colour + strength
  varying vec2 vUv; varying vec4 vCol; varying vec3 vK;
  void main(){
    vUv = vec2(0.); vCol = vec4(0.); vK = vec3(0.);
    float age = uTime - aP.w, life = aS.y;
    if (age < 0. || age >= life) DEAD
    float n = age / life, out3 = 1. - pow(1. - n, 3.);
    vUv = position.xy; vK = vec3(aS.z, n, aS.w); vCol = aC;
    vec3 p = aP.xyz;
    if (aS.z > 2.5) {                     // a wave of water running out across the deck
      p.xz += position.xy * aS.x * (.15 + .85 * out3); p.y = .02;
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
    } else {
      vec4 mv = viewMatrix * vec4(p, 1.);
      mv.xyz += normalize(-mv.xyz) * .35;  // in front of the plate it came from
      float s = aS.x * (aS.z < .5 ? (.55 + .45 * out3) : aS.z < 1.5 ? (.12 + .88 * out3) : 1.);
      mv.xy += position.xy * s;
      gl_Position = projectionMatrix * mv;
    }
  }`;
const flashFrag = /* glsl */`
  varying vec2 vUv; varying vec4 vCol; varying vec3 vK;
  float h(float n){ return fract(sin(n * 78.233 + vK.z * 37.7) * 43758.5453); }
  void main(){
    float r = length(vUv), n = vK.y, left = 1. - n;
    if (r > 1.) discard;
    vec3 c = vec3(0.);
    if (vK.x < .5) {                      // jagged star: uneven rays, no two hits alike
      float a = atan(vUv.y, vUv.x) / 6.2832 * 15., i = floor(a), f = fract(a) - .5;
      float reach = .25 + .75 * h(mod(i, 15.));
      float ray = max(0., 1. - abs(f) * (2.2 + 9. * r)) * smoothstep(reach, reach * .2, r);
      float core = exp(-r * r * 26.);
      c = vCol.rgb * (ray * 1.5 + core * 1.9) * left * left;
    } else if (vK.x < 1.5) {              // pressure ring, thinning as it runs, edges split warm and cold
      float w = .022 + .06 * left, d = (r - .92) / w;
      vec3 band = vec3(exp(-(d + .35) * (d + .35)), exp(-d * d), exp(-(d - .4) * (d - .4)));
      float a = atan(vUv.y, vUv.x);
      band *= .55 + .45 * sin(a * 7. + vK.z * 30.) * sin(a * 3. - vK.z * 11.);
      c = vCol.rgb * band * left * left * smoothstep(1., .95, r);
    } else if (vK.x < 2.5) {
      float g = 1. - r; c = vCol.rgb * g * g * g * left * left;
    } else {                              // water crown seen from above, broken into beads
      float a = atan(vUv.y, vUv.x), lip = .86 + .035 * sin(a * 9. + vK.z * 40.) + .02 * sin(a * 23. - vK.z * 70.), d = (r - lip) / (.022 + .035 * left);
      float beads = h(floor(a * 21.) + 3.) * h(floor(a * 13. + 5.) + 17.), foam = exp(-d * d), wake = smoothstep(.35, .85, r) * step(r, lip) * .16;
      c = vCol.rgb * (foam * (.25 + 1.1 * beads) + wake * left) * left * smoothstep(1., .95, r);
    }
    gl_FragColor = vec4(c * vCol.a, 0.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const stainVert = /* glsl */`
  ${COMMON}
  attribute vec4 aP, aS;                 // place + birth, size life turn seed
  varying vec2 vUv; varying vec2 vK;
  void main(){
    vUv = vK = vec2(0.);
    float age = uTime - aP.w;
    if (age < 0. || age >= aS.y) DEAD
    float s = aS.x * (.45 + .55 * (1. - exp(-age * 14.)) + .12 * min(age / aS.y, 1.));
    vUv = position.xy; vK = vec2(aS.w, smoothstep(aS.y, aS.y * .6, age));
    vec2 q = mat2(cos(aS.z), sin(aS.z), -sin(aS.z), cos(aS.z)) * (position.xy * vec2(1., .82)) * s;
    gl_Position = projectionMatrix * viewMatrix * vec4(aP.x + q.x, .012, aP.z + q.y, 1.);
  }`;
const stainFrag = /* glsl */`
  uniform sampler2D uNoise;
  varying vec2 vUv; varying vec2 vK;
  void main(){
    float r = length(vUv), n = texture2D(uNoise, vUv * .22 + vK.x * 5.7).r;
    float edge = r + (n - .5) * .85;
    float a = smoothstep(.72, .6, edge) * vK.y;
    if (a < .01) discard;
    // A thin film of oil on water: dark, glossy at the rim, a hint of colour.
    float rim = smoothstep(.34, .62, edge);
    vec3 film = .5 + .5 * cos(6.283 * (edge * 2.3 + vec3(0., .33, .67)));
    vec3 c = vec3(.006, .005, .005) + film * vec3(.05, .045, .06) * rim + smoothstep(.62, .75, n) * .05;
    gl_FragColor = vec4(c * a * .9, a * .9);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** Small tiling cloud texture, made once. */
function noiseTexture(size = 128) {
  const data = new Uint8Array(size * size * 4), grids = [];
  for (let cells = 4; cells <= 64; cells *= 2) grids.push([cells, Float32Array.from({ length: cells * cells }, Math.random)]);
  const ease = (t) => t * t * (3 - 2 * t);
  for (let y = 0, o = 0; y < size; y++) for (let x = 0; x < size; x++, o += 4) {
    let sum = 0, amp = 0.5, total = 0;
    for (const [c, g] of grids) {
      const u = x / size * c, v = y / size * c, i = u | 0, j = v | 0, a = ease(u - i), b = ease(v - j), i1 = (i + 1) % c, j1 = (j + 1) % c;
      sum += amp * ((g[j * c + i] * (1 - a) + g[j * c + i1] * a) * (1 - b) + (g[j1 * c + i] * (1 - a) + g[j1 * c + i1] * a) * b);
      total += amp; amp *= 0.55;
    }
    data[o] = data[o + 1] = data[o + 2] = 255 * clamp01((sum / total - 0.5) * 1.9 + 0.5); data[o + 3] = 255;
  }
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

const n = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), v = new THREE.Vector3(), p = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3();
/** Orthonormal frame around dir: n along it, t1 sideways, t2 the rest. */
function frame(dir) {
  n.copy(dir || UP); if (n.lengthSq() < 1e-6) n.copy(UP); n.normalize();
  t1.crossVectors(Math.abs(n.y) > 0.95 ? one.set(1, 0, 0) : UP, n).normalize(); t2.crossVectors(n, t1);
}

export class Fx {
  /** options.reduced: softer flashes (defaults to the system's reduced motion setting). options.light: flash light scale. */
  constructor(scene, options = {}) {
    this.scene = scene; this.time = 0; this.warm = 3;
    this.close = false;                                                  // true while the camera sits inside a robot: flashes near the lens are softened
    this.reduced = options.reduced ?? (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false);
    this.lightScale = options.light ?? 1;
    this.lampData = [new THREE.Vector4(), new THREE.Vector4()]; this.lampColor = [new THREE.Color(), new THREE.Color()];
    const shared = { uTime: { value: 0 }, uPixel: { value: 0.002 }, uLamp: { value: this.lampData }, uLampColor: { value: this.lampColor }, uNoise: { value: noiseTexture() } };
    this.shared = shared;
    const material = (vertexShader, fragmentShader, extra) => new THREE.ShaderMaterial({
      vertexShader, fragmentShader, uniforms: shared, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      // Premultiplied: alpha 0 adds light, alpha 1 covers. One material can hold sparks and oil.
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true, ...extra,
    });
    const quad = new THREE.BufferGeometry(), strip = new THREE.BufferGeometry();
    quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
    strip.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); strip.setIndex([0, 1, 2, 0, 2, 3]);
    this.stains = new Pool(scene, 128, 8, [['aP', 4], ['aS', 4]], quad, material(stainVert, stainFrag, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 2);
    this.puffs = new Pool(scene, 192, 16, [['aP', 4], ['aV', 4], ['aS', 4], ['aC', 4]], quad, material(smokeVert, smokeFrag), 20);
    this.streaks = new Pool(scene, 3072, 16, [['aP', 4], ['aV', 4], ['aC', 4], ['aK', 4]], strip, material(streakVert, streakFrag), 22);
    this.flashes = new Pool(scene, 40, 12, [['aP', 4], ['aS', 4], ['aC', 4]], quad, material(flashVert, flashFrag), 24);
    this.pools = [this.stains, this.puffs, this.streaks, this.flashes];
    this.streaks.mesh.layers.enable(1); this.flashes.mesh.layers.enable(1);              // layer 1 is what the wet deck reflects
    this.streaks.mesh.onBeforeRender = (renderer, _s, camera) => {
      const rt = renderer.getRenderTarget(), h = rt ? rt.viewport.w : renderer.getDrawingBufferSize(_size).y;      // the picture may be drawn smaller than the screen
      shared.uPixel.value = 2 / (camera.projectionMatrix.elements[5] * h);
    };

    // Two lights that never leave the scene: adding a light would recompile every material mid fight.
    this.lamps = [0, 1].map(() => { const l = new THREE.PointLight(0xffffff, 0, 7, 1.8); l.position.y = 1; scene.add(l); return l; });
    this.lampPeak = [0, 0]; this.lampAge = [9, 9]; this.lampNext = 0;

    // Paint chips and swarf: real little pieces of steel, lit by the scene.
    const N = this.chipCount = 48, chip = new THREE.TetrahedronGeometry(1, 0).scale(1, 0.32, 0.7);
    this.chipMaterial = new THREE.MeshStandardMaterial({ metalness: 0.55, roughness: 0.5, flatShading: true });
    this.chips = new THREE.InstancedMesh(chip, this.chipMaterial, N);
    this.chips.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3).fill(0.4), 3);
    this.chips.frustumCulled = false; this.chips.count = 1; this.chips.setMatrixAt(0, m4.makeScale(0, 0, 0));
    this.chipP = new Float32Array(N * 3); this.chipV = new Float32Array(N * 3); this.chipR = new Float32Array(N * 4); this.chipLife = new Float32Array(N); this.chipSize = new Float32Array(N);
    this.chipNext = 0; this.chipsAlive = 0;
    scene.add(this.chips);
  }

  // Raw spawns -------------------------------------------------------------------------------
  _streak(kind, px, py, pz, vx, vy, vz, life, r, g, b, width, drag, bounce, shutter, delay = 0) {
    const s = this.streaks, d = s.data, birth = this.time + delay, o = s.next(birth + life);
    d[o] = px; d[o + 1] = py; d[o + 2] = pz; d[o + 3] = birth; d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = life;
    d[o + 8] = r; d[o + 9] = g; d[o + 10] = b; d[o + 11] = width; d[o + 12] = kind; d[o + 13] = drag; d[o + 14] = bounce; d[o + 15] = shutter;
  }
  _puff(px, py, pz, vx, vy, vz, life, size, grow, r, g, b, density, delay = 0) {
    const s = this.puffs, d = s.data, birth = this.time + delay, o = s.next(birth + life);
    d[o] = px; d[o + 1] = py; d[o + 2] = pz; d[o + 3] = birth; d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = life;
    d[o + 8] = size; d[o + 9] = grow; d[o + 10] = rand(-1, 1); d[o + 11] = Math.random(); d[o + 12] = r; d[o + 13] = g; d[o + 14] = b; d[o + 15] = density;
  }
  _flash(kind, at, size, life, r, g, b, strength, delay = 0) {
    const s = this.flashes, d = s.data, birth = this.time + delay, o = s.next(birth + life);
    d[o] = at.x; d[o + 1] = at.y; d[o + 2] = at.z; d[o + 3] = birth; d[o + 4] = size; d[o + 5] = life; d[o + 6] = kind; d[o + 7] = Math.random();
    d[o + 8] = r; d[o + 9] = g; d[o + 10] = b; d[o + 11] = strength * (this.reduced && kind !== WAVE ? 0.3 : 1);
    if (this.close && kind !== WAVE) { d[o + 4] *= 0.5; d[o + 11] *= 0.5; }
  }
  _stain(x, z, size, life, delay = 0) {
    const s = this.stains, d = s.data, birth = this.time + delay, o = s.next(birth + life);
    d[o] = x; d[o + 1] = 0; d[o + 2] = z; d[o + 3] = birth; d[o + 4] = size; d[o + 5] = life; d[o + 6] = rand(0, 6.28); d[o + 7] = Math.random();
  }
  _light(at, dir, peak, color) {
    const i = this.lampNext; this.lampNext ^= 1;
    this.lamps[i].position.copy(at); if (dir) this.lamps[i].position.addScaledVector(dir, -0.55);
    this.lamps[i].position.y += 0.1; this.lamps[i].color.setHex(color);
    this.lampPeak[i] = peak * this.lightScale * (this.reduced ? 0.35 : 1) * (this.close ? 0.45 : 1); this.lampAge[i] = 0;
    this._lamps(0);
  }
  _lamps(dt) {
    for (let i = 0; i < 2; i++) {
      this.lampAge[i] += dt;
      const k = this.lampAge[i] > 0.6 ? 0 : this.lampPeak[i] * Math.exp(-this.lampAge[i] * 13);
      const l = this.lamps[i]; l.intensity = k;
      this.lampData[i].set(l.position.x, l.position.y, l.position.z, k); this.lampColor[i].copy(l.color);
    }
  }
  _commit() { for (const s of this.pools) s.commit(); }

  // The contract -----------------------------------------------------------------------------
  /** Steel on steel. dir = the way the punch travels; sparks fan out across the plate and back off it. */
  sparks(point, dir, strength = 0.5) {
    const k = clamp01(strength); frame(dir);
    const count = Math.round(26 + 210 * k * k + 60 * k), hot = 0.5 + 0.5 * k, tilt = rand(0, 6.28);
    for (let i = 0; i < count; i++) {
      // Two loose jets plus an even fan: reads as grinding metal, not as a firework ball.
      const jet = Math.random() < 0.45, a = jet ? tilt + (Math.random() < 0.6 ? 0 : 2.4) + rand(-0.32, 0.32) : rand(0, 6.283);
      const fast = Math.random(), sp = (1.6 + 9.5 * fast * fast) * (0.55 + 0.6 * k) * (jet ? 1.25 : 1), back = rand(-0.1, 0.75);
      v.copy(t1).multiplyScalar(Math.cos(a) * sp).addScaledVector(t2, Math.sin(a) * sp).addScaledVector(n, -back * sp);
      v.y += rand(0.2, 2.4) * (0.6 + k);
      const life = rand(0.22, 0.6) + 0.75 * Math.random() * Math.random() * (0.5 + k), width = rand(0.0035, 0.008) * (0.8 + 0.5 * k);
      p.copy(point).addScaledVector(t1, rand(-0.05, 0.05)).addScaledVector(t2, rand(-0.05, 0.05));
      this._streak(SPARK, p.x, p.y, p.z, v.x, v.y, v.z, life, hot, hot, hot, width, 1.5, rand(0.25, 0.5), 0.046);
      if (Math.random() < 0.1 + 0.05 * k) this._crackle(life);
    }
    this._chips(point, k);
    this.spray(point, dir, 0.25 + 0.75 * k);
    this._flash(GLOW, point, 0.35 + 0.45 * k, 0.16, 1.9, 0.82, 0.25, 0.35 + 0.65 * k);
    this._light(point, n, 2.5 + 7 * k, 0xffa04a);
    this._commit();
  }
  /** A spark that bursts at the end of its flight, as iron does. Uses p and v of the spark in hand. */
  _crackle(life) {
    const t = life * rand(0.45, 0.8), e = (1 - Math.exp(-1.5 * t)) / 1.5, y = p.y + v.y * t - 0.5 * GRAVITY * t * t;
    if (y < 0.05) return;
    const x = p.x + v.x * e, z = p.z + v.z * e, fade = Math.exp(-1.5 * t);
    for (let i = 0; i < 4; i++) this._streak(SPARK, x, y, z, v.x * fade * 0.4 + rand(-2.2, 2.2), rand(-1.6, 2.4), v.z * fade * 0.4 + rand(-2.2, 2.2), rand(0.1, 0.24), 0.8, 0.85, 1, 0.0035, 2, 0.3, 0.03, t);
  }
  /** A burst from a vent or a split pipe, along dir. */
  steam(point, dir, strength = 0.5) {
    const k = clamp01(strength); frame(dir);
    const count = Math.round(2 + 13 * k);
    for (let i = 0; i < count; i++) {
      const sp = rand(0.8, 2 + 5.5 * k), w = 0.22 * sp;
      v.copy(n).multiplyScalar(sp).addScaledVector(t1, rand(-w, w)).addScaledVector(t2, rand(-w, w));
      const shade = rand(0.36, 0.52);
      this._puff(point.x, point.y, point.z, v.x, v.y, v.z, rand(0.7, 1.1) + 0.7 * k * Math.random(), rand(0.05, 0.1), 0.26 + 0.4 * k * Math.random(), shade, shade * 1.06, shade * 1.12, 0.55 + 0.25 * k, i * 0.014);
    }
    this._commit();
  }
  /** Heavy hit: star, pressure ring, hard white light. */
  shock(point, strength = 1) {
    const k = clamp01(strength);
    this._flash(STAR, point, 0.45 + 0.6 * k, 0.15 + 0.05 * k, 4.6, 3.5, 2.1, 0.5 + 0.5 * k);
    this._flash(GLOW, point, 0.7 + 0.6 * k, 0.2, 0.5, 0.38, 0.24, 0.5 + 0.5 * k);
    this._flash(RING, point, 0.55 + 0.75 * k, 0.26 + 0.1 * k, 0.75, 0.8, 0.85, 0.5 + 0.5 * k);
    if (k > 0.55) this._flash(RING, point, 0.8 + 1.1 * k, 0.42, 0.22, 0.27, 0.34, k, 0.045);
    const w = 0.22 + 0.2 * k;
    for (let i = 0; i < 4 + 5 * k; i++) {
      const a = rand(0, 6.283), s = rand(1, 3.4) * (0.5 + k);
      this._puff(point.x, point.y, point.z, Math.cos(a) * s, Math.sin(a) * s * 0.7, Math.sin(a * 1.7) * s * 0.5, rand(0.45, 0.9), 0.1, w, 0.16, 0.15, 0.15, 0.3);
    }
    this._light(point, null, 9 + 9 * k, 0xffe6c0);
    this._commit();
  }
  /** Oil thrown from a split line. Each drop lands and leaves a stain that fades within ten seconds. */
  oil(point, dir) {
    frame(dir);
    for (let i = 0; i < 22; i++) {
      v.copy(n).multiplyScalar(rand(0.3, 3.2)); v.x += rand(-1, 1); v.y += rand(-0.2, 2.4); v.z += rand(-1, 1);
      const t = (v.y + Math.sqrt(v.y * v.y + 2 * GRAVITY * Math.max(0, point.y - FLOOR))) / GRAVITY, e = (1 - Math.exp(-0.5 * t)) / 0.5, w = rand(0.006, 0.02);
      this._streak(OIL, point.x, point.y, point.z, v.x, v.y, v.z, t, 0.02, 0.014, 0.01, w, 0.5, 0, 0.022);
      if (i % 3 !== 2) this._stain(point.x + v.x * e, point.z + v.z * e, w * rand(5, 12), rand(6.5, 10), t);
    }
    this._commit();
  }
  update(dt) {
    this.time += dt; this._lamps(dt); this._moveChips(dt);
    if (this.warm > 0) { this.warm--; this.shared.uTime.value = this.time; return; }   // let every shader be drawn, and so compiled, before hiding it
    let idle = this.chipsAlive === 0;
    for (const s of this.pools) { if (s.high === 0 || this.time > s.lastDeath) s.reset(); else idle = false; }
    this.chips.visible = this.chipsAlive > 0;
    if (idle) this.time = 0;                                                            // keeps shader time small and exact
    this.shared.uTime.value = this.time;
  }
  clear() {
    for (const s of this.pools) s.reset();
    this.chipLife.fill(0); this.chipsAlive = 0; this.chips.visible = false; this.lampAge[0] = this.lampAge[1] = 9; this._lamps(0);
  }

  // Extras -----------------------------------------------------------------------------------
  /** Rain knocked off the armour. sparks() already calls it; use it alone for blocks. */
  spray(point, dir, strength = 0.5) {
    const k = clamp01(strength); frame(dir);
    for (let i = 0, c = 22 + 95 * k; i < c; i++) {
      const a = rand(0, 6.283), r = Math.sqrt(Math.random()) * (0.1 + 0.2 * k), sp = rand(0.5, 1 + 3.6 * k);
      p.copy(point).addScaledVector(t1, Math.cos(a) * r).addScaledVector(t2, Math.sin(a) * r);
      v.copy(t1).multiplyScalar(Math.cos(a) * sp).addScaledVector(t2, Math.sin(a) * sp).addScaledVector(n, rand(-1.3, 0.9) * sp * 0.7); v.y += rand(0, 1.6);
      const b = rand(0.2, 0.62);
      this._streak(WATER, p.x, p.y, p.z, v.x, v.y, v.z, rand(0.3, 0.75), b, b * 1.1, b * 1.22, rand(0.003, 0.0075), 1.2, 0.12, 0.02);
    }
    for (let i = 0; i < 2 + 2 * k; i++) this._puff(point.x, point.y, point.z, rand(-1, 1), rand(-0.3, 0.9), rand(-1, 1), rand(0.35, 0.6), 0.1, 0.35 + 0.35 * k, 0.32, 0.35, 0.38, 0.22);
    this._commit();
  }
  /** Water thrown up where something meets the deck: a step (0.2) up to a falling robot (1). */
  splash(point, strength = 0.3) {
    const k = clamp01(strength); p.set(point.x, 0.03, point.z);
    this._flash(WAVE, p, 0.35 + 1.9 * k, 0.4 + 0.5 * k, 0.55, 0.63, 0.7, 0.4 + 0.6 * k);
    for (let i = 0, c = 10 + 150 * k; i < c; i++) {
      const a = rand(0, 6.283), sp = rand(0.5, 0.9 + 3.2 * k), r = 0.1 + 0.5 * k * Math.random(), b = rand(0.2, 0.62);
      this._streak(WATER, p.x + Math.cos(a) * r, 0.03, p.z + Math.sin(a) * r, Math.cos(a) * sp, rand(0.6, 1.4 + 3 * k), Math.sin(a) * sp, rand(0.25, 0.7 + 0.3 * k), b, b * 1.1, b * 1.22, rand(0.003, 0.0075), 1, 0.1, 0.02);
    }
    for (let i = 0; i < 9 * k - 1; i++) { const a = rand(0, 6.283); this._puff(p.x, 0.15, p.z, Math.cos(a) * 2.6, rand(0.1, 0.7), Math.sin(a) * 2.6, rand(0.6, 1.2), 0.2, 0.6, 0.32, 0.35, 0.38, 0.34); }
    this._commit();
  }
  /** Water whipped off fast gloves. Call every frame for a robot; does nothing under about 3 m/s. */
  trail(robot, dt) {
    const a = robot.volumes.fistL, b = robot.volumes.fistR;
    this._trail(a, dt); this._trail(b, dt); this.streaks.commit();
  }
  _trail(f, dt) {
    const s = f.v.length(); if (s < 3 || dt <= 0) return;
    const k = clamp01((s - 3) / 6), many = Math.floor((30 + 110 * k) * dt + Math.random());
    for (let i = 0; i < many; i++) {
      const r = f.r * 0.8, back = -Math.random() * dt, air = Math.random() < 0.4, g = rand(0.12, 0.3) * (0.4 + 0.6 * k);
      const x = f.c.x + rand(-r, r) + f.v.x * back, y = f.c.y + rand(-r, r) + f.v.y * back, z = f.c.z + rand(-r, r) + f.v.z * back;
      if (air) this._streak(AIR, x, y, z, f.v.x * 0.75, f.v.y * 0.75, f.v.z * 0.75, 0.13, g * 0.5, g * 0.56, g * 0.62, 0.008, 6, 0, 0.07);
      else this._streak(WATER, x, y, z, f.v.x * rand(0.15, 0.55) + rand(-0.6, 0.6), f.v.y * 0.3 + rand(-0.4, 1), f.v.z * rand(0.15, 0.55) + rand(-0.6, 0.6), rand(0.25, 0.5), g, g * 1.1, g * 1.22, rand(0.003, 0.006), 1.4, 0, 0.022);
    }
  }
  /** Colour of the flakes that heavy hits knock off (hex), e.g. the paint of whoever is being hit. */
  set paint(hex) { this._paint = hex; }
  _chips(point, k) {
    const c = Math.floor((k - 0.3) * 18); if (c <= 0) return;
    const col = this.chips.instanceColor.array;
    for (let i = 0; i < c; i++) {
      const j = this.chipNext; this.chipNext = (j + 1) % this.chipCount;
      const a = rand(0, 6.283), sp = rand(0.6, 4) * (0.5 + k * 0.6);
      v.copy(t1).multiplyScalar(Math.cos(a) * sp).addScaledVector(t2, Math.sin(a) * sp).addScaledVector(n, -rand(0, 0.8) * sp); v.y += rand(0.6, 2.8);
      v.toArray(this.chipV, j * 3); point.toArray(this.chipP, j * 3);
      q.set(rand(-1, 1), rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().toArray(this.chipR, j * 4);
      this.chipLife[j] = rand(1.6, 3); this.chipSize[j] = rand(0.012, 0.036);
      _col.setHex(Math.random() < 0.6 && this._paint !== undefined ? this._paint : 0x5b5a58).multiplyScalar(rand(0.6, 1)).toArray(col, j * 3);
    }
    this.chips.instanceColor.needsUpdate = true; this.chipsAlive = Math.max(1, this.chipsAlive); this.chips.visible = true;
  }
  _moveChips(dt) {
    if (!this.chipsAlive || dt <= 0) return;
    const P = this.chipP, V = this.chipV; let alive = 0;
    for (let j = 0; j < this.chipCount; j++) {
      const life = (this.chipLife[j] -= dt), a = j * 3;
      if (life > 0) {
        alive++;
        V[a + 1] -= GRAVITY * dt; P[a] += V[a] * dt; P[a + 1] += V[a + 1] * dt; P[a + 2] += V[a + 2] * dt;
        const spin = V[a] * V[a] + V[a + 1] * V[a + 1] + V[a + 2] * V[a + 2] > 0.15;
        if (P[a + 1] < 0.015) { P[a + 1] = 0.015; V[a + 1] = V[a + 1] < -0.6 ? -V[a + 1] * 0.38 : 0; V[a] *= 0.6; V[a + 2] *= 0.6; }
        q.fromArray(this.chipR, j * 4);
        if (spin) { _spin.set(V[a + 2], V[a] + V[a + 1], -V[a], 0); q.x += _spin.x * dt * 2; q.y += _spin.y * dt * 2; q.z += _spin.z * dt * 2; q.normalize().toArray(this.chipR, j * 4); }
      }
      const s = life > 0 ? this.chipSize[j] * Math.min(1, life * 3) : 0;
      this.chips.setMatrixAt(j, m4.compose(p.fromArray(P, a), q, one.set(s, s, s)));
    }
    this.chipsAlive = alive; this.chips.count = this.chipCount; this.chips.instanceMatrix.needsUpdate = true;
  }
  /** Suggested recipe for a Fight event ('hit', 'block', others ignored). */
  impact(e) {
    if (e.type === 'hit') {
      this.sparks(e.point, e.dir, e.heavy ? Math.max(0.7, e.strength) : e.strength * 0.8);
      if (e.heavy) { this.shock(e.point, e.strength); if (e.strength > 0.6) this.oil(e.point, e.dir); this.steam(e.point, one.copy(e.dir).negate(), e.strength * 0.5); }
    } else if (e.type === 'block') { this.spray(e.point, e.dir, 0.3 + 0.5 * e.strength); if (e.strength > 0.45) this.sparks(e.point, e.dir, 0.12); }
  }
  dispose() {
    for (const s of this.pools) { this.scene.remove(s.mesh); s.geometry.dispose(); s.mesh.material.dispose(); }
    this.shared.uNoise.value.dispose(); this.scene.remove(this.chips, ...this.lamps); this.chips.geometry.dispose(); this.chipMaterial.dispose(); this.chips.dispose();
  }
}
const _size = new THREE.Vector2(), _col = new THREE.Color(), _spin = new THREE.Vector4();
