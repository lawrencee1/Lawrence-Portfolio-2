// Fourteen houses, each its own shape. Drawn around (0,0) = middle of the doorstep, y goes up as negative.
// Fills use CSS variables so a state change repaints a house by swapping one attribute:
// w wall, x wall shade, r roof, q roof shade, t trim, k dark openings, g the other windows.
import { C, Cut, tank, dish, laundry, banana, bush } from './town-cut.js';

const V = { w: 'var(--w)', x: 'var(--x)', r: 'var(--r)', q: 'var(--q)', t: 'var(--t)', k: 'var(--k)', g: 'var(--g)' };

// quiet (asleep town) and loud (a lamp is on) colours
const PAL = {
  tile: [['far', 'night', 'roof2', 'ink', 'haze', 'ink'], ['haze', 'far', 'roof', 'roof2', 'moon', 'ink']],
  tin: [['far', 'night', 'far', 'night2', 'haze', 'ink'], ['slip', 'rose', 'haze', 'far', 'moon', 'ink']],
  brick: [['roof2', 'ink', 'far', 'night2', 'haze', 'ink'], ['roof', 'roof2', 'haze', 'far', 'moon', 'ink']],
  dusk: [['night', 'night2', 'roof2', 'ink', 'far', 'ink'], ['rose', 'roof', 'roof', 'roof2', 'moon', 'ink']],
  thatch: [['night', 'night2', 'far', 'night2', 'haze', 'ink'], ['slip', 'rose', 'roof', 'roof2', 'moon', 'ink']],
  pale: [['haze', 'far', 'roof2', 'ink', 'far', 'ink'], ['moon', 'slip', 'roof', 'roof2', 'haze', 'ink']],
  green: [['far', 'night', 'leaf', 'leaf2', 'haze', 'ink'], ['haze', 'far', 'leaf', 'leaf2', 'moon', 'ink']],
};
export function paletteCss(sel) {
  const names = ['w', 'x', 'r', 'q', 't', 'k'];
  let s = '';
  for (const [k, pair] of Object.entries(PAL)) pair.forEach((set, i) => { s += `${sel}[data-pal="${k}"]${i ? '[data-lit="1"]' : ''}{${names.map((n, m) => `--${n}:${C[set[m]]}`).join(';')}}`; });
  return s;
}

// rows of roof tiles knocked out as small uneven dabs between two slanted edges
function tiles(c, yTop, yBot, half, rows, color = V.q, dab = 7, cx = 0) {
  const d = [];
  for (let i = 0; i < rows; i++) {
    const t = (i + 0.7) / rows; const y = yTop + (yBot - yTop) * t; const h = half(t) - 7; const n = Math.max(1, Math.floor((h * 2) / (dab * 2.1)));
    for (let k = 0; k < n; k++) {
      if (c.r() < 0.16) continue;
      const x = cx - h + ((k + (i % 2 ? 0.75 : 0.35)) / n) * h * 2;
      d.push(c.dp([[x - dab / 2, y - 1.5], [x + dab / 2, y - 1.5], [x + dab * 0.32, y + 2.2], [x - dab * 0.32, y + 2.2]], 0.5, 0));
    }
  }
  c.d(color, d);
}
function slats(c, x0, x1, yT, yB, n, color, w = 1.8, skew = 0) {
  const d = []; for (let i = 1; i < n; i++) { const x = x0 + ((x1 - x0) * i) / n + c.j(1); d.push(c.dstrip([[x + skew, yT + c.j(1.5)], [x, yB + c.j(1.5)]], w)); }
  c.d(color, d);
}
const smallWin = (c, x, y, w, h) => { c.rect(V.t, x - 2.5, y - 2.5, w + 5, h + 5, 0.6, 0); c.rect(V.g, x, y, w, h, 0.5, 0); c.d(V.t, c.dstrip([[x + w / 2, y - 1], [x + w / 2 + 0.5, y + h + 1]], 1.6)); };
const door = (c, x, w, h, col = V.k) => { c.p(V.t, [[x - w / 2 - 3, 0], [x - w / 2 - 2.5, -h - 3], [x + w / 2 + 2.5, -h - 3], [x + w / 2 + 3, 0]], 0.6, 0.4); c.p(col, [[x - w / 2, 0], [x - w / 2, -h], [x + w / 2, -h], [x + w / 2, 0]], 0.6, 0.4); };

export const HOUSE_ART = {
  // broad stepped roof on porch posts
  joglo: { pal: 'tile', draw(c) {
    c.rect(V.x, -66, -52, 132, 52); c.rect(V.w, -46, -50, 92, 50);
    c.d(V.t, [-62, -50, 50, 62].map((x) => c.dr(x - 2.5, -46, 5, 46, 0.5, 0.4)));
    door(c, -24, 19, 36);
    c.p(V.r, [[-82, -46], [-40, -74], [40, -74], [82, -46]], 1.4, 1.6);
    tiles(c, -74, -46, (t) => 40 + 42 * t, 3);
    c.p(V.q, [[-36, -74], [-22, -80], [22, -80], [36, -74]], 0.8);
    c.p(V.r, [[-37, -79], [-20, -122], [-25, -128], [-14, -124], [14, -124], [25, -129], [20, -121], [37, -79]], 1, 1.2);
    tiles(c, -122, -79, (t) => 20 + 16 * t, 4, V.q, 6);
    c.rect(V.q, -72, -4, 144, 5);
    return { w: 164, h: 130, win: { x: 20, y: -10, w: 38, h: 35 } };
  } },
  // tall thin shop with a tank, blank signboard and awning
  shop: { pal: 'pale', draw(c) {
    tank(c, 17, -138, 30, 27, V.r, V.q);
    c.p(V.w, [[-37, 0], [-39, -138], [36, -140], [38, 0]], 1, 1.4);
    c.rect(V.x, -42, -146, 82, 9); c.p(V.x, [[22, 0], [22, -138], [36, -139], [38, 0]], 0.6);
    c.p(V.r, [[-33, -72], [19, -76], [20, -62], [-32, -58]], 1); c.d(V.q, [c.dr(-25, -70, 14, 5, 0.6, 0), c.dr(-8, -72, 20, 5, 0.6, 0)]);
    c.rect(V.k, -31, -40, 50, 40);
    c.d(V.x, [0, 1, 2, 3].map((i) => c.dr(-30 + i * 12.5, -38, 10, 38, 0.6, 0)));
    const aw = []; for (let i = 0; i < 6; i++) aw.push(c.dp([[-42 + i * 12, -50], [-30 + i * 12, -50], [-33 + i * 13, -33], [-39 + i * 13, -30 + (i % 2) * 2], [-46 + i * 13, -33]], 0.5, 0));
    c.d(V.t, aw.filter((_, i) => i % 2)); c.d(V.r, aw.filter((_, i) => !(i % 2)));
    return { w: 82, h: 166, win: { x: -7, y: -84, w: 40, h: 42, rail: 1 } };
  } },
  // up on legs with a ladder and crossed gable boards
  stilts: { pal: 'thatch', draw(c) {
    c.d(V.t, [-48, -18, 16, 46].map((x) => c.dstrip([[x + c.j(3), 6], [x, -40]], 5, 6)));
    c.d(V.x, c.dstrip([[-48, -8], [16, -34]], 3)); c.d(V.x, c.dstrip([[46, -6], [-18, -36]], 3));
    c.rect(V.w, -52, -84, 104, 46); slats(c, -52, 52, -83, -40, 11, V.x, 1.6);
    c.rect(V.t, -66, -41, 132, 7);
    c.d(V.t, [c.dstrip([[-64, 6], [-54, -40]], 3), c.dstrip([[-50, 6], [-42, -40]], 3), ...[0, 1, 2, 3].map((i) => c.dstrip([[-61 + i * 2.4, -3 - i * 9], [-48 + i * 2, -4 - i * 9]], 3))]);
    c.rect(V.k, -42, -76, 17, 36, 0.8);
    c.p(V.r, [[-74, -74], [-6, -132], [6, -132], [74, -74], [62, -72], [0, -122], [-62, -72]], 1, 0);
    c.p(V.r, [[-70, -76], [-2, -130], [2, -130], [70, -76]], 1, 1.4); tiles(c, -124, -76, (t) => 6 + 62 * t, 5, V.q, 8);
    c.d(V.t, [c.dstrip([[-14, -120], [12, -146]], 5, 3), c.dstrip([[14, -120], [-12, -147]], 5, 3)]);
    return { w: 148, h: 146, win: { x: 14, y: -45, w: 40, h: 36 } };
  } },
  // little house in the shadow of its own water tower
  tower: { pal: 'brick', draw(c) {
    c.d('ink', [c.dstrip([[26, 0], [32, -92]], 4), c.dstrip([[64, 0], [57, -92]], 4), c.dstrip([[28, -10], [60, -48]], 2.6), c.dstrip([[62, -10], [30, -48]], 2.6), c.dstrip([[31, -52], [58, -88]], 2.6), c.dstrip([[59, -52], [32, -88]], 2.6)]);
    c.rect('ink', 22, -95, 45, 5); tank(c, 44.5, -95, 38, 35, V.r, V.q);
    c.rect(V.w, -62, -62, 84, 62);
    const br = []; for (let i = 0; i < 13; i++) br.push(c.dr(-58 + c.r() * 70, -58 + Math.floor(c.r() * 8) * 7, 9, 2.6, 0.4, 0)); c.d(V.x, br);
    door(c, -42, 18, 40);
    c.p(V.r, [[-74, -56], [-66, -84], [16, -96], [32, -62]], 1.2, 1.5); slats(c, -68, 26, -86, -60, 9, V.q, 2, 2);
    c.p(V.r, [[-54, -44], [-30, -50], [-26, -42], [-58, -36]], 0.7, 0);
    return { w: 144, h: 134, win: { x: -5, y: -14, w: 38, h: 36 } };
  } },
  // flat box, one enormous dish
  dish: { pal: 'pale', draw(c) {
    dish(c, 24, -118, 37, 1, V.t, V.x, V.k);
    c.rect(V.w, -58, -74, 116, 74, 1, 1.6); c.rect(V.x, -64, -82, 128, 10); c.p(V.x, [[42, 0], [42, -73], [58, -73], [58, 0]], 0.6);
    c.d(V.x, [c.dr(-60, -92, 5, 12, 0.5, 0), c.dr(-42, -92, 5, 12, 0.5, 0), c.dr(-24, -92, 5, 12, 0.5, 0), c.dr(-61, -94, 44, 4, 0.5, 0)]);
    c.rect(V.r, -50, -46, 26, 5); door(c, -37, 18, 38); smallWin(c, 24, -58, 13, 20);
    c.d(V.k, [c.dstrip([[-48, -92], [-48, -136]], 2.4), ...[0, 1, 2, 3].map((i) => c.dstrip([[-60 + i * 2, -132 + i * 7], [-36 - i * 2, -134 + i * 7]], 2))]);
    return { w: 128, h: 142, win: { x: -3, y: -26, w: 40, h: 38 } };
  } },
  // a roof that turns up at both ends
  horn: { pal: 'tile', draw(c) {
    c.rect(V.w, -56, -58, 112, 58); c.rect(V.x, -60, -8, 120, 8); slats(c, -56, 56, -57, -8, 9, V.x, 1.4);
    door(c, 34, 20, 40, V.k);
    c.d(V.r, 'M-94 -118Q-62 -98 -30 -101Q0 -92 30 -101Q62 -99 93 -121Q86 -76 68 -52Q0 -61 -68 -51Q-86 -78 -94 -118Z');
    c.d(V.r, 'M-46 -100L-57 -134Q-26 -114 0 -115Q27 -114 56 -136L46 -100Q0 -88 -46 -100Z');
    c.d(V.q, ['M-88 -108Q-56 -90 0 -89Q56 -90 87 -110L84 -103Q56 -84 0 -83Q-56 -84 -85 -101Z', 'M-78 -84Q-40 -72 0 -72Q40 -72 78 -85L75 -79Q40 -66 0 -66Q-40 -66 -75 -78Z']);
    c.d(V.t, ['M-57 -134L-62 -142L-50 -130Z', 'M56 -136L62 -144L49 -131Z', 'M-94 -118L-101 -126L-88 -113Z', 'M93 -121L100 -129L87 -115Z']);
    return { w: 190, h: 142, win: { x: -14, y: -10, w: 42, h: 36 } };
  } },
  // patched tin, leaning on its props
  shack: { pal: 'tin', draw(c) {
    c.d('ink', [c.dstrip([[-70, 0], [-46, -54]], 4), c.dstrip([[-62, 0], [-48, -36]], 3.4)]);
    c.d('ink', [c.dstrip([[30, -84], [31, -112], [40, -122]], 7), c.dr(34, -129, 14, 6, 0.8, 0)]);
    c.p(V.w, [[-46, 0], [-54, -66], [44, -84], [50, 0]], 1.2, 1.4);
    c.p(V.x, [[-50, -34], [-53, -63], [-20, -68], [-18, -36]], 1); slats(c, -50, -20, -64, -36, 5, V.w, 1.6);
    c.p(V.r, [[-68, -58], [-66, -68], [58, -98], [62, -85]], 1.2, 1); c.d(V.q, [0, 1, 2, 3, 4, 5].map((i) => c.dstrip([[-56 + i * 20, -69 - i * 4.8], [-54 + i * 20, -61 - i * 4.8]], 2.4)));
    door(c, -30, 18, 36); c.p(V.r, [[24, 0], [23, -20], [49, -21], [50, 0]], 0.8); slats(c, 24, 50, -20, 0, 5, V.q, 1.8);
    return { w: 134, h: 130, win: { x: 14, y: -28, w: 42, h: 38, tilt: -5 } };
  } },
  // all roof, with a round eye in the attic
  aframe: { pal: 'dusk', draw(c) {
    c.p(V.r, [[-68, 0], [-6, -146], [6, -146], [68, 0]], 1.2, 1.6); tiles(c, -140, -4, (t) => 6 + 60 * t, 9, V.q, 7);
    c.p(V.w, [[-50, 0], [-1, -120], [1, -120], [50, 0]], 1, 1);
    c.p(V.t, [[-54, 0], [0, -128], [54, 0], [47, 0], [0, -112], [-47, 0]], 0.6, 0);
    door(c, 0, 20, 34); c.d(V.x, [c.dr(-38, -20, 18, 3, 0.4, 0), c.dr(22, -24, 14, 3, 0.4, 0), c.dr(-28, -9, 9, 3, 0.4, 0), c.dr(20, -10, 20, 3, 0.4, 0)]);
    c.d(V.t, c.dstrip([[0, -140], [0, -160]], 3)); c.p(V.r, [[0, -160], [16, -156], [0, -151]], 0.6, 0);
    return { w: 136, h: 160, win: { x: 0, y: -46, w: 41, h: 41, kind: 'round' } };
  } },
  // an upturned boat for a roof
  boat: { pal: 'brick', draw(c) {
    c.rect(V.w, -52, -56, 104, 56); slats(c, -52, 52, -55, 0, 8, V.x, 1.6);
    door(c, 32, 21, 38); c.blob(V.g, 32, -25, 5);
    c.d(V.r, 'M-78 -50Q-74 -88 -30 -104Q14 -114 52 -98Q80 -84 88 -48Q40 -56 0 -55Q-44 -55 -78 -50Z');
    c.d(V.q, ['M-71 -69Q-40 -80 4 -80Q50 -80 80 -66L82 -61Q48 -74 4 -74Q-40 -74 -73 -62Z', 'M-55 -88Q-24 -97 8 -97Q42 -97 66 -86L69 -82Q40 -91 8 -91Q-26 -91 -59 -82Z']);
    c.d(V.t, 'M-64 -106Q0 -122 70 -101L68 -95Q0 -114 -62 -99Z');
    c.d('ink', c.dstrip([[-52, 2], [-66, -44]], 3)); c.d(V.t, 'M-73 -50Q-80 -40 -74 -20Q-68 -30 -69 -49Z');
    return { w: 166, h: 118, win: { x: -14, y: -10, w: 42, h: 36 } };
  } },
  // pigeon loft on the roof
  loft: { pal: 'tile', draw(c) {
    c.d(V.t, [c.dstrip([[14, -80], [13, -122]], 3.4), c.dstrip([[36, -76], [37, -122]], 3.4)]);
    c.rect(V.t, 5, -146, 40, 25, 0.8); c.d(V.k, [c.db(14, -133, 4.4), c.db(25, -133, 4.4), c.db(36, -133, 4.4)]); c.p(V.r, [[-1, -143], [24, -160], [51, -144]], 0.8, 1);
    c.d('moon', ['M2 -122Q4 -129 9 -128Q11 -132 13 -128L10 -122L-4 -121Z', 'M43 -122Q42 -129 37 -128Q35 -131 33 -128L36 -122L49 -120Z']);
    c.rect(V.w, -54, -64, 108, 64); c.p(V.x, [[-54, 0], [-54, -14], [54, -13], [54, 0]], 0.7);
    door(c, -34, 20, 42); smallWin(c, 36, -44, 11, 18);
    c.p(V.r, [[-68, -58], [-46, -98], [48, -96], [68, -57]], 1.4, 1.6); tiles(c, -96, -58, (t) => 46 + 20 * t, 4);
    c.p(V.t, [[-50, -96], [-47, -101], [50, -99], [52, -94]], 0.7, 1);
    return { w: 136, h: 160, win: { x: 4, y: -18, w: 39, h: 35 } };
  } },
  // the row: one long sagging roof, many small windows
  row: { pal: 'dusk', draw(c) {
    c.rect(V.w, -92, -54, 184, 54); c.rect(V.x, -92, -8, 184, 8);
    [-74, 66].forEach((x) => door(c, x, 16, 36)); smallWin(c, -52, -42, 14, 17); smallWin(c, 32, -41, 14, 17);
    c.d(V.r, 'M-104 -48L-90 -84Q-40 -76 0 -77Q44 -75 88 -88L104 -50Q40 -42 0 -43Q-50 -43 -104 -48Z');
    c.d(V.q, [0, 1, 2].map((i) => { const y = -73 + i * 10; const k = 88 + i * 4; return c.dstrip([[-k, y - 3], [-k * 0.5, y + 1], [0, y + 2], [k * 0.5, y + 1], [k - 1, y - 5]], 2.4); }));
    c.d('ink', [c.dstrip([[-22, -74], [-22, -96]], 6)]); c.rect(V.t, -28, -101, 13, 6, 0.6, 0);
    tank(c, 56, -78, 24, 21, V.x, V.t);
    return { w: 208, h: 102, win: { x: -4, y: -9, w: 42, h: 34 } };
  } },
  // three rooms stacked by someone in a hurry
  stack: { pal: 'pale', draw(c) {
    c.d('ink', [c.dstrip([[-16, -150], [-16, -172]], 2.4), c.dstrip([[-26, -168], [-6, -170]], 2), c.dstrip([[-24, -163], [-8, -164]], 2)]);
    c.p(V.x, [[-30, -100], [-32, -148], [22, -150], [23, -100]], 1); smallWin(c, -14, -136, 17, 20); c.p(V.r, [[-42, -144], [-36, -153], [30, -156], [33, -146]], 0.8);
    c.p(V.w, [[-34, -46], [-36, -103], [46, -101], [44, -46]], 1); c.p(V.r, [[-46, -100], [-41, -109], [52, -107], [56, -97]], 0.8);
    c.p(V.x, [[-44, 0], [-43, -48], [40, -50], [42, 0]], 1); c.p(V.r, [[-54, -45], [-48, -54], [50, -54], [55, -44]], 0.8);
    door(c, 20, 19, 36); c.rect(V.g, -32, -32, 20, 16, 0.6, 0); c.d(V.t, [c.dstrip([[-22, -33], [-22, -15]], 1.6), c.dstrip([[-33, -24], [-11, -24]], 1.6)]);
    const st = []; for (let i = 0; i < 7; i++) st.push(c.dr(-74 + i * 4.6, -6.5 - i * 7, 19, 4.4, 0.5, 0)); c.d(V.t, st);
    return { w: 128, h: 172, win: { x: 6, y: -56, w: 41, h: 37 } };
  } },
  // a house the garden is slowly winning
  vine: { pal: 'green', draw(c) {
    banana(c, -46, -52, 0.95, 5);
    c.rect(V.w, -54, -78, 108, 78); c.p(V.r, [[-62, -70], [-58, -88], [-28, -100], [6, -92], [34, -104], [60, -86], [64, -72], [40, -78], [20, -70], [-10, -78], [-34, -70]], 1.4, 3);
    door(c, 32, 21, 42);
    const lv = []; for (let i = 0; i < 26; i++) { const x = -60 + c.r() * 122; const y = -92 + c.r() * c.r() * 74; if (x > -34 && x < 14 && y > -68) continue; lv.push(c.dleaf(x, y, x + c.j(7), y + 11 + c.j(3), 4)); } c.d(V.r, lv);
    c.d(V.q, [[-50, -66], [-44, -40], [48, -62], [20, -74], [54, -30], [-52, -20]].map(([x, y]) => c.dleaf(x, y, x + c.j(6), y + 14, 4.6)));
    bush(c, -46, 2, 34, 22, V.r); bush(c, 58, 2, 26, 16, V.q);
    return { w: 130, h: 118, win: { x: -11, y: -18, w: 40, h: 46, kind: 'arch' } };
  } },
  // old rice barn with a bonnet of a roof
  barn: { pal: 'thatch', draw(c) {
    c.d(V.t, [[-32, 1], [32, -1]].map(([x, k]) => c.dstrip([[x + k * 2, 4], [x, -36]], 7))); c.d(V.t, [c.db(-32, -34, 12, 4), c.db(32, -34, 12, 4)]);
    c.d(V.x, [c.dstrip([[-6, 4], [-10, -34]], 3), c.dstrip([[8, 4], [6, -34]], 3), ...[0, 1, 2, 3].map((i) => c.dstrip([[-9, -4 - i * 8], [9, -5 - i * 8]], 2.6))]);
    c.d(V.r, 'M-60 -40Q-44 -52 -48 -84Q-50 -142 0 -152Q50 -143 48 -84Q45 -53 61 -39Q30 -31 0 -31Q-32 -31 -60 -40Z');
    c.d(V.q, ['M-52 -44Q-36 -58 -38 -88Q-40 -128 -14 -143Q-32 -124 -31 -88Q-30 -58 -42 -41Z', 'M52 -44Q36 -58 38 -88Q40 -128 14 -143Q32 -124 31 -88Q30 -58 42 -41Z']);
    c.p(V.w, [[-27, -36], [-27, -92], [-16, -116], [0, -126], [16, -116], [27, -92], [27, -36]], 0.9, 1);
    c.d(V.x, [c.dr(-27, -48, 54, 3, 0.5, 0), c.dr(-14, -112, 28, 3, 0.5, 0)]);
    c.d(V.t, 'M-3 -150L0 -168L4 -150Z');
    return { w: 122, h: 168, win: { x: 0, y: -52, w: 40, h: 45, kind: 'arch' } };
  } },
};

// ---- the window a kid is awake behind. Every state is drawn once; CSS shows the right one.
const HAIR = [
  (s) => `M${-9 * s} ${-3 * s}L${-12 * s} ${-13 * s}L${-6 * s} ${-9 * s}L${-3 * s} ${-16 * s}L${2 * s} ${-9 * s}L${7 * s} ${-14 * s}L${8 * s} ${-7 * s}L${12 * s} ${-7 * s}L${9 * s} ${-1 * s}Z`,
  (s) => `M${-5 * s} ${-8 * s}Q${-8 * s} ${-17 * s} 0 ${-18 * s}Q${8 * s} ${-17 * s} ${5 * s} ${-8 * s}Z`,
  (s) => `M${-9 * s} ${-4 * s}Q${-6 * s} ${-14 * s} ${6 * s} ${-15 * s}Q${16 * s} ${-15 * s} ${17 * s} ${-6 * s}L${13 * s} ${-3 * s}Q${12 * s} ${-9 * s} ${8 * s} ${-6 * s}Z`,
  (s) => `M${-8 * s} ${-5 * s}Q${-16 * s} ${-9 * s} ${-16 * s} ${1 * s}Q${-14 * s} ${7 * s} ${-10 * s} ${2 * s}ZM${8 * s} ${-5 * s}Q${16 * s} ${-9 * s} ${16 * s} ${1 * s}Q${14 * s} ${7 * s} ${10 * s} ${2 * s}Z`,
  (s) => `M${-10 * s} ${0}Q${-14 * s} ${-6 * s} ${-9 * s} ${-9 * s}Q${-9 * s} ${-15 * s} ${-2 * s} ${-13 * s}Q${4 * s} ${-17 * s} ${7 * s} ${-11 * s}Q${14 * s} ${-9 * s} ${10 * s} 0Z`,
];

export function windowArt(c, w, uid, i) {
  const { x, y, w: W, h: H, kind = 'sq', tilt = 0, rail } = w;
  const hw = W / 2;
  const shape = (g, j) => {
    if (kind === 'round') return c.db(0, -H / 2, hw + g, H / 2 + g, 0.02, 10);
    if (kind === 'arch') { const k = hw + g; const t = H + g; return `M${-k} ${g}L${-k} ${-(t - k * 0.8)}Q${-k * 0.95} ${-t} 0 ${-t}Q${k * 0.95} ${-t} ${k} ${-(t - k * 0.8)}L${k} ${g}Z`; }
    return c.dr(-hw - g, -H - g, W + g * 2, H + g * 2, j, j);
  };
  const id = `${uid}p${i}`;
  const pane = shape(0, 0.4);
  const S = Math.min(1.12, H / 36);
  const hair = HAIR[i % HAIR.length];
  const n = (k) => Math.round(k * 10) / 10;
  c.open(`transform="translate(${x} ${y}) rotate(${tilt})"`);
  c.raw(`<g class="rays">${[0, 1, 2, 3, 4, 5, 6].map((k) => { const a = -Math.PI * 0.95 + k * Math.PI * 0.15; const r0 = hw + 13; const r1 = hw + 27 + (k % 2) * 7; return `<path fill="${C.lamp}" d="${c.dp([[Math.cos(a) * r0, -H / 2 + Math.sin(a) * r0], [Math.cos(a - 0.07) * r1, -H / 2 + Math.sin(a - 0.07) * r1], [Math.cos(a + 0.09) * r1, -H / 2 + Math.sin(a + 0.09) * r1]], 0.8, 0)}"/>`; }).join('')}</g>`);
  c.d(V.t, shape(4.5, 0.8));
  c.raw(`<clipPath id="${id}"><path d="${pane}"/></clipPath><path class="pane" d="${pane}"/>`);
  c.open(`clip-path="url(#${id})"`);
  // asleep: a sliver of moon
  c.raw(`<path class="slits" fill="${C.roof}" d="M${n(-11)} ${n(-H * 0.56)}L${n(-3)} ${n(-H * 0.5)}L${n(-10)} ${n(-H * 0.46)}ZM${n(11)} ${n(-H * 0.56)}L${n(3)} ${n(-H * 0.5)}L${n(10)} ${n(-H * 0.46)}Z"/>`);
  c.raw(`<path class="cres" fill="${C.moon}" d="M${n(5)} ${n(-H * 0.72)}A11 11 0 1 0 ${n(9)} ${n(-H * 0.32)}A9.5 9.5 0 0 1 ${n(5)} ${n(-H * 0.72)}Z"/>`);
  // awake: kid jumping on the bed, arms up
c.raw(`<g class="kid"><g transform="translate(0 ${n(-H * 0.5)}) scale(${n(S * 9.6) / 10})"><path fill="${C.ink}" d="${hair(0.74)}"/><path fill="${C.ink}" d="${c.db(0, -1.6, 8, 7.4, 0.03)}"/><path fill="${C.ink}" d="M-3 5L3 5L8.5 8.5L14.4 -6.4Q17.6 -9.6 18.4 -5.4L11.6 14.6L10 34L-10 34L-11.6 14.6L-18.6 -4.6Q-18 -9 -14.4 -6L-8.5 8.5Z"/></g></g>`);
  // there: the curtain is drawn, something is going on behind it
  c.open('class="curt"');
  c.d('roof', [c.dp([[-hw - 4, -H - 4], [-1, -H - 4], [2, 6], [-hw - 4, 6]], 0.8, 1.6), c.dp([[0, -H - 4], [hw + 4, -H - 4], [hw + 4, 6], [3, 6]], 0.8, 1.6)]);
  c.d('roof2', [-0.72, -0.36, 0.02, 0.38, 0.74].map((k) => c.dstrip([[k * hw, -H - 3], [k * hw + c.j(2), -H * 0.4], [k * hw + 1, 5]], 2.2, 4)));
  c.close(); c.close();
  // mullions for a sleeping window
  if (kind !== 'round') c.raw(`<path class="mull" fill="${V.t}" d="${c.dstrip([[0, -H - 1], [0.5, 1]], 2.2)}${c.dstrip([[-hw - 1, -H * 0.52], [hw + 1, -H * 0.5]], 2.2)}"/>`);
  if (rail) { const b = []; for (let k = 0; k <= 6; k++) b.push(c.dr(-hw - 7 + k * ((W + 14) / 6) - 1, -10, 2.2, 13, 0.3, 0)); c.d(V.k, [...b, c.dr(-hw - 9, -12, W + 18, 3, 0.5, 0)]); }
  c.d(V.t, c.dr(-hw - 8, kind === 'round' ? 2 : 1, W + 16, 5.5, 0.6, 0.4));
  // up: sat on the sill for good, legs over the wall, very pleased
  c.raw(`<g class="sit"><g transform="scale(${n(S * 10) / 10})"><path fill="${C.moon}" d="M-10 -20Q0 -25 10 -20L12 1L11.5 6L11 17L4 17L3 6L-3 6L-4 17L-11 17L-11.5 6L-12 1Z"/><path fill="${C.far}" d="M-10.6 -14L-3 -14.6L10.4 -14L10.8 -11L-10.9 -11ZM-11.4 -6.5L11.2 -6.5L11.6 -3.4L-11.8 -3.4ZM-11.4 6L-3.4 6L-3.5 9L-11.3 9ZM3.4 6L11.3 6L11.2 9L3.5 9Z"/><path fill="${C.rose}" d="M-11 16L-4 16L-3 21.5L-13 21.5ZM11 16L4 16L3 21.5L13 21.5ZM-14 -3L-9.6 -4L-9.6 1.4L-14 1.6ZM14 -3L9.6 -4L9.6 1.4L14 1.6Z"/><g transform="translate(0 -30)"><path fill="${C.ink}" d="${hair(1.06)}"/><path fill="${C.ink}" d="${c.db(0, -2.4, 11.4, 10.6, 0.03)}"/><path fill="${C.rose}" d="${c.db(0, 1.6, 9.2, 7.6, 0.03)}"/><path fill="${C.ink}" d="${c.db(-3.8, 0.6, 1.5, 2, 0.02, 6)}${c.db(3.8, 0.6, 1.5, 2, 0.02, 6)}M-3.6 4.2Q0 7.8 3.6 4.2Q0 5.4 -3.6 4.2Z"/></g></g></g>`);
  c.close();
}

export function drawHouse(name, seed, uid, i) {
  const art = HOUSE_ART[name]; const c = new Cut(seed);
  const m = art.draw(c); windowArt(c, m.win, uid, i);
  return { ...m, pal: art.pal, svg: c.toString() };
}
