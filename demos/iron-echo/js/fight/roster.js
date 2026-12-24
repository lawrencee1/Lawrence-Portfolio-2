// Who boxes in the Breakwater League. ROSTER is the ladder, first opponent first.
// `stats` are the 0..10 bars for the versus screen. `tune` is read by combat.js and ai.js:
// times in seconds, distances in human metres (scaled by the robot), chances 0..1.
// `style` and `tip` say in one line each how it boxes and what beats it. `cam` measures it out for a player in front
// of the camera, who gets longer warnings and a guard that holds, `keys` for one at the keyboard. `belly`: how much a dig to the body troubles it.

export const PLAYER = {
  id: 'halyard', name: 'Halyard', title: 'The Buoy Tender',
  line: 'Kept the channel lamps lit for thirty winters. Moves when you move.',
  stats: { power: 6, speed: 6, armour: 6, reach: 6, temper: 5 },
};

// Combinations are written as hand + punch: L/R then j jab, c cross, h hook, u uppercut, b body.
// A trailing ? is a feint. The number is how often the brain reaches for it.
export const ROSTER = [
  {
    id: 'bollard', name: 'Bollard', title: 'The Quay Post',
    line: 'Held ships to the harbour wall for forty years. Slow to turn, hard to move.',
    style: 'Slow, with heavy hooks and digs to the body.',
    tip: 'Get out of the way and hit back. Bollard is slow to recover after a miss.',
    stats: { power: 8, speed: 3, armour: 7, reach: 4, temper: 4 },
    tune: {
      cam: { health: 1.28, power: 2.45, pause: 1 }, keys: { health: 1.15, power: 1.35 }, belly: .75,
      health: 2.66, power: .965, warm: [.7, 1.1, 1.2], toll: 0, steamCost: .150, steamRegen: .062,
      tele: { j: .52, c: .60, h: .65, u: .65, b: .62 }, strike: { j: .15, c: .16, h: .19, u: .19, b: .19 },
      ease: 1.7, chain: .86, link: .10, recover: .52, lock: .46, whiff: 1.0,
      pause: [.5, 1.15], first: 2.0, aimError: .035,
      combos: [[2.4, 'Rh'], [2, 'Lh'], [2.6, 'Lb Rh'], [1.8, 'Rb'], [2, 'Lj Rh'], [1.2, 'Lb Rb'], [1.4, 'Lh? Rb'], [1, 'Rb? Lh'], [1.2, 'Rc']],
      defend: .30, react: .20, learn: .07, mix: { block: .85, slip: .05, duck: .05, back: .05 },
      cover: 1, poise: .62, nerve: .30,
      guard: .30, guardUp: .92, lead: [-.03, -.05, .02], rear: [.03, -.05, .02],
      bob: [.018, .75], sway: [.030, .75], quick: 9, armRate: 20,
      read: .45, weave: 0, shell: { at: 4.3, hold: [.9, 1.5], rest: 2.4, leave: 0 }, tide: { press: .55, push: .62, long: 1.25 },
      walk: .75, circle: .16, inOut: [.05, .24], stay: [2.4, 4.2],
      rise: [.80, .30], riseHealth: [.42, .28], riseAt: [6, 9],
    },
  },
  {
    id: 'tern', name: 'Tern', title: 'The Signal Arm',
    line: 'Waved the pilot boats in through fog. Quick hands, light feet, hard to find.',
    style: 'Quick jabs, never standing still.',
    tip: 'Tern slips straight punches. Throw hooks, and dig to the body to slow the feet.',
    stats: { power: 4, speed: 9, armour: 4, reach: 8, temper: 6 },
    tune: {
      cam: { health: 1.52, power: 2.05, pause: 1 }, keys: { health: 1.3, power: 1.2 }, belly: 1.35,
      health: 2.3, power: .98, warm: [.9, 1, 1.05], toll: .7, steamCost: .080, steamRegen: .070,
      tele: { j: .36, c: .42, h: .46, u: .50, b: .46 }, strike: { j: .12, c: .13, h: .15, u: .15, b: .15 },
      ease: 1.4, chain: .92, link: .03, recover: .28, lock: .42, whiff: .62,
      pause: [.55, 1.3], first: 1.6, aimError: .045,
      combos: [[3, 'Lj'], [3, 'Lj Lj'], [3, 'Lj Rc'], [2, 'Lj? Rc'], [2, 'Lj Lj Rc'], [2, 'Lj Rc Lh'], [1.6, 'Lj Rb'], [1.4, 'Lj Lb Rc'], [1, 'Rc Lh']],
      defend: .72, react: .0, learn: .11, mix: { block: .06, slip: .58, duck: .14, back: .22 },
      cover: .45, poise: .34, nerve: .55,
      guard: .22, guardUp: .90, lead: [-.02, -.10, -.12], rear: [-.02, .03, .03],
      bob: [.022, 2.1], sway: [.085, 1.0], quick: 17, armRate: 28,
      read: .85, weave: .7, shell: { at: 3.9, hold: [.35, .7], rest: 1.6, leave: .6 }, tide: { press: .5, push: .55, long: .8 },
      walk: 1.35, circle: .42, inOut: [.02, .42], stay: [1.6, 3.0],
      rise: [.70, .25], riseHealth: [.40, .26], riseAt: [4, 8],
    },
  },
  {
    id: 'dredge', name: 'Mother Dredge', title: 'Keeper of the Channel',
    line: 'Dug this harbour deep enough for every ship in it. Has never lost on her own water.',
    style: 'Long combinations, and a second wind when you think it is over.',
    tip: 'Dodge the first punch and the rest stop coming. Hit back there, or while she breathes.',
    stats: { power: 10, speed: 5, armour: 9, reach: 9, temper: 9 },
    tune: {
      cam: { health: 1.3, power: 1.7, pause: 1 }, keys: { health: 1.2, power: 1.35 }, belly: 1,
      health: 2.28, power: .77, warm: [.88, 1, 1.05], toll: 1, steamCost: .090, steamRegen: .066,
      tele: { j: .42, c: .48, h: .54, u: .65, b: .52 }, strike: { j: .14, c: .15, h: .17, u: .20, b: .17 },
      ease: 1.6, chain: .84, link: .05, recover: .40, lock: .44, whiff: .85,
      pause: [.8, 1.55], first: 1.8, aimError: .035,
      combos: [[2.4, 'Lj Rc Lh'], [2, 'Lj Lj Rc'], [2, 'Lb Rb Lh Rc'], [2, 'Rh'], [1.8, 'Lj Rc Lb Rh'], [1.8, 'Ru'], [1.2, 'Lj Ru'], [1, 'Lj? Rh'], [1, 'Rc Lh Ru']],
      phase2: { at: .40, tempo: 1.16, pause: .62, defend: .1, extra: [[2.4, 'Lj Rc Lh Rh Ru'], [2, 'Lh Rh Lh Rc'], [1.6, 'Lu Ru']] },
      defend: .40, react: .15, learn: .09, mix: { block: .72, slip: .12, duck: .04, back: .12 },
      cover: .9, poise: .72, nerve: .80,
      guard: .44, guardUp: .94, lead: [.02, -.10, .09], rear: [.04, -.12, .10],
      bob: [.024, .55], sway: [.040, .55], quick: 11, armRate: 22,
      read: .7, weave: .12, shell: { at: 3.7, hold: [.6, 1.1], rest: 1.4, leave: .1 }, tide: { press: .5, push: .55, long: 1.15 },
      walk: .85, circle: .20, inOut: [.05, .30], stay: [2.4, 4.4],
      rise: [.92, .60], riseHealth: [.46, .34], riseAt: [5, 9],
    },
  },
];

/** Any fighter by id, the player's robot included. */
export const fighter = (id) => ROSTER.find((r) => r.id === id) ?? (id === PLAYER.id ? PLAYER : ROSTER[0]);
