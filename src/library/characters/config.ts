// Character integration contract.
//
// Drop rigged GLB files at the paths below and they replace the placeholders automatically on the next load.
// Nothing else needs to change if the files follow these conventions:
//   • metres, Y up, feet at the origin, facing +Z (Meshy's default export after "Y-up / +Z forward")
//   • one skinned mesh with its animation clips embedded in the same file
//   • clip names can be anything: list them under `animations` below, in priority order
//
// Placeholders are used whenever a file is missing or fails to load, so the scene always works.

import type { ZoneId } from '../world/layout'
import { buildHridya, HRIDYA_HEIGHT } from './hridya/rig'
import type { ProceduralRig } from './useCharacterModel'

export type CharacterState = 'idle' | 'walk' | 'sit' | 'interact' | 'return' | 'wave'

/** The clips a character needs. `return` reuses `walk` unless a dedicated clip is listed. */
export type AnimationSlot = 'idle' | 'walk' | 'sit' | 'interact' | 'return' | 'wave'

export type AnimationMap = Partial<Record<AnimationSlot, string[]>>

export type RoutineStep = {
  marker: string
  /** What to do on arrival. `leave` hides the character at the marker and respawns it later at `spawn`. */
  action: 'idle' | 'sit' | 'interact' | 'leave'
  /** Seconds, picked at random in [min, max]. */
  duration: [number, number]
}

export type CharacterDef = {
  id: string
  label: string
  url: string
  /** Target standing height in metres; the model is scaled to it. Set `scale` instead to use a fixed factor. */
  height: number
  scale?: number
  /** Extra rotation (radians) if a model does not face +Z. */
  yawOffset?: number
  /** Vertical offset while seated, for clips whose hips are not authored at seat height. */
  sitOffset?: number
  animations: AnimationMap
  /** Crossfade time between clips, seconds. */
  fade?: number
  speed: number
  spawn: string
  /** Seconds before the character first appears. */
  delay?: number
  /** Where the character goes back to between routine loops (the `return` state). */
  home: string
  routine: RoutineStep[]
  placeholder: { body: string; accent: string; prop?: 'book' | 'notebook' | 'badge' }
  /** Clicking the character opens this zone. */
  zone?: ZoneId
  /** An unrigged base mesh plus the code that rigs it, used until `url` holds a rigged, animated file. */
  base?: string
  rig?: ProceduralRig
}

/** Common clip names from Meshy, Mixamo and other rigs. Matching is case-insensitive, and falls back to "contains". */
const COMMON: Required<Pick<AnimationMap, 'idle' | 'walk' | 'sit' | 'interact'>> = {
  idle: ['Idle', 'idle', 'Breathing Idle', 'Standing Idle', 'Armature|Idle', 'mixamo.com'],
  walk: ['Walk', 'Walking', 'walk', 'Armature|Walk'],
  sit: ['Sit', 'Sitting', 'Sitting Idle', 'Seated', 'sit_idle'],
  interact: ['Interact', 'Talking', 'Reading', 'Pick Up', 'Typing', 'Wave', 'Gesture'],
}

export const CHARACTERS: CharacterDef[] = [
  {
    // The librarian is Hridya herself. She greets each visitor (see Hridya.tsx), then keeps the library.
    id: 'librarian',
    label: 'Hridya',
    url: '/models/characters/librarian.glb',
    base: '/models/characters/hridya-base.glb',
    rig: buildHridya,
    height: HRIDYA_HEIGHT,
    animations: { ...COMMON, interact: ['Talk', 'Talking', 'Interact', ...COMMON.interact], wave: ['Wave', 'Waving', 'wave'] },
    fade: 0.35,
    speed: 1.15,
    spawn: 'entry_spawn',
    home: 'reception_stand',
    routine: [
      { marker: 'reception_stand', action: 'idle', duration: [8, 14] },
      { marker: 'bookshelf_browse_02', action: 'interact', duration: [5, 8] },
      { marker: 'bookshelf_browse_03', action: 'interact', duration: [4, 7] },
      { marker: 'reading_seat_03', action: 'interact', duration: [3, 5] },
    ],
    placeholder: { body: '#4a6650', accent: '#e3c48a', prop: 'badge' },
    zone: 'reception',
  },
  {
    id: 'researcher',
    label: 'Researcher',
    url: '/models/characters/researcher.glb',
    height: 1.7,
    animations: { ...COMMON, interact: ['Typing', 'Reading', ...COMMON.interact] },
    speed: 1.05,
    spawn: 'research_seat_01',
    home: 'research_seat_01',
    routine: [
      { marker: 'research_seat_01', action: 'sit', duration: [18, 28] },
      { marker: 'research_browse', action: 'interact', duration: [4, 7] },
      { marker: 'bookshelf_browse', action: 'interact', duration: [5, 8] },
      { marker: 'reading_seat_02', action: 'sit', duration: [14, 20] },
    ],
    placeholder: { body: '#b9693f', accent: '#f4ead6', prop: 'notebook' },
    zone: 'research',
  },
  {
    id: 'reader',
    label: 'Reader',
    url: '/models/characters/reader.glb',
    height: 1.62,
    animations: { ...COMMON, interact: ['Reading', 'Pick Up', ...COMMON.interact] },
    speed: 1.0,
    spawn: 'entry_spawn',
    home: 'exit_point',
    // Comes in a little after the visitor, so the doorway is clear for Hridya's welcome.
    delay: 14,
    routine: [
      { marker: 'reception_counter', action: 'interact', duration: [3, 5] },
      { marker: 'literary_browse', action: 'interact', duration: [4, 7] },
      { marker: 'lounge_seat_01', action: 'sit', duration: [20, 30] },
      { marker: 'window_view', action: 'idle', duration: [4, 6] },
      { marker: 'chess_seat_01', action: 'sit', duration: [12, 18] },
      { marker: 'exit_point', action: 'leave', duration: [8, 14] },
    ],
    placeholder: { body: '#6b4f6a', accent: '#eadcbc', prop: 'book' },
    zone: 'lounge',
  },
]

/** The visitor's own avatar. Optional: add `visitor.glb` to give the player a modelled body too. */
export const VISITOR: Omit<CharacterDef, 'routine' | 'spawn' | 'home'> = {
  id: 'visitor',
  label: 'You',
  url: '/models/characters/visitor.glb',
  height: 1.62,
  animations: COMMON,
  speed: 2.4,
  placeholder: { body: '#f4ead6', accent: '#b9693f' },
}
