import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
  type TargetAndTransition,
} from 'framer-motion'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { profile } from '../../data/profile'
import { projects } from '../../data/projects'
import { useScrollTo } from '../../hooks/useScrollTo'

/**
 * The home masthead, set like a magazine cover on a solid forest block: the name in an oversized high-contrast
 * serif crossing a tilted photographic print on a terracotta backing, an outlined monogram behind it for depth,
 * one statement, and the way into the work. A few hand-made marks (a four-point star, a drawn arrow, a pixel
 * cursor) each sit where they point at something. The portrait opens into a full view and closes back into place.
 *
 * Layout is measured in `--u` (1vw, frozen at 1440px) so the composition scales as one piece.
 */

const EASE = [0.16, 1, 0.3, 1] as const
const SPRING = { type: 'spring', stiffness: 190, damping: 28, mass: 0.9 } as const
const PORTRAIT_ALT = `${profile.name} leaning on a boulder by a mountain river, smiling, in a yellow dress`
/** The print is cropped in on the figure; the enlarged view shows the whole photograph. */
const CROP = { scale: 1.75, originX: 0.61, originY: 0.63 }

gsap.registerPlugin(useGSAP, ScrollTrigger)

type Pointer = { x: MotionValue<number>; y: MotionValue<number> }

/** Cursor position as springy -1…1 values; stays at rest for touch and reduced motion. */
function usePointer(): Pointer {
  const reduce = useReducedMotion()
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const sx = useSpring(x, { stiffness: 60, damping: 18, mass: 0.6 })
  const sy = useSpring(y, { stiffness: 60, damping: 18, mass: 0.6 })
  useEffect(() => {
    if (reduce || !window.matchMedia('(pointer: fine)').matches) return
    const onMove = (e: PointerEvent) => {
      x.set((e.clientX / window.innerWidth) * 2 - 1)
      y.set((e.clientY / window.innerHeight) * 2 - 1)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [reduce, x, y])
  return { x: sx, y: sy }
}

/** A layer that drifts `depth` px with the cursor (negative depth drifts the other way). */
function Drift({ p, depth, className, children }: { p: Pointer; depth: number; className?: string; children: ReactNode }) {
  const x = useTransform(p.x, (v) => v * depth)
  const y = useTransform(p.y, (v) => v * depth)
  return (
    <motion.div className={className} style={{ x, y }}>
      {children}
    </motion.div>
  )
}

/** A hand-drawn four-point star: slightly uneven arms, like it was inked rather than plotted. */
function Star({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <path
        d="M51 3 C54 30 63 42 97 49 C64 55 55 66 50 98 C45 67 36 57 4 51 C35 44 47 31 51 3 Z"
        fill="currentColor"
        stroke="var(--color-ink-deep)"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** An 8-bit arrow cursor in ink and cream, drawn on a 10×14 pixel grid. */
const CURSOR = [
  '1.........',
  '11........',
  '121.......',
  '1221......',
  '12221.....',
  '122221....',
  '1222221...',
  '12222221..',
  '122222221.',
  '1222211111',
  '1221221...',
  '121.1221..',
  '11..1221..',
  '.....11...',
]
function PixelCursor({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 10 14" className={className} shapeRendering="crispEdges" aria-hidden>
      {CURSOR.flatMap((row, y) =>
        [...row].map((c, x) =>
          c === '.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={c === '1' ? 'var(--color-ink-deep)' : 'var(--color-cream)'} />,
        ),
      )}
    </svg>
  )
}

/** The cropped print in the masthead and the full photograph in the viewer: one image, zoomed differently. */
function PortraitImage({ open, revealed }: { open: boolean; revealed: boolean }) {
  return (
    <motion.img
      src={profile.photo ?? ''}
      alt={open ? PORTRAIT_ALT : ''}
      width={1250}
      height={1666}
      decoding="async"
      // The masthead print is the largest thing in the first view.
      fetchPriority={open ? undefined : 'high'}
      draggable={false}
      className="absolute inset-0 h-full w-full object-cover select-none"
      style={{ originX: CROP.originX, originY: CROP.originY }}
      initial={open ? { scale: CROP.scale } : revealed ? false : { scale: CROP.scale * 1.18 }}
      animate={{ scale: open ? 1 : CROP.scale }}
      exit={{ scale: CROP.scale }}
      transition={open ? SPRING : { duration: revealed ? 0.6 : 1.6, ease: EASE }}
    />
  )
}

/** The enlarged photograph: a solid ink room, the print lifted into it. Escape or a click anywhere puts it back. */
function PortraitViewer({ onClose }: { onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    close.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      // The close button is the only control: keep focus on it.
      if (e.key === 'Tab') {
        e.preventDefault()
        close.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      opener?.focus({ preventScroll: true })
    }
  }, [onClose])

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`Photograph of ${profile.name}`}
      className="fixed inset-0 z-[80] flex cursor-zoom-out items-center justify-center p-[4vmin]"
      onClick={onClose}
    >
      <motion.div
        className="absolute inset-0 bg-ink-deep/92"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.35 }}
      />
      <motion.div
        layoutId="masthead-portrait"
        className="relative aspect-[3/4] w-[min(100%,calc((100svh-8vmin)*0.75))] overflow-hidden bg-terracotta"
        style={{ rotate: 0 }}
        transition={SPRING}
      >
        <PortraitImage open revealed />
      </motion.div>
      <motion.button
        ref={close}
        type="button"
        onClick={onClose}
        aria-label="Close photograph"
        className="absolute top-[4vmin] right-[4vmin] grid size-12 place-items-center rounded-full bg-mustard text-ink-deep focus-visible:outline-cream"
        initial={{ opacity: 0, scale: 0.6 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.6 }}
        transition={{ ...SPRING, delay: 0.1 }}
      >
        <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
          <path d="M5 5 19 19M19 5 5 19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </motion.button>
    </motion.div>
  )
}

/** The name, each line rising out of its own mask. Readable from the first frame under reduced motion. */
function Name() {
  const reduce = useReducedMotion()
  const [first, ...rest] = profile.name.split(' ')
  const lines = [first, rest.join(' ')]
  return (
    <h1 aria-label={profile.name} className="masthead-display masthead-ink-shadow pointer-events-none relative z-30 text-[calc(var(--u)*22)] text-cream lg:text-[min(calc(var(--u)*14.5),21svh)]">
      {lines.map((line, i) => (
        <span
          key={line}
          aria-hidden
          className={
            i === 0
              ? '-mb-[0.23em] block overflow-hidden pr-[0.08em] pb-[0.3em]'
              : // Narrow screens: drops below the print. Wider: steps in and crosses its left edge.
                'mt-[calc(var(--u)*46)] block overflow-hidden pr-[0.08em] pb-[0.07em] pl-[calc(var(--u)*4)] lg:mt-[-0.07em] lg:pl-[calc(var(--u)*10)]'
          }
        >
          <motion.span
            className="block"
            initial={reduce ? false : { y: '140%', rotate: 3 }}
            animate={{ y: '0%', rotate: 0 }}
            transition={{ duration: 1.15, delay: 0.12 + i * 0.13, ease: EASE }}
            style={{ originX: 0, originY: 1 }}
          >
            {line}
          </motion.span>
        </span>
      ))}
    </h1>
  )
}

/**
 * The first name again, in outline, stacked under itself and running behind the print: the cover's depth layer.
 * Each row sits in its own mask so GSAP can lift it in, and drifts sideways at its own speed as the cover scrolls away.
 */
function Echo() {
  const [first] = profile.name.split(' ')
  return (
    <div
      aria-hidden
      className="masthead-display masthead-outline pointer-events-none absolute top-[calc(var(--u)*27)] left-0 z-10 text-[calc(var(--u)*22)] whitespace-nowrap select-none lg:top-[calc(var(--u)*15)] lg:left-[calc(var(--u)*57)] lg:text-[min(calc(var(--u)*14.5),21svh)]"
    >
      {[0, 1, 2].map((i) => (
        <div key={i} className={`echo-row ${i === 2 ? 'hidden lg:block' : ''}`}>
          <div className="-mb-[0.24em] overflow-hidden pb-[0.3em]">
            <div className="echo-line">{first}</div>
          </div>
        </div>
      ))}
    </div>
  )
}

export function Masthead() {
  const scrollTo = useScrollTo()
  const reduce = useReducedMotion()
  const p = usePointer()
  const [open, setOpen] = useState(false)
  const [hover, setHover] = useState(false)
  const [revealed, setRevealed] = useState(false)
  // The print remounts when the viewer closes, so focus is handed back to the new element.
  const refocus = useRef(false)
  const closeViewer = useCallback(() => {
    refocus.current = true
    setOpen(false)
  }, [])
  const anim = (from: TargetAndTransition) => (reduce ? false : from)
  const root = useRef<HTMLElement>(null)
  const disc = useRef<HTMLDivElement>(null)

  // GSAP drives the cover's new layers: the ink block, the outlined echo, the small stars, the scroll drift and
  // the magnetic scroll disc. Everything is skipped for reduced motion, so the static cover is the final state.
  useGSAP(
    (_, contextSafe) => {
      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap
          .timeline({ delay: 0.5, defaults: { ease: 'expo.out' } })
          .from('.ink-block', { scaleY: 0, transformOrigin: '50% 100%', duration: 1.1 })
          .from('.echo-line', { yPercent: 140, duration: 1.1, stagger: 0.12 }, '<0.2')
          .from('.mini-star', { scale: 0, rotate: -120, duration: 0.8, ease: 'back.out(2.4)', stagger: 0.14 }, '-=0.6')

        // As the cover scrolls away, each echo row slides left a little further than the one above it.
        gsap.utils.toArray<HTMLElement>('.echo-row').forEach((row, i) => {
          gsap.to(row, {
            xPercent: -(6 + i * 6),
            ease: 'none',
            scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: 0.6 },
          })
        })
      })

      // The scroll disc leans toward a nearby cursor and springs back when it leaves.
      mm.add('(pointer: fine) and (prefers-reduced-motion: no-preference)', () => {
        const el = disc.current
        if (!el || !contextSafe) return
        const toX = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3.out' })
        const toY = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3.out' })
        const onMove = contextSafe((e: PointerEvent) => {
          const r = el.getBoundingClientRect()
          const dx = e.clientX - (r.left + r.width / 2)
          const dy = e.clientY - (r.top + r.height / 2)
          const near = Math.hypot(dx, dy) < 150
          toX(near ? dx * 0.35 : 0)
          toY(near ? dy * 0.35 : 0)
        })
        window.addEventListener('pointermove', onMove, { passive: true })
        return () => window.removeEventListener('pointermove', onMove)
      })
      return () => mm.revert()
    },
    { scope: root },
  )

  return (
    <section
      ref={root}
      id="home"
      aria-label="Introduction"
      className="masthead-grain relative isolate z-10 bg-forest pt-[4.5rem] text-cream [--u:min(1vw,14.4px)] [overflow-x:clip]"
    >
      {/* Ink cutout behind the lower part of the print, running off the right edge (wide screens). */}
      <div
        aria-hidden
        className="ink-block absolute top-[calc(4.5rem+var(--u)*32)] right-0 bottom-0 left-[calc((100%-min(100%,82rem))/2+clamp(1.25rem,4vw,3rem)+var(--u)*46)] hidden bg-ink-deep lg:block"
      />
      <div className="container-x relative flex min-h-[calc(100svh-4.5rem)] flex-col">
        <div className="relative flex-1 pt-[calc(var(--u)*9)] pb-[calc(var(--u)*12)] lg:pt-[calc(var(--u)*3)] lg:pb-[calc(var(--u)*4)]">
          {/* The print: outlined monogram behind, terracotta backing, the photograph, a star pinned to its corner. */}
          <div
            className="absolute top-[calc(var(--u)*16)] right-[calc(var(--u)*-1)] z-20 aspect-[3/4] w-[calc(var(--u)*52)] lg:top-[calc(var(--u)*2)] lg:right-auto lg:left-[calc(var(--u)*50)] lg:w-[calc(var(--u)*29)]"
            onPointerEnter={() => setHover(true)}
            onPointerLeave={() => setHover(false)}
          >
            {/* Narrow screens: the ink cutout is a slab behind the foot of the print. */}
            <div
              aria-hidden
              className="ink-block pointer-events-none absolute top-[66%] -right-[calc(var(--u)*8)] -left-[calc(var(--u)*20)] h-[calc(var(--u)*30)] bg-ink-deep lg:hidden"
            />

            <Drift p={p} depth={9} className="pointer-events-none absolute inset-0">
              <motion.div
                aria-hidden
                className="absolute inset-0 translate-x-[calc(var(--u)*2.6)] translate-y-[calc(var(--u)*2.2)] bg-terracotta [clip-path:polygon(3%_1%,100%_4%,97%_100%,0_95%)]"
                initial={anim({ rotate: -6, scale: 0.9 })}
                animate={{ rotate: 3.5, scale: 1 }}
                transition={{ ...SPRING, delay: 0.35 }}
              />
            </Drift>

            <Drift p={p} depth={5} className="absolute inset-0">
              {!open && (
                <motion.button
                  ref={(el) => {
                    if (el && refocus.current) {
                      refocus.current = false
                      el.focus({ preventScroll: true })
                    }
                  }}
                  type="button"
                  layoutId="masthead-portrait"
                  onClick={() => setOpen(true)}
                  aria-haspopup="dialog"
                  aria-label={`Enlarge photograph: ${PORTRAIT_ALT}`}
                  className="absolute inset-0 cursor-zoom-in overflow-hidden bg-terracotta outline-offset-4 focus-visible:outline-2 focus-visible:outline-mustard"
                  style={{ rotate: -2.5 }}
                  initial={revealed || reduce ? false : { clipPath: 'inset(100% 0% 0% 0%)' }}
                  animate={{ clipPath: 'inset(0% 0% 0% 0%)' }}
                  transition={{ ...SPRING, clipPath: { duration: 1.25, delay: 0.3, ease: EASE } }}
                  onAnimationComplete={() => setRevealed(true)}
                  whileTap={{ scale: 0.985 }}
                >
                  <PortraitImage open={false} revealed={revealed} />
                </motion.button>
              )}
            </Drift>

            <Drift
              p={p}
              depth={22}
              className="pointer-events-none absolute -top-[calc(var(--u)*6)] -right-[calc(var(--u)*4)] z-10 w-[calc(var(--u)*14)] lg:-top-[calc(var(--u)*4.5)] lg:-right-[calc(var(--u)*4)] lg:w-[calc(var(--u)*9)]"
            >
              <motion.div
                className="text-mustard"
                initial={anim({ scale: 0, rotate: -140 })}
                animate={{ scale: hover ? 1.08 : 1, rotate: hover ? 45 : 0 }}
                transition={{ ...SPRING, stiffness: 160, delay: hover || revealed ? 0 : 0.95 }}
              >
                <Star className="w-full" />
              </motion.div>
            </Drift>
            <Drift p={p} depth={14} className="pointer-events-none absolute top-[calc(var(--u)*5)] -right-[calc(var(--u)*7.5)] z-10 w-[calc(var(--u)*6)] lg:top-[calc(var(--u)*4)] lg:-right-[calc(var(--u)*5.5)] lg:w-[calc(var(--u)*3.6)]">
              <Star className="mini-star w-full text-mustard" />
            </Drift>
            <Drift p={p} depth={-12} className="pointer-events-none absolute -bottom-[calc(var(--u)*5)] right-[calc(var(--u)*6)] z-10 w-[calc(var(--u)*7)] lg:-bottom-[calc(var(--u)*3.5)] lg:right-[calc(var(--u)*-1.5)] lg:w-[calc(var(--u)*4.5)]">
              <Star className="mini-star w-full text-mustard" />
            </Drift>

            {/* The pixel cursor points at the print: the one thing on the cover you can pick up. */}
            <motion.div
              aria-hidden
              className="pointer-events-none absolute bottom-[calc(var(--u)*4)] left-[calc(var(--u)*-3)] z-10 hidden w-[calc(var(--u)*3.2)] lg:block"
              initial={anim({ opacity: 0, x: -14, y: 14 })}
              animate={{ opacity: 1, x: hover ? 4 : 0, y: hover ? -4 : 0, scale: hover ? 0.88 : 1 }}
              transition={{ ...SPRING, delay: hover || revealed ? 0 : 1.5 }}
            >
              <PixelCursor className="w-full" />
            </motion.div>
          </div>

          <Echo />
          <Name />

          {/* The statement and the way in. */}
          <div className="relative z-30 mt-[calc(var(--u)*10)] max-w-[26rem] lg:mt-[calc(var(--u)*3)] lg:max-w-[max(20rem,calc(var(--u)*31))]">
            {/* A drawn arrow from the words to the print. */}
            <svg
              viewBox="0 0 220 120"
              aria-hidden
              className="pointer-events-none absolute top-[calc(var(--u)*-2)] left-[calc(100%+var(--u)*1.5)] hidden w-[calc(var(--u)*14)] text-cream/70 lg:block"
              fill="none"
            >
              <motion.path
                d="M6 104 C 48 112, 104 98, 132 66 C 152 43, 168 28, 206 16"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                initial={anim({ pathLength: 0 })}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1, delay: 1.25, ease: EASE }}
              />
              <motion.path
                d="M188 6 L 208 15 L 196 34"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={anim({ pathLength: 0 })}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.3, delay: 2.1, ease: EASE }}
              />
            </svg>

            <motion.div
              initial={anim({ clipPath: 'inset(0% 100% 0% 0%)' })}
              animate={{ clipPath: 'inset(0% 0% 0% 0%)' }}
              transition={{ duration: 1.1, delay: 0.7, ease: EASE }}
            >
              <p className="flex items-center gap-3 font-mono text-[0.78rem] tracking-[0.04em] text-cream/75">
                <span aria-hidden className="h-px w-8 bg-mustard" />
                [ index / 00 ]
              </p>
              <p className="mt-5 text-[clamp(1.05rem,1.35vw,1.2rem)] leading-[1.5] text-cream/80">
                <span className="block font-editorial text-[clamp(1.45rem,2.2vw,1.95rem)] leading-[1.12] font-normal tracking-[-0.02em] text-cream [font-variation-settings:'opsz'_48]">
                  Instrumentation and control engineering student at {profile.college},
                </span>{' '}
                <span className="mt-2 block">building full-stack systems and machine-learning tools.</span>
              </p>
            </motion.div>

            <motion.button
              type="button"
              onClick={() => scrollTo('work')}
              className="group mt-8 inline-flex items-center gap-3 rounded-full bg-mustard px-6 py-3 text-[1rem] font-medium text-ink-deep shadow-[4px_4px_0_var(--color-ink-deep)] transition-shadow hover:shadow-[6px_6px_0_var(--color-ink-deep)] focus-visible:outline-cream active:shadow-[1px_1px_0_var(--color-ink-deep)]"
              initial={anim({ opacity: 0, y: 16 })}
              animate={{ opacity: 1, y: 0 }}
              whileHover={{ x: -2, y: -2 }}
              whileTap={{ x: 3, y: 3 }}
              transition={{ ...SPRING, opacity: { duration: 0.4, delay: 1 } }}
            >
              Selected work, {String(projects.length).padStart(2, '0')} entries
              <span aria-hidden className="inline-block transition-transform duration-300 group-hover:translate-y-0.5">
                ↓
              </span>
            </motion.button>
          </div>
        </div>

        {/* Colophon strip; the scroll disc sits on its right end, half into the next section. */}
        <div className="relative z-30 border-t border-cream/20 pr-24">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-2 py-3.5 font-mono text-[0.78rem] text-cream/75">
            <span>
              {profile.year} · B.Tech · {profile.college}
            </span>
            <span className="hidden xl:inline">engineering · machine learning · research notes · chess</span>
            <span className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <a href={`mailto:${profile.email}`} className="text-cream underline decoration-mustard/70 underline-offset-4 transition-colors hover:text-mustard">
                {profile.email}
              </a>
              <a href={profile.links.github} target="_blank" rel="noopener noreferrer" className="text-cream transition-colors hover:text-mustard">
                GitHub ↗<span className="sr-only"> (opens in a new tab)</span>
              </a>
              <a href={profile.links.linkedin} target="_blank" rel="noopener noreferrer" className="text-cream transition-colors hover:text-mustard">
                LinkedIn ↗<span className="sr-only"> (opens in a new tab)</span>
              </a>
            </span>
          </div>
        </div>

        <div ref={disc} className="absolute right-[clamp(1.25rem,4vw,3rem)] bottom-0 z-40 translate-y-1/2">
        <motion.button
          type="button"
          onClick={() => scrollTo('work')}
          aria-label="Scroll to selected work"
          className="group relative grid size-[4.25rem] place-items-center rounded-full bg-mustard text-ink-deep shadow-[0_0_0_5px_var(--color-forest),0_0_0_6px_rgb(241_233_216/0.45)] focus-visible:outline-cream lg:size-[4.75rem]"
          initial={anim({ scale: 0, rotate: -90 })}
          animate={{ scale: 1, rotate: 0 }}
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.94 }}
          transition={{ ...SPRING, delay: 0 }}
        >
          <svg viewBox="0 0 24 40" className="h-7 transition-transform duration-300 group-hover:translate-y-1 lg:h-8" fill="none" aria-hidden>
            <path d="M12 2v34M3 27l9 10 9-10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </motion.button>
        </div>
      </div>

      {createPortal(<AnimatePresence>{open && <PortraitViewer key="viewer" onClose={closeViewer} />}</AnimatePresence>, document.body)}
    </section>
  )
}
