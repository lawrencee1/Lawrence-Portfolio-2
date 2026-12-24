import { ALL } from './bank.js';
for (const name in ALL) { const s = ALL[name](); postMessage({ name, sr: s.sr, ch: s.ch }, s.ch.map(c => c.buffer)); }
postMessage({ end: true });
