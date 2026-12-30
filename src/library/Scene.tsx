import { AdaptiveDpr, PerformanceMonitor, useProgress } from '@react-three/drei'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { Entrance, type Doors } from './camera/Entrance'
import { FirstPerson } from './camera/FirstPerson'
import { Tour } from './camera/Tour'
import { ZoneVisit } from './camera/ZoneVisit'
import { DeskHridya, greetHridya } from './characters/DeskHridya'
import { Guests } from './characters/Guests'
import { Regulars } from './characters/Npc'
import { Ears } from './sound/Ears'
import { SMALL } from './small'
import { useLibrary } from './store'
import { arrivalProgress } from './ui/arrivalProgress'
import { EveningSky } from './world/EveningSky'
import { DoorSign } from './world/DoorSign'
import { FrontDetail } from './world/FrontDetail'
import { GardenGate } from './world/GardenGate'
import { gateView } from './world/gatePlan'
import { Lamplight } from './world/Lamplight'
import { ChimneySmoke } from './world/ChimneySmoke'
import { Cat } from './world/Cat'
import { Motes } from './world/Motes'
import { Vines } from './world/Vines'
import { LAYOUT } from './world/worldLayout'
import { zoneById, type ZoneId } from './world/layout'
import { CorkNotes } from './world/CorkNotes'
import { DeskBook } from './world/DeskBook'
import { DeskSet } from './world/DeskSet'
import { ShelfBooks } from './world/ShelfBooks'
import { Snowfall } from './world/Snowfall'
import { WallPictures } from './world/WallPictures'
import { World } from './world/World'
import { WritingSet } from './world/WritingSet'

// The canvas: the Blender-built library with baked lighting, the arrival sequence, then first-person exploring.

function within(o: THREE.Object3D | null, names: string[]) {
  for (let p = o; p; p = p.parent) if (names.includes(p.name)) return true
  return false
}
const isDoor = (o: THREE.Object3D | null) => within(o, [LAYOUT.door.left, LAYOUT.door.right])
const isDesk = (o: THREE.Object3D | null) => within(o, ['reception', 'rec_ledger', 'bell_base', 'bell_dome', 'rec_lamp', 'rec_stack'])

/** Mounts only once everything beside it has loaded, then waits a few frames for textures and shaders to reach the GPU:
 *  the opening doors must never part on an empty or stuttering world. */
function FirstFrames() {
  const n = useRef(0)
  useFrame(({ gl, scene, camera }) => {
    n.current++
    if (n.current === 1) {
      // Upload everything now, while the doors are shut, rather than as each shelf first comes into view.
      const done = new Set<THREE.Texture>()
      scene.traverse((o) => {
        const m = (o as THREE.Mesh).material
        for (const material of Array.isArray(m) ? m : m ? [m] : [])
          for (const value of Object.values(material))
            if (value instanceof THREE.Texture && value.image && !value.isRenderTargetTexture && !done.has(value)) {
              done.add(value)
              gl.initTexture(value)
            }
      })
      gl.compile(scene, camera)
    }
    if (n.current === 4) useLibrary.getState().setNavReady()
  })
  return null
}

/** A phone short of memory can take the graphics away. They usually come straight back; if not, say so. */
function Blackout() {
  const canvas = useThree((s) => s.gl.domElement)
  const [dark, setDark] = useState(false)
  useEffect(() => {
    let wait = 0
    const lost = () => (wait = window.setTimeout(() => setDark(true), 4000))
    const back = () => window.clearTimeout(wait)
    canvas.addEventListener('webglcontextlost', lost)
    canvas.addEventListener('webglcontextrestored', back)
    return () => {
      back()
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', back)
    }
  }, [canvas])
  if (dark) throw new Error('The graphics were lost')
  return null
}

/** The shelf a piece of furniture belongs to, by the names the world build gave them. */
const FURNITURE = new Map<string, ZoneId>(Object.entries(LAYOUT.zones).flatMap(([id, z]) => (id === 'reception' ? [] : z.hit.map((name) => [name, id as ZoneId] as const))))
function zoneOf(o: THREE.Object3D | null) {
  for (let p = o; p; p = p.parent) {
    const z = FURNITURE.get(p.name)
    if (z) return z
  }
  return null
}

export default function Scene() {
  const quality = useLibrary((s) => s.quality)
  const setQuality = useLibrary((s) => s.setQuality)
  const entry = useLibrary((s) => s.entry)
  const arrived = useLibrary((s) => s.arrived)
  const navReady = useLibrary((s) => s.navReady)
  const high = quality === 'high'
  const [doors, setDoors] = useState<Doors | null>(null)

  const onReady = useCallback((root: THREE.Object3D) => {
    const left = root.getObjectByName(LAYOUT.door.left)
    const right = root.getObjectByName(LAYOUT.door.right)
    if (left && right) setDoors({ left, right })
  }, [])

  useEffect(() => useProgress.subscribe((s) => (arrivalProgress.value = Math.max(arrivalProgress.value, s.progress / 100))), [])

  const clickable = (o: THREE.Object3D) => {
    const s = useLibrary.getState()
    if (s.entry === 'outside') return isDoor(o) ? 'door' : null
    if (s.entry === 'inside' && (s.greeting === 'pending' || s.greeting === 'done') && isDesk(o)) return 'desk'
    if (s.entry === 'inside' && !s.zone && s.greeting !== 'approaching' && s.greeting !== 'talking') return zoneOf(o)
    return null
  }
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    // Only the nearest surface counts, never something behind it.
    e.stopPropagation()
    const what = clickable(e.object)
    if (!what || e.delta > 6) return
    if (what === 'door') useLibrary.getState().startExploring()
    else if (what === 'desk') greetHridya()
    else useLibrary.getState().openZone(what)
  }
  const onOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    const what = clickable(e.object)
    document.body.style.cursor = what ? 'pointer' : ''
    const s = useLibrary.getState()
    if (!what || what === 'door' || what === 'desk') s.setHover(what === 'desk' ? { id: 'desk', label: 'Front desk', hint: 'Say hello' } : null)
    else s.setHover({ id: `zone:${what}`, label: zoneById(what).label, hint: zoneById(what).hint })
  }
  const onOut = () => {
    document.body.style.cursor = ''
    useLibrary.getState().setHover(null)
  }

  return (
    <Canvas
      dpr={high ? [1, 1.75] : [0.75, 1.25]}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.NoToneMapping }}
      camera={{ fov: 55, near: 0.05, far: 300, position: [...gateView(1.6).pos] }}
      aria-label="A 3D library you can walk into"
    >
      {/* Only once the doors are open: the pause while everything unpacks says nothing about the machine. */}
      {arrived && <PerformanceMonitor onDecline={() => setQuality('low')} onIncline={() => setQuality('high')} flipflops={3} onFallback={() => setQuality('low')} />}
      <AdaptiveDpr />
      <Suspense fallback={null}>
        <EveningSky light={entry === 'outside' ? 0.6 : 0.5} />
        <group onClick={onClick} onPointerMove={onOver} onPointerOut={onOut}>
          <World onReady={onReady} />
        </group>
        <ShelfBooks />
        <CorkNotes />
        <DeskSet />
        <DeskBook />
        <WallPictures />
        <WritingSet />
        <DeskHridya />
        <Regulars />
        {!SMALL && <Guests />}
        <Motes doors={doors} />
        <Lamplight />
        <Snowfall />
        <GardenGate />
        <DoorSign />
        <Vines />
        <FrontDetail />
        <Cat />
        <ChimneySmoke />
        <FirstFrames />
      </Suspense>
      {navReady && <Regulars later />}
      {navReady && SMALL && (
        <Suspense fallback={null}>
          <Guests />
        </Suspense>
      )}
      <Entrance doors={doors} />
      <FirstPerson />
      <ZoneVisit />
      <Tour />
      <Ears />
      <Blackout />
    </Canvas>
  )
}
