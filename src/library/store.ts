import { create } from 'zustand'
import { stopOf } from './tour'
import type { ZoneId } from './world/layout'

export type Quality = 'high' | 'low'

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

type LibraryState = {
  /** Where the visitor is in the entrance sequence: on the path, walking through the door, or in the reading room. */
  entry: 'outside' | 'entering' | 'inside'
  setEntry: (e: 'outside' | 'entering' | 'inside') => void
  /** The visitor has seen the opening before, or can't wait: straight to the front desk. */
  skipped: boolean
  skipIntro: () => void
  /** The welcome card is showing. The world behind it is already live. */
  intro: boolean
  /** The plain-text index of everything in the library. */
  indexOpen: boolean
  helpOpen: boolean
  /** The zone whose content panel is open, if any. */
  zone: ZoneId | null
  /** The project book lifted from the shelf, if any. */
  book: string | null
  /** The full case study is open beside that book, not just the book itself. */
  reading: boolean
  hover: Hover
  quality: Quality
  /** Whether the library may make sound. It never starts before the visitor has pressed something. */
  sound: boolean
  setSound: (on: boolean) => void
  debug: boolean
  navReady: boolean
  /** The opening doors have parted, so the welcome card can come in. */
  arrived: boolean
  camera: CameraCommand
  /** Analogue movement from the on-screen joystick, in screen space (x right, y up), magnitude 0..1. */
  joystick: { x: number; y: number }
  /** A floor point the visitor clicked; the player walks there. */
  moveTarget: { x: number; z: number; nonce: number } | null
  /** Panel section to scroll to when a zone opens (e.g. the toolkit on the reading table). */
  section: string | null
  greeting: Greeting
  /** On the guided tour (scroll moves between stops), rather than wandering on foot. */
  touring: boolean
  /** The tour stop the visitor is at, or was last at. */
  stop: number
  /** The welcome interrupted the tour, which picks up again afterwards. */
  rejoin: boolean
  /** Bumped when a stop is chosen directly, so the camera glides there. */
  jump: number
  setStop: (stop: number) => void
  goToStop: (stop: number) => void
  leaveTour: () => void
  /** The librarian welcomes the visitor; the tour waits. */
  sayHello: () => void
  /** What Hridya says after a choice, shown briefly. */
  greetReply: { text: string; nonce: number } | null
  greetChoice: GreetChoice | null

  startExploring: () => void
  openIndex: (open: boolean) => void
  setHelp: (open: boolean) => void
  openZone: (zone: ZoneId, opts?: { book?: string; reading?: boolean; section?: string }) => void
  /** Takes a project's book from the shelf; with `reading`, straight on to its case study. */
  openBook: (slug: string, reading?: boolean) => void
  closeCase: () => void
  closeZone: () => void
  setHover: (hover: Hover) => void
  /** Clears the hover only if it still belongs to `id`, so nested interactables don't wipe each other. */
  clearHover: (id: string) => void
  setQuality: (q: Quality) => void
  setNavReady: () => void
  arrive: () => void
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

export const useLibrary = create<LibraryState>((set, get) => ({
  entry: 'outside',
  setEntry: (entry) => set({ entry }),
  skipped: false,
  skipIntro: () => {
    if (get().entry === 'inside') return
    set({ skipped: true })
    // Before the library has loaded, the opening takes them in as soon as it has.
    if (get().arrived) get().startExploring()
  },
  intro: true,
  indexOpen: false,
  helpOpen: false,
  zone: null,
  book: null,
  reading: false,
  hover: null,
  quality: 'high',
  sound: heard(),
  setSound: (sound) => {
    try {
      localStorage.setItem(SOUND_KEY, sound ? 'on' : 'off')
    } catch {
      // Private windows may refuse; the choice then lasts for this visit.
    }
    set({ sound })
  },
  debug: typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug'),
  navReady: false,
  arrived: false,
  camera: { kind: 'overview', nonce: 0 },
  joystick: { x: 0, y: 0 },
  moveTarget: null,
  section: null,
  greeting: 'pending',
  greetReply: null,
  greetChoice: null,
  touring: true,
  stop: 0,
  rejoin: false,
  jump: 0,
  setStop: (stop) => stop >= 0 && set({ stop }),
  goToStop: (stop) => set({ touring: true, stop, jump: get().jump + 1, zone: null, book: null, indexOpen: false, greeting: get().greeting === 'pending' ? 'pending' : 'done' }),
  leaveTour: () => get().touring && set({ touring: false }),
  sayHello: () => {
    if (get().greeting === 'approaching' || get().greeting === 'talking') return
    set({ touring: false, rejoin: get().touring, stop: stopOf('reception'), greeting: 'approaching' })
  },

  startExploring: () => {
    if (!get().intro) return
    set({ intro: false, camera: { kind: 'explore', nonce: ++nonce } })
  },
  openIndex: (open) => set({ indexOpen: open, intro: open ? get().intro : false }),
  setHelp: (open) => set({ helpOpen: open }),
  openZone: (zone, opts) => {
    const wasIntro = get().intro
    if (get().greeting === 'talking') set({ greeting: 'done' })
    set({ zone, book: opts?.book ?? null, reading: !!opts?.reading, section: opts?.section ?? null, intro: false, indexOpen: false, hover: null, camera: { kind: 'focus', zone, nonce: ++nonce } })
    // Leaving the intro by opening something directly still counts as exploring.
    if (wasIntro) set({ intro: false })
  },
  openBook: (slug, reading) => get().openZone('projects', { book: slug, reading }),
  closeCase: () => set({ reading: false }),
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
  setQuality: (quality) => set({ quality }),
  setNavReady: () => set({ navReady: true }),
  arrive: () => {
    set({ arrived: true })
    // The gate opens by itself. Without motion the visitor gets the welcome card and decides when to go in.
    if (get().skipped || !prefersReducedMotion()) get().startExploring()
  },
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
    set({ greeting: 'done', touring: get().rejoin, stop: choice && stopOf(choice.zone) >= 0 ? stopOf(choice.zone) : get().stop, greetChoice: choice, greetReply: choice ? { text: choice.line, nonce: ++nonce } : null })
    if (choice) get().openZone(choice.zone, { section: choice.section })
    else set({ camera: { kind: 'follow', nonce: ++nonce } })
  },
  greetCamera: () => set({ camera: { kind: 'greet', nonce: ++nonce } }),
}))

/** Whether anyone in the reading room could be seen from here: not from the gate, with the doors still shut. Behind the
 *  opening everyone is drawn regardless, so that they are ready on the GPU before the visitor arrives. */
export const roomInView = (cameraZ: number) => !useLibrary.getState().arrived || cameraZ < 18.5

export const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
