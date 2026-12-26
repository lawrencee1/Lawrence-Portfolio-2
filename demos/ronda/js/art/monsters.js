// Ronda: the night watch, drawn as cut paper.
//
// How a creature is built
//   Every shape is a list of points run through cut(), which draws a slightly uneven knife curve.
//   A third value of 1 on a point makes it a sharp corner. All coordinates are in the 200 x 200 viewBox.
//   g('name@x,y', ...) is a joint: a group that turns around x,y.
//   Poses set `transform` on joints (with a transition, so any pose can interrupt any other).
//   Loops animate `translate`, `rotate` and `scale`, which stack on top of the pose.
//   Class names that show and hide parts: bo only in the big fright, nb never in it, hu only when hurt, nh only when whole,
//   gl the glare, lid when tired, shut when asleep.
//   `down` and `still` are pictures of their own, drawn when they are needed. Still things use exact shapes:
//   level, straight and symmetrical, because nothing alive is.

const C = {
  ink: '#141a4f', night2: '#1b2880', night: '#2436a8', far: '#4c63cf', haze: '#9fb2f0', moon: '#fbf1cf',
  slip: '#ffd3cf', rose: '#ff9fa6', lamp: '#ffc21a', roof: '#e8472b', roof2: '#b32f2a', leaf: '#127a55', leaf2: '#0c5a4a',
};

// ---------- knife work ----------
const n1 = (v) => Math.round(v * 10) / 10;

/** Closed curve through points. [x, y, 1] is a sharp corner. */
function cut(pts, k = 0.34) {
  const n = pts.length;
  const dir = (i) => {
    if (pts[i][2]) return null;
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    return [dx / l, dy / l];
  };
  let d = `M${n1(pts[0][0])} ${n1(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n], tp = dir(i), tq = dir((i + 1) % n);
    const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) * k;
    const a = tp ? [p[0] + tp[0] * l, p[1] + tp[1] * l] : [p[0] + dx * k, p[1] + dy * k];
    const b = tq ? [q[0] - tq[0] * l, q[1] - tq[1] * l] : [q[0] - dx * k, q[1] - dy * k];
    d += `C${n1(a[0])} ${n1(a[1])} ${n1(b[0])} ${n1(b[1])} ${n1(q[0])} ${n1(q[1])}`;
  }
  return d + 'Z';
}

/** Move, turn and size a list of points drawn around 0,0. */
function at(pts, x, y, deg = 0, sx = 1, sy = Math.abs(sx)) {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return pts.map(([px, py, k]) => [x + px * sx * c - py * sy * s, y + px * sx * s + py * sy * c, k]);
}

/** A tapering strip along a line of points; w is the half width at each point. */
function limb(line, w, flat) {
  const L = [], R = [], n = line.length;
  line.forEach((p, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const h = Array.isArray(w) ? w[Math.min(i, w.length - 1)] : w, end = flat && (i === 0 || i === n - 1) ? 1 : 0;
    L.push([p[0] + (dy / l) * h, p[1] - (dx / l) * h, end]);
    R.unshift([p[0] - (dy / l) * h, p[1] + (dx / l) * h, end]);
  });
  return [...L, ...R];
}

const WOBBLE = [1, 0.985, 1.02, 0.985, 1.005, 0.975, 1.01, 0.995];
/** An oval that is not quite an oval. */
const egg = (x, y, rx, ry = rx, deg = 0) =>
  at(WOBBLE.map((w, i) => [Math.cos((i * Math.PI) / 4) * rx * w, Math.sin((i * Math.PI) / 4) * ry * w]), x, y, deg);
/** The upper lid of that oval, hanging down to `drop` (0 is the middle). */
const lidOf = (x, y, rx, ry = rx, drop = 0.1, tilt = 0) =>
  [[x - rx - 0.9, y + (drop - tilt) * ry, 1], ...[5, 6, 7].map((i) => [x + Math.cos((i * Math.PI) / 4) * (rx * WOBBLE[i] + 1), y + Math.sin((i * Math.PI) / 4) * (ry * WOBBLE[i] + 1)]), [x + rx + 0.9, y + (drop + tilt) * ry, 1]];
/** A thin pointed sliver, for folds and creases. */
const sliver = (x1, y1, x2, y2, w, bend = 0) => {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l, ny = dx / l;
  return [[x1, y1, 1], [mx + nx * (bend + w), my + ny * (bend + w)], [x2, y2, 1], [mx + nx * (bend - w), my + ny * (bend - w)]];
};

/** The shared sign that somebody is hurt: a plain strip of cloth, knotted, with two loose ends pointing along `deg`. */
const TAIL = [[-2, -3.6], [11, -5], [26, -8, 1], [24.6, 1.6, 1], [12, 3], [-1, 3.8]];
const tails = (x, y, deg, s = 1) => [at(TAIL, x, y, deg, s), at(TAIL, x, y, deg + 40, s * 0.82), egg(x, y, 5 * s, 5.4 * s)];
/** What a glare cuts off the top of an oval. side -1 is the left eye, 1 the right. */
const cutOff = (x, y, rx, ry, side, low = 8, high = 46) => {
  const a = side < 0 ? [180 + high, 247, 292, 360 - low] : [180 + low, 248, 293, 360 - high];
  return a.map((d, i) => [x + Math.cos((d * Math.PI) / 180) * (rx + 1.2), y + Math.sin((d * Math.PI) / 180) * (ry + 1.2), i % 3 ? 0 : 1]);
};
// Exact shapes, kept for things that have gone still. Nothing alive is this straight.
const disc = (x, y, r, ry = r) => `M${n1(x - r)} ${n1(y)}a${r} ${ry} 0 1 1 ${2 * r} 0a${r} ${ry} 0 1 1 ${-2 * r} 0Z`;
const box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`;
const poly = (...pts) => `M${pts.map((q) => q.join(' ')).join('L')}Z`;
const mirror = (left) => [...left, ...left.slice().reverse().map(([x, y, k]) => [200 - x, y, k])];

// ---------- markup ----------
const p = (cls, fill, ...shapes) =>
  `<path${cls ? ` class="${cls}"` : ''} fill="${fill}" d="${shapes.map((s) => (typeof s === 'string' ? s : cut(s))).join('')}"/>`;
const holes = (cls, fill, ...shapes) => p(cls, fill, ...shapes).replace('<path', '<path fill-rule="evenodd"');
const line = (cls, colour, w, d) => `<path${cls ? ` class="${cls}"` : ''} fill="none" stroke="${colour}" stroke-width="${w}" stroke-linejoin="round" d="${d}"/>`;
function g(name, ...kids) {
  const [cls, o] = name.split('@');
  if (!o) return `<g class="${cls}">${kids.join('')}</g>`;
  const [x, y] = o.split(',');
  return `<g class="j ${cls}" style="transform-origin:${x}px ${y}px">${kids.join('')}</g>`;
}
/** A joint that is a single shape. */
function pj(name, fill, ...shapes) {
  const [cls, o] = name.split('@'), [x, y] = o.split(',');
  return p(`j ${cls}`, fill, ...shapes).replace('<path', `<path fill-rule="evenodd" style="transform-origin:${x}px ${y}px"`);
}
/** The knot and loose ends of that strip, as a joint, so they flap. */
const tag = (x, y, deg, s) => pj(`tag hu@${x},${y}`, C.moon, ...tails(x, y, deg, s)).replace(' fill-rule="evenodd"', '');
/** An eye: white of the eye plus a pupil that follows lookAt. */
const eye = (cls, x, y, rx, ry, pr, more = '') => g(`eye ${cls}@${x},${y}`, p('', C.moon, egg(x, y, rx, ry)), p('p', C.ink, egg(x + rx * 0.2, y + ry * 0.06, pr, pr * 1.12)), more);
/** Drawn once and placed: a group with a fixed transform. */
const put = (transform, ...kids) => `<g transform="${transform}">${kids.join('')}</g>`;
/** Closed eyes: soft downward arcs. */
const lash = (x, y, w, h = w * 0.45, t = 2.6) => [[x - w, y - 1, 1], [x, y + h + t * 0.5], [x + w, y - 1, 1], [x + w - 1, y - t, 1], [x, y + h - t], [x - w + 1, y - t, 1]];
const lashAt = (x, y, w, deg) => at(lash(0, 0, w), x, y, deg);

// ---------- the eight ----------
const CAST = {};

// Gorden, a curtain. Glides; the feet do all the work. Boo: throws itself open, and the dark is behind it.
{
  const FOOT = [
    [-3.4, -56, 1], [3.4, -56, 1], [3.8, -11], [8, -7.4], [11, -10], [14.6, -8.6], [14.4, -5], [15.6, -2.6], [13.4, 0], [6, 0], [0, -1], [-6, 0], [-8, -4], [-4.4, -11]];
  const foot = (x, y, s, fill, i) => pj(`ft f${i}@${x},${y - 14}`, fill, at(FOOT, x, y, 0, s));
  CAST.gorden = {
    face: { idle: [114, 92, 92], sit: [117, 116, 92], tired: [123, 110, 92], asleep: [124, 130, 92], boo: [100, 96, 150], down: [112, 158, 74], still: [100, 84, 92] },
    art: () =>
      g('feet@100,192', foot(53, 192, 1, C.rose, 0), foot(69, 191.6, 0.86, C.moon, 1), foot(84, 192, 1.06, C.rose, 2), foot(101, 191.8, 0.82, C.moon, 3),
        foot(115, 192, 1, C.rose, 4), foot(131, 191.8, 0.9, C.moon, 5), foot(145, 192, 1.06, C.rose, 6)) +
      g('body@100,176',
        g('dark@100,40', p('hu', C.ink, [[56, 38, 1], [146, 34, 1], [152, 90], [148, 128, 1], [130, 148], [126, 160, 1], [100, 160], [56, 160, 1], [50, 100]]), p('nh', C.ink, [[56, 38, 1], [146, 34, 1], [152, 100], [150, 164, 1], [138, 170], [126, 165], [113, 171], [100, 166], [87, 171], [74, 165], [62, 170], [52, 164, 1], [50, 100]])),
        g('face@112,90',
          pj('grin bo@104,134', C.moon, [[52, 118, 1], [66, 122, 1], [76, 130, 1], [85, 123, 1], [97, 134, 1], [107, 124, 1], [118, 133, 1], [127, 121, 1], [138, 127, 1], [146, 116, 1], [156, 112, 1], [148, 138], [126, 153], [98, 156], [70, 148], [56, 134]]),
          g('eyes@110,88', eye('open', 99, 90, 10.5, 12, 5), eye('open', 121, 87, 12, 13.5, 5.6),
            p('lid', C.roof2, lidOf(99, 90, 10.5, 12, 0.25), lidOf(121, 87, 12, 13.5, 0.3)), p('shut', C.moon, lash(99, 92, 9), lash(121, 90, 10)), p('gl', C.ink, cutOff(99, 90, 10.5, 12, -1), cutOff(121, 87, 12, 13.5, 1)))),
        g('pl nb@52,36',
          p('', C.roof, [[49, 36, 1], [76, 34], [104, 33, 1], [101, 50], [89, 72], [85, 94], [92, 122], [100, 146], [103, 171, 1], [93, 176], [82, 171], [70, 177], [59, 172], [48, 177], [37, 171, 1], [42, 138], [47, 92]]),
          p('', C.roof2, sliver(59, 38, 52, 166, 3, -2), sliver(72, 58, 70, 170, 3.6, -3), sliver(84, 36, 78, 84, 3, 2), sliver(88, 128, 92, 172, 2.6, 2))),
        g('pr nb@152,30',
          p('nh', C.roof, [[98, 33, 1], [126, 31], [155, 28, 1], [156, 62], [158, 112], [166, 169, 1], [154, 175], [143, 170], [131, 176], [121, 171], [110, 176], [97, 171, 1], [101, 150], [120, 124], [137, 100], [135, 74], [116, 52]]),
          p('hu', C.roof, [[98, 33, 1], [126, 31], [155, 28, 1], [156, 62], [158, 108], [162, 132, 1], [152, 137, 1], [154, 147, 1], [143, 149, 1], [144, 159, 1], [134, 161, 1], [133, 171, 1], [121, 171], [110, 176], [97, 171, 1], [101, 150], [120, 124], [137, 100], [135, 74], [116, 52]]),
          p('', C.roof2, sliver(145, 32, 151, 116, 3.2, -3), sliver(130, 33, 145, 80, 3, -3), sliver(130, 122, 126, 172, 3.2, -2), sliver(115, 140, 114, 172, 2.6, 2)),
          p('hu', C.roof2, [[162, 131, 1], [148, 115, 1], [138, 126], [130, 141, 1], [143, 150, 1], [154, 146, 1], [152, 136, 1]]),
          p('hu', C.moon, limb([[114, 143], [137, 130], [162, 114]], [6, 6.6, 6.4], 1)),
          tag(162, 115, 8, 1.05)),
        g('wl bo@100,34',
          p('', C.roof, [[32, 37, 1], [62, 35], [104, 32, 1], [84, 47], [58, 74], [40, 102], [27, 124, 1], [40, 140], [50, 158], [50, 173, 1], [38, 170], [29, 178], [18, 172], [4, 176, 1], [8, 150], [16, 124, 1], [22, 96], [30, 64]]),
          p('', C.roof2, sliver(44, 37, 24, 118, 3.4, 3), sliver(62, 36, 30, 112, 3.8, 5), sliver(82, 35, 42, 92, 3, 5), sliver(22, 128, 18, 170, 2.6, -2), sliver(28, 128, 40, 168, 2.4, 3)),
          p('', C.lamp, [[14, 118, 1], [31, 119, 1], [31, 128, 1], [13, 126, 1]])),
        g('wr bo@100,34',
          p('', C.roof, [[98, 33, 1], [134, 30], [170, 26, 1], [173, 58], [178, 92], [184, 120, 1], [191, 148], [196, 173, 1], [184, 169], [172, 176], [161, 168], [149, 172, 1], [151, 152], [161, 136], [173, 120, 1], [160, 98], [142, 70], [118, 45]]),
          p('', C.roof2, sliver(158, 29, 177, 114, 3.4, -3), sliver(140, 31, 171, 110, 3.8, -5), sliver(120, 33, 158, 88, 3, -5), sliver(179, 124, 184, 166, 2.6, 2), sliver(172, 126, 162, 164, 2.4, -3)),
          p('nh', C.lamp, [[169, 115, 1], [187, 113, 1], [188, 122, 1], [170, 124, 1]]),
          p('hu', C.ink, [[156, 40, 1], [163, 52, 1], [159, 60, 1], [168, 72, 1], [164, 80, 1], [175, 96, 1], [169, 73, 1], [172, 63, 1], [164, 51, 1]]),
          p('hu', C.moon, [[166, 109, 1], [178, 111], [189, 106, 1], [192, 123, 1], [180, 127], [169, 126, 1]]), tag(180, 123, 82, 1.05)),
        g('rail@100,28', p('', C.lamp, limb([[30, 35], [98, 29.5], [172, 22]], [3.4, 3, 3.6], 1), egg(27, 35, 7, 7.6), egg(175, 21.5, 8, 7.2),
          egg(58, 36, 3.4, 5), egg(80, 35, 3.4, 5), egg(103, 33, 3.4, 5), egg(125, 31, 3.4, 5), egg(146, 29, 3.4, 5)))),
    down: () =>
      p('', C.lamp, limb([[10, 183], [96, 150], [178, 108]], [3.4, 3.2, 3.6], 1), egg(11, 184, 7.4), egg(181, 106, 8, 7.4), egg(34, 178, 3.4, 5), egg(43, 174, 3.4, 5), egg(50, 172, 3.4, 5)) +
      p('', C.moon, at(FOOT, 190, 184, -84), at(FOOT, 17, 182, 80, -0.9, 0.9)) + p('', C.rose, at(FOOT, 177, 184, -88), at(FOOT, 183, 176, -76, 0.9)) +
      g('br@100,191',
        p('', C.roof, [[16, 191, 1], [21, 174], [38, 162], [54, 154], [70, 134], [92, 124], [110, 130], [124, 146], [142, 151], [158, 166], [167, 180], [171, 191, 1], [150, 189], [128, 192], [104, 189], [80, 192], [52, 189]]),
        p('', C.ink, [[82, 138, 1], [104, 144], [124, 158], [136, 178, 1], [112, 180], [92, 164]]),
        p('', C.moon, lashAt(101, 156, 8, 24), lashAt(119, 167, 8.6, 24)),
        p('', C.roof2, sliver(54, 155, 32, 189, 3, -3), sliver(70, 136, 60, 189, 3.6, 5), sliver(80, 142, 86, 189, 3, 3), sliver(94, 126, 118, 146, 2.6, 4), sliver(158, 168, 160, 189, 2.4)),
        p('', C.moon, limb([[128, 148], [138, 166], [143, 191]], [6.6, 6.4, 7], 1), ...tails(131, 151, -52, 1.05))),
    still: () =>
      p('', C.roof, box(48, 33, 104, 156)) +
      p('', C.roof2, ...[58, 72, 86, 114, 128, 142].map((x) => poly([x - 1.4, 34], [x + 1.4, 34], [x + 2.6, 189], [x - 2.6, 189])), box(99.2, 34, 1.6, 155)) +
      p('', C.lamp, box(30, 26, 140, 7), disc(28, 29.5, 7), disc(172, 29.5, 7), ...[56, 78, 100, 122, 144].map((x) => disc(x, 35, 3))) +
      p('hu', C.moon, box(108, 128, 44, 12)),
    css: {
      hurt: `.body{transform:rotate(-2.5deg) scale(1,1.01);--sy:.985;~puff 2.1s} .pr{--a:2deg;~turn 2.3s} .eyes{~blink 5.4s} .f6{transform:translate(1px,-7px) rotate(-16deg);--a:6deg;~rock .9s}`,
      flagboo: `.dark .nh{visibility:visible}`,
      all: `.grin{transform:scale(.5,.4)} .wl{transform:scale(.5,1)} .wr{transform:scale(.5,1)}`,
      idle: `.body{--a:1.2deg;~rock 2.6s} .pl{--a:-1.4deg;~turn 2.1s} .pr{--a:1.6deg;~turn 2.7s} .eyes{~blink 5.1s} .f2{--a:-20deg;~tap 1.9s} .f5{--a:-18deg;~tap 2.7s}`,
      walk: `.body{transform:rotate(-4deg);--y:-2px;~bob .32s} .pl{--a:3deg;~turn .5s} .pr{--a:4deg;~turn .43s} .ft{--x:8px;--y:-7px;~step .42s} .f1{--d:-.12s} .f2{--d:-.25s} .f3{--d:-.37s} .f4{--d:-.07s} .f5{--d:-.19s} .f6{--d:-.31s}`,
      boo: `.body{transform:translate(0,-4px)} .wl{transform:scale(.97,1);--a:2deg;~turn .13s} .wr{transform:scale(.97,1);--a:-2deg;~turn .15s} .dark{transform:translate(0,-1px) scale(1.3,1.02)} .eyes{transform:translate(-9px,-7px) scale(1.95)} .grin{transform:translate(0,3px)} .rail{transform:rotate(2deg);--a:1.4deg;~rock .12s} .feet{transform:scale(1.16,1.1)} .ft{--y:-4px;~bob .12s} .f1{--d:-.05s} .f3{--d:-.09s} .f5{--d:-.03s}`,
      sit: `.body{transform:translate(0,8px) scale(1.08,.8);--sy:1.015;~puff 2.4s} .rail{transform:rotate(4deg)} .feet{transform:scale(1.1,1)} .f1{--a:-22deg;~turn 1.3s} .f4{--a:-20deg;~turn 1.7s} .f6{--a:-16deg;~turn .9s} .eyes{~blink 4.4s}`,
      tired: `.body{transform:rotate(6deg) scale(1.02,.9);--sy:.975;~puff 1.5s} .rail{transform:rotate(9deg)} .pr{transform:rotate(3deg) scale(1,.97)} .eyes{transform:translate(0,8px)}`,
      asleep: `.body{transform:translate(0,8px) rotate(8deg) scale(1.02,.78);--sy:1.035;~puff 2.2s} .rail{transform:rotate(6deg)} .eyes{transform:translate(0,6px)}`,
    },
  };
}

// Remah, biscuit crumbs, ants and a tea cosy. Never the same shape twice. Boo: the heap turns out to be mostly mouth.
{
  const CHIPS = [
    [[-10, -7, 1], [2, -10], [11, -5, 1], [9, 6, 1], [-1, 9], [-11, 5, 1]],
    [[-9, -4, 1], [-2, -11, 1], [9, -6], [11, 5, 1], [2, 10, 1], [-8, 8]],
    [[-11, 1], [-5, -9, 1], [7, -9, 1], [12, 1], [5, 9, 1], [-6, 8, 1]],
    [[-8, -9, 1], [8, -8, 1], [10, 3, 1], [3, 5, 1], [2, 10, 1], [-10, 7]],
  ];
  const chip = (x, y, s, r, k) => at(CHIPS[k], x, y, r, s);
  const dots = (x, y, r) => [[-4, -3], [4, -3.4], [0, 4]].map(([a, b]) => egg(x + a * r, y + b * r, 1.5, 1.5));
  const antShape = (x, y) =>
    p('legs', C.roof, ...[[-8, -5, -7], [-1, -5, -3], [5, -5, 1], [-5, -5, -1], [2, -5, 4], [8, -5, 8]].map(([a, b, c]) => sliver(x + a, y + b, x + a + c * 0.8, y + 8, 1.3, c * 0.3)), sliver(x + 13, y - 7, x + 20, y - 14, 1.1, 1)) +
    p('', C.roof, egg(x - 9, y - 6, 8, 5.4), egg(x + 1, y - 6, 4.4, 3.8), egg(x + 11, y - 7, 6, 5)) + p('', C.ink, egg(x + 13, y - 8, 1.5));
  const ant = (x, y, i) => g(`ant a${i}@${x},${y}`, antShape(x, y));
  const crumb = (cls, ox, oy, fill, shape, extra) => (extra ? g(`cr ${cls}@${ox},${oy}`, holes('', fill, ...shape), extra) : pj(`cr ${cls}@${ox},${oy}`, fill, ...shape));
  const fang = (x, y, w, h, lean = 0) => [[x - w, y, 1], [x + w * 0.2, y - Math.sign(h) * 3], [x + w, y + 1, 1], [x + lean, y + h, 1]];
  CAST.remah = {
    face: { idle: [103, 84, 110], sit: [104, 93, 110], tired: [104, 130, 104], asleep: [102, 142, 104], boo: [88, 88, 146], down: [82, 146, 96], still: [98, 140, 110] },
    art: () =>
      g('low@50,178',
        p('', C.roof2, [[30, 172, 1], [38, 150], [62, 134], [102, 128], [142, 136], [166, 154], [173, 171, 1], [140, 177], [100, 175], [60, 178]]),
        p('bo', C.moon, fang(88, 148, 8, -17, 2), fang(112, 147, 9, -14, -2), fang(148, 150, 9, -24, 3)),
        crumb('c0', 45, 162, C.lamp, [chip(45, 162, 1.35, 8, 0), ...dots(45, 162, 1)]),
        crumb('c1', 152, 160, C.lamp, [chip(151, 160, 1.45, -20, 2)]),
        crumb('c2', 72, 160, C.moon, [chip(72, 160, 1.3, 30, 1)]),
        crumb('c3', 125, 161, C.lamp, [chip(124, 161, 1.35, 70, 3), ...dots(124, 160, 1)]),
        crumb('c4', 98, 160, C.lamp, [chip(98, 161, 1.45, -14, 1)], eye('open', 99, 159, 8, 9, 3.8))) +
      g('mouth bo@50,150',
        p('', C.ink, [[44, 152, 1], [54, 122], [90, 96], [130, 82], [148, 88, 1], [134, 108], [130, 128], [150, 152, 1], [120, 162], [80, 162]]),
        pj('tongue@80,154', C.rose, [[66, 152], [92, 142], [120, 138], [146, 126], [166, 122], [173, 132], [164, 143], [140, 153], [112, 162], [80, 164]])) +
      g('top@50,140',
        p('', C.roof2, [[44, 143, 1], [52, 114], [72, 92], [104, 84], [134, 94], [153, 120], [158, 142, 1], [102, 148]]),
        crumb('c5', 62, 131, C.lamp, [chip(62, 132, 1.5, 100, 2)]),
        crumb('c6', 141, 131, C.lamp, [chip(141, 131, 1.5, 10, 0)]),
        crumb('c7', 102, 136, C.lamp, [chip(114, 136, 1.4, 40, 1), chip(88, 136, 1.3, -10, 3), ...dots(114, 136, 1)]),
        p('bo', C.moon, fang(80, 140, 8, 15, -2), fang(99, 143, 9, 21, 3), fang(121, 144, 8, 16, 1), fang(143, 141, 10, 25, 4)),
        crumb('c9', 78, 110, C.lamp, [chip(78, 110, 1.65, 14, 0)], eye('open', 78, 110, 10.5, 11.5, 4.8, p('gl', C.roof2, cutOff(78, 110, 10.5, 11.5, -1, 2, 52)))),
        crumb('c10', 126, 110, C.lamp, [chip(125, 109, 1.65, -30, 2)], eye('open e2', 127, 111, 8, 9, 4, p('gl', C.roof2, cutOff(127, 111, 8, 9, 1, 2, 52)))),
        p('lid', C.roof2, lidOf(78, 110, 10.5, 11.5, 0.1), lidOf(127, 111, 8, 9, 0.2)),
        g('cosy@104,92',
          pj('pom@112,38', C.moon, egg(112, 32, 11.5, 12)),
          p('', C.rose, [[62, 95, 1], [65, 68], [82, 47], [110, 39], [136, 50], [149, 71], [151, 92, 1], [108, 100]]),
          p('', C.roof, [[64, 80, 1], [78, 70, 1], [91, 80, 1], [105, 69, 1], [120, 79, 1], [134, 68, 1], [149, 76, 1], [150, 85, 1], [135, 78, 1], [120, 89, 1], [105, 79, 1], [91, 90, 1], [78, 80, 1], [63, 90, 1]]),
          p('', C.ink, [[107, 48], [122, 50], [129, 61], [119, 67], [106, 60]]),
          eye('open e3', 118, 58, 5.6, 6, 2.9),
          p('hu', C.roof2, [[124, 98, 1], [127, 86, 1], [134, 88, 1], [138, 78, 1], [144, 82, 1], [148, 76], [152, 92, 1], [140, 97]]),
          line('hu loose', C.rose, 3.4, 'M134 95C142 107 157 102 160 112C163 123 148 124 151 133C154 141 166 137 170 145'),
          p('hu', C.moon, limb([[67, 62], [104, 72], [151, 82]], [6.4, 6.8, 6.4], 1)), tag(68, 62, 178, 1.1))) +
      ant(52, 184, 0) + ant(96, 184, 1) + ant(140, 184, 2),
    down: () =>
      p('', C.roof2, [[92, 191, 1], [100, 170], [120, 160], [146, 170], [174, 183], [188, 191, 1]]) +
      p('', C.lamp, chip(112, 176, 1.5, 20, 1), chip(136, 172, 1.35, 80, 0), chip(156, 182, 1.2, 10, 2), chip(180, 186, 0.7, 40, 3), chip(131, 183, 0.9, 0, 3), chip(22, 187, 0.6, 30, 1)) +
      p('', C.moon, chip(172, 183, 0.9, -20, 1), chip(104, 184, 0.8, 50, 0)) + p('', C.ink, lashAt(112, 176, 8, 14), lashAt(136, 172, 7, 24)) +
      g('br@60,191', put('translate(96 149) rotate(-97) scale(.92) translate(-107 -97)',
        p('', C.moon, egg(110, 33, 11.5, 12)),
        p('', C.rose, [[62, 95, 1], [65, 68], [82, 47], [110, 39], [136, 50], [149, 71], [151, 92, 1], [108, 100]]),
        p('', C.roof, [[64, 80, 1], [78, 70, 1], [91, 80, 1], [105, 69, 1], [120, 79, 1], [134, 68, 1], [149, 76, 1], [150, 85, 1], [135, 78, 1], [120, 89, 1], [105, 79, 1], [91, 90, 1], [78, 80, 1], [63, 90, 1]]),
        p('', C.ink, egg(107, 96, 44, 10), [[107, 48], [122, 50], [129, 61], [119, 67], [106, 60]]), p('', C.moon, lash(118, 58, 5.4, 2.4, 2)),
        p('', C.moon, limb([[67, 62], [104, 72], [151, 82]], [6.4, 6.8, 6.4], 1)))) +
      p('', C.moon, ...tails(56, 184, 172, 1.1)) + line('', C.rose, 3.4, 'M100 118C116 112 122 126 136 124C150 121 152 136 164 138C174 140 176 150 188 150') +
      put('translate(170 168) rotate(196) scale(.95) translate(-52 -184)', antShape(52, 184)),
    still: () =>
      p('', C.moon, disc(94, 100, 11.5)) +
      p('', C.rose, 'M44 190C44 142 60 112 94 112C128 112 144 142 144 190Z') +
      p('', C.roof, poly([44.6, 176], [57, 166], [69, 176], [82, 166], [94, 176], [106, 166], [119, 176], [131, 166], [143.4, 176], [143.8, 186], [131, 175], [119, 185], [106, 175], [94, 185], [82, 175], [69, 185], [57, 175], [44.2, 186])) +
      p('', C.ink, disc(119, 146, 2.4, 11)) +
      p('', C.lamp, chip(158, 186, 0.62, 0, 0), chip(170, 187, 0.5, 30, 2), chip(181, 187.6, 0.42, 10, 1)) + p('', C.roof2, box(150, 190.4, 40, 1.6)) +
      p('hu', C.moon, poly([57, 137], [133, 151], [138, 163], [53, 148])),
    css: {
      hurt: `.top{--sy:.975;~puff 1.9s} .low{--sx:1.015;~puff 1.9s} .cosy{transform:rotate(3deg);--a:2deg;~rock 1.9s} .cr{--y:-1.6px;~bob 1.3s} .c1,.c5{--d:-.4s} .c3,.c7{--d:-.9s} .legs{--x:1px;~sway .3s} .eye{~blink 4.8s} .e2{--d:-1.5s} .a1{transform:translate(0,2px) rotate(8deg)}`,
      all: `.cosy{transform:rotate(9deg)} .e2 .p{--px:2px} .e3 .p{--px:1.4px;--py:2px}`,
      idle: `.top{--sy:.96;--sx:1.02;~puff 1.7s} .low{--sx:1.02;~puff 1.7s} .cr{--y:-2.5px;~bob 1.1s} .c1{--d:-.3s} .c2{--d:-.7s} .c3{--d:-1.2s} .c4{--d:-.5s} .c5{--d:-.9s} .c6{--d:-.2s} .c7{--d:-1.4s} .c9{--d:-.6s} .c10{--d:-1.6s} .cosy{--a:4deg;~rock 1.7s} .pom{--a:9deg;~rock 1.1s} .legs{--x:1px;~sway .3s} .eye{~blink 4.3s} .e2{--d:-1.3s} .e3{--d:-2.6s}`,
      walk: `.top{transform:skewX(-7deg);--x:4px;~sway .42s} .low{--sx:1.05;--sy:.97;~puff .42s} .cr{--y:-9px;~bob .36s} .c0,.c5{--d:0s} .c2,.c9{--d:-.12s} .c4{--d:-.24s} .c7{--d:-.36s} .c3,.c10{--d:-.48s} .c1,.c6{--d:-.6s} .cosy{transform:rotate(3deg);--a:7deg;~rock .42s} .pom{--a:22deg;~rock .42s;--d:-.1s} .ant{--y:-3px;~bob .14s} .a1{--d:-.09s} .legs{--x:3px;~sway .12s}`,
      boo: `.tongue{--a:-9deg;~rock .14s} .top{transform:translate(5px,-2px) rotate(-30deg) scale(1.02);--a:3deg;~rock .12s} .low{transform:scale(1.06,.72);--a:-1.5deg;~rock .12s} .cr{--y:-3px;~bob .1s} .c1,.c5{--d:-.03s} .c3,.c7{--d:-.06s} .cosy{transform:translate(2px,2px) rotate(12deg) scale(.9);--a:5deg;~rock .14s} .eye{transform:scale(1.4)} .a0{transform:translate(-18px,0) rotate(-14deg)} .a2{transform:translate(20px,0) rotate(-18deg)} .legs{--x:3px;~sway .1s}`,
      sit: `.top{transform:translate(0,6px) scale(1.03,.94);--sy:.97;~puff 2.3s} .low{transform:translate(-2px,6px) scale(1.05,.92)} .cosy{transform:rotate(14deg);--a:3deg;~rock 2.3s} .a0{transform:translate(-18px,0)} .a2{transform:translate(20px,0)} .eye{~blink 4.6s} .e2{--d:-1.3s} .e3{--d:-2.2s} .cr{--y:-1.5px;~bob 1.6s} .c2,.c7{--d:-.8s}`,
      tired: `.top{transform:translate(-4px,27px) scale(1.1,.74);--sy:.94;~puff 1.4s} .low{transform:translate(-6px,8px) scale(1.12,.72)} .cosy{transform:translate(6px,2px) rotate(16deg) scale(1,1.1)} .a0{transform:translate(-22px,0)} .a2{transform:translate(24px,0)}`,
      asleep: `.loose{visibility:hidden} .top{transform:translate(-6px,38px) scale(1.12,.6);--sy:1.06;~puff 2.1s} .low{transform:translate(-8px,10px) scale(1.16,.6)} .cosy{transform:translate(0,16px) rotate(4deg) scale(1.1,1.35)} .pom{transform:rotate(30deg)} .a0{transform:translate(-24px,0)} .a2{transform:translate(26px,0)}`,
    },
  };
}

// Kipas, a standing fan. Bird feet, a cable for a tail. Boo: the cage springs open and it is all spinning teeth.
{
  const blade0 = [[-3, 0, 1], [5, -9], [12, -20], [19, -35, 1], [8, -39.8], [-5, -39, 1], [-8.5, -24]];
  const blade = (a) => at(blade0, 100, 70, a);
  const TOE = [[96, 166, 1], [110, 168], [123, 175], [134, 174], [145, 182], [152, 186, 1], [148, 192, 1], [135, 187], [122, 187], [108, 181], [94, 178, 1]];
  const BENT = [[-3, 0, 1], [5, -8], [9, -18, 1], [25, -26, 1], [21, -16, 1], [31, -10, 1], [16, -7], [5, 2, 1]];
  // The strip across the brow, cut to the round of the cage.
  const rim = (a, r = 1) => [100 + Math.cos((a * Math.PI) / 180) * 49.6 * r, 70 + Math.sin((a * Math.PI) / 180) * 46.6 * r];
  const STRIP = [[...rim(184), 1], rim(194), [...rim(204), 1], [...rim(262), 1], rim(273), [...rim(285), 1]];
  const STRIP2 = [[...rim(196), 1], [...rim(208, 0.93), 1], [...rim(256, 0.93), 1], [...rim(268), 1]];
  const spokes = (r0, r1, w, skip) => Array.from({ length: 16 }, (_, i) => i * 22.5 + 6).filter((a) => !skip(a)).map((a) => at([[r0, -w * 0.5, 1], [r1, -w, 1], [r1, w, 1], [r0, w * 0.5, 1]], 100, 70, a));
  CAST.kipas = {
    face: { idle: [100, 68, 110], sit: [100, 102, 110], tired: [148, 88, 110], asleep: [142, 118, 110], boo: [100, 76, 152], down: [58, 142, 106], still: [100, 70, 110] },
    art: () =>
      g('tail@92,172', line('', C.roof, 4.6, 'M94 173C78 170 66 178 52 172C38 166 44 150 32 148C22 146 18 156 22 163'),
        g('plug@22,163', p('', C.moon, [[16, 160, 1], [28, 162, 1], [27, 173, 1], [15, 171, 1]], sliver(18, 171, 17, 180, 1.6), sliver(24, 172, 23, 181, 1.6)))) +
      g('toes@100,178',
        g('tl@100,172', p('', C.lamp, [[104, 166, 1], [92, 168], [80, 176], [70, 175], [60, 183], [54, 187, 1], [58, 192, 1], [70, 187], [82, 187], [94, 181], [106, 178, 1]]), p('', C.moon, [[57, 184, 1], [60, 192, 1], [42, 192, 1]])),
        g('tr@100,172', p('', C.lamp, TOE), p('', C.moon, [[149, 183, 1], [146, 192, 1], [166, 192, 1]])),
        g('tm@100,172', p('', C.lamp, [[93, 168, 1], [107, 168, 1], [108, 176], [115, 180], [116, 187, 1], [104, 189, 1], [100, 183], [94, 178]]), p('', C.moon, [[102, 187, 1], [117, 185, 1], [116, 192, 1]]))) +
      g('body@100,178',
        g('neck@101,150', p('', C.far, limb([[101, 98], [100, 160]], [4, 4], 1))),
        p('', C.haze, [[92, 138, 1], [109, 136, 1], [111, 154], [113, 174, 1], [100, 178], [88, 175, 1], [90, 156]]),
        p('', C.roof, egg(100, 147, 3.6), egg(101, 157, 3.6), egg(101, 167, 3.6)),
        g('head@101,122',
          p('', C.far, [[88, 104, 1], [112, 104, 1], [110, 126, 1], [92, 127, 1]]),
          line('hu loose', C.haze, 3, 'M136 42C144 28 160 30 158 40C156 49 145 46 148 38C151 28 162 27 166 20'), p('', C.haze, egg(100, 70, 49, 46)),
          g('look@100,70',
            p('', C.ink, egg(100, 70, 41, 38)),
            g('rotor@100,70', p('nh', C.moon, blade(0), blade(72), blade(144), blade(216), blade(288)), p('hu', C.moon, blade(0), blade(72), at(BENT, 100, 70, 144), blade(216), blade(288))),
            g('mask@100,34',
              holes('nb', C.haze, egg(100, 70, 45, 42.5), [[58, 73, 1], [80, 82], [102, 84], [124, 80], [142, 70, 1], [138, 92], [122, 106], [100, 111], [78, 107], [62, 94]]),
              p('nb', C.far, ...spokes(18, 41, 1.1, (a) => a > 5 && a < 175))),
            holes('bo', C.haze, egg(100, 70, 49, 46), egg(100, 70, 44, 41)),
            p('bo', C.haze, ...spokes(12, 46, 0.8, (a) => Math.round(a / 22.5) % 2)),
            p('hu', C.far, STRIP2), p('hu', C.moon, STRIP), tag(52, 58, 158, 1.15),
            g('nose@100,70', p('', C.lamp, egg(101, 71, 10, 9.4)), p('', C.roof, egg(101.6, 71.4, 3.4, 3.2))),
            g('eyes@100,52', eye('open el', 83, 52, 11, 12.5, 5.4, p('gl', C.far, cutOff(83, 52, 11, 12.5, -1))), eye('open er', 119, 50, 13, 14, 6, p('gl', C.far, cutOff(119, 50, 13, 14, 1))),
              p('lid', C.far, lidOf(83, 52, 11, 12.5, 0.2), lidOf(119, 50, 13, 14, 0.25)), p('shut', C.ink, lash(83, 53, 10), lash(119, 52, 11)))))),
    down: () =>
      line('', C.roof, 4.6, 'M160 164C156 176 146 188 132 187C120 186 122 176 130 176') + put('translate(130 174) rotate(256) scale(.9) translate(-22 -163)', p('', C.moon, [[16, 160, 1], [28, 162, 1], [27, 173, 1], [15, 171, 1]], sliver(18, 171, 17, 180, 1.6), sliver(24, 172, 23, 181, 1.6))) +
      put('translate(160 163) rotate(-74) scale(.92) translate(-100 -174)', p('', C.lamp, TOE), p('', C.moon, [[149, 183, 1], [146, 192, 1], [166, 192, 1]])) + put('translate(160 164) rotate(-12) scale(.58) translate(-100 -174)', p('', C.lamp, TOE), p('', C.moon, [[149, 183, 1], [146, 192, 1], [166, 192, 1]])) +
      p('', C.lamp, limb([[158, 164], [157, 176], [166, 186]], [5.4, 4.8, 4])) + p('', C.moon, [[163, 188, 1], [169, 181, 1], [180, 191, 1]], at(blade0, 104, 179, 94, 0.55)) +
      put('translate(57 143) rotate(-79) translate(-100 -70)',
        p('', C.far, limb([[101, 98], [100, 146]], [4, 4], 1), [[88, 104, 1], [112, 104, 1], [110, 126, 1], [92, 127, 1]]),
        p('', C.haze, [[92, 138, 1], [109, 136, 1], [111, 154], [113, 174, 1], [100, 178], [88, 175, 1], [90, 156]]), p('', C.roof, egg(100, 147, 3.6), egg(101, 157, 3.6), egg(101, 167, 3.6)),
        line('', C.haze, 3, 'M136 42C144 28 160 30 158 40C156 49 145 46 148 38C151 28 162 27 166 20'),
        g('br@100,70', p('', C.haze, egg(100, 70, 49, 46)), p('', C.far, ...spokes(18, 41, 1.1, (a) => a > 5 && a < 175)),
          p('', C.ink, [[66, 92, 1], [82, 86], [102, 84], [124, 89], [136, 97, 1], [122, 103], [102, 96], [80, 101]]), p('', C.moon, [[84, 86, 1], [96, 84.6, 1], [94, 97, 1], [88, 99, 1]], [[106, 84.6, 1], [116, 86.4, 1], [113, 99.6, 1], [107, 97, 1]]),
          p('', C.moon, STRIP, ...tails(54, 52, 292, 1.1)), p('', C.lamp, egg(101, 71, 10, 9.4)), p('', C.roof, egg(101.6, 71.4, 3.4, 3.2)), p('', C.ink, lash(83, 53, 10), lash(119, 52, 11)))),
    still: () =>
      line('', C.roof, 4.6, 'M100 187H46M26 183.4a20 6 0 1 0 40 0a20 6 0 1 0 -40 0') + p('', C.moon, box(40, 179, 12, 9), box(33, 180.6, 7, 1.8), box(33, 184.6, 7, 1.8)) +
      p('', C.far, box(96, 100, 8, 44), box(89, 112, 22, 12)) + p('', C.haze, poly([91, 134], [109, 134], [112, 184], [88, 184])) + p('', C.roof, disc(100, 146, 3.4), disc(100, 156, 3.4), disc(100, 166, 3.4)) +
      p('', C.lamp, 'M58 192C58 184 78 181 100 181C122 181 142 184 142 192Z') +
      p('', C.haze, disc(100, 70, 48)) + p('', C.ink, disc(100, 70, 42.5)) +
      p('', C.moon, ...[0, 72, 144, 216, 288].map(blade)) +
      p('', C.haze, ...Array.from({ length: 16 }, (_, i) => at([[8, -0.6, 1], [44, -0.6, 1], [44, 0.6, 1], [8, 0.6, 1]], 100, 70, i * 22.5 + 11.25))) + p('', C.lamp, disc(100, 70, 10)) +
      p('hu', C.moon, STRIP),
    css: {
      flag: `.rotor{~tick 2.1s} .look{animation:none}`,
      hurt: `.body{transform:rotate(-3deg);--sy:.99;~puff 2.2s} .head{transform:rotate(2deg);--a:1.6deg;~rock 2.2s} .el,.er{~blink 5.2s} .tail{--a:3deg;~rock 1.7s} .plug{--a:9deg;~rock 1.7s} .tr{transform:rotate(-7deg);--a:-6deg;~tap 1.9s}`,
      all: `.rotor{~spin 1.6s} .j.rotor{transition:none}`,
      idle: `.head{--a:3deg;~rock 3.2s} .look{--x:7px;~sway 3.2s} .eyes{--x:4px;~sway 3.2s} .nose{--x:5px;~sway 3.2s} .el,.er{~blink 4.7s} .tail{--a:4deg;~rock 1.6s} .plug{--a:12deg;~rock 1.6s} .tm{--a:-7deg;~tap 2.3s}`,
      walk: `.rotor{~spin 1s} .body{--a:8deg;~rock .4s} .toes{--x:3px;~sway .4s} .tl{--a:17deg;~turn .4s} .tr{--a:-17deg;~turn .4s;--d:-.4s} .head{transform:translate(5px,3px);--a:-12deg;~rock .4s;--d:-.06s} .tail{--a:9deg;~rock .4s} .plug{--a:24deg;~rock .4s}`,
      boo: `.rotor{~spin .22s} .head{transform:translate(0,32px) scale(1.28);--a:2.5deg;~rock .1s} .neck{transform:scale(1.4,1)} .el{transform:translate(-9px,-28px) scale(1.18)} .er{transform:translate(9px,-26px) scale(1.12)} .nose{transform:scale(1.2)} .tail{transform:translate(4px,0) rotate(24deg) scale(1.08);--a:4deg;~rock .11s} .plug{transform:rotate(110deg) scale(1.2)} .tl{transform:translate(0,-1px) scale(1.15,1.05)} .tr{transform:translate(0,-1px) scale(1.12,1.05)}`,
      sit: `.rotor{~spin 2.4s} .body{transform:translate(0,4px)} .head{transform:translate(0,34px);--a:3deg;~rock 3.4s} .neck{transform:translate(0,26px) scale(1,.5)} .tm{--a:-12deg;~turn 1.2s} .el,.er{~blink 5.3s} .tail{transform:translate(0,4px)}`,
      tired: `.loose{visibility:hidden} .rotor{~spin 5s} .body{transform:rotate(3deg)} .neck{transform:rotate(12deg)} .head{transform:translate(14px,8px) rotate(30deg);--a:3deg;~rock 1.5s} .tail{transform:rotate(-7deg) scale(1,.8)} .plug{transform:translate(0,2px) rotate(-60deg)}`,
      asleep: `.loose{visibility:hidden} .rotor{animation:none} .head{transform:translate(12px,44px) rotate(34deg);--a:3deg;~rock 2.2s} .neck{transform:translate(4px,26px) rotate(12deg) scale(1,.5)} .tail{transform:translate(0,6px) scale(1.05,.45)} .plug{transform:rotate(-80deg)}`,
    },
  };
}

// Potret, a portrait of nobody in particular. Marches. Boo: leans all the way out of the frame to look at you.
{
  const leg = (x, i) => g(`leg l${i}@${x},148`, p('', C.moon, limb([[x, 142], [x + 0.5, 164], [x, 183]], [6.5, 6, 4.4], 1)), p('', C.roof, [[x - 6, 180, 1], [x + 5, 179, 1], [x + 9, 184], [x + 18, 187], [x + 19, 192, 1], [x - 7, 192, 1]]));
  const arm = (s, i) => {
    const X = (v) => 100 + s * v;
    return g(`arm a${i}@${X(46)},86`, p('', C.leaf, [[X(40), 80, 1], [X(54), 80], [X(74), 98], [X(76), 106], [X(66), 118], [X(52), 128, 1], [X(46), 120, 1], [X(58), 108], [X(60), 103], [X(50), 95], [X(40), 94, 1]]),
      g(`hand h${i}@${X(50)},124`, p('', C.moon, [[X(54), 129, 1], [X(45), 118, 1], [X(41), 122, 1], [X(50), 133, 1]]), p('', C.rose, at([[-4, -4, 1], [5, -5, 1], [7, 2], [13, 7], [10, 10], [6, 9], [7, 15], [3, 16], [0, 11], [-3, 15], [-6, 13], [-5, 7]], X(47), 128, s > 0 ? 40 : -40, s * -0.9, 0.9))));
  };
  // The carving, clockwise, split where the top right corner breaks off.
  const FRAME = [[50, 42, 1], [60, 40], [66, 46], [82, 42], [92, 44], [101, 37], [110, 43], [122, 42]];
  const FRAME2 = [[150, 78], [147, 96], [151, 116], [147, 134], [153, 142], [152, 154, 1], [140, 155], [134, 150], [116, 154], [100, 151], [84, 155], [66, 151], [58, 156], [48, 154, 1], [48, 142], [54, 136], [50, 116], [53, 98], [49, 78], [54, 60], [48, 53]];
  const BROKEN = [...FRAME, [129, 45, 1], [128, 52, 1], [136, 51, 1], [137, 60, 1], [148, 61, 1], ...FRAME2];
  const GILT = [sliver(56, 47, 64, 56, 2), sliver(146, 148, 137, 138, 2), sliver(55, 149, 64, 139, 2), egg(101, 48, 5, 3.4), egg(55, 97, 2.6, 6), egg(146, 104, 2.6, 6)].map((q) => cut(q)).join('');
  const CRACK = [[133, 108, 1], [139, 112, 1], [137, 118, 1], [152, 127, 1], [140, 121, 1], [142, 114, 1], [135, 106, 1]];
  const CLOTH = limb([[103, 43], [126, 63], [150, 90]], [6.4, 6.8, 6.6], 1);
  const bootAt = (x, y, deg) => [at(limb([[0, 0], [0.5, 18], [0, 37]], [6.5, 6, 4.4], 1), x, y, deg), at([[-6, 34, 1], [5, 33, 1], [9, 38], [18, 41], [19, 46, 1], [-7, 46, 1]], x, y, deg)];
  CAST.potret = {
    face: { idle: [103, 87, 88], sit: [104, 120, 88], tired: [106, 101, 88], asleep: [106, 133, 88], boo: [108, 66, 112], down: [70, 146, 92], still: [100, 126, 92] },
    art: () =>
      g('body@100,150',
        g('wire@100,48', line('', C.moon, 2.6, 'M66 50L101 22L136 48'), p('', C.roof, egg(101, 21, 5.4, 5))),
        leg(84, 0), leg(114, 1), arm(-1, 0), arm(1, 1),
        g('frame@100,150',
          p('nh', C.lamp, [...FRAME, [134, 46], [140, 38], [151, 40, 1], [152, 52], [146, 58], ...FRAME2]), p('nh', C.roof, sliver(145, 46, 137, 56, 2)), p('hu', C.lamp, BROKEN),
          p('', C.roof, GILT),
          p('', C.leaf2, [[66, 60, 1], [100, 57], [135, 59, 1], [134, 98], [136, 137, 1], [100, 139], [65, 138, 1], [67, 98]]), p('hu', C.ink, CRACK), p('hu', C.moon, CLOTH), tag(149, 88, -14, 1.15)),
        g('sitter@100,139',
          p('', C.roof2, [[68, 139, 1], [72, 122], [88, 115], [112, 115], [128, 121], [133, 139, 1]]),
          g('neck@100,126', p('', C.slip, [[93, 104, 1], [108, 104, 1], [109, 124, 1], [101, 131, 1], [91, 124, 1]])),
          p('', C.lamp, egg(101, 132, 3.6)),
          g('head@101,112',
            p('', C.ink, [[92, 72], [90, 64], [98, 59], [108, 60], [113, 66], [110, 73], [121, 80], [123, 92], [118, 104, 1], [84, 105, 1], [80, 92], [82, 80]]),
            p('', C.lamp, sliver(84, 61, 120, 69, 1.7), egg(84, 61, 3.2)),
            p('', C.slip, [[86, 84, 1], [101, 78], [117, 83, 1], [119, 98], [114, 113], [103, 120], [92, 115], [85, 99]]),
            g('eyes@101,93', eye('open el', 94, 94, 5.6, 5, 2.7, p('gl', C.rose, cutOff(94, 94, 5, 4.4, -1, 2, 50))), eye('open er', 110, 93.4, 5.8, 5.2, 2.8, p('gl', C.rose, cutOff(110, 93.4, 5.2, 4.6, 1, 2, 50))),
              p('lid', C.rose, lidOf(94, 94, 5.6, 5, 0.2), lidOf(110, 93.4, 5.8, 5.2, 0.2)), p('shut', C.ink, lash(94, 93, 5, 2.6, 2), lash(110, 92.6, 5, 2.6, 2))),
            g('brow@101,87', p('', C.ink, [[86, 85, 1], [94, 86], [102, 89.5], [110, 85.5], [118, 83.5, 1], [117, 88, 1], [110, 90], [102, 94, 1], [94, 91], [87, 90, 1]])),
            p('', C.rose, [[101, 91, 1], [105, 91, 1], [108, 102], [103, 104.4], [99, 102]]),
            g('mouth@102,111', p('nb', C.roof2, [[96, 110.5, 1], [102, 109], [109, 110, 1], [108, 112.4, 1], [102, 111.8], [97, 113, 1]]), p('bo', C.ink, egg(103, 111.4, 6.4, 5.6)), p('bo', C.rose, [[97.6, 113.6], [103, 110.6], [108.4, 113.6], [103, 116.9]])))),
        p('sill', C.lamp, [[60, 136, 1], [80, 139], [100, 136], [122, 139], [141, 136, 1], [140, 150, 1], [100, 149], [62, 150, 1]])),
    down: () => {
      const legs = [bootAt(142, 150, -58), bootAt(142, 122, -38)];
      return p('', C.moon, legs[0][0], legs[1][0]) + p('', C.roof, legs[0][1], legs[1][1]) +
        p('', C.leaf, limb([[72, 92], [46, 88], [24, 104], [17, 130]], [6.4, 6.6, 6, 5], 1)) + p('', C.moon, limb([[17.6, 127], [16, 134]], [6.6, 6.8], 1)) +
        p('', C.rose, at([[-4, -4, 1], [5, -5, 1], [7, 2], [13, 7], [10, 10], [6, 9], [7, 15], [3, 16], [0, 11], [-3, 15], [-6, 13], [-5, 7]], 16, 137, 6, 1)) +
        put('translate(87 138) rotate(-93) translate(-100 -97)',
          p('', C.lamp, BROKEN), p('', C.roof, GILT),
          p('', C.leaf2, [[66, 60, 1], [100, 57], [135, 59, 1], [134, 98], [136, 137, 1], [100, 139], [65, 138, 1], [67, 98]]),
          g('br@98,139', p('', C.roof2, [[68, 139, 1], [70, 124], [84, 118], [108, 116], [126, 122], [133, 139, 1]]),
            put('rotate(-13 100 118)', p('', C.slip, [[93, 104, 1], [108, 104, 1], [109, 126, 1], [91, 126, 1]]),
              p('', C.ink, [[88, 74], [84, 67], [90, 60], [102, 60], [109, 66], [110, 73], [121, 80], [123, 92], [118, 104, 1], [84, 105, 1], [80, 92], [82, 80]], [[84, 100, 1], [76, 104], [70, 98], [66, 101, 1], [72, 88], [82, 86, 1]]),
              p('', C.slip, [[86, 84, 1], [101, 78], [117, 83, 1], [119, 98], [114, 113], [103, 120], [92, 115], [85, 99]]),
              p('', C.ink, lash(94, 94, 5.4, 2.8, 2.2), lash(110, 93.6, 5.4, 2.8, 2.2), sliver(87, 85.6, 99, 86.6, 1.5, -1), sliver(105, 86.4, 117, 85, 1.5, 1)),
              p('', C.rose, [[101, 91, 1], [105, 91, 1], [108, 102], [103, 104.4], [99, 102]]), p('', C.roof2, [[97, 111, 1], [103, 109.6], [109, 112, 1], [103, 112]]))),
          p('', C.lamp, [[60, 136, 1], [80, 139], [100, 136], [122, 139], [141, 136, 1], [136, 150, 1], [100, 149], [62, 150, 1]]), p('', C.ink, CRACK), p('', C.moon, CLOTH)) +
        p('', C.moon, ...tails(79, 88, -58, 1.15)) + p('', C.lamp, sliver(6, 189, 42, 190.4, 1.7), egg(8, 188, 3.2));
    },
    still: () =>
      line('', C.moon, 2.6, 'M66 80C80 66 120 66 134 80') +
      p('', C.leaf2, box(62, 90, 76, 88)) + p('', C.roof2, mirror([[100, 150], [84, 152], [73, 159], [66, 178, 1]])) + p('', C.slip, box(94, 136, 12, 17)) + p('', C.ink, disc(100, 124, 19, 20), disc(100, 101, 11, 9)) + p('', C.lamp, box(84, 99.4, 34, 2.6), disc(84, 100.7, 3.2)) +
      holes('', C.lamp, mirror([[100, 73], [91, 79], [80, 77], [67, 81], [60, 75], [49, 76, 1], [48, 88], [54, 95], [50, 113], [53, 132], [50, 151], [54, 170], [48, 178], [49, 191, 1], [60, 190], [67, 186], [84, 190], [100, 187]]), 'M67 94H133V173H67Z') +
      p('', C.roof, sliver(56, 82, 64, 91, 2), sliver(144, 82, 136, 91, 2), sliver(56, 184, 64, 175, 2), sliver(144, 184, 136, 175, 2), disc(100, 83.6, 5, 3.2), disc(54.6, 133, 2.6, 6), disc(145.4, 133, 2.6, 6)) +
      p('hu', C.moon, poly([143, 128], [155, 136], [120, 192], [108, 184])),
    css: {
      hurt: `.body{transform:rotate(-1.5deg);--sy:.99;~puff 2.4s} .eyes{~blink 6.6s} .wire{--a:1.4deg;~rock 1.8s} .l1{transform:rotate(-7deg)} .brow{--y:-1.2px;~tap 3.8s}`,
      all: `.p{--px:1.6px;--py:1.7px}`,
      idle: `.body{--a:.8deg;~rock 2.8s} .eyes{~blink 6.2s} .wire{--a:2deg;~rock 1.4s} .brow{--y:-1.4px;~tap 3.4s}`,
      walk: `.body{transform:rotate(-2deg);--a:2.6deg;~rock .23s} .l0{transform:translate(9px,0);--a:-62deg;~kick .92s;--d:-.66s} .l1{transform:translate(-7px,0);--a:-62deg;~kick .92s;--d:-.2s} .a0{--a:-15deg;~rock .46s;--d:-.23s} .a1{--a:-15deg;~rock .46s;--d:-.23s} .wire{--a:6deg;~rock .23s} .head{--y:-2px;~bob .23s}`,
      boo: `.body{transform:translate(0,3px)} .neck{transform:translate(4px,-6px) scale(1.3,2.2)} .head{transform:translate(8px,-26px) scale(1.5);--a:3deg;~rock .11s} .eyes{transform:translate(0,-2px) scale(1.8)} .el{transform:translate(-1.6px,0)} .er{transform:translate(1.6px,0)} .brow{transform:translate(0,-15px) scale(.8)} .mouth{transform:translate(0,1.6px) scale(1.35)} .a0{transform:translate(4px,0) rotate(84deg);--a:6deg;~rock .12s} .a1{transform:translate(-4px,0) rotate(-84deg);--a:-6deg;~rock .12s} .l0{transform:translate(-2px,-5px) rotate(24deg)} .l1{transform:translate(2px,-3px) rotate(-26deg)} .h0,.h1{transform:scale(1.15)} .wire{transform:scale(1,.4)}`,
      sit: `.body{transform:translate(0,33px);--a:.8deg;~rock 3s} .l0{transform:translate(-15px,-13px) rotate(72deg) scale(-1,1)} .l1{transform:translate(15px,-13px) rotate(-72deg);--a:-9deg;~turn 1.1s} .eyes{~blink 5.6s}`,
      tired: `.body{transform:rotate(-5deg)} .frame,.sill{transform:rotate(0deg)} .sitter{transform:translate(3px,8px) rotate(5deg) scale(1,.86);--sy:.96;~puff 1.5s} .a0{transform:rotate(-22deg) scale(.9,1.1)} .a1{transform:rotate(22deg) scale(.9,1.1)} .wire{transform:skewX(24deg) scale(1,.8)} .l0{transform:rotate(12deg)} .l1{transform:rotate(-2deg)} .brow{transform:translate(0,2px) rotate(4deg)}`,
      asleep: `.body{transform:translate(0,33px) rotate(-7deg)} .sitter{transform:translate(2px,6px) rotate(12deg) scale(1,.84);--sy:1.05;~puff 2.1s} .l0{transform:translate(-13px,-17px) rotate(78deg) scale(-1,1)} .l1{transform:translate(15px,-8px) rotate(-72deg)} .a0{transform:rotate(-22deg) scale(.9,1.1)} .a1{transform:rotate(22deg) scale(.9,1.1)} .wire{transform:skewX(34deg) scale(1,.6)} .brow{transform:translate(0,1px)}`,
    },
  };
}

// Payung, an umbrella. Shy, thin, hops. Boo: it opens.
{
  // One rib, jointed twice, ending in a fingertip.
  const rib = (i, a, b, c, d, more = '') => g(`rib ${more} r${i}@${a[0]},${a[1]}`, p('', C.moon, limb([a, b, c, d], [4.4, 4, 3.6, 2.6]), egg(b[0], b[1], 6, 5.4), egg(c[0], c[1], 5, 4.8)));
  CAST.payung = {
    face: { idle: [101, 82, 88], sit: [107, 121, 88], walk: [104, 90, 88], hurt: [96, 82, 88], tired: [108, 93, 88], asleep: [93, 120, 88], half: [100, 92, 138], boo: [100, 88, 178], down: [74, 166, 66], still: [100, 100, 88] },
    art: () =>
      g('hop@116,190',
        g('leg@101,150', line('', C.lamp, 7, 'M100 96L101 172C101 186 108 189 115 188.5C123 188 127 181 126 173'), p('', C.roof, egg(126, 171, 5.4, 5))),
        g('canopy bo@101,166',
          p('', C.ink, [[10, 112, 1], [52, 100], [100, 96], [148, 100], [191, 110, 1], [178, 140], [146, 160], [102, 166], [58, 160], [24, 142]]),
          p('', C.roof2, [[60, 154], [84, 142], [102, 146], [122, 141], [144, 152], [138, 162], [102, 166], [66, 162]]),
          line('', C.lamp, 7, 'M100 90L101 168'),
          p('', C.rose, [[100, 12, 1], [58, 21], [22, 54], [5, 112, 1], [24, 103], [45, 111, 1], [72, 101], [101, 110, 1], [128, 100], [156, 110, 1], [177, 101], [196, 111, 1], [181, 54], [144, 20]]),
          p('', C.roof, [[100, 12, 1], [62, 48], [45, 111, 1], [72, 101], [101, 110, 1], [104, 54]], [[100, 12, 1], [148, 26], [182, 60], [196, 111, 1], [177, 101], [156, 110, 1], [142, 50]]),
          p('', C.lamp, [[95, 16, 1], [98, 4, 1], [103, 4, 1], [106, 16, 1]]),
          rib(0, [9, 110], [9, 132], [16, 150], [30, 160]), rib(1, [46, 109], [38, 134], [44, 156], [60, 171]), rib(2, [155, 108], [165, 133], [160, 155], [145, 171]), rib(3, [192, 109], [192, 131], [185, 149], [171, 158], 'nh'), g('rib hu r3@192,109', p('', C.moon, limb([[192, 107], [190, 122], [192, 130]], [4.4, 4, 3], 1), limb([[188, 127], [178, 142], [184, 162]], [2, 4.6, 2.6]))),
          p('hu', C.ink, [[184, 102, 1], [178, 90, 1], [182, 82, 1], [172, 64, 1], [186, 80, 1], [185, 90, 1], [193, 104, 1]]),
          g('b1@66,66', eye('', 66, 66, 22, 24, 8, p('gl', C.roof2, cutOff(66, 66, 22, 24, -1)))), g('b2@136,64', eye('', 136, 64, 24, 25, 9, p('gl', C.roof2, cutOff(136, 64, 24, 25, 1)))),
          p('hu', C.moon, [[45, 28.4, 1], [72, 20], [101, 17], [130, 19], [156, 27.6, 1], [167, 37.6, 1], [134, 30], [101, 28], [68, 31], [35, 40, 1]]), tag(160, 33, -28, 1.25)),
        g('furl nb@100,30',
          p('', C.moon, sliver(84, 128, 81, 147, 2.2), sliver(94, 134, 92, 153, 2.2), sliver(108, 134, 110, 153, 2.2), sliver(118, 128, 122, 146, 2.2)),
          p('', C.rose, [[95, 32, 1], [106, 32, 1], [115, 58], [122, 92], [125, 134, 1], [115, 129], [108, 140, 1], [100, 133], [92, 140, 1], [85, 130], [76, 135, 1], [80, 92], [87, 58]]),
          p('', C.roof, [[96, 33, 1], [100, 33, 1], [92, 82], [92, 140, 1], [85, 130], [82, 132, 1], [86, 84]], [[103, 33, 1], [106, 33, 1], [118, 84], [120, 131, 1], [115, 129], [109, 138, 1], [110, 84]]),
          p('', C.lamp, [[97, 34, 1], [99, 17, 1], [102, 17, 1], [104, 34, 1]]),
          p('', C.roof2, [[77, 118, 1], [101, 122], [125, 117, 1], [125, 125, 1], [101, 130], [77, 126, 1]]), p('', C.lamp, egg(110, 125, 4.8)),
          g('eyes@103,76', p('open', C.moon, egg(93, 77, 8, 9.4), egg(112, 76, 9, 10.4)), p('open p', C.ink, egg(95, 78, 4, 4.8), egg(114.4, 77, 4.4, 5.2)),
            p('lid', C.roof2, lidOf(93, 77, 8, 9.4, 0.2, 0.1), lidOf(112, 76, 9, 10.4, 0.2, -0.1)), p('shut', C.ink, lash(93, 78, 7.4), lash(112, 77, 7.6)), p('gl', C.roof2, cutOff(93, 77, 8, 9.4, -1, 14, 50), cutOff(112, 76, 9, 10.4, 1, 14, 50))),
          p('hu', C.moon, [[87.4, 50, 1], [100, 51.6], [113.8, 47, 1], [117.6, 59, 1], [101, 64], [84.6, 62.6, 1]]), tag(115, 53, -24, 1.05), p('hu loose', C.moon, limb([[114, 128], [130, 126], [143, 132]], [2.8, 3, 2.4], 1), limb([[142, 128], [136, 142], [141, 156]], [1.6, 3, 1.6])),
          pj('fid@83,94', C.moon, limb([[83, 92], [68, 104], [74, 113], [98, 106]], [3, 3, 2.8, 1.8])), pj('fid2@120,93', C.moon, limb([[120, 91], [136, 102], [130, 112], [103, 107]], [3, 3, 2.8, 1.8])))),
    down: () =>
      line('', C.lamp, 7, 'M108 166L166 180C179 183 187 176 186 166C185 157 176 154 170 160') + p('', C.roof, egg(170, 161, 5.4, 5)) +
      p('', C.moon, limb([[110, 142], [132, 134], [150, 140]], [3, 3.2, 2.6], 1), limb([[148, 136], [146, 150], [158, 160]], [1.8, 3.2, 1.8]), limb([[112, 184], [134, 186], [152, 191]], [3, 3, 1.8])) +
      g('br@70,191',
        p('', C.rose, [[24, 172, 1], [48, 158], [82, 143], [116, 134, 1], [112, 148], [126, 156, 1], [116, 166], [129, 176, 1], [117, 182], [121, 191, 1], [78, 192], [40, 190], [23, 184, 1]]),
        p('', C.roof, [[24, 174, 1], [58, 160], [96, 149], [113, 148, 1], [126, 156, 1], [120, 161, 1], [92, 163], [56, 170], [24, 178, 1]], [[24, 181, 1], [64, 180], [118, 170, 1], [129, 176, 1], [120, 180, 1], [80, 187], [40, 188]]),
        p('', C.lamp, [[25, 172, 1], [25, 184, 1], [8, 188, 1], [7, 184, 1]]),
        p('', C.ink, lashAt(74, 160, 7.4, -78), lashAt(78, 179, 7.6, -78)),
        p('', C.moon, [[46, 157.6, 1], [57, 152.6, 1], [60, 172], [58, 192, 1], [46, 192, 1], [48, 174]]), p('', C.roof2, [[98, 138, 1], [106, 136, 1], [106, 164], [108, 192, 1], [100, 192, 1], [98, 164]])) +
      p('', C.moon, ...tails(52, 156, -118, 1.05)),
    still: () =>
      line('', C.lamp, 7, 'M100 84V32C100 20 106 13.5 114 13.5C122 13.5 128 20 128 28') + p('', C.roof, box(124.5, 27, 7, 6)) +
      p('', C.rose, poly([79, 68], [121, 68], [105, 174], [95, 174])) + p('', C.roof, poly([86, 68], [92, 68], [98.4, 174], [96.6, 174]), poly([108, 68], [114, 68], [103.4, 174], [101.6, 174])) +
      p('', C.moon, ...[82, 94, 106, 118].map((x) => box(x - 1, 61, 2, 8))) + p('', C.lamp, poly([95.6, 174], [104.4, 174], [101.4, 191], [98.6, 191])) +
      p('', C.roof2, poly([80.4, 82], [119.6, 82], [118.4, 90], [81.6, 90])) + p('', C.lamp, disc(100, 86, 4.6)) +
      p('hu', C.moon, poly([86, 116], [114, 116], [112.4, 127], [87.6, 127])),
    css: {
      hurt: `.hop{transform:rotate(-5deg);--a:1.4deg;~rock 2.4s} .furl{transform:rotate(3deg);--sx:1.04;~puff 1.9s} .fid{--a:5deg;~turn 1.1s} .fid2{--a:-5deg;~turn 1.3s} .eyes{~blink 4.6s}`,
      all: `.canopy{transform:scale(.2,.9)} .furl .p{--px:1.8px;--py:2.6px} .canopy .p{--px:8px;--py:8px}`,
      idle: `.hop{transform:rotate(-3deg);--a:2deg;~rock 2.2s} .furl{--a:2.5deg;~rock 1.7s} .fid{--a:9deg;~turn .5s} .fid2{--a:-9deg;~turn .65s} .eyes{~blink 3.7s}`,
      walk: `.hop{~hop .5s} .furl{transform:translate(0,3px) scale(1,.96);~flare .5s} .leg{--sy:.94;~puff .25s} .fid{--a:26deg;~turn .25s} .fid2{--a:-26deg;~turn .25s}`,
      half: `.canopy{transform:scale(.62,.86);--a:2deg;~rock .5s} .furl{transform:scale(2,.9)} .b1{transform:translate(8px,2px) scale(1.16,.84)} .b2{transform:translate(-8px,2px) scale(1.1,.8)} .rib{--a:8deg;~rock .3s} .r1,.r3{--d:-.2s}`,
      boo: `.canopy{transform:none;--a:1.4deg;~rock .13s} .furl{transform:scale(4,.9)} .rib{--a:7deg;~rock .17s} .r1{--d:-.1s} .r2{--d:-.21s} .r3{--d:-.05s}`,
      sit: `.loose{visibility:hidden} .furl{transform:translate(0,40px);--a:2deg;~rock 2.6s} .leg{transform:translate(9px,0);--a:-3deg;~turn 1.2s} .fid{--a:8deg;~turn .6s} .fid2{--a:-8deg;~turn .75s} .eyes{~blink 4.1s}`,
      tired: `.hop{transform:rotate(7deg)} .furl{transform:translate(2px,14px) rotate(15deg) scale(1.22,.94);--sy:.97;~puff 1.5s} .fid{transform:rotate(18deg) scale(.7,1.5);--a:6deg;~rock 1.5s} .fid2{transform:rotate(-24deg) scale(.7,1.5);--a:6deg;~rock 1.5s} .eyes{transform:translate(0,4px)}`,
      asleep: `.hop{transform:rotate(-12deg)} .furl{transform:translate(0,30px) scale(1.06,.98);--sx:1.2;--sy:.97;~puff 2.2s} .leg{transform:translate(0,1px)} .eyes{transform:translate(0,3px)}`,
    },
  };
}

// Bantal, a pillow. Slumps, waddles, leaks. Boo: goes off like a dropped feather bed.
{
  const quill = (a, len, w, r) => at([[r, 0, 1], [r + len * 0.35, -w], [r + len * 0.8, -w * 0.8], [r + len, 0, 1], [r + len * 0.7, w * 0.9], [r + len * 0.3, w]], 100, 112, a);
  const stripe = (u, w, y0 = 66, y1 = 180) => {
    const X = (y, k) => { const t = (y - 58) / 126, half = 50 + 16 * Math.sin(t * Math.PI) + 4 * t; return 100 + (k * half); };
    const ys = [y0, 92, 122, 152, y1];
    return [...ys.map((y, i) => [X(y, u - w), y, i === 0 || i === 4 ? 1 : 0]), ...ys.slice().reverse().map((y, i) => [X(y, u + w), y, i === 0 || i === 4 ? 1 : 0])];
  };
  const SEAM = [[62, 74, 1], [70, 88, 1], [64, 98, 1], [68, 112, 1], [60, 126, 1], [57, 142, 1], [52, 124, 1], [55, 112, 1], [49, 102, 1], [54, 90, 1], [52, 78, 1]];
  const down = (x, y, deg, s) => at([[0, 0, 1], [6, -5], [16, -5.4], [24, -1, 1], [15, 4], [6, 4.4]], x, y, deg, s);
  const STUFF = [down(58, 122, 128, 1.05), down(56, 88, -150, 1), down(62, 90, -112, 0.8)];
  CAST.bantal = {
    face: { idle: [104, 118, 126], sit: [105, 132, 126], tired: [110, 144, 116], asleep: [104, 152, 116], boo: [102, 100, 168], down: [76, 164, 78], still: [100, 136, 126] },
    art: () =>
      g('all@102,184',
        g('burst bo@100,112',
          g('q0@100,112', p('', C.far, ...[[-172, 56], [-146, 66], [-119, 62], [-95, 62], [-70, 60], [-46, 66], [-22, 60], [4, 52], [28, 44], [152, 46]].map(([a, l]) => quill(a, l, 10.5, 40)))),
          g('q1@100,112', p('', C.haze, ...[[-184, 50], [-159, 60], [-132, 64], [-107, 56], [-83, 66], [-58, 62], [-33, 62], [-9, 54], [16, 46], [166, 44]].map(([a, l]) => quill(a, l + 5, 7.5, 40))))),
        g('el@56,80', p('', C.moon, [[40, 104, 1], [43, 80], [35, 58, 1], [56, 70], [82, 88, 1], [70, 112, 1]]), p('', C.far, sliver(42, 66, 56, 84, 2))),
        g('er@144,76', p('', C.moon, [[118, 88, 1], [146, 65], [169, 51, 1], [161, 76], [165, 104, 1], [134, 110, 1]]), p('', C.far, sliver(160, 59, 146, 82, 2))),
        g('leak@150,108', p('', C.haze, [[148, 112, 1], [160, 100], [176, 97], [183, 90, 1], [180, 103], [168, 112], [154, 115]]), p('', C.moon, sliver(150, 111, 178, 96, 0.9))),
        g('bag@102,184',
          p('', C.moon, [[52, 78], [72, 74], [100, 77], [126, 72], [148, 74], [161, 96], [169, 128], [167, 158], [163, 182, 1], [134, 184], [100, 182], [68, 185], [40, 184, 1], [34, 158], [33, 128], [41, 98]]),
          p('', C.far, stripe(-0.78, 0.035, 84, 178), stripe(-0.66, 0.012, 80, 180), stripe(-0.4, 0.035, 74, 182), stripe(-0.28, 0.012, 76, 182), stripe(0.02, 0.035, 77, 182), stripe(0.14, 0.012, 75, 182), stripe(0.44, 0.035, 73, 182), stripe(0.56, 0.012, 74, 181), stripe(0.82, 0.035, 80, 178)),
          g('face@110,120',
            p('ck', C.rose, egg(74, 134, 9, 6), egg(148, 131, 9, 6)),
            g('mouth@112,140', line('nb', C.ink, 3, 'M88 138C98 146 126 147 138 134M93 136L91 146M102 139L101 149M112 140L112 150M122 139L124 148M131 134L135 143'),
              p('bo', C.ink, [[76, 130, 1], [87, 141, 1], [93, 131, 1], [103, 143, 1], [110, 132, 1], [119, 142, 1], [126, 129, 1], [136, 139, 1], [150, 125, 1], [147, 153], [139, 167, 1], [131, 160, 1], [123, 172, 1], [113, 162, 1], [103, 172, 1], [94, 161, 1], [87, 166, 1], [79, 150]]),
              line('bo', C.moon, 2.6, 'M98 137L92 163M122 137L128 162')),
            g('b1@90,114', p('open', C.ink, egg(90, 114, 11, 11.6)), p('open p', C.moon, egg(86.6, 115, 2.6), egg(94, 116, 2.6)), p('gl', C.moon, cutOff(90, 114, 11, 11.6, -1, 16, 62))),
            g('b2@130,111', p('open', C.ink, egg(130, 111, 13, 13.4)), p('open p', C.moon, egg(126, 113, 3), egg(134.4, 114, 3)), p('gl', C.moon, cutOff(130, 111, 13, 13.4, 1, 16, 62))),
            p('lid', C.haze, lidOf(90, 114, 11, 11.6, 0.15), lidOf(130, 111, 13, 13.4, 0.2)),
            p('shut', C.ink, lash(90, 114, 11), lash(130, 112, 12))),
          p('hu', C.ink, SEAM), p('hu', C.haze, ...STUFF), p('hu', C.moon, limb([[33, 118], [54, 104], [80, 78]], [7, 7.4, 7], 1)), p('hu', C.haze, limb([[35, 126], [58, 111.6], [86, 83]], [1.1, 1.4, 1.1], 1)), tag(37, 118, 128, 1.1))) +
      pj('fl@80,190', C.rose, [[70, 180], [80, 175], [90, 179], [95, 186], [96, 191], [84, 192], [66, 192], [64, 187]]) +
      pj('fr@131,190', C.rose, [[120, 179], [131, 174], [141, 178], [147, 185], [149, 191], [136, 192], [116, 192], [114, 186]]),
    down: () =>
      p('', C.rose, egg(22, 166, 9, 12, -16), egg(42, 158, 10, 13, 8)) +
      p('', C.far, down(150, 170, -54, 1.6), down(166, 176, -28, 1.4), down(158, 184, -8, 1.5), down(140, 160, -80, 1.2)) + p('', C.haze, down(146, 166, -68, 1.3), down(160, 174, -42, 1.5), down(170, 187, -4, 1.1)) +
      g('br@90,191',
        p('', C.moon, [[6, 191, 1], [13, 176], [30, 169], [40, 159, 1], [56, 160], [80, 149], [106, 150], [124, 158], [144, 156], [160, 150, 1], [156, 166], [162, 178], [170, 191, 1], [130, 189], [90, 192], [46, 189]]),
        p('', C.far, sliver(32, 170, 24, 190, 2, 1), sliver(39, 166, 33, 190, 1, 1), sliver(50, 162, 48, 190, 2.4, 1), sliver(98, 151, 97, 190, 2.4), sliver(106, 152, 106, 190, 1), sliver(155, 154, 150, 164, 1.6)),
        p('', C.ink, [[134, 157, 1], [141, 164, 1], [150, 162, 1], [153, 171, 1], [162, 175, 1], [164, 188, 1], [152, 184, 1], [147, 176, 1], [139, 174, 1]]), p('', C.haze, down(146, 170, 6, 0.9), down(152, 180, -30, 0.9)),
        p('', C.rose, egg(50, 180, 6.4, 4), egg(98, 178, 6.4, 4)), p('', C.ink, lash(62, 171, 9.4, 3.4, 3), lash(86, 170, 10.4, 3.6, 3)), line('', C.ink, 3, 'M66 184C72 181 82 181 88 185'),
        p('', C.moon, limb([[121, 191], [119, 172], [124, 154]], [6.8, 7, 6.6], 1)), p('', C.haze, limb([[113, 190], [111, 172], [116, 152]], [1, 1.3, 1], 1), limb([[129, 190], [127, 172], [131.6, 157]], [1, 1.3, 1], 1))) +
      p('', C.moon, ...tails(123, 156, -78, 1.15)),
    still: () =>
      p('', C.moon, mirror([[100, 88], [66, 89], [37, 82, 1], [41, 106], [39, 137], [41, 168], [37, 191, 1], [66, 187], [100, 188]])) +
      p('', C.far, ...[-48, -24, 0, 24, 48].map((d) => poly([98 + d, 89], [102 + d, 89], [102 + d, 187], [98 + d, 187])), ...[-41, -17, 7, 31].map((d) => box(99.4 + d, 89, 1.2, 98))) +
      p('', C.haze, [[170, 191, 1], [178, 187.4], [190, 187.6], [197, 190.6, 1], [188, 191.8], [178, 192]]) +
      p('hu', C.moon, box(39.6, 128, 120.8, 13)) + p('hu', C.haze, box(39.8, 141, 120.4, 2)),
    css: {
      hurt: `.all{transform:rotate(-2deg)} .bag{--sx:1.015;--sy:.98;~puff 2s} .el{transform:rotate(-8deg);--a:-3deg;~turn 2s} .er{--a:4deg;~turn 2s;--d:-.2s} .leak{--a:8deg;~rock 1.3s} .b1,.b2{~blink 5.6s} .face{--y:1.4px;~bob 2s} .fr{transform:translate(4px,0)}`,
      all: `.burst{transform:scale(.5)} .p{--px:2.4px;--py:2px}`,
      idle: `.bag{--sx:1.025;--sy:.965;~puff 1.6s} .el{--a:-6deg;~turn 1.6s} .er{--a:7deg;~turn 1.6s;--d:-.2s} .leak{--a:10deg;~rock 1.1s} .b1,.b2{~blink 4.9s} .face{--y:2px;~bob 1.6s}`,
      walk: `.all{transform:translate(0,-3px);--a:8deg;~rock .5s} .bag{--sx:1.05;--sy:.94;~puff .25s} .fl{--x:5px;--y:-9px;~step 1s} .fr{--x:5px;--y:-9px;~step 1s;--d:-.5s} .el{--a:8deg;~rock .5s;--d:-.12s} .er{--a:8deg;~rock .5s;--d:-.12s} .leak{--a:22deg;~rock .5s;--d:-.2s}`,
      boo: `.all{transform:translate(0,-5px)} .burst{transform:scale(.95,.93);--a:2deg;~rock .16s} .q0{--sx:1.05;--sy:1.05;~puff .09s} .q1{--sx:.94;--sy:.94;~puff .11s} .bag{transform:scale(1.02,.98)} .el{transform:rotate(10deg) scale(1.1,1.25)} .er{transform:rotate(-8deg) scale(1.1,1.25)} .b1{transform:translate(-8px,-14px) scale(1.45)} .b2{transform:translate(8px,-13px) scale(1.45)} .mouth{transform:translate(-2px,-4px) scale(1.12)} .fl{transform:translate(-10px,-1px) rotate(12deg)} .fr{transform:translate(10px,-1px) rotate(-12deg)} .leak{transform:scale(0)}`,
      sit: `.all{transform:translate(0,7px)} .bag{transform:scale(1.07,.88);--sx:1.02;--sy:.97;~puff 2.2s} .el{transform:translate(-4px,14px) rotate(-10deg)} .er{transform:translate(4px,15px) rotate(11deg)} .fl{transform:translate(-16px,0) scale(.95,1.35)} .fr{transform:translate(12px,0) scale(.95,1.35);--a:-9deg;~tap 2.6s} .b1,.b2{~blink 5.4s} .leak{transform:translate(2px,8px)}`,
      tired: `.bag{transform:skewX(-7deg) scale(1.12,.68);--sy:.95;~puff 1.4s} .el{transform:translate(8px,40px) rotate(-30deg)} .er{transform:translate(14px,43px) rotate(32deg)} .leak{transform:translate(14px,66px) rotate(24deg)} .fl{transform:translate(-12px,0)} .fr{transform:translate(12px,0)}`,
      asleep: `.all{transform:translate(0,6px)} .bag{transform:scale(1.26,.46);--sy:1.09;~puff 2.2s} .el{transform:translate(-11px,63px) rotate(-34deg) scale(.9)} .er{transform:translate(12px,66px) rotate(36deg) scale(.9)} .leak{transform:translate(-20px,6px) rotate(-20deg);--y:-12px;--x:5px;~bob 2.2s} .face{transform:scale(1,1.4)} .fl,.fr{transform:scale(0)}`,
    },
  };
}

// Laci, a chest of drawers. Stomps. Boo: every drawer at once.
{
  const PAW = [[-9, -20], [0, -25], [9, -20], [10, -14], [15, -10], [19, -4], [16, 0, 1], [6, -0.6], [0, 0], [-6, -0.6], [-14, 0, 1], [-17, -4], [-11, -13]];
  const paw = (x, s, i) => g(`paw p${i}@${x},168`, p('', C.lamp, at(PAW, x, 192, 0, s, 1)), p('', C.roof2, sliver(x - 5, 185, x - 5, 192, 1.1), sliver(x + 4, 185, x + 5, 192, 1.1)));
  const sleeve = (s, i) => {
    const X = (v) => 100 + s * v;
    return g(`arm a${i}@${X(58)},148`, p('', C.haze, [[X(50), 142, 1], [X(66), 142], [X(78), 154], [X(82), 170, 1], [X(68), 174, 1], [X(64), 162], [X(50), 158, 1]]), p('', C.roof, [[X(74), 148, 1], [X(63), 159, 1], [X(66), 164, 1], [X(79), 154, 1]]),
      g(`mit m${i}@${X(75)},172`, p('', C.moon, [[X(67), 171, 1], [X(82), 168, 1], [X(86), 178], [X(84), 188], [X(80), 186], [X(77), 191], [X(73), 186], [X(69), 188], [X(66), 182], [X(60), 179], [X(62), 175]])));
  };
  const front = (x, y, w, h) => [[x, y, 1], [x + w * 0.5, y - 0.8], [x + w, y + 0.6, 1], [x + w - 0.8, y + h * 0.5], [x + w + 0.4, y + h, 1], [x + w * 0.45, y + h + 0.7], [x - 0.5, y + h - 0.4, 1], [x + 0.6, y + h * 0.4]];
  CAST.laci = {
    face: { idle: [101, 108, 124], sit: [101, 120, 124], tired: [99, 110, 124], asleep: [101, 121, 124], boo: [100, 88, 158], down: [74, 142, 92], still: [100, 120, 132] },
    art: () =>
      g('body@100,176',
        sleeve(-1, 0), sleeve(1, 1),
        g('low@100,172',
          p('', C.roof2, [[36, 118, 1], [100, 120], [165, 117, 1], [163, 150], [160, 175, 1], [100, 177], [40, 176, 1], [37, 150]]),
          p('hu', C.ink, front(42, 138, 116, 30)),
          g('d3@100,156', p('', C.slip, front(44, 146, 112, 23)), p('', C.lamp, egg(74, 158, 4.6), egg(127, 157, 4.6)), p('', C.roof2, [[98, 153], [103, 153], [102, 159, 1], [104, 164, 1], [97, 164, 1], [99, 159, 1]]))),
        g('maw@100,142', p('', C.ink, [[42, 110, 1], [158, 109, 1], [157, 143, 1], [43, 144, 1]])),
        g('d2@100,142', p('', C.slip, front(44, 117, 112, 23)), p('', C.lamp, egg(58, 129, 4.6), egg(143, 128, 4.6))),
        g('sock nb@110,117', p('', C.haze, [[98, 114.6, 1], [121, 114.4, 1], [122, 130], [121, 141], [130, 146], [138, 151], [138, 161], [126, 163], [111, 157], [101, 146], [98, 130]]), p('', C.roof, [[98, 121, 1], [121.4, 120, 1], [122, 126, 1], [98, 127, 1]], [[98, 133, 1], [121.8, 132, 1], [121.4, 138, 1], [99, 140, 1]], [[129, 145.6, 1], [138, 151], [138, 161], [125, 163, 1]])),
        g('wag bo@84,126', p('', C.haze, [[66, 128, 1], [80, 104], [106, 96], [128, 104], [146, 106], [162, 92], [180, 86], [190, 96], [184, 110], [164, 126], [140, 132], [118, 128], [104, 126], [98, 138, 1]]),
          p('', C.roof, [[74, 113, 1], [81, 103.4, 1], [101, 129, 1], [98, 138, 1]], [[99, 97, 1], [108, 96, 1], [115, 127.6, 1], [106, 126, 1]], [[128, 104, 1], [137, 106.4, 1], [139, 132, 1], [128, 130.6, 1]], [[166, 90, 1], [180, 86], [190, 96], [184, 110], [176, 118, 1]])),
        g('up@100,116',
          p('bo', C.moon, front(48, 108, 17, 16), front(67, 108, 16, 19), front(85, 108, 17, 15), front(104, 108, 16, 20), front(122, 108, 17, 16), front(141, 108, 13, 18)),
          p('', C.roof2, [[36, 76, 1], [164, 74, 1], [165, 113, 1], [100, 115], [36, 114, 1]]),
          g('d0@70,96', p('', C.slip, front(44, 84, 52, 25)), eye('open', 70, 97, 11, 11, 5, p('gl', C.rose, cutOff(70, 97, 11, 11, -1))), p('lid', C.rose, lidOf(70, 97, 11, 11, 0.15)), p('shut', C.ink, lash(70, 97, 10))),
          g('d1@130,96', p('', C.slip, front(104, 83, 52, 25)), eye('open', 131, 96, 12.4, 12, 5.6, p('gl', C.rose, cutOff(131, 96, 12.4, 12, 1))), p('lid', C.rose, lidOf(131, 96, 12.4, 12, 0.2)), p('shut', C.ink, lash(131, 96, 11))),
          p('hu', C.moon, [[137, 74, 1], [153, 74, 1], [166, 92, 1], [166.4, 112, 1]]), tag(163, 102, 14, 1.15),
          g('lidtop@30,76', p('', C.roof, [[27, 68, 1], [100, 64], [173, 66, 1], [170, 78, 1], [100, 80], [30, 79, 1]]), p('hu', C.ink, [[116, 63, 1], [121, 69, 1], [117, 73, 1], [123, 80, 1], [120, 80.4, 1], [113, 73.6, 1], [117, 69, 1], [112, 63.4, 1]]), p('', C.moon, [[52, 67, 1], [80, 66, 1], [82, 71, 1], [74, 74, 1], [66, 71, 1], [58, 75, 1], [51, 71, 1]])))) +
      g('feet@100,180', paw(56, 1, 0), paw(144, 1, 1)),
    down: () =>
      p('', C.lamp, at(PAW, 22, 176, 74, 0.9), at(PAW, 177, 178, -80, 0.9)) + p('', C.roof2, at(sliver(-5, -7, -5, 0, 1.1), 22, 176, 74, 0.9), at(sliver(5, -7, 5, 0, 1.1), 22, 176, 74, 0.9), at(sliver(-5, -7, -5, 0, 1.1), 177, 178, -80, 0.9), at(sliver(5, -7, 5, 0, 1.1), 177, 178, -80, 0.9)) +
      put('translate(100 190) rotate(-4) skewX(22) scale(.98 .74) translate(-100 -176)',
        p('', C.roof2, [[36, 76, 1], [164, 74, 1], [163, 130], [160, 175, 1], [100, 177], [40, 176, 1], [37, 130]]), p('', C.ink, front(43, 112, 114, 32), front(44, 146, 112, 27)),
        p('', C.slip, at(front(-26, -12.5, 52, 25), 70, 98, -5), at(front(-26, -12.5, 52, 25), 130, 99, 6), at(front(-56, -11.5, 112, 23), 98, 135, -4)), p('', C.lamp, at(egg(-42, 0, 4.6), 98, 135, -4), at(egg(43, 0, 4.6), 98, 135, -4)),
        g('br@100,98', p('', C.ink, at(lash(0, 0, 11, 5.4, 3), 70, 98, -5), at(lash(0, 0, 12, 5.8, 3), 130, 98, 6)))) +
      put('translate(94 110) rotate(-1.5) translate(-100 -72)', p('', C.roof, [[27, 68, 1], [100, 64], [173, 66, 1], [170, 78, 1], [100, 80], [30, 79, 1]]), p('', C.ink, [[116, 63, 1], [121, 69, 1], [117, 73, 1], [123, 80, 1], [120, 80.4, 1], [113, 73.6, 1], [117, 69, 1], [112, 63.4, 1]]), p('', C.moon, [[137, 62, 1], [151, 62, 1], [152, 83, 1], [137, 83, 1]], ...tails(145, 64, -58, 1.15))) +
      p('', C.haze, [[72, 140, 1], [92, 139, 1], [95, 152], [94, 164], [104, 171], [116, 176], [117, 188], [104, 191.6], [88, 188], [76, 176], [73, 158]]) + p('', C.roof, [[72.4, 146, 1], [93.6, 145, 1], [95, 152], [73, 153, 1]], [[73.6, 160, 1], [94.4, 158, 1], [94, 164, 1], [75, 168, 1]], [[106, 171.6, 1], [116, 176], [117, 188], [102, 191.4, 1]]) +
      p('', C.roof2, at(front(-31, -13, 62, 24), 152, 180, 3)) + p('', C.slip, at(front(-28, -10, 56, 19), 152, 180, 3)) + p('', C.lamp, egg(139, 180, 3.8), egg(165, 182, 3.8)),
    still: () =>
      p('', C.roof2, box(36, 78, 128, 106), poly([40, 184], [58, 184], [54, 192], [43, 192]), poly([160, 184], [142, 184], [146, 192], [157, 192])) + p('', C.roof, poly([28, 66], [172, 66], [168, 79], [32, 79])) +
      p('', C.slip, box(44, 86, 52, 24), box(104, 86, 52, 24), box(44, 117, 112, 26), box(44, 150, 112, 26)) + p('', C.lamp, ...[[70, 98], [130, 98], [70, 130], [130, 130], [70, 163], [130, 163]].map(([x, y]) => disc(x, y, 3.6))) +
      p('', C.haze, box(112, 56, 36, 10)) + p('', C.roof, box(118, 56, 4, 10), box(126, 56, 4, 10)) + p('hu', C.moon, poly([140, 79], [154, 79], [164, 94], [164, 113])),
    css: {
      hurt: `.body{transform:rotate(-1.5deg)} .d2{--y:2px;~bob 2s} .sock{--a:3deg;~rock 2s} .up{--y:-1.4px;~bob 2s} .eye{~blink 6s} .a0{transform:translate(0,-2px);--a:3deg;~rock 2.3s} .a1{transform:translate(0,-4px) rotate(-8deg);--a:-3deg;~rock 2.3s} .p1{transform:translate(4px,0)}`,
      flag: `.d3{transform:translate(-3px,8px) rotate(5deg)}`,
      all: `.wag{transform:scale(.3)}`,
      idle: `.d2{--y:3px;~bob 1.8s} .sock{--a:4deg;~rock 1.8s} .up{--y:-1.6px;~bob 1.8s} .eye{~blink 5.7s} .a0{transform:translate(0,-2px);--a:5deg;~rock 2.1s} .a1{transform:translate(0,-2px);--a:-5deg;~rock 2.1s} .lidtop{--a:-1.4deg;~tap 2.9s}`,
      walk: `.body{--a:5deg;~rock .55s} .p0{--a:0deg;--x:4px;--y:-12px;~step 1.1s} .p1{--x:4px;--y:-12px;~step 1.1s;--d:-.55s} .d2{--y:7px;~bob .275s} .up{--y:-4px;~bob .275s} .lidtop{--a:-6deg;~turn .275s} .sock{--a:16deg;~rock .55s} .a0{transform:translate(0,-9px);--a:16deg;~rock .55s} .a1{transform:translate(0,-9px);--a:16deg;~rock .55s}`,
      boo: `.body{transform:scale(.88,.95)} .wag{transform:none;--a:8deg;~rock .12s} .up{transform:translate(0,-38px) rotate(-3deg);--a:2deg;~rock .12s} .lidtop{transform:translate(2px,-2px) rotate(-7deg);--a:-3deg;~turn .1s} .maw{transform:translate(0,2px) scale(.98,2.1)} .d2{transform:translate(0,13px) scale(1.12,1.05);--y:3px;~bob .1s} .d0{transform:translate(-10px,2px) scale(1.14)} .d1{transform:translate(10px,2px) scale(1.14)} .eye{transform:scale(1.35)} .a0{transform:translate(0,-22px) rotate(106deg) scale(1.18);--a:9deg;~rock .13s} .a1{transform:translate(0,-22px) rotate(-106deg) scale(1.18);--a:-9deg;~rock .13s} .p0{transform:translate(-8px,0) scale(1.15,1)} .p1{transform:translate(8px,0) scale(1.15,1)}`,
      sit: `.body{transform:translate(0,12px);--sy:.99;~puff 2.4s} .p0{transform:translate(-6px,-1px) rotate(8deg) scale(1.1)} .p1{transform:translate(6px,-1px) rotate(-8deg) scale(1.1);--a:-9deg;~tap 2.4s} .d2{--y:2px;~bob 2.4s} .a0{transform:translate(0,-13px) rotate(-8deg)} .a1{transform:translate(0,-13px) rotate(8deg)} .eye{~blink 5.2s}`,
      tired: `.body{transform:rotate(-3deg)} .up{--y:3px;~bob 1.4s} .d2{transform:translate(0,14px) rotate(4deg) scale(1.04,1);--y:3px;~bob 1.4s} .sock{transform:translate(0,2px) scale(1,1.25);--a:5deg;~rock 1.4s} .d0{transform:translate(0,3px) rotate(-3deg)} .d1{transform:translate(0,4px) rotate(5deg)} .d3{transform:translate(0,3px) rotate(-2deg)} .lidtop{transform:rotate(3deg)}`,
      asleep: `.body{transform:translate(0,12px)} .p0{transform:translate(-6px,-1px) rotate(8deg) scale(1.1)} .p1{transform:translate(6px,-1px) rotate(-8deg) scale(1.1)} .d2{--y:8px;~bob 2.3s} .up{--y:-2px;~bob 2.3s} .sock{transform:scale(1,1.1);--sy:.86;~puff 2.3s} .a0{transform:translate(0,-13px) rotate(-8deg)} .a1{transform:translate(0,-13px) rotate(8deg)}`,
    },
  };
}

// Akar, a pot plant. Straight on, on too many roots. Boo: stands up, and up, and the crack was a mouth.
{
  // A split leaf pointing up from 0,0. cuts: how deep the splits go.
  const leaf = (len, w, x, y, deg, s = 1) => at([[0, 2, 1], [-w * 0.5, -len * 0.08], [-w * 0.98, -len * 0.26, 1], [-w * 0.3, -len * 0.3, 1], [-w * 1.04, -len * 0.5, 1], [-w * 0.26, -len * 0.5, 1], [-w * 0.8, -len * 0.74, 1], [-w * 0.2, -len * 0.68, 1], [-w * 0.34, -len * 0.92], [0, -len, 1],
    [w * 0.4, -len * 0.9], [w * 0.22, -len * 0.7, 1], [w * 0.86, -len * 0.7, 1], [w * 0.3, -len * 0.5, 1], [w * 1.06, -len * 0.46, 1], [w * 0.32, -len * 0.28, 1], [w * 0.92, -len * 0.2, 1], [w * 0.46, -len * 0.04]], x, y, deg, s);
  // What is left of the leaf that got torn.
  const STUMP = [[0, 2, 1], [-12, -6], [-24, -20, 1], [-8, -23, 1], [-25, -38, 1], [-9, -36, 1], [-13, -47, 1], [-4, -40, 1], [1, -52, 1], [5, -38, 1], [14, -44, 1], [9, -22, 1], [23, -15, 1], [11, -3]];
  const GAP = [[96, 106, 1], [102, 114, 1], [96, 119, 1], [101, 128, 1], [96, 134, 1], [99, 143, 1], [92.6, 134, 1], [96.4, 128, 1], [91.6, 119, 1], [96.6, 114, 1], [90, 106, 1]];
  const vein = (len, x, y, deg) => at(sliver(0, 6, 0, -len * 0.86, 1.5, 1.4), x, y, deg);
  const frond = (cls, x, y, deg, len, w, fill, v = C.lamp) => g(`fr ${cls}@${x},${y}`, p('', fill, leaf(len, w, x, y, deg)), p('', v, vein(len, x, y, deg)));
  const root = (i, fill, pts, w) => pj(`rt t${i}@${pts[0][0]},${pts[0][1]}`, fill, limb(pts, w));
  CAST.akar = {
    face: { idle: [101, 116, 92], sit: [101, 138, 92], tired: [102, 132, 92], asleep: [101, 141, 92], boo: [98, 88, 124], down: [104, 148, 90], still: [100, 120, 98] },
    art: () =>
      g('up@102,164',
        frond('h1', 86, 100, -42, 74, 24, C.leaf2, C.leaf), g('fr h2@120,98', p('nh', C.leaf2, leaf(76, 25, 120, 98, 40)), p('nh', C.leaf, vein(76, 120, 98, 40)), p('hu', C.leaf2, at(STUMP, 120, 98, 40)), p('hu', C.leaf, at(sliver(0, 6, 1, -40, 1.6, 1), 120, 98, 40))), frond('h3', 102, 102, -3, 90, 29, C.leaf)) +
      g('roots@102,160',
        root(0, C.rose, [[84, 154], [70, 166], [62, 178], [44, 189], [32, 187]], [6, 5, 4.4, 3.4, 1.4]),
        root(1, C.rose, [[122, 154], [138, 164], [140, 178], [158, 189], [172, 185]], [6, 5, 4.4, 3.4, 1.4]),
        root(2, C.moon, [[92, 156], [84, 172], [90, 184], [76, 190], [64, 189]], [6.4, 5, 4.4, 3, 1.4]),
        root(3, C.moon, [[114, 156], [124, 170], [116, 182], [132, 190], [146, 189]], [6.4, 5, 4.4, 3, 1.4]),
        root(4, C.moon, [[102, 156], [98, 172], [106, 182], [102, 190], [112, 190]], [6.4, 5.4, 4.4, 3, 1.6])) +
      g('pot@102,164',
        g('hl@74,108', p('', C.leaf, leaf(58, 21, 72, 108, -98)), p('', C.lamp, vein(58, 72, 108, -98))),
        g('hr@132,106', p('', C.leaf, leaf(60, 21, 132, 106, 94)), p('', C.lamp, vein(60, 132, 106, 94))),
        g('maw@102,142', p('', C.ink, [[76, 134, 1], [130, 132, 1], [126, 156, 1], [80, 157, 1]])),
        g('bot@102,162', p('', C.roof, [[74, 144, 1], [83, 140, 1], [89, 147, 1], [98, 141, 1], [106, 149, 1], [114, 141, 1], [121, 146, 1], [131, 139, 1], [127, 164, 1], [102, 166], [79, 165, 1]]), p('', C.roof2, [[122, 145, 1], [131, 139, 1], [127, 164, 1], [116, 165, 1]])),
        g('cap@74,140',
          p('', C.roof, [[68, 104, 1], [137, 102, 1], [131, 137.6, 1], [121, 144.6, 1], [114, 139.6, 1], [106, 147.6, 1], [98, 139.6, 1], [89, 145.6, 1], [83, 138.6, 1], [73.8, 142.6, 1]]),
          p('', C.roof2, [[125, 102, 1], [137, 102, 1], [131, 137.6, 1], [121, 144.6, 1]]),
          p('', C.roof, [[62, 95, 1], [102, 92], [143, 93, 1], [141, 107, 1], [102, 109], [64, 108, 1]]),
          p('', C.roof2, [[64, 108, 1], [102, 109], [141, 107, 1], [136, 111, 1], [102, 113], [69, 112, 1]]),
          p('', C.ink, [[112, 93, 1], [118, 100, 1], [113, 105, 1], [119, 115, 1], [116, 105.4, 1], [122, 100, 1], [116, 93, 1]]),
          p('hu', C.ink, GAP),
          g('eyes@98,125', eye('open', 88, 125, 9, 9.6, 4.4), eye('open', 109, 125, 7.6, 8, 3.8), p('lid', C.roof2, lidOf(88, 125, 9, 9.6, 0.15), lidOf(109, 125, 7.6, 8, 0.2)), p('shut', C.ink, lash(88, 125, 8), lash(109, 125, 7)), p('gl', C.roof2, cutOff(88, 125, 9, 9.6, -1), cutOff(109, 125, 7.6, 8, 1))),
          p('hu', C.moon, [[60.6, 97, 1], [102, 91], [143.6, 90, 1], [143, 103, 1], [102, 105], [62, 111, 1]]), tag(63, 104, 172, 1.15))),
    down: () =>
      p('', C.leaf2, leaf(62, 21, 80, 140, -66), leaf(62, 18, 80, 172, -98)) + p('', C.leaf, vein(62, 80, 140, -66), vein(62, 80, 172, -98)) +
      p('', C.rose, limb([[132, 132], [152, 124], [168, 140], [172, 164], [190, 184]], [6, 5, 4.4, 3.4, 1.4]), limb([[132, 172], [148, 184], [166, 182], [180, 191]], [6, 5, 4, 1.4])) + p('', C.moon, limb([[134, 146], [154, 146], [160, 166], [176, 176]], [6.4, 5, 4, 1.4]), limb([[134, 160], [150, 166], [154, 182], [172, 190]], [6.4, 5, 4, 1.4])) +
      p('', C.leaf, leaf(74, 24, 82, 156, -84)) + p('', C.lamp, vein(74, 82, 156, -84)) +
      put('translate(105 149) rotate(-96) scale(.98) translate(-102 -130)',
        g('br@102,130', p('', C.ink, [[76, 134, 1], [130, 132, 1], [126, 156, 1], [80, 157, 1]]),
          put('translate(3 5) rotate(5 102 160)', p('', C.roof, [[74, 144, 1], [83, 140, 1], [89, 147, 1], [98, 141, 1], [106, 149, 1], [114, 141, 1], [121, 146, 1], [131, 139, 1], [127, 164, 1], [102, 166], [79, 165, 1]]), p('', C.roof2, [[122, 145, 1], [131, 139, 1], [127, 164, 1], [116, 165, 1]])),
          p('', C.roof, [[68, 104, 1], [137, 102, 1], [131, 137.6, 1], [121, 144.6, 1], [114, 139.6, 1], [106, 147.6, 1], [98, 139.6, 1], [89, 145.6, 1], [83, 138.6, 1], [73.8, 142.6, 1]]), p('', C.roof2, [[125, 102, 1], [137, 102, 1], [131, 137.6, 1], [121, 144.6, 1]], [[64, 108, 1], [102, 109], [141, 107, 1], [136, 111, 1], [102, 113], [69, 112, 1]]),
          p('', C.roof, [[62, 95, 1], [102, 92], [143, 93, 1], [141, 107, 1], [102, 109], [64, 108, 1]]), p('', C.ink, GAP, lash(82, 125, 8), lash(111, 125, 8)),
          p('', C.moon, [[60.6, 97, 1], [102, 91], [143.6, 90, 1], [143, 103, 1], [102, 105], [62, 111, 1]]))) +
      p('', C.moon, ...tails(70, 112, -66, 1.1)) + p('', C.roof2, [[34, 191.6, 1], [44, 186], [56, 188], [64, 183], [72, 191.6, 1]]),
    still: () =>
      p('', C.leaf2, leaf(74, 24, 90, 112, -34), leaf(74, 24, 110, 112, 34)) + p('', C.leaf, leaf(88, 28, 100, 112, 0)) + p('', C.leaf2, at(sliver(0, 6, 0, -76, 1.5), 100, 112)) +
      p('', C.roof, poly([68, 118], [132, 118], [126, 185], [74, 185])) + p('', C.roof2, poly([118, 118], [132, 118], [126, 185], [115, 185]), box(66, 118, 68, 4), poly([64, 185], [136, 185], [130, 192], [70, 192])) + p('', C.roof, box(60, 104, 80, 14)) +
      p('hu', C.moon, box(60, 104, 80, 14)),
    css: {
      hurt: `.h1{--a:2.4deg;~rock 2.6s} .h2{transform:rotate(12deg);--a:-2deg;~rock 2.2s} .h3{transform:rotate(-3deg);--a:2deg;~rock 3s} .hl{transform:rotate(6deg);--a:4deg;~rock 2.2s} .hr{transform:rotate(-6deg);--a:-4deg;~rock 2.5s} .pot,.up{--y:-1.4px;~bob 2.2s} .eyes{~blink 6s} .t1{--a:-3deg;~turn 1.9s}`,
      all: `.p{--px:2.2px;--py:2.8px}`,
      idle: `.h1{--a:4deg;~rock 2.3s} .h2{--a:-4deg;~rock 2.7s} .h3{--a:3deg;~rock 3.1s} .hl{--a:7deg;~rock 1.9s} .hr{--a:-7deg;~rock 2.2s} .pot,.up{--y:-2px;~bob 1.9s} .eyes{~blink 5.5s} .t0{--a:4deg;~turn 1.9s} .t1{--a:-4deg;~turn 1.5s}`,
      walk: `.pot,.up{--a:3deg;~rock .5s} .rt{--x:7px;--y:-9px;~step .7s} .t1{--d:-.35s} .t2{--d:-.17s} .t3{--d:-.52s} .t4{--d:-.6s} .h1,.h2,.h3{transform:rotate(-8deg);--a:7deg;~rock .5s;--d:-.12s} .hl{--a:16deg;~rock .5s} .hr{--a:16deg;~rock .5s}`,
      boo: `.pot{transform:translate(0,-24px)} .up{transform:translate(0,-38px)} .roots{transform:translate(0,-23px) scale(1.12,1.7)} .rt{--a:5deg;~rock .14s} .t1,.t2{--d:-.07s} .cap{transform:translate(0,-16px) rotate(-13deg)} .maw{transform:translate(0,-6px) scale(1,1.4)} .eyes{transform:scale(1.5)} .hl{transform:translate(-2px,8px) rotate(-14deg) scale(1.16);--a:9deg;~rock .13s} .hr{transform:translate(0,4px) rotate(16deg) scale(1.1);--a:-9deg;~rock .13s} .h1{transform:rotate(-22deg) scale(1);--a:4deg;~rock .12s} .h2{transform:translate(0,-6px) rotate(18deg) scale(1);--a:-4deg;~rock .12s} .h3{transform:rotate(-4deg) scale(1.2,.66)}`,
      sit: `.pot,.up{transform:translate(0,22px);--y:-1.5px;~bob 2.3s} .roots{transform:translate(0,14px) scale(1.06,.62)} .hl{transform:rotate(-24deg)} .hr{transform:rotate(26deg);--a:6deg;~rock 2.3s} .t3{--a:-9deg;~turn 1.1s} .eyes{~blink 5s} .h1{--a:3deg;~rock 2.9s} .h2{--a:-3deg;~rock 2.5s}`,
      tired: `.pot,.up{transform:translate(0,16px) rotate(3deg)} .roots{transform:translate(0,10px) scale(1.12,.72)} .h1{transform:rotate(-62deg) scale(.96);--a:3deg;~rock 1.5s} .h2{transform:rotate(66deg) scale(.96);--a:-3deg;~rock 1.5s} .h3{transform:rotate(38deg) scale(.92,.86);--a:3deg;~rock 1.5s} .hl{transform:rotate(-56deg)} .hr{transform:rotate(58deg)}`,
      asleep: `.pot,.up{transform:translate(0,24px)} .roots{transform:translate(0,14px) scale(1.06,.58)} .h1{transform:rotate(-40deg) scale(.9)} .h2{transform:rotate(46deg) scale(.9)} .h3{transform:rotate(-20deg) scale(.95,.8)} .hl{transform:rotate(-70deg)} .hr{transform:rotate(70deg)} .pot{--sy:1.02;~puff 2.2s} .h1,.h2,.h3{--a:3deg;~rock 2.2s}`,
    },
  };
}

// ---------- motion ----------
const KEYS = {
  rock: 'from{rotate:calc(var(--a)*-1)}to{rotate:var(--a)}',
  turn: 'from{rotate:0deg}to{rotate:var(--a)}',
  tap: '0%,70%,100%{translate:0 0;rotate:0deg}78%,92%{translate:0 var(--y);rotate:var(--a)}85%{translate:0 0;rotate:0deg}',
  bob: 'from{translate:0 0}to{translate:var(--x) var(--y)}',
  sway: 'from{translate:calc(var(--x)*-1) 0}to{translate:var(--x) 0}',
  puff: 'from{scale:1 1}to{scale:var(--sx) var(--sy)}',
  step: '0%{translate:var(--x) 0}50%{translate:calc(var(--x)*-1) 0}72%{translate:calc(var(--x)*-.3) var(--y)}88%{translate:var(--x) calc(var(--y)*.5)}100%{translate:var(--x) 0}',
  kick: '0%,50%,100%{rotate:0deg}25%{rotate:var(--a)}75%{rotate:calc(var(--a)*-.13)}',
  spin: 'from{rotate:0deg}to{rotate:360deg}',
  blink: '0%,94%,100%{scale:1 1}97%{scale:1.06 .08}',
  hop: '0%,100%{translate:0 0;scale:1.07 .9;rotate:3deg}14%{translate:0 0;scale:.94 1.06;rotate:0deg}50%{translate:0 -12px;scale:.97 1.04;rotate:-4deg}86%{translate:0 0;scale:.97 1.04;rotate:1deg}',
  flare: '0%,100%{scale:1.1 .97}20%{scale:.94 1.02}60%{scale:1.02 1}78%{scale:1.3 .96}',
  // Kipas with a bent blade: five catches to the turn.
  tick: '0%{rotate:0deg}14%{rotate:80deg}20%{rotate:72deg}34%{rotate:152deg}40%{rotate:144deg}54%{rotate:224deg}60%{rotate:216deg}74%{rotate:296deg}80%{rotate:288deg}94%{rotate:368deg}100%{rotate:360deg}',
  drop: '0%{scale:1 1.12;translate:0 -7px}45%{scale:1.05 .88;translate:0 0}72%{scale:.99 1.02}100%{scale:1 1}',
  pop: '0%{scale:1 1}22%{scale:1.05 .82}52%{scale:.95 1.015}76%{scale:1.015 .985}100%{scale:1 1}',
};
const ONEWAY = { tick: 1, tap: 1, step: 1, kick: 1, spin: 'linear', blink: 1, hop: 1, flare: 1 };

// The creature css above is shorthand: "~rock .4s" is an endless loop, and each block belongs to one pose.
function sheet(id, css) {
  const anim = (_, list) => 'animation:' + list.split(',').map((a) => {
    const [name, dur] = a.trim().split(/\s+/);
    return `${id}-${name} ${dur} ${ONEWAY[name] === 'linear' ? 'linear' : 'ease-in-out'} var(--d) infinite${ONEWAY[name] ? '' : ' alternate'}`;
  }).join(',');
  const scope = (block, pre) => block.replace(/~([^;}]+)/g, anim).replace(/([^{}]+)\{/g, (_, sel) => sel.split(',').map((s) => `${pre} ${s.trim()}`).join(',') + '{');
  const M = `#${id}`, at = (pose) => `${M}[data-pose=${pose}]`;
  let out = Object.entries(KEYS).map(([k, v]) => `@keyframes ${id}-${k}{${v}}`).join('');
  out += `${M} .j{--a:0deg;--x:0px;--y:0px;--sx:1;--sy:1;--d:0s;transition:transform .34s cubic-bezier(.3,1.45,.5,1)}`
    + `${at('boo')} .j,${at('half')} .j{transition:transform .3s cubic-bezier(.2,1.5,.4,1) .06s}${at('asleep')} .j,${at('tired')} .j{transition:transform .6s cubic-bezier(.4,0,.3,1)}`
    + `${M} .p{translate:calc(var(--lx,0)*var(--px,3px)) calc(var(--ly,0)*var(--py,3px));transition:translate .16s ease-out}`
    + `${M} .turn{transform-origin:100px 100px;transition:transform .18s ease-in-out}${M}[data-left] .turn{transform:scaleX(-1)}`
    + `${M} .lid,${M} .shut,${M} .bo{visibility:hidden}${at('tired')} .lid,${at('asleep')} .shut,${at('boo')} .bo,${at('half')} .bo{visibility:visible}${at('asleep')} .open,${at('boo')} .nb,${at('half')} .nb{visibility:hidden}`
    // The swap to the big fright waits for the crouch, so a mouth never opens in a small body.
    + `${at('boo')} .bo,${at('boo')} .nb,${at('half')} .bo,${at('half')} .nb{transition:visibility 0s .1s}${at('boo')} .j.bo,${at('boo')} .j.nb,${at('half')} .j.bo,${at('half')} .j.nb{transition:visibility 0s .1s,transform .3s cubic-bezier(.2,1.5,.4,1) .06s}${M} .p{transform-box:fill-box;transform-origin:center}${at('boo')} .p{transform:scale(.68)}`;
  // hu: only when hurt. nh: only when whole. gl: the glare, for a fright and for going back out hurt. They follow the group they sit in.
  out += `${M} .hu,${M} .gl,${M}[data-hurt] .nh{visibility:hidden}${M}[data-hurt] .hu,${at('boo')} .gl,${at('half')} .gl,${at('hurt')} .gl{visibility:inherit}${at('down')} .live,${at('still')} .live{display:none}`
    + scope('.tag{--a:5deg;~rock 1.4s} .br{--sy:1.025;~puff 2.9s}', M) + scope('.tag{--a:17deg;~rock .4s}', at('walk')) + scope('.tag{--a:15deg;~rock .1s}', at('boo'));
  out += scope(css.all, M);
  for (const pose of POSES) if (css[pose]) out += scope(css[pose], at(pose));
  if (css.flag) out += scope(css.flag, `${M}[data-hurt]`);
  if (css.flagboo) out += scope(css.flagboo, `${M}[data-hurt][data-pose=boo]`);
  out += `${at('boo')} .pop,${at('half')} .pop{animation:${id}-pop .5s ease-out 1}${at('down')} .pop{animation:${id}-drop .42s ease-out 1}`
    + `${M}[data-still] *{transition:none!important;animation-play-state:paused!important}`;
  return out;
}

const POSES = ['idle', 'sit', 'walk', 'hurt', 'half', 'boo', 'tired', 'asleep', 'down', 'still'];
export const MONSTER_IDS = Object.keys(CAST);
let copies = 0;

/**
 * One creature. `el` is an svg with viewBox 0 0 200 200, feet at y=192, centred on x=100, facing right.
 * pose(name): sit, idle, walk, boo, half (payung; others treat it as boo), tired, asleep,
 *   hurt (standing, damaged), down (out for the night), still (an ordinary object: no face, no motion).
 * hurt(bool): put the damage on whatever pose it is in, and keep it there through pose changes.
 * face(bool): crop to a square round the face, for a small portrait, and back. Follows the pose and the flip.
 * flip(bool): face left. lookAt(dx, dy): -1..1 in screen directions, whichever way it faces. destroy(): remove it.
 */
export function createMonster(id, { reduced = false } = {}) {
  const kind = CAST[id];
  if (!kind) throw new Error(`No such creature: ${id}`);
  const uid = `ronda-${id}-${++copies}`;
  const holder = document.createElement('div');
  holder.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" aria-hidden="true" focusable="false" style="overflow:visible"><style>${sheet(uid, kind.css)}</style>`
    + `<g id="${uid}" data-pose="idle"${reduced ? ' data-still=""' : ''}><g class="turn"><g class="pop" style="transform-origin:100px 192px"><g class="live">${kind.art()}</g><g class="scene"></g></g></g></g></svg>`;
  const el = holder.firstElementChild, scene = holder.querySelector('.scene'), root = el.querySelector(`#${uid}`);
  const joints = [...root.querySelectorAll('.j:not(.rotor)')];
  let name = 'idle', left = false, hurt = false, close = false, look = [0, 0], easing = [];

  // Loops stop and start mid-swing. Measure each joint before and after the change and glide across the gap.
  const nums = (v, rest) => { const n = (v && v !== 'none' ? v : '').split(' ').map(parseFloat).filter(Number.isFinite); return n.length ? [n[0], n[1] ?? (rest ? n[0] : 0)] : [rest, rest]; };
  const read = () => joints.map((j) => { const s = getComputedStyle(j); return [nums(s.translate, 0), nums(s.rotate, 0)[0], nums(s.scale, 1)]; });
  const swap = (next) => {
    // down and still are pictures of their own: they take the living drawing's place.
    scene.innerHTML = kind[next] ? kind[next]() : '';
    if (reduced || !el.isConnected || kind[next]) { easing.forEach((a) => a.cancel()); easing = []; root.dataset.pose = next; return; }
    const was = read();
    easing.forEach((a) => a.cancel());
    root.dataset.pose = next;
    const now = read();
    easing = joints.flatMap((j, i) => {
      const [t0, r0, s0] = was[i], [t1, r1, s1] = now[i], from = {};
      const dx = t0[0] - t1[0], dy = t0[1] - t1[1], sx = s0[0] / s1[0], sy = s0[1] / s1[1];
      if (Math.abs(dx) + Math.abs(dy) > 0.2) from.translate = [`${dx}px ${dy}px`, '0px 0px'];
      if (Math.abs(r0 - r1) > 0.2) from.rotate = [`${r0 - r1}deg`, '0deg'];
      if (Math.abs(sx - 1) + Math.abs(sy - 1) > 0.01 && Number.isFinite(sx * sy)) from.scale = [`${sx} ${sy}`, '1 1'];
      return Object.keys(from).length ? [j.animate(from, { duration: 260, easing: 'ease-out', composite: 'add' })] : [];
    });
  };
  const aim = () => {
    root.style.setProperty('--lx', left ? -look[0] : look[0]);
    root.style.setProperty('--ly', look[1]);
  };
  const mark = () => root.toggleAttribute('data-hurt', hurt || name === 'hurt');
  const frame = () => {
    const [x, y, size] = kind.face[name] || kind.face.idle;
    el.setAttribute('viewBox', close ? `${n1((left ? 200 - x : x) - size / 2)} ${n1(y - size / 2)} ${size} ${size}` : '0 0 200 200');
    el.style.overflow = close ? 'hidden' : 'visible';
  };
  const clamp = (v) => Math.max(-1, Math.min(1, Number(v) || 0));

  return {
    el,
    pose(next) {
      if (!POSES.includes(next)) next = 'idle';
      if (next === 'half' && !kind.css.half) next = 'boo';
      if (next !== name) { name = next; swap(next); mark(); frame(); }
    },
    flip(on) { left = !!on; root.toggleAttribute('data-left', left); aim(); frame(); },
    hurt(on) { hurt = !!on; mark(); },
    face(on) { close = !!on; frame(); },
    lookAt(dx, dy) { const x = clamp(dx), y = clamp(dy), l = Math.max(1, Math.hypot(x, y)); look = [x / l, y / l]; aim(); },
    destroy() { easing.forEach((a) => a.cancel()); easing = []; el.remove(); },
  };
}
