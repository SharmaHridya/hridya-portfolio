import { AdaptiveDpr, Environment, PerformanceMonitor } from '@react-three/drei'
import { Canvas, type ThreeEvent } from '@react-three/fiber'
import { EffectComposer, Vignette } from '@react-three/postprocessing'
import { Suspense, useCallback, useState } from 'react'
import * as THREE from 'three'
import { Entrance, type Doors } from './camera/Entrance'
import { FirstPerson } from './camera/FirstPerson'
import { DeskHridya, greetHridya } from './characters/DeskHridya'
import { Regulars } from './characters/Npc'
import { useLibrary } from './store'
import { LAYOUT, v3 } from './world/worldLayout'
import { World } from './world/World'

// The canvas: the Blender-built library with baked lighting, the arrival sequence, then first-person exploring.

const SKY_ROT: [number, number, number] = [0, (120 * Math.PI) / 180, 0]

function within(o: THREE.Object3D | null, names: string[]) {
  for (let p = o; p; p = p.parent) if (names.includes(p.name)) return true
  return false
}
const isDoor = (o: THREE.Object3D | null) => within(o, [LAYOUT.door.left, LAYOUT.door.right])
const isDesk = (o: THREE.Object3D | null) => within(o, ['reception', 'rec_ledger', 'bell_base', 'bell_dome', 'rec_lamp', 'rec_stack'])

export default function Scene() {
  const quality = useLibrary((s) => s.quality)
  const setQuality = useLibrary((s) => s.setQuality)
  const entry = useLibrary((s) => s.entry)
  const high = quality === 'high'
  const [doors, setDoors] = useState<Doors | null>(null)

  const onReady = useCallback((root: THREE.Object3D) => {
    const left = root.getObjectByName(LAYOUT.door.left)
    const right = root.getObjectByName(LAYOUT.door.right)
    if (left && right) setDoors({ left, right })
    useLibrary.getState().setNavReady()
  }, [])

  const clickable = (o: THREE.Object3D) => {
    const s = useLibrary.getState()
    if (s.entry === 'outside') return isDoor(o) ? 'door' : null
    if (s.entry === 'inside' && (s.greeting === 'pending' || s.greeting === 'done') && isDesk(o)) return 'desk'
    return null
  }
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    const what = clickable(e.object)
    if (!what) return
    e.stopPropagation()
    if (what === 'door') useLibrary.getState().startExploring()
    else greetHridya()
  }
  const onOver = (e: ThreeEvent<PointerEvent>) => {
    document.body.style.cursor = clickable(e.object) ? 'pointer' : ''
  }

  return (
    <Canvas
      dpr={high ? [1, 2] : [0.75, 1.25]}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.75 }}
      camera={{ fov: 55, near: 0.05, far: 300, position: v3(LAYOUT.markers.approach_start.pos).toArray() }}
      aria-label="A 3D library you can walk into"
    >
      <PerformanceMonitor onDecline={() => setQuality('low')} onIncline={() => setQuality('high')} flipflops={3} onFallback={() => setQuality('low')} />
      <AdaptiveDpr />
      <Suspense fallback={null}>
        <Environment files="/models/library/sky.hdr" background environmentIntensity={entry === 'outside' ? 0.6 : 0.35} backgroundRotation={SKY_ROT} environmentRotation={SKY_ROT} />
        <group onClick={onClick} onPointerMove={onOver} onPointerOut={() => (document.body.style.cursor = '')}>
          <World onReady={onReady} />
        </group>
        <DeskHridya />
        <Regulars />
      </Suspense>
      <Entrance doors={doors} />
      <FirstPerson />
      {high && (
        <EffectComposer multisampling={4} enableNormalPass={false}>
          <Vignette offset={0.3} darkness={0.38} />
        </EffectComposer>
      )}
    </Canvas>
  )
}
