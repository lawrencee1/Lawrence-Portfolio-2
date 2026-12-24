// A tropical shower: slanting streaks that wrap around the camera, and small splashes on the real ground and bridge decks.
import * as THREE from 'three';
export function makeRain(ctx) {
  const low = ctx.quality.level === 'low', N = low ? 1200 : 4200, SN = low ? 90 : 260, U = ctx.U, Q = (n, attrs) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; for (const k in attrs) g.setAttribute(k, attrs[k]); return g; };
  const seed = new THREE.InstancedBufferAttribute(new Float32Array(N * 4).map(() => Math.random()), 4), mat = (vs, fs, u) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: U.uTime, uWind: U.uWind, uAmt: { value: 0 }, uCol: { value: new THREE.Vector3(1, 1, 1) }, ...u }, vertexShader: vs, fragmentShader: `${fs}\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
  const streak = new THREE.Mesh(Q(N, { seed }), mat(`attribute vec4 seed;varying float a;varying vec2 q;uniform float uTime,uAmt;uniform vec3 uWind;
    void main(){vec3 B=vec3(26.,17.,26.),f=vec3(uWind.x*uWind.y*3.6,-(10.5+seed.w*3.),uWind.z*uWind.y*3.6),p=seed.xyz*B+f*uTime;p=mod(p-cameraPosition+B*.5,B)-B*.5;float d=length(p.xz);vec3 up=normalize(f),v=normalize(p),s=normalize(cross(up,v));
      a=smoothstep(.6,2.,d)*smoothstep(13.,8.,d)*step(seed.w,uAmt*1.05)*(.5+.5*seed.x);q=position.xy;vec3 w=p-up*q.y*(.5+.45*seed.y)+s*q.x*(.0028+.0011*d);gl_Position=projectionMatrix*viewMatrix*vec4(w+cameraPosition,1.);}`,
    'varying float a;varying vec2 q;uniform vec3 uCol;void main(){float e=a*clamp(1.-q.x*q.x,.3,1.)*smoothstep(0.,.15,q.y)*smoothstep(1.,.5,q.y);gl_FragColor=vec4(uCol,e*.36);'));
  const at = new THREE.InstancedBufferAttribute(new Float32Array(SN * 4), 4); at.setUsage(THREE.DynamicDrawUsage); const life = new Float32Array(SN).map(() => Math.random() * .3);
  const splash = new THREE.Mesh(Q(SN, { at }), mat(`attribute vec4 at;varying vec2 q;varying float k;void main(){k=at.w;q=vec2(position.x,position.y*2.-1.);vec3 p=at.xyz+vec3(q.x,0.,q.y)*(.03+.13*k);p.y+=.015;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);gl_Position.z-=.0006*gl_Position.w;}`,
    'varying vec2 q;varying float k;uniform vec3 uCol;uniform float uAmt;void main(){float r=length(q),e=smoothstep(.55,.85,r)*smoothstep(1.,.88,r)+smoothstep(.3,.0,r)*(1.-k)*.8;gl_FragColor=vec4(uCol,e*(1.-k)*.55*uAmt);'));
  for (const m of [streak, splash]) { m.frustumCulled = false; m.renderOrder = 80; m.visible = false; ctx.scene.add(m); }
  return { update(dt, amt, light, cam, focus) {
    const on = amt > .02; streak.visible = splash.visible = on; if (!on) return; streak.material.uniforms.uAmt.value = splash.material.uniforms.uAmt.value = amt; streak.material.uniforms.uCol.value.copy(light).multiplyScalar(1.25); splash.material.uniforms.uCol.value.copy(light).multiplyScalar(1.1);
    const W = ctx.world, fx = -cam.matrixWorld.elements[8], fz = -cam.matrixWorld.elements[10], c = cam.position, near = c.y - W.heightAt(c.x, c.z) < 25; splash.visible = near; if (!near) return;
    for (let i = 0; i < SN; i++) { life[i] += dt / .28; if (life[i] < 1 && at.array[i * 4 + 1]) { at.array[i * 4 + 3] = life[i]; continue; } life[i] = ctx.shot ? Math.random() : 0; const a = Math.random() * 6.283, r = 1 + 11 * Math.sqrt(Math.random()), x = c.x + fx * 6 + Math.cos(a) * r, z = c.z + fz * 6 + Math.sin(a) * r; at.setXYZW(i, x, W.surfaceAt(x, z, c.y), z, life[i]); } at.needsUpdate = true;
  } };
}
