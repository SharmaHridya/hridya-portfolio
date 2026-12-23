import { CommitFeed } from '../../components/Workspace/CommitFeed'
import { ContributionGraph } from '../../components/Workspace/ContributionGraph'
import { LeetCodePanel } from '../../components/Workspace/LeetCodePanel'
import { RepoGrid } from '../../components/Workspace/RepoGrid'
import { ErrorState } from '../../components/Workspace/States'
import { browserFallback } from '../../components/Workspace/Workspace'
import type { GitHubData } from '../../components/Workspace/types'
import { useJson } from '../../hooks/useJson'

// The workstation screen: the same live GitHub and LeetCode panels as the classic site, through the same
// /api/github and /api/leetcode functions (with the same public-API fallback). Only mounted while open, so
// nothing polls in the background.

export function LiveWorkstation() {
  const github = useJson<GitHubData>('/api/github', { pollMs: 60_000, fallback: browserFallback })
  return (
    <div className="space-y-10">
      {github.error && !github.data ? (
        <ErrorState message={github.error} onRetry={github.reload} dark />
      ) : (
        <>
          <ContributionGraph data={github.data} loading={github.loading} />
          <CommitFeed data={github.data} loading={github.loading} updatedAt={github.updatedAt} error={github.error} />
        </>
      )}
      <div className="border-t border-line pt-8">
        <LeetCodePanel />
      </div>
      <div className="border-t border-line pt-8">
        <RepoGrid data={github.data} loading={github.loading} />
      </div>
    </div>
  )
}
