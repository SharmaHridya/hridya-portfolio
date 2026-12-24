import { ArrowRight, BookOpen, Hand, Keyboard, Menu, Volume2, VolumeX, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { projects } from '../../data/projects'
import { skipWalk } from '../camera/walk'
import { useLibrary } from '../store'
import { ZONES, zoneById, type ZoneId } from '../world/layout'
import { INDEX_ITEMS, ZoneContent } from './content'

export const isCoarse = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches

// ---------------------------------------------------------------------------------------------------------------

/** While a dialog is open, focus sits on `ref`; afterwards it goes back to whatever opened it. */
function useDialogFocus(open: boolean, ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return
    const before = document.activeElement as HTMLElement | null
    ref.current?.focus({ preventScroll: true })
    return () => {
      if (before?.isConnected && !before.closest('[inert]')) before.focus({ preventScroll: true })
    }
  }, [open, ref])
}

/** The welcome, lettered straight onto the evening scene. */
export function Welcome() {
  const show = useLibrary((s) => s.intro && s.painted && s.opening === 'home')
  const start = useLibrary((s) => s.startExploring)
  const openIndex = useLibrary((s) => s.openIndex)
  return (
    <section aria-labelledby="lib-intro-title" inert={!show} data-show={show} className="lib-welcome">
      <div className="lib-welcome-words">
        <h1 id="lib-intro-title">Hey, I’m Hridya!</h1>
        <p>My projects and stories live on these shelves.</p>
        <div className="lib-welcome-ways">
          <button type="button" className="lib-enter" onClick={start}>
            Enter the Library
            <ArrowRight aria-hidden strokeWidth={1.5} />
          </button>
          <button type="button" className="lib-underlined" onClick={() => openIndex(true)}>
            Portfolio Index
          </button>
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------------------------------------------

export function Hud() {
  const openIndex = useLibrary((s) => s.openIndex)
  const setHelp = useLibrary((s) => s.setHelp)
  const entry = useLibrary((s) => s.entry)
  const sketch = useLibrary((s) => s.opening !== 'home')
  const sound = useLibrary((s) => s.sound)
  const setSound = useLibrary((s) => s.setSound)
  const [coarse] = useState(isCoarse)
  const Moves = coarse ? Hand : Keyboard
  return (
    <header className="lib-top" data-inside={entry === 'inside'} data-walking={entry === 'entering'} data-sketch={sketch}>
      <p className="lib-mark">
        <BookOpen aria-hidden strokeWidth={1.35} />
        The Living Library
      </p>
      <nav aria-label="Library controls">
        <button type="button" className="lib-ring" onClick={() => setSound(!sound)} aria-label="Sound" aria-pressed={sound} title={coarse ? undefined : `Sound ${sound ? 'on' : 'off'} (M)`}>
          {sound ? <Volume2 aria-hidden strokeWidth={1.5} /> : <VolumeX aria-hidden strokeWidth={1.5} />}
        </button>
        <button type="button" className="lib-ring" onClick={() => openIndex(true)} aria-label="Portfolio menu" title={coarse ? undefined : 'Portfolio menu (I)'}>
          <Menu aria-hidden strokeWidth={1.5} />
        </button>
        <button type="button" className="lib-ring" onClick={() => setHelp(true)} aria-label={coarse ? 'How to move around' : 'Keyboard controls'} title={coarse ? undefined : 'Keyboard controls (?)'}>
          <Moves aria-hidden strokeWidth={1.5} />
        </button>
      </nav>
    </header>
  )
}

/** During the walk in: a way to go straight inside. */
export function Skip() {
  const show = useLibrary((s) => s.entry === 'entering' && !s.blink)
  return (
    <button type="button" inert={!show} data-show={show} className="lib-skip" onClick={skipWalk}>
      Skip
      {!isCoarse() && <kbd>Esc</kbd>}
    </button>
  )
}

/** Follows the pointer with the name of whatever is under it. */
export function Tooltip() {
  const hover = useLibrary((s) => s.hover)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (ref.current) ref.current.style.transform = `translate(${e.clientX + 16}px, ${e.clientY + 14}px)`
    }
    window.addEventListener('pointermove', move)
    return () => window.removeEventListener('pointermove', move)
  }, [])
  return (
    <div ref={ref} className="pointer-events-none fixed left-0 top-0 z-30" aria-hidden>
      {hover && !isCoarse() && (
        <div className="rounded-xl bg-[#2c2a26]/90 px-3 py-2 text-[#f6eedd] shadow-lg">
          <p className="font-serif text-[1rem] font-semibold leading-tight">{hover.label}</p>
          {hover.hint && <p className="mt-0.5 text-[0.78rem] text-[#e3c48a]">{hover.hint}</p>}
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------------------------------------------

export function ZonePanel() {
  const zone = useLibrary((s) => s.zone)
  const book = useLibrary((s) => s.book)
  const close = useLibrary((s) => s.closeZone)
  const openBook = useLibrary((s) => s.openBook)
  const openZone = useLibrary((s) => s.openZone)
  // Keep the last zone mounted while the drawer slides away.
  const [shown, setShown] = useState<ZoneId | null>(zone)
  useEffect(() => {
    if (zone) setShown(zone)
  }, [zone])
  const section = useLibrary((s) => s.section)
  const heading = useRef<HTMLHeadingElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!zone) return
    heading.current?.focus({ preventScroll: true })
    scroller.current?.scrollTo({ top: 0 })
    if (!section) return
    // Jump to a section (e.g. the toolkit) once the content has rendered.
    const t = window.setTimeout(() => {
      const el = document.getElementById(`lib-sec-${section}`)
      const box = scroller.current
      if (el && box) box.scrollTo({ top: el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 12, behavior: 'smooth' })
    }, 80)
    return () => window.clearTimeout(t)
  }, [zone, book, section])

  const z = shown ? zoneById(shown) : null
  const screen = shown === 'computer'
  const project = book ? projects.find((p) => p.slug === book) : null
  return (
    <aside
      aria-label={z ? z.label : undefined}
      aria-hidden={!zone}
      data-show={!!zone}
      className={`lib-drawer lib-card ${screen ? 'lib-screen' : 'lib-paper'} absolute inset-x-0 bottom-0 z-20 flex max-h-[74vh] flex-col overflow-hidden rounded-b-none md:inset-x-auto md:bottom-4 md:right-4 md:top-4 md:max-h-none md:rounded-b-[18px] ${screen ? 'md:w-[min(860px,62vw)]' : 'md:w-[min(560px,44vw)]'}`}
    >
      {z && (
        <>
          <header className={`flex items-start justify-between gap-3 border-b px-6 pb-4 pt-5 ${screen ? 'border-[#2e3034]' : 'border-[#d8c9a8]'}`}>
            <div>
              <p className={screen ? 'font-mono text-[0.72rem] uppercase tracking-[0.12em] text-[#959891]' : 'lib-kicker'}>{z.hint}</p>
              <h2 ref={heading} tabIndex={-1} className="lib-title mt-1 text-[1.85rem] outline-none">
                {project ? project.title : z.label}
              </h2>
              {project && (
                <button type="button" className="lib-link mt-1 text-[0.9rem]" onClick={() => openZone('projects')}>
                  ← Back to the shelf
                </button>
              )}
            </div>
            <button type="button" className="lib-icon-btn shrink-0" onClick={close} aria-label="Close and return to the library" title="Close (Esc)">
              <X className="size-5" />
            </button>
          </header>
          <div ref={scroller} className="lib-scroll min-h-0 flex-1 px-6 pb-10 pt-5">
            <ZoneContent zone={z.id} mode={{ book, onOpenBook: openBook }} />
          </div>
        </>
      )}
    </aside>
  )
}

// ---------------------------------------------------------------------------------------------------------------

export function QuickIndex() {
  const open = useLibrary((s) => s.indexOpen)
  const openIndex = useLibrary((s) => s.openIndex)
  const openZone = useLibrary((s) => s.openZone)
  const openBook = useLibrary((s) => s.openBook)
  const first = useRef<HTMLButtonElement>(null)
  useDialogFocus(open, first)
  if (!open) return null
  return (
    <div className="absolute inset-0 z-40 grid place-items-center bg-[#18130f]/55 p-3 backdrop-blur-[2px]" onClick={() => openIndex(false)}>
      <div role="dialog" aria-modal="true" aria-labelledby="lib-index-title" className="lib-paper lib-card lib-scroll max-h-[88vh] w-full max-w-3xl p-6 sm:p-8" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="lib-kicker">Quick portfolio index</p>
            <h2 id="lib-index-title" className="lib-title mt-1 text-[2rem]">
              Everything in the library
            </h2>
            <p className="mt-2 text-[0.95rem] text-[#6b6457]">Jump straight to any shelf. Nothing here is hidden behind exploring.</p>
          </div>
          <button type="button" className="lib-icon-btn shrink-0" onClick={() => openIndex(false)} aria-label="Close index">
            <X className="size-5" />
          </button>
        </div>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {ZONES.map((z, i) => (
            <li key={z.id} className="rounded-2xl bg-[#efe4cc]/70 p-4">
              <button ref={i === 0 ? first : undefined} type="button" className="group w-full text-left" onClick={() => openZone(z.id)}>
                <span className="lib-kicker block">{z.hint}</span>
                <span className="lib-title mt-0.5 block text-[1.3rem] group-hover:text-[#7a3b2a]">{z.label} →</span>
              </button>
              <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[0.88rem] text-[#3b3a38]">
                {z.id === 'projects'
                  ? projects.map((p) => (
                      <li key={p.slug}>
                        <button type="button" className="lib-link" onClick={() => openBook(p.slug)}>
                          {p.title}
                        </button>
                      </li>
                    ))
                  : INDEX_ITEMS[z.id].map((item) => <li key={item}>{item}</li>)}
              </ul>
            </li>
          ))}
        </ul>
        <p className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[0.9rem]">
          <a className="lib-link" href="?lite">
            Text-only version (no 3D)
          </a>
        </p>
      </div>
    </div>
  )
}

export function HelpCard() {
  const open = useLibrary((s) => s.helpOpen)
  const setHelp = useLibrary((s) => s.setHelp)
  const done = useRef<HTMLButtonElement>(null)
  useDialogFocus(open, done)
  if (!open) return null
  const rows: [string, string][] = isCoarse()
    ? [
        ['Joystick', 'Walk'],
        ['Drag', 'Look around'],
        ['Tap the front desk', 'Say hello to the librarian'],
      ]
    : [
        ['W A S D / arrows', 'Walk'],
        ['Drag', 'Look around'],
        ['Click the front desk', 'Say hello to the librarian'],
        ['I', 'Portfolio index'],
        ['M', 'Sound on or off'],
        ['?', 'This list'],
        ['Esc', 'Close or step back'],
      ]
  return (
    <div className="absolute inset-0 z-40 grid place-items-center bg-[#18130f]/45 p-4" onClick={() => setHelp(false)}>
      <div role="dialog" aria-modal="true" aria-labelledby="lib-help-title" className="lib-paper lib-card w-full max-w-sm p-6" onClick={(e) => e.stopPropagation()}>
        <h2 id="lib-help-title" className="lib-title text-[1.6rem]">
          Getting around
        </h2>
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-[0.95rem]">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="font-mono text-[0.82rem] text-[#33493a]">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <button ref={done} type="button" className="lib-btn lib-btn-primary mt-6" onClick={() => setHelp(false)}>
          Got it
        </button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------------------------

/** On-screen joystick for touch devices. Writes a screen-space vector to the store. */
export function Joystick() {
  // Only while there is walking to do: not on the way in, nor while Hridya is talking or a shelf is open.
  const walking = useLibrary((s) => s.entry === 'inside' && !s.zone && s.greeting !== 'approaching' && s.greeting !== 'talking')
  const setJoystick = useLibrary((s) => s.setJoystick)
  const knob = useRef<HTMLDivElement>(null)
  const base = useRef<HTMLDivElement>(null)
  const [coarse] = useState(isCoarse)
  // Hidden mid-push, it never gets its pointerup, so let go for the visitor.
  useEffect(() => {
    if (!walking) setJoystick(0, 0)
  }, [walking, setJoystick])
  if (!coarse || !walking) return null
  const R = 44
  const update = (e: React.PointerEvent) => {
    const b = base.current!.getBoundingClientRect()
    let dx = e.clientX - (b.left + b.width / 2)
    let dy = e.clientY - (b.top + b.height / 2)
    const d = Math.hypot(dx, dy)
    if (d > R) {
      dx = (dx / d) * R
      dy = (dy / d) * R
    }
    if (knob.current) knob.current.style.transform = `translate(${dx}px, ${dy}px)`
    setJoystick(dx / R, -dy / R)
  }
  const end = () => {
    if (knob.current) knob.current.style.transform = ''
    setJoystick(0, 0)
  }
  return (
    <div
      ref={base}
      aria-hidden
      className="absolute bottom-8 left-8 z-10 grid size-28 touch-none place-items-center rounded-full bg-[#f6eedd]/35 ring-1 ring-[#f6eedd]/50 backdrop-blur-[2px]"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        update(e)
      }}
      onPointerMove={(e) => e.buttons && update(e)}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div ref={knob} className="size-12 rounded-full bg-[#f6eedd] shadow-lg" />
    </div>
  )
}

/** Setting off before the reading room has arrived: the doors stay shut a moment longer. */
export function Unlocking() {
  const show = useLibrary((s) => s.painted && !s.intro && !s.navReady)
  return (
    <p role="status" data-show={show} className="lib-fade lib-unlocking">
      {show ? 'Unlocking the doors…' : ''}
    </p>
  )
}

export function LoadingVeil() {
  const ready = useLibrary((s) => s.painted || s.opening !== 'home') // the sketch has its own
  /** A very slow connection: offer the page that needs no 3D. */
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    if (ready) return
    const t = window.setTimeout(() => setSlow(true), 15000)
    return () => window.clearTimeout(t)
  }, [ready])
  return (
    <div data-show={!ready} className="lib-fade pointer-events-none absolute inset-0 z-50 grid place-content-center justify-items-center gap-3" aria-live="polite">
      <p className="font-serif text-[1.35rem] text-[#fff2d8]">{ready ? '' : 'Unpacking the library…'}</p>
      {slow && !ready && (
        <a className="lib-underlined pointer-events-auto text-[#fff2d8]" href="?lite">
          Read it as a plain page instead
        </a>
      )}
    </div>
  )
}
