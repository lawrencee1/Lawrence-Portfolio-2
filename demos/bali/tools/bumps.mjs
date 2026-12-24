#!/usr/bin/env node
// Rides every road and path in quarter-metre steps, down the middle and near both edges, and lists each place where the ground under the bike jumps.
//   node tools/bumps.mjs [--jump .12]
import fs from 'node:fs'; import zlib from 'node:zlib';
const { World } = await import(new URL('../src/world.js', import.meta.url)), av = process.argv.slice(2), lim = +(av[av.indexOf('--jump') + 1] || 0) || .12;
const b = zlib.gunzipSync(fs.readFileSync(new URL('../data/ubud.bin.gz', import.meta.url))), W = new World(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), at = new Map(); let km = 0;
for (const e of W.edges) { if (e.shut) continue; km += e.len / 1000; for (const side of [0, 1, -1]) { const o = side * Math.max(0, e.w / 2 - .5); if (side && o < .3 && o > -.3) continue; let y = null; for (let s = 0; s <= e.len; s += .25) { const m = W.along(e, s), x = m.x - m.dz * o, z = m.z + m.dx * o, h = W.surfaceAt(x, z, (y ?? 1e9) + 1.2); if (y !== null && Math.abs(h - y) > lim) { const k = `${Math.round(x / 4)},${Math.round(z / 4)}`, q = at.get(k); if (!q || Math.abs(h - y) > Math.abs(q.jump)) at.set(k, { x: +x.toFixed(1), z: +z.toFixed(1), jump: +(h - y).toFixed(2), cls: e.cls, bridge: !!(e.flags & 1), road: W.roadName(e) }); } y = h; } } }
const L = [...at.values()].sort((a, b) => Math.abs(b.jump) - Math.abs(a.jump)); console.log(`${km.toFixed(0)} km ridden, ${L.length} jumps of more than ${lim} m`); for (const l of L.slice(0, 60)) console.log(JSON.stringify(l));
