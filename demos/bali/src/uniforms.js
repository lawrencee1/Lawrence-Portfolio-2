// Shared shader values. Every material reads the same objects, so one write updates the whole scene.
import * as THREE from 'three';
export const U = {
  uTime: { value: 0 },                              // seconds
  uWind: { value: new THREE.Vector3(.8, .35, .5) }, // x,z direction, y... strength in .y
  uWet: { value: 0 },                               // 0 dry .. 1 soaked roads
  uNight: { value: 0 },                             // 0 day .. 1 night: lit windows and signs
  uSunDir: { value: new THREE.Vector3(.4, .8, .3).normalize() },
  uSunColor: { value: new THREE.Color(1, 1, 1) },
  uCam: { value: new THREE.Vector3() },
};
/** Add shared uniforms and GLSL snippets to a standard three.js material.
 *  patch(material, 'key', { vertexPars, vertex, fragmentPars, color, normal, rough, emissive }, extraUniforms)
 *  - vertex runs after `transformed` is set (you may move it). For instanced props use instanceMatrix to get the world position.
 *  - color runs after map and vertex colour: change diffuseColor. rough: change roughnessFactor. normal: change normal. emissive: change totalEmissiveRadiance.
 *  Attribute aux (vec4) is available as vAux in the fragment shader, and vWorld is the world position. */
export function patch(mat, key, s = {}, extra = {}) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, extra);
    const decl = Object.entries({ ...U, ...extra }).map(([k, u]) => { const v = u.value; return `uniform ${typeof v === 'number' ? 'float' : v?.isTexture ? 'sampler2D' : v?.isVector2 ? 'vec2' : v?.isVector4 ? 'vec4' : 'vec3'} ${k};`; }).join('\n');
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${decl}\nattribute vec4 aux;varying vec4 vAux;varying vec3 vWorld;\n${s.vertexPars || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvAux=aux;\n${s.vertex || ''}\n#ifdef USE_INSTANCING\nvWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\nvWorld=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${decl}\nvarying vec4 vAux;varying vec3 vWorld;\n${s.fragmentPars || ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${s.color || ''}`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${s.rough || ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${s.normal || ''}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${s.emissive || ''}`);
    mat.userData.shader = sh;
  };
  mat.customProgramCacheKey = () => key; return mat;
}
