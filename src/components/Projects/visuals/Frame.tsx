import type { ReactNode } from 'react'
import { cn } from '../../../utils/format'

/** A quiet plate around each project visual: a hairline border and a small mono caption, like a figure in an atlas. */
export function Frame({ title, children, className, note }: { title: string; children: ReactNode; className?: string; note?: string }) {
  return (
    <div className={cn('relative flex h-full flex-col overflow-hidden rounded-sm border border-line bg-paper', className)}>
      <div className="flex items-baseline gap-3 border-b border-line px-4 py-2.5">
        <span className="truncate font-mono text-[0.68rem] text-muted">{title}</span>
        {note && <span className="ml-auto shrink-0 font-mono text-[0.62rem] text-muted/80">{note}</span>}
      </div>
      <div className="relative min-h-0 flex-1">{children}</div>
    </div>
  )
}
