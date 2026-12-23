import { useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { prefersReducedMotion, useLibrary } from '../store'
import { EYE, LAYOUT, v3 } from '../world/worldLayout'

// The arrival: the visitor stands on the garden path facing the library. Starting (the intro card's button or a
// click on the door) glides them up to the steps, swings both doors open and walks them through into the reading
// room. Afterwards FirstPerson takes over the camera.

const M = LAYOUT.markers
const START = v3(M.approach_start.pos)
const START_LOOK = v3(M.approach_start.look!)
const DOOR = v3(M.door_front.pos)
const DOOR_LOOK = new THREE.Vector3(0, 1.85, 6.1)
const INSIDE = v3(M.entry_spawn.pos).setY(EYE)
const ROOM_LOOK = new THREE.Vector3(-0.6, 1.35, 0.2)

const APPROACH = new THREE.CatmullRomCurve3([START, new THREE.Vector3(0.25, 1.32, 14), DOOR])
// Up the steps (ground is 0.3 m below the threshold), through the doorway, a few paces into the room.
const THROUGH = new THREE.CatmullRomCurve3([DOOR, new THREE.Vector3(0, 1.4, 7.2), new THREE.Vector3(0, EYE, 6.0), new THREE.Vector3(0, EYE, 4.9), INSIDE])

export type Doors = { left: THREE.Object3D; right: THREE.Object3D }

export function Entrance({ doors }: { doors: Doors | null }) {
  const camera = useThree((s) => s.camera)
  const entry = useLibrary((s) => s.entry)
  const intro = useLibrary((s) => s.intro)
  const look = useRef(START_LOOK.clone())
  const pos = useRef(START.clone())
  const driving = useRef(true)

  // The intro card's "start" (or Esc, or a door click) begins the walk in.
  useEffect(() => {
    if (!intro && entry === 'outside') useLibrary.getState().setEntry('entering')
  }, [intro, entry])

  useEffect(() => {
    if (entry !== 'entering' || !doors) return
    const p = { a: 0, b: 0 }
    const lookFrom = look.current.clone()
    const open = LAYOUT.door.openAngle * 0.83
    const tl = gsap.timeline({
      onComplete: () => {
        driving.current = false
        useLibrary.getState().setEntry('inside')
      },
    })
    if (prefersReducedMotion()) {
      doors.left.rotation.y = open
      doors.right.rotation.y = -open
      pos.current.copy(INSIDE)
      look.current.copy(ROOM_LOOK)
      tl.to({}, { duration: 0.05 })
      return () => void tl.kill()
    }
    tl.to(p, {
      a: 1,
      duration: 3.4,
      ease: 'power2.inOut',
      onUpdate: () => {
        APPROACH.getPointAt(p.a, pos.current)
        look.current.lerpVectors(lookFrom, DOOR_LOOK, Math.min(1, p.a * 1.4))
      },
    })
      .to(doors.left.rotation, { y: open, duration: 1.9, ease: 'power2.inOut' }, '-=0.5')
      .to(doors.right.rotation, { y: -open, duration: 1.9, ease: 'power2.inOut' }, '<0.12')
      .to(
        p,
        {
          b: 1,
          duration: 3.6,
          ease: 'power1.inOut',
          onUpdate: () => {
            THROUGH.getPointAt(p.b, pos.current)
            look.current.lerpVectors(DOOR_LOOK, ROOM_LOOK, THREE.MathUtils.smoothstep(p.b, 0.15, 0.85))
          },
        },
        '-=1.1',
      )
    return () => void tl.kill()
  }, [entry, doors])

  useFrame((state) => {
    if (!driving.current) return
    const t = state.clock.elapsedTime
    // A slow, breathing drift while waiting on the path.
    const idle = entry === 'outside' && !prefersReducedMotion()
    camera.position.copy(pos.current)
    if (idle) camera.position.x += Math.sin(t * 0.25) * 0.12
    if (idle) camera.position.y += Math.sin(t * 0.4) * 0.02
    camera.lookAt(look.current)
  })

  return null
}
