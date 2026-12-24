// Draws textures in code at start-up, so nothing has to be downloaded.
import * as THREE from 'three';
import { rng } from '../world.js';
/** canvasTex(512, (g, size, r) => {...draw with canvas 2D...}, { metres: 2 }) gives a repeating sRGB texture that covers 2 m of UV. data: true for normal or roughness maps. */
export function canvasTex(size, draw, { metres = 1, seed = 1, data = false, repeat = true, aniso = 8 } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true }); draw(g, size, rng(seed));
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; if (!data) t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(1 / metres, 1 / metres); t.anisotropy = aniso; return t;
}
/** Make a tangent-space normal map from the brightness of a drawn height canvas. Share the size and seed with the colour map so they line up. */
export function normalTex(size, drawHeight, { metres = 1, seed = 1, strength = 2 } = {}) {
  return canvasTex(size, (g, n, r) => { drawHeight(g, n, r); const s = g.getImageData(0, 0, n, n), d = s.data, h = new Float32Array(n * n); for (let i = 0; i < n * n; i++) h[i] = d[i * 4] / 255; const at = (x, y) => h[((y + n) % n) * n + (x + n) % n]; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const dx = (at(x - 1, y) - at(x + 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength, l = 1 / Math.hypot(dx, dy, 1), i = (y * n + x) * 4; d[i] = (dx * l * .5 + .5) * 255; d[i + 1] = (dy * l * .5 + .5) * 255; d[i + 2] = (l * .5 + .5) * 255; d[i + 3] = 255; } g.putImageData(s, 0, 0); }, { metres, seed, data: true });
}
/** Tileable value-noise fbm as Float32Array n*n, 0..1. */
export function fbm(n, cells = 8, oct = 4, seed = 1) { const o = new Float32Array(n * n); let amp = .5, sum = 0; for (let k = 0; k < oct; k++, cells *= 2, amp *= .5) { const r = rng(seed * 31 + k), l = new Float32Array(cells * cells).map(() => r()); sum += amp; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const fx = x / n * cells, fy = y / n * cells, i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), a = l[(j % cells) * cells + i % cells], b = l[(j % cells) * cells + (i + 1) % cells], c = l[((j + 1) % cells) * cells + i % cells], d = l[((j + 1) % cells) * cells + (i + 1) % cells]; o[y * n + x] += amp * ((a * (1 - s) + b * s) * (1 - t) + (c * (1 - s) + d * s) * t); } } for (let i = 0; i < o.length; i++) o[i] /= sum; return o; }
/** Paint noise over a canvas: fn(value, x, y, [r,g,b]) returns the new [r,g,b]. */
export function speckle(g, n, noise, fn) { const s = g.getImageData(0, 0, n, n), d = s.data; for (let i = 0; i < n * n; i++) { const q = fn(noise[i], i % n, (i / n) | 0, [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]); d[i * 4] = q[0]; d[i * 4 + 1] = q[1]; d[i * 4 + 2] = q[2]; d[i * 4 + 3] = 255; } g.putImageData(s, 0, 0); }
