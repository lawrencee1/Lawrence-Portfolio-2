// A paper lantern seen from below: five ribs, one per ability. What the team brings glows in lamp yellow.
// When a job is opened, what it needed is laid over it in red. The firefly bounces about inside the red and stops.
// Shapes are drawn to scale: the share of red that has yellow under it is the chance.
import { ABILITIES } from '../crew.js';
import { ABILITY_ICON } from '../icons.js';

const INK = '#141a4f', NIGHT2 = '#1b2880', NIGHT = '#2436a8', FAR = '#4c63cf', LAMP = '#ffc21a', RED = '#e8472b', MOON = '#fbf1cf', HAZE = '#9fb2f0', ORANGE = '#b32f2a';
const R = 88, CX = 130, CY = 112, W = 260, H = 214;
const dir = (i) => { const a = (-90 + 72 * i) * Math.PI / 180; return [Math.cos(a), Math.sin(a)]; };
const at = (i, n) => { const [x, y] = dir(i); return [CX + x * R * n / 10, CY + y * R * n / 10]; };
const f1 = (n) => Math.round(n * 10) / 10;
const poly = (shape) => shape && shape.some((v) => v > 0) ? `M${shape.map((v, i) => at(i, Math.max(0, Math.min(10, v))).map(f1).join(' ')).join('L')}Z` : '';
const zero = [0, 0, 0, 0, 0];

export function createLantern({ reduced = false, label = 'What the team can do' } = {}) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.setAttribute('viewBox', `0 -16 ${W} ${H + 24}`); el.setAttribute('class', 'lantern'); el.setAttribute('role', 'img'); el.setAttribute('aria-label', label);
  const rib = (i) => { const [x, y] = at(i, 10.3); return `<path d="M${CX} ${CY}L${f1(x)} ${f1(y)}" stroke="${NIGHT}" stroke-width="2.4"/>`; };
  // paper panels sag a little between the ribs, so the lantern is not a plain chart
  const panel = (n, fill, sag = 0.8) => { const p = zero.map((_, i) => at(i, n)); let d = `M${p[0].map(f1).join(' ')}`; for (let i = 1; i <= 5; i++) { const a = p[i - 1], b = p[i % 5], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; d += `Q${f1(CX + (mx - CX) * sag)} ${f1(CY + (my - CY) * sag)} ${b.map(f1).join(' ')}`; } return `<path fill="${fill}" d="${d}Z"/>`; };
  el.innerHTML = `<path fill="${LAMP}" d="M${CX - 2} 196h4v14h-4ZM${CX - 7} 209h14l3 12h-20Z"/>${panel(12, INK, 0.86)}${panel(10.4, NIGHT2, 0.86)}${panel(6.8, '#1f2f94')}${panel(3.5, NIGHT)}${zero.map((_, i) => rib(i)).join('')}
    <path class="ghost" fill="${FAR}"/><path class="team" fill="${LAMP}"/><path class="need" fill="${RED}"/><path class="both" fill="${ORANGE}"/><g class="marks"></g>
    <g class="ends">${ABILITIES.map((a, i) => { const [x, y] = at(i, 12.7), dy = i === 0 ? -4 : 0; return `<g data-i="${i}" transform="translate(${f1(x)} ${f1(y + dy)})"><path fill="${INK}" d="M-13 -12L12 -13L13 12L-12 13Z"/>${ABILITY_ICON[a.id].replace('<svg', `<svg x="-9" y="-9" width="18" height="18" fill="${MOON}"`)}</g>`; }).join('')}</g>
    <g class="fly" visibility="hidden"><circle r="7.5" fill="${MOON}"/><circle r="4" fill="${INK}"/><path fill="${LAMP}" d="M-2 -1.5L2 -1.5L2.5 2L0 3.5L-2.5 2Z"/></g>`.replace(/(\d\.\d)00/g, '$1');
  const q = (c) => el.querySelector(c), team = q('.team'), need = q('.need'), both = q('.both'), ghost = q('.ghost'), fly = q('.fly');
  const now = { team: zero.slice(), need: zero.slice() }; let raf = 0, dead = false, run = null;
  // overlap of two star-shaped figures, walked round the centre
  const reach = (s, deg) => { const k = Math.floor(deg / 72) % 5, w = 72 * Math.PI / 180, t = (deg - Math.floor(deg / 72) * 72) * Math.PI / 180, a = s[k], b = s[(k + 1) % 5]; if (a <= 0 || b <= 0) return t < 1e-6 ? a : 0; return (a * b * Math.sin(w)) / (a * Math.sin(t) + b * Math.sin(w - t)); };
  const cross = (s, n) => { let d = ''; for (let g = 0; g < 360; g += 3) { const r = Math.min(reach(s, g), reach(n, g)) / 10 * R, a = (g - 90) * Math.PI / 180; d += `${d ? 'L' : 'M'}${f1(CX + Math.cos(a) * r)} ${f1(CY + Math.sin(a) * r)}`; } return `${d}Z`; };
  const paint = () => { team.setAttribute('d', poly(now.team)); need.setAttribute('d', poly(now.need)); both.setAttribute('d', now.need.some((v) => v > 0) && now.team.some((v) => v > 0) ? cross(now.team, now.need) : ''); };
  function grow(key, to, ms) {
    cancelAnimationFrame(raf); const from = now[key].slice(), t0 = performance.now();
    if (reduced || !el.isConnected) { now[key] = to.slice(); paint(); return; }
    const step = (t) => { const k = Math.max(0, Math.min(1, (t - t0) / ms)), e = 1 - (1 - k) ** 3; now[key] = to.map((v, i) => from[i] + (v - from[i]) * e); paint(); if (k < 1 && !dead) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  }
  const inside = (x, y, s) => { const r = Math.hypot(x, y), g = (Math.atan2(y, x) * 180 / Math.PI + 90 + 720) % 360; return r <= reach(s, g) / 10; };
  return {
    el,
    team(s, still) { if (still) { now.team = s.slice(); paint(); } else grow('team', s, 220); },
    ghost(s) { ghost.setAttribute('d', s ? poly(s) : ''); },
    need(s, still) { if (still) { now.need = (s || zero).slice(); paint(); } else grow('need', s || zero, 460); },
    // a red bar across a rib: not above here. A yellow one: from here on it pays double. A moon dot: Potret has seen this much.
    marks({ limit, mark, peek } = {}) {
      const bar = (id, n, col, w) => { const i = ABILITIES.findIndex((a) => a.id === id), [x, y] = at(i, n), [dx, dy] = dir(i); return `<path stroke="${col}" stroke-width="${w}" d="M${f1(x - dy * 13)} ${f1(y + dx * 13)}L${f1(x + dy * 13)} ${f1(y - dx * 13)}"/>`; };
      const dot = (id, n) => { const i = ABILITIES.findIndex((a) => a.id === id), [x, y] = at(i, n); return `<path fill="${MOON}" d="M${f1(x)} ${f1(y - 6)}L${f1(x + 5)} ${f1(y)}L${f1(x)} ${f1(y + 6)}L${f1(x - 5)} ${f1(y)}Z"/>`; };
      q('.marks').innerHTML = (limit ? bar(limit.ability, limit.max + 0.5, RED, 5) : '') + (mark ? bar(mark.ability, mark.min, HAZE, 4) : '') + (peek ? dot(peek.ability, peek.amount) : '');
    },
    only(id) { el.querySelectorAll('.ends>g').forEach((g, i) => g.setAttribute('opacity', !id || ABILITIES[i].id === id ? 1 : 0.28)); },
    label(t) { el.setAttribute('aria-label', t); },
    // bounces inside the need, slower and slower, and stops at spot ({x,y}, a corner of 10 is 1 away from the centre)
    settle(spot, ms = 2600) {
      const put = (x, y) => fly.setAttribute('transform', `translate(${f1(CX + x * R)} ${f1(CY + y * R)})`);
      fly.setAttribute('visibility', 'visible');
      if (reduced) { put(spot.x, spot.y); return Promise.resolve(); }
      // walk the path backwards from where it stops, so it always gets there
      const pts = [[spot.x, spot.y]]; let [x, y] = pts[0], a = Math.atan2(spot.x * 7.3 + 0.7, spot.y * 5.1 - 0.4), len = 0;
      const goal = 5.2; const s = now.need.some((v) => v > 0) ? now.need : [10, 10, 10, 10, 10];
      while (len < goal && pts.length < 900) { const nx = x + Math.cos(a) * 0.02, ny = y + Math.sin(a) * 0.02; if (inside(nx, ny, s)) { x = nx; y = ny; pts.push([x, y]); len += 0.02; } else a += Math.PI * 0.62 + (pts.length % 7) * 0.09; if (pts.length < 2 && a > 40) break; }
      pts.reverse();
      return new Promise((done) => {
        const t0 = performance.now(); let end = false;
        const fin = () => { if (end) return; end = true; put(spot.x, spot.y); run = null; done(); };
        const step = (t) => { if (end || dead) return; const k = Math.max(0, Math.min(1, (t - t0) / ms)), e = 1 - (1 - k) ** 2.4, p = pts[Math.min(pts.length - 1, Math.floor(e * (pts.length - 1)))]; put(p[0], p[1]); if (k >= 1) fin(); else requestAnimationFrame(step); };
        run = fin; requestAnimationFrame(step);
      });
    },
    hurry() { run?.(); },
    destroy() { dead = true; cancelAnimationFrame(raf); el.remove(); },
  };
}
