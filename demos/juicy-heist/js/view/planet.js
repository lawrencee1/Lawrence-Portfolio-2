// The planet: a ball cut into uneven pieces with skin, pith and flesh. The same pieces crack during the heist and fly in the smash.
import { THREE, toonRamp } from './kit.js';
import { dice } from '../ball.js';

const SKINS = { stripes: 0, pores: 1, fuzz: 2, scales: 3, husk: 4, bloom: 5, blush: 6, bumps: 7, swirl: 8 };

const NOISE = /* glsl */`
float h31(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
vec3 h33(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float vnoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
vec2 cells(vec3 p){ vec3 i = floor(p), f = fract(p); float a = 9., b = 9.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g = vec3(x,y,z); float d = length(g + h33(i+g) - f); if(d<a){b=a;a=d;}else if(d<b)b=d; }
  return vec2(a,b); }`;

const SKIN_FRAG = /* glsl */`
precision highp float; varying vec2 vUv; uniform int uFace, uSkin; uniform vec3 uA, uB; ${NOISE}
void main(){
  vec2 q = vUv*2.-1.; vec3 d;
  if(uFace==0) d=vec3(1.,-q.y,-q.x); else if(uFace==1) d=vec3(-1.,-q.y,q.x); else if(uFace==2) d=vec3(q.x,1.,q.y);
  else if(uFace==3) d=vec3(q.x,-1.,-q.y); else if(uFace==4) d=vec3(q.x,-q.y,1.); else d=vec3(-q.x,-q.y,-1.);
  d = normalize(d); vec3 c = uA; float lon = atan(d.x, d.z);
  if(uSkin==0){ float n = vnoise(d*5.)*1.5 + vnoise(d*14.)*.7; float s = sin(lon*9. + n*1.5);
    c = mix(uA*1.12, uB, smoothstep(.05,.32,s)); c = mix(c, uA*1.45, smoothstep(.62,.8,vnoise(d*vec3(16.,5.,16.)))*.35*(1.-smoothstep(.0,.3,s))); }
  else if(uSkin==1){ vec2 w = cells(d*17.); c = mix(uB, uA, smoothstep(.12,.3,w.x)); c = mix(c, uA*1.18, smoothstep(.45,.8,vnoise(d*3.))*.5); }
  else if(uSkin==2){ float n = vnoise(d*vec3(60.,14.,60.)); c = mix(uB, uA, smoothstep(.25,.7,n)); c = mix(c, uA*1.3, smoothstep(.7,.9,vnoise(d*vec3(80.,22.,80.)))*.5); }
  else if(uSkin==3){ vec2 w = cells(d*vec3(3.6,2.5,3.6)); float e = w.y-w.x; c = mix(uB, uA, smoothstep(.07,.13,e)); c = mix(c, uA*1.22, smoothstep(.3,.65,e)*.7); }
  else if(uSkin==4){ float n = vnoise(vec3(lon*18., d.y*3., 1.)) ; float m = vnoise(d*vec3(46.,7.,46.)); c = mix(uB, uA, smoothstep(.3,.72,m*.75+n*.25)); c = mix(c, uA*1.35, smoothstep(.72,.86,m)*.6); }
  else if(uSkin==5){ float n = vnoise(d*3.2)*.65+vnoise(d*9.)*.35; c = mix(uB, uA, smoothstep(.25,.6,n)); c = mix(c, vec3(.74,.8,.98), smoothstep(.6,.85,n)*.4); }
  else if(uSkin==6){ float n = vnoise(d*1.7+3.)*.75+vnoise(d*7.)*.25; c = mix(uA, uB, smoothstep(.38,.72,n)); }
  else if(uSkin==7){ vec2 w = cells(d*13.); c = mix(uA*1.22, uB, smoothstep(.12,.42,w.x)); }
  else { float s = sin(lon*4. + d.y*7.); c = mix(uA, uB, smoothstep(-.06,.06,s)); }
  gl_FragColor = vec4(sqrt(clamp(c, 0., 1.)), 1.);
}`;

const N_SEEDS = [58, 30];
export const LAYERS = [[1, 0.7], [0.7, 0.36]];
export const CORE = 0.36;

/** Cut the ball once; every planet reuses the same cuts. */
let cut;
export function cutBall() {
  if (cut) return cut;
  const roll = dice(11);
  const layer = (detail, count, [r1, r0]) => {
    const geo = new THREE.IcosahedronGeometry(1, detail), p = geo.attributes.position;
    const seeds = [];
    for (let i = 0; i < count; i++) {
      const y = 1 - ((i + 0.5) * 2) / count, r = Math.sqrt(1 - y * y), a = i * 2.39996 + roll() * 0.5;
      seeds.push(new THREE.Vector3(Math.cos(a) * r + (roll() - 0.5) * 0.2, y + (roll() - 0.5) * 0.2, Math.sin(a) * r + (roll() - 0.5) * 0.2).normalize());
    }
    const faces = seeds.map(() => []);
    const verts = new Map(), key0 = (x, y, z) => `${Math.round(x * 4000)},${Math.round(y * 4000)},${Math.round(z * 4000)}`;
    const vert = (i) => { const k = key0(p.getX(i), p.getY(i), p.getZ(i)); let v = verts.get(k); if (!v) verts.set(k, v = { at: new THREE.Vector3().fromBufferAttribute(p, i).normalize(), of: new Set() }); return v; };
    const m = new THREE.Vector3(), n0 = new THREE.Vector3(), tris = [];
    for (let i = 0; i < p.count; i += 3) {
      const t = [vert(i), vert(i + 1), vert(i + 2)];
      m.copy(t[0].at).add(t[1].at).add(t[2].at).normalize();
      let best = 0, d = -2;
      seeds.forEach((s, k) => { const q = s.dot(m); if (q > d) { d = q; best = k; } });
      t.forEach((v) => v.of.add(best));
      tris.push([best, t]);
    }
    // Pull the corners between two pieces onto the straight line between them, so cuts are clean...
    for (const v of verts.values()) if (v.of.size > 1) for (let n = 0; n < 4; n++) { const of = [...v.of]; for (let i = 0; i < of.length; i++) for (let j = i + 1; j < of.length; j++) { n0.copy(seeds[of[i]]).sub(seeds[of[j]]).normalize(); v.at.addScaledVector(n0, -v.at.dot(n0)); } v.at.normalize(); }
    // ...then bend the whole skin a little, so they are not ruler straight.
    for (const { at } of verts.values()) { m.set(Math.sin(at.y * 9 + at.z * 4), Math.sin(at.z * 8 + at.x * 5), Math.sin(at.x * 9 + at.y * 5)).multiplyScalar(0.028); at.add(m).normalize(); }
    for (const [k, t] of tris) faces[k].push(t.map((v) => v.at));
    return faces.filter((f) => f.length).map((list) => {
      const pos = [], nor = [];
      const put = (v, r, n) => { pos.push(v.x * r, v.y * r, v.z * r); nor.push(n.x, n.y, n.z); };
      const key = (v) => `${Math.round(v.x * 4000)},${Math.round(v.y * 4000)},${Math.round(v.z * 4000)}`;
      const edges = new Map(), dir = new THREE.Vector3();
      for (const [x, y, z] of list) {
        dir.add(x).add(y).add(z);
        put(x, r1, x); put(y, r1, y); put(z, r1, z);
        const nx = x.clone().negate(), ny = y.clone().negate(), nz = z.clone().negate();
        put(z, r0, nz); put(y, r0, ny); put(x, r0, nx);
        for (const [s, e] of [[x, y], [y, z], [z, x]]) {
          const back = `${key(e)}|${key(s)}`;
          if (edges.has(back)) edges.delete(back); else edges.set(`${key(s)}|${key(e)}`, [s, e]);
        }
      }
      const tops = pos.length / 3;
      const n = new THREE.Vector3();
      for (const [s, e] of edges.values()) {
        n.crossVectors(e.clone().sub(s), s).normalize().negate();
        put(s, r1, n); put(s, r0, n); put(e, r1, n);
        put(e, r1, n); put(s, r0, n); put(e, r0, n);
      }
      dir.normalize();
      const mid = dir.clone().multiplyScalar((r1 + r0) / 2);
      // how wide the piece is, for slicing
      const wide = Math.max(...list.map(([x]) => x.distanceTo(dir)));
      return { pos: new Float32Array(pos), nor: new Float32Array(nor), dir, mid, wide, tops };
    });
  };
  cut = [layer(13, N_SEEDS[0], LAYERS[0]), layer(7, N_SEEDS[1], LAYERS[1])];
  return cut;
}

let baker;
function bakeSkin(renderer, look) {
  baker ||= (() => {
    const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const mat = new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: SKIN_FRAG,
      uniforms: { uFace: { value: 0 }, uSkin: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() } }, depthTest: false,
    });
    scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
    return { scene, cam, mat };
  })();
  const rt = new THREE.WebGLCubeRenderTarget(512, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const u = baker.mat.uniforms;
  u.uSkin.value = SKINS[look.skin]; u.uA.value.set(look.a); u.uB.value.set(look.b);
  const old = renderer.getRenderTarget();
  for (let f = 0; f < 6; f++) { u.uFace.value = f; renderer.setRenderTarget(rt, f); renderer.render(baker.scene, baker.cam); }
  renderer.setRenderTarget(old);
  return rt;
}

/** The fruit paint: skin outside, then pith, then flesh with seeds, all from where the point sits in the whole fruit. */
export function fruitMaterial(look, shared) {
  const m = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonRamp() });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 home; varying vec3 vHome; uniform float uCrack, uBeat;
        #ifdef WHOLE
          attribute vec3 cell;
        #endif`)
      .replace('#include <begin_vertex>', `vHome = home; vec3 transformed = position;
        #ifdef WHOLE
          float along = dot(transformed, cell); float k = fract(sin(dot(cell, vec3(12.99, 78.23, 37.7))) * 4375.5);
          transformed = cell * along + (transformed - cell * along) * (1. - uCrack * .11);
          transformed += cell * uBeat * (k - .3) * .05;
        #endif`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vHome; uniform samplerCube uSkinMap; uniform vec3 uPith, uFlesh, uSeed, uCore; uniform float uRot; ${NOISE}`)
      .replace('#include <color_fragment>', `
        float rr = length(vHome); vec3 dir = vHome / max(rr, .001);
        vec3 skin = textureCube(uSkinMap, dir).rgb; skin *= skin;
        skin = mix(skin, vec3(.42,.47,.33), uRot * smoothstep(.56,.66,vnoise(dir*4.2)+.12*vnoise(dir*17.)));
        if (rr > .985) diffuseColor.rgb = skin;
        else {
          vec3 flesh = mix(uFlesh, uFlesh * 1.12, vnoise(vHome * 22.));
          vec2 w = cells(vec3(dir * 6.5 + floor(rr * 5.)));
          float ring = smoothstep(.3,.4,rr) * (1. - smoothstep(.76,.82,rr));
          flesh = mix(uSeed, flesh, mix(1., smoothstep(.13,.19,w.x), ring));
          vec3 c = mix(flesh, uPith, smoothstep(.85,.9,rr));
          c = mix(c, uCore, 1. - smoothstep(.36,.42,rr));
          diffuseColor.rgb = mix(c, skin * .82, smoothstep(.955,.965,rr));
        }`);
  };
  return m;
}

export class Planet {
  constructor(renderer) {
    this.renderer = renderer;
    this.group = new THREE.Group();
    this.shared = {
      uSkinMap: { value: null }, uPith: { value: new THREE.Color() }, uFlesh: { value: new THREE.Color() }, uSeed: { value: new THREE.Color() }, uCore: { value: new THREE.Color() },
      uCrack: { value: 0 }, uBeat: { value: 0 }, uRot: { value: 0 },
    };
    const [outer] = cutBall();
    // The whole planet in one draw, for the heist.
    const total = outer.reduce((s, c) => s + c.pos.length, 0);
    const pos = new Float32Array(total), nor = new Float32Array(total), cell = new Float32Array(total);
    let o = 0;
    for (const c of outer) { pos.set(c.pos, o); nor.set(c.nor, o); for (let i = 0; i < c.pos.length; i += 3) cell.set([c.dir.x, c.dir.y, c.dir.z], o + i); o += c.pos.length; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('home', new THREE.BufferAttribute(pos, 3)); g.setAttribute('cell', new THREE.BufferAttribute(cell, 3));
    this.mat = fruitMaterial(null, this.shared);
    const whole = fruitMaterial(null, this.shared);
    whole.defines = { WHOLE: 1 };
    whole.customProgramCacheKey = () => 'whole';
    this.mat.customProgramCacheKey = () => 'piece';
    this.whole = new THREE.Mesh(g, whole);
    this.whole.receiveShadow = true;
    this.glow = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 6), new THREE.MeshBasicMaterial());
    this.group.add(this.whole, this.glow);
  }

  dress(look, rotten = 0) {
    if (this.look !== look) {
      this.map?.dispose();
      this.map = bakeSkin(this.renderer, look);
      this.shared.uSkinMap.value = this.map.texture;
      this.look = look;
      for (const [u, k] of [['uPith', 'pith'], ['uFlesh', 'flesh'], ['uSeed', 'seed'], ['uCore', 'core']]) this.shared[u].value.set(look[k]);
      this.glow.material.color.set(look.flesh).lerp(new THREE.Color('#fff7d8'), 0.45);
    }
    this.R = look.R;
    this.group.scale.setScalar(look.R);
    this.group.visible = true;
    this.shared.uCrack.value = 0;
    this.shared.uBeat.value = 0;
    this.shared.uRot.value = rotten;
  }
}
