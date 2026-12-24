#!/usr/bin/env node
// Can every stamp in the passport really be earned from a road? Moves the rider along real roads in the real page and lists each one.
//   node tools/finds.mjs [--pic FILE.png]
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require(path.join(require('node:child_process').execSync('npm root -g').toString().trim(), 'playwright')); }
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), av = process.argv.slice(2), pic = av[av.indexOf('--pic') + 1 || 99];
const dir = path.join(os.tmpdir(), 'keliling-slots'); fs.mkdirSync(dir, { recursive: true }); let slot; const free = f => { try { const p = +fs.readFileSync(f, 'utf8'); if (!p) return Date.now() - fs.statSync(f).mtimeMs > 5000; try { process.kill(p, 0); return false; } catch { return true; } } catch { return false; } };
for (let n = 0; !slot; n++) { for (const s of ['a', 'b']) { const f = path.join(dir, s); if (free(f)) fs.rmSync(f, { force: true }); try { fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); slot = f; break; } catch {} } if (!slot) await new Promise(r => setTimeout(r, 500)); if (n > 1200) { console.error('no free slot'); process.exit(2); } }
const done = c => { try { fs.rmSync(slot, { force: true }); } catch {} process.exit(c); }; process.on('SIGINT', () => done(1)); process.on('SIGTERM', () => done(1)); setTimeout(() => { console.error('timed out'); done(3); }, 240000).unref();
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.gz': 'application/octet-stream', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' }, srv = http.createServer((q, r) => { let p = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (p.endsWith('/')) p += 'index.html'; if (!p.startsWith(root) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); }).listen(0);
await new Promise(r => srv.once('listening', r)); let bad = 0;
try {
  const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage({ viewport: { width: 900, height: 560 } }); pg.on('pageerror', e => { bad++; console.log('[pageerror]', String(e.stack || e).slice(0, 600)); });
  await pg.goto(`http://127.0.0.1:${srv.address().port}/index.html?q=low&at=-10,18,344`); await pg.waitForFunction('window.__ready||window.__error', null, { timeout: 120000 }); const err = await pg.evaluate('window.__error'); if (err) throw new Error(err);
  const res = await pg.evaluate(async () => {
    const c = window.__bali, F = c.modules.ui.ui?.finds || c.modules.ui.finds, W = c.world, { FINDS } = await import('./src/content/finds.js'), P = c.player, out = []; c.renderer.setAnimationLoop(null); F.reset(); const got = []; c.on('found', id => got.push(id));
    const pts = []; for (const e of W.edges) if (!(e.flags & 2)) for (let s = 6; s < e.len; s += 12) { const q = W.along(e, s); pts.push([q.x, q.z, e, s]); }
    const put = (x, z) => { P.pos.set(x, W.surfaceAt(x, z), z); }, tiles = async () => { c.emit('teleport'); c.camera.position.set(P.pos.x, P.pos.y + 3, P.pos.z); c.camera.updateMatrixWorld(); for (let i = 0; i < 500; i++) { c.tiles.dirty = true; c.tiles.update(c.camera, .016, 50); let n = 0, ok = 0; for (const q of c.tiles.nodes.values()) if (q.lod === 0 && c.tiles._dist(q, P.pos) < 40) { n++; if (q.state === 3) ok++; } if (n && n === ok) return; await new Promise(r => setTimeout(r, 25)); } };
    // ride along an edge: small steps at 5 m/s, the game sees them like real frames
    const ride = (e, from, to, speed = 5) => { P.speed = speed; const n = Math.max(2, Math.ceil(Math.abs(to - from) / 1.2)); for (let i = 0; i <= n; i++) { const q = W.along(e, Math.max(0, Math.min(e.len, from + (to - from) * i / n))); put(q.x, q.z); F.update(.24); F.update(.02); } };
    for (const f of FINDS) {
      const w = f.where, tileKind = w.prop || w.post, t0 = performance.now(); c.hour = f.when ? (f.when.hours[0] + f.when.hours[1]) / 2 : 9; c.rain = 0; got.length = 0; let at = null, reach = 0;
      if (w.ride) {
        if (w.ride === 'cover') for (const e of F.cover[f.id].off.keys()) { ride(e, 0, e.len); at = [P.pos.x, P.pos.z]; }
        else if (w.ride === 'bell') { put(w.at[0] + 3, w.at[1]); F.update(.3); c.emit('bell'); F.update(.3); at = w.at; }
        else { c.rain = w.ride === 'rain' ? .8 : 0; let m = 0; for (const e of W.edges) if (e.cls < 7 && e.len > 40) { ride(e, 0, e.len, 6); m += e.len; if (F.has(f.id) || m > w.need * 1.5) break; } reach = Math.round(m); }
      } else {
        P.speed = w.place ? 0 : 5; F.stay = w.place ? 2 : 0; let L = tileKind && !w.site && !w.at && !w.near && !w.street && f.id !== 'herons' ? null : pts.filter(([x, z]) => { P.pos.x = x; P.pos.z = z; return F.near(f); });
        if (!L || !L.length) { // props: go and look, near the places where a visitor would be
          L = []; const tries = pts.filter(([x, z], i) => (P.pos.x = x, P.pos.z = z, f.id === 'fieldshrine' ? i % 31 === 5 && F.beside('paddy', 6) : i % 97 === 5 && (f.id === 'banyan' ? W.landAt(x, z) === 8 || Math.hypot(x, z) < 250 : Math.hypot(x, z) < 900))).sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1])).slice(0, f.id === 'fieldshrine' ? 90 : 14);
          for (const p of tries) { put(p[0], p[1]); await tiles(); const hit = pts.filter(([x, z]) => Math.hypot(x - p[0], z - p[1]) < 60 && (P.pos.x = x, P.pos.z = z, F.near(f))); L.push(...hit); if (hit.length) break; }
          reach = L.length ? 'near ' + L.length + ' points' : `none in ${tries.length} looks`;
        } else reach = L.length * 12;
        if (L.length) { const [x, z, e, s] = L[Math.floor(L.length / 2)]; at = [x, z]; if (tileKind) { put(x, z); await tiles(); } P.speed = 5; F.prev = null; F.roll = 0; ride(e, Math.max(0, s - 26), s); if (e.len < 30) ride(e, e.len, s); if (w.place) { P.speed = 0; for (let i = 0; i < 12; i++) F.update(.25); } if (!F.has(f.id)) for (let k = 0; k < 3; k++) ride(e, s + (k % 2 ? -8 : 8), s); }
      }
      out.push([f.id, F.has(f.id), reach, at && at.map(Math.round), Math.round(performance.now() - t0), got.join('+')]);
    }
    return { out, count: F.count, total: F.total };
  });
  for (const [id, ok, reach, at, ms, got] of res.out) { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', id.padEnd(13), 'road in reach', String(reach).padEnd(16), 'at', at ? at.join(',') : '-', `${ms} ms`, got && got !== id ? `(also ${got})` : ''); } console.log(`${res.count} of ${res.total} stamps`);
  if (pic) { await pg.waitForTimeout(500); await pg.screenshot({ path: path.resolve(pic) }); } await b.close();
} catch (e) { bad++; console.error(String(e.stack || e).slice(0, 1200)); } srv.close(); done(bad ? 1 : 0);
