// What stays between rides. Old saves must always keep working.
import { STUFF, UNLOCKS } from './stuff.js';
import { SKINS, earned, newStats, tally } from './rewards.js';
// For one evening there was a version that counted visitors by the metre (v 3). Its prices, and how its metres grew with height:
const PRICES = [10, 25, 48, 80, 125, 180, 250, 340, 450, 580, 740, 930, 1150, 1420, 1740, 2120, 2560, 3080, 3700, 4450, 5300, 6300, 7500, 9000, 10800, 13000, 16000];
const plain = (m) => (m <= 8 ? m : 8 + (10 / 0.24) * ((1 + (m - 8) / 10) ** 0.24 - 1));
export const fresh = () => ({ v: 2, pop: 0, towns: [0, 0, 0, 0, 0, 0], piles: [], best: 0, tall: 0, rides: 0, seen: 7, pic: '', care: {}, stats: newStats(), skins: ['plain'], skin: 'plain', car: '', fresh: [] });
const num = (x, lo, hi, d) => (Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d);
export function read(text, known) {
  const s = fresh(); let o; try { o = JSON.parse(text); } catch { return s; } if (!o || typeof o !== 'object') return s;
  s.rides = Math.floor(num(o.rides, 0, 1e6, 0)); if (o.v !== 2 && o.v !== 3) { s.rides = Math.min(s.rides, 1); return s; }      // the first test kept only this
  s.pop = Math.floor(num(o.pop, 0, 1e6, 0)); s.towns = s.towns.map((_, i) => Math.floor(num(o.towns?.[i], 0, 1e6, 0))); s.best = Math.floor(num(o.best, 0, 1e6, 0)); s.tall = num(o.tall, 0, 999, 0); s.seen = Math.floor(num(o.seen, 7, 99, 7));
  if (typeof o.pic === 'string' && o.pic.length < 90000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(o.pic)) s.pic = o.pic;
  if (o.v === 3) {      // whatever was open stays open; a record set in that version (it has a photo) goes back to ordinary metres
    const had = PRICES.filter((n) => n <= s.pop).length; s.pop = had ? UNLOCKS[had - 1][0] : 0; s.tall = num(o.tall, 0, 1e7, 0); if (s.pic) s.tall = +plain(s.tall).toFixed(1);
  }
  for (const k in s.stats) s.stats[k] = Math.floor(num(o.stats?.[k], 0, 1e7, 0));
  if (o.care && typeof o.care === 'object') for (const id of Object.keys(STUFF)) if (STUFF[id].big) { const n = Math.floor(num(o.care[id], 0, 1e6, 0)); if (n) s.care[id] = n; }
  const known_ = SKINS.map((k) => k.id), list = (l) => (Array.isArray(l) ? known_.filter((id) => l.includes(id)) : []); s.skins = known_.filter((id) => id === 'plain' || list(o.skins).includes(id)); s.fresh = list(o.fresh); if (s.skins.includes(o.skin)) s.skin = o.skin; if (['scooter', 'cart', 'pickup'].includes(o.car)) s.car = o.car;
  if (Array.isArray(o.piles)) s.piles = o.piles.filter((p) => p && Number.isFinite(p.z) && p.z > 90 && Array.isArray(p.ids)).slice(-3).map((p) => ({ z: Math.round(p.z), x: num(p.x, -2, 2, 0), ids: p.ids.filter((i) => known.includes(i)).slice(-22) })).filter((p) => p.ids.length > 2);
  return s;
}
/** After a ride: piles you passed are gone, a new one lies where you fell. A village adds its people. */
export function after(s, { z, crash, settled, folk, tall, took = {}, caught = 0, saves = 0, backs = 0, great = 0 }) {
  const n = { ...s, towns: [...s.towns], rides: s.rides + 1, best: Math.max(s.best, Math.round(z)), tall: Math.max(s.tall, tall) };
  n.piles = s.piles.filter((p) => p.z > z + 4); if (crash && crash.ids.length > 2 && crash.z > 90) n.piles = [...n.piles, crash].sort((a, b) => a.z - b.z).slice(-3);
  n.won = settled ? folk * settled : 0; n.pop += n.won; if (n.won) n.towns[settled % 6] += n.won;
  n.stats = tally(s.stats, { caught, saves, backs, great, towns: settled ? 1 : 0 }); n.care = { ...s.care }; for (const id in took) n.care[id] = (n.care[id] || 0) + took[id];
  return reward(n);
}
/** Hand out every skin that is due. Also right after loading: whoever was already good gets them at once. */
export function reward(s) { const due = earned(s).filter((id) => !s.skins.includes(id)); return due.length ? { ...s, skins: SKINS.map((k) => k.id).filter((id) => s.skins.includes(id) || due.includes(id)), fresh: [...s.fresh, ...due] } : s; }
export const write = ({ pop, towns, piles, best, tall, rides, seen, pic, care, stats, skins, skin, car, fresh }) => JSON.stringify({ v: 2, pop, towns, piles, best, tall: +tall.toFixed(1), rides, seen, pic, care, stats, skins, skin, car, fresh });
