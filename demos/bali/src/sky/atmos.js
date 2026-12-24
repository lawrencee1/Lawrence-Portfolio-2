// The air itself: where the sun and moon stand over Ubud, and how humid tropical air scatters their light.
// The same model runs in GLSL (a small lookup picture of the whole sky) and in JS (a few colours for lights and haze).
import * as THREE from 'three'; import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
const LAT = -8.507 * Math.PI / 180, DEC = -6.95 * Math.PI / 180, NOON = 12.292; // these give sunrise 6:10, sunset 18:25 and a sun almost straight up at noon
const aim = (w, dec, out) => { const s = Math.sin, c = Math.cos; return out.set(-c(dec) * s(w), s(LAT) * s(dec) + c(LAT) * c(dec) * c(w), -(c(LAT) * s(dec) - s(LAT) * c(dec) * c(w))).normalize(); };
export const sunAt = (h, out) => aim((h - NOON) * Math.PI / 12, DEC, out), moonAt = (h, out) => aim((h - 21.6) * Math.PI / 12.4, 14 * Math.PI / 180, out);

// Scattering per km. Mie (haze and humidity) is raised for the tropics through the `haze` value.
const RG = 6360, RA = 6440, BR = [.005802, .013558, .0331], BO = [.00065, .001881, .000085], BM = .0040, BA = .00045;
const G = n => Number(n).toExponential(6), V3 = a => `vec3(${a.map(G)})`;
export const SKYLIB = /* glsl */`
const float RG=${RG}.,RA=${RA}.;const vec3 BR=${V3(BR)},BO=${V3(BO)};
vec3 airOf(float h){return vec3(exp(-max(h,0.)/8.),exp(-max(h,0.)/1.3),max(0.,1.-abs(h-25.)/15.));}
vec3 optical(float h,float mu){float r=RG+max(h,0.),L=-r*mu+sqrt(max(r*r*mu*mu-r*r+RA*RA,0.));vec3 o=vec3(0);
  for(int i=0;i<8;i++){float a=float(i)/8.,b=float(i+1)/8.,t=L*(a*a+b*b)*.5,dt=L*(b*b-a*a);o+=airOf(sqrt(r*r+t*t+2.*r*t*mu)-RG)*dt;}
  if(mu<0.)o+=vec3(0,1,0)*max(0.,14.-(r*sqrt(1.-mu*mu)-RG)*2.)*90.*smoothstep(14.,-6.,(r*sqrt(1.-mu*mu)-RG)*2.);return o;}
vec3 passes(vec3 o,float haze){return exp(-(BR*o.x+(${G(BM + BA)}*haze)*o.y+BO*o.z));}
float hg(float c,float g){return (1.-g*g)/(12.566*pow(max(1.+g*g-2.*g*c,1e-4),1.5));}
vec3 scatter(vec3 v,vec3 s,float haze){float r0=RG+.25,mu=v.y,c=dot(v,s),q=r0*r0*mu*mu-r0*r0+RG*RG,L=mu<0.&&q>0.?-r0*mu-sqrt(q):-r0*mu+sqrt(r0*r0*mu*mu-r0*r0+RA*RA);
  L=min(L,900.);vec3 od=vec3(0),sum=vec3(0);float pr=.0597*(1.+c*c),pm=hg(c,.76)*.85+hg(c,-.3)*.15;const int N=28;
  for(int i=0;i<N;i++){float a=float(i)/float(N),b=float(i+1)/float(N),t=L*(a*a+b*b)*.5,dt=L*(b*b-a*a),r=sqrt(r0*r0+t*t+2.*r0*t*mu);vec3 d=airOf(r-RG);od+=d*dt*.5;
    vec3 so=optical(r-RG,(r0*s.y+t*c)/r),view=passes(od,haze),one=BR*d.x*pr+${G(BM)}*haze*d.y*pm,many=(BR*d.x+${G(BM)}*haze*d.y)*.0796*1.15;
    sum+=view*(one*passes(so,haze)+many*passes(so*.42,haze))*dt;od+=d*dt*.5;}
  return sum;}`;

const air = h => [Math.exp(-Math.max(h, 0) / 8), Math.exp(-Math.max(h, 0) / 1.3), Math.max(0, 1 - Math.abs(h - 25) / 15)];
function optical(h, mu) { const r = RG + Math.max(h, 0), L = -r * mu + Math.sqrt(Math.max(r * r * mu * mu - r * r + RA * RA, 0)), o = [0, 0, 0]; for (let i = 0; i < 8; i++) { const a = i / 8, b = (i + 1) / 8, t = L * (a * a + b * b) / 2, dt = L * (b * b - a * a), d = air(Math.sqrt(r * r + t * t + 2 * r * t * mu) - RG); for (let k = 0; k < 3; k++) o[k] += d[k] * dt; }
  if (mu < 0) { const p = (r * Math.sqrt(1 - mu * mu) - RG) * 2, s = Math.min(1, Math.max(0, (14 - p) / 20)); o[1] += Math.max(0, 14 - p) * 90 * s * s * (3 - 2 * s); } return o; }
const pass = (o, haze, k = 1) => [0, 1, 2].map(i => Math.exp(-k * (BR[i] * o[0] + (BM + BA) * haze * o[1] + BO[i] * o[2]))), hg = (c, g) => (1 - g * g) / (12.566 * Math.max(1 + g * g - 2 * g * c, 1e-4) ** 1.5);
/** Share of sunlight (r,g,b) that reaches height h km when the sun stands at sine elevation mu. */
export const sunThrough = (mu, haze, h = .2) => pass(optical(h, mu), haze);
/** Sky brightness in one direction, for a sun of strength 1. el = elevation, az = angle away from the sun, se = sun elevation (radians). */
export function skyIn(el, az, se, haze) {
  const mu = Math.sin(el), c = mu * Math.sin(se) + Math.cos(el) * Math.cos(se) * Math.cos(az), r0 = RG + .25, L = Math.min(900, -r0 * mu + Math.sqrt(r0 * r0 * mu * mu - r0 * r0 + RA * RA)), od = [0, 0, 0], sum = [0, 0, 0], pr = .0597 * (1 + c * c), pm = hg(c, .76) * .85 + hg(c, -.3) * .15, N = 14;
  for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1) / N, t = L * (a * a + b * b) / 2, dt = L * (b * b - a * a), r = Math.sqrt(r0 * r0 + t * t + 2 * r0 * t * mu), d = air(r - RG); for (let k = 0; k < 3; k++) od[k] += d[k] * dt / 2; const so = optical(r - RG, (r0 * Math.sin(se) + t * c) / r), v = pass(od, haze), p1 = pass(so, haze), p2 = pass(so, haze, .42); for (let k = 0; k < 3; k++) { sum[k] += v[k] * ((BR[k] * d[0] * pr + BM * haze * d[1] * pm) * p1[k] + (BR[k] * d[0] + BM * haze * d[1]) * .0796 * 1.15 * p2[k]) * dt; od[k] += d[k] * dt / 2; } }
  return sum;
}

/** How a direction maps into the sky lookup picture. */
export const LUTMAP = /* glsl */`uniform sampler2D uLut;uniform vec3 uSun;
vec3 skyLook(vec3 v){float e=asin(clamp(v.y,-1.,1.))/1.5708,c=dot(v.xz,uSun.xz)/max(length(v.xz)*length(uSun.xz),1e-5);return texture2D(uLut,vec2((sqrt(acos(clamp(c,-1.,1.))/3.14159)*127.+.5)/128.,.5+sign(e)*sqrt(abs(e))*.5*(63./64.))).rgb;}`;
export class SkyLut {
  constructor() {
    this.rt = new THREE.WebGLRenderTarget(128, 64, { type: THREE.HalfFloatType, depthBuffer: false }); this.key = '';
    this.q = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uEl: { value: 0 }, uHaze: { value: 1 } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 vUv;uniform float uEl,uHaze;${SKYLIB}
      void main(){vec2 u=vec2((vUv.x*128.-.5)/127.,(vUv.y-.5)*2.*64./63.);float az=u.x*u.x*3.14159,e=sign(u.y)*u.y*u.y*1.5708;gl_FragColor=vec4(scatter(vec3(cos(e)*cos(az),sin(e),cos(e)*sin(az)),vec3(cos(uEl),sin(uEl),0.),uHaze),1.);}` }));
  }
  update(renderer, el, haze) { const k = `${el.toFixed(4)},${haze.toFixed(2)}`; if (k === this.key) return false; this.key = k; const u = this.q.material.uniforms, was = renderer.getRenderTarget(); u.uEl.value = el; u.uHaze.value = haze; renderer.setRenderTarget(this.rt); this.q.render(renderer); renderer.setRenderTarget(was); return true; }
}
