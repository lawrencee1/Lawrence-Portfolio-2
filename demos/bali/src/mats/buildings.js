// "arch": every wall, roof, window and shop inside in the city, one material and so one draw call per tile (see lib/archPen.js for how the surface is chosen).
// "roofTile" and "plaster" are the same surfaces for other builders: plain meshes with uv in metres.
import * as THREE from 'three';
import { patch } from '../uniforms.js';
import { archTextures } from '../lib/archTex.js';
import { S, FULL, METRES } from '../lib/archPen.js';
let tex;
function make(ctx, fixed) {
  tex ||= archTextures(ctx.quality?.level === 'low' ? 256 : 512, ctx.quality?.level === 'high' ? 16 : 8);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), one = fixed !== undefined;
  patch(m, one ? `arch${fixed}` : 'arch', {
    vertexPars: 'varying vec2 vBuv;', vertex: 'vBuv=uv;',
    fragmentPars: `uniform highp sampler2DArray uArchA,uArchB;varying vec2 vBuv;const float AM[20]=float[20](${METRES.map(x => x.toFixed(3)).join()});
      float ah(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float an(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ah(i),ah(i+vec2(1,0)),f.x),mix(ah(i+vec2(0,1)),ah(i+vec2(1,1)),f.x),f.y);}
      vec3 archN(vec3 n,vec3 t){vec3 p=-vViewPosition,q0=dFdx(p),q1=dFdy(p);vec2 s0=dFdx(vBuv),s1=dFdy(vBuv);vec3 a=cross(q1,n),b=cross(n,q0),T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y;float d=max(dot(T,T),dot(B,B));float k=d==0.?0.:inversesqrt(d);return normalize(T*(t.x*k)+B*(t.y*k)+n*t.z);}`,
    color: `float lay=${one ? fixed.toFixed(1) : 'floor(vAux.w*255.+.5)'};int li=int(lay);vec3 auv=vec3(vBuv/AM[li],lay);vec4 tA=texture(uArchA,auv),tB=texture(uArchB,auv);
      diffuseColor.rgb*=lay<${FULL}.?tA.rgb*2.:tA.rgb;float age=${one ? '.35' : 'vAux.y'},rnd=vAux.z*37.;vec3 wn=normalize(cross(dFdx(vWorld),dFdy(vWorld)));wn*=gl_FrontFacing?1.:-1.;
      float n1=an(vWorld.xz*.55+vWorld.y*.4+rnd),n2=an(vWorld.xz*2.3+vWorld.y*1.7),lum=dot(diffuseColor.rgb,vec3(.3,.6,.1));
      if(li==${S.tile}||li==${S.thatch}||li==${S.concrete}||li==${S.metal}){   // roofs: grey-green growth that likes the gaps, thicker on old roofs, breaking up into single tiles; pale lichen
        float n3=an(vWorld.xz*9.+vWorld.y*5.),w=n1*.42+n2*.3+n3*.28+(.5-tA.a)*.5+age*.8-.72,k=smoothstep(.0,.55,w)*(li==${S.metal}?.3:.72)*smoothstep(.1,.4,wn.y);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.045,.032)*(.6+tA.g)+lum*vec3(.3,.3,.24),k);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.31,.25),smoothstep(.76,.88,n3)*smoothstep(.3,.8,age)*.35*step(.2,wn.y));
        diffuseColor.rgb*=.84+.3*an(vWorld.xz*.17+rnd);
      }else if(li<=${S.river}){                                                                                                              // walls: splash and moss near the ground, rain streaks from the top
        float up=vBuv.y+(n1-.5)*.9+(n2-.5)*.5;float low=${one ? '0.' : `li==${S.carve}?0.:smoothstep(.75,-.35,up)`};float str=smoothstep(.56,.86,an(vec2((vWorld.x+vWorld.z)*2.6+rnd,vWorld.y*.32)))*age;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.055,.032)+lum*.3,clamp(low*(.32+age*.55)+(wn.y>.5?age*.6*n1:0.),0.,.9));diffuseColor.rgb*=1.-str*.3;diffuseColor.rgb*=.95+.1*n1;
        diffuseColor.rgb*=.72+.28*smoothstep(0.,.5,tA.a);
      }
      float wetK=uWet*(wn.y>.3?1.:.45)*step(-.2,wn.y);diffuseColor.rgb*=1.-.38*wetK;`,
    rough: 'roughnessFactor=mix(tB.b,tB.b*.42,wetK);',
    normal: 'vec2 tn=tB.rg*2.-1.;tn*=step(.02,abs(tn));normal=archN(normal,vec3(tn,sqrt(max(.05,1.-dot(tn,tn)))));',
    emissive: `totalEmissiveRadiance+=tA.rgb*vec3(1.,.72,.42)*tB.a*vAux.x*(uNight*2.1+.10);`,
  });
  const base = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { base(sh, r); sh.uniforms.uArchA = { value: tex[0] }; sh.uniforms.uArchB = { value: tex[1] }; };
  return m;
}
export const mats = { arch: ctx => make(ctx), roofTile: ctx => { const m = make(ctx, S.tile); m.side = THREE.DoubleSide; return m; }, plaster: ctx => make(ctx, S.plaster) };
