import { motion } from 'framer-motion'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLibrary } from '../store'
import { STOPS } from '../tour'
import { zoneById } from '../world/layout'
import { DustHeadline } from './DustHeadline'
import { Links } from './Links'
import { useDrawnStrokes, useRisingLines } from './useDrawn'

// Everything the guided tour draws over the room: the headline and its caption, the navigation pill, and the papers at
// the writing desk.

/** The stop being shown, or null while wandering, talking, reading a panel or still on the way in. */
function useShownStop() {
  return useLibrary((s) => (s.entry === 'inside' && s.touring && !s.zone ? s.stop : null))
}

export function TourOverlay() {
  const at = useShownStop()
  const zone = useLibrary((s) => (s.entry === 'inside' ? s.zone : null))
  const openZone = useLibrary((s) => s.openZone)
  const sayHello = useLibrary((s) => s.sayHello)
  const stop = at === null ? null : STOPS[at]
  const caption = useRef<HTMLParagraphElement>(null)
  useRisingLines(caption, stop?.id)
  const act = () => {
    if (!stop) return
    if (stop.id === 'reception') sayHello()
    else if (stop.id !== 'enter') openZone(stop.id)
  }
  return (
    <>
      <Papers show={stop?.id === 'contact'} />
      <section aria-label="Tour" className="lib-headline" data-panel={zone ? (zone === 'computer' ? 'wide' : 'on') : undefined}>
        <DustHeadline id={zone ? `z-${zone}` : stop ? `s-${stop.id}` : null} text={zone ? zoneById(zone).label : (stop?.title ?? '')} />
        {stop && (
          <div key={stop.id} className="lib-caption">
            <div aria-live="polite">
              <h2 className="sr-only">{stop.title}</h2>
              <p ref={caption}>{stop.caption}</p>
            </div>
            {stop.action && (
              <button type="button" className="lib-label lib-btn lib-btn-light" onClick={act}>
                {stop.action} <ArrowRight className="size-4" aria-hidden />
              </button>
            )}
          </div>
        )}
      </section>
    </>
  )
}

/** Wide screens: every stop by name, the current one lit. Smaller ones: a stepper within thumb's reach. */
export function TourNav() {
  const inside = useLibrary((s) => s.entry === 'inside' && !s.zone && s.greeting !== 'approaching' && s.greeting !== 'talking')
  const touring = useLibrary((s) => s.touring)
  const stop = useLibrary((s) => s.stop)
  const go = useLibrary((s) => s.goToStop)
  return (
    <>
      <nav aria-label="Tour stops" data-show={inside} inert={!inside} className="lib-fade lib-walnut lib-pill">
        {STOPS.map((s, i) =>
          i === 0 ? null : (
            <button key={s.id} type="button" onClick={() => go(i)} aria-current={touring && stop === i ? 'step' : undefined}>
              {touring && stop === i && <motion.span layoutId="lib-pill-lit" className="lib-pill-lit" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
              <span className="relative">{s.label}</span>
            </button>
          ),
        )}
      </nav>
      <nav aria-label="Tour steps" data-show={inside && touring} inert={!inside || !touring} className="lib-fade lib-walnut lib-stepper">
        <button type="button" aria-label="Previous stop" disabled={stop === 0} onClick={() => go(stop - 1)}>
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <span>
          {STOPS[stop].label} <small>{stop + 1}/{STOPS.length}</small>
        </span>
        <button type="button" aria-label="Next stop" disabled={stop === STOPS.length - 1} onClick={() => go(stop + 1)}>
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </nav>
    </>
  )
}

/** For a few seconds after stepping off the tour: how to move, and how to get back. */
export function WanderHint({ coarse }: { coarse: boolean }) {
  const wandering = useLibrary((s) => s.entry === 'inside' && !s.touring && !s.zone && !s.indexOpen && s.greeting !== 'approaching' && s.greeting !== 'talking')
  const [fresh, setFresh] = useState(false)
  useEffect(() => {
    setFresh(wandering)
    if (!wandering) return
    const t = window.setTimeout(() => setFresh(false), 7000)
    return () => window.clearTimeout(t)
  }, [wandering])
  return (
    <p data-show={fresh} className="lib-fade lib-walnut lib-hint">
      {coarse ? 'Use the joystick to walk and drag to look. The signpost button rejoins the tour.' : 'WASD to walk, drag to look, click anything that names itself. Scroll to rejoin the tour.'}
    </p>
  )
}

// ---------------------------------------------------------------------------------------------------------------

/** The last stop: four ways to begin a letter, each on its own kind of paper, and her links on a slip below. */
function Papers({ show }: { show: boolean }) {
  const open = useLibrary((s) => s.openZone)
  const root = useRef<HTMLDivElement>(null)
  useDrawnStrokes(root, show, 0.7, 0.2, 0.9)
  if (!show) return null
  return (
    <div ref={root} className="lib-desk">
      <ul className="lib-papers">
        {PAPERS.map(({ kind, subject, body }) => (
          <li key={kind} data-paper={kind}>
            <button type="button" onClick={() => open('contact', { subject })}>
              {body}
            </button>
          </li>
        ))}
      </ul>
      <Links slip />
    </div>
  )
}

/** `subject` is what the letter's subject line starts as. */
const PAPERS: { kind: 'blueprint' | 'scrap' | 'motion' | 'loan'; subject: string; body: React.ReactNode }[] = [
  {
    kind: 'blueprint',
    subject: 'A project',
    body: (
      <>
        {/* a page, what it asks, and where the answer is kept */}
        <svg data-drawn viewBox="0 0 200 84" aria-hidden>
          <path d="M8 12h62v52H8zM8 23h62M16 33h26M16 41h40M16 49h32" />
          <path d="M76 38h34M104 33l6 5-6 5" />
          <path d="M116 24h28v28h-28zM123 34h14M123 42h9" />
          <path d="M150 38h12M157 34l5 4-5 4" />
          <path d="M168 26a12 5 0 0 0 24 0a12 5 0 0 0-24 0v25a12 5 0 0 0 24 0V26M168 38a12 5 0 0 0 24 0" />
          <path d="M8 76h62M8 73v6M70 73v6" />
        </svg>
        <span className="lib-title-block">
          <b>A project</b>
          <span>What are you building?</span>
        </span>
      </>
    ),
  },
  {
    kind: 'scrap',
    subject: 'An idea',
    body: (
      <>
        <b>An idea</b>
        {/* a tangle that comes out as a line */}
        <svg data-drawn viewBox="0 0 160 52" aria-hidden>
          <path d="M8 30C14 4 50 2 46 26S10 50 18 24 62 8 54 34 22 44 34 20 74 12 66 34 44 40 58 26 84 28 98 27 128 26 148 26M139 19l9 7-9 7" />
        </svg>
        <span>half-formed is fine</span>
      </>
    ),
  },
  {
    kind: 'motion',
    subject: 'A debate',
    body: (
      <>
        <small>The motion</small>
        <b>This house would…</b>
        <span className="lib-blank" />
        <span className="lib-sides">
          <span>
            <svg data-drawn viewBox="0 0 20 20" aria-hidden>
              <path d="M3 4h13v13H3z" />
              <path className="lib-tick" d="M6 10l4 4L19 1" />
            </svg>
            You
          </span>
          <span>
            <svg viewBox="0 0 20 20" aria-hidden>
              <path d="M3 4h13v13H3z" />
            </svg>
            Me
          </span>
        </span>
        <em>Pick a side. I’ll take the other.</em>
      </>
    ),
  },
  {
    kind: 'loan',
    subject: 'A book you should read',
    body: (
      <>
        <b>A book</b>
        <span className="lib-loan-rows" aria-hidden>
          <i>Title</i>
          <i>Due</i>
        </span>
        <span className="lib-stamp">Your pick</span>
        <span className="lib-loan-ask">What should I read next?</span>
      </>
    ),
  },
]
