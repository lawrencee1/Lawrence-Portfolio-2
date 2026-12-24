// The sky you see: air colours, sun disc, moon with its real phase, stars, high thin cloud and the marched clouds from clouds.js.
import * as THREE from 'three'; import { LUTMAP } from './atmos.js'; import { PANO } from './clouds.js';
export const SKYVIEW = /* glsl */`precision highp sampler3D;${LUTMAP}${PANO}
uniform vec3 uSkyK,uDusk,uNightSky,uCloudSun,uCloudSky,uMoon,uMoonK,uLit,uGround,uGrey;uniform float uGold,uStars,uGreyK,uFlash,uTimeS,uHazeKm;uniform sampler3D uNoise;
// sunlit air. When the sun is low the glare is held back and turns gold, so the disc and the clouds near it still show
vec3 sunAir(vec3 v){vec3 s=skyLook(v)*uSkyK;if(uGold>.001){float g=max(dot(v,uSun),0.),w=uGold*(.25*g+.75*pow(g,5.));s=s*mix(vec3(1.),vec3(1.16,.83,.52),w)/(1.+dot(s,vec3(.3,.5,.2))*.75*w);}return s;}
vec3 clearSky(vec3 v){float up=max(v.y,0.);vec3 s=sunAir(vec3(v.x,max(v.y,.004),v.z));
  float an=.5-.5*dot(normalize(v.xz+1e-5),normalize(uSun.xz));s+=uDusk*(vec3(.50,.52,.86)*(.55+.45*exp(-up*3.))+vec3(1.,.42,.50)*exp(-pow((up-.17)*8.,2.))*(.25+.65*an));
  s+=uNightSky*(.55+.75*exp(-up*5.))+vec3(1.,.62,.3)*uNightSky.b*1.1*exp(-up*11.)*(.5+.5*v.z);float m=max(dot(v,uMoon),0.);s+=uMoonK*(.012*pow(m,24.)+.05*pow(m,600.));return s;}
float hgn(float c,float g){return (1.-g*g)/pow(max(1.+g*g-2.*g*c,1e-4),1.5);}
/** Cloud colour in direction v (rgb already multiplied by a). behind = colour of the air far away. far = only count cloud closer than this many km */
vec4 cloudShade(vec3 v,vec3 behind,float far){behind=mix(behind,uGrey*1.1,uGreyK*.96);vec4 c=cloudLook(v);if(c.a<.004)return vec4(0);vec3 k=c.rgb/c.a;float d=k.b*k.b*80.,cs=dot(v,uLit);if(d>far)c.a*=smoothstep(far*1.25+1.,far,d);
  float ph=.66+.09*hgn(cs,.5)+.022*min(hgn(cs,.84),40.);vec3 l=uCloudSun*k.r*ph+uCloudSky*(k.g*.9+.1)*(1.+uFlash);l=mix(l,uGrey*(.55+.6*k.g+.25*k.r),uGreyK);
  float T=exp(-d*uHazeKm*(.35+.65*exp(-v.y*6.)));return vec4(mix(behind,l,T)*c.a,c.a);}
vec3 skyAll(vec3 v){vec3 vv=vec3(v.x,max(v.y,0.),v.z),s=clearSky(vv);
  if(v.y>.01&&uGreyK<.99){vec2 p=v.xz/(v.y+.09)*7.;vec3 q=vec3(p.x*.010+p.y*.004+uTimeS*1.2e-5,p.y*.019-p.x*.003,.13);q.xy+=(textureLod(uNoise,q*1.7+.5,0.).bb-.5)*.09;float e=textureLod(uNoise,q,0.).b*.62+textureLod(uNoise,q*vec3(4.1,7.3,1.)+.3,0.).a*.23+textureLod(uNoise,q*vec3(11.,19.,1.)+.7,0.).a*.15,ci=smoothstep(.45,.95,e)*.5*smoothstep(.01,.25,v.y)*smoothstep(.42,.6,textureLod(uNoise,vec3(p*.0052,.77),0.).b);float cs=dot(v,uLit);s=mix(s,uCloudSun*(.42+.12*hgn(cs,.6))+uCloudSky*.55,ci*(1.-uGreyK));}
  if(uGreyK>.001)s=mix(s,uGrey*(1.15-.45*vv.y+.35*(textureLod(uNoise,vec3(v.xz/(vv.y+.25)*.35+uTimeS*4e-4,.5),0.).b-.5))*(1.+uFlash*1.6),uGreyK*.94);vec4 c=cloudShade(vv,sunAir(vec3(v.x,.02,v.z))+uNightSky,1e3);return s*(1.-c.a)+c.rgb;}`;
const VS = 'varying vec3 vDir;void main(){vec4 p=vec4(position.xy,1.,1.);vDir=transpose(mat3(viewMatrix))*vec3((position.x+projectionMatrix[2][0])/projectionMatrix[0][0],(position.y+projectionMatrix[2][1])/projectionMatrix[1][1],-1.);gl_Position=p;}';
const FS = env => `varying vec3 vDir;uniform vec3 uSunDisc;uniform mat3 uTurn;${SKYVIEW}
  float h1(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
  void main(){vec3 v=normalize(vDir);vec3 c=skyAll(v);
  ${env ? 'c=mix(uGround,c,smoothstep(-.03,.03,v.y));' : `
  float open=1.-cloudLook(vec3(v.x,max(v.y,0.),v.z)).a;open*=open*(1.-uGreyK)*step(-.004,v.y);
  float sd=acos(clamp(dot(v,uSun),-1.,1.));c+=uSunDisc*open*(smoothstep(.0080,.0068,sd)*(1.-.45*smoothstep(.0,.0078,sd))+.0035*exp(-sd*22.)+.03*exp(-sd*90.));
  float md=acos(clamp(dot(v,uMoon),-1.,1.));if(md<.0105){vec3 t=normalize(cross(uMoon,vec3(0,0,1))),b=cross(t,uMoon);vec2 q=vec2(dot(v,t),dot(v,b))/.0095;float r2=dot(q,q);if(r2<1.){vec3 n=normalize(t*q.x+b*q.y-uMoon*sqrt(1.-r2));float l=smoothstep(-.05,.35,dot(n,uSun)),mar=textureLod(uNoise,vec3(q*.16+.4,.2),0.).b;c+=uMoonK*1.7*open*l*(.62+.75*smoothstep(.62,.4,mar))*smoothstep(1.,.9,r2);}}
  if(uStars>.01&&v.y>0.){vec3 d=uTurn*v;float mw=exp(-pow(abs(dot(d,vec3(.46,.55,.697)))*4.2,2.));for(int k=0;k<2;k++){vec3 g=d*(k==0?95.:190.),i=floor(g);float r=h1(i);if(r>(k==0?.955:.965-.04*mw)){vec3 o=vec3(h1(i+7.),h1(i+13.),h1(i+19.))*.6+.2;float q=length(g-i-o),b=h1(i+31.);b=b*b*b*b*(k==0?2.4:.7)+.09;float w=max(fwidth(g.x)+fwidth(g.y),.001)*.34+.02;c+=mix(vec3(1.,.8,.62),vec3(.7,.83,1.),h1(i+43.))*b*exp(-q*q/(w*w))*min(1.6,.006/(w*w)+.3)*uStars*open*smoothstep(0.,.25,v.y)*(.8+.2*sin(uTimeS*3.+r*900.));}}
    c+=vec3(.5,.6,.85)*mw*uStars*open*.035*(.4+1.2*textureLod(uNoise,d*.9,0.).b)*smoothstep(.05,.4,v.y);}`}
  gl_FragColor=vec4(min(c,vec3(60.)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`;
/** All values the sky shaders read. sky.js writes them once per frame. */
export const skyUniforms = (lut, clouds) => ({ uLut: { value: lut.rt.texture }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uNoise: { value: clouds.noise.texture }, ...clouds.uniforms, uSkyK: { value: new THREE.Vector3(1, 1, 1) }, uDusk: { value: new THREE.Vector3() }, uNightSky: { value: new THREE.Vector3() }, uCloudSun: { value: new THREE.Vector3(1, 1, 1) }, uCloudSky: { value: new THREE.Vector3() }, uMoon: { value: new THREE.Vector3(0, -1, 0) }, uMoonK: { value: new THREE.Vector3() }, uLit: { value: new THREE.Vector3(0, 1, 0) }, uGround: { value: new THREE.Vector3() }, uGrey: { value: new THREE.Vector3() }, uGreyK: { value: 0 }, uGold: { value: 0 }, uFlash: { value: 0 }, uStars: { value: 0 }, uTimeS: { value: 0 }, uHazeKm: { value: .03 }, uSunDisc: { value: new THREE.Vector3() }, uTurn: { value: new THREE.Matrix3() } });
export function makeDome(uniforms, env) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ name: 'sky', uniforms, vertexShader: VS, fragmentShader: FS(env), depthWrite: false, depthTest: !env, side: THREE.DoubleSide, toneMapped: !env })); m.frustumCulled = false; m.renderOrder = 1000; m.raycast = () => {}; return m;
}
