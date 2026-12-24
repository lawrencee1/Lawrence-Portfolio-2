// Materials for the outer landmarks (lib/outer_*.js): weathered stone that also plays bark, shingles and wood, leaf cards, lettered signs, pool water, gilding.
import * as THREE from 'three';
import { patch } from '../uniforms.js';
import { fbm } from '../lib/tex.js';
import { rng } from '../world.js';
import { SIGNS } from '../lib/outer_signs.js';
import { CELL } from '../lib/outer_tree.js';
let noiseT; // four tileable noises in one small picture: broad, fine, streaks, pits
const noise = () => { if (noiseT) return noiseT; const n = 256, a = fbm(n, 4, 5, 3), b = fbm(n, 24, 3, 7), c = fbm(n, 10, 4, 11), e = fbm(n, 48, 2, 5), d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; d[i * 4 + 2] = c[i] * 255; d[i * 4 + 3] = e[i] * 255; } noiseT = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); noiseT.wrapS = noiseT.wrapT = THREE.RepeatWrapping; noiseT.generateMipmaps = true; noiseT.minFilter = THREE.LinearMipmapLinearFilter; noiseT.magFilter = THREE.LinearFilter; noiseT.anisotropy = 4; noiseT.needsUpdate = true; return noiseT; };
const STONE = {
  vertexPars: 'varying vec3 vWN;varying vec2 vTex;',
  vertex: 'vWN=objectNormal;\n#ifdef USE_INSTANCING\nvWN=mat3(instanceMatrix)*vWN;\n#endif\nvWN=mat3(modelMatrix)*vWN;vTex=uv;',
  fragmentPars: `varying vec3 vWN;varying vec2 vTex;
    vec4 tri(float s){vec3 w=pow(abs(normalize(vWN)),vec3(4.));w/=w.x+w.y+w.z;return texture2D(tNoise,vWorld.zy*s)*w.x+texture2D(tNoise,vWorld.xz*s)*w.y+texture2D(tNoise,vWorld.xy*s)*w.z;}
    float h11(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
    float oH;`,
  // aux.z picks the surface: 0 carved stone, 40 stone blocks, 80 plaster, 120 wooden shingles, 160 checked cloth, 200 planks, 250 bark
  color: `float kd=vAux.z*255.;vec4 a1=tri(.33),a2=tri(.071);float fade=1.-smoothstep(.02,.12,max(fwidth(vTex.x),fwidth(vTex.y)));vec3 base=diffuseColor.rgb;oH=a1.g*.6+a1.a*.4;
    float mossy=vAux.w,rise=normalize(vWN).y;
    if(kd<20.){base*=.62+.62*a1.r+.28*(a1.a-.5);base*=1.-.35*smoothstep(.55,.72,a1.b)*(1.-rise*.5);}
    else if(kd<60.){vec2 q=vTex/vec2(.62,.31);q.x+=step(1.,mod(q.y,2.))*.5+h11(vec2(floor(q.y),3.))*.2;vec2 c=floor(q),f=fract(q);float e=min(min(f.x,1.-f.x)*.62,min(f.y,1.-f.y)*.31),j=smoothstep(.004,.022,e);float t=h11(c);base*=mix(.93,(.76+.42*t),fade);base*=.68+.55*a1.r;base*=mix(1.,mix(.42,1.,j),fade);oH=mix(oH,j*.8+a1.g*.2,fade);mossy+=(1.-j)*.25*fade*step(.05,mossy);}
    else if(kd<100.){float st=texture2D(tNoise,vec2((vWorld.x+vWorld.z)*.45,vWorld.y*.045)).b;base*=.86+.2*a1.r;base=mix(base,base*vec3(.55,.55,.48),smoothstep(.5,.8,st)*.5*(.4+mossy));}
    else if(kd<140.){vec2 q=vTex/vec2(.17,.24);float r=floor(q.y);q.x+=h11(vec2(r,7.))*1.;vec2 c=floor(q),f=fract(q);float t=h11(c);float j=smoothstep(0.,.1,min(f.x,1.-f.x))*smoothstep(0.,.16,f.y);base*=mix(.9,(.62+.6*t)*mix(.45,1.,j),fade);base*=.75+.45*a2.r;oH=mix(oH,j*.6+f.y*-.35+.3,fade);}
    else if(kd<180.){vec2 q=floor(vTex/.085);float k=mod(q.x+q.y,2.);base=mix(vec3(.02),vec3(.74),k);base*=.8+.3*a1.g;base=mix(base,vec3(.3),(1.-fade)*.6);mossy*=.2;}
    else if(kd<230.){vec4 g=texture2D(tNoise,vec2(vTex.x*1.1+vTex.y*.03,vTex.y*.09));base*=.6+.75*g.b;base*=.85+.3*a2.r;}
    else{vec4 g=texture2D(tNoise,vec2(vTex.x*.42,vTex.y*.07)),g2=texture2D(tNoise,vec2(vTex.x*1.4,vTex.y*.21));float br=g.b*.55+g2.b*.6;base*=.16+1.6*br*br+.42*br;base*=.75+.5*a2.g;oH=g.b*.6+g2.b*.6;mossy*=.9;}
    float ms=smoothstep(.52,.74,a2.r*.55+a1.g*.4+rise*.1+mossy*.42-.15)*step(.02,mossy);vec3 mc=mix(vec3(.022,.034,.01),vec3(.072,.084,.027),a1.a*.8+a2.g*.5-.15);
    base=mix(base,base*vec3(.5,.52,.46),smoothstep(.45,.75,a1.b*.7+mossy*.3)*.55*step(.02,mossy));base=mix(base,mc,ms*.9);base*=1.-.28*uWet;diffuseColor.rgb=base;`,
  normal: `{float hg=oH*.032*(1.-smoothstep(8.,45.,length(vViewPosition)));vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);vec3 gr=sign(dt)*(dFdx(hg)*r1+dFdy(hg)*r2);normal=normalize(abs(dt)*normal-gr);}`,
  rough: 'roughnessFactor=mix(roughnessFactor,.42,uWet*.7);',
  emissive: 'totalEmissiveRadiance+=vColor.rgb*vAux.x*(uNight*2.4+.05);',
};
// ---- leaf sheet: 4 x 4 cells of 256 px, drawn once. Transparent pixels keep a leaf colour so edges do not turn dark in the distance.
function leafSheet() {
  const S = 1024, n = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }), r = rng(77), P = (a, b) => a + r() * (b - a);
  const cell = (i, draw) => { g.save(); g.beginPath(); g.rect((i % 4) * n + 2, (i >> 2) * n + 2, n - 4, n - 4); g.clip(); g.translate((i % 4) * n, (i >> 2) * n); draw(); g.restore(); };
  const leaf = (x, y, a, l, w, col, vein) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .35, -w, l, 0); g.quadraticCurveTo(l * .35, w, 0, 0); g.fill(); if (vein) { g.strokeStyle = vein; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(l * .9, 0); g.stroke(); } g.restore(); };
  const green = (h, s, l) => `hsl(${h + P(-9, 9)},${s + P(-8, 8)}%,${Math.max(5, l + P(-7, 8))}%)`;
  for (const [i, cnt] of [[CELL.leafA, 210], [CELL.leafB, 260]]) cell(i, () => { for (let k = 0; k < cnt; k++) { const a = P(0, 6.3), d = Math.sqrt(r()) * 104, dep = k / cnt; leaf(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, a + P(-1.1, 1.1), P(22, 40), P(7, 12), green(90, 40, 10 + dep * 23), dep > .6 ? 'rgba(200,220,140,.25)' : null); } });
  cell(CELL.dense, () => { g.fillStyle = 'hsl(94,40%,12%)'; g.fillRect(0, 0, n, n); for (let k = 0; k < 520; k++) leaf(P(-10, 266), P(-10, 266), P(0, 6.3), P(18, 34), P(6, 10), green(90, 40, 13 + k / 520 * 19)); });
  cell(CELL.fern, () => { for (let k = 0; k < 11; k++) { const a = -Math.PI / 2 + (k - 5) * .3 + P(-.06, .06), L = P(95, 122); for (let q = 6; q < 42; q++) { const t = q / 42, x = 128 + Math.cos(a) * L * t, y = 226 + Math.sin(a) * L * t * 1.55 + t * t * Math.abs(k - 5) * 16, w = 24 * Math.sin(Math.min(1, t * 1.5 + .1) * Math.PI * .72) * (1.15 - t); for (const s of [-1, 1]) leaf(x, y, a + s * 1.15, w, 2.6, green(92, 46, 17 + t * 15)); } } });
  cell(CELL.roots, () => { for (let k = 0; k < 44; k++) { let x = P(4, 252); const w = P(1.2, 4) * (k % 9 ? 1 : 1.9), L = 40 + 216 * Math.pow(r(), .75); g.strokeStyle = `hsl(${P(22, 36)},${P(10, 20)}%,${P(14, 32)}%)`; g.lineWidth = w; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= L; y += 16) { x += P(-2.6, 2.6); g.lineTo(x, y); } g.stroke(); if (r() < .7) { g.lineWidth = 1; for (let q = 0; q < 5; q++) { g.beginPath(); g.moveTo(x, L - 3); g.lineTo(x + P(-9, 9), L + P(6, 26)); g.stroke(); } } } });
  cell(CELL.vine, () => { for (let k = 0; k < 15; k++) { let x = 10 + k * 17 + P(-5, 5); const L = P(120, 252); g.strokeStyle = 'hsl(80,26%,18%)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, 0); const pts = []; for (let y = 0; y < L; y += 9) { x += P(-2, 2); g.lineTo(x, y); pts.push([x, y]); } g.stroke(); for (const [a, b] of pts) for (const s of [-1, 1]) if (r() < .85) leaf(a, b, Math.PI / 2 + s * P(.4, 1.3), P(10, 19), P(4, 7), green(94, 44, 20)); } });
  cell(CELL.broad, () => { for (let k = 0; k < 9; k++) { const a = -Math.PI / 2 + (k - 4) * .36 + P(-.08, .08), L = P(80, 128), x = 128 + Math.cos(a) * L, y = 236 + Math.sin(a) * L * 1.2; g.strokeStyle = 'hsl(88,34%,20%)'; g.lineWidth = 3; g.beginPath(); g.moveTo(128, 240); g.quadraticCurveTo(128 + Math.cos(a) * L * .4, 240 + Math.sin(a) * L * .9, x, y); g.stroke(); leaf(x - Math.cos(a) * 26, y - Math.sin(a) * 26, a + P(-.4, .4), P(74, 96), P(28, 38), green(104, 44, 20), 'rgba(190,220,130,.4)'); } });
  cell(CELL.grass, () => { for (let k = 0; k < 150; k++) { const x = P(40, 216), a = -Math.PI / 2 + (x - 128) / 150 + P(-.28, .28), L = P(70, 215); g.strokeStyle = green(82, 42, 24); g.lineWidth = P(2, 4.4); g.beginPath(); g.moveTo(x, 254); g.quadraticCurveTo(x + Math.cos(a) * L * .4, 254 + Math.sin(a) * L * .7, x + Math.cos(a) * L * 1.1, 254 + Math.sin(a) * L); g.stroke(); } });
  cell(CELL.flower, () => { for (let k = 0; k < 70; k++) { const a = P(0, 6.3), d = Math.sqrt(r()) * 96; leaf(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, a, P(40, 58), P(9, 14), green(100, 40, 20)); } for (let k = 0; k < 15; k++) { const x = P(40, 216), y = P(40, 216); for (let p = 0; p < 5; p++) leaf(x, y, p * 1.257 + k, 17, 8, '#f6f0dc'); g.fillStyle = '#e8b93c'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); } });
  const im = g.getImageData(0, 0, S, S), d = im.data, avg = []; for (let q = 0; q < 16; q++) { let a = 0, b = 0, e = 0, w = 0; for (let y = 0; y < n; y += 2) for (let x = 0; x < n; x += 2) { const i = (((q >> 2) * n + y) * S + (q % 4) * n + x) * 4; if (d[i + 3] > 128) { a += d[i]; b += d[i + 1]; e += d[i + 2]; w++; } } avg.push(w ? [a / w, b / w, e / w] : [40, 60, 24]); }
  const o = new Uint8Array(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, k = ((S - 1 - y) * S + x) * 4, q = avg[(y / n | 0) * 4 + (x / n | 0)], al = d[i + 3]; for (let j = 0; j < 3; j++) o[k + j] = al > 100 ? d[i + j] : q[j]; o[k + 3] = al; }
  const t = new THREE.DataTexture(o, S, S, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
function signSheet() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'), r = rng(5), look = { wood: ['#4a2f1b', '#f3e3bd', '#7a5531'], green: ['#23452f', '#f0ead6', '#c9982f'], stone: ['#4d4b45', '#e6c872', '#8d887b'], paper: ['#f2ead2', '#3a2a1c', '#a2332a'], dark: ['#231a1a', '#f3e9d6', '#c9982f'] };
  for (const s of Object.values(SIGNS)) { const [bg, fg, ln] = look[s.style]; g.save(); g.beginPath(); g.rect(s.x, s.y, s.w, s.h); g.clip(); g.translate(s.x, s.y); g.fillStyle = bg; g.fillRect(0, 0, s.w, s.h);
    for (let i = 0; i < s.w * s.h / 160; i++) { g.globalAlpha = .07; g.fillStyle = r() < .5 ? '#000' : '#fff'; if (s.style === 'wood') g.fillRect(r() * s.w - 40, r() * s.h, 40 + r() * 120, 1.4); else g.fillRect(r() * s.w, r() * s.h, 3 + r() * 7, 2 + r() * 5); } g.globalAlpha = 1;
    g.strokeStyle = ln; g.lineWidth = Math.max(2, s.h * .025); g.strokeRect(s.h * .05, s.h * .05, s.w - s.h * .1, s.h - s.h * .1);
    const tot = s.lines.reduce((a, l) => a + l[1] * 1.22, 0); let y = (s.h - tot) / 2; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const [t, z, col, f] of s.lines) { g.font = `${f === 'it' ? 'italic 500' : '700'} ${z}px Georgia, 'Times New Roman', serif`; const w = g.measureText(t).width, k = Math.min(1, (s.w - s.h * .16 - 12) / (w || 1)); g.save(); g.translate(s.w / 2, y + z * .61); g.scale(k, 1); g.fillStyle = 'rgba(0,0,0,.35)'; if (s.style !== 'paper') g.fillText(t, 1.5, 2); g.fillStyle = col || fg; g.fillText(t, 0, 0); g.restore(); y += z * 1.22; } g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** Shaded leaves pick up far too much blue from the sky: hold blue under green on anything leafy. */
const green = m => { const f = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { f(sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'if(diffuseColor.g>diffuseColor.r*1.04&&diffuseColor.g>diffuseColor.b*1.25)outgoingLight.b=min(outgoingLight.b,outgoingLight.g*.55);else if(diffuseColor.r>diffuseColor.b*1.25)outgoingLight.b=min(outgoingLight.b,outgoingLight.g*.84);\n#include <opaque_fragment>'); }; return m; };
export const mats = {
  oStone: () => patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .93 }), 'oStone', STONE, { tNoise: { value: noise() } }),
  oLeaf: () => green(patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, map: leafSheet(), alphaTest: .42, side: THREE.DoubleSide }), 'oLeaf', {
    vertex: `{vec3 wp=(modelMatrix*vec4(transformed,1.)).xyz;float w=aux.y*uWind.y;transformed.x+=w*(sin(uTime*1.7+wp.x*.35+wp.z*.2)*.22+sin(uTime*4.1+wp.z*1.3+wp.y)*.05)*(.4+uWind.x);transformed.z+=w*(cos(uTime*1.4+wp.z*.3+wp.y*.15)*.18+sin(uTime*3.7+wp.x*1.6)*.05);}`,
    color: `{vec2 dx=dFdx(vMapUv)*1024.,dy=dFdy(vMapUv)*1024.;float l=.5*log2(max(max(dot(dx,dx),dot(dy,dy)),1.));diffuseColor.a*=1.+l*.28;diffuseColor.rgb*=vec3(1.04,1.,.55)*(1.-.15*uWet);}`,
    normal: 'normal=normalize(vNormal);', rough: 'roughnessFactor=mix(roughnessFactor,.4,uWet*.6);',
    emissive: `{vec3 vd=normalize(uCam-vWorld);float b=pow(max(0.,dot(vd,-normalize(uSunDir))),3.);totalEmissiveRadiance+=diffuseColor.rgb*(b*.5+.03)*uSunColor*(1.-uNight)*vAux.w;}` })),
  oSign: () => patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, map: signSheet() }), 'oSign', { emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*vAux.x*uNight*1.6;' }),
  oWater: () => patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .2, metalness: 0 }), 'oWater', { normal: `{vec2 a=texture2D(tNoise,vWorld.xz*.21+uTime*vec2(.021,.013)).rg,b=texture2D(tNoise,vWorld.zx*.33-uTime*vec2(.017,.024)).rg;vec3 wn=normalize(vec3((a.x-.5+b.y-.5)*.16,1.,(a.y-.5+b.x-.5)*.16));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}` }, { tNoise: { value: noise() } }),
  oGold: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38, metalness: .55 }),
};
