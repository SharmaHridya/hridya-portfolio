import * as THREE from 'three'

/** Where Hridya stands: behind the counter (top 1.05 m), facing the room (+Z). */
export const STAND = new THREE.Vector3(4.5, 0, 2.05)

/** Afternoon light for her: a warm window key, a wide soft fill from the other side so no half of her face goes dark, and a
 *  gentle rim on her hair, catching the things on her desk too. It is part of those surfaces themselves: real lamps would slow
 *  down every wall and stone in the library. */
const PORTRAIT = [
  { at: [-1.3, 2.2, 2.1], color: '#ffe0b8', power: 11, reach: 5, angle: 0.36, decay: 1.5 },
  { at: [1.5, 1.7, 2.2], color: '#fff0e0', power: 7, reach: 5, angle: 0.36, decay: 1.5 },
  { at: [1.0, 2.5, -1.3], color: '#ffd09a', power: 11, reach: 3.6, angle: 0.4, decay: 1.6 },
]
const f = (n: number) => n.toFixed(5)
const v = (a: number[]) => `vec3( ${a.map(f).join(', ')} )`
const LAMPS = PORTRAIT.map(({ at, color, power, reach, angle, decay }) => {
  const c = new THREE.Color(color).multiplyScalar(power)
  const p = [STAND.x + at[0], at[1], STAND.z + at[2]]
  const d = new THREE.Vector3(at[0], at[1] - 1.32, at[2]).normalize() // from her face toward the lamp
  return `portrait( ${v(p)}, ${v(d.toArray())}, ${v(c.toArray())}, ${f(reach)}, ${f(Math.cos(angle))}, ${f(decay)} );`
}).join('\n')

export function portraitLight(m: THREE.Material) {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <lights_fragment_begin>',
      /* glsl */ `#include <lights_fragment_begin>
material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / ( material.dfg.x + material.dfg.y ) - 1.0 );
#define portrait( AT, TOWARD, COLOR, REACH, CONE, DECAY ) { \\
  vec3 l = ( viewMatrix * vec4( AT, 1.0 ) ).xyz - geometryPosition; float far = length( l ); \\
  directLight.direction = l / far; directLight.visible = true; \\
  directLight.color = COLOR * smoothstep( CONE, 1.0, dot( directLight.direction, ( viewMatrix * vec4( TOWARD, 0.0 ) ).xyz ) ) * getDistanceAttenuation( far, REACH, DECAY ); \\
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); }
${LAMPS}`,
    )
  }
  m.customProgramCacheKey = () => 'portrait'
}

/** The things on her desk that can be clicked to call her. */
export const DESK = ['reception', 'rec_ledger', 'bell_base', 'bell_dome', 'rec_lamp', 'rec_stack']
