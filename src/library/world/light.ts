/** Live balance of the evening light. */
export const LIGHT = {
  sky: { value: 0.85 },
  lamp: { value: 1.9 },
  rooms: { value: 1.7 },
  flicker: { value: 1 },
  /** Lamplight let out by the opening doors, 0..1. */
  spill: { value: 0 },
}

/** The reading room's light falling out through the doorway: a widening patch over the steps and the path. */
export const SPILL = /* glsl */ `
uniform float uSpill;
vec3 doorSpill( vec3 p, vec3 n ) {
  float d = p.z - 6.3;
  if ( d <= 0.0 || uSpill <= 0.0 ) return vec3( 0.0 );
  float edge = 0.30 + 0.60 * uSpill + 0.30 * d, soft = 0.10 + 0.26 * d;
  float inside = 1.0 - smoothstep( edge - soft * 0.5, edge + soft, abs( p.x ) );
  vec3 l = vec3( -0.7 * p.x, 1.5 - p.y, 5.2 - p.z );
  float d2 = dot( l, l );
  return vec3( 1.0, 0.52, 0.20 ) * uSpill * inside * max( dot( n, l / sqrt( d2 ) ), 0.0 ) * 5.2 / ( d2 + 1.0 );
}`
if (import.meta.env.DEV) (window as unknown as { __light: typeof LIGHT }).__light = LIGHT
