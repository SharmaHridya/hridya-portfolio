import { useEffect, useRef, useState } from 'react'
import type { CrowdAgent } from 'recast-navigation'
import * as THREE from 'three'
import type { Marker, Vec2 } from '../world/layout'
import { AGENT, getNav, snapToFloor } from './navigation'

// A body that walks on the navmesh. It owns one crowd agent and adds what the crowd doesn't do: arrival
// detection, facing, and easing in and out of seats (seats sit inside furniture colliders, off the navmesh,
// so the agent waits at the approach point while the body eases onto the chair).

const tmp = new THREE.Vector3()
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)

export type WalkerOptions = { maxSpeed: number; maxAcceleration?: number; separationWeight?: number }

export class Walker {
  agent: CrowdAgent
  /** Where the body is drawn (eases onto seats; otherwise follows the agent). */
  readonly position = new THREE.Vector3()
  yaw = 0
  target: THREE.Vector3 | null = null
  facing: number | null = null
  seat: Marker['seat'] | null = null
  private seatT = 0
  private seatDir: 0 | 1 | -1 = 0
  private pending: THREE.Vector3 | null = null
  private stuck = 0
  private lastDist = Infinity

  constructor(spawn: Vec2, opts: WalkerOptions, yaw = 0) {
    const nav = getNav()
    if (!nav) throw new Error('Navigation is not ready')
    const p = snapToFloor(spawn[0], spawn[1]) ?? new THREE.Vector3(spawn[0], 0, spawn[1])
    this.agent = nav.crowd.addAgent(
      { x: p.x, y: p.y, z: p.z },
      {
        radius: AGENT.radius,
        height: AGENT.height,
        maxSpeed: opts.maxSpeed,
        maxAcceleration: opts.maxAcceleration ?? 8,
        separationWeight: opts.separationWeight ?? 1.6,
        collisionQueryRange: 2.2,
        pathOptimizationRange: 6,
      },
    )
    this.position.copy(p)
    this.yaw = yaw
  }

  get seated() {
    return this.seat !== null && this.seatT >= 1 && this.seatDir === 0
  }
  /** Sitting down or standing up. */
  get transitioning() {
    return this.seatDir !== 0
  }
  get speed() {
    const v = this.agent.velocity()
    return Math.hypot(v.x, v.z)
  }
  get moving() {
    return this.speed > 0.12 && !this.seat
  }

  /** Walk to a floor point. If seated, stand up first. Returns false if the point is unreachable. */
  goTo(x: number, z: number) {
    const p = snapToFloor(x, z)
    if (!p) return false
    if (this.seat) {
      this.pending = p
      this.standUp()
      return true
    }
    this.target = p
    this.facing = null
    this.stuck = 0
    this.lastDist = Infinity
    this.agent.requestMoveTarget({ x: p.x, y: p.y, z: p.z })
    return true
  }

  goToMarker(m: Marker) {
    const ok = this.goTo(m.position[0], m.position[1])
    return ok
  }

  /** Direct steering (keyboard / joystick), in world units per second. */
  drive(vx: number, vz: number) {
    if (this.seat) {
      if (Math.hypot(vx, vz) > 0.1) this.standUp()
      return
    }
    this.target = null
    this.pending = null
    this.agent.requestMoveVelocity({ x: vx, y: 0, z: vz })
  }

  stop() {
    this.target = null
    this.agent.resetMoveTarget()
  }

  /** True once the agent has reached its target (or got as close as the crowd allows). */
  arrived() {
    if (!this.target) return !this.seat || this.seated
    const a = this.agent.position()
    const dist = Math.hypot(a.x - this.target.x, a.z - this.target.z)
    return dist < 0.22 || this.stuck > 1.8
  }

  sit(m: Marker) {
    if (!m.seat) return
    this.agent.resetMoveTarget()
    this.target = null
    this.seat = m.seat
    this.seatDir = 1
  }

  standUp() {
    if (!this.seat) return
    this.seatDir = -1
  }

  faceTowards(yaw: number) {
    this.facing = yaw
  }

  teleport(x: number, z: number) {
    const p = snapToFloor(x, z)
    if (!p) return
    this.seat = null
    this.seatT = 0
    this.seatDir = 0
    this.target = null
    this.agent.teleport({ x: p.x, y: p.y, z: p.z })
    this.position.copy(p)
  }

  update(dt: number) {
    const a = this.agent.interpolatedPosition
    const agentPos = tmp.set(a.x, a.y, a.z)

    // Progress / stuck detection while walking to a target.
    if (this.target) {
      const dist = Math.hypot(a.x - this.target.x, a.z - this.target.z)
      if (dist > this.lastDist - 0.004 && dist < 1.4) this.stuck += dt
      else this.stuck = Math.max(0, this.stuck - dt)
      this.lastDist = dist
    }

    if (this.seat) {
      this.seatT = THREE.MathUtils.clamp(this.seatT + (this.seatDir * dt) / 0.7, 0, 1)
      if (this.seatDir === 1 && this.seatT >= 1) this.seatDir = 0
      if (this.seatDir === -1 && this.seatT <= 0) {
        this.seatDir = 0
        this.seat = null
        if (this.pending) {
          const p = this.pending
          this.pending = null
          this.goTo(p.x, p.z)
        }
      }
    }

    if (this.seat) {
      const k = easeInOut(this.seatT)
      this.position.set(
        THREE.MathUtils.lerp(agentPos.x, this.seat.position[0], k),
        agentPos.y,
        THREE.MathUtils.lerp(agentPos.z, this.seat.position[1], k),
      )
      this.yaw = dampAngle(this.yaw, this.seat.facing, 10, dt)
      return
    }

    this.position.copy(agentPos)
    const v = this.agent.velocity()
    const speed = Math.hypot(v.x, v.z)
    if (speed > 0.15) this.yaw = dampAngle(this.yaw, Math.atan2(v.x, v.z), 10, dt)
    else if (this.facing !== null) this.yaw = dampAngle(this.yaw, this.facing, 6, dt)
  }

  /** 0 standing … 1 fully seated, eased. Characters use it to lower themselves onto the chair. */
  get seatAmount() {
    return this.seat ? easeInOut(this.seatT) : 0
  }

  dispose() {
    const nav = getNav()
    nav?.crowd.removeAgent(this.agent)
  }
}

/**
 * Owns a Walker for the lifetime of a mount. Created inside an effect (not useMemo) so React's StrictMode
 * double mount can't leave a component holding a walker whose crowd agent was already removed.
 */
export function useWalker(make: () => Walker) {
  const [walker, setWalker] = useState<Walker | null>(null)
  const factory = useRef(make)
  useEffect(() => {
    const w = factory.current()
    setWalker(w)
    return () => {
      w.dispose()
      setWalker(null)
    }
  }, [])
  return walker
}

export function dampAngle(from: number, to: number, lambda: number, dt: number) {
  let d = to - from
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  return from + d * (1 - Math.exp(-lambda * dt))
}
