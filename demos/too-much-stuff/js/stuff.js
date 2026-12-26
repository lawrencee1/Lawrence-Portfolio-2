// Everything that can be put on the scooter. h = how tall it is, m = how heavy, folk = people who come with it.
// Each big thing changes how the ride goes. What it does is written in rules.js; the words are in words.js.
export const STUFF = {
  rice: { h: 0.6, m: 2.2, big: true },            // everything above it stands steadier
  mattress: { h: 0.55, m: 0.8, big: true },         // soft: bumps feel half as hard
  hens: { h: 1.0, m: 0.7, big: true },            // flap hard and push the tower back when it is about to go
  bath: { h: 0.9, m: 1.8, big: true },            // the water swings the other way and calms the sway
  granny: { h: 1.25, m: 1.4, folk: 1, big: true },  // holds on: the tower can lean further before it breaks
  balloons: { h: 0.45, m: 0.1, big: true },        // lift: you float over holes and water
  pole: { h: 1.1, m: 0.8, folk: 1, big: true },    // lifts cables out of the way
  horn: { h: 1.0, m: 0.9, big: true },             // clears the road
  monkey: { h: 1.6, m: 1.0, big: true },          // catches things that fall and puts them back
  stall: { h: 1.5, m: 1.3, folk: 1, big: true },   // people climb up to eat
  house: { h: 1.75, m: 1.6, folk: 3, big: true },  // a family moves in
  boat: { h: 0.95, m: 1.3, folk: 1, big: true },   // water is a road, too
  lamp: { h: 2.3, m: 1.2, folk: 1, big: true },    // a little lighthouse: you see far at night
  basket: { h: 0.55, m: 0.4 }, box: { h: 0.65, m: 0.5 }, melon: { h: 0.6, m: 0.6 }, pot: { h: 0.7, m: 0.5 }, case: { h: 0.55, m: 0.5 },
};
