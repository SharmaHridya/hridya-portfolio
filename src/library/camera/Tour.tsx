import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { prefersReducedMotion, useLibrary } from '../store'
import { STOPS, tourScroll } from '../tour'
import { glide, poseOf, tourPose, type Pose } from './tourPath'
import { camLock } from './lock'

// Scrolling through the library. The wheel moves the camera along the tour and it settles on the nearest stop; the
// navigation pill and arrows glide straight there. Dragging or walking leaves the tour, scrolling picks it up again.

const PER_STOP = 620 // px of scrolling between stops
const SETTLE = 170 // ms without scrolling before the camera leans to a stop
const LAST = STOPS.length - 1

/** Nothing else has the visitor's attention: no panel, dialog, conversation or scripted move. */
function free() {
  const s = useLibrary.getState()
  return s.entry === 'inside' && !s.zone && !s.indexOpen && !s.helpOpen && s.greeting !== 'approaching' && s.greeting !== 'talking'
}

export function Tour() {
  const { camera, gl } = useThree()
  const on = useLibrary((s) => s.entry === 'inside' && s.touring && !s.zone)
  const jump = useLibrary((s) => s.jump)
  const pose = useRef<Pose>({ pos: new THREE.Vector3(), quat: new THREE.Quaternion() })
  const lean = useRef({ x: 0, y: 0 })

  // Joining the tour, coming back from a panel, or choosing a stop: glide over from wherever the camera is.
  useEffect(() => {
    if (!on) return
    const { stop } = useLibrary.getState()
    tourScroll.at = tourScroll.to = stop
    const to = poseOf(stop)
    lean.current = { x: 0, y: 0 }
    if (camera.position.distanceTo(to.pos) < 0.02 && camera.quaternion.angleTo(to.quat) < 0.02) return
    return glide(camera, to)
  }, [on, jump, camera])

  useEffect(() => {
    let settle = 0
    let from = 0 // the stop this gesture started at
    let cooling = 0
    const onWheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement | null)?.closest?.('.lib-scroll, [role="dialog"]')) return
      const s = useLibrary.getState()
      const dy = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1)
      if (s.entry === 'outside') {
        // Scrolling on the garden path walks you in.
        if (s.arrived && s.intro && !s.indexOpen && dy > 4) s.startExploring()
        cooling = performance.now() + 400
        return
      }
      if (s.entry === 'entering') {
        // The way in is scrolled too (ui/Arrival.tsx).
        cooling = performance.now() + 400
        return
      }
      if (!free() || camLock.busy) return
      // Trackpads keep coasting after a gesture; don't let that carry on through the doors.
      if (s.entry === 'inside' && performance.now() < cooling) {
        cooling = performance.now() + 120
        return
      }
      if (!s.touring) {
        if (Math.abs(dy) > 4) s.goToStop(THREE.MathUtils.clamp(s.stop + Math.sign(dy), 0, LAST))
        cooling = performance.now() + 900
        return
      }
      if (!settle) from = s.stop
      if (prefersReducedMotion()) {
        // One stop per gesture, cut rather than flown.
        if (!settle && Math.abs(dy) > 4) s.goToStop(THREE.MathUtils.clamp(s.stop + Math.sign(dy), 0, LAST))
      } else tourScroll.to = THREE.MathUtils.clamp(tourScroll.to + THREE.MathUtils.clamp(dy, -140, 140) / PER_STOP, 0, LAST)
      window.clearTimeout(settle)
      settle = window.setTimeout(() => {
        settle = 0
        if (prefersReducedMotion()) return
        // A small scroll is enough to move on; it doesn't have to pass halfway.
        const moved = tourScroll.to - from
        tourScroll.to = Math.abs(moved) < 0.12 ? from : moved > 0 ? Math.ceil(tourScroll.to - 0.12) : Math.floor(tourScroll.to + 0.12)
      }, SETTLE)
    }
    // Phones: swipe up or down for the next or previous stop.
    let touch: { id: number; x: number; y: number } | null = null
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'touch') touch = { id: e.pointerId, x: e.clientX, y: e.clientY }
    }
    const up = (e: PointerEvent) => {
      if (!touch || e.pointerId !== touch.id) return
      const dx = e.clientX - touch.x
      const dy = e.clientY - touch.y
      touch = null
      const s = useLibrary.getState()
      if (!s.touring || !free() || Math.abs(dy) < 45 || Math.abs(dy) < Math.abs(dx) * 1.3) return
      s.goToStop(THREE.MathUtils.clamp(s.stop - Math.sign(dy), 0, LAST))
    }
    const el = gl.domElement
    window.addEventListener('wheel', onWheel, { passive: true })
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointerup', up)
    return () => {
      window.clearTimeout(settle)
      window.removeEventListener('wheel', onWheel)
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
    }
  }, [gl])

  const turn = useRef(new THREE.Quaternion())
  const euler = useRef(new THREE.Euler(0, 0, 0, 'YXZ'))
  useFrame((state, dt) => {
    if (!on || camLock.busy) return
    dt = Math.min(dt, 0.05)
    const still = prefersReducedMotion()
    tourScroll.at = still ? tourScroll.to : THREE.MathUtils.damp(tourScroll.at, tourScroll.to, 5.5, dt)
    if (Math.abs(tourScroll.at - tourScroll.to) < 0.0004) tourScroll.at = tourScroll.to
    const near = Math.round(tourScroll.at)
    if (near !== useLibrary.getState().stop) useLibrary.getState().setStop(near)
    tourPose(tourScroll.at, pose.current)
    camera.position.copy(pose.current.pos)
    camera.quaternion.copy(pose.current.quat)
    if (still) return
    // The view leans a little toward the pointer, so a stop never feels like a photograph.
    lean.current.x = THREE.MathUtils.damp(lean.current.x, -state.pointer.x * 0.045, 3, dt)
    lean.current.y = THREE.MathUtils.damp(lean.current.y, state.pointer.y * 0.025, 3, dt)
    camera.quaternion.multiply(turn.current.setFromEuler(euler.current.set(lean.current.y, lean.current.x, 0)))
  })

  return null
}
