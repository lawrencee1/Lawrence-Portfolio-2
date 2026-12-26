// Ronda, the town: one hillside, fourteen houses, a watch post, and a sky that tells the time.
import { C, Cut, rng } from './town-cut.js';
import { drawHouse, paletteCss } from './town-houses.js';
import { WIDE, TALL } from './town-scene.js';

const NS = 'http://www.w3.org/2000/svg';
let serial = 0;

// which picture each house gets, chosen to fit its address
const ART = {
  h1: 'boat', h2: 'shop', h3: 'stilts', h4: 'row', h5: 'vine', h6: 'joglo', h7: 'stack', h8: 'horn', h9: 'tower', h10: 'dish', h11: 'loft', h12: 'aframe', h13: 'shack', h14: 'barn',
};

// what the town's own inks do through the night
const PHASES = [
  [0.1, { peak: 'night2', peak2: 'ink', ridge: 'night', ridge2: 'night2', hill: 'leaf2', hill2: 'leaf', lane: 'far', water: 'night', cloud: 'slip' }],
  [0.24, { peak: 'night2', peak2: 'ink', ridge: 'night2', ridge2: 'ink', hill: 'leaf2', hill2: 'leaf', lane: 'far', water: 'night', cloud: 'far' }],
  [0.72, { peak: 'far', peak2: 'night2', ridge: 'night2', ridge2: 'ink', hill: 'leaf2', hill2: 'leaf', lane: 'far', water: 'night', cloud: 'night2' }],
  [0.92, { peak: 'night2', peak2: 'ink', ridge: 'night2', ridge2: 'ink', hill: 'leaf2', hill2: 'leaf', lane: 'far', water: 'night', cloud: 'far' }],
  [2, { peak: 'far', peak2: 'night', ridge: 'night', ridge2: 'night2', hill: 'leaf', hill2: 'leaf2', lane: 'haze', water: 'far', cloud: 'moon' }],
];

// sky bands: colour, how far above the horizon the top edge gets, and when. [t, rise] pairs; rise 0 = below the hills
const BANDS = [
  ['far', [[0, 250], [0.1, 170], [0.24, -40], [0.7, -40], [0.82, 170], [1, 340]]],
  ['rose', [[0, 188], [0.1, 104], [0.18, -40], [1, -40]]],
  ['roof', [[0, 142], [0.1, 66], [0.16, -40], [1, -40]]],
  ['lamp', [[0, 88], [0.08, -10], [0.1, -40], [1, -40]]],
  ['haze', [[0, -40], [0.76, -40], [0.88, 130], [1, 262]]],
  ['slip', [[0, -40], [0.81, -40], [0.92, 110], [1, 192]]],
  ['rose', [[0, -40], [0.86, -40], [0.95, 88], [1, 134]]],
  ['lamp', [[0, -40], [0.91, -40], [1, 74]]],
];
const TOPS = [['night2', [[0, -40], [0.14, -40], [0.34, 84], [0.62, 84], [0.8, -40], [1, -40]]], ['ink', [[0, -40], [0.26, -40], [0.46, 34], [0.56, 34], [0.72, -40], [1, -40]]]];
const track = (k, t) => { for (let i = 1; i < k.length; i++) if (t <= k[i][0]) { const [a, x] = k[i - 1]; const [b, y] = k[i]; return x + ((y - x) * (t - a)) / (b - a || 1); } return k[k.length - 1][1]; };
const n1 = (v) => Math.round(v * 10) / 10;

function css(u) {
  const r = `.${u}`;
  return `
${r}{position:absolute;inset:0;overflow:hidden;background:${C.night}}
${r} svg{position:absolute;inset:0;width:100%;height:100%;display:block}
${r} .fg{pointer-events:none}
${r} .h{--g:${C.ink}}${paletteCss(`${r} .h`)}
${r} .pane{fill:${C.ink}}${r} .h[data-lit="1"] .pane{fill:${C.lamp}}
${r} .h[data-lit="1"] .mull,${r} .h[data-s="asleep"] .mull,${r} .rays,${r} .kid,${r} .sit,${r} .curt,${r} .cres,${r} .tok{display:none}
${r} [data-s="waiting"] .kid,${r} [data-s="coming"] .kid,${r} [data-s="woken"] .kid,${r} [data-s="woken"] .rays,${r} [data-s="up"] .sit,${r} [data-s="there"] .curt,${r} [data-s="twist"] .curt,${r} [data-s="busy"] .curt,${r} [data-s="ready"] .curt,${r} [data-s="asleep"] .cres{display:block}
${r} .h[data-s="lost"] .pane{fill:#0d1138}${r} .h[data-s="lost"] .mull{display:none}${r} .slits{display:none}${r} [data-s="lost"] .slits{display:block}
${r}.mv [data-s="lost"] .slits{animation:${u}bk 5.3s steps(1) infinite}${r} [data-s="woken"]{--g:${C.lamp}!important}
${r} .h[data-act="1"]{cursor:pointer}
${r} .m{cursor:pointer;pointer-events:all;outline:none}${r} .m[data-s=""]{display:none}
${r} .m .mat,${r} .m .eyes,${r} .m .feet,${r} .m .ask,${r} .m .mth,${r} .m .stone,${r} .route{display:none}
${r} .m[data-s="waiting"] .eyes,${r} .m[data-s="coming"] .feet,${r} .m[data-s="coming"] .stone,${r} .m[data-s="twist"] .ask,${r} .m[data-s="busy"] .stone,${r} .m[data-s="busy"] .mth,${r} .m[data-s="ready"] .mth{display:block}
${r} .m:is([data-s="coming"],[data-s="busy"]) :is(.paper,.copy){display:none}${r} .m:is([data-s="coming"],[data-s="busy"]){cursor:default;pointer-events:none}
${r}.mv .m[data-s="ready"] .mth{animation:${u}ju .3s steps(2) infinite alternate}${r} .m[data-s="ready"] .mat{display:block;fill:${C.lamp}}
${r} .m[data-p="1"] .mat,${r} .m:focus-visible .mat{display:block}${r} .m[data-p="1"] .mat{fill:${C.lamp}}
${r} .m:focus-visible .mat{fill:${C.moon}}${r} .m[data-p="1"] .shk{transform:scale(1.1)}${r} .m:hover .pop{transform:rotate(-3deg) scale(1.05)}
${r} .route{fill:none;stroke:${C.lamp};stroke-width:5;stroke-dasharray:1 13;stroke-linecap:square}${r} .route.on{display:block}
${r}.mv .sway{animation:${u}sw 5.6s steps(7) infinite alternate}${r}.mv .flap{animation:${u}fl 3.2s steps(4) infinite alternate}
${r}.mv .bob{animation:${u}bo 4.8s steps(6) infinite alternate}${r}.mv .lampsway{animation:${u}sw 3.2s steps(4) infinite alternate;transform-origin:4px -116px}
${r}.mv .kid{animation:${u}ju .48s steps(3) infinite alternate}${r}.mv [data-s="coming"] .kid{animation-duration:1.1s}
${r}.mv .sit{animation:${u}si 1.6s steps(4) infinite alternate}${r}.mv .curt{animation:${u}cu .6s steps(3) infinite alternate}
${r}.mv .rays{animation:${u}ra .7s steps(2) infinite}${r}.mv .m .pop{animation:${u}po .34s cubic-bezier(.2,1.5,.5,1)}
${r}.mv .m .lids{animation:${u}bl 3.1s steps(1) infinite}${r}.mv .m[data-low="1"] .shk{animation:${u}sh .36s steps(4) infinite}
${r}.mv .feet path:first-child{animation:${u}bk .8s steps(1) infinite}${r}.mv .feet path:last-child{animation:${u}bk .8s steps(1) -.4s infinite}
${r}.mv .tw{animation:${u}bk 4s steps(1) infinite}${r}.mv .m[data-p="1"] .pop{animation:${u}po .3s cubic-bezier(.2,1.5,.5,1)}
${r} .drum{transform-origin:0 0}${r}.mv .knock .drum{animation:${u}kn .9s steps(14)}${r} .knock .tok{display:block}${r}:not(.mv) .knock .drum{transform:rotate(-14deg)}
${r}.mv.fade .tone{transition:fill 1.6s steps(6)}
@keyframes ${u}sw{from{transform:rotate(-2deg)}to{transform:rotate(2.4deg)}}
@keyframes ${u}fl{from{transform:skewX(-7deg)}to{transform:skewX(8deg)}}
@keyframes ${u}bo{from{transform:translateY(-1.6px) rotate(-1.2deg)}to{transform:translateY(1.8px) rotate(1.4deg)}}
@keyframes ${u}ju{from{transform:translateY(8px)}to{transform:translateY(-3px) rotate(4deg)}}
@keyframes ${u}si{from{transform:rotate(-2.5deg)}to{transform:rotate(2.5deg)}}
@keyframes ${u}cu{from{transform:translateX(-1.2px) scaleX(1.02)}to{transform:translateX(1.4px) scaleX(.98)}}
@keyframes ${u}ra{0%{transform:scale(1)}50%{transform:scale(1.1)}}
@keyframes ${u}po{from{transform:scale(.2) rotate(-24deg)}to{transform:none}}
@keyframes ${u}bl{0%,100%{transform:scaleY(0)}92%{transform:scaleY(1)}96%{transform:scaleY(0)}}
@keyframes ${u}sh{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}
@keyframes ${u}bk{0%,100%{opacity:1}50%{opacity:0}}
@keyframes ${u}kn{0%{transform:none}12%{transform:rotate(-20deg)}24%{transform:rotate(13deg)}40%{transform:rotate(-15deg)}56%{transform:rotate(10deg)}72%{transform:rotate(-6deg)}100%{transform:none}}`;
}

export function createTown(host, { houses, reduced = false, onPick = () => {} }) {
  const u = `rt${++serial}`;
  const root = document.createElement('div'); root.className = `${u}${reduced ? '' : ' mv'}`;
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
  const style = document.createElement('style'); style.textContent = css(u);
  host.append(style, root);

  const mem = new Map(houses.map((h) => [h.id, { state: 'dark', left01: 0, picked: false, label: h.name }]));
  const walkers = new Map();
  let layout = null; let L = null; let bg; let fg; let R = {}; let t01 = 0; let lastQ = -1; let phase = null; let knockT = 0;

  // ---- lanes: a small graph, every house door is a stop on it
  function buildRoutes() {
    const pt = new Map(Object.entries(L.nodes).map(([k, p]) => [k, p])); const adj = new Map();
    const link = (a, b) => { const p = pt.get(a); const q = pt.get(b); const d = Math.hypot(p[0] - q[0], p[1] - q[1]); for (const [x, y] of [[a, b], [b, a]]) { if (!adj.has(x)) adj.set(x, []); adj.get(x).push([y, d]); } };
    const doors = {};
    L.lanes.forEach((ln, i) => {
      const stops = [...ln];
      for (const h of houses) {
        const s = L.slots[h.id]; if (!s || s.lane !== i) continue;
        let k = 0; while (k < ln.length - 2 && pt.get(ln[k + 1])[0] < s.x) k++;
        const a = pt.get(ln[k]); const b = pt.get(ln[k + 1]); const y = a[1] + ((b[1] - a[1]) * (s.x - a[0])) / (b[0] - a[0]);
        doors[h.id] = [s.x, y]; pt.set(`@${h.id}`, [s.x, y]); stops.push(`@${h.id}`);
      }
      stops.sort((a, b) => pt.get(a)[0] - pt.get(b)[0]);
      for (let k = 1; k < stops.length; k++) link(stops[k - 1], stops[k]);
    });
    L.stairs.forEach((s) => { for (let k = 1; k < s.length; k++) link(s[k - 1], s[k]); });
    const dist = new Map([['P', 0]]); const prev = new Map(); const open = new Set(pt.keys());
    while (open.size) {
      let b = null; for (const k of open) if (dist.has(k) && (b === null || dist.get(k) < dist.get(b))) b = k;
      if (b === null) break; open.delete(b);
      for (const [k, d] of adj.get(b) || []) if (!dist.has(k) || dist.get(b) + d < dist.get(k)) { dist.set(k, dist.get(b) + d); prev.set(k, b); }
    }
    const routes = {};
    for (const h of houses) {
      const k = `@${h.id}`; const p = []; for (let c = k; c; c = prev.get(c)) p.unshift(pt.get(c));
      const at = [0]; for (let i = 1; i < p.length; i++) at.push(at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
      routes[h.id] = { p, at, len: at[at.length - 1] };
    }
    return { doors, routes };
  }

  // ---- build a layout from scratch
  function build() {
    L = layout === 'tall' ? TALL : WIDE;
    const { doors, routes } = buildRoutes(); R = { doors, routes, h: {}, m: {} };
    const c = new Cut(layout === 'tall' ? 77 : 41);
    const [vx, vy, vw, vh] = L.vb;

    // sky
    const HZ = L.horizon; c.raw(`<rect x="-2000" y="-3000" width="6000" height="5000" fill="${C.night}"/>`);
    const wavy = (amp, seed) => { const q = rng(seed); const p = []; for (let x = vx - 700; x <= vx + vw + 700; x += 130) p.push([x, (q() - 0.5) * amp]); return p; };
    TOPS.forEach(([col], i) => { const p = wavy(26, 31 + i); c.raw(`<path class="top" fill="${C[col]}" d="${c.dband(p, -3000)}"/>`); });
    c.raw(`<clipPath id="${u}hud"><rect class="hud" x="-2000" y="-3000" width="6000" height="6000"/></clipPath><g class="stars" clip-path="url(#${u}hud)">`); const sr = rng(9);
    for (let g = 0; g < 5; g++) { const d = []; for (let i = 0; i < 32; i++) { const x = vx - 200 + sr() * (vw + 400); const y = HZ + 20 - (layout === 'tall' ? Math.pow(sr(), 0.8) * 1300 : Math.pow(sr(), 1.5) * 800); const s = 1.8 + sr() * 3.4; d.push(`M${n1(x)} ${n1(y - s * 1.5)}L${n1(x + s * 0.8)} ${n1(y)}L${n1(x)} ${n1(y + s * 1.4)}L${n1(x - s * 0.85)} ${n1(y)}Z`); } c.raw(`<path class="st${g === 4 ? ' tw' : ''}" fill="${g % 3 === 2 ? C.haze : C.moon}" d="${d.join('')}" opacity="0"/>`); }
    c.raw('</g>');
    BANDS.forEach(([col], i) => c.raw(`<path class="band" fill="${C[col]}" d="${c.dband(wavy(22 + i * 2, 50 + i), 1600)}"/>`));
    const cloud = (x, y, w) => c.dc([[x - w, y + 4], [x - w * 0.62, y - 5], [x - w * 0.3, y - 3], [x - w * 0.08, y - 14], [x + w * 0.2, y - 11], [x + w * 0.42, y - 3], [x + w, y + 1], [x + w * 0.5, y + 7], [x - w * 0.2, y + 6]].map(([a, b]) => [a + c.j(3), b + c.j(1.5)]));
    c.raw(`<g class="clouds">${L.clouds.map((q) => `<path fill="var(--cloud)" d="${cloud(...q)}"/>`).join('')}</g>`);
    c.raw(`<g class="moon"><g class="mb"><path fill="${C.moon}" d="${c.db(0, 0, 41, 41, 0.018, 14)}"/><path fill="${C.slip}" d="${c.db(-13, -9, 9, 7.6)}${c.db(12, 11, 6.4)}${c.db(-7, 18, 4.4)}${c.db(15, -14, 3.6)}"/></g></g>`);
    L.hills(c);
    L.paint(c, (id) => {
      const i = houses.findIndex((h) => h.id === id); if (i < 0) return; const s = L.slots[id]; const [x, y] = doors[id];
      const a = drawHouse(ART[id], 300 + i * 17, u, i); const sx = s.s * (s.flip ? -1 : 1);
      R.h[id] = { win: [x + a.win.x * sx, y + (a.win.y - a.win.h / 2) * s.s], wr: (a.win.w / 2 + 6) * s.s };
      c.raw(`<g class="h" data-id="${id}" data-pal="${a.pal}" transform="translate(${n1(x)} ${n1(y + 2)}) scale(${sx} ${s.s})">${a.svg}</g>`);
    });
    let str = c.toString();
    ['peak', 'peak2', 'ridge', 'ridge2', 'hill', 'hill2', 'water', 'cloud'].forEach((k) => { str = str.replaceAll(`fill="var(--${k})"`, `class="tone" style="fill:var(--${k})"`); });

    // markers and walkers live on their own sheet, so moving them does not repaint the town
    const m = new Cut(5); const B = L.mark;
    houses.forEach((h) => { const g = routes[h.id]; m.raw(`<path class="route" data-r="${h.id}" d="M${g.p.map((p) => `${n1(p[0])} ${n1(p[1] + 5)}`).join('L')}"/>`); });
    houses.forEach((h) => {
      const w = R.h[h.id]; if (!w) return; const off = L.slots[h.id].m;
      const mx = w.win[0] + off[0]; const my = w.win[1] + off[1]; const l = Math.hypot(off[0], off[1]); const ux = -off[0] / l; const uy = -off[1] / l; const tip = l - w.wr;
      const tail = [[ux * B * 0.5 - uy * 13, uy * B * 0.5 + ux * 13], [ux * tip, uy * tip], [ux * B * 0.5 + uy * 13, uy * B * 0.5 - ux * 13]];
      const slip = (g) => { const k = B + g; return `${m.dp([[-k * 0.94, -k * 0.9], [k * 0.96, -k * 0.96], [k * 0.92, k * 0.86], [k * 0.6, k * 0.95], [k * 0.3, k * 0.84], [0, k * 0.95], [-k * 0.3, k * 0.84], [-k * 0.6, k * 0.96], [-k * 0.9, k * 0.85]], 0.8, 1)}`; };
      const q = B * 0.6; const e = B / 41;
      R.m[h.id] = { x: mx, y: my, circ: 2 * Math.PI * q };
      m.raw(`<g class="m" data-m="${h.id}" data-s="" transform="translate(${n1(mx)} ${n1(my)})"><rect x="${-B * 1.15}" y="${-B * 1.15}" width="${B * 2.3}" height="${B * 2.3}" fill="none"/><g class="pop"><g class="shk">`);
      m.raw(`<path class="mat" d="${slip(6)}"/><path class="copy" fill="${C.rose}" transform="rotate(-6)" d="${slip(-0.5)}"/><path class="paper" fill="${C.slip}" d="${slip(0)}"/><path class="paper" fill="${C.slip}" d="${m.dp(tail, 0, 0)}"/>`);
      m.raw(`<path class="stone" fill="${C.haze}" d="${m.db(0, 0, B * 0.84, B * 0.8, 0.03, 10)}"/>`);
      m.raw(`<circle r="${n1(q)}" fill="none" stroke="${C.rose}" stroke-width="${n1(B * 0.2)}"/><circle class="ring" r="${n1(q)}" fill="none" stroke="${C.roof}" stroke-width="${n1(B * 0.2)}" transform="rotate(-90)" stroke-dasharray="0 999"/>`);
      m.raw(`<g transform="scale(${n1(e * 10) / 10})"><g class="eyes"><path fill="${C.moon}" d="${m.db(-8.5, 0, 7.4, 9)}${m.db(8.5, 0, 7.4, 9)}"/><path fill="${C.ink}" d="${m.db(-7, 1.4, 4, 5.2)}${m.db(7.4, 1.4, 4, 5.2)}"/><g class="lids" style="transform:scaleY(0);transform-origin:0 -10px"><path fill="${C.rose}" d="M-17 -10L17 -10L17 9L-17 9Z"/></g></g>`);
      m.raw(`<g class="feet"><path fill="${C.ink}" d="${m.db(-7, 6, 5, 8.4)}${m.db(-11, -5, 2)}${m.db(-7, -6.4, 2)}${m.db(-3, -5, 2)}"/><path fill="${C.ink}" d="${m.db(8, -1, 5, 8.4)}${m.db(4, -12, 2)}${m.db(8, -13.4, 2)}${m.db(12, -12, 2)}"/></g>`);
      m.raw(`<g class="ask"><path fill="${C.ink}" d="M-10 -6Q-10 -18 1 -18Q12 -18 11 -8Q10 -1 4 2L4 7L-4 7L-4 -2Q3 -4 3 -9Q2 -12 -1 -11Q-4 -10 -3 -5M-4 10L4 10L4 17L-4 17Z"/></g><g class="mth"><path fill="${C.ink}" d="M-1 -4C-8 -17 -21 -15 -21 -6C-21 1 -11 4 -1 3ZM1 -4C8 -17 21 -15 21 -6C21 1 11 4 1 3Z"/><path fill="${C.night}" d="M-1 2C-9 2 -15 8 -11 13C-8 16 -2 10 -1 5ZM1 2C9 2 15 8 11 13C8 16 2 10 1 5Z"/><path fill="${C.roof}" d="M-2 -10L2 -10L3 9L0 13L-3 9Z"/></g></g></g></g></g>`);
    });

    m.raw('<g class="walk"></g>'); // on top, so the watch is never lost behind a slip; taps go through it
    root.classList.remove('fade'); phase = phaseAt(t01); tones(phase); // colours first, so nothing fades in from black
    const vb = L.vb.join(' ');
    root.innerHTML = `<svg class="bg" viewBox="${vb}" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">${str}</svg><svg class="fg" viewBox="${vb}" preserveAspectRatio="xMidYMax meet" role="group" aria-label="The town">${m}</svg>`;
    [bg, fg] = root.children;
    R.walk = fg.querySelector('.walk'); R.post = bg.querySelector('.drum')?.closest('g[transform]');
    bg.querySelectorAll('.h').forEach((g) => { R.h[g.dataset.id].g = g; }); fg.querySelectorAll('.m').forEach((g) => { R.m[g.dataset.m].g = g; R.m[g.dataset.m].ring = g.querySelector('.ring'); });
    fg.querySelectorAll('.route').forEach((g) => { R.m[g.dataset.r].route = g; });
    R.bands = [...bg.querySelectorAll('.band')]; R.tops = [...bg.querySelectorAll('.top')]; R.stars = [...bg.querySelectorAll('.st')]; R.moon = bg.querySelector('.moon'); R.clouds = bg.querySelector('.clouds'); R.peak = bg.querySelector('.peak');
    lastQ = -1;
    for (const w of walkers.values()) { size(w); R.walk.append(w.g); if (w.at) put(w); }
    for (const [id, s] of mem) paintHouse(id, s, true);
    fit();
  }

  // ---- sky and time
  function fit() {
    if (!bg) return; const w = root.clientWidth || 1; const h = root.clientHeight || 1; const [vx, vy, vw, vh] = L.vb; const k = Math.min(w / vw, h / vh);
    R.top = vy + vh - h / k; R.left = vx + vw / 2 - w / k / 2; R.right = vx + vw / 2 + w / k / 2; R.k = k;
    const bar = R.top + 60 / k; // the clock and the buttons sit up here: no stars or clouds behind them
    bg.querySelector('.hud').setAttribute('y', n1(bar)); [...R.clouds.children].forEach((p, i) => p.setAttribute('display', L.clouds[i][1] - 16 > bar ? 'inline' : 'none'));
    lastQ = -1; paintSky();
  }
  const phaseAt = (t) => PHASES.find((a) => t < a[0]) || PHASES[PHASES.length - 1];
  const tones = (p) => { for (const [n, v] of Object.entries(p[1])) root.style.setProperty(`--${n}`, C[v]); };
  function paintSky() {
    const q = Math.round(t01 * 480); if (q === lastQ) return; lastQ = q; const t = q / 480;
    const HZ = L.horizon; const span = HZ - R.top; const k = Math.max(0.72, Math.min(2.6, span / 330));
    R.bands.forEach((b, i) => b.setAttribute('transform', `translate(0 ${n1(HZ - track(BANDS[i][1], t) * k)})`));
    R.tops.forEach((b, i) => b.setAttribute('transform', `translate(0 ${n1(R.top + track(TOPS[i][1], t) * k)})`));
    const pad = 90; const x = R.left + pad + (R.right - R.left - pad * 2) * t; const peak = R.top + Math.max(100, span * 0.3); const y = HZ - 10 - Math.sin(Math.PI * (0.06 + t * 0.88)) * (HZ - 10 - peak);
    const big = Math.min(1.7, Math.max(1, k * 0.86));
    R.moon.setAttribute('transform', `translate(${n1(x)} ${n1(y)}) rotate(${n1(-20 + t * 40)}) scale(${Math.round(big * 100) / 100})`);
    R.clouds.setAttribute('transform', `translate(${n1(-70 + t * 140)} 0)`); R.peak.setAttribute('transform', `translate(0 ${HZ}) scale(1 ${Math.round(Math.min(1.7, Math.max(1, k)) * 100) / 100}) translate(0 ${-HZ})`);
    R.stars.forEach((s, i) => s.setAttribute('opacity', t > 0.05 + i * 0.05 && t < 0.93 - i * 0.045 ? 1 : 0));
    const p = phaseAt(t);
    if (p !== phase) { root.classList.add('fade'); phase = p; tones(p); }
  }

  // ---- houses
  const LIT = { busy: 1, ready: 1, waiting: 1, coming: 1, there: 1, twist: 1, up: 1, woken: 1 };
  function paintHouse(id, s, force) {
    const h = R.h[id]; const m = R.m[id]; if (!h?.g || !m) return;
    const act = s.act ?? (s.state === 'waiting' || s.state === 'twist' || s.state === 'ready'); const state = s.state === 'there' && act ? 'twist' : s.state;
    const show = ['waiting', 'coming', 'twist', 'busy', 'ready'].includes(state) ? state : '';
    if (force || h.s !== state) { h.s = state; h.g.dataset.s = state; h.g.dataset.lit = LIT[state] || 0; }
    if (force || m.s !== show) { m.s = show; m.g.dataset.s = show; }
    if (force || m.act !== act) {
      m.act = act; h.g.dataset.act = act ? 1 : 0;
      if (act) { m.g.setAttribute('role', 'button'); m.g.setAttribute('tabindex', '0'); m.g.removeAttribute('aria-hidden'); } else { m.g.removeAttribute('role'); m.g.removeAttribute('tabindex'); m.g.setAttribute('aria-hidden', 'true'); }
    }
    if (force || m.label !== s.label) { m.label = s.label; m.g.setAttribute('aria-label', s.label); }
    if (force || m.p !== s.picked) { m.p = s.picked; m.g.dataset.p = s.picked ? 1 : 0; m.route.classList.toggle('on', !!s.picked); }
    if (show) {
      const left = Math.max(0, Math.min(1, s.left01 ?? 1)); const q = Math.round(left * 120);
      if (force || m.q !== q) { m.q = q; m.ring.setAttribute('stroke-dasharray', `${n1((q / 120) * m.circ)} 999`); m.g.dataset.low = show === 'waiting' && left < 0.3 ? 1 : 0; }
    }
  }

  // ---- walkers
  function size(w) { const s = L.walker; w.el.setAttribute('width', s); w.el.setAttribute('height', s); w.el.setAttribute('x', -s / 2); w.el.setAttribute('y', -s * 0.96); }
  function put(w) {
    const r = R.routes[w.at.id]; if (!r) return;
    let rank = 0; for (const o of walkers.values()) { if (o === w) break; if (o.at && o.at.id === w.at.id && o.at.back === w.at.back) rank++; }
    const d = Math.max(0, Math.min(r.len, w.at.t * r.len - (w.at.back ? -rank : rank) * L.walker * 0.55));
    let i = 1; while (i < r.at.length - 1 && r.at[i] < d) i++;
    const a = r.p[i - 1]; const b = r.p[i]; const k = (d - r.at[i - 1]) / (r.at[i] - r.at[i - 1] || 1);
    const dx = (b[0] - a[0]) * (w.at.back ? -1 : 1); if (Math.abs(dx) > 2) w.face = dx > 0 ? 1 : -1;
    w.g.setAttribute('transform', `translate(${n1(a[0] + (b[0] - a[0]) * k)} ${n1(a[1] + (b[1] - a[1]) * k + 7)}) scale(${w.face} 1)`);
  }

  // ---- input
  const idOf = (e) => e.target.closest?.('[data-m],.h[data-act="1"]');
  const pick = (g) => { const id = g?.dataset.m || g?.dataset.id; if (id && R.m[id]?.act) { onPick(id); return true; } return false; };
  const onClick = (e) => pick(idOf(e));
  const onKey = (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset?.m && pick(e.target)) e.preventDefault(); };
  root.addEventListener('click', onClick); root.addEventListener('keydown', onKey);
  const ro = new ResizeObserver(fit); ro.observe(root);

  const api = {
    setLayout(l) { const n = l === 'tall' ? 'tall' : 'wide'; if (n === layout) return; layout = n; build(); },
    setTime(t) { t01 = Math.max(0, Math.min(1, t)); if (bg) paintSky(); },
    setHouse(id, o) { const s = mem.get(id); if (!s) return; Object.assign(s, { act: undefined, picked: false }, o); paintHouse(id, s); },
    walker(key, el) {
      walkers.get(key)?.remove();
      const g = document.createElementNS(NS, 'g'); g.append(el); const w = { g, el, face: 1, at: null };
      w.remove = () => { g.remove(); if (walkers.get(key) === w) walkers.delete(key); };
      walkers.set(key, w); if (L) { size(w); R.walk.append(g); }
      g.setAttribute('transform', 'translate(-9999 0)');
      return { place(houseId, t, back = false) { w.at = { id: houseId, t: Math.max(0, Math.min(1, t)), back: !!back }; if (L) put(w); }, remove: w.remove };
    },
    anchor(id) {
      const h = R.h[id]; const r = root.getBoundingClientRect(); if (!h) return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      return { x: r.left + (h.win[0] - R.left) * R.k, y: r.top + (h.win[1] - R.top) * R.k };
    },
    knock() {
      const d = R.post; if (!d) return; clearTimeout(knockT); d.classList.remove('knock'); void bg.clientWidth; d.classList.add('knock'); knockT = setTimeout(() => d.classList.remove('knock'), 900);
    },
    destroy() { clearTimeout(knockT); ro.disconnect(); root.removeEventListener('click', onClick); root.removeEventListener('keydown', onKey); walkers.clear(); root.remove(); style.remove(); },
    // for the dev page: how far each door is from the post along the lanes
    get routes() { return Object.fromEntries(Object.entries(R.routes || {}).map(([k, v]) => [k, Math.round(v.len)])); },
  };
  api.setLayout(host.clientWidth && host.clientWidth < host.clientHeight * 1.25 ? 'tall' : 'wide');
  return api;
}
