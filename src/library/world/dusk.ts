import * as THREE from 'three'
import { GATE } from './gatePlan'

// A winter evening. The world's light was baked for daytime, so each lightmap is re-graded as it is drawn: indoors it is
// lamplight; outdoors it goes cold and blue, snow lies on whatever faces the sky, mist gathers with distance, and the
// garden's lanterns and lit windows are added on top.

/** The lanterns' flames, in the order they are lit: the gate's pillars, the pairs of posts along the path, then the two
 *  by the door. */
export const LAMPS: readonly [number, number, number][] = [
  [-GATE.pillar, GATE.lanternY, GATE.z],
  [GATE.pillar, GATE.lanternY, GATE.z],
  [-1.6, 2.24, 15],
  [1.6, 2.24, 15],
  [-1.6, 2.24, 10.9],
  [1.6, 2.24, 10.9],
  [-1.7, 2.07, 6.7],
  [1.7, 2.07, 6.7],
]

/** Shared by every material: how brightly each lantern burns. */
export const dusk = {
  uLamp: { value: LAMPS.map(() => 0) },
  uLampPos: { value: LAMPS.map((p) => new THREE.Vector3(...p)) },
  uTime: { value: 0 },
}

/** Daylight colours baked into the books, seen in the evening. */
export const BOOK_LIGHT = new THREE.Color(0.88, 0.67, 0.6)

const HEAD = /* glsl */ `
  varying vec3 vDuskPos;
  uniform float uLamp[${LAMPS.length}];
  uniform vec3 uLampPos[${LAMPS.length}];
  float duskLum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`

// A breath of wind, for whatever hangs loose.
const WIND = /* glsl */ `
  attribute float aHang;
  uniform float uTime;
  vec3 wind(vec3 p) {
    float gust = 0.6 + 0.4 * sin(uTime * 0.35 + p.x * 0.4);
    return vec3(sin(uTime * 1.1 + p.x * 1.7 + p.z) * 0.075, 0.0, sin(uTime * 0.8 + p.x * 2.3) * 0.035) * gust * aHang;
  }
`

const GRADE = {
  inside: /* glsl */ `
    vec3 duskLight(vec3 e, vec3 n) {
      float sun = smoothstep(0.7, 3.2, duskLum(e) / PI);
      // The sun has gone: where it lay there is only a little more lamplight.
      return e * mix(vec3(0.88, 0.67, 0.60), vec3(0.50, 0.33, 0.25), sun);
    }`,
  outside: /* glsl */ `
    vec3 duskLight(vec3 e, vec3 n) {
      // An overcast sky throws no hard shadows: even out the baked sun.
      e *= 1.5 / (1.0 + 0.28 * duskLum(e));
      vec3 light = e * mix(vec3(0.13, 0.19, 0.32), vec3(0.17, 0.26, 0.45), smoothstep(0.6, 1.0, n.y));
      for (int i = 0; i < ${LAMPS.length}; i++) {
        vec3 d = uLampPos[i] - vDuskPos;
        float r2 = dot(d, d);
        float facing = clamp(dot(n, d) / sqrt(r2) * 0.85 + 0.15, 0.0, 1.0);
        light += vec3(1.0, 0.52, 0.20) * uLamp[i] * facing * mix(9.5, 11.0, smoothstep(0.4, 0.9, n.y)) / (r2 + mix(1.9, 2.6, smoothstep(0.4, 0.9, n.y)));
      }
      return light;
    }`,
}

// Snow lies where a surface faces the sky, thinly on slopes and in patches where the path has been walked.
const SNOW = /* glsl */ `
  float snowHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  float snowNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(snowHash(i), snowHash(i + vec2(1, 0)), f.x), mix(snowHash(i + vec2(0, 1)), snowHash(i + 1.0), f.x), f.y);
  }
  float snowCover(vec3 p, vec3 n) {
    float drift = snowNoise(p.xz * 1.6 + p.y) * 0.6 + snowNoise(p.xz * 7.0) * 0.4;
    float lies = smoothstep(0.38, 0.72, n.y + (drift - 0.5) * 0.4);
    float walked = (1.0 - smoothstep(0.75, 1.3, abs(p.x) + (drift - 0.5) * 0.7)) * step(6.2, p.z) * step(p.y, 0.4);
    return lies * mix(1.0, smoothstep(0.5, 0.72, drift) * 0.7, walked);
  }
`
const LAY_SNOW = /* glsl */ `
  float snow = snowCover(vDuskPos, inverseTransformDirection(normal, viewMatrix));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.81, 0.92), snow);
  metalnessFactor *= 1.0 - snow;
  roughnessFactor = mix(roughnessFactor, 0.85, snow);
`
// Lit things burn through the mist; everything else sinks into it.
const MIST = /* glsl */ `
  {
    float away = max(length(vViewPosition) - 3.0, 0.0);
    float thick = (1.0 - exp(-away * 0.03)) * mix(1.0, 0.55, smoothstep(0.0, 6.0, vDuskPos.y));
    thick *= 1.0 - 0.8 * smoothstep(0.35, 1.1, max(gl_FragColor.r - gl_FragColor.b, 0.0) * 1.6);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.095, 0.155, 0.28), thick);
  }
`

// Each pane: a lamp somewhere in the room behind, curtains drawn back at the sides.
const WINDOW = /* glsl */ `
  {
    float side = sign(vDuskPos.x);
    float mid = abs(vDuskPos.x) > 5.2 ? 6.6 : 3.9;
    float x = vDuskPos.x - side * mid;
    bool upper = vDuskPos.y > 3.6;
    float y = vDuskPos.y - (upper ? 4.0 : 0.65);
    float id = fract(sin(side * mid * 12.9898 + (upper ? 78.233 : 3.1)) * 43758.5453);
    float tall = upper ? 1.6 : 2.7;
    float lamp = 1.0 / (1.0 + 5.0 * (x - (id - 0.5) * 0.3) * (x - (id - 0.5) * 0.3) + 1.6 * pow(y - tall * 0.42, 2.0));
    float cloth = smoothstep(0.24, 0.34, abs(x) - 0.06 * sin(y * 1.6 + id * 6.0));
    float folds = 0.75 + 0.25 * sin(x * 95.0 + sin(y * 3.0) * 0.6);
    vec3 room = mix(vec3(1.0, 0.36, 0.08), vec3(1.0, 0.52, 0.17), lamp) * (0.22 + 0.95 * lamp);
    room = mix(room, vec3(0.80, 0.22, 0.09) * folds * (0.2 + 0.5 * lamp), cloth * 0.88);
    totalEmissiveRadiance += room * (upper ? 0.9 : 1.1);
  }
`

/** Re-lights a lightmapped material for the evening. In the `garden`, for things with no baked light, an even dusk stands
 *  in for it; `wind` lets their loose parts sway (they need an `aHang` attribute). */
export function atDusk(material: THREE.MeshStandardMaterial, place: 'inside' | 'outside' | 'garden', window = false, wind = false) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, dusk)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vDuskPos;\n${wind ? WIND : ''}`)
      .replace(
        '#include <project_vertex>',
        /* glsl */ `
        vec4 mvPosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        ${wind ? 'mvPosition.xyz += wind(mvPosition.xyz);' : ''}
        vDuskPos = (modelMatrix * mvPosition).xyz;
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${HEAD}\n${place === 'inside' ? '' : SNOW}\n${GRADE[place === 'inside' ? 'inside' : 'outside']}`)
      .replace(
        '#include <lights_fragment_maps>',
        place === 'garden'
          ? `#include <lights_fragment_maps>\n{ vec3 up = inverseTransformDirection(geometryNormal, viewMatrix); irradiance += duskLight(vec3(3.1, 3.3, 3.2) * (0.62 + 0.38 * up.y), up); }`
          : THREE.ShaderChunk.lights_fragment_maps.replace('irradiance += lightMapIrradiance;', 'irradiance += duskLight(lightMapIrradiance, inverseTransformDirection(geometryNormal, viewMatrix));'),
      )
    if (place !== 'inside')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <lights_physical_fragment>', `${LAY_SNOW}\n#include <lights_physical_fragment>`)
        .replace('#include <tonemapping_fragment>', `${MIST}\n#include <tonemapping_fragment>`)
    if (window) shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${WINDOW}`)
  }
  material.customProgramCacheKey = () => `dusk-${place}-${window}-${wind}`
}
