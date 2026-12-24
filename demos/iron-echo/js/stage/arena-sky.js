// Weather and distance: storm sky, black sea, breakwater and lighthouse, harbour lights, rain, mist, light shafts.
import * as THREE from '../../vendor/three/three.bundle.min.js';
import { rng, instanced, additive, Builder, place, GLSL } from './arena-kit.js';

export const LIGHTHOUSE = new THREE.Vector3(-3, 21, -128);
const quad = new THREE.PlaneGeometry(1, 1);

/** Every small light in the arena in one draw: a hot core, a halo, never thinner than a pixel or two. */
export class Glows {
  constructor() { this.pos = []; this.col = []; this.fx = []; }
  add(x, y, z, rgb, power, size, phase = 0, blink = 0) { this.pos.push(x, y, z, size); this.col.push(rgb[0] * power, rgb[1] * power, rgb[2] * power); this.fx.push(phase, blink); }
  build(U) {
    return this.mesh = instanced(quad, { iPos: [this.pos, 4], iCol: [this.col, 3], iFx: [this.fx, 2] }, this.fx.length / 2, additive({ time: U.time, px: U.px, fogK: U.fogK, fog: U.fog }, `
      attribute vec4 iPos; attribute vec3 iCol; attribute vec2 iFx; uniform float time, px; varying vec2 vP; varying vec3 vC; ${GLSL.fog}
      void main(){ vec4 v = viewMatrix * modelMatrix * vec4(iPos.xyz, 1.); float d = max(-v.z, .1), least = d * px * 5., size = max(iPos.w, least);
        float tw = iFx.y > .5 ? step(.82, fract(time * .55 + iFx.x)) * 1.2 : 1. - .16 * step(iPos.w, 1.5) * (.5 + .5 * sin(time * (3. + iFx.x * 9.) + iFx.x * 50.));
        vC = iCol * tw * (1. - .55 * fogAt(d * .55)) * smoothstep(.4, 2.4, d); vP = position.xy * 2.; v.xy += position.xy * size; v.z += min(iPos.w * .12, .5); gl_Position = projectionMatrix * v; }`,
      `varying vec2 vP; varying vec3 vC; void main(){ float r = dot(vP, vP); if (r > 1.) discard; float k = 1. - r; gl_FragColor = vec4(vC * (1.9 * exp(-r * 60.) + .42 * exp(-r * 8.) * k + .06 * k * k), 1.); }`), 5);
  }
}

function sky(U) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: { time: U.time, noise: U.noise, flash: U.flash, flashDir: U.flashDir, bolt: U.bolt, sweep: U.sweep },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.)).xyww; }',
    fragmentShader: `varying vec3 vD; uniform sampler2D noise; uniform float time; uniform vec4 bolt; ${GLSL.sky}
      void main(){ vec3 d = normalize(vD), c = skyBase(d);
        vec2 p = d.xz / (max(d.y, 0.) + .16);
        float a = texture2D(noise, p * .055 + time * vec2(.0024, .0011)).r, b = texture2D(noise, p * .17 + a * .12 + time * vec2(.0050, .0018)).r, e = texture2D(noise, p * .46 - time * .006).g;
        float mass = smoothstep(.34, .70, a * .62 + b * .30 + e * .08), up = smoothstep(-.01, .16, d.y);
        float belly = smoothstep(.30, .62, b * .7 + e * .3);                                      // torn undersides catch the town and the cranes
        c *= mix(1., .45 + 1.25 * belly, up); c += vec3(.030,.034,.030) * belly * mass * up * exp(-d.y * 2.2) + vec3(.060,.030,.010) * belly * up * exp(-d.y * 6.);
        c += vec3(.55,.70,.85) * flash * mass * up * (.07 + 1.5 * pow(max(dot(d, flashDir), 0.), 9.)) * (.15 + 1.3 * belly);
        if (bolt.w > .01 && d.y > 0.) {                                                            // the strike itself, forked, far behind the stands
          float az = atan(d.x, -d.z) - bolt.x, el = d.y, w = (texture2D(noise, vec2(el * .8, bolt.y)).r - .5) * .22 + (texture2D(noise, vec2(el * 2.7, bolt.y + .3)).r - .5) * .045 + (texture2D(noise, vec2(el * 5., bolt.y + .7)).g - .5) * .012;
          float f = .35 * sign(bolt.y - .5) + (texture2D(noise, vec2(el * 2.1 + .4, bolt.y + .6)).r - .5) * .5, fork = smoothstep(.27, .23, el) * smoothstep(.06, .16, el) * .7;
          float line = exp(-abs(az - w) * 480.) * 8. + exp(-abs(az - w) * 38.) * .40 + fork * exp(-abs(az - w - f * (.27 - el) * 1.6) * 620.) * 4.;
          c += vec3(.72,.86,1.) * line * bolt.w * smoothstep(.46, .30, el) * step(abs(az), 1.); }
        gl_FragColor = vec4(c, 1.); }`,
  });
  const o = new THREE.Mesh(new THREE.SphereGeometry(520, 32, 20), m); o.frustumCulled = false; o.renderOrder = 2; return o;     // after the solids, so hidden sky costs nothing
}

function sea(U) {
  const rings = 50, seg = 100, pos = [], idx = [];
  for (let j = 0; j <= rings; j++) { const t = j / rings, r = 4.2 + 3.4 * t * 6 + 440 * t ** 5; for (let i = 0; i < seg; i++) { const a = (i + (j & 1) * .5) / seg * 6.2832; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const o = j & 1, a = j * seg + i, a2 = j * seg + (i + 1) % seg, b = a + seg, b2 = a2 + seg; if (o) idx.push(a, a2, b2, a, b2, b); else idx.push(a, a2, b, a2, b2, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    toneMapped: false, uniforms: { time: U.time, noise: U.noise, flash: U.flash, flashDir: U.flashDir, fog: U.fog, fogK: U.fogK, sweep: U.sweep, lampPos: U.lampPos, lampCol: U.lampCol },
    vertexShader: `uniform float time; varying vec3 vW; varying vec3 vS; varying float vH;
      void wave(vec2 p, vec2 d, float len, float amp, float sp, inout float h, inout vec2 s){ float k = 6.2832 / len, a = dot(p, d) * k + time * sp; float c = sin(a); h += amp * (1. - pow(abs(cos(a * .5)), 1.4)) * 1.4 - amp * .7; s += d * k * amp * c * .75; }
      void main(){ vec3 p = position; float r = length(p.xz), near = smoothstep(4.5, 16., r) * .72 + .28, h = 0.; vec2 s = vec2(0.);
        wave(p.xz, vec2(.32,.947), 23., .50, 1.05, h, s); wave(p.xz, vec2(-.58,.815), 12.7, .24, 1.5, h, s); wave(p.xz, vec2(.90,.436), 7.3, .13, 2.0, h, s); wave(p.xz, vec2(-.2,-.98), 4.1, .055, 2.9, h, s);
        p.y = h * near; vS = vec3(s * near, 0.); vH = h; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vW; varying vec3 vS; varying float vH; uniform sampler2D noise; uniform float time; uniform vec3 sweep, lampPos[4], lampCol[4]; ${GLSL.sky} ${GLSL.fog}
      float hull(vec2 p, vec2 c, vec2 b){ vec2 q = abs(p - c) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
      void main(){ vec3 to = cameraPosition - vW; float dist = length(to); vec3 V = to / dist; float fine = 1. / (1. + dist * .022);
        vec2 n1 = texture2D(noise, vW.xz * .075 + time * vec2(.016,.011)).ba - .5, n2 = texture2D(noise, vW.xz * .21 - time * vec2(.021,-.027)).ba - .5, n3 = texture2D(noise, vW.xz * .63 + time * vec2(.05,.03)).ba - .5;
        vec3 N = normalize(vec3(-vS.xy * .9 - (n1 * .85 + n2 * .7 + n3 * .45 * fine) * (.35 + .65 * fine), 1.)).xzy; if (dot(N, V) < .02) N = normalize(N + V * (.03 - dot(N, V)));
        vec3 R = reflect(-V, N); R.y = abs(R.y); float F = .02 + .98 * pow(1. - max(dot(N, V), 0.), 5.);
        vec3 c = vec3(.0035,.0105,.0125) * (1. + vH * .9) + skyBase(R) * F * 1.25;
        for (int i = 0; i < 4; i++) { vec3 l = lampPos[i] - vW; float d2 = dot(l, l); vec3 H = normalize(l / sqrt(d2) + V); float s = max(dot(N, H), 0.); c += lampCol[i] * (pow(s, 420.) * 9. + pow(s, 60.) * .22) * (150. / (150. + d2)); }   // glitter
        float az = atan(R.x, -R.z), town = step(.45, texture2D(noise, vec2(floor(az * 34.) * .137, .5)).r) * exp(-R.y * 13.); c += vec3(1.,.50,.17) * town * F * .55 * step(20., dist);   // the shore lights drawn out over the swell
        c += vec3(1.,.55,.22) * exp(-abs(R.y - .16) * 13.) * F * .5 * smoothstep(24., 9., length(vW.xz));                                                              // lit containers above
        float side = min(hull(vW.xz, vec2(0.), vec2(5.6)), 60.), f1 = texture2D(noise, vW.xz * .34 + time * .035).g, f2 = texture2D(noise, vW.xz * .12 - time * .012).r;
        float foam = smoothstep(.55, .75, f1 + .32 * smoothstep(1.4, 0., side + sin(time * 1.1 + vW.x) * .2)) * smoothstep(1.7, .2, side) + smoothstep(.62, .80, f1 * .5 + f2 * .5 + vH * .22) * smoothstep(.12, .5, vH) * fine;
        c = mix(c, vec3(.115,.150,.150) * (1. + flash * 4.), clamp(foam, 0., 1.) * .62);
        gl_FragColor = vec4(mix(c, fog * .9, fogAt(dist * .62)), 1.); }`,
  });
  const o = new THREE.Mesh(g, m); o.position.y = -1.95; o.frustumCulled = false; o.renderOrder = 1; return o;
}

/** Breakwater, lighthouse and town skyline: flat dark shapes, only their edges and windows read through the rain. */
function shore(U, glows) {
  const b = new Builder(), R = rng(6), P = LIGHTHOUSE, dark = { color: 0x0b1214 }, y0 = -2;
  for (let i = 0; i < 74; i++) { const x = P.x - 14 + i * 2.6 * (1 + i * .004), s = 2.2 + R() * 2.4; b.box(s, s * .9, s, x, y0 + .7 + R() * .9, P.z + (R() - .5) * 4, dark, R() * 3); }
  b.add(new THREE.LatheGeometry([[3.4, 0], [2.7, 2], [2.1, 17], [2.05, 19.4], [3.0, 19.8], [3.0, 20.4], [1.6, 20.5], [1.6, 24.0], [2.1, 24.2], [1.2, 25.6], [.2, 26.6], [0, 28]].map(p => new THREE.Vector2(...p)), 14), place(P.x, y0, P.z), { color: 0x2a2f2e });
  b.add(new THREE.CylinderGeometry(2.5, 2.62, 3.4, 14, 1, true), place(P.x, y0 + 7, P.z), { color: 0x4a1a14 }); b.add(new THREE.CylinderGeometry(2.22, 2.33, 3.4, 14, 1, true), place(P.x, y0 + 13.4, P.z), { color: 0x4a1a14 });
  for (let i = 0; i < 90; i++) { const a = -2.75 + 5.5 * (i + R()) / 90, r = 250 + R() * 60, x = Math.sin(a) * r, z = -Math.cos(a) * r, h = 4 + R() * R() * 20; b.box(8 + R() * 18, h, 8, x, y0 + h / 2, z, dark, -a); }
  for (const [a, r, h] of [[-.62, 236, 44], [-.52, 240, 36], [.44, 230, 48], [.60, 238, 40], [2.4, 230, 40]]) {                                   // gantry cranes on the far quay
    const V3 = THREE.Vector3, X = Math.sin(a) * r, Z = -Math.cos(a) * r; for (const o of [-7, 7]) b.bar(new V3(X + o, y0, Z), new V3(X + o * .7, y0 + h * .72, Z), .8, dark);
    b.bar(new V3(X - 24, y0 + h * .72, Z), new V3(X + 20, y0 + h * .72, Z), .9, dark); b.bar(new V3(X, y0 + h * .72, Z), new V3(X, y0 + h, Z), .7, dark); b.bar(new V3(X, y0 + h, Z), new V3(X - 24, y0 + h * .74, Z), .35, dark); b.bar(new V3(X, y0 + h, Z), new V3(X + 20, y0 + h * .74, Z), .35, dark);
    glows.add(X, y0 + h + 1, Z, [1, .10, .05], 1.6, 6, R(), 1); glows.add(X - 24, y0 + h * .72, Z, [1, .10, .05], 1.1, 4, R(), 1); for (let i = 0; i < 4; i++) glows.add(X - 18 + i * 10, y0 + h * .70, Z + 1, [1, .74, .40], 1.1, 5, R());
  }
  for (let i = 0; i < 230; i++) { const a = -2.8 + 5.6 * R(), r = 228 + R() * 40, t = R(), c = t < .66 ? [1, .60, .23] : t < .88 ? [.62, .92, 1] : t < .95 ? [1, .18, .10] : [.2, 1, .55]; glows.add(Math.sin(a) * r, y0 + 1.4 + R() * R() * 16, -Math.cos(a) * r, c, .5 + R() * .9, 2.2 + R() * 3.4, R()); }
  for (let i = 0; i < 9; i++) glows.add(P.x + 4 + i * 17, y0 + 5, P.z, i % 3 ? [1, .62, .25] : [.25, 1, .55], .8, 2.4, R());
  const m = new THREE.ShaderMaterial({
    toneMapped: false, uniforms: { fog: U.fog, fogK: U.fogK, flash: U.flash }, vertexShader: 'attribute vec3 color; varying vec3 vC, vN; varying float vD; void main(){ vC = color; vN = normal; vec4 v = modelViewMatrix * vec4(position, 1.); vD = -v.z; gl_Position = projectionMatrix * v; }',
    fragmentShader: `varying vec3 vC, vN; varying float vD; uniform float flash; ${GLSL.fog} void main(){ vec3 c = vC * (.5 + .5 * max(vN.x * .6 + vN.y * .7, 0.)); gl_FragColor = vec4(mix(c, vec3(.020,.030,.032) * (1. + 5. * flash), min(.82, fogAt(vD * .55))), 1.); }`,
  });
  const o = new THREE.Mesh(b.build(), m); o.frustumCulled = false; return o;
}

/** Soft cones. `aBase` / `aAxis` per vertex let one mesh hold several beams. */
const CONE_VS = `attribute vec3 aCol; attribute float aT; varying vec3 vN, vW, vC; varying float vT;
  void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; vC = aCol; vT = aT; gl_Position = projectionMatrix * viewMatrix * w; }`;
function coneGeometry(list) {
  const pos = [], nor = [], col = [], tt = [], idx = [], seg = 26, rows = 5, dir = new THREE.Vector3(), q = new THREE.Quaternion(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (const { from, to, r0, r1, rgb } of list) {
    dir.subVectors(to, from); const len = dir.length(); q.setFromUnitVectors(up, dir.normalize()); const off = pos.length / 3;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) { const t = j / rows, a = i / seg * 6.2832, r = r0 + (r1 - r0) * t; v.set(Math.cos(a) * r, t * len, Math.sin(a) * r).applyQuaternion(q).add(from); pos.push(v.x, v.y, v.z); v.set(Math.cos(a), -(r1 - r0) / len, Math.sin(a)).normalize().applyQuaternion(q); nor.push(v.x, v.y, v.z); col.push(...rgb); tt.push(t); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = off + j * (seg + 1) + i; idx.push(a, a + 1, a + seg + 1, a + 1, a + seg + 2, a + seg + 1); }
  }
  const g = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', pos, 3], ['normal', nor, 3], ['aCol', col, 3], ['aT', tt, 1]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); g.setIndex(idx); return g;
}
function shafts(U, lamps) {
  const g = coneGeometry(lamps.map(l => ({ from: l.pos, to: new THREE.Vector3(l.pos.x * -.05, 0, l.pos.z * -.05), r0: .55, r1: l.r, rgb: l.rgb })));
  const m = additive({ time: U.time, noise: U.noise }, CONE_VS, `varying vec3 vN, vW, vC; varying float vT; uniform sampler2D noise; uniform float time;
    void main(){ vec3 to = cameraPosition - vW; float d = length(to), k = abs(dot(normalize(vN), to / d));
      float haze = .55 + .9 * texture2D(noise, vec2(vW.x + vW.z, vW.y * .55 + time * .35) * .085).r * texture2D(noise, vec2(vW.x - vW.z + time * .25, vW.y) * .05).r * 2.;
      float a = k * k * k * pow(1. - vT, 1.35) * smoothstep(.0, .05, vT) * smoothstep(1.2, 5., d) * haze; gl_FragColor = vec4(vC * a, 1.); }`, { side: THREE.DoubleSide });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 7; return o;
}
function beam(U) {
  const f = new THREE.Vector3(), g = coneGeometry([{ from: f, to: new THREE.Vector3(0, -4, 190), r0: .9, r1: 13, rgb: [.62, .90, 1] }, { from: f, to: new THREE.Vector3(0, -4, -190), r0: .9, r1: 13, rgb: [.62, .90, 1] }]);
  const m = additive({}, CONE_VS, `varying vec3 vN, vW, vC; varying float vT; void main(){ vec3 to = cameraPosition - vW; float d = length(to), k = abs(dot(normalize(vN), to / d));
    gl_FragColor = vec4(vC * .34 * pow(k, 2.4) * pow(1. - vT, 1.8) * smoothstep(4., 30., d), 1.); }`, { side: THREE.DoubleSide });
  const o = new THREE.Mesh(g, m); o.position.copy(LIGHTHOUSE); o.frustumCulled = false; o.renderOrder = 4; return o;
}

const CONES = `uniform vec3 lampPos[4], lampCol[4]; vec3 beams(vec3 p){ vec3 c = vec3(0.); for (int i = 0; i < 3; i++) { vec3 ax = -normalize(lampPos[i]), l = p - lampPos[i]; float d = length(l); c += lampCol[i] * smoothstep(.905, .97, dot(l / d, ax)) * (26. / (14. + d * d)); } return c; }`;
function rain(U, n) {
  const R = rng(19), s = new Float32Array(n * 4).map(() => R());
  return instanced(quad, { iSeed: [s, 4] }, n, additive({ time: U.time, px: U.px, flash: U.flash, lampPos: U.lampPos, lampCol: U.lampCol, wind: U.wind }, `
    attribute vec4 iSeed; uniform float time, px, flash; uniform vec3 wind; varying vec2 vP; varying vec3 vC; ${CONES}
    void main(){ bool wide = iSeed.w > .62; vec3 box = wide ? vec3(34., 15., 34.) : vec3(11., 8., 11.); float sp = 8.5 + iSeed.w * 3.5; vec3 vel = vec3(wind.x, -sp, wind.z), mid = cameraPosition + vec3(0., wide ? 3. : 0., 0.);
      vec3 p = iSeed.xyz * box + vel * time; p = mid + mod(p - mid + box * .5, box) - box * .5;
      vec4 v = viewMatrix * vec4(p, 1.); vec3 dir = normalize((viewMatrix * vec4(vel, 0.)).xyz); float d = max(-v.z, .05), w = max(.0045, d * px * .62); vec2 side = normalize(vec2(-dir.y, dir.x) + 1e-4);
      v.xyz += dir * position.y * (.24 + .20 * iSeed.w) * (wide ? 1.7 : 1.); v.xy += side * position.x * w * 2.; vP = position.xy * 2.;
      float a = smoothstep(.4, 3., d) * step(0., p.y) * min(1., .0045 / (d * px * .62) + .25) * (wide ? 1. : .62); vC = (beams(p) * .62 + vec3(.020,.032,.036) + vec3(.4,.5,.6) * flash * .5) * a; gl_Position = projectionMatrix * v; }`,
    `varying vec2 vP; varying vec3 vC; void main(){ gl_FragColor = vec4(vC * (1. - abs(vP.x)) * (1. - vP.y * vP.y), 1.); }`, { side: THREE.DoubleSide }), 9);
}
function splashes(U, n) {
  const R = rng(23), s = new Float32Array(n * 4).map(() => R());
  return instanced(quad, { iSeed: [s, 4] }, n, additive({ time: U.time, flash: U.flash, lampPos: U.lampPos, lampCol: U.lampCol }, `
    attribute vec4 iSeed; uniform float time, flash; varying vec2 vP; varying float vA, vK; varying vec3 vC; ${GLSL.hash} ${CONES}
    void main(){ float t = time * (3.2 + iSeed.w * 2.) + iSeed.z * 9., k = floor(t); vA = fract(t); vK = step(.62, iSeed.w); vec3 p = vec3((h2(vec2(k, iSeed.x * 91.)) - .5) * 11., .012, (h2(vec2(iSeed.y * 73., k)) - .5) * 11.);
      float s = .05 + .05 * iSeed.y; vP = position.xy * 2.; if (vK < .5) p.xz += position.xy * s * 2.6;                              // a ring on the film of water, or a drop jumping back up
      vec4 v = viewMatrix * vec4(p, 1.); if (vK > .5) { v.x += position.x * .035; v.y += (position.y + .5) * s * 1.9 * sin(vA * 3.14); } vC = (beams(p) * 1.5 + .04 + flash * .3) * smoothstep(.6, 2., -v.z); gl_Position = projectionMatrix * v; }`,
    `varying vec2 vP; varying float vA, vK; varying vec3 vC; void main(){ float r = length(vP), c = vK < .5 ? exp(-pow((r - .15 - vA * .7) * 9., 2.)) * .55 : (1. - abs(vP.x)) * (1. - vP.y * vP.y) * 1.3; gl_FragColor = vec4(vC * c * (1. - vA) * .6, 1.); }`, { side: THREE.DoubleSide }), 8);
}
/** Low cloud lying on the water between ring and stands: it lifts the blacks behind the fighters and keeps them in front. */
function mist(U) {
  const s = [], c = [], R = rng(3); const add = (x, y, z, size, r, g, b, a) => { s.push(x, y, z, size); c.push(r * a, g * a, b * a, R()); };
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + .35, warm = Math.sin(a) > .15 || i === 2; add(Math.sin(a) * 9.4, .55 + R() * .8, -Math.cos(a) * 9.4, 7.5 + R() * 2.5, warm ? .50 : .20, warm ? .31 : .40, warm ? .17 : .44, .105); }
  add(-1, 1.2, -24, 20, .20, .34, .38, .13); add(6, .6, -30, 22, .34, .28, .20, .10); add(-9, 1.0, -34, 24, .16, .30, .34, .12);
  return instanced(quad, { iPos: [s, 4], iCol: [c, 4] }, s.length / 4, additive({ time: U.time, noise: U.noise, flash: U.flash }, `
    attribute vec4 iPos, iCol; uniform float time; varying vec2 vP; varying vec4 vC;
    void main(){ vec4 v = viewMatrix * modelMatrix * vec4(iPos.xyz, 1.); v.xy += position.xy * vec2(iPos.w * 1.5, iPos.w * .52); vP = position.xy * 2.; vC = vec4(iCol.rgb * smoothstep(3., 8., -v.z), iCol.a); gl_Position = projectionMatrix * v; }`,
    `uniform sampler2D noise; uniform float time, flash; varying vec2 vP; varying vec4 vC; void main(){ float r = 1. - dot(vP, vP); if (r <= 0.) discard; vec2 q = vP * vec2(.22,.09) + vec2(vC.a * 7. + time * .012, vC.a * 3.); float n = texture2D(noise, q).r * texture2D(noise, q * 2.3 - time * .009).r; gl_FragColor = vec4(vC.rgb * r * r * smoothstep(.06, .42, n) * (1. + flash * 2.), 1.); }`), 3);
}

export function buildSky(U, glows, lamps) {
  const world = new THREE.Group(), near = new THREE.Group(), s = { sky: sky(U), sea: sea(U), shore: shore(U, glows), beam: beam(U), mist: mist(U), rain: rain(U, 2600), splashes: splashes(U, 260), shafts: shafts(U, lamps) };
  world.add(s.sky, s.sea, s.shore, s.beam, s.mist); near.add(s.rain, s.splashes, s.shafts);
  return { ...s, world, near };
}
