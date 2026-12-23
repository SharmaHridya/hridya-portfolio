import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { dampAngle, useWalker, Walker } from '../nav/Walker'
import { snapToFloor } from '../nav/navigation'
import { useLibrary } from '../store'
import { markerByName, zoneById } from '../world/layout'
import { CharacterBody } from './CharacterBody'
import type { CharacterDef, CharacterState } from './config'
import { reserve, RoutineBrain } from './stateMachine'

// Hridya, the librarian. Her welcome is a short script layered over the normal routine:
//
//   waiting ─(visitor starts exploring)─> entering ─> waving ─> talking ─(choice)─> guiding ─> routine
//                                                                     └─(skip)───────────────> routine
//
// Clicking her at any time starts a fresh chat: she stops, turns to the visitor and asks again.

type Phase = 'waiting' | 'entering' | 'waving' | 'talking' | 'guiding' | 'routine'

export const hridyaRuntime: { walker: Walker | null } = { walker: null }

const MEET_DISTANCE = 1.3

export function Hridya({ def, player }: { def: CharacterDef; player: () => Walker | null }) {
  // Waits at the edge of the doorway (clear of visitors coming in) until the visitor starts exploring.
  const walker = useWalker(() => new Walker([6.75, 6.4], { maxSpeed: def.speed }, Math.PI))
  return walker ? <HridyaBody def={def} player={player} walker={walker} /> : null
}

function HridyaBody({ def, player, walker }: { def: CharacterDef; player: () => Walker | null; walker: Walker }) {
  const brain = useRef<RoutineBrain | null>(null)
  const phase = useRef<Phase>('waiting')
  const state = useRef<CharacterState>('idle')
  const timer = useRef(0)
  const anchor = useRef(new THREE.Vector3())
  const hidden = useRef(true)

  useEffect(() => {
    hridyaRuntime.walker = walker
    return () => {
      hridyaRuntime.walker = null
      reserve(def.id, null)
    }
  }, [walker, def.id])

  const faceVisitor = (dt: number) => {
    const p = player()
    if (!p) return
    walker.yaw = dampAngle(walker.yaw, Math.atan2(p.position.x - walker.position.x, p.position.z - walker.position.z), 8, dt)
  }

  /** A floor point just in front of the visitor, on the side Hridya is coming from. */
  const meetPoint = () => {
    const p = player()
    if (!p) return null
    const dir = new THREE.Vector3().subVectors(walker.position, p.position).setY(0)
    if (dir.lengthSq() < 0.01) dir.set(0, 0, 1)
    dir.normalize().multiplyScalar(MEET_DISTANCE)
    anchor.current.copy(p.position)
    return snapToFloor(p.position.x + dir.x, p.position.z + dir.z)
  }

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const s = useLibrary.getState()
    const p = player()

    // A chat started by clicking her, from any phase after the welcome.
    if (s.greeting === 'talking' && (phase.current === 'routine' || phase.current === 'guiding')) {
      walker.stop()
      if (walker.seat) walker.standUp()
      phase.current = 'talking'
      timer.current = 0
    }

    switch (phase.current) {
      case 'waiting': {
        state.current = 'idle'
        walker.update(dt)
        if (!s.intro && s.greeting === 'pending' && p) {
          hidden.current = false
          s.setGreeting('approaching')
          const m = meetPoint()
          if (m) walker.goTo(m.x, m.z)
          phase.current = 'entering'
          timer.current = 0
        }
        break
      }
      case 'entering': {
        walker.update(dt)
        timer.current += dt
        state.current = walker.speed > 0.15 ? 'walk' : 'idle'
        if (!p) break
        // The visitor wandered off: follow them (a few times, then greet wherever she is).
        if (p.position.distanceTo(anchor.current) > 1.5 && timer.current < 20) {
          const m = meetPoint()
          if (m) walker.goTo(m.x, m.z)
        }
        const close = walker.position.distanceTo(p.position) < MEET_DISTANCE + 0.35
        if (walker.arrived() || close || timer.current > 24) {
          walker.stop()
          state.current = 'idle'
          faceVisitor(dt)
          // Don't interrupt a panel or the index; wait until the visitor is back in the room.
          if (s.zone || s.indexOpen) break
          phase.current = 'waving'
          timer.current = 0
          s.greetCamera()
        }
        break
      }
      case 'waving': {
        walker.update(dt)
        faceVisitor(dt)
        state.current = 'wave'
        timer.current += dt
        if (timer.current > 2.1) {
          phase.current = 'talking'
          timer.current = 0
          s.setGreeting('talking')
        }
        break
      }
      case 'talking': {
        walker.update(dt)
        faceVisitor(dt)
        timer.current += dt
        // Talk while the question is being asked, then a friendly idle while the visitor chooses.
        state.current = timer.current < 2.6 ? 'interact' : 'idle'
        if (s.greeting === 'talking' && s.zone === null) break
        // Answered or dismissed.
        const choice = s.greetChoice
        if (choice && s.greeting === 'done') {
          const m = markerByName(zoneById(choice.zone).marker)
          // Walk over beside the spot, not onto the visitor's own marker.
          const side = new THREE.Vector3(Math.cos(m.facing), 0, -Math.sin(m.facing)).multiplyScalar(1.1)
          walker.goTo(m.position[0] + side.x, m.position[1] + side.z)
          phase.current = 'guiding'
          timer.current = 0
        } else {
          phase.current = 'routine'
          brain.current?.resume()
        }
        break
      }
      case 'guiding': {
        walker.update(dt)
        timer.current += dt
        state.current = walker.speed > 0.15 ? 'walk' : 'idle'
        // Linger by the spot for a moment, then go back to keeping the library.
        if ((walker.arrived() && timer.current > 4) || timer.current > 12) {
          phase.current = 'routine'
          brain.current?.resume()
        }
        break
      }
      case 'routine': {
        if (!brain.current) brain.current = new RoutineBrain(def, walker)
        brain.current.update(dt)
        state.current = brain.current.state
        break
      }
    }
  })

  return (
    <CharacterBody
      def={def}
      walker={walker}
      getState={() => state.current}
      isHidden={() => hidden.current || !!brain.current?.hidden}
      onSelect={() => {
        const s = useLibrary.getState()
        if (s.greeting === 'talking') return
        if (s.zone) s.closeZone()
        s.setGreeting('talking')
        s.greetCamera()
      }}
      hoverHint="Say hi"
    />
  )
}
