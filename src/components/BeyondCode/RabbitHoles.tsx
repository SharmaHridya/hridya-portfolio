import { motion } from 'framer-motion'
import { useState } from 'react'
import { rabbitHoles } from '../../data/interests'
import { cn } from '../../utils/format'
import { DraftBadge } from '../ui/Tag'
import { SubHeading } from './SubHeading'
import { WordsThatStayed } from './WordsThatStayed'

export function RabbitHoles() {
  // "Beyond engineering" is the book of quotations below, not a scrapbook entry.
  const categories = ['All', ...new Set(rabbitHoles.map((r) => r.category)), 'Beyond engineering']
  const [cat, setCat] = useState('All')
  const list = cat === 'All' ? rabbitHoles : rabbitHoles.filter((r) => r.category === cat)

  return (
    <div>
      <SubHeading
        kicker="Reading & rabbit holes"
        title={
          <>
            Things that send me down <span className="serif-italic">rabbit holes.</span>
          </>
        }
      />

      <div className="mb-10 flex flex-wrap items-center gap-x-5 gap-y-2" role="group" aria-label="Filter entries by category">
        {categories.map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            aria-pressed={cat === c}
            className={cn(
              'py-1 text-[0.95rem] underline-offset-[6px] transition-colors duration-300',
              cat === c ? 'text-ink underline decoration-accent' : 'text-muted hover:text-ink',
            )}
          >
            {c}
          </button>
        ))}
      </div>

      {(cat === 'All' || cat === 'Beyond engineering') && <WordsThatStayed />}

      <ul className="columns-1 gap-x-10 sm:columns-2 lg:columns-3">
        {list.map((r) => (
          <motion.li
            key={r.title}
            layout
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            className={cn('mb-10 break-inside-avoid border-t pt-5', r.placeholder ? 'border-dashed border-ink/25' : 'border-line')}
          >
            <div className="flex items-baseline justify-between gap-3 font-mono text-[0.8rem]">
              <span className="text-accent">{r.category}</span>
              <span className="text-muted">{r.date}</span>
            </div>
            <h4 className="mt-3 text-xl leading-snug font-medium tracking-[-0.02em]">{r.title}</h4>
            <p className="mt-2 text-[1rem] leading-relaxed text-ink/80">{r.description}</p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {r.resource && (
                <a href={r.resource.url} target="_blank" rel="noopener noreferrer" className="link-underline text-[0.95rem] text-ink/85 hover:text-accent">
                  {r.resource.label} ↗<span className="sr-only"> (opens in a new tab)</span>
                </a>
              )}
              {r.placeholder && <DraftBadge>Add an entry</DraftBadge>}
            </div>
          </motion.li>
        ))}
      </ul>
    </div>
  )
}
