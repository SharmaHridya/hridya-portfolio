import * as THREE from 'three'

/** Haze that settles between the far trees: colour low down, colour higher up, where it starts, how fast it thickens. */
export const HAZE = {
  low: { value: new THREE.Color(0.2, 0.185, 0.27) },
  high: { value: new THREE.Color(0.36, 0.25, 0.37) },
  range: { value: new THREE.Vector2(21, 34) },
}
const HAZE_GLSL = /* glsl */ `
uniform vec3 uHazeLow; uniform vec3 uHazeHigh; uniform vec2 uHazeRange;
vec3 haze( vec3 c, vec3 w ) {
  float d = max( 0.0, distance( w, cameraPosition ) - uHazeRange.x ) / uHazeRange.y;
  return mix( c, mix( uHazeLow, uHazeHigh, clamp( w.y / 11.0, 0.0, 1.0 ) ), 0.92 * ( 1.0 - exp( -1.7 * d ) ) );
}`
export function hazeUniforms(s: { uniforms: Record<string, THREE.IUniform> }) {
  s.uniforms.uHazeLow = HAZE.low
  s.uniforms.uHazeHigh = HAZE.high
  s.uniforms.uHazeRange = HAZE.range
  return HAZE_GLSL
}
