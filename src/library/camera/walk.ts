import type { Vector3 } from 'three'

const clamp = (x: number) => Math.min(1, Math.max(0, x))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const ss = (x: number, a: number, b: number) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

// The arrival's score: one clock, in seconds, that the camera, the doors, the cat, the light and the sound all read.
//   0.0-0.6 the words fade, the cat looks up · 0.6-2.5 up the path · 2.5-4.0 the doors swing in · 4.0-6.0 through and inside

export const LENGTH = 6
export const DOORS = [2.5, 4.0] as const
/** t is the time since the visitor set off (-1 = still on the path); open is how far the doors have swung, 0..1. */
export const WALK = { t: -1, open: 0 }

/** Distance along the path: time, z, speed. Joined smoothly, with nearly the same pace from the steps to the reading room. */
const KEYS = [
  [0.25, 23.2, 0],
  [2.5, 13.2, -4.6],
  [4.0, 8.5, -2.7],
  [6.0, 3.9, 0],
] as const

function along(t: number) {
  if (t <= KEYS[0][0]) return KEYS[0][1]
  for (let i = 1; i < KEYS.length; i++) {
    const [t0, z0, v0] = KEYS[i - 1]
    const [t1, z1, v1] = KEYS[i]
    if (t > t1) continue
    const h = t1 - t0
    const u = (t - t0) / h
    const u2 = u * u
    const u3 = u2 * u
    return (2 * u3 - 3 * u2 + 1) * z0 + (u3 - 2 * u2 + u) * h * v0 + (3 * u2 - 2 * u3) * z1 + (u3 - u2) * h * v1
  }
  return KEYS[KEYS.length - 1][1]
}

/** Footfalls: the first as the visitor sets off, the last as they come to rest. */
export const PACE = 2.3
export const FIRST_STEP = 0.55
export const STEPS = Array.from({ length: 12 }, (_, i) => FIRST_STEP + i / PACE)

/** Where the visitor's eyes are at time t, and which way they look (yaw left +, pitch up +). `eye` is standing height indoors. */
export function stride(t: number, eye: number, pos: Vector3) {
  const z = along(t)
  const bob = ss(t, 0.5, 1.4) * (1 - ss(t, 4.9, 5.8)) * 0.013
  // Up three steps: the ground outside is 0.3 m below the floor.
  pos.set(0, lerp(eye, 1.3, ss(z, 6.7, 8.3)) - bob * Math.cos((t - FIRST_STEP) * PACE * Math.PI * 2), z)
  return {
    pitch: 0.1 * ss(t, 0.8, 3.3) - 0.167 * ss(t, 4.1, 6),
    yaw: 0.16 * ss(t, 4.3, 6),
    /** 1 = the long, shifted lens of the first view, 0 = the wider one indoors. */
    lens: 1 - ss(t, 0.3, 3.4),
  }
}

/** Heavy doors: slow to start, slow to stop, the right one a breath behind. */
export const swing = (t: number, late = 0) => {
  const k = clamp((t - DOORS[0] - late) / (DOORS[1] - DOORS[0] - 0.12))
  return k * k * k * (k * (6 * k - 15) + 10)
}

let skipper: (() => void) | null = null
export const onSkip = (f: (() => void) | null) => void (skipper = f)
export const skipWalk = () => skipper?.()
