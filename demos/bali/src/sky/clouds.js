// Clouds with real depth: rays are marched through a cloud layer into a wide picture of the whole sky (a panorama), a few columns per frame.
// Two finished panoramas are blended while the next one is drawn, so the clouds drift smoothly and the cost per frame is tiny.
// Panorama channels (all multiplied by a): r = sunlight inside the cloud, g = skylight, b = distance / 80 km (square root), a = how solid.
import * as THREE from 'three'; import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
/** Peaks that gather cloud: x, z in km, radius in km, strength. Agung, Abang and Batur, Batukaru, Seraya. */
const PEAKS = [[27.1, -18.1, 6.5, 1], [16.5, -26.5, 7, .75], [-19.4, -18.6, 6.5, .9], [-13, -24, 6, .6]];
export const PANO = /* glsl */`uniform sampler2D uPano0,uPano1;uniform float uPanoMix;
vec2 panoUv(vec3 v){return vec2(atan(v.z,v.x)/6.28318+.5,pow(max(asin(clamp(v.y,0.,1.))/1.5708,0.),.6667));}
vec4 cloudLook(vec3 v){vec2 u=panoUv(v);return mix(textureLod(uPano0,u,0.),textureLod(uPano1,u,0.),uPanoMix);}`;

export class Clouds {
  constructor(renderer, { size = [2048, 512], steps = 110 } = {}) {
    this.r = renderer; this.size = size;
    this.noise = new THREE.WebGL3DRenderTarget(64, 64, 64, { depthBuffer: false }); Object.assign(this.noise.texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    const nq = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, toneMapped: false, uniforms: { uZ: { value: 0 } }, vertexShader: VS, fragmentShader: `varying vec2 vUv;uniform float uZ;
      uvec3 h3(ivec3 p){uvec3 v=uvec3(p)*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
      vec3 rnd(ivec3 p,int n){return vec3(h3(((p%n)+n)%n+ivec3(n*37)))/4294967295.;}
      float worley(vec3 p,int n){p*=float(n);ivec3 i=ivec3(floor(p));vec3 f=fract(p);float d=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){ivec3 o=ivec3(x,y,z);vec3 q=vec3(o)+rnd(i+o,n)-f;d=min(d,dot(q,q));}return 1.-min(1.,sqrt(d));}
      float vnoise(vec3 p,int n){p*=float(n);ivec3 i=ivec3(floor(p));vec3 f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
        #define R(a,b,c) rnd(i+ivec3(a,b,c),n).x
        return mix(mix(mix(R(0,0,0),R(1,0,0),f.x),mix(R(0,1,0),R(1,1,0),f.x),f.y),mix(mix(R(0,0,1),R(1,0,1),f.x),mix(R(0,1,1),R(1,1,1),f.x),f.y),f.z);}
      void main(){vec3 p=vec3(vUv,uZ);float w4=worley(p,4),w8=worley(p,8),w16=worley(p,16),lo=vnoise(p,4)*.55+vnoise(p,8)*.3+vnoise(p,16)*.15,wf=w4*.6+w8*.28+w16*.12;
        gl_FragColor=vec4(clamp(mix(lo,wf,.55)*1.5-.35,0.,1.),worley(p,8)*.55+w16*.3+worley(p,28)*.15,lo,vnoise(p,16)*.6+vnoise(p,32)*.4);}` }));
    for (let z = 0; z < 64; z++) { nq.material.uniforms.uZ.value = (z + .5) / 64; renderer.setRenderTarget(this.noise, z); nq.render(renderer); } renderer.setRenderTarget(null); nq.material.dispose();
    this.rt = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(size[0], size[1], { depthBuffer: false, wrapS: THREE.RepeatWrapping, generateMipmaps: false }));
    this.u = { uNoise: { value: this.noise.texture }, uSunC: { value: new THREE.Vector3(0, 1, 0) }, uCover: { value: .4 }, uTower: { value: 0 }, uCap: { value: .3 }, uDrift: { value: new THREE.Vector3() }, uHaze: { value: 1 } };
    this.mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: this.u, vertexShader: VS, fragmentShader: `precision highp sampler3D;varying vec2 vUv;uniform sampler3D uNoise;uniform vec3 uSunC,uDrift;uniform float uCover,uTower,uCap;
      const float LOW=.95;const vec4 PK[${PEAKS.length}]=vec4[](${PEAKS.map(p => `vec4(${p.map(v => v.toFixed(2))})`)});
      float height(vec3 p){return p.y+dot(p.xz,p.xz)/12742.;}
      // p in km. Returns how thick the cloud is there; fine = also carve the small cauliflower edges
      float cloud(vec3 p,bool fine){float h=height(p);if(h<LOW-.25||h>6.6)return 0.;vec3 q=p+uDrift;
        float big=textureLod(uNoise,vec3(q.xz/31.,.37),0.).b,mid=textureLod(uNoise,vec3(q.xz/11.+.3,.71),0.).b,cap=0.;
        for(int i=0;i<${PEAKS.length};i++){vec2 d=p.xz-PK[i].xy;cap+=PK[i].w*exp(-dot(d,d)/(PK[i].z*PK[i].z));}
        float cov=clamp(uCover+(big-.5)*.75+cap*uCap*.55,0.,1.05),tow=uTower*smoothstep(.52,.72,big*.65+mid*.35)+cap*uCap*.28,top=LOW+.45+1.1*mid+4.2*tow,k=(h-LOW)/(top-LOW);if(k<-.05||k>1.)return 0.;
        float shape=smoothstep(-.05,.1,k)*smoothstep(1.,.35+.3*tow,k),n=textureLod(uNoise,(q+vec3(0,uDrift.y,0))/vec3(6.4,4.2,6.4),0.).r;
        float d=(n*shape-(1.-cov))/max(cov,.05);if(d<=0.)return 0.;
        if(fine){float e=textureLod(uNoise,(q*1.03+vec3(0,uDrift.y*2.,0))/1.7,0.).g;d-=(1.-e)*.42*(1.-d);e=textureLod(uNoise,q/.55,0.).g;d-=(1.-e)*.13*(1.-d);}
        return max(d,0.)*(1.+1.2*smoothstep(0.,.6,k));}
      float toSun(vec3 p){float s=0.,st=.09,t=.05;for(int i=0;i<5;i++){s+=cloud(p+uSunC*(t+st*.5),i<2)*st;t+=st;st*=2.1;}return s;}
      float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      void main(){float az=(vUv.x-.5)*6.28318,el=1.5708*pow(vUv.y,1.5);vec3 v=vec3(cos(el)*cos(az),sin(el),cos(el)*sin(az));
        float s=v.y,R=6371.,a=R*(-s+sqrt(s*s+2.*(LOW-.2)/R)),b=min(R*(-s+sqrt(s*s+2.*6.5/R)),72.),far=72.;if(a>far){gl_FragColor=vec4(0);return;}
        const int N=${steps};float T=1.,sun=0.,sky=0.,dist=0.,w=0.,big=clamp((b-a)/float(N)*1.7,.12,1.4),fine=big*.28,t=a+fine*ign(gl_FragCoord.xy)*.6,miss=9.;
        for(int i=0;i<N;i++){if(t>b||T<.02)break;vec3 p=v*t;bool in_=miss<5.;float d=cloud(p,in_);
          if(!in_){if(d>0.){miss=0.;t-=big*.72;}else t+=big;continue;}
          if(d>.003){miss=0.;float ext=d*9.,tr=exp(-ext*fine),o=toSun(p)*9.,h=clamp((height(p)-LOW)/2.6,0.,1.),lit=(exp(-o)*.7+exp(-o*.22)*.3)*(1.-.5*exp(-ext*.9)),am=.35+.65*h,g=T*(1.-tr);sun+=g*lit;sky+=g*am;dist+=g*t;w+=g;T*=tr;}else miss+=1.;t+=fine;}
        float fade=smoothstep(72.,40.,a);float al=(1.-T)*fade;if(w<1e-4||al<.003){gl_FragColor=vec4(0);return;}
        gl_FragColor=vec4(min(vec3(sun*1.25,sky,sqrt(dist/w/80.)*w)/w,1.)*al,al);}` });
    this.q = new FullScreenQuad(this.mat); this.at = 0; this.col = 0; this.k = { i0: 0, i1: 1, i2: 2 }; this.mix = 1; this.uniforms = { uPano0: { value: this.rt[0].texture }, uPano1: { value: this.rt[1].texture }, uPanoMix: { value: 1 } }; this.fresh = false;
  }
  _strip(rt, x0, x1) { const r = this.r, was = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false; rt.scissorTest = true; rt.scissor.set(x0, 0, x1 - x0, this.size[1]); r.setRenderTarget(rt); this.q.render(r); r.setRenderTarget(was); r.autoClear = ac; }
  /** Draw everything at once (first frame, still pictures, big jumps). */
  now(set) { set(this.u); this._strip(this.rt[this.k.i0], 0, this.size[0]); const u = this.uniforms; u.uPano0.value = u.uPano1.value = this.rt[this.k.i0].texture; u.uPanoMix.value = 0; this.k = { i0: this.k.i0, i1: this.k.i0, i2: [0, 1, 2].find(i => i !== this.k.i0) }; this.col = 0; this.fresh = true; }
  /** A few columns per frame. set(u) writes sun, cover and drift; it is read once at the start of each panorama so one picture is always consistent. */
  step(set, frames = 90) {
    if (!this.fresh) return this.now(set); const [W] = this.size, w = Math.ceil(W / frames); if (this.col === 0) set(this.u);
    this._strip(this.rt[this.k.i2], this.col, Math.min(W, this.col + w)); this.col += w; const u = this.uniforms; u.uPanoMix.value = Math.min(1, this.col / W);
    if (this.col >= W) { const { i0, i1, i2 } = this.k; this.k = { i0: i1, i1: i2, i2: i0 === i1 ? [0, 1, 2].find(i => i !== i1 && i !== i2) : i0 }; u.uPano0.value = this.rt[this.k.i0].texture; u.uPano1.value = this.rt[this.k.i1].texture; u.uPanoMix.value = 0; this.col = 0; return true; } return false;
  }
}
