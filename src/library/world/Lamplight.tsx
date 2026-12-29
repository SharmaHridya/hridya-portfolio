import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { prefersReducedMotion, useLibrary } from '../store'
import { dusk, LAMPS } from './dusk'

// The garden's lanterns. The pair at the gate have been burning since before the visitor came: that is the light in the
// misted glass of the opening. Those along the path are turned low, and flare up as someone comes by. Their light on the snow and walls is in dusk.ts; here are the flames and their haze.

function hazeTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  r.addColorStop(0, 'rgba(255,226,170,1)')
  r.addColorStop(0.07, 'rgba(255,190,110,0.62)')
  r.addColorStop(0.24, 'rgba(255,150,70,0.2)')
  r.addColorStop(0.55, 'rgba(255,120,60,0.05)')
  r.addColorStop(1, 'rgba(255,110,60,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

const LOW = 0.2
const NEAR = 6.6 // m

export function Lamplight() {
  const haze = useRef<(THREE.Sprite | null)[]>([])
  const flames = useRef<(THREE.Mesh | null)[]>([])
  const texture = useMemo(hazeTexture, [])
  const wicks = useRef(LAMPS.map((_, i) => ({ up: i < 2, at: i < 2 ? 1 : LOW, v: 0 })))

  useFrame((state, dt) => {
    dt = Math.min(dt, 0.04)
    const inside = useLibrary.getState().entry === 'inside'
    const t = prefersReducedMotion() ? 0 : state.clock.elapsedTime
    LAMPS.forEach(([, , z], i) => {
      // Once lit they stay lit. They catch with a flare: a loose spring.
      const w = wicks.current[i]
      if (!w.up && (inside || state.camera.position.z < z + NEAR + (i % 2) * 0.7)) w.up = true
      w.v += (((w.up ? 1 : LOW) - w.at) * 42 - w.v * 5) * dt
      w.at += w.v * dt
      const level = w.at * (1 + 0.035 * Math.sin(t * 7.1 + i * 9) + 0.03 * Math.sin(t * 12.7 + i * 5))
      dusk.uLamp.value[i] = level
      const h = haze.current[i]
      if (h) h.material.opacity = level * 0.85
      flames.current[i]?.scale.set(0.8 + 0.2 * level, level * 1.9, 0.8 + 0.2 * level)
    })
    dusk.uTime.value = t
  })

  return (
    <>
      {LAMPS.map((p, i) => (
        <group key={i} position={p}>
          <mesh ref={(m) => void (flames.current[i] = m)} raycast={() => null}>
            <sphereGeometry args={[0.03, 12, 10]} />
            <meshBasicMaterial color={[4, 2.3, 0.9]} />
          </mesh>
          <sprite ref={(h) => void (haze.current[i] = h)} scale={3.3} raycast={() => null}>
            <spriteMaterial map={texture} blending={THREE.AdditiveBlending} transparent depthWrite={false} opacity={0} />
          </sprite>
        </group>
      ))}
    </>
  )
}
