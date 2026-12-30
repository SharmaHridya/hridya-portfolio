import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useLibrary } from '../store'
import { EYE, walkable } from '../world/worldLayout'
import { camLock } from './lock'
import { standable } from '../world/paths'

// Inside the reading room: drag to look around, WASD / arrow keys or the touch joystick to walk. Movement is eased and stays on the
// walkable floor, sliding along furniture rather than stopping dead. Click-to-walk arrives in stage 2.

const SPEED = 1.6 // m/s, an unhurried stroll
const LOOK = 0.0032 // radians per pixel dragged

export function FirstPerson() {
  const { camera, gl } = useThree()
  const active = useLibrary((s) => s.entry === 'inside')
  const yaw = useRef(0)
  const pitch = useRef(0)
  const keys = useRef(new Set<string>())
  const vel = useRef(new THREE.Vector2())

  useEffect(() => {
    if (!active) return
    const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ')
    yaw.current = e.y
    pitch.current = e.x
    const el = gl.domElement
    let drag: { id: number; x: number; y: number } | null = null // one finger looks while another holds the joystick
    const down = (ev: PointerEvent) => {
      drag ??= { id: ev.pointerId, x: ev.clientX, y: ev.clientY }
    }
    const move = (ev: PointerEvent) => {
      if (!drag || ev.pointerId !== drag.id || camLock.busy) return
      if (useLibrary.getState().touring) {
        // A real drag wanders off the tour; a click doesn't, nor does a vertical swipe (that's the next stop).
        const dx = Math.abs(ev.clientX - drag.x)
        const dy = Math.abs(ev.clientY - drag.y)
        if (ev.pointerType === 'touch' ? dx < 24 || dx < dy * 1.5 : dx + dy < 8) return
        useLibrary.getState().leaveTour()
        camLock.resync = true
        drag = { id: drag.id, x: ev.clientX, y: ev.clientY }
        return
      }
      yaw.current += (ev.clientX - drag.x) * LOOK
      pitch.current = THREE.MathUtils.clamp(pitch.current + (ev.clientY - drag.y) * LOOK, -1.1, 1.1)
      drag = { id: drag.id, x: ev.clientX, y: ev.clientY }
    }
    const up = (ev: PointerEvent) => {
      if (ev.pointerId === drag?.id) drag = null
    }
    const kd = (ev: KeyboardEvent) => {
      const t = ev.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return
      if (!ev.repeat) keys.current.add(ev.key.toLowerCase())
    }
    const ku = (ev: KeyboardEvent) => keys.current.delete(ev.key.toLowerCase())
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup', ku)
    const k = keys.current
    return () => {
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('keydown', kd)
      window.removeEventListener('keyup', ku)
      k.clear()
    }
  }, [active, camera, gl])

  useFrame((_, dt) => {
    if (!active || camLock.busy) return
    const lib = useLibrary.getState()
    // Reaching the desk ends the walk, even with the key still held.
    if (lib.greeting === 'approaching') keys.current.clear()
    if (lib.touring) {
      if (lib.zone || lib.indexOpen || lib.helpOpen) return
      const walking = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].some((k) => keys.current.has(k))
      if (!walking) return
      lib.leaveTour()
      camLock.resync = true
    }
    if (camLock.resync) {
      const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ')
      yaw.current = e.y
      pitch.current = e.x
      vel.current.set(0, 0)
      camLock.resync = false
    }
    dt = Math.min(dt, 0.05)
    const k = keys.current
    const joy = useLibrary.getState().joystick
    const f = joy.y + (k.has('w') || k.has('arrowup') ? 1 : 0) - (k.has('s') || k.has('arrowdown') ? 1 : 0)
    const s = joy.x + (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0)
    // Forward is -Z rotated by yaw.
    const sin = Math.sin(yaw.current)
    const cos = Math.cos(yaw.current)
    const want = new THREE.Vector2(-sin * f + cos * s, -cos * f - sin * s)
    if (want.lengthSq() > 1) want.normalize()
    want.multiplyScalar(SPEED)
    vel.current.lerp(want, 1 - Math.exp(-dt * 8))
    const p = camera.position
    // The tour leans in closer than anyone can stand: step back to the floor first.
    if (!walkable(p.x, p.z)) {
      const spot = standable(p.x, p.z)
      p.lerp(spot.setY(p.y), 1 - Math.exp(-dt * 9))
      if (Math.hypot(p.x - spot.x, p.z - spot.z) < 0.01) p.set(spot.x, p.y, spot.z)
    }
    const nx = p.x + vel.current.x * dt
    const nz = p.z + vel.current.y * dt
    if (walkable(nx, nz)) p.set(nx, p.y, nz)
    else if (walkable(nx, p.z)) p.x = nx
    else if (walkable(p.x, nz)) p.z = nz
    // A gentle head bob while walking.
    const speed = vel.current.length()
    p.y = THREE.MathUtils.lerp(p.y, EYE + Math.sin(performance.now() * 0.009) * 0.018 * Math.min(1, speed / SPEED), 0.2)
    camera.quaternion.setFromEuler(new THREE.Euler(pitch.current, yaw.current, 0, 'YXZ'))
  })

  return null
}
