import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { approach } from '../approach'
import { prefersReducedMotion } from '../store'

// Snow over the garden, from the front wall out past the gate. It falls whether or not anyone is out in it, so it can
// also be seen through the open door. One draw call; each flake's fall wraps round in the vertex shader.

const FLAKES = 1500
const TOP = 9

const vertex = /* glsl */ `
  attribute vec4 seed;
  uniform float uTime;
  uniform float uScale;
  uniform vec2 uStir;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    float fall = uTime * (0.42 + seed.x * 0.5) + seed.y * ${TOP.toFixed(1)};
    p.y = ${TOP.toFixed(1)} - mod(fall, ${TOP.toFixed(1)}) - 0.3;
    p.x += sin(uTime * (0.4 + seed.z * 0.5) + seed.w * 40.0) * 0.28 + sin(uTime * 0.13) * 0.4;
    p.z += cos(uTime * (0.3 + seed.w * 0.5) + seed.z * 40.0) * 0.2;
    // A sweep of the pointer stirs the air; the lightest flakes go furthest.
    p.xy += uStir * (0.35 + seed.w);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    // Flakes right against the lens would be blobs: fade them out, and let them melt as they land.
    vAlpha = smoothstep(0.5, 1.8, -mv.z) * smoothstep(-0.3, 0.1, p.y) * (0.55 + seed.x * 0.45);
    gl_PointSize = clamp(uScale * (0.02 + seed.z * 0.03) / max(-mv.z, 0.1), 1.2, 16.0);
    gl_Position = projectionMatrix * mv;
  }
`
const fragment = /* glsl */ `
  varying float vAlpha;
  void main() {
    float a = smoothstep(0.5, 0.12, length(gl_PointCoord - 0.5)) * vAlpha;
    if (a < 0.02) discard;
    gl_FragColor = vec4(0.86, 0.92, 1.0, a);
  }
`

export function Snowfall() {
  const height = useThree((s) => s.size.height)
  const dpr = useThree((s) => s.viewport.dpr)
  const [geometry, material] = useMemo(() => {
    const pos = new Float32Array(FLAKES * 3)
    for (let i = 0; i < FLAKES; i++) pos.set([(Math.random() - 0.5) * 20, 0, 7.1 + Math.random() * 20], i * 3)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('seed', new THREE.BufferAttribute(new Float32Array(FLAKES * 4).map(() => Math.random()), 4))
    const m = new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms: { uTime: { value: 20 }, uScale: { value: 1 }, uStir: { value: new THREE.Vector2() } }, transparent: true, depthWrite: false })
    return [g, m]
  }, [])
  const air = useRef({ x: 0, y: 0, vx: 0, vy: 0 })
  useFrame((state, dt) => {
    if (!prefersReducedMotion()) {
      material.uniforms.uTime.value = 20 + state.clock.elapsedTime
      dt = Math.min(dt, 0.05)
      const a = air.current
      const stir = material.uniforms.uStir.value as THREE.Vector2
      a.vx += (approach.look.x - a.x) * 2.6 - (stir.x * 5 + a.vx * 2.2) * dt
      a.vy += (approach.look.y - a.y) * 1.4 - (stir.y * 5 + a.vy * 2.2) * dt
      a.x = approach.look.x
      a.y = approach.look.y
      stir.x += a.vx * dt
      stir.y += a.vy * dt
    }
    material.uniforms.uScale.value = height * dpr
  })
  return <points geometry={geometry} material={material} frustumCulled={false} raycast={() => null} />
}
