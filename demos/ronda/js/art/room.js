// Ronda: the bedroom. A small stage, 480x270, seen straight on at night.
// Everything is a flat cut shape: no outlines, gradients, filters or shadows.
//
// The set (wall, window, shelf, bed) is drawn twice: once in night inks, and once in lit inks
// that are clipped to a hard-edged pool of light. light() swaps the pool and its inks.
// The kid, the blanket and the monsters are drawn once, in their own colours, on top.

const T = {
  ink: '#141a4f', night2: '#1b2880', night: '#2436a8', far: '#4c63cf', haze: '#9fb2f0', moon: '#fbf1cf',
  slip: '#ffd3cf', rose: '#ff9fa6', lamp: '#ffc21a', roof: '#e8472b', roof2: '#b32f2a', leaf: '#127a55', leaf2: '#0c5a4a',
};
const SKIN = ['#8a4b2f', '#b56a42', '#d9935f', '#f0bd8c'];

// Set inks. `c('roof')` gives the ink as this light sees it.
const INKS = {
  night: { ink: 'ink', night2: 'ink', night: 'night2', far: 'night2', haze: 'far', moon: 'haze', slip: 'far', rose: 'far', lamp: 'far', roof: 'roof2', roof2: 'ink', leaf: 'leaf2', leaf2: 'ink', wall: 'night', paper: 'night2', floor: 'night2', seam: 'ink', sky: 'far', skirt: 'night2' },
  moonlit: { ink: 'ink', night2: 'night2', night: 'night', far: 'night', haze: 'haze', moon: 'moon', slip: 'haze', rose: 'haze', lamp: 'moon', roof: 'roof', roof2: 'roof2', leaf: 'leaf', leaf2: 'leaf2', wall: 'far', paper: 'night', floor: 'night', seam: 'night2', sky: 'far', skirt: 'night' },
};
const c = (name) => `var(--k-${name})`;

// ---------- cutting tools ----------
const n1 = (v) => Math.round(v * 10) / 10;

function hash(v) {
  const s = String(v);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function dice(seed) {
  let a = hash(seed) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A closed knife cut through points. [x,y] is a soft turn, [x,y,1] a corner.
function cut(pts, k = 0.17) {
  const N = pts.length;
  let d = `M${n1(pts[0][0])} ${n1(pts[0][1])}`;
  for (let i = 0; i < N; i++) {
    const p0 = pts[(i - 1 + N) % N], p1 = pts[i], p2 = pts[(i + 1) % N], p3 = pts[(i + 2) % N];
    const a = p1[2] ? 0 : k, b = p2[2] ? 0 : k;
    d += `C${n1(p1[0] + (p2[0] - p0[0]) * a)} ${n1(p1[1] + (p2[1] - p0[1]) * a)} ${n1(p2[0] - (p3[0] - p1[0]) * b)} ${n1(p2[1] - (p3[1] - p1[1]) * b)} ${n1(p2[0])} ${n1(p2[1])}`;
  }
  return d + 'Z';
}
const shape = (pts, fill, extra = '') => `<path d="${cut(pts)}" fill="${fill}" ${extra}/>`;
const poly = (pts, fill, extra = '') => `<path d="M${pts.map((p) => n1(p[0]) + ' ' + n1(p[1])).join('L')}Z" fill="${fill}" ${extra}/>`;

// An uneven round, cut by hand.
function blobD(x, y, rx, ry, seed = 1, n = 8, wob = 0.05) {
  const r = dice('b' + seed), pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.2, m = 1 + (r() - 0.5) * 2 * wob;
    pts.push([x + Math.cos(a) * rx * m, y + Math.sin(a) * ry * m]);
  }
  return cut(pts, 0.176 * (8 / n) ** 0.15);
}
const blob = (x, y, rx, ry, fill, seed = 1, extra = '') => `<path d="${blobD(x, y, rx, ry, seed)}" fill="${fill}" ${extra}/>`;

// A sleeve, a leg, a cord: a strip that follows a bent line and changes width.
function limb(a, m, b, w1, w2, fill, extra = '') {
  const L = [], R = [];
  for (let i = 0; i <= 4; i++) {
    const t = i / 4, u = 1 - t;
    const x = u * u * a[0] + 2 * u * t * m[0] + t * t * b[0], y = u * u * a[1] + 2 * u * t * m[1] + t * t * b[1];
    const dx = 2 * u * (m[0] - a[0]) + 2 * t * (b[0] - m[0]), dy = 2 * u * (m[1] - a[1]) + 2 * t * (b[1] - m[1]);
    const l = Math.hypot(dx, dy) || 1, w = (w1 + (w2 - w1) * t) / 2, corner = i === 0 || i === 4 ? 1 : 0;
    L.push([x - (dy / l) * w, y + (dx / l) * w, corner]);
    R.unshift([x + (dy / l) * w, y - (dx / l) * w, corner]);
  }
  return shape([...L, ...R], fill, extra);
}
// A crescent: lids, brows, small smiles. h > 0 hangs down, h < 0 arches up.
const arc = (x, y, w, h, t, fill, extra = '') =>
  `<path d="M${n1(x - w / 2)} ${n1(y)}Q${n1(x)} ${n1(y + h * 2)} ${n1(x + w / 2)} ${n1(y)}Q${n1(x + w * 0.06)} ${n1(y + h * 2 + t * 2 * Math.sign(h || 1))} ${n1(x - w / 2)} ${n1(y)}Z" fill="${fill}" ${extra}/>`;
const g = (inner, attrs = '') => `<g ${attrs}>${inner}</g>`;
const at = (x, y, inner, rot = 0, s = 1) => `<g transform="translate(${n1(x)} ${n1(y)})${rot ? ` rotate(${rot})` : ''}${s !== 1 ? ` scale(${s})` : ''}">${inner}</g>`;
const anim = (cls, ox, oy, inner) => `<g class="rnr-${cls}" style="transform-origin:${ox}px ${oy}px">${inner}</g>`;

// ---------- the houses ----------
// wall: [lit wall, lit pattern, kind]  gecko: [x, y, turn]
const ROOMS = {
  h1: { bed: 'carved', win: 'moon', wall: ['lamp', 'moon', 'sprig'], shelf: ['books', 'boat', 'jar'], toy: 'ball', rug: 'oval', gecko: [292, 128, 20], floor: 'plank' },
  h2: { bed: 'iron', win: 'palm', wall: ['slip', 'rose', 'stripe'], shelf: ['radio', 'books'], toy: 'becak', rug: 'mat', gecko: [326, 26, -70], floor: 'tile' },
  h3: { bed: 'stack', win: 'both', wall: ['lamp', 'moon', 'weave'], shelf: ['drum', 'cups', 'books'], toy: 'boatlet', rug: 'patch', net: 1, floor: 'plank' },
  h4: { bed: 'boat', win: 'sea', wall: ['haze', 'moon', 'wave'], shelf: ['boat', 'jar', 'shell'], toy: 'crab', rug: 'mat', gecko: [462, 104, 160], floor: 'plank' },
  h5: { bed: 'bamboo', win: 'palm', wall: ['lamp', 'slip', 'weave'], shelf: ['books', 'plant'], toy: 'blocks', rug: 'round', net: 1, gecko: [150, 24, 95], floor: 'plank' },
  h6: { bed: 'iron', win: 'moon', wall: ['slip', 'moon', 'dot'], shelf: ['globe', 'books', 'cups'], toy: 'duckling', rug: 'oval', floor: 'tile' },
  h7: { bed: 'carved', win: 'both', wall: ['haze', 'slip', 'stripe'], shelf: ['radio', 'jar', 'plant'], toy: 'top', rug: 'patch', gecko: [288, 40, -20], floor: 'tile' },
  h8: { bed: 'stack', win: 'palm', wall: ['slip', 'rose', 'sprig'], shelf: ['books', 'drum'], toy: 'blocks', rug: 'mat', gecko: [464, 34, 200], floor: 'tile' },
  h9: { bed: 'bamboo', win: 'moon', wall: ['lamp', 'moon', 'stripe'], shelf: ['cups', 'boat', 'books'], toy: 'cat', rug: 'oval', floor: 'plank' },
  h10: { bed: 'boat', win: 'sea', wall: ['lamp', 'moon', 'dot'], shelf: ['shell', 'globe'], toy: 'becak', rug: 'round', net: 1, gecko: [296, 60, 60], floor: 'plank' },
  h11: { bed: 'carved', win: 'palm', wall: ['slip', 'moon', 'weave'], shelf: ['plant', 'books', 'radio'], toy: 'crab', rug: 'mat', gecko: [318, 118, -40], floor: 'plank' },
  h12: { bed: 'iron', win: 'both', wall: ['haze', 'moon', 'sprig'], shelf: ['books', 'jar'], toy: 'cat', rug: 'patch', net: 1, floor: 'tile' },
  h13: { bed: 'stack', win: 'sea', wall: ['lamp', 'slip', 'dot'], shelf: ['drum', 'shell', 'cups'], toy: 'boatlet', rug: 'round', gecko: [286, 96, 120], floor: 'plank' },
  h14: { bed: 'bamboo', win: 'moon', wall: ['slip', 'rose', 'wave'], shelf: ['globe', 'plant', 'books'], toy: 'ball', rug: 'oval', gecko: [456, 90, 10], floor: 'tile' },
};
function roomFor(houseId) {
  const keys = Object.keys(ROOMS);
  return ROOMS[houseId] || ROOMS[keys[hash(houseId) % keys.length]];
}

const FLOOR = 206;

function wallPattern(id, kind) {
  const p = c('paper'), wrap = (w, h, s) => `<pattern id="${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse">${s}</pattern>`;
  if (kind === 'stripe') return wrap(30, 400, poly([[4, 0], [13, 0], [12, 200], [14, 400], [4, 400], [5, 180]], p));
  if (kind === 'dot') return wrap(34, 34, blob(9, 9, 3.6, 3.2, p, 3) + blob(26, 26, 3.2, 3.7, p, 4));
  if (kind === 'sprig') return wrap(46, 44, shape([[10, 22, 1], [8, 12], [13, 5, 1], [16, 13]], p) + shape([[12, 23, 1], [20, 14], [26, 15, 1], [21, 22]], p)
    + shape([[33, 44, 1], [31, 34], [36, 27, 1], [39, 35]], p) + shape([[32, 44, 1], [24, 36], [18, 37, 1], [23, 43]], p));
  if (kind === 'weave') return wrap(32, 32, poly([[0, 4], [15, 3], [15, 7], [0, 8]], p) + poly([[0, 11], [15, 11], [15, 14], [0, 15]], p)
    + poly([[19, 1], [22, 0], [23, 15], [19, 15]], p) + poly([[26, 0], [30, 0], [30, 15], [27, 15]], p)
    + poly([[16, 20], [31, 19], [31, 23], [16, 24]], p) + poly([[16, 27], [31, 27], [31, 30], [16, 31]], p)
    + poly([[3, 17], [6, 16], [7, 31], [3, 31]], p) + poly([[10, 16], [14, 16], [14, 31], [11, 31]], p));
  return wrap(44, 26, shape([[0, 13, 1], [11, 5], [22, 13, 1], [33, 5], [44, 13, 1], [33, 9], [22, 18, 1], [11, 9]], p));
}

function windowArt(kind, uid, clip) {
  const x = 178, y = 34, w = 82, h = 84;
  let v = '';
  const moonAt = kind === 'sea' ? [236, 62] : kind === 'palm' ? [198, 54] : [226, 64];
  v += blob(moonAt[0], moonAt[1], kind === 'moon' ? 22 : 14, kind === 'moon' ? 21 : 13.5, T.moon, 7);
  if (kind === 'moon') v += blob(219, 58, 4.4, 4, T.slip, 9) + blob(232, 71, 3, 2.6, T.slip, 11) + shape([[170, 122], [176, 98], [200, 92], [222, 102], [246, 90], [270, 100], [268, 124]], T.night2);
  if (kind === 'palm' || kind === 'both') {
    const px = kind === 'palm' ? 238 : 204;
    v += limb([px - 4, 122], [px + 6, 94], [px, 68], 7, 4, T.ink);
    for (const [ax, ay, bx, by] of [[-16, -14, -34, 6], [-22, -4, -30, 22], [14, -16, 32, 2], [22, -4, 30, 20], [2, -18, 10, -26], [-4, -16, -16, -24]])
      v += shape([[px, 68, 1], [px + ax, 68 + ay], [px + bx, 68 + by, 1], [px + ax * 0.7, 68 + ay * 0.4 + 5]], T.ink);
  }
  if (kind === 'both') v += shape([[170, 122], [180, 104], [214, 108], [250, 98], [270, 106], [268, 124]], T.night2);
  if (kind === 'sea') v += poly([[170, 88], [270, 86], [270, 124], [170, 124]], T.night2) + poly([[222, 93], [250, 92], [248, 96], [224, 96]], T.haze) + poly([[228, 101], [246, 101], [242, 104], [230, 104]], T.haze)
    + shape([[184, 84, 1], [196, 88], [208, 84, 1], [204, 92], [188, 92]], T.ink) + poly([[196, 84], [197, 66], [207, 83]], T.haze);
  const frame = c('win');
  return shape([[x - 9, y - 8, 1], [x + w + 8, y - 9, 1], [x + w + 9, y + h + 6, 1], [x - 8, y + h + 7, 1]], frame)
    + poly([[x, y], [x + w, y - 1], [x + w - 1, y + h], [x + 1, y + h]], c('sky'))
    + g(v, `clip-path="url(#${clip})"`)
    + poly([[x + w / 2 - 2.5, y - 2], [x + w / 2 + 2, y - 2], [x + w / 2 + 3, y + h + 1], [x + w / 2 - 2, y + h + 1]], frame)
    + poly([[x - 1, y + h * 0.46], [x + w + 1, y + h * 0.44], [x + w + 1, y + h * 0.5], [x - 1, y + h * 0.51]], frame)
    + poly([[x - 16, y + h + 5], [x + w + 15, y + h + 4], [x + w + 13, y + h + 11], [x - 13, y + h + 12]], frame);
}

const THINGS = { // everything on the shelf sits on y = 0
  books: () => poly([[0, 0], [0, -24], [6, -24], [7, 0]], c('roof')) + poly([[8, 0], [8, -20], [15, -21], [15, 0]], c('leaf')) + poly([[17, 0], [21, -23], [27, -22], [24, 0]], c('night'))
    + poly([[9, -14], [14, -14], [14, -11], [9, -11]], c('moon')),
  boat: () => shape([[-1, -9, 1], [14, -6], [31, -10, 1], [25, 0, 1], [5, 0, 1]], c('roof')) + poly([[14, -9], [15, -30], [29, -11]], c('moon')) + poly([[12, -9], [12, -25], [2, -11]], c('rose')),
  jar: () => shape([[1, 0, 1], [0, -10], [3, -19, 1], [18, -19, 1], [21, -9], [19, 0, 1]], c('haze')) + poly([[2, -19], [2, -24], [19, -25], [19, -19]], c('roof2'))
    + shape([[5, -7], [10, -11], [14, -7, 1], [17, -10, 1], [17, -4, 1], [14, -6, 1], [10, -4]], c('roof')),
  radio: () => poly([[0, 0], [0, -20], [34, -21], [34, 0]], c('leaf')) + blob(9, -10, 6.5, 6.5, c('moon'), 5) + poly([[19, -16], [30, -16], [30, -12], [19, -12]], c('lamp')) + poly([[29, -20], [40, -34], [42, -33], [31, -20]], c('leaf2')) + poly([[19, -8], [30, -8], [30, -5], [19, -5]], c('leaf2')),
  drum: () => shape([[2, 0, 1], [0, -10], [2, -18, 1], [24, -18, 1], [26, -9], [24, 0, 1]], c('roof')) + poly([[1, -18], [2, -22], [24, -22], [25, -18]], c('moon')) + poly([[4, -2], [8, -16], [12, -2], [17, -16], [22, -2], [17, -10], [12, 0], [8, -10]], c('lamp')),
  cups: () => poly([[0, -8], [14, -8], [12, 0], [2, 0]], c('night')) + poly([[1, -16], [13, -16], [12, -8], [3, -8]], c('roof')) + poly([[2, -23], [14, -24], [12, -16], [4, -16]], c('moon')),
  shell: () => shape([[0, 0, 1], [1, -12], [11, -21], [22, -14], [24, 0, 1]], c('rose')) + poly([[10, 0], [11, -18], [13, 0]], c('moon')) + poly([[4, 0], [5, -12], [7, 0]], c('moon')) + poly([[17, 0], [19, -12], [20, 0]], c('moon')),
  globe: () => blob(13, -18, 12, 12, c('night'), 8) + shape([[5, -24], [12, -27], [15, -20], [9, -15]], c('leaf')) + shape([[16, -14], [22, -18], [20, -10]], c('leaf')) + poly([[6, 0], [10, -7], [17, -7], [21, 0]], c('roof2')),
  plant: () => poly([[4, 0], [2, -12], [20, -12], [18, 0]], c('roof')) + shape([[11, -11, 1], [-1, -18], [-3, -31, 1], [9, -24]], c('leaf')) + shape([[11, -11, 1], [9, -28], [15, -39, 1], [18, -24]], c('leaf2')) + shape([[12, -11, 1], [18, -20], [29, -24, 1], [23, -13]], c('leaf')),
};
THINGS.specs = () => shape([[0, -4], [3, -10], [11, -10], [14, -4], [10, 0], [3, 0]], c('ink')) + shape([[17, -4], [20, -10], [28, -10], [31, -4], [28, 0], [20, 0]], c('ink')) + shape([[3, -4], [5, -8], [10, -8], [11, -4], [9, -2], [5, -2]], c('haze')) + shape([[20, -4], [22, -8], [27, -8], [28, -4], [26, -2], [22, -2]], c('haze')) + poly([[13, -7], [18, -7], [18, -5], [13, -5]], c('ink')) + poly([[30, -8], [38, -13], [39, -11], [31, -5]], c('ink'));
const THING_W = { specs: 40, books: 34, boat: 38, jar: 28, radio: 44, drum: 34, cups: 22, shell: 32, globe: 34, plant: 34 };

const TOYS = { // on the floor in front of the bed, sitting on y = 0
  ball: () => blob(0, -12, 13, 12.5, c('roof'), 21) + shape([[-10, -20, 1], [0, -15], [11, -19, 1], [13, -13, 1], [0, -9], [-13, -14, 1]], c('moon')),
  becak: () => blob(-10, -6, 6, 6, c('ink'), 22) + blob(16, -6, 6, 6, c('ink'), 23) + shape([[-18, -9, 1], [-16, -21, 1], [4, -20, 1], [8, -9, 1]], c('leaf')) + shape([[-19, -21, 1], [-12, -34], [8, -31, 1], [5, -21, 1]], c('lamp')) + poly([[6, -10], [18, -10], [21, -22], [17, -22], [14, -14], [6, -14]], c('roof')),
  boatlet: () => shape([[-22, -13, 1], [0, -8], [22, -13, 1], [13, 0, 1], [-13, 0, 1]], c('moon')) + poly([[-9, -11], [1, -28], [11, -11]], c('slip')) + poly([[1, -28], [11, -11], [2, -10]], c('haze')),
  crab: () => shape([[-15, -5], [-10, -14], [0, -16], [11, -14], [15, -5], [0, 0]], c('roof')) + shape([[-13, -10, 1], [-22, -16], [-20, -25, 1], [-17, -20, 1], [-13, -24, 1], [-13, -15]], c('roof')) + shape([[13, -10, 1], [21, -15], [21, -24, 1], [17, -20, 1], [14, -25, 1], [12, -15]], c('roof')) + blob(-5, -18, 3, 3.4, c('moon'), 5) + blob(5, -18, 3, 3.4, c('moon'), 6) + blob(-4, -18, 1.4, 1.5, c('ink'), 5) + blob(6, -18, 1.4, 1.5, c('ink'), 6),
  blocks: () => poly([[-20, 0], [-19, -15], [-4, -15], [-5, 0]], c('roof')) + poly([[-2, 0], [-2, -14], [12, -15], [13, 0]], c('lamp')) + poly([[-12, -15], [-8, -29], [5, -26], [2, -14]], c('leaf')) + blob(-12, -8, 3.6, 3.6, c('moon'), 2) + poly([[2, -4], [5, -11], [9, -4]], c('roof2')),
  duckling: () => shape([[-16, -10, 1], [-6, -10], [-2, -22], [6, -27], [13, -21], [12, -14], [17, -8], [10, 0, 1], [-8, 0, 1]], c('lamp')) + poly([[12, -22], [21, -19], [12, -17]], c('roof')) + blob(6, -21, 1.7, 1.8, c('ink'), 4),
  top: () => shape([[-14, -16, 1], [0, -20], [14, -17, 1], [3, -1, 1], [-1, -1, 1]], c('roof')) + poly([[-12, -12], [11, -13], [8, -8], [-8, -7]], c('moon')) + poly([[-2, -18], [-1, -27], [3, -27], [3, -18]], c('roof2')),
  cat: () => shape([[-24, 0, 1], [-26, -10], [-14, -18], [4, -16], [8, -27, 1], [13, -22], [18, -22], [23, -27, 1], [27, -14], [24, -4], [18, 0, 1]], c('ink')) + arc(13, -14, 6, 1.4, 1, c('moon')) + arc(21, -14, 6, 1.4, 1, c('moon')) + limb([-22, -3], [-36, -4], [-34, -14], 5, 3, c('ink')),
};

TOYS.flask = () => shape([[-9, 0, 1], [-10, -14], [-8, -28, 1], [8, -28, 1], [10, -14], [8, 0, 1]], c('leaf')) + poly([[-7, -28], [-6, -37], [6, -37], [7, -28]], c('moon')) + poly([[-10, -12], [9, -13], [9, -19], [-9, -18]], c('lamp')) + shape([[15, 0, 1], [13, -9, 1], [26, -9, 1], [24, 0, 1]], c('moon'));
TOYS.papers = () => poly([[-20, 0], [-19, -5], [18, -6], [19, 0]], c('moon')) + poly([[-16, -5], [-18, -10], [15, -12], [17, -6]], c('roof')) + poly([[-14, -10], [-12, -14], [19, -15], [17, -11]], c('haze'));

function bedArt(kind) {
  let s = '';
  // the dark gap under the bed
  if (kind !== 'stack' && kind !== 'boat') s += poly([[34, 214], [226, 214], [224, 238], [36, 238]], c('ink'));
  if (kind === 'carved') {
    s += shape([[20, 240, 1], [18, 112, 1], [14, 100], [24, 88], [38, 84], [47, 96], [44, 112, 1], [42, 240, 1]], c('roof2')) + blob(31, 104, 6, 7, c('lamp'), 3) + shape([[31, 120, 1], [36, 136], [31, 152, 1], [26, 136]], c('lamp'));
    s += shape([[222, 240, 1], [222, 168, 1], [218, 158], [230, 148], [242, 158], [240, 168, 1], [240, 240, 1]], c('roof2')) + blob(231, 164, 4, 4.4, c('lamp'), 5);
    s += poly([[40, 204], [224, 205], [224, 220], [40, 219]], c('roof2')) + [66, 98, 130, 162, 194].map((x) => shape([[x - 9, 212, 1], [x, 208], [x + 9, 212, 1], [x, 216]], c('lamp'))).join('');
  } else if (kind === 'iron') {
    for (const [x, top] of [[24, 92], [36, 104], [226, 150], [237, 144]]) s += poly([[x, top], [x + 5, top], [x + 5.5, 240], [x - 0.5, 240]], c('leaf')) + blob(x + 2.5, top - 2, 5, 5, c('lamp'), x);
    s += poly([[24, 112], [41, 113], [41, 118], [24, 117]], c('leaf')) + poly([[24, 150], [41, 150], [41, 155], [24, 155]], c('leaf')) + poly([[226, 166], [242, 165], [242, 170], [226, 171]], c('leaf'));
    s += poly([[30, 206], [240, 205], [240, 213], [30, 214]], c('leaf'));
  } else if (kind === 'bamboo') {
    for (const [x, top] of [[20, 78], [34, 90], [224, 146], [237, 138]]) {
      s += poly([[x, top + 1], [x + 9, top - 1], [x + 9, 240], [x, 240]], c('lamp2'));
      for (let y = top + 20; y < 236; y += 30) s += poly([[x - 1, y], [x + 10, y - 1], [x + 10, y + 2.5], [x - 1, y + 3]], c('roof2'));
    }
    s += poly([[18, 118], [46, 116], [46, 124], [18, 126]], c('lamp2')) + poly([[222, 164], [248, 163], [248, 170], [222, 171]], c('lamp2')) + poly([[26, 205], [240, 204], [240, 215], [26, 216]], c('lamp2')) + [80, 134, 188].map((x) => poly([[x, 203], [x + 3, 203], [x + 3, 217], [x, 217]], c('roof2'))).join('');
  } else if (kind === 'stack') {
    s += shape([[22, 222, 1], [18, 230], [23, 240, 1], [238, 241, 1], [242, 231], [237, 222, 1]], c('leaf')) + shape([[26, 205, 1], [21, 213], [27, 223, 1], [234, 222, 1], [239, 213], [233, 204, 1]], c('roof'));
    for (let x = 46; x < 230; x += 22) s += poly([[x, 206], [x + 6, 206], [x + 5, 222], [x - 1, 222]], c('slip')) + (x < 220 ? blob(x + 12, 231, 3, 3, c('moon'), x) : '');
  } else { // boat: an old fishing boat that got promoted
    s += shape([[8, 128, 1], [22, 138], [28, 176, 1], [120, 196], [222, 178, 1], [240, 150], [262, 128, 1], [258, 176], [236, 226], [214, 241, 1], [52, 241, 1], [24, 214]], c('roof'));
    s += shape([[20, 188, 1], [120, 206], [250, 184, 1], [246, 196, 1], [122, 217], [23, 199, 1]], c('moon'));
    s += blob(246, 160, 5.4, 5, c('moon'), 6) + blob(247.5, 160, 2.4, 2.6, c('ink'), 6);
    s += poly([[60, 241], [70, 230], [84, 241]], c('roof2')) + poly([[180, 241], [194, 230], [204, 241]], c('roof2'));
  }
  // the mattress
  s += shape([[36, 186, 1], [32, 196], [37, 207, 1], [222, 207, 1], [227, 196], [222, 185, 1]], c('mattress'));
  return s;
}

function rugArt(kind) {
  if (kind === 'oval') return blob(356, 247, 112, 15, c('roof2'), 31) + blob(356, 247, 92, 11, c('slip'), 32) + blob(356, 247, 66, 7, c('roof'), 33);
  if (kind === 'round') return blob(356, 247, 104, 16, c('leaf'), 34) + [0, 1, 2, 3, 4, 5, 6].map((i) => shape([[276 + i * 26, 247, 1], [283 + i * 26, 242], [290 + i * 26, 247, 1], [283 + i * 26, 252]], c('lamp'))).join('');
  if (kind === 'patch') return [['roof', 0], ['moon', 1], ['leaf', 2], ['lamp', 3], ['roof2', 4]].map(([k, i]) => poly([[262 + i * 40 - (i * 1), 234], [301 + i * 39, 234], [304 + i * 42 - 6, 260], [252 + i * 42, 260]], c(k))).join('');
  let s = poly([[262, 233], [450, 232], [462, 260], [250, 261]], c('lamp'));
  for (let i = 0; i < 6; i++) s += poly([[276 + i * 30, 233], [285 + i * 30, 233], [284 + i * 32.5, 261], [272 + i * 32.5, 261]], c(i % 2 ? 'roof' : 'leaf'));
  return s;
}

const geckoArt = () => shape([[0, -13, 1], [5, -9], [4, -3], [5, 4], [3, 12], [6, 20], [2, 28, 1], [1, 20], [-3, 12], [-5, 4], [-4, -3], [-5, -9]], c('gecko'))
  + limb([4, -2], [11, -3], [12, -10], 2.6, 2.6, c('gecko')) + limb([-4, -2], [-11, 0], [-13, 6], 2.6, 2.6, c('gecko'))
  + limb([4, 9], [10, 9], [13, 15], 2.6, 2.6, c('gecko')) + limb([-3, 9], [-10, 8], [-12, 2], 2.6, 2.6, c('gecko'))
  + blob(-3, -9, 1.3, 1.4, c('wall'), 3) + blob(3, -9, 1.3, 1.4, c('wall'), 4);

function setArt(R, uid, lit) {
  const pid = `${uid}-wp-${lit}`;
  let s = `<defs>${wallPattern(pid, R.wall[2])}${R.net ? `<pattern id="${pid}n" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">${poly([[0, 0], [1.3, 0], [1.3, 11], [0, 11]], c('net2')) + poly([[0, 0], [11, 0], [11, 1.3], [0, 1.3]], c('net2'))}</pattern>` : ''}</defs>`;
  s += poly([[-20, -20], [500, -20], [500, FLOOR + 2], [-20, FLOOR + 2]], c('wall')) + `<rect x="-20" y="-20" width="520" height="${FLOOR + 20}" fill="url(#${pid})"/>`;
  s += poly([[-20, FLOOR - 9], [500, FLOOR - 10], [500, FLOOR + 1], [-20, FLOOR]], c('skirt'));
  s += poly([[-20, FLOOR], [500, FLOOR + 1], [500, 290], [-20, 290]], c('floor'));
  if (R.floor === 'plank') {
    s += [[219, 1.6], [236, 2], [256, 2.4]].map(([y, w]) => poly([[-20, y], [500, y - 1], [500, y - 1 + w], [-20, y + w * 0.8]], c('seam'))).join('');
    s += [[90, 206, 219], [300, 206, 218], [440, 206, 218], [170, 220, 235], [380, 219, 235], [250, 237, 255], [470, 236, 255], [120, 257, 272], [330, 256, 272]].map(([x, a, b]) => poly([[x, a], [x + 1.8, a], [x + 2.2, b], [x, b]], c('seam'))).join('');
  } else {
    for (let r = 0; r < 4; r++) {
      const y0 = FLOOR + 1 + r * 15 + r * r * 1.2, y1 = FLOOR + 1 + (r + 1) * 15 + (r + 1) * (r + 1) * 1.2, k0 = 1 + r * 0.16, k1 = 1.16 + r * 0.16;
      for (let i = -8; i <= 8; i++) if ((i + r) % 2 === 0) s += poly([[240 + i * 32 * k0, y0], [240 + (i + 1) * 32 * k0, y0], [240 + (i + 1) * 32 * k1, y1], [240 + i * 32 * k1, y1]], c('seam'));
    }
  }
  s += windowArt(R.win, uid, `${uid}-win`);
  // two drawings pinned beside the window: a sun, and somebody with a lot of legs
  s += shape([[276, 62, 1], [300, 58, 1], [302, 88, 1], [279, 91, 1]], c('moon')) + (R.grown ? poly([[276, 62], [300, 58], [300.6, 65], [276.8, 69]], c('roof')) + [0, 1, 2, 3, 4, 5].map((i) => poly([[281 + (i % 3) * 6, 74 + (i > 2 ? 7 : 0) - (i % 3)], [284 + (i % 3) * 6, 73.6 + (i > 2 ? 7 : 0) - (i % 3)], [284 + (i % 3) * 6, 77 + (i > 2 ? 7 : 0) - (i % 3)], [281 + (i % 3) * 6, 77 + (i > 2 ? 7 : 0) - (i % 3)]], c('far'))).join('') : blob(289, 73, 5.4, 5.2, c('roof'), 9) + poly([[281, 85], [297, 82], [297, 84.5], [281, 87.5]], c('leaf')));
  s += anim('shelfjolt', 390, 74, (() => {
    let x = 346, t = poly([[336, 72], [458, 70], [458, 77], [336, 78]], c('roof2')) + poly([[350, 77], [356, 77], [350, 88]], c('roof2')) + poly([[440, 77], [446, 77], [446, 88]], c('roof2'));
    for (const k of R.shelf) { t += at(x, 71.4, THINGS[k]()); x += THING_W[k] + 4; }
    return t;
  })());
  if (R.gecko) s += at(R.gecko[0], R.gecko[1], anim('gecko', 0, 0, geckoArt()), R.gecko[2]);
  s += rugArt(R.rug);
  if (R.net) { // a tent of net from a hoop, looped open on the near side
    s += shape([[84, 4, 1], [122, 4, 1], [150, 50], [196, 96], [238, 126, 1], [246, 170], [250, 216, 1], [6, 216, 1], [10, 150], [30, 84], [62, 40]], c('net'))
      + `<path d="${cut([[84, 4, 1], [122, 4, 1], [150, 50], [196, 96], [238, 126, 1], [246, 170], [250, 216, 1], [6, 216, 1], [10, 150], [30, 84], [62, 40]])}" fill="url(#${pid}n)"/>`
      + shape([[98, 6, 1], [106, 6, 1], [122, 56], [168, 104], [226, 130, 1], [234, 168], [230, 216, 1], [252, 216, 1], [249, 170], [240, 126, 1], [198, 94], [152, 48], [122, 4, 1]], c('net2'))
      + shape([[84, 4, 1], [94, 5, 1], [70, 50], [42, 98], [26, 156], [24, 216, 1], [4, 216, 1], [8, 150], [28, 84], [60, 40]], c('net2'))
      + shape([[74, -2, 1], [103, -9], [132, -2, 1], [134, 7], [103, 13], [73, 7]], c('nethoop')) + poly([[223, 124], [243, 120], [245, 129], [226, 134]], c('nethoop'));
  }
  s += bedArt(R.bed);
  s += at(R.toy === 'cat' ? 134 : 72, 262, TOYS[R.toy]());
  // sandals, one of them the wrong way round
  if (R.toy !== 'cat') s += at(166, 258, shape([[-8, -3], [0, -6], [9, -4], [9, 1], [0, 1], [-8, 1]], c('roof')) + poly([[2, -5], [5, -5], [4, 1], [1, 1]], c('moon'))) + at(187, 264, shape([[-9, -4], [0, -6], [8, -3], [8, 1], [0, 1], [-9, 1]], c('roof')) + poly([[-5, -5], [-2, -5], [-1, 1], [-4, 1]], c('moon')));
  // the hanging lamp
  s += poly([[311, -10], [313, -10], [313.4, 18], [311, 18]], c('cord')) + shape([[306, 17, 1], [318, 17, 1], [322, 24], [338, 36, 1], [286, 36, 1], [302, 24]], c('shade')) + shape([[302, 36, 1], [322, 36, 1], [318, 44], [306, 44]], c('bulb'));
  return s;
}

// ---------- the kid ----------
const HAIRS = ['bowl', 'tuft', 'bun', 'puffs', 'curls', 'cap', 'long'];
const PJ = [['roof', 'moon', 'stripe'], ['leaf', 'lamp', 'dot'], ['moon', 'roof', 'stripe'], ['slip', 'roof', 'dot'], ['haze', 'night', 'check'], ['lamp', 'roof2', 'stripe'], ['night', 'lamp', 'dot'], ['rose', 'moon', 'check']];
const QUILT = [['roof', 'lamp', 'petal'], ['leaf', 'moon', 'dot'], ['night2', 'rose', 'petal'], ['roof2', 'slip', 'stripe'], ['far', 'haze', 'check'], ['leaf2', 'lamp', 'stripe'], ['rose', 'roof', 'petal']];
const BUDDY = ['bunny', 'croc', 'bear', 'duck'];

function kidLook(seed) {
  const r = dice('kid' + seed), pick = (a) => a[Math.floor(r() * a.length)];
  r();
  const tone = Math.floor(r() * 4), pj = pick(PJ);
  let q = pick(QUILT);
  if (q[0] === pj[0] || (q[0] === 'rose' && pj[0] === 'slip') || (q[0] === 'night2' && pj[0] === 'night') || (q[0] === 'far' && pj[0] === 'haze')) q = QUILT[(QUILT.indexOf(q) + 1) % QUILT.length];
  if (q[0] === pj[0]) q = QUILT[1];
  return {
    skin: SKIN[tone], shade: [T.roof2, SKIN[0], SKIN[1], SKIN[2]][tone], cheek: [T.roof2, T.roof, T.roof, T.rose][tone], bump: [SKIN[1], SKIN[2], SKIN[1], SKIN[2]][tone],
    tone, hair: pick(HAIRS), hairInk: tone < 2 ? T.ink : pick([T.ink, T.ink, T.roof2]), pj, quilt: q, buddy: pick(BUDDY), clip: pick([T.lamp, T.roof, T.rose]),
  };
}
const patch = (id, kind, a, b, s = 1) => {
  const wrap = (w, h, inner) => `<pattern id="${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse" patternTransform="scale(${s})"><rect width="${w}" height="${h}" fill="${a}"/>${inner}</pattern>`;
  if (kind === 'stripe') return wrap(14, 40, poly([[2, 0], [7, 0], [7.6, 20], [7, 40], [2, 40], [1.6, 20]], b));
  if (kind === 'dot') return wrap(18, 18, blob(5, 5, 2.9, 2.7, b, 2) + blob(14, 14, 2.6, 2.9, b, 3));
  if (kind === 'check') return wrap(20, 20, poly([[0, 0], [10, 0], [10, 10], [0, 10]], b) + poly([[10, 10], [20, 10], [20, 20], [10, 20]], b));
  return wrap(34, 34, [[17, 2, 0], [17, 2, 90], [17, 2, 180], [17, 2, 270]].map(([, , a2]) => `<g transform="rotate(${a2} 17 17)">${shape([[17, 14, 1], [12.4, 8], [17, 2, 1], [21.4, 8]], b)}</g>`).join('') + blob(0, 0, 2.4, 2.4, b, 3) + blob(34, 0, 2.4, 2.4, b, 3) + blob(0, 34, 2.4, 2.4, b, 3) + blob(34, 34, 2.4, 2.4, b, 3));
};

// Hair in head space: head centre 0,0, about 68 wide and 60 tall, face turned a little to the right.
function hairArt(k, mode) {
  const h = k.hairInk;
  let back = '', front = '';
  if (mode === 'up') { // standing on end, every strand of it
    const tall = { bowl: 24, tuft: 30, bun: 34, puffs: 26, curls: 22, cap: 15, long: 32 }[k.hair], pts = [[-36, 4, 1]];
    const N = 9;
    for (let i = 0; i < N; i++) {
      const a = Math.PI * (1.04 + (i / (N - 1)) * 0.86), len = tall * (i % 2 ? 1.12 : 0.88);
      pts.push([Math.cos(a) * (32 + len) * 0.92 + 1, Math.sin(a) * (27 + len), 1]);
      if (i < N - 1) { const b = Math.PI * (1.04 + ((i + 0.5) / (N - 1)) * 0.86); pts.push([Math.cos(b) * 34 + 1, Math.sin(b) * 31, 1]); }
    }
    pts.push([35, -2, 1], [26, -12], [10, -17], [-12, -16], [-27, -8]);
    front = shape(pts, h);
    if (k.hair === 'bun') front += shape([[-10, -40, 1], [12, -41, 1], [13, -34, 1], [-11, -33, 1]], k.clip);
    if (k.hair === 'cap') front += anim('capfly', 0, -40, at(4, -40, capArt(k, 0, 0), 9, 0.8));
    if (k.hair === 'long') back = shape([[-34, -6, 1], [-46, 10], [-52, 30, 1], [-36, 26], [-24, 34, 1], [-20, 4, 1]], h);
    return { back, front };
  }
  const fly = mode === 'fly' ? -1 : 0; // in the air on the way down
  switch (k.hair) {
    case 'bowl':
      front = shape([[-38, 10, 1], [-39, -10], [-26, -33], [2, -39 + fly * 3], [28, -30], [38, -8], [36, 4, 1], [27, -8, 1], [14, -11], [12, -7, 1], [-2, -11], [-14, -9, 1], [-20, -6], [-27, 10, 1]], h);
      break;
    case 'tuft':
      front = shape([[-36, 2, 1], [-35, -18], [-20, -33], [-8, -35, 1], [-10, -47 + fly * 6, 1], [1, -38, 1], [6, -52 + fly * 6, 1], [11, -36, 1], [20, -44 + fly * 4, 1], [21, -32, 1], [32, -20], [35, -6, 1], [24, -17], [4, -20], [-18, -17], [-28, -4]], h);
      break;
    case 'bun':
      back = blob(-4, -44 + fly * 4, 15, 13, h, 12) + shape([[-16, -36, 1], [8, -37, 1], [7, -30, 1], [-15, -29, 1]], k.clip);
      front = shape([[-36, 8, 1], [-37, -12], [-22, -32], [2, -36], [26, -28], [36, -4, 1], [24, -15], [8, -23, 1], [-14, -18], [-27, -4]], h);
      break;
    case 'puffs':
      back = blob(-36, -24 + fly * 6, 17, 16, h, 13) + blob(37, -26 + fly * 6, 14, 14, h, 14);
      front = shape([[-36, 6, 1], [-36, -14], [-20, -32], [2, -35, 1], [4, -24, 1], [6, -35, 1], [24, -29], [35, -10], [35, 0, 1], [24, -12], [5, -22, 1], [-16, -14], [-28, 0]], h) + blob(-28, -22, 4.6, 4.6, k.clip, 5) + blob(30, -23, 4, 4, k.clip, 6);
      break;
    case 'curls': {
      const p = [];
      for (let i = 0; i <= 8; i++) { const a = Math.PI * (0.96 + (i / 8) * 1.06); p.push([Math.cos(a) * 37 + 1, Math.sin(a) * 34 - 2 + fly * 3, i % 2 ? 13 : 14.5]); }
      back = p.map((q, i) => blob(q[0], q[1], q[2], q[2] * 0.96, h, 40 + i)).join('');
      front = shape([[-34, 2, 1], [-36, -18], [-18, -34], [4, -37], [26, -30], [35, -14], [33, -2, 1], [25, -12, 1], [15, -13], [8, -19, 1], [-4, -14], [-12, -18, 1], [-20, -8], [-28, -4, 1]], h);
      break;
    }
    case 'cap':
      front = shape([[-34, 4, 1], [-34, -10], [-20, -18, 1], [14, -20, 1], [30, -13], [35, 0, 1], [26, -8, 1], [18, -5], [10, -12, 1], [0, -7], [-8, -12, 1], [-18, -5], [-26, 2, 1]], h) + capArt(k, 0, fly);
      break;
    default: // long
      back = shape([[-36, -10, 1], [-40, 14], [-44 + fly * 10, 44 + fly * 12, 1], [-28, 40 + fly * 8], [-10, 46 + fly * 8, 1], [20, 44 + fly * 8, 1], [36 - fly * 8, 40 + fly * 10, 1], [38, 10], [35, -10, 1]], h);
      front = shape([[-37, 14, 1], [-39, -10], [-24, -33], [2, -38], [28, -29], [38, -6], [37, 12, 1], [30, -4], [18, -20, 1], [2, -13], [-14, -12], [-26, -4]], h) + shape([[21, -27, 1], [30, -22], [33, -14, 1], [26, -18]], k.clip);
  }
  return { back, front };
}
function capArt(k, dy, fly) {
  const [a, b] = k.quilt[0] === 'rose' || k.pj[0] === 'rose' || k.pj[0] === 'slip' ? [T.far, T.haze] : [T.rose, T.moon], f = fly ? -16 : 0;
  return at(0, dy, shape([[-37, -10, 1], [-30, -34], [-6, -52 + f * 0.3], [-34, -44 + f], [-56, -26 + f * 2.2], [-58, -14 + f * 2.4], [-66, -24 + f * 2.4], [-52, -52 + f], [-18, -68 + f * 0.4], [16, -54], [32, -32], [37, -14, 1], [10, -22], [-14, -20]], a)
    + shape([[-39, -6, 1], [-39, -17, 1], [-14, -26], [14, -27], [39, -18, 1], [38, -8, 1], [14, -17], [-14, -16]], b) + shape([[-58, -22 + f * 2.5, 1], [-66, -22 + f * 2.5, 1], [-73, -3 + f * 2.7, 1], [-66, -7 + f * 2.7, 1], [-62, -1 + f * 2.7, 1], [-58, -7 + f * 2.7, 1], [-52, -4 + f * 2.7, 1]], b) + shape([[2, -64, 1], [14, -55], [24, -43], [14, -40], [4, -50], [-10, -56, 1]], b));
}

const eye = (x, y, rx, ry, px, py, pr, cls = 'look') => blob(x, y, rx, ry, T.moon, x + 60) + `<g class="rnr-${cls}">${blob(x + px, y + py, pr, pr * 1.08, T.ink, x + 61)}${blob(x + px + pr * 0.3, y + py - pr * 0.4, pr * 0.28, pr * 0.28, T.moon, 3)}</g>`;

function head(k, { hair = 'normal', eyes = '', mouth = '', brows = '', cheeks = 1, extra = '', over = '', lift = 0 }) {
  const H = hairArt(k, hair);
  return H.back + blob(-35, 6, 8, 9.5, k.skin, 15) + blob(-35.5, 6.5, 4, 5.4, k.shade, 16)
    + shape([[-33, 4], [-30, -20], [-8, -32], [17, -31], [32, -14], [35, 5], [29, 22], [9, 31], [-15, 30], [-30, 19]], k.skin)
    + (cheeks ? blob(-13, 14, 7, 5, k.cheek, 17) + blob(28.5, 13, 5, 5, k.cheek, 18) : '')
    + extra + mouth + shape([[9, 3, 1], [14, 5], [15, 10], [10, 11], [6, 9]], k.shade) + (lift ? at(0, -lift, H.front) : H.front) + eyes + brows + over;
}
const hand = (x, y, k, seed = 1, r = 7) => blob(x, y, r, r * 0.95, k.skin, seed);
function openHand(x, y, rot, k, s = 1) { // five fat fingers
  let f = blob(0, -5, 7, 7, k.skin, 3);
  for (const [a, l] of [[-62, 11], [-28, 15], [0, 16.5], [27, 15], [70, 11]]) f += `<g transform="rotate(${a} 0 -4)">${shape([[-2.4, -6, 1], [-2.7, -l - 1], [0, -l - 4], [2.8, -l - 1], [2.4, -6, 1]], k.skin)}</g>`;
  return at(x, y, f, rot, s);
}
function sole(x, y, rot, k, s = 1) { // a bare foot, sole first
  return at(x, y, shape([[-6, 0, 1], [-7, -10], [-8, -18], [0, -22], [8, -18], [6, -9], [6, 0, 1]], k.skin) + shape([[-4, -4], [-4, -11], [0, -14], [3, -10], [3, -4], [0, -2]], k.shade)
    + blob(-6.6, -21.5, 3.6, 3.9, k.skin, 5) + blob(-0.6, -24.6, 2.6, 2.9, k.skin, 6) + blob(4, -23.4, 2.3, 2.6, k.skin, 7) + blob(8, -20.4, 2.1, 2.3, k.skin, 8), rot, s);
}

// The soft toy in the bed. It feels whatever the kid feels.
function buddy(k, mood) {
  const kind = k.buddy, main = { bunny: T.moon, croc: T.leaf, bear: T.haze, duck: T.lamp }[kind], sub = { bunny: T.rose, croc: T.lamp, bear: T.night, duck: T.roof }[kind];
  let s = '';
  const scared = mood === 'scared' || mood === 'wail';
  if (kind === 'bunny') s += (scared ? shape([[-9, -9, 1], [-12, -28], [-8, -38], [-4, -28], [-2, -10, 1]], main) + shape([[2, -10, 1], [6, -28], [11, -37], [13, -26], [9, -8, 1]], main) : shape([[-9, -8, 1], [-15, -24], [-26, -26], [-24, -16], [-10, -2, 1]], main) + shape([[2, -10, 1], [4, -28], [10, -34], [13, -24], [9, -8, 1]], main)) + shape([[5, -14, 1], [7, -24], [10, -28], [10, -20]], sub);
  if (kind === 'bear') s += blob(-11, -10, 6, 6, main, 3) + blob(11, -10, 6, 6, main, 4) + blob(-11, -10, 2.8, 2.8, sub, 3) + blob(11, -10, 2.8, 2.8, sub, 4);
  if (kind === 'duck') s += shape([[-5, -11, 1], [-8, -22, 1], [0, -16, 1], [4, -24, 1], [6, -11, 1]], main);
  if (mood !== 'head') s += shape([[-9, 8, 1], [9, 8, 1], [14, 26], [8, 31], [-8, 31], [-14, 26]], main) + limb([-9, 12], [-17, 14], [-20, scared ? 2 : 22], 7, 7, main) + limb([9, 12], [17, 14], [20, scared ? 2 : 22], 7, 7, main) + blob(0, 21, 6, 7, sub, 7);
  s += blob(0, 0, 15.5, 13.5, main, 9);
  if (kind === 'croc') s += shape([[4, -3], [18, -4], [25, 3], [20, 9], [2, 10]], main) + poly([[7, 5], [10, 9], [13, 5], [16, 9], [19, 5], [21, 8], [23, 4]], T.moon) + poly([[-13, -8], [-12, -17], [-6, -12], [-2, -19], [3, -13], [7, -17], [8, -9]], sub);
  if (kind === 'duck') s += shape([[2, 1, 1], [12, 1], [18, 5, 1], [11, 8], [3, 7, 1]], sub);
  if (kind === 'bear') s += blob(3, 5, 6, 4.4, T.moon, 5) + blob(4, 3, 2, 1.6, T.ink, 5);
  if (kind === 'bunny') s += blob(4, 3, 2, 1.7, sub, 5);
  if (mood === 'asleep') s += arc(-6, -2, 7, 1.4, 0.9, T.ink) + arc(6, -2, 7, 1.4, 0.9, T.ink);
  else if (mood === 'happy') s += arc(-6, -1, 7, -1.6, 0.9, T.ink) + arc(6, -1, 7, -1.6, 0.9, T.ink);
  else if (mood === 'wail') s += poly([[-10, -6], [-3, -3], [-10, 0], [-7, -3]], T.ink) + poly([[10, -6], [3, -3], [10, 0], [7, -3]], T.ink);
  else s += blob(-5, -2, scared ? 4 : 3, scared ? 4.4 : 3.2, kind === 'bunny' ? T.haze : T.moon, 5) + blob(6, -2, scared ? 4 : 3, scared ? 4.4 : 3.2, kind === 'bunny' ? T.haze : T.moon, 6) + blob(-4, -2, 1.6, 1.8, T.ink, 5) + blob(7, -2, 1.6, 1.8, T.ink, 6);
  if (mood === 'wail') s += blob(2, 7, 6, 5, T.ink, 2);
  return s;
}

function kidArt(state, k, uid) {
  const quilt = `url(#${uid}-q)`, pj = `url(#${uid}-p)`, pjMain = T[k.pj[0]], fold = k.quilt[1] === 'moon' || k.quilt[0] === 'rose' ? T.slip : T.moon;
  const pillowUp = shape([[46, 192, 1], [44, 148], [36, 104, 1], [62, 108], [92, 104], [122, 98, 1], [116, 148], [122, 192, 1]], T.moon) + poly([[50, 190], [48, 150], [43, 108], [48, 108.6], [53, 150], [55, 190]], T.haze) + poly([[60, 190], [58, 150], [54, 109], [57, 109], [61, 150], [63, 190]], T.haze);
  const pillowFlat = shape([[34, 176], [38, 160, 1], [66, 156], [100, 162], [112, 158, 1], [118, 176], [112, 190, 1], [74, 187], [38, 191, 1]], T.moon) + shape([[44, 184, 1], [60, 178], [96, 181, 1], [70, 184]], T.haze);
  // the quilt lying low over the lap, hanging over the side of the bed
  const lap = (feet = 1) => shape([[52, 196, 1], [62, 176], [92, 168], [128, 166], [160, 172], [190, 168], [214, 172], [230, 190, 1], [234, 212, 1], [214, 218], [192, 213], [168, 219], [140, 214], [112, 219], [84, 214], [54, 218, 1]], quilt)
    + shape([[52, 197, 1], [61, 175], [92, 166], [128, 164, 1], [130, 171, 1], [94, 174], [66, 182], [57, 199, 1]], fold);

  if (state === 'peek') {
    return pillowUp + anim('peekbob', 104, 186, at(106, 112, head(k, {
      eyes: eye(-6, 0, 11.5, 13, 4, 0, 5.6) + eye(21, 0, 10.5, 12.5, 4, 0, 5.4),
      brows: arc(-8, -17, 17, -2.6, 1.6, k.hairInk) + arc(23, -17, 14, -2.6, 1.6, k.hairInk), cheeks: 0,
    }), 0, 1.06)) + anim('peektoy', 176, 180, at(178, 140, buddy(k, 'head'), 6))
      + anim('peekpull', 120, 216, shape([[40, 214, 1], [46, 166], [58, 134], [68, 128, 1], [104, 131], [144, 126, 1], [158, 138], [178, 148], [198, 146], [216, 164], [230, 190], [234, 212, 1], [214, 218], [192, 213], [168, 219], [140, 214], [112, 219], [84, 214], [62, 219]], quilt)
        + shape([[52, 142, 1], [60, 129], [70, 125, 1], [104, 128], [145, 123, 1], [158, 134, 1], [150, 140, 1], [142, 133], [104, 138], [72, 135], [58, 146, 1]], fold)
        + [[62, 130, -8], [70.5, 127.5, -3], [79, 127.5, 2], [135, 126, -4], [143.5, 125, 2], [152, 128, 10]].map(([x, y, a]) => at(x, y, shape([[-3.7, 8], [-3.6, -2], [-2, -5.4], [2, -5.4], [3.6, -2], [3.5, 8], [1.6, 11], [-1.8, 11]], k.skin) + shape([[-2, 6], [0, 5], [2, 6], [1.8, 9.4], [-1.8, 9.4]], k.shade), a)).join(''));
  }

  if (state === 'shiver') {
    const goose = [[-20, 4], [-22, 18], [-4, 21], [2, 24], [22, 20], [31, 4], [-14, 24], [-25, 11]].map(([x, y], i) => blob(x, y, 1.5, 1.5, k.bump, i)).join('');
    const teeth = shape([[-1, 15, 1], [10, 13.6], [23, 15, 1], [23.5, 24, 1], [10, 25], [-1, 24, 1]], T.ink) + poly([[0.6, 16], [22, 16], [22, 20], [18.6, 18], [15.4, 21], [12, 18], [8.6, 21], [5.4, 18], [0.6, 20.4]], T.moon) + poly([[0.6, 23.4], [0.6, 21.6], [4, 22.8], [7, 20], [10.4, 22.8], [13.6, 20], [17, 22.8], [22, 20.8], [22, 23.4]], T.moon);
    const wob = (x, y, f) => shape([[x, y, 1], [x + 5 * f, y + 6], [x, y + 12], [x + 5 * f, y + 19], [x + 1, y + 26, 1], [x + 1.6 * f, y + 19], [x - 4 * f, y + 12], [x + 1.6 * f, y + 6]], 'var(--mark)');
    const kid = shape([[84, 124, 1], [124, 124, 1], [136, 150], [138, 190, 1], [72, 190, 1], [74, 148]], pj)
      + limb([84, 134], [62, 152], [92, 160], 15, 12, pj) + limb([124, 134], [146, 152], [116, 158], 15, 12, pj) + hand(118, 152, k, 4, 7.4) + hand(92, 154, k, 5, 7.4)
      + at(104, 100, head(k, { hair: 'up', extra: goose, mouth: teeth, cheeks: 0, eyes: eye(-7, -2, 12.5, 14, 3, 0, 3.6, 'still') + eye(21, -2, 11.5, 13.5, 3, 0, 3.5, 'still'), brows: arc(-9, -21, 16, -3, 1.8, k.tone < 2 ? T.moon : k.hairInk, 'transform="rotate(-8 -9 -21)"') + arc(24, -21, 13, -3, 1.8, k.tone < 2 ? T.moon : k.hairInk, 'transform="rotate(8 24 -21)"') }));
    const lump = shape([[34, 214, 1], [40, 176], [58, 142], [92, 124], [124, 128], [148, 148], [176, 166], [208, 170], [230, 190, 1], [234, 212, 1], [214, 218], [192, 213], [168, 219], [140, 214], [112, 219], [84, 214], [54, 219]], quilt);
    const peep = shape([[84, 204, 1], [86, 186], [106, 178], [128, 185], [134, 203, 1], [110, 208]], T.ink) + g(eye(101, 194, 6.6, 7.4, 1.6, 0, 3, 'still') + eye(118, 194, 6.6, 7.4, 1.6, 0, 3, 'still'), 'class="rnr-blink" style="transform-origin:110px 194px"');
    return pillowUp + `<g clip-path="url(#${uid}-bed)"><g class="rnr-dive"><g class="rnr-shake">${wob(50, 82, -1) + wob(40, 92, -1) + wob(158, 82, 1) + wob(168, 92, 1)}${kid}</g></g></g>`
      + g(lap(), 'class="rnr-lapA"') + `<g clip-path="url(#${uid}-bed)"><g class="rnr-toyA"><g class="rnr-shake">${at(188, 146, buddy(k, 'scared'))}</g></g></g>`
      + `<g class="rnr-lumpB" style="transform-origin:120px 216px"><g class="rnr-tremble" style="transform-origin:120px 216px">${shape([[84, 134, 1], [78, 112, 1], [89, 122, 1], [92, 102, 1], [101, 120, 1], [109, 100, 1], [113, 120, 1], [124, 110, 1], [121, 134, 1]], k.hairInk)}${shape([[172, 214, 1], [172, 184], [186, 164], [202, 166], [214, 186], [214, 214, 1]], quilt)}${shape([[190, 166, 1], [186, 150, 1], [194, 160, 1], [199, 148, 1], [201, 167, 1]], { bunny: T.moon, croc: T.leaf, bear: T.haze, duck: T.lamp }[k.buddy])}${lump}${peep}</g></g>`;
  }

  if (state === 'asleep') {
    const zed = (x, y, s, i) => `<g class="rnr-zed rnr-z${i}">${at(x, y, poly([[-6, -7], [7, -8], [7, -4], [0, 3], [7, 2.4], [7, 6.4], [-7, 7], [-7, 3], [0, -4], [-6, -3.4]], 'var(--mark)'), 8, s)}</g>`;
    return pillowFlat + at(86, 154, head(k, { hair: 'flat', eyes: arc(-7, -1, 18, 3.4, 1.7, k.tone === 0 ? T.ink : T.ink) + arc(21, -1, 15, 3.4, 1.7, T.ink), mouth: anim('snore', 12, 19, blob(12, 19, 4.6, 4.2, T.ink, 4)), brows: '' }), -34, 0.98)
      + limb([208, 178], [214, 172], [224, 168], 12, 9, k.skin) + anim('toes', 222, 170, sole(222, 170, 14, k, 0.94))
      + anim('breath', 150, 216, shape([[70, 214, 1], [78, 190], [100, 172], [116, 158], [146, 148], [176, 156], [198, 168], [212, 176], [220, 192, 1], [226, 212, 1], [206, 218], [184, 213], [160, 219], [134, 214], [108, 219], [88, 214]], quilt)
        + shape([[72, 206, 1], [80, 188], [100, 170], [116, 156, 1], [123, 162, 1], [108, 178], [90, 194], [83, 211, 1]], fold)
        + at(150, 138, buddy(k, 'asleep'), 14, 0.95) + limb([112, 180], [128, 164], [150, 164], 13, 11, pj) + hand(155, 163, k, 5, 7.4))
      + zed(128, 112, 0.8, 1) + zed(142, 92, 1.05, 2) + zed(160, 66, 1.35, 3);
  }

  if (state === 'giggle') {
    const ray = (x, y, r, l) => at(x, y, poly([[-1.8, 0], [2, 0], [0.8, -l], [-1, -l]], 'var(--mark)'), r);
    return pillowUp + anim('kickA', 196, 180, limb([176, 182], [186, 166], [194, 152], 14, 11, pj) + sole(195, 152, 12, k, 0.95)) + anim('kickB', 214, 184, limb([196, 184], [208, 172], [218, 160], 14, 11, pj) + sole(219, 160, 22, k, 0.95))
      + anim('rock', 100, 190, shape([[80, 118, 1], [120, 118, 1], [132, 148], [136, 192, 1], [66, 192, 1], [70, 148]], pj)
        + at(98, 94, head(k, {
          eyes: arc(-8, -2, 20, -4.6, 2.2, T.ink) + arc(21, -2, 17, -4.6, 2.2, T.ink),
          mouth: shape([[-8, 9, 1], [8, 11], [27, 8, 1], [22, 22], [9, 28], [-3, 22]], T.ink) + shape([[-6, 10, 1], [8, 12], [25, 9, 1], [23, 14, 1], [14, 15, 1], [13, 12.5, 1], [9, 12.5, 1], [9, 16, 1], [-4, 14, 1]], T.moon) + shape([[-1, 22], [9, 18], [19, 21], [9, 27]], T.rose),
          brows: arc(-9, -16, 15, -2.4, 1.6, k.hairInk) + arc(23, -16, 12, -2.4, 1.6, k.hairInk),
        }), -9, 1.04)
        + limb([82, 130], [58, 158], [92, 166], 16, 12, pj) + hand(96, 164, k, 5, 8)
        + anim('point', 120, 132, limb([116, 130], [142, 134], [164, 112], 17, 12, pj) + hand(169, 106, k, 6, 8.4) + shape([[168, 99, 1], [188, 88], [192, 91], [190, 95], [175, 108, 1]], k.skin) + shape([[162, 103, 1], [163, 93], [167, 92], [169, 102, 1]], k.skin)))
      + ray(143, 70, 34, 14) + ray(151, 82, 62, 14) + ray(131, 60, 10, 13)
      + lap() + anim('rockB', 158, 176, at(158, 154, buddy(k, 'happy'), 8));
  }

  if (state === 'wail') {
    const burst = (R1, R2, n, fill, seed) => { const r = dice(seed), p = []; for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, q = i % 2 ? R2 : R1 * (0.86 + r() * 0.3); p.push([110 + Math.cos(a) * q, 98 + Math.sin(a) * q * 0.92]); } return poly(p, fill); };
    const jaw = shape([[-33, 6], [-30, -24], [-8, -40], [18, -38], [33, -20], [37, 10], [36, 34], [22, 52], [2, 56], [-20, 48], [-32, 30]], k.skin);
    const bigMouth = shape([[-24, 14], [-14, 0], [6, -4], [26, 0], [34, 14], [30, 36], [8, 49], [-15, 41], [-25, 28]], T.ink)
      + shape([[-20, 8, 1], [-12, 0], [6, -3], [24, 1], [31, 9, 1], [23, 13, 1], [15, 10.6, 1], [14, 15.4, 1], [1, 15.6, 1], [0, 10.6, 1], [-10, 12.6, 1]], T.moon)
      + shape([[-18, 36], [-6, 28], [6, 30], [18, 27], [27, 34], [9, 46.6], [-10, 42]], T.rose) + anim('uvula', 7, 10, shape([[4.4, 10, 1], [10, 10, 1], [11, 20], [7, 26], [3.4, 20]], T.roof));
    const squeeze = poly([[-22, -22], [-1, -12.5], [-22, -3], [-19.6, -8.6], [-11, -12.5], [-20.4, -16.6]], T.ink) + poly([[32, -22], [13, -12.5], [32, -3], [29.4, -8.6], [21.4, -12.5], [30.4, -16.6]], T.ink);
    return anim('burst', 110, 98, burst(118, 72, 13, 'var(--burst)', 'w1')) + anim('burst2', 110, 98, burst(86, 58, 13, 'var(--burst2)', 'w2'))
      + pillowFlat
      + anim('fling', 200, 190, shape([[168, 96, 1], [184, 60], [206, 72], [226, 42], [246, 60], [270, 34, 1], [280, 66], [262, 84], [268, 108], [244, 104], [236, 126], [212, 112], [196, 128, 1]], quilt) + shape([[168, 96, 1], [184, 60], [189, 64], [179, 92], [202, 120], [196, 128, 1]], fold))
      + anim('howl', 106, 190,
        limb([86, 168], [70, 182], [58, 176], 18, 14, pj) + limb([124, 168], [142, 184], [154, 176], 18, 14, pj) + sole(52, 184, -34, k, 0.9) + sole(162, 184, 34, k, 0.9)
        + shape([[84, 122, 1], [128, 122, 1], [138, 154], [136, 194, 1], [76, 194, 1], [74, 154]], pj)
        + anim('armL', 86, 136, limb([88, 134], [62, 134], [46, 104], 16, 12, pj) + openHand(45, 103, -24, k)) + anim('armR', 126, 136, limb([124, 134], [152, 136], [168, 106], 16, 12, pj) + openHand(169, 105, 24, k))
        + at(104, 88, head(k, { hair: 'up', cheeks: 0, extra: jaw, over: bigMouth + squeeze, lift: 14 }), -7, 1.1))
      + anim('toyfly', 200, 150, at(206, 156, buddy(k, 'wail'), 28, 0.95));
  }

  // up: wide awake and bouncing
  return shape([[32, 176], [36, 156, 1], [56, 160], [74, 154, 1], [82, 172], [80, 190, 1], [56, 187], [34, 191, 1]], T.moon) + shape([[40, 185, 1], [52, 176], [72, 178, 1], [56, 183]], T.haze) + shape([[160, 214, 1], [156, 186], [172, 164], [194, 170], [206, 154], [226, 166], [234, 190], [238, 214, 1], [216, 219], [196, 214], [178, 219]], quilt) + shape([[166, 176, 1], [174, 163], [194, 169], [206, 153, 1], [211, 158, 1], [198, 178], [176, 172], [170, 182, 1]], fold)
    + anim('toybounce', 192, 160, at(196, 124, buddy(k, 'happy'), 14))
    + at(10, 0, anim('squash', 104, 188, anim('bounce', 104, 188,
      limb([92, 150], [82, 162], [84, 174], 17, 14, pj) + limb([116, 150], [128, 160], [128, 172], 17, 14, pj) + shape([[92, 172, 1], [90, 180], [74, 183], [72, 177], [80, 170, 1]], k.skin) + shape([[122, 170, 1], [121, 178], [136, 183], [142, 178], [134, 169, 1]], k.skin)
      + shape([[86, 108, 1], [122, 108, 1], [128, 132], [130, 156, 1], [78, 156, 1], [80, 132]], pj)
      + anim('armL', 88, 118, limb([90, 118], [66, 120], [54, 92], 15, 12, pj) + openHand(53, 91, -20, k)) + anim('armR', 120, 118, limb([118, 118], [144, 120], [156, 92], 15, 12, pj) + openHand(157, 91, 20, k))
      + at(103, 82, head(k, { hair: 'fly', eyes: eye(-7, -2, 9.5, 11, 2, 0, 5.6) + eye(21, -2, 8.8, 10.5, 2, 0, 5.4), mouth: shape([[-5, 11, 1], [8, 13], [24, 10, 1], [20, 21], [9, 26], [-1, 21]], T.ink) + shape([[-3, 12, 1], [8, 14], [22, 11, 1], [21, 15, 1], [8, 17], [-2, 16, 1]], T.moon) + shape([[2, 22], [9, 19], [17, 21], [9, 25]], T.rose), brows: arc(-9, -17, 15, -2.6, 1.6, k.hairInk) + arc(23, -17, 12, -2.6, 1.6, k.hairInk) })))));
}

// ---------- grown-ups ----------
// Longer than the bed, and trying to be sensible about it. Head space here is about 54 wide and 64 tall.
const HE = /^(pak|opa|kakek|engkong|bapak|om)\b/i, SHE = /^(bu|ibu|nenek|popo|oma|etek|tante|eyang)\b/i;
function grownLook(seed, old) {
  const k = kidLook(seed), r = dice('grown' + seed), pick = (a) => a[Math.floor(r() * a.length)], who = HE.test(seed) ? 'he' : SHE.test(seed) ? 'she' : '';
  r();
  k.old = old; k.who = who; if (k.tone === 0) k.shade = SKIN[1]; // a nose this size must not be red
  k.hair = pick(old ? { he: ['tufts', 'strands'], she: ['scarf', 'whitebun'], '': ['whitebun', 'whitecrop'] }[who] : { he: ['crop', 'thin'], she: ['rollers', 'bonnet', 'knot'], '': ['bob', 'knot', 'curly'] }[who]);
  k.hairInk = old ? T.moon : T.ink; k.brow = k.hairInk;
  k.face = who === 'he' ? (old ? pick(['walrus', 'beard']) : pick(['moustache', 'stubble', 'moustache'])) : '';
  k.wear = who === 'she' ? pick(['daster', 'daster', 'jacket']) : who === 'he' ? pick(['jacket', 'singlet']) : pick(['jacket', 'daster']);
  if (k.wear === 'daster') k.pj = [k.pj[0], k.pj[1], 'petal'];
  k.scarf = pick(k.quilt[0] === 'leaf' || k.quilt[0] === 'leaf2' ? [[T.roof, T.slip], [T.far, T.haze]] : [[T.leaf, T.lamp], [T.far, T.haze]]);
  const pale = k.wear === 'singlet' || k.pj[0] === 'moon' || k.pj[0] === 'slip';
  k.cat = pick(pale ? [[T.lamp, T.roof2], [T.far, T.haze]] : k.pj[0] === 'lamp' ? [[T.moon, T.roof], [T.far, T.haze]] : [[T.lamp, T.roof2], [T.moon, T.roof]]); // never dark: whatever stands behind it is
  k.prop = old && (who === 'he' || r() < 0.4) ? 'cat' : 'sandal';
  k.sandal = pick([[T.roof, T.moon], [T.leaf, T.lamp]]); if (k.sandal[0] === T[k.pj[0]]) k.sandal = [T.lamp, T.roof2];
  return k;
}

function grownHair(k, mode) {
  const h = k.hairInk, up = mode === 'up', sh = k.old ? T.haze : h;
  let back = '', front = '';
  const swept = shape([[-28, 6, 1], [-30, -12], [-18, -32], [4, -37], [24, -28], [30, -6, 1], [22, -17], [8, -24, 1], [-10, -20], [-22, -6]], h);
  const spikes = (n, len, y = 0) => { const p = [[-29, 2 + y, 1]]; for (let i = 0; i < n; i++) { const a = Math.PI * (1.06 + (i / (n - 1)) * 0.84); p.push([Math.cos(a) * (27 + len) + 1, Math.sin(a) * (30 + len * (i % 2 ? 1.15 : 0.85)) + y, 1]); if (i < n - 1) { const b = Math.PI * (1.06 + ((i + 0.5) / (n - 1)) * 0.84); p.push([Math.cos(b) * 28 + 1, Math.sin(b) * 34 + y, 1]); } } p.push([29, -2 + y, 1], [21, -16 + y], [4, -23 + y], [-14, -18 + y], [-23, -6 + y]); return shape(p, h); };
  switch (k.hair) {
    case 'crop': front = up ? spikes(8, 12) : swept + shape([[-12, -34, 1], [10, -40], [27, -26], [12, -27]], h); break;
    case 'thin':
      front = shape([[-26, 8, 1], [-31, -8], [-24, -24, 1], [-20, -10], [-21, 6, 1]], h) + shape([[25, 4, 1], [30, -10], [23, -24, 1], [21, -10]], h)
        + (up ? shape([[-10, -29, 1], [-16, -48, 1], [-6, -34, 1], [-2, -52, 1], [2, -33, 1], [12, -48, 1], [10, -28, 1]], h) : shape([[-22, -20, 1], [-8, -34], [16, -32], [24, -20, 1], [12, -27], [-6, -28]], h));
      break;
    case 'bob':
      back = shape([[-27, -14, 1], [-37, 12], [up ? -46 : -35, 38, 1], [-14, 35], [18, 37], [up ? 44 : 34, 36, 1], [35, 8], [28, -14, 1]], h);
      front = up ? spikes(7, 11) : shape([[-28, 14, 1], [-31, -12], [-17, -34], [6, -38], [26, -28], [32, -6], [31, 14, 1], [24, -5], [9, -19, 1], [-8, -12], [-21, -1]], h); break;
    case 'knot': case 'whitebun':
      back = up ? shape([[-26, -30, 1], [-34, -50, 1], [-20, -46, 1], [-14, -62, 1], [-6, -46, 1], [6, -56, 1], [4, -34, 1]], h) : blob(-14, -41, 14, 12, h, 12) + shape([[-24, -36], [-14, -40], [-4, -36], [-14, -34]], sh);
      front = swept + (k.old ? shape([[-22, -20, 1], [-6, -31], [16, -28, 1], [-4, -27]], sh) : ''); break;
    case 'curly': case 'whitecrop':
      back = [[-28, -4], [-30, -18], [-20, -31], [-5, -38], [11, -37], [24, -27], [31, -12]].map((q, i) => blob(q[0] * (up ? 1.18 : 1), q[1] * (up ? 1.2 : 1), 11, 10.4, h, 60 + i)).join('');
      front = shape([[-28, 2, 1], [-29, -18], [-8, -32], [14, -31], [30, -12], [29, 0, 1], [22, -13], [6, -20], [-12, -17], [-22, -4]], h); break;
    case 'rollers':
      front = swept + [[-22, -29, -42], [-6, -39, -12], [12, -38, 16], [26, -26, 44]].map(([x, y, a], i) => at(x * (up ? 1.2 : 1), y * (up ? 1.24 : 1), shape([[-8, -6, 1], [0, -7.4], [8, -6, 1], [9, 0], [8, 6, 1], [0, 7], [-8, 6, 1], [-9, 0]], i % 2 ? T.lamp : T.rose) + poly([[-2, -7], [1, -7], [1, 7], [-2, 7]], i % 2 ? T.roof : T.moon), a)).join(''); break;
    case 'bonnet':
      front = shape([[-28, 6, 1], [-27, -8], [-16, -18], [6, -21], [25, -11], [30, 2, 1], [24, -8], [6, -15], [-14, -12]], h)
        + at(0, up ? -9 : 0, shape([[-31, -7, 1], [-42, -24], [-30, -46], [-4, -53], [24, -46], [36, -26], [31, -8, 1], [12, -19], [-12, -18]], k.scarf[0]) + shape([[-33, -3, 1], [-32, -13, 1], [-10, -23], [12, -23], [32, -13, 1], [33, -4, 1], [12, -15], [-12, -14]], k.scarf[1]) + blob(-18, -35, 3.4, 3, k.scarf[1], 4) + blob(2, -42, 3.2, 3.2, k.scarf[1], 5) + blob(20, -33, 3.2, 3, k.scarf[1], 6)); break;
    case 'scarf':
      back = shape([[-26, -20, 1], [-38, 4], [-40, 34, 1], [-22, 46], [2, 40], [26, 46], [38, 32, 1], [36, 2], [26, -22, 1]], k.scarf[0]);
      front = at(0, up ? -7 : 0, shape([[-31, 16, 1], [-35, -10], [-20, -36], [4, -42], [27, -33], [36, -8], [32, 16, 1], [26, -4], [14, -18], [0, -21], [-14, -17], [-25, -3]], k.scarf[0]) + shape([[-31, 16, 1], [-29, -5], [-16, -20], [0, -25], [16, -21], [29, -6], [32, 16, 1], [26, -4], [14, -18], [0, -21], [-14, -17], [-25, -3]], k.scarf[1]) + [[-24, -22], [-8, -33], [12, -33], [27, -19]].map(([x, y], i) => blob(x, y, 2.6, 2.4, k.scarf[1], i)).join('')); break;
    default: { // tufts and strands: a fine bald head, and what is left of the hair
      const o = up ? 1 : 0;
      front = shape([[-24, 10, 1], [-34, 6 - o * 4], [-42 - o * 8, -2 - o * 14, 1], [-35, -8 - o * 4], [-41 - o * 5, -17 - o * 16, 1], [-29, -20 - o * 6], [-21, -14, 1], [-21, 0]], h) + shape([[25, 6, 1], [33, 1 - o * 3], [39 + o * 8, -7 - o * 14, 1], [31, -10 - o * 3], [35 + o * 3, -19 - o * 14, 1], [24, -18, 1], [22, -4]], h)
        + (k.hair === 'strands' ? (up ? [-10, 0, 10].map((x, i) => shape([[x - 2, -28, 1], [x - 5 + i * 3, -46], [x - 8 + i * 8, -60 + (i % 2) * -5, 1], [x + 1 + i * 2, -46], [x + 2.4, -28, 1]], h)).join('') : [0, 5, 10].map((d) => shape([[-22, -20 - d * 0.3, 1], [-6, -30 - d * 0.5], [22 - d * 0.6, -21 - d * 0.8, 1], [-4, -27.5 - d * 0.5]], h)).join('')) : shape([[-4, -26, 1], [6, -28.6], [15, -23, 1], [6, -25.6]], T.moon));
    }
  }
  return { back, front };
}

function grownHead(k, { hair = 'normal', eyes = '', mouth = '', extra = '', over = '', long = 0, chin = 1 }) {
  const H = grownHair(k, hair), scarf = k.hair === 'scarf', face = [];
  if (k.face === 'moustache') face.push(shape([[11, 13, 1], [2, 13], [-6, 19, 1], [3, 19], [12, 16.6], [21, 19], [28, 18, 1], [21, 12.6]], k.brow));
  if (k.face === 'walrus' || k.face === 'beard') face.push(shape([[11, 12, 1], [0, 13], [-12, 24, 1], [-2, 24], [12, 19], [23, 23], [32, 21, 1], [23, 12]], T.moon) + shape([[11, 14, 1], [4, 17], [-2, 21, 1], [6, 19.6]], T.haze));
  if (k.face === 'stubble') face.push([[-16, 20], [-11, 25], [-5, 28], [2, 29.6], [9, 29.4], [16, 27], [21, 22]].map(([x, y], i) => blob(x, y + long, 1.5, 1.4, k.shade, i)).join(''));
  const beard = k.face === 'beard' ? shape([[-25, 6, 1], [-24, 26 + long], [-8, 42 + long], [2, 50 + long, 1], [8, 40 + long], [25, 26 + long], [28, 4, 1], [22, 18], [10, 23 + long], [-6, 23 + long], [-18, 18]], T.moon) : '';
  return H.back + (scarf ? '' : blob(-27, 3, 6.6, 9, k.skin, 15) + blob(-27.5, 4, 3, 5, k.shade, 16))
    + shape([[-26, 3], [-24, -20], [-7, -32], [15, -31], [27, -16], [29, 4], [25, 21 + long * 0.6], [13, 33 + long], [-5, 33 + long], [-19, 24 + long * 0.6]], k.skin)
    + (k.old ? arc(-7, 8, 13, 1.2, 0.9, k.shade) + arc(17, 8, 11, 1.2, 0.9, k.shade) + arc(-20, 15, 7, 2, 0.9, k.shade, 'transform="rotate(66 -20 15)"') : '') + extra + beard + mouth
    + H.front + eyes + shape([[8, -4, 1], [15, 1], [21, 9], [17, 14], [8, 13.6], [5, 9]], k.shade) + face.join('') + over;
}
const brow = (k, x, y, w, a, t = 2.4) => arc(x, y, w, -2.2, t, k.old ? (k.skin === SKIN[3] ? T.haze : T.moon) : k.brow === T.ink && k.tone === 0 ? T.ink : k.brow, `transform="rotate(${a} ${x} ${y})"`);
const gEyes = (k, rx, ry, pr, px = 2.4, cls = 'look') => eye(-7, -3, rx, ry, px, 0, pr, cls) + eye(16, -3, rx * 0.92, ry * 0.97, px, 0, pr * 0.97, cls);
const lids = (k, y) => shape([[-18, -16, 1], [4, -16, 1], [5, y, 1], [-7, y + 1.4], [-18, y + 0.6, 1]], k.skin) + shape([[6, -16, 1], [27, -16, 1], [27, y + 0.6, 1], [16, y + 1.4], [6, y, 1]], k.skin);

// Night clothes, sitting up. Shoulders at y = 122.
function torso(k, pj) {
  const [, b] = k.pj, B = T[b], body = [[84, 117, 1], [118, 117, 1], [136, 126], [141, 158], [142, 196, 1], [64, 196, 1], [65, 158], [68, 126]], neck = shape([[90, 100, 1], [112, 100, 1], [115, 122], [101, 134], [87, 122]], k.skin);
  if (k.wear === 'singlet') return shape(body, k.skin) + neck + shape([[78, 119, 1], [86, 117, 1], [92, 136], [102, 140], [112, 136], [117, 117, 1], [125, 119, 1], [128, 142], [139, 156, 1], [142, 196, 1], [64, 196, 1], [67, 156, 1], [76, 142]], T.moon) + shape([[84, 150, 1], [86, 170], [84, 192, 1], [81, 170]], T.haze) + shape([[118, 150, 1], [121, 170], [119, 192, 1], [116, 170]], T.haze);
  if (k.wear === 'daster') return shape(body, pj) + neck + shape([[84, 116, 1], [87, 128], [101, 138], [115, 128], [119, 116, 1], [122, 118, 1], [119, 132], [101, 144], [83, 132], [80, 118, 1]], B);
  return shape(body, pj) + neck + shape([[82, 113, 1], [90, 111, 1], [101, 146, 1], [91, 142, 1], [87, 134, 1], [80, 133, 1]], B) + shape([[112, 111, 1], [120, 113, 1], [123, 133, 1], [116, 134, 1], [111, 142, 1], [101, 146, 1]], B) + blob(102, 158, 2.4, 2.4, B, 3) + blob(102, 174, 2.4, 2.4, B, 4);
}
function arm(k, pj, a, m, b, w = 17) {
  if (k.wear === 'jacket') { // plain sleeves, so they read against the pattern, with a cuff
    const cuff = (t) => [0, 1].map((i) => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * m[i] + t * t * b[i]), e = cuff(0.86);
    return limb(a, m, b, w, w * 0.78, T[k.pj[0]]) + limb(e, [(e[0] + b[0]) / 2, (e[1] + b[1]) / 2], b, w * 0.86, w * 0.86, T[k.pj[1]]);
  }
  const mid = [a[0] * 0.42 + m[0] * 0.48 + b[0] * 0.1, a[1] * 0.42 + m[1] * 0.48 + b[1] * 0.1], q = [(a[0] + m[0]) / 2, (a[1] + m[1]) / 2];
  return limb(a, m, b, w * 0.86, w * 0.66, k.skin) + (k.wear === 'daster' ? limb(a, q, mid, w * 1.1, w * 1.24, pj) : '');
}
const sandal = (k) => shape([[-7, 10, 1], [-7.6, -6], [-7, -22], [0, -29], [7, -22], [6, -6], [6.6, 10, 1], [0, 13]], k.sandal[0]) + shape([[-6, -10, 1], [0, -20, 1], [6, -10, 1], [4, -9, 1], [0, -15.6, 1], [-4, -9, 1]], k.sandal[1]);
// The cat. It has seen worse. Sits on y = 0.
function cat(k, mood) {
  const [a, b] = k.cat, dark = a === T.ink, line = dark ? T.moon : T.ink;
  if (mood === 'asleep') return shape([[-24, 0, 1], [-25, -10], [-14, -18], [6, -17], [20, -12], [25, -3], [22, 0, 1]], a) + shape([[-26, -8], [-23, -22, 1], [-16, -17], [-10, -23, 1], [-6, -10], [-12, -1], [-22, -1]], a) + arc(-20, -9, 6, 1.4, 0.9, line) + arc(-11, -9, 6, 1.4, 0.9, line) + shape([[0, -17, 1], [4, -9], [7, -17, 1]], b) + shape([[11, -15, 1], [14, -8], [17, -13, 1]], b) + limb([22, -4], [8, 1], [-8, -2], 6, 5, a);
  const flat = mood === 'loud';
  return limb([12, -4], [26, -2], [27, -15], 6, 5, a) + shape([[-13, 0, 1], [-14, -14], [-8, -26], [8, -26], [14, -14], [13, 0, 1]], a) + shape([[-14, -8, 1], [-6, -10], [-13, -13, 1]], b) + shape([[14, -8, 1], [6, -10], [13, -13, 1]], b)
    + shape(flat ? [[-15, -32], [-22, -38, 1], [-8, -43], [8, -43], [22, -38, 1], [15, -32], [8, -23], [-8, -23]] : [[-15, -32], [-15, -49, 1], [-6, -43], [6, -43], [15, -49, 1], [15, -32], [8, -23], [-8, -23]], a) + shape([[-3, -43, 1], [0, -36], [3, -43, 1]], b)
    + blob(-6.4, -34, 4.4, 4, T.moon === a ? T.lamp : dark ? T.lamp : T.moon, 3) + blob(6.4, -34, 4.4, 4, T.moon === a ? T.lamp : dark ? T.lamp : T.moon, 4) + blob(-5.4, -33.4, 1.4, 2.4, T.ink, 5) + blob(7.4, -33.4, 1.4, 2.4, T.ink, 6)
    + (mood === 'hidden' ? '' : poly([[-11.6, -39], [-1.4, -39], [-1.6, -34.6], [-11.4, -34.4]], a) + poly([[1.4, -39], [11.6, -39], [11.4, -34.4], [1.6, -34.6]], a)) + shape([[-2, -29.6, 1], [2, -29.6, 1], [0, -27.4, 1]], T.rose) + arc(0, -26, 8, -0.8, 0.8, line);
}

function grownArt(state, k, uid) {
  const quilt = `url(#${uid}-q)`, pj = `url(#${uid}-p)`, fold = k.quilt[1] === 'moon' || k.quilt[0] === 'rose' ? T.slip : T.moon, isCat = k.prop === 'cat';
  const pillow = shape([[44, 192, 1], [42, 150], [33, 108, 1], [60, 112], [92, 108], [126, 104, 1], [118, 150], [122, 192, 1]], T.moon) + poly([[49, 190], [47, 152], [41, 112], [46, 112.6], [52, 152], [54, 190]], T.haze);
  // too long for the bed: the feet have always stuck out at the end
  const feet = (x = 0, a = 0) => anim('toes', 232, 184, limb([206 + x, 186], [222 + x, 184], [234 + x, 183], 13, 10, k.skin) + sole(237 + x, 190, 24 + a, k, 0.92)) + limb([200 + x, 192], [216 + x, 191], [225 + x, 190], 13, 10, k.skin) + sole(226 + x, 196, 10 + a, k, 0.96);
  const lap = (top = 0) => shape([[50, 200, 1], [58, 178 - top], [92, 168 - top], [128, 167 - top], [160, 171], [190, 170], [210, 176], [220, 190, 1], [226, 212, 1], [210, 218], [188, 213], [164, 219], [138, 214], [110, 219], [82, 214], [52, 218, 1]], quilt) + shape([[50, 200, 1], [57, 177 - top], [92, 166 - top], [132, 165 - top, 1], [134, 173 - top, 1], [94, 175 - top], [64, 184 - top], [56, 202, 1]], fold);
  const tight = shape([[3, 20, 1], [11, 19], [20, 20, 1], [19, 23, 1], [11, 22], [4, 23, 1]], T.ink); // a very sensible mouth

  if (state === 'peek') {
    const H = at(101, 82, grownHead(k, { eyes: gEyes(k, 8.4, 9, 4.4, 3.4) + lids(k, -8.4), brows: '', mouth: tight, over: brow(k, -8, -14, 15, -10) + brow(k, 17, -15, 13, 14) }));
    if (isCat) { // it is the cat who does not like it. He covers its eyes for it
      return pillow + feet() + anim('peekbob', 101, 190, torso(k, pj) + arm(k, pj, [74, 132], [54, 160], [84, 172]) + H) + lap(4) + at(122, 176, cat(k, 'hidden')) + hand(88, 172, k, 5, 7.6)
        + arm(k, pj, [130, 132], [156, 148], [134, 146], 16) + shape([[136, 137, 1], [122, 136], [111, 139], [110, 145], [121, 147], [134, 150, 1]], k.skin);
    }
    return pillow + feet() + anim('peekbob', 101, 190, torso(k, pj) + H) + lap(10) + arm(k, pj, [74, 134], [56, 158], [88, 160]) + [82, 89, 96].map((x, i) => blob(x, 161 + (i % 2), 4.4, 6.4, k.skin, i)).join('')
      + anim('point', 134, 134, arm(k, pj, [131, 133], [152, 146], [147, 120], 16) + at(150, 104, sandal(k), 12) + hand(147, 114, k, 6, 8));
  }

  if (state === 'shiver') {
    const wob = (x, y, f) => shape([[x, y, 1], [x + 4 * f, y + 6], [x, y + 12], [x + 4 * f, y + 18], [x + 1, y + 24, 1], [x + 1.6 * f, y + 18], [x - 3 * f, y + 12], [x + 1.6 * f, y + 6]], 'var(--mark)');
    const grin = shape([[-2, 17, 1], [11, 15.6], [25, 17, 1], [24, 26, 1], [11, 27], [-1, 26, 1]], T.ink) + poly([[0, 18], [23.4, 18], [22.6, 21], [0.6, 21]], T.moon) + poly([[0.8, 25], [0.8, 22.4], [22.4, 22.4], [22.4, 25]], T.moon);
    const H = (o = {}) => at(101, 80, grownHead(k, { hair: 'up', eyes: gEyes(k, 10.4, 11.6, 3, 3, 'still'), mouth: grin, over: brow(k, -9, -19, 15, -16) + brow(k, 18, -19, 13, 18), ...o }));
    const high = shape([[34, 214, 1], [40, 172], [52, 130], [66, 118, 1], [100, 121], [138, 117, 1], [150, 134], [164, 158], [186, 164], [198, 178], [204, 196, 1], [208, 212, 1], [192, 217], [168, 213], [140, 218], [112, 214], [84, 219], [54, 215]], quilt) + shape([[46, 136, 1], [56, 119], [68, 115, 1], [100, 118], [139, 113, 1], [151, 126, 1], [145, 132, 1], [136, 124], [100, 129], [70, 126], [54, 141, 1]], fold);
    const knuckles = [[66, 120, -6], [74, 119, 0], [82, 120, 4], [120, 120, -4], [128, 119, 0], [136, 118, 6]].map(([x, y, a]) => at(x, y, shape([[-3.6, 8], [-3.4, -3], [0, -6], [3.4, -3], [3.4, 8], [0, 11]], k.skin), a)).join('');
    return pillow + `<g class="rnr-feetin">${feet()}</g><g class="rnr-feetout">${feet(6, 6)}${limb([188, 188], [206, 186], [228, 184], 13, 11, k.skin)}</g>`
      + `<g clip-path="url(#${uid}-bed)"><g class="rnr-duck"><g class="rnr-shake">${wob(56, 62, -1) + wob(47, 72, -1) + wob(146, 62, 1)}${torso(k, pj)}${H()}</g></g></g>`
      + g(lap(6) + (isCat ? `<g class="rnr-shake">${at(104, 184, cat(k, 'bored'))}${arm(k, pj, [72, 134], [56, 166], [94, 168]) + arm(k, pj, [132, 134], [148, 166], [116, 170], 16) + hand(96, 168, k, 5, 7.6) + hand(114, 170, k, 6, 7.6)}</g>`
        : `<g class="rnr-shake">${arm(k, pj, [74, 134], [58, 156], [92, 158]) + arm(k, pj, [130, 134], [148, 156], [112, 158], 16) + hand(94, 156, k, 5, 7.6) + hand(110, 156, k, 6, 7.6)}</g>`), 'class="rnr-lapA"')
      + `<g class="rnr-lumpB" style="transform-origin:120px 216px"><g class="rnr-tremble">${high}${knuckles}</g>${isCat ? at(172, 164, cat(k, 'bored')) : ''}</g>`;
  }

  if (state === 'asleep') {
    const zed = (x, y, s, i) => `<g class="rnr-zed rnr-z${i}">${at(x, y, poly([[-6, -7], [7, -8], [7, -4], [0, 3], [7, 2.4], [7, 6.4], [-7, 7], [-7, 3], [0, -4], [-6, -3.4]], 'var(--mark)'), 8, s)}</g>`;
    return shape([[34, 176], [38, 160, 1], [66, 156], [100, 162], [112, 158, 1], [118, 176], [112, 190, 1], [74, 187], [38, 191, 1]], T.moon) + shape([[44, 184, 1], [60, 178], [96, 181, 1], [70, 184]], T.haze) + feet()
      + at(82, 154, grownHead(k, { hair: 'flat', eyes: arc(-7, -1, 14, 2.8, 1.5, T.ink) + arc(16, -1, 12, 2.8, 1.5, T.ink), mouth: anim('snore', 11, 23, blob(11, 23, 4.6, 4.6, T.ink, 4)), over: brow(k, -8, -11, 13, 0) + brow(k, 17, -11, 11, 0) }), -46, 0.98)
      + anim('breath', 150, 216, shape([[64, 214, 1], [76, 188], [100, 168], [128, 154], [152, 156], [178, 166], [204, 172], [216, 184], [220, 196, 1], [226, 212, 1], [206, 218], [184, 213], [160, 219], [134, 214], [108, 219], [84, 214]], quilt) + shape([[66, 208, 1], [77, 186], [100, 166], [118, 156, 1], [124, 163, 1], [106, 177], [88, 193], [78, 213, 1]], fold)
        + arm(k, pj, [110, 178], [130, 160], [150, 168], 15) + hand(153, 168, k, 5, 7.4) + (isCat ? at(186, 170, cat(k, 'asleep'), 6) : ''))
      + zed(118, 112, 0.8, 1) + zed(131, 92, 1.05, 2) + zed(147, 68, 1.3, 3);
  }

  if (state === 'giggle') { // relief, mostly
    return pillow + feet() + anim('rock', 100, 192, torso(k, pj) + at(97, 82, grownHead(k, { eyes: arc(-7, -2, 16, -3.6, 1.9, T.ink) + arc(16, -2, 14, -3.6, 1.9, T.ink), mouth: shape([[-5, 16, 1], [11, 18], [26, 15, 1], [21, 27], [10, 32], [0, 27]], T.ink) + shape([[-3, 17, 1], [11, 19], [24, 16, 1], [22, 20, 1], [11, 22.6], [-1, 21, 1]], T.moon) + shape([[3, 27], [11, 24], [18, 26], [10, 31]], T.rose), long: 3, over: brow(k, -8, -13, 14, -4) + brow(k, 17, -13, 12, 4) }), -10)
      + arm(k, pj, [74, 134], [52, 150], [88, 146]) + hand(94, 145, k, 5, 8) + anim('point', 132, 134, arm(k, pj, [131, 134], [160, 146], [146, 166], 16) + hand(146, 168, k, 6, 8)))
      + lap(2) + (isCat ? at(180, 172, cat(k, 'bored')) : '');
  }

  if (state === 'wail') { // it can be heard in the harbour
    const burst = (R1, R2, n, fill, seed) => { const r = dice(seed), p = []; for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, q = i % 2 ? R2 : R1 * (0.86 + r() * 0.3); p.push([100 + Math.cos(a) * q, 90 + Math.sin(a) * q * 0.96]); } return poly(p, fill); };
    const big = shape([[-12, 16], [-4, 5], [10, 3], [24, 7], [29, 20], [25, 38], [9, 47], [-7, 40], [-13, 28]], T.ink) + shape([[-8, 11, 1], [-3, 6], [10, 4.4], [23, 8], [26, 13, 1], [10, 13], [-7, 14, 1]], T.moon) + shape([[-7, 36], [2, 29], [12, 30], [23, 34], [9, 44.6]], T.rose) + anim('uvula', 9, 13, shape([[7, 13, 1], [12, 13, 1], [12.6, 20], [9.6, 25], [6, 20]], T.roof));
    return anim('burst', 100, 90, burst(96, 62, 13, 'var(--burst)', 'g1')) + anim('burst2', 100, 90, burst(72, 50, 13, 'var(--burst2)', 'g2')) + pillow + feet()
      + anim('howl', 101, 190, torso(k, pj) + at(101, 78, grownHead({ ...k, face: k.face === 'beard' || k.face === 'walrus' ? 'walrus' : k.face === 'stubble' ? '' : k.face }, { hair: 'up', long: 17, eyes: poly([[-19, -11], [0, -4], [-19, 3], [-17, -1.4], [-9, -4], [-18, -7]], T.ink) + poly([[29, -11], [12, -4], [29, 3], [27, -1.4], [20, -4], [28, -7]], T.ink), mouth: big, over: brow(k, -9, -15, 15, 16) + brow(k, 18, -15, 13, -16) }), -5)
        + arm(k, pj, [72, 134], [42, 134], [66, 96]) + arm(k, pj, [132, 134], [160, 132], [138, 94], 16) + openHand(69, 92, 24, k, 0.94) + openHand(134, 90, -24, k, 0.94))
      + lap(2) + (isCat ? at(180, 172, cat(k, 'loud')) : '');
  }

  // up: wide awake, arms folded, waiting for somebody to explain
  return pillow + feet() + torso(k, pj) + anim('peekbob', 101, 120, at(101, 82, grownHead(k, { eyes: gEyes(k, 7.6, 8, 4, 2.2) + lids(k, -6.6), mouth: shape([[2, 21, 1], [11, 19], [21, 17.6, 1], [20.6, 20.6, 1], [11, 22.4], [3, 24, 1]], T.ink), over: brow(k, -8, -11.6, 15, 4) + brow(k, 17, -17, 13, -4) })))
    + lap() + arm(k, pj, [71, 134], [52, 160], [104, 162], 17) + hand(112, 161, k, 6, 7.4) + arm(k, pj, [133, 134], [150, 164], [98, 150], 17) + hand(90, 148, k, 5, 7.6) + (isCat ? at(180, 172, cat(k, 'bored')) : '');
}

// Nobody in it. The bed is made, somebody sat up in the chair for a while, and the lamp is still on.
function emptyArt(k, uid) {
  const quilt = `url(#${uid}-q)`, wood = T.roof2;
  return shape([[36, 186], [40, 162, 1], [64, 158], [90, 156, 1], [96, 173], [92, 189, 1], [64, 187], [39, 191, 1]], T.moon) + shape([[46, 184, 1], [60, 177], [82, 180, 1], [64, 184]], T.haze)
    + shape([[86, 185, 1], [150, 182], [222, 185, 1], [229, 193], [231, 213, 1], [86, 215, 1]], quilt) + shape([[78, 186, 1], [104, 183, 1], [105, 215, 1], [79, 216, 1]], T.moon)
    // the chair, turned towards the pillow
    + limb([124, 212], [122, 232], [119, 250], 5, 4, T.ink) + limb([162, 212], [164, 232], [168, 250], 5, 4, T.ink)
    + poly([[164, 140], [171, 139], [173, 208], [165, 208]], wood) + poly([[122, 143], [129, 142], [129, 208], [121, 208]], wood) + shape([[120, 141, 1], [146, 134], [173, 137, 1], [173, 148, 1], [146, 146], [120, 152, 1]], wood) + poly([[126, 164], [168, 161], [168, 168], [126, 171]], wood)
    + shape([[112, 204, 1], [178, 202, 1], [184, 213, 1], [108, 215, 1]], T.roof) + poly([[111, 214], [118, 214], [114, 262], [108, 262]], wood) + poly([[175, 213], [182, 213], [186, 261], [180, 261]], wood)
    // somebody's cardigan
    + shape([[150, 134, 1], [164, 131], [178, 135, 1], [184, 160], [182, 190, 1], [172, 184], [166, 191, 1], [158, 182], [151, 188, 1], [149, 160]], T.far) + shape([[163, 132, 1], [167, 160], [166, 188, 1], [162, 160]], T.night) + blob(158, 156, 1.8, 1.8, T.moon, 3) + blob(158, 170, 1.8, 1.8, T.moon, 4)
    // the lamp nobody turned off, and what was left of the tea
    + shape([[126, 206, 1], [128, 200], [142, 200], [144, 206, 1]], T.leaf) + poly([[133, 201], [133.6, 180], [137, 180], [137, 201]], T.leaf) + shape([[126, 180, 1], [135, 178.6], [145, 180, 1], [135, 187]], T.moon) + shape([[116, 181, 1], [125, 157, 1], [145, 156, 1], [155, 180, 1], [135, 183]], T.roof) + poly([[119, 175], [121, 170], [150, 169], [152, 174]], T.moon);
}

// ---------- motion ----------
const CSS = `
.rnr{display:block;width:100%;height:auto;overflow:hidden}
.rnr *{transform-box:view-box}
.rnr-dive{transform:translateY(0)}
.rnr-lumpB{visibility:hidden}
.rnr-peekbob{animation:rnrPeek 2.6s ease-in-out infinite}
.rnr-capfly{animation:rnrCap .5s cubic-bezier(.2,.8,.4,1) both}
.rnr-peektoy{animation:rnrPeek 2.6s ease-in-out -.5s infinite}
.rnr-look{animation:rnrLook 2.6s steps(1,end) infinite}
.rnr-shake{animation:rnrShake .09s steps(2,jump-none) infinite alternate}
.rnr-dive{animation:rnrDive .34s cubic-bezier(.5,-.4,.8,.6) 1s forwards}
.rnr-toyA{animation:rnrDive .3s cubic-bezier(.5,-.4,.8,.6) 1.25s forwards}
.rnr-lapA{animation:rnrGone .01s linear 1.2s forwards}
.rnr-lumpB{animation:rnrLump .5s cubic-bezier(.3,1.7,.5,1) 1.18s both}
.rnr-tremble{animation:rnrTremble .12s steps(2,jump-none) 1.5s 14 alternate}
.rnr-blink{animation:rnrBlink 2.4s linear 2s infinite}
.rnr-duck{animation:rnrDuck .26s cubic-bezier(.4,0,.5,1) 1s forwards}
.rnr-feetin{animation:rnrGone .01s linear 1.2s forwards}
.rnr-feetout{visibility:hidden;animation:rnrShown .01s linear 1.2s forwards}
.rnr-breath{animation:rnrBreath 3.4s ease-in-out infinite}
.rnr-snore{animation:rnrSnore 3.4s ease-in-out infinite}
.rnr-toes{animation:rnrToes 5s ease-in-out infinite}
.rnr-zed{animation:rnrZed 3.4s linear infinite}
.rnr-z2{animation-delay:-1.13s}.rnr-z3{animation-delay:-2.26s}
.rnr-rock{animation:rnrRock .42s ease-in-out infinite alternate}
.rnr-rockB{animation:rnrRock .36s ease-in-out -.2s infinite alternate}
.rnr-point{animation:rnrPoint .42s ease-in-out -.1s infinite alternate}
.rnr-kickA{animation:rnrKick .34s ease-in-out infinite alternate}
.rnr-kickB{animation:rnrKick .34s ease-in-out -.34s infinite alternate}
.rnr-burst{animation:rnrBurst .22s steps(2,jump-none) infinite alternate}
.rnr-burst2{animation:rnrBurst .22s steps(2,jump-none) -.22s infinite alternate}
.rnr-fling{animation:rnrFling .5s cubic-bezier(.2,.8,.4,1) both,rnrFlap .7s ease-in-out .5s infinite alternate}
.rnr-toyfly{animation:rnrToyfly 1.1s cubic-bezier(.3,.6,.6,1) both}
.rnr-howl{animation:rnrHowl .11s steps(2,jump-none) infinite alternate}
.rnr-uvula{animation:rnrUvula .13s ease-in-out infinite alternate}
.rnr-armL{animation:rnrArmL .3s ease-in-out infinite alternate}
.rnr-armR{animation:rnrArmR .3s ease-in-out -.12s infinite alternate}
.rnr-bounce{animation:rnrBounce .46s cubic-bezier(.2,.7,.5,1) infinite alternate}
.rnr-squash{animation:rnrSquash .92s linear infinite}
.rnr-toybounce{animation:rnrBounce .46s cubic-bezier(.2,.7,.5,1) -.46s infinite alternate}
.rnr[data-kid=wail] .rnr-shelfjolt{animation:rnrHowl .12s steps(2,jump-none) infinite alternate}
.rnr[data-kid=wail] .rnr-gecko{animation:rnrFlee .5s ease-in .1s both}
.rnr-in{animation:rnrIn .52s cubic-bezier(.2,.8,.3,1) both}
@keyframes rnrPeek{0%,100%{transform:translateY(0)}45%,60%{transform:translateY(7px)}75%{transform:translateY(-2px)}}
@keyframes rnrCap{from{transform:translateY(34px)}60%{transform:translateY(-9px) rotate(8deg)}to{transform:none}}
@keyframes rnrLook{0%{transform:translate(0,0)}30%{transform:translate(-7px,1px)}48%{transform:translate(1px,0)}}
@keyframes rnrShake{from{transform:translateX(-1.4px)}to{transform:translateX(1.4px)}}
@keyframes rnrDive{to{transform:translateY(92px)}}
@keyframes rnrDuck{to{transform:translateY(34px)}}
@keyframes rnrShown{to{visibility:visible}}
@keyframes rnrGone{to{visibility:hidden}}
@keyframes rnrLump{from{visibility:hidden;transform:scaleY(.4)}1%{visibility:visible}to{visibility:visible;transform:scaleY(1)}}
@keyframes rnrTremble{from{transform:translateX(-1.1px)}to{transform:translateX(1.1px)}}
@keyframes rnrBlink{0%,46%,54%,100%{transform:scaleY(1)}50%{transform:scaleY(.08)}}
@keyframes rnrBreath{0%,100%{transform:scaleY(1)}50%{transform:scaleY(1.07)}}
@keyframes rnrSnore{0%,100%{transform:scale(.7)}50%{transform:scale(1.25)}}
@keyframes rnrToes{0%,80%,100%{transform:rotate(0)}86%{transform:rotate(9deg)}92%{transform:rotate(-7deg)}}
@keyframes rnrZed{0%{transform:translate(-3px,9px);visibility:hidden}12%{visibility:visible}88%{visibility:visible}100%{transform:translate(4px,-9px);visibility:hidden}}
@keyframes rnrRock{from{transform:rotate(-3.5deg)}to{transform:rotate(3deg)}}
@keyframes rnrPoint{from{transform:rotate(-5deg)}to{transform:rotate(6deg)}}
@keyframes rnrKick{from{transform:rotate(-8deg)}to{transform:rotate(10deg)}}
@keyframes rnrBurst{from{transform:scale(.95) rotate(-3deg)}to{transform:scale(1.06) rotate(3deg)}}
@keyframes rnrFling{from{transform:translate(-40px,96px) scale(1,.3)}to{transform:none}}
@keyframes rnrFlap{from{transform:none}to{transform:translate(3px,5px) rotate(5deg)}}
@keyframes rnrToyfly{0%{transform:translate(-40px,20px) rotate(-40deg)}45%{transform:translate(10px,-74px) rotate(200deg)}100%{transform:rotate(360deg)}}
@keyframes rnrHowl{from{transform:translate(-1.2px,.6px)}to{transform:translate(1.2px,-.8px)}}
@keyframes rnrUvula{from{transform:rotate(-16deg)}to{transform:rotate(16deg)}}
@keyframes rnrArmL{from{transform:rotate(-7deg)}to{transform:rotate(7deg)}}
@keyframes rnrArmR{from{transform:rotate(7deg)}to{transform:rotate(-7deg)}}
@keyframes rnrBounce{from{transform:translateY(12px)}to{transform:translateY(-16px)}}
@keyframes rnrSquash{0%,100%{transform:scale(1.07,.92)}14%,86%{transform:scale(.98,1.02)}50%{transform:none}}
@keyframes rnrFlee{to{transform:translate(6px,-190px)}}
@keyframes rnrIn{from{transform:translateX(190px)}60%{transform:translateX(-6px)}to{transform:none}}
.rnr.is-still *{animation:none!important}
.rnr.is-still .rnr-zed{visibility:visible}
.rnr.is-still[data-kid=wail] .rnr-gecko{visibility:hidden}
`;

const POOL = {
  lamp: 'M300 -40C452 -44 512 36 504 138C497 236 424 306 258 302C84 305 -12 262 -14 146C-16 34 136 -36 300 -40Z',
  // where somebody left a lamp on
  left: 'M134 82C182 79 217 118 215 166C213 214 180 246 134 247C88 248 50 214 50 164C51 116 88 85 134 82Z',
  // the window's four panes, thrown across the bed
  dark: 'M26 38L82 30L104 104L46 111ZM89 29L146 21L172 96L111 103ZM48 118L106 111L134 206L74 213ZM113 110L174 103L208 199L141 206Z',
  torch: 'M236 236L254 226L372 -20L500 -20L500 300L300 300L246 254Z',
};

let count = 0;

// body: who is in the bed. 'child', 'adult', 'old', or 'none' (made, empty, a lamp left on; kid() then does nothing).
// Behind the bed, x 150 to 330 is kept clear for whatever is standing there.
export function createRoom(host, { houseId = 'h1', kidSeed = 1, reduced = false, body = 'child' } = {}) {
  const uid = `rnr${++count}`, grown = body === 'adult' || body === 'old', empty = body === 'none', k = grown ? grownLook(String(kidSeed), body === 'old') : kidLook(kidSeed);
  let R = roomFor(houseId);
  if (grown || empty) R = { ...R, grown: 1, toy: hash('floor' + kidSeed) % 2 ? 'flask' : 'papers', shelf: k.old && k.hair !== 'scarf' ? ['specs', ...R.shelf.slice(0, 2)] : R.shelf };
  if (empty) k.quilt = hash(kidSeed) % 2 ? ['leaf', 'moon', 'dot'] : ['night', 'haze', 'petal'];
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.setAttribute('viewBox', '0 0 480 270');
  el.setAttribute('class', `rnr${reduced ? ' is-still' : ''}`);
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('focusable', 'false');

  const vars = (o) => Object.entries(o).map(([n, v]) => `--k-${n}:${T[v] || v}`).join(';');
  const nightInks = { ...INKS.night, win: 'night2', mattress: 'haze', gecko: 'ink', net: 'night2', net2: 'far', nethoop: 'far', cord: 'ink', shade: 'ink', bulb: 'far', lamp2: 'far' };
  const moonInks = { ...INKS.moonlit, win: 'night2', mattress: 'moon', gecko: 'night2', net: k.tone < 2 ? 'haze' : 'far', net2: k.tone < 2 ? 'far' : 'haze', nethoop: 'haze', cord: 'ink', shade: 'ink', bulb: 'haze', lamp2: 'haze', wall: k.tone < 2 ? 'haze' : 'far', paper: k.tone < 2 ? 'haze' : 'far' };
  const same = Object.fromEntries(Object.keys(T).map((n) => [n, n]));
  const litInks = { ...same, wall: R.wall[0], paper: R.wall[1], floor: R.floor === 'tile' ? 'rose' : 'rose', seam: R.floor === 'tile' ? 'slip' : 'roof', sky: 'night', skirt: 'roof', win: R.wall[0] === 'haze' ? 'roof' : 'roof2', mattress: 'moon', gecko: 'leaf', net: R.wall[0] === 'haze' ? 'slip' : 'haze', net2: 'moon', nethoop: 'roof', cord: 'ink', shade: 'roof', bulb: 'moon', lamp2: R.wall[0] === 'lamp' ? 'leaf' : 'lamp' };

  el.innerHTML = `<style>${CSS}
.${uid}-lit{${vars(litInks)}}
.rnr[data-light=dark] .${uid}-lit{${vars(empty ? litInks : moonInks)}}
.${uid}-base{${vars(nightInks)}}
.${uid}-kid{--mark:${T.moon};--burst:${T.roof};--burst2:${T.lamp}}
.rnr[data-light=lamp] .${uid}-kid{--mark:${T.ink}}
</style><defs><clipPath id="${uid}-win"><path d="M178 34L260 33L259 118L179 118Z"/></clipPath><clipPath id="${uid}-bed"><path d="M0 -20H480V204H0Z"/></clipPath><clipPath id="${uid}-pool"><path d="${POOL.lamp}"/></clipPath>${patch(`${uid}-q`, k.quilt[2], T[k.quilt[0]], T[k.quilt[1]])}${patch(`${uid}-p`, k.pj[2], T[k.pj[0]], T[k.pj[1]], 0.72)}</defs>
<g class="${uid}-base">${setArt(R, uid, 'n')}</g><g class="${uid}-lit" clip-path="url(#${uid}-pool)">${setArt(R, uid, 'l')}</g>
<g class="${uid}-kid"><g data-part="torch" style="display:none"></g><g data-part="kid"></g></g><g data-part="floor"></g>`;
  const pool = el.querySelector(`#${uid}-pool path`), kidG = el.querySelector('[data-part=kid]'), floorG = el.querySelector('[data-part=floor]'), torchG = el.querySelector('[data-part=torch]');
  torchG.innerHTML = at(236, 246, shape([[-34, -5, 1], [-10, -6, 1], [0, -13, 1], [7, -13, 1], [7, 13, 1], [0, 13, 1], [-10, 6, 1], [-34, 5, 1]], T.roof) + poly([[7, -13], [12, -13], [12, 13], [7, 13]], T.moon) + poly([[-26, -6], [-22, -6], [-22, 5.6], [-26, 5.6]], T.moon), -24);

  const guests = []; // [{node, wrap, slot, was}]
  // Fewer guests stand bigger. Feet are at y=192 of 200 in each monster's own box.
  const MARKS = {
    1: [[352, 250, 172]],
    2: [[308, 254, 146], [410, 244, 146]],
    3: [[290, 256, 124], [364, 243, 124], [434, 256, 124]],
  };
  function arrange() {
    const marks = MARKS[Math.min(3, Math.max(1, guests.length))];
    const line = [...guests].sort((a, b) => a.slot - b.slot);
    line.forEach((m, i) => {
      const [x, y, size] = marks[Math.min(i, marks.length - 1)], s = m.node.style;
      m.node.setAttribute('x', n1(x - size / 2)); m.node.setAttribute('y', n1(y - size * 0.96));
      m.node.setAttribute('width', size); m.node.setAttribute('height', size);
      s.width = `${size}px`; s.height = `${size}px`; s.overflow = 'visible'; s.position = 'static'; s.margin = '0';
      m.y = y;
    });
    [...line].sort((a, b) => a.y - b.y).forEach((m) => floorG.appendChild(m.wrap));
  }

  let state = '', dead = false;
  const api = {
    el,
    kid(next) {
      if (dead || empty || next === state) return api;
      state = ['up', 'peek', 'shiver', 'asleep', 'giggle', 'wail'].includes(next) ? next : 'peek';
      el.dataset.kid = state;
      kidG.innerHTML = (grown ? grownArt : kidArt)(state, k, uid);
      return api;
    },
    enter(monsterEl, slot = 0) {
      if (dead || !monsterEl) return api;
      const old = guests.findIndex((m) => m.slot === slot || m.node === monsterEl);
      if (old >= 0) leave(guests.splice(old, 1)[0]);
      const wrap = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      wrap.setAttribute('class', 'rnr-in');
      wrap.style.animationDelay = `${slot * 0.12}s`;
      guests.push({ node: monsterEl, wrap, slot, was: { style: monsterEl.getAttribute('style'), box: ['x', 'y', 'width', 'height'].map((a) => [a, monsterEl.getAttribute(a)]) } });
      wrap.appendChild(monsterEl);
      arrange();
      return api;
    },
    light(mode) {
      if (dead) return api;
      const m = ['lamp', 'dark', 'torch'].includes(mode) ? mode : 'lamp';
      el.dataset.light = m;
      pool.setAttribute('d', empty && m === 'dark' ? POOL.left : POOL[m]);
      torchG.style.display = m === 'torch' ? '' : 'none';
      return api;
    },
    destroy() {
      if (dead) return;
      dead = true;
      guests.splice(0).forEach(leave);
      el.remove();
    },
  };
  function leave(m) { // hand the monster back exactly as it came
    for (const [a, v] of m.was.box) v === null ? m.node.removeAttribute(a) : m.node.setAttribute(a, v);
    m.was.style === null ? m.node.removeAttribute('style') : m.node.setAttribute('style', m.was.style);
    m.node.remove(); m.wrap.remove();
  }

  el.dataset.body = body;
  if (empty) kidG.innerHTML = emptyArt(k, uid);
  api.light('lamp');
  api.kid('peek');
  if (host) host.appendChild(el);
  return api;
}
