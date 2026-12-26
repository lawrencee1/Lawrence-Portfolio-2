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
uniform vec4 rSpill; uniform vec4 uSpillF; uniform sampler2D uLive; uniform vec4 uBeam[3]; uniform vec4 uSheet[3]; uniform vec2 uView4;
vec3 dec(vec3 c,float s){ return pow(c,vec3(2.4))*s; }
const vec3 WARM=vec3(1.,.47,.13);

vec3 skyAt(vec2 p,out float ca){
  vec2 u=inR(p,rSky); vec3 s=dec(texture(uSky,u).rgb,4.); s=s*.70/(1.+.30*s);
  // the baked storm drifts: two overlapping phases of the same flow
  float k=smoothstep(640.,-250.,p.y); vec2 f=vec2(-13.-19.*k,-1.8*k)+9.*vec2(vn(p*.006+uT*.02)-.5,vn(p*.006+40.-uT*.02)-.5);
  float T=20.,a=fract(uT/T),b=fract(uT/T+.5); vec2 z=rSky.zw-rSky.xy;
  vec2 ua=u-f*T*(a-.5)/z, ub=u-f*T*(b-.5)/z; float w=abs(2.*a-1.);
  vec3 c=mix(dec(texture(uCloud,ua).rgb,3.),dec(texture(uCloud,ub).rgb,3.),w); ca=mix(texture(uAux,ua).r,texture(uAux,ub).r,w);
  float r=length((p-uBoltP.xy)*vec2(1.,1.25)); float g=uBolt*(exp(-r/150.)*2.2+exp(-r/520.)*.55);
  // the open sky to the right: billows that roll and catch the glow of the city from below
  float rt=smoothstep(560.,980.,p.x); vec2 bq=p*vec2(.0042,.0088)+vec2(-uT*.045,uT*.006); float b0=fbm(bq+2.*vec2(fbm(bq*.9+uT*.012),fbm(bq*.9+7.-uT*.010))), b1=smoothstep(.22,.80,b0), b2=fbm(bq*3.1+b0*2.+vec2(-uT*.05,0.));
  c*=mix(1.,.38+1.05*b1+.32*(b2-.5),rt); c+=vec3(.010,.013,.034)*ca*rt*(1.-b1); c+=vec3(.150,.066,.088)*ca*rt*b1*(.5+b2)*smoothstep(120.,600.,p.y)*.62; c+=vec3(.045,.050,.085)*ca*rt*pow(b1,3.)*(1.-smoothstep(100.,420.,p.y));
  vec3 gl=vec3(0); for(int i=0;i<3;i++){ float q=length((p-uSheet[i].xy)*vec2(1.,1.5))/uSheet[i].w; gl+=vec3(.70,.74,1.)*uSheet[i].z*exp(-q*q)*(.04+ca*(.25+1.3*texture(uAux,ua).g)); }
  for(int i=0;i<3;i++){ vec2 e=p-uBeam[i].xy; float sn=sin(uBeam[i].z),cs=cos(uBeam[i].z); float al=e.x*sn-e.y*cs, ac=e.x*cs+e.y*sn; if(al>0.){ float w=2.4+al*.021; gl+=vec3(.55,.66,1.)*uBeam[i].w*exp(-ac*ac/(w*w))*exp(-al/620.)*(.16+.95*ca)*(.75+.5*vn(vec2(ac*.05,al*.012-uT*1.4))); } }
  return gl+s*(1.-ca)+c*.76+vec3(.72,.80,1.)*g*(.05+ca*(.35+.9*texture(uAux,ua).g));
}
vec3 fogTint(vec2 p){ vec3 g=dec(texture(uGlow,inR(clamp(p,rCity.xy+4.,rCity.zw-4.),rCity)).rgb,5.); return vec3(.090,.088,.158)*(1.+.35*smoothstep(1000.,600.,p.y))+g*vec3(1.0,.62,.62)*1.05+vec3(.5,.56,.72)*uBolt*.22; }

vec3 background(vec2 p,out float D){
  float ca; vec3 c=skyAt(p,ca); D=20000.;
  float hz=exp(-pow((p.y-640.)/70.,2.));                         // rain haze lying on the horizon
  c=mix(c,vec3(.150,.130,.215)+vec3(.5,.56,.72)*uBolt*.25,hz*.75*step(p.y,690.));
  vec2 u=inR(p,rCity);
  if(u.y>0.){
    vec4 x=texture(uCityX,u); float A=x.b; D=300.*exp(x.g*4.3);
    float far=smoothstep(700.,3000.,D); vec3 b=texture(uCity,u).rgb;
    b=b*1.45/(1.+.10*b);
    float l=dot(b,vec3(.333)), tw=vn(floor(p*1.4)+floor(uT*7.+h21(floor(p*1.4))*9.));
    b*=1.+smoothstep(.25,1.2,l)*far*(tw-.5)*.9;                   // far lights shiver through the rain
    b+=pow(x.r,2.4)*5.*vec3(.78,.86,1.)*uBolt*1.6;
    // banks of fog and curtains of rain moving between the towers
    float n=fbm(vec2(p.x*.0032-uT*.011-uGust*.02,p.y*.0115+uT*.004)+D*.00021), n2=fbm(vec2(p.x*.011-uT*.03,p.y*.026)+D*.0009);
    float cur=vn(vec2(p.x*.013+p.y*.0026-uT*.10,uT*.21))*vn(vec2(p.x*.05+p.y*.010-uT*.7,p.y*.0035-uT*2.1));
    float od=D/(4750./uFog)*(.42+1.15*n*n*2.2+.28*n2)+cur*uRain*smoothstep(300.,1600.,D)*.55;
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
  c+=texture(uLive,uv).rgb;
  float cD; vec2 q=colSrc(p,cD); vec2 cu=inR(q,rCol); float A=0.; vec3 fg=vec3(0);
  bool in_=all(greaterThan(cu,vec2(0)))&&all(lessThan(cu,vec2(1)));
  vec3 P=wpos(p,cD);
  if(in_){ A=smoothstep(.03,.97,texture(uDA,cu).r); }

  // spray standing on every edge the rain hits
  float halo=0.; for(int i=1;i<=6;i++){ float k=float(i); vec2 s=q+vec2((h21(p+k)-.5)*5.,k*2.1*(.7+.6*h21(p*1.3+k+floor(uT*24.)))); halo+=texture(uDA,inR(s,rCol)).b*(1.-k/7.5); }
  vec3 L=uLan-P; float ld2=dot(L,L);
  vec3 airLight=vec3(.11,.115,.20)+WARM*uFlick*1.7/(1.+ld2*.8)+vec3(.8,.86,1.)*uBolt*.7;
  if(in_) c=mix(c,airLight*1.25,clamp(halo*.115*uRain*(1.-A),0.,.55));

  vec2 S=vec2(0);
  // --- the lantern, swinging on its hook
  vec2 hk=uHook+S/uHookD, d=p-hk; float cs=cos(uSwing),sn=sin(uSwing); vec2 l=vec2(cs*d.x+sn*d.y,-sn*d.x+cs*d.y)+uHook; vec2 lu=inR(l,rLan);
  vec2 lq=p;
  // it lands as mist behind the hand
  if(uSpillF.z>0.&&abs(lq.x-262.)<250.&&abs(lq.y-1092.)<160.){ vec2 mp=(lq-vec2(262.,1092.)+vec2(vn(vec2(uT*.7,1.))*16.-8.,0.))/vec2(78.,46.); float mi=exp(-dot(mp,mp)*1.3)*(.45+.9*fbm(lq*.035+vec2(uT*.25,uT*1.1))); c=mix(c,airLight*1.5,clamp(mi*.40,0.,.5)); }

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

export const CITYT = HEAD + `
uniform sampler2D uC,uN0,uN1,uN2,uN3,uLed,uLid,uWid,uDep; uniform vec4 uNw; uniform vec3 uNt[4]; uniform float uT;
const float TT=20., TAU=6.2831853;
vec3 dec(vec3 c,float s){ return pow(c,vec3(2.4))*s; }
float h1(float n){ return fract(sin(n*127.1+11.7)*43758.5453); }
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec3 pal(float t){ return .55+.45*cos(TAU*(t+vec3(.02,.36,.68))); }
vec3 screen(vec2 u,float id){                                   // abstract moving pictures on a pixel grid
  float k=mod(id,6.), ph=uT/TT; vec2 n=vec2(56.,40.); vec2 c=floor(u*n), v=(c+.5)/n; vec2 e=abs(fract(u*n)-.5); float grid=1.-.35*smoothstep(.34,.5,max(e.x,e.y)); vec3 o;
  float n1=sin(TAU*(v.x*1.3+ph*2.)+1.7*sin(TAU*(v.y*.9-ph*3.)+id)), n2=sin(TAU*(v.y*1.7-ph*4.)+1.3*sin(TAU*(v.x*1.1+ph*1.)+id*2.));
  float pk=mod(id*3.+floor(id/4.),5.); vec3 a=pk<1.?vec3(.22,.85,1.):pk<2.?vec3(1.,.40,.62):pk<3.?vec3(1.,.66,.26):pk<4.?vec3(.55,.95,.80):vec3(.66,.52,1.), b=pk<1.?vec3(.05,.12,.42):pk<2.?vec3(.22,.05,.34):pk<3.?vec3(.34,.06,.05):pk<4.?vec3(.03,.18,.26):vec3(.10,.06,.40);
  if(k<2.){ o=mix(a,b,smoothstep(-.6,.9,n1*n2+.5*n2))*(.35+.65*smoothstep(-1.,1.,n1)); }                                         // slow silk
  else if(k<4.){ float f=0.; for(int i=0;i<7;i++){ float q=float(i); vec2 c0=vec2(h1(q+id)+.10*sin(TAU*(ph*2.+q*.3)),fract(h1(q*3.+id)+ph*(1.+mod(q,3.)))); vec2 d=(v-c0)*vec2(1.3,1.); f+=exp(-dot(d,d)*70.); } o=b*.10+a*f*1.3; }   // drifting lanterns of light
  else { float y=fract(v.y-ph*3.+.06*n1); o=mix(b*.12,a,smoothstep(.0,.55,y)*smoothstep(1.,.75,y))+b*.5*step(.985,h1(c.x*7.+c.y*131.+floor(ph*40.)))
    ; }                                                                                                                          // rising light
  return o*grid*(.92+.08*sin(TAU*ph*3.+id)); }
void main(){
  vec3 b=dec(texture(uC,uv).rgb,8.); vec4 w=texture(uWid,uv);
  // windows: some go on and off once or twice in the loop, a few glow with a changing screen
  if(w.g>.25){ float id=floor(w.r/w.g*997.+.5); float r=h1(id), s=h1(id+31.), ph=fract(uT/TT+s); float m=1.;
    if(r<.24) m=.05+.95*(smoothstep(0.,.006,ph)-smoothstep(.34+.4*h1(id+5.),.346+.4*h1(id+5.),ph));
    else if(r<.33){ float q=floor(uT*3.+s*60.); m=.55+.6*h1(q+id); b=mix(b,dot(b,vec3(.4))*vec3(.55,.8,1.35),.7); }
    b*=mix(1.,m,clamp(w.g*1.2,0.,1.)); }
  float far=smoothstep(800.,2600.,texelFetch(uDep,ivec2(uv*vec2(textureSize(uDep,0))),0).r); b+=mix(1.,.42,far)*(dec(texture(uN0,uv).rgb,8.)*uNt[0]+dec(texture(uN1,uv).rgb,8.)*uNt[1]+dec(texture(uN2,uv).rgb,8.)*uNt[2]+dec(texture(uN3,uv).rgb,8.)*uNt[3]);
  vec4 l=texture(uLid,uv); vec3 L=dec(texture(uLed,uv).rgb,8.);
  if(l.a>.5) b+=screen(l.rg/l.a,floor(l.b/l.a*32.+.5))*1.05; else b+=L*vec3(.34,.30,.52)*(.85+.15*sin(TAU*uT/TT*5.));
  o=vec4(b,1); }`;
export const SPR_V = `#version 300 es
precision highp float; layout(location=0) in vec2 a; layout(location=1) in vec4 p; layout(location=2) in vec4 c; layout(location=3) in vec2 e;
uniform vec4 uR; uniform float uFlip; out vec2 q; out vec2 s; flat out vec4 col; flat out vec2 k;
void main(){ vec2 z=p.xy+a*p.zw*2.4; s=z; q=a*2.4; col=c; k=e; vec2 u=(z-uR.xy)/(uR.zw-uR.xy); gl_Position=vec4(u.x*2.-1.,(uFlip>0.?1.-u.y:u.y)*2.-1.,0,1); }`;
export const SPR_F = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 q; in vec2 s; flat in vec4 col; flat in vec2 k; uniform sampler2D uDep; uniform vec4 uRc; out vec4 o;
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
void main(){ vec2 u=(s-uRc.xy)/(uRc.zw-uRc.xy); float d=u.y<0.?1e6:texelFetch(uDep,ivec2(clamp(u,0.,.9999)*vec2(textureSize(uDep,0))),0).r; if(col.a>d+k.x) discard;
  float g=exp(-dot(q,q)); if(k.y>0.) g*=smoothstep(.25,.8,vn(q*1.5+k.y*17.)*.65+vn(q*3.4+k.y*31.)*.35); o=vec4(col.rgb*g,1); }`;
