import {
  AnimatePresence,
  motion,
  type MotionValue,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from 'framer-motion'
import { useEffect, useRef, useState } from 'react'

const EASE = [0.16, 1, 0.3, 1] as const

/** What the astronaut says on reaching each section. */
const LINES: Record<string, string> = {
  about: 'Out of the cosmos. Meet the person.',
  workspace: 'Picking up signals from GitHub…',
  beyond: 'Beyond code: debates, MUN, rabbit holes.',
  journey: 'The journey so far, one orbit at a time.',
  contact: 'Touchdown. Say hello!',
}
const POKES = ['Hi there!', 'Still descending…', 'Mind the gravity.', 'Keep scrolling ↓', 'Houston, all good here.']

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

/**
 * A small astronaut, tethered to the cosmos above, who drifts down the right edge as the visitor scrolls
 * from the hero to the footer. Scroll speed tilts it and fires its jetpack; each section gets a line.
 * Decorative: hidden from assistive tech, and not shown at all to visitors who asked for reduced motion.
 */
export function Astronaut() {
  const reduced = useReducedMotion()
  const { scrollY } = useScroll()
  const range = useRef({ start: Number.POSITIVE_INFINITY, end: Number.POSITIVE_INFINITY })
  const [vh, setVh] = useState(() => (typeof window === 'undefined' ? 800 : window.innerHeight))
  const [narrow, setNarrow] = useState(false)
  const [active, setActive] = useState(false)
  const [bubble, setBubble] = useState<string | null>(null)
  const [wave, setWave] = useState(0)
  const [moving, setMoving] = useState(false)
  const bubbleTimer = useRef(0)
  const idleTimer = useRef(0)
  const progress = useMotionValue(0)

  // The descent runs from just before the hero ends to the bottom of the page.
  useEffect(() => {
    const measure = () => {
      const hero = document.getElementById('home')
      const heroEnd = hero ? hero.offsetTop + hero.offsetHeight : window.innerHeight
      range.current = {
        start: heroEnd - window.innerHeight * 0.55,
        end: Math.max(heroEnd, document.documentElement.scrollHeight - window.innerHeight),
      }
      setVh(window.innerHeight)
      setNarrow(window.innerWidth < 768)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(document.body)
    window.addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

  const say = (text: string, ms = 2800) => {
    window.clearTimeout(bubbleTimer.current)
    setBubble(text)
    if (ms > 0) bubbleTimer.current = window.setTimeout(() => setBubble(null), ms)
  }

  useMotionValueEvent(scrollY, 'change', (v) => {
    const { start, end } = range.current
    progress.set(clamp((v - start) / Math.max(1, end - start), 0, 1))
    setActive(v > start)
    // On phones the astronaut only shows while the page is moving, so it never sits on top of text.
    setMoving(true)
    window.clearTimeout(idleTimer.current)
    idleTimer.current = window.setTimeout(() => setMoving(false), 900)
  })

  // A line for each section as it reaches the middle of the screen.
  useEffect(() => {
    if (reduced) return
    const seen = new Set<string>()
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          const id = e.target.id
          if (id === 'contact') say(LINES.contact, 0)
          else if (!seen.has(id)) say(LINES[id])
          seen.add(id)
        }
      },
      { rootMargin: '-45% 0px -45% 0px' },
    )
    Object.keys(LINES).forEach((id) => {
      const el = document.getElementById(id)
      if (el) io.observe(el)
    })
    return () => io.disconnect()
  }, [reduced])

  // Other parts of the page can hand the astronaut a line (the back-to-top button does).
  useEffect(() => {
    const onSay = (e: Event) => {
      const text = (e as CustomEvent<string>).detail
      if (text) say(text, 2200)
    }
    window.addEventListener('astronaut:say', onSay)
    return () => window.removeEventListener('astronaut:say', onSay)
  }, [])

  useEffect(() => () => {
    window.clearTimeout(bubbleTimer.current)
    window.clearTimeout(idleTimer.current)
  }, [])

  // Position: from near the top of the screen to near the bottom, with a slow sway.
  const top = useTransform(progress, (p) => vh * (0.14 + p * 0.64))
  const sway = useTransform(progress, (p) => Math.sin(p * Math.PI * 5) * (narrow ? 8 : 22))
  const velocity = useSpring(useVelocity(scrollY), { stiffness: 120, damping: 28 })
  const tilt = useTransform(velocity, [-2500, 0, 2500], [16, 0, -16], { clamp: true })
  const flame = useTransform(velocity, (v) => clamp(Math.abs(v) / 2200, 0.18, 1))
  // The tether hangs from the top edge to the backpack.
  const c = narrow ? 28 : 38
  const tether = useTransform([top, sway], ([t, s]: number[]) => `M ${c} 0 Q ${c + s * 0.6} ${t * 0.55} ${c + s} ${t + 30}`)

  if (reduced) return null
  const size = narrow ? 46 : 68
  const shown = active && (!narrow || moving || bubble === LINES.contact)

  return (
    <div className="pointer-events-none fixed top-0 right-[max(14px,calc((100vw-82rem)/2-88px))] z-40 h-full w-[76px] max-md:right-1 max-md:w-[56px]" aria-hidden>
      <AnimatePresence>
        {shown && (
          <motion.div
            key="astronaut"
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.5 } }}
            transition={{ duration: 0.6 }}
          >
            <svg className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
              <motion.path d={tether} fill="none" stroke="rgb(195 180 238 / 0.35)" strokeWidth="1" strokeDasharray="3 5" />
            </svg>
            <motion.div className="absolute left-0" style={{ top, x: sway, width: narrow ? 56 : 76 }}>
              <motion.div
                initial={{ y: -180, rotate: -40, scale: 0.6 }}
                animate={{ y: 0, rotate: 0, scale: 1 }}
                transition={{ type: 'spring', stiffness: 70, damping: 12 }}
              >
                <motion.div style={{ rotate: tilt }}>
                  <button
                    type="button"
                    tabIndex={-1}
                    className="pointer-events-auto relative mx-auto block cursor-pointer animate-[drift_6s_ease-in-out_infinite]"
                    style={{ width: size }}
                    onClick={() => {
                      setWave((w) => w + 1)
                      say(POKES[Math.floor(Math.random() * POKES.length)], 2000)
                    }}
                    data-cursor
                  >
                    <AstronautArt flame={flame} wave={wave} />
                  </button>
                </motion.div>
              </motion.div>

              <AnimatePresence>
                {bubble && (
                  // .glass sets position: relative, so the placement lives on this wrapper.
                  <motion.div
                    key={bubble}
                    className="absolute top-3 right-[calc(100%+4px)] w-max"
                    initial={{ opacity: 0, x: 10, scale: 0.9, filter: 'blur(6px)' }}
                    animate={{ opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' }}
                    exit={{ opacity: 0, x: 6, filter: 'blur(6px)' }}
                    transition={{ duration: 0.45, ease: EASE }}
                  >
                    <p className="glass max-w-[13rem] rounded-2xl rounded-tr-sm px-3 py-2 font-ui text-[0.78rem] leading-snug font-medium text-white/90 max-md:max-w-[10rem] max-md:text-[0.7rem]">
                      {bubble}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** The astronaut itself: suit, visor with a starry reflection, a blinking antenna and two jetpack flames. */
function AstronautArt({ flame, wave }: { flame: MotionValue<number>; wave: number }) {
  return (
    <svg viewBox="0 0 100 130" className="block h-auto w-full overflow-visible drop-shadow-[0_0_14px_rgb(150_130_255/0.35)]">
      <defs>
        <linearGradient id="astro-visor" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8f7bff" />
          <stop offset="0.45" stopColor="#2a1f6e" />
          <stop offset="1" stopColor="#0c0a26" />
        </linearGradient>
        <linearGradient id="astro-suit" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d9dcef" />
        </linearGradient>
        <linearGradient id="astro-flame" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff3d6" />
          <stop offset="0.35" stopColor="#ff9b66" />
          <stop offset="1" stopColor="#ff6a3d" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Jetpack flames, longer the faster the page moves */}
      {[36, 64].map((x) => (
        <motion.path
          key={x}
          d={`M ${x - 5} 96 Q ${x} 128 ${x + 5} 96 Z`}
          fill="url(#astro-flame)"
          style={{ scaleY: flame, originY: 0, originX: 0.5 }}
        />
      ))}

      {/* Backpack */}
      <rect x="24" y="48" width="52" height="48" rx="11" fill="#bfc3dc" />
      <rect x="29" y="90" width="12" height="7" rx="2" fill="#8e93b3" />
      <rect x="59" y="90" width="12" height="7" rx="2" fill="#8e93b3" />

      {/* Legs */}
      <path d="M38 92 L32 112 Q31 117 37 117 L44 117 Q47 117 46 113 L48 94 Z" fill="url(#astro-suit)" stroke="#c4c8de" strokeWidth="1" />
      <path d="M62 92 L70 110 Q72 115 66 116 L59 117 Q55 117 56 113 L52 94 Z" fill="url(#astro-suit)" stroke="#c4c8de" strokeWidth="1" />
      <rect x="31" y="111" width="16" height="7" rx="3" fill="#ff9b66" />
      <rect x="55" y="110" width="16" height="7" rx="3" fill="#ff9b66" transform="rotate(-8 63 113)" />

      {/* Body */}
      <rect x="30" y="52" width="40" height="44" rx="15" fill="url(#astro-suit)" stroke="#c4c8de" strokeWidth="1" />
      <rect x="39" y="64" width="22" height="13" rx="3.5" fill="#1d1946" />
      <circle cx="44" cy="70.5" r="2" fill="#ff9b66" />
      <circle cx="50" cy="70.5" r="2" fill="#7fd4ff" />
      <rect x="54" y="69" width="4" height="3" rx="1" fill="#93a3ff" />

      {/* Arms: the left one waves when clicked */}
      <path d="M68 58 Q82 64 80 80 Q79 85 74 83 Q74 70 64 66 Z" fill="url(#astro-suit)" stroke="#c4c8de" strokeWidth="1" />
      <circle cx="77" cy="83" r="5" fill="#e6e8f5" stroke="#c4c8de" strokeWidth="1" />
      <motion.g
        key={wave}
        style={{ originX: '32px', originY: '60px' }}
        animate={wave ? { rotate: [0, 55, 25, 55, 0] } : undefined}
        transition={{ duration: 1.1, ease: 'easeInOut' }}
      >
        <path d="M32 58 Q18 64 20 80 Q21 85 26 83 Q26 70 36 66 Z" fill="url(#astro-suit)" stroke="#c4c8de" strokeWidth="1" />
        <circle cx="23" cy="83" r="5" fill="#e6e8f5" stroke="#c4c8de" strokeWidth="1" />
      </motion.g>

      {/* Helmet */}
      <circle cx="50" cy="32" r="25" fill="url(#astro-suit)" stroke="#c4c8de" strokeWidth="1" />
      <ellipse cx="50" cy="33" rx="18" ry="15" fill="url(#astro-visor)" />
      {/* Starry reflection on the visor */}
      <path d="M38 27 Q42 21 50 20" fill="none" stroke="#fff" strokeOpacity="0.75" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="58" cy="38" r="0.9" fill="#fff" />
      <circle cx="54" cy="42" r="0.6" fill="#fff" fillOpacity="0.8" />
      <circle cx="62" cy="31" r="0.6" fill="#fff" fillOpacity="0.7" />
      {/* Antenna */}
      <line x1="66" y1="13" x2="72" y2="3" stroke="#c4c8de" strokeWidth="1.5" />
      <circle cx="72" cy="3" r="3" fill="#ff9b66" className="animate-[blink_2.4s_ease-in-out_infinite]" />
    </svg>
  )
}
