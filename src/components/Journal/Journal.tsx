import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { rabbitHoles } from '../../data/interests'
import { labGroups, type LabTopic } from '../../data/lab'
import { milestones } from '../../data/timeline'

gsap.registerPlugin(useGSAP, ScrollTrigger)

/* The journal as a timeline, oldest first: milestones from timeline.ts and dated notes from interests.ts, merged by
   month and grouped by year. Milestones that are portfolio projects are left out here (they live in Selected works).
   Nothing here is new information; the diagrams and annotations explain the ideas the notes already name. */

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/** "Mar – Jun 2026" → the start month; "2025 →" → January of that year. Good enough to order a journal. */
function sortKey(when: string) {
  const year = Number(when.match(/\d{4}/)?.[0] ?? 0)
  const m = MONTHS.indexOf(when.trim().slice(0, 3).toLowerCase())
  return year * 12 + Math.max(0, m)
}

const topicByName = new Map<string, LabTopic>(labGroups.flatMap((g) => g.topics.map((t) => [t.name, t] as const)))

/* Small explanatory figures, one per idea, drawn for the forest panels: ivory lines, mustard marks. */
const ACC = '#ffb619'
const INK = '#f2ebdd'
const MUT = 'rgb(242 235 221 / 0.55)'

function Thermal() {
  const bands = [
    { t: 'surface', c: 0.6 },
    { t: 'TIRS band 10', c: 1 },
    { t: 'brightness temp.', c: 0.8 },
    { t: 'emissivity correction', c: 0.7 },
    { t: 'LST, °C', c: 1 },
  ]
  return (
    <svg viewBox="0 0 300 140" className="h-auto w-full max-w-[22rem]" role="img" aria-label="From thermal band to land-surface temperature">
      {bands.map((b, i) => (
        <g key={b.t}>
          <rect x={8} y={8 + i * 23} width={8} height={14} fill={i === 4 ? ACC : 'none'} stroke={i === 4 ? ACC : MUT} />
          <text x={24} y={19 + i * 23} fill={i === 4 ? ACC : INK} className="font-mono text-[10px]">
            {b.t}
          </text>
          {i < 4 && <line x1={12} y1={22 + i * 23} x2={12} y2={31 + i * 23} stroke={MUT} />}
        </g>
      ))}
    </svg>
  )
}

type Note = { annotation: string; figure: ReactNode; topics: string[] }
const NOTES: Record<string, Note> = {
  'Measuring a city’s temperature from orbit': { annotation: 'thermal infrared → surface temperature', figure: <Thermal />, topics: [] },
}

type Entry =
  | { kind: 'log'; key: number; when: string; title: string; body: string; tags: string[]; related?: { label: string; href: string }; highlight?: boolean }
  | { kind: 'note'; key: number; when: string; title: string; body: string; resource?: { label: string; url: string }; note?: Note }

const entries: Entry[] = [
  ...milestones
    .filter((m) => !m.related?.href.startsWith('/projects/'))
    .map((m) => ({
      kind: 'log' as const,
      key: sortKey(m.when),
      when: m.when,
      title: m.title,
      body: m.description,
      tags: m.tags,
      related: m.related,
      highlight: m.highlight,
    })),
  ...rabbitHoles
    .filter((r) => !r.placeholder)
    .map((r) => ({ kind: 'note' as const, key: sortKey(r.date) + 0.5, when: r.date, title: r.title, body: r.description, resource: r.resource, note: NOTES[r.title] })),
].sort((a, b) => a.key - b.key)

/** Entries by year, in order: the timeline's chapters. `index` runs across years so the sides keep alternating. */
const years = [...new Set(entries.map((e) => Math.floor(e.key / 12)))].map((y) => ({
  year: y,
  items: entries.flatMap((e, index) => (Math.floor(e.key / 12) === y ? [{ e, index }] : [])),
}))

function Related({ href, label, onMustard }: { href: string; label: string; onMustard: boolean }) {
  const cls = `font-mono text-[0.8rem] underline underline-offset-4 transition-colors ${
    onMustard ? 'decoration-soot/40 hover:decoration-ember' : 'decoration-ivory/40 hover:text-ember hover:decoration-ember'
  }`
  return href.startsWith('/') ? (
    <Link to={href} className={cls}>
      {label} →
    </Link>
  ) : (
    <a href={href} target="_blank" rel="noreferrer" className={cls}>
      {label} ↗
    </a>
  )
}

/**
 * One milestone: a marker on the central line, a hairline to its panel, and the panel itself (forest, or mustard
 * for the turning points) holding the date, a Fraunces title and the description. Even rows sit left of the line,
 * odd rows right; on small screens everything sits right of a line at the left edge.
 */
function Row({ e, index }: { e: Entry; index: number }) {
  const side = index % 2 === 0 ? 'left' : 'right'
  const mustard = e.kind === 'log' && !!e.highlight
  return (
    <li data-side={side} className="tl-row relative grid py-(--tl-py) md:grid-cols-2 md:gap-x-(--tl-gap)">
      <span
        aria-hidden
        className="tl-marker absolute top-[calc(var(--tl-py)+var(--tl-pad)+0.6rem-7.5px)] left-[5px] z-10 size-[15px] rounded-full border border-soot bg-marigold md:left-[calc(50%-7.5px)]"
      />
      <span
        aria-hidden
        className={`tl-connector absolute top-[calc(var(--tl-py)+var(--tl-pad)+0.6rem)] hidden h-px w-[calc(var(--tl-gap)/2)] bg-pine/45 md:block ${
          side === 'left' ? 'right-1/2 origin-right' : 'left-1/2 origin-left'
        }`}
      />
      <div className={`tl-cell pl-10 md:pl-0 ${side === 'left' ? 'md:col-start-1' : 'md:col-start-2'}`}>
        <article
          className={`tl-panel border border-soot p-(--tl-pad) shadow-[6px_6px_0_var(--color-soot)] ${
            mustard ? 'bg-marigold text-soot' : 'bg-pine text-ivory'
          }`}
        >
          <p className="tl-date flex items-baseline justify-between gap-4 font-mono text-[0.8rem] leading-[1.2rem] uppercase">
            <span>{e.when}</span>
            <span className="opacity-60">{e.kind}</span>
          </p>
          <h4 className="tl-title mt-4 font-editorial text-[clamp(1.5rem,2.2vw,2.1rem)] leading-[1.08] font-medium tracking-[-0.02em]">
            {e.title}
          </h4>
          <div className="tl-desc">
            <p className="mt-3 max-w-[40rem] text-[1rem] leading-relaxed opacity-85">{e.body}</p>
            {e.kind === 'log' ? (
              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
                <span className="font-mono text-[0.78rem] opacity-70">{e.tags.join(' · ')}</span>
                {e.related && <Related {...e.related} onMustard={mustard} />}
              </div>
            ) : (
              e.note && (
                <details className="group mt-5 border-l border-ivory/25 pl-5 open:border-marigold">
                  <summary className="flex cursor-pointer list-none flex-wrap items-baseline gap-x-4 font-mono text-[0.8rem] text-ivory/65 hover:text-ivory [&::-webkit-details-marker]:hidden">
                    <span className="text-marigold">
                      <span className="group-open:hidden">+ expand</span>
                      <span className="hidden group-open:inline">− collapse</span>
                    </span>
                    <code className="text-ivory">{e.note.annotation}</code>
                  </summary>
                  <div className="mt-5 grid gap-6">
                    {e.note.figure}
                    <div className="space-y-4 text-[0.95rem] leading-relaxed text-ivory/80">
                      {e.note.topics.map((n) => {
                        const t = topicByName.get(n)
                        return (
                          t && (
                            <p key={n}>
                              <span className="font-mono text-[0.78rem] text-ivory/55">{t.name.toLowerCase()} · </span>
                              {t.explanation}
                            </p>
                          )
                        )
                      })}
                      {e.resource && <Related href={e.resource.url} label={e.resource.label} onMustard={false} />}
                    </div>
                  </div>
                </details>
              )
            )}
          </div>
        </article>
      </div>
    </li>
  )
}

/**
 * The sequence. The central line is scrubbed to scroll (its tip sits at 86% of the viewport). Each milestone owns
 * a paused timeline that plays when the line reaches its marker and reverses when you scroll back above it: the
 * panel slides in from outside its own edge of the screen, then the date, title and description settle in turn
 * while the marker and its hairline appear. play()/reverse() pick up from wherever the timeline is, so a change of
 * direction mid-entrance turns it around instead of restarting it. Small screens get the same thing with a short
 * slide; reduced motion gets the finished timeline with nothing moving.
 */
function Timeline() {
  const root = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add(
        {
          desktop: '(min-width: 768px) and (prefers-reduced-motion: no-preference)',
          mobile: '(max-width: 767.98px) and (prefers-reduced-motion: no-preference)',
          reduce: '(prefers-reduced-motion: reduce)',
        },
        (ctx) => {
          const { desktop, reduce } = ctx.conditions as { desktop: boolean; reduce: boolean }
          const fill = root.current!.querySelector('.tl-fill')
          if (reduce) {
            gsap.set(fill, { scaleY: 1 })
            return
          }

          gsap.fromTo(
            fill,
            { scaleY: 0 },
            { scaleY: 1, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top 86%', end: 'bottom 86%', scrub: 0.3 } },
          )

          gsap.utils.toArray<HTMLElement>('.tl-year-label', root.current).forEach((label) => {
            gsap.fromTo(
              label,
              { autoAlpha: 0 },
              { autoAlpha: 1, duration: 0.6, ease: 'power1.out', scrollTrigger: { trigger: label, start: 'top 90%', toggleActions: 'play none none reverse' } },
            )
          })

          gsap.utils.toArray<HTMLElement>('.tl-row', root.current).forEach((row) => {
            const dir = row.dataset.side === 'left' ? -1 : 1
            const cell = row.querySelector<HTMLElement>('.tl-cell')!
            const marker = row.querySelector<HTMLElement>('.tl-marker')!
            // From just past the screen edge on its own side (measured from the cell, which never moves).
            const offscreen = () => {
              const r = cell.getBoundingClientRect()
              return dir < 0 ? -(r.right + 48) : window.innerWidth - r.left + 48
            }

            const tl = gsap.timeline({ paused: true })
            tl.fromTo(
              row.querySelector('.tl-panel'),
              { x: desktop ? offscreen : dir * 40, autoAlpha: 0 },
              { x: 0, autoAlpha: 1, duration: desktop ? 1.05 : 0.7, ease: 'power4.out' },
            )
              .fromTo(
                row.querySelectorAll('.tl-date, .tl-title, .tl-desc'),
                { x: dir * (desktop ? 28 : 14), autoAlpha: 0 },
                { x: 0, autoAlpha: 1, duration: 0.6, ease: 'power3.out', stagger: 0.08 },
                desktop ? 0.42 : 0.25,
              )
              .fromTo(marker, { scale: 0 }, { scale: 1, duration: 0.4, ease: 'power2.out' }, desktop ? 0.55 : 0.3)
              .fromTo(row.querySelector('.tl-connector'), { scaleX: 0 }, { scaleX: 1, duration: 0.45, ease: 'power2.out' }, 0.6)

            const st = ScrollTrigger.create({
              trigger: marker,
              start: 'center 86%',
              end: 'max',
              onEnter: () => tl.play(),
              onLeaveBack: () => tl.reverse(),
              // New viewport width, new distance to the edge: re-measure next time the entrance runs.
              onRefresh: () => tl.invalidate(),
            })
            if (st.progress > 0) tl.progress(1)
          })
        },
      )
    },
    { scope: root },
  )

  return (
    <div
      ref={root}
      className="relative mt-4 [--tl-gap:clamp(3rem,7vw,7rem)] [--tl-pad:1.5rem] [--tl-py:4.5vh] md:[--tl-pad:2.25rem] md:[--tl-py:6vh]"
    >
      {/* The central line: a faint track, and the forest line drawn over it by scroll. */}
      <span aria-hidden className="absolute top-0 bottom-0 left-3 w-px bg-pine/20 md:left-[calc(50%-0.5px)]" />
      <span aria-hidden className="tl-fill absolute top-0 bottom-0 left-3 w-px origin-top bg-pine md:left-[calc(50%-0.5px)]" />
      {years.map(({ year, items }) => (
        <section key={year} aria-labelledby={`tl-${year}`} className="relative">
          <div className="flex pt-[6vh] pb-[2vh] md:justify-center">
            <h3
              id={`tl-${year}`}
              className="tl-year-label relative bg-ivory py-2 font-editorial text-[clamp(2.4rem,5vw,4.5rem)] leading-none font-medium tracking-[-0.03em] tabular-nums md:px-5"
            >
              {year}
            </h3>
          </div>
          <ol aria-label={`${year}, in order`}>
            {items.map(({ e, index }) => (
              <Row key={`${e.kind}-${e.title}`} e={e} index={index} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  )
}

/**
 * The chapter break between Selected Works and the journal: a full-bleed forest page that rises over the last
 * project's trailing space as you scroll, like turning to a new chapter. One scrubbed timeline, tied to the page's
 * rise (its top travelling from the bottom of the viewport to just under the header), plays the chapter's
 * typography in order: the mustard index, JOURNAL's letters sliding up out of a mask, the description, then the
 * mustard rule drawn across. A faint outlined JOURNAL drifts behind. Being scrubbed, it runs backwards as you
 * scroll back up; nothing is pinned, so it adds no scroll. With reduced motion the page is simply there.
 */
function ChapterOpener() {
  const root = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap
          .timeline({
            defaults: { ease: 'none' },
            scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'top 12%', scrub: 0.5 },
          })
          .fromTo('.jr-ghost', { yPercent: 30 }, { yPercent: -4, duration: 1 }, 0)
          .fromTo('.jr-index', { yPercent: 110 }, { yPercent: 0, duration: 0.14, ease: 'power2.out' }, 0.22)
          .fromTo('.jr-letter', { yPercent: 135 }, { yPercent: 0, duration: 0.26, ease: 'power3.out', stagger: 0.045 }, 0.34)
          .fromTo('.jr-desc', { y: 28, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.16, ease: 'power2.out' }, 0.72)
          .fromTo('.jr-rule', { scaleX: 0 }, { scaleX: 1, duration: 0.18, ease: 'power2.inOut' }, 0.82)
      })
    },
    { scope: root },
  )

  return (
    <div ref={root} id="journal-opener" data-tone="pine" className="relative overflow-hidden bg-pine text-ivory">
      {/* Vintage-type ghost: the word again, outlined and oversized, cropped by the page's bottom edge. */}
      <span
        aria-hidden
        className="jr-ghost masthead-display pointer-events-none absolute hidden md:block right-[-0.04em] bottom-[-0.2em] text-[clamp(9rem,36vw,36rem)] whitespace-nowrap text-transparent uppercase select-none [-webkit-text-stroke:1.5px_rgb(242_235_221/0.1)]"
      >
        Journal
      </span>
      <div className="container-x relative pt-[clamp(4.5rem,13vh,8rem)] pb-[clamp(3rem,8vh,5rem)]">
        <p className="overflow-hidden font-mono text-[0.78rem] text-marigold">
          <span className="jr-index block">[ 02 ] research &amp; learning</span>
        </p>
        <h2
          id="journal-title"
          className="masthead-display mt-[clamp(1.25rem,4vh,2.5rem)] text-[clamp(3.6rem,16.5vw,16rem)] whitespace-nowrap text-ivory uppercase"
        >
          <span className="sr-only">Journal</span>
          {/* The mask: padded past the tight line box so nothing of a glyph shows until its letter rises. */}
          <span aria-hidden className="-my-[0.12em] block overflow-hidden py-[0.12em]">
            {'Journal'.split('').map((c, i) => (
              <span key={i} className="jr-letter inline-block">
                {c}
              </span>
            ))}
          </span>
        </h2>
        <div className="mt-[clamp(1.75rem,5vh,3rem)] grid md:grid-cols-12 md:gap-x-10">
          <p className="jr-desc max-w-[34rem] text-[1.1rem] leading-relaxed text-ivory/85 md:col-span-6 md:col-start-7">
            What I’ve been learning, in the order it happened. Logs are what I built or started; notes are ideas I chased down along the way.
          </p>
        </div>
        <span aria-hidden className="jr-rule mt-[clamp(2.5rem,7vh,4.5rem)] block h-px origin-left bg-marigold" />
      </div>
    </div>
  )
}

export function Journal() {
  return (
    // Pulled up over the empty end of Selected Works, so the chapter page arrives right after the last project.
    <section
      id="journal"
      data-tone="ivory"
      aria-labelledby="journal-title"
      className="relative z-10 -mt-[9vh] scroll-mt-16 bg-ivory text-pine [overflow-x:clip] md:-mt-[12vh]"
    >
      <ChapterOpener />
      <div className="container-x pt-[2vh] pb-28 md:pb-40">
        <Timeline />
      </div>
    </section>
  )
}
