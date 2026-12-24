// Small geometry kit for the moving things of this folder (bikes and rider): tubes, lofts, rings, soft boxes, all in one mesh per rigid part.
// Local axes everywhere here: +z = forward, +y = up, +x = the rider's LEFT.
import * as THREE from 'three';
import { patch } from '../uniforms.js';
/** Surface kinds: metal and rough 0..1, glow = lit at night (1 white lamp, .5 red lamp), flap = moves in the airstream, pat = drawn pattern (see bikeMaterial). */
export const MAT = {
  paint: { metal: .15, rough: .32 }, matt: { rough: .62 }, chrome: { metal: .95, rough: .18 }, steel: { metal: .7, rough: .42 }, dark: { metal: .35, rough: .5 }, rubber: { rough: .92 }, leather: { rough: .48 }, plastic: { rough: .45 },
  cloth: { rough: .95 }, skin: { rough: .62 }, hair: { rough: .7 }, wood: { rough: .7 }, weave: { rough: .85, pat: 4 }, leaf: { rough: .7 }, lamp: { rough: .15, glow: 1 }, tail: { rough: .25, glow: .5 }, shell: { metal: .05, rough: .22 }, glass: { metal: .6, rough: .06 },
};
const C = new THREE.Color(), V = THREE.Vector3, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(a[0], a[1], a[2]), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export class Part {
  constructor(skinned = false) { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.aux = []; this.ex = []; this.idx = []; this.si = skinned ? [] : null; this.sw = []; this.use(0xffffff, 'matt'); this.bone = [0, 0, 1]; this.mir = false; }
  /** Colour (sRGB hex) and surface for everything that follows. `more` overrides single values, e.g. { flap: 1 }. */
  use(color, mat = 'matt', more) { const m = { metal: 0, rough: .6, glow: 0, flap: 0, pat: 0, ...MAT[mat], ...more }; C.set(color); this.c = [C.r, C.g, C.b]; this.a = [m.glow, m.metal, m.rough, 1]; this.x = [m.flap, m.pat]; return this; }
  _v(p, n, u, v, b, flap) { const s = this.mir ? -1 : 1; this.pos.push(p[0] * s, p[1], p[2]); this.nor.push(n[0] * s, n[1], n[2]); this.uv.push(u, v); this.col.push(...this.c); this.aux.push(...this.a); this.ex.push(flap ?? this.x[0], this.x[1]); if (this.si) { b ||= this.bone; this.si.push(b[0], b[1], 0, 0); this.sw.push(b[2], 1 - b[2], 0, 0); } return this.pos.length / 3 - 1; }
  _f(a, b, c) { this.mir ? this.idx.push(a, c, b) : this.idx.push(a, b, c); }
  /** Surface from a function P(i, j) with i = 0..nu around and j = 0..nv along. wrap: row i = nu meets row 0. Smooth normals, outside found by itself for closed shapes (inside = face the other way). */
  grid(nu, nv, P, { wrap = true, flip, inside, bone, flap, uvs } = {}) {
    const g = []; for (let j = 0; j <= nv; j++) { const r = []; for (let i = 0; i <= nu; i++) r.push(wrap && i === nu ? r[0] : P(i, j)); g.push(r); }
    if (flip === undefined) { let v = 0; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = g[j][i], b = g[j][i + 1], c = g[j + 1][i + 1], d = g[j + 1][i], o = g[0][0], q = (a, b, c) => { const n = cross(sub(b, o), sub(c, o)), p = sub(a, o); return p[0] * n[0] + p[1] * n[1] + p[2] * n[2]; }; v += q(a, b, c) + q(a, c, d); } flip = inside ? v > 0 : v < 0; }
    const id = []; let L = 0; for (let j = 0; j <= nv; j++) { const row = []; let U = 0; if (j) L += len(sub(g[j][0], g[j - 1][0])); for (let i = 0; i <= nu; i++) {
      const iu = wrap ? (i + 1) % nu : Math.min(nu, i + 1), il = wrap ? (i - 1 + nu) % nu : Math.max(0, i - 1); let n = [0, 0, 0]; for (const [ja, jb] of [[Math.max(0, j - 1), Math.min(nv, j + 1)], [Math.min(nv, j + 1), Math.min(nv, j + 2)], [Math.max(0, j - 2), Math.max(0, j - 1)]]) { const jj = Math.min(nv, Math.max(0, j + (j === 0 ? 1 : j === nv ? -1 : 0))), du = sub(g[j][iu], g[j][il]), use = len(du) > 1e-6 ? du : sub(g[jj][iu], g[jj][il]); n = cross(use, sub(g[jb][i], g[ja][i])); if (len(n) > 1e-12) break; }
      n = norm(n); if (flip) n = [-n[0], -n[1], -n[2]]; if (i) U += len(sub(g[j][i], g[j][i - 1])); row.push(this._v(g[j][i], n, ...(uvs ? uvs(i, j) : [U, L]), bone?.(i, j), flap?.(i, j))); } id.push(row); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = id[j][i], b = id[j][i + 1], c = id[j + 1][i + 1], d = id[j + 1][i]; if (flip) { this._f(a, c, b); this._f(a, d, c); } else { this._f(a, b, c); this._f(a, c, d); } } return this;
  }
  /** Tube along points. r = number or function(t 0..1, k). smooth = points per span of a curved path (0 = straight pieces). */
  tube(pts, r, { seg = 7, smooth = 0, caps = true, flat = 1, bone, up } = {}) {
    let p = pts; if (smooth) { smooth = Math.min(smooth, 4); const c = new THREE.CatmullRomCurve3(pts.map(q => new V(...q)), false, 'centripetal'); p = c.getPoints((pts.length - 1) * smooth).map(q => [q.x, q.y, q.z]); }
    const n = p.length, R = typeof r === 'function' ? r : () => r, D = []; let tot = 0; const S = [0]; for (let k = 1; k < n; k++) S.push(tot += len(sub(p[k], p[k - 1])));
    let N = null; const F = p.map((q, k) => { const t = norm(sub(p[Math.min(n - 1, k + 1)], p[Math.max(0, k - 1)])); if (!N) { N = up || (Math.abs(t[1]) > .9 ? [0, 0, 1] : [0, 1, 0]); } const d = N[0] * t[0] + N[1] * t[1] + N[2] * t[2]; N = norm([N[0] - t[0] * d, N[1] - t[1] * d, N[2] - t[2] * d]); return [N, cross(t, N)]; });
    const e = caps ? 1 : 0; return this.grid(seg, n - 1 + e * 2, (i, j) => { const k = Math.min(n - 1, Math.max(0, j - e)), end = caps && (j === 0 || j === n + 1), a = i / seg * Math.PI * 2, rr = end ? 0 : R(S[k] / (tot || 1), k), c = Math.cos(a) * rr * flat, s = Math.sin(a) * rr, [A, B] = F[k]; return [p[k][0] + A[0] * c + B[0] * s, p[k][1] + A[1] * c + B[1] * s, p[k][2] + A[2] * c + B[2] * s]; }, { flip: false, bone: bone && ((i, j) => bone(S[Math.min(n - 1, Math.max(0, j - e))] / (tot || 1))) });
  }
  /** Profile [[radius, along], ...] spun around an axis through c (default: the wheel axis x). */
  spin(c, prof, seg = 16, ax = 'x', a0 = 0, a1 = Math.PI * 2) { const full = a1 - a0 > 6.28; return this.grid(seg, prof.length - 1, (i, j) => { const a = a0 + (a1 - a0) * i / seg, [r, h] = prof[j], s = Math.sin(a) * r, q = Math.cos(a) * r; return ax === 'x' ? [c[0] + h, c[1] + q, c[2] + s] : ax === 'y' ? [c[0] + s, c[1] + h, c[2] + q] : [c[0] + s, c[1] + q, c[2] + h]; }, { wrap: full }); }
  /** Soft box or ball: centre, half sizes, e = 1 round .. .2 boxy. rot = [rx, ry, rz]. shape(p) may bend it. */
  soft(c, h, { e = 1, e2 = e, seg = 12, rows = 8, rot, shape, bone } = {}) {
    const w = (v, k) => Math.sign(v) * Math.abs(v) ** k, q = rot && new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), t = new V();
    return this.grid(seg, rows, (i, j) => { const a = i / seg * Math.PI * 2, b = (j / rows - .5) * Math.PI, k = w(Math.cos(b), e); let p = [w(Math.cos(a), e2) * k * h[0], w(Math.sin(b), e) * h[1], w(Math.sin(a), e2) * k * h[2]]; if (shape) p = shape(p); if (q) { t.set(...p).applyQuaternion(q); p = [t.x, t.y, t.z]; } return [p[0] + c[0], p[1] + c[1], p[2] + c[2]]; }, { bone: bone && (() => bone) });
  }
  /** Hard box between two points (long axis), width w sideways and height h. open = leave out the underside. */
  bar(a, b, w, h, up = [0, 1, 0], open = false) { const t = norm(sub(b, a)), s = norm(cross(up, t)), n = cross(t, s), k = (p, i, j) => [p[0] + s[0] * w / 2 * i + n[0] * h / 2 * j, p[1] + s[1] * w / 2 * i + n[1] * h / 2 * j, p[2] + s[2] * w / 2 * i + n[2] * h / 2 * j]; const P = [k(a, -1, -1), k(a, 1, -1), k(a, 1, 1), k(a, -1, 1), k(b, -1, -1), k(b, 1, -1), k(b, 1, 1), k(b, -1, 1)]; for (const [i, j, l, m] of [[0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0], [0, 1, 2, 3], [4, 7, 6, 5]].slice(open ? 1 : 0)) this.quad(P[i], P[m], P[l], P[j]); return this; }
  /** Flat face, corners counter-clockwise from outside. */
  quad(a, b, c, d) { let n = norm(cross(sub(b, a), sub(c, a))); const w = len(sub(b, a)), h = len(sub(d, a)), i = [this._v(a, n, 0, 0), this._v(b, n, w, 0), this._v(c, n, w, h), this._v(d, n, 0, h)]; this._f(i[0], i[1], i[2]); this._f(i[0], i[2], i[3]); return this; }
  /** Run fn twice, the second time mirrored to the right side. */
  both(fn) { fn(1); this.mir = true; fn(-1); this.mir = false; return this; }
  get tris() { return this.idx.length / 3; }
  /** Drops triangles without any area (they come from the poles of round shapes) and gives a sound normal to points that have none. */
  _trim() {
    const P = this.pos, N = this.nor, I = this.idx, q = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], out = []; for (let k = 0; k < I.length; k += 3) { const a = q(I[k]), n = cross(sub(q(I[k + 1]), a), sub(q(I[k + 2]), a)), l = len(n); if (l < 1e-10) continue; out.push(I[k], I[k + 1], I[k + 2]); for (const i of [I[k], I[k + 1], I[k + 2]]) if (Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) < .5) for (let j = 0; j < 3; j++) N[i * 3 + j] = n[j] / l; } this.idx = out;
  }
  /** moving = true for cloth that gets new points every frame. */
  geometry(origin, moving) {
    if (!moving) this._trim();
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n); if (origin) for (let i = 0; i < this.pos.length; i += 3) { this.pos[i] -= origin[0]; this.pos[i + 1] -= origin[1]; this.pos[i + 2] -= origin[2]; }
    g.setAttribute('position', f(this.pos, 3)); g.setAttribute('normal', f(this.nor, 3)); g.setAttribute('uv', f(this.uv, 2)); g.setAttribute('color', f(this.col, 3)); g.setAttribute('aux', f(this.aux, 4)); g.setAttribute('ex', f(this.ex, 2)); if (this.si) { g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', f(this.sw, 4)); } g.setIndex(this.idx); return g;
  }
}
/** The one material of bike and rider. Patterns (ex.y): 1 poleng check, 2 woven endek cloth, 3 lace, 4 basket weave, 5 thin stripes, 6 knurled rubber. */
export const airstream = { uAir: { value: 0 }, uRefl: { value: 1 } };
export function bikeMaterial(extra = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, ...extra });
  return patch(m, `rider${extra.side || 0}${extra.transparent ? 't' : ''}`, {
    vertexPars: 'attribute vec2 ex;varying vec2 vEx;varying vec2 vPuv;',
    vertex: 'vEx=ex;vPuv=uv;transformed+=objectNormal*ex.x*uAir*(.016+.010*sin(uTime*23.+position.y*31.+position.x*17.)+.006*sin(uTime*37.+position.x*50.));',
    fragmentPars: 'varying vec2 vEx;varying vec2 vPuv;float rh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    color: `float rPat=floor(vEx.y+.5);float rBump=0.;
      if(rPat==1.){vec2 q=floor(vPuv/.045);float k=mod(q.x+q.y,2.),g=mod(q.x,2.);diffuseColor.rgb=mix(vec3(.75),vec3(.02),k);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.22),step(k,.5)*g);}
      else if(rPat==2.){vec2 q=vPuv/vec2(.11,.09);q.x+=step(1.,mod(q.y,2.))*.5;vec2 f=abs(fract(q)-.5);float d=f.x+f.y+.05*sin(vPuv.y*420.);float fw=fwidth(d)+.02;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.56,.16),(1.-smoothstep(.0,fw,abs(d-.36)-.03))*.8+(1.-smoothstep(0.,fw,d-.12))*.8);}
      else if(rPat==3.){vec2 q=vPuv/.021;vec2 f=fract(q)-.5;float d=length(f);diffuseColor.rgb*=mix(.72,1.12,smoothstep(.16,.3,d));}
      else if(rPat==4.){vec2 q=vPuv/vec2(.021,.0095);float o=mod(floor(q.y),2.),fx=fract(q.x+o*.5),fy=fract(q.y);float over=sin(fx*3.1416),e=sin(fy*3.1416);float fw=clamp(1.6-fwidth(q.y)*2.2,0.,1.);diffuseColor.rgb*=mix(.72,mix(.3,1.18,pow(e,.6)*(.42+.58*over)),fw)*(.9+.2*rh(floor(q+vec2(o*.5,0.))));}
      else if(rPat==5.){diffuseColor.rgb*=mix(1.,.72,step(.5,fract(vPuv.y/.03)));}
      else if(rPat==6.){vec2 f=abs(fract(vPuv/.008)-.5);diffuseColor.rgb*=mix(.6,1.15,smoothstep(.1,.4,f.x+f.y));}`,
    rough: 'roughnessFactor=vAux.z;roughnessFactor=mix(roughnessFactor,roughnessFactor*.55,uWet*.6);',
    normal: 'metalnessFactor=vAux.y*.75;',
    // a cheap sky and street reflection, so chrome and paint shine even without an environment map; lamps glow
    emissive: `vec3 rV=normalize(cameraPosition-vWorldR),rN=normalize((vec4(normal,0.)*viewMatrix).xyz),rR=reflect(-rV,rN);float rF=pow(1.-clamp(dot(rV,rN),0.,1.),4.);
      vec3 rS=mix(vec3(.16,.14,.11),mix(vec3(.75,.8,.82),vec3(.3,.5,.75),smoothstep(.15,.9,rR.y)),smoothstep(-.12,.1,rR.y))*(1.-.94*uNight)*uRefl;
      totalEmissiveRadiance+=rS*(vAux.y*.62*diffuseColor.rgb+(1.-vAux.z)*rF*.22)*smoothstep(.75,.15,vAux.z);
      if(vAux.x>.75)totalEmissiveRadiance+=vec3(1.,.86,.6)*(.25+7.*uNight);else if(vAux.x>.25)totalEmissiveRadiance+=vec3(1.,.03,.01)*(.12+3.5*uNight);`,
  }, airstream);
}
/** patch() works out vWorld before skinning; this adds the finished position for reflections. Call once per material after patch. */
export function finish(m) { const f = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { f(sh, r); sh.vertexShader = sh.vertexShader.replace('varying vec2 vPuv;', 'varying vec2 vPuv;varying vec3 vWorldR;').replace('#include <project_vertex>', '#include <project_vertex>\nvWorldR=(modelMatrix*vec4(transformed,1.)).xyz;'); sh.fragmentShader = sh.fragmentShader.replace('varying vec2 vPuv;', 'varying vec2 vPuv;varying vec3 vWorldR;'); }; return m; }
export { len, norm, sub, cross };
