// People: one body with every garment and everything they carry built in, switched on per person. Also the poses and the wardrobe.
import { Sculpt, smooth, lerp } from './sculpt.js';
import { addPoses, lifeMaterial } from './rig.js';
// switch bits
const B = n => 2 ** (n - 1); export const K = { SARONG: 1, SAPUT: 2, SKIRT: 3, HELMET: 4, CAP: 5, SUNHAT: 6, CAPING: 7, UDENG: 8, BUN: 9, LONGHAIR: 10, BACKPACK: 11, GEBOGAN: 12, TRAY: 13, PHONE: 14, TEDUNG: 15, DRUM: 16, CYMBAL: 17, REYONG: 18, SASH: 19, LONGSLEEVE: 20, LONGLEG: 21, FEMALE: 22, BAG: 23, SHORTS: 24 };
export const bits = (...k) => k.reduce((a, n) => n ? a | B(K[n]) : a, 0);
const SKIN = 1, TOP = 2, BOT = 3, ACC = 4, HAIR = 5, HAT = 6, ARM = 7, LEG = 8, SHOE = 9;
const HP = [[1.478, .034, .04, .04], [1.5, .052, .066, .024], [1.54, .067, .084, .012], [1.59, .074, .092, .006], [1.64, .073, .092, 0], [1.68, .058, .076, -.004], [1.703, .032, .044, -.004], [1.712, .01, .014, -.004]];
const headAt = y => { let i = 0; while (i < HP.length - 2 && HP[i + 1][0] < y) i++; const a = HP[i], b = HP[i + 1], t = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0]))); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)]; };
/** A shell over the skull: hair, cap, helmet. low(angle) = lower edge height (angle 0 = face). */
function shell(S, grow, low, top, seg, rows) { const R = []; for (let i = 0; i <= rows; i++) { const o = []; for (let j = 0; j < seg; j++) { const a = j / seg * Math.PI * 2, y0 = low(Math.abs(a > Math.PI ? a - 2 * Math.PI : a)), t = i / rows, y = lerp(y0, 1.712, 1 - (1 - t) ** 1.7), [rx, rz, oz] = headAt(y), g = grow * (i ? 1 : .55), k = i === rows ? .02 : 1; o.push([Math.sin(a) * (rx + g) * k, lerp(y, top, t * t), oz + Math.cos(a) * (rz + g) * k]); } R.push(o); } S.loft(R, { open: false }); }
export function personGeometry(q) {
  const S = new Sculpt(q), n = (a, b) => S.n(a, b), sg = n(10, 6);
  // --- trunk. The waist bends, so the bone weight fades in from the hips up.
  const tw = (x, y) => [smooth(.92, 1.12, y), 0];
  S.set({ t: 1, w: tw, slot: BOT, cr: 60 }).tube([[0, .8, 0, .11, .09], [0, .86, -.004, .152, .112], [0, .94, -.006, .158, .114], [0, 1.02, -.002, .14, .1]], sg, { round: [1, 0] });
  S.set({ slot: TOP }).tube(q ? [[0, .885, -.004, .168, .126], [0, .97, -.003, .158, .118], [0, 1.08, .002, .146, .106], [0, 1.2, .006, .158, .113], [0, 1.31, .004, .176, .114], [0, 1.385, 0, .174, .096], [0, 1.424, -.004, .118, .078], [0, 1.452, -.004, .064, .058]] : [[0, .885, -.004, .168, .126], [0, 1.08, .002, .146, .106], [0, 1.33, .004, .172, .112], [0, 1.445, -.004, .075, .06]], sg, { round: [0, 0] });
  S.set({ slot: SKIN }).tube([[0, 1.42, -.004, .056, .054], [0, 1.53, .004, .05, .052]], n(8, 5), { round: [0, 0] });
  // --- head
  S.set({ t: 2, w: [1, 1], slot: SKIN }).loft(HP.filter((_, i) => q || i % 2 === 0 || i === 7).map(([y, rx, rz, oz]) => { const o = [], m = n(10, 6); for (let j = 0; j < m; j++) { const a = j / m * Math.PI * 2, f = Math.cos(a); o.push([Math.sin(a) * rx, y + (f > .5 && y < 1.5 ? .004 : 0), oz + f * rz * (f > 0 ? .97 : 1)]); } return o; }), { caps: [true, false] });
  if (q) {
    S.set({ cr: 40 }).loft([[[-.007, 1.612, .09], [.007, 1.612, .09], [0, 1.612, .099]], [[-.014, 1.572, .09], [.014, 1.572, .09], [0, 1.574, .114]], [[-.009, 1.562, .09], [.009, 1.562, .09], [0, 1.564, .097]]], { closed: true });
    for (const s of [-1, 1]) { S.set({ slot: SKIN, cr: 60 }).ball(s * .075, 1.588, -.002, .012, .028, .017, 5, 4); S.set({ slot: 0, c: 0xe9e2d8 }).ball(s * .03, 1.603, .084, .0135, .0068, .008, 6, 3); S.set({ c: 0x1d1512 }).ball(s * .0295, 1.603, .089, .0068, .0068, .0055, 5, 3); S.set({ c: 0x2a1d17 }).box(s * .031, 1.6205, .0885, .026, .0045, .006); }
    S.set({ c: 0x9a4b40 }).box(0, 1.5355, .0905, .036, .007, .008, 0); S.set({ c: 0x6e2f2a }).box(0, 1.5355, .0945, .03, .0018, .002);
  } else S.set({ slot: 0, c: 0x2a1d17 }).box(0, 1.605, .086, .07, .011, .012);
  const hairLow = a => a < .85 ? 1.658 - a * .02 : a < 1.5 ? lerp(1.641, 1.572, (a - .85) / .65) : lerp(1.572, 1.5, Math.min(1, (a - 1.5) / 1.1));
  S.set({ slot: HAIR, cr: 70, m: -K.HELMET }); shell(S, .021, hairLow, 1.738, n(10, 6), n(4, 2));
  S.set({ m: K.HELMET, slot: HAIR }).tube([[0, 1.56, -.075, .06, .03], [0, 1.5, -.08, .045, .02]], 6);
  S.set({ m: K.LONGHAIR, slot: HAIR }).tube([[0, 1.66, -.06, .07, .05], [0, 1.56, -.085, .082, .036], [0, 1.44, -.1, .08, .028], [0, 1.33, -.115, .055, .02]], n(8, 5));
  S.set({ m: K.BUN }).ball(0, 1.615, -.115, .056, .05, .046, n(8, 5), n(5, 3)); if (q) { S.set({ slot: 0, c: 0xfff4d8 }).ball(.055, 1.635, -.085, .02, .02, .012, 5, 3); S.set({ c: 0xf0b428 }).ball(.062, 1.637, -.079, .008, .008, .008, 4, 3); }
  // --- headgear
  S.set({ slot: HAT, m: K.HELMET, cr: 60 }); shell(S, .034, a => a < 1 ? 1.655 : lerp(1.655, 1.53, Math.min(1, (a - 1) / .5)), 1.752, n(10, 6), n(4, 2)); S.set({ slot: 0, c: 0x20242a }).loft([[-1, 1.662, .1], [0, 1.668, .134], [1, 1.662, .1]].map(([x, y, z]) => [[x * .1, y, z], [x * .1, y - .012, z + .02], [x * .1, y - .02, z]]), { closed: true });
  if (q) S.set({ c: 0x16181b }).loft([-1, -.6, 0, .6, 1].map(t => [[t * .098, 1.56, -.01 + .03 * (1 - t * t)], [t * .09, 1.465, .02 + .015 * (1 - t * t)]]).filter((_, i) => i === 0 || i === 4).map(p => [p[0], p[1], [p[1][0] * .96, p[1][1], p[1][2] - .008]]), { closed: true });
  S.set({ slot: HAT, m: K.CAP }); shell(S, .032, () => 1.645, 1.75, n(8, 5), n(3, 2)); S.loft([[-1, 0], [-.5, .055], [.5, .055], [1, 0]].map(([x, z]) => [[x * .075, 1.66 - Math.abs(x) * .004, .07], [x * .08, 1.652 - Math.abs(x) * .01, .115 + z], [x * .078, 1.648, .07]]), { closed: true, open: false });
  S.set({ m: K.SUNHAT }).lathe(0, -.004, [[.235, 1.632], [.24, 1.638], [.1, 1.665], [.092, 1.74], [.055, 1.766], [.001, 1.77]], n(12, 7)); if (q) S.set({ slot: 0, c: 0x4a2f22 }).lathe(0, -.004, [[.101, 1.664], [.101, 1.69], [.095, 1.692]], 9);
  S.set({ slot: HAT, m: K.CAPING }).lathe(0, -.004, [[.09, 1.7], [.249, 1.619], [.252, 1.626], [.13, 1.71], [.001, 1.795]], n(12, 7));
  // udeng: folded head cloth, higher on the wearer's right, knot at the brow
  { const m = n(10, 6), R = [0, 1, 2, 3].map(i => { const o = []; for (let j = 0; j < m; j++) { const a = j / m * Math.PI * 2, y = [1.632, 1.672, 1.712 + .035 * Math.max(0, -Math.sin(a + .5)) + .012 * Math.cos(a), 1.69][i], [rx, rz, oz] = headAt(Math.min(1.66, y)), g = [.026, .034, .026, -.01][i]; o.push([Math.sin(a) * (rx + g), y, oz + Math.cos(a) * (rz + g)]); } return o; }); S.set({ slot: HAT, m: K.UDENG, cr: 45 }).loft(R, { open: false }); S.tube([[0, 1.662, .116, .02, .014], [.004, 1.712, .112, .02, .008], [.016, 1.752, .1, .004, .004]], 5); if (q) S.tube([[-.004, 1.662, .119, .016, .012], [-.02, 1.706, .118, .015, .007], [-.034, 1.735, .11, .004, .004]], 5); }
  // --- arms
  if (!q) for (const s of [1, -1]) { // far version: one simple tube per limb
    const P = L => L.map(([x, y, z, a, b]) => [s * x, y, z, a, b]); S.set({ t: s > 0 ? 3 : 4, w: (x, y) => [smooth(1.45, 1.34, y), smooth(1.16, 1.07, y)], m: 0, cr: 80 }).tube(P([[.165, 1.41, 0, .04, .045], [.204, 1.2, 0, .048, .05], [.207, 1.1, 0, .037, .038], [.213, .87, .004, .025, .03], [.208, .76, .015, .014, .024]]), 4, { round: [0, 0], pick: k => ({ slot: [TOP, ARM, ARM, SKIN][k] ?? SKIN }) });
    S.set({ t: s > 0 ? 5 : 6, w: (x, y) => [smooth(1, .84, y), smooth(.55, .42, y)] }).tube(P([[.09, .88, 0, .085, .1], [.096, .52, .004, .07, .075], [.096, .3, -.006, .05, .055], [.096, .07, 0, .04, .046]]), 4, { round: [0, 0], pick: k => ({ slot: k < 1 ? BOT : LEG }) }); S.set({ slot: SHOE, w: [1, 1] }).loft([[.095, .1, -.05, .035, .04], [.097, .0, .12, .04, .03]].map(([x, y, z, a, b]) => [[s * x - a, .012, z - (y ? .04 : -.02)], [s * x + a, .012, z - (y ? .04 : -.02)], [s * x + a * .8, y ? .1 : .05, z - (y ? .02 : 0)], [s * x - a * .8, y ? .1 : .05, z - (y ? .02 : 0)]]), { caps: [true, true] });
  } else {
  for (const s of [1, -1]) {
    const w = (x, y) => [smooth(1.45, 1.34, y), smooth(1.16, 1.07, y)], P = L => L.map(([x, y, z, a, b]) => [s * x, y, z, a, b]);
    S.set({ t: s > 0 ? 3 : 4, w, m: 0, slot: ARM, cr: 70 }).tube(P(q ? [[.193, 1.26, 0, .043, .045], [.202, 1.16, 0, .038, .04], [.206, 1.11, 0, .037, .037], [.209, 1.04, .002, .036, .036], [.212, .94, .003, .029, .03], [.213, .865, .004, .023, .027]] : [[.193, 1.26, 0, .043, .045], [.206, 1.11, 0, .037, .037], [.213, .865, .004, .024, .028]]), n(8, 5), { round: [0, 0] });
    S.set({ slot: TOP }).tube(P([[.135, 1.402, -.002, .04, .05], [.172, 1.383, 0, .05, .057], [.192, 1.31, 0, .05, .056], [.203, 1.2, 0, .051, .054]]), n(8, 5), { round: [.6, 0] });
    S.set({ slot: SKIN }).tube(P([[.213, .87, .004, .021, .026], [.212, .82, .01, .02, .036], [.208, .765, .018, .013, .026]]), n(6, 4)); if (q) S.tube(P([[.205, .835, .03, .01], [.196, .79, .048, .008]]), 5);
  }
  // --- legs, trousers, shoes
  for (const s of [1, -1]) {
    const w = (x, y) => [smooth(1, .84, y), smooth(.55, .42, y)], P = L => L.map(([x, y, z, a, b]) => [s * x, y, z, a, b]);
    S.set({ t: s > 0 ? 5 : 6, w, m: -K.SARONG, slot: LEG, cr: 70 }).tube(P(q ? [[.09, .86, 0, .074, .088], [.092, .68, .004, .064, .074], [.094, .53, .006, .05, .056], [.095, .47, .006, .048, .052], [.095, .37, -.01, .049, .055], [.095, .22, -.008, .036, .041], [.095, .09, -.004, .03, .035]] : [[.09, .86, 0, .074, .088], [.094, .5, .006, .05, .055], [.095, .37, -.008, .048, .053], [.095, .09, -.004, .032, .037]]), n(8, 5), { round: [0, 0] });
    S.set({ slot: BOT, m: K.LONGLEG }).tube(P([[.088, .88, -.002, .086, .104], [.093, .68, .002, .074, .086], [.095, .48, .006, .063, .068], [.096, .28, -.004, .056, .06], [.096, .085, 0, .055, .062]]), n(8, 5), { round: [0, 0] });
    S.set({ m: K.SHORTS }).tube(P([[.086, .89, -.002, .086, .106], [.094, .72, .002, .086, .1], [.1, .55, .006, .084, .095]]), n(8, 5), { round: [0, 0] });
    S.set({ slot: SHOE, m: 0, w: [1, 1] }).tube(P([[.095, .045, -.055, .034, .036], [.095, .05, -.01, .038, .04], [.099, .038, .07, .043, .028], [.1, .026, .135, .032, .016]]), n(7, 5));
  }
  }
  // --- wrapped cloths follow both legs
  const wrap = (y0, y1, R, m, slot, rows) => { const P = []; for (let i = 0; i <= rows; i++) { const t = i / rows, y = lerp(y0, y1, t), k = y > .9 ? 0 : (.9 - y) / .9; P.push([0, y, .002, lerp(R[0], R[1], Math.min(1, t * 2.4)) * (1 + R[2] * k), lerp(R[0] * .76, R[1] * .8, Math.min(1, t * 2.4)) * (1 + R[2] * k)]); } S.set({ t: 7, m, slot, w: (x, y) => [smooth(.99, .8, y), smooth(.56, .4, y)], cr: 60 }).tube(P, sg, { round: [0, 0] }); };
  wrap(1.035, .075, [.152, .18, -.12], K.SARONG, BOT, n(7, 4)); wrap(1.05, .56, [.16, .196, .05], K.SAPUT, ACC, n(4, 2)); wrap(1.03, .46, [.152, .185, .32], K.SKIRT, BOT, n(4, 2));
  // --- carried things
  S.set({ t: 1, w: (x, y) => [smooth(.92, 1.12, y), 0], slot: ACC, m: K.SASH, cr: 40 }).tube([[0, .985, -.001, .163, .124], [0, 1.045, 0, .16, .122]], sg, { round: [0, 0] }); if (q) S.tube([[.09, 1.01, .125, .018, .008], [.1, .82, .15, .028, .006]], 5);
  S.set({ w: [1, 1], m: K.BACKPACK }).box(0, 1.215, -.195, .29, .42, .17, n(.045, 0)); if (q) { S.set({ k: .75 }).box(0, 1.14, -.295, .22, .18, .05); S.set({ k: .6 }); for (const s of [-1, 1]) S.tube([[s * .1, 1.42, -.09, .022, .008], [s * .115, 1.4, .07, .022, .008], [s * .13, 1.25, .118, .02, .007], [s * .15, 1.08, .06, .02, .007]], 4, { round: [0, 0] }); S.set({ k: 1 }); }
  S.set({ m: K.BAG }).box(.2, .95, -.02, .1, .2, .26, n(.03, 0)); if (q) S.set({ k: .7 }).tube([[.17, 1.02, .02, .016, .006], [.03, 1.25, .125, .016, .006], [-.12, 1.41, .04, .016, .006], [-.06, 1.3, -.12, .016, .006], [.15, 1.03, -.08, .016, .006]], 4, { round: [0, 0] }); S.set({ k: 1 });
  S.set({ t: 4, w: [1, 1], slot: 0, m: K.PHONE, c: 0x15171b }).at(-.19, .77, .035, 1.95, 0, 0).box(0, 0, 0, .078, .16, .011).at();
  bigHead(S); return S.geometry();
}
/** Heads a touch larger than life, so faces and hats read from a bike. */
const bigHead = S => { for (const f of S.F) if (f.s.t === 2) f.p = f.p.map(([x, y, z]) => [x * 1.1, 1.475 + (y - 1.475) * 1.1, z * 1.1]); };
/** Things carried in ceremonies and to the temple: a separate model that moves with the same bones as the body. */
export function gearGeometry(q) {
  const S = new Sculpt(q), n = (a, b) => S.n(a, b); gebogan(S);
  S.set({ t: 3, w: [1, 1], m: K.TRAY, slot: 0, c: 0x9c8350, cr: 40 }).can(.15, .74, .06, .17, .03, n(12, 7), 'z', .19); if (q) for (const [x, y, c] of [[.08, .79, 0xd84f7a], [.2, .82, 0xf2efe2], [.22, .69, 0xeaa83a], [.1, .68, 0x7fae3a], [.15, .75, 0xe7d25a]]) { S.set({ c: 0xb9c06a }).box(x, y, .09, .085, .085, .02); S.set({ c }).ball(x, y, .11, .026, .026, .018, 5, 3); }
  // ceremonial umbrella, held upright in front of the right shoulder
  S.set({ t: 0, m: K.TEDUNG, c: 0x6b4426, w: [0, 0] }).rod([-.15, .78, .36], [-.15, 3.05, .36], .016, n(6, 4)); const tr = n(14, 9); S.set({ slot: ACC, cr: 30 }).lathe(-.15, .36, [[.58, 2.6], [.6, 2.76], [.32, 2.9], [.03, 2.98]], tr); S.set({ slot: 0, c: 0xd8a530 }).lathe(-.15, .36, [[.605, 2.75], [.612, 2.78], [.59, 2.79]], tr); S.lathe(-.15, .36, [[.588, 2.58], [.59, 2.615], [.58, 2.62]], tr); S.lathe(-.15, .36, [[.03, 2.97], [.035, 3.04], [0, 3.16]], 6);
  // kendang: two-headed drum slung in front
  S.set({ t: 1, w: [1, 1], m: K.DRUM, cr: 40, c: 0x6b2f22, slot: 0 }).tube([[-.32, 1.03, .27, .12], [-.1, 1.03, .27, .15], [.12, 1.03, .27, .158], [.34, 1.03, .27, .14]], n(10, 6), { round: [0, 0] }); S.set({ c: 0xc9982f }).can(-.27, 1.03, .27, .133, .03, n(10, 6), 'x'); S.can(.28, 1.03, .27, .15, .03, n(10, 6), 'x'); S.set({ slot: 0, c: 0xe6d9bd }).can(-.325, 1.03, .27, .118, .012, n(10, 6), 'x'); S.can(.345, 1.03, .27, .138, .012, n(10, 6), 'x'); if (q) { S.set({ c: 0x2b201a }).tube([[-.22, 1.17, .22, .015, .006], [-.12, 1.42, .03, .02, .006], [.05, 1.4, -.1, .02, .006], [.24, 1.17, .2, .015, .006]], 4, { round: [0, 0] }); }
  // ceng-ceng: bronze cymbals, one in each hand; reyong: small bossed gong and mallet
  for (const s of [1, -1]) { S.set({ t: s > 0 ? 3 : 4, m: K.CYMBAL, c: 0xb08a3a, cr: 35 }).loft([.045, .035, .125].map((r, i) => { const o = [], m = n(12, 7); for (let j = 0; j < m; j++) { const a = j / m * Math.PI * 2; o.push([s * (.212 - [.055, .03, .05][i]), .77 + Math.sin(a) * r, .02 + Math.cos(a) * r]); } return o; }), { caps: [true, true] }); if (q) S.set({ c: 0xc23b2e }).ball(s * .21, .77, .02, .02, .03, .03, 5, 3); }
  S.set({ t: 3, m: K.REYONG, c: 0xa47e34, cr: 35 }).at(.16, .76, .1, Math.PI / 2, 0, 0).lathe(0, 0, [[.02, .1], [.035, .1], [.045, .07], [.1, .06], [.115, .03], [.1, -.05]].reverse(), n(12, 7)).at(); S.set({ t: 4, c: 0x7a4b28 }).rod([-.21, .77, .02], [-.21, .74, .26], .01, 4); S.set({ c: 0xc23b2e }).ball(-.21, .74, .26, .022, .022, .04, 5, 3);
  bigHead(S); return S.geometry();
}
export const GEAR = 0b1111111 << 11;
/** Gebogan: a tower of fruit, cakes and flowers on a silver or wooden bowl, carried on the head. */
export function gebogan(S, y = 1.735, own) {
  const q = S.q, n = (a, b) => S.n(a, b); S.set(own || { t: 2, w: [1, 1], m: K.GEBOGAN }); S.set({ slot: 0, cr: 40, k: 1, c: 0xf0ead8 }).lathe(0, 0, [[.05, y], [.1, y + .012], [.1, y + .03]], n(10, 6)); S.set({ c: 0xb9a26a }).lathe(0, 0, [[.06, y + .02], [.075, y + .06], [.17, y + .1], [.175, y + .13], [.1, y + .13]], n(12, 7));
  const T = [[.145, .175, [0xc22f2a, 0xd8892c]], [.135, .25, [0xd8892c, 0x8fae3a]], [.125, .325, [0xe8d9a0, 0xc22f2a]], [.112, .395, [0xd66a8e, 0xf0e6c8]], [.098, .46, [0x8fae3a, 0xe0b23a]], [.08, .52, [0xf0e6c8, 0xd84f7a]]];
  if (q) { S.set({ c: 0x7f8a45 }).lathe(0, 0, [[.12, y + .12], [.07, y + .5]], 7); for (const [r, h, c] of T) { const m = 8; for (let j = 0; j < m; j++) { const a = (j + h * 7) / m * Math.PI * 2; S.set({ c: c[j % 2], cr: 100 }).ball(Math.sin(a) * r, y + h, Math.cos(a) * r, .05 * (.75 + r * 2), .045, .05 * (.75 + r * 2), 4, 2); } } }
  else S.loft(T.map(([r, h]) => { const o = []; for (let j = 0; j < 7; j++) { const a = j / 7 * Math.PI * 2; o.push([Math.sin(a) * r * 1.25, y + h, Math.cos(a) * r * 1.25]); } return o; }), { pick: (i, j) => ({ c: T[i][2][(i + j) % 2] }), caps: [false, true] });
  // crown of young coconut leaf and flowers
  for (let j = 0; j < n(9, 5); j++) { const a = j / n(9, 5) * Math.PI * 2, c = Math.sin(a), s = Math.cos(a); S.set({ c: j % 2 ? 0xe9e2a0 : 0xd7dc8c, cr: 20 }); const p = [[c * .05 - s * .022, y + .54, s * .05 + c * .022], [c * .05 + s * .022, y + .54, s * .05 - c * .022], [c * .15, y + .68, s * .15]]; S.tri(p[0], p[1], p[2]); S.tri(p[1], p[0], p[2]); }
  S.set({ c: 0xf4f0e4 }).ball(0, y + .585, 0, .055, .05, .055, n(7, 5), 3); S.set({ c: 0xe2567d }).ball(0, y + .635, 0, .03, .03, .03, 5, 3);
}
export const personMat = () => lifeMaterial('rig', { fem: K.FEMALE, eb: .7, piv: [[0, .96, 0], [0, 1.475, -.004], [.183, 1.39, 0], [.206, 1.115, 0], [.09, .9, 0], [.095, .48, .004]] });
// ---------------------------------------------------------------- poses (angles in degrees, see rig.js)
const R0 = [0, 1, 2];
export const POSE = addPoses({
  walk: { lean: 3, aL: [2, 5, 12], lL: R0, sw: [25, 22, .035, 5] }, slow: { aL: [2, 5, 12], lL: R0, sw: [16, 10, .015, 4] }, run: { lean: 10, aL: [5, 8, 85], lL: [6, 1, 14], sw: [40, 38, .08, 8] },
  stand: { aL: [2, 6, 10], aR: [4, 5, 8], lL: [2, 3, 4], lR: [-2, 3, 0], g: [2, 2, 0, 14] }, talk: { aL: [10, 6, 40], aR: [22, 10, 78], lL: [-2, 4, 0], lR: [4, 4, 7], g: [8, 24, 5, 16] }, hips: { aL: [-12, 38, 82], aR: [3, 6, 12], lL: [2, 5, 4], lR: [-2, 5, 0], g: [0, 3, 0, 18] }, fold: { aL: [28, -14, 92], aR: [24, -12, 96], lL: [2, 3, 4], lR: [-2, 3, 0], g: [1, 1, 0, 18] },
  phone: { nod: 26, aL: [4, 5, 10], aR: [36, -6, 84], g: [0, 2, 0, 4] }, photo: { nod: 2, aL: [58, -20, 62], aR: [60, -12, 58], g: [1, 1, 0, 3] },
  sit: { y: -.42, lean: 4, aL: [32, 2, 48], aR: [30, 3, 50], lL: [86, 4, 84], lR: [84, 6, 92], g: [3, 6, 2, 18] }, sitlow: { y: -.6, lean: 14, aL: [52, 2, 32], aR: [48, 4, 40], lL: [104, 7, 118], lR: [100, 9, 112], g: [3, 8, 2, 18] }, sittalk: { y: -.42, lean: -4, aL: [24, 5, 50], aR: [44, 6, 72], lL: [85, 5, 86], lR: [70, 4, 60], g: [4, 26, 4, 20] },
  squat: { lean: 26, nod: 22, aL: [62, 0, 20], aR: [74, -4, 12], lL: [118, 6, 142], lR: [100, 5, 128], g: [2, 10, 4, 4] }, bend: { lean: 74, nod: 0, aL: [62, 3, 14], aR: [78, 0, 12], lL: [14, 7, 22], lR: [2, 7, 20], g: [8, 18, 5, 4] },
  ride: { y: -.1, lean: 7, nod: -4, aL: [55, 9, 16], aR: [55, 9, 16], lL: [72, 5, 74], lR: [72, 5, 74] }, pillion: { y: -.07, lean: 3, aL: [38, 4, 42], aR: [36, 4, 45], lL: [66, 15, 88], lR: [66, 15, 88], g: [2, 2, 0, 8] }, side: { y: -.07, lean: 2, aL: [42, 2, 62], aR: [40, 4, 58], lL: [76, -4, 74], lR: [80, 2, 78], g: [2, 2, 0, 10] },
  carry: { aL: [4, 5, 10], aR: [158, 16, 42], lL: R0, sw: [15, 5, .012, 2] }, carry2: { aL: [3, 6, 10], lL: R0, sw: [15, 9, .012, 2] }, tray: { aL: [16, 4, 82], aR: [4, 5, 14], lL: R0, sw: [15, 5, .012, 3] }, trayb: { aL: [16, 4, 82], aR: [48, -2, 52], lL: R0, g: [0, 12, 2, 5] },
  tedung: { lean: -2, aL: [44, -28, 62], aR: [52, -6, 44], lL: R0, sw: [15, 2, .012, 1] }, drum: { lean: -3, aL: [26, 16, 62], aR: [26, 16, 62], lL: R0, sw: [14, 0, .012, 2], g: [22, 26, 0, 6] }, cymbal: { aL: [28, -2, 66], aR: [28, -2, 66], lL: R0, sw: [14, 0, .012, 2], g: [0, 0, 14, 5] }, reyong: { nod: 10, aL: [22, -8, 74], aR: [30, -2, 70], lL: R0, sw: [14, 0, .012, 2], g: [0, 22, 0, 4] }, pole: { aL: [8, 6, 16], aR: [150, 6, 100], lL: R0, sw: [15, 6, .012, 2] },
  signal: { aL: [6, 5, 12], aR: [82, 22, 12], lL: [2, 5, 4], lR: [-2, 5, 0], g: [2, 22, 8, 26] }, wave: { aL: [4, 5, 10], aR: [130, 24, 40], lL: [2, 4, 4], lR: [-2, 4, 0], g: [0, 26, 10, 6] },
}, [.9, .42, .48]);
// ---------------------------------------------------------------- wardrobe
const pick = (r, a) => a[(r() * a.length) | 0], shade = (c, k) => { const f = v => Math.max(0, Math.min(255, Math.round(v * k))); return f(c >> 16) << 16 | f(c >> 8 & 255) << 8 | f(c & 255); };
const LOCAL = [0x8a5a3c, 0x96643f, 0xa06d48, 0x7d5036, 0xa9764f], VISIT = [0xeec3a2, 0xe6b48e, 0xf2cdb0, 0xd29a72, 0xc98e66, 0x6b4630, 0x8d5f41, 0xe9b89a], DARK = [0x17120f, 0x1d1613, 0x231a15], VHAIR = [0x17120f, 0x3a261a, 0x5b3d25, 0x8a6236, 0xc09a5a, 0x6e6660, 0x2a1c14];
const TEES = [0xe8e4da, 0x2b2d33, 0x3f5b78, 0x9c3b33, 0x5f7a4a, 0xc98a3a, 0x7a8790, 0xd9c7a2, 0x4c3f57, 0xb8c9c4, 0xcf6f58, 0x24433f], TROUS = [0x2c3442, 0x1f2126, 0x4a4338, 0x6b6250, 0x34455a, 0x8a7f68], BATIK = [0x6b4326, 0x7a2f2a, 0x3b3a52, 0x8a5a2a, 0x5a2430, 0x2f4a40, 0x9a7336], KEBAYA = [0xf4efe2, 0xf0d56a, 0xf4efe2, 0xe9a8b8, 0xf2e3a8, 0xbfd8c0, 0xe8803a, 0xd8c4e2, 0xf4efe2], STRAW = [0xd9bd86, 0xcbb079, 0xe6d3a4], HELM = [0x1c1e22, 0xb0302a, 0xe8e6e0, 0x24303f, 0x7a7f86, 0x2f5d4a, 0xd8a13a, 0xc7577a];
const pats = (t = 0, b = 0, a = 0, h = 0) => t + b * 8 + a * 64 + h * 512, L = (o) => ({ bits: 0, skin: 0, top: 0, bot: 0, acc: 0, hair: 0, pat: 0, hat: 0, shoe: 0x2a2522, s: 1, ...o });
/** One person's clothes. kind: visitorM, visitorF, localM, localF, templeF, templeM, pecalang, pupil, farmer, seller, shop. */
export function dress(kind, r) {
  const f = kind.endsWith('F'), base = { skin: pick(r, LOCAL), hair: pick(r, DARK), s: (f ? .91 : .97) + r() * .06 };
  switch (kind) {
    case 'visitorM': case 'visitorF': { const long = r() < .25, sk = f && r() < .5, hat = r(), top = pick(r, TEES), bk = r() < .4; return L({ skin: pick(r, VISIT), hair: pick(r, VHAIR), s: (f ? .96 : 1.02) + r() * .08, top, bot: sk ? pick(r, [...BATIK, 0xe9e2d0, 0x33424f, 0xc9695a]) : pick(r, TROUS), acc: pick(r, [0x2b2f36, 0x5a4632, 0x7a2f2a, 0x3b5648, 0x8a7a5a]), hat: hat < .3 ? pick(r, STRAW) : pick(r, [0x23262c, 0xd9d3c4, 0x8a3b33]), shoe: r() < .5 ? 0x6b4a34 : pick(r, [0xe6e2da, 0x2a2522]), pat: pats(pick(r, [0, 0, 0, 3, f ? 4 : 0, r() < .3 ? 4 : 0]), sk ? pick(r, [0, 4, 2]) : 0), bits: bits(...(f ? ['FEMALE'] : []), ...(sk ? ['SKIRT'] : long ? ['LONGLEG'] : ['SHORTS']), ...(hat < .24 ? ['SUNHAT'] : hat < .4 ? ['CAP'] : []), ...(f ? [r() < .7 ? 'LONGHAIR' : 'BUN'] : []), bk ? 'BACKPACK' : r() < .3 && 'BAG') }); }
    case 'localM': return L({ ...base, top: pick(r, TEES), bot: pick(r, TROUS), hat: pick(r, [0x23262c, 0x8a3b33, 0x3f5b78]), shoe: r() < .6 ? base.skin : 0x2a2522, pat: pats(r() < .2 ? 3 : r() < .2 ? 2 : 0), bits: bits(r() < .3 ? 'SHORTS' : 'LONGLEG', ...(r() < .2 ? ['CAP'] : []), ...(r() < .15 ? ['LONGSLEEVE'] : [])) });
    case 'localF': { const s = r() < .35; return L({ ...base, top: pick(r, [...TEES, 0xd86f86, 0xe0a850, 0x7fa8a0]), bot: s ? pick(r, BATIK) : pick(r, TROUS), acc: pick(r, [0x7a2f2a, 0x2b2f36, 0xb88a4a]), shoe: base.skin, pat: pats(r() < .3 ? 4 : 0, s ? 2 : 0), bits: bits('FEMALE', s ? 'SARONG' : 'LONGLEG', r() < .55 ? 'BUN' : 'LONGHAIR', ...(r() < .3 ? ['LONGSLEEVE'] : []), ...(r() < .4 ? ['BAG'] : [])) }); }
    case 'templeF': { const top = pick(r, KEBAYA); return L({ ...base, top, bot: pick(r, [...BATIK, 0xc9982f, 0x6a1f3a]), acc: pick(r, [0xe8c840, 0xd0342c, 0xe8803a, 0x7a3f8a, 0xf0d56a, 0x3f8a5a]), shoe: base.skin, pat: pats(5, r() < .4 ? 6 : 2), bits: bits('FEMALE', 'SARONG', 'BUN', 'SASH', 'LONGSLEEVE') }); }
    case 'templeM': { const w = r() < .7; return L({ ...base, top: 0xf4f1e8, bot: pick(r, [...BATIK, 0xf0ece0]), acc: w ? pick(r, [0xf2eee2, 0xf0d56a, 0xe8c840]) : 0x777777, hat: w ? 0xf4f1e8 : pick(r, [0x7a2f2a, 0xf0d56a, 0x3b2a20]), shoe: base.skin, pat: pats(0, 2, w ? pick(r, [0, 6, 0]) : 1, w ? 0 : 2), bits: bits('SARONG', 'SAPUT', 'UDENG', ...(r() < .5 ? ['LONGSLEEVE'] : [])) }); }
    case 'pecalang': return L({ ...base, s: 1 + r() * .05, top: 0x18181b, bot: 0x2a2320, acc: 0x777777, hat: pick(r, [0x777777, 0x8a1f1c, 0x18181b]), pat: pats(0, 2, 1, r() < .5 ? 1 : 0), bits: bits('SARONG', 'SAPUT', 'UDENG') });
    case 'pupil': { const g = r() < .5, red = r() < .7; return L({ ...base, s: red ? .72 + r() * .1 : .84 + r() * .08, top: 0xf2f0ea, bot: red ? 0xa82226 : 0x24335a, acc: pick(r, [0x2b5a9a, 0xc23b5a, 0x2a2d33, 0x3f8a5a]), hat: red ? 0xa82226 : 0x24335a, shoe: 0x17171a, pat: 0, bits: bits(g ? 'SKIRT' : 'SHORTS', 'BACKPACK', ...(g ? ['FEMALE', r() < .6 ? 'LONGHAIR' : 'BUN'] : r() < .4 ? ['CAP'] : [])) }); }
    case 'farmer': return L({ ...base, top: pick(r, [0x5a6a5a, 0x7a6a52, 0x4a5568, 0x8a4a3a]), bot: pick(r, TROUS), hat: pick(r, STRAW), shoe: base.skin, bits: bits('CAPING', 'LONGLEG', 'LONGSLEEVE') });
    case 'shop': { const F = r() < .55; return L({ ...base, top: F ? pick(r, [0xe9a8b8, 0x7fa8a0, 0xf2e3a8, 0x9c3b33]) : pick(r, TEES), bot: pick(r, BATIK), acc: pick(r, [0xe8c840, 0xd0342c, 0x7a3f8a]), hat: pick(r, BATIK), shoe: base.skin, pat: pats(F ? 5 : 0, 2, 0, 2), bits: F ? bits('FEMALE', 'SARONG', 'BUN', 'SASH') : bits('SARONG', r() < .5 ? 'UDENG' : 'SASH') }); }
  }
}
export const helmet = (o, r) => ({ ...o, hat: pick(r, HELM), pat: o.pat % 512, bits: (o.bits | 0) & ~bits('CAP', 'SUNHAT', 'UDENG', 'BUN', 'CAPING') | bits('HELMET') });
export { pick, shade, LOCAL };
