import * as THREE from 'three';
import { patch } from '../uniforms.js';
const tex = (t) => { const x = new THREE.DataTexture(t.data, t.w, t.h, THREE.RGBAFormat); x.magFilter = THREE.LinearFilter; x.minFilter = THREE.LinearMipmapLinearFilter; x.generateMipmaps = true; x.anisotropy = 8; x.needsUpdate = true; return x; };
function ground(ctx, node, T) {
  const a = tex(T.groundA), b = tex(T.groundB), m = new THREE.MeshStandardMaterial({ roughness: .95 }), N = T.groundA.w;
  patch(m, 'ground', {
    fragmentPars: `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`,
    color: `vec2 guv=((vWorld.xz-uTile.xy)/uTile.z*(${N - 2}.)+1.)/${N}.;vec4 gA=(texture2D(uA,guv)*2.-1.)*6.,gB=texture2D(uB,guv);
      float n1=vn(vWorld.xz*.35),n2=vn(vWorld.xz*3.1),n3=vn(vWorld.xz*17.);
      vec3 yard=mix(vec3(.30,.23,.16),vec3(.40,.33,.24),n1)*(.8+.3*n3),paddy=mix(vec3(.16,.30,.05),vec3(.30,.42,.08),n1)*(.7+.4*n3),jungle=mix(vec3(.05,.12,.03),vec3(.11,.19,.05),n2),grass=mix(vec3(.14,.24,.05),vec3(.24,.33,.09),n1)*(.7+.5*n3),plaza=vec3(.38,.34,.29)*(.8+.3*n2);
      vec3 g=yard;g=mix(g,grass,gB.b);g=mix(g,jungle,gB.g);g=mix(g,paddy,gB.r);g=mix(g,plaza,gB.a);
      float w=max(fwidth(gA.r),.03);
      g=mix(g,vec3(.33,.26,.18)*(.75+.4*n3),1.-smoothstep(-.15,.25+w,gA.b+(n2-.5)*.4));
      g=mix(g,vec3(.37,.36,.34)*(.8+.25*n3),1.-smoothstep(0.,w,gA.g));
      g=mix(g,vec3(.075,.075,.08)*(.85+.4*n3+.2*n1),1.-smoothstep(0.,w,gA.r));
      diffuseColor.rgb=g;`,
  }, { uA: { value: a }, uB: { value: b }, uTile: { value: new THREE.Vector3(node.x, node.z, node.size) } });
  m.userData.cast = false; m.userData.dispose = () => { a.dispose(); b.dispose(); }; return m;
}
ground.perTile = true;
export const mats = { ground };
