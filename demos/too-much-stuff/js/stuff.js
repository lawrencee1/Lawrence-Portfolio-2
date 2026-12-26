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
  elephant: { h: 2.1, m: 4, folk: 1, big: true },  // rock solid, but a pothole hits twice as hard
  // the crazy ones: most of them keep giant towers standing
  snake: { h: 0.6, m: 0.8, big: true },            // dances, and the tower with it; small things come twice
  sumo: { h: 1.45, m: 3, folk: 1, big: true },     // throws his weight after every move, for good or bad
  ufo: { h: 0.55, m: 0.3, big: true },             // catches the top in its beam when it is about to go
  octo: { h: 1.05, m: 0.9, big: true },            // grabs the thing on the other side too
  tramp: { h: 0.6, m: 0.6, big: true },            // what gets knocked off bounces back on, once in a while
  spring: { h: 0.75, m: 0.5, big: true },          // hops over one thing, then rests
  clock: { h: 1.3, m: 0.8, big: true },            // time nearly stops when it gets close
  wreck: { h: 1.7, m: 1.6, big: true },            // smashes one hard thing, then rests
  jet: { h: 1.0, m: 0.6, big: true },              // takes off for a few seconds now and then
  seal: { h: 1.25, m: 1, big: true },              // every save adds a thing
  giraffe: { h: 2.8, m: 1.4, big: true },          // simply very tall
  copy: { h: 0.95, m: 1, big: true },              // big things come twice
  cement: { h: 1.2, m: 2, big: true },             // slows the ride down: more time for everything
  disco: { h: 1.1, m: 0.6, big: true },            // every close call brings three people
  walker: { h: 1.6, m: 0.6, folk: 1, big: true },  // while you ride the edge, people jump on
  void: { h: 0.95, m: 0.1, big: true },            // a small black hole: holds it all together, but eats small things
  basket: { h: 0.55, m: 0.4 }, box: { h: 0.65, m: 0.5 }, melon: { h: 0.6, m: 0.6 }, pot: { h: 0.7, m: 0.5 }, case: { h: 0.55, m: 0.5 },
};
export const SMALL = ['basket', 'box', 'melon', 'pot', 'case'];

/** What you ride. start = things already on it, calm = how much less it sways, wide = how much room it needs. */
export const RIDES = {
  scooter: { start: ['rice', 'mattress'], calm: 1, wide: 0, quick: 1 },
  cart: { start: ['rice', 'mattress', 'case', 'box', 'pot'], calm: 0.92, wide: 0.06, quick: 0.95 },
  pickup: { start: ['rice', 'mattress', 'case', 'box', 'melon', 'pot', 'basket', 'box'], calm: 0.87, wide: 0.12, quick: 0.9 },
};
/** What the first players know, then what opens as more people live on the island. */
/** What makes you bigger or wilder. Everything else helps you stay up. At a stop one of each stands on either side. */
export const WILD = new Set(['stall', 'snake', 'sumo', 'octo', 'house', 'seal', 'giraffe', 'copy', 'disco', 'walker', 'magnet', 'ferris']);
export const FIRST = ['hens', 'bath', 'granny', 'balloons', 'stall', 'snake', 'sumo'];
export const UNLOCKS = [[4, 'ufo'], [9, 'tramp'], [15, 'pole'], [22, 'octo'], [30, 'spring'], [39, 'cart'], [49, 'house'], [60, 'clock'], [72, 'horn'], [86, 'wreck'], [101, 'monkey'], [118, 'jet'], [137, 'seal'], [158, 'boat'], [180, 'pickup'], [205, 'giraffe'], [235, 'copy'], [270, 'rocket'], [310, 'cement'], [355, 'lamp'], [405, 'disco'], [460, 'mill'], [520, 'walker'], [590, 'magnet'], [670, 'ferris'], [760, 'void'], [880, 'elephant']];
export const opened = (pop) => UNLOCKS.filter(([n]) => pop >= n).map(([, id]) => id);
export const poolFor = (pop) => [...FIRST, ...opened(pop).filter((id) => STUFF[id])];
export const rideFor = (pop) => opened(pop).filter((id) => RIDES[id]).pop() || 'scooter';
