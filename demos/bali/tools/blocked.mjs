#!/usr/bin/env node
// Lists every solid thing that stands on the middle of a road or path. The bike rides through those (see src/rider/walls.js), so each one is a place where something looks solid and is not.
//   node tools/blocked.mjs [--procs 2] [--all 1]      builds every tile of the map without a browser, about a minute
import fs from 'node:fs'; import zlib from 'node:zlib'; import { fork } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const me = fileURLToPath(import.meta.url), src = new URL('../src/', import.meta.url), av = process.argv.slice(2), opt = k => { const i = av.indexOf('--' + k); return i < 0 ? 0 : +av[i + 1] || av[i + 1]; };
const { World } = await import(new URL('world.js', src)), { Out } = await import(new URL('mesh.js', src)), { LAYERS } = await import(new URL('layers/index.js', src));
if (process.send) {
  const b = zlib.gunzipSync(fs.readFileSync(new URL('../data/ubud.bin.gz', src))); let W; try { W = new World(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); } catch { W = new World(b); }
  const inside = (c, i, x, z, m) => { const dx = x - c[i], dz = z - c[i + 1]; if (!c[i + 3]) return Math.hypot(dx, dz) < c[i + 2] + m; const co = Math.cos(c[i + 4]), si = Math.sin(c[i + 4]); return Math.abs(dx * co - dz * si) < c[i + 2] / 2 + m && Math.abs(dx * si + dz * co) < c[i + 3] / 2 + m; };
  const [k, n] = process.argv.slice(2).map(Number), out = []; let t = 0;
  for (let x = W.x0 ?? -2048; x < (W.x1 ?? 1536); x += 128) for (let z = W.z0 ?? -2048; z < (W.z1 ?? 2560); z += 128) { if (t++ % n !== k) continue; const edges = W.edgesNear ? null : 0;
    for (const [name, L] of Object.entries(LAYERS)) { const o = new Out(); try { L.build({ x0: x, z0: z, x1: x + 128, z1: z + 128, size: 128, lod: 0, x: x + 64, z: z + 64 }, W, o, { q: 'medium' }); } catch (e) { out.push({ error: name + ' ' + String(e).slice(0, 80), x, z }); continue; } const c = o.cols;
      for (let i = 0; i < c.length; i += 7) { const r = W.nearestRoad(c[i], c[i + 1], 6 + Math.max(c[i + 2], c[i + 3]) / 2); if (!r) continue; const e = r.e; let s0 = -1, s1 = 0; for (let s = Math.max(0, r.s - 12); s <= Math.min(e.len, r.s + 12); s += .4) { const p = W.along(e, s), g = p.y ?? W.surfaceAt(p.x, p.z); if (inside(c, i, p.x, p.z, .2) && c[i + 5] < g + 1.5 && c[i + 6] > g + .3) { if (s0 < 0) s0 = s; s1 = s; } } if (s0 >= 0) out.push({ layer: name, x: Math.round(c[i]), z: Math.round(c[i + 1]), w: +c[i + 2].toFixed(1), d: +c[i + 3].toFixed(1), e: e.id, cls: e.cls, len: Math.round(e.len), on: +(s1 - s0 + .4).toFixed(1), road: W.roadName(e) }); } } }
  process.send(out); process.disconnect();
} else {
  const n = +opt('procs') || 2, all = (await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, no) => { const p = fork(me, [k, n]); p.on('message', ok); p.on('error', no); p.on('exit', c => c && no(new Error('worker ' + c))); })))).flat();
  const by = {}; for (const a of all) { const k = a.error ? 'ERROR ' + a.error : `${a.layer} on class ${a.cls}`; by[k] = (by[k] || 0) + 1; } for (const [k, v] of Object.entries(by).sort((a, b) => b[1] - a[1])) console.log(String(v).padStart(5), k); console.log(all.length, 'solid things on a road');
  if (opt('all')) for (const a of all) console.log(JSON.stringify(a));
}
