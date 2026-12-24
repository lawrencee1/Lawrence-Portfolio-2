// Bollard: a mooring post that learned to hit back. Cast iron, hazard chevrons, a hawser round its neck
// and a mushroom cap pulled low over two lamps.
import * as THREE from '../../vendor/three/three.bundle.min.js';
import { Builder, Machine, Ram, Dangle, TAU, stencil, hazard, lathe, plate, box, cyl, ring, ball, tube, coil } from './kit.js';

const dims = { hipW: .46, shoulderW: 1.06, shoulderY: .54, torsoLen: .68, neckLen: .03, headR: .21, upperArm: .38, foreArm: .36, gloveLen: .38, gloveR: .20, thigh: .42, shin: .42, footLen: .46, ankleH: .16, armR: .14, chestR: .40, waistY: .06, kneeR: .15 };

const slots = {
  cast: { c: 0x555c60, m: .5, r: .48, wear: .35, grain: .6, stain: 0x5e2e14, sk: .46 },
  black: { c: 0x15171a, r: .42, wear: 1, grain: .5, stain: 0x4a2411, sk: .5 },
  yellow: { c: 0xf2ae14, r: .38, wear: .8, grain: .4, stain: 0x5a2a10, sk: .55 },
  band: { c: 0xf2ae14, r: .40, wear: .5, grain: .4, stain: 0x5a2a10, sk: .45 },
  steel: { c: 0x8b9094, m: .78, r: .42, grain: .5, stain: 0x5a2a12, sk: .5 },
  chrome: { c: 0xdee1e2, m: .86, r: .16, grain: .03, sk: .1 },
  hawser: { c: 0xb9b08c, r: .92, grain: -1, stain: 0x2c2820, sk: .55 },
  blue: { c: 0x2b5f86, r: .9, grain: -1, stain: 0x1c1a16, sk: .5 },
  rubber: { c: 0x26292b, r: .7, grain: .4, stain: 0x5a584c, sk: .3 },
  red: { c: 0xb52a1a, r: .4, wear: .8, grain: .2, sk: .4 },
  hole: { c: 0x050606, r: .9, sk: 0 },
  lamp: { c: 0xffa60c, r: .15, grain: 0, glow: 1, sk: 0 },
  core: { c: 0xffd583, r: .15, grain: 0, glow: 1, sk: 0 },
  ember: { c: 0xff5a10, r: .4, grain: 0, glow: 2, sk: 0 },
};
const YEL = '#f2ae14', BLK = '#15171a';
const chevrons = (c, w, h, n) => { c.fillStyle = YEL; c.fillRect(0, 0, w, h); c.fillStyle = BLK; const p = w / n; for (let i = -1; i <= n; i++) { const x = i * p; c.beginPath(); c.moveTo(x, h); c.lineTo(x + p / 2, 0); c.lineTo(x + p, h); c.lineTo(x + p * .5, h); c.lineTo(x + p / 2 - 0, h); c.lineTo(x + p * .75, h); c.lineTo(x + p / 2, h * .5); c.lineTo(x + p * .25, h); c.fill(); } };
const decals = {
  chev: [1000, 110, (c, w, h) => chevrons(c, w, h, 10), YEL],
  haz: [512, 60, (c, w, h) => hazard(c, w, h, YEL, BLK, 64), YEL],
  num: [300, 260, (c, w, h) => stencil(c, '40', 12, 10, w - 24, h - 20, YEL, { weight: 1.4, bridge: .34, track: 1.2 }), YEL],
  ton: [300, 74, (c, w, h) => stencil(c, 'TONNE', 8, 8, w - 16, h - 16, YEL, { weight: 1.2 }), YEL],
  cast: [360, 60, (c, w, h) => stencil(c, 'BOLLARD', 6, 6, w - 12, h - 12, '#8d9194', { weight: 1 }), '#8d9194'],
  cap: [300, 300, (c, w) => { const m = w / 2; c.translate(m, m); c.strokeStyle = BLK; c.lineWidth = 22; c.beginPath(); c.arc(0, 0, m * .62, 0, TAU); c.stroke(); stencil(c, '40', -48, -40, 96, 80, BLK, { weight: 1.4, bridge: .3 }); }, BLK],
};
const square = (n, kx = 1, kz = 1) => (p) => { const r = Math.hypot(p.x, p.z); if (r < 1e-5) return; const c = Math.abs(p.x / r), s = Math.abs(p.z / r), f = (c ** n + s ** n) ** (-1 / n); p.x *= f * kx; p.z *= f * kz; };

function build(bones, d) {
  const k = new Builder({ slots, decals, seed: 40, fine: .19, look: { primer: 0x5c2513, rim: 0x141008, rustK: 1.15 } }), rams = [], dangles = [], loose = [];

  /* ---- pelvis ---- */
  k.on(bones.pelvis)
    .add('cast', lathe([[0, -.13], [.16, -.13], [.21, -.06], [.225, .03], [.225, .06], [.17, .085], [0, .085]], { seg: 28 }), { warp: square(3, 1, .8) })
    .add('band', lathe([[.224, -.012], [.236, -.008], [.236, .044], [.226, .05]], { b: .003, seg: 28 }), { warp: square(3, 1, .8), decal: { id: 'haz', wrap: [2, -.01, .046] } })
    .add('cast', plate([[-.10, .04], [.10, .04], [.12, -.05], [.06, -.17], [-.06, -.17], [-.12, -.05]], .06, { b: .016 }), { at: [0, .01, -.185], face: 'front', rot: [.08, 0, 0] })
    .add('steel', cyl(.04, .06), { at: [0, -.02, -.215], axis: '-z' })
    .add('cast', box(.26, .12, .06, { b: .02 }), { at: [0, -.02, .175] }).bolts('steel', [[-.09, -.02, .207], [.09, -.02, .207]], .018, { axis: 'z' });
  for (const s of [1, -1]) k.on(bones.pelvis, s).add('cast', cyl(.125, .10, { b: .02 }), { at: [.225, 0, 0], axis: 'x' });

  /* ---- chest: the post ---- */
  k.on(bones.chest)
    .add('rubber', lathe([[.16, -.09], [.20, -.07], [.17, -.045], [.205, -.02], [.18, .005], [.215, .03], [.19, .06]], { b: .006, wear: 9, seg: 26 }), { warp: square(2.6, 1, .85) })
    .add('cast', lathe([[0, .03], [.25, .03], [.315, .07], [.325, .12], [.300, .145], [.345, .21], [.385, .30], [.392, .42], [.365, .505], [.300, .555], [.262, .58], [.262, .64], [.32, .675], [.32, .70], [.22, .715], [0, .715]], { b: .016, seg: 36 }), { warp: square(2.5, 1, .82) })
    .add('band', lathe([[.375, .265], [.392, .27], [.402, .335], [.402, .405], [.396, .418], [.38, .42]], { b: .004, seg: 40 }), { warp: square(2.5, 1, .822), decal: { id: 'chev', wrap: [1, .27, .41] } })
    .rope('hawser', coil((t) => .288 + .012 * Math.sin(t * 19), .585, .665, 2.6, .029, { per: 22, rad: 8, sz: .86, phase: 2.6 }))
    .rope('hawser', tube([[.13, .60, -.235], [.17, .575, -.27], [.18, .50, -.315], [.185, .42, -.325], [.15, .33, -.33], [.155, .25, -.31]], .026, { rad: 8, seg: 20 }))
    .rope('blue', tube(Array.from({ length: 8 }, (_, i) => [.18 + Math.sin(i * TAU / 8) * .034, .455 + i * .0, -.322 + Math.cos(i * TAU / 8) * .034]), .011, { closed: true, seg: 16, rad: 6 }))
    // front: foundry plate, furnace slot
    .add('cast', plate([[-.13, .055], [.13, .055], [.145, 0], [.13, -.055], [-.13, -.055], [-.145, 0]], .03, { b: .009 }), { at: [-.055, .505, -.292], face: 'front', rot: [.32, 0, 0], decal: { id: 'cast', box: [0, 0, .23, .042] } })
    .add('hole', box(.24, .055, .03), { at: [0, .178, -.272] }).add('ember', box(.22, .038, .012), { at: [0, .178, -.283] })
    .add('cast', box(.29, .02, .05, { b: .006 }), { at: [0, .213, -.278] }).add('cast', box(.29, .02, .05, { b: .006 }), { at: [0, .143, -.270] });
  for (let i = 0; i < 6; i++) k.add('cast', box(.014, .06, .035, { b: .004 }), { at: [-.10 + i * .04, .178, -.285] });
  for (const s of [1, -1]) k.on(bones.chest, s)
    .add('cast', ring(.10, .185, .07, { b: .016, seg: 28 }), { at: [.375, .54, 0], axis: 'x' }).boltRing('steel', [.413, .54, 0], 'x', .158, 8, .017)
    .add('steel', cyl(.105, .08), { at: [.37, .54, 0], axis: 'x' })
    // two stub funnels at the back
    .add('cast', lathe([[.05, 0], [.075, 0], [.075, .03], [.058, .04], [.058, .24], [.070, .25], [.070, .29], [.044, .29], [.044, .2], [0, .2]], { b: .006, seg: 20 }), { at: [.20, .47, .335], rot: [.22, 0, -.10] })
    .add('band', lathe([[.057, .13], [.062, .133], [.062, .185], [.057, .188]], { b: .002, seg: 20 }), { at: [.20, .47, .335], rot: [.22, 0, -.10] })
    .add('ember', lathe([[0, .262], [.044, .262], [.044, .27], [0, .27]], { seg: 16 }), { at: [.20, .47, .335], rot: [.22, 0, -.10] })
    .add('cast', box(.10, .05, .08, { b: .01 }), { at: [.20, .47, .315] });
  k.on(bones.chest)                                                              // back: number plate between cast ribs
    .add('black', plate([[-.16, .13], [.16, .13], [.19, .08], [.19, -.10], [.15, -.15], [-.15, -.15], [-.19, -.10], [-.19, .08]], .05, { b: .014 }), { at: [0, .345, .318], decal: { id: 'num', box: [0, .025, .22, .17] } })
    .add('black', box(.24, .06, .03, { b: .008 }), { at: [0, .225, .35], decal: { id: 'ton', box: [0, 0, .20, .048] } })
    .bolts('steel', [[-.15, .435, .345], [.15, .435, .345], [-.15, .245, .345], [.15, .245, .345]], .017, { axis: 'z' });
  for (const x of [-.24, .24]) for (let i = 0; i < 4; i++) k.add('cast', box(.06, .022, .06, { b: .006 }), { at: [x, .26 + i * .055, .285], rot: [0, x > 0 ? .35 : -.35, 0] });

  /* ---- head: the cap ---- */
  k.on(bones.neck).add('cast', lathe([[.14, -.05], [.19, -.04], [.19, .0], [.165, .02], [.165, .05]], { b: .008, seg: 28 }));
  k.on(bones.head)
    .add('cast', lathe([[0, 0], [.168, 0], [.178, .02], [.178, .045], [.160, .055], [.10, .06], [0, .06]], { seg: 30 }))
    .add('hole', lathe([[.128, .05], [.128, .175]], { seg: 24 }))
    .add('cast', lathe([[.10, .15], [.17, .158], [.285, .165], [.314, .185], [.316, .20], [.29, .21], [.10, .21]], { b: .008, seg: 36 }))
    .add('yellow', lathe([[.30, .20], [.322, .225], [.296, .262], [.225, .318], [.16, .345], [.15, .372], [.06, .385], [0, .386]], { b: .012, seg: 36 }), { decal: { id: 'cap', box: [0, 0, .40, .40], from: 'y' } })
    .add('band', lathe([[.312, .176], [.326, .186], [.330, .222], [.308, .256], [.300, .254]], { b: .003, seg: 36 }), { decal: { id: 'chev', wrap: [1, .18, .25] } })
    .boltRing('steel', [0, .315, 0], 'y', .205, 8, .017, { rot: [0, 0, 0] })
    .add('cast', box(.11, .055, .03, { b: .008 }), { at: [0, .05, -.168], rot: [.1, 0, 0] });
  for (let i = 0; i < 11; i++) { const a = Math.PI + (i - 5) * .27; if (i === 3 || i === 7) continue; k.add('cast', box(.017, .115, .022, { b: .005 }), { at: [Math.sin(a) * .155, .108, Math.cos(a) * .155], rot: [0, a, 0] }); }
  for (const s of [1, -1]) k.on(bones.head, s)
    .add('steel', lathe([[.036, 0], [.05, 0], [.05, .04], [.036, .046]], { loop: true, b: .004, seg: 20 }), { at: [.079, .108, -.118], rot: [0, -.54, 0], axis: '-z' })
    .add('lamp', lathe([[.038, 0, 0], [.036, .012, 0], [.022, .022, 0]], { seg: 18 }), { at: [.082, .108, -.124], rot: [0, -.54, 0], axis: '-z' })
    .add('core', lathe([[.022, .020, 0], [.012, .027, 0], [0, .029, 0]], { seg: 14 }), { at: [.082, .108, -.124], rot: [0, -.54, 0], axis: '-z' })
    .add('cast', plate([[-.05, -.012], [.055, -.020], [.055, .012], [-.05, .022]], .05, { b: .006 }), { at: [.088, .150, -.150], rot: [.1, -.54, .22 * 1] });

  /* ---- arms ---- */
  for (const [side, s] of [['R', 1], ['L', -1]]) {
    const tilt = { at: [.05, .0, 0], rot: [0, 0, -.38] };
    k.on(bones[`shoulder${side}`], s)
      .add('cast', lathe([[.225, .02], [.27, .025], [.278, .06], [.262, .098], [.20, .145], [.165, .165], [.155, .205], [.07, .218], [0, .22], [0, .19], [.13, .175], [.14, .15], [.19, .12], [.225, .08]], { b: .010, seg: 32 }), tilt)
      .add('band', lathe([[.268, .030], [.284, .034], [.286, .062], [.270, .094], [.262, .094]], { b: .003, seg: 32 }), { ...tilt, decal: { id: 'chev', wrap: [1, .032, .094] } })
      .boltRing('steel', [.05 + .13 * Math.sin(.38), .13 * Math.cos(.38), 0], 'y', .21, 6, .016, { rot: [0, 0, -.38], a0: .5 })
      // mooring cleat
      .add('steel', box(.05, .05, .11, { b: .012 }), { at: [.128, .218, 0], rot: [0, 0, -.38] })
      .add('steel', tube([[0, .012, -.135], [0, .0, -.07], [0, -.004, 0], [0, .0, .07], [0, .012, .135]], (t) => .021 - .011 * Math.abs(t - .5) * 2, { rad: 8, seg: 12 }), { at: [.145, .258, 0], rot: [0, 0, -.38] });

    k.on(bones[`upper${side}`], s)
      .add('steel', ball(.125, { rows: 9 })).add('cast', ring(.11, .134, .04, { b: .008, seg: 24 }), { axis: 'x' })
      .add('cast', lathe([[.05, -.285], [.118, -.28], [.138, -.24], [.138, -.21], [.122, -.20], [.122, -.185], [.138, -.175], [.138, -.145], [.115, -.115], [.05, -.11]], { b: .008, seg: 26 }))
      .add('band', lathe([[.119, -.204], [.128, -.204], [.128, -.181], [.119, -.181]], { b: .003, seg: 26 }))
      .add('cast', cyl(.075, .30), { at: [0, -.19, 0] })
      .clevis('cast', .098, -.38, -.27, .092, .06, .034).add('steel', lathe([[0, 0], [.055, 0], [.055, .014], [.03, .022], [0, .022]], { seg: 6 }), { at: [.114, -.38, 0], axis: 'x' })
      .add('cast', box(.06, .06, .08, { b: .012 }), { at: [.13, -.155, .055] });
    k.on(bones[`fore${side}`], s)
      .add('steel', cyl(.080, .155, { b: .008, seg: 22 }), { axis: 'x' })
      .add('cast', lathe([[.05, -.15], [.095, -.145], [.080, -.09], [.06, -.03], [.03, -.02]], { b: .008 }))
      .add('cast', lathe([[.06, -.34], [.12, -.34], [.148, -.32], [.152, -.285], [.138, -.27], [.135, -.19], [.150, -.18], [.150, -.150], [.125, -.128], [.06, -.128]], { b: .008, seg: 28 }))
      .add('band', lathe([[.134, -.268], [.1455, -.266], [.1445, -.194], [.134, -.192]], { b: .003, seg: 28 }), { decal: { id: 'chev', wrap: [.6, -.268, -.192] } })
      .boltRing('steel', [0, -.150, 0], 'y', .128, 8, .012)
      .add('steel', ball(.085, { rows: 7 }), { at: [0, -.36, 0] })
      .add('cast', box(.05, .055, .07, { b: .01 }), { at: [.115, -.125, .09] });
    const ram = new Ram(bones[`upper${side}`], bones[`fore${side}`], [s * .162, -.155, .065], [s * .146, -.125, .105], { at: new THREE.Vector3(0, -d.upperArm, 0), sign: 1, max: 2.6 });
    k.ram(ram, 'steel', 'chrome', 'steel', 1.45); rams.push(ram);

    // the fist is a bollard head: square cast lip, four nuts on the face
    const w = square(3.2, .92, 1.0), at = { warp: w };
    k.on(bones[`glove${side}`], s)
      .add('steel', lathe([[.06, 0], [.105, -.002], [.115, -.02], [.115, -.045], [.06, -.045]], { b: .005, seg: 26 }))
      .add('cast', lathe([[.06, -.04], [.128, -.04], [.138, -.07], [.128, -.10], [.150, -.135], [.184, -.165], [.192, -.20], [.192, -.27], [.182, -.31], [.150, -.345], [.13, -.352], [.12, -.372], [0, -.376]], { b: .012, seg: 34 }), at)
      .add('band', lathe([[.190, -.262], [.1985, -.258], [.1985, -.196], [.186, -.188]], { b: .003, seg: 34 }), { warp: w, decal: { id: 'chev', wrap: [1, -.262, -.19] } });
    for (const x of [-.055, .055]) for (const z of [-.06, .06]) k.add('steel', lathe([[.034, 0], [.034, -.03], [.024, -.038], [0, -.038]], { seg: 6 }), { at: [x, -.362, z], crease: 40 });
    k.add('cast', tube([[-.06, -.09, -.13], [-.075, -.15, -.195], [-.08, -.21, -.215], [-.085, -.265, -.195]], (t) => .042 + .014 * Math.sin(t * 2.7), { rad: 10, seg: 10 }))
      .add('cast', box(.05, .15, .16, { b: .016 }), { at: [.165, -.125, 0], rot: [0, 0, .16] }).bolts('steel', [[.196, -.09, .04], [.196, -.09, -.04]], .016, { axis: 'x', rot: [0, 0, .16] });
  }

  /* ---- legs ---- */
  for (const [side, s] of [['R', 1], ['L', -1]]) {
    k.on(bones[`thigh${side}`], s)
      .add('steel', ball(.118, { rows: 8 }))
      .add('cast', lathe([[.06, -.30], [.130, -.295], [.152, -.25], [.158, -.17], [.145, -.12], [.11, -.09], [.05, -.09]], { b: .010, seg: 26 }))
      .add('band', lathe([[.153, -.232], [.163, -.228], [.166, -.185], [.156, -.180]], { b: .003, seg: 26 }), { decal: { id: 'haz', wrap: [1.4, -.23, -.183] } })
      .add('cast', cyl(.085, .26), { at: [0, -.22, 0] })
      .clevis('cast', .108, -.42, -.29, .098, .07, .036).add('steel', lathe([[0, 0], [.058, 0], [.058, .014], [.03, .022], [0, .022]], { seg: 6 }), { at: [.125, -.42, 0], axis: 'x' });
    k.on(bones[`shin${side}`], s)
      .add('steel', cyl(.085, .175, { b: .008, seg: 22 }), { axis: 'x' })
      .add('cast', plate([[-.075, .085], [.075, .085], [.10, .02], [.075, -.10], [-.075, -.10], [-.10, .02]], .05, { b: .016 }), { at: [0, 0, -.115], face: 'front' }).bolts('steel', [[0, .03, -.14], [0, -.05, -.14]], .02, { axis: '-z' })
      .add('cast', lathe([[.07, -.37], [.195, -.37], [.20, -.335], [.160, -.315], [.148, -.24], [.150, -.17], [.135, -.13], [.10, -.10], [.05, -.06]], { b: .010, seg: 30 }))
      .add('band', lathe([[.152, -.300], [.163, -.297], [.158, -.225], [.149, -.222]], { b: .003, seg: 30 }), { decal: { id: 'chev', wrap: [.8, -.298, -.224] } })
      .boltRing('steel', [0, -.336, 0], 'y', .180, 8, .017, { a0: .4 });
    k.on(bones[`foot${side}`], s)
      .add('cast', ball(.095, { rows: 7 }))
      .add('cast', plate([[-.13, -.115], [.20, -.115], [.18, -.055], [.09, .02], [-.08, .02], [-.13, -.05]], .20, { b: .018 }), { face: 'right' })
      .add('band', plate([[-.17, -.155], [.17, -.155], [.205, -.10], [.205, .12], [.16, .285], [-.16, .285], [-.205, .12], [-.205, -.10]], .05, { b: .010, c: .03 }), { at: [0, -.133, 0], face: 'up', decal: { id: 'haz', box: [0, .235, .42, .06] } })
      .add('rubber', plate([[-.165, -.15], [.165, -.15], [.198, -.10], [.198, .12], [.155, .28], [-.155, .28], [-.198, .12], [-.198, -.10]], .02, { b: .004 }), { at: [0, -.150, 0], face: 'up' })
      .bolts('steel', [[.135, -.108, -.10], [-.135, -.108, -.10], [.135, -.108, .10], [-.135, -.108, .10], [.085, -.108, -.225], [-.085, -.108, -.225]], .024);
  }

  /* ---- loose parts ---- */
  const mooring = new Dangle(bones.pelvis, [0, -.035, -.262], .17, { out: [0, 0, -1], min: .06, damp: 1.8 });      // the big mooring ring
  k.on(mooring.pivot).add('steel', tube(Array.from({ length: 12 }, (_, i) => [Math.sin(i * TAU / 12) * .075, -.075 + Math.cos(i * TAU / 12) * .075, 0]), .015, { closed: true, seg: 24, rad: 8 })); dangles.push(mooring);
  const tail = new Dangle(bones.chest, [.155, .255, -.315], .26, { out: [0, 0, -1], min: .15, damp: 2.4 });
  k.on(tail.pivot).rope('hawser', tube([[0, .01, 0], [.004, -.09, 0], [-.004, -.17, 0]], .026, { rad: 8, seg: 8 })).rope('blue', coil(() => .024, -.165, -.215, 4, .008, { per: 10, rad: 5 }))
    .rope('hawser', tube([[-.004, -.20, 0], [-.004, -.235, 0], [-.004, -.27, 0]], (t) => .030 - .012 * t, { rad: 7, seg: 4 })); dangles.push(tail);
  const lid = new THREE.Object3D(); lid.name = 'loose-lid'; lid.position.set(.13, .50, -.295); bones.chest.add(lid);
  k.on(lid).add('red', plate([[-.045, .0], [.045, .0], [.045, -.06], [0, -.085], [-.045, -.06]], .012, { b: .003 }), { rot: [.25, Math.PI, 0] }).bolts('steel', [[0, -.014, -.008]], .009, { axis: '-z' });
  loose.push({ obj: lid, axis: 'z', angle: 1.1, from: .25 });

  k.flush(); for (const r of rams) r.rod.traverse((o) => { o.castShadow = false; });
  return new Machine(k, { rams, dangles, loose, tick: (dt, st, me) => {
    const e = st.effort || 0, h = me.sting, g = me.glow;
    g.x = me.lamp * (1.7 + 1.2 * e + 1.5 * h); g.y = me.lamp * (.6 + .35 * Math.sin(me.time * 1.3) * .5 + 2.6 * e + 1.2 * h);
  } });
}

export const bollard = { id: 'bollard', name: 'Bollard', height: 2.3, dims, build };
