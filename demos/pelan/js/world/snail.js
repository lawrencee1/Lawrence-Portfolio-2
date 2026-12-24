// The snail. The body is one tube, reshaped every frame, so it can stretch, look around and tuck in.
import * as THREE from 'three';
import { TAU, clamp, lerp, smooth, damp, seeded, build, ball, stick, cone, lathe, blade, col } from './kit.js';

const RINGS = 34, SIDES = 18;
const SKIN = col('#ffa995'), BELLY = col('#ffd9c2');

const SHELLS = {
  cobalt: ['#2d4be0', '#8fb4ff', 'band'], ember: ['#f4511e', '#ffd166', 'band'], plum: ['#7b2d8b', '#f6a5d8', 'band'],
  spots: ['#0f8f88', '#ffe27a', 'spots'], stripe: ['#ff5d8f', '#fff4ec', 'stripe'], melon: ['#1f7a47', '#a6dd63', 'melon'],
  petal: ['#5b2415', '#f0c169', 'petal'], terrazzo: ['#f7efe4', '#1f8a8a', 'terrazzo'], night: ['#151a4a', '#fdf3b4', 'night'], sunrise: ['#ff7b54', '#ffd56b', 'sunrise'],
};
export const shellColors = id => SHELLS[id] || SHELLS.cobalt;
export const TRAILS = { silver: ['#ffffff', '#a9cdf0'], mint: ['#d8fff0', '#46d6a4'], rose: ['#ffe3ee', '#ff7fae'], gold: ['#fff5c4', '#f7b731'], rainbow: ['#ffffff', '#ffffff'] };

// Shell patterns are painted: along the canvas is around the spiral, down the canvas is around the tube.
export function paintShell(id, w = 1536, h = 256) {
  const [a, b, kind] = shellColors(id), cv = document.createElement('canvas'), g = cv.getContext('2d'), rnd = seeded(7);
  cv.width = w; cv.height = h; g.fillStyle = a; g.fillRect(0, 0, w, h);
  const wrap = (x, y, f) => { for (const dy of [-h, 0, h]) { g.save(); g.translate(x, y + dy); f(); g.restore(); } };
  if (kind === 'band') { g.fillStyle = b; g.globalAlpha = 0.9; g.fillRect(0, h * 0.17, w, h * 0.13); g.fillRect(0, h * 0.70, w, h * 0.13); g.globalAlpha = 0.5; g.fillRect(0, h * 0.46, w, h * 0.05); }
  if (kind === 'spots') { g.fillStyle = b; for (let i = 0; i < 22; i++) for (let k = 0; k < 4; k++) wrap((i + (k % 2) / 2) * w / 22, (k + 0.5) * h / 4, () => { g.beginPath(); g.ellipse(0, 0, w / 130, h / 17, 0, 0, TAU); g.fill(); }); }
  if (kind === 'stripe') { g.fillStyle = b; for (let i = -4; i < 34; i++) { g.beginPath(); g.moveTo(i * 48, 0); g.lineTo(i * 48 + 24, 0); g.lineTo(i * 48 + 72, h); g.lineTo(i * 48 + 48, h); g.fill(); } }
  if (kind === 'melon') { g.strokeStyle = b; g.lineWidth = 11; for (let k = 0; k < 5; k++) { g.beginPath(); for (let x = -10; x <= w + 10; x += 12) g.lineTo(x, (k + 0.5) * h / 5 + 9 * Math.sin(x * 0.06 + k * 2) + 5 * Math.sin(x * 0.17 + k)); g.stroke(); } }
  if (kind === 'petal') for (let i = 0; i < 24; i++) for (let k = 0; k < 4; k++) wrap((i + 0.5) * w / 24, (k + 0.5) * h / 4, () => {
    g.fillStyle = b; for (let j = 0; j < 4; j++) { g.save(); g.rotate(j * Math.PI / 2 + Math.PI / 4); g.beginPath(); g.ellipse(17, 0, 14, 8, 0, 0, TAU); g.fill(); g.restore(); }
    g.beginPath(); g.arc(0, 0, 3.5, 0, TAU); g.fill();
  });
  if (kind === 'terrazzo') for (let i = 0; i < 230; i++) wrap(rnd() * w, rnd() * h, () => { g.fillStyle = [b, '#f2784b', '#f3c04b', '#38406b'][i % 4]; g.rotate(rnd() * 9); g.beginPath(); const n = 3 + (i % 3), s = 6 + (i * 37 % 11); for (let j = 0; j < n; j++) g.lineTo(Math.cos(j / n * TAU) * s, Math.sin(j / n * TAU) * s * 0.7); g.fill(); });
  if (kind === 'night') { for (let i = 0; i < 260; i++) { g.fillStyle = i % 7 ? '#dfe6ff' : b; g.globalAlpha = 0.4 + rnd() * 0.6; g.beginPath(); g.arc(rnd() * w, rnd() * h, i % 7 ? 1.6 : 4, 0, TAU); g.fill(); } g.globalAlpha = 0.28; g.fillStyle = '#7f7bff'; for (let i = 0; i < 40; i++) { g.beginPath(); g.ellipse(i * 40, h * (0.5 + 0.12 * Math.sin(i * 0.5)), 44, 22, 0, 0, TAU); g.fill(); } }
  if (kind === 'sunrise') { const l = g.createLinearGradient(0, 0, 0, h); [['#3b2a78', 0], ['#d94b7a', 0.22], ['#ff8a4c', 0.4], ['#ffe08a', 0.5], ['#ff8a4c', 0.6], ['#d94b7a', 0.78], ['#3b2a78', 1]].forEach(([c, t]) => l.addColorStop(t, c)); g.fillStyle = l; g.fillRect(0, 0, w, h); }
  g.globalAlpha = 0.1; g.strokeStyle = '#000'; g.lineWidth = 3; // growth lines
  for (let i = 0; i < 60; i++) { const x = i * w / 60 + rnd() * 8; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + 10, h / 2, x, h); g.stroke(); }
  g.globalAlpha = 1;
  return cv;
}

function shellGeometry() {
  const TURNS = 2.6, SEG = 130, RND = 20, end = TURNS * TAU, pos = [], uv = [], idx = [];
  for (let i = 0; i <= SEG; i++) {
    const f = i / SEG * end, r = 0.335 * Math.exp(-0.135 * (end - f)), tube = r * 0.62 * (1 - 0.5 * smooth(0.86, 1, i / SEG));
    // The spiral lies in the y-z plane and ends pointing down, just behind the neck.
    const a = f - end - 0.55, cy = Math.sin(a) * r, cz = Math.cos(a) * r, x0 = 0;
    for (let k = 0; k <= RND; k++) {
      const b = k / RND * TAU, out = Math.cos(b) * tube, side = Math.sin(b) * tube * 1.12;
      pos.push(x0 + side, Math.sin(a) * (r + out), Math.cos(a) * (r + out)); uv.push(i / SEG, k / RND);
      if (i < SEG && k < RND) { const q = i * (RND + 1) + k, w = q + RND + 1; idx.push(q, w, q + 1, q + 1, w, w + 1); }
    }
  }
  // Close the mouth of the shell.
  const c0 = pos.length / 3, a = -0.55, r = 0.335; pos.push(0, Math.sin(a) * r, Math.cos(a) * r); uv.push(1, 0.5);
  for (let k = 0; k < RND; k++) idx.push(c0, SEG * (RND + 1) + k + 1, SEG * (RND + 1) + k);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function hats() {
  const leaf = blade(0.34, 0.35, 8), petals = [];
  for (let i = 0; i < 6; i++) petals.push([ball(10, 8), '#fff6e8', [Math.cos(i / 6 * TAU) * 0.085, 0.11, Math.sin(i / 6 * TAU) * 0.085], [0.062, 0.022, 0.062]]);
  return {
    leaf: [[stick(0.8, 1, 6), '#5fae3c', [0, -0.03, 0], [0.013, 0.17, 0.013]], ...[-1, 1].map(k => [leaf, (x, y) => (Math.abs(x) < 0.03 ? '#e2f59a' : k > 0 ? '#6cc044' : '#58a83a'), [0, 0.12, 0], [0.26, 0.3, 0.26], [0.75, k * Math.PI / 2, 0]])],
    flower: [[stick(1, 1, 5), '#5fae3c', [0, 0, 0], [0.012, 0.1, 0.012]], ...petals, [ball(10, 8), '#ffb52e', [0, 0.12, 0], [0.05, 0.035, 0.05]]],
    cap: [[lathe([[0, 0.2], [0.09, 0.185], [0.17, 0.12], [0.2, 0.04], [0.19, 0.01], [0.08, 0.0], [0, 0]], 24), (x, y, z) => (['#ff9f45', '#7a3b8f', '#ffd08a'][Math.floor(Math.hypot(x, z) * 17) % 3])], [stick(1, 1.1, 10), '#fff1d6', [0, -0.03, 0], [0.07, 0.06, 0.07]]],
    caping: [[lathe([[0, 0.17], [0.03, 0.16], [0.27, 0.0], [0.265, -0.012], [0, 0.13]], 24), (x, y, z) => (Math.floor(Math.hypot(x, z) * 34) % 2 ? '#e8c478' : '#d9ad5a')]],
    party: [[cone(16), (x, y) => (Math.floor(y * 5.99) % 2 ? '#ffd23f' : '#2d4be0'), [0, 0, 0], [0.11, 0.27, 0.11]], [ball(10, 8), '#ff5d8f', [0, 0.28, 0], 0.036]],
    lantern: [[stick(1, 1, 6), '#5b3a28', [0, -0.06, -0.12], [0.012, 0.4, 0.012], [0.25, 0, 0]], [ball(14, 10), '#ffcf5c', [0, 0.3, 0.04], [0.085, 0.1, 0.085]], [stick(1, 1, 10), '#c4392b', [0, 0.385, 0.04], [0.045, 0.02, 0.045]], [stick(1, 1, 10), '#c4392b', [0, 0.195, 0.04], [0.045, 0.02, 0.045]]],
  };
}

export class Snail {
  constructor() {
    this.group = new THREE.Group(); // placed on the path by the world
    this.inner = new THREE.Group(); this.group.add(this.inner);
    this.time = 0; this.moving = 0; this.tuck = 0; this.wantTuck = 0; this.lift = 0; this.hop = 0; this.look = 0; this.wantLook = 0; this.nextLook = 2; this.blink = 3; this.size = 1;
    this.mouthOpen = 0;

    const g = new THREE.BufferGeometry(), n = (RINGS + 1) * (SIDES + 1), idx = [], rgb = [], c = new THREE.Color();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i <= RINGS; i++) for (let k = 0; k <= SIDES; k++) {
      const down = clamp(-Math.sin(k / SIDES * TAU) * 1.4 + 0.1) * (1 - 0.75 * smooth(0.6, 0.85, i / RINGS));
      c.copy(SKIN).lerp(BELLY, down * 0.9); if (i % 3 === 0 && down < 0.2 && i < RINGS * 0.62) c.offsetHSL(0, 0, -0.025);
      rgb.push(c.r, c.g, c.b);
      if (i < RINGS && k < SIDES) { const a = i * (SIDES + 1) + k, b = a + SIDES + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3)); g.setIndex(idx);
    this.skin = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.35 });
    this.body = new THREE.Mesh(g, this.skin); this.body.castShadow = this.body.receiveShadow = true; this.body.frustumCulled = false;

    this.shellMat = new THREE.MeshPhysicalMaterial({ roughness: 0.38, clearcoat: 0.9, clearcoatRoughness: 0.18, side: THREE.DoubleSide });
    this.shell = new THREE.Mesh(shellGeometry(), this.shellMat); this.shell.castShadow = true;
    const heart = new THREE.Mesh(ball(16, 12), this.shellMat); heart.scale.set(0.07, 0.06, 0.06); this.shell.add(heart);
    this.plug = new THREE.Mesh(ball(14, 10), new THREE.MeshPhysicalMaterial({ color: SKIN, roughness: 0.45, clearcoat: 0.5 })); this.plug.scale.set(0.105, 0.09, 0.05); this.plug.position.set(0, Math.sin(-0.55) * 0.335 - 0.005, Math.cos(-0.55) * 0.335 + 0.005); this.plug.rotation.x = -0.55 + Math.PI / 2; this.shell.add(this.plug);
    this.back = new THREE.Group(); this.back.add(this.shell);

    this.head = new THREE.Group();
    const skin = new THREE.MeshPhysicalMaterial({ color: SKIN, roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.35 });
    const white = new THREE.MeshPhysicalMaterial({ color: '#fffdf7', roughness: 0.2, clearcoat: 1 }), dark = new THREE.MeshPhysicalMaterial({ color: '#1c1430', roughness: 0.15, clearcoat: 1 });
    const glint = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    this.eyes = [-1, 1].map(side => {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.042, 1, 10).translate(0, 0.5, 0), skin), eye = new THREE.Group();
      stalk.castShadow = true;
      const w = new THREE.Mesh(ball(20, 16), white); w.scale.setScalar(0.088);
      const p = new THREE.Mesh(ball(16, 12), dark); p.scale.setScalar(0.06); p.position.set(-side * 0.006, 0.002, 0.04);
      const h = new THREE.Mesh(ball(8, 6), glint); h.scale.setScalar(0.016); h.position.set(0.018, 0.028, 0.09);
      const h2 = new THREE.Mesh(ball(8, 6), glint); h2.scale.setScalar(0.008); h2.position.set(-0.018, -0.014, 0.094);
      const lid = new THREE.Mesh(new THREE.SphereGeometry(0.095, 18, 10, 0, TAU, 0, Math.PI / 2), skin); lid.rotation.x = -1.2;
      w.castShadow = true; eye.add(w, p, h, h2, lid);
      this.head.add(stalk, eye);
      return { side, stalk, eye, lid };
    });
    const face = new THREE.Mesh(ball(26, 20), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.35 })), fc = [], fp = face.geometry.attributes.position, cc = new THREE.Color();
    for (let i = 0; i < fp.count; i++) { cc.copy(SKIN).lerp(BELLY, smooth(-0.05, -0.75, fp.getY(i)) * 0.9); fc.push(cc.r, cc.g, cc.b); }
    face.geometry.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3)); face.scale.set(0.178, 0.158, 0.182); face.castShadow = true; this.head.add(face);
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.009, 8, 16, Math.PI), dark); smile.rotation.z = Math.PI; smile.position.set(0, -0.012, 0.176); smile.rotation.x = 0.1;
    this.smile = smile;
    const blush = new THREE.MeshLambertMaterial({ color: '#ff6f7d', transparent: true, opacity: 0.55 });
    for (const x of [-1, 1]) {
      const b = new THREE.Mesh(ball(12, 8), blush); b.scale.set(0.034, 0.022, 0.014); b.position.set(x * 0.112, -0.012, 0.139); b.rotation.y = x * 0.75; this.head.add(b);
      const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.05, 4, 8), skin); f.position.set(x * 0.078, -0.088, 0.142); f.rotation.set(1.1, 0, x * -0.5); this.head.add(f);
    }
    this.head.add(smile);
    this.hatSpot = new THREE.Group(); this.hatSpot.position.set(0, 0.135, -0.03); this.head.add(this.hatSpot);
    this.hats = {};
    const hatMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    for (const [id, parts] of Object.entries(hats())) { const m = new THREE.Mesh(build(parts), hatMat); m.castShadow = true; m.visible = false; this.hats[id] = m; this.hatSpot.add(m); }
    this.lamp = new THREE.Mesh(ball(14, 10), new THREE.MeshBasicMaterial({ color: '#ffdf94' })); this.lamp.scale.set(0.088, 0.103, 0.088); this.lamp.position.set(0, 0.3, 0.04); this.hats.lantern.add(this.lamp);
    for (const [id, k] of [['leaf', 1.1], ['flower', 1.7], ['party', 1.35], ['lantern', 1.15]]) { this.hats[id].scale.setScalar(k); this.hats[id].position.z = -0.02; }
    for (const id of ['leaf', 'flower']) { this.hats[id].position.set(0, 0.5, 0.06); this.back.add(this.hats[id]); } // these two grow out of the shell
    this.glow = new THREE.PointLight('#ffb347', 0, 5, 1.6); this.glow.position.set(0, 0.35, 0.1); this.hatSpot.add(this.glow);
    this.inner.add(this.body, this.back, this.head);
    this.dress({ shell: 'cobalt', hat: 'none' });
    this.update(0);
  }

  dress({ shell, hat }) {
    if (shell && shell !== this.shellId) {
      this.shellId = shell; this.shellMat.map?.dispose();
      const t = new THREE.CanvasTexture(paintShell(shell)); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
      this.shellMat.map = t; this.shellMat.needsUpdate = true;
      this.shellMat.emissiveMap = shell === 'night' ? t : null; this.shellMat.emissive.set(shell === 'night' ? '#6a6aa0' : '#000000');
    }
    if (hat !== undefined) { for (const id in this.hats) this.hats[id].visible = id === hat; this.glow.intensity = hat === 'lantern' ? 2.2 : 0; }
  }
  cheer() { this.hop = 1; }
  sleep(on, now = false) { this.wantTuck = on ? 1 : 0; if (now) this.tuck = this.wantTuck; }

  update(dt) {
    const t = (this.time += dt);
    this.tuck = damp(this.tuck, this.wantTuck, this.wantTuck > this.tuck ? 2.2 : 3.2, dt);
    this.hop = Math.max(0, this.hop - dt / 1.1);
    if ((this.nextLook -= dt) < 0) { this.nextLook = 1.8 + Math.random() * 3.5; this.wantLook = this.moving > 0.3 ? (Math.random() - 0.5) * 0.4 : (Math.random() - 0.35) * 1.5; }
    this.look = damp(this.look, this.wantLook, 3.5, dt);
    if ((this.blink -= dt) < -0.16) this.blink = 2 + Math.random() * 4;

    const awake = 1 - this.tuck, crawl = Math.sin(t * 5.2) * this.moving, breath = Math.sin(t * 1.7);
    const joy = Math.sin(this.hop * Math.PI) * (0.75 + 0.25 * Math.sin(t * 16)), lift = 0.02 * breath + 0.16 * joy + 0.02 * crawl, long = 1 + 0.07 * crawl - 0.04 * joy;
    const P = this.body.geometry.attributes.position, yaw = this.look * 0.5 * awake;
    const at = s => { // the line down the middle of the body
      const q = smooth(0.6, 1, s), z = lerp(-0.74, 0.3, clamp(s / 0.68)) * long + Math.sin(q * 1.25) * 0.24, bend = q * q * yaw;
      return [Math.sin(bend) * 0.26, q * q * (3 - 2 * q) * (0.34 + lift) + 0.095 * (1 - q), z - (1 - Math.cos(bend)) * 0.1];
    };
    const wide = s => (0.03 + 0.2 * smooth(0, 0.4, s)) * (1 - 0.33 * smooth(0.55, 0.8, s)) - 0.03 * smooth(0.8, 0.95, s);
    const tall = s => (0.02 + 0.12 * smooth(0, 0.35, s)) - 0.02 * smooth(0.75, 0.95, s);
    const hx = 0, hy = 0.13, hz = -0.08; // where the body goes when it tucks in
    let v = 0;
    for (let i = 0; i <= RINGS; i++) {
      const s = i / RINGS, a = at(Math.max(0, s - 0.02)), b = at(Math.min(1, s + 0.02)), c = at(s);
      const ty = b[1] - a[1], tz = b[2] - a[2], tx = b[0] - a[0], m = Math.hypot(tx, ty, tz) || 1, round = Math.sqrt(clamp(1 - Math.pow(clamp((s - 0.87) / 0.13), 2))) * Math.sqrt(clamp(s / 0.05));
      const uy = tz / m, uz = -ty / m, w = wide(s) * round, h = tall(s) * round, foot = 1 - smooth(0.6, 0.78, s);
      for (let k = 0; k <= SIDES; k++) {
        const an = k / SIDES * TAU, sx = Math.cos(an), sy = Math.sin(an);
        let x = c[0] + sx * w, y = c[1] + sy * h * uy, z = c[2] + sy * h * uz;
        if (foot > 0) {
          const low = clamp(-sy + 0.15) * foot;
          x += sx * w * low * (0.42 + 0.09 * Math.sin(s * 34 - t * 9) * (0.25 + this.moving)); y = lerp(y, Math.max(0.006, y * (1 - low)), foot);
        }
        P.setXYZ(v++, lerp(x, hx + (x - hx) * 0.45, this.tuck), lerp(y, hy + (y - hy) * 0.35, this.tuck), lerp(z, hz + (z - hz) * 0.3, this.tuck));
      }
    }
    P.needsUpdate = true; this.body.geometry.computeVertexNormals();

    const big = this.size, squash = 1 + 0.02 * breath * awake + 0.03 * this.tuck * breath;
    this.plug.visible = this.tuck > 0.4;
    this.back.position.set(0.0, lerp(0.45 + 0.015 * crawl + 0.05 * joy, 0.4, this.tuck) + (big - 1) * 0.42, lerp(-0.2 - 0.02 * crawl, -0.1, this.tuck));
    this.back.rotation.x = lerp(-0.02 + 0.035 * crawl - 0.1 * joy, 0.22, this.tuck);
    this.back.scale.set(big, big * squash, big);

    const H = at(0.95);
    this.head.position.set(H[0], H[1] + 0.02, H[2] + 0.03);
    this.head.rotation.set(-0.12 * joy + 0.05 * breath * 0.5, yaw * 1.5, 0.05 * Math.sin(t * 0.9));
    this.head.scale.setScalar(Math.max(0.001, 1 - smooth(0.15, 0.75, this.tuck)));
    this.head.position.lerp(new THREE.Vector3(hx, hy + 0.05, 0.12), this.tuck);
    this.head.visible = this.tuck < 0.8;
    const lid = this.blink < 0 ? 1 : 0;
    for (const { side, stalk, eye, lid: L } of this.eyes) {
      const sway = 0.02 * Math.sin(t * 1.9 + side) + 0.035 * joy * side, y0 = 0.08;
      const tip = new THREE.Vector3(side * (0.14 + 0.01 * breath) + sway, y0 + 0.2 + 0.05 * joy + 0.012 * Math.sin(t * 2.3 + side * 2), 0.05 + 0.02 * crawl), base = new THREE.Vector3(side * 0.075, y0, 0.045);
      stalk.position.copy(base); stalk.scale.y = tip.distanceTo(base); stalk.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tip.clone().sub(base).normalize());
      eye.position.copy(tip); eye.rotation.set(-0.02, this.look * 0.35, 0);
      L.rotation.x = lerp(-1.25, 0.95, lid); // rolls down over the eye
    }
    this.smile.scale.set(1 + 0.4 * joy, 1 + 0.7 * joy, 1);
  }
}
