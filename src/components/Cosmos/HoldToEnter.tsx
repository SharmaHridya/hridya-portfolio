import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'

const EASE = [0.16, 1, 0.3, 1] as const
const HOLD_SECONDS = 2.2
const RING_R = 92
const RING_C = 2 * Math.PI * RING_R

/** The narration that stacks up while the visitor holds (after Tesseract's "A point, moved, draws a line."). */
const LINES: { at: number; text: string }[] = [
  { at: 0, text: 'Every mind begins as a singularity.' },
  { at: 0.12, text: 'Held, a point begins to turn.' },
  { at: 0.42, text: 'Turning, it gathers everything it will become.' },
  { at: 0.74, text: 'Hold on. It remembers a name.' },
]

/** A gear outline: `teeth` trapezoid teeth around radius r, as an SVG path centred on (0, 0). */
function gearPath(r: number, teeth: number, depth: number) {
  const pts: string[] = []
  const step = (Math.PI * 2) / teeth
  for (let i = 0; i < teeth; i++) {
    const a = i * step
    const corners: [number, number][] = [
      [a, r],
      [a + step * 0.12, r + depth],
      [a + step * 0.42, r + depth],
      [a + step * 0.54, r],
    ]
    for (const [ang, rad] of corners) pts.push(`${(Math.cos(ang) * rad).toFixed(2)},${(Math.sin(ang) * rad).toFixed(2)}`)
  }
  return `M${pts.join('L')}Z`
}

type GearSpec = { x: number; y: number; r: number; teeth: number; dir: 1 | -1 }
const GEARS: GearSpec[] = [
  { x: 0, y: 0, r: 150, teeth: 54, dir: 1 },
  { x: -232, y: -40, r: 70, teeth: 24, dir: -1 },
  { x: 228, y: -52, r: 64, teeth: 22, dir: -1 },
  { x: -170, y: 150, r: 46, teeth: 16, dir: 1 },
  { x: 182, y: 140, r: 52, teeth: 18, dir: 1 },
]

function Gear({ g, angle }: { g: GearSpec; angle: number }) {
  const spokes = g.r > 100 ? 3 : 4
  return (
    <g transform={`translate(${g.x} ${g.y}) rotate(${((angle * 150) / g.r) * g.dir})`}>
      <path d={gearPath(g.r, g.teeth, Math.max(6, g.r * 0.08))} fill="none" stroke="currentColor" strokeWidth="1" />
      <circle r={g.r * 0.78} fill="none" stroke="currentColor" strokeWidth="0.75" />
      <circle r={g.r * 0.16} fill="none" stroke="currentColor" strokeWidth="1" />
      {Array.from({ length: spokes }, (_, i) => {
        const a = (i * Math.PI * 2) / spokes
        return (
          <line
            key={i}
            x1={Math.cos(a) * g.r * 0.16}
            y1={Math.sin(a) * g.r * 0.16}
            x2={Math.cos(a) * g.r * 0.78}
            y2={Math.sin(a) * g.r * 0.78}
            stroke="currentColor"
            strokeWidth="0.75"
          />
        )
      })}
    </g>
  )
}

/**
 * The preloader. Clockwork turns around the singularity while a thin ring tracks real loading
 * (as on Parallel Universe); then press and hold — or hold the space bar — to fill it (as on Tesseract).
 * Let go early and it unwinds.
 */
export function HoldToEnter({ loaded, onEnter }: { loaded: boolean; onEnter: () => void }) {
  const [load, setLoad] = useState(0)
  const [hold, setHold] = useState(0)
  const [angle, setAngle] = useState(0)
  const holding = useRef(false)
  const fired = useRef(false)
  const state = useRef({ load: 0, hold: 0, angle: 0, loaded })
  state.current.loaded = loaded

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const s = state.current
      // Loading eases towards 90% on its own and only completes once the engine is really ready.
      const target = s.loaded ? 1 : 0.9
      s.load += (target - s.load) * Math.min(1, dt * (s.loaded ? 6 : 1.6))
      if (s.loaded && s.load > 0.995) s.load = 1
      const ready = s.load >= 1
      if (ready && holding.current) s.hold = Math.min(1, s.hold + dt / HOLD_SECONDS)
      else s.hold = Math.max(0, s.hold - dt / 0.9)
      s.angle += dt * 7 * (1 + s.hold * s.hold * 14)
      setLoad(s.load)
      setHold(s.hold)
      setAngle(s.angle)
      if (s.hold >= 1 && !fired.current) {
        fired.current = true
        onEnter()
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [onEnter])

  // The space bar (or Enter) works as the hold too.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.key !== 'Enter') return
      if (e.repeat && holding.current) return
      const el = e.target instanceof Element ? e.target : null
      if (el?.closest('input, textarea, [role="dialog"], a, button')) return
      e.preventDefault()
      holding.current = true
    }
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === 'Enter') holding.current = false
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])

  const ready = load >= 1
  const shown = LINES.filter((l) => hold >= l.at)

  return (
    <motion.div
      className="absolute inset-0 touch-none select-none"
      style={{ cursor: ready ? 'pointer' : 'progress' }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.25, filter: 'blur(16px)', transition: { duration: 0.9, ease: EASE } }}
      transition={{ duration: 1.2 }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('button')) return
        holding.current = true
      }}
      onPointerUp={() => (holding.current = false)}
      onPointerCancel={() => (holding.current = false)}
      onPointerLeave={() => (holding.current = false)}
      onContextMenu={(e) => e.preventDefault()}
      data-cursor
    >
      {/* Clockwork, centred on the singularity */}
      <svg
        className="pointer-events-none absolute top-1/2 left-1/2 h-[640px] w-[640px] -translate-x-1/2 -translate-y-1/2 text-[rgb(214_200_255/0.13)] max-md:h-[460px] max-md:w-[460px]"
        viewBox="-320 -320 640 640"
        aria-hidden
      >
        <motion.g
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.6, ease: EASE }}
        >
          {GEARS.map((g, i) => (
            <Gear key={i} g={g} angle={angle} />
          ))}
        </motion.g>
        {/* Loading track and arc, then the hold arc */}
        <circle r={RING_R} fill="none" stroke="rgb(255 255 255 / 0.12)" strokeWidth="1" />
        <circle
          r={RING_R}
          fill="none"
          stroke="rgb(255 255 255 / 0.55)"
          strokeWidth="1"
          strokeDasharray={`${load * RING_C} ${RING_C}`}
          transform="rotate(-90)"
        />
        <circle
          r={RING_R}
          fill="none"
          stroke="#fff"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={`${hold * RING_C} ${RING_C}`}
          transform="rotate(-90)"
          style={{ filter: 'drop-shadow(0 0 6px rgb(190 170 255 / 0.9))' }}
        />
      </svg>

      {/* Text: right of the singularity on wide screens, below it on phones */}
      <div className="pointer-events-none absolute top-1/2 left-[calc(50%+128px)] w-[min(24rem,40vw)] -translate-y-[38%] max-md:top-[calc(50%+150px)] max-md:left-1/2 max-md:w-[86vw] max-md:-translate-x-1/2 max-md:translate-y-0 max-md:text-center">
        <AnimatePresence mode="popLayout">
          {!ready && (
            <motion.p
              key="loading"
              className="font-hud text-[0.7rem] tracking-[0.3em] text-white/50 uppercase tabular-nums"
              exit={{ opacity: 0, y: -6, filter: 'blur(6px)' }}
            >
              Loading {String(Math.round(load * 100)).padStart(3, '0')}%
            </motion.p>
          )}
        </AnimatePresence>
        {ready && (
          <div className="space-y-1.5">
            {shown.map((l, i) => (
              <motion.p
                key={l.text}
                className={`font-ui text-[clamp(1rem,1.45vw,1.3rem)] leading-snug font-medium tracking-tight ${i === shown.length - 1 ? 'text-white' : 'text-white/45'}`}
                initial={{ opacity: 0, y: 10, filter: 'blur(8px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                transition={{ duration: 0.7, ease: EASE }}
              >
                {l.text}
              </motion.p>
            ))}
            <AnimatePresence>
              {hold < 0.04 && (
                <motion.div
                  className="pt-3"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6, filter: 'blur(6px)' }}
                  transition={{ duration: 0.6, ease: EASE }}
                >
                  <p className="shimmer-text font-ui text-[clamp(1.15rem,1.7vw,1.5rem)] font-semibold tracking-tight">Press and hold</p>
                  <p className="mt-2 font-hud text-[0.66rem] tracking-[0.16em] text-white/45 uppercase [@media(hover:none)]:hidden">or hold the space bar</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* .glass sets position: relative, so the placement lives on a wrapper */}
      <div className="absolute inset-x-0 bottom-[22px] flex justify-center">
        <button
          type="button"
          onClick={() => {
            if (fired.current) return
            fired.current = true
            onEnter()
          }}
          className="glass rounded-full px-4 py-1.5 font-hud text-[0.66rem] tracking-[0.18em] text-white/70 uppercase transition-colors hover:text-white"
        >
          Skip intro
        </button>
      </div>
    </motion.div>
  )
}
