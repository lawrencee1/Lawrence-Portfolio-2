// Materials for the palace, the lotus water garden, the market and the museum. Stone, brick, gold and wood come from stone.js.
//   lmPrint  signs, posters, cloth and paintings from one sheet (see lib/center_atlas.js). aux.x = lit at night, aux.y = sways
//   lmLeaf   garden plants, frangipani and flowers. aux.y = sways
//   lmMural  the painted wall at the crossroads (see landmarks_mural.js)
//   lmPond, lmPit, lmLotus, lmLid  sunken ponds: water, walls and lotus are drawn first, then an invisible lid that keeps the terrain out of the hole
import * as THREE from 'three';
import { patch } from '../uniforms.js'; import { rng } from '../world.js';
import { mats as stone } from './stone.js'; import { R, AW, AH } from '../lib/center_atlas.js';
import * as o from './landmarks_outer.js'; import { muralTexture } from './landmarks_mural.js';
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- the printed sheet
let sheet; function printSheet() {
  if (sheet) return sheet; const c = document.createElement('canvas'); c.width = AW; c.height = AH; const g = c.getContext('2d'), r = rng(77);
  const on = (n, f) => { const [x, y, w, h] = R[n]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore(); };
  const text = (s, x, y, size, col, font = 'Georgia, serif', weight = 'bold', max = 480) => { g.font = `${weight} ${size}px ${font}`; g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y, max); };
  const board = (n, bg, edge, lines) => on(n, (w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '255,255,255'},${r() * .06})`; g.fillRect(r() * w, r() * h, 20 + r() * 90, 1 + r() * 2); } g.strokeStyle = edge; g.lineWidth = 5; g.strokeRect(9, 9, w - 18, h - 18); g.lineWidth = 1.5; g.strokeRect(17, 17, w - 34, h - 34); for (const [s, y, z, col, f, wt] of lines) text(s, w / 2, y * h, z, col, f, wt); });
  const gold = '#e2b650', cream = '#f3ead2', sans = 'Arial, sans-serif';
  board('palace', '#2a2320', gold, [['PURI SAREN AGUNG', .42, 44, gold], ['UBUD PALACE', .74, 24, cream]]);
  board('saraswati', '#35302a', gold, [['PURA TAMAN SARASWATI', .42, 37, gold], ['UBUD', .74, 24, cream]]);
  board('puradesa', '#2d2a26', gold, [['PURA DESA UBUD', .5, 46, gold]]);
  board('market', '#4a2418', gold, [['PASAR SENI UBUD', .42, 46, cream], ['UBUD ART MARKET', .74, 24, gold]]);
  board('lukisan', '#23342a', gold, [['MUSEUM PURI LUKISAN', .42, 38, cream], ['UBUD', .74, 24, gold]]);
  board('info', '#1d4f7c', '#ffffff', [['TOURIST INFORMATION', .42, 36, '#fff', sans], ['INFORMASI WISATA', .74, 24, '#ffe08a', sans]]);
  board('police', '#3a2f22', '#e9d9a8', [['POS POLISI', .42, 50, '#f4e6b8', sans], ['TOURIST POLICE', .76, 22, '#fff', sans]]);
  board('wantilan', '#3b2a1e', gold, [['WANTILAN DESA ADAT UBUD', .5, 34, gold]]);
  board('cafe', '#f0e8d6', '#7a3a24', [['CAFE LOTUS', .5, 54, '#7a3a24']]);
  board('tickets', '#7a1f1f', gold, [['TICKETS', .42, 52, cream], ['LEGONG DANCE', .76, 24, gold]]);
  board('parking', '#21408c', '#fff', [['P', .42, 74, '#fff', sans], ['PARKIR', .82, 22, '#fff', sans]]);
  board('gallery', '#efe6d2', '#5b3a22', [['LUKISAN BALI', .42, 40, '#5b3a22'], ['BALINESE PAINTING', .74, 22, '#7a5a3a']]);
  on('legong', (w, h) => { const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#5c1212'); k.addColorStop(1, '#1f0808'); g.fillStyle = k; g.fillRect(0, 0, w, h);
    g.save(); g.translate(w / 2, 142); g.fillStyle = gold; for (let i = -4; i <= 4; i++) { g.beginPath(); g.ellipse(Math.sin(i * .34) * 46, -Math.cos(i * .34) * 46 - 6, 7, 17, i * .34, 0, TAU); g.fill(); } g.beginPath(); g.ellipse(0, -8, 24, 30, 0, 0, TAU); g.fillStyle = '#d9a878'; g.fill(); g.strokeStyle = '#1a0a05'; g.lineWidth = 3; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 5, -12); g.quadraticCurveTo(s * 11, -17, s * 18, -12); g.stroke(); } g.strokeStyle = '#a01818'; g.beginPath(); g.moveTo(-6, 8); g.quadraticCurveTo(0, 12, 6, 8); g.stroke(); g.fillStyle = gold; g.beginPath(); g.moveTo(-50, 58); g.quadraticCurveTo(0, 14, 50, 58); g.fill(); g.restore();
    text('LEGONG', w / 2, 34, 38, gold, undefined, 'bold', 230); text('TARI BALI', w / 2, 216, 21, cream, undefined, 'bold', 230); text('UBUD PALACE', w / 2, 240, 17, gold, undefined, 'bold', 230); });
  const poster = (n, bg, head, col, rows) => on(n, (w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = col; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10); text(head, w / 2, 40, 26, col, undefined, 'bold', 226); rows.forEach((s, i) => text(s, w / 2, 88 + i * 32, 19, '#33291f', sans, 'normal', 220)); });
  poster('dress', '#f2ead2', 'PURA', '#7a2a1c', ['Please wear a', 'sarong and sash', 'when you enter', 'Terima kasih']);
  poster('museum', '#f4efe0', 'MUSEUM', '#23503a', ['Selamat datang', 'Welcome', 'Pameran lukisan', 'dan ukiran']);
  on('notice', (w, h) => { g.fillStyle = '#6b4a2c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { const x = 14 + (i % 3) * 80 + r() * 8, y = 14 + (i / 3 | 0) * 80 + r() * 8; g.fillStyle = ['#f6f2e6', '#fdf6c9', '#dfeef4', '#f6dcd2'][r() * 4 | 0]; g.fillRect(x, y, 58 + r() * 10, 62 + r() * 8); g.fillStyle = '#5a5248'; for (let k = 0; k < 8; k++) g.fillRect(x + 6, y + 8 + k * 6.5, 20 + r() * 28, 2); } });
  // cloth: batik, ikat, songket, poleng
  const pal = [['#2c1a12', '#c98d3c', '#efe0bd'], ['#16243f', '#d9d3c2', '#7a94bd'], ['#7a1a22', '#e0b048', '#f5e2b0'], ['#0f4a45', '#e3c069', '#d7efe0'], ['#4b1d4a', '#e58fae', '#f4d9a0'], ['#d9a42a', '#7a2a12', '#fff2c4'], ['#b5461f', '#f2c879', '#40150a'], ['#ece4cf', '#355a7d', '#a8483a'], ['#1d3a22', '#c6d06a', '#f2edc8'], ['#c22f3a', '#f4c13a', '#fff'], ['#f3f0e6', '#1b1b1b', '#8b8b8b'], ['#2f6f9d', '#f5e8c5', '#12304a'], ['#e9862c', '#5d1f10', '#ffe3ad'], ['#5a7d3a', '#f0e6b8', '#22361a'], ['#8d2f52', '#f2d6a2', '#3a0f22'], ['#e8c840', '#fff8dc', '#a9791c']];
  for (let i = 0; i < 16; i++) on(`cloth${i}`, (w, h) => { const [a, b, d] = pal[i]; g.fillStyle = a; g.fillRect(0, 0, w, h); const k = i % 5;
    if (i === 10) { for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#f4f1e8' : '#171717'; g.fillRect(x * 16, y * 16, 16, 16); } return; }
    if (k === 0) for (let y = -1; y < 9; y++) for (let x = -1; x < 5; x++) { const X = x * 32 + (y % 2) * 16 + 16, Y = y * 32 + 16; g.fillStyle = b; for (let q = 0; q < 4; q++) { g.beginPath(); g.ellipse(X + Math.cos(q * TAU / 4 + .78) * 8, Y + Math.sin(q * TAU / 4 + .78) * 8, 8, 5, q * TAU / 4 + .78, 0, TAU); g.fill(); } g.fillStyle = d; g.beginPath(); g.arc(X, Y, 3, 0, TAU); g.fill(); }
    else if (k === 1) for (let y = 0; y < 13; y++) { g.strokeStyle = y % 3 ? b : d; g.lineWidth = y % 3 ? 3 : 8; g.beginPath(); for (let x = 0; x <= 16; x++) { const Y = y * 20 + 8 + (x % 2 ? 7 : -7); x ? g.lineTo(x * 8, Y) : g.moveTo(0, Y); } g.stroke(); }
    else if (k === 2) for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { g.strokeStyle = b; g.lineWidth = 3; g.beginPath(); for (let q = 0; q < 26; q++) { const t = q * .42, z = 14 - q * .52; g.lineTo(x * 32 + 16 + Math.cos(t + x + y) * z, y * 32 + 16 + Math.sin(t + x + y) * z); } g.stroke(); g.fillStyle = d; g.beginPath(); g.arc(x * 32, y * 32, 3.5, 0, TAU); g.fill(); }
    else if (k === 3) for (let y = 0; y < 16; y++) for (let x = 0; x < 9; x++) { g.fillStyle = (x + y) % 3 ? b : d; g.save(); g.translate(x * 16, y * 17 + 8); g.rotate(.785); const z = (x + y) % 3 ? 5 : 8; g.fillRect(-z / 2, -z / 2, z, z); g.restore(); }
    else for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) { const X = x * 50 + (y % 2) * 25, Y = y * 56 + 24; for (let q = 0; q < 6; q++) { g.fillStyle = b; g.beginPath(); g.ellipse(X + Math.cos(q * TAU / 6) * 11, Y + Math.sin(q * TAU / 6) * 11, 9, 6, q * TAU / 6, 0, TAU); g.fill(); } g.fillStyle = d; g.beginPath(); g.arc(X, Y, 5, 0, TAU); g.fill(); g.strokeStyle = b; g.lineWidth = 2; g.beginPath(); g.arc(X + 25, Y + 20, 9, 0, 4); g.stroke(); }
    g.fillStyle = b; g.fillRect(0, h - 22, w, 4); g.fillStyle = d; for (let x = 0; x < 8; x++) { g.beginPath(); g.moveTo(x * 16, h); g.lineTo(x * 16 + 8, h - 16); g.lineTo(x * 16 + 16, h); g.fill(); } });
  // paintings in the manner of the village schools: dense leaves, rice terraces, birds, a barong and a moonlit temple
  const leafy = (w, h, y0, cols, n) => { for (let i = 0; i < n; i++) { const x = r() * w, y = y0 + r() * (h - y0), a = r() * 3; g.fillStyle = cols[r() * cols.length | 0]; g.beginPath(); g.ellipse(x, y, 13, 4, a, 0, TAU); g.fill(); g.strokeStyle = 'rgba(10,20,8,.55)'; g.lineWidth = 1; g.stroke(); } };
  const frame = (w, h) => { g.strokeStyle = '#3a2413'; g.lineWidth = 22; g.strokeRect(0, 0, w, h); g.strokeStyle = '#c9982f'; g.lineWidth = 3; g.strokeRect(12, 12, w - 24, h - 24); };
  on('paint0', (w, h) => { g.fillStyle = '#e6d8a8'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { g.fillStyle = ['#6f9a45', '#9bb65a', '#52803a', '#c2bf62'][i % 4]; g.beginPath(); g.moveTo(0, 70 + i * 21); for (let x = 0; x <= w; x += 16) g.lineTo(x, 70 + i * 21 + Math.sin(x * .03 + i) * 9); g.lineTo(w, h); g.lineTo(0, h); g.fill(); g.strokeStyle = '#2d4a22'; g.lineWidth = 1.5; g.stroke(); } for (let i = 0; i < 7; i++) { const x = 40 + r() * 176, y = 110 + r() * 110; g.fillStyle = '#5a2f1c'; g.fillRect(x, y, 6, 15); g.fillStyle = '#e6c26a'; g.beginPath(); g.moveTo(x - 7, y); g.lineTo(x + 3, y - 10); g.lineTo(x + 13, y); g.fill(); } g.fillStyle = '#4b6b8a'; g.beginPath(); g.moveTo(60, 72); g.lineTo(128, 26); g.lineTo(196, 72); g.fill(); frame(w, h); });
  on('paint1', (w, h) => { g.fillStyle = '#18281a'; g.fillRect(0, 0, w, h); leafy(w, h, 0, ['#2f5a2a', '#48793a', '#6d9a4b', '#1f4322'], 420); for (let i = 0; i < 4; i++) { const x = 55 + (i % 2) * 130, y = 70 + (i >> 1) * 100; g.fillStyle = ['#e8e4d8', '#c23b2a', '#e2b33a', '#5b8fc0'][i]; g.beginPath(); g.ellipse(x, y, 24, 11, -.4, 0, TAU); g.fill(); g.beginPath(); g.arc(x + 22, y - 12, 8, 0, TAU); g.fill(); g.strokeStyle = '#111'; g.stroke(); g.beginPath(); g.moveTo(x - 20, y + 6); g.lineTo(x - 52, y + 30); g.lineTo(x - 28, y + 14); g.fill(); } frame(w, h); });
  on('paint2', (w, h) => { g.fillStyle = '#6b1a14'; g.fillRect(0, 0, w, h); leafy(w, h, 150, ['#7a5a2a', '#a8772e', '#4a3a1e'], 130); g.fillStyle = '#c9982f'; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; g.beginPath(); g.ellipse(128 + Math.cos(a) * 74, 118 + Math.sin(a) * 62, 18, 8, a, 0, TAU); g.fill(); } g.fillStyle = '#b3261e'; g.beginPath(); g.ellipse(128, 120, 60, 48, 0, 0, TAU); g.fill(); for (const s of [-1, 1]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(128 + s * 25, 104, 14, 0, TAU); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(128 + s * 25, 106, 6, 0, TAU); g.fill(); } g.fillStyle = '#fff'; for (let i = -4; i < 4; i++) g.fillRect(130 + i * 9, 140, 7, 12); g.fillStyle = '#1c120c'; g.beginPath(); g.moveTo(106, 160); g.lineTo(150, 160); g.lineTo(128, 212); g.fill(); frame(w, h); });
  on('paint3', (w, h) => { const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#13233f'); k.addColorStop(1, '#39607a'); g.fillStyle = k; g.fillRect(0, 0, w, h); g.fillStyle = '#f3ebc4'; g.beginPath(); g.arc(186, 58, 24, 0, TAU); g.fill(); g.fillStyle = '#0e1712'; for (let i = 0; i < 7; i++) { const z = 74 - i * 9; g.beginPath(); g.moveTo(96 - z, 182 - i * 20); g.lineTo(96, 158 - i * 20); g.lineTo(96 + z, 182 - i * 20); g.fill(); g.fillRect(84, 172 - i * 20, 24, 20); } g.fillRect(40, 182, 112, 60); leafy(w, h, 196, ['#16301f', '#24472c', '#0f2417'], 160); frame(w, h); });
  on('bag', (w, h) => { g.fillStyle = '#b98a4e'; g.fillRect(0, 0, w, h); for (let q = 0; q < 60; q++) for (let k = 0; k < 14; k++) { const a = q / 60 * TAU + (k % 2) * .05, z = 10 + k * 9; g.fillStyle = (q + k) % 2 ? '#d8ae6c' : '#8d6231'; if (k === 8 || k === 9) g.fillStyle = q % 4 < 2 ? '#7a3f1c' : '#e0bd80'; g.beginPath(); g.ellipse(w / 2 + Math.cos(a) * z, h / 2 + Math.sin(a) * z, 5.5, 2 + k * .4, a, 0, TAU); g.fill(); } });
  on('hat', (w, h) => { g.fillStyle = '#c7a462'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.strokeStyle = i % 2 ? '#e6c98b' : '#94703a'; g.lineWidth = 3; g.beginPath(); g.arc(w / 2, h / 2, 4 + i * 4, 0, TAU); g.stroke(); } });
  on('rug', (w, h) => { g.fillStyle = '#7d1518'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d9a63a'; g.lineWidth = 6; g.strokeRect(12, 12, w - 24, h - 24); g.lineWidth = 2; g.strokeRect(24, 24, w - 48, h - 48); for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) { g.fillStyle = (x + y) % 2 ? '#c9982f' : '#a32a22'; g.save(); g.translate(48 + x * 32, 48 + y * 32); g.rotate(.785); g.fillRect(-7, -7, 14, 14); g.restore(); } });
  on('mask', (w, h) => { g.fillStyle = '#8a2a1c'; g.fillRect(0, 0, w, h); g.fillStyle = '#f0e6d2'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(w / 2 + s * 42, 100, 25, 18, 0, 0, TAU); g.fill(); } g.fillStyle = '#111'; for (const s of [-1, 1]) { g.beginPath(); g.arc(w / 2 + s * 42, 102, 10, 0, TAU); g.fill(); } g.fillStyle = '#d9a63a'; g.beginPath(); g.arc(w / 2, 40, 20, 0, TAU); g.fill(); g.fillStyle = '#f7f2e4'; g.fillRect(70, 180, 116, 24); g.strokeStyle = '#3a0d08'; g.lineWidth = 3; for (let i = 0; i < 8; i++) g.strokeRect(70 + i * 14.5, 180, 14.5, 24); });
  sheet = new THREE.CanvasTexture(c); sheet.colorSpace = THREE.SRGBColorSpace; sheet.anisotropy = 8; return sheet;
}
const SWAY = `if(aux.y>0.){vec3 wp=(modelMatrix*vec4(transformed,1.)).xyz;
  #ifdef USE_INSTANCING
  wp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
  #endif
  float f=uTime*1.6+dot(wp,vec3(.7,.5,.6)),g=(.3+sin(f)*.5+sin(f*2.3+1.)*.25)*aux.y*uWind.y;transformed.xz+=uWind.xz*g*.5;transformed.y+=sin(f*1.7)*.06*aux.y*uWind.y;}`;

export const mats = {
  lmPrint: () => { const m = patch(new THREE.MeshStandardMaterial({ vertexColors: true, map: printSheet(), roughness: .8, side: THREE.DoubleSide }), 'lmPrint', { vertex: SWAY, emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*vAux.x*uNight*1.3;' }); return m; },
  lmMural: () => { const m = patch(new THREE.MeshStandardMaterial({ map: muralTexture(), alphaTest: .5, roughness: .93, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'lmMural', { emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*vAux.x*uNight*.35;' }); m.userData.cast = false; return m; },
  lmLeaf: () => patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, side: THREE.DoubleSide }), 'lmLeaf', { vertex: SWAY, fragmentPars: `float lh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
        float ln(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(lh(i),lh(i+vec2(1,0)),f.x),mix(lh(i+vec2(0,1)),lh(i+vec2(1,1)),f.x),f.y);}`,
    color: 'if(vAux.z>.9){float a=ln(vWorld.xz*13.)*.45+ln(vWorld.xz*34.)*.55,b=ln(vWorld.xz*.55),d=ln(vWorld.xz*2.3);diffuseColor.rgb*=(.42+.8*a)*(.8+.35*d);diffuseColor.rgb*=mix(vec3(1.),vec3(1.3,1.02,.62),b*b*.8);}', // mown grass
    rough: 'if(vAux.z>.9)roughnessFactor=1.;', normal: 'normal=normalize(mix(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz,.45));', emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*(.05*(1.-uNight)+vAux.x*uNight*.6);' }),
  // Same stone, brick and gold, but floodlit in the evening: aux.x = how much light falls on it, from lamps standing low in front.
  lmLit: ctx => { const m = stone.stone(ctx), f = m.onBeforeCompile; m.onBeforeCompile = sh => { f(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight+=lmFlood;\n#include <opaque_fragment>').replace(/totalEmissiveRadiance\s*\+=\s*vAux\.x[^;]*;/, ''); sh.fragmentShader = sh.fragmentShader.replace('vec3 outgoingLight', `vec3 lmN=normalize((vec4(normal,0.)*viewMatrix).xyz);float lmD=.22+.95*abs(dot(lmN,normalize(vec3(uFront.x,-.32,uFront.y))))+.3*abs(dot(lmN,normalize(vec3(uFront.x+uFront.y*1.4,.1,uFront.y-uFront.x*1.4))));vec3 lmC=mix(vec3(dot(diffuseColor.rgb,vec3(.35,.5,.15))),diffuseColor.rgb,.74);vec3 lmFlood=(lmC*vec3(1.,.74,.44)*lmD+vec3(.6,.36,.08)*metalnessFactor*.35)*vAux.x*uNight*3.4;vec3 outgoingLight`); sh.uniforms.uFront = { value: new THREE.Vector2(-.3457, .9383) }; sh.fragmentShader = 'uniform vec2 uFront;\n' + sh.fragmentShader; }; const k = m.customProgramCacheKey(); m.customProgramCacheKey = () => k + '-lit'; return m; },
  // --- sunken water
  lmPit: ctx => { const m = stone.stone(ctx); m.userData.order = -.5; return m; },
  lmLid: () => { const m = new THREE.MeshBasicMaterial({ colorWrite: false }); m.userData.order = -.4; m.userData.cast = false; m.userData.receive = false; return m; },
  lmLotus: () => { const m = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, side: THREE.DoubleSide }), 'lmLotus', { vertex: SWAY,
    color: 'float ve=abs(fract(vLu.x)-.5)*2.;diffuseColor.rgb*=mix(1.,mix(.78,1.12,smoothstep(.0,.35,1.-ve)),step(.01,vLu.y))*mix(1.12,.92,vLu.y);', vertexPars: 'varying vec2 vLu;', fragmentPars: 'varying vec2 vLu;',
    normal: 'normal=normalize(mix(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz,.4));', emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*.05*(1.-uNight);' }); const f = m.onBeforeCompile; m.onBeforeCompile = sh => { f(sh); sh.vertexShader = sh.vertexShader.replace('vAux=aux;', 'vAux=aux;vLu=uv;'); }; m.userData.order = -.45; return m; },
  // Still dark water that mirrors the sky, the trees and the temple gate. The mirror is worked out in the shader: the reflected ray is tested against the gate's upright plane.
  lmPond: ctx => {
    const s = ctx.world?.site('saraswati') || { x: 0, z: 0, rot: 0, y: 0 }, c = Math.cos(s.rot), n = Math.sin(s.rot), gz = -3;
    const m = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .12, envMapIntensity: .15 }), 'lmPond', {
      fragmentPars: `float ph(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
        float pn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ph(i),ph(i+vec2(1,0)),f.x),mix(ph(i+vec2(0,1)),ph(i+vec2(1,1)),f.x),f.y);}`,
      color: 'diffuseColor.rgb*=.7+.6*pn(vWorld.xz*.7);',
      emissive: `vec2 w1=vWorld.xz*2.2+uTime*vec2(.12,.08),w2=vWorld.xz*5.+uTime*vec2(-.1,.14);vec3 pN=normalize(vec3((pn(w1)-.5)*.035+(pn(w2)-.5)*.02,1.,(pn(w1+17.)-.5)*.035+(pn(w2+9.)-.5)*.02));
        vec3 pV=normalize(vWorld-uCam),pR=reflect(pV,pN);pR.y=abs(pR.y);
        #ifdef USE_FOG
        vec3 hz=fogColor;
        #else
        vec3 hz=vec3(.45,.58,.68);
        #endif
        vec3 sky=mix(hz,hz*vec3(.42,.62,.95),smoothstep(0.,.75,pR.y)),rf=sky;float lm=dot(hz,vec3(.3,.5,.2));
        float dn=dot(pR.xz,uGate.zw),tt=dot(uGate.xy-vWorld.xz,uGate.zw)/dn;
        vec2 hp=vWorld.xz+pR.xz*(tt>0.?tt:14./max(.05,length(pR.xz)));float side=dot(hp-uGate.xy,vec2(uGate.w,-uGate.z)),hh=pR.y*(tt>0.?tt:14./max(.05,length(pR.xz)));
        float tree=5.5+5.*pn(vec2(side*.16,3.))+2.*pn(vec2(side*.9,7.))+(tt>0.?abs(side)*.06:0.);
        rf=mix(vec3(.05,.09,.025)*(.7+.8*pn(vec2(side,hh)*1.6))*lm*1.6,rf,smoothstep(-.5,.5,hh-tree));
        if(tt>0.){float a=abs(side),st=floor(max(0.,hh-7.4)/1.05),gw=hh<7.4?(a<2.6?2.6:hh<4.2?6.1:hh<5.9?4.6:2.6):2.6-st*.46;
          if(hh<2.9&&a<19.)rf=vec3(.27,.115,.065)*lm*1.5;if(a<gw&&hh<13.2)rf=mix(vec3(.33,.12,.06),vec3(.30,.28,.24),step(.55,fract(hh*1.05)))*lm*1.6;if(a<.8&&hh>1.7&&hh<4.9)rf=vec3(.75,.42,.08)*lm*1.5;}
        float fr=.16+.84*pow(1.-max(0.,dot(-pV,pN)),3.);totalEmissiveRadiance+=rf*fr*vec3(.62,.74,.72);`,
    }, { uGate: { value: new THREE.Vector4(s.x + gz * n, s.z + gz * c, n, c) } });
    m.userData.order = -.5; m.userData.cast = false; return m;
  },
  ...o.mats,
};
