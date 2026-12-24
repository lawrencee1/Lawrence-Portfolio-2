// A rubber stamp: border by kind, the find's drawing in the middle.
import { ICONS, icon } from './art.js';
const dots = (r, n, s) => { let d = ''; for (let i = 0; i < n; i++) { const a = i / n * 6.2832; d += `<circle cx="${(50 + Math.cos(a) * r).toFixed(1)}" cy="${(50 + Math.sin(a) * r).toFixed(1)}" r="${s}"/>`; } return d; };
const teeth = () => { let d = ''; for (let i = 0; i < 36; i++) { const a = i / 36 * 6.2832, b = a + .0873, c = a + .1745; d += `${i ? 'L' : 'M'}${(50 + Math.cos(a) * 45).toFixed(1)} ${(50 + Math.sin(a) * 45).toFixed(1)}L${(50 + Math.cos(b) * 49).toFixed(1)} ${(50 + Math.sin(b) * 49).toFixed(1)}`; void c; } return d + 'Z'; };
const EDGE = {
  round: `<path d="${teeth()}" class="sl" stroke-width="1.6"/><circle cx="50" cy="50" r="42.5" class="sl" stroke-width="2.6"/><g class="sk">${dots(38.6, 40, .9)}</g>`,
  leaf: `<path class="sl" stroke-width="2.6" d="M50 2 C74 10 92 30 92 52 C92 76 74 91 50 98 C26 91 8 76 8 52 C8 30 26 10 50 2Z"/><path class="sl" stroke-width="1.2" d="M50 7 C71 14 87.5 32 87.5 52 C87.5 73 71 87 50 93.4 C29 87 12.5 73 12.5 52 C12.5 32 29 14 50 7Z"/>`,
  oval: `<path class="sl" stroke-width="2.6" d="M20 4 H80 L96 20 V80 L80 96 H20 L4 80 V20Z"/><path class="sl" stroke-width="1.2" stroke-dasharray="3 2.4" d="M22 9 H78 L91 22 V78 L78 91 H22 L9 78 V22Z"/>`,
};
export const stamp = (f, got, turn = 0) => { const k = f.shape === 'leaf' ? .8 : .86, o = 50 - 32 * k, inner = icon(f.icon).replace(/^<svg[^>]*>|<\/svg>$/g, ''); return `<svg class="stamp ${got ? 'got' : 'no'}" viewBox="0 0 100 100" aria-hidden="true" style="--r:${turn}deg"><g class="sg">${EDGE[f.shape]}<g transform="translate(${o} ${f.shape === 'leaf' ? o + 2 : o}) scale(${k})">${inner}</g></g></svg>`; };
/** A steady small tilt for every stamp. */
export const tilt = id => { let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 997; return h % 23 - 11; };
export const known = n => n in ICONS;
