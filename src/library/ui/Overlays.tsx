import { BookOpen, Crosshair, Keyboard, LayoutList, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { projects } from '../../data/projects'
import { useLibrary } from '../store'
import { ZONES, zoneById, type ZoneId } from '../world/layout'
import { INDEX_ITEMS, ZoneContent } from './content'

export const isCoarse = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches

// ---------------------------------------------------------------------------------------------------------------

export function IntroCard() {
  const intro = useLibrary((s) => s.intro)
  const navReady = useLibrary((s) => s.navReady)
  const start = useLibrary((s) => s.startExploring)
  const openIndex = useLibrary((s) => s.openIndex)
  const primary = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (intro && navReady) primary.current?.focus({ preventScroll: true })
  }, [intro, navReady])
  const show = intro && navReady
  return (
    <div
      role="dialog"
      aria-labelledby="lib-intro-title"
      aria-hidden={!show}
      data-show={show}
      className="lib-fade lib-paper lib-card pointer-events-auto absolute bottom-4 left-4 right-4 max-w-[26rem] p-6 sm:bottom-8 sm:left-8 sm:right-auto sm:p-7"
    >
      <h1 id="lib-intro-title" className="lib-title text-[2.1rem]">
        Hey, I’m Hridya!
      </h1>
      <p className="mt-3 text-[1.02rem] leading-relaxed text-[#3b3a38]">I’ve made a little world out of the things I love. Feel free to look around.</p>
      <div className="mt-6 flex flex-wrap gap-2">
        <button ref={primary} type="button" className="lib-btn lib-btn-primary" onClick={start} tabIndex={show ? 0 : -1}>
          Explore the Library
        </button>
        <button type="button" className="lib-btn lib-btn-ghost" onClick={() => openIndex(true)} tabIndex={show ? 0 : -1}>
          Quick Portfolio Index
        </button>
      </div>
      <p className="mt-4 text-[0.8rem] text-[#6b6457]">{isCoarse() ? 'Use the joystick to walk. Drag to look around.' : 'Use WASD to walk and drag to look. Press Esc to skip.'}</p>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------------------------

export function Hud() {
  const intro = useLibrary((s) => s.intro)
  const openIndex = useLibrary((s) => s.openIndex)
  const reset = useLibrary((s) => s.resetCamera)
  const setHelp = useLibrary((s) => s.setHelp)
  return (
    <>
      <div className="pointer-events-none absolute left-4 top-4 sm:left-6 sm:top-5">
        <p className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-[#f6eedd]/90 px-4 py-2 text-[0.9rem] text-[#33493a] shadow-[0_6px_18px_-8px_rgba(20,12,6,0.6)]">
          <BookOpen className="size-4" aria-hidden />
          <span className="font-serif text-[1.05rem] font-semibold">The Living Library</span>
          <span className="hidden text-[#6b6457] sm:inline">· Hridya Sharma</span>
        </p>
      </div>
      <nav aria-label="Library controls" className="absolute right-4 top-4 flex gap-2 sm:right-6 sm:top-5">
        <button type="button" className="lib-icon-btn" onClick={() => openIndex(true)} aria-label="Quick portfolio index" title="Quick index (I)">
          <LayoutList className="size-[1.15rem]" />
        </button>
        {!intro && (
          <button type="button" className="lib-icon-btn" onClick={reset} aria-label="Reset camera" title="Reset camera (R)">
            <Crosshair className="size-[1.15rem]" />
          </button>
        )}
        <button type="button" className="lib-icon-btn hidden sm:grid" onClick={() => setHelp(true)} aria-label="Controls" title="Controls (?)">
          <Keyboard className="size-[1.15rem]" />
        </button>
      </nav>
    </>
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
  useEffect(() => {
    if (open) first.current?.focus({ preventScroll: true })
  }, [open])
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
          <Link className="lib-link" to="/">
            Classic portfolio
          </Link>
        </p>
      </div>
    </div>
  )
}

export function HelpCard() {
  const open = useLibrary((s) => s.helpOpen)
  const setHelp = useLibrary((s) => s.setHelp)
  if (!open) return null
  const rows: [string, string][] = [
    ['Click the floor', 'Walk there'],
    ['W A S D / arrows', 'Stroll'],
    ['Drag', 'Look around'],
    ['Scroll / pinch', 'Zoom'],
    ['Click an object', 'Open it'],
    ['I', 'Quick index'],
    ['R', 'Reset camera'],
    ['Esc', 'Close / step back'],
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
        <button type="button" className="lib-btn lib-btn-primary mt-6" onClick={() => setHelp(false)}>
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

export function LoadingVeil() {
  const ready = useLibrary((s) => s.navReady)
  return (
    <div data-show={!ready} className="lib-fade pointer-events-none absolute inset-0 z-50 grid place-items-center" aria-live="polite">
      <p className="rounded-full bg-[#f6eedd]/90 px-5 py-2.5 font-serif text-[1.1rem] text-[#33493a]">{ready ? '' : 'Unpacking the library…'}</p>
    </div>
  )
}

export function Hint() {
  const intro = useLibrary((s) => s.intro)
  const zone = useLibrary((s) => s.zone)
  const [gone, setGone] = useState(false)
  useEffect(() => {
    if (intro) return
    const t = window.setTimeout(() => setGone(true), 12000)
    return () => window.clearTimeout(t)
  }, [intro])
  const show = !intro && !zone && !gone
  return (
    <p data-show={show} className="lib-fade pointer-events-none absolute bottom-5 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#2c2a26]/75 px-4 py-2 text-[0.82rem] text-[#f6eedd]" aria-hidden>
      {isCoarse() ? 'Tap to walk · drag to look · pinch to zoom' : 'Click the floor to walk · WASD · drag to look · scroll to zoom · click glowing things'}
    </p>
  )
}
