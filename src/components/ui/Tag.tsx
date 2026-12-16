import type { ReactNode } from 'react'
import { cn } from '../../utils/format'

/** A plain metadata word. Consecutive tags are separated by a quiet middle dot rather than boxed as pills. */
export function Tag({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center font-mono text-[0.8rem] text-muted not-first:before:mr-2 not-first:before:text-line not-first:before:content-['·']",
        className,
      )}
    >
      {children}
    </span>
  )
}

/** Marks content that is a placeholder or sample, so nothing unverified reads as fact. */
export function DraftBadge({ children = 'Draft · to be written', className }: { children?: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 border-b border-dashed border-accent/50 pb-px font-mono text-[0.8rem] text-accent', className)}>
      <span aria-hidden>✎</span> {children}
    </span>
  )
}

// Statuses differ by tone of the one accent and the ink, never by hue.
const STATUS_STYLES: Record<string, string> = {
  LEARNING: 'text-accent',
  EXPERIMENTING: 'text-ink/85',
  EXPLORING: 'text-muted',
}

/** A status word in sentence case ("Learning"), toned by the accent; the data keeps its uppercase keys. */
export function StatusPill({ status }: { status: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 font-mono text-[0.8rem]', STATUS_STYLES[status] ?? 'text-muted')}>
      <span aria-hidden className="h-px w-3 bg-current opacity-60" />
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </span>
  )
}
