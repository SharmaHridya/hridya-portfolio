import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { easeOutExpo } from '../../animations/variants'
import { debates } from '../../data/debates'
import { cn } from '../../utils/format'
import { DraftBadge } from '../ui/Tag'
import { SubHeading } from './SubHeading'

export function Debater() {
  const [active, setActive] = useState(0)
  const d = debates[active]

  return (
    <div className="mb-28">
      <SubHeading
        kicker="The debater"
        title={
          <>
            {debates.length} questions, argued <span className="serif-italic">both ways.</span>
          </>
        }
      />

      <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
        <ol className="lg:col-span-5" aria-label="Debate questions">
          {debates.map((q, i) => (
            <li key={q.id} className="border-b border-line first:border-t">
              <button
                onClick={() => setActive(i)}
                aria-pressed={active === i}
                aria-controls="debate-sheet"
                className={cn('group flex w-full items-start gap-5 py-5 text-left transition-colors duration-300', active === i ? 'text-ink' : 'text-ink/60 hover:text-ink/90')}
              >
                <span className="flex-1 font-display text-lg leading-snug font-medium tracking-[-0.015em] md:text-xl">{q.question}</span>
                <span
                  className={cn('mt-3.5 h-px w-5 shrink-0 bg-accent transition-opacity duration-300', active === i ? 'opacity-100' : 'opacity-0')}
                  aria-hidden
                />
              </button>
            </li>
          ))}
        </ol>

        <div className="lg:col-span-7">
          <AnimatePresence mode="wait">
            <motion.article
              id="debate-sheet"
              key={d.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.6, ease: easeOutExpo }}
              className="border-t border-line pt-8 lg:border-t-0 lg:border-l lg:pt-1 lg:pl-12"
              aria-live="polite"
            >
              {d.sample && (
                <p className="mb-5">
                  <DraftBadge>Sample content · awaiting my own take</DraftBadge>
                </p>
              )}
              <h4 className="text-2xl leading-tight font-medium tracking-[-0.025em] md:text-[2rem]">{d.question}</h4>

              <div className="mt-8 border-l border-accent pl-5">
                <p className="label mb-2">{d.sample ? 'A position to argue' : 'My perspective'}</p>
                <p className="serif-italic text-lg leading-relaxed text-ink">{d.position}</p>
              </div>

              <div className="mt-10 grid gap-8 md:grid-cols-2">
                <Column title="For" mark="+" tone="for" items={d.supporting} />
                <Column title="Against" mark="−" tone="against" items={d.counter} />
              </div>

              <div className="mt-10 border-t border-line pt-6">
                <p className="label mb-3">Further questions</p>
                <ul className="divide-y divide-line">
                  {d.further.map((f) => (
                    <li key={f} className="py-2.5 text-[1rem] text-ink/80">
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
            </motion.article>
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}

function Column({ title, mark, tone, items }: { title: string; mark: string; tone: 'for' | 'against'; items: string[] }) {
  return (
    <div>
      <p className="mb-4 flex items-baseline gap-2.5 font-display font-medium">
        <span className={cn('font-mono text-sm', tone === 'for' ? 'text-accent' : 'text-muted')} aria-hidden>
          {mark}
        </span>
        {title}
      </p>
      <ul className="space-y-3 text-[1rem] leading-relaxed text-ink/80">
        {items.map((it) => (
          <li key={it} className={cn('border-l pl-3', tone === 'for' ? 'border-accent/45' : 'border-ink/20')}>
            {it}
          </li>
        ))}
      </ul>
    </div>
  )
}
