import {
  animate,
  motion,
  motionValue,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  useVelocity,
  type MotionValue,
} from 'framer-motion'
import { ArrowDown } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { easeOutExpo } from '../../animations/variants'
import { heroBoxes } from '../../data/boxes'
import { profile } from '../../data/profile'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { useScrollTo } from '../../hooks/useScrollTo'
import { BoxArt } from './BoxArt'
import { Claw, CLAW_REACH } from './Claw'

/**
 * Where each box sits in the desktop pile, in cqw of the pile's width (boxes are 21cqw wide).
 * Back row first, front row second; later boxes draw on top.
 */
const PILE: { left: number; top: number; rotate: number }[] = [
  { left: 6, top: 3, rotate: -4 },
  { left: 28, top: 1.5, rotate: 3 },
  { left: 50, top: 3.5, rotate: -2 },
  { left: 72, top: 2, rotate: 4.5 },
  { left: 1, top: 14.5, rotate: 3 },
  { left: 23.5, top: 15.5, rotate: -3.5 },
  { left: 46, top: 14, rotate: 2.5 },
  { left: 68.5, top: 15, rotate: -4 },
]
const BOX_W = 21
const PILE_H = 30

const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms))

/** Resolves once a spring-driven value has (nearly) reached `to`. */
function arrive(mv: MotionValue<number>, to: number) {
  return new Promise<void>((resolve) => {
    if (Math.abs(mv.get() - to) < 2) return resolve()
    const done = () => {
      unsub()
      window.clearTimeout(timer)
      resolve()
    }
    const unsub = mv.on('change', (v) => Math.abs(v - to) < 2 && done())
    const timer = window.setTimeout(done, 1400)
  })
}

export function Hero() {
  const scrollTo = useScrollTo()
  const reduced = useReducedMotion()
  const desktop = useMediaQuery('(min-width: 768px)')
  const clawOn = desktop && !reduced

  const stageRef = useRef<HTMLElement>(null)
  const pileRef = useRef<HTMLDivElement>(null)
  const boxRefs = useRef<(HTMLDivElement | null)[]>([])
  const busy = useRef(false)
  const hovered = useRef<number | null>(null)
  const restLen = useRef(120)
  const [picked, setPicked] = useState<number | null>(null)
  const [ready, setReady] = useState(false)
  const readyRef = useRef(false)

  // Claw state. `target` is where it wants to be; `clawX` springs after it, and the cable tilts with its speed.
  const target = useMotionValue(0)
  const clawX = useSpring(target, { stiffness: 110, damping: 17, mass: 0.9 })
  const velocity = useVelocity(clawX)
  const tilt = useSpring(useTransform(velocity, [-1600, 0, 1600], [-9, 0, 9], { clamp: true }), { stiffness: 140, damping: 9 })
  const cable = useMotionValue(0)
  const grip = useMotionValue(0)
  const boxY = useMemo(() => heroBoxes.map(() => motionValue(0)), [])

  const stageWidth = () => stageRef.current?.getBoundingClientRect().width ?? 0

  // Measure where the claw rests (a little above the pile) and lower it in once the boxes have landed.
  useEffect(() => {
    if (!clawOn) return
    const stage = stageRef.current
    const pile = pileRef.current
    if (!stage || !pile) return
    const measure = () => {
      const top = pile.getBoundingClientRect().top - stage.getBoundingClientRect().top
      restLen.current = Math.max(40, top - CLAW_REACH - 110)
      if (!busy.current && readyRef.current) cable.set(restLen.current)
      if (!busy.current && hovered.current === null) target.set(stageWidth() / 2)
    }
    clawX.jump(stageWidth() / 2)
    target.jump(stageWidth() / 2)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(stage)
    return () => ro.disconnect()
  }, [clawOn, cable, clawX, target])

  useEffect(() => {
    if (!clawOn || ready) return
    const controls = animate(cable, restLen.current, { delay: 1.3, duration: 1.1, ease: easeOutExpo })
    controls.then(() => {
      readyRef.current = true
      setReady(true)
    })
    return () => controls.stop()
  }, [clawOn, ready, cable])

  const grabPoint = (i: number) => {
    const stage = stageRef.current?.getBoundingClientRect()
    const face = boxRefs.current[i]?.getBoundingClientRect()
    if (!stage || !face) return null
    const depth = face.width * 0.12 // the top face recedes up and to the right by this much
    return { x: face.left - stage.left + face.width / 2 + depth / 2, y: face.top - stage.top - depth / 2 }
  }

  const aimAt = (i: number) => {
    hovered.current = i
    if (busy.current || !clawOn) return
    const p = grabPoint(i)
    if (p) target.set(p.x)
  }

  const pick = useCallback(
    async (i: number) => {
      const id = heroBoxes[i].id
      if (busy.current) return
      const p = clawOn ? grabPoint(i) : null
      if (!p) return scrollTo(id)

      busy.current = true
      setPicked(i)
      target.set(p.x)
      await arrive(clawX, p.x)

      const drop = p.y - CLAW_REACH + 6
      await animate(cable, drop, { duration: 0.55, ease: [0.5, 0, 0.75, 0] })
      await animate(grip, 1, { duration: 0.2, ease: 'easeOut' })
      const lift = { duration: 0.75, ease: easeOutExpo }
      await Promise.all([animate(cable, restLen.current, lift), animate(boxY[i], -(drop - restLen.current), lift)])
      await sleep(200)
      scrollTo(id)

      // Out of sight by now: drop the box back on the pile and reset.
      await sleep(900)
      animate(grip, 0, { duration: 0.2 })
      animate(boxY[i], 0, { type: 'spring', stiffness: 260, damping: 15 })
      setPicked(null)
      busy.current = false
    },
    // grabPoint only reads refs, so it is left out.
    [clawOn, scrollTo, target, clawX, cable, grip, boxY],
  )

  const onPointerMove = (e: ReactPointerEvent) => {
    if (!clawOn || busy.current || hovered.current !== null) return
    const left = stageRef.current?.getBoundingClientRect().left ?? 0
    target.set(Math.min(Math.max(e.clientX - left, 48), stageWidth() - 48))
  }

  return (
    <section
      id="home"
      ref={stageRef}
      aria-labelledby="hero-title"
      className="relative flex flex-col overflow-hidden pt-28 pb-10 md:min-h-[100svh] md:pt-24 md:pb-8"
      onPointerMove={onPointerMove}
      onPointerLeave={() => clawOn && !busy.current && target.set(stageWidth() / 2)}
    >
      {clawOn && <Claw x={clawX} cable={cable} grip={grip} tilt={tilt} swaying={ready && picked === null} />}

      {/* The visible title is the HRIDYA wordmark; this gives screen readers and search engines the full line. */}
      <h1 id="hero-title" className="sr-only">
        {profile.name}: a mind full of questions, a keyboard full of possibilities.
      </h1>

      {/* Wordmark + the pile of section boxes */}
      <div className="relative md:mt-auto">
        {/* Sized by width or height, whichever is tighter; the pile below overlaps its lower third. */}
        <motion.p
          aria-hidden
          className="pointer-events-none relative z-0 mb-[-0.3em] text-center font-display text-[min(25.5vw,40svh)] leading-[0.78] font-bold tracking-[-0.06em] whitespace-nowrap text-ink select-none"
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.1, delay: 0.25, ease: easeOutExpo }}
        >
          HRIDYA
        </motion.p>

        <nav aria-label="Sections" className="container-x relative z-10">
          <div
            ref={pileRef}
            className="mx-auto [container-type:inline-size]"
            // On desktop the pile also shrinks with the window height so the whole hero fits on one screen.
            style={{ maxWidth: desktop ? 'min(78rem, calc((100svh - 15rem) * 2.35))' : undefined }}
          >
            <ul
              className={desktop ? 'relative' : 'grid grid-cols-2 gap-x-6 gap-y-12 pt-6 pr-4'}
              style={desktop ? { height: `${PILE_H}cqw` } : undefined}
            >
              {heroBoxes.map((box, i) => {
                const spot = PILE[i]
                const isPicked = picked === i
                return (
                  <motion.li
                    key={box.id}
                    className={desktop ? 'absolute' : 'relative'}
                    style={{
                      y: boxY[i],
                      ...(desktop ? { left: `${spot.left}cqw`, top: `${spot.top}cqw`, width: `${BOX_W}cqw` } : {}),
                      zIndex: isPicked ? 50 : i + 1,
                    }}
                  >
                    <motion.div
                      initial={reduced ? { opacity: 0 } : { opacity: 0, y: '-420%', rotate: spot.rotate * 4 }}
                      animate={{ opacity: 1, y: '0%', rotate: desktop && !isPicked ? spot.rotate : 0 }}
                      transition={{
                        opacity: { duration: 0.25, delay: 0.45 + i * 0.07 },
                        y: { type: 'spring', stiffness: 150, damping: 15, mass: 1.1, delay: 0.45 + i * 0.07 },
                        rotate: { type: 'spring', stiffness: 120, damping: 12, delay: isPicked ? 0 : 0.45 + i * 0.07 },
                      }}
                      style={{ filter: 'drop-shadow(0 14px 16px rgb(32 33 36 / 0.16))' }}
                    >
                      <button
                        type="button"
                        onClick={() => pick(i)}
                        onPointerEnter={() => aimAt(i)}
                        onPointerLeave={() => (hovered.current = null)}
                        onFocus={() => aimAt(i)}
                        onBlur={() => (hovered.current = null)}
                        aria-label={`${box.number} ${box.label.join(' ')}: ${box.caption}`}
                        className="block w-full cursor-pointer text-left transition-transform duration-300 ease-out hover:-translate-y-2 focus-visible:-translate-y-2"
                      >
                        <BoxArt box={box} ref={(el) => void (boxRefs.current[i] = el)} />
                      </button>
                    </motion.div>
                  </motion.li>
                )
              })}
            </ul>
          </div>
        </nav>

        <motion.p
          className="relative z-[60] mt-6 flex justify-center md:absolute md:inset-x-0 md:-bottom-1 md:mt-0"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 1.5, ease: easeOutExpo }}
        >
          <span className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 font-mono text-[0.7rem] tracking-[0.14em] text-paper uppercase">
            Pick a box <ArrowDown className="size-3.5" aria-hidden />
          </span>
        </motion.p>
      </div>
    </section>
  )
}
