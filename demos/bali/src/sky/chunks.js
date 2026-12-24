// Changes a few of three.js's built-in shader pieces, so that every material in the world shares the same air (haze, mist, rain),
// the same two-step sun shadows, lamps that cost nothing by day, and the same film look. Import this before any material compiles.
import * as THREE from 'three';
const C = THREE.ShaderChunk, swap = (k, a, b) => { if (!C[k].includes(a)) console.warn('sky: three.js piece changed', k); C[k] = C[k].replace(a, b); };

/** The air, shared by all materials (one typed array, so a write here reaches everything). Eight vec4:
 *  0 light direction, haze per metre at y=0 · 1 haze colour, haze scale height in metres · 2 extra colour towards the sun, mist amount
 *  3 how strongly red, green, blue fade, lamps on (0..1) · 4 mist colour, seconds · 5 mist map corner x,z and 1/size x,z · 6 rain thickness per metre, free · 7 free */
export const ATM = new Float32Array(32);
/** Ground height (r) and how much mist collects there (g). Filled by setMistMap(). */
export const MIST = new THREE.DataTexture(new Float32Array([0, 0, 0, 1]), 1, 1, THREE.RGBAFormat, THREE.FloatType); MIST.clone = () => MIST; MIST.needsUpdate = true; // clone: keep one copy when three.js copies uniforms
for (const l of [THREE.UniformsLib.fog, ...Object.values(THREE.ShaderLib).map(s => s.uniforms).filter(u => u.fogColor)]) { l.uAtm = { value: ATM }; l.uMistMap = { value: MIST }; }

export const AIR = /* glsl */`
uniform vec4 uAtm[8];uniform sampler2D uMistMap;
// How much light the air lets through from a point w (world offset from the camera), and the colour the air adds in direction v.
vec3 airThrough(vec3 w){float d=length(w),H=uAtm[1].w,k=w.y/max(H,1.),f=abs(k)<1e-3?1.-.5*k:(1.-exp(-k))/k;
  return exp(-(uAtm[0].w*exp(-cameraPosition.y/max(H,1.))*d*f+uAtm[6].x*d)*uAtm[3].rgb);}
vec3 airColor(vec3 v){float c=max(dot(v,uAtm[0].xyz),0.),c2=c*c;return uAtm[1].rgb+uAtm[2].rgb*(.35*c2+c2*c2*c2*c2);}
float mistNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.5);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
vec3 airApply(vec3 col,vec3 w){if(uAtm[1].w<=0.)return col;float d=length(w);vec3 v=w/max(d,1e-3),T=airThrough(w);col=col*T+airColor(v)*(1.-T);
  if(uAtm[2].w>.004){vec3 p=cameraPosition+w;vec2 mu=(p.xz-uAtm[5].xy)*uAtm[5].zw,me=abs(mu-.5);vec4 m=texture2D(uMistMap,mu);m.g*=smoothstep(.61,.51,max(me.x,me.y));vec2 q=p.xz*.011-uAtm[4].w*vec2(.02,.013);
    float n=mistNoise(q)*.65+mistNoise(q*2.7+7.)*.35,a=uAtm[2].w*m.g*exp(-max(p.y-m.r,0.)/9.)*(.2+1.6*n)*min(min(d,260.),16./max(abs(v.y),.02))*.0105;col=mix(uAtm[4].rgb+uAtm[2].rgb*.35*pow(max(dot(v,uAtm[0].xyz),0.),4.),col,exp(-a));}
  return col;}`;
C.fog_pars_vertex = `#ifdef USE_FOG\nvarying vec3 vAirW;\n#endif`;
C.fog_vertex = `#ifdef USE_FOG\nvAirW=transpose(mat3(viewMatrix))*mvPosition.xyz;\n#endif`;
C.fog_pars_fragment = `#ifdef USE_FOG\nuniform vec3 fogColor;varying vec3 vAirW;\n${AIR}\n#endif`;
C.fog_fragment = `#ifdef USE_FOG\ngl_FragColor.rgb=airApply(gl_FragColor.rgb,vAirW);\n#endif`;

// Two shadow maps on one sun: light 0 carries the colour and a crisp map around the rider, light 1 is black and carries the wide map.
const dirLoop = C.lights_fragment_begin.slice(C.lights_fragment_begin.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'), C.lights_fragment_begin.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )'));
swap('lights_fragment_begin', dirLoop, `#if NUM_DIR_LIGHTS == 2 && defined( RE_Direct ) && defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 2
	getDirectionalLightInfo( directionalLights[ 0 ], directLight );
	if ( receiveShadow && dot( directLight.direction, geometryNormal ) > 0. ) {
		vec2 qn = abs( vDirectionalShadowCoord[ 0 ].xy - .5 ) * 2., qf = abs( vDirectionalShadowCoord[ 1 ].xy - .5 ) * 2.;
		float en = max( qn.x, qn.y ), ef = max( qf.x, qf.y ), sh = 1.;
		if ( en > .86 && ef < 1. ) { DirectionalLightShadow s1 = directionalLightShadows[ 1 ]; sh = mix( getShadow( directionalShadowMap[ 1 ], s1.shadowMapSize, s1.shadowIntensity, s1.shadowBias, s1.shadowRadius, vDirectionalShadowCoord[ 1 ] ), 1., smoothstep( .84, 1., ef ) ); }
		if ( en < 1. ) { DirectionalLightShadow s0 = directionalLightShadows[ 0 ]; sh = mix( getShadow( directionalShadowMap[ 0 ], s0.shadowMapSize, s0.shadowIntensity, s0.shadowBias, s0.shadowRadius, vDirectionalShadowCoord[ 0 ] ), sh, smoothstep( .86, 1., en ) ); }
		directLight.color *= sh;
	}
	RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#else
${dirLoop}
#endif
`);
// Lamps: skip the whole loop by day
swap('lights_fragment_begin', /(#pragma unroll_loop_start\s+for \( int i = 0; i < NUM_POINT_LIGHTS; i \+\+ \) \{[\s\S]*?#pragma unroll_loop_end)/.exec(C.lights_fragment_begin)[0], RegExp.$1 ? `#ifdef USE_FOG\n\tif ( uAtm[ 3 ].w > .001 ) {\n#endif\n\t${RegExp.$1}\n#ifdef USE_FOG\n\t}\n#endif` : '');
// The sky reflection replaces the plain hemisphere shine; soft light from the sky comes from the hemisphere light only.
swap('lights_fragment_maps', 'irradiance += getIBLIrradiance( geometryNormal );', ''); swap('lights_fragment_maps', 'radiance += iblRadiance;', 'radiance = iblRadiance;');

/** The film look: a touch of colour, then a curve that keeps mid tones true, deepens shadows and rolls highlights off softly. */
export const FILM = /* glsl */`
vec3 filmCurve(vec3 c){vec3 w0=1.-smoothstep(0.,.2,c),w2=step(.52,c),T=.2*pow(c/.2,vec3(1.32)),S=1.-.48*exp(-2.0833*(c-.52));return mix(mix(c,S,w2),T,w0);}
vec3 filmLook(vec3 c){c=max(c,0.);float l=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(l),c,mix(.34,1.13,smoothstep(0.,.13,l))),0.)*mix(vec3(.94,1.,1.10),vec3(1.03,1.,.955),smoothstep(.01,.5,l));
  float m=max(c.r,max(c.g,c.b))+1e-5;return mix(filmCurve(c),c*(filmCurve(vec3(m)).r/m),.4);}`; // colours fade in the dark, as they do for our eyes; the second part keeps the hue of bright oranges
swap('tonemapping_pars_fragment', 'vec3 CustomToneMapping( vec3 color ) { return color; }', `${FILM}\nvec3 CustomToneMapping( vec3 color ) { return filmLook( color * toneMappingExposure ); }`);

/** Build the mist map from the real ground: gorges and rice fields hold the morning mist. */
export function setMistMap(W) {
  const S = 32, nx = Math.round((W.x1 - W.x0) / S) + 1, nz = Math.round((W.z1 - W.z0) / S) + 1, h = new Float32Array(nx * nz), wet = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = W.x0 + i * S, z = W.z0 + j * S; h[j * nx + i] = W.heightAt(x, z); let p = 0; for (const [a, b] of [[0, 0], [10, 0], [-10, 0], [0, 10], [0, -10]]) { const l = W.landAt(x + a, z + b); p += l === 1 ? .2 : l === 5 ? .2 : l === 2 ? .07 : l === 3 || l === 6 ? .1 : 0; } wet[j * nx + i] = p; }
  const blur = (a, r) => { for (const [n, m, s, t] of [[nz, nx, 1, nx], [nx, nz, nx, 1]]) { const b = new Float32Array(a.length); for (let j = 0; j < n; j++) { let sum = 0, c = 0; const at = i => a[j * t + i * s]; for (let i = 0; i <= r && i < m; i++) { sum += at(i); c++; } for (let i = 0; i < m; i++) { b[j * t + i * s] = sum / c; if (i + r + 1 < m) { sum += at(i + r + 1); c++; } if (i - r >= 0) { sum -= at(i - r); c--; } } } a = b; } return a; };
  const wide = blur(blur(h, 6), 6), soft = blur(wet, 1), d = new Float32Array(nx * nz * 4);
  for (let i = 0; i < nx * nz; i++) { const deep = Math.min(1, Math.max(0, (wide[i] - h[i] - 1) / 14)); d[i * 4] = h[i]; d[i * 4 + 1] = Math.min(1.3, deep * 1.15 + soft[i] * .38); d[i * 4 + 3] = 1; }
  MIST.image = { data: d, width: nx, height: nz }; MIST.type = THREE.FloatType; MIST.minFilter = MIST.magFilter = THREE.LinearFilter; MIST.needsUpdate = true;
  ATM[20] = W.x0 - S / 2; ATM[21] = W.z0 - S / 2; ATM[22] = 1 / (nx * S); ATM[23] = 1 / (nz * S);
}
