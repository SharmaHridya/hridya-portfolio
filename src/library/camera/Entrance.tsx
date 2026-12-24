import { useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { prefersReducedMotion, useLibrary } from '../store'
import { EYE, LAYOUT, v3 } from '../world/worldLayout'
import { framing } from './framing'
import { LENGTH, onSkip, stride, swing, WALK } from './walk'

// The arrival: the visitor stands on the garden path facing the library. Setting off (the welcome's button, or a click on
// the door) walks them up the path, swings both doors open and brings them into the reading room, all on the clock in
// walk.ts. Escape or "Skip" goes straight in. Afterwards FirstPerson takes over the camera.

const M = LAYOUT.markers
// Eye level on the path, looking dead level so the walls stay straight; the lens is shifted up instead of tilted.
const START = new THREE.Vector3(0, 1.3, 23.2)
const START_LOOK = new THREE.Vector3(0, 1.3, 5.4)
const WALK_FOV = 55

const INSIDE = v3(M.entry_spawn.pos).setY(EYE)

export type Doors = { left: THREE.Object3D; right: THREE.Object3D }

export function Entrance({ doors }: { doors: Doors | null }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  /** 1 on the path (shifted, longer lens), 0 once at the steps. */
  const lens = useRef(1)
  const entry = useLibrary((s) => s.entry)
  const intro = useLibrary((s) => s.intro)
  const look = useRef(new THREE.Euler(0, 0, 0, 'YXZ'))
  const pos = useRef(START.clone())
  const driving = useRef(true)
  /** How far the waiting visitor has drifted from the middle of the path; it eases away as they set off. */
  const drift = useRef(new THREE.Vector2())
  const parallax = useRef(new THREE.Vector2())
  const aim = useRef(new THREE.Vector2())

  /** 0 while the sketch is up, so the real view sits exactly under it; then the drift eases in. */
  const loose = useRef(0)
  const navReady = useLibrary((s) => s.navReady)

  // The welcome's button (or Esc, or a door click) begins the walk in, as soon as there is a room to walk into.
  useEffect(() => {
    if (!intro && navReady && entry === 'outside') useLibrary.getState().setEntry('entering')
  }, [intro, navReady, entry])

  useEffect(() => {
    if (entry !== 'entering' || !doors) return
    const shut = { l: doors.left.rotation.y, r: doors.right.rotation.y }
    const wide = LAYOUT.door.openAngle * 0.83
    const at = (t: number) => {
      WALK.t = t
      const l = swing(t)
      const r = swing(t, 0.12)
      WALK.open = (l + r) / 2
      doors.left.rotation.y = THREE.MathUtils.lerp(shut.l, wide, l)
      doors.right.rotation.y = THREE.MathUtils.lerp(shut.r, -wide, r)
      const v = stride(t, EYE, pos.current)
      look.current.set(v.pitch, v.yaw, 0)
      lens.current = v.lens
    }
    const arrive = () => {
      at(LENGTH)
      driving.current = false
      // Set the end point outright: if the tab was hidden mid-walk, the last frames were never drawn.
      camera.position.copy(INSIDE)
      camera.rotation.copy(look.current)
      camera.clearViewOffset()
      camera.fov = WALK_FOV
      camera.updateProjectionMatrix()
      useLibrary.getState().setEntry('inside')
    }
    // Skipping, or asking for less motion, is a blink instead of a walk.
    const lib = useLibrary.getState()
    let blink: gsap.core.Timeline | null = null
    const jump = () => {
      if (blink) return
      walk.kill()
      lib.setBlink(true)
      blink = gsap
        .timeline()
        .call(arrive, [], 0.32)
        .call(() => lib.setBlink(false), [], 0.5)
    }
    const clock = { t: 0 }
    const walk = gsap.to(clock, { t: LENGTH, duration: LENGTH, ease: 'none', onUpdate: () => at(clock.t), onComplete: arrive })
    if (prefersReducedMotion()) jump()
    onSkip(jump)
    return () => {
      onSkip(null)
      walk.kill()
    }
  }, [entry, doors, camera])

  useFrame((state, step) => {
    if (!driving.current) return
    const t = state.clock.elapsedTime
    // A slow, breathing drift while waiting on the path; the visitor's eyes follow the pointer a little.
    if (entry === 'outside' && !prefersReducedMotion()) {
      parallax.current.lerp(aim.current.set(state.pointer.x * 0.35, state.pointer.y * 0.1), 0.04)
      loose.current = THREE.MathUtils.damp(loose.current, useLibrary.getState().arrived ? 1 : 0, 1.2, Math.min(step, 0.1))
      drift.current.set(Math.sin(t * 0.25) * 0.08 + parallax.current.x, Math.sin(t * 0.4) * 0.02 + parallax.current.y).multiplyScalar(loose.current)
    } else drift.current.multiplyScalar(Math.exp(-Math.min(step, 0.1) * 2.4))
    camera.position.copy(pos.current)
    camera.position.x += drift.current.x
    camera.position.y += drift.current.y
    camera.rotation.copy(look.current)
    // On the path the camera turns back toward the door as it drifts, so the library stays centred.
    if (WALK.t < 0) camera.lookAt(START_LOOK)
    else camera.rotation.y += Math.atan2(drift.current.x, Math.max(4, camera.position.z - START_LOOK.z))
    const f = framing(size.width / size.height)
    camera.fov = THREE.MathUtils.lerp(WALK_FOV, f.fov, lens.current)
    camera.setViewOffset(size.width, size.height, 0, -f.shift * lens.current * size.height, size.width, size.height)
  })

  return null
}
