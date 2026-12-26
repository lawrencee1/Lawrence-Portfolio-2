s=open('page/js/shaders.js').read()
def R(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:80]);s=s.replace(a,b)
# --- scene: only what lies behind the footage
R("uniform vec4 rSpill; uniform vec4 uSpillF;","uniform vec4 rSpill; uniform vec4 uSpillF; uniform sampler2D uLive; uniform vec4 uBeam[3]; uniform vec4 uSheet[3]; uniform vec2 uView4;")
R("dec(texture(uCity,u).rgb,8.);\n    b=b*1.45","texture(uCity,u).rgb;\n    b=b*1.45")
R("float T=15.,a=fract","float T=20.,a=fract")
R("vec2(-9.-13.*k,-1.2*k)","vec2(-13.-19.*k,-1.8*k)")
R("  return s*(1.-ca)+c*.76+","  vec3 gl=vec3(0); for(int i=0;i<3;i++){ float q=length((p-uSheet[i].xy)*vec2(1.,1.5))/uSheet[i].w; gl+=vec3(.70,.74,1.)*uSheet[i].z*exp(-q*q)*(.04+ca*(.25+1.3*texture(uAux,ua).g)); }\n  for(int i=0;i<3;i++){ vec2 e=p-uBeam[i].xy; float sn=sin(uBeam[i].z),cs=cos(uBeam[i].z); float al=e.x*sn-e.y*cs, ac=e.x*cs+e.y*sn; if(al>0.){ float w=3.+al*.030; gl+=vec3(.55,.66,1.)*uBeam[i].w*exp(-ac*ac/(w*w))*exp(-al/620.)*(.10+.55*ca)*(.75+.5*vn(vec2(ac*.05,al*.012-uT*1.4))); } }\n  return gl+s*(1.-ca)+c*.76+")
R("  float cD; vec2 q=colSrc(p,cD);","  c+=texture(uLive,uv).rgb;\n  float cD; vec2 q=colSrc(p,cD);")
i=s.index("  if(A>.002){\n    vec3 N=normalize");j=s.index("  // --- the lantern, swinging on its hook")
s=s[:i]+"  vec2 S=vec2(0);\n"+s[j:]
i=s.index("  float lanA=0.;");j=s.index("  // it lands as mist behind the hand");s=s[:i]+"  vec2 lq=p;\n"+s[j:]
R("clamp(mi*.55,0.,.6)*(1.-A*step(cD,19.3)*.85)","clamp(mi*.40,0.,.5)")
# --- the city, put together fresh every frame
s+='''
export const CITYT = HEAD + `
uniform sampler2D uC,uN0,uN1,uN2,uN3,uLed,uLid,uWid; uniform vec4 uNw; uniform vec3 uNt[4]; uniform float uT;
const float TT=20., TAU=6.2831853;
vec3 dec(vec3 c,float s){ return pow(c,vec3(2.4))*s; }
float h1(float n){ return fract(sin(n*127.1+11.7)*43758.5453); }
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec3 pal(float t){ return .55+.45*cos(TAU*(t+vec3(.02,.36,.68))); }
vec3 screen(vec2 u,float id){                                   // abstract moving pictures on a pixel grid
  float k=mod(id,6.), ph=uT/TT; vec2 n=vec2(56.,40.); vec2 c=floor(u*n), v=(c+.5)/n; vec2 e=abs(fract(u*n)-.5); float grid=1.-.35*smoothstep(.34,.5,max(e.x,e.y)); vec3 o;
  if(k<1.){ float w=.5+.5*sin(TAU*(v.y*1.5+.22*sin(TAU*(v.x+ph*3.))-ph*8.)); o=mix(vec3(.05,.12,.5),vec3(.25,1.,1.1),w*w); }
  else if(k<2.){ float r=length((v-.5)*vec2(1.4,1.)); float w=pow(.5+.5*cos(TAU*(r*3.2-ph*10.)),3.); o=mix(vec3(.30,.02,.18),vec3(1.2,.45,.30),w); }
  else if(k<3.){ float b=floor(v.x*12.); float hh=.25+.6*abs(sin(TAU*(ph*(5.+floor(h1(b+id)*7.))+h1(b*3.+id)))); o=step(v.y,hh)*mix(vec3(.1,.9,.6),vec3(1.1,.5,.1),v.y/.9)+vec3(.01,.02,.03); }
  else if(k<4.){ float w=sin(TAU*(v.x+ph*2.))+sin(TAU*(v.y*1.3-ph*3.))+sin(TAU*((v.x+v.y)*.8+ph*4.)); o=pal(w*.18+id*.13)*.95; }
  else if(k<5.){ float s=h1(c.x+id*9.); float y=fract(v.y+ph*(4.+floor(s*6.))+s); o=vec3(.75,.25,1.2)*pow(y,7.)*step(.35,s)+vec3(.05,.03,.12); }
  else { float a=step(.5,fract(v.x*2.+v.y*1.+ph*8.)); o=mix(vec3(1.1,.62,.10),vec3(.55,.05,.05),a); }
  return o*grid*(.92+.08*sin(TAU*ph*3.+id)); }
void main(){
  vec3 b=dec(texture(uC,uv).rgb,8.); vec4 w=texture(uWid,uv);
  // windows: some go on and off once or twice in the loop, a few glow with a changing screen
  if(w.g>.25){ float id=floor(w.r/w.g*997.+.5); float r=h1(id), s=h1(id+31.), ph=fract(uT/TT+s); float m=1.;
    if(r<.24) m=.05+.95*(smoothstep(0.,.006,ph)-smoothstep(.34+.4*h1(id+5.),.346+.4*h1(id+5.),ph));
    else if(r<.33){ float q=floor(uT*3.+s*60.); m=.55+.6*h1(q+id); b=mix(b,dot(b,vec3(.4))*vec3(.55,.8,1.35),.7); }
    b*=mix(1.,m,clamp(w.g*1.2,0.,1.)); }
  b+=dec(texture(uN0,uv).rgb,8.)*uNt[0]+dec(texture(uN1,uv).rgb,8.)*uNt[1]+dec(texture(uN2,uv).rgb,8.)*uNt[2]+dec(texture(uN3,uv).rgb,8.)*uNt[3];
  vec4 l=texture(uLid,uv); vec3 L=dec(texture(uLed,uv).rgb,8.);
  if(l.a>.5) b+=screen(l.rg/l.a,floor(l.b/l.a*32.+.5))*2.3; else b+=L*vec3(.34,.30,.52)*(.85+.15*sin(TAU*uT/TT*5.));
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
'''
open('page/js/shaders.js','w').write(s)
m=open('page/js/main.js').read()
def M(a,b,n=1):
    global m
    assert m.count(a)==n,(m.count(a),a[:80]);m=m.replace(a,b)
M("const set = 1240 * aspect() <= 742 ? 'p' : 'w';","const set = 'w';")
M("const F = 1758,","const LV = await (await fetch('live.json')).json(); const F = 1758,")
M("else tex[n] = upload(b, false);","else tex[n] = upload(b, false);")
M("  // ---- programs ---","  { const d = new Float32Array(await (await fetch('plates/dep.bin')).arrayBuffer()), t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, M.dep[0], M.dep[1], 0, gl.RED, gl.FLOAT, d); par(gl.NEAREST, gl.NEAREST, gl.CLAMP_TO_EDGE); tex.dep = t; }\n  // ---- programs ---")
M("const P = { wave:","const P = { cityt: prog(G.QUAD, G.CITYT), spr: prog(G.SPR_V, G.SPR_F), wave:")
M("else gl.uniform4fv(u.l, v); } };","else gl.uniform4fv(u.l, v); } };\n  const live = (await import('./live.js')).make(LV); const bufN = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bufN); gl.bufferData(gl.ARRAY_BUFFER, 40 * 60000, gl.DYNAMIC_DRAW); let cityT, liveT;")
M("  let wave = [target","  cityT = target(M.dep[0], M.dep[1]); const vSpr = vao(() => { att(quadB, 0, 2); att(bufN, 1, 4, 40, 0, 1); att(bufN, 2, 4, 40, 16, 1); att(bufN, 3, 2, 40, 32, 1); });\n  let wave = [target")
i=m.index("  const layout = () => {");j=m.index("  };",i)+4
m=m[:i]+"  const layout = () => { view[0] = M.view[0]; view[1] = M.view[1]; view[2] = M.view[2] - M.view[0]; view[3] = M.view[3] - M.view[1]; };"+m[j:]
M("cap = set === 'p' ? 2.0e6 : 2.6e6","cap = 9e6")
M("hdr = target(W, H);","hdr = target(W, H); liveT = target(W, H);")
M("S.cam[0] += (gx - S.cam[0]) * e; S.cam[1] += (gy - S.cam[1]) * e;","S.cam[0] = S.cam[1] = 0;")
i=m.index("    // beads: gravity");j=m.index("    if (rnd() < dt * 60 *",i);m=m[:i]+m[j:]
i=m.index("    // rain on the pool");j=m.index("  function wetSurface",i);m=m[:i]+"  }\n"+m[j:]
i=m.index("  function wetSurface");j=m.index("  // ---- one frame",i);m=m[:i]+"  const wetSurface = () => {};\n\n"+m[j:]
M("    to(hdr); gl.disable(gl.BLEND); use(P.scene);","""    const lt = ((t - (S.t0 || 0)) % 20 + 20) % 20, L_ = live(lt); gl.disable(gl.BLEND);
    to(cityT); use(P.cityt); set_({ uC: tex.city, uN0: tex.n0, uN1: tex.n1, uN2: tex.n2, uN3: tex.n3, uLed: tex.led, uLid: tex.lid, uWid: tex.wid, uNt: L_.neon, uT: lt }); quad();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    const spr = (a, n, r, flip) => { if (!n) return; gl.bindBuffer(gl.ARRAY_BUFFER, bufN); gl.bufferSubData(gl.ARRAY_BUFFER, 0, a, 0, n * 10); use(P.spr); set_({ uDep: tex.dep, uRc: M.city, uR: r, uFlip: flip }); gl.bindVertexArray(vSpr); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n); };
    spr(L_.city, L_.nc, M.city, 0); to(liveT); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); spr(L_.air, L_.na, [view[0], view[1], view[0] + view[2], view[1] + view[3]], 1);
    to(hdr); gl.disable(gl.BLEND); use(P.scene);""")
M("uCity: tex.city,","uCity: cityT.t, uLive: liveT.t, uBeam: L_.beam, uSheet: L_.sheet,")
M("    use(P.splash); set_({ ...base, uBlur: blur }); gl.bindVertexArray(vSplash); gl.drawArraysInstanced(gl.TRIANGLES, 0, 42, Math.floor(nS * (.30 + .70 * S.rain)));\n","")
M("i < 90; i++) { sim(1 / 30); if (i % 2) wetSurface(1 / 15); }","i < 90; i++) sim(1 / 30);")
import re
for k in('uSky: tex.sky',):M(k,k)
m=re.sub(r"tex\.(cs|cc|cl|ce|nrm|lane|refl|refla)\b","tex.pool",m);m=m.replace("uTrail: trail[0].t","uTrail: tex.pool").replace("tex.spill || tex.pool","tex.pool").replace("tex.spillx || tex.pool","tex.pool")
m=m.replace("rSpill: sp ? sp.rect : [0, 0, 1, 1], uSpillF: sp ? [sp.gx, sp.gy, fr, 0] : [1, 1, 0, 0]","rSpill: [0, 0, 1, 1], uSpillF: [1, 1, 1, 0]")
M("rnd = Math.random","rnd = (() => { let s = 20261226; return () => { s = (s + 0x6D2B79F5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; })()")
open('page/js/main.js','w').write(m)
