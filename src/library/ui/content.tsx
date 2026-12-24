import { useState, type ReactNode } from 'react'
import { bookPages } from '../../data/books'
import { debates } from '../../data/debates'
import { personalityCards, rabbitHoles } from '../../data/interests'
import { labGroups } from '../../data/lab'
import { processStages } from '../../data/process'
import { profile } from '../../data/profile'
import { miniProjects, projects, type Note, type Project } from '../../data/projects'
import { skillGroups } from '../../data/skills'
import { speaking } from '../../data/speaking'
import { milestones } from '../../data/timeline'
import { workNotes } from '../../data/workNotes'
import { ContactForm } from '../../components/Contact/ContactForm'
import type { ZoneId } from '../world/layout'
import { LiveWorkstation } from './LiveWorkstation'

// What each part of the library contains. Everything is read from src/data. Draft and sample markers from the data are shown, never hidden.

export type ContentMode = { lite?: boolean; onOpenBook?: (slug: string) => void; book?: string | null }

const ext = { target: '_blank', rel: 'noopener noreferrer' } as const

function Section({ title, kicker, id, children }: { title: string; kicker?: string; id?: string; children: ReactNode }) {
  return (
    <section id={id ? `lib-sec-${id}` : undefined} className="mt-8 scroll-mt-4 first:mt-0">
      {kicker && <p className="lib-kicker">{kicker}</p>}
      <h3 className="lib-title mt-1 text-[1.55rem]">{title}</h3>
      <div className="mt-3">{children}</div>
    </section>
  )
}

/** Screenshots for the projects that have one. */
const SHOTS: Record<string, { src: string; width: number; height: number; alt: string }> = {
  cartverse: {
    src: '/media/projects/cartverse/storefront.webp',
    width: 1800,
    height: 1125,
    alt: 'CartVerse storefront landing page: the words Crate Verse in yellow with 3D products floating around them',
  },
  'hsn-matcher': {
    src: '/media/projects/hsn-matcher/landing.webp',
    width: 1800,
    height: 1125,
    alt: 'HSN Matcher landing page explaining that it finds HSN and SAC codes from a plain-English product description',
  },
  'p2p-cloud-storage': { src: '/media/projects/p2p/upload.webp', width: 1920, height: 1080, alt: 'Demo film frame, Upload: 8.00 MB in, 2.41 MB out' },
}

const Draft = () => <span className="lib-tag lib-tag-draft">✎ Draft</span>

function Notes({ notes }: { notes: Note[] }) {
  return (
    <ul className="space-y-3">
      {notes.map((n) => (
        <li key={n.title} className="rounded-xl bg-[#efe4cc]/60 p-3.5">
          <p className="flex flex-wrap items-center gap-2 font-medium">
            {n.title} {n.draft && <Draft />}
          </p>
          <p className={`mt-1 text-[0.95rem] leading-relaxed ${n.draft ? 'italic text-[#6b6457]' : 'text-[#3b3a38]'}`}>{n.body}</p>
        </li>
      ))}
    </ul>
  )
}

// ---------------------------------------------------------------------------------------------------------------

function Reception() {
  return (
    <div>
      <div className="flex items-center gap-4">
        {profile.photo && <img src={profile.photo} alt={`Portrait of ${profile.name}`} className="size-20 rounded-full object-cover ring-4 ring-[#e3c48a]/60" />}
        <div>
          <p className="lib-title text-[2rem]">{profile.name}</p>
          <p className="mt-1 text-[#6b6457]">{profile.roles.join(' · ')}</p>
        </div>
      </div>
      <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-[0.95rem]">
        <dt className="lib-kicker pt-0.5">Studying</dt>
        <dd>
          {profile.degree}, {profile.year}
        </dd>
        <dt className="lib-kicker pt-0.5">At</dt>
        <dd>{profile.collegeFull}</dd>
        <dt className="lib-kicker pt-0.5">Exploring</dt>
        <dd>{profile.currentlyExploring}</dd>
      </dl>
      <Section title="In a few words" kicker="About">
        <ul className="space-y-3">
          {personalityCards.map((c) => (
            <li key={c.title} className="rounded-xl bg-[#efe4cc]/60 p-3.5">
              <p className="font-medium">{c.title}</p>
              <p className="mt-1 text-[0.95rem] leading-relaxed text-[#3b3a38]">{c.body}</p>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Find me" kicker="Links">
        <ProfileLinks />
      </Section>
    </div>
  )
}

function ProfileLinks() {
  return (
    <ul className="flex flex-wrap gap-2">
      <li>
        <a className="lib-btn lib-btn-ghost" href={profile.links.github} {...ext}>
          GitHub ↗
        </a>
      </li>
      <li>
        <a className="lib-btn lib-btn-ghost" href={profile.links.linkedin} {...ext}>
          LinkedIn ↗
        </a>
      </li>
      <li>
        <a className="lib-btn lib-btn-ghost" href={profile.links.leetcode} {...ext}>
          LeetCode ↗
        </a>
      </li>
      <li>
        <a className="lib-btn lib-btn-ghost" href={profile.resume} {...ext}>
          Résumé (PDF)
        </a>
      </li>
      <li>
        <a className="lib-btn lib-btn-ghost" href={`mailto:${profile.email}`}>
          {profile.email}
        </a>
      </li>
    </ul>
  )
}

// ---------------------------------------------------------------------------------------------------------------

function ProjectShelf({ mode }: { mode: ContentMode }) {
  const current = mode.book ? projects.find((p) => p.slug === mode.book) : null
  if (current && !mode.lite) return <CaseStudy project={current} />
  return (
    <div>
      <p className="text-[0.95rem] text-[#6b6457]">{mode.lite ? 'Five case studies.' : 'Five case studies. Pick a book to take it off the shelf.'}</p>
      <ul className="mt-4 space-y-3">
        {projects.map((p) =>
          mode.lite ? (
            <li key={p.slug}>
              <details className="group rounded-xl bg-[#efe4cc]/60 p-4">
                <summary className="cursor-pointer list-none">
                  <BookRow project={p} />
                </summary>
                <div className="mt-4 border-t border-[#d8c9a8] pt-4">
                  <CaseStudy project={p} />
                </div>
              </details>
            </li>
          ) : (
            <li key={p.slug}>
              <button type="button" onClick={() => mode.onOpenBook?.(p.slug)} className="w-full rounded-xl bg-[#efe4cc]/60 p-4 text-left transition hover:bg-[#e8dbbd]">
                <BookRow project={p} />
              </button>
            </li>
          ),
        )}
      </ul>
      <Section title="More from the workbench" kicker="Smaller builds">
        <ul className="grid gap-3 sm:grid-cols-2">
          {miniProjects.map((m) => (
            <li key={m.title} className="rounded-xl border border-[#d8c9a8] p-3.5">
              <p className="font-medium">{m.title}</p>
              <p className="mt-1 text-[0.9rem] leading-relaxed text-[#3b3a38]">{m.blurb}</p>
              <p className="mt-2 font-mono text-[0.72rem] text-[#6b6457]">{m.stack.join(' · ')}</p>
              <p className="mt-2 flex flex-wrap gap-3 text-[0.9rem]">
                {m.links.map((l) => (
                  <a key={l.url} className="lib-link" href={l.url} {...ext}>
                    {l.label} ↗
                  </a>
                ))}
              </p>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  )
}

function BookRow({ project: p }: { project: Project }) {
  return (
    <span className="flex items-start gap-4">
      <span className="lib-title mt-0.5 text-[1.4rem] text-[#b9693f]">{p.index}</span>
      <span>
        <span className="lib-title block text-[1.3rem]">{p.title}</span>
        <span className="lib-kicker mt-1 block">
          {p.kicker} · {p.period}
        </span>
        <span className="mt-2 block text-[0.92rem] leading-relaxed text-[#3b3a38]">{p.summary}</span>
      </span>
    </span>
  )
}

export function CaseStudy({ project: p }: { project: Project }) {
  const notes = workNotes.find((w) => w.slug === p.slug)
  const shot = SHOTS[p.slug]
  return (
    <article>
      <p className="lib-kicker">
        {p.index} · {p.kicker}
      </p>
      <h3 className="lib-title mt-1 text-[2.1rem]">{p.title}</h3>
      {p.subtitle && <p className="mt-1 font-serif text-lg italic text-[#6b6457]">{p.subtitle}</p>}
      <p className="mt-2 text-[0.9rem] text-[#6b6457]">
        {p.period} · {p.role}
      </p>
      {notes && <p className="mt-4 font-serif text-[1.2rem] leading-snug text-[#33493a]">{notes.line}</p>}
      {shot && <img className="mt-5 h-auto w-full rounded-xl" {...shot} loading="lazy" decoding="async" />}
      <p className="mt-4 leading-relaxed">{p.summary}</p>
      {p.facts && (
        <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {p.facts.map((f) => (
            <div key={f.label} className="rounded-xl bg-[#efe4cc]/70 p-3">
              <dt className="text-[0.78rem] text-[#6b6457]">{f.label}</dt>
              <dd className="lib-title text-[1.4rem]">{f.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {p.factsSource && (
        <p className="mt-2 text-[0.8rem] text-[#6b6457]">
          Source:{' '}
          <a className="lib-link" href={p.factsSource.url} {...ext}>
            {p.factsSource.label}
          </a>
        </p>
      )}
      <ul className="mt-5 flex flex-wrap gap-1.5">
        {p.stack.map((s) => (
          <li key={s} className="lib-tag">
            {s}
          </li>
        ))}
      </ul>
      <p className="mt-5 flex flex-wrap gap-2">
        {p.links.map((l) => (
          <a key={l.url} className="lib-btn lib-btn-ghost !py-2 text-[0.88rem]" href={l.url} {...ext}>
            {l.label} ↗
          </a>
        ))}
      </p>
      {p.demo && (
        <figure className="mt-6">
          <video className="w-full rounded-xl" src={p.demo.src} poster={p.demo.poster} controls preload="none" playsInline />
          <figcaption className="mt-2 text-[0.85rem] text-[#6b6457]">{p.demo.caption}</figcaption>
        </figure>
      )}
      <Section title="Highlights">
        <ul className="list-disc space-y-2 pl-5 leading-relaxed">
          {p.highlights.map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ul>
      </Section>
      <Section title="Overview">
        {p.caseStudy.overview.map((t) => (
          <p key={t} className="mt-2 leading-relaxed first:mt-0">
            {t}
          </p>
        ))}
      </Section>
      <Section title="The problem">
        {p.caseStudy.problem.map((t) => (
          <p key={t} className="mt-2 leading-relaxed first:mt-0">
            {t}
          </p>
        ))}
      </Section>
      <Section title="Architecture">
        <p className="text-[0.92rem] text-[#6b6457]">{p.caseStudy.architecture.caption}</p>
        <ol className="mt-3 space-y-2">
          {p.caseStudy.architecture.lanes.map((lane, i) => (
            <li key={lane.label} className="rounded-xl border border-[#d8c9a8] p-3">
              <p className="lib-kicker">
                {i + 1}. {lane.label}
              </p>
              <p className="mt-1 text-[0.92rem]">{lane.nodes.join(' → ')}</p>
            </li>
          ))}
        </ol>
      </Section>
      <Section title="Decisions">
        <Notes notes={p.caseStudy.decisions} />
      </Section>
      <Section title="Challenges">
        <Notes notes={p.caseStudy.challenges} />
      </Section>
      <Section title="Learnings">
        <Notes notes={p.caseStudy.learnings} />
      </Section>
    </article>
  )
}

// ---------------------------------------------------------------------------------------------------------------

function Reading() {
  return (
    <div>
      <Section title="How I think" kicker="Process">
        <ol className="space-y-3">
          {processStages.map((s) => (
            <li key={s.n} className="rounded-xl bg-[#efe4cc]/60 p-4">
              <p className="flex items-baseline gap-3">
                <span className="lib-title text-[1.3rem] text-[#b9693f]">{s.n}</span>
                <span className="lib-title text-[1.25rem]">{s.name}</span>
              </p>
              <p className="mt-1 text-[0.95rem]">{s.summary}</p>
              <p className="mt-2 border-l-2 border-[#d8c9a8] pl-3 font-serif text-[1.02rem] italic leading-snug text-[#3b3a38]">{s.example}</p>
            </li>
          ))}
        </ol>
      </Section>
      <Section title="Toolkit" kicker="Using / learning" id="toolkit">
        <div className="space-y-4">
          {skillGroups.map((g) => (
            <div key={g.label}>
              <p className="lib-kicker">{g.label}</p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {g.items.map((i) => (
                  <li key={i.name} className={`lib-tag ${i.status === 'learning' ? 'lib-tag-draft' : ''}`}>
                    {i.name}
                    {i.status === 'learning' && ' · learning'}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------------------------

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** Sort key from free-text dates like "Mar – Jun 2026", "2025 →" or "Sep 2026": year, then first month. */
function dateKey(when: string) {
  const year = Number(when.match(/\d{4}/)?.[0] ?? 0)
  const month = MONTHS.findIndex((m) => when.includes(m))
  return year * 12 + (month < 0 ? 0 : month)
}

function Research({ lite, onOpenBook }: ContentMode) {
  const [tab, setTab] = useState<'log' | 'lab' | 'holes'>('log')
  const log = [...milestones].map((m, i) => ({ m, i })).sort((a, b) => dateKey(a.m.when) - dateKey(b.m.when) || a.i - b.i)
  const tabs = [
    { id: 'log', label: 'Learning log' },
    { id: 'lab', label: 'Lab notes' },
    { id: 'holes', label: 'Rabbit holes' },
  ] as const
  const show = (id: (typeof tabs)[number]['id']) => lite || tab === id
  return (
    <div>
      {!lite && (
        <div role="tablist" aria-label="Notebooks" className="flex gap-1 rounded-full bg-[#efe4cc] p-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 rounded-full px-3 py-2 text-[0.88rem] transition ${tab === t.id ? 'bg-[#33493a] text-[#f6eedd]' : 'text-[#33493a] hover:bg-[#e3d5b5]'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}
      {show('log') && (
        <Section title="Learning log" kicker="Notebook I · chronological">
          <ol className="lib-notebook space-y-5 rounded-r-xl px-5 py-4">
            {log.map(({ m }) => (
              <li key={m.title}>
                <p className="font-hand text-[1.35rem] leading-none text-[#b9693f]">{m.when}</p>
                <p className="mt-1 font-medium">{m.title}</p>
                <p className="mt-1 text-[0.93rem] leading-relaxed text-[#3b3a38]">{m.description}</p>
                <p className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {m.tags.map((t) => (
                    <span key={t} className="lib-tag">
                      {t}
                    </span>
                  ))}
                  {m.related &&
                    (m.related.href.startsWith('/projects/') ? (
                      lite ? (
                        <a className="lib-link ml-1 text-[0.88rem]" href="#projects">
                          {m.related.label} →
                        </a>
                      ) : (
                        <button type="button" className="lib-link ml-1 text-[0.88rem]" onClick={() => onOpenBook?.(m.related!.href.slice('/projects/'.length))}>
                          {m.related.label} →
                        </button>
                      )
                    ) : (
                      <a className="lib-link ml-1 text-[0.88rem]" href={m.related.href} {...ext}>
                        {m.related.label} ↗
                      </a>
                    ))}
                </p>
              </li>
            ))}
          </ol>
        </Section>
      )}
      {show('lab') && (
        <Section title="Lab notes" kicker="Notebook II · what I'm studying">
          <div className="space-y-5">
            {labGroups.map((g) => (
              <div key={g.id}>
                <p className="lib-kicker">{g.label}</p>
                <ul className="mt-2 space-y-2.5">
                  {g.topics.map((t) => (
                    <li key={t.name} className="lib-notebook rounded-r-xl px-4 py-3">
                      <p className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{t.name}</span>
                        <span className="lib-tag">{t.status.toLowerCase()}</span>
                      </p>
                      <p className="mt-1 text-[0.93rem] leading-relaxed">{t.explanation}</p>
                      <p className="mt-1 text-[0.9rem] italic leading-relaxed text-[#6b6457]">Why: {t.why}</p>
                      {t.experiments && (
                        <p className="mt-1.5 flex flex-wrap gap-3 text-[0.88rem]">
                          {t.experiments.map((x) => (
                            <a key={x.url} className="lib-link" href={x.url} {...ext}>
                              {x.label} ↗
                            </a>
                          ))}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Section>
      )}
      {show('holes') && (
        <Section title="Rabbit holes" kicker="Notebook III · scrapbook">
          <ul className="space-y-3">
            {rabbitHoles.map((r) => (
              <li key={r.title} className="lib-notebook rounded-r-xl px-4 py-3">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-hand text-[1.2rem] text-[#b9693f]">{r.date}</span>
                  <span className="lib-tag">{r.category}</span>
                  {(r.seeded || r.placeholder) && <Draft />}
                </p>
                <p className="mt-1 font-medium">{r.title}</p>
                <p className="mt-1 text-[0.93rem] leading-relaxed">{r.description}</p>
                {r.resource && (
                  <a className="lib-link mt-1 inline-block text-[0.88rem]" href={r.resource.url} {...ext}>
                    {r.resource.label} ↗
                  </a>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------------------------------------------

function Lounge() {
  return (
    <div>
      <p className="text-[0.95rem] text-[#6b6457]">Words that stayed: one line per book, each checked against its source.</p>
      <ul className="mt-5 space-y-4">
        {bookPages.map((b) => (
          <li key={b.id} className="rounded-2xl bg-[#efe4cc]/70 p-5">
            <p className="lib-kicker">{b.theme}</p>
            <blockquote className={`mt-2 font-serif text-[1.3rem] leading-snug ${b.smallCaps ? 'uppercase tracking-wide text-[1.05rem]' : ''}`}>“{b.text}”</blockquote>
            {b.context && <p className="mt-2 text-[0.88rem] italic text-[#6b6457]">{b.context}</p>}
            <p className="mt-3 text-[0.95rem]">
              <span className="font-medium">{b.title}</span>, {b.author}
              {b.note && <span className="text-[#6b6457]"> ({b.note})</span>}
            </p>
            <p className="mt-2 flex flex-wrap gap-4 text-[0.86rem]">
              <a className="lib-link" href={b.source.url} {...ext}>
                Source: {b.source.label} ↗
              </a>
              <a className="lib-link" href={b.rabbitHole.url} {...ext}>
                Rabbit hole: {b.rabbitHole.label} ↗
              </a>
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Chess() {
  return (
    <div>
      <p className="text-[0.95rem] text-[#6b6457]">Questions worth arguing both sides of. Entries marked sample are prompts, not my settled views.</p>
      <ul className="mt-5 space-y-4">
        {debates.map((d) => (
          <li key={d.id} className="rounded-2xl bg-[#efe4cc]/70 p-5">
            <p className="flex flex-wrap items-center gap-2">
              {d.sample && <span className="lib-tag lib-tag-draft">Sample</span>}
            </p>
            <p className="lib-title mt-1 text-[1.3rem]">{d.question}</p>
            <p className="mt-2 font-serif text-[1.05rem] italic leading-snug">{d.position}</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <p className="lib-kicker">For</p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-[0.92rem]">
                  {d.supporting.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="lib-kicker">Against</p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-[0.92rem]">
                  {d.counter.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
            </div>
            <p className="mt-3 text-[0.88rem] text-[#6b6457]">Further: {d.further.join(' · ')}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Achievements() {
  const turning = milestones.filter((m) => m.highlight || /hackathon/i.test(m.title))
  return (
    <div>
      <Section title="Speaking & communication" kicker="On the wall">
        <ul className="space-y-4">
          {speaking.map((s) => (
            <li key={s.id} className="rounded-2xl bg-[#efe4cc]/70 p-4">
              <p className="lib-kicker">
                {s.kind}
                {s.when && ` · ${s.when}`}
              </p>
              <p className="mt-1 font-medium">{s.title}</p>
              <p className="text-[0.88rem] text-[#6b6457]">{s.org}</p>
              <p className="mt-2 text-[0.93rem] leading-relaxed">{s.summary}</p>
              {s.details && <p className="mt-2 text-[0.93rem] leading-relaxed">{s.details}</p>}
              {s.media?.type === 'image' && <img className="mt-3 w-full rounded-xl" src={s.media.src} alt={s.media.alt} loading="lazy" />}
              {s.media?.type === 'video' && <video className="mt-3 w-full rounded-xl" src={s.media.src} poster={s.media.poster} controls preload="none" playsInline aria-label={s.media.alt} />}
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Milestones" kicker="Turning points">
        <ul className="space-y-3">
          {turning.map((m) => (
            <li key={m.title} className="rounded-xl border border-[#d8c9a8] p-3.5">
              <p className="lib-kicker">{m.when}</p>
              <p className="mt-1 font-medium">{m.title}</p>
              <p className="mt-1 text-[0.93rem] leading-relaxed">{m.description}</p>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  )
}

function Contact() {
  return (
    <div>
      <p className="font-serif text-[1.2rem] leading-snug">
        Pull up a chair. Write to me about a project, an idea, a debate or a book. I read everything that arrives here.
      </p>
      <p className="mt-3 text-[0.95rem]">
        Or email{' '}
        <a className="lib-link" href={`mailto:${profile.email}`}>
          {profile.email}
        </a>
        .
      </p>
      <div className="mt-6">
        <ContactForm />
      </div>
      <Section title="Elsewhere" kicker="Links">
        <ProfileLinks />
      </Section>
    </div>
  )
}

export function ZoneContent({ zone, mode = {} }: { zone: ZoneId; mode?: ContentMode }) {
  switch (zone) {
    case 'reception':
      return <Reception />
    case 'projects':
      return <ProjectShelf mode={mode} />
    case 'reading':
      return <Reading />
    case 'research':
      return <Research {...mode} />
    case 'computer':
      return <LiveWorkstation />
    case 'lounge':
      return <Lounge />
    case 'chess':
      return <Chess />
    case 'achievements':
      return <Achievements />
    case 'contact':
      return <Contact />
  }
}

/** One-line summaries of every zone's contents, for the quick index. */
export const INDEX_ITEMS: Record<ZoneId, string[]> = {
  reception: ['About Hridya', ...personalityCards.map((c) => c.title), 'Links & résumé'],
  projects: [...projects.map((p) => p.title), 'More from the workbench'],
  reading: ['How I think', 'Toolkit'],
  research: ['Learning log', 'Lab notes', 'Rabbit holes'],
  computer: ['Live GitHub activity', 'LeetCode progress'],
  lounge: bookPages.map((b) => b.title),
  chess: ['Debate corner'],
  achievements: [...speaking.map((s) => s.kind), 'Milestones'],
  contact: ['Contact form', 'Email'],
}
