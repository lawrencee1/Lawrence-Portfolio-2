// Tern: a semaphore mast rebuilt as a sprinter. White and signal red, an open lattice waist, a long swept
// head with a black crown, and two railway-style signal arms on the shoulders that rise when it winds up.
import * as THREE from '../../vendor/three/three.bundle.min.js';
import { Builder, Machine, Ram, Spring, stencil, hazard, lathe, plate, box, cyl, ring, ball, tube } from './kit.js';

const dims = { hipW: .32, shoulderW: .72, shoulderY: .72, torsoLen: .82, neckLen: .12, headR: .205, upperArm: .54, foreArm: .50, gloveLen: .34, gloveR: .145, thigh: .66, shin: .66, footLen: .42, ankleH: .15, armR: .075, chestR: .25, waistY: .07 };

const slots = {
  white: { c: 0xe4e9ea, r: .26, wear: .24, grain: .08, stain: 0x6b4a34, sk: .42 },
  red: { c: 0xd3240f, r: .28, wear: .42, grain: .08, stain: 0x2c100a, sk: .42 },
  black: { c: 0x14181c, r: .20, wear: .3, grain: .06, stain: 0x59615f, sk: .3 },
  frame: { c: 0x39434a, m: .7, r: .42, wear: .3, grain: .3, stain: 0x5a2f18, sk: .4 },
  alu: { c: 0xb6bec3, m: .76, r: .34, grain: .25, stain: 0x4e4438, sk: .4 },
  chrome: { c: 0xe0e3e4, m: .86, r: .13, grain: .03, sk: .1 },
  rubber: { c: 0x25282b, r: .6, grain: .3, stain: 0x5c5a50, sk: .3 },
  hole: { c: 0x050607, r: .9, sk: 0 },
  eye: { c: 0x66bfff, r: .1, grain: 0, glow: 1, sk: 0 },
  lampR: { c: 0xff2408, r: .12, grain: 0, glow: 2, sk: 0 },
  lampG: { c: 0x1fe07a, r: .12, grain: 0, glow: 3, sk: 0 },
};
const WHITE = '#dfe4e6', RED = '#d3240f', BLACK = '#14181c';
const decals = {
  num: [260, 300, (c, w, h) => stencil(c, '3', 20, 10, w - 40, h - 20, BLACK, { weight: 1.5 }), BLACK],
  name: [420, 96, (c, w, h) => stencil(c, 'TERN', 8, 8, w - 16, h - 16, WHITE, { weight: 1.2 }), WHITE],
  blade: [512, 110, (c, w, h) => { c.fillStyle = WHITE; c.beginPath(); c.moveTo(w * .70, 0); c.lineTo(w * .80, 0); c.lineTo(w * .74, h / 2); c.lineTo(w * .80, h); c.lineTo(w * .70, h); c.lineTo(w * .64, h / 2); c.fill(); }, WHITE],
  bladeB: [512, 110, (c, w, h) => { c.fillStyle = BLACK; c.beginPath(); c.moveTo(w * .70, 0); c.lineTo(w * .80, 0); c.lineTo(w * .74, h / 2); c.lineTo(w * .80, h); c.lineTo(w * .70, h); c.lineTo(w * .64, h / 2); c.fill(); }, BLACK],
  panel: [256, 256, (c, w, h) => { c.strokeStyle = 'rgba(30,40,46,.8)'; c.lineWidth = 4; c.beginPath(); c.moveTo(16, 16); c.lineTo(w - 16, 16); c.lineTo(w - 40, h - 16); c.lineTo(40, h - 16); c.closePath(); c.stroke(); c.beginPath(); c.moveTo(24, h * .45); c.lineTo(w - 24, h * .45); c.stroke(); stencil(c, 'NO STEP', 60, h * .7, w - 120, 24, 'rgba(30,40,46,.9)'); }, '#1e282e'],
  haz: [320, 48, (c, w, h) => hazard(c, w, h, WHITE, RED, 40), WHITE],
};
const taper = (y0, y1, k0, k1) => (p) => { const t = THREE.MathUtils.clamp((p.y - y0) / (y1 - y0), 0, 1), k = k0 + (k1 - k0) * t; p.x *= k; p.z *= k; };
const strut = (a, b, r, o = {}) => tube([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], b], r, { seg: 1, rad: 6, edge: .3, ...o });

function build(bones, d) {
  const k = new Builder({ slots, decals, seed: 303, look: { primer: 0x7a7f82, rim: 0x101820, rustK: .8, wet: .75 } }), rams = [], loose = [], arms = [];

  /* ---- pelvis with the forked tail ---- */
  k.on(bones.pelvis)
    .add('frame', box(.24, .11, .15, { b: .02 }), { at: [0, .0, 0] })
    .add('white', plate([[-.12, .06], [.12, .06], [.10, -.02], [.0, -.17], [-.10, -.02]], .035, { b: .012 }), { at: [0, .005, -.092], face: 'front', rot: [.12, 0, 0] })
    .add('red', plate([[-.045, .05], [.045, .05], [0, -.06]], .02, { b: .006 }), { at: [0, .0, -.114], face: 'front', rot: [.12, 0, 0] })
    .add('frame', box(.17, .07, .06, { b: .012 }), { at: [0, .01, .095] });
  for (const s of [1, -1]) k.on(bones.pelvis, s)
    .add('alu', cyl(.075, .05, { b: .01 }), { at: [.15, 0, 0], axis: 'x' })
    .add('white', plate([[-.07, .07], [.055, .085], [.075, .01], [.02, -.10], [-.05, -.08], [-.085, 0]], .02, { b: .008 }), { at: [.195, .02, 0], face: 'right', rot: [0, 0, .10] })
    .add('red', box(.004, .03, .10, { b: .002 }), { at: [.207, .045, 0], rot: [0, 0, .10] })
    // tail streamer: long blade, swept down and back
    .add('white', plate([[0, .032], [.62, .006], [.64, -.004], [.24, -.045], [0, -.05]], .014, { b: .004 }), { at: [.055, .0, .115], rot: [0, -1.28, 0], warp: (p) => { p.y -= p.x * p.x * .75; }, crease: 40 })
    .add('black', plate([[.40, .017], [.63, .008], [.645, -.004], [.40, -.024]], .018, { b: .004 }), { at: [.055, .0, .115], rot: [0, -1.28, 0], warp: (p) => { p.y -= p.x * p.x * .75; }, crease: 40 });

  /* ---- chest: open mast below, ship's prow above ---- */
  const W0 = .085, W1 = .135, Y0 = .03, Y1 = .44;
  k.on(bones.chest)
    .add('frame', lathe([[0, -.03], [.115, -.03], [.125, -.01], [.125, .02], [.10, .035], [0, .035]], { seg: 22 }))
    .add('alu', cyl(.034, .46), { at: [0, .22, 0] })
    .add('rubber', tube([[.03, .02, .05], [.045, .16, .07], [.03, .30, .065], [.04, .44, .08]], .012, { rad: 6, seg: 10 }))
    .add('red', tube([[-.03, .02, .05], [-.05, .15, .065], [-.03, .28, .07], [-.05, .44, .07]], .009, { rad: 6, seg: 10 }));
  const corner = (i, t) => { const w = W0 + (W1 - W0) * t, a = [[1, 1], [-1, 1], [-1, -1], [1, -1]][i % 4]; return [a[0] * w, Y0 + (Y1 - Y0) * t, a[1] * w * .8]; };
  for (let i = 0; i < 4; i++) {
    k.add('white', strut(corner(i, 0), corner(i, 1), .0135));
    for (let j = 0; j < 3; j++) k.add('white', strut(corner(i, j / 3), corner(i + 1, (j + 1) / 3), .0065)).add('white', strut(corner(i + 1, j / 3), corner(i, (j + 1) / 3), .0065));
    for (const t of [1 / 3, 2 / 3]) k.add('red', strut(corner(i, t), corner(i + 1, t), .0095)).add('red', cyl(.018, .022), { at: corner(i, t) });
  }
  // plan view of the prow (x, forward), lofted along Y and pinched toward the waist
  const prow = [[0, .265], [.10, .165], [.225, .05], [.245, -.08], [.15, -.19], [-.15, -.19], [-.245, -.08], [-.225, .05], [-.10, .165]];
  const pinch = (p) => { const t = THREE.MathUtils.clamp((p.z + .17) / .34, 0, 1), q = .62 + .40 * Math.pow(t, .7); p.x *= q; p.y = p.y * q + (1 - t) * .02; };
  k.on(bones.chest)
    .add('white', plate(prow, .34, { b: .018, c: .012 }), { at: [0, .60, 0], face: 'up', warp: pinch, decal: { id: 'panel', box: [0, 0, 0, 0] } })
    .add('red', plate(prow.map(([x, y]) => [x * 1.018, y * 1.018]), .055, { b: .006, c: .012 }), { at: [0, .655, 0], face: 'up', warp: (p) => { const q = .985; p.x *= q; p.y *= q; } })
    .add('frame', plate(prow.map(([x, y]) => [x * .90, y * .86]), .03, { b: .008 }), { at: [0, .785, 0], face: 'up' })
    .add('frame', plate([[-.014, -.15], [.014, -.15], [.018, .16], [-.018, .16]], .034, { b: .006 }), { at: [0, .60, -.266], rot: [-.12, 0, 0] })
    // back: signal box, number, aerials
    .add('frame', box(.25, .29, .07, { b: .016 }), { at: [0, .60, .205] })
    .add('white', plate([[-.115, .125], [.115, .125], [.135, .08], [.105, -.125], [-.105, -.125], [-.135, .08]], .05, { b: .014 }), { at: [0, .60, .245], decal: { id: 'num', box: [0, .005, .15, .19] } })
    .add('hole', box(.17, .035, .02), { at: [0, .447, .225] })
    .bolts('alu', [[-.095, .70, .271], [.095, .70, .271], [-.085, .495, .271], [.085, .495, .271]], .009, { axis: 'z' })
    .add('frame', lathe([[0, 0], [.09, 0], [.085, .03], [.065, .045], [0, .045]], { seg: 22 }), { at: [0, .79, 0] });
  for (let i = 0; i < 5; i++) k.add('alu', box(.012, .034, .03, { b: .003 }), { at: [-.064 + i * .032, .447, .235] });
  for (const s of [1, -1]) k.on(bones.chest, s)
    .add('frame', ring(.06, .105, .05, { b: .010, seg: 22 }), { at: [.235, .72, 0], axis: 'x' }).add('alu', cyl(.062, .09), { at: [.235, .72, 0], axis: 'x' })
    .boltRing('alu', [.262, .72, 0], 'x', .085, 8, .009)
    // side intakes, angled with the prow
    .add('hole', plate([[-.05, .035], [.05, .05], [.035, -.05], [-.035, -.04]], .02, { b: .004 }), { at: [.118, .545, -.156], face: 'front', rot: [0, -.80, 0] })
    .add('alu', box(.09, .008, .02, { b: .002 }), { at: [.121, .560, -.160], rot: [0, -.80 + Math.PI, 0] }).add('alu', box(.08, .008, .02, { b: .002 }), { at: [.119, .537, -.158], rot: [0, -.80 + Math.PI, 0] })
    .add('alu', cyl(.014, .05), { at: [.10, .79, .20] }).add('black', tube([[.10, .80, .20], [.115, 1.00, .235], [.135, 1.16, .285]], (t) => .006 - .0035 * t, { rad: 5, seg: 4 }));
  k.on(bones.chest).add('red', ball(.012, { rows: 4, seg: 8 }), { at: [.136, 1.165, .287] }).add('red', ball(.012, { rows: 4, seg: 8 }), { at: [-.136, 1.165, .287] });

  /* ---- neck and head ---- */
  k.on(bones.neck).add('alu', cyl(.035, .15), { at: [0, .05, .01] }).add('frame', ring(.036, .058, .022, { b: .004 }), { at: [0, .02, .01] }).add('frame', ring(.036, .058, .022, { b: .004 }), { at: [0, .065, .01] })
    .add('rubber', tube([[.05, -.02, .05], [.065, .05, .075], [.04, .12, .05]], .009, { rad: 6, seg: 8 })).add('rubber', tube([[-.05, -.02, .05], [-.065, .05, .075], [-.04, .12, .05]], .009, { rad: 6, seg: 8 }));
  // side profiles, +x = forward; the warp narrows the skull toward the beak and the tail
  const sweep = (w) => (p) => { const f = p.x, t = f > 0 ? THREE.MathUtils.clamp(f / .34, 0, 1) : THREE.MathUtils.clamp(-f / .46, 0, 1); p.z *= f > 0 ? 1 - .80 * t : 1 - (w ?? .55) * t; };
  k.on(bones.head)
    .add('frame', cyl(.062, .05), { at: [0, .01, .01] })
    .add('white', plate([[-.17, .055], [-.08, .015], [.10, .015], [.215, .060], [.215, .125], [-.24, .175]], .215, { b: .020, c: .010 }), { face: 'right', warp: sweep() })
    // the eyes: one swept slit in a black prow, so it reads from the front as well as the side
    .add('black', plate([[0, .262], [.034, .215], [.134, .035], [.134, -.10], [-.134, -.10], [-.134, .035], [-.034, .215]], .062, { b: .008, c: .003 }), { at: [0, .137, 0], face: 'up' })
    .add('eye', plate([[.030, .2265], [.1385, .034], [.1385, -.045], [.10, -.045], [.10, .03], [.030, .16]], .021, { b: .002, c: .001 }), { at: [0, .138, 0], face: 'up', warp: (p) => { p.z += (p.y - .1) * -.10; } })
    .add('eye', plate([[-.030, .2265], [-.1385, .034], [-.1385, -.045], [-.10, -.045], [-.10, .03], [-.030, .16]], .021, { b: .002, c: .001 }), { at: [0, .138, 0], face: 'up', warp: (p) => { p.z += (p.y - .1) * -.10; } })
    .add('black', plate([[.262, .118], [.235, .168], [.13, .228], [-.04, .272], [-.40, .335], [-.43, .322], [-.27, .165], [-.06, .162], [.10, .142]], .235, { b: .022, c: .010 }), { face: 'right', warp: sweep(.80) })
    .add('red', plate([[.20, .048], [.385, .072], [.395, .086], [.385, .098], [.24, .128], [.20, .122]], .185, { b: .010, c: .006 }), { face: 'right', warp: sweep() })
    .add('black', plate([[.22, .082], [.40, .083], [.40, .088], [.22, .090]], .19, { b: .001 }), { face: 'right', warp: sweep() })
    .add('red', plate([[.268, .128], [.238, .178], [.13, .238], [-.04, .282], [-.14, .299], [-.14, .27], [.13, .20], [.25, .12]], .034, { b: .008, c: .004 }), { face: 'right' })
    .add('red', plate([[-.12, .276], [-.42, .372], [-.45, .362], [-.33, .312], [-.10, .262]], .02, { b: .006 }), { face: 'right' });
  for (const s of [1, -1]) k.on(bones.head, s)
    .add('alu', cyl(.030, .02), { at: [.094, .070, .055], axis: 'x' }).boltRing('frame', [.104, .070, .055], 'x', .018, 5, .005);

  /* ---- arms ---- */
  for (const [side, s] of [['R', 1], ['L', -1]]) {
    k.on(bones[`shoulder${side}`], s)
      .add('white', plate([[-.13, -.02], [-.105, .085], [0, .125], [.105, .085], [.13, -.02], [.075, -.075], [-.075, -.075]], .085, { b: .022 }), { at: [.075, .03, 0], face: 'right', rot: [0, 0, -.30], warp: (p) => { p.x *= 1 - p.z * 1.6; p.y *= 1 - p.z * 1.6; } })
      .add('red', plate([[-.10, -.012], [-.082, .062], [0, .092], [.082, .062], [.10, -.012]], .02, { b: .006 }), { at: [.124, .018, 0], face: 'right', rot: [0, 0, -.30] })
      .add('frame', box(.07, .13, .05, { b: .010 }), { at: [.10, .135, .0], rot: [0, 0, -.18] });
    // the signal arm turns on its own pivot
    const p = new THREE.Object3D(); p.name = 'signal-arm'; p.position.set(s * .115, .205, .035); bones[`shoulder${side}`].add(p);
    k.on(p, s)
      .add('frame', cyl(.046, .035), { axis: 'z' }).add('alu', cyl(.022, .055), { axis: 'z' })
      .add('red', plate([[.235, -.054], [.62, -.074], [.585, 0], [.62, .074], [.235, .054]], .016, { b: .005 }), { decal: { id: 'blade', box: [-.32, 0, .62, .15], from: '-z', text: false } })
      .add('white', plate([[.25, -.046], [.605, -.064], [.573, 0], [.605, .064], [.25, .046]], .006, { b: .002 }), { at: [0, 0, .010], decal: { id: 'bladeB', box: [.32, 0, .62, .15], from: 'z', text: false } })
      .add('frame', box(.34, .018, .02, { b: .004 }), { at: [.40, 0, .020] })
      // spectacle plate with its two lamps, then a short counterweight on the far side
      .add('black', plate([[.01, -.044], [.05, -.060], [.25, -.060], [.265, 0], [.25, .060], [.05, .060], [.01, .044]], .024, { b: .006, c: .012 }))
      .add('frame', plate([[-.11, -.034], [.01, -.026], [.01, .026], [-.11, .034]], .034, { b: .008 }));
    for (const [x, slot] of [[.092, 'lampG'], [.195, 'lampR']]) for (const z of [1, -1]) k.add('alu', ring(.038, .048, .014, { b: .003, seg: 20 }), { at: [x, 0, z * .013], axis: 'z' }).add(slot, lathe([[.038, 0, 0], [.028, .010, 0], [0, .015, 0]], { seg: 16 }), { at: [x, 0, z * .011], axis: z > 0 ? 'z' : '-z' });
    arms.push({ obj: p, s, spring: new Spring(70, 7), rest: .95 });

    k.on(bones[`upper${side}`], s)
      .add('alu', ball(.074, { rows: 8 })).add('frame', ring(.062, .080, .022, { b: .004, seg: 20 }), { axis: 'x' })
      .add('frame', cyl(.034, .44), { at: [0, -.27, 0] })
      .add('white', plate([[-.05, .19], [.05, .19], [.062, .10], [.040, -.17], [-.040, -.17], [-.062, .10]], .070, { b: .018 }), { at: [.026, -.275, 0], face: 'right', warp: (p) => { p.z *= p.z > 0 ? 1 : .6; } })
      .add('red', plate([[-.063, .032], [.063, .032], [.057, -.032], [-.057, -.032]], .078, { b: .016 }), { at: [.026, -.225, 0], face: 'right' })
      .add('red', plate([[-.05, .010], [.05, .010], [.049, -.010], [-.049, -.010]], .078, { b: .014 }), { at: [.026, -.305, 0], face: 'right' })
      .clevis('alu', .056, -.54, -.42, .050, .03, .018).add('red', lathe([[0, 0], [.030, 0], [.030, .008], [.014, .013], [0, .013]]), { at: [.064, -.54, 0], axis: 'x' })
      .add('frame', box(.03, .035, .05, { b: .006 }), { at: [.066, -.20, .055] });
    k.on(bones[`fore${side}`], s)
      .add('frame', cyl(.043, .092, { b: .005, seg: 18 }), { axis: 'x' }).add('frame', cyl(.030, .42), { at: [0, -.25, 0] })
      .add('white', plate([[-.028, .17], [.050, .19], [.070, .05], [.050, -.18], [-.050, -.18], [-.050, .02]], .062, { b: .016 }), { at: [.030, -.275, .012], face: 'right' })
      .add('red', plate([[-.052, .024], [.060, .024], [.056, -.024], [-.052, -.024]], .070, { b: .014 }), { at: [.030, -.405, .010], face: 'right' })
      .add('alu', strut([-.022, -.08, .02], [-.022, -.44, .02], .011)).add('chrome', strut([-.022, -.08, -.022], [-.022, -.44, -.022], .009))
      .add('red', plate([[0, .06], [.105, -.02], [.075, -.055], [0, -.075]], .012, { b: .003 }), { at: [.035, -.12, .055], face: 'left' })
      .add('alu', ring(.028, .056, .03, { b: .006 }), { at: [0, -.462, 0] }).add('alu', ball(.044, { rows: 6 }), { at: [0, -.50, 0] })
      .add('frame', box(.028, .035, .045, { b: .006 }), { at: [.060, -.09, .055] });
    const ram = new Ram(bones[`upper${side}`], bones[`fore${side}`], [s * .086, -.20, .060], [s * .080, -.09, .072], { at: new THREE.Vector3(0, -d.upperArm, 0), sign: 1, max: 2.6 });
    k.ram(ram, 'frame', 'chrome', 'red', .75); rams.push(ram);

    // glove: a small hard prow, red with a white nose
    const g = [[-.112, .05], [-.125, -.05], [-.115, -.17], [-.085, -.235], [.085, -.235], [.115, -.17], [.125, -.05], [.112, .05]];
    k.on(bones[`glove${side}`], s)
      .add('alu', lathe([[.03, 0], [.062, -.002], [.070, -.018], [.070, -.035], [.03, -.035]], { b: .004, seg: 20 }))
      .add('red', plate(g, .19, { b: .035 }), { at: [0, -.095, 0], face: 'right', warp: (p) => { const t = THREE.MathUtils.clamp(-p.y / .235, 0, 1); p.z = p.z * (.78 + .30 * Math.sin(t * 2.5)) - .012 * t; } })
      .add('white', plate([[-.108, .045], [-.10, -.03], [.10, -.03], [.108, .045]], .155, { b: .030 }), { at: [-.010, -.302, 0], face: 'right' })
      .add('rubber', plate([[-.118, .012], [.118, .012], [.118, -.012], [-.118, -.012]], .20, { b: .012 }), { at: [-.004, -.258, 0], face: 'right' })
      .add('white', plate([[-.06, .055], [.06, .055], [.045, -.055], [-.045, -.055]], .016, { b: .005 }), { at: [.099, -.135, 0], face: 'right', rot: [0, 0, .04] })
      .add('red', tube([[-.02, -.06, -.10], [-.035, -.11, -.14], [-.045, -.17, -.148], [-.05, -.225, -.132]], (t) => .030 + .008 * Math.sin(t * 2.6), { rad: 9, seg: 9 }));
    for (const z of [-.064, 0, .064]) k.add('black', box(.158, .05, .006, { b: .002 }), { at: [-.010, -.312, z] });
  }

  /* ---- legs ---- */
  for (const [side, s] of [['R', 1], ['L', -1]]) {
    k.on(bones[`thigh${side}`], s)
      .add('alu', ball(.072, { rows: 8 })).add('frame', cyl(.040, .56), { at: [0, -.34, 0] })
      .add('white', plate([[-.075, .24], [.085, .25], [.095, .12], [.050, -.24], [-.055, -.24], [-.085, .10]], .095, { b: .022 }), { at: [.016, -.335, 0], face: 'right', decal: { id: 'panel', box: [0, 0, .15, .40] }, warp: (p) => { p.z *= 1 - .25 * THREE.MathUtils.clamp((.1 - p.y) / .35, 0, 1); } })
      .add('red', plate([[-.080, .035], [.082, .035], [.074, -.035], [-.074, -.035]], .096, { b: .018 }), { at: [.016, -.395, 0], face: 'right' })
      .clevis('alu', .064, -.66, -.55, .056, .035, .02).add('red', lathe([[0, 0], [.034, 0], [.034, .008], [.016, .014], [0, .014]]), { at: [.073, -.66, 0], axis: 'x' })
      .add('frame', box(.03, .04, .05, { b: .006 }), { at: [.080, -.30, -.045] });
    k.on(bones[`shin${side}`], s)
      .add('frame', cyl(.050, .105, { b: .005, seg: 18 }), { axis: 'x' })
      .add('white', plate([[-.045, .075], [.045, .075], [.06, .01], [.0, -.11], [-.06, .01]], .03, { b: .010 }), { at: [0, .005, -.066], face: 'front', rot: [-.08, 0, 0] })
      // open lattice shin behind a white cutwater
      .add('frame', strut([.034, -.03, .03], [.034, -.63, .030], .012)).add('frame', strut([-.034, -.03, .03], [-.034, -.63, .030], .012)).add('alu', cyl(.022, .58), { at: [0, -.33, -.02] })
      .add('white', plate([[-.115, 0], [-.055, .245], [.055, .245], [.075, .10], [.050, -.265], [-.050, -.265], [-.075, .10]].slice(1), .05, { b: .014 }), { at: [0, -.355, -.055], face: 'front', warp: (p) => { p.z += .03 - Math.abs(p.x) * .8; } })
      .add('red', plate([[-.066, .028], [.066, .028], [.062, -.028], [-.062, -.028]], .054, { b: .012 }), { at: [0, -.445, -.057], face: 'front', warp: (p) => { p.z += .03 - Math.abs(p.x) * .8; } })
      .add('alu', ring(.022, .062, .03, { b: .006 }), { at: [0, -.60, 0] }).add('frame', box(.03, .04, .045, { b: .006 }), { at: [.064, -.10, .03] });
    for (let i = 0; i < 5; i++) { const y = -.12 - i * .095, f = i % 2 ? 1 : -1; k.add('white', strut([f * .034, y, .030], [-f * .034, y - .095, .030], .006)); }
    const ram = new Ram(bones[`thigh${side}`], bones[`shin${side}`], [s * .098, -.30, -.045], [s * .084, -.10, .045], { at: new THREE.Vector3(0, -d.thigh, 0), sign: -1, max: 2.2 });
    k.ram(ram, 'frame', 'chrome', 'red', .85); rams.push(ram);
    // webbed foot
    k.on(bones[`foot${side}`], s)
      .add('alu', cyl(.040, .11, { seg: 16 }), { axis: 'x' }).add('frame', plate([[-.09, -.125], [.10, -.125], [.05, .02], [-.045, .02]], .075, { b: .010 }), { face: 'right' })
      .add('white', plate([[-.045, -.13], [.045, -.13], [.10, .24], [.045, .225], [0, .285], [-.045, .225], [-.10, .24]], .034, { b: .010 }), { at: [0, -.112, 0], face: 'up' })
      .add('rubber', plate([[-.042, -.125], [.042, -.125], [.095, .232], [.043, .218], [0, .277], [-.043, .218], [-.095, .232]], .024, { b: .004 }), { at: [0, -.138, 0], face: 'up' })
      .add('red', plate([[.055, .19], [.074, .235], [.045, .222], [0, .28], [-.045, .222], [-.074, .235], [-.055, .19], [0, .20]], .037, { b: .006 }), { at: [0, -.112, 0], face: 'up' });
    for (const x of [-.055, 0, .055]) k.add('red', plate([[.02, .055], [.10, .0], [-.02, .0]], .012, { b: .003 }), { at: [x * 1.0, -.098, -.10 - (x ? 0 : .03)], face: 'right', rot: [0, -x * 4, 0] });
  }

  /* ---- a panel that comes adrift ---- */
  const flap = new THREE.Object3D(); flap.name = 'loose-flap'; flap.position.set(-.15, .775, .06); bones.chest.add(flap);
  k.on(flap).add('white', plate([[-.05, .07], [.05, .07], [.045, -.06], [-.06, -.05]], .014, { b: .004 }), { at: [0, 0, 0], face: 'up' }).bolts('alu', [[-.03, .008, -.05], [.03, .008, -.05]], .007);
  loose.push({ obj: flap, axis: 'z', angle: .75, from: .3 });

  k.flush(); bones.head.children.find((o) => o.isMesh).scale.setScalar(1.16);
  for (const r of rams) r.rod.traverse((o) => { o.castShadow = false; });
  const m = new Machine(k, { rams, loose, tick: (dt, st, me) => {
    const e = st.effort || 0, h = me.sting, p = st.powered ?? 1, g = me.glow, blink = Math.sin(me.time * 5.2) > -.2 ? 1 : .25;
    g.x = me.lamp * (2.9 + 1.6 * e + 1.5 * h); g.y = me.lamp * (.5 + 2.2 * e + 1.8 * h * blink); g.z = me.lamp * 1.5 * (1 - .8 * Math.min(1, e + h));
    for (const a of arms) a.obj.rotation.z = a.s * a.spring.update(dt, p * (a.rest + .42 * e - .5 * h - .35 * me.damage * (a.s > 0 ? 1 : .2)) - (1 - p) * .55);   // up = ready, dropped = down
  } });
  m.extra.push(...arms.map((a) => a.obj)); return m;
}

export const tern = { id: 'tern', name: 'Tern', height: 2.85, dims, build };
