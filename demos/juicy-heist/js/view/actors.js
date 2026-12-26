// Who and what stands on the planet. Everything is modelled here from simple shapes.
import { THREE, ball, bake, cone, lathe, paint, part, pill, softBox, torus, tube } from './kit.js';

const INK = '#2a2430', CREAM = '#fff3dc', GREY = '#9a9daa', DARK = '#3b3844', STEEL = '#c3ced3', STEEL2 = '#93a3ab';
const shadow = (m) => { m.castShadow = true; return m; };
const mesh = (parts, mat) => shadow(new THREE.Mesh(bake(parts), mat || paint()));

export function raccoon() {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const torso = mesh([
    part(ball(0.4), GREY, { at: [0, 0.5, 0], size: [1, 1.05, 0.95] }),
    part(ball(0.3, 28, 20), CREAM, { at: [0, 0.46, 0.15], size: [0.9, 1, 0.85] }),
    part(torus(0.3, 0.085), '#e8384f', { at: [0, 0.79, 0.02], rot: [Math.PI / 2 + 0.12, 0, 0] }),
  ]);
  const head = mesh([
    part(ball(0.42, 44, 34), GREY, { size: [1.12, 0.92, 1], fn: (x, y, z) => (z > 0.13 && Math.abs(y - 0.0) < 0.13 && Math.abs(x) > 0.05 ? DARK : z > 0.2 && y > 0.13 && y < 0.24 ? CREAM : null) }),
    part(ball(0.19), CREAM, { at: [0, -0.1, 0.36], size: [1.05, 0.8, 0.9] }),
    part(ball(0.065), INK, { at: [0, -0.04, 0.54] }),
    part(cone(0.17, 0.26, 10), GREY, { at: [-0.31, 0.36, -0.02], rot: [0, 0, 0.45], size: [1, 1, 0.6] }),
    part(cone(0.17, 0.26, 10), GREY, { at: [0.31, 0.36, -0.02], rot: [0, 0, -0.45], size: [1, 1, 0.6] }),
    part(cone(0.1, 0.17, 10), DARK, { at: [-0.31, 0.35, 0.035], rot: [0, 0, 0.45], size: [1, 1, 0.6] }),
    part(cone(0.1, 0.17, 10), DARK, { at: [0.31, 0.35, 0.035], rot: [0, 0, -0.45], size: [1, 1, 0.6] }),
    part(ball(0.095), '#ffffff', { at: [-0.17, 0.03, 0.355] }), part(ball(0.095), '#ffffff', { at: [0.17, 0.03, 0.355] }),
    part(ball(0.052), INK, { at: [-0.16, 0.03, 0.42] }), part(ball(0.052), INK, { at: [0.16, 0.03, 0.42] }),
  ]);
  head.position.y = 1.08;
  const tail = [];
  let at = body;
  for (let i = 0; i < 7; i++) {
    const s = mesh([part(ball([0.17, 0.215, 0.25, 0.265, 0.255, 0.22, 0.165][i], 14, 10), i % 2 ? DARK : '#b9bcc8', { size: [1, 1, 0.95] })]);
    const j = new THREE.Group();
    j.position.set(0, i ? 0 : 0.34, i ? -0.215 : -0.32);
    j.add(s); at.add(j); at = j; tail.push(j);
  }
  const limb = (r, l, c, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); g.add(mesh([part(pill(r, l), c, { at: [0, -l / 2, 0] }), part(ball(r * 1.25), DARK, { at: [0, -l - 0.02, 0.03] })])); body.add(g); return g; };
  const legs = [limb(0.1, 0.16, DARK, -0.17, 0.27, 0), limb(0.1, 0.16, DARK, 0.17, 0.27, 0)];
  const arms = [limb(0.08, 0.2, GREY, -0.36, 0.68, 0.04), limb(0.08, 0.2, GREY, 0.36, 0.68, 0.04)];
  body.add(torso, head);
  let gait = 0;
  return {
    root, body, head,
    /** go 0..1 how fast, happy 0..1 cheering */
    move(dt, t, go, happy = 0) {
      gait += dt * 17 * go;
      const s = Math.sin(gait), k = go;
      legs[0].rotation.x = s * 0.95 * k; legs[1].rotation.x = -s * 0.95 * k;
      arms[0].rotation.set(-s * 0.8 * k - happy * 2.7, 0, -0.35 - happy * 0.4); arms[1].rotation.set(s * 0.8 * k - happy * 2.7, 0, 0.35 + happy * 0.4);
      body.position.y = Math.abs(Math.cos(gait)) * 0.09 * k + happy * Math.abs(Math.sin(t * 9)) * 0.3;
      body.rotation.set(0.26 * k, 0, s * 0.09 * k);
      head.rotation.set(-0.16 * k, Math.sin(t * 1.3) * 0.22 * (1 - k), -s * 0.06 * k);
      tail.forEach((j, i) => { j.rotation.set((i ? 0.2 : 0.12) - 0.07 * k + Math.sin(t * 3 + i) * 0.03, Math.sin(t * (2.2 + k * 6) - i * 0.7) * (0.12 + 0.14 * k), 0); });
    },
  };
}

export function bin() {
  const root = new THREE.Group();
  const ribs = [0.2, 0.5, 0.8].map((y) => part(torus(0.535 + y * 0.06, 0.035), STEEL2, { at: [0, y, 0], rot: [Math.PI / 2, 0, 0] }));
  const can = mesh([
    part(tube(0.6, 0.52, 1.02, 24), STEEL, { at: [0, 0.51, 0], sharp: true, fn: (x, y, z) => (Math.floor((Math.atan2(x, z) / Math.PI) * 9 + 9) % 2 ? STEEL : '#b4c2c8') }), ...ribs,
    part(torus(0.12, 0.03, 12), STEEL2, { at: [0.6, 0.68, 0], rot: [0, Math.PI / 2, 0] }), part(torus(0.12, 0.03, 12), STEEL2, { at: [-0.6, 0.68, 0], rot: [0, Math.PI / 2, 0] }),
    part(ball(0.085), '#ffffff', { at: [-0.14, 1.03, 0.5] }), part(ball(0.085), '#ffffff', { at: [0.14, 1.03, 0.5] }),
    part(ball(0.046), INK, { at: [-0.13, 1.03, 0.57] }), part(ball(0.046), INK, { at: [0.13, 1.03, 0.57] }),
  ]);
  const lid = mesh([
    part(tube(0.66, 0.66, 0.1, 24), STEEL, {}), part(lathe([[0.64, 0], [0.5, 0.12], [0.2, 0.18], [0, 0.19]], 24), '#d6dfe2', { at: [0, 0.04, 0] }),
    part(torus(0.13, 0.035, 12, Math.PI), STEEL2, { at: [0, 0.2, 0] }),
  ]);
  lid.position.y = 1.13;
  root.add(can, lid);
  return { root, can, lid };
}

const foot = (x) => part(ball(0.15), INK, { at: [x, 0.07, 0.07], size: [0.9, 0.55, 1.3] });
export function guard(kind) {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  let lamp;
  if (kind === 'mill') {
    const W = '#b9743c', W2 = '#8a4f26', W3 = '#d08f52';
    body.add(mesh([
      part(lathe([[0, 0], [0.56, 0], [0.58, 0.12], [0.42, 0.34], [0.36, 0.7], [0.48, 1.0], [0.5, 1.12], [0.34, 1.2]], 20), W, { fn: (x, y) => (y < 0.14 ? W2 : y > 0.95 ? W3 : W) }),
      part(tube(0.42, 0.42, 0.1, 20), STEEL, { at: [0, 1.24, 0] }),
      part(ball(0.46), W, { at: [0, 1.56, 0], size: [1, 0.78, 1], fn: (x, y) => (y > 0.25 ? W3 : W) }), part(ball(0.12), STEEL2, { at: [0, 1.98, 0] }),
      part(tube(0.17, 0.2, 0.2, 14), INK, { at: [0, 1.56, 0.42], rot: [Math.PI / 2, 0, 0] }),
    ]));
    lamp = [0, 1.56, 0.53, 0.15];
  } else if (kind === 'mustard') {
    const Y = '#f8bd17', Y2 = '#dc9400';
    body.add(mesh([
      part(lathe([[0, 0.1], [0.4, 0.1], [0.45, 0.2], [0.45, 0.92], [0.4, 1.06], [0.27, 1.14], [0.27, 1.22]], 22), Y),
      part(tube(0.455, 0.455, 0.36, 22, true), CREAM, { at: [0, 0.44, 0], size: [1.01, 1, 1.01] }),
      part(tube(0.31, 0.31, 0.13, 18), Y2, { at: [0, 1.24, 0] }), part(cone(0.23, 0.52, 16), Y2, { at: [0, 1.53, 0.07], rot: [0.28, 0, 0] }),
      part(tube(0.19, 0.22, 0.16, 16), INK, { at: [0, 0.84, 0.42], rot: [Math.PI / 2, 0, 0] }), foot(-0.2), foot(0.2),
    ]));
    lamp = [0, 0.84, 0.51, 0.165];
  } else {
    const K = '#d4212c', K2 = '#a81420';
    body.add(mesh([
      part(lathe([[0, 0.1], [0.38, 0.1], [0.43, 0.2], [0.43, 0.86], [0.34, 1.1], [0.2, 1.34], [0.19, 1.56]], 8), K),
      part(tube(0.44, 0.44, 0.34, 8, true), CREAM, { at: [0, 0.42, 0], size: [1.01, 1, 1.01] }), part(tube(0.25, 0.25, 0.2, 14), '#fbfbf7', { at: [0, 1.66, 0] }),
      part(tube(0.19, 0.22, 0.16, 16), INK, { at: [0, 0.8, 0.39], rot: [Math.PI / 2, 0, 0] }),
      part(softBox(0.62, 0.1, 0.12, 0.04), K2, { at: [-0.0, 1.03, 0.41], rot: [0.2, 0, 0] }), part(softBox(0.3, 0.11, 0.13, 0.04), INK, { at: [-0.15, 1.05, 0.44], rot: [0.2, 0, -0.42] }), part(softBox(0.3, 0.11, 0.13, 0.04), INK, { at: [0.15, 1.05, 0.44], rot: [0.2, 0, 0.42] }),
      foot(-0.2), foot(0.2),
    ]));
    lamp = [0, 0.8, 0.49, 0.165];
  }
  const eye = new THREE.Mesh(new THREE.CircleGeometry(lamp[3], 18), new THREE.MeshBasicMaterial({ color: kind === 'ketchup' ? '#ff8a78' : '#fffbe0' }));
  eye.position.set(lamp[0], lamp[1], lamp[2]);
  body.add(eye);
  return { root, body, eye, kind };
}

/** What a guard shows over its head: "!" when it sees you, "?" when it wonders about the bin, stars when knocked out. */
export function sign(text, back, ink) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = back; x.beginPath(); x.arc(64, 64, 58, 0, 7); x.fill();
  x.fillStyle = ink; x.font = '92px Shrikhand, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 62, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.renderOrder = 9; s.scale.setScalar(0.85); s.visible = false;
  return s;
}

const UMB = [['#ff5a5f', '#fff3dc'], ['#1f9fd8', '#fff3dc'], ['#ffc928', '#f0592a'], ['#8d5bd6', '#ffd9ec'], ['#23b26d', '#fff3dc']];
export function umbrella(i) {
  const [a, b] = UMB[i % UMB.length];
  const root = new THREE.Group();
  const top = mesh([
    part(cone(0.92, 0.46, 16), a, { at: [0, 2.42, 0], sharp: true, fn: (x, y, z) => (Math.floor(((Math.atan2(x, z) + Math.PI) / (Math.PI * 2)) * 8 + 0.02) % 2 ? a : b) }), part(ball(0.07), '#d9a35b', { at: [0, 2.7, 0] }),
  ], paint({ side: THREE.DoubleSide }));
  const stick = mesh([part(tube(0.05, 0.035, 2.7, 8), '#d9a35b', { at: [0, 1.3, 0] }), part(ball(0.27), '#7d9a2c', { at: [0, 0.34, 0], size: [1, 1.15, 1] }), part(ball(0.1), '#d8412f', { at: [0, 0.34, 0.2] })]);
  root.add(top, stick);
  return { root, top };
}

export function teacup() {
  const root = new THREE.Group();
  const saucer = mesh([
    part(lathe([[0, 0.05], [0.7, 0.05], [1.25, 0.24], [1.3, 0.3], [1.22, 0.3], [0.66, 0.13], [0, 0.13]], 28), '#fffaf0', {}),
    ...Array.from({ length: 10 }, (_, i) => part(ball(0.075), i % 2 ? '#ff5a5f' : '#1f9fd8', { at: [Math.sin((i * Math.PI) / 5) * 1.1, 0.27, Math.cos((i * Math.PI) / 5) * 1.1], size: [1, 0.6, 1] })),
  ], paint({ side: THREE.DoubleSide }));
  const cup = mesh([
part(lathe([[0, 0.14], [0.36, 0.14], [0.4, 0.2], [0.62, 0.42], [0.7, 0.62], [0.745, 0.8], [0.76, 0.92], [0.7, 0.92]], 26), '#fffaf0', { sharp: true, fn: (x, y) => (y > 0.62 && y < 0.8 ? '#1f9fd8' : null) }),
    part(lathe([[0.7, 0.92], [0.56, 0.46], [0, 0.3]], 26), '#f1e7d2'),
    part(torus(0.2, 0.055, 16), '#fffaf0', { at: [0.84, 0.58, 0] }),
  ], paint({ side: THREE.DoubleSide }));
  root.add(saucer, cup);
  return { root, saucer, cup };
}

const LABELS = [['#ff5a5f', '#fff3dc'], ['#1f9fd8', '#ffe27a'], ['#23b26d', '#fff3dc'], ['#f0862a', '#fff3dc']];
export const blockShapes = {
  cube: () => bake([part(softBox(1.0, 0.95, 1.0, 0.13), '#fffdf6', { at: [0, 0.46, 0], fn: (x, y, z, i) => ((i * 7919) % 23 === 0 ? '#e9e6da' : null) })]),
  tin: () => {
    const [a, b] = LABELS[0];
    return bake([
      part(tube(0.7, 0.7, 1.2, 24), STEEL, { at: [0, 0.6, 0] }), part(tube(0.712, 0.712, 0.84, 24, true), a, { at: [0, 0.6, 0], fn: (x, y) => a }),
      part(tube(0.72, 0.72, 0.16, 24, true), b, { at: [0, 0.6, 0] }),
      part(torus(0.69, 0.045), STEEL2, { at: [0, 1.2, 0], rot: [Math.PI / 2, 0, 0] }), part(torus(0.69, 0.045), STEEL2, { at: [0, 0.04, 0], rot: [Math.PI / 2, 0, 0] }), part(torus(0.4, 0.02), STEEL2, { at: [0, 1.21, 0], rot: [Math.PI / 2, 0, 0] }),
    ]);
  },
  cork: () => bake([part(tube(0.42, 0.36, 0.95, 18), '#cf9b62', { at: [0, 0.47, 0], fn: (x, y, z, i) => ((i * 5381) % 9 === 0 ? '#a87340' : null) })]),
};
export const forkShape = () => bake([
  ...[-0.17, 0, 0.17].flatMap((x) => [part(tube(0.045, 0.05, 0.72, 8), STEEL, { at: [x, 0.86, 0] }), part(cone(0.045, 0.16, 8), '#eef4f6', { at: [x, 1.3, 0] })]),
  part(softBox(0.48, 0.24, 0.1, 0.05), STEEL, { at: [0, 0.46, 0] }), part(tube(0.07, 0.07, 0.6, 8), STEEL2, { at: [0, 0.1, 0] }),
]);
export const pipShape = () => bake([part(ball(0.17, 10, 8), '#ffd84a', { size: [0.75, 1.25, 0.5] }), part(ball(0.06, 8, 6), '#fff7cf', { at: [-0.03, 0.06, 0.07] })]);
