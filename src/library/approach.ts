// The way in, from the misted glass to the library's door. The visitor drives it: scrolling moves `to`, and the camera,
// the gate and the mist all follow `at`, forwards or back. Plain numbers, shared by the opening (ui/Arrival.tsx), which
// runs before three.js has loaded, and the camera (camera/Entrance.tsx).

import { SMALL } from './small'

export const approach = {
  /** Where the visitor has asked to be and where they are, 0 (at the glass) to 1 (in the doorway). */
  to: 0,
  at: 0,
  /** How fast they are moving, in walks per second. */
  speed: 0,
  /** Being shown the way: it moves on by itself until they scroll. */
  led: false,
  /** Through the door: the last few paces to the desk are the library's own. */
  through: false,
  /** The pointer, -1 to 1 each way, y up. */
  look: { x: 0, y: 0 },
}

/** How much of the way in it takes for the mist to clear. */
export const MIST = 0.26

export const LED_SECONDS = 9
/** The quickest anyone can go, however hard they scroll, in walks per second. */
const HASTE = SMALL ? 0.32 : 0.24
/** How keenly they catch up. */
const PULL = SMALL ? 7 : 4.6 // a finger expects the picture to move with it

export function push(by: number) {
  approach.led = false
  approach.to = Math.min(1, Math.max(0, approach.to + by))
}

/** One frame of catching up with where the visitor has asked to be. */
export function follow(dt: number) {
  const a = approach
  if (a.led) a.to = Math.min(1, a.to + dt / LED_SECONDS)
  // Within a step of the door, go through it.
  else if (a.to > 0.95) a.to = 1
  // A spring that never overshoots: notches of a wheel come out as one even glide.
  const steps = Math.ceil(dt / 0.008)
  for (let i = 0; i < steps; i++) {
    const h = dt / steps
    a.speed += (PULL * PULL * (a.to - a.at) - 2 * PULL * a.speed) * h
    a.speed = Math.min(HASTE, Math.max(-HASTE, a.speed))
    a.at += a.speed * h
  }
  a.at = Math.min(1, Math.max(0, a.at))
}
