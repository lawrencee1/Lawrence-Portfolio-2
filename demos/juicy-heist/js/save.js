// What is remembered between visits. One small piece of text; old saves must always keep working.
export const UPGRADES = ['paws', 'bin', 'knife'];
export const MAX_UP = 6;
export const price = (lvl) => [120, 220, 360, 540, 760, 1000][lvl];

export const fresh = () => ({ v: 1, at: 1, done: 0, pips: 0, stars: {}, up: { paws: 0, bin: 0, knife: 0 }, seen: {} });

const whole = (x, lo, hi, d) => (Number.isFinite(x) ? Math.min(hi, Math.max(lo, Math.floor(x))) : d);
export function read(text) {
  const s = fresh();
  let o;
  try { o = JSON.parse(text); } catch { return s; }
  if (!o || typeof o !== 'object') return s;
  s.done = whole(o.done, 0, 99999, 0);
  s.at = whole(o.at, 1, s.done + 1, s.done + 1);
  s.pips = whole(o.pips, 0, 1e9, 0);
  for (const [k, v] of Object.entries(o.stars || {})) { const n = whole(+k, 1, 40, 0); if (n) s.stars[n] = whole(v, 1, 3, 1); }
  for (const k of UPGRADES) s.up[k] = whole(o.up?.[k], 0, MAX_UP, 0);
  for (const [k, v] of Object.entries(o.seen || {})) if (v && /^[a-z0-9]{1,12}$/.test(k)) s.seen[k] = 1;
  return s;
}
/** Two saves of the same player: keep the best of both. */
export function join(a, b) {
  const s = { ...a, stars: { ...a.stars }, up: { ...a.up }, seen: { ...a.seen, ...b.seen } };
  s.done = Math.max(a.done, b.done); s.at = Math.max(a.at, b.at); s.pips = Math.max(a.pips, b.pips);
  for (const [k, v] of Object.entries(b.stars)) s.stars[k] = Math.max(s.stars[k] || 0, v);
  for (const k of UPGRADES) s.up[k] = Math.max(a.up[k], b.up[k]);
  return s;
}
export const write = (s) => JSON.stringify(s);

export const perks = (up) => ({ speed: 1 + up.paws * 0.045, cover: 1 + up.bin * 0.18, pips: 1, blade: 13 + up.knife * 5, time: 7 + up.knife * 0.6 });
/** Kitchen tools and the level after which each one opens. */
export const TOOLS = [['knife', 1], ['meatball', 3], ['popcorn', 6], ['blender', 10]];
export const kitchenOpen = (s) => s.done >= 2;
