// Makes the file to upload to YouTube: upload/too-much-stuff-youtube.zip
//   node tools/pack.mjs           write it
//   node tools/pack.mjs --check   only check that the zip in the folder matches the game
// Leaves out what YouTube does not need (tests, tools, notes) and js/web.js, the stand-in for ordinary web pages.
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { crc32, deflateRawSync } from 'node:zlib';

const root = fileURLToPath(new URL('..', import.meta.url)), out = `${root}upload/too-much-stuff-youtube.zip`;
const SKIP = /^(tests|tools|upload)\/|^js\/web\.js$|\.md$|^og\.jpg$/;
const walk = (d = '') => readdirSync(root + d).sort().flatMap((f) => { const p = d + f; return statSync(root + p).isDirectory() ? walk(`${p}/`) : [p]; });
const files = walk().filter((f) => !SKIP.test(f));

export function check() {
  const bad = [];
  let total = 0;
  for (const f of files) {
    const size = statSync(root + f).size;
    total += size;
    if (!/^[\w./-]+$/.test(f)) bad.push(`${f}: file name`);
    if (size > 30 * 2 ** 20) bad.push(`${f}: over 30 MiB`);
    if (!/\.(js|html|css)$/.test(f) || f.startsWith('vendor/')) continue;
    const text = readFileSync(root + f, 'utf8');
    for (const m of text.matchAll(/https?:\/\/[^\s"'`)<]+/g)) if (!/^https:\/\/www\.youtube\.com\/game_api\/v1$|^http:\/\/www\.w3\.org\//.test(m[0])) bad.push(`${f}: outside address ${m[0]}`);
    for (const word of ['localStorage', 'sessionStorage', 'document.hidden', 'eval(', 'new Function', 'screen.orientation']) if (text.includes(word)) bad.push(`${f}: uses ${word}`);
  }
  const html = readFileSync(`${root}index.html`, 'utf8');
  if (html.indexOf('game_api/v1') < 0 || html.indexOf('game_api/v1') > html.indexOf('js/main.js')) bad.push('index.html: the YouTube SDK must load before the game');
  if (total > 15 * 2 ** 20) bad.push('first load over 15 MiB');
  return { bad, total };
}
/** A plain zip with fixed dates, so the same game always gives the same file. */
export function zip() {
  const parts = [], dir = [];
  let at = 0;
  for (const f of files) {
    const raw = readFileSync(root + f), z = deflateRawSync(raw, { level: 9 }), name = Buffer.from(f);
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(8, 8); h.writeUInt16LE(0x5c21, 12); h.writeUInt32LE(crc32(raw), 14); h.writeUInt32LE(z.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(name.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); h.copy(c, 6, 4, 30); c.writeUInt32LE(at, 42);
    parts.push(h, name, z); dir.push(c, name); at += 30 + name.length + z.length;
  }
  const d = Buffer.concat(dir), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(d.length, 12); e.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, d, e]);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { bad, total } = check(), z = zip();
  if (process.argv.includes('--check')) { if (!existsSync(out) || !readFileSync(out).equals(z)) bad.push('upload/too-much-stuff-youtube.zip is older than the game: run node tools/pack.mjs'); } else { mkdirSync(`${root}upload`, { recursive: true }); writeFileSync(out, z); }
  console.log(`${files.length} files, ${(total / 1024).toFixed(0)} KB, zipped ${(z.length / 1024).toFixed(0)} KB`);
  if (bad.length) { console.log(bad.join('\n')); process.exit(1); }
}
