#!/usr/bin/env node
// Take pictures of the world without a screen. One launch can take many pictures, which is much faster than many launches.
//   node tools/shot.mjs OUT_DIR name=cam:x,y,z,tx,ty,tz name2=at:x,z,headingDeg[,speed] ... [--hour 17.5] [--rain .8] [--only ground,buildings] [--mods sky,rider] [--size 1280x720] [--q medium] [--page dev.html?props=palm]
// In cam: y values are heights above the ground at that point, so cam:0,3,20,0,1,0 is a 3 m high camera looking at a point 1 m up. Add @17.5 to a name to set the hour: dusk@18.3=cam:...
// Heading 0 = south, 90 = east, 180 = north, 270 = west. At most two run at the same time on this machine; others wait their turn.
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require(path.join(require('node:child_process').execSync('npm root -g').toString().trim(), 'playwright')); }
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), av = process.argv.slice(2), out = path.resolve(av.shift() || '.'), opt = { size: '1280x720', q: 'medium' }, shots = [];
for (let i = 0; i < av.length; i++) if (av[i].startsWith('--')) opt[av[i].slice(2)] = av[++i]; else { const j = av[i].indexOf('='), n = av[i].slice(0, j), [k, v] = av[i].slice(j + 1).split(':'), [name, h] = n.split('@'); shots.push({ name, hour: h ? +h : undefined, [k]: v.split(',').map(Number) }); }
const dir = path.join(os.tmpdir(), 'keliling-slots'); fs.mkdirSync(dir, { recursive: true }); let slot;
const free = f => { try { const p = +fs.readFileSync(f, 'utf8'); if (!p) return Date.now() - fs.statSync(f).mtimeMs > 5000; try { process.kill(p, 0); return false; } catch { return true; } } catch { return false; } };
for (let n = 0; !slot; n++) { for (const s of ['a', 'b']) { const f = path.join(dir, s); if (free(f)) fs.rmSync(f, { force: true }); try { fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); slot = f; break; } catch {} } if (!slot) await new Promise(r => setTimeout(r, 400 + Math.random() * 400)); if (n > 1200) { console.error('no free slot'); process.exit(2); } }
const done = c => { try { fs.rmSync(slot, { force: true }); } catch {} process.exit(c); }; process.on('SIGINT', () => done(1)); process.on('SIGTERM', () => done(1));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.gz': 'application/octet-stream', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let p = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (p.endsWith('/')) p += 'index.html'; if (!p.startsWith(root) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream', 'cache-control': 'max-age=60' }); fs.createReadStream(p).pipe(r); }).listen(0);
await new Promise(r => srv.once('listening', r)); const base = `http://127.0.0.1:${srv.address().port}/`, [w, h] = opt.size.split('x').map(Number), kill = setTimeout(() => { console.error('timed out'); done(3); }, (+opt.timeout || 170) * 1000);
let code = 0; try {
  const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-vsync'] }), pg = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: +opt.scale || 1 }); let msgs = 0;
  pg.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|willReadFrequently/i.test(m.text()) && msgs++ < 25) console.log(`[${m.type()}]`, m.text().slice(0, 900)); }); pg.on('pageerror', e => { code = 1; console.log('[pageerror]', String(e.stack || e).slice(0, 900)); });
  fs.mkdirSync(out, { recursive: true });
  if (opt.page) { await pg.goto(base + opt.page); await pg.waitForFunction('window.__ready||window.__error', null, { timeout: 120000 }); await pg.waitForTimeout(+opt.wait || 300); await pg.screenshot({ path: path.join(out, `${opt.name || 'page'}.png`) }); console.log('wrote', path.join(out, `${opt.name || 'page'}.png`)); }
  else {
    const qs = new URLSearchParams({ shot: 1, q: opt.q }); for (const k of ['only', 'mods', 'hour', 'rain']) if (opt[k] !== undefined) qs.set(k, opt[k]); await pg.goto(`${base}index.html?${qs}`); await pg.waitForFunction('window.__ready||window.__error', null, { timeout: 120000 }); const err = await pg.evaluate('window.__error'); if (err) throw new Error(err);
    if (opt.mods && !opt.mods.split(',').includes('ui')) await pg.addStyleTag({ content: 'body>*:not(#view){display:none!important}' });   // the loading cover is plain HTML, so hide it when the interface is not running
    for (const s of shots) { const t0 = Date.now(), info = await pg.evaluate(async s => { const W = window.__bali.world; if (s.cam) { const c = s.cam; c[1] += W.heightAt(c[0], c[2]); c[4] += W.heightAt(c[3], c[5]); } return window.__bali.still(s); }, s); const f = path.join(out, `${s.name}.png`); await pg.screenshot({ path: f }); console.log(f, `${((Date.now() - t0) / 1000).toFixed(1)}s`, JSON.stringify(info)); }
  }
  await b.close();
} catch (e) { code = 1; console.error(String(e.stack || e).slice(0, 1500)); } clearTimeout(kill); srv.close(); done(code);
