// Street materials. "street" is one material for all solid street things: aux.w picks a small painted pattern (PAT), so stalls, poles, awnings and scooters share a draw call.
import * as THREE from 'three';
import { patch } from '../uniforms.js';
import { paintSign, paintGoods } from '../lib/street_draw.js';
import { SHEET, SHEET_H } from '../lib/street_goods.js';
// Pictures are uploaded with colour multiplied by alpha, so cut-out edges stay clean in the smaller mip levels; this undoes it in the shader.
const cut = 'diffuseColor.rgb/=pow(max(diffuseColor.a,.06),2.2);{vec2 q=vMapUv*vec2(textureSize(map,0));float l=.5*log2(max(max(dot(dFdx(q),dFdx(q)),dot(dFdy(q),dFdy(q))),1.));diffuseColor.a*=1.+l*.28;}';
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const picture = (c, aniso) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.premultiplyAlpha = true; return t; };
const scale = ctx => ({ low: .6, medium: 1, high: 1.4 })[ctx.quality.level] || 1;
/** The signs of one tile, painted when the tile appears. On slow days the painting is spread over a few idle moments. */
function signs(ctx, node, T) {
  const S = T.signs, k = scale(ctx), c = canvas(Math.round(S.w * k), Math.round(S.h * k)), g = c.getContext('2d'), t = picture(c, 8), m = new THREE.MeshStandardMaterial({ map: t, roughness: .62, alphaTest: .4 });
  const one = it => { g.save(); g.setTransform(k, 0, 0, k, it.x * k, it.y * k); g.beginPath(); g.rect(0, 0, it.w, it.h); g.clip(); try { paintSign(g, it); } finally { g.restore(); } };
  let i = 0, dead = false; const run = until => { while (i < S.items.length && performance.now() < until) one(S.items[i++]); t.needsUpdate = true; if (i < S.items.length && !dead) (self.requestIdleCallback || (f => setTimeout(f, 30)))(() => run(performance.now() + 6), { timeout: 200 }); };
  run(ctx.shot ? Infinity : performance.now() + 5); patch(m, 'signs', { color: cut, emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*vAux.x*(.04+uNight*1.15);' }); m.userData.cast = false; m.userData.dispose = () => { dead = true; t.dispose(); }; return m;
}
signs.perTile = true;
/** Pattern numbers for aux.w on the "street" material. Add NOTINT on props to keep a part out of the instance tint (tyres, lamps, seats). */
export const mats = {
  signs,
  goods(ctx) {
    const k = { low: .5, medium: 1, high: 1 }[ctx.quality.level] || 1, c = canvas(SHEET * k, SHEET_H * k); paintGoods(c.getContext('2d'), k);
    return patch(new THREE.MeshStandardMaterial({ map: picture(c, 8), vertexColors: true, roughness: .8, alphaTest: .42, side: THREE.DoubleSide }), 'goods', {
      vertex: `float sw=aux.y*uWind.y*sin(uTime*(1.6+aux.z)+aux.z*40.+transformed.x*.7+transformed.z*.7);transformed.x+=sw*uWind.x*.16;transformed.z+=sw*uWind.z*.16;`,
      color: cut, normal: 'normal=normalize(normal+(viewMatrix*vec4(0.,.55,0.,0.)).xyz);', emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*vAux.x*(.12+uNight*1.3);',
    });
  },
  street() {
    return patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82 }), 'street', {
      vertexPars: 'varying vec2 vU;', fragmentPars: `varying vec2 vU;float sh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
        float sn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(sh(i),sh(i+vec2(1,0)),f.x),mix(sh(i+vec2(0,1)),sh(i+vec2(1,1)),f.x),f.y);}`,
      vertex: `vU=uv;
        #ifdef USE_INSTANCING_COLOR
        if(aux.w>.499)vColor.rgb=color.rgb;
        #endif
        float sw=aux.y*uWind.y*sin(uTime*1.7+aux.z*40.+transformed.x*.5+transformed.z*.5);transformed.x+=sw*uWind.x*.2;transformed.z+=sw*uWind.z*.2;`,
      color: `int pat=int(mod(floor(vAux.w*255.+.5),128.));float n1=sn(vWorld.xz*1.3+vWorld.y*2.1),n2=sn(vU*vec2(9.,60.)+vAux.z*30.);
        if(pat==0)diffuseColor.rgb*=.9+.16*n1;
        else if(pat==1){vec2 q=floor(vU/.045);float a=mod(q.x,2.)+mod(q.y,2.);vec3 f=a<.5?vec3(.86):a<1.5?vec3(.27):vec3(.025);float w=clamp(max(fwidth(vU.x),fwidth(vU.y))/.045-.35,0.,1.);diffuseColor.rgb=mix(f,vec3(.36),w)*(.85+.2*n1);}
        else if(pat==2){float w=fwidth(vU.x*2.6),s=abs(fract(vU.x*2.6)-.5);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.83,.74),smoothstep(.25-w,.25+w,s))*(.82+.24*n1);}
        else if(pat==3)diffuseColor.rgb*=.72+.4*sn(vU*vec2(46.,3.))+.14*n1;
        else if(pat==4){float r=sn(vec2(vU.x*7.,vU.y*.55));diffuseColor.rgb*=.8+.2*sn(vU*vec2(30.,24.))-.26*smoothstep(.5,.95,r)+.06*n1;}
        else if(pat==6){vec2 q=vU/vec2(.05,.036);float a=mod(floor(q.x)+floor(q.y),2.);vec2 f=abs(fract(q)-.5);float w=clamp(fwidth(q.x)*.8,0.,1.);diffuseColor.rgb*=mix((a<.5?1.12:.68)*(1.-.5*pow(max(f.x,f.y)*2.,6.)),.84,w);}
        else if(pat==7)diffuseColor.rgb*=(.78+.3*abs(sin(vU.x*41.)))*(.8+.28*n1);
        else if(pat==8){float c=mod(uTime/14.-floor(vAux.z*255.+.5),3.);int st=c<.82?2:c<1.?1:0,me=diffuseColor.r>.6&&diffuseColor.g<.2?0:diffuseColor.r>.6?1:2;diffuseColor.rgb*=st==me?1.:.10;}
        else if(pat==9)diffuseColor.rgb*=1.-.35*smoothstep(.86,.98,fract(vU.y*2.6))-.12*n2;`,
      rough: 'if(pat==5)roughnessFactor=.26;else if(pat==8)roughnessFactor=.3;',
      emissive: 'if(pat==8)totalEmissiveRadiance+=diffuseColor.rgb*step(.12,max(diffuseColor.r,diffuseColor.g))*2.2;else totalEmissiveRadiance+=diffuseColor.rgb*vAux.x*(.02+uNight*2.2);',
    });
  },
  // Overhead cables: thin ribbons that always turn to the camera and never get thinner than a pixel; far away they fade instead of flickering.
  cables() {
    const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexColors: true }); m.userData.cast = m.userData.receive = false; m.userData.order = 3;
    return patch(m, 'cables', { vertexPars: 'varying float vF;', fragmentPars: 'varying float vF;',
      vertex: 'float cd=distance(uCam,transformed),wr=uv.y*.5,ar=max(wr,cd*.00062);transformed+=normalize(cross(normalize(normal),uCam-transformed))*uv.x*ar;transformed.x+=aux.y*uWind.y*.05*sin(uTime*1.3+aux.z*50.);vF=min(1.,wr/ar*1.25)*smoothstep(230.,120.,cd);',
      color: 'diffuseColor.rgb=diffuseColor.rgb*(1.-uNight*.9)+vAux.x*uNight*vec3(1.,.72,.38)*2.;diffuseColor.a*=vF;' });
  },
};
