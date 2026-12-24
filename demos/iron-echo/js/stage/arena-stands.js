// Everything moored around the ring: container grandstands, cranes with floodlights, the crowd, bunting.
import * as THREE from '../../vendor/three/three.bundle.min.js';
import { rng, canvasTexture, stencil, stencilWidth, weather, Builder, place, weatheredMaterial, instanced, GLSL } from './arena-kit.js';

const L = 6.06, H = 2.45, W = 2.4;                                                   // one container
const LIVERY = [['#1f5560', '#d9d0b4', 'SKERRY LINE'], ['#8a3a1e', '#e0cfa8', 'EBBTIDE CARGO'], ['#c08a22', '#1b2326', 'TALLOW + REED'], ['#24384f', '#c9d3d2', 'NORTHING'], ['#4d5a3a', '#ddd2ae', 'KELPHAVEN'], ['#702a2a', '#e6d9b8', 'BREAKWATER LEAGUE']];
const PLAIN = 6, DOOR = 7, INSIDE = 8, ROOF = 9, HULL = 10, SOLID = 11;              // atlas cells after the six liveries

const atlas = () => canvasTexture(2048, 1024, (g, w, h) => {
  const R = rng(12), cw = w / 3, ch = h / 4, cell = (i, f) => { g.save(); g.beginPath(); g.rect((i % 3) * cw, (i / 3 | 0) * ch, cw, ch); g.clip(); g.translate((i % 3) * cw, (i / 3 | 0) * ch); f(); g.restore(); };
  const ribs = (a = .34, n = 34) => { for (let i = 0; i < n; i++) { const x = i * cw / n, s = cw / n; g.fillStyle = `rgba(0,0,0,${a})`; g.fillRect(x, 0, s * .22, ch); g.fillStyle = `rgba(0,0,0,${a * .45})`; g.fillRect(x + s * .22, 0, s * .28, ch); g.fillStyle = `rgba(255,255,255,${a * .28})`; g.fillRect(x + s * .72, 0, s * .16, ch); } };
  const frame = c => { g.fillStyle = c; g.fillRect(0, 0, cw, ch * .06); g.fillRect(0, ch * .93, cw, ch * .07); g.fillRect(0, 0, cw * .018, ch); g.fillRect(cw * .982, 0, cw * .018, ch); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, ch * .06, cw, 3); g.fillRect(0, ch * .925, cw, 3); };
  LIVERY.forEach(([c, ink, name], i) => cell(i, () => {
    g.fillStyle = c; g.fillRect(0, 0, cw, ch); g.strokeStyle = g.fillStyle = ink;
    let k = ch * .30; const tw = stencilWidth(name, k); if (tw > cw * .86) k *= cw * .86 / tw;
    stencil(g, name, (cw - stencilWidth(name, k)) / 2, ch * .5 - k * .5, k, .19);
    if (i & 1) { g.fillRect(0, ch * .80, cw, ch * .035); g.fillRect(0, ch * .855, cw, ch * .016); } else { g.fillRect(cw * .04, ch * .13, cw * .10, ch * .03); g.globalAlpha = .8; stencil(g, `BL ${1000 + (R() * 8999 | 0)}`, cw * .79, ch * .12, ch * .055, .2); g.globalAlpha = 1; }
    ribs(); weather(g, 0, 0, cw, ch, R, { spots: 90, streaks: 42, a: .5 }); frame(c); weather(g, 0, 0, cw, ch, R, { spots: 60, streaks: 10, a: .6 });
  }));
  cell(PLAIN, () => { g.fillStyle = '#c9c9c4'; g.fillRect(0, 0, cw, ch); ribs(.4); weather(g, 0, 0, cw, ch, R, { spots: 80, streaks: 50, a: .5 }); frame('#bcbcb6'); });
  cell(DOOR, () => { g.fillStyle = '#c4c4be'; g.fillRect(0, 0, cw, ch); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(cw * .495, 0, cw * .01, ch); for (const x of [.12, .36, .62, .86]) { g.fillStyle = '#8d8f8c'; g.fillRect(cw * x, 0, cw * .02, ch); g.fillStyle = '#5a5c5a'; g.fillRect(cw * (x - .02), ch * .55, cw * .09, ch * .05); } weather(g, 0, 0, cw, ch, R, { streaks: 60, a: .5 }); frame('#aeb0ac'); });
  cell(INSIDE, () => {                                                                // plywood wall under a row of bulkhead lamps
    const k = g.createLinearGradient(0, 0, 0, ch); k.addColorStop(0, '#fff0c8'); k.addColorStop(.28, '#e2a55c'); k.addColorStop(.75, '#8a4c20'); k.addColorStop(1, '#3a1d0d'); g.fillStyle = k; g.fillRect(0, 0, cw, ch); ribs(.16, 17);
    for (let i = 0; i < 5; i++) { const x = cw * (.1 + i * .2), y = ch * .14, q = g.createRadialGradient(x, y, 0, x, y, ch * .42); q.addColorStop(0, 'rgba(255,246,214,.95)'); q.addColorStop(.12, 'rgba(255,222,150,.65)'); q.addColorStop(1, 'rgba(255,190,100,0)'); g.fillStyle = q; g.fillRect(0, 0, cw, ch); }
    weather(g, 0, 0, cw, ch, R, { spots: 40, streaks: 24, a: .3 });
  });
  cell(ROOF, () => { g.fillStyle = '#8d908e'; g.fillRect(0, 0, cw, ch); ribs(.22, 20); weather(g, 0, 0, cw, ch, R, { spots: 260, streaks: 0, a: .5 }); });
  cell(HULL, () => { g.fillStyle = '#d8d8d4'; g.fillRect(0, 0, cw, ch); g.fillStyle = 'rgba(0,0,0,.28)'; for (let i = 1; i < 6; i++) g.fillRect(i * cw / 6, 0, 2, ch); g.fillRect(0, ch * .5, cw, 2); weather(g, 0, 0, cw, ch, R, { spots: 200, streaks: 90, a: .6 }); });
  cell(SOLID, () => { g.fillStyle = '#fff'; g.fillRect(0, 0, cw, ch); });
});

const COATS = [0xc79a2a, 0xb98a1c, 0x2b3c4a, 0x27343c, 0x6a3020, 0x3f4a33, 0x54606a, 0x8b2f22, 0x1f4a4c, 0x7a6a4c, 0xd0a53a, 0x2f2b2a];

/** One stand in its own space: front edge at z = 0 facing +z, deck level at y = 0. */
function stand(b, seats, glows, R, at, bays, { tall = 1 } = {}) {
  const len = bays * L, x0 = -len / 2; b.base.copy(at);
  const sit = (x, y, z, back, crowd = 1) => { if (R() < crowd) seats.push(new THREE.Vector3(x, y, z).applyMatrix4(at), back); };
  const row = (from, to, y, z, step, back, crowd) => { for (let x = from + step * .6; x < to - step * .3; x += step * (.82 + R() * .36)) sit(x, y, z + (R() - .5) * .24, back, crowd); };
  const lampAt = (x, y, z, rgb, power, size) => { const p = new THREE.Vector3(x, y, z).applyMatrix4(at); glows.add(p.x, p.y, p.z, rgb, power, size, R()); };
  b.box(len + 1.4, 1.8, 7.4, 0, -.9, -3.2, { cells: [HULL, HULL, ROOF, HULL, HULL, HULL], color: 0x2a3436 }); b.box(len + 1.45, .22, 7.45, 0, -.22, -3.2, { color: 0x9c7a24, cell: SOLID, skip: [2, 3] });

  const tier = (y, z, i, open, l = L) => {
    const x = x0 + i * L + l / 2, c = [0x7d8f92, 0x9a5b3c, 0xa8842f, 0x5a6f84, 0x74805d, 0x8f4b45][R() * 6 | 0], side = LIVERY.length * R() | 0, w = l - .05;
    if (!open) { b.box(w, H, W, x, y + H / 2, z - W / 2, { cells: [DOOR, DOOR, ROOF, ROOF, side, PLAIN], skip: [3], glowTop: .16 }); return; }
    b.box(w, H, W, x, y + H / 2, z - W / 2, { cells: [PLAIN, PLAIN, ROOF, ROOF, PLAIN, PLAIN], color: c, skip: [3, 4], glowTop: .07 });     // shell without its front
    const g = new THREE.PlaneGeometry(w - .2, H - .3); b.add(g, place(x, y + H / 2, z - W + .12), { cell: INSIDE, glow: 1.15 });
    const s = new THREE.PlaneGeometry(W - .1, H - .3); b.add(s, place(x - w / 2 + .1, y + H / 2, z - W / 2, Math.PI / 2), { cell: INSIDE, glow: .55, uv: [0, 0, .4, 1] }); b.add(s, place(x + w / 2 - .1, y + H / 2, z - W / 2, -Math.PI / 2), { cell: INSIDE, glow: .55, uv: [.6, 0, 1, 1] });
    b.add(new THREE.PlaneGeometry(w - .2, W - .1), place(x, y + H - .13, z - W / 2, 0, Math.PI / 2), { cell: SOLID, color: 0xd98d45, glow: .32 });
    b.box(w, .15, .12, x, y + H - .075, z - .06, { cell: SOLID, color: c }); b.box(w, .13, .12, x, y + .065, z - .06, { cell: SOLID, color: c }); for (const e of [-1, 1]) b.box(.12, H, .12, x + e * (w / 2 - .06), y + H / 2, z - .06, { cell: SOLID, color: c });
    b.box(w * .82, .05, .07, x, y + H - .20, z - .16, { cell: SOLID, color: 0xffd79a, glow: 5.5 });                             // strip lamp behind the lintel
    lampAt(x, y + H - .4, z - W * .55, [1, .60, .24], .20, 5.4);
  };
  const rail = (y, z, a = x0, e = -x0) => { for (const h of [.52, 1.0]) b.bar(new THREE.Vector3(a, y + h, z), new THREE.Vector3(e, y + h, z), .02, { cell: SOLID, color: 0xa89a70 }); for (let x = a; x <= e + .01; x += L / 3) b.bar(new THREE.Vector3(x, y, z), new THREE.Vector3(x, y + 1.02, z), .022, { cell: SOLID, color: 0xa89a70 }); };

  const n = Math.ceil(bays), opens = [];
  for (let i = 0; i < n; i++) {
    const l = Math.min(L, len - i * L), low = i % 2 === (tall & 1), hi = !low || R() < .45; opens[i] = hi;
    tier(0, 0, i, low, l); tier(H, -1.3, i, hi, l);
    const a = x0 + i * L + .3, e = x0 + i * L + l - .3;
    if (low) { row(a, e, .1, -.55, .56, 1, .96); row(a, e, .1, -1.35, .62, .8, .8); }
    if (hi) { row(a, e, H + .1, -1.95, .60, 1, .95); row(a, e, H + .1, -2.8, .68, .7, .6); }
    if (R() < .72 * tall && l === L) { tier(H * 2, -3.75, i, false, l); row(a, e, H * 3, -4.4, .8, .35, .5); }
    if (R() < .7) lampAt(x0 + i * L + l / 2, H * 2 + .95, -1.36, [1, .78, .45], .55, .8);
  }
  rail(H, -.06); rail(H * 2, -1.38);
  row(x0 + .2, -x0 - .2, H, -.42, .60, .55, .97); row(x0 + .2, -x0 - .2, H, -.95, .70, .8, .55);
  row(x0 + .2, -x0 - .2, H * 2, -1.75, .60, .45, .95); row(x0 + .2, -x0 - .2, H * 2, -2.6, .7, .45, .7);
  row(x0, -x0, 0, .28, 1.0, .45, .5);
  b.base.identity();
}

/** A harbour crane: lattice mast at the corner, jib reaching toward the ring, a bank of floodlights at its tip. */
function crane(b, glows, x, z, tip, rgb, aim) {
  const V3 = THREE.Vector3, steel = { cell: SOLID, color: 0xa87b1f }, dark = { cell: SOLID, color: 0x23292b }, top = new V3(x, 10.2, z), end = new V3(...tip);
  b.box(2.6, 2.2, 2.6, x, -1.4, z, { cells: [HULL, HULL, ROOF, HULL, HULL, HULL], color: 0x39464a }); b.box(1.5, .5, 1.5, x, -.1, z, dark);
  b.truss(new V3(x, 0, z), top, 1.0, .8, 1.0, .055, steel); b.box(1.5, 1.5, 1.7, x, 10.6, z, { cell: PLAIN, color: 0xb28a30 }); b.box(1.52, .5, 1.72, x, 10.8, z, { cell: SOLID, color: 0xffc987, glow: .9 });
  const back = new V3().subVectors(top, end).setY(0).normalize(), root = new V3(x, 11.2, z), tail = root.clone().addScaledVector(back, 3.6).setY(12.4), lift = end.clone().setY(end.y + 1.0);
  b.truss(root, lift, .8, .42, .8, .042, steel); b.truss(root, tail, .8, .7, .9, .05, steel); b.box(1.3, 1.1, 1.3, tail.x, tail.y - .7, tail.z, { cell: HULL, color: 0x59605f });
  const peak = root.clone().setY(14.2); b.bar(root, peak, .07, steel); b.bar(peak, lift, .018, dark); b.bar(peak, tail, .018, dark); glows.add(peak.x, peak.y + .1, peak.z, [1, .12, .06], 1.2, .9, .3, 1);
  const face = new THREE.Matrix4().lookAt(end, aim, new V3(0, 1, 0)), inv = b.base; b.base = face.setPosition(end);                 // -z of this frame looks at the ring
  b.box(1.9, .09, .09, 0, 0, .12, dark); b.box(1.9, .09, .09, 0, .52, .12, dark); b.box(.1, 1.2, .1, 0, .6, .2, dark);
  for (let i = 0; i < 6; i++) { const lx = (i % 3 - 1) * .66, ly = (i / 3 | 0) * .52; b.add(new THREE.CylinderGeometry(.25, .17, .26, 12, 1, false), place(lx, ly, 0, 0, -Math.PI / 2), dark); b.add(new THREE.CircleGeometry(.215, 12), place(lx, ly, -.135, Math.PI), { cell: SOLID, color: new THREE.Color(...rgb), glow: 13 }); }
  b.base = inv; glows.add(end.x, end.y + .25, end.z, rgb, .62, 7.5, .5); glows.add(end.x, end.y + .25, end.z, rgb, 1.5, 2.3, .5);
}

// ---- people -------------------------------------------------------------------------------------
/** A spectator in a long oilskin with a brimmed hat, about 150 triangles. `part`: arm side, brim, kind (0 coat, 1 skin, 2 hat, 3 boots). */
function personGeometry() {
  const pos = [], nor = [], part = [], idx = [];
  const lathe = (prof, seg, kind, brim = []) => {
    const off = pos.length / 3; prof.forEach(([r, y, sq = .8], j) => { const p = prof[Math.max(0, j - 1)], q = prof[Math.min(prof.length - 1, j + 1)], ny = p[0] - q[0], nr = q[1] - p[1], l = Math.hypot(ny, nr) || 1;
      for (let i = 0; i < seg; i++) { const a = i / seg * 6.2832; pos.push(Math.sin(a) * r, y, Math.cos(a) * r * sq); nor.push(Math.sin(a) * nr / l, ny / l, Math.cos(a) * nr / l); part.push(0, brim[j] || 0, kind); } });
    for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < seg; i++) { const a = off + j * seg + i, b = off + j * seg + (i + 1) % seg; if (prof[j][0] > 0) idx.push(a, b, a + seg); if (prof[j + 1][0] > 0) idx.push(b, b + seg, a + seg); }
  };
  lathe([[.222, .36], [.192, 1.00], [.232, 1.29, .64], [.185, 1.41, .66], [.075, 1.49]], 7, 0);
  lathe([[.07, 1.46, 1], [.112, 1.58, 1], [.10, 1.70, 1]], 6, 1);
  lathe([[.20, 1.645, 1.2], [.128, 1.69, 1.05], [.108, 1.80, 1], [0, 1.85, 1]], 7, 2, [1]);
  const limb = (rings, sides, side, kinds) => {                                   // [x, y, r] rings, ends left open
    const off = pos.length / 3; rings.forEach(([x, y, r], j) => { for (let i = 0; i < sides; i++) { const a = (i + .5) / sides * 6.2832; pos.push(x + Math.cos(a) * r, y, Math.sin(a) * r); nor.push(Math.cos(a), .1, Math.sin(a)); part.push(side, 0, kinds[j]); } });
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < sides; i++) { const a = off + j * sides + i, b = off + j * sides + (i + 1) % sides; idx.push(a, a + sides, b, b, a + sides, b + sides); }
  };
  for (const s of [-1, 1]) {
    limb([[s * .225, 1.405, .082], [s * .245, 1.11, .076], [s * .245, .80, .054]], 4, s, [0, 0, 1]); limb([[s * .10, .42, .092], [s * .115, 0, .095]], 4, 0, [3, 3]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(part, 3)); g.setIndex(idx); return g;
}

/** How a spectator moves. Shared by bodies, lamps and flags so they stay in the same hands. */
const MOVE = `attribute vec4 iPos, iRnd; uniform float time, excite; ${GLSL.hash}
  float up(){ return smoothstep(-.14, .14, excite * 1.12 - iRnd.y + .10 * sin(time * .9 + iRnd.x * 40.)); }
  float hop(float u){ float p = iRnd.x * 6.283; return u * .15 * abs(sin(time * (4.1 + iRnd.x * 1.1) + p)) + .012 * sin(time * 1.3 + p); }
  float lean(float u){ return sin(time * mix(.8, 1.0, iRnd.x) + iRnd.x * 6.283) * .045 + u * .07 * sin(time * 4.3 + iRnd.x * 30.); }
  float lift(float u, float side){ float p = iRnd.x * 6.283, keen = side > 0. ? 1. : step(.42, fract(iRnd.x * 7.7)); return .16 + u * keen * (2.45 + .32 * sin(time * 5.2 + p + side)); }
  vec3 body(vec3 p, float u){ float a = lean(u); p.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xy; p.y += hop(u); return p; }
  vec2 turn(vec2 p, float a){ return mat2(cos(a), sin(a), -sin(a), cos(a)) * p; }
  vec3 arm(vec3 p, float side, float u){ float a = lift(u, side) * side; vec2 e = vec2(side * .245, 1.11), o = vec2(side * .215, 1.385);
    if (p.y < 1.) { float b = side * u * (.75 + .45 * sin(time * 5.2 + iRnd.x * 19.)); p.xy = e + turn(p.xy - e, b); p.z += .07; }    // elbow
    p.xy = o + turn(p.xy - o, a); return p; }
  vec3 seat(vec3 p){ p *= iRnd.z; float c = cos(iPos.w), s = sin(iPos.w); return iPos.xyz + vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); }`;

/** x, z, turn, bays, how tall: the back pair with open water between them, port, starboard, and the one behind the player. */
const STANDS = [[-7.75, -11.6, .40, 1.5, 1], [7.75, -11.6, -.40, 1.5, 1.2], [-10.4, 1.4, Math.PI / 2, 2.5, 1.3], [10.4, 1.4, -Math.PI / 2, 2.5, 1], [0, 11.4, Math.PI, 2.5, .8]];
const nearest = (x, z) => { let best = 0, d = Infinity; STANDS.forEach((s, k) => { const e = (x - s[0]) ** 2 + (z - s[1]) ** 2; if (e < d) { d = e; best = k; } }); return best; };

function crowd(U, seats, glows) {
  const R = rng(404), n = seats.length / 2, order = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = R() * (i + 1) | 0;[order[i], order[j]] = [order[j], order[i]]; }   // shuffled: lower tiers simply draw fewer
  const P = new Float32Array(n * 4), D = new Float32Array(n * 4), C = new Float32Array(n * 4), col = new THREE.Color(), lampA = [], lampB = [], flagA = [], flagB = [], flagC = [];
  order.forEach((k, i) => {
    const s = seats[k * 2], back = seats[k * 2 + 1], yaw = Math.atan2(-s.x, -s.z) + (R() - .5) * .5;
    P.set([s.x, s.y, s.z, yaw], i * 4); D.set([R(), .16 + R() * .78, .90 + R() * .17, R()], i * 4); col.set(COATS[R() * COATS.length | 0]).multiplyScalar(.6 + R() * .5); C.set([col.r, col.g, col.b, back], i * 4);
    const t = R(); if (t < .17) { lampA.push(...P.subarray(i * 4, i * 4 + 4)); lampB.push(...D.subarray(i * 4, i * 4 + 4)); } else if (t < .32) { flagA.push(...P.subarray(i * 4, i * 4 + 4)); flagB.push(...D.subarray(i * 4, i * 4 + 4)); flagC.push(R() * 6 | 0); }
  });
  const uniforms = { time: U.time, excite: U.excite, pops: U.pops, flash: U.flash, flashDir: U.flashDir, fog: U.fog, fogK: U.fogK, sweep: U.sweep };
  const coat = new THREE.ShaderMaterial({
    uniforms, toneMapped: false,
    vertexShader: `attribute vec3 part; attribute vec4 iCol; varying vec3 vC, vN, vW; varying float vB, vD, vY; ${MOVE}
      void main(){ float u = up(); vec3 p = position, n = normal;
        if (part.y > 0.) p.xz *= iRnd.w > .45 ? 1. : .62;                              // brimmed hat or knitted cap
        if (part.x != 0.) { p = arm(p, part.x, u); n.xy = turn(n.xy, lift(u, part.x) * part.x); }
        p = body(p, u); float c = cos(iPos.w), s = sin(iPos.w); vN = vec3(c * n.x + s * n.z, n.y, c * n.z - s * n.x);
        vC = part.z == 1. ? mix(vec3(.13,.075,.05), vec3(.42,.27,.19), fract(iRnd.x * 5.3)) : part.z == 2. ? iCol.rgb * (iRnd.w > .7 ? 1.1 : .45) : part.z == 3. ? vec3(.02) : iCol.rgb; vB = iCol.a; vY = position.y;
        vec4 w = modelMatrix * vec4(seat(p), 1.); vW = w.xyz; vec4 v = viewMatrix * w; vD = -v.z; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform float flash; uniform vec3 flashDir, sweep; varying vec3 vC, vN, vW; varying float vB, vD, vY; ${GLSL.fog}
      void main(){ vec3 N = normalize(vN), V = normalize(cameraPosition - vW), in_ = normalize(vec3(-vW.x, 1.2 - vW.y, -vW.z));
        float edge = pow(1. - abs(dot(N, V)), 2.6), behind = max(dot(N, -in_), 0.);
        vec3 lit = vec3(.024,.038,.044) * (.6 + .6 * N.y) + vec3(.80,.60,.38) * pow(max(dot(N, in_), 0.), 1.5) * .30 + vec3(.10,.16,.18) * max(N.y, 0.) * .7;  // spill from the ring, wet shoulders
        vec3 c = vC * lit * smoothstep(-.2, 1.1, vY);
        c += mix(vec3(.20,.42,.48), vec3(1.25,.58,.18), smoothstep(.4, .9, vB)) * (edge * (.30 + behind) * .95 + behind * .12) * (.40 + vB * .60);       // lit from behind
        c += vC * vec3(.7,.85,1.) * flash * (.10 + .75 * max(dot(N, flashDir), 0.)) + vec3(.5,.7,.8) * edge * flash * .9;
        gl_FragColor = vec4(mix(c, fog, fogAt(vD) + .09), 1.); }`,
  });
  // one draw per stand, so the stands behind the camera cost nothing
  const person = personGeometry(), people = STANDS.map((_, k) => {
    const of = order.map((_, i) => i).filter(i => nearest(P[i * 4], P[i * 4 + 2]) === k), pick = A => Float32Array.from(of.flatMap(i => [...A.subarray(i * 4, i * 4 + 4)])), pos = pick(P);
    const m = instanced(person, { iPos: [pos, 4], iRnd: [pick(D), 4], iCol: [pick(C), 4] }, of.length, coat), box = new THREE.Box3(), v = new THREE.Vector3();
    for (let i = 0; i < pos.length; i += 4) box.expandByPoint(v.set(pos[i], pos[i + 1] + 1.1, pos[i + 2]));
    m.geometry.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); m.geometry.boundingSphere.radius += 1.6; m.frustumCulled = true; return m;       // arms up, a flag, a hop
  });

  const quad = new THREE.PlaneGeometry(1, 1), lamps = instanced(quad, { iPos: [lampA, 4], iRnd: [lampB, 4] }, lampA.length / 4, new THREE.ShaderMaterial({
    uniforms: { ...uniforms, px: U.px }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `varying vec2 vP; varying vec3 vC; uniform float px, pops; ${MOVE}
      void main(){ float u = up(); vec3 h = seat(body(arm(vec3(.245, .70, .10), 1., u), u)); vec4 v = viewMatrix * modelMatrix * vec4(h, 1.);
        float pop = step(1. - .17 * pops, h1(floor(time * 9. + iRnd.y * 9.) * .37 + iRnd.x * 91.)), size = max(.62, -v.z * px * 7.) * (1. + pop * 2.4); v.xy += position.xy * size; v.z += .12; vP = position.xy * 2.;
        vC = mix(vec3(1.,.62,.26), vec3(.62,.95,1.), step(.74, iRnd.w)) * (.75 + .25 * sin(time * 9. + iRnd.x * 60.)) + vec3(.8,.95,1.) * pop * 3.; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `varying vec2 vP; varying vec3 vC; void main(){ float r = dot(vP, vP); if (r > 1.) discard; float k = 1. - r; gl_FragColor = vec4(vC * (3.6 * exp(-r * 70.) + .30 * exp(-r * 9.) * k), 1.); }`,
  }), 6);

  const cloth = new THREE.PlaneGeometry(1, 1, 5, 1).translate(.5, 0, 0), flags = instanced(cloth, { iPos: [flagA, 4], iRnd: [flagB, 4], iKind: [flagC, 1] }, flagC.length, new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide, toneMapped: false,
    vertexShader: `attribute float iKind; varying vec3 vC; varying float vL, vD; varying vec2 vP; ${MOVE}
      void main(){ float u = up(); vP = uv; vec3 h = body(arm(vec3(.245, .72, .06), 1., u), u); float pole = step(uv.x, .001);
        float w = sin(time * 9. + iRnd.x * 60. - uv.x * 4.5) * uv.x; vec3 p = h + vec3(uv.x * .55, .62 + position.y * .34 * (1. - uv.x * .75) + w * .05 - uv.x * .06, w * .10);
        if (uv.x < .01) p = h + vec3(0., uv.y > .5 ? .84 : .44, 0.);
        vL = .55 + .45 * w; int k = int(iKind); vC = k == 0 ? vec3(.62,.10,.05) : k == 1 ? vec3(.70,.45,.08) : k == 2 ? vec3(.62,.58,.46) : k == 3 ? vec3(.05,.28,.22) : k == 4 ? vec3(.07,.17,.30) : vec3(.65,.30,.06);
        vec4 v = viewMatrix * modelMatrix * vec4(seat(p), 1.); vD = -v.z; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform float flash; varying vec3 vC; varying float vL, vD; varying vec2 vP; ${GLSL.fog}
      void main(){ vec3 c = vC * (abs(vP.y - .5) < .13 ? 1.7 : .8) * (.16 + .22 * vL + flash); gl_FragColor = vec4(mix(c, fog, fogAt(vD) + .05), 1.); }`,
  }));
  return { people, lamps, flags, count: n };
}

// ---- bunting ------------------------------------------------------------------------------------
const flagAtlas = () => canvasTexture(512, 256, (g, w, h) => {
  const s = 128, C = { r: '#a5281a', y: '#d9a52b', b: '#1c3f63', w: '#ddd6c2', k: '#17191a', g: '#1d7a5a' }, at = (i, f) => { g.save(); g.translate(i % 4 * s, (i / 4 | 0) * s); f(); g.restore(); }, fill = (c, x = 0, y = 0, a = s, b = s) => { g.fillStyle = C[c]; g.fillRect(x, y, a, b); };
  at(0, () => { fill('w'); fill('r', 0, 0, s / 2); }); at(1, () => { fill('b'); fill('w', s * .28, s * .28, s * .44, s * .44); });
  at(2, () => { fill('y'); fill('k', 0, s * .4, s, s * .22); }); at(3, () => { fill('r'); g.fillStyle = C.y; g.beginPath(); g.moveTo(0, 0); g.lineTo(s, s); g.lineTo(0, s); g.fill(); });
  at(4, () => { fill('w'); fill('b', s * .4, 0, s * .2); fill('b', 0, s * .4, s, s * .2); }); at(5, () => { fill('g'); fill('w', 0, 0, s, s * .2); fill('w', 0, s * .8, s, s * .2); });
  at(6, () => { for (let i = 0; i < 16; i++) fill((i + (i >> 2)) & 1 ? 'k' : 'w', i % 4 * 32, (i >> 2) * 32, 32, 32); }); at(7, () => { fill('y'); g.fillStyle = C.r; g.beginPath(); g.arc(s / 2, s / 2, s * .27, 0, 7); g.fill(); });
});

function bunting(U, b, glows, lines) {
  const pos = [], dir = [], R = rng(88);
  for (const [a, e, sag, bulbs] of lines) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...e), len = A.distanceTo(B), at = t => new THREE.Vector3().lerpVectors(A, B, t).setY(A.y + (B.y - A.y) * t - sag * 4 * t * (1 - t)), n = 14;
    for (let i = 0; i < n; i++) b.bar(at(i / n), at((i + 1) / n), .012, { cell: SOLID, color: 0x191c1d });
    const step = bulbs ? .95 : .62, m = Math.floor(len / step);
    for (let i = 1; i < m; i++) { const p = at(i / m); if (bulbs) glows.add(p.x, p.y - .1, p.z, [1, .66, .30], .85, .55, R()); else { pos.push(p.x, p.y, p.z, R()); dir.push(Math.atan2(-(B.z - A.z), B.x - A.x), R() * 8 | 0, .85 + R() * .3); } }
  }
  const g = new THREE.PlaneGeometry(1, 1, 2, 3).translate(0, -.5, 0);
  return instanced(g, { iPos: [pos, 4], iDir: [dir, 3] }, pos.length / 4, new THREE.ShaderMaterial({
    uniforms: { time: U.time, flash: U.flash, fog: U.fog, fogK: U.fogK, map: { value: flagAtlas() } }, side: THREE.DoubleSide, toneMapped: false,
    vertexShader: `attribute vec4 iPos; attribute vec3 iDir; uniform float time; varying vec2 vU; varying float vL, vD;
      void main(){ float h = -position.y, ph = iPos.w * 6.28, gust = .5 + .5 * sin(time * .6 + iPos.x * .22 + iPos.z * .16);
        float a = (.30 + .75 * gust) + sin(time * 5.2 + ph) * .16, s = sin(h * 3.4 - time * 8. + ph + position.x * 1.6) * h * (.05 + .07 * gust);
        vec3 p = vec3(position.x * .46, -h * .44 * cos(a), h * .44 * sin(a) + s) * iDir.z; vL = .5 + s * 4.;
        float c = cos(iDir.x), q = sin(iDir.x); p = iPos.xyz + vec3(c * p.x + q * p.z, p.y, c * p.z - q * p.x);
        vU = (vec2(mod(iDir.y, 4.), 1. - floor(iDir.y / 4.)) + uv) / vec2(4., 2.); vec4 v = viewMatrix * modelMatrix * vec4(p, 1.); vD = -v.z; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform sampler2D map; uniform float flash; varying vec2 vU; varying float vL, vD; ${GLSL.fog}
      void main(){ vec3 c = texture2D(map, vU).rgb * (vec3(.20,.20,.18) + vec3(.34,.24,.13) * vL + vec3(.7,.85,1.) * flash); gl_FragColor = vec4(mix(c, fog, fogAt(vD) + .04), 1.); }`,
  }));
}

export function buildStands(U, glows) {
  const R = rng(2024), b = new Builder(3, 4), seats = [], group = new THREE.Group(), Y = -.75;
  for (const [x, z, ry, bays, tall] of STANDS) stand(b, seats, glows, R, place(x, Y, z, ry), bays, { tall });
  const aim = new THREE.Vector3(0, .8, 0);
  crane(b, glows, -8.0, -7.6, [-5.6, 8.2, -6.6], [.62, .92, 1], aim); crane(b, glows, 8.0, -7.6, [5.8, 8.2, -6.2], [1, .66, .28], aim); crane(b, glows, 8.2, 8.2, [5.1, 9.4, 4.7], [1, .84, .60], aim);
  const cloth = bunting(U, b, glows, [
    [[-7.6, 7.0, -7.6], [7.6, 7.0, -7.6], 1.5, false], [[-7.6, 6.2, -8.0], [7.6, 6.4, -8.0], 1.0, true], [[-8, 6.6, -7.2], [-8.6, 6.0, 8.4], 1.3, false], [[-8.4, 5.8, -7.2], [-8.8, 5.4, 8.4], .9, true],
    [[8, 6.6, -7.2], [8, 6.6, 7.8], 1.3, false], [[8.4, 5.8, -7.2], [8.4, 5.8, 7.8], .9, true], [[-8.6, 6.0, 8.6], [7.8, 6.8, 8.6], 1.3, false], [[-8.6, 5.4, 8.9], [7.8, 6.0, 8.9], .9, true]]);
  b.truss(new THREE.Vector3(-8.7, -1, 8.6), new THREE.Vector3(-8.7, 7, 8.6), .5, .4, .8, .035, { cell: SOLID, color: 0x5d6664 });
  const steel = new THREE.Mesh(b.build(), weatheredMaterial(U, { map: atlas(), haze: .07, roughness: .55, metalness: .25 })); steel.frustumCulled = false; group.add(steel);
  const c = crowd(U, seats, glows); group.add(...c.people, c.lamps, c.flags, cloth);
  return { group, steel, crowd: c, bunting: cloth };
}
