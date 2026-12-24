// Instanced crowds with moving limbs, drawn in one call per model. The bones bend in the vertex shader; poses live in a small table texture.
// One instance = 20 floats: iA x,y,z,scale | iB yaw,pitch,roll,switch bits | iP pose,mix,phase,look (vehicles: spin,steer,lights,brake; birds: see BIRD) | iC four colours | iD hair,patterns,hat,shoes
import * as THREE from 'three';
import { U } from '../uniforms.js';
import { D2R } from './sculpt.js';
// ---------------------------------------------------------------- poses
const ROWS = 96, data = new Float32Array(ROWS * 7 * 4); let used = 0;
export const poseTex = new THREE.DataTexture(data, 7, ROWS, THREE.RGBAFormat, THREE.FloatType); poseTex.needsUpdate = true;
/** Add poses for a model. Angles in degrees: lean (body forward), sway, nod, aL/aR = arm [forward, outward, elbow], lL/lR = leg [forward, outward, knee], sw = [leg swing, arm swing, bob metres, twist], g = [left arm, right arm, spread, head turn] movement, tail.
 *  y = how far the hips drop; when missing the feet are put on the ground. dims = [hip height, thigh, shin + foot]. */
export function addPoses(list, dims) {
  const ids = {}; for (const [name, p] of Object.entries(list)) {
    const { lean = 0, sway = 0, nod = 0, aL = [3, 4, 8], aR = aL, lL = [0, 1, 0], lR = lL, sw = [0, 0, 0, 0], g = [0, 0, 0, 0], tail = 0 } = p, r = used++, o = r * 28, d = D2R, L = dims || [1, .5, .5], depth = l => L[1] * Math.cos(l[0] * d) + L[2] * Math.cos((l[0] - l[2]) * d), y = p.y ?? Math.max(depth(lL), depth(lR)) - L[0];
    data.set([y, lean * d, sway * d, nod * d, aL[0] * d, aL[1] * d, aL[2] * d, 0, aR[0] * d, aR[1] * d, aR[2] * d, 0, lL[0] * d, lL[1] * d, lL[2] * d, tail * d, lR[0] * d, lR[1] * d, lR[2] * d, 0, sw[0] * d, sw[1] * d, sw[2] || 0, (sw[3] || 0) * d, g[0] * d, g[1] * d, (g[2] || 0) * d, (g[3] || 0) * d], o); ids[name] = r;
  } if (used > ROWS) console.error('life: pose table full'); poseTex.needsUpdate = true; return ids;
}
// ---------------------------------------------------------------- shaders
const COMMON = `attribute vec4 aRig;attribute float aSlot;attribute vec4 iA,iB,iP,iC,iD;varying vec3 vC;varying vec3 vPU;varying vec3 vM;varying float vH;
vec3 rX(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x,p.y*c+p.z*s,p.z*c-p.y*s);}
vec3 rZ(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x*c-p.y*s,p.x*s+p.y*c,p.z);}
vec3 rY(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s);}
vec3 un(float v){vec3 c=vec3(floor(v/65536.),mod(floor(v/256.),256.),mod(v,256.))/255.;return pow(c,vec3(2.2));}
bool bit(int k){return ((int(iB.w+.5)>>(k-1))&1)==1;}
bool gone(){int m=int(aRig.w+(aRig.w<0.?-.5:.5));return m>0?!bit(m):m<0?bit(-m):false;}
void place(inout vec3 p,inout vec3 n){vH=floor(iA.w/8.);p*=iA.w-vH*8.;p=rY(rX(rZ(p,iB.z),iB.y),iB.x)+iA.xyz;n=rY(rX(rZ(n,iB.z),iB.y),iB.x);}
`;
const RIG = `uniform highp sampler2D uPose;uniform vec3 uPiv[7];
vec4 PT(int k){vec4 a=texelFetch(uPose,ivec2(k,int(mod(iP.x,256.)+.5)),0);if(iP.y<=0.)return a;return mix(a,texelFetch(uPose,ivec2(k,int(iP.x/256.+.001)),0),iP.y);}
void limb(inout vec3 p,inout vec3 n,vec3 S,vec3 J,float sd,vec3 A,vec2 w){S.x*=sd;J.x*=sd;p=J+rX(p-J,A.z*w.y);n=rX(n,A.z*w.y);float r=sd*A.y*w.x,h=A.x*w.x;p=S+rX(rZ(p-S,r),h);n=rX(rZ(n,r),h);}
void body(inout vec3 p,inout vec3 n,vec4 t,float tw,float w){p-=uPiv[0];float a=-t.y*w,b=t.z*w,c=tw*w;p=rX(rZ(rY(p,c),b),a)+uPiv[0];n=rX(rZ(rY(n,c),b),a);}
void leg(inout vec3 p,inout vec3 n,float sd,vec2 w,vec4 t5){vec4 A=PT(sd>0.?3:4);float ph=iP.z;limb(p,n,uPiv[4],uPiv[5],sd,vec3(A.x+t5.x*sd*sin(ph),A.y,-A.z-t5.x*(.18+1.7*max(0.,sd*cos(ph)))),w);}
void life(inout vec3 p,inout vec3 n){
  if(gone()){p=iA.xyz;vH=0.;return;} int t=int(aRig.x+.5);vec4 t0=PT(0),t5=PT(5),t6=PT(6);float ph=iP.z,tw=t5.w*sin(ph);vec2 w=aRig.yz;
  if(FEM>0&&bit(FEM)&&t<=4){float s=smoothstep(1.02,1.3,p.y);p.x*=t==2?1.:1.-.1*s;if(t<=1){p.x*=1.+.07*(1.-smoothstep(.0,.16,abs(p.y-.94)));p.x*=1.-.08*(1.-smoothstep(.0,.12,abs(p.y-1.1)));p.z+=step(.03,p.z)*.032*(1.-smoothstep(.0,.1,abs(p.y-1.27)));}}
  if(t==1)body(p,n,t0,tw,w.x);
  else if(t==2){vec3 N=uPiv[1];float a=(iP.w+t6.w*sin(ph*.6)-tw)*w.x,b=-t0.w*w.x;p=rX(rY(p-N,a),b)+N;n=rX(rY(n,a),b);body(p,n,t0,tw,1.);}
  else if(t==3||t==4){float sd=t==3?1.:-1.;vec4 A=PT(t-2);float g=(t==3?t6.x:t6.y)*sin(ph+(t==3?0.:1.9)),b=max(0.,-sd*cos(ph));limb(p,n,uPiv[2],uPiv[3],sd,vec3(A.x-sd*t5.y*sin(ph)+g*.45,A.y+t6.z*sin(ph),A.z+t5.y*EB*b+g),w);body(p,n,t0,tw,1.);}
  else if(t==5||t==6)leg(p,n,t==5?1.:-1.,w,t5);
  else if(t==7){vec3 q=p,m=n;float b=smoothstep(-.09,.09,p.x);leg(p,n,1.,w,t5);leg(q,m,-1.,w,t5);p=mix(q,p,b);n=normalize(mix(m,n,b));}
  else if(t==8){vec3 N=uPiv[6];float c=PT(3).w*w.x,s=sin(uTime*(2.+iD.y)+iA.x)*TAIL*w.x;p=rY(rX(p-N,c),s)+N;n=rY(rX(n,c),s);}
  p.y+=t0.x+t5.z*(abs(cos(ph))-.6);place(p,n);
}
void tint(){float s=aSlot,k=color.a*2.0078,pt=0.,q=iD.y;vec3 c;vM=vec3(.86,0.,0.);
  if(s<.5)c=pow(color.rgb,vec3(2.2));else if(s<1.5)c=un(iC.x);else if(s<2.5){c=un(iC.y);pt=mod(q,8.);}else if(s<3.5){c=un(iC.z);pt=mod(floor(q/8.),8.);}else if(s<4.5){c=un(iC.w);pt=mod(floor(q/64.),8.);}else if(s<5.5)c=un(iD.x);else if(s<6.5){c=un(iD.z);pt=mod(floor(q/512.),8.);if(bit(4))vM.x=.32;}
  else if(s<7.5){if(bit(20)){c=un(iC.y);pt=mod(q,8.);}else c=un(iC.x);}else if(s<8.5){if(bit(21)){c=un(iC.z);pt=mod(floor(q/8.),8.);}else c=un(iC.x);}else c=un(iD.w);
  if(mod(q,8.)>6.5)vM.z=.13*(1.-uNight); // fur keeps a little light of its own, so that it reads in deep shade
  vC=c*k;vPU=vec3(uv,pt);}
`;
// Vehicles and small things: bone 1 = wheel, 2 = wheel that also steers, 3 = handlebar; w = [axle height, axle z]
const VEH = `uniform float uTrack;varying vec3 vLP,vLN;varying vec4 vLC,vK;
void life(inout vec3 p,inout vec3 n){
  if(gone()){p=iA.xyz;vH=0.;return;} int t=int(aRig.x+.5);vec3 a=vec3(0.,aRig.y,aRig.z);
  if(t==1||t==2){p=a+rX(p-a,-iP.x);n=rX(n,-iP.x);} if(t==2||t==3){vec3 c=vec3(uTrack>0.?sign(p.x)*uTrack:0.,0.,aRig.z);p=c+rY(p-c,iP.y);n=rY(n,iP.y);}
  vLP=p;vLN=n;vK=iD;vLC=vec4(rZ(rX(rY(cameraPosition-iA.xyz,-iB.x),-iB.y),-iB.z),iC.w*.001);
  place(p,n);
}
void tint(){float s=aSlot,k=color.a*2.0078;vec3 c=pow(color.rgb,vec3(2.2));vM=vec3(.7,0.,0.);
  if(s<.5);else if(s<1.5){c=un(iC.x);vM.x=.28;}else if(s<2.5){c=un(iC.y);vM.x=.4;}else if(s<3.5)c=un(iC.z);else if(s<4.5)vM.x=.07;else if(s<5.5){vM=vec3(.15,0.,iP.z*9.);}else if(s<6.5){vM=vec3(.3,0.,iP.z*.5+iP.w*5.);}else if(s<7.5)vM.x=.95;else if(s<8.5)vM=vec3(.3,.75,0.);else if(s<9.5)c=un(iC.w);
  float t=s>8.5&&s<9.5?iD.y:s>2.5&&s<3.5?iD.x:0.;
  if(uTrack>0.){bool near=iB.w<.5;t=0.;if(s>3.5&&s<4.5)t=near?9.:12.;else if(near)t=s>.5&&s<1.5?8.:s>9.5?10.:s>4.5&&s<5.5&&color.r<.8?11.:0.;} // see CAR_FS
  vC=c*k;vPU=vec3(uv,t);}
`;
// Birds, butterflies and kites: iP = flap angle phase, flap size, neck dip 0..1, leg phase. bone 1/2 wings (w = along the span, hinge height), 3/5 legs left and right, 4 neck, 6 ribbon tail
const BIRD = `uniform vec3 uPiv[3];uniform float uWave;
void life(inout vec3 p,inout vec3 n){
  if(gone()){p=iA.xyz;vH=0.;return;} int t=int(aRig.x+.5);float w=aRig.y;
  if(t==1||t==2){float sd=t==1?1.:-1.,a=sd*iP.y*(sin(iP.x)*.8+.12+.5*w*sin(iP.x-.9));vec3 h=vec3(uPiv[0].x*sd,uPiv[0].yz);p=h+rZ(p-h,a);n=rZ(n,a);}
  else if(t==3||t==5){float a=.6*sin(iP.w+(t==3?0.:3.14));p=uPiv[1]+rX(p-uPiv[1],a);}
  else if(t==4){float a=-iP.z*w*1.9;p=uPiv[2]+rX(p-uPiv[2],a);n=rX(n,a);}
  else if(t==6){float a=uTime*2.3+iA.x-w*11.;p.x+=sin(a)*w*uWave;p.y+=cos(a*.7)*w*uWave*.35;}
  place(p,n);
}
void tint(){float s=aSlot;vec3 c=pow(color.rgb,vec3(2.2));if(s>.5)c=un(s<1.5?iC.x:s<2.5?iC.y:s<3.5?iC.z:iC.w);vM=vec3(.8,0.,0.);vC=c*color.a*2.0078;vPU=vec3(uv,0.);}
`;
const FRAG = `varying vec3 vC;varying vec3 vPU;varying vec3 vM;
vec3 cloth(vec3 c,vec3 P){float t=floor(P.z+.5);vec2 u=P.xy;if(t<.5)return c;
  if(t<1.5){vec2 q=u/.055;float f=1.-clamp(max(fwidth(q.x),fwidth(q.y))*1.1,0.,1.);vec2 g=mod(floor(q),2.);float v=g.x+g.y<.5?.74:g.x+g.y>1.5?.012:.16;return vec3(mix(.27,v,f));}   // poleng
  if(t<2.5){vec2 q=u/.085;q.x+=.5*mod(floor(q.y),2.);float f=1.-clamp(max(fwidth(q.x),fwidth(q.y))*1.2,0.,1.);vec2 r=abs(fract(q)-.5);float a=smoothstep(.07,.02,abs(length(r-vec2(.0,.24))-.17))+smoothstep(.09,.04,length(r));return mix(c,mix(c*.35,vec3(.62,.45,.2),.55),clamp(a,0.,1.)*f*.8);} // batik
  if(t<3.5){float q=u.y/.07,f=1.-clamp(fwidth(q)*1.2,0.,1.);return mix(c,vec3(.75),step(.6,fract(q))*f*.75);}  // stripes
  if(t<4.5){vec2 q=u/.13;vec2 i=floor(q);float h=fract(sin(dot(i,vec2(12.9,78.2)))*43758.5);vec2 r=fract(q)-.5-vec2(h-.5,fract(h*7.)-.5)*.4;float f=1.-clamp(max(fwidth(q.x),fwidth(q.y)),0.,1.),b=atan(r.y,r.x);return mix(c,mix(vec3(.8,.75,.6),c.gbr,h*.6),smoothstep(.04,.0,length(r)-.2-.07*cos(b*5.+h*6.))*f);} // flowers
  if(t<5.5){vec2 q=u/.03;float f=1.-clamp(max(fwidth(q.x),fwidth(q.y)),0.,1.);vec2 r=fract(q)-.5;return c*(1.-.28*smoothstep(.2,.1,length(r))*f);} // lace
  if(t<6.5){vec2 q=u/.07;float f=1.-clamp(max(fwidth(q.x),fwidth(q.y)),0.,1.);vec2 r=abs(fract(q)-.5);return mix(c,vec3(.62,.4,.09),smoothstep(.03,.0,abs(r.x+r.y-.3))*f*.9+.12);} // gold thread
  if(t>7.5)return c;vec2 q=u*vec2(240.,30.);float f=1.-clamp(fwidth(q.x)*.7,0.,1.);return c*(1.+.35*(fract(sin(dot(floor(q),vec2(12.9,78.2)))*43758.5)-.5)*f);} // fur
`;
// Near cars. vPU.z: 8 paint, 9 glass, 10 grille, 11 lamp glass, 12 glass of a far car. vLP, vLN = place and normal on the car, vLC = camera seen from the car + height of the belt line, vK = SPEC in vehicles.js.
const CAR_FS = `varying vec3 vLP,vLN;varying vec4 vLC,vK;
float ln(float d,float w){float f=fwidth(d)+1e-5;return (1.-smoothstep(w,w+f*1.3,abs(d)))*clamp(w*3./f,0.,1.);}
float egg(vec3 o,vec3 d,vec3 c,vec3 r){o=(o-c)/r;d/=r;float a=dot(d,d),b=dot(o,d),q=b*b-a*(dot(o,o)-1.);return q<0.?99.:b>0.?99.:(-b-sqrt(q))/a;}
vec3 inside(vec3 p){ // looks through the glass at two front seats, a driver on the right (the wheel is on the right here), a bench behind, and the windows on the other side
  vec3 d=normalize(p-vLC.xyz);float B=vLC.w,z=vK.w,back=vK.y==vK.z?z-.36:z-1.75,t=99.,h;vec3 c=vec3(.022,.024,.027);
  float tx=((d.x>0.?.7:-.7)-p.x)/(abs(d.x)<1e-4?1e-4:d.x),tz=((d.z>0.?z+.95:back)-p.z)/(abs(d.z)<1e-4?1e-4:d.z),e=min(tx,tz);vec3 q=p+d*e;
  if(q.y>B+.03&&q.y<B+.5&&!(tz<tx&&d.z<0.&&vK.y==vK.z))c=mix(vec3(.16,.185,.2),vec3(.3,.36,.4),smoothstep(B,B+.4,q.y));t=e;
  for(int i=0;i<2;i++){float s=i==0?-.37:.37;h=egg(p,d,vec3(s,B-.02,z-.24),vec3(.24,.3,.1));if(h<t){t=h;c=vec3(.055,.056,.06)*(1.+1.6*smoothstep(B-.2,B+.28,p.y+d.y*h));}h=egg(p,d,vec3(s,B+.32,z-.27),vec3(.125,.09,.06));if(h<t){t=h;c=vec3(.085,.087,.092);}}
  if(vK.y!=vK.z){h=egg(p,d,vec3(0.,B-.04,z-1.1),vec3(.64,.34,.12));if(h<t){t=h;c=vec3(.06,.061,.065);}}
  h=egg(p,d,vec3(-.37,B+.0,z-.05),vec3(.21,.27,.13));if(h<t){t=h;c=fract(vK.x*7.3+vLC.w)>.5?vec3(.2,.21,.23):vec3(.12,.17,.24);}
  h=egg(p,d,vec3(-.37,B+.32,z-.02),vec3(.088,.12,.1));if(h<t){t=h;vec3 q=p+d*h;c=q.y>B+.36||q.z<z-.05?vec3(.015,.013,.012):vec3(.24,.13,.08);}
  h=egg(p,d,vec3(0.,B-.06,z+.62),vec3(.78,.1,.16));if(h<t)c=vec3(.03); // dashboard
  return c;}
void car(inout vec3 c){vec3 p=vLP;float t=vPU.z,B=vLC.w,sd=smoothstep(.5,.8,abs(vLN.x)),y=p.y;
  if(t<8.5){float v=max(max(ln(p.z-vK.x,.006),ln(p.z-vK.y,.006)),ln(p.z-vK.z,.006))*step(.36,y)*step(y,B);v=max(v,ln(y-.36,.006)*step(vK.z,p.z)*step(p.z,vK.x));
    vec2 a=abs(vec2(min(abs(p.z-vK.y-.14),vK.y==vK.z?9.:abs(p.z-vK.z-.14)),y-B+.15));float f=fwidth(y)+1e-5;v=max(v,(1.-smoothstep(.085,.085+f,a.x))*(1.-smoothstep(.016,.016+f,a.y))*.85);c=mix(c,c*.1,v*sd);
    float up=smoothstep(.5,.8,vLN.y);c=mix(c,c*.22,up*(y<B+.06?ln(abs(p.x)-.61,.006)*step(vK.x+.12,p.z):ln(abs(p.x)-.44,.007)*.7));c*=mix(.5,1.,smoothstep(.2,.6,y))*(1.-.16*sd*smoothstep(B-.24,B-.3,y));}
  else if(t<9.5){float r=smoothstep(B+.02,B+.035+fwidth(y),y);c=mix(vec3(.012),inside(p),r);}
  else if(t<10.5){float q=fract(y/.042);c=mix(vec3(.012),vec3(.2,.205,.21),smoothstep(.62,.7,q)*(1.-clamp(fwidth(y)*18.,0.,1.)));}
  else if(t<11.5)c=mix(vec3(.035,.038,.042),vec3(.5,.53,.56),smoothstep(.3,.75,vLN.y+.35)*.6);}
`;
// the veil: things that would hide the bike dissolve in a fine grain instead of vanishing at once
const VEIL_FS = '#include <clipping_planes_fragment>\nif(vH>.5&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))<vH/15.)discard;';
const DECL = Object.entries(U).map(([k, u]) => `uniform ${typeof u.value === 'number' ? 'float' : 'vec3'} ${k};`).join('');
function hook(mat, key, vs, uniforms, depth) {
  const veh = vs.includes('uTrack'), vert = Object.keys(U).filter(k => vs.includes(k)).map(k => `uniform ${typeof U[k].value === 'number' ? 'float' : 'vec3'} ${k};`).join('');
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, uniforms); let v = sh.vertexShader.replace('#include <common>', '#include <common>\n' + vert + vs);
    if (depth) v = v.replace('#include <begin_vertex>', 'vec3 transformed=position,nn=vec3(0.,1.,0.);life(transformed,nn);'), sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH;').replace('#include <clipping_planes_fragment>', VEIL_FS);
    else { v = v.replace('#include <beginnormal_vertex>', 'vec3 lp=position,objectNormal=normal;life(lp,objectNormal);tint();').replace('#include <begin_vertex>', 'vec3 transformed=lp;').replace('#include <color_vertex>', '');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH;' + DECL + FRAG + (veh ? CAR_FS : '')).replace('#include <clipping_planes_fragment>', VEIL_FS).replace('#include <color_fragment>', 'diffuseColor.rgb=cloth(vC,vPU);' + (veh ? 'if(vPU.z>7.5&&vPU.z<11.5)car(diffuseColor.rgb);' : '')).replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>' + (veh ? '\nif(vPU.z>8.5&&vPU.z<9.5||vPU.z>11.5)material.specularColorBlended=vec3(.15,.165,.18);' : '')).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vM.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vM.y;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vC*vM.z;'); }
    sh.vertexShader = v; mat.userData.shader = sh;
  }; mat.customProgramCacheKey = () => 'life-' + key + (depth ? '-d' : ''); return mat;
}
/** kind: 'rig' | 'veh' | 'bird'. Returns { mat, depth }. */
export function lifeMaterial(kind, { piv = [], fem = 0, eb = .5, tail = .25, track = 0, wave = 0, double = false } = {}) {
  const src = COMMON + (kind === 'rig' ? `\n#define FEM ${fem}\n#define EB ${eb.toFixed(2)}\n#define TAIL ${tail.toFixed(2)}\n` + RIG : kind === 'veh' ? VEH : BIRD), n = kind === 'rig' ? 7 : 3, P = Array.from({ length: n }, (_, i) => new THREE.Vector3(...(piv[i] || [0, 0, 0])));
  const u = kind === 'rig' ? { uPose: { value: poseTex }, uPiv: { value: P } } : kind === 'veh' ? { uTrack: { value: track } } : { uPiv: { value: P }, uWave: { value: wave } }, key = kind + fem + eb + tail, side = double ? THREE.DoubleSide : THREE.FrontSide;
  return { mat: hook(new THREE.MeshStandardMaterial({ side, vertexColors: true }), key + double, src, u), depth: hook(new THREE.MeshDepthMaterial({ side }), key, src.replace(/void tint\(\)\{[\s\S]*$/, ''), u, true) };
}
// ---------------------------------------------------------------- instances
export const STRIDE = 20;
/** How far the next instances are dissolved: 0 = solid .. 15 = gone. Set by env.show in index.js; travels to the shader on top of the scale (scale + 8 * k). */
export const VEIL = { k: 0 };
export class Crowd {
  constructor(scene, geo, { mat, depth }, cap, { shadow = true, receive = true, name = '' } = {}) {
    this.cap = cap; this.n = 0; this.a = new Float32Array(cap * STRIDE); const b = this.buf = new THREE.InstancedInterleavedBuffer(this.a, STRIDE, 1); b.setUsage(THREE.DynamicDrawUsage); this.geo = geo; this.tris = geo.userData.tris;
    ['iA', 'iB', 'iP', 'iC', 'iD'].forEach((k, i) => geo.setAttribute(k, new THREE.InterleavedBufferAttribute(b, 4, i * 4))); geo.instanceCount = 0;
    const m = this.mesh = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = receive; m.customDepthMaterial = depth; m.matrixAutoUpdate = false; m.visible = false; m.name = 'life:' + name; scene.add(m);
  }
  begin() { this.n = 0; }
  /** Returns the offset of a fresh instance in this.a, or -1 when full. Pass x..brake here, colours with paint(). */
  add(x, y, z, s, yaw, pitch, roll, bits, p0, p1, p2, p3) { if (this.n >= this.cap) return -1; const a = this.a, o = this.n++ * STRIDE; a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = s + 8 * VEIL.k; a[o + 4] = yaw; a[o + 5] = pitch; a[o + 6] = roll; a[o + 7] = bits; a[o + 8] = p0; a[o + 9] = p1; a[o + 10] = p2; a[o + 11] = p3; return o; }
  paint(o, c0 = 0, c1 = 0, c2 = 0, c3 = 0, d0 = 0, d1 = 0, d2 = 0, d3 = 0) { if (o < 0) return; const a = this.a; a[o + 12] = c0; a[o + 13] = c1; a[o + 14] = c2; a[o + 15] = c3; a[o + 16] = d0; a[o + 17] = d1; a[o + 18] = d2; a[o + 19] = d3; }
  end() { const n = this.n; this.geo.instanceCount = n; this.mesh.visible = n > 0; if (n) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, n * STRIDE); this.buf.needsUpdate = true; } }
}
