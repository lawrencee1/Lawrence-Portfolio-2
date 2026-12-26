// The shadow on the bedroom wall. The lamp throws the team's five skills as five fingers, one per fear.
// When a job is opened, what the kid was afraid of stands up behind it in red, and a moth settles somewhere on the red.
// The columns are drawn to scale, so what you see is the real chance: the share of red that the shadow covers.
import { FEAR_ICON } from '../icons.js';
import { FEARS } from '../content.js';

const W = 360, H = 188, BASE = 138, UNIT = 12.4, GAP = 68, X0 = 44;
const INK = '#141a4f', LAMP = '#ffc21a', RED = '#e8472b', FAR = '#4c63cf', MOON = '#fbf1cf', NIGHT = '#2436a8', ROSE = '#ff9fa6';
const TILT = [-3, -1.5, 0.5, 1.5, 3]; // each finger leans a little, as on a hand
const top = (n) => BASE - Math.min(10, Math.max(0, n)) * UNIT;

// a finger with its rounded tip exactly at height n
function finger(i, n, half) {
  if (n <= 0) return '';
  const x = X0 + i * GAP, y = top(n), r = Math.min(half, (BASE - y) * 0.6), k = TILT[i] * 0.5;
  return `M${x - half - 2} ${BASE + 3}L${x - half + 1 + k} ${y + r}Q${x - half + 2 + k} ${y} ${x + k} ${y}Q${x + half - 1 + k} ${y} ${x + half + k} ${y + r}L${x + half + 2} ${BASE + 3}Z`;
}
const zero = [0, 0, 0, 0, 0];

export function createShadow({ reduced = false, label = '' } = {}) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.setAttribute('viewBox', `0 0 ${W} ${H}`); el.setAttribute('class', 'wall'); el.setAttribute('role', 'img'); el.setAttribute('aria-label', label || 'The shadow on the wall');
  const cols = (cls, fill) => `<g class="${cls}" fill="${fill}">${zero.map((_, i) => `<path data-i="${i}"/>`).join('')}</g>`;
  el.innerHTML = `<path fill="${NIGHT}" d="M0 0H${W}V${H}H0Z"/>
    <path fill="${LAMP}" d="M22 ${H}C-6 96 34 12 118 5C190 -2 268 0 316 34C360 66 352 134 334 ${H}Z"/>
    ${cols('need', RED)}${cols('ghost', FAR)}${cols('team', INK)}
    <path fill="${INK}" d="M8 ${BASE + 1}L352 ${BASE - 1}L357 ${H}H3Z"/>
    <g class="signs">${['dark', 'crawl', 'noise', 'stare', 'huge'].map((f, i) => `<g data-i="${i}" fill="${MOON}" transform="translate(${X0 + i * GAP} ${BASE + 6})">${FEAR_ICON[f].replace('<svg', '<svg x="-11" width="22" height="22"')}<text y="38" text-anchor="middle" font-family="Londrina,sans-serif" font-size="16">${FEARS[i].short}</text></g>`).join('')}</g>
    <g class="moth" visibility="hidden"><path fill="${MOON}" d="M0 -5L4 0L0 5L-4 0Z"/><g class="fly" transform="translate(0 -1) scale(.6)"><path fill="${INK}" d="M-1.6 -9L1.6 -9L2.4 8L0 11L-2.4 8Z"/><g class="wl"><path fill="${MOON}" d="M-1 -5C-8 -15 -18 -14 -18 -6C-18 0 -10 3 -1 2Z"/><path fill="${ROSE}" d="M-1 1C-8 1 -13 6 -10 11C-7 14 -2 9 -1 4Z"/></g><g class="wr"><path fill="${MOON}" d="M1 -5C8 -15 18 -14 18 -6C18 0 10 3 1 2Z"/><path fill="${ROSE}" d="M1 1C8 1 13 6 10 11C7 14 2 9 1 4Z"/></g></g></g>`;
  const g = (c) => [...el.querySelectorAll(`.${c} path[data-i]`)], T = g('team'), G = g('ghost'), N = g('need'), moth = el.querySelector('.moth'), signs = [...el.querySelectorAll('.signs>g')];
  const now = { team: zero.slice(), need: zero.slice() };
  let raf = 0, dead = false, flight = null;

  function paint() { T.forEach((p, i) => p.setAttribute('d', finger(i, now.team[i], 21))); N.forEach((p, i) => p.setAttribute('d', finger(i, now.need[i], 29))); }
  function grow(key, to, ms = 260) { // springs to its new height
    const from = now[key].slice(), t0 = performance.now(); cancelAnimationFrame(raf);
    if (reduced || !el.isConnected) { now[key] = to.slice(); paint(); return; }
    const step = (t) => {
      const k = Math.min(1, (t - t0) / ms), e = 1 - (1 - k) ** 3 * Math.cos(k * 5);
      now[key] = to.map((v, i) => Math.max(0, from[i] + (v - from[i]) * (k < 1 ? e : 1))); paint();
      if (k < 1 && !dead) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  const spot = (i, at) => [X0 + i * GAP + TILT[i] * 0.25, BASE - at * UNIT];
  return {
    el,
    team(f, still) { if (still) { now.team = f.slice(); paint(); } else grow('team', f); },
    ghost(f) { G.forEach((p, i) => p.setAttribute('d', f && f[i] > now.team[i] ? finger(i, f[i], 21) : '')); },
    need(f, still) { if (still) { now.need = (f || zero).slice(); paint(); } else grow('need', f || zero, 520); },
    only(i) { signs.forEach((s, k) => s.setAttribute('opacity', i == null || i === k ? 1 : 0.25)); [T, N].forEach((l) => l.forEach((p, k) => p.setAttribute('opacity', i == null || i === k ? 1 : 0.2))); },
    label(t) { el.setAttribute('aria-label', t); },
    // the moth looks at a few places, then settles. Resolves once it sits.
    land({ finger: i, at }, hops = 5) {
      const [x, y] = spot(i, at), end = `translate(${x}px,${y}px)`;
      moth.setAttribute('visibility', 'visible');
      if (reduced || !moth.animate) { moth.style.transform = end; return Promise.resolve(); }
      const live = now.need.map((n, k) => [n, k]).filter(([n]) => n > 0).map(([, k]) => k), path = [`translate(${W + 20}px,20px) rotate(-20deg)`];
      for (let h = 0; h < hops; h++) { const k = live[(h * 2 + i + 1) % live.length], [a, b] = spot(k, now.need[k] * (0.25 + 0.6 * Math.abs(Math.sin(h * 2.3 + at)))); path.push(`translate(${a + (h % 2 ? 9 : -9)}px,${b}px) rotate(${h % 2 ? 16 : -16}deg)`); }
      path.push(end);
      const wings = [...moth.querySelectorAll('.wl,.wr')].map((w) => w.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(.25)' }], { duration: 90, iterations: Infinity, direction: 'alternate' }));
      flight = moth.animate(path.map((transform) => ({ transform, easing: 'ease-in-out' })), { duration: 2100, fill: 'forwards', easing: 'cubic-bezier(.3,0,.3,1)' });
      const calm = () => { wings.forEach((w) => w.cancel()); moth.style.transform = end; };
      return flight.finished.then(calm, calm);
    },
    hurry() { try { flight?.finish(); } catch { /* it already sits */ } },
    destroy() { dead = true; cancelAnimationFrame(raf); flight?.cancel(); el.remove(); },
  };
}
