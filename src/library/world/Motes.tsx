import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Doors } from '../camera/Entrance'
import { prefersReducedMotion } from '../store'
import { LAYOUT } from './worldLayout'

// Gold dust in the air: a slow drift through the reading room, and a breath of it that rolls out of the doorway as the
// doors open. One draw call; all the movement happens in the vertex shader.

const DRIFT = 420
const BREATH = 520

const vertex = /* glsl */ `
  attribute vec4 seed;
  attribute float breath;
  uniform float uTime;
  uniform float uOpen;
  uniform float uScale;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    float twinkle = 0.55 + 0.45 * sin(uTime * (0.4 + seed.x) + seed.y * 40.0);
    if (breath > 0.5) {
      float age = clamp((uOpen - seed.w * 0.9) / (1.3 + seed.x), 0.0, 1.0);
      float go = 1.0 - pow(1.0 - age, 2.0);
      p.z += go * (1.5 + seed.y * 4.5);
      p.x += p.x * go * (0.6 + seed.z * 1.8) + sin(uTime * 1.3 + seed.y * 30.0) * 0.12 * go;
      p.y += go * (seed.z - 0.25) * 1.3;
      vAlpha = smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(0.45, 1.0, age));
    } else {
      p.x += sin(uTime * 0.11 * (0.5 + seed.x) + seed.y * 30.0) * 0.5;
      p.y += sin(uTime * 0.09 * (0.5 + seed.y) + seed.z * 30.0) * 0.35;
      p.z += cos(uTime * 0.10 * (0.5 + seed.z) + seed.x * 30.0) * 0.5;
      vAlpha = 0.85 * twinkle;
    }
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    // Grains right against the lens would be blobs: fade them out.
    vAlpha *= smoothstep(0.35, 1.1, -mv.z);
    gl_PointSize = min(uScale * (0.011 + seed.w * 0.013) / max(-mv.z, 0.1), 14.0);
    gl_Position = projectionMatrix * mv;
  }
`
const fragment = /* glsl */ `
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.05, d) * vAlpha;
    if (a < 0.01) discard;
    gl_FragColor = vec4(vec3(1.0, 0.80, 0.48) * a, a);
  }
`

export function Motes({ doors }: { doors: Doors | null }) {
  const size = useThree((s) => s.size)
  const dpr = useThree((s) => s.viewport.dpr)
  const open = useRef(0)

  const geometry = useMemo(() => {
    const total = DRIFT + BREATH
    const pos = new Float32Array(total * 3)
    const seed = new Float32Array(total * 4)
    const breath = new Float32Array(total)
    const between = (a: number, b: number) => a + Math.random() * (b - a)
    for (let i = 0; i < total; i++) {
      const b = i >= DRIFT
      pos.set(b ? [between(-0.8, 0.8), between(0.1, 2.5), between(5.6, 6.2)] : [between(-6.3, 6.3), between(0.4, 3.4), between(-4.6, 4.6)], i * 3)
      seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4)
      breath[i] = b ? 1 : 0
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 4))
    g.setAttribute('breath', new THREE.BufferAttribute(breath, 1))
    return g
  }, [])
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: { uTime: { value: 0 }, uOpen: { value: 0 }, uScale: { value: 1 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
      }),
    [],
  )

  useFrame((state, dt) => {
    const u = material.uniforms
    const still = prefersReducedMotion()
    if (!still) u.uTime.value = state.clock.elapsedTime
    // The breath starts when the doors first move and then runs on its own clock.
    if (!still && doors && Math.abs(doors.left.rotation.y) > LAYOUT.door.openAngle * 0.03) open.current += Math.min(dt, 0.05)
    u.uOpen.value = open.current
    u.uScale.value = size.height * dpr
  })

  return <points geometry={geometry} material={material} frustumCulled={false} raycast={() => null} />
}
