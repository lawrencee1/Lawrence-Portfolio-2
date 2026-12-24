// node --test tests/arena-governor.test.mjs : drives the adaptive resolution with simulated machines.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Governor } from '../js/stage/stage.js';
/** cost(scale, time) = GPU ms for a frame; the display then waits for the next refresh. */
function run(cost, seconds, hz = 60, min = .6) {
  const g = new Governor(min); let t = 0, tiers = 0, changes = 0, lvl = g.level, late = 0, n = 0; const tail = [];
  while (t < seconds) { const v = 1000 / hz, ms = Math.max(1, Math.ceil(cost(g.scale, t) / v - .02)) * v; if (g.sample(ms) === 'tier') tiers++; t += ms / 1000; if (g.level !== lvl) { changes++; lvl = g.level; } if (t > seconds * .6) { n++; if (ms > 18) late++; tail.push(g.scale); } }
  return { g, tiers, changes, late: late / n, tail };
}
test('a fast machine stays at full size', () => { const r = run(() => 6, 60); assert.equal(r.g.scale, 1); assert.equal(r.changes, 0); });
test('a 144 Hz display is not treated as slow or fast in error', () => { const r = run(() => 6, 60, 144); assert.equal(r.g.scale, 1); });
test('a slightly slow GPU settles on a smaller size and holds 60', () => { const r = run(s => 22 * s * s, 240); assert.ok(r.g.scale < .9 && r.g.scale > .7, String(r.g.scale)); assert.ok(r.late < .05, 'late ' + r.late); assert.equal(r.tiers, 0); });
test('it probes upward ever more rarely instead of pumping', () => { const r = run(s => 22 * s * s, 600); assert.ok(r.changes < 40, String(r.changes)); });
test('it climbs back after a heavy spell', () => { const r = run((s, t) => (t < 20 ? 24 : 9) * s * s, 120); assert.equal(r.g.scale, 1); });
test('far too slow asks for a cheaper tier', () => { const r = run(s => 30 + 40 * s * s, 20); assert.ok(r.tiers >= 1 || r.g.frozen > 0); const h = run(s => 8 + 60 * s * s, 30); assert.ok(h.tiers >= 1); });
test('when pixels are not the problem the picture stays sharp', () => { const r = run(() => 30, 30); assert.ok(r.tail.filter(s => s > .9).length > r.tail.length * .5); });
test('tab switches and loading pauses are ignored', () => { const g = new Governor(); for (let i = 0; i < 500; i++) g.sample(i % 10 ? 16.7 : 900); assert.equal(g.scale, 1); });
