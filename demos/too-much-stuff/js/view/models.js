// The scooter, the people, the stuff, and what stands beside the road. All from simple shapes, painted like a food stall banner.
import { THREE, bake, ball, box, cone, crowd, glow, lathe, mesh, part, pill, ring, slab, soft, tube } from './kit.js';

const C = { pink: '#ff2e7e', red: '#ea2a2a', yel: '#ffd21f', grn: '#17a84a', blu: '#2456e0', sky: '#35b8f0', org: '#ff8a1f', cream: '#fff6e0', wood: '#c98a4b', bark: '#7c4a2a', ink: '#221c3c', grey: '#aeb6c6', steel: '#d6dde8', leaf: '#2fae3f', leaf2: '#128a3c', teal: '#17b3a3', lil: '#a06be8' };
const SKIN = ['#b87a50', '#cf9264', '#e0aa7c', '#c4875a'], P2 = Math.PI / 2;
const grp = (...o) => { const g = new THREE.Group(); g.add(...o); return g; };
const put = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; return o; };

/** Somebody. They look towards +z. sit: legs forward. arms: 'up', 'wave' or 'lap'. */
export function person({ shirt = C.pink, cloth = C.blu, skin = 1, hat = '', hair = C.ink, sit = false, arms = 'lap', small = 1 } = {}) {
  const sk = SKIN[skin % 4], root = new THREE.Group(), y0 = sit ? 0.12 : 0.42;
  const body = [part(pill(0.17, 0.2), shirt, { at: [0, y0 + 0.24, 0] })];
  if (sit) body.push(part(pill(0.085, 0.22), cloth, { at: [-0.1, 0.12, 0.2], rot: [P2, 0, 0] }), part(pill(0.085, 0.22), cloth, { at: [0.1, 0.12, 0.2], rot: [P2, 0, 0] }), part(ball(0.08, 8, 6), sk, { at: [-0.1, 0.1, 0.4] }), part(ball(0.08, 8, 6), sk, { at: [0.1, 0.1, 0.4] }));
  else body.push(part(tube(0.19, 0.22, 0.42, 12), cloth, { at: [0, 0.27, 0], fn: (x, y) => (y < -0.13 ? C.yel : null) }), part(ball(0.08, 8, 6), sk, { at: [-0.09, 0.05, 0.05] }), part(ball(0.08, 8, 6), sk, { at: [0.09, 0.05, 0.05] }));
  root.add(mesh(body));
  const head = [part(ball(0.21), sk), part(ball(0.215), hair, { at: [0, 0.035, -0.035], size: [1.02, 1, 1] }), part(ball(0.032, 6, 5), C.ink, { at: [-0.075, -0.01, 0.2] }), part(ball(0.032, 6, 5), C.ink, { at: [0.075, -0.01, 0.2] }), part(ring(0.05, 0.014, 8, Math.PI), C.ink, { at: [0, -0.065, 0.19], rot: [0, 0, Math.PI] })];
  if (hat === 'cone') head.push(part(cone(0.36, 0.2, 16), '#e9c77b', { at: [0, 0.2, 0] }));
  if (hat === 'cap') head.push(part(ball(0.225), C.red, { at: [0, 0.07, 0], size: [1, 0.75, 1] }), part(box(0.24, 0.03, 0.18), C.red, { at: [0, 0.08, 0.24] }));
  if (hat === 'bun') head.push(part(ball(0.11, 8, 6), hair, { at: [0, 0.23, -0.06] }), part(ring(0.055, 0.013, 10), C.ink, { at: [-0.08, -0.01, 0.21] }), part(ring(0.055, 0.013, 10), C.ink, { at: [0.08, -0.01, 0.21] }));
  if (hat === 'scarf') head.push(part(ball(0.235), C.teal, { at: [0, 0.02, -0.045], size: [1.03, 1.06, 1] }));
  const h = put(mesh(head), 0, y0 + 0.62, 0); root.add(h);
  const arm = (s) => { const a = new THREE.Group(); a.position.set(s * 0.19, y0 + 0.36, 0); a.add(mesh([part(pill(0.055, 0.22, 8), shirt, { at: [0, -0.13, 0] }), part(ball(0.066, 8, 6), sk, { at: [0, -0.29, 0] })])); root.add(a); return a; };
  const L = arm(-1), R = arm(1);
  if (arms === 'up') { L.rotation.z = 2.85; R.rotation.z = -2.85; } else if (arms === 'lap') { L.rotation.set(-0.9, 0, 0.2); R.rotation.set(-0.9, 0, -0.2); } else { L.rotation.z = -0.3; R.rotation.z = -2.6; }
  root.scale.setScalar(small);
  return { root, head: h, L, R, tick(t, lean = 0, k = 0) { h.rotation.z = -lean * 1.4 + Math.sin(t * 2 + k) * 0.05; if (arms === 'wave') R.rotation.z = -2.6 + Math.sin(t * 9 + k) * 0.35; if (arms === 'up') h.rotation.x = -0.2; } };
}

export function scooter(paint1 = C.sky, shirt = C.pink, look = {}) {
  paint1 = look.a || paint1; shirt = look.s || shirt; const f = { fn: look.fn, fine: 0.085 };
  const root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt);
  const wheel = () => mesh([part(ring(0.25, 0.1, 18), C.ink, { rot: [0, P2, 0] }), part(tube(0.17, 0.17, 0.12, 12), C.steel, { rot: [0, 0, P2] })]);
  const back = put(wheel(), 0, 0.33, 0.42), front = put(wheel(), 0, 0.33, -0.92);
  tilt.add(back, front, mesh([
    part(ball(0.4, 16, 12), paint1, { at: [0, 0.6, 0.34], size: [0.92, 0.72, 1.25], ...f }), part(soft(0.52, 0.12, 0.75, 0.05), paint1, { at: [0, 0.36, -0.35], ...f }),
    part(soft(0.62, 0.72, 0.14, 0.07), paint1, { at: [0, 0.75, -0.72], rot: [0.2, 0, 0], ...f }), part(soft(0.5, 0.14, 0.7, 0.06), C.bark, { at: [0, 0.88, -0.02] }),
    part(soft(1.15, 0.08, 0.85, 0.04), look.b || C.yel, { at: [0, 0.94, 0.32] }), part(ball(0.09, 10, 8), C.red, { at: [0, 0.66, 0.84] }), part(soft(0.34, 0.2, 0.04, 0.02), C.cream, { at: [0, 0.44, 0.83] }),
    part(tube(0.05, 0.05, 0.8, 8), C.steel, { at: [0, 1.17, -0.75], rot: [0, 0, P2] }), part(tube(0.07, 0.09, 0.55, 8), C.steel, { at: [0.3, 0.3, 0.62], rot: [P2 - 0.15, 0, 0] }),
    part(ball(0.09, 8, 6), C.steel, { at: [-0.4, 1.42, -0.72] }), part(ball(0.09, 8, 6), C.steel, { at: [0.4, 1.42, -0.72] }),
  ]));
  // the rider, seen from behind
  const rider = new THREE.Group(); rider.position.set(0, 0.93, -0.28);
  rider.add(mesh([part(pill(0.21, 0.26), shirt, { at: [0, 0.32, 0], rot: [-0.12, 0, 0] }), part(pill(0.1, 0.3), C.blu, { at: [-0.2, 0.0, -0.16], rot: [P2 - 0.5, 0, 0] }), part(pill(0.1, 0.3), C.blu, { at: [0.2, 0.0, -0.16], rot: [P2 - 0.5, 0, 0] }), part(pill(0.065, 0.36), shirt, { at: [-0.29, 0.36, -0.24], rot: [P2 - 0.35, 0, -0.2] }), part(pill(0.065, 0.36), shirt, { at: [0.29, 0.36, -0.24], rot: [P2 - 0.35, 0, 0.2] })]));
  const head = put(mesh([part(ball(0.27, 16, 12), look.h || C.yel, { fn: (x, y) => (Math.abs(x) < 0.05 ? look.hs || C.red : null) }), part(ball(0.2), SKIN[1], { at: [0, -0.08, -0.08] })]), 0, 0.82, -0.05);
  if (look.top) head.add(look.top()); if (look.back) { const b = look.back('scooter'); b.userData.back = true; tilt.add(b); }
  rider.add(head); tilt.add(rider);
  return { root, tilt, rider, head, wheels: [back, front] };
}

const tyre = (r = 0.3, w = 0.1) => mesh([part(ring(r - 0.05, w, 18), C.ink, { rot: [0, P2, 0] }), part(tube(r * 0.62, r * 0.62, 0.14, 12), C.steel, { rot: [0, 0, P2] })]);
const driver = (y, z, look) => { const s = scooter(undefined, undefined, look); s.rider.position.set(0, y, z); return s; };
/** Three wheels and a flat bed. */
export function cart(look = {}) {
  const f = { fn: look.fn, fine: 0.11 };
  const root = new THREE.Group(), tilt = new THREE.Group(), s = driver(0.95, -0.95, look); root.add(tilt);
  const w = [put(tyre(), 0, 0.33, -1.5), put(tyre(), -0.82, 0.33, 0.42), put(tyre(), 0.82, 0.33, 0.42)];
  tilt.add(...w, s.rider, mesh([part(soft(1.95, 0.2, 1.7, 0.06), look.a || C.grn, { at: [0, 0.86, 0.32], ...f }), part(soft(2.05, 0.1, 1.8, 0.04), look.b || C.yel, { at: [0, 0.95, 0.32] }), part(soft(0.5, 0.3, 1.0, 0.1), look.a || C.grn, { at: [0, 0.72, -0.95], ...f }), part(soft(0.6, 0.75, 0.16, 0.07), look.a || C.grn, { at: [0, 0.78, -1.32], rot: [0.2, 0, 0], ...f }), part(tube(0.05, 0.05, 0.9, 8), C.steel, { at: [0, 1.2, -1.35], rot: [0, 0, P2] }), part(soft(1.6, 0.22, 0.04, 0.02), C.cream, { at: [0, 0.78, 1.19] }), part(ball(0.08, 8, 6), C.red, { at: [-0.85, 0.8, 1.2] }), part(ball(0.08, 8, 6), C.red, { at: [0.85, 0.8, 1.2] })]));
  if (look.back) tilt.add(look.back('cart'));
  return { root, tilt, rider: s.rider, head: s.head, wheels: w };
}
/** A little open truck. */
export function pickup(look = {}) {
  const f = { fn: look.fn, fine: 0.11 };
  const root = new THREE.Group(), tilt = new THREE.Group(), s = driver(0.98, -1.1, look); root.add(tilt);
  const w = [[-0.88, -1.6], [0.88, -1.6], [-0.88, 0.75], [0.88, 0.75]].map(([x, z]) => put(tyre(0.36, 0.13), x, 0.38, z)); s.rider.scale.setScalar(0.92);
  tilt.add(...w, s.rider, mesh([part(soft(1.95, 0.5, 4.0, 0.14), look.a || C.red, { at: [0, 0.68, -0.4], ...f }), part(soft(1.8, 0.45, 1.0, 0.14), look.a || C.red, { at: [0, 1.0, -1.95], ...f }), part(soft(1.7, 0.6, 0.1, 0.04), '#bfeaff', { at: [0, 1.45, -1.55], rot: [0.25, 0, 0] }), part(soft(2.0, 0.12, 2.0, 0.04), look.b || C.yel, { at: [0, 0.94, 0.5] }), part(soft(0.12, 0.35, 2.0, 0.04), look.a || C.red, { at: [-0.97, 1.05, 0.5], ...f }), part(soft(0.12, 0.35, 2.0, 0.04), look.a || C.red, { at: [0.97, 1.05, 0.5], ...f }), part(soft(1.5, 0.3, 0.05, 0.02), C.cream, { at: [0, 0.7, 1.62] }), part(ball(0.1, 8, 6), C.yel, { at: [-0.85, 0.7, 1.6] }), part(ball(0.1, 8, 6), C.yel, { at: [0.85, 0.7, 1.6] })]));
  if (look.back) tilt.add(look.back('pickup'));
  return { root, tilt, rider: s.rider, head: s.head, wheels: w };
}
export const VEHICLE = { scooter, cart, pickup };

const stripes = (a, b, w, axis = 0) => (...p) => (Math.floor(p[axis] / w + 100) % 2 ? a : b);
const hen = (c = '#ffffff') => mesh([part(ball(0.16, 10, 8), c, { size: [0.9, 0.95, 1.15] }), part(ball(0.095, 8, 6), c, { at: [0, 0.17, 0.12] }), part(cone(0.035, 0.09, 6), C.org, { at: [0, 0.16, 0.24], rot: [P2, 0, 0] }), part(ball(0.045, 6, 5), C.red, { at: [0, 0.27, 0.11], size: [0.6, 1, 1.4] }), part(ball(0.02, 5, 4), C.ink, { at: [-0.06, 0.2, 0.19] }), part(ball(0.02, 5, 4), C.ink, { at: [0.06, 0.2, 0.19] }), part(cone(0.08, 0.2, 6), c, { at: [0, 0.1, -0.2], rot: [-0.9, 0, 0] })]);

/** Every thing you can carry. root stands on y = 0; tick(t, lean, info) keeps it alive. */
export const MAKE = {
  rice: () => ({ root: mesh([part(soft(1.35, 0.6, 0.95, 0.24), C.cream, { at: [0, 0.3, 0] }), part(soft(0.62, 0.3, 0.05, 0.02), C.red, { at: [0, 0.3, 0.47] }), part(soft(0.34, 0.09, 0.03, 0.01), C.cream, { at: [0, 0.3, 0.5] }), part(cone(0.11, 0.2, 6), C.cream, { at: [-0.72, 0.36, 0], rot: [0, 0, P2] }), part(cone(0.11, 0.2, 6), C.cream, { at: [0.72, 0.36, 0], rot: [0, 0, -P2] })]) }),
  mattress: () => ({ root: mesh([part(soft(2.1, 0.46, 1.1, 0.16), C.cream, { at: [0, 0.27, 0] }), ...[-0.78, -0.26, 0.26, 0.78].map((x) => part(soft(0.27, 0.55, 1.17, 0.13), C.sky, { at: [x, 0.275, 0] }))]) }),
  hens: () => {
    const r = new THREE.Group(), parts = [part(soft(1.15, 0.1, 0.85, 0.04), C.wood, { at: [0, 0.05, 0] }), part(soft(1.15, 0.09, 0.85, 0.04), C.wood, { at: [0, 0.95, 0] })];
    for (const x of [-0.53, -0.18, 0.18, 0.53]) for (const z of [-0.38, 0.38]) parts.push(part(tube(0.032, 0.032, 0.9, 6), '#e0a85c', { at: [x, 0.5, z] }));
    r.add(mesh(parts)); const a = put(hen(), -0.24, 0.27, 0.1, 0.2), b = put(hen('#e08a3a'), 0.26, 0.27, 0.12, -0.3); r.add(a, b);
    return { root: r, tick(t, l, i) { const w = i.flap > 0 ? 1 : 0; a.position.y = 0.27 + Math.abs(Math.sin(t * (5 + w * 16))) * (0.05 + w * 0.2); b.position.y = 0.27 + Math.abs(Math.sin(t * (6 + w * 17) + 1)) * (0.05 + w * 0.2); a.rotation.z = Math.sin(t * 30) * 0.4 * w; } };
  },
  bath: () => {
    const r = new THREE.Group();
    r.add(mesh([part(lathe([[0, 0.1], [0.5, 0.1], [0.68, 0.3], [0.76, 0.82], [0.83, 0.88], [0.78, 0.9], [0.68, 0.82], [0.6, 0.4], [0, 0.3]], 20), '#ffd3e4', { size: [1.12, 1, 0.78] }), ...[[-0.45, -0.25], [0.45, -0.25], [-0.45, 0.25], [0.45, 0.25]].map(([x, z]) => part(ball(0.09, 8, 6), C.yel, { at: [x, 0.07, z] }))]));
    const w = put(mesh([part(tube(0.7, 0.7, 0.05, 20), '#5ed0ff', { size: [1.1, 1, 0.76] })], { ink: false }), 0, 0.75, 0), d = put(mesh([part(ball(0.13, 10, 8), C.yel, { size: [1, 0.8, 1.2] }), part(ball(0.085, 8, 6), C.yel, { at: [0, 0.13, 0.08] }), part(cone(0.035, 0.08, 6), C.org, { at: [0, 0.12, 0.19], rot: [P2, 0, 0] })]), 0.2, 0.84, 0.1);
    r.add(w, d);
    return { root: r, tick(t, l) { w.rotation.z = -l * 1.1 + Math.sin(t * 4) * 0.05; d.position.x = Math.sin(t * 1.7) * 0.3; d.rotation.y = t * 0.8; d.position.y = 0.84 - d.position.x * Math.sin(w.rotation.z) * -1; } };
  },
  granny: () => {
    const r = new THREE.Group(), g = person({ shirt: C.lil, cloth: C.red, skin: 2, hat: 'bun', hair: '#e8e6ee', sit: true });
    r.add(mesh([part(soft(1.55, 0.36, 0.85, 0.12), C.grn, { at: [0, 0.2, 0.05] }), part(soft(1.55, 0.95, 0.26, 0.12), C.grn, { at: [0, 0.62, -0.32] }), part(soft(0.28, 0.6, 0.9, 0.11), '#37c566', { at: [-0.72, 0.4, 0.05] }), part(soft(0.28, 0.6, 0.9, 0.11), '#37c566', { at: [0.72, 0.4, 0.05] }), part(soft(1.6, 0.14, 0.34, 0.06), C.wood, { at: [0, 1.17, -0.3] })]));
    const ball2 = put(mesh([part(ball(0.13, 10, 8), C.pink, { fn: stripes(C.pink, '#ff77a8', 0.06, 1) })]), 0.42, 0.45, 0.25); g.root.position.set(-0.12, 0.36, 0.0); r.add(g.root, ball2);
    return { root: r, tick(t, l, i) { g.tick(t, l); g.L.rotation.x = -0.9 + Math.sin(t * 7) * 0.2; g.R.rotation.x = -0.9 - Math.sin(t * 7) * 0.2; ball2.rotation.z = t; } };
  },
  balloons: () => {
    const r = new THREE.Group(); r.add(mesh([part(soft(1.0, 0.45, 0.8, 0.05), C.wood, { at: [0, 0.23, 0] }), part(soft(1.03, 0.12, 0.83, 0.03), '#e8b878', { at: [0, 0.23, 0] })]));
    const all = [], col = [C.red, C.yel, C.pink, C.sky, C.grn, C.org, C.lil, C.red];
    col.forEach((c, k) => { const s = k % 2 ? 1 : -1, j = new THREE.Group(); j.position.set(s * 0.45, 0.4, 0); const x = s * (0.55 + (k >> 1) * 0.23), y = 1.5 + ((k * 7) % 4) * 0.36; const b = put(mesh([part(ball(0.3, 14, 10), c, { size: [0.9, 1.1, 0.9] }), part(cone(0.06, 0.08, 6), c, { at: [0, -0.35, 0] })]), x, y, ((k * 5) % 3 - 1) * 0.3); const l = Math.hypot(x, y); j.add(b, mesh([part(tube(0.012, 0.012, l - 0.3, 4), C.cream, { at: [x * 0.44, y * 0.42, 0], rot: [0, 0, -Math.atan2(x, y)] })], { ink: false, shade: false })); all.push(j); r.add(j); });
    return { root: r, tick(t, l, i) { const left = Math.ceil(((i?.left ?? 3) / 3) * 8); all.forEach((j, k) => { j.visible = k < left; j.rotation.z = -l * 0.8 + Math.sin(t * 1.6 + k) * 0.06; }); } };
  },
  pole: () => {
    const r = new THREE.Group(), b = person({ shirt: C.org, cloth: C.grn, skin: 0, hat: 'cap', sit: true, arms: 'wave' });
    r.add(mesh([part(soft(1.0, 0.36, 0.8, 0.05), C.sky, { at: [0, 0.18, 0] }), part(tube(0.05, 0.05, 1.05, 6), C.wood, { at: [-0.42, 0.55, -0.3] }), part(tube(0.05, 0.05, 1.05, 6), C.wood, { at: [0.42, 0.55, -0.3] }), part(soft(1.05, 0.08, 0.75, 0.03), C.wood, { at: [0, 1.06, -0.05] })])); b.root.position.set(0, 0.34, 0.25); b.root.scale.setScalar(0.82); r.add(b.root);
    const p = mesh([part(tube(0.045, 0.055, 1, 7), '#b9d15a', { at: [0, 0.5, 0], fn: (x, y) => (Math.floor((y + 9) * 9) % 3 ? null : '#8fae3a') })]); p.position.set(0.72, 0.5, 0.25); r.add(p);
    const y = mesh([part(tube(0.04, 0.04, 0.4, 6), '#b9d15a', { at: [-0.12, 0.15, 0], rot: [0, 0, 0.7] }), part(tube(0.04, 0.04, 0.4, 6), '#b9d15a', { at: [0.12, 0.15, 0], rot: [0, 0, -0.7] })]); r.add(y);
    return { root: r, tick(t, l, i) { b.tick(t, l, 2); const len = Math.max(1.6, i.above + 0.9 + (i.lift || 0)); p.scale.y = len; y.position.set(0.72, 0.5 + len, 0.25); } };
  },
  horn: () => {
    const r = new THREE.Group(); r.add(mesh([part(soft(1.0, 1.0, 0.7, 0.08), C.red, { at: [0, 0.5, -0.05] }), part(soft(1.04, 0.16, 0.74, 0.04), C.yel, { at: [0, 0.12, -0.05] })]));
    const hs = [-0.42, 0.42].map((x) => { const h = put(mesh([part(cone(0.42, 0.5, 16), C.steel, { at: [0, 0, 0.1], rot: [-P2, 0, 0] }), part(ball(0.13, 8, 6), C.ink, { at: [0, 0, 0.22] })]), x, 0.55, 0.45); r.add(h); return h; });
    return { root: r, tick(t, l, i) { const s = 1 + (i.honk > 0 ? Math.abs(Math.sin(t * 26)) * 0.35 : Math.sin(t * 8) * 0.03); hs.forEach((h) => h.scale.setScalar(s)); } };
  },
  monkey: () => {
    const r = new THREE.Group(), parts = [part(soft(1.25, 0.1, 0.9, 0.04), C.wood, { at: [0, 0.05, 0] }), part(soft(1.25, 0.1, 0.9, 0.04), C.wood, { at: [0, 1.55, 0] })];
    for (const x of [-0.56, 0.56]) for (const z of [-0.38, 0.38]) parts.push(part(tube(0.045, 0.045, 1.5, 6), C.bark, { at: [x, 0.8, z] }));
    parts.push(part(tube(0.26, 0.2, 0.32, 12), C.org, { at: [-0.12, 0.26, 0] }), part(tube(0.07, 0.1, 0.7, 8), '#a9c94b', { at: [-0.12, 0.7, 0] }));
    for (let k = 0; k < 6; k++) { const a = k * 1.05 + 0.3; parts.push(part(ball(0.3, 8, 6), k % 2 ? C.leaf : C.leaf2, { at: [-0.12 + Math.sin(a) * 0.45, 1.12 - (k % 2) * 0.1, Math.cos(a) * 0.4], rot: [Math.cos(a) * 0.7, 0, -Math.sin(a) * 0.7], size: [k % 2 ? 1.5 : 1.3, 0.16, 0.55] })); }
    parts.push(part(ball(0.1, 6, 5), C.yel, { at: [0.12, 0.9, 0.22], size: [0.5, 1.5, 0.5] }), part(ball(0.1, 6, 5), C.yel, { at: [0.02, 0.88, 0.26], size: [0.5, 1.5, 0.5] }));
    r.add(mesh(parts));
    const m = new THREE.Group(), F = '#8a5a3c', S = '#e9b98c';
    m.add(mesh([part(ball(0.2, 10, 8), F, { at: [0, -0.52, 0], size: [0.9, 1.15, 0.85] }), part(ball(0.19), F, { at: [0, -0.2, 0.04] }), part(ball(0.14), S, { at: [0, -0.22, 0.12] }), part(ball(0.07, 6, 5), S, { at: [-0.2, -0.19, 0.02] }), part(ball(0.07, 6, 5), S, { at: [0.2, -0.19, 0.02] }), part(ball(0.028, 5, 4), C.ink, { at: [-0.06, -0.18, 0.25] }), part(ball(0.028, 5, 4), C.ink, { at: [0.06, -0.18, 0.25] }), part(pill(0.045, 0.45, 6), F, { at: [-0.08, -0.05, 0] }), part(pill(0.045, 0.4, 6), F, { at: [0.3, -0.5, 0.05], rot: [0, 0, 0.9] }), part(ring(0.2, 0.032, 12, 4), F, { at: [0.02, -0.75, -0.2], rot: [0, 0.6, 1] })]));
    m.position.set(0.74, 1.62, 0.38); r.add(m);
    return { root: r, tick(t, l, i) { m.rotation.z = -l * 1.5 + Math.sin(t * 2.4) * 0.22 + (i.grab > 0 ? Math.sin(t * 22) * 0.6 : 0); } };
  },
  stall: () => {
    const r = new THREE.Group(), s = person({ shirt: C.cream, cloth: C.blu, skin: 1, hat: 'scarf', arms: 'wave' });
    const parts = [part(soft(1.5, 0.55, 0.85, 0.05), C.yel, { at: [0, 0.28, 0] }), part(box(1.36, 0.3, 0.03), C.red, { at: [0, 0.27, 0.43] }), part(box(0.9, 0.1, 0.03), C.cream, { at: [0, 0.27, 0.45] }), part(tube(0.17, 0.14, 0.2, 12), C.steel, { at: [-0.45, 0.65, 0.12] }), part(tube(0.13, 0.1, 0.12, 10), C.red, { at: [0.05, 0.61, 0.25] }), part(tube(0.13, 0.1, 0.12, 10), C.sky, { at: [0.38, 0.61, 0.25] })];
    for (const x of [-0.68, 0.68]) parts.push(part(tube(0.04, 0.04, 1.4, 6), C.cream, { at: [x, 0.75, 0.3] }), part(tube(0.04, 0.04, 1.4, 6), C.cream, { at: [x, 0.75, -0.32] }));
    parts.push(...[0, 1, 2, 3, 4, 5, 6].map((i) => part(box(0.25, 0.13, 1.1), i % 2 ? C.cream : C.red, { at: [-0.75 + i * 0.25, 1.44, 0] })), ...[0, 1, 2, 3, 4, 5, 6].map((i) => part(box(0.25, 0.22, 0.03), i % 2 ? C.cream : C.red, { at: [-0.75 + i * 0.25, 1.3, 0.55] })));
    r.add(mesh(parts)); s.root.position.set(0.1, 0.2, -0.15); s.root.scale.setScalar(0.85); r.add(s.root);
    const lamp = put(mesh([part(ball(0.11, 8, 6), '#fff2a8')], { mat: glow(), shade: false }), -0.5, 1.12, 0.45); r.add(lamp);
    return { root: r, steam: [-0.45, 0.85, 0.12], tick(t, l) { s.tick(t, l); } };
  },
  house: (k = 0) => {
    const r = new THREE.Group(), wall = ['#ff9fc0', '#8fe0c8', '#ffd98a'][k % 3], roof = [C.red, C.blu, C.org][k % 3], a = person({ shirt: C.grn, skin: 2, arms: 'wave' });
    r.add(mesh([part(box(1.4, 1.1, 0.95), wall, { at: [0, 0.6, 0] }), part(box(1.5, 0.12, 1.05), C.bark, { at: [0, 0.06, 0] }), part(tube(0.62, 1.22, 0.55, 4), roof, { at: [0, 1.42, 0], rot: [0, Math.PI / 4, 0], size: [1, 1, 0.8] }), part(box(0.9, 0.08, 0.6), C.bark, { at: [0, 1.72, 0] }), part(box(0.34, 0.72, 0.04), C.bark, { at: [0.38, 0.48, 0.49] }), part(box(0.62, 0.56, 0.05), C.cream, { at: [-0.3, 0.68, 0.48] })]));
    const win = mesh([part(box(0.5, 0.44, 0.03), '#ffe98a', { at: [-0.3, 0.68, 0.51] }), part(box(0.3, 0.3, 0.02), '#ffe98a', { at: [-0.71, 0.68, 0], rot: [0, -P2, 0] })], { mat: glow(), ink: false, shade: false }); r.add(win);
    a.root.position.set(-0.3, 0.12, 0.42); a.root.scale.setScalar(0.62); r.add(a.root);
    const wash = new THREE.Group(); wash.position.set(-0.7, 1.05, 0.2); wash.add(mesh([part(tube(0.015, 0.015, 1.0, 4), C.cream, { at: [-0.5, 0, 0], rot: [0, 0, P2] }), part(box(0.22, 0.26, 0.02), C.sky, { at: [-0.3, -0.14, 0] }), part(box(0.2, 0.3, 0.02), C.yel, { at: [-0.58, -0.16, 0] }), part(box(0.18, 0.2, 0.02), C.pink, { at: [-0.84, -0.11, 0] })])); r.add(wash);
    return { root: r, tick(t, l) { a.tick(t, l); wash.rotation.z = -l + Math.sin(t * 3) * 0.08; wash.rotation.x = Math.sin(t * 5) * 0.2; } };
  },
  boat: () => {
    const r = new THREE.Group(), f = person({ shirt: C.sky, cloth: C.bark, skin: 0, hat: 'cone', sit: true });
    r.add(mesh([part(slab([[-1.5, 0.95], [-1.05, 0.35], [-0.7, 0.08], [0.7, 0.08], [1.05, 0.35], [1.5, 0.95], [1.1, 0.75], [-1.1, 0.75]], 0.72), C.blu, { fn: (x, y) => (y > 0.55 ? C.yel : y > 0.36 ? C.cream : null) }), part(soft(1.7, 0.1, 0.8, 0.04), C.wood, { at: [0, 0.88, 0] }), part(pill(0.06, 1.7, 8), C.cream, { at: [0, 0.2, 0.85], rot: [0, 0, P2] }), part(tube(0.03, 0.03, 0.75, 5), C.cream, { at: [-0.6, 0.5, 0.6], rot: [0.75, 0, 0] }), part(tube(0.03, 0.03, 0.75, 5), C.cream, { at: [0.6, 0.5, 0.6], rot: [0.75, 0, 0] }), part(ball(0.06, 6, 5), C.ink, { at: [1.15, 0.72, 0.37] })]));
    f.root.position.set(-1.05, 0.62, 0.28); f.root.scale.setScalar(0.8); r.add(f.root);
    const rod = new THREE.Group(); rod.position.set(-1.25, 1.0, 0.45); rod.add(mesh([part(tube(0.012, 0.025, 1.1, 5), C.bark, { at: [-0.45, 0.3, 0], rot: [0, 0, 1.0] }), part(tube(0.008, 0.008, 0.9, 4), C.cream, { at: [-0.92, 0.16, 0] }), part(ball(0.09, 8, 6), C.org, { at: [-0.92, -0.35, 0], size: [0.6, 1.2, 0.35] })])); r.add(rod);
    return { root: r, tick(t, l) { f.tick(t, l); rod.rotation.z = Math.sin(t * 2.2) * 0.12 - l; } };
  },
  lamp: () => {
    const r = new THREE.Group(), k = person({ shirt: C.blu, cloth: C.ink, skin: 3, hat: 'cap', arms: 'wave' });
    r.add(mesh([part(tube(0.53, 0.58, 0.38, 16), C.cream, { at: [0, 0.2, 0] }), part(tube(0.48, 0.53, 0.38, 16), C.red, { at: [0, 0.58, 0] }), part(tube(0.44, 0.48, 0.38, 16), C.cream, { at: [0, 0.96, 0] }), part(tube(0.4, 0.44, 0.36, 16), C.red, { at: [0, 1.33, 0] }), part(tube(0.62, 0.62, 0.1, 16), C.ink, { at: [0, 1.54, 0] }), part(tube(0.5, 0.42, 0.14, 16), C.red, { at: [0, 2.16, 0] }), part(tube(0.42, 0.42, 0.08, 16), C.ink, { at: [0, 2.26, 0] }), part(box(0.28, 0.5, 0.05), C.bark, { at: [0, 0.27, 0.55] }), ...[0, 1, 2, 3, 4, 5].map((i) => part(tube(0.025, 0.025, 0.6, 5), C.ink, { at: [Math.sin(i) * 0.38, 1.85, Math.cos(i) * 0.38] }))]));
    const b = put(mesh([part(ball(0.25, 12, 10), '#fff6b0')], { mat: glow(), shade: false }), 0, 1.84, 0); r.add(b); k.root.position.set(-0.45, 1.56, 0.32); k.root.scale.setScalar(0.5); r.add(k.root);
    return { root: r, bulb: b, tick(t, l) { k.tick(t, l); } };
  },
  rocket: () => {
    const r = new THREE.Group(); r.add(mesh([part(soft(1.2, 0.55, 0.85, 0.05), C.blu, { at: [0, 0.28, 0] }), part(box(0.9, 0.2, 0.03), C.yel, { at: [0, 0.28, 0.44] }), ...[-0.42, -0.14, 0.14, 0.42].flatMap((x, i) => { const c = [C.red, C.yel, C.pink, C.grn][i]; return [part(tube(0.1, 0.1, 0.34, 10), c, { at: [x, 0.7, 0] }), part(cone(0.13, 0.2, 10), C.cream, { at: [x, 0.97, 0] })]; }), part(soft(1.2, 0.06, 0.85, 0.02), C.wood, { at: [0, 1.07, 0] }), part(tube(0.04, 0.04, 0.55, 6), C.wood, { at: [-0.55, 0.8, -0.38] }), part(tube(0.04, 0.04, 0.55, 6), C.wood, { at: [0.55, 0.8, -0.38] })])); return { root: r };
  },
  mill: () => {
    const r = new THREE.Group(), k = person({ shirt: C.grn, skin: 2, hat: 'scarf', arms: 'wave' }), sails = new THREE.Group();
    r.add(mesh([part(tube(0.42, 0.62, 1.55, 8), C.cream, { at: [0, 0.78, 0] }), part(tube(0.46, 0.46, 0.4, 8), C.org, { at: [0, 1.72, 0] }), part(tube(0.38, 0.46, 0.12, 8), C.bark, { at: [0, 1.95, 0] }), part(box(0.34, 0.6, 0.05), C.bark, { at: [0, 0.32, 0.6] })]));
    for (let i = 0; i < 4; i++) { const b = mesh([part(box(0.08, 1.15, 0.05), C.bark, { at: [0, 0.6, 0] }), part(box(0.34, 0.85, 0.03), [C.red, C.cream][i % 2], { at: [0.18, 0.72, 0] })]); b.rotation.z = (i * Math.PI) / 2; sails.add(b); } sails.position.set(0, 1.45, 0.66); r.add(sails); k.root.position.set(-0.62, 0, 0.5); k.root.scale.setScalar(0.6); r.add(k.root);
    return { root: r, tick(t, l) { sails.rotation.z = -t * 3; k.tick(t, l); } };
  },
  magnet: () => {
    const r = new THREE.Group(), m = new THREE.Group(); r.add(mesh([part(soft(1.1, 0.3, 0.85, 0.05), C.steel, { at: [0, 0.15, 0] }), part(soft(1.1, 0.08, 0.7, 0.03), C.steel, { at: [0, 1.15, -0.08] }), part(tube(0.06, 0.06, 0.85, 6), C.grey, { at: [-0.48, 0.7, -0.3] }), part(tube(0.06, 0.06, 0.85, 6), C.grey, { at: [0.48, 0.7, -0.3] })]));
    m.add(mesh([part(ring(0.34, 0.13, 16, Math.PI), C.red, { rot: [0, 0, Math.PI] }), part(tube(0.13, 0.13, 0.22, 10), C.red, { at: [-0.34, 0.1, 0] }), part(tube(0.13, 0.13, 0.22, 10), C.red, { at: [0.34, 0.1, 0] }), part(tube(0.135, 0.135, 0.18, 10), C.steel, { at: [-0.34, 0.29, 0] }), part(tube(0.135, 0.135, 0.18, 10), C.steel, { at: [0.34, 0.29, 0] })])); m.position.set(0, 0.72, 0.22); r.add(m);
    return { root: r, tick(t, l) { m.rotation.y = Math.sin(t * 1.6) * 0.6; m.rotation.z = l + Math.sin(t * 12) * 0.05; } };
  },
  ferris: () => {
    const r = new THREE.Group(), w = new THREE.Group(), seats = [], parts = [part(ring(1.12, 0.055, 26), C.pink), part(ring(0.6, 0.035, 20), C.yel)]; for (let i = 0; i < 3; i++) parts.push(part(tube(0.035, 0.035, 2.24, 6), C.cream, { rot: [0, 0, (i * Math.PI) / 3] })); w.add(mesh(parts)); w.position.set(0, 1.5, 0.12); r.add(w);
    r.add(mesh([part(soft(1.5, 0.18, 0.9, 0.05), C.blu, { at: [0, 0.09, 0] }), part(tube(0.06, 0.08, 1.7, 6), C.blu, { at: [-0.35, 0.85, -0.3], rot: [0, 0, -0.25] }), part(tube(0.06, 0.08, 1.7, 6), C.blu, { at: [0.35, 0.85, -0.3], rot: [0, 0, 0.25] }), part(soft(0.9, 0.12, 0.7, 0.04), C.blu, { at: [0, 2.82, 0] }), part(tube(0.05, 0.05, 1.35, 6), C.blu, { at: [0, 2.15, -0.3] })]));
    for (let i = 0; i < 5; i++) { const s = new THREE.Group(), p = person({ shirt: [C.red, C.grn, C.org, C.lil, C.sky][i], skin: i, sit: true, small: 0.42, hat: ['', 'cap', 'scarf', 'cone', 'bun'][i] }); p.root.position.y = -0.3; s.add(mesh([part(soft(0.36, 0.14, 0.28, 0.05), [C.yel, C.sky, C.pink, C.grn, C.org][i], { at: [0, -0.32, 0] })]), p.root); r.add(s); seats.push([s, p]); }
    return { root: r, tick(t, l) { w.rotation.z = t * 0.8; seats.forEach(([s, p], i) => { const a = t * 0.8 + (i * Math.PI * 2) / 5; s.position.set(Math.cos(a) * 1.12, 1.5 + Math.sin(a) * 1.12, 0.3); p.tick(t, l, i); }); } };
  },
  elephant: () => {
    const r = new THREE.Group(), E = '#9aa7c4', E2 = '#7f8cad', b = new THREE.Group(), k = person({ shirt: C.red, skin: 1, hat: 'cone', sit: true, arms: 'wave' });
    b.add(mesh([part(ball(0.78, 16, 12), E, { at: [0, 1.02, -0.12], size: [1.02, 0.9, 1.1] }), part(ball(0.5, 14, 10), E, { at: [0, 1.28, 0.62] }), ...[[-0.42, -0.5], [0.42, -0.5], [-0.42, 0.32], [0.42, 0.32]].flatMap(([x, z]) => [part(tube(0.19, 0.22, 0.62, 10), E2, { at: [x, 0.31, z] })]), part(ball(0.05, 6, 5), C.ink, { at: [-0.2, 1.4, 1.04] }), part(ball(0.05, 6, 5), C.ink, { at: [0.2, 1.4, 1.04] }), part(cone(0.06, 0.26, 6), C.cream, { at: [-0.2, 1.06, 1.06], rot: [1.9, 0, 0] }), part(cone(0.06, 0.26, 6), C.cream, { at: [0.2, 1.06, 1.06], rot: [1.9, 0, 0] }), part(soft(1.3, 0.14, 0.95, 0.05), C.pink, { at: [0, 1.72, -0.15] }), part(soft(1.2, 0.32, 0.85, 0.05), C.yel, { at: [0, 1.93, -0.15] })]));
    const ears = [-1, 1].map((s) => { const j = new THREE.Group(); j.position.set(s * 0.42, 1.4, 0.55); j.add(mesh([part(ball(0.36, 10, 8), E2, { at: [s * 0.26, 0, 0], size: [1, 1.1, 0.22] })])); b.add(j); return j; }), trunk = new THREE.Group(); trunk.position.set(0, 1.16, 1.08);
    trunk.add(mesh([0, 1, 2, 3].map((i) => part(ball(0.15 - i * 0.016, 8, 6), E, { at: [0, -0.17 * i + i * i * 0.016, 0.06 + 0.08 * i] })))); b.add(trunk); k.root.position.set(0.2, 2.02, 0.25); k.root.scale.setScalar(0.6); b.add(k.root); r.add(b);
    return { root: r, tick(t, l) { ears.forEach((j, i) => { j.rotation.y = (i ? -1 : 1) * (0.35 + Math.sin(t * 5) * 0.3); }); trunk.rotation.x = Math.sin(t * 1.8) * 0.4 - 0.3; k.tick(t, l); } };
  },
  // ---- the crazy ones
  snake: () => {
    const r = new THREE.Group(); r.add(mesh([part(tube(0.72, 0.55, 0.55, 14), '#d9a35b', { at: [0, 0.29, 0] }), part(ring(0.72, 0.06, 16), '#b97f3c', { at: [0, 0.56, 0], rot: [P2, 0, 0] }), part(ring(0.62, 0.045, 16), '#b97f3c', { at: [0, 0.28, 0], rot: [P2, 0, 0] }), part(ring(0.4, 0.15, 14), '#5ed14a', { at: [0, 0.58, 0], rot: [P2, 0, 0] })])); return { root: r };
  },
  sumo: () => {
    const r = new THREE.Group(), b = new THREE.Group(), K = SKIN[2];
    b.add(mesh([part(ball(0.62, 16, 12), K, { at: [0, 0.72, 0], size: [1.12, 0.92, 0.95] }), part(ring(0.6, 0.13, 18), C.red, { at: [0, 0.5, 0], rot: [P2, 0, 0], size: [1.08, 0.95, 1] }), part(box(0.34, 0.42, 0.08), C.red, { at: [0, 0.34, 0.55] }), part(ball(0.29, 12, 10), K, { at: [0, 1.22, 0.05] }), part(ball(0.295, 12, 10), C.ink, { at: [0, 1.29, -0.02], size: [1.02, 0.8, 1] }), part(ball(0.1, 8, 6), C.ink, { at: [0, 1.52, -0.05] }), part(box(0.13, 0.035, 0.03), C.ink, { at: [-0.1, 1.24, 0.33], rot: [0, 0, -0.3] }), part(box(0.13, 0.035, 0.03), C.ink, { at: [0.1, 1.24, 0.33], rot: [0, 0, 0.3] }), part(ball(0.03, 6, 5), C.ink, { at: [-0.09, 1.19, 0.32] }), part(ball(0.03, 6, 5), C.ink, { at: [0.09, 1.19, 0.32] })]));
    const legs = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.34, 0.45, 0); g.add(mesh([part(pill(0.21, 0.16), K, { at: [s * 0.06, -0.2, 0.02] })])); b.add(g); return g; }), arms = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.62, 0.95, 0.05); g.add(mesh([part(pill(0.14, 0.34), K, { at: [s * 0.1, -0.2, 0.1], rot: [-0.5, 0, s * 0.4] })])); b.add(g); return g; }); r.add(b);
    return { root: r, tick(t, l, i) { const k = i.stomp > 0 ? Math.sin(Math.min(1, i.stomp / 0.5) * Math.PI) : 0; legs[1].rotation.z = -k * 1.2; b.rotation.z = k * 0.25 + Math.sin(t * 2) * 0.03; arms.forEach((a, n) => { a.rotation.z = (n ? 1 : -1) * k * 0.9; }); b.position.y = i.stomp > 0 && i.stomp < 0.2 ? -0.05 : 0; } };
  },
  ufo: () => {
    const r = new THREE.Group(), d = new THREE.Group(); r.add(mesh([part(tube(0.5, 0.62, 0.22, 16), C.steel, { at: [0, 0.11, 0] }), part(tube(0.42, 0.42, 0.05, 16), '#7dff8e', { at: [0, 0.24, 0] }), part(tube(0.05, 0.05, 0.3, 6), C.grey, { at: [0, 0.38, 0] })])); d.add(mesh([part(ball(0.32, 12, 8), C.steel, { size: [1, 0.35, 1] })])); d.position.y = 0.5; r.add(d);
    return { root: r, tick(t) { d.rotation.set(0.5, t * 1.6, 0); } };
  },
  octo: () => {
    const r = new THREE.Group(), P = '#ff5fa2', P3 = '#ff9cc6', arms = []; r.add(mesh([part(ball(0.52, 16, 12), P, { at: [0, 0.62, 0], size: [1.05, 0.95, 0.95] }), part(ball(0.13, 10, 8), '#ffffff', { at: [-0.17, 0.68, 0.43] }), part(ball(0.13, 10, 8), '#ffffff', { at: [0.17, 0.68, 0.43] }), part(ball(0.065, 8, 6), C.ink, { at: [-0.15, 0.68, 0.55] }), part(ball(0.065, 8, 6), C.ink, { at: [0.15, 0.68, 0.55] }), part(ring(0.08, 0.02, 10, Math.PI), C.ink, { at: [0, 0.5, 0.49], rot: [0, 0, Math.PI] }), part(ball(0.06, 6, 5), P3, { at: [-0.3, 0.55, 0.42] }), part(ball(0.06, 6, 5), P3, { at: [0.3, 0.55, 0.42] })]));
    for (let k = 0; k < 8; k++) { const s = k % 2 ? 1 : -1, up = k < 4 ? 1 : -1, g = new THREE.Group(), p = []; for (let i = 0; i < 7; i++) p.push(part(ball(0.15 - i * 0.013, 8, 6), i % 2 ? P3 : P, { at: [s * (0.42 + Math.sin(i * 0.42) * 0.5), up * i * 0.24, 0] })); g.add(mesh(p)); g.position.set(0, 0.5, (k >> 1) % 2 ? 0.3 : -0.22); r.add(g); arms.push([g, s, k]); }
    return { root: r, tick(t, l) { arms.forEach(([g, s, k]) => { g.rotation.z = Math.sin(t * 2.2 + k) * 0.07; g.rotation.y = s * Math.sin(t * 1.4 + k) * 0.2; }); } };
  },
  tramp: () => {
    const r = new THREE.Group(), n = 12, sp = []; for (let i = 0; i < n; i++) { const a = (i * Math.PI * 2) / n; sp.push(part(tube(0.03, 0.03, 0.42, 5), C.steel, { at: [Math.sin(a) * 0.86, 0.24, Math.cos(a) * 0.62] })); } r.add(mesh([part(ring(0.95, 0.1, 22), C.blu, { at: [0, 0.48, 0], rot: [P2, 0, 0], size: [1, 1, 1] }), ...sp])); const m = mesh([part(tube(0.88, 0.88, 0.05, 20), C.ink, {})], { ink: false }); m.position.y = 0.48; r.add(m); r.scale.z = 0.75;
    return { root: r, tick(t, l, i) { m.position.y = 0.48 - (i.bounce > 0 ? Math.abs(Math.sin(i.bounce * 14)) * 0.3 : 0); } };
  },
  spring: () => {
    const r = new THREE.Group(), g = new THREE.Group(), p = []; for (let i = 0; i < 30; i++) { const a = i * 0.72; p.push(part(ball(0.085, 7, 5), C.red, { at: [Math.sin(a) * 0.42, 0.06 + i * 0.018, Math.cos(a) * 0.42] })); } g.add(mesh(p)); r.add(g); const top = mesh([part(tube(0.62, 0.62, 0.1, 16), C.yel)]); r.add(top); r.add(mesh([part(tube(0.62, 0.62, 0.08, 16), C.yel, { at: [0, 0.04, 0] })]));
    return { root: r, tick(t, l, i) { const k = i.hop > 0 ? 1 + Math.sin(i.hop * 16) * 0.35 : 1 + Math.sin(t * 5) * 0.02; g.scale.y = k; top.position.y = 0.66 * k; } };
  },
  clock: () => {
    const r = new THREE.Group(), H = new THREE.Group(), M = new THREE.Group(), p = [part(tube(0.6, 0.6, 0.35, 24), C.yel, { at: [0, 0.66, 0], rot: [P2, 0, 0] }), part(tube(0.5, 0.5, 0.37, 24), '#fffdf2', { at: [0, 0.66, 0], rot: [P2, 0, 0] }), part(ball(0.19, 10, 8), C.red, { at: [-0.36, 1.18, 0] }), part(ball(0.19, 10, 8), C.red, { at: [0.36, 1.18, 0] }), part(box(0.7, 0.08, 0.3), C.red, { at: [0, 1.27, 0] }), part(tube(0.05, 0.07, 0.25, 6), C.red, { at: [-0.34, 0.12, 0], rot: [0, 0, -0.4] }), part(tube(0.05, 0.07, 0.25, 6), C.red, { at: [0.34, 0.12, 0], rot: [0, 0, 0.4] })];
    for (let i = 0; i < 12; i++) p.push(part(box(0.04, 0.09, 0.02), C.ink, { at: [Math.sin(i * 0.5236) * 0.41, 0.66 + Math.cos(i * 0.5236) * 0.41, 0.19], rot: [0, 0, -i * 0.5236] })); r.add(mesh(p)); H.add(mesh([part(box(0.07, 0.26, 0.03), C.ink, { at: [0, 0.11, 0] })], { ink: false })); M.add(mesh([part(box(0.05, 0.37, 0.03), C.red, { at: [0, 0.16, 0] })], { ink: false })); H.position.set(0, 0.66, 0.21); M.position.set(0, 0.66, 0.23); r.add(H, M);
    return { root: r, tick(t, l, i) { M.rotation.z = -t * 2; H.rotation.z = -t * 0.17; r.children[0].rotation.z = i.panic > 0 ? Math.sin(t * 60) * 0.06 : 0; } };
  },
  wreck: () => {
    const r = new THREE.Group(), sw = new THREE.Group(); r.add(mesh([part(soft(1.3, 0.55, 0.95, 0.08), C.yel, { at: [0, 0.28, 0] }), part(box(1.32, 0.12, 0.97), C.ink, { at: [0, 0.3, 0] }), part(tube(0.07, 0.07, 1.1, 6), C.yel, { at: [-0.3, 1.05, 0] }), part(tube(0.07, 0.07, 1.1, 6), C.yel, { at: [0.3, 1.05, 0] }), part(box(0.7, 0.07, 0.1), C.yel, { at: [0, 0.9, 0] }), part(soft(1.0, 0.12, 0.8, 0.04), C.yel, { at: [0, 1.63, 0] }), part(tube(0.06, 0.06, 1.2, 6), C.yel, { at: [0.75, 1.5, 0.1], rot: [0, 0, P2] })]));
    sw.position.set(1.3, 1.48, 0.1); sw.add(mesh([part(tube(0.03, 0.03, 0.85, 5), C.grey, { at: [0, -0.42, 0] }), part(ball(0.36, 14, 10), '#4a4d63', { at: [0, -1.05, 0] }), part(ball(0.09, 6, 5), '#ffffff', { at: [-0.12, -0.95, 0.28], size: [1, 0.6, 0.5] })])); r.add(sw);
    return { root: r, tick(t, l, i) { sw.rotation.z = -l * 2 + Math.sin(t * 2.3) * 0.25; sw.rotation.x = i.smash > 0 ? -Math.sin((i.smash / 0.6) * Math.PI) * 2.4 : Math.sin(t * 1.7) * 0.15; } };
  },
  jet: () => {
    const r = new THREE.Group(), fl = []; r.add(mesh([part(soft(0.7, 0.9, 0.5, 0.1), C.steel, { at: [0, 0.48, 0] }), part(box(0.5, 0.18, 0.03), C.red, { at: [0, 0.62, 0.26] }), part(soft(1.6, 0.08, 0.5, 0.03), C.steel, { at: [0, 0.94, 0] }), ...[-1, 1].flatMap((s) => [part(tube(0.21, 0.21, 0.6, 14), C.red, { at: [s * 0.6, 0.5, 0] }), part(cone(0.21, 0.28, 14), C.cream, { at: [s * 0.6, 0.93, 0] }), part(tube(0.12, 0.2, 0.16, 12), C.ink, { at: [s * 0.6, 0.13, 0] }), part(box(0.24, 0.24, 0.05), C.yel, { at: [s * 0.86, 0.32, 0] })])]));
    for (const s of [-1, 1]) { const f = mesh([part(cone(0.19, 1.0, 10), '#ff7a2a', { at: [0, -0.5, 0], rot: [Math.PI, 0, 0] }), part(cone(0.11, 0.65, 10), '#ffe36b', { at: [0, -0.34, 0.06], rot: [Math.PI, 0, 0] })], { mat: glow(), ink: false, shade: false }); f.position.set(s * 0.6, 0.06, 0); f.visible = false; r.add(f); fl.push(f); }
    return { root: r, tick(t, l, i) { fl.forEach((f, k) => { f.visible = i.jet > 0; f.scale.set(1, 1.3 + Math.sin(t * 40 + k) * 0.4, 1); }); } };
  },
  seal: () => {
    const r = new THREE.Group(), b = new THREE.Group(), G2 = '#5c6f94'; b.add(mesh([part(ball(0.42, 14, 10), G2, { at: [0, 0.42, -0.05], size: [1.05, 0.85, 1.25] }), part(pill(0.25, 0.35), G2, { at: [0, 0.72, 0.18], rot: [0.35, 0, 0] }), part(ball(0.25, 12, 9), G2, { at: [0, 1.0, 0.32] }), part(ball(0.15, 9, 7), '#dfe6f5', { at: [0, 0.95, 0.52] }), part(ball(0.055, 6, 5), C.ink, { at: [0, 1.0, 0.65] }), part(ball(0.045, 6, 5), C.ink, { at: [-0.12, 1.08, 0.5] }), part(ball(0.045, 6, 5), C.ink, { at: [0.12, 1.08, 0.5] }), part(ball(0.2, 8, 6), G2, { at: [0, 0.25, -0.62], size: [1.7, 0.35, 1] }), part(tube(0.7, 0.8, 0.12, 18), C.red, { at: [0, 0.06, 0] }), part(tube(0.72, 0.72, 0.05, 18), C.yel, { at: [0, 0.13, 0] })]));
    const f = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.38, 0.45, 0.2); g.add(mesh([part(ball(0.2, 8, 6), G2, { at: [s * 0.24, -0.08, 0], size: [1.5, 0.3, 0.8], rot: [0, 0, -s * 0.5] })])); b.add(g); return g; }); r.add(b, mesh([part(soft(1.0, 0.06, 0.7, 0.02), C.wood, { at: [0, 1.24, 0] })]));
    return { root: r, tick(t, l) { b.rotation.z = -l * 1.2; f.forEach((g, i) => { g.rotation.z = (i ? 1 : -1) * Math.abs(Math.sin(t * 6)) * 0.6; }); } };
  },
  giraffe: () => {
    const r = new THREE.Group(), n = new THREE.Group(), Y3 = '#ffc845', B3 = '#a8622c'; r.add(mesh([part(ball(0.5, 14, 10), Y3, { at: [0, 0.82, 0], size: [1, 0.8, 1.15] }), ...[[-0.26, -0.3], [0.26, -0.3], [-0.26, 0.3], [0.26, 0.3]].flatMap(([x, z]) => [part(tube(0.08, 0.09, 0.62, 7), Y3, { at: [x, 0.33, z] }), part(tube(0.1, 0.1, 0.1, 7), B3, { at: [x, 0.05, z] })]), ...[[-0.3, 0.95, 0.35], [0.25, 0.85, 0.48], [0, 1.15, 0.2], [0.42, 0.95, 0]].map(([x, y, z]) => part(ball(0.13, 7, 5), B3, { at: [x, y, z], size: [1, 1, 0.5] })), part(soft(0.9, 0.08, 0.7, 0.03), C.wood, { at: [0, 2.76, 0] }), part(tube(0.045, 0.045, 1.7, 6), C.wood, { at: [-0.4, 1.92, -0.25] }), part(tube(0.045, 0.045, 1.7, 6), C.wood, { at: [0.4, 1.92, -0.25] })]));
    n.position.set(0, 1.05, 0.38); n.add(mesh([part(tube(0.13, 0.19, 1.25, 9), Y3, { at: [0, 0.6, 0] }), ...[0.3, 0.6, 0.9].map((y, i) => part(ball(0.1, 7, 5), B3, { at: [(i % 2 ? 1 : -1) * 0.09, y, 0.12], size: [1, 1, 0.5] })), part(soft(0.3, 0.27, 0.48, 0.1), Y3, { at: [0, 1.32, 0.12] }), part(soft(0.25, 0.16, 0.14, 0.06), '#ffe7b0', { at: [0, 1.26, 0.36] }), part(ball(0.045, 6, 5), C.ink, { at: [-0.14, 1.38, 0.24] }), part(ball(0.045, 6, 5), C.ink, { at: [0.14, 1.38, 0.24] }), part(tube(0.025, 0.025, 0.2, 5), B3, { at: [-0.08, 1.54, 0.05] }), part(tube(0.025, 0.025, 0.2, 5), B3, { at: [0.08, 1.54, 0.05] }), part(ball(0.05, 6, 5), B3, { at: [-0.08, 1.65, 0.05] }), part(ball(0.05, 6, 5), B3, { at: [0.08, 1.65, 0.05] })])); r.add(n);
    return { root: r, tick(t, l) { n.rotation.z = l * 2.6 + Math.sin(t * 1.5) * 0.08; } };
  },
  copy: () => {
    const r = new THREE.Group(), li = mesh([part(box(0.09, 0.03, 0.62), '#c9ffd2')], { mat: glow(), ink: false, shade: false }); r.add(mesh([part(soft(1.2, 0.72, 0.85, 0.07), C.cream, { at: [0, 0.38, 0] }), part(soft(1.22, 0.16, 0.87, 0.04), C.sky, { at: [0, 0.78, 0] }), part(box(0.55, 0.2, 0.03), C.ink, { at: [0.1, 0.5, 0.43] }), part(ball(0.05, 6, 5), C.grn, { at: [-0.38, 0.55, 0.43] }), part(ball(0.05, 6, 5), C.red, { at: [-0.38, 0.42, 0.43] }), part(box(0.5, 0.03, 0.4), '#ffffff', { at: [0.72, 0.36, 0], rot: [0, 0, -0.2] }), part(soft(1.0, 0.08, 0.75, 0.03), C.cream, { at: [0, 0.91, 0] })])); li.position.set(0, 0.87, 0); r.add(li); return { root: r, tick(t) { li.position.x = Math.sin(t * 3) * 0.42; } };
  },
  cement: () => {
    const r = new THREE.Group(), d = new THREE.Group(); d.add(mesh([part(lathe([[0.18, -0.6], [0.5, -0.25], [0.55, 0.1], [0.3, 0.6]], 14), C.org), ...[0, 1, 2, 3].map((i) => part(box(0.09, 0.75, 0.05), C.cream, { at: [Math.sin(i * 1.57) * 0.5, -0.02, Math.cos(i * 1.57) * 0.5], rot: [0, i * 1.57, 0.4] }))])); d.position.set(0, 0.66, 0); const w = new THREE.Group(); w.add(d); w.rotation.z = -1.15; w.position.y = 0.0; r.add(w); d.position.set(-0.6, 0.27, 0);
    r.add(mesh([part(soft(1.3, 0.16, 0.9, 0.04), C.grey, { at: [0, 0.08, 0] }), part(tube(0.06, 0.06, 1.0, 6), C.grey, { at: [-0.58, 0.6, -0.3] }), part(tube(0.06, 0.06, 1.0, 6), C.grey, { at: [0.58, 0.6, -0.3] }), part(soft(1.3, 0.1, 0.8, 0.03), C.grey, { at: [0, 1.15, 0] })])); return { root: r, tick(t) { d.rotation.y = t * 2.2; } };
  },
  disco: () => {
    const r = new THREE.Group(), b = new THREE.Group(), cols = [C.pink, C.sky, C.yel, '#ffffff', C.lil, C.grn]; b.add(mesh([part(new THREE.IcosahedronGeometry(0.44, 2), '#ffffff', { fn: (x, y, z, i) => cols[Math.floor(i / 3) * 7 % 6] })])); b.position.set(0, 0.58, 0.05); r.add(b, mesh([part(soft(1.05, 0.1, 0.8, 0.03), C.ink, { at: [0, 0.05, 0] }), part(soft(1.05, 0.1, 0.8, 0.03), C.ink, { at: [0, 1.06, 0] }), part(tube(0.04, 0.04, 1.0, 6), C.steel, { at: [-0.47, 0.55, -0.32] }), part(tube(0.04, 0.04, 1.0, 6), C.steel, { at: [0.47, 0.55, -0.32] })])); return { root: r, tick(t) { b.rotation.y = t * 1.8; } };
  },
  walker: () => {
    const r = new THREE.Group(), p = person({ shirt: C.yel, cloth: C.red, skin: 3, arms: 'lap' }), pole = mesh([part(tube(0.035, 0.035, 4.4, 6), '#ffffff', { rot: [0, 0, P2] }), part(ball(0.11, 8, 6), C.red, { at: [-2.2, 0, 0] }), part(ball(0.11, 8, 6), C.red, { at: [2.2, 0, 0] })]); p.root.position.set(0, 0.08, 0.2); p.root.scale.setScalar(1.05); pole.position.set(0, 0.72, 0.5); r.add(p.root, pole, mesh([part(soft(1.0, 0.08, 0.7, 0.02), C.blu, { at: [0, 0.04, 0] }), part(soft(1.0, 0.08, 0.7, 0.02), C.blu, { at: [0, 1.56, 0] }), part(tube(0.04, 0.04, 1.5, 6), C.blu, { at: [-0.44, 0.8, -0.28] }), part(tube(0.04, 0.04, 1.5, 6), C.blu, { at: [0.44, 0.8, -0.28] })])); return { root: r, tick(t, l) { p.tick(t, l); pole.rotation.z = l * 1.6 + Math.sin(t * 2) * 0.05; } };
  },
  void: () => {
    const r = new THREE.Group(), a = new THREE.Group(), b = mesh([part(ball(0.32, 16, 12), '#0b0720')], { ink: false, shade: false }); a.add(mesh([part(ring(0.55, 0.05, 26), '#ff8a4a'), part(ring(0.68, 0.035, 28), '#ffd36b'), part(ring(0.45, 0.03, 24), '#ff4fa0')], { mat: glow(), ink: false, shade: false })); a.position.y = b.position.y = 0.48; r.add(a, b, mesh([part(soft(0.95, 0.07, 0.7, 0.02), '#4a3a8f', { at: [0, 0.03, 0] }), part(soft(0.95, 0.07, 0.7, 0.02), '#4a3a8f', { at: [0, 0.92, 0] })])); return { root: r, tick(t, l, i) { a.rotation.set(1.15 + Math.sin(t) * 0.12, 0, t * 2.4); const k = 1 + (i.eat > 0 ? Math.sin(i.eat * 9) * 0.4 : Math.sin(t * 4) * 0.05); b.scale.setScalar(k); } };
  },
  basket: () => ({ root: mesh([part(tube(0.5, 0.36, 0.45, 14), '#d9a35b', { at: [0, 0.23, 0] }), part(ring(0.49, 0.05, 16), '#b97f3c', { at: [0, 0.44, 0], rot: [P2, 0, 0] }), part(ring(0.42, 0.035, 16), '#b97f3c', { at: [0, 0.2, 0], rot: [P2, 0, 0] }), part(ball(0.17, 8, 6), C.red, { at: [-0.15, 0.45, 0.12] }), part(ball(0.17, 8, 6), C.org, { at: [0.16, 0.45, 0.1] }), part(ball(0.17, 8, 6), C.leaf, { at: [0, 0.45, -0.16] })]) }),
  box: () => ({ root: mesh([part(box(1.0, 0.65, 0.82), '#dca568', { at: [0, 0.325, 0] }), part(box(0.18, 0.67, 0.84), C.cream, { at: [0, 0.325, 0] }), part(box(0.2, 0.16, 0.02), C.red, { at: [0.32, 0.24, 0.42] })]) }),
  melon: () => ({ root: mesh([part(ball(0.33, 16, 12), C.leaf2, { at: [0, 0.32, 0], size: [1.35, 0.95, 1], fn: (x, y, z) => (Math.floor(Math.atan2(y, z) * 3.2 + 30) % 2 ? '#7bd44e' : null) }), part(ring(0.3, 0.06, 14), C.wood, { at: [0, 0.06, 0], rot: [P2, 0, 0], size: [1.3, 1, 1] })]) }),
  pot: () => ({ root: mesh([part(lathe([[0, 0], [0.24, 0], [0.4, 0.2], [0.42, 0.3], [0.38, 0.46], [0.24, 0.58], [0.3, 0.68], [0.24, 0.7], [0, 0.66]], 16), C.blu), part(tube(0.425, 0.425, 0.09, 16), C.yel, { at: [0, 0.29, 0] })]) }),
  case: () => ({ root: mesh([part(soft(1.15, 0.53, 0.72, 0.09), C.pink, { at: [0, 0.27, 0] }), ...[-0.34, 0.34].map((x) => part(soft(0.12, 0.56, 0.75, 0.05), C.yel, { at: [x, 0.27, 0] })), part(ring(0.1, 0.03, 10, Math.PI), C.ink, { at: [0, 0.27, 0.38] })]) }),
};

// ------------------------------------------------ on the road
export const duck = () => mesh([part(ball(0.17, 10, 8), '#ffffff', { at: [0, 0.27, 0], size: [0.85, 0.85, 1.3] }), part(pill(0.055, 0.2, 7), '#ffffff', { at: [0, 0.45, 0.17] }), part(ball(0.095, 8, 6), '#ffffff', { at: [0, 0.62, 0.19] }), part(box(0.09, 0.035, 0.14), C.org, { at: [0, 0.6, 0.31] }), part(tube(0.02, 0.02, 0.16, 5), C.org, { at: [-0.06, 0.08, 0] }), part(tube(0.02, 0.02, 0.16, 5), C.org, { at: [0.06, 0.08, 0] })]);
export const cow = () => { const B = '#b5713c', W = '#fff3e0'; return mesh([part(soft(0.72, 0.72, 1.4, 0.22), B, { at: [0, 0.98, 0] }), part(soft(0.44, 0.46, 0.56, 0.15), B, { at: [0, 1.3, 0.9] }), part(soft(0.32, 0.24, 0.2, 0.08), W, { at: [0, 1.18, 1.2] }), part(ball(0.045, 6, 5), C.ink, { at: [-0.17, 1.4, 1.16] }), part(ball(0.045, 6, 5), C.ink, { at: [0.17, 1.4, 1.16] }), part(cone(0.06, 0.24, 6), W, { at: [-0.2, 1.62, 0.84], rot: [0, 0, 0.5] }), part(cone(0.06, 0.24, 6), W, { at: [0.2, 1.62, 0.84], rot: [0, 0, -0.5] }), part(ball(0.12, 6, 5), B, { at: [-0.33, 1.42, 0.78], size: [1.4, 0.5, 0.7] }), part(ball(0.12, 6, 5), B, { at: [0.33, 1.42, 0.78], size: [1.4, 0.5, 0.7] }), ...[[-0.24, -0.5], [0.24, -0.5], [-0.24, 0.5], [0.24, 0.5]].flatMap(([x, z]) => [part(tube(0.1, 0.1, 0.4, 8), B, { at: [x, 0.52, z] }), part(tube(0.1, 0.11, 0.34, 8), W, { at: [x, 0.17, z] })]), part(ring(0.12, 0.035, 10), C.yel, { at: [0, 0.98, 1.0] })]); };
export function truck(k = 0) {
  const a = [C.grn, C.org, C.lil][k % 3], b = [C.yel, C.sky, C.pink][k % 3];
  const g = mesh([
    part(box(2.0, 1.5, 3.0), a, { at: [0, 1.4, 0], fn: (x, y, z) => (Math.abs(y) > 0.62 ? b : null) }), part(box(1.9, 0.16, 4.4), C.ink, { at: [0, 0.56, -0.5] }), part(soft(1.8, 1.45, 1.1, 0.14), b, { at: [0, 1.36, -2.1] }),
    // the painted back: a sun, hills and a road
    part(box(1.8, 1.1, 0.03), C.sky, { at: [0, 1.4, 1.53] }), part(ball(0.26, 14, 10), C.yel, { at: [0.35, 1.65, 1.55], size: [1, 1, 0.1] }), part(cone(0.55, 0.75, 3), C.leaf2, { at: [-0.4, 1.25, 1.56], size: [1.1, 1, 0.05] }), part(cone(0.45, 0.55, 3), C.leaf, { at: [0.2, 1.15, 1.575], size: [1.1, 1, 0.05] }), part(box(1.8, 0.2, 0.05), C.pink, { at: [0, 0.95, 1.56] }),
    part(ball(0.1, 8, 6), C.red, { at: [-0.85, 0.7, 1.55] }), part(ball(0.1, 8, 6), C.red, { at: [0.85, 0.7, 1.55] }), part(box(0.1, 0.35, 0.02), C.ink, { at: [-0.7, 0.4, 1.4] }), part(box(0.1, 0.35, 0.02), C.ink, { at: [0.7, 0.4, 1.4] }),
    ...[[-0.85, 1.0], [0.85, 1.0], [-0.85, -1.9], [0.85, -1.9]].map(([x, z]) => part(tube(0.4, 0.4, 0.3, 14), C.ink, { at: [x, 0.4, z], rot: [0, 0, P2] })),
  ]); return g;
}
export const pillar = () => mesh([part(box(1.0, 2.4, 1.0), '#d9653b', { at: [0, 1.2, 0], fn: (x, y) => (Math.abs(((y + 9) % 0.8) - 0.4) < 0.07 ? '#e9e2d2' : null) }), part(box(1.25, 0.25, 1.25), '#e9e2d2', { at: [0, 2.5, 0] }), part(box(0.85, 0.7, 0.85), '#d9653b', { at: [0, 2.95, 0] }), part(box(1.0, 0.18, 1.0), '#e9e2d2', { at: [0, 3.35, 0] }), part(cone(0.42, 0.7, 4), '#d9653b', { at: [0, 3.75, 0], rot: [0, Math.PI / 4, 0] })]);
export const holeShape = () => bake([part(tube(0.72, 0.72, 0.02, 18), '#4b3a4e', { size: [1, 1, 1.25] }), part(tube(0.56, 0.56, 0.03, 18), '#2b2238', { size: [1, 1, 1.2] }), part(tube(0.34, 0.34, 0.04, 14), '#6fb4d8', { at: [0.05, 0, 0.05], size: [1, 1, 1.1] })]);

// ------------------------------------------------ beside the road
export const SCENE = {
  palm: () => { const p = []; let x = 0; for (let i = 0; i < 6; i++) { p.push(part(tube(0.14 - i * 0.012, 0.17 - i * 0.012, 0.98, 7), i % 2 ? '#a9744a' : '#96633c', { at: [x, 0.46 + i * 0.92, 0], rot: [0, 0, -0.05 * i] })); x += 0.05 * i; } for (let k = 0; k < 8; k++) { const a = k * 0.785; p.push(part(ball(0.95, 7, 4), k % 2 ? C.leaf : C.leaf2, { at: [x + Math.sin(a) * 0.95, 5.55 - (k % 2) * 0.22, Math.cos(a) * 0.95], rot: [Math.cos(a) * 0.42, 0, -Math.sin(a) * 0.42], size: [Math.abs(Math.sin(a)) * 0.9 + 0.32, 0.13, Math.abs(Math.cos(a)) * 0.9 + 0.32] })); } p.push(part(ball(0.17, 7, 5), C.org, { at: [x + 0.18, 5.3, 0.15] }), part(ball(0.17, 7, 5), C.org, { at: [x - 0.15, 5.28, 0.2] })); return bake(p); },
  bush: () => bake([part(ball(0.6, 9, 7), C.leaf2, { at: [0, 0.35, 0], size: [1.2, 0.85, 1] }), part(ball(0.42, 8, 6), C.leaf, { at: [0.5, 0.35, 0.2] }), ...[[0, 0.85, 0.2], [-0.4, 0.6, 0.45], [0.5, 0.72, 0.4], [0.2, 0.5, 0.62]].map(([x, y, z], i) => part(ball(0.11, 6, 5), i % 2 ? C.pink : C.yel, { at: [x, y, z] }))]),
  home: () => bake([part(box(3.4, 2.1, 3), '#ffe3b0', { at: [0, 1.05, 0] }), part(tube(1.0, 3.1, 1.5, 4), '#d9653b', { at: [0, 2.8, 0], rot: [0, Math.PI / 4, 0], size: [1, 1, 0.92] }), part(box(0.8, 1.4, 0.06), C.grn, { at: [0.7, 0.72, 1.52] }), part(box(0.8, 0.8, 0.06), C.sky, { at: [-0.7, 1.15, 1.52] }), part(box(3.9, 0.2, 3.5), '#cfc2b0', { at: [0, 0.1, 0] })]),
  hut: () => bake([part(cone(1.6, 1.2, 4), '#e0b45e', { at: [0, 2.5, 0], rot: [0, Math.PI / 4, 0] }), ...[[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]].map(([x, z]) => part(tube(0.07, 0.07, 2, 6), C.bark, { at: [x, 1, z] })), part(box(1.9, 0.14, 1.9), C.wood, { at: [0, 0.8, 0] })]),
  rice: () => { const p = []; for (let i = 0; i < 9; i++) p.push(part(cone(0.1, 0.75, 4), i % 3 ? '#8ed13f' : '#c9e04f', { at: [((i * 7) % 5 - 2) * 0.28, 0.36, ((i * 3) % 4 - 1.5) * 0.3], rot: [0, i, (i % 3 - 1) * 0.16] })); return bake(p); },
  janur: () => { const p = [part(tube(0.05, 0.08, 4, 6), C.yel, { at: [0, 2, 0] })]; for (let i = 0; i < 7; i++) { const a = i * 0.27; p.push(part(tube(0.04 - i * 0.003, 0.045 - i * 0.003, 0.5, 5), C.yel, { at: [Math.sin(a) * i * 0.2, 4.2 + Math.cos(a) * 0.35 * Math.min(i, 3) * 0.55 - Math.max(0, i - 3) * 0.12, 0], rot: [0, 0, -a - 0.1] })); } p.push(part(box(0.32, 0.6, 0.04), C.cream, { at: [1.32, 3.5, 0] }), part(cone(0.18, 0.3, 4), C.pink, { at: [1.32, 3.06, 0], rot: [Math.PI, 0, 0] }), part(box(0.3, 0.35, 0.04), C.red, { at: [0.14, 2.6, 0.02] }), part(box(0.3, 0.35, 0.04), C.cream, { at: [0.14, 1.9, 0.02] })); return bake(p); },
  shop: () => bake([part(box(4.2, 5.2, 3.4), '#ffb35c', { at: [0, 2.6, 0], fn: (x, y) => (y > 2.25 ? '#ff7f4a' : null) }), part(box(4.3, 0.25, 1.3), C.red, { at: [0, 2.5, 2.1], rot: [0.25, 0, 0], fn: stripes(C.red, C.cream, 0.45) }), part(box(3.4, 1.9, 0.08), '#5b3a5e', { at: [0, 1.0, 1.72] }), part(box(0.9, 1.1, 0.08), '#ffe98a', { at: [-1.1, 3.9, 1.72] }), part(box(0.9, 1.1, 0.08), '#ffe98a', { at: [1.1, 3.9, 1.72] }), part(box(2.6, 0.6, 0.1), C.cream, { at: [0, 2.95, 1.76], fn: (x, y) => (Math.abs(y) < 0.12 && Math.abs(x) < 1.0 ? C.blu : null) })]),
  shop2: () => bake([part(box(3.8, 6.6, 3.4), '#7fd8d0', { at: [0, 3.3, 0], fn: (x, y) => (Math.abs(((y + 9) % 2.2) - 1.1) > 1.02 ? C.cream : null) }), part(box(4.0, 0.25, 1.2), C.grn, { at: [0, 2.4, 2.0], rot: [0.25, 0, 0], fn: stripes(C.grn, C.cream, 0.45) }), part(box(3.0, 1.8, 0.08), '#5b3a5e', { at: [0, 0.95, 1.72] }), ...[[-0.95, 3.6], [0.95, 3.6], [-0.95, 5.5], [0.95, 5.5]].map(([x, y]) => part(box(0.95, 1.0, 0.08), '#ffe98a', { at: [x, y, 1.72] })), part(box(0.7, 2.2, 0.12), C.pink, { at: [2.1, 4.2, 1.6], fn: (x, y) => (Math.abs(((y + 9) % 0.55) - 0.27) < 0.09 ? C.cream : null) })]),
  post: () => bake([part(tube(0.07, 0.1, 5.4, 7), '#8d93a8', { at: [0, 2.7, 0] }), part(box(1.1, 0.1, 0.1), '#8d93a8', { at: [0.5, 5.3, 0] }), part(ball(0.2, 8, 6), '#fff2a8', { at: [1.0, 5.2, 0] })]),
  pine: () => pineShape(),
  rock: () => bake([part(ball(0.9, 7, 5), '#8b7f94', { at: [0, 0.3, 0], size: [1.2, 0.8, 1] }), part(ball(0.6, 6, 5), '#a497ad', { at: [0.8, 0.2, 0.3] })]),
  sail: () => bake([part(slab([[-1.7, 0.7], [-1.0, 0], [1.0, 0], [1.7, 0.7]], 0.7), C.cream, { fn: (x, y) => (y > 0.4 ? C.red : null) }), part(slab([[-1.2, 1.0], [1.1, 1.2], [0, 3.4]], 0.05), C.yel, { fn: (x, y) => (Math.floor(y * 2) % 2 ? C.pink : null) }), part(tube(0.05, 0.05, 3, 5), C.bark, { at: [0, 2, 0] })]),
};

// ------------------------------------------------ dangers further down the road
export const log = () => mesh([part(tube(0.62, 0.62, 3.4, 14), '#a8693c', { rot: [0, 0, P2] }), part(tube(0.5, 0.5, 3.44, 12), '#e8b878', { rot: [0, 0, P2] }), part(tube(0.25, 0.25, 3.47, 10), '#c98a4b', { rot: [0, 0, P2] }), part(tube(0.09, 0.12, 0.4, 6), '#8a5230', { at: [0.7, 0.7, 0] }), part(tube(0.09, 0.12, 0.35, 6), '#8a5230', { at: [-0.9, -0.3, 0.6], rot: [2, 0, 0] })]);
/** A cheeky monkey hanging over the road. Takes the top thing. */
export function thief(side) {
  const g = new THREE.Group(), m = new THREE.Group(), F = '#7a4a30', S = '#f0c090';
  g.add(mesh([part(tube(0.13, 0.2, 5.6, 8), C.bark, { at: [side * 4.9, 2.8, 0] }), part(tube(0.09, 0.12, 3.4, 7), C.bark, { at: [side * 3.3, 5.3, 0], rot: [0, 0, P2 + side * 0.12] }), ...[0, 1, 2, 3].map((k) => part(ball(0.7, 9, 7), k % 2 ? C.leaf : C.leaf2, { at: [side * (3.6 + k * 0.6), 5.7 + (k % 2) * 0.35, (k % 3 - 1) * 0.4], size: [1.2, 0.8, 1] }))]));
  m.add(mesh([part(ball(0.34, 12, 9), F, { at: [0, -0.95, 0], size: [0.9, 1.15, 0.85] }), part(ball(0.32, 12, 9), F, { at: [0, -0.4, 0.06] }), part(ball(0.24, 10, 8), S, { at: [0, -0.43, 0.2] }), part(ball(0.12, 7, 6), S, { at: [-0.34, -0.38, 0] }), part(ball(0.12, 7, 6), S, { at: [0.34, -0.38, 0] }), part(ball(0.048, 6, 5), C.ink, { at: [-0.1, -0.36, 0.42] }), part(ball(0.048, 6, 5), C.ink, { at: [0.1, -0.36, 0.42] }), part(box(0.5, 0.1, 0.06), C.red, { at: [0, -0.24, 0.33] }), part(pill(0.075, 0.8, 7), F, { at: [-0.16, 0.05, 0] }), part(pill(0.075, 0.7, 7), F, { at: [0.42, -1.05, 0.1], rot: [0, 0, 0.7] }), part(pill(0.075, 0.7, 7), F, { at: [-0.4, -1.15, 0.1], rot: [0, 0, -0.5] })]));
  m.position.set(side * 1.9, 5.15, 0); g.add(m); g.userData.m = m; return g;
}
/** Two ways to go: build here, or ride on. */
export function arch() {
  const post = (x, c) => [part(tube(0.16, 0.2, 5.2, 8), C.cream, { at: [x, 2.6, 0] }), part(ball(0.28, 10, 8), c, { at: [x, 5.35, 0] })];
  const g = mesh([...post(-3.75, C.grn), ...post(0, C.yel), ...post(3.75, C.red), part(box(3.5, 1.15, 0.12), C.grn, { at: [-1.87, 4.45, 0] }), part(box(3.5, 1.15, 0.12), C.red, { at: [1.87, 4.45, 0] }), part(box(3.2, 0.12, 0.16), C.cream, { at: [-1.87, 4.95, 0] }), part(box(3.2, 0.12, 0.16), C.cream, { at: [-1.87, 3.95, 0] }), part(box(3.2, 0.12, 0.16), C.cream, { at: [1.87, 4.95, 0] }), part(box(3.2, 0.12, 0.16), C.cream, { at: [1.87, 3.95, 0] }),
    part(box(0.75, 0.42, 0.1), C.cream, { at: [-1.87, 4.3, 0.08] }), part(tube(0.05, 0.62, 0.36, 4), C.cream, { at: [-1.87, 4.68, 0.08], rot: [0, Math.PI / 4, 0], size: [1, 1, 0.2] }), part(cone(0.36, 0.5, 3), C.cream, { at: [1.87, 4.55, 0.08], size: [1, 1, 0.2] }), part(box(0.2, 0.36, 0.1), C.cream, { at: [1.87, 4.2, 0.08] })]);
  return g;
}
/** Quiet paint on the road: a soft lane and small arrows that show which half is meant. */
export function lane(x0, x1, len) {
  const w = x1 - x0, mid = (x0 + x1) / 2, n = Math.round(len / 1.5), base = [], arrows = [];
  for (let i = 0; i < n; i++) base.push(part(box(w, 0.01, len / n), '#ffffff', { at: [mid, 0.026, -((i + 0.5) * len) / n] }));
  for (let i = 0; i < Math.floor(len / 4.2); i++) { const z = -(i * 4.2 + 2.4); for (const s of [-1, 1]) arrows.push(part(box(0.2, 0.012, 0.8), '#ffffff', { at: [mid + s * 0.27, 0.04, z], rot: [0, s * 0.75, 0] })); }
  return [bake(base), bake(arrows)];
}
export const ufo = () => { const g = new THREE.Group(); g.add(mesh([part(ball(1.0, 18, 10), C.steel, { size: [1.3, 0.3, 1.3] }), part(ball(0.55, 14, 10), '#9ff5ff', { at: [0, 0.24, 0], size: [1, 0.85, 1] }), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => part(ball(0.11, 7, 5), i % 2 ? C.pink : C.yel, { at: [Math.sin(i * 0.785) * 1.08, -0.08, Math.cos(i * 0.785) * 1.08] }))])); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.7, 5, 20, 1, true).translate(0, -2.6, 0), new THREE.MeshBasicMaterial({ color: '#9dffb0', transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide })); g.add(b); g.userData.beam = b; return g; };
/** One bead of the giant snake, and its head. */
export const bead = () => bake([part(ball(0.21, 10, 7), '#5ed14a'), part(ball(0.13, 7, 5), '#ffe14a', { at: [0, 0, 0.13], size: [1, 1, 0.6] })]);
export const snakeHead = () => mesh([part(ball(0.33, 12, 9), '#5ed14a', { size: [1.05, 0.75, 1.2] }), part(ball(0.12, 8, 6), '#ffffff', { at: [-0.17, 0.2, 0.18] }), part(ball(0.12, 8, 6), '#ffffff', { at: [0.17, 0.2, 0.18] }), part(ball(0.06, 6, 5), C.ink, { at: [-0.17, 0.22, 0.28] }), part(ball(0.06, 6, 5), C.ink, { at: [0.17, 0.22, 0.28] }), part(box(0.04, 0.02, 0.35), C.red, { at: [0, -0.06, 0.52] }), part(box(0.12, 0.02, 0.04), C.red, { at: [0, -0.06, 0.7] })]);
/** What people really do with a pothole: stick a branch in it, so that everybody sees it from far away. */
export const warning = (k = 0) => mesh([part(tube(0.035, 0.05, 1.5, 6), '#8a5a3a', { at: [0, 0.7, 0], rot: [0, 0, k % 2 ? 0.12 : -0.12] }), ...[[0.22, 1.25, 0.5], [-0.24, 1.1, -0.5], [0.16, 0.85, 0.7], [-0.05, 1.55, 0]].map(([x, y, r], i) => part(ball(0.24, 8, 6), i % 2 ? '#2fae3f' : '#45c24e', { at: [x, y, 0], size: [1.25, 0.6, 0.5], rot: [0, 0, r] })), part(box(0.34, 0.24, 0.03), '#ea2a2a', { at: [0.2, 0.52, 0.03], rot: [0, 0, -0.1] })]);
/** Floats over a helper that is resting. */
export const zed = () => mesh([part(box(0.62, 0.15, 0.12), '#ffffff', { at: [0, 0.29, 0] }), part(box(0.62, 0.15, 0.12), '#ffffff', { at: [0, -0.29, 0] }), part(box(0.74, 0.15, 0.12), '#ffffff', { rot: [0, 0, 0.76] })]);
/** Which way to steer to get under a tipping tower. */
export const arrow = () => mesh([part(box(1.1, 0.1, 0.5), '#fffdf2', { at: [0.35, 0, 0] }), part(box(0.95, 0.1, 0.42), '#fffdf2', { at: [0.98, 0, 0.27], rot: [0, 0.78, 0] }), part(box(0.95, 0.1, 0.42), '#fffdf2', { at: [0.98, 0, -0.27], rot: [0, -0.78, 0] })]);
// ---------------------------------------------- what flies up there
export const plane = () => { const g = new THREE.Group(), pr = mesh([part(box(0.12, 1.5, 0.05), C.ink), part(ball(0.13, 8, 6), C.yel)]); g.add(mesh([part(pill(0.42, 2.1), C.red, { rot: [P2, 0, 0] }), part(box(4.2, 0.12, 0.8), C.cream, { at: [0, 0.12, 0.25] }), part(box(1.6, 0.1, 0.5), C.cream, { at: [0, 0.1, -1.25] }), part(box(0.1, 0.8, 0.5), C.red, { at: [0, 0.45, -1.3] }), part(ball(0.27, 10, 8), C.sky, { at: [0, 0.42, 0.35] })])); pr.position.z = 1.55; g.add(pr); g.userData.tick = (t) => { pr.rotation.z = t * 30; }; return g; };
export const balloon = () => { const g = new THREE.Group(); g.add(mesh([part(ball(1.5, 18, 14), C.org, { at: [0, 2.4, 0], size: [1, 1.15, 1], fn: (x, y, z) => (Math.floor((Math.atan2(x, z) / Math.PI) * 5 + 10) % 2 ? C.cream : null) }), part(soft(0.7, 0.5, 0.7, 0.08), '#c9873f', { at: [0, 0, 0] }), ...[[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]].map(([x, z]) => part(tube(0.02, 0.02, 1.1, 4), C.ink, { at: [x, 0.75, z] }))])); return g; };
export const sat = () => { const g = new THREE.Group(); g.add(mesh([part(soft(0.7, 0.7, 1.1, 0.08), C.yel), part(box(2.0, 0.06, 0.85), C.blu, { at: [-1.5, 0, 0] }), part(box(2.0, 0.06, 0.85), C.blu, { at: [1.5, 0, 0] }), part(cone(0.42, 0.35, 14), C.steel, { at: [0, 0.55, 0.2], rot: [Math.PI, 0, 0] }), ...[-2.1, -1.5, -0.9, 0.9, 1.5, 2.1].map((x) => part(box(0.05, 0.08, 0.86), C.cream, { at: [x, 0.01, 0] }))])); return g; };
export const astro = () => { const g = new THREE.Group(), a = new THREE.Group(); g.add(mesh([part(pill(0.36, 0.4), '#ffffff'), part(ball(0.44, 14, 10), '#ffffff', { at: [0, 0.72, 0] }), part(ball(0.33, 12, 9), C.ink, { at: [0, 0.72, 0.17] }), part(ball(0.09, 6, 5), '#ffffff', { at: [-0.12, 0.84, 0.46] }), part(soft(0.62, 0.7, 0.3, 0.08), C.steel, { at: [0, 0.12, -0.36] }), part(pill(0.15, 0.36), '#ffffff', { at: [-0.2, -0.6, 0.1], rot: [0.5, 0, -0.15] }), part(pill(0.15, 0.36), '#ffffff', { at: [0.2, -0.62, 0], rot: [-0.2, 0, 0.15] }), part(pill(0.13, 0.36), '#ffffff', { at: [-0.5, 0.05, 0.1], rot: [0, 0, -0.9] }), part(box(0.22, 0.13, 0.04), C.red, { at: [0.1, 0.2, 0.35] })])); a.position.set(0.32, 0.28, 0); a.add(mesh([part(pill(0.13, 0.4), '#ffffff', { at: [0.12, 0.3, 0], rot: [0, 0, -0.35] })])); g.add(a); g.userData.tick = (t) => { a.rotation.z = Math.sin(t * 6) * 0.5; }; return g; };
export const moonball = () => mesh([part(ball(3, 28, 20), '#fff3c4'), ...[[-1.1, 1.3, 2.4, 0.5], [1.4, 0.4, 2.55, 0.38], [0.3, -1.6, 2.45, 0.6], [-1.7, -0.7, 2.3, 0.34], [1.0, 1.9, 2.0, 0.3]].map(([x, y, z, r]) => part(ball(r, 10, 8), '#e6cf8d', { at: [x, y, z], size: [1, 1, 0.4] }))]);
export const ringed = () => mesh([part(ball(2.1, 24, 18), C.lil, { fn: (x, y) => (Math.floor((y + 9) * 1.6) % 2 ? '#c79bff' : null) }), part(ring(3.2, 0.2, 40), C.yel, { rot: [1.25, 0.25, 0], size: [1, 1, 0.3] }), part(ring(3.7, 0.12, 40), C.org, { rot: [1.25, 0.25, 0], size: [1, 1, 0.3] })]);
export const shuttle = () => { const g = new THREE.Group(), f = mesh([part(cone(0.3, 1.2, 10), '#ff8a2a', { at: [0, -1.6, 0], rot: [Math.PI, 0, 0] })], { mat: glow(), ink: false, shade: false }); g.add(mesh([part(pill(0.5, 1.4), C.cream), part(cone(0.42, 0.8, 14), C.red, { at: [0, 1.35, 0] }), part(ball(0.22, 10, 8), C.sky, { at: [0, 0.4, 0.42] }), ...[0, 2.1, 4.2].map((r) => part(box(0.1, 0.8, 0.6), C.red, { at: [Math.sin(r) * 0.55, -0.85, Math.cos(r) * 0.55], rot: [0, r, 0] }))]), f); g.userData.tick = (t) => { f.scale.y = 1 + Math.sin(t * 40) * 0.3; }; return g; };
export const puffs = () => mesh([part(ball(1.3, 14, 10), '#ffffff'), part(ball(0.95, 12, 9), '#ffffff', { at: [1.35, -0.2, 0] }), part(ball(0.9, 12, 9), '#ffffff', { at: [-1.3, -0.25, 0.1] }), part(ball(0.7, 10, 8), '#ffffff', { at: [2.2, -0.4, 0] })], { ink: false });
export const flag = (c = C.yel) => mesh([part(tube(0.06, 0.08, 4.2, 6), C.cream, { at: [0, 2.1, 0] }), part(slab([[0, 4.1], [1.5, 3.65], [0, 3.2]], 0.06), c)]);
export const pineShape = () => bake([part(tube(0.14, 0.2, 1.4, 7), C.bark, { at: [0, 0.7, 0] }), part(cone(1.3, 1.7, 9), '#1f7a5a', { at: [0, 1.9, 0] }), part(cone(1.05, 1.5, 9), '#26906a', { at: [0, 2.8, 0] }), part(cone(0.75, 1.3, 9), '#2fa67c', { at: [0, 3.7, 0] })]);

// ------------------------------------------------ the village at the end
const WALLS = ['#ffb0cc', '#9fe6d2', '#ffe08f', '#a9cdfb', '#ffc59a', '#cdb6f7'], ROOFS = [C.red, C.blu, C.org, C.grn, C.pink, C.teal];
/** A little stilt house with its lights on. Every one a bit different. */
export function villa(k) {
  const g = new THREE.Group(), w = WALLS[k % 6], r = ROOFS[(k * 5 + 2) % 6], tall = k % 3 === 1 ? 1.5 : 1;
  g.add(mesh([...[[-1, -0.8], [1, -0.8], [-1, 0.8], [1, 0.8]].map(([x, z]) => part(tube(0.09, 0.09, 0.8, 6), C.bark, { at: [x, 0.4, z] })), part(box(2.6, 0.14, 2.3), C.wood, { at: [0, 0.8, 0.15] }), part(box(2.1, 1.4 * tall, 1.6), w, { at: [0, 0.87 + 0.7 * tall, -0.1] }), part(tube(0.12, 1.85, 1.15, 4), r, { at: [0, 1.42 + 1.4 * tall, -0.1], rot: [0, Math.PI / 4, 0], size: [1.05, 1, 0.9] }), part(box(0.5, 0.95, 0.05), C.bark, { at: [0.5, 1.35, 0.72] }), part(soft(0.7, 0.1, 0.9, 0.03), C.wood, { at: [0.5, 0.5, 1.5], rot: [0.65, 0, 0] })]));
  g.add(mesh([part(box(0.6, 0.5, 0.04), '#ffe98a', { at: [-0.45, 1.5, 0.72] }), ...(tall > 1 ? [part(box(0.5, 0.45, 0.04), '#ffe98a', { at: [-0.45, 2.4, 0.72] }), part(box(0.5, 0.45, 0.04), '#ffe98a', { at: [0.45, 2.4, 0.72] })] : [])], { mat: glow(), shade: false }));
  return g;
}
export function party() {
  const g = new THREE.Group(), flame = new THREE.Group();
  g.add(mesh([...[0, 1, 2, 3].map((i) => part(tube(0.1, 0.1, 1.3, 6), C.bark, { at: [0, 0.12, 0], rot: [P2, 0, i * 0.785] })), ...Array.from({ length: 9 }, (_, i) => part(ball(0.17, 6, 5), C.grey, { at: [Math.sin(i * 0.7) * 0.85, 0.08, Math.cos(i * 0.7) * 0.85] }))]));
  for (const [r, h, c, y] of [[0.42, 1.2, '#ff7a2a', 0.65], [0.27, 0.8, '#ffd21f', 0.5], [0.13, 0.45, '#fff6c0', 0.36]]) flame.add(put(mesh([part(cone(r, h, 8), c)], { mat: glow(), ink: false, shade: false }), 0, y, r * 0.4));
  g.add(flame); g.userData.flame = flame; return g;
}
/** Lamps on a string between two tall sticks. */
export function lights(w) {
  const cols = ['#ffe98a', '#ff9ac0', '#9ff0d0', '#ffc27a'], wire = [], bulbs = [], y = (x) => 3.7 - 1.1 * (1 - (x / (w / 2)) ** 2);
  for (const s of [-1, 1]) wire.push(part(tube(0.07, 0.09, 3.9, 6), C.wood, { at: [(s * w) / 2, 1.95, 0] }));
  const n = Math.round(w / 0.8); for (let i = 0; i < n; i++) { const a = -w / 2 + (w * i) / n, b = -w / 2 + (w * (i + 1)) / n; wire.push(part(tube(0.02, 0.02, Math.hypot(b - a, y(b) - y(a)), 4), C.ink, { at: [(a + b) / 2, (y(a) + y(b)) / 2, 0], rot: [0, 0, Math.atan2(y(b) - y(a), b - a) + P2] })); if (i) bulbs.push(part(ball(0.15, 8, 6), cols[i % 4], { at: [a, y(a) - 0.18, 0] })); }
  return grp(mesh(wire), mesh(bulbs, { mat: glow(), shade: false }));
}
export const bird = (c) => { const g = new THREE.Group(), b = mesh([part(ball(0.15, 8, 6), c, { size: [0.8, 0.8, 1.4] }), part(ball(0.095, 7, 5), c, { at: [0, 0.08, 0.2] }), part(cone(0.035, 0.12, 5), C.org, { at: [0, 0.07, 0.33], rot: [P2, 0, 0] })]); const w = [-1, 1].map((s) => { const j = new THREE.Group(); j.add(mesh([part(ball(0.2, 7, 5), c, { at: [s * 0.2, 0, 0], size: [1.2, 0.14, 0.65] })])); g.add(j); return j; }); g.add(b); g.userData.w = w; return g; };
