// Everything that can be put on your ride. h = how tall it is, m = how heavy, folk = people who come with it.
// Each big thing changes how the ride goes. What it does is written in rules.js; the words are in words.js.
export const STUFF = {
  rice: { h: 0.6, m: 2.2, big: true },             // everything above it stands steadier
  mattress: { h: 0.55, m: 0.8, big: true },        // soft: bumps feel half as hard
  hens: { h: 1.0, m: 0.7, big: true },             // flap hard and push the tower back when it is about to go
  bath: { h: 0.9, m: 1.8, big: true },             // the water swings the other way and calms the sway
  granny: { h: 1.25, m: 1.4, folk: 1, big: true }, // holds on: the tower can lean further before it breaks
  balloons: { h: 0.45, m: 0.1, big: true },        // lift: you float over holes and water
  stall: { h: 1.5, m: 1.3, folk: 1, big: true },   // people climb up to eat
  pole: { h: 1.1, m: 0.8, folk: 1, big: true },    // lifts cables and branches out of the way
  horn: { h: 1.0, m: 0.9, big: true },             // clears the road
  house: { h: 1.75, m: 1.6, folk: 3, big: true },  // a family moves in
  monkey: { h: 1.6, m: 1.0, big: true },           // catches things that fall and puts them back
  boat: { h: 0.95, m: 1.3, folk: 1, big: true },   // water is a road, too
  rocket: { h: 1.1, m: 0.7, big: true },           // blows one crash out of the way, then needs a while
  lamp: { h: 2.3, m: 1.2, folk: 1, big: true },    // see far at night, and thieves stay away
  mill: { h: 2.0, m: 1.0, folk: 1, big: true },    // wind cannot push you
  magnet: { h: 1.2, m: 1.1, big: true },           // catches everything people throw, and takes both things at a stop
  ferris: { h: 2.9, m: 1.6, folk: 5, big: true },  // five people having the time of their lives
  elephant: { h: 2.1, m: 4, folk: 1, big: true },  // so heavy that nothing below it moves
  // the crazy ones: most of them keep giant towers standing
  snake: { h: 0.6, m: 0.8, big: true },            // winds round the whole tower and holds it tight
  sumo: { h: 1.45, m: 3, folk: 1, big: true },     // stomps every few seconds and shakes the tower straight
  ufo: { h: 0.55, m: 0.3, big: true },             // catches the top in its beam when it is about to go
  octo: { h: 1.05, m: 0.9, big: true },            // eight arms hold everything around it
  tramp: { h: 0.6, m: 0.6, big: true },            // what gets knocked off bounces back on
  spring: { h: 0.75, m: 0.5, big: true },          // hops over whatever is in the way
  clock: { h: 1.3, m: 0.8, big: true },            // time nearly stops when it gets close
  wreck: { h: 1.7, m: 1.6, big: true },            // smashes trucks, scooters, logs and gates
  jet: { h: 1.0, m: 0.6, big: true },              // flies the whole tower over everything for a while
  seal: { h: 1.25, m: 1, big: true },              // born to balance: always finds the middle
  giraffe: { h: 2.8, m: 1.4, big: true },          // its neck leans the other way
  copy: { h: 0.95, m: 1, big: true },              // everything you catch comes twice
  cement: { h: 1.2, m: 2, big: true },             // everything below it turns solid
  disco: { h: 1.1, m: 0.6, big: true },            // every close call brings three people
  walker: { h: 1.6, m: 0.6, folk: 1, big: true },  // a rope walker with a long pole: everything tips slower
  void: { h: 0.95, m: 0.1, big: true },            // a small black hole: holds it all together, but eats small things
  basket: { h: 0.55, m: 0.4 }, box: { h: 0.65, m: 0.5 }, melon: { h: 0.6, m: 0.6 }, pot: { h: 0.7, m: 0.5 }, case: { h: 0.55, m: 0.5 },
};
export const SMALL = ['basket', 'box', 'melon', 'pot', 'case'];

/** What you ride. start = things already on it, calm = how much less it sways, wide = how much room it needs. */
export const RIDES = {
  scooter: { start: ['rice', 'mattress'], calm: 1, wide: 0, quick: 1 },
  cart: { start: ['rice', 'mattress', 'case', 'box', 'pot'], calm: 0.86, wide: 0.12, quick: 0.94 },
  pickup: { start: ['rice', 'mattress', 'case', 'box', 'melon', 'pot', 'basket', 'box'], calm: 0.76, wide: 0.25, quick: 0.86 },
};
/** What the first players know, then what opens as more visitors come. Every metre you ever build brings one. */
export const FIRST = ['hens', 'bath', 'granny', 'balloons', 'stall', 'snake', 'sumo'];
export const UNLOCKS = [[10, 'ufo'], [25, 'tramp'], [48, 'pole'], [80, 'octo'], [125, 'spring'], [180, 'cart'], [250, 'house'], [340, 'clock'], [450, 'horn'], [580, 'wreck'], [740, 'monkey'], [930, 'jet'], [1150, 'seal'], [1420, 'boat'], [1740, 'pickup'], [2120, 'giraffe'], [2560, 'copy'], [3080, 'rocket'], [3700, 'cement'], [4450, 'lamp'], [5300, 'disco'], [6300, 'mill'], [7500, 'walker'], [9000, 'magnet'], [10800, 'ferris'], [13000, 'void'], [16000, 'elephant']];
/** What the same things cost before visitors counted by the metre. Only for reading old saves. */
export const OLD = [4, 9, 15, 22, 30, 39, 49, 60, 72, 86, 101, 118, 137, 158, 180, 205, 235, 270, 310, 355, 405, 460, 520, 590, 670, 760, 880];
export const opened = (pop) => UNLOCKS.filter(([n]) => pop >= n).map(([, id]) => id);
export const poolFor = (pop) => [...FIRST, ...opened(pop).filter((id) => STUFF[id])];
export const rideFor = (pop) => opened(pop).filter((id) => RIDES[id]).pop() || 'scooter';
