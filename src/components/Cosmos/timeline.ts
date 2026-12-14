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

/**
 * A route through the shapes. The home page runs genesis → the work → pathways; the optional origins page runs the
 * history of curiosity (genesis → … → the name). Indices are shape indices, so the engine draws the same formations.
 */
export type Sequence = { shapes: number[]; segs: number[]; total: number }

const HOLD_START = 0.35
const HOLD_END = 0.6
/** Scroll weight of the morph from shape a to shape b. */
const weight = (a: number, b: number) =>
  b === FLOW_INDEX ? 1.3 : isWorld(a) && isWorld(b) ? 1.15 : a === GENESIS_INDEX || b === NAME_INDEX ? 1.1 : a === CORE_INDEX || b === CORE_INDEX ? 1 : 0.85
/** Share of a segment spent holding its first shape before the morph starts. Worlds hold longer, so there's time to read. */
const holdShare = (shape: number) => (isWorld(shape) ? 0.55 : shape === CORE_INDEX ? 0.4 : 0.3)

export function makeSequence(shapes: number[]): Sequence {
  const segs = shapes.slice(1).map((b, k) => weight(shapes[k], b))
  return { shapes, segs, total: HOLD_START + segs.reduce((a, b) => a + b, 0) + HOLD_END }
}

/** Home: the name, then the solar system of the work as a brief way into the project index. */
export const HOME = makeSequence([GENESIS_INDEX, CORE_INDEX])
/** The pathways map, on its own after the projects. */
export const PATHWAYS = makeSequence([FLOW_INDEX])
/** Origins: the standalone history of curiosity, ending on the name. */
export const ORIGINS = makeSequence(Array.from({ length: NAME_INDEX + 1 }, (_, k) => k))

/** Height of a sequence's scroll track, in svh: one screen plus ~63svh per unit of scroll weight. */
export const trackSvh = (seq: Sequence) => Math.round(100 + seq.total * 63)

export type Stage = { a: number; b: number; t: number }

/** Scroll progress (0–1) → which two shapes are blending and how far (t, 0–1). */
export function timeline(p: number, seq: Sequence = HOME): Stage {
  const { shapes, segs, total } = seq
  let x = Math.min(Math.max(p, 0), 1) * total
  if (x < HOLD_START) return { a: shapes[0], b: shapes[0], t: 0 }
  x -= HOLD_START
  for (let k = 0; k < segs.length; k++) {
    if (x < segs[k]) {
      const local = x / segs[k]
      const hold = holdShare(shapes[k])
      return { a: shapes[k], b: shapes[k + 1], t: Math.min(Math.max((local - hold) / (1 - hold), 0), 1) }
    }
    x -= segs[k]
  }
  const last = shapes[shapes.length - 1]
  return { a: last, b: last, t: 0 }
}

/** The shape that dominates at this stage. */
export const dominant = (s: Stage) => (s.t > 0.5 ? s.b : s.a)

/** Scroll progress at the middle of a shape's hold, for jumping straight to it. Unknown shapes map to the start. */
export function holdProgress(shape: number, seq: Sequence = HOME): number {
  const { shapes, segs, total } = seq
  const k = Math.max(0, shapes.indexOf(shape))
  if (segs.length === 0) return 0.5
  if (k === 0) return (HOLD_START + holdShare(shapes[0]) * segs[0]) / 2 / total
  if (k === shapes.length - 1) return (total - HOLD_END * 0.4) / total
  const before = segs.slice(0, k).reduce((a, b) => a + b, 0)
  return (HOLD_START + before + (holdShare(shapes[k]) / 2) * segs[k]) / total
}
