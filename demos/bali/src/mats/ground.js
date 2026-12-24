// Ground, pavement, concrete and water materials. The surfaces themselves are drawn in groundtex.js; what lies where comes from layers/ground.js.
import * as THREE from 'three';
import { patch } from '../uniforms.js';
import { groundTextures, LAYERS } from './groundtex.js';
const splatTex = t => { const x = new THREE.DataTexture(t.data, t.w, t.h, THREE.RGBAFormat); x.magFilter = THREE.LinearFilter; x.minFilter = THREE.LinearMipmapLinearFilter; x.generateMipmaps = true; x.anisotropy = 4; x.needsUpdate = true; return x; };
const lin = h => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; }, fl = v => { const s = String(+(+v).toFixed(4)); return /[.e]/.test(s) ? s : s + '.'; };
const names = Object.keys(LAYERS), L = Object.fromEntries(names.map((n, i) => [n, `${i}.,`])), M = LAYERS;
/** patch() plus the surface stack (a texture array, which patch() cannot declare). */
function surf(ctx, mat, key, s, extra = {}) {
  const G = groundTextures(ctx); patch(mat, key, { ...s, fragmentPars: (ctx.quality.level === 'low' ? '#define LITE\n' : '') + PARS + (s.fragmentPars || '') }, { uN: { value: G.nt }, ...extra }); const f = mat.onBeforeCompile; mat.onBeforeCompile = sh => { f(sh); sh.uniforms.uTx = { value: G.tx }; }; return mat;
}
const PARS = `
uniform highp sampler2DArray uTx; vec2 gDx,gDy; float gRough=.95,gH=0.,gPud=0.,gPx=.01; vec3 gN;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float sq(float x){return x*x;} // pow() of a negative number is undefined
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
const mat2 TOWN=mat2(.9383,-.3457,.3457,.9383); // most streets run 20 degrees off north
const mat2 TURN=mat2(.7986,.6018,-.6018,.7986);
vec4 tx(float l,vec2 p,float m){return textureGrad(uTx,vec3(p/m,l),gDx/m,gDy/m);}
vec4 tx2(float l,vec2 p,float m,float k){
#ifdef LITE
  return tx(l,p,m);
#endif
  float w=smoothstep(.4,.6,k);vec4 a=tx(l,p,m);if(w<=0.)return a;vec2 q=TURN*p+.37;vec4 b=textureGrad(uTx,vec3(q/(m*1.31),l),TURN*gDx/(m*1.31),TURN*gDy/(m*1.31));return mix(a,b,w);}
/** Blotches with no visible repeat: two layers at odd angles and scales. */
vec4 blot(vec2 p){
#ifdef LITE
  return texture2D(uN,p/21.7);
#endif
  vec4 a=texture2D(uN,p/17.3+.31),b=texture2D(uN,TURN*p/26.7);return clamp((a+b-1.)*.75+.5,0.,1.);}
/** From far away use blotches so large that their repeat never shows. */
vec4 wide(vec2 p){return clamp((texture2D(uN,TURN*p/197.)+texture2D(uN,p.yx/271.)-1.)*.8+.5,0.,1.);}
void setPx(vec2 p){gDx=dFdx(p);gDy=dFdy(p);gPx=max(max(length(gDx),length(gDy)),1e-4);}
/** How much of this pixel a line of half width h covers, at distance d from its middle. */
float line(float d,float h){return clamp((h+.5*gPx-abs(d))/gPx,0.,1.)*min(1.,2.*h/gPx);}
float edge(float d){return clamp(.5-d/max(gPx,.02),0.,1.);}
float hb(float w,float a,float b){return clamp(w*1.7-.35+(a-b)*.35,0.,1.);}
vec2 ripples(vec2 p){vec2 g=vec2(0.);for(int k=0;k<2;k++){vec2 q=p*(2.6+float(k)*1.9)+float(k)*7.3,c=floor(q),f=fract(q)-.5;float h=h21(c),t=fract(uTime*(.8+h*.5)+h*7.);vec2 d=f-(vec2(h21(c+3.1),h21(c+8.7))-.5)*.45;float r=length(d);g+=d/max(r,.02)*sin((r-t*.45)*42.)*smoothstep(.1,0.,abs(r-t*.45))*(1.-t);}return g;}
/** Rain: darkens porous surfaces, then fills the low spots. flatness 0..1, low = 1 in hollows. */
void rain(inout vec3 c,float flatness,float low,float porous){if(uWet<=.001)return;float w=smoothstep(0.,.45,uWet);c*=mix(1.,mix(.8,.5,porous),w);gRough=mix(gRough,mix(.34,.5,porous),w);gPud=smoothstep(.9-uWet*.27,.97-uWet*.27,low)*flatness*smoothstep(.15,.5,uWet);c=mix(c,c*.6+vec3(.012,.011,.008),gPud);gRough=mix(gRough,.045,gPud);gH*=1.-gPud*.97;}
/** Bump from the height the colour step left in gH (metres). */
vec3 bump(vec3 n,float k){vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,n),r2=cross(n,sx);float det=dot(sx,r1);vec3 g=sign(det)*(dFdx(gH)*r1+dFdy(gH)*r2);vec3 r=abs(det)*n-k*g;float l=dot(r,r);return l>1e-24?r/sqrt(l):n;} // edge on, det is 0 and normalize() would give NaN
vec3 wetNormal(vec3 n){if(gPud>.02){vec2 r=ripples(vWorld.xz)*(1.-smoothstep(.01,.05,gPx))*.35*smoothstep(.3,.8,uWet);n=normalize(mix(n,normalize((viewMatrix*vec4(r.x,1.,r.y,0.)).xyz),gPud));}return n;}
/** Sky mirrored in water when the scene has no environment map. */
vec3 skyMirror(vec3 n,float k){
#if !defined(USE_ENVMAP) && defined(USE_FOG)
  float f=.02+.98*pow(1.-clamp(dot(normalize(vViewPosition),n),0.,1.),5.);return fogColor*f*k;
#else
  return vec3(0.);
#endif
}`;
const NORMAL = k => `normal=bump(normal,${k});normal=wetNormal(normal);`, ROUGH = 'roughnessFactor=gRough;', EMIT = 'totalEmissiveRadiance+=skyMirror(normal,gPud*.9+smoothstep(.5,1.,uWet)*.12);';
// ---------------------------------------------------------------- the ground itself
function ground(ctx, node, T) {
  const a = splatTex(T.groundA), b = splatTex(T.groundB), c = splatTex(T.groundC), m = new THREE.MeshStandardMaterial({ roughness: .95, vertexColors: true }), NA = T.groundA.w, NB = T.groundB.w;
  surf(ctx, m, 'ground' + NB, {
    fragmentPars: `
    vec4 roadTop(vec2 P,float d,float mid,float dash,vec4 N0,vec4 N1,vec4 N2){ // asphalt: colour + height
      vec4 a=tx2(${L.asphalt}P,${fl(M.asphalt)},N1.a);vec3 c=a.rgb*mix(1.,1.75,smoothstep(.3,.75,N0.r*.6+N1.a*.4));float h=a.a*.006;
      vec2 q=TOWN*P/vec2(3.7,5.3),pc=floor(q),pf=fract(q);float r=h21(pc);                       // mended patches
      if(r<.2){vec2 s=vec2(.16+.2*h21(pc+1.3),.12+.24*h21(pc+2.7)),e=(abs(pf-.5)-s)*vec2(3.7,5.3);float pd=max(e.x,e.y)+(N2.g-.5)*.12,in_=1.-smoothstep(-.03,.03+gPx,pd);c=mix(c,a.rgb*(r<.13?.78:1.5),in_*.85);c*=1.-.45*line(pd,.022);h+=in_*.006;}
      float ck=texture2D(uN,P/6.1).b*smoothstep(.47,.62,N1.g*.5+N0.a*.5);c*=1.-.62*ck;h-=ck*.006;
      float tr=(exp(-sq((mid-.72)/.3))+exp(-sq((mid-2.2)/.34)))*step(mid,3.9);c*=1.-.13*tr;h*=1.-.5*tr;gRough=.93-.2*tr;c*=1.-.22*exp(-sq((mid-1.46)/.24))*smoothstep(.35,.7,N1.r);
      float du=smoothstep(-1.1,.05,d+(N2.r-.5)*.9);c=mix(c,${lin('#8d7c66')}*(.75+.5*a.a),du*.48);
      float worn=smoothstep(.28,.5,a.a*.35+N2.a*.65);                                              // paint
      float pt=max(line(mid,.06)*smoothstep(.495,.505,dash),line(d+.3,.05)*step(mid,3.95)*smoothstep(.1,.16,dash)*.8);c=mix(c,${lin('#d8d3c4')}*(.75+.35*a.a),pt*mix(.35,.92,worn));h+=pt*.001;
      return vec4(c,h);
    }
    vec4 laneTop(vec2 P,float d,float kind,float s,vec4 N0,vec4 N1,vec4 N2){
      vec3 c;float h;vec2 q=TOWN*P;
      if(kind>.62&&kind<.88){vec4 a=textureGrad(uTx,vec3(q/${fl(M.slabs)},${L.slabs.slice(0, -1)}),TOWN*gDx/${fl(M.slabs)},TOWN*gDy/${fl(M.slabs)});c=a.rgb*mix(.8,1.1,N1.r)*(.9+.2*h21(floor(q/.4)));h=a.a*.005;}
      else if(kind>.75){vec4 a=textureGrad(uTx,vec3(q/${fl(M.blocks)},${L.blocks.slice(0, -1)}),TOWN*gDx/${fl(M.blocks)},TOWN*gDy/${fl(M.blocks)});vec2 g=abs(fract(q/5.6)-.5)*5.6;float band=1.-smoothstep(.2,.22+gPx,min(g.x,g.y));vec3 red=mix(${lin('#97665a')},${lin('#85604f')},N2.g)/${lin('#96938c')},grey=vec3(1.,.98,.93);c=a.rgb*mix(mix(grey,red,step(.66,h21(floor(q/5.6)))*(1.-.45*smoothstep(.05,.3,gPx))),grey*.84,band)*mix(.74,1.04,N1.r);h=a.a*.007;}
      else if(kind>.25){vec4 a=textureGrad(uTx,vec3(q/${fl(M.kajeng)},${L.kajeng.slice(0, -1)}),TOWN*gDx/${fl(M.kajeng)},TOWN*gDy/${fl(M.kajeng)});c=a.rgb*mix(.82,1.08,N1.r);h=a.a*.008;}
      else{vec4 a=tx2(${L.concrete}P,${fl(M.concrete)},N1.a);c=a.rgb*mix(.72,1.05,N0.g*.5+N1.r*.5);float j=line((s-.5)*4.,.012);c*=1.-.6*j;h=a.a*.004-j*.006;float ck=texture2D(uN,P/5.3+.4).b*smoothstep(.5,.6,N1.g);c*=1.-.5*ck;h-=ck*.004;}
      float mo=smoothstep(-.75,.05,d+(N2.r-.5)*.8+(N1.a-.5)*.5);c=mix(c,${lin('#4c5233')}*(.5+.9*h*140.*.5),mo*.62);gRough=.9;return vec4(c,h);
    }`,
    color: `
    vec3 tint=vColor.rgb;vec2 P=vWorld.xz,tuv=(P-uTile.xy)/uTile.z;setPx(P);
    float lost=step(.002,max(max(-tuv.x,tuv.x-1.),max(-tuv.y,tuv.y-1.)));                          // beyond the edge of the map
    vec4 A=texture2D(uA,(tuv*${NA - 2}.+1.)/${NA}.),C=texture2D(uC,(tuv*${NA - 2}.+1.)/${NA}.),B=texture2D(uB,(tuv*${NB - 2}.+1.)/${NB}.);if(lost>.5){A=vec4(1.);C=vec4(1.,0.,1.,0.);B=vec4(0.,1.,0.,1.);}
    float dR=A.r*5.1-2.,dP=A.g*5.1-2.,dW=A.b*5.1-2.,mid=abs(A.a-.502)*8.,wat=C.b*5.1-2.,dD=B.a*5.1-2.,ao=C.a;
    gN=inverseTransformDirection(normalize(vNormal),viewMatrix);float slope=1.-gN.y,far=smoothstep(.06,.4,gPx);
    vec4 N0=wide(P/.6),N1=mix(blot(P),wide(P),smoothstep(.1,.5,gPx)),N2=mix(texture2D(uN,P/4.1+.77),vec4(.5),smoothstep(.06,.3,gPx));
    float k=(N1.r-.5)*1.1+(N2.g-.5)*.5,wj=smoothstep(.36,.6,B.g+k*.55),wg=smoothstep(.36,.6,B.b+k*.7),wp=smoothstep(.4,.6,B.r+k*.3);
    // bare swept earth, with grass and moss creeping in
    vec4 s=tx2(${L.soil}P,${fl(M.soil)},N1.r);vec3 col=s.rgb*mix(vec3(.72,.72,.7),vec3(1.08,1.04,.96),N0.g*.5+N1.a*.5)*mix(vec3(1.),tint,.6);float hh=s.a;gH=s.a*.012;
    float creep=smoothstep(.34,.7,N1.a*.5+N0.r*.3+N2.a*.2);wg=max(wg,creep*(1.-ao)*.92);
    if(wg>.003){vec4 g=tx2(${L.grass}P,${fl(M.grass)},N1.g);float w=hb(wg,g.a,hh);vec3 gc=g.rgb*mix(vec3(.72,.86,.7),vec3(1.18,1.1,.82),N0.g*.45+N1.r*.55)*tint;gc=mix(gc,gc*vec3(1.35,1.08,.7),smoothstep(.55,.8,N1.a)*.6);col=mix(col,gc,w);gH=mix(gH,g.a*.03,w);hh=mix(hh,g.a,w);}
    if(wj>.003){vec4 g=tx2(${L.litter}P,${fl(M.litter)},N1.a);float w=hb(wj,g.a,hh);vec3 jc=g.rgb*mix(vec3(.62,.66,.6),vec3(1.,1.02,.92),N1.r);float fern=smoothstep(.4,.58,N1.g*.4+N2.a*.6);vec4 u=tx(${L.grass}P*1.0,${fl(M.grass * 1.5)});jc=mix(jc,u.rgb*vec3(.55,.8,.5),fern*.85);
      float mot=far>0.?vn(P/7.3)*.55+vn(TURN*P/3.4)*.3+vn(P/19.)*.15:.5;vec3 canopy=mix(${lin('#1c3817')},${lin('#4f7834')},smoothstep(.22,.8,mot))*mix(.75,1.2,N0.r);jc=mix(jc,canopy,far*.9)*mix(vec3(1.),tint,.7);col=mix(col,jc,w);gH=mix(gH,g.a*.03,w);}
    if(wp>.003){vec3 pc=mix(s.rgb*vec3(.62,.6,.55),mix(${lin('#55752f')},${lin('#7d9a45')},N1.r)*(.7+.35*N1.g+.25*vn(P/9.)),.35+.5*far);col=mix(col,pc,wp);gRough=mix(gRough,.7,wp);}
    // gorge walls: paras stone under moss
    float rk=smoothstep(.2,.36,slope+k*.08+(1.-smoothstep(0.,2.5,wat))*.1);vec3 rp=vec3(P.x,vWorld.y*1.15,P.y)/${fl(M.rock * 1.9)},rx=dFdx(rp),ry=dFdy(rp);float rs=smoothstep(.4,.6,abs(gN.x)/(abs(gN.x)+abs(gN.z)+1e-4)); // painted on from the south and from the east, whichever the wall faces
    if(rk>.003){vec4 r=vec4(0.);if(rs<.999)r+=textureGrad(uTx,vec3(rp.xy,${L.rock.slice(0, -1)}),rx.xy,ry.xy)*(1.-rs);if(rs>.001)r+=textureGrad(uTx,vec3(rp.zy,${L.rock.slice(0, -1)}),rx.zy,ry.zy)*rs;float rn=1.-smoothstep(.008,.05,gPx);if(rn>0.){vec2 rq=(rs>.5?rp.zy:rp.xy)*3.7+.31,ra=(rs>.5?rx.zy:rx.xy)*3.7,rb=(rs>.5?ry.zy:ry.xy)*3.7;vec4 r2=textureGrad(uTx,vec3(rq,${L.rock.slice(0, -1)}),ra,rb);r.rgb*=mix(1.,.45+r2.a*1.1,rn);r.a=mix(r.a,r.a*.6+r2.a*.4,rn);}float gr=smoothstep(.32,.58,N1.a*.5+N2.r*.5);vec3 rc=mix(r.rgb*mix(vec3(.8),vec3(1.15,1.08,.95),N1.r),${lin('#3f5a26')}*(.5+r.a),gr*.75);rc=mix(rc,mix(${lin('#243f1c')},${lin('#4a6a30')},vn(P/5.+vWorld.y*.2)),far*.8);col=mix(col,rc,rk);gH=mix(gH,r.a*.06,rk);}
    float bank=1.-smoothstep(-.2,2.2,wat+(N2.r-.5));col=mix(col,col*vec3(.5,.52,.45),bank*(uTile.w>.5?.8:.5));gRough=mix(gRough,.82,bank);
    // foot of walls, verges, dirt paths
    col=mix(col,col*vec3(.55,.58,.48),ao*ao*.7);
    float ve=1.-smoothstep(.1,1.5,min(dR,dP+.3)+(N2.r-.5)*1.3);ve*=smoothstep(-.1,.2,dW);col=mix(col,s.rgb*vec3(1.12,1.08,1.),ve*.72*(1.-rk));
    float pa=1.-smoothstep(-.3,.28,dD+(N2.g-.5)*.5+(N1.r-.5)*.35);if(pa>.003){vec3 pc=s.rgb*mix(1.,1.38,smoothstep(.1,-.5,dD));col=mix(col,pc,pa);gH=mix(gH,s.a*.01,pa);}
    float porous=.9,soft=1.;
    // paving under and around the raised pavements
    float wk=edge(dW)*step(0.,dW+1.99);if(wk>.003){vec2 q=TOWN*P;vec4 a=textureGrad(uTx,vec3(q/${fl(M.slabs)},${L.slabs.slice(0, -1)}),TOWN*gDx/${fl(M.slabs)},TOWN*gDy/${fl(M.slabs)});col=mix(col,a.rgb*mix(.85,1.1,N1.r),wk);gH=mix(gH,a.a*.005,wk);porous=mix(porous,.7,wk);}
    float pv=edge(dP+(N2.g-.5)*.12*(1.-step(.6,C.g)));if(pv>.003){vec4 r=laneTop(P,dP,C.g,C.r,N0,N1,N2);r.rgb*=1.-ao*.3;col=mix(col,r.rgb,pv);gH=mix(gH,r.a,pv);porous=mix(porous,.7,pv);}
    float rd=edge(dR+(N2.g-.5)*.24*smoothstep(-.1,.1,dW)*(1.-pv));if(rd>.003){vec4 r=roadTop(P,dR,mid,C.r,N0,N1,N2);col=mix(col,r.rgb,rd);gH=mix(gH,r.a,rd);porous=mix(porous,.55,rd);}
    float wet=0.;if(uTile.w>.5){wet=(1.-smoothstep(-.4,.4,wat))*(1.-rd)*(1.-pv);col=mix(col,mix(${lin('#4c5236')},${lin('#6d6c48')},N2.r),wet);gRough=mix(gRough,.42,wet);}
    else{wet=(1.-smoothstep(-.48,-.02,wat+(N2.g-.5)*.4))*(1.-rd)*(1.-pv);if(wet>.003){float lap=1.-smoothstep(-.66,-.34,wat);col=mix(col,mix(s.rgb*vec3(1.25,1.22,1.08),mix(${lin('#6a6748')},${lin('#948b68')},N2.r),.35+.4*lap),wet);gH=mix(gH,s.a*.012,wet);gRough=mix(gRough,mix(.5,.14,lap),wet);}} // silt and gravel along the water, shining where it laps: no hard dark line
    if(rk<.99)rain(col,smoothstep(.985,.998,gN.y)*(1.-wet)*(1.-.75*max(wg,wj)*(1.-max(rd,max(pv,wk)))),(1.-N1.r)*.55+(1.-N2.a)*.45+.16*exp(-sq((dR+.35)/.3)),porous);
    diffuseColor.rgb=col;`,
    rough: ROUGH, normal: NORMAL('(1.-smoothstep(.02,.12,gPx))'), emissive: EMIT,
  }, { uA: { value: a }, uB: { value: b }, uC: { value: c }, uTile: { value: new THREE.Vector4(node.x, node.z, node.size, node.lod) } });
  m.userData.cast = false; m.userData.dispose = () => { a.dispose(); b.dispose(); c.dispose(); }; return m;
}
ground.perTile = true;
const UV = { vertexPars: 'varying vec2 vUv2;', vertex: 'vUv2=uv;' };
// ---------------------------------------------------------------- raised pavements, kerbs, drain lids, bridge asphalt, zebra paint (kinds: layers/roadside.js)
function pavement(ctx) {
  const m = new THREE.MeshStandardMaterial({ roughness: .9, vertexColors: true });
  surf(ctx, m, 'pavement', { ...UV, fragmentPars: 'varying vec2 vUv2;', color: `
    vec3 tint=vColor.rgb;vec2 P=vWorld.xz,q=vUv2;setPx(q);float kd=vAux.x*5.;vec3 c;float porous=.7;
    vec4 N0=texture2D(uN,P/83.),N1=blot(P),N2=texture2D(uN,P/4.1+.77);
    if(kd<.5){vec4 a=tx(${L.slabs}q-vec2(.14,0.),${fl(M.slabs)});vec2 id=floor(vec2(q.x-.14,q.y)/.4);float r=h21(id+floor(vAux.w*9.));c=a.rgb*tint*mix(.8,1.12,N1.r)*(.9+.2*r);gH=a.a*.005;
      if(r<.035){c*=.62;gH*=.3;}                                                                    // a broken or missing slab
      if(vAux.z>.5){float t=line(q.x-.74,.15);vec2 b=vec2(fract((q.x-.59)/.075)-.5,fract(q.y/.3)-.5);float rib=smoothstep(.3,.2,abs(b.x))*smoothstep(.47,.43,abs(b.y));c=mix(c,${lin('#a88a3c')}*(.6+.45*rib)*mix(.6,1.1,N2.a),t*.85);gH=mix(gH,rib*.005,t);}
      float mo=smoothstep(1.05,1.5,q.x+(N2.r-.5)*.8);c=mix(c,${lin('#4c5233')}*(.4+a.a),mo*.45);}
    else if(kd<1.5){vec4 a=tx(${L.concrete}q,${fl(M.concrete)});c=a.rgb*tint*mix(.75,1.02,N2.r);gH=a.a*.004;float jt=line(fract(q.y/1.1)*1.1-.55,.008);c*=1.-.6*jt;
      if(vAux.y>.5){float st=step(.5,fract(q.y/2.2)),wear=smoothstep(.3,.55,a.a*.4+N2.a*.6);c=mix(c,mix(${lin('#26262a')},${lin('#d9d5c8')},st),mix(.35,.9,wear));}
      c=mix(c,${lin('#5b5340')},smoothstep(-.06,-.15,q.x)*.45);}
    else if(kd<2.5){vec4 a=tx2(${L.asphalt}q,${fl(M.asphalt)},N1.a);float mid=abs(q.x);c=a.rgb*mix(1.,1.7,smoothstep(.3,.75,N0.r*.6+N1.a*.4));gH=a.a*.006;float tr=(exp(-sq((mid-.72)/.3))+exp(-sq((mid-2.2)/.34)))*vAux.y;c*=1.-.13*tr;gRough=.93-.2*tr;porous=.55;
      float pt=line(mid,.06)*step(.5,fract(q.y/8.))*vAux.y;c=mix(c,${lin('#d8d3c4')},pt*mix(.35,.9,smoothstep(.28,.5,N2.a)));}
    else if(kd<3.5){float fr=max(abs(q.x-.21)-.17,abs(q.y-.3)-.26);c=mix(${lin('#6b655a')},${lin('#0c0c0b')},step(fr,0.)*step(abs(abs(q.x-.21)-.085),.066)*step(abs(fract(q.y/.075)-.5),.27));gH=0.;gRough=.85;}
    else if(kd<4.5){float n=floor(q.y/.62),r=h21(vec2(n,floor(P.x/40.)+floor(P.y/40.)*7.));vec4 a=tx(${L.concrete}q+r*3.,${fl(M.concrete)});vec2 f=vec2(q.x/.5,fract(q.y/.62));float gap=min(min(f.x,1.-f.x)*.5,min(f.y,1.-f.y)*.62);c=a.rgb*mix(.62,.98,r)*mix(.8,1.05,N2.r);gH=a.a*.004;float g=1.-smoothstep(.008,.014+gPx,gap);
      if(r<.09){vec2 e=min(f,1.-f)*vec2(.5,.62);float in_=smoothstep(.05,.06+gPx,min(e.x,e.y));c=mix(c,mix(${lin('#14130f')},${lin('#4b4436')},smoothstep(.2,1.,f.x)*.5),in_);gRough=mix(gRough,.7,in_);}
      else{float ho=smoothstep(.02,.012,length(vec2((f.x-.5)*.5,(fract(f.y*2.)-.5)*.31)))*step(.5,r);c=mix(c,vec3(.01),max(g*.85,ho));gH-=g*.01;}
      c=mix(c,${lin('#4c5233')}*(.4+a.a),smoothstep(.45,.7,N2.r*.5+N1.a*.5)*.5);}
    else{vec4 a=tx(${L.asphalt}q,${fl(M.asphalt)});c=mix(a.rgb*1.35,${lin('#d8d3c4')}*(.75+.35*a.a),mix(.2,.92,smoothstep(.3,.52,a.a*.35+N2.a*.65)));gH=a.a*.005;porous=.5;}
    gN=inverseTransformDirection(normalize(vNormal),viewMatrix);rain(c,smoothstep(.97,.995,gN.y),(1.-N1.r)*.55+(1.-N2.a)*.45-.04,porous);diffuseColor.rgb=c;`,
    rough: ROUGH, normal: NORMAL('(1.-smoothstep(.02,.1,gPx))'), emissive: EMIT });
  m.userData.cast = false; return m;
}
// ---------------------------------------------------------------- cast concrete, boulders, weathered timber and painted steel. aux: x moss, y wood, z metal, w random
function concrete(ctx) {
  const G = groundTextures(ctx), inv = n => { const a = G.mean[n], l = (a[0] + a[1] + a[2]) / 3; return `(1./vec3(${a.map(v => fl((v + l) / 2)).join()}))`; }, m = new THREE.MeshStandardMaterial({ roughness: .9, vertexColors: true });
  return surf(ctx, m, 'concrete', { ...UV, fragmentPars: 'varying vec2 vUv2;', color: `
    vec3 tint=vColor.rgb,c;vec2 q=vUv2;setPx(q);gN=inverseTransformDirection(normalize(vNormal),viewMatrix);vec2 P=vWorld.xz;
    vec4 N1=texture2D(uN,(P+vWorld.y*.7)/9.3),N2=texture2D(uN,(P.yx+vWorld.y)/2.7);float porous=.75;
    if(vAux.z>.4){c=tint*mix(.82,1.12,N2.r);float ru=smoothstep(.56,.72,N2.a*.6+N1.r*.4);c=mix(c,${lin('#6b4428')}*(.6+.6*N2.g),ru*.7*step(.03,tint.g));gRough=mix(.5,.9,ru);porous=.1;}
    else if(vAux.y>.4){float n=floor(q.y/.19),r=h21(vec2(n,3.)),f=fract(q.y/.19);vec4 a=tx(${L.concrete}vec2(q.x*.35,q.y*3.)+r*2.,${fl(M.concrete)});c=tint*mix(.62,1.18,r)*(.6+.8*a.a);float g=1.-smoothstep(.03,.07+gPx*5.,min(f,1.-f));c*=1.-.8*g;gH=-g*.01+a.a*.002;}
    else if(vAux.w<.02){vec4 a=tx(${L.rock}q,${fl(M.rock * .5)});c=tint*a.rgb*${inv('rock')}*mix(.75,1.15,N1.r);gH=a.a*.03;}
    else{vec4 a=tx2(${L.concrete}q,${fl(M.concrete)},N1.a);c=tint*a.rgb*${inv('concrete')}*mix(.78,1.08,N1.r);gH=a.a*.005;float dr=smoothstep(.45,.7,texture2D(uN,vec2(dot(P,vec2(.7,.7))/1.9,vWorld.y/23.)).r)*(1.-smoothstep(.2,.7,abs(gN.y)));c*=1.-.35*dr;}
    float mo=vAux.x*smoothstep(.62-vAux.x*.35,.8-vAux.x*.3,N2.r*.5+N1.a*.35+.25*max(gN.y,0.));c=mix(c,mix(${lin('#2c3320')},${lin('#5a6a35')},N2.g)*(.6+gH*20.),mo*.85);
    rain(c,smoothstep(.98,.998,gN.y),(1.-N2.a)*.8,porous);diffuseColor.rgb=c;`,
    rough: ROUGH, normal: NORMAL('(1.-smoothstep(.02,.1,gPx))'), emissive: EMIT });
}
// ---------------------------------------------------------------- flowing water
function river(ctx) {
  const m = new THREE.MeshStandardMaterial({ roughness: .1, metalness: 0, transparent: true }); m.userData.cast = false; m.userData.order = 2;
  surf(ctx, m, 'river', { ...UV, fragmentPars: 'varying vec2 vUv2;float gFoam;', color: `
    vec2 q=vUv2;setPx(q);float rap=vAux.x,dep=vAux.y*1.5,t=uTime,ang=(texture2D(uN,q/23.).r-.5)*1.6;vec2 w=q+vec2(sin(q.y*.35)*.3+ang,0.);
    vec4 n1=texture2D(uN,vec2(w.x/3.4,(w.y-t*.85)/9.)),n2=texture2D(uN,vec2(w.x/1.7+.4,(w.y-t*1.35)/4.3)),n3=texture2D(uN,vec2(w.x/.9,(w.y-t*2.1)/2.1));
    gH=(n1.r*.05+n2.a*.035+n3.g*.012*(1.+rap))*(1.+rap*1.6);
    vec3 c=mix(${lin('#5f5b3c')},mix(${lin('#3f4629')},${lin('#29331f')},n1.a),smoothstep(.0,.55,dep));c=mix(c,${lin('#6e6442')},smoothstep(.55,.8,n1.r)*.2);
    float near=1.-smoothstep(.0,.22,dep),f=n2.a*.55+n3.r*.45;gFoam=smoothstep(.8-rap*.2,.92-rap*.17,f+n1.g*.08*rap)*(.2+.8*rap);gFoam=max(gFoam,near*smoothstep(.55,.7,f+.06*sin(t*1.7+q.y))*.55*smoothstep(.02,.08,dep));
    c=mix(c,${lin('#dcdccb')},gFoam);diffuseColor.rgb=c;diffuseColor.a=max(smoothstep(.0,.2,dep)*.93,gFoam*.8*smoothstep(0.,.05,dep))*(1.-vAux.z);gRough=mix(mix(.13,.42,smoothstep(.03,.35,gPx)),.7,gFoam);`,
    rough: ROUGH, normal: `normal=bump(normal,.8*(1.-smoothstep(.02,.16,gPx)));if(uWet>.3){vec2 r=ripples(vWorld.xz)*(1.-smoothstep(.01,.06,gPx))*.3*uWet;normal=normalize(normal+(viewMatrix*vec4(r.x,0.,r.y,0.)).xyz);}`, emissive: 'totalEmissiveRadiance+=skyMirror(normal,.6*(1.-gFoam));' });
  const f = m.onBeforeCompile; m.onBeforeCompile = sh => { f(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor*=.7;material.specularF90=.55;'); }; return m; // muddy water mirrors less
}
// ---------------------------------------------------------------- swimming pools and garden ponds, seen through to a tiled floor
function pool(ctx) {
  const m = new THREE.MeshStandardMaterial({ roughness: .05 }); m.userData.cast = false;
  return surf(ctx, m, 'pool', { ...UV, fragmentPars: 'varying vec2 vUv2;', color: `
    vec2 P=vWorld.xz;setPx(P);vec3 V=normalize(uCam-vWorld);float pond=vAux.x,t=uTime;vec4 n1=texture2D(uN,P/2.9+vec2(t*.021,t*.013)),n2=texture2D(uN,P.yx/1.7-vec2(t*.017,-t*.024));gH=(n1.a+n2.a)*.012;vec2 wob=vec2(n1.r-.5,n2.r-.5)*.25,Q=TOWN*(P-V.xz/max(V.y,.25)*.85+wob);
    vec2 g=abs(fract(Q/.3)-.5)*.3;float jo=line(.15-max(g.x,g.y),.012),r=h21(floor(Q/.3));vec3 tile=mix(mix(${lin('#3fa9a4')},${lin('#2f8f9c')},step(.5,vAux.z)),${lin('#4c9f86')},step(.8,vAux.z));tile*=.85+.3*r;tile=mix(tile,tile*1.35,jo*.6);
    float ca=1.-abs(texture2D(uN,P/2.3+vec2(t*.03,0.)).a-texture2D(uN,P/2.3-vec2(0.,t*.028)).a)*4.;tile*=.86+.55*pow(clamp(ca,0.,1.),4.)*(1.-smoothstep(.02,.2,gPx));
    vec3 green=mix(${lin('#2c3b1c')},${lin('#55653a')},n1.r)*(.8+.4*n2.g);float weed=smoothstep(.62,.68,texture2D(uN,P/6.7+.2).a);green=mix(green,mix(${lin('#4f7a34')},${lin('#7fa046')},n2.r),weed*.8*step(.35,vAux.z));
    diffuseColor.rgb=mix(tile,green,pond);gRough=mix(.05,mix(.1,.7,weed),pond);`,
    rough: ROUGH, normal: `normal=bump(normal,1.1*(1.-smoothstep(.03,.3,gPx)));if(uWet>.3){vec2 r=ripples(vWorld.xz)*(1.-smoothstep(.01,.06,gPx))*.3*uWet;normal=normalize(normal+(viewMatrix*vec4(r.x,0.,r.y,0.)).xyz);}`, emissive: 'totalEmissiveRadiance+=skyMirror(normal,.7);' });
}
export const mats = { ground, pavement, concrete, river, pool };
