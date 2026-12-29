import { BookOpen, Footprints, Keyboard, LayoutList, Signpost, Volume2, VolumeX, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { projects } from '../../data/projects'
import { prefersReducedMotion, useLibrary } from '../store'
import { ZONES, zoneById, type ZoneId } from '../world/layout'
import { INDEX_ITEMS, ZoneContent } from './content'
import { FrontLinks, Links } from './Links'

export const isCoarse = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches

// ---------------------------------------------------------------------------------------------------------------

export function IntroCard() {
  const intro = useLibrary((s) => s.intro)
  const arrived = useLibrary((s) => s.arrived)
  const start = useLibrary((s) => s.startExploring)
  const openIndex = useLibrary((s) => s.openIndex)
  const primary = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (intro && arrived) primary.current?.focus({ preventScroll: true })
  }, [intro, arrived])
  const show = intro && arrived
  return (
    <div
      role="dialog"
      aria-labelledby="lib-intro-title"
      aria-hidden={!show}
      data-show={show}
      className="lib-fade lib-paper lib-invite pointer-events-auto absolute bottom-4 left-4 right-4 max-w-[28rem] p-8 sm:bottom-8 sm:left-8 sm:right-auto sm:p-10"
    >
      <h2 id="lib-intro-title" className="lib-title text-[2.4rem]">
        Hey, I’m Hridya!
      </h2>
      <p className="mt-3 text-[1.2rem] leading-normal">I’ve made a little world out of the things I love. Come in and say hello, or feel free to look around.</p>
      <div className="mt-6 flex flex-wrap gap-2.5">
        <button ref={primary} type="button" className="lib-btn lib-btn-primary" onClick={start} tabIndex={show ? 0 : -1}>
          Explore the Library
        </button>
        <button type="button" className="lib-btn lib-btn-ghost" onClick={() => openIndex(true)} tabIndex={show ? 0 : -1}>
          Quick Portfolio Index
        </button>
      </div>
      <p className="lib-note mt-5">{isCoarse() ? 'Swipe up to be shown round, or wander off on your own.' : 'Scroll to be shown round, or wander off on foot with WASD.'}</p>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------------------------

export function Hud() {
  const inside = useLibrary((s) => s.entry === 'inside')
  const arrived = useLibrary((s) => s.arrived)
  const touring = useLibrary((s) => s.touring)
  const openIndex = useLibrary((s) => s.openIndex)
  const toggleTour = () => {
    const s = useLibrary.getState()
    if (s.touring) s.leaveTour()
    else s.goToStop(s.stop)
  }
  const setHelp = useLibrary((s) => s.setHelp)
  const sound = useLibrary((s) => s.sound)
  const setSound = useLibrary((s) => s.setSound)
  return (
    <>
      <div data-arrived={arrived} className="lib-front">
        {/* The opening spells the name out itself. */}
        <p data-show={arrived} className="lib-fade lib-walnut lib-sign">
          <BookOpen className="size-4" aria-hidden />
          <b>The Living Library</b>
          <span>Hridya Sharma</span>
        </p>
        <FrontLinks />
      </div>
      <nav aria-label="Library controls" className="lib-controls absolute right-4 top-4 flex gap-2 sm:right-6 sm:top-5">
        <button type="button" className="lib-walnut lib-icon-btn" onClick={() => openIndex(true)} aria-label="Quick portfolio index" title="Quick index (I)">
          <LayoutList className="size-[1.15rem]" />
        </button>
        {inside && (
          <button
            type="button"
            className="lib-walnut lib-icon-btn"
            onClick={toggleTour}
            aria-label={touring ? 'Explore on foot' : 'Rejoin the tour'}
            title={touring ? 'Explore on foot (R)' : 'Rejoin the tour (R)'}
          >
            {touring ? <Footprints className="size-[1.15rem]" /> : <Signpost className="size-[1.15rem]" />}
          </button>
        )}
        <button type="button" className="lib-walnut lib-icon-btn" onClick={() => setSound(!sound)} aria-label="Sound" aria-pressed={sound} title={`Sound ${sound ? 'on' : 'off'} (M)`}>
          {sound ? <Volume2 className="size-[1.15rem]" /> : <VolumeX className="size-[1.15rem]" />}
        </button>
        <button type="button" className="lib-walnut lib-icon-btn max-sm:!hidden" onClick={() => setHelp(true)} aria-label="Controls" title="Controls (?)">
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
        <p key={hover.id} className="lib-label lib-shelf-label">
          <b className="lib-name">{hover.label}</b>
          {hover.hint && <span>{hover.hint}</span>}
        </p>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------------------------------------------

export function ZonePanel() {
  const zone = useLibrary((s) => s.zone)
  const book = useLibrary((s) => s.book)
  // A book just taken from the shelf is looked at first (BookGuide.tsx); its case study opens here afterwards.
  const open = useLibrary((s) => !!s.zone && (!s.book || s.reading))
  const close = useLibrary((s) => s.closeZone)
  const openBook = useLibrary((s) => s.openBook)
  const openZone = useLibrary((s) => s.openZone)
  // Keep the last zone mounted while the drawer slides away.
  const [last, setLast] = useState<ZoneId | null>(zone)
  useEffect(() => {
    if (zone) setLast(zone)
  }, [zone])
  const shown = zone ?? last
  const section = useLibrary((s) => s.section)
  const heading = useRef<HTMLHeadingElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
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
  }, [zone, book, section, open])

  const z = shown ? zoneById(shown) : null
  const screen = shown === 'computer'
  const project = book ? projects.find((p) => p.slug === book) : null
  return (
    <aside
      aria-label={z ? z.label : undefined}
      aria-hidden={!open}
      inert={!open}
      data-show={open}
      className={`lib-drawer ${screen ? 'lib-monitor md:w-[min(860px,62vw)]' : 'lib-volume md:w-[min(560px,44vw)]'} absolute inset-x-0 bottom-0 z-20 flex max-h-[74vh] flex-col overflow-hidden md:inset-x-auto md:bottom-4 md:right-4 md:top-4 md:max-h-none`}
    >
      {z && (
        <div className={`lib-page ${screen ? 'lib-screen' : 'lib-paper'}`}>
          <header className="lib-page-head">
            <h2 ref={heading} tabIndex={-1} className="lib-title text-[2.1rem] outline-none">
              {project ? project.title : z.label}
            </h2>
            <p className="lib-kicker mt-0.5">{z.hint}</p>
            {project && (
              <button type="button" className="lib-link mt-1 text-[1.05rem]" onClick={() => openZone('projects')}>
                ← Back to the shelf
              </button>
            )}
          </header>
          <div ref={scroller} className="lib-page-body lib-scroll">
            <div key={`${z.id}-${book}`} className={screen ? undefined : 'lib-turn'}>
              <ZoneContent zone={z.id} mode={{ book, onOpenBook: openBook }} />
            </div>
          </div>
        </div>
      )}
      {z && (
        <button type="button" className={screen ? 'lib-icon-btn' : 'lib-ribbon'} onClick={close} aria-label="Close and return to the library" title="Close (Esc)">
          <X className="size-5" aria-hidden />
        </button>
      )}
    </aside>
  )
}

// ---------------------------------------------------------------------------------------------------------------

/** True while open and for a moment after, so that whatever is closing can be seen to leave. */
function useLingering(open: boolean) {
  const [lingering, setLingering] = useState(open)
  useEffect(() => {
    if (open) {
      setLingering(true)
      return
    }
    const t = window.setTimeout(() => setLingering(false), prefersReducedMotion() ? 0 : 240)
    return () => window.clearTimeout(t)
  }, [open])
  return open || lingering
}

export function QuickIndex() {
  const open = useLibrary((s) => s.indexOpen)
  const openIndex = useLibrary((s) => s.openIndex)
  const openZone = useLibrary((s) => s.openZone)
  const openBook = useLibrary((s) => s.openBook)
  const mounted = useLingering(open)
  const first = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (open) first.current?.focus({ preventScroll: true })
  }, [open])
  if (!mounted) return null
  return (
    <div className="lib-scrim" data-show={open} inert={!open} onClick={() => openIndex(false)}>
      <div role="dialog" aria-modal="true" aria-labelledby="lib-index-title" className="lib-walnut lib-tray" onClick={(e) => e.stopPropagation()}>
        <div className="lib-tray-front">
          <div className="lib-label">
            <h2 id="lib-index-title" className="lib-title text-[1.6rem] sm:text-[1.9rem]">
              Everything in the library
            </h2>
            <p className="lib-kicker">Quick portfolio index</p>
          </div>
          <button type="button" className="lib-walnut lib-icon-btn shrink-0" onClick={() => openIndex(false)} aria-label="Close index">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <p className="mt-3 text-[1.1rem] leading-snug">Jump straight to any shelf. Nothing here is hidden behind exploring.</p>
        <div className="mt-3 max-w-md">
          <Links slip />
        </div>
        <ul className="lib-well lib-scroll grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ZONES.map((z, i) => (
            <li key={z.id} className="lib-catalogue">
              <button ref={i === 0 ? first : undefined} type="button" className="lib-catalogue-head" onClick={() => openZone(z.id)}>
                <span className="lib-title block text-[1.3rem]">{z.label} →</span>
                <span className="lib-kicker block">{z.hint}</span>
              </button>
              <ul className="flex flex-wrap gap-x-3.5 gap-y-0.5 text-[1.03rem] leading-snug">
                {z.id === 'projects'
                  ? projects.map((p) => (
                      <li key={p.slug}>
                        <button type="button" className="lib-link" onClick={() => openBook(p.slug, true)}>
                          {p.title}
                        </button>
                      </li>
                    ))
                  : INDEX_ITEMS[z.id].map((item) => <li key={item}>{item}</li>)}
              </ul>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[1.05rem]">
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
  const mounted = useLingering(open)
  if (!mounted) return null
  const rows: [string, string][] = [
    ['Scroll / swipe', 'Next stop on the tour'],
    ['W A S D / arrows', 'Walk on your own'],
    ['Drag', 'Look around'],
    ['Click an object', 'Open it'],
    ['I', 'Quick index'],
    ['R', 'Leave or rejoin the tour'],
    ['M', 'Sound on or off'],
    ['Esc', 'Close / step back'],
  ]
  return (
    <div className="lib-scrim" data-show={open} inert={!open} onClick={() => setHelp(false)}>
      <div role="dialog" aria-modal="true" aria-labelledby="lib-help-title" className="lib-paper lib-notice w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <h2 id="lib-help-title" className="lib-title text-center text-[1.9rem]">
          Getting around
        </h2>
        <dl>
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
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
  const walking = useLibrary((s) => s.entry === 'inside' && !s.touring && !s.zone && s.greeting !== 'approaching' && s.greeting !== 'talking')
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
      className="lib-joystick"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        update(e)
      }}
      onPointerMove={(e) => e.buttons && update(e)}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div ref={knob} />
    </div>
  )
}
