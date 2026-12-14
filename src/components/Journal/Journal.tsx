import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import { rabbitHoles } from '../../data/interests'
import { labGroups, type LabStatus, type LabTopic } from '../../data/lab'
import { milestones } from '../../data/timeline'

/* A journal, newest first: milestones from timeline.ts and dated notes from interests.ts, merged by month.
   Nothing here is new information; the diagrams and annotations explain the ideas the notes already name. */

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/** "Mar – Jun 2026" → the start month; "2025 →" → January of that year. Good enough to order a journal. */
function sortKey(when: string) {
  const year = Number(when.match(/\d{4}/)?.[0] ?? 0)
  const m = MONTHS.indexOf(when.trim().slice(0, 3).toLowerCase())
  return year * 12 + Math.max(0, m)
}

const topicByName = new Map<string, LabTopic>(labGroups.flatMap((g) => g.topics.map((t) => [t.name, t] as const)))

/* Small explanatory figures, one per idea. Ink on paper, a single accent. */
const ACC = 'rgb(213,229,138)'
const INK = 'rgb(231,228,219)'
const MUT = 'rgb(149,152,145)'

function Overshoot() {
  // J(θ) = θ², with a step that is too large: each jump lands further out on the other side.
  const X = (t: number) => 150 + t * 46
  const Y = (t: number) => 120 - (110 - t * t * 11)
  const xs = [-1.1, 1.45, -1.9, 2.5, -3.1]
  return (
    <svg viewBox="0 0 300 140" className="h-auto w-full max-w-[22rem]" role="img" aria-label="A cost curve with gradient descent steps overshooting further each time">
      <path d={Array.from({ length: 61 }, (_, i) => -3.2 + (i * 6.4) / 60).map((t, i) => `${i ? 'L' : 'M'}${X(t)},${Y(t)}`).join('')} fill="none" stroke={MUT} />
      {xs.slice(1).map((t, i) => (
        <line key={i} x1={X(xs[i])} y1={Y(xs[i])} x2={X(t)} y2={Y(t)} stroke={ACC} strokeWidth={1.3} />
      ))}
      {xs.map((t, i) => (
        <circle key={i} cx={X(t)} cy={Y(t)} r={3} fill={i ? ACC : INK} />
      ))}
      <text x={6} y={134} fill={MUT} className="font-mono text-[9px]">
        α too large: |θ| grows every step
      </text>
    </svg>
  )
}

function Nearest() {
  const pts = [[40, 40], [70, 100], [120, 30], [190, 110], [230, 50], [260, 95], [150, 85], [100, 70], [210, 20]]
  const q = [160, 62]
  const near = new Set([6, 7, 2])
  return (
    <svg viewBox="0 0 300 140" className="h-auto w-full max-w-[22rem]" role="img" aria-label="A query vector and its three nearest neighbours">
      {pts.map(([x, y], i) => near.has(i) && <line key={`l${i}`} x1={q[0]} y1={q[1]} x2={x} y2={y} stroke={ACC} strokeDasharray="3 3" />)}
      {pts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={3.5} fill={near.has(i) ? ACC : 'none'} stroke={near.has(i) ? ACC : MUT} />
      ))}
      <rect x={q[0] - 4} y={q[1] - 4} width={8} height={8} fill={INK} />
      <text x={6} y={134} fill={MUT} className="font-mono text-[9px]">
        query ■ · k = 3 nearest by distance, not equality
      </text>
    </svg>
  )
}

function RowLock() {
  return (
    <svg viewBox="0 0 300 140" className="h-auto w-full max-w-[22rem]" role="img" aria-label="Two transactions; the second waits for the first's row lock">
      {[
        { y: 36, label: 'T1', bars: [[40, 170, 'lock · read 1 · write 0']] },
        { y: 86, label: 'T2', bars: [[60, 170, 'waits'], [170, 280, 'read 0 · reject']] },
      ].map((r) => (
        <g key={r.label}>
          <text x={6} y={r.y + 4} fill={INK} className="font-mono text-[10px]">
            {r.label}
          </text>
          {r.bars.map(([a, b, t], i) => (
            <g key={i}>
              <rect x={a as number} y={r.y - 9} width={(b as number) - (a as number)} height={18} fill={t === 'waits' ? 'none' : i === 0 && r.label === 'T1' ? ACC : '#2e3034'} stroke={t === 'waits' ? MUT : 'none'} strokeDasharray="3 3" />
              <text x={(a as number) + 6} y={r.y + 4} fill={t !== 'waits' && r.label === 'T1' ? '#151618' : INK} className="font-mono text-[9px]">
                {t}
              </text>
            </g>
          ))}
        </g>
      ))}
      <line x1={170} y1={18} x2={170} y2={112} stroke={MUT} strokeDasharray="2 3" />
      <text x={6} y={134} fill={MUT} className="font-mono text-[9px]">
        stock = 1 · the second buyer sees 0, not 1
      </text>
    </svg>
  )
}

function Gossip() {
  // Eight nodes on a ring; who knows the rumour after each round, each node telling one other.
  const n = 8
  const pos = Array.from({ length: n }, (_, i) => [150 + 95 * Math.cos((i / n) * 2 * Math.PI - Math.PI / 2), 62 + 50 * Math.sin((i / n) * 2 * Math.PI - Math.PI / 2)])
  const edges = [
    [0, 3, 1],
    [0, 6, 2],
    [3, 1, 2],
    [0, 5, 3],
    [3, 7, 3],
    [6, 2, 3],
    [1, 4, 3],
  ]
  return (
    <svg viewBox="0 0 300 140" className="h-auto w-full max-w-[22rem]" role="img" aria-label="Eight nodes; a rumour reaches all of them in three rounds">
      {edges.map(([a, b, r], i) => (
        <g key={i}>
          <line x1={pos[a][0]} y1={pos[a][1]} x2={pos[b][0]} y2={pos[b][1]} stroke={ACC} strokeOpacity={1.15 - r * 0.25} />
          <text x={(pos[a][0] + pos[b][0]) / 2 + 3} y={(pos[a][1] + pos[b][1]) / 2 - 3} fill={MUT} className="font-mono text-[8px]">
            {r}
          </text>
        </g>
      ))}
      {pos.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={4.5} fill={i === 0 ? ACC : '#151618'} stroke={INK} />
      ))}
      <text x={6} y={134} fill={MUT} className="font-mono text-[9px]">
        numbers = round · 1 → 2 → 4 → 8 nodes
      </text>
    </svg>
  )
}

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
  'Why the learning rate can blow everything up': { annotation: 'θ := θ − α·∂J/∂θ', figure: <Overshoot />, topics: ['Gradient Descent', 'Feature Scaling'] },
  'Searching by meaning with pgvector': { annotation: 'ORDER BY embedding <=> $q LIMIT k', figure: <Nearest />, topics: ['Retrieval-augmented systems', 'Database Systems'] },
  'Measuring a city’s temperature from orbit': { annotation: 'thermal infrared → surface temperature', figure: <Thermal />, topics: [] },
  'What SELECT … FOR UPDATE actually locks': { annotation: 'SELECT … FOR UPDATE', figure: <RowLock />, topics: ['Database Systems'] },
  'Gossip protocols': { annotation: 'rounds ≈ log₂ n', figure: <Gossip />, topics: ['Distributed Systems'] },
}

type Entry =
  | { kind: 'log'; key: number; when: string; title: string; body: string; tags: string[]; related?: { label: string; href: string } }
  | { kind: 'note'; key: number; when: string; title: string; body: string; resource?: { label: string; url: string }; note?: Note }

const entries: Entry[] = [
  ...milestones.map((m) => ({ kind: 'log' as const, key: sortKey(m.when), when: m.when, title: m.title, body: m.description, tags: m.tags, related: m.related })),
  ...rabbitHoles
    .filter((r) => !r.placeholder)
    .map((r) => ({ kind: 'note' as const, key: sortKey(r.date) + 0.5, when: r.date, title: r.title, body: r.description, resource: r.resource, note: NOTES[r.title] })),
].sort((a, b) => b.key - a.key)

function Related({ href, label }: { href: string; label: string }) {
  const cls = 'font-mono text-[0.8rem] text-ink underline decoration-line underline-offset-4 hover:decoration-accent'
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

function JournalEntry({ e }: { e: Entry }) {
  return (
    <li className="grid gap-x-10 gap-y-2 border-t border-line py-8 md:grid-cols-12">
      <div className="font-mono text-[0.8rem] md:col-span-3">
        <span className="text-ink">{e.when}</span>
        <span className="ml-3 text-muted">{e.kind === 'log' ? 'log' : 'note'}</span>
      </div>
      <div className="md:col-span-9">
        <h4 className={e.kind === 'note' ? 'text-[1.35rem] leading-snug font-medium tracking-[-0.02em]' : 'text-[1.2rem] leading-snug font-medium tracking-[-0.015em] text-ink/90'}>
          {e.title}
        </h4>
        <p className="mt-2 max-w-[44rem] text-[1rem] leading-relaxed text-ink/80">{e.body}</p>
        {e.kind === 'log' ? (
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="font-mono text-[0.78rem] text-muted">{e.tags.join(' · ')}</span>
            {e.related && <Related {...e.related} />}
          </div>
        ) : (
          e.note && (
            <details className="group mt-4 max-w-[44rem] border-l border-line pl-5 open:border-accent">
              <summary className="flex cursor-pointer list-none flex-wrap items-baseline gap-x-4 font-mono text-[0.8rem] text-muted hover:text-ink [&::-webkit-details-marker]:hidden">
                <span className="text-accent">
                  <span className="group-open:hidden">+ expand</span>
                  <span className="hidden group-open:inline">− collapse</span>
                </span>
                <code className="text-ink">{e.note.annotation}</code>
              </summary>
              <div className="mt-5 grid gap-6 sm:grid-cols-[minmax(0,22rem)_1fr]">
                {e.note.figure}
                <div className="space-y-4 text-[0.95rem] leading-relaxed text-ink/80">
                  {e.note.topics.map((n) => {
                    const t = topicByName.get(n)
                    return (
                      t && (
                        <p key={n}>
                          <span className="font-mono text-[0.78rem] text-muted">{t.name.toLowerCase()} · </span>
                          {t.explanation}
                        </p>
                      )
                    )
                  })}
                  {e.resource && <Related href={e.resource.url} label={e.resource.label} />}
                </div>
              </div>
            </details>
          )
        )}
      </div>
    </li>
  )
}

const STATUS_ORDER: LabStatus[] = ['EXPERIMENTING', 'LEARNING', 'EXPLORING']
const STATUS_NOTE: Record<LabStatus, string> = {
  EXPERIMENTING: 'building with it',
  LEARNING: 'working through it',
  EXPLORING: 'reading about it',
}

function NowStudying() {
  const topics = labGroups.flatMap((g) => g.topics.map((t) => ({ ...t, group: g.label })))
  return (
    <div className="grid gap-y-8 border-t border-line pt-10 md:grid-cols-12 md:gap-x-10">
      <div className="md:col-span-3">
        <p className="font-mono text-[0.8rem] text-accent">now</p>
        <h3 className="mt-2 text-[1.6rem] leading-tight font-medium tracking-[-0.02em]">On the desk</h3>
        <p className="mt-3 font-mono text-[0.78rem] leading-relaxed text-muted">{topics.length} topics · open one for what it is and why it matters</p>
      </div>
      <div className="grid gap-x-10 gap-y-10 sm:grid-cols-3 md:col-span-9">
        {STATUS_ORDER.map((s) => (
          <div key={s}>
            <p className="border-b border-line pb-2 font-mono text-[0.78rem] text-muted">
              {s.toLowerCase()} — {STATUS_NOTE[s]}
            </p>
            <ul>
              {topics
                .filter((t) => t.status === s)
                .map((t) => (
                  <li key={t.name} className="border-b border-line/60">
                    <details className="group">
                      <summary className="flex cursor-pointer list-none items-baseline justify-between gap-3 py-2.5 text-[1rem] hover:text-accent [&::-webkit-details-marker]:hidden">
                        {t.name}
                        <span className="font-mono text-[0.75rem] text-muted group-open:rotate-45">+</span>
                      </summary>
                      <div className="space-y-2 pb-4 text-[0.92rem] leading-relaxed text-ink/80">
                        <p>{t.explanation}</p>
                        <p className="text-muted">{t.why}</p>
                        {t.experiments?.map((x) => <Related key={x.url} href={x.url} label={x.label} />)}
                      </div>
                    </details>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}

export function Journal() {
  return (
    <section id="journal" aria-labelledby="journal-title" className="scroll-mt-16 bg-paper">
      <div className="container-x pt-28 pb-12 md:pt-36">
        <div className="grid items-end gap-6 pb-14 lg:grid-cols-12 lg:gap-x-10">
          <p className="font-mono text-[0.78rem] text-muted lg:col-span-4">[ 03 ] research &amp; learning</p>
          <div className="lg:col-span-8">
            <h2 id="journal-title" className="text-[clamp(2.8rem,6vw,5.5rem)] leading-[0.9] font-medium tracking-[-0.05em]">
              Journal
            </h2>
            <p className="mt-5 max-w-[38rem] text-[1.1rem] leading-relaxed text-ink/85">
              What I’ve been learning, in the order it happened. Logs are what I built or started; notes are ideas I chased down along the way.
            </p>
          </div>
        </div>
        <NowStudying />
        <ol className="mt-20" aria-label="Journal entries, newest first">
          {entries.map((e) => (
            <JournalEntry key={`${e.kind}-${e.title}`} e={e} />
          ))}
        </ol>
      </div>
    </section>
  )
}
