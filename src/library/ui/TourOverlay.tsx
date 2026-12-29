import { motion } from 'framer-motion'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLibrary } from '../store'
import { STOPS } from '../tour'
import { zoneById } from '../world/layout'
import { DustHeadline } from './DustHeadline'
import { useRisingLines } from './useDrawn'

// Everything the guided tour draws over the room: the headline and its caption, and the navigation.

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
