// Proves that every level can be finished without ever touching a light, and picks the dice rolls for levels 9 to 40.
//   node tools/solve.mjs            check all levels (add --rounds for the quicker rounds after 40 too)
//   node tools/solve.mjs --pick     look for new dice rolls and write js/seeds.js
import { readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { angle, dot } from '../js/ball.js';
import { BODY, LIGHTS, SPEED, lit, pose, ready, spikeUp } from '../js/rules.js';
import { COUNT, level } from '../js/levels.js';
import { play } from '../tests/bot.mjs';

/** The ball as a net of about evenly spread places, each linked to its neighbours. */
export function grid(L, N = 1500) {
  const R = L.R, pts = [];
  for (let i = 0; i < N; i++) {
    const y = 1 - ((i + 0.5) * 2) / N, r = Math.sqrt(1 - y * y), a = i * 2.399963229728653;
    pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  const gap = Math.sqrt((4 * Math.PI) / N) * 1.45;           // about 6 to 8 neighbours each
  const free = pts.map((p) => !L.blocks.some((b) => dot(p, b.v) > Math.cos((b.r + BODY) / R)));
  const near = pts.map((p, i) => (free[i] ? pts.flatMap((q, j) => (i !== j && free[j] && dot(p, q) > Math.cos(gap) ? [j] : [])) : []));
  const at = (v) => { let b = -1, m = -2; for (let i = 0; i < N; i++) if (free[i] && dot(pts[i], v) > m) { m = dot(pts[i], v); b = i; } return b; };
  return { pts, free, near, gap, at };
}
/** Shortest way between two places, guards ignored. */
export function way(L, from, to, N = 1500) {
  const g = grid(L, N), a = g.at(from), b = g.at(to), came = new Int32Array(N).fill(-1), todo = [b];
  came[b] = b;
  for (let k = 0; k < todo.length && came[a] < 0; k++) for (const j of g.near[todo[k]]) if (came[j] < 0) { came[j] = todo[k]; todo.push(j); }
  const out = [];
  for (let i = a; came[i] >= 0 && i !== b; i = came[i]) out.push(g.pts[came[i]]);
  return [...out, to];
}
const SAFE = 0.3;                                             // keep this far outside every light

/** Walk every possible route at once, one time slice after another. Returns seconds needed, or null.
 *  `bonk` lists guards (by number) that the route may knock out from behind. */
export function route(L, { limit = 80, hide = false, N = 1500, bonk = [], trace = false } = {}) {
  const { R } = L, { pts, free, near, gap, at } = grid(L, N);
  const dt = (gap * R) / (SPEED * 0.92);
  const picks = L.picks.map((v) => pts.flatMap((p, i) => (free[i] && angle(p, v) * R < 0.9 ? [i] : [])));
  if (picks.some((p) => !p.length)) return { time: null, why: 'pick blocked' };
  const full = (1 << picks.length) - 1, gones = 1 << bonk.length;
  const bits = new Uint8Array(N);
  picks.forEach((list, k) => list.forEach((i) => { bits[i] |= 1 << k; }));
  const from0 = trace ? [] : null;                           // for the bot: how each place was reached
  const blank = () => Array.from({ length: gones }, () => Array.from({ length: full + 1 }, () => null));
  let now = blank();
  now[0][0] = new Uint8Array(N);
  now[0][0][at(L.start)] = 1;
  for (let t = 0; t < limit; t += dt) {
    const gs = L.guards.map((g, k) => ({ g, a: pose(g, (g.phase || 0) + t + dt), b: pose(g, (g.phase || 0) + t + dt / 2), bit: bonk.indexOf(k) }));
    // For every place: which guards make it impossible (bump), which light it, and whether forks are up.
    const spikes = new Uint8Array(N);
    for (let i = 0; i < N; i++) if (free[i]) for (const s of L.spikes) if (angle(pts[i], s.v) * R < s.r + 0.42 && (spikeUp(s, t + dt * 1.4) || spikeUp(s, t + dt) || spikeUp(s, t + dt / 2) || spikeUp(s, t))) { spikes[i] = 1; break; }
    const next = blank();
    let any = false;
    const came = trace ? new Map() : null;
    const put = (gone, m, i, a, b, c) => { const l = (next[gone][m] ||= new Uint8Array(N)); if (trace && !l[i]) came.set((gone * (full + 1) + m) * N + i, (a * (full + 1) + b) * N + c); l[i] = 1; any = true; };
    for (let gone = 0; gone < gones; gone++) {
      if (!now[gone].some(Boolean)) continue;
      const safe = new Uint8Array(N), dark = new Uint8Array(N), hit = new Uint8Array(N);
      const here = gs.filter(({ bit }) => bit < 0 || !(gone & (1 << bit)));
      for (let i = 0; i < N; i++) {
        if (!free[i] || spikes[i]) continue;
        let ok = true, yellow = false, knock = 0;
        for (const { g, a, b, bit } of here) {
          const lightA = lit(g.kind, a, pts[i], L.blocks, R, SAFE), lightB = lit(g.kind, b, pts[i], L.blocks, R, SAFE);
          if (lightA || lightB) { if (hide && LIGHTS[g.kind].fooled) yellow = true; else { ok = false; break; } }
          if (LIGHTS[g.kind].bonk && angle(pts[i], a.p) * R < 1.15) {
            if (bit >= 0 && !lightA && !lightB) knock |= 1 << bit; else { ok = false; break; }
          }
        }
        if (ok) { dark[i] = 1; hit[i] = knock; if (!yellow) safe[i] = 1; }
      }
      for (let m = 0; m <= full; m++) {
        const from = now[gone][m];
        if (!from) continue;
        for (let i = 0; i < N; i++) {
          if (!from[i]) continue;
          if (dark[i]) put(gone | hit[i], m | bits[i], i, gone, m, i);     // stand still (in the bin a yellow light is fine)
          for (const j of near[i]) if (safe[j]) put(gone | hit[j], m | bits[j], j, gone, m, i);
        }
      }
    }
    now = next;
    if (trace) from0.push(came);
    if (now.some((g) => g[full])) {
      if (!trace) return { time: t + dt };
      const gone = now.findIndex((g) => g[full]), steps = [];
      let at0 = (gone * (full + 1) + full) * N + now[gone][full].indexOf(1);
      for (let k = from0.length - 1; k >= 0; k--) { steps.unshift({ t: (k + 1) * dt, p: pts[at0 % N] }); at0 = from0[k].get(at0); }
      return { time: t + dt, steps, dt };
    }
    if (!any) return { time: null, why: 'nowhere left to stand' };
  }
  return { time: null, why: 'too slow' };
}

/** Try without touching anybody first, then with one guard bonked, then two. */
export function solve(L, o = {}) {
  L = L.guards.every((g) => g.table) ? L : ready(L);
  const plain = route(L, o);
  if (plain.time != null) return { ...plain, how: 'unseen' };
  const can = L.guards.flatMap((g, i) => (LIGHTS[g.kind].bonk ? [i] : []));
  // Guards that stand closest to a pick are the likely ones in the way.
  const close = can.map((i) => [i, Math.min(...L.picks.map((v) => angle(pose(L.guards[i], 0).p, v)))]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
  for (const i of close) { const r = route(L, { ...o, bonk: [i] }); if (r.time != null) return { ...r, how: 'one bonk' }; }
  if (o.pairs !== false) for (let i = 0; i < close.length; i++) for (let j = i + 1; j < close.length; j++) { const r = route(L, { ...o, bonk: [close[i], close[j]] }); if (r.time != null) return { ...r, how: 'two bonks' }; }
  return plain;
}

// ---- run by hand: the work is shared out over the processor's cores ----
const want = (n) => 14 + (n - 9) * 0.5;                        // seconds of perfect play: longer the further you get
function pickSeed(n) {
  let best = null;
  for (let s = 1; s <= 16; s++) {
    const r = solve(level(n, s), { limit: 48, N: 1100, pairs: false });
    if (r.time == null) continue;
    const b = play(level(n, s));                             // the bot has to manage it with the real rules, too
    if (!b.ok || b.splats || !b.escaped) continue;
    const score = Math.abs(r.time - want(n));
    if (!best || score < best.score) best = { s, score, time: r.time, how: r.how };
    if (score < 1.5) break;
  }
  return best;
}
function check(n) {
  const L = level(n), a = play(L);
  if (a.ok && !a.splats && a.escaped) a.time = a.sneak; else a.why = `${a.why || ''} bot: ${a.taken}/${a.of} splats ${a.splats} at ${a.sneak?.toFixed(1)} s, escaped ${a.escaped}`;
  return { id: L.planet.id, picks: L.picks.length, guards: L.guards.length, blocks: L.blocks.length, ...a };
}
if (!isMainThread) {
  const { list, pick } = workerData;
  for (const n of list) parentPort.postMessage([n, pick ? pickSeed(n) : check(n)]);
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pick = process.argv.includes('--pick'), laps = process.argv.includes('--rounds') ? 4 : 1;
  const todo = Array.from({ length: COUNT * laps }, (_, i) => i + 1).filter((n) => !pick || (n >= 9 && n <= COUNT));
  const cores = Math.min(4, availableParallelism()), out = {};
  await Promise.all(Array.from({ length: cores }, (_, c) => new Promise((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { pick, list: todo.filter((_, i) => i % cores === c) } });
    w.on('message', ([n, r]) => { out[n] = r; }).on('error', fail).on('exit', done);
  })));
  let bad = 0;
  for (const n of todo) {
    const r = out[n];
    if (!r || r.time == null) { bad++; console.log(String(n).padStart(2), 'NOT SOLVED', r?.why || ''); continue; }
    console.log(String(n).padStart(2), pick ? `seed ${r.s}` : `${r.id.padEnd(7)} picks ${r.picks} guards ${String(r.guards).padStart(2)} blocks ${String(r.blocks).padStart(2)}`, `${r.time.toFixed(1)} s, ${r.how}`);
  }
  if (bad) { console.log(bad, 'levels not solved'); process.exit(1); }
  if (pick) {
    const file = new URL('../js/seeds.js', import.meta.url), line = `export const SEEDS = ${JSON.stringify(Object.fromEntries(todo.map((n) => [n, out[n].s]))).replace(/"/g, '')};`;
    writeFileSync(file, readFileSync(file, 'utf8').replace(/export const SEEDS = .*;/, line));
    console.log('Now run it again with --rounds and correct TOP in js/seeds.js if a later round fails.');
  }
}
