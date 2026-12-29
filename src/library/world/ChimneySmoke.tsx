import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { prefersReducedMotion } from '../store'

// The fires are lit: smoke from the chimneys, lifting and lying down in the cold air.

const PUFFS = 22
const CHIMNEYS = [
  [-5.2, 11.2, 2.9, 0.6],
  [5.6, 11.2, 2.9, 1],
]

export function ChimneySmoke() {
  const { geo, mat } = useMemo(() => {
    const geo = new THREE.InstancedBufferGeometry()
    const quad = new THREE.PlaneGeometry(1, 1)
    geo.index = quad.index
    geo.attributes.position = quad.attributes.position
    geo.attributes.uv = quad.attributes.uv
    const n = PUFFS * CHIMNEYS.length
    const from = new Float32Array(n * 4)
    const seed = new Float32Array(n * 2)
    for (let i = 0; i < n; i++) {
      from.set(CHIMNEYS[Math.floor(i / PUFFS)], i * 4)
      seed.set([(i % PUFFS) / PUFFS, Math.random()], i * 2)
    }
    geo.setAttribute('from', new THREE.InstancedBufferAttribute(from, 4))
    geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 2))
    geo.instanceCount = n
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 40 } },
      vertexShader: /* glsl */ `
        attribute vec4 from; attribute vec2 seed; uniform float uTime; varying vec2 vUv; varying float vA; varying float vS;
        void main() {
          float k = fract( uTime / 15.0 + seed.x ); // one puff's life
          float r = seed.y * 6.2832;
          vec3 c = from.xyz;
          c.y += 0.62 * sqrt( k ) - 1.15 * k * k; // cool evening air: it lifts, then lies down and drifts
          c.x -= 2.6 * k * k + 1.5 * k + sin( uTime * 0.35 + k * 5.0 ) * 0.28 * k;
          c.z += sin( r ) * 0.25 * k;
          float size = mix( 0.4, 1.9, pow( k, 0.8 ) ) * ( 0.8 + 0.4 * seed.y );
          float a = r + k * 1.4; vec2 p = mat2( cos( a ), sin( a ), -sin( a ), cos( a ) ) * position.xy * size;
          vec4 mv = viewMatrix * vec4( c, 1.0 ); mv.xy += p;
          vUv = uv * 2.0 - 1.0; vS = seed.y; vA = from.w * smoothstep( 0.0, 0.07, k ) * pow( 1.0 - k, 1.2 );
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; varying float vA; varying float vS;
        float h( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
        float n( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + vec2( 1, 1 ) ), f.x ), f.y ); }
        void main() {
          vec2 q = vUv * 2.1 + vS * 37.0; float c = n( q ) * 0.55 + n( q * 2.3 ) * 0.3 + n( q * 5.0 ) * 0.15;
          float d = 1.0 - smoothstep( 0.05, 0.92, length( vUv ) + ( c - 0.45 ) * 1.5 );
          gl_FragColor = vec4( mix( vec3( 0.42, 0.45, 0.60 ), vec3( 0.88, 0.86, 0.95 ), c ), d * vA * 0.8 );
          #include <colorspace_fragment>
        }`,
    })
    return { geo, mat }
  }, [])
  const ref = useRef<THREE.Mesh>(null)
  useFrame(({ clock, camera }) => {
    if (ref.current) ref.current.visible = camera.position.z > 9
    if (!prefersReducedMotion()) mat.uniforms.uTime.value = 40 + clock.elapsedTime
  })
  return <mesh ref={ref} geometry={geo} material={mat} frustumCulled={false} raycast={() => null} renderOrder={3} />
}
