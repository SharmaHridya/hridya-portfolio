import { Star } from 'lucide-react'
import { useState } from 'react'
import { pinnedRepos, repoBlurbs } from '../../data/profile'
import { cn, shortDate, timeAgo } from '../../utils/format'
import { DarkSkeleton, EmptyState } from './States'
import type { GitHubData } from './types'

type View = 'selected' | 'recent' | 'all'

export function RepoGrid({ data, loading }: { data: GitHubData | null; loading: boolean }) {
  const [view, setView] = useState<View>('selected')
  const repos = data?.repos ?? []

  const list =
    view === 'selected'
      ? pinnedRepos.map((name) => repos.find((r) => r.name === name)).filter((r): r is NonNullable<typeof r> => !!r)
      : view === 'recent'
        ? repos.slice(0, 6)
        : repos

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <h3 className="font-display text-2xl font-medium md:text-3xl">Repositories</h3>
        <div className="flex gap-5" role="group" aria-label="Repository view">
          {(['selected', 'recent', 'all'] as View[]).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              aria-pressed={view === v}
              className={cn(
                'border-b pb-1 text-sm capitalize transition-colors',
                view === v ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink',
              )}
            >
              {v === 'all' ? `All ${repos.length || ''}` : v}
            </button>
          ))}
        </div>
      </div>

      {loading && !data ? (
        <div className="space-y-3 border-t border-line pt-3">
          {Array.from({ length: 6 }, (_, i) => (
            <DarkSkeleton key={i} className="h-14" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <EmptyState dark>No public repositories to show yet.</EmptyState>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {list.map((r) => (
            <li key={r.fullName}>
              <a
                href={r.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group grid gap-x-8 gap-y-1.5 py-5 md:grid-cols-12 md:items-baseline"
              >
                <span className="flex items-baseline gap-2 md:col-span-4">
                  <span className="font-mono text-sm break-all text-ink transition-colors group-hover:text-cobalt-deep">{r.name}</span>
                  <span aria-hidden className="text-muted/70 transition-colors group-hover:text-cobalt-deep">
                    ↗
                  </span>
                </span>
                <span className="line-clamp-2 text-[0.95rem] text-muted md:col-span-5">{r.description ?? repoBlurbs[r.name] ?? (r.fork ? 'Forked repository' : 'No description yet')}</span>
                <span className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[0.8rem] text-muted md:col-span-3 md:justify-end">
                  {r.language && <span className="text-ink/75">{r.language}</span>}
                  <span className="flex items-center gap-1">
                    <Star className="size-3" aria-hidden />
                    <span className="sr-only">Stars:</span>
                    {r.stars}
                  </span>
                  <time dateTime={r.pushedAt} title={shortDate(r.pushedAt)}>
                    updated {timeAgo(r.pushedAt)}
                  </time>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
