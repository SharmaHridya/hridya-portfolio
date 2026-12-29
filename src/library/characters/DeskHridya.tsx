import { useAnimations } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { preloadModel, useModel } from '../world/model'
import { camLock } from '../camera/lock'
import { prefersReducedMotion, roomInView, useLibrary } from '../store'
import { DESK_SPOT, FACE } from '../world/deskSpot'
import { desk } from '../world/deskMarks'
import { lineAt } from '../world/DeskBook'
import { roomProbe } from '../world/roomProbe'
import { mendClips } from './clips'
import { createRig, GESTURES, pointAt, type GestureName, type Pose } from './gestures'
import { usePosedBones } from './usePosedBones'

// Hridya at the reception desk. She stands behind the counter reading the ledger; when the visitor walks up to the
// desk (or clicks it, or her) the camera settles in front of the counter; she finishes her line, lays the ledger
// aside, looks up (head first, shoulders after), waves, and the welcome dialogue opens. While the visitor decides she is
// never quite still (gestures.ts): she offers them the book, sips her tea, and points to whichever line they are
// looking at. After a choice she idles for a moment, then goes back to her reading.

export const HRIDYA_URL = '/models/characters/hridya.glb'
const STAND = new THREE.Vector3(4.5, 0, 2.05) // behind the counter (top 1.05 m), facing the room (+Z)
const NEAR = 1.5 // walking this close to the desk spot is enough to say hello

/** What she does while she waits, in no fixed order, but never the same thing twice running. */
const PASTIMES: GestureName[] = ['sip', 'glasses', 'chin', 'look', 'hair', 'shrug', 'offer']

type Clip = 'desk_read' | 'desk_notice' | 'wave' | 'talk' | 'desk_idle'

/** Ask Hridya for the welcome (no-op if she's already mid-conversation). */
export function greetHridya() {
  const s = useLibrary.getState()
  if (s.entry !== 'inside' || camLock.busy) return
  s.sayHello()
}

export function DeskHridya() {
  const { scene, animations } = useModel(HRIDYA_URL)
  const { gl, scene: world, camera } = useThree()
  const root = useRef<THREE.Group>(null)
  const { actions } = useAnimations(mendClips(animations), root)
  const aim = useMemo(() => new THREE.Object3D(), [])
  const greeting = useLibrary((s) => s.greeting)
  const entry = useLibrary((s) => s.entry)
  const current = useRef<THREE.AnimationAction | null>(null)
  const lookWeight = useRef(0)
  const lookOn = useRef(false) // head follows the visitor only once she has actually looked up
  const rig = useMemo(() => createRig(scene), [scene])
  const head = rig.head
  const keepPose = usePosedBones(rig.moved)
  const busy = useRef({ name: null as GestureName | null, t: 0, wait: Infinity, left: [] as GestureName[], line: -1, point: 0 })

  // Light her with the room itself: one cube capture from just in front of the desk, used as her environment map.
  useEffect(() => {
    const light = roomProbe(gl, world, [root.current])
    scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
      if (!(o as THREE.Mesh).isMesh || !m) return
      o.castShadow = false
      m.envMap = light
      m.envMapIntensity = 2.2
      if (m.name.startsWith('hridya_hair') && 'specularIntensity' in m) {
        ;(m as THREE.MeshPhysicalMaterial).specularIntensity = 0.7
        m.roughness = 0.46
      }
      m.needsUpdate = true
    })
  }, [gl, world, scene])

  const play = (name: Clip, fade = 0.5, once = false) => {
    const a = actions[name]
    if (!a || current.current === a) return
    a.reset()
    a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity)
    a.clampWhenFinished = once
    a.fadeIn(fade).play()
    current.current?.fadeOut(fade)
    current.current = a
  }

  // A remount (StrictMode, hot reload) stops every action, so forget the one that was playing or she is left in her bind pose.
  useEffect(() => () => void (current.current = null), [actions])

  // Her behaviour follows the welcome state.
  useEffect(() => {
    const timers: number[] = []
    const at = (ms: number, fn: () => void) => void timers.push(window.setTimeout(fn, ms))
    const b = busy.current
    b.wait = Infinity
    if (greeting === 'pending') {
      lookOn.current = false
      play('desk_read', 0.3)
    } else if (greeting === 'approaching') {
      if (prefersReducedMotion()) {
        lookOn.current = true
        play('desk_idle', 0.2)
        at(300, () => useLibrary.getState().setGreeting('talking'))
      } else if (useLibrary.getState().skipped) {
        // Someone in a hurry: she is already looking up.
        lookOn.current = true
        play('wave', 0.25, true)
        at(1100, () => useLibrary.getState().setGreeting('talking'))
      } else {
        // Beat by beat, while the camera settles (1.6 s): keep reading a moment, then notice.
        at(700, () => play('desk_notice', 0.45, true)) // close the ledger 0.2-0.9 s in, head up 0.8-1.7 s in
        at(1600, () => (lookOn.current = true)) // her eyes find the visitor as her head comes up
        at(2750, () => play('wave', 0.55, true))
        at(4300, () => useLibrary.getState().setGreeting('talking'))
      }
    } else if (greeting === 'talking') {
      lookOn.current = true
      play('talk', 0.6)
      if (!prefersReducedMotion()) {
        at(1500, () => {
          play('desk_idle', 0.8)
          Object.assign(b, { name: 'offer', t: 0 })
        })
        b.wait = 1.2
      }
    } else if (greeting === 'done') {
      play('desk_idle', 0.6)
      if (!prefersReducedMotion()) Object.assign(b, b.name === 'sip' ? {} : { name: 'nod', t: 0 }, { wait: 2 })
      // Back to her ledger, but not while the visitor is still standing in front of her.
      const settle = () => {
        if (camera.position.distanceTo(DESK_SPOT) < 2.4) return at(1500, settle)
        lookOn.current = false
        b.wait = Infinity
        play('desk_read', 1.2)
      }
      at(7000, settle)
    }
    return () => timers.forEach((t) => window.clearTimeout(t))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [greeting, actions])

  // The camera settles across the counter from her when the welcome starts.
  useEffect(() => {
    // On the way in from the garden the entrance has the camera, and brings it here itself.
    if (greeting !== 'approaching' || useLibrary.getState().entry !== 'inside') return
    const from = camera.position.clone()
    const q0 = camera.quaternion.clone()
    const q1 = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(DESK_SPOT, FACE, camera.up))
    if (from.distanceTo(DESK_SPOT) < 0.05) return
    camLock.busy = true
    const p = { t: 0 }
    const tw = gsap.to(p, {
      t: 1,
      duration: prefersReducedMotion() ? 0.01 : 1.6,
      ease: 'power2.inOut',
      onUpdate: () => {
        camera.position.lerpVectors(from, DESK_SPOT, p.t)
        camera.quaternion.slerpQuaternions(q0, q1, p.t)
      },
      onComplete: () => {
        camLock.busy = false
        camLock.resync = true
      },
    })
    return () => {
      tw.kill()
      camLock.busy = false
      camLock.resync = true
    }
  }, [greeting, camera])

  /** What she is in the middle of, if anything. */
  const whatNow = (dt: number): Pose | null => {
    const b = busy.current
    if (import.meta.env.DEV) {
      const held = (window as unknown as { __gesture?: [GestureName | 'point', number] }).__gesture
      if (held) return held[0] === 'point' ? pointAt(lineAt(held[1]), 1) : GESTURES[held[0]].pose(held[1])
    }
    // A line in the book that the visitor is looking at comes before anything else, once she has put her cup down.
    const line = greeting === 'talking' && !prefersReducedMotion() ? desk.line : -1
    if (line >= 0 && b.name && b.name !== 'sip') {
      const g = GESTURES[b.name]
      b.t = Math.max(b.t, g.seconds * 0.7) // finish up
    }
    if (line >= 0 && !b.name && (b.point < 0.02 || line < 3 === b.line < 3)) b.line = line
    const pointing = line >= 0 && !b.name && line < 3 === b.line < 3
    b.point = THREE.MathUtils.damp(b.point, pointing ? 1 : 0, 5.5, dt)
    if (b.line >= 0) {
      lineAt(b.line, tmp.to)
      if (b.point < 0.02 && !pointing) b.line = -1
      else {
        if (b.point < 0.05) tmp.line.copy(tmp.to)
        tmp.line.lerp(tmp.to, 1 - Math.exp(-9 * dt))
        b.wait = 1.6
        return pointAt(tmp.line, b.point)
      }
    }
    if (b.name) {
      const g = GESTURES[b.name]
      b.t += dt
      if (b.t < g.seconds) return g.pose(b.t)
      b.name = null
      b.wait = 0.9 + Math.random() * 1.6
    }
    b.wait -= dt
    if (b.wait > 0 || !lookOn.current) return null
    if (!b.left.length) b.left = [...PASTIMES].sort(() => Math.random() - 0.5)
    b.name = b.left.pop()!
    b.t = 0
    b.wait = Infinity
    return null
  }

  const tmp = useMemo(() => ({ d: new THREE.Vector3(), to: new THREE.Vector3(), line: new THREE.Vector3(), hp: new THREE.Vector3(), q: new THREE.Quaternion(), pq: new THREE.Quaternion(), look: new THREE.Quaternion(), e: new THREE.Euler() }), [])
  useFrame((_, dt) => {
    if (root.current && !(root.current.visible = roomInView(camera.position.z))) return
    // Walking up to the desk is enough to say hello.
    if (entry === 'inside' && greeting === 'pending' && !camLock.busy && !useLibrary.getState().touring) {
      const dx = camera.position.x - DESK_SPOT.x
      const dz = camera.position.z - DESK_SPOT.z
      if (dx * dx + dz * dz < NEAR * NEAR) greetHridya()
    }
    // Once she has looked up, her head follows the visitor a little (on top of the animation).
    lookWeight.current = THREE.MathUtils.damp(lookWeight.current, lookOn.current ? 1 : 0, 2.2, dt)
    const pose = whatNow(Math.min(dt, 0.05))
    if (lookWeight.current < 0.01 && !pose) return rig.carry(false, dt)
    keepPose()
    scene.updateMatrixWorld()
    rig.lean(pose?.lean ?? 0)
    const w = lookWeight.current * (pose?.eyes ?? 1)
    head.getWorldPosition(tmp.hp)
    const d = tmp.d.copy(camera.position).sub(tmp.hp)
    const yaw = THREE.MathUtils.clamp(Math.atan2(d.x, d.z), -0.6, 0.6) * w + (pose?.turn ?? 0)
    const pitch = THREE.MathUtils.clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.35, 0.35) * w + (pose?.nod ?? 0)
    tmp.look.setFromEuler(tmp.e.set(pitch, yaw, pose?.tilt ?? 0, 'YXZ'))
    head.getWorldQuaternion(tmp.q)
    head.parent!.getWorldQuaternion(tmp.pq)
    // Undo whatever pitch the clip has the head at (reading pose looks down), then aim.
    tmp.q.premultiply(tmp.look)
    head.quaternion.copy(tmp.pq.invert().multiply(tmp.q))
    if (pose) rig.arms(pose)
    rig.carry(!!pose?.cup, dt)
  })

  return (
    <group position={STAND}>
      <group ref={root} onClick={(e) => (e.stopPropagation(), greetHridya())}>
        <primitive object={scene} />
      </group>
      {/* Afternoon light for her: a warm window key, a wide soft fill from the other side so no half of her face goes
          dark, and a gentle rim on her hair. All three fade out by the edge of the desk. They stay on while she is out
          of sight: every surface in the library is redrawn from scratch when the number of lamps changes, which shows. */}
      <spotLight position={[-1.3, 2.2, 2.1]} target={aim} color="#ffe0b8" intensity={11} distance={5} angle={0.36} penumbra={1} decay={1.5} />
      <spotLight position={[1.5, 1.7, 2.2]} target={aim} color="#fff0e0" intensity={7} distance={5} angle={0.36} penumbra={1} decay={1.5} />
      <spotLight position={[1.0, 2.5, -1.3]} target={aim} color="#ffd09a" intensity={11} distance={3.6} angle={0.4} penumbra={1} decay={1.6} />
      <primitive object={aim} position={[0, 1.32, 0]} />
    </group>
  )
}

preloadModel(HRIDYA_URL)
