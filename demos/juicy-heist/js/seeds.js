// Which roll of the dice each level uses. Written by tools/solve.mjs, which proves every one can be finished.
export const SEEDS = {9:3,10:6,11:4,12:1,13:5,14:7,15:13,16:2,17:6,18:8,19:9,20:9,21:7,22:2,23:9,24:4,25:1,26:2,27:6,28:10,29:4,30:6,31:3,32:10,33:3,34:1,35:13,36:4,37:8,38:4,39:7,40:1};

// After planet 40 the guards get 8% quicker each round, up to three rounds. The bot could not manage these planets cleanly
// at every speed, so they stop speeding up after this many rounds. Check with: node tools/solve.mjs --rounds
export const TOP = { 13: 2, 15: 2, 17: 2, 20: 1, 21: 1, 24: 0, 25: 0, 26: 1, 27: 2, 32: 0, 33: 2, 34: 2, 35: 1, 36: 0, 39: 1 };
