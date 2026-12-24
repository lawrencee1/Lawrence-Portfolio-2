// All GLSL for the scene. Coordinates called "px" are reference-picture pixels:
// the original artwork is 630 x 1280, the horizon is at y = 640, and the camera's focal length is 1758 px.
export const QUAD = `#version 300 es
layout(location=0) in vec2 a; out vec2 uv; void main(){ uv=a*.5+.5; gl_Position=vec4(a,0,1); }`;

const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 uv; out vec4 o;`;

const COMMON = `
const float F=1758.;
uniform vec4 uView;      // x0,y0,w,h of the window on the picture, px
uniform vec2 uCam;       // camera offset, metres (right, up)
uniform float uT, uRain, uBolt;
uniform vec3 uLan;       // lantern bulb, world metres
uniform vec4 rCol;       // colossus plate rectangle, px
uniform sampler2D uDA;   // r alpha, g depth, b splash zones
float h11(float n){ uint x=floatBitsToUint(n+1.37); x=((x>>16)^x)*0x45d9f3bu; x=((x>>16)^x)*0x45d9f3bu; x=(x>>16)^x; return float(x>>8)/16777216.; }
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.7; a*=.5; } return s; }
vec2 inR(vec2 p,vec4 r){ return (p-r.xy)/(r.zw-r.xy); }
float dDec(float g){ return 13.+g*17.; }
vec2 parS(){ return F*vec2(-uCam.x,uCam.y); }
// where on the colossus plate does this screen point come from, once the camera has moved
vec2 colSrc(vec2 p,out float D){ vec2 S=parS(); D=20.; vec2 q=p; for(int i=0;i<4;i++){ q=p-S/D; D=dDec(texture(uDA,inR(q,rCol)).g); } return q; }
vec3 wpos(vec2 p,float D){ return vec3((p.x-315.)/F*D,D,(640.-p.y)/F*D)+vec3(uCam.x,0,uCam.y); }
`;

// ---- live water in the palm: the 2D wave equation on a 256 grid -------------
export const WAVE = HEAD + `
uniform sampler2D uW,uShape; uniform vec4 uDrops[24]; uniform int uN; uniform float uDamp;
void main(){
  vec2 e=1./vec2(textureSize(uW,0)); vec4 c=texture(uW,uv); float m=texture(uShape,uv).r;
  // walls reflect: a dry neighbour returns our own height
  float s=0.; vec2 d[4]=vec2[4](vec2(e.x,0),vec2(-e.x,0),vec2(0,e.y),vec2(0,-e.y));
  for(int i=0;i<4;i++){ vec2 q=uv+d[i]; float w=step(.35,texture(uShape,q).r); s+=mix(c.r,texture(uW,q).r,w); }
  float v=(c.r-c.g)*uDamp, h=c.r+v+.235*(s-4.*c.r);
  for(int i=0;i<uN;i++){ float r=length((uv-uDrops[i].xy)*vec2(1.094,1.)); h-=uDrops[i].z*exp(-r*r/(uDrops[i].w*uDrops[i].w)); }
  o=vec4(h*.9992*step(.2,m),c.r,0,1);
}`;

// ---- rivulets: beads run down the bronze and leave a wet trail ---------------
export const FADE = HEAD + `uniform sampler2D uS; uniform float uK; void main(){ vec2 e=1./vec2(textureSize(uS,0)); vec4 c=texture(uS,uv);
  float b=(texture(uS,uv+vec2(e.x,0)).r+texture(uS,uv-vec2(e.x,0)).r+texture(uS,uv+vec2(0,e.y)).r+texture(uS,uv-vec2(0,e.y)).r)*.25;
  o=vec4(mix(c.r,b,.05)*uK,c.g*(uK*.4+.598),0,1); }`;
export const BEAD_V = `#version 300 es
layout(location=0) in vec4 b; uniform vec4 rCol; uniform float uPx; out float k;
void main(){ vec2 u=(b.xy-rCol.xy)/(rCol.zw-rCol.xy); gl_Position=vec4(u*2.-1.,0,1); gl_PointSize=max(1.5,b.z*uPx*2.1); k=b.w; }`;
export const BEAD_F = `#version 300 es
precision highp float; in float k; out vec4 o; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.)discard; float h=pow(1.-r,1.5); o=vec4(h*k,h*k,0,1); }`;

// ---- the picture --------------------------------------------------------------
export const SCENE = HEAD + COMMON + `
uniform vec4 rSky,rCity,rRefl,rPool,rLan; uniform vec2 uHook; uniform float uHookD,uSwing,uFlick,uEye,uFog,uGust; uniform vec3 uBoltP;
uniform sampler2D uSky,uCloud,uAux,uCity,uCityX,uGlow,uCS,uCC,uCL,uCE,uNrm,uLanE,uLanA,uRefl,uReflA,uPoolT,uShape,uW,uTrail,uSpill,uSpillX;
uniform vec4 rSpill; uniform vec4 uSpillF;
vec3 dec(vec3 c,float s){ return pow(c,vec3(2.4))*s; }
const vec3 WARM=vec3(1.,.47,.13);

vec3 skyAt(vec2 p,out float ca){
  vec2 u=inR(p,rSky); vec3 s=dec(texture(uSky,u).rgb,4.); s=s*.70/(1.+.30*s);
  // the baked storm drifts: two overlapping phases of the same flow
  float k=smoothstep(640.,-250.,p.y); vec2 f=vec2(-9.-13.*k,-1.2*k)+9.*vec2(vn(p*.006+uT*.02)-.5,vn(p*.006+40.-uT*.02)-.5);
  float T=15.,a=fract(uT/T),b=fract(uT/T+.5); vec2 z=rSky.zw-rSky.xy;
  vec2 ua=u-f*T*(a-.5)/z, ub=u-f*T*(b-.5)/z; float w=abs(2.*a-1.);
  vec3 c=mix(dec(texture(uCloud,ua).rgb,3.),dec(texture(uCloud,ub).rgb,3.),w); ca=mix(texture(uAux,ua).r,texture(uAux,ub).r,w);
  float r=length((p-uBoltP.xy)*vec2(1.,1.25)); float g=uBolt*(exp(-r/150.)*2.2+exp(-r/520.)*.55);
  return s*(1.-ca)+c*.76+vec3(.72,.80,1.)*g*(.05+ca*(.35+.9*texture(uAux,ua).g));
}
vec3 fogTint(vec2 p){ vec3 g=dec(texture(uGlow,inR(clamp(p,rCity.xy+4.,rCity.zw-4.),rCity)).rgb,5.); return vec3(.090,.088,.158)*(1.+.35*smoothstep(1000.,600.,p.y))+g*vec3(1.0,.62,.62)*1.05+vec3(.5,.56,.72)*uBolt*.22; }

vec3 background(vec2 p,out float D){
  float ca; vec3 c=skyAt(p,ca); D=20000.;
  float hz=exp(-pow((p.y-640.)/70.,2.));                         // rain haze lying on the horizon
  c=mix(c,vec3(.150,.130,.215)+vec3(.5,.56,.72)*uBolt*.25,hz*.75*step(p.y,690.));
  vec2 u=inR(p,rCity);
  if(u.y>0.){
    vec4 x=texture(uCityX,u); float A=x.b; D=300.*exp(x.g*4.3);
    float far=smoothstep(700.,3000.,D); vec3 b=dec(texture(uCity,u).rgb,8.);
    b=b*1.45/(1.+.10*b);
    float l=dot(b,vec3(.333)), tw=vn(floor(p*1.4)+floor(uT*7.+h21(floor(p*1.4))*9.));
    b*=1.+smoothstep(.25,1.2,l)*far*(tw-.5)*.9;                   // far lights shiver through the rain
    b+=pow(x.r,2.4)*5.*vec3(.78,.86,1.)*uBolt*1.6;
    // banks of fog and curtains of rain moving between the towers
    float n=fbm(vec2(p.x*.0032-uT*.011-uGust*.02,p.y*.0115+uT*.004)+D*.00021), n2=fbm(vec2(p.x*.011-uT*.03,p.y*.026)+D*.0009);
    float cur=vn(vec2(p.x*.013+p.y*.0026-uT*.10,uT*.21))*vn(vec2(p.x*.05+p.y*.010-uT*.7,p.y*.0035-uT*2.1));
    float od=D/(4300./uFog)*(.42+1.15*n*n*2.2+.28*n2)+cur*uRain*smoothstep(300.,1600.,D)*.55;
    od*=mix(.55,1.30,smoothstep(960.,720.,p.y));
    vec3 ft=fogTint(p); float T=exp(-od); b=b*T+ft*(1.-T)*(.80+.45*n);
    c=mix(c,b,A);
  }
  return c;
}
// colossus light, plate by plate
float lanRatio(vec3 P,vec3 N,vec3 L0){ vec3 a=L0-P,b=uLan-P; float da=dot(a,a),db=dot(b,b); return clamp(da/db*(max(dot(N,b)/sqrt(db),0.)+.16)/(max(dot(N,a)/sqrt(da),0.)+.16),.35,2.6); }
uniform vec3 uLan0;
float ggx(float nh,float r){ float a=r*r,a2=a*a,d=nh*nh*(a2-1.)+1.; return a2/(3.1416*d*d); }

void main(){
  vec2 p=uView.xy+vec2(uv.x,1.-uv.y)*uView.zw; float D; vec3 c=background(p,D);
  float cD; vec2 q=colSrc(p,cD); vec2 cu=inR(q,rCol); float A=0.; vec3 fg=vec3(0);
  bool in_=all(greaterThan(cu,vec2(0)))&&all(lessThan(cu,vec2(1)));
  vec3 P=wpos(p,cD);
  if(in_){ A=smoothstep(.03,.97,texture(uDA,cu).r); }

  // spray standing on every edge the rain hits
  float halo=0.; for(int i=1;i<=6;i++){ float k=float(i); vec2 s=q+vec2((h21(p+k)-.5)*5.,k*2.1*(.7+.6*h21(p*1.3+k+floor(uT*24.)))); halo+=texture(uDA,inR(s,rCol)).b*(1.-k/7.5); }
  vec3 L=uLan-P; float ld2=dot(L,L);
  vec3 airLight=vec3(.11,.115,.20)+WARM*uFlick*1.7/(1.+ld2*.8)+vec3(.8,.86,1.)*uBolt*.7;
  if(in_) c=mix(c,airLight*1.25,clamp(halo*.115*uRain*(1.-A),0.,.55));

  if(A>.002){
    vec3 N=normalize(texture(uNrm,cu).xyz*2.-1.);
    // rivulets
    vec2 te=1./vec2(textureSize(uTrail,0)); float h=texture(uTrail,cu).r;
    vec2 g=vec2(texture(uTrail,cu+vec2(te.x,0)).r-texture(uTrail,cu-vec2(te.x,0)).r,texture(uTrail,cu+vec2(0,te.y)).r-texture(uTrail,cu-vec2(0,te.y)).r);
    float wet=texture(uTrail,cu).g;
    // drops bursting on the film: tiny rings, only where a surface looks up
    vec2 cell=q/7.; vec2 ci=floor(cell); vec2 rg=vec2(0); float up=smoothstep(.05,.75,N.z);
    for(int i=0;i<2;i++){ vec2 id=ci+float(i)*17.; float s=h21(id),tt=fract(uT*(1.1+s)+s*7.); vec2 cc=(vec2(h21(id+3.+floor(uT*(1.1+s)+s*7.)),h21(id+9.))*.6+.2)*7.; vec2 dd=(fract(cell)*7.-cc)*vec2(1.,1.8); float rr=length(dd); float w=exp(-pow((rr-tt*6.)/1.0,2.))*(1.-tt); rg+=dd/max(rr,.4)*w; }
    vec2 bump=-g*1.35+rg*.55*up*uRain;
    vec2 ru=cu+bump*vec2(1.,1.)*1.6/(rCol.zw-rCol.xy);            // the film bends what is under it
    vec3 aS=dec(texture(uCS,ru).rgb,3.),aC=dec(texture(uCC,ru).rgb,3.),aL=dec(texture(uCL,ru).rgb,8.); vec3 e=texture(uCE,ru).rgb; 
    float lr=lanRatio(P,N,uLan0);
    fg=aS*1.75+aC*.95+aL*uFlick*lr*.62+pow(e.r,2.4)*8.*vec3(.60,.20,1.)*uEye+pow(e.g,2.4)*6.*vec3(.80,.87,1.)*uBolt*1.9;
    fg*=1.-.30*clamp(wet,0.,1.)*(1.-smoothstep(.0,.8,e.r));
    vec3 V=normalize(vec3(uCam.x,0,uCam.y)-P), Nw=normalize(N+vec3(bump.x,0,-bump.y)*1.5);
    float film=clamp(h*1.6+length(rg)*up*.8*uRain,0.,1.);
    vec3 Ln=normalize(L), H=normalize(Ln+V); float fr=.03+.97*pow(1.-max(dot(Nw,V),0.),5.);
    vec3 sp=WARM*uFlick*ggx(max(dot(Nw,H),0.),.30)*max(dot(Nw,Ln),0.)*46./(1.+ld2)*(.04+fr*.6);
    vec3 Lm=normalize(vec3(.80,.34,.50)); H=normalize(Lm+V); sp+=vec3(.62,.72,1.)*ggx(max(dot(Nw,H),0.),.28)*max(dot(Nw,Lm),0.)*(.05+fr*.7)*1.5;
    vec3 R=reflect(-V,Nw); sp+=mix(vec3(.10,.07,.09),vec3(.12,.14,.25),smoothstep(-.3,.6,R.z))*fr*1.6;
    fg+=sp*film;
    // the air between us and it
    float near=1.-exp(-(cD-9.)*.0042*uFog*(1.+.7*fbm(p*.006+vec2(-uT*.12,uT*.03)))); near+=smoothstep(960.,1300.,p.y)*.03+smoothstep(80.,-420.,p.x)*.16;
    fg=mix(fg,airLight*.75+fogTint(max(p,vec2(-1e4,700.)))*.16,clamp(near,0.,.6));
  }

  // --- the pool: refraction, mirrored scene, caustics
  vec2 S=parS(); float zw=ZW-uCam.y; float yw=zw*F/(640.-p.y);      // where this ray meets the water plane
  vec2 pq=p-S/max(yw,8.); vec2 pu=inR(pq,rPool);
  if(p.y>1040.&&all(greaterThan(pu,vec2(0)))&&all(lessThan(pu,vec2(1)))){
    vec4 pt=texture(uPoolT,pu); float m=smoothstep(.35,.75,pt.r);
    if(m>.003){
      vec2 wl=vec2((p.x-315.)/F*yw+uCam.x,yw)-HANDXY; float ca=cos(HANDA),sa=sin(HANDA); wl=vec2(ca*wl.x-sa*wl.y,sa*wl.x+ca*wl.y);
      vec2 su=(wl-SIM.xy)/SIM.zw; vec2 e=1./vec2(textureSize(uW,0));
      float hx=texture(uW,su+vec2(e.x,0)).r-texture(uW,su-vec2(e.x,0)).r, hy=texture(uW,su+vec2(0,e.y)).r-texture(uW,su-vec2(0,e.y)).r, h0=texture(uW,su).r;
      vec2 chop=(vec2(vn(su*34.+uT*1.7),vn(su*34.+50.-uT*1.5))-.5)*.010+(vec2(vn(su*90.-uT*3.),vn(su*90.+20.+uT*3.3))-.5)*.006;
      vec3 n=normalize(vec3(-hx*13.+chop.x,-hy*13.+chop.y,1.)); n.xy=vec2(ca*n.x+sa*n.y,-sa*n.x+ca*n.y);
      vec3 Pw=wpos(p,yw), V=normalize(vec3(uCam.x,0,uCam.y)-Pw); float fr=.021+.979*pow(1.-clamp(dot(n,V),0.,1.),5.);
      float th=pt.g*.6;                                                  // metres of water below
      vec2 off=vec2(n.x,-n.y*.35)*th*46.; vec2 bu=inR(q+off,rCol);
      vec3 bed=dec(texture(uCS,bu).rgb,3.)*1.2+dec(texture(uCC,bu).rgb,3.)+dec(texture(uCL,bu).rgb,8.)*uFlick*1.3+pow(texture(uCE,bu).g,2.4)*6.*vec3(.8,.87,1.)*uBolt;
      float lap=texture(uW,su+vec2(e.x*2.,0)).r+texture(uW,su-vec2(e.x*2.,0)).r+texture(uW,su+vec2(0,e.y*2.)).r+texture(uW,su-vec2(0,e.y*2.)).r-4.*h0;
      bed*=clamp(1.+lap*22.,.45,3.2)*exp(-th*vec3(2.6,1.35,1.15)); bed+=vec3(.004,.010,.012)*(1.-exp(-th*3.));
      vec2 rp=vec2(p.x,1280.-p.y)+vec2(n.x*F*.50,-n.y*F*.62); vec2 rq=rp-vec2(S.x,-S.y)/21.; vec2 ruv=inR(rq,rRefl); float sa_; vec3 re=skyAt(rp,sa_)*1.15;
      float ra=texture(uReflA,ruv).r; vec3 rc=dec(texture(uRefl,ruv).rgb,10.); re=mix(re,rc*mix(1.,uFlick,.6),smoothstep(.05,.95,ra));
      vec3 Lp=normalize(uLan-Pw),H=normalize(Lp+V); re+=WARM*uFlick*ggx(max(dot(n,H),0.),.16)*.35;
      vec3 w=mix(bed,re,clamp(fr*1.25+.05,0.,1.)); fg=mix(fg,w,m); A=max(A,m);
    }
  }
  c=mix(c,fg,A);

  // --- the lantern, swinging on its hook
  vec2 hk=uHook+S/uHookD, d=p-hk; float cs=cos(uSwing),sn=sin(uSwing); vec2 l=vec2(cs*d.x+sn*d.y,-sn*d.x+cs*d.y)+uHook; vec2 lu=inR(l,rLan);
  float lanA=0.;
  if(all(greaterThan(lu,vec2(0)))&&all(lessThan(lu,vec2(1)))){
    vec4 la=texture(uLanA,lu); vec3 em=dec(texture(uLanE,lu).rgb,12.); float a=smoothstep(.04,.96,texture(uLanA,lu+vec2(0)).b);
    float fl=.93+.10*vn(vec2(l.y*.03,uT*3.)); 
    vec3 lc=em*uFlick*fl*1.35+pow(la.r,2.4)*1.1*vec3(.80,.82,1.)+pow(la.g,2.4)*3.*uBolt; c=c*(1.-a)+lc*a; lanA=a; }
  // --- the FLIP spill off the tongue: refracts what is behind it
  vec2 lq=p-S/21.; vec2 sx=inR(lq,rSpill);
  if(uSpillF.z>0.&&all(greaterThan(sx,vec2(0)))&&all(lessThan(sx,vec2(1)))){
    vec2 g=uSpillF.xy, cell=1./g; vec2 a=(sx+vec2(mod(uSpillF.z-1.,g.x),floor((uSpillF.z-1.)/g.x)))*cell;
    vec4 X=texture(uSpillX,a); vec3 E=texture(uSpill,a).rgb; float m=smoothstep(.08,.75,X.b)*(1.-A*step(cD,19.3))*smoothstep(1.,.93,sx.y);
    if(m>.003){ vec2 n=(X.rg-.5)*2.; float d2; vec2 bp=p+n*vec2(22.,-22.); vec3 bk=background(bp,d2); float cD2; vec2 q2=colSrc(bp,cD2); vec2 c2=inR(q2,rCol); float A2=smoothstep(.03,.97,texture(uDA,c2).r);
      bk=mix(bk,dec(texture(uCS,c2).rgb,3.)*1.4+dec(texture(uCC,c2).rgb,3.)+dec(texture(uCL,c2).rgb,8.)*uFlick*1.2,A2);
      float on=A*(1.-step(cD,19.3)); bk=mix(bk,c*1.12,on);      // a thin film where it still runs over the bronze
      vec3 w=bk*vec3(.80,.86,.88)+pow(E.r,2.4)*8.*vec3(1.,.55,.20)*uFlick+pow(E.g,2.4)*vec3(.72,.78,1.)*(3.9+4.*uBolt)*(1.-.7*on); c=mix(c,w,m*.94*(1.-.5*lanA)); }
  }
  // it lands as mist behind the hand
  if(uSpillF.z>0.&&abs(lq.x-262.)<250.&&abs(lq.y-1092.)<160.){ vec2 mp=(lq-vec2(262.,1092.)+vec2(vn(vec2(uT*.7,1.))*16.-8.,0.))/vec2(78.,46.); float mi=exp(-dot(mp,mp)*1.3)*(.45+.9*fbm(lq*.035+vec2(uT*.25,uT*1.1))); c=mix(c,airLight*1.5,clamp(mi*.55,0.,.6)*(1.-A*step(cD,19.3)*.85)); }

  // light caught in the rain around it
  float r=length((p-hk-vec2(sn*-80.,80.))/vec2(1.,1.15)); c+=WARM*uFlick*(.085*exp(-r/58.)+.040*exp(-r/190.))*(.75+.6*vn(vec2(p.x*.22+p.y*.05,p.y*.02-uT*7.))*uRain)*(.65+.35*uFog);
  // violet light spilling from the eye
  vec2 ey=EYE+S/20.5; float er=length((p-ey)*vec2(1.,1.1)); c+=vec3(.42,.13,.95)*uEye*(.085*exp(-er/26.)+.026*exp(-er/110.));
  o=vec4(max(c,0.),1);
}`;

// ---- rain: streaks in true 3D, hidden by the colossus, lit by what is behind them --------
export const RAIN_V = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec2 a; out vec2 k; out vec3 col; out float vD; out vec2 vp; ` + COMMON + `
uniform float uN,uWind,uFlick; uniform sampler2D uBlur;
void main(){
  float i=float(gl_InstanceID), s=h11(i+.5), s2=h11(i*1.7+9.2), s3=h11(i*2.3+4.4), s4=h11(i*3.1+7.7);
  float D=mix(2.2,46.,pow(s,.62)); float hw=D*uView.z/F*.62+.6, hh=D*uView.w/F*.60+.8;
  float cx=((uView.x+uView.z*.5)-315.)/F*D, cz=(640.-(uView.y+uView.w*.5))/F*D;
  float v=8.2+2.6*s4, span=2.*hh, t=uT*v/span+s2; float cyc=floor(t), f=fract(t);
  float wind=uWind*(.75+.5*s3); float X=(h11(i*5.3+cyc*1.31)*2.-1.)*hw+cx, Z=cz+hh-f*span; X+=wind*(f-.5)*span/v;
  vec3 P=vec3(X,D,Z)-vec3(uCam.x,0,uCam.y); float len=v*mix(.020,.011,smoothstep(2.,20.,D)); vec3 T=normalize(vec3(wind/v,0,-1.));
  vec2 A=vec2(315.+P.x/D*F,640.-P.z/D*F), dr=vec2(T.x,-T.z)*len/D*F, nr=normalize(vec2(-dr.y,dr.x));
  float w=max(.52*uView.w/1280.,.0016/D*F)*(1.+.5*s4); vec2 pp=A+dr*(a.y*.5)+nr*a.x*w;
  k=a; vp=pp; vD=D; vec2 sc=(pp-uView.xy)/uView.zw; gl_Position=vec4(sc.x*2.-1.,1.-sc.y*2.,0,1);
  vec3 L=uLan-vec3(X,D,Z); float d2=dot(L,L); vec2 su=vec2(sc.x,1.-sc.y);
  vec3 env=textureLod(uBlur,clamp(su+vec2(0,.05),0.,1.),0.).rgb;
  float fade=smoothstep(2.2,4.,D)*mix(1.,.42,smoothstep(8.,46.,D));
  col=(env*.55+vec3(.060,.066,.11)+vec3(1.,.50,.16)*uFlick*2.0/(.25+d2)+vec3(.8,.87,1.)*uBolt*.55)*fade;
}`;
export const RAIN_F = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 k; in vec3 col; in float vD; in vec2 vp; out vec4 o; ` + COMMON + `
void main(){ float D; vec2 q=colSrc(vp,D); vec4 t=texture(uDA,inR(q,rCol)); vec2 u=inR(q,rCol); float hid=(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.)?step(D,vD)*smoothstep(.2,.8,t.r):0.;
  float e=(1.-k.x*k.x)*smoothstep(1.,.35,abs(k.y)); o=vec4(col*e*(1.-hid)*.62,0); }`;

// ---- impacts: each strike throws a little crown and six droplets --------------------------
export const SPLASH_V = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec2 a; layout(location=1) in vec4 s; out vec2 k; out vec3 col; out float kind; ` + COMMON + `
uniform float uFlick; uniform sampler2D uBlur;
void main(){
  int v=gl_VertexID/6; float id=float(gl_InstanceID); float per=.55+1.3*h11(id+.3), t=uT/per+h11(id*1.9); float cyc=floor(t), age=fract(t)*per;
  float r1=h11(id*3.3+cyc),r2=h11(id*7.1+cyc*1.7),big=.6+.9*r2*r2; float D=s.z; vec2 c=s.xy+vec2(r1-.5,(r2-.5)*.5)*8.; vec2 S=parS()/D; float m=F/D;
  vec2 pp; float al; kind=float(min(v,1));
  if(v==0){ float g=clamp(age/.10,0.,1.); vec2 z=vec2(.022+.050*g,.009+.013*g)*big*m; pp=c+a*z; al=step(age,.10)*(1.-g)*.42; }
  else { float j=float(v), an=h11(id*2.1+j*3.7+cyc)*6.283, sp=(.35+.55*h11(id+j*5.1+cyc))*big, up=(1.0+1.25*h11(id*1.3+j*2.9+cyc))*big; float x=cos(an)*sp*age, z=up*age-4.905*age*age; vec2 vel=vec2(cos(an)*sp,-(up-9.81*age)); 
    vec2 dn=normalize(vel+1e-4), nn=vec2(-dn.y,dn.x); float w=max(.0048*m,.42), l=w+length(vel)*.012*m; pp=c+vec2(x,-z)*m+dn*a.y*l+nn*a.x*w; al=step(age,.30)*step(-.02,z)*smoothstep(.30,.16,age); }
  pp+=S; k=a; vec2 sc=(pp-uView.xy)/uView.zw; gl_Position=al<=0.?vec4(2.,2.,2.,1.):vec4(sc.x*2.-1.,1.-sc.y*2.,0,1);
  vec3 P=wpos(c,D), L=uLan-P; vec3 env=textureLod(uBlur,vec2(sc.x,1.-sc.y),0.).rgb;
  col=(env*.8+vec3(.10,.11,.18)+vec3(1.,.50,.16)*uFlick*5.5/(.6+dot(L,L))+vec3(.8,.87,1.)*uBolt)*al;
}`;
export const SPLASH_F = `#version 300 es
precision highp float; in vec2 k; in vec3 col; in float kind; out vec4 o; void main(){ float r=dot(k,k); if(r>1.)discard;
  float e=kind>.5?(1.-r):smoothstep(1.,.6,r)*(.35+.65*smoothstep(.1,.7,r)); o=vec4(col*e*.9,0); }`;

// ---- drips: beads that let go of the bronze ------------------------------------------------
export const DRIP_V = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec2 a; layout(location=1) in vec4 s; layout(location=2) in vec2 e; out vec2 k; out vec3 col; out vec2 vp; out float vD; ` + COMMON + `
uniform float uFlick; uniform sampler2D uBlur;
void main(){ float D=s.z,m=F/D; vec2 c=s.xy+parS()/D; float w=max(e.x*m,.55), l=w+e.y*m; vec2 pp=c+a*vec2(w,l); vp=pp; vD=D; k=a; vec2 sc=(pp-uView.xy)/uView.zw; gl_Position=vec4(sc.x*2.-1.,1.-sc.y*2.,0,1);
  vec3 P=wpos(s.xy,D),L=uLan-P; vec3 env=textureLod(uBlur,vec2(sc.x,clamp(1.-sc.y+.06,0.,1.)),0.).rgb; col=(env*1.3+vec3(.10,.11,.18)+vec3(1.,.52,.17)*uFlick*7./(.5+dot(L,L))+vec3(.8,.87,1.)*uBolt)*s.w; }`;
export const DRIP_F = `#version 300 es
precision highp float; in vec2 k; in vec3 col; in vec2 vp; in float vD; out vec4 o; void main(){ float r=k.x*k.x+pow(abs(k.y),3.); if(r>1.)discard; float rim=smoothstep(.15,1.,r)*.5+exp(-dot(k-vec2(-.25,-.35),k-vec2(-.25,-.35))*7.)*1.4; o=vec4(col*rim*(1.-r*r),0); }`;

// ---- a fork of lightning -------------------------------------------------------------------
export const BOLT_V = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec4 b; out float s; out float w; out vec2 vp; ` + COMMON + `
void main(){ vec2 sc=(b.xy-uView.xy)/uView.zw; gl_Position=vec4(sc.x*2.-1.,1.-sc.y*2.,0,1); s=b.z; w=b.w; vp=b.xy; }`;
export const BOLT_F = `#version 300 es
precision highp float; precision highp sampler2D; in float s; in float w; in vec2 vp; out vec4 o; ` + COMMON + `
void main(){ float D; vec2 u=inR(colSrc(vp,D),rCol); float hid=(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.)?smoothstep(.1,.7,texture(uDA,u).r):0.; float e=1.-abs(s);
  float seen=smoothstep(-20.,150.,vp.y)*(1.-.75*smoothstep(430.,620.,vp.y));      // it leaves the cloud and sinks into the haze
  o=vec4(vec3(.66,.76,1.)*(pow(e,4.)*22.+e*e*.9)*w*w*uBolt*seen*(1.-hid),0); }`;

// ---- lens: bloom, tone, grain ----------------------------------------------------------------
export const DOWN = HEAD + `uniform sampler2D uS; uniform float uFirst; void main(){ vec2 e=1./vec2(textureSize(uS,0)); vec3 c=vec3(0); float w=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 s=texture(uS,uv+vec2(x,y)*e*1.5).rgb; float k=(x==0?2.:1.)*(y==0?2.:1.); if(uFirst>.5){ s=min(s,vec3(30.)); k/=1.+max(s.r,max(s.g,s.b)); } c+=s*k; w+=k; } o=vec4(c/w,1); }`;
export const UP = HEAD + `uniform sampler2D uS,uB; uniform float uK; void main(){ vec2 e=1./vec2(textureSize(uS,0)); vec3 c=vec3(0);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) c+=texture(uS,uv+vec2(x,y)*e).rgb*(x==0?2.:1.)*(y==0?2.:1.); o=vec4(mix(texture(uB,uv).rgb,c/16.,uK),1); }`;
export const FINAL = HEAD + `uniform sampler2D uS,uB; uniform float uT,uExp; uniform vec2 uRes;
float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec3 agx(vec3 v){ // a compact fit of AgX, the same film curve Blender used for the plates
  const mat3 M=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
  const mat3 I=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
  v=M*v; v=clamp(log2(max(v,1e-10)),-12.47393,4.026069); v=(v+12.47393)/16.5; vec3 x=v,x2=x*x,x4=x2*x2;
  v=15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;
  float l=dot(v,vec3(.2126,.7152,.0722)); v=pow(max(v,0.),vec3(1.16)); v=l+(v-l)*1.30; v=I*v; return clamp(v,0.,1.); }
void main(){ vec2 d=uv-.5; float r2=dot(d,d); vec2 ca=d*r2*.0032; vec3 c=vec3(texture(uS,uv+ca).r,texture(uS,uv).g,texture(uS,uv-ca).b);
  vec3 b=texture(uB,uv).rgb; c=mix(c,b,.115); c*=uExp*(1.-r2*.62); c=agx(c);
  c=mix(c,c*c*(3.-2.*c),.22); float g=h(uv*uRes+fract(uT*7.13)*311.)+h(uv*uRes+fract(uT*3.71)*173.)-1.; c+=g*.018*(1.-.5*dot(c,vec3(.333))); o=vec4(c,1); }`;
