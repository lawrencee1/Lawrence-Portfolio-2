// Plant materials: "flora" for real plants up close, "floraFar" for the turning pictures that stand in for them from far away.
import * as THREE from 'three';
import { U, patch } from '../uniforms.js'; import { drawAtlas } from '../lib/flora_tex.js'; import { bakeFar } from '../lib/flora_far.js';
let near, far, atlas, baked; const waiting = [];
/** fn(ctx) runs once the plant pictures are painted (the first tile asks for them). For src/sky/edge.js, which is made before any tile. */
export const whenPainted = fn => { if (baked) fn(baked.ctx); else waiting.push(fn); };
// A crown is never one solid shadow: a leaf in the shade of other leaves still gets half of the sun, which also hides the straight edges of the simple shadow shapes.
const DAPPLE = THREE.ShaderChunk.lights_fragment_begin.replace(/getShadow\( directionalShadowMap[^;]*?\)(?= : 1\.0;)/, q => `mix(LEAF_SHADE,1.,${q})`);
/** Leaves should not mirror the blue sky: turn the standard material's reflections down, and a little back up in the rain. Crown normals can point away from the eye, where the usual shine formula turns white, so shine fades out there. */
const matte = m => { const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', DAPPLE).replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n{float q=mix(.22,.5,uWet);material.specularColor*=q;material.specularColorBlended*=q;material.specularF90=q;}').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{float q=smoothstep(.0,.45,dot(normal,geometryViewDir));reflectedLight.directSpecular*=q;reflectedLight.indirectSpecular*=mix(.3,1.,q);}'); }; return m; };
/** The leaf, flower and bark atlas, painted once. */
export function floraAtlas(ctx) {
  if (atlas) return atlas; const n = ctx.quality?.level === 'low' ? 1024 : 2048, t = atlas = new THREE.DataTexture(drawAtlas(n), n, n, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// Sun shining through leaves: bright when you look towards it (fThru), and a green fill on the shaded side (fBack) and the underside (fUnder) of a crown. No shadow test, so all of it stays gentle.
const GLOW = `vec3 fLeaf(vec3 c){return mix(vec3(dot(c,vec3(.3,.6,.1))),c,.86)*vec3(1.,.97,.8);}
  float fThru(vec3 w){vec3 v=normalize(w-uCam);float d=clamp(dot(v,uSunDir),0.,1.);return (.19+.6*pow(d,5.))*smoothstep(.0,.25,uSunDir.y)*(1.-uNight);}
  float fBack(vec3 n){return .5*max(0.,-dot(n,normalize((viewMatrix*vec4(uSunDir,0.)).xyz)))*smoothstep(.0,.25,uSunDir.y)*(1.-uNight);}
  float fUnder(vec3 n){float u=.5-.5*dot(n,normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz));return .52*u*u*smoothstep(-.05,.3,uSunDir.y)*(1.-uNight);}
  float fLeafLight(vec3 w,vec3 n){return fThru(w)+max(fBack(n),fUnder(n));}
  float fLod(vec2 t){vec2 a=dFdx(t),b=dFdy(t);return max(0.,.5*log2(max(dot(a,a),dot(b,b))));}`;
export function floraMat(ctx) {
  if (near) return near; const map = floraAtlas(ctx), m = near = new THREE.MeshStandardMaterial({ map, vertexColors: true, alphaTest: .42, side: THREE.DoubleSide, roughness: .74 });
  return matte(patch(m, 'flora', {
    vertex: `{
      #ifdef USE_INSTANCING
      vec3 ib=instanceMatrix[3].xyz;mat3 im=mat3(instanceMatrix);
      #else
      vec3 ib=vec3(0.);mat3 im=mat3(1.);
      #endif
      float wp=dot(ib.xz,vec2(.083,.061)),k=aux.y*uWind.y*1.5,g1=sin(uTime*.8+wp),g2=sin(uTime*2.1+wp*3.+aux.z*6.3);
      vec3 wo=vec3(uWind.x,0.,uWind.z)*k*(.5+.6*g1+.3*g2)+vec3(uWind.z,.7,-uWind.x)*k*.2*sin(uTime*3.3+aux.z*9.+wp*5.);
      transformed+=(wo*im)/dot(im[0],im[0]);}`,
    fragmentPars: '#define LEAF_SHADE vAux.x*.55\n' + GLOW,
    // a little less blue in leaves, so shade under the sky stays green; leaves must not thin out in the small mip levels; crown cards seen edge-on would look like streaks, so they fade out
    color: `diffuseColor.a*=1.+fLod(vMapUv*${map.image.width}.)*.28;diffuseColor.rgb=mix(diffuseColor.rgb,fLeaf(diffuseColor.rgb),vAux.x);if(vAux.w>.5)diffuseColor.a*=smoothstep(.06,.3,abs(dot(normalize(cross(dFdx(vWorld),dFdy(vWorld))),normalize(vWorld-uCam))));`,
    rough: `roughnessFactor=mix(roughnessFactor,.42,uWet*.8);`,
    normal: `normal=normalize(vNormal);`,                                    // crown normals: never flipped for the back of a card
    emissive: `totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.12,1.1,.6)*uSunColor*fLeafLight(vWorld,normal)*vAux.x;`,
  }));
}
export const farMat = ctx => far ||= farLook(ctx, 'floraFar');
/** The far pictures with one more line of shader: `more` runs in the vertex shader when b (the root of the tree) and `transformed` are known. */
export function farLook(ctx, key, more = '', extra = {}) {
  if (!baked) { baked = { ...bakeFar(ctx, floraAtlas(ctx)), ctx }; queueMicrotask(() => { for (const f of waiting.splice(0)) f(ctx); }); }
  const { map, info, rows } = baked, m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .85 });
  patch(m, key, {
    vertexPars: `varying vec2 vF,vK;varying vec3 vR3,vU3,vT3;`,
    vertex: `{
      vec4 P=texelFetch(uFarInfo,ivec2(int(aux.x*255.+.5),0),0);
      #ifdef USE_INSTANCING
      vec3 b=instanceMatrix[3].xyz;float s=length(instanceMatrix[0].xyz),sy=length(instanceMatrix[1].xyz),rot=atan(instanceMatrix[2].x,instanceMatrix[2].z);
      #else
      vec3 b=position-vec3(uv.x>.5?8.:-8.,uv.y>.5?24.:0.,0.);float s=aux.y*2.55,sy=s*aux.z*2.55,rot=atan(normal.x,normal.z);
      #endif
      vec3 c=b+vec3(0.,(P.z+P.y*.5)*sy,0.),t=normalize(uCam-c+vec3(.001,0.,.001));float e=asin(clamp(t.y,-1.,1.)),az=atan(t.x,t.z)-rot,f,fe;
      if(e<.33){f=mod(floor(az/1.5708+.5),4.);fe=.1;}else if(e<.9){f=4.+mod(floor(az/2.0944+.5),3.);fe=.62;}else{f=7.;fe=1.2;}
      float R=P.x*s,hh=P.y*.5*sy*cos(fe)+R*sin(fe);vec3 r=normalize(vec3(t.z,0.,-t.x)),u=f<4.?vec3(0.,1.,0.):cross(t,r);
      if(f>6.5){float ca=cos(az),sa=sin(az);vec3 q=r*ca-u*sa;u=r*sa+u*ca;r=q;}
      vK=uv*2.-1.;vF=vec2((f+uv.x)*.125,(aux.x*255.+uv.y)/${rows}.);vR3=r;vU3=u;vT3=t;
      vec3 w=c+r*vK.x*R+u*vK.y*hh+(f<4.?vec3(0.):t*R*.45)+vec3(uWind.x,0.,uWind.z)*uWind.y*.5*uv.y*sin(uTime*.8+dot(b.xz,vec2(.083,.061)));
      #ifdef USE_INSTANCING
      w-=b;transformed=vec3(dot(instanceMatrix[0].xyz,w)/(s*s),dot(instanceMatrix[1].xyz,w)/(sy*sy),dot(instanceMatrix[2].xyz,w)/(s*s));
      #else
      transformed=w;
      #endif
      ${more}
      }`,
    fragmentPars: `#define LEAF_SHADE 0.\nvarying vec2 vF,vK;varying vec3 vR3,vU3,vT3;` + GLOW,
    color: `vec4 fT=texture2D(uFarMap,vF);fT.a*=1.+fLod(vF*vec2(${map.image?.width || map.width}.,${map.image?.height || map.height}.))*.3;float fC=texture2D(uFarMap,vF).a;if(fT.a<.5)discard;fT.rgb/=max(fC,.05);diffuseColor.rgb=fLeaf(diffuseColor.rgb*fT.rgb*fT.rgb);diffuseColor.a=1.;`,
    normal: `{vec3 nW=vR3*vK.x*.75+vec3(0.,.62,0.)+vU3*vK.y*.4+vT3*sqrt(max(.05,1.-dot(vK,vK)))*.6;normal=normalize((viewMatrix*vec4(nW,0.)).xyz);}`,
    emissive: `totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.12,1.1,.6)*uSunColor*fLeafLight(vWorld,normal)*.8;`,
  }, { uFarMap: { value: map }, uFarInfo: { value: info }, ...extra }); matte(m);
  m.userData.cast = false; m.userData.receive = false; m.userData.map = map; return m;
}
/** Casts the tree shadows and is never seen itself. */
let shade; export function shadeMat(ctx) { if (shade) return shade; const m = shade = new THREE.MeshBasicMaterial({ map: farMat(ctx).userData.map, alphaTest: .45, side: THREE.DoubleSide, colorWrite: false, depthWrite: false }); m.userData.receive = false; m.userData.order = -5; return m; }
export const mats = { flora: floraMat, floraFar: farMat, floraShade: shadeMat };
