import { motion, useReducedMotion } from 'framer-motion'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { projects, type Project } from '../../data/projects'
import { workNotes } from '../../data/workNotes'
import { cn } from '../../utils/format'

/**
 * Selected work as numbered editorial entries. Each one has a sticky masthead (number, title, facts, links) beside
 * the material: real screenshots, charts and diagrams, then the notes: problem, contribution, decisions,
 * challenges and results.
 */

const M = '/media/projects'
const EASE = [0.2, 0.8, 0.2, 1] as const

/** A real image that wipes in from the top the first time it scrolls into view. */
function Plate({
  src,
  alt,
  width,
  height,
  caption,
  mount = 'frame',
  className,
  note,
}: {
  src: string
  alt: string
  width: number
  height: number
  caption?: ReactNode
  mount?: 'frame' | 'paper'
  className?: string
  note?: string
}) {
  const reduce = useReducedMotion()
  return (
    <figure className={className}>
      <motion.div
        className={mount === 'paper' ? 'bg-[#ecebe5] p-3 md:p-4' : 'border border-line bg-paper-deep'}
        initial={reduce ? false : { clipPath: 'inset(0 0 100% 0)' }}
        whileInView={{ clipPath: 'inset(0 0 0% 0)' }}
        viewport={{ once: true, margin: '0px 0px -10% 0px' }}
        transition={{ duration: 1.1, ease: EASE }}
      >
        <img src={src} alt={alt} width={width} height={height} loading="lazy" decoding="async" className="block h-auto w-full" />
      </motion.div>
      {(caption || note) && (
        <figcaption className="mt-2.5 flex gap-3 text-[0.95rem] leading-snug text-muted">
          {note && <span className="shrink-0 font-mono text-[0.78rem] leading-[1.6] text-accent">{note}</span>}
          <span>{caption}</span>
        </figcaption>
      )}
    </figure>
  )
}

/** A left-to-right flow of labelled stages, drawn with hairlines. Used for architecture and pipelines. */
function Flow({ lanes, caption, note }: { lanes: { label: string; nodes: string[] }[]; caption?: string; note?: string }) {
  return (
    <figure>
      <div className="grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
        {lanes.map((lane, k) => (
          <div key={lane.label} className="relative bg-paper p-5">
            <p className="font-mono text-[0.78rem] text-accent">
              {String(k + 1).padStart(2, '0')} · {lane.label}
            </p>
            <ul className="mt-4 space-y-2">
              {lane.nodes.map((n) => (
                <li key={n} className="border-l border-ink/30 pl-3 text-[0.98rem] leading-snug text-ink/90">
                  {n}
                </li>
              ))}
            </ul>
            {k < lanes.length - 1 && (
              <span aria-hidden className="absolute top-5 -right-[0.6rem] z-10 hidden bg-paper px-0.5 font-mono text-[0.9rem] text-muted lg:block">
                →
              </span>
            )}
          </div>
        ))}
      </div>
      {(caption || note) && (
        <figcaption className="mt-2.5 flex gap-3 text-[0.95rem] leading-snug text-muted">
          {note && <span className="shrink-0 font-mono text-[0.78rem] leading-[1.6] text-accent">{note}</span>}
          <span>{caption}</span>
        </figcaption>
      )}
    </figure>
  )
}

/** Temperatures at the five monitored hotspots, read from the team's "Urban heat by location" chart. */
const HOTSPOTS = [
  { name: 'Palam', t: 38 },
  { name: 'Najafgarh', t: 41 },
  { name: 'Okhla', t: 43 },
  { name: 'Badarpur', t: 44 },
  { name: 'Bawana', t: 46 },
]

/** A dot plot of the hotspots on one labelled temperature axis (36–48°C). */
function HeatScale() {
  const pos = (t: number) => ((t - 36) / 12) * 100
  return (
    <figure>
      <div className="relative hidden h-44 border border-line px-8 md:block" role="img" aria-label={HOTSPOTS.map((h) => `${h.name} ${h.t}°C`).join(', ')}>
        <div className="absolute inset-x-8 top-1/2 h-px bg-ink/40" />
        {[36, 40, 44, 48].map((t) => (
          <span key={t} className="absolute top-[calc(50%+10px)] -translate-x-1/2 font-mono text-[0.78rem] text-muted" style={{ left: `calc(2rem + (100% - 4rem) * ${pos(t) / 100})` }}>
            {t}°C
          </span>
        ))}
        {HOTSPOTS.map((h, k) => {
          const above = k % 2 === 1
          return (
            <span key={h.name} className="absolute top-1/2" style={{ left: `calc(2rem + (100% - 4rem) * ${pos(h.t) / 100})` }}>
              <span className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent" />
              <span className={cn('absolute -translate-x-1/2 text-center whitespace-nowrap', above ? 'bottom-4' : 'top-8')}>
                <span className="block text-[1.6rem] leading-none font-medium tracking-[-0.03em] tabular-nums">{h.t}°</span>
                <span className="block font-mono text-[0.78rem] text-muted">{h.name}</span>
              </span>
            </span>
          )
        })}
      </div>
      <ol className="border-t border-line md:hidden">
        {[...HOTSPOTS].reverse().map((h) => (
          <li key={h.name} className="flex items-baseline justify-between border-b border-line py-2.5">
            <span>{h.name}</span>
            <span className="text-[1.3rem] font-medium tabular-nums">{h.t}°C</span>
          </li>
        ))}
      </ol>
      <figcaption className="mt-2.5 flex gap-3 text-[0.95rem] leading-snug text-muted">
        <span className="shrink-0 font-mono text-[0.78rem] leading-[1.6] text-accent">fig. 3a</span>
        <span>Temperature at the five monitored hotspots in Delhi NCR, from the team’s analysis, on one scale.</span>
      </figcaption>
    </figure>
  )
}

/** The material for each entry: what you look at before you read. */
function Visuals({ p }: { p: Project }) {
  switch (p.slug) {
    case 'cartverse':
      return (
        <div className="grid gap-y-8 md:grid-cols-12">
          <Plate
            className="md:col-span-10"
            src={`${M}/cartverse/storefront.webp`}
            alt="CartVerse storefront landing page: the words Crate Verse in yellow with 3D products floating around them"
            width={1800}
            height={1125}
            note="fig. 1a"
            caption="The live storefront’s landing page, with its interactive 3D scene."
          />
          <Plate
            className="md:col-span-7 md:col-start-6 md:-mt-[14%]"
            src={`${M}/cartverse/catalog.webp`}
            alt="CartVerse catalogue: category filters above product cards with SKU, price, stock count and an Add to cart button"
            width={1800}
            height={1125}
            note="fig. 1b"
            caption="Catalogue with category filters, prices and live stock per product."
          />
        </div>
      )
    case 'inkwell':
      return (
        <Flow
          lanes={p.caseStudy.architecture.lanes}
          note="fig. 2"
          caption="How Inkwell is put together: components talk to small service wrappers rather than to the Appwrite SDK directly. (The live deployment is currently offline, so there’s no screenshot here.)"
        />
      )
    case 'urban-heat-simulator':
      return (
        <div className="space-y-10">
          <HeatScale />
          <div className="grid gap-8 sm:grid-cols-3">
            <Plate
              src={`${M}/urban-heat/temperature-by-location.webp`}
              alt="Bar chart, Urban Heat by Location: Najafgarh 41°C, Bawana 46°C, Okhla 43°C, Palam 38°C, Badarpur 44°C"
              width={1600}
              height={1346}
              mount="paper"
              note="fig. 3b"
              caption="Urban heat by location."
            />
            <Plate
              src={`${M}/urban-heat/ndvi-vs-temperature.webp`}
              alt="Scatter plot, NDVI vs Temperature: Palam 0.02 and 38°C, Bawana 0.06 and 46°C, Najafgarh 0.10 and 41°C, Badarpur 0.34 and 44°C, Okhla 0.37 and 43°C"
              width={1600}
              height={1245}
              mount="paper"
              note="fig. 3c"
              caption="Vegetation against temperature: not a straight line."
            />
            <Plate
              src={`${M}/urban-heat/anthropogenic-heat-2010-2050.webp`}
              alt="Bar chart, Anthropogenic Heat Increase 2010 to 2050: about 3,200 rising to just over 5,000"
              width={1400}
              height={1047}
              mount="paper"
              note="fig. 3d"
              caption="Anthropogenic heat index, 2010 and 2050."
            />
          </div>
        </div>
      )
    case 'hsn-matcher':
      return (
        <div className="space-y-10">
          <div className="grid gap-8 md:grid-cols-12">
            <Plate
              className="md:col-span-6"
              src={`${M}/hsn-matcher/landing.webp`}
              alt="HSN Matcher landing page explaining that it finds HSN and SAC codes from a plain-English product description"
              width={1800}
              height={1125}
              note="fig. 4a"
              caption="Describe the product the way you would say it."
            />
            <Plate
              className="md:col-span-6 md:mt-16"
              src={`${M}/hsn-matcher/workspace.webp`}
              alt="HSN Matcher classification workspace with “stainless steel kitchen sink” typed into the description field"
              width={1800}
              height={975}
              note="fig. 4b"
              caption="The workspace, with a description ready to classify."
            />
          </div>
          <Flow lanes={p.caseStudy.architecture.lanes} note="fig. 4c" caption={p.caseStudy.architecture.caption} />
        </div>
      )
    case 'p2p-cloud-storage':
      return (
        <div className="space-y-10">
          {p.demo && (
            <figure>
              <video className="block aspect-video w-full border border-line bg-black" controls preload="none" playsInline poster={p.demo.poster}>
                <source src={p.demo.src} type="video/mp4" />
              </video>
              <figcaption className="mt-2.5 flex gap-3 text-[0.95rem] text-muted">
                <span className="shrink-0 font-mono text-[0.78rem] leading-[1.6] text-accent">fig. 5a</span>
                <span>{p.demo.caption}</span>
              </figcaption>
            </figure>
          )}
          <div className="grid gap-6 sm:grid-cols-3">
            {[
              ['upload', 'Upload: 8 MB in, 2.41 MB out, compressed and encrypted before any chunk leaves.', 'Demo film frame, Upload: 8.00 MB in, 2.41 MB out'],
              ['battle-log', 'Heal: laptop-3 misses two heartbeats, is declared dead after 20 s, then rejoins.', 'Demo film frame: the battle log as laptop-3 dies and comes back'],
              ['recover', 'Recover: a new laptop with the same credentials restores every file.', 'Demo film frame, Recover: new laptop, same files'],
            ].map(([f, cap, alt], k) => (
              <Plate key={f} src={`${M}/p2p/${f}.webp`} alt={alt} width={1920} height={1080} note={`fig. 5${'bcd'[k]}`} caption={cap} />
            ))}
          </div>
          <div className="grid gap-8 md:grid-cols-12">
            <Plate
              className="md:col-span-7"
              src={`${M}/p2p/placement.svg`}
              alt="Bar chart: where 60 chunk copies landed with node-4 slowed by 300 ms. Tiered rendezvous 20, 20, 20, 0; random 18, 14, 17, 11"
              width={760}
              height={360}
              mount="paper"
              note="fig. 5e"
              caption="Placement experiment: tiered rendezvous against a random baseline."
            />
            <div className="space-y-8 md:col-span-5">
              <Plate
                src={`${M}/p2p/healing.svg`}
                alt="Self-healing on 3 laptops: dead laptop detected in about 20 s, replacement refilled in about 19 s, healed 6 s after rejoining"
                width={760}
                height={264}
                mount="paper"
                note="fig. 5f"
                caption="Self-healing, measured on three laptops."
              />
              <Plate
                src={`${M}/p2p/delta.svg`}
                alt="Delta sync after a 1% append: 20.2 MB file re-sent 0.188 MB; 4.23 MB file re-sent 0.036 MB"
                width={760}
                height={316}
                mount="paper"
                note="fig. 5g"
                caption="Delta sync: only changed chunks travel."
              />
            </div>
          </div>
        </div>
      )
    default:
      return null
  }
}

function Note({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-t border-line pt-4">
      <h4 className="font-mono text-[0.78rem] tracking-[0.02em] text-accent">{label}</h4>
      <div className="mt-3 text-[1rem] leading-relaxed text-ink/85">{children}</div>
    </div>
  )
}

function linkText(l: Project['links'][number]) {
  if (l.kind === 'live') return 'Live demo'
  if (l.label === 'Source') return 'Source'
  if (l.label === 'Team repo') return 'Team repository'
  return `${l.label} repo`
}

function Entry({ p, n }: { p: Project; n: number }) {
  const notes = workNotes.find((w) => w.slug === p.slug)
  const reduce = useReducedMotion()
  if (!notes) return null
  const num = String(n).padStart(2, '0')
  return (
    <article id={`work-${p.slug}`} aria-labelledby={`work-${p.slug}-title`} className="scroll-mt-20 border-t border-line py-20 md:py-28">
      <div className="grid gap-y-12 lg:grid-cols-12 lg:gap-x-10">
        <header className="lg:sticky lg:top-24 lg:col-span-4 lg:self-start">
          <motion.p
            className="font-display text-[clamp(4.5rem,9vw,8rem)] leading-[0.8] font-medium tracking-[-0.06em] text-accent tabular-nums"
            initial={reduce ? false : { opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.9, ease: EASE }}
            aria-hidden
          >
            {num}
          </motion.p>
          <p className="mt-6 font-mono text-[0.78rem] text-muted">
            entry {num} / {String(projects.length).padStart(2, '0')} — {p.kicker.toLowerCase()}
          </p>
          <h3 id={`work-${p.slug}-title`} className="mt-2 text-[clamp(2rem,3.2vw,2.9rem)] leading-[1.02] font-medium tracking-[-0.035em]">
            {p.title}
          </h3>
          <p className="mt-4 max-w-[26rem] text-[1.08rem] leading-snug text-ink/85">{notes.line}</p>
          <dl className="mt-6 grid grid-cols-[5.5rem_1fr] gap-x-4 gap-y-1.5 font-mono text-[0.78rem]">
            <dt className="text-muted">when</dt>
            <dd className="text-ink">{p.period}</dd>
            <dt className="text-muted">role</dt>
            <dd className="text-ink">{p.role}</dd>
            <dt className="text-muted">stack</dt>
            <dd className="text-ink">{p.stack.slice(0, 6).join(', ')}</dd>
          </dl>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link
              to={`/projects/${p.slug}`}
              className="group inline-flex items-center gap-2.5 bg-ink px-4 py-2.5 text-[0.98rem] font-medium text-paper transition-colors hover:bg-accent"
            >
              Case study
              <span aria-hidden className="transition-transform duration-300 group-hover:translate-x-0.5">
                →
              </span>
            </Link>
            {p.links.map((l) => (
              <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="py-2 text-[0.98rem] text-ink transition-colors hover:text-accent">
                <span className="link-underline">{linkText(l)}</span> <span aria-hidden>↗</span>
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ))}
          </div>
        </header>

        <div className="lg:col-span-8">
          <Visuals p={p} />
          <div className="mt-14 grid gap-x-10 gap-y-10 md:grid-cols-2">
            <Note label="problem">{notes.problem}</Note>
            <Note label="my contribution">{notes.contribution}</Note>
            <Note label="technical decisions">
              <dl className="space-y-3.5">
                {notes.decisions.map((d) => (
                  <div key={d.t}>
                    <dt className="font-medium text-ink">{d.t}</dt>
                    <dd className="text-ink/75">{d.b}</dd>
                  </div>
                ))}
              </dl>
            </Note>
            <div className="space-y-10">
              <Note label="challenges and experiments">
                <ul className="space-y-2.5">
                  {notes.challenges.map((c) => (
                    <li key={c} className="relative pl-5 before:absolute before:top-[0.65em] before:left-0 before:h-px before:w-2.5 before:bg-ink/50">
                      {c}
                    </li>
                  ))}
                </ul>
              </Note>
              <Note label="results">
                <ul className="space-y-2.5">
                  {notes.results.map((c) => (
                    <li key={c} className="relative pl-5 before:absolute before:top-[0.65em] before:left-0 before:h-px before:w-2.5 before:bg-accent">
                      {c}
                    </li>
                  ))}
                </ul>
                {p.factsSource && (
                  <a href={p.factsSource.url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block font-mono text-[0.78rem] text-muted hover:text-ink">
                    source: {p.factsSource.label} ↗
                  </a>
                )}
              </Note>
            </div>
          </div>
        </div>
      </div>
    </article>
  )
}

export function WorkEntries() {
  return (
    <section id="work" aria-labelledby="work-title" className="scroll-mt-16 bg-paper">
      <div className="container-x pt-28 md:pt-36">
        <div className="grid items-end gap-6 pb-14 lg:grid-cols-12 lg:gap-x-10">
          <p className="font-mono text-[0.78rem] text-muted lg:col-span-4">[ 01 ] selected work</p>
          <div className="lg:col-span-8">
            <h2 id="work-title" className="text-[clamp(2.8rem,6vw,5.5rem)] leading-[0.9] font-medium tracking-[-0.05em]">
              Selected work
            </h2>
            <p className="mt-4 font-mono text-[0.78rem] text-muted">05 entries · problem → contribution → decisions → challenges → results</p>
          </div>
        </div>
        {projects.map((p, k) => (
          <Entry key={p.slug} p={p} n={k + 1} />
        ))}
      </div>
    </section>
  )
}
