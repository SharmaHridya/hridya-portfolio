import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { profile } from '../../data/profile'
import { useScrollTo } from '../../hooks/useScrollTo'
import { markIntroSeen, setIntroPlaying, wantsLongIntro } from '../../lib/intro'
import { scrollToY, setScrollStops } from '../../lib/smoothScroll'
import { Cosmos } from './engine'
import { HoldToEnter } from './HoldToEnter'
import { CORE_INDEX, dominant, ERAS, GENESIS_INDEX, holdProgress, HOME, isEra, NAME_INDEX, ORIGINS, timeline, trackSvh } from './timeline'
import { worlds } from './worlds'

const EASE = [0.16, 1, 0.3, 1] as const
const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The first visit's intro, in ms from the moment the engine is ready: the singularity fades up, one line is held,
 * the line dissolves as the bang begins, the name assembles, then everything else arrives.
 */
const INTRO = { line: 800, bang: 3200, boom: 1.2, settled: 2.3, hud: 2600 }

/**
 * The cosmos hero. Two routes through the same engine:
 * - home: the name written as a star chart (who, what, where to go) → the solar system of the work, beside an index
 *   of the five projects. The first visit gets a slower intro; returning visitors get a short one.
 * - origins (optional, its own page): hold to enter → the bang → the history of curiosity (galaxy → Earth → Giza →
 *   the press → the transistor → neural nets → the name in neurons).
 */
export function CosmosHero({ mode = 'home' }: { mode?: 'home' | 'origins' }) {
  const home = mode === 'home'
  const seq = home ? HOME : ORIGINS
  const scrollTo = useScrollTo()
  const [reduced] = useState(prefersReducedMotion)
  // The long intro plays once, on a fresh arrival at the top of the home page.
  const [longIntro] = useState(() => home && wantsLongIntro())
  const sectionRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engine = useRef<Cosmos | null>(null)
  const [particles] = useState(() => (typeof window !== 'undefined' && window.innerWidth < 768 ? 1100 : 2300))
  const [loaded, setLoaded] = useState(false)
  const [ignited, setIgnited] = useState(reduced)
  const [hudOn, setHudOn] = useState(reduced)
  const [introLine, setIntroLine] = useState(false)
  const [era, setEra] = useState(0)
  const [coreOn, setCoreOn] = useState(false)
  const [nameBox, setNameBox] = useState<{ top: number; bottom: number } | null>(null)
  const [passage, setPassage] = useState<string | null>(null)
  // The identity block holds only while the name is still; it leaves the moment the first morph begins.
  const [genesis, setGenesis] = useState(true)

  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end end'] })

  // Remembered outside React state so an engine created after ignition (a remount, or a reload that restores the
  // scroll position before the engine exists) starts already lit instead of waiting at the singularity forever.
  const ignitedRef = useRef(reduced)
  const ignite = useCallback(() => {
    if (ignitedRef.current && engine.current) return
    ignitedRef.current = true
    engine.current?.ignite()
    setIgnited(true)
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const e = new Cosmos(canvas, {
      reduced,
      count: particles,
      sections: 5,
      seq,
      boom: longIntro ? INTRO.boom : home ? 0.5 : 1.4,
      settled: longIntro ? INTRO.settled : home ? 1.25 : 3.4,
    })
    e.onName = setNameBox
    e.onReady = () => setLoaded(true)
    e.progress = scrollYProgress.get()
    if (ignitedRef.current) e.ignite()
    engine.current = e
    void e.start()
    return () => e.destroy()
  }, [reduced, scrollYProgress, particles, seq, home, longIntro])

  // ── The intro ─────────────────────────────────────────────────────────────────────────────────────────────────
  const introTimers = useRef<number[]>([])
  const introDone = useRef(!longIntro)
  const endIntro = useCallback(() => {
    if (introDone.current) return
    introDone.current = true
    introTimers.current.forEach((t) => window.clearTimeout(t))
    introTimers.current = []
    markIntroSeen()
    setIntroPlaying(false)
  }, [])
  const skipIntro = useCallback(() => {
    if (introDone.current) return
    setIntroLine(false)
    ignite()
    engine.current?.finishIntro()
    setHudOn(true)
    endIntro()
  }, [ignite, endIntro])

  // The navbar waits for the long intro (and only for it); leaving the page mid-intro hands it back.
  useEffect(() => {
    setIntroPlaying(longIntro)
    return () => setIntroPlaying(false)
  }, [longIntro])

  // First visit: the line at 0.8 s, the bang at 3.2 s.
  useEffect(() => {
    if (!longIntro || !loaded || introDone.current) return
    introTimers.current.push(
      window.setTimeout(() => setIntroLine(true), INTRO.line),
      window.setTimeout(() => {
        setIntroLine(false)
        ignite()
      }, INTRO.bang),
    )
    const timers = introTimers.current
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [longIntro, loaded, ignite])

  // Returning visitors skip straight to a short bang.
  useEffect(() => {
    if (!home || longIntro || !loaded || ignited) return
    const t = window.setTimeout(ignite, 280)
    return () => window.clearTimeout(t)
  }, [home, longIntro, loaded, ignited, ignite])

  // The rest of the hero arrives once the name has settled.
  useEffect(() => {
    if (!ignited || hudOn) return
    const t = window.setTimeout(() => setHudOn(true), longIntro ? INTRO.hud : home ? 650 : 1900)
    return () => window.clearTimeout(t)
  }, [ignited, hudOn, home, longIntro])
  useEffect(() => {
    if (hudOn) endIntro()
  }, [hudOn, endIntro])

  // Escape skips the intro.
  useEffect(() => {
    if (!longIntro) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') skipIntro()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [longIntro, skipIntro])

  // Space is the origins hold key, so it must never page-scroll there: a held Space keeps auto-repeating after the
  // gate closes and would race to the bottom. Typing a space and pressing a focused button still work.
  useEffect(() => {
    if (home) return
    const block = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.key !== ' ') return
      const el = e.target instanceof Element ? e.target : null
      if (el?.closest('input, textarea, select, button, a, [contenteditable="true"], [role="button"], [role="dialog"]')) return
      e.preventDefault()
    }
    window.addEventListener('keydown', block)
    return () => window.removeEventListener('keydown', block)
  }, [home])

  useMotionValueEvent(scrollYProgress, 'change', (p) => {
    if (engine.current) engine.current.progress = p
    if (p > 0.004) {
      // Scrolling during the intro is as good as skipping it.
      if (!introDone.current) skipIntro()
      else if (!ignited) ignite()
    }
    const stage = timeline(p, seq)
    const d = dominant(stage)
    setEra(d)
    setCoreOn(d === CORE_INDEX)
    setGenesis(stage.a === GENESIS_INDEX && stage.t < 0.03)
    // Narration between scenes belongs to the origins story only.
    setPassage(!home && stage.b !== stage.a && stage.t > 0.04 && stage.t < 0.94 ? (ERAS[stage.b]?.passage ?? null) : null)
  })

  // Each stage is a scroll stop: one wheel, swipe or arrow press glides (with Lenis) to exactly the next one.
  useEffect(() => {
    if (reduced) return
    return setScrollStops(() => {
      const el = sectionRef.current
      if (!el) return null
      const top = el.getBoundingClientRect().top + window.scrollY
      const span = el.offsetHeight - window.innerHeight
      const stops = seq.shapes.map((k, idx) => top + (idx === 0 ? 0 : holdProgress(k, seq)) * span)
      return { stops, end: top + span }
    })
  }, [reduced, seq])

  const jumpTo = useCallback(
    (k: number) => {
      const el = sectionRef.current
      if (!el) return
      const top = el.getBoundingClientRect().top + window.scrollY
      scrollToY(top + holdProgress(k, seq) * (el.offsetHeight - window.innerHeight))
    },
    [seq],
  )

  const current = ERAS[era]
  const introPlaying = longIntro && !hudOn

  return (
    <section
      ref={sectionRef}
      id={home ? 'home' : 'origins'}
      aria-labelledby="hero-title"
      data-nav-dark="true"
      className="relative bg-paper"
      style={{ height: `${trackSvh(seq)}svh` }}
    >
      <h1 id="hero-title" className="sr-only">
        {home ? `${profile.name}: ${profile.roles[0]} and ${profile.roles[1]}` : 'Origins: a short history of curiosity'}
      </h1>
      {/* Where "Work" links land: the solar system and its index. */}
      {home && (
        <div
          id="projects"
          aria-hidden
          className="pointer-events-none absolute left-0 h-px w-px"
          style={{ top: `calc(${holdProgress(CORE_INDEX, seq)} * ${trackSvh(seq) - 100}svh)` }}
        />
      )}

      <div
        className="grain sticky top-0 h-[100svh] overflow-hidden border-b border-line bg-paper text-ink"
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          engine.current?.setPointer(e.clientX - r.left, e.clientY - r.top)
        }}
        onPointerLeave={() => engine.current?.setPointer(-1e4, -1e4)}
      >
        <motion.canvas
          ref={canvasRef}
          className="absolute inset-0 size-full"
          initial={{ opacity: longIntro ? 0 : 1 }}
          animate={{ opacity: !longIntro || loaded ? 1 : 0 }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          aria-hidden
        />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_85%_at_50%_45%,transparent_70%,rgb(10_9_8/0.28))]" aria-hidden />

        {/* The way in. Origins keeps the hold-to-enter ritual; the first visit home gets one held line. */}
        {!home && <AnimatePresence>{!ignited && <HoldToEnter key="enter" loaded={loaded} onEnter={ignite} />}</AnimatePresence>}
        <AnimatePresence>
          {introLine && (
            <motion.p
              key="curiosity"
              className="pointer-events-none absolute inset-x-0 top-[calc(50%+52px)] px-6 text-center font-serif text-[clamp(1.6rem,2.4vw,2rem)] leading-tight text-ink"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6, letterSpacing: '0.02em', transition: { duration: 1.1, ease: [0.4, 0, 0.2, 1] } }}
              transition={{ duration: 1.1, ease: EASE }}
            >
              It starts with curiosity.
            </motion.p>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {introPlaying && (
            <motion.button
              key="skip"
              type="button"
              onClick={skipIntro}
              className="absolute right-[calc(4vw+0.5rem)] bottom-[28px] px-2 py-2 text-[0.95rem] text-ink/70 transition-colors hover:text-ink focus-visible:text-ink"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { delay: 0.6, duration: 0.6 } }}
              exit={{ opacity: 0, transition: { duration: 0.3 } }}
            >
              <span className="link-underline">Skip intro</span>
            </motion.button>
          )}
        </AnimatePresence>

        {/* Who this is: identity, then a line about me, then the way in, beneath the name the bang just wrote. */}
        <AnimatePresence>
          {hudOn && genesis && nameBox && (
            <motion.div
              key="genesis"
              className="pointer-events-none absolute inset-0"
              exit={{ opacity: 0, y: -24, transition: { duration: 0.5, ease: EASE } }}
            >
              <div className="absolute inset-x-0 flex flex-col items-center px-6 text-center" style={{ top: nameBox.bottom + 36 }}>
                <motion.p
                  className="text-[clamp(1.45rem,2.7vw,2.4rem)] leading-tight tracking-[-0.02em] text-ink"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.9, ease: EASE }}
                >
                  {profile.roles[0]} <span className="text-accent">&</span> {profile.roles[1]}
                </motion.p>
                {home ? (
                  <>
                    <motion.p
                      className="mt-4 max-w-[32rem] text-[clamp(1rem,1.15vw,1.08rem)] leading-relaxed text-ink/75"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.9, delay: longIntro ? 0.3 : 0.12, ease: EASE }}
                    >
                      I build full-stack products and practical ML tools. {profile.year.replace(' ', '-')} B.Tech at {profile.college}, currently
                      exploring {profile.currentlyExploring.toLowerCase().replace('ai', 'AI')}.
                    </motion.p>
                    <motion.div
                      className="pointer-events-auto mt-9 flex flex-wrap items-center justify-center gap-x-8 gap-y-4"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.9, delay: longIntro ? 0.6 : 0.24, ease: EASE }}
                    >
                      <button
                        type="button"
                        onClick={() => jumpTo(CORE_INDEX)}
                        className="group inline-flex items-center gap-3 border border-ink/70 px-6 py-3 text-[1.02rem] tracking-[-0.01em] text-ink transition-colors duration-300 hover:border-ink hover:bg-ink hover:text-paper"
                      >
                        Explore my work
                        <span aria-hidden className="transition-transform duration-300 group-hover:translate-y-0.5">
                          ↓
                        </span>
                      </button>
                      <button type="button" onClick={() => scrollTo('about')} className="py-3 text-[1rem] text-ink/75 transition-colors hover:text-ink">
                        <span className="link-underline">About me</span>
                      </button>
                    </motion.div>
                  </>
                ) : (
                  <motion.p
                    className="mt-5 max-w-[30rem] text-[1rem] leading-relaxed text-ink/80"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.9, delay: 0.15, ease: EASE }}
                  >
                    A short history of curiosity, from the first light to the name. Scroll to travel.
                  </motion.p>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Passages: a line of narration while one scene turns into the next */}
        <AnimatePresence>
          {passage && (
            <motion.p
              key={passage}
              className="pointer-events-none absolute inset-x-0 top-[150px] px-6 text-center text-[clamp(1.2rem,2vw,1.75rem)] leading-tight font-light tracking-[-0.015em] text-ink/85 md:top-[118px]"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.7, ease: EASE }}
              aria-hidden
            >
              {passage}
            </motion.p>
          )}
        </AnimatePresence>

        {/* Origins: which moment of history the particles are in */}
        <AnimatePresence>
          {!home && hudOn && (
            <motion.div
              className="pointer-events-none absolute bottom-[88px] left-[calc(4vw+1.25rem)] max-w-[min(26rem,80vw)]"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: isEra(era) ? 1 : 0, y: 0 }}
              transition={{ duration: 0.8, ease: EASE }}
              aria-live="polite"
            >
              <p className="flex items-center gap-3 text-[0.95rem] text-muted">
                <span className="text-accent tabular-nums">
                  {Math.max(1, era)} of {NAME_INDEX}
                </span>
                <span className="h-px w-8 bg-line" aria-hidden />
                The flow of civilisation
              </p>
              <AnimatePresence mode="wait">
                <motion.div
                  key={era}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.45, ease: EASE }}
                >
                  <p className="mt-4 text-[clamp(1.8rem,3.2vw,2.9rem)] leading-none font-light tracking-[-0.03em] tabular-nums">{current.year}</p>
                  <p className="mt-3 text-[1.05rem] font-medium tracking-[-0.01em]">{current.title}</p>
                  <p className="mt-1 text-[0.95rem] text-muted">{current.caption}</p>
                </motion.div>
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>

        {/* The solar system of the work, and the index it resolves into. */}
        <AnimatePresence>{home && coreOn && <SelectedWork key="index" onOpen={(slug) => scrollTo(`work-${slug}`)} />}</AnimatePresence>

        {/* Origins ends on the name: a way back to the portfolio. */}
        <AnimatePresence>
          {!home && era === NAME_INDEX && (
            <motion.div
              key="origins-end"
              className="absolute inset-x-0 top-[61%] flex flex-wrap justify-center gap-x-9 gap-y-4 px-6"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.8, delay: 0.3, ease: EASE }}
            >
              <Link to="/#work" className="border-b border-accent/70 pb-1.5 text-[1.05rem] text-ink transition-colors hover:text-accent">
                See the work →
              </Link>
              <Link to="/" className="border-b border-line pb-1.5 text-[1.05rem] text-ink/90 transition-colors hover:text-ink">
                Back to the portfolio
              </Link>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  )
}

/**
 * "Selected work": the index the solar system resolves into. Left of the star on wide screens, beneath it on tall
 * ones. Each entry goes straight to that project's showcase further down the page.
 */
function SelectedWork({ onOpen }: { onOpen: (slug: string) => void }) {
  return (
    <motion.div
      className="absolute inset-x-[calc(4vw+0.5rem)] top-[47%] md:top-1/2 md:right-auto md:w-[min(46vw,36rem)] md:-translate-y-1/2"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.3 } }}
      transition={{ duration: 0.5 }}
    >
      <motion.h2
        className="font-serif text-[clamp(2rem,3.6vw,3.2rem)] leading-none tracking-[-0.015em] text-ink"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: EASE }}
      >
        Selected work
      </motion.h2>
      <ol className="mt-6 border-t border-line md:mt-8">
        {worlds.map((w, k) => (
          <motion.li
            key={w.project.slug}
            className="border-b border-line"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.12 + k * 0.06, ease: EASE }}
          >
            <button type="button" onClick={() => onOpen(w.project.slug)} className="group grid w-full grid-cols-[1fr_auto] items-baseline gap-x-6 py-3 text-left md:py-4">
              <span>
                <span className="block text-[clamp(1.1rem,1.5vw,1.35rem)] font-medium tracking-[-0.015em] text-ink transition-colors group-hover:text-accent group-focus-visible:text-accent">
                  {w.project.title.replace(' Simulator', '')}
                </span>
                <span className="mt-0.5 block text-[0.95rem] leading-snug text-ink/70 max-md:hidden">{w.project.kicker}</span>
              </span>
              <span className="text-[0.95rem] text-muted tabular-nums">
                {w.project.period.replace(/^[A-Za-z]+ /, '')}{' '}
                <span aria-hidden className="inline-block transition-transform duration-300 group-hover:translate-x-0.5">
                  →
                </span>
              </span>
            </button>
          </motion.li>
        ))}
      </ol>
    </motion.div>
  )
}
