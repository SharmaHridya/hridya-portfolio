import { useState, type ReactNode } from 'react'
import { bookPages } from '../../data/books'
import { debates } from '../../data/debates'
import { rabbitHoles } from '../../data/interests'
import { labGroups } from '../../data/lab'
import { profile } from '../../data/profile'
import { miniProjects, projects, type Note, type Project } from '../../data/projects'
import { skillGroups } from '../../data/skills'
import { speaking } from '../../data/speaking'
import { byDate, milestones } from '../../data/timeline'
import { workNotes } from '../../data/workNotes'
import { ContactForm } from '../../components/Contact/ContactForm'
import type { ZoneId } from '../world/layout'
import { LiveWorkstation } from './LiveWorkstation'

// What each part of the library contains. Everything is read from src/data. Draft and sample markers from the data are shown, never hidden.

export type ContentMode = { lite?: boolean; onOpenBook?: (slug: string) => void; book?: string | null; subject?: string }
import { Journey } from './Journey'
import { Links } from './Links'

const ext = { target: '_blank', rel: 'noopener noreferrer' } as const

function Section({ title, kicker, id, children }: { title: string; kicker?: string; id?: string; children: ReactNode }) {
  return (
    <section id={id ? `lib-sec-${id}` : undefined} className="lib-section scroll-mt-4">
      <div className="lib-section-head">
        <h3 className="lib-title text-[1.7rem]">{title}</h3>
        {kicker && <p className="lib-kicker">{kicker}</p>}
      </div>
      {children}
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
    <ul className="lib-rows">
      {notes.map((n) => (
        <li key={n.title}>
          <p className="lib-name flex flex-wrap items-center gap-2">
            {n.title} {n.draft && <Draft />}
          </p>
          <p className={n.draft ? 'mt-1 italic text-muted' : 'mt-1'}>{n.body}</p>
        </li>
      ))}
    </ul>
  )
}

// ---------------------------------------------------------------------------------------------------------------

function Reception({ lite }: ContentMode) {
  return (
    <div>
      <div className="flex items-center gap-5">
        {profile.photo && <img src={profile.photo} alt={`Portrait of ${profile.name}`} className="lib-plate h-28 w-24 shrink-0 -rotate-2 object-cover" />}
        <div>
          <p className="lib-title text-[2.1rem]">{profile.name}</p>
          <p className="lib-kicker mt-1">{profile.roles.join(' · ')}</p>
        </div>
      </div>
      {!lite && (
        <div className="mt-6">
          <Links />
        </div>
      )}
      <dl className="mt-7 grid grid-cols-[auto_1fr] items-baseline gap-x-5 gap-y-2">
        <dt className="lib-kicker">Studying</dt>
        <dd>
          {profile.degree}, {profile.year}
        </dd>
        <dt className="lib-kicker">At</dt>
        <dd>{profile.collegeFull}</dd>
        <dt className="lib-kicker">Exploring</dt>
        <dd>{profile.currentlyExploring}</dd>
        <dt className="lib-kicker">Interning</dt>
        <dd>{profile.interning}</dd>
        <dt className="lib-kicker">Member</dt>
        <dd>{profile.memberOf}</dd>
        <dt className="lib-kicker">Email</dt>
        <dd>
          <a className="lib-link" href={`mailto:${profile.email}`}>
            {profile.email}
          </a>
        </dd>
      </dl>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------------------------

function ProjectShelf({ mode }: { mode: ContentMode }) {
  const current = mode.book ? projects.find((p) => p.slug === mode.book) : null
  if (current && !mode.lite) return <CaseStudy project={current} titled />
  return (
    <div>
      <p className="lib-note">{mode.lite ? 'Five case studies.' : 'Five case studies. Pick a book to take it off the shelf.'}</p>
      <ul className="lib-shelved mt-5">
        {projects.map((p) =>
          mode.lite ? (
            <li key={p.slug}>
              <details>
                <summary className="cursor-pointer list-none">
                  <BookRow project={p} />
                </summary>
                <div className="border-t border-line py-6">
                  <CaseStudy project={p} />
                </div>
              </details>
            </li>
          ) : (
            <li key={p.slug}>
              <button type="button" onClick={() => mode.onOpenBook?.(p.slug)}>
                <BookRow project={p} />
              </button>
            </li>
          ),
        )}
      </ul>
      <Section title="More from the workbench" kicker="Smaller builds">
        <ul className="grid gap-3 lg:grid-cols-2">
          {miniProjects.map((m) => (
            <li key={m.title} className="lib-catalogue">
              <p className="lib-name lib-catalogue-head">{m.title}</p>
              <p className="text-[1.04rem] leading-[1.4]">{m.blurb}</p>
              <p className="lib-note mt-2 italic">{m.stack.join(' · ')}</p>
              <p className="mt-2 flex flex-wrap gap-3 text-[1.03rem]">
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
    <span className="lib-book">
      <span className="lib-spine">{p.index}</span>
      <span>
        <span className="lib-title block text-[1.45rem]">{p.title}</span>
        <span className="lib-kicker mt-0.5 block">
          {p.kicker} · {p.period}
        </span>
        <span className="mt-1.5 block text-[1.06rem] leading-[1.42]">{p.summary}</span>
      </span>
    </span>
  )
}

/** `titled`: the page it is printed on already carries the project's name at its head. */
export function CaseStudy({ project: p, titled = false }: { project: Project; titled?: boolean }) {
  const notes = workNotes.find((w) => w.slug === p.slug)
  const shot = SHOTS[p.slug]
  return (
    <article>
      {!titled && <h3 className="lib-title text-[2.1rem]">{p.title}</h3>}
      {p.subtitle && <p className="text-[1.25rem] leading-snug">{p.subtitle}</p>}
      <p className="lib-kicker mt-1">
        {p.index} · {p.kicker}
      </p>
      <p className="lib-kicker">
        {p.period} · {p.role}
      </p>
      {notes && <p className="lib-title mt-5 !text-[1.45rem] !font-normal !leading-[1.25] text-cobalt">{notes.line}</p>}
      {shot && <img className="lib-plate mt-6 h-auto w-full" {...shot} loading="lazy" decoding="async" />}
      <p className="mt-6">{p.summary}</p>
      {p.facts && (
        <dl className="lib-ledger mt-6">
          {p.facts.map((f) => (
            <div key={f.label} >
              <dt className="lib-note !leading-tight">{f.label}</dt>
              <dd className="lib-title text-[1.6rem]">{f.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {p.factsSource && (
        <p className="lib-note mt-2">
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
          <a key={l.url} className="lib-btn lib-btn-ghost" href={l.url} {...ext}>
            {l.label} ↗
          </a>
        ))}
      </p>
      {p.demo && (
        <figure className="mt-6">
          <video className="lib-plate w-full" src={p.demo.src} poster={p.demo.poster} controls preload="none" playsInline />
          <figcaption className="lib-note mt-3 italic">{p.demo.caption}</figcaption>
        </figure>
      )}
      <Section title="Highlights">
        <ul className="list-disc space-y-2 pl-5 marker:text-accent">
          {p.highlights.map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ul>
      </Section>
      <Section title="Overview">
        {p.caseStudy.overview.map((t) => (
          <p key={t} className="mt-3 first:mt-0">
            {t}
          </p>
        ))}
      </Section>
      <Section title="The problem">
        {p.caseStudy.problem.map((t) => (
          <p key={t} className="mt-3 first:mt-0">
            {t}
          </p>
        ))}
      </Section>
      <Section title="Architecture">
        <p className="lib-note">{p.caseStudy.architecture.caption}</p>
        <ol className="lib-lanes mt-4">
          {p.caseStudy.architecture.lanes.map((lane, i) => (
            <li key={lane.label}>
              <p className="lib-name">
                {i + 1}. {lane.label}
              </p>
              <p className="mt-0.5">{lane.nodes.join(' → ')}</p>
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
      <Section title="What I work with" id="toolkit">
        <div className="space-y-5">
          {skillGroups.map((g) => (
            <div key={g.label}>
              <p className="lib-name">{g.label}</p>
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

/** Its tab already names it; the text version has no tabs. */
const Notebook = ({ title, lite, children }: { title: string; lite?: boolean; children: ReactNode }) => (lite ? <Section title={title}>{children}</Section> : <div>{children}</div>)

function Research({ lite, onOpenBook }: ContentMode) {
  const [tab, setTab] = useState<'log' | 'lab' | 'holes'>('log')
  const tabs = [
    { id: 'log', label: 'Learning log' },
    { id: 'lab', label: 'Lab notes' },
    { id: 'holes', label: 'Rabbit holes' },
  ] as const
  const show = (id: (typeof tabs)[number]['id']) => lite || tab === id
  return (
    <div>
      {!lite && (
        <div role="tablist" aria-label="Notebooks" className="lib-tabs">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}
      {show('log') && (
        <Notebook title="Learning log" lite={lite}>
          <Journey lite={lite} onOpenBook={onOpenBook} />
        </Notebook>
      )}
      {show('lab') && (
        <Notebook title="Lab notes" lite={lite}>
          <div className="space-y-7">
            {labGroups.map((g) => (
              <div key={g.id}>
                <h4 className="lib-title mb-2 text-[1.4rem]">{g.label}</h4>
                {g.topics.map((t) => (
                  <details key={t.name} className="lib-topic" open={lite}>
                    <summary>
                      {t.name}
                      <small>{t.status.toLowerCase()}</small>
                    </summary>
                    <div>
                      <p>{t.explanation}</p>
                      {t.experiments?.map((x) => (
                        <a key={x.url} className="lib-link mr-4 mt-1 inline-block" href={x.url} {...ext}>
                          {x.label} ↗
                        </a>
                      ))}
                    </div>
                  </details>
                ))}
              </div>
            ))}
          </div>
        </Notebook>
      )}
      {show('holes') && (
        <Notebook title="Rabbit holes" lite={lite}>
          <ul className="space-y-3">
            {rabbitHoles.map((r) => (
              <li key={r.title} className="lib-notebook">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="lib-date">{r.date}</span>
                  <span className="lib-tag">{r.category}</span>
                  {(r.seeded || r.placeholder) && <Draft />}
                </p>
                <p className="lib-name mt-1">{r.title}</p>
                <p className="mt-1">{r.description}</p>
                {r.resource && (
                  <a className="lib-link mt-1 inline-block" href={r.resource.url} {...ext}>
                    {r.resource.label} ↗
                  </a>
                )}
              </li>
            ))}
          </ul>
        </Notebook>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------------------------------------------

function Lounge() {
  return (
    <div>
      <p className="lib-note">Words that stayed: one line per book, each checked against its source.</p>
      <ul className="lib-rows mt-5">
        {bookPages.map((b) => (
          <li key={b.id} className="!py-6">
            <blockquote className={`lib-quote ${b.smallCaps ? '!text-[1.15rem] uppercase !tracking-[0.05em]' : ''}`}>“{b.text}”</blockquote>
            {b.context && <p className="lib-note mt-2">{b.context}</p>}
            <p className="mt-3">
              <span className="font-semibold">{b.title}</span>, {b.author}
              {b.note && <span className="text-muted"> ({b.note})</span>}
            </p>
            <p className="lib-kicker">{b.theme}</p>
            <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[1.02rem]">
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
      <p className="lib-note">Questions worth arguing both sides of. Entries marked sample are prompts, not my settled views.</p>
      <ul className="lib-debates mt-6">
        {debates.map((d) => (
          <li key={d.id}>
            <p className="lib-title text-[1.5rem]">{d.question}</p>
            {d.sample && <p className="lib-tag lib-tag-draft mt-2">Sample</p>}
            <p className="mt-2 italic">{d.position}</p>
            <div className="lib-benches">
              <div>
                <p className="lib-name">For</p>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-[1.04rem] leading-[1.4] marker:text-accent">
                  {d.supporting.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="lib-name">Against</p>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-[1.04rem] leading-[1.4] marker:text-accent">
                  {d.counter.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
            </div>
            <p className="lib-note mt-4">Further: {d.further.join(' · ')}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Achievements() {
  const turning = byDate(milestones.filter((m) => m.highlight || /hackathon/i.test(m.title)))
  return (
    <div>
      <Section title="Milestones" kicker="Turning points">
        <ul className="lib-rows">
          {turning.map((m) => (
            <li key={m.title}>
              <p className="lib-name">{m.title}</p>
              <p className="lib-kicker">{m.when}</p>
              <p className="mt-1">{m.description}</p>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Speaking & communication" kicker="On the wall">
        <ul className="lib-rows">
          {speaking.map((s) => (
            <li key={s.id} className="!pb-7">
              <p className="lib-name !text-[1.3rem]">{s.title}</p>
              <p className="lib-kicker">
                {s.kind}
                {s.when && ` · ${s.when}`}
              </p>
              <p className="lib-note">{s.org}</p>
              <p className="mt-2">{s.summary}</p>
              {s.details && <p className="mt-2">{s.details}</p>}
              {s.media?.type === 'image' && <img className="lib-framed mt-4 w-full" src={s.media.src} alt={s.media.alt} loading="lazy" />}
              {s.media?.type === 'video' && <video className="lib-framed mt-4 w-full" src={s.media.src} poster={s.media.poster} controls preload="none" playsInline aria-label={s.media.alt} />}
            </li>
          ))}
        </ul>
      </Section>
    </div>
  )
}

function Contact({ subject, lite }: ContentMode) {
  return (
    <div>
      <p className="text-[1.3rem] leading-snug">
        Pull up a chair. Write to me about a project, an idea, a debate or a book. I read everything that arrives here.
      </p>
      <p className="mt-3">
        Or email{' '}
        <a className="lib-link" href={`mailto:${profile.email}`}>
          {profile.email}
        </a>
        .
      </p>
      {!lite && (
        <div className="mt-5">
          <Links />
        </div>
      )}
      <div className="lib-letter mt-6">
        <ContactForm key={subject} subject={subject} />
      </div>
    </div>
  )
}

export function ZoneContent({ zone, mode = {} }: { zone: ZoneId; mode?: ContentMode }) {
  switch (zone) {
    case 'reception':
      return <Reception {...mode} />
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
      return <Contact {...mode} />
  }
}

/** One-line summaries of every zone's contents, for the quick index. */
export const INDEX_ITEMS: Record<ZoneId, string[]> = {
  reception: ['About Hridya', 'Links & résumé'],
  projects: [...projects.map((p) => p.title), 'More from the workbench'],
  reading: ['What I work with'],
  research: ['Learning log', 'Lab notes', 'Rabbit holes'],
  computer: ['Live GitHub activity', 'LeetCode progress'],
  lounge: bookPages.map((b) => b.title),
  chess: ['Debate corner'],
  achievements: [...speaking.map((s) => s.kind), 'Milestones'],
  contact: ['Contact form', 'Email'],
}
