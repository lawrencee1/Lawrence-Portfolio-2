// Iron Echo: every screen, the fight HUD, settings, and hands-free buttons.
// Screens are built once and toggled. hud(), tracking(), calibration() and handsFree() run every
// frame or close to it, so they compare with the last value first and write to the page only on change.

/* ---------- artwork (all drawn for this game) ---------- */
const INK = '#08202b', CREAM = '#f3e8cd', RED = '#d43a24', AMBER = '#f7a823', GREEN = '#2f9c86', BRASS = '#c99a45', BLUE = '#1d5a8a';

/** Horizontal wave used to cut the word ECHO like a reflection on water. */
const wave = (y, amp, len, x0 = -80, x1 = 480) => {
  let d = `M${x0} ${y}`;
  for (let x = x0, s = 1; x < x1; x += len, s = -s) d += `q${len / 2} ${amp * 2 * s} ${len} 0`;
  return d;
};
const arc = (cx, cy, r, a0, a1) => {
  const p = (a) => `${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
  return `M${p(a0)}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p(a1)}`;
};

const LOGO = `<svg class="logo" viewBox="0 0 404 216" role="img" aria-label="Iron Echo">
<defs><mask id="lg-iron" maskUnits="userSpaceOnUse" x="0" y="0" width="404" height="104"><path fill="#fff" d="M0 0h404v104H0z"/>
<path d="M73 0h5v24h-5zM73 42h5v24h-5zM191.5 0h5v30h-5zM191.5 70h5v34h-5z"/></mask>
<mask id="lg-echo" maskUnits="userSpaceOnUse" x="0" y="112" width="404" height="104"><path fill="#fff" d="M0 112h404v104H0z"/>
<g class="logo-water" fill="none" stroke="#000"><path d="${wave(136, 2, 34)}" stroke-width="3"/><path d="${wave(156, 2.4, 34)}" stroke-width="4.5"/><path d="${wave(174, 2.8, 34)}" stroke-width="6"/><path d="${wave(190, 3, 34)}" stroke-width="7.5"/><path d="${wave(204, 3, 34)}" stroke-width="8.5"/></g></mask></defs>
<g mask="url(#lg-iron)" fill="${CREAM}"><path d="M0 0h30v100H0z"/><path fill-rule="evenodd" d="M42 0h70l18 18v28l-14 14 16 40H99L85 66H73v34H42zM73 24v18h22l6-5v-8l-6-5z"/>
<path fill-rule="evenodd" d="M194 0a50 50 0 1 0 0 100a50 50 0 1 0 0-100zM194 27a23 23 0 1 1 0 46a23 23 0 1 1 0-46z"/><path d="M256 0h34l28 48V0h30v100h-34l-28-48v48h-30z"/></g>
<circle cx="194" cy="50" r="14" fill="${AMBER}"/>
<g mask="url(#lg-echo)" fill="${CREAM}"><path d="M0 114h62v25H31v13h25v24H31v13h31v25H0z"/><path d="M158.8 192.3A50 50 0 1 1 158.8 135.7L139 149.5A23 23 0 1 0 139 178.5z" transform="translate(4)"/>
<path d="M174 114h27v37h12v-37h27v100h-27v-38h-12v38h-27z"/><path fill-rule="evenodd" d="M300 114a50 50 0 1 0 0 100a50 50 0 1 0 0-100zM300 130a34 34 0 1 1 0 68a34 34 0 1 1 0-68zM300 139a25 25 0 1 0 0 50a25 25 0 1 0 0-50zM300 152a12 12 0 1 1 0 24a12 12 0 1 1 0-24z"/></g>
<g class="logo-rings" fill="none" stroke="${AMBER}" stroke-linecap="butt"><path d="${arc(300, 164, 63, -0.72, 0.72)}" stroke-width="7"/><path d="${arc(300, 164, 79, -0.62, 0.62)}" stroke-width="5"/><path d="${arc(300, 164, 94, -0.54, 0.54)}" stroke-width="3"/></g></svg>`;

/** International signal flags, one per letter. */
const FLAG = {
  I: `<path fill="#f2c230" d="M0 0h30v30H0z"/><circle cx="15" cy="15" r="7.5" fill="#0b1c24"/>`,
  R: `<path fill="${RED}" d="M0 0h30v30H0z"/><path fill="#f2c230" d="M12 0h6v12h12v6H18v12h-6V18H0v-6h12z"/>`,
  O: `<path fill="#f2c230" d="M0 0h30v30H0z"/><path fill="${RED}" d="M0 0h30v30z"/>`,
  N: `<path fill="${CREAM}" d="M0 0h30v30H0z"/><path fill="${BLUE}" d="${[...Array(16).keys()].filter((i) => (i + (i >> 2)) % 2 === 0).map((i) => `M${(i % 4) * 7.5} ${(i >> 2) * 7.5}h7.5v7.5h-7.5z`).join('')}"/>`,
  E: `<path fill="${BLUE}" d="M0 0h30v15H0z"/><path fill="${RED}" d="M0 15h30v15H0z"/>`,
  C: `<path fill="${BLUE}" d="M0 0h30v30H0z"/><path fill="${CREAM}" d="M0 6h30v18H0z"/><path fill="${RED}" d="M0 12h30v6H0z"/>`,
  H: `<path fill="${CREAM}" d="M0 0h15v30H0z"/><path fill="${RED}" d="M15 0h15v30H15z"/>`,
};
const bunting = (word) => `<svg class="bunting" viewBox="0 0 ${word.length * 40} 46" aria-hidden="true"><path d="M0 4Q${word.length * 20} 16 ${word.length * 40} 4" fill="none" stroke="#c9b98f" stroke-width="1.5"/>${[...word].map((c, i) => {
  if (!FLAG[c]) return '';
  const x = i * 40 + 20, n = word.length * 40, k = x / n, y = 4 + 24 * k * (1 - k);
  return `<g transform="translate(${x - 15} ${y.toFixed(1)}) rotate(${((0.5 - k) * 5).toFixed(1)})"><g class="flag" style="--i:${i}">${FLAG[c]}</g></g>`;
}).join('')}</svg>`;

/** Flat enamel-sign portraits of the four machines, 200 x 200. */
const line = `stroke="${INK}" stroke-width="5" stroke-linejoin="round"`;
const bolts = (pts, r = 4) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/>`).join('');
const PORTRAIT = {
  halyard: `<g ${line}><path fill="${GREEN}" d="M4 204q4-46 48-54h96q44 8 48 54z"/><path fill="${CREAM}" stroke="none" d="M30 162l14-7 10 47H40zM156 155l14 7-10 40h-14z"/>
<path fill="#39444a" d="M70 142h60v14H70z"/><path fill="${BRASS}" d="M44 126h112v18H44z"/><path fill="${INK}" d="M56 62h88v64H56z"/><path fill="${AMBER}" stroke="none" d="M63 66h74v56H63z"/>
<path fill="${BRASS}" d="M42 46h116v17H42zM58 30h84v16H58zM76 16h48v14H76z"/><path fill="${RED}" d="M32 78h24v28H32z"/><path fill="#35b06a" d="M144 78h24v28h-24z"/></g>
<g fill="none" stroke="#b86a08" stroke-width="4"><path d="M63 77h74M63 88h74M63 100h74M63 111h74"/></g><path d="M72 72v44" stroke="#fff3cf" stroke-width="6" stroke-linecap="round"/><path d="M68 38h10M88 38h10M108 38h10M126 38h6" stroke="${INK}" stroke-width="5"/>${bolts([[56, 135], [78, 135], [100, 135], [122, 135], [144, 135]], 3.5)}`,
  bollard: `<g ${line}><path fill="#2a3237" d="M2 204q2-52 56-58h84q54 6 56 58z"/><path fill="#f2bd22" d="M60 88h80l6 62H54z"/><path fill="${INK}" stroke="none" d="M62 100l38 20 38-20 1 15-39 21-40-21zM58 128l42 22 42-22 2 17-20 8H76l-20-8z"/>
<path fill="#39444a" d="M20 74q0-46 80-46t80 46q0 20-24 20H44q-24 0-24-20z"/><path fill="#5a676d" stroke="none" d="M34 66q4-26 52-30-30 10-38 32z"/></g>
<path fill="${AMBER}" stroke="${INK}" stroke-width="4" d="M62 70h30v11H62zM108 70h30v11h-30z"/>${bolts([[24, 184], [46, 168], [154, 168], [176, 184]], 5)}`,
  tern: `<g ${line}><path fill="${CREAM}" d="M34 204l22-46h88l22 46z"/><path fill="${CREAM}" d="M64 160L22 104l12-10 48 54zM136 160l42-56-12-10-48 54z"/>
<path fill="${RED}" d="M4 74l44-10 6 40-44 10z"/><path fill="${RED}" d="M196 74l-44-10-6 40 44 10z"/><path fill="${CREAM}" d="M100 8l30 46-6 70-24 24-24-24-6-70z"/>
<path fill="${INK}" d="M100 8l30 46-2 22-28-14-28 14-2-22z"/><path fill="${RED}" d="M100 96l16 22-16 30-16-30z"/></g>
<path fill="#f2c230" d="M8 76l39-9 5 34zM192 76l-39-9-5 34z"/><path fill="${CREAM}" d="M80 56h40v7H80z"/><path fill="${RED}" d="M94 56h12v7H94zM60 170h80l5 11H55z"/>`,
  dredge: `<g ${line}><path fill="#8f3319" d="M18 204q0-52 38-62h88q38 10 38 62z"/><path fill="#b5482a" d="M2 150l12-52 52 12 2 40-13-9-9 14-11-12-10 12-9-13zM198 150l-12-52-52 12-2 40 13-9 9 14 11-12 10 12 9-13z"/>
<path fill="#8f3319" d="M46 44l22-24h64l22 24v78l-22 24H68l-22-24z"/><circle cx="100" cy="84" r="46" fill="${BRASS}"/><circle cx="100" cy="84" r="36" fill="${CREAM}"/></g>
<path d="${arc(100, 84, 28, -0.7, 0.75)}" stroke="${RED}" stroke-width="9" fill="none"/><path d="${arc(100, 84, 28, 2.4, 5.4)}" stroke="${INK}" stroke-width="4" stroke-dasharray="3 7.5" fill="none"/>
<path d="M96 90l26-24-18 30z" fill="${INK}"/><circle cx="100" cy="86" r="7" fill="${INK}"/>${bolts([[60, 40], [140, 40], [60, 128], [140, 128]], 5)}
<g fill="none" stroke="${INK}" stroke-width="5"><rect x="70" y="156" width="20" height="13" rx="6.5"/><rect x="86" y="164" width="20" height="13" rx="6.5"/><rect x="102" y="164" width="20" height="13" rx="6.5"/><rect x="118" y="156" width="20" height="13" rx="6.5"/></g>`,
};
const portrait = (id) => `<svg class="portrait" viewBox="0 0 200 204" aria-hidden="true">${PORTRAIT[id] || PORTRAIT.halyard}</svg>`;

/* ---------- small helpers ---------- */
const clamp01 = (v) => (v > 0 ? (v < 1 ? v : 1) : 0);
const pct = (v) => clamp01((v ?? 0) / 100);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const load = (key, base) => { try { return { ...base, ...JSON.parse(localStorage.getItem(key) || '{}') }; } catch { return { ...base }; } };
const save = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private window: keep going without saving */ } };
const SETTINGS_KEY = 'iron-echo-settings', PROGRESS_KEY = 'iron-echo-progress';
/** The fight view for a player who has not chosen one: 'behind' the robot, or 'first' for first person. */
const DEFAULT_VIEW = 'first';
const DEFAULTS = { quality: 'auto', smoothing: 0.35, volume: 0.8, muted: false, music: true, model: 'auto', camera: '', assist: 1, view: DEFAULT_VIEW };
const VIEWS = { behind: 'Behind', first: 'First person' };
const STATS = [['power', 'Power'], ['speed', 'Speed'], ['armour', 'Armour'], ['reach', 'Reach'], ['temper', 'Temper']];
const DWELL_MS = 1100, ARM_MS = 900;
const PUNCH = { jab: 'Jab', cross: 'Cross', hook: 'Hook', uppercut: 'Uppercut', body: 'Body shot' };
const TIPS = [
  'Bring your fists back to your chin after every punch.',
  'Step to the side when the red arrows show. The punch goes past you.',
  'Turn your hips into a hook. The robot turns with you and hits harder.',
  'Duck by bending your knees. Keep your eyes on the screen.',
  'When your steam is low, hold your guard and let it build up again.',
];

/** Round brass pressure gauge. The needle turns with --v (0..1), set on the svg. */
const dial = (label, ref) => `<svg class="dial" data-r="${ref}" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="49" fill="#2b1c08"/><circle cx="50" cy="50" r="47.5" fill="url(#brass)"/>
<circle cx="50" cy="50" r="39" fill="#2b1c08"/><circle class="dial-face" cx="50" cy="50" r="37.5" fill="${CREAM}"/>
<path d="${arc(50, 50, 31, 2.356, 3.53)}" stroke="${RED}" stroke-width="8" fill="none"/><path d="${arc(50, 50, 31, 3.58, 7.069)}" stroke="${GREEN}" stroke-width="8" fill="none"/>
<path d="${arc(50, 50, 25, 2.356, 7.069)}" stroke="${INK}" stroke-width="4" stroke-dasharray="1.6 10.1" fill="none"/>
<text x="50" y="79" text-anchor="middle">${label}</text><g class="needle"><path d="M46.5 56L49 19h2l2.500 37z" fill="${INK}"/></g><circle cx="50" cy="50" r="6.500" fill="url(#brass)" stroke="${INK}" stroke-width="2"/></svg>`;

/** Small half-round gauge for the ladder boards. v is 0..1. */
const mini = (label, v) => `<span class="mini"><svg viewBox="0 0 60 36" aria-hidden="true"><path d="M7 32a23 23 0 0 1 46 0" fill="none" stroke="currentColor" stroke-opacity=".22" stroke-width="8"/>
<path d="M7 32a23 23 0 0 1 46 0" fill="none" stroke="var(--key)" stroke-width="8" pathLength="100" stroke-dasharray="${(v * 100).toFixed(0)} 200"/>
<path d="M28 32L30 8l2 24z" fill="currentColor" transform="rotate(${(v * 180 - 90).toFixed(0)} 30 32)"/><circle cx="30" cy="32" r="4" fill="currentColor"/></svg><span>${label}</span><span class="sr"> ${Math.round(v * 10)} of 10. </span></span>`;

const sideFight = (who, ref) => `<div class="side side--${who}">${dial('STEAM', `${ref}Steam`)}<div class="side-main"><p class="side-top"><b class="side-name" data-r="${ref}Name"></b>${who === 'f' ? '<b class="open-tag" data-r="fOpen">Open</b>' : ''}</p>
<div class="tube" data-r="${ref}Tube"><i class="tube-ghost" data-r="${ref}Ghost"></i><i class="tube-fill" data-r="${ref}Fill"></i><i class="tube-glass"></i><b class="tube-num" data-r="${ref}Num"></b></div></div></div>`;

const btn = (act, label, cls = '', hand = true) => `<button type="button" class="btn ${cls}" data-act="${act}"${hand ? ' data-hand' : ''}><span>${label}</span></button>`;

/** A person drawn with round strokes, in the size a laptop camera sees from 2 metres. */
const BODY = '<circle cx="200" cy="80" r="9"/><path d="M200 92v30M178 134q22-9 44 0l-4 78h-36zM184 214l-3 110M216 214l3 110"/>';
const POSES = {
  wide: `${BODY}<path d="M176 134l-58-1-56-1M224 134l58-1 56-1"/>`,
  guard: `${BODY}<path d="M174 136l-15 52 26-78M226 136l15 52-26-78"/>`,
};
const silhouette = (id) => `<svg class="target target--${id}" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>
<g id="man-${id}" stroke-linecap="round" stroke-linejoin="round">${POSES[id]}</g>
<mask id="hole-${id}"><path fill="#fff" d="M0 0h400v300H0z"/><use href="#man-${id}" fill="#000" stroke="#000" stroke-width="31"/></mask>
<mask id="edge-${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="300"><use href="#man-${id}" fill="#fff" stroke="#fff" stroke-width="37"/><use href="#man-${id}" fill="#000" stroke="#000" stroke-width="31"/></mask></defs>
<path fill="#06161f" fill-opacity=".42" d="M0 0h400v300H0z" mask="url(#hole-${id})"/><path class="target-edge" d="M0 0h400v300H0z" mask="url(#edge-${id})"/></svg>`;

/** Side view of where to stand, with a chart-style scale bar. */
const STAND = `<svg class="stand" viewBox="0 0 560 246" role="img" aria-label="Stand 2 metres back from the laptop, facing it, with a lamp in front of you and clear floor around you">
<path d="M92 118L372 34v166z" fill="${AMBER}" fill-opacity=".13"/><path d="M92 118L372 34M92 118l280 82" stroke="${AMBER}" stroke-opacity=".6" stroke-width="2" stroke-dasharray="7 7" fill="none"/>
<ellipse cx="386" cy="206" rx="132" ry="15" fill="${GREEN}" fill-opacity=".25" stroke="#63c4ad" stroke-width="2" stroke-dasharray="9 6"/><path d="M8 206h544" stroke="${CREAM}" stroke-width="3"/>
<g stroke="${CREAM}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" fill="none"><path d="M18 144h92M28 144v60M100 144v60"/><path d="M50 140h42l10-36" stroke-width="5"/>
<path d="M22 142V52h22" stroke="${AMBER}"/></g><path d="M36 40l30 12-20 22z" fill="${AMBER}"/><path d="M72 66l18 8M68 50l20-2M62 80l12 14" stroke="${AMBER}" stroke-width="3" stroke-linecap="round"/>
<g stroke="${CREAM}" stroke-linecap="round" stroke-linejoin="round" fill="${CREAM}"><circle cx="384" cy="52" r="15" stroke="none"/><path d="M386 78v50" stroke-width="27"/><path d="M382 134l-10 32 4 34M392 134l12 32 2 34" stroke-width="13" fill="none"/><path d="M380 82l-20 24 2-30M394 82l-10 34-10-34" stroke="${INK}" stroke-width="16" fill="none"/><path d="M380 82l-20 24 2-30M394 82l-10 34-10-34" stroke-width="10" fill="none"/></g>
<g transform="translate(92 224)"><path fill="${CREAM}" d="M0 0h290v10H0z"/><path fill="${INK}" d="M37.500 2h35v6h-35zM109 2h35v6h-35zM182 2h35v6h-35zM254 2h34v6h-34z"/></g><text x="394" y="237">2 metres</text></svg>`;

const TELEGRAPH = (() => {
  const words = ['STAND BY', 'SLOW', 'HALF', 'FULL'], cx = 160, cy = 160;
  const sector = (i) => { const a = Math.PI + i * Math.PI / 4, b = a + Math.PI / 4 - 0.012, p = (r, t) => `${(cx + r * Math.cos(t)).toFixed(1)} ${(cy + r * Math.sin(t)).toFixed(1)}`; return `M${p(128, a)}A128 128 0 0 1 ${p(128, b)}L${p(52, b)}A52 52 0 0 0 ${p(52, a)}z`; };
  return `<svg class="order" viewBox="0 0 320 200" aria-hidden="true"><path d="M10 160a150 150 0 0 1 300 0v14a14 14 0 0 1-14 14H24a14 14 0 0 1-14-14z" fill="url(#brass)" stroke="#2b1c08" stroke-width="3"/><path d="M26 160a134 134 0 0 1 268 0v8H26z" fill="${INK}"/>
${words.map((w, i) => `<path class="order-part" data-i="${i}" d="${sector(i)}"/><path id="op${i}" fill="none" d="${arc(cx, cy, 101, Math.PI + i * Math.PI / 4, Math.PI + (i + 1) * Math.PI / 4)}"/><text class="order-word" data-i="${i}"><textPath href="#op${i}" startOffset="50%" text-anchor="middle">${w}</textPath></text>`).join('')}
<g class="order-hand"><path d="M151 160l5-70h8l5 70z" fill="url(#brass)" stroke="#2b1c08" stroke-width="2"/><path d="M160 70l13 24h-26z" fill="${RED}" stroke="#2b1c08" stroke-width="3" stroke-linejoin="round"/></g><circle cx="160" cy="160" r="24" fill="url(#brass)" stroke="#2b1c08" stroke-width="3"/><circle cx="160" cy="160" r="8" fill="${INK}"/></svg>`;
})();

const CHEVRONS = '<svg viewBox="0 0 90 60" aria-hidden="true"><path d="M4 4h16l20 26-20 26H4l20-26zM32 4h16l20 26-20 26H32l20-26zM60 4h10l18 26-18 26H60l18-26z" fill="currentColor"/></svg>';
/** What the player's defence is doing: a glove for each hand, a word between them, and lit edges of the picture while both are up. Only with the camera. */
const GLOVE = '<svg viewBox="0 0 64 72" aria-hidden="true"><path d="M20 50h30v13a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4z"/><path d="M19 46c-3-4-5-9-5-16C14 14 23 5 36 5s22 9 22 21c0 9-3 15-7 20z"/><path class="thumb" d="M16 25C8 24 5 29 6 35c1 7 6 11 13 12l9-1c4-1 5-6 2-9-4-4-7-10-14-12z"/></svg>';
const GUARD = `<i class="edge edge--l" aria-hidden="true"></i><i class="edge edge--r" aria-hidden="true"></i><div class="guard" data-r="guard" data-state="down" aria-hidden="true"><span class="glove glove--l">${GLOVE}</span><b data-r="guardWord">Hands up</b><span class="glove glove--r">${GLOVE}</span></div>`;
/** Where the opponent is open right now, and the punch that belongs there. */
const STRIKE = `<div class="strike" data-r="strike" aria-hidden="true"><i class="strike-l">${CHEVRONS}</i><b data-r="strikeWord"></b><i class="strike-r">${CHEVRONS}</i><span class="strike-time" data-r="strikeTime"></span></div>`;
const LOOK = { hurt: 'Hurt', tired: 'Tired', open: 'Open', slowed: 'Slow' };
const DODGE_WORD = { left: 'Slipped left', right: 'Slipped right', down: 'Ducked', back: 'Leaned back' };
const PUMP = `<svg class="pump" viewBox="0 0 80 90" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"><circle cx="40" cy="34" r="5" /><path d="M40 58v28" stroke-width="20"/><g class="pump-arms"><path d="M28 56L16 38l4-24M52 56l12-18-4-24"/></g></g></svg>`;
const HANDS = '<p class="hands">Raise one hand to move the pointer. Hold it on a button to press it.</p>';
/** Sound and full screen. Icons only, so they carry their names for screen readers and as tooltips. */
const TOOLS = `<span class="tools"><button type="button" class="tool" data-act="mute" aria-label="Sound" title="Sound (M)"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M5 18h9l12-10v32L14 30H5z" fill="currentColor"/><path class="snd-on" d="M33 17q6 7 0 14M39 11q11 13 0 26"/><path class="snd-off" d="M33 18l11 12M44 18L33 30"/></svg></button>
<button type="button" class="tool" data-act="full" aria-label="Full screen" title="Full screen (F)"><svg viewBox="0 0 48 48" aria-hidden="true"><path class="full-off" d="M8 18V8h11M29 8h11v10M40 30v10H29M19 40H8V30"/><path class="full-on" d="M19 7v11H8M40 18H29V7M29 41V30h11M8 30h11v11"/></svg></button></span>`;
const TRIES = [
  ['Fists up to block', '<circle cx="40" cy="20" r="6"/><path d="M40 38v24" stroke-width="16"/><path d="M29 40l-9 10 5-22M51 40l9 10-5-22"/>'],
  ['Turn to slip a punch', '<circle cx="46" cy="22" r="6"/><path d="M44 38l-4 24" stroke-width="16"/><path d="M16 24q-8 14 4 26M12 44l8 7 5-9" stroke-width="6"/>'],
  ['Duck down', '<circle cx="40" cy="38" r="6"/><path d="M40 54v8" stroke-width="16"/><path d="M30 54l-8 6 10-8M50 54l8 6-10-8"/><path d="M40 6v16M32 15l8 8 8-8" stroke-width="6"/>'],
  ['Punch straight out', '<circle cx="24" cy="20" r="6"/><path d="M26 36v24" stroke-width="16"/><path d="M34 36h34M18 38l-6 12 12 2"/>'],
  ['Dip, then uppercut', '<circle cx="28" cy="22" r="6"/><path d="M28 40v22" stroke-width="16"/><path d="M38 42l12 10 6-18"/><path d="M70 40V12M62 20l8-9 8 9" stroke-width="6"/>'],
];
const TIDE = `<svg class="tide-staff" viewBox="0 0 40 200" preserveAspectRatio="none" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<path d="M0 ${i * 20}h${i % 2 ? 24 : 40}v10H0z"/>`).join('')}</svg>`;

/* ---------- screens ---------- */
const T = {
  title: `<div class="title-in">${LOGO}<p class="lead">Your webcam sees you move.<br>Your robot moves with you.</p>
<div class="stack">${btn('camera', 'Play with webcam', 'btn--main btn--xl', false)}${btn('keyboard', 'Play with keyboard and mouse', '', false)}</div>
<p class="fine">The picture stays on this device. Nothing is recorded or sent.</p></div>
<div class="tag plate"><p>You need a webcam, 2 metres of clear floor and light in front of you.</p></div>${bunting('IRON ECHO')}<div class="corner">${TOOLS}${btn('settings', 'Settings', 'btn--small', false)}</div>
<p class="prep" data-r="prep" role="status"><span>Lighting the ring</span><i></i></p>`,

  loading: `<div class="mid">${TELEGRAPH}<p class="big-line" data-r="loadText" role="status">Getting ready</p><p class="sub-line" data-r="loadMore"></p>
<div class="bar" data-r="loadBar" hidden><i></i></div><button type="button" class="link" data-act="keyboard">Use keyboard and mouse instead</button></div>`,

  camera: `<div class="cam-grid"><div class="cam-how"><h2>Stand back from the screen</h2>${STAND}
<ol class="steps"><li><b>2 metres back.</b> Your head and hips should both show.</li><li><b>Light in front of you.</b> A window behind you hides your arms.</li><li><b>Clear the floor.</b> You will punch and step, so move furniture, pets and people.</li></ol></div>
<div class="cam-see"><div class="slot slot--cam" data-slot="camera"></div><p class="see" data-r="see" role="status">Waiting for the camera picture</p>
<div class="row">${btn('recalibrate', 'I am in place', 'btn--main btn--xl')}${btn('skip', 'Skip setup')}</div>${HANDS}</div></div>`,

  calibrate: `<div class="cal-grid"><div class="slot slot--cal" data-slot="calibrate">${silhouette('wide')}${silhouette('guard')}</div>
<div class="cal-side"><p class="cal-step" data-r="calStep">Step 1 of 2</p><h2 data-r="calHead">Arms straight out</h2><p class="cal-hint" data-r="calHint" role="status">Match the outline and hold still.</p>
<div class="ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50" class="ring-bed"/><circle cx="60" cy="60" r="50" class="ring-fill" data-r="calRing" pathLength="100"/></svg><b data-r="calPct">0</b></div>
<p class="cal-more" data-r="calMore"></p><button type="button" class="link" data-act="skip">Skip this step</button></div></div>`,

  move: `<div class="mirror-note plate"><b>Move</b><span>It moves with you.</span></div><ul class="tries" data-r="tries">${TRIES.map(([t, art]) => `<li><svg viewBox="0 0 80 72" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">${art}</g></svg><span>${t}</span><b aria-hidden="true"></b></li>`).join('')}</ul>
<div class="slot slot--pip slot--big" data-slot="move"></div><p class="hint" data-r="moveHint"></p><div class="fight-btns">${HANDS}${btn('ready', 'To the league', 'btn--main finish')}</div>`,

  ladder: `<header class="lad-head"><div><h2>Breakwater League</h2><p class="sub-line" data-r="ladSub"></p></div><div class="slot slot--head" data-slot="ladder"></div><div class="row">${btn('recalibrate', 'Set up camera again', 'btn--small', false)}${btn('camera', 'Play with webcam', 'btn--small no-cam', false)}${btn('settings', 'Settings', 'btn--small', false)}${TOOLS}</div></header>
<div class="boards" data-r="boards"></div><div class="modes"><button type="button" class="mode" data-act="practice" data-hand><b>Practice</b><span data-r="pracText"></span></button><button type="button" class="mode" data-act="mirror" data-hand><b>Mirror</b><span>No opponent. Move and watch your robot copy you.</span></button>
<button type="button" class="mode mode--view" data-act="view" data-hand aria-label="View in a fight: behind or first person"><b>View</b><span class="pick"><i>Behind</i><i>First person</i></span></button></div>`,

  versus: `<div class="vs vs--p"><span class="vs-art" data-r="vsPArt"></span><b data-r="vsPName"></b><span data-r="vsPTitle"></span></div><div class="vs vs--f"><span class="vs-art" data-r="vsFArt"></span><b data-r="vsFName"></b><span data-r="vsFTitle"></span></div>
<div class="vs-hub"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="49" fill="#2b1c08"/><circle cx="50" cy="50" r="46" fill="url(#brass)"/><circle cx="50" cy="50" r="35" fill="${INK}"/></svg><b>vs</b></div><div class="vs-line"><p data-r="vsLine"></p><p class="vs-tip" data-r="vsTip"></p></div>`,

  fight: `<i class="daze" data-r="daze" aria-hidden="true"></i>${GUARD}${STRIKE}<div class="hud" data-r="hud">${sideFight('p', 'p')}<div class="clock plate" data-r="clockBox"><span class="clock-round" data-r="round"></span><b class="clock-time" data-r="clock"></b></div>${sideFight('f', 'f')}</div>
<div class="mirror-note plate" data-r="mirrorNote" hidden><b>Mirror</b><span>Move. Your robot moves with you.</span></div>
<div class="lane lane--l"><div class="combo" data-r="combo"><b data-r="comboN"></b><span>in a row</span></div><p class="say" data-r="sayL"></p></div><div class="lane lane--r"><p class="say" data-r="sayR"></p></div>
<div class="tele tele--l" data-r="teleL"><div class="tele-in">${CHEVRONS}<b></b><small></small><i class="fuse"><i></i></i></div></div><div class="tele tele--r" data-r="teleR"><div class="tele-in">${CHEVRONS}<b></b><small></small><i class="fuse"><i></i></i></div></div>
<div class="banner" data-r="banner"><span data-r="bannerText"></span></div>
<div class="down" data-r="down" hidden><b class="down-n" data-r="count"></b><div class="tide" data-r="tide"><i class="tide-water" data-r="water"></i>${TIDE}</div><div class="down-msg"><span data-r="pump">${PUMP}</span><p><b data-r="downHead"></b><span data-r="downText"></span></p></div></div>
<div class="over" data-r="over" hidden><b data-r="overHead"></b><span data-r="overText"></span></div>
<p class="hint" data-r="hint"></p><div class="slot slot--pip" data-slot="fight"></div><dl class="keys" data-r="keys" hidden></dl>
<div class="fight-btns">${btn('quit', 'Finish', 'btn--main finish')}<button type="button" class="btn btn--small btn--view" data-act="view" title="Behind or first person (V)"><span>View: <b data-r="viewWord"></b></span></button>${TOOLS}${btn('pause', 'Pause', 'btn--small', false)}</div>`,

  rest: `<div class="panel rest"><div><h2 data-r="restHead">Rest</h2><p class="tip" data-r="restTip"></p><div class="row">${btn('next', 'Next round', 'btn--main btn--xl')}</div></div>
<div class="rest-side"><div class="rest-clock" data-r="restClockBox"><b data-r="restClock"></b><span>seconds</span></div><table class="table" data-r="restTable"></table></div></div><div class="foot"><div class="slot slot--pip" data-slot="rest"></div>${HANDS}</div>`,

  result: `<div class="res"><div class="res-head"><span class="res-art" data-r="resArt"></span><div><h2 data-r="resHead"></h2><p class="lead" data-r="resText"></p></div></div>
<div class="sheet plate"><table class="table" data-r="resTable"></table></div><div class="row res-btns" data-r="resBtns"></div>${HANDS}</div><div class="slot slot--pip cam-only" data-slot="result"></div>`,

  pause: `<div class="panel pause"><h2 class="sign plate">Paused</h2><p class="pause-line" data-r="pauseLine" role="status" hidden></p><div class="stack">${btn('resume', 'Carry on', 'btn--main btn--xl')}${btn('recalibrate', 'Set up camera again', 'cam-only')}${btn('settings', 'Settings', '', false)}${btn('quit', 'Leave')}${TOOLS}</div><dl class="keys keys--list" data-r="pauseKeys" hidden></dl><div class="pause-see cam-only"><div class="slot" data-slot="pause"></div>${HANDS}</div></div>`,

  error: `<div class="panel error"><h2 class="sign plate" data-r="errHead"></h2><p class="lead" data-r="errText"></p><ol class="steps" data-r="errSteps"></ol><div class="row">${btn('camera', 'Try the camera again', 'btn--main btn--xl', false)}${btn('keyboard', 'Play with keyboard and mouse', '', false)}</div><p class="fine">The picture stays on this device. Nothing is recorded or sent.</p></div>`,
};
const seg = (key, label, opts) => `<fieldset class="set"><legend>${label}</legend><div class="seg">${opts.map(([v, t]) => `<label><input type="radio" name="set-${key}" data-set="${key}" value="${v}"><span>${t}</span></label>`).join('')}</div></fieldset>`;
const range = (key, label, a, b) => `<label class="set"><span class="set-name">${label}</span><span class="slide"><small>${a}</small><input type="range" min="0" max="1" step="0.05" data-set="${key}"><small>${b}</small></span></label>`;
const SETTINGS = `<form method="dialog"><header><h2>Settings</h2><button class="btn btn--small" value="close"><span>Close</span></button></header>
<div class="set-grid">${seg('quality', 'Picture quality', [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']])}
${seg('view', 'View in a fight', [['behind', 'Behind'], ['first', 'First person']])}
${range('smoothing', 'Robot movement', 'Fastest', 'Smoothest')}
${seg('assist', 'Hit assist', [['0', 'Off'], ['0.5', 'Light'], ['1', 'Full']])}
${range('volume', 'Volume', 'Off', 'Loud')}
${seg('music', 'Music', [['true', 'On'], ['false', 'Off']])}
${seg('model', 'Body tracking', [['auto', 'Auto'], ['full', 'Accurate'], ['lite', 'Fast']])}
<label class="set"><span class="set-name">Camera</span><select data-set="camera"><option value="">Default camera</option></select></label></div>
<footer><button type="button" class="btn cam-only" data-act="recalibrate"><span>Set up camera again</span></button><button type="button" class="link" data-act="reset">Clear ladder progress</button></footer></form>`;

const DEFS = `<svg class="defs" aria-hidden="true"><defs><linearGradient id="brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0d592"/><stop offset=".3" stop-color="#c99a45"/><stop offset=".55" stop-color="#8a6124"/><stop offset=".78" stop-color="#d9b15c"/><stop offset="1" stop-color="#7a531c"/></linearGradient></defs></svg>`;

const EASE = 'cubic-bezier(.2,.8,.3,1)';
const BIG_IN = [{ easing: EASE, transform: 'translate(-50%,-50%) scale(1.25)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.12 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.82 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 0 }];
const SAY_IN = [{ easing: EASE, transform: 'scale(1.35)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: 0.12 }, { transform: 'scale(1)', opacity: 1, offset: 0.75 }, { transform: 'scale(1)', opacity: 0 }];
const FADE = [{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }];
const THUD = [{ transform: 'translateX(-50%) scale(1.1)' }, { transform: 'translateX(-50%)' }], FLASH = [{ opacity: 1, width: '9rem' }, { opacity: .55, width: '2.2rem' }];
const TELE_IN = [{ easing: EASE, opacity: 0, transform: 'translateX(var(--from))' }, { opacity: 1, transform: 'none', offset: 0.12 }, { opacity: 1, transform: 'none', offset: 0.92 }, { opacity: 0, transform: 'none' }];
const FUSE = [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }];
const CAL = {
  wide: ['Step 1 of 2', 'Arms straight out', 'Reach out to both sides, level with your shoulders.'],
  guard: ['Step 2 of 2', 'Fists up', 'Fists by your chin, elbows in, like a boxer.'],
  done: ['Ready', 'All set', 'Your robot has your measurements.'],
};
const ERRORS = {
  blocked: 'The camera is blocked', dismissed: 'The camera was not allowed', system: 'The camera is blocked', nocamera: 'No camera found', busy: 'The camera is busy',
  unplugged: 'The camera was disconnected', silent: 'No picture from the camera', insecure: 'This page is not secure', unsupported: 'This browser cannot track you',
  files: 'The tracker did not load', crashed: 'Tracking stopped', unknown: 'The camera did not start',
};
// The strip in the fight is short. The pause screen shows `ui.controls`, which can be replaced with CONTROLS from virtual.js.
const KEYS = [['Click', 'Left punch'], ['Right click', 'Right punch'], ['Hold click', 'Hook'], ['Shift click', 'Uppercut'], ['Mouse', 'Lean and duck'], ['Space', 'Block'], ['W A S D', 'Step'], ['V', 'View'], ['Esc', 'Pause']];
const TOUCH = [['Tap left side', 'Left punch'], ['Tap right side', 'Right punch'], ['Hold', 'Hook'], ['Slide down', 'Duck']];
const CONTROLS = [['Click', 'Left and right punch'], ['Hold click', 'Hook, when you let go'], ['Shift click', 'Uppercut'], ['J K', 'Left and right punch'], ['N M', 'Left and right hook'], ['U I', 'Left and right uppercut'], ['Mouse', 'Lean, duck, lean back'], ['Space', 'Block'], ['W A S D', 'Step'], ['R', 'Get back up'], ['V', 'View: behind or first person'], ['F', 'Full screen']];

export class UI {
  #el = {}; #screens = {}; #h; #screen = ''; #cam = false; #foe = { id: '', name: 'Opponent' }; #you = 'Halyard';
  #mode = 'league'; #roster = []; #hud = {}; #track = {}; #calib = {}; #timers = {}; #reduced; #touch; #live = { t: 0, text: '' };
  #keyboard = false; #state = null; #keysSeen = false;
  #hand = { on: false, target: null, dwell: 0, last: 0, armAt: 0, boxes: [], boxesAt: 0, spent: null }; #restState = null;

  /** root: the element that holds the interface. handlers: see CONTRACT.md. All are optional. */
  constructor(root, handlers = {}) {
    this.root = root; this.#h = handlers;
    this.settings = load(SETTINGS_KEY, DEFAULTS);
    this.progress = load(PROGRESS_KEY, { beaten: [] });
    this.controls = CONTROLS;
    this.#reduced = matchMedia('(prefers-reduced-motion: reduce)'); this.#touch = matchMedia('(pointer: coarse)');
    root.innerHTML = DEFS + Object.entries(T).map(([n, html]) => `<section class="scr scr--${n}" data-screen="${n}" tabindex="-1" hidden>${html}</section>`).join('')
      + `<dialog class="settings" aria-label="Settings">${SETTINGS}</dialog><div class="cursor" aria-hidden="true"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" class="cur-bed"/><circle cx="50" cy="50" r="42" class="cur-fill" pathLength="100"/><circle cx="50" cy="50" r="9" class="cur-dot"/></svg></div><p class="sr" aria-live="polite" data-r="live"></p>`;
    for (const e of root.querySelectorAll('[data-r]')) this.#el[e.dataset.r] = e;
    for (const e of root.querySelectorAll('.scr')) this.#screens[e.dataset.screen] = e;
    this.#dialog = root.querySelector('dialog'); this.#cursor = root.querySelector('.cursor'); this.#ring = root.querySelector('.cur-fill');

    this.pip = Object.assign(document.createElement('canvas'), { width: 640, height: 480 });
    this.pip.setAttribute('role', 'img'); this.pip.setAttribute('aria-label', 'You, as the webcam sees you');
    this.#pipBox = document.createElement('div'); this.#pipBox.className = 'pip';
    this.#pipBox.innerHTML = '<p class="pip-wait">Waiting for the picture</p><p class="pip-info"><i class="lamp"></i><b></b><span></span></p>';
    this.#pipBox.prepend(this.pip);
    [this.#pipWord, this.#pipMs] = this.#pipBox.querySelectorAll('.pip-info b, .pip-info span');

    root.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) { this.#h.onPress?.(b.dataset.act); this.#act(b.dataset.act, b.dataset.foe); } });
    root.addEventListener('input', (e) => { if (e.target.dataset.set) this.#set(e.target); });
    addEventListener('keydown', (e) => { this.#keyboard = true; this.#key(e); });
    addEventListener('pointerdown', () => { this.#keyboard = false; }, true);
    addEventListener('resize', () => { this.#hand.boxesAt = 0; });
    const page = document.documentElement, full = () => page.classList.toggle('is-full', !!(document.fullscreenElement || document.webkitFullscreenElement));
    page.classList.toggle('can-full', !!(document.fullscreenEnabled || document.webkitFullscreenEnabled));
    for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, full);
    this.#fillSettings(); this.#muted(); this.#view();
  }
  #video = null; #dialog; #cursor; #ring; #pipBox; #pipWord; #pipMs;

  /* ---------- screens ---------- */

  /** Shows one screen. Showing the current screen again just updates its data. */
  show(name, data = {}) {
    const el = this.#screens[name]; if (!el) return;
    const same = this.#screen === name;
    if (data.usingCamera !== undefined) this.#cam = data.usingCamera;
    else if (name === 'camera' || name === 'calibrate') this.#cam = true;
    if (data.roster) this.#roster = data.roster.filter((r) => r.id !== 'halyard');
    if (data.foe) this.#foe = data.foe;
    if (data.mode) this.#mode = data.mode;
    if (!same) {
      if (this.#dialog.open) this.#dialog.close();
      clearInterval(this.#timers.rest);
      this.#screens[this.#screen]?.setAttribute('hidden', '');
      this.#screen = name; el.removeAttribute('hidden');
      document.documentElement.dataset.screen = name;
      document.documentElement.classList.toggle('with-cam', this.#cam);
      const slot = el.querySelector('[data-slot]');
      if (slot && this.#cam) slot.prepend(this.#pipBox); else this.#pipBox.remove();
      el.scrollTop = 0;
      this.#hand.target?.classList.remove('is-held');
      this.#cursor.classList.remove('on');
      Object.assign(this.#hand, { on: false, target: null, dwell: 0, boxesAt: 0, spent: null, fresh: true, armAt: performance.now() + ARM_MS });
    }
    this[`_${name}`]?.(data);
    if (same) return;
    // The fight listens to the keyboard, so no button may keep the focus there.
    if (name === 'fight' || name === 'versus') document.activeElement?.blur?.();
    else ((this.#keyboard && (el.querySelector('.board:not(:disabled):not(.is-beaten)') || el.querySelector('.btn--main'))) || el).focus({ preventScroll: true });
  }
  get screen() { return this.#screen; }

  /** The 3D scene behind the title is up. */
  sceneReady() { this.#el.prep.classList.add('is-done'); }

  _loading({ message, detail, progress }) {
    const asking = /allow|permission|ask/i.test(message || '');
    this.#text('loadText', message || 'Getting ready');
    this.#text('loadMore', detail ?? (asking ? 'The question shows up near the address bar.' : ''));
    const known = typeof progress === 'number', bar = this.#el.loadBar;
    bar.hidden = !known;
    const s = this.#screens.loading;
    s.classList.toggle('is-idle', !known);
    if (known) { bar.firstElementChild.style.transform = `scaleX(${clamp01(progress)})`; s.style.setProperty('--turn', `${(clamp01(progress) * 150 - 75).toFixed(0)}deg`); }
    const at = known ? Math.min(3, Math.floor(clamp01(progress) * 4)) : -1;
    for (const p of s.querySelectorAll('[data-i]')) p.classList.toggle('on', +p.dataset.i === at);
  }

  /** saved: this visitor has done the setup here before, so skipping it keeps those measurements. */
  _camera({ saved } = {}) { this.#track.see = null; this.#seconds = 0; if (saved !== undefined) this.#screens.camera.querySelector('[data-act=skip] span').textContent = saved ? 'Same place as last time' : 'Skip setup'; }
  #seconds = 0;
  /** Seconds until something happens by itself, on the camera, calibration and pause screens. 0 = nothing is counting. */
  countdown(n) {
    if (this.#seconds === n) return;
    this.#seconds = n;
    if (this.#screen === 'calibrate') this.#text('calMore', n ? `Not working? We go on in ${n}.` : '');
    else if (this.#screen === 'pause') this.#text('pauseLine', n ? `There you are. Carrying on in ${n}.` : 'Step back into view to carry on.');
    else if (this.#screen === 'camera') this.#track.see = null;
  }

  _calibrate() { this.#calib = {}; this.#seconds = 0; this.#text('calMore', ''); this.calibration({ step: 'wide', progress: 0, hint: '' }); }

  _move() { for (const li of this.#el.tries.children) li.classList.remove('is-done'); this.#hint(''); }
  /** The player did the i-th thing on the "Move" screen. */
  tried(i) { const li = this.#el.tries.children[i]; li.classList.add('is-done'); if (!this.#reduced.matches) this.#play(li.lastElementChild, [{ transform: 'rotate(-7deg) scale(2.2)', opacity: 0 }, { transform: 'rotate(-7deg)', opacity: 1 }], 180); }

  _ladder({ beaten }) {
    if (beaten) this.progress.beaten = [...beaten];
    const won = this.progress.beaten, R = this.#roster;
    const upTo = R.findIndex((r) => !won.includes(r.id)), open = upTo < 0 ? R.length - 1 : upTo;
    this.#text('ladSub', upTo < 0 ? 'You have beaten every machine on the barge. Box any of them again.' : this.#cam ? 'Raise one hand to move the pointer. Hold it on a machine to box it.' : 'Beat a machine to unlock the next one.');
    this.#el.boards.innerHTML = R.map((r, i) => {
      const locked = i > open, beat = won.includes(r.id);
      return `<button type="button" class="board plate board--${esc(r.id)}${locked ? ' is-locked' : ''}${beat ? ' is-beaten' : ''}" data-act="league" data-foe="${esc(r.id)}" ${locked ? 'disabled' : 'data-hand'}>
<span class="board-no" aria-hidden="true">${i + 1}</span><span class="board-art">${portrait(r.id)}</span>${beat ? '<span class="stamp">Beaten</span>' : ''}
<span class="board-text"><b class="board-name">${esc(r.name)}</b><span class="board-title">${esc(r.title)}</span><span class="board-line">${esc(r.line)}</span></span>
<span class="board-stats">${STATS.map(([k, l]) => mini(l, clamp01((r.stats?.[k] ?? 0) / 10))).join('')}</span>
<span class="board-go">${locked ? `Beat ${esc(R[i - 1].name)} first` : beat ? 'Box again' : 'Box'}</span></button>`;
    }).join('');
    this.#practiceFoe = R[open]?.id;
    this.#text('pracText', `Spar with ${R[open]?.name || 'a machine'}. No knockouts, no result.`);
    this.#hand.boxesAt = 0;
  }
  #practiceFoe;

  _versus({ player = {}, foe = {}, mode }) {
    this.#you = player.name || this.#you;
    this.#el.vsPArt.innerHTML = portrait(player.id || 'halyard'); this.#el.vsFArt.innerHTML = portrait(foe.id);
    this.#text('vsPName', this.#you); this.#text('vsPTitle', player.title || 'The Buoy Tender');
    this.#text('vsFName', foe.name || 'Opponent'); this.#text('vsFTitle', foe.title || '');
    this.#text('vsLine', mode === 'practice' ? 'Practice. Take your time.' : foe.line || ''); this.#text('vsTip', foe.tip || '');
    this.#screens.versus.querySelector('.vs--f').dataset.foe = foe.id;
    for (const e of [this.#el.vsPName, this.#el.vsFName]) e.classList.toggle('is-long', e.textContent.length > 9);
  }

  _fight({ mode, player, resumed }) {
    if (player?.name) this.#you = player.name;
    const mirror = this.#mode === 'mirror', E = this.#el;
    if (mode && !resumed) this.#hud = {};
    E.hud.hidden = mirror; E.mirrorNote.hidden = !mirror;
    this.#screens.fight.dataset.mode = this.#mode;
    this.#text('pName', this.#you); this.#text('fName', this.#foe.name); E.fName.classList.toggle('is-long', this.#foe.name.length > 9);
    for (const b of this.#screens.fight.querySelectorAll('button')) b.tabIndex = -1;
    if (!resumed) { E.over.hidden = E.down.hidden = true; this.#screens.fight.classList.remove('is-busy'); }
    // The controls show for the first seconds of the first fight. After that they are on the pause screen.
    clearTimeout(this.#timers.keys);
    E.keys.hidden = this.#cam || !!resumed || this.#keysSeen;
    if (!E.keys.hidden) {
      this.#keysSeen = true; this.#fillKeys(E.keys, this.#touch.matches ? TOUCH : KEYS);
      this.#timers.keys = setTimeout(() => { E.keys.hidden = true; }, mirror ? 14000 : 9000);
    }
    this.#hint(''); this.quiet();
  }
  /** Takes every passing sign off the screen: punch names, warnings, banners. */
  quiet() { const E = this.#el; for (const e of [E.sayL, E.sayR, E.banner, E.teleL, E.teleR]) for (const a of e.getAnimations({ subtree: true })) if (!(a instanceof CSSTransition)) a.cancel(); }

  _rest({ state = {}, tip }) {
    this.quiet();
    this.#restState = state;
    const n = state.round || 1;
    this.#text('restHead', `Round ${n} done`);
    this.#text('restTip', tip || state.advice?.text || TIPS[(n - 1 + this.#roster.findIndex((r) => r.id === this.#foe.id) + TIPS.length) % TIPS.length]);
    this.#el.restTable.innerHTML = this.#rows([['Health left', Math.round(state.player?.health ?? 0), Math.round(state.foe?.health ?? 0)], ...this.#statRows(state.stats).slice(0, 2), ...(state.score?.player ? [['Points', state.score.player, state.score.foe]] : [])]);
    const tick = () => {
      const c = this.#restState.clock, on = this.#restState.phase === 'rest' && Number.isFinite(c) && c > 0;
      this.#el.restClockBox.hidden = !on;
      if (on) this.#text('restClock', String(Math.ceil(c)));
    };
    tick(); clearInterval(this.#timers.rest); this.#timers.rest = setInterval(tick, 200);
  }

  _result({ advice, winner, how, foe = this.#foe, stats, last, score = this.#state?.score }) {
    const won = winner === 'player', draw = !winner || winner === 'draw';
    if (won && this.#mode === 'league' && foe.id && !this.progress.beaten.includes(foe.id)) { this.progress.beaten.push(foe.id); save(PROGRESS_KEY, this.progress); }
    this.#el.resArt.innerHTML = portrait(won ? 'halyard' : foe.id);
    this.#screens.result.dataset.end = draw ? 'draw' : won ? 'won' : 'lost';
    this.#text('resHead', draw ? 'A draw' : won ? 'You won' : 'You lost');
    const nextUp = this.#roster[this.#roster.findIndex((r) => r.id === foe.id) + 1];
    const by = how === 'knockout' ? 'by knockout' : `on points${score?.player && score.player !== score.foe ? `, ${Math.max(score.player, score.foe)}\u00a0to\u00a0${Math.min(score.player, score.foe)}` : ''}`;
    this.#text('resText', won ? `You beat ${foe.name} ${by}.${last ? ' That was the last machine on the barge.' : nextUp ? ` ${nextUp.name} is next.` : ''}` : draw ? `Level with ${foe.name} ${by}.` : `${foe.name} won ${by}.${advice ? ` ${advice}` : ''}`);
    this.#el.resTable.innerHTML = this.#rows(this.#statRows(stats), 'Fight record');
    this.#el.resBtns.innerHTML = won ? btn('next', last ? 'Back to the league' : 'Next opponent', 'btn--main btn--xl') + btn('retry', 'Box again') + (last ? '' : btn('quit', 'Back to the league'))
      : btn('retry', 'Box again', 'btn--main btn--xl') + btn('quit', 'Back to the league');
    this.#hand.boxesAt = 0;
  }

  /** away: the player left the picture, so the fight waits and carries on by itself when they are back. */
  _pause({ away = false } = {}) {
    this.quiet(); this.#seconds = -1; this.#el.pauseLine.hidden = !away; if (away) this.countdown(0);
    const k = this.#el.pauseKeys; k.hidden = this.#cam;
    if (!this.#cam) this.#fillKeys(k, this.#touch.matches ? TOUCH : this.controls);
  }

  /** message is the tracker's own text, which already says what to do. code (optional) picks the heading. */
  _error({ title, message, code, steps, fatal = false }) {
    this.#screens.error.classList.toggle('is-fatal', fatal);
    this.#text('errHead', title || ERRORS[code] || ERRORS.unknown);
    this.#text('errText', message || 'No picture came from your webcam. Check that it is plugged in and allowed, then try again.');
    const list = steps || (code === 'blocked' || /blocked/i.test(message || '') ? ['Click the camera or lock icon next to the page address.', 'Set the camera to Allow.', 'Come back here and try again.'] : []);
    this.#el.errSteps.innerHTML = list.map((t) => `<li>${esc(t)}</li>`).join(''); this.#el.errSteps.hidden = !list.length;
  }

  /* ---------- fight HUD ---------- */

  /** Fight.state, every frame. Extra fields are ignored. */
  hud(s) {
    const L = this.#hud, E = this.#el;
    this.#side('p', s.player); this.#side('f', s.foe);
    const free = this.#mode === 'practice';
    this.#state = s;
    if (L.round !== s.round) { L.round = s.round; this.#text('round', free ? 'Landed' : `Round ${s.round}`); }
    const c = free ? s.stats?.player?.landed ?? 0 : Math.max(0, Math.ceil(s.clock || 0));
    if (L.clock !== c) {
      L.clock = c; this.#text('clock', free ? String(c) : `${(c / 60) | 0}:${String(c % 60).padStart(2, '0')}`);
      E.clockBox.classList.toggle('is-late', !free && c <= 10 && s.phase === 'fighting');
    }
    const look = s.phase === 'fighting' ? LOOK[s.foe?.look] || (s.foe?.open ? 'Open' : '') : '';
    if (L.look !== look) { L.look = look; E.fOpen.classList.toggle('on', !!look); if (look) this.#text('fOpen', look); }
    this.#strike(s.phase === 'fighting' ? s.foe?.gap : null);
    const daze = s.phase === 'fighting' ? Math.round(Math.min(1, s.player?.hurt || 0) * 5) / 5 : 0;
    if (L.daze !== daze) { L.daze = daze; E.daze.style.opacity = daze; }
    const combo = s.combo > 1 ? s.combo : 0;
    if (L.combo !== combo) {
      E.combo.classList.toggle('on', combo > 0);
      if (combo) { this.#text('comboN', String(combo)); if (combo > (L.combo || 0)) this.#play(E.comboN, [{ transform: 'scale(1.4)' }, { transform: 'none' }], 180); }
      L.combo = combo;
    }
    if (L.phase !== s.phase) {
      L.phase = s.phase;
      const down = s.phase === 'down', over = s.phase === 'over';
      E.down.hidden = !down; E.over.hidden = !over; L.count = L.water = null;
      this.#screens.fight.classList.toggle('is-busy', down || over);
      if (s.phase !== 'fighting' && s.phase !== 'intro') { this.quiet(); E.keys.hidden = true; }
      if (down) {
        const me = s.downWho !== 'foe', how = this.#cam ? 'Pump both fists overhead' : this.#touch.matches ? 'Tap fast to get up' : 'Hold R to get up';
        E.down.classList.toggle('is-you', me); E.tide.hidden = !me; E.pump.hidden = !me || !this.#cam;
        this.#text('downHead', me ? how : `${this.#foe.name} is down`);
        this.#text('downText', me ? 'Fill the gauge before the count reaches 10.' : 'Catch your breath.');
        this.#say(me ? `You are down. ${how}.` : `${this.#foe.name} is down.`);
      }
      if (over) {
        const won = s.winner === 'player', draw = !s.winner || s.winner === 'draw';
        E.over.dataset.end = draw ? 'draw' : won ? 'won' : 'lost';
        this.#text('overHead', draw ? 'A draw' : won ? 'You win' : `${this.#foe.name} wins`);
        this.#text('overText', s.how === 'points' ? 'On points' : s.how === 'knockout' || s.count >= 10 ? 'By knockout' : '');
        this.#say(this.#el.overHead.textContent);
      }
    }
    if (s.phase === 'down') {
      if (L.count !== s.count) { L.count = s.count; this.#text('count', s.count > 0 ? String(s.count) : ''); if (!this.#reduced.matches) this.#play(E.count, [{ transform: 'scale(1.3)', opacity: 0.3 }, { transform: 'none', opacity: 1 }], 200); }
      const w = Math.round(clamp01(s.riseProgress) * 100);
      if (L.water !== w) { L.water = w; E.water.style.transform = `translateY(${100 - w}%)`; }
    }
  }

  #side(k, f) {
    if (!f) return;
    const L = this.#hud, E = this.#el, h = Math.ceil(Math.max(0, f.health ?? 0)), st = Math.round(pct(f.steam) * 60);
    if (L[k + 'h'] !== h) {
      const was = L[k + 'h']; L[k + 'h'] = h;
      const x = `translateX(${k === 'p' ? h - 100 : 100 - h}%)`;
      E[k + 'Fill'].style.transform = x; E[k + 'Ghost'].style.transform = x;
      E[k + 'Num'].textContent = h;
      const level = h > 50 ? 'ok' : h > 25 ? 'mid' : 'low';
      if (L[k + 'l'] !== level) E[k + 'Tube'].dataset.level = L[k + 'l'] = level;
      if (h < was && !this.#reduced.matches) this.#play(E[k + 'Tube'], [{ transform: `translate(${k === 'p' ? -6 : 6}px,3px)` }, { transform: 'none' }], 160);
    }
    if (L[k + 's'] !== st) {
      L[k + 's'] = st; E[k + 'Steam'].style.setProperty('--v', (st / 60).toFixed(3));
      const low = st < 15;
      if (L[k + 'sl'] !== low) { L[k + 'sl'] = low; E[k + 'Steam'].classList.toggle('is-low', low); if (low && k === 'p') this.callout('Low steam', 'warn'); }
    }
  }

  /** Short word on the screen. Hits show on the left, defence on the right, 'big' across the middle. */
  callout(text, kind = 'hit') {
    const E = this.#el;
    if (kind !== 'big' && (this.#hud.phase === 'down' || this.#hud.phase === 'over')) return;
    if (kind === 'big') { this.#text('bannerText', text); this.#play(E.banner, this.#reduced.matches ? FADE : BIG_IN, 1700); this.#say(text); return; }
    const el = kind === 'hit' || kind === 'heavy' ? E.sayL : E.sayR;
    el.textContent = text; el.dataset.kind = kind;
    this.#play(el, this.#reduced.matches ? FADE : SAY_IN, kind === 'heavy' || kind === 'warn' ? 1300 : 900);
    if (kind === 'warn') this.#say(text);
  }

  /** gap = Fight.state.foe.gap or null. The sign leans to the side of the hand that should throw, and its bar runs out with the chance. */
  #strike(gap) {
    if (gap && (gap.why === 'high' || gap.why === 'tired')) gap = null;   // small chances: a sign for each would be noise
    const L = this.#hud, E = this.#el, key = gap ? gap.hand + gap.punch + gap.target + gap.why : '';
    if (L.strike !== key) {
      L.strike = key; E.strike.classList.toggle('on', !!gap);
      if (gap) {
        const side = gap.hand === 'R' ? 'Right' : 'Left';
        this.#text('strikeWord', gap.target === 'body' ? `${side} to the body` : `${side} ${gap.punch}`);
        E.strike.dataset.hand = gap.hand; E.strike.classList.toggle('is-big', gap.why === 'dodge' || gap.why === 'hurt');
      }
    }
    const left = gap ? Math.ceil(gap.left * 20) / 20 : 0;
    if (gap && L.strikeLeft !== left) { L.strikeLeft = left; E.strikeTime.style.transform = `scaleX(${left})`; }
  }
  /** The opponent dropped the punch it was warning of. */
  telegraphOff(hand) { const el = /^l/i.test(hand) ? this.#el.teleR : this.#el.teleL; for (const a of el.getAnimations({ subtree: true })) if (!(a instanceof CSSTransition)) a.cancel(); }

  /** Fight.state.player or a Defence, every frame. flip: face to face, as in Mirror, the robot's right hand is on the player's left. */
  defence(d, flip = false) {
    const L = this.#hud, E = this.#el, l = !!d.hands[flip ? 1 : 0], r = !!d.hands[flip ? 0 : 1], now = performance.now();
    let way = d.evading || ''; if (flip) way = way === 'left' ? 'right' : way === 'right' ? 'left' : way;
    // A dodge is over in a blink. Its word stays up long enough to be read from across the room.
    if (way) { L.way = way; L.wayT = now + 420; } else if (now < (L.wayT || 0)) way = L.way;
    const state = way ? 'dodge' : d.wall ? (d.worn ? 'half' : 'up') : l || r ? 'half' : 'down';
    const word = way ? DODGE_WORD[way] : d.wall ? (d.worn ? 'Arms tired' : 'Guard up') : l ? 'Raise right' : r ? 'Raise left' : 'Hands up';
    const key = state + word + (l ? 1 : 0) + (r ? 1 : 0); if (L.guard === key) return; L.guard = key;
    E.guard.dataset.state = state; E.guard.dataset.way = way; this.#text('guardWord', word);
    E.guard.classList.toggle('is-l', l || (d.wall && !way)); E.guard.classList.toggle('is-r', r || (d.wall && !way));
    this.#screens.fight.classList.toggle('is-walled', state === 'up');
  }
  /** The guard has just stopped a punch. */
  guarded() {
    if (!this.#cam || this.#reduced.matches) return;   // the word "Blocked" still says it
    this.#play(this.#el.guard, THUD, 320);
    for (const e of this.#screens.fight.querySelectorAll('.edge')) this.#play(e, FLASH, 420);
  }

  /** Warns of a punch. hand = the opponent's own hand ('L' or 'R'), so 'R' lights the LEFT of the screen. punch is optional. */
  telegraph(hand, ms = 500, punch) {
    const right = /^l/i.test(hand), el = right ? this.#el.teleR : this.#el.teleL;
    el.querySelector('b').textContent = PUNCH[punch] || 'Punch';
    // Ducking into an uppercut or under a body shot does not help, so the sign says what does.
    el.querySelector('small').textContent = !this.#cam ? '' : /upper|body/.test(punch) ? 'Slip or block' : 'Duck, slip or block';
    this.#play(el, this.#reduced.matches ? FADE : TELE_IN, Math.max(250, ms + 120));
    this.#play(el.querySelector('.fuse i'), FUSE, Math.max(200, ms));
  }

  /* ---------- camera ---------- */

  tracking({ state, quality = 0, latencyMs, hint }) {
    const T = this.#track, ok = state === 'tracking' || state === 'running', lost = !ok;
    const level = lost ? 'lost' : quality > 0.66 ? 'good' : quality > 0.33 ? 'fair' : 'poor';
    if (T.level !== level) {
      T.level = level; this.#pipBox.dataset.level = level;
      this.#pipWord.textContent = { lost: 'Lost you', good: 'Clear', fair: 'Fair', poor: 'Hard to see' }[level];
    }
    const ms = this.showDelay ? Math.round((latencyMs || 0) / 5) * 5 : 0;
    if (T.ms !== ms) { T.ms = ms; this.#pipMs.textContent = ms > 0 ? `${ms} ms` : ''; }
    // Asked of the video, not the canvas: the overlay fits the canvas to its box.
    const v = this.#video ??= document.getElementById('cam'), ratio = v?.videoWidth ? v.videoWidth / v.videoHeight : 4 / 3;
    if (T.ratio !== ratio) { T.ratio = ratio; this.root.style.setProperty('--pip', ratio.toFixed(3)); }
    if (!T.seen) { T.seen = true; this.#pipBox.classList.add('has-picture'); }
    const text = hint || (lost ? 'Step back into view' : '');
    if (this.#screen === 'camera') {
      const see = text || (this.#seconds > 0 ? `Stand still. Starting in ${this.#seconds}` : level === 'good' ? 'We can see you clearly' : 'We can see you');
      if (T.see !== see + level) { T.see = see + level; this.#text('see', see); this.#el.see.dataset.level = text ? 'lost' : level; }
    } else if (this.#screen === 'fight' || this.#screen === 'move') {
      // Wait a moment before showing a hint, so one missed frame does not flash a sign. Say it for a
      // few seconds, then leave the player alone with it for a while. "Step back in" stays.
      const now = performance.now(), told = T.told ??= {};
      if (T.want !== text) { T.want = text; T.since = now; }
      const on = now - T.since;
      if (text && !lost && on > 5000) { told[text] = now + 40000; this.#hint(''); }
      else if (!text ? on > 250 : on > 450 && (lost || !(now < told[text]))) this.#hint(text, lost);
    }
  }
  #hint(text, lost = false) {
    const T = this.#track; if (T.hint === text && T.hintOn === this.#screen) return;
    T.hint = text; T.hintOn = this.#screen; const e = this.#screen === 'move' ? this.#el.moveHint : this.#el.hint;
    if (text) { e.textContent = text; this.#say(text); }
    e.classList.toggle('on', !!text); e.classList.toggle('is-lost', lost);
  }

  calibration({ step, progress = 0, hint }) {
    const C = this.#calib, E = this.#el, at = step === 'guard' || step === 'done' ? step : 'wide';
    if (C.step !== at) {
      C.step = at; C.hint = null; this.#screens.calibrate.dataset.step = at;
      if (at !== 'wide') this.#pipBox.classList.add('has-picture');   // past the first step there must be one
      this.#text('calStep', CAL[at][0]); this.#text('calHead', CAL[at][1]);
    }
    // A word that changes several times a second cannot be read, so each one stays for a moment.
    const h = hint || CAL[at][2], now = performance.now();
    if (C.hint !== h && (!C.hint || now - C.hintAt > 700)) { C.hint = h; C.hintAt = now; this.#text('calHint', h); }
    const p = Math.round(clamp01(at === 'done' ? 1 : progress) * 100);
    if (C.p !== p) { C.p = p; E.calRing.style.strokeDashoffset = 100 - p; this.#text('calPct', String(p)); }
  }

  /** list from Tracker.listCameras(): [{id, label}] (deviceId works too). */
  cameras(list = []) {
    const s = this.#dialog.querySelector('[data-set=camera]');
    s.replaceChildren(new Option('Default camera', ''), ...list.filter((c) => c.id || c.deviceId).map((c, i) => new Option(c.label || `Camera ${i + 1}`, c.id || c.deviceId)));
    s.value = this.settings.camera; if (s.selectedIndex < 0) s.value = '';
  }

  /* ---------- hands-free ---------- */

  /** Buttons a raised hand can press on the current screen, all of them large. */
  /** True while the pointer rests on a button. */
  get pointing() { return !!this.#hand.target; }
  get handsFreeButtons() {
    const s = this.#screens[this.#screen];
    return !s || this.#dialog.open ? [] : [...s.querySelectorAll('[data-hand]')].filter((b) => !b.disabled && b.offsetWidth > 0);
  }

  /** h = {x, y, holding}: x, y are 0..1 of the screen. null, or x null, hides the pointer. holding === false only moves it. */
  handsFree(h) {
    const H = this.#hand, now = performance.now(), dt = Math.min(120, now - H.last); H.last = now;
    const on = !!h && h.x != null && h.y != null && this.#screen !== '' && !this.#dialog.open;
    if (on && now - H.boxesAt > 300) { H.boxes = this.handsFreeButtons.map((b) => ({ b, r: b.getBoundingClientRect() })); H.boxesAt = now; }
    const px = on ? h.x * innerWidth : 0, py = on ? h.y * innerHeight : 0;
    let hit = null, best = Infinity;
    if (on) for (const { b, r } of H.boxes) {
      const pad = innerHeight * (b === H.target ? 0.1 : 0.06);     // sticky once chosen, so a shaky hand keeps it
      const dx = Math.max(r.left - px, 0, px - r.right), dy = Math.max(r.top - py, 0, py - r.bottom), d = Math.hypot(dx, dy) - (b === H.target ? 20 : 0);
      if (dx <= pad && dy <= pad && d < best) { best = d; hit = b; }
    }
    // While boxing (practice, mirror) the pointer only appears once a hand reaches a button.
    const show = on && H.boxes.length > 0 && (hit || this.#screen !== 'fight');
    if (H.on !== !!show) { H.on = !!show; this.#cursor.classList.toggle('on', H.on); if (show) H.armAt = Math.max(H.armAt, now + 600); }
    if (!show) { if (H.target) this.#hold(null); H.dwell = 0; H.spent = null; return; }
    if (hit !== H.target) { this.#hold(hit); H.dwell = 0; if (hit !== H.spent) H.spent = null; }
    // A hand still resting where the last screen's button was must leave before it can press the button that is there now.
    if (hit && now < H.armAt && H.fresh) H.spent = hit; else if (now >= H.armAt) H.fresh = false;
    if (hit && hit !== H.spent && h.holding !== false && now > H.armAt) H.dwell += dt; else H.dwell = Math.max(0, H.dwell - dt * 3);
    this.#cursor.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px)`;
    const p = Math.round(Math.min(1, H.dwell / DWELL_MS) * 100);
    if (H.p !== p) { H.p = p; this.#ring.style.strokeDashoffset = 100 - p; }
    if (H.dwell >= DWELL_MS) { H.dwell = 0; H.spent = hit; this.#play(this.#cursor.firstElementChild, [{ transform: 'scale(.7)' }, { transform: 'none' }], 220); hit.click(); }
  }
  #hold(b) { this.#hand.target?.classList.remove('is-held'); this.#hand.target = b; b?.classList.add('is-held'); this.#cursor.classList.toggle('is-over', !!b); }

  /* ---------- actions and settings ---------- */

  #act(act, foe) {
    const h = this.#h;
    switch (act) {
      case 'camera': return h.onCamera?.();
      case 'keyboard': this.#cam = false; return h.onKeyboard?.();
      case 'league': return h.onMode?.('league', foe);
      case 'practice': return h.onMode?.('practice', this.#practiceFoe);
      case 'mirror': return h.onMode?.('mirror');
      case 'recalibrate': this.#dialog.close(); return h.onRecalibrate?.();
      case 'skip': return h.onSkipCalibration?.();
      case 'ready': return h.onReady?.();
      case 'mute': this.settings.muted = !this.settings.muted; save(SETTINGS_KEY, this.settings); this.#muted(); return h.onSetting?.('muted', this.settings.muted);
      case 'view': this.settings.view = this.settings.view === 'first' ? 'behind' : 'first'; save(SETTINGS_KEY, this.settings); this.#fillSettings(); this.#view(); this.#say(`View: ${VIEWS[this.settings.view]}`); return h.onSetting?.('view', this.settings.view);
      case 'full': return this.#full();
      case 'pause': return h.onPause?.();
      case 'resume': return h.onResume?.();
      case 'quit': return h.onQuit?.();
      case 'next': return h.onNext?.();
      case 'retry': return h.onRetry?.();
      case 'settings': return this.openSettings();
      case 'reset': this.progress = { beaten: [] }; save(PROGRESS_KEY, this.progress); if (this.#screen === 'ladder') this._ladder({}); this.#dialog.querySelector('[data-act=reset]').textContent = 'Ladder progress cleared'; return;
    }
  }
  openSettings() {
    if (this.#dialog.open) return;
    this.#dialog.querySelector('[data-act=reset]').textContent = 'Clear ladder progress';
    this.#dialog.showModal();
  }
  #muted() { document.documentElement.classList.toggle('is-mute', !!this.settings.muted); for (const b of this.root.querySelectorAll('[data-act=mute]')) b.setAttribute('aria-pressed', String(!this.settings.muted)); }
  /** Shows the chosen fight view on the buttons that switch it. */
  #view() {
    const first = this.settings.view === 'first'; document.documentElement.classList.toggle('is-first', first); this.#text('viewWord', VIEWS[first ? 'first' : 'behind']);
    this.root.querySelector('.mode--view').setAttribute('aria-label', `View in a fight: ${VIEWS[first ? 'first' : 'behind']}. Press to switch`);
  }
  #full() {
    const d = document, e = d.documentElement, on = d.fullscreenElement || d.webkitFullscreenElement;
    try { (on ? (d.exitFullscreen || d.webkitExitFullscreen).call(d) : (e.requestFullscreen || e.webkitRequestFullscreen).call(e, { navigationUI: 'hide' }))?.catch?.(() => {}); } catch { /* not allowed here: the window stays as it is */ }
  }
  #key(e) {
    if (e.repeat) return;
    const typing = /^(SELECT|TEXTAREA)$/.test(e.target?.tagName);
    if (!e.ctrlKey && !e.metaKey && !e.altKey && !typing) {
      if (e.code === 'KeyF') return this.#act('full');
      if (e.code === 'KeyV' && !this.#dialog.open && (this.#screen === 'ladder' || (this.#screen === 'fight' && this.#mode !== 'mirror'))) return this.#act('view');
      if (e.code === 'KeyM' && (this.#cam || this.#screen !== 'fight')) return this.#act('mute');      // in a keyboard fight M is the right hook
    }
    if (e.key !== 'Escape' || this.#dialog.open) return;
    if (this.#screen === 'fight') this.#h.onPause?.(); else if (this.#screen === 'pause') this.#h.onResume?.(); else if (this.#screen === 'move') this.#h.onReady?.(); else return;
    e.preventDefault();
  }
  #set(i) {
    const k = i.dataset.set, v = i.value, val = v === 'true' ? true : v === 'false' ? false : k === 'smoothing' || k === 'volume' || k === 'assist' ? +v : v;
    if (this.settings[k] === val) return;
    this.settings[k] = val; save(SETTINGS_KEY, this.settings); if (k === 'view') this.#view(); this.#h.onSetting?.(k, val);
  }
  #fillSettings() {
    for (const i of this.#dialog.querySelectorAll('[data-set]')) {
      const v = this.settings[i.dataset.set];
      if (i.type === 'radio') i.checked = String(v) === i.value; else i.value = v;
    }
  }

  /* ---------- small pieces ---------- */
  #text(ref, text) { const e = this.#el[ref]; if (e.textContent !== text) e.textContent = text; }
  #play(el, frames, duration) { for (const a of el.getAnimations()) if (!(a instanceof CSSTransition)) a.cancel(); return el.animate(frames, duration); }
  /** One polite announcement at a time, and never a stream of them. */
  #say(text) {
    const now = performance.now(); if (now - this.#live.t < 1500 && text === this.#live.text) return;
    this.#live.t = now; this.#live.text = text; this.#el.live.textContent = text;
  }
  #fillKeys(dl, list) { dl.innerHTML = list.map(([k, t]) => `<div><dt>${esc(k)}</dt><dd>${esc(t)}</dd></div>`).join(''); }
  #rows(rows, title = '') { return `<thead><tr><th>${title}</th><th scope="col">You</th><th scope="col">${esc(this.#foe.name)}</th></tr></thead><tbody>${rows.map(([l, a, b]) => `<tr><th scope="row">${l}</th><td>${a ?? ''}</td><td>${b ?? ''}</td></tr>`).join('')}</tbody>`; }
  #statRows(stats) {
    const p = stats?.player || stats || {}, f = stats?.foe || {};
    const n = (o, k, digits = 0) => (Number.isFinite(o[k]) ? o[k].toFixed(digits) : '');
    return [['Punches thrown', 'thrown'], ['Punches landed', 'landed'], ['Heavy hits', 'heavy'], ['Fastest punch, m/s', 'topSpeed', 1], ['Blocks', 'blocked'], ['Dodges', 'dodged']].map(([l, k, d]) => [l, n(p, k, d), n(f, k, d)]);
  }
}
