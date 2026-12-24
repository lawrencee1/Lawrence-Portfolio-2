// Shared workshop for the arena: seeded random, a merging geometry builder, drawn textures, shader snippets.
import * as THREE from '../../vendor/three/three.bundle.min.js';

export const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/** Uniforms every arena shader shares by reference. */
export const makeUniforms = () => ({
  time: { value: 0 }, noise: { value: noiseTexture() }, excite: { value: 0 }, pops: { value: 0 }, flash: { value: 0 }, flashDir: { value: new THREE.Vector3(0, .3, -1).normalize() },
  sweep: { value: new THREE.Vector3(0, 0, 1) }, fog: { value: new THREE.Color(0x0c171b) }, fogK: { value: .013 }, px: { value: .002 },
  impact: { value: new THREE.Vector4(0, 0, 9, 0) },                                // x, z, age, strength of the last heavy landing
});

/** 256 tile, repeats. r = clouds, g = finer grain, ba = slope of a wavy height field (0.5 = flat). */
export function noiseTexture(N = 256) {
  const R = rng(77), lat = Float32Array.from({ length: 4096 }, R), d = new Uint8Array(N * N * 4), H = new Float32Array(N * N);
  const val = (x, y, f, s) => {
    x *= f; y *= f; const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v);
    const at = (a, b) => lat[((a % f) * 157 + (b % f) * 311 + s * 1013) & 4095], a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), e = at(i + 1, j + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v;
  };
  const fbm = (x, y, f, o, s) => { let a = .5, t = 0, n = 0; for (let k = 0; k < o; k++) { t += a * val(x, y, f, s + k); n += a; a *= .5; f *= 2; } return t / n; };
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    const u = x / N, v = y / N; d[i * 4] = 255 * fbm(u, v, 4, 5, 1); d[i * 4 + 1] = 255 * fbm(u, v, 16, 4, 7); H[i] = fbm(u, v, 8, 4, 13);
  }
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    d[i * 4 + 2] = THREE.MathUtils.clamp(128 + 1100 * (H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N]), 0, 255);
    d[i * 4 + 3] = THREE.MathUtils.clamp(128 + 1100 * (H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x]), 0, 255);
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

export function canvasTexture(w, h, draw, { srgb = true, repeat = false, aniso = 8 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
  return t;
}

// ---- stencil lettering, drawn as strokes on a 2 x 4 grid so it looks the same on every machine ----
const GLYPHS = {
  A: '0401102124 0323', B: '0400 0010211202 0212231404', C: '211001031423', D: '0400 001021231404', E: '20000424 0212', F: '200004 0212', G: '2110010314232212', H: '0004 2024 0222', I: '1014', J: '20231403',
  K: '0004 20020224 0224', L: '000424', M: '0400122024', N: '04002420', O: '10010314232110', P: '0400 0010211202', Q: '10010314232110 1324', R: '0400 0010211202 1224', S: '21100112231403', T: '0020 1014', U: '0003142320',
  V: '001420', W: '0004122420', X: '0024 2004', Y: '001220 1214', Z: '00200424', 0: '10010314232110 1311', 1: '011014 0424', 2: '0110210424', 3: '00201222 2214 1403', 4: '14100323', 5: '200002122314 1404', 6: '2110010314231202', 7: '002014', 8: '10011223140312 1221 2110', 9: '23140312 2110010212', '-': '0222', '.': '1314',
};
/** Draws text with its top left at x, y. h = letter height. Returns the width. */
export function stencil(g, text, x, y, h, weight = .17) {
  const u = h / 4, x0 = x; g.save(); g.lineWidth = h * weight; g.lineCap = 'butt'; g.lineJoin = 'bevel'; g.miterLimit = 2;
  for (const ch of text) {
    if (ch !== ' ') { g.beginPath(); for (const p of (GLYPHS[ch] || '').split(' ')) for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](x + p[i] * u, y + p[i + 1] * u); g.stroke(); }
    x += (ch === ' ' ? 1.9 : ch === 'I' ? 2.6 : 2.95) * u;
  }
  g.restore(); return x - x0 - .95 * u;
}
export const stencilWidth = (text, h) => { let w = 0; for (const c of text) w += c === ' ' ? 1.9 : c === 'I' ? 2.6 : 2.95; return (w - .95) * h / 4; };

/** Dark flecks, streaks and scratches over what is already drawn. */
export function weather(g, x, y, w, h, R, { spots = 120, streaks = 30, tint = '60,34,20', a = .35 } = {}) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  for (let i = 0; i < spots; i++) { const r = (R() ** 4) * h * .06 + .6; g.fillStyle = `rgba(${tint},${a * R()})`; g.beginPath(); g.ellipse(x + R() * w, y + R() * h, r * (1 + R()), r, R() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < streaks; i++) { const sx = x + R() * w, sy = y + R() * h * .6, l = h * (.1 + R() * .5), k = g.createLinearGradient(0, sy, 0, sy + l); k.addColorStop(0, `rgba(${tint},${a * R()})`); k.addColorStop(1, `rgba(${tint},0)`); g.fillStyle = k; g.fillRect(sx, sy, 1 + R() * w * .008, l); }
  g.restore();
}

/** Normal map (rg) from a height function on a repeating unit tile. b = height. */
export function normalTile(N, height, strength) {
  const H = new Float32Array(N * N), d = new Uint8Array(N * N * 4), c = v => THREE.MathUtils.clamp(v, 0, 255);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) H[y * N + x] = height((x + .5) / N, (y + .5) / N);
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    d[i * 4] = c(128 - 127 * strength * (H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N])); d[i * 4 + 1] = c(128 - 127 * strength * (H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x]));
    d[i * 4 + 2] = c(255 * H[i]); d[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

// ---- geometry -----------------------------------------------------------------------------------
const M = new THREE.Matrix4(), NM = new THREE.Matrix3(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), A = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
export const place = (x, y, z, ry = 0, rx = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s));

/** Collects parts into one mesh. Every vertex carries a colour, a glow (light it gives off, or lamplight baked onto it: `glowTop`
 *  lights only the upper edge) and a place in the atlas. */
export class Builder {
  constructor(cols = 1, rows = 1) { this.cols = cols; this.rows = rows; this.p = []; this.n = []; this.u = []; this.c = []; this.g = []; this.i = []; this.base = new THREE.Matrix4(); }
  add(geo, m, { color = 0xffffff, glow = 0, glowTop = 0, cell = 0, cells = null, skip = null, uv = null } = {}) {
    const { position: ps, normal: ns, uv: us } = geo.attributes, off = this.p.length / 3, w = this.cols, h = this.rows;
    M.multiplyMatrices(this.base, m || M.identity()); NM.getNormalMatrix(M); C.set(color);
    for (let k = 0; k < ps.count; k++) {
      P.fromBufferAttribute(ps, k).applyMatrix4(M); this.p.push(P.x, P.y, P.z); P.fromBufferAttribute(ns, k).applyMatrix3(NM).normalize(); this.n.push(P.x, P.y, P.z);
      const id = cells ? cells[k >> 2] : cell; let a = us ? us.getX(k) : .5, b = us ? us.getY(k) : .5;
      if (uv) { a = uv[0] + a * (uv[2] - uv[0]); b = uv[1] + b * (uv[3] - uv[1]); }
      this.u.push((id % w + .006 + a * .988) / w, 1 - (Math.floor(id / w) + .006 + (1 - b) * .988) / h); this.c.push(C.r, C.g, C.b); this.g.push(glowTop && ps.getY(k) > 0 ? glowTop : glow);
    }
    const ix = geo.index; for (let k = 0; k < ix.count; k += 6) if (!skip?.includes(k / 6)) for (let j = 0; j < 6 && k + j < ix.count; j++) this.i.push(off + ix.getX(k + j));
    return this;
  }
  /** Faces in `cells` and `skip`: 0 +x, 1 -x, 2 +y, 3 -y, 4 +z, 5 -z. */
  box(w, h, d, x, y, z, o, ry = 0) { const g = new THREE.BoxGeometry(w, h, d); return this.add(g, place(x, y, z, ry), o); }
  /** Square bar between two points, ends left open. */
  bar(a, b, r, o) { P.subVectors(b, a); const l = P.length(); Q.setFromUnitVectors(UP, P.divideScalar(l)); return this.add(new THREE.BoxGeometry(r * 2, l, r * 2), new THREE.Matrix4().compose(A.addVectors(a, b).multiplyScalar(.5), Q, S), { ...o, skip: [2, 3] }); }
  /** Four-sided lattice girder from a to b, `w` across, narrowing to `w2`. */
  truss(a, b, w, w2, step, r, o) {
    const dir = new THREE.Vector3().subVectors(b, a), len = dir.length(), q = new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()), n = Math.max(2, Math.round(len / step));
    const at = (k, i) => { const t = k / n, h = (w + (w2 - w) * t) / 2; return new THREE.Vector3(i === 0 || i === 3 ? -h : h, len * t, i < 2 ? -h : h).applyQuaternion(q).add(a); };
    for (let i = 0; i < 4; i++) { this.bar(at(0, i), at(n, i), r, o); for (let k = 0; k < n; k++) { this.bar(at(k, i), at(k + 1, (i + 1) % 4), r * .55, o); this.bar(at(k + 1, i), at(k + 1, (i + 1) % 4), r * .55, o); } }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    f('position', this.p, 3); f('normal', this.n, 3); f('uv', this.u, 2); f('color', this.c, 3); f('glow', this.g, 1); g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}

/** Standard material for Builder meshes: vertex colours times atlas, per-vertex glow, rust and wet streaks from noise. */
export function weatheredMaterial(U, { map = null, haze = 0, wear = 1, ...opts } = {}) {
  const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: .62, metalness: .35, ...opts });
  m.onBeforeCompile = s => {
    s.uniforms.noise = U.noise; s.uniforms.hazeK = { value: haze }; s.uniforms.wear = { value: wear };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow; varying float vGlow; varying vec3 vW, vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow; vW = position; vWN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D noise; uniform float hazeK, wear; varying float vGlow; varying vec3 vW, vWN; float rust;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 q = abs(vWN.y) > .6 ? vW.xz : vec2(vW.x + vW.z, vW.y * .35);
        rust = smoothstep(.50, .68, texture2D(noise, q * .11).r * .7 + texture2D(noise, q * .43).g * .3) * wear * (1. - smoothstep(.2, .5, vGlow));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.105,.045,.022) * (.6 + texture2D(noise, q * 1.7).g), rust * .75);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * (.55 + texture2D(noise, q * .6).g) + rust * .3, .12, 1.);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vGlow;')
      .replace('#include <fog_fragment>', '#include <fog_fragment>\n#ifdef USE_FOG\ngl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * 1.5, hazeK);\n#endif');
  };
  m.customProgramCacheKey = () => 'arena-weathered';
  return m;
}

// ---- shader snippets ----------------------------------------------------------------------------
export const GLSL = {
  hash: `float h1(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
    float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`,
  fog: `uniform vec3 fog; uniform float fogK; float fogAt(float d){ d *= fogK; return 1. - exp(-d * d); }`,
  /** Sky colour in a direction, without clouds: shared by the sky itself and the sea that mirrors it. */
  sky: `uniform float flash; uniform vec3 flashDir;
    vec3 skyBase(vec3 d){ float y = max(d.y, 0.);
      vec3 c = mix(vec3(.034,.058,.066), vec3(.0045,.0085,.0125), pow(smoothstep(0., .55, y), .55));
      c += vec3(.105,.052,.016) * exp(-y * 15.) * (.35 + .65 * smoothstep(-.3, 1., dot(normalize(d.xz + 1e-4), vec2(-.42,-.9))));     // glow of the town
      return c + vec3(.42,.58,.74) * flash * (.045 + .8 * pow(max(dot(d, flashDir), 0.), 6.)); }`,
};

/** Instanced quad mesh: four corners in position.xy (-.5 to .5) plus per-instance attributes {name: [array, size]}. */
export function instanced(base, attrs, count, material, order = 0) {
  const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
  for (const k in attrs) g.setAttribute(k, new THREE.InstancedBufferAttribute(attrs[k][0] instanceof Float32Array ? attrs[k][0] : new Float32Array(attrs[k][0]), attrs[k][1]));
  g.instanceCount = count; const m = new THREE.Mesh(g, material); m.frustumCulled = false; m.renderOrder = order; m.userData.full = count; return m;
}

/**
 * A coarse copy of some triangles over the same vertices, for the shadow map and the wet deck: vertices that share a cell of
 * `cell` metres become one, and triangles that vanish are left out. See addCoarse.
 */
export function coarseIndex(pos, idx, cell) {
  const sum = new Map(), key = new Array(pos.length / 3), rep = new Map(), out = [], seen = new Set();
  for (const i of idx) if (key[i] === undefined) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], k = key[i] = `${Math.round(x / cell)},${Math.round(y / cell)},${Math.round(z / cell)}`, a = sum.get(k) || [0, 0, 0, 0];
    a[0] += x; a[1] += y; a[2] += z; a[3]++; sum.set(k, a);
  }
  key.forEach((k, i) => {                                                          // the vertex nearest the middle of its cell stands in for the rest
    const a = sum.get(k), d = (pos[i * 3] - a[0] / a[3]) ** 2 + (pos[i * 3 + 1] - a[1] / a[3]) ** 2 + (pos[i * 3 + 2] - a[2] / a[3]) ** 2, r = rep.get(k); if (!r || d < r[1]) rep.set(k, [i, d]);
  });
  for (let t = 0; t < idx.length; t += 3) {
    const a = rep.get(key[idx[t]])[0], b = rep.get(key[idx[t + 1]])[0], c = rep.get(key[idx[t + 2]])[0]; if (a === b || b === c || a === c) continue;
    const m = Math.min(a, b, c), k = m === a ? `${a},${b},${c}` : m === b ? `${b},${c},${a}` : `${c},${a},${b}`; if (!seen.has(k)) { seen.add(k); out.push(a, b, c); }
  }
  return out;
}
/** Give a mesh a coarse stand-in (`low`, an index list), drawn into the shadow map and by any camera with userData.coarse. */
export function addCoarse(mesh, low) {
  const g = mesh.geometry, ix = g.index, full = ix.count, all = new ix.array.constructor(full + low.length); all.set(ix.array); all.set(low, full);
  g.setIndex(new THREE.BufferAttribute(all, 1)); g.setDrawRange(0, full); mesh.userData.full = full; mesh.userData.low = low.length;
  mesh.onBeforeShadow = coarse; mesh.onAfterShadow = whole; mesh.onBeforeRender = (r, s, cam) => (cam.userData.coarse ? coarse : mesh.userData.unseen ? none : whole)(r, mesh); return mesh;
}
function coarse(r, mesh) { mesh.geometry.setDrawRange(mesh.userData.full, mesh.userData.low); }
function none(r, mesh) { mesh.geometry.setDrawRange(0, 0); }                       // userData.unseen: keeps its shadow and its place in the wet deck, but not in the picture
function whole(r, mesh) { mesh.geometry.setDrawRange(0, mesh.userData.full); }
export const additive = (uniforms, vertexShader, fragmentShader, extra) => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, ...extra });
