// Stone, brick, carved wood, gold, palm fibre and cloth: one shader for all of them, so a whole temple is one or two draw calls.
// Which surface a face gets is written in aux.w (see S in lib/kit_core.js); 0 means the material's own default. aux.x = glow at night, aux.y = sway (cloth) or freshly swept and cleaned (stone), aux.z = random.
// Vertex colour always tints. UVs are metres, with v = height above the piece's own ground on upright faces: the shader uses that to grow moss and splash dirt near the ground.
import * as THREE from 'three';
import { patch } from '../uniforms.js'; import { layers } from './stone_tex.js';
const S = { paras: 0, brick: 1, carved: 2, band: 3, wood: 4, prada: 5, gold: 6, poleng: 7, fibre: 8, slab: 9, weave: 10, relief: 11, grain: 12, karang: 13 };
const PARS = `
uniform mediump sampler2DArray uCol;uniform mediump sampler2DArray uRel;varying vec2 vQ;
const float TEX[14]=float[14](0.,1.,2.,3.,4.,5.,6.,7.,8.,9.,10.,2.,11.,12.);            // relief (carved wood) shares the carved picture
const float SCALE[14]=float[14](.5,1.,1.15,1.,1.4,1.7,2.,1.9,.9,.42,1.2,2.,1.,1.);     // tiles per metre
const float AGE[14]=float[14](1.,.8,1.,1.,.12,.1,0.,.25,.28,.75,.12,.1,.85,.8);         // how much moss and black weathering
const float BUMP[14]=float[14](.8,1.,1.,1.,.7,.8,.35,.0,1.,.9,.7,1.,.9,1.);
int kL;vec4 kR;float kMoss;
vec3 kBump(vec3 N,vec3 p,vec2 q,vec2 m){vec3 a=dFdx(p),b=dFdy(p);vec2 c=dFdx(q),d=dFdy(q);vec3 e=cross(b,N),f=cross(N,a),T=e*c.x+f*d.x,B=e*c.y+f*d.y;float s=max(dot(T,T),dot(B,B));return s<1e-12?N:normalize(N+(T*m.x+B*m.y)*inversesqrt(s));}`;
const COLOR = `
kL=int(floor(vAux.w*255.+.5));if(kL==0||kL>13)kL=int(uBase);
vec2 kq=vQ*SCALE[kL];vec4 kC=texture(uCol,vec3(kq,TEX[kL]));kR=texture(uRel,vec3(kq,TEX[kL]));
vec3 kN=normalize((vec4(normalize(vNormal),0.)*viewMatrix).xyz);
vec4 n1=texture2D(uNz,vQ*.19+vWorld.xz*.021),n2=texture2D(uNz,vQ*1.1+vec2(.37,.11));float streak=texture2D(uNz,vec2(vQ.x*1.3+vWorld.x*.05,vQ.y*.11)).a;
float up=smoothstep(.25,.9,kN.y),flat_=smoothstep(.5,.8,abs(kN.y)),low=kL==3||kL==13?0.:(1.-smoothstep(.05,.75,vQ.y))*(1.-flat_),age=AGE[kL]*uAge*(1.-vAux.y);
diffuseColor.rgb*=kC.rgb*1.25;
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.43,.095)*(.8+.5*n2.g)*(.55+.6*kR.b),kC.a);
kMoss=smoothstep(.56,.8,n1.r*.62+n2.g*.3+up*.2+low*.2+(1.-kR.b)*.1)*age;
float soot=smoothstep(.46,.86,streak*.62+n1.b*.42+up*.1-low*.08)*age;
diffuseColor.rgb*=mix(vec3(1.),vec3(.42,.42,.38),soot*.6);
diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.058,.064,.040),vec3(.078,.094,.034),up*.7+n2.r*.35)*(.7+.7*n2.b),kMoss*.72);
diffuseColor.rgb*=mix(1.,.55+.45*kR.b,step(.5,BUMP[kL]))*mix(1.,.7,smoothstep(.1,.9,-kN.y))*mix(vec3(1.),vec3(.8,.76,.7),low*.5*AGE[kL]);
diffuseColor.rgb*=1.-.35*uWet*(.4+.6*up)*step(.01,AGE[kL]);`;
const make = (base, { age = 1, side = THREE.FrontSide, sway = false, order = 0 } = {}) => ctx => {
  const t = layers(ctx.quality?.level === 'low' ? 256 : 512), m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, metalness: 0, side });
  patch(m, `keliling-stone${sway ? '-cloth' : ''}`, {
    vertexPars: 'varying vec2 vQ;',
    vertex: `vQ=uv;${sway ? `if(aux.y>0.){vec3 wp=(modelMatrix*vec4(transformed,1.)).xyz;
      #ifdef USE_INSTANCING
      wp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      #endif
      float f=uTime*1.9+aux.z*6.28+dot(wp,vec3(.9,.7,.9)),g=(.35+sin(f)*.45+sin(f*2.7+1.)*.2)*aux.y*uWind.y;transformed.xz+=uWind.xz*g;transformed.y-=abs(g)*.12;}` : ''}`,
    fragmentPars: PARS, color: COLOR,
    rough: `roughnessFactor=mix(kR.a,1.,kMoss*.6);roughnessFactor=mix(roughnessFactor,.32,kC.a);roughnessFactor=mix(roughnessFactor,.34,uWet*(.3+.7*up)*(1.-kMoss*.5));`,
    normal: `metalnessFactor=kC.a*.45;if(BUMP[kL]>0.)normal=kBump(normal,-vViewPosition,vQ,(kR.rg*2.-1.)*BUMP[kL]);`,
    emissive: `totalEmissiveRadiance+=vAux.x*uNight*vec3(1.,.55,.2)*(.4+.6*kR.b)*1.6;`,
  }, { uNz: { value: t.noise }, uBase: { value: base }, uAge: { value: age } });
  const f = m.onBeforeCompile; m.onBeforeCompile = sh => { f(sh); sh.uniforms.uCol = { value: t.col }; sh.uniforms.uRel = { value: t.rel }; }; // patch() only declares 2D pictures
  if (order) m.userData.order = order; return m;
};
/** Gilded names on the stone boards at the temple gates: one row per temple of this tile, in the order of W.sites. */
function templeSign(ctx, node) {
  const all = !ctx.world || !node ? [] : ctx.world.sites.filter(s => s.kind === 'temple' && s.x >= node.x && s.x < node.x + node.size && s.z >= node.z && s.z < node.z + node.size), c = document.createElement('canvas'), n = Math.max(1, all.length), H = 192; c.width = 512; c.height = H * n; const g = c.getContext('2d');
  g.fillStyle = '#45423c'; g.fillRect(0, 0, 512, H * n); g.textAlign = 'center'; g.textBaseline = 'middle';
  all.forEach((s, i) => { const y = i * H, words = s.name.replace(/\s*,\s*/g, ' ').toUpperCase().split(' '), rows = []; g.strokeStyle = '#a07a34'; g.lineWidth = 3; g.strokeRect(12, y + 12, 488, H - 24); g.lineWidth = 1; g.strokeRect(19, y + 19, 474, H - 38);
    let line = ''; for (const w of words) { if ((line + ' ' + w).trim().length > 17 && line) { rows.push(line); line = w; } else line = (line + ' ' + w).trim(); } rows.push(line); const size = Math.min(52, 128 / rows.length); rows.forEach((t, k) => { g.font = `600 ${size}px Georgia, 'Times New Roman', serif`; const f = Math.min(1, 440 / g.measureText(t).width), yy = y + H / 2 + (k - (rows.length - 1) / 2) * size * 1.12; g.save(); g.translate(256, yy); g.scale(f, 1); g.fillStyle = '#1e1b16'; g.fillText(t, 2, 3); g.fillStyle = '#d9aa48'; g.fillText(t, 0, 0); g.restore(); }); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.MeshStandardMaterial({ map: t, roughness: .6, metalness: .1 }); m.userData.dispose = () => t.dispose(); m.userData.cast = false; return m;
}
templeSign.perTile = true;
export const mats = {
  templeSign,
  stone: make(S.paras), brick: make(S.brick), carved: make(S.carved), wood: make(S.wood), gold: make(S.gold), prada: make(S.prada), poleng: make(S.poleng, { side: THREE.DoubleSide, sway: true }),
  ijuk: make(S.fibre), thatch: make(S.fibre), paving: make(S.slab), cloth: make(S.weave, { side: THREE.DoubleSide, sway: true }),
};
