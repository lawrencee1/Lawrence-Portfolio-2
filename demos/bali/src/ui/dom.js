// Small helpers for the interface: elements, saved data, numbers.
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
export const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' ? { ...d, ...v } : d; } catch { return d; } };
export const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = t => { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
export const km = m => m < 950 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 9950 ? 1 : 0)} km`;
export const clock = h => { h = ((h % 24) + 24) % 24; const m = Math.floor(h * 60 + .01); return `${String(Math.floor(m / 60)).padStart(2, '0')}.${String(m % 60).padStart(2, '0')}`; }; // Indonesian clocks use a dot
export const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
export const way = (dx, dz) => ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'][Math.round(Math.atan2(-dz, dx) / (Math.PI / 4)) & 7];
export const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) && !/^(checkbox|radio|range)$/.test(e.target.type); // sliders use the arrow keys only, so letters still work
