// The road across the island. Six places, then round again and faster. Every ride rolls a new road, so you learn the dangers, not the map.
import { SMALL } from './stuff.js';

export const HALF = 3.5;                              // half the width of the road
export const PLACES = ['village', 'rice', 'town', 'coast', 'mount', 'rain'];
export const LEG = 340, CLEAR = 60;                   // a place is this long; the first CLEAR metres of the next one are the open field where you can settle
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
export function makeRoad({ roll = Math.random, pool, fresh = [], piles = [], towns = [], legs = 24 } = {}) {
  const ev = [], small = () => pick(roll, SMALL), bag = [], near = (z, d) => piles.some((p) => Math.abs(p.z - z) < d);
  const big = () => { if (!bag.length) { bag.push(...pool); for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(roll() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } } return bag.pop(); };
  const stop = (z, first) => { let a = first || big(), b = big(); if (a === b) b = big() || pool[0]; if (a === b) b = pool.find((x) => x !== a); ev.push(roll() < 0.5 ? { z, type: 'stop', left: a, right: b } : { z, type: 'stop', left: b, right: a }); };
  // The start is always quick: five things in six seconds.
  [20, 31, 42, 53, 64].forEach((z, i) => ev.push({ z, type: 'toss', side: i % 2 ? -1 : 1, id: small() }));
  stop(88, fresh[0]);
  for (let n = 0; n < legs; n++) {
    const from = n * LEG, d = Math.min(1.3, 0.1 + n * 0.3), menu = MENU[nameOf(n)];
    if (n) {
      ev.push({ z: from, type: 'fork', place: n });
      // whoever lives here throws you something
      const helpers = Math.min(5, Math.ceil((towns[n % PLACES.length] || 0) / 8)); for (let k = 0; k < helpers; k++) ev.push({ z: from + 12 + k * 9, type: 'toss', side: k % 2 ? -1 : 1, id: small(), local: true });
    }
    let z = from + (n ? CLEAR + 12 : 116), next = n ? 34 : 92, last = '', gift = 0, nth = n ? 0 : 1;
    while (z < from + LEG - 62) {
      if (near(z, 24)) { z += 26; continue; }
      if (z - from > next) { stop(z + 12, fresh[nth]); nth += fresh[nth] ? 1 : 0; z += 38; next += 88; continue; }
      let k; do k = pick(roll, menu); while (k === last); last = k;
      const [list, room] = D[k](z, roll, d); if (z + room > from + LEG - 40) break;
      ev.push(...list); z += room * (1 - 0.18 * Math.min(1, d));
      if (++gift % 3) ev.push({ z: z + 1, type: 'toss', side: side(roll), id: small() });      // thrown right between two dangers
      z += Math.max(5, 11 - d * 6);
    }
  }
  for (const p of piles) ev.push({ z: p.z, type: 'pile', x: p.x, ids: p.ids });
  ev.sort((a, b) => a.z - b.z);
  return { events: ev, length: legs * LEG };
}
