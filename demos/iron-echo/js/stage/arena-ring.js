// The barge deck: painted wet steel, puddles, cast iron bollards and mooring rope.
import * as THREE from '../../vendor/three/three.bundle.min.js';
import { rng, canvasTexture, stencil, stencilWidth, weather, normalTile, Builder, place, weatheredMaterial, addCoarse, coarseIndex, GLSL } from './arena-kit.js';

export const DECK = 5.6, POST = 3.5, ROPES = [.55, 1.0, 1.45];                       // half sizes in metres, rope heights
const PORT = '#cc3f22', STARBOARD = '#27a873';

function drawDeck(g, N) {
  const R = rng(5), k = N / (DECK * 2), X = m => (m + DECK) * k, cream = '#cfc4a4', amber = '#d08a2c';
  g.fillStyle = '#4c5254'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) {                         // plates, each from a different sheet
    const v = 66 + R() * 22; g.fillStyle = `rgb(${v},${v + 5 + R() * 5},${v + 6 + R() * 5})`; g.fillRect((j + (i % 2) * .5 - .5) * N / 4, i * N / 8, N / 4, N / 8); g.fillRect((j + (i % 2) * .5 + 3.5) * N / 4, i * N / 8, N / 4, N / 8);
  }
  g.fillStyle = '#5b2a20'; g.beginPath(); g.rect(0, 0, N, N); g.rect(X(-3.86), X(-3.86), 7.72 * k, 7.72 * k); g.fill('evenodd');   // oxide red walkway
  weather(g, 0, 0, N, N, R, { spots: 900, streaks: 0, a: .22 });
  g.strokeStyle = 'rgba(12,14,15,.75)'; g.lineWidth = 5;
  for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(0, i * N / 8); g.lineTo(N, i * N / 8); g.stroke(); for (let j = 0; j < 5; j++) { const x = (j + (i % 2) * .5 - .5) * N / 4; g.beginPath(); g.moveTo(x, i * N / 8); g.lineTo(x, (i + 1) * N / 8); g.stroke(); } }

  // ring lines
  g.strokeStyle = cream; g.lineWidth = .10 * k; g.strokeRect(X(-3.12), X(-3.12), 6.24 * k, 6.24 * k);
  g.strokeStyle = amber; g.lineWidth = .035 * k; g.strokeRect(X(-2.96), X(-2.96), 5.92 * k, 5.92 * k);
  const corner = (sx, sz, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(X(sx * 2.90), X(sz * 2.90)); g.lineTo(X(sx * 1.75), X(sz * 2.90)); g.lineTo(X(sx * 2.90), X(sz * 1.75)); g.fill(); };
  corner(1, 1, STARBOARD); corner(-1, -1, PORT); corner(-1, 1, 'rgba(207,196,164,.55)'); corner(1, -1, 'rgba(207,196,164,.55)');

  // league mark: a load line crossed with a lamp over two waves
  const c = N / 2, r = 1.18 * k; g.lineWidth = .11 * k; g.strokeStyle = cream; g.beginPath(); g.arc(c, c, r, 0, 7); g.stroke();
  g.fillStyle = cream; g.fillRect(c - 1.78 * k, c - .05 * k, .62 * k, .10 * k); g.fillRect(c + 1.16 * k, c - .05 * k, .62 * k, .10 * k);
  g.save(); g.beginPath(); g.arc(c, c, r - .12 * k, 0, 7); g.clip(); g.fillStyle = amber;
  for (let i = -3; i <= 3; i++) { const a = -Math.PI / 2 + i * .42; g.beginPath(); g.moveTo(c, c + .12 * k); g.arc(c, c + .12 * k, r * 1.4, a - .075, a + .075); g.fill(); }
  g.fillStyle = '#50585a'; g.beginPath(); g.arc(c, c + .12 * k, .30 * k, 0, 7); g.fill(); g.fillStyle = cream; g.beginPath(); g.arc(c, c + .12 * k, .20 * k, 0, 7); g.fill();
  g.fillStyle = '#50585a'; g.fillRect(c - r, c + .28 * k, r * 2, r); g.strokeStyle = cream; g.lineWidth = .085 * k; g.lineJoin = 'miter';
  for (const y of [.46, .74]) { g.beginPath(); for (let i = -6; i <= 6; i++) g.lineTo(c + i * .2 * k, c + (y + (i % 2 ? -.075 : .075)) * k); g.stroke(); }
  g.restore();

  // lettering, readable from the two ends
  for (const [turn, text] of [[0, 'BREAKWATER LEAGUE'], [Math.PI, 'BREAKWATER LEAGUE'], [Math.PI / 2, 'ALL HANDS'], [-Math.PI / 2, 'ALL HANDS']]) {
    g.save(); g.translate(c, c); g.rotate(turn); g.strokeStyle = cream; const h = .27 * k; stencil(g, text, -stencilWidth(text, h) / 2, -2.62 * k, h); g.restore();
  }
  g.strokeStyle = cream; stencil(g, 'KEEP CLEAR OF THE LINES', X(-3.6), X(-4.62), .2 * k); stencil(g, 'KEEP CLEAR OF THE LINES', X(-3.6), X(4.42), .2 * k);

  // years of iron feet: scuffs, scratches, rust coming through the paint
  g.lineCap = 'round';
  for (let i = 0; i < 700; i++) {
    const x = c + (R() + R() + R() - 1.5) * N * .5, y = c + (R() + R() + R() - 1.5) * N * .5, a = R() * 6.28, l = (R() ** 2) * .55 * k + 4;
    g.strokeStyle = R() < .3 ? `rgba(150,160,160,${.10 + R() * .16})` : `rgba(34,36,36,${.14 + R() * .3})`; g.lineWidth = .8 + R() * R() * 7; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5 + R() * 9, y + Math.sin(a) * l * .5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  weather(g, 0, 0, N, N, R, { spots: 1500, streaks: 0, tint: '58,38,28', a: .5 }); weather(g, 0, 0, N, N, R, { spots: 700, streaks: 0, tint: '24,27,28', a: .5 });
}

/** Tread plate: raised lozenges in two directions. */
const tread = (x, y) => {
  let h = 0; const lens = (cx, cy, a) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const dx = x - cx - i, dy = y - cy - j, u = (dx * Math.cos(a) + dy * Math.sin(a)) / .205, v = (dy * Math.cos(a) - dx * Math.sin(a)) / .062; h = Math.max(h, THREE.MathUtils.smoothstep(1 - u * u - v * v, 0, .55)); } };
  lens(.25, .25, .785); lens(.75, .75, .785); lens(.75, .25, -.785); lens(.25, .75, -.785); return h;
};

export function deckMaterial(U, V) {
  const map = canvasTexture(2048, 2048, drawDeck), plate = normalTile(256, tread, 5);
  const m = new THREE.MeshStandardMaterial({ map, roughness: .5, metalness: .4 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { noise: U.noise, time: U.time, impact: U.impact, plate: { value: plate } }, V);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    const env = THREE.ShaderChunk.envmap_physical_pars_fragment.replace('vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );',
      'vec4 envMapColor = textureLod( envMap, envMapRotation * normalize( reflectVec + vW * .085 ), roughnessToMip( roughness ) );');       // reflections slide with the viewer
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; uniform sampler2D noise, plate, mirror; uniform float time, mirrorOn, rainy; uniform vec4 impact; uniform vec4 feet[2]; uniform mat4 mirrorMat;
      float pud, treadH; vec2 slope; ${GLSL.hash}
      vec2 drop(vec2 p, float t){ vec2 c = floor(p), f = fract(p); t += h2(c) * 9.; float k = floor(t), a = fract(t);
        vec2 d = f - (.3 + .4 * vec2(h2(c + k * 1.7), h2(c + k * 2.3 + 9.))); float l = max(length(d), 1e-3), x = l - a * .34;
        return d / l * sin(x * 60.) * exp(-x * x * 260.) * (1. - a) * (1. - a); }`)
      .replace('#include <envmap_physical_pars_fragment>', env)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float n0 = texture2D(noise, vW.xz * .062 + vec2(.31, .07)).r, n1 = texture2D(noise, vW.xz * .27).g, far = smoothstep(3., 12., length(vViewPosition));
        float inside = 1. - smoothstep(3.7, 4., max(abs(vW.x), abs(vW.z)));
        pud = smoothstep(.49, .575, n0 * .78 + n1 * .22 + .03 * smoothstep(2.4, 4.4, length(vW.xz)));
        vec4 tr = texture2D(plate, vW.xz * 3.1); treadH = tr.b;
        float lift = mix(1., .42, inside);                                               // fifty seasons have worn the ring smoother than the walkway
        slope = (tr.rg - .502) * 1.7 * lift * (1. - pud * .94);
        slope += (texture2D(noise, vW.xz * .9).ba - .5) * .05;
        if (far < 1. && rainy > 0.) slope += (drop(vW.xz * 2.6, time * 1.5) + drop(vW.zx * 3.7 + 7.3, time * 1.9)) * (.03 + .13 * pud) * (1. - far) * (1. - far) * rainy;
        vec2 away = vW.xz - impact.xy; float ad = length(away), ax = ad - impact.z * 3.6; slope += away / max(ad, .05) * sin(ax * 22.) * exp(-ax * ax * 5. - impact.z * 2.6) * impact.w * (.05 + .30 * pud);
        diffuseColor.rgb *= mix(vec3(1.), vec3(.46,.50,.52), pud) * (.70 + .28 * n1) * (1. - .16 * treadH * inside);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.15,.72,.5), smoothstep(.5, .64, n1) * .5 * (1. - pud));
        for (int i = 0; i < 2; i++) { vec2 fd = (vW.xz - feet[i].xy) / max(feet[i].z, .01); diffuseColor.rgb *= 1. - feet[i].w * .55 * exp(-dot(fd, fd) * 2.2); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(clamp(roughness * (.45 + n1 * 1.1) - treadH * .10, .16, 1.), .055, pud);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * (1. - pud);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(vec3(slope.x, 1., slope.y)), 0.)).xyz);')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{ vec3 is = reflectedLight.indirectSpecular; reflectedLight.indirectSpecular = is * mix(1., 2.8 / (1. + 5. * max(is.r, is.b)), pud); }   // dark water shows more, glare is held back')
      .replace('#include <opaque_fragment>', `
        vec3 vd = normalize(cameraPosition - vW); float fr = pow(1. - max(vd.y, 0.), 4.);
        if (mirrorOn > 0.) { vec4 mp = mirrorMat * vec4(vW, 1.); vec2 mu = mp.xy / mp.w + slope * mix(.09, .17, pud);
          vec4 mc = textureLod(mirror, clamp(mu, .002, .998), mix(3.2, .4, pud)); float mf = mirrorOn * mix(.16 + .40 * fr, .42 + .55 * fr, pud);
          outgoingLight = outgoingLight * (1. - mc.a * mf * .8) + mc.rgb * mf; }
        #include <opaque_fragment>`);
  };
  return m;
}

/** Mirror image of whatever sits on layer 1 (the robots), seen in the wet deck. A third of the resolution, every other frame. */
class Mirror {
  constructor(V) {
    this.V = V; this.rt = new THREE.WebGLRenderTarget(480, 270, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.cam = new THREE.PerspectiveCamera(); this.cam.layers.set(1); this.cam.userData.coarse = true; this.tick = 0; this.list = []; this.enabled = false; V.mirror.value = this.rt.texture;
    this.at = new THREE.Vector3(); this.look = new THREE.Vector3(); this.up = new THREE.Vector3(); this.clear = new THREE.Color();
  }
  watch(objects) { this.list = objects; for (const o of objects) o.traverse(n => n.layers.enable(1)); }
  render(r, scene, camera) {
    this.V.mirrorOn.value = this.enabled && this.list.length ? 1 : 0;
    if (!this.V.mirrorOn.value || this.tick++ & 1) return;
    const { cam, at, look, up } = this, e = camera.matrixWorld.elements; camera.updateMatrixWorld();
    at.setFromMatrixPosition(camera.matrixWorld); look.set(-e[8], -e[9], -e[10]).add(at); up.set(e[4], e[5], e[6]);
    cam.position.set(at.x, -at.y, at.z); cam.up.set(up.x, -up.y, up.z); cam.lookAt(look.x, -look.y, look.z); cam.updateMatrixWorld();
    cam.projectionMatrix.copy(camera.projectionMatrix); cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    this.V.mirrorMat.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    for (const o of scene.children) if (o.isLight) o.layers.enable(1);                  // same lights, so the same shader programs
    const auto = r.shadowMap.autoUpdate, alpha = r.getClearAlpha(), ac = r.autoClear; r.getClearColor(this.clear);
    r.shadowMap.autoUpdate = false; r.autoClear = true; r.setClearColor(0, 0); r.setRenderTarget(this.rt); r.render(scene, cam);
    r.setRenderTarget(null); r.setClearColor(this.clear, alpha); r.shadowMap.autoUpdate = auto; r.autoClear = ac;
  }
}

const ropeTexture = () => canvasTexture(256, 256, (g, w) => {
  g.fillStyle = '#2b231a'; g.fillRect(0, 0, w, w); const F = 26, st = w / 3;                 // three strands, each a bundle of yarns, drawn wrapped so the tile repeats
  for (let i = -3; i < 6; i++) { const R = rng(9); for (let f = 0; f < F; f++) { const o = i * st + f * st / F, v = Math.sqrt(Math.max(0, 1 - ((f - F / 2) / (F / 2)) ** 2)), k = v * (.72 + R() * .42); g.strokeStyle = `rgb(${52 + 160 * k},${43 + 130 * k},${31 + 86 * k})`; g.lineWidth = st / F * 1.25; g.beginPath(); g.moveTo(o - st * .05, -w * .05); g.lineTo(o + st * 1.05, w * 1.05); g.stroke(); } }
}, { repeat: true });

class Sag extends THREE.Curve {
  constructor(a, b, sag) { super(); this.a = a; this.b = b; this.sag = sag; }
  getPoint(t, o = new THREE.Vector3()) { o.lerpVectors(this.a, this.b, t); o.y -= this.sag * 4 * t * (1 - t); return o; }
}
class Coil extends THREE.Curve {
  constructor(x, y, z, r, turns, phase) { super(); Object.assign(this, { x, y, z, r, turns, phase }); }
  getPoint(t, o = new THREE.Vector3()) { const a = this.phase + t * this.turns * 6.2832; return o.set(this.x + Math.cos(a) * this.r, this.y + (t - .5) * .098 * this.turns, this.z + Math.sin(a) * this.r); }
}

function ropes(U) {
  const parts = [], low = [], corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]], tube = (curve, seg, radial, repeat, sway) => {
    const g = new THREE.TubeGeometry(curve, seg, .05, radial, false), uv = g.attributes.uv, s = new Float32Array(uv.count);
    for (let i = 0; i < uv.count; i++) { const t = uv.getX(i); s[i] = sway * 4 * t * (1 - t); uv.setXY(i, uv.getY(i) * 1, t * repeat); }
    g.setAttribute('sway', new THREE.BufferAttribute(s, 1));
    const W = radial + 1, off = parts.reduce((n, p) => n + p.attributes.position.count, 0), hop = sway ? 1 : 2;           // half the sides are plenty for a soft shadow
    for (let j = 0; j < seg; j += hop) for (let i = 0; i < radial; i += 2) { const a = off + j * W + i, c = a + W * hop; low.push(a, c, a + 2, c, c + 2, a + 2); }
    parts.push(g);
  };
  corner.forEach(([x, z], i) => {
    const [x2, z2] = corner[(i + 1) % 4], along = new THREE.Vector3(x2 - x, 0, z2 - z).normalize(), out = new THREE.Vector3(along.z, 0, -along.x);
    ROPES.forEach((h, k) => {
      const a = new THREE.Vector3(x * POST, h, z * POST).addScaledVector(along, .02).addScaledVector(out, .20), b = new THREE.Vector3(x2 * POST, h - .02, z2 * POST).addScaledVector(along, -.02).addScaledVector(out, .20);
      tube(new Sag(a, b, .13 + .04 * ((i + k) % 3)), 26, 8, 34, i % 2 ? 1 : -1);
      tube(new Coil(x * POST, h, z * POST, .222, 2.6, i * 1.57 + k), 42, 6, 18, 0);
    });
  });
  const geo = THREE.BufferGeometryUtils.mergeGeometries(parts), map = ropeTexture();
  const mat = new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 1.6, roughness: .72, metalness: 0, color: 0xcbb894, transparent: true });
  mat.onBeforeCompile = s => {
    s.uniforms.time = U.time; s.uniforms.impact = U.impact;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float sway; uniform float time; uniform vec4 impact;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float sw = sin(time * 1.7 + position.y * 5. + sway * 2.) * .018 + sin(time * 34. - position.y * 9.) * impact.w * exp(-impact.z * 3.2) * .055;
        transformed += vec3(abs(position.x) > abs(position.z) ? sway : 0., abs(sway) * .5, abs(position.x) > abs(position.z) ? 0. : sway) * sw;`);
    s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        diffuseColor.a = smoothstep(1.3, 2.6, length(vViewPosition)); if (diffuseColor.a < .02) discard;`);   // a rope right in front of the lens melts away
  };
  const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = -1; return addCoarse(m, low);   // before every other see-through thing
}

export function buildRing(U, glows) {
  const V = { mirror: { value: null }, mirrorOn: { value: 0 }, mirrorMat: { value: new THREE.Matrix4() }, rainy: { value: 1 }, feet: { value: [new THREE.Vector4(0, 0, 1, 0), new THREE.Vector4(0, 0, 1, 0)] } };
  const group = new THREE.Group(), b = new Builder(), D = DECK, R = rng(31);
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(D * 2, D * 2, 1, 1).rotateX(-Math.PI / 2), deckMaterial(U, V)); deck.receiveShadow = true; group.add(deck);

  // kerb with warning stripes, cleats
  const n = 23, w = (D * 2 + .2) / n;
  for (let s = 0; s < 4; s++) { b.base.makeRotationY(s * Math.PI / 2); for (let i = 0; i < n; i++) b.box(w, .17, .2, (i + .5 - n / 2) * w, .085, D, { color: i & 1 ? 0xc99322 : 0x141516, skip: [0, 1, 3] }); }
  for (let s = 0; s < 4; s++) {
    b.base.makeRotationY(s * Math.PI / 2);
    for (const x of [-2.4, 2.4]) { b.box(.16, .16, .16, x, .24, D - .42, { color: 0x22282a }); b.box(.62, .09, .13, x, .34, D - .42, { color: 0x22282a }); }
  }
  b.base.identity();

  // bollards: heavy foot, waist worn bright by rope, mushroom top with a signal lamp in the corner colour
  const prof = (pts, seg = 26) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
  const body = prof([[.42, 0], [.42, .05], [.38, .08], [.27, .13], [.215, .24], [.19, .42], [.178, .9], [.185, 1.5], [.21, 1.60], [.30, 1.655]]), band = prof([[.19, 1.21], [.196, 1.215], [.196, 1.27], [.19, 1.275]]), cap = prof([[.30, 1.655], [.335, 1.69], [.335, 1.735], [.29, 1.79], [.13, 1.835], [.10, 1.84]]), lamp = prof([[.10, 1.84], [.105, 1.90], [.085, 1.965], [.045, 1.995], [0, 2.0]], 14), bolt = new THREE.CylinderGeometry(.032, .032, .05, 6);
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const col = x === 1 && z === 1 ? 0x1f8f62 : x === -1 && z === -1 ? 0xb5321f : 0xb9ad8c, glowCol = x === 1 && z === 1 ? [.12, 1, .45] : x === -1 && z === -1 ? [1, .16, .07] : [1, .72, .36], at = place(x * POST, 0, z * POST);
    b.add(body, at, { color: 0x343d40, glow: .05 }); b.add(cap, at, { color: col }); b.add(band, at, { color: col }); b.add(lamp, at, { color: new THREE.Color(...glowCol), glow: 5 });
    for (let i = 0; i < 6; i++) b.add(bolt, place(x * POST + Math.cos(i * 1.047) * .345, .075, z * POST + Math.sin(i * 1.047) * .345), { color: 0x3a4142 });
    glows.add(x * POST, 1.93, z * POST, glowCol, 1.1, .75, i4(x, z));
  }
  // hull and tyres: over the side, so they come after the parts that cast a shadow on the deck
  const casters = b.i.length, tyre = new THREE.TorusGeometry(.42, .15, 7, 14);
  b.box(D * 2, 2.6, D * 2, 0, -1.301, 0, { color: 0x4a1f17, skip: [2, 3] }); b.box(D * 2 + .06, .5, D * 2 + .06, 0, -.33, 0, { color: 0x1d2527, skip: [2, 3] });
  for (let s = 0; s < 4; s++) { b.base.makeRotationY(s * Math.PI / 2); for (let i = 0; i < 5; i++) b.add(tyre, place((i - 2) * 2.3 + R() * .3, -.72 - R() * .12, D + .16, 0, 0, R() * 3), { color: 0x0c0d0e }); }
  const iron = new THREE.Mesh(b.build(), weatheredMaterial(U, { roughness: .5, metalness: .45, wear: .8 })); iron.castShadow = iron.receiveShadow = true; group.add(iron); addCoarse(iron, coarseIndex(b.p, b.i.slice(0, casters), .03));
  const rope = ropes(U); group.add(rope);
  return { group, V, mirror: new Mirror(V), deck, rope };
}
const i4 = (x, z) => (x > 0 ? 1 : 0) + (z > 0 ? 2 : 0);
