// Light and air for every hour of the day.
import * as THREE from 'three';
import { TAU, lerp, seeded, col } from './kit.js';

// hour, top of the sky, middle, horizon (also the mist), sun colour, sun strength, light from above, light from below, their strength, stars, sun angle
const HOURS = [
  [0, '#0c1238', '#232a63', '#4a4a8c', '#e2dcff', 1.7, '#8d92dc', '#54406e', 1.6, 1, 0.9],
  [4.5, '#141a48', '#3a3a78', '#7a6296', '#e2dcff', 1.6, '#8f94dc', '#574370', 1.55, 0.9, 0.7],
  [6, '#5a78c8', '#f3a98f', '#ffd9b0', '#ffc08a', 2.2, '#c8c8f0', '#a8806a', 1.7, 0.1, 0.32],
  [8.5, '#3f97e2', '#92d2f3', '#d3f0ee', '#fff0cf', 2.7, '#d6ecff', '#9db06a', 1.6, 0, 0.75],
  [13, '#2f8ae0', '#7cc8f4', '#c6ebf4', '#fff7e3', 2.8, '#dcf0ff', '#a3b86c', 1.6, 0, 1.05],
  [16.5, '#468dd8', '#a9d3ea', '#ffe9bd', '#ffe2ac', 2.8, '#d9e6fa', '#b3a566', 1.55, 0, 0.62],
  [18.2, '#5b5fb8', '#f58f7c', '#ffcf8f', '#ff9d5c', 2.5, '#c3b4e6', '#a86f5c', 1.65, 0.05, 0.25],
  [19.5, '#262a6b', '#7b4d92', '#c9779a', '#dcc6ff', 1.6, '#9488d6', '#5a4270', 1.55, 0.6, 0.6],
  [20.6, '#111848', '#2a2f6c', '#5a5296', '#e2dcff', 1.7, '#8d92dc', '#54406e', 1.6, 0.95, 0.75],
  [24, '#0c1238', '#232a63', '#4a4a8c', '#e2dcff', 1.7, '#8d92dc', '#54406e', 1.6, 1, 0.9],
];

export class Sky {
  constructor(scene, shadow = 2048) {
    this.scene = scene;
    this.uniforms = { top: { value: col('#fff') }, mid: { value: col('#fff') }, low: { value: col('#fff') }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: col('#fff') }, night: { value: 0 }, haze: { value: 0 } };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: this.uniforms,
      vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 top,mid,low,sunDir,sunCol; uniform float night,haze; varying vec3 d;
        void main(){ vec3 n=normalize(d); float h=n.y; vec3 c=mix(low,mid,smoothstep(.0,.2,h)); c=mix(c,top,smoothstep(.1,.6,h));
          float s=max(0.,dot(n,sunDir)); float disc=smoothstep(mix(.9988,.9993,night),mix(.999,.9995,night),s);
          c+=sunCol*(pow(s,9.)*.16+pow(s,70.)*.28)*(1.-night*.6)*smoothstep(0.,.14,h); c=mix(c,mix(vec3(1.,.97,.86),vec3(.98,.97,.88),night),disc);
          c=mix(c,low,haze*(1.-disc*.4)); gl_FragColor=vec4(c,1.); // no tone mapping: the mist on the ground is added after it, and both must match at the horizon 
          #include <colorspace_fragment>
        }` }));
    this.dome.renderOrder = -10; this.dome.frustumCulled = false;
    const r = seeded(4), pos = [], size = [];
    for (let i = 0; i < 900; i++) { const a = r() * TAU, y = r() * 0.98 + 0.02, h = Math.sqrt(1 - y * y); pos.push(Math.cos(a) * h * 170, y * 170, Math.sin(a) * h * 170); size.push(r()); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('s', new THREE.Float32BufferAttribute(size, 1));
    this.starU = { on: { value: 0 }, time: { value: 0 }, px: { value: 1 } };
    this.stars = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.starU,
      vertexShader: 'attribute float s; uniform float time,px; varying float a; void main(){ a=.35+.65*s*(.7+.3*sin(time*(1.+s*2.)+s*90.)); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=px*(1.2+s*s*2.6); }',
      fragmentShader: 'uniform float on; varying float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(1.,.98,.92,a*on*smoothstep(.5,.2,d)); }' }));
    this.stars.renderOrder = -9; this.stars.frustumCulled = false;
    this.sun = new THREE.DirectionalLight('#fff', 3); this.sun.castShadow = true; this.sun.shadow.mapSize.set(shadow, shadow); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.03;
    this.hemi = new THREE.HemisphereLight('#fff', '#888', 1.8);
    this.rim = new THREE.DirectionalLight('#cfe2ff', 0.7);
    scene.fog = new THREE.Fog('#fff', 10, 70);
    scene.add(this.dome, this.stars, this.sun, this.sun.target, this.hemi, this.rim, this.rim.target);
    this.night = 0;
  }
  // `face` is the direction the camera looks from, so the light always falls nicely on the snail.
  setHour(hour, face = 0, look = face) {
    let i = 0; while (i < HOURS.length - 2 && hour >= HOURS[i + 1][0]) i++;
    const a = HOURS[i], b = HOURS[i + 1], t = (hour - a[0]) / (b[0] - a[0]), c = k => col(a[k]).lerp(col(b[k]), t), n = k => lerp(a[k], b[k], t), u = this.uniforms;
    u.top.value.copy(c(1)); u.mid.value.copy(c(2)); u.low.value.copy(c(3)); u.sunCol.value.copy(c(4)); this.night = n(9); u.night.value = this.night > 0.5 ? 1 : 0;
    this.scene.fog.color.copy(u.low.value);
    this.sun.color.copy(c(4)); this.sun.intensity = n(5); this.hemi.color.copy(c(6)); this.hemi.groundColor.copy(c(7)); this.hemi.intensity = n(8);
    this.starU.on.value = this.night; this.elev = n(10); this.aim(face, look);
  }
  aim(face, look) {
    const a = face + 0.75, e = this.elev;
    this.dir = new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
    const s = look + Math.PI * 1.033, up = this.night > 0.5 || e < 0.35 ? 0.1 : e * 0.42; // where the sun or moon can be seen in the sky
    this.uniforms.sunDir.value.set(Math.cos(s) * Math.cos(up), Math.sin(up), Math.sin(s) * Math.cos(up));
  }
  follow(point, size, camera, time) {
    this.dome.position.copy(camera.position); this.stars.position.copy(camera.position); this.starU.time.value = time;
    this.sun.target.position.copy(point); this.sun.position.copy(point).addScaledVector(this.dir, 40);
    this.rim.target.position.copy(point); this.rim.position.copy(point).addScaledVector(this.dir, -20); this.rim.position.y = point.y + 14;
    const c = this.sun.shadow.camera;
    if (Math.abs(c.right - size) > 0.01) { c.left = c.bottom = -size; c.right = c.top = size; c.near = 1; c.far = 90; c.updateProjectionMatrix(); }
  }
}
