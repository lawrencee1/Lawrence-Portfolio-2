// The page itself: every file it names exists, and the download sizes it shows are the real ones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { SIZES } from '../js/track/tracker.js';

const at = (f) => new URL(`../${f}`, import.meta.url), html = readFileSync(at('index.html'), 'utf8');

test('download sizes on the loading screen are the real ones', () => {
  for (const [url, size] of Object.entries(SIZES)) assert.equal(statSync(fileURLToPath(url)).size, size, url);
});

test('every local file named in index.html exists, and every game module is fetched early', () => {
  const named = [...html.matchAll(/(?:href|src)="(?!https?:|data:|#)([^"]+)"/g)].map((m) => m[1]);
  for (const f of named) assert.ok(statSync(at(f)).size > 0, f);
  const early = new Set([...html.matchAll(/modulepreload" href="([^"]+)"/g)].map((m) => m[1]));
  for (const d of ['js', 'js/track', 'js/robots', 'js/stage', 'js/fight']) for (const f of readdirSync(at(d))) {
    if (f.endsWith('.js') && f !== 'pose-worker.js') assert.ok(early.has(`${d}/${f}`), `${d}/${f} is not in a modulepreload link`);
  }
});

test('sharing: absolute picture of the size the page promises, still hidden from search', () => {
  assert.match(html, /name="robots" content="noindex"/);
  assert.match(html, /og:image" content="https:\/\/lawrencenathan\.vercel\.app\/demos\/iron-echo\/og\.jpg"/);
  const b = readFileSync(at('og.jpg'));
  for (let i = 2; i < b.length; i += 2 + b.readUInt16BE(i + 2)) if (b[i] === 0xff && b[i + 1] >= 0xc0 && b[i + 1] <= 0xc2) { assert.deepEqual([b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)], [1200, 630]); return; }
  assert.fail('no size in og.jpg');
});

test('the header in vercel.json lets this page run and lets nothing be sent elsewhere', () => {
  const rules = JSON.parse(readFileSync(new URL('../../../vercel.json', import.meta.url), 'utf8')).headers.find((h) => h.source === '/demos/iron-echo(.*)').headers;
  const csp = rules.find((h) => h.key === 'Content-Security-Policy').value;
  const inline = [...new Set([...html.matchAll(/<script>([\s\S]*?)<\/script>/g), ...html.matchAll(/ onerror="([^"]+)"/g)].map((m) => m[1]))];
  assert.equal(inline.length, 3);
  for (const code of inline) { const hash = `'sha256-${createHash('sha256').update(code).digest('base64')}'`; assert.ok(csp.includes(hash), `index.html changed: put ${hash} into vercel.json`); }
  assert.match(csp, /default-src 'none'/); assert.match(csp, /connect-src 'self';/);
  assert.match(rules.find((h) => h.key === 'Permissions-Policy').value, /camera=\(self\)/);
});
