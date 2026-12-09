import { motion, useTransform, type MotionValue } from 'framer-motion'
import { useId } from 'react'

/** Distance from the end of the cable to the tips of the prongs. */
export const CLAW_REACH = 56

type Props = {
  x: MotionValue<number>
  cable: MotionValue<number>
  /** 0 = prongs open, 1 = closed around a box. */
  grip: MotionValue<number>
  tilt: MotionValue<number>
  swaying: boolean
}

function Prong({ side, grip }: { side: 'left' | 'right'; grip: MotionValue<number> }) {
  const rotate = useTransform(grip, [0, 1], side === 'left' ? [16, -9] : [-16, 9])
  const steel = `claw-steel-${useId().replace(/:/g, '')}`
  return (
    <motion.div
      className="absolute top-[28px] h-[32px] w-[16px]"
      style={{ rotate, originX: 0.5, originY: 0, [side === 'left' ? 'left' : 'right']: 12 }}
    >
      <svg viewBox="0 0 16 32" className="size-full overflow-visible" aria-hidden>
        <defs>
          <linearGradient id={steel} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#8f8e88" />
            <stop offset="0.5" stopColor="#e4e3dd" />
            <stop offset="1" stopColor="#8f8e88" />
          </linearGradient>
        </defs>
        <path
          d={side === 'left' ? 'M8 0 L4 19 Q3 28 12 31' : 'M8 0 L12 19 Q13 28 4 31'}
          fill="none"
          stroke="#202124"
          strokeWidth={6.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={side === 'left' ? 'M8 0 L4 19 Q3 28 12 31' : 'M8 0 L12 19 Q13 28 4 31'}
          fill="none"
          stroke={`url(#${steel})`}
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </motion.div>
  )
}

/** The arcade claw: a striped cable from the top of the hero, a head, and two prongs. Purely decorative. */
export function Claw({ x, cable, grip, tilt, swaying }: Props) {
  return (
    <motion.div className="pointer-events-none absolute top-0 left-0 z-20" style={{ x }} aria-hidden>
      <motion.div className="-translate-x-1/2" style={{ rotate: tilt, originX: 0.5, originY: 0 }}>
        <div className={swaying ? 'claw-sway' : undefined}>
          <motion.div className="relative mx-auto w-[7px]" style={{ height: cable }}>
            <div className="claw-stripes absolute inset-y-0 left-0 w-[4px]" />
            <div className="absolute inset-y-0 right-0 w-[2px] rounded-full bg-cobalt" />
          </motion.div>
          <div className="relative h-[62px] w-[64px]">
            <div className="claw-steel mx-auto h-[6px] w-[18px] rounded-t-[3px] border border-b-0 border-ink" />
            <div className="claw-steel relative mx-auto flex h-[24px] w-[42px] items-center justify-center gap-[5px] rounded-[7px] border-[1.5px] border-ink">
              <span className="size-[6px] rounded-full bg-tangerine ring-1 ring-ink" />
              <span className="h-[3px] w-[14px] rounded-full bg-ink/35" />
            </div>
            <Prong side="left" grip={grip} />
            <Prong side="right" grip={grip} />
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}
