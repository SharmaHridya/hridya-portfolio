import { animate, AnimatePresence, motion, useMotionValue, useMotionValueEvent, useTransform } from 'framer-motion'
import { useEffect, useState } from 'react'
import { easeOutExpo } from '../../animations/variants'
import { toRoman } from '../../utils/roman'
import { StoneWall } from './StoneWall'

const HOURS = ['VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'I', 'II', 'III', 'IV', 'V', 'VI']
const C = 160 // centre of the 320×200 dial
const CY = 170
const R = 128

const polar = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180
  return { x: C + r * Math.cos(a), y: CY + r * Math.sin(a) }
}

/**
 * Full-screen loader: a sundial whose shadow sweeps from dawn to dusk while the page loads,
 * then the overlay splits into two stone doors that slide apart. Calls onOpen as the doors start to move.
 */
export function SundialLoader({ onOpen }: { onOpen: () => void }) {
  const progress = useMotionValue(0)
  const [pct, setPct] = useState(0)
  const [phase, setPhase] = useState<'dial' | 'doors' | 'gone'>('dial')
  useMotionValueEvent(progress, 'change', (v) => setPct(Math.round(v * 100)))

  // The shadow points away from the sun: it swings across the upper half of the dial, 180° → 360°.
  const shadowAngle = useTransform(progress, [0, 1], [182, 358])
  const shadow = useTransform(shadowAngle, (deg) => {
    const tip = polar(deg, R - 8)
    const l = polar(deg - 4, 18)
    const r = polar(deg + 4, 18)
    return `M ${l.x} ${l.y} L ${tip.x} ${tip.y} L ${r.x} ${r.y} Z`
  })

  useEffect(() => {
    document.documentElement.style.overflow = 'hidden'
    let cancelled = false
    const run = animate(progress, 0.85, { duration: 1.6, ease: [0.33, 0, 0.2, 1] })
    // Hold just short of dusk until the fonts are in, so the carved name never flashes in a fallback face.
    Promise.all([run.then(() => undefined), document.fonts?.ready ?? Promise.resolve()]).then(() => {
      if (cancelled) return
      animate(progress, 1, { duration: 0.45, ease: 'easeOut' }).then(() => {
        if (cancelled) return
        setPhase('doors')
        onOpen()
      })
    })
    return () => {
      cancelled = true
      run.stop()
      document.documentElement.style.overflow = ''
    }
  }, [progress, onOpen])

  const skip = () => {
    progress.stop()
    progress.set(1)
    setPhase('doors')
    onOpen()
  }

  if (phase === 'gone') return null

  return (
    <div className="fixed inset-0 z-[100]" role="status" aria-live="polite" aria-label={`Opening the archive, ${pct} percent`}>
      {/* The two doors */}
      {(['left', 'right'] as const).map((side) => (
        <motion.div
          key={side}
          className={`absolute inset-y-0 w-1/2 overflow-hidden bg-[#1b1712] ${side === 'left' ? 'left-0' : 'right-0'}`}
          initial={{ x: 0 }}
          animate={phase === 'doors' ? { x: side === 'left' ? '-101%' : '101%' } : { x: 0 }}
          transition={{ duration: 1.25, ease: [0.7, 0, 0.2, 1], delay: 0.35 }}
          onAnimationComplete={() => {
            if (phase === 'doors' && side === 'right') {
              document.documentElement.style.overflow = ''
              setPhase('gone')
            }
          }}
        >
          <StoneWall className="absolute inset-0 size-full opacity-90" />
          {/* Heavy shading towards the seam, and a bronze edge on each leaf */}
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(${side === 'left' ? '90deg' : '270deg'}, rgb(8 6 4 / 0.2), rgb(8 6 4 / 0.75))`,
            }}
          />
          <div className={`absolute inset-y-0 w-[6px] ${side === 'left' ? 'right-0' : 'left-0'}`} style={{ background: 'linear-gradient(180deg,#6d5634,#c9a24a 50%,#6d5634)' }} />
        </motion.div>
      ))}

      {/* The dial */}
      <AnimatePresence>
        {phase === 'dial' && (
          <motion.div
            className="absolute inset-0 flex flex-col items-center justify-center gap-6 px-6"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.04, filter: 'blur(6px)' }}
            transition={{ duration: 0.5, ease: easeOutExpo }}
          >
            <svg viewBox="0 0 320 200" className="w-[min(78vw,420px)] overflow-visible" aria-hidden>
              <defs>
                <radialGradient id="dial-bronze" cx="50%" cy="85%" r="75%">
                  <stop offset="0" stopColor="#e9d3a0" />
                  <stop offset="0.6" stopColor="#b89056" />
                  <stop offset="1" stopColor="#6b5030" />
                </radialGradient>
              </defs>
              <path d={`M ${C - R - 14} ${CY} A ${R + 14} ${R + 14} 0 0 1 ${C + R + 14} ${CY} Z`} fill="url(#dial-bronze)" />
              <path d={`M ${C - R - 14} ${CY} A ${R + 14} ${R + 14} 0 0 1 ${C + R + 14} ${CY}`} fill="none" stroke="#3b2c1a" strokeWidth="2" />
              <path d={`M ${C - R + 22} ${CY} A ${R - 22} ${R - 22} 0 0 1 ${C + R - 22} ${CY}`} fill="none" stroke="#3b2c1a" strokeWidth="0.8" opacity="0.6" />
              {HOURS.map((h, i) => {
                const deg = 180 + (i * 180) / (HOURS.length - 1)
                const tick = [polar(deg, R + 6), polar(deg, R - 2)]
                const label = polar(deg, R - 13)
                return (
                  <g key={i}>
                    <line x1={tick[0].x} y1={tick[0].y} x2={tick[1].x} y2={tick[1].y} stroke="#3b2c1a" strokeWidth="1.4" />
                    <text
                      x={label.x}
                      y={label.y}
                      fontFamily="Cinzel Variable, serif"
                      fontSize="9"
                      fontWeight="700"
                      fill="#3b2c1a"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${deg + 90} ${label.x} ${label.y})`}
                    >
                      {h}
                    </text>
                  </g>
                )
              })}
              <motion.path d={shadow} fill="#1b130b" opacity="0.55" />
              {/* Gnomon */}
              <path d={`M ${C - 5} ${CY} L ${C} ${CY - 46} L ${C + 5} ${CY} Z`} fill="#3b2c1a" />
              <circle cx={C} cy={CY} r="5" fill="#2a1f13" />
            </svg>

            <div className="text-center">
              <p className="font-carved text-[0.8rem] tracking-[0.45em] text-[#c9a24a] uppercase">Unsealing the archive</p>
              <p className="mt-3 font-carved text-2xl font-semibold tracking-[0.2em] text-[#efe3c8] tabular-nums">
                {toRoman(pct)}
                <span className="text-[#efe3c8]/40"> / C</span>
              </p>
            </div>

            <button
              onClick={skip}
              className="absolute right-6 bottom-6 font-carved text-[0.7rem] tracking-[0.3em] text-[#efe3c8]/55 uppercase transition-colors hover:text-[#e2bd62]"
            >
              Enter now →
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
