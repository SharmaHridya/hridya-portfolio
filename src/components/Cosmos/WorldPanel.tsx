import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUpRight, Globe } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { GitHubIcon } from '../ui/BrandIcons'
import type { Cosmos, WorldLayout } from './engine'
import type { World } from './worlds'

const EASE = [0.16, 1, 0.3, 1] as const
const HOLD_MS = 1100

/**
 * The invisible handle over a world: drag to turn it through its axes, press and hold to warp into the case study.
 * A ring around the world shows the hold.
 */
export function WorldHandle({ world, layout, engine }: { world: World; layout: WorldLayout; engine: React.RefObject<Cosmos | null> }) {
  const navigate = useNavigate()
  const [hold, setHold] = useState(0)
  const drag = useRef<{ x: number; y: number; yaw: number; pitch: number; moved: boolean; start: number } | null>(null)
  const raf = useRef(0)

  useEffect(() => () => {
    cancelAnimationFrame(raf.current)
    if (engine.current) engine.current.worldHold = 0
  }, [engine])

  const stopHold = () => {
    cancelAnimationFrame(raf.current)
    setHold(0)
    if (engine.current) engine.current.worldHold = 0
  }

  const startHold = () => {
    const t0 = performance.now()
    const tick = (now: number) => {
      const h = Math.min(1, (now - t0) / HOLD_MS)
      setHold(h)
      if (engine.current) engine.current.worldHold = h * h
      if (h >= 1) {
        navigate(`/projects/${world.project.slug}`)
        return
      }
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
  }

  const size = layout.r * 2.3
  const C = Math.PI * 2 * 48

  return (
    <div
      className="absolute touch-none rounded-full"
      style={{ left: layout.x - size / 2, top: layout.y - size / 2, width: size, height: size, cursor: drag.current?.moved ? 'grabbing' : 'grab' }}
      data-cursor
      role="presentation"
      onPointerDown={(e) => {
        try {
          e.currentTarget.setPointerCapture(e.pointerId)
        } catch {
          // Capture can fail (e.g. the pointer is already gone); the hold still works without it.
        }
        const en = engine.current
        drag.current = { x: e.clientX, y: e.clientY, yaw: en?.dragYaw ?? 0, pitch: en?.dragPitch ?? 0, moved: false, start: performance.now() }
        startHold()
      }}
      onPointerMove={(e) => {
        const d = drag.current
        const en = engine.current
        if (!d || !en) return
        const dx = e.clientX - d.x, dy = e.clientY - d.y
        if (!d.moved && Math.hypot(dx, dy) > 6) {
          d.moved = true
          stopHold()
        }
        if (d.moved) {
          en.dragYaw = d.yaw + dx * 0.012
          en.dragPitch = Math.max(-0.9, Math.min(0.9, d.pitch + dy * 0.008))
        }
      }}
      onPointerUp={() => {
        drag.current = null
        stopHold()
      }}
      onPointerCancel={() => {
        drag.current = null
        stopHold()
      }}
    >
      <svg className="pointer-events-none absolute inset-0 size-full" viewBox="0 0 100 100" aria-hidden>
        <circle
          cx="50"
          cy="50"
          r="48"
          fill="none"
          stroke="#fff"
          strokeWidth="0.5"
          strokeLinecap="round"
          strokeDasharray={`${hold * C} ${C}`}
          transform="rotate(-90 50 50)"
          style={{ opacity: hold > 0 ? 1 : 0, filter: 'drop-shadow(0 0 3px rgb(190 170 255 / 0.9))' }}
        />
      </svg>
      <p className="pointer-events-none absolute inset-x-0 -bottom-1 text-center font-hud text-[0.6rem] tracking-[0.22em] text-white/40 uppercase">
        {hold > 0 ? 'Keep holding' : 'Drag to turn · hold to enter'}
      </p>
    </div>
  )
}

/** The glass panel for the current world: what it is, what it's made of, and the ways in. */
export function WorldPanel({ world, index, total, narrow }: { world: World; index: number; total: number; narrow: boolean }) {
  const p = world.project
  const live = p.links.find((l) => l.kind === 'live')
  const repo = p.links.find((l) => l.kind === 'github')
  const item = (d: number) => ({
    initial: { opacity: 0, y: 16, filter: 'blur(10px)' },
    animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
    transition: { duration: 0.75, delay: 0.08 + d * 0.07, ease: EASE },
  })

  return (
    <motion.article
      key={p.slug}
      aria-labelledby={`world-${p.slug}`}
      className="pointer-events-auto"
      exit={{ opacity: 0, y: -14, filter: 'blur(10px)', transition: { duration: 0.45, ease: EASE } }}
    >
      <motion.p {...item(0)} className="font-hud text-[0.64rem] tracking-[0.24em] text-[#a99bff] uppercase">
        World {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')} · {p.kicker}
      </motion.p>
      <motion.h2
        {...item(1)}
        id={`world-${p.slug}`}
        className={`font-future leading-[0.95] font-semibold tracking-[-0.035em] text-white ${narrow ? 'mt-2 text-[1.7rem]' : 'mt-3 text-[clamp(1.9rem,3.8vw,3.6rem)]'}`}
      >
        {p.title}
      </motion.h2>
      {p.subtitle && !narrow && (
        <motion.p {...item(2)} className="mt-2 font-hud text-[0.7rem] tracking-[0.14em] text-white/50 uppercase">
          {p.subtitle}
        </motion.p>
      )}
      <motion.p {...item(3)} className={`max-w-[30rem] font-ui leading-relaxed text-white/75 ${narrow ? 'mt-2.5 text-[0.88rem]' : 'mt-4 text-[clamp(0.95rem,1.15vw,1.08rem)]'}`}>
        {world.line}
      </motion.p>
      {!narrow && (
        <motion.p {...item(4)} className="mt-3 font-serif text-[1.05rem] text-white/50 italic">
          {world.sigil.toLowerCase()}, an echo of {world.echo}.
        </motion.p>
      )}
      <motion.ul {...item(5)} className={`flex max-w-[32rem] flex-wrap gap-1.5 ${narrow ? 'mt-3' : 'mt-4'}`} aria-label="Built with">
        {p.stack.slice(0, narrow ? 3 : 7).map((s) => (
          <li key={s} className="rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-1 font-hud text-[0.62rem] tracking-[0.06em] text-white/70">
            {s}
          </li>
        ))}
      </motion.ul>
      <motion.div {...item(6)} className={`flex flex-wrap items-center gap-2 ${narrow ? 'mt-3.5 [&>a]:text-[0.78rem]' : 'mt-5'}`}>
        <Link
          to={`/projects/${p.slug}`}
          className="group flex items-center gap-2.5 rounded-full bg-white py-1.5 pr-1.5 pl-4 font-ui text-[0.86rem] font-bold text-[#0a0a0a] transition-transform hover:scale-[1.03]"
        >
          {narrow ? 'Case study' : 'Open case study'}
          <span className="grid size-7 place-items-center rounded-full bg-[#0a0a0a] text-white transition-transform duration-300 group-hover:rotate-45">
            <ArrowUpRight className="size-3.5" aria-hidden />
          </span>
        </Link>
        {live && (
          <a
            href={live.url}
            target="_blank"
            rel="noreferrer"
            className="glass flex items-center gap-1.5 rounded-full px-3.5 py-2 font-ui text-[0.82rem] font-semibold text-white/90 transition-transform hover:scale-[1.03]"
          >
            <Globe className="size-3.5" aria-hidden /> Live demo
          </a>
        )}
        {repo && (
          <a
            href={repo.url}
            target="_blank"
            rel="noreferrer"
            className="glass flex items-center gap-1.5 rounded-full px-3.5 py-2 font-ui text-[0.82rem] font-semibold text-white/90 transition-transform hover:scale-[1.03]"
          >
            <GitHubIcon className="size-3.5" /> {repo.label === 'Team repo' ? 'Team repo' : 'Code'}
          </a>
        )}
      </motion.div>
    </motion.article>
  )
}

/** The worldline: five worlds on one curve. The current one glows; visited ones stay lit; any of them can be visited. */
export function Worldline({
  worlds,
  current,
  visited,
  onJump,
}: {
  worlds: World[]
  current: number
  visited: Set<number>
  onJump: (k: number) => void
}) {
  const W = 300
  const pts = worlds.map((_, k) => {
    const u = k / (worlds.length - 1)
    return { x: 14 + u * (W - 28), y: 26 - Math.sin(u * Math.PI) * 14 }
  })
  return (
    <nav aria-label="Worlds" className="flex flex-col items-center">
      <svg width={W} height={40} viewBox={`0 0 ${W} 40`} className="overflow-visible">
        <path
          d={`M${pts[0].x} ${pts[0].y} Q${W / 2} ${-2} ${pts[pts.length - 1].x} ${pts[pts.length - 1].y}`}
          fill="none"
          stroke="rgb(255 255 255 / 0.18)"
          strokeWidth="1"
          strokeDasharray="2 4"
        />
        {pts.map((p, k) => (
          <g key={k} transform={`translate(${p.x} ${p.y})`}>
            {k === current && <circle r="9" fill="none" stroke="rgb(190 170 255 / 0.7)" strokeWidth="1" />}
            <circle r={k === current ? 4.5 : 3} fill={k === current ? '#fff' : visited.has(k) ? 'rgb(255 255 255 / 0.7)' : 'rgb(255 255 255 / 0.22)'} />
          </g>
        ))}
      </svg>
      <div className="-mt-10 flex" style={{ width: W, height: 40 }}>
        {worlds.map((w, k) => (
          <button
            key={w.project.slug}
            type="button"
            onClick={() => onJump(k)}
            aria-label={`World ${k + 1}: ${w.project.title}`}
            aria-current={k === current ? 'step' : undefined}
            className="h-full flex-1 rounded-full outline-none focus-visible:bg-white/10"
            data-cursor
          />
        ))}
      </div>
      <AnimatePresence mode="wait">
        <motion.p
          key={current}
          className="mt-1 font-hud text-[0.62rem] tracking-[0.22em] text-white/55 uppercase"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.3 }}
        >
          {current >= 0 ? `${String(current + 1).padStart(2, '0')} · ${worlds[current].project.title}` : 'Pick a world'} <span className="text-white/30">· ← →</span>
        </motion.p>
      </AnimatePresence>
    </nav>
  )
}
