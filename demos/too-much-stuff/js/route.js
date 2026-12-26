// The road across the island. Six places, then round again and faster. Every ride rolls a new road, so you learn the dangers, not the map.
import { SMALL } from './stuff.js';

export const HALF = 3.5;                              // half the width of the road
export const PLACES = ['village', 'rice', 'town', 'coast', 'mount', 'rain'];
export const LEG = 340, CLEAR = 60;                   // a place is this long; the first CLEAR metres of the next one are an open field with your village
export const placeAt = (z) => Math.max(0, Math.floor(z / LEG));
export const nameOf = (n) => PLACES[n % PLACES.length];

const pick = (r, list) => list[Math.floor(r() * list.length)];
const side = (r) => (r() < 0.5 ? -1 : 1);
// Dangers. Each gives its events from z on, and how much road it needs. d is how hard, 0 at the start, 1 around the fourth place.
const D = {
  holes: (z, r) => { const gap = pick(r, [-2.1, 0, 2.1]); return [[{ z, type: 'holes', xs: [-2.1, 0, 2.1].filter((x) => x !== gap) }], 16]; },
  ducks: (z, r) => [[{ z, type: 'ducks', dir: side(r) }], 20],
  cable: (z) => [[{ z, type: 'cable' }], 24],
  gate: (z, r) => [[{ z, type: 'gate', x: pick(r, [-1.6, -0.9, 0.9, 1.6]) }], 22],
  zig: (z, r, d) => { const s = side(r), g = 34 - d * 8; return [[{ z, type: 'gate', x: s * 1.5 }, { z: z + g, type: 'gate', x: -s * 1.5 }], g + 22]; },
  cows: (z, r, d) => { const s = side(r), g = 26 - d * 6; return [[{ z, type: 'cow', x: s * 1.3 }, { z: z + g, type: 'cow', x: -s * 1.2 }, ...(d > 0.5 ? [{ z: z + 2 * g, type: 'cow', x: s * 0.9 }] : [])], g * (d > 0.5 ? 3 : 2)]; },
  bend: (z, r, d) => [[{ z, type: 'bend', len: 90, k: side(r) * (1 + d * 0.5) }, { z: z + 45, type: 'holes', xs: [pick(r, [-1.8, 1.8]), 0] }], 80],
  river: (z) => [[{ z, type: 'river', len: 13 }], 40],
  truck: (z, r) => [[{ z, type: 'truck', x: side(r) * 1.1, v: 5 }], 26],
  trucks: (z, r, d) => { const s = side(r), g = 30 - d * 5; return [[{ z, type: 'truck', x: s * 1.5, v: 4 }, { z: z + g, type: 'truck', x: -s * 1.5, v: 4 }], g + 26]; },
  bikes: (z, r, d) => { const s = side(r); return [[{ z: z + 20, type: 'bike', x: s * 1.6, v: -7 }, { z: z + 46, type: 'bike', x: -s * 1.2, v: -7 }, ...(d > 0.6 ? [{ z: z + 74, type: 'bike', x: s * 0.4, v: -7 }] : [])], 40]; },
  branch: (z, r) => [[{ z, type: 'branch', side: side(r) }], 22],
  duel: (z, r, d) => { const s = side(r), g = 30 - d * 6; return [[{ z, type: 'branch', side: s }, { z: z + g, type: 'branch', side: -s }], g + 22]; },
  wind: (z, r, d) => { const f = side(r) * (0.9 + d * 0.35); return [[{ z, type: 'wind', len: 70, f }, { z: z + 40, type: 'holes', xs: [f > 0 ? -2.0 : 2.0, 0] }], 70]; },
  log: (z, r) => { const s = side(r); return [[{ z: z + 18, type: 'log', x: s * 1.75, v: -6 }], 30]; },
  logs: (z, r, d) => { const s = side(r); return [[{ z: z + 18, type: 'log', x: s * 1.75, v: -6 }, { z: z + 62 - d * 10, type: 'log', x: -s * 1.75, v: -6 }], 58]; },
  thief: (z, r) => [[{ z, type: 'thief', side: side(r) }], 22],
};
const MENU = {
  village: ['holes', 'ducks', 'cable', 'gate', 'holes', 'truck'], rice: ['cows', 'cable', 'bend', 'river', 'holes', 'cows', 'thief'],
  town: ['trucks', 'bikes', 'branch', 'cable', 'gate', 'duel', 'bikes'], coast: ['wind', 'river', 'wind', 'trucks', 'cable', 'holes', 'bikes'],
  mount: ['bend', 'logs', 'thief', 'bend', 'log', 'cows', 'zig', 'duel'], rain: ['bikes', 'trucks', 'duel', 'cable', 'zig', 'bikes', 'thief', 'wind'],
};

/** Roll a road. pool: big things people may hold out. fresh: something new that must show up at the first stop. piles: what you lost before.
 *  towns: people living in each place already; they throw you extra things when you pass. */
export function makeRoad({ roll = Math.random, pool, fresh = [], piles = [], towns = [], legs = 40 } = {}) {
  const ev = [], small = () => pick(roll, SMALL), bag = [], near = (z, d) => piles.some((p) => Math.abs(p.z - z) < d);
  const big = () => { if (!bag.length) { bag.push(...pool); for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(roll() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } } return bag.pop(); };
  /** People in a line at the edge, each with something. The longer you stay out there, the more you get and the more it leans. */
  const line = (z, s, n, gap) => { for (let k = 0; k < n; k++) if (!near(z + k * gap, 10)) ev.push({ z: z + k * gap, type: 'toss', side: s, id: small() }); return n * gap; };
  const stop = (z, first) => { let a = first || big(), b = big(); if (a === b) b = big() || pool[0]; if (a === b) b = pool.find((x) => x !== a); ev.push(roll() < 0.5 ? { z, type: 'stop', left: a, right: b } : { z, type: 'stop', left: b, right: a }); };
  // The start is always quick: two lines and something big within ninety metres.
  let turn = side(roll); line(22, turn, 3, 8); line(60, -turn, 3, 8);
  stop(98, fresh[0]);
  for (let n = 0; n < legs; n++) {
    const from = n * LEG, d = Math.min(1.3, 0.1 + n * 0.3), menu = MENU[nameOf(n)];
    let z = from + (n ? 12 : 124), next = n ? 60 : 110, last = '', nth = n ? 0 : 1;
    // whoever lives here comes out to help: the open field at the start of a place
    if (n) { ev.push({ z: from, type: 'arch', place: n }); const more = Math.min(3, Math.ceil((towns[n % PLACES.length] || 0) / 8)); turn = side(roll); z += line(z, turn, 2 + more, 8) + 6; }
    while (z < from + LEG - 30) {
      if (near(z, 24)) { z += 26; continue; }
      if (z - from > next) { stop(z + 14, fresh[nth]); nth += fresh[nth] ? 1 : 0; z += 34; next += 84; continue; }
      let k; do k = pick(roll, menu); while (k === last); last = k;
      const [list, room] = D[k](z, roll, d); if (z + room > from + LEG - 14) break;
      ev.push(...list); z += room * (1 - 0.12 * Math.min(1, d));
      turn = roll() < 0.7 ? -turn : turn; const many = 3 + Math.floor(roll() * 2.6); if (z + many * 8 > from + LEG - 8) break; z += line(z, turn, many, 8 + n * 0.5) + Math.max(4, 9 - d * 4);
    }
  }
  for (const p of piles) ev.push({ z: p.z, type: 'pile', x: p.x, ids: p.ids });
  ev.sort((a, b) => a.z - b.z);
  return { events: ev, length: legs * LEG };
}
