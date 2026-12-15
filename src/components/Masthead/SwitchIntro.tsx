import { animate, useReducedMotion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { profile } from '../../data/profile'

/**
 * Opening for the home page, after a toggle-switch preloader: a pill switch sits on ivory, its forest knob flicks
 * across as the track turns mustard, then the knob swells until it covers the screen in forest, which is
 * exactly the hero's background, so the hero's own entrance plays straight out of it.
 *
 * Plays on every full load (or refresh) of the home page, `/#section` included, but not when the home page is
 * reached from another page inside the site, and never with reduced motion. A click or any key skips it.
 */

const EASE_IO = [0.76, 0, 0.24, 1] as const

/** Module state resets on every document load, so this is "already played since the last refresh". */
let played = false

/** The path the document itself was loaded at (before any client-side navigation). */
function loadedPath(): string {
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  try {
    return new URL(nav?.name ?? window.location.href).pathname
  } catch {
    return window.location.pathname
  }
}

export function shouldPlaySwitchIntro(): boolean {
  if (typeof window === 'undefined' || played) return false
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  return loadedPath() === '/'
}

export function SwitchIntro({ onDone }: { onDone: () => void }) {
  const reduce = useReducedMotion()
  const track = useRef<HTMLDivElement>(null)
  const knob = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLParagraphElement>(null)
  const finished = useRef(false)
  const skipRef = useRef<() => void>(() => {})

  useEffect(() => {
    const finish = () => {
      if (finished.current) return
      finished.current = true
      document.documentElement.style.overflow = ''
      onDone()
    }
    played = true
    if (reduce) return finish()

    const t = track.current!
    const k = knob.current!
    const l = label.current!
    document.documentElement.style.overflow = 'hidden'
    window.scrollTo(0, 0)

    let cancelled = false
    const run = async () => {
      await Promise.all([
        animate(t, { scale: [0.8, 1], opacity: [0, 1] }, { duration: 0.5, ease: [0.16, 1, 0.3, 1] }),
        animate(l, { opacity: [0, 1], y: [8, 0] }, { duration: 0.5, delay: 0.1, ease: [0.16, 1, 0.3, 1] }),
      ])
      if (cancelled) return
      // Flick: the knob travels the free length of the track while the track switches on.
      const travel = t.clientWidth - k.offsetWidth - k.offsetLeft * 2
      await Promise.all([
        animate(k, { x: [0, travel] }, { duration: 0.55, delay: 0.15, ease: [0.65, 0, 0.35, 1] }),
        animate(t, { backgroundColor: ['#f1e9d8', '#eeb23e'] }, { duration: 0.3, delay: 0.35 }),
      ])
      if (cancelled) return
      // Swell: grow the knob past the farthest corner of the viewport.
      const r = k.getBoundingClientRect()
      const cx = r.left + r.width / 2
      const cy = r.top + r.height / 2
      const far = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy))
      animate(l, { opacity: 0 }, { duration: 0.2 })
      await animate(k, { scale: (far * 2) / r.width + 0.2 }, { duration: 0.8, delay: 0.12, ease: EASE_IO })
      if (!cancelled) finish()
    }
    void run()

    const skip = () => {
      cancelled = true
      finish()
    }
    skipRef.current = skip
    window.addEventListener('keydown', skip)
    return () => {
      cancelled = true
      window.removeEventListener('keydown', skip)
      document.documentElement.style.overflow = ''
    }
  }, [onDone, reduce])

  return (
    <div
      aria-hidden
      onClick={() => skipRef.current()}
      className="masthead-grain fixed inset-0 z-[95] flex cursor-pointer flex-col items-center justify-center gap-[clamp(1.5rem,4vh,2.5rem)] overflow-hidden bg-cream"
    >
      <p
        ref={label}
        className="font-mono text-[0.72rem] tracking-[0.22em] text-ink-deep uppercase opacity-0"
      >
        {profile.name}
      </p>
      <div
        ref={track}
        className="relative h-[clamp(5.5rem,13vw,9.5rem)] w-[clamp(11rem,27vw,20rem)] rounded-full border-[3px] border-ink-deep bg-cream opacity-0 shadow-[6px_6px_0_var(--color-ink-deep)]"
      >
        <div
          ref={knob}
          className="absolute top-[7%] left-[3.5%] aspect-square h-[86%] rounded-full border-[3px] border-ink-deep bg-forest will-change-transform"
        />
      </div>
    </div>
  )
}
