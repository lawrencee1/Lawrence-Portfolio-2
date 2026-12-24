// Materials for fields: plots (paddy), grass banks (bund), plant cards (fieldGrass: rice, ridge grass, verges), running water (flow), far plots (fieldFar), lawns (turf), flags (fieldCloth) and small props.
import * as THREE from 'three';
import { patch } from '../uniforms.js';
import { rng } from '../world.js';
// Horizon colour, read live from the scene's fog so the water always matches the sky.
let CTX; const FALL = new THREE.Color(.62, .74, .85), HOR = { get value() { const s = CTX?.scene; return s?.fog?.color || (s?.background?.isColor ? s.background : FALL); } };
/** Rolling gusts, about -1..1. The plots, the cards and the ridge grass all use the same wave, so they move together. */
const WAVE = `float wv(vec2 p){vec2 d=normalize(uWind.xz+1e-4);float a=dot(p,d),b=dot(p,vec2(-d.y,d.x)),n=sin(b*.11+a*.05)*1.3+sin(b*.043-uTime*.2)*1.7;return (sin(a*.34-uTime*1.7+n)+.45*sin(a*.93-uTime*3.1+n*1.7+b*.3))*.69*(.45+uWind.y);}`;
const NOISE = `float fh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float fn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(fh(i),fh(i+vec2(1,0)),f.x),mix(fh(i+vec2(0,1)),fh(i+vec2(1,1)),f.x),f.y);}`;
const SKY = `vec3 skyR(vec3 r){vec3 z=uHor*vec3(.42,.62,.9);return mix(z,uHor,pow(1.-clamp(r.y,0.,1.),3.));}`;
const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, envMapIntensity: .25, ...o });
// ---------------------------------------------------------------- plant atlas: 9 rows drawn in greys (128 = the plant's own colour), white = flowers, seed heads and grain
const BANDS = 9, AW = 1024, AH = 128;
function atlas() {
  const big = 2, W = AW * big, H = AH * big, data = new Uint8Array(AW * AH * BANDS * 4), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true });
  const s = document.createElement('canvas'); s.width = AW; s.height = AH; const sg = s.getContext('2d', { willReadFrequently: true });
  const wrap = (f) => { for (const o of [-W, 0, W]) { g.save(); g.translate(o, 0); f(); g.restore(); } };
  // a leaf: from x at the foot up to height h (0..1), bending sideways by lean, width in pixels
  const leaf = (x, h, lean, w, v, droop = 0) => { const top = H - h * H * .93, tx = x + lean, mx = x + lean * .25, my = H - h * H * .6; g.fillStyle = `rgb(${v},${v},${v})`; wrap(() => { g.beginPath(); g.moveTo(x - w / 2, H); g.quadraticCurveTo(mx - w / 2, my, tx, top + droop); g.quadraticCurveTo(mx + w / 2, my, x + w / 2, H); g.fill(); }); };
  const stroke = (pts, w, v) => { g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = w; g.lineCap = 'round'; wrap(() => { g.beginPath(); g.moveTo(...pts[0]); g.quadraticCurveTo(...pts[1], ...pts[2]); g.stroke(); }); };
  const tuft = (R, x, n, h, spread, w, lo, hi) => { for (let i = 0; i < n; i++) { const q = (R() - .5) * 2; leaf(x + q * spread * .18, h * (.6 + R() * .4) * (1 - Math.abs(q) * .25), q * spread + (R() - .5) * 8, w * (.7 + R() * .6), lo + (hi - lo) * R()); } };
  const seedHead = (R, x, b, y, len, wide, lo) => { for (let j = 0; j < 40; j++) { const t = j / 40, px = x + b * (.55 + t * .45), py = y + len * (1 - t) ** 1.3, k = wide * Math.sin(Math.PI * Math.min(1, t * .9 + .12)); stroke([[px, py], [px + (R() - .5) * k, py - 3], [px + (R() - .5) * k * 2 + b * .05, py - 5 - R() * 6]], 2.4, lo + R() * (255 - lo) | 0); } };
  const draw = [ // x is in millimetres (the row repeats every 2 m), heights are fractions of the card
    R => { for (let i = 0; i < 8; i++) tuft(R, (i + .5 + (R() - .5) * .25) * W / 8, 10, .98, 62, 8, 95, 150); }, // 0 seedlings, a clump every 25 cm
    R => { for (let k = 0; k < 2; k++) for (let i = 0; i < 12; i++) tuft(R, (i + k * .5 + R() * .3) * W / 12, 18, k ? 1 : .85, 125, 9, k ? 105 : 70, k ? 158 : 110); }, // 1 young
    R => { for (let k = 0; k < 3; k++) for (let i = 0; i < 14; i++) tuft(R, (i + k * .33 + R() * .3) * W / 14, 20, .8 + k * .1, 150, 10, 58 + k * 25, 100 + k * 30); }, // 2 deep green
    R => { for (let k = 0; k < 3; k++) for (let i = 0; i < 14; i++) tuft(R, (i + k * .33 + R() * .3) * W / 14, 15, .74 + k * .08, 140, 9, 62 + k * 22, 100 + k * 26); // 3 ripe, with bent ears of grain
      for (let i = 0; i < 100; i++) { const x = R() * W, h = .74 + R() * .22, d = R() < .5 ? -1 : 1, y = H - h * H, l = 46 + R() * 46; stroke([[x, H * .5], [x + d * 4, y], [x + d * l * .6, y + 4]], 2.4, 125); for (let j = 0; j < 12; j++) { const t = j / 12, px = x + d * l * (.3 + t * .8), py = y + 3 + t * t * 38, v = 196 + R() * 59 | 0; g.fillStyle = `rgb(${v},${v},${v})`; wrap(() => { g.beginPath(); g.ellipse(px + (R() - .5) * 9, py + (R() - .5) * 5, 6, 2.6, d * (.4 + t * .6), 0, 7); g.fill(); }); } } },
    R => { for (let i = 0; i < 260; i++) { const x = (Math.floor(R() * 14) + .5 + (R() - .5) * .5) * W / 14, h = .5 + R() * .48; stroke([[x, H], [x + (R() - .5) * 12, H - h * H * .5], [x + (R() - .5) * 50, H - h * H]], 4.4, 95 + R() * 70 | 0); } }, // 4 stubble
    R => { alang(R, 260, .35, .46); for (let i = 0; i < 19; i++) { const x = R() * W, h = .74 + R() * .24, b = (R() - .3) * 190, y = H * (1 - h) + 5; stroke([[x, H * .6], [x + b * .12, H * .42], [x + b * .6, y + 30]], 3, 150); seedHead(R, x, b, y, 40, 17, 200); } }, // 5 alang-alang in seed: silky white plumes
    R => { for (let i = 0; i < 9; i++) for (let k = 0; k < 26; k++) leaf((i + .5) * W / 9 + (R() - .5) * 120, .3 + R() * .5, (R() - .5) * 110, 14, 70 + R() * 80 | 0); for (let i = 0; i < 70; i++) { const x = R() * W, y = H * (.08 + R() * .42), r = 22 + R() * 14; for (let j = 0; j < 9; j++) { const v = 214 + R() * 41 | 0, a = j * .7; g.fillStyle = `rgb(${v},${v},${v})`; wrap(() => { g.beginPath(); g.ellipse(x + Math.cos(a) * r * .5, y + Math.sin(a) * r * .22, r * .55, r * .22, 0, 0, 7); g.fill(); }); } } }, // 6 marigold
    R => { for (let i = 0; i < 320; i++) { const q = (R() - .5) * 230; leaf(R() * W, .22 + R() * R() * .74, q, 8, 72 + R() * 95 | 0, Math.abs(q) * .16); } for (let i = 0; i < 13; i++) { const x = R() * W, y = H * (.25 + R() * .35), v = 235; stroke([[x, H * .8], [x + 6, y + 20], [x + 3, y]], 2.4, 120); g.fillStyle = `rgb(${v},${v},${v})`; wrap(() => { g.beginPath(); g.ellipse(x + 3, y, 9, 7, 0, 0, 7); g.fill(); }); } }, // 7 rough grass with small white flowers
    R => { alang(R, 330, .4, .56); }, // 8 alang-alang, leaves only
  ];
  function alang(R, n, h0, h1) { for (let i = 0; i < n; i++) { const q = (R() + R() - 1) * 420, h = h0 + R() * h1; leaf(R() * W, h * (1 - Math.abs(q) / 1500), q, 10, 58 + i / n * 45 + R() * 55 | 0, Math.abs(q) * .13); } }
  draw.forEach((f, b) => { g.clearRect(0, 0, W, H); f(rng(b * 77 + 5)); sg.clearRect(0, 0, AW, AH); sg.drawImage(c, 0, 0, AW, AH); const d = sg.getImageData(0, 0, AW, AH).data; for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) { const i = (y * AW + x) * 4, o = ((b * AH + AH - 1 - y) * AW + x) * 4, a = d[i + 3]; data[o] = data[o + 1] = data[o + 2] = a > 8 ? d[i] : 105; data[o + 3] = a; } });
  const t = new THREE.DataTexture(data, AW, AH * BANDS, THREE.RGBAFormat); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
let ATLAS;
/** Cards. special colours for the white parts, per band: grain, plume, flower. */
function cards(key) {
  const m = std({ side: THREE.DoubleSide, alphaTest: .42 }); ATLAS ||= atlas();
  patch(m, key, {
    vertexPars: 'varying vec2 vF;', fragmentPars: `varying vec2 vF;${WAVE}${NOISE}`,
    vertex: `vF=uv;{float F=aux.w*510.,k=smoothstep(F*.62,F,length((uCam-position)*vec3(1.,2.4,1.)));float bn=aux.x*15.9375,dy=uCam.y-position.y;if(bn<4.7||(bn>5.7&&bn<6.8))k=max(k,max(smoothstep(5.,11.,dy),smoothstep(.28,.5,dy/max(length(uCam-position),1.))*smoothstep(4.,7.,dy)));transformed.y-=k*(aux.y*4.+.12);}`,
    color: `float bd=floor(vAux.x*15.9375+.02),gw=wv(vWorld.xz),vy=clamp(vF.y,0.,1.);vec3 toC=uCam-vWorld;float dC=length(toC);
      float te=fract(vAux.x*15.9375)*1.0667,hd=mix(.35,1.,sqrt(clamp(4.*te*(1.-te),0.,1.)));vy=clamp(vF.y/hd,0.,1.);if(vF.y>hd)discard;vec2 tu=vec2(vF.x+(gw*.05+.02*sin(uTime*5.+vWorld.x*3.+vWorld.z*2.))*vy*vy,vy*(1.+.05*gw));vec4 tx=texture2D(uAtlas,vec2(tu.x,(bd+.012+min(tu.y,1.)*.95)/${BANDS}.));
      vec2 gx=dFdx(vF*vec2(1024.,128.)),gy=dFdy(vF*vec2(1024.,128.));tx.a*=1.+.28*max(0.,.5*log2(max(dot(gx,gx),dot(gy,gy))));
      vec3 fN=cross(dFdx(vWorld),dFdy(vWorld));tx.a*=smoothstep(.02,.16,abs(dot(normalize(fN+1e-9),toC/dC)));
      float wh=smoothstep(.74,.86,tx.r);vec3 leafC=diffuseColor.rgb*tx.r*2.*(.34+.72*smoothstep(0.,.7,vy))*(1.+.2*gw*vy)*(.74+.5*fn(vWorld.xz*1.9));
      vec3 spec=bd<3.5?vec3(.68,.47,.15):bd<5.5?vec3(.64,.58,.47):bd<6.5?vec3(.95,.36,.015):vec3(.75,.74,.62);
      diffuseColor=vec4(mix(leafC,spec*(.75+.3*vy),wh),tx.a);`,
    normal: `normal=normalize((viewMatrix*vec4(.12*uWind.x*gw,1.,.12*uWind.z*gw,0.)).xyz);`,
    emissive: `{float bl=pow(max(dot(-toC/dC,uSunDir),0.),5.);totalEmissiveRadiance+=diffuseColor.rgb*uSunColor*bl*(bd>4.5&&bd<5.5?1.5+2.2*wh:.7)*vy*smoothstep(-.02,.1,uSunDir.y)*(1.-uNight);}`,
  }, { uAtlas: { value: ATLAS } });
  m.userData.cast = false; return m;
}
function paddy() {
  const m = std(); patch(m, 'paddy', {
    fragmentPars: `${WAVE}${NOISE}${SKY}float pWet,pRef;vec3 pN;`,
    color: `float cr=floor(vAux.x*15.9375+.5),an=vAux.y*3.14159265;vec2 pd=vec2(cos(an),sin(an)),wp=vWorld.xz,q=vec2(dot(wp,pd),dot(wp,vec2(-pd.y,pd.x)))*4.;
      vec3 V=uCam-vWorld;float dC=length(V);V/=dC;float fw=max(fwidth(q.x),fwidth(q.y)),dt=1.-smoothstep(.3,.95,fw),gw=wv(wp),n1=fn(wp*.4+vAux.z*50.),n2=fn(wp*2.7),n3=fn(wp*13.);
      vec2 ce=fract(q)-.5+(vec2(fh(floor(q)),fh(floor(q)+7.))-.5)*.35;float hill=length(ce),c0=cr<.5?.028:cr<1.5?.42:cr<3.5?.93:cr<4.5?.34:cr<5.5?.0:cr<6.5?.6:.0;
      float rad=cr<.5?.17:cr<1.5?.34:cr<3.5?.62:.22,cov=mix(1.-pow(1.-c0,1./max(V.y,.06)),1.-smoothstep(rad*.6,rad*1.25,hill+(n3-.5)*.12),dt);
      vec3 can=diffuseColor.rgb*(1.+.16*gw)*(.86+.28*n1);can*=mix(1.,.8+.3*n3,dt);
      float nearK=dt*(1.-smoothstep(10.,45.,length((uCam-vWorld)*vec3(1.,2.4,1.))))*(1.-smoothstep(5.,11.,uCam.y-vWorld.y));if(cr>.5&&cr<3.5)can*=1.-.45*nearK;if(cr<.5)cov*=1.-nearK;if(c0<.01)cov=0.;
      vec3 wetE=mix(vec3(.052,.043,.024),vec3(.085,.068,.038),n2),dryE=mix(vec3(.17,.115,.06),vec3(.26,.18,.095),n2)*(.8+.35*n3);
      vec3 base=cr<1.5||cr>6.5?wetE:cr<2.5?wetE*1.3:dryE;
      if(cr>3.5&&cr<4.5){base=mix(dryE*1.15,vec3(.46,.34,.15),.35+.5*smoothstep(.35,.75,n2+.4*(n3-.5)));can=diffuseColor.rgb*(.75+.5*n3);}
      if(cr>4.5&&cr<5.5){base=mix(vec3(.012,.011,.010),vec3(.075,.066,.056),smoothstep(.45,.8,n1*.5+n2*.6));base=mix(base,vec3(.17,.15,.13),smoothstep(.72,.9,n3*n2*1.5));base=mix(base,vec3(.30,.21,.09),smoothstep(.6,.75,fn(wp*.21+9.)));}
      float clod=cr>6.5?mix(.42,smoothstep(.42,.66,n2*.6+n3*.4),.25+.75*dt):0.;base=mix(base,vec3(.095,.07,.04)*(.6+.8*n3),clod);
      pWet=(cr<1.5||cr>6.5?1.:cr<2.5?.35:0.)*(1.-cov)*(1.-clod);
      float t=uTime*.55;vec2 rp=wp*2.3;vec2 r=vec2(fn(rp+vec2(t,t*.7))-fn(rp+vec2(.35+t,t*.7)),fn(rp*1.1+vec2(-t*.8,t))-fn(rp*1.1+vec2(-t*.8,t+.35)));r+=.5*vec2(fn(rp*3.1+t*1.7)-fn(rp*3.1+t*1.7+.4),fn(rp*3.3-t*1.5)-fn(rp*3.3-t*1.5+.4));
      pN=normalize(vec3(r.x,0.,r.y)*(.09+.10*max(gw,0.))*(1.-smoothstep(20.,160.,dC)*.75)+vec3(0.,1.,0.));pRef=.035+.93*pow(1.-max(dot(pN,V),0.),4.);
      diffuseColor.rgb=mix(base,can,cov)*(1.-pWet*pRef*.7);`,
    rough: `roughnessFactor=mix(.95,.16,pWet);`, normal: `normal=normalize((viewMatrix*vec4(pN,0.)).xyz);if(pWet<.02)normal=normalize((viewMatrix*vec4(.14*uWind.x*gw,1.,.14*uWind.z*gw,0.)).xyz);`,
    emissive: `{vec3 R=reflect(-V,pN);R.y=abs(R.y);totalEmissiveRadiance+=skyR(R)*pRef*pWet;float bl=pow(max(dot(-V,uSunDir),0.),5.);totalEmissiveRadiance+=diffuseColor.rgb*uSunColor*bl*.45*cov*(1.-uNight);}`,
  }, { uHor: HOR }); return m;
}
function bund() { // grass drawn from the atlas in overlapping rows down the bank, with bare earth showing low down
  const m = std(); ATLAS ||= atlas(); patch(m, 'bund', { fragmentPars: `varying vec2 vF;${NOISE}`, vertexPars: 'varying vec2 vF;', vertex: 'vF=uv;',
    color: `float s=vAux.x,k=vAux.w,b1=fn(vWorld.xz*1.1),b2=fn(vWorld.xz*6.+vWorld.y*5.),b3=fn(vWorld.xz*23.+vWorld.y*19.);
      vec3 g=diffuseColor.rgb*mix(vec3(1.),vec3(1.2,1.02,.68),b1*b1)*(.6+.5*b1);vec3 e=mix(vec3(.085,.058,.03),vec3(.17,.115,.06),b2)*(.6+.7*b3);
      float soil=clamp(smoothstep(.62,.95,s*.75+b1*.35+(b2-.5)*.5)*step(.1,k)*.9+smoothstep(.74,.82,b1*.6+b2*.45)*(1.-s)*.6,0.,1.);
      float rw=max(fwidth(vF.x),fwidth(vF.y)),far=smoothstep(.012,.05,rw);vec3 c=mix(g*.68,e,max(soil,.12));float wob=fn(vF.xx*vec2(1.3,.7))*1.1;vec2 gs=vec2(.8,-4.65/${BANDS}.),gx=dFdx(vF)*gs,gy=dFdy(vF)*gs;
      for(int i=0;i<2;i++){float q=vF.y/.17+float(i)*.5+b2*.5+wob,f=1.-fract(q);vec4 t=textureGrad(uAtlas,vec2(vF.x*.8+floor(q)*.373+float(i)*.21,(7.16+f*.79)/${BANDS}.),gx,gy);float v=t.r>.8?1.9:t.r*t.r*5.2;c=mix(c,g*v*(.55+.85*f),smoothstep(.3,.6,t.a)*(1.-soil*.75));}
      c=mix(c,mix(g*.95,e,soil*.8),far);diffuseColor.rgb=c*mix(1.,.78,s);` }, { uAtlas: { value: ATLAS } }); return m;
}
function flow() {
  const m = std({ roughness: .12 }); patch(m, 'flow', { fragmentPars: `varying vec2 vF;${NOISE}${SKY}float fF;`, vertexPars: 'varying vec2 vF;', vertex: 'vF=uv;',
    color: `vec3 V=normalize(uCam-vWorld);fF=vAux.x;float sp=1.1+fF*2.4,a=fn(vec2(vF.x*5.,vF.y*3.-uTime*sp*2.)),b=fn(vec2(vF.x*13.,vF.y*2.2-uTime*sp*3.1));float foam=smoothstep(.62-.26*fF,.95-.2*fF,a*.55+b*.55);
      diffuseColor.rgb=mix(vec3(.055,.062,.035),mix(vec3(.70,.74,.72),vec3(.24,.29,.28),fF),foam*(.25+.75*fF));if(fF>.9&&a*.35+b*.65<.43)discard;`, rough: 'roughnessFactor=mix(roughnessFactor,.85,fF);',
    normal: `{vec3 nn=normalize(vec3((a-.5)*.35,1.,(b-.5)*.35));normal=normalize(mix(normal,(viewMatrix*vec4(nn,0.)).xyz,1.-fF*.6));}`,
    emissive: `totalEmissiveRadiance+=skyR(reflect(-V,vec3(0.,1.,0.)))*(.04+.46*pow(1.-max(V.y,0.),4.))*(1.-foam)*(1.-.6*fF);` }, { uHor: HOR }); m.userData.cast = false; return m;
}
function fieldFar(ctx, node, T) {
  CTX = ctx; const f = T.fieldC, x = new THREE.DataTexture(f.data, f.w, f.h, THREE.RGBAFormat); x.colorSpace = THREE.SRGBColorSpace; x.magFilter = THREE.LinearFilter; x.minFilter = THREE.LinearMipmapLinearFilter; x.generateMipmaps = true; x.anisotropy = 8; x.needsUpdate = true;
  const m = std({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3 }); patch(m, 'fieldFar', { fragmentPars: `varying vec2 vF;${WAVE}`, vertexPars: 'varying vec2 vF;', vertex: 'vF=uv;', color: `vec4 fc=texture2D(uMap,vF);if(fc.a<.5)discard;diffuseColor.rgb=fc.rgb*(1.+.1*wv(vWorld.xz));` }, { uMap: { value: x } });
  m.userData.cast = false; m.userData.order = 1; m.userData.dispose = () => x.dispose(); return m;
}
fieldFar.perTile = true;
function turf() {
  const m = std({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }); patch(m, 'turf', { fragmentPars: NOISE,
    color: `float t1=fn(vWorld.xz*.13),t2=fn(vWorld.xz*1.1),t3=fn(vWorld.xz*9.),t4=fn(vWorld.xz*31.);if(vAux.x<.34+(t2-.5)*.3)discard;
      float str=smoothstep(-.15,.15,sin(vWorld.x*1.05+vWorld.z*.12))*.12;vec3 g=diffuseColor.rgb*(.86+str)*(.72+.3*t3+.3*t4);float worn=smoothstep(.58,.8,t1*.62+t2*.34+(t3-.5)*.2);g=mix(g,vec3(.30,.215,.12)*(.75+.5*t3),worn*.85);diffuseColor.rgb=g;` });
  m.userData.cast = false; m.userData.order = 1; return m;
}
function fieldCloth() { const m = std({ side: THREE.DoubleSide, roughness: .6 }); patch(m, 'fieldCloth', { vertex: `transformed.xz+=normalize(uWind.xz+1e-4)*aux.y*(.1+uWind.y*.25+.1*sin(uTime*(6.+aux.z*4.)+aux.z*40.+position.x));transformed.y+=aux.y*.07*(1.+sin(uTime*7.+aux.z*30.));` }); m.userData.cast = false; return m; }
/** Vertex-coloured prop material; aux.y sways, aux.x > .5 turns around the prop's hub at (0, 4.3, .22), as the pindekan blades do. */
function fieldProp() { const m = std({ side: THREE.DoubleSide, roughness: .9 }); patch(m, 'fieldProp', { vertex: `{float ph=0.;
      #ifdef USE_INSTANCING
      ph=instanceMatrix[3].x*3.1+instanceMatrix[3].z*1.7;
      #endif
      if(aux.x>.5){float a=ph+uTime*(5.+3.*fract(ph))*(.4+uWind.y)+sin(uTime*.6+ph)*1.5;mat2 r=mat2(cos(a),-sin(a),sin(a),cos(a));transformed.xy=r*(transformed.xy-vec2(0.,4.3))+vec2(0.,4.3);}
      else transformed.xz+=aux.y*vec2(sin(uTime*2.1+ph),cos(uTime*1.7+ph))*.12*(.4+uWind.y);}` }); return m; }
const w = f => (...a) => { CTX = a[0]; return f(...a); };
export const mats = { paddy: w(paddy), bund: w(bund), fieldGrass: w(() => cards('fieldGrass')), flow: w(flow), fieldFar, turf: w(turf), fieldCloth: w(fieldCloth), fieldProp: w(fieldProp) };
