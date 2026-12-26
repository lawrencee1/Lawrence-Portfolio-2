// Ronda: the night watch, drawn as cut paper.
//
// How a creature is built
//   Every shape is a list of points run through cut(), which draws a slightly uneven knife curve.
//   A third value of 1 on a point makes it a sharp corner. All coordinates are in the 200 x 200 viewBox.
//   g('name@x,y', ...) is a joint: a group that turns around x,y.
//   Poses set `transform` on joints (with a transition, so any pose can interrupt any other).
//   Loops animate `translate`, `rotate` and `scale`, which stack on top of the pose.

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
/** An eye: white of the eye plus a pupil that follows lookAt. */
const eye = (cls, x, y, rx, ry, pr, fill = C.moon) => g(`eye ${cls}@${x},${y}`, p('', fill, egg(x, y, rx, ry)), p('p', C.ink, egg(x + rx * 0.2, y + ry * 0.06, pr, pr * 1.12)));
/** Closed eyes: soft downward arcs. */
const lash = (x, y, w, h = w * 0.45, t = 2.6) => [[x - w, y - 1, 1], [x, y + h + t * 0.5], [x + w, y - 1, 1], [x + w - 1, y - t, 1], [x, y + h - t], [x - w + 1, y - t, 1]];

// ---------- the eight ----------
const CAST = {};

// Gorden, a curtain. Glides; the feet do all the work. Boo: throws itself open, and the dark is behind it.
{
  const foot = (x, y, s, fill, i) => pj(`ft f${i}@${x},${y - 14}`, fill, at([
    [-3.6, -26, 1], [3.6, -26, 1], [3.8, -11], [8, -7.4], [11, -10], [14.6, -8.6], [14.4, -5], [15.6, -2.6], [13.4, 0], [6, 0], [0, -1], [-6, 0], [-8, -4], [-4.4, -11]], x, y, 0, s));
  CAST.gorden = {
    art: () =>
      g('feet@100,192', foot(53, 192, 1, C.rose, 0), foot(69, 191.6, 0.86, C.slip, 1), foot(84, 192, 1.06, C.rose, 2), foot(101, 191.8, 0.82, C.slip, 3),
        foot(115, 192, 1, C.rose, 4), foot(131, 191.8, 0.9, C.slip, 5), foot(145, 192, 1.06, C.rose, 6)) +
      g('body@100,176',
        g('dark@100,40', p('', C.ink, [[56, 38, 1], [146, 34, 1], [152, 100], [150, 164, 1], [138, 170], [126, 165], [113, 171], [100, 166], [87, 171], [74, 165], [62, 170], [52, 164, 1], [50, 100]])),
        g('face@112,90',
          pj('grin bo@104,134', C.moon, [[52, 118, 1], [66, 122, 1], [76, 130, 1], [85, 123, 1], [97, 134, 1], [107, 124, 1], [118, 133, 1], [127, 121, 1], [138, 127, 1], [146, 116, 1], [156, 112, 1], [148, 138], [126, 153], [98, 156], [70, 148], [56, 134]]),
          g('eyes@110,88', eye('open', 99, 90, 10.5, 12, 5), eye('open', 121, 87, 12, 13.5, 5.6),
            p('lid', C.roof2, lidOf(99, 90, 10.5, 12, 0.25), lidOf(121, 87, 12, 13.5, 0.3)), p('shut', C.moon, lash(99, 92, 9), lash(121, 90, 10)))),
        g('pl nb@52,36',
          p('', C.roof, [[49, 36, 1], [76, 34], [104, 33, 1], [101, 50], [89, 72], [85, 94], [92, 122], [100, 146], [103, 171, 1], [93, 176], [82, 171], [70, 177], [59, 172], [48, 177], [37, 171, 1], [42, 138], [47, 92]]),
          p('', C.roof2, sliver(59, 38, 52, 166, 3, -2), sliver(72, 58, 70, 170, 3.6, -3), sliver(84, 36, 78, 84, 3, 2), sliver(88, 128, 92, 172, 2.6, 2))),
        g('pr nb@152,30',
          p('', C.roof, [[98, 33, 1], [126, 31], [155, 28, 1], [156, 62], [158, 112], [166, 169, 1], [154, 175], [143, 170], [131, 176], [121, 171], [110, 176], [97, 171, 1], [101, 150], [120, 124], [137, 100], [135, 74], [116, 52]]),
          p('', C.roof2, sliver(145, 32, 153, 166, 3.4, -3), sliver(130, 33, 145, 80, 3, -3), sliver(131, 122, 136, 172, 3.6, -2), sliver(115, 140, 114, 172, 2.6, 2))),
        g('wl bo@100,34',
          p('', C.roof, [[32, 37, 1], [62, 35], [104, 32, 1], [84, 47], [58, 74], [40, 102], [27, 124, 1], [40, 140], [50, 158], [50, 173, 1], [38, 170], [29, 178], [18, 172], [4, 176, 1], [8, 150], [16, 124, 1], [22, 96], [30, 64]]),
          p('', C.roof2, sliver(44, 37, 24, 118, 3.4, 3), sliver(62, 36, 30, 112, 3.8, 5), sliver(82, 35, 42, 92, 3, 5), sliver(22, 128, 18, 170, 2.6, -2), sliver(28, 128, 40, 168, 2.4, 3)),
          p('', C.lamp, [[14, 118, 1], [31, 119, 1], [31, 128, 1], [13, 126, 1]])),
        g('wr bo@100,34',
          p('', C.roof, [[98, 33, 1], [134, 30], [170, 26, 1], [173, 58], [178, 92], [184, 120, 1], [191, 148], [196, 173, 1], [184, 169], [172, 176], [161, 168], [149, 172, 1], [151, 152], [161, 136], [173, 120, 1], [160, 98], [142, 70], [118, 45]]),
          p('', C.roof2, sliver(158, 29, 177, 114, 3.4, -3), sliver(140, 31, 171, 110, 3.8, -5), sliver(120, 33, 158, 88, 3, -5), sliver(179, 124, 184, 166, 2.6, 2), sliver(172, 126, 162, 164, 2.4, -3)),
          p('', C.lamp, [[169, 115, 1], [187, 113, 1], [188, 122, 1], [170, 124, 1]])),
        g('rail@100,28', p('', C.lamp, limb([[30, 35], [98, 29.5], [172, 22]], [3.4, 3, 3.6], 1), egg(27, 35, 7, 7.6), egg(175, 21.5, 8, 7.2),
          egg(58, 36, 3.4, 5), egg(80, 35, 3.4, 5), egg(103, 33, 3.4, 5), egg(125, 31, 3.4, 5), egg(146, 29, 3.4, 5)))),
    css: {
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
  const ant = (x, y, i) => g(`ant a${i}@${x},${y}`,
    p('legs', C.roof, ...[[-8, -5, -7], [-1, -5, -3], [5, -5, 1], [-5, -5, -1], [2, -5, 4], [8, -5, 8]].map(([a, b, c]) => sliver(x + a, y + b, x + a + c * 0.8, y + 8, 1.3, c * 0.3)), sliver(x + 13, y - 7, x + 20, y - 14, 1.1, 1)),
    p('', C.roof, egg(x - 9, y - 6, 8, 5.4), egg(x + 1, y - 6, 4.4, 3.8), egg(x + 11, y - 7, 6, 5)), p('', C.ink, egg(x + 13, y - 8, 1.5)));
  const crumb = (cls, ox, oy, fill, shape, extra) => (extra ? g(`cr ${cls}@${ox},${oy}`, holes('', fill, ...shape), extra) : pj(`cr ${cls}@${ox},${oy}`, fill, ...shape));
  const fang = (x, y, w, h, lean = 0) => [[x - w, y, 1], [x + w * 0.2, y - Math.sign(h) * 3], [x + w, y + 1, 1], [x + lean, y + h, 1]];
  CAST.remah = {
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
        crumb('c9', 78, 110, C.lamp, [chip(78, 110, 1.65, 14, 0)], eye('open', 78, 110, 10.5, 11.5, 4.8)),
        crumb('c10', 126, 110, C.lamp, [chip(125, 109, 1.65, -30, 2)], eye('open e2', 127, 111, 8, 9, 4)),
        p('lid', C.roof2, lidOf(78, 110, 10.5, 11.5, 0.1), lidOf(127, 111, 8, 9, 0.2)),
        g('cosy@104,92',
          pj('pom@112,38', C.moon, egg(112, 32, 11.5, 12)),
          p('', C.rose, [[62, 95, 1], [65, 68], [82, 47], [110, 39], [136, 50], [149, 71], [151, 92, 1], [108, 100]]),
          p('', C.roof, [[64, 80, 1], [78, 70, 1], [91, 80, 1], [105, 69, 1], [120, 79, 1], [134, 68, 1], [149, 76, 1], [150, 85, 1], [135, 78, 1], [120, 89, 1], [105, 79, 1], [91, 90, 1], [78, 80, 1], [63, 90, 1]]),
          p('', C.ink, [[107, 48], [122, 50], [129, 61], [119, 67], [106, 60]]),
          eye('open e3', 118, 58, 5.6, 6, 2.9))) +
      ant(52, 184, 0) + ant(96, 184, 1) + ant(140, 184, 2),
    css: {
      all: `.cosy{transform:rotate(9deg)} .e2 .p{--px:2px} .e3 .p{--px:1.4px;--py:2px}`,
      idle: `.top{--sy:.96;--sx:1.02;~puff 1.7s} .low{--sx:1.02;~puff 1.7s} .cr{--y:-2.5px;~bob 1.1s} .c1{--d:-.3s} .c2{--d:-.7s} .c3{--d:-1.2s} .c4{--d:-.5s} .c5{--d:-.9s} .c6{--d:-.2s} .c7{--d:-1.4s} .c9{--d:-.6s} .c10{--d:-1.6s} .cosy{--a:4deg;~rock 1.7s} .pom{--a:9deg;~rock 1.1s} .legs{--x:1px;~sway .3s} .eye{~blink 4.3s} .e2{--d:-1.3s} .e3{--d:-2.6s}`,
      walk: `.top{transform:skewX(-7deg);--x:4px;~sway .42s} .low{--sx:1.05;--sy:.97;~puff .42s} .cr{--y:-9px;~bob .36s} .c0,.c5{--d:0s} .c2,.c9{--d:-.12s} .c4{--d:-.24s} .c7{--d:-.36s} .c3,.c10{--d:-.48s} .c1,.c6{--d:-.6s} .cosy{transform:rotate(3deg);--a:7deg;~rock .42s} .pom{--a:22deg;~rock .42s;--d:-.1s} .ant{--y:-3px;~bob .14s} .a1{--d:-.09s} .legs{--x:3px;~sway .12s}`,
      boo: `.tongue{--a:-9deg;~rock .14s} .top{transform:translate(5px,-2px) rotate(-30deg) scale(1.02);--a:3deg;~rock .12s} .low{transform:scale(1.06,.72);--a:-1.5deg;~rock .12s} .cr{--y:-3px;~bob .1s} .c1,.c5{--d:-.03s} .c3,.c7{--d:-.06s} .cosy{transform:translate(2px,2px) rotate(12deg) scale(.9);--a:5deg;~rock .14s} .eye{transform:scale(1.4)} .a0{transform:translate(-18px,0) rotate(-14deg)} .a2{transform:translate(20px,0) rotate(-18deg)} .legs{--x:3px;~sway .1s}`,
      sit: `.top{transform:translate(0,6px) scale(1.03,.94);--sy:.97;~puff 2.3s} .low{transform:translate(-2px,6px) scale(1.05,.92)} .cosy{transform:rotate(14deg);--a:3deg;~rock 2.3s} .a0{transform:translate(-18px,0)} .a2{transform:translate(20px,0)} .eye{~blink 4.6s} .e2{--d:-1.3s} .e3{--d:-2.2s} .cr{--y:-1.5px;~bob 1.6s} .c2,.c7{--d:-.8s}`,
      tired: `.top{transform:translate(-4px,27px) scale(1.1,.74);--sy:.94;~puff 1.4s} .low{transform:translate(-6px,8px) scale(1.12,.72)} .cosy{transform:translate(6px,2px) rotate(16deg) scale(1,1.1)} .a0{transform:translate(-22px,0)} .a2{transform:translate(24px,0)}`,
      asleep: `.top{transform:translate(-6px,38px) scale(1.12,.6);--sy:1.06;~puff 2.1s} .low{transform:translate(-8px,10px) scale(1.16,.6)} .cosy{transform:translate(0,16px) rotate(4deg) scale(1.1,1.35)} .pom{transform:rotate(30deg)} .a0{transform:translate(-24px,0)} .a2{transform:translate(26px,0)}`,
    },
  };
}

// Kipas, a standing fan. Bird feet, a cable for a tail. Boo: the cage springs open and it is all spinning teeth.
{
  const blade = (a) => at([[-3, 0, 1], [5, -9], [12, -20], [19, -35, 1], [8, -39.8], [-5, -39, 1], [-8.5, -24]], 100, 70, a, 1, 1);
  const spokes = (r0, r1, w, skip) => Array.from({ length: 16 }, (_, i) => i * 22.5 + 6).filter((a) => !skip(a)).map((a) => at([[r0, -w * 0.5, 1], [r1, -w, 1], [r1, w, 1], [r0, w * 0.5, 1]], 100, 70, a));
  CAST.kipas = {
    art: () =>
      g('tail@92,172', line('', C.roof, 4.6, 'M94 173C78 170 66 178 52 172C38 166 44 150 32 148C22 146 18 156 22 163'),
        g('plug@22,163', p('', C.moon, [[16, 160, 1], [28, 162, 1], [27, 173, 1], [15, 171, 1]], sliver(18, 171, 17, 180, 1.6), sliver(24, 172, 23, 181, 1.6)))) +
      g('toes@100,178',
        g('tl@100,172', p('', C.lamp, [[104, 166, 1], [92, 168], [80, 176], [70, 175], [60, 183], [54, 187, 1], [58, 192, 1], [70, 187], [82, 187], [94, 181], [106, 178, 1]]), p('', C.moon, [[57, 184, 1], [60, 192, 1], [42, 192, 1]])),
        g('tr@100,172', p('', C.lamp, [[96, 166, 1], [110, 168], [123, 175], [134, 174], [145, 182], [152, 186, 1], [148, 192, 1], [135, 187], [122, 187], [108, 181], [94, 178, 1]]), p('', C.moon, [[149, 183, 1], [146, 192, 1], [166, 192, 1]])),
        g('tm@100,172', p('', C.lamp, [[93, 168, 1], [107, 168, 1], [108, 176], [115, 180], [116, 187, 1], [104, 189, 1], [100, 183], [94, 178]]), p('', C.moon, [[102, 187, 1], [117, 185, 1], [116, 192, 1]]))) +
      g('body@100,178',
        g('neck@101,150', p('', C.far, limb([[101, 98], [100, 160]], [4, 4], 1))),
        p('', C.haze, [[92, 138, 1], [109, 136, 1], [111, 154], [113, 174, 1], [100, 178], [88, 175, 1], [90, 156]]),
        p('', C.roof, egg(100, 147, 3.6), egg(101, 157, 3.6), egg(101, 167, 3.6)),
        g('head@101,122',
          p('', C.far, [[88, 104, 1], [112, 104, 1], [110, 126, 1], [92, 127, 1]]),
          p('', C.haze, egg(100, 70, 49, 46)),
          g('look@100,70',
            p('', C.ink, egg(100, 70, 41, 38)),
            g('rotor@100,70', p('', C.moon, blade(0), blade(72), blade(144), blade(216), blade(288))),
            g('mask@100,34',
              holes('nb', C.haze, egg(100, 70, 45, 42.5), [[58, 73, 1], [80, 82], [102, 84], [124, 80], [142, 70, 1], [138, 92], [122, 106], [100, 111], [78, 107], [62, 94]]),
              p('nb', C.far, ...spokes(18, 41, 1.1, (a) => a > 5 && a < 175))),
            holes('bo', C.haze, egg(100, 70, 49, 46), egg(100, 70, 44, 41)),
            p('bo', C.haze, ...spokes(12, 46, 0.8, (a) => Math.round(a / 22.5) % 2)),
            g('nose@100,70', p('', C.lamp, egg(101, 71, 10, 9.4)), p('', C.roof, egg(101.6, 71.4, 3.4, 3.2))),
            g('eyes@100,52', eye('open el', 83, 52, 11, 12.5, 5.4), eye('open er', 119, 50, 13, 14, 6),
              p('lid', C.far, lidOf(83, 52, 11, 12.5, 0.2), lidOf(119, 50, 13, 14, 0.25)), p('shut', C.ink, lash(83, 53, 10), lash(119, 52, 11)))))),
    css: {
      all: `.rotor{~spin 1.6s} .j.rotor{transition:none}`,
      idle: `.head{--a:3deg;~rock 3.2s} .look{--x:7px;~sway 3.2s} .eyes{--x:4px;~sway 3.2s} .nose{--x:5px;~sway 3.2s} .el,.er{~blink 4.7s} .tail{--a:4deg;~rock 1.6s} .plug{--a:12deg;~rock 1.6s} .tm{--a:-7deg;~tap 2.3s}`,
      walk: `.rotor{~spin 1s} .body{--a:8deg;~rock .4s} .toes{--x:3px;~sway .4s} .tl{--a:17deg;~turn .4s} .tr{--a:-17deg;~turn .4s;--d:-.4s} .head{transform:translate(5px,3px);--a:-12deg;~rock .4s;--d:-.06s} .tail{--a:9deg;~rock .4s} .plug{--a:24deg;~rock .4s}`,
      boo: `.rotor{~spin .22s} .head{transform:translate(0,32px) scale(1.28);--a:2.5deg;~rock .1s} .neck{transform:scale(1.4,1)} .el{transform:translate(-9px,-28px) scale(1.18)} .er{transform:translate(9px,-26px) scale(1.12)} .nose{transform:scale(1.2)} .tail{transform:translate(4px,0) rotate(24deg) scale(1.08);--a:4deg;~rock .11s} .plug{transform:rotate(110deg) scale(1.2)} .tl{transform:translate(0,-1px) scale(1.15,1.05)} .tr{transform:translate(0,-1px) scale(1.12,1.05)}`,
      sit: `.rotor{~spin 2.4s} .body{transform:translate(0,4px)} .head{transform:translate(0,34px);--a:3deg;~rock 3.4s} .neck{transform:translate(0,26px) scale(1,.5)} .tm{--a:-12deg;~turn 1.2s} .el,.er{~blink 5.3s} .tail{transform:translate(0,4px)}`,
      tired: `.rotor{~spin 5s} .body{transform:rotate(3deg)} .neck{transform:rotate(12deg)} .head{transform:translate(14px,8px) rotate(30deg);--a:3deg;~rock 1.5s} .tail{transform:rotate(-7deg) scale(1,.8)} .plug{transform:translate(0,2px) rotate(-60deg)}`,
      asleep: `.rotor{animation:none} .head{transform:translate(12px,44px) rotate(34deg);--a:3deg;~rock 2.2s} .neck{transform:translate(4px,26px) rotate(12deg) scale(1,.5)} .tail{transform:translate(0,6px) scale(1.05,.45)} .plug{transform:rotate(-80deg)}`,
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
  CAST.potret = {
    art: () =>
      g('body@100,150',
        g('wire@100,48', line('', C.moon, 2.6, 'M66 50L101 22L136 48'), p('', C.roof, egg(101, 21, 5.4, 5))),
        leg(84, 0), leg(114, 1), arm(-1, 0), arm(1, 1),
        g('frame@100,150',
          p('', C.lamp, [[50, 42, 1], [60, 40], [66, 46], [82, 42], [92, 44], [101, 37], [110, 43], [122, 42], [134, 46], [140, 38], [151, 40, 1], [152, 52], [146, 58], [150, 78], [147, 96], [151, 116], [147, 134], [153, 142], [152, 154, 1], [140, 155], [134, 150], [116, 154], [100, 151], [84, 155], [66, 151], [58, 156], [48, 154, 1], [48, 142], [54, 136], [50, 116], [53, 98], [49, 78], [54, 60], [48, 53]]),
          p('', C.roof, sliver(56, 47, 64, 56, 2), sliver(145, 46, 137, 56, 2), sliver(55, 149, 64, 139, 2), sliver(146, 148, 137, 138, 2), egg(101, 48, 5, 3.4), egg(55, 97, 2.6, 6), egg(146, 96, 2.6, 6)),
          p('', C.leaf2, [[66, 60, 1], [100, 57], [135, 59, 1], [134, 98], [136, 137, 1], [100, 139], [65, 138, 1], [67, 98]])),
        g('sitter@100,139',
          p('', C.roof2, [[68, 139, 1], [72, 122], [88, 115], [112, 115], [128, 121], [133, 139, 1]]),
          g('neck@100,126', p('', C.slip, [[93, 104, 1], [108, 104, 1], [109, 124, 1], [101, 131, 1], [91, 124, 1]])),
          p('', C.lamp, egg(101, 132, 3.6)),
          g('head@101,112',
            p('', C.ink, [[92, 72], [90, 64], [98, 59], [108, 60], [113, 66], [110, 73], [121, 80], [123, 92], [118, 104, 1], [84, 105, 1], [80, 92], [82, 80]]),
            p('', C.lamp, sliver(84, 61, 120, 69, 1.7), egg(84, 61, 3.2)),
            p('', C.slip, [[86, 84, 1], [101, 78], [117, 83, 1], [119, 98], [114, 113], [103, 120], [92, 115], [85, 99]]),
            g('eyes@101,93', eye('open el', 94, 94, 5.6, 5, 2.7), eye('open er', 110, 93.4, 5.8, 5.2, 2.8),
              p('lid', C.rose, lidOf(94, 94, 5.6, 5, 0.2), lidOf(110, 93.4, 5.8, 5.2, 0.2)), p('shut', C.ink, lash(94, 93, 5, 2.6, 2), lash(110, 92.6, 5, 2.6, 2))),
            g('brow@101,87', p('', C.ink, [[86, 85, 1], [94, 86], [102, 89.5], [110, 85.5], [118, 83.5, 1], [117, 88, 1], [110, 90], [102, 94, 1], [94, 91], [87, 90, 1]])),
            p('', C.rose, [[101, 91, 1], [105, 91, 1], [108, 102], [103, 104.4], [99, 102]]),
            g('mouth@102,111', p('nb', C.roof2, [[96, 110.5, 1], [102, 109], [109, 110, 1], [108, 112.4, 1], [102, 111.8], [97, 113, 1]]), p('bo', C.ink, egg(103, 111.4, 6.4, 5.6)), p('bo', C.rose, [[98.4, 114], [103, 112.4], [107.6, 114], [103, 116.8]])))),
        p('sill', C.lamp, [[60, 136, 1], [80, 139], [100, 136], [122, 139], [141, 136, 1], [140, 150, 1], [100, 149], [62, 150, 1]])),
    css: {
      all: `.p{--px:1.6px;--py:1.7px}`,
      idle: `.body{--a:.8deg;~rock 2.8s} .eyes{~blink 6.2s} .wire{--a:2deg;~rock 1.4s} .brow{--y:-1.4px;~tap 3.4s}`,
      walk: `.body{transform:rotate(-2deg);--a:2.6deg;~rock .23s} .l0{transform:translate(9px,0);--a:-62deg;~kick .92s;--d:-.66s} .l1{transform:translate(-7px,0);--a:-62deg;~kick .92s;--d:-.2s} .a0{--a:-15deg;~rock .46s;--d:-.23s} .a1{--a:-15deg;~rock .46s;--d:-.23s} .wire{--a:6deg;~rock .23s} .head{--y:-2px;~bob .23s}`,
      boo: `.body{transform:translate(0,3px)} .neck{transform:translate(4px,-6px) scale(1.3,2.2)} .head{transform:translate(8px,-26px) scale(1.5);--a:3deg;~rock .11s} .eyes{transform:translate(0,-2px) scale(1.8)} .el{transform:translate(-1.6px,0)} .er{transform:translate(1.6px,0)} .brow{transform:translate(0,-12px) scale(1.1)} .mouth{transform:translate(0,1px)} .a0{transform:translate(4px,0) rotate(84deg);--a:6deg;~rock .12s} .a1{transform:translate(-4px,0) rotate(-84deg);--a:-6deg;~rock .12s} .l0{transform:translate(-2px,-5px) rotate(24deg)} .l1{transform:translate(2px,-3px) rotate(-26deg)} .h0,.h1{transform:scale(1.15)} .wire{transform:scale(1,.4)}`,
      sit: `.body{transform:translate(0,33px);--a:.8deg;~rock 3s} .l0{transform:translate(-15px,-13px) rotate(72deg) scale(-1,1)} .l1{transform:translate(15px,-13px) rotate(-72deg);--a:-9deg;~turn 1.1s} .eyes{~blink 5.6s}`,
      tired: `.body{transform:rotate(-5deg)} .frame,.sill{transform:rotate(0deg)} .sitter{transform:translate(3px,8px) rotate(5deg) scale(1,.86);--sy:.96;~puff 1.5s} .a0{transform:rotate(-22deg) scale(.9,1.1)} .a1{transform:rotate(22deg) scale(.9,1.1)} .wire{transform:skewX(24deg) scale(1,.8)} .l0{transform:rotate(12deg)} .l1{transform:rotate(-2deg)} .brow{transform:translate(0,2px) rotate(4deg)}`,
      asleep: `.body{transform:translate(0,33px) rotate(-7deg)} .sitter{transform:translate(2px,6px) rotate(12deg) scale(1,.84);--sy:1.05;~puff 2.1s} .l0{transform:translate(-13px,-17px) rotate(78deg) scale(-1,1)} .l1{transform:translate(15px,-8px) rotate(-72deg)} .a0{transform:rotate(-22deg) scale(.9,1.1)} .a1{transform:rotate(22deg) scale(.9,1.1)} .wire{transform:skewX(34deg) scale(1,.6)} .brow{transform:translate(0,1px)}`,
    },
  };
}

// Payung, an umbrella. Shy, thin, hops. Boo: it opens.
{
  // One rib, jointed twice, ending in a fingertip.
  const rib = (i, a, b, c, d) => g(`rib r${i}@${a[0]},${a[1]}`, p('', C.moon, limb([a, b, c, d], [4.4, 4, 3.6, 2.6]), egg(b[0], b[1], 6, 5.4), egg(c[0], c[1], 5, 4.8)));
  CAST.payung = {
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
          rib(0, [9, 110], [9, 132], [16, 150], [30, 160]), rib(1, [46, 109], [38, 134], [44, 156], [60, 171]), rib(2, [155, 108], [165, 133], [160, 155], [145, 171]), rib(3, [192, 109], [192, 131], [185, 149], [171, 158]),
          g('b1@66,66', eye('', 66, 66, 22, 24, 8)), g('b2@136,64', eye('', 136, 64, 24, 25, 9))),
        g('furl nb@100,30',
          p('', C.moon, sliver(84, 128, 81, 147, 2.2), sliver(94, 134, 92, 153, 2.2), sliver(108, 134, 110, 153, 2.2), sliver(118, 128, 122, 146, 2.2)),
          p('', C.rose, [[95, 32, 1], [106, 32, 1], [115, 58], [122, 92], [125, 134, 1], [115, 129], [108, 140, 1], [100, 133], [92, 140, 1], [85, 130], [76, 135, 1], [80, 92], [87, 58]]),
          p('', C.roof, [[96, 33, 1], [100, 33, 1], [92, 82], [92, 140, 1], [85, 130], [82, 132, 1], [86, 84]], [[103, 33, 1], [106, 33, 1], [118, 84], [120, 131, 1], [115, 129], [109, 138, 1], [110, 84]]),
          p('', C.lamp, [[97, 34, 1], [99, 17, 1], [102, 17, 1], [104, 34, 1]]),
          p('', C.roof2, [[77, 118, 1], [101, 122], [125, 117, 1], [125, 125, 1], [101, 130], [77, 126, 1]]), p('', C.lamp, egg(110, 125, 4.8)),
          g('eyes@103,76', p('open', C.moon, egg(93, 77, 8, 9.4), egg(112, 76, 9, 10.4)), p('open p', C.ink, egg(95, 78, 4, 4.8), egg(114.4, 77, 4.4, 5.2)),
            p('lid', C.roof2, lidOf(93, 77, 8, 9.4, 0.2, 0.1), lidOf(112, 76, 9, 10.4, 0.2, -0.1)), p('shut', C.ink, lash(93, 78, 7.4), lash(112, 77, 7.6))),
          pj('fid@83,94', C.moon, limb([[83, 92], [68, 104], [74, 113], [98, 106]], [3, 3, 2.8, 1.8])), pj('fid2@120,93', C.moon, limb([[120, 91], [136, 102], [130, 112], [103, 107]], [3, 3, 2.8, 1.8])))),
    css: {
      all: `.canopy{transform:scale(.2,.9)} .furl .p{--px:1.8px;--py:2.6px} .canopy .p{--px:8px;--py:8px}`,
      idle: `.hop{transform:rotate(-3deg);--a:2deg;~rock 2.2s} .furl{--a:2.5deg;~rock 1.7s} .fid{--a:9deg;~turn .5s} .fid2{--a:-9deg;~turn .65s} .eyes{~blink 3.7s}`,
      walk: `.hop{~hop .5s} .furl{transform:translate(0,3px) scale(1,.96);~flare .5s} .leg{--sy:.94;~puff .25s} .fid{--a:26deg;~turn .25s} .fid2{--a:-26deg;~turn .25s}`,
      half: `.canopy{transform:scale(.62,.86);--a:2deg;~rock .5s} .furl{transform:scale(2,.9)} .b1{transform:translate(8px,2px) scale(1.16,.84)} .b2{transform:translate(-8px,2px) scale(1.1,.8)} .rib{--a:8deg;~rock .3s} .r1,.r3{--d:-.2s}`,
      boo: `.canopy{transform:none;--a:1.4deg;~rock .13s} .furl{transform:scale(4,.9)} .rib{--a:7deg;~rock .17s} .r1{--d:-.1s} .r2{--d:-.21s} .r3{--d:-.05s}`,
      sit: `.furl{transform:translate(0,40px);--a:2deg;~rock 2.6s} .leg{transform:translate(9px,0);--a:-3deg;~turn 1.2s} .fid{--a:8deg;~turn .6s} .fid2{--a:-8deg;~turn .75s} .eyes{~blink 4.1s}`,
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
  CAST.bantal = {
    art: () =>
      g('all@102,184',
        g('burst bo@100,112',
          g('q0@100,112', p('', C.haze, ...[[-172, 56], [-146, 66], [-119, 62], [-95, 62], [-70, 60], [-46, 66], [-22, 60], [4, 52], [28, 44], [152, 46]].map(([a, l]) => quill(a, l, 12, 38)))),
          g('q1@100,112', p('', C.slip, ...[[-184, 50], [-159, 60], [-132, 64], [-107, 56], [-83, 66], [-58, 62], [-33, 62], [-9, 54], [16, 46], [166, 44]].map(([a, l]) => quill(a, l, 9, 40))))),
        g('el@56,80', p('', C.moon, [[40, 104, 1], [43, 80], [35, 58, 1], [56, 70], [82, 88, 1], [70, 112, 1]]), p('', C.far, sliver(42, 66, 56, 84, 2))),
        g('er@144,76', p('', C.moon, [[118, 88, 1], [146, 65], [169, 51, 1], [161, 76], [165, 104, 1], [134, 110, 1]]), p('', C.far, sliver(160, 59, 146, 82, 2))),
        g('leak@150,108', p('', C.haze, [[148, 112, 1], [160, 100], [176, 97], [183, 90, 1], [180, 103], [168, 112], [154, 115]]), p('', C.moon, sliver(150, 111, 178, 96, 0.9))),
        g('bag@102,184',
          p('', C.moon, [[52, 78], [72, 74], [100, 77], [126, 72], [148, 74], [161, 96], [169, 128], [167, 158], [163, 182, 1], [134, 184], [100, 182], [68, 185], [40, 184, 1], [34, 158], [33, 128], [41, 98]]),
          p('', C.far, stripe(-0.78, 0.035, 84, 178), stripe(-0.66, 0.012, 80, 180), stripe(-0.4, 0.035, 74, 182), stripe(-0.28, 0.012, 76, 182), stripe(0.02, 0.035, 77, 182), stripe(0.14, 0.012, 75, 182), stripe(0.44, 0.035, 73, 182), stripe(0.56, 0.012, 74, 181), stripe(0.82, 0.035, 80, 178)),
          g('face@110,120',
            p('ck', C.rose, egg(74, 134, 9, 6), egg(148, 131, 9, 6)),
            g('mouth@112,140', line('nb', C.ink, 3, 'M88 138C98 146 126 147 138 134M93 136L91 146M102 139L101 149M112 140L112 150M122 139L124 148M131 134L135 143'),
              p('bo', C.ink, [[80, 136, 1], [96, 130], [112, 134], [128, 128], [146, 133, 1], [143, 156], [128, 168], [110, 170], [92, 166], [82, 154]]),
              p('bo', C.rose, [[94, 160], [110, 151], [130, 158], [126, 168], [110, 170], [98, 168]]),
              line('bo', C.moon, 3, 'M90 134L95 164M103 133L106 168M116 134L117 168M130 130L128 166')),
            g('b1@90,114', p('open', C.ink, egg(90, 114, 11, 11.6)), p('open p', C.moon, egg(86.6, 112, 2.6), egg(94, 113, 2.6))),
            g('b2@130,111', p('open', C.ink, egg(130, 111, 13, 13.4)), p('open p', C.moon, egg(126, 109, 3), egg(134.4, 110, 3))),
            p('lid', C.haze, lidOf(90, 114, 11, 11.6, 0.15), lidOf(130, 111, 13, 13.4, 0.2)),
            p('shut', C.ink, lash(90, 114, 11), lash(130, 112, 12))))) +
      pj('fl@80,190', C.rose, [[70, 180], [80, 175], [90, 179], [95, 186], [96, 191], [84, 192], [66, 192], [64, 187]]) +
      pj('fr@131,190', C.rose, [[120, 179], [131, 174], [141, 178], [147, 185], [149, 191], [136, 192], [116, 192], [114, 186]]),
    css: {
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
  const paw = (x, s, i) => g(`paw p${i}@${x},168`, p('', C.lamp, at([[-9, -20], [0, -25], [9, -20], [10, -14], [15, -10], [19, -4], [16, 0, 1], [6, -0.6], [0, 0], [-6, -0.6], [-14, 0, 1], [-17, -4], [-11, -13]], x, 192, 0, s, 1)), p('', C.roof2, sliver(x - 5, 185, x - 5, 192, 1.1), sliver(x + 4, 185, x + 5, 192, 1.1)));
  const sleeve = (s, i) => {
    const X = (v) => 100 + s * v;
    return g(`arm a${i}@${X(58)},148`, p('', C.haze, [[X(50), 142, 1], [X(66), 142], [X(78), 154], [X(82), 170, 1], [X(68), 174, 1], [X(64), 162], [X(50), 158, 1]]), p('', C.roof, [[X(74), 148, 1], [X(63), 159, 1], [X(66), 164, 1], [X(79), 154, 1]]),
      g(`mit m${i}@${X(75)},172`, p('', C.moon, [[X(67), 171, 1], [X(82), 168, 1], [X(86), 178], [X(84), 188], [X(80), 186], [X(77), 191], [X(73), 186], [X(69), 188], [X(66), 182], [X(60), 179], [X(62), 175]])));
  };
  const front = (x, y, w, h) => [[x, y, 1], [x + w * 0.5, y - 0.8], [x + w, y + 0.6, 1], [x + w - 0.8, y + h * 0.5], [x + w + 0.4, y + h, 1], [x + w * 0.45, y + h + 0.7], [x - 0.5, y + h - 0.4, 1], [x + 0.6, y + h * 0.4]];
  CAST.laci = {
    art: () =>
      g('body@100,176',
        sleeve(-1, 0), sleeve(1, 1),
        g('low@100,172',
          p('', C.roof2, [[36, 118, 1], [100, 120], [165, 117, 1], [163, 150], [160, 175, 1], [100, 177], [40, 176, 1], [37, 150]]),
          g('d3@100,156', p('', C.slip, front(44, 146, 112, 23)), p('', C.lamp, egg(74, 158, 4.6), egg(127, 157, 4.6)), p('', C.roof2, [[98, 153], [103, 153], [102, 159, 1], [104, 164, 1], [97, 164, 1], [99, 159, 1]]))),
        g('maw@100,142', p('', C.ink, [[42, 110, 1], [158, 109, 1], [157, 143, 1], [43, 144, 1]])),
        g('d2@100,142', p('', C.slip, front(44, 117, 112, 23)), p('', C.lamp, egg(58, 129, 4.6), egg(143, 128, 4.6))),
        g('sock nb@110,117', p('', C.haze, [[98, 114.6, 1], [121, 114.4, 1], [122, 130], [121, 141], [130, 146], [138, 151], [138, 161], [126, 163], [111, 157], [101, 146], [98, 130]]), p('', C.roof, [[98, 121, 1], [121.4, 120, 1], [122, 126, 1], [98, 127, 1]], [[98, 133, 1], [121.8, 132, 1], [121.4, 138, 1], [99, 140, 1]], [[129, 145.6, 1], [138, 151], [138, 161], [125, 163, 1]])),
        g('wag bo@84,126', p('', C.haze, [[66, 128, 1], [80, 104], [106, 96], [128, 104], [146, 106], [162, 92], [180, 86], [190, 96], [184, 110], [164, 126], [140, 132], [118, 128], [104, 126], [98, 138, 1]]),
          p('', C.roof, [[74, 113, 1], [81, 103.4, 1], [101, 129, 1], [98, 138, 1]], [[99, 97, 1], [108, 96, 1], [115, 127.6, 1], [106, 126, 1]], [[128, 104, 1], [137, 106.4, 1], [139, 132, 1], [128, 130.6, 1]], [[166, 90, 1], [180, 86], [190, 96], [184, 110], [176, 118, 1]])),
        g('up@100,116',
          p('bo', C.moon, front(48, 108, 17, 16), front(67, 108, 16, 19), front(85, 108, 17, 15), front(104, 108, 16, 20), front(122, 108, 17, 16), front(141, 108, 13, 18)),
          p('', C.roof2, [[36, 76, 1], [164, 74, 1], [165, 113, 1], [100, 115], [36, 114, 1]]),
          g('d0@70,96', p('', C.slip, front(44, 84, 52, 25)), eye('open', 70, 97, 11, 11, 5), p('lid', C.rose, lidOf(70, 97, 11, 11, 0.15)), p('shut', C.ink, lash(70, 97, 10))),
          g('d1@130,96', p('', C.slip, front(104, 83, 52, 25)), eye('open', 131, 96, 12.4, 12, 5.6), p('lid', C.rose, lidOf(131, 96, 12.4, 12, 0.2)), p('shut', C.ink, lash(131, 96, 11))),
          g('lidtop@30,76', p('', C.roof, [[27, 68, 1], [100, 64], [173, 66, 1], [170, 78, 1], [100, 80], [30, 79, 1]]), p('', C.moon, [[52, 67, 1], [80, 66, 1], [82, 71, 1], [74, 74, 1], [66, 71, 1], [58, 75, 1], [51, 71, 1]])))) +
      g('feet@100,180', paw(56, 1, 0), paw(144, 1, 1)),
    css: {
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
  const vein = (len, x, y, deg) => at(sliver(0, 6, 0, -len * 0.86, 1.5, 1.4), x, y, deg);
  const frond = (cls, x, y, deg, len, w, fill, v = C.lamp) => g(`fr ${cls}@${x},${y}`, p('', fill, leaf(len, w, x, y, deg)), p('', v, vein(len, x, y, deg)));
  const root = (i, fill, pts, w) => pj(`rt t${i}@${pts[0][0]},${pts[0][1]}`, fill, limb(pts, w));
  CAST.akar = {
    art: () =>
      g('up@102,164',
        frond('h1', 86, 100, -42, 74, 24, C.leaf2, C.leaf), frond('h2', 120, 98, 40, 76, 25, C.leaf2, C.leaf), frond('h3', 102, 102, -3, 90, 29, C.leaf)) +
      g('roots@102,160',
        root(0, C.rose, [[84, 154], [70, 166], [62, 178], [44, 189], [32, 187]], [6, 5, 4.4, 3.4, 1.4]),
        root(1, C.rose, [[122, 154], [138, 164], [140, 178], [158, 189], [172, 185]], [6, 5, 4.4, 3.4, 1.4]),
        root(2, C.slip, [[92, 156], [84, 172], [90, 184], [76, 190], [64, 189]], [6.4, 5, 4.4, 3, 1.4]),
        root(3, C.slip, [[114, 156], [124, 170], [116, 182], [132, 190], [146, 189]], [6.4, 5, 4.4, 3, 1.4]),
        root(4, C.slip, [[102, 156], [98, 172], [106, 182], [102, 190], [112, 190]], [6.4, 5.4, 4.4, 3, 1.6])) +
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
          g('eyes@98,125', eye('open', 88, 125, 9, 9.6, 4.4), eye('open', 109, 125, 7.6, 8, 3.8), p('lid', C.roof2, lidOf(88, 125, 9, 9.6, 0.15), lidOf(109, 125, 7.6, 8, 0.2)), p('shut', C.ink, lash(88, 125, 8), lash(109, 125, 7))))),
    css: {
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
  pop: '0%{scale:1 1}22%{scale:1.05 .82}52%{scale:.95 1.015}76%{scale:1.015 .985}100%{scale:1 1}',
};
const ONEWAY = { tap: 1, step: 1, kick: 1, spin: 'linear', blink: 1, hop: 1, flare: 1 };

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
  out += scope(css.all, M);
  for (const pose of POSES) if (css[pose]) out += scope(css[pose], at(pose));
  out += `${at('boo')} .pop,${at('half')} .pop{animation:${id}-pop .5s ease-out 1}`
    + `${M}[data-still] *{transition:none!important;animation-play-state:paused!important}`;
  return out;
}

const POSES = ['idle', 'sit', 'walk', 'half', 'boo', 'tired', 'asleep'];
export const MONSTER_IDS = Object.keys(CAST);
let copies = 0;

/**
 * One creature. `el` is an svg with viewBox 0 0 200 200, feet at y=192, centred on x=100, facing right.
 * pose(name): sit, idle, walk, boo, half (payung; others treat it as boo), tired, asleep.
 * flip(bool): face left. lookAt(dx, dy): -1..1 in screen directions, whichever way it faces. destroy(): remove it.
 */
export function createMonster(id, { reduced = false } = {}) {
  const kind = CAST[id];
  if (!kind) throw new Error(`No such creature: ${id}`);
  const uid = `ronda-${id}-${++copies}`;
  const box = document.createElement('div');
  box.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" aria-hidden="true" focusable="false" style="overflow:visible"><style>${sheet(uid, kind.css)}</style>`
    + `<g id="${uid}" data-pose="idle"${reduced ? ' data-still=""' : ''}><g class="turn"><g class="pop" style="transform-origin:100px 192px">${kind.art()}</g></g></g></svg>`;
  const el = box.firstElementChild, root = el.querySelector(`#${uid}`);
  const joints = [...root.querySelectorAll('.j:not(.rotor)')];
  let name = 'idle', left = false, look = [0, 0], easing = [];

  // Loops stop and start mid-swing. Measure each joint before and after the change and glide across the gap.
  const nums = (v, rest) => { const n = (v && v !== 'none' ? v : '').split(' ').map(parseFloat).filter(Number.isFinite); return n.length ? [n[0], n[1] ?? (rest ? n[0] : 0)] : [rest, rest]; };
  const read = () => joints.map((j) => { const s = getComputedStyle(j); return [nums(s.translate, 0), nums(s.rotate, 0)[0], nums(s.scale, 1)]; });
  const swap = (next) => {
    if (reduced || !el.isConnected) { root.dataset.pose = next; return; }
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
  const clamp = (v) => Math.max(-1, Math.min(1, Number(v) || 0));

  return {
    el,
    pose(next) {
      if (!POSES.includes(next)) next = 'idle';
      if (next === 'half' && !kind.css.half) next = 'boo';
      if (next !== name) { name = next; swap(next); }
    },
    flip(on) { left = !!on; root.toggleAttribute('data-left', left); aim(); },
    lookAt(dx, dy) { const x = clamp(dx), y = clamp(dy), l = Math.max(1, Math.hypot(x, y)); look = [x / l, y / l]; aim(); },
    destroy() { easing.forEach((a) => a.cancel()); easing = []; el.remove(); },
  };
}
