import gsap from 'gsap'
import * as THREE from 'three'
import { prefersReducedMotion } from '../store'
import { STOPS } from '../tour'
import { route } from '../world/paths'
import { EYE, LAYOUT, v3 } from '../world/worldLayout'
import { camLock } from './lock'

// Camera poses for the tour, and the one way the camera glides between any two places in the room.

export const INSIDE = v3(LAYOUT.markers.entry_spawn.pos).setY(EYE)
export const ROOM_LOOK = new THREE.Vector3(-0.6, 1.35, 0.2)

const UP = new THREE.Vector3(0, 1, 0)

const pathBetween = (from: THREE.Vector3, to: THREE.Vector3) => new THREE.CatmullRomCurve3(route(from, to), false, 'centripetal')

export const facing = (pos: THREE.Vector3, look: THREE.Vector3) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, look, UP))

export type Pose = { pos: THREE.Vector3; quat: THREE.Quaternion }

const POSES: Pose[] = STOPS.map((s) => {
  if (s.id === 'enter') return { pos: INSIDE, quat: facing(INSIDE, ROOM_LOOK) }
  // Close enough to the project shelf to read the spines.
  if (s.id === 'projects') {
    const pos = new THREE.Vector3(-3.55, 1.56, -3.55)
    return { pos, quat: facing(pos, new THREE.Vector3(-3.55, 1.42, -4.7)) }
  }
  const zone = LAYOUT.zones[s.id]
  const pos = v3(zone.stand).setY(EYE)
  return { pos, quat: facing(pos, v3(zone.look)) }
})
const LEGS = POSES.slice(1).map((p, i) => pathBetween(POSES[i].pos, p.pos))

export const poseOf = (stop: number) => POSES[stop]

/** The camera's place at `at` stops along the tour. It lingers near each stop and hurries between them. */
export function tourPose(at: number, out: Pose) {
  const i = Math.min(LEGS.length - 1, Math.max(0, Math.floor(at)))
  const f = THREE.MathUtils.smoothstep(at - i, 0.04, 0.96)
  LEGS[i].getPointAt(f, out.pos)
  out.quat.slerpQuaternions(POSES[i].quat, POSES[i + 1].quat, f)
}

/** Glides the camera to a pose, keeping first-person controls out of the way. Returns the function that stops it. */
export function glide(camera: THREE.Camera, to: Pose, done?: () => void) {
  const from = { pos: camera.position.clone(), quat: camera.quaternion.clone() }
  const path = pathBetween(from.pos, to.pos)
  const release = () => {
    camLock.busy = false
    camLock.resync = true
  }
  const p = { t: 0 }
  camLock.busy = true
  const tween = gsap.to(p, {
    t: 1,
    duration: prefersReducedMotion() ? 0.01 : THREE.MathUtils.clamp(0.7 + path.getLength() * 0.1, 0.8, 1.9),
    ease: 'power3.inOut',
    onUpdate: () => {
      camLock.busy = true
      path.getPointAt(p.t, camera.position)
      camera.quaternion.slerpQuaternions(from.quat, to.quat, p.t)
    },
    onComplete: () => {
      release()
      done?.()
    },
  })
  return () => {
    if (!tween.isActive() && tween.progress() === 1) return
    tween.kill()
    release()
  }
}
