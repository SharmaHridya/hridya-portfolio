import { motion } from 'framer-motion'
import { easeOutExpo } from '../../animations/variants'
import type { ArchitectureLane } from '../../data/projects'
import { cn } from '../../utils/format'

/**
 * Left-to-right flow of layers (stacked top-to-bottom on small screens), drawn from data as a quiet
 * line plate: hairline lanes, plain-text nodes, and the accent kept for the one highlighted layer.
 */
export function ArchitectureDiagram({ caption, lanes, highlight, figure }: { caption: string; lanes: ArchitectureLane[]; highlight?: number; figure?: number }) {
  return (
    <figure>
      <div className="grid-paper overflow-hidden rounded-sm border border-line p-5 md:p-8">
        <ol className="flex flex-col gap-3 md:flex-row md:items-stretch md:gap-0">
          {lanes.map((lane, i) => (
            <li key={lane.label} className="flex flex-col md:flex-1 md:flex-row md:items-center">
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1, duration: 0.7, ease: easeOutExpo }}
                className={cn('flex-1 self-stretch rounded-sm border bg-paper p-4', i === highlight ? 'border-accent' : 'border-line')}
              >
                <p className={cn('font-mono text-[0.68rem] tracking-[0.06em] uppercase', i === highlight ? 'text-accent' : 'text-muted')}>{lane.label}</p>
                <ul className="mt-3 divide-y divide-line border-t border-line">
                  {lane.nodes.map((n) => (
                    <li key={n} className="py-2 text-sm text-ink/85">
                      {n}
                    </li>
                  ))}
                </ul>
              </motion.div>
              {i < lanes.length - 1 && (
                <svg className="mx-auto my-1 h-6 w-6 shrink-0 rotate-90 text-muted/70 md:mx-1 md:my-0 md:rotate-0" viewBox="0 0 24 24" aria-hidden>
                  <path d="M3 12h16m-4-4 4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1" />
                </svg>
              )}
            </li>
          ))}
        </ol>
      </div>
      <figcaption className="mt-4 font-mono text-xs text-muted">
        Fig.{figure !== undefined ? ` ${figure}` : ''} — {caption}
      </figcaption>
    </figure>
  )
}
