// Mother Dredge: the harbour's old bucket dredger standing upright. Digger buckets for shoulders, crawler
// tracks for feet, a boiler for a belly and one great pressure gauge for a face.
import * as THREE from '../../vendor/three/three.bundle.min.js';
import { Builder, Machine, Ram, Dangle, Spring, TAU, stencil, hazard, lathe, plate, box, cyl, ring, ball, tube, coil, chain } from './kit.js';

const dims = { hipW: .60, shoulderW: 1.48, shoulderY: .80, torsoLen: 1.0, neckLen: .05, headR: .27, upperArm: .56, foreArm: .54, gloveLen: .48, gloveR: .25, thigh: .60, shin: .58, footLen: .70, ankleH: .26, armR: .16, chestR: .50, waistY: .09, kneeR: .18 };

const slots = {
  hull: { c: 0x94402a, r: .46, wear: .95, grain: .4, stain: 0x41200f, sk: .62 },
  dark: { c: 0x4a2b20, r: .60, wear: .6, grain: .6, stain: 0x241008, sk: .6 },
  iron: { c: 0x474747, m: .55, r: .52, grain: .65, stain: 0x5e2c12, sk: .6 },
  steel: { c: 0x8c8a85, m: .78, r: .42, grain: .6, stain: 0x64300f, sk: .55 },
  edge: { c: 0xaeaaa2, m: .72, r: .30, grain: .25, stain: 0x5e2c12, sk: .3 },          // teeth and lips scoured bright by the seabed
  chrome: { c: 0xdcdcd8, m: .86, r: .18, grain: .04, sk: .15 },
  brass: { c: 0xb07a2c, m: .95, r: .32, grain: .3, stain: 0x2e5a48, sk: .5 },
  yellow: { c: 0xd9971a, r: .5, wear: .9, grain: .4, stain: 0x40200f, sk: .6 },
  rubber: { c: 0x232526, r: .72, grain: .5, stain: 0x5a4c3a, sk: .5 },
  cable: { c: 0x6d6a62, m: .6, r: .5, grain: -1, stain: 0x3a2010, sk: .6 },
  hole: { c: 0x050404, r: .95, sk: 0 },
  fire: { c: 0xff5a10, r: .5, grain: 0, glow: 2, sk: 0 },
  dial: { c: 0xffdfa6, r: .25, grain: 0, glow: 1, sk: 0 },
  beacon: { c: 0xff1a06, r: .15, grain: 0, glow: 3, sk: 0 },
  needle: { c: 0x120806, r: .4, grain: 0, sk: 0 },
};
const CREAM = '#e6d2a8', BLK = '#160d08';
const decals = {
  face: [440, 440, (c, w) => {                                       // the gauge: ticks, a red arc, and numbers that stop making sense
    const m = w / 2; const gr = c.createRadialGradient(m, m, 30, m, m, m); gr.addColorStop(0, '#ffe0a8'); gr.addColorStop(.7, '#ffc979'); gr.addColorStop(1, '#d08a3c'); c.fillStyle = gr; c.beginPath(); c.arc(m, m, m, 0, TAU); c.fill(); c.translate(m, m);
    c.lineCap = 'butt'; c.strokeStyle = '#d01c08'; c.lineWidth = 40; c.beginPath(); c.arc(0, 0, 168, -.52, .84); c.stroke();
    for (let i = 0; i <= 40; i++) { const a = -2.36 + 4.72 * i / 40, big = i % 5 === 0; c.strokeStyle = '#1a0c06'; c.lineWidth = big ? 11 : 5; c.beginPath(); c.moveTo(Math.sin(a) * (big ? 140 : 158), -Math.cos(a) * (big ? 140 : 158)); c.lineTo(Math.sin(a) * 192, -Math.cos(a) * 192); c.stroke(); }
    ['0', '4', '8', '12', '16', '20', '24', '28', '32'].forEach((t, i) => { const a = -2.36 + 4.72 * i / 8; stencil(c, t, Math.sin(a) * 110 - 24, -Math.cos(a) * 110 - 15, 48, 30, '#1a0c06', { weight: 1.2 }); });
    stencil(c, 'BAR', -34, 44, 68, 26, '#1a0c06'); c.strokeStyle = 'rgba(90,50,20,.35)'; c.lineWidth = 3; c.beginPath(); c.moveTo(-170, 60); c.lineTo(-90, 10); c.lineTo(-60, 40); c.lineTo(20, -120); c.moveTo(-90, 10); c.lineTo(-120, -90); c.stroke();
  }, '#ffc979'],
  name: [560, 74, (c, w, h) => stencil(c, 'MOTHER DREDGE', 6, 8, w - 12, h - 16, CREAM, { weight: 1.15 }), CREAM],
  num: [300, 230, (c, w, h) => stencil(c, '01', 10, 10, w - 20, h - 20, CREAM, { weight: 1.4, bridge: .34 }), CREAM],
  haz: [520, 60, (c, w, h) => hazard(c, w, h, '#d9971a', BLK, 60), '#d9971a'],
  swl: [260, 60, (c, w, h) => stencil(c, 'SWL 90 T', 6, 6, w - 12, h - 12, CREAM), CREAM],
  hot: [230, 60, (c, w, h) => { c.fillStyle = '#d9971a'; c.fillRect(0, 0, w, h); stencil(c, 'HOT', 40, 8, w - 80, h - 16, BLK, { weight: 1.4 }); }, '#d9971a'],
};
const square = (n, kx = 1, kz = 1) => (p) => { const r = Math.hypot(p.x, p.z); if (r < 1e-5) return; const c = Math.abs(p.x / r), s = Math.abs(p.z / r), f = (c ** n + s ** n) ** (-1 / n); p.x *= f * kx; p.z *= f * kz; };
const arcPts = (r, a0, a1, n, cx = 0, cy = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
/** Bucket tooth: a wedge pointing along +x of its plate, w wide. */
const tooth = (len, h, w) => {
  const g = plate([[-len * .25, -h / 2], [len * .35, -h * .42], [len, -h * .08], [len, h * .04], [len * .3, h / 2], [-len * .25, h / 2]], w, { b: .006 });
  for (let i = 0; i < g.p.length; i += 3) g.p[i + 2] *= 1 - .62 * THREE.MathUtils.clamp((g.p[i] / len - .1) / .9, 0, 1);      // drawn out to a point
  return g;
};

function build(bones, d) {
  const k = new Builder({ slots, decals, seed: 1901, fine: .19, look: { primer: 0x5a4a3c, rust: 0x7d3614, rustK: 1.3, wet: .5, rim: 0x1a0e08 } }), rams = [], dangles = [], loose = [];

  /* ---- pelvis ---- */
  k.on(bones.pelvis)
    .add('iron', box(.46, .22, .34, { b: .03 }), { at: [0, -.01, 0] })
    .add('dark', lathe([[0, .07], [.27, .07], [.30, .10], [.30, .15], [.20, .18], [0, .18]], { seg: 28 }), { warp: square(3, 1, .8) })
    .add('hull', plate([[-.17, .10], [.17, .10], [.21, .0], [.13, -.22], [-.13, -.22], [-.21, .0]], .07, { b: .02 }), { at: [0, .0, -.195], face: 'front', rot: [.1, 0, 0], decal: { id: 'swl', box: [0, .055, .24, .05] } })
    .bolts('steel', [[-.13, -.03, -.235], [.13, -.03, -.235], [-.09, -.14, -.225], [.09, -.14, -.225]], .020, { axis: '-z' })
    .add('hull', box(.36, .20, .06, { b: .02 }), { at: [0, -.02, .19] }).add('yellow', box(.34, .045, .02, { b: .005 }), { at: [0, .04, .222], decal: { id: 'haz', box: [0, 0, .34, .045] } });
  for (const s of [1, -1]) k.on(bones.pelvis, s).add('iron', cyl(.15, .12, { b: .02 }), { at: [.29, 0, 0], axis: 'x' })
    .add('hull', plate([[-.15, .12], [.15, .12], [.18, .0], [.09, -.16], [-.09, -.16], [-.18, .0]], .04, { b: .014 }), { at: [.37, .06, 0], face: 'right', rot: [0, 0, .16] }).bolts('steel', [[.40, .13, .09], [.40, .13, -.09]], .02, { axis: 'x' });

  /* ---- chest: boiler belly under a plated deck ---- */
  k.on(bones.chest)
    .add('rubber', lathe([[.20, -.08], [.27, -.06], [.23, -.03], [.28, .0], [.24, .03], [.29, .06], [.25, .09]], { b: .008, wear: 9, seg: 26 }), { warp: square(2.5, 1, .85) })
    .add('hull', lathe([[0, .06], [.30, .06], [.375, .12], [.415, .26], [.415, .46], [.38, .58], [0, .60]], { b: .02, seg: 36 }), { warp: square(2.5, 1, .86) })
    .add('iron', lathe([[.405, .205], [.428, .21], [.428, .245], [.405, .25]], { b: .004, seg: 36 }), { warp: square(2.5, 1, .862) })
    .add('iron', lathe([[.405, .475], [.428, .48], [.420, .515], [.400, .52]], { b: .004, seg: 36 }), { warp: square(2.5, 1, .862) })
    .add('hull', plate([[-.50, .19], [-.42, .24], [.42, .24], [.50, .19], [.50, -.10], [.40, -.20], [-.40, -.20], [-.50, -.10]], .56, { b: .03, c: .03 }), { at: [0, .77, .02], warp: (p) => { p.x *= 1 - .10 * THREE.MathUtils.clamp((p.z + .1) / -.28, 0, 1); } })
    .add('dark', box(.86, .05, .62, { b: .015 }), { at: [0, .995, .02] })
    // furnace door
    .add('iron', lathe([[0, 0], [.165, 0], [.175, .015], [.175, .045], [.150, .055], [.128, .055], [.128, .03], [0, .03]], { seg: 30 }), { at: [0, .355, -.335], axis: '-z' })
    .add('fire', cyl(.126, .012, { seg: 26 }), { at: [0, .355, -.372], axis: '-z' })
    .boltRing('steel', [0, .355, -.382], '-z', .160, 10, .013)
    .add('iron', box(.05, .28, .04, { b: .01 }), { at: [.195, .355, -.345] })
    // name board and chest girders
    .add('dark', box(.62, .085, .03, { b: .008 }), { at: [0, .905, -.268], face: 'front', decal: { id: 'name', box: [0, 0, .56, .066] } })
    .add('yellow', box(.70, .055, .03, { b: .008 }), { at: [0, .625, -.262], face: 'front', decal: { id: 'haz', box: [0, 0, .62, .055] } });
  for (let i = -3; i <= 3; i++) k.add('iron', box(.016, 2 * Math.sqrt(Math.max(.0004, .128 ** 2 - (i * .035) ** 2)), .02, { b: .004 }), { at: [i * .035, .355, -.386] });
  k.add('iron', box(.25, .018, .024, { b: .004 }), { at: [0, .355, -.392] });
  for (let i = 0; i < 9; i++) k.bolts('steel', [[-.36 + i * .09, .965, -.262]], .013, { axis: '-z', round: true });
  for (const s of [1, -1]) {
    k.on(bones.chest, s)
      .add('iron', ring(.13, .235, .09, { b: .018, seg: 28 }), { at: [.525, .80, 0], axis: 'x' }).add('steel', cyl(.135, .14), { at: [.53, .80, 0], axis: 'x' }).boltRing('steel', [.572, .80, 0], 'x', .20, 10, .019)
      // vents with fire behind
      .add('hole', box(.21, .13, .03, { b: .006 }), { at: [.275, .765, -.258] }).add('fire', box(.18, .10, .01), { at: [.275, .765, -.270] })
      // chain laid across the chest
      .add('steel', tube([[.44, .95, -.30], [.30, .69, -.325], [.12, .60, -.345], [0, .575, -.36]], .017, { rad: 6, seg: 12 }))
      // stacks at the back
      .add('iron', lathe([[.075, -.14], [.095, -.14], [.095, -.10], [.080, -.09], [.080, .52], [.098, .535], [.098, .60], [.066, .60], [.066, .46], [0, .46]], { b: .006, seg: 22 }), { at: [.30, .86, .40], rot: [.12, 0, -.08] })
      .add('yellow', lathe([[.0805, .36], [.085, .365], [.085, .43], [.0805, .435]], { b: .003, seg: 22 }), { at: [.30, .86, .40], rot: [.12, 0, -.08] })
      .add('fire', lathe([[0, .565], [.066, .565], [.066, .575], [0, .575]], { seg: 18 }), { at: [.30, .86, .40], rot: [.12, 0, -.08] })
      .add('hull', box(.24, .16, .14, { b: .02 }), { at: [.30, .75, .345] })
      .add('rubber', tube([[.36, .62, .34], [.42, .46, .40], [.37, .27, .40], [.24, .18, .36]], .030, { rad: 8, seg: 14 })).add('brass', cyl(.042, .05), { at: [.365, .60, .345], rot: [-.3, 0, .3] });
    for (let i = 0; i < 4; i++) k.add('iron', box(.215, .012, .05, { b: .003 }), { at: [.275, .812 - i * .031, -.276], rot: [.5, 0, 0] });
    k.add('steel', tube([[-.045, 0, 0], [-.05, .05, 0], [-.03, .10, 0], [.03, .10, 0], [.05, .05, 0], [.045, 0, 0]], .016, { rad: 6, seg: 12 }), { at: [.32, 1.015, -.12], rot: [0, .3, 0] });
  }
  // back: winch drum with its cable, number plate
  k.on(bones.chest)
    .add('iron', cyl(.10, .36), { at: [0, .47, .43], axis: 'x' })
    .rope('cable', coil(() => .112, -.155, .155, 11, .0145, { per: 14, rad: 5 }), { at: [0, .47, .43], axis: 'x', fine: true })
    .add('hull', ring(.03, .165, .03, { b: .008, seg: 28 }), { at: [.185, .47, .43], axis: 'x' }).add('hull', ring(.03, .165, .03, { b: .008, seg: 28 }), { at: [-.185, .47, .43], axis: 'x' })
    .add('steel', cyl(.035, .48), { at: [0, .47, .43], axis: 'x' })
    .add('iron', plate([[-.13, -.10], [.10, -.10], [.10, .08], [-.13, .13]], .03, { b: .008 }), { at: [.225, .47, .39], face: 'right' }).add('iron', plate([[-.13, -.10], [.10, -.10], [.10, .08], [-.13, .13]], .03, { b: .008 }), { at: [-.225, .47, .39], face: 'right' })
    .add('dark', plate([[-.17, .14], [.17, .14], [.20, .08], [.16, -.13], [-.16, -.13], [-.20, .08]], .05, { b: .014 }), { at: [0, .81, .325], decal: { id: 'num', box: [0, .0, .24, .18] } })
    .bolts('steel', [[-.145, .92, .352], [.145, .92, .352], [-.13, .71, .352], [.13, .71, .352]], .018, { axis: 'z' })
    .add('yellow', box(.16, .05, .02, { b: .004 }), { at: [.0, .625, .305], decal: { id: 'hot', box: [0, 0, .16, .045] } });

  /* ---- neck and head: the gauge ---- */
  k.on(bones.neck).add('iron', lathe([[.17, -.06], [.24, -.05], [.24, .0], [.19, .02], [.19, .08]], { b: .01, seg: 28 }));
  const F = -.215, cy = .265;                                                       // dial centre
  k.on(bones.head)
    .add('iron', box(.34, .10, .34, { b: .03 }), { at: [0, .04, .02] })
    .add('hull', lathe([[0, -.19], [.17, -.19], [.215, -.15], [.235, -.04], [.235, .10], [.262, .11], [.262, .165], [0, .165]], { b: .012, seg: 36 }), { at: [0, cy, -.045], axis: '-z' })
    .add('brass', lathe([[.205, .16], [.250, .165], [.262, .185], [.250, .212], [.222, .215], [.207, .196]], { loop: true, b: .0044, seg: 36 }), { at: [0, cy, -.045], axis: '-z', edge: .5 })
    .boltRing('steel', [0, cy, -.256], '-z', .240, 16, .012)
    .add('dial', lathe([[.210, 0, 0], [.205, .004, 0], [0, .004, 0]], { seg: 36 }), { at: [0, cy, F], axis: '-z', decal: { id: 'face', box: [0, 0, .42, .42], from: 'y' } })
    // heavy brow, split and angled, and a jaw full of bucket teeth
    .add('beacon', lathe([[0, 0], [.036, 0], [.036, .03], [.026, .055], [0, .062]], { b: .004, seg: 16 }), { at: [0, .525, .03] }).add('iron', cyl(.05, .035), { at: [0, .515, .03] })
    .add('iron', plate([[-.215, .06], [-.16, .005], [-.07, -.02], [.07, -.02], [.16, .005], [.215, .06], [.19, -.085], [.12, -.135], [-.12, -.135], [-.19, -.085]], .09, { b: .012 }), { at: [0, .088, -.262], face: 'front', rot: [-.10, 0, 0] })
    .add('brass', cyl(.028, .20), { at: [.205, .47, .10], rot: [.2, 0, -.25] }).add('brass', lathe([[0, 0], [.034, 0], [.045, .05], [.03, .055], [0, .055]]), { at: [.229, .565, .12], rot: [.2, 0, -.25] });
  for (let i = -2; i <= 2; i++) k.add('edge', tooth(.085, .045, .046), { at: [i * .066, .090 + Math.abs(i) * .017, -.292], rot: [-.22, 0, -i * .10], warp: (p) => { const x = p.x; p.x = p.z; p.z = -p.y; p.y = x; } });
  for (const s of [1, -1]) k.on(bones.head, s)
    .add('hull', plate([[-.035, .055], [.275, .110], [.285, .02], [.235, -.045], [.02, -.050], [-.02, -.02]], .115, { b: .016 }), { at: [0, .425, -.215], rot: [.16, 0, .20] })
    .add('dark', cyl(.085, .05, { b: .01 }), { at: [.245, .255, -.03], axis: 'x' }).boltRing('steel', [.272, .255, -.03], 'x', .062, 6, .011)
    .add('iron', tube([[.25, .20, -.02], [.29, .12, -.03], [.27, .03, -.10], [.17, .02, -.17]], .018, { rad: 6, seg: 12 }));

  /* ---- arms ---- */
  for (const [side, s] of [['R', 1], ['L', -1]]) {
    // digger bucket over the shoulder: curved back, cheeks, a scoured lip and teeth reaching forward.
    // Worked out in a flat frame (x = across, angle 0 = back, PI/2 = up, PI = front), then tipped outward.
    const R = .315, W = .46, A0 = -.62, A1 = 2.62, at = [.105, .015, 0], tip = [0, 0, -.17], cosT = Math.cos(tip[2]), sinT = Math.sin(tip[2]);
    const spot = (x, a, r) => { const y = r * Math.sin(a); return [at[0] + x * cosT - y * sinT, at[1] + x * sinT + y * cosT, at[2] + r * Math.cos(a)]; };
    const over = (p) => { const x = p.x; p.x = p.y; p.y = x; }, bent = (r0, r1, x0, x1, a0, a1, seg, b) => lathe([[r0, -x1], [r1, -x1], [r1, -x0], [r0, -x0]], { loop: true, b, arc: [a0, a1], seg });
    const roll = (p) => { const y = p.y; p.y = p.x; p.x = -y; };                                            // proper turn, keeps the winding
    k.on(bones[`shoulder${side}`], s)
      .add('hull', bent(R, R + .03, -W / 2, W / 2, A0, A1, 20, .007), { at, rot: tip, warp: roll, boxUv: true })
      .add('dark', bent(R - .012, R - .002, -W / 2 + .02, W / 2 - .02, A0 + .05, A1 - .05, 16, .002), { at, rot: tip, warp: roll, boxUv: true });
    const cheek = [...arcPts(R + .004, Math.PI - A1, Math.PI - A0, 16), [-.16, -.075], [.06, -.03]];
    for (const x of [-W / 2 + .014, W / 2 - .014]) k.add('hull', plate(cheek, .028, { b: .006 }), { at: spot(x, 0, 0), rot: tip, face: 'right' });
    for (const x of [-.13, .13]) k.add('iron', bent(R + .024, R + .046, x - .024, x + .024, A0 + .08, A1 - .14, 18, .004), { at, rot: tip, warp: roll });
    k.add('edge', box(W + .03, .10, .034, { b: .008 }), { at: spot(0, A1 - .02, R + .012), rot: [-(A1 - Math.PI / 2) + Math.PI / 2, 0, tip[2]] });
    for (let i = 0; i < 5; i++) k.add('edge', tooth(.17, .056, .060), { at: spot(-.18 + i * .09, A1 + .10, R + .008), face: 'right', rot: [-1.0, 0, tip[2]] });
    k.boltRing('steel', spot(W / 2 + .002, 0, 0), 'x', R - .055, 7, .019, { a0: -.35, span: -2.6, rot: tip });

    k.on(bones[`upper${side}`], s)
      .add('steel', ball(.155, { rows: 9 })).add('iron', ring(.13, .168, .05, { b: .01, seg: 26 }), { axis: 'x' })
      .add('iron', cyl(.09, .44), { at: [0, -.28, 0] })
      .add('hull', plate([[-.12, .14], [.12, .14], [.14, .04], [.10, -.15], [-.10, -.15], [-.14, .04]], .24, { b: .028 }), { at: [0, -.275, 0], face: 'right' })
      .add('yellow', plate([[-.135, .03], [.135, .03], [.127, -.03], [-.127, -.03]], .25, { b: .02 }), { at: [0, -.255, 0], face: 'right', decal: { id: 'haz', box: [0, 0, .40, .06], from: 'z' } })
      .bolts('steel', [[.122, -.18, .07], [.122, -.18, -.07], [.122, -.37, .055], [.122, -.37, -.055]], .018, { axis: 'x' })
      .clevis('iron', .115, -.56, -.42, .108, .07, .04).add('steel', cyl(.05, .30, { seg: 18 }), { at: [0, -.56, 0], axis: 'x' }).boltRing('steel', [.136, -.56, 0], 'x', .078, 6, .013)
      .add('iron', box(.06, .08, .10, { b: .014 }), { at: [.145, -.20, .10] });
    k.on(bones[`fore${side}`], s)
      .add('iron', cyl(.095, .185, { b: .008, seg: 22 }), { axis: 'x' })
      .add('iron', lathe([[.06, -.20], [.12, -.19], [.10, -.12], [.07, -.04], [.04, -.02]], { b: .01 }))
      .add('hull', plate([[-.135, .15], [.115, .15], [.165, .06], [.155, -.14], [-.155, -.14], [-.165, .04]], .29, { b: .03 }), { at: [0, -.335, .005], face: 'right', warp: (p) => { p.z *= 1 - .22 * THREE.MathUtils.clamp((p.y + .02) / .17, 0, 1); }, decal: { id: 'swl', box: [0, .06, .22, .05], from: 'z' } })
      .add('iron', box(.325, .05, .345, { b: .012 }), { at: [0, -.445, .005] }).bolts('steel', [[.165, -.445, .11], [.165, -.445, 0], [.165, -.445, -.11]], .016, { axis: 'x' })
      .add('chrome', cyl(.026, .22, { seg: 12 }), { at: [-.05, -.30, .185] }).add('steel', cyl(.040, .14, { seg: 14 }), { at: [-.05, -.37, .185] }).add('chrome', cyl(.026, .22, { seg: 12 }), { at: [.05, -.30, .185] }).add('steel', cyl(.040, .14, { seg: 14 }), { at: [.05, -.37, .185] })
      .add('iron', box(.18, .05, .08, { b: .01 }), { at: [0, -.20, .175] })
      .add('steel', ball(.105, { rows: 7 }), { at: [0, -.54, 0] })
      .add('iron', box(.05, .07, .09, { b: .01 }), { at: [.150, -.175, .10] });
    const ram = new Ram(bones[`upper${side}`], bones[`fore${side}`], [s * .196, -.20, .105], [s * .190, -.175, .125], { at: new THREE.Vector3(0, -d.upperArm, 0), sign: 1, max: 2.6 });
    k.ram(ram, 'steel', 'chrome', 'brass', 1.9); rams.push(ram);

    // fist: a clenched grab, two bucket halves with interlocked teeth
    const w = square(3.4, .86, 1.0);
    k.on(bones[`glove${side}`], s)
      .add('steel', lathe([[.07, 0], [.13, -.002], [.145, -.025], [.145, -.055], [.07, -.055]], { b: .006, seg: 26 }))
      .add('hull', lathe([[.07, -.05], [.165, -.05], [.215, -.12], [.238, -.21], [.236, -.30], [.215, -.35], [0, -.36]], { b: .016, seg: 32 }), { warp: w })
      .add('iron', lathe([[.20, -.335], [.232, -.335], [.226, -.40], [.170, -.452], [0, -.462]], { b: .014, seg: 30 }), { warp: w })
      .add('iron', plate([[-.17, .13], [.17, .13], [.20, .03], [.15, -.10], [-.15, -.10], [-.20, .03]], .05, { b: .014 }), { at: [.195, -.195, 0], face: 'right', rot: [0, 0, -.05], decal: { id: 'num', box: [0, .015, .19, .145], from: 'z' } })
      .bolts('steel', [[.222, -.10, .12], [.222, -.10, -.12], [.217, -.265, .10], [.217, -.265, -.10]], .018, { axis: 'x' });
    for (let i = 0; i < 4; i++) {                                                    // fingers run down each side and close over the face
      const z = -.138 + i * .092, r = .030;
      k.add('iron', plate([[.225, -.30], [.246, -.30], [.246, -.40], [.186, -.482], [.110, -.482], [.110, -.455], [.17, -.455], [.222, -.39]], r * 2, { b: .007 }), { at: [0, 0, z] }).add('edge', tooth(.165, .048, .064), { at: [.135, -.474, z], rot: [0, Math.PI, 0] });
      if (i < 3) k.add('iron', plate([[-.225, -.30], [-.246, -.30], [-.246, -.40], [-.186, -.480], [-.110, -.480], [-.110, -.455], [-.17, -.455], [-.222, -.39]], r * 1.7, { b: .007 }), { at: [0, 0, z + .046] }).add('edge', tooth(.150, .040, .052), { at: [-.135, -.472, z + .046] });
    }
    k.add('iron', tube([[-.07, -.12, -.17], [-.09, -.19, -.255], [-.10, -.27, -.275], [-.105, -.345, -.245]], (t) => .052 + .016 * Math.sin(t * 2.7), { rad: 10, seg: 10 })).add('edge', tooth(.10, .05, .055), { at: [-.10, -.345, -.255], rot: [0, 0, -1.3] });
  }

  /* ---- legs ---- */
  for (const [side, s] of [['R', 1], ['L', -1]]) {
    k.on(bones[`thigh${side}`], s)
      .add('steel', ball(.140, { rows: 8 })).add('iron', cyl(.10, .42), { at: [0, -.31, 0] })
      .add('hull', plate([[-.13, .17], [.14, .17], [.165, .05], [.12, -.16], [-.11, -.16], [-.15, .04]], .27, { b: .032 }), { at: [0, -.30, -.005], face: 'right' })
      .add('iron', box(.285, .045, .32, { b: .012 }), { at: [0, -.255, -.005] }).bolts('steel', [[.144, -.255, .10], [.144, -.255, 0], [.144, -.255, -.10]], .016, { axis: 'x' })
      .clevis('iron', .130, -.60, -.45, .115, .08, .044).add('steel', cyl(.055, .33, { seg: 18 }), { at: [0, -.60, 0], axis: 'x' })
      .add('iron', box(.06, .08, .10, { b: .014 }), { at: [.160, -.21, -.06] });
    k.on(bones[`shin${side}`], s)
      .add('iron', cyl(.105, .21, { b: .008, seg: 22 }), { axis: 'x' })
      .add('hull', plate([[-.10, .12], [.10, .12], [.135, .02], [.09, -.15], [-.09, -.15], [-.135, .02]], .06, { b: .018 }), { at: [0, .005, -.145], face: 'front' }).bolts('steel', [[0, .06, -.176], [-.06, -.03, -.176], [.06, -.03, -.176]], .018, { axis: '-z' })
      .add('hull', lathe([[.10, -.50], [.205, -.50], [.205, -.40], [.185, -.22], [.155, -.15], [.10, -.12]], { b: .014, seg: 30 }))
      .add('iron', lathe([[.19, -.415], [.216, -.415], [.216, -.375], [.19, -.375]], { b: .004, seg: 30 })).boltRing('steel', [0, -.395, 0], 'y', .216, 10, .014, { round: true, y: 0 })
      .add('yellow', lathe([[.186, -.31], [.200, -.305], [.196, -.255], [.182, -.250]], { b: .003, seg: 30 }), { decal: { id: 'haz', wrap: [1.6, -.31, -.25] } })
      .add('steel', cyl(.09, .10), { at: [0, -.53, 0] }).add('iron', box(.06, .07, .09, { b: .012 }), { at: [.150, -.19, .07] });
    const ram = new Ram(bones[`thigh${side}`], bones[`shin${side}`], [s * .208, -.21, -.06], [s * .200, -.19, .08], { at: new THREE.Vector3(0, -d.thigh, 0), sign: -1, max: 2.2 });
    k.ram(ram, 'steel', 'chrome', 'brass', 2.0); rams.push(ram);
    // crawler track
    const y0 = -.26, R = .085, zf = -.34, zb = .20, track = [...arcPts(R, -Math.PI / 2, Math.PI / 2, 8, -zf, y0 + R + .02), ...arcPts(R, Math.PI / 2, Math.PI * 1.5, 8, -zb, y0 + R + .02)];
    k.on(bones[`foot${side}`], s)
      .add('steel', cyl(.085, .20, { seg: 20 }), { axis: 'x' })
      .add('hull', plate([[-.14, -.13], [.20, -.13], [.16, -.06], [.09, .05], [-.09, .05], [-.14, -.03]], .19, { b: .02 }), { face: 'right' })
      .add('rubber', plate(track, .30, { b: .010, c: .002, plain: true }), { face: 'right' })
      .add('hull', plate([[-zf - .015, y0 + .07], [-zf - .015, y0 + .14], [-zb + .015, y0 + .14], [-zb + .015, y0 + .07]], .335, { b: .010 }), { face: 'right' });
    const P = 2 * (zb - zf) + TAU * R, n = 22;                                       // grouser plates walked round the track loop
    for (let i = 0; i < n; i++) {
      let u = i / n * P, z, y, a; const L = zb - zf, H = Math.PI * R, mid = y0 + R + .02;
      if (u < L) { z = zf + u; y = mid - R; a = 0; } else if (u < L + H) { const t = (u - L) / R; z = zb + Math.sin(t) * R; y = mid - Math.cos(t) * R; a = -t; } else if (u < 2 * L + H) { z = zb - (u - L - H); y = mid + R; a = Math.PI; } else { const t = (u - 2 * L - H) / R; z = zf - Math.sin(t) * R; y = mid + Math.cos(t) * R; a = Math.PI - t; }
      k.add('steel', box(.345, .026, .042, { b: .006, sharp: true }), { at: [0, y - Math.cos(a) * .008, z + Math.sin(-a) * .008], rot: [a, 0, 0] });
    }
    for (const z of [zf, zf / 2 + zb / 2, zb]) k.add('iron', cyl(z === zf || z === zb ? .070 : .045, .345, { b: .008, seg: 18 }), { at: [0, y0 + R + .02, z], axis: 'x' }).add('steel', cyl(.024, .37, { seg: 8 }), { at: [0, y0 + R + .02, z], axis: 'x' });
  }

  /* ---- hanging and moving parts ---- */
  const hang = (bone, at, links, len, wire, out, extra) => { const g = chain(links, len, wire), dn = new Dangle(bone, at, g.length, { out, min: .06, damp: 1.3 }); k.on(dn.pivot).add('steel', g); if (extra) extra(k, -g.length); dangles.push(dn); };
  const hook = (q, y) => q.add('edge', tube([[0, y + .01, 0], [0, y - .06, 0], [.045, y - .11, 0], [.01, y - .165, 0], [-.05, y - .13, 0]], (t) => .019 - .010 * t, { rad: 7, seg: 14 }));
  hang(bones.chest, [.30, .60, -.335], 6, .075, .010, [0, 0, -1]); hang(bones.chest, [-.30, .60, -.335], 8, .075, .010, [0, 0, -1], hook);
  hang(bones.chest, [0, .335, .53], 7, .075, .010, [0, 0, 1], hook);
  hang(bones.foreR, [.0, -.47, .19], 4, .062, .008, [0, 0, 1]); hang(bones.foreL, [.0, -.47, .19], 5, .062, .008, [0, 0, 1]);

  const needle = new THREE.Object3D(); needle.name = 'needle'; needle.position.set(0, cy, F - .012); bones.head.add(needle);
  k.on(needle).add('needle', plate([[-.013, -.05], [.013, -.05], [.017, 0], [.004, .165], [-.004, .165], [-.017, 0]], .006, { b: .002 }), { face: 'front' }).add('brass', lathe([[0, 0], [.026, 0], [.022, .012], [0, .014]], { seg: 14 }), { axis: '-z' });
  const brow = new THREE.Object3D(); brow.name = 'loose-plate'; brow.position.set(-.36, .92, -.275); bones.chest.add(brow);
  k.on(brow).add('hull', plate([[-.10, .03], [.10, .03], [.10, -.14], [.04, -.19], [-.10, -.17]], .022, { b: .006 }), { rot: [0, Math.PI, 0] }).bolts('steel', [[-.075, .01, -.012], [.075, .01, -.012], [-.06, -.13, -.012]], .013, { axis: '-z' });
  loose.push({ obj: brow, axis: 'z', angle: -.8, from: .3 });

  k.flush(); for (const r of rams) r.rod.traverse((o) => { o.castShadow = false; }); needle.traverse((o) => { o.castShadow = false; });
  const spin = new Spring(90, 6);
  const m = new Machine(k, { rams, dangles, loose, tick: (dt, st, me) => {
    const e = st.effort || 0, h = me.sting, p = st.powered ?? 1, g = me.glow, t = me.time;
    g.x = me.lamp * (.85 + .25 * e + .6 * h); g.y = me.lamp * (.9 + .25 * Math.sin(t * 7.3) * Math.sin(t * 4.1) + 2.4 * e + 1.2 * h); g.z = p * (Math.sin(t * 6.3) > .2 ? 3.2 : .25) * (h > .15 || me.damage > .4 ? 1 : .35);
    const want = p * (.18 + .55 * e + .3 * h + .22 * me.damage) + .012 * Math.sin(t * 37) * (e + h);                 // pressure
    needle.rotation.z = 2.36 - 4.72 * THREE.MathUtils.clamp(spin.update(dt, want), 0, 1.04);
  } });
  m.extra.push(needle); return m;
}

export const dredge = { id: 'dredge', name: 'Mother Dredge', height: 3.2, dims, build };
