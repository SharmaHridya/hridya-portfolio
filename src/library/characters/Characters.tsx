import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { getNav, loadNavigation, navMeshHelper } from '../nav/navigation'
import { useWalker, Walker } from '../nav/Walker'
import { useLibrary } from '../store'
import { markerByName, zoneById } from '../world/layout'
import { CharacterBody } from './CharacterBody'
import { Hridya, hridyaRuntime } from './Hridya'
import { CHARACTERS, VISITOR, type CharacterDef, type CharacterState } from './config'
import { reserve, RoutineBrain } from './stateMachine'

// Everyone who walks: the navigation system (navmesh + crowd), the NPCs with their routines, and the visitor.

/** Shared with the camera rig, which follows the visitor. */
export const runtime: { player: Walker | null } = { player: null }

// Dev-only handle for inspecting the live scene from the console.
if (import.meta.env.DEV) {
  ;(window as unknown as { __library: unknown }).__library = { runtime, hridya: hridyaRuntime, store: useLibrary }
}

export function Characters() {
  const navReady = useLibrary((s) => s.navReady)
  const setNavReady = useLibrary((s) => s.setNavReady)
  const debug = useLibrary((s) => s.debug)

  useEffect(() => {
    let alive = true
    loadNavigation()
      .then(() => alive && setNavReady())
      .catch((err) => console.error('[library] navigation failed to load', err))
    return () => {
      alive = false
    }
  }, [setNavReady])

  // Step the crowd once per frame, before characters read their positions.
  useFrame((_, dt) => {
    const nav = getNav()
    if (nav) nav.crowd.update(1 / 60, Math.min(dt, 0.1), 4)
  }, -1)

  if (!navReady) return null
  return (
    <group name="characters">
      {CHARACTERS.map((def) => (def.id === 'librarian' ? <Hridya key={def.id} def={def} player={() => runtime.player} /> : <NPC key={def.id} def={def} />))}
      <Player />
      {debug && <NavDebug />}
    </group>
  )
}

function NPC({ def }: { def: CharacterDef }) {
  const walker = useWalker(() => {
    const spawn = markerByName(def.spawn)
    return new Walker(spawn.position, { maxSpeed: def.speed }, spawn.facing)
  })
  return walker ? <NPCBody def={def} walker={walker} /> : null
}

function NPCBody({ def, walker }: { def: CharacterDef; walker: Walker }) {
  const brain = useMemo(() => new RoutineBrain(def, walker), [def, walker])
  useEffect(() => () => reserve(def.id, null), [def.id])
  useFrame((_, dt) => brain.update(Math.min(dt, 0.1)))
  return <CharacterBody def={def} walker={brain.walker} getState={() => brain.state} isHidden={() => brain.hidden} />
}

// ---------------------------------------------------------------------------------------------------------------
// The visitor: click-to-move, WASD / arrow keys, the touch joystick, and walking to whatever zone is opened.

const KEYS: Record<string, [number, number]> = {
  KeyW: [0, 1],
  ArrowUp: [0, 1],
  KeyS: [0, -1],
  ArrowDown: [0, -1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
}

function isTyping(el: EventTarget | null) {
  const t = el as HTMLElement | null
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)
}

function Player() {
  // Just inside the door, turned towards the room; Hridya comes in behind and says hello.
  const walker = useWalker(() => new Walker([3.6, 4.6], { maxSpeed: VISITOR.speed, maxAcceleration: 14, separationWeight: 1 }, 0.9))
  return walker ? <PlayerBody walker={walker} /> : null
}

function PlayerBody({ walker }: { walker: Walker }) {
  const camera = useThree((s) => s.camera)
  const held = useRef(new Set<string>())
  const state = useRef<CharacterState>('idle')
  const seatTarget = useRef<string | null>(null)
  const [ring, setRing] = useState<THREE.Vector3 | null>(null)

  useEffect(() => {
    runtime.player = walker
    return () => {
      runtime.player = null
      reserve('visitor', null)
    }
  }, [walker])

  // Keyboard.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (!(e.code in KEYS)) return
      const s = useLibrary.getState()
      // While a panel is open the arrow keys scroll it; WASD still walks (and closes it).
      if (s.zone && e.code.startsWith('Arrow')) return
      if (s.indexOpen || s.helpOpen) return
      e.preventDefault()
      held.current.add(e.code)
      if (s.intro) s.startExploring()
      if (s.greeting === 'talking') s.chooseGreeting(null)
      if (s.zone) s.closeZone()
    }
    const up = (e: KeyboardEvent) => held.current.delete(e.code)
    const blur = () => held.current.clear()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  }, [])

  // Click-to-move targets.
  useEffect(
    () =>
      useLibrary.subscribe((s, prev) => {
        if (s.moveTarget && s.moveTarget !== prev.moveTarget) {
          seatTarget.current = null
          reserve('visitor', null)
          if (walker.goTo(s.moveTarget.x, s.moveTarget.z) && walker.target) setRing(walker.target.clone())
        }
        // Opening a zone sends the visitor there (and onto the seat, if it is one).
        if (s.zone && s.zone !== prev.zone) {
          const m = markerByName(zoneById(s.zone).marker)
          // Already sitting there: stay put.
          if (m.seat && walker.seat === m.seat) return
          seatTarget.current = m.name
          reserve('visitor', m.name)
          walker.goToMarker(m)
          setRing(null)
        }
      }),
    [walker],
  )

  const fwd = useMemo(() => new THREE.Vector3(), [])
  const right = useMemo(() => new THREE.Vector3(), [])
  const wasDriving = useRef(false)

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    // Combine keys and joystick into a camera-relative direction.
    let ix = 0
    let iy = 0
    for (const k of held.current) {
      ix += KEYS[k][0]
      iy += KEYS[k][1]
    }
    const joy = useLibrary.getState().joystick
    ix += joy.x
    iy += joy.y
    const mag = Math.hypot(ix, iy)
    if (mag > 0.08) {
      camera.getWorldDirection(fwd)
      fwd.y = 0
      fwd.normalize()
      right.crossVectors(fwd, THREE.Object3D.DEFAULT_UP).normalize()
      const k = Math.min(1, mag) / mag
      const vx = (fwd.x * iy + right.x * ix) * k * VISITOR.speed
      const vz = (fwd.z * iy + right.z * ix) * k * VISITOR.speed
      walker.drive(vx, vz)
      wasDriving.current = true
      seatTarget.current = null
      if (ring) setRing(null)
    } else if (wasDriving.current) {
      walker.drive(0, 0)
      wasDriving.current = false
    }

    walker.update(dt)

    // Turn to face Hridya while she says hello.
    const g = useLibrary.getState().greeting
    const h = hridyaRuntime.walker
    if (h && (g === 'talking' || g === 'approaching') && walker.speed < 0.15 && !walker.seat && walker.position.distanceTo(h.position) < 2.6) {
      walker.faceTowards(Math.atan2(h.position.x - walker.position.x, h.position.z - walker.position.z))
    }

    // Arrived at a zone marker: sit if it's a seat, otherwise face what's there.
    if (seatTarget.current && walker.target && walker.arrived()) {
      const m = markerByName(seatTarget.current)
      walker.stop()
      if (m.seat) walker.sit(m)
      else walker.faceTowards(m.facing)
      seatTarget.current = null
    }
    if (ring && walker.target === null) setRing(null)
    if (ring && walker.arrived()) setRing(null)

    state.current = walker.seat ? 'sit' : walker.speed > 0.15 ? 'walk' : 'idle'
  })

  return (
    <>
      <CharacterBody def={{ ...VISITOR }} walker={walker} getState={() => state.current} isPlayer />
      {ring && <DestinationRing at={ring} />}
    </>
  )
}

function DestinationRing({ at }: { at: THREE.Vector3 }) {
  const ref = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (!ref.current) return
    const s = 1 + Math.sin(clock.elapsedTime * 5) * 0.08
    ref.current.scale.set(s, s, s)
  })
  return (
    <mesh ref={ref} position={[at.x, 0.02, at.z]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
      <ringGeometry args={[0.18, 0.24, 32]} />
      <meshBasicMaterial color="#c97a4c" transparent opacity={0.85} depthWrite={false} />
    </mesh>
  )
}

function NavDebug() {
  const helper = useMemo(() => navMeshHelper(), [])
  return helper ? <primitive object={helper} /> : null
}
