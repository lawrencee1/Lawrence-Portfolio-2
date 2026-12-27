// Why you come back. Two things, both without a clock: what you carry often gets stars, and playing well earns skins.
import { STUFF } from './stuff.js';

/** A thing gets a star after you have grabbed it this many times. Each star makes it bigger, and helpers rest shorter. */
export const STARS = [3, 9, 22];
export const starsOf = (n = 0) => STARS.filter((k) => n >= k).length;
export const starred = (care) => Object.fromEntries(Object.entries(care || {}).map(([id, n]) => [id, starsOf(n)]).filter(([, n]) => n));

/** Skins, from easy to hard. what: the number that counts. to: how much of it. In words.js every skin has its name and every number its sentence. */
export const SKINS = [
  { id: 'plain', what: '', to: 0 }, { id: 'banana', what: 'tall', to: 14 }, { id: 'angkot', what: 'far', to: 680 }, { id: 'melon', what: 'caught', to: 120 }, { id: 'cow', what: 'saves', to: 50 },
  { id: 'tiger', what: 'streak', to: 14 }, { id: 'candy', what: 'towns', to: 7 }, { id: 'batik', what: 'tall', to: 22 }, { id: 'ice', what: 'far', to: 1360 }, { id: 'bamboo', what: 'backs', to: 5 },
  { id: 'lava', what: 'tall', to: 30 }, { id: 'ghost', what: 'great', to: 7 }, { id: 'neon', what: 'far', to: 1700 }, { id: 'chrome', what: 'caught', to: 1500 }, { id: 'dragon', what: 'streak', to: 24 }, { id: 'gold', what: 'tall', to: 46 }, { id: 'space', what: 'tall', to: 70 },
];
export const newStats = () => ({ caught: 0, saves: 0, towns: 0, backs: 0, streak: 0, great: 0 });
/** What one ride adds. Some numbers add up for ever, streak and great are the best of a single ride. */
export const tally = (stats, r) => ({ caught: stats.caught + r.caught, saves: stats.saves + r.saves, backs: stats.backs + r.backs, towns: stats.towns + (r.towns || 0), streak: Math.max(stats.streak, r.saves), great: Math.max(stats.great, r.great) });
export const value = (s, what) => (what === 'tall' ? s.tall : what === 'far' ? s.best : s.stats[what]) || 0;
export const progress = (s, k) => (k.to ? Math.min(1, value(s, k.what) / k.to) : 1);
/** Everything you have earned by now, in order. */
export const earned = (s) => SKINS.filter((k) => progress(s, k) >= 1).map((k) => k.id);
/** The skin you are closest to: that is the one to show. */
export const nearest = (s) => SKINS.filter((k) => !s.skins.includes(k.id)).sort((a, b) => progress(s, b) - progress(s, a))[0] || null;
/** Things that got a new star through this ride. */
export const risen = (before, now) => Object.keys(now).filter((id) => STUFF[id] && starsOf(now[id]) > starsOf(before[id]));
