// The first ride, from the front door to an empty beach. z is how far along the road, in metres (about 13 a second).
export const HALF = 3.5;                             // half the width of the road
const holes = (z, ...xs) => ({ z, type: 'holes', xs });
const stop = (z, left, right) => ({ z, type: 'stop', left, right });
const toss = (z, side, id) => ({ z, type: 'toss', side, id });
const cable = (z, id = 0) => ({ z, type: 'cable', id });
const branch = (z, side) => ({ z, type: 'branch', side });
const gate = (z, x) => ({ z, type: 'gate', x });
const cow = (z, x) => ({ z, type: 'cow', x });
const ducks = (z, dir) => ({ z, type: 'ducks', dir });
const truck = (z, x, v = 5) => ({ z, type: 'truck', x, v });
const bend = (z, len, k) => ({ z, type: 'bend', len, k });
const wind = (z, len, f) => ({ z, type: 'wind', len, f });

export const RIDE = {
  length: 2126,              // the scooter needs 13 metres to stop; the road ends at 2140
  zones: [
    { z: 0, name: 'village' }, { z: 560, name: 'rice' }, { z: 1130, name: 'town' }, { z: 1660, name: 'coast' },
  ],
  events: [
    // Dawn in the village: things arrive quickly, nothing bites yet.
    toss(34, 1, 'mattress'), toss(66, -1, 'basket'), toss(98, 1, 'box'),
    holes(130, 0.2), stop(184, 'hens', 'bath'),
    holes(230, -1.7, 1.9), toss(252, 1, 'melon'), ducks(286, 1), toss(318, -1, 'pot'), cable(352),
    bend(372, 80, 1), stop(446, 'granny', 'balloons'), holes(496, 0, -2.2), toss(520, 1, 'case'), gate(556, 1.3),
    // Rice fields: the road bends, cables hang low.
    toss(590, -1, 'basket'), cable(634), cow(676, -0.5), bend(700, 110, -1), holes(748, 1.4), toss(778, 1, 'box'), stop(836, 'pole', 'horn'),
    cable(890), cow(918, 0.6), cow(942, -1.7), toss(976, 1, 'melon'), cable(1016), { z: 1066, type: 'river', len: 13 },
    stop(1126, 'monkey', 'stall'),
    // Town at golden hour: traffic, branches, more cables.
    toss(1172, -1, 'case'), truck(1206, -0.8), branch(1238, 1), holes(1270, -0.8, 1.8), cable(1302), toss(1334, -1, 'pot'), truck(1384, 0.7), ducks(1412, -1),
    stop(1470, 'house', 'boat'), branch(1526, -1), bend(1540, 90, 1), truck(1586, 0.9), cable(1624), gate(1652, -1.4),
    // Along the sea as the sun goes down: wind.
    toss(1694, 1, 'basket'), wind(1724, 80, 1), { z: 1796, type: 'river', len: 16 }, stop(1856, 'house', 'lamp'),
    wind(1896, 110, -1), holes(1930, 0.9, -1.6), cable(1974), truck(2010, -0.6, 6), wind(2030, 60, 1),
  ],
};

/** The same road for another go, but mirrored every second time and with other people standing at the stops. */
export function remix(route, n, roll = Math.random) {
  if (!n) return route;
  const flip = n % 2 ? -1 : 1, pool = ['hens', 'bath', 'granny', 'balloons', 'pole', 'horn', 'monkey', 'stall', 'house', 'boat', 'lamp', 'house'];
  const small = ['basket', 'box', 'melon', 'pot', 'case'];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(roll() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  let k = 0;
  const events = route.events.map((e) => {
    const o = { ...e };
    if (o.xs) o.xs = o.xs.map((x) => x * flip); if (o.x) o.x *= flip; if (o.side) o.side *= flip; if (o.dir) o.dir *= flip; if (o.k) o.k *= flip; if (o.f) o.f *= flip;
    if (o.type === 'stop') { o.left = pool[k % pool.length]; o.right = pool[(k + 1) % pool.length]; if (o.left === o.right) o.right = 'stall'; k += 2; }
    if (o.type === 'toss' && o.id !== 'mattress') o.id = small[Math.floor(roll() * small.length)];
    return o;
  });
  return { ...route, events };
}
