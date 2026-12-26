// Builds the levels. A level is a handful of "places" (one cocktail pick each, with its guards) set around a ball.
// Levels 1 to 8 are laid out by hand, the rest come from a number (seed) that tools/solve.mjs has proved beatable.
import { angle, cross, dice, flat, sheet, toward, turn, unit, walk } from './ball.js';
import { PLANETS } from './planets.js';
import { SEEDS, TOP } from './seeds.js';

const START = [0, 0, 1], NORTH = [0, 1, 0];
const PI = Math.PI;
export const COUNT = 40;

class Plan {
  constructor(R, seed) {
    this.R = R;
    this.roll = dice(seed);
    this.guards = []; this.blocks = []; this.spikes = []; this.jam = []; this.picks = []; this.pips = [];
  }
  /** Open a flat sheet at polar angle `far` (degrees from the start) and compass angle `way` (degrees, 0 = up the screen). */
  at(far, way, spin = 0) {
    const w = walk(START, turn(START, NORTH, (-way * PI) / 180), (far * PI) / 180);
    const up = turn(w.p, w.d, (spin * PI) / 180);
    const pt = sheet(w.p, up, this.R);
    const self = this;
    return {
      pt, c: w.p, up,
      pick(x = 0, y = 0) { self.picks.push(pt(x, y)); return this; },
      block(x, y, kind = 'cube') { self.blocks.push({ v: pt(x, y), kind, r: { cube: 0.56, tin: 0.74, cork: 0.42 }[kind] }); return this; },
      wall(x1, y1, x2, y2, kind = 'cube') {
        const n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / 0.95));
        for (let i = 0; i <= n; i++) this.block(x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n, kind);
        return this;
      },
      walker(kind, route, o = {}) { self.guards.push({ kind, route: route.map(([x, y]) => pt(x, y)), phase: 0, ...o }); return this; },
      ring(kind, x, y, r, o = {}) { self.guards.push({ kind, ring: { c: pt(x, y), r, way: o.way || 1 }, phase: 0, ...o }); return this; },
      sentry(kind, x, y, faces, o = {}) {
        const v = pt(x, y);
        self.guards.push({ kind, at: v, base: flat(v, up), faces: faces.map((f) => (-f * PI) / 180), phase: 0, ...o });
        return this;
      },
      mill(x, y, spin, o = {}) { const v = pt(x, y); self.guards.push({ kind: 'mill', at: v, base: flat(v, up), spin, phase: 0, ...o }); self.blocks.push({ v, r: 0.5, kind: 'none' }); return this; },
      spikes(x1, y1, x2, y2, o = {}) {
        const n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / 0.72));
        for (let i = 0; i <= n; i++) self.spikes.push({ v: pt(x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n), r: 0.3, up: 1.1, every: 2.5, phase: 0, ...o });
        return this;
      },
      jam(x, y, r = 1.2) { self.jam.push({ v: pt(x, y), r }); return this; },
      pip(...xy) { for (const [x, y] of xy) self.pips.push(pt(x, y)); return this; },
    };
  }
  /** A guard that walks right round the ball, through the point at (far, way), heading `spin`. */
  roundTheWorld(kind, far, way, spin, o = {}) {
    const a = this.at(far, way, spin);
    const axis = cross(a.c, a.up);
    this.guards.push({ kind, ring: { c: axis, r: (PI / 2) * this.R, way: 1 }, phase: 0, ...o });
  }
}

// ---- Places. Each sets out one pick and what guards it. d is how hard it is, 0 to 1. ----
const pick = (r, list) => list[Math.floor(r() * list.length)];
const side = (r) => (r() < 0.5 ? -1 : 1);
const PLACES = {
  // one guard walks past in front of the pick
  stroll(a, r, d, kind = 'mustard') {
    const s = side(r);
    a.pick(0, 0.4).wall(-1.4, 1.5, 1.4, 1.5).walker(kind, [[-3 * s, -0.9], [3 * s, -0.9]], { speed: 1.6 + d, phase: r() * 6 });
    a.block(2.6 * s, -2.4, 'tin').pip([0, -2.4], [0, -3.2], [0, -4]);
  },
  // one guard circles the pick, one block to duck behind
  carousel(a, r, d, kind = 'mustard') {
    a.pick(0, 0).ring(kind, 0, 0, 2.4, { speed: 1.7 + d * 0.9, way: side(r), phase: r() * 8 });
    a.block(-1.2, 0.5, 'tin').block(1.1, -0.6, 'cork').block(3.7, -1.4, 'cube').block(-3.6, 1.6, 'cube');
    a.pip([0.9, 1.1], [0, 1.3], [-0.2, -1.3]);
  },
  // a sentry stands behind the pick and looks around
  lookout(a, r, d, kind = 'mustard') {
    a.pick(0, 0).sentry(kind, 0, 1.7, pick(r, [[180, 90, 180, 270], [180, 0], [150, 210, 0]]), { hold: 1.5 - d * 0.5, phase: r() * 5 });
    a.block(-2, -1.6, 'tin').block(2, -1.9, 'tin').block(0.2, -3.4, 'cube').pip([-2, -2.8], [2, -3]);
  },
  // two guards cross in front of the pick
  crossing(a, r, d, kind = 'mustard') {
    a.pick(0, 0.8).block(-1.3, 1.2).block(1.3, 1.2);
    a.walker('mustard', [[-3.2, -0.8], [3.2, -0.8]], { speed: 1.7 + d * 0.8, phase: r() * 5 });
    a.walker(kind, [[3.2, -2.5], [-3.2, -2.5]], { speed: 1.5 + d * 0.8, phase: r() * 5 });
    a.block(0, -1.65, 'tin').pip([-1.6, -1.6], [1.6, -1.6]);
  },
  // a pepper mill sweeps a long beam; tins to hide behind
  lighthouse(a, r, d) {
    a.pick(0, 1.3).mill(0, 0, (0.75 + d * 0.5) * side(r), { phase: r() * 7 });
    const o = r() * 60;
    for (let i = 0; i < 5; i++) { const g = ((i * 72 + o) * PI) / 180; a.block(Math.sin(g) * 2.9, Math.cos(g) * 2.9, i % 2 ? 'tin' : 'cube'); }
    a.pip([1.4, 0], [-1.4, 0], [0, -1.4]);
  },
  // forks pop up around the pick
  fence(a, r, d, kind) {
    const e = 2.6 - d * 0.5;
    a.pick(0, 0);
    a.spikes(-1.5, -1.4, 1.5, -1.4, { every: e, phase: 0 }).spikes(-1.5, 1.4, 1.5, 1.4, { every: e, phase: e / 2 });
    a.wall(-2, -1.6, -2, 1.6).wall(2, -1.6, 2, 1.6);
    if (kind || d > 0.55) a.walker(kind || 'mustard', [[-2.9, -2.9], [2.9, -2.9]], { speed: 1.7, phase: r() * 5 });
    a.pip([0, -2.2], [0, 2.2], [0.8, 0], [-0.8, 0]);
  },
  // a hallway with the pick at the end and a guard inside
  hallway(a, r, d, kind = 'mustard') {
    a.pick(0, 2).wall(-1.55, -2, -1.55, 2.9).wall(1.55, -2, 1.55, 2.9).wall(-0.6, 3.05, 0.6, 3.05);
    a.walker(kind, [[0, 0.9], [0, -4]], { speed: 1.7 + d * 0.6, phase: r() * 6, hold: 1 });
    a.block(0, -5.4, 'tin').pip([0, -1], [0, 0], [0, -2]);
  },
  // jam slows you down while a guard looks over it
  sticky(a, r, d, kind = 'mustard') {
    a.pick(0, 0.3).jam(0, -1.6, 1.5).jam(1.8, 0.4, 1.1);
    a.sentry(kind, -2.4, 1.9, pick(r, [[130, 0], [140, 260], [120, 200, 20]]), { hold: 1.7 - d * 0.4, phase: r() * 4 });
    a.block(1.4, 1.9).block(-1.7, -0.4, 'tin').block(0.4, -3.6, 'tin').pip([0, -1.6], [0.6, -1.2], [1.8, 0.4]);
  },
  // two sentries take turns
  duet(a, r, d, kind = 'mustard') {
    const h = 1.5 - d * 0.35;
    a.pick(0, 0).sentry('mustard', -2.5, 0.6, [100, 270], { hold: h, phase: 0 }).sentry(kind, 2.5, 0.6, [260, 90], { hold: h, phase: h + 0.9 });
    a.block(0, 1.5, 'tin').block(-1, -2.3).block(1.2, -2.6, 'cork').pip([0, -1.2], [0, -2.4]);
  },
};

const finish = (P, planet, n, extra = {}) => {
  // Keep the landing spot clear, and never leave a pick or a pip inside a block.
  const { R } = P;
  P.blocks = P.blocks.filter((b, i) => angle(b.v, START) * R > 2.3 && !P.blocks.slice(0, i).some((o) => o.kind !== 'none' && b.kind !== 'none' && angle(o.v, b.v) * R < 0.5));
  P.spikes = P.spikes.filter((s) => angle(s.v, START) * R > 2.3 && !P.blocks.some((b) => angle(b.v, s.v) * R < b.r + 0.1));
  P.jam = P.jam.filter((j) => angle(j.v, START) * R > 2.6);
  P.pips = P.pips.filter((v) => angle(v, START) * R > 1.4 && !P.blocks.some((b) => angle(b.v, v) * R < b.r + 0.3));
  // A trail of pips from the cup towards the nearest pick, so the first steps explain themselves.
  const first = P.picks.slice().sort((x, y) => angle(START, x) - angle(START, y))[0];
  const d = toward(START, first);
  for (let i = 1; i <= 4; i++) {
    const v = walk(START, d, (0.7 + i * 0.95) / R).p;
    if (angle(v, first) * R > 1.4 && !P.blocks.some((b) => angle(b.v, v) * R < b.r + 0.3)) P.pips.push(v);
  }
  const run = Math.max(...P.picks.map((v) => angle(START, v))) * R;
  return {
    n, planet, R, start: START, up: NORTH, guards: P.guards, blocks: P.blocks, spikes: P.spikes, jam: P.jam, picks: P.picks, pips: P.pips,
    escape: Math.round((run / 4.7) * 1.65 + 3.5), ...extra,
  };
};

// ---- The first eight, by hand. Each shows one new thing. ----
const BY_HAND = [
  (P) => {                                    // sneak up from behind
    P.at(44, 0).pick(0, 0).block(-1.6, 0.9).block(1.6, 0.9);
    P.at(82, 62, -30).pick(0, 1.6).sentry('mustard', 0, 0, [0], { hold: 9 }).block(-1.5, 2.2, 'tin').block(1.5, 2.2, 'tin').pip([0, -1.6], [0, -2.6]);
    P.at(82, -62, 20).pick(0, 0.8).walker('mustard', [[-2.6, -0.9], [2.6, -0.9]], { speed: 1.35, hold: 1.2 }).wall(-1, 1.9, 1, 1.9).pip([0, -2.6]);
  },
  (P) => {                                    // let go to hide
    P.at(60, 0).pick(0, 2.2).wall(-1.6, -2.4, -1.6, 3).wall(1.6, -2.4, 1.6, 3).wall(-0.6, 3.2, 0.6, 3.2)
      .walker('mustard', [[0, 1], [0, -3.4]], { speed: 1.5, hold: 0.9 }).pip([0, -1], [0, 0], [0, 1]);
    P.at(95, 110).pick(0, 0.4).walker('mustard', [[-3, -1], [3, -1]], { speed: 1.6 }).wall(-1.4, 1.5, 1.4, 1.5);
    P.at(95, -110).pick(0, 0).sentry('mustard', 0, 1.7, [180, 0], { hold: 1.8 }).block(-1.8, -1.6, 'tin').block(1.8, -1.6, 'tin');
  },
  (P) => {                                    // guards in circles
    P.at(62, 10).pick(0, 0).ring('mustard', 0, 0, 2.4, { speed: 1.7 }).block(-1.2, 0.5, 'tin').block(1.1, -0.6, 'cork').pip([0.9, 1.1], [0, -1.3]);
    P.at(98, 130).pick(0, 0.8).walker('mustard', [[-3.2, -0.8], [3.2, -0.8]], { speed: 1.7 }).walker('mustard', [[3.2, -2.5], [-3.2, -2.5]], { speed: 1.6, phase: 2 }).block(0, -1.65, 'tin').block(-1.3, 1.2).block(1.3, 1.2);
    P.at(98, -120).pick(0, 0).sentry('mustard', 0, 1.7, [180, 90, 0, 270], { hold: 1.1 }).block(-2, -1.6, 'tin').block(2, -1.9, 'tin');
  },
  (P) => {                                    // forks
    P.at(58, 0).pick(0, 1.2).spikes(-1.1, 0, 1.1, 0, { every: 2.6 }).wall(-1.9, -0.6, -1.9, 2.2).wall(1.9, -0.6, 1.9, 2.2).wall(-1, 2.6, 1, 2.6).pip([0, -1.4], [0, 0]);
    P.at(92, 118).pick(0, 0).spikes(-1.5, -1.4, 1.5, -1.4, { every: 2.6 }).spikes(-1.5, 1.4, 1.5, 1.4, { every: 2.6, phase: 1.3 }).wall(-2, -1.6, -2, 1.6).wall(2, -1.6, 2, 1.6).pip([0.8, 0], [-0.8, 0]);
    P.at(92, -118).pick(0, 0.4).wall(-1.4, 1.5, 1.4, 1.5).walker('mustard', [[-3, -0.9], [3, -0.9]], { speed: 1.9 }).block(-2.6, -2.4, 'tin');
  },
  (P) => {                                    // the pepper mill
    P.at(66, 0).pick(0, 1.3).mill(0, 0, 0.8).pip([1.4, 0], [-1.4, 0], [0, -1.4]).block(0, -2.9, 'tin').block(2.8, -0.9).block(-2.8, -0.9).block(1.7, 2.3, 'tin').block(-1.7, 2.3, 'tin');
    P.at(100, 122).pick(0, 0).ring('mustard', 0, 0, 2.4, { speed: 1.9 }).block(-1.2, 0.5, 'tin').block(1.1, -0.6, 'cork');
    P.at(100, -122).pick(0, 0).sentry('mustard', 0, 1.7, [180, 0], { hold: 1.4 }).block(-2, -1.6, 'tin').block(2, -1.9, 'tin').block(0.2, -3.4);
  },
  (P) => {                                    // jam
    P.at(58, 0).pick(0, 1.4).jam(0, -0.8, 1.5).sentry('mustard', -2.3, 2.4, [140, 0], { hold: 1.7 }).block(1.4, 2.4).block(-1.5, 0.6, 'tin').pip([0, -0.8], [0.6, -0.4]);
    P.at(96, 120).pick(0, 2).wall(-1.55, -2, -1.55, 2.9).wall(1.55, -2, 1.55, 2.9).wall(-0.6, 3.05, 0.6, 3.05).walker('mustard', [[0, 0.9], [0, -4]], { speed: 1.8, hold: 1 }).pip([0, -1], [0, 0]);
    P.at(96, -120).pick(0, 0).sentry('mustard', -2.5, 0.6, [100, 270], { hold: 1.4 }).sentry('mustard', 2.5, 0.6, [260, 90], { hold: 1.4, phase: 2.3 }).block(0, 1.5, 'tin').block(-1, -2.3);
  },
  (P) => {                                    // red light
    P.at(60, 0).pick(0, 1).wall(-1.4, 2, 1.4, 2).walker('ketchup', [[-2.8, -0.6], [2.8, -0.6]], { speed: 1.5, hold: 1 }).block(0, -2, 'tin').block(-1.6, -2.6).block(1.6, -2.6);
    P.at(98, 122).pick(0, 1.3).mill(0, 0, -0.85).block(0, -2.9, 'tin').block(2.8, -0.9).block(-2.8, -0.9).block(1.7, 2.3, 'tin').block(-1.7, 2.3, 'tin');
    P.at(98, -122).pick(0, 0.4).wall(-1.4, 1.5, 1.4, 1.5).walker('mustard', [[-3, -0.9], [3, -0.9]], { speed: 2 }).block(-2.6, -2.4, 'tin').pip([0, -2.4], [0, -3.2]);
  },
  (P) => {                                    // someone walks right round the world
    P.at(62, 0).pick(0, 0).ring('ketchup', 0, 0, 2.5, { speed: 1.6 }).block(-1.2, 0.5, 'tin').block(1.1, -0.6, 'tin').pip([0.9, 1.1], [0, -1.3]);
    P.at(100, 120).pick(0, 0.8).block(-1.3, 1.2).block(1.3, 1.2).walker('mustard', [[-3.2, -0.8], [3.2, -0.8]], { speed: 1.9 }).block(0, -1.65, 'tin');
    P.at(100, -120).pick(0, 0).spikes(-1.5, -1.4, 1.5, -1.4, { every: 2.4 }).spikes(-1.5, 1.4, 1.5, 1.4, { every: 2.4, phase: 1.2 }).wall(-2, -1.6, -2, 1.6).wall(2, -1.6, 2, 1.6);
    P.roundTheWorld('mustard', 45, 90, 90, { speed: 2.4 });
  },
];

/** What each new level introduces, shown once as a tip. */
export const TIPS = { 1: 'walk', 2: 'hide', 4: 'forks', 5: 'mill', 6: 'jam', 7: 'red' };

function bySeed(n, seed) {
  const hard = Math.min(1, (n - 8) / 30);
  const pl = PLANETS[(n - 1) % PLANETS.length];
  const P = new Plan(pl.R, seed * 97 + n);
  const r = P.roll;
  const count = n < 14 ? 3 : n < 24 ? (n % 2 ? 3 : 4) : n < 33 ? 4 : n % 3 ? 4 : 5;
  const easy = ['stroll', 'carousel', 'lookout', 'fence', 'hallway'];
  const tough = ['crossing', 'lighthouse', 'sticky', 'duet', 'carousel', 'lookout', 'fence', 'hallway'];
  let last = '';
  const spin0 = r() * 360;
  for (let i = 0; i < count; i++) {
    let name;
    do name = pick(r, r() < 0.55 + hard * 0.4 ? tough : easy); while (name === last);
    last = name;
    const red = r() < 0.12 + hard * 0.42 && name !== 'lighthouse';
    // Spread the places over the ball: one near the front, the rest round the sides and the back.
    const [far, way] = count === 3 ? [i ? 100 : 66, spin0 + i * 120] : count === 4 ? (i < 3 ? [82, spin0 + i * 120] : [172, 0]) : i < 4 ? [84, spin0 + i * 90] : [174, 0];
    PLACES[name](P.at(far + (r() - 0.5) * 8, way + (r() - 0.5) * 12, r() * 360), r, hard, red ? 'ketchup' : undefined);
  }
  if (n % 4 === 0 || hard > 0.6) P.roundTheWorld(hard > 0.7 && r() < 0.5 ? 'ketchup' : 'mustard', 42, r() * 360, 90, { speed: 2.2 + hard * 0.6, phase: r() * 10 });
  return finish(P, pl, n, { seed });
}

/** Level n, counting from 1. After the last one the same planets come round again with quicker guards. */
export function level(n, seed) {
  const lap = Math.floor((n - 1) / COUNT);
  const k = ((n - 1) % COUNT) + 1;
  let L;
  if (k <= BY_HAND.length && !seed) {
    const pl = PLANETS[(k - 1) % PLANETS.length];
    const P = new Plan(pl.R, k);
    BY_HAND[k - 1](P);
    L = finish(P, pl, k);
  } else L = bySeed(k, seed ?? SEEDS[k] ?? 1);
  if (lap) {
    const q = 1 + Math.min(lap, 3, TOP[k] ?? 3) * 0.08;
    for (const g of L.guards) { if (g.speed) g.speed *= q; if (g.spin) g.spin *= q; if (g.hold) g.hold /= q; }
  }
  return { ...L, n, k, lap };
}
