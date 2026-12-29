import { useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import { CustomEase } from 'gsap/CustomEase'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { approach, follow } from '../approach'
import { DESK_SPOT, FACE } from '../world/deskSpot'
import { step as footstep } from '../sound/sound'
import { prefersReducedMotion, useLibrary } from '../store'
import { stopOf } from '../tour'
import { GATE_LEAVES } from '../world/GardenGate'
import { gateView } from '../world/gatePlan'
import { EYE, LAYOUT } from '../world/worldLayout'
import { camLock } from './lock'
import { INSIDE, ROOM_LOOK } from './tourPath'

// The arrival: the visitor stands at the garden gate, and walks. Their scrolling (see ../approach.ts) plays this forwards
// and back: the gate swings, the path goes by, the doors part. Once in the doorway the last few paces are one glide round
// to the front desk, where Hridya looks up and greets them. Afterwards the tour (Tour.tsx) has the camera, or FirstPerson
// once the visitor wanders off.

gsap.registerPlugin(CustomEase)

const FOV = 55
const LAST_PACES = 3.9 // seconds from the doorway to the desk, at a stroll
const DOORWAY = 6.5 // z
const DOOR_LOOK = new THREE.Vector3(0, 1.85, 6.1)
const HALL_LOOK = new THREE.Vector3(1.1, 1.4, 0)
// Iron is heavy: slow to start, a long glide, and it settles back a touch.
const SWING = CustomEase.create('swing', 'M0,0 C0.3,0 0.32,0.36 0.5,0.7 0.64,0.96 0.72,1.02 0.8,1.02 0.89,1.02 0.93,1 1,1')

/** Along the path to the door for each part of the walk: moving from the first touch, and in no hurry until the gate is open. */
const PACE = (x: number) => 0.18 * x + 0.82 * x * x
const PACE_AT_DOOR = 0.18 + 2 * 0.82

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const pathFrom = (start: THREE.Vector3) =>
  new THREE.CatmullRomCurve3(
    [start, V(0.06, 1.35, 19.4), V(0.2, 1.34, 13.6), V(0.06, 1.34, 9), V(0, 1.42, 7.1), V(0, EYE, 6), V(0.1, EYE, 5), V(1.15, EYE, 4.1), V(2.9, EYE, 3.82), DESK_SPOT.clone()],
    false,
    'centripetal',
  )

export type Doors = { left: THREE.Object3D; right: THREE.Object3D }

export function Entrance({ doors }: { doors: Doors | null }) {
  const { camera, scene } = useThree()
  const aspect = useThree((s) => s.size.width / s.size.height)
  const entry = useLibrary((s) => s.entry)
  const intro = useLibrary((s) => s.intro)
  const pos = useRef(new THREE.Vector3())
  const look = useRef(new THREE.Vector3())
  const driving = useRef(true)
  /** The walk, ten units long, while it is the visitor's. */
  const walk = useRef<{ tl: gsap.core.Timeline; arrive: () => void } | null>(null)
  const sway = useRef({ x: 0, y: 0, step: 0, stride: 0, keep: 1 })

  // Until the walk begins, the view is the one the opening is drawn over.
  useEffect(() => {
    if (entry !== 'outside') return
    const view = gateView(aspect)
    pos.current.set(...view.pos)
    look.current.set(...view.look)
  }, [entry, aspect])

  // The opening clearing (or, without motion, the welcome card's button) begins the walk in.
  useEffect(() => {
    if (!intro && entry === 'outside') useLibrary.getState().setEntry('entering')
  }, [intro, entry])

  useEffect(() => {
    if (entry !== 'entering' || !doors) return
    const open = LAYOUT.door.openAngle * 0.83
    const gate = GATE_LEAVES.map((name) => scene.getObjectByName(name)).filter((o) => o !== undefined)
    const finish = () => {
      driving.current = false
      camLock.resync = true
      useLibrary.getState().setEntry('inside')
    }
    const greet = () => {
      const s = useLibrary.getState()
      s.setStop(stopOf('reception'))
      if (!s.zone && !s.indexOpen && !s.helpOpen) s.sayHello()
    }
    const setLeaves = (k: number) => gate.forEach((leaf, i) => (leaf.rotation.y = i ? -k : k))
    /** No walk: in through doors that are already open. */
    const cut = (to: THREE.Vector3, at: THREE.Vector3) => {
      doors.left.rotation.y = open
      doors.right.rotation.y = -open
      setLeaves(1.42)
      pos.current.copy(to)
      look.current.copy(at)
      // Moved here and now: the tour may take the camera over before another frame is drawn.
      camera.position.copy(to)
      camera.lookAt(at)
    }
    const s = useLibrary.getState()
    // Someone who has already picked a shelf goes straight to it; without motion, straight to the desk.
    const direct = !!s.zone || s.indexOpen
    if (direct || s.skipped || prefersReducedMotion()) {
      if (direct) cut(INSIDE, ROOM_LOOK)
      else {
        cut(DESK_SPOT, FACE)
        greet()
      }
      const wait = gsap.delayedCall(0.05, finish)
      return () => void wait.kill()
    }

    const path = pathFrom(pos.current.clone())
    const from = look.current.clone()
    let door = 0.5
    while (door < 0.9 && path.getPointAt(door).z > DOORWAY) door += 0.01
    const p = { t: 0 }
    const mix = THREE.MathUtils.smoothstep
    const step = () => {
      path.getPointAt(p.t, pos.current)
      // Each new thing to look at takes over well before the last one is reached.
      look.current
        .copy(from)
        .lerp(DOOR_LOOK, mix(p.t, 0.1, 0.4))
        .lerp(HALL_LOOK, mix(p.t, 0.48, 0.71))
        .lerp(FACE, mix(p.t, 0.76, 0.96))
      sway.current.keep = 1 - mix(p.t, door, 0.98)
    }
    const tl = gsap.timeline({ paused: true, onUpdate: step })
    gate.forEach((leaf, i) => tl.fromTo(leaf.rotation, { y: 0 }, { y: i ? -1.42 : 1.42, duration: 2.5, ease: SWING }, 1 + i * 0.1))
    tl.fromTo(p, { t: 0 }, { t: door, duration: 10, ease: PACE }, 0)
      .fromTo(doors.left.rotation, { y: 0 }, { y: open, duration: 1.9, ease: 'power2.inOut' }, 6.9)
      .fromTo(doors.right.rotation, { y: 0 }, { y: -open, duration: 1.9, ease: 'power2.inOut' }, 7)
    let paces: gsap.core.Timeline | null = null
    walk.current = {
      tl,
      arrive() {
        walk.current = null
        approach.through = true
        // Carried on at the speed they came in, slowing to a stop at the desk.
        const left = 1 - p.t
        const v = Math.max(0, approach.speed) * PACE_AT_DOOR * door
        const seconds = THREE.MathUtils.clamp((2.6 * left) / Math.max(v, 1e-3), 2.9, LAST_PACES)
        const m = Math.min(2.8, (v * seconds) / left)
        paces = gsap
          .timeline({ onComplete: finish })
          .to(p, { t: 1, duration: seconds, ease: (u: number) => u * (m * (1 - u) ** 2 + u * (3 - 2 * u)), onUpdate: step })
          .to(doors.left.rotation, { y: open, duration: 0.8, ease: 'power2.out' }, 0)
          .to(doors.right.rotation, { y: -open, duration: 0.8, ease: 'power2.out' }, 0)
          // She needs a moment to finish her line before she looks up.
          .call(greet, [], seconds - 1.7)
      },
    }
    // Choosing a shelf half way up the path (from the index, say) is as good as walking there. So is skipping the walk.
    const unsubscribe = useLibrary.subscribe((s) => {
      const toDesk = s.skipped && s.entry === 'entering'
      if (!toDesk && (!s.zone || approach.through)) return
      unsubscribe()
      approach.through = true
      walk.current = null
      paces?.kill()
      if (s.zone) cut(INSIDE, ROOM_LOOK)
      else {
        cut(DESK_SPOT, FACE)
        greet()
      }
      sway.current.keep = 0
      finish()
    })
    return () => {
      unsubscribe()
      walk.current = null
      tl.kill()
      paces?.kill()
    }
  }, [entry, doors, scene, camera])

  useFrame((_, dt) => {
    if (!driving.current) return
    dt = Math.min(dt, 0.05)
    const a = approach
    if (walk.current) {
      follow(dt)
      walk.current.tl.time(a.at * 10)
      if (a.at > 0.985) walk.current.arrive()
    } else if (a.through) a.speed = THREE.MathUtils.damp(a.speed, 0, 2, dt)
    camera.position.copy(pos.current)
    camera.lookAt(look.current)
    if (entry !== 'entering' || prefersReducedMotion()) return
    // Footsteps, a glance towards the pointer, and a little rush when they hurry: all gone by the desk.
    const w = sway.current
    const pace = Math.min(1, Math.abs(a.speed) / 0.12)
    w.stride = THREE.MathUtils.damp(w.stride, a.at > 0.12 ? pace * w.keep : 0, 4, dt)
    const paces = Math.floor(w.step / Math.PI)
    w.step += dt * 6.4 * pace
    if (Math.floor(w.step / Math.PI) > paces && w.stride > 0.25) footstep(camera.position.z)
    w.x = THREE.MathUtils.damp(w.x, a.look.x, 3, dt)
    w.y = THREE.MathUtils.damp(w.y, a.look.y, 3, dt)
    camera.position.y += Math.sin(w.step) * 0.018 * w.stride
    camera.position.x += Math.sin(w.step / 2) * 0.012 * w.stride
    camera.rotateY(-w.x * 0.075 * w.keep)
    camera.rotateX(w.y * 0.035 * w.keep)
    const cam = camera as THREE.PerspectiveCamera
    const fov = FOV + 5 * w.stride * w.keep
    if (Math.abs(cam.fov - fov) > 0.001) {
      cam.fov = fov
      cam.updateProjectionMatrix()
    }
  })

  // Whatever happens, the lens is back to normal once inside.
  useEffect(() => {
    if (entry !== 'inside') return
    const cam = camera as THREE.PerspectiveCamera
    cam.fov = FOV
    cam.updateProjectionMatrix()
  }, [entry, camera])

  return null
}
