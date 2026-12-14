import { AnimatePresence, motion } from 'framer-motion'
import { easeOutExpo } from '../../animations/variants'
import { GitCommitHorizontal } from 'lucide-react'
import { useNow } from '../../hooks/useNow'
import { timeAgo } from '../../utils/format'
import { DarkSkeleton, EmptyState } from './States'
import type { GitHubData } from './types'

type Props = { data: GitHubData | null; loading: boolean; updatedAt: number | null; error: string | null }

export function CommitFeed({ data, loading, updatedAt, error }: Props) {
  const now = useNow(5000)
  const commits = data?.commits ?? []

  return (
    <div className="flex h-full max-h-[420px] flex-col lg:max-h-none">
      <div className="flex items-baseline justify-between gap-4 border-b border-line pb-4">
        <h3 className="font-display text-lg font-medium">Recent commits</h3>
        <span className="font-mono text-[0.8rem] text-muted" aria-live="off">
          {error && data ? 'reconnecting…' : updatedAt ? `synced ${timeAgo(new Date(updatedAt).toISOString(), now)}` : 'connecting…'}
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto py-3 lg:max-h-[340px]">
        {loading && !data ? (
          <div className="space-y-3 py-2">
            {[0, 1, 2, 3, 4].map((i) => (
              <DarkSkeleton key={i} className="h-10" />
            ))}
          </div>
        ) : data?.partial ? (
          <EmptyState dark>Live commits need the site’s API route. The repositories below are still current.</EmptyState>
        ) : commits.length === 0 ? (
          <EmptyState dark>No public commits yet. Check back soon.</EmptyState>
        ) : (
          <ol className="relative space-y-1 before:absolute before:top-2 before:bottom-2 before:left-[7px] before:w-px before:bg-line">
            <AnimatePresence initial={false}>
              {commits.map((c) => (
                <motion.li
                  key={c.repo + c.sha}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, ease: easeOutExpo }}
                  className="relative pl-6"
                >
                  <GitCommitHorizontal className="absolute top-2.5 left-0 size-4 bg-paper text-muted" aria-hidden />
                  <a href={c.url} target="_blank" rel="noopener noreferrer" className="group block px-2 py-1.5">
                    <span className="line-clamp-2 text-[0.95rem] text-ink/90 transition-colors group-hover:text-cobalt-deep">{c.message}</span>
                    <span className="mt-0.5 flex flex-wrap gap-x-2 font-mono text-[0.8rem] text-muted">
                      <span className="text-accent">{c.repo.replace(/^SharmaHridya\//, '')}</span>
                      <span>{c.sha}</span>
                      <time dateTime={c.date}>{timeAgo(c.date, now)}</time>
                    </span>
                  </a>
                </motion.li>
              ))}
            </AnimatePresence>
          </ol>
        )}
      </div>
    </div>
  )
}
