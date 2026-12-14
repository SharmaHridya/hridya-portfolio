import { motion, useScroll, useSpring } from 'framer-motion'
import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { easeOutExpo } from '../../animations/variants'
import { milestones } from '../../data/timeline'
import { isExternal } from '../../utils/format'
import { SectionHeader } from '../ui/SectionHeader'

export function Journey() {
  const list = useRef<HTMLOListElement>(null)
  const { scrollYProgress } = useScroll({ target: list, offset: ['start 70%', 'end 60%'] })
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30 })

  return (
    <section id="journey" aria-labelledby="journey-title" className="py-24 md:py-32">
      <div className="container-x">
        <SectionHeader
          id="journey-title"
          number="05"
          label="Journey"
          title={
            <>
              From C++ fundamentals to distributed{' '}
              <span className="relative inline-block">
                systems.
                <svg viewBox="0 0 200 14" preserveAspectRatio="none" className="absolute -bottom-2 left-0 h-3 w-full overflow-visible" aria-hidden>
                  <motion.path
                    d="M2 9 C 40 4, 80 12, 120 7 S 180 5, 198 8"
                    fill="none"
                    style={{ stroke: 'var(--color-accent)' }}
                    strokeWidth={2}
                    strokeLinecap="round"
                    initial={{ pathLength: 0 }}
                    whileInView={{ pathLength: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 1.6, delay: 0.5, ease: 'easeInOut' }}
                  />
                </svg>
              </span>
            </>
          }
          intro={<p>Months are taken from GitHub history. The list grows as the work does.</p>}
        />

        <ol ref={list} className="relative mx-auto max-w-4xl">
          <span className="absolute top-0 bottom-0 left-[7px] w-px bg-line md:left-1/2" aria-hidden />
          <motion.span className="absolute top-0 bottom-0 left-[7px] w-px origin-top bg-accent/70 md:left-1/2" style={{ scaleY: progress }} aria-hidden />

          {milestones.map((m, i) => {
            const right = i % 2 === 1
            return (
              <motion.li
                key={m.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '0px 0px -15% 0px' }}
                transition={{ duration: 0.8, ease: easeOutExpo }}
                className="relative grid pb-14 pl-10 md:grid-cols-2 md:pl-0"
              >
                <span className="absolute top-[7px] left-[3px] size-[9px] rounded-full border border-accent bg-paper md:left-1/2 md:-translate-x-1/2" aria-hidden />
                <div className={right ? 'md:col-start-2 md:pl-12' : 'md:pr-12 md:text-right'}>
                  <p className="font-mono text-[0.85rem] text-accent">{m.when}</p>
                  <h3 className="mt-2 text-[1.45rem] font-medium">{m.title}</h3>
                  <p className="mt-2 text-ink/80">{m.description}</p>
                  <div className={`mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-2 ${right ? '' : 'md:justify-end'}`}>
                    <span className="font-mono text-[0.8rem] text-muted">{m.tags.join(' · ')}</span>
                    {m.related && <span className="h-3 w-px self-center bg-line" aria-hidden />}
                    {m.related &&
                      (isExternal(m.related.href) ? (
                        <a href={m.related.href} target="_blank" rel="noopener noreferrer" className="link-underline text-[0.95rem] text-ink/85 transition-colors hover:text-cobalt-deep">
                          {m.related.label} ↗
                        </a>
                      ) : (
                        <Link to={m.related.href} className="link-underline text-[0.95rem] text-ink/85 transition-colors hover:text-cobalt-deep">
                          {m.related.label} →
                        </Link>
                      ))}
                  </div>
                </div>
              </motion.li>
            )
          })}

        </ol>
      </div>
    </section>
  )
}
