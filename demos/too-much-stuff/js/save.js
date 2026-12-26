// What stays between rides. Old saves must always keep working.
import { placeAt } from './route.js';
import { OLD, UNLOCKS } from './stuff.js';
export const fresh = () => ({ v: 3, pop: 0, towns: [0, 0, 0, 0, 0, 0], piles: [], best: 0, tall: 0, rides: 0, seen: 7, pic: '' });
const num = (x, lo, hi, d) => (Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d);
export function read(text, known) {
  const s = fresh(); let o; try { o = JSON.parse(text); } catch { return s; } if (!o || typeof o !== 'object') return s;
  s.rides = Math.floor(num(o.rides, 0, 1e6, 0)); if (o.v !== 2 && o.v !== 3) { s.rides = Math.min(s.rides, 1); return s; }      // the first test kept only this
  s.pop = Math.floor(num(o.pop, 0, 1e6, 0)); s.towns = s.towns.map((_, i) => Math.floor(num(o.towns?.[i], 0, 1e6, 0))); s.best = Math.floor(num(o.best, 0, 1e6, 0)); s.tall = num(o.tall, 0, 1e7, 0); s.seen = Math.floor(num(o.seen, 7, 99, 7));
  if (o.v === 2) { const had = OLD.filter((n) => n <= s.pop).length; if (had) s.pop = Math.max(s.pop, UNLOCKS[had - 1][0]); }      // nobody loses what they opened
  if (typeof o.pic === 'string' && o.pic.length < 90000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(o.pic)) s.pic = o.pic;
  if (Array.isArray(o.piles)) s.piles = o.piles.filter((p) => p && Number.isFinite(p.z) && p.z > 90 && Array.isArray(p.ids)).slice(-3).map((p) => ({ z: Math.round(p.z), x: num(p.x, -2, 2, 0), ids: p.ids.filter((i) => known.includes(i)).slice(-22) })).filter((p) => p.ids.length > 2);
  return s;
}
/** After a ride: every metre brings a visitor to the island. Piles you passed are gone, a new one lies where you fell, and every place you reached grows. */
export function after(s, { z, crash, tall }) {
  const n = { ...s, towns: [...s.towns], rides: s.rides + 1, best: Math.max(s.best, Math.round(z)), tall: Math.max(s.tall, tall) };
  n.piles = s.piles.filter((p) => p.z > z + 4); if (crash && crash.ids.length > 2 && crash.z > 90) n.piles = [...n.piles, crash].sort((a, b) => a.z - b.z).slice(-3);
  n.won = Math.round(tall); n.pop += n.won; for (let k = 1; k <= Math.min(5, placeAt(z)); k++) n.towns[k] += 3;
  return n;
}
export const write = ({ pop, towns, piles, best, tall, rides, seen, pic }) => JSON.stringify({ v: 3, pop, towns, piles, best, tall: +tall.toFixed(1), rides, seen, pic });
