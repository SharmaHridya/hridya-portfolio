// The scroll timeline of the cosmos hero, shared by the particle engine and the overlays.
// Each shape holds for a moment, then morphs into the next one.

export const SHAPES = [
  'genesis',
  'galaxy',
  'earth',
  'pyramid',
  'press',
  'chip',
  'network',
  'name',
  'core',
  'world-cartverse',
  'world-inkwell',
  'world-urban',
  'world-hsn',
  'world-p2p',
  'flow',
] as const
export type ShapeName = (typeof SHAPES)[number]
export const GENESIS_INDEX = 0
export const NAME_INDEX = 7
/** The name collapses into a star, and the worlds (projects) spin out around it. */
export const CORE_INDEX = 8
export const WORLD_START = 9
export const WORLD_COUNT = 5
export const FLOW_INDEX = 14

export const isWorld = (k: number) => k >= WORLD_START && k < WORLD_START + WORLD_COUNT
/** History eras that get the year / title readout. */
export const isEra = (k: number) => k > GENESIS_INDEX && k <= NAME_INDEX

/** `passage` is the line shown while the previous shape morphs into this one. */
export type Era = { year: string; title: string; caption: string; passage?: string }

export const ERAS: Era[] = [
  { year: 't = 0', title: 'Genesis', caption: 'The universe bursts open, and a name is written in its first light.' },
  { year: '13.6B yrs ago', title: 'First light', caption: 'Hydrogen collapses into the first stars and galaxies.', passage: 'Leaving the singularity…' },
  { year: '4.5B yrs ago', title: 'Earth', caption: 'A rock with water and, eventually, curiosity.', passage: 'Cooling into worlds…' },
  { year: '2560 BCE', title: 'The pyramids of Giza', caption: 'Geometry, logistics and patience, stacked 146 metres high.', passage: 'Learning to build…' },
  { year: '1440', title: 'The printing press', caption: 'Ideas learn to copy themselves.', passage: 'Writing it all down…' },
  { year: '1947', title: 'The transistor', caption: 'Bell Labs flips the switch on the digital age.', passage: 'Teaching sand to think…' },
  { year: '2012', title: 'Deep learning', caption: 'Simulated neurons start to see.', passage: 'Wiring the neurons…' },
  { year: String(new Date().getFullYear()), title: 'Hridya', caption: 'One more curious mind, wiring it all together.', passage: 'Gathering the fragments…' },
  { year: 'Now', title: 'The work', caption: 'Five worlds, built so far.', passage: 'Everything I’ve built so far…' },
  { year: 'World 01', title: 'CartVerse', caption: '' },
  { year: 'World 02', title: 'Inkwell', caption: '' },
  { year: 'World 03', title: 'Urban Heat', caption: '' },
  { year: 'World 04', title: 'HSN Matcher', caption: '' },
  { year: 'World 05', title: 'P2P Storage', caption: '' },
  { year: 'Next', title: 'Where to next', caption: 'Follow a pathway into the rest of me.', passage: 'Where to next?' },
]

// Scroll weight of each morph (shape k → k+1).
const SEGMENTS = [
  1.1, // genesis → galaxy
  0.85, 0.85, 0.85, 0.85, 0.85, // galaxy … chip → network
  1.1, // network → name
  1, // name → core
  1, // core → first world
  1.15, 1.15, 1.15, 1.15, // world → world
  1.3, // last world → pathways
]
const HOLD_START = 0.35
const HOLD_END = 0.6
/** Share of segment k spent holding shape k before the morph starts. Worlds hold longer, so there's time to read. */
const holdShare = (k: number) => (isWorld(k) ? 0.55 : k === CORE_INDEX ? 0.4 : 0.3)
const TOTAL = HOLD_START + SEGMENTS.reduce((a, b) => a + b, 0) + HOLD_END

export type Stage = { a: number; b: number; t: number }

/** Scroll progress (0–1) → which two shapes are blending and how far (t, 0–1). */
export function timeline(p: number): Stage {
  let x = Math.min(Math.max(p, 0), 1) * TOTAL
  if (x < HOLD_START) return { a: 0, b: 0, t: 0 }
  x -= HOLD_START
  for (let k = 0; k < SEGMENTS.length; k++) {
    if (x < SEGMENTS[k]) {
      const local = x / SEGMENTS[k]
      const hold = holdShare(k)
      return { a: k, b: k + 1, t: Math.min(Math.max((local - hold) / (1 - hold), 0), 1) }
    }
    x -= SEGMENTS[k]
  }
  return { a: FLOW_INDEX, b: FLOW_INDEX, t: 0 }
}

/** The shape that dominates at this stage. */
export const dominant = (s: Stage) => (s.t > 0.5 ? s.b : s.a)

/** Scroll progress at the middle of shape k's hold, for jumping straight to it. */
export function holdProgress(k: number): number {
  if (k <= 0) return (HOLD_START + holdShare(0) * SEGMENTS[0]) / 2 / TOTAL
  if (k >= FLOW_INDEX) return (TOTAL - HOLD_END * 0.4) / TOTAL
  const before = SEGMENTS.slice(0, k).reduce((a, b) => a + b, 0)
  return (HOLD_START + before + (holdShare(k) / 2) * SEGMENTS[k]) / TOTAL
}
