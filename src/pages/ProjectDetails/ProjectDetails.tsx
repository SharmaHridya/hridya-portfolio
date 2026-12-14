import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ProjectVisual } from '../../components/Projects/ProjectVisual'
import { GitHubIcon } from '../../components/ui/BrandIcons'
import { DraftBadge } from '../../components/ui/Tag'
import { easeOutExpo, fadeUp, stagger } from '../../animations/variants'
import { projects, type Note } from '../../data/projects'
import { cn } from '../../utils/format'
import NotFound from '../NotFound'
import { ArchitectureDiagram } from './ArchitectureDiagram'

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'problem', label: 'Problem Statement' },
  { id: 'architecture', label: 'Architecture' },
  { id: 'decisions', label: 'Technical Decisions' },
  { id: 'challenges', label: 'Challenges' },
  { id: 'learnings', label: 'Learnings' },
] as const

type TabId = (typeof TABS)[number]['id']

export default function ProjectDetails() {
  const { slug } = useParams()
  const index = projects.findIndex((p) => p.slug === slug)
  const project = projects[index]
  const [tab, setTab] = useState<TabId>('overview')

  useEffect(() => {
    setTab('overview')
    window.scrollTo(0, 0)
    if (project) document.title = `${project.title} — case study · Hridya Sharma`
  }, [project])

  if (!project) return <NotFound />
  const next = projects[(index + 1) % projects.length]
  const prev = projects[(index - 1 + projects.length) % projects.length]
  const cs = project.caseStudy

  return (
    <article className="pt-28 pb-24 md:pt-32" aria-labelledby="case-title">
      <div className="container-x">
        <Link to="/#work" className="group inline-flex items-center gap-2 font-mono text-xs text-muted hover:text-ink">
          <ArrowLeft className="size-3.5 transition-transform duration-300 group-hover:-translate-x-0.5" aria-hidden /> All projects
        </Link>

        <motion.header className="mt-10 grid gap-12 lg:grid-cols-12 lg:gap-16" initial="hidden" animate="show" variants={stagger(0.08)}>
          <div className="lg:col-span-7">
            <motion.p variants={fadeUp} className="label">
              Case study · P—{project.index} · {project.kicker}
            </motion.p>
            <motion.h1 variants={fadeUp} id="case-title" className="mt-5 text-[clamp(2.8rem,7vw,6rem)] leading-[0.98] font-medium tracking-tight">
              {project.title}
            </motion.h1>
            {project.subtitle && (
              <motion.p variants={fadeUp} className="mt-3 font-mono text-sm text-muted">
                {project.subtitle}
              </motion.p>
            )}
            <motion.p variants={fadeUp} className="mt-8 max-w-2xl text-xl leading-relaxed text-ink/80">
              {project.summary}
            </motion.p>
          </div>
          <motion.dl variants={fadeUp} className="content-start border-t border-line text-sm lg:col-span-4 lg:col-start-9 lg:mt-2">
            <div className="grid grid-cols-[5.5rem_1fr] gap-4 border-b border-line py-3.5">
              <dt className="label pt-px">Role</dt>
              <dd>{project.role}</dd>
            </div>
            <div className="grid grid-cols-[5.5rem_1fr] gap-4 border-b border-line py-3.5">
              <dt className="label pt-px">When</dt>
              <dd className="font-mono text-[0.8rem]">{project.period}</dd>
            </div>
            <div className="grid grid-cols-[5.5rem_1fr] gap-4 border-b border-line py-3.5">
              <dt className="label pt-px">Stack</dt>
              <dd className="leading-relaxed text-ink/80">{project.stack.join(' · ')}</dd>
            </div>
            <div className="grid grid-cols-[5.5rem_1fr] gap-4 border-b border-line py-3.5">
              <dt className="label pt-px">Links</dt>
              <dd className="flex flex-wrap gap-x-4 gap-y-1.5">
                {project.links.map((l) => (
                  <a
                    key={l.url}
                    href={l.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn('link-underline inline-flex items-center gap-1.5 transition-colors', l.kind === 'live' ? 'text-cobalt-deep hover:text-ink' : 'text-ink/80 hover:text-ink')}
                  >
                    {l.kind === 'github' && <GitHubIcon className="size-3.5" />}
                    {l.label} ↗<span className="sr-only"> (opens in a new tab)</span>
                  </a>
                ))}
              </dd>
            </div>
          </motion.dl>
        </motion.header>

        <motion.figure className="mt-20" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.2, ease: easeOutExpo }}>
          <div className="h-[420px] md:h-[520px]">
            <ProjectVisual kind={project.visual} />
          </div>
          <figcaption className="mt-3 font-mono text-xs text-muted">{project.title}, a working miniature</figcaption>
        </motion.figure>

        {project.demo && (
          <figure id="demo" className="mt-14 scroll-mt-24">
            <div className="overflow-hidden rounded-sm border border-line bg-paper-deep">
              <video src={project.demo.src} poster={project.demo.poster} controls playsInline preload="none" className="aspect-video w-full" aria-label={`${project.title} demo film`} />
            </div>
            <figcaption className="mt-3 font-mono text-xs text-muted">{project.demo.caption}</figcaption>
          </figure>
        )}

        <div className="sticky top-16 z-20 -mx-[clamp(1.25rem,4vw,3rem)] mt-20 border-y border-line bg-paper px-[clamp(1.25rem,4vw,3rem)]">
          <div role="tablist" aria-label="Case study sections" className="flex gap-6 overflow-x-auto">
            {TABS.map((t, i) => (
              <button
                key={t.id}
                id={`tab-${t.id}`}
                role="tab"
                aria-selected={tab === t.id}
                aria-controls={`panel-${t.id}`}
                tabIndex={tab === t.id ? 0 : -1}
                onClick={() => setTab(t.id)}
                onKeyDown={(e) => {
                  const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
                  if (!dir) return
                  e.preventDefault()
                  const nextTab = TABS[(i + dir + TABS.length) % TABS.length]
                  setTab(nextTab.id)
                  document.getElementById(`tab-${nextTab.id}`)?.focus()
                }}
                className={cn('relative shrink-0 py-3.5 text-sm whitespace-nowrap transition-colors', tab === t.id ? 'text-ink' : 'text-muted hover:text-ink')}
              >
                {tab === t.id && <motion.span layoutId="case-tab" className="absolute inset-x-0 bottom-0 h-px bg-accent" transition={{ duration: 0.5, ease: easeOutExpo }} />}
                <span className="mr-1.5 font-mono text-[0.65rem] text-muted">0{i + 1}</span>
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mx-auto mt-16 max-w-3xl">
          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              id={`panel-${tab}`}
              role="tabpanel"
              aria-labelledby={`tab-${tab}`}
              tabIndex={0}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6, ease: easeOutExpo }}
              className="outline-none"
            >
              {tab === 'overview' && <Prose paragraphs={cs.overview} />}
              {tab === 'problem' && <Prose paragraphs={cs.problem} large />}
              {tab === 'architecture' && <ArchitectureDiagram caption={cs.architecture.caption} lanes={cs.architecture.lanes} highlight={project.slug === 'p2p-cloud-storage' ? 2 : undefined} figure={project.demo ? 3 : 2} />}
              {tab === 'decisions' && <Notes notes={cs.decisions} numbered />}
              {tab === 'challenges' && <Notes notes={cs.challenges} />}
              {tab === 'learnings' && <Notes notes={cs.learnings} />}
            </motion.div>
          </AnimatePresence>
        </div>

        <nav aria-label="More case studies" className="mt-28 grid border-y border-line sm:grid-cols-2 sm:divide-x sm:divide-line">
          <Link to={`/projects/${prev.slug}`} className="group py-8 transition-colors sm:pr-8">
            <span className="label flex items-center gap-2">
              <ArrowLeft className="size-3.5 transition-transform duration-300 group-hover:-translate-x-0.5" aria-hidden /> Previous
            </span>
            <span className="mt-3 block text-2xl font-medium tracking-tight transition-colors group-hover:text-cobalt-deep">{prev.title}</span>
          </Link>
          <Link to={`/projects/${next.slug}`} className="group border-t border-line py-8 text-right transition-colors sm:border-t-0 sm:pl-8">
            <span className="label flex items-center justify-end gap-2">
              Next <ArrowRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden />
            </span>
            <span className="mt-3 block text-2xl font-medium tracking-tight transition-colors group-hover:text-cobalt-deep">{next.title}</span>
          </Link>
        </nav>
      </div>
    </article>
  )
}

function Prose({ paragraphs, large }: { paragraphs: string[]; large?: boolean }) {
  return (
    <div className="space-y-6">
      {paragraphs.map((p, i) => (
        <p key={i} className={cn(i === 0 || large ? 'text-[clamp(1.25rem,2.2vw,1.7rem)] leading-snug font-normal tracking-tight' : 'text-lg leading-relaxed text-ink/80')}>
          {p}
        </p>
      ))}
    </div>
  )
}

function Notes({ notes, numbered }: { notes: Note[]; numbered?: boolean }) {
  return (
    <ol className="divide-y divide-line border-y border-line">
      {notes.map((n, i) => (
        <li key={n.title} className="grid gap-3 py-10 md:grid-cols-12">
          <span className="font-mono text-sm text-muted md:col-span-1 md:pt-1.5">{numbered ? `0${i + 1}` : '—'}</span>
          <div className="md:col-span-11">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-2xl font-medium tracking-tight">{n.title}</h2>
              {n.draft && <DraftBadge />}
            </div>
            <p className={cn('mt-3 text-lg leading-relaxed', n.draft ? 'text-muted italic' : 'text-ink/80')}>{n.body}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}
