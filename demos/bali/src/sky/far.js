// The real horizon: all of Bali within 38 km, from data/far.bin.gz, with a hole where the detailed tiles are. Gunung Agung, Abang, Batur and Batukaru
// stand where they really stand. Drawn after the near world in the last tenth of the depth range, so it can never cover it or flicker with it.
import * as THREE from 'three'; import { fetchPack } from '../world.js'; import { SKYVIEW } from './dome.js'; import { AIR } from './chunks.js';
const EDGE = 38500, HOLE = [-2400, -2400, 2000, 3200]; // the hole, snapped to the 400 m grid; a ring joins it to the tile area
export async function makeFar(W, uniforms, skirt = 26) {
  const buf = await fetchPack(new URL('../../data/far.bin.gz', import.meta.url).href), dv = new DataView(buf), [x0, z0, S, nx, nz, base] = [4, 8, 12, 16, 20, 24].map(o => dv.getInt32(o, true)), H = new Int16Array(buf, 28, nx * nz);
  const at = (i, j) => H[Math.min(nz - 1, Math.max(0, j)) * nx + Math.min(nx - 1, Math.max(0, i))], hAt = (x, z) => { const u = (x - x0) / S, v = (z - z0) / S, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; };
  const pos = [], nor = [], idx = [], id = new Map(), push = (x, y, z, n) => { pos.push(x, y, z); nor.push(n[0], n[1], n[2]); return pos.length / 3 - 1; };
  const nrm = (x, z, e = 400) => { const a = (Math.max(0, hAt(x + e, z)) - Math.max(0, hAt(x - e, z))) / (2 * e), b = (Math.max(0, hAt(x, z + e)) - Math.max(0, hAt(x, z - e))) / (2 * e), l = 1 / Math.hypot(a, 1, b); return [-a * l, l, -b * l]; };
  const vert = (i, j) => { const k = j * nx + i; let v = id.get(k); if (v === undefined) { const x = x0 + i * S, z = z0 + j * S; id.set(k, v = push(x, at(i, j) - base, z, nrm(x, z))); } return v; };
  for (let j = 0; j + 1 < nz; j++) for (let i = 0; i + 1 < nx; i++) { const x = x0 + i * S, z = z0 + j * S; if (Math.hypot(x + S / 2, z + S / 2) > EDGE || (x >= HOLE[0] && x < HOLE[2] && z >= HOLE[1] && z < HOLE[3])) continue; if (at(i, j) <= 0 && at(i + 1, j) <= 0 && at(i, j + 1) <= 0 && at(i + 1, j + 1) <= 0) continue; const a = vert(i, j), b = vert(i + 1, j), c = vert(i, j + 1), d = vert(i + 1, j + 1);
    if (Math.abs(at(i, j) - at(i + 1, j + 1)) > Math.abs(at(i + 1, j) - at(i, j + 1))) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b); }
  // the ring between the tiles and the wide grid: heights start as the exact ground at the tile edge
  const ring = [], A = [W.x0, W.z0, W.x1, W.z1], side = [[0, 1, 2, 1], [2, 1, 2, 3], [2, 3, 0, 3], [0, 3, 0, 1]], n = 72;
  for (const [a, b, c, d] of side) for (let k = 0; k < n; k++) { const t = k / n, ix = A[a] + (A[c] - A[a]) * t, iz = A[b] + (A[d] - A[b]) * t, ox = HOLE[a] + (HOLE[c] - HOLE[a]) * t, oz = HOLE[b] + (HOLE[d] - HOLE[b]) * t; ring.push([ix, iz, ox, oz]); }
  const rows = [-1, 0, .12, .3, .5, .75, 1], R = ring.map(([ix, iz, ox, oz]) => rows.map(f => { const l = Math.hypot(ox - ix, oz - iz) || 1, x = f < 0 ? ix - (ox - ix) / l * skirt : ix + (ox - ix) * f, z = f < 0 ? iz - (oz - iz) / l * skirt : iz + (oz - iz) * f, w = f <= 0 ? 0 : f * f * (3 - 2 * f), y = W.heightAt(ix, iz) * (1 - w) + (hAt(x, z) - base) * w - (f < 0 ? 8 : 0); return push(x, y, z, nrm(x, z)); }));
  for (let k = 0; k < R.length; k++) { const p = R[k], q = R[(k + 1) % R.length]; for (let r = 0; r + 1 < rows.length; r++) idx.push(p[r], q[r], p[r + 1], q[r], q[r + 1], p[r + 1]); }
  // ground height outside the tiles, the same way the ring and the wide grid run
  const yAt = (x, z) => { for (let q = 0; q < 2; q++) for (const [i, o] of [[A[q], HOLE[q]], [A[q + 2], HOLE[q + 2]]]) { const f = ((q ? z : x) - i) / (o - i); if (f < 0 || f > 1) continue; const p = 1 - q, a = A[p] * (1 - f) + HOLE[p] * f, b = A[p + 2] * (1 - f) + HOLE[p + 2] * f, t = ((q ? x : z) - a) / (b - a); if (t < 0 || t > 1) continue; const e = A[p] + (A[p + 2] - A[p]) * t, w = f * f * (3 - 2 * f); return (q ? W.heightAt(e, i) : W.heightAt(i, e)) * (1 - w) + (hAt(x, z) - base) * w; } return hAt(x, z) - base; };
  const land = new THREE.BufferGeometry(); land.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); land.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3)); land.setIndex(pos.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
  // sea: a wide flat ring at sea level
  const sp = [], si = [], sr = [6000, 12000, 18000, 24000, 30000, 35000, 39500]; sr.forEach((r, i) => { for (let k = 0; k <= 64; k++) { const a = k / 64 * Math.PI * 2; sp.push(Math.cos(a) * r, -base, Math.sin(a) * r); if (i && k) { const o = i * 65 + k; si.push(o - 66, o - 65, o - 1, o - 65, o, o - 1); } } });
  const sea = new THREE.BufferGeometry(); sea.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sp), 3)); sea.setIndex(si);
  const u = { ...uniforms, uAtm: { value: THREE.UniformsLib.fog.uAtm.value }, uMistMap: THREE.UniformsLib.fog.uMistMap, uSunE: { value: new THREE.Vector3() }, uSkyE: { value: new THREE.Vector3() }, uBounce: { value: new THREE.Vector3() }, uTown: { value: 0 } };
  const vs = seaV => `varying vec3 vW,vN;varying float vH;void main(){vec3 p=(modelMatrix*vec4(position,1.)).xyz;vH=p.y+${base}.;vec2 d=p.xz-cameraPosition.xz;p.y-=dot(d,d)/14866000.;vW=p-cameraPosition;${seaV ? 'vN=vec3(0,1,0);' : 'vN=normal;'}vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;
    gl_Position.z=(gl_Position.w*(60000.+12.)-2.*60000.*12.)/(60000.-12.);}`; // own depth range: 12 m to 60 km
  const fs = isSea => `varying vec3 vW,vN;varying float vH;uniform vec3 uSunE,uSkyE,uBounce;uniform float uTown;${SKYVIEW}${AIR}
    vec4 nz(vec2 p){return textureLod(uNoise,vec3(p,.21),0.);}
    void main(){float d=length(vW);vec3 v=vW/d,P=cameraPosition+vW,col;
    ${isSea ? `vec2 w=(nz(P.xz/900.+uTimeS*.0015).ag-.5)*.10+(nz(P.zx/170.-uTimeS*.006).ag-.5)*.16;vec3 n=normalize(vec3(w.x,1.,w.y)*vec3(1.-smoothstep(3e3,3e4,d)*.75,1.,1.-smoothstep(3e3,3e4,d)*.75)),r=reflect(v,n);r.y=abs(r.y);float f=.02+.98*pow(1.-max(dot(-v,n),0.),5.);
      col=mix(vec3(.010,.050,.062)*(uSunE*max(uLit.y,0.)+uSkyE)/3.1416*1.6,clearSky(r),min(f,.75));vec3 h=normalize(uLit-v);col+=uSunE*pow(max(dot(n,h),0.),220.)*2.2;` : `
      if(vH<=0.)discard;vec4 a=nz(P.xz/5200.),b=nz(P.zx/1150.+.3),c=nz(P.xz/260.+.6),e=nz(P.zx/70.);vec3 N=normalize(vN+vec3(b.a-.5,0.,b.g-.5)*.35+vec3(c.a-.5,0.,c.g-.5)*.22*(1.-smoothstep(2e3,2e4,d)));
      float up=smoothstep(550.,1100.,vH+(a.b-.5)*500.),steep=smoothstep(.10,.32,1.-vN.y),wood=clamp(max(max(up,steep*1.2),smoothstep(.50,.60,a.b*.45+b.b*.55)),0.,1.);
      // ravines run from the mountains down to the south coast, with jungle on their sides
      vec2 rv=vec2(P.x*.94+P.z*.10+(b.a-.5)*420.,P.z*.32);float rav=smoothstep(.55,.70,nz(rv/2300.).b*.62+nz(rv/760.+.4).b*.38)*(1.-up);wood=max(wood,rav);
      float hi=1.-smoothstep(3e3,1.1e4,d),clump=smoothstep(.50,.62,nz(P.xz/330.+.8).a*.6+c.b*.4);wood=max(wood,clump*.8);
      vec3 field=mix(vec3(.085,.135,.026),vec3(.155,.175,.050),smoothstep(.35,.65,b.g*.6+c.b*.4)),tree=mix(vec3(.018,.040,.011),vec3(.055,.095,.024),mix(.5,smoothstep(.3,.7,e.a*.5+nz(P.xz/37.).g*.5),hi)*.7+c.a*.3);
      col=mix(field*(.8+.4*c.a),tree,wood*(.82+.3*e.a));float vil=smoothstep(.50,.60,c.b*.35+b.a*.65)*(1.-up)*(1.-steep)*(1.-rav)*mix(.5,smoothstep(.44,.52,nz(P.zx/47.+.1).a*.6+e.g*.4),hi);col=mix(col,vec3(.215,.098,.055)*(.7+.6*e.a),vil*.75);
      col=mix(col,mix(vec3(.115,.098,.08),vec3(.17,.15,.125),b.g),smoothstep(2050.,2650.,vH+(b.b-.5)*700.));
      float nl=max(dot(N,uLit),0.);col*=(uSunE*nl+mix(uBounce,uSkyE,.5+.5*N.y))/3.1416;
      col+=vec3(1.,.62,.28)*uTown*step(.80,e.a*.5+nz(P.xz/31.).a*.5)*smoothstep(.45,.6,b.a)*(1.-up)*1.6;
      float mi=uAtm[2].w*(rav*.95+.25)*(1.-up)*min(1.,60./max(abs(vW.y),1.));col=mix(col,uAtm[4].rgb+uAtm[2].rgb*.3*max(dot(v,uLit),0.),min(.85,mi));`}
      vec3 T=airThrough(vW),far=sunAir(vec3(v.x,max(v.y,.012),v.z))+uNightSky*1.2;far=mix(far,uGrey*1.1,uGreyK*.94);vec3 add=mix(airColor(v),far,smoothstep(1500.,9000.,d));
      col=col*T+add*(1.-T);col=mix(far,col,smoothstep(38000.,33000.,d)*.999);vec4 cl=cloudShade(vec3(v.x,max(v.y,0.),v.z),far,d*.001);col=col*(1.-cl.a)+cl.rgb;
      gl_FragColor=vec4(col,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`;
  const mk = (g, isSea, order) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ name: isSea ? 'sea' : 'far land', uniforms: u, vertexShader: vs(isSea), fragmentShader: fs(isSea), side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = order; m.matrixAutoUpdate = false; m.raycast = () => {}; return m; };
  const group = new THREE.Group(); group.add(mk(land, false, 900), mk(sea, true, 901)); return { group, uniforms: u, tris: (idx.length + si.length) / 3, yAt };
}
