// Makes all sounds in the background (in a worker, or in small steps on the page if workers are not allowed) and hands them out as AudioBuffers.
import { VOICES } from './voices.js'; import { BEDS, CALLS } from './nature.js';
const { bell, bump, tick, tock, brake, ...music } = VOICES;
/** Order matters: what a rider hears first is made first. */
export const ALL = { tick, tock, bell, bump, wind: BEDS.wind, ticks: BEDS.ticks, ...music, ...BEDS, ...CALLS, brake };
/** bank(name) gives the AudioBuffer, or undefined while it is still being made. */
export function makeBank(quick) {
  const got = new Map(); let done; const ready = new Promise(r => done = r), names = Object.keys(ALL), put = (name, s) => { const b = new AudioBuffer({ numberOfChannels: s.ch.length, length: s.ch[0].length, sampleRate: s.sr }); s.ch.forEach((d, i) => b.copyToChannel(d, i)); got.set(name, b); if (got.size === names.length) done(); };
  const steps = async () => { for (const n of names) if (!got.has(n)) { put(n, ALL[n]()); if (!quick) await new Promise(r => setTimeout(r, 12)); } };
  if (quick) steps(); else try { const w = new Worker(new URL('./bank.worker.js', import.meta.url), { type: 'module' }); let ok = false; w.onmessage = ({ data: m }) => { ok = true; if (m.end) w.terminate(); else put(m.name, m); }; w.onerror = e => { e.preventDefault?.(); w.terminate(); if (!ok || got.size < names.length) steps(); }; } catch { steps(); }
  const bank = n => got.get(n); bank.ready = ready; bank.count = () => got.size; bank.names = names; return bank;
}
