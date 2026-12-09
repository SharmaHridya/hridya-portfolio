import { AnimatePresence, motion, useMotionValueEvent, useScroll, useTransform } from 'framer-motion'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { heroBoxes } from '../../data/boxes'
import { profile } from '../../data/profile'
import { useScrollTo } from '../../hooks/useScrollTo'
import { scrollToY } from '../../lib/smoothScroll'
import { Cosmos, type NodePoint, type WorldLayout } from './engine'
import { HoldToEnter } from './HoldToEnter'
import {
  CORE_INDEX,
  dominant,
  ERAS,
  FLOW_INDEX,
  GENESIS_INDEX,
  holdProgress,
  isEra,
  isWorld,
  NAME_INDEX,
  timeline,
  WORLD_COUNT,
  WORLD_START,
} from './timeline'
import { WorldHandle, Worldline, WorldPanel } from './WorldPanel'
import { worlds } from './worlds'

const EASE = [0.16, 1, 0.3, 1] as const
const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
/** The sections the final pathways lead to. The work isn't one of them any more: it lives inside the cosmos. */
const SECTIONS = heroBoxes.filter((b) => b.id !== 'projects')
/** Height of the scroll track, in svh. Keep in step with the section's class. */
const TRACK_SVH = 1100

/** Thin blueprint frame with ring markers at the corners, as on liquidglass.onemorethink.dev. */
function Frame() {
  const ring = 'absolute size-[9px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/25 bg-[#06070a]'
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      <div className="absolute inset-y-0 left-[4vw] w-px bg-white/[0.07]" />
      <div className="absolute inset-y-0 right-[4vw] w-px bg-white/[0.07]" />
      <div className="absolute inset-x-0 top-[72px] h-px bg-white/[0.07]" />
      <div className="absolute inset-x-0 bottom-[64px] h-px bg-white/[0.07]" />
      <span className={ring} style={{ left: '4vw', top: 72 }} />
      <span className={ring} style={{ left: '96vw', top: 72 }} />
      <span className={ring} style={{ left: '4vw', top: 'calc(100% - 64px)' }} />
      <span className={ring} style={{ left: '96vw', top: 'calc(100% - 64px)' }} />
    </div>
  )
}

/** Drifting violet and blue nebula behind the canvas. */
function Nebula() {
  const blob = (style: CSSProperties) => <div className="nebula" style={style} />
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {blob({ left: '-18%', top: '-30%', width: '75%', height: '95%', background: 'radial-gradient(closest-side, rgb(124 92 255 / 0.34), transparent)', ['--dur' as string]: '26s', ['--dx' as string]: '6%', ['--dy' as string]: '4%' })}
      {blob({ right: '-22%', top: '5%', width: '70%', height: '90%', background: 'radial-gradient(closest-side, rgb(46 110 255 / 0.26), transparent)', ['--dur' as string]: '31s', ['--dx' as string]: '-5%', ['--dy' as string]: '-4%' })}
      {blob({ left: '20%', bottom: '-45%', width: '65%', height: '80%', background: 'radial-gradient(closest-side, rgb(236 92 210 / 0.16), transparent)', ['--dur' as string]: '22s', ['--dx' as string]: '-4%', ['--dy' as string]: '-6%' })}
      {blob({ left: '35%', top: '25%', width: '32%', height: '38%', background: 'radial-gradient(closest-side, rgb(140 230 255 / 0.1), transparent)', ['--dur' as string]: '18s', ['--dx' as string]: '3%', ['--dy' as string]: '5%' })}
    </div>
  )
}

/** Letters that rise out of a blur one after another. */
function Stagger({ text, className, delay = 0, step = 0.06 }: { text: string; className?: string; delay?: number; step?: number }) {
  return (
    <span className={className} aria-label={text}>
      {[...text].map((ch, i) => (
        <motion.span
          key={i}
          className="inline-block"
          aria-hidden
          initial={{ opacity: 0, y: '0.5em', filter: 'blur(10px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.9, delay: delay + i * step, ease: EASE }}
        >
          {ch === ' ' ? ' ' : ch}
        </motion.span>
      ))}
    </span>
  )
}

/** A Tesseract-style readout in the corner: where in time we are, and what's in flight. */
function Telemetry({ era, particles, visited, hidden }: { era: number; particles: number; visited: number; hidden: boolean }) {
  const [signals, setSignals] = useState(3)
  useEffect(() => {
    const id = window.setInterval(() => setSignals(2 + Math.floor(Math.random() * 6)), 900)
    return () => window.clearInterval(id)
  }, [])
  const chapter = era <= NAME_INDEX ? 'I · history' : era < FLOW_INDEX ? 'II · the work' : 'III · pathways'
  const t = ERAS[era]?.year ?? ''
  const rows: [string, string, boolean][] = [
    ['t', t, true],
    ['chapter', chapter, false],
    ['particles', particles.toLocaleString('en-IN'), false],
    ['signals', `${signals} in flight`, false],
    ['worlds', `${visited} / ${WORLD_COUNT}`, true],
  ]
  return (
    <dl className={`grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 font-hud text-[0.62rem] tracking-[0.12em] uppercase ${hidden ? 'max-md:hidden' : ''}`}>
      <dt className="col-span-2 mb-1 text-white/55">Hridya.sys</dt>
      {rows.map(([k, v, mobile]) => (
        <div key={k} className={`contents ${mobile ? '' : 'max-md:hidden'}`}>
          <dt className="text-white/30">{k}</dt>
          <dd className="text-white/60 tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

/**
 * The cosmos hero, one continuous journey:
 * hold to enter → a big bang that writes the name → the flow of civilisation (galaxy → Earth → Giza → the press →
 * the transistor → neural nets → the name in neurons) → the name collapses into a star with five worlds, one per project,
 * travelled one by one along a worldline → pathways to the rest of the site.
 */
export function CosmosHero() {
  const scrollTo = useScrollTo()
  const [reduced] = useState(prefersReducedMotion)
  const sectionRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engine = useRef<Cosmos | null>(null)
  const [particles] = useState(() => (typeof window !== 'undefined' && window.innerWidth < 768 ? 1100 : 2300))
  const [loaded, setLoaded] = useState(false)
  const [ignited, setIgnited] = useState(reduced)
  const [hudOn, setHudOn] = useState(reduced)
  const [era, setEra] = useState(0)
  const [flowOn, setFlowOn] = useState(false)
  const [coreOn, setCoreOn] = useState(false)
  const [nodes, setNodes] = useState<NodePoint[]>([])
  const [world, setWorld] = useState<WorldLayout | null>(null)
  const [narrow, setNarrow] = useState(false)
  const [nameBox, setNameBox] = useState<{ top: number; bottom: number } | null>(null)
  const [passage, setPassage] = useState<string | null>(null)
  // The genesis title holds only while the name is still; it leaves the moment the first morph begins.
  const [genesis, setGenesis] = useState(true)
  const [visited, setVisited] = useState<Set<number>>(() => new Set())

  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end end'] })
  const cueOpacity = useTransform(scrollYProgress, [0, 0.02], [1, 0])
  const nebulaOpacity = useTransform(scrollYProgress, [0, 0.08, 0.5, 0.9, 1], [1, 0.6, 0.45, 0.6, 0.7])

  const ignite = useCallback(() => {
    engine.current?.ignite()
    setIgnited(true)
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const e = new Cosmos(canvas, { reduced, count: particles, sections: SECTIONS.length })
    e.onLayout = setNodes
    e.onName = setNameBox
    e.onReady = () => setLoaded(true)
    e.onWorld = (w) => {
      setWorld(w)
      setNarrow(canvas.clientWidth / Math.max(1, canvas.clientHeight) <= 1.1)
    }
    e.progress = scrollYProgress.get()
    engine.current = e
    void e.start()
    return () => e.destroy()
  }, [reduced, scrollYProgress, particles])

  // Space is the preloader's hold key, so it must never page-scroll here: a held Space keeps auto-repeating after the
  // preloader closes and would race to the bottom. Typing a space and pressing a focused button still work.
  useEffect(() => {
    const block = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.key !== ' ') return
      const el = e.target instanceof Element ? e.target : null
      if (el?.closest('input, textarea, select, button, a, [contenteditable="true"], [role="button"], [role="dialog"]')) return
      e.preventDefault()
    }
    window.addEventListener('keydown', block)
    return () => window.removeEventListener('keydown', block)
  }, [])

  // The readout appears once the universe has settled.
  useEffect(() => {
    if (!ignited || hudOn) return
    const t = window.setTimeout(() => setHudOn(true), 1900)
    return () => window.clearTimeout(t)
  }, [ignited, hudOn])

  useMotionValueEvent(scrollYProgress, 'change', (p) => {
    if (engine.current) engine.current.progress = p
    if (p > 0.004 && !ignited) ignite()
    const stage = timeline(p)
    const d = dominant(stage)
    setEra(d)
    setFlowOn(stage.a === FLOW_INDEX || (stage.b === FLOW_INDEX && stage.t > 0.65))
    setCoreOn(stage.a === CORE_INDEX && stage.t < 0.08)
    setGenesis(stage.a === GENESIS_INDEX && stage.t < 0.03)
    setPassage(stage.b !== stage.a && stage.t > 0.04 && stage.t < 0.94 ? (ERAS[stage.b]?.passage ?? null) : null)
  })

  const worldIdx = isWorld(era) ? era - WORLD_START : -1
  const inWork = era >= CORE_INDEX && era < FLOW_INDEX

  useEffect(() => {
    if (worldIdx < 0) return
    setVisited((v) => (v.has(worldIdx) ? v : new Set(v).add(worldIdx)))
    // Each new world starts unturned.
    if (engine.current) {
      engine.current.dragYaw = 0
      engine.current.dragPitch = 0
    }
  }, [worldIdx])

  const jumpTo = useCallback((k: number) => {
    const el = sectionRef.current
    if (!el) return
    const top = el.getBoundingClientRect().top + window.scrollY
    scrollToY(top + holdProgress(k) * (el.offsetHeight - window.innerHeight))
  }, [])

  // ← → travel between worlds while you're among them.
  useEffect(() => {
    if (!inWork) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
      if (e.target instanceof Element && e.target.closest('input, textarea, [role="dialog"]')) return
      e.preventDefault()
      const cur = worldIdx < 0 ? -1 : worldIdx
      const next = e.key === 'ArrowRight' ? Math.min(WORLD_COUNT - 1, cur + 1) : Math.max(0, cur - 1)
      jumpTo(WORLD_START + next)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [inWork, worldIdx, jumpTo])

  const current = ERAS[era]
  const activeWorld = worldIdx >= 0 ? worlds[worldIdx] : null

  return (
    <section
      ref={sectionRef}
      id="home"
      aria-labelledby="hero-title"
      data-nav-dark="true"
      className="relative h-[1100svh] bg-paper"
    >
      <h1 id="hero-title" className="sr-only">
        {profile.name}: a mind full of questions, a keyboard full of possibilities.
      </h1>
      {/* Where "Projects" links land: the moment the five worlds appear. */}
      <div
        id="projects"
        aria-hidden
        className="pointer-events-none absolute left-0 h-px w-px"
        style={{ top: `calc(${holdProgress(CORE_INDEX)} * ${TRACK_SVH - 100}svh)` }}
      />

      <div
        className="grain sticky top-0 h-[100svh] overflow-hidden rounded-b-[2.5rem] bg-[#05050c] text-white"
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          engine.current?.setPointer(e.clientX - r.left, e.clientY - r.top)
        }}
        onPointerLeave={() => engine.current?.setPointer(-1e4, -1e4)}
      >
        <motion.div className="absolute inset-0" initial={false} animate={{ opacity: ignited ? 1 : 0.25 }} transition={{ duration: 2.6, ease: 'easeOut' }}>
          <motion.div className="absolute inset-0" style={{ opacity: nebulaOpacity }}>
            <Nebula />
          </motion.div>
        </motion.div>
        <canvas ref={canvasRef} className="absolute inset-0 size-full" aria-hidden />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_45%,transparent_55%,rgb(0_0_0/0.65))]" aria-hidden />
        <Frame />

        {/* 1 · Hold to enter */}
        <AnimatePresence>{!ignited && <HoldToEnter key="enter" loaded={loaded} onEnter={ignite} />}</AnimatePresence>

        {/* 2 · Genesis: the title around the name the bang just wrote */}
        <AnimatePresence>
          {hudOn && genesis && nameBox && (
            <motion.div
              key="genesis"
              className="pointer-events-none absolute inset-0"
              exit={{ opacity: 0, y: -24, filter: 'blur(12px)', transition: { duration: 0.6, ease: EASE } }}
            >
              <motion.p
                className="absolute inset-x-0 text-center font-hud text-[0.66rem] tracking-[0.34em] text-white/50 uppercase"
                style={{ top: nameBox.top - 46 }}
                initial={{ opacity: 0, letterSpacing: '0.9em' }}
                animate={{ opacity: 1, letterSpacing: '0.34em' }}
                transition={{ duration: 1.6, ease: EASE }}
              >
                Genesis · 001 <span className="text-white/25">—</span> t + 10<sup>−36</sup> s
              </motion.p>
              <div className="absolute inset-x-0 flex flex-col items-center px-6 text-center" style={{ top: nameBox.bottom + 14 }}>
                <Stagger
                  text="Sharma"
                  className="chrome-text font-serif text-[clamp(1.7rem,3.4vw,3.2rem)] leading-none font-medium tracking-[0.42em] italic uppercase"
                  delay={0.25}
                  step={0.08}
                />
                <motion.p
                  className="mt-5 font-ui text-[clamp(0.95rem,1.3vw,1.15rem)] font-semibold tracking-tight text-white/80"
                  initial={{ opacity: 0, y: 14, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  transition={{ duration: 1, delay: 0.9, ease: EASE }}
                >
                  {profile.roles[0]} <span className="text-white/35">&</span> {profile.roles[1]}
                </motion.p>
                <motion.div
                  className="mt-3 flex flex-wrap items-center justify-center gap-2 font-hud text-[0.64rem] tracking-[0.18em] text-white/55 uppercase"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 1, delay: 1.1, ease: EASE }}
                >
                  <span className="rounded-full border border-white/12 px-2.5 py-1">{profile.college}</span>
                  <span className="rounded-full border border-white/12 px-2.5 py-1">31.39°N · 75.53°E</span>
                  <span className="flex items-center gap-1.5 rounded-full border border-white/12 px-2.5 py-1">
                    <span className="size-1.5 animate-pulse rounded-full bg-[#7dffbf]" aria-hidden /> Online
                  </span>
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Passages: a line of narration while one scene turns into the next */}
        <AnimatePresence>
          {passage && (
            <motion.p
              key={passage}
              className="pointer-events-none absolute inset-x-0 top-[150px] px-6 text-center font-serif text-[clamp(1.5rem,2.6vw,2.4rem)] leading-tight text-white/90 italic md:top-[104px]"
              initial={{ opacity: 0, y: 12, filter: 'blur(10px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -10, filter: 'blur(8px)' }}
              transition={{ duration: 0.7, ease: EASE }}
              aria-hidden
            >
              {passage}
            </motion.p>
          )}
        </AnimatePresence>

        {/* 3 · Era readout: which moment of history the particles are in */}
        <AnimatePresence>
          {hudOn && (
            <motion.div
              className="pointer-events-none absolute bottom-[88px] left-[calc(4vw+1.25rem)] max-w-[min(26rem,80vw)]"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: isEra(era) ? 1 : 0, y: 0 }}
              transition={{ duration: 0.8, ease: EASE }}
              aria-live="polite"
            >
              <p className="font-hud text-[0.68rem] tracking-[0.22em] text-white/45 uppercase">
                {String(Math.max(1, era)).padStart(2, '0')} / {String(NAME_INDEX).padStart(2, '0')} · The flow of civilisation
              </p>
              <AnimatePresence mode="wait">
                <motion.div
                  key={era}
                  initial={{ opacity: 0, y: 14, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, y: -10, filter: 'blur(6px)' }}
                  transition={{ duration: 0.45, ease: EASE }}
                >
                  <p className="mt-3 font-future text-[clamp(1.7rem,3.4vw,3.1rem)] leading-none font-semibold tracking-[-0.03em]">{current.year}</p>
                  <p className="mt-3 font-ui text-lg font-bold tracking-tight">{current.title}</p>
                  <p className="mt-1 font-ui text-[0.95rem] text-white/55">{current.caption}</p>
                </motion.div>
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Telemetry, top left */}
        {hudOn && (
          <motion.div
            className="pointer-events-none absolute top-[92px] left-[calc(4vw+1.25rem)]"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <Telemetry era={era} particles={particles} visited={visited.size} hidden={flowOn || worldIdx >= 0} />
          </motion.div>
        )}

        {/* 4 · The work: the star and its five worlds */}
        <AnimatePresence>
          {coreOn && (
            <motion.div
              key="core"
              className="pointer-events-none absolute inset-x-0 bottom-[150px] flex flex-col items-center px-6 text-center max-md:bottom-[170px]"
              initial={{ opacity: 0, y: 18, filter: 'blur(10px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -14, filter: 'blur(10px)' }}
              transition={{ duration: 0.8, ease: EASE }}
            >
              <p className="font-hud text-[0.64rem] tracking-[0.3em] text-[#a99bff] uppercase">Chapter II · The work</p>
              <p className="mt-3 font-future text-[clamp(2rem,4.4vw,4rem)] leading-none font-semibold tracking-[-0.04em]">Five worlds,</p>
              <p className="chrome-text mt-1 font-serif text-[clamp(1.6rem,3vw,2.6rem)] italic">built so far.</p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 5–6 · The current world: a handle to turn or enter it, and its panel */}
        {activeWorld && world && !reduced && <WorldHandle key={activeWorld.project.slug} world={activeWorld} layout={world} engine={engine} />}
        <div
          className={
            narrow
              ? 'pointer-events-none absolute inset-x-[calc(4vw+1rem)] bottom-[110px]'
              : 'pointer-events-none absolute top-1/2 right-[calc(4vw+2rem)] left-[54%] -translate-y-1/2'
          }
          style={narrow && world ? { top: world.y + world.r * 1.18 + 12 } : undefined}
        >
          <AnimatePresence mode="wait">
            {activeWorld && <WorldPanel key={activeWorld.project.slug} world={activeWorld} index={worldIdx} total={WORLD_COUNT} narrow={narrow} />}
          </AnimatePresence>
        </div>

        {/* 7 · Worldline mini-map */}
        <AnimatePresence>
          {inWork && (
            <motion.div
              key="worldline"
              className="absolute inset-x-0 bottom-[14px] flex justify-center"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.6, ease: EASE }}
            >
              <Worldline worlds={worlds} current={worldIdx} visited={visited} onJump={(k) => jumpTo(WORLD_START + k)} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* 8 · Section nodes at the end of each pathway */}
        <nav aria-label="Sections" className={flowOn ? '' : 'pointer-events-none'} aria-hidden={!flowOn}>
          {nodes.map((p, k) => {
            const box = SECTIONS[k]
            if (!box) return null
            return (
              <motion.button
                key={box.id}
                type="button"
                tabIndex={flowOn ? 0 : -1}
                onClick={() => scrollTo(box.id)}
                onPointerEnter={() => engine.current && (engine.current.highlight = k)}
                onPointerLeave={() => engine.current && (engine.current.highlight = -1)}
                onFocus={() => engine.current && (engine.current.highlight = k)}
                onBlur={() => engine.current && (engine.current.highlight = -1)}
                className="group absolute flex -translate-x-1/2 flex-col items-center text-center outline-none"
                style={{ left: p.x, top: p.y - 7 }}
                initial={false}
                animate={flowOn ? { opacity: 1, y: 0, filter: 'blur(0px)' } : { opacity: 0, y: 16, filter: 'blur(8px)' }}
                transition={{ duration: 0.7, delay: flowOn ? 0.08 * k : 0, ease: EASE }}
              >
                <span className="relative block size-3.5 rounded-full bg-white shadow-[0_0_18px_6px_rgb(138_230_255/0.55)] transition-transform duration-300 group-hover:scale-150 group-focus-visible:scale-150" aria-hidden />
                <span
                  // A darker fill than plain glass, so the pathways behind a card don't show through its text.
                  style={{ background: 'linear-gradient(135deg, rgb(255 255 255 / 0.1), rgb(255 255 255 / 0.02)), rgb(9 10 14 / 0.84)' }}
                  className="glass mt-3 flex w-[min(11.5rem,40vw)] flex-col items-start rounded-2xl px-3.5 py-2.5 text-left transition-[transform,border-color] duration-300 group-hover:-translate-y-1 group-hover:border-white/30 group-focus-visible:border-white/60"
                >
                  <span className="font-hud text-[0.62rem] tracking-[0.2em] text-[#8ae6ff]">{String(k + 1).padStart(2, '0')}</span>
                  <span className="mt-0.5 font-ui text-[0.95rem] leading-tight font-bold tracking-tight text-white">{box.label.join(' ')}</span>
                  <span className="mt-1 hidden font-ui text-[0.72rem] leading-snug text-white/50 md:block">{box.caption}</span>
                </span>
              </motion.button>
            )
          })}
        </nav>

        {/* Scroll cue, until the first scroll */}
        {hudOn && (
          <motion.p
            className="pointer-events-none absolute inset-x-0 bottom-[22px] text-center font-hud text-[0.64rem] tracking-[0.3em] text-white/45 uppercase"
            style={{ opacity: cueOpacity }}
            aria-hidden
          >
            Scroll · 13.8 billion years, then five worlds
          </motion.p>
        )}
      </div>
    </section>
  )
}
