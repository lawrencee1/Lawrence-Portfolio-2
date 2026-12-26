// node bg.js WxH outdir from to step   renders the background only
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, 'page'), T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', jpg: 'image/jpeg', png: 'image/png' };
(async () => {
  const srv = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p === '/') p = '/index.html'; const f = path.join(root, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f).slice(1)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
  const [w, h] = process.argv[2].split('x').map(Number), out = process.argv[3], a = +process.argv[4], z = +process.argv[5], st = +(process.argv[6] || 1); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 }), p = await c.newPage();
  p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) console.log('ERR', m.text().slice(0, 700)); }); p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.route('**/*fonts.g*/**', r => r.abort()); await p.addInitScript(() => { window.__still = true; }); await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction(() => window.scene || document.body.classList.contains('failed'), null, { timeout: 110000 });
  console.log('size', await p.evaluate(() => { const S = scene.S; S.next = 1e9; S.rain = .72; for (let i = 0; i < 4; i++) scene.step(.25); S.next = 1e9; S.t0 = S.t; return scene.size; }));
  const LIST = process.env.LIST ? process.env.LIST.split(',').map(Number) : null; const t0 = Date.now(); let n = 0;
  for (let i = 0; i < z; i++) {
    const want = LIST ? LIST.includes(i) : i >= a && (i - a) % st === 0;
    const d = await p.evaluate(([i, want]) => { const S = scene.S; if (i % 600 === 165) scene.strike(545, 250); if (!want) { S.fast = 1; scene.sim(1 / 60); scene.sim(1 / 60); return null; } scene.sim(1 / 60); scene.sim(1 / 60); scene.draw(); return document.getElementById('view').toDataURL('image/jpeg', 1); }, [i, want]);
    if (d) { fs.writeFileSync(`${out}/${String(i).padStart(4, '0')}.jpg`, Buffer.from(d.split(',')[1], 'base64')); if (n++ % 20 === 0) console.log(i, ((Date.now() - t0) / 1000).toFixed(0) + 's'); }
  }
  console.log('DONE', n, (Date.now() - t0) / 1000); await b.close(); srv.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
