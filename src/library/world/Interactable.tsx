import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { useLibrary } from '../store'
import { zoneById, type ZoneId } from './layout'

// Wraps a piece of furniture so it can be hovered and clicked. Hover lifts it slightly, shows the pointer
// cursor and a tooltip, and brightens its beacon. Clicking opens the zone's content straight away: walking
// there happens in the background, so nothing is ever locked behind gameplay.

export function setCursor(pointer: boolean) {
  document.body.style.cursor = pointer ? 'pointer' : ''
}

type Props = {
  zone: ZoneId
  /** Floating beacon above the object, in world space. */
  beacon?: [number, number, number]
  id?: string
  label?: string
  hint?: string
  onSelect?: () => void
  children: ReactNode
}

export function Interactable({ zone, beacon, id, label, hint, onSelect, children }: Props) {
  const z = zoneById(zone)
  const key = id ?? `zone:${zone}`
  const group = useRef<THREE.Group>(null)
  const hovered = useLibrary((s) => s.hover?.id === key)
  const setHover = useLibrary((s) => s.setHover)
  const clearHover = useLibrary((s) => s.clearHover)
  const openZone = useLibrary((s) => s.openZone)

  useFrame((_, dt) => {
    if (!group.current) return
    const target = hovered ? 0.03 : 0
    group.current.position.y = THREE.MathUtils.damp(group.current.position.y, target, 12, dt)
  })

  return (
    <>
      <group
        ref={group}
        name={`interactable_${zone}`}
        onPointerOver={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation()
          setHover({ id: key, label: label ?? z.label, hint: hint ?? z.hint })
          setCursor(true)
        }}
        onPointerOut={() => {
          clearHover(key)
          setCursor(false)
        }}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          if (e.delta > 6) return
          e.stopPropagation()
          setCursor(false)
          if (onSelect) onSelect()
          else openZone(zone)
        }}
      >
        {children}
      </group>
      {beacon && <Beacon position={beacon} zone={zone} hovered={hovered} />}
    </>
  )
}

/** A small floating diamond that marks something you can open. It hides while its zone is open. */
function Beacon({ position, zone, hovered }: { position: [number, number, number]; zone: ZoneId; hovered: boolean }) {
  const ref = useRef<THREE.Mesh>(null)
  const open = useLibrary((s) => s.zone === zone)
  const openZone = useLibrary((s) => s.openZone)
  const seed = position[0] * 3.1 + position[2]
  useFrame(({ clock }, dt) => {
    const m = ref.current
    if (!m) return
    const t = clock.elapsedTime + seed
    m.position.y = position[1] + Math.sin(t * 1.6) * 0.05
    m.rotation.y += dt * 0.8
    const s = THREE.MathUtils.damp(m.scale.x, open ? 0 : hovered ? 1.35 : 1, 10, dt)
    m.scale.setScalar(s)
  })
  return (
    <mesh
      ref={ref}
      position={position}
      onClick={(e) => {
        if (e.delta > 6) return
        e.stopPropagation()
        openZone(zone)
      }}
      onPointerOver={() => setCursor(true)}
      onPointerOut={() => setCursor(false)}
    >
      <octahedronGeometry args={[0.11, 0]} />
      <meshStandardMaterial color="#c97a4c" emissive="#e08a52" emissiveIntensity={hovered ? 0.9 : 0.45} roughness={0.5} />
    </mesh>
  )
}
