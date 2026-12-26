// The road across the island. Six places, then round again and faster. Every ride rolls a new road, so you learn the dangers, not the map.
import { SMALL, WILD } from './stuff.js';

export const HALF = 3.5;                              // half the width of the road
export const PLACES = ['village', 'rice', 'town', 'coast', 'mount', 'rain'];
export const LEG = 340, CLEAR = 60;                   // a place is this long; the first CLEAR metres of the next one are the open field where you can settle
export const placeAt = (z) => Math.max(0, Math.floor(z / LEG));
export const nameOf = (n) => PLACES[n % PLACES.length];

const pick = (r, list) => list[Math.floor(r() * list.length)];
const side = (r) => (r() < 0.5 ? -1 : 1);
/** Most dangers wait where you are: at the edge you have just gone out to. */
const here = (r, at) => (r() < 0.78 ? at : -at);
// Dangers. Each gives its events from z on, and how much road it needs. d is how hard, 0 at the start, 1 around the fourth place.
const D = {
  holes: (z, r, d, at) => { const gap = here(r, at) * -1 * pick(r, [2.1, 2.1, 0]); return [[{ z, type: 'holes', xs: [-2.1, 0, 2.1].filter((x) => x !== gap) }], 16]; },
  ducks: (z, r, d, at) => [[{ z, type: 'ducks', dir: here(r, at) }], 20],
  cable: (z) => [[{ z, type: 'cable' }], 24],
  gate: (z, r, d, at) => [[{ z, type: 'gate', x: -here(r, at) * pick(r, [0.9, 1.6]) }], 22],
  zig: (z, r, d, at) => { const s = -here(r, at), g = 34 - d * 8; return [[{ z, type: 'gate', x: s * 1.5 }, { z: z + g, type: 'gate', x: -s * 1.5 }], g + 22]; },
  cows: (z, r, d, at) => { const s = here(r, at), g = 26 - d * 6; return [[{ z, type: 'cow', x: s * 1.3 }, { z: z + g, type: 'cow', x: -s * 1.2 }, ...(d > 0.5 ? [{ z: z + 2 * g, type: 'cow', x: s * 0.9 }] : [])], g * (d > 0.5 ? 3 : 2)]; },
  bend: (z, r, d, at) => [[{ z, type: 'bend', len: 90, k: here(r, at) * (1 + d * 0.5) }, { z: z + 45, type: 'holes', xs: [pick(r, [-1.8, 1.8]), 0] }], 80],
  river: (z) => [[{ z, type: 'river', len: 13 }], 40],
  truck: (z, r, d, at) => [[{ z, type: 'truck', x: here(r, at) * 1.1, v: 5 }], 26],
  trucks: (z, r, d, at) => { const s = here(r, at), g = 30 - d * 5; return [[{ z, type: 'truck', x: s * 1.5, v: 4 }, { z: z + g, type: 'truck', x: -s * 1.5, v: 4 }], g + 26]; },
  bikes: (z, r, d, at) => { const s = here(r, at); return [[{ z: z + 20, type: 'bike', x: s * 1.6, v: -7 }, { z: z + 46, type: 'bike', x: -s * 1.2, v: -7 }, ...(d > 0.6 ? [{ z: z + 74, type: 'bike', x: s * 0.4, v: -7 }] : [])], 40]; },
  branch: (z, r, d, at) => [[{ z, type: 'branch', side: here(r, at) }], 22],
  duel: (z, r, d, at) => { const s = here(r, at), g = 30 - d * 6; return [[{ z, type: 'branch', side: s }, { z: z + g, type: 'branch', side: -s }], g + 22]; },
  wind: (z, r, d, at) => { const f = here(r, at) * (0.9 + d * 0.35); return [[{ z, type: 'wind', len: 70, f }, { z: z + 40, type: 'holes', xs: [f > 0 ? -2.0 : 2.0, 0] }], 70]; },
  log: (z, r, d, at) => { const s = here(r, at); return [[{ z: z + 18, type: 'log', x: s * 1.75, v: -6 }], 30]; },
  logs: (z, r, d, at) => { const s = here(r, at); return [[{ z: z + 18, type: 'log', x: s * 1.75, v: -6 }, { z: z + 62 - d * 10, type: 'log', x: -s * 1.75, v: -6 }], 58]; },
  thief: (z, r, d, at) => [[{ z, type: 'thief', side: here(r, at) }], 22],
};
const MENU = {
  village: ['holes', 'ducks', 'cable', 'gate', 'holes', 'truck'], rice: ['cows', 'cable', 'bend', 'river', 'holes', 'cows', 'thief'],
  town: ['trucks', 'bikes', 'branch', 'cable', 'gate', 'duel', 'bikes'], coast: ['wind', 'river', 'wind', 'trucks', 'cable', 'holes', 'bikes'],
  mount: ['bend', 'logs', 'thief', 'bend', 'log', 'cows', 'zig', 'duel'], rain: ['bikes', 'trucks', 'duel', 'cable', 'zig', 'bikes', 'thief', 'wind'],
};

/** Roll a road. pool: big things people may hold out. fresh: something new that must show up at the first stop. piles: what you lost before.
 *  towns: people living in each place already; they throw you extra things when you pass. */
export function makeRoad({ roll = Math.random, pool, fresh = [], piles = [], towns = [], legs = 24 } = {}) {
  const ev = [], small = () => pick(roll, SMALL), bags = [[], []], near = (z, d) => piles.some((p) => Math.abs(p.z - z) < d);
  // two bags that empty before they repeat: one with help, one with everything that makes you bigger or wilder
  const from = (wild) => { const b = bags[wild ? 1 : 0]; if (!b.length) { b.push(...pool.filter((id) => WILD.has(id) === wild)); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(roll() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } } return b.pop(); };
  const stop = (z, first) => { const a = first || from(false), b = from(!WILD.has(a)); ev.push(roll() < 0.5 ? { z, type: 'stop', left: a, right: b } : { z, type: 'stop', left: b, right: a }); };
  /** People in a line at the edge, each with something. The longer you stay out there, the more you get and the more it leans. */
  const line = (z, s, n, gap, guard = 0) => {
    let at = z; for (let k = 0; k < n; k++) { if (!near(at, 10)) ev.push({ z: at, type: 'toss', side: s, id: small() }); at += gap; if (k < n - 1 && roll() < guard && !near(at, 14)) { ev.push({ z: at - 0.5, type: 'holes', xs: [s * 1.95] }); at += gap - 1; } }      // a pothole between two people: swerve in or go wide
    return at - z;
  };
  // The start is always quick: one edge, the other edge, then something big.
  let turn = side(roll); line(20, turn, 3, 8); line(54, -turn, 3, 8);
  stop(88, fresh[0]);
  for (let n = 0; n < legs; n++) {
    const start = n * LEG, d = Math.min(1.3, 0.1 + n * 0.3), menu = MENU[nameOf(n)];
    if (n) {
      ev.push({ z: start, type: 'fork', place: n });
      // whoever lives here throws you something
      const helpers = Math.min(5, Math.ceil((towns[n % PLACES.length] || 0) / 8)); for (let k = 0; k < helpers; k++) ev.push({ z: start + 14 + k * 8, type: 'toss', side: turn, id: small(), local: true });
    }
    let z = start + (n ? CLEAR + 12 : 116), next = n ? 34 : 92, last = '', gift = 0, nth = n ? 0 : 1;
    while (z < start + LEG - 62) {
      if (near(z, 24)) { z += 26; continue; }
      if (z - start > next) { stop(z + 12, fresh[nth]); nth += fresh[nth] ? 1 : 0; z += 38; next += 88; continue; }
      let k; do k = pick(roll, menu); while (k === last); last = k;
      const [list, room] = D[k](z, roll, d, turn); if (z + room > start + LEG - 40) break;
      ev.push(...list); z += room * (1 - 0.18 * Math.min(1, d));
      turn = roll() < 0.75 ? -turn : turn; if (++gift % 4) z += line(z, turn, 3 + (roll() < 0.6 ? 1 : 0), 7.5, 0.35 + d * 0.3) - 4;      // out to one edge, then to the other, with a danger in between
      z += Math.max(5, 11 - d * 6);
    }
  }
  for (const p of piles) ev.push({ z: p.z, type: 'pile', x: p.x, ids: p.ids });
  ev.sort((a, b) => a.z - b.z);
  return { events: ev, length: legs * LEG };
}
