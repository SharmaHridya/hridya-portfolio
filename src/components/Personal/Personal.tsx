import { useState } from 'react'
import { bookPages } from '../../data/books'
import { personalityCards } from '../../data/interests'
import { profile } from '../../data/profile'
import { speaking } from '../../data/speaking'
import { cn } from '../../utils/format'
import { ChessPuzzle } from './ChessPuzzle'

/* Off the clock. Everything here comes from profile, speaking, interests and books data; the only addition is the chess puzzle,
   a famous historical position rather than a claim about anyone's games. */

function Lines() {
  const [i, setI] = useState(0)
  const b = bookPages[i]
  return (
    <div className="grid gap-y-8 md:grid-cols-12 md:gap-x-10">
      <div className="md:col-span-4">
        <p className="font-mono text-[0.78rem] text-accent">reading</p>
        <h3 className="mt-2 text-[clamp(1.8rem,2.6vw,2.4rem)] leading-[1.05] font-medium tracking-[-0.03em]">Lines that stayed</h3>
        <ol className="mt-6 border-t border-line">
          {bookPages.map((p, k) => (
            <li key={p.id}>
              <button
                type="button"
                aria-pressed={k === i}
                onClick={() => setI(k)}
                className={cn(
                  'grid w-full grid-cols-[2rem_1fr] items-baseline border-b border-line py-2.5 text-left transition-colors',
                  k === i ? 'text-ink' : 'text-ink/60 hover:text-ink',
                )}
              >
                <span className={cn('font-mono text-[0.75rem]', k === i ? 'text-accent' : 'text-muted')}>{String(k + 1).padStart(2, '0')}</span>
                <span className="text-[0.98rem]">
                  {p.title}
                  <span className="ml-2 font-mono text-[0.72rem] text-muted">{p.theme.toLowerCase()}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <figure key={b.id} className="md:col-span-8 md:pt-14">
        <blockquote
          className={cn(
            'font-serif text-[clamp(1.6rem,3vw,2.6rem)] leading-[1.2] tracking-[-0.01em] text-ink motion-safe:animate-[fade-in_0.5s_ease]',
            b.smallCaps && 'uppercase tracking-[0.02em]',
          )}
        >
          “{b.text}”
        </blockquote>
        <figcaption className="mt-6 flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t border-line pt-4">
          <span className="text-[1rem]">
            {b.title}, <span className="text-ink/70">{b.author}</span>
            {b.note && <span className="text-muted"> ({b.note})</span>}
          </span>
          {b.context && <span className="font-mono text-[0.75rem] text-muted">{b.context}</span>}
          <a href={b.source.url} target="_blank" rel="noreferrer" className="font-mono text-[0.75rem] text-muted underline decoration-line underline-offset-4 hover:text-ink">
            {b.source.label} ↗
          </a>
        </figcaption>
      </figure>
    </div>
  )
}

export function Personal() {
  const speaker = personalityCards.find((c) => c.title === 'The speaker')
  const debater = personalityCards.find((c) => c.title === 'The debater')
  const mun = speaking.find((s) => s.id === 'mun')
  const dc = speaking.find((s) => s.id === '180dc')
  return (
    <section id="personal" aria-labelledby="personal-title" className="scroll-mt-16 bg-paper">
      <div className="container-x pt-28 md:pt-36">
        <div className="grid items-end gap-6 pb-14 lg:grid-cols-12 lg:gap-x-10">
          <p className="font-mono text-[0.78rem] text-muted lg:col-span-4">[ 04 ] personal</p>
          <div className="lg:col-span-8">
            <h2 id="personal-title" className="text-[clamp(2.8rem,6vw,5.5rem)] leading-[0.9] font-medium tracking-[-0.05em]">
              Off the clock
            </h2>
          </div>
        </div>

        {/* Who, with the portrait. */}
        <div className="grid gap-y-10 border-t border-line py-16 md:grid-cols-12 md:gap-x-10 md:py-24">
          {profile.photo && (
            <figure className="md:col-span-4">
              <img
                src={profile.photo}
                alt={`${profile.name} leaning on a boulder by a mountain river, smiling, in a yellow dress`}
                className="aspect-[4/5] w-full object-cover object-[62%_45%] grayscale-[35%]"
                loading="lazy"
                width={1250}
                height={1666}
              />
              <figcaption className="mt-3 font-mono text-[0.75rem] text-muted">fig. 04a — away from a screen, for once</figcaption>
            </figure>
          )}
          <div className="md:col-span-8 md:pl-6">
            <p className="text-[clamp(1.35rem,2.1vw,1.8rem)] leading-snug tracking-[-0.015em]">
              I’m a second-year Instrumentation &amp; Control Engineering student at NIT Jalandhar. Outside the syllabus I build software,
              speak at debates and Model UN, read, and play chess.
            </p>
            <dl className="mt-12 border-t border-line">
              {[
                { k: 'speaking', v: speaker?.body },
                { k: 'debating', v: debater?.body },
                { k: 'consulting', v: dc?.summary },
              ].map(
                (row) =>
                  row.v && (
                    <div key={row.k} className="grid gap-x-8 gap-y-1 border-b border-line py-5 sm:grid-cols-[8rem_1fr]">
                      <dt className="font-mono text-[0.78rem] text-muted">{row.k}</dt>
                      <dd className="text-[1rem] leading-relaxed text-ink/85">{row.v}</dd>
                    </div>
                  ),
              )}
            </dl>
            {mun?.media?.type === 'image' && (
              <figure className="mt-10 max-w-[30rem]">
                <img src={mun.media.src} alt={mun.media.alt} loading="lazy" className="aspect-[3/2] w-full object-cover" />
                <figcaption className="mt-3 font-mono text-[0.75rem] text-muted">fig. 04b — a delegate’s desk, {mun.when}</figcaption>
              </figure>
            )}
          </div>
        </div>

        <div className="border-t border-line py-16 md:py-24">
          <ChessPuzzle />
        </div>

        <div className="border-t border-line py-16 md:py-24">
          <Lines />
        </div>
      </div>
    </section>
  )
}
