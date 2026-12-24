import { create } from 'zustand'
import type { ZoneId } from './world/layout'

export const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

type Hover = { id: string; label: string; hint?: string } | null

type CameraCommand = { kind: 'explore' | 'reset' | 'follow' | 'overview' | 'focus' | 'greet'; zone?: ZoneId; nonce: number }

/** Hridya's welcome: she walks in, waves, asks what to explore, and offers these. */
export type GreetChoice = { id: string; label: string; zone: ZoneId; section?: string; line: string }

export const GREET_CHOICES: GreetChoice[] = [
  { id: 'projects', label: 'Projects', zone: 'projects', line: 'My case studies live on the big shelf. Pick any book!' },
  { id: 'about', label: 'About Me', zone: 'reception', line: 'Here’s a little about me.' },
  { id: 'experience', label: 'Experience', zone: 'achievements', line: 'These are the things I’ve done beyond the code.' },
  { id: 'skills', label: 'Skills', zone: 'reading', section: 'toolkit', line: 'Here’s my toolkit: what I use, and what I’m still learning.' },
  { id: 'contact', label: 'Contact', zone: 'contact', line: 'Pull up a chair at the writing desk!' },
]

export type Greeting = 'pending' | 'approaching' | 'talking' | 'done'

/** The opening: the sketch while things load, colour soaking through it, then the real place. */
export type Opening = 'sketch' | 'colour' | 'home'

type LibraryState = {
  opening: Opening
  /** The opening has finished moving; heavier work may start. */
  arrived: boolean
  skipOpening: () => void
  /** Loading of the outside: how much has arrived (0..1), and whether it has actually been drawn. */
  progress: number
  painted: boolean
  /** Where the visitor is in the entrance sequence: on the path, walking through the door, or in the reading room. */
  entry: 'outside' | 'entering' | 'inside'
  setEntry: (e: 'outside' | 'entering' | 'inside') => void
  /** A short fade to dark, while the visitor is taken straight inside. */
  blink: boolean
  setBlink: (b: boolean) => void
  /** Whether the library may make sound. It never starts before the visitor does something. */
  sound: boolean
  setSound: (on: boolean) => void
  /** The welcome is showing. The world behind it is already live. */
  intro: boolean
  /** The plain-text index of everything in the library. */
  indexOpen: boolean
  helpOpen: boolean
  /** The zone whose content panel is open, if any. */
  zone: ZoneId | null
  /** The project book lifted from the shelf, if any. */
  book: string | null
  hover: Hover
  debug: boolean
  /** The reading room is in place behind the doors. It arrives after the outside. */
  navReady: boolean
  camera: CameraCommand
  /** Analogue movement from the on-screen joystick, in screen space (x right, y up), magnitude 0..1. */
  joystick: { x: number; y: number }
  /** A floor point the visitor clicked; the player walks there. */
  moveTarget: { x: number; z: number; nonce: number } | null
  /** Panel section to scroll to when a zone opens (e.g. the toolkit on the reading table). */
  section: string | null
  greeting: Greeting
  /** What Hridya says after a choice, shown briefly. */
  greetReply: { text: string; nonce: number } | null
  greetChoice: GreetChoice | null

  startExploring: () => void
  openIndex: (open: boolean) => void
  setHelp: (open: boolean) => void
  openZone: (zone: ZoneId, opts?: { book?: string; section?: string }) => void
  openBook: (slug: string) => void
  closeZone: () => void
  setHover: (hover: Hover) => void
  /** Clears the hover only if it still belongs to `id`, so nested interactables don't wipe each other. */
  clearHover: (id: string) => void
  setNavReady: () => void
  resetCamera: () => void
  setJoystick: (x: number, y: number) => void
  moveTo: (x: number, z: number) => void
  setGreeting: (g: Greeting) => void
  /** Hridya's question answered (or dismissed with null). */
  chooseGreeting: (choice: GreetChoice | null) => void
  greetCamera: () => void
}

let nonce = 0

const SOUND_KEY = 'library-sound'
function heard() {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'off'
  } catch {
    return true
  }
}

/** No sketch for anyone who asked for less motion, or whose link leads to a particular book. */
const straightHome = () => typeof location === 'undefined' || prefersReducedMotion() || new URLSearchParams(location.search).has('book')

export const useLibrary = create<LibraryState>((set, get) => ({
  opening: straightHome() ? 'home' : 'sketch',
  arrived: straightHome(),
  skipOpening: () => set({ opening: 'home', arrived: true }),
  progress: 0,
  painted: false,
  entry: 'outside',
  setEntry: (entry) => set({ entry }),
  blink: false,
  setBlink: (blink) => set({ blink }),
  sound: heard(),
  setSound: (sound) => {
    try {
      localStorage.setItem(SOUND_KEY, sound ? 'on' : 'off')
    } catch {
      // Private windows may refuse; the choice then lasts for this visit.
    }
    set({ sound })
  },
  intro: true,
  indexOpen: false,
  helpOpen: false,
  zone: null,
  book: null,
  hover: null,
  debug: typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug'),
  navReady: false,
  camera: { kind: 'overview', nonce: 0 },
  joystick: { x: 0, y: 0 },
  moveTarget: null,
  section: null,
  greeting: 'pending',
  greetReply: null,
  greetChoice: null,

  startExploring: () => {
    if (!get().intro) return
    set({ intro: false, camera: { kind: 'explore', nonce: ++nonce } })
  },
  openIndex: (open) => set({ indexOpen: open }),
  setHelp: (open) => set({ helpOpen: open }),
  openZone: (zone, opts) => {
    const wasIntro = get().intro
    if (get().greeting === 'talking') set({ greeting: 'done' })
    set({ zone, book: opts?.book ?? null, section: opts?.section ?? null, intro: false, indexOpen: false, hover: null, camera: { kind: 'focus', zone, nonce: ++nonce } })
    // Leaving the intro by opening something directly still counts as exploring.
    if (wasIntro) set({ intro: false })
  },
  openBook: (slug) => get().openZone('projects', { book: slug }),
  closeZone: () => {
    if (!get().zone) return
    set({ zone: null, book: null, camera: { kind: 'follow', nonce: ++nonce } })
  },
  setHover: (hover) => {
    const cur = get().hover
    if (cur?.id === hover?.id) return
    set({ hover })
  },
  clearHover: (id) => {
    if (get().hover?.id === id) set({ hover: null })
  },
  setNavReady: () => set({ navReady: true }),
  resetCamera: () => set({ zone: null, book: null, camera: { kind: 'reset', nonce: ++nonce } }),
  setJoystick: (x, y) => set({ joystick: { x, y } }),
  moveTo: (x, z) => {
    const s = get()
    if (s.intro) s.startExploring()
    if (s.greeting === 'talking') s.chooseGreeting(null)
    set({ moveTarget: { x, z, nonce: ++nonce } })
    if (s.zone) s.closeZone()
  },
  setGreeting: (greeting) => set({ greeting }),
  chooseGreeting: (choice) => {
    if (get().greeting !== 'talking') return
    set({ greeting: 'done', greetChoice: choice, greetReply: choice ? { text: choice.line, nonce: ++nonce } : null })
    if (choice) get().openZone(choice.zone, { section: choice.section })
    else set({ camera: { kind: 'follow', nonce: ++nonce } })
  },
  greetCamera: () => set({ camera: { kind: 'greet', nonce: ++nonce } }),
}))

// Dev-only: when each step of the arrival happened, in ms since the page was opened.
if (import.meta.env.DEV && typeof window !== 'undefined') {
  const log: Record<string, number> = {}
  ;(window as unknown as Record<string, unknown>).__arrival = log
  ;(window as unknown as Record<string, unknown>).__store = useLibrary
  useLibrary.subscribe((s) => {
    for (const [k, on] of Object.entries({ painted: s.painted, colour: s.opening !== 'sketch', words: s.opening === 'home', arrived: s.arrived, inside: s.navReady, walking: s.entry !== 'outside' })) if (on) log[k] ??= Math.round(performance.now())
  })
}
