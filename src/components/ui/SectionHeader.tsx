import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { fadeUp, lineReveal, stagger } from '../../animations/variants'
import { cn } from '../../utils/format'

type Props = {
  /** Kept for callers; no longer shown (section numbers were decoration, and the order changes). */
  number?: string
  label: string
  title: ReactNode
  intro?: ReactNode
  className?: string
  id?: string
  align?: 'split' | 'stack'
}

/**
 * Editorial section opener: a hairline, a narrow column with the section label in small mono,
 * and a wide column with a calm heading and an optional muted lede. `stack` puts the label above the heading.
 */
export function SectionHeader({ label, title, intro, className, id, align = 'split' }: Props) {
  const split = align === 'split'
  return (
    <motion.header
      className={cn('mb-14 border-t border-line pt-6 md:mb-20', className)}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true }}
      variants={stagger(0.12)}
    >
      <div className={cn('grid gap-5', split && 'md:grid-cols-12 md:gap-8')}>
        <motion.p className={cn('label flex items-baseline gap-3 pt-1 text-accent', split && 'md:col-span-3')} variants={fadeUp}>
          <span>{label}</span>
        </motion.p>
        <div className={cn(split && 'md:col-span-9')}>
          <h2 id={id} className="max-w-[22ch] text-[clamp(2.1rem,4.8vw,4rem)] leading-[1.04] font-medium tracking-[-0.035em]">
            <span className="block overflow-hidden pb-[0.08em]">
              <motion.span className="block" variants={lineReveal}>
                {title}
              </motion.span>
            </span>
          </h2>
          {intro && (
            <motion.div className="mt-6 max-w-xl text-[1.08rem] leading-relaxed text-ink/80" variants={fadeUp}>
              {intro}
            </motion.div>
          )}
        </div>
      </div>
    </motion.header>
  )
}
