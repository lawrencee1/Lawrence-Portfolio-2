// Modelling kit for the robots: a tiny hard-surface mesher, one shared "hull" material that wears
// and gets wet, stencilled decals, and the small moving parts (rams, dangling things).
// Every bone becomes ONE mesh with ONE material: colour, metalness, wear and glow come from a
// per-vertex palette slot, so a whole robot costs roughly one draw call per bone.
import * as THREE from '../../vendor/three/three.bundle.min.js';
import { addCoarse, coarseIndex } from '../stage/arena-kit.js';

export const hasDom = typeof document !== 'undefined';
export const TAU = Math.PI * 2;
const { clamp, lerp } = THREE.MathUtils;

/** Seeded random (mulberry32), so every robot looks the same on every visit. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* ------------------------------------------------------------------ shared textures */

// Tileable value noise, added into dst. fx, fy = lattice cells across the tile.
function noise(dst, n, fx, fy, amp, rnd) {
  const lat = new Float32Array(fx * fy).map(rnd), row = new Float32Array(fx + 1), ease = (t) => t * t * (3 - 2 * t);
  const ix = new Uint16Array(n), tx = new Float32Array(n);
  for (let x = 0; x < n; x++) { const f = x * fx / n; ix[x] = f | 0; tx[x] = ease(f - (f | 0)); }
  for (let y = 0; y < n; y++) {
    const f = y * fy / n, y0 = f | 0, y1 = (y0 + 1) % fy, t = ease(f - y0);
    for (let i = 0; i < fx; i++) row[i] = (lat[y0 * fx + i] * (1 - t) + lat[y1 * fx + i] * t) * amp;
    row[fx] = row[0];
    for (let x = 0, o = y * n; x < n; x++) { const i = ix[x]; dst[o + x] += row[i] + (row[i + 1] - row[i]) * tx[x]; }
  }
  return dst;
}
// Flatten the histogram so that "noise < k" covers exactly the fraction k of the surface.
function equalise(src) {
  let lo = Infinity, hi = -Infinity;
  for (const v of src) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const B = 4096, h = new Uint32Array(B), k = (B - 1) / (hi - lo), out = new Uint8Array(src.length);
  for (const v of src) h[(v - lo) * k | 0]++;
  for (let i = 1; i < B; i++) h[i] += h[i - 1];
  for (let i = 0; i < src.length; i++) out[i] = h[(src[i] - lo) * k | 0] / src.length * 255;
  return out;
}
function scratch(dst, n, rnd, count, len, power) {
  for (let i = 0; i < count; i++) {
    let x = rnd() * n, y = rnd() * n, a = rnd() * TAU; const L = len * (0.3 + rnd()), v = power * (0.35 + 0.65 * rnd()), bend = (rnd() - 0.5) * 0.004;
    for (let s = 0; s < L; s++) {
      const k = v * Math.sin(Math.PI * s / L), o = ((y | 0) & (n - 1)) * n + ((x | 0) & (n - 1));
      dst[o] = Math.max(dst[o], k); x += Math.cos(a); y += Math.sin(a); a += bend;
    }
  }
}
function dataTexture(data, n, colorSpace = THREE.NoColorSpace) {
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.colorSpace = colorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

let shared = null;
/** grunge: R chips, G vertical streaks, B clouds, A scratches. relief: RG casting texture, BA dents. */
function sharedTextures() {
  if (shared) { shared.refs++; return shared; }
  const n = hasDom ? 1024 : 16, rnd = rng(7041), F = () => new Float32Array(n * n);
  const lay = (d, list) => { for (const [x, y, a] of list) noise(d, n, Math.min(x, n), Math.min(y, n), a, rnd); return d; };
  const chips = equalise(lay(F(), [[7, 7, .7], [17, 17, .55], [41, 41, .5], [97, 97, .42], [211, 211, .26], [420, 420, .12]]));
  const streak = equalise(lay(F(), [[34, 2, .7], [83, 3, .6], [190, 5, .4], [9, 5, .6], [300, 24, .16]]));
  const cloud = equalise(lay(F(), [[3, 3, 1], [7, 7, .6], [15, 15, .32], [37, 37, .16], [120, 120, .07]]));
  const scr = F(); scratch(scr, n, rnd, 260, 90, .75); scratch(scr, n, rnd, 70, 260, 1); scratch(scr, n, rnd, 900, 12, .9);
  const a = new Uint8Array(n * n * 4);
  for (let i = 0, o = 0; i < n * n; i++, o += 4) { a[o] = chips[i]; a[o + 1] = streak[i]; a[o + 2] = cloud[i]; a[o + 3] = scr[i] * 255; }

  const m = hasDom ? 512 : 16, H = () => new Float32Array(m * m);
  const cast = H(), dent = H();
  for (const [f, k] of [[24, .5], [60, .5], [128, .55], [250, .4]]) noise(cast, m, Math.min(f, m), Math.min(f, m), k, rnd);
  for (let i = 0; i < 46; i++) {                                       // round knocks and creases
    const cx = rnd() * m, cy = rnd() * m, r = m * (0.012 + 0.055 * rnd() ** 2), sq = 0.35 + rnd() * 0.65, ang = rnd() * TAU, c = Math.cos(ang), s = Math.sin(ang), R = Math.ceil(r * 1.6);
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const u = (x * c + y * s) / r, v = (y * c - x * s) / (r * sq), d = Math.hypot(u, v); if (d > 1.5) continue;
      dent[((cy + y & m - 1) * m) + (cx + x & m - 1)] -= (d < 1 ? (1 - d * d) * r * .42 : -(1.5 - d) * .16 * r * (d - 1));
    }
  }
  const b = new Uint8Array(m * m * 4), slope = (h, x, y, k, o, at) => {
    const dx = h[y * m + (x + 1 & m - 1)] - h[y * m + (x - 1 & m - 1)], dy = h[(y + 1 & m - 1) * m + x] - h[(y - 1 & m - 1) * m + x];
    b[o + at] = clamp(127.5 - dx * k, 0, 255); b[o + at + 1] = clamp(127.5 - dy * k, 0, 255);
  };
  for (let y = 0, o = 0; y < m; y++) for (let x = 0; x < m; x++, o += 4) { slope(cast, x, y, 150, o, 0); slope(dent, x, y, 90, o, 2); }
  shared = { refs: 1, grunge: dataTexture(a, n), relief: dataTexture(b, m) };
  return shared;
}
function releaseShared() { if (shared && --shared.refs <= 0) { shared.grunge.dispose(); shared.relief.dispose(); shared = null; } }

/* ------------------------------------------------------------------ decals */

// Harbour stencil lettering as polylines on a 4 x 6 grid, so it looks the same on every machine.
const GLYPH = { 0: '10 30 41 45 36 16 05 01 10', 1: '11 20 26', 2: '01 10 30 41 42 06 46', 3: '01 10 30 41 42 33 44 45 36 16 05|13 33', 4: '30 04 44|33 36', 5: '40 00 03 33 44 45 36 16 05', 6: '41 30 10 01 05 16 36 45 44 33 03', 7: '00 40 41 16', 8: '13 02 01 10 30 41 42 33 13 04 05 16 36 45 44 33', 9: '43 13 02 01 10 30 41 45 36 16 05',
  A: '06 02 20 42 46|04 44', B: '03 00 30 41 42 33 44 45 36 06 03 33', C: '41 30 10 01 05 16 36 45', D: '00 20 42 44 26 06 00 01', E: '40 00 06 46|03 33', F: '40 00 06|03 33', G: '41 30 10 01 05 16 36 45 43 23', H: '00 06|40 46|03 43', I: '20 26', J: '40 45 36 16 05', K: '00 06|40 03 46', L: '00 06 46', M: '06 00 23 40 46', N: '06 00 46 40', O: '10 30 41 45 36 16 05 01 10', P: '06 00 30 41 42 33 03', Q: '10 30 41 45 36 16 05 01 10|24 46', R: '06 00 30 41 42 33 03|23 46', S: '41 30 10 01 02 13 33 44 45 36 16 05', T: '00 40|20 26', U: '00 05 16 36 45 40', V: '00 26 40', W: '00 16 23 36 40', X: '00 46|40 06', Y: '00 23 40|23 26', Z: '00 40 06 46', '.': '25 26', '-': '13 33', '/': '40 06', ':': '21 22|24 25' };

/** Draw stencil text into the box x, y, w, h (centred, scaled to fit). */
export function stencil(c, text, x, y, w, h, color, { weight = 1.15, bridge = 0, track = 1.5 } = {}) {
  const n = text.length, tw = n * 4 + (n - 1) * track + weight, th = 6 + weight, k = Math.min(w / tw, h / th);
  c.save(); c.translate(x + (w - tw * k) / 2 + weight * k / 2, y + (h - th * k) / 2 + weight * k / 2); c.scale(k, k);
  c.strokeStyle = color; c.lineWidth = weight; c.lineJoin = 'miter'; c.lineCap = 'butt';
  for (let i = 0; i < n; i++) {
    const g = GLYPH[text[i]];
    if (g) for (const s of g.split('|')) { c.beginPath(); s.split(' ').forEach((p, j) => (j ? c.lineTo(+p[0], +p[1]) : c.moveTo(+p[0], +p[1]))); if (s.slice(0, 2) === s.slice(-2)) c.closePath(); c.stroke(); }
    if (bridge && '0689OQ'.includes(text[i])) { c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.fillRect(2 - bridge / 2, -weight, bridge, 6 + 2 * weight); c.restore(); }
    c.translate(4 + track, 0);
  }
  c.restore();
}
/** Diagonal hazard bars. */
export function hazard(c, w, h, a, b, pitch, lean = 1) {
  c.fillStyle = a; c.fillRect(0, 0, w, h); c.fillStyle = b;
  for (let x = -h - pitch * 2; x < w + h + pitch; x += pitch) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + pitch / 2, h); c.lineTo(x + pitch / 2 + h * lean, 0); c.lineTo(x + h * lean, 0); c.fill(); }
}

/** defs: {name: [w, h, draw(ctx, w, h), inkCssColour]} packed into one 1024 atlas. */
function decalAtlas(defs) {
  const N = 1024, pad = 5, rects = [], index = {}, names = Object.keys(defs).sort((a, b) => defs[b][1] - defs[a][1]);
  const cv = hasDom ? document.createElement('canvas') : null; if (cv) cv.width = cv.height = N;
  const c = cv && cv.getContext('2d', { willReadFrequently: true }), boxes = [];
  let x = 0, y = 0, row = 0;
  for (const k of names) {
    const [w, h, draw, ink] = defs[k];
    if (x + w + 2 * pad > N) { x = 0; y += row; row = 0; }
    if (y + h + 2 * pad > N) throw new Error(`decal atlas full at ${k}`);
    row = Math.max(row, h + 2 * pad);
    const X = x + pad, Y = y + pad; index[k] = rects.length;
    rects.push(new THREE.Vector4(X / N, 1 - (Y + h) / N, w / N, h / N));
    if (c) { c.save(); c.translate(X, Y); c.beginPath(); c.rect(-pad, -pad, w + 2 * pad, h + 2 * pad); c.clip(); draw(c, w, h); c.restore(); boxes.push([X - pad, Y - pad, w + 2 * pad, h + 2 * pad, ink]); }
    x += w + 2 * pad;
  }
  let data = new Uint8Array(4), size = 1;
  if (c) {
    const src = c.getImageData(0, 0, N, N).data; data = new Uint8Array(N * N * 4); size = N;
    for (const [bx, by, bw, bh, ink] of boxes) {
      const col = new THREE.Color(ink || '#888').getHex(THREE.SRGBColorSpace), ir = col >> 16, ig = col >> 8 & 255, ib = col & 255;
      for (let j = by; j < by + bh && j < N; j++) for (let i = bx; i < bx + bw && i < N; i++) {     // clear texels carry the ink colour so mips do not go dark
        const s = (j * N + i) * 4, d = ((N - 1 - j) * N + i) * 4, al = src[s + 3];
        data[d] = al ? src[s] : ir; data[d + 1] = al ? src[s + 1] : ig; data[d + 2] = al ? src[s + 2] : ib; data[d + 3] = al;
      }
    }
  }
  return { texture: dataTexture(data, size, THREE.SRGBColorSpace), rects, index };
}

/* ------------------------------------------------------------------ hull material */

const SLOTS = 20, RECTS = 24;
const VERT_PARS = /* glsl */`
attribute vec4 aDat; attribute vec3 aDec;
uniform vec4 uPA[${SLOTS}], uPB[${SLOTS}], uPC[${SLOTS}], uRect[${RECTS}];
varying vec4 hA, hB, hC, hR, hUv; varying vec3 hD;
`;
const VERT_MAIN = /* glsl */`
{ int s = int(aDat.x * 255. + .5); hA = uPA[s]; hB = uPB[s]; hC = uPC[s]; hD = aDat.yzw; hUv = vec4(uv, aDec.xy);
  hR = aDec.z < -.5 ? vec4(0.) : uRect[int(aDec.z + .5)]; }
`;
const FRAG_PARS = /* glsl */`
uniform sampler2D uGrunge, uRelief, uDecal;
uniform vec4 uGlow; uniform vec3 uPrimer, uRust, uRim; uniform float uDamage, uWet, uRustK;
varying vec4 hA, hB, hC, hR, hUv; varying vec3 hD;
mat3 hullFrame(vec3 p, vec3 N, vec2 st) {
  vec3 q0 = dFdx(p), q1 = dFdy(p); vec2 s0 = dFdx(st), s1 = dFdy(st);
  vec3 a = cross(q1, N), b = cross(N, q0), T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y;
  float d = max(dot(T, T), dot(B, B)); return mat3(T * (d == 0. ? 0. : inversesqrt(d)), B * (d == 0. ? 0. : inversesqrt(d)), N);
}
`;
// Order matters: paint, then decal, then chips through both, then stains, soot and water on top.
const FRAG_COLOUR = /* glsl */`
vec2 hw = hUv.xy;
vec4 g1 = texture2D(uGrunge, hw), g2 = texture2D(uGrunge, hw * .23 + hD.z * vec2(3.7, 1.9));
float hEdge = hD.x, hAo = hD.y, hMetal = hA.w, hRough = hB.x, hWear = hB.y, hGrain = max(hB.z, 0.), hTwist = 0.;
vec3 hCol = hA.rgb;
vec2 dq = hUv.zw; vec4 dt = texture2D(uDecal, hR.xy + clamp(dq, 0., 1.) * hR.zw);
hCol = mix(hCol, dt.rgb, dt.a * step(1e-5, hR.z) * step(0., dq.x) * step(dq.x, 1.) * step(0., dq.y) * step(dq.y, 1.));
float hOn = hB.w < .5 ? 0. : hB.w < 1.5 ? uGlow.x : hB.w < 2.5 ? uGlow.y : hB.w < 3.5 ? uGlow.z : uGlow.w;
vec3 hEmit = hCol * hOn; float hLit = step(.5, hB.w);
if (hB.z < 0.) {                                             // rope: twisted strands across the tube
  float k = hw.x * 21. + hw.y * 2., f = fract(k) * 2. - 1., fade = 1. - smoothstep(.25, .7, fwidth(k));
  hTwist = f * fade; hCol *= mix(.72, mix(1.12, .3, f * f * f * f), fade);
  hCol *= .82 + .36 * g1.r;
}
hCol *= (.80 + .34 * g2.b) * (.93 + .14 * hD.z);
float cover = hWear * (hEdge * hEdge * (.16 + .74 * g2.r) + .012 + uDamage * (.05 + .30 * g2.r * g2.r));
float soft = .03 + fwidth(g1.r) * .5;
float bare = smoothstep(cover + soft, cover - soft, g1.r) * step(.001, hWear);
float prim = smoothstep(cover * 1.45 + .02 + soft, cover * 1.45 + .02 - soft, g1.r) * step(.001, hWear);
bare = max(bare, hWear * smoothstep(.35, .8, g1.a * (.55 + .5 * uDamage + .35 * hEdge) * (.55 + .7 * g2.r)));
float rusty = clamp(smoothstep(.42, .8, g2.b * .55 + g1.g * .3 + (1. - hAo) * .45) * uRustK, 0., 1.);
hCol = mix(hCol, uPrimer, prim * .9);
hCol = mix(hCol, mix(vec3(.21, .215, .22), uRust * (.55 + .9 * g1.b), rusty), bare);
hMetal = mix(hMetal, .88 * (1. - rusty), bare); hRough = mix(hRough, mix(.36, .86, rusty), max(bare, prim * .5));
float polish = hEdge * hEdge * hA.w * (1. - hLit);               // bare metal shines where hands and hooks rub it
hCol *= 1. + .55 * polish; hRough -= .12 * polish;
float crev = 1. - hAo, run = smoothstep(.55, .98, g1.g * .62 + g2.g * .38);
float stain = clamp(hC.a * (crev * 1.25 * (.4 + g1.b) + run * (.30 + .9 * crev + .25 * hEdge)), 0., .92) * (1. - .6 * hLit);
hCol = mix(hCol, hC.rgb * (.5 + .8 * g1.b), stain); hMetal *= 1. - .75 * stain; hRough = mix(hRough, .84, stain * .8);
float salt = smoothstep(.78, 1., g2.b * .7 + g1.b * .3) * (1. - hLit) * .22;
hCol = mix(hCol, vec3(.50, .54, .54), salt); hRough = mix(hRough, .8, salt);
hCol *= mix(.34, 1., smoothstep(.1, .85, hAo));
float soot = uDamage * smoothstep(.92 - uDamage * .62, 1.15 - uDamage * .5, g2.r * .55 + g1.b * .3 + g2.b * .25);
hCol = mix(hCol, vec3(.011, .010, .009), soot * .86); hMetal *= 1. - .5 * soot; hRough = mix(hRough, .8, soot);
float film = uWet * smoothstep(.30, .75, g2.g * .55 + g1.b * .45);
hRough = mix(hRough, max(hRough * .42, .12), film); hCol *= 1. - .18 * film * (1. - hMetal);
hCol = mix(hCol, hCol * .22, hLit);
diffuseColor.rgb = hCol;
`;
const FRAG_NORMAL = /* glsl */`
{ mat3 fr = hullFrame(-vViewPosition, normal, hw);
  vec2 r1 = texture2D(uRelief, hw * 2.3).xy - .5, r2 = texture2D(uRelief, hw * .9 + hD.z * 5.).zw - .5;
  vec2 tl = r1 * hGrain * 1.1 + r2 * hWear * (.13 + 2.0 * uDamage) + vec2(.7, .35) * hTwist;
  normal = normalize(fr * vec3(tl, 1.)); }
`;
const FRAG_RIM = /* glsl */`
{ float nv = 1. - saturate(dot(normal, normalize(vViewPosition)));
  outgoingLight += uRim * nv * nv * nv * hAo * (.55 + .45 * dot(normal, (viewMatrix * vec4(0., 1., 0., 0.)).xyz)); }
#include <opaque_fragment>
`;

/** slots: {name: {c, m, r, wear, grain (negative = rope), stain, sk, glow}} */
function hullMaterial(slots, decals, tex, { primer = 0x8c3b22, rust = 0x7a3515, rustK = 1, wet = 0.6, rim = 0x0a1420 } = {}) {
  const V = (n) => Array.from({ length: n }, () => new THREE.Vector4()), index = {}, A = V(SLOTS), B = V(SLOTS), C = V(SLOTS), col = new THREE.Color();
  Object.keys(slots).forEach((k, i) => {
    const s = slots[k]; index[k] = i; if (i >= SLOTS) throw new Error('too many slots');
    col.setHex(s.c); A[i].set(col.r, col.g, col.b, s.m ?? 0);
    B[i].set(s.r ?? 0.5, s.wear ?? 0, s.grain ?? 0.25, s.glow ?? 0);
    col.setHex(s.stain ?? 0x3b1d0e); C[i].set(col.r, col.g, col.b, s.sk ?? 0.5);
  });
  const rects = V(RECTS); decals.rects.forEach((r, i) => rects[i].copy(r));
  const uniforms = {
    uPA: { value: A }, uPB: { value: B }, uPC: { value: C }, uRect: { value: rects }, uGrunge: { value: tex.grunge }, uRelief: { value: tex.relief }, uDecal: { value: decals.texture },
    uGlow: { value: new THREE.Vector4(1, 1, 1, 1) }, uPrimer: { value: new THREE.Color(primer) }, uRust: { value: new THREE.Color(rust) }, uRim: { value: new THREE.Color(rim) },
    uDamage: { value: 0 }, uWet: { value: wet }, uRustK: { value: rustK },
  };
  const m = new THREE.MeshStandardMaterial({ name: 'iron-echo-hull' });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${VERT_PARS}`).replace('#include <uv_vertex>', `#include <uv_vertex>\n${VERT_MAIN}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace('#include <map_fragment>', FRAG_COLOUR).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = hRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = hMetal;')
      .replace('#include <normal_fragment_maps>', FRAG_NORMAL)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += hEmit * mix(.32, 1., pow(saturate(dot(normal, normalize(vViewPosition))), 1.4)) * (1. - .8 * soot);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= hAo; reflectedLight.indirectSpecular *= mix(.35, 1., hAo) * hAo;')
      .replace('#include <opaque_fragment>', FRAG_RIM);
  };
  m.customProgramCacheKey = () => 'iron-echo-hull-1';
  m.userData = { uniforms, index };
  return m;
}

/* ------------------------------------------------------------------ primitives */
// A primitive is {p: xyz[], id: weld ids[], e: edge 0..1[], a, b: native uv in metres, f: angle fraction, t: triangles[]}.

const WEAR = 0.022;                                                 // how far chips creep in from an edge
/** Cut every corner of a polyline by b (edge = 1) and add points further in where the wear ends (edge = 0). */
function cutCorners(pts, b, closed, wear = WEAR, minTurn = 0.45) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const c = pts[i], p = pts[i - 1] || (closed ? pts[n - 1] : null), q = pts[i + 1] || (closed ? pts[0] : null);
    if (!p || !q || c[2] !== undefined) { out.push([c[0], c[1], c[2] ?? 0]); continue; }
    let ax = p[0] - c[0], ay = p[1] - c[1], bx = q[0] - c[0], by = q[1] - c[1]; const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    ax /= la; ay /= la; bx /= lb; by /= lb;
    if (Math.acos(clamp(-(ax * bx + ay * by), -1, 1)) < minTurn) { out.push([c[0], c[1], 0]); continue; }
    const d = Math.min(b, la * .4, lb * .4), wa = la * .48 > d + wear ? d + wear : 0, wb = lb * .48 > d + wear ? d + wear : 0;
    if (wa) out.push([c[0] + ax * wa, c[1] + ay * wa, 0]);
    out.push([c[0] + ax * d, c[1] + ay * d, 1], [c[0] + bx * d, c[1] + by * d, 1]);
    if (wb) out.push([c[0] + bx * wb, c[1] + by * wb, 0]);
  }
  return out;
}
const area2 = (pts) => pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);

/** Turned part about Y. profile: [[r, y, edge?], ...]; o: {b bevel, seg, loop, arc:[from, to] radians, 0 = +Z, PI/2 = +X}. */
export function lathe(profile, o = {}) {
  let prof = profile.map((p) => p.slice());
  if (o.loop ? area2(prof) < 0 : prof.reduce((s, p, i) => (i ? s + (p[0] + prof[i - 1][0]) * (p[1] - prof[i - 1][1]) : 0), 0) < 0) prof.reverse();
  const bev = o.b ?? 0.008, rMax = Math.max(...prof.map((p) => p[0])); prof = cutCorners(prof, bev, !!o.loop, o.wear ?? (bev < .0045 || rMax < .11 ? 9 : WEAR));
  if (o.loop) prof.push(prof[0]);
  const arc = o.arc, full = !arc, a0 = arc ? arc[0] : 0, a1 = arc ? arc[1] : TAU;
  const seg = o.seg ? (o.seg > 12 ? Math.round(o.seg * .8) : o.seg) : clamp(Math.round((8 + rMax * 70) * (a1 - a0) / TAU), full ? 8 : 4, 34), M = prof.length, W = seg + 1;
  const soft = rMax < .09 ? .55 : 1;                                   // small parts keep more of their paint
  const g = { p: [], id: [], e: [], a: [], b: [], f: [], t: [], top: [] }; let len = 0;
  for (let j = 0; j < M; j++) {
    const [r, y, e] = prof[j]; if (j) len += Math.hypot(r - prof[j - 1][0], y - prof[j - 1][1]);
    const row = o.loop && j === M - 1 ? 0 : j;
    for (let i = 0; i < W; i++) {
      const f = i / seg, th = a0 + (a1 - a0) * f;
      g.p.push(r * Math.sin(th), y, r * Math.cos(th)); g.id.push(r < 1e-5 ? row * W : row * W + (full && i === seg ? 0 : i));
      g.e.push(Math.max(e, 0) * soft); g.a.push(f * (a1 - a0) * rMax); g.b.push(len); g.f.push(f);
    }
  }
  for (let j = 0; j < M - 1; j++) for (let i = 0; i < seg; i++) {
    const A = j * W + i, B = A + 1, C = A + W, D = C + 1, top = Math.abs(prof[j + 1][0] - prof[j][0]) > Math.abs(prof[j + 1][1] - prof[j][1]) ? 1 : 0;
    if (prof[j][0] > 1e-5) { g.t.push(A, B, C); g.top.push(top); } if (prof[j + 1][0] > 1e-5) { g.t.push(B, D, C); g.top.push(top); }
  }
  if (arc && o.loop) for (const i of [0, seg]) {                      // close the cut ends of a shell
    const base = g.p.length / 3, poly = prof.slice(0, -1);
    poly.forEach((p, j) => { const k = j * W + i; g.p.push(g.p[k * 3], g.p[k * 3 + 1], g.p[k * 3 + 2]); g.id.push(g.id[k]); g.e.push(.8); g.a.push(p[0]); g.b.push(p[1]); g.f.push(0); });
    for (const f of THREE.ShapeUtils.triangulateShape(poly.map((p) => new THREE.Vector2(p[0], p[1])), [])) g.t.push(base + f[0], base + (i ? f[1] : f[2]), base + (i ? f[2] : f[1]));
  }
  return g;
}

/** Extruded plate in XY, thickness d along Z, centred on z = 0. o: {b bevel, c corner cut}. */
export function plate(outline, d, o = {}) {
  let pts = outline.map((p) => p.slice()); if (area2(pts) < 0) pts.reverse();
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), span = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  const b = Math.min(o.b ?? 0.008, d * .45, span * .3), small = span < .07, wear = small ? 0 : WEAR;
  pts = o.sharp || span < .03 ? pts.map((p) => [p[0], p[1], .6]) : cutCorners(pts, o.c ?? b, true, small || o.plain ? 9 : WEAR);   // slats and bars need no cut corners
  const n = pts.length, h = d / 2, mit = pts.map((c, i) => {
    const p = pts[(i + n - 1) % n], q = pts[(i + 1) % n], ax = c[0] - p[0], ay = c[1] - p[1], bx = q[0] - c[0], by = q[1] - c[1], la = Math.hypot(ax, ay) || 1, lb = Math.hypot(bx, by) || 1;
    let nx = ay / la + by / lb, ny = -ax / la - bx / lb; const k = 2 / Math.max(nx * nx + ny * ny, .6); return [nx * k, ny * k];   // miter, clamped at sharp corners
  });
  const E = small ? .5 : 1, side = d > 2 * (b + WEAR) + .01 && !small, rings = [];
  if (wear) rings.push([-h, b + wear, 0]); rings.push([-h, b, E], [-h + b, 0, E]);
  if (side) rings.push([-h + b + WEAR, 0, 0], [h - b - WEAR, 0, 0]);
  rings.push([h - b, 0, E], [h, b, E]); if (wear) rings.push([h, b + wear, 0]);
  const g = { p: [], id: [], e: [], a: [], b: [], f: [], t: [] };
  rings.forEach(([z, off, e], j) => pts.forEach((p, i) => {
    g.p.push(p[0] - mit[i][0] * off, p[1] - mit[i][1] * off, z); g.id.push(j * n + i);
    g.e.push(off > b + 1e-6 ? 0 : off ? e : Math.max(e, p[2] * E)); g.a.push(0); g.b.push(0); g.f.push(0);
  }));
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const A = j * n + i, B = j * n + (i + 1) % n; g.t.push(A, B, A + n, B, B + n, A + n); }
  const top = (rings.length - 1) * n, cap = Array.from({ length: n }, (_, i) => new THREE.Vector2(g.p[(top + i) * 3], g.p[(top + i) * 3 + 1]));
  for (const f of THREE.ShapeUtils.triangulateShape(cap, [])) g.t.push(top + f[0], top + f[1], top + f[2], f[0], f[2], f[1]);
  g.box = true; return g;
}
export const rect = (w, h, x = 0, y = 0) => [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]];
export const ngon = (n, r, a = 0) => Array.from({ length: n }, (_, i) => [r * Math.sin(a + i * TAU / n), -r * Math.cos(a + i * TAU / n)]);
export const box = (w, h, d, o) => plate(rect(w, h), d, o);
export const cyl = (r, h, o) => lathe([[0, -h / 2], [r, -h / 2], [r, h / 2], [0, h / 2]], o);
export const cone = (r0, r1, h, o) => lathe([[0, -h / 2], [r0, -h / 2], [r1, h / 2], [0, h / 2]], o);
export const ring = (ri, ro, h, o) => lathe([[ri, -h / 2], [ro, -h / 2], [ro, h / 2], [ri, h / 2]], { loop: true, ...o });
export const ball = (r, o = {}) => { const n = o.rows ?? 9, a = o.from ?? -Math.PI / 2, b = o.to ?? Math.PI / 2; return lathe(Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [Math.max(0, r * Math.cos(t)) < 1e-4 ? 0 : r * Math.cos(t), r * Math.sin(t), 0]; }), o); };

/** Round bar along points (Catmull-Rom). o: {rad radial segments, seg, closed, rope, sharp}. r may be a function of 0..1. */
export function tube(points, r, o = {}) {
  const v = points.map((p) => new THREE.Vector3(...p)), curve = new THREE.CatmullRomCurve3(v, !!o.closed, 'catmullrom', o.tension ?? .5);
  const n = o.seg ?? points.length * 4, rad = o.rad ?? 8, L = curve.getLength(), fr = curve.computeFrenetFrames(n, !!o.closed), R = typeof r === 'function' ? r : () => r;
  const g = { p: [], id: [], e: [], a: [], b: [], f: [], t: [] }, W = rad + 1, c = new THREE.Vector3();
  for (let j = 0; j <= n; j++) {
    curve.getPointAt(o.closed && j === n ? 0 : j / n, c); const N = fr.normals[j], B = fr.binormals[j], k = R(j / n);
    for (let i = 0; i <= rad; i++) {
      const th = i / rad * TAU, cs = Math.cos(th) * k, sn = Math.sin(th) * k;
      g.p.push(c.x + N.x * cs + B.x * sn, c.y + N.y * cs + B.y * sn, c.z + N.z * cs + B.z * sn);
      g.id.push((o.closed && j === n ? 0 : j) * W + i % rad); g.e.push(o.edge ?? 0); g.f.push(j / n);
      g.a.push(j / n * L); g.b.push(o.rope ? i / rad : i / rad * TAU * k);
    }
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < rad; i++) { const A = j * W + i, B = A + 1, C = A + W, D = C + 1; g.t.push(A, B, C, B, D, C); }
  if (!o.closed && !o.open) for (const j of [0, n]) for (let i = 1; i < rad - 1; i++) { const A = j * W; j ? g.t.push(A, A + i, A + i + 1) : g.t.push(A, A + i + 1, A + i); }
  return g;
}
/** Rope or cable laid as a helix around Y. radius(t) gives the core radius. */
export function coil(radius, y0, y1, turns, r, o = {}) {
  const k = o.per ?? 14, n = Math.round(turns * k), pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n, a = t * turns * TAU + (o.phase ?? 0), R = radius(t); pts.push([Math.sin(a) * R * (o.sx ?? 1), lerp(y0, y1, t), Math.cos(a) * R * (o.sz ?? 1)]); }
  return tube(pts, r, { seg: n, rad: o.rad ?? 6, rope: true, ...o });
}
export function merge(...gs) {
  const g = { p: [], id: [], e: [], a: [], b: [], f: [], t: [] };
  for (const q of gs) { const n = g.p.length / 3; for (const k of ['p', 'e', 'a', 'b', 'f']) for (const v of q[k]) g[k].push(v); for (const v of q.id) g.id.push(v + n); for (const v of q.t) g.t.push(v + n); g.box = g.box || q.box; }
  return g;
}
const move = (g, x, y, z) => { for (let i = 0; i < g.p.length; i += 3) { g.p[i] += x; g.p[i + 1] += y; g.p[i + 2] += z; } return g; };
/** Links hanging from the origin along -Y, every other one turned a quarter. */
export function chain(links, len, wire, o = {}) {
  const out = [], w = len * .36, q = len / 2 - w, pitch = len - 2 * wire * .95;
  for (let i = 0; i < links; i++) {
    const pts = []; for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * TAU, s = Math.sin(a), c = Math.cos(a), y = Math.sign(s) * q + s * w; pts.push(i % 2 ? [0, y, c * w] : [c * w, y, 0]); }
    out.push(move(tube(pts, wire, { closed: true, seg: 10, rad: 4, edge: .5 }), 0, -len / 2 + wire - i * pitch, 0));
  }
  const g = merge(...out); g.length = pitch * links; return g;
}

const AXIS = { y: [0, 0, 0], '-y': [Math.PI, 0, 0], x: [0, 0, -Math.PI / 2], '-x': [0, 0, Math.PI / 2], z: [Math.PI / 2, 0, 0], '-z': [-Math.PI / 2, 0, 0] };
const FACE = { back: [0, 0, 0], front: [0, Math.PI, 0], right: [0, Math.PI / 2, 0], left: [0, -Math.PI / 2, 0], up: [-Math.PI / 2, 0, 0], down: [Math.PI / 2, 0, 0] };
const E1 = new THREE.Euler(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), P1 = new THREE.Vector3(), S1 = new THREE.Vector3(), MIRROR = new THREE.Matrix4().makeScale(-1, 1, 1);

/* ------------------------------------------------------------------ builder */

/** Collects parts per bone and turns each bone into one mesh. */
export class Builder {
  constructor({ slots, decals = {}, look = {}, seed = 1, fine = .13 }) {
    this.fine = fine;                                                  // parts smaller than this (metres) cast no shadow
    this.rnd = rng(seed); this.tex = sharedTextures(); this.decals = decalAtlas(decals);
    this.material = hullMaterial(slots, this.decals, this.tex, look); this.slot = this.material.userData.index;
    this.uniforms = this.material.userData.uniforms; this.buckets = new Map(); this.meshes = []; this.side = 1;
  }
  /** Following parts go on this Object3D. side = -1 mirrors them in X (model the right side once). */
  on(target, side = 1) {
    this.side = side; this.cur = this.buckets.get(target);
    if (!this.cur) this.buckets.set(target, this.cur = { pos: [], nor: [], uv: [], dat: [], dec: [], idx: [], fine: [] });
    return this;
  }
  /**
   * o: {at, rot [x,y,z], axis: 'x|-x|y|-y|z|-z' (where the part's +Y goes), face: 'back|front|left|right|up|down' (where a plate's
   *     +Z side looks), scale, warp(p), crease, decal: {id, box:[cx,cy,w,h], from:'z|-z|x|-x|y', wrap:[repeat, y0, y1], text}}
   */
  add(slotName, g, o = {}) {
    const slot = this.slot[slotName]; if (slot === undefined) throw new Error(`no slot ${slotName}`);
    const B = this.cur, n = g.p.length / 3, flip = this.side < 0, rx = this.rnd(), ry = this.rnd(), tint = Math.round(this.rnd() * 255);
    const base = o.axis ? AXIS[o.axis] : o.face ? FACE[o.face] : null, M = new THREE.Matrix4();
    Q1.setFromEuler(E1.set(...(o.rot || [0, 0, 0]))); if (base) Q1.multiply(Q2.setFromEuler(E1.set(...base)));
    const s = o.scale ?? 1; M.compose(P1.set(...(o.at || [0, 0, 0])), Q1, Array.isArray(s) ? S1.set(...s) : S1.setScalar(s)); if (flip) M.premultiply(MIRROR);
    const L = g.p.slice(), P = new Float32Array(n * 3), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) { v.set(L[i * 3], L[i * 3 + 1], L[i * 3 + 2]); if (o.warp) { o.warp(v); L[i * 3] = v.x; L[i * 3 + 1] = v.y; L[i * 3 + 2] = v.z; } v.applyMatrix4(M); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; }
    // rivets, louvres and the like do not earn a place in the shadow map
    let size = 0; for (let c = 0; c < 3; c++) { let lo = 1e9, hi = -1e9; for (let i = c; i < P.length; i += 3) { if (P[i] < lo) lo = P[i]; if (P[i] > hi) hi = P[i]; } size = Math.max(size, hi - lo); }
    const idx = (o.fine ?? size < this.fine) ? B.fine : B.idx;
    // face normals, area weighted
    const T = g.t, nt = T.length / 3, fn = new Float32Array(nt * 3), fa = new Float32Array(nt), first = new Int32Array(n).fill(-1), next = new Int32Array(nt * 3).fill(-1);
    for (let k = 0; k < nt; k++) {
      const a = T[k * 3] * 3, b = T[k * 3 + (flip ? 2 : 1)] * 3, c = T[k * 3 + (flip ? 1 : 2)] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
      const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx, l = Math.hypot(x, y, z); fa[k] = l;
      if (l > 1e-12) { fn[k * 3] = x / l; fn[k * 3 + 1] = y / l; fn[k * 3 + 2] = z / l; }
      for (let j = 0; j < 3; j++) { const w = g.id[T[k * 3 + j]]; next[k * 3 + j] = first[w]; first[w] = k * 3 + j; }
    }
    const cos = Math.cos((o.crease ?? 52) * Math.PI / 180), seen = new Array(n), D = o.decal, dId = D ? this.decals.index[D.id] : -1;
    if (D && dId === undefined) throw new Error(`no decal ${D.id}`);
    const from = D && (D.from || 'z'), dax = D && { x: 0, y: 1, z: 2 }[from.slice(-1)], dsg = D && from[0] === '-' ? -1 : 1;
    for (let k = 0; k < nt; k++) {
      if (fa[k] <= 1e-12) continue;
      const fx = fn[k * 3], fy = fn[k * 3 + 1], fz = fn[k * 3 + 2], ax = Math.abs(fx), ay = Math.abs(fy), az = Math.abs(fz);
      const proj = g.box || o.boxUv ? (ax >= ay && ax >= az ? 0 : ay >= az ? 1 : 2) : g.top && g.top[k] ? 4 : 3;   // 4: lids and domes, mapped from above
      let on = 0;
      if (D) {
        if (D.wrap) on = 1; else {                                     // does this face look the decal's way (in the part's own frame)?
          const a = T[k * 3] * 3, b = T[k * 3 + 1] * 3, c = T[k * 3 + 2] * 3, u = (dax + 1) % 3, w = (dax + 2) % 3;
          on = ((L[b + u] - L[a + u]) * (L[c + w] - L[a + w]) - (L[b + w] - L[a + w]) * (L[c + u] - L[a + u])) * dsg > .25 * Math.abs(fa[k]) ? 1 : 0;
        }
      }
      for (let j = 0; j < 3; j++) {
        const i = T[k * 3 + (flip && j ? 3 - j : j)]; let x = 0, y = 0, z = 0;
        for (let q = first[g.id[i]]; q >= 0; q = next[q]) { const m = q / 3 | 0, w = fa[m]; if (fn[m * 3] * fx + fn[m * 3 + 1] * fy + fn[m * 3 + 2] * fz > cos) { x += fn[m * 3] * w; y += fn[m * 3 + 1] * w; z += fn[m * 3 + 2] * w; } }
        const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
        let hit = -1; const list = seen[i] || (seen[i] = []);
        for (let q = 0; q < list.length; q += 6) if (list[q + 3] === proj && list[q + 4] === on && list[q] * x + list[q + 1] * y + list[q + 2] * z > .9995) { hit = list[q + 5]; break; }
        if (hit < 0) {
          hit = B.pos.length / 3; list.push(x, y, z, proj, on, hit);
          const px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2]; B.pos.push(px, py, pz); B.nor.push(x, y, z);
          if (proj === 0) B.uv.push(pz + rx, py + ry); else if (proj === 1) B.uv.push(px + rx, pz + ry); else if (proj === 2) B.uv.push(px + rx, py + ry); else if (proj === 4) B.uv.push(L[i * 3] + rx, L[i * 3 + 2] + ry);
          else B.uv.push(g.a[i] + rx, g.b[i] + (this.ropeUv ? 0 : ry));
          B.dat.push(slot, Math.round(g.e[i] * (o.edge ?? 1) * 255), 255, tint);
          if (on) {
            let du, dv;
            if (D.wrap) { du = g.f[i] * D.wrap[0]; dv = (L[i * 3 + 1] - D.wrap[1]) / (D.wrap[2] - D.wrap[1]); } else {
              const [cx, cy, w, h] = D.box, X = dax === 2 ? L[i * 3] * dsg : dax === 0 ? -L[i * 3 + 2] * dsg : L[i * 3], Y = dax === 1 ? -L[i * 3 + 2] : L[i * 3 + 1];
              du = (X - cx) / w + .5; dv = (Y - cy) / h + .5; if (o.axis === '-z') { du = 1 - du; dv = 1 - dv; }   // that turn leaves the part upside down
            }
            B.dec.push(flip && D.text !== false ? 1 - du : du, dv, dId);
          } else B.dec.push(0, 0, -1);
        }
        idx.push(hit);
      }
    }
    return this;
  }
  rope(slot, g, o) { this.ropeUv = true; this.add(slot, g, o); this.ropeUv = false; return this; }
  /** Hex bolts or round rivets. list of [x, y, z]; axis = where the heads point. */
  bolts(slot, list, r = .011, o = {}) {
    const hex = o.round ? lathe([[r, 0, .2], [r * .76, r * .56, .5], [0, r * .8, .5]], { seg: 6 }) : lathe([[r, 0, .3], [r * .88, r * .85, .8], [0, r * .95, .3]], { seg: 6 });
    for (const at of list) this.add(slot, hex, { ...o, at, crease: o.round ? 80 : 40, fine: true });
    return this;
  }
  /** n bolts on a circle of radius R around `at`, heads along axis. */
  boltRing(slot, at, axis, R, n, r = .011, o = {}) {
    Q1.setFromEuler(E1.set(...AXIS[axis])); if (o.rot) Q1.premultiply(Q2.setFromEuler(E1.set(...o.rot)));
    const q = Q1.clone(), list = []; for (let i = 0; i < n; i++) { const a = (o.a0 ?? 0) + (o.span ?? TAU) * i / (o.span ? n - 1 : n), p = new THREE.Vector3(Math.sin(a) * R, o.y ?? 0, Math.cos(a) * R).applyQuaternion(q); list.push([p.x + at[0], p.y + at[1], p.z + at[2]]); }
    return this.bolts(slot, list, r, { ...o, axis });
  }

  /** Two cheek plates holding a joint: rounded end of radius r around the pivot at y, arms reaching up to y1. */
  clevis(slot, x, y, y1, r, half, d = .024) {
    const o = plate([...Array.from({ length: 9 }, (_, i) => { const a = Math.PI + i * Math.PI / 8; return [r * Math.cos(a), y + r * Math.sin(a)]; }), [half, y1], [-half, y1]], d, { b: .005 });
    for (const s of [x, -x]) this.add(slot, o, { at: [s, 0, 0], face: 'right' });
    return this;
  }
  /** The two halves of a Ram, sized from its travel. fat scales the thickness. */
  ram(ram, body, rod, cap, fat = 1) {
    const L = ram.cylLen, R = ram.rodLen, f = fat;
    this.on(ram.cyl).add(body, lathe([[0, .014], [.017 * f, .014], [.022 * f, 0], [.022 * f, -L + .02], [.026 * f, -L + .018], [.026 * f, -L], [.012, -L]], { b: .003, seg: 12 })).add(cap, cyl(.02 * f, .05 * f, { seg: 10 }), { axis: 'x' });
    this.on(ram.rod).add(rod, lathe([[0, 0], [.0125 * f, 0], [.0125 * f, R], [0, R]], { b: .002, seg: 10 })).add(body, cyl(.021 * f, .042 * f, { seg: 10 }), { axis: 'x' });
    return this;
  }

  // Cheap baked occlusion: mark which small cells the bone's own surfaces pass through, then count hits around every vertex.
  occlude(B) {
    const P = B.pos, n = P.length / 3, I = B.idx, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; if (!n) return;
    for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < lo[k]) lo[k] = P[i]; if (P[i] > hi[k]) hi[k] = P[i]; }
    const h = .02, D = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / h) + 1), G = new Uint8Array(D[0] * D[1] * D[2]);
    const cell = (x, y, z) => { const a = (x - lo[0]) / h | 0, b = (y - lo[1]) / h | 0, c = (z - lo[2]) / h | 0; return x < lo[0] || y < lo[1] || z < lo[2] || a >= D[0] || b >= D[1] || c >= D[2] ? -1 : (c * D[1] + b) * D[0] + a; };
    for (let k = 0; k < I.length; k += 3) {
      const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3, lb = Math.hypot(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]), lc = Math.hypot(P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]), m = Math.max(1, Math.ceil(Math.max(lb, lc, Math.hypot(P[c] - P[b], P[c + 1] - P[b + 1], P[c + 2] - P[b + 2])) / (h * .8)));
      for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) { const u = i / m, w = j / m, q = cell(P[a] + (P[b] - P[a]) * u + (P[c] - P[a]) * w, P[a + 1] + (P[b + 1] - P[a + 1]) * u + (P[c + 1] - P[a + 1]) * w, P[a + 2] + (P[b + 2] - P[a + 2]) * u + (P[c + 2] - P[a + 2]) * w); if (q >= 0) G[q] = 1; }
    }
    for (let i = 0; i < n; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], nx = B.nor[i * 3], ny = B.nor[i * 3 + 1], nz = B.nor[i * 3 + 2];
      let tx = Math.abs(ny) < .9 ? nz : 0, ty = Math.abs(ny) < .9 ? 0 : -nz, tz = Math.abs(ny) < .9 ? -nx : ny; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx; let occ = 0;
      for (let d = 0; d < 7; d++) {
        const a = d * TAU / 6, s = d < 6 ? .70 : 0, c = d < 6 ? .714 : 1, dx = nx * c + (tx * Math.cos(a) + bx * Math.sin(a)) * s, dy = ny * c + (ty * Math.cos(a) + by * Math.sin(a)) * s, dz = nz * c + (tz * Math.cos(a) + bz * Math.sin(a)) * s;
        for (let q = 0; q < 3; q++) { const e = q ? q > 1 ? .15 : .095 : .058, g = cell(x + dx * e, y + dy * e, z + dz * e); if (g >= 0 && G[g]) { occ += q ? q > 1 ? .45 : .75 : 1; break; } }
      }
      B.dat[i * 4 + 2] = Math.round(255 * (1 - .9 * occ / 7));
    }
  }
  /** Make the meshes. Returns them. */
  flush() {
    for (const [target, B] of this.buckets) {
      const bulk = B.idx.length; for (const i of B.fine) B.idx.push(i);
      if (!B.idx.length) continue; this.occlude(B);
      const g = new THREE.BufferGeometry(), f = (k, s) => g.setAttribute(k[0], new THREE.BufferAttribute(new Float32Array(B[k[1]]), s));
      f(['position', 'pos'], 3); f(['normal', 'nor'], 3); f(['uv', 'uv'], 2); f(['aDec', 'dec'], 3);
      g.setAttribute('aDat', new THREE.BufferAttribute(new Uint8Array(B.dat), 4, true)); g.setIndex(B.pos.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(B.idx), 1) : new THREE.BufferAttribute(new Uint16Array(B.idx), 1));
      const m = new THREE.Mesh(g, this.material); m.name = `hull-${target.name || 'part'}`; m.receiveShadow = true; m.castShadow = bulk > 0; addCoarse(m, coarseIndex(B.pos, B.idx.slice(0, bulk), .03)); target.add(m); this.meshes.push(m);
    }
    this.buckets.clear(); return this.meshes;
  }
  dispose() { for (const m of this.meshes) { m.removeFromParent(); m.geometry.dispose(); } this.material.dispose(); this.decals.texture.dispose(); releaseShared(); }
}

/* ------------------------------------------------------------------ moving parts */

const DOWN = new THREE.Vector3(0, -1, 0), UP = new THREE.Vector3(0, 1, 0), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();

/** A hydraulic ram across a joint. Lives on the parent bone, follows the child bone exactly, no world matrices needed. */
export class Ram {
  constructor(parent, child, a, b, joint) {
    this.child = child; this.a = new THREE.Vector3(...a); this.b = new THREE.Vector3(...b); this.p = new THREE.Vector3();
    this.cyl = new THREE.Object3D(); this.rod = new THREE.Object3D(); this.cyl.name = 'ram-cylinder'; this.rod.name = 'ram-rod'; parent.add(this.cyl, this.rod); this.cyl.position.copy(this.a);
    let lo = 1e9, hi = 0;                                               // travel over the joint's range decides the lengths
    for (let i = 0; i <= 15; i++) { q1.setFromAxisAngle(v1.set(1, 0, 0), joint.sign * i / 15 * joint.max); const d = v2.copy(this.b).applyQuaternion(q1).add(joint.at).distanceTo(this.a); lo = Math.min(lo, d); hi = Math.max(hi, d); }
    this.min = lo; this.max = hi; this.cylLen = lo * .86; this.rodLen = Math.min(lo * .94, hi - this.cylLen * .7);
  }
  update() {
    this.p.copy(this.b).applyQuaternion(this.child.quaternion).add(this.child.position);
    v1.subVectors(this.p, this.a).normalize(); this.cyl.quaternion.setFromUnitVectors(DOWN, v1); this.rod.quaternion.setFromUnitVectors(UP, v1.negate()); this.rod.position.copy(this.p);
  }
}

/** Something hanging from a pivot: Verlet tip under gravity, kept off the body by a half-space in the parent's frame. */
export class Dangle {
  constructor(parent, at, len, { damp = 2.2, out = null, min = 0, inertia = 1 } = {}) {
    this.pivot = new THREE.Object3D(); this.pivot.name = 'dangle'; this.pivot.position.set(...at); parent.add(this.pivot);
    this.parent = parent; this.len = len; this.damp = damp; this.out = out && new THREE.Vector3(...out).normalize(); this.min = min; this.inertia = inertia;
    this.tip = new THREE.Vector3(); this.prev = new THREE.Vector3(); this.anchor = new THREE.Vector3(); this.live = false;
  }
  update(dt) {
    const a = v1.copy(this.pivot.position).applyMatrix4(this.parent.matrixWorld);
    if (!this.live || a.distanceToSquared(this.anchor) > 1) { this.tip.copy(a).addScaledVector(UP, -this.len); this.prev.copy(this.tip); this.live = true; }
    this.anchor.copy(a);
    if (dt > 0) {
      v2.subVectors(this.tip, this.prev).multiplyScalar(Math.exp(-this.damp * dt)); this.prev.copy(this.tip);
      this.tip.add(v2); this.tip.y -= 9.8 * dt * dt;
    }
    v3.subVectors(this.tip, a).normalize(); this.parent.getWorldQuaternion(q1); q2.copy(q1).invert(); v3.applyQuaternion(q2);  // direction in the parent's frame
    if (this.out) { const d = v3.dot(this.out); if (d < this.min) v3.addScaledVector(this.out, this.min - d).normalize(); }
    this.pivot.quaternion.setFromUnitVectors(DOWN, v3);
    this.tip.copy(v3).applyQuaternion(q1).multiplyScalar(this.len).add(a);
  }
}

/** Springs one number toward a target. */
export class Spring {
  constructor(k = 120, c = 10) { this.k = k; this.c = c; this.x = 0; this.v = 0; }
  update(dt, to) { this.v += ((to - this.x) * this.k - this.v * this.c) * dt; this.x += this.v * dt; return this.x; }
}

/** The object build() returns: smooth damage, glow channels, moving parts. tick(dt, state, machine) is the robot's own behaviour. */
export class Machine {
  constructor(builder, { rams = [], dangles = [], loose = [], tick }) {
    this.b = builder; this.u = builder.uniforms; this.rams = rams; this.dangles = dangles; this.loose = loose; this.tick = tick;
    this.target = 0; this.damage = 0; this.time = 0; this.fault = 1; this.nextFault = 0; this.sting = 0; this.lamp = 1;
    this.calm = hasDom && !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;   // no hard flicker
    this.rnd = rng(99); this.extra = [];
    this.idle = { effort: 0, hurt: 0, powered: 1, t: 0 };
    this.update(0, this.idle);
  }
  get glow() { return this.u.uGlow.value; }
  setDamage(level) { this.target = clamp(level, 0, 1); }
  /** Tint and strength of the readability rim light, wetness 0..1. Extras for the stage. */
  setRim(color, k = 1) { this.u.uRim.value.set(color).multiplyScalar(k); }
  setWet(k) { this.u.uWet.value = k; }
  update(dt, state = this.idle) {
    this.time += dt; this.damage += (this.target - this.damage) * (1 - Math.exp(-5 * dt)); this.u.uDamage.value = this.damage;
    // the rig folds lasting damage into hurt; only what is above it is a fresh blow
    const p = state.powered ?? 1, h = this.sting = clamp(((state.hurt ?? 0) - this.damage) / Math.max(.2, 1 - this.damage), 0, 1), worry = Math.max(h * .9, this.damage > .45 ? (this.damage - .45) * 1.1 : 0);
    if (this.time > this.nextFault) { this.fault = this.rnd() < worry * .75 ? (this.calm ? .8 : .12 + this.rnd() * .5) : 1; this.nextFault = this.time + .03 + this.rnd() * (this.fault < 1 ? .09 : .35); }   // failing lamp
    this.lamp = p * (p < .98 ? .7 + .3 * Math.sin(this.time * 31) * Math.sin(this.time * 17.3) : 1) * this.fault;
    for (const r of this.rams) r.update();
    for (const d of this.dangles) d.update(dt);
    for (const l of this.loose) {                                        // {obj, axis:'x|y|z', angle, from, drop, spring}
      const k = clamp((this.damage - l.from) / Math.max(.05, 1 - l.from), 0, 1), s = l.spring || (l.spring = new Spring(160, 7));
      l.obj.rotation[l.axis] = (l.base || 0) + s.update(dt, l.angle * k + k * h * .3); if (l.drop) l.obj.position.y = l.y0 - l.drop * k;
    }
    this.tick && this.tick(dt, state, this);
  }
  dispose() { this.b.dispose(); for (const o of [...this.rams.flatMap((r) => [r.cyl, r.rod]), ...this.dangles.map((d) => d.pivot), ...this.loose.map((l) => l.obj), ...this.extra]) o.removeFromParent(); }
}
