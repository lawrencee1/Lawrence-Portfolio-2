// Halyard: a retired buoy tender. Sea-green barrel hull, a ship's lantern for a head: one ribbed amber lens, a vented cap and side lights,
// rope-wrapped forearms, dock-fender gloves. The back is what the player looks at all game.
import * as THREE from '../../vendor/three/three.bundle.min.js';
import { Builder, Machine, Ram, Dangle, TAU, stencil, hazard, lathe, plate, box, cyl, ring, ball, tube, coil, chain } from './kit.js';

const dims = { hipW: .36, shoulderW: .88, shoulderY: .62, torsoLen: .78, neckLen: .07, headR: .205, upperArm: .46, foreArm: .42, gloveLen: .36, gloveR: .17, thigh: .55, shin: .54, footLen: .42, ankleH: .16, armR: .10, chestR: .31, waistY: .05 };

const slots = {
  green: { c: 0x1d8179, r: .36, wear: 1, grain: .16, stain: 0x4a2411, sk: .5 },
  deep: { c: 0x114a45, r: .42, wear: .9, grain: .2, stain: 0x3a1d10, sk: .55 },
  cream: { c: 0xe9dcb8, r: .42, wear: .9, grain: .16, stain: 0x6a3a1a, sk: .5 },
  stripe: { c: 0xe9dcb8, r: .4, wear: .42, grain: .14, stain: 0x6a3a1a, sk: .4 },
  steel: { c: 0x868d91, m: .78, r: .40, grain: .4, stain: 0x4d2814, sk: .42 },
  iron: { c: 0x2b3033, m: .75, r: .52, grain: .8, stain: 0x3c2012, sk: .4 },
  chrome: { c: 0xe0e3e4, m: .86, r: .14, grain: .03, sk: .1 },
  brass: { c: 0xc9913a, m: .9, r: .27, grain: .22, stain: 0x2e6a58, sk: .48 },
  rubber: { c: 0x373c3f, r: .56, grain: .34, stain: 0x6a675a, sk: .3 },
  hose: { c: 0x17191b, r: .5, grain: .3, stain: 0x45413a, sk: .25 },
  rope: { c: 0xc9a978, r: .9, grain: -1, stain: 0x3a2c1c, sk: .5 },
  red: { c: 0xc02a1c, r: .34, wear: .9, grain: .1, stain: 0x2a120c, sk: .4 },
  yellow: { c: 0xe0a51c, r: .4, wear: .9, grain: .1, stain: 0x4a2411, sk: .45 },
  hole: { c: 0x060808, r: .9, grain: .1, sk: 0 },
  lens: { c: 0xff7a08, r: .1, grain: 0, glow: 1, sk: 0 },
  core: { c: 0xffb866, r: .1, grain: 0, glow: 1, sk: 0 },
  ember: { c: 0xff6618, r: .4, grain: 0, glow: 2, sk: 0 },
  dial: { c: 0xffe2ab, r: .3, grain: 0, glow: 3, sk: 0 },
  flag: { c: 0xe9dcb8, r: .85, grain: .1, sk: .2 },
};
const INK = '#143f3b', CREAM = '#e9dcb8';
const decals = {
  num: [360, 300, (c, w, h) => stencil(c, '07', 14, 10, w - 28, h - 20, INK, { weight: 1.35, bridge: .34, track: 1.2 }), INK],
  numC: [256, 200, (c, w, h) => stencil(c, '07', 8, 8, w - 16, h - 16, CREAM, { weight: 1.3, bridge: .34, track: 1.2 }), CREAM],
  name: [500, 84, (c, w, h) => stencil(c, 'HALYARD', 8, 8, w - 16, h - 16, CREAM, { weight: 1.1 }), CREAM],
  warn: [230, 160, (c, w, h) => {
    c.fillStyle = '#e0a51c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#17130a'; c.lineWidth = 7; c.strokeRect(8, 8, w - 16, h - 16);
    c.beginPath(); c.moveTo(48, 28); c.lineTo(80, 88); c.lineTo(16 + 2, 88); c.closePath(); c.fillStyle = '#17130a'; c.fill(); c.fillStyle = '#e0a51c'; c.fillRect(45, 48, 7, 20); c.fillRect(45, 73, 7, 7);
    stencil(c, 'AIR 40 BAR', 88, 30, w - 106, 26, '#17130a'); stencil(c, 'BLEED', 88, 62, w - 106, 26, '#17130a'); stencil(c, 'BEFORE LIFTING', 20, 108, w - 40, 26, '#17130a');
  }, '#e0a51c'],
  swl: [220, 60, (c, w, h) => stencil(c, 'SWL 4 T', 6, 6, w - 12, h - 12, CREAM), CREAM],
  tank: [150, 64, (c, w, h) => stencil(c, 'AIR', 6, 6, w - 12, h - 12, INK, { weight: 1.3 }), INK],
  haz: [320, 56, (c, w, h) => hazard(c, w, h, CREAM, '#17383a', 46), CREAM],
  gauge: [150, 150, (c, w) => {
    const m = w / 2; c.fillStyle = '#fff'; c.beginPath(); c.arc(m, m, m, 0, TAU); c.fill(); c.strokeStyle = '#111'; c.lineCap = 'butt';
    for (let i = 0; i <= 20; i++) { const a = -2.35 + 4.7 * i / 20, r = i % 5 ? 56 : 48; c.lineWidth = i % 5 ? 3 : 6; c.strokeStyle = i > 15 ? '#c02010' : '#111'; c.beginPath(); c.moveTo(m + Math.sin(a) * r, m - Math.cos(a) * r); c.lineTo(m + Math.sin(a) * 66, m - Math.cos(a) * 66); c.stroke(); }
    c.save(); c.translate(m, m); c.rotate(.7); c.fillStyle = '#111'; c.beginPath(); c.moveTo(-6, 14); c.lineTo(0, -52); c.lineTo(6, 14); c.fill(); c.beginPath(); c.arc(0, 0, 9, 0, TAU); c.fill(); c.restore();
  }, '#ffffff'],
  seams: [256, 256, (c, w, h) => {
    c.strokeStyle = 'rgba(8,24,22,.85)'; c.lineWidth = 4; c.strokeRect(20, 20, w - 40, h - 40); c.beginPath(); c.moveTo(20, h * .6); c.lineTo(w - 20, h * .6); c.moveTo(w * .5, h * .6); c.lineTo(w * .5, h - 20); c.stroke();
    c.fillStyle = 'rgba(8,24,22,.7)'; for (let i = 0; i < 9; i++) for (const y of [30, h * .6 - 10, h - 30]) { c.beginPath(); c.arc(34 + i * (w - 68) / 8, y, 3, 0, TAU); c.fill(); }
  }, '#081816'],
  flag: [160, 84, (c, w, h) => { c.fillStyle = '#1b6f63'; c.fillRect(0, 0, w, h / 3); c.fillRect(0, h * 2 / 3, w, h / 3); }, '#1b6f63'],
};

// Barrel cross-section: a slightly squared oval.
const oval = (kz, n = 2.6, back = 1) => (p) => { const r = Math.hypot(p.x, p.z); if (r < 1e-5) return; const c = Math.abs(p.x / r), s = Math.abs(p.z / r), f = (c ** n + s ** n) ** (-1 / n); p.x *= f; p.z *= f * kz * (p.z > 0 ? back : 1); };

function build(bones, d) {
  const k = new Builder({ slots, decals, seed: 7, look: { primer: 0x6e2c16, rim: 0x0c2026 } });

  /* ---- pelvis ---- */
  k.on(bones.pelvis)
    .add('iron', box(.30, .15, .20, { b: .02 }), { at: [0, -.005, 0] })
    .add('steel', lathe([[0, .04], [.155, .04], [.175, .06], [.175, .085], [.12, .10], [0, .10]]), { warp: oval(.82) })
    .add('green', plate([[-.13, .07], [.13, .07], [.15, -.02], [.06, -.15], [-.06, -.15], [-.15, -.02]], .05, { b: .014 }), { at: [0, .0, -.115], face: 'front', decal: { id: 'haz', box: [0, .035, .32, .05] } })
    .add('green', plate([[-.12, .06], [.12, .06], [.16, -.02], [.10, -.14], [-.10, -.14], [-.16, -.02]], .05, { b: .014 }), { at: [0, 0, .115], face: 'back' })
    .add('cream', box(.20, .035, .02, { b: .006 }), { at: [0, -.085, .143] })
    .boltRing('brass', [0, -.02, .142], 'z', .05, 6, .009)
    .add('iron', cyl(.036, .03), { at: [0, -.02, .15], axis: 'z' });
  for (const s of [1, -1]) k.on(bones.pelvis, s)
    .add('iron', cyl(.092, .07, { b: .012 }), { at: [.165, 0, 0], axis: 'x' })
    .add('green', plate([[-.09, .075], [.09, .075], [.105, .0], [.05, -.09], [-.05, -.09], [-.105, 0]], .03, { b: .01 }), { at: [.215, .035, 0], face: 'right', rot: [0, 0, .12] })
    .bolts('steel', [[.232, .075, .055], [.232, .075, -.055]], .012, { axis: 'x' });
  // a coil of spare line on the left hip
  k.on(bones.pelvis, -1).rope('rope', coil((t) => .062 + .012 * Math.sin(t * 40), -.022, .022, 5, .0125, { per: 12, rad: 5 }), { at: [.262, -.03, .02], axis: 'x' })
    .add('steel', tube([[.22, .05, .02], [.27, .055, .02], [.30, .03, .02], [.295, .0, .02]], .008, { rad: 6 }));

  /* ---- chest ---- */
  const hull = [[0, .07], [.165, .07], [.20, .10], [.288, .25], [.322, .40], [.325, .55], [.300, .65], [.215, .725], [0, .735]];
  k.on(bones.chest)
    .add('hose', lathe([[.13, -.07], [.165, -.055], [.14, -.035], [.17, -.015], [.145, .005], [.175, .025], [.15, .045], [.18, .065], [.15, .085]], { b: .006, wear: 9, seg: 24 }), { warp: oval(.84) })
    .add('green', lathe(hull, { b: .02, seg: 36 }), { warp: oval(.78), decal: { id: 'seams', box: [0, .36, .5, .46], from: '-z' } })
    .add('stripe', lathe([[.317, .375], [.329, .378], [.333, .452], [.324, .455]], { seg: 36, b: .004 }), { warp: oval(.785) })
    .add('steel', lathe([[.205, .098], [.232, .11], [.262, .162], [.25, .168]], { seg: 36, b: .0044 }), { warp: oval(.79) })
    // brass corselet the bell sits on
    .add('brass', lathe([[.27, .682], [.262, .705], [.20, .735], [.185, .745], [.185, .775], [.15, .79], [.12, .79]], { b: .0044, seg: 32 }), { edge: .45, warp: oval(.86, 2.3) })
    .boltRing('brass', [0, .725, .0], 'y', .223, 16, .0125, { scale: 1 });
  // front: round hatch with dogs, name plate, louvres
  k.on(bones.chest)
    .add('steel', lathe([[0, 0], [.135, 0], [.145, .012], [.145, .04], [.12, .05], [0, .05]], { seg: 32 }), { at: [0, .475, -.225], axis: '-z' })
    .add('cream', lathe([[0, 0], [.112, 0], [.112, .02], [.085, .035], [0, .04]], { seg: 32 }), { at: [0, .475, -.265], axis: '-z', decal: { id: 'num', box: [0, 0, .15, .125], from: 'y' }, rot: [0, 0, 0] })
    .boltRing('steel', [0, .475, -.27], '-z', .128, 12, .010)
    .add('iron', box(.32, .062, .02, { b: .006 }), { at: [0, .30, -.236], face: 'front', rot: [-.2, 0, 0], decal: { id: 'name', box: [0, 0, .30, .05] } })
    .bolts('brass', [[-.148, .30, -.249], [.148, .30, -.249]], .008, { axis: '-z' })
    .add('hole', box(.20, .085, .02), { at: [0, .205, -.205], rot: [-.33, 0, 0] })
    .add('ember', box(.18, .06, .01), { at: [0, .205, -.213], rot: [-.33, 0, 0] });
  for (let i = 0; i < 4; i++) k.add('iron', box(.205, .007, .034, { b: .002 }), { at: [0, .235 - i * .021, -.227 + i * .007], rot: [.55, 0, 0] });
  for (const s of [1, -1]) k.on(bones.chest, s)
    .add('iron', ring(.085, .155, .05, { b: .012 }), { at: [.315, .62, 0], axis: 'x' }).boltRing('steel', [.343, .62, 0], 'x', .135, 10, .011)
    .add('iron', cyl(.09, .06), { at: [.30, .62, 0], axis: 'x' })
    .add('green', plate([[-.075, .085], [.06, .10], [.085, .02], [.05, -.09], [-.07, -.07]], .035, { b: .011 }), { at: [.215, .575, -.205], face: 'front', rot: [.08, -.42, 0] })
    .bolts('brass', [[.168, .64, -.243], [.262, .635, -.202], [.180, .51, -.238]], .009, { axis: '-z' })
    .add('hose', tube([[.25, .20, .315], [.275, .135, .29], [.335, .17, .15], [.352, .25, .0], [.325, .31, -.12], [.255, .335, -.205]], .021, { rad: 7, seg: 18 }))
    .add('brass', cyl(.028, .035), { at: [.252, .336, -.207], rot: [-1.0, 0, -.7] });

  // back frame, tanks, valve wheel, number, vents
  k.on(bones.chest)
    .add('iron', plate([[-.17, .13], [.17, .13], [.265, .30], [.275, .62], [.20, .70], [-.20, .70], [-.275, .62], [-.265, .30]], .06, { b: .014 }), { at: [0, 0, .235] })
    .add('steel', box(.29, .285, .05, { b: .008 }), { at: [0, .515, .282] }).add('iron', box(.20, .16, .05), { at: [0, .52, .325] })
    .add('cream', box(.285, .235, .03, { b: .012 }), { at: [0, .522, .358], decal: { id: 'num', box: [0, 0, .245, .20] } })
    .bolts('brass', [[-.122, .626, .373], [.122, .626, .373], [-.122, .418, .373], [.122, .418, .373]], .010, { axis: 'z' })
    .add('hole', box(.30, .06, .02, { b: .004 }), { at: [0, .678, .262], rot: [-.35, 0, 0] })
    .add('ember', box(.27, .045, .01, { b: .002 }), { at: [0, .679, .270], rot: [-.35, 0, 0] })
    .add('steel', box(.32, .012, .05, { b: .004 }), { at: [0, .716, .265], rot: [.3, 0, 0] })
    // valve wheel
    .add('iron', lathe([[0, 0], [.06, 0], [.06, .02], [.035, .035], [.03, .07], [0, .07]]), { at: [0, .315, .262], axis: 'z' })
    .add('chrome', cyl(.012, .06), { at: [0, .315, .345], axis: 'z' })
    .add('red', ring(.062, .082, .02, { b: .007, seg: 24 }), { at: [0, .315, .355], axis: 'z' })
    .add('red', cyl(.02, .024), { at: [0, .315, .355], axis: 'z' })
    .add('brass', cyl(.009, .012), { at: [0, .315, .372], axis: 'z' })
    .boltRing('steel', [0, .315, .282], 'z', .048, 6, .007)
    // plates low on the back
    .add('yellow', box(.115, .078, .008, { b: .002 }), { at: [-.098, .222, .270], decal: { id: 'warn', box: [0, 0, .115, .078] } })
    .add('steel', lathe([[0, 0], [.044, 0], [.044, .018], [.036, .022], [0, .022]], { seg: 24 }), { at: [.098, .225, .265], axis: 'z' })
    .add('dial', lathe([[0, .0], [.035, .0], [0, .004]], { seg: 24 }), { at: [.098, .225, .286], axis: 'z', decal: { id: 'gauge', box: [0, 0, .07, .07], from: 'y' } })
    .add('brass', ring(.034, .043, .012, { b: .003, seg: 24 }), { at: [.098, .225, .288], axis: 'z' })
    .add('hose', tube([[.098, .18, .272], [.095, .145, .285], [.04, .135, .29], [0, .17, .285], [0, .25, .285]], .008, { rad: 6 }));
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .5; k.add('red', cyl(.008, .064, { seg: 6 }), { at: [Math.sin(a) * .04, .315 + Math.cos(a) * .04, .355], rot: [0, 0, -a] }); }
  for (let i = 0; i < 7; i++) k.add('iron', box(.008, .052, .03, { b: .002 }), { at: [-.12 + i * .04, .682, .278], rot: [-.35, 0, 0] });
  for (const s of [1, -1]) {
    k.on(bones.chest, s)
      .add('green', lathe([[0, .155], [.045, .16], [.074, .185], [.080, .215], [.080, .455]], { b: .0044, seg: 20 }), { edge: .5, at: [.252, 0, .325] })
      .add('cream', lathe([[.0805, .455], [.082, .458], [.082, .585], [.080, .60], [.068, .632], [.035, .652], [0, .655]], { b: .004, seg: 20 }), { edge: .5, at: [.252, 0, .325], decal: { id: 'tank', box: [0, .53, .085, .036], from: 'z' } })
      .add('steel', ring(.079, .087, .026, { b: .004, seg: 20 }), { at: [.252, .255, .325] }).add('steel', ring(.079, .087, .026, { b: .004, seg: 20 }), { at: [.252, .43, .325] })
      .add('steel', box(.05, .026, .075, { b: .004 }), { at: [.248, .255, .275] }).add('steel', box(.05, .026, .075, { b: .004 }), { at: [.248, .43, .275] })
      .bolts('brass', [[.252, .255, .412], [.252, .43, .412]], .010, { axis: 'z' })
      .add('brass', lathe([[0, 0], [.024, 0], [.024, .018], [.015, .024], [.015, .05], [.022, .054], [.022, .07], [0, .074]], { b: .003 }), { at: [.252, .648, .325] })
      .add('brass', cyl(.010, .05), { at: [.277, .688, .325], axis: 'x' }).add('red', cyl(.02, .012, { seg: 6 }), { at: [.305, .688, .325], axis: 'x' })
      // hose loop from the tank valve over to the corselet
      .add('hose', tube([[.252, .715, .325], [.24, .80, .335], [.18, .835, .30], [.125, .80, .225], [.115, .745, .175]], .0165, { rad: 7, seg: 18 }))
      .add('brass', cyl(.023, .03), { at: [.117, .757, .186], rot: [.35, 0, 0] })
      // lifting eye
      .add('steel', box(.075, .022, .06, { b: .006 }), { at: [.255, .695, .13], rot: [.1, 0, -.55] })
      .add('steel', tube([[-.026, 0, 0], [-.03, .03, 0], [-.018, .058, 0], [.018, .058, 0], [.03, .03, 0], [.026, 0, 0]], .0095, { rad: 6, seg: 14 }), { at: [.262, .705, .13], rot: [.1, .5, -.55] });
  }
  // signal staff
  k.on(bones.chest).add('steel', box(.05, .09, .03, { b: .006 }), { at: [-.12, .74, .285] })
    .add('brass', tube([[-.12, .70, .30], [-.125, 1.0, .325], [-.13, 1.27, .35]], .0085, { rad: 6, seg: 4 })).add('brass', ball(.016, { rows: 5, seg: 8 }), { at: [-.1305, 1.28, .351] })
    .rope('rope', tube([[-.112, .76, .315], [-.102, .95, .345], [-.122, 1.25, .352]], .004, { rad: 5, seg: 8, rope: true }));

  /* ---- neck and head ---- */
  k.on(bones.neck).add('hose', lathe([[.115, -.05], [.14, -.035], [.118, -.02], [.142, -.005], [.12, .01], [.142, .025], [.12, .04], [.14, .055], [.115, .07]], { b: .005, wear: 9, seg: 24 }));
  k.on(bones.head)
    .add('brass', lathe([[0, 0], [.16, 0], [.20, .012], [.20, .040], [.176, .052]], { b: .007, seg: 36 })).boltRing('steel', [0, .039, 0], 'y', .187, 14, .009)
    .add('brass', lathe([[.176, .05], [.176, .29], [.166, .304]], { b: .006, seg: 36 }))
    // vented lantern cap: eave, glowing gap, lid
    .add('brass', lathe([[.166, .302], [.194, .302], [.194, .312], [.150, .330], [.100, .336]], { b: .004, seg: 36 }))
    .add('ember', lathe([[.096, .334, 0], [.096, .358, 0]], { seg: 24 }))
    .add('brass', lathe([[.096, .356], [.126, .356], [.126, .364], [.086, .378], [.045, .385], [0, .387]], { b: .004, seg: 32 }))
    .add('green', lathe([[.1775, .068], [.182, .072], [.182, .100], [.1775, .104]], { b: .003, seg: 36 }))
    .add('stripe', lathe([[.1775, .105], [.180, .107], [.180, .122], [.1775, .124]], { b: .002, seg: 36 }))
    // lens housing
    .add('brass', lathe([[.112, .0], [.128, .0], [.128, .085], [.136, .09], [.136, .112], [.108, .112], [.100, .085]], { loop: true, b: .0044, seg: 32 }), { edge: .5, at: [0, .195, -.115], axis: '-z' })
    .boltRing('steel', [0, .195, -.227], '-z', .122, 12, .008)
    .add('hole', cyl(.108, .02, { seg: 28 }), { at: [0, .195, -.165], axis: '-z' });
  // fresnel lens: stepped rings around a bullseye
  const fres = []; for (let i = 0; i < 6; i++) { const r = .101 - i * .0125, y = .012 + i * .0075; fres.push([r, y, 0], [r - .004, y + .0115, 0]); }
  k.add('lens', lathe([[.101, 0, 0], ...fres, [.030, .061, 0]], { seg: 32 }), { at: [0, .195, -.172], axis: '-z', crease: 20 })
    .add('core', lathe([[.030, .055, 0], [.030, .062, 0], [.022, .070, 0], [.010, .074, 0], [0, .075, 0]], { seg: 20 }), { at: [0, .195, -.172], axis: '-z' });
  k.add('green', lathe([[.130, .0], [.146, .0], [.155, .105], [.139, .105]], { loop: true, b: .005, arc: [-1.35, 1.35], seg: 24 }), { at: [0, .195, -.145], axis: '-z' })
    .add('stripe', lathe([[.1385, .094], [.1565, .094], [.158, .112], [.139, .112]], { loop: true, b: .003, arc: [-1.35, 1.35], seg: 24 }), { at: [0, .195, -.145], axis: '-z' })
    .add('brass', lathe([[0, 0], [.045, 0], [.045, .012], [.022, .022], [.018, .036], [0, .036]]), { at: [0, .380, 0] })
    .add('brass', tube(Array.from({ length: 10 }, (_, i) => [Math.sin(i * TAU / 10) * .034, .044 + Math.cos(i * TAU / 10) * .034, 0]), .0095, { closed: true, seg: 18, rad: 7 }), { at: [0, .404, 0], rot: [0, .5, 0] });
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; k.add('iron', box(.016, .026, .012, { b: .002 }), { at: [Math.sin(a) * .1, .346, Math.cos(a) * .1], rot: [0, a, 0] }); }
  for (const a of [-.62, 0, .62]) k.add('iron', box(.085, .05, .03, { b: .007 }), { at: [Math.sin(a) * .170, .165, Math.cos(a) * .170], rot: [0, a, 0] })
    .add('ember', box(.066, .009, .01, { b: .001 }), { at: [Math.sin(a) * .184, .176, Math.cos(a) * .184], rot: [0, a, 0] }).add('ember', box(.066, .009, .01, { b: .001 }), { at: [Math.sin(a) * .184, .156, Math.cos(a) * .184], rot: [0, a, 0] });
  for (const s of [1, -1]) k.on(bones.head, s)                                // navigation lights: red to port, green to starboard
    .add('iron', box(.014, .096, .118, { b: .004 }), { at: [.178, .205, .012] }).add('iron', box(.052, .010, .104, { b: .003 }), { at: [.200, .249, .012] })
    .add('brass', cyl(.030, .012, { seg: 18 }), { at: [.196, .166, .006] }).add(s > 0 ? 'green' : 'red', cyl(.025, .058, { seg: 18, b: .006 }), { at: [.196, .201, .006] })
    .add('brass', cyl(.030, .010, { seg: 18 }), { at: [.196, .235, .006] });

  /* ---- arms ---- */
  const rams = [], dangles = [];
  for (const [side, s] of [['R', 1], ['L', -1]]) {
    // half-buoy pauldron
    const tilt = { at: [.035, .012, 0], rot: [0, 0, -.42] };
    k.on(bones[`shoulder${side}`], s)
      .add('green', lathe([[.188, .012], [.203, .012], [.200, .075], [.172, .135], [.115, .180], [.05, .197], [0, .20], [0, .183], [.05, .18], [.11, .163], [.158, .124], [.184, .072]], { b: .004, seg: 32 }), tilt)
      .add('steel', lathe([[.186, -.006], [.212, -.006], [.212, .018], [.186, .018]], { loop: true, b: .005, seg: 32 }), tilt)
      .add('stripe', lathe([[.2005, .078], [.2025, .082], [.186, .120], [.183, .121]], { b: .002, seg: 32 }), tilt)
      .add('steel', lathe([[0, .19], [.06, .19], [.06, .206], [.03, .212], [0, .212]]), tilt)
      .add('steel', tube([[-.024, 0, 0], [-.028, .028, 0], [-.016, .052, 0], [.016, .052, 0], [.028, .028, 0], [.024, 0, 0]], .009, { rad: 6, seg: 12 }), { at: [.122, .20, 0], rot: [0, Math.PI / 2, -.42] });
    { const n = 14, list = [], c = Math.cos(-.42), z = Math.sin(-.42); for (let i = 0; i < n; i++) { const a = i / n * TAU, x = Math.sin(a) * .2, y = .021; list.push([.035 + x * c - y * z, .012 + x * z + y * c, Math.cos(a) * .2]); } k.bolts('brass', list, .008, { rot: [0, 0, -.42], round: true }); }

    k.on(bones[`upper${side}`], s)
      .add('steel', ball(.098, { rows: 9 })).add('iron', ring(.085, .104, .03, { b: .006, seg: 24 }), { axis: 'x' })
      .add('iron', cyl(.060, .34, { b: .01 }), { at: [0, -.23, 0] })
      .add('green', lathe([[.062, -.335], [.082, -.33], [.099, -.29], [.104, -.20], [.096, -.125], [.075, -.10], [.06, -.10]], { b: .006, seg: 26 }), { decal: { id: 'numC', box: [0, -.215, .10, .078], from: 'x' } })
      .add('stripe', lathe([[.1035, -.272], [.1062, -.27], [.1075, -.244], [.1055, -.241]], { b: .002, seg: 26 }))
      .add('steel', ring(.055, .078, .03, { b: .006 }), { at: [0, -.352, 0] })
      .boltRing('steel', [0, -.113, 0], 'y', .078, 8, .008);
    k.clevis('steel', .078, -.46, -.345, .068, .045, .022);
    k.add('brass', lathe([[0, 0], [.04, 0], [.04, .012], [.02, .018], [0, .018]]), { at: [.088, -.46, 0], axis: 'x' }).boltRing('steel', [.089, -.46, 0], 'x', .052, 6, .007)
      .add('iron', box(.05, .05, .07, { b: .01 }), { at: [.095, -.165, .035] });                                              // ram lug

    k.on(bones[`fore${side}`], s)
      .add('iron', cyl(.058, .128, { b: .006, seg: 20 }), { axis: 'x' })
      .add('iron', lathe([[.045, -.14], [.07, -.135], [.062, -.09], [.046, -.04], [.03, -.02]], { b: .006 }), { warp: (p) => { p.z += .006; } })
      .add('steel', lathe([[.06, -.155], [.098, -.155], [.098, -.128], [.075, -.118], [.05, -.118]], { b: .006, seg: 24 })).boltRing('brass', [0, -.125, 0], 'y', .085, 8, .007)
      .add('iron', cyl(.084, .16, { b: .004 }), { at: [0, -.225, 0] })
      .rope('rope', coil((t) => .089 + .010 * Math.sin(t * Math.PI), -.163, -.290, 5.6, .0128, { per: 15 }))
      .rope('rope', coil(() => .1115, -.205, -.232, 1.2, .0125, { per: 18, phase: 1 }))
      .rope('rope', tube([[.10, -.20, .055], [.122, -.222, .05], [.113, -.265, .045], [.12, -.30, .06]], .011, { rad: 6, rope: true }))
      .add('steel', lathe([[.07, -.318], [.106, -.318], [.106, -.294], [.08, -.290], [.06, -.290]], { b: .005, seg: 24 }))
      .add('green', lathe([[.06, -.40], [.096, -.40], [.110, -.385], [.108, -.33], [.095, -.316], [.06, -.316]], { b: .006, seg: 26 }))
      .add('stripe', lathe([[.1095, -.372], [.1118, -.370], [.1112, -.350], [.1088, -.348]], { b: .002, seg: 26 }))
      .add('iron', ball(.062, { rows: 7 }), { at: [0, -.42, 0] })
      .add('iron', box(.04, .045, .055, { b: .008 }), { at: [.092, -.12, .072] });
    const ram = new Ram(bones[`upper${side}`], bones[`fore${side}`], [s * .125, -.165, .045], [s * .12, -.12, .092], { at: new THREE.Vector3(0, -d.upperArm, 0), sign: 1, max: 2.6 });
    k.ram(ram, 'steel', 'chrome', 'brass'); rams.push(ram);

    glove(k, bones[`glove${side}`], s);
  }

  /* ---- legs ---- */
  for (const [side, s] of [['R', 1], ['L', -1]]) {
    k.on(bones[`thigh${side}`], s)
      .add('steel', ball(.092, { rows: 9 }))
      .add('iron', cyl(.066, .44, { b: .01 }), { at: [0, -.28, 0] })
      .add('green', lathe([[.06, -.425], [.092, -.42], [.112, -.36], [.122, -.22], [.112, -.13], [.085, -.095], [.05, -.095]], { b: .008, seg: 24 }), { warp: oval(1, 3), decal: { id: 'seams', box: [0, -.26, .26, .30], from: '-z' } })
      .add('stripe', lathe([[.1195, -.262], [.1222, -.26], [.1236, -.222], [.1215, -.219]], { b: .002, seg: 28 }), { warp: oval(1, 3) })
      .add('steel', ring(.055, .084, .03, { b: .006 }), { at: [0, -.442, 0] })
      .add('iron', box(.05, .06, .07, { b: .01 }), { at: [.115, -.18, -.02] });
    k.clevis('steel', .082, -.55, -.43, .074, .05);
    k.add('brass', lathe([[0, 0], [.045, 0], [.045, .012], [.022, .018], [0, .018]]), { at: [.094, -.55, 0], axis: 'x' });

    k.on(bones[`shin${side}`], s)
      .add('iron', cyl(.064, .135, { b: .006, seg: 20 }), { axis: 'x' })
      .add('iron', lathe([[.05, -.16], [.08, -.155], [.07, -.10], [.05, -.04], [.03, -.02]], { b: .006 }), { warp: (p) => { p.z -= .008; } })
      .add('green', plate([[-.055, .07], [.055, .07], [.075, .01], [.05, -.10], [-.05, -.10], [-.075, .01]], .035, { b: .012 }), { at: [0, .0, -.088], face: 'front', rot: [-.06, 0, 0] })
      .add('cream', cyl(.028, .02), { at: [0, .005, -.105], axis: '-z' }).boltRing('steel', [0, .005, -.106], '-z', .042, 6, .007)
      // boot like a small channel buoy
      .add('green', lathe([[.05, -.50], [.122, -.50], [.136, -.475], [.128, -.36], [.104, -.22], [.090, -.17], [.06, -.155]], { b: .008, seg: 28 }))
      .add('stripe', lathe([[.1235, -.348], [.1262, -.346], [.1165, -.290], [.114, -.288]], { b: .002, seg: 28 }))
      .add('steel', ring(.115, .143, .026, { b: .006, seg: 28 }), { at: [0, -.488, 0] }).boltRing('brass', [0, -.474, 0], 'y', .133, 12, .008, { round: true })
      .add('iron', box(.04, .05, .05, { b: .008 }), { at: [.10, -.165, .035] });
    const ram = new Ram(bones[`thigh${side}`], bones[`shin${side}`], [s * .142, -.18, -.02], [s * .128, -.165, .045], { at: new THREE.Vector3(0, -d.thigh, 0), sign: -1, max: 2.2 });
    k.ram(ram, 'steel', 'chrome', 'brass', 1.2); rams.push(ram);

    k.on(bones[`foot${side}`], s)
      .add('steel', cyl(.05, .17, { seg: 18 }), { at: [0, 0, 0], axis: 'x' })
      .add('green', plate([[-.12, -.125], [.24, -.125], [.262, -.095], [.235, -.062], [.13, -.025], [.075, .045], [-.07, .045], [-.12, -.02]], .17, { b: .016 }), { face: 'right' })
      .add('rubber', plate([[-.145, -.16], [.26, -.16], [.285, -.14], [.275, -.108], [-.145, -.108]], .205, { b: .012 }), { face: 'right' })
      .add('steel', plate([[.15, -.115], [.268, -.115], [.276, -.088], [.245, -.055], [.17, -.022]], .185, { b: .012 }), { face: 'right' })
      .add('cream', box(.178, .012, .03, { b: .004 }), { at: [0, -.018, -.135], rot: [-.5, 0, 0] })
      .bolts('brass', [[.06, -.045, -.225], [0, -.042, -.232], [-.06, -.045, -.225]], .009, { rot: [-.6, 0, 0], round: true });
    for (let i = 0; i < 7; i++) k.add('rubber', box(.21, .03, .018, { b: .004 }), { at: [0, -.147, .12 - i * .062] });
  }

  /* ---- parts that move or work loose ---- */
  const loose = [];
  const hatch = new THREE.Object3D(); hatch.name = 'loose-hatch'; hatch.position.set(.215, .10, .262); bones.chest.add(hatch);
  k.on(hatch).add('deep', plate([[-.06, 0], [.045, 0], [.055, -.02], [.055, -.075], [-.05, -.075], [-.06, -.06]], .014, { b: .004 }), { at: [0, .005, .0], decal: { id: 'swl', box: [0, -.037, .09, .026] } }).bolts('steel', [[-.045, -.006, .008], [.04, -.006, .008]], .006, { axis: 'z' });
  loose.push({ obj: hatch, axis: 'z', angle: -.9, from: .3 });

  const hook = new Dangle(bones.chest, [.0, .125, .285], .26, { out: [0, 0, 1], min: .10, damp: 1.6 });
  const links = chain(5, .046, .0052);
  k.on(hook.pivot).add('steel', links).add('brass', tube([[0, -links.length - .0, 0], [0, -links.length - .03, 0], [.022, -links.length - .055, 0], [.004, -links.length - .08, 0], [-.024, -links.length - .062, 0]], (t) => .009 - .005 * t, { rad: 6, seg: 12 }));
  dangles.push(hook);

  const flag = pennant(k, bones.chest, [-.13, 1.235, .357]);

  k.flush();
  for (const r of rams) r.rod.traverse((o) => { o.castShadow = false; });
  const m = new Machine(k, { rams, dangles, loose, tick: (dt, st, me) => {
    const e = st.effort || 0, h = me.sting, g = me.glow, breathe = .5 + .5 * Math.sin(me.time * 1.7);
    g.x = me.lamp * (1.9 + 1.1 * e + 1.6 * h);                                     // the lens
    g.y = me.lamp * (.7 + .3 * breathe + 2.2 * e);                               // firebox behind the louvres
    g.z = (st.powered ?? 1) * .75;
    flag.wave(me.time, e);
  } });
  m.extra.push(flag.mesh); return m;
}

// Dock-fender glove. Cross-section wide along Z (knuckle line) and thinner along X; thumb on the -Z, inner side.
function glove(k, bone, s) {
  const body = (p) => { const r = Math.hypot(p.x, p.z); if (r < 1e-5) return; const c = Math.abs(p.x / r), q = Math.abs(p.z / r), n = 3, f = (c ** n + q ** n) ** (-1 / n); p.x *= f * .82; p.z *= f * 1.02; const t = THREE.MathUtils.clamp((-p.y - .08) / .28, 0, 1); p.x -= .018 * t * t; };
  const prof = [[.07, -.012], [.098, -.02], [.104, -.045], [.104, -.075]];
  k.on(bone, s)
    .add('iron', lathe([[.05, 0], [.085, -.004], [.092, -.02], [.092, -.03], [.05, -.03]], { b: .004 }))
    .add('rubber', lathe([...prof, [.128, -.10], [.147, -.145], [.152, -.20], [.150, -.25], [.138, -.295], [.108, -.33], [.055, -.348], [0, -.352]], { b: .012, seg: 34 }), { warp: body })
    .add('steel', lathe([[.106, -.070], [.112, -.070], [.112, -.036], [.106, -.036]], { loop: true, b: .003, seg: 30 }), { warp: body })
    .add('stripe', lathe([[.1535, -.200], [.1595, -.196], [.1585, -.150], [.1475, -.147]], { b: .004, seg: 34 }), { warp: body });
  // ribbed fender bars across the knuckles
  for (let i = 0; i < 6; i++) {
    const a = -.42 + i * .47, y = -.246 - Math.sin(a) * .103, x = -.016 + Math.cos(a) * .121, L = .132 - .006 * Math.abs(i - 2);
    k.add('rubber', lathe([[0, -L], [.024, -L], [.031, -L + .012], [.031, L - .012], [.024, L], [0, L]], { b: .004, seg: 12 }), { at: [x, y, 0], axis: 'z' });
    for (const z of [-L + .032, L - .032]) k.add(i % 2 ? 'steel' : 'stripe', cyl(.0325, .018, { b: .002, seg: 12 }), { at: [x, y, z], axis: 'z' });
  }
  // back-of-hand plate, thumb
  k.add('green', plate([[-.085, .06], [.085, .06], [.10, .02], [.075, -.055], [-.075, -.055], [-.10, .02]], .022, { b: .007 }), { at: [.128, -.158, 0], face: 'right', rot: [0, 0, -.06], decal: { id: 'numC', box: [0, .002, .12, .088] } })
    .bolts('brass', [[.142, -.112, .068], [.142, -.112, -.068], [.139, -.198, .058], [.139, -.198, -.058]], .008, { axis: 'x' })
    .add('rubber', tube([[-.02, -.085, -.10], [-.035, -.135, -.155], [-.045, -.19, -.170], [-.05, -.245, -.150]], (t) => .036 + .012 * Math.sin(t * 2.6), { rad: 10, seg: 12 }))
    .add('steel', ring(.042, .052, .016, { b: .003, seg: 16 }), { at: [-.032, -.135, -.152], rot: [.35, 0, .12] })
    .add('rubber', ball(.047, { rows: 6, seg: 12 }), { at: [-.05, -.247, -.150] });
}

// A small pennant on the staff, two-sided, waved on the CPU (18 vertices).
function pennant(k, bone, at) {
  const holder = new THREE.Object3D(); holder.name = 'pennant'; holder.position.set(...at); bone.add(holder);
  const N = 8, L = .20, H = .105, g = { p: [], id: [], e: [], a: [], b: [], f: [], t: [], box: true }, W = (N + 1) * 2;
  for (let f = 0; f < 2; f++) for (let i = 0; i <= N; i++) for (const v of [1, -1]) { const u = i / N; g.p.push(-u * .3 * L, -.055 + v * H / 2 * (1 - u * .82), u * L); g.id.push(g.id.length); g.e.push(0); g.a.push(0); g.b.push(0); g.f.push(0); }
  for (let i = 0; i < N; i++) { const a = i * 2; g.t.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); const b = a + W; g.t.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
  k.on(holder); for (const from of ['x', '-x']) k.add('flag', { ...g, t: g.t.slice(from === 'x' ? 0 : N * 6, from === 'x' ? N * 6 : undefined) }, { decal: { id: 'flag', box: [from === 'x' ? -L / 2 : L / 2, -.055, L, H], from }, crease: 60 });
  let mesh = null, geo = null, base = null;
  return { mesh: holder, wave(t, e) {
    if (!mesh) { mesh = holder.children[0]; if (!mesh) return; geo = mesh.geometry; base = geo.attributes.position.array.slice(); mesh.frustumCulled = false; mesh.castShadow = false; }
    const p = geo.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) { const u = base[i + 2] / L; p[i] = base[i] + Math.sin(u * 5.2 - t * 9) * .030 * u * (1 + e); p[i + 1] = base[i + 1] - u * u * .035 + Math.sin(u * 3 - t * 7) * .008 * u; }
    geo.attributes.position.needsUpdate = true;
  } };
}

export const halyard = { id: 'halyard', name: 'Halyard', height: 2.6, dims, build };
