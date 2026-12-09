import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { heroBoxes } from '../../data/boxes'
import { profile } from '../../data/profile'
import { useScrollTo } from '../../hooks/useScrollTo'
import { toRoman } from '../../utils/roman'
import { DustMotes } from './DustMotes'
import { StoneWall } from './StoneWall'
import { SundialLoader } from './SundialLoader'

const NAME = 'HRIDYA'
const SEEN_KEY = 'vault-opened'

const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The ancient prototype's hero: a dark stone vault lit by a torch that follows the pointer (or wanders on its own),
 * with the name carved and gilded into the wall and the sections cut into plaques along the bottom.
 * Scrolling floods the vault with light and fades it into parchment, where the About section begins.
 */
export function VaultHero() {
  const scrollTo = useScrollTo()
  const [reduced] = useState(prefersReducedMotion)
  // The sundial plays once per visit; skipped entirely for reduced motion.
  const [opened, setOpened] = useState(() => reduced || sessionStorage.getItem(SEEN_KEY) === '1')
  const onOpen = useCallback(() => {
    sessionStorage.setItem(SEEN_KEY, '1')
    setOpened(true)
  }, [])

  const sectionRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const nameRef = useRef<HTMLDivElement>(null)
  const pointerActive = useRef(false)

  // Torch position: `tx/ty` is where it is heading, `x/y` follows with a little lag, like a hand-held flame.
  const tx = useMotionValue(0)
  const ty = useMotionValue(0)
  const x = useSpring(tx, { stiffness: 90, damping: 18, mass: 0.6 })
  const y = useSpring(ty, { stiffness: 90, damping: 18, mass: 0.6 })
  const baseRadius = useMotionValue(240)

  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end end'] })
  const flood = useTransform(scrollYProgress, [0.04, 0.7], [0, 1])
  const radius = useTransform([baseRadius, flood], ([b, f]: number[]) => (reduced ? 4000 : b + f * f * 2600))
  const darkness = useTransform(scrollYProgress, [0.5, 0.8], [reduced ? 0.35 : 0.9, 0])
  const lip = useTransform(scrollYProgress, [0.6, 1], [0, 1])
  const nameScale = useTransform(scrollYProgress, [0, 1], [1, 1.06])
  const cueOpacity = useTransform(scrollYProgress, [0, 0.08], [1, 0])

  const mask = useMotionTemplate`radial-gradient(circle ${radius}px at ${x}px ${y}px, transparent 0%, transparent 28%, rgb(0 0 0 / 0.75) 70%, black 100%)`
  const glowRadius = useTransform(radius, (r) => r * 1.25)
  const glow = useMotionTemplate`radial-gradient(circle ${glowRadius}px at ${x}px ${y}px, rgb(255 170 85 / 0.30), rgb(255 140 60 / 0.10) 45%, transparent 72%)`

  /** Where the torch idles: around the inscription, so it keeps passing over the name. */
  const restPoint = () => {
    const stage = stageRef.current?.getBoundingClientRect()
    const name = nameRef.current?.getBoundingClientRect()
    if (!stage) return { cx: 0, cy: 0, w: 0, h: 0 }
    const cy = name ? name.top - stage.top + name.height * 0.55 : stage.height * 0.4
    return { cx: stage.width / 2, cy, w: stage.width, h: stage.height }
  }

  // Size the flame to the room, and centre it on the name to start with.
  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const fit = () => {
      const { width, height } = stage.getBoundingClientRect()
      baseRadius.set(Math.max(150, Math.min(width, height) * 0.34))
      if (!pointerActive.current) {
        const { cx, cy } = restPoint()
        tx.set(cx)
        ty.set(cy)
        x.jump(cx)
        y.jump(cy)
      }
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(stage)
    return () => ro.disconnect()
  }, [baseRadius, tx, ty, x, y])

  // With no pointer in the room (touch screens, or before the mouse moves), the torch wanders on its own.
  useEffect(() => {
    if (reduced || !opened) return
    const stage = stageRef.current
    if (!stage) return
    let raf = 0
    const start = performance.now()
    const wander = (now: number) => {
      if (!pointerActive.current) {
        const { cx, cy, w, h } = restPoint()
        const t = (now - start) / 1000
        tx.set(cx + Math.sin(t * 0.45) * w * 0.3)
        ty.set(cy + Math.sin(t * 0.31 + 1) * Math.min(h * 0.14, 110))
      }
      raf = requestAnimationFrame(wander)
    }
    raf = requestAnimationFrame(wander)
    return () => cancelAnimationFrame(raf)
  }, [reduced, opened, tx, ty])

  const aimAt = (el: HTMLElement) => {
    const stage = stageRef.current?.getBoundingClientRect()
    const r = el.getBoundingClientRect()
    if (!stage) return
    pointerActive.current = true
    tx.set(r.left - stage.left + r.width / 2)
    ty.set(r.top - stage.top + r.height / 2)
  }

  const year = toRoman(new Date().getFullYear())

  return (
    <section id="home" ref={sectionRef} aria-labelledby="hero-title" data-nav-dark="true" className="relative h-[200svh] bg-paper">
      {!opened && <SundialLoader onOpen={onOpen} />}

      <div
        ref={stageRef}
        className="sticky top-0 h-[100svh] overflow-hidden bg-[#1b1712]"
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          pointerActive.current = true
          tx.set(e.clientX - r.left)
          ty.set(e.clientY - r.top)
        }}
        onPointerLeave={() => (pointerActive.current = false)}
      >
        <StoneWall className="absolute inset-0 size-full" />

        {/* The inscription */}
        <motion.div ref={nameRef} className="absolute inset-x-0 top-[22%] flex flex-col items-center px-4 md:top-[20%]" style={{ scale: nameScale }}>
          <h1 id="hero-title" className="sr-only">
            {profile.name}: a mind full of questions, a keyboard full of possibilities.
          </h1>
          {opened && (
            <>
              <svg viewBox="0 0 1000 250" className="w-[min(94vw,1150px)] overflow-visible" aria-hidden>
                <defs>
                  <linearGradient id="gold-leaf" x1="0" x2="1" y1="0" y2="0.35">
                    <stop offset="0" stopColor="#8a6a2c" />
                    <stop offset="0.35" stopColor="#e9c873" />
                    <stop offset="0.5" stopColor="#fff1c2" />
                    <stop offset="0.65" stopColor="#d7ad52" />
                    <stop offset="1" stopColor="#7c5c24" />
                    {!reduced && (
                      <animateTransform attributeName="gradientTransform" type="translate" values="-0.6 0; 0.6 0; -0.6 0" dur="7s" repeatCount="indefinite" />
                    )}
                  </linearGradient>
                </defs>
                {/* Cut depth: a shadow above each stroke and a lit lip below, faded in as the letters are gilded */}
                {[
                  { dy: -3, fill: '#0b0806', opacity: 0.85 },
                  { dy: 3, fill: '#ffdcaa', opacity: 0.14 },
                ].map((layer) => (
                  <text
                    key={layer.dy}
                    x="500"
                    y={196 + layer.dy}
                    textAnchor="middle"
                    fontFamily="Cinzel Variable, serif"
                    fontWeight="700"
                    fontSize="208"
                    letterSpacing="14"
                    fill={layer.fill}
                    opacity={layer.opacity}
                  >
                    {NAME.split('').map((ch, i) => (
                      <tspan key={i} className="carve-letter" style={{ '--carve-delay': `${0.2 + i * 0.16}s` } as CSSProperties}>
                        {ch}
                      </tspan>
                    ))}
                  </text>
                ))}
                <text
                  x="500"
                  y="196"
                  textAnchor="middle"
                  fontFamily="Cinzel Variable, serif"
                  fontWeight="700"
                  fontSize="208"
                  letterSpacing="14"
                  fill="url(#gold-leaf)"
                  stroke="#e9c873"
                  strokeWidth="2"
                >
                  {NAME.split('').map((ch, i) => (
                    <tspan key={i} className="carve-letter" style={{ '--carve-delay': `${0.2 + i * 0.16}s` } as CSSProperties}>
                      {ch}
                    </tspan>
                  ))}
                </text>
              </svg>
              <motion.p
                className="mt-2 text-center font-carved text-[clamp(0.62rem,1.1vw,0.85rem)] tracking-[0.5em] text-[#d9b766] uppercase"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: reduced ? 0 : 2.6, duration: 1 }}
              >
                The curious codex · Anno {year}
              </motion.p>
            </>
          )}
        </motion.div>

        {/* Sections, cut into plaques along the foot of the wall */}
        <nav aria-label="Sections" className="absolute inset-x-0 bottom-[9%] px-4">
          <ul className="mx-auto grid max-w-6xl grid-cols-4 gap-2 md:grid-cols-8 md:gap-3">
            {heroBoxes.map((box, i) => (
              <li key={box.id}>
                <button
                  type="button"
                  onClick={() => scrollTo(box.id)}
                  onFocus={(e) => aimAt(e.currentTarget)}
                  onPointerEnter={(e) => aimAt(e.currentTarget)}
                  aria-label={`${box.label.join(' ')}: ${box.caption}`}
                  className="engraved-link group flex h-full w-full flex-col items-center gap-1 rounded-[3px] bg-[#5b4a39] px-1 py-3 text-center shadow-[inset_0_2px_6px_rgb(0_0_0/0.65),inset_0_-1px_0_rgb(255_220_170/0.08)] outline-none focus-visible:ring-1 focus-visible:ring-[#e2bd62]/70"
                >
                  <span className="engraved font-carved text-[0.7rem] font-bold tracking-[0.2em]">{toRoman(i + 1)}</span>
                  <span className="engraved font-carved text-[clamp(0.55rem,0.9vw,0.72rem)] font-semibold tracking-[0.14em] uppercase">
                    {box.label.join(' ')}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </nav>

        {/* Light and atmosphere */}
        {!reduced && <DustMotes x={x} y={y} radius={radius} />}
        <motion.div className="torch-flicker pointer-events-none absolute inset-0 mix-blend-screen" style={{ backgroundImage: glow }} aria-hidden />
        <motion.div
          className="pointer-events-none absolute inset-0 bg-[#0a0806]"
          style={{ maskImage: mask, WebkitMaskImage: mask, opacity: darkness }}
          aria-hidden
        />

        <motion.p
          className="pointer-events-none absolute inset-x-0 bottom-[1.6%] text-center font-carved text-[0.62rem] tracking-[0.4em] text-[#efe3c8]/45 uppercase"
          style={{ opacity: cueOpacity }}
          aria-hidden
        >
          Scroll to let the light in ↓
        </motion.p>

        {/* Once the vault is lit, a parchment lip rises from the floor and carries on into the next section */}
        <motion.div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[22%] bg-gradient-to-b from-transparent via-paper/70 to-paper"
          style={{ opacity: lip }}
          aria-hidden
        />
      </div>
    </section>
  )
}
