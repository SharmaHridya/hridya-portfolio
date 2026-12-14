import { AlertTriangle, RefreshCw } from 'lucide-react'

// `dark` is kept for API compatibility: the workspace is no longer an inverted panel, so every state
// renders the same graphite treatment.
export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void; dark?: boolean }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 border-y border-line py-6">
      <p className="flex items-center gap-2 font-medium">
        <AlertTriangle className="size-4 text-accent" aria-hidden />
        Couldn’t load this right now.
      </p>
      <p className="text-[0.95rem] text-muted">{message}</p>
      <button
        onClick={onRetry}
        className="inline-flex items-center gap-2 rounded-sm border border-line px-3.5 py-1.5 text-sm text-ink/85 transition-colors hover:border-muted hover:text-ink"
      >
        <RefreshCw className="size-3.5" aria-hidden /> Try again
      </button>
    </div>
  )
}

export function EmptyState({ children }: { children: React.ReactNode; dark?: boolean }) {
  return <p className="border-y border-line py-6 text-[0.95rem] text-muted">{children}</p>
}

/** Loading placeholder. The pulse signals loading; global reduced-motion CSS stops it after one cycle. */
export function DarkSkeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-sm bg-ink/[0.05] ${className}`} aria-hidden />
}
