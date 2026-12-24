// The camera: the world is drawn into a smooth-edged high-range picture, then gets a soft glow, low-sun rays, the film look, a light vignette
// and fine grain against colour steps. On "high" also soft contact darkness in corners. Small passes only, so an ordinary laptop keeps up.
import * as THREE from 'three'; import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'; import { FILM } from './chunks.js';
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', mat = (uniforms, fragmentShader) => new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms, vertexShader: VS, fragmentShader: 'varying vec2 vUv;' + fragmentShader }));
// The only way post reads the world picture: broken pixels (NaN, infinity or absurdly bright, from any material) take the colour of whole neighbours, or black, and
// nothing is brighter than 64, so one bad pixel can never bloom into a white cloud. The bits are tested because shader compilers may drop isnan().
const SEEN = `uniform sampler2D t;bool broken(vec3 c){return any(equal(floatBitsToUint(c)&uvec3(0x7f800000u),uvec3(0x7f800000u)))||any(greaterThan(c,vec3(4096.)));}
vec3 seen(vec2 u){vec3 c=texture2D(t,u).rgb;if(broken(c)){vec4 s=vec4(0.);vec2 e=1.5/vec2(textureSize(t,0));for(int i=0;i<4;i++){vec3 n=texture2D(t,u+(vec2(i&1,i>>1)*2.-1.)*e).rgb;if(!broken(n))s+=vec4(clamp(n,0.,64.),1.);}return s.rgb/max(s.a,1.);}return clamp(c,0.,64.);}`;
export class Post {
  constructor(renderer, { ao = false } = {}) {
    this.r = renderer; this.ao = ao; const o = { type: THREE.HalfFloatType, depthBuffer: false }, T = () => ({ value: null }), P = () => ({ value: new THREE.Vector2() });
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: ao ? new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) : null, resolveDepthBuffer: ao });
    this.b = [0, 1, 2, 3, 4].map(() => new THREE.WebGLRenderTarget(4, 4, o)); this.up = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(4, 4, o)); this.rays = new THREE.WebGLRenderTarget(4, 4, o); if (ao) this.aoT = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }));
    this.first = mat({ t: T(), p: P() }, SEEN + 'uniform vec2 p;void main(){vec3 s=vec3(0);float w=0.;for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1)*2.-1.;vec3 c=min(seen(vUv+o*p*.5),vec3(24.));float l=max(c.r,max(c.g,c.b)),k=1./(1.+l);s+=c*smoothstep(.75,1.7,l)*k;w+=k;}gl_FragColor=vec4(s/w,1.);}');
    this.down = mat({ t: T(), p: P() }, 'uniform sampler2D t;uniform vec2 p;void main(){vec3 s=texture2D(t,vUv).rgb*4.;for(int i=0;i<4;i++)s+=texture2D(t,vUv+(vec2(i&1,i>>1)*2.-1.)*p).rgb;gl_FragColor=vec4(s/8.,1.);}');
    this.rise = mat({ t: T(), t2: T(), p: P(), k: { value: 1 } }, 'uniform sampler2D t,t2;uniform vec2 p;uniform float k;void main(){vec3 s=vec3(0);for(int i=0;i<4;i++)s+=texture2D(t,vUv+(vec2(i&1,i>>1)*2.-1.)*p).rgb*2.;s+=texture2D(t,vUv+vec2(p.x*2.,0)).rgb+texture2D(t,vUv-vec2(p.x*2.,0)).rgb+texture2D(t,vUv+vec2(0,p.y*2.)).rgb+texture2D(t,vUv-vec2(0,p.y*2.)).rgb;gl_FragColor=vec4(s/12.*k+texture2D(t2,vUv).rgb,1.);}');
    this.ray = mat({ t: T(), s: { value: new THREE.Vector3() } }, 'uniform sampler2D t;uniform vec3 s;void main(){vec2 d=(s.xy-vUv)*.92/24.,u=vUv+d*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));vec3 c=vec3(0);float w=1.;for(int i=0;i<24;i++){c+=min(texture2D(t,u).rgb,vec3(3.))*w;w*=.94;u+=d;}gl_FragColor=vec4(c/24.*s.z,1.);}');
    if (ao) { this.dark = mat({ d: T(), p: P(), f: P(), r: { value: new THREE.Vector2(.15, 40000) } }, `uniform sampler2D d;uniform vec2 p,f,r;float z(vec2 u){float k=texture2D(d,u).r/.9;return k>=1.?1e5:r.x*r.y/(r.y-k*(r.y-r.x));}vec3 at(vec2 u){u=(floor(u/p+.25)+.5)*p;float q=z(u);return vec3((u*2.-1.)*f*q,-q);}
      void main(){vec3 P=at(vUv);if(-P.z>140.){gl_FragColor=vec4(1);return;}vec3 a=at(vUv+vec2(p.x,0))-P,b=P-at(vUv-vec2(p.x,0)),c=at(vUv+vec2(0,p.y))-P,e=P-at(vUv-vec2(0,p.y)),n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e)+vec3(0.,0.,1e-9));float o=0.,j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283,R=.9,s=min(R/(-P.z*f.y*2.),.12);
      for(int i=0;i<10;i++){float q=(float(i)+.5)/10.,t=float(i)*2.4+j;vec3 v=at(vUv+vec2(cos(t)*f.y/f.x,sin(t))*s*q)-P;float l=dot(v,v);o+=max(0.,dot(v,n)-.02-.002*-P.z)/(l+.02)*smoothstep(R*R*1.6,0.,l);}gl_FragColor=vec4(vec3(mix(clamp(1.-o*.17,0.,1.),1.,smoothstep(70.,140.,-P.z))),1.);}`);
      this.soft = mat({ t: T(), p: P() }, 'uniform sampler2D t;uniform vec2 p;void main(){float s=0.;for(int x=-1;x<=2;x++)for(int y=-1;y<=2;y++)s+=texture2D(t,vUv+(vec2(x,y)-.5)*p).r;gl_FragColor=vec4(vec3(s/16.),1.);}'); }
    this.last = mat({ t: T(), b: T(), g: T(), a: T(), k: { value: new THREE.Vector4(.1, 0, .2, 1) }, m: { value: 0 } }, `${SEEN}uniform sampler2D b,g,a;uniform vec4 k;uniform float m;${FILM}
      void main(){vec3 c=seen(vUv);${ao ? 'float A=texture2D(a,vUv).r;c*=mix(vec3(1.),vec3(A)+.35*A*(1.-A)*vec3(1.1,.9,.7),k.w);' : ''}c+=texture2D(b,vUv).rgb*k.x;if(k.y>0.)c+=texture2D(g,vUv).rgb*k.y;vec2 q=vUv-.5;c*=1.-k.z*smoothstep(.12,.72,dot(q,q)*1.6);c=filmLook(c);
      gl_FragColor=linearToOutputTexel(vec4(c,1.));float n=fract(52.9829189*fract(dot(gl_FragCoord.xy+m,vec2(.06711056,.00583715))));gl_FragColor.rgb+=(n-.5)*(1.6/255.);}`);
  }
  size(w, h) { this.main.setSize(w, h); let a = w, b = h; for (let i = 0; i < 5; i++) { a = Math.max(1, a >> 1); b = Math.max(1, b >> 1); this.b[i].setSize(a, b); if (i < 4) this.up[i].setSize(a, b); if (i === 1) this.rays.setSize(a, b); if (i === 0 && this.ao) for (const t of this.aoT) t.setSize(a, b); } }
  _go(q, rt, u) { const v = q.material.uniforms; for (const k in u) if (v[k].value?.isVector2 && Array.isArray(u[k])) v[k].value.set(...u[k]); else v[k].value = u[k]; this.r.setRenderTarget(rt); q.render(this.r); }
  render(scene, camera, { bloom = .1, rays = 0, sun = null, vignette = .2, frame = 0 } = {}) {
    const r = this.r, px = t => [1 / t.width, 1 / t.height], { main, b, up } = this; r.setRenderTarget(main); r.render(scene, camera); const auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    this._go(this.first, b[0], { t: main.texture, p: px(main) }); for (let i = 1; i < 5; i++) this._go(this.down, b[i], { t: b[i - 1].texture, p: px(b[i - 1]) });
    for (let i = 3; i >= 0; i--) this._go(this.rise, up[i], { t: (i === 3 ? b[4] : up[i + 1]).texture, t2: b[i].texture, p: px(b[i + 1]), k: 1.15 });
    if (rays > .01) { this.ray.material.uniforms.s.value.set(sun.x, sun.y, 1); this._go(this.ray, this.rays, { t: b[1].texture }); }
    if (this.ao) { const f = Math.tan(camera.fov * Math.PI / 360); this._go(this.dark, this.aoT[0], { d: main.depthTexture, p: px(main), f: [f * camera.aspect, f], r: [camera.near, camera.far] }); this._go(this.soft, this.aoT[1], { t: this.aoT[0].texture, p: px(this.aoT[0]) }); }
    const u = this.last.material.uniforms; u.k.value.set(bloom / 3, rays, vignette, .85); this._go(this.last, null, { t: main.texture, b: up[0].texture, g: this.rays.texture, a: this.ao ? this.aoT[1].texture : null, m: frame % 64 * 5.588 }); r.shadowMap.autoUpdate = auto;
  }
}
