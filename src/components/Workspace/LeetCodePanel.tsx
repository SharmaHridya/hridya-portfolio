import { profile } from '../../data/profile'
import { useJson } from '../../hooks/useJson'
import { timeAgo } from '../../utils/format'
import { LeetCodeIcon } from '../ui/BrandIcons'
import { DarkSkeleton, ErrorState } from './States'
import type { LeetCodeData } from './types'

// One warm hue in three strengths (CSS variables, applied through `style`), so difficulty reads as weight, not colour.
const DIFFICULTY = [
  { key: 'easy', label: 'Easy', color: 'color-mix(in srgb, var(--color-accent) 38%, transparent)' },
  { key: 'medium', label: 'Medium', color: 'color-mix(in srgb, var(--color-accent) 68%, transparent)' },
  { key: 'hard', label: 'Hard', color: 'var(--color-cobalt-deep)' },
] as const

export function LeetCodePanel() {
  const { data, error, loading, reload } = useJson<LeetCodeData>('/api/leetcode', { pollMs: 10 * 60_000 })

  if (error && !data) return <ErrorState message={error} onRetry={reload} dark />

  // Its columns follow the width of the panel it sits in, not the window.
  return (
    <div className="@container">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <a href={profile.links.leetcode} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-3">
          <LeetCodeIcon className="size-5 text-muted transition-colors group-hover:text-ink" />
          <span>
            <span className="block font-display text-xl font-medium transition-colors group-hover:text-cobalt-deep">Problem-solving log</span>
            <span className="font-mono text-[0.8rem] text-muted">leetcode.com/u/{profile.leetcodeUser} ↗</span>
          </span>
        </a>
        <p className="font-mono text-[0.8rem] text-muted">live · refreshed every 10 min</p>
      </div>

      {loading && !data ? (
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          <DarkSkeleton className="h-44" />
          <DarkSkeleton className="h-44" />
          <DarkSkeleton className="h-44" />
        </div>
      ) : data ? (
        <div className="mt-10 grid gap-10 @xl:grid-cols-2 @5xl:grid-cols-12">
          <div className="flex items-center gap-6 @5xl:col-span-4">
            <Donut data={data} />
            <ul className="flex-1 space-y-3">
              {DIFFICULTY.map((d) => (
                <li key={d.key}>
                  <div className="flex items-baseline justify-between font-mono text-[0.82rem]">
                    <span className="flex items-center gap-2 text-ink/80">
                      <span className="size-2 rounded-[1px]" style={{ background: d.color }} aria-hidden />
                      {d.label}
                    </span>
                    <span className="text-muted">
                      <span className="text-ink">{data.solved[d.key]}</span> / {data.totals[d.key]}
                    </span>
                  </div>
                  <span className="mt-1.5 block h-[2px] overflow-hidden bg-line">
                    <span className="block h-full" style={{ width: `${(data.solved[d.key] / data.totals[d.key]) * 100}%`, background: d.color }} />
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <dl className="grid grid-cols-2 content-start gap-x-6 gap-y-5 @xl:border-l @xl:border-line @xl:pl-8 @5xl:col-span-3">
            <Stat label="contest rating" value={data.contest ? data.contest.rating.toLocaleString() : 'Unrated'} hint={data.contest ? `${data.contest.attended} contests · top ${data.contest.topPercentage}%` : 'no rated contests yet'} />
            <Stat label="global rank" value={`#${data.ranking.toLocaleString()}`} />
            <Stat label="current streak" value={`${data.streak}d`} />
            <Stat label="active days" value={data.activeDays} hint="this year" />
            <div className="col-span-2">
              <dt className="font-mono text-[0.8rem] text-muted">languages</dt>
              <dd className="mt-1 font-mono text-[0.85rem] text-ink/85">{data.languages.map((l) => `${l.name} ${l.solved}`).join(' · ')}</dd>
            </div>
          </dl>

          <div className="@xl:col-span-2 @5xl:col-span-5 @5xl:border-l @5xl:border-line @5xl:pl-8">
            <p className="font-mono text-[0.8rem] text-muted">topics covered · problems solved</p>
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[0.95rem] leading-relaxed">
              {data.topics.slice(0, 22).map((t) => (
                <li key={t.slug}>
                  <a
                    href={`https://leetcode.com/tag/${t.slug}/`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-baseline gap-1.5 text-ink/85 transition-colors hover:text-cobalt-deep"
                  >
                    <span className="link-underline">{t.name}</span>
                    <span className="font-mono text-[0.8rem] text-accent">{t.solved}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="@xl:col-span-2 @5xl:col-span-12">
            <p className="font-mono text-[0.8rem] text-muted">recently accepted</p>
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {data.recent.slice(0, 4).map((r) => (
                <li key={r.url + r.date}>
                  <a href={r.url} target="_blank" rel="noopener noreferrer" className="group flex items-baseline justify-between gap-6 py-3">
                    <span className="line-clamp-1 text-[0.95rem] text-ink/90 transition-colors group-hover:text-cobalt-deep">{r.title}</span>
                    <time dateTime={r.date} className="shrink-0 font-mono text-[0.8rem] text-muted">
                      {timeAgo(r.date)}
                    </time>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div>
      <dt className="font-mono text-[0.8rem] text-muted">{label}</dt>
      <dd className="mt-0.5 font-display text-xl font-normal tracking-[-0.02em] tabular-nums">{value}</dd>
      {hint && <dd className="font-mono text-[0.8rem] text-muted">{hint}</dd>}
    </div>
  )
}

function Donut({ data }: { data: LeetCodeData }) {
  const r = 46
  const c = 2 * Math.PI * r
  let offset = 0
  return (
    <svg viewBox="0 0 120 120" className="size-32 shrink-0" role="img" aria-label={`${data.solved.all} of ${data.totals.all} problems solved`}>
      <circle cx="60" cy="60" r={r} fill="none" style={{ stroke: 'var(--color-line)' }} strokeWidth="5" />
      {DIFFICULTY.map((d) => {
        const len = (data.solved[d.key] / data.totals.all) * c
        // A hairline gap between segments keeps neighbouring strengths of the same hue legible.
        const dash = Math.max(0, len - 1.5)
        const el = (
          <circle
            key={d.key}
            cx="60"
            cy="60"
            r={r}
            fill="none"
            style={{ stroke: d.color }}
            strokeWidth="5"
            strokeDasharray={`${dash} ${c - dash}`}
            strokeDashoffset={-offset}
            transform="rotate(-90 60 60)"
          />
        )
        offset += len
        return el
      })}
      <text x="60" y="62" textAnchor="middle" style={{ fill: 'var(--color-ink)' }} fontFamily="Geist Variable, sans-serif" fontSize="26" fontWeight="400" letterSpacing="-0.5">
        {data.solved.all}
      </text>
      <text x="60" y="77" textAnchor="middle" style={{ fill: 'var(--color-muted)' }} fontFamily="IBM Plex Mono, monospace" fontSize="10">
        solved
      </text>
    </svg>
  )
}
