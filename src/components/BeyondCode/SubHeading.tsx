import type { ReactNode } from 'react'

/** A chapter opener inside a section: hairline, a narrow column naming the chapter and a wide heading. */
export function SubHeading({ kicker, title }: { kicker: string; title: ReactNode }) {
  return (
    <div className="mb-12 grid gap-4 border-t border-line pt-6 md:grid-cols-12 md:gap-8">
      <p className="label pt-1 text-accent md:col-span-3">{kicker}</p>
      <h3 className="max-w-[24ch] text-[clamp(1.75rem,3.4vw,2.75rem)] leading-[1.1] font-medium tracking-[-0.03em] md:col-span-9">{title}</h3>
    </div>
  )
}
