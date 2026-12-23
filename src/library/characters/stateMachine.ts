import { Walker } from '../nav/Walker'
import { markerByName, type Marker } from '../world/layout'
import type { CharacterDef, CharacterState, RoutineStep } from './config'

// The NPC state machine. One instance per character, independent of how the character is drawn:
//
//   idle ─┐            ┌─> sit ──────┐
//         ├─> walk ──> ├─> interact ─┼─> walk (next step) …
//         │            └─> idle ─────┘
//         └─ after the last step ──> return (walk home) ──> first step again
//
// A `leave` step hides the character at its marker and respawns it at its spawn point after the step's duration.

/** Markers currently claimed, by owner id. Shared by NPCs and the visitor so nobody sits on anybody. */
export const reservations = new Map<string, string>()

export function reserve(owner: string, marker: string | null) {
  for (const [m, o] of reservations) if (o === owner) reservations.delete(m)
  if (marker) reservations.set(marker, owner)
}

const rand = ([a, b]: [number, number]) => a + Math.random() * (b - a)

/** Out-of-the-way floor spot where a character who has left (or not yet arrived) waits, so it blocks nobody. */
const PARK: [number, number] = [8.35, 4.9]

export class RoutineBrain {
  state: CharacterState = 'idle'
  hidden = false
  private step = -1
  private timer = 0
  private current: Marker | null = null
  readonly walker: Walker
  readonly def: CharacterDef

  constructor(def: CharacterDef, walker: Walker) {
    this.def = def
    this.walker = walker
    const spawn = markerByName(def.spawn)
    const first = def.routine.findIndex((s) => s.marker === def.spawn)
    if (first >= 0) {
      // Start already in place (e.g. seated at the desk), with a shortened first stint.
      this.step = first
      this.arrive(def.routine[first], spawn, 0.5)
    } else {
      this.timer = (def.delay ?? 0) + 1 + Math.random() * 2
      this.state = 'idle'
      // A delayed arrival waits out of sight, then comes in through the door.
      this.hidden = !!def.delay
      if (this.hidden) walker.teleport(...PARK)
    }
  }

  private stepAt(i: number): RoutineStep | null {
    return this.def.routine[i] ?? null
  }

  private walkTo(marker: Marker, state: 'walk' | 'return' = 'walk') {
    this.current = marker
    reserve(this.def.id, marker.name)
    if (!this.walker.goToMarker(marker)) {
      // Unreachable (should not happen with a valid layout): skip it.
      this.timer = 0.5
      this.state = 'idle'
      return
    }
    this.state = state
  }

  private arrive(step: RoutineStep, marker: Marker, timeScale = 1) {
    this.current = marker
    reserve(this.def.id, marker.name)
    this.timer = rand(step.duration) * timeScale
    if (step.action === 'sit' && marker.seat) {
      this.walker.sit(marker)
      this.state = 'sit'
    } else if (step.action === 'leave') {
      this.hidden = true
      this.state = 'idle'
      this.walker.stop()
      this.walker.teleport(...PARK)
      reserve(this.def.id, null)
    } else {
      this.walker.faceTowards(marker.facing)
      this.state = step.action === 'interact' ? 'interact' : 'idle'
    }
  }

  /** Picks the next free step, skipping markers someone else is using. */
  private next() {
    const steps = this.def.routine
    for (let tries = 0; tries < steps.length; tries++) {
      this.step++
      if (this.step >= steps.length) {
        this.step = -1
        const home = markerByName(this.def.home)
        if (this.current?.name === home.name) continue
        this.walkTo(home, 'return')
        return
      }
      const s = steps[this.step]
      const owner = reservations.get(s.marker)
      if (owner && owner !== this.def.id) continue
      const m = markerByName(s.marker)
      if (this.current?.name === m.name && !this.walker.seat) {
        this.arrive(s, m)
        return
      }
      this.walkTo(m)
      return
    }
    // Everything is taken: wait a moment and try again.
    this.state = 'idle'
    this.timer = 2
  }

  /** Pick up again after an interruption (e.g. stopping to chat): re-issue the current walk, if any. */
  resume() {
    if ((this.state === 'walk' || this.state === 'return') && this.current) this.walker.goToMarker(this.current)
    else if (this.state !== 'sit') this.timer = Math.min(this.timer, 1.5)
  }

  update(dt: number) {
    this.walker.update(dt)
    switch (this.state) {
      case 'walk':
      case 'return': {
        if (this.walker.transitioning) return // standing up first
        if (!this.walker.arrived()) return
        if (this.state === 'return') {
          // Home: begin the routine again from its first step.
          this.step = -1
          const first = this.stepAt(0)
          if (first && first.marker === this.current?.name) {
            this.step = 0
            this.arrive(first, this.current)
          } else this.next()
          return
        }
        const step = this.stepAt(this.step)
        if (step && this.current) this.arrive(step, this.current)
        return
      }
      case 'sit':
      case 'interact':
      case 'idle': {
        if (this.walker.transitioning) return
        this.timer -= dt
        if (this.timer > 0) return
        if (this.hidden) {
          // Come back in through the entrance.
          const spawn = markerByName(this.def.spawn)
          this.walker.teleport(spawn.position[0], spawn.position[1])
          this.hidden = false
          this.current = spawn
          this.step = -1
          this.next()
          return
        }
        this.next()
      }
    }
  }
}
